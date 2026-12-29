"""Pin the studio entry's release assets; never copy the host PHP into git.

Usage: python3 studio/version-entry.py original/studio.php built/assets release/studio.php
Use the same command with the static studio.html test fixture for local tests.
"""
from hashlib import sha256
from pathlib import Path
import re
import sys


def version_entry(entry, assets):
    title = "استوديو التصميم"
    entry, count = re.subn(r"<title>" + title + r"(?: 1[78])? \|", f"<title>{title} 18 |", entry)
    if count != 1:
        raise ValueError("Unexpected studio title")
    for name in ("desk10/editor.js", "desk10/plan.js", "desk10/suite.js", "pro14.js", "pro15.js", "pro16.css", "pro16.js", "view15.js"):
        path = "/assets/" + name
        digest = sha256((assets / name).read_bytes()).hexdigest()[:12]
        entry, count = re.subn(
            '"' + re.escape(path) + r'(?:\?v=1[78]-[a-f0-9]{12})?"',
            f'"{path}?v=18-{digest}"',
            entry,
        )
        if count != 1:
            raise ValueError(f"Missing or ambiguous asset reference: {path}")
    settings = '<script src="/assets/design/settings.js?v=18-%s"></script>' % sha256((assets / "design/settings.js").read_bytes()).hexdigest()[:12]
    if "design/settings.js" in entry:
        raise ValueError("Start from the entry released before the shared settings")
    if "<?php" in entry:
        # Public settings only: designStudioSettings() never returns a rate.
        guard = "?>\n<!doctype html>"
        if entry.count(guard) != 1:
            raise ValueError("Unexpected studio head")
        entry = entry.replace(guard, """require_once __DIR__ . '/includes/design_options.php';
try {
    $shared18 = isset($pdo) && $pdo instanceof PDO ? designStudioSettings($pdo) : null;
} catch (Throwable $error) {
    error_log('studio settings: ' . get_class($error));
    $shared18 = null;
}
?>
<!doctype html>""")
        settings = '<script type="application/json" id="shared18"><?= json_encode($shared18, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) ?></script>' + settings
    plan = '<script src="/assets/desk10/plan.js'
    if entry.count(plan) != 1:
        raise ValueError("Unexpected studio scripts")
    entry = entry.replace(plan, settings + plan)
    if "<?php" in entry:
        # Replace the embedded price list with the guarded admin include.
        start = entry.index("<?php if ($isManager): ?>")
        end = entry.index("<?php endif; ?>", start) + len("<?php endif; ?>")
        if "priceList10" not in entry[start:end]:
            raise ValueError("Unexpected admin block")
        entry = entry[:start] + entry[end:]
        if entry.count("</body>") != 1 or "$catalog" in entry:
            raise ValueError("Unexpected studio page")
        entry = entry.replace("</body>", "<?php if ($isManager) require dirname(__DIR__) . '/acounting/woodwork/includes/studio_admin18.php'; ?></body>")
    return entry


if __name__ == "__main__":
    source, assets, output = map(Path, sys.argv[1:])
    if source.resolve() == output.resolve():
        raise ValueError("Provide a separate destination to preserve the backup")
    result = version_entry(source.read_bytes().decode(), assets)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(result.encode())
