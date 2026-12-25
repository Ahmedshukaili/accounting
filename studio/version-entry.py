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
    entry, count = re.subn(r"<title>" + title + r"(?: 17)? \|", f"<title>{title} 17 |", entry)
    if count != 1:
        raise ValueError("Unexpected studio title")
    for name in ("desk10/plan.js", "desk10/suite.js", "pro15.js", "pro16.css", "pro16.js"):
        path = "/assets/" + name
        digest = sha256((assets / name).read_bytes()).hexdigest()[:12]
        entry, count = re.subn(
            '"' + re.escape(path) + r'(?:\?v=17-[a-f0-9]{12})?"',
            f'"{path}?v=17-{digest}"',
            entry,
        )
        if count != 1:
            raise ValueError(f"Missing or ambiguous asset reference: {path}")
    return entry


if __name__ == "__main__":
    source, assets, output = map(Path, sys.argv[1:])
    if source.resolve() == output.resolve():
        raise ValueError("Provide a separate destination to preserve the backup")
    result = version_entry(source.read_bytes().decode(), assets)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(result.encode())
