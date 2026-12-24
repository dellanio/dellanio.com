"""The street itself: pavement, road, river edge, lamp posts, wires, and plain stand-ins for everything not modelled yet.

    sh src/street/bake/run.sh ground.py [rua] [vizinhas] [--draft] [--samples 400]

Writes src/street/models/rua.glb and vizinhas.glb, and src/street/paints.json with the colour of every material.
The neighbours only have the measured width and height, the paint and the number of openings of the real houses.
The blocks behind (predios.csv) come from the city's open map of buildings, turned to the street's axes.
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
from houses import COLOURS, HERE as _, MODELS, railing, rect, roof  # noqa: E402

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


def house(n, W, top, floors, bays, arch=0.0, tiled=0.0, doors=(), balcony=(), gable=0.0):
    """A stand-in: wall, openings with frames and closed shutters, slabs with railings, cornice, parapet or roof."""
    k = Kit()
    wall, sash = f'wall{n}', f'sash{n}'
    cornice = top - (0.45 if tiled else 1.35)
    first = 4.2 if floors > 1 else cornice
    rise = (cornice - 0.35 - first) / max(1, floors - 1)
    step = W / bays
    half = min(0.56, step * 0.25)
    holes = []
    for f in range(floors):
        y = 0.0 if f == 0 else first + (f - 1) * rise
        for b in range(bays):
            c = step * (b + 0.5)
            door = f > 0 or b in doors
            sill = y + 0.02 if door else y + 0.95
            spring = y + (2.65 if f == 0 else min(2.75, rise - 0.75)) - arch * half
            op = opening(c, sill, spring, half, arch * half, 8)
            holes.append(op)
            k.reveal('frame', op, 0.02, -0.17, cell=0.8)
            k.mould('frame', op if door else np.vstack([op, op[:1]])[:-1], [(0, 0), (0, 0.045), (0.14, 0.055), (0.15, 0)], cell=0.8, caps=False)
            if not arch:
                k.mould('frame', [(c - half - 0.22, spring + 0.2), (c + half + 0.22, spring + 0.2)], [(0, 0), (0, 0.08), (0.06, 0.15), (0.1, 0.15), (0.1, 0)], cell=1)
            panes = []
            for s in (-1, 1):
                x0, x1 = sorted((c + s * 0.05, c + s * (half - 0.07)))
                hi = spring - 0.1
                panes += [rect(x0, a, x1, b_) for a, b_ in ((sill + (hi - sill) * 0.36, sill + (hi - sill) * 0.66), (sill + (hi - sill) * 0.7, hi))]
            k.wall(sash, op, panes, z=-0.12, cell=0.8)
            for p in panes:
                k.reveal(sash, p[::-1], -0.12, -0.15, closed=True, cell=1)
                k.wall('glass', p, z=-0.15, cell=1)
        if f in balcony:
            k.block('frame', (0.35, y - 0.14, 0), (W - 0.35, y, 0.6), cell=1.2)
            railing(k, 'iron', 0.42, W - 0.42, y, y + 0.95, 0.54, gap=0.14, rings=False, rail='iron')
    k.wall(wall, rect(0, 0, W, cornice + 0.05), holes, cell=0.5)
    for x in (0, W - 0.4):
        k.block('frame', (x, 0, 0), (x + 0.4, cornice, 0.05), skip='z- y- y+', cell=0.9)
    k.mould('frame', [(0, cornice), (W, cornice)], [(0, 0), (0, 0.1), (0.08, 0.18), (0.14, 0.34), (0.22, 0.38), (0.32, 0.42), (0.32, 0)], cell=0.8)
    if not tiled:
        k.wall(wall, rect(0, cornice + 0.3, W, top), z=0.02, cell=0.6)
        k.mould('frame', [(0, top - 0.12), (W, top - 0.12)], [(0, 0), (0, 0.1), (0.12, 0.12), (0.14, 0), (0.14, -0.25)], cell=1)
        for i in range(bays + 1):
            x = min(max(step * i, 0.16), W - 0.16)
            k.block('frame', (x - 0.16, cornice + 0.32, 0), (x + 0.16, top + 0.05, 0.08), cell=1)
        k.block('mortar', (0, top - 0.7, -13), (W, top - 0.6, 0.02), skip='y- z+ x- x+', cell=3)
    if tiled:
        low, ridge = cornice + 0.3, cornice + 0.3 + tiled
        roof(k, 0, W, (low, 0.3), (ridge, -6.5), lambda x: 1.0)
        back = [(low, -13.3), (ridge, -6.5)]
        k.grid('tile', points([[(x, *p) for x in np.linspace(0, W, 9)] for p in back]))
        for x, turn in ((0.0, -1), (W, 1)):  # the walls that carry it
            ends = points([[(x, cornice - 0.1, z), (x, y - 0.04, z)] for z, y in ((0.0, low), (-3.25, (low + ridge) / 2), (-6.5, ridge), (-13.2, low))])
            k.grid('side', ends[::turn])
    if gable:
        q = np.linspace(0, math.pi, 13)
        k.raised(wall, np.vstack([[(W * 0.2, top), (W * 0.8, top)], np.column_stack([W / 2 + W * 0.3 * np.cos(q), top + gable * np.sin(q) ** 0.7])[1:-1]]), -0.3, 0.1, cell=0.6)
    k.block('side', (0, 0, -14), (W, cornice, -0.02), skip='y- y+ z+', cell=3.5)
    return k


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


#        x      width top   floors bays  extras; heights and widths measured, see the design document
ROW = {
    1: (-57.5, 8.2, 12.6, 3, 2, {}),
    2: (-49.3, 7.7, 16.6, 4, 3, dict(balcony=(1,))),
    3: (-41.6, 8.2, 16.4, 4, 3, dict(arch=1.0, balcony=(1, 2), gable=2.2, doors=(1,))),
    4: (-33.4, 13.1, 13.6, 3, 5, dict(arch=1.0, balcony=(1,), doors=(0, 2, 4))),
    7: (17.5, 9.2, 10.9, 2, 3, dict(balcony=(1,), doors=(0, 2))),
    8: (26.7, 7.6, 10.9, 2, 3, dict(arch=0.4, balcony=(1,), doors=(1,))),
    9: (34.3, 9.7, 11.0, 2, 4, dict(balcony=(1,), tiled=1.9, doors=(1, 3))),
    10: (44.0, 8.1, 15.0, 3, 3, dict(arch=1.0, balcony=(1,), tiled=3.2, doors=(1,))),
    11: (52.1, 7.7, 15.4, 3, 3, dict(arch=1.0, balcony=(1,), tiled=3.4, doors=(0,))),
    12: (59.8, 25.3, 17.4, 5, 8, dict(doors=(3,))),
}
PLAIN = {'wall1': '#D3A798', 'wall2': '#B3ABA2', 'wall3': '#C9C4AE', 'wall4': '#C0D9E0', 'wall7': '#7B9ABA', 'wall8': '#B5B9C4', 'wall9': '#C1A9AC', 'wall10': '#D2BE6A', 'wall11': '#C3D8B8', 'wall12': '#A6BCC2',
         'sash1': '#d8d2c4', 'sash2': '#6b5a50', 'sash3': '#5d6b62', 'sash4': '#232E3C', 'sash7': '#e4e0d4', 'sash8': '#8d9bb0', 'sash9': '#e4e0d4', 'sash10': '#5e4a38', 'sash11': '#e4e0d4', 'sash12': '#39536b',
         'frame': '#E2DBCC', 'glass': '#15181b', 'iron': '#4d4a46', 'side': '#9b9184', 'tile': '#AB7254', 'mortar': '#8f877b',
         'tower0': '#b9b2a4', 'tower1': '#a38f63', 'tower2': '#c9c4b8', 'tower3': '#8f979c', 'far_bank': '#6e6354', 'bridge': '#b3a896', 'globe': '#ece8dd'}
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
    for n, (x, W, top, floors, bays, more) in ROW.items():
        k.join(house(n, W, top, floors, bays, **more), (x, 0, 0))
    with open(HERE / 'predios.csv', encoding='utf-8') as f:
        blocks = [[float(v) for v in row.values()] for row in csv.DictReader(f)]
    for i, (x0, x1, z0, z1, h) in enumerate(blocks):
        far = z0 > 100
        k.block(f'tower{int(rand.integers(4))}', (x0, 0, z0), (x1, h, z1), skip='y-' + (' z+' if far else ' z-'), cell=9)
        if h > 20:  # water tank and lift house
            a, b = (x0 + x1) / 2, (z0 + z1) / 2
            k.block('tower2', (a - 2.5, h, b - 2.5), (a + 2.5, h + 3.2, b + 2.5), skip='y-', cell=9)
    k.join(bridge())
    k.block('far_bank', (-420, WATER - 1, 142), (520, 0.2, 460), skip='y- z+ x- x+', cell=60)
    k.block('far_bank', (-420, WATER - 1, -60), (ENDS[0], 0.2, 142), skip='y- z+ z- x-', cell=60)  # the bends of the river
    k.block('far_bank', (ENDS[1], WATER - 1, -60), (520, 0.2, 142), skip='y- z+ z- x+', cell=60)
    for x0, x1 in ((-420, -57.5), (85.1, 520)):  # the ground beyond the houses
        k.block('far_bank', (x0, -1, -260), (x1, 0.02, -0.02), skip='y- z- x- x+', cell=60)
    return k


def main(argv):
    from light import WORK, finish, fresh
    paints = {**{h: COLOURS[h] for h in COLOURS}, 'rua': GROUND, 'vizinhas': PLAIN}
    (HERE.parent / 'paints.json').write_text(json.dumps(paints, indent=1) + '\n', encoding='utf-8')
    samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 400
    for name in [a for a in argv if a in ('rua', 'vizinhas')] or ['rua', 'vizinhas']:
        fresh()
        k = {'rua': rua, 'vizinhas': vizinhas}[name]()
        lo, hi, verts, tris = k.size()
        print(f'{name}: {np.round(lo, 1)} to {np.round(hi, 1)}, {verts} vertices, {tris} triangles')
        ob = k.to_object(name, paints[name])
        if '--draft' not in argv:
            finish(ob, MODELS / f'{name}.glb', samples, WORK / 'sky.exr', skip=('ground', 'river') if name == 'rua' else tuple(f'casa{n}' for n in ROW))


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
