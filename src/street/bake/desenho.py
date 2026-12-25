"""The row of houses as a drawing, for the wait while the street loads: flat paint and a list of pen strokes.

    sh src/street/bake/run.sh desenho.py [--check folder]

Seen by the camera that greets the visitor (`BANK` in ../Visitor.jsx), so that the drawing dissolves into the scene
without a step. Writes ../dawn/row.webp and ../dawn/row.json; --check also leaves the strokes as a picture.
Positions are tangents from the middle of that view: on any screen the drawing fits by scaling alone.
"""
import json
import math
import sys
from pathlib import Path
import numpy as np
import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from houses import COLOURS, HOUSES  # noqa: E402
from kit import Kit, linear  # noqa: E402
from light import WORK, fresh  # noqa: E402

OUT = HERE.parent / 'dawn'
EYE, TO = np.array([-1, 1.9, 143.4]), np.array([-1, 8.6, 0])  # as in ../Visitor.jsx
BOX = (-0.415, -0.0762, 0.635, 0.0865)  # left, foot, right, top
WIDE = 2704  # pixels of the painted picture; the strokes are found at twice that
ORDER = sorted(HOUSES, key=lambda n: HOUSES[n][1])


def camera(wide):
    scene, cam = bpy.context.scene, bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    u0, v0, u1, v1 = BOX
    cam.data.sensor_fit, cam.data.sensor_width, cam.data.clip_end = 'HORIZONTAL', 36, 1000
    cam.data.lens = 36 / (u1 - u0)
    cam.data.shift_x, cam.data.shift_y = (u0 + u1) / 2 / (u1 - u0), (v0 + v1) / 2 / (u1 - u0)
    d = TO - EYE
    cam.location, cam.rotation_euler = (EYE[0], -EYE[2], EYE[1]), (math.pi / 2 + math.atan2(d[1], -d[2]), 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    size(wide)


def size(wide):
    r, (u0, v0, u1, v1) = bpy.context.scene.render, BOX
    r.resolution_x, r.resolution_y = wide, round(wide * (v1 - v0) / (u1 - u0))


def shot(name):
    """Renders and hands back the numbers, first row at the top."""
    r = bpy.context.scene.render
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'OPEN_EXR', 'RGBA', '32'
    WORK.mkdir(parents=True, exist_ok=True)
    r.filepath = str(WORK / f'{name}.exr')
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(r.filepath)
    a = np.empty(len(img.pixels), np.float32)
    img.pixels.foreach_get(a)
    Path(r.filepath).unlink()
    return a.reshape(r.resolution_y, r.resolution_x, 4)[::-1]


def glowing(name, source):
    """A material that shows a number instead of light."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    glow, out = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial')
    if isinstance(source, tuple):
        glow.inputs['Color'].default_value = (*source, 1)
    elif source == 'normal':
        n = t.nodes.new('ShaderNodeVectorMath')
        n.operation, n.inputs[1].default_value, n.inputs[2].default_value = 'MULTIPLY_ADD', (0.5,) * 3, (0.5,) * 3
        t.links.new(t.nodes.new('ShaderNodeNewGeometry').outputs['Normal'], n.inputs[0])
        t.links.new(n.outputs[0], glow.inputs['Color'])
    else:
        t.links.new(t.nodes.new('ShaderNodeCameraData').outputs['View Z Depth'], glow.inputs['Strength'])
    t.links.new(glow.outputs[0], out.inputs[0])
    return m


def edges(ident, normal, depth, tones):
    """Where a draughtsman would put a line: the house ends, something stands out, a surface turns, the paint changes."""
    h, w = depth.shape
    mark = np.zeros((h, w), bool)
    for a, b in (((slice(None), slice(None, -1)), (slice(None), slice(1, None))), ((slice(None, -1), slice(None)), (slice(1, None), slice(None)))):
        away = np.abs(depth[a] - depth[b])
        on = (ident[a][..., 0] != ident[b][..., 0]) | (away > 0.3) | ((normal[a] * normal[b]).sum(-1) < 0.8)
        on |= np.abs(tones[ident[a][..., 1]] - tones[ident[b][..., 1]]) > 0.1
        nearer = depth[a] <= depth[b]  # the line belongs to what is in front
        mark[a] |= on & nearer
        mark[b] |= on & ~nearer
    return mark & (ident[..., 0] > 0)


def thin(a):
    """Zhang and Suen's thinning, down to lines one pixel wide."""
    a = np.pad(a, 1).astype(np.uint8)
    ring = ((-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1))
    while True:
        gone = 0
        for step in (0, 1):
            p = [np.roll(a, (-dy, -dx), (0, 1)) for dy, dx in ring]
            n = sum(p)
            turns = sum((p[i] == 0) & (p[(i + 1) % 8] == 1) for i in range(8))
            c = (p[0] * p[2] * p[4] == 0) & (p[2] * p[4] * p[6] == 0) if step == 0 else (p[0] * p[2] * p[6] == 0) & (p[0] * p[4] * p[6] == 0)
            out = (a == 1) & (n >= 2) & (n <= 6) & (turns == 1) & c
            gone += out.sum()
            a[out] = 0
        if not gone:
            return a[1:-1, 1:-1].astype(bool)


def follow(a):
    """Turns thin lines into strokes: from every end or crossing to the next, then the closed loops."""
    left = {(int(y), int(x)) for y, x in zip(*np.nonzero(a))}
    ring = ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, -1), (-1, 1))
    near = lambda p: [q for q in ((p[0] + dy, p[1] + dx) for dy, dx in ring) if q in left]
    strokes = []

    def walk(p):
        path, turn = [p], None
        left.discard(p)
        while True:
            q = near(path[-1])
            if not q:
                return path
            if turn is not None:  # the straightest way on
                q.sort(key=lambda s: -((s[0] - path[-1][0]) * turn[0] + (s[1] - path[-1][1]) * turn[1]))
            path.append(q[0])
            left.discard(q[0])
            back = path[max(0, len(path) - 5)]
            turn = (path[-1][0] - back[0], path[-1][1] - back[1])

    for p in sorted(p for p in left if len(near(p)) == 1):
        if p in left:
            strokes.append(walk(p))
    while left:
        strokes.append(walk(min(left)))
    return strokes


def simple(path, slack):
    """Douglas and Peucker: fewer points, none further than `slack` from the line."""
    p = np.array(path, float)[:, ::-1]
    keep, todo = {0, len(p) - 1}, [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d, q = p[b] - p[a], p[a + 1:b] - p[a]
        far = np.abs(d[0] * q[:, 1] - d[1] * q[:, 0]) / (np.hypot(*d) or 1) if np.hypot(*d) > 1 else np.hypot(*q.T)
        i = int(far.argmax())
        if far[i] > slack:
            keep.add(a + 1 + i)
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[sorted(keep)].astype(int)


def main(argv):
    fresh()
    scene, objects = bpy.context.scene, []
    for name in ORDER:
        build, x, *_ = HOUSES[name]
        k = Kit()
        k.join(build(), (x, 0, 0))
        objects.append(k.to_object(name, COLOURS[name]))
        for m in objects[-1].data.materials:  # or the next house would take this one's paint for its own
            m.name = f'{name}:{m.name}'
    bank = Kit()
    bank.block('bank', (-75, -1.7, 21.6), (95, -0.03, 22.1), skip='y-', cell=30)
    objects.append(bank.to_object('bank', {'bank': '#6E6354'}))
    camera(WIDE)
    scene.render.film_transparent = True
    bg = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value, bg.inputs['Strength'].default_value = (1, 1, 1, 1), 1.0
    scene.cycles.samples, scene.cycles.use_denoising = 48, True
    paint = shot('drawing_paint')

    scene.cycles.samples, scene.cycles.use_denoising, scene.render.filter_size = 1, False, 0.01
    size(WIDE * 2)
    layer = scene.view_layers[0]
    seen = {}
    for name in ('normal', 'depth'):
        layer.material_override = glowing(name, name)
        seen[name] = shot(f'drawing_{name}')
    layer.material_override = None
    tones = [0.0]
    for i, ob in enumerate(objects):
        colours = {**COLOURS.get(ob.name, {}), 'bank': '#6E6354'}
        for j, m in enumerate(ob.data.materials):
            part = m.name.split(':')[-1]
            tones.append(float(linear(colours[part]) @ [0.2126, 0.7152, 0.0722]) ** (1 / 2.2))
            ob.data.materials[j] = glowing(f'id{i}_{j}', ((i + 1) / 32, (len(tones) - 1) / 512, 0.0))
    ident = np.rint(shot('drawing_ident')[..., :2] * [32, 512]).astype(int)
    np.savez_compressed(WORK / 'desenho.npz', paint=paint, ident=ident, normal=seen['normal'][..., :3], depth=seen['depth'][..., 0], tones=tones)
    draw(argv)


def draw(argv):
    """From the numbers to the two files. Apart, so that it can be tried again without rendering."""
    d = np.load(WORK / 'desenho.npz')
    ident, depth = d['ident'], np.where(d['ident'][..., 0] > 0, d['depth'], 900.0)
    normal = d['normal'] * 2 - 1
    mark = thin(edges(ident, normal, depth, d['tones']))
    h, w = mark.shape
    u0, v0, u1, v1 = BOX
    result = {'box': BOX, 'size': [w, h], 'houses': []}
    column = lambda x: int(np.clip(round(((x - EYE[0]) / EYE[2] - u0) / (u1 - u0) * w), 0, w))  # where the façades' plane is cut
    for i, name in enumerate([*ORDER, 'bank']):
        mine = ident[..., 0] == i + 1
        strokes = [simple(s, 1.1) for s in follow(mark & mine) if len(s) >= 12]
        strokes.sort(key=len_of, reverse=True)  # the big shapes first, the details after
        if name == 'bank':
            ends = 0, w
        else:  # the first and the last reach as far as their cornices do
            ends = 0 if i == 0 else column(HOUSES[name][1]), w if i == len(ORDER) - 1 else column(HOUSES[ORDER[i + 1]][1])
        flat = [[int(v) for v in np.concatenate([s[0], np.diff(s, axis=0).ravel()])] for s in strokes]
        result['houses'].append({'name': name, 'from': ends[0], 'to': ends[1], 'lines': flat})
    OUT.mkdir(exist_ok=True)
    (OUT / 'row.json').write_text(json.dumps(result, separators=(',', ':')) + '\n', encoding='utf-8')
    np.save(WORK / 'desenho_paint.npy', d['paint'])
    if '--check' in argv:
        np.save(Path(argv[argv.index('--check') + 1]) / 'strokes.npy', mark)
    n = sum(len(q['lines']) for q in result['houses'])
    print(f"desenho: {n} strokes, {sum(len(s) // 2 for q in result['houses'] for s in q['lines'])} points, {(OUT / 'row.json').stat().st_size // 1024} KB")


def len_of(s):
    return float(np.hypot(*np.diff(s, axis=0).T).sum())


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    draw(args) if '--redraw' in args else main(args)
