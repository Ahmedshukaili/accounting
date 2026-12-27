<?php
// Deploys to /woodwork/handlers/otp_status.php. The sign-in page asks here
// whether its own WhatsApp code really arrived.
declare(strict_types=1);
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store, max-age=0');
require_once __DIR__ . '/../includes/customer_auth.php';
woodworkStartSession();
$handle = (string) ($_SESSION['whatsapp_otp']['handle'] ?? '');
$phone = (string) ($_SESSION['whatsapp_otp']['phone'] ?? '');
$email = $phone !== '' && woodworkOtpSendCount($phone) >= 2 ? (empty($_SESSION['whatsapp_otp']['calculator']) ? 'here' : 'login') : '';
// Asking Twilio can take seconds; do not block the customer's other requests.
session_write_close();

if ($handle === '' || !hash_equals($handle, (string) ($_POST['delivery'] ?? ''))) {
    http_response_code(404);
    echo json_encode(['success' => false]);
    exit;
}
require_once dirname(__DIR__, 2) . '/acounting/config/db_connect.php';
require_once __DIR__ . '/../includes/whatsapp_otp.php';
try {
    $row = whatsappOtpRefresh($pdo, $handle) ?? ['status' => 'new', 'channel' => 'whatsapp'];
    $state = whatsappOtpState($row['status']);
    echo json_encode([
        'success' => true,
        'state' => $state,
        'message' => whatsappOtpText($state, ($_POST['lang'] ?? 'ar') === 'ar', $email, $row['channel']),
    ]);
} catch (Throwable $error) {
    error_log('otp_status.php: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false]);
}
