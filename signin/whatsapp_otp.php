<?php
// Deploys to /woodwork/includes/whatsapp_otp.php. Sign-in codes on WhatsApp through
// Twilio Verify, which makes, sends and checks each code. It signs in with its own API
// key, or with the account and token in woodwork_settings when no key is saved.
// Nothing secret lives in this file.
declare(strict_types=1);

defined('WHATSAPP_OTP_VERIFY') || define('WHATSAPP_OTP_VERIFY', 'https://verify.twilio.com/v2');
defined('WHATSAPP_OTP_MESSAGING') || define('WHATSAPP_OTP_MESSAGING', 'https://messaging.twilio.com');

const WHATSAPP_OTP_SANDBOX = 'whatsapp:+14155238886';
// Twilio keeps a code for ten minutes, and repeats the same code inside that time.
const WHATSAPP_OTP_SECONDS = 600;
// Later entries win, so a slow answer never moves a message backwards.
const WHATSAPP_OTP_ORDER = ['new', 'unknown', 'accepted', 'scheduled', 'queued', 'sending', 'sent', 'canceled', 'failed', 'undelivered', 'delivered', 'read', 'approved'];

function whatsappOtpTables(PDO $pdo): void
{
    // Not in woodwork_settings: the admin backup exports that whole table.
    $pdo->exec("CREATE TABLE IF NOT EXISTS woodwork_whatsapp_verify (
        id TINYINT NOT NULL PRIMARY KEY,
        enabled TINYINT(1) NOT NULL DEFAULT 0,
        service_sid VARCHAR(64) NOT NULL DEFAULT '',
        messaging_sid VARCHAR(64) NOT NULL DEFAULT '',
        sender_sid VARCHAR(64) NOT NULL DEFAULT '',
        account_sid VARCHAR(64) NOT NULL DEFAULT '',
        api_key VARCHAR(64) NOT NULL DEFAULT '',
        api_secret VARCHAR(128) NOT NULL DEFAULT ''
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

/** Columns of woodwork_whatsapp_verify; shared_* are the account and token of the existing settings page. */
const WHATSAPP_OTP_FIELDS = ['service_sid', 'messaging_sid', 'sender_sid', 'account_sid', 'api_key', 'api_secret'];

/** @return array<string, int|string> */
function whatsappOtpRow(PDO $pdo): array
{
    $row = ['enabled' => 0, 'shared_account' => '', 'shared_token' => ''] + array_fill_keys(WHATSAPP_OTP_FIELDS, '');
    try {
        $saved = $pdo->query('SELECT enabled, ' . implode(', ', WHATSAPP_OTP_FIELDS) . ' FROM woodwork_whatsapp_verify WHERE id = 1')->fetch(PDO::FETCH_ASSOC);
        if ($saved) $row = $saved + $row;
        $names = ['calculator_otp_twilio_sid' => 'shared_account', 'calculator_otp_twilio_token' => 'shared_token'];
        foreach ($pdo->query("SELECT setting_key, setting_value FROM woodwork_settings WHERE setting_key IN ('" . implode("','", array_keys($names)) . "')") as $setting) {
            $row[$names[$setting['setting_key']]] = trim((string) $setting['setting_value']);
        }
    } catch (PDOException $error) {
        $row['enabled'] = 0;
    }
    $row['enabled'] = (int) $row['enabled'];
    return $row;
}

/** An unfinished key counts as a key, so it never falls back to the token unnoticed. */
function whatsappOtpHasKey(array $row): bool
{
    return $row['account_sid'] !== '' || $row['api_key'] !== '' || $row['api_secret'] !== '';
}

/** @return string[] names of the settings that are missing or malformed; login means neither a key nor a token is saved */
function whatsappOtpProblems(array $row): array
{
    $problems = [];
    if (whatsappOtpHasKey($row)) {
        if (!preg_match('/^AC[0-9a-f]{32}$/iD', $row['account_sid'])) $problems[] = 'account_sid';
        if (!preg_match('/^SK[0-9a-f]{32}$/iD', $row['api_key'])) $problems[] = 'api_key';
        if (!preg_match('/^[\x21-\x7e]{20,128}$/D', $row['api_secret'])) $problems[] = 'api_secret';
    } elseif (!preg_match('/^AC[0-9a-f]{32}$/iD', $row['shared_account']) || !preg_match('/^[\x21-\x7e]{20,128}$/D', $row['shared_token'])) {
        $problems[] = 'login';
    }
    if ($row['sender_sid'] !== '' && !preg_match('/^XE[0-9a-f]{32}$/iD', $row['sender_sid'])) $problems[] = 'sender_sid';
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
        CURLOPT_USERPWD => $config['api_key'] !== '' ? $config['api_key'] . ':' . $config['api_secret'] : $config['shared_account'] . ':' . $config['shared_token'],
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
 * Reads the two Twilio services and the WhatsApp sender without changing them.
 * issues: login, permission, account, service, messaging, sender, sandbox, virtual, pool, unknown, offline, link, length or network.
 * @return array{issues:string[], sender:?array}
 */
function whatsappOtpInspect(array $config): array
{
    $stop = function (array $reply, bool $first) {
        if ($reply['http'] === 200 || $reply['http'] === 404) return null;
        if ($reply['http'] !== 401 && $reply['http'] !== 403) return ['issues' => ['network'], 'sender' => null];
        // 70051 also covers a restricted key that lacks a permission.
        $refused = !$first || (int) ($reply['data']['code'] ?? 0) === 70051;
        return ['issues' => [$refused ? 'permission' : 'login'], 'sender' => null];
    };
    $service = whatsappOtpCall($config, whatsappOtpService($config));
    if ($result = $stop($service, true)) return $result;
    $pool = whatsappOtpCall($config, WHATSAPP_OTP_MESSAGING . '/v1/Services/' . rawurlencode($config['messaging_sid']) . '/ChannelSenders?PageSize=100');
    if ($result = $stop($pool, false)) return $result;

    $issues = [];
    $senders = [];
    if ($pool['http'] === 404) {
        $issues[] = 'messaging';
    } else {
        foreach (is_array($pool['data']['senders'] ?? null) ? $pool['data']['senders'] : [] as $item) {
            if (strpos((string) ($item['sender'] ?? ''), 'whatsapp:') === 0) $senders[(string) ($item['sid'] ?? '')] = (string) $item['sender'];
        }
        if (!$senders) $issues[] = 'sender';
        elseif (!array_diff($senders, [WHATSAPP_OTP_SANDBOX])) $issues[] = 'sandbox';
    }

    $sender = null;
    $numbers = $senders;
    $sid = $config['sender_sid'] !== '' ? $config['sender_sid'] : (string) key($senders);
    if ($sid !== '') {
        $reply = whatsappOtpCall($config, WHATSAPP_OTP_MESSAGING . '/v2/Channels/Senders/' . rawurlencode($sid));
        if ($result = $stop($reply, false)) return $result;
        if ($reply['http'] === 404) {
            $issues[] = 'unknown';
        } else {
            $data = $reply['data'];
            $sender = [
                'number' => (string) preg_replace('/^whatsapp:/', '', (string) ($data['sender_id'] ?? '')),
                'status' => strtoupper((string) ($data['status'] ?? '')),
                'name' => (string) ($data['profile']['name'] ?? ''),
                'limit' => str_replace('Unavailable', '', (string) ($data['properties']['messaging_limit'] ?? '')),
            ];
            $numbers[] = 'whatsapp:' . $sender['number'];
            if (!in_array($sender['status'], ['ONLINE', 'ONLINE:UPDATING'], true)) $issues[] = 'offline';
            if ($senders && !isset($senders[$sid])) $issues[] = 'pool';
        }
    }
    // Twilio does not support the +1 555 numbers that WhatsApp itself hands out.
    if (preg_grep('/^whatsapp:\+1555\d{7}$/D', $numbers)) $issues[] = 'virtual';

    if ($service['http'] === 404) {
        array_unshift($issues, 'service');
    } else {
        $data = $service['data'];
        if (whatsappOtpHasKey($config) && strcasecmp((string) ($data['account_sid'] ?? ''), $config['account_sid']) !== 0) $issues[] = 'account';
        if (($data['whatsapp']['msg_service_sid'] ?? null) !== $config['messaging_sid']) $issues[] = 'link';
        if ((int) ($data['code_length'] ?? 0) !== 6) $issues[] = 'length';
    }
    return ['issues' => $issues, 'sender' => $sender];
}

/** Points the Verify service at the WhatsApp sender, with the six digits the site asks for. */
function whatsappOtpLink(array $config): bool
{
    $reply = whatsappOtpCall($config, whatsappOtpService($config), ['Whatsapp.MsgServiceSid' => $config['messaging_sid'], 'CodeLength' => 6]);
    return $reply['http'] >= 200 && $reply['http'] < 300;
}

/** $email is '' for no offer, 'here' on the sign-in page, or 'login' on a calculator, which has no email form. */
function whatsappOtpText(string $state, bool $arabic, string $email, string $channel = 'whatsapp', int $code = 0): string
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
    if ($email === 'here') $text .= $arabic ? ' ويمكنك استلام الرمز على بريدك الإلكتروني.' : ' You can also receive the code by email.';
    if ($email === 'login') $text .= $arabic ? ' أو سجّل الدخول من صفحة الدخول لتستلم الرمز على بريدك الإلكتروني.' : ' Or use the sign-in page to receive the code by email.';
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

/** Follows one message on a calculator page, in the line under the code field. */
function whatsappOtpCalculatorScript(): string
{
    return <<<'HTML'
<script>
let whatsappCodeWatch = 0;
async function watchWhatsappCode(delivery) {
    const watch = ++whatsappCodeWatch, note = document.querySelector('#otp-section small');
    const arabic = (document.documentElement.lang || 'ar').toLowerCase().startsWith('ar');
    note.setAttribute('role', 'status');
    note.textContent = arabic ? 'ننتظر تأكيد وصول الرمز إلى واتساب...' : 'Waiting for WhatsApp delivery confirmation...';
    for (let i = 0; i < 20; i++) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        if (watch !== whatsappCodeWatch) return;
        try {
            const fd = new FormData();
            fd.append('delivery', delivery);
            fd.append('lang', arabic ? 'ar' : 'en');
            const data = await (await fetch('../handlers/otp_status.php', { method: 'POST', body: fd })).json();
            if (watch !== whatsappCodeWatch) return;
            if (data.success && data.state !== 'pending') { note.textContent = data.message; return; }
        } catch (e) { /* the next check may work */ }
    }
    if (watch === whatsappCodeWatch) note.textContent = arabic ? 'لم يتأكد وصول الرمز بعد. إذا وصلك فأدخله هنا، وإلا فأعد الإرسال.' : 'Delivery is not confirmed yet. Enter the code if it arrived, or resend it.';
}
</script>
HTML;
}
