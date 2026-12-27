<?php
// php studio/server/requests18.test.php: input rules only, no database.
declare(strict_types=1);
define('SINDIAN_STUDIO_REQUESTS', true);
require __DIR__ . '/requests18.php';
// The smallest JPEG that getimagesizefromstring() accepts: a header with a frame size.
$jpeg = base64_encode("\xFF\xD8\xFF\xC0\x00\x0B\x08\x00\x01\x00\x01\x01\x01\x11\x00\xFF\xD9");
$good = ['kind' => 'closet', 'title' => 'غرفة <b>النوم</b> 😀', 'size' => '240 × 240', 'summary' => "سطر\nسطر",
    'state' => ['w' => 240, 'h' => 240, 'shape' => 'L', 'custom16' => ['paint' => '#21493e', 'note' => 'ملاحظة <img src=x>'], 'runs' => [[['layout' => 1]], [], []]],
    'views' => [['الداخل', $jpeg]]];
$checks = 0;
$same = static function ($a, $b) use (&$checks) {
    $checks++;
    if ($a !== $b) {
        throw new RuntimeException(var_export([$a, $b], true));
    }
};
$clean = studioRequestInput($good);
$same($clean['title'], 'غرفة bالنوم/b');
$same($clean['summary'], "سطر\nسطر");
$state = json_decode($clean['state'], true);
$same($state['custom16'], ['note' => 'ملاحظة img src=x', 'paint' => '#21493e']);
$same($state['runs'], [[['layout' => 1]], [], []]);
$same($clean['parts'], []);
$same(studioRequestInput($good + ['parts' => [['A1', 'رفوف <b>', '60 × 240', 'بلوط', '4'], ['', 'x', '', '', ''], 'x', ['B1', 'باب']]])['parts'],
    [['A1', 'رفوف b', '60 × 240', 'بلوط', '4'], ['B1', 'باب', '', '', '']]);
$same(count(studioRequestPartRows(array_fill(0, 500, ['A1', 'x', '', '', '']))), 200);
$moved = $good;
$moved['state'] = array_reverse($good['state'], true);
$same(studioRequestInput($moved)['state'], $clean['state']);
$deep = 1;
for ($i = 0; $i < 12; $i++) {
    $deep = ['a' => $deep];
}
$bad = [
    [], null, 'x', ['kind' => 'closet'], array_merge($good, ['kind' => 'sofa']), array_merge($good, ['kind' => ['closet']]),
    array_merge($good, ['views' => []]), array_merge($good, ['views' => [['a', base64_encode('<?php')]]]),
    array_merge($good, ['views' => [['a', base64_encode('GIF89a' . str_repeat('x', 40))]]]), array_merge($good, ['views' => ['x']]),
    array_merge($good, ['state' => ['w' => 1]]), array_merge($good, ['state' => ['w' => '"><img src=x onerror=alert(1)>', 'h' => 2]]),
    array_merge($good, ['state' => ['w' => 1, 'h' => 2, '<b>' => 1]]), array_merge($good, ['state' => ['w' => 1, 'h' => 2, 'd' => $deep]]),
    array_merge($good, ['state' => ['w' => 1, 'h' => 2, 'd' => range(0, 200)]]), array_merge($good, ['state' => ['w' => 1, 'h' => 2, 'shape' => "L\n"]]),
];
foreach ($bad as $input) {
    try {
        studioRequestInput($input);
        $same('accepted', $input);
    } catch (StudioRequestInvalid $error) {
        $checks++;
    }
}
echo "Passed: $checks request checks\n";
