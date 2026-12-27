<?php
// Local stand-in for Twilio, for tests only. Run with:
// php -S 127.0.0.1:PORT signin/fake_twilio.php   (FAKE_TWILIO_DIR holds its state)
// mode.txt picks the reply, service.json the Verify service, senders.json the senders.
$dir = rtrim((string) getenv('FAKE_TWILIO_DIR'), '/');
$read = function ($name) use ($dir) { return json_decode((string) @file_get_contents("$dir/$name.json"), true) ?: []; };
$write = function ($name, $data) use ($dir) { file_put_contents("$dir/$name.json", json_encode($data), LOCK_EX); };
$reply = function ($http, $data) { http_response_code($http); exit(json_encode($data)); };
$mode = trim((string) @file_get_contents("$dir/mode.txt"));
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
header('Content-Type: application/json');
$lock = fopen("$dir/lock", 'c');
flock($lock, LOCK_EX);

// login.json lists the accepted API keys. An account SID passes with any token.
$user = (string) ($_SERVER['PHP_AUTH_USER'] ?? '');
$secret = (string) ($_SERVER['PHP_AUTH_PW'] ?? '');
file_put_contents("$dir/user.txt", $user);
if ($mode === 'badauth' || $secret === '' || (!preg_match('/^AC[0-9a-f]{32}$/', $user) && ($read('login')[$user] ?? null) !== $secret)) {
    $reply(401, ['code' => 20003, 'message' => 'Authenticate', 'status' => 401]);
}
$count = function () use ($dir) { file_put_contents("$dir/count.txt", (int) @file_get_contents("$dir/count.txt") + 1); };
$service = $read('service');

// Today's text message path.
if (preg_match('#^/2010-04-01/Accounts/AC[0-9a-f]{32}/Messages\.json$#', $path) && $post) {
    $count();
    $sid = 'SM' . bin2hex(random_bytes(16));
    $write('sent', ['sid' => $sid] + $_POST);
    $reply(201, ['sid' => $sid, 'status' => 'queued', 'error_code' => null]);
}
if ($mode === 'limited' && strpos($path, '/v2/Services/') !== 0) $reply(401, ['code' => 70051, 'message' => 'Authorization Failed', 'status' => 401]);
if (preg_match('#^/v2/Channels/Senders/(XE[0-9a-f]{32})$#', $path, $match)) {
    $sender = $read('senders')['details'][$match[1]] ?? null;
    $sender ? $reply(200, ['sid' => $match[1]] + $sender) : $reply(404, ['code' => 20404]);
}
if (preg_match('#^/v1/Services/(MG[0-9a-f]{32})/ChannelSenders$#', $path, $match)) {
    $senders = $read('senders');
    if (($senders['sid'] ?? '') !== $match[1]) $reply(404, ['code' => 20404]);
    $reply(200, ['meta' => ['key' => 'senders'], 'senders' => array_map(function ($sender, $sid) { return ['sid' => $sid, 'sender' => $sender, 'sender_type' => 'WhatsApp']; }, $senders['list'], array_keys($senders['list']))]);
}
if ($path === '/v2/Attempts') {
    $check = $read('verification');
    if (($check['sid'] ?? '') !== ($_GET['VerificationSid'] ?? '-')) $reply(200, ['attempts' => []]);
    $errors = ['undelivered' => 63024, 'failed' => 63016];
    $list = [];
    foreach ($check['attempts'] as $i => $attempt) {
        $last = $i === count($check['attempts']) - 1;
        $status = $last ? ($mode === 'smsfallback' ? 'undelivered' : $mode) : 'delivered';
        $list[] = ['sid' => $attempt['attempt_sid'], 'channel' => 'whatsapp', 'date_created' => $attempt['time'], 'channel_data' => ['message_status' => strtoupper($status), 'error_code' => (string) ($errors[$status] ?? '')]];
    }
    if ($mode === 'smsfallback') $list[] = ['sid' => 'VL' . str_repeat('9', 32), 'channel' => 'sms', 'date_created' => '2999-01-01T00:00:00Z', 'channel_data' => ['message_status' => 'delivered']];
    $reply(200, ['attempts' => array_reverse($list)]);
}
if (!preg_match('#^/v2/Services/(VA[0-9a-f]{32})(/\w+)?$#', $path, $match) || $match[1] !== ($service['sid'] ?? '')) $reply(404, ['code' => 20404]);
$part = $match[2] ?? '';
if ($part === '') {
    if ($post) {
        // PHP renames the dot in Whatsapp.MsgServiceSid, so read the raw body.
        parse_str(str_replace('Whatsapp.MsgServiceSid', 'link', (string) file_get_contents('php://input')), $form);
        $service['whatsapp']['msg_service_sid'] = $form['link'] ?? null;
        $service['code_length'] = (int) ($form['CodeLength'] ?? $service['code_length']);
        $write('service', $service);
    }
    $reply(200, $service);
}
$check = $read('verification');
if ($part === '/Verifications') {
    $count();
    if ($mode === 'notlinked') $reply(400, ['code' => 68008, 'message' => 'Verify WhatsApp channel not configured']);
    if ($mode === 'toomany') $reply(429, ['code' => 60203, 'message' => 'Max send attempts reached']);
    $same = ($check['to'] ?? '') === $_POST['To'] && $check['status'] === 'pending' && $check['until'] > time();
    if (!$same) $check = ['sid' => 'VE' . bin2hex(random_bytes(16)), 'to' => $_POST['To'], 'status' => 'pending', 'code' => (string) random_int(100000, 999999), 'until' => time() + 600, 'wrong' => 0, 'attempts' => []];
    $check['attempts'][] = ['attempt_sid' => 'VL' . bin2hex(random_bytes(16)), 'channel' => 'whatsapp', 'time' => gmdate('Y-m-d\TH:i:') . sprintf('%06.3fZ', fmod(microtime(true), 60))];
    $write('verification', $check);
    $write('sent', $_POST);
    if ($mode === 'timeout') sleep(17);
    $reply(201, ['sid' => $check['sid'], 'to' => $check['to'], 'channel' => 'whatsapp', 'status' => 'pending', 'send_code_attempts' => $check['attempts']]);
}
if ($part === '/VerificationCheck') {
    if ($mode === 'down') $reply(503, []);
    if (($check['to'] ?? '') !== $_POST['To'] || $check['status'] !== 'pending' || $check['until'] <= time()) $reply(404, ['code' => 20404]);
    if (hash_equals($check['code'], (string) $_POST['Code'])) $check['status'] = 'approved';
    elseif (++$check['wrong'] > 5) $reply(429, ['code' => 60202]);
    $write('verification', $check);
    $reply(200, ['sid' => $check['sid'], 'to' => $check['to'], 'status' => $check['status'], 'valid' => $check['status'] === 'approved']);
}
$reply(404, ['code' => 20404]);
