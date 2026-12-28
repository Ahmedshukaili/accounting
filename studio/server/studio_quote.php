<?php
// Deploys to /acounting/woodwork/studio_quote.php. Management prepares a quote
// from a drawing request here. The customer sees nothing until it is approved.
declare(strict_types=1);
require_once __DIR__ . '/../config/db_connect.php';
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}
header('Cache-Control: private, no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
$json = $post && ($_SERVER['HTTP_X_SINDIAN_STUDIO'] ?? '') === '1';

function studioQuoteReply(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    if ($json) {
        studioQuoteReply(403, ['success' => false, 'code' => 'forbidden']);
    }
    if ($post || isset($_GET['image'])) {
        http_response_code(403);
        exit;
    }
    header('Location: ../index.php');
    exit;
}
if (empty($_SESSION['studio_requests_token'])) {
    $_SESSION['studio_requests_token'] = bin2hex(random_bytes(16));
}
$token = (string) $_SESSION['studio_requests_token'];
$admin = (int) $_SESSION['user_id'];
session_write_close();

define('SINDIAN_STUDIO_REQUESTS', true);
define('SINDIAN_STUDIO_ADMIN', true);
require_once __DIR__ . '/includes/studio_requests18.php';
require_once __DIR__ . '/includes/studio_quotes18.php';

if ($json) {
    if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
        studioQuoteReply(403, ['success' => false, 'code' => 'forbidden']);
    }
    require_once __DIR__ . '/includes/studio_estimate18.php';
    $limit = 8 * 1024 * 1024;
    $raw = (string) file_get_contents('php://input', false, null, 0, $limit + 1);
    try {
        $input = strlen($raw) <= $limit ? json_decode($raw, true, 14) : null;
        unset($raw);
        $design = studioRequestInput($input);
        studioQuoteTables($pdo);
        // Without a price from the calculator, management fills the amounts in.
        $lines = [['item' => STUDIO_REQUEST_KINDS[$design['kind']][0], 'details' => '', 'amount' => null]];
        $code = '';
        try {
            $rates = studioEstimate18Rates($pdo);
            $estimate = studioEstimate18($design['kind'], is_array($input['design'] ?? null) ? $input['design'] : [], $rates);
            $lines = studioQuoteLines($estimate['lines']) ?: $lines;
            // Door codes belong to the workshop. The customer receives these lines.
            foreach ($lines as $i => $line) {
                $lines[$i]['details'] = (string) preg_replace('/^[ABC]F\d+(?: [ABC]F\d+)*$/D', '', $line['details']);
            }
        } catch (StudioEstimateUnavailable $error) {
            $code = substr($error->getMessage(), 0, 80);
        }
        $id = studioQuoteCreate($pdo, (int) ($input['request'] ?? 0), $admin, $design, $lines, $code);
    } catch (StudioRequestInvalid $error) {
        studioQuoteReply(422, ['success' => false, 'code' => $error->getMessage()]);
    } catch (Throwable $error) {
        error_log('studio_quote: ' . get_class($error) . ' ' . $error->getCode());
        studioQuoteReply(503, ['success' => false, 'code' => 'unavailable']);
    }
    studioQuoteReply(200, ['success' => true, 'id' => $id]);
}

studioQuoteTables($pdo);
if (isset($_GET['image'])) {
    $stmt = $pdo->prepare('SELECT image FROM studio_quote_views WHERE quote_id = ? AND position = ?');
    $stmt->execute([(int) $_GET['image'], (int) ($_GET['n'] ?? 0)]);
    $image = base64_decode((string) $stmt->fetchColumn(), true);
    if (!$image) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: image/jpeg');
    header('Cache-Control: private, max-age=3600');
    echo $image;
    exit;
}

$quote = studioQuoteLoad($pdo, (int) ($_GET['id'] ?? 0));
if (!$quote) {
    header('Location: studio_requests.php');
    exit;
}
$id = (int) $quote['id'];
$message = '';
$problems = [
    'amount' => 'اكتب المبلغ بالأرقام فقط، مثل 1250 أو 1250.50.',
    'lines' => 'الحد الأعلى ' . STUDIO_QUOTE_LINES . ' بندًا في العرض الواحد.',
    'empty' => 'أضف بندًا واحدًا على الأقل قبل الاعتماد.',
    'unnamed' => 'اكتب اسمًا لكل بند قبل الاعتماد.',
    'unpriced' => 'يوجد بند بلا سعر. اكتب سعره أو احذفه قبل الاعتماد.',
    'total' => 'يجب أن يكون الإجمالي بعد الخصم أكبر من صفر.',
    'stale' => 'تغيّرت هذه المسودة في نافذة أخرى، فلم تُحفظ تعديلاتك هنا. أعد فتح الصفحة لترى آخر نسخة.',
];
$shown = ['lines' => $quote['lines'], 'discount' => (float) $quote['discount'] > 0 ? $quote['discount'] : '', 'note' => $quote['note']];
if ($post) {
    if (!hash_equals($token, is_string($_POST['token'] ?? null) ? $_POST['token'] : '')) {
        http_response_code(403);
        exit;
    }
    $action = (string) ($_POST['action'] ?? '');
    try {
        if ($action === 'revise' && $quote['status'] === 'approved') {
            $id = studioQuoteRevise($pdo, $quote, $admin);
        } elseif ($action === 'save' || $action === 'approve') {
            $form = studioQuoteForm($_POST);
            if ($action === 'save') {
                studioQuoteSave($pdo, $quote, (int) ($_POST['revision'] ?? 0), $form);
            } else {
                $reference = studioQuoteApprove($pdo, $quote, (int) ($_POST['revision'] ?? 0), $form, $admin);
                // The quote is already in the customer's account, so a mail failure is only noted.
                try {
                    $mailed = studioQuoteNotify($pdo, $quote, $reference);
                } catch (Throwable $error) {
                    $mailed = false;
                    error_log('studio_quote mail: ' . get_class($error));
                }
            }
        }
        header('Location: studio_quote.php?id=' . $id . ($action === 'save' ? '&saved=1' : ($action === 'approve' ? '&mailed=' . (int) $mailed : '')), true, 303);
        exit;
    } catch (StudioRequestInvalid $error) {
        // A second click on "approve" finds the quote already sent.
        $latest = studioQuoteLoad($pdo, $id);
        if ($error->getMessage() === 'stale' && $latest && $latest['status'] !== 'draft') {
            header('Location: studio_quote.php?id=' . $id, true, 303);
            exit;
        }
        http_response_code(422);
        $message = $problems[$error->getMessage()] ?? 'تعذّر الحفظ. راجع البنود.';
        $text = static function ($value): string {
            return is_string($value) ? $value : '';
        };
        $shown = ['lines' => [], 'discount' => $text($_POST['discount'] ?? ''), 'note' => $text($_POST['note'] ?? '')];
        foreach (array_slice(array_values((array) ($_POST['item'] ?? [])), 0, STUDIO_QUOTE_LINES) as $i => $item) {
            $shown['lines'][] = ['item' => $text($item), 'details' => $text(((array) ($_POST['details'] ?? []))[$i] ?? ''),
                'amount' => $text(((array) ($_POST['amount'] ?? []))[$i] ?? '')];
        }
    } catch (Throwable $error) {
        error_log('studio_quote: ' . get_class($error) . ' ' . $error->getCode());
        http_response_code(503);
        exit('تعذّر الحفظ الآن. ارجع إلى الصفحة السابقة وحاول مرة أخرى.');
    }
}

$e = static function ($text): string {
    return htmlspecialchars((string) $text, ENT_QUOTES, 'UTF-8');
};
$money = static function ($amount): string {
    return $amount === null || $amount === '' ? '' : (is_string($amount) && !is_numeric($amount) ? $amount : number_format((float) $amount, 2, '.', ''));
};
$draft = $quote['status'] === 'draft';
$stmt = $pdo->prepare('SELECT position, label FROM studio_quote_views WHERE quote_id = ? ORDER BY position');
$stmt->execute([$id]);
$views = $stmt->fetchAll(PDO::FETCH_ASSOC);
$stmt = $pdo->prepare("SELECT MAX(version) FROM studio_quotes WHERE request_id = ? AND status = 'approved'");
$stmt->execute([$quote['request_id']]);
$latest = !$draft && (int) $stmt->fetchColumn() === (int) $quote['version'];
$row = static function (array $line) use ($e, $money): string {
    return '<tr><td><textarea rows="1" name="item[]" maxlength="160" aria-label="البند">' . $e($line['item']) . '</textarea></td>'
        . '<td><textarea rows="1" name="details[]" maxlength="' . STUDIO_QUOTE_DETAILS . '" aria-label="التفاصيل" placeholder="التفاصيل">' . $e($line['details']) . '</textarea></td>'
        . '<td><input name="amount[]" inputmode="decimal" dir="ltr" autocomplete="off" aria-label="السعر" placeholder="السعر" value="' . $e($money($line['amount'])) . '"></td>'
        . '<td><button type="button" class="x" data-remove aria-label="احذف البند">×</button></td></tr>';
};
$phone = (string) preg_replace('/\D/', '', $quote['customer_phone']);
$wa = strlen($phone) === 8 ? '968' . $phone : $phone;
$pdf = '/acounting/woodwork/generate_pdf.php?quote_ref=' . rawurlencode($quote['reference']) . '&lang=ar';
$hello = 'السلام عليكم ' . $quote['customer_name'] . '، معك خشب سنديان. عرض سعر تصميمك رقم ' . $quote['reference']
    . " جاهز. سجّل الدخول برقم جوالك لفتحه:\nhttps://khashabsindian.com" . $pdf;
$open = [$quote['kind'], STUDIO_REQUEST_KINDS[$quote['kind']][1], $quote['state'],
    json_encode(['id' => (int) $quote['request_id'], 'kind' => $quote['kind'], 'name' => $quote['customer_name'] ?: 'عميل'], JSON_UNESCAPED_UNICODE)];
?><!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>عرض السعر | خشب سنديان</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f6f2ea;color:#342218;font:400 16px/1.6 Tajawal,Tahoma,Arial,sans-serif}
header{background:#261910;color:#fff;padding:16px 20px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
h1{font-size:21px;margin:0;margin-inline-end:auto}
header a{color:#e3c698}
main{max-width:1080px;margin:auto;padding:20px 20px 60px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
section{background:#fff;border:1px solid #e3d8c6;border-radius:2px;padding:18px}
h2{font-size:18px;margin:0 0 10px}
.who{display:flex;gap:4px 18px;flex-wrap:wrap;align-items:baseline}
.who b{font-size:19px}.who span{color:#6b5846}
.tag{margin-inline-start:auto;background:#f8e8cb;border-radius:99px;padding:2px 12px;color:#6d4517!important;font-weight:700;font-size:14px}
.box{margin:0;padding:12px 16px;border-radius:2px;background:#f8e8cb;color:#5a3a12}
.box.good{background:#dcebe3;color:#342218}.box.bad{background:#f8dcd6;color:#7c2415}
.pics{display:flex;gap:10px;overflow-x:auto;padding-bottom:6px}
.pics a{flex:0 0 200px;color:#6b5846;text-decoration:none;font-size:14px}
.pics img{width:200px;height:136px;object-fit:cover;border-radius:2px;border:1px solid #e3d8c6;display:block;background:#faf7f1}
table{width:100%;border-collapse:collapse}
th{text-align:start;font-size:14px;color:#6b5846;font-weight:600;padding:4px 6px}
td{padding:4px 6px;vertical-align:top}
.sent td{border-top:1px solid #efe8dc;padding:9px 6px}
th:nth-child(3),td:nth-child(3){width:150px}td:nth-child(4){width:52px}
input,textarea{width:100%;font:inherit;color:inherit;border:1px solid #d3c4ab;border-radius:2px;padding:9px 10px;background:#fff;min-height:44px}
textarea{resize:vertical;field-sizing:content}
input[name="amount[]"],#discount{text-align:end;font-variant-numeric:tabular-nums}
.need{border-color:#b4482f;background:#fdf3f0}
.x{width:44px;height:44px;border:0;background:none;color:#7c2415;font-size:24px;cursor:pointer;border-radius:2px}
.foot{display:flex;gap:12px 28px;flex-wrap:wrap;align-items:end;margin-top:12px}
.foot label{display:grid;gap:4px;width:170px;font-size:14px;color:#6b5846}
.total{margin-inline-start:auto;font-size:15px;color:#6b5846}.total b{display:block;font-size:27px;line-height:1.2;color:#342218;font-variant-numeric:tabular-nums}
.act{display:flex;gap:8px;flex-wrap:wrap}
.act a,.act button,.add{font:600 15px Tajawal,Tahoma,Arial,sans-serif;padding:9px 18px;border-radius:2px;border:1px solid #342218;background:#fff;color:#342218;text-decoration:none;cursor:pointer;min-height:44px}
.act .main{background:#342218;color:#fff}
.act [disabled]{opacity:.55;cursor:default}
.hint{color:#6b5846;font-size:14px;margin:10px 0 0}
details{color:#6b5846}summary{cursor:pointer;min-height:32px}
pre{white-space:pre-wrap;font:inherit;font-size:14px;margin:6px 0 0;overflow-wrap:anywhere}
:focus-visible{outline:3px solid #c4a35a;outline-offset:2px}
@media(max-width:680px){main{padding-inline:12px}
.edit thead{display:none}.edit tr{display:grid;grid-template-columns:minmax(0,1fr) 48px;gap:6px;padding:10px 0;border-top:1px solid #efe8dc}
.edit td{padding:0;width:auto!important}.edit td:nth-child(1),.edit td:nth-child(2){grid-column:1/-1}
.sent td:nth-child(3),.sent th:nth-child(3){width:96px}
.total{margin-inline-start:0;width:100%}.act a,.act button{flex:1 1 45%;text-align:center}}
</style></head><body>
<header><h1>عرض السعر</h1><a href="studio_requests.php?status=all#r<?= (int) $quote['request_id'] ?>">طلبات اللوحات</a></header>
<main>
<section><div class="who"><b><?= $e($quote['customer_name'] ?: 'عميل') ?></b><bdi dir="ltr"><?= $e($quote['customer_phone']) ?></bdi>
<span><?= STUDIO_REQUEST_KINDS[$quote['kind']][0] ?><?= $quote['title'] !== '' ? ' · ' . $e($quote['title']) : '' ?></span><span><bdi dir="ltr"><?= $e($quote['size_text']) ?></bdi></span>
<span>طلب <bdi><?= $e($quote['request_reference']) ?></bdi></span>
<span class="tag"><?= $draft ? 'مسودة لا يراها العميل' : ($quote['status'] === 'replaced' ? 'مسودة قديمة' : ($latest ? 'أُرسل للعميل' : 'نسخة سابقة')) ?></span></div></section>
<?php
if ($message !== '') {
    echo '<p class="box bad" role="alert">' . $e($message) . '</p>';
} elseif (isset($_GET['saved']) && $draft) {
    echo '<p class="box good" role="status">حُفظت المسودة. لا يراها العميل حتى تعتمدها.</p>';
} elseif (isset($_GET['mailed']) && $latest) {
    echo '<p class="box good" role="status">اعتُمد العرض وظهر في حساب العميل. '
        . ($_GET['mailed'] === '1' ? 'أُرسل إليه بريد بأن العرض جاهز.' : 'لم يُرسل بريد، فأبلغه بالواتساب.') . '</p>';
}
if ($draft && $quote['estimate_code'] !== '') {
    echo '<p class="box">لم تُحسب التكلفة تلقائيًا (<bdi>' . $e($quote['estimate_code']) . '</bdi>). اكتب البنود والأسعار بنفسك.</p>';
}
if ($draft) { ?>
<form method="post" action="?id=<?= $id ?>" id="quote">
<input type="hidden" name="token" value="<?= $token ?>"><input type="hidden" name="revision" value="<?= (int) $quote['revision'] ?>">
<section><h2>البنود والأسعار بالريال العماني</h2>
<table class="edit"><thead><tr><th>البند</th><th>التفاصيل</th><th>السعر</th><th></th></tr></thead><tbody id="lines"><?php
    foreach ($shown['lines'] as $line) {
        echo $row($line);
    }
?></tbody></table>
<template id="line"><?= $row(['item' => '', 'details' => '', 'amount' => null]) ?></template>
<button type="button" class="add" id="add">أضف بندًا</button>
<div class="foot"><label>خصم بالريال<input id="discount" name="discount" inputmode="decimal" dir="ltr" autocomplete="off" value="<?= $e($money($shown['discount'])) ?>"></label>
<div class="total">الإجمالي<b id="total" dir="ltr">–</b></div></div>
<label class="hint" style="display:block">ملاحظات تظهر للعميل في العرض<textarea name="note" rows="2" maxlength="1000"><?= $e($shown['note']) ?></textarea></label></section>
<section style="margin-top:16px"><div class="act"><button class="main" name="action" value="approve">اعتمد وأرسل للعميل</button><button name="action" value="save">احفظ المسودة</button>
<button type="button" data-open>عدّل التصميم في الاستوديو</button></div>
<p class="hint">بعد الاعتماد يظهر العرض واللوحات في حساب العميل، ويصله بريد بلا سعر إن كان بريده مسجلًا. إذا عدّلت التصميم في الاستوديو وجهّزت العرض من هناك، تُحسب بنود جديدة بدل هذه المسودة.</p></section>
</form>
<?php } else { ?>
<section><h2><?= $quote['reference'] !== '' ? 'العرض <bdi>' . $e($quote['reference']) . '</bdi> · نسخة ' . (int) $quote['version'] : 'البنود' ?></h2>
<table class="sent"><thead><tr><th>البند</th><th>التفاصيل</th><th>السعر</th></tr></thead><tbody><?php
    foreach ($quote['lines'] as $line) {
        echo '<tr><td>' . $e($line['item']) . '</td><td>' . $e($line['details']) . '</td><td dir="ltr">' . ($line['amount'] === null ? '–' : number_format((float) $line['amount'], 2)) . '</td></tr>';
    }
    if ((float) $quote['discount'] > 0) {
        echo '<tr><td>خصم</td><td></td><td dir="ltr">-' . number_format((float) $quote['discount'], 2) . '</td></tr>';
    }
?></tbody></table>
<div class="foot"><div class="total">الإجمالي<b dir="ltr"><?= number_format(studioQuoteTotal($quote['lines'], (float) $quote['discount']), 2) ?></b></div></div>
<?= $quote['note'] !== '' ? '<p class="hint">' . nl2br($e($quote['note'])) . '</p>' : '' ?></section>
<?php if ($latest) { ?>
<section><form class="act" method="post" action="?id=<?= $id ?>"><a class="main" href="<?= $e($pdf) ?>" target="_blank" rel="noopener">افتح ملف العرض PDF</a>
<?php if ($phone !== '') { ?><a href="https://wa.me/<?= $wa ?>?text=<?= rawurlencode($hello) ?>" target="_blank" rel="noopener">أبلغ العميل بالواتساب</a><?php } ?>
<input type="hidden" name="token" value="<?= $token ?>"><button name="action" value="revise">عدّل وأصدر نسخة جديدة</button></form>
<p class="hint">يبقى هذا العرض كما هو عند العميل حتى تعتمد النسخة الجديدة.</p></section>
<?php }
} ?>
<section><h2>اللوحات المرفقة بالعرض</h2><div class="pics"><?php
foreach ($views as $view) {
    $src = '?image=' . $id . '&amp;n=' . (int) $view['position'];
    echo '<a href="' . $src . '" target="_blank" rel="noopener"><img loading="lazy" src="' . $src . '" alt="' . $e($view['label']) . '">' . $e($view['label']) . '</a>';
} ?></div>
<?php if ($quote['summary'] !== '') { ?><details><summary>المواصفات</summary><pre><?= $e($quote['summary']) ?></pre></details><?php } ?></section>
</main>
<script type="application/json" id="design"><?= json_encode($open, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?></script>
<script>
const form = document.getElementById('quote');
if (form) {
  const lines = document.getElementById('lines'), total = document.getElementById('total'), discount = document.getElementById('discount');
  let changed = <?= $message !== '' ? 'true' : 'false' ?>, sending = false;
  const read = input => {
    let text = input.value.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').replaceAll('٬', ',');
    if (/^\d{1,3}(,\d{3})+(\.\d{1,3})?$/.test(text)) text = text.replaceAll(',', '');
    return text === '' ? null : /^\d{1,8}(\.\d{1,3})?$/.test(text) ? Math.round(+text * 100) : NaN;
  };
  function sum() {
    let cents = 0, bad = false;
    for (const input of lines.querySelectorAll('[name="amount[]"]')) {
      const value = read(input);
      input.classList.toggle('need', value === null || Number.isNaN(value));
      if (value === null || Number.isNaN(value)) bad = true; else cents += value;
    }
    const off = read(discount) ?? 0;
    discount.classList.toggle('need', Number.isNaN(off));
    total.textContent = Number.isNaN(off) || bad || !lines.rows.length ? '–' : ((cents - off) / 100).toFixed(2);
  }
  form.addEventListener('input', () => { changed = true; sum(); });
  document.getElementById('add').addEventListener('click', () => {
    if (lines.rows.length >= <?= STUDIO_QUOTE_LINES ?>) return;
    lines.append(document.getElementById('line').content.cloneNode(true));
    lines.rows[lines.rows.length - 1].querySelector('textarea').focus();
    changed = true; sum();
  });
  form.addEventListener('click', event => {
    const button = event.target.closest('[data-remove]');
    if (!button) return;
    button.closest('tr').remove();
    changed = true; sum();
  });
  form.addEventListener('submit', event => {
    if (sending) return event.preventDefault();
    if (event.submitter?.value === 'approve' && total.textContent !== '–' && !confirm('سيرى العميل هذا العرض في حسابه بإجمالي ' + total.textContent + ' ر.ع. هل تعتمده؟')) return event.preventDefault();
    sending = true;
  });
  window.addEventListener('pageshow', () => { sending = false; });
  window.addEventListener('beforeunload', event => { if (changed && !sending) event.preventDefault(); });
  sum();
}
document.querySelector('[data-open]')?.addEventListener('click', () => {
  const [kind, key, state, request] = JSON.parse(document.getElementById('design').textContent);
  try { sessionStorage.setItem(key, state); sessionStorage.setItem('ks-request18', request); } catch { alert('تعذّر فتح التصميم. تحقّق من تخزين المتصفح.'); return; }
  location.assign('studio.php?product=' + encodeURIComponent(kind));
});
</script></body></html>
