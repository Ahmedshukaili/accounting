<?php
// Deploys to /acounting/woodwork/whatsapp_otp.php. Management enters the Twilio
// WhatsApp details here. The saved token is never sent back to the browser.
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
if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    header('Location: ../index.php');
    exit;
}
if (empty($_SESSION['whatsapp_otp_token'])) {
    $_SESSION['whatsapp_otp_token'] = bin2hex(random_bytes(16));
}
$csrf = (string) $_SESSION['whatsapp_otp_token'];
session_write_close();

require_once __DIR__ . '/../../woodwork/includes/whatsapp_otp.php';
require_once __DIR__ . '/../../woodwork/includes/otp_limit.php';
whatsappOtpTables($pdo);
$row = whatsappOtpRow($pdo);
$labels = [
    'account_sid' => 'Account SID',
    'auth_token' => 'Auth Token',
    'sender' => 'رقم مرسل واتساب',
    'template_sid' => 'رقم القالب (Content SID)',
];
$problems = [];
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!hash_equals($csrf, (string) ($_POST['token'] ?? ''))) {
        http_response_code(403);
        exit;
    }
    foreach (['account_sid', 'template_sid'] as $field) {
        $row[$field] = trim((string) ($_POST[$field] ?? ''));
    }
    $sender = preg_replace('/[^\d+]/', '', (string) ($_POST['sender'] ?? ''));
    $row['sender'] = $sender === '' || $sender[0] === '+' ? $sender : '+' . preg_replace('/^00/', '', $sender);
    if (trim((string) ($_POST['auth_token'] ?? '')) !== '') {
        $row['auth_token'] = trim((string) $_POST['auth_token']);
    }
    $row['enabled'] = isset($_POST['enabled']) ? 1 : 0;
    // An unfinished form can be saved while off, but values must be well formed to turn it on.
    $problems = array_filter(whatsappOtpProblems($row), function ($field) use ($row) {
        return $row['enabled'] || $row[$field] !== '';
    });
    if (!$problems) {
        $pdo->prepare('REPLACE INTO woodwork_whatsapp_otp (id, enabled, account_sid, auth_token, sender, template_sid) VALUES (1, ?, ?, ?, ?, ?)')
            ->execute([$row['enabled'], $row['account_sid'], $row['auth_token'], $row['sender'], $row['template_sid']]);
        header('Location: whatsapp_otp.php?saved=1');
        exit;
    }
}
$saved = whatsappOtpRow($pdo);
$live = whatsappOtpConfig($pdo) !== null;
$minutes = $pdo->query("SELECT setting_value FROM woodwork_settings WHERE setting_key = 'calculator_otp_expiry_minutes'")->fetchColumn();
$minutes = max(3, min(15, (int) ($minutes === false ? 5 : $minutes)));
$deliveries = $pdo->query('SELECT phone, status, error_code, created_at FROM woodwork_otp_deliveries ORDER BY id DESC LIMIT 20')->fetchAll(PDO::FETCH_ASSOC);
$used = otpLimitUsage($pdo);
$cap = OTP_LIMITS['total'][0][0];
$h = function ($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
};
$statusText = function (string $status): string {
    if ($status === 'read') return 'قُرئ';
    if ($status === 'sent') return 'خرج من Twilio، لم يتأكد الوصول';
    if ($status === 'unknown') return 'انقطع الاتصال، غير مؤكد';
    $states = ['delivered' => 'وصل', 'failed' => 'لم يصل', 'pending' => 'قيد الإرسال'];
    return $states[whatsappOtpState($status)];
};
$errorText = [
    20003 => 'بيانات حساب Twilio غير صحيحة',
    63007 => 'رقم المرسل غير مسجّل لواتساب في حساب Twilio هذا',
    63015 => 'رقم المرسل تجريبي (Sandbox)',
    63024 => 'الرقم ليس عليه واتساب أو لا يستطيع الاستلام',
];
?><!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>رمز الدخول عبر واتساب</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f6f1ea;color:#2c2118;font:16px/1.7 Cairo,Tahoma,Arial,sans-serif}
main{max-width:820px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:1.5rem;margin:8px 0 4px}
h2{font-size:1.1rem;margin:0 0 12px}
a{color:#6b4423}
section{background:#fff;border:1px solid #e4d8c8;border-radius:12px;padding:20px;margin-top:16px}
label{display:block;font-weight:700;margin-top:14px}
input[type=text],input[type=password]{width:100%;margin-top:4px;padding:10px 12px;border:1px solid #cbb9a2;border-radius:8px;font:inherit;direction:ltr;text-align:left}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #b98a4a;outline-offset:2px}
input[aria-invalid=true]{border-color:#b3261e}
small{display:block;color:#6d5c4b}
.switch{display:flex;gap:10px;align-items:center}
.switch input{width:20px;height:20px}
button{margin-top:18px;min-height:44px;padding:8px 24px;border:0;border-radius:8px;background:#6b4423;color:#fff;font:inherit;font-weight:700;cursor:pointer}
.note{padding:10px 14px;border-radius:8px;margin-top:12px;background:#efe6da}
.on{background:#e2f1e4}.bad{background:#fbe6e4}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;white-space:nowrap}
th,td{text-align:right;padding:8px;border-bottom:1px solid #eee3d5}
</style>
</head>
<body>
<main>
<a href="admin_settings.php">العودة إلى الإعدادات</a>
<h1>رمز الدخول عبر واتساب</h1>
<p>يرسل رمز دخول العميل إلى واتساب من رقم شركتك المسجّل في Twilio.</p>
<div class="note <?= $live ? 'on' : '' ?>" role="status"><?= $live ? 'الخدمة تعمل الآن.' : 'الخدمة متوقفة. يستمر الموقع بطريقة الإرسال الحالية.' ?></div>
<?php if (isset($_GET['saved']) && !$problems): ?><div class="note on" role="status">تم الحفظ.</div><?php endif; ?>
<?php if ($problems): ?><div class="note bad" role="alert">لم يُحفظ شيء. راجع: <?= $h(implode('، ', array_map(function ($field) use ($labels) { return $labels[$field]; }, $problems))) ?>.</div><?php endif; ?>
<section>
<form method="post" action="whatsapp_otp.php" autocomplete="off">
<input type="hidden" name="token" value="<?= $h($csrf) ?>">
<label for="account_sid">Account SID</label>
<input type="text" id="account_sid" name="account_sid" value="<?= $h($row['account_sid']) ?>" placeholder="AC..." spellcheck="false"<?= in_array('account_sid', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<label for="auth_token">Auth Token</label>
<input type="password" id="auth_token" name="auth_token" value="" autocomplete="new-password"<?= in_array('auth_token', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<small><?= $saved['auth_token'] !== '' ? 'محفوظ. اتركه فارغًا للإبقاء عليه، أو اكتب المفتاح الجديد لاستبداله.' : 'لم يُحفظ مفتاح بعد.' ?></small>
<label for="sender">رقم مرسل واتساب</label>
<input type="text" id="sender" name="sender" value="<?= $h($row['sender']) ?>" placeholder="+968..." inputmode="tel"<?= in_array('sender', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<small>الرقم المسجّل في Twilio كمرسل واتساب، مع رمز الدولة. الرقم التجريبي (Sandbox) غير مقبول.</small>
<label for="template_sid">رقم القالب (Content SID)</label>
<input type="text" id="template_sid" name="template_sid" value="<?= $h($row['template_sid']) ?>" placeholder="HX..." spellcheck="false"<?= in_array('template_sid', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<small>قالب WhatsApp authentication بعد اعتماده. اجعل مدة الرمز فيه <?= $minutes ?> دقائق، مثل مدة الموقع.</small>
<label class="switch"><input type="checkbox" name="enabled" value="1"<?= $row['enabled'] ? ' checked' : '' ?>> تشغيل إرسال رمز الدخول عبر واتساب</label>
<button type="submit">حفظ</button>
</form>
</section>
<section>
<h2>آخر الرسائل</h2>
<p>طلبات الرموز خلال 24 ساعة: <?= $used['phone'] ?> من <?= $cap ?> عبر الهاتف، و<?= $used['email'] ?> من <?= $cap ?> بالبريد. يتوقف الإرسال مؤقتًا عند بلوغ الحد.</p>
<?php if (!$deliveries): ?><p>لا توجد رسائل بعد.</p><?php else: ?>
<div class="scroll"><table>
<thead><tr><th>الوقت</th><th>الرقم</th><th>الحالة</th><th>السبب</th></tr></thead>
<tbody>
<?php foreach ($deliveries as $delivery): ?>
<tr>
<td><?= $h((new DateTime('@' . $delivery['created_at']))->setTimezone(new DateTimeZone('Asia/Muscat'))->format('Y-m-d H:i')) ?></td>
<td dir="ltr">•••••<?= $h(substr($delivery['phone'], -3)) ?></td>
<td><?= $h($statusText($delivery['status'])) ?></td>
<td><?= $delivery['error_code'] ? $h(($errorText[(int) $delivery['error_code']] ?? 'خطأ Twilio') . ' (' . $delivery['error_code'] . ')') : '' ?></td>
</tr>
<?php endforeach; ?>
</tbody>
</table></div>
<?php endif; ?>
</section>
</main>
</body>
</html>
