"""The houses of Rua da Aurora, piece by piece, measured on free photographs (see ../NOTAS.md).

    sh src/street/bake/run.sh houses.py casa6 [casa7 ...] [--view folder] [--relief] [--draft] [--samples 1024]

Writes src/street/models/<house>.glb. --draft skips the light and the file; --view renders the façade from the front;
--relief measures how far everything stands out, for maps.py.
"""
import math
import sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import Kit, arc, opening, points  # noqa: E402

MODELS = HERE.parent / 'models'


def rect(x0, y0, x1, y1):
    return points([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def over(cx, spring, half, rise):
    """Height of an arch at x."""
    r = (half * half + rise * rise) / (2 * rise)
    return lambda x: spring + rise - r + math.sqrt(max(r * r - (x - cx) ** 2, 0))


def tails(path, a, b=None):
    """Runs an arch on past its ends, so that it sinks into what it stands on."""
    u, v = path[0] - path[1], path[-1] - path[-2]
    out = [path[0] + u / np.linalg.norm(u) * a] if a else []
    b = a if b is None else b
    end = [path[-1] + v / np.linalg.norm(v) * b] if b else []
    return np.vstack(out + [path] + end)


def under(top, x0, x1, y0, n=6):
    """The part of an arched opening between two uprights, above y0."""
    xs = np.linspace(x1, x0, n + 1)
    return points([(x0, y0), (x1, y0)] + [(x, top(x)) for x in xs])


def joinery(k, mat, outline, panes, z, thick=0.045, bars=(), back=None, cell=0.5):
    """A door or window leaf: a board with holes and glass in them. `panes` are (outline, material)."""
    k.wall(mat, outline, [p for p, _ in panes], z=z, cell=cell)
    for p, glass in panes:
        k.reveal(mat, p[::-1], z, z - thick, closed=True, cell=cell)
        k.wall(glass, p, z=z - thick, cell=cell)
    for lo, hi in bars:
        k.block(mat, (*lo, z - thick), (*hi, z - 0.008), cell=9)


def panel(k, mat, x0, y0, x1, y1, z, sink=0.018, edge=0.022):
    """A sunk panel with a bevelled border, to go over a hole of the same size in a board."""
    a, b = rect(x0, y0, x1, y1), rect(x0 + edge, y0 + edge, x1 - edge, y1 - edge)
    for i in range(4):
        j = (i + 1) % 4
        q = np.array([[(*a[i], z), (*b[i], z - sink)], [(*a[j], z), (*b[j], z - sink)]])
        k.grid(mat, q)
    k.wall(mat, b, z=z - sink, cell=0.6)


def railing(k, mat, x0, x1, y0, y1, z, wall=0.05, gap=0.108, bar=0.0085, rings=True, rail='rail'):
    """Iron railing around a balcony: uprights, a frieze of rings, corner posts and a flat handrail."""
    h = y1 - y0
    path = [(x0, wall), (x0, z), (x1, z), (x1, wall)]
    up = lambda p, y: (p[0], y0 + y, p[1])
    for y, r, m in ((0.07, 0.013, mat), (h - 0.17, 0.011, mat), (h - 0.045, 0.012, mat)):
        for a, b in zip(path[:-1], path[1:]):
            k.tube(m, [up(a, y), up(b, y)], r, 4, turn=math.pi / 4)
    for a, b in zip(path[:-1], path[1:]):
        k.tube(rail, [up(a, h), up(b, h)], 0.03, 4, squash=(1.0, 0.55), turn=math.pi / 4, hard=True)
    for p in path[1:3]:
        k.tube(mat, [up(p, 0), up(p, h)], 0.026, 4, turn=math.pi / 4, hard=True)
        k.ball(mat, up(p, h + 0.05), 0.045, 8, 5)
    for a, b in zip(path[:-1], path[1:]):
        a, b = np.array(a), np.array(b)
        n = max(2, int(round(np.linalg.norm(b - a) / gap)))
        for i in range(1, n):
            p = a + (b - a) * i / n
            k.tube(mat, [up(p, 0.0), up(p, h - 0.17)], bar, 4)
        if rings:
            d = (b - a) / np.linalg.norm(b - a)
            for i in range(n):
                c = a + (b - a) * (i + 0.5) / n
                t = np.linspace(0, 2 * math.pi, 9)[:-1]
                k.tube(mat, [(c[0] + d[0] * 0.047 * math.cos(s), y0 + h - 0.108 + 0.047 * math.sin(s), c[1] + d[1] * 0.047 * math.cos(s)) for s in t], 0.007, 3, closed=True)


def roof(k, x0, x1, eave, ridge, top, pitch=0.21, mat='tile', axis=0, at=0.0):
    """A slope of clay tiles. Columns run up from `eave` (y, z) towards `ridge` (y, z); `top(x)` says how much of
    the way each reaches. With axis 2 the slope faces along the street: the columns are laid along z instead."""
    n = max(1, int(round((x1 - x0) / pitch)))
    xs = np.linspace(x0, x1, n * 6 + 1)
    wave = 0.055 * np.abs(np.cos(np.linspace(0, math.pi * n, n * 6 + 1))) ** 0.7
    g = np.zeros((len(xs), 5, 3))
    for i, x in enumerate(xs):
        for j, t in enumerate(np.linspace(0, 1, 5) * max(top(x), 0.0)):
            y, away = eave[0] + (ridge[0] - eave[0]) * t + wave[i], eave[1] + (ridge[1] - eave[1]) * t
            g[i, j] = (x, y, away) if axis == 0 else (away, y, x)
    k.grid(mat, g if axis == 0 or ridge[1] > eave[1] else g)


# ---------------------------------------------------------------------------------------------------------------
def casa6():
    """The red one: seven French windows under arched hoods, a single balcony, a carriage door in the middle."""
    k = Kit()
    W, mid, step = 17.5, 8.75, 2.366
    bays = [mid + (i - 3) * step for i in range(7)]
    holes, lines = [], []
    trim, cream = 'trim', 'shutter'

    # --- upper floor
    for i, c in enumerate(bays):
        op = opening(c, 4.72, 7.56, 0.6, 0)
        holes.append(op)
        lines += [opening(c, 4.74, 7.87, 0.92, 0)]
        k.reveal(trim, op, 0.05, -0.2)
        k.mould(trim, op, [(0, 0), (0, 0.05), (0.04, 0.07), (0.23, 0.07), (0.24, 0.09), (0.31, 0.09), (0.31, 0)], caps=False)
        for s in (-1, 1):  # ears: the jamb steps out near the top
            x = sorted((c + s * 0.905, c + s * 0.965))
            k.block(trim, (x[0], 6.72, 0), (x[1], 7.87, 0.088), cell=0.5)
        k.mould(trim, [(c - 0.98, 7.86), (c + 0.98, 7.86)], [(0, 0), (0, 0.09), (0.04, 0.13), (0.07, 0.21), (0.12, 0.22), (0.14, 0.2), (0.14, 0)])
        band = [(0, 0), (0, 0.08), (0.05, 0.11), (0.09, 0.17), (0.17, 0.19), (0.2, 0.17), (0.2, 0)]
        if i != 3:
            k.mould(trim, tails(opening(c, 7.99, 7.995, 0.84, 0.28, 12)[1:-1], 0.13), band)
            lines.append(opening(c, 8.0, 8.02, 1.03, 0.45, 12)[1:-1])
        else:  # the middle hood is taller and open at the top
            a = opening(c, 7.99, 8.0, 0.93, 0.66, 24)[1:-1]
            left = tails(a[a[:, 0] < c - 0.2], 0.06, 0)
            k.mould(trim, left, band)
            k.mould(trim, np.column_stack([2 * c - left[::-1, 0], left[::-1, 1]]), band)
            for s in (-1, 1):
                k.ball(trim, (c + s * 0.17, left[-1, 1] + 0.08, 0.1), (0.09, 0.1, 0.1), 10, 6)
        # frame, fanlight and two leaves
        dark = i in (1,)
        half = i == 3
        z = -0.1
        g = lambda side: 'glass' if dark or (half and side > 0) else 'curtain'
        panes = []
        for s in (-1, 1):
            x0, x1 = sorted((c + s * 0.115, c + s * 0.49))
            panes.append((rect(x0, 7.09, x1, 7.42), g(s)))
            panes += [(rect(x0, y, x1, y + 0.355), g(s)) for y in (6.46, 6.04, 5.62)]
            panes.append((rect(x0, 4.86, x1, 5.5), None))
        board = [p for p, m in panes]
        k.wall(cream, rect(c - 0.6, 4.72, c + 0.6, 7.56), board, z=z, cell=0.5)
        for p, m in panes:
            if m:
                k.reveal(cream, p[::-1], z, z - 0.04, closed=True, cell=0.5)
                k.wall(m, p, z=z - 0.04, cell=0.5)
            else:
                panel(k, cream, *p[0], *p[2], z)
        k.block(cream, (c - 0.6, 6.88, z), (c + 0.6, 7.0, z + 0.05), cell=0.7)   # transom
        k.block(cream, (c - 0.035, 4.72, z), (c + 0.035, 6.88, z + 0.025), cell=0.9)  # cover strip

    # --- balcony
    k.mould(trim, [(0.28, 4.5), (W - 0.28, 4.5)], [(0, 0), (0, 0.6), (0.03, 0.64), (0.05, 0.7), (0.13, 0.73), (0.2, 0.74), (0.22, 0.72), (0.22, 0)])
    lines += [[(0.7, 4.5), (W - 0.7, 4.5)], [(0.7, 4.72), (W - 0.7, 4.72)]]
    console = [(0, 0), (0, 0.09), (0.05, 0.15), (0.12, 0.16), (0.18, 0.15), (0.25, 0.2), (0.33, 0.34), (0.4, 0.45), (0.47, 0.5), (0.47, 0.53), (0.53, 0.53), (0.53, 0)]
    for c in bays:
        for s in (-1, 1):
            k.mould(trim, [(c + s * 0.73 - 0.15, 3.97), (c + s * 0.73 + 0.15, 3.97)], console, cell=1)
    for a, b in ((0.46, 2.62), (2.94, 4.86), (5.28, 12.22), (12.64, 14.58), (14.9, 17.04)):
        railing(k, 'iron', a, b, 4.72, 5.69, 0.66)

    # --- ground floor
    for i, c in enumerate(bays):
        if i == 3:
            continue
        op = opening(c, 0.67, 2.46, 0.6, 0.22, 10)
        holes.append(op)
        lines += [opening(c, 0.53, 2.62, 0.88, 0.32, 10)]
        k.reveal(trim, op, 0.05, -0.2)
        k.mould(trim, op, [(0, 0), (0, 0.05), (0.03, 0.065), (0.2, 0.065), (0.21, 0.085), (0.27, 0.085), (0.27, 0)], caps=False)
        for s in (-1, 1):
            x = sorted((c + s * 0.86, c + s * 0.915))
            k.block(trim, (x[0], 2.0, 0), (x[1], 2.58, 0.08), cell=0.5)
        k.block(trim, (c - 0.9, 0.53, 0), (c + 0.9, 0.67, 0.1), cell=0.5)
        k.block(trim, (c - 0.6, 0.6, -0.2), (c + 0.6, 0.67, 0.06), cell=0.5)
        top = over(c, 2.46, 0.6, 0.22)
        glass = ['curtain', 'curtain_pale'][i in (0, 5)]
        z = -0.09
        panes = [(under(lambda x: top(x) - 0.085, *sorted((c + s * 0.09, c + s * 0.51)), 1.74), glass) for s in (-1, 1)]
        boards = [rect(*sorted((c + s * 0.09, c + s * 0.51))[:1], 0.82, sorted((c + s * 0.09, c + s * 0.51))[1], 1.6) for s in (-1, 1)]
        k.wall(cream, op, [p for p, _ in panes] + boards, z=z, cell=0.45)
        for p, m in panes:
            k.reveal(cream, p[::-1], z, z - 0.04, closed=True, cell=0.5)
            k.wall(m, p, z=z - 0.04, cell=0.5)
            m0, m1 = p[:, 0].min(), p[:, 0].max()
            x = (m0 + m1) / 2
            k.block(cream, (x - 0.012, 1.74, z - 0.04), (x + 0.012, top(x) - 0.08, z - 0.012), cell=2)
            k.block(cream, (m0, 2.12, z - 0.04), (m1, 2.145, z - 0.012), cell=2)
        for b in boards:
            panel(k, cream, *b[0], *b[2], z)
        k.block(cream, (c - 0.03, 0.67, z), (c + 0.03, 2.62, z + 0.02), cell=0.9)

    # --- carriage door
    op = opening(mid, 0.0, 2.42, 1.05, 0.38, 14)
    holes.append(op)
    lines += [opening(mid, 0.0, 2.6, 1.38, 0.52, 14)]
    k.reveal(trim, op, 0.05, -0.42)
    k.mould(trim, op, [(0, 0), (0, 0.06), (0.04, 0.08), (0.25, 0.08), (0.26, 0.11), (0.33, 0.11), (0.33, 0)], caps=False)
    k.mould(trim, [(mid - 0.15, 2.78), (mid + 0.15, 2.78)], [(0, 0), (0, 0.13), (0.3, 0.18), (0.38, 0.19), (0.4, 0.15), (0.4, 0)])
    # the hall behind it: open leaves folded against the sides, a tiled floor and an inner arch
    k.block('hall', (mid - 1.32, 0.0, -4.2), (mid + 1.32, 3.1, -0.42), skip='z- z+ x- x+ y- y+')
    for x, s in ((mid - 1.32, 1), (mid + 1.32, -1)):
        g = np.zeros((9, 6, 3))
        g[..., 0] = x
        g[..., 2] = np.linspace(-4.2, -0.42, 9)[:, None] if s < 0 else np.linspace(-0.42, -4.2, 9)[:, None]
        g[..., 1] = np.linspace(0, 3.1, 6)[None]
        k.grid('hall', g)
    k.wall('hall', rect(mid - 1.32, 0, mid + 1.32, 3.1), [opening(mid, 0.0, 2.1, 0.8, 0.8, 12)], z=-4.2, cell=0.4)
    k.wall('dark', rect(mid - 0.9, 0, mid + 0.9, 3.0), z=-4.6, cell=0.5)
    k.block('hall', (mid - 1.32, 3.1, -4.2), (mid + 1.32, 3.11, -0.42), skip='z- z+ x- x+ y+', cell=0.5)
    k.block('stone', (mid - 1.32, -0.2, -4.6), (mid + 1.32, 0.06, 0.12), skip='z- x- x+ y-', cell=0.4)
    for s in (-1, 1):
        x = mid + s * 1.03
        for a, b in ((0.1, 1.0), (1.12, 2.35)):  # panels on the leaf seen edge on
            k.block(cream, (min(x, x - s * 0.02), a, -1.32), (max(x, x - s * 0.02), b, -0.52), skip='', cell=0.5)
        k.block(cream, (min(x, x - s * -0.05), 0.07, -1.42), (max(x, x - s * -0.05), 2.42, -0.44), skip='', cell=0.5)

    # --- wall, corner pilasters, cornice
    k.wall('wall', rect(0, 0, W, 10.7), holes, cell=0.27, lines=lines + [[(0.66, 0.05), (0.66, 8.9)], [(W - 0.66, 0.05), (W - 0.66, 8.9)], [(0.1, 8.93), (W - 0.1, 8.93)], [(0.1, 9.28), (W - 0.1, 9.28)], [(0.1, 9.42), (W - 0.1, 9.42)], [(0.1, 9.77), (W - 0.1, 9.77)]])
    for x0, x1 in ((0, 0.65), (W - 0.65, W)):
        k.block(trim, (x0, 0, 0), (x1, 8.93, 0.07), skip='z- y- y+', cell=0.3)
        k.block(trim, (x0, 0, 0), (x1 + 0.05 if x0 == 0 else x1, 0.52, 0.12), skip='z- y-', cell=0.3) if x0 == 0 else k.block(trim, (x0 - 0.05, 0, 0), (x1, 0.52, 0.12), skip='z- y-', cell=0.3)
        k.mould(trim, [(x0 - 0.02, 8.68), (x1 + 0.02, 8.68)], [(0, 0), (0, 0.09), (0.05, 0.12), (0.1, 0.12), (0.1, 0)], cell=0.4)
    k.mould(trim, [(0, 8.93), (W, 8.93)], [(0, 0), (0, 0.09), (0.12, 0.09), (0.12, 0.115), (0.27, 0.115), (0.3, 0.15), (0.35, 0.15), (0.35, 0)])
    k.mould(trim, [(0, 9.42), (W, 9.42)], [(0, 0), (0, 0.1), (0.05, 0.13), (0.09, 0.2), (0.12, 0.31), (0.14, 0.4), (0.21, 0.41), (0.23, 0.45), (0.3, 0.48), (0.33, 0.48), (0.36, 0)])

    # --- parapet
    k.mould(trim, [(0.6, 10.69), (W - 0.6, 10.69)], [(0, 0), (0, 0.06), (0.03, 0.11), (0.15, 0.12), (0.19, 0.09), (0.21, 0.0), (0.21, -0.32)])
    piers = [0.33, 4.05, mid, W - 4.05, W - 0.33]
    for x in piers[1:4]:
        k.block(trim, (x - 0.21, 9.76, 0), (x + 0.21, 10.7, 0.09), cell=0.5)
        k.mould(trim, [(x - 0.24, 9.76), (x + 0.24, 9.76)], [(0, 0), (0, 0.14), (0.14, 0.14), (0.19, 0.09), (0.19, 0)], cell=0.6)
    for a, b in zip(piers[:-1], piers[1:]):
        x0, x1 = a + (0.36 if a == piers[0] else 0.27), b - (0.36 if b == piers[4] else 0.27)
        y0, y1, r = 10.1, 10.57, 0.115
        ends = []
        for cx, cy, s in ((x0, y0, 0), (x1, y0, 90), (x1, y1, 180), (x0, y1, 270)):  # corners bitten by a quarter circle
            ends.append(arc(cx, cy, r, s + 90, s, 4))
        ring = np.vstack(ends)
        k.raised(trim, ring, 0, 0.045, cell=0.5)
    for x in (piers[0], piers[4]):
        k.block(trim, (x - 0.33, 9.76, -0.36), (x + 0.33, 10.78, 0.13), skip='y-', cell=0.5)
        k.block(trim, (x - 0.36, 9.76, -0.38), (x + 0.36, 9.98, 0.17), skip='y-', cell=0.5)
        s = math.sqrt(2)
        k.lathe(trim, [(0.33 * s, 0), (0.33 * s, 0.08), (0.25 * s, 0.12), (0.25 * s, 0.2), (0.21 * s, 0.24), (0.235 * s, 0.5), (0.26 * s, 0.54), (0.26 * s, 0.6), (0.2 * s, 0.63), (0.055 * s, 1.24), (0.0, 1.27)], (x, 10.78, -0.12), 4, turn=math.pi / 4)
        k.ball(trim, (x, 12.08, -0.12), 0.075, 10, 6)

    # --- body and roof
    k.block('wall_side', (0, 0, -16), (W, 10.7, -0.02), skip='y- y+ z+', cell=2.5)
    y0, y1, zr = 9.85, 12.45, -7.2
    eave, ridge = (y0, -0.35), (y1, zr)
    left, right = 1.6, W - 0.3
    rl, rr = 8.6, 13.9
    roof(k, left, right, eave, ridge, lambda x: min(1, (x - left) / (rl - left), (right - x) / (right - rr)))
    for x0, x1 in ((left, rl), (right, rr)):  # the two hips, seen edge on
        g = np.array([[(x0, y0, -0.35), (x1, y1, zr)], [(x0, y0, -14), (x1, y1, zr)]])
        k.grid('tile', g if x0 > x1 else g[::-1])
    for a, b in (((left, y0, -0.35), (rl, y1, zr)), ((right, y0, -0.35), (rr, y1, zr)), ((rl, y1, zr), (rr, y1, zr))):
        k.tube('mortar', np.linspace((a[0], a[1] + 0.05, a[2]), (b[0], b[1] + 0.05, b[2]), 18), 0.13, 7, squash=(1, 0.8))
    return k


# ---------------------------------------------------------------------------------------------------------------
def offset(path, d):
    """The same line, d further out (to the left)."""
    t = np.diff(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    a, b = np.vstack([t[:1], t]), np.vstack([t, t[-1:]])
    m = np.stack([-(a + b)[:, 1], (a + b)[:, 0]], 1)
    m /= (m * np.stack([-b[:, 1], b[:, 0]], 1)).sum(1, keepdims=True)
    return path + m * d


def courses(k, mat, x0, x1, y0, y1, n, voids, z, out=0.028, joint=0.014, cell=0.55):
    """Rusticated stone in level courses. `voids` give, for a height, the two sides of an opening, or None."""
    h = (y1 - y0) / n
    for i in range(n):
        a, b = y0 + i * h, y0 + (i + 1) * h
        rows = [(a, 0), (a + joint, 0), (a + joint * 2, out), (b - joint, out), (b, 0)]
        live = [v for v in voids if v(a + 1e-4) or v(b - 1e-4)]
        fine = 5 if any(v(a) != v(b) for v in live) else 1
        for (ya, da), (yb, db) in zip(rows[:-1], rows[1:]):
            m = fine if yb - ya > 0.1 else 1
            ys = np.linspace(ya, yb, m + 1)
            edges = [np.full(m + 1, x0)]
            for v in live:
                s = [v(min(max(y, a + 1e-4), b - 1e-4)) for y in ys]
                mid = v(a + 1e-4) or v(b - 1e-4)
                s = [q or ((mid[0] + mid[1]) / 2,) * 2 for q in s]
                edges += [np.array([q[0] for q in s]), np.array([q[1] for q in s])]
            edges.append(np.full(m + 1, x1))
            for l, r in zip(edges[::2], edges[1::2]):
                w = max(1, int(math.ceil((r - l).max() / cell)))
                if (r - l).max() < 1e-3:
                    continue
                g = np.zeros((w + 1, m + 1, 3))
                f = np.linspace(0, 1, w + 1)[:, None]
                g[..., 0], g[..., 1], g[..., 2] = l + (r - l) * f, ys, z + np.linspace(da, db, m + 1)
                k.grid(mat, g)


def voussoirs(k, mat, arch, inner, outer, n, z, out=0.028, joint=0.014):
    """Wedge stones around an arch, between two distances from its edge."""
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(arch, axis=0), axis=1))])
    a, b = offset(arch, inner), offset(arch, outer)
    at = lambda q, s: np.stack([np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1])], -1)
    for i in range(n):
        s0, s1 = d[-1] * i / n, d[-1] * (i + 1) / n
        rows = [(s0, 0), (s0 + joint / 2, 0), (s0 + joint * 1.3, out), (s1 - joint, out), (s1, 0)]
        for (sa, da), (sb, db) in zip(rows[:-1], rows[1:]):
            m = 3 if sb - sa > 0.05 else 1
            s = np.linspace(sa, sb, m + 1)
            zs = z + np.linspace(da, db, m + 1)
            g = np.stack([np.column_stack([at(a, s), zs]), np.column_stack([at(b, s), zs])], 1)
            k.grid(mat, g)


def louvre(k, mat, x0, y0, x1, y1, z, pitch=0.05):
    n = max(2, int(round((y1 - y0) / pitch)))
    h = (y1 - y0) / n
    for i in range(n):
        y = y0 + i * h
        for (ya, za), (yb, zb) in (((y, 0), (y + h * 0.86, -0.026)), ((y + h * 0.86, -0.026), (y + h, 0))):
            k.grid(mat, np.array([[(x, ya, z + za), (x, yb, z + zb)] for x in (x0, x1)]))


def capital(k, mat, x, y, z, r, h):
    """A Corinthian capital: bell, two rows of acanthus, volutes and abacus; only the half that shows."""
    k.lathe(mat, [(r, -0.03), (r + 0.03, -0.02), (r + 0.03, 0.02), (r, 0.03), (r * 1.0, h * 0.5), (r * 1.18, h * 0.86)], (x, y, z), 16, half=True)

    def leaf(angle, foot, tall, wide, lean):
        a = math.radians(angle)
        n, side = np.array([math.cos(a), 0, -math.sin(a)]), np.array([math.sin(a), 0, math.cos(a)])
        rows = [(0, 0.02, 0.8), (0.35, 0.035, 1.0), (0.68, 0.055, 0.95), (0.9, lean * 0.7, 0.75), (1.0, lean, 0.5), (0.93, lean + 0.035, 0.3), (0.82, lean + 0.03, 0.12)]
        g = np.zeros((5, len(rows), 3))
        for j, (up, away, w) in enumerate(rows):
            for i, s in enumerate((-1, -0.5, 0, 0.5, 1)):
                notch = 1 - 0.16 * (j % 2) * abs(s)
                curl = 0.022 * (abs(s) == 0.5) - 0.02 * (abs(s) == 1)
                g[i, j] = np.array([x, y + foot + tall * up * (1 - 0.05 * abs(s)), z]) + n * (r * math.cos(s * 0.35) + away + curl) + side * wide * w * s * notch
        k.grid(mat, g[::-1])
    for t in (-168, -129, -90, -51, -12):
        leaf(t, 0.03, h * 0.38, 0.085, 0.07)
    for t in (-150, -110, -70, -30):
        leaf(t, 0.05, h * 0.62, 0.085, 0.1)
    for t in (-135, -45):  # volutes under the corners
        a = math.radians(t)
        n = np.array([math.cos(a), 0, -math.sin(a)])
        s = np.linspace(0, 1, 15)
        turn, rad = s * 3.6 * math.pi / 2 * 2, 0.085 * (1 - 0.8 * s)
        c = np.array([x, y + h * 0.76, z]) + n * (r + 0.14)
        k.tube(mat, [c + n * (-math.cos(q) * w) + np.array([0, math.sin(q) * w, 0]) for q, w in zip(turn, rad)], np.linspace(0.034, 0.02, 15), 5)
        k.tube(mat, [np.array([x, y + h * 0.45, z]) + n * (r + 0.02), np.array([x, y + h * 0.66, z]) + n * (r + 0.035), c + n * -0.085 + np.array([0, 0.0, 0])], [0.018, 0.026, 0.034], 5)
    for t in (-103, -77):
        a = math.radians(t)
        k.ball(mat, (x + math.cos(a) * (r + 0.075), y + h * 0.77, z - math.sin(a) * (r + 0.075)), 0.04, 8, 5)
    w = r * 1.62
    front = [(-w, -w * 0.1), (-w, w * 0.86), (-w * 0.86, w)] + [(q * w, w * (1 - 0.2 * math.cos(q * math.pi / 2))) for q in np.linspace(-0.72, 0.72, 7)] + [(w * 0.86, w), (w, w * 0.86), (w, -w * 0.1)]
    for lo, hi, grow in ((h * 0.87, h * 0.94, 0.94), (h * 0.94, h, 1.0)):
        ring = np.array([(x + a * grow, z + b * grow) for a, b in front])
        for run in range(len(ring) - 1):
            p, q = ring[run], ring[run + 1]
            k.grid(mat, np.array([[(p[0], y + lo, p[1]), (p[0], y + hi, p[1])], [(q[0], y + lo, q[1]), (q[0], y + hi, q[1])]]))
        k.cap(mat, np.array([(a, y + lo, b) for a, b in ring]), (0, -1, 0))
    k.ball(mat, (x, y + h * 0.92, z + w * 0.84), (0.055, 0.06, 0.05), 8, 6)


def belly(k, x0, x1, y0, h, z0, z1, mat='balustrade', gap=0.092):
    """The bulging balcony front of the palace: curved flat bars between two rails, with a pair of scrolls."""
    curve = [(0.05, 0.0), (0.16, 0.075), (0.32, 0.1), (0.5, 0.06), (0.68, 0.005), (h - 0.03, 0.0)]
    corners = [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]
    ways = [(-1, 0), (0, 1), (1, 0)]
    for i, (a, b, n) in enumerate(zip(corners[:-1], corners[1:], ways)):
        a, b, n = np.array(a), np.array(b), np.array(n)
        m = max(3, int(round(np.linalg.norm(b - a) / gap)))
        for j in range(m + 1 if i == 1 else m):
            if i == 0 and j == 0:
                continue
            p = a + (b - a) * j / m
            k.tube(mat, [(p[0] + n[0] * o, y0 + y, p[1] + n[1] * o) for y, o in curve], 0.021, 4, squash=(1.0, 0.45) if i == 1 else (0.45, 1.0), turn=math.pi / 4)
        for y, r, o in ((0.045, 0.024, 0.0), (0.3, 0.013, 0.112), (h, 0.036, 0.0)):
            k.tube(mat, [(a[0] + n[0] * o, y0 + y, a[1] + n[1] * o), (b[0] + n[0] * o, y0 + y, b[1] + n[1] * o)], r, 4, squash=(1, 0.7), turn=math.pi / 4, hard=y == h)
    mid = (x0 + x1) / 2
    for c in ([mid] if x1 - x0 < 2 else [mid - 0.7, mid + 0.7]):
        for s in (-1, 1):
            t = np.linspace(-1, 1, 7)
            k.tube('scroll', [(c + s * (0.2 - 0.07 * (1 - q * q)), y0 + 0.36 + 0.2 * q, z1 + 0.115 - 0.05 * max(q, 0)) for q in t], 0.022, 5)


def casa5():
    """The palace: a rusticated ground floor of arches, six Corinthian columns, a pediment with a coat of arms."""
    k = Kit()
    W, mid, P = 20.3, 10.15, 0.22
    wall, trim, wood = 'wall', 'trim', 'wood'
    cols = [mid + (i - 2.5) * 2.55 for i in range(6)]
    bays = [mid + (i - 2) * 2.55 for i in range(5)]
    c0, c1 = cols[0] - 0.44, cols[5] + 0.44  # the middle part stands forward

    def jambs(cx, y0, spring, half, rise, grow):
        r = (half * half + rise * rise) / (2 * rise)
        def side(y):
            if y < y0 - 0.1:
                return None
            if y <= spring:
                return cx - half, cx + half
            low = (r - rise) / r  # the last wedge leans: its foot runs along a radius
            if y < spring + grow * low:
                away = half + (y - spring) * math.sqrt(1 - low * low) / low
                return cx - away, cx + away
            q = (r + grow) ** 2 - (y - (spring + rise - r)) ** 2
            return (cx - math.sqrt(q), cx + math.sqrt(q)) if q > 0 else None
        return side

    def arched(b, cx, sill, spring, half, rise, z, stones, deep):
        """A ground-floor opening: archivolt, wedge stones and the depth of the wall."""
        op = opening(cx, sill, spring, half, rise, 16)
        arch = op[1:-1]
        b.reveal(wall, op[:2], z + 0.028, z - deep)
        b.reveal(wall, op[-2:], z + 0.028, z - deep)
        b.reveal(trim, arch, z + 0.05, z - deep)
        b.mould(trim, arch, [(0, 0), (0, 0.05), (0.03, 0.065), (0.13, 0.065), (0.14, 0.085), (0.19, 0.085), (0.19, 0)], z=z, caps=True)
        voussoirs(b, wall, arch, 0.18, 0.45, stones, z)
        return jambs(cx, sill, spring, half, rise, 0.45), op

    def rib(b, x, z, y, w, h, out):
        b.block(trim, (x - w / 2, y, z), (x + w / 2, y + h, z + out), cell=0.6)

    # ----------------------------------------------------------------- the side parts: drawn once, then mirrored
    s = Kit()
    c = 1.67
    void, op = arched(s, c, 0.93, 2.75, 1.07, 0.87, 0, 13, 0.34)
    courses(s, wall, 0, c0, 0.87, 4.33, 14, [void], 0)
    behind = [op]  # a plain wall behind the courses closes the joints
    z = -0.26
    top = over(c, 2.75, 1.07, 0.87)
    glassy = [rect(c + a, y, c + a + 0.4, y1) for a in (-0.96, -0.46, 0.06, 0.56) for y, y1 in ((1.92, 2.5), (1.5, 1.85))]
    low = [rect(c + a, 1.02, c + a + 0.9, 1.42) for a in (-0.96, 0.06)]
    fan = [under(lambda x: top(x) - 0.09, c + a, c + a + w, 2.7, 5) for a, w in ((-0.62, 0.36), (-0.2, 0.4), (0.26, 0.36))]
    s.wall(wood, op, glassy + low + fan, z=z, cell=0.5)
    for p in glassy + fan:
        s.reveal(wood, p[::-1], z, z - 0.04, closed=True)
        s.wall('glass', p, z=z - 0.04, cell=0.6)
    for p in low:
        panel(s, wood, *p[0], *p[2], z)
    s.block(wood, (c - 1.07, 2.54, z), (c + 1.07, 2.65, z + 0.05), cell=0.8)
    s.block(wood, (c - 0.035, 0.93, z), (c + 0.035, 2.54, z + 0.03), cell=0.8)
    # upper floor: a pair of round-arched windows with shut louvres
    pair = (0.96, 2.36)
    ups = []
    for c in pair:
        op = opening(c, 4.58, 7.89, 0.415, 0.415, 14)
        ups.append(jambs(c, 4.58, 7.89, 0.415, 0.415, 0.24))
        behind.append(op)
        s.reveal(trim, op, 0.05, -0.24)
        s.mould(trim, op[1:-1], [(0, 0), (0, 0.05), (0.03, 0.07), (0.16, 0.07), (0.17, 0.095), (0.25, 0.095), (0.25, 0)])
        z = -0.14
        top = over(c, 7.89, 0.415, 0.415)
        lun = under(lambda x: top(x) - 0.05, c - 0.32, c + 0.32, 7.94, 8)
        leaves = [rect(c + a, y, c + a + 0.29, y1) for a in (-0.35, 0.06) for y, y1 in ((4.72, 5.36), (5.48, 6.6), (6.72, 7.74))]
        s.wall(wood, op, [lun] + leaves, z=z, cell=0.5)
        s.reveal(wood, lun[::-1], z, z - 0.04, closed=True)
        s.wall('glass', lun, z=z - 0.04)
        for i, p in enumerate(leaves):
            panel(s, wood, *p[0], *p[2], z) if i % 3 == 0 else louvre(s, wood, *p[0], *p[2], z - 0.004)
        s.block(wood, (c - 0.415, 7.8, z), (c + 0.415, 7.9, z + 0.045), cell=0.9)
        s.block(wood, (c - 0.022, 4.58, z), (c + 0.022, 7.8, z + 0.02), cell=0.9)
    for x0, x1 in ((0.16, 0.545), (1.375, 1.945), (2.775, 3.12)):  # pilasters, with an impost and a lower band
        s.block(trim, (x0, 4.58, 0), (x1, 7.68, 0.06), skip='z- y- y+', cell=0.4)
        s.mould(trim, [(x0 - 0.03, 7.66), (x1 + 0.03, 7.66)], [(0, 0), (0, 0.08), (0.06, 0.1), (0.1, 0.14), (0.2, 0.15), (0.24, 0.12), (0.24, 0)])
        s.mould(trim, [(x0 - 0.02, 7.0), (x1 + 0.02, 7.0)], [(0, 0), (0, 0.08), (0.04, 0.1), (0.08, 0.085), (0.16, 0.085), (0.2, 0.11), (0.22, 0.11), (0.22, 0)])
        s.block(trim, (x0 - 0.02, 4.58, 0), (x1 + 0.02, 4.86, 0.085), skip='z- y-', cell=0.6)
    courses(s, wall, 0, c0, 4.58, 8.76, 17, ups, 0, out=0.016)
    s.wall(wall, rect(0, 0.6, c0, 8.8), behind, z=-0.002, cell=0.7)
    s.block(trim, (0, 4.33, 0), (3.0, 4.58, 0.05), skip='z-', cell=0.5)
    s.mould(trim, [(0.12, 4.33), (3.0, 4.33)], [(0, 0), (0, 0.48), (0.05, 0.52), (0.08, 0.6), (0.18, 0.64), (0.25, 0.64), (0.25, 0)])
    s.block(trim, (3.0, 4.33, 0), (c0, 4.58, 0.09), skip='z-')
    belly(s, 0.24, 2.88, 4.58, 0.92, 0.04, 0.54)
    for x in (0.55, 2.55):
        s.mould(trim, [(x - 0.13, 4.02), (x + 0.13, 4.02)], [(0, 0), (0, 0.08), (0.08, 0.13), (0.2, 0.3), (0.31, 0.44), (0.31, 0)], cell=1)
    # plinth, sill band, entablature, parapet
    s.block(wall, (0, 0, 0), (c0, 0.67, 0.07), skip='z- y-', cell=0.35)
    s.mould(trim, [(0, 0.67), (c0, 0.67)], [(0, 0), (0, 0.09), (0.04, 0.12), (0.16, 0.12), (0.2, 0.08), (0.2, 0)])
    s.mould(trim, [(0, 8.76), (c0, 8.76)], [(0, 0), (0, 0.06), (0.15, 0.06), (0.15, 0.085), (0.32, 0.085), (0.36, 0.13), (0.42, 0.13), (0.42, 0)])
    s.wall(wall, rect(0, 9.1, c0, 9.86), cell=0.25)
    cornice = [(0, 0), (0, 0.07), (0.1, 0.1), (0.13, 0.13), (0.13, 0.42), (0.17, 0.5), (0.3, 0.52), (0.34, 0.56), (0.44, 0.62), (0.52, 0.64), (0.6, 0)]
    s.mould(trim, [(0, 9.82), (c0, 9.82)], cornice)
    for x in np.arange(0.2, c0 - 0.1, 0.42):
        s.block(trim, (x - 0.08, 9.835, 0.08), (x + 0.08, 9.95, 0.4), skip='z- y+', cell=1)
    s.wall('salmon', rect(0, 10.36, 3.6, 11.2), z=-0.05, cell=0.3)
    for x0, x1 in ((0.0, 0.2), (1.54, 1.9), (3.2, 3.56)):
        s.block(trim, (x0, 10.36, -0.05), (x1, 11.17, 0.02), cell=0.5)
    s.mould(trim, [(0, 11.15), (4.4, 11.15)], [(0, 0), (0, 0.06), (0.03, 0.1), (0.09, 0.1), (0.1, 0), (0.1, -0.3)], z=-0.05)
    k.join(s)
    k.join(s.mirrored(mid))

    # ----------------------------------------------------------------- the middle part
    voids, behind = [], []
    for i, c in enumerate(bays):
        door = i == 2
        half, spring, rise, sill = (0.86, 2.76, 0.855, 0.0) if door else (0.6, 2.82, 0.595, 0.93)
        void, op = arched(k, c, sill, spring, half, rise, P, 11 if door else 9, 0.42)
        voids.append(void)
        behind.append(op)
        z, top = P - 0.34, over(c, spring, half, rise)
        fan = [under(lambda x: top(x) - 0.08, c + a * half, c + b * half, spring + 0.09, 5) for a, b in ((-0.86, -0.36), (-0.27, 0.27), (0.36, 0.86))]
        ys = ((0.2, 0.85), (0.97, 1.75), (1.85, spring - 0.12)) if door else ((1.05, 1.42), (1.52, 2.08), (2.16, spring - 0.12))
        leaves = [rect(c + (a * half), y, c + (b * half), y1) for a, b in ((-0.86, -0.13), (0.13, 0.86)) for y, y1 in ys]
        k.wall(wood, op, fan + leaves, z=z, cell=0.5)
        for j, p in enumerate(fan + leaves):
            if j >= 3 and (j - 3) % 3 == 0:
                panel(k, wood, *p[0], *p[2], z)
            else:
                k.reveal(wood, p[::-1], z, z - 0.04, closed=True)
                k.wall('glass', p, z=z - 0.04, cell=0.6)
        k.block(wood, (c - half, spring - 0.05, z), (c + half, spring + 0.05, z + 0.05), cell=0.8)
        k.block(wood, (c - 0.03, sill, z), (c + 0.03, spring - 0.05, z + 0.025), cell=0.8)
    courses(k, wall, c0, c1, 0.87, 4.33, 14, voids, P)
    k.wall(wall, rect(c0, 0, c1, 4.4), behind, z=P - 0.002, cell=0.7)
    for a, b in ((c0, mid - 0.86), (mid + 0.86, c1)):
        k.block(wall, (a, 0, P), (b, 0.67, P + 0.07), skip='z- y-', cell=0.35)
        k.mould(trim, [(a, 0.67), (b, 0.67)], [(0, 0), (0, 0.09), (0.04, 0.12), (0.16, 0.12), (0.2, 0.08), (0.2, 0)], z=P)
    k.block('stone', (mid - 0.98, 0, P - 0.42), (mid + 0.98, 0.14, P + 0.36), skip='z- y-', cell=0.5)
    for x, away in ((c0, 1), (c1, 0)):  # the step between the parts
        k.block(wall, (c0, 0, 0), (c1, 9.9, P), skip='z- z+ y- y+ ' + ('x+' if away else 'x-'), cell=0.45)

    holes, lines = [], []
    for i, c in enumerate(bays):
        half = 0.59
        spring, rise = (7.91, 0.585) if i == 2 else (8.32, 0.17)
        op = opening(c, 4.58, spring, half, rise, 14)
        holes.append(op)
        k.reveal(trim, op, P + 0.05, P - 0.3)
        arch = np.vstack([[(c - half, 7.88)], op[1:-1], [(c + half, 7.88)]])
        k.mould(trim, arch, [(0, 0), (0, 0.05), (0.03, 0.07), (0.19, 0.07), (0.2, 0.1), (0.3, 0.1), (0.3, 0)], z=P, caps=False)
        for t in (-1, 1):
            x0, x1 = sorted((c + t * half, c + t * (half + 0.3)))
            k.block(trim, (x0, 4.58, P), (x1, 7.68, P + 0.06), skip='z- y- y+', cell=0.4)
            k.mould(trim, [(x0 - 0.03, 7.66), (x1 + 0.03, 7.66)], [(0, 0), (0, 0.08), (0.06, 0.1), (0.1, 0.14), (0.2, 0.15), (0.24, 0.12), (0.24, 0)], z=P)
            k.mould(trim, [(x0 - 0.02, 7.0), (x1 + 0.02, 7.0)], [(0, 0), (0, 0.08), (0.04, 0.1), (0.08, 0.085), (0.16, 0.085), (0.2, 0.11), (0.22, 0.11), (0.22, 0)], z=P)
            k.block(trim, (x0 - 0.02, 4.58, P), (x1 + 0.02, 4.86, P + 0.085), skip='z- y-', cell=0.6)
        z, top = P - 0.2, over(c, spring, half, rise)
        fan = [under(lambda x: top(x) - 0.07, c + a, c + b, 7.98, 6) for a, b in ((-0.5, -0.05), (0.05, 0.5))]
        leaves = [rect(c + a, y, c + b, y1) for a, b in ((-0.5, -0.09), (0.09, 0.5)) for y, y1 in ((4.7, 5.4), (5.52, 6.6), (6.7, 7.78))]
        k.wall(wood, op, fan + leaves, z=z, cell=0.5)
        for j, p in enumerate(fan + leaves):
            if j >= 2 and (j - 2) % 3 == 0:
                panel(k, wood, *p[0], *p[2], z)
            else:
                k.reveal(wood, p[::-1], z, z - 0.04, closed=True)
                k.wall('glass', p, z=z - 0.04, cell=0.6)
        k.block(wood, (c - half, 7.84, z), (c + half, 7.94, z + 0.05), cell=0.8)
        k.block(wood, (c - 0.03, 4.58, z), (c + 0.03, 7.84, z + 0.03), cell=0.8)
        k.mould(trim, [(c - 0.84, 4.33), (c + 0.84, 4.33)], [(0, 0), (0, 0.44), (0.05, 0.48), (0.08, 0.56), (0.18, 0.6), (0.25, 0.6), (0.25, 0)], z=P)
        belly(k, c - 0.74, c + 0.74, 4.58, 0.92, P + 0.04, P + 0.5)
        lines += [[(c + t * (half + 0.3), 4.6), (c + t * (half + 0.3), 8.3)] for t in (-1, 1)]
    k.wall(wall, rect(c0, 4.33, c1, 8.8), holes, z=P, cell=0.3, lines=lines)
    k.block(trim, (c0, 4.33, P), (c1, 4.58, P + 0.09), skip='z-', cell=0.5)

    for c in cols:  # console, pedestal, half column, capital
        k.mould(trim, [(c - 0.42, 2.92), (c + 0.42, 2.92)], [(0, 0), (0, 0.1), (0.05, 0.14), (0.1, 0.22), (0.18, 0.24), (0.2, 0.2), (0.2, 0)], z=P)
        k.mould(trim, [(c - 0.3, 3.1), (c + 0.3, 3.1)], [(0, 0), (0, 0.16), (0.1, 0.19), (0.3, 0.17), (0.6, 0.2), (0.85, 0.28), (1.0, 0.36), (1.12, 0.38), (1.24, 0.38), (1.24, 0)], z=P)
        for t in (-1, 1):  # a scroll at each side and a hanging leaf between them
            q = np.linspace(0, 1, 13)
            k.tube(trim, [(c + t * (0.2 - 0.085 * (1 - 0.75 * u) * math.cos(u * 9.4) * 0.9), 3.98 + 0.085 * (1 - 0.75 * u) * math.sin(u * 9.4), P + 0.29 + 0.05 * u) for u in q], 0.03 - 0.008 * q, 5)
            k.tube(trim, [(c + t * 0.27, 3.98, P + 0.27), (c + t * 0.255, 3.75, P + 0.2), (c + t * 0.2, 3.45, P + 0.185), (c + t * 0.13, 3.3, P + 0.18)], [0.03, 0.03, 0.022, 0.012], 5)
        g = np.zeros((7, 8, 3))
        for a, f in enumerate(np.linspace(-1, 1, 7)):
            for b, u in enumerate(np.linspace(0, 1, 8)):
                w = 0.15 * math.sin(math.pi * (0.12 + 0.86 * u)) ** 0.7 * (1 - 0.14 * (b % 2) * (abs(f) == 1))
                g[a, b] = (c + w * f, 3.24 + 0.66 * u, P + 0.17 + 0.11 * u * u + 0.055 * (1 - f * f) * math.sin(math.pi * min(u + 0.1, 1)) + 0.012 * (a % 2))
        k.grid(trim, g)
        k.block(trim, (c - 0.4, 4.33, P), (c + 0.4, 4.6, P + 0.52), cell=0.5)
        k.block(trim, (c - 0.35, 4.6, P), (c + 0.35, 4.76, P + 0.46), cell=0.5)
        zc = P + 0.1
        k.lathe(trim, [(0.345, 4.76), (0.36, 4.80), (0.345, 4.85), (0.3, 4.87), (0.295, 4.91), (0.325, 4.93), (0.33, 4.97), (0.3, 5.0), (0.272, 5.03)] + [(0.272 - 0.03 * t ** 1.7, 5.03 + 3.05 * t) for t in np.linspace(0.12, 1, 8)], (c, 0, zc), 20, half=True)
        capital(k, trim, c, 8.1, zc, 0.243, 0.66)

    # --- entablature
    k.mould(trim, [(c0, 8.76), (c1, 8.76)], [(0, 0), (0, 0.3), (0.13, 0.3), (0.13, 0.325), (0.31, 0.325), (0.35, 0.37), (0.42, 0.38), (0.42, 0)], z=P)
    zf = P + 0.28
    k.block(wall, (c0, 9.16, P), (c1, 9.86, zf), skip='z- y- y+', cell=0.25)
    for i in range(6):
        k.ball(trim, (cols[i], 9.52, zf + 0.01), (0.1, 0.1, 0.04), 10, 6)
        if i == 5:
            break
        for a in (0.12, 1.33):
            t = np.linspace(0, 1, 11)
            sag = lambda q: 9.62 - 0.72 * q * (1 - q)
            k.tube(trim, [(cols[i] + a + 1.1 * q, sag(q), zf + 0.012) for q in t], 0.02 + 0.026 * np.sin(t * math.pi), 6)
        k.ball(trim, ((cols[i] + cols[i + 1]) / 2, 9.6, zf + 0.01), (0.055, 0.055, 0.035), 8, 5)
    k.mould(trim, [(c0 - 0.12, 9.82), (c1 + 0.12, 9.82)], cornice, z=zf - 0.06)
    for x in np.linspace(c0 + 0.06, c1 - 0.06, 33):
        k.block(trim, (x - 0.08, 9.835, zf), (x + 0.08, 9.95, zf + 0.34), skip='z- y+', cell=1)

    # --- pediment
    base, tip, peak, thick = 10.4, c0 - 0.42, 14.3, 0.46
    e = np.array([mid - tip, peak - base]) / math.hypot(mid - tip, peak - base)
    down = np.array([e[1], -e[0]]) * thick
    drop = thick / e[0]
    a, b, d = np.array([tip, base]) + down - e * 0.6, np.array([mid, peak - drop]), np.array([2 * mid - tip, base]) + down * [-1, 1] + e * [0.6, -0.6]
    k.wall(wall, [(c0, 10.36), (c1, 10.36), (c1, base + 0.15), (mid, peak - drop + 0.2), (c0, base + 0.15)], z=P + 0.1, cell=0.32)
    rake = Kit()
    rake.mould(trim, [a, b, d], [(0, 0), (0, 0.16), (0.08, 0.2), (0.08, 0.46), (0.13, 0.55), (0.24, 0.57), (0.28, 0.62), (0.37, 0.7), (0.44, 0.71), (0.46, 0.66), (0.46, 0)], z=P, caps=False)
    for v in rake.parts[trim][0]:  # both ends come down to a point on the level cornice
        under_it = v[:, 1] < base
        v[under_it, 0] += (base - v[under_it, 1]) * e[0] / e[1] * np.where(v[under_it, 0] < mid, 1, -1)
        v[under_it, 1] = base
    k.join(rake)
    for s_ in (1, -1):
        L = math.hypot(mid - tip, peak - base)
        for t in np.arange(1.25, L - 0.35, 0.42):
            m = np.array([tip, base]) + down + e * t
            q = [m - e * 0.08, m + e * 0.08]
            if s_ < 0:
                q = [np.array([2 * mid - p[0], p[1]]) for p in q[::-1]]
            k.mould(trim, q, [(-0.05, 0.1), (-0.05, 0.42), (0.08, 0.42)], z=P, cell=1)
    for t in (0, 1):  # the cement slope behind the raking cornice
        x0, x1 = (tip, mid) if t == 0 else (mid, 2 * mid - tip)
        ya, yb = (base, peak) if t == 0 else (peak, base)
        g = np.zeros((13, 4, 3))
        g[..., 0] = np.linspace(x0, x1, 13)[:, None]
        g[..., 2] = np.array([P + 0.62, -0.4, -0.9, -1.5])[None]
        g[..., 1] = np.linspace(ya, yb, 13)[:, None] + np.array([-0.03, 0.26, 0.34, 0.3])[None]
        k.grid('cement', g)
    k.join(crest(), (mid, 12.05, P + 0.1))

    # --- body and roof
    k.block('wall_side', (0, 0, -18), (W, 10.4, -0.4), skip='y- y+ z+', cell=2.5)
    for t in (0, 1):
        x0, x1 = (0.0, mid) if t == 0 else (mid, W)
        n = int((x1 - x0) / 0.21)
        xs = np.linspace(x0, x1, n * 6 + 1)
        wave = 0.055 * np.abs(np.cos(np.linspace(0, math.pi * n, n * 6 + 1))) ** 0.7
        crown = np.interp(np.abs(xs - mid), [0, 1.9, mid], [13.8, 13.6, 12.35])
        g = np.zeros((len(xs), 6, 3))
        f = np.linspace(0, 1, 6)
        g[..., 0], g[..., 1] = xs[:, None], 10.5 + (crown - 10.5)[:, None] * f + wave[:, None]
        g[..., 2] = -0.35 - 8.0 * f
        k.grid('tile', g)
    t = np.linspace(0, W, 24)
    k.tube('mortar', [(x, np.interp(abs(x - mid), [0, 1.9, mid], [13.8, 13.6, 12.35]) + 0.05, -8.35) for x in t], 0.12, 7, squash=(1, 0.8))
    return k


def crest():
    """Arms of the province in stucco: crowned oval shield between two branches, tied below."""
    k = Kit()
    oval = lambda a, b, n=28: np.stack([a * np.cos(np.linspace(0, 2 * math.pi, n + 1)[:-1]), b * np.sin(np.linspace(0, 2 * math.pi, n + 1)[:-1])], 1)
    k.raised('crest_blue', oval(0.45, 0.58), 0, 0.07, cell=0.3)
    ring = oval(0.45, 0.58)[::-1]
    k.mould('crest', ring, [(0, 0), (0, 0.1), (0.03, 0.12), (0.06, 0.1), (0.06, 0)], closed=True)
    k.mould('crest', oval(0.31, 0.42)[::-1], [(-0.02, 0.05), (0, 0.11), (0.03, 0.1), (0.04, 0.05)], closed=True)
    k.ball('crest', (0, 0, 0.055), (0.31, 0.42, 0.07), 24, 10)
    for y, w in ((0.1, 0.2), (-0.02, 0.22), (-0.14, 0.18)):
        k.tube('crest', [(-w, y, 0.115), (0, y + 0.025, 0.135), (w, y, 0.115)], 0.018, 5)
    k.tube('crest', [(0, -0.3, 0.1), (0, 0.0, 0.13), (0, 0.3, 0.1)], 0.02, 5)
    # crown
    k.mould('crest_red', [(-0.27, 0.6), (0.27, 0.6)], [(0, 0), (0, 0.11), (0.05, 0.14), (0.09, 0.11), (0.09, 0)])
    for i in range(5):
        x = (i - 2) * 0.12
        k.tube('crest_red', [(x, 0.68, 0.09), (x * 1.25, 0.8, 0.1), (x * 0.9, 0.9, 0.09), (0, 0.96, 0.08)], 0.022, 5)
        k.ball('crest', (x * 1.18, 0.75, 0.13), 0.028, 7, 4)
    k.ball('crest', (0, 1.0, 0.08), 0.055, 8, 5)
    # branches: green tobacco and cotton on the left, faded on the right
    for side in (-1, 1):
        t = np.linspace(-1.35, 1.0, 13)
        stem = [(side * 0.62 * math.cos(a), 0.05 + 0.72 * math.sin(a), 0.04) for a in t]
        k.tube('crest_green' if side < 0 else 'crest', stem, 0.018, 5)
        for i, a in enumerate(t):
            for out in (-1, 1):
                p = np.array(stem[i])
                way = a * side + (0 if side > 0 else math.pi) + side * (1.25 if out > 0 else 2.1)
                d = np.array([math.cos(way), math.sin(way), 0])
                n = np.array([-d[1], d[0], 0])
                g = np.zeros((5, 4, 3))
                for u, f in enumerate(np.linspace(0, 1, 5)):
                    w = 0.052 * math.sin(math.pi * min(f + 0.08, 1)) ** 0.8
                    for v, q in enumerate((-1, -0.33, 0.33, 1)):
                        g[u, v] = p + d * 0.17 * f + n * w * q + np.array([0, 0, 0.03 + 0.05 * math.sin(math.pi * f) - 0.02 * q * q])
                k.grid('crest_green' if (side < 0) == (i % 5 != 4) else 'crest', g)
    x = np.linspace(-1, 1, 11)
    k.tube('crest', [(0.42 * q, -0.74 + 0.09 * q * q + 0.03 * math.cos(q * 6), 0.07) for q in x], 0.07, 6, squash=(0.4, 1.0))
    return k


# ---------------------------------------------------------------------------------------------------------------
def hollow(k, mat, lo, hi, cell=0.5):
    """The inside of a box open towards the river: what is seen through an open door or window."""
    box = Kit()
    box.block(mat, lo, hi, skip='z+', cell=cell)
    for v, f, _ in box.parts.values():
        k.add(mat, np.vstack(v), [t[::-1] for t in f])


def petal(k, mat, at, angle, start, end, wide, thick=0.45):
    """A flat leaf lying on the wall, pointing away from `at`."""
    d = np.array([math.cos(angle), math.sin(angle), 0.0])
    f = points([0, 0.25, 0.6, 0.85, 1])
    k.tube(mat, [np.array(at) + d * (start + (end - start) * q) for q in f], wide * points([0.35, 0.8, 1, 0.72, 0.12]), 6, squash=(1, thick))


def scroll(k, mat, cx, cy, half, z, tall):
    """Low stucco relief in a frieze `tall` high: a palmette as tall as the panel, a round curl at each side of it, then a
    broad leaf and a smaller one that run down to a point near the end of the panel."""
    at = lambda s, x, y: (cx + s * half * x, cy + tall * y, z)
    for q in (-40, 0, 40):
        petal(k, mat, at(1, 0, -0.44), math.radians(90 + q), 0, tall * (0.9 - 0.004 * abs(q)), 0.04)
    for s in (-1, 1):
        k.ball(mat, at(s, 0.225, -0.1), (tall * 0.21, tall * 0.21, 0.02), 9, 4)
        k.tube(mat, [at(s, x, y) for x, y in ((0.36, -0.42), (0.24, -0.43), (0.13, -0.24), (0.14, 0.12), (0.23, 0.27), (0.32, 0.14), (0.32, -0.08))], np.linspace(0.024, 0.015, 7), 4, squash=(1, 0.7))
        k.tube(mat, [at(s, x, y) for x, y in ((0.3, -0.42), (0.6, -0.43), (0.88, -0.42))], [0.024, 0.021, 0.008], 4, squash=(1, 0.7))
        for x, leaf in ((0.36, ((78, 0.82), (54, 0.88), (30, 0.9), (10, 0.95))), (0.64, ((66, 0.6), (36, 0.68), (10, 0.8)))):
            for turn, long in leaf:
                petal(k, mat, at(s, x, -0.4), math.radians(turn if s > 0 else 180 - turn), 0, tall * long, 0.038)


def surround(k, mat, c, op, half, jamb, ear, foot, y0, y1, frieze, hood=0.09, z=0.055, ground='wall'):
    """Flat stucco surround: jambs from `foot`, from y0 a head that curves out to `ear`, a sunk frieze with a relief and a
    cornice in two steps. `op` is the outline of the opening; `frieze` the bottom and top of the panel."""
    side = points([(jamb, y0), (jamb + 0.015, y0 + 0.1), (ear - 0.02, y0 + 0.2), (ear, y0 + 0.3), (ear, y1)])
    head = np.vstack([[(c - jamb, y0), (c - half, y0)], op[1:-1], [(c + half, y0)], side * [1, 1] + [c, 0], (side * [-1, 1] + [c, 0])[:0:-1]])
    a, b = c - ear + 0.11, c + ear - 0.11
    k.wall(mat, head, [rect(a, frieze[0], b, frieze[1])], z=z, cell=0.35)
    k.reveal(mat, head, z, 0, closed=True)
    panel(k, ground, a, frieze[0], b, frieze[1], z, sink=0.03, edge=0.012)
    scroll(k, mat, c, (frieze[0] + frieze[1]) / 2, (b - a) / 2 - 0.05, z - 0.026, frieze[1] - frieze[0])
    for s in (-1, 1):
        x0, x1 = sorted((c + s * half, c + s * jamb))
        k.block(mat, (x0, foot, 0), (x1, y0, z), skip='z- y+', cell=0.5)
    k.mould(mat, op, [(0, 0), (0, z + 0.02), (0.03, z + 0.03), (0.055, z + 0.02), (0.06, z)], caps=False)
    k.mould(mat, [(c - ear - hood * 0.4, y1), (c + ear + hood * 0.4, y1)], [(0, 0), (0, z + 0.015), (0.04, z + 0.045), (0.09, z + 0.06), (0.09, 0)], cell=0.6)
    k.mould(mat, [(c - ear - hood, y1 + 0.09), (c + ear + hood, y1 + 0.09)], [(0, 0), (0, z + 0.08), (0.03, z + 0.12), (0.08, z + 0.14), (0.105, z + 0.11), (0.105, 0)], cell=0.6)
    return [head, [(c - jamb, foot), (c - jamb, y0)], [(c + jamb, foot), (c + jamb, y0)]]


def fill(k, mat, op, panes, sunk=(), z=-0.1, thick=0.04, cell=0.5):
    """What closes an opening: a board with panes (outline, material) let into it and sunk panels (rectangles)."""
    k.wall(mat, op, [p for p, _ in panes] + list(sunk), z=z, cell=cell)
    for p, m in panes:
        k.reveal(mat, p[::-1], z, z - thick, closed=True, cell=0.6)
        if m:
            k.wall(m, p, z=z - thick, cell=0.5)
    for p in sunk:
        panel(k, mat, *p[0], *p[2], z)


def glazing(k, mat, p, across, up, z=-0.1, thick=0.04, half=0.011):
    """Glazing bars over a rectangular pane: so many panes across, so many up."""
    (x0, y0), (x1, y1) = p[0], p[2]
    for i in range(1, across):
        x = x0 + (x1 - x0) * i / across
        k.block(mat, (x - half, y0, z - thick), (x + half, y1, z - 0.012), skip='z- y- y+', cell=2)
    for i in range(1, up):
        y = y0 + (y1 - y0) * i / up
        k.block(mat, (x0, y - half, z - thick), (x1, y + half, z - 0.013), skip='z- x- x+', cell=2)


def pierced(k, mat, outline, op, z, foot=None, cell=0.35):
    """A flat stucco surround around an opening that it frames on every side but, for a door, the ground."""
    if foot is None:
        k.wall(mat, outline, [op], z=z, cell=cell)
        k.reveal(mat, outline, z, 0, closed=True)
    else:  # one piece: up the left jamb, over, and down the right one, back along the opening
        k.wall(mat, np.vstack([outline, op[::-1]]), z=z, cell=cell)
        k.reveal(mat, outline[::-1], z, 0)


def eared(k, flat, edge, c, op, jamb, ear, foot, y0, y1, z=0.035):
    """A plain surround that steps out to `ear` above y0, in one paint, with a raised fillet around it in another."""
    path = points([(c - jamb, foot), (c - jamb, y0), (c - ear, y0 + 0.05), (c - ear, y1), (c + ear, y1), (c + ear, y0 + 0.05), (c + jamb, y0), (c + jamb, foot)])
    k.wall(flat, np.vstack([path, op[::-1]]), z=z, cell=0.35)
    k.mould(edge, path, [(-0.055, z - 0.005), (-0.05, z + 0.02), (-0.006, z + 0.02), (0, z + 0.012), (0, 0)], cell=0.4)
    k.mould(edge, op, [(0, -0.01), (0, z + 0.025), (0.07, z + 0.025), (0.085, z + 0.01), (0.085, z - 0.005)], caps=False)
    return path


def hood(k, mat, c, half, y, tall=0.2, out=0.17):
    """A straight cornice over an opening."""
    k.mould(mat, [(c - half + 0.09, y), (c + half - 0.09, y)], [(0, 0), (0, out * 0.4), (tall * 0.3, out * 0.55), (tall * 0.35, 0)], cell=0.6)
    k.mould(mat, [(c - half, y + tall * 0.35), (c + half, y + tall * 0.35)], [(0, 0), (0, out * 0.75), (tall * 0.2, out * 0.95), (tall * 0.5, out), (tall * 0.65, out * 0.85), (tall * 0.65, 0)], cell=0.6)


def stadium(cx, y0, y1, r, n=8):
    """A pane with round ends, counterclockwise."""
    return np.vstack([arc(cx, y0 + r, r, 180, 360, n), arc(cx, y1 - r, r, 0, 180, n)])


def ridged(k, x0, x1, eave, ridge, foot, base, mat='wall_side'):
    """A roof of clay tiles: the slope to the street, the one behind it down to `foot`, and the gable walls from `base` up.
    Points are (y, z)."""
    roof(k, x0, x1, eave, ridge, lambda x: 1.0)
    k.grid('tile', points([[(x, y, z) for x in np.linspace(x0, x1, 7)] for y, z in (foot, ridge)]))
    k.tube('tile', [(x, ridge[0] + 0.03, ridge[1]) for x in np.linspace(x0, x1, 9)], 0.1, 7)
    for x, turn in ((x0, -1), (x1, 1)):
        g = points([[(x, base, z), (x, y - 0.03, z)] for y, z in (eave, ridge, foot)])
        k.grid(mat, g[::turn])


def backing(k, W, top, holes):
    """The inner face of the façade. Nobody sees it, but shadows are cast by the faces turned away from the sun, and without
    it the light would come through the wall into the open rooms."""
    k.wall('wall_side', rect(0.02, 0, W - 0.02, top), holes, z=-0.07, cell=4, back=True)


def fanlight(k, mat, c, y, r, left, right, z=-0.1, thick=0.04, lobes=5):
    """The half round window over a door: two quarters of glass behind ribs that open like a fan, each lobe with a round end.
    Returns the hole to leave in the board."""
    for m, a, b in ((right, 0, 90), (left, 90, 180)):
        k.wall(m, np.vstack([[(c, y)], arc(c, y, r, a, b, 8)]), z=z - thick, cell=0.5)
    at = lambda deg, q: (c + q * math.cos(math.radians(deg)), y + q * math.sin(math.radians(deg)), z - 0.018)
    wide = 180 / lobes
    for i in range(1, lobes):
        k.tube(mat, [at(i * wide, r * 0.1), at(i * wide, r * 0.62)], 0.014, 4)
    for i in range(lobes):
        k.tube(mat, [at((i + q) * wide, r * (0.6 + 0.35 * math.sin(math.pi * q))) for q in np.linspace(0, 1, 7)], 0.013, 4)
    k.ball(mat, (c, y, z - 0.02), (r * 0.16, r * 0.16, 0.02), 8, 4)
    return arc(c, y, r, 0, 180, 16)


def archivolt(k, mat, c, foot, spring, half, jamb, impost, z=0.05, wide=0.2):
    """A round arch on two flat jambs, with a small moulding where one meets the other."""
    k.mould(mat, tails(opening(c, foot, spring, half, half, 16)[1:-1], 0.05), [(0, 0), (0, z), (0.03, z + 0.015), (wide - 0.07, z + 0.015), (wide - 0.06, z + 0.04), (wide, z + 0.04), (wide, 0)], caps=False)
    for s in (-1, 1):
        x0, x1 = sorted((c + s * half, c + s * jamb))
        k.block(mat, (x0, foot, 0), (x1, spring - 0.1, z), skip='z- y- y+', cell=0.5)
        x0, x1 = sorted((c + s * (half - 0.0), c + s * impost))
        k.mould(mat, [(x0, spring - 0.14), (x1, spring - 0.14)], [(0, 0), (0, z + 0.015), (0.03, z + 0.03), (0.06, z + 0.06), (0.12, z + 0.07), (0.14, z + 0.05), (0.14, 0)], cell=1)
    return opening(c, foot, spring, jamb, jamb, 16)


def lozenge(k, mat, x, y, half, tall):
    """A long flat diamond in low relief, the ornament of the two tall parapets."""
    turn = lambda a, b: points([(x - a, y), (x, y - b), (x + a, y), (x, y + b)])
    k.raised(mat, turn(half, tall), 0.0, 0.022, cell=0.6)
    k.raised(mat, turn(half * 0.72, tall * 0.62), 0.022, 0.042, cell=0.6)
    k.ball(mat, (x, y, 0.04), (0.07, 0.05, 0.025), 8, 4)
    for s in (-1, 1):
        x0, x1 = sorted((x + s * half * 0.96, x + s * (half + 0.12)))
        k.block(mat, (x0, y - 0.012, 0), (x1, y + 0.012, 0.018), cell=1)


def tall_crown(k, W, posts, panels, trim='trim', grey='trim2'):
    """The cornice and parapet that houses 10 and 11 share: plain posts, and a diamond in each painted panel."""
    k.mould(trim, [(0, 13.22), (W, 13.22)], [(0, 0), (0, 0.06), (0.04, 0.08), (0.1, 0.09), (0.12, 0.05)], cell=0.4, caps=False)
    k.block(trim, (0, 13.33, 0), (W, 13.66, 0.05), skip='z- y- y+ x- x+', cell=0.4)
    k.mould(grey, [(0, 13.62), (W, 13.62)], [(0, 0.04), (0.03, 0.09), (0.07, 0.13), (0.1, 0.24), (0.13, 0.33), (0.19, 0.35), (0.22, 0.4), (0.28, 0.42), (0.34, 0)], cell=0.4)
    k.block(grey, (0, 13.9, 0), (W, 14.23, 0.05), skip='z- y-', cell=0.4)
    for x0, x1 in posts:
        k.block(trim, (x0, 13.9, 0), (x1, 14.8, 0.09), skip='z- y- y+', cell=0.4)
        k.block(grey, (x0 - 0.02, 13.9, 0), (x1 + 0.02, 14.2, 0.115), skip='z- y-', cell=0.5)
    for x0, x1 in panels:
        k.wall('wall', rect(x0, 14.2, x1, 14.8), z=0.0, cell=0.35)
        lozenge(k, trim, (x0 + x1) / 2, 14.49, (x1 - x0) / 2 - 0.16, 0.2)
    k.mould(trim, [(0, 14.76), (W, 14.76)], [(0, 0), (0, 0.1), (0.04, 0.12), (0.06, 0.16), (0.14, 0.18), (0.19, 0.18), (0.2, 0.12), (0.2, -0.32)], cell=0.4)


def verge(k, mat, x0, x1, eave, ridge, foot, up=0.2):
    """A low wall that runs up the edge of a roof and down the other side. Points are (y, z)."""
    p = points([eave, ridge, foot])
    g = lambda x, h: [(x, y + h, z) for y, z in p]
    k.grid(mat, points([g(x0, up), g(x1, up)]))
    k.grid(mat, points([g(x0, -0.1), g(x0, up)]))
    k.grid(mat, points([g(x1, up), g(x1, -0.1)]))
    (y, z) = eave
    k.block(mat, (x0, y - 0.1, z - 0.05), (x1, y + up, z), skip='z- x- x+ y- y+', cell=1)


def shouldered(k, mat, c, op, half, jamb, ear, foot, y0, y1, arch=0.17, z=0.05):
    """White strips up both sides of an opening, wider above y0, and a band that follows the arch between them."""
    for s in (-1, 1):
        p = points([(half, foot), (jamb, foot), (jamb, y0), (ear, y0 + 0.14), (ear, y1), (half, y1)]) * [s, 1] + [c, 0]
        k.raised(mat, p if s > 0 else p[::-1], 0, z, cell=0.5)
    k.raised(mat, np.vstack([op[1:-1], op[1:-1][::-1] + [0, arch]])[::-1], 0, z, cell=0.5)
    return points([(c - jamb, foot), (c - jamb, y0), (c - ear, y0 + 0.14), (c - ear, y1), (c + ear, y1), (c + ear, y0 + 0.14), (c + jamb, y0), (c + jamb, foot)])


def casa7():
    """The blue one: three windows with a balcony each, white surrounds with a blue frieze, an arched crest with a flower."""
    k = Kit()
    W, face, mid, step = 9.2, 8.55, 4.275, 2.95  # the pilaster at the right is its own; the one at the left belongs to casa6
    trim, sash = 'trim', 'shutter'
    bays = [mid - step, mid, mid + step]
    holes, lines = [], []
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]

    # --- upper floor
    half, floor, lintel = 0.62, 4.78, 7.71
    for i, c in enumerate(bays):
        op = opening(c, floor, lintel, half, 0)
        holes.append(op)
        k.reveal(trim, op, 0.055, -0.2)
        lines += surround(k, trim, c, op, half, 0.84, 0.91, floor, 7.03, 8.22, (7.93, 8.15))
        z = -0.1
        panes = [rect(x0, 7.3, x1, 7.65) for x0, x1 in sides(c, 0.085, 0.55)] + [rect(x0, 5.7, x1, 6.97) for x0, x1 in sides(c, 0.1, 0.52)]
        low = [rect(x0, 4.92, x1, 5.57) for x0, x1 in sides(c, 0.1, 0.52)]
        k.wall(sash, op, panes + low, z=z, cell=0.5)
        for n, p in enumerate(panes):
            k.reveal(sash, p[::-1], z, z - 0.04, closed=True, cell=0.6)
            x0, y0, x1, y1 = *p[0], *p[2]
            if (i, n) == (1, 2):  # the only dark panes upstairs: two of this leaf
                x = (x0 + x1) / 2
                k.wall('glass', rect(x, y0, x1, 6.55), z=z - 0.04, cell=0.5)
                k.wall('curtain_pale', rect(x, 6.55, x1, y1), z=z - 0.04, cell=0.5)
                x1 = x
            k.wall('curtain_pale', rect(x0, y0, x1, y1), z=z - 0.04, cell=0.5)
        for p in low:
            panel(k, sash, *p[0], *p[2], z)
        for p in panes[2:]:  # glazing bars: two panes across, three up
            x = (p[0, 0] + p[1, 0]) / 2
            k.block(sash, (x - 0.011, 5.7, z - 0.04), (x + 0.011, 6.97, z - 0.012), skip='z- y- y+', cell=2)
            for y in (6.12, 6.55):
                k.block(sash, (p[0, 0], y - 0.011, z - 0.04), (p[1, 0], y + 0.011, z - 0.013), skip='z- x- x+', cell=2)
        k.block(sash, (c - half, 7.06, z), (c + half, 7.25, z + 0.05), cell=0.7)
        k.block(sash, (c - 0.06, floor, z), (c + 0.06, 7.06, z + 0.03), cell=0.9)

        # its balcony: a thin slab on a moulding, white iron
        a, b = c - 1.12, c + 1.12
        k.mould(trim, [(a, 4.63), (b, 4.63)], [(0, 0), (0, 0.52), (0.03, 0.56), (0.05, 0.6), (0.12, 0.6), (0.15, 0.57), (0.15, 0)], cell=0.5)
        k.mould(trim, [(a + 0.13, 4.42), (b - 0.13, 4.42)], [(0, 0), (0, 0.06), (0.05, 0.1), (0.1, 0.2), (0.15, 0.36), (0.21, 0.42), (0.21, 0)], cell=0.5)
        lines += [[(a + 0.13, 4.42), (b - 0.13, 4.42)]]
        railing(k, 'iron', a + 0.04, b - 0.04, floor, floor + 0.94, 0.53, rings=False, rail='rail')
    for a, b in ((0, bays[0] - 1.12), (bays[0] + 1.12, bays[1] - 1.12), (bays[1] + 1.12, bays[2] - 1.12), (bays[2] + 1.12, face)):  # a string course joins the slabs
        k.mould(trim, [(a, 4.65), (b, 4.65)], [(0, 0), (0, 0.05), (0.03, 0.07), (0.1, 0.07), (0.12, 0.05), (0.12, 0)], cell=0.6, caps=False)

    # --- ground floor: two barred windows and, at the right, the door
    half, sill, spring, rise = 0.62, 0.69, 2.61, 0.17
    for i, c in enumerate(bays[:2]):
        op, top = opening(c, sill, spring, half, rise, 10), over(c, spring, half, rise)
        holes.append(op)
        k.reveal(trim, op, 0.055, -0.2)
        lines += surround(k, trim, c, op, half, 0.86, 0.94, sill, 2.05, 3.28, (3.03, 3.22))
        k.block(trim, (c - 0.88, 0.53, 0), (c + 0.88, 0.69, 0.1), cell=0.5)
        k.block(trim, (c - half, 0.62, -0.2), (c + half, 0.69, 0.06), cell=0.5)
        z = -0.1  # two panes over the transom; one leaf shut, the other open on the dark room
        fan = [under(lambda x: top(x) - 0.06, x0, x1, 2.24) for x0, x1 in sides(c, 0.085, 0.55)]
        leaf, low, gap = rect(c - 0.53, 1.66, c - 0.27, 2.0), rect(c - 0.53, 0.82, c - 0.27, 1.54), rect(c - 0.17, 0.73, c + 0.58, 2.06)
        k.wall(sash, op, fan + [leaf, low, gap], z=z, cell=0.45)
        for p, m in ((fan[0], 'curtain_pale' if i else 'glass'), (fan[1], 'glass'), (leaf, 'curtain_pale')):
            k.reveal(sash, p[::-1], z, z - 0.04, closed=True, cell=0.6)
            k.wall(m, p, z=z - 0.04, cell=0.5)
        panel(k, sash, *low[0], *low[2], z)
        k.reveal(sash, gap[::-1], z, z - 0.05, closed=True, cell=0.6)
        k.block(sash, (c - half, 2.06, z), (c + half, 2.17, z + 0.04), cell=0.7)
        hollow(k, 'dark', (c - half, 0.67, -1.25), (c + half, 2.8, z - 0.045), cell=0.8)
        for i in range(1, 10):
            x = c + (i - 5) * 0.124
            k.tube('rail', [(x, sill - 0.01, -0.035), (x, top(x) + 0.01, -0.035)], 0.0115, 4, turn=math.pi / 4)

    c, spring, rise = bays[2], 2.61, 0.17
    op, top = opening(c, 0.0, spring, half, rise, 10), over(c, spring, half, rise)
    holes.append(op)
    k.reveal('crest', op, 0.08, -0.42)
    lines += surround(k, trim, c, op, half, 0.92, 0.99, 0.0, 2.05, 3.28, (3.03, 3.22), hood=0.12)
    k.mould('crest', op, [(0, 0), (0, 0.08), (0.02, 0.09), (0.17, 0.09), (0.19, 0.075), (0.19, 0)], caps=False)  # its own frame of bare stone
    z = -0.24
    fan = under(lambda x: top(x) - 0.07, c - 0.52, c + 0.52, 2.41, 8)
    k.wall(sash, np.vstack([[(c - half, 2.3)], op[1:-1], [(c + half, 2.3)]]), [fan], z=z, cell=0.5)
    k.reveal(sash, fan[::-1], z, z - 0.04, closed=True)
    k.wall('glass', fan, z=z - 0.04, cell=0.5)
    k.block(sash, (c - half, 2.14, z - 0.06), (c + half, 2.35, z + 0.04), skip='', cell=0.7)
    hollow(k, 'hall', (c - 0.8, 0.06, -3.4), (c + 0.8, 2.95, -0.42), cell=0.5)
    k.wall('dark', rect(c - 0.45, 0.06, c + 0.45, 2.3), z=-3.38, cell=0.8)
    k.block('stone', (c - 0.8, -0.2, -0.6), (c + 0.8, 0.08, 0.1), skip='z- x- x+ y-', cell=0.4)
    for s in (-1, 1):  # leaves folded back against the sides
        x0, x1 = sorted((c + s * 0.61, c + s * 0.565))
        k.block(sash, (x0, 0.09, -1.02), (x1, 2.14, -0.44), skip='y-', cell=0.6)
        x0, x1 = sorted((c + s * 0.565, c + s * 0.55))
        for a, b in ((0.22, 0.95), (1.08, 2.02)):
            k.block(sash, (x0, a, -0.94), (x1, b, -0.52), skip='', cell=0.6)

    # --- crest line: an arch between two piers, panels at the sides
    r, centre = 1.14, 10.505
    crown = arc(mid, centre, r + 0.1, 162, 18, 20)
    outline = np.vstack([[(0, 0), (W, 0), (W, 10.86), (mid + 1.4, 10.86)], crown[::-1], [(mid - 1.4, 10.86), (0, 10.86)]])
    backing(k, W, 10.8, holes)
    k.wall('wall', outline, holes, cell=0.27, lines=lines + [[(face, 0.05), (face, 8.95)], [(0.1, 4.65), (face, 4.65)], [(0.1, 4.77), (face, 4.77)], [(0.1, 8.95), (W - 0.1, 8.95)], [(0.1, 9.3), (W - 0.1, 9.3)], [(0.1, 9.46), (W - 0.1, 9.46)], [(0.1, 9.82), (W - 0.1, 9.82)], [(0.1, 10.12), (face, 10.12)]])
    k.block(trim, (face, 0, 0), (W, 8.95, 0.07), skip='z- y- y+', cell=0.3)
    k.block(trim, (face - 0.02, 8.83, 0), (W, 8.95, 0.1), skip='z- y+', cell=0.5)
    k.block(trim, (face + 0.33, 9.29, 0), (W, 9.47, 0.07), skip='z- y- y+', cell=0.5)  # the blue band stops half way over the pilaster
    k.mould(trim, [(0, 8.95), (W, 8.95)], [(0, 0), (0, 0.09), (0.12, 0.09), (0.12, 0.115), (0.27, 0.115), (0.3, 0.15), (0.35, 0.15), (0.35, 0)])
    k.mould(trim, [(0, 9.46), (W, 9.46)], [(0, 0), (0, 0.08), (0.05, 0.11), (0.09, 0.18), (0.12, 0.29), (0.14, 0.38), (0.21, 0.39), (0.23, 0.43), (0.3, 0.46), (0.33, 0.46), (0.36, 0)])
    k.block(trim, (0, 9.8, 0), (face, 10.12, 0.06), skip='z- y-', cell=0.4)
    for x0, x1 in ((0, 0.17), (mid - 1.43, mid - 1.18), (mid + 1.18, mid + 1.43)):
        k.block(trim, (x0, 9.8, 0), (x1, 10.74, 0.09), skip='z- y- y+', cell=0.5)
    for s in (-1, 1):
        x = mid + s * 1.305
        k.block(trim, (x - 0.165, 10.65, 0), (x + 0.165, 10.75, 0.12), cell=0.5)
    cap = [(0, 0), (0, 0.06), (0.03, 0.1), (0.13, 0.12), (0.18, 0.08), (0.18, -0.3)]
    k.mould(trim, [(0, 10.72), (mid - 1.27, 10.72)], cap)
    k.mould(trim, [(mid + 1.27, 10.72), (face, 10.72)], cap)
    k.mould(trim, arc(mid, centre, r, 170, 10, 26), [(0, 0), (0, 0.035), (0.075, 0.045), (0.085, 0.09), (0.18, 0.1), (0.215, 0.07), (0.215, -0.3)], cell=1)
    k.block(trim, (face, 9.8, -0.34), (W, 10.88, 0.1), skip='y-', cell=0.5)  # the pier over the pilaster, under the same coping as casa8
    k.mould(trim, [(face - 0.03, 10.86), (W, 10.86)], [(0, 0), (0, 0.1), (0.16, 0.11), (0.17, 0.14), (0.2, 0.17), (0.29, 0.17), (0.3, 0.14), (0.31, -0.34)], cell=0.4)
    for x in ((0.17 + mid - 1.43) / 2, (face + mid + 1.43) / 2):  # in each panel a long ornament, thicker in the middle
        k.raised('crest', points([(x - 0.84, 10.41), (x - 0.66, 10.34), (x + 0.66, 10.34), (x + 0.84, 10.41), (x + 0.66, 10.48), (x - 0.66, 10.48)]), 0, 0.025, cell=0.5)
        k.ball('crest', (x, 10.41, 0.02), (0.2, 0.145, 0.045), 12, 6)
        for s in (-1, 1):
            for q, w, h in ((0.33, 0.17, 0.115), (0.59, 0.14, 0.09)):
                k.ball('crest', (x + s * q, 10.41, 0.022), (w, h, 0.034), 8, 4)
    ring = arc(mid, 10.9, 0.36, 360, 0, 28)[:-1]
    k.mould(trim, ring, [(0, 0.02), (0, 0.06), (0.04, 0.075), (0.06, 0.055), (0.08, 0.085), (0.12, 0.085), (0.14, 0.05), (0.14, 0)], closed=True, cell=1)
    k.wall('crest', ring[::-1], z=0.022, cell=0.25)
    k.ball(trim, (mid, 10.9, 0.03), (0.065, 0.065, 0.045), 10, 5)
    for q in range(8):
        petal(k, trim, (mid, 10.9, 0.03), math.radians(90 + 45 * q), 0.07, 0.34, 0.075, 0.5)

    # --- body; the roof stays below the parapet and nobody sees it
    k.block('wall_side', (0, 0, -14), (W, 10.4, -0.02), skip='y- y+ z+', cell=2.5)
    k.block('mortar', (0, 10.0, -14), (W, 10.1, -0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa8():
    """The one faced with tiles: three French windows on one long balcony, two barred windows and a door framed in stone."""
    k = Kit()
    W, face = 7.6, 6.95  # the pilaster at the right is its own; the one at the left belongs to casa7
    trim, sash = 'trim', 'shutter'
    bays = [1.18, 3.47, 5.80]
    holes, lines = [], []
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]

    # --- upper floor
    half, floor, lintel = 0.655, 4.79, 7.59
    for i, c in enumerate(bays):
        op = opening(c, floor, lintel, half, 0)
        holes.append(op)
        k.reveal(trim, op, 0.05, -0.2)
        frame = rect(c - 0.87, floor, c + 0.87, 8.14)
        pierced(k, trim, frame[[0, 3, 2, 1]], op, 0.05, foot=floor)
        lines.append(frame[[0, 3, 2, 1]])
        k.mould(trim, [(c - 0.88, 8.12), (c + 0.88, 8.12)], [(0, 0), (0, 0.07), (0.03, 0.1), (0.08, 0.12), (0.11, 0.1), (0.11, 0)], cell=0.6)
        # the head: a thin fillet and, under it, a small cartouche between two curls, white on white
        k.block(trim, (c - 0.66, 8.02, 0.05), (c + 0.66, 8.05, 0.065), cell=0.7)
        ring = np.stack([c + 0.2 * np.cos(a := np.linspace(0, 2 * math.pi, 15)[:-1]), 7.86 + 0.085 * np.sin(a), np.full(14, 0.055)], 1)
        k.tube(trim, ring, 0.02, 4, closed=True)
        k.ball(trim, (c, 7.86, 0.05), (0.1, 0.045, 0.025), 8, 4)
        for s in (-1, 1):
            k.tube(trim, [(c + s * x, y, 0.052) for x, y in ((0.2, 7.86), (0.3, 7.91), (0.42, 7.85), (0.53, 7.8))], [0.022, 0.024, 0.018, 0.007], 4)
        z = -0.1
        fan = [(rect(x0, 7.19, x1, 7.45), 'curtain_pale') for x0, x1 in sides(c, 0.12, 0.56)]
        leaf = [(rect(x0, 5.62, x1, 6.88), 'curtain_pale') for x0, x1 in sides(c, 0.1, 0.56)]
        low = [rect(x0, 4.92, x1, 5.5) for x0, x1 in sides(c, 0.1, 0.56)]
        if i == 0:  # its right leaf stands ajar, seen from its plain side
            leaf, low = leaf[:1], low[:1]
        fill(k, sash, op, fan + leaf, low, z)
        for p, _ in leaf:
            glazing(k, sash, p, 1, 3, z)
        k.block(sash, (c - half, 6.95, z), (c + half, 7.14, z + 0.045), cell=0.7)
        if i == 0:
            k.block('dark', (c + 0.015, floor, z), (c + 0.045, 6.95, z + 0.005), cell=2)
            k.block(sash, (c + 0.045, floor, z), (c + half - 0.03, 6.93, z + 0.04), cell=0.7)
        else:
            k.block(sash, (c - 0.05, floor, z), (c + 0.05, 6.95, z + 0.025), cell=0.9)

    # --- the balcony: one slab on a long cove
    k.mould(trim, [(0.0, 4.64), (face + 0.02, 4.64)], [(0, 0), (0, 0.5), (0.03, 0.54), (0.05, 0.58), (0.12, 0.58), (0.15, 0.55), (0.15, 0)], cell=0.5)
    k.mould(trim, [(0.2, 4.28), (6.76, 4.28)], [(0, 0), (0, 0.05), (0.05, 0.07), (0.12, 0.12), (0.22, 0.24), (0.3, 0.38), (0.33, 0.43), (0.36, 0.43), (0.36, 0)], cell=0.6)
    lines += [[(0.2, 4.28), (6.76, 4.28)]]
    railing(k, 'iron', 0.07, 6.8, floor, floor + 0.94, 0.51, gap=0.112, rail='rail')

    # --- ground floor: two barred windows and, at the right, the door
    half, sill, spring, rise = 0.63, 0.79, 2.51, 0.15
    head = lambda c, wide, side, crown: np.vstack([[(c - wide, side)], opening(c, 0, side + 0.02, wide - 0.12, crown - side - 0.02, 10)[1:-1], [(c + wide, side)]])
    for i, c in enumerate(bays[:2]):
        op, top = opening(c, sill, spring, half, rise, 10), over(c, spring, half, rise)
        holes.append(op)
        k.reveal(trim, op, 0.05, -0.2)
        frame = np.vstack([[(c + 0.85, 0.56)], head(c, 0.85, 2.7, 2.86)[::-1], [(c - 0.85, 0.56)]])
        pierced(k, trim, frame, op, 0.05)
        lines.append(np.vstack([frame, frame[:1]]))
        k.block(trim, (c - 0.7, 0.7, -0.2), (c + 0.7, sill, 0.09), cell=0.5)
        z = -0.1  # two panes over the transom; below, one window stands open and the other has a leaf shut
        fan = [(under(lambda x: top(x) - 0.07, x0, x1, 2.21), 'glass') for x0, x1 in sides(c, 0.08, 0.55)]
        gap = rect(c - 0.55, 0.83, c + 0.59, 2.04) if i == 0 else rect(c - 0.55, 0.83, c - 0.05, 2.04)
        pane, low = [], []
        if i:
            pane, low = [(rect(c + 0.09, 1.69, c + 0.52, 1.98), 'glass')], [rect(c + 0.09, 0.9, c + 0.52, 1.58)]
        fill(k, sash, op, fan + [(gap, None)] + pane, low, z, cell=0.45)
        k.block(sash, (c - half, 2.04, z), (c + half, 2.18, z + 0.04), cell=0.7)
        hollow(k, 'dark', (c - half, 0.77, -1.25), (c + half, 2.7, z - 0.045), cell=0.8)
        for n in range(1, 11):
            x = c + (n - 5.5) * 0.117
            k.tube('rail', [(x, sill - 0.01, -0.035), (x, top(x) + 0.01, -0.035)], 0.0105, 4, turn=math.pi / 4)

    c = bays[2]
    op, top = opening(c, 0.0, spring, half, rise, 10), over(c, spring, half, rise)
    holes.append(op)
    k.reveal('crest', op, 0.07, -0.34)
    frame = np.vstack([[(c - 0.83, 0.0)], head(c, 0.83, 2.68, 2.84), [(c + 0.83, 0.0)]])
    pierced(k, 'crest', frame, op, 0.07, foot=0.0)
    lines.append(frame)
    k.block('crest', (c - 0.09, 2.64, 0.05), (c + 0.09, 2.86, 0.1), cell=0.5)  # keystone
    z = -0.24
    fan = under(lambda x: top(x) - 0.02, c - 0.6, c + 0.6, 2.24, 8)
    low = [rect(x0, a, x1, b) for x0, x1 in sides(c, 0.08, 0.53) for a, b in ((0.2, 0.92), (1.05, 2.02))]
    fill(k, sash, op, [(fan, None)], low, z, thick=0.05)
    hollow(k, 'dark', (c - half, 2.15, -1.6), (c + half, 2.7, z - 0.05), cell=0.8)
    k.block(sash, (c - half, 2.13, z), (c + half, 2.24, z + 0.05), skip='z- x- x+', cell=0.7)
    k.block(sash, (c - 0.03, 0.08, z), (c + 0.03, 2.13, z + 0.02), cell=0.9)
    k.block('stone', (c - 0.8, -0.2, -0.4), (c + 0.8, 0.08, 0.1), skip='z- x- x+ y-', cell=0.4)

    # --- the wall, its pilaster, the cornice and the plain parapet
    lines += [[(0.0, 4.65), (face, 4.65)], [(0.0, 4.77), (face, 4.77)]]
    backing(k, W, 10.8, holes)
    k.wall('azulejo', rect(0, 0, face, 9.14), holes, cell=0.27, lines=lines)
    k.block(trim, (face, 0, -0.02), (W, 9.14, 0.07), skip='z- y- y+', cell=0.3)
    k.block(trim, (face - 0.02, 8.95, 0), (W, 9.14, 0.1), skip='z- y+', cell=0.5)
    k.mould(trim, [(0, 9.12), (W, 9.12)], [(0, 0), (0, 0.1), (0.05, 0.11), (0.05, 0.14), (0.14, 0.15), (0.14, 0.18), (0.2, 0.2), (0.22, 0.2), (0.22, 0.09)], cell=0.4, caps=False)
    k.block(trim, (0, 9.3, 0), (W, 9.62, 0.09), skip='z- y- y+ x- x+', cell=0.4)
    k.mould(trim, [(0, 9.6), (W, 9.6)], [(0, 0.08), (0.04, 0.12), (0.08, 0.2), (0.12, 0.31), (0.14, 0.4), (0.22, 0.41), (0.25, 0.45), (0.33, 0.49), (0.38, 0.49), (0.44, 0)], cell=0.4, caps=False)
    k.block(trim, (0, 9.98, 0), (W, 10.23, 0.08), skip='z- y-', cell=0.4)
    k.wall('azulejo', rect(0, 10.2, 7.0, 10.88), z=0.02, cell=0.35)
    k.block(trim, (7.0, 9.98, 0), (W, 10.88, 0.1), skip='z- y- y+', cell=0.4)
    k.block(trim, (6.96, 9.98, 0), (W, 10.24, 0.14), skip='z- y-', cell=0.4)
    k.mould(trim, [(0, 10.86), (W, 10.86)], [(0, 0), (0, 0.1), (0.16, 0.11), (0.17, 0.14), (0.2, 0.17), (0.29, 0.17), (0.3, 0.14), (0.31, -0.3)], cell=0.4, caps=False)

    # --- body; the roof stays below the parapet and nobody sees it
    k.block('wall_side', (0, 0, -14), (W, 10.8, -0.02), skip='y- y+ z+', cell=2.5)
    k.block('mortar', (0, 10.3, -14), (W, 10.4, -0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa9():
    """The pink one: four French windows with a balcony each, four doors, and a tiled parapet with two scrolls."""
    k = Kit()
    W, mid = 9.7, 4.85
    trim, sash, flat = 'trim', 'shutter', 'salmon'
    bays = [mid + (i - 1.5) * 2.455 for i in range(4)]
    holes, lines = [], []
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]

    # --- upper floor
    half, floor, lintel = 0.66, 4.8, 7.59
    for i, c in enumerate(bays):
        op = opening(c, floor, lintel, half, 0)
        holes.append(op)
        k.reveal(sash, op, 0.05, -0.2)
        lines.append(eared(k, flat, trim, c, op, 0.88, 0.94, floor, 7.0, 8.1))
        hood(k, trim, c, 1.06, 8.1)
        z, pane = -0.11, 'curtain' if i < 2 else 'glass'  # the first two have their shutters closed behind the glass
        panes = [(rect(x0, 7.13, x1, 7.37), pane) for x0, x1 in sides(c, 0.1, 0.5)]
        panes += [(stadium(c + s * 0.285, 5.78, 6.79, 0.17), pane) for s in (-1, 1)]
        fill(k, sash, op, panes, [rect(x0, 4.93, x1, 5.62) for x0, x1 in sides(c, 0.09, 0.53)], z)
        k.block(sash, (c - half, 6.91, z), (c + half, 7.03, z + 0.05), cell=0.7)
        k.block(sash, (c - 0.035, floor, z), (c + 0.035, 6.91, z + 0.025), cell=0.9)
        a, b = c - 0.95, c + 0.95
        k.mould(trim, [(a, 4.65), (b, 4.65)], [(0, 0), (0, 0.46), (0.03, 0.5), (0.05, 0.53), (0.12, 0.53), (0.15, 0.5), (0.15, 0)], cell=0.5)
        k.mould(trim, [(a + 0.12, 4.48), (b - 0.12, 4.48)], [(0, 0), (0, 0.05), (0.04, 0.1), (0.1, 0.22), (0.14, 0.34), (0.18, 0.37), (0.18, 0)], cell=0.5)
        lines.append([(a + 0.12, 4.48), (b - 0.12, 4.48)])
        railing(k, 'iron', c - 0.91, c + 0.91, floor, floor + 0.94, 0.47, gap=0.082, bar=0.0115)

    # --- ground floor: four doors
    for i, c in enumerate(bays):
        half, lintel = (0.72, 2.66) if i in (0, 3) else (0.655, 2.6)
        op = opening(c, 0.0, lintel, half, 0)
        holes.append(op)
        k.reveal(sash, op, 0.05, -0.32)
        lines.append(eared(k, flat, trim, c, op, 0.88, 0.94, 0.0, 1.98, 3.1))
        hood(k, trim, c, 1.06, 3.1, 0.23)
        k.block('stone', (c - half - 0.1, -0.2, -0.4), (c + half + 0.1, 0.07, 0.09), skip='z- x- x+ y-', cell=0.4)
        z, shut = -0.2, i in (0, 3)
        fan = [rect(x0, 2.09, x1, 2.45) for x0, x1 in sides(c, 0.07, 0.54)]
        leaf = lambda x0, x1: ([rect(x0, 0.72, x1, 1.84)], [rect(x0, 0.2, x1, 0.6)])
        panes, low, gap = [(p, 'curtain' if shut else 'glass') for p in fan], [], []
        if shut:
            for x0, x1 in sides(c, 0.12, 0.5):
                a, b = leaf(x0, x1)
                panes += [(a[0], 'curtain')]
                low += b
        elif i == 1:  # wide open
            gap = [(rect(c - 0.56, 0.08, c + 0.6, 1.94), None)]
        else:  # one leaf open, the other shut
            gap = [(rect(c - 0.56, 0.08, c + 0.02, 1.94), None)]
            a, b = leaf(c + 0.13, c + 0.5)
            panes += [(a[0], 'curtain')]
            low += b
        fill(k, sash, op, panes + gap, low, z, thick=0.045)
        for p, _ in panes[2:]:
            glazing(k, sash, p, 1, 3, z)
        k.block(sash, (c - half, 1.95, z), (c + half, 2.05, z + 0.05), cell=0.7)
        if gap:
            hollow(k, 'hall', (c - 0.9, 0.06, -3.2), (c + 0.9, 2.9, z - 0.05), cell=0.6)
            k.wall('dark', rect(c - 0.6, 0.06, c + 0.6, 2.3), z=-3.18, cell=0.9)
            k.block(sash, (c - 0.6, 0.09, z - 0.62), (c - 0.55, 1.94, z - 0.04), skip='y-', cell=0.6)
            if i == 1:
                k.block(sash, (c + 0.59, 0.09, z - 0.62), (c + 0.64, 1.94, z - 0.04), skip='y-', cell=0.6)
        else:
            k.block(sash, (c - 0.03, 0.07, z), (c + 0.03, 1.95, z + 0.02), cell=0.9)

    # --- the wall and its cornice, all across
    backing(k, W, 10.9, holes)
    k.wall('wall', rect(0, 0, W, 9.0), holes, cell=0.27, lines=lines)
    k.mould(trim, [(0, 8.96), (W, 8.96)], [(0, 0), (0, 0.04), (0.02, 0.055), (0.24, 0.055), (0.25, 0.08), (0.29, 0.1), (0.33, 0.1), (0.34, 0.06)], cell=0.4, caps=False)
    k.block(trim, (0, 9.28, 0), (W, 9.64, 0.06), skip='z- y- y+ x- x+', cell=0.4)
    k.mould(trim, [(0, 9.62), (W, 9.62)], [(0, 0.05), (0.03, 0.09), (0.07, 0.12), (0.11, 0.22), (0.15, 0.31), (0.17, 0.35), (0.24, 0.36), (0.26, 0.39), (0.3, 0.4), (0.34, 0)], cell=0.4, caps=False)

    # --- the parapet: tiled panels between plain posts, and in the middle two scrolls that turn in on themselves
    grey = 'trim2'
    k.block(grey, (0, 9.9, 0), (W, 10.3, 0.06), skip='z- y-', cell=0.4)
    cap = [(0, 0), (0, 0.06), (0.03, 0.09), (0.1, 0.1), (0.12, 0.13), (0.2, 0.16), (0.28, 0.16), (0.3, 0.12), (0.3, -0.32)]
    for x0, x1, a, b in ((0, 2.05, 1.6, 2.05), (W - 2.05, W, W - 2.05, W - 1.6)):
        k.wall('losango', rect(x0, 10.28, x1, 10.76), z=0.015, cell=0.35)
        k.block(grey, (a, 9.9, 0), (b, 10.74, 0.09), skip='z- y-', cell=0.4)
        k.mould(grey, [(x0, 10.73), (x1, 10.73)], cap, cell=0.4)
    hole = arc(4.156, 11.52, 0.24, 118, 372, 20)
    outer = points([(2.05, 10.95), (2.09, 11.17), (2.22, 11.38), (2.53, 11.68), (2.84, 11.88), (3.21, 12.04), (3.6, 12.12), (3.98, 12.12), (4.16, 12.05)])
    bend = np.column_stack([np.interp(np.linspace(0, 8, 25), range(9), gauss) for gauss in outer.T])  # finer
    for _ in range(2):
        bend[1:-1] = (bend[:-2] + 2 * bend[1:-1] + bend[2:]) / 4
    left = np.vstack([[(2.05, 10.28)], bend, hole, [(4.4, 11.64)]])
    flip = lambda q: np.column_stack([2 * mid - q[:, 0], q[:, 1]])[::-1]
    whole = np.vstack([left, flip(left)])
    k.wall('losango', whole, z=0.015, cell=0.3)
    k.reveal(grey, whole[::-1], 0.015, -0.3)
    band = [(-0.2, 0.01), (-0.2, 0.05), (-0.15, 0.065), (-0.06, 0.065), (-0.03, 0.1), (0.02, 0.11), (0.03, 0.08), (0.03, -0.3)]
    ring = [(-0.23, 0.01), (-0.22, 0.05), (-0.13, 0.085), (-0.04, 0.075), (0.0, 0.05), (0.0, -0.3)]
    k.mould(grey, bend, band)
    k.mould(grey, flip(bend), band)
    k.mould(grey, hole, ring)
    k.mould(grey, flip(hole), ring)
    k.block(grey, (mid - 0.2, 9.9, 0), (mid + 0.2, 11.44, 0.13), skip='z- y-', cell=0.4)
    for y0, y1, w, z in ((11.42, 11.5, 0.27, 0.16), (11.5, 11.6, 0.35, 0.19), (11.6, 11.72, 0.47, 0.23)):
        k.block(grey, (mid - w, y0, -0.3), (mid + w, y1, z), skip='', cell=0.5)

    # --- roof and body
    ridged(k, 0, W, (10.98, -0.3), (12.93, -2.9), (10.5, -6.1), 10.3)
    k.block('wall_side', (0, 0, -14), (W, 10.4, -0.02), skip='y- y+ z+', cell=2.5)
    k.block('mortar', (0, 10.3, -14), (W, 10.4, -0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa10():
    """The yellow one: three storeys of round arches, a fan over every opening, and a steep roof behind a painted parapet."""
    k = Kit()
    W, mid = 8.1, 4.04
    trim, grey, sash = 'trim', 'trim2', 'shutter'
    bays = [mid - 2.28, mid, mid + 2.28]
    holes, lines = [], []
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]
    half = 0.605

    def arched(c, foot, spring, z=-0.1):
        op = opening(c, foot, spring, half, half, 16)
        holes.append(op)
        k.reveal(trim, op, 0.05, z - 0.1)
        lines.append(archivolt(k, trim, c, 0.0 if foot < 1 else foot, spring, half, 0.84, 0.94))
        k.block(sash, (c - half, spring - 0.16, z), (c + half, spring - 0.03, z + 0.05), cell=0.7)
        return op

    # --- ground floor: three doors, all shut
    for i, c in enumerate(bays):
        foot, spring, z = 0.7 if i == 0 else 0.0, 2.7, -0.16
        op = arched(c, foot, spring, z)
        fan = fanlight(k, sash, c, 2.76, 0.47, 'glass', 'glass', z)
        rows = ((0.8, 1.2), (1.26, 1.62), (1.68, 2.04), (2.1, 2.46)) if i == 0 else ((0.2, 0.78), (0.88, 1.58), (1.7, 2.42))
        fill(k, sash, op, [(fan, None)], [rect(x0, a, x1, b) for x0, x1 in sides(c, 0.09, 0.52) for a, b in rows], z)
        k.block(sash, (c - 0.03, foot, z), (c + 0.03, spring - 0.16, z + 0.02), cell=0.9)
        if i == 0:  # this one stands over a high white step
            k.block(trim, (c - half, 0, -0.3), (c + half, foot, 0.03), skip='z- y- x- x+', cell=0.4)
        k.block('stone', (c - 0.75, -0.2, -0.3), (c + 0.75, 0.07, 0.09), skip='z- x- x+ y-', cell=0.4)

    # --- first floor: French windows on one long balcony
    floor, spring = 4.68, 7.45
    for c in bays:
        op = arched(c, floor, spring)
        fan = fanlight(k, sash, c, 7.52, 0.47, 'glass', 'glass')
        panes = [(rect(x0, 5.63, x1, 7.17), 'glass') for x0, x1 in sides(c, 0.12, 0.52)]
        fill(k, sash, op, [(fan, None)] + panes, [rect(x0, 4.8, x1, 5.52) for x0, x1 in sides(c, 0.1, 0.53)])
        for p, _ in panes:
            glazing(k, sash, p, 1, 4)
        k.block(sash, (c - 0.035, floor, -0.1), (c + 0.035, spring - 0.16, -0.075), cell=0.9)
    k.mould(grey, [(0.78, 4.49), (7.26, 4.49)], [(0, 0), (0, 0.5), (0.04, 0.54), (0.06, 0.58), (0.14, 0.58), (0.19, 0.55), (0.19, 0)], cell=0.5)
    k.mould(grey, [(0.95, 4.3), (7.09, 4.3)], [(0, 0), (0, 0.05), (0.04, 0.1), (0.1, 0.24), (0.16, 0.38), (0.2, 0.42), (0.2, 0)], cell=0.6)
    lines += [[(0.95, 4.3), (7.09, 4.3)]]
    railing(k, 'iron', 0.82, 7.22, floor, floor + 0.93, 0.52, gap=0.12, bar=0.007, rings=False)

    # --- a cornice with a weathered top parts the second floor from the first
    k.mould(trim, [(0, 8.69), (W, 8.69)], [(0, 0), (0, 0.06), (0.05, 0.075), (0.12, 0.1), (0.18, 0.12), (0.2, 0.1), (0.2, 0)], cell=0.4)
    k.mould(grey, [(-0.09, 9.19), (W + 0.09, 9.19)], [(0, 0), (0, 0.1), (0.05, 0.13), (0.09, 0.24), (0.13, 0.33), (0.19, 0.35), (0.22, 0.4), (0.3, 0.42), (0.33, 0.4), (0.54, 0)], cell=0.35)

    # --- second floor: windows
    foot, spring = 10.47, 11.74
    for i, c in enumerate(bays):
        op = arched(c, foot, spring)
        inside = ('curtain', 'curtain') if i else ('curtain', 'glass')
        fan = fanlight(k, sash, c, 11.8, 0.47, *inside)
        panes = [(rect(x0, 10.56, x1, 11.55), m) for (x0, x1), m in zip(sides(c, 0.1, 0.52), inside)]
        fill(k, sash, op, [(fan, None)] + panes)
        for p, _ in panes:
            glazing(k, sash, p, 1, 2)
        k.block(trim, (c - 0.84, 10.16, 0), (c + 0.84, foot, 0.05), skip='z-', cell=0.5)
        k.block(trim, (c - 0.72, 10.41, -0.2), (c + 0.72, foot + 0.01, 0.1), cell=0.5)

    # --- wall, pilasters, crown
    k.wall('wall', rect(0, 0, W, 13.26), holes, cell=0.3, lines=lines)
    for x0, x1 in ((0, 0.56), (7.49, W)):
        k.block(trim, (x0, 0, 0), (x1, 8.72, 0.07), skip='z- y- y+', cell=0.35)
        k.block(trim, (x0, 8.85, 0), (x1, 9.22, 0.07), skip='z- y- y+', cell=0.35)
        k.block(trim, (x0, 9.68, 0), (x1, 13.24, 0.07), skip='z- y- y+', cell=0.35)
    tall_crown(k, W, ((0, 0.5), (2.66, 3.1), (4.93, 5.36), (7.55, W)), ((0.5, 2.66), (3.1, 4.93), (5.36, 7.55)))

    # --- roof and body
    slope = (14.93, -0.3), (18.42, -5.1), (14.7, -10.2)
    ridged(k, 0, W - 0.5, *slope, 14.2)
    verge(k, trim, W - 0.55, W, *slope, up=0.1)
    k.block('wall_side', (0, 0, -14), (W, 14.3, -0.02), skip='y- y+ z+', cell=2.5)
    k.block('mortar', (0, 14.2, -14), (W, 14.3, -0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa11():
    """The mint one: three storeys of low arches between white shoulders, a long balcony and a roof as tall as a storey."""
    k = Kit()
    W = 7.7
    trim, grey, sash = 'trim', 'trim2', 'shutter'
    bays = [1.18, 3.57, 5.98]
    holes, lines = [], []
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]
    half, rise = 0.66, 0.12

    def head(c, op, foot, y0, y1, shape, y, tall=0.13):
        """Shoulders, and on the wall between them a white tablet, square or shaped like an eye."""
        lines.append(shouldered(k, trim, c, op, half, 0.88, 0.94, foot, y0, y1))
        if shape == 'tablet':
            k.raised(trim, rect(c - 0.6, y - tall, c + 0.6, y + tall), 0, 0.03, cell=0.6)
        else:
            q = np.linspace(-1, 1, 9)
            k.raised(trim, np.vstack([np.column_stack([c + 0.6 * q, y - tall * (1 - q * q) - 0.01]), np.column_stack([c + 0.6 * q[::-1], y + tall * (1 - q * q) + 0.01])]), 0, 0.03, cell=0.6)

    def pane(p, z, *parts):
        """The glass of one hole, some of it showing the shutter behind: (share of the width, material)."""
        x0, x1 = p[:, 0].min(), p[:, 0].max()
        top = lambda x: float(np.interp(x, *p[2:][::-1].T)) if len(p) > 4 else p[2, 1]
        for share, m in parts:
            x = x0 + (x1 - x0) * share
            k.wall(m, under(top, x0, x, p[0, 1], 3), z=z, cell=0.5)
            x0 = x
        return p, None

    # --- ground floor: a panelled door, the entrance standing open, a plain shutter
    for i, c in enumerate(bays):
        op = opening(c, 0.0, 2.49, half, rise, 10)
        holes.append(op)
        z = -0.16
        k.reveal(trim, op, 0.05, -0.4 if i == 1 else z - 0.06)
        head(c, op, 0.0, 1.94, 3.18, 'tablet', 2.95, 0.14)
        hood(k, trim, c, 1.03, 3.18, 0.18, 0.15)
        k.block('stone', (c - 0.8, -0.2, -0.4), (c + 0.8, 0.07, 0.09), skip='z- x- x+ y-', cell=0.4)
        if i == 1:
            hollow(k, 'hall', (c - 0.95, 0.06, -4.2), (c + 0.95, 3.0, -0.4), cell=0.6)
            k.wall('dark', rect(c - 0.6, 0.06, c + 0.6, 2.3), z=-4.18, cell=0.9)
            for s in (-1, 1):  # the leaves folded back
                x0, x1 = sorted((c + s * 0.65, c + s * 0.6))
                k.block(sash, (x0, 0.08, -1.0), (x1, 2.45, -0.42), skip='y-', cell=0.6)
        else:
            rows = ((0.2, 0.95), (1.05, 1.92), (2.06, 2.26)) if i == 0 else ()
            fill(k, sash, op, [], [rect(x0, a, x1, b) for x0, x1 in sides(c, 0.1, 0.55) for a, b in rows], z)
            k.block(sash, (c - 0.02, 0.07, z), (c + 0.02, 2.58, z + 0.018), cell=0.9)

    # --- first floor: French windows on one long balcony
    floor, z = 4.66, -0.1
    for i, c in enumerate(bays):
        op, top = opening(c, floor, 7.43, half, rise, 10), over(c, 7.43, half, rise)
        holes.append(op)
        k.reveal(trim, op, 0.05, -0.2)
        head(c, op, floor, 6.6, 8.14, 'tablet' if i == 1 else 'eye', 7.92, 0.1)
        hood(k, trim, c, 1.02, 8.14, 0.19, 0.17)
        shut, dark = [(1, 'curtain')], [(1, 'glass')]
        ajar, slit = [(0.8, 'curtain'), (1, 'glass')], [(0.28, 'glass'), (1, 'curtain')]
        behind = ((shut, dark), (ajar, dark), (ajar, slit))[i]
        fan = [under(lambda x: top(x) - 0.08, x0, x1, 7.03) for x0, x1 in sides(c, 0.1, 0.57)]
        leaf = [rect(x0, 5.6, x1, 6.73) for x0, x1 in sides(c, 0.1, 0.54)]
        fill(k, sash, op, [pane(p, z - 0.04, *b) for p, b in zip(fan + leaf, behind * 2)], [rect(x0, 4.78, x1, 5.5) for x0, x1 in sides(c, 0.1, 0.54)], z)
        for p in leaf:
            glazing(k, sash, p, 1, 3, z)
        k.block(sash, (c - half, 6.82, z), (c + half, 6.96, z + 0.05), cell=0.7)
        k.block(sash, (c - 0.035, floor, z), (c + 0.035, 6.82, z + 0.025), cell=0.9)
    k.mould(grey, [(0.12, 4.44), (7.12, 4.44)], [(0, 0), (0, 0.5), (0.04, 0.55), (0.07, 0.6), (0.17, 0.6), (0.22, 0.57), (0.22, 0)], cell=0.5)
    k.mould(grey, [(0.36, 4.22), (6.88, 4.22)], [(0, 0), (0, 0.05), (0.05, 0.12), (0.12, 0.28), (0.18, 0.42), (0.23, 0.46), (0.23, 0)], cell=0.6)
    lines += [[(0.36, 4.22), (6.88, 4.22)]]
    railing(k, 'iron', 0.15, 7.08, floor, floor + 0.95, 0.54, gap=0.106, rings=False)
    for y in (4.93, 5.2):
        k.tube('iron', [(0.15, y, 0.05), (0.15, y, 0.54), (7.08, y, 0.54), (7.08, y, 0.05)], 0.01, 4)

    # --- second floor: windows
    foot = 10.36
    for i, c in enumerate(bays):
        op, top = opening(c, foot, 12.19, half, rise, 10), over(c, 12.19, half, rise)
        holes.append(op)
        k.reveal(trim, op, 0.05, -0.2)
        head(c, op, foot, 11.72, 12.93, 'eye' if i == 1 else 'tablet', 12.7, 0.11)
        hood(k, trim, c, 0.99, 12.92, 0.1, 0.1)
        shut, slit = [(1, 'curtain')], [(0.3 if i == 0 else 0.16, 'glass'), (1, 'curtain')]
        behind = (shut, shut if i == 1 else slit)
        fan = [under(lambda x: top(x) - 0.07, x0, x1, 11.81) for x0, x1 in sides(c, 0.1, 0.58)]
        leaf = [rect(x0, 10.49, x1, 11.57) for x0, x1 in sides(c, 0.1, 0.57)]
        fill(k, sash, op, [pane(p, z - 0.04, *b) for p, b in zip(fan + leaf, behind * 2)], z=z)
        for p in leaf:
            glazing(k, sash, p, 1, 3, z)
        k.block(sash, (c - half, 11.62, z), (c + half, 11.76, z + 0.05), cell=0.7)
        k.block(trim, (c - 0.88, 10.14, 0), (c + 0.88, foot, 0.05), skip='z-', cell=0.5)
        k.block(trim, (c - 0.7, 10.29, -0.2), (c + 0.7, foot + 0.01, 0.09), cell=0.5)

    # --- wall and crown; the white strip beside house 12 stops half way down
    backing(k, W, 14.8, holes)
    k.wall('wall', rect(0, 0, W, 13.26), holes, cell=0.3, lines=lines)
    k.block(trim, (7.33, 7.75, 0), (W, 13.24, 0.06), skip='z- y+', cell=0.4)
    tall_crown(k, W, ((2.05, 2.47), (4.64, 5.05), (7.25, W)), ((0, 2.05), (2.47, 4.64), (5.05, 7.25)))

    # --- roof and body
    slope = (14.93, -0.3), (19.85, -7.0), (14.95, -13.8)
    ridged(k, 0, W - 0.2, *slope, 14.2)
    verge(k, trim, W - 0.22, W, *slope, up=0.12)
    k.block('wall_side', (0, 0, -14), (W, 14.3, -0.02), skip='y- y+ z+', cell=2.5)
    return k


def steel(k, c, y0, y1, half, across, up, glass='glass', open_half=False, z=-0.15):
    """A steel window of the 1940s, thin bars and small panes; with `open_half` its right leaf stands open on a dark room.
    Returns the outline to leave in the wall."""
    op = opening(c, y0, y1, half, 0)
    k.reveal('wall', op[[0, 1, 2, 3, 0]], 0, z - 0.05)
    if open_half:
        top = y1 - (y1 - y0) / up
        left = rect(c - half + 0.045, y0 + 0.045, c - 0.03, y1 - 0.045)
        fill(k, 'iron', op, [(left, glass), (rect(c + 0.03, top, c + half - 0.045, y1 - 0.045), 'curtain_pale'), (rect(c + 0.03, y0 + 0.045, c + half - 0.045, top - 0.045), None)], z=z)
        glazing(k, 'iron', left, 1, up, z, half=0.017)
        hollow(k, 'dark', (c - 0.1, y0, -1.6), (c + half, y1, z - 0.05), cell=0.9)
    else:
        pane = rect(c - half + 0.045, y0 + 0.045, c + half - 0.045, y1 - 0.045)
        fill(k, 'iron', op, [(pane, glass)], z=z)
        glazing(k, 'iron', pane, across, up, z, half=0.017)
    return op


def casa12():
    """The public building of the 1940s: four rows of steel windows between tall rounded pilasters, a plain grey band on
    top, and the corner cut off, with two balconies."""
    k = Kit()
    W, half = 25.3, 0.685
    bays = [1.58, 3.71, 7.81, 12.27, 16.82, 21.2, 23.24]
    pilasters = [0.34, 4.95, 6.06, 9.52, 10.56, 14.06, 15.04, 18.63, 19.68, 24.78]
    fields = [(0.8, 4.49), (6.52, 9.06), (11.02, 13.6), (15.5, 18.17), (20.14, 24.32)]
    attic = 14.63
    holes, high, lines = [], [], []

    for i, c in enumerate(bays):
        holes.append(steel(k, c, 10.65, 12.6, half, 2, 6, 'curtain_pale' if i == 2 else 'glass', open_half=i in (0, 1)))
        holes.append(steel(k, c, 6.36, 8.33, half, 2, 6))
        holes.append(steel(k, c, 2.63, 4.27, half, 2, 5))
        holes.append(steel(k, c, 1.1, 1.79, half, 2, 2))
        k.wall('wall2', rect(c - half, 1.79, c + half, 2.63), z=0.012, cell=0.5)  # a grey panel joins the two lower windows
        for y in (12.86, 8.59):  # a rough slab over the window
            k.block('trim2', (c - half - 0.02, y, 0), (c + half + 0.02, y + 0.21, 0.2), cell=0.5)
            lines.append([(c - half - 0.02, y), (c + half + 0.02, y)])
        w = 0.61 if i in (0, 1, 5, 6) else 1.13
        high.append(steel(k, c, attic + 0.02, 15.97, w, 2, 1, 'glass2', z=-0.1))

    # --- ledges between the pilasters, with a pale strip under each
    for a, b in fields:
        for y in (13.83, 9.5, 5.35):
            k.mould('trim', [(a - 0.02, y), (b + 0.02, y)], [(0, 0), (0, 0.17), (0.02, 0.19), (0.07, 0.19), (0.09, 0.17), (0.25, 0)], cell=0.4, caps=False)
            k.block('trim', (a, y - 0.27, 0), (b, y, 0.025), skip='z- y+', cell=0.5)
            lines += [[(a, y - 0.27), (b, y - 0.27)], [(a, y + 0.25), (b, y + 0.25)]]

    # --- the pilasters: half round, with a round head, on flat strips and a plinth of their own
    r = 0.32
    dome = [(r * math.cos(t), 15.03 + 0.27 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 5)]
    for c in pilasters:
        k.lathe('trim3', [(r, y) for y in np.linspace(1.3, 14.4, 12)] + dome, (c, 0, 0), 16, half=True)
    for a, b in ((0.0, 0.8), (4.49, 6.52), (9.06, 11.02), (13.6, 15.5), (18.17, 20.14), (24.32, W)):
        k.block('trim', (a, 1.3, 0), (b, 14.8, 0.055), skip='z- y-', cell=0.4)
        k.block('trim4', (a, 0, 0), (b, 1.32, 0.38), skip='z- y-', cell=0.4)

    # --- the wall, the grey attic and its band
    backing(k, W, 17.8, holes + high)
    k.wall('wall', rect(0, 0, W, attic + 0.02), holes, cell=0.36, lines=lines)
    k.wall('wall2', rect(0, attic, W, 16.08), high, cell=0.4)
    k.block('wall2', (0, 16.04, -0.3), (W + 0.025, 17.9, 0.06), skip='z- x+', cell=0.45)
    k.block('trim2', (-0.02, 17.88, -0.34), (W + 0.041, 17.98, 0.1), skip='x+', cell=0.6)

    # --- the corner, cut at 45 degrees: drawn as a wall facing us, then turned
    q, L, c = Kit(), 3.6, 1.8
    cut = [opening(c, 9.42, 12.6, 0.57, 0), opening(c, 5.0, 8.33, 0.57, 0), opening(c, 0.12, 3.2, 0.85, 0)]
    for op, n in zip(cut, (5, 5, 0)):
        (x0, y0), (x1, y1) = op[0], op[2]
        q.reveal('wall', op, 0, -0.22)
        panes = [rect(x0 + 0.05, y0 + 0.05, c - 0.025, y1 - 0.05), rect(c + 0.025, y0 + 0.05, x1 - 0.05, y1 - 0.05)]
        fill(q, 'iron', op, [(p, 'glass') for p in panes], z=-0.17)
        for p in panes:
            glazing(q, 'iron', p, 1 if n else 2, n or 4, -0.17, half=0.017)
    q.wall('wall', rect(0, 0, L, 16.08), cut, cell=0.4)
    for x in (0.0, L - 0.42):
        q.block('trim', (x, 0, 0), (x + 0.42, 16.06, 0.08), skip='z- y- y+', cell=0.45)
    for y in (9.3, 4.88):  # balconies with solid fronts
        q.block('trim', (0.55, y, 0), (L - 0.55, y + 0.14, 0.75), skip='z-', cell=0.4)
        q.block('trim', (0.58, y + 0.14, 0.61), (L - 0.58, y + 1.2, 0.72), skip='y-', cell=0.4)
        for x in (0.58, L - 0.69):
            q.block('trim', (x, y + 0.14, 0), (x + 0.11, y + 1.2, 0.61), skip='z- z+ y-', cell=0.4)
    q.block('wall2', (-0.025, 16.04, -0.3), (L, 17.9, 0.06), skip='z- x- x+', cell=0.45)
    q.block('trim2', (-0.041, 17.88, -0.34), (L, 17.98, 0.1), skip='x- x+', cell=0.6)
    q.block('stone', (c - 1.1, -0.2, -0.2), (c + 1.1, 0.12, 0.5), skip='z- y-', cell=0.5)
    s = math.sqrt(0.5)
    for mat, (v, f, _) in q.parts.items():
        v = np.vstack(v)
        k.add(mat, np.column_stack([W + (v[:, 0] + v[:, 2]) * s, v[:, 1], (v[:, 2] - v[:, 0]) * s]), f)

    # --- body and flat roof
    far = W + L * s
    k.block('wall_side', (0, 0, -14), (W, 17.9, -0.32), skip='y- y+ z+ x+', cell=2.5)
    k.block('wall_side', (W, 0, -14), (far, 17.9, -L * s - 0.02), skip='y- y+ z+ x-', cell=2.5)
    k.block('mortar', (0, 17.2, -14), (W, 17.3, -0.3), skip='y- z+ x- x+', cell=3)
    k.block('mortar', (W, 17.2, -14), (far, 17.3, -L * s - 0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa4():
    """The pale blue one: three storeys of low arches under curling white hoods, and a parapet pierced like a balustrade."""
    k = Kit()
    W, half, rise = 13.1, 0.625, 0.15
    trim, sash = 'trim', 'shutter'
    bays = [1.35 + 2.5 * i for i in range(5)]
    holes, lines = [], []
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]

    def dressed(c, foot, spring, low):
        """The surround, from `low` up: square shoulders, a band over the arch and a pierced hood like a bell."""
        op, crown = opening(c, foot, spring, half, rise, 10), spring + rise
        holes.append(op)
        edge = points([(-0.86, low), (-0.86, crown - 0.07), (-0.8, crown), (-0.62, crown + 0.03), (-0.3, crown + 0.1), (0, crown + 0.12)])
        path = np.vstack([edge, edge[-2::-1] * [-1, 1]]) + [c, 0]
        pierced(k, trim, path, opening(c, low, spring, half, rise, 10), 0.055, foot=low)
        lines.append(path)
        k.mould('trim2', op, [(0, 0.02), (0, 0.075), (0.08, 0.075), (0.095, 0.05), (0.095, 0)], cell=0.8, caps=False)  # the white line of 2022
        up = points([(0.62, 0.02), (0.5, 0.05), (0.42, 0.14), (0.37, 0.26), (0.28, 0.38), (0.15, 0.46), (0, 0.49)])
        bell = np.vstack([up, up[-2::-1] * [-1, 1]]) + [c, crown + 0.04]
        eye = points([(0.15, 0.12), (0.36, 0.1), (0.31, 0.17), (0.27, 0.26), (0.21, 0.32), (0.15, 0.33)])
        eyes = [eye + [c, crown + 0.04], eye[::-1] * [-1, 1] + [c, crown + 0.04]]
        k.wall(trim, bell, eyes, z=0.065, cell=0.4)
        k.reveal(trim, bell, 0.065, 0, closed=True)
        for e in eyes:
            k.reveal(trim, e[::-1], 0.065, 0, closed=True)
            k.wall('wall', e, z=0.004, cell=0.5)
        k.reveal(sash, op, 0.03, -0.2)
        return op, over(c, spring, half, rise)

    z = -0.12
    # --- the two upper floors: French windows, a balcony each above and a shared slab below
    for floor, foot, spring, band in ((1, 4.45, 7.12, 6.5), (2, 8.9, 11.6, 10.98)):
        for i, c in enumerate(bays):
            op, top = dressed(c, foot, spring, band)
            fan = [(under(lambda x: top(x) - 0.09, x0, x1, band + 0.2), 'glass') for x0, x1 in sides(c, 0.06, 0.53)]
            leaf = [(rect(x0, foot + 0.95, x1, band - 0.06), 'glass') for x0, x1 in sides(c, 0.08, 0.53)]
            wide = floor == 1 and i in (1, 2)  # these stand open
            low = [] if wide else [rect(x0, foot + 0.14, x1, foot + 0.84) for x0, x1 in sides(c, 0.08, 0.53)]
            if wide:
                leaf = [(rect(c - 0.55, foot + 0.05, c + 0.55, band - 0.02), None)]
                hollow(k, 'hall', (c - 0.8, foot, -3.0), (c + 0.8, spring, z - 0.05), cell=0.7)
                k.wall('dark', rect(c - 0.6, foot, c + 0.6, foot + 2.2), z=-2.98, cell=0.9)
            fill(k, sash, op, fan + leaf, low, z)
            if not wide:
                for p, _ in leaf:
                    glazing(k, sash, p, 1, 3, z)
                k.block(sash, (c - 0.03, foot, z), (c + 0.03, band, z + 0.025), cell=0.9)
            k.block(sash, (c - half, band, z), (c + half, band + 0.15, z + 0.05), cell=0.7)
            if floor == 2:
                k.mould(trim, [(c - 0.9, 8.76), (c + 0.9, 8.76)], [(0, 0), (0, 0.36), (0.03, 0.4), (0.1, 0.41), (0.13, 0.38), (0.13, 0)], cell=0.5)
                railing(k, 'iron', c - 0.84, c + 0.84, foot, foot + 0.93, 0.36, gap=0.13, bar=0.0075, rings=False)
            else:
                railing(k, 'iron', c - 1.12, c + 1.12, foot, foot + 0.94, 0.55, gap=0.13, bar=0.0075, rings=False)
        # the band that runs from hood to hood
        for a, b in zip([0.27] + [c + 0.86 for c in bays], [c - 0.86 for c in bays] + [12.55]):
            k.block(trim, (a, band, 0), (b, band + 0.2, 0.05), skip='z- x- x+', cell=0.5)
            lines += [[(a, band), (b, band)], [(a, band + 0.2), (b, band + 0.2)]]
    k.mould(trim, [(0.27, 8.53), (12.55, 8.53)], [(0, 0), (0, 0.06), (0.05, 0.08), (0.15, 0.1), (0.2, 0.08), (0.22, 0)], cell=0.5, caps=False)
    k.mould(trim, [(0.12, 4.16), (12.6, 4.16)], [(0, 0), (0, 0.56), (0.03, 0.6), (0.06, 0.63), (0.24, 0.63), (0.28, 0.6), (0.28, 0)], cell=0.5)
    k.mould(trim, [(0.3, 3.98), (12.4, 3.98)], [(0, 0), (0, 0.07), (0.05, 0.16), (0.11, 0.36), (0.16, 0.48), (0.19, 0.5), (0.19, 0)], cell=0.6)
    lines += [[(0.3, 3.98), (12.4, 3.98)], [(0.27, 8.53), (12.55, 8.53)]]

    # --- ground floor: four windows, and the door in the middle
    for i, c in enumerate(bays):
        door = i == 2
        foot = 0.0 if door else 0.62
        op, top = dressed(c, foot, 2.31, 0.0 if door else 0.44)
        fan = [(under(lambda x: top(x) - 0.09, x0, x1, 1.92), 'glass') for x0, x1 in sides(c, 0.06, 0.53)]
        if door:
            leaf = [(rect(x0, 0.95, x1, 1.76), 'glass') for x0, x1 in sides(c, 0.08, 0.53)]
            low = [rect(x0, 0.2, x1, 0.82) for x0, x1 in sides(c, 0.08, 0.53)]
            k.block('stone', (c - 0.75, -0.2, -0.3), (c + 0.75, 0.07, 0.09), skip='z- x- x+ y-', cell=0.4)
        else:
            leaf, low = [(rect(x0, 0.74, x1, 1.76), 'glass') for x0, x1 in sides(c, 0.08, 0.53)], []
            k.block(trim, (c - half, 0.44, 0), (c + half, 0.62, 0.055), skip='z- y+ x- x+', cell=0.5)
            k.block('trim2', (c - 0.7, 0.55, -0.2), (c + 0.7, 0.62, 0.1), cell=0.5)
        fill(k, sash, op, fan + leaf, low, z)
        for p, _ in leaf:
            glazing(k, sash, p, 1, 3, z)
        k.block(sash, (c - half, 1.78, z), (c + half, 1.9, z + 0.05), cell=0.7)
        k.block(sash, (c - 0.03, foot, z), (c + 0.03, 1.78, z + 0.025), cell=0.9)

    # --- wall, corner strips and cornice
    backing(k, W, 13.6, holes)
    k.wall('wall', rect(0, 0, W, 13.1), holes, cell=0.36, lines=lines)
    k.block(trim, (0, 0, 0), (0.27, 12.66, 0.06), skip='z- y- y+ x-', cell=0.4)
    for x0, x1 in ((12.55, 12.72), (12.93, W)):  # the one at the right has a sunk stripe
        k.block(trim, (x0, 0, 0), (x1, 12.66, 0.06), skip='z- y- y+', cell=0.4)
    k.mould(trim, [(0, 12.64), (W, 12.64)], [(0, 0), (0, 0.06), (0.03, 0.08), (0.13, 0.1), (0.18, 0.1), (0.2, 0)], cell=0.4, caps=False)
    for c in bays:
        k.block(trim, (c - 0.09, 12.88, 0), (c + 0.09, 13.05, 0.07), cell=1)
    k.mould(trim, [(0, 13.03), (W, 13.03)], [(0, 0), (0, 0.09), (0.04, 0.14), (0.09, 0.26), (0.14, 0.34), (0.2, 0.36), (0.23, 0.41), (0.31, 0.43), (0.34, 0.4), (0.36, 0)], cell=0.4, caps=False)
    k.block(trim, (0, 13.34, -0.24), (W, 13.65, 0.08), skip='y-', cell=0.4)

    # --- the parapet: nine arches at each side of a panel under a round pediment
    gaps, mid = [0.39 + 0.58 * i for i in range(9)] + [7.83 + 0.58 * i for i in range(9)], 6.43
    arches = [opening(x, 13.68, 14.2, 0.16, 0.16, 8) for x in gaps]
    k.wall('wall', rect(0, 13.64, W, 14.4), arches, z=0.0, cell=0.4)
    for a in arches:
        k.reveal(trim, a[[*range(len(a)), 0]], 0, -0.2)
        k.mould(trim, a, [(0, 0), (0, 0.025), (0.045, 0.025), (0.05, 0)], cell=0.6, caps=False)
    for x0, x1 in ((5.24, 5.47), (7.39, 7.62), (W - 0.32, W)):
        k.block(trim, (x0, 13.64, 0), (x1, 14.4, 0.08), skip='z- y-', cell=0.4)
    lozenge(k, trim, mid, 14.02, 0.78, 0.13)
    rail = [(0, 0), (0, 0.09), (0.04, 0.12), (0.07, 0.16), (0.15, 0.17), (0.18, 0.14), (0.2, 0.1), (0.2, -0.3)]
    k.mould(trim, [(0, 14.36), (W, 14.36)], rail, cell=0.4, caps=False)
    head = opening(mid, 14.55, 14.7, 0.97, 0.68, 20)
    k.wall('wall', head, z=0.02, cell=0.3)
    k.mould(trim, head, [(0, 0.0), (0, 0.06), (0.06, 0.08), (0.12, 0.08), (0.14, 0.13), (0.2, 0.15), (0.24, 0.12), (0.24, -0.3)], cell=0.5)
    ring = np.column_stack([mid + 0.2 * np.cos(a := np.linspace(0, 2 * math.pi, 17)[:-1]), 15.05 + 0.24 * np.sin(a)])
    k.raised(trim, ring, 0.02, 0.05, cell=0.5)
    k.ball(trim, (mid, 15.05, 0.05), (0.11, 0.14, 0.04), 10, 5)
    k.lathe(trim, [(0.12, 15.55), (0.13, 15.66), (0.07, 15.72), (0.05, 15.82), (0.0, 16.02)], (mid, 0, -0.08), 10)
    x = W - 0.4  # a small pedestal with an urn, at this end only
    k.block(trim, (x - 0.36, 14.54, -0.34), (x + 0.36, 14.68, 0.14), skip='y-', cell=0.6)
    k.block('wall', (x - 0.24, 14.68, -0.27), (x + 0.24, 14.98, 0.08), skip='y- y+', cell=0.6)
    k.block(trim, (x - 0.29, 14.98, -0.32), (x + 0.29, 15.07, 0.13), skip='', cell=0.6)
    k.lathe(trim, [(0.1, 15.07), (0.17, 15.16), (0.18, 15.24), (0.09, 15.34), (0.05, 15.42), (0.0, 15.5)], (x, 0, -0.1), 10)

    # --- roof and body
    ridged(k, 0, W, (13.75, -0.75), (16.0, -4.1), (13.6, -7.6), 13.2)
    k.block('wall_side', (0, 0, -14), (W, 13.3, -0.02), skip='y- y+ z+', cell=2.5)
    k.block('mortar', (0, 13.2, -14), (W, 13.35, -0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa3():
    """The tallest of the old ones: four storeys between pilasters, garlands under the top windows, and a crown of scrolls."""
    k = Kit()
    W, mid = 8.2, 4.1
    trim, sash, grey = 'trim', 'shutter', 'cement'
    bays = [1.55, mid, 6.65]
    piers = [(0.0, 0.77), (2.33, 3.32), (4.88, 5.87), (7.43, W)]
    holes, lines = [], []
    at = lambda c, s, a, b: sorted((c + s * a, c + s * b))

    def window(c, foot, bar, top, half, fan, left, right, rise=0.0, z=-0.17):
        """Fanlight ('open' or 'panes') over two leaves, each 'panes', 'solid' or 'open' on the dark rooms of an empty house."""
        op = opening(c, foot, top - rise, half, rise, 8)
        holes.append(op)
        k.reveal('wall', op, 0, z - 0.05)
        lid = over(c, top - rise, half, rise) if rise else lambda x: top
        light = lambda x0, x1: under(lambda x: lid(x) - 0.06, x0, x1, bar + 0.12, 4)
        panes, low = [(light(c - half + 0.05, c + half - 0.05), None)] if fan == 'open' else [(light(*at(c, s, 0.06, half - 0.06)), 'glass') for s in (-1, 1)], []
        for s, kind in ((-1, left), (1, right)):
            x0, x1 = at(c, s, 0.09, half - 0.09)
            if left == right == 'open':
                if s > 0:
                    panes.append((rect(c - half + 0.04, foot + 0.03, c + half - 0.04, bar - 0.02), None))
            elif kind == 'open':
                panes.append((rect(*at(c, s, 0.02, half - 0.04)[:1], foot + 0.03, at(c, s, 0.02, half - 0.04)[1], bar - 0.02), None))
            elif kind == 'panes':
                p = rect(x0, bar - 0.92, x1, bar - 0.1)
                panes.append((p, 'glass'))
                low.append(rect(x0, foot + 0.12, x1, bar - 1.04))
                glazing(k, sash, p, 1, 2, z)
            else:
                low += [rect(x0, foot + 0.12, x1, foot + (bar - foot) * 0.45), rect(x0, foot + (bar - foot) * 0.52, x1, bar - 0.1)]
        fill(k, sash, op, panes, low, z)
        k.block(sash, (c - half, bar, z), (c + half, bar + 0.1, z + 0.045), cell=0.7)
        if 'open' in (fan, left, right):
            hollow(k, 'dark', (c - half - 0.1, foot, -1.7), (c + half + 0.1, top, z - 0.05), cell=0.9)
        return op

    # --- ground floor: flat surrounds on a plinth; two windows and, at the right, the door
    for i, c in enumerate(bays):
        foot = 0.0 if i == 2 else 1.0
        op = window(c, foot, 2.45, 2.97, 0.6, 'open' if i else 'panes', 'solid', 'solid', rise=0.1)
        path = points([(c - 0.95, 0.92), (c - 0.95, 3.5), (c + 0.95, 3.5), (c + 0.95, 0.92)])
        inner = opening(c, 0.92, 2.87, 0.6, 0.1, 8)
        pierced(k, trim, path, inner, 0.045, foot=0.92)
        lines.append(path)
        if i == 2:
            k.block('stone', (c - 0.75, -0.2, -0.3), (c + 0.75, 0.1, 0.1), skip='z- x- x+ y-', cell=0.4)
        else:
            k.block(trim, (c - 0.6, 0.92, -0.2), (c + 0.6, 1.0, 0.045), skip='z- x- x+', cell=0.5)
        # the console that carries the balcony springs from the crown of the arch
        for s in (-1, 1):  # two ribs with a groove between them
            k.mould(trim, [(c + s * 0.11 - 0.065, 3.02), (c + s * 0.11 + 0.065, 3.02)], [(0, 0), (0, 0.12), (0.12, 0.17), (0.32, 0.18), (0.52, 0.24), (0.72, 0.4), (0.88, 0.62), (0.98, 0.74), (1.08, 0.76), (1.12, 0)], cell=1)
        k.mould(trim, [(c - 0.05, 3.04), (c + 0.05, 3.04)], [(0, 0), (0, 0.09), (0.3, 0.14), (0.5, 0.2), (0.7, 0.36), (0.86, 0.58), (0.96, 0.7), (1.08, 0.72), (1.1, 0)], cell=1, caps=False)
    for a, b in ((0.0, bays[1] + 0.98), (bays[1] + 0.98, W)):
        k.block(trim, (a, 0.8, 0), (b if a == 0 else bays[2] - 0.61, 0.93, 0.08), skip='z- x- x+', cell=0.5)
    k.block(trim, (bays[2] + 0.61, 0.8, 0), (W, 0.93, 0.08), skip='z- x- x+', cell=0.5)
    k.mould(trim, [(0, 3.5), (W, 3.5)], [(0, 0), (0, 0.06), (0.04, 0.1), (0.13, 0.12), (0.17, 0.08), (0.17, 0)], cell=0.5, caps=False)

    # --- the long balcony: a slab, a parapet with iron between its posts, a low curved gable in the middle
    k.mould(grey, [(0.0, 4.12), (W, 4.12)], [(0, 0), (0, 0.62), (0.06, 0.68), (0.12, 0.74), (0.2, 0.76), (0.26, 0.82), (0.36, 0.84), (0.39, 0.8), (0.39, 0)], cell=0.5)
    front = (0.62, 0.76)
    for x0, x1, y0, y1 in ((0.0, W, 4.5, 4.58), (0.0, W, 5.02, 5.15), (0.0, 0.5, 4.58, 5.02), (W - 0.5, W, 4.58, 5.02), (mid - 0.32, mid + 0.32, 4.58, 5.02)):
        k.block(grey, (x0, y0, front[0]), (x1, y1, front[1] + (0.04 if y0 > 5 else 0)), skip='', cell=0.5)
    for x0 in (0.0, W - 0.14):
        k.block(grey, (x0, 4.5, 0), (x0 + 0.14, 5.15, front[0]), skip='z- z+ y-', cell=0.5)
    for x0, x1 in ((0.5, mid - 0.32), (mid + 0.32, W - 0.5)):
        n = 22
        for i in range(1, n):
            x = x0 + (x1 - x0) * i / n
            k.tube('iron', [(x, 4.58, 0.69), (x, 5.02, 0.69)], 0.012, 4)
    half = points([(1.5, 4.5), (1.48, 4.56), (1.1, 4.62), (0.72, 4.76), (0.4, 4.97), (0.16, 5.13), (0, 5.19)])
    gable = np.vstack([half, half[-2::-1] * [-1, 1]]) + [mid, 0]
    ahead = Kit()
    ahead.raised(trim, gable, -0.1, 0.03, cell=0.4)
    ahead.mould(trim, gable[1:-1][::-1], [(-0.06, 0.02), (-0.055, 0.06), (0.0, 0.07), (0.02, 0.05), (0.02, -0.1)], cell=0.5)
    k.join(ahead, (0, 0, front[1]))
    for q in (-60, -30, 0, 30, 60):
        petal(k, trim, (mid, 4.62, front[1] + 0.05), math.radians(90 + q), 0.03, 0.3, 0.05)

    # --- first, second and third floors
    for c, kinds in zip(bays, (('open', 'panes', 'solid'), ('panes', 'solid', 'solid'), ('panes', 'panes', 'open'))):
        window(c, 4.5, 6.68, 7.24, 0.6, *kinds)
    for c, kinds in zip(bays, (('panes', 'solid', 'solid'), ('open', 'panes', 'panes'), ('panes', 'solid', 'solid'))):
        window(c, 8.96, 11.18, 11.74, 0.6, *kinds)
    for c, kinds in zip(bays, (('open', 'open', 'open'), ('open', 'open', 'open'), ('open', 'panes', 'open'))):
        window(c, 13.84, 15.22, 15.85, 0.5, *kinds)
    for c in bays:
        # a thin garland over the first floor, and three curled consoles under the balcony above it
        t = np.linspace(-1, 1, 7)
        k.tube(trim, np.column_stack([c + 0.33 * t, np.full(7, 7.78), np.full(7, 0.01)]), 0.02 + 0.03 * (1 - t ** 2), 6)
        for x in (c - 0.6, c, c + 0.6):
            k.mould(grey, [(x - 0.09, 8.28), (x + 0.09, 8.28)], [(0, 0), (0, 0.13), (0.06, 0.18), (0.13, 0.17), (0.2, 0.13), (0.27, 0.15), (0.36, 0.26), (0.43, 0.42), (0.49, 0.48), (0.55, 0.48), (0.55, 0)], cell=1)
        k.mould(grey, [(c - 0.92, 8.82), (c + 0.92, 8.82)], [(0, 0), (0, 0.5), (0.03, 0.54), (0.1, 0.55), (0.14, 0.52), (0.14, 0)], cell=0.5)
        railing(k, 'iron', c - 0.88, c + 0.88, 8.96, 9.84, 0.49, gap=0.11, bar=0.009, rings=False)
        # a white tablet with a medallion hung with a garland, under the sill of the top window
        k.block(trim, (c - 0.55, 12.5, 0), (c + 0.55, 13.62, 0.03), skip='z- y+', cell=0.5)
        k.mould(trim, [(c - 0.72, 13.6), (c + 0.72, 13.6)], [(0, 0), (0, 0.08), (0.05, 0.12), (0.1, 0.2), (0.17, 0.22), (0.22, 0.19), (0.24, 0)], cell=0.6)
        a = np.linspace(0, 2 * math.pi, 17)[:-1]
        k.tube(trim, np.column_stack([c + 0.26 * np.cos(a), 12.96 + 0.28 * np.sin(a), np.full(16, 0.045)]), 0.035, 5, closed=True)
        k.ball(trim, (c, 12.96, 0.03), (0.17, 0.19, 0.06), 10, 5)
        t = np.linspace(-1, 1, 9)
        k.tube(trim, np.column_stack([c + 0.44 * t, 12.42 + 0.42 * t ** 2, np.full(9, 0.05)]), 0.035 + 0.035 * (1 - t ** 2), 6)
        for s in (-1, 1):
            k.ball(trim, (c + s * 0.45, 12.86, 0.05), (0.075, 0.075, 0.05), 7, 4)
            k.tube(trim, [(c + s * x, y, 0.035) for x, y in ((0.45, 12.82), (0.5, 12.62), (0.45, 12.46), (0.48, 12.3))], [0.03, 0.035, 0.03, 0.012], 4)
        k.block(trim, (c - 0.5, 16.0, 0), (c + 0.5, 16.18, 0.04), skip='z-', cell=0.6)

    # --- pilasters from the balcony to the entablature, the two in the middle with a sunk stripe and a rosette
    for i, (a, b) in enumerate(piers):
        x, inner = (a + b) / 2, i in (1, 2)
        board = rect(a, 3.6, b, 16.44)
        stripes = [rect(x - 0.17, 5.4, x + 0.17, 15.0)] if inner else []
        k.wall(trim, board, stripes, z=0.1, cell=0.38)
        for p in stripes:
            panel(k, trim, *p[0], *p[2], 0.1, sink=0.035)
        for side in (0, 1):
            if (i, side) not in ((0, 0), (3, 1)):
                e = [(a, 3.6), (a, 16.44)] if side == 0 else [(b, 16.44), (b, 3.6)]
                k.reveal(trim, e[::-1], 0.1, 0)
        k.mould(trim, [(a, 15.12), (b, 15.12)], [(0, 0.1), (0, 0.14), (0.05, 0.17), (0.12, 0.17), (0.16, 0.13), (0.2, 0.13), (0.2, 0.1)], cell=0.6, caps=inner)
        for q in range(6):
            petal(k, trim, (x, 15.76, 0.12), math.radians(90 + 60 * q), 0.05, 0.26, 0.06)
        k.ball(trim, (x, 15.76, 0.12), (0.06, 0.06, 0.05), 8, 4)
    backing(k, W, 17.4, holes)
    k.wall('wall', rect(0, 0, W, 16.9), holes, cell=0.4, lines=lines + [[(b, 3.6), (b, 16.4)] for _, b in piers[:3]] + [[(a, 3.6), (a, 16.4)] for a, _ in piers[1:]])

    # --- entablature
    k.mould(trim, [(0, 16.42), (W, 16.42)], [(0, 0), (0, 0.14), (0.1, 0.15), (0.11, 0.18), (0.2, 0.2), (0.22, 0.05)], cell=0.5, caps=False)
    k.block(trim, (0, 16.86, 0), (W, 17.14, 0.14), skip='z- y+ x- x+', cell=0.5)
    k.mould(grey, [(0, 17.12), (W, 17.12)], [(0, 0.12), (0.04, 0.2), (0.08, 0.36), (0.14, 0.42), (0.24, 0.44), (0.28, 0.5), (0.36, 0.52), (0.4, 0.48), (0.42, -0.3)], cell=0.45)
    for a, b in piers[1:3]:
        for s in (-1, 1):
            x = (a + b) / 2 + s * 0.2
            k.mould(trim, [(x - 0.1, 16.62), (x + 0.1, 16.62)], [(0, 0.05), (0, 0.16), (0.12, 0.19), (0.28, 0.22), (0.4, 0.34), (0.52, 0.38), (0.52, 0.1)], cell=1)
    for s in (-1, 1):  # a block with a roundel under each end of the crown
        x0, x1 = sorted((mid + s * mid, mid + s * (mid - 0.66)))
        k.block(grey, (x0, 16.66, 0), (x1, 17.5, 0.5), skip='z-', cell=0.5)
        k.ball(grey, ((x0 + x1) / 2, 17.08, 0.5), (0.2, 0.22, 0.07), 10, 5)

    # --- the crown: parapet, end posts, a segment of a pediment and, over it, an attic with scrolls
    k.block(grey, (0.6, 17.5, -0.35), (W - 0.6, 18.36, 0.05), skip='y-', cell=0.5)
    k.block(grey, (0.55, 18.34, -0.4), (W - 0.55, 18.46, 0.12), skip='', cell=0.6)
    for s in (-1, 1):
        x0, x1 = sorted((mid + s * mid, mid + s * (mid - 0.6)))
        x = (x0 + x1) / 2
        k.block(grey, (x0, 17.5, -0.45), (x1, 18.74, 0.2), skip='y-', cell=0.45)
        k.ball(grey, (x, 18.78, -0.12), (0.33, 0.24, 0.36), 12, 7)
        k.ball(trim, (x, 18.2, 0.2), (0.13, 0.13, 0.05), 10, 5)
        # the ramp that climbs from the parapet to the attic, ending in a scroll
        ramp = points([(2.66, 18.44), (2.36, 18.5), (2.14, 18.62), (1.98, 18.82), (1.92, 19.02)]) * [s, 1] + [mid, 0]
        k.mould(grey, ramp[::-1] if s > 0 else ramp, [(-0.14, -0.1), (-0.14, 0.12), (0.0, 0.16), (0.03, 0.12), (0.03, -0.25)], cell=0.6)
        a = np.linspace(0, 2 * math.pi, 13)[:-1]
        k.tube(grey, np.column_stack([mid + s * 1.66 + 0.17 * np.cos(a), 18.98 + 0.17 * np.sin(a), np.full(12, 0.14)]), 0.05, 5, closed=True)
        k.ball(grey, (mid + s * 1.66, 18.98, 0.14), (0.07, 0.07, 0.06), 8, 4)
    side = points([(2.16, 18.4), (2.02, 18.6), (1.9, 18.8), (1.84, 19.05), (1.82, 19.3)])
    shape = np.vstack([side, side[::-1] * [-1, 1]]) + [mid, 0]
    k.raised(grey, shape, -0.3, 0.08, cell=0.4)
    low = opening(mid, 17.5, 17.52, 1.62, 0.58, 18)
    k.wall('wall', low, z=0.2, cell=0.4)
    k.mould(trim, low[1:-1], [(0, 0.18), (0, 0.4), (0.05, 0.43), (0.13, 0.45), (0.15, 0.5), (0.26, 0.55), (0.32, 0.53), (0.34, 0.0)], cell=0.5)
    # cartouche over the arch
    shield = points([(0, -0.34), (0.16, -0.25), (0.27, -0.08), (0.3, 0.14), (0.24, 0.3), (0, 0.27)])
    shield = np.vstack([shield, shield[-2:0:-1] * [-1, 1]]) + [mid, 18.76]
    k.raised(trim, shield, 0.05, 0.27, cell=0.4)
    k.ball(trim, (mid, 18.77, 0.27), (0.18, 0.23, 0.07), 12, 5)
    for s in (-1, 1):  # two curls at each side, large above and small below, with leaves between them
        for x, y, r0, turn in ((0.42, 18.98, 0.19, 1), (0.46, 18.55, 0.13, -1)):
            a = np.linspace(-0.35, 1.45, 15) * math.pi
            r = r0 * np.linspace(1, 0.3, 15)
            k.tube(trim, np.column_stack([mid + s * (x - r * np.cos(a) * 0.95), y + turn * r * np.sin(a), np.full(15, 0.2)]), np.linspace(0.065, 0.035, 15), 6)
        for q, long in ((25, 0.4), (-12, 0.44), (-48, 0.36)):
            petal(k, trim, (mid + s * 0.3, 18.72, 0.13), math.radians(q if s > 0 else 180 - q), 0.05, long, 0.075)
        petal(k, trim, (mid, 18.42, 0.42), math.radians(270 - s * 48), 0.02, 0.36, 0.07)
        petal(k, trim, (mid, 19.0, 0.2), math.radians(90 - s * 34), 0.02, 0.32, 0.065)
    petal(k, trim, (mid, 18.46, 0.42), math.radians(270), 0.02, 0.4, 0.08)
    petal(k, trim, (mid, 19.0, 0.22), math.radians(90), 0.02, 0.34, 0.07)
    k.mould(grey, [(mid - 1.8, 19.26), (mid + 1.8, 19.26)], [(0, -0.3), (0, 0.12), (0.05, 0.2), (0.1, 0.32), (0.18, 0.36), (0.22, 0.42), (0.3, 0.44), (0.33, 0.4), (0.33, -0.35)], cell=0.5)
    k.block(grey, (mid - 1.6, 19.58, -0.3), (mid + 1.6, 19.82, 0.12), skip='y-', cell=0.5)
    k.raised(grey, points([(-0.5, 19.8), (0.5, 19.8), (0.42, 19.98), (0.2, 20.16), (0.0, 20.28), (-0.2, 20.16), (-0.42, 19.98)]) + [mid, 0], -0.2, 0.1, cell=0.6)
    for q in (-64, -32, 0, 32, 64):
        petal(k, grey, (mid, 19.84, 0.12), math.radians(90 + q), 0.02, 0.4 - 0.0008 * abs(q), 0.07)

    # --- body; the roof stays below the crown and nobody sees it
    k.block('wall_side', (0, 0, -14), (W, 17.4, -0.02), skip='y- y+ z+', cell=2.5)
    k.block('mortar', (0, 17.0, -14), (W, 17.1, -0.02), skip='y- z+ x- x+', cell=3)
    return k


def casa2():
    """The worn one: bare stained plaster, sash windows, a long iron balcony, a wide workshop door and a tall roof behind."""
    k = Kit()
    W = 7.7
    sash, grey = 'shutter', 'trim2'
    bays = [1.4, 3.88, 6.38]
    holes, half, rise = [], 0.59, 0.17
    sides = lambda c, a, b: [sorted((c + s * a, c + s * b)) for s in (-1, 1)]

    # --- top floor: sash windows of small panes, set almost flush in the plaster
    for c in bays:
        op, top = opening(c, 9.86, 11.66, half, rise, 10), over(c, 11.66, half, rise)
        holes.append(op)
        k.reveal('wall', op[[*range(len(op)), 0]], 0, -0.16)
        z, lid = -0.1, lambda x: top(x) - 0.07
        fill(k, sash, op, [(under(lid, c - 0.52, c + 0.52, 9.94, 8), 'glass')], z=z)
        for x in (-0.26, 0, 0.26):
            k.block(sash, (c + x - 0.014, 9.94, z - 0.04), (c + x + 0.014, lid(c + x), z - 0.01), skip='z- y- y+', cell=2)
        for y, h in ((10.36, 0.014), (10.8, 0.035), (11.14, 0.014), (11.48, 0.014)):
            k.block(sash, (c - 0.52, y - h, z - 0.04), (c + 0.52, y + h, z - (0.011 if h < 0.03 else -0.015)), skip='z- x- x+', cell=2)

    # --- first floor: French windows deep in the wall, and the balcony
    for c in bays:
        op, top = opening(c, 4.55, 7.13, half, rise, 10), over(c, 7.13, half, rise)
        holes.append(op)
        z = -0.3
        k.reveal('wall', op, 0, z - 0.05)
        fan = [(under(lambda x: top(x) - 0.08, x0, x1, 6.72), 'glass') for x0, x1 in sides(c, 0.05, 0.5)]
        leaf = [(rect(x0, 5.42, x1, 6.5), 'glass') for x0, x1 in sides(c, 0.08, 0.5)]
        fill(k, sash, op, fan + leaf, [rect(x0, 4.7, x1, 5.28) for x0, x1 in sides(c, 0.08, 0.5)], z)
        for p, _ in leaf:
            glazing(k, sash, p, 1, 3, z)
        k.block(sash, (c - half, 6.56, z), (c + half, 6.67, z + 0.05), cell=0.7)
        k.block(sash, (c - 0.03, 4.55, z), (c + 0.03, 6.56, z + 0.025), cell=0.9)
    k.mould(grey, [(0.06, 4.3), (W - 0.06, 4.3)], [(0, 0), (0, 0.58), (0.03, 0.62), (0.2, 0.62), (0.25, 0.58), (0.25, 0)], cell=0.5)
    k.mould(grey, [(0.2, 4.02), (W - 0.2, 4.02)], [(0, 0), (0, 0.08), (0.08, 0.14), (0.18, 0.34), (0.24, 0.44), (0.29, 0.46), (0.29, 0)], cell=0.6)
    railing(k, 'iron', 0.12, W - 0.12, 4.55, 5.5, 0.55, gap=0.125, bar=0.0095)

    # --- ground floor: the workshop stands open, its shutter rolled up; at the right a narrow door
    wide = rect(0.5, 0, 4.78, 3.0)[[0, 3, 2, 1]]
    holes.append(wide)
    k.reveal('wall', wide, 0, -0.4)
    k.block(grey, (0.5, 2.72, -0.42), (4.78, 3.0, -0.16), skip='z- y+ x- x+', cell=0.6)
    hollow(k, 'hall', (0.3, 0.02, -7.5), (4.98, 3.3, -0.4), cell=0.8)
    k.wall('dark', rect(0.9, 0.02, 2.3, 2.3), z=-7.48, cell=0.9)
    c, z = 6.28, -0.26
    op, top = opening(c, 0, 2.36, 0.57, 0.14, 8), over(c, 2.36, 0.57, 0.14)
    holes.append(op)
    k.reveal('wall', op, 0, z - 0.05)
    fan = [(under(lambda x: top(x) - 0.07, x0, x1, 2.12), 'glass') for x0, x1 in sides(c, 0.05, 0.49)]
    fill(k, sash, op, fan, [rect(x0, a, x1, b) for x0, x1 in sides(c, 0.08, 0.49) for a, b in ((0.2, 0.9), (1.05, 1.92))], z)
    k.block(sash, (c - 0.57, 1.98, z), (c + 0.57, 2.08, z + 0.05), cell=0.7)
    k.block(sash, (c - 0.03, 0.05, z), (c + 0.03, 1.98, z + 0.025), cell=0.9)
    k.block('stone', (c - 0.65, -0.2, -0.3), (c + 0.65, 0.06, 0.06), skip='z- x- x+ y-', cell=0.4)

    # --- the plaster, with a greyer band at the foot, and a plain strip down the left edge
    backing(k, W, 14.1, holes)
    k.wall('wall', rect(0, 0, W, 14.14), holes, cell=0.36, lines=[[(0.2, 4.02), (W - 0.2, 4.02)], [(0.0, 1.6), (0.5, 1.6)], [(4.78, 1.6), (5.7, 1.6)], [(6.86, 1.6), (W, 1.6)]])
    for a, b in ((0.0, 0.48), (4.8, 5.69), (6.87, W)):
        k.wall('wall2', rect(a, 0, b, 1.6), z=0.015, cell=0.4)
    k.block('trim', (0, 4.6, 0), (0.33, 14.14, 0.03), skip='z- y- y+ x-', cell=0.5)
    k.block(grey, (0, 14.12, -0.35), (W, 14.26, 0.07), skip='x- x+', cell=0.6)

    # --- a deep house: the ridge is twelve metres back
    ridged(k, 0, W, (14.2, -0.4), (18.95, -12.0), (14.2, -23.6), 13.9)
    k.block('wall_side', (0, 0, -23.9), (W, 14.0, -0.1), skip='y- y+ z+', cell=3)
    return k


def casa1():
    """The modern one on the corner: a white grid of deep windows and slats, two shops, a peach storey under a broad cornice."""
    k = Kit()
    W = 8.2
    trim, sash = 'trim', 'shutter'
    columns = [(0.55, 1.91), (2.43, 3.87), (4.39, 5.83), (6.35, 7.71)]
    slats, windows, panels = ((7.98, 8.45), (5.22, 5.7), (2.48, 2.94)), ((6.48, 7.8), (3.7, 5.02)), ((5.9, 6.32), (3.1, 3.52))
    holes, face = [], 0.04

    for x0, x1 in columns:
        for y0, y1 in slats:
            p = rect(x0, y0, x1, y1)
            holes.append(p)
            k.reveal(trim, p[::-1], face, -0.16, closed=True, cell=0.7)
            louvre(k, 'wall2', x0, y0, x1, y1, -0.08, pitch=0.079)
        for y0, y1 in panels:
            p = rect(x0, y0, x1, y1)
            holes.append(p)
            k.reveal(trim, p[::-1], face, 0, closed=True, cell=0.7)
            k.wall('wall', p, z=0.0, cell=0.5)
        for y0, y1 in windows:  # set back the depth of an arm
            p = rect(x0, y0, x1, y1)
            holes.append(p)
            k.reveal(trim, p[::-1], face, -0.52, closed=True, cell=0.7)
            glass = [(rect(a, y0 + 0.05, b, y1 - 0.05), 'glass') for a, b in ((x0 + 0.05, (x0 + x1) / 2 - 0.03), ((x0 + x1) / 2 + 0.03, x1 - 0.05))]
            fill(k, sash, p, glass, z=-0.48)
            for q, _ in glass:
                glazing(k, sash, q, 1, 5, -0.48, half=0.022)

    # --- two shops with their steel shutters down
    for x0, x1 in ((0.47, 3.74), (4.28, 7.69)):
        p = rect(x0, 0, x1, 1.94)[[0, 3, 2, 1]]
        holes.append(p)
        k.reveal(trim, p, face, -0.26)
        louvre(k, 'post', x0, 0.06, x1, 1.94, -0.18, pitch=0.105)
        k.block('post', (x0, 0, -0.2), (x1, 0.07, -0.15), skip='z- x- x+ y-', cell=0.8)
    k.wall(trim, rect(0, 0, W, 9.02), holes, z=face, cell=0.4)

    # --- the peach storey
    high = []
    for c in (2.2, 6.15):
        p, out = rect(c - 0.44, 9.68, c + 0.44, 10.78), rect(c - 0.62, 9.5, c + 0.62, 10.96)
        high.append(p)
        k.wall(trim, out, [p], z=0.05, cell=0.4)
        k.reveal(trim, out, 0.05, 0, closed=True)
        k.reveal(trim, p[::-1], 0.05, -0.16, closed=True, cell=0.6)
        glass = [(rect(a, 9.72, b, 10.74), 'glass') for a, b in ((c - 0.4, c - 0.025), (c + 0.025, c + 0.4))]
        fill(k, sash, p, glass, z=-0.1)
        for q, _ in glass:
            glazing(k, sash, q, 1, 4, -0.1, half=0.022)
    k.wall('wall', rect(0.5, 9.0, 7.66, 11.64), high, cell=0.32)
    for x0, x1 in ((0, 0.55), (7.62, W)):
        k.block(trim, (x0, 9.0, 0), (x1, 11.64, 0.05), skip='z- y- y+', cell=0.4)

    # --- the cornice, three plain steps that turn the corner, and the flat roof
    for y0, y1, out in ((11.6, 11.8, 0.14), (11.8, 12.02, 0.32), (12.02, 12.3, 0.54)):
        k.block(trim, (-out, y0, -14), (W, y1, out), skip='z- x+' + ('' if y1 > 12.2 else ' y+'), cell=0.7)
    ridged(k, 4.95, W, (12.42, -1.0), (14.45, -5.4), (12.35, -9.8), 12.2)
    k.block('wall_side', (0, 0, -14), (W, 11.7, -0.1), skip='y- y+ z+', cell=2.5)
    k.block(trim, (-0.0, 0, -0.55), (0.02, 11.64, 0.03), skip='z- y- y+ x+', cell=0.5)
    return k


COLOURS = {
    'casa5': {'wall': '#CCC7BA', 'trim': '#E2DBCC', 'wall_side': '#b9a988', 'wood': '#56423F', 'glass': '#15181b', 'balustrade': '#5E443C', 'scroll': '#CDB79A', 'salmon': '#D2B3A2', 'stone': '#8d857a',
              'cement': '#8E877D', 'tile': '#9A5F45', 'mortar': '#A79E92', 'crest': '#B9A68C', 'crest_blue': '#3D5478', 'crest_red': '#8C5A48', 'crest_green': '#6F7D4E'},
    'casa6': {'wall': '#8F3A45', 'trim': '#E9E1D3', 'wall_side': '#8a7f74', 'shutter': '#E5E0C8', 'curtain': '#CFC8AE', 'curtain_pale': '#D5D8D6', 'glass': '#15181b', 'iron': '#76746e',
              'rail': '#C9C4B8', 'hall': '#B9AF98', 'dark': '#171412', 'stone': '#8d857a', 'tile': '#AB7254', 'mortar': '#B8B0A4'},
    'casa7': {'wall': '#7B9ABA', 'trim': '#E6E1D6', 'wall_side': '#9b9184', 'shutter': '#E4E0D4', 'curtain_pale': '#C9CCC8', 'glass': '#15181b', 'iron': '#C4C5C0', 'rail': '#D2D1CA',
              'hall': '#9C9385', 'dark': '#171412', 'stone': '#8d857a', 'mortar': '#8f877b', 'crest': '#D6C3B2'},
    'casa8': {'azulejo': '#B5B9C4', 'trim': '#E3E1DB', 'wall_side': '#9b9184', 'shutter': '#E4E3DC', 'curtain_pale': '#C6CEC9', 'glass': '#15181b', 'iron': '#C2C6C8', 'rail': '#A9AFB2',
              'dark': '#171412', 'stone': '#8d857a', 'mortar': '#8f877b', 'crest': '#CDBBA8'},
    'casa9': {'wall': '#C1A9AC', 'salmon': '#D2C5C0', 'trim': '#E4DDCD', 'trim2': '#C9C6BB', 'losango': '#C6C3C4', 'wall_side': '#9b9184', 'shutter': '#E4DFC8', 'curtain': '#D6CFAE', 'glass': '#15181b',
              'iron': '#7F8387', 'rail': '#8E9194', 'hall': '#9C9385', 'dark': '#171412', 'stone': '#8d857a', 'mortar': '#8f877b', 'tile': '#AB7254'},
    'casa10': {'wall': '#D2BE6A', 'trim': '#E8E5DC', 'trim2': '#C3C3BC', 'wall_side': '#B98F54', 'shutter': '#E6DCC4', 'curtain': '#DDD0AE', 'glass': '#15181b', 'iron': '#A4A7A9', 'rail': '#ABAEAF',
               'stone': '#8d857a', 'mortar': '#8f877b', 'tile': '#AB7254'},
    'casa11': {'wall': '#C3D8B8', 'trim': '#E6E6DE', 'trim2': '#BDBFB8', 'wall_side': '#C9C6BA', 'shutter': '#E4D6B8', 'curtain': '#DCCBA2', 'glass': '#15181b', 'iron': '#6F7376', 'rail': '#7C8083',
               'hall': '#9C9385', 'dark': '#171412', 'stone': '#8d857a', 'tile': '#AB7254'},
    'casa12': {'wall': '#A6BCC2', 'wall2': '#A39F9F', 'trim': '#C6D0CF', 'trim2': '#B4B2A8', 'trim3': '#8DAAB5', 'trim4': '#9DAEBD', 'wall_side': '#A19C99', 'iron': '#2B4149', 'glass': '#1a2a36',
               'glass2': '#2C4557', 'curtain_pale': '#C9CCC8', 'dark': '#171412', 'stone': '#8d857a', 'mortar': '#8f877b'},
    'casa4': {'wall': '#C0D9E0', 'trim': '#CEE0E4', 'trim2': '#EDEEEB', 'wall_side': '#C9B67C', 'shutter': '#2A3543', 'glass': '#15181b', 'iron': '#39434F', 'rail': '#414B57', 'hall': '#8d857a',
              'dark': '#171412', 'stone': '#8d857a', 'mortar': '#8f877b', 'tile': '#AB7254'},
    'casa3': {'wall': '#C0C4B9', 'trim': '#CCCEC4', 'cement': '#8F8E87', 'wall_side': '#8f8a80', 'shutter': '#C6C4B4', 'glass': '#15181b', 'iron': '#55565A', 'rail': '#5F6064', 'dark': '#171412',
              'stone': '#8d857a', 'mortar': '#8f877b'},
    'casa2': {'wall': '#B3ABA2', 'wall2': '#9DA0A1', 'trim': '#B4B2AE', 'trim2': '#7E7973', 'wall_side': '#9b9184', 'shutter': '#6B5A50', 'glass': '#15181b', 'iron': '#4A3F3C', 'rail': '#50443F',
              'hall': '#85827B', 'dark': '#171412', 'stone': '#8d857a', 'tile': '#AB7254'},
    'casa1': {'wall': '#D3A798', 'wall2': '#A3A6A2', 'trim': '#DDDFDA', 'wall_side': '#D3A798', 'shutter': '#E6E7E3', 'glass': '#15181b', 'post': '#8B8D90', 'tile': '#AB7254'},
}
# builder, place on the street, width, and the height its relief and wear are drawn to (the same as in ../materials.js)
HOUSES = {'casa5': (casa5, -20.3, 20.3, 14.5), 'casa6': (casa6, 0.0, 17.5, 14.5), 'casa7': (casa7, 17.5, 9.2, 14.5), 'casa8': (casa8, 26.7, 7.6, 14.5), 'casa9': (casa9, 34.3, 9.7, 14.5),
          'casa10': (casa10, 44.0, 8.1, 15.5), 'casa11': (casa11, 52.1, 7.7, 15.5), 'casa12': (casa12, 59.8, 25.3, 18.5),
          'casa4': (casa4, -33.4, 13.1, 15.5), 'casa3': (casa3, -41.6, 8.2, 20.5), 'casa2': (casa2, -49.3, 7.7, 14.5), 'casa1': (casa1, -57.5, 8.2, 14.5)}


def main(argv):
    names = [a for a in argv if a in HOUSES] or list(HOUSES)
    folder = argv[argv.index('--view') + 1] if '--view' in argv else None
    from light import WORK, fresh, front, finish, relief
    for name in names:
        build, x, width, top = HOUSES[name]
        fresh()
        k = Kit()
        k.join(build(), (x, 0, 0))
        lo, hi, verts, tris = k.size()
        print(f'{name}: {np.round(lo, 2)} to {np.round(hi, 2)}, {verts} vertices, {tris} triangles')
        for mat, (v, f, _) in sorted(k.parts.items()):
            print(f'   {mat:12} {sum(map(len, v)):6} vertices')
        ob = k.to_object(name, COLOURS[name])
        if folder:
            front(name, folder, lo, hi)
        if '--relief' in argv:
            # some 110 pixels a metre, so that every wear map has the same grain; the two wide ones were drawn to 2048
            relief(name, x, x + width, top, 2048 if width > 17 else round(width * 111 / 16) * 16)
        if '--draft' not in argv:
            samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 1024
            finish(ob, MODELS / f'{name}.glb', samples, WORK / 'sky.exr', skip=(name,))


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
