<?php
// Deploys to /woodwork/handlers/otp_callback.php. Twilio posts each delivery
// change here, so the result is recorded even after the customer leaves.
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/acounting/config/db_connect.php';
require_once __DIR__ . '/../includes/whatsapp_otp.php';

$handle = (string) ($_GET['d'] ?? '');
$config = whatsappOtpRow($pdo);
$params = whatsappOtpFormParams((string) file_get_contents('php://input'));
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST'
    || !preg_match('/^[0-9a-f]{32}$/D', $handle)
    || !whatsappOtpSigned((string) $config['auth_token'], WHATSAPP_OTP_CALLBACK . '?d=' . $handle, $params, (string) ($_SERVER['HTTP_X_TWILIO_SIGNATURE'] ?? ''))
    || !hash_equals((string) $config['account_sid'], (string) ($params['AccountSid'] ?? ''))) {
    http_response_code(403);
    exit;
}
whatsappOtpRecord($pdo, $handle, strtolower((string) ($params['MessageStatus'] ?? '')), (int) ($params['ErrorCode'] ?? 0), (string) ($params['MessageSid'] ?? '') ?: null);
http_response_code(204);
