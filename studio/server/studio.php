<?php
// Deploys to /acounting/woodwork/studio.php. Rates are read per request by
// studio_estimate.php, so this page never embeds a price list.
require_once __DIR__ . '/../config/db_connect.php';
if (session_status() === PHP_SESSION_NONE) session_start();
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    header('Location: ../index.php');
    exit;
}
define('SINDIAN_STUDIO_ADMIN', true);
require dirname(__DIR__, 2) . '/woodwork/studio.php';
