<?php
/**
 * Customer sign-in and first registration, for the design studio and the calculators.
 * First visit or no password: name, phone and a code (WhatsApp while it is on, otherwise SMS), with email after two failed tries.
 * Returning customer with a password: phone and password.
 * After signing in, the customer goes back to the studio or calculator page they came from.
 */
require_once __DIR__ . '/includes/customer_auth.php';
woodworkStartSession();

$acountingDb = dirname(__DIR__) . '/acounting/config/db_connect.php';
if (!is_file($acountingDb)) {
    $acountingDb = __DIR__ . '/../acounting/config/db_connect.php';
}
require_once $acountingDb;

/**
 * Only pages of the studio, the calculators and the customer's own account. Anything else goes to the profile,
 * so a prepared link cannot send a customer to another site after signing in.
 */
function woodworkSignInReturn(string $redirect): string
{
    $redirect = trim($redirect);
    if ($redirect === '' || preg_match('/[\x00-\x20\\\\]/', $redirect) || strpos($redirect, '//') === 0) {
        return 'profile.php';
    }
    $parts = parse_url($redirect);
    if ($parts === false || isset($parts['scheme']) || isset($parts['host']) || isset($parts['user']) || isset($parts['fragment'])) {
        return 'profile.php';
    }
    $path = (string) ($parts['path'] ?? '');
    $pages = ['profile.php', 'index.php', 'studio.php', 'calculators/kitchen.php', 'calculators/closet.php', 'calculators/interior-door.php', 'calculators/exterior-door.php'];
    $short = preg_replace('#^/woodwork/#', '', $path);
    if (!in_array($short, $pages, true) || ($path !== $short && $path !== '/woodwork/' . $short)) {
        return 'profile.php';
    }
    $query = [];
    parse_str((string) ($parts['query'] ?? ''), $query);
    $keep = [];
    if ($short === 'studio.php' && in_array($query['product'] ?? null, ['kitchen', 'closet', 'interior-door', 'exterior-door'], true)) {
        $keep['product'] = $query['product'];
    }
    return $path . ($keep ? '?' . http_build_query($keep) : '');
}

/** What the customer was opening, for the line under the title: [Arabic, English]. */
function woodworkSignInPlace(string $redirect): array
{
    $path = preg_replace('#^/woodwork/#', '', (string) parse_url($redirect, PHP_URL_PATH));
    parse_str((string) parse_url($redirect, PHP_URL_QUERY), $query);
    $names = ['kitchen' => ['المطبخ', 'kitchen'], 'closet' => ['الخزانة', 'wardrobe'], 'interior-door' => ['الباب الداخلي', 'interior door'], 'exterior-door' => ['الباب الرئيسي', 'main door']];
    if ($path === 'studio.php') {
        $product = $names[$query['product'] ?? ''] ?? null;
        return $product ? ['استوديو التصميم: ' . $product[0], 'the design studio: ' . $product[1]] : ['استوديو التصميم', 'the design studio'];
    }
    foreach ($names as $kind => $name) {
        if ($path === 'calculators/' . $kind . '.php') {
            return ['حاسبة ' . $name[0], 'the ' . $name[1] . ' calculator'];
        }
    }
    if ($path === 'index.php') {
        return ['حاسبات التكلفة', 'the cost calculators'];
    }
    return ['ملفك وعروضك', 'your account and quotes'];
}

$redirect = woodworkSignInReturn((string) ($_GET['redirect'] ?? 'profile.php'));
if (woodworkIsLoggedIn()) {
    header('Location: ' . $redirect);
    exit;
}
$place = woodworkSignInPlace($redirect);

require_once __DIR__ . '/includes/whatsapp_otp.php';
$otpOnWhatsapp = whatsappOtpConfig($pdo) !== null;
$inactiveHours = (int) (WOODWORK_SESSION_INACTIVE_SECONDS / 3600);
$e = static function (string $text): string {
    return htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
};
/** Arabic and English; the page shows one of them. */
$t = static function (string $ar, string $en) use ($e): string {
    return '<span lang="ar">' . $e($ar) . '</span><span lang="en">' . $e($en) . '</span>';
};
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');
?>
<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>تسجيل الدخول | خشب سنديان</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&family=Outfit:wght@400;500;600&display=swap" rel="stylesheet">
<script>try{if(localStorage.lang==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr'}}catch{}</script>
<style>
:root{--cream:#f6f2ea;--surface:#fffdf8;--line:#3422182e;--sand:#7d5522;--gold:#c4a35a;--soft:#6b5846;--ink:#342218;--walnut:#342218;--red:#a5381a;--green:#1c6a4c}
*{box-sizing:border-box}[hidden]{display:none!important}
html[lang=ar] [lang=en],html[lang=en] [lang=ar]{display:none}
body{margin:0;background:var(--cream);color:var(--ink);font:400 16px/1.55 Tajawal,Tahoma,Arial,sans-serif}
button,input{font:inherit;color:inherit}
:focus-visible{outline:2px solid #a97c34;outline-offset:2px}
.bar{display:flex;align-items:center;gap:10px;min-height:72px;padding:8px 24px;border-bottom:1px solid var(--line)}
.brand{display:inline-flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:700;font-size:19px;white-space:nowrap;margin-inline-end:auto}
.brand::before{content:'';width:46px;height:42px;flex:none;background:url(/assets/img/logo.png) 50%/contain no-repeat}
.bar a:not(.brand),.bar button{display:inline-flex;align-items:center;min-height:38px;padding:6px 12px;border:1px solid var(--line);border-radius:2px;background:none;color:var(--soft);text-decoration:none;font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap}
.bar a:hover,.bar button:hover{background:#3422180f}
main{max-width:520px;margin:0 auto;padding:28px 16px 40px}
.card{background:var(--surface);border:1px solid var(--line);border-top:3px solid var(--gold);padding:26px 26px 22px}
h1{font-size:26px;line-height:1.3;margin:0 0 6px}
.going{margin:0 0 18px;color:var(--soft)}.going b{color:var(--ink)}
.tabs{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line);margin-bottom:20px}
.tabs button{min-height:46px;border:0;background:none;color:var(--soft);font-weight:500;cursor:pointer}
.tabs [aria-selected=true]{background:var(--walnut);color:#fff;font-weight:700}
.panel h2{font-size:18px;margin:0 0 4px}.panel .lead{margin:0 0 16px;color:var(--soft);font-size:15px}
.field{margin-bottom:14px}.field label{display:block;font-weight:500;margin-bottom:6px}
.field input{width:100%;min-height:48px;padding:8px 12px;border:1px solid #34221852;border-radius:2px;background:#fff;font-size:17px}
.field input:focus{border-color:var(--sand);outline:0}
.field input[inputmode],.field input[type=email],.field input[type=password]{direction:ltr;text-align:start}
html[lang=ar] .field input[inputmode]{text-align:right}
.field input[readonly]{background:#f1ebe0;color:var(--soft)}
.field small{display:block;color:var(--soft);font-size:13px;margin-top:4px}
#otp_code{font:600 26px Outfit,Tajawal,sans-serif;letter-spacing:.4em;text-align:center!important}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;padding:8px 16px;border:0;border-radius:2px;background:var(--walnut);color:#fff;font-weight:700;font-size:17px;cursor:pointer}
.btn:hover{background:#4a3222}.btn:disabled{opacity:.6;cursor:default}
.btn.second{background:none;color:var(--walnut);border:1px solid var(--walnut);margin-top:10px;font-weight:500}
.link{display:inline-block;margin-top:10px;padding:6px 0;border:0;background:none;color:var(--sand);font-weight:500;text-decoration:underline;cursor:pointer}
.alert{padding:10px 12px;margin:0 0 16px;border:1px solid;font-size:15px}
.alert-error{background:#fdf1ee;color:var(--red);border-color:#e6b3a6}.alert-success{background:#eef7f2;color:var(--green);border-color:#a9d3c1}.alert-info{background:#fbf5e8;color:#6d4c12;border-color:#e3cd9c}
#otp-block{margin-top:6px;padding-top:16px;border-top:1px solid var(--line)}
.sent{margin:0 0 12px;font-weight:500}
#email-fallback{margin-top:16px;padding:14px;background:#fbf5e8;border:1px solid #e3cd9c}#email-fallback p{margin:0 0 10px;font-size:15px}
.foot{margin:18px 0 0;color:var(--soft);font-size:14px;text-align:center}
.guest{display:block;margin-top:16px;text-align:center;color:var(--sand);font-weight:500}
@media(max-width:600px){.bar{padding:8px 12px;min-height:62px}.bar a.hide-m{display:none}.brand{font-size:17px}.brand::before{width:38px;height:36px}.bar .hide-m{display:none}main{padding:16px 10px 30px}.card{padding:20px 16px 18px}h1{font-size:23px}}
</style></head>
<body>
<header class="bar"><a class="brand" href="/"><?= $t('خشب سنديان', 'Khashab Sindian') ?></a>
<a class="hide-m" href="/woodwork/studio.php"><?= $t('استوديو التصميم', 'Design studio') ?></a><a class="hide-m" href="/woodwork/index.php"><?= $t('الحاسبات', 'Calculators') ?></a>
<button type="button" id="language">EN</button></header>
<main>
<section class="card">
<h1><?= $t('تسجيل الدخول', 'Sign in') ?></h1>
<p class="going"><?= $t('بعد الدخول تعود إلى ', 'After signing in you return to ') ?><b><?= $t($place[0], $place[1]) ?></b><?= $t('. الدخول مرة واحدة يكفي للاستوديو والحاسبات وعروضك.', '. One sign-in covers the studio, the calculators and your quotes.') ?></p>
<div id="auth-alert" class="alert" role="alert" hidden></div>
<div class="tabs" role="tablist">
<button type="button" role="tab" class="auth-tab" aria-selected="true" data-mode="otp" id="tab-otp"><?= $t('رمز على جوالي', 'Code to my phone') ?></button>
<button type="button" role="tab" class="auth-tab" aria-selected="false" data-mode="password" id="tab-password"><?= $t('كلمة المرور', 'Password') ?></button>
</div>

<div class="panel" id="panel-otp">
<h2><?= $t('الدخول برمز', 'Sign in with a code') ?></h2>
<p class="lead"><?= $otpOnWhatsapp ? $t('اكتب اسمك ورقم جوالك، ويصلك رمز من 6 أرقام على واتساب. إن كانت هذه أول مرة، يُنشأ حسابك بالرمز نفسه.', 'Enter your name and mobile number, and a 6-digit code comes to you on WhatsApp. If this is your first time, the same code creates your account.')
    : $t('اكتب اسمك ورقم جوالك، ويصلك رمز من 6 أرقام. إن كانت هذه أول مرة، يُنشأ حسابك بالرمز نفسه.', 'Enter your name and mobile number, and a 6-digit code is sent to you. If this is your first time, the same code creates your account.') ?></p>
<div class="field"><label for="otp_name"><?= $t('الاسم', 'Name') ?></label><input type="text" id="otp_name" maxlength="100" autocomplete="name"></div>
<div class="field"><label for="otp_phone"><?= $t('رقم الجوال', 'Mobile number') ?></label><input type="tel" id="otp_phone" maxlength="8" placeholder="9XXXXXXX" inputmode="numeric" autocomplete="tel">
<small id="otp-phone-hint"><?= $t('8 أرقام، يبدأ بـ 9 أو 7', '8 digits, starting with 9 or 7') ?></small></div>
<button type="button" class="btn" id="btn-send-otp"><?= $otpOnWhatsapp ? $t('أرسل الرمز على واتساب', 'Send the code on WhatsApp') : $t('أرسل الرمز', 'Send the code') ?></button>
<div id="otp-block" hidden>
<p class="sent" id="otp-sent"></p>
<div class="field"><label for="otp_code"><?= $t('الرمز المكوّن من 6 أرقام', 'The 6-digit code') ?></label><input type="text" id="otp_code" maxlength="6" inputmode="numeric" autocomplete="one-time-code"></div>
<button type="button" class="btn" id="btn-verify-otp"><?= $t('تأكيد ودخول', 'Confirm and sign in') ?></button>
<button type="button" class="link" id="btn-resend-otp"><?= $t('لم يصلك الرمز؟ أعد إرساله', 'No code? Send it again') ?></button>
</div>
<div id="email-fallback" hidden>
<p><?= $t('لم يصل الرمز بعد محاولتين. اكتب بريدك ليصلك الرمز هناك. رقم جوالك يبقى محفوظاً.', 'The code did not arrive after two tries. Enter your email to receive it there. Your mobile number stays saved.') ?></p>
<div class="field"><label for="otp_email"><?= $t('البريد الإلكتروني', 'Email') ?></label><input type="email" id="otp_email" maxlength="190" placeholder="name@example.com" autocomplete="email"></div>
<button type="button" class="btn second" id="btn-send-email-otp"><?= $t('أرسل الرمز إلى بريدي', 'Send the code to my email') ?></button>
</div>
</div>

<div class="panel" id="panel-password" hidden>
<h2><?= $t('الدخول بكلمة المرور', 'Sign in with a password') ?></h2>
<p class="lead"><?= $t('لمن حفظ كلمة مرور من صفحة «ملفي وعروضي». إن لم تحفظ كلمة مرور، ادخل بالرمز.', 'For customers who saved a password on the "My quotes" page. Without a password, sign in with a code.') ?></p>
<div class="field"><label for="pw_phone"><?= $t('رقم الجوال', 'Mobile number') ?></label><input type="tel" id="pw_phone" maxlength="8" placeholder="9XXXXXXX" inputmode="numeric" autocomplete="tel"></div>
<div class="field"><label for="pw_password"><?= $t('كلمة المرور', 'Password') ?></label><input type="password" id="pw_password" autocomplete="current-password"></div>
<button type="button" class="btn" id="btn-password-login"><?= $t('دخول', 'Sign in') ?></button>
<button type="button" class="btn second" id="btn-switch-otp"><?= $t('ليس لدي كلمة مرور، ادخل بالرمز', 'No password: sign in with a code') ?></button>
</div>
<p class="foot"><?= $t('يبقى دخولك محفوظاً على هذا الجهاز، وينتهي بعد ' . $inactiveHours . ' ساعات من عدم الاستخدام.', 'You stay signed in on this device until ' . $inactiveHours . ' hours without use.') ?></p>
</section>
<a class="guest" href="/#atelier"><?= $t('أو جرّب تصميم خزانة دون تسجيل ←', 'Or try designing a wardrobe without signing in →') ?></a>
</main>

<script>
(function () {
    const redirectAfter = <?php echo json_encode($redirect, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP); ?>;
    const onWhatsapp = <?= $otpOnWhatsapp ? 'true' : 'false' ?>;
    const alertEl = document.getElementById('auth-alert');
    const en = () => document.documentElement.lang === 'en';
    const t = (ar, english) => en() ? english : ar;
    const language = document.getElementById('language');
    const setLanguage = lang => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
        language.textContent = lang === 'en' ? 'عربي' : 'EN';
        try { localStorage.lang = lang; } catch (e) {}
    };
    setLanguage(en() ? 'en' : 'ar');
    language.addEventListener('click', () => setLanguage(en() ? 'ar' : 'en'));

    function showAlert(msg, type) {
        alertEl.textContent = msg;
        alertEl.className = 'alert alert-' + (type || 'info');
        alertEl.hidden = false;
    }
    function clearAlert() {
        alertEl.hidden = true;
        alertEl.textContent = '';
    }
    // Arabic digits typed on some phones become the digits the checks expect.
    const latin = text => text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    function digitsOnly(el, max) {
        el.addEventListener('input', function () {
            this.value = latin(this.value).replace(/\D/g, '').slice(0, max);
        });
    }
    digitsOnly(document.getElementById('otp_phone'), 8);
    digitsOnly(document.getElementById('pw_phone'), 8);
    digitsOnly(document.getElementById('otp_code'), 6);

    function validPhone(p) { return /^[79]\d{7}$/.test(p); }

    function showPanel(mode) {
        document.querySelectorAll('.auth-tab').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.mode === mode)));
        document.getElementById('panel-password').hidden = mode !== 'password';
        document.getElementById('panel-otp').hidden = mode === 'password';
        clearAlert();
    }
    document.querySelectorAll('.auth-tab').forEach(tab => tab.addEventListener('click', () => showPanel(tab.dataset.mode)));
    document.getElementById('btn-switch-otp').addEventListener('click', () => showPanel('otp'));
    // Enter sends the form the customer is filling.
    document.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.target.tagName !== 'INPUT') return;
        event.preventDefault();
        const password = !document.getElementById('panel-password').hidden;
        const codeShown = !document.getElementById('otp-block').hidden;
        document.getElementById(password ? 'btn-password-login' : codeShown && document.getElementById('otp_code').value ? 'btn-verify-otp' : 'btn-send-otp').click();
    });

    let phoneOtpTrials = 0;
    let lockedPhone = '';

    function lockSavedPhone(phone) {
        lockedPhone = phone;
        const input = document.getElementById('otp_phone');
        input.value = phone;
        input.readOnly = true;
        input.setAttribute('aria-readonly', 'true');
        document.getElementById('otp-phone-hint').textContent = t('رقم الجوال محفوظ لحسابك.', 'This mobile number is saved for your account.');
    }

    function currentPhone() {
        const typed = document.getElementById('otp_phone').value.replace(/\D/g, '');
        return lockedPhone || typed;
    }

    function showEmailFallback() {
        document.getElementById('email-fallback').hidden = false;
        document.getElementById('otp-block').hidden = false;
        document.getElementById('btn-send-otp').hidden = true;
    }

    async function reply(url, fd) {
        fd.append('lang', en() ? 'en' : 'ar');
        const r = await fetch(url, { method: 'POST', body: fd, credentials: 'same-origin' });
        return JSON.parse(await r.text());
    }

    let deliveryWatch = 0;
    async function watchDelivery(delivery) {
        const watch = ++deliveryWatch;
        for (let i = 0; i < 20; i++) {
            await new Promise(resolve => setTimeout(resolve, 3000));
            if (watch !== deliveryWatch) return;
            try {
                const fd = new FormData();
                fd.append('delivery', delivery);
                const data = await reply('handlers/otp_status.php', fd);
                if (watch !== deliveryWatch) return;
                if (data.success && data.state !== 'pending') {
                    showAlert(data.message, data.state === 'delivered' ? 'success' : 'error');
                    return;
                }
            } catch (e) { /* the next check may work */ }
        }
        if (watch === deliveryWatch) {
            showAlert(t('لم يتأكد وصول الرمز بعد. إذا وصلك فأدخله هنا، وإلا فأعد الإرسال.', 'Delivery of the code is not confirmed yet. If it arrived, enter it here; otherwise send it again.'), 'info');
        }
    }

    function codeSent(phone, email) {
        document.getElementById('otp-block').hidden = false;
        document.getElementById('btn-send-otp').hidden = true;
        document.getElementById('otp-sent').textContent = email
            ? t('أرسلنا الرمز إلى ' + email, 'We sent the code to ' + email)
            : t('أرسلنا الرمز إلى ' + phone + (onWhatsapp ? ' على واتساب' : ''), 'We sent the code to ' + phone + (onWhatsapp ? ' on WhatsApp' : ''));
        document.getElementById('otp_code').focus();
    }

    async function sendOtp(btn) {
        deliveryWatch++;
        clearAlert();
        const name = document.getElementById('otp_name').value.trim();
        const phone = currentPhone();
        if (name.length < 2) { showAlert(t('اكتب اسمك', 'Enter your name'), 'error'); document.getElementById('otp_name').focus(); return; }
        if (!validPhone(phone)) { showAlert(t('رقم الجوال 8 أرقام ويبدأ بـ 9 أو 7', 'The mobile number is 8 digits and starts with 9 or 7'), 'error'); document.getElementById('otp_phone').focus(); return; }

        btn.disabled = true;
        const label = btn.innerHTML;
        btn.textContent = t('جارٍ الإرسال…', 'Sending…');
        try {
            const fd = new FormData();
            fd.append('name', name);
            fd.append('phone', phone);
            fd.append('purpose', 'customer_auth');
            const data = await reply('handlers/send_otp.php', fd);
            phoneOtpTrials = Math.max(phoneOtpTrials + 1, parseInt(data.send_count || '0', 10) || 0);
            if (data.phone_saved) {
                lockSavedPhone(phone);
            }
            if (data.success) {
                codeSent(phone);
                showAlert(data.message || t('تم إرسال الرمز', 'The code was sent'), data.delivery ? 'info' : 'success');
                if (data.delivery) watchDelivery(data.delivery);
            } else {
                showAlert(data.message || t('تعذّر إرسال الرمز', 'The code could not be sent'), 'error');
            }
            if (data.offer_email || phoneOtpTrials >= 2) {
                showEmailFallback();
            }
        } catch (e) {
            phoneOtpTrials += 1;
            showAlert(t('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', 'Could not connect. Check your internet and try again.'), 'error');
            if (phoneOtpTrials >= 2) {
                showEmailFallback();
            }
        }
        btn.disabled = false;
        btn.innerHTML = label;
    }

    document.getElementById('btn-send-otp').addEventListener('click', function () {
        sendOtp(this);
    });
    document.getElementById('btn-resend-otp').addEventListener('click', function () {
        this.disabled = true;
        sendOtp(this);
    });
    document.getElementById('btn-send-email-otp').addEventListener('click', async function () {
        deliveryWatch++;
        clearAlert();
        const name = document.getElementById('otp_name').value.trim();
        const phone = currentPhone();
        const email = document.getElementById('otp_email').value.trim();
        if (name.length < 2 || !validPhone(phone)) { showAlert(t('اكتب الاسم ورقم الجوال أولاً', 'Enter your name and mobile number first'), 'error'); return; }
        if (!email || email.indexOf('@') < 1) { showAlert(t('اكتب بريداً إلكترونياً صحيحاً', 'Enter a valid email address'), 'error'); return; }

        this.disabled = true;
        try {
            const fd = new FormData();
            fd.append('name', name);
            fd.append('phone', phone);
            fd.append('email', email);
            const data = await reply('handlers/send_email_otp.php', fd);
            if (data.phone_saved) {
                lockSavedPhone(phone);
            }
            if (data.success) {
                codeSent(phone, email);
                showAlert(data.message || t('تم إرسال الرمز إلى بريدك', 'The code was sent to your email'), 'success');
            } else {
                showAlert(data.message || t('تعذّر إرسال الرمز إلى البريد', 'The code could not be sent by email'), 'error');
            }
        } catch (e) {
            showAlert(t('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', 'Could not connect. Check your internet and try again.'), 'error');
        }
        this.disabled = false;
    });

    document.getElementById('btn-verify-otp').addEventListener('click', async function () {
        deliveryWatch++;
        clearAlert();
        const name = document.getElementById('otp_name').value.trim();
        const phone = currentPhone();
        const otp = document.getElementById('otp_code').value.replace(/\D/g, '');
        if (!validPhone(phone) || name.length < 2) { showAlert(t('اكتب الاسم ورقم الجوال لإكمال الدخول', 'Enter your name and mobile number to finish signing in'), 'error'); return; }
        if (otp.length !== 6) { showAlert(t('اكتب الرمز المكوّن من 6 أرقام', 'Enter the 6-digit code'), 'error'); return; }

        this.disabled = true;
        try {
            const fd = new FormData();
            fd.append('name', name);
            fd.append('phone', phone);
            fd.append('otp', otp);
            const emailValue = (document.getElementById('otp_email').value || '').trim();
            if (emailValue) fd.append('email', emailValue);
            const data = await reply('handlers/auth_otp_login.php', fd);
            if (data.success) {
                showAlert(t('تم الدخول، جارٍ فتح الصفحة…', 'Signed in, opening the page…'), 'success');
                window.location.href = redirectAfter || data.redirect || 'profile.php';
                return;
            }
            showAlert(data.message || t('الرمز غير صحيح', 'The code is not correct'), 'error');
        } catch (e) {
            showAlert(t('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', 'Could not connect. Check your internet and try again.'), 'error');
        }
        this.disabled = false;
    });

    document.getElementById('btn-password-login').addEventListener('click', async function () {
        clearAlert();
        const phone = document.getElementById('pw_phone').value.replace(/\D/g, '');
        const password = document.getElementById('pw_password').value;
        if (!validPhone(phone)) { showAlert(t('رقم الجوال غير صحيح', 'The mobile number is not correct'), 'error'); return; }
        if (!password) { showAlert(t('اكتب كلمة المرور', 'Enter your password'), 'error'); return; }

        this.disabled = true;
        try {
            const fd = new FormData();
            fd.append('phone', phone);
            fd.append('password', password);
            const data = await reply('handlers/auth_login.php', fd);
            if (data.success) {
                showAlert(t('تم الدخول، جارٍ فتح الصفحة…', 'Signed in, opening the page…'), 'success');
                window.location.href = redirectAfter || data.redirect || 'profile.php';
                return;
            }
            showAlert(data.message || t('تعذّر الدخول', 'Could not sign in'), 'error');
            if (data.need_otp) {
                showPanel('otp');
                document.getElementById('otp_phone').value = phone;
            }
        } catch (e) {
            showAlert(t('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.', 'Could not connect. Check your internet and try again.'), 'error');
        }
        this.disabled = false;
    });

    let checkTimer = null;
    document.getElementById('otp_phone').addEventListener('input', function () {
        if (lockedPhone) {
            this.value = lockedPhone;
            return;
        }
        const phone = this.value.replace(/\D/g, '');
        clearTimeout(checkTimer);
        if (!validPhone(phone)) return;
        checkTimer = setTimeout(async function () {
            try {
                const fd = new FormData();
                fd.append('phone', phone);
                const data = await reply('handlers/auth_check.php', fd);
                if (data.success && data.exists && data.name) {
                    const nameInput = document.getElementById('otp_name');
                    if (!nameInput.value.trim()) nameInput.value = data.name;
                    if (data.has_password) {
                        showAlert(t('لديك كلمة مرور محفوظة. يمكنك الدخول من «كلمة المرور».', 'You have a saved password. You can sign in with "Password".'), 'info');
                    }
                }
            } catch (e) { /* ignore */ }
        }, 400);
    });
})();
</script>
</body></html>
