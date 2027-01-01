#!/usr/bin/env python3
"""Copy door swatches and write an idempotent catalogue.

Usage: python3 studio/import_doors.py path/to/khashab-door-samples path/to/assets/doors
Re-running replaces the catalogue and overwrites the same image paths.
"""
from hashlib import sha256
from pathlib import Path
import json
import shutil
import sys

from PIL import Image


def average(path):
    with Image.open(path) as im:
        im = im.convert("RGB")
        im.thumbnail((32, 32))
        pixels = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())
    n = len(pixels)
    r = sum(p[0] for p in pixels) // n
    g = sum(p[1] for p in pixels) // n
    b = sum(p[2] for p in pixels) // n
    return f"#{r:02x}{g:02x}{b:02x}"


def main():
    src, dest = map(Path, sys.argv[1:3])
    rows = json.loads((src / "doors" / "doors-decors.json").read_text())
    if not isinstance(rows, list) or len(rows) != 16:
        raise SystemExit("doors-decors.json must contain the 16 door samples")
    dest.mkdir(parents=True, exist_ok=True)
    catalog = []
    seen = set()
    for row in rows:
        code = row["code"]
        image = Path(row["image"]).name
        if code in seen or ".." in image or not image.endswith(".jpg"):
            raise SystemExit(f"bad door sample {code}")
        seen.add(code)
        origin = src / "doors" / "swatches" / image
        if not origin.is_file():
            raise SystemExit(f"missing swatch {image}")
        shutil.copy2(origin, dest / image)
        with Image.open(origin) as im:
            width, height = im.size
        interior_only = code.startswith("CORE-")
        catalog.append({
            "code": code,
            "name_ar": row["name_ar"],
            "name_en": row["name_en"],
            "category": row["category"],
            "image": image,
            "usage": row.get("usage") or "",
            "kind": "core" if interior_only else "wood",
            "width": width,
            "height": height,
            "color": average(origin),
        })
    out = dest / "catalog.json"
    text = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    out.write_text(text)
    print(f"{len(catalog)} door samples, catalog {sha256(text.encode()).hexdigest()[:12]}")


if __name__ == "__main__":
    main()
