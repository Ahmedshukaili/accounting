<?php
// Deploys to /acounting/woodwork/whatsapp_otp.php. Management enters the Twilio
// Verify details here. The account and token stay in the existing settings page.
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
// The release step may fill these in. The repository is public, so they stay empty here.
const WHATSAPP_OTP_SUGGESTED = ['service_sid' => '', 'messaging_sid' => ''];
whatsappOtpTables($pdo);
$row = whatsappOtpRow($pdo);
$labels = ['service_sid' => 'رمز خدمة Verify', 'messaging_sid' => 'رمز خدمة Messaging'];
$problems = [];
$notice = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!hash_equals($csrf, (string) ($_POST['token'] ?? ''))) {
        http_response_code(403);
        exit;
    }
    $action = (string) ($_POST['action'] ?? 'save');
    $ready = !whatsappOtpProblems($row);
    if ($action === 'link' && $ready) {
        header('Location: whatsapp_otp.php?check=1' . (whatsappOtpLink($row) ? '&linked=1' : '&linked=0'));
        exit;
    }
    if ($action === 'test' && $ready) {
        $phone = preg_replace('/\D/', '', (string) ($_POST['phone'] ?? ''));
        if (!preg_match('/^[79]\d{7}$/D', $phone)) {
            $notice = 'اكتب رقمًا عُمانيًا من 8 أرقام يبدأ بـ 9 أو 7.';
        } else {
            $result = whatsappOtpSend($pdo, $row, '+968' . $phone, 'ar');
            header('Location: whatsapp_otp.php?test=' . $result['state'] . '#messages');
            exit;
        }
    }
    if ($action === 'save') {
        foreach (array_keys($labels) as $field) $row[$field] = trim((string) ($_POST[$field] ?? ''));
        $row['enabled'] = isset($_POST['enabled']) ? 1 : 0;
        // An unfinished form can be saved while off, but values must be well formed.
        $problems = array_filter(whatsappOtpProblems($row), function ($field) use ($row, $labels) {
            return isset($labels[$field]) && ($row['enabled'] || $row[$field] !== '');
        });
        if (!$problems) {
            // Customers lose the old codes once this is on, so Twilio must confirm the setup first.
            $refused = $row['enabled'] && (whatsappOtpProblems($row) || whatsappOtpInspect($row));
            $pdo->prepare('REPLACE INTO woodwork_whatsapp_verify (id, enabled, service_sid, messaging_sid) VALUES (1, ?, ?, ?)')
                ->execute([$refused ? 0 : $row['enabled'], $row['service_sid'], $row['messaging_sid']]);
            header('Location: whatsapp_otp.php?saved=1&check=1' . ($refused ? '&refused=1' : ''));
            exit;
        }
    }
}
$ready = !whatsappOtpProblems(whatsappOtpRow($pdo));
if (!$problems) foreach (WHATSAPP_OTP_SUGGESTED as $field => $value) $row[$field] = $row[$field] ?: $value;
$missing = array_intersect(whatsappOtpProblems($row), ['account_sid', 'auth_token']);
$issues = isset($_GET['check']) && $ready && !$problems ? whatsappOtpInspect($row) : null;
$linkable = $issues && !array_diff($issues, ['link', 'length']);
$live = whatsappOtpConfig($pdo) !== null;
$recent = $pdo->prepare('SELECT handle FROM woodwork_otp_deliveries WHERE created_at > ? ORDER BY id DESC LIMIT 3');
$recent->execute([time() - 3600]);
foreach ($recent->fetchAll(PDO::FETCH_COLUMN) as $handle) whatsappOtpRefresh($pdo, $handle);
$deliveries = $pdo->query('SELECT phone, channel, status, error_code, created_at FROM woodwork_otp_deliveries ORDER BY id DESC LIMIT 20')->fetchAll(PDO::FETCH_ASSOC);
$used = otpLimitUsage($pdo);
$cap = OTP_LIMITS['total'][0][0];
$issueText = [
    'network' => 'تعذر الوصول إلى Twilio الآن. حاول بعد قليل.',
    'login' => 'Twilio رفض بيانات الحساب. راجع Account SID و Auth Token في صفحة الإعدادات.',
    'service' => 'خدمة Verify غير موجودة في حساب Twilio المحفوظ. تأكد أن الرمز من الحساب نفسه.',
    'messaging' => 'خدمة Messaging غير موجودة في حساب Twilio المحفوظ. تأكد أن الرمز من الحساب نفسه.',
    'sender' => 'لا يوجد رقم مرسل واتساب في خدمة Messaging. سجّل رقم الشركة في Twilio من WhatsApp senders، ثم أضفه إلى الخدمة من Sender Pool.',
    'sandbox' => 'رقم المرسل تجريبي (Sandbox)، ولا يصلح للعملاء. سجّل رقم الشركة في Twilio.',
    'virtual' => 'في خدمة Messaging رقم من أرقام واتساب الافتراضية (يبدأ بـ 1555)، ولا يدعمه Twilio. سجّل رقمًا حقيقيًا للشركة، ثم احذف هذا الرقم من Sender Pool.',
    'link' => 'خدمة Verify غير مرتبطة بخدمة Messaging.',
    'length' => 'طول الرمز في خدمة Verify ليس 6 أرقام، والموقع يطلب 6.',
];
$h = function ($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
};
$statusText = function (string $status): string {
    if ($status === 'approved') return 'أدخله العميل';
    if ($status === 'read') return 'قُرئ';
    if ($status === 'sent') return 'خرج من Twilio، لم يتأكد الوصول';
    if ($status === 'unknown') return 'انقطع الاتصال، غير مؤكد';
    $states = ['delivered' => 'وصل', 'failed' => 'لم يصل', 'pending' => 'قيد الإرسال'];
    return $states[whatsappOtpState($status)];
};
$errorText = [
    20003 => 'بيانات حساب Twilio غير صحيحة',
    20404 => 'خدمة Verify غير موجودة في الحساب',
    60203 => 'طلبات كثيرة لهذا الرقم خلال 10 دقائق',
    60238 => 'حظره Twilio للاشتباه في الرقم',
    63008 => 'خدمة Messaging غير مضبوطة لواتساب',
    63018 => 'وصل رقم المرسل إلى حد رسائل واتساب',
    63024 => 'الرقم ليس عليه واتساب أو لا يستطيع الاستلام',
    68008 => 'واتساب غير مضبوط في خدمة Verify',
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
small{display:block;color:#6d5c4b;margin-top:4px}
.note ul{margin:4px 0;padding-inline-start:20px}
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
<p>يرسل Twilio رمز دخول العميل إلى واتساب من رقم شركتك، ويتحقق منه.</p>
<div class="note <?= $live ? 'on' : '' ?>" role="status"><?= $live ? 'الخدمة تعمل الآن.' : 'الخدمة متوقفة. يستمر الموقع بطريقة الإرسال الحالية.' ?></div>
<?php if ($missing): ?><div class="note bad" role="alert">بيانات حساب Twilio غير محفوظة. اكتب Account SID و Auth Token في <a href="admin_settings.php">صفحة الإعدادات</a> واحفظها أولًا.</div><?php endif; ?>
<?php if ($notice): ?><div class="note bad" role="alert"><?= $h($notice) ?></div><?php endif; ?>
<?php if ($problems): ?><div class="note bad" role="alert">لم يُحفظ شيء. راجع: <?= $h(implode('، ', array_map(function ($field) use ($labels) { return $labels[$field]; }, $problems))) ?>.</div><?php endif; ?>
<?php if (isset($_GET['refused'])): ?><div class="note bad" role="alert">حُفظ الرمزان، لكن الخدمة لم تعمل لأن الفحص لم يكتمل.</div><?php elseif (isset($_GET['saved']) && !$problems): ?><div class="note on" role="status">تم الحفظ.</div><?php endif; ?>
<?php if (($_GET['linked'] ?? '') === '0'): ?><div class="note bad" role="alert">لم يقبل Twilio الربط. حاول مرة أخرى.</div><?php endif; ?>
<?php if (isset($_GET['test'])): ?><div class="note <?= $_GET['test'] === 'pending' ? 'on' : 'bad' ?>" role="status"><?= $_GET['test'] === 'pending' ? 'قبل Twilio رسالة التجربة. حدّث الصفحة بعد ثوانٍ لترى هل وصلت.' : 'رفض Twilio رسالة التجربة. السبب في الجدول.' ?></div><?php endif; ?>
<?php if ($issues === []): ?><div class="note on" role="status">الفحص سليم: الخدمتان مرتبطتان، وفيهما رقم مرسل واتساب.</div>
<?php elseif ($issues): ?><div class="note bad" role="alert"><strong>نتيجة الفحص</strong><ul><?php foreach ($issues as $issue): ?><li><?= $h($issueText[$issue]) ?></li><?php endforeach; ?></ul>
<?php if ($linkable): ?><form method="post" action="whatsapp_otp.php"><input type="hidden" name="token" value="<?= $h($csrf) ?>"><button type="submit" name="action" value="link">اربط الخدمتين الآن</button></form><?php endif; ?></div><?php endif; ?>
<section>
<h2>1. الرمزان والتشغيل</h2>
<form method="post" action="whatsapp_otp.php" autocomplete="off">
<input type="hidden" name="token" value="<?= $h($csrf) ?>">
<label for="service_sid">رمز خدمة Verify</label>
<input type="text" id="service_sid" name="service_sid" value="<?= $h($row['service_sid']) ?>" placeholder="VA..." spellcheck="false"<?= in_array('service_sid', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<label for="messaging_sid">رمز خدمة Messaging</label>
<input type="text" id="messaging_sid" name="messaging_sid" value="<?= $h($row['messaging_sid']) ?>" placeholder="MG..." spellcheck="false"<?= in_array('messaging_sid', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<small>يستخدم الموقع حساب Twilio المحفوظ في صفحة الإعدادات. لا تكتب Auth Token هنا.</small>
<label class="switch"><input type="checkbox" name="enabled" value="1"<?= $row['enabled'] ? ' checked' : '' ?>> تشغيل رمز الدخول عبر واتساب للعملاء</label>
<small>لا يعمل إلا إذا نجح الفحص. جرّب على رقمك قبل التشغيل.</small>
<button type="submit" name="action" value="save">حفظ وفحص</button>
</form>
</section>
<?php if ($ready): ?><section>
<h2>2. تجربة على رقمك</h2>
<form method="post" action="whatsapp_otp.php" autocomplete="off">
<input type="hidden" name="token" value="<?= $h($csrf) ?>">
<label for="phone">رقم الجوال</label>
<input type="text" id="phone" name="phone" inputmode="numeric" maxlength="8" placeholder="9XXXXXXX">
<small>يرسل رمزًا حقيقيًا إلى هذا الرقم، حتى والخدمة متوقفة عن العملاء. الرسالة محسوبة في حساب Twilio.</small>
<button type="submit" name="action" value="test">أرسل رمز تجربة</button>
</form>
</section><?php endif; ?>
<section id="messages">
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
<td><?= $h($statusText($delivery['status']) . ($delivery['channel'] === 'whatsapp' ? '' : ' (رسالة نصية)')) ?></td>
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
