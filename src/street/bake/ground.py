"""The street itself: pavement, road, river edge, lamp posts, wires; and what stands around it: the blocks behind, the bridge.

    sh src/street/bake/run.sh ground.py [rua] [vizinhas] [--draft] [--samples 400]

Writes src/street/models/rua.glb and vizinhas.glb, and src/street/paints.json with the colour of every material.
The blocks behind (predios.csv) are plain and come from the city's open map of buildings, turned to the street's axes; those that
photographs show are modelled in fundo.py.
"""
import csv
import json
import math
import sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import Kit, opening, points  # noqa: E402
from houses import COLOURS, MODELS  # noqa: E402
from fundo import ABSENT, COLOURS as BEHIND, LOWER, REPLACED, WINDOWS, row, write  # noqa: E402

FROM, TO = -92.0, 112.0  # where the street has posts and wires
ENDS = -330.0, 430.0  # where it is closed by trees
WATER = -1.5
rand = np.random.default_rng(12)


def waves(x, z, seed, size):
    """Smooth unevenness between -1 and 1."""
    r = np.random.default_rng(seed)
    out = 0
    for _ in range(9):
        a, k, p = r.uniform(0, 2 * math.pi), 2 * math.pi / (size * r.uniform(0.6, 1.8)), r.uniform(0, 7)
        out = out + np.sin((x * math.cos(a) + z * math.sin(a)) * k + p)
    return out / 4.5


def sheet(k, mat, xs, zs, height):
    x, z = np.meshgrid(xs, zs, indexing='ij')
    k.grid(mat, np.stack([x, height(x, z), z], -1)[:, ::-1])


def strip():
    k = Kit()
    near = lambda a, b, s: np.linspace(a, b, max(2, int(round((b - a) / s)) + 1))
    away = near(ENDS[0], FROM, 12.0)[:-1], near(TO, ENDS[1], 12.0)[1:]
    xs = np.concatenate([away[0], near(FROM, -36, 2.0), near(-36, 40, 0.8)[1:], near(40, TO, 2.0)[1:], away[1]])
    # houses' pavement, its kerb, the road with its camber, the river kerb
    sheet(k, 'walk', xs, points([0, 0.25, 0.7, 1.4, 2.3, 3.05]), lambda x, z: -0.006 * z + 0.004 * waves(x, z, 1, 4))
    kerb = points([(-0.16, 3.2), (-0.03, 3.2), (-0.018, 3.185), (-0.018, 3.05)])
    k.grid('stone', np.stack([np.column_stack([np.full(4, x), kerb[:, 0] + 0.006 * waves(x, 0.0, 2, 3), kerb[:, 1]]) for x in xs]))
    sheet(k, 'road', xs, near(3.2, 16.2, 1.3), lambda x, z: -0.15 + 0.1 * (1 - ((z - 9.7) / 6.5) ** 2) + 0.012 * waves(x, z, 3, 7))
    kerb = points([(0.0, 16.4), (0.0, 16.22), (-0.012, 16.2), (-0.17, 16.19)])
    k.grid('stone', np.stack([np.column_stack([np.full(4, x), kerb[:, 0] + 0.008 * waves(x, 0.0, 4, 3), kerb[:, 1]]) for x in xs])[:, ::1])
    # the trodden strip, finer because people stand on it
    fine = np.concatenate([away[0], near(FROM, -40, 1.6), near(-40, 44, 0.42)[1:], near(44, TO, 1.6)[1:], away[1]])
    bump = lambda x, z: (0.035 * waves(x, z, 5, 6) + 0.014 * waves(x, z, 6, 1.4)) * np.clip((z - 16.4) / 0.6, 0, 1) * np.clip((21.75 - z) / 0.5, 0, 1) + 0.0
    sheet(k, 'earth', fine, near(16.4, 21.5, 0.42), bump)
    # coping, worn round, and the wall: an upper band that stands out, a lower one down to the river bed
    worn = lambda x: 0.022 * waves(x, 0.0, 7, 2.3) + 0.012 * waves(x, 0.0, 8, 0.7)
    top = points([(0.0, 21.5), (0.045, 21.58), (0.06, 21.7), (0.055, 21.92), (0.02, 22.03), (-0.06, 22.07)])
    g = np.stack([np.column_stack([np.full(len(top), x), top[:, 0] + worn(x) * points([0.3, 1, 1, 1, 1.2, 1]), top[:, 1] + 0.6 * worn(x + 31)]) for x in fine])
    k.grid('coping', g[:, ::-1])
    face = lambda path: k.grid('bank', np.stack([np.column_stack([np.full(len(path), x), path[:, 0], path[:, 1] + 0.012 * waves(x, path[:, 0] * 3, 9, 2.5)]) for x in fine])[:, ::-1])
    face(points([(-0.06, 22.07), (-0.3, 22.08), (-0.56, 22.1), (-0.8, 22.12)]))
    face(points([(-0.8, 22.12), (-0.83, 22.06), (-0.84, 22.02)]))
    face(points([(-0.84, 22.02), (-1.1, 22.05), (-1.4, 22.08), (-1.7, 22.12), (-2.4, 22.2)]))
    for x in np.arange(FROM + 1.3, TO, 4.1):  # square drains
        k.block('drain', (x, -1.08, 22.02), (x + 0.13, -0.96, 22.065), skip='z- y-', cell=1)
    for _ in range(420):  # stones the river left at the foot
        x, r = rand.uniform(-45, 48), 0.05 + 0.13 * rand.power(0.5)
        k.ball('pebble', (x, WATER - 0.02 + rand.uniform(-0.05, 0.03), 22.12 + abs(rand.normal(0, 0.22))), r * rand.uniform(0.6, 1.2, 3) * points([1.3, 0.6, 1]), 7, 4)
    return k


def lamp_post(k, x, z=20.4):
    """Slim grey post with two white globes, held by two square blocks of concrete."""
    k.block('block', (x - 0.24, -0.05, z - 0.24), (x + 0.24, 0.42, z + 0.24), skip='y-', cell=0.3)
    k.block('block', (x + 0.3, -0.05, z - 0.2), (x + 0.72, 0.36, z + 0.2), skip='y-', cell=0.3)
    k.lathe('post', [(0.062, 0.4), (0.058, 0.9), (0.045, 0.94), (0.036, 4.1), (0.0, 4.14)], (x, 0, z), 10)
    for s in (-1, 1):
        a = np.linspace(0, math.pi / 2, 7)
        arm = [(x + s * 0.42 * math.sin(t), 3.72 + 0.16 * (1 - math.cos(t)), z) for t in a]
        k.tube('post', arm, 0.017, 7)
        k.lathe('post', [(0.0, 0.0), (0.05, 0.0), (0.062, 0.07), (0.05, 0.09)], (x + s * 0.42, 3.87, z), 10)
        k.ball('globe', (x + s * 0.42, 4.11, z), 0.165, 18, 10)


def pole(k, x, z=2.55, h=9.2):
    """Concrete pole of the power company, with a cross arm, insulators and the usual tangle lower down."""
    k.tube('pole', [(x, y, z) for y in np.linspace(-0.05, h, 9)], np.linspace(0.15, 0.095, 9), 10)
    for y, w in ((h - 0.35, 0.95), (h - 1.5, 0.55)):
        k.block('iron', (x - 0.045, y - 0.05, z - w), (x + 0.045, y + 0.05, z + w), skip='', cell=2)
        for t in (-0.92, -0.35, 0.92) if w > 0.9 else (-0.9, 0.9):
            k.lathe('insulator', [(0.0, 0.0), (0.03, 0.0), (0.05, 0.05), (0.03, 0.08), (0.045, 0.12), (0.0, 0.16)], (x, y + 0.05, z + t * w), 8)
    k.block('box', (x - 0.17, 5.4, z + 0.12), (x + 0.17, 5.95, z + 0.36), skip='', cell=1)


def wires(k, posts, z=2.55, h=9.2):
    ends = [(h - 0.12, t) for t in (-0.874, -0.33, 0.874)] + [(h - 1.3, t) for t in (-0.5, 0.5)] + [(6.5, 0.13), (6.32, -0.12), (6.1, 0.12), (5.7, 0.1)]
    for a, b in zip(posts[:-1], posts[1:]):
        n = 9
        for i, (y, t) in enumerate(ends):
            q = np.linspace(0, 1, n)
            sag = (0.28 if i < 5 else rand.uniform(0.35, 0.75)) * (b - a) / 26
            k.tube('wire', np.column_stack([a + (b - a) * q, y - 4 * sag * q * (1 - q), np.full(n, z + t)]), 0.011 if i < 5 else rand.uniform(0.013, 0.024), 4)


def bridge(x=115.0, wide=16.0, spans=7):
    """Ponte Princesa Isabel, just past house 12: a plain stand-in. Drawn as a wall facing us, then turned."""
    k = Kit()
    L = 120.0
    deck = lambda u: 0.3 + 0.7 * np.sin(math.pi * u / L)
    us = np.linspace(0, L, 29)
    step = L / spans
    arches = [opening(step * (i + 0.5), WATER - 0.9, -1.15, step / 2 - 0.8, 1.3 + 0.35 * math.sin(math.pi * (i + 0.5) / spans), 14) for i in range(spans)]
    k.wall('bridge', points([(0, WATER - 1), (L, WATER - 1), *[(u, deck(u)) for u in us[::-1]]]), arches, cell=1.2)
    for a in arches:
        k.reveal('bridge', a, 0.0, -wide, cell=4)
        k.mould('bridge', a, [(0, 0), (0, 0.08), (0.3, 0.08), (0.3, 0)], cell=1.2, caps=False)
    for i in range(spans + 1):  # piers with rounded noses
        k.lathe('bridge', [(0.8, WATER - 1), (0.8, -0.7), (0.0, -0.35)], (step * i, 0, 0), 10)
    top = points([(u, deck(u)) for u in us])
    k.mould('bridge', top, [(0, 0), (0, 0.18), (-0.12, 0.22), (-0.22, 0.08), (-0.22, 0)][::-1], cell=2, caps=False)
    k.mould('bridge', top + points([0, 0.8]), [(0, -0.24), (0, 0.06), (0.14, 0.06), (0.14, -0.24)], cell=2, caps=False)
    n = 0
    for u in np.arange(0.4, L, 0.42):
        y, post = float(deck(u)), n % 8 == 0
        a, b = (0.17, 0.95) if post else (0.055, 0.82)
        k.block('bridge', (u - a, y, -0.2 if post else -0.14), (u + a, y + b, 0.03 if post else -0.04), skip='y- z-', cell=2)
        if n % 48 == 24:
            k.tube('iron', [(u, y + 0.9, -0.1), (u, y + 4.6, -0.1)], [0.07, 0.045], 6)
            for s in (-0.4, 0.4):
                k.ball('globe', (u + s, y + 4.7, -0.1), 0.2, 8, 5)
            k.tube('iron', [(u - 0.4, y + 4.5, -0.1), (u + 0.4, y + 4.5, -0.1)], 0.03, 4)
        n += 1
    k.grid('mortar', np.stack([np.column_stack([us, deck(us), np.full(29, z)]) for z in (-wide, 0.0)]))
    out = Kit()
    for mat, (v, f, _) in k.parts.items():
        v = np.vstack(v)
        out.add(mat, np.column_stack([x - v[:, 2], v[:, 1], 22.0 + v[:, 0]]), f)
    return out


PLAIN = {'tower0': '#b9b2a4', 'tower1': '#a38f63', 'tower2': '#c9c4b8', 'tower3': '#8f979c', 'far_bank': '#6e6354', 'bridge': '#b3a896', 'mortar': '#8f877b', 'iron': '#4d4a46', 'globe': '#ece8dd'}
GROUND = {'walk': '#978D82', 'road': '#5A5957', 'stone': '#8b8378', 'earth': '#947C65', 'coping': '#7a6b58', 'bank': '#7D7062', 'drain': '#1c1916', 'pebble': '#5c5145', 'block': '#9a9184', 'post': '#7d8386', 'globe': '#ece8dd',
          'pole': '#9a9488', 'iron': '#5d5b57', 'insulator': '#5a4034', 'box': '#7e8285', 'wire': '#141414'}


def rua():
    k = strip()
    for x in np.arange(-9.6 - 15.4 * 5, TO, 15.4):
        lamp_post(k, x)
    posts = [-83.0, -57.0, -31.0, -5.2, 20.6, 46.4, 72.0, 98.0]
    for x in posts:
        pole(k, x)
    wires(k, posts)
    return k


def vizinhas():
    k = Kit()
    with open(HERE / 'predios.csv', encoding='utf-8') as f:
        blocks = [[float(v) for v in row.values()] for row in csv.DictReader(f)]
    tops = np.random.default_rng(5)
    for i, (x0, x1, z0, z1, h) in enumerate(blocks):
        far, paint = z0 > 100, f'tower{int(rand.integers(4))}'  # drawn for all of them, or the paint of the rest would change
        if i in REPLACED or i in ABSENT:
            continue
        h = LOWER.get(i, h)
        k.block(paint, (x0, 0, z0), (x1, h, z1), skip='y-' + (' z+' if far else ' z-'), cell=9)
        k.block('tower_claro', (x0 - 0.06, h - 0.75, z0 - 0.06), (x1 + 0.06, h + 0.12, z1 + 0.06), skip='y- y+' + (' z+' if far else ' z-'), cell=30)  # a parapet, over the last windows
        if h > 20:  # what stands on the roof: lift house, and a water tank on it or beside it
            a, b = x0 + (x1 - x0) * tops.uniform(0.35, 0.65), (z0 + z1) / 2
            w, t = tops.uniform(1.8, 3.2), tops.uniform(2.2, 3.4)
            k.block('tower_claro', (a - w, h, b - 2.5), (a + w, h + t, b + 2.5), skip='y-', cell=9)
            c, r = a + tops.choice([-1, 1]) * (w + 1.6) * (tops.random() < 0.6), tops.uniform(1.0, 1.5)
            k.lathe('tower_claro', [(r, 0), (r, 1.7), (0.01, 2.0)], (c, h + (t if c == a else 0), b), 10)
    k.join(row())
    k.join(bridge())
    k.block('far_bank', (-420, WATER - 1, 142), (520, 0.2, 460), skip='y- z+ x- x+', cell=60)
    k.block('far_bank', (-420, WATER - 1, -60), (ENDS[0], 0.2, 142), skip='y- z+ z- x-', cell=60)  # the bends of the river
    k.block('far_bank', (ENDS[1], WATER - 1, -60), (520, 0.2, 142), skip='y- z+ z- x+', cell=60)
    for x0, x1 in ((-420, -57.5), (85.1, 520)):  # the ground beyond the houses
        k.block('far_bank', (x0, -1, -260), (x1, 0.02, -0.02), skip='y- z- x- x+', cell=60)
    return k


def main(argv):
    from light import finish, fresh, front
    paints = {**{h: COLOURS[h] for h in COLOURS}, 'rua': GROUND, 'vizinhas': {**PLAIN, **{m: BEHIND[m] for m in sorted(row().parts)}}}
    write(HERE.parent / 'windows.json', WINDOWS)
    path = HERE.parent / 'paints.json'  # north.py keeps its own there too
    path.write_text(json.dumps({**json.loads(path.read_text(encoding='utf-8')), **paints}, indent=1) + '\n', encoding='utf-8')
    samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 400
    for name in [a for a in argv if a in ('rua', 'vizinhas')] or ['rua', 'vizinhas']:
        fresh()
        k = {'rua': rua, 'vizinhas': vizinhas}[name]()
        lo, hi, verts, tris = k.size()
        print(f'{name}: {np.round(lo, 1)} to {np.round(hi, 1)}, {verts} vertices, {tris} triangles')
        ob = k.to_object(name, paints[name])
        if '--view' in argv:
            front(name, argv[argv.index('--view') + 1], (-100, 0), (100, 76))
        if '--draft' not in argv:
            finish(ob, MODELS / f'{name}.glb', samples, skip=('ground', 'river') if name == 'rua' else ())


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
