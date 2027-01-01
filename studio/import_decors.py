#!/usr/bin/env python3
"""Copy decor swatches and write an idempotent catalogue.

Usage: python3 studio/import_decors.py path/to/decor-samples path/to/assets/decors
Re-running replaces the catalogue and overwrites the same image paths. It does not duplicate entries.
"""
from hashlib import sha256
from pathlib import Path
import json
import shutil
import sys

from PIL import Image

from fix_decors import SKIP, average as swatch_average, needs_turn, prepare_image

SOURCES = ("egger", "edc26", "medad", "hijazi")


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
    rows = json.loads((src / "all-decors.json").read_text())
    if not isinstance(rows, list) or len(rows) < 700:
        raise SystemExit("all-decors.json is missing the catalogue")
    dest.mkdir(parents=True, exist_ok=True)
    catalog = []
    seen = set()
    for row in rows:
        source = row["source"]
        if source not in SOURCES:
            raise SystemExit(f"unknown source {source}")
        image = row["image"]
        if not image.startswith(source + "/swatches/") or ".." in image:
            raise SystemExit(f"bad image path {image}")
        key = (source, row["code"], row["finish_texture"], image)
        if key in seen or (source, str(row["code"])) in SKIP:
            continue
        seen.add(key)
        origin = src / image
        if not origin.is_file():
            raise SystemExit(f"missing swatch {image}")
        target = dest / image
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(origin, target)
        im = prepare_image(target, source, row.get("category") or "")
        width, height = im.size
        entry = {
            "source": source,
            "code": row["code"],
            "name": row.get("name") or "",
            "category": row.get("category") or "",
            "finish_texture": row.get("finish_texture") or "",
            "image": image,
            "suggested_use": row.get("suggested_use") or "",
            "width": width,
            "height": height,
            "color": swatch_average(im),
        }
        if needs_turn(im, entry["category"]):
            entry["turn"] = True
        catalog.append(entry)
    catalog.sort(key=lambda r: (r["source"], r["code"], r["finish_texture"]))
    out = dest / "catalog.json"
    text = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    out.write_text(text)
    digest = sha256(text.encode()).hexdigest()[:12]
    print(f"{len(catalog)} decors, catalog {digest}")


if __name__ == "__main__":
    main()
