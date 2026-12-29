<?php
// Deploys to /woodwork/handlers/calculator_price.php.
// Prices the calculator's current choices for a signed-in customer.
// Only the amounts the price switches allow are in the answer.
declare(strict_types=1);

require_once __DIR__ . '/../includes/customer_auth.php';
woodworkStartSession();

function calculatorReply(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: private, no-store, max-age=0');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if (!woodworkIsLoggedIn()) {
    calculatorReply(403, ['success' => false, 'code' => 'signed_out']);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    calculatorReply(405, ['success' => false, 'code' => 'method']);
}
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
    calculatorReply(403, ['success' => false, 'code' => 'origin']);
}
$raw = (string) file_get_contents('php://input', false, null, 0, 16385);
$post = strlen($raw) <= 16384 ? json_decode($raw, true, 6) : null;
if (!is_array($post) || !is_string($post['calculator'] ?? null) || !is_array($post['input'] ?? null)) {
    calculatorReply(422, ['success' => false, 'code' => 'invalid']);
}
session_write_close();
try {
    require_once __DIR__ . '/../../acounting/config/db_connect.php';
    require_once __DIR__ . '/../includes/calculator_pricing.php';
    $context = calculatorContext($pdo, $post['calculator']);
    $price = calculatorPrice($context, $post['input']);
} catch (CalculatorInvalid $error) {
    calculatorReply(422, ['success' => false, 'code' => 'invalid_input', 'errors' => $error->errors]);
} catch (InvalidArgumentException $error) {
    calculatorReply(422, ['success' => false, 'code' => 'invalid']);
} catch (Throwable $error) {
    error_log('calculator_price: ' . get_class($error));
    calculatorReply(503, ['success' => false, 'code' => 'unavailable']);
}
calculatorReply(200, ['success' => true] + calculatorVisible($context, $price));
