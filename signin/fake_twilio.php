<?php
// Local stand-in for api.twilio.com, for tests only. Run with:
// php -S 127.0.0.1:PORT signin/fake_twilio.php   (FAKE_TWILIO_DIR holds its state)
// mode.txt in that folder picks the reply; the last request is kept in sent.json.
$dir = rtrim((string) getenv('FAKE_TWILIO_DIR'), '/');
$mode = trim((string) @file_get_contents("$dir/mode.txt"));
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
header('Content-Type: application/json');

if (!preg_match('#^/2010-04-01/Accounts/(AC[0-9a-f]{32})/Messages(?:/(SM[0-9a-f]{32}))?\.json$#', $path, $match)) {
    http_response_code(404);
    exit('{}');
}
if ($mode === 'badauth' || ($_SERVER['PHP_AUTH_USER'] ?? '') !== $match[1]) {
    http_response_code(401);
    exit(json_encode(['code' => 20003, 'message' => 'Authenticate', 'status' => 401]));
}
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $sid = 'SM' . bin2hex(random_bytes(16));
    file_put_contents("$dir/sent.json", json_encode(['sid' => $sid, 'account' => $match[1]] + $_POST));
    $counter = fopen("$dir/count.txt", 'c+');
    flock($counter, LOCK_EX);
    $total = (int) stream_get_contents($counter) + 1;
    ftruncate($counter, 0);
    rewind($counter);
    fwrite($counter, (string) $total);
    fclose($counter);
    if ($mode === 'nosender') {
        http_response_code(400);
        exit(json_encode(['code' => 63007, 'message' => 'No such channel', 'status' => 400]));
    }
    if ($mode === 'timeout') sleep(17);
    http_response_code(201);
    exit(json_encode(['sid' => $sid, 'status' => 'queued', 'error_code' => null]));
}
$errors = ['undelivered' => 63024, 'failed' => 63016];
echo json_encode(['sid' => $match[2] ?? '', 'status' => $mode, 'error_code' => $errors[$mode] ?? null]);
