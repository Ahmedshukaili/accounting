"""Patch the host's sign-in pages; never copy those pages into git.

Usage: python3 signin/patch.py original/NAME.php release/NAME.php
NAME is send_otp, send_email_otp, verify_otp, auth_otp_login, login, admin_settings
or a calculator: closet, kitchen, interior-door, exterior-door.
While WhatsApp is off every patched page behaves as the original does.
"""
from pathlib import Path
import sys


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected a unique anchor: {old}")
    return text.replace(old, new)


def send_otp(s):
    s = replace(s, "require_once $acountingDb;\n",
                "require_once $acountingDb;\nrequire_once __DIR__ . '/../includes/whatsapp_otp.php';\nrequire_once __DIR__ . '/../includes/otp_limit.php';\n")
    s = replace(s, "    $phoneSaved = false;\n", """    // Off keeps today's sending exactly as it is, including no request limit.
    $whatsappOtp = whatsappOtpConfig($pdo);
    $blocked = $whatsappOtp ? otpLimitTake($pdo, 'phone', $phone) : null;
    if ($blocked) {
        // A refused request still counts as a try, so email stays within reach.
        $sendCount = $allowForAuth ? woodworkRecordOtpSend($phone) : 0;
        echo json_encode([
            'success' => false,
            'message' => otpLimitText($blocked, $isArabic, $sendCount >= 2),
            'retry_after' => $blocked['wait'],
            'phone_saved' => false,
            'send_count' => $sendCount,
            'offer_email' => $sendCount >= 2,
        ]);
        exit;
    }
    $phoneSaved = false;
""")
    return replace(s, "    $provider = strtolower(trim(getSetting($pdo, 'calculator_otp_provider', 'twilio')));\n", """    // Once management turns this on, every code comes from Twilio Verify only.
    if ($whatsappOtp) {
        // Calculator tries count too, so the sign-in page can offer email at once.
        $tries = $allowForAuth ? $sendCount : woodworkRecordOtpSend($phone);
        $email = $tries >= 2 ? ($allowForAuth ? 'here' : 'login') : '';
        $delivery = whatsappOtpSend($pdo, $whatsappOtp, '+' . $customerPhoneFull, $isArabic ? 'ar' : 'en');
        if ($delivery['state'] === 'pending') {
            // Twilio holds the code. The stored handle only marks that one is pending.
            woodworkStoreOtp($pdo, $phone, $delivery['handle'], time() + WHATSAPP_OTP_SECONDS);
            $_SESSION['whatsapp_otp'] = ['handle' => $delivery['handle'], 'phone' => $phone, 'calculator' => !$allowForAuth];
        } else {
            unset($_SESSION['whatsapp_otp']);
        }
        echo json_encode([
            'success' => $delivery['state'] === 'pending',
            'message' => whatsappOtpText($delivery['state'], $isArabic, $email, 'whatsapp', $delivery['code']),
            'delivery' => $delivery['state'] === 'pending' ? $delivery['handle'] : null,
            'expiry_minutes' => intdiv(WHATSAPP_OTP_SECONDS, 60),
            'phone_saved' => $phoneSaved,
            'send_count' => $sendCount,
            'offer_email' => $offerEmail,
        ]);
        exit;
    }

    $provider = strtolower(trim(getSetting($pdo, 'calculator_otp_provider', 'twilio')));
""")


def send_email_otp(s):
    s = replace(s, "require_once $acountingDb;\n",
                "require_once $acountingDb;\nrequire_once __DIR__ . '/../includes/whatsapp_otp.php';\nrequire_once __DIR__ . '/../includes/otp_limit.php';\n")
    return replace(s, "    $otp = (string) random_int(100000, 999999);\n", """    $blocked = whatsappOtpConfig($pdo) ? otpLimitTake($pdo, 'email', $phone) : null;
    if ($blocked) {
        echo json_encode([
            'success' => false,
            'phone_saved' => true,
            'message' => otpLimitText($blocked, $isArabic, false),
            'retry_after' => $blocked['wait'],
        ]);
        exit;
    }

    $otp = (string) random_int(100000, 999999);
""")


def check_code(s, verified):
    s = replace(s, "require_once $acountingDb;\n",
                "require_once $acountingDb;\nrequire_once __DIR__ . '/../includes/whatsapp_otp.php';\n")
    return replace(s, "    if (!woodworkOtpMatches($stored, $otp)) {\n", """    $checked = whatsappOtpVerify($pdo, $phone, $stored, $otp);
    if ($checked !== null && $checked !== 'approved') {
        if ($checked === 'expired' || $checked === 'attempts') woodworkClearOtp($pdo, $phone);
        echo json_encode(['success' => false, VERIFIED'message' => whatsappOtpCheckText($checked, $isArabic)]);
        exit;
    }

    if ($checked === null && !woodworkOtpMatches($stored, $otp)) {
""".replace("VERIFIED", verified))


def auth_otp_login(s):
    return check_code(s, "")


def verify_otp(s):
    return check_code(s, "'verified' => false, ")


def calculator(s):
    anchor = "$requireOtpVerification = $customerLoggedIn ? false : $requireOtpVerification;\n"
    s = replace(s, anchor, anchor + """require_once __DIR__ . '/../includes/whatsapp_otp.php';
$otpOnWhatsapp = $requireOtpVerification && whatsappOtpConfig($pdo) !== null;
""")
    # PHP drops the newline after a closing tag, so each one below is doubled.
    s = replace(s, "تم إرسال الرمز إلى جوالك عبر رسالة نصية (SMS)</small>\n",
                "<?= $otpOnWhatsapp ? 'يصلك الرمز على واتساب' : 'تم إرسال الرمز إلى جوالك عبر رسالة نصية (SMS)' ?></small><?= $otpOnWhatsapp ? whatsappOtpCalculatorScript() : '' ?>\n\n")
    # Two of the four pages already say WhatsApp on the first button.
    first = '<i class="fas fa-sms me-2"></i>إرسال رمز التحقق عبر رسالة نصية\n'
    if first in s:
        s = replace(s, first, "<?= $otpOnWhatsapp ? '<i class=\"fab fa-whatsapp me-2\"></i>إرسال رمز التحقق عبر واتساب' : '" + first[:-1] + "' ?>\n\n")
    again = """'<i class="fas fa-sms me-2"></i>' + (isArabic ? 'إرسال رمز التحقق عبر رسالة نصية' : 'Send verification code via SMS')"""
    s = replace(s, again, """<?php if ($otpOnWhatsapp): ?>'<i class="fab fa-whatsapp me-2"></i>' + (isArabic ? 'إرسال رمز التحقق عبر واتساب' : 'Send verification code on WhatsApp')<?php else: ?>""" + again + "<?php endif; ?>")
    sent = "alert(data.message || (isArabic ? 'تم إرسال الرمز' : 'Code sent'));\n"
    return replace(s, sent, sent[:-1] + "<?= $otpOnWhatsapp ? ' if (data.delivery) watchWhatsappCode(data.delivery);' : '' ?>\n\n")


def login(s):
    s = replace(s, "    async function sendOtp(btn) {\n        clearAlert();\n", """    let deliveryWatch = 0;
    async function watchDelivery(delivery) {
        const watch = ++deliveryWatch;
        for (let i = 0; i < 20; i++) {
            await new Promise(function (resolve) { setTimeout(resolve, 3000); });
            if (watch !== deliveryWatch) return;
            try {
                const fd = new FormData();
                fd.append('delivery', delivery);
                fd.append('lang', 'ar');
                const r = await fetch('handlers/otp_status.php', { method: 'POST', body: fd, credentials: 'same-origin' });
                const data = await r.json();
                if (watch !== deliveryWatch) return;
                if (data.success && data.state !== 'pending') {
                    showAlert(data.message, data.state === 'delivered' ? 'success' : 'error');
                    return;
                }
            } catch (e) { /* the next check may work */ }
        }
        if (watch === deliveryWatch) {
            showAlert('لم يتأكد وصول الرمز بعد. إذا وصلك فأدخله هنا، وإلا فأعد الإرسال.', 'info');
        }
    }

    async function sendOtp(btn) {
        deliveryWatch++;
        clearAlert();
""")
    s = replace(s, "                showAlert(data.message || 'تم إرسال الرمز', 'success');\n",
                """                showAlert(data.message || 'تم إرسال الرمز', data.delivery ? 'info' : 'success');
                if (data.delivery) watchDelivery(data.delivery);
""")
    # Said only while WhatsApp is on; PHP drops the newline after a closing tag, so it is doubled.
    s = replace(s, "$pageTitle = 'تسجيل الدخول - حاسبة النجارة';\n", """$pageTitle = 'تسجيل الدخول - حاسبة النجارة';
require_once __DIR__ . '/includes/whatsapp_otp.php';
$otpOnWhatsapp = whatsappOtpConfig($pdo) !== null;
""")
    s = replace(s, "أدخل اسمك ورقم هاتفك ثم أكّد برمز التحقق</p>", "أدخل اسمك ورقم هاتفك ثم أكّد <?= $otpOnWhatsapp ? 'بالرمز الذي يصلك على واتساب' : 'برمز التحقق' ?></p>")
    s = replace(s, '<i class="fas fa-sms"></i> إرسال رمز التحقق\n', "<?= $otpOnWhatsapp ? '<i class=\"fab fa-whatsapp\"></i> إرسال الرمز إلى واتساب' : '<i class=\"fas fa-sms\"></i> إرسال رمز التحقق' ?>\n\n")
    for button in ("send-email-otp", "verify-otp"):
        anchor = f"document.getElementById('btn-{button}').addEventListener('click', async function () {{\n"
        s = replace(s, anchor, anchor + "        deliveryWatch++;\n")
    return s


def admin_settings(s):
    anchor = '<label class="form-label">التحقق برمز OTP عبر واتساب</label>'
    return replace(s, anchor, '<p><a href="whatsapp_otp.php">إعداد رمز الدخول عبر واتساب (Twilio)</a></p>\n                                ' + anchor)


source, target = Path(sys.argv[1]), Path(sys.argv[2])
target.parent.mkdir(parents=True, exist_ok=True)
patch = {"send_otp": send_otp, "send_email_otp": send_email_otp, "auth_otp_login": auth_otp_login, "verify_otp": verify_otp,
         "closet": calculator, "kitchen": calculator, "interior-door": calculator, "exterior-door": calculator, "login": login, "admin_settings": admin_settings}[source.stem]
# Bytes, not text mode: the live pages mix line endings that must survive.
target.write_bytes(patch(source.read_bytes().decode("utf-8")).encode("utf-8"))
