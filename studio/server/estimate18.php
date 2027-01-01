<?php
declare(strict_types=1);

if (!defined('SINDIAN_STUDIO_ADMIN') || SINDIAN_STUDIO_ADMIN !== true) {
    http_response_code(403);
    exit;
}

/**
 * Prices a studio design (window.ksCloset / window.ksOther) with the formulas of
 * woodwork/includes/calculator_pricing.php and the finish links that management
 * saves in design_settings.php. The calculators use the same links at handoff.
 *
 * $pricing must be the saved settings, not getPricingSettings(), because that
 * function fills unsaved rates with built-in defaults. Amounts are unrounded.
 * The calculator pages round what they display to a whole rial.
 */
final class StudioEstimateUnavailable extends RuntimeException
{
}

/** @return array{total: float, lines: list<array{key: string, ar: string, en: string, amount: float}>} */
function studioEstimate18(string $kind, array $design, array $pricing): array
{
    if (array_key_exists('kind', $design) && $design['kind'] !== $kind) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    switch ($kind) {
        case 'closet':
            $lines = studioEstimate18Closet($design, $pricing);
            break;
        case 'kitchen':
            $lines = studioEstimate18Kitchen($design, $pricing);
            break;
        case 'interior-door':
            $lines = studioEstimate18InteriorDoor($design, $pricing);
            break;
        case 'exterior-door':
            $lines = studioEstimate18ExteriorDoor($design, $pricing);
            break;
        default:
            throw new StudioEstimateUnavailable('invalid_design');
    }
    $lines = array_merge($lines, studioEstimate18Fittings($kind, $design['extras'] ?? null, $pricing));
    $total = (float) array_sum(array_column($lines, 'amount'));
    if (!is_finite($total)) {
        throw new StudioEstimateUnavailable('invalid_total');
    }
    return ['total' => $total, 'lines' => $lines];
}

/**
 * One line for each counted fitting with a saved amount and one for each without,
 * then the names of everything the main rates already pay for.
 */
function studioEstimate18Fittings(string $kind, $counts, array $pricing): array
{
    if (!is_array($counts)) {
        return [];
    }
    // The door lines already list mirrors, with their codes.
    unset($counts['mirror_door']);
    $lines = [];
    $included = [];
    foreach (designExtraLines($kind, $counts, studioEstimate18Options($pricing), $pricing) as $row) {
        if ($row['state'] === 'included') {
            $included[] = $row;
            continue;
        }
        $lines[] = studioEstimate18Line('fit_' . $row['key'] . ($row['state'] === 'open' ? '_not_priced' : ''), $row['ar'], $row['en'], $row['amount']);
    }
    if ($included) {
        list($ar, $en) = designExtraNames($included);
        $lines[] = studioEstimate18Line('fittings_included', 'ضمن السعر الأساسي', 'Part of the main price', 0.0) + ['details' => $ar, 'detailsEn' => $en];
    }
    return $lines;
}

function studioEstimate18Closet(array $design, array $pricing): array
{
    $runs = ['straight' => 1, 'L' => 2, 'U' => 3];
    $shape = $design['shape'] ?? null;
    if (!is_string($shape) || !isset($runs[$shape])) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    $options = studioEstimate18Options($pricing);
    // Lengths are gross wall lengths. The handoff sends these, not the corner's net lengths.
    $run = studioEstimate18Run($design, array_fill(0, $runs[$shape], [100, 450]));
    $height = studioEstimate18Int($design, 'h', 150, 340) / 100;
    $depth = studioEstimate18Depth($design);
    $door = $design['door'] ?? null;
    if ($door !== 'regular' && $door !== 'glass') {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    if ($door === 'glass') {
        studioEstimate18Int($design, 'glass', $runs[$shape], 60);
    }
    $doors = studioEstimate18Fronts($design, $runs[$shape]);

    // The studio saves the position in its own list, not the finish number.
    $tone = isset($design['tone']) ? studioEstimate18Int($design, 'tone', 0, 30) : 0;
    $wood = designClosetOrder()[$tone] ?? 99;
    $wood = studioEstimate18Rate($pricing, 'cabinet', 'materials', designMapped($options, 'closet', 'tone', $wood));
    $sample = studioEstimate18DecorPrice($design, 'decor', 'closet', $options);
    if ($sample !== null) {
        $wood = $sample;
    }
    $finish = studioEstimate18Rate($pricing, 'cabinet', 'finishes', $options['map']['closet']['finish']);
    $base = studioEstimate18Number($pricing['cabinet']['base_price'] ?? null, 'cabinet.base_price');

    $front = $run * $height;
    $lines = [
        studioEstimate18Line('material', 'تكلفة الخشب', 'Material', $front * ($wood + $base)),
        studioEstimate18Line('finish', 'تكلفة الطلاء', 'Finish', ($front + $depth * $height * 2 + $run * $depth) * $finish),
    ];
    return array_merge($lines, studioEstimate18DoorLines($doors, $design['tint'] ?? 0, $pricing));
}

/**
 * Door fronts per run, from the left: 0 wood, 1 mirror, 2 glass. The part codes
 * match the drawings.
 *
 * @return array{1: list<string>, 2: list<string>}
 */
function studioEstimate18Fronts(array $design, int $runs): array
{
    $fronts = $design['fronts'] ?? null;
    if ($fronts === null && $design['door'] === 'regular') {
        return [1 => [], 2 => []];
    }
    if (!is_array($fronts) || array_keys($fronts) !== range(0, $runs - 1)) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    $codes = [1 => [], 2 => []];
    $total = 0;
    foreach ($fronts as $i => $run) {
        // Ten units a run, with two doors in each at most.
        if (!is_array($run) || !$run || count($run) > 20 || array_keys($run) !== range(0, count($run) - 1)) {
            throw new StudioEstimateUnavailable('invalid_design');
        }
        foreach ($run as $j => $front) {
            if (!in_array($front, [0, 1, 2], true)) {
                throw new StudioEstimateUnavailable('invalid_design');
            }
            if ($front) {
                $codes[$front][] = 'ABC'[$i] . 'F' . ($j + 1);
            }
            $total++;
        }
    }
    if ($design['door'] === 'glass' && $total !== $design['glass']) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    return $codes;
}

/**
 * Mirror and glass doors add their saved rate per door, as the calculator does
 * for glass. A door without a saved rate stays unpriced instead of costing zero.
 */
function studioEstimate18DoorLines(array $doors, $tint, array $pricing): array
{
    $cabinet = $pricing['cabinet'] ?? [];
    $glass = [[0, 'زجاج شفاف', 'Clear glass'], [1, 'زجاج مصنفر', 'Frosted glass'], [2, 'زجاج ملون (برونزي)', 'Tinted glass (bronze)']];
    if (!is_int($tint) || !isset($glass[$tint])) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    list(, $ar, $en) = $glass[$tint];
    $type = studioEstimate18Options($pricing)['map']['closet']['tint'][$tint];
    $lines = [];
    foreach ([['mirror', $doors[1], 'مرآة', 'Mirror', $cabinet['mirror_door_price'] ?? null],
        ['glass', $doors[2], $ar, $en, $cabinet['glass_types'][$type]['price'] ?? null]] as list($key, $codes, $nameAr, $nameEn, $rate)) {
        if (!$codes) {
            continue;
        }
        $known = is_numeric($rate) && is_finite((float) $rate) && (float) $rate > 0;
        $count = count($codes);
        $lines[] = studioEstimate18Line(
            $key . ($known ? '_doors' : '_doors_not_priced'),
            "أبواب $nameAr ($count)",
            "$nameEn doors ($count)",
            $known ? $count * (float) $rate : 0.0
        ) + ['details' => implode(' ', $codes)];
    }
    return $lines;
}

function studioEstimate18Kitchen(array $design, array $pricing): array
{
    $shape = studioEstimate18Int($design, 'shape', 0, 2);
    $run = studioEstimate18Run($design, array_slice([[180, 650], [140, 500], [140, 500]], 0, $shape + 1));
    $height = studioEstimate18Int($design, 'h', 200, 320) / 100;
    $depth = studioEstimate18Depth($design);
    // 19 catalogue woods plus up to 12 custom tones.
    $tone = studioEstimate18Int($design, 'tone', 0, 30);
    $stone = studioEstimate18Int($design, 'stone', 0, 8);
    $island = studioEstimate18Int($design, 'island', 0, 1);

    $options = studioEstimate18Options($pricing);
    $wood = studioEstimate18Rate($pricing, 'kitchen', 'materials', designMapped($options, 'kitchen', 'tone', $tone));
    $baseDecor = studioEstimate18DecorPrice($design, 'decor', 'kitchen', $options);
    $upperDecor = studioEstimate18DecorPrice($design, 'upperDecor', 'kitchen', $options);
    $baseWood = $baseDecor ?? $wood;
    $upperWood = $upperDecor ?? $wood;
    $top = studioEstimate18Rate($pricing, 'kitchen', 'countertops', $options['map']['kitchen']['stone'][$stone]);
    $worktop = studioEstimate18DecorPrice($design, 'worktopDecor', 'worktop', $options);
    if ($worktop !== null) {
        $top = $worktop;
    }

    $cabinets = ($baseDecor === null && $upperDecor === null)
        ? $run * $height * 2 * $wood
        : $run * $height * ($baseWood + $upperWood);
    $lines = [
        studioEstimate18Line('cabinets', 'تكلفة الخزائن', 'Cabinets', $cabinets),
        studioEstimate18Line('countertop', 'تكلفة سطح العمل', 'Countertop', $run * $depth * $top),
    ];
    if ($island === 1) {
        $area = (studioEstimate18Int($design, 'il', 90, 300) / 100) * (studioEstimate18Int($design, 'iw', 60, 140) / 100);
        $islandWood = $baseDecor ?? $wood;
        $lines[] = studioEstimate18Line('island', 'تكلفة الجزيرة', 'Island', $area * $islandWood * 2);
    }
    return $lines;
}

function studioEstimate18InteriorDoor(array $design, array $pricing): array
{
    $w = studioEstimate18Int($design, 'w', 70, 180);
    $h = studioEstimate18Int($design, 'h', 200, 340);
    // 9 catalogue woods plus up to 12 custom tones.
    $tone = studioEstimate18Int($design, 'tone', 0, 20);
    $look = studioEstimate18Int($design, 'look', 0, 8);
    $sliding = studioEstimate18Int($design, 'type', 0, 1) === 1;
    // Leaves never change the price, but reject counts the calculator does not offer.
    $most = $sliding ? 2 : ($w > 120 ? max(2, (int) ceil($w / 90)) : 1);
    studioEstimate18Int($design, 'leaves', !$sliding && $w > 120 ? 2 : 1, $most);

    $area = ($w / 100) * ($h / 100);
    $options = studioEstimate18Options($pricing);
    $wood = studioEstimate18Rate($pricing, 'interior_door', 'materials', designMapped($options, 'interior-door', 'tone', $tone));
    $sample = studioEstimate18DoorPrice($design, 'doorWood', 'interior_wood', $options);
    if ($sample !== null) {
        $wood = $sample;
    }
    $finish = studioEstimate18Rate($pricing, 'interior_door', 'finishes', $options['map']['interior-door']['finish']);
    $lines = [
        studioEstimate18Line('size', 'تكلفة المقاس', 'Size', studioEstimate18SizePrice($pricing, $w, $h)),
        studioEstimate18Line('material', 'تكلفة الخشب', 'Material', $area * $wood),
        studioEstimate18Line('finish', 'تكلفة الطلاء', 'Finish', $area * $finish),
    ];
    $core = studioEstimate18DoorPrice($design, 'doorCore', 'interior_core', $options);
    if ($core !== null) {
        $lines[] = studioEstimate18Line('core', 'تكلفة الحشوة', 'Core', $area * $core);
    }
    $feature = $options['map']['interior-door']['look'][$look];
    if ($feature !== '') {
        $carved = studioEstimate18Rate($pricing, 'interior_door', 'features', $feature);
        $lines[] = studioEstimate18Line('carving', 'النقش', 'Carved design', $carved);
    }
    if ($sliding) {
        // Sliding is charged once, through the calculator's own surcharge. The handoff leaves the sliding feature off.
        $lines[] = studioEstimate18Line('sliding_surcharge', 'إضافة باب سحّاب', 'Sliding door surcharge', studioEstimate18SlidingSurcharge($pricing, $w / 100));
    }
    return $lines;
}

function studioEstimate18ExteriorDoor(array $design, array $pricing): array
{
    $w = studioEstimate18Int($design, 'w', 90, 300);
    $h = studioEstimate18Int($design, 'h', 200, 340);
    $tone = studioEstimate18Int($design, 'tone', 0, 20);
    $look = studioEstimate18Int($design, 'look', 0, 8);
    // The calculator has no sliding entrance door.
    studioEstimate18Int($design, 'type', 0, 0);
    $leaves = $design['leaves'] ?? null;
    $allowed = $leaves === 1
        || ($leaves === 1.5 && $w >= 160 && $w <= 180)
        || ($leaves === 2 && $w >= 180);
    if (!$allowed) {
        throw new StudioEstimateUnavailable('invalid_design');
    }

    $options = studioEstimate18Options($pricing);
    $wood = studioEstimate18ExteriorWood($pricing, designMapped($options, 'exterior-door', 'tone', $tone));
    $sample = studioEstimate18DoorPrice($design, 'doorWood', 'exterior_wood', $options);
    if ($sample !== null) {
        $wood = $sample;
    }
    $carving = studioEstimate18Rate($pricing, 'exterior_door', 'designs', $options['map']['exterior-door']['look'][$look]);
    $thickness = studioEstimate18Rate($pricing, 'exterior_door', 'thicknesses', $options['map']['exterior-door'][($design['thick'] ?? 0) === 1 ? 'thick3' : 'thickness']);

    return [
        studioEstimate18Line('material', 'تكلفة المادة', 'Material', ($w / 100) * ($h / 100) * $wood),
        studioEstimate18Line('design', 'تكلفة التصميم', 'Design', $carving),
        studioEstimate18Line('thickness', 'تكلفة السماكة', 'Thickness', $thickness),
    ];
}

/**
 * As in the calculator: a material's own price wins, otherwise the lowest of its
 * thickness_prices applies whatever thickness is selected.
 */
function studioEstimate18ExteriorWood(array $pricing, string $key): float
{
    $path = 'exterior_door.materials';
    $item = $pricing['exterior_door']['materials'][$key] ?? null;
    if (is_array($item) && array_key_exists('price', $item)) {
        return studioEstimate18Number($item['price'], $path);
    }
    $prices = is_array($item) ? ($item['thickness_prices'] ?? null) : null;
    if (!is_array($prices) || $prices === []) {
        throw new StudioEstimateUnavailable('missing_rate:' . $path);
    }
    return min(array_map(static function ($price) use ($path): float {
        return studioEstimate18Number($price, $path);
    }, $prices));
}

/**
 * As in the calculator: the first standard size with exactly these dimensions,
 * otherwise "custom". A size may be saved without a price, which the calculator
 * defines as no surcharge. A price that is present must be valid.
 */
function studioEstimate18SizePrice(array $pricing, int $w, int $h): float
{
    $path = 'interior_door.standard_sizes';
    $sizes = $pricing['interior_door']['standard_sizes'] ?? null;
    if (!is_array($sizes)) {
        throw new StudioEstimateUnavailable('missing_rate:' . $path);
    }
    $match = $sizes['custom'] ?? null;
    foreach ($sizes as $key => $size) {
        if (!is_array($size)) {
            throw new StudioEstimateUnavailable('missing_rate:' . $path);
        }
        $width = is_numeric($size['width'] ?? null) ? (float) $size['width'] : 0.0;
        $height = is_numeric($size['height'] ?? null) ? (float) $size['height'] : 0.0;
        if (($width <= 0 || $height <= 0) && preg_match('/(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/u', (string) $key, $parts)) {
            $width = (float) $parts[1] / 100;
            $height = (float) $parts[2] / 100;
        }
        if (abs($width - $w / 100) < 1e-9 && abs($height - $h / 100) < 1e-9) {
            $match = $size;
            break;
        }
    }
    if (!is_array($match)) {
        throw new StudioEstimateUnavailable('missing_rate:' . $path);
    }
    return array_key_exists('price', $match) ? studioEstimate18Number($match['price'], $path) : 0.0;
}

/** The links and surcharge from design_options.php, added by studioEstimate18Rates(). */
function studioEstimate18Options(array $pricing): array
{
    if (!is_array($pricing['design'] ?? null)) {
        throw new StudioEstimateUnavailable('missing_settings');
    }
    return $pricing['design'];
}

/** Saved sample prices from design options. Missing groups stay empty. */
function studioEstimate18SamplePrices(array $options): array
{
    return is_array($options['sample_prices'] ?? null) ? $options['sample_prices'] : [];
}

function studioEstimate18Catalog(string $file): array
{
    static $loaded = [];
    if (isset($loaded[$file])) {
        return $loaded[$file];
    }
    $paths = [
        dirname(__DIR__) . '/' . $file,
        dirname(__DIR__, 3) . '/woodwork/assets/' . $file,
        dirname(__DIR__, 2) . '/assets/' . $file,
    ];
    foreach ($paths as $path) {
        if (!is_file($path)) {
            continue;
        }
        $rows = json_decode((string) file_get_contents($path), true);
        if (is_array($rows)) {
            return $loaded[$file] = $rows;
        }
    }
    return $loaded[$file] = [];
}

function studioEstimate18KnownDecor($saved): bool
{
    if (!is_array($saved) || !is_string($saved['source'] ?? null) || !is_string($saved['code'] ?? null)) {
        return false;
    }
    $texture = is_string($saved['texture'] ?? null) ? $saved['texture'] : '';
    foreach (studioEstimate18Catalog('decors/catalog.json') as $row) {
        if (!is_array($row)) {
            continue;
        }
        if (($row['source'] ?? null) === $saved['source'] && ($row['code'] ?? null) === $saved['code']
            && ($texture === '' || ($row['finish_texture'] ?? '') === $texture)) {
            return true;
        }
    }
    return false;
}

function studioEstimate18KnownDoor(string $code, string $kind): bool
{
    foreach (studioEstimate18Catalog('doors/catalog.json') as $row) {
        if (is_array($row) && ($row['code'] ?? null) === $code && ($row['kind'] ?? null) === $kind) {
            return true;
        }
    }
    return false;
}

/** A saved decor-source price for a known sample, otherwise null so the old rate stays. */
function studioEstimate18DecorPrice(array $design, string $field, string $group, array $options): ?float
{
    $saved = $design['custom16'][$field] ?? null;
    if (!studioEstimate18KnownDecor($saved)) {
        return null;
    }
    $source = $saved['source'];
    return designSamplePrice(studioEstimate18SamplePrices($options)[$group][$source] ?? null);
}

/** A saved door wood or core price for a known code, otherwise null. */
function studioEstimate18DoorPrice(array $design, string $field, string $group, array $options): ?float
{
    $code = $design['custom16'][$field] ?? null;
    $kind = $group === 'interior_core' ? 'core' : 'wood';
    if (!is_string($code) || $code === '' || !studioEstimate18KnownDoor($code, $kind)) {
        return null;
    }
    return designSamplePrice(studioEstimate18SamplePrices($options)[$group][$code] ?? null);
}

/**
 * getPricingSettings() substitutes built-in defaults and may write a migration.
 * Read the saved settings only, so a missing rate stays missing.
 */
function studioEstimate18Rates(PDO $pdo): array
{
    require_once dirname(__DIR__, 3) . '/woodwork/includes/design_options.php';
    $rows = $pdo->query("SELECT setting_key,setting_value FROM woodwork_settings WHERE setting_key IN ('pricing_all','woodwork_pricing')");
    $saved = $rows ? $rows->fetchAll(PDO::FETCH_KEY_PAIR) : [];
    $pricing = json_decode((string) ($saved['pricing_all'] ?? ''), true)
        ?: json_decode((string) ($saved['woodwork_pricing'] ?? ''), true);
    if (!is_array($pricing)) {
        throw new StudioEstimateUnavailable('missing_settings');
    }
    $pricing['design'] = designOptions($pdo);
    return $pricing;
}

function studioEstimate18SlidingSurcharge(array $pricing, float $width): float
{
    $band = $width < 2 ? 'under_2' : 'from_2';
    return studioEstimate18Number(studioEstimate18Options($pricing)['sliding'][$band] ?? null, 'interior_door.sliding_surcharge');
}

function studioEstimate18Rate(array $pricing, string $section, string $group, string $key): float
{
    return studioEstimate18Number($pricing[$section][$group][$key]['price'] ?? null, $section . '.' . $group);
}

function studioEstimate18Number($value, string $path): float
{
    if ((is_int($value) || is_float($value) || is_string($value)) && is_numeric($value)) {
        $number = (float) $value;
        if (is_finite($number) && $number >= 0) {
            return $number;
        }
    }
    throw new StudioEstimateUnavailable('missing_rate:' . $path);
}

function studioEstimate18Int(array $design, string $field, int $min, int $max): int
{
    $value = $design[$field] ?? null;
    if (!is_int($value) || $value < $min || $value > $max) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    return $value;
}

/** The studio and both calculators offer 40 to 65 cm in steps of 5. */
function studioEstimate18Depth(array $design): float
{
    $depth = studioEstimate18Int($design, 'depth', 40, 65);
    if ($depth % 5 !== 0) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    return $depth / 100;
}

/**
 * Total run in metres.
 *
 * @param list<array{int, int}> $limits one [min, max] in cm for each run
 */
function studioEstimate18Run(array $design, array $limits): float
{
    $lengths = $design['lengths'] ?? null;
    if (!is_array($lengths) || array_keys($lengths) !== array_keys($limits)) {
        throw new StudioEstimateUnavailable('invalid_design');
    }
    $run = 0.0;
    foreach ($limits as $i => [$min, $max]) {
        $run += studioEstimate18Int($lengths, (string) $i, $min, $max) / 100;
    }
    return $run;
}

/** @return array{key: string, ar: string, en: string, amount: float} */
function studioEstimate18Line(string $key, string $ar, string $en, float $amount): array
{
    return ['key' => $key, 'ar' => $ar, 'en' => $en, 'amount' => $amount];
}
