<?php
// Deploys to /acounting/woodwork/design_settings.php. Admin only.
// The calculator settings. The design studio reads the same options, rates, sizes
// and defaults, and quotes use the terms and notices saved here.
declare(strict_types=1);
require_once __DIR__ . '/../config/db_connect.php';
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';

function settingsReply(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

final class SettingsInvalid extends RuntimeException
{
}

if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    if ($post || isset($_GET['token'])) {
        settingsReply(403, ['success' => false, 'code' => 'signed_out', 'message' => 'توقفت جلسة الإدارة. تعديلاتك باقية هنا.']);
    }
    header('Location: ../index.php');
    exit;
}
if (empty($_SESSION['design_settings_token'])) {
    $_SESSION['design_settings_token'] = bin2hex(random_bytes(16));
}
$token = (string) $_SESSION['design_settings_token'];
session_write_close();
// Keeps a long edit signed in, and gives an open page the token of a session started after it.
if (isset($_GET['token'])) {
    settingsReply(200, ['success' => true, 'token' => $token]);
}

define('ADMIN_SETTINGS', true);
require_once dirname(__DIR__, 2) . '/woodwork/includes/calculator_pricing.php';
require_once dirname(__DIR__, 2) . '/woodwork/admin/functions/pricing_functions.php';

const SETTINGS_SWITCHES = ['option_prices', 'material_price', 'finish_price', 'accessories_price', 'appliances_price', 'total_in_result'];
// Quote settings: saved key => value when nothing is saved, as each reader has it.
const SETTINGS_QUOTES = [
    'admin_notification_email' => '', 'calculator_email_admin_on_quote' => '0', 'calculator_require_customer_details' => '1', 'calculator_quote_validity_days' => '14',
    'calculator_quote_notice_ar' => 'عرض السعر هذا إلكتروني وقد تختلف الأسعار النهائية بعد المعاينة والتنفيذ.',
    'calculator_quote_notice_en' => 'This quotation is electronically generated and final prices may differ after site inspection.',
    'calculator_terms_ar' => '', 'calculator_terms_en' => '',
];

/** @return array<string, string> the rows this page reads and writes */
function settingsRows(PDO $pdo, bool $lock = false): array
{
    $sql = "SELECT setting_key, setting_value FROM woodwork_settings WHERE setting_key IN ('pricing_all', 'woodwork_pricing', 'design_options', '" . implode("', '", array_keys(SETTINGS_QUOTES)) . "')"
        . " OR setting_key LIKE 'calculator_show_%' OR setting_key LIKE 'door_%' ORDER BY setting_key";
    return $pdo->query($sql . ($lock ? ' FOR UPDATE' : ''))->fetchAll(PDO::FETCH_KEY_PAIR);
}

function settingsStamp(array $rows): string
{
    return hash('sha256', json_encode($rows, JSON_UNESCAPED_UNICODE));
}

/**
 * Editable lists as customers get them. getPricingSettings() replaces a group that
 * was never saved with a built-in one, so those are shown too, marked as unsaved.
 */
function settingsLists(PDO $pdo, array $saved): array
{
    $shown = [];
    foreach (DESIGN_KINDS as $kind => $info) {
        $section = $info['section'];
        $live = loadPricingData($pdo, $section);
        foreach (calculatorGroups($kind) as $field => $group) {
            $list = [];
            foreach ((array) ($saved[$section][$group['from']] ?? $live[$group['from']] ?? []) as $key => $item) {
                if (!is_array($item)) {
                    continue;
                }
                $key = (string) $key;
                $prices = array_filter((array) ($item['thickness_prices'] ?? []), 'is_numeric');
                $list[] = ['key' => $key, 'name' => (string) ($item['name'] ?? $key), 'description' => is_string($item['description'] ?? null) ? $item['description'] : '',
                    'price' => is_numeric($item['price'] ?? null) ? (string) $item['price'] : '', 'hidden' => !empty($item['hidden'])]
                    + ($prices && !is_numeric($item['price'] ?? null) ? ['lowest' => (string) min($prices)] : [])
                    + ($field === 'size' ? ['width' => settingsCm($item['width'] ?? null), 'height' => settingsCm($item['height'] ?? null)] : []);
            }
            $shown[$kind][$field] = $list;
        }
    }
    return $shown;
}

function settingsCm($metres): string
{
    return is_numeric($metres) && $metres > 0 ? (string) round((float) $metres * 100, 3) : '';
}

function settingsAmount($value, string $what, bool $empty = false): ?string
{
    $text = is_scalar($value) ? trim((string) $value) : '';
    if ($text === '' && $empty) {
        return null;
    }
    if (!preg_match('/^\d{1,6}(\.\d{1,3})?$/', $text)) {
        throw new SettingsInvalid("اكتب السعر بالأرقام فقط: $what");
    }
    return $text;
}

function settingsText($value, int $max): string
{
    return is_string($value) ? mb_substr(trim($value), 0, $max) : '';
}

/** Puts one posted list into the saved settings, and keeps every field this page does not show. */
function settingsApplyList(array $old, array $posted, string $field, array &$newKeys): array
{
    $list = [];
    foreach (array_slice(array_values($posted), 0, 200) as $row) {
        $name = settingsText($row['name'] ?? '', 120);
        if ($name === '') {
            throw new SettingsInvalid('يوجد خيار بلا اسم. اكتب اسمه أو احذفه.');
        }
        $key = is_string($row['key'] ?? null) ? $row['key'] : '';
        if (!isset($old[$key])) {
            $temporary = $key;
            $key = $field . '_' . bin2hex(random_bytes(7));
            $newKeys[$temporary] = $key;
        }
        if (isset($list[$key])) {
            throw new SettingsInvalid('تكرر أحد الخيارات. أعد تحميل الصفحة.');
        }
        $item = is_array($old[$key] ?? null) ? $old[$key] : [];
        $item['name'] = $name === ($item['name'] ?? $key) ? $item['name'] ?? $name : $name;
        $description = settingsText($row['description'] ?? '', 500);
        if ($description !== (is_string($item['description'] ?? null) ? $item['description'] : '')) {
            $item['description'] = $description;
        }
        // A size without a price adds nothing. A wood with prices by thickness may have no price of its own.
        $price = settingsAmount($row['price'] ?? '', $name, $field === 'size' || !empty($item['thickness_prices']));
        if ($price === null) {
            unset($item['price']);
        } elseif (!is_numeric($item['price'] ?? null) || (float) $item['price'] !== (float) $price) {
            $item['price'] = $price + 0;
        }
        $hidden = !empty($row['hidden']);
        if ($hidden !== !empty($item['hidden'])) {
            if ($hidden) {
                $item['hidden'] = true;
            } else {
                unset($item['hidden']);
            }
        }
        if ($field === 'size' && $key !== 'custom') {
            foreach (['width', 'height'] as $side) {
                $typed = is_scalar($row[$side] ?? null) ? trim((string) $row[$side]) : '';
                if ($typed !== '' && (!is_numeric($typed) || $typed < 10 || $typed > 2000)) {
                    throw new SettingsInvalid("مقاس غير صحيح: $name");
                }
                if ($typed !== settingsCm($item[$side] ?? null)) {
                    if ($typed === '') {
                        unset($item[$side]);
                    } else {
                        $item[$side] = round($typed / 100, 5);
                    }
                }
            }
        }
        $list[$key] = $item;
    }
    return $list;
}

function settingsSave(PDO $pdo, array $in, array $files): void
{
    require_once __DIR__ . '/admin/functions/image_functions.php';
    $pdo->beginTransaction();
    $rows = settingsRows($pdo, true);
    if (!hash_equals(settingsStamp($rows), is_string($in['stamp'] ?? null) ? $in['stamp'] : '')) {
        throw new SettingsInvalid('تغيّرت الإعدادات من صفحة أخرى بعد فتح هذه الصفحة، فلم يُحفظ شيء. أعد تحميل الصفحة ثم كرّر تعديلك.');
    }
    $saved = designSavedPricing($pdo);
    $shown = settingsLists($pdo, $saved);
    $before = designOptions($pdo);
    $pricing = $saved;
    $newKeys = [];
    foreach (DESIGN_KINDS as $kind => $info) {
        $section = $info['section'];
        $live = loadPricingData($pdo, $section);
        foreach (calculatorGroups($kind) as $field => $group) {
            $posted = $in['lists'][$kind][$field] ?? null;
            if (!is_array($posted)) {
                throw new SettingsInvalid('لم تصل البيانات كاملة. أعد تحميل الصفحة ثم كرّر تعديلك.');
            }
            $comparable = array_map(static function ($row) {
                unset($row['lowest'], $row['photo']);
                return $row;
            }, $posted);
            $current = array_map(static function (array $row): array {
                unset($row['lowest']);
                return $row;
            }, $shown[$kind][$field]);
            // An untouched list is not rewritten, so built-in values never get saved by accident.
            if ($comparable != $current) {
                $pricing[$section][$group['from']] = settingsApplyList((array) ($saved[$section][$group['from']] ?? $live[$group['from']] ?? []), $posted, $field, $newKeys);
            }
        }
    }
    foreach (['base_price' => 'سعر الأساس للخزائن', 'mirror_door_price' => 'سعر باب المرآة'] as $name => $label) {
        $amount = settingsAmount($in['cabinet'][$name] ?? '', $label, true);
        $now = $pricing['cabinet'][$name] ?? null;
        if ($amount === null) {
            unset($pricing['cabinet'][$name]);
        } elseif (!is_numeric($now) || (float) $now !== (float) $amount) {
            $pricing['cabinet'][$name] = $amount + 0;
        }
    }

    $wanted = is_array($in['options'] ?? null) ? $in['options'] : [];
    // designClean() drops a fitting name that is half written. Here the admin must hear about it.
    foreach (DESIGN_KINDS as $kind => $info) {
        foreach (designExtras($kind) as $key => $row) {
            $pair = $wanted['extra_names'][$kind][$key] ?? null;
            if ($pair === null) {
                continue;
            }
            $ar = is_array($pair) && is_string($pair[0] ?? null) ? trim($pair[0]) : '';
            $en = is_array($pair) && is_string($pair[1] ?? null) ? trim($pair[1]) : '';
            if ($ar === '' || $en === '' || mb_strlen($ar) > 80 || mb_strlen($en) > 80) {
                throw new SettingsInvalid('اكتب اسم التجهيز بالعربية والإنجليزية، حتى 80 حرفاً (' . $info['ar'] . '): ' . $row[1]);
            }
        }
    }
    foreach (['under_2', 'from_2'] as $band) {
        $wanted['sliding'][$band] = settingsAmount($wanted['sliding'][$band] ?? '', 'إضافة الباب السحّاب') + 0;
    }
    foreach (DESIGN_KINDS as $kind => $info) {
        $amounts = [];
        foreach (designExtras($kind) as $key => $row) {
            $amount = settingsAmount($wanted['extras'][$kind][$key] ?? '', $row[1] . ' (' . $info['ar'] . ')', true);
            if ($amount !== null) {
                $amounts[$key] = $amount + 0;
            }
        }
        $wanted['extras'][$kind] = $amounts;
    }
    $sampleLabels = [
        'closet' => 'سعر عينة الخزانة',
        'kitchen' => 'سعر عينة المطبخ',
        'worktop' => 'سعر سطح العمل',
        'interior_wood' => 'سعر خشب الباب الداخلي',
        'exterior_wood' => 'سعر خشب الباب الرئيسي',
        'interior_core' => 'سعر حشوة الباب الداخلي',
    ];
    foreach (designSamplePriceLists() as $group => $keys) {
        $amounts = [];
        foreach ($keys as $key) {
            $amount = settingsAmount($wanted['sample_prices'][$group][$key] ?? '', $sampleLabels[$group] . ' · ' . $key, true);
            if ($amount !== null) {
                $amounts[$key] = $amount + 0;
            }
        }
        $wanted['sample_prices'][$group] = $amounts;
    }
    $doors = getDoorDimensionLimits($pdo);
    foreach (['interior-door', 'exterior-door'] as $kind) {
        // Door limits stay in the older rows until someone changes them here.
        if ($before['limits'][$kind] === null && ($wanted['limits'][$kind] ?? null) == designLimits($before, $kind, $doors)) {
            $wanted['limits'][$kind] = null;
        }
    }
    array_walk_recursive($wanted, static function (&$value) use ($newKeys) {
        if (is_string($value) && isset($newKeys[$value])) {
            $value = $newKeys[$value];
        }
    });
    $phones = is_array($wanted['mark']['phones'] ?? null) ? $wanted['mark']['phones'] : [];
    $wanted['mark'] = ['site' => trim((string) ($wanted['mark']['site'] ?? '')), 'phones' => array_values(array_filter(array_map('trim', array_map('strval', $phones)), 'strlen'))];
    $options = designClean($wanted);
    // designClean() quietly repairs bad values for visitors. Here the admin must hear about them.
    if ($options['limits'] != ($wanted['limits'] ?? null)) {
        throw new SettingsInvalid('راجع المقاسات: يجب أن يكون الحد الأدنى أقل من الأعلى، وكل مقاس بين 10 و2000 سم.');
    }
    if ($options['mark'] !== $wanted['mark']) {
        throw new SettingsInvalid('راجع العلامة المائية: اكتب الموقع مثل khashabsindian.com، ورقماً واحداً على الأقل بالأرقام فقط.');
    }
    foreach (DESIGN_KINDS as $kind => $info) {
        foreach (designMapGroups($kind) as $field => $from) {
            $list = $pricing[$info['section']][$from] ?? loadPricingData($pdo, $info['section'])[$from] ?? [];
            $old = (array) $before['map'][$kind][$field];
            foreach ((array) $options['map'][$kind][$field] as $i => $key) {
                // A link that was already broken may stay; a new one must point to a real option.
                if ($key !== '' && !isset($list[$key]) && (!in_array($key, $old, true) || isset($shown[$kind]) && settingsHad($shown[$kind], $from, $key, $kind))) {
                    throw new SettingsInvalid('خيار محذوف ما زال مرتبطاً بلون أو تصميم في الاستوديو (' . $info['ar'] . '). غيّر الربط أولاً، أو أخفِ الخيار بدل حذفه.');
                }
            }
        }
    }
    foreach (['woods', 'stones', 'doors'] as $list) {
        if (count($options['hidden'][$list]) >= count(designCatalogue()[$list])) {
            throw new SettingsInvalid('أبقِ لوناً واحداً ظاهراً على الأقل في كل قائمة.');
        }
    }

    $write = static function (string $key, string $value) use ($pdo, $rows): void {
        $sql = isset($rows[$key]) ? 'UPDATE woodwork_settings SET setting_value = ? WHERE setting_key = ?' : 'INSERT INTO woodwork_settings (setting_value, setting_key) VALUES (?, ?)';
        $pdo->prepare($sql)->execute([$value, $key]);
    };
    if ($pricing != $saved || json_encode($pricing) !== json_encode($saved)) {
        $write('pricing_all', json_encode($pricing, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    }
    if (json_encode($options) !== json_encode($before)) {
        $write(DESIGN_OPTIONS_KEY, json_encode($options, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    }
    $on = settingsSwitches($rows);
    foreach (SETTINGS_SWITCHES as $name) {
        $value = !empty($in['switches'][$name]);
        if ($value !== $on[$name]) {
            $write('calculator_show_' . $name, $value ? '1' : '0');
        }
    }
    $quotes = settingsQuotes($rows);
    foreach (settingsQuoteInput(is_array($in['quotes'] ?? null) ? $in['quotes'] : []) as $key => $value) {
        if ($value !== $quotes[$key]) {
            $write($key, $value);
        }
    }
    $photos = [];
    foreach ((array) ($files['photo']['name'] ?? []) as $slot => $name) {
        if (($files['photo']['error'][$slot] ?? 0) === UPLOAD_ERR_NO_FILE) {
            continue;
        }
        $file = ['name' => $name, 'tmp_name' => $files['photo']['tmp_name'][$slot], 'error' => $files['photo']['error'][$slot], 'size' => $files['photo']['size'][$slot]];
        $parts = explode('|', (string) $slot, 3);
        $group = count($parts) === 3 && isset(DESIGN_KINDS[$parts[0]]) ? calculatorGroups($parts[0])[$parts[1]] ?? null : null;
        $key = $newKeys[$parts[2] ?? ''] ?? $parts[2] ?? '';
        $exists = $group && isset($pricing[DESIGN_KINDS[$parts[0]]['section']][$group['from']][$key])
            || $group && in_array($key, array_column($shown[$parts[0]][$parts[1]], 'key'), true);
        if (!$exists || $group['photo'] === '' || !preg_match('/^[\p{L}\p{N}_\-]{1,120}$/u', $key)) {
            throw new SettingsInvalid('تعذّر ربط الصورة بخيارها.');
        }
        $info = $file['error'] === UPLOAD_ERR_OK && $file['size'] <= 5 * 1024 * 1024 ? @getimagesize($file['tmp_name']) : false;
        $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png'];
        if (!$info || !isset($types[$info[2]])) {
            throw new SettingsInvalid('الصورة يجب أن تكون JPG أو PNG وأصغر من 5 ميغابايت.');
        }
        $file['name'] = 'photo.' . $types[$info[2]];
        $file['type'] = $info['mime'];
        $photos[] = [$file, $group['photo'], $key];
    }
    $pdo->commit();
    foreach ($photos as list($file, $type, $key)) {
        if (!saveUploadedImage($file, $type, $key)) {
            throw new SettingsInvalid('حُفظت الإعدادات، لكن تعذّر حفظ صورة. أعد تحميل الصفحة ثم ارفعها من جديد.');
        }
    }
}

/** Whether the option was there before this save. */
function settingsHad(array $lists, string $from, string $key, string $kind): bool
{
    foreach (calculatorGroups($kind) as $field => $group) {
        if ($group['from'] === $from) {
            return in_array($key, array_column($lists[$field], 'key'), true);
        }
    }
    return false;
}

/** @return array<string, string> */
function settingsQuotes(array $rows): array
{
    $quotes = [];
    foreach (SETTINGS_QUOTES as $key => $value) {
        $quotes[$key] = str_replace("\r\n", "\n", (string) ($rows[$key] ?? $value));
    }
    return $quotes;
}

/** @return array<string, string> */
function settingsQuoteInput(array $in): array
{
    $clean = [];
    foreach (array_keys(SETTINGS_QUOTES) as $key) {
        if (!is_string($in[$key] ?? null)) {
            throw new SettingsInvalid('لم تصل البيانات كاملة. أعد تحميل الصفحة ثم كرّر تعديلك.');
        }
        $clean[$key] = $in[$key];
        if (mb_strlen($clean[$key]) > 8000) {
            throw new SettingsInvalid('أحد النصوص في عروض الأسعار طويل جداً. الحد 8000 حرف.');
        }
    }
    foreach (['calculator_email_admin_on_quote', 'calculator_require_customer_details'] as $key) {
        $clean[$key] = $clean[$key] === '1' ? '1' : '0';
    }
    $clean['admin_notification_email'] = trim($clean['admin_notification_email']);
    if ($clean['admin_notification_email'] !== '' && !filter_var($clean['admin_notification_email'], FILTER_VALIDATE_EMAIL)) {
        throw new SettingsInvalid('بريد مسؤول الحاسبة غير صحيح.');
    }
    if (!preg_match('/^[1-9]\d{0,2}$/D', $clean['calculator_quote_validity_days'])) {
        throw new SettingsInvalid('اكتب مدة صلاحية العرض بالأيام، من 1 إلى 999.');
    }
    return $clean;
}

/**
 * Registered customers with how they use the studio and calculators. Uses are counted
 * from the day counting began; requests and calculator quotes cover every day.
 */
function settingsPeople(PDO $pdo): array
{
    $zones = ['Asia/Muscat' => 'عُمان', 'Asia/Riyadh' => 'السعودية'];
    $people = ['since' => null, 'zone' => $zones[date_default_timezone_get()] ?? '', 'list' => []];
    try {
        $rows = $pdo->query('SELECT id, full_name, phone, email, created_at, last_login_at FROM woodwork_customers ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $error) {
        error_log('design_settings people: ' . get_class($error));
        return $people;
    }
    $by = [];
    foreach ($rows as $row) {
        $by[(int) $row['id']] = ['id' => (int) $row['id'], 'name' => (string) $row['full_name'], 'phone' => (string) $row['phone'], 'email' => (string) ($row['email'] ?? ''),
            'joined' => $row['created_at'], 'login' => $row['last_login_at'], 'uses' => 0, 'places' => new stdClass(), 'first' => null, 'last' => null,
            'requests' => 0, 'quotes' => 0, 'kinds' => new stdClass(), 'lastRequest' => null];
    }
    $later = static function (?string $a, ?string $b): ?string {
        return $a === null || ($b !== null && $b > $a) ? $b : $a;
    };
    try {
        foreach ($pdo->query('SELECT customer_id, place, uses, first_used_at, last_used_at FROM woodwork_customer_uses') as $use) {
            $id = (int) $use['customer_id'];
            $people['since'] = $people['since'] === null || $use['first_used_at'] < $people['since'] ? $use['first_used_at'] : $people['since'];
            if (!isset($by[$id])) {
                continue;
            }
            $by[$id]['uses'] += (int) $use['uses'];
            $by[$id]['places']->{$use['place']} = (int) $use['uses'];
            $by[$id]['first'] = $by[$id]['first'] === null || $use['first_used_at'] < $by[$id]['first'] ? $use['first_used_at'] : $by[$id]['first'];
            $by[$id]['last'] = $later($by[$id]['last'], $use['last_used_at']);
        }
    } catch (Throwable $error) {
        // No customer has opened a page since counting began.
    }
    try {
        foreach ($pdo->query('SELECT customer_id, kind, COUNT(*) AS n, MAX(created_at) AS last FROM studio_requests GROUP BY customer_id, kind') as $request) {
            $id = (int) $request['customer_id'];
            if (!isset($by[$id])) {
                continue;
            }
            $by[$id]['requests'] += (int) $request['n'];
            $by[$id]['kinds']->{$request['kind']} = (int) $request['n'];
            $by[$id]['lastRequest'] = $later($by[$id]['lastRequest'], $request['last']);
        }
    } catch (Throwable $error) {
        // No drawing requests yet.
    }
    try {
        // Calculator quotes keep the customer's id in user_id.
        // An approved studio quote is copied here too; those copies are left out, as the drawing request already counts.
        foreach ($pdo->query('SELECT user_id, COUNT(*) AS n, MAX(created_at) AS last FROM woodwork_quotes WHERE user_id IS NOT NULL AND details NOT LIKE \'%"_studio"%\' GROUP BY user_id') as $quote) {
            $id = (int) $quote['user_id'];
            if (isset($by[$id])) {
                $by[$id]['quotes'] = (int) $quote['n'];
                $by[$id]['lastQuote'] = $quote['last'];
            }
        }
    } catch (Throwable $error) {
        // No calculator quotes yet.
    }
    foreach ($by as $person) {
        $person['lastQuote'] = $person['lastQuote'] ?? null;
        // The latest sign of the customer: a counted visit, a sign-in, a request or a quote.
        $person['seen'] = $later($later($later($person['last'], $person['login']), $person['lastRequest']), $person['lastQuote']);
        $people['list'][] = $person;
    }
    return $people;
}

function settingsSwitches(array $rows): array
{
    $on = [];
    foreach (SETTINGS_SWITCHES as $name) {
        $on[$name] = in_array(trim((string) ($rows['calculator_show_' . $name] ?? '1')), ['1', 'on', 'yes'], true);
    }
    return $on;
}

if ($post) {
    if (!hash_equals($token, (string) ($_SERVER['HTTP_X_SETTINGS_TOKEN'] ?? '')) || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
        settingsReply(403, ['success' => false, 'message' => 'انتهت الجلسة. أعد تحميل الصفحة.']);
    }
    $in = json_decode(is_string($_POST['settings'] ?? null) ? $_POST['settings'] : '', true);
    if (!is_array($in)) {
        settingsReply(422, ['success' => false, 'message' => 'لم تصل البيانات. إن أرفقت صوراً كبيرة فصغّرها ثم أعد المحاولة.']);
    }
    try {
        settingsSave($pdo, $in, $_FILES);
    } catch (SettingsInvalid $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        settingsReply(422, ['success' => false, 'message' => $error->getMessage()]);
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('design_settings: ' . get_class($error) . ' line ' . $error->getLine());
        settingsReply(503, ['success' => false, 'message' => 'تعذّر الحفظ الآن. لم يتغير شيء. حاول مرة أخرى.']);
    }
    settingsReply(200, ['success' => true]);
}

$rows = settingsRows($pdo);
$saved = designSavedPricing($pdo);
$options = designOptions($pdo);
$lists = settingsLists($pdo, $saved);
$groups = [];
$unsaved = [];
foreach (DESIGN_KINDS as $kind => $info) {
    foreach (calculatorGroups($kind) as $field => $group) {
        $groups[$kind][$field] = ['ar' => $group['ar'], 'unit' => $group['unit'], 'photo' => $group['photo'] !== '', 'from' => $group['from']];
        if (!isset($saved[$info['section']][$group['from']])) {
            $unsaved[] = $kind . '|' . $field;
        }
        if ($group['photo'] !== '') {
            foreach ($lists[$kind][$field] as $i => $item) {
                $lists[$kind][$field][$i]['photo'] = calculatorPhoto($pdo, $group['photo'], $item['key']);
            }
        }
    }
}
$doors = getDoorDimensionLimits($pdo);
$bounds = [];
$sizeNames = [];
$mapGroups = [];
foreach (DESIGN_KINDS as $kind => $info) {
    $options['limits'][$kind] = designLimits($options, $kind, $doors);
    $bounds[$kind] = designDrawn($kind);
    $sizeNames[$kind] = array_map(static function (array $pair): string {
        return $pair[0];
    }, calculatorSizeNames($kind));
    foreach (designMapGroups($kind) as $field => $from) {
        foreach ($groups[$kind] as $name => $group) {
            if ($group['from'] === $from) {
                $mapGroups[$kind][$field] = $name;
            }
        }
    }
}
$options['names'] = array_map(static function (array $names) {
    return (object) $names;
}, $options['names']);
$extras = [];
foreach (DESIGN_KINDS as $kind => $info) {
    foreach (designExtras($kind) as $key => list($group, $ar, $en, $unit, , $link, $part)) {
        // The mirror door has its own field, in the cabinet prices.
        if ($key !== 'mirror_door') {
            $extras[$kind][] = ['key' => $key, 'group' => $group, 'name' => $ar, 'en' => $en, 'unit' => $unit, 'link' => array_slice($link, 0, 2), 'part' => $part];
        }
    }
    $options['extra_names'][$kind] = (object) $options['extra_names'][$kind];
    $options['extras'][$kind] = (object) $options['extras'][$kind];
}
foreach (array_keys(designSamplePriceLists()) as $group) {
    $options['sample_prices'][$group] = (object) ($options['sample_prices'][$group] ?? []);
}
$data = [
    'extras' => $extras,
    'token' => $token, 'stamp' => settingsStamp($rows), 'kinds' => DESIGN_KINDS, 'groups' => $groups, 'lists' => $lists, 'unsaved' => $unsaved,
    'cabinet' => ['base_price' => (string) ($saved['cabinet']['base_price'] ?? ''), 'mirror_door_price' => (string) ($saved['cabinet']['mirror_door_price'] ?? '')],
    'options' => $options, 'bounds' => $bounds, 'sizes' => $sizeNames, 'maps' => $mapGroups, 'switches' => settingsSwitches($rows), 'quotes' => settingsQuotes($rows),
    'catalogue' => designCatalogue(), 'depths' => DESIGN_DEPTHS, 'people' => settingsPeople($pdo),
];
?><!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>إعدادات الاستوديو والحاسبات | خشب سنديان</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:#f6f2ea;color:#342218;font:400 16px/1.55 Tajawal,Tahoma,Arial,sans-serif}
header{background:#261910;color:#fff;padding:14px 20px;display:flex;gap:8px 18px;align-items:center;flex-wrap:wrap}
h1{font-size:20px;margin:0;margin-inline-end:auto}header a{color:#e3c698}
.tabs{position:sticky;top:0;z-index:3;background:#261910;display:flex;gap:4px;padding:8px 20px;overflow-x:auto}
.tabs button{flex:none;min-height:42px;padding:6px 16px;border:0;border-radius:2px;background:none;color:#e3d7c9;font:500 15px Tajawal,Tahoma,sans-serif;cursor:pointer}
.tabs [aria-selected=true]{background:#e3c698;color:#261910;font-weight:700}
main{max-width:1180px;margin:auto;padding:18px 20px 110px}
section{background:#fff;border:1px solid #e3d8c6;border-radius:2px;padding:18px;margin-bottom:16px}
h2{font-size:18px;margin:0 0 4px}.hint{color:#6b5846;font-size:14px;margin:0 0 14px;max-width:80ch}
table{width:100%;border-collapse:collapse}th{text-align:start;font-size:14px;font-weight:500;color:#6b5846;padding:4px 6px}
td{padding:6px;vertical-align:middle;border-top:1px solid #efe8dc}
input,select,textarea{font:inherit;color:inherit;border:1px solid #d3c4ab;border-radius:2px;background:#fff;padding:7px 10px;min-height:42px;width:100%}
select{unicode-bidi:plaintext;text-overflow:ellipsis}bdi{white-space:nowrap}input[inputmode]{direction:ltr;text-align:end}input[type=checkbox]{width:20px;height:20px;min-height:0;accent-color:#342218;margin:0}
.options tr.off input:not([type]),.options tr.off .thumb{opacity:.5}
.options td:nth-child(1){width:76px}.options td:nth-child(2){width:64px}.options .money{width:120px}.options .mid{width:76px;text-align:center}.options .size{width:92px}
.move{display:flex;gap:2px}.move button,.x{width:34px;height:38px;border:1px solid #e3d8c6;border-radius:2px;background:#fff;cursor:pointer;color:inherit;font-size:15px}
.move button:disabled{opacity:.3}.x{border:0;color:#8d2b18;font-size:22px}
.thumb{position:relative;display:grid;place-items:center;width:52px;height:46px;border:1px dashed #a08d76;border-radius:2px;overflow:hidden;cursor:pointer;font-size:12px;color:#6b5846}
.thumb img{width:100%;height:100%;object-fit:cover}.thumb input{position:absolute;inset:0;opacity:0;cursor:pointer;height:100%}
.extras{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:0 28px}.extras label{display:grid;grid-template-columns:minmax(0,1fr) 130px;gap:12px;align-items:center;padding:6px 0;border-top:1px solid #efe8dc}
.extras small{display:block;color:#6b5846;font-size:13px}.extras .open input{border-color:#c98a3a;background:#fff9ee}.extras input::placeholder{color:#7a6957;font-size:14px}h3{font-size:16px;margin:18px 0 6px}
.tag{display:inline-block;font-size:12.5px;color:#7a5312;background:#f8e8cb;border-radius:2px;padding:1px 8px;margin-top:4px}
.add{margin-top:12px;min-height:42px;padding:6px 16px;border:1px solid #342218;border-radius:2px;background:#fff;color:#342218;font:500 15px Tajawal,sans-serif;cursor:pointer}
.finishes{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:8px 20px}
.finishes label,.finishes .row{display:grid;grid-template-columns:28px minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:center}
.colours td{padding:5px 6px}.colours td:first-child{width:40px}.colours td:last-child{width:66px;text-align:center}.colours i{display:block}.colours i,.finishes i{width:28px;height:28px;border-radius:2px;border:1px solid #0003}
.broken{border-color:#b4482f;background:#fdf3f0}
.fields{display:flex;gap:14px 20px;flex-wrap:wrap}.fields label{display:grid;gap:4px;width:220px;font-size:15px}
.checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:4px 20px}.check{display:flex;gap:10px;align-items:center;min-height:42px;cursor:pointer}
.save{position:fixed;bottom:0;inset-inline:0;background:#fff;border-top:1px solid #e3d8c6;padding:12px 20px;display:flex;gap:14px;align-items:center;justify-content:center;z-index:4}
.save button{min-height:46px;padding:8px 30px;border:0;border-radius:2px;background:#342218;color:#fff;font:700 16px Tajawal,sans-serif;cursor:pointer}.save button:disabled{opacity:.45;cursor:default}
.save p{margin:0}.save .bad{color:#8d2b18}.save .good{color:#1c6a4c}
.jumps{position:sticky;top:58px;z-index:2;display:flex;gap:6px;overflow-x:auto;padding:8px 0;margin:-18px 0 12px;background:#f6f2ea}
.jumps button{flex:none;min-height:38px;padding:4px 14px;border:1px solid #d3c4ab;border-radius:20px;background:#fff;color:inherit;font:500 14px Tajawal,sans-serif;cursor:pointer}
.jumps button:hover{background:#efe4d2}section{scroll-margin-top:112px}
.parts{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.parts button{min-height:38px;padding:4px 14px;border:1px solid #d3c4ab;border-radius:2px;background:#fff;color:inherit;font:500 14px Tajawal,sans-serif;cursor:pointer}
.parts [aria-pressed=true]{background:#342218;border-color:#342218;color:#fff}
#page .extras{grid-template-columns:minmax(0,1fr)}
.extras .fit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 130px;gap:3px 10px;align-items:center;padding:8px 0;border-top:1px solid #efe8dc}
.extras .fit small{grid-column:1/-1;color:#6b5846;font-size:13px}
.extras .fit input{min-height:38px;padding:5px 9px}.extras .fit .open input[inputmode]{border-color:#c98a3a;background:#fff9ee}.extras .fit.changed .names input{border-color:#8a6a2f}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:14px}.tile{background:#f6f2ea;border:1px solid #e3d8c6;padding:10px 12px}.tile b{display:block;font-size:24px}.tile span{font-size:14px;color:#6b5846}
.people td{font-size:15px}.people td small{display:block;color:#6b5846;font-size:13px;white-space:normal}.people .n{text-align:center;white-space:nowrap}.people td:first-child{min-width:170px}.people th button{border:0;background:none;font:inherit;color:inherit;cursor:pointer;padding:0;text-decoration:underline dotted}
.tools{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px}.tools input,.tools select{width:auto;min-width:200px}
:focus-visible{outline:3px solid #c4a35a;outline-offset:1px}
@media(max-width:760px){.jumps{top:58px;margin:-14px 0 10px}.extras .fit{grid-template-columns:minmax(0,1fr) 110px}.extras .fit input[dir=ltr]{grid-column:1/-1;grid-row:2}.extras .fit input[inputmode]{grid-column:2;grid-row:1}.tools input,.tools select{width:100%}
.people thead{display:none}.people tr{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;padding:12px 0;border-top:1px solid #e3d8c6}.people td{border:0;padding:0;text-align:start!important}.people td:first-child{grid-column:1/-1}.people td[data-label]::before{content:attr(data-label) ': ';color:#6b5846;font-size:13px}main{padding:12px 10px 130px}section{padding:14px 12px}.tabs{padding:8px 10px}
.options thead{display:none}.options tr{display:grid;grid-template-columns:76px 60px minmax(0,1fr) 40px;gap:8px;padding:12px 0;border-top:1px solid #e3d8c6}
.options td{border:0;padding:0;width:auto!important}.options .name{grid-column:3/5}.options .about{grid-column:1/-1}.options .money{grid-column:1/3}.options .size{grid-column:span 2}.options .mid{text-align:start;grid-column:3}.options .mid:last-child{grid-column:4;align-self:end}
.options td[data-label]::before{content:attr(data-label);display:block;font-size:13px;color:#6b5846}
.limits th,.limits td{padding:4px 3px;font-size:14px}.limits input{padding:6px 5px}.finishes,.extras{grid-template-columns:minmax(0,1fr)}.colours thead{display:none}.colours tr{display:grid;grid-template-columns:28px minmax(0,1fr) minmax(0,1fr);gap:6px 10px;padding:12px 0;border-top:1px solid #e3d8c6}.colours td{border:0;padding:0;width:auto!important}.colours td:nth-child(4){grid-column:2/3}.colours td:last-child{display:flex;gap:8px;align-items:center;text-align:start}.colours td:last-child::after{content:'ظاهر'}.fields label{width:100%}
.save{flex-wrap:wrap;gap:6px 14px;padding:10px}}
</style></head><body>
<header><h1>إعدادات الاستوديو والحاسبات</h1><a href="studio.php">الاستوديو</a><a href="studio_requests.php">طلبات اللوحات</a><a href="admin_settings.php">إعدادات النجارة</a></header>
<div class="tabs" role="tablist" id="tabs"></div>
<main id="page"></main>
<div class="save"><p id="status" role="status">كل تعديل هنا يظهر في الحاسبات والاستوديو بعد الحفظ.</p><button type="button" id="save" disabled>احفظ</button></div>
<script type="application/json" id="data"><?= json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?></script>
<script>
const data = JSON.parse(document.getElementById('data').textContent), { kinds, groups, lists, options, catalogue } = data;
const page = document.getElementById('page'), saveButton = document.getElementById('save'), status = document.getElementById('status');
const files = new Map();
let tab = 'kitchen', dirty = false, made = 0;
const h = (tag, props = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) key in el && key !== 'list' ? el[key] = value : el.setAttribute(key, value);
  el.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
  return el;
};
const digits = text => text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').trim();
let refresh = () => {};
const touch = () => { refresh(); dirty = true; saveButton.disabled = false; status.className = ''; status.textContent = 'لديك تعديلات لم تُحفظ.'; };
const text = (value, set, props = {}) => h('input', { value: value ?? '', oninput: e => { set(props.inputMode ? digits(e.target.value) : e.target.value); touch(); }, ...props });
const number = (value, set, label) => text(value, set, { inputMode: 'decimal', autocomplete: 'off', ariaLabel: label });
const tick = (on, set, label) => h('input', { type: 'checkbox', checked: on, ariaLabel: label, onchange: e => { set(e.target.checked); touch(); } });
const pickList = (choices, value, set, label) => h('select', { ariaLabel: label, onchange: e => { set(e.target.value); touch(); } }, choices.map(([key, name]) => h('option', { value: key, selected: String(key) === String(value) }, name)));
const card = (title, hint, ...body) => h('section', {}, h('h2', {}, title), hint && h('p', { className: 'hint' }, hint), ...body);
const units = { area: 'ر.ع للمتر المربع', door: 'ر.ع للباب', each: 'ر.ع' };
const linked = (kind, field, key) => Object.entries(data.maps[kind]).some(([map, group]) => group === field && [].concat(options.map[kind][map]).includes(key));

function optionTable(kind, field) {
  const group = groups[kind][field], rows = lists[kind][field], sized = field === 'size', body = h('tbody');
  const fill = () => body.replaceChildren(...rows.map((item, i) => {
    const slot = kind + '|' + field + '|' + item.key, picked = files.get(slot);
    const move = by => { rows.splice(i + by, 0, rows.splice(i, 1)[0]); touch(); fill(); };
    const src = picked ? URL.createObjectURL(picked) : item.photo;
    const thumb = group.photo && h('label', { className: 'thumb', title: 'اختر صورة' }, src ? h('img', { src, alt: '', onerror: e => { if (/\.jpg$/.test(e.target.src)) e.target.src = e.target.src.replace(/\.jpg$/, '.png'); else e.target.replaceWith('صورة'); } }) : 'صورة',
      h('input', { type: 'file', accept: 'image/jpeg,image/png', ariaLabel: 'صورة ' + item.name, onchange: e => { if (e.target.files[0]) { files.set(slot, e.target.files[0]); touch(); fill(); } } }));
    const remove = () => {
      if (linked(kind, field, item.key)) { alert('هذا الخيار مرتبط بألوان أو تصاميم في الاستوديو. غيّر الربط أسفل الصفحة أولاً، أو أخفِه.'); return; }
      if (confirm('حذف «' + item.name + '»؟ العروض المحفوظة سابقاً لا تتغير.')) { rows.splice(i, 1); files.delete(slot); touch(); fill(); }
    };
    return h('tr', { className: item.hidden ? 'off' : '' },
      h('td', {}, h('div', { className: 'move' }, h('button', { type: 'button', title: 'أعلى', ariaLabel: 'انقل ' + item.name + ' لأعلى', disabled: !i, onclick: () => move(-1) }, '↑'), h('button', { type: 'button', title: 'أسفل', ariaLabel: 'انقل ' + item.name + ' لأسفل', disabled: i === rows.length - 1, onclick: () => move(1) }, '↓'))),
      h('td', {}, thumb || ''),
      h('td', { className: 'name' }, text(item.name, v => item.name = v, { ariaLabel: 'الاسم', placeholder: 'الاسم' }), Object.values(data.maps[kind]).includes(field) && field !== 'finish' && field !== 'features' && field !== 'thickness' && !linked(kind, field, item.key) && h('span', { className: 'tag' }, 'لا يوصل إليه أي لون في الاستوديو')),
      sized ? null : h('td', { className: 'about' }, text(item.description, v => item.description = v, { ariaLabel: 'الوصف', placeholder: 'وصف قصير' })),
      sized && ['width', 'height'].map(side => h('td', { className: 'size', 'data-label': side === 'width' ? 'العرض سم' : 'الارتفاع سم' }, item.key === 'custom' ? '–' : number(item[side], v => item[side] = v, side === 'width' ? 'العرض' : 'الارتفاع'))),
      h('td', { className: 'money', 'data-label': units[group.unit] }, h('input', { value: item.price, inputMode: 'decimal', autocomplete: 'off', ariaLabel: 'سعر ' + item.name, placeholder: item.lowest ? 'أقل سعر ' + item.lowest : '', oninput: e => { item.price = digits(e.target.value); touch(); } })),
      h('td', { className: 'mid', 'data-label': 'ظاهر' }, tick(!item.hidden, on => { item.hidden = !on; fill(); }, 'ظاهر للعميل')),
      h('td', { className: 'mid' }, h('button', { type: 'button', className: 'x', title: 'احذف', ariaLabel: 'احذف ' + item.name, onclick: remove }, '×')));
  }));
  fill();
  const heads = ['الترتيب', '', 'الاسم', ...(sized ? ['العرض سم', 'الارتفاع سم'] : ['الوصف']), units[group.unit], 'ظاهر', ''];
  const many = field === 'features' || field === 'accessories';
  return card(group.ar, [many ? 'غيّر الاسم أو الوصف هنا كما تريد، وأضف خياراً أو احذف خياراً. الاسم الجديد يظهر للعميل في الحاسبة بعد الحفظ، والعروض المحفوظة سابقاً تحتفظ بالاسم القديم.' : '',
    data.unsaved.includes(kind + '|' + field) ? 'هذه قيم مبدئية من البرنامج لم تُحفظ بعد. تُحفظ عندما تعدّل فيها.' : ''].filter(Boolean).join(' '),
    h('table', { className: 'options' }, h('thead', {}, h('tr', {}, heads.map(name => h('th', {}, name)))), body),
    h('button', { type: 'button', className: 'add', onclick: () => { rows.push({ key: 'new' + ++made, name: '', description: '', price: '', hidden: false, ...(sized ? { width: '', height: '' } : {}) }); touch(); fill(); body.lastChild.querySelector('.name input').focus(); } }, 'أضف خياراً'));
}
/** Every fitting the studio can draw. A blank field uses the linked price above, or counts as part of the main price. */
const sampleNames = {
  closet: [['egger','إيجر'],['edc26','دانوب'],['medad','مداد'],['hijazi','حجازي']],
  kitchen: [['egger','إيجر'],['edc26','دانوب'],['medad','مداد'],['hijazi','حجازي']],
  worktop: [['egger','إيجر'],['edc26','دانوب'],['medad','مداد'],['hijazi','حجازي']],
  interior_wood: [['DOOR-AFRICAN-TEAK-IROKO','التيك الأفريقي'],['DOOR-BURMESE-TEAK','التيك البورمي'],['DOOR-WHITE-OAK','البلوط الأبيض'],['DOOR-RED-MERANTI','الميرانتي'],['DOOR-SAPELE','السابيلي'],['DOOR-AFRICAN-MAHOGANY','الماهوجني الأفريقي'],['DOOR-PINE','الصنوبر'],['DOOR-BEECH','الزان'],['DOOR-AMERICAN-WALNUT','الجوز الأمريكي'],['DOOR-ASH','الآش']],
  exterior_wood: [['DOOR-AFRICAN-TEAK-IROKO','التيك الأفريقي'],['DOOR-BURMESE-TEAK','التيك البورمي'],['DOOR-WHITE-OAK','البلوط الأبيض'],['DOOR-RED-MERANTI','الميرانتي'],['DOOR-SAPELE','السابيلي'],['DOOR-AFRICAN-MAHOGANY','الماهوجني الأفريقي'],['DOOR-PINE','الصنوبر'],['DOOR-BEECH','الزان'],['DOOR-AMERICAN-WALNUT','الجوز الأمريكي'],['DOOR-ASH','الآش']],
  interior_core: [['CORE-MARINE-PLYWOOD','أبلكاش بحري'],['CORE-MR-MDF','إم دي إف مقاوم للرطوبة'],['CORE-MDF','إم دي إف'],['CORE-NATURAL-VENEER','قشرة خشب طبيعية'],['CORE-TUBULAR-CHIPBOARD','خشب حبيبي مفرغ'],['CORE-BLOCKBOARD','بلوك بورد']],
};
function samplePriceFields(kind) {
  options.sample_prices = options.sample_prices || {};
  const groups = kind === 'kitchen' ? [['kitchen','أسعار مصادر العينات','سعر واحد لكل مصدر، بنفس وحدة سعر خشب خزائن المطبخ (ر.ع للمتر المربع). اترك الحقل فارغاً ليبقى سعر لون الخشب الحالي.'],
    ['worktop','أسعار سطح العمل حسب المصدر','سعر واحد لكل مصدر يُختار لسطح العمل، بنفس وحدة سعر سطح العمل الحالي. اترك الحقل فارغاً ليبقى سعر الحجر الحالي.']]
    : kind === 'closet' ? [['closet','أسعار مصادر العينات','سعر واحد لكل مصدر، بنفس وحدة سعر خشب الخزائن (ر.ع للمتر المربع). اترك الحقل فارغاً ليبقى سعر لون الخشب الحالي.']]
    : kind === 'interior-door' ? [['interior_wood','أسعار خشب الباب الداخلي','سعر لكل نوع خشب، بنفس وحدة سعر خشب الباب الداخلي. اترك الحقل فارغاً ليبقى سعر اللون الحالي.'],
      ['interior_core','أسعار الحشوة','سعر لكل حشوة يُضاف على مساحة الباب نفسها. الحقل الفارغ يعني أن الحشوة لا تضيف شيئاً.']]
    : [['exterior_wood','أسعار خشب الباب الرئيسي','سعر لكل نوع خشب، بنفس وحدة سعر مادة الباب الرئيسي. اترك الحقل فارغاً ليبقى سعر اللون الحالي.']];
  return groups.map(([group, title, hint]) => {
    options.sample_prices[group] = options.sample_prices[group] || {};
    const own = options.sample_prices[group];
    return card(title, hint, h('div', { className: 'fields' }, sampleNames[group].map(([key, name]) =>
      h('label', {}, name + '، ر.ع للمتر المربع', number(own[key] ?? '', v => v === '' ? delete own[key] : own[key] = v, 'سعر ' + name)))));
  });
}
function extraFields(kind) {
  const own = options.extras[kind], main = kind.endsWith('door') ? 'ضمن سعر الباب' : 'ضمن سعر المتر', fields = [];
  const names = { each: 'للقطعة', drawer: 'للدرج', door: 'للباب', leaf: 'للضلفة', pane: 'للوح', bay: 'للوحدة', metre: 'للمتر الطولي', once: 'مرة واحدة' };
  const linkedPrice = ({ link: [field, key] }) => field && !data.unsaved.includes(kind + '|' + field) ? lists[kind][field].find(item => item.key === key && +item.price > 0) : null;
  const list = data.extras[kind], groups = [...new Set(list.map(row => row.group))];
  const renamed = options.extra_names[kind], nameOf = row => renamed[row.key]?.[0] || row.name;
  let part = 'all';
  const bar = h('div', { className: 'parts' }), body = h('div');
  const show = () => {
    bar.replaceChildren(...['all', ...groups].map(group => h('button', { type: 'button', 'aria-pressed': String(group === part), onclick: () => { part = group; show(); } },
      group === 'all' ? 'الكل (' + list.length + ')' : group + ' (' + list.filter(row => row.group === group).length + ')')));
    body.replaceChildren(...groups.filter(group => part === 'all' || group === part).map(group => [h('h3', {}, group), h('div', { className: 'extras' }, list.filter(row => row.group === group).map(row => {
      const about = h('small'), input = number(own[row.key], v => v === '' ? delete own[row.key] : own[row.key] = v, 'سعر ' + nameOf(row));
      // A name is kept only when it differs from the built-in one, so restoring the old name removes the change.
      const name = (j, value) => {
        const pair = [0, 1].map(k => renamed[row.key]?.[k] ?? [row.name, row.en][k]);
        pair[j] = value;
        pair[0].trim() === row.name && pair[1].trim() === row.en ? delete renamed[row.key] : renamed[row.key] = pair;
        box.classList.toggle('changed', !!renamed[row.key]);
      };
      const box = h('div', { className: 'fit' + (renamed[row.key] ? ' changed' : '') },
        text(nameOf(row), v => name(0, v), { ariaLabel: 'اسم التجهيز بالعربية', placeholder: row.name, maxLength: 80, title: 'الاسم الأصلي: ' + row.name }),
        text(renamed[row.key]?.[1] || row.en, v => name(1, v), { ariaLabel: 'اسم التجهيز بالإنجليزية', placeholder: row.en, maxLength: 80, dir: 'ltr', title: 'الاسم الأصلي: ' + row.en }),
        input, about);
      fields.push(() => {
        const from = linkedPrice(row), set = own[row.key] !== undefined;
        input.placeholder = from ? from.price : row.part ? main : 'بلا سعر';
        about.textContent = 'ر.ع ' + names[row.unit] + (set ? +own[row.key] === 0 ? ' · ضمن السعر' : '' : from ? ' · من «' + from.name + '»' : '') + (renamed[row.key] ? ' · الاسم الأصلي: ' + row.name : '');
        box.classList.toggle('open', !set && !from && !row.part);
      });
      return box;
    }))]).flat());
    refresh();
  };
  const note = h('p', { className: 'hint' });
  refresh = () => {
    fields.forEach(fill => fill());
    const open = list.filter(row => own[row.key] === undefined && !row.part && !linkedPrice(row)).length;
    note.textContent = open ? 'بلا سعر حتى الآن: ' + open + '. تظهر في الفاتورة باسمها، ولا تدخل في الإجمالي.' : 'كل التجهيزات لها سعر أو ضمن السعر الأساسي.';
  };
  show();
  return card('تجهيزات الاستوديو وأسعارها', 'كل ما يختاره العميل في الاستوديو يُعدّ من الرسم ويُضرب في سعره هنا، ويظهر في الفاتورة التقديرية. اترك حقل السعر فارغاً ليُستخدم المكتوب فيه بلون باهت، واكتب 0 إن كان ضمن السعر. لتغيير اسم تجهيز اكتب الاسم الجديد بالعربية والإنجليزية، ويظهر الاسم الجديد في الفواتير وعروض الأسعار بعد الحفظ.', bar, note, body);
}
function limitTable(kind) {
  const limits = options.limits[kind], bounds = data.bounds[kind];
  const cell = (name, i) => h('td', {}, number(limits[name][i], v => limits[name][i] = v !== '' && !isNaN(v) ? +v : v, data.sizes[kind][name] + (i ? ' إلى' : ' من')));
  return card('المقاسات بالسنتيمتر', 'حد واحد للحاسبة والاستوديو. إن كان أوسع من مدى الرسم، تقبله الحاسبة ويقف الاستوديو عند المدى المكتوب.',
    h('table', { className: 'limits' }, h('thead', {}, h('tr', {}, ['', 'من', 'إلى', 'مدى الرسم'].map(name => h('th', {}, name)))),
      h('tbody', {}, Object.keys(limits).map(name => h('tr', {}, h('td', {}, data.sizes[kind][name]), cell(name, 0), cell(name, 1), h('td', {}, h('bdi', { dir: 'ltr' }, bounds[name].join(' - '))))))));
}
function defaultFields(kind) {
  const from = options.defaults[kind];
  if (!from) return null;
  const shapes = [['straight', 'مستقيم'], ['L', 'L'], ['U', 'U']], depths = data.depths.map(depth => [depth, depth + ' سم']);
  return card('ما يبدأ به العميل', 'في الحاسبة والاستوديو، للتصميم الجديد فقط. التصاميم المحفوظة لا تتغير.', h('div', { className: 'fields' },
    h('label', {}, 'المخطط', pickList(shapes, from.shape, v => from.shape = v)), h('label', {}, 'العمق', pickList(depths, from.depth, v => from.depth = +v))));
}
function finishName(list, i) { return options.names[list][i]?.[0] || catalogue[list][i][0]; }
function mapFields(kind) {
  const map = options.map[kind], door = kind.endsWith('door'), wood = door ? 'doors' : 'woods';
  const choices = (field, value, none) => {
    const rows = lists[kind][data.maps[kind][field]].map(item => [item.key, item.name + (item.hidden ? ' (مخفي)' : '')]);
    if (none) rows.unshift(['', 'بلا إضافة']);
    if (!rows.some(([key]) => key === value)) rows.unshift([value, 'غير موجود في الأسعار']);
    return rows;
  };
  const pick = (field, i, name) => {
    const value = i === null ? map[field] : map[field][i], rows = choices(field, value, kind === 'interior-door' && field === 'look');
    const select = pickList(rows, value, v => { i === null ? map[field] = v : map[field][i] = v; select.classList.toggle('broken', !lists[kind][data.maps[kind][field]].some(item => item.key === v) && v !== ''); }, name);
    select.classList.toggle('broken', value !== '' && !lists[kind][data.maps[kind][field]].some(item => item.key === value));
    return select;
  };
  const link = (field, i, name) => h('label', {}, h('i', { style: 'background:#efe8dc' }), h('span', {}, name), pick(field, i, name));
  const colours = (list, field) => h('table', { className: 'colours' }, h('thead', {}, h('tr', {}, ['', 'الاسم', 'بالإنجليزية', 'يُحسب بسعر', 'ظاهر'].map(name => h('th', {}, name)))),
    h('tbody', {}, catalogue[list].map((row, i) => {
      const set = (j, value) => { const pair = [0, 1].map(k => options.names[list][i]?.[k] ?? row[k]); pair[j] = value; pair.every((v, k) => v === row[k]) ? delete options.names[list][i] : options.names[list][i] = pair; };
      return h('tr', {}, h('td', {}, h('i', { style: 'background:' + row[2] })), h('td', {}, text(finishName(list, i), v => set(0, v), { ariaLabel: 'الاسم بالعربية' })), h('td', {}, text(options.names[list][i]?.[1] || row[1], v => set(1, v), { ariaLabel: 'الاسم بالإنجليزية', dir: 'ltr' })), h('td', {}, pick(field, i, 'سعر ' + row[0])),
        h('td', {}, tick(!options.hidden[list].includes(i), on => { options.hidden[list] = options.hidden[list].filter(j => j !== i); if (!on) options.hidden[list].push(i); }, 'ظاهر ' + row[0])));
    })));
  const heading = title => h('h2', { style: 'font-size:16px;margin:16px 0 8px' }, title);
  const block = (title, rows) => [heading(title), h('div', { className: 'finishes' }, rows)];
  const parts = [[heading(door ? 'أنواع الخشب' : 'ألوان الخشب'), h('p', { className: 'hint' }, 'الاسم والظهور مشتركان بين ' + (door ? 'الأبواب الداخلية والرئيسية' : 'المطابخ والخزائن') + '، والسعر لهذا القسم وحده.'), colours(wood, 'tone'), h('div', { className: 'finishes', style: 'margin-top:8px' }, link('custom', null, 'لون يضيفه العميل'))]];
  if (map.stone) parts.push([heading('سطح العمل'), colours('stones', 'stone')]);
  if (map.look) parts.push(block('التصميم', catalogue.patterns.map((row, i) => link('look', i, row[0]))));
  if (map.tint) parts.push(block('الزجاج', catalogue.tints.map((row, i) => link('tint', i, row[0]))));
  const rest = [map.finish && link('finish', null, 'الطلاء'), map.thickness && link('thickness', null, 'سماكة 2 إنش'), map.thick3 && link('thick3', null, 'سماكة 3 إنش')].filter(Boolean);
  if (rest.length) parts.push(block('يُحسب دائماً مع تصميم الاستوديو', rest));
  return card('ألوان الرسم وأسعارها', 'كل لون يراه العميل في الاستوديو يُحسب بسعر أحد الخيارات أعلاه. يختفي اللون إذا أخفيته هنا أو أخفيت خياره.', ...parts.flat());
}
function general() {
  const switches = [['option_prices', 'أسعار الخيارات (المفتاح الرئيسي)'], ['material_price', 'سعر الخشب والمقاس'], ['finish_price', 'سعر الطلاء والسطح والتصميم والسماكة'], ['accessories_price', 'سعر الإكسسوارات والمميزات'], ['appliances_price', 'سعر الأجهزة'], ['total_in_result', 'الإجمالي في النتيجة']];
  const quotes = data.quotes, set = key => v => quotes[key] = v, box = key => tick(quotes[key] === '1', on => quotes[key] = on ? '1' : '0');
  const area = (key, name, dir) => h('label', { style: 'width:100%;max-width:540px' }, name, h('textarea', { rows: 4, dir, maxLength: 8000, value: quotes[key], oninput: e => { quotes[key] = e.target.value; touch(); } }));
  return [card('ما يراه العميل من الأسعار في الحاسبات', 'السعر المطفأ لا يُرسل إلى صفحة العميل. أسعار الاستوديو للإدارة فقط دائماً.',
    h('div', { className: 'checks' }, switches.map(([key, name]) => h('label', { className: 'check' }, tick(data.switches[key], on => data.switches[key] = on), name)),
      h('label', { className: 'check' }, tick(options.show.glass, on => options.show.glass = on), 'سعر الأبواب الزجاجية للخزائن'), h('label', { className: 'check' }, tick(options.show.sliding, on => options.show.sliding = on), 'إضافة الباب السحّاب'))),
  card('عروض الأسعار', 'النصوص والمدة تُطبع في ملف PDF لكل عرض سعر.',
    h('div', { className: 'fields' }, h('label', {}, 'صلاحية العرض بالأيام', number(quotes.calculator_quote_validity_days, set('calculator_quote_validity_days')))),
    h('label', { className: 'check' }, box('calculator_require_customer_details'), 'الاسم ورقم الجوال مطلوبان قبل حفظ العرض'),
    h('div', { className: 'fields', style: 'margin-top:10px' }, area('calculator_quote_notice_ar', 'التنبيه بالعربية', 'rtl'), area('calculator_quote_notice_en', 'التنبيه بالإنجليزية', 'ltr'), area('calculator_terms_ar', 'الشروط والأحكام بالعربية', 'rtl'), area('calculator_terms_en', 'الشروط والأحكام بالإنجليزية', 'ltr'))),
  card('العلامة المائية على اللوحات', 'تظهر مع الشعار فوق رسومات الاستوديو والصور المحفوظة واللوحات المطبوعة وملفات PDF.',
    h('div', { className: 'fields' }, h('label', {}, 'الموقع', text(options.mark.site, v => options.mark.site = v, { dir: 'ltr', autocomplete: 'off', maxLength: 60 })),
      [0, 1].map(i => h('label', {}, i ? 'رقم تواصل ثانٍ، اختياري' : 'رقم التواصل', text(options.mark.phones[i], v => options.mark.phones[i] = v, { inputMode: 'tel', autocomplete: 'off', maxLength: 20 }))))),
  card('البريد الذي يصل للإدارة', 'عند طلب عميل للوحات، يصل ملف PDF فيه سعر الحاسبة واللوحات إلى هذا البريد وبريد الشركة وحسابات المدير.',
    h('div', { className: 'fields' }, h('label', { style: 'width:320px;max-width:100%' }, 'بريد مسؤول الحاسبة', text(quotes.admin_notification_email, set('admin_notification_email'), { type: 'email', dir: 'ltr', autocomplete: 'off' }))),
    h('label', { className: 'check', style: 'margin-top:8px' }, box('calculator_email_admin_on_quote'), 'أرسل بريداً أيضاً عند حفظ عرض سعر جديد من الحاسبة'))];
}
/** Registered customers: totals, then one row each with visits, requests and the last sign of use. */
function people() {
  const all = data.people.list, day = 86400000, now = Date.now(), at = value => value ? new Date(value.replace(' ', 'T')).getTime() : 0;
  // Times are shown as the server keeps them, in its own clock (Oman time on the site).
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const when = value => { if (!value) return '–'; const [d, t] = value.split(' '), [y, m, day] = d.split('-').map(Number), [hh, mm] = t.split(':').map(Number); return `${day} ${months[m - 1]} ${y}، ${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'ص' : 'م'}`; };
  const placeNames = { studio: 'الاستوديو', ...Object.fromEntries(Object.entries(kinds).map(([key, info]) => [key, 'حاسبة ' + info.ar])) };
  const week = all.filter(p => now - at(p.seen) < 7 * day).length, month = all.filter(p => now - at(p.joined) < 30 * day).length;
  const tiles = [[all.length, 'مستخدم مسجّل'], [month, 'سجّلوا في آخر 30 يوماً'], [week, 'ظهروا في آخر 7 أيام'], [all.filter(p => !p.seen).length, 'لم يدخلوا بعد التسجيل'],
    [all.reduce((n, p) => n + p.uses, 0), 'زيارة للاستوديو والحاسبات'], [all.reduce((n, p) => n + p.requests, 0), 'طلب لوحات'], [all.reduce((n, p) => n + p.quotes, 0), 'عرض سعر من الحاسبة']];
  let find = '', order = 'seen', show = 'all';
  const search = h('input', { type: 'search', placeholder: 'ابحث بالاسم أو الجوال أو البريد', ariaLabel: 'بحث', oninput: e => { find = e.target.value.trim(); fill(); } });
  const filter = h('select', { ariaLabel: 'اعرض', onchange: e => { show = e.target.value; fill(); } }, [['all', 'كل المستخدمين'], ['week', 'ظهروا في آخر 7 أيام'], ['month', 'ظهروا في آخر 30 يوماً'], ['asked', 'أرسلوا طلب لوحات'], ['never', 'لم يدخلوا بعد التسجيل']].map(([key, name]) => h('option', { value: key }, name)));
  const body = h('tbody'), count = h('p', { className: 'hint' });
  const columns = [['name', 'المستخدم'], ['joined', 'التسجيل'], ['uses', 'الزيارات'], ['requests', 'طلبات اللوحات'], ['quotes', 'عروض الحاسبة'], ['seen', 'آخر ظهور']];
  const fill = () => {
    const digits = find.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const rows = all.filter(p => (!find || (p.name + ' ' + p.phone + ' ' + p.email).includes(find) || digits && p.phone.includes(digits))
      && (show === 'all' || show === 'week' && now - at(p.seen) < 7 * day || show === 'month' && now - at(p.seen) < 30 * day || show === 'asked' && p.requests > 0 || show === 'never' && !p.seen))
      .sort((a, b) => order === 'name' ? a.name.localeCompare(b.name, 'ar') : ['joined', 'seen'].includes(order) ? at(b[order]) - at(a[order]) || b.id - a.id : b[order] - a[order] || b.id - a.id);
    count.textContent = rows.length === all.length ? all.length + ' مستخدم' : rows.length + ' من ' + all.length;
    body.replaceChildren(...rows.map(p => {
      const places = Object.entries(p.places).map(([place, n]) => (placeNames[place] || place) + ' ' + n).join('، ');
      const asked = Object.entries(p.kinds).map(([kind, n]) => (kinds[kind]?.ar || kind) + ' ' + n).join('، ');
      return h('tr', {}, h('td', {}, h('b', {}, p.name || 'بلا اسم'), h('small', { dir: 'ltr', style: 'text-align:end' }, p.phone + (p.email ? ' · ' + p.email : ''))),
        h('td', { 'data-label': 'التسجيل' }, when(p.joined)),
        h('td', { className: 'n', 'data-label': 'الزيارات' }, String(p.uses), places && h('small', {}, places)),
        h('td', { className: 'n', 'data-label': 'طلبات اللوحات' }, String(p.requests), asked && h('small', {}, asked)),
        h('td', { className: 'n', 'data-label': 'عروض الحاسبة' }, String(p.quotes)),
        h('td', { 'data-label': 'آخر ظهور' }, when(p.seen), p.login && h('small', {}, 'آخر دخول: ' + when(p.login))));
    }));
    if (!rows.length) body.replaceChildren(h('tr', {}, h('td', { colSpan: 6 }, all.length ? 'لا يوجد مستخدم بهذه الصفات.' : 'لا يوجد مستخدم مسجّل بعد.')));
  };
  fill();
  const since = data.people.since ? 'بدأ عدّ الزيارات في ' + when(data.people.since) + '. ' : 'لم تُسجَّل زيارة بعد. ';
  return [card('المستخدمون المسجّلون', since + 'تُحسب الزيارة مرة واحدة لكل صفحة خلال نصف ساعة. «آخر ظهور» هو آخر زيارة أو دخول أو طلب. طلبات اللوحات وعروض الحاسبة محسوبة من البداية. ' + (data.people.zone ? 'الأوقات بتوقيت ' + data.people.zone + '.' : 'الأوقات بتوقيت الخادم.'),
    h('div', { className: 'tiles' }, tiles.map(([n, name]) => h('div', { className: 'tile' }, h('b', {}, String(n)), h('span', {}, name)))),
    h('div', { className: 'tools' }, search, filter), count,
    h('table', { className: 'people' }, h('thead', {}, h('tr', {}, columns.map(([key, name]) => h('th', {}, h('button', { type: 'button', title: 'رتّب حسب ' + name, onclick: () => { order = key; fill(); } }, name))))), body))];
}
function draw() {
  const tabs = [...Object.entries(kinds).map(([key, info]) => [key, info.ar]), ['general', 'العروض والأسعار الظاهرة'], ['people', 'المستخدمون']];
  document.getElementById('tabs').replaceChildren(...tabs.map(([key, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(key === tab), onclick: () => { tab = key; draw(); scrollTo(0, 0); } }, name)));
  refresh = () => {};
  if (tab === 'general') { page.replaceChildren(...general()); return; }
  if (tab === 'people') { page.replaceChildren(...people()); return; }
  const extra = tab === 'closet' ? card('أسعار إضافية', 'سعر الأساس يُضاف إلى سعر الخشب لكل متر مربع. باب المرآة يُحسب من رسم الاستوديو، واتركه فارغاً إن لم يكن له سعر.', h('div', { className: 'fields' }, h('label', {}, 'سعر الأساس، ر.ع للمتر المربع', number(data.cabinet.base_price, v => data.cabinet.base_price = v)), h('label', {}, 'باب المرآة، ر.ع للباب', number(data.cabinet.mirror_door_price, v => data.cabinet.mirror_door_price = v))))
    : tab === 'interior-door' ? card('إضافة الباب السحّاب', 'تُضاف مرة واحدة في الاستوديو والحاسبة.', h('div', { className: 'fields' }, h('label', {}, 'عرض أقل من 200 سم، ر.ع', number(options.sliding.under_2, v => options.sliding.under_2 = v)), h('label', {}, 'عرض 200 سم أو أكثر، ر.ع', number(options.sliding.from_2, v => options.sliding.from_2 = v)))) : null;
  const many = tab.endsWith('door') ? 'features' : 'accessories';
  const sampleCards = samplePriceFields(tab);
  const sections = [...Object.keys(groups[tab]).map(field => [field === many ? 'المميزات والإكسسوارات' : groups[tab][field].ar, optionTable(tab, field)]),
    ...(extra ? [['أسعار إضافية', extra]] : []), ...sampleCards.map(section => [section.querySelector('h2').textContent, section]), ['تجهيزات الاستوديو', extraFields(tab)], ['المقاسات', limitTable(tab)], ...(defaultFields(tab) ? [['البداية', defaultFields(tab)]] : []), ['ألوان الرسم', mapFields(tab)]];
  sections.forEach(([name, section], i) => section.id = 'part-' + i);
  const jumps = h('nav', { className: 'jumps', ariaLabel: 'أقسام الصفحة' }, sections.map(([name, section]) => h('button', { type: 'button', onclick: () => section.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, name)));
  page.replaceChildren(jumps, ...sections.map(([, section]) => section));
}
async function session() {
  try { return await (await fetch(location.pathname + '?token=1', { cache: 'no-store', redirect: 'error' })).json(); } catch { return {}; }
}
function signedOut() {
  saveButton.disabled = false; status.className = 'bad';
  status.replaceChildren('توقفت جلسة الإدارة. تعديلاتك باقية هنا: ', h('a', { href: '../login.php', target: '_blank' }, 'سجّل الدخول في نافذة جديدة'), ' ثم ارجع واضغط «احفظ».');
}
let used = Date.now();
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { used = Date.now(); }, { capture: true, passive: true });
setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - used < 3600000) session(); }, 240000);
saveButton.onclick = async () => {
  saveButton.disabled = true; status.className = ''; status.textContent = 'جارٍ الحفظ…';
  // Signing in again in another tab starts a new session with its own token.
  const live = await session();
  if (live.code === 'signed_out') { signedOut(); return; }
  if (live.token) data.token = live.token;
  const body = new FormData();
  body.append('settings', JSON.stringify({ stamp: data.stamp, lists, cabinet: data.cabinet, options, switches: data.switches, quotes: data.quotes }));
  for (const [slot, file] of files) body.append('photo[' + slot + ']', file);
  let reply;
  try { reply = await (await fetch(location.pathname, { method: 'POST', headers: { 'X-Settings-Token': data.token }, body })).json(); } catch { reply = { message: 'تعذّر الاتصال. لم يُحفظ شيء. حاول مرة أخرى.' }; }
  if (reply.success) { dirty = false; try { sessionStorage.setItem('design-settings-tab', tab); } catch {} location.reload(); return; }
  saveButton.disabled = false; status.className = 'bad'; status.textContent = reply.message;
};
addEventListener('beforeunload', event => { if (dirty) event.preventDefault(); });
if (kinds[location.hash.slice(1)] || location.hash === '#general' || location.hash === '#people') tab = location.hash.slice(1);
try { const back = sessionStorage.getItem('design-settings-tab'); if (back) { tab = back; sessionStorage.removeItem('design-settings-tab'); status.className = 'good'; status.textContent = 'حُفظت التعديلات، وتظهر الآن في الحاسبات والاستوديو.'; } } catch {}
draw();
</script></body></html>
