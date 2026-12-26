<?php
// Deploys to /acounting/woodwork/studio_estimate.php. Admin only, read only.
// Keep the syntax at PHP 7.1, the oldest version the live handlers support.
declare(strict_types=1);

function studioReply(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: private, no-store, max-age=0');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

require_once __DIR__ . '/../config/db_connect.php';
if (session_status() === PHP_SESSION_NONE) session_start();
if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    studioReply(403, ['success' => false, 'code' => 'forbidden']);
}
session_write_close();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    studioReply(405, ['success' => false, 'code' => 'method']);
}
$site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin';
if ($site !== 'same-origin' || ($_SERVER['HTTP_X_SINDIAN_STUDIO'] ?? '') !== '1') {
    studioReply(403, ['success' => false, 'code' => 'origin']);
}
$raw = (string) file_get_contents('php://input', false, null, 0, 65537);
$input = strlen($raw) <= 65536 ? json_decode($raw, true, 12) : null;
$kinds = ['closet', 'kitchen', 'interior-door', 'exterior-door'];
if (!is_array($input) || !in_array($input['kind'] ?? null, $kinds, true) || !is_array($input['design'] ?? null)) {
    studioReply(422, ['success' => false, 'code' => 'invalid_design']);
}

define('SINDIAN_STUDIO_ADMIN', true);
require_once __DIR__ . '/includes/studio_estimate18.php';
try {
    if (!isset($pdo) || !($pdo instanceof PDO)) throw new RuntimeException('No database');
    // getPricingSettings() substitutes built-in defaults and may write a
    // migration. Read the saved settings only, so a missing rate stays missing.
    $rows = $pdo->query("SELECT setting_key,setting_value FROM woodwork_settings WHERE setting_key IN ('pricing_all','woodwork_pricing')");
    $saved = $rows ? $rows->fetchAll(PDO::FETCH_KEY_PAIR) : [];
    $pricing = json_decode((string) ($saved['pricing_all'] ?? ''), true)
        ?: json_decode((string) ($saved['woodwork_pricing'] ?? ''), true);
    if (!is_array($pricing)) throw new StudioEstimateUnavailable('missing_settings');
    $calculator = @file_get_contents(dirname(__DIR__, 2) . '/woodwork/calculators/interior-door.php');
    $pricing['sliding_surcharge'] = studioEstimate18SlidingRates((string) $calculator);
    $result = studioEstimate18($input['kind'], $input['design'], $pricing);
} catch (StudioEstimateUnavailable $error) {
    studioReply(422, ['success' => false, 'code' => $error->getMessage()]);
} catch (Throwable $error) {
    error_log('studio_estimate: ' . get_class($error));
    studioReply(503, ['success' => false, 'code' => 'unavailable']);
}
studioReply(200, ['success' => true] + $result);
