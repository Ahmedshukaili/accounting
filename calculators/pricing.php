<?php
// Deploys to /woodwork/includes/calculator_pricing.php.
// The four calculators' options, checks and formulas. Prices are worked out here,
// so the page never holds a rate that the price switches hide.

require_once __DIR__ . '/design_options.php';

final class CalculatorInvalid extends RuntimeException
{
    /** @var array<string, array{0: string, 1: string}> */
    public $errors;

    public function __construct(array $errors)
    {
        parent::__construct('invalid_input');
        $this->errors = $errors;
    }
}

/** Everything a calculator needs, loaded once per request. */
function calculatorContext(PDO $pdo, string $kind): array
{
    if (!isset(DESIGN_KINDS[$kind])) {
        throw new InvalidArgumentException('Unknown calculator');
    }
    defined('ADMIN_SETTINGS') || define('ADMIN_SETTINGS', false);
    require_once __DIR__ . '/../admin/functions/pricing_functions.php';
    $options = designOptions($pdo);
    return [
        'kind' => $kind,
        'pricing' => loadPricingData($pdo, DESIGN_KINDS[$kind]['section']),
        'options' => $options,
        'saved' => designSavedPricing($pdo),
        'limits' => designLimits($options, $kind, getDoorDimensionLimits($pdo)),
        'defaults' => $options['defaults'][$kind] ?? [],
        'show' => calculatorVisibility($pdo, $options),
    ];
}

/** The price switches, with the same meaning as before: a missing row shows the price. */
function calculatorVisibility(PDO $pdo, array $options): array
{
    $on = ['option_prices' => true, 'material_price' => true, 'finish_price' => true, 'accessories_price' => true, 'appliances_price' => true, 'total_in_result' => true];
    try {
        $rows = $pdo->query("SELECT setting_key, setting_value FROM woodwork_settings WHERE setting_key LIKE 'calculator_show_%'");
        foreach ($rows as $row) {
            $name = substr($row['setting_key'], strlen('calculator_show_'));
            if (isset($on[$name])) {
                $on[$name] = in_array(trim((string) $row['setting_value']), ['1', 'on', 'yes'], true);
            }
        }
    } catch (Throwable $error) {
        error_log('calculator visibility: ' . get_class($error));
    }
    return [
        'material' => $on['option_prices'] && $on['material_price'],
        'finish' => $on['option_prices'] && $on['finish_price'],
        'accessories' => $on['option_prices'] && $on['accessories_price'],
        'appliances' => $on['option_prices'] && $on['appliances_price'],
        'total' => $on['total_in_result'],
        'glass' => $options['show']['glass'],
        'sliding' => $options['show']['sliding'],
    ];
}

/** Option lists: field => saved group, titles, step, price switch, unit, photo type. */
function calculatorGroups(string $kind): array
{
    $group = static function (string $from, string $ar, string $en, int $step, string $show, string $unit, string $photo, bool $many = false): array {
        return compact('from', 'ar', 'en', 'step', 'show', 'unit', 'photo', 'many');
    };
    return [
        'kitchen' => [
            'material' => $group('materials', 'خشب الخزائن', 'Cabinet material', 2, 'material', 'area', 'material'),
            'countertop' => $group('countertops', 'سطح العمل', 'Worktop', 2, 'finish', 'area', 'countertop'),
            'accessories' => $group('accessories', 'الإكسسوارات', 'Accessories', 3, 'accessories', 'each', 'kitchen_accessory', true),
            'appliances' => $group('appliances', 'الأجهزة', 'Appliances', 3, 'appliances', 'each', 'appliance', true),
        ],
        'closet' => [
            'glass' => $group('glass_types', 'نوع الزجاج', 'Glass type', 1, 'glass', 'door', ''),
            'material' => $group('materials', 'نوع الخشب', 'Wood type', 2, 'material', 'area', 'cabinet_material'),
            'finish' => $group('finishes', 'الطلاء', 'Finish', 2, 'finish', 'area', 'cabinet_finish'),
            'accessories' => $group('accessories', 'الإكسسوارات', 'Accessories', 3, 'accessories', 'each', 'cabinet_accessory', true),
        ],
        'interior-door' => [
            'size' => $group('standard_sizes', 'المقاسات القياسية', 'Standard sizes', 1, 'material', 'each', ''),
            'material' => $group('materials', 'نوع الخشب', 'Wood type', 2, 'material', 'area', 'interior_door_material'),
            'finish' => $group('finishes', 'الطلاء', 'Finish', 2, 'finish', 'area', 'interior_door_finish'),
            'features' => $group('features', 'المميزات', 'Features', 3, 'accessories', 'each', 'interior_door_feature', true),
        ],
        'exterior-door' => [
            'material' => $group('materials', 'نوع الخشب', 'Wood type', 2, 'material', 'area', 'exterior_door_material'),
            'design' => $group('designs', 'التصميم', 'Design', 3, 'finish', 'each', 'exterior_door_design'),
            'thickness' => $group('thicknesses', 'السماكة', 'Thickness', 3, 'finish', 'each', 'exterior_door_thickness'),
            'features' => $group('features', 'المميزات', 'Features', 3, 'accessories', 'each', 'exterior_door_feature', true),
        ],
    ][$kind];
}

/** @return array<string, array{name: string, description: string, price: float}> the options a customer can pick */
function calculatorItems(array $context, string $field): array
{
    $kind = $context['kind'];
    $from = calculatorGroups($kind)[$field]['from'];
    $saved = $context['pricing'][$from] ?? null;
    if ($field === 'glass' && !$saved) {
        $saved = isset($context['pricing']['glass_door_price'])
            ? ['default' => ['name' => 'زجاج قياسي', 'price' => $context['pricing']['glass_door_price']]]
            : ['clear' => ['name' => 'زجاج شفاف', 'price' => 200]];
    }
    $items = [];
    foreach (is_array($saved) ? $saved : [] as $key => $item) {
        if (!is_array($item) || !empty($item['hidden'])) {
            continue;
        }
        $price = is_numeric($item['price'] ?? null) ? (float) $item['price'] : 0.0;
        if ($kind === 'exterior-door' && $field === 'material' && !is_numeric($item['price'] ?? null)) {
            // A wood priced by thickness uses its lowest price, whatever thickness is chosen.
            $prices = array_filter((array) ($item['thickness_prices'] ?? []), 'is_numeric');
            $price = $prices ? (float) min($prices) : 0.0;
        }
        $items[(string) $key] = [
            'name' => (string) ($item['name'] ?? $key),
            'description' => is_string($item['description'] ?? null) ? $item['description'] : '',
            'price' => $price,
        ];
        if ($field === 'size') {
            $width = is_numeric($item['width'] ?? null) ? (float) $item['width'] : 0.0;
            $height = is_numeric($item['height'] ?? null) ? (float) $item['height'] : 0.0;
            if (($width <= 0 || $height <= 0) && preg_match('/(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/u', (string) $key, $parts)) {
                $width = (float) $parts[1] / 100;
                $height = (float) $parts[2] / 100;
            }
            $items[(string) $key] += ['width' => max(0.0, $width), 'height' => max(0.0, $height)];
        }
    }
    return $items;
}

function calculatorPhoto(PDO $pdo, string $type, string $key): ?string
{
    // The older settings page saves kitchen accessory photos under a shorter type.
    return getPhotoPath($pdo, $type, $key) ?: ($type === 'kitchen_accessory' ? getPhotoPath($pdo, 'accessory', $key) : null);
}

/** Math.round in JavaScript: halves go up. */
function calculatorRound(float $amount): float
{
    $floor = floor($amount);
    return $amount - $floor >= 0.5 ? $floor + 1 : $floor;
}

/** Size names, as the studio writes them. A return wall is called differently in an L and a U kitchen. */
function calculatorSizeNames(string $kind): array
{
    $names = [
        'height' => ['الارتفاع', 'Height'], 'width' => ['العرض', 'Width'],
        'island_length' => ['طول الجزيرة', 'Island length'], 'island_width' => ['عرض الجزيرة', 'Island width'],
        'doors' => ['إجمالي الأبواب الزجاجية', 'Total glass doors'],
    ];
    return $names + ($kind === 'kitchen'
        ? ['length' => ['الضلع الرئيسي', 'Main run'], 'length2' => ['جدار العودة', 'Return wall'], 'length2U' => ['الضلع الأيسر', 'Left run'], 'length3' => ['الضلع الأيمن', 'Right run']]
        : ['length' => ['العرض الرئيسي', 'Main width'], 'length2' => ['الضلع الثاني', 'Second run'], 'length3' => ['الضلع الثالث', 'Third run']]);
}

/** Leaf counts offered for a door of this width in metres. An empty list means no choice is needed. */
function calculatorLeaves(string $kind, float $width, string $type = 'normal'): array
{
    if ($kind === 'exterior-door') {
        if ($width < 1.6) {
            return [];
        }
        return $width < 1.8 ? [1, 1.5] : ($width == 1.8 ? [1, 1.5, 2] : [1, 2]);
    }
    if ($type === 'sliding') {
        return [1, 2];
    }
    return $width > 1.2 ? range(2, min(6, max(2, (int) ceil($width / 0.9)))) : [];
}

function calculatorSliding(array $options, float $width): float
{
    $amount = $options['sliding'][$width < 2 ? 'under_2' : 'from_2'];
    return is_numeric($amount) ? (float) $amount : 0.0;
}

/**
 * Prices one design.
 *
 * @param array $in the form: sizes as typed in $in['unit'], and option keys
 * @return array{lines: list<array>, total: float, details: array} saved amounts, as the former pages saved them
 */
function calculatorPrice(array $context, array $in): array
{
    $kind = $context['kind'];
    $errors = [];
    $text = static function (string $field) use ($in): string {
        return is_scalar($in[$field] ?? null) ? trim((string) $in[$field]) : '';
    };
    $cm = $text('unit') === 'cm';
    $size = static function (string $field) use ($context, $text, $cm, &$errors): float {
        $value = $text($field);
        $names = calculatorSizeNames($context['kind']);
        list($ar, $en) = $names[$text('shape') === 'U' ? $field . 'U' : $field] ?? $names[$field];
        if ($value === '') {
            $errors[$field] = ["أدخل $ar", "Enter the " . strtolower($en)];
            return 0.0;
        }
        $metres = is_numeric($value) ? ($cm ? (float) $value / 100 : (float) $value) : NAN;
        list($min, $max) = $context['limits'][$field];
        if (!($metres >= $min / 100 - 1e-9 && $metres <= $max / 100 + 1e-9)) {
            $show = static function (float $limit) use ($cm): string {
                return (string) ($cm ? $limit : $limit / 100);
            };
            $errors[$field] = [
                "$ar يجب أن يكون بين {$show($min)} و{$show($max)} " . ($cm ? 'سم' : 'م'),
                "$en must be between {$show($min)} and {$show($max)} " . ($cm ? 'cm' : 'm'),
            ];
            return 0.0;
        }
        return $metres;
    };
    $one = static function (string $field) use ($context, $text, &$errors): array {
        $items = calculatorItems($context, $field);
        $key = $text($field);
        $group = calculatorGroups($context['kind'])[$field];
        if (!isset($items[$key])) {
            $errors[$field] = $key === ''
                ? ["اختر {$group['ar']}", "Choose the " . strtolower($group['en'])]
                : ['هذا الخيار لم يعد متاحاً. اختر غيره.', 'This option is no longer available. Choose another.'];
            return ['key' => '', 'price' => 0.0];
        }
        return ['key' => $key] + $items[$key];
    };
    $many = static function (string $field) use ($context, $in, &$errors, &$drawn): array {
        $items = calculatorItems($context, $field);
        $keys = [];
        $sum = 0.0;
        foreach (is_array($in[$field] ?? null) ? $in[$field] : [] as $key) {
            $key = is_scalar($key) ? (string) $key : '';
            if (!isset($items[$key])) {
                $errors[$field] = ['أحد الخيارات لم يعد متاحاً. راجع اختياراتك.', 'One option is no longer available. Review your choices.'];
            } elseif (!in_array($key, $keys, true)) {
                $keys[] = $key;
                // The drawing already has this one, and its own line pays for it.
                $sum += isset($drawn[$field][$key]) ? 0 : $items[$key]['price'];
            }
        }
        return ['keys' => $keys, 'sum' => $sum];
    };
    // An attached studio drawing sends how many of each fitting it has.
    $fittings = designExtraLines($kind, $in['studio'] ?? null, $context['options'], $context['saved']);
    $drawn = [];
    foreach ($fittings as $row) {
        if (count($row['link']) === 3) {
            $drawn[$row['link'][0]][$row['link'][1]] = true;
        }
    }
    $among = static function (string $field, array $values, array $message) use ($text, &$errors): string {
        $value = $text($field);
        if (!in_array($value, $values, true)) {
            $errors[$field] = $message;
        }
        return $value;
    };
    $show = $context['show'];
    $lines = [];
    // $rounds: today's pages saved a displayed line rounded, and a hidden one in full.
    $line = static function (string $key, string $ar, string $en, float $amount, bool $visible, ?bool $rounds = null) use (&$lines) {
        $lines[] = compact('key', 'ar', 'en', 'amount', 'visible') + ['saved' => $rounds ?? $visible ? calculatorRound($amount) : $amount];
    };

    if ($kind === 'kitchen' || $kind === 'closet') {
        $shape = $among('shape', DESIGN_SHAPES, ['اختر المخطط', 'Choose the layout']);
        $length = $size('length');
        $length2 = in_array($shape, ['L', 'U'], true) ? $size('length2') : 0.0;
        $length3 = $shape === 'U' ? $size('length3') : 0.0;
        $height = $size('height');
        $depths = array_map(static function (int $depth): string {
            return (string) ($depth / 100);
        }, DESIGN_DEPTHS);
        $depthText = $among('depth', $depths, ['اختر العمق', 'Choose the depth']);
        $depth = (float) $depthText;
        $run = $length;
        if ($shape === 'L' || $shape === 'U') {
            $run += $length2;
        }
        if ($shape === 'U') {
            $run += $length3;
        }
        $material = $one('material');
        $extras = $many('accessories');
    }
    $extra = 0.0;
    $fitted = static function () use ($fittings, $show, $line, &$extra) {
        foreach ($fittings as $row) {
            if ($row['state'] === 'priced') {
                $extra += $row['amount'];
                $line('fit_' . $row['key'], $row['ar'], $row['en'], $row['amount'], $show[$row['show']]);
            }
        }
    };
    if ($kind === 'kitchen') {
        $worktop = $one('countertop');
        $appliances = $many('appliances');
        $island = $text('island') === '1';
        $il = $island ? $size('island_length') : 0.0;
        $iw = $island ? $size('island_width') : 0.0;
        $line('cabinets', 'تكلفة الخزائن', 'Cabinet cost', $run * $height * 2 * $material['price'], $show['material']);
        $line('countertop', 'تكلفة سطح العمل', 'Countertop cost', $run * $depth * $worktop['price'], $show['finish']);
        $line('island', 'تكلفة الجزيرة', 'Island cost', $il * $iw * $material['price'] * 2, $show['finish']);
        $line('accessories', 'تكلفة الإكسسوارات', 'Accessories cost', $extras['sum'], $show['accessories']);
        $line('appliances', 'تكلفة الأجهزة', 'Appliances cost', $appliances['sum'], $show['appliances']);
        $fitted();
        $sum = array_sum(array_column($lines, 'amount'));
        $details = [
            'kitchen_shape' => $shape, 'kitchen_length' => $length, 'kitchen_height' => $height, 'kitchen_depth' => $depthText,
            'kitchen_length2' => $length2, 'kitchen_length3' => $length3, 'kitchen_island' => $island ? 'yes' : 'no',
            'island_length' => $il, 'island_width' => $iw, '_dimensions_unit' => 'meters',
            'cabinet_material' => $material['key'], 'countertop_material' => $worktop['key'],
            'kitchen_accessories' => $extras['keys'], 'kitchen_appliances' => $appliances['keys'],
        ];
    } elseif ($kind === 'closet') {
        $finish = $one('finish');
        $door = $among('door', ['regular', 'glass'], ['اختر نوع الواجهة', 'Choose the front type']);
        $glass = $door === 'glass' ? $one('glass') : ['key' => '', 'price' => 0.0];
        $doors = 0;
        if ($door === 'glass') {
            list($min, $max) = $context['limits']['doors'];
            $doors = ctype_digit($text('doors')) ? (int) $text('doors') : 0;
            if ($doors < $min || $doors > $max) {
                $errors['doors'] = ["عدد الأبواب الزجاجية يجب أن يكون بين $min و$max", "Glass doors must be between $min and $max"];
            }
        }
        $front = $run * $height;
        $wood = $front * ($material['price'] + (float) ($context['pricing']['base_price'] ?? 0));
        $paint = ($front + $depth * $height * 2 + $run * $depth) * $finish['price'];
        $panes = $doors * $glass['price'];
        $line('doors', 'تكلفة الأبواب', 'Door cost', $panes, $show['glass'], true);
        $line('material', 'تكلفة الخشب', 'Material cost', $wood, $show['material']);
        $line('finish', 'تكلفة الطلاء', 'Finish cost', $paint, $show['finish']);
        $line('accessories', 'تكلفة الإكسسوارات', 'Accessories cost', $extras['sum'], $show['accessories']);
        $fitted();
        $sum = ($show['total'] ? $wood + $paint + $extras['sum'] + $panes : $panes + $wood + $paint + $extras['sum']) + $extra;
        $details = [
            'closet_shape' => $shape, 'closet_length' => $length, 'closet_height' => $height, 'closet_depth' => $depthText,
            'closet_length2' => $length2, 'closet_length3' => $length3, '_dimensions_unit' => 'meters',
            'closet_doors' => (string) $doors, 'closet_door_type' => $door, 'closet_glass_type' => $glass['key'],
            'closet_material' => $material['key'], 'closet_finish' => $finish['key'], 'cabinet_accessories' => $extras['keys'],
        ];
    } else {
        $features = $many('features');
        $material = $one('material');
        $standard = $kind === 'interior-door' ? $one('size') : null;
        if ($standard && ($standard['width'] ?? 0) > 0 && $standard['height'] > 0 && $standard['key'] !== 'custom') {
            $width = $standard['width'];
            $height = $standard['height'];
        } else {
            $width = $size('width');
            $height = $size('height');
        }
        $type = $kind === 'interior-door' ? $among('type', ['normal', 'sliding', 'folding'], ['اختر آلية الفتح', 'Choose how the door opens']) : 'normal';
        if ($type === 'folding' && $width > 0 && !($width > 1.2)) {
            $errors['type'] = ['الباب القابل للطي متاح لعرض أكبر من 120 سم', 'Folding doors need a width above 120 cm'];
        }
        $leaves = 0;
        $offered = $width > 0 ? calculatorLeaves($kind, $width, $type) : [];
        if ($offered) {
            $leaves = is_numeric($text('leaves')) ? $text('leaves') + 0 : 0;
            if (!in_array((float) $leaves, array_map('floatval', $offered), true)) {
                $errors['leaves'] = ['اختر عدد الضلف المناسب لعرض الباب', 'Choose the leaves for this door width'];
            }
        }
        $area = $width * $height;
        if ($kind === 'interior-door') {
            $finish = $one('finish');
            $rail = $type === 'sliding' ? calculatorSliding($context['options'], $width) : 0.0;
            $line('size', 'تكلفة المقاس', 'Size cost', $standard['price'], $show['material']);
            $line('material', 'تكلفة الخشب', 'Material cost', $area * $material['price'], $show['material']);
            $line('finish', 'تكلفة الطلاء', 'Finish cost', $area * $finish['price'], $show['finish']);
            $line('features', 'تكلفة المميزات', 'Features cost', $features['sum'], $show['accessories']);
            if ($rail > 0) {
                $line('sliding', 'إضافة باب سحّاب', 'Sliding door surcharge', $rail, $show['sliding'], false);
            }
            $details = [
                'door_size' => $standard['key'], 'custom_width' => $width, 'custom_height' => $height, '_dimensions_unit' => 'meters',
                'door_type' => $type, 'door_leaves' => $leaves, 'sliding_surcharge' => $rail,
                'door_material' => $material['key'], 'door_finish' => $finish['key'], 'door_features' => $features['keys'],
            ];
        } else {
            $design = $one('design');
            $thickness = $one('thickness');
            $line('material', 'تكلفة المادة', 'Material cost', $area * $material['price'], $show['material']);
            $line('design', 'تكلفة التصميم', 'Design cost', $design['price'], $show['finish']);
            $line('thickness', 'تكلفة السماكة', 'Thickness cost', $thickness['price'], $show['finish']);
            $line('features', 'تكلفة المميزات', 'Features cost', $features['sum'], $show['accessories']);
            $details = [
                'door_width' => $width, 'door_height' => $height, '_dimensions_unit' => 'meters', 'door_leaves' => $leaves,
                'door_material' => $material['key'], 'door_design' => $design['key'], 'door_thickness_type' => $thickness['key'],
                'door_features' => $features['keys'],
            ];
        }
        $fitted();
        $sum = array_sum(array_column($lines, 'amount'));
    }
    if ($errors) {
        throw new CalculatorInvalid($errors);
    }
    if ($fittings) {
        // The drawing lists its fittings one by one, so an empty line for the optional extras would read as if they were free.
        $lines = array_values(array_filter($lines, static function (array $row): bool {
            return !in_array($row['key'], ['accessories', 'appliances', 'features'], true) || $row['amount'] > 0;
        }));
    }
    return ['lines' => $lines, 'total' => $show['total'] ? calculatorRound((float) $sum) : (float) $sum, 'details' => $details, 'fittings' => $fittings];
}

/** The fittings without an amount of their own to show: one row of names for each reason. */
function calculatorNotes(array $context, array $price): array
{
    $rows = [];
    foreach ([
        ['hidden', 'تجهيزات محسوبة في العرض', 'Fittings counted in the quote', '', ''],
        ['included', 'تجهيزات ضمن السعر الأساسي', 'Fittings in the main price', 'ضمن السعر', 'Included'],
        ['open', 'تجهيزات يُحدد سعرها بعد المراجعة', 'Fittings we price after review', 'بعد المراجعة', 'After review'],
    ] as list($state, $ar, $en, $noteAr, $noteEn)) {
        $list = array_filter($price['fittings'], static function (array $row) use ($state, $context): bool {
            return $row['state'] === 'priced' ? $state === 'hidden' && !$context['show'][$row['show']] : $row['state'] === $state;
        });
        if ($list) {
            list($namesAr, $namesEn) = designExtraNames($list);
            $rows[] = ['state' => $state, 'ar' => $ar, 'en' => $en, 'amount' => null, 'names' => [$namesAr, $namesEn], 'note' => [$noteAr, $noteEn]];
        }
    }
    return $rows;
}

/** The part of a price the customer may see. Hidden amounts are left out, not sent as hidden. */
function calculatorVisible(array $context, array $price): array
{
    $lines = [];
    foreach ($price['lines'] as $line) {
        if ($line['visible']) {
            $lines[] = ['ar' => $line['ar'], 'en' => $line['en'], 'amount' => calculatorRound($line['amount'])];
        }
    }
    $lines = array_merge($lines, calculatorNotes($context, $price));
    return ['lines' => $lines, 'total' => $context['show']['total'] ? $price['total'] : null];
}

/**
 * For save_quotation.php: replaces whatever amounts the browser posted.
 *
 * @return array{0: string, 1: float, 2: list<array>, 3: array} work type, total, lines, details
 */
function calculatorSaved(PDO $pdo, array $post, array $details): array
{
    // The answer holds a WhatsApp message with the total, so it follows the page's own sign-in rule.
    if (!woodworkIsLoggedIn()) {
        throw new Exception(($post['lang'] ?? 'ar') === 'en' ? 'Your session has ended. Sign in, then save the quote.' : 'انتهت الجلسة. سجّل الدخول ثم احفظ العرض.');
    }
    $kind = is_string($post['calculator']) ? $post['calculator'] : '';
    $input = json_decode((string) ($post['input'] ?? ''), true);
    if (!isset(DESIGN_KINDS[$kind]) || !is_array($input)) {
        throw new Exception('Invalid quotation data');
    }
    try {
        $context = calculatorContext($pdo, $kind);
        $price = calculatorPrice($context, $input);
    } catch (CalculatorInvalid $error) {
        throw new Exception(reset($error->errors)[($post['lang'] ?? 'ar') === 'en' ? 1 : 0]);
    }
    $en = ($post['lang'] ?? 'ar') === 'en';
    $lines = [];
    foreach ($price['lines'] as $line) {
        $lines[] = ['item' => $en ? $line['en'] : $line['ar'], 'details' => '', 'cost' => $line['saved']];
    }
    foreach (calculatorNotes($context, $price) as $row) {
        // Every line above already has a name and amount, also the ones the page hides.
        if ($row['state'] !== 'hidden') {
            $lines[] = ['item' => $en ? $row['en'] : $row['ar'], 'details' => $row['names'][$en ? 1 : 0], 'cost' => 0];
        }
    }
    // Only the attached studio drawing is taken from the browser.
    $studio = isset($details['_studio']) ? ['_studio' => $details['_studio']] : [];
    return [DESIGN_KINDS[$kind]['work'], $price['total'], $lines, $price['details'] + $studio];
}
