"""Some 300 m further north, past the bridge: the Ginásio Pernambucano, the palace of the Assembly beside it and the
square before them, measured on three free photographs at once (see ../NOTAS.md).

    sh src/street/bake/run.sh north.py [ginasio] [palacio] [praca] [--view folder] [--relief] [--draft] [--samples 512]

Everything here counts x from the school's southern corner; SCHOOL is where that stands in the street.
"""
import math
import sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import Kit, arc, opening, points, runs  # noqa: E402
from houses import MODELS, fanlight, fill, glazing, louvre, rect, roof, stadium, tails  # noqa: E402

SCHOOL = 262.0
PALACE = -41.2  # its middle; the front of its porch, of its wings, and its back:
PORCH, WINGS, BACK = -10.8, -17.0, -32.8


def turned(k, way, at, names=()):
    """A façade built facing the river, turned to face north (1) or south (-1), its left corner at (x, z)."""
    out, names = Kit(), dict(names)
    for mat, (v, f, _) in k.parts.items():
        v = np.vstack(v)
        out.add(names.get(mat, mat), np.column_stack([way * v[:, 2] + at[0], v[:, 1], -way * v[:, 0] + at[1]]), f)
    return out


def around(k, mat, plan, profile, cell=1.2):
    """Runs a profile of (distance out, height), bottom to top, around the corners of a building. `plan` is its outline
    as (x, z), left to right as one looks at each side."""
    plan, prof = points(plan), points(profile)
    d = np.diff(plan, axis=0)
    long = np.linalg.norm(d, axis=1)
    d /= long[:, None]
    n = np.stack([-d[:, 1], d[:, 0]], 1)  # outwards
    m = np.vstack([n[:1], n[:-1] + n[1:], n[-1:]])
    m[1:-1] /= (m[1:-1] * n[1:]).sum(1, keepdims=True)
    for i in range(len(d)):
        s = np.linspace(0, 1, max(1, int(round(long[i] / cell))) + 1)[:, None]
        for part in runs(prof):
            q = prof[part]
            a = plan[i] + (plan[i + 1] - plan[i]) * s
            g = np.zeros((len(s), len(q), 3))
            for j, (out, y) in enumerate(q):
                p = a + (m[i] * (1 - s) + m[i + 1] * s) * out
                g[:, j] = np.column_stack([p[:, 0], np.full(len(s), y), p[:, 1]])
            k.grid(mat, g)


def flat(k, mat, x0, y0, x1, y1, z):
    k.grid(mat, np.array([[(x0, y0, z), (x0, y1, z)], [(x1, y0, z), (x1, y1, z)]]))


# --- the school ------------------------------------------------------------------------------------------------
WIDE, MIDDLE = 68.3, 34.27
BAYS = [2.67, 6.05, 9.44, 12.86, 17.6, 21.37, 25.2, 28.25, 31.24, MIDDLE, 37.27, 40.31, 43.34, 47.12, 51.16, 55.54, 58.91, 62.3, 65.66]
POSTS = [0.35, 15.1, 23.55, 44.9, 53.32, WIDE - 0.35]


def key(k, x0, x1, y0, y1, z):
    """The Greek key along the parapet: bars hooked at both ends, one row from above and one from below, interlocked."""
    n = max(1, round((x1 - x0) / 2.1))
    p, h, w = (x1 - x0) / n, y1 - y0, 0.042

    def bar(points_):
        for (xa, ya), (xb, yb) in zip(points_[:-1], points_[1:]):
            xa, xb = sorted((xa, xb))
            lo, hi = sorted((ya, yb))
            xa, xb = max(x0, xa - w), min(x1, xb + w)
            if xb - xa > w:
                flat(k, 'trim', xa, y0 + h * lo - w * (lo > 0.02), xb, y0 + h * hi + w * (hi < 0.98), z)
    for i in range(n + 1):
        for top, start in ((True, x0 + i * p), (False, x0 + (i - 0.5) * p)):
            a, b = start + 0.03 * p, start + 0.97 * p
            f = (lambda y: y) if top else (lambda y: 1 - y)
            bar([(a, f(0.97)), (b, f(0.97))])
            for e, s in ((a, 1), (b, -1)):
                bar([(e, f(0.97)), (e, f(0.24)), (e + s * 0.3 * p, f(0.24)), (e + s * 0.3 * p, f(0.55))])


def school_window(k, c, high, left='curtain_pale', right='curtain_pale'):
    foot, spring, half = (6.28, 8.71, 0.58) if high else (1.32, 3.54, 0.61)
    op = opening(c, foot, spring, half, half, 12)
    k.reveal('trim', op, 0.05, -0.2, cell=0.8)
    k.mould('trim', op[1:-1], [(0, 0), (0, 0.06), (0.04, 0.08), (0.2, 0.08), (0.26, 0.05), (0.26, 0)], cell=0.6)
    z, bar = -0.12, spring - 0.09
    holes = [fanlight(k, 'shutter', c, spring + 0.03, half - 0.12, 'glass', 'glass', z=z, lobes=3 if high else 7)]
    low = foot + (0.12 if high else 0.72)
    panes = [(rect(*sorted((c + s * 0.06, c + s * (half - 0.1)))[:1], low, sorted((c + s * 0.06, c + s * (half - 0.1)))[1], bar - 0.13), g) for s, g in ((-1, left), (1, right))]
    k.wall('shutter', op, holes + [p for p, _ in panes], z=z, cell=0.9)
    for p, g in panes:
        k.reveal('shutter', p[::-1], z, z - 0.04, closed=True, cell=2)
        flat(k, g, *p[0], *p[2], z - 0.04)
        glazing(k, 'shutter', p, 1, 4 if high else 3, z=z, half=0.016)
        if not high:
            louvre(k, 'shutter', p[0][0], foot + 0.12, p[2][0], low - 0.1, z + 0.012, 0.085)
    k.block('shutter', (c - half, bar - 0.06, z), (c + half, bar + 0.05, z + 0.05), skip='z- x- x+', cell=2)
    return op


def bands(k, cuts, x0, x1):
    """The string courses between the springings of the arches; `cuts` are (from, to) to leave out."""
    for y, cut in ((8.48, cuts[1]), (3.32, cuts[0])):
        x = x0
        for a, b in sorted(cut) + [(x1, x1)]:
            if a - x > 0.05:
                k.mould('trim', [(x, y), (a, y)], [(0, 0), (0, 0.05), (0.05, 0.075), (0.18, 0.075), (0.22, 0.04), (0.22, 0)], cell=1.4, caps=False)
            x = b


def school_post(k, x, wide=0.3):
    for y0, y1, w, out in ((0.0, 1.23, wide + 0.06, 0.17), (1.23, 4.45, wide, 0.12), (5.6, 6.42, wide + 0.06, 0.17), (6.42, 9.66, wide, 0.12)):
        a, b = max(0, x - w), x + w
        k.block('trim', (a, y0, 0), (b, y1, out), skip='z- y-', cell=0.8)
    for y in (4.45, 9.66):
        k.mould('trim', [(x - wide - 0.02, y), (x + wide + 0.02, y)], [(0, 0), (0, 0.13), (0.06, 0.17), (0.2, 0.17), (0.27, 0.2), (0.27, 0)], cell=1)


def school_end():
    """The school's short side, two windows deep, as the photograph across the river shows the northern one."""
    k, deep = Kit(), 7.6
    bays = (1.95, 5.2)
    holes = [school_window(k, c, high) for c in bays for high in (True, False)]
    k.wall('wall', rect(0, 0, deep, 10.7), holes, cell=0.9)
    school_post(k, 0.35)
    bands(k, *([[(c - w, c + w) for c in bays] for w in (0.61, 0.58)],), 0.65, deep)
    k.wall('wall', rect(0.7, 10.8, deep, 11.52), z=0.02, cell=0.5)
    key(k, 0.8, deep - 0.1, 10.86, 11.48, 0.035)
    return k


def ginasio():
    """Two floors of nineteen arched windows, a gable over the middle and a Greek key all along the parapet."""
    k = Kit()
    holes, cut = [], ([], [])
    dark = {(6, False): ('glass', 'glass'), (14, False): ('curtain_pale', 'glass'), (16, False): ('glass', 'curtain_pale'), (3, True): ('curtain', 'curtain_pale')}
    for i, c in enumerate(BAYS):
        for high in (True, False):
            if not high and i == 9:
                continue  # the door
            holes.append(school_window(k, c, high, *dark.get((i, high), ('curtain_pale',) * 2)))
            w = 0.58 if high else 0.61
            cut[high].append((c - w, c + w))
    for x in POSTS:
        for row in cut:
            row.append((x - 0.3, x + 0.3))
        school_post(k, x)

    # --- the door, under a small temple front of its own
    c = MIDDLE
    op = opening(c, 0.3, 3.25, 1.1, 1.1, 18)
    holes.append(op)
    cut[0].append((c - 2.15, c + 2.15))
    k.reveal('trim', op, 0.05, -0.35)
    k.mould('ochre', op, [(0, 0), (0, 0.07), (0.05, 0.09), (0.22, 0.09), (0.26, 0.05), (0.26, 0)], caps=False, cell=0.6)
    leaves = [rect(*sorted((c + s * 0.1, c + s * 0.98))[:1], a, sorted((c + s * 0.1, c + s * 0.98))[1], b) for s in (-1, 1) for a, b in ((0.5, 1.25), (1.4, 2.25), (2.4, 3.1))]
    fill(k, 'shutter', op, [], leaves, z=-0.25, cell=0.7)
    k.block('shutter', (c - 1.1, 3.2, -0.25), (c + 1.1, 3.32, -0.18), skip='z- x- x+', cell=2)
    k.block('shutter', (c - 0.04, 0.3, -0.25), (c + 0.04, 3.2, -0.21), skip='z-', cell=2)
    for s in (-1, 1):
        x = c + s * 1.77
        k.lathe('ochre', [(0.33, 0.3), (0.33, 0.42), (0.27, 0.48), (0.245, 0.56), (0.235, 2.5), (0.215, 4.4), (0.25, 4.44), (0.25, 4.5), (0.29, 4.6)], (x, 0, 0.72), 14)
        k.block('ochre', (x - 0.31, 4.6, 0.41), (x + 0.31, 4.74, 1.03), skip='', cell=1)
        k.block('ochre', (x - 0.26, 0.3, 0), (x + 0.26, 4.74, 0.1), cell=0.9)
    k.block('ochre', (c - 2.1, 4.74, 0), (c + 2.1, 5.22, 1.0), skip='z-', cell=0.7)
    slab = [(-2.1, 0), (-2.1, 1.0), (2.1, 1.0), (2.1, 0)]
    around(k, 'ochre', [(c + a, b) for a, b in slab], [(0, 5.22), (0.05, 5.24), (0.12, 5.34), (0.2, 5.38), (0.2, 5.46), (0, 5.47)])
    k.wall('wall', points([(c - 2.0, 5.46), (c + 2.0, 5.46), (c, 6.0)]), z=0.9, cell=0.8)
    k.mould('ochre', [(c - 2.35, 5.42), (c, 6.04), (c + 2.35, 5.42)], [(0, 0), (0, 1.1), (0.05, 1.2), (0.13, 1.22), (0.16, 1.18), (0.16, 0)], cell=1)
    k.block('stone', (c - 2.7, 0, 0), (c + 2.7, 0.15, 1.75), skip='z- y-', cell=0.7)
    k.block('stone', (c - 2.45, 0.15, -0.35), (c + 2.45, 0.3, 1.35), skip='z- y-', cell=0.7)

    # --- wall, entablatures, cornice
    k.wall('wall', rect(0, 0, WIDE, 10.7), holes, cell=0.62)
    bands(k, cut, 0, WIDE)
    U = [(0, -7.6), (0, 0), (WIDE, 0), (WIDE, -7.6)]
    around(k, 'trim', U, [(0, 4.71), (0.1, 4.71), (0.1, 4.93), (0.13, 4.95), (0.13, 5.17), (0.17, 5.21), (0.24, 5.32), (0.33, 5.37), (0.35, 5.52), (0.3, 5.59), (0, 5.62)])
    around(k, 'trim', U, [(0, 6.19), (0.06, 6.2), (0.06, 6.26), (0, 6.28)], cell=2.5)
    around(k, 'trim', U, [(0, 9.92), (0.11, 9.92), (0.11, 10.14), (0.14, 10.16), (0.14, 10.36), (0.2, 10.41), (0.3, 10.46), (0.42, 10.5), (0.45, 10.6), (0.4, 10.67), (0, 10.72)])

    # --- parapet, with its piers
    around(k, 'trim', U, [(0.03, 10.66), (0.03, 10.82), (-0.04, 10.84), (-0.04, 11.5), (0.03, 11.52), (0.03, 11.78), (0.1, 11.84), (0.14, 11.94), (0.14, 12.06), (0.04, 12.1), (-0.35, 12.1)])
    edges = [0.0, *POSTS[1:-1], WIDE]
    for i, x in enumerate(edges):
        a, b = (x, x + 0.7) if i == 0 else (x - 0.7, x) if i == 5 else (x - 0.38, x + 0.38)
        k.block('trim', (a, 10.7, -0.05), (b, 12.02, 0.08), skip='z- y-', cell=0.8)
    for x0, x1 in ((0.7, edges[1] - 0.38), (edges[1] + 0.38, edges[2] - 0.38), (edges[2] + 0.38, MIDDLE - 5.6), (MIDDLE + 5.6, edges[3] - 0.38), (edges[3] + 0.38, edges[4] - 0.38), (edges[4] + 0.38, WIDE - 0.7)):
        k.wall('wall', rect(x0, 10.8, x1, 11.52), z=-0.02, cell=0.5)
        key(k, x0 + 0.06, x1 - 0.06, 10.87, 11.47, -0.004)

    # --- gable
    k.wall('wall', points([(MIDDLE - 10.2, 10.6), (MIDDLE + 10.2, 10.6), (MIDDLE, 14.05)]), z=0.18, cell=0.9)  # clear of the parapet's coping behind it
    k.mould('trim', [(MIDDLE - 11.0, 10.35), (MIDDLE, 14.0), (MIDDLE + 11.0, 10.35)], [(0, 0), (0, 0.22), (0.08, 0.25), (0.14, 0.34), (0.24, 0.42), (0.36, 0.45), (0.4, 0.4), (0.4, -0.3)], cell=0.9)

    # --- the ends, the roof
    ends = {'wall': 'wall_side', 'trim': 'side'}
    k.join(turned(school_end(), 1, (WIDE, 0), ends))
    k.join(turned(school_end().mirrored(3.8), -1, (0, -7.6), ends))
    k.block('wall_side', (0.02, 0, -7.6), (WIDE - 0.02, 10.9, -0.3), skip='y- z+ x- x+', cell=6)
    l, r = MIDDLE - 13.4, MIDDLE + 13.4
    roof(k, l, r, (10.95, -0.45), (13.0, -4.3), lambda x: min(1, (x - l) / 3.9, (r - x) / 3.9), pitch=0.3)
    k.tube('mortar', [(l + 3.9, 13.05, -4.3), (r - 3.9, 13.05, -4.3)], 0.13, 6)
    for x, s in ((l, 1), (r, -1)):
        k.tube('mortar', [(x, 11.0, -0.45), (x + s * 3.9, 13.05, -4.3)], 0.12, 6)
        k.grid('tile', np.array([[(x, 10.95, -0.45), (x + s * 3.9, 13.0, -4.3)], [(x, 10.95, -8.2), (x + s * 3.9, 13.0, -4.3)]])[::s])
    for s in (-1, 1):
        g = np.array([[(MIDDLE, 14.35, z), (MIDDLE + s * 10.9, 10.75, z)] for z in (0.1, -4.3, -7.6)])
        k.grid('tile', g if s > 0 else g[::-1])
    return k


# --- the palace ------------------------------------------------------------------------------------------------
def palace_bay(k, c, blind=False, glass=('glass', 'glass')):
    """A tall window under a little gable, over an arched door. Returns the holes for the wall."""
    top = opening(c, 7.8, 11.66, 0.98, 0)
    k.reveal('trim', top, 0.06, -0.3, cell=1.5)
    k.mould('trim', top, [(0, 0), (0, 0.06), (0.06, 0.09), (0.3, 0.09), (0.34, 0.13), (0.46, 0.13), (0.46, 0)], caps=False, cell=1.2)
    k.block('trim', (c - 1.32, 12.1, 0), (c + 1.32, 12.6, 0.07), cell=1.4)
    k.mould('trim', [(c - 1.48, 12.6), (c + 1.48, 12.6)], [(0, 0), (0, 0.09), (0.06, 0.2), (0.14, 0.26), (0.18, 0.26), (0.18, 0)], cell=1.7)
    k.wall('trim', points([(c - 1.3, 12.78), (c + 1.3, 12.78), (c, 13.42)]), z=0.07, cell=1.5)
    k.mould('trim', [(c - 1.52, 12.76), (c, 13.5), (c + 1.52, 12.76)], [(0, 0), (0, 0.12), (0.06, 0.22), (0.12, 0.28), (0.17, 0.26), (0.17, 0)], cell=1.8)
    k.mould('trim', [(c - 1.5, 7.36), (c + 1.5, 7.36)], [(0, 0), (0, 0.08), (0.18, 0.1), (0.26, 0.2), (0.4, 0.22), (0.43, 0.18), (0.43, 0)], cell=1.7)
    z = -0.2
    side = lambda s, a, b: sorted((c + s * a, c + s * b))
    lights = [rect(side(s, 0.08, 0.86)[0], 11.24, side(s, 0.08, 0.86)[1], 11.56) for s in (-1, 1)]
    leaves = [rect(side(s, 0.08, 0.86)[0], 8.9, side(s, 0.08, 0.86)[1], 11.02) for s in (-1, 1)]
    boards = [rect(side(s, 0.08, 0.86)[0], 7.95, side(s, 0.08, 0.86)[1], 8.72) for s in (-1, 1)]
    fill(k, 'shutter', top, [(p, 'glass') for p in lights] + list(zip(leaves, glass)), boards, z=z, cell=1.5)
    for p in leaves:
        glazing(k, 'shutter', p, 2, 4, z=z, half=0.02)
    k.block('shutter', (c - 0.98, 11.06, z), (c + 0.98, 11.2, z + 0.07), skip='z- x- x+', cell=2)

    low = opening(c, 1.2, 5.25, 0.96, 0.96, 14)
    k.reveal('trim', low, 0.06, -0.32, cell=1.2)
    k.mould('trim', low[1:-1], [(0, 0), (0, 0.07), (0.05, 0.1), (0.22, 0.1), (0.25, 0.14), (0.31, 0.14), (0.31, 0)], cell=0.7)
    for s in (-1, 1):
        x0, x1 = side(s, 0.96, 1.36)
        k.mould('trim', [(x0, 5.02), (x1, 5.02)], [(0, 0), (0, 0.08), (0.08, 0.12), (0.16, 0.16), (0.24, 0.16), (0.24, 0)], cell=1)
        k.block('trim', (x0 + (0.09 if s < 0 else 0), 1.2, 0), (x1 - (0.09 if s > 0 else 0), 5.02, 0.06), cell=2)
    z = -0.22
    holes = [fanlight(k, 'shutter', c, 5.28, 0.8, 'glass', 'glass', z=z, lobes=7)]
    doors = [rect(side(s, 0.08, 0.84)[0], 2.45, side(s, 0.08, 0.84)[1], 4.95) for s in (-1, 1)]
    boards = [rect(side(s, 0.08, 0.84)[0], 1.4, side(s, 0.08, 0.84)[1], 2.25) for s in (-1, 1)]
    if blind:
        fill(k, 'shutter', low, [], boards + doors, z=z, cell=1.5)
    else:
        k.wall('shutter', low, holes + doors + boards, z=z, cell=1.5)
        for p in doors:
            k.reveal('shutter', p[::-1], z, z - 0.04, closed=True, cell=2)
            flat(k, 'glass', *p[0], *p[2], z - 0.04)
            glazing(k, 'shutter', p, 2, 4, z=z, half=0.02)
        for p in boards:
            flat(k, 'shutter', *p[0], *p[2], z - 0.02)
    return [top, low]


def palace_side(wide, bays, posts, blind=(), glass=None):
    """One face of the palace, from the socle to under the entablature, its left corner at x = 0."""
    k = Kit()
    holes = []
    for i, c in enumerate(bays):
        holes += palace_bay(k, c, i in blind, (glass or {}).get(i, ('glass', 'glass')))
    k.wall('wall', rect(0, 1.0, wide, 13.9), holes, cell=0.95)
    for a, b in posts:
        k.block('wall', (a, 1.9, 0), (b, 13.3, 0.18), skip='z- y- y+', cell=1.1)
        k.block('trim', (a - 0.04, 1.2, 0), (b + 0.04, 1.9, 0.24), skip='z- y-', cell=1.7)
        k.mould('trim', [(a - 0.02, 13.24), (b + 0.02, 13.24)], [(0, 0), (0, 0.2), (0.05, 0.24), (0.1, 0.24), (0.1, 0.2), (0.26, 0.2), (0.34, 0.28), (0.42, 0.34), (0.58, 0.34), (0.58, 0)], cell=2)
    for a, b in zip([0.0] + [p[1] for p in posts], [p[0] for p in posts] + [wide]):
        if b - a > 0.4:
            k.mould('trim', [(a, 6.72), (b, 6.72)], [(0, 0), (0, 0.06), (0.08, 0.09), (0.16, 0.12), (0.22, 0.08), (0.22, 0)], cell=2, caps=False)
    return k


def metopes(k, x0, x1, z, make):
    n = max(1, round((x1 - x0) / 1.62))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        make(k, x)


def palacio():
    """The Assembly's palace: a cross of two floors with a temple front, and a drum with a golden dome over the middle."""
    k = Kit()
    W, P = 17.7, 8.0  # half the width, of the whole and of the porch
    porch = palace_side(2 * P, (P - 4.85, P, P + 4.85), [(0, 1.55), (P - 3.2, P - 1.65), (P + 1.65, P + 3.2), (2 * P - 1.55, 2 * P)], glass={2: ('glass', 'curtain')})
    k.join(porch, (-P, 0, PORCH))
    wing = palace_side(W - P, (2.05, 6.7), [(3.55, 5.15), (W - P - 1.45, W - P)], glass={0: ('curtain', 'curtain'), 1: ('curtain', 'glass')})
    k.join(wing, (P, 0, WINGS))
    k.join(wing.mirrored(0), (-P, 0, WINGS))
    names = {'wall': 'wall_side', 'trim': 'side'}
    back = palace_side(6.2, (2.75,), [(0, 1.55)], blind=(0,), glass={0: ('curtain', 'curtain')})
    k.join(turned(back, 1, (P, PORCH), names))
    k.join(turned(back.mirrored(3.1), -1, (-P, WINGS), names))
    deep = WINGS - BACK
    end = palace_side(deep, (2.6, 7.9, 13.2), [(0, 1.1), (4.5, 6.0), (9.8, 11.3), (deep - 1.1, deep)], glass={0: ('curtain', 'curtain'), 2: ('curtain', 'curtain')})
    k.join(turned(end, 1, (W, WINGS), names))
    k.join(turned(end.mirrored(deep / 2), -1, (-W, BACK), names))
    k.block('wall_side', (-W, 0, BACK), (W, 16.1, BACK + 0.4), skip='z+ y-', cell=5)

    plan = [(-W, BACK), (-W, WINGS), (-P, WINGS), (-P, PORCH), (P, PORCH), (P, WINGS), (W, WINGS), (W, BACK)]
    around(k, 'trim', plan, [(0.16, 0), (0.16, 1.02), (0.1, 1.1), (0, 1.2)], cell=1.8)
    around(k, 'trim', plan, [(0, 13.82), (0.2, 13.82), (0.2, 14.05), (0.23, 14.07), (0.23, 14.34), (0.32, 14.42), (0.32, 14.48), (0.18, 14.5)])
    around(k, 'wall', plan, [(0.18, y) for y in (14.48, 14.6, 14.8, 15.0, 15.14)], cell=1.8)
    around(k, 'trim', plan, [(0.18, 15.1), (0.28, 15.14), (0.34, 15.28), (0.5, 15.32), (0.5, 15.4), (0.95, 15.46), (0.95, 15.72), (1.02, 15.74), (1.12, 15.9), (1.15, 16.05), (0.0, 16.14)])

    def square(b, x):
        b.block('trim', (x - 0.27, 14.54, 0.18), (x + 0.27, 15.08, 0.23), cell=9)
        b.block('stone', (x - 0.1, 14.71, 0.23), (x + 0.1, 14.91, 0.27), cell=9)

    def plaque(b, x):
        b.raised('cream', np.vstack([arc(x + 0.95, 17.45, 0.42, -90, 90, 6), arc(x - 0.95, 17.45, 0.42, 90, 270, 6)]), 0.03, 0.09, cell=1.5)
        b.ball('stone', (x, 17.45, 0.1), (0.17, 0.2, 0.1), 8, 5)
    for a, b in ((0, 2 * P),):
        metopes(k, -P, P, 0, lambda q, x: (q.join(_one(square, x), (0, 0, PORCH))))
    for s in (-1, 1):
        a = Kit()
        metopes(a, 0, W - P, 0, square)
        for c in (2.05, 6.7):
            plaque(a, c)
        k.join(a if s > 0 else a.mirrored(0), (s * P, 0, WINGS))
        b = Kit()
        metopes(b, 0, deep, 0, square)
        for c in (2.6, 7.9, 13.2):
            plaque(b, c)
        k.join(turned(b, s, (s * W, WINGS if s > 0 else BACK)))
        c = Kit()
        metopes(c, 0, 6.2, 0, square)
        plaque(c, 3.1)
        k.join(turned(c, s, (s * P, PORCH if s > 0 else WINGS)))

    # --- parapet, open where the gable stands
    rail = [(0.03, 16.1), (0.03, 16.75), (-0.02, 16.8), (-0.02, 18.0), (0.06, 18.04), (0.14, 18.14), (0.14, 18.28), (0.04, 18.35), (-0.45, 18.35), (-0.45, 16.2)]
    around(k, 'trim', plan[:4], rail, cell=1.8)
    around(k, 'trim', plan[4:], rail, cell=1.8)
    for s in (-1, 1):
        a, b = sorted((s * (P - 0.5), s * (P + 0.05)))
        k.block('trim', (a, 16.1, PORCH - 0.5), (b, 18.35, PORCH + 0.03), skip='y- z-', cell=1.2)
    k.wall('wall', points([(-P - 0.4, 16.05), (P + 0.4, 16.05), (0, 19.0)]), z=PORCH + 0.18, cell=1.2)
    k.mould('trim', [(-P - 1.15, 15.86), (0, 18.92), (P + 1.15, 15.86)], [(0, 0.18), (0, 0.3), (0.12, 0.5), (0.2, 0.55), (0.2, 0.9), (0.5, 0.95), (0.62, 1.1), (0.76, 1.15), (0.84, 1.1), (0.84, 0)], z=PORCH, cell=1.6)
    k.lathe('stone', [(0.0, -0.62), (0.32, -0.42), (0.46, 0.05), (0.42, 0.45), (0.2, 0.52), (0.0, 0.6)], (0, 17.35, PORCH + 0.16), 10)
    for s in (-1, 1):
        g = np.array([[(0, 19.72, z), (s * (P + 1.1), 16.02, z)] for z in (PORCH + 0.6, -14.0, -17.2)])
        k.grid('cement', g if s > 0 else g[::-1])
    for x0, x1, z0, z1 in ((-W, W, BACK, WINGS), (-P, P, WINGS, PORCH)):
        k.block('cement', (x0 + 0.4, 16.0, z0 + 0.4), (x1 - 0.4, 16.25, z1 - 0.3), skip='x- x+ y- z- z+', cell=3)

    # --- the drum: twelve windows, one of them straight to the river, and pilasters between
    z, r = (WINGS + BACK) / 2, 9.25
    around48 = 48
    k.lathe('trim', [(9.95, 16.1), (9.95, 18.9), (10.08, 18.96), (10.08, 19.2), (9.6, 19.4)], (0, 0, z), around48)
    k.lathe('wall', [(r, y) for y in np.linspace(19.35, 25.0, 7)], (0, 0, z), around48)
    k.lathe('trim', [(r, 19.9), (r + 0.12, 19.92), (r + 0.12, 20.1), (r, 20.14)], (0, 0, z), around48)
    k.lathe('trim', [(r, 24.95), (r + 0.18, 24.98), (r + 0.18, 25.25), (r + 0.22, 25.28), (r + 0.22, 25.42)], (0, 0, z), around48)
    k.lathe('wall', [(r + 0.14, y) for y in (25.4, 25.55, 25.7, 25.85, 25.95)], (0, 0, z), around48)
    k.lathe('trim', [(r + 0.14, 25.92), (r + 0.3, 26.0), (r + 0.55, 26.12), (r + 0.62, 26.3), (r + 0.72, 26.42), (r + 0.72, 26.6), (r + 0.1, 26.78)], (0, 0, z), around48)
    k.lathe('trim', [(r - 0.02, 26.7), (r - 0.02, 27.55), (r + 0.08, 27.6), (r + 0.08, 27.8), (8.4, 27.95)], (0, 0, z), around48)
    for i in range(12):
        for angle, window in ((i * 30, True), (i * 30 + 15, False)):
            if math.cos(math.radians(angle)) < -0.05:
                continue  # nobody goes behind it
            b = Kit()
            if window:
                op = opening(0, 20.45, 23.35, 0.8, 0.8, 12)
                b.mould('trim', op, [(0, 0), (0, 0.16), (0.05, 0.19), (0.2, 0.19), (0.26, 0.14), (0.26, -0.1)], caps=False, cell=1.2)
                holes = [fanlight(b, 'shutter', 0, 23.38, 0.66, 'glass', 'glass', z=0.11, lobes=5)]
                panes = [rect(min(s * 0.07, s * 0.68), 21.35, max(s * 0.07, s * 0.68), 23.15) for s in (-1, 1)]
                b.wall('shutter', op, holes + panes, z=0.11, cell=1.2)
                for p in panes:
                    flat(b, 'glass', *p[0], *p[2], 0.07)
                    glazing(b, 'shutter', p, 2, 4, z=0.11, half=0.018)
                b.mould('trim', [(-1.15, 20.2), (1.15, 20.2)], [(0, -0.1), (0, 0.14), (0.1, 0.24), (0.2, 0.24), (0.22, -0.1)], cell=1.2)
            else:
                b.block('trim', (-0.42, 20.1, -0.1), (0.42, 24.6, 0.15), skip='z- y-', cell=1.2)
                b.block('trim', (-0.52, 24.72, -0.1), (0.52, 24.96, 0.24), skip='z-', cell=2)
                for s in (-1, 1):
                    b.ball('trim', (s * 0.42, 24.66, 0.14), (0.15, 0.15, 0.1), 8, 5)
            k.join(spun(b, angle, r, z))

    # --- the dome and its lantern
    dome = [(8.45 * math.cos(t), 27.85 + 7.45 * math.sin(t)) for t in np.linspace(0, math.radians(80), 15)]
    k.lathe('dome', [(8.62, 27.8), (8.6, 28.0), *dome[1:]], (0, 0, z), 56)
    for i in range(24):  # seams between the sheets of metal
        a = i * 15 + 7.5
        if math.cos(math.radians(a)) > -0.1:
            k.tube('dome', [spin((0, y, q + 0.02), a, 0, z) for q, y in dome[1:]], 0.035, 3)
    for i in range(8):
        if math.cos(math.radians(i * 45)) < -0.05:
            continue
        b, y = Kit(), 31.75
        ring = arc(0, y, 0.33, 0, 360, 14)[:-1]
        b.mould('rust', ring[::-1], [(0, -0.9), (0, 0.14), (0.08, 0.2), (0.2, 0.2), (0.26, 0.1), (0.26, -0.9)], closed=True)
        b.wall('dark', ring, z=0.0, cell=1)
        b.mould('rust', [(-0.72, y + 0.46), (0, y + 0.86), (0.72, y + 0.46)], [(0, -0.9), (0, 0.18), (0.14, 0.24), (0.14, -0.9)], cell=1)
        b.mould('rust', [(-0.6, y - 0.72), (0.6, y - 0.72)], [(0, -0.6), (0, 0.16), (0.16, 0.2), (0.16, -0.6)], cell=1)
        k.join(spun(b, i * 45, 7.3, z))
    k.lathe('dome', [(1.75, 34.95), (1.75, 35.3), (1.62, 35.38), (0.9, 35.4)], (0, 0, z), 20)
    for y in (35.8, 36.2):
        k.tube('iron', [(1.58 * math.cos(t), y, z + 1.58 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 21)[:-1]], 0.03, 4, closed=True)
    for t in np.linspace(0, 2 * math.pi, 13)[:-1]:
        k.tube('iron', [(1.58 * math.cos(t), 35.3, z + 1.58 * math.sin(t)), (1.58 * math.cos(t), 36.2, z + 1.58 * math.sin(t))], 0.025, 4)
    k.lathe('glass', [(1.1, 35.4), (1.1, 36.85)], (0, 0, z), 16)
    for t in np.linspace(0, 2 * math.pi, 11)[:-1]:
        k.tube('side', [(1.13 * math.cos(t), 35.4, z + 1.13 * math.sin(t)), (1.13 * math.cos(t), 36.85, z + 1.13 * math.sin(t))], 0.05, 4)
    k.lathe('dome', [(1.1, 36.7), (1.42, 36.82), (1.42, 36.92), (1.0, 37.16), (0.6, 37.5), (0.3, 37.95), (0.1, 38.45), (0.035, 38.6), (0.03, 39.6), (0.0, 39.62)], (0, 0, z), 18)
    return k


def _one(make, x):
    b = Kit()
    make(b, x)
    return b


def spin(p, angle, x, z):
    """A point given as if its side faced the river, `angle` degrees round a vertical axis, towards the north."""
    a = math.radians(angle)
    return (x + p[0] * math.cos(a) + p[2] * math.sin(a), p[1], z - p[0] * math.sin(a) + p[2] * math.cos(a))


def spun(b, angle, out, z):
    a, k = math.radians(angle), Kit()
    for mat, (v, f, _) in b.parts.items():
        v = np.vstack(v)
        x, q = v[:, 0], v[:, 2] + out
        k.add(mat, np.column_stack([x * math.cos(a) + q * math.sin(a), v[:, 1], z - x * math.sin(a) + q * math.cos(a)]), f)
    return k


# --- the square ------------------------------------------------------------------------------------------------
EDGE = 46.0  # where it ends, over the river
FROM, TO = -78.0, 84.0


def praca():
    from ground import WATER, pole, wires
    k = Kit()
    xs, zs = np.linspace(FROM, TO, 66), np.linspace(16.25, EDGE, 13)
    wave = lambda x, z: 0.075 + 0.012 * np.sin(x * 0.31 + z * 0.2) * np.sin(z * 0.27 + 1)
    g = np.array([[(x, wave(x, z), z) for z in zs] for x in xs])
    k.grid('plaza', g[:, ::-1])
    k.block('stone', (FROM, -0.2, 16.1), (TO, 0.12, 16.3), skip='y-', cell=2.5)
    k.mould('coping', [(FROM, 0.0), (TO, 0.0)], [(-0.2, 0), (-0.2, 0.06), (0.1, 0.1), (0.2, 0.06), (0.22, 0.0), (0.22, -0.6), (0.05, -0.62)], z=EDGE, cell=2.5)
    ys = np.linspace(WATER - 1.2, -0.15, 5)
    k.grid('bank', np.array([[(x, y, EDGE + 0.02) for y in ys] for x in np.linspace(FROM, TO, 60)]))
    for x, s in ((FROM, -1), (TO, 1)):
        side = np.array([[(x, y, z) for y in (WATER - 1.2, -0.8, 0.08)] for z in np.linspace(16.2, EDGE, 10)])
        k.grid('bank', side if s < 0 else side[::-1])
    # benches of dark legs and a plank of wood, and lawns with a tree each (../plants.js)
    for x, z in LAWNS:
        k.block('stone', (x - 2.6, 0, z - 1.9), (x + 2.6, 0.13, z + 1.9), skip='y-', cell=1.3)
        k.grid('lawn', np.array([[(a, 0.15 + 0.03 * math.sin(a * 2.1 + b * 1.7), b) for b in np.linspace(z + 1.75, z - 1.75, 5)] for a in np.linspace(x - 2.45, x + 2.45, 6)]))
        for s in (-1, 1):
            y, q = 0.08, z + s * 2.75
            for e in (-1, 1):
                k.block('leg', (x + e * 0.95 - 0.09, y, q - 0.24), (x + e * 0.95 + 0.09, y + 0.4, q + 0.24), skip='y-', cell=2)
            k.block('plank', (x - 1.15, y + 0.4, q - 0.26), (x + 1.15, y + 0.5, q + 0.26), skip='', cell=0.8)
    # the palace's garden, behind a low wall with an iron fence
    line = points([(-62.5, 0.1), (-12.2, 0.1), (-6.8, -4.0), (-3.4, -7.0), (-3.4, -34)])
    around(k, 'cement', line, [(0.0, -0.1), (0.0, 0.8), (0.05, 0.82), (0.05, 0.9), (-0.3, 0.9), (-0.3, 0.0)], cell=1.6)
    for a, b in zip(line[:-1], line[1:]):
        d = b - a
        n = int(np.linalg.norm(d) / 0.21)
        inner = np.array([d[1], -d[0]]) / np.linalg.norm(d) * 0.13
        at = lambda t, y: (a[0] + d[0] * t + inner[0], y, a[1] + d[1] * t + inner[1])
        for y in (1.05, 1.8):
            k.tube('iron', [at(0, y), at(1, y)], 0.022, 4)
        for i in range(n):
            k.tube('iron', [at((i + 0.5) / n, 0.88), at((i + 0.5) / n, 1.95)], 0.0125, 3)
    g = np.array([[(x, 0.06, z) for z in np.linspace(0, -34, 8)] for x in np.linspace(-62.4, -3.5, 14)])
    k.grid('lawn', g)
    # Edifício Caeté, seen behind the palace in both photographs: a plain slab
    k.block('tower3', (-112, 0, -62), (-73, 52, -47), skip='y- z-', cell=9)
    posts = [-86.0, -60.0, -34.0, -8.0, 18.0, 44.0, 70.0]
    for x in posts:
        pole(k, x)
    wires(k, posts)
    return k


LAWNS = [(-52, 33), (-30, 25), (-8, 34), (16, 26), (40, 34), (62, 25)]  # also in ../plants.js

COLOURS = {
    'ginasio': {'wall': '#6E262B', 'wall_side': '#6E262B', 'trim': '#D8D4CB', 'side': '#D8D4CB', 'ochre': '#B79E63', 'shutter': '#DAD9D2', 'curtain': '#CFC8AE', 'curtain_pale': '#C2C6C4', 'glass': '#15181b',
                'stone': '#8d857a', 'tile': '#AB6A4C', 'mortar': '#B8B0A4'},
    'palacio': {'wall': '#E2C27A', 'wall_side': '#E2C27A', 'trim': '#EFE9DA', 'side': '#EFE9DA', 'cream': '#EFE9DA', 'shutter': '#DDD2A6', 'curtain': '#CDBE92', 'glass': '#15181b', 'stone': '#8b8a80',
                'cement': '#9b9a94', 'dome': '#8E6A33', 'rust': '#74402F', 'iron': '#8d8d88', 'dark': '#171412'},
    'praca': {'plaza': '#B8B1A5', 'stone': '#8b8378', 'coping': '#7a6b58', 'bank': '#7D7062', 'lawn': '#5B6E33', 'leg': '#3a3a3c', 'plank': '#8A5436', 'cement': '#9aa0a3', 'iron': '#4b4f52',
              'tower3': '#8a8d8c', 'pole': '#9a9488', 'insulator': '#5a4034', 'box': '#7e8285', 'wire': '#141414'},
}
# built by, its left corner and width, the height its relief is taken to (also in ../materials.js)
PLACES = {'ginasio': (ginasio, 0.0, 0.0, WIDE, 14.5), 'palacio': (palacio, PALACE, PALACE - 17.7, 35.4, 28.0), 'praca': (praca, 0.0, FROM, TO - FROM, 1.0)}


def neighbours(name):
    """What throws light and shadow at the piece being lit, as plain volumes."""
    k = Kit()
    if name != 'praca':
        k.block('plaza', (FROM, -1, 16.2), (TO, 0.07, EDGE), skip='y- z-', cell=99)
        k.block('garden', (-62, -1, -34), (-3.5, 0.05, 0), skip='y-', cell=99)
        k.block('tower', (-112, 0, -62), (-73, 52, -47), skip='y-', cell=99)
    k.block('walk', (-160, -0.3, 0), (160, 0.0, 3.2), skip='y- z-', cell=99)
    k.block('road', (-160, -0.3, 3.2), (160, -0.12, 16.2), skip='y- z- z+', cell=99)
    k.block('river', (-300, -3, EDGE + 0.1), (300, -1.5, 142), skip='y- z- z+ x- x+', cell=999)
    if name != 'ginasio':
        k.block('ginasio', (0, 0, -7.6), (WIDE, 12.1, 0), skip='y-', cell=99)
    if name != 'palacio':
        k.block('palacio', (PALACE - 17.6, 0, BACK), (PALACE + 17.6, 18.3, WINGS), skip='y-', cell=99)
        k.block('palacio', (PALACE - 8, 0, WINGS), (PALACE + 8, 18, PORCH), skip='y- z-', cell=99)
        k.lathe('palacio', [(9.3, 18), (9.3, 27.9), (6, 33.5), (0.01, 35.3)], (PALACE, 0, (WINGS + BACK) / 2), 16)
    return k.to_object('around', {'plaza': '#B8B1A5', 'garden': '#5B6E33', 'tower': '#8a8d8c', 'walk': '#978D82', 'road': '#5A5957', 'river': '#35342e', 'ginasio': '#8E3230', 'palacio': '#E4CB90'})


def main(argv):
    import json
    from light import WORK, finish, fresh, front, relief
    path = HERE.parent / 'paints.json'
    paints = json.loads(path.read_text(encoding='utf-8'))
    path.write_text(json.dumps({**paints, **COLOURS}, indent=1) + '\n', encoding='utf-8')
    folder = argv[argv.index('--view') + 1] if '--view' in argv else None
    for name in [a for a in argv if a in PLACES] or PLACES:
        build, move, left, width, top = PLACES[name]
        fresh()
        k = Kit()
        k.join(build(), (move, 0, 0))
        lo, hi, verts, tris = k.size()
        print(f'{name}: {np.round(lo, 2)} to {np.round(hi, 2)}, {verts} vertices, {tris} triangles')
        for mat, (v, f, _) in sorted(k.parts.items()):
            print(f'   {mat:12} {sum(map(len, v)):6} vertices')
        ob = k.to_object(name, COLOURS[name])
        if folder:
            front(name, folder, lo, hi)
        if '--relief' in argv and name != 'praca':
            relief(name, left, left + width, top, {'ginasio': 3072, 'palacio': 1920}[name])
            if name == 'palacio':  # each part from its own wall; the drum is round
                file = WORK / f'{name}_relief.npz'
                a = dict(np.load(file))
                h, w = a['depth'].shape
                x = np.abs(np.linspace(-17.7, 17.7, w))
                a['depth'] = a['depth'] - np.where(x < 8.0, PORCH, WINGS)
                y = np.linspace(top, 0, h)
                a['depth'][y > 18.4] = 0
                np.savez_compressed(file, **a)
        if '--draft' not in argv:
            samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 512
            finish(ob, MODELS / f'{name}.glb', samples, around=neighbours(name), move=SCHOOL)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
