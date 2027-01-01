<?php
// php calculators/options.test.php: the shared limits and starting design, no database.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}
require __DIR__ . '/options.php';

$checks = 0;
$same = static function ($a, $b) use (&$checks) {
    $checks++;
    if ($a !== $b) {
        throw new RuntimeException(var_export([$a, $b], true));
    }
};
$doors = ['interior' => ['width_min' => 0.3, 'width_max' => 4.0, 'height_min' => 1.5, 'height_max' => 10.0], 'exterior' => ['width_min' => 0.955, 'width_max' => 2.5, 'height_min' => 1.8, 'height_max' => 10.0]];
$studio = static function (array $options, string $kind) use ($doors): array {
    return designStudioLimits(designLimits($options, $kind, $doors), $kind);
};
// Untouched settings leave the studio at its full drawing range.
foreach (['kitchen', 'closet', 'interior-door'] as $kind) {
    $same($studio(designDefaults(), $kind), designDrawn($kind));
}
$same($studio(designDefaults(), 'exterior-door'), ['width' => [96, 250], 'height' => [200, 340]]);

$saved = designDefaults();
$saved['limits']['kitchen']['length'] = [200.5, 500.5];
$saved['limits']['kitchen']['height'] = [330, 400];
$clean = designClean($saved);
$same($clean['limits']['kitchen']['length'], [200.5, 500.5]);
$same($studio($clean, 'kitchen')['length'], [201, 500]);
$same($studio($clean, 'kitchen')['height'], [200, 320]);

// A row saved by the first version keeps the calculator's values.
$first = designClean(['version' => 1,
    'limits' => ['kitchen' => ['calculator' => ['length' => [100, 900]], 'studio' => ['length' => [200, 400]]], 'interior-door' => ['calculator' => null, 'studio' => ['width' => [80, 120]]]],
    'defaults' => ['kitchen' => ['calculator' => ['shape' => 'U', 'depth' => 65], 'studio' => ['shape' => 'L', 'depth' => 60]]]]);
$same($first['limits']['kitchen']['length'], [100, 900]);
$same($first['limits']['kitchen']['height'], [50, 400]);
$same($first['limits']['interior-door'], null);
$same($first['defaults']['kitchen'], ['shape' => 'U', 'depth' => 65]);
$same($first['version'], 3);
// The former ten-door limit was the studio's, not a choice; a limit saved since then stands.
$same(designClean(['version' => 2, 'limits' => ['closet' => ['doors' => [1, 10]]]])['limits']['closet']['doors'], [1, 40]);
$same(designClean(['version' => 2, 'limits' => ['closet' => ['doors' => [1, 8]]]])['limits']['closet']['doors'], [1, 8]);
$same(designClean(['version' => 3, 'limits' => ['closet' => ['doors' => [1, 10]]]])['limits']['closet']['doors'], [1, 10]);

// Damaged values fall back one by one.
$same(designClean(['limits' => ['closet' => ['length' => [900, 100], 'doors' => [1.5, 4]]], 'defaults' => ['closet' => ['shape' => 'X', 'depth' => 47]]]), designDefaults());

// Fitting prices: management's own amount, then the linked saved price, then "part of the main price", else none.
$saved = ['kitchen' => ['appliances' => ['oven' => ['name' => 'فرن', 'price' => 150], 'hood' => ['name' => 'شفاط', 'price' => 0]]]];
$counts = ['oven' => 2, 'hood_1' => 1, 'base_drawer' => 6, 'hob_gas' => 1, 'edge_round' => 3.6, 'soft_close' => 4, 'unknown' => 9, 'fridge' => -1, 'freezer' => 'x', 'bin' => NAN, 'tap_gold' => 1e9];
$states = static function (array $own) use ($counts, $saved): array {
    $rows = designExtraLines('kitchen', $counts, designClean(['extras' => ['kitchen' => $own]]), $saved);
    return array_combine(array_column($rows, 'key'), array_map(static function (array $row): array {
        return [$row['state'], $row['amount'], $row['ar']];
    }, $rows));
};
$rows = $states(['edge_round' => 2.5, 'soft_close' => 20]);
$same(array_keys($rows), ['base_drawer', 'hob_gas', 'oven', 'hood_1', 'tap_gold', 'edge_round', 'soft_close']);
$same($rows['oven'], ['priced', 300.0, 'فرن مدمج (2)']);
$same($rows['hood_1'][0], 'open');
$same($rows['hob_gas'][0], 'open');
$same($rows['base_drawer'], ['included', 0.0, 'درج سفلي (6)']);
$same($rows['edge_round'], ['priced', 9.0, 'حافة دائرية لسطح العمل (3.6 م)']);
$same($rows['soft_close'][1], 20.0);
$same($rows['tap_gold'][2], 'خلاط ذهبي (500)');
$rows = $states(['oven' => 100, 'hood_1' => 0, 'base_drawer' => 4]);
$same([$rows['oven'][1], $rows['hood_1'][0], $rows['base_drawer'][1]], [200.0, 'included', 24.0]);
$same(designExtraLines('closet', 'x', designDefaults(), []), []);
// A fitting management renamed shows its new names, with the count; a half-written or unchanged name does not replace the built-in one.
$renamed = designClean(['extra_names' => ['kitchen' => ['oven' => [' فرن كهربائي ', 'Electric oven'], 'fridge' => ['ثلاجة', ''], 'freezer' => ['فريزر', 'Freezer'], 'garage' => ['x', 'y']], 'garage' => ['oven' => ['a', 'b']]]]);
$same($renamed['extra_names'], ['kitchen' => ['oven' => ['فرن كهربائي', 'Electric oven']], 'closet' => [], 'interior-door' => [], 'exterior-door' => []]);
$same(array_map(static function (array $row): array { return [$row['ar'], $row['en']]; }, designExtraLines('kitchen', ['oven' => 2, 'fridge' => 1], $renamed, $saved)), [['فرن كهربائي (2)', 'Electric oven (2)'], ['ثلاجة', 'Fridge']]);
$same(designExtraName(designDefaults(), 'closet', 'safe'), ['خزنة صغيرة', 'Small safe']);
$same(designClean($renamed), $renamed);
$same(designClean(['extras' => ['kitchen' => ['oven' => -1, 'x' => 4, 'fridge' => 'abc', 'bin' => '7.5'], 'garage' => ['x' => 1]]])['extras'],
    ['kitchen' => ['bin' => 7.5], 'closet' => [], 'interior-door' => [], 'exterior-door' => []]);
$same(designClean(['sample_prices' => ['closet' => ['egger' => '9.5', 'unknown' => 3], 'kitchen' => ['medad' => -1], 'interior_wood' => ['DOOR-SAPELE' => 12, 'DOOR-NOPE' => 4], 'interior_core' => ['CORE-MDF' => 0]]])['sample_prices'],
    ['closet' => ['egger' => 9.5], 'kitchen' => [], 'worktop' => [], 'interior_wood' => ['DOOR-SAPELE' => 12.0], 'exterior_wood' => [], 'interior_core' => ['CORE-MDF' => 0.0]]);
$same(designDefaults()['sample_prices']['closet'], []);
foreach (array_keys(DESIGN_KINDS) as $kind) {
    foreach (designExtras($kind) as $key => $row) {
        // The estimate marks an unpriced line by its key's ending, and the page has a word for each unit.
        $same([preg_match('/^[a-z][a-z0-9_]{1,24}$/D', $key), count($row), in_array($row[3], ['each', 'drawer', 'door', 'leaf', 'pane', 'bay', 'metre', 'once'], true), $row[6] && $row[5]], [1, 7, true, false]);
    }
}
echo "Passed: $checks shared settings checks\n";
