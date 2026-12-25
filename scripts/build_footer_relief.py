"""Draw the footer relief: the background terrain seen from the side.

Run: python3 scripts/build_footer_relief.py
Reads HEIGHTS from topographic-bg.js and writes two SVG masks, so the page colours them,
and the same profiles into footer-relief.js, which moves them.
"""
import base64
import json
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public/assets/js/topographic-bg.js"
OUT = ROOT / "public/assets/images/footer"
SCRIPT = ROOT / "public/assets/js/footer-relief.js"
SIDE = 81  # height samples per side, as in the source
WIDTH, HEIGHT, STEP = 2400, 180, 12  # picture size and sample distance in pixels
ROWS = 24  # profiles from the horizon to the front
FAR, NEAR = 112.0, 179.0  # baseline of the farthest and the nearest profile
RISE_FAR, RISE_NEAR = 108.0, 62.0  # height of the relief at those two baselines


def load():
    """Return the stored terrain, scaled to 0..1."""
    packed = base64.b64decode(re.search(r"HEIGHTS='([^']+)'", SOURCE.read_text()).group(1))
    return [v / 65535 for v in struct.unpack(f"<{SIDE * SIDE}H", packed[8:])]


def curve(a, b, c, d, t):
    """Catmull-Rom curve between b and c."""
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))


def profile(z, row, x):
    """Terrain height at one point of one row of samples."""
    u = x / WIDTH * (SIDE - 1)
    i, near = int(u), lambda k: z[row * SIDE + min(max(k, 0), SIDE - 1)]
    return curve(near(i - 1), near(i), near(i + 1), near(i + 2), u - i)


def source_row(k):
    """Row of the terrain that profile k follows."""
    return 6 + 2 * k


def store_profiles(z):
    """Write the profiles, one byte per height, and the shape of the picture into the script."""
    rows = bytes(round(255 * v) for k in range(ROWS) for v in z[source_row(k) * SIDE:(source_row(k) + 1) * SIDE])
    shape = {"rows": ROWS, "side": SIDE, "width": WIDTH, "height": HEIGHT,
             "base": [FAR, NEAR], "rise": [RISE_FAR, RISE_NEAR]}
    text = SCRIPT.read_text()
    text = re.sub(r"var PROFILES='[^']*'", lambda _: f"var PROFILES='{base64.b64encode(rows).decode()}'", text)
    text = re.sub(r"var SHAPE=\{[^}]*\}", lambda _: f"var SHAPE={json.dumps(shape, separators=(',', ':'))}", text)
    SCRIPT.write_text(text)


def main():
    z = load()
    store_profiles(z)
    xs = range(0, WIDTH + 1, STEP)
    skyline = [float(HEIGHT)] * len(xs)
    lines = []
    # draw from the front to the back, so that near land hides what is behind it
    for k in reversed(range(ROWS)):
        t = k / (ROWS - 1)
        base = FAR + (NEAR - FAR) * t**1.35
        rise = RISE_FAR + (RISE_NEAR - RISE_FAR) * t
        ys = [base - rise * profile(z, source_row(k), x) for x in xs]
        parts, drawing = [], False
        for n, (x, y) in enumerate(zip(xs, ys)):
            seen = y < skyline[n]
            if n and seen != drawing:
                # the line meets the land in front of it between two samples
                before, after = skyline[n - 1] - ys[n - 1], skyline[n] - y
                s = before / (before - after) if before != after else 0
                cut = f"{x - STEP + s * STEP:.0f} {ys[n - 1] + s * (y - ys[n - 1]):.1f}"
                parts.append(("M" if seen else "L") + cut)
            if seen:
                parts.append(("L" if parts else "M") + f"{x} {y:.1f}")
            drawing = seen
        skyline = [min(a, b) for a, b in zip(skyline, ys)]
        # the ridge is the strongest line; the front fades into the footer
        lines.append(f'<path opacity="{0.95 - 0.8 * t:.2f}" d="{"".join(parts)}"/>')

    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" preserveAspectRatio="none">'
    land = "L".join(f"{x} {y:.1f}" for x, y in zip(xs, skyline))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "relief-land.svg").write_text(f'{head}<path d="M0 {HEIGHT}L{land}L{WIDTH} {HEIGHT}Z"/></svg>\n')
    (OUT / "relief-lines.svg").write_text(
        f'{head}<g fill="none" stroke="#000" stroke-width="1.1" stroke-linejoin="round">{"".join(lines)}</g></svg>\n')


if __name__ == "__main__":
    main()
