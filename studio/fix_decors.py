#!/usr/bin/env python3
"""Crop catalogue frames and mark swatches whose grain must be turned upright.

Medad 8814 is a poster, not a material sample, and is left out of the catalogue.
"""
from pathlib import Path
import json
import sys

from PIL import Image

SKIP = {("medad", "8814")}
PLAIN = (
    "Uni Colors",
    "Whites & Uni colours",
    "White tones & Uni colours",
    "Fantasy Colors",
    "PerfectSense",
)


def average(im):
    sample = im.convert("RGB")
    sample.thumbnail((32, 32))
    pixels = list(sample.get_flattened_data() if hasattr(sample, "get_flattened_data") else sample.getdata())
    n = len(pixels)
    r = sum(p[0] for p in pixels) // n
    g = sum(p[1] for p in pixels) // n
    b = sum(p[2] for p in pixels) // n
    return f"#{r:02x}{g:02x}{b:02x}"


def whiteish(pixel):
    return pixel[0] > 245 and pixel[1] > 245 and pixel[2] > 245


def interior_white(im):
    w, h = im.size
    px = im.load()
    n = hit = 0
    for y in range(h // 4, max(h // 4 + 1, 3 * h // 4), 2):
        for x in range(w // 4, max(w // 4 + 1, 3 * w // 4), 2):
            n += 1
            hit += whiteish(px[x, y])
    return hit / max(n, 1)


def edge_average(pixels):
    n = len(pixels)
    return tuple(sum(p[i] for p in pixels) / n for i in range(3))


def interior_average(im):
    w, h = im.size
    px = im.load()
    pixels = [px[x, y] for y in range(h // 3, max(h // 3 + 1, 2 * h // 3), 2) for x in range(w // 3, max(w // 3 + 1, 2 * w // 3), 2)]
    return edge_average(pixels)


def pale_fringe(pixels, interior):
    # Scanner and catalogue crops leave a cream line that is lighter than the board.
    if min(interior) > 228:
        return False
    avg = edge_average(pixels)
    return min(avg) > 220 and sum(avg) > sum(interior) + 45


def crop_white_frame(im):
    im = im.convert("RGB")
    if interior_white(im) >= 0.35:
        return im
    w, h = im.size
    px = im.load()
    interior = interior_average(im)

    def col_white(x):
        pixels = [px[x, y] for y in range(h)]
        return sum(whiteish(p) for p in pixels) / h > 0.92 or pale_fringe(pixels, interior)

    def row_white(y):
        pixels = [px[x, y] for x in range(w)]
        return sum(whiteish(p) for p in pixels) / w > 0.92 or pale_fringe(pixels, interior)

    left = 0
    while left < min(16, w // 5) and col_white(left):
        left += 1
    right = 0
    while right < min(16, w // 5) and col_white(w - 1 - right):
        right += 1
    top = 0
    while top < min(16, h // 5) and row_white(top):
        top += 1
    bot = 0
    while bot < min(16, h // 5) and row_white(h - 1 - bot):
        bot += 1
    if not (left or right or top or bot):
        return im
    if w - left - right < 24 or h - top - bot < 24:
        return im
    return im.crop((left, top, w - right, h - bot))


def median_colour(im, box):
    crop = im.crop(box).convert("RGB")
    crop.thumbnail((24, 24))
    pixels = list(crop.get_flattened_data() if hasattr(crop, "get_flattened_data") else crop.getdata())
    pixels.sort()
    return pixels[len(pixels) // 2]


def dist(a, b):
    return sum(abs(x - y) for x, y in zip(a, b))


def crop_medad_margin(im):
    """Drop a scan edge or a catalogue photo beside the material."""
    im = im.convert("RGB")
    w, h = im.size
    centre = median_colour(im, (w // 4, h // 4, 3 * w // 4, 3 * h // 4))

    px = im.load()

    def col_off(x):
        # A catalogue photo can share the material's median colour and still cover part of the column.
        span = range(h // 8, 7 * h // 8)
        odd = sum(dist(px[x, y], centre) > 42 for y in span) / max(1, len(span))
        # Printed catalogue text is white on a sample that is not itself white.
        printed = centre[0] < 230 and sum(whiteish(px[x, y]) for y in span) / max(1, len(span)) > 0.08
        return odd > 0.18 or printed

    def row_off(y):
        return sum(dist(px[x, y], centre) > 42 for x in range(w // 8, 7 * w // 8)) / max(1, len(range(w // 8, 7 * w // 8))) > 0.18

    left = 0
    while left < w * 45 // 100 and col_off(left):
        left += 1
    right = 0
    while right < w * 45 // 100 and col_off(w - 1 - right):
        right += 1
    top = 0
    while top < h * 45 // 100 and row_off(top):
        top += 1
    bot = 0
    while bot < h * 45 // 100 and row_off(h - 1 - bot):
        bot += 1
    if w - left - right < w * 0.4 or h - top - bot < h * 0.4:
        return im
    if not (left or right or top or bot):
        return im
    return im.crop((left, top, w - right, h - bot))


def grain(im):
    grey = im.convert("L")
    w, h = grey.size
    px = grey.load()
    dx = dy = 0
    for y in range(h // 5, max(h // 5 + 1, 4 * h // 5), 2):
        for x in range(w // 5, max(w // 5 + 1, 4 * w // 5), 2):
            dx += abs(px[min(x + 1, w - 1), y] - px[x, y])
            dy += abs(px[x, min(y + 1, h - 1)] - px[x, y])
    return dx, dy


def needs_turn(im, category):
    if any(category.startswith(name) or name in category for name in PLAIN):
        return False
    dx, dy = grain(im)
    return dy > dx * 1.28


def prepare_image(path, source, category):
    with Image.open(path) as opened:
        original = opened.convert("RGB")
    im = crop_white_frame(original)
    if source == "medad":
        im = crop_medad_margin(im)
    if im.size != original.size:
        im.save(path, quality=92)
    return im


def main():
    root = Path(sys.argv[1])
    catalog_path = root / "catalog.json"
    rows = json.loads(catalog_path.read_text())
    kept = []
    turned = 0
    for row in rows:
        if (row["source"], str(row["code"])) in SKIP:
            continue
        path = root / row["image"]
        im = prepare_image(path, row["source"], row.get("category") or "")
        row["width"], row["height"] = im.size
        row["color"] = average(im)
        if needs_turn(im, row.get("category") or ""):
            row["turn"] = True
            turned += 1
        else:
            row.pop("turn", None)
        kept.append(row)
    catalog_path.write_text(json.dumps(kept, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(kept)} decors, {turned} turned upright, skipped {len(rows) - len(kept)}")


if __name__ == "__main__":
    main()
