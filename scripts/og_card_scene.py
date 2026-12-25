"""Scene of the link preview card: five dark glass plates, one etched sign on each, one line of light through all.

blender -b --factory-startup -P scripts/og_card_scene.py -- <out.png> <width> <samples>
From top to bottom: drones, ground sensors, water, quantum memories, living cells. The signs are illustrations.
"""
import math
import random
import sys

import bpy
from mathutils import Vector

out, width, samples = sys.argv[sys.argv.index('--') + 1:]
width = int(width)
TAU = 2 * math.pi
GAP, THICK = .51, .045                      # distance between the plates and their thickness
SPOT = (.60, .60)                           # where the light passes, in plate coordinates
LEFT, RIGHT = (-.44, .62), (.62, -.44)      # the two parts of a lower plate that stay in view

# ---------- renderer ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
link = sc.collection.objects.link
sc.render.engine = 'CYCLES'
sc.cycles.samples = int(samples)
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.cycles.transparent_max_bounces = 24
sc.cycles.sample_clamp_indirect = 3
sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.render.resolution_x, sc.render.resolution_y = width, width // 2
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
# use the graphics card where there is one, else the processor
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU'
except TypeError:
    print('no Metal device, rendering on the processor')


# ---------- materials ----------
def new(name):
    """A new material with its node tree, main shader and output."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    return m, m.node_tree, next(x for x in n if x.type == 'BSDF_PRINCIPLED'), next(x for x in n if x.type == 'OUTPUT_MATERIAL')


def glow(name, col, strength):
    """A surface that only gives light."""
    m, _, b, _ = new(name)
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Specular IOR Level'].default_value = 0
    b.inputs['Emission Color'].default_value = (*col, 1)
    b.inputs['Emission Strength'].default_value = strength
    return m


# smoked glass: mostly a dark glossy surface, and a little see-through
GLASS, tree, bsdf, end = new('smoked glass')
bsdf.inputs['Base Color'].default_value = (.010, .014, .020, 1)
bsdf.inputs['Roughness'].default_value = .34
bsdf.inputs['Coat Weight'].default_value = .35
bsdf.inputs['Coat Roughness'].default_value = .16
clear = tree.nodes.new('ShaderNodeBsdfTransparent')
clear.inputs[0].default_value = (.55, .66, .76, 1)
mix = tree.nodes.new('ShaderNodeMixShader')
mix.inputs[0].default_value = .86
tree.links.new(clear.outputs[0], mix.inputs[1])
tree.links.new(bsdf.outputs[0], mix.inputs[2])
tree.links.new(mix.outputs[0], end.inputs['Surface'])
# cool light for the signs, warm light for the line that joins them
LINE = glow('line', (.70, .84, .95), .62)
DIM = glow('dim', (.55, .72, .86), .20)
WAVE = glow('wave', (.60, .78, .92), .30)
CORE = glow('core', (.92, .97, 1.), 1.7)
BEAM = glow('beam', (1., .56, .28), 3.4)
HOT = glow('hot', (1., .80, .58), 7.)

# ---------- drawing on a plate ----------
Z = 0.                                      # height of the plate being drawn on


def P(a, b, z=0.):
    """A point on the plate: a and b run from -1 to 1, and (1, 1) is the front corner."""
    return a, -b, Z + .0015 + z


def curve(points, mat=None, w=.0044, closed=False):
    """A thin glowing line through the points."""
    cu = bpy.data.curves.new('line', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = w
    cu.bevel_resolution = 2
    s = cu.splines.new('POLY')
    s.points.add(len(points) - 1)
    s.use_cyclic_u = closed
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1)
    cu.materials.append(mat or LINE)
    link(bpy.data.objects.new('line', cu))


def ring(a, b, r, mat=None, w=.0044, n=72):
    """A circle that lies on the plate."""
    curve([P(a + r * math.cos(i / n * TAU), b + r * math.sin(i / n * TAU)) for i in range(n)], mat, w, True)


def discs(dots, mat):
    """Small round dots in one mesh; each dot is (a, b, radius)."""
    V, F = [], []
    for a, b, r in dots:
        k = len(V)
        V += [P(a + r * math.cos(i / 16 * TAU), b + r * math.sin(i / 16 * TAU), .001) for i in range(16)]
        F.append(tuple(range(k, k + 16))[::-1])
    me = bpy.data.meshes.new('dots')
    me.from_pydata(V, [], F)
    me.materials.append(mat)
    link(bpy.data.objects.new('dots', me))


def dotted(p, q, start, stop, gap=.045):
    """A dotted link from p to q that leaves both ends free."""
    d = math.dist(p, q)
    steps = [(start + i * gap) / d for i in range(int((d - start - stop) / gap) + 1)]
    discs([(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, .0072) for u in steps], LINE)


# ---------- the five signs ----------
def air():
    """Four drones, linked to each other and to the light."""
    S = [(-.62, -.02), (-.02, -.62), (-.36, .62), (.62, -.36)]
    for i, j in ((0, 1), (0, 2), (1, 3)):
        dotted(S[i], S[j], .25, .25)
    for p in S[2:]:
        dotted(p, SPOT, .25, .12)
    for a, b in S:
        for x in (-1, 1):
            curve([P(a - .11 * x, b - .11), P(a + .11 * x, b + .11)], w=.0058)      # two crossed arms
            for y in (-1, 1):
                ring(a + .125 * x, b + .125 * y, .082)                              # four rotors
        discs([(a, b, .034)], CORE)


def ground():
    """Two sensors with their radio waves."""
    for a, b in (LEFT, RIGHT):
        for r, mat in ((.09, LINE), (.18, LINE), (.27, DIM)):
            ring(a, b, r, mat)
        discs([(a, b, .030)], CORE)
        dotted((a, b), SPOT, .32, .12)


def water():
    """Rows of waves that stop around the light."""
    for k in range(-13, 14):
        row, run = k * .070, []
        for i in range(161):
            a = -.93 + 1.86 * i / 160
            fade = min(1, (1 - abs(a)) * 6)
            b = row + .030 * math.sin(a * 7 + row * 3) * fade + .014 * math.sin(a * 13 - row * 6) * fade
            if math.hypot(a - SPOT[0], b - SPOT[1]) > .17:
                run.append(P(a, b))
            elif len(run) > 2:
                curve(run, WAVE, .0034)
                run = []
        if len(run) > 2:
            curve(run, WAVE, .0034)


def quantum():
    """Two memories and the entangled link between them, two strands that turn around each other."""
    mid = (SPOT[0] - .25 * (LEFT[0] + RIGHT[0])) / .5       # the link bends through the light
    strands = [], []
    for i in range(241):
        u = i / 240
        a, b = ((1 - u) ** 2 * LEFT[k] + 2 * u * (1 - u) * mid + u * u * RIGHT[k] for k in (0, 1))
        da, db = (2 * (1 - u) * (mid - LEFT[k]) + 2 * u * (RIGHT[k] - mid) for k in (0, 1))
        n = math.hypot(da, db)
        s = .050 * math.sin(math.pi * u) ** .5 * math.sin(u * math.pi * 14)
        if .13 < u < .87:
            strands[0].append(P(a - db / n * s, b + da / n * s))
            strands[1].append(P(a + db / n * s, b - da / n * s))
    curve(strands[0])
    curve(strands[1], DIM)
    for a, b in (LEFT, RIGHT):
        ring(a, b, .185)
        ring(a, b, .135, DIM)
        ring(a, b, .085, DIM)
        discs([(a, b, .046)], CORE)


def life():
    """Cells with an uneven outline, a core and small grains, and the molecules between them."""
    rnd = random.Random(4)
    # place, size and shape of each cell
    cells = [(LEFT[0] - .02, LEFT[1] - .03, .205, 0), (LEFT[0] + .30, LEFT[1] + .10, .095, 2),
             (RIGHT[0] - .03, RIGHT[1] - .02, .205, 4), (RIGHT[0] + .10, RIGHT[1] + .30, .095, 1)]
    drift, grains = [], []
    for a, b, q, k in cells:
        def outline(scale):
            pts = []
            for i in range(80):
                v = i / 80 * TAU
                r = q * scale * (1 + .10 * math.sin(2 * v + k) + .06 * math.sin(3 * v + 2 * k))
                pts.append(P(a + r * math.cos(v), b + r * math.sin(v)))
            return pts
        curve(outline(1), closed=True)
        curve(outline(.86), DIM, .0036, True)
        turn = k * 1.3 + .6
        x, y = a + q * .26 * math.cos(turn), b + q * .26 * math.sin(turn)
        ring(x, y, q * .32, DIM)
        discs([(x, y, q * .15)], CORE)
        for i in range(7 if q > .1 else 2):
            w = turn + 1.4 + i * .55
            grains.append((a + q * .60 * math.cos(w), b + q * .60 * math.sin(w), q * .05))
    for _ in range(400):
        x, y = rnd.uniform(-.92, .92), rnd.uniform(-.92, .92)
        near = min(math.hypot(x - a, y - b) / (q + .02) for a, b, q, _k in cells)
        if len(drift) < 60 and 1.15 < near < 3.2 and x + y > -.1 and math.hypot(x - SPOT[0], y - SPOT[1]) > .13:
            drift.append((x, y, .0075 * (1.5 - near * .30)))
    discs(drift, LINE)
    discs(grains, LINE)


# ---------- plates and the light that joins them ----------
def plate(z):
    """A thin plate with round corners and a fine bevel that catches the light."""
    n, r = 14, .17
    V = []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(n + 1):
            v = (k + i / n) * TAU / 4
            V.append((sx * (1 - r) + r * math.cos(v), sy * (1 - r) + r * math.sin(v)))
    m = len(V)
    sides = [((i + 1) % m, i, m + i, m + (i + 1) % m) for i in range(m)]
    me = bpy.data.meshes.new('plate')
    me.from_pydata([(x, y, z) for x, y in V] + [(x, y, z - THICK) for x, y in V], [],
                   [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))] + sides)
    me.materials.append(GLASS)
    o = bpy.data.objects.new('plate', me)
    link(o)
    q = o.modifiers.new('bevel', 'BEVEL')
    q.width, q.segments, q.limit_method = .011, 4, 'ANGLE'


def lamp(p, power, size, col):
    """A small light that is itself out of sight."""
    data = bpy.data.lights.new('lamp', 'POINT')
    data.energy, data.shadow_soft_size, data.color = power, size, col
    o = bpy.data.objects.new('lamp', data)
    o.location = p
    o.visible_camera = o.visible_glossy = False
    link(o)


for k, sign in enumerate((life, quantum, water, ground, air)):      # from the lowest plate to the highest
    Z = k * GAP
    plate(Z)
    sign()
    ring(*SPOT, .062, BEAM, .0045)
    discs([(*SPOT, .024)], HOT)
    lamp((SPOT[0], -SPOT[1], Z + .15), 3.2, .04, (1., .56, .30))
curve([(SPOT[0], -SPOT[1], 0), (SPOT[0], -SPOT[1], 4 * GAP + 2.2)], BEAM, .0042)


# ---------- studio ----------
def area(p, sx, sy, power, col):
    """A soft light panel that faces the stack."""
    data = bpy.data.lights.new('panel', 'AREA')
    data.shape, data.size, data.size_y, data.energy, data.color = 'RECTANGLE', sx, sy, power, col
    o = bpy.data.objects.new('panel', data)
    o.location = p
    o.rotation_euler = (Vector((0, 0, 1)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    link(o)


world = bpy.data.worlds.new('dark room')
sc.world = world
world.use_nodes = True
next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.0012, .0018, .0028, 1)
area((-6.4, 6.4, 5.2), 9, 4.2, 34, (.66, .80, 1.))          # wide sheen from behind
area((-4, -4.5, 2.4), .5, 4, 60, (.80, .90, 1.))            # left edges
area((5, 5, 2.2), .5, 4, 110, (.72, .84, 1.))               # right edges

# ---------- camera: a long lens on the front corner; the stack stands right of the middle ----------
data = bpy.data.cameras.new('camera')
cam = bpy.data.objects.new('camera', data)
link(cam)
sc.camera = cam
lift, turn, far = math.radians(21.8), math.radians(-45), 30.
target = Vector((0, 0, 2 * GAP))
cam.location = target + far * Vector((math.cos(lift) * math.cos(turn), math.cos(lift) * math.sin(turn), math.sin(lift)))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
data.sensor_width = 36
data.lens = 36 * far / (1280 / 190)                         # one unit is 190 card pixels
data.shift_x = -(925 - 640) / 1280                          # the light line stands at card column 925
data.clip_end = 400
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
