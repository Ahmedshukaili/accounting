<?php
// Deploys to /woodwork/handlers/studio_prices.php. The former handler returned
// the full rate list to any signed-in customer. Cached pages may still call it.
http_response_code(410);
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
echo '{"success":false}';
