<?php
// Deploys to /woodwork/includes/design_options.php.
// The settings the calculators and the design studio share: limits, defaults,
// the saved rate each studio finish uses, finish names, and what customers see.
// Rates stay in woodwork_settings.pricing_all, which both already read.
// Until an admin saves the settings page, every value equals the former behaviour.

const DESIGN_OPTIONS_KEY = 'design_options';
const DESIGN_KINDS = [
    'kitchen' => ['section' => 'kitchen', 'work' => 'kitchen', 'ar' => 'المطابخ', 'en' => 'Kitchens'],
    'closet' => ['section' => 'cabinet', 'work' => 'cabinet', 'ar' => 'الخزائن', 'en' => 'Wardrobes'],
    'interior-door' => ['section' => 'interior_door', 'work' => 'interior_door', 'ar' => 'الأبواب الداخلية', 'en' => 'Interior doors'],
    'exterior-door' => ['section' => 'exterior_door', 'work' => 'exterior_door', 'ar' => 'الأبواب الرئيسية', 'en' => 'Entrance doors'],
];
const DESIGN_DEPTHS = [40, 45, 50, 55, 60, 65];
const DESIGN_SHAPES = ['straight', 'L', 'U'];

/** Finish lists of the studio, in its order. The build checks them against materials.js and doors.js. */
function designCatalogue(): array
{
    return [
        'woods' => [
            ['جوز ديجون الطبيعي', 'Natural Dijon Walnut', '#986443'],
            ['بلوط هاليفاكس الطبيعي', 'Natural Halifax Oak', '#cca474'],
            ['بلوط هاليفاكس التبغي', 'Tobacco Halifax Oak', '#734a37'],
            ['عاجي مطفي', 'Ivory matte', '#ebe5d8'],
            ['فحمي مطفي', 'Charcoal matte', '#434443'],
            ['مريمي مطفي', 'Sage matte', '#929c88'],
            ['بلوط هاملتون الطبيعي', 'Natural Hamilton Oak', '#b9844e'],
            ['بلوط كوربريدج الطبيعي', 'Natural Corbridge Oak', '#bf9968'],
            ['بلوط فيتشنزا', 'Vicenza Oak', '#dec59e'],
            ['بلوط كاسيلا الطبيعي', 'Natural Casella Oak', '#d8b88e'],
            ['جوز لينكولن', 'Lincoln Walnut', '#744837'],
            ['بلوط باردولينو الطبيعي', 'Natural Bardolino Oak', '#c39c74'],
            ['آش إشبيلية', 'Sevilla Ash', '#c9a985'],
            ['أكاسيا ليكلاند الفاتح', 'Light Lakeland Acacia', '#e7cca8'],
            ['بلوط كندال الطبيعي', 'Natural Kendal Oak', '#b98a56'],
            ['بلوط هنتون الداكن', 'Dark Hunton Oak', '#5d483c'],
            ['جوز كاريني الطبيعي', 'Natural Carini Walnut', '#985f41'],
            ['بلوط هاليفاكس البني', 'Brown Halifax Oak', '#885c3c'],
            ['بلوط سانتا في العتيق', 'Vintage Santa Fe Oak', '#ad7e5c'],
        ],
        'stones' => [
            ['سيراميك أبيض حريري', 'Silk white ceramic', '#f3eee7'],
            ['جرانيت أسود مرقّط', 'Black granite', '#2a292b'],
            ['جرانيت رمادي ملحي', 'Salt grey granite', '#999593'],
            ['بورسلان كالاكاتا', 'Calacatta porcelain', '#edeae1'],
            ['كوارتز لؤلؤي', 'Pearl quartz', '#e0dcd4'],
            ['رخام أخضر', 'Green marble', '#23463e'],
            ['رخام كرارا', 'Carrara marble', '#dddfe0'],
            ['تيرازو رملي', 'Sand terrazzo', '#d8bda1'],
            ['خرسانة مصقولة', 'Polished concrete', '#a49e94'],
        ],
        'doors' => [
            ['جوز أمريكي', 'American walnut', '#805038'],
            ['بلوط أبيض', 'White oak', '#cfad7d'],
            ['تيك (ساج)', 'Teak', '#ab713e'],
            ['ماهوجني', 'Mahogany', '#903f2a'],
            ['زان', 'Beech', '#dca579'],
            ['آش', 'Ash', '#e3c599'],
            ['ميرنتي', 'Meranti', '#ae664d'],
            ['صنوبر', 'Pine', '#e2b66f'],
            ['كرز', 'Cherry', '#bc7550'],
        ],
        'patterns' => [
            ['حشوات', 'Panels'], ['عروق متعاكسة', 'Chevron'], ['معيّنات', 'Diamonds'], ['مخدّد', 'Fluted'],
            ['إسلامي · نجمة ثمانية', 'Islamic · Eight-point star'], ['إسلامي · مشربية', 'Islamic · Mashrabiya'],
            ['كلاسيكي · قوس', 'Classic · Arch'], ['كلاسيكي · ميدالية', 'Classic · Medallion'], ['سادة', 'Plain'],
        ],
        'tints' => [['شفاف', 'Clear'], ['مصنفر', 'Frosted'], ['برونزي', 'Bronze']],
    ];
}

/** The studio lists wardrobe finishes in this order, and saves the position. */
function designClosetOrder(): array
{
    return [0, 1, 8, 4, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
}

/**
 * The sizes the studio can draw, in centimetres. Its drawings and 3D parts are
 * built for these ranges, so the shared limits apply to it only inside them.
 */
function designDrawn(string $kind): array
{
    return [
        'kitchen' => ['length' => [180, 650], 'length2' => [140, 500], 'length3' => [140, 500], 'height' => [200, 320], 'island_length' => [90, 300], 'island_width' => [60, 140]],
        'closet' => ['length' => [100, 450], 'length2' => [100, 450], 'length3' => [100, 450], 'height' => [150, 340], 'doors' => [1, 40]],
        'interior-door' => ['width' => [70, 180], 'height' => [200, 340]],
        'exterior-door' => ['width' => [90, 300], 'height' => [200, 340]],
    ][$kind];
}

/** One size limit, in centimetres, and one starting design for both the calculator and the studio. */
function designDefaults(): array
{
    return [
        'version' => 3,
        // The company details in the watermark on every drawing.
        'mark' => ['site' => 'khashabsindian.com', 'phones' => ['96022880', '91100069']],
        'limits' => [
            'kitchen' => ['length' => [50, 2000], 'length2' => [50, 2000], 'length3' => [50, 2000], 'height' => [50, 400], 'island_length' => [50, 600], 'island_width' => [40, 250]],
            'closet' => ['length' => [50, 2000], 'length2' => [50, 2000], 'length3' => [50, 2000], 'height' => [50, 400], 'doors' => [1, 40]],
            // null keeps the door limits saved by the former settings page.
            'interior-door' => null,
            'exterior-door' => null,
        ],
        'defaults' => [
            'kitchen' => ['shape' => 'straight', 'depth' => 60],
            'closet' => ['shape' => 'straight', 'depth' => 50],
        ],
        'map' => [
            'kitchen' => [
                'tone' => array_replace(array_fill(0, 19, 'plywood'), [3 => 'mdf', 4 => 'mdf', 5 => 'mdf']),
                'custom' => 'plywood',
                'stone' => ['ceramic', 'granite', 'granite', 'quartz', 'quartz', 'marble', 'marble', 'ceramic', 'ceramic'],
            ],
            'closet' => [
                'tone' => array_fill(0, 19, 'plywood'),
                'custom' => 'plywood',
                'finish' => 'finish_67faaa9a9c4b2',
                'tint' => ['clear', 'frosted', 'tinted'],
            ],
            'interior-door' => [
                'tone' => ['solid_core', 'solid_core', 'solid_core', 'solid_core', 'hollow_core', 'hollow_core', 'hollow_core', 'hollow_core', 'hollow_core'],
                'custom' => 'hollow_core',
                'finish' => 'stain',
                'look' => array_replace(array_fill(0, 9, 'carved_design'), [8 => '']),
            ],
            'exterior-door' => [
                'tone' => ['oak', 'material_69b484b37419f', 'material_69ae947b213de', 'mahogany', '______________', 'steel_wood', '______________', 'plywood', 'oak'],
                'custom' => 'oak',
                'look' => array_replace(array_fill(0, 9, 'carved'), [8 => 'plain']),
                'thickness' => 'two_inch',
            ],
        ],
        'names' => ['woods' => [], 'stones' => [], 'doors' => []],
        'hidden' => ['woods' => [], 'stones' => [], 'doors' => []],
        // The build reads both amounts from the live interior door page.
        'sliding' => ['under_2' => '{{SLIDING_UNDER_2}}', 'from_2' => '{{SLIDING_2_TO_4}}'],
        // These two prices appeared whatever the price switches said.
        'show' => ['glass' => true, 'sliding' => true],
    ];
}

/** Saved groups a studio finish can point to: map field => [pricing group, may be empty]. */
function designMapGroups(string $kind): array
{
    return [
        'kitchen' => ['tone' => 'materials', 'custom' => 'materials', 'stone' => 'countertops'],
        'closet' => ['tone' => 'materials', 'custom' => 'materials', 'finish' => 'finishes', 'tint' => 'glass_types'],
        'interior-door' => ['tone' => 'materials', 'custom' => 'materials', 'finish' => 'finishes', 'look' => 'features'],
        'exterior-door' => ['tone' => 'materials', 'custom' => 'materials', 'look' => 'designs', 'thickness' => 'thicknesses'],
    ][$kind];
}

/** Drops anything unknown or out of bounds, so a damaged row cannot break either page. */
function designClean($saved): array
{
    $base = designDefaults();
    if (!is_array($saved)) {
        return $base;
    }
    // Version 1 kept two sets. The calculator's is now the one both use.
    foreach (['limits', 'defaults'] as $part) {
        foreach ((array) ($saved[$part] ?? []) as $kind => $set) {
            if (is_array($set) && (isset($set['studio']) || array_key_exists('calculator', $set))) {
                $saved[$part][$kind] = $set['calculator'] ?? null;
            }
        }
    }
    // Before version 3 the studio could draw ten doors at most, and saving any setting stored that limit.
    if ((int) ($saved['version'] ?? 1) < 3 && ($saved['limits']['closet']['doors'] ?? null) == [1, 10]) {
        unset($saved['limits']['closet']['doors']);
    }
    foreach ($base['limits'] as $kind => $fields) {
        $from = $saved['limits'][$kind] ?? null;
        if (!is_array($from)) {
            continue;
        }
        $clean = [];
        foreach ($fields ?? ['width' => null, 'height' => null] as $field => $range) {
            $min = $from[$field][0] ?? null;
            $max = $from[$field][1] ?? null;
            $bound = $field === 'doors' ? [1, 40] : [10, 2000];
            $ok = is_numeric($min) && is_numeric($max) && $min >= $bound[0] && $max <= $bound[1] && $min <= $max
                && ($field !== 'doors' || (float) $min === floor((float) $min) && (float) $max === floor((float) $max));
            if ($ok) {
                $clean[$field] = [$min + 0, $max + 0];
            } elseif ($range !== null) {
                $clean[$field] = $range;
            }
        }
        if ($fields !== null || count($clean) === 2) {
            $base['limits'][$kind] = $clean;
        }
    }
    $site = trim((string) (is_scalar($saved['mark']['site'] ?? null) ? $saved['mark']['site'] : ''));
    if (preg_match('~^[a-z0-9][a-z0-9.\-/]{3,59}$~iD', $site)) {
        $base['mark']['site'] = $site;
    }
    $phones = array_values(array_filter((array) ($saved['mark']['phones'] ?? []), static function ($phone): bool {
        return is_string($phone) && preg_match('/^\+?[0-9][0-9 ]{5,18}$/D', $phone) === 1;
    }));
    if ($phones) {
        $base['mark']['phones'] = array_slice($phones, 0, 2);
    }
    foreach ($base['defaults'] as $kind => $fields) {
        $from = $saved['defaults'][$kind] ?? [];
        if (in_array($from['shape'] ?? null, DESIGN_SHAPES, true)) {
            $base['defaults'][$kind]['shape'] = $from['shape'];
        }
        if (in_array($from['depth'] ?? null, DESIGN_DEPTHS, true)) {
            $base['defaults'][$kind]['depth'] = $from['depth'];
        }
    }
    foreach ($base['map'] as $kind => $fields) {
        foreach ($fields as $field => $value) {
            $from = $saved['map'][$kind][$field] ?? null;
            if (is_string($value)) {
                if (is_string($from) && $from !== '') {
                    $base['map'][$kind][$field] = $from;
                }
            } elseif (is_array($from)) {
                foreach ($value as $i => $key) {
                    if (is_string($from[$i] ?? null) && ($from[$i] !== '' || $field === 'look' && $kind === 'interior-door')) {
                        $base['map'][$kind][$field][$i] = $from[$i];
                    }
                }
            }
        }
    }
    foreach (['woods', 'stones', 'doors'] as $list) {
        $count = count(designCatalogue()[$list]);
        foreach ((array) ($saved['names'][$list] ?? []) as $i => $pair) {
            $ar = is_string($pair[0] ?? null) ? trim($pair[0]) : '';
            $en = is_string($pair[1] ?? null) ? trim($pair[1]) : '';
            if (is_int($i) && $i >= 0 && $i < $count && $ar !== '' && $en !== '') {
                $base['names'][$list][$i] = [mb_substr($ar, 0, 60), mb_substr($en, 0, 60)];
            }
        }
        foreach ((array) ($saved['hidden'][$list] ?? []) as $i) {
            if (is_int($i) && $i >= 0 && $i < $count) {
                $base['hidden'][$list][] = $i;
            }
        }
        $base['hidden'][$list] = array_values(array_unique($base['hidden'][$list]));
    }
    foreach (['under_2', 'from_2'] as $band) {
        $amount = $saved['sliding'][$band] ?? null;
        if (is_numeric($amount) && $amount >= 0 && $amount < 100000) {
            $base['sliding'][$band] = $amount + 0;
        }
    }
    foreach (['glass', 'sliding'] as $price) {
        if (is_bool($saved['show'][$price] ?? null)) {
            $base['show'][$price] = $saved['show'][$price];
        }
    }
    return $base;
}

function designOptions(PDO $pdo): array
{
    try {
        $row = $pdo->prepare('SELECT setting_value FROM woodwork_settings WHERE setting_key = ?');
        $row->execute([DESIGN_OPTIONS_KEY]);
        return designClean(json_decode((string) $row->fetchColumn(), true));
    } catch (Throwable $error) {
        error_log('design_options: ' . get_class($error));
        return designDefaults();
    }
}

/** The shared limits in centimetres. $doors is getDoorDimensionLimits(), in metres. */
function designLimits(array $options, string $kind, array $doors): array
{
    $saved = $options['limits'][$kind];
    if ($saved !== null) {
        return $saved;
    }
    $door = $doors[$kind === 'interior-door' ? 'interior' : 'exterior'];
    $cm = static function ($metres): float {
        return round((float) $metres * 100, 3);
    };
    return [
        'width' => [$cm($door['width_min']), $cm($door['width_max'])],
        'height' => [$cm($door['height_min']), $cm($door['height_max'])],
    ];
}

/** The part of the shared limits the studio can draw, in whole centimetres as its fields need. */
function designStudioLimits(array $limits, string $kind): array
{
    $studio = [];
    foreach (designDrawn($kind) as $field => $drawn) {
        $min = max($drawn[0], (int) ceil($limits[$field][0]));
        $max = min($drawn[1], (int) floor($limits[$field][1]));
        // Limits entirely outside the drawing range cannot apply to a drawing.
        $studio[$field] = $min <= $max ? [$min, $max] : $drawn;
    }
    return $studio;
}

function designFinishName(array $options, string $list, int $i): array
{
    $row = designCatalogue()[$list][$i];
    return $options['names'][$list][$i] ?? [$row[0], $row[1]];
}

/** The saved rate a studio finish uses. Custom tones come after the catalogue. */
function designMapped(array $options, string $kind, string $field, int $i): string
{
    $map = $options['map'][$kind];
    return $map[$field][$i] ?? $map['custom'];
}

/**
 * Finishes the studio leaves out, per product: those hidden by an admin and
 * those whose saved option is hidden. A finish whose option was never saved stays.
 */
function designHiddenFinishes(array $options, array $pricing): array
{
    $hidden = [];
    foreach (['kitchen' => ['tone' => 'woods', 'stone' => 'stones'], 'closet' => ['tone' => 'woods'],
        'interior-door' => ['tone' => 'doors'], 'exterior-door' => ['tone' => 'doors']] as $kind => $fields) {
        $section = DESIGN_KINDS[$kind]['section'];
        foreach ($fields as $field => $list) {
            $group = designMapGroups($kind)[$field];
            $out = $options['hidden'][$list];
            foreach ($options['map'][$kind][$field] as $i => $key) {
                if (!empty($pricing[$section][$group][$key]['hidden'])) {
                    $out[] = $i;
                }
            }
            $out = array_values(array_unique($out));
            sort($out);
            $hidden[$kind][$field] = $out;
        }
    }
    return $hidden;
}

/** What the studio page receives. Never add a rate here: customers can read it. */
function designStudioSettings(PDO $pdo): array
{
    defined('ADMIN_SETTINGS') || define('ADMIN_SETTINGS', false);
    require_once __DIR__ . '/../admin/functions/pricing_functions.php';
    $options = designOptions($pdo);
    $doors = getDoorDimensionLimits($pdo);
    $limits = [];
    $defaults = [];
    foreach (DESIGN_KINDS as $kind => $info) {
        $limits[$kind] = designStudioLimits(designLimits($options, $kind, $doors), $kind);
        $defaults[$kind] = $options['defaults'][$kind] ?? new stdClass();
    }
    return [
        'limits' => $limits,
        'defaults' => $defaults,
        'names' => array_map(static function (array $names) {
            return (object) $names;
        }, $options['names']),
        'hidden' => designHiddenFinishes($options, designSavedPricing($pdo)),
        'mark' => $options['mark'],
    ];
}

/** The same watermark on the PDF files the server makes. */
function designMarkPdf(\Mpdf\Mpdf $pdf, array $mark): void
{
    $logo = dirname(__DIR__, 2) . '/assets/img/logo.png';
    $pdf->SetWatermarkText($mark['site'] . '  ' . implode('  ', $mark['phones']), 0.07);
    $pdf->watermark_font = 'dejavusanscondensed';
    $pdf->showWatermarkText = true;
    if (is_file($logo)) {
        $pdf->SetWatermarkImage($logo, 0.1, 'F');
        $pdf->showWatermarkImage = true;
    }
}

/**
 * Drawings saved since the watermark carry their own, ruled off by one dark line near the foot.
 * mPDF marks a page when it ends, so call this after adding the page.
 */
function designMarkPage(\Mpdf\Mpdf $pdf, string $jpeg = ''): void
{
    $own = false;
    $bitmap = $jpeg !== '' ? @imagecreatefromstring($jpeg) : false;
    if ($bitmap && imagesx($bitmap) === 960 && imagesy($bitmap) === 651) {
        $own = true;
        foreach ([60, 200, 480, 760, 900] as $x) {
            $own = $own && (imagecolorat($bitmap, $x, 611) >> 8 & 255) < 130;
        }
    }
    $pdf->showWatermarkText = !$own;
    $pdf->showWatermarkImage = !$own && $pdf->watermarkImage;
}

/**
 * The saved settings exactly as stored. getPricingSettings() fills gaps with
 * built-in defaults and may write them, so it must not be used for editing.
 */
function designSavedPricing(PDO $pdo): array
{
    $rows = $pdo->query("SELECT setting_key, setting_value FROM woodwork_settings WHERE setting_key IN ('pricing_all', 'woodwork_pricing')");
    $saved = $rows ? $rows->fetchAll(PDO::FETCH_KEY_PAIR) : [];
    $pricing = json_decode((string) ($saved['pricing_all'] ?? ''), true)
        ?: json_decode((string) ($saved['woodwork_pricing'] ?? ''), true);
    return is_array($pricing) ? $pricing : [];
}
