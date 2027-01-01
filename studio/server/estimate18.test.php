<?php
// Run: php studio/server/estimate18.test.php
// Every rate here is synthetic. Expected amounts are worked out by hand.
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

define('SINDIAN_STUDIO_ADMIN', true);
require __DIR__ . '/estimate18.php';
require __DIR__ . '/../../calculators/options.php';

$failures = 0;
$checks = 0;

function check(bool $ok, string $label): void
{
    global $failures, $checks;
    $checks++;
    if (!$ok) {
        $failures++;
        fwrite(STDERR, "FAIL: $label\n");
    }
}

/** @param array<string, float> $expected amount for each line key, in order */
function prices(string $label, string $kind, array $design, array $pricing, array $expected): void
{
    try {
        $result = studioEstimate18($kind, $design, $pricing);
    } catch (Throwable $error) {
        check(false, "$label threw " . $error->getMessage());
        return;
    }
    check(array_keys($result) === ['total', 'lines'], "$label result keys");
    check(array_column($result['lines'], 'key') === array_keys($expected), "$label line keys");
    foreach ($result['lines'] as $line) {
        check(array_slice(array_keys($line), 0, 4) === ['key', 'ar', 'en', 'amount'] && array_diff(array_keys($line), ['key', 'ar', 'en', 'amount', 'details', 'detailsEn']) === [] && $line['ar'] !== '' && $line['en'] !== '', "$label line shape");
        check(is_float($line['amount']) && abs($line['amount'] - ($expected[$line['key']] ?? NAN)) < 1e-9, "$label {$line['key']}");
    }
    check(is_float($result['total']) && abs($result['total'] - array_sum($expected)) < 1e-9, "$label total");
}

function rejects(string $label, string $kind, array $design, array $pricing, string $code): void
{
    try {
        studioEstimate18($kind, $design, $pricing);
        check(false, "$label did not throw");
    } catch (StudioEstimateUnavailable $error) {
        check($error->getMessage() === $code, "$label gave " . $error->getMessage());
    } catch (Throwable $error) {
        check(false, "$label threw " . get_class($error));
    }
}

/** Copy of $data with the value at a dotted path replaced, or removed when no value is given. */
function with(array $data, string $path, mixed ...$value): array
{
    $keys = explode('.', $path);
    $last = array_pop($keys);
    $node = &$data;
    foreach ($keys as $key) {
        $node = &$node[$key];
    }
    if ($value === []) {
        unset($node[$last]);
    } else {
        $node[$last] = $value[0];
    }
    return $data;
}

$pricing = [
    'cabinet' => [
        'base_price' => '3',
        'materials' => ['plywood' => ['price' => 7]],
        'finishes' => ['finish_67faaa9a9c4b2' => ['price' => 2]],
        'glass_types' => ['clear' => ['price' => 1000]],
    ],
    'kitchen' => [
        'materials' => ['mdf' => ['price' => 5], 'plywood' => ['price' => '11']],
        'countertops' => [
            'ceramic' => ['price' => 13], 'granite' => ['price' => 17],
            'quartz' => ['price' => 19], 'marble' => ['price' => '23.5'],
        ],
    ],
    'design' => ['sliding' => ['under_2' => 7, 'from_2' => 9]] + designDefaults(),
    'interior_door' => [
        'standard_sizes' => [
            'regular' => ['width' => 1, 'height' => 2.2, 'price' => 6],
            'plain' => ['width' => '0.8', 'height' => '2.2'],
            '90x210' => ['price' => 9],
            'custom' => ['width' => '0', 'height' => '0'],
        ],
        'materials' => ['solid_core' => ['price' => 40], 'hollow_core' => ['price' => 30]],
        'finishes' => ['stain' => ['price' => 10]],
        'features' => ['carved_design' => ['price' => 8], 'feature_69b48336ea3a8' => ['price' => 14]],
    ],
    'exterior_door' => [
        'materials' => [
            'oak' => ['thickness_prices' => ['two_inch' => 90, 'three_inch' => '70']],
            'material_69b484b37419f' => ['price' => 50],
            'material_69ae947b213de' => ['price' => 60, 'thickness_prices' => ['two_inch' => 1]],
            'mahogany' => ['price' => 65],
            '______________' => ['price' => 75],
            'steel_wood' => ['price' => 85],
            'plywood' => ['price' => 95],
        ],
        'designs' => ['plain' => ['price' => 0], 'carved' => ['price' => 21]],
        'thicknesses' => ['two_inch' => ['price' => 4]],
    ],
];
$closet = ['shape' => 'straight', 'lengths' => [200], 'h' => 250, 'depth' => 60, 'door' => 'regular', 'glass' => 4, 'tone' => 0];
$kitchen = ['kind' => 'kitchen', 'shape' => 0, 'lengths' => [400], 'h' => 250, 'depth' => 60, 'tone' => 0, 'stone' => 0, 'island' => 0, 'il' => 200, 'iw' => 100];
$inside = ['kind' => 'interior-door', 'w' => 95, 'h' => 200, 'type' => 0, 'look' => 8, 'tone' => 0, 'leaves' => 1];
$outside = ['kind' => 'exterior-door', 'w' => 100, 'h' => 200, 'type' => 0, 'look' => 8, 'tone' => 0, 'leaves' => 1];

// Closet: front x (material + base) and (front + 2 sides + top) x finish.
prices('closet straight', 'closet', $closet, $pricing, ['material' => 50.0, 'finish' => 18.4]);
$closetL = ['shape' => 'L', 'lengths' => [200, 100]] + $closet;
prices('closet L', 'closet', $closetL, $pricing, ['material' => 75.0, 'finish' => 24.6]);
prices('closet U', 'closet', ['shape' => 'U', 'lengths' => [200, 100, 100]] + $closet, $pricing, ['material' => 100.0, 'finish' => 30.8]);

// Each door is wood (0), mirror (1) or glass (2), and adds its own saved rate.
$pricing['cabinet']['mirror_door_price'] = '40';
$base = ['material' => 50.0, 'finish' => 18.4];
$glass = ['door' => 'glass', 'fronts' => [[2, 2, 2, 2]]] + $closet;
$mixed = ['fronts' => [[0, 1, 2, 1]]] + $closet;
prices('closet all wood', 'closet', ['fronts' => [[0, 0, 0, 0]]] + $closet, $pricing, $base);
prices('closet glass', 'closet', $glass, $pricing, $base + ['glass_doors' => 4000.0]);
prices('closet mixed', 'closet', $mixed, $pricing, $base + ['mirror_doors' => 80.0, 'glass_doors' => 1000.0]);
prices('closet mixed L', 'closet', ['fronts' => [[0, 1], [2]]] + $closetL, $pricing, ['material' => 75.0, 'finish' => 24.6, 'mirror_doors' => 40.0, 'glass_doors' => 1000.0]);
prices('closet frosted, no rate', 'closet', ['tint' => 1] + $mixed, $pricing, $base + ['mirror_doors' => 80.0, 'glass_doors_not_priced' => 0.0]);
foreach ([null, '', 0, '0', 'abc', -5, true, [], INF] as $i => $value) {
    $rates = $pricing;
    $rates['cabinet']['mirror_door_price'] = $value;
    // Another rate must never stand in for a missing one.
    $rates['cabinet']['glass_door_price'] = 99;
    prices("closet no mirror rate #$i", 'closet', $mixed, $rates, $base + ['mirror_doors_not_priced' => 0.0, 'glass_doors' => 1000.0]);
}
$lines = studioEstimate18('closet', $mixed, $pricing);
check(array_column($lines['lines'] ?? $lines, 'details') === ['AF2 AF4', 'AF3'], 'door numbers in cost lines');
foreach ([[], [[]], [[0], [0]], [1 => [0]], [[0, 3]], [['1']], [[true]], [array_fill(0, 21, 0)], [[1 => 0]], 'x'] as $i => $value) {
    rejects("closet bad fronts #$i", 'closet', ['fronts' => $value] + $closet, $pricing, 'invalid_design');
}
rejects('glass closet needs door data', 'closet', ['door' => 'glass'] + $closet, $pricing, 'invalid_design');
rejects('glass count differs from doors', 'closet', ['glass' => 5] + $glass, $pricing, 'invalid_design');
foreach ([3, -1, '0', 1.0] as $i => $value) {
    rejects("closet bad tint #$i", 'closet', ['tint' => $value] + $mixed, $pricing, 'invalid_design');
}

// Kitchen: run x height x 2 x wood, run x depth x stone, island area x 2 x wood.
prices('kitchen straight', 'kitchen', $kitchen, $pricing, ['cabinets' => 220.0, 'countertop' => 31.2]);
prices('kitchen L', 'kitchen', ['shape' => 1, 'lengths' => [400, 200]] + $kitchen, $pricing, ['cabinets' => 330.0, 'countertop' => 46.8]);
prices('kitchen U', 'kitchen', ['shape' => 2, 'lengths' => [400, 200, 200]] + $kitchen, $pricing, ['cabinets' => 440.0, 'countertop' => 62.4]);
prices('kitchen island', 'kitchen', ['island' => 1] + $kitchen, $pricing, ['cabinets' => 220.0, 'countertop' => 31.2, 'island' => 44.0]);
foreach ([2 => 220.0, 3 => 100.0, 4 => 100.0, 5 => 100.0, 6 => 220.0, 30 => 220.0] as $tone => $cabinets) {
    prices("kitchen tone $tone", 'kitchen', ['tone' => $tone] + $kitchen, $pricing, ['cabinets' => $cabinets, 'countertop' => 31.2]);
}
foreach ([13, 17, 17, 19, 19, 23.5, 23.5, 13, 13] as $stone => $rate) {
    prices("kitchen stone $stone", 'kitchen', ['stone' => $stone] + $kitchen, $pricing, ['cabinets' => 220.0, 'countertop' => 2.4 * $rate]);
}

// Interior doors.
prices('interior custom size', 'interior-door', $inside, $pricing, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0]);
prices('interior priced custom size', 'interior-door', $inside, with($pricing, 'interior_door.standard_sizes.custom.price', 12), ['size' => 12.0, 'material' => 76.0, 'finish' => 19.0]);
prices('interior standard size', 'interior-door', ['w' => 100, 'h' => 220] + $inside, $pricing, ['size' => 6.0, 'material' => 88.0, 'finish' => 22.0]);
prices('interior standard size, no price', 'interior-door', ['w' => 80, 'h' => 220] + $inside, $pricing, ['size' => 0.0, 'material' => 70.4, 'finish' => 17.6]);
prices('interior size from its key', 'interior-door', ['w' => 90, 'h' => 210] + $inside, $pricing, ['size' => 9.0, 'material' => 75.6, 'finish' => 18.9]);
prices('interior hollow core', 'interior-door', ['tone' => 4] + $inside, $pricing, ['size' => 0.0, 'material' => 57.0, 'finish' => 19.0]);
prices('interior carved', 'interior-door', ['look' => 0] + $inside, $pricing, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0, 'carving' => 8.0]);
prices('interior sliding', 'interior-door', ['type' => 1] + $inside, $pricing, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0, 'sliding_surcharge' => 7.0]);
prices('interior two leaves', 'interior-door', ['w' => 150, 'leaves' => 2] + $inside, $pricing, ['size' => 0.0, 'material' => 120.0, 'finish' => 30.0]);
check(studioEstimate18SlidingSurcharge($pricing, 1.99) === 7.0, 'surcharge under 2 m');
rejects('no sliding surcharge', 'interior-door', ['type' => 1] + $inside, with($pricing, 'design.sliding'), 'missing_rate:interior_door.sliding_surcharge');
check(studioEstimate18SlidingSurcharge($pricing, 2.0) === 9.0, 'surcharge from 2 m');

// Exterior doors: tones 0 to 8, then a custom tone.
foreach ([70, 50, 60, 65, 75, 85, 75, 95, 70, 70] as $tone => $rate) {
    prices("exterior tone $tone", 'exterior-door', ['tone' => $tone] + $outside, $pricing, ['material' => 2.0 * $rate, 'design' => 0.0, 'thickness' => 4.0]);
}
prices('exterior carved', 'exterior-door', ['look' => 4] + $outside, $pricing, ['material' => 140.0, 'design' => 21.0, 'thickness' => 4.0]);
prices('exterior leaf and a half', 'exterior-door', ['w' => 160, 'leaves' => 1.5] + $outside, $pricing, ['material' => 224.0, 'design' => 0.0, 'thickness' => 4.0]);
prices('exterior two leaves', 'exterior-door', ['w' => 200, 'leaves' => 2] + $outside, $pricing, ['material' => 280.0, 'design' => 0.0, 'thickness' => 4.0]);

// Links saved by management replace the usual ones. A wardrobe saves its position in the list: 4 is finish 2, 3 is finish 4.
$linked = $pricing;
$linked['cabinet']['materials']['mdf'] = ['price' => 1];
$linked['design']['map']['closet']['tone'][4] = 'mdf';
prices('closet linked finish', 'closet', ['tone' => 3] + $closet, $linked, ['material' => 20.0, 'finish' => 18.4]);
prices('closet other finish', 'closet', ['tone' => 4] + $closet, $linked, ['material' => 50.0, 'finish' => 18.4]);
$linked['design']['map']['kitchen']['tone'][0] = 'mdf';
$linked['design']['map']['kitchen']['stone'][0] = 'marble';
prices('kitchen linked', 'kitchen', $kitchen, $linked, ['cabinets' => 100.0, 'countertop' => 56.4]);
$linked['design']['map']['interior-door']['look'][8] = 'carved_design';
prices('interior linked', 'interior-door', $inside, $linked, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0, 'carving' => 8.0]);
$linked['design']['map']['exterior-door']['tone'][0] = 'mahogany';
prices('exterior linked', 'exterior-door', $outside, $linked, ['material' => 130.0, 'design' => 0.0, 'thickness' => 4.0]);

// Each rate a design needs must be saved and valid.
$sliding = ['type' => 1, 'look' => 0] + $inside;
$needed = [
    ['closet', $closet, 'cabinet.base_price', 'cabinet.base_price'],
    ['closet', $closet, 'cabinet.materials.plywood.price', 'cabinet.materials'],
    ['closet', $closet, 'cabinet.finishes.finish_67faaa9a9c4b2.price', 'cabinet.finishes'],
    ['kitchen', $kitchen, 'kitchen.materials.plywood.price', 'kitchen.materials'],
    ['kitchen', ['tone' => 3] + $kitchen, 'kitchen.materials.mdf.price', 'kitchen.materials'],
    ['kitchen', $kitchen, 'kitchen.countertops.ceramic.price', 'kitchen.countertops'],
    ['interior-door', $inside, 'interior_door.materials.solid_core.price', 'interior_door.materials'],
    ['interior-door', $inside, 'interior_door.finishes.stain.price', 'interior_door.finishes'],
    ['interior-door', $sliding, 'interior_door.features.carved_design.price', 'interior_door.features'],
    ['exterior-door', ['tone' => 1] + $outside, 'exterior_door.materials.material_69b484b37419f.price', 'exterior_door.materials'],
    ['exterior-door', $outside, 'exterior_door.materials.oak.thickness_prices', 'exterior_door.materials'],
    ['exterior-door', $outside, 'exterior_door.designs.plain.price', 'exterior_door.designs'],
    ['exterior-door', $outside, 'exterior_door.thicknesses.two_inch.price', 'exterior_door.thicknesses'],
];
$malformed = ['null' => null, 'empty' => '', 'text' => 'abc', 'comma' => '1,200', 'negative' => -1, 'bool' => true, 'array' => [], 'NAN' => NAN, 'INF' => INF, 'overflow' => '1e999'];
foreach ($needed as [$kind, $design, $path, $code]) {
    rejects("$path missing", $kind, $design, with($pricing, $path), "missing_rate:$code");
    foreach ($malformed as $name => $value) {
        rejects("$path $name", $kind, $design, with($pricing, $path, $value), "missing_rate:$code");
    }
}
rejects('bad thickness price', 'exterior-door', $outside, with($pricing, 'exterior_door.materials.oak.thickness_prices.two_inch', ''), 'missing_rate:exterior_door.materials');
rejects('bad size price', 'interior-door', $inside, with($pricing, 'interior_door.standard_sizes.custom.price', ''), 'missing_rate:interior_door.standard_sizes');
rejects('no custom size', 'interior-door', $inside, with($pricing, 'interior_door.standard_sizes.custom'), 'missing_rate:interior_door.standard_sizes');
rejects('no sizes', 'interior-door', $inside, with($pricing, 'interior_door.standard_sizes'), 'missing_rate:interior_door.standard_sizes');
rejects('no settings', 'closet', $closet, ['design' => designDefaults()], 'missing_rate:cabinet.materials');
rejects('section is text', 'closet', $closet, ['cabinet' => 'x', 'design' => designDefaults()], 'missing_rate:cabinet.materials');
rejects('total overflows', 'closet', $closet, with(with($pricing, 'cabinet.materials.plywood.price', 1e308), 'cabinet.base_price', 1e308), 'invalid_total');

// Invalid designs.
rejects('unknown kind', 'stairs', $closet, $pricing, 'invalid_design');
rejects('kind mismatch', 'interior-door', ['kind' => 'exterior-door'] + $inside, $pricing, 'invalid_design');
$bad = [
    'closet' => [$closet, [
        ['shape', 'I'], ['shape', 0], ['lengths', []], ['lengths', [200, 100]], ['lengths', '200'], ['lengths', [1 => 200]],
        ['lengths', ['200']], ['lengths', [200.5]], ['lengths', [99]], ['lengths', [451]], ['lengths', [NAN]], ['lengths', [[200]]],
        ['h', 149], ['h', 341], ['h', '250'], ['h', INF], ['depth', 39], ['depth', 62], ['depth', 70], ['depth', null], ['door', 'mirror'], ['door', null],
    ]],
    'kitchen' => [$kitchen, [
        ['shape', 3], ['shape', -1], ['shape', 'L'], ['shape', 1], ['lengths', [179]], ['lengths', [651]], ['h', 199], ['h', 321],
        ['depth', 61], ['tone', -1], ['tone', 31], ['tone', '0'], ['stone', 9], ['stone', null], ['island', 2], ['island', true],
    ]],
    'interior-door' => [$inside, [
        ['w', 69], ['w', 181], ['w', 95.5], ['h', 199], ['h', 341], ['type', 2], ['type', 'sliding'], ['look', 9], ['look', -1],
        ['tone', 21], ['leaves', 2], ['leaves', 0], ['leaves', 1.5], ['leaves', null],
    ]],
    'exterior-door' => [$outside, [
        ['w', 89], ['w', 301], ['h', 199], ['h', 341], ['type', 1], ['look', 9], ['tone', 21],
        ['leaves', 1.5], ['leaves', 2], ['leaves', 3], ['leaves', '1'],
    ]],
];
foreach ($bad as $kind => [$design, $changes]) {
    foreach ($changes as $i => [$field, $value]) {
        rejects("$kind bad $field #$i", $kind, [$field => $value] + $design, $pricing, 'invalid_design');
        rejects("$kind no $field", $kind, with($design, $field), $pricing, 'invalid_design');
    }
}
rejects('second closet run too short', 'closet', ['lengths' => [200, 99]] + $closetL, $pricing, 'invalid_design');
rejects('second kitchen run too short', 'kitchen', ['shape' => 1, 'lengths' => [400, 139]] + $kitchen, $pricing, 'invalid_design');
foreach ([0, 11, '4', null] as $i => $doors) {
    rejects("glass count #$i", 'closet', ['door' => 'glass', 'glass' => $doors] + $closet, $pricing, 'invalid_design');
}
rejects('fewer glass doors than runs', 'closet', ['door' => 'glass', 'glass' => 1] + $closetL, $pricing, 'invalid_design');
foreach ([['il', 89], ['il', 301], ['iw', 59], ['iw', 141], ['il', null], ['iw', '100']] as $i => [$field, $value]) {
    rejects("island $field #$i", 'kitchen', [$field => $value, 'island' => 1] + $kitchen, $pricing, 'invalid_design');
}

// Fittings: priced ones add to the total, unpriced ones are listed, the rest share one line.
$fitted = $pricing;
$fitted['design']['extras']['kitchen'] = ['edge_round' => 2.5, 'handle_bar' => 0];
$fitted['kitchen']['appliances'] = ['oven' => ['price' => '150'], 'hood' => ['price' => 0]];
$plain = studioEstimate18('kitchen', $kitchen, $pricing);
$result = studioEstimate18('kitchen', ['extras' => ['edge_round' => 4, 'oven' => 2, 'hood_1' => 1, 'base_drawer' => 3, 'handle_bar' => 3, 'other' => 5]] + $kitchen, $fitted);
$extra = array_slice($result['lines'], count($plain['lines']));
check(array_column($extra, 'amount', 'key') === ['fit_oven' => 300.0, 'fit_hood_1_not_priced' => 0.0, 'fit_edge_round' => 10.0, 'fittings_included' => 0.0], 'fitting lines');
check(end($extra)['details'] === 'درج سفلي (3)، مقبض قضيب (3)' && end($extra)['detailsEn'] === 'Base drawer (3), Bar handle (3)', 'included names');
check(abs($result['total'] - $plain['total'] - 310.0) < 1e-9, 'fitting total');
check(studioEstimate18('kitchen', ['extras' => 'x'] + $kitchen, $pricing) == $plain, 'damaged fittings');
check(studioEstimate18('closet', ['extras' => ['mirror_door' => 2]] + $closet, $pricing) == studioEstimate18('closet', $closet, $pricing), 'mirrors stay on the door line');
$thin = studioEstimate18('exterior-door', $outside, $pricing);
$deep = $pricing;
$deep['exterior_door']['thicknesses']['three_inch'] = ['price' => 77];
check(array_column(studioEstimate18('exterior-door', ['thick' => 1] + $outside, $deep)['lines'], 'amount', 'key')['thickness'] === 77.0, 'three inch door');
check(studioEstimate18('exterior-door', ['thick' => 0] + $outside, $deep) == $thin, 'two inch door');

// Sample prices: blank fields keep the old totals. A saved amount is used only for a known sample.
$blank = $pricing;
$blank['design'] = designDefaults();
prices('blank sample prices closet', 'closet', ['custom16' => ['decor' => ['source' => 'egger', 'code' => 'F120', 'texture' => 'PT']]] + $closet, $blank, ['material' => 50.0, 'finish' => 18.4]);
prices('blank sample prices kitchen', 'kitchen', ['custom16' => ['decor' => ['source' => 'egger', 'code' => 'F120', 'texture' => 'PT']]] + $kitchen, $blank, ['cabinets' => 220.0, 'countertop' => 31.2]);
prices('blank sample prices interior', 'interior-door', ['custom16' => ['doorWood' => 'DOOR-SAPELE']] + $inside, $blank, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0]);
prices('old closet without decor', 'closet', $closet, $blank, ['material' => 50.0, 'finish' => 18.4]);

$egger = $pricing;
$egger['design'] = designClean(['sample_prices' => ['closet' => ['egger' => 9]]]);
prices('closet egger sample', 'closet', ['custom16' => ['decor' => ['source' => 'egger', 'code' => 'F120', 'texture' => 'PT']]] + $closet, $egger, ['material' => 60.0, 'finish' => 18.4]);
prices('closet unknown egger code', 'closet', ['custom16' => ['decor' => ['source' => 'egger', 'code' => 'NO-SUCH', 'texture' => 'PT']]] + $closet, $egger, ['material' => 50.0, 'finish' => 18.4]);
prices('closet other source keeps tone', 'closet', ['custom16' => ['decor' => ['source' => 'medad', 'code' => '1014', 'texture' => '']]] + $closet, $egger, ['material' => 50.0, 'finish' => 18.4]);

$sapele = $pricing;
$sapele['design'] = designClean(['sample_prices' => ['interior_wood' => ['DOOR-SAPELE' => 50]]]);
prices('interior sapele sample', 'interior-door', ['custom16' => ['doorWood' => 'DOOR-SAPELE']] + $inside, $sapele, ['size' => 0.0, 'material' => 95.0, 'finish' => 19.0]);
$blankSapele = $pricing;
$blankSapele['design'] = designClean(['sample_prices' => ['interior_wood' => ['DOOR-BEECH' => 50]]]);
prices('interior blank sapele', 'interior-door', ['custom16' => ['doorWood' => 'DOOR-SAPELE']] + $inside, $blankSapele, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0]);
prices('interior unknown wood', 'interior-door', ['custom16' => ['doorWood' => 'DOOR-UNKNOWN']] + $inside, $sapele, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0]);

$core = $pricing;
$core['design'] = designClean(['sample_prices' => ['interior_core' => ['CORE-BLOCKBOARD' => 4]]]);
prices('interior core adds area', 'interior-door', ['custom16' => ['doorCore' => 'CORE-BLOCKBOARD']] + $inside, $core, ['size' => 0.0, 'material' => 76.0, 'finish' => 19.0, 'core' => 7.6]);

$kitchenSample = $pricing;
$kitchenSample['design'] = designClean(['sample_prices' => ['kitchen' => ['egger' => 8], 'worktop' => ['edc26' => 20]]]);
prices('kitchen base egger only', 'kitchen', ['custom16' => ['decor' => ['source' => 'egger', 'code' => 'F120', 'texture' => 'PT']]] + $kitchen, $kitchenSample, ['cabinets' => 190.0, 'countertop' => 31.2]);
prices('kitchen worktop source', 'kitchen', ['custom16' => ['worktopDecor' => ['source' => 'edc26', 'code' => 'F021', 'texture' => 'ST75']]] + $kitchen, $kitchenSample, ['cabinets' => 220.0, 'countertop' => 48.0]);
prices('kitchen island follows base', 'kitchen', ['island' => 1, 'custom16' => ['decor' => ['source' => 'egger', 'code' => 'F120', 'texture' => 'PT']]] + $kitchen, $kitchenSample, ['cabinets' => 190.0, 'countertop' => 31.2, 'island' => 32.0]);

$outsideSample = $pricing;
$outsideSample['design'] = designClean(['sample_prices' => ['exterior_wood' => ['DOOR-SAPELE' => 80]]]);
prices('exterior sapele sample', 'exterior-door', ['custom16' => ['doorWood' => 'DOOR-SAPELE']] + $outside, $outsideSample, ['material' => 160.0, 'design' => 0.0, 'thickness' => 4.0]);
prices('exterior blank sapele', 'exterior-door', ['custom16' => ['doorWood' => 'DOOR-SAPELE']] + $outside, $blank, ['material' => 140.0, 'design' => 0.0, 'thickness' => 4.0]);

// Without the admin constant the file prints nothing and stops.
$file = var_export(__DIR__ . '/estimate18.php', true);
foreach (['', "define('SINDIAN_STUDIO_ADMIN', 1);"] as $define) {
    $output = [];
    exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg("$define require $file; echo 'reached';") . ' 2>&1', $output);
    check($output === [], 'direct access guard');
}

echo $failures === 0 ? "ok: $checks checks\n" : "$failures of $checks checks failed\n";
exit($failures === 0 ? 0 : 1);
