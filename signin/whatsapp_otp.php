<?php
// Deploys to /woodwork/includes/whatsapp_otp.php. Sign-in codes over Twilio's
// WhatsApp sender. Credentials live only in the database, never in this file.
declare(strict_types=1);

defined('WHATSAPP_OTP_API') || define('WHATSAPP_OTP_API', 'https://api.twilio.com');
defined('WHATSAPP_OTP_CALLBACK') || define('WHATSAPP_OTP_CALLBACK', 'https://khashabsindian.com/woodwork/handlers/otp_callback.php');

const WHATSAPP_OTP_SANDBOX = '+14155238886';
// Later entries win. Twilio callbacks can arrive out of order.
const WHATSAPP_OTP_ORDER = ['new', 'unknown', 'accepted', 'scheduled', 'queued', 'sending', 'sent', 'canceled', 'failed', 'undelivered', 'delivered', 'read'];

function whatsappOtpTables(PDO $pdo): void
{
    // Separate from woodwork_settings: the admin backup exports that whole table.
    $pdo->exec("CREATE TABLE IF NOT EXISTS woodwork_whatsapp_otp (
        id TINYINT NOT NULL PRIMARY KEY,
        enabled TINYINT(1) NOT NULL DEFAULT 0,
        account_sid VARCHAR(64) NOT NULL DEFAULT '',
        auth_token VARCHAR(128) NOT NULL DEFAULT '',
        sender VARCHAR(20) NOT NULL DEFAULT '',
        template_sid VARCHAR(64) NOT NULL DEFAULT ''
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS woodwork_otp_deliveries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        handle CHAR(32) NOT NULL UNIQUE,
        phone VARCHAR(20) NOT NULL,
        message_sid VARCHAR(64) NULL DEFAULT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'new',
        error_code INT NULL DEFAULT NULL,
        checked_at INT NOT NULL DEFAULT 0,
        created_at INT NOT NULL,
        updated_at INT NOT NULL,
        KEY idx_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

function whatsappOtpRow(PDO $pdo): array
{
    $empty = ['enabled' => 0, 'account_sid' => '', 'auth_token' => '', 'sender' => '', 'template_sid' => ''];
    try {
        $row = $pdo->query('SELECT enabled, account_sid, auth_token, sender, template_sid FROM woodwork_whatsapp_otp WHERE id = 1');
        $row = $row ? $row->fetch(PDO::FETCH_ASSOC) : false;
        return $row ?: $empty;
    } catch (PDOException $error) {
        return $empty;
    }
}

/** @return string[] names of the settings that are missing or malformed */
function whatsappOtpProblems(array $row): array
{
    $problems = [];
    if (!preg_match('/^AC[0-9a-f]{32}$/iD', (string) $row['account_sid'])) $problems[] = 'account_sid';
    if (!preg_match('/^[\x21-\x7e]{20,128}$/D', (string) $row['auth_token'])) $problems[] = 'auth_token';
    if (!preg_match('/^\+[1-9]\d{7,14}$/D', (string) $row['sender']) || $row['sender'] === WHATSAPP_OTP_SANDBOX) $problems[] = 'sender';
    if (!preg_match('/^HX[0-9a-f]{32}$/iD', (string) $row['template_sid'])) $problems[] = 'template_sid';
    return $problems;
}

/** Null means off, so the caller keeps its existing behaviour. */
function whatsappOtpConfig(PDO $pdo): ?array
{
    $row = whatsappOtpRow($pdo);
    return (int) $row['enabled'] === 1 && !whatsappOtpProblems($row) ? $row : null;
}

function whatsappOtpState(string $status): string
{
    if (in_array($status, ['delivered', 'read'], true)) return 'delivered';
    return in_array($status, ['failed', 'undelivered', 'canceled'], true) ? 'failed' : 'pending';
}

/** @return array{http:int, errno:int, data:array} */
function whatsappOtpCall(array $config, string $path, ?array $post = null): array
{
    $ch = curl_init(WHATSAPP_OTP_API . '/2010-04-01/Accounts/' . rawurlencode($config['account_sid']) . $path);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => $post === null ? 6 : 15,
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

function whatsappOtpRecord(PDO $pdo, string $handle, string $status, ?int $errorCode, ?string $messageSid = null): void
{
    if (!in_array($status, WHATSAPP_OTP_ORDER, true)) return;
    $order = "'" . implode("','", WHATSAPP_OTP_ORDER) . "'";
    $pdo->prepare('UPDATE woodwork_otp_deliveries SET message_sid = COALESCE(message_sid, ?) WHERE handle = ?')->execute([$messageSid, $handle]);
    $pdo->prepare("UPDATE woodwork_otp_deliveries SET status = ?, error_code = ?, updated_at = ?
        WHERE handle = ? AND FIELD(status, $order) < FIELD(?, $order)")
        ->execute([$status, $errorCode ?: null, time(), $handle, $status]);
}

/** @return array{handle:string, state:string} state is pending or failed; only Twilio can report delivered */
function whatsappOtpSend(PDO $pdo, array $config, string $toE164, string $otp): array
{
    whatsappOtpTables($pdo);
    $handle = bin2hex(random_bytes(16));
    $pdo->prepare('INSERT INTO woodwork_otp_deliveries (handle, phone, created_at, updated_at) VALUES (?, ?, ?, ?)')
        ->execute([$handle, $toE164, time(), time()]);
    $reply = whatsappOtpCall($config, '/Messages.json', [
        'To' => 'whatsapp:' . $toE164,
        'From' => 'whatsapp:' . $config['sender'],
        'ContentSid' => $config['template_sid'],
        'ContentVariables' => json_encode(['1' => $otp], JSON_FORCE_OBJECT),
        'StatusCallback' => WHATSAPP_OTP_CALLBACK . '?d=' . $handle,
    ]);
    $data = $reply['data'];
    $sid = (string) ($data['sid'] ?? '');
    if ($reply['http'] >= 200 && $reply['http'] < 300 && $sid !== '') {
        $status = strtolower((string) ($data['status'] ?? 'queued'));
        whatsappOtpRecord($pdo, $handle, $status, (int) ($data['error_code'] ?? 0), $sid);
        return ['handle' => $handle, 'state' => whatsappOtpState($status) === 'failed' ? 'failed' : 'pending'];
    }
    // A lost reply does not prove a lost message, so the code must stay usable.
    $lost = in_array($reply['errno'], [CURLE_OPERATION_TIMEOUTED, CURLE_GOT_NOTHING, CURLE_RECV_ERROR], true) || $reply['http'] >= 500;
    whatsappOtpRecord($pdo, $handle, $lost ? 'unknown' : 'failed', (int) ($data['code'] ?? 0));
    error_log('whatsapp_otp: http=' . $reply['http'] . ' curl=' . $reply['errno'] . ' code=' . (int) ($data['code'] ?? 0));
    return ['handle' => $handle, 'state' => $lost ? 'pending' : 'failed'];
}

/** Current state, asking Twilio at most every two seconds while it is undecided. */
function whatsappOtpCheck(PDO $pdo, string $handle): ?string
{
    $find = $pdo->prepare('SELECT message_sid, status, checked_at FROM woodwork_otp_deliveries WHERE handle = ?');
    $find->execute([$handle]);
    $row = $find->fetch(PDO::FETCH_ASSOC);
    if (!$row) return null;
    $state = whatsappOtpState((string) $row['status']);
    $config = whatsappOtpRow($pdo);
    if ($state !== 'pending' || !$row['message_sid'] || (int) $row['checked_at'] > time() - 2 || whatsappOtpProblems($config)) {
        return $state;
    }
    $pdo->prepare('UPDATE woodwork_otp_deliveries SET checked_at = ? WHERE handle = ?')->execute([time(), $handle]);
    $reply = whatsappOtpCall($config, '/Messages/' . rawurlencode((string) $row['message_sid']) . '.json');
    if ($reply['http'] === 200 && isset($reply['data']['status'])) {
        whatsappOtpRecord($pdo, $handle, strtolower((string) $reply['data']['status']), (int) ($reply['data']['error_code'] ?? 0));
        $find->execute([$handle]);
        $state = whatsappOtpState((string) $find->fetch(PDO::FETCH_ASSOC)['status']);
    }
    return $state;
}

/** Twilio's documented form signature: HMAC-SHA1 of the URL plus every sorted parameter. */
function whatsappOtpSigned(string $token, string $url, array $params, string $signature): bool
{
    ksort($params, SORT_STRING);
    foreach ($params as $name => $value) $url .= $name . $value;
    return $token !== '' && hash_equals(base64_encode(hash_hmac('sha1', $url, $token, true)), $signature);
}

function whatsappOtpFormParams(string $body): array
{
    // $_POST renames keys that contain dots or spaces, which would break the signature.
    $params = [];
    foreach (array_filter(explode('&', $body), 'strlen') as $pair) {
        $parts = explode('=', $pair, 2);
        $params[urldecode($parts[0])] = urldecode($parts[1] ?? '');
    }
    return $params;
}

function whatsappOtpText(string $state, bool $arabic, bool $offerEmail): string
{
    if ($state === 'delivered') {
        return $arabic ? 'وصل الرمز إلى واتساب. أدخله هنا لإكمال الدخول.' : 'The code reached your WhatsApp. Enter it here to continue.';
    }
    if ($state === 'pending') {
        return $arabic ? 'نرسل الرمز الآن إلى واتساب. ننتظر تأكيد وصوله...' : 'Sending the code to WhatsApp. Waiting for delivery confirmation...';
    }
    $text = $arabic
        ? 'لم يصل الرمز. تأكد أن الرقم صحيح وعليه واتساب، ثم أعد الإرسال.'
        : 'The code was not delivered. Check that the number is correct and uses WhatsApp, then resend.';
    if ($offerEmail) $text .= $arabic ? ' ويمكنك استلام الرمز على بريدك الإلكتروني.' : ' You can also receive the code by email.';
    return $text;
}
