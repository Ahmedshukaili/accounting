<?php
// Deploys to /woodwork/handlers/studio_request.php. A signed-in customer asks
// for the drawing set: save it for management and never return a cost.
declare(strict_types=1);

function studioRequestReply(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: private, no-store, max-age=0');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

// The customer session must start before db_connect.php can start another one.
require_once __DIR__ . '/../includes/customer_auth.php';
woodworkStartSession();
$customer = woodworkGetCustomer();
if (!$customer || (int) $customer['id'] < 1) {
    studioRequestReply(403, ['success' => false, 'code' => 'login']);
}
session_write_close();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    studioRequestReply(405, ['success' => false, 'code' => 'method']);
}
$site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin';
if ($site !== 'same-origin' || ($_SERVER['HTTP_X_SINDIAN_STUDIO'] ?? '') !== '1') {
    studioRequestReply(403, ['success' => false, 'code' => 'origin']);
}

define('SINDIAN_STUDIO_REQUESTS', true);
require_once dirname(__DIR__, 2) . '/acounting/woodwork/includes/studio_requests18.php';
$limit = 8 * 1024 * 1024;
$raw = (string) file_get_contents('php://input', false, null, 0, $limit + 1);
try {
    $request = studioRequestInput(strlen($raw) <= $limit ? json_decode($raw, true, 14) : null);
    unset($raw);
    require_once dirname(__DIR__, 2) . '/acounting/config/db_connect.php';
    if (!isset($pdo) || !($pdo instanceof PDO)) {
        throw new RuntimeException('No database');
    }
    $saved = studioRequestSave($pdo, $customer, $request);
} catch (StudioRequestInvalid $error) {
    studioRequestReply($error->getMessage() === 'limit' ? 429 : 422, ['success' => false, 'code' => $error->getMessage()]);
} catch (Throwable $error) {
    error_log('studio_request: ' . get_class($error) . ' ' . $error->getCode());
    studioRequestReply(503, ['success' => false, 'code' => 'unavailable']);
}
// The request is already saved, so a mail failure must not look like a lost one.
if ($saved['notify']) {
    try {
        studioRequestNotify($pdo, $saved['id']);
    } catch (Throwable $error) {
        error_log('studio_request mail: ' . get_class($error));
    }
}
studioRequestReply(200, [
    'success' => true,
    'reference' => $saved['reference'],
    'created' => $saved['created'],
    'phone' => substr((string) preg_replace('/\D/', '', $customer['phone']), -4),
]);
