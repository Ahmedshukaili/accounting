<?php
// Deploys to /acounting/woodwork/includes/studio_request_pdf18.php. One PDF for
// management: the calculator's price for a requested design, its drawings and parts.
// Load it after studio_requests18.php, studio_estimate18.php and studio_quotes18.php.
// PHP 7.1 syntax, like the other files.
declare(strict_types=1);
if (!defined('SINDIAN_STUDIO_REQUESTS') || SINDIAN_STUDIO_REQUESTS !== true
    || !defined('SINDIAN_STUDIO_ADMIN') || SINDIAN_STUDIO_ADMIN !== true) {
    http_response_code(403);
    exit;
}

/**
 * How many doors one wardrobe run has when they match its units: all of them, and
 * the sliding ones. Mirrors leaves18.js.
 *
 * @return array{0: int, 1: int}
 */
function studioRequestDoors(array $units, float $length): array
{
    $n = count($units);
    if ($n < 1 || $n > 10 || $length <= 0) {
        return [0, 0];
    }
    $wide = [];
    foreach ($units as $unit) {
        $wide[] = is_int($unit['w18'] ?? null) ? $unit['w18'] : 0;
    }
    // The studio saves whole widths that fill the run, or none at all.
    if (min($wide) <= 0 || abs(array_sum($wide) - $length) > 0.01) {
        $wide = array_fill(0, $n, $length / $n);
    }
    $groups = [];
    foreach ($units as $j => $unit) {
        $slide = is_array($unit) && ($unit['slide18'] ?? 0) === 1;
        $last = count($groups) - 1;
        if ($last >= 0 && $groups[$last]['slide'] === $slide) {
            $groups[$last]['units'][] = $j;
        } else {
            $groups[] = ['slide' => $slide, 'units' => [$j]];
        }
    }
    $all = 0;
    $sliding = 0;
    foreach ($groups as $group) {
        $sizes = [];
        foreach ($group['units'] as $j) {
            $sizes[] = $wide[$j];
        }
        if ($group['slide'] && array_sum($sizes) >= 120 - 1e-6) {
            $panels = studioRequestPanels($sizes);
            $all += $panels;
            $sliding += $panels;
            continue;
        }
        foreach ($group['units'] as $j) {
            $w = $wide[$j];
            $asked = is_array($units[$j]) ? $units[$j]['doors18'] ?? 0 : 0;
            $all += $w > 60 + 1e-6 ? (int) ceil($w / 60 - 1e-6) : ($w >= 45 - 1e-6 && $asked === 2 ? 2 : 1);
        }
    }
    return [$all, $sliding];
}

/** Sliding panels over neighbouring units: one each when they suit it, else the count closest to 90 cm panels on the dividers. */
function studioRequestPanels(array $sizes): int
{
    if (count($sizes) > 1 && min($sizes) >= 60 - 1e-6 && max($sizes) <= 120 + 1e-6 && max($sizes) - min($sizes) <= 25 + 1e-6) {
        return count($sizes);
    }
    $total = array_sum($sizes);
    $edges = [];
    $at = 0;
    foreach ($sizes as $size) {
        $edges[] = $at += $size;
    }
    $from = max(2, (int) ceil($total / 120 - 1e-6));
    $to = max($from, (int) floor($total / 60 + 1e-6));
    $best = $from;
    $price = INF;
    for ($k = $from; $k <= $to; $k++) {
        $miss = 0;
        for ($n = 1; $n < $k; $n++) {
            $met = false;
            foreach ($edges as $edge) {
                $met = $met || abs($edge - $n * $total / $k) < 0.6;
            }
            $miss += $met ? 0 : 1;
        }
        $cost = $miss / ($k - 1) + abs($total / $k - 90) / 60;
        if ($cost < $price - 1e-6) {
            $best = $k;
            $price = $cost;
        }
    }
    return $best;
}

/**
 * The estimate's input, worked out from the saved drawing. Mirrors suite.js, plan.js, leaves18.js and fronts18.js.
 * Only the fitting counts (extras18.js) come ready from the customer's browser, and never an amount.
 * Management sees them beside the drawing, and prepares the quote from its own studio.
 */
function studioRequestDesign(string $kind, array $state): array
{
    $int = static function (string $field) use ($state): int {
        return is_int($state[$field] ?? null) ? $state[$field] : 0;
    };
    $state['extras'] = $state['extras18'] ?? null;
    if ($kind === 'kitchen') {
        $state['lengths'] = array_slice([$int('w'), $int('b'), $int('c')], 0, max(1, min(3, $int('shape') + 1)));
        return $state;
    }
    if ($kind !== 'closet') {
        $w = $int('w');
        $state['thick'] = $kind === 'exterior-door' && ($state['custom16']['thick'] ?? 0) === 1 ? 1 : 0;
        $state['leaves'] = $kind === 'exterior-door' ? ($w >= 180 ? 2 : ($w >= 160 ? 1.5 : 1)) : ($w > 120 ? 2 : 1);
        return $state;
    }
    $shape = $state['shape'] ?? '';
    $runs = $shape === 'U' ? 3 : ($shape === 'L' ? 2 : 1);
    $state['lengths'] = array_slice([$int('w'), $int('w2'), $int('w3')], 0, $runs);
    $net = $state['lengths'];
    if ($shape === 'L') {
        // The corner takes the same length off both runs, and doors fill what is left.
        $gap = in_array($state['gap'] ?? null, [5, 8, 10], true) ? $state['gap'] : 5;
        $corner = in_array($state['corner'] ?? null, [0, 1, 2, 3], true) ? $state['corner'] : 1;
        $reserve = $int('depth') + [0, 32, 45, 40][$corner] + $gap;
        if (min($net) < $reserve + 40) {
            $reserve = $int('depth') + $gap;
        }
        $net = [$net[0] - $reserve, $net[1] - $reserve];
    }
    $glass = ($state['door'] ?? '') === 'glass';
    $total = array_sum($net);
    $mirror = ($state['custom16']['mirror'] ?? 0) === 2;
    $fitted = ($state['fit18'] ?? 0) === 1;
    $state['fronts'] = [];
    $state['doors18'] = [0, 0];
    $before = 0;
    foreach ($net as $i => $length) {
        $sliding = 0;
        if ($fitted) {
            list($count, $sliding) = studioRequestDoors(is_array($state['runs'][$i] ?? null) ? array_values($state['runs'][$i]) : [], (float) $length);
        } elseif ($glass) {
            $extra = $int('glass') - $runs;
            $count = $total > 0 ? 1 + (int) floor(($before + $length) * $extra / $total) - (int) floor($before * $extra / $total) : 0;
        } else {
            $count = (int) ceil($length / 55);
        }
        $before += $length;
        $count = min($count, 20);
        $state['doors18'][0] += $count - $sliding;
        $state['doors18'][1] += $sliding;
        $state['fronts'][$i] = [];
        for ($j = 0; $j < $count; $j++) {
            $own = $state['front18'][$i][$j] ?? null;
            $state['fronts'][$i][] = in_array($own, [0, 1, 2], true) ? $own
                : ($mirror && $j === intdiv($count - 1, 2) ? 1 : ($glass ? 2 : 0));
        }
    }
    if ($fitted && $glass) {
        $state['glass'] = array_sum($state['doors18']);
    }
    $state['tint'] = $state['custom16']['tint'] ?? 0;
    return $state;
}

/** Which saved calculator option each cost line used: line key => name. */
function studioRequestBasis(string $kind, array $design, array $rates): array
{
    $options = $rates['design'];
    $map = $options['map'][$kind];
    $tone = (int) ($design['tone'] ?? 0);
    if ($kind === 'closet') {
        $tone = designClosetOrder()[$tone] ?? 99;
    }
    $used = [['material', 'materials', designMapped($options, $kind, 'tone', $tone)]];
    if ($kind === 'kitchen') {
        $used[0][0] = 'cabinets';
        $used[] = ['island', 'materials', $used[0][2]];
        $used[] = ['countertop', 'countertops', $map['stone'][(int) ($design['stone'] ?? 0)] ?? ''];
    } elseif ($kind === 'exterior-door') {
        $used[] = ['design', 'designs', $map['look'][(int) ($design['look'] ?? 0)] ?? ''];
        $used[] = ['thickness', 'thicknesses', $map[($design['thick'] ?? 0) === 1 ? 'thick3' : 'thickness']];
    } else {
        $used[] = ['finish', 'finishes', $map['finish']];
        if ($kind === 'interior-door') {
            $used[] = ['carving', 'features', $map['look'][(int) ($design['look'] ?? 0)] ?? ''];
        }
    }
    $names = [];
    foreach ($used as list($line, $group, $key)) {
        $name = $rates[DESIGN_KINDS[$kind]['section']][$group][$key]['name'] ?? '';
        $names[$line] = is_string($name) ? $name : '';
    }
    // A saved sample price replaces the tone or stone rate, so the PDF should name that sample.
    $sources = ['egger' => 'إيجر', 'edc26' => 'دانوب', 'medad' => 'مداد', 'hijazi' => 'حجازي'];
    $sourceName = static function ($saved) use ($sources): string {
        $source = is_array($saved) ? (string) ($saved['source'] ?? '') : '';
        return $sources[$source] ?? '';
    };
    if ($kind === 'closet' && studioEstimate18DecorPrice($design, 'decor', 'closet', $options) !== null) {
        $names['material'] = $sourceName($design['custom16']['decor'] ?? null);
    }
    if ($kind === 'kitchen') {
        $parts = [];
        if (studioEstimate18DecorPrice($design, 'decor', 'kitchen', $options) !== null) {
            $parts[] = $sourceName($design['custom16']['decor'] ?? null);
        }
        if (studioEstimate18DecorPrice($design, 'upperDecor', 'kitchen', $options) !== null) {
            $parts[] = $sourceName($design['custom16']['upperDecor'] ?? null);
        }
        $parts = array_values(array_unique(array_filter($parts)));
        if ($parts) {
            $names['cabinets'] = implode('، ', $parts);
            if (studioEstimate18DecorPrice($design, 'decor', 'kitchen', $options) !== null) {
                $names['island'] = $parts[0];
            }
        }
        if (studioEstimate18DecorPrice($design, 'worktopDecor', 'worktop', $options) !== null) {
            $names['countertop'] = $sourceName($design['custom16']['worktopDecor'] ?? null);
        }
    }
    if ($kind === 'interior-door' || $kind === 'exterior-door') {
        $group = $kind === 'interior-door' ? 'interior_wood' : 'exterior_wood';
        if (studioEstimate18DoorPrice($design, 'doorWood', $group, $options) !== null) {
            $code = (string) ($design['custom16']['doorWood'] ?? '');
            foreach (studioEstimate18Catalog('doors/catalog.json') as $row) {
                if (is_array($row) && ($row['code'] ?? null) === $code) {
                    $names['material'] = (string) ($row['name_ar'] ?? $code);
                    break;
                }
            }
        }
    }
    if ($kind === 'interior-door' && studioEstimate18DoorPrice($design, 'doorCore', 'interior_core', $options) !== null) {
        $code = (string) ($design['custom16']['doorCore'] ?? '');
        foreach (studioEstimate18Catalog('doors/catalog.json') as $row) {
            if (is_array($row) && ($row['code'] ?? null) === $code) {
                $names['core'] = (string) ($row['name_ar'] ?? $code);
                break;
            }
        }
    }
    return $names;
}

/**
 * The price at the time of the request. It is stored once, so a later rate change
 * does not alter it. A missing rate is not stored: the next PDF tries again.
 * The total is a whole rial, rounded from the exact sum as the calculator does.
 *
 * @return array{lines: array, total: float, code: string, date: string}
 */
function studioRequestPrice(PDO $pdo, array $request): array
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS studio_request_prices (
        request_id INT NOT NULL PRIMARY KEY,
        price TEXT NOT NULL,
        created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $find = $pdo->prepare('SELECT price, created_at FROM studio_request_prices WHERE request_id = ?');
    $find->execute([(int) $request['id']]);
    $row = $find->fetch(PDO::FETCH_ASSOC);
    $find->closeCursor();
    $price = $row ? json_decode($row['price'], true) : null;
    if (is_array($price)) {
        return $price + ['code' => '', 'date' => $row['created_at']];
    }
    $now = gmdate('Y-m-d H:i:s');
    try {
        $rates = studioEstimate18Rates($pdo);
        $state = json_decode((string) $request['state'], true);
        $design = studioRequestDesign($request['kind'], is_array($state) ? $state : []);
        $estimate = studioEstimate18($request['kind'], $design, $rates);
    } catch (StudioEstimateUnavailable $error) {
        return ['lines' => [], 'total' => 0.0, 'code' => $error->getMessage(), 'date' => $now];
    }
    $basis = studioRequestBasis($request['kind'], $design, $rates);
    $lines = [];
    foreach ($estimate['lines'] as $line) {
        if ($line['key'] !== 'size' || (float) $line['amount'] !== 0.0) {
            $lines[] = ['details' => ($line['details'] ?? '') ?: ($basis[$line['key']] ?? '')] + $line;
        }
    }
    $whole = floor($estimate['total']);
    $price = ['lines' => studioQuoteLines($lines), 'total' => $estimate['total'] - $whole >= 0.5 ? $whole + 1 : $whole];
    $pdo->prepare('INSERT IGNORE INTO studio_request_prices (request_id, price, created_at) VALUES (?, ?, ?)')
        ->execute([(int) $request['id'], json_encode($price, JSON_UNESCAPED_UNICODE), $now]);
    return $price + ['code' => '', 'date' => $now];
}

/** The choices that set the size and look. The saved summary lists the rest. */
function studioRequestSpecs(string $kind, array $design, array $options): array
{
    $list = designCatalogue();
    $finish = static function (string $name, $i) use ($options, $list): string {
        $i = is_int($i) ? $i : 0;
        return isset($list[$name][$i]) ? designFinishName($options, $name, $i)[0] : 'لون أضافه العميل';
    };
    $cm = static function ($value): string {
        return implode(' + ', (array) $value) . ' سم';
    };
    if ($kind === 'kitchen' || $kind === 'closet') {
        $shape = $design['shape'] ?? 0;
        $rows = [
            'المخطط' => ['straight' => 'مستقيم', 'L' => 'حرف L', 'U' => 'حرف U'][is_int($shape) ? ['straight', 'L', 'U'][$shape] ?? '' : $shape] ?? '',
            'أطوال الأضلاع' => $cm($design['lengths']), 'الارتفاع' => $cm($design['h'] ?? ''), 'العمق' => $cm($design['depth'] ?? ''),
        ];
        if ($kind === 'kitchen') {
            return $rows + ['لون الخزائن' => $finish('woods', $design['tone'] ?? 0), 'لون الخزائن العلوية' => $finish('woods', $design['upper'] ?? $design['tone'] ?? 0),
                'سطح العمل' => $finish('stones', $design['stone'] ?? 0),
                'الجزيرة' => ($design['island'] ?? 0) === 1 ? $design['il'] . ' × ' . $design['iw'] . ' سم' : 'بدون'];
        }
        $doors = array_count_values(array_merge(...$design['fronts']));
        $names = [];
        foreach (['خشب', 'مرآة', 'زجاج'] as $front => $name) {
            if (!empty($doors[$front])) {
                $names[] = $name . ' ' . $doors[$front];
            }
        }
        $system = [];
        foreach (['بمفصلات', 'سحّاب'] as $type => $name) {
            if (!empty($design['doors18'][$type])) {
                $system[] = $name . ' ' . $design['doors18'][$type];
            }
        }
        return $rows + ['اللون' => $finish('woods', designClosetOrder()[$design['tone'] ?? 0] ?? 99),
            'نظام الأبواب' => implode('، ', $system), 'واجهات الأبواب' => implode('، ', $names)];
    }
    return ['العرض' => $cm($design['w'] ?? ''), 'الارتفاع' => $cm($design['h'] ?? ''),
        'آلية الفتح' => ($design['type'] ?? 0) === 1 ? 'سحّاب' : 'مفصلي',
        'عدد الضلف' => ['1' => 'ضلفة واحدة', '1.5' => 'ضلفة ونصف', '2' => 'ضلفتان'][(string) $design['leaves']],
        'الخشب' => $finish('doors', $design['tone'] ?? 0), 'التصميم' => $list['patterns'][$design['look'] ?? 0][0] ?? ''];
}

/** The same company details as the quotation PDF. */
function studioRequestCompany(PDO $pdo): array
{
    $company = ['name' => '', 'address' => '', 'phone' => '', 'email' => '', 'logo' => ''];
    $root = dirname(__DIR__, 2) . '/';
    try {
        $row = $pdo->query('SELECT company_details, logo FROM settings WHERE id = 1 LIMIT 1')->fetch(PDO::FETCH_ASSOC) ?: [];
        $saved = json_decode((string) ($row['company_details'] ?? ''), true) ?: [];
        $company['name'] = (string) ($saved['ar']['company_name'] ?? $saved['en']['company_name'] ?? '');
        $company['address'] = (string) ($saved['ar']['address'] ?? $saved['en']['address'] ?? '');
        $company['phone'] = (string) ($saved['phone'] ?? $saved['mobile'] ?? $saved['whatsapp'] ?? '');
        $company['email'] = (string) ($saved['email'] ?? '');
        $company['logo'] = trim((string) ($row['logo'] ?? ''));
    } catch (Throwable $error) {
        $company['logo'] = '';
    }
    foreach (['name', 'address', 'phone', 'email'] as $field) {
        $company[$field] = trim($company[$field]) !== '' ? trim($company[$field]) : studioRequestSetting($pdo, 'company_' . $field);
    }
    $company['name'] = $company['name'] !== '' ? $company['name'] : 'خشب سنديان';
    foreach ([$company['logo'], studioRequestSetting($pdo, 'pdf_logo'), 'assets/img/logo.png'] as $path) {
        if ($path !== '' && is_file($root . ltrim($path, '/'))) {
            $company['logo'] = $root . ltrim($path, '/');
            return $company;
        }
    }
    $site = dirname(__DIR__, 3) . '/assets/img/logo.png';
    $company['logo'] = is_file($site) ? $site : '';
    return $company;
}

function studioRequestPdfName(array $request): string
{
    return 'drawings-' . preg_replace('/[^A-Za-z0-9\-]/', '', $request['reference']) . '.pdf';
}

/** The PDF as bytes. Every drawing gets its own landscape page. */
function studioRequestPdf(PDO $pdo, array $request): string
{
    require_once dirname(__DIR__, 2) . '/vendor/autoload.php';
    require_once dirname(__DIR__, 3) . '/woodwork/includes/design_options.php';
    $e = static function ($text): string {
        return htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    };
    $price = studioRequestPrice($pdo, $request);
    $state = json_decode((string) $request['state'], true);
    $design = studioRequestDesign($request['kind'], is_array($state) ? $state : []);
    $company = studioRequestCompany($pdo);
    $colour = studioRequestSetting($pdo, 'pdf_primary_color');
    $colour = preg_match('/^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/D', $colour) ? $colour : '#342218';
    $currency = studioRequestSetting($pdo, 'currency_symbol') ?: 'ر.ع.';
    $money = static function (float $amount) use ($e, $currency): string {
        return number_format($amount, 2) . ' ' . $e($currency);
    };
    $day = static function (string $utc): string {
        return (new DateTime($utc, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('Asia/Muscat'))->format('Y-m-d');
    };
    $pairs = static function (array $rows) use ($e): string {
        $html = '';
        foreach (array_chunk(array_filter($rows, 'strlen'), 2, true) as $pair) {
            $html .= '<tr>';
            foreach ($pair as $name => $value) {
                $html .= '<td class="k">' . $e($name) . '</td><td' . (count($pair) === 1 ? ' colspan="3"' : '') . '>' . $e($value) . '</td>';
            }
            $html .= '</tr>';
        }
        return '<table class="pairs">' . $html . '</table>';
    };

    $contact = implode(' · ', array_filter([$company['address'], $company['phone'], $company['email']], 'strlen'));
    $html = '<style>
body{color:#342218;font-size:10.5pt;line-height:1.45}
.head td{vertical-align:middle}
h1{font-size:16pt;margin:5mm 0 3mm;color:' . $colour . '}h2{font-size:12pt;margin:5mm 0 2mm;color:' . $colour . '}
table{width:100%;border-collapse:collapse}.pairs td{padding:1.7mm 2.5mm;border:0.2mm solid #e3d8c6;width:33%}.pairs .k{width:17%;background-color:#f6f2ea;color:#6b5846}
.cost th{background-color:' . $colour . ';color:#fff;padding:2mm 2.5mm;text-align:right;font-weight:bold}.cost td{padding:2mm 2.5mm;border-bottom:0.2mm solid #e3d8c6}
.cost .sum td{background-color:#f6f2ea;font-weight:bold;font-size:12pt}.missing{color:#8d2b18}
.note{font-size:9pt;color:#6b5846}.box{padding:3mm;background-color:#fdf3f0;color:#8d2b18}
</style><table class="head"><tr>' . ($company['logo'] !== '' ? '<td style="width:24mm"><img src="' . $e($company['logo']) . '" style="max-width:20mm;max-height:20mm"></td>' : '')
        . '<td><span style="font-size:16pt;font-weight:bold;color:' . $colour . '">' . $e($company['name']) . '</span><br><span style="font-size:9pt;color:#6b5846">' . $e($contact) . '</span></td></tr></table>'
        . '<h1>طلب لوحات · ' . $e(STUDIO_REQUEST_KINDS[$request['kind']][0]) . '</h1>'
        . $pairs(['العميل' => $request['customer_name'] ?: 'عميل', 'الجوال' => (string) $request['customer_phone'],
            'المرجع' => $request['reference'], 'التاريخ' => $day($request['created_at']), 'التصميم' => $request['title']])
        . '<h2>سعر الحاسبة</h2>';

    if ($price['code'] !== '') {
        $html .= '<div class="box">تعذّر حساب السعر لهذا التصميم: ' . (strpos($price['code'], 'missing') === 0
            ? 'أحد الأسعار غير محفوظ في إعدادات الحاسبات. أضفه ثم افتح ملف PDF من قائمة الطلبات.'
            : 'المقاسات أو الخيارات خارج ما تحسبه الحاسبة.') . '</div>';
    } else {
        $open = false;
        $html .= '<table class="cost"><thead><tr><th>البند</th><th>الأساس</th><th style="width:38mm">المبلغ</th></tr></thead><tbody>';
        foreach ($price['lines'] as $line) {
            $open = $open || $line['amount'] === null;
            $html .= '<tr><td>' . $e($line['item']) . '</td><td>' . $e($line['details']) . '</td><td>'
                . ($line['amount'] === null ? '<span class="missing">بلا سعر محفوظ</span>' : (!empty($line['included']) ? 'ضمن السعر' : $money((float) $line['amount']))) . '</td></tr>';
        }
        $html .= '<tr class="sum"><td colspan="2">' . ($open ? 'الإجمالي بدون البنود التي بلا سعر' : 'الإجمالي') . '</td><td>'
            . $money((float) $price['total']) . '</td></tr></tbody></table>'
            . '<p class="note">محسوب بأسعار الحاسبات في <bdo dir="ltr">' . $day($price['date']) . '</bdo>، والإجمالي مقرّب إلى أقرب ريال كما تعرضه الحاسبة. تقدير قبل المعاينة، وليس عرض سعر معتمداً.</p>';
    }
    $html .= '<h2>المواصفات</h2>' . $pairs(studioRequestSpecs($request['kind'], $design, designOptions($pdo)));
    if (trim($request['summary']) !== '') {
        $rows = [];
        $rest = [];
        foreach (explode("\n", $request['summary']) as $line) {
            $parts = explode(': ', $line, 2);
            if (count($parts) === 2 && mb_strlen($line) <= 60 && !isset($rows[$parts[0]])) {
                $rows[$parts[0]] = $parts[1];
            } elseif (trim($line) !== '') {
                $rest[] = $e($line);
            }
        }
        $html .= '<h2>تفاصيل اختارها العميل</h2>' . ($rows ? $pairs($rows) : '') . ($rest ? '<p class="note">' . implode('<br>', $rest) . '</p>' : '');
    }

    $config = ['mode' => 'utf-8', 'format' => 'A4', 'margin_left' => 14, 'margin_right' => 14, 'margin_top' => 13, 'margin_bottom' => 15, 'margin_footer' => 6, 'default_font' => 'xbriyaz'];
    $fonts = dirname(__DIR__) . '/templates/assets/fonts';
    if (is_file($fonts . '/Tajawal-Medium.ttf') && is_file($fonts . '/Tajawal-Bold.ttf')) {
        $config['fontDir'] = array_merge((new \Mpdf\Config\ConfigVariables())->getDefaults()['fontDir'], [$fonts]);
        $config['fontdata'] = (new \Mpdf\Config\FontVariables())->getDefaults()['fontdata']
            + ['tajawal' => ['R' => 'Tajawal-Medium.ttf', 'B' => 'Tajawal-Bold.ttf', 'useOTL' => 0xFF, 'useKashida' => 75]];
        $config['default_font'] = 'tajawal';
    }
    $pdf = new \Mpdf\Mpdf($config);
    $pdf->SetDirectionality('rtl');
    $pdf->SetTitle('طلب لوحات ' . $request['reference']);
    $mark = designOptions($pdo)['mark'];
    designMarkPdf($pdf, $mark);
    $pdf->SetHTMLFooter('<table style="width:100%;font-size:8.5pt;color:#6b5846"><tr><td style="width:30%">' . $e($request['reference']) . '</td><td style="text-align:center"><bdo dir="ltr">'
        . $e(implode(' · ', array_merge([$mark['site']], $mark['phones']))) . '</bdo></td><td style="width:30%;text-align:left">{PAGENO} / {nbpg}</td></tr></table>');
    $pdf->WriteHTML($html);

    $views = $pdo->prepare('SELECT label, image FROM studio_request_views WHERE request_id = ? ORDER BY position');
    $views->execute([(int) $request['id']]);
    foreach ($views->fetchAll(PDO::FETCH_ASSOC) as $i => $view) {
        // Redrawn, so nothing a browser hid inside the file reaches the PDF.
        $bitmap = @imagecreatefromstring((string) base64_decode($view['image'], true));
        if (!$bitmap) {
            continue;
        }
        ob_start();
        imagejpeg($bitmap, null, 90);
        $pdf->imageVars['drawing' . $i] = ob_get_clean();
        $scale = min(269 / imagesx($bitmap), 162 / imagesy($bitmap));
        $size = 'width:' . round(imagesx($bitmap) * $scale, 1) . 'mm;height:' . round(imagesy($bitmap) * $scale, 1) . 'mm';
        $pdf->AddPage('L');
        designMarkPage($pdf, $pdf->imageVars['drawing' . $i]);
        $pdf->WriteHTML('<h2 style="margin:0 0 3mm">' . $e($view['label'] ?: 'لوحة ' . ($i + 1)) . '</h2>'
            . '<div style="text-align:center"><img src="var:drawing' . $i . '" style="' . $size . '"></div>');
    }
    $pdf->AddPage('P');
    designMarkPage($pdf);
    $parts = studioRequestParts($pdo, (int) $request['id']);
    $table = '<h2 style="margin:0 0 3mm">جدول القطع · للإدارة فقط</h2>';
    if (!$parts) {
        $table .= '<div class="box">لم يُحفظ جدول القطع مع هذا الطلب. افتح التصميم في استوديو الإدارة لتراه.</div>';
    } else {
        $table .= '<p class="note">المقاس بالسنتيمتر: العرض × الارتفاع × العمق. الرموز مطابقة للوحات في هذا الملف، ولا تظهر في نسخة العميل.</p>'
            . '<table class="cost"><thead><tr><th style="width:15mm">الرمز</th><th>القطعة</th><th style="width:36mm">المقاس</th><th>التشطيب</th><th>التجهيز</th></tr></thead><tbody>';
        foreach ($parts as $part) {
            $table .= '<tr><td><b>' . $e($part[0]) . '</b></td><td>' . $e($part[1]) . '</td><td><bdo dir="ltr">' . $e($part[2]) . '</bdo></td><td>'
                . $e($part[3]) . '</td><td>' . $e($part[4]) . '</td></tr>';
        }
        $table .= '</tbody></table>';
    }
    $pdf->WriteHTML($table);
    return $pdf->Output('', 'S');
}
