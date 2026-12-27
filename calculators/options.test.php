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
echo "Passed: $checks shared settings checks\n";
