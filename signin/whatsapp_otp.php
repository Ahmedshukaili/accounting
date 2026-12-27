<?php
// Deploys to /woodwork/includes/whatsapp_otp.php. Sign-in codes on WhatsApp through
// Twilio Verify, which makes, sends and checks each code. The Twilio account and
// token are the ones already saved in woodwork_settings; nothing secret lives here.
declare(strict_types=1);

defined('WHATSAPP_OTP_VERIFY') || define('WHATSAPP_OTP_VERIFY', 'https://verify.twilio.com/v2');
defined('WHATSAPP_OTP_MESSAGING') || define('WHATSAPP_OTP_MESSAGING', 'https://messaging.twilio.com/v1');

const WHATSAPP_OTP_SANDBOX = 'whatsapp:+14155238886';
// Twilio keeps a code for ten minutes, and repeats the same code inside that time.
const WHATSAPP_OTP_SECONDS = 600;
// Later entries win, so a slow answer never moves a message backwards.
const WHATSAPP_OTP_ORDER = ['new', 'unknown', 'accepted', 'scheduled', 'queued', 'sending', 'sent', 'canceled', 'failed', 'undelivered', 'delivered', 'read', 'approved'];

function whatsappOtpTables(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS woodwork_whatsapp_verify (
        id TINYINT NOT NULL PRIMARY KEY,
        enabled TINYINT(1) NOT NULL DEFAULT 0,
        service_sid VARCHAR(64) NOT NULL DEFAULT '',
        messaging_sid VARCHAR(64) NOT NULL DEFAULT ''
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS woodwork_otp_deliveries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        handle CHAR(32) NOT NULL UNIQUE,
        phone VARCHAR(20) NOT NULL,
        verification_sid VARCHAR(64) NOT NULL DEFAULT '',
        attempt_sid VARCHAR(64) NOT NULL DEFAULT '',
        channel VARCHAR(12) NOT NULL DEFAULT 'whatsapp',
        status VARCHAR(20) NOT NULL DEFAULT 'new',
        error_code INT NULL DEFAULT NULL,
        checked_at INT NOT NULL DEFAULT 0,
        created_at INT NOT NULL,
        updated_at INT NOT NULL,
        KEY idx_phone (phone, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/** @return array{enabled:int, service_sid:string, messaging_sid:string, account_sid:string, auth_token:string} */
function whatsappOtpRow(PDO $pdo): array
{
    $row = ['enabled' => 0, 'service_sid' => '', 'messaging_sid' => '', 'account_sid' => '', 'auth_token' => ''];
    try {
        $saved = $pdo->query('SELECT enabled, service_sid, messaging_sid FROM woodwork_whatsapp_verify WHERE id = 1')->fetch(PDO::FETCH_ASSOC);
        if ($saved) $row = $saved + $row;
        $names = ['calculator_otp_twilio_sid' => 'account_sid', 'calculator_otp_twilio_token' => 'auth_token'];
        foreach ($pdo->query("SELECT setting_key, setting_value FROM woodwork_settings WHERE setting_key IN ('" . implode("','", array_keys($names)) . "')") as $setting) {
            $row[$names[$setting['setting_key']]] = trim((string) $setting['setting_value']);
        }
    } catch (PDOException $error) {
        $row['enabled'] = 0;
    }
    $row['enabled'] = (int) $row['enabled'];
    return $row;
}

/** @return string[] names of the settings that are missing or malformed */
function whatsappOtpProblems(array $row): array
{
    $problems = [];
    if (!preg_match('/^AC[0-9a-f]{32}$/iD', (string) $row['account_sid'])) $problems[] = 'account_sid';
    if (!preg_match('/^[\x21-\x7e]{20,128}$/D', (string) $row['auth_token'])) $problems[] = 'auth_token';
    if (!preg_match('/^VA[0-9a-f]{32}$/iD', (string) $row['service_sid'])) $problems[] = 'service_sid';
    if (!preg_match('/^MG[0-9a-f]{32}$/iD', (string) $row['messaging_sid'])) $problems[] = 'messaging_sid';
    return $problems;
}

/** Null means off, so the caller keeps its existing behaviour. */
function whatsappOtpConfig(PDO $pdo): ?array
{
    $row = whatsappOtpRow($pdo);
    return $row['enabled'] === 1 && !whatsappOtpProblems($row) ? $row : null;
}

function whatsappOtpState(string $status): string
{
    if (in_array($status, ['delivered', 'read', 'approved'], true)) return 'delivered';
    return in_array($status, ['failed', 'undelivered', 'canceled'], true) ? 'failed' : 'pending';
}

/** @return array{http:int, errno:int, data:array} */
function whatsappOtpCall(array $config, string $url, ?array $post = null): array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => $post === null ? 8 : 15,
        CURLOPT_USERPWD => $config['account_sid'] . ':' . $config['auth_token'],
    ]);
    if ($post !== null) {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($post));
    }
    $body = curl_exec($ch);
    $result = ['http' => (int) curl_getinfo($ch, CURLINFO_HTTP_CODE), 'errno' => curl_errno($ch)];
    curl_close($ch);
    $data = is_string($body) ? json_decode($body, true) : null;
    return $result + ['data' => is_array($data) ? $data : []];
}

function whatsappOtpService(array $config): string
{
    return WHATSAPP_OTP_VERIFY . '/Services/' . rawurlencode($config['service_sid']);
}

function whatsappOtpRecord(PDO $pdo, string $handle, string $status, ?int $errorCode, string $channel = 'whatsapp'): void
{
    if (!in_array($status, WHATSAPP_OTP_ORDER, true)) return;
    $order = "'" . implode("','", WHATSAPP_OTP_ORDER) . "'";
    // A text message that Twilio sent after WhatsApp failed starts its own progress.
    $pdo->prepare("UPDATE woodwork_otp_deliveries SET status = ?, error_code = ?, updated_at = ?, channel = ?
        WHERE handle = ? AND (channel <> ? OR FIELD(status, $order) < FIELD(?, $order))")
        ->execute([$status, $errorCode ?: null, time(), $channel, $handle, $channel, $status]);
}

/** @return array{handle:string, state:string, code:int} state is pending or failed; delivery is reported later */
function whatsappOtpSend(PDO $pdo, array $config, string $toE164, string $locale): array
{
    whatsappOtpTables($pdo);
    $handle = bin2hex(random_bytes(16));
    $pdo->prepare('INSERT INTO woodwork_otp_deliveries (handle, phone, created_at, updated_at) VALUES (?, ?, ?, ?)')
        ->execute([$handle, $toE164, time(), time()]);
    $reply = whatsappOtpCall($config, whatsappOtpService($config) . '/Verifications', ['To' => $toE164, 'Channel' => 'whatsapp', 'Locale' => $locale]);
    $data = $reply['data'];
    $code = (int) ($data['code'] ?? 0);
    if ($reply['http'] >= 200 && $reply['http'] < 300 && !empty($data['sid'])) {
        $attempts = is_array($data['send_code_attempts'] ?? null) ? $data['send_code_attempts'] : [];
        $last = $attempts ? end($attempts) : [];
        $pdo->prepare('UPDATE woodwork_otp_deliveries SET verification_sid = ?, attempt_sid = ? WHERE handle = ?')
            ->execute([(string) $data['sid'], (string) ($last['attempt_sid'] ?? ''), $handle]);
        whatsappOtpRecord($pdo, $handle, 'accepted', null);
        return ['handle' => $handle, 'state' => 'pending', 'code' => 0];
    }
    // A lost reply does not prove a lost message, so the code must stay usable.
    $lost = in_array($reply['errno'], [CURLE_OPERATION_TIMEOUTED, CURLE_GOT_NOTHING, CURLE_RECV_ERROR], true) || $reply['http'] >= 500;
    whatsappOtpRecord($pdo, $handle, $lost ? 'unknown' : 'failed', $code);
    error_log('whatsapp_otp: http=' . $reply['http'] . ' curl=' . $reply['errno'] . ' code=' . $code);
    return ['handle' => $handle, 'state' => $lost ? 'pending' : 'failed', 'code' => $code];
}

/** Asks Twilio about one message, at most every four seconds while it is undecided. */
function whatsappOtpRefresh(PDO $pdo, string $handle): ?array
{
    $find = $pdo->prepare('SELECT verification_sid, attempt_sid, channel, status, checked_at FROM woodwork_otp_deliveries WHERE handle = ?');
    $find->execute([$handle]);
    $row = $find->fetch(PDO::FETCH_ASSOC);
    if (!$row) return null;
    $config = whatsappOtpRow($pdo);
    // A failed WhatsApp message may still be followed by Twilio's own text message.
    if (whatsappOtpState($row['status']) === 'delivered' || !$row['verification_sid'] || !$row['attempt_sid']
        || (int) $row['checked_at'] > time() - 4 || whatsappOtpProblems($config)) {
        return $row;
    }
    $pdo->prepare('UPDATE woodwork_otp_deliveries SET checked_at = ? WHERE handle = ?')->execute([time(), $handle]);
    $reply = whatsappOtpCall($config, WHATSAPP_OTP_VERIFY . '/Attempts?VerificationSid=' . rawurlencode($row['verification_sid']));
    $attempts = $reply['http'] === 200 && is_array($reply['data']['attempts'] ?? null) ? $reply['data']['attempts'] : [];
    usort($attempts, function ($a, $b) { return strcmp((string) ($a['date_created'] ?? ''), (string) ($b['date_created'] ?? '')); });
    // Repeated requests share one verification: only this message, or a later one, counts.
    $mine = array_search($row['attempt_sid'], array_column($attempts, 'sid'), true);
    if ($mine !== false) {
        $last = end($attempts);
        $data = is_array($last['channel_data'] ?? null) ? $last['channel_data'] : [];
        whatsappOtpRecord($pdo, $handle, strtolower((string) ($data['message_status'] ?? '')), (int) ($data['error_code'] ?? 0), strtolower((string) ($last['channel'] ?? 'whatsapp')));
        $find->execute([$handle]);
        $row = $find->fetch(PDO::FETCH_ASSOC);
    }
    return $row;
}

/**
 * Checks a code that Twilio made. $stored is the site's own pending code; it holds the
 * delivery handle instead of a code, so typing six digits can never match it by itself.
 * @return string|null null when the pending code is the site's own, for example an email code
 */
function whatsappOtpVerify(PDO $pdo, string $localPhone, array $stored, string $otp): ?string
{
    try {
        $find = $pdo->prepare("SELECT handle, phone FROM woodwork_otp_deliveries WHERE phone LIKE ? AND status <> 'failed' AND created_at > ? ORDER BY id DESC LIMIT 6");
        $find->execute(['+%' . $localPhone, time() - WHATSAPP_OTP_SECONDS - 60]);
        $rows = $find->fetchAll(PDO::FETCH_ASSOC);
    } catch (PDOException $error) {
        return null;
    }
    foreach ($rows as $row) {
        if (!woodworkOtpMatches($stored, $row['handle'])) continue;
        $config = whatsappOtpRow($pdo);
        if (whatsappOtpProblems($config)) return 'error';
        $reply = whatsappOtpCall($config, whatsappOtpService($config) . '/VerificationCheck', ['To' => $row['phone'], 'Code' => $otp]);
        $status = (string) ($reply['data']['status'] ?? '');
        if ($reply['http'] >= 200 && $reply['http'] < 300) {
            if ($status === 'approved' && ($reply['data']['to'] ?? '') === $row['phone']) {
                whatsappOtpRecord($pdo, $row['handle'], 'approved', null);
                return 'approved';
            }
            return $status === 'pending' ? 'wrong' : ($status === 'max_attempts_reached' ? 'attempts' : 'expired');
        }
        if ($reply['http'] === 404) return 'expired';
        if ((int) ($reply['data']['code'] ?? 0) === 60202) return 'attempts';
        error_log('whatsapp_otp check: http=' . $reply['http'] . ' curl=' . $reply['errno'] . ' code=' . (int) ($reply['data']['code'] ?? 0));
        return 'error';
    }
    return null;
}

/**
 * Reads the two Twilio services without changing them.
 * @return string[] what still has to be fixed: login, service, messaging, sender, sandbox, virtual, link, length or network
 */
function whatsappOtpInspect(array $config): array
{
    $service = whatsappOtpCall($config, whatsappOtpService($config));
    if ($service['http'] === 401 || $service['http'] === 403) return ['login'];
    if ($service['http'] !== 200 && $service['http'] !== 404) return ['network'];
    $senders = whatsappOtpCall($config, WHATSAPP_OTP_MESSAGING . '/Services/' . rawurlencode($config['messaging_sid']) . '/ChannelSenders?PageSize=100');
    if ($senders['http'] !== 200 && $senders['http'] !== 404) return ['network'];
    $issues = [];
    if ($senders['http'] === 404) {
        $issues[] = 'messaging';
    } else {
        $list = $senders['data']['senders'] ?? [];
        $numbers = array_filter(array_column(is_array($list) ? $list : [], 'sender'), function ($sender) { return strpos((string) $sender, 'whatsapp:') === 0; });
        if (!$numbers) $issues[] = 'sender';
        elseif (!array_diff($numbers, [WHATSAPP_OTP_SANDBOX])) $issues[] = 'sandbox';
        // Twilio does not support the +1 555 numbers that WhatsApp itself hands out.
        elseif (preg_grep('/^whatsapp:\+1555\d{7}$/D', $numbers)) $issues[] = 'virtual';
    }
    if ($service['http'] === 404) return array_merge(['service'], $issues);
    if (($service['data']['whatsapp']['msg_service_sid'] ?? null) !== $config['messaging_sid']) $issues[] = 'link';
    if ((int) ($service['data']['code_length'] ?? 0) !== 6) $issues[] = 'length';
    return $issues;
}

/** Points the Verify service at the WhatsApp sender, with the six digits the site asks for. */
function whatsappOtpLink(array $config): bool
{
    $reply = whatsappOtpCall($config, whatsappOtpService($config), ['Whatsapp.MsgServiceSid' => $config['messaging_sid'], 'CodeLength' => 6]);
    return $reply['http'] >= 200 && $reply['http'] < 300;
}

function whatsappOtpText(string $state, bool $arabic, bool $offerEmail, string $channel = 'whatsapp', int $code = 0): string
{
    if ($state === 'delivered' && $channel !== 'whatsapp') {
        return $arabic ? 'وصل الرمز إلى جوالك برسالة نصية. أدخله هنا لإكمال الدخول.' : 'The code reached your phone by text message. Enter it here to continue.';
    }
    if ($state === 'delivered') {
        return $arabic ? 'وصل الرمز إلى واتساب. أدخله هنا لإكمال الدخول.' : 'The code reached your WhatsApp. Enter it here to continue.';
    }
    if ($state === 'pending') {
        return $arabic ? 'نرسل الرمز الآن إلى واتساب. ننتظر تأكيد وصوله...' : 'Sending the code to WhatsApp. Waiting for delivery confirmation...';
    }
    if ($code === 60203 || $code === 60202) {
        $text = $arabic ? 'طلبت الرمز عدة مرات. حاول مرة أخرى بعد 10 دقائق.' : 'You asked for a code several times. Try again in 10 minutes.';
    } else {
        $text = $arabic
            ? 'لم يصل الرمز. تأكد أن الرقم صحيح وعليه واتساب، ثم أعد الإرسال.'
            : 'The code was not delivered. Check that the number is correct and uses WhatsApp, then resend.';
    }
    if ($offerEmail) $text .= $arabic ? ' ويمكنك استلام الرمز على بريدك الإلكتروني.' : ' You can also receive the code by email.';
    return $text;
}

function whatsappOtpCheckText(string $result, bool $arabic): string
{
    $texts = [
        'wrong' => ['رمز التحقق غير صحيح', 'Incorrect verification code'],
        'attempts' => ['تم تجاوز عدد المحاولات. اطلب رمزًا جديدًا بعد 10 دقائق', 'Too many attempts. Request a new code in 10 minutes'],
        'expired' => ['انتهت صلاحية الرمز. اطلب رمزًا جديدًا', 'Code expired. Request a new one'],
        'error' => ['تعذر التحقق من الرمز الآن. حاول مرة أخرى بعد قليل', 'Could not check the code now. Try again shortly'],
    ];
    return $texts[$result][$arabic ? 0 : 1];
}
