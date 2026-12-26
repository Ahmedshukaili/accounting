<?php
// Deploys to /acounting/woodwork/includes/quote_access18.php. A quote PDF shows a
// name, a phone and a price: only an administrator or that customer may open it.
declare(strict_types=1);

/** The customer session has its own cookie; read it, then hand back the accounting session. */
function quoteAccessCustomer(): ?array
{
    $cookie = $_COOKIE['WOODWORK_CUSTOMER'] ?? '';
    $file = dirname(__DIR__, 3) . '/woodwork/includes/customer_auth.php';
    if (!is_string($cookie) || !preg_match('/^[A-Za-z0-9,\-]{16,128}$/D', $cookie) || !is_file($file)) {
        return null;
    }
    require_once $file;
    $name = (string) session_name();
    $params = session_get_cookie_params();
    session_id($cookie);
    woodworkStartSession();
    $customer = woodworkGetCustomer();
    session_write_close();
    $_SESSION = [];
    session_name($name);
    session_set_cookie_params($params);
    $own = $_COOKIE[$name] ?? '';
    session_id(is_string($own) && preg_match('/^[A-Za-z0-9,\-]{16,128}$/D', $own) ? $own : '');
    return $customer && (int) $customer['id'] > 0 ? $customer : null;
}

function quoteAccessPhone($value): string
{
    $digits = (string) preg_replace('/\D/', '', is_scalar($value) ? (string) $value : '');
    return preg_match('/^(?:00968|968)?([79]\d{7})$/D', $digits, $match) ? $match[1] : '';
}

/**
 * The phone is the identity a customer proves at sign-in. A matching user_id
 * alone is not enough: older quotes stored accounting user ids in that column.
 */
function quoteAccessOwns(?array $customer, array $quote): bool
{
    $phone = quoteAccessPhone($customer['phone'] ?? '');
    $details = json_decode((string) ($quote['details'] ?? ''), true);
    $details = is_array($details) ? $details : [];
    return $phone !== '' && $phone === quoteAccessPhone($details['_customer_phone'] ?? $details['customer_phone'] ?? '');
}

function quoteAccessDeny(int $status, bool $signIn, string $lang): void
{
    http_response_code($status);
    header('Content-Type: text/html; charset=UTF-8');
    $ar = $lang === 'ar';
    $title = $signIn ? ($ar ? 'سجّل الدخول لفتح عرض السعر' : 'Sign in to open this quotation')
        : ($ar ? 'عرض السعر غير متاح لهذا الحساب' : 'This quotation is not available to this account');
    $text = $signIn ? ($ar ? 'يحتوي العرض على بيانات العميل والسعر، لذلك يُفتح بعد تسجيل الدخول فقط.' : 'The quotation holds customer details and a price, so it opens only after sign-in.')
        : ($ar ? 'تأكد من تسجيل الدخول بالرقم الذي طُلب به العرض.' : 'Make sure you signed in with the phone number used for the request.');
    // Only this script's own address goes back to the sign-in page.
    $back = '/acounting/woodwork/generate_pdf.php?quote_ref=' . rawurlencode((string) ($_GET['quote_ref'] ?? '')) . '&lang=' . $lang;
    $login = '/woodwork/login.php?redirect=' . rawurlencode($back);
    echo '<!doctype html><html lang="' . $lang . '" dir="' . ($ar ? 'rtl' : 'ltr') . '"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' . $title . '</title>'
        . '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f2efe7;color:#173e37;font:400 17px/1.7 Tajawal,Tahoma,Arial,sans-serif}'
        . 'main{background:#fff;border-radius:14px;padding:32px 24px;max-width:440px;margin:16px;text-align:center}h1{font-size:22px;margin:0 0 8px}'
        . 'a{display:block;margin-top:12px;padding:12px;border-radius:8px;border:1px solid #173e37;color:#173e37;text-decoration:none;font-weight:700}a.main{background:#173e37;color:#fff}</style></head>'
        . '<body><main><h1>' . $title . '</h1><p>' . $text . '</p>'
        . ($signIn ? '<a class="main" href="' . htmlspecialchars($login, ENT_QUOTES, 'UTF-8') . '">' . ($ar ? 'دخول العميل' : 'Customer sign-in') . '</a>'
            . '<a href="/acounting/login.php">' . ($ar ? 'دخول الإدارة، ثم افتح الرابط مرة أخرى' : 'Staff sign-in, then open the link again') . '</a>'
            : '<a class="main" href="/woodwork/profile.php">' . ($ar ? 'عروضي' : 'My quotations') . '</a>')
        . '</main></body></html>';
    exit;
}

/** Call before any quote is read. Leaves the accounting session open for the page. */
function quoteAccessStart(): ?array
{
    header('Cache-Control: private, no-store, max-age=0');
    header('X-Robots-Tag: noindex, nofollow');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    $customer = session_status() === PHP_SESSION_NONE ? quoteAccessCustomer() : null;
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
    return $customer;
}

function quoteAccessAdmin(): bool
{
    return !empty($_SESSION['user_id']) && ($_SESSION['role'] ?? '') === 'admin';
}
