<?php
// Deploys to /acounting/woodwork/whatsapp_otp.php. Management enters the Twilio
// Verify details here. The saved API key secret is never sent back to the browser.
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
$labels = [
    'account_sid' => 'Account SID',
    'api_key' => 'رمز مفتاح API',
    'api_secret' => 'سر مفتاح API',
    'service_sid' => 'رمز خدمة Verify',
    'messaging_sid' => 'رمز خدمة Messaging',
    'sender_sid' => 'رمز مرسل واتساب',
];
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
        $old = $row;
        foreach (array_keys($labels) as $field) $row[$field] = trim((string) ($_POST[$field] ?? ''));
        // A blank secret keeps the saved one, but only for the same key.
        if ($row['api_secret'] === '' && $row['api_key'] !== '' && $row['api_key'] === $old['api_key']) $row['api_secret'] = $old['api_secret'];
        $row['enabled'] = isset($_POST['enabled']) ? 1 : 0;
        // An unfinished form can be saved while off, but values must be well formed.
        $problems = array_filter(whatsappOtpProblems($row), function ($field) use ($row, $labels) {
            return isset($labels[$field]) && ($row['enabled'] || $row[$field] !== '' || in_array($field, ['account_sid', 'api_key', 'api_secret'], true));
        });
        if (!$problems) {
            // Customers lose the old codes once this is on, so Twilio must confirm the setup first.
            // A +1 555 sender needs the admin's consent, which lasts while the service stays on with the same sender.
            $accepted = isset($_POST['accept_virtual'])
                || ($old['enabled'] === 1 && $old['messaging_sid'] === $row['messaging_sid'] && $old['sender_sid'] === $row['sender_sid']);
            $refused = $row['enabled'] && (whatsappOtpProblems($row) || array_diff(whatsappOtpInspect($row)['issues'], $accepted ? ['virtual'] : []));
            $values = [$refused ? 0 : $row['enabled']];
            foreach (WHATSAPP_OTP_FIELDS as $field) $values[] = $row[$field];
            $pdo->prepare('REPLACE INTO woodwork_whatsapp_verify (id, enabled, ' . implode(', ', WHATSAPP_OTP_FIELDS) . ') VALUES (1' . str_repeat(', ?', count($values)) . ')')
                ->execute($values);
            header('Location: whatsapp_otp.php?saved=1&check=1' . ($refused ? '&refused=1' : ''));
            exit;
        }
    }
}
$saved = whatsappOtpRow($pdo);
$ready = !whatsappOtpProblems($saved);
if (!$problems) foreach (WHATSAPP_OTP_SUGGESTED as $field => $value) $row[$field] = $row[$field] ?: $value;
$missing = in_array('login', whatsappOtpProblems($saved), true);
$check = isset($_GET['check']) && $ready && !$problems ? whatsappOtpInspect($saved) : ['issues' => null, 'sender' => null];
$virtual = in_array('virtual', $check['issues'] ?? [], true);
$issues = $check['issues'] === null ? null : array_values(array_diff($check['issues'], ['virtual']));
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
    'login' => 'Twilio رفض الدخول. راجع رمز مفتاح API وسره، وتأكد أن المفتاح لم يُحذف.',
    'permission' => 'Twilio لم يسمح لهذا المفتاح بكل ما تحتاجه الصفحة. أنشئ مفتاحًا من نوع Standard.',
    'account' => 'المفتاح يعمل، لكن Account SID المكتوب ليس حساب هذا المفتاح.',
    'service' => 'خدمة Verify غير موجودة في حساب Twilio هذا. تأكد أن الرمز من الحساب نفسه.',
    'messaging' => 'خدمة Messaging غير موجودة في حساب Twilio هذا. تأكد أن الرمز من الحساب نفسه.',
    'sender' => 'لا يوجد رقم مرسل واتساب في خدمة Messaging. سجّل رقم الشركة في Twilio من WhatsApp senders، ثم أضفه إلى الخدمة من Sender Pool.',
    'sandbox' => 'رقم المرسل تجريبي (Sandbox)، ولا يصلح للعملاء. سجّل رقم الشركة في Twilio.',
    'unknown' => 'لم يجد Twilio رقم المرسل بهذا الرمز. راجع الرمز الذي يبدأ بـ XE.',
    'offline' => 'رقم المرسل غير متصل الآن، فلا يمكنه الإرسال.',
    'pool' => 'رقم المرسل ليس في خدمة Messaging. أضفه إليها من Sender Pool.',
    'link' => 'خدمة Verify غير مرتبطة بخدمة Messaging.',
    'length' => 'طول الرمز في خدمة Verify ليس 6 أرقام، والموقع يطلب 6.',
];
$senderText = [
    'ONLINE' => 'متصل',
    'ONLINE:UPDATING' => 'متصل، ويجري تحديثه',
    'OFFLINE' => 'غير متصل',
    'CREATING' => 'قيد الإنشاء',
    'VERIFYING' => 'قيد التحقق',
    'PENDING_VERIFICATION' => 'ينتظر التحقق من الرقم',
    'TWILIO_REVIEW' => 'قيد مراجعة Twilio',
    'DRAFT' => 'مسودة لم تكتمل',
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
.on{background:#e2f1e4}.warn{background:#fff0c9}.bad{background:#fbe6e4}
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
<?php if ($missing): ?><div class="note bad" role="alert">لم يُحفظ مفتاح Twilio بعد. اكتبه في الخانات أدناه.</div><?php endif; ?>
<?php if ($notice): ?><div class="note bad" role="alert"><?= $h($notice) ?></div><?php endif; ?>
<?php if ($problems): ?><div class="note bad" role="alert">لم يُحفظ شيء. راجع: <?= $h(implode('، ', array_map(function ($field) use ($labels) { return $labels[$field]; }, $problems))) ?>.</div><?php endif; ?>
<?php if (isset($_GET['refused'])): ?><div class="note bad" role="alert">حُفظت البيانات، لكن الخدمة لم تعمل<?= $virtual && !$issues ? '. وافق على التنبيه أدناه، ثم شغّلها مرة أخرى.' : ' لأن الفحص لم يكتمل.' ?></div><?php elseif (isset($_GET['saved']) && !$problems): ?><div class="note on" role="status">تم الحفظ.</div><?php endif; ?>
<?php if (($_GET['linked'] ?? '') === '0'): ?><div class="note bad" role="alert">لم يقبل Twilio الربط. حاول مرة أخرى.</div><?php endif; ?>
<?php if (isset($_GET['test'])): ?><div class="note <?= $_GET['test'] === 'pending' ? 'on' : 'bad' ?>" role="status"><?= $_GET['test'] === 'pending' ? 'قبل Twilio رسالة التجربة. حدّث الصفحة بعد ثوانٍ لترى هل وصلت.' : 'رفض Twilio رسالة التجربة. السبب في الجدول.' ?></div><?php endif; ?>
<?php if ($issues === []): ?><div class="note on" role="status">الفحص سليم: المفتاح يعمل، والخدمتان مرتبطتان، ورقم المرسل متصل.</div>
<?php elseif ($issues): ?><div class="note bad" role="alert"><strong>نتيجة الفحص</strong><ul><?php foreach ($issues as $issue): ?><li><?= $h($issueText[$issue]) ?></li><?php endforeach; ?></ul>
<?php if ($linkable): ?><form method="post" action="whatsapp_otp.php"><input type="hidden" name="token" value="<?= $h($csrf) ?>"><button type="submit" name="action" value="link">اربط الخدمتين الآن</button></form><?php endif; ?></div><?php endif; ?>
<?php if ($virtual): ?><div class="note warn" role="alert"><strong>تنبيه:</strong> رقم المرسل من أرقام واتساب الافتراضية (يبدأ بـ 1555)، ويقول Twilio إنه لا يدعمها. قد يقتصر على 5 رسائل في اليوم حتى يعتمد واتساب اسم الشركة. إذا لم يصل الرمز، يظهر للعميل خيار البريد بعد المحاولة الثانية. الأفضل تسجيل رقم حقيقي للشركة.</div><?php endif; ?>
<?php if ($check['sender']): $found = $check['sender']; ?><div class="note" role="status">رقم المرسل: <strong dir="ltr"><?= $h($found['number']) ?></strong><?= $found['name'] !== '' ? ' (' . $h($found['name']) . ')' : '' ?>. الحالة: <strong><?= $h($senderText[$found['status']] ?? $found['status']) ?></strong>.<?php if ($found['limit'] !== ''): ?> حد الرسائل: <span dir="ltr"><?= $h($found['limit']) ?></span>.<?php endif; ?></div><?php endif; ?>
<section>
<h2>1. بيانات Twilio والتشغيل</h2>
<form method="post" action="whatsapp_otp.php" autocomplete="off">
<input type="hidden" name="token" value="<?= $h($csrf) ?>">
<?php $bad = function ($field) use ($problems) { return in_array($field, $problems, true) ? ' aria-invalid="true"' : ''; }; ?>
<label for="account_sid">Account SID</label>
<input type="text" id="account_sid" name="account_sid" value="<?= $h($row['account_sid']) ?>" placeholder="AC..." spellcheck="false"<?= $bad('account_sid') ?>>
<label for="api_key">رمز مفتاح API (SID)</label>
<input type="text" id="api_key" name="api_key" value="<?= $h($row['api_key']) ?>" placeholder="SK..." spellcheck="false"<?= $bad('api_key') ?>>
<label for="api_secret">سر مفتاح API (Secret)</label>
<input type="password" id="api_secret" name="api_secret" value="" autocomplete="new-password"<?= $bad('api_secret') ?>>
<small><?= $saved['api_secret'] !== '' ? 'السر محفوظ ولا يظهر هنا. اتركه فارغًا للإبقاء عليه. إذا غيّرت المفتاح فاكتب سره الجديد.' : 'يظهر السر في Twilio مرة واحدة عند إنشاء المفتاح. اختر النوع Standard.' ?></small>
<label for="service_sid">رمز خدمة Verify</label>
<input type="text" id="service_sid" name="service_sid" value="<?= $h($row['service_sid']) ?>" placeholder="VA..." spellcheck="false"<?= in_array('service_sid', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<label for="messaging_sid">رمز خدمة Messaging</label>
<input type="text" id="messaging_sid" name="messaging_sid" value="<?= $h($row['messaging_sid']) ?>" placeholder="MG..." spellcheck="false"<?= in_array('messaging_sid', $problems, true) ? ' aria-invalid="true"' : '' ?>>
<label for="sender_sid">رمز مرسل واتساب (اختياري)</label>
<input type="text" id="sender_sid" name="sender_sid" value="<?= $h($row['sender_sid']) ?>" placeholder="XE..." spellcheck="false"<?= $bad('sender_sid') ?>>
<small>يعرض الفحص رقمه وحالته. إذا تركته فارغًا، يفحص أول رقم واتساب في خدمة Messaging.</small>
<small>هذه البيانات لرمز الدخول عبر واتساب فقط. بيانات Twilio في صفحة الإعدادات لا تتغير.</small>
<label class="switch"><input type="checkbox" name="enabled" value="1"<?= $row['enabled'] ? ' checked' : '' ?>> تشغيل رمز الدخول عبر واتساب للعملاء</label>
<small>لا يعمل إلا إذا نجح الفحص. جرّب على رقمك قبل التشغيل.</small>
<?php if ($virtual): ?><label class="switch"><input type="checkbox" name="accept_virtual" value="1"<?= $live ? ' checked' : '' ?>> أوافق على استخدام رقم 1555 رغم التنبيه</label>
<?php endif; ?>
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
