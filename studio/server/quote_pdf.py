"""Patch the host's quote pages; never copy those pages into git.

Usage: python3 studio/server/quote_pdf.py original/NAME.php release/NAME.php
NAME is generate_pdf, save_quotation or send_quote_email.
"""
from pathlib import Path
import sys


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected a unique anchor: {old}")
    return text.replace(old, new)


def marked(s):
    """The drawing pages after the quotation carry the company's watermark."""
    s = replace(s, "    foreach (array_slice(array_values($ksDesign['views']), 0, 20) as $ksIndex => $ksView) {\n",
                """    require_once __DIR__ . '/../../woodwork/includes/design_options.php';
    designMarkPdf($mpdf, designOptions($pdo)['mark']);
    // The page still open belongs to the quotation, not to the drawings.
    $mpdf->showWatermarkText = $mpdf->showWatermarkImage = false;
    foreach (array_slice(array_values($ksDesign['views']), 0, 20) as $ksIndex => $ksView) {
""")
    return replace(s, "        $mpdf->AddPage();\n        $mpdf->WriteHTML('<div style=\"color:#805834",
                   "        $mpdf->AddPage();\n        designMarkPage($mpdf, $ksBytes);\n        $mpdf->WriteHTML('<div style=\"color:#805834")


def pdf(s):
    # The page published on 26 December already has every change but the watermark.
    if 'quoteAccessStart()' in s:
        return marked(s)
    s = replace(s, "require_once __DIR__ . '/../vendor/autoload.php';\nsession_start();\n",
                "require_once __DIR__ . '/../vendor/autoload.php';\n"
                "require_once __DIR__ . '/includes/quote_access18.php';\n$quoteCustomer = quoteAccessStart();\n")
    s = replace(s, "$isRtl = $lang === 'ar';\n", """$isRtl = $lang === 'ar';
$quoteOpen = quoteAccessAdmin() || quoteAccessLinked($pdo, $quoteRef, $_GET['key'] ?? null);
if (!$quoteOpen && !$quoteCustomer) {
    quoteAccessDeny(401, true, $lang);
}
""")
    s = replace(s, """if (!$quote) {
    http_response_code(404);
    echo 'Quote not found';
    exit;
}
""", """if (!$quote || (!$quoteOpen && !quoteAccessOwns($quoteCustomer, $quote))) {
    quoteAccessDeny(404, false, $lang);
}
""")
    # An approved studio quote keeps its drawings in the database, not in a public folder.
    s = replace(s, "$ksDesign = $studioFromFiles ?? ($details['_studio'] ?? null);",
                """$ksDesign = $studioFromFiles ?? ($details['_studio'] ?? null);
if (is_array($ksDesign) && ($ksDesign['stored'] ?? '') === 'studio_quote') {
    // The reference must match too: a customer can post any id in saved details.
    $ksStored = $pdo->prepare('SELECT v.label, v.image FROM studio_quote_views v JOIN studio_quotes q ON q.id = v.quote_id
        WHERE q.id = ? AND q.reference = ? ORDER BY v.position');
    $ksStored->execute([(int) ($ksDesign['id'] ?? 0), $quoteRef]);
    $ksDesign['views'] = $ksStored->fetchAll(PDO::FETCH_NUM);
}""")
    # A saved copy would sit in a public folder. The page builds the PDF on every request anyway.
    start = s.index("$outDir = __DIR__ . '/../uploads/quotes';")
    end = s.index("$safeRef = preg_replace(", start)
    s = s[:start] + s[end:]
    s = replace(s, "$savedPath = $outDir . '/quotation_' . $safeRef . '.pdf';\n", '')
    s = replace(s, "$mpdf->Output($savedPath, 'F');\n", '')
    # Output() sends "Cache-Control: public", so send the bytes with this page's own headers.
    s = marked(s)
    return replace(s, "$mpdf->Output($downloadName, isset($_GET['download']) ? 'D' : 'I');", """$pdfBytes = $mpdf->Output('', 'S');
header('Content-Type: application/pdf');
header('Content-Disposition: ' . (isset($_GET['download']) ? 'attachment' : 'inline') . '; filename="' . $downloadName . '"');
header('Content-Length: ' . strlen($pdfBytes));
echo $pdfBytes;""")


ACCESS = "require_once __DIR__ . '/../../acounting/woodwork/includes/quote_access18.php';\n"


def saved(s):
    # The JSON reply and the WhatsApp text keep the plain link; only the email is signed.
    call = 'sendQuoteSavedNotification($pdo, $reference, $workType, $totalCost, $createdAt, '
    return replace(s, call + '$pdfUrl, $lang);', ACCESS + '        ' + call + 'quoteAccessEmailLink($pdo, $reference, $lang), $lang);')


def emailed(s):
    # $plainBody goes back to the browser in mailto_link, so it keeps the plain link.
    s = replace(s, "    $htmlBody = '<html>", '    ' + ACCESS + "    $emailUrl = quoteAccessEmailLink($pdo, (string)$quote['reference'], $lang);\n    $htmlBody = '<html>")
    return replace(s, "<p><a href=\"' . htmlspecialchars($pdfUrl,", "<p><a href=\"' . htmlspecialchars($emailUrl,")


PATCHES = {'generate_pdf.php': pdf, 'save_quotation.php': saved, 'send_quote_email.php': emailed}

if __name__ == '__main__':
    source, output = map(Path, sys.argv[1:])
    if source.resolve() == output.resolve():
        raise ValueError('Provide a separate destination to preserve the backup')
    result = PATCHES[output.name](source.read_bytes().decode())
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(result.encode())
