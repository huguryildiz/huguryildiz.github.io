"""Build the contour terrain in Blender and store its heights in topographic-bg.js.

Run: blender -b --factory-startup --python-exit-code 1 --python scripts/build_topographic_terrain.py
"""
import base64
import re
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, noise

TARGET = Path(__file__).resolve().parents[1] / "public/assets/js/topographic-bg.js"
HALF = 20.0  # half width of the terrain in metres
SIDE = 81  # height samples per side; the page interpolates between them


def height(x, y):
    """Smooth hills from two octaves of Blender's fractal noise."""
    return 1.5 * noise.fractal(Vector((x * 0.17, y * 0.17, 5.3)), 1.0, 2.1, 2)


# build the terrain mesh
axis = np.linspace(-HALF, HALF, SIDE)
verts = [(x, y, height(x, y)) for y in axis for x in axis]
faces = [
    (j * SIDE + i, j * SIDE + i + 1, (j + 1) * SIDE + i + 1, (j + 1) * SIDE + i)
    for j in range(SIDE - 1)
    for i in range(SIDE - 1)
]
mesh = bpy.data.meshes.new("terrain")
mesh.from_pydata(verts, [], faces)

# read the heights back and pack them as the range plus 16-bit steps
coords = np.empty(len(mesh.vertices) * 3)
mesh.vertices.foreach_get("co", coords)
z = coords[2::3]
low, high = float(z.min()), float(z.max())
steps = np.round((z - low) / (high - low) * 65535).astype("<u2")
packed = np.array([low, high], "<f4").tobytes() + steps.tobytes()

# replace the string between the quotes of the HEIGHTS constant
source = TARGET.read_text(encoding="utf-8")
text = base64.b64encode(packed).decode()
source, count = re.subn(r"var HEIGHTS='[^']*'", f"var HEIGHTS='{text}'", source)
assert count == 1, "HEIGHTS constant not found"
TARGET.write_text(source, encoding="utf-8")
print(f"terrain: {SIDE}x{SIDE} heights, {low:.3f} to {high:.3f} m, {len(text)} characters")
