<?php
// php studio/server/request_pdf.test.php: the estimate's input from a saved drawing, no database.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}
define('SINDIAN_STUDIO_REQUESTS', true);
define('SINDIAN_STUDIO_ADMIN', true);
require __DIR__ . '/estimate18.php';
require __DIR__ . '/../../calculators/options.php';
require __DIR__ . '/request_pdf.php';

$checks = 0;
$same = static function ($a, $b) use (&$checks) {
    $checks++;
    if ($a !== $b) {
        throw new RuntimeException(var_export([$a, $b], true));
    }
};
$doors = static function (array $change): array {
    return studioRequestDesign('closet', $change + ['w' => 240, 'w2' => 200, 'w3' => 180, 'h' => 240, 'depth' => 60, 'shape' => 'straight', 'door' => 'regular', 'glass' => 4])['fronts'];
};
$same(studioRequestDesign('kitchen', ['shape' => 0, 'w' => 360, 'b' => 250, 'c' => 240])['lengths'], [360]);
$same(studioRequestDesign('kitchen', ['shape' => 2, 'w' => 360, 'b' => 250, 'c' => 240])['lengths'], [360, 250, 240]);
$same(studioRequestDesign('kitchen', ['w' => '360'])['lengths'], [0]);
foreach ([[120, 1], [121, 2]] as list($w, $leaves)) {
    $same(studioRequestDesign('interior-door', ['w' => $w])['leaves'], $leaves);
}
foreach ([[159, 1], [160, 1.5], [180, 2]] as list($w, $leaves)) {
    $same(studioRequestDesign('exterior-door', ['w' => $w])['leaves'], $leaves);
}
$same($doors([]), [[0, 0, 0, 0, 0]]);
$same($doors(['door' => 'glass']), [[2, 2, 2, 2]]);
$same($doors(['custom16' => ['mirror' => 2]]), [[0, 0, 1, 0, 0]]);
$same($doors(['front18' => [[1, null, 2]]]), [[1, 0, 2, 0, 0]]);
// An L wardrobe loses 60 + 32 + 5 cm to its corner on both runs.
$same($doors(['shape' => 'L']), [[0, 0, 0], [0, 0]]);
// Too short for that corner: the runs give up only the depth and the filler.
$same($doors(['shape' => 'L', 'w2' => 130]), [[0, 0, 0, 0], [0, 0]]);
$same(array_map('count', $doors(['shape' => 'U', 'door' => 'glass', 'glass' => 7])), [2, 2, 3]);
$same(studioRequestDesign('exterior-door', ['w' => 100, 'custom16' => ['thick' => 1]])['thick'], 1);
$same(studioRequestDesign('interior-door', ['w' => 100, 'custom16' => ['thick' => 1], 'extras18' => ['lock' => 1]])['extras'], ['lock' => 1]);
$rates = [
    'design' => designClean(['sample_prices' => ['closet' => ['egger' => 9], 'interior_wood' => ['DOOR-SAPELE' => 50], 'interior_core' => ['CORE-BLOCKBOARD' => 4]]]),
    'cabinet' => ['materials' => ['white' => ['name' => 'أبيض']]],
    'interior_door' => ['materials' => ['oak' => ['name' => 'بلوط']], 'finishes' => [], 'features' => []],
];
$rates['design']['map']['closet']['tone'] = array_fill(0, 20, 'white');
$rates['design']['map']['interior-door']['tone'] = array_fill(0, 20, 'oak');
$rates['design']['map']['interior-door']['finish'] = '';
$rates['design']['map']['interior-door']['look'] = array_fill(0, 9, '');
$same(studioRequestBasis('closet', ['tone' => 0, 'custom16' => ['decor' => ['source' => 'egger', 'code' => 'F120', 'texture' => 'PT']]], $rates)['material'], 'إيجر');
$same(studioRequestBasis('closet', ['tone' => 0], $rates)['material'], 'أبيض');
$doorBasis = studioRequestBasis('interior-door', ['tone' => 0, 'look' => 0, 'custom16' => ['doorWood' => 'DOOR-SAPELE', 'doorCore' => 'CORE-BLOCKBOARD']], $rates);
$same($doorBasis['material'], 'السابيلي');
$same($doorBasis['core'], 'بلوك بورد');
echo "Passed: $checks request PDF checks\n";
