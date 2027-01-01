<?php
// Deploys to /woodwork/includes/calculator_page.php.
// The one page behind the four calculators. Each file in /woodwork/calculators/
// sets $calculator and includes this. It must run before any other output.
if (!isset($calculator)) {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/calculator_auth_bootstrap.php';
if (empty($wwCustomer['id'])) {
    http_response_code(403);
    exit;
}
require_once __DIR__ . '/calculator_pricing.php';
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');

$kind = $calculator;
designNoteUse($pdo, (int) $wwCustomer['id'], $kind);
$context = calculatorContext($pdo, $kind);
$options = $context['options'];
$catalogue = designCatalogue();
$groups = calculatorGroups($kind);
$names = calculatorSizeNames($kind);
$door = $kind === 'interior-door' || $kind === 'exterior-door';
$hidden = designHiddenFinishes($options, designSavedPricing($pdo))[$kind];
$phone = preg_replace('/\D/', '', $wwCustomer['phone']);
$known = trim($wwCustomer['full_name']) !== '' && preg_match('/^[79]\d{7}$/', $phone);

$e = static function ($text): string {
    return htmlspecialchars((string) $text, ENT_QUOTES, 'UTF-8');
};
$t = static function (string $ar, string $en) use ($e): string {
    return '<span lang="ar">' . $e($ar) . '</span><span lang="en">' . $e($en) . '</span>';
};
$asset = static function (string $path): string {
    $file = dirname(__DIR__, 2) . $path;
    return $path . '?v=' . (is_file($file) ? substr(hash_file('sha256', $file), 0, 12) : '1');
};
// Which studio finishes each saved option stands for, shown as colour dots.
$finishes = [];
$list = $door ? 'doors' : 'woods';
foreach (['tone' => ['material', $list], 'stone' => ['countertop', 'stones']] as $field => $to) {
    foreach ($options['map'][$kind][$field] ?? [] as $i => $key) {
        if (!in_array($i, $hidden[$field], true)) {
            $finishes[$to[0]][$key][] = [$catalogue[$to[1]][$i][2], designFinishName($options, $to[1], $i)];
        }
    }
}

$items = [];
$cards = static function (string $field) use ($context, $groups, $pdo, $e, $t, $finishes, &$items): string {
    $group = $groups[$field];
    $priced = $context['show'][$group['show']];
    $units = ['area' => $t('ر.ع / م²', 'OMR / m²'), 'door' => $t('ر.ع للباب', 'OMR per door'), 'each' => $t('ر.ع', 'OMR')];
    $html = '';
    foreach (calculatorItems($context, $field) as $key => $item) {
        $key = (string) $key;
        $dots = $finishes[$field][$key] ?? [];
        $items[$field][] = ['key' => $key, 'name' => $item['name'], 'colour' => $dots[0][0] ?? null]
            + ($field === 'size' ? ['width' => $item['width'], 'height' => $item['height']] : []);
        $photo = $group['photo'] !== '' ? calculatorPhoto($pdo, $group['photo'], $key) : null;
        $html .= '<label class="card' . ($photo ? ' pictured' : '') . '"><input type="' . ($group['many'] ? 'checkbox' : 'radio') . '" name="' . $field . '" value="' . $e($key) . '">'
            . ($photo ? '<img src="' . $e($photo) . '" alt="" loading="lazy">' : '')
            . '<span class="text"><b>' . $e($item['name']) . '</b>'
            . ($item['description'] !== '' ? '<small>' . $e($item['description']) . '</small>' : '')
            . ($field === 'size' && $key !== 'custom' && $item['width'] > 0 && $item['height'] > 0
                ? '<small><bdi dir="ltr">' . round($item['width'] * 100, 1) . ' × ' . round($item['height'] * 100, 1) . '</bdi> ' . $t('سم', 'cm') . '</small>' : '');
        if ($dots) {
            $html .= '<span class="dots">';
            foreach (array_slice($dots, 0, 8) as $dot) {
                $html .= '<i style="background:' . $e($dot[0]) . '" title="' . $e($dot[1][0] . ' / ' . $dot[1][1]) . '"></i>';
            }
            $html .= (count($dots) > 8 ? '<em>+' . (count($dots) - 8) . '</em>' : '') . '</span>';
        }
        // A price is printed only when the switches allow it. It never goes into an attribute.
        if ($priced && ($field !== 'size' || $item['price'] > 0)) {
            $html .= '<span class="price"><bdi>' . $e(rtrim(rtrim(number_format($item['price'], 3, '.', ','), '0'), '.')) . '</bdi> ' . $units[$group['unit']] . '</span>';
        }
        $html .= '</span></label>';
    }
    $title = '<legend>' . $t($group['ar'], $group['en']) . ($group['many'] ? ' <small>' . $t('اختياري', 'Optional') . '</small>' : '') . '</legend>';
    if ($html === '') {
        return $group['many'] ? '' : '<fieldset class="group" data-field="' . $field . '">' . $title . '<p class="note">' . $t('لا توجد خيارات متاحة الآن. تواصل معنا لإكمال الطلب.', 'No options are available now. Contact us to continue.') . '</p><p class="error" hidden></p></fieldset>';
    }
    return '<fieldset class="group" data-field="' . $field . '">' . $title . '<div class="cards">' . $html . '</div><p class="error" hidden></p></fieldset>';
};
$size = static function (string $field) use ($names, $t): string {
    return '<div class="size" data-field="' . $field . '"><label for="' . $field . '">' . $t($names[$field][0], $names[$field][1]) . '</label>'
        . '<div class="number"><input id="' . $field . '" name="' . $field . '" inputmode="' . ($field === 'doors' ? 'numeric' : 'decimal') . '" autocomplete="off" dir="ltr" aria-describedby="' . $field . '-hint ' . $field . '-error">'
        . ($field === 'doors' ? '' : '<span class="unit"></span>') . '</div><small class="hint" id="' . $field . '-hint"></small><p class="error" id="' . $field . '-error" hidden></p></div>';
};
$choice = static function (string $field, array $choices, string $ar, string $en) use ($t, $e): string {
    $html = '';
    foreach ($choices as $value => $name) {
        $html .= '<label><input type="radio" name="' . $field . '" value="' . $e($value) . '"><span>' . $t($name[0], $name[1]) . '</span></label>';
    }
    return '<fieldset class="group choice" data-field="' . $field . '"><legend>' . $t($ar, $en) . '</legend><div class="segments">' . $html . '</div><p class="error" hidden></p></fieldset>';
};

$steps = [
    ['المقاسات', 'Size'], ['الخامات', 'Materials'],
    $kind === 'exterior-door' ? ['التصميم والإضافات', 'Design and extras'] : ['الإضافات', 'Extras'], ['النتيجة', 'Result'],
];
$body = [1 => '', 2 => '', 3 => ''];
if (!$door) {
    $body[1] .= $choice('shape', ['straight' => ['مستقيم', 'Straight'], 'L' => ['L', 'L'], 'U' => ['U', 'U']], 'المخطط', 'Layout');
    $body[1] .= '<div class="sizes">' . $size('length') . $size('length2') . $size('length3') . $size('height') . '</div>';
    $depths = [];
    foreach (DESIGN_DEPTHS as $depth) {
        $depths[(string) ($depth / 100)] = [(string) $depth, (string) $depth];
    }
    $body[1] .= $choice('depth', $depths, 'العمق بالسنتيمتر', 'Depth in centimetres');
    if ($kind === 'kitchen') {
        $body[1] .= $choice('island', ['0' => ['بدون', 'None'], '1' => ['مع جزيرة', 'Include']], 'جزيرة', 'Island')
            . '<div class="sizes">' . $size('island_length') . $size('island_width') . '</div>';
    } else {
        $body[1] .= $choice('door', ['regular' => ['عادية', 'Regular'], 'glass' => ['زجاجية', 'Glass']], 'نوع الواجهة', 'Front type')
            . '<div class="sizes">' . $size('doors') . '</div>';
    }
} else {
    $sizes = '<div class="sizes">' . $size('width') . $size('height') . '</div>';
    $leaves = $choice('leaves', ['1' => ['ضلفة واحدة', 'One leaf'], '1.5' => ['ضلفة ونصف', 'One and a half'], '2' => ['ضلفتان', 'Two'], '3' => ['3', '3'], '4' => ['4', '4'], '5' => ['5', '5'], '6' => ['6', '6']], 'عدد الضلف', 'Door leaves');
    $body[1] = $kind === 'interior-door'
        ? $cards('size') . $sizes . $choice('type', ['normal' => ['مفصلي', 'Hinged'], 'sliding' => ['سحّاب', 'Sliding'], 'folding' => ['قابل للطي', 'Folding']], 'آلية الفتح', 'Opening') . $leaves
        : $sizes . $leaves;
}
foreach ($groups as $field => $group) {
    if ($field !== 'size') {
        $body[$group['step']] .= $cards($field);
    }
}
if (trim($body[3]) === '') {
    $body[3] = '<p class="note">' . $t('لا توجد إضافات متاحة لهذا المنتج. أكمل إلى النتيجة.', 'No extras are available for this product. Continue to the result.') . '</p>';
}
$data = [
    'kind' => $kind,
    'uid' => hash('sha256', 'c' . (int) $wwCustomer['id']),
    'limits' => $context['limits'],
    'defaults' => (object) $context['defaults'],
    'names' => $names,
    'items' => (object) $items,
    'groups' => array_map(static function (array $group): array {
        return ['title' => [$group['ar'], $group['en']], 'step' => $group['step'], 'many' => $group['many']];
    }, $groups),
    'studio' => ['limits' => designStudioLimits($context['limits'], $kind), 'map' => $options['map'][$kind], 'hidden' => $hidden, 'order' => $kind === 'closet' ? designClosetOrder() : null],
    // Which card a fitting from the drawing stands for. No amounts here.
    'links' => (object) array_map(static function (array $row): array {
        return array_slice($row[5], 0, 2);
    }, array_filter(designExtras($kind), static function (array $row): bool {
        return count($row[5]) === 3;
    })),
];
?><!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>حاسبة <?= $e(DESIGN_KINDS[$kind]['ar']) ?> | خشب سنديان</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&family=Outfit:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="<?= $asset('/assets/calculator.css') ?>">
<script>try{if(localStorage.lang==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr'}}catch{}</script>
</head><body>
<header class="bar"><a class="brand" href="/"><?= $t('خشب سنديان', 'Khashab Sindian') ?></a>
<nav aria-label="الحاسبات / Calculators"><?php foreach (DESIGN_KINDS as $key => $info) { ?><a href="<?= $key ?>.php"<?= $key === $kind ? ' aria-current="page"' : '' ?>><?= $t($info['ar'], $info['en']) ?></a><?php } ?></nav>
<div class="links"><a href="../studio.php?product=<?= $kind ?>" id="studio-link"><?= $t('استوديو التصميم', 'Design studio') ?></a><a href="../profile.php"><?= $t('ملفي وعروضي', 'My quotes') ?></a><button type="button" id="language">EN</button></div></header>
<main>
<section class="panel">
<h1><?= $t('حاسبة ' . DESIGN_KINDS[$kind]['ar'], DESIGN_KINDS[$kind]['en'] . ' calculator') ?></h1>
<ol class="steps"><?php foreach ($steps as $i => $name) { ?><li><button type="button" data-go="<?= $i + 1 ?>"><b><?= $i + 1 ?></b><?= $t($name[0], $name[1]) ?></button></li><?php } ?></ol>
<div class="attached" id="attached" hidden><p id="attached-text" role="status"></p><details><summary><?= $t('مواصفات الرسم', 'Drawing details') ?></summary><p id="attached-summary"></p></details>
<div><button type="button" id="attached-edit"><?= $t('عدّل التصميم في الاستوديو', 'Edit in the studio') ?></button><button type="button" id="attached-remove"><?= $t('أزل الرسم', 'Remove the drawing') ?></button></div></div>
<form id="calculator" novalidate>
<div class="step" data-step="1">
<div class="heading"><h2 tabindex="-1"><?= $t($steps[0][0], $steps[0][1]) ?></h2><fieldset class="units"><legend class="sr"><?= $t('وحدة القياس', 'Unit') ?></legend><label><input type="radio" name="unit" value="cm"><span><?= $t('سم', 'cm') ?></span></label><label><input type="radio" name="unit" value="m"><span><?= $t('متر', 'm') ?></span></label></fieldset></div>
<?= $body[1] ?></div>
<?php foreach ([2, 3] as $step) { ?>
<div class="step" data-step="<?= $step ?>" hidden><div class="heading"><h2 tabindex="-1"><?= $t($steps[$step - 1][0], $steps[$step - 1][1]) ?></h2></div>
<?= $body[$step] ?><?php if ($step === 2 && !$door) { ?><div id="decorCalc"></div><?php } ?></div>
<?php } ?>
<div class="step" data-step="4" hidden><div class="heading"><h2 tabindex="-1"><?= $t($steps[3][0], $steps[3][1]) ?></h2></div>
<?php if (!$known) { ?>
<fieldset class="group" id="contact"><legend><?= $t('بيانات التواصل', 'Contact details') ?></legend><div class="sizes">
<div class="size" data-field="customer_name"><label for="customer_name"><?= $t('الاسم', 'Name') ?></label><div class="number"><input id="customer_name" autocomplete="name" maxlength="100" value="<?= $e($wwCustomer['full_name']) ?>"></div><p class="error" hidden></p></div>
<div class="size" data-field="customer_phone"><label for="customer_phone"><?= $t('رقم الجوال', 'Mobile number') ?></label><div class="number"><input id="customer_phone" type="tel" inputmode="numeric" dir="ltr" maxlength="8" autocomplete="tel-national" value="<?= $e($phone) ?>"></div><p class="error" hidden></p></div></div></fieldset>
<?php } else { ?><input type="hidden" id="customer_name" value="<?= $e($wwCustomer['full_name']) ?>"><input type="hidden" id="customer_phone" value="<?= $e($phone) ?>"><?php } ?>
<div class="result" id="result" aria-live="polite" aria-busy="false"></div>
<p class="status" id="status" role="status"></p>
<div class="after" id="after" hidden>
<a class="button main" id="pdf" target="_blank" rel="noopener"><?= $t('افتح ملف PDF', 'Open the PDF') ?></a>
<a class="button" id="whatsapp" target="_blank" rel="noopener"><?= $t('أرسل للإدارة بالواتساب', 'Send to us on WhatsApp') ?></a>
<button class="button" type="button" id="print"><?= $t('اطبع', 'Print') ?></button>
<details id="mail"><summary class="button"><?= $t('أرسل للإدارة بالبريد', 'Send to us by email') ?></summary><label for="message"><?= $t('رسالتك (اختياري)', 'Your message (optional)') ?></label><textarea id="message" rows="3" maxlength="1000"></textarea><button class="button" type="button" id="send"><?= $t('أرسل البريد', 'Send email') ?></button></details>
</div></div>
</form>
<div class="actions"><button class="button" type="button" id="back"><?= $t('السابق', 'Back') ?></button><button class="button main" type="button" id="next"></button></div>
</section>
<aside class="live"><details id="live" open><summary><span id="brief"></span></summary>
<div class="board"><svg id="sketch" viewBox="0 0 420 300" role="img"></svg></div>
<h2><?= $t('ملخص اختياراتك', 'Your choices') ?></h2><dl id="summary"></dl></details>
<div class="try"><button class="button" type="button" id="open-studio"><?= $t('افتح هذه الاختيارات في الاستوديو', 'Open these choices in the studio') ?></button><div id="studio-note" role="status" hidden></div></div></aside>
</main>
<script type="application/json" id="data"><?= json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?></script>
<script src="<?= $asset('/assets/calculator.js') ?>"></script>
<?php if (!$door) { ?><script src="<?= $asset('/assets/decors.js') ?>"></script><script src="<?= $asset('/assets/decor-calc.js') ?>"></script><?php } ?>
</body></html>
