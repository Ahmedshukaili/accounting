<?php
// Deploys to /acounting/woodwork/studio_requests.php. Admin list of the drawing
// sets customers asked for. The price is in each request's PDF, not on this page.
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
if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    if (isset($_GET['count']) || isset($_GET['image'])) {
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
session_write_close();

define('SINDIAN_STUDIO_REQUESTS', true);
require_once __DIR__ . '/includes/studio_requests18.php';
define('SINDIAN_STUDIO_ADMIN', true);
require_once __DIR__ . '/includes/studio_quotes18.php';
studioQuoteTables($pdo);

if (isset($_GET['count'])) {
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode(['new' => (int) $pdo->query("SELECT COUNT(*) FROM studio_requests WHERE status = 'new'")->fetchColumn()]);
    exit;
}
if (isset($_GET['image'])) {
    $stmt = $pdo->prepare('SELECT image FROM studio_request_views WHERE request_id = ? AND position = ?');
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
if (isset($_GET['pdf'])) {
    $request = studioRequestLoad($pdo, (int) $_GET['pdf']);
    if (!$request) {
        http_response_code(404);
        exit;
    }
    require_once __DIR__ . '/includes/studio_estimate18.php';
    require_once __DIR__ . '/includes/studio_request_pdf18.php';
    try {
        $bytes = studioRequestPdf($pdo, $request);
    } catch (Throwable $error) {
        error_log('studio_requests pdf: ' . get_class($error) . ' line ' . $error->getLine());
        http_response_code(503);
        exit('تعذّر تجهيز ملف PDF. حاول مرة أخرى.');
    }
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . studioRequestPdfName($request) . '"');
    header('Content-Length: ' . strlen($bytes));
    echo $bytes;
    exit;
}
$filter = (string) ($_GET['status'] ?? 'new');
if ($filter !== 'all' && !isset(STUDIO_REQUEST_STATUSES[$filter])) {
    $filter = 'new';
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $status = (string) ($_POST['status'] ?? '');
    if (!hash_equals($token, (string) ($_POST['token'] ?? '')) || !isset(STUDIO_REQUEST_STATUSES[$status]) || $status === 'quoted') {
        http_response_code(403);
        exit;
    }
    $pdo->prepare('UPDATE studio_requests SET status = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?')->execute([$status, (int) ($_POST['id'] ?? 0)]);
    header('Location: studio_requests.php?status=' . $filter, true, 303);
    exit;
}

$counts = $pdo->query('SELECT status, COUNT(*) FROM studio_requests GROUP BY status')->fetchAll(PDO::FETCH_KEY_PAIR);
$stmt = $pdo->prepare('SELECT * FROM studio_requests' . ($filter === 'all' ? '' : ' WHERE status = ?') . ' ORDER BY id DESC LIMIT 100');
$stmt->execute($filter === 'all' ? [] : [$filter]);
$requests = $stmt->fetchAll(PDO::FETCH_ASSOC);
$views = $quotes = [];
if ($requests) {
    $ids = implode(',', array_map('intval', array_column($requests, 'id')));
    foreach ($pdo->query("SELECT request_id, position, label FROM studio_request_views WHERE request_id IN ($ids) ORDER BY request_id, position") as $view) {
        $views[$view['request_id']][] = $view;
    }
    foreach ($pdo->query("SELECT id, request_id, status FROM studio_quotes WHERE request_id IN ($ids) AND status <> 'replaced' ORDER BY id") as $quote) {
        $quotes[$quote['request_id']][$quote['status']] = (int) $quote['id'];
    }
}
$e = static function ($text): string {
    return htmlspecialchars((string) $text, ENT_QUOTES, 'UTF-8');
};
$when = static function (string $utc): string {
    return (new DateTime($utc, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('Asia/Muscat'))->format('Y-m-d H:i');
};
$designs = [];
foreach ($requests as $row) {
    $designs[$row['id']] = [$row['kind'], STUDIO_REQUEST_KINDS[$row['kind']][1], $row['state'],
        json_encode(['id' => (int) $row['id'], 'kind' => $row['kind'], 'name' => $row['customer_name'] ?: 'عميل'], JSON_UNESCAPED_UNICODE)];
}
?><!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>طلبات اللوحات | خشب سنديان</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f2efe7;color:#173e37;font:400 16px/1.6 Tajawal,Tahoma,Arial,sans-serif}
header{background:#123832;color:#fff;padding:16px 20px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
h1{font-size:21px;margin:0;margin-inline-end:auto}
header a{color:#edcc98}
nav{display:flex;gap:8px;padding:16px 20px 0;flex-wrap:wrap;max-width:1180px;margin:auto}
nav a{padding:8px 16px;border:1px solid #b7c6c1;border-radius:99px;background:#fff;color:#173e37;text-decoration:none;min-height:42px}
nav a[aria-current]{background:#173e37;color:#fff;border-color:#173e37}
main{max-width:1180px;margin:auto;padding:16px 20px 48px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
article{background:#fff;border-radius:12px;padding:18px;border:1px solid #d4ddd9;scroll-margin:16px}
article:target{outline:3px solid #c79a5b}
.head{display:flex;gap:10px 18px;flex-wrap:wrap;align-items:baseline}
h2{font-size:19px;margin:0}
.head span{color:#52665f}
.tag{margin-inline-start:auto;background:#f8e8cb;border-radius:99px;padding:2px 12px;color:#6d4517!important;font-weight:700;font-size:14px}
.pics{display:flex;gap:10px;overflow-x:auto;padding:14px 0}
.pics a{flex:0 0 230px;color:#52665f;text-decoration:none;font-size:14px}
.pics img{width:230px;height:156px;object-fit:cover;border-radius:8px;border:1px solid #d4ddd9;display:block;background:#f5f0e7}
.act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.act a,.act button{font:600 15px Tajawal,Tahoma,Arial,sans-serif;padding:9px 16px;border-radius:8px;border:1px solid #173e37;background:#fff;color:#173e37;text-decoration:none;cursor:pointer;min-height:44px}
.act .main{background:#173e37;color:#fff}
form{display:contents}
details{margin-top:12px;color:#425951}
summary{cursor:pointer;min-height:32px}
pre{white-space:pre-wrap;font:inherit;font-size:14px;margin:6px 0 0;overflow-wrap:anywhere}
.empty{text-align:center;padding:60px 10px;color:#52665f}
:focus-visible{outline:3px solid #c79a5b;outline-offset:2px}
@media(max-width:620px){main,nav{padding-inline:12px}.pics a,.pics img{flex-basis:200px;width:200px}.pics img{height:136px}.act a,.act button{flex:1 1 40%;text-align:center}}
</style></head><body>
<header><h1>طلبات اللوحات من الاستوديو</h1><a href="studio.php">استوديو الإدارة</a></header>
<nav aria-label="حالة الطلب"><?php
foreach (STUDIO_REQUEST_STATUSES + ['all' => 'الكل'] as $key => $name) {
    $count = $key === 'all' ? array_sum($counts) : (int) ($counts[$key] ?? 0);
    echo '<a href="?status=' . $key . '"' . ($key === $filter ? ' aria-current="page"' : '') . '>' . $name . ' (' . $count . ')</a>';
}
?></nav><main><?php
if (!$requests) {
    echo '<p class="empty">لا توجد طلبات هنا.</p>';
}
foreach ($requests as $row) {
    $phone = (string) preg_replace('/\D/', '', $row['customer_phone']);
    $wa = strlen($phone) === 8 ? '968' . $phone : $phone;
    $kind = STUDIO_REQUEST_KINDS[$row['kind']][0];
    $hello = 'السلام عليكم ' . $row['customer_name'] . '، معك خشب سنديان بخصوص تصميم ' . $kind . ' رقم ' . $row['reference'] . '.';
    ?>
<article id="r<?= (int) $row['id'] ?>">
<div class="head"><h2><?= $e($row['customer_name'] ?: 'عميل') ?></h2><bdi dir="ltr"><?= $e($row['customer_phone']) ?></bdi>
<span><?= $kind ?><?= $row['title'] !== '' ? ' · ' . $e($row['title']) : '' ?></span><span><bdi dir="ltr"><?= $e($row['size_text']) ?></bdi></span>
<span class="tag"><?= STUDIO_REQUEST_STATUSES[$row['status']] ?? $e($row['status']) ?></span></div>
<span style="color:#52665f;font-size:14px"><bdi><?= $e($row['reference']) ?></bdi> · <bdi><?= $when($row['created_at']) ?></bdi></span>
<div class="pics"><?php foreach ($views[$row['id']] ?? [] as $view) {
        $src = '?image=' . (int) $row['id'] . '&amp;n=' . (int) $view['position'];
        echo '<a href="' . $src . '" target="_blank" rel="noopener"><img loading="lazy" src="' . $src . '" alt="' . $e($view['label']) . '">' . $e($view['label']) . '</a>';
    } ?></div>
<div class="act">
<button class="main" type="button" data-open="<?= (int) $row['id'] ?>">افتح في الاستوديو لتجهيز العرض</button>
<a href="?pdf=<?= (int) $row['id'] ?>" target="_blank" rel="noopener">ملف PDF: السعر واللوحات والقطع</a>
<?php foreach (['draft' => 'مسودة عرض السعر', 'approved' => 'عرض السعر المرسل'] as $key => $name) {
        if (isset($quotes[$row['id']][$key])) {
            echo '<a href="studio_quote.php?id=' . $quotes[$row['id']][$key] . '">' . $name . '</a>';
        }
    } ?>
<?php if ($phone !== '') { ?><a href="tel:<?= $wa === $phone ? $phone : '+' . $wa ?>">اتصال</a><a href="https://wa.me/<?= $wa ?>?text=<?= rawurlencode($hello) ?>" target="_blank" rel="noopener">واتساب</a><?php } ?>
<form method="post" action="?status=<?= $filter ?>"><input type="hidden" name="token" value="<?= $token ?>"><input type="hidden" name="id" value="<?= (int) $row['id'] ?>"><?php
    foreach (['new' => 'أعده إلى الجديد', 'contacted' => 'تم التواصل', 'closed' => 'أغلق الطلب'] as $key => $name) {
        if ($key !== $row['status']) {
            echo '<button name="status" value="' . $key . '">' . $name . '</button>';
        }
    } ?></form></div>
<?php if ($row['summary'] !== '') { ?><details><summary>المواصفات</summary><pre><?= $e($row['summary']) ?></pre></details><?php } ?>
</article>
<?php } ?></main>
<script type="application/json" id="designs"><?= json_encode($designs, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?></script>
<script>
const designs = JSON.parse(document.getElementById('designs').textContent);
document.addEventListener('click', event => {
  const id = event.target.closest('[data-open]')?.dataset.open;
  if (!id) return;
  const [kind, key, state, request] = designs[id];
  try { sessionStorage.setItem(key, state); sessionStorage.setItem('ks-request18', request); } catch { alert('تعذّر فتح التصميم. تحقّق من تخزين المتصفح.'); return; }
  location.assign('studio.php?product=' + encodeURIComponent(kind));
});
</script></body></html>
