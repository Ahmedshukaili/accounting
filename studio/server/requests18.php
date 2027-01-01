<?php
// Deploys to /acounting/woodwork/includes/studio_requests18.php. Shared by the
// customer handler and the admin list. PHP 7.1 syntax, like the other files.
declare(strict_types=1);
if (!defined('SINDIAN_STUDIO_REQUESTS') || SINDIAN_STUDIO_REQUESTS !== true) {
    http_response_code(403);
    exit;
}

const STUDIO_REQUEST_KINDS = [
    'closet' => ['خزانة', 'ks-wardrobe-v3'],
    'kitchen' => ['مطبخ', 'ks8-kitchen'],
    'interior-door' => ['باب داخلي', 'door7-interior-door'],
    'exterior-door' => ['باب خارجي', 'door7-exterior-door'],
];
// Only an approved quote sets 'quoted'; the list offers the other three.
const STUDIO_REQUEST_STATUSES = ['new' => 'جديد', 'contacted' => 'تم التواصل', 'quoted' => 'أُرسل عرض السعر', 'closed' => 'مغلق'];
const STUDIO_REQUESTS_PER_DAY = 30;
const STUDIO_REQUEST_MAILS = 5;

final class StudioRequestInvalid extends RuntimeException
{
}

function studioRequestTables(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS studio_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        reference VARCHAR(40) NOT NULL UNIQUE,
        customer_id INT NOT NULL,
        customer_name VARCHAR(190) NOT NULL DEFAULT '',
        customer_phone VARCHAR(40) NOT NULL DEFAULT '',
        kind VARCHAR(20) NOT NULL,
        title VARCHAR(190) NOT NULL DEFAULT '',
        size_text VARCHAR(80) NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        state MEDIUMTEXT NOT NULL,
        state_hash CHAR(64) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'new',
        emailed TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        KEY idx_status (status, created_at),
        KEY idx_customer (customer_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS studio_request_views (
        request_id INT NOT NULL,
        position TINYINT NOT NULL,
        label VARCHAR(120) NOT NULL DEFAULT '',
        image MEDIUMTEXT NOT NULL,
        PRIMARY KEY (request_id, position)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS studio_request_parts (
        request_id INT NOT NULL PRIMARY KEY,
        parts MEDIUMTEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

/**
 * The parts schedule, for management only: code, part, size, finish, fittings.
 * A page opened before this existed sends none.
 */
function studioRequestPartRows($value): array
{
    $rows = [];
    foreach (is_array($value) ? array_slice(array_values($value), 0, 200) : [] as $part) {
        $row = [];
        foreach ([12, 60, 40, 120, 160] as $i => $length) {
            $row[] = is_array($part) ? studioRequestText($part[$i] ?? null, $length) : '';
        }
        if ($row[0] !== '' && $row[1] !== '') {
            $rows[] = $row;
        }
    }
    return $rows;
}

function studioRequestParts(PDO $pdo, int $id): array
{
    $stmt = $pdo->prepare('SELECT parts FROM studio_request_parts WHERE request_id = ?');
    $stmt->execute([$id]);
    return studioRequestPartRows(json_decode((string) $stmt->fetchColumn(), true));
}

/** Plain text only. The live connection uses 3-byte utf8, so drop anything wider. */
function studioRequestText($value, int $length): string
{
    if (!is_string($value) || !preg_match('//u', $value)) {
        return '';
    }
    $value = (string) preg_replace('/[^\x{9}\x{A}\x{20}-\x{FFFF}]|[<>`"\x{7F}]/u', '', $value);
    preg_match('/^.{0,' . $length . '}/us', trim($value), $match);
    return $match[0] ?? '';
}

/**
 * An administrator later opens this design in the studio, which draws it as
 * markup. Allow numbers, flags and short tokens; free text only where the
 * studio itself keeps it, and without markup characters.
 */
function studioRequestState($value, string $key = '', int $depth = 0)
{
    if (is_int($value) || is_float($value) || is_bool($value) || $value === null) {
        return $value;
    }
    if (is_string($value)) {
        if (in_array($key, ['project', 'room', 'note'], true)) {
            return studioRequestText($value, 240);
        }
        // Decor textures include spaces, a slash, or an ampersand, such as "PM & TM".
        $decorTexture = $key === 'texture' && preg_match('/^[A-Za-z0-9 ._\/&-]{0,20}$/D', $value);
        if (!$decorTexture && !preg_match('/^[A-Za-z0-9#_.\-]{0,40}$/D', $value)) {
            throw new StudioRequestInvalid('invalid_design');
        }
        return $value;
    }
    if (!is_array($value) || $depth > 8 || count($value) > 80) {
        throw new StudioRequestInvalid('invalid_design');
    }
    $clean = [];
    foreach ($value as $name => $item) {
        if (!preg_match('/^[A-Za-z0-9_\-]{1,30}$/D', (string) $name)) {
            throw new StudioRequestInvalid('invalid_design');
        }
        $clean[$name] = studioRequestState($item, (string) $name, $depth + 1);
    }
    // The studio rebuilds a draft in another key order; keep equal designs equal.
    ksort($clean);
    return $clean;
}

/** @return array{kind: string, title: string, size: string, summary: string, state: string, views: array, parts: array} */
function studioRequestInput($input): array
{
    if (!is_array($input) || !is_string($input['kind'] ?? null) || !isset(STUDIO_REQUEST_KINDS[$input['kind']])
        || !is_array($input['state'] ?? null) || !is_array($input['views'] ?? null)) {
        throw new StudioRequestInvalid('invalid_design');
    }
    $state = studioRequestState($input['state']);
    if (!isset($state['w'], $state['h']) || !is_numeric($state['w']) || !is_numeric($state['h'])) {
        throw new StudioRequestInvalid('invalid_design');
    }
    $views = [];
    foreach (array_slice(array_values($input['views']), 0, 8) as $view) {
        $label = is_array($view) ? studioRequestText($view[0] ?? null, 100) : '';
        $image = is_array($view) && is_string($view[1] ?? null) && strlen($view[1]) <= 900000 ? $view[1] : '';
        $bytes = base64_decode($image, true);
        $info = $bytes ? @getimagesizefromstring($bytes) : false;
        if (!$info || $info[2] !== IMAGETYPE_JPEG) {
            throw new StudioRequestInvalid('invalid_image');
        }
        $views[] = [$label, base64_encode($bytes)];
    }
    if (!$views) {
        throw new StudioRequestInvalid('invalid_image');
    }
    return [
        'kind' => $input['kind'],
        'title' => studioRequestText($input['title'] ?? null, 80),
        'size' => studioRequestText($input['size'] ?? null, 60),
        'summary' => studioRequestText($input['summary'] ?? null, 6000),
        'state' => (string) json_encode($state, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION),
        'views' => $views,
        'parts' => studioRequestPartRows($input['parts'] ?? null),
    ];
}

/** @return array{reference: string, created: bool, notify: bool, id: int} */
function studioRequestSave(PDO $pdo, array $customer, array $request): array
{
    studioRequestTables($pdo);
    $id = (int) $customer['id'];
    $lock = 'studio-request-' . $id;
    $hash = hash('sha256', $request['kind'] . '|' . $request['state']);
    $keepParts = static function (int $request_id) use ($pdo, $request) {
        if (!empty($request['parts'])) {
            $pdo->prepare('INSERT IGNORE INTO studio_request_parts (request_id, parts) VALUES (?, ?)')
                ->execute([$request_id, json_encode($request['parts'], JSON_UNESCAPED_UNICODE)]);
        }
    };
    $ask = $pdo->prepare('SELECT GET_LOCK(?, 8)');
    $ask->execute([$lock]);
    if ((int) $ask->fetchColumn() !== 1) {
        throw new RuntimeException('Request lock unavailable');
    }
    $ask->closeCursor();
    try {
        // Reopening the same sheets must not create another request.
        $same = $pdo->prepare("SELECT id, reference FROM studio_requests WHERE customer_id = ? AND state_hash = ?
            AND status <> 'closed' AND created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY ORDER BY id DESC LIMIT 1");
        $same->execute([$id, $hash]);
        $row = $same->fetch(PDO::FETCH_ASSOC);
        $same->closeCursor();
        if ($row) {
            $keepParts((int) $row['id']);
            return ['id' => (int) $row['id'], 'reference' => $row['reference'], 'created' => false, 'notify' => false];
        }
        $recent = $pdo->prepare('SELECT COUNT(*), COALESCE(SUM(emailed = 1 AND created_at > UTC_TIMESTAMP() - INTERVAL 30 MINUTE), 0)
            FROM studio_requests WHERE customer_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY');
        $recent->execute([$id]);
        list($count, $emailed) = $recent->fetch(PDO::FETCH_NUM);
        $recent->closeCursor();
        if ((int) $count >= STUDIO_REQUESTS_PER_DAY) {
            throw new StudioRequestInvalid('limit');
        }
        $reference = 'ST-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(4)));
        $pdo->beginTransaction();
        try {
            $pdo->prepare("INSERT INTO studio_requests (reference, customer_id, customer_name, customer_phone, kind, title,
                size_text, summary, state, state_hash, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())")
                ->execute([$reference, $id, studioRequestText((string) $customer['full_name'], 120),
                    (string) preg_replace('/[^\d+]/', '', (string) $customer['phone']), $request['kind'], $request['title'],
                    $request['size'], $request['summary'], $request['state'], $hash]);
            $requestId = (int) $pdo->lastInsertId();
            $add = $pdo->prepare('INSERT INTO studio_request_views (request_id, position, label, image) VALUES (?,?,?,?)');
            foreach ($request['views'] as $i => $view) {
                $add->execute([$requestId, $i, $view[0], $view[1]]);
            }
            $keepParts($requestId);
            $pdo->commit();
        } catch (Throwable $error) {
            $pdo->rollBack();
            throw $error;
        }
        // Each design has its own PDF. Past this many in half an hour, the list still shows them all.
        return ['id' => $requestId, 'reference' => $reference, 'created' => true, 'notify' => (int) $emailed < STUDIO_REQUEST_MAILS];
    } finally {
        $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute([$lock]);
    }
}

function studioRequestSetting(PDO $pdo, string $key): string
{
    try {
        $stmt = $pdo->prepare('SELECT setting_value FROM woodwork_settings WHERE setting_key = ? LIMIT 1');
        $stmt->execute([$key]);
        return trim((string) $stmt->fetchColumn());
    } catch (Throwable $error) {
        return '';
    }
}

function studioRequestLoad(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM studio_requests WHERE id = ?');
    $stmt->execute([$id]);
    return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
}

/**
 * The same recipients as a saved quotation, all of them management. The cost is
 * only in the attached PDF, which $pdf builds from the request.
 */
function studioRequestNotify(PDO $pdo, int $id, callable $pdf): bool
{
    $emails = [studioRequestSetting($pdo, 'admin_notification_email'), studioRequestSetting($pdo, 'company_email')];
    try {
        $emails = array_merge($emails, $pdo->query("SELECT email FROM users WHERE role = 'admin'")->fetchAll(PDO::FETCH_COLUMN));
    } catch (Throwable $error) {
        error_log('studio_request recipients: ' . get_class($error));
    }
    $emails = array_unique(array_filter(array_map('trim', array_map('strval', $emails)), static function ($email) {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
    }));
    $row = studioRequestLoad($pdo, $id);
    if (!$emails || !$row) {
        return false;
    }
    $link = 'https://khashabsindian.com/acounting/woodwork/studio_requests.php#r' . $id;
    $rows = [];
    foreach (['العميل' => $row['customer_name'] ?: 'عميل', 'الجوال' => $row['customer_phone'],
        'العمل' => STUDIO_REQUEST_KINDS[$row['kind']][0], 'التصميم' => $row['title'], 'المقاس' => $row['size_text'],
        'المرجع' => $row['reference']] as $name => $value) {
        $rows[$name] = (string) $value;
    }
    $file = null;
    try {
        $file = [studioRequestPdfName($row), $pdf($pdo, $row)];
    } catch (Throwable $error) {
        // The request matters more than its attachment.
        error_log('studio_request pdf: ' . get_class($error) . ' line ' . $error->getLine());
    }
    $sent = studioRequestMail($pdo, $emails, 'طلب لوحات جديد ' . $row['reference'],
        'طلب عميل لوحات تصميمه من الاستوديو وينتظر التواصل معه. ' . ($file
            ? 'ملف PDF المرفق يضم سعر الحاسبة واللوحات' . (studioRequestParts($pdo, $id) ? ' وجدول القطع.' : '.') : 'تعذّر إرفاق ملف PDF، ويمكنك تنزيله من صفحة الطلب.'),
        $rows, $link, 'افتح الطلب واللوحات', 'يتطلب الرابط تسجيل الدخول بحساب الإدارة.', $file);
    if ($sent) {
        $pdo->prepare('UPDATE studio_requests SET emailed = 1 WHERE id = ?')->execute([$id]);
    } else {
        error_log('studio_request: notification email was not accepted');
    }
    return $sent;
}

/**
 * @param array<string, string> $rows
 * @param array{0: string, 1: string}|null $file a PDF's name and bytes
 */
function studioRequestMail(PDO $pdo, array $emails, string $subject, string $lead, array $rows, string $link, string $action, string $foot, ?array $file = null): bool
{
    $e = static function (string $text): string {
        return htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
    };
    $table = '';
    foreach (array_filter($rows, 'strlen') as $name => $value) {
        $table .= '<tr><td style="padding:8px 12px;color:#52665f;white-space:nowrap">' . $e($name)
            . '</td><td style="padding:8px 12px;font-weight:700"><bdi>' . $e($value) . '</bdi></td></tr>';
    }
    $body = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head>'
        . '<body style="margin:0;padding:24px;background:#f6f2ea;font-family:Tahoma,Arial,sans-serif;color:#342218">'
        . '<div style="max-width:560px;margin:auto;background:#fff;border-radius:10px;overflow:hidden">'
        . '<div style="background:#342218;color:#e3c698;padding:20px 24px;font-size:20px;font-weight:700">خشب سنديان</div>'
        . '<div style="padding:24px"><p style="margin:0 0 16px;font-size:17px">' . $e($lead) . '</p>'
        . '<table style="width:100%;border-collapse:collapse;background:#f7f5ef">' . $table . '</table>'
        . '<p style="margin:20px 0 0"><a href="' . $e($link) . '" style="display:inline-block;background:#865c28;color:#fff;'
        . 'text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:700">' . $e($action) . '</a></p>'
        . '<p style="color:#52665f;font-size:13px">' . $e($foot) . '</p></div></div></body></html>';
    $from = studioRequestSetting($pdo, 'company_email');
    if (!filter_var($from, FILTER_VALIDATE_EMAIL)) {
        $from = 'no-reply@khashabsindian.com';
    }
    $encode = static function (string $text): string {
        return '=?UTF-8?B?' . base64_encode($text) . '?=';
    };
    $type = ['Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64'];
    $message = chunk_split(base64_encode($body));
    if ($file) {
        $edge = 'sindian-' . bin2hex(random_bytes(12));
        $message = "--$edge\r\n" . implode("\r\n", $type) . "\r\n\r\n" . $message
            . "\r\n--$edge\r\nContent-Type: application/pdf; name=\"$file[0]\"\r\nContent-Transfer-Encoding: base64\r\n"
            . "Content-Disposition: attachment; filename=\"$file[0]\"\r\n\r\n" . chunk_split(base64_encode($file[1])) . "\r\n--$edge--\r\n";
        $type = ["Content-Type: multipart/mixed; boundary=\"$edge\""];
    }
    $headers = implode("\r\n", array_merge(['MIME-Version: 1.0', 'From: ' . $encode('خشب سنديان') . ' <' . $from . '>'], $type));
    $sent = false;
    foreach ($emails as $email) {
        $sent = @mail($email, $encode($subject), $message, $headers) || $sent;
    }
    return $sent;
}
