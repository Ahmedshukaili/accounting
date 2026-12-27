"""Patch the host's sign-in pages; never copy those pages into git.

Usage: python3 signin/patch.py original/NAME.php release/NAME.php
NAME is send_otp, send_email_otp, auth_otp_login, login or admin_settings.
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
    s = replace(s, "    $phoneSaved = false;\n", """    $blocked = otpLimitTake($pdo, 'phone', $phone);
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
    return replace(s, "    $provider = strtolower(trim(getSetting($pdo, 'calculator_otp_provider', 'twilio')));\n", """    // Once management turns this on, sign-in codes come from Twilio Verify only.
    $whatsappOtp = $allowForAuth ? whatsappOtpConfig($pdo) : null;
    if ($whatsappOtp) {
        $delivery = whatsappOtpSend($pdo, $whatsappOtp, '+' . $customerPhoneFull, $isArabic ? 'ar' : 'en');
        if ($delivery['state'] === 'pending') {
            // Twilio holds the code. The stored handle only marks that one is pending.
            woodworkStoreOtp($pdo, $phone, $delivery['handle'], time() + WHATSAPP_OTP_SECONDS);
            $_SESSION['whatsapp_otp'] = ['handle' => $delivery['handle'], 'phone' => $phone];
        } else {
            unset($_SESSION['whatsapp_otp']);
        }
        echo json_encode([
            'success' => $delivery['state'] === 'pending',
            'message' => whatsappOtpText($delivery['state'], $isArabic, $offerEmail, 'whatsapp', $delivery['code']),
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
                "require_once $acountingDb;\nrequire_once __DIR__ . '/../includes/otp_limit.php';\n")
    return replace(s, "    $otp = (string) random_int(100000, 999999);\n", """    $blocked = otpLimitTake($pdo, 'email', $phone);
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


def auth_otp_login(s):
    s = replace(s, "require_once $acountingDb;\n",
                "require_once $acountingDb;\nrequire_once __DIR__ . '/../includes/whatsapp_otp.php';\n")
    return replace(s, "    if (!woodworkOtpMatches($stored, $otp)) {\n", """    $checked = whatsappOtpVerify($pdo, $phone, $stored, $otp);
    if ($checked !== null && $checked !== 'approved') {
        if ($checked === 'expired' || $checked === 'attempts') woodworkClearOtp($pdo, $phone);
        echo json_encode(['success' => false, 'message' => whatsappOtpCheckText($checked, $isArabic)]);
        exit;
    }

    if ($checked === null && !woodworkOtpMatches($stored, $otp)) {
""")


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
    for button in ("send-email-otp", "verify-otp"):
        anchor = f"document.getElementById('btn-{button}').addEventListener('click', async function () {{\n"
        s = replace(s, anchor, anchor + "        deliveryWatch++;\n")
    return s


def admin_settings(s):
    anchor = '<label class="form-label">التحقق برمز OTP عبر واتساب</label>'
    return replace(s, anchor, '<p><a href="whatsapp_otp.php">إعداد رمز الدخول عبر واتساب (Twilio)</a></p>\n                                ' + anchor)


source, target = Path(sys.argv[1]), Path(sys.argv[2])
target.parent.mkdir(parents=True, exist_ok=True)
patch = {"send_otp": send_otp, "send_email_otp": send_email_otp, "auth_otp_login": auth_otp_login, "login": login, "admin_settings": admin_settings}[source.stem]
# Bytes, not text mode: the live pages mix line endings that must survive.
target.write_bytes(patch(source.read_bytes().decode("utf-8")).encode("utf-8"))
