"""Build the calculators and the shared settings from this folder and the host's own pages.

Usage: python3 calculators/build.py path/to/live path/to/release
"live" is a copy of the web root. "release" receives only the files to add or replace.
The host's pages and the saved sliding amounts are read here and never copied into git.
"""
from pathlib import Path
import json
import re
import subprocess
import sys

here = Path(__file__).parent
KINDS = ["kitchen", "closet", "interior-door", "exterior-door"]


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected a unique anchor: {old[:80]}")
    return text.replace(old, new)


def section(text, start, end, new):
    if text.count(start) != 1:
        raise ValueError(f"Expected a unique anchor: {start[:80]}")
    a = text.index(start)
    return text[:a] + new + text[text.index(end, a):]


def options(live):
    """Fill in both sliding amounts from the calculator that has them today."""
    text = (here / "options.php").read_text()
    page = live("woodwork/calculators/interior-door.php")
    for mark, name in [("{{SLIDING_UNDER_2}}", "UNDER_2"), ("{{SLIDING_2_TO_4}}", "2_TO_4")]:
        found = re.findall(rf"const\s+SLIDING_SURCHARGE_{name}\s*=\s*(\d+(?:\.\d+)?)\s*;", page)
        if len(found) != 1:
            raise ValueError("The live interior door page no longer holds the sliding amounts")
        text = replace(text, f"'{mark}'", found[0])
    return text


def check_catalogue(live):
    """The finish lists in options.php must be the ones the studio draws."""
    script = """
const fs=require('fs'),[materials,doors]=process.argv.slice(1).map(p=>fs.readFileSync(p,'utf8'));
const rows=(text,name)=>eval(text.slice(text.indexOf('[',text.indexOf('const '+name+'=')),text.indexOf('];',text.indexOf('const '+name+'='))+1));
const names=r=>[r[0],r[1],r[2]];
console.log(JSON.stringify({woods:rows(materials,'woods').map(names),stones:rows(materials,'stones').map(names),doors:rows(doors,'woods').map(names),patterns:rows(doors,'patterns').map(p=>p.split('|'))}))"""
    assets = live.root / "assets/desk10"
    drawn = json.loads(subprocess.check_output(["node", "-e", script, str(assets / "materials.js"), str(assets / "doors.js")]))
    ours = json.loads(subprocess.check_output(["php", "-r", f"require '{here / 'options.php'}'; echo json_encode(designCatalogue());"]))
    for name, rows in drawn.items():
        if rows != ours[name]:
            raise ValueError(f"The studio's {name} list has changed. Update designCatalogue().")


def save_quotation(s):
    return replace(s, "    $details['_customer_name'] = $customerName;\n    $details['_customer_phone']", """    // The redesigned calculators send choices only. Their amounts are worked out here.
    if (isset($_POST['calculator'])) {
        require_once __DIR__ . '/../includes/calculator_pricing.php';
        [$workType, $totalCost, $calculations, $details] = calculatorSaved($pdo, $_POST, $details);
    }

    $details['_customer_name'] = $customerName;
    $details['_customer_phone']""")


SWITCHES = ["option_prices", "material_price", "finish_price", "accessories_price", "appliances_price", "total_in_result"]


def link(title, text):
    return f"""<div class="setting-card">
                        <h4>{title}</h4>
                        <p class="text-muted">{text}</p>
                        <a class="btn btn-primary" href="design_settings.php">افتح إعدادات الاستوديو والحاسبات</a>
                    </div>
"""


def admin_settings(s):
    s = section(s, "        <!-- Pricing Section -->", "        <!-- Gallery Section -->", f"""        <!-- Pricing Section -->
        <div class="content-section" id="pricing">
            <div class="settings-grid">
                    {link('الأسعار والمواد', 'انتقلت أسعار المطابخ والخزائن والأبواب وموادها وصورها ومقاساتها إلى صفحة واحدة يقرأ منها الاستوديو والحاسبات.')}            </div>
        </div>

""")
    s = section(s, '            <button class="nav-tab" data-tab="materials">', '            <button class="nav-tab" data-tab="gallery">', "")
    # Both cards sit inside the general settings form, so only a link replaces them.
    head = '                    <div class="setting-card">\n                        '
    s = section(s, head + "<h4>حدود أبعاد الأبواب (بالأمتار)</h4>", head + "<h4>إعدادات النظام</h4>",
                "                    " + link("مقاسات الأبواب والأسعار الظاهرة للعميل", "تُضبط الآن مع بقية إعدادات الاستوديو والحاسبات.") + "\n")
    a = s.index('                            <div class="form-group">\n                                <label class="form-label">إظهار أسعار الخيارات للمستخدمين</label>')
    b = s.index('                            <div class="form-group mt-3">\n                                <label class="form-label">تفعيل إلزام الاسم ورقم الجوال</label>', a)
    s = s[:a] + s[b:]
    for name in SWITCHES:
        if f'name="calculator_show_{name}"' in s:
            raise ValueError("A price switch is still on the old page")
    return s


def process_settings(s):
    """The switches moved, so saving the older forms must not turn them all off."""
    for name in SWITCHES:
        camel = "show" + "".join(part.title() for part in name.split("_"))
        s = replace(s, f"        $saveSetting('calculator_show_{name}', ${camel});\n", "")
        s = replace(s, f"    ${camel} = isset($_POST['calculator_show_{name}']) ? '1' : '0';\n", "")
    s, count = re.subn(r"    \$payload\['calculator_show_\w+'\] = isset\(\$_POST\['calculator_show_\w+'\]\) \? '1' : '0';\n", "", s)
    if count != len(SWITCHES) or "calculator_show_" in s:
        raise ValueError("Unexpected price switches in process_settings.php")
    return s


REDIRECT = """<?php
// The settings live in one place now.
header('Location: ../acounting/woodwork/admin_settings.php', true, 302);
exit;
"""


def main(live_root, release):
    def live(path):
        return (live_root / path).read_bytes().decode()
    live.root = live_root
    check_catalogue(live)
    files = {
        "woodwork/includes/design_options.php": options(live),
        "woodwork/includes/calculator_pricing.php": (here / "pricing.php").read_text(),
        "woodwork/includes/calculator_page.php": (here / "page.php").read_text(),
        "woodwork/handlers/calculator_price.php": (here / "price.php").read_text(),
        "woodwork/handlers/save_quotation.php": save_quotation(live("woodwork/handlers/save_quotation.php")),
        "woodwork/admin_settings.php": REDIRECT,
        "acounting/woodwork/design_settings.php": (here / "settings.php").read_text(),
        "acounting/woodwork/admin_settings.php": admin_settings(live("acounting/woodwork/admin_settings.php")),
        "acounting/woodwork/admin/handlers/process_settings.php": process_settings(live("acounting/woodwork/admin/handlers/process_settings.php")),
        "assets/calculator.css": (here / "calculator.css").read_text(),
        "assets/calculator.js": (here / "calculator.js").read_text(),
        **{f"woodwork/calculators/{kind}.php": f"<?php\n$calculator = '{kind}';\nrequire __DIR__ . '/../includes/calculator_page.php';\n" for kind in KINDS},
    }
    for path, text in files.items():
        (release / path).parent.mkdir(parents=True, exist_ok=True)
        (release / path).write_bytes(text.encode())


if __name__ == "__main__":
    source, out = map(Path, sys.argv[1:])
    if source.resolve() == out.resolve():
        raise ValueError("Keep the live copy separate")
    main(source, out)
