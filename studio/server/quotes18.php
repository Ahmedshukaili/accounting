<?php
// Deploys to /acounting/woodwork/includes/studio_quotes18.php. Turns a drawing
// request into a quote: a private draft first, then one approved quotation.
declare(strict_types=1);
if (!defined('SINDIAN_STUDIO_REQUESTS') || SINDIAN_STUDIO_REQUESTS !== true
    || !defined('SINDIAN_STUDIO_ADMIN') || SINDIAN_STUDIO_ADMIN !== true) {
    http_response_code(403);
    exit;
}

// The keys the quote PDF and the settings page already use.
const STUDIO_QUOTE_WORK = ['closet' => 'cabinet', 'kitchen' => 'kitchen', 'interior-door' => 'interior_door', 'exterior-door' => 'exterior_door'];
const STUDIO_QUOTE_LINES = 80;
const STUDIO_QUOTE_DETAILS = 1200;
const STUDIO_QUOTE_MAX = 9999999.0;

function studioQuoteTables(PDO $pdo): void
{
    studioRequestTables($pdo);
    $pdo->exec("CREATE TABLE IF NOT EXISTS studio_quotes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        request_id INT NOT NULL,
        reference VARCHAR(50) NOT NULL DEFAULT '',
        version INT NOT NULL DEFAULT 0,
        kind VARCHAR(20) NOT NULL,
        title VARCHAR(190) NOT NULL DEFAULT '',
        size_text VARCHAR(80) NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        state MEDIUMTEXT NOT NULL,
        line_items TEXT NOT NULL,
        discount DECIMAL(12,2) NOT NULL DEFAULT 0,
        note TEXT NOT NULL,
        estimate_code VARCHAR(80) NOT NULL DEFAULT '',
        status VARCHAR(20) NOT NULL DEFAULT 'draft',
        revision INT NOT NULL DEFAULT 1,
        created_by INT NOT NULL,
        approved_by INT NULL,
        created_at DATETIME NOT NULL,
        updated_at DATETIME NOT NULL,
        approved_at DATETIME NULL,
        KEY idx_request (request_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS studio_quote_views (
        quote_id INT NOT NULL,
        position TINYINT NOT NULL,
        label VARCHAR(120) NOT NULL DEFAULT '',
        image MEDIUMTEXT NOT NULL,
        PRIMARY KEY (quote_id, position)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

/** A blank stays null, so a missing price is never read as zero. */
function studioQuoteAmount($value): ?float
{
    $text = is_string($value) ? strtr(trim($value), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5',
        '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9', '٫' => '.', '٬' => ',']) : '';
    if ($text === '') {
        return null;
    }
    // A comma only groups thousands; "1,5" is refused instead of becoming 15.
    if (preg_match('/^\d{1,3}(?:,\d{3})+(?:\.\d{1,3})?$/D', $text)) {
        $text = str_replace(',', '', $text);
    }
    if (!preg_match('/^\d{1,8}(?:\.\d{1,3})?$/D', $text) || (float) $text > STUDIO_QUOTE_MAX) {
        throw new StudioRequestInvalid('amount');
    }
    return round((float) $text, 2);
}

/**
 * Fittings without a saved price share one line, so management fills in one amount for them.
 *
 * @return list<array{item: string, details: string, amount: float|null}>
 */
function studioQuoteLines(array $estimate): array
{
    $lines = [];
    $open = null;
    foreach ($estimate as $line) {
        $priced = substr($line['key'], -11) !== '_not_priced';
        if (!$priced && strpos($line['key'], 'fit_') === 0) {
            if ($open === null) {
                $open = count($lines);
                $lines[] = ['item' => 'تجهيزات إضافية', 'details' => $line['ar'], 'amount' => null];
            } else {
                $lines[$open]['details'] .= '، ' . $line['ar'];
            }
            continue;
        }
        $lines[] = ['item' => $line['ar'], 'details' => (string) ($line['details'] ?? ''), 'amount' => $priced ? round((float) $line['amount'], 2) : null]
            + ($line['key'] === 'fittings_included' ? ['included' => true] : []);
    }
    return $lines;
}

/** @return array{lines: array, discount: float, note: string} */
function studioQuoteForm(array $post): array
{
    $lines = [];
    $items = is_array($post['item'] ?? null) ? array_values($post['item']) : [];
    $details = is_array($post['details'] ?? null) ? array_values($post['details']) : [];
    $amounts = is_array($post['amount'] ?? null) ? array_values($post['amount']) : [];
    if (count($items) > STUDIO_QUOTE_LINES) {
        throw new StudioRequestInvalid('lines');
    }
    foreach ($items as $i => $item) {
        $line = ['item' => studioRequestText($item, 160), 'details' => studioRequestText($details[$i] ?? null, STUDIO_QUOTE_DETAILS),
            'amount' => studioQuoteAmount($amounts[$i] ?? null)];
        if ($line['item'] !== '' || $line['details'] !== '' || $line['amount'] !== null) {
            $lines[] = $line;
        }
    }
    return ['lines' => $lines, 'discount' => studioQuoteAmount($post['discount'] ?? null) ?? 0.0,
        'note' => studioRequestText($post['note'] ?? null, 1000)];
}

/** Adds rounded hundredths, so the total always equals the printed rows. */
function studioQuoteTotal(array $lines, float $discount): float
{
    $cents = 0;
    foreach ($lines as $line) {
        $cents += (int) round(((float) $line['amount']) * 100);
    }
    return ($cents - (int) round($discount * 100)) / 100;
}

/** What still stops this quote from going to the customer, or an empty string. */
function studioQuoteProblem(array $lines, float $discount): string
{
    if (!$lines) {
        return 'empty';
    }
    foreach ($lines as $line) {
        if ($line['item'] === '') {
            return 'unnamed';
        }
        if ($line['amount'] === null) {
            return 'unpriced';
        }
    }
    $total = studioQuoteTotal($lines, $discount);
    return $total <= 0 ? 'total' : ($total > STUDIO_QUOTE_MAX ? 'amount' : '');
}

function studioQuoteLocked(PDO $pdo, int $requestId, callable $work)
{
    $lock = 'studio-quote-' . $requestId;
    $ask = $pdo->prepare('SELECT GET_LOCK(?, 8)');
    $ask->execute([$lock]);
    if ((int) $ask->fetchColumn() !== 1) {
        throw new RuntimeException('Quote lock unavailable');
    }
    $ask->closeCursor();
    try {
        $pdo->beginTransaction();
        try {
            $result = $work();
            $pdo->commit();
            return $result;
        } catch (Throwable $error) {
            $pdo->rollBack();
            throw $error;
        }
    } finally {
        $pdo->prepare('SELECT RELEASE_LOCK(?)')->execute([$lock]);
    }
}

function studioQuoteLoad(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT q.*, r.reference AS request_reference, r.customer_id, r.customer_name, r.customer_phone
        FROM studio_quotes q JOIN studio_requests r ON r.id = q.request_id WHERE q.id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return null;
    }
    $row['lines'] = json_decode($row['line_items'], true) ?: [];
    return $row;
}

/** A new draft retires the previous draft. Approved versions stay as they were sent. */
function studioQuoteCreate(PDO $pdo, int $requestId, int $admin, array $design, array $lines, string $estimateCode, array $keep = []): int
{
    return studioQuoteLocked($pdo, $requestId, static function () use ($pdo, $requestId, $admin, $design, $lines, $estimateCode, $keep): int {
        $request = $pdo->prepare('SELECT kind FROM studio_requests WHERE id = ?');
        $request->execute([$requestId]);
        if ($request->fetchColumn() !== $design['kind']) {
            throw new StudioRequestInvalid('request');
        }
        $pdo->prepare("UPDATE studio_quotes SET status = 'replaced', updated_at = UTC_TIMESTAMP() WHERE request_id = ? AND status = 'draft'")
            ->execute([$requestId]);
        $pdo->prepare("INSERT INTO studio_quotes (request_id, kind, title, size_text, summary, state, line_items, discount, note, estimate_code,
            created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())")
            ->execute([$requestId, $design['kind'], $design['title'], $design['size'], $design['summary'], $design['state'],
                json_encode($lines, JSON_UNESCAPED_UNICODE), number_format((float) ($keep['discount'] ?? 0), 2, '.', ''),
                (string) ($keep['note'] ?? ''), $estimateCode, $admin]);
        $id = (int) $pdo->lastInsertId();
        $add = $pdo->prepare('INSERT INTO studio_quote_views (quote_id, position, label, image) VALUES (?,?,?,?)');
        foreach ($design['views'] as $i => $view) {
            $add->execute([$id, $i, $view[0], $view[1]]);
        }
        return $id;
    });
}

/** Copies an approved quote into a new draft with the same drawings. */
function studioQuoteRevise(PDO $pdo, array $quote, int $admin): int
{
    $views = $pdo->prepare('SELECT label, image FROM studio_quote_views WHERE quote_id = ? ORDER BY position');
    $views->execute([$quote['id']]);
    return studioQuoteCreate($pdo, (int) $quote['request_id'], $admin, ['kind' => $quote['kind'], 'title' => $quote['title'],
        'size' => $quote['size_text'], 'summary' => $quote['summary'], 'state' => $quote['state'],
        'views' => $views->fetchAll(PDO::FETCH_NUM)], $quote['lines'], '', ['discount' => $quote['discount'], 'note' => $quote['note']]);
}

/** The revision stops a second tab from overwriting newer edits. */
function studioQuoteStore(PDO $pdo, int $id, int $revision, array $form): void
{
    $stmt = $pdo->prepare("UPDATE studio_quotes SET line_items = ?, discount = ?, note = ?, revision = revision + 1, updated_at = UTC_TIMESTAMP()
        WHERE id = ? AND status = 'draft' AND revision = ?");
    $stmt->execute([json_encode($form['lines'], JSON_UNESCAPED_UNICODE), number_format($form['discount'], 2, '.', ''), $form['note'], $id, $revision]);
    if ($stmt->rowCount() !== 1) {
        throw new StudioRequestInvalid('stale');
    }
}

function studioQuoteSave(PDO $pdo, array $quote, int $revision, array $form): void
{
    studioQuoteLocked($pdo, (int) $quote['request_id'], static function () use ($pdo, $quote, $revision, $form): void {
        studioQuoteStore($pdo, (int) $quote['id'], $revision, $form);
    });
}

/** Saves the edits and publishes them as one customer quotation, or changes nothing. */
function studioQuoteApprove(PDO $pdo, array $quote, int $revision, array $form, int $admin): string
{
    $problem = studioQuoteProblem($form['lines'], $form['discount']);
    if ($problem !== '') {
        throw new StudioRequestInvalid($problem);
    }
    $id = (int) $quote['id'];
    return studioQuoteLocked($pdo, (int) $quote['request_id'], static function () use ($pdo, $quote, $revision, $form, $admin, $id): string {
        studioQuoteStore($pdo, $id, $revision, $form);
        $last = $pdo->prepare("SELECT s.reference, s.version, w.id FROM studio_quotes s LEFT JOIN woodwork_quotes w ON w.reference = s.reference
            WHERE s.request_id = ? AND s.version > 0 ORDER BY s.version DESC LIMIT 1");
        $last->execute([$quote['request_id']]);
        $previous = $last->fetch(PDO::FETCH_ASSOC) ?: ['reference' => '', 'version' => 0, 'id' => null];
        $last->closeCursor();
        $version = (int) $previous['version'] + 1;

        $rows = [];
        foreach ($form['lines'] as $line) {
            $rows[] = ['item' => $line['item'], 'details' => $line['details'], 'cost' => number_format($line['amount'], 2, '.', '')];
        }
        if ($form['discount'] > 0) {
            $rows[] = ['item' => 'خصم', 'details' => '', 'cost' => '-' . number_format($form['discount'], 2, '.', '')];
        }
        $email = $pdo->prepare('SELECT email FROM woodwork_customers WHERE id = ?');
        $email->execute([$quote['customer_id']]);
        // The PDF skips every drawing when its summary is longer than 6000 bytes.
        $summary = substr($quote['summary'], 0, 5990);
        while ($summary !== '' && !preg_match('//u', $summary)) {
            $summary = substr($summary, 0, -1);
        }
        $details = array_filter(['المقاس' => $quote['size_text'], 'التصميم' => $quote['title'], 'رقم الطلب' => $quote['request_reference'],
            'نسخة العرض' => $version > 1 ? (string) $version : '', 'ملاحظات' => $form['note'],
            '_customer_name' => $quote['customer_name'] ?: 'عميل', '_customer_phone' => (string) preg_replace('/\D/', '', $quote['customer_phone']),
            '_customer_email' => (string) $email->fetchColumn()], 'strlen')
            + ['_studio' => ['stored' => 'studio_quote', 'id' => $id, 'summary' => $summary]];
        $values = [$quote['customer_id'], STUDIO_QUOTE_WORK[$quote['kind']], json_encode($rows, JSON_UNESCAPED_UNICODE),
            number_format(studioQuoteTotal($form['lines'], $form['discount']), 2, '.', ''), json_encode($details, JSON_UNESCAPED_UNICODE)];
        if ($previous['id']) {
            // Validity counts from created_at, so a new version starts a new period.
            $reference = $previous['reference'];
            $pdo->prepare('UPDATE woodwork_quotes SET user_id = ?, work_type = ?, calculations = ?, total_cost = ?, details = ?, created_at = NOW()
                WHERE id = ?')->execute(array_merge($values, [$previous['id']]));
        } else {
            $reference = 'WW-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(4)));
            $pdo->prepare('INSERT INTO woodwork_quotes (user_id, work_type, calculations, total_cost, details, reference, sent_to_whatsapp, created_at)
                VALUES (?,?,?,?,?,?,0,NOW())')->execute(array_merge($values, [$reference]));
        }
        $pdo->prepare("UPDATE studio_quotes SET status = 'approved', reference = ?, version = ?, approved_by = ?, approved_at = UTC_TIMESTAMP() WHERE id = ?")
            ->execute([$reference, $version, $admin, $id]);
        $pdo->prepare("UPDATE studio_requests SET status = 'quoted', updated_at = UTC_TIMESTAMP() WHERE id = ?")->execute([$quote['request_id']]);
        return $reference;
    });
}

/** Tells the customer that the quote is ready. The price stays behind sign-in. */
function studioQuoteNotify(PDO $pdo, array $quote, string $reference): bool
{
    $stmt = $pdo->prepare('SELECT email FROM woodwork_customers WHERE id = ?');
    $stmt->execute([$quote['customer_id']]);
    $email = trim((string) $stmt->fetchColumn());
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return false;
    }
    return studioRequestMail($pdo, [$email], 'عرض السعر جاهز ' . $reference, 'مرحبًا ' . ($quote['customer_name'] ?: 'عميلنا') . '، عرض سعر تصميمك جاهز.',
        ['العمل' => STUDIO_REQUEST_KINDS[$quote['kind']][0], 'المقاس' => $quote['size_text'], 'المرجع' => $reference],
        'https://khashabsindian.com/woodwork/profile.php', 'افتح عرض السعر', 'سجّل الدخول برقم جوالك لترى العرض واللوحات.');
}
