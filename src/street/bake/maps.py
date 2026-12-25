"""Draws the street's surfaces: limewashed stucco, painted wood, clay tiles, concrete, asphalt, trodden earth, the
river wall, and what the weather has done to each façade.

    python src/street/bake/maps.py [stucco|wood|tile|azulejo|losango|concrete|asphalt|earth|bank|sky|ripples|leaves|low|row|casa5|casa6|casa7 ...]

Each surface is a pair in src/street/maps, as in the office (src/scene/render/bake/surfaces.py): <name>.webp holds the
colour (for stucco and wood a grey around 0.8 that tints the paint) and <name>_relief.jpg slope and roughness.
<house>_wear.webp covers one façade: runs of black mould in red, lost paint in green, uneven tone in blue.
"""
import importlib.util
import math
import sys
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, distance_transform_edt
from PIL import Image

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('office_surfaces', HERE.parents[1] / 'scene/render/bake/surfaces.py')
office = importlib.util.module_from_spec(spec)
spec.loader.exec_module(office)
office.OUT = OUT = HERE.parent / 'maps'
field, smooth, mix, rgb, blur, save = office.field, office.smooth, office.mix, office.rgb, office.blur, office.save
WORK = HERE.parents[2] / 'blender' / 'aurora'
grey = lambda a: np.repeat(a[..., None], 3, -1)


def scatter(n, count, r0, r1, seed, squash=0.7):
    """Tiling field of rounded pebbles: height (0..1) and an id per pebble."""
    r = np.random.default_rng(seed)
    height, ident = np.zeros((n, n)), np.zeros((n, n))
    for i in range(count):
        cx, cy, a, turn = r.uniform(0, n), r.uniform(0, n), r0 + (r1 - r0) * r.power(0.45) ** 2, r.uniform(0, np.pi)
        b = a * r.uniform(squash, 1)
        k = int(a) + 2
        y, x = np.mgrid[-k:k + 1, -k:k + 1]
        x, y = x - (cx % 1), y - (cy % 1)
        u, v = x * np.cos(turn) + y * np.sin(turn), -x * np.sin(turn) + y * np.cos(turn)
        h = np.sqrt(np.clip(1 - (u / a) ** 2 - (v / b) ** 2, 0, 1)) * a / r1
        iy, ix = (int(cy) + np.arange(-k, k + 1)) % n, (int(cx) + np.arange(-k, k + 1)) % n
        at = np.ix_(iy, ix)
        on = h > height[at]
        height[at] = np.where(on, h, height[at])
        ident[at] = np.where(on, r.uniform(0.05, 1), ident[at])
    return height, ident


def strokes(n, count, length, width, seed, bend=0.5, lean=None):
    """Tiling scatter of thin curved blades: coverage and an id per blade."""
    r = np.random.default_rng(seed)
    cover, ident = np.zeros((n, n)), np.zeros((n, n))
    for _ in range(count):
        L, a = length * r.uniform(0.4, 1.2), r.uniform(0, 2 * np.pi) if lean is None else r.normal(lean, 0.5)
        t = np.linspace(0, 1, int(L * 1.6))
        turn = a + bend * r.normal() * t
        x, y = r.uniform(0, n) + np.cumsum(np.cos(turn)) * L / len(t), r.uniform(0, n) + np.cumsum(np.sin(turn)) * L / len(t)
        w = width * r.uniform(0.6, 1.3) * (1 - t * 0.7)
        who = r.uniform(0.05, 1)
        for k in range(-int(width) - 1, int(width) + 2):
            px, py = x - np.sin(turn) * k, y + np.cos(turn) * k
            c = np.clip(w - abs(k) + 0.5, 0, 1)
            ix, iy = np.round(px).astype(int) % n, np.round(py).astype(int) % n
            on = c > cover[iy, ix]
            cover[iy, ix] = np.where(on, c, cover[iy, ix])
            ident[iy, ix] = np.where(on & (c > 0.2), who, ident[iy, ix])
    return cover, ident


def stucco():
    n, metre = 1024, 1024 / 2.4
    big, mid, fine, grain = field(n, n, 500, 1.8), field(n, n, 90, 1.6), field(n, n, 14, 1.0), field(n, n, 3, 0.2)
    trowel = field(n, n, 120, 1.7, stretch=4)  # sweeps of the float
    pits = smooth(2.0, 2.9, field(n, n, 9, 1.0, seed=5))
    brush = field(n, n, 60, 1.2, stretch=0.12, seed=8)  # limewash dragged up and down
    vein = np.abs(field(n, n, 700, 1.9, seed=12))
    crack = (1 - smooth(0.0, 0.012, vein)) * smooth(0.4, 1.3, field(n, n, 420, 2.0, seed=13))
    tone = 0.8 * (1 + 0.03 * big + 0.028 * mid + 0.02 * fine + 0.022 * brush + 0.02 * grain)
    tone = tone * (1 - 0.2 * pits) * (1 - 0.45 * crack)
    height = 0.0024 * big + 0.0011 * trowel + 0.0007 * mid + 0.00022 * fine + 0.00009 * grain - 0.0012 * pits - 0.0009 * crack
    rough = 0.86 + 0.03 * mid + 0.03 * fine - 0.02 * brush
    return save('stucco', grey(tone), blur(height, 0.7), rough, metre, (76, 70))


def wood():
    n, metre = 512, 512 / 0.8
    long = field(n, n, 260, 1.5, stretch=0.06)
    fibre = field(n, n, 24, 0.9, stretch=0.04, seed=3)
    knots = field(n, n, 200, 2.0)
    split = smooth(1.7, 2.3, field(n, n, 90, 1.2, stretch=0.03, seed=4))
    chip = smooth(1.5, 1.9, field(n, n, 60, 1.5, stretch=0.35, seed=6) + 0.4 * knots)
    tone = 0.8 * (1 + 0.05 * long + 0.05 * fibre + 0.03 * knots) * (1 - 0.35 * split) * (1 + 0.16 * chip)
    height = 0.0003 * long + 0.00016 * fibre - 0.0008 * split - 0.00035 * chip
    rough = 0.52 + 0.05 * knots + 0.05 * fibre + 0.25 * chip + 0.2 * split
    return save('wood', grey(tone), blur(height, 0.6), rough, metre, (80, 82))


def tile():
    # Rows of clay tiles 38 cm apart, the lower edge of each lying on the next; the wave itself is in the model.
    n, metre = 1024, 1024 / 2.28
    y, x = np.mgrid[0:n, 0:n] + 0.5
    cols, rows = 11, 6
    r = np.random.default_rng(3)
    col = np.floor(x / n * cols).astype(int) % cols
    lag = r.uniform(-0.09, 0.09, cols)[col]
    v = (1 - y / n) * rows + lag
    row = np.floor(v).astype(int) % rows
    f = v % 1
    one = r.uniform(0, 1, (rows, cols, 3))[row, col]
    base = mix(np.broadcast_to(rgb('#AB7254'), (n, n, 3)), rgb('#8B593C'), smooth(0.3, 1, one[..., 0]))
    base = mix(base, rgb('#C08A68'), smooth(0.6, 1, one[..., 1]) * 0.6)
    mid, fine = field(n, n, 70, 1.6), field(n, n, 6, 0.8)
    base = base * (1 + 0.07 * mid + 0.05 * fine)[..., None]
    moss = smooth(0.2, 1.6, field(n, n, 160, 1.7) + 0.9 * np.exp(-f / 0.12))
    base = mix(base, rgb('#4d4439'), 0.6 * moss)
    lip = np.exp(-f / 0.035)
    base = base * (1 - 0.6 * np.exp(-(1 - f) / 0.03))[..., None]
    height = 0.012 * (1 - f) + 0.0006 * mid + 0.0002 * fine
    return save('tile', base, blur(height, 1.0), 0.82 + 0.05 * mid + 0.08 * lip, metre, (76, 70))


def azulejo():
    # Eight by eight glazed tiles of 13.4 cm: at every crossing four quarters meet in a blue rosette, a small star between.
    n, count, metre = 512, 8, 512 / 1.072
    y, x = np.mgrid[0:n, 0:n] + 0.5
    s = n / count
    r = np.random.default_rng(6)
    who = r.uniform(0, 1, (count, count, 4))[(y // s).astype(int), (x // s).astype(int)]
    u, v = x / s % 1, y / s % 1
    cu, cv = np.minimum(u, 1 - u), np.minimum(v, 1 - v)  # from the nearest crossing
    d, a = np.hypot(cu, cv), np.arctan2(cv, cu)
    rosette = (1 - smooth(0.0, 0.05, d - (0.2 + 0.09 * np.cos(4 * a)))) * smooth(0.02, 0.05, np.abs(d - 0.11))
    ring = 1 - smooth(0.012, 0.035, np.abs(d - 0.36))
    e = np.hypot(u - 0.5, v - 0.5)
    star = 1 - smooth(0.0, 0.05, e - (0.07 + 0.05 * np.cos(4 * np.arctan2(v - 0.5, u - 0.5))))
    mid, fine = field(n, n, 60, 1.5), field(n, n, 5, 0.8)
    base = mix(np.broadcast_to(rgb('#D3D6DB'), (n, n, 3)), rgb('#C6C9CF'), who[..., 0])
    base = mix(base, rgb('#6F7FA6'), np.clip(0.85 * rosette + 0.3 * ring + 0.5 * star, 0, 1) * (0.75 + 0.25 * who[..., 1]))
    joint = 1 - smooth(0.006, 0.022, np.minimum(cu, cv))
    base = mix(base, rgb('#8f8d88'), 0.8 * joint)
    base = base * (1 + 0.02 * mid + 0.02 * fine)[..., None]
    # no two were laid quite flat
    height = 0.0011 * ((who[..., 2] - 0.5) * (u - 0.5) + (who[..., 3] - 0.5) * (v - 0.5)) + 0.00012 * mid - 0.0009 * joint
    print('azulejo: mean colour', (np.array(base.reshape(-1, 3).mean(0))).round(3))
    return save('azulejo', base, blur(height, 0.5), 0.24 + 0.55 * joint + 0.03 * mid, metre, (78, 72))


def losango():
    # The same tile laid cornerwise: a pale diamond inside a mauve border, the pattern repeating every 19 cm.
    n, period, metre = 256, 4, 256 / 0.758
    y, x = np.mgrid[0:n, 0:n] + 0.5
    u, v = (x + y) / n * period, (x - y) / n * period + period
    r = np.random.default_rng(9)
    who = r.uniform(0, 1, (2 * period, 2 * period, 2))[u.astype(int) % period, v.astype(int) % period]
    e = np.minimum(np.minimum(u % 1, 1 - u % 1), np.minimum(v % 1, 1 - v % 1))
    border = smooth(0.02, 0.045, e) * (1 - smooth(0.15, 0.19, e))
    dot = 1 - smooth(0.05, 0.09, np.hypot(u % 1 - 0.5, v % 1 - 0.5))
    mid, fine = field(n, n, 50, 1.5), field(n, n, 5, 0.8)
    base = mix(np.broadcast_to(rgb('#DCDAD6'), (n, n, 3)), rgb('#CFCDC9'), who[..., 0])
    base = mix(base, rgb('#8E8798'), np.clip(0.85 * border + 0.45 * dot, 0, 1) * (0.75 + 0.25 * who[..., 1]))
    joint = 1 - smooth(0.008, 0.024, e)
    base = mix(base, rgb('#8f8d88'), 0.8 * joint) * (1 + 0.03 * mid + 0.02 * fine)[..., None]
    print('losango: mean colour', (np.array(base.reshape(-1, 3).mean(0))).round(3))
    return save('losango', base, blur(0.00012 * mid - 0.0009 * joint, 0.5), 0.26 + 0.5 * joint + 0.03 * mid, metre, (76, 72))


def concrete():
    n, metre = 1024, 1024 / 2.0
    big, mid, fine = field(n, n, 420, 1.8), field(n, n, 60, 1.4), field(n, n, 5, 0.5)
    stones, who = scatter(n, 5200, 3, 11, 5)
    bare = smooth(-0.2, 1.0, field(n, n, 150, 1.6, seed=9))  # where the skin is gone the gravel shows
    pits = smooth(1.7, 2.6, field(n, n, 12, 1.0, seed=4))
    base = np.broadcast_to(rgb('#9A9083'), (n, n, 3)) * (1 + 0.08 * big + 0.05 * mid + 0.04 * fine)[..., None]
    gravel = mix(np.broadcast_to(rgb('#8b8276'), (n, n, 3)), rgb('#b3a793'), who)
    base = mix(base, gravel, 0.55 * bare * (stones > 0.12))
    mould = smooth(0.3, 1.8, field(n, n, 240, 1.7, seed=21) + 0.35 * mid)
    base = mix(base, rgb('#49443A'), 0.5 * mould)
    base = base * (1 - 0.35 * pits)[..., None]
    height = 0.0016 * big + 0.0008 * mid + 0.0002 * fine + 0.0032 * bare * stones - 0.0022 * pits
    return save('concrete', base, blur(height, 0.8), 0.86 + 0.05 * mid + 0.04 * fine, metre, (74, 64))


def asphalt():
    n, metre = 1024, 1024 / 1.8
    big, mid = field(n, n, 500, 1.8), field(n, n, 80, 1.5)
    stones, who = scatter(n, 15000, 3, 8, 11, 0.6)
    base = np.broadcast_to(rgb('#5A5957'), (n, n, 3)) * (1 + 0.09 * big + 0.05 * mid)[..., None]
    stone = mix(np.broadcast_to(rgb('#4c4b4a'), (n, n, 3)), rgb('#8a8378'), who ** 2)
    base = mix(base, stone, 0.75 * smooth(0.25, 0.6, stones))
    dust = smooth(0.0, 1.8, big + 0.5 * mid)
    base = mix(base, rgb('#8d7a64'), 0.22 * dust)
    vein = np.abs(field(n, n, 600, 1.7, seed=31))
    crack = (1 - smooth(0.0, 0.02, vein)) * smooth(0.5, 1.2, field(n, n, 500, 2.0, seed=32))
    base = base * (1 - 0.55 * crack)[..., None]
    height = 0.0012 * mid + 0.0034 * stones - 0.004 * crack
    return save('asphalt', base, blur(height, 0.8), 0.8 + 0.08 * dust - 0.1 * smooth(0.5, 1, stones), metre, (74, 62))


def earth():
    # Dry trodden earth of the river edge: grit, a few pebbles, straw and fallen leaves, grass where nobody steps.
    n, metre = 2048, 2048 / 4.0
    big, mid, fine, grit = field(n, n, 1100, 1.9), field(n, n, 170, 1.6), field(n, n, 24, 1.1), field(n, n, 3, 0.2)
    small, who = scatter(n, 16000, 2, 9, 2)
    large, whose = scatter(n, 420, 8, 24, 6)
    base = mix(np.broadcast_to(rgb('#947C65'), (n, n, 3)), rgb('#7a6450'), smooth(-0.6, 1.6, big))
    base = mix(base, rgb('#ab9478'), 0.6 * smooth(0.2, 1.8, -big + 0.5 * mid))
    base = base * (1 + 0.07 * mid + 0.075 * fine + 0.06 * grit)[..., None]
    pebble = lambda w: mix(mix(np.broadcast_to(rgb('#8a7a69'), (n, n, 3)), rgb('#b8a993'), w), rgb('#6b5d52'), smooth(0.75, 0.9, w))
    base = mix(base, pebble(who), 0.8 * smooth(0.12, 0.3, small))
    base = mix(base, pebble(whose), 0.95 * smooth(0.08, 0.2, large))
    shade = blur(np.maximum(large, small * 0.4), 5) - np.maximum(large, small * 0.4)
    base = base * (1 - 0.7 * np.clip(shade, 0, 0.4))[..., None]
    grass = smooth(0.35, 1.25, field(n, n, 620, 1.7, seed=44) + 0.45 * mid)
    height = 0.012 * big + 0.0035 * mid + 0.0009 * fine + 0.00025 * grit + 0.004 * small + 0.011 * large
    for count, length, width, seed, live in ((15000, 46, 1.6, 71, 0), (22000, 52, 1.9, 72, 1), (17000, 44, 1.7, 73, 2)):
        cover, blade = strokes(n, count, length, width, seed)
        where = cover * (smooth(0.05, 0.5, grass) if live else 0.35 + 0.65 * smooth(0.0, 0.6, grass)) * (blade > (0.0 if live else 0.45))
        dry, green = mix(np.broadcast_to(rgb('#A58E63'), (n, n, 3)), rgb('#c9b384'), blade), mix(np.broadcast_to(rgb('#5f6a35'), (n, n, 3)), rgb('#8d9150'), blade)
        paint = green if live == 2 else dry if live == 0 else mix(green, dry, smooth(0.35, 0.75, blade))
        base = base * (1 - 0.5 * np.clip(blur(where, 3) - where, 0, 1))[..., None]
        base = mix(base, paint * (0.72 + 0.4 * cover[..., None]), np.clip(where, 0, 1))
        height += 0.004 * where
    r = np.random.default_rng(8)
    for _ in range(150):  # dry leaves
        L, turn, tone = r.uniform(16, 34), r.uniform(0, 2 * np.pi), r.uniform(0, 1)
        k = int(L) + 2
        y, x = np.mgrid[-k:k + 1, -k:k + 1]
        u, v = x * np.cos(turn) + y * np.sin(turn), -x * np.sin(turn) + y * np.cos(turn)
        w = 0.34 * L * np.sqrt(np.clip(1 - (u / L) ** 2, 0, 1)) * (1 + 0.35 * u / L)
        a = np.clip(w - np.abs(v) + 0.5, 0, 1) * (np.abs(u) < L)
        at = np.ix_((r.integers(n) + np.arange(-k, k + 1)) % n, (r.integers(n) + np.arange(-k, k + 1)) % n)
        c = rgb('#7d4f2c') * (1 - tone) + rgb('#a98a55') * tone
        rib = 1 - 0.35 * np.exp(-np.abs(v) / 0.9) + 0.12 * np.sin(u * 0.9 + np.abs(v) * 0.8)
        base[at] = mix(base[at] * (1 - 0.3 * blur(a, 3))[..., None], c * rib[..., None], a)
        height[at] += a * (0.004 + 0.004 * (v / max(L, 1)) ** 2)
    half = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4  # drawn fine, kept light
    rough = 0.93 + 0.03 * fine - 0.05 * smooth(0.1, 0.3, large)
    return save('earth', half(base), half(blur(height, 0.8)), half(rough), metre / 2, (66, 58))


def bank():
    # The river wall, 8 m by 2: two courses of old render, black above, green where the tide reaches.
    h, w, metre = 512, 2048, 256
    y = np.linspace(0, 2, h)[::-1, None] * np.ones((1, w))  # metres above the foot, the water at about 0.5
    big, mid, fine, grain = (field(h, w, p, s, seed=q) for p, s, q in ((420, 1.8, 1), (70, 1.5, 2), (12, 1.0, 3), (3, 0.2, 4)))
    base = mix(np.broadcast_to(rgb('#8f8069'), (h, w, 3)), rgb('#7D7062'), smooth(-1, 1, big))
    base = mix(base, rgb('#b39c74'), 0.6 * smooth(0.3, 1.6, field(h, w, 200, 1.6, seed=7)))
    fallen = smooth(0.75, 1.0, field(h, w, 240, 1.7, seed=9))
    stones = np.abs(field(h, w, 90, 1.6, seed=10))
    base = mix(base, rgb('#6e5f50') * 1.0, 0.75 * fallen)
    base = base * (1 - 0.35 * fallen * (1 - smooth(0.0, 0.25, stones)))[..., None]
    runs = field(h, w, 60, 1.3, stretch=0.10, seed=11)  # rain and drains
    dark = smooth(0.0, 1.8, runs + 0.4 * big) * (0.45 + 0.55 * smooth(0.9, 2.0, y))
    base = mix(base, rgb('#3b352c'), 0.72 * dark)
    tide = 1 - smooth(0.62, 0.95, y + 0.07 * mid + 0.05 * big)
    base = mix(base, rgb('#49443A'), 0.75 * tide)
    base = mix(base, rgb('#4c5230'), 0.55 * tide * smooth(-0.2, 1.2, field(h, w, 60, 1.5, seed=13)))
    base = base * (1 + 0.05 * mid + 0.05 * fine + 0.05 * grain)[..., None]
    height = 0.004 * big + 0.0022 * mid + 0.0008 * fine + 0.0002 * grain - 0.016 * fallen + 0.006 * fallen * stones
    return save('bank', base, blur(height, 0.8), 0.9 - 0.45 * tide + 0.03 * mid, metre, (72, 62))


def wear(name, age):
    """Follows the rain down one façade. `age` 0..1: how long since the last coat of paint."""
    data = np.load(WORK / f'{name}_relief.npz')
    d, (x0, _, x1, top) = data['depth'].astype(float), data['rect']
    h, w = d.shape
    m = w / (x1 - x0)  # pixels per metre
    d = np.clip(d, -1.5, 1.2)
    wall = d > -1.2
    up = lambda k: np.vstack([np.repeat(d[:1], k, 0), d[:-k]])  # what is k pixels higher
    ledge = smooth(0.03, 0.22, up(3) - d) * wall  # just under something that sticks out
    lip = smooth(0.03, 0.2, d - up(3)) * wall  # the top edge of something that sticks out
    seed = sum(map(ord, name))
    r = np.random.default_rng(seed)
    line = lambda s, k: (lambda a: (a - a.mean()) / a.std())(gaussian_filter1d(r.normal(size=w + 400), s)[200:-200] if k else r.normal(size=w))
    streak = 0.55 * line(1.2, 1) + 0.6 * line(5, 1) + 0.8 * line(38, 1)
    patchy = field(h, w, 700, 1.9, seed=seed + 1)
    force = smooth(0.1, 2.3, streak[None] + 0.55 * patchy)
    reach = np.clip(0.45 + 0.5 * line(9, 1), 0.12, 2.2) * m * (0.5 + age)
    keep = np.exp(-1 / reach)
    run = np.zeros((h, w))
    flow, damp = np.zeros(w), np.zeros(w)
    for y in range(h):
        damp = np.maximum(damp * np.exp(-1 / (0.06 * m)), lip[y])  # a thin black line along every top edge
        flow = np.maximum(flow * keep, np.maximum(ledge[y] * 0.55, lip[y] * 0.9) * force[y])
        run[y] = np.maximum(flow, 0.9 * damp * smooth(-1.2, 1.2, patchy[y] + 0.5 * streak))
    run = gaussian_filter(run, (2.2, 0.7))
    pit = np.clip((gaussian_filter(d, 0.05 * m) - d) / 0.05, 0, 1) * wall
    height = np.linspace(top, 0, h)[:, None]
    splash = np.exp(-height / 0.42) * smooth(-1.5, 1.2, field(h, w, 160, 1.6, seed=seed + 2))
    fine = field(h, w, 26, 1.2, seed=seed + 3)
    dirt = np.clip(run * (0.85 + 0.2 * fine) + 0.42 * pit * smooth(-1.2, 1.2, patchy + 0.4 * fine) + 0.75 * splash, 0, 1)
    where = field(h, w, 520, 1.7, seed=seed + 5) + 0.5 * field(h, w, 60, 1.4, seed=seed + 6) + 1.3 * np.exp(-height / 0.8) + 0.8 * run
    lost = smooth(2.25 - 0.75 * age, 2.4 - 0.75 * age, where)
    tone = 0.5 + 0.13 * field(h, w, 900, 1.8, seed=seed + 7) + 0.05 * field(h, w, 120, 1.5, seed=seed + 8) + 0.05 * field(h, w, 200, 1.4, stretch=0.15, seed=seed + 9)
    out = np.stack([dirt * (0.45 + 0.55 * age), lost, tone], -1)
    img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))
    OUT.mkdir(exist_ok=True)
    img.save(OUT / f'{name}_wear.webp', quality=58, method=6)
    print(f'{name}_wear: {w}x{h} {(OUT / f"{name}_wear.webp").stat().st_size // 1024} KB, dirt {dirt.mean():.3f}, lost {lost.mean():.3f}')


def squeeze(a, name, quality):
    e = np.sqrt(a / (a + SKY))
    rnd = np.random.default_rng(1).uniform(-0.5, 0.5, a.shape[:2])[..., None]
    img = Image.fromarray(np.clip(e * 255 + 0.5 + rnd * 0.8, 0, 255).astype(np.uint8))
    img.save(OUT / f'{name}.webp', quality=quality, method=6)
    print(f'{name}: {img.size} {(OUT / f"{name}.webp").stat().st_size // 1024} KB, brightest {a.max():.1f}')


def sky():
    """The dawn followed by nuvens.py, squeezed into eight bits: c = K e² / (1 - e²). Whole, and the part seen from afar."""
    a = np.load(WORK / 'sky.npy').astype(np.float32)
    # straight up, the picture is a point drawn out over its whole width
    h = len(a)
    for i, s in enumerate(np.linspace(60, 0, h // 14)):
        if s > 0.6:
            a[i] = gaussian_filter1d(a[i], s * a.shape[1] / 3072, axis=0, mode='wrap')
    squeeze(a, 'sky', 80)
    window()


def window():
    squeeze(np.load(WORK / 'window.npy').astype(np.float32), 'window', 82)


SKY = 0.6  # also in ../sky.js


def ripples():
    """Slopes of a wind-ruffled river, tiling: x and z slope in red and green, height in blue."""
    n, size = 512, 8.0
    r = np.random.default_rng(4)
    k = np.fft.fftfreq(n, size / n) * 2 * np.pi
    kx, kz = np.meshgrid(k, k)
    m = np.hypot(kx, kz) + 1e-6
    along = (kx * 0.93 + kz * 0.37) / m  # the breeze comes up the river
    power = np.exp(-(1.9 / m) ** 2) * m ** -4.3 * (0.22 + 0.78 * along ** 2) * np.exp(-(m / 95) ** 2)
    spec = np.sqrt(power) * (r.normal(size=(n, n)) + 1j * r.normal(size=(n, n)))
    height = np.fft.ifft2(spec).real
    sx, sz = np.fft.ifft2(1j * kx * spec).real, np.fft.ifft2(1j * kz * spec).real
    unit = np.sqrt(sx.var() + sz.var())
    code = lambda a: np.clip(a * 0.16 + 0.5, 0, 1)
    img = np.stack([code(sx / unit), code(sz / unit), code(height / height.std())], -1)
    Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(OUT / 'ripples.webp', quality=92, method=6)
    print(f'ripples: slope share x {sx.var() / unit ** 2:.2f}, {(OUT / "ripples.webp").stat().st_size // 1024} KB')


def leaves():
    """Four sprays of leaves, as a twig holds them: what the crowns of the trees are made of (../trees.js).

    Grey-green around 0.75, to be tinted; the see-through part keeps the colour of the leaves, or it would show as a rim."""
    from PIL import ImageDraw, ImageFilter
    size, over = 512, 3
    rng = np.random.default_rng(77)
    sheet = Image.new('RGBA', (size * 2, size * 2))
    for cell in range(4):
        n = size * over
        img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
        pen = ImageDraw.Draw(img)
        twigs = []
        for i in range(10):
            a = i / 10 * 6.283 + rng.uniform(-0.25, 0.25)
            path, at, turn = [], np.array([0.5, 0.5]), a
            for _ in range(9):
                path.append(at.copy())
                turn += rng.uniform(-0.16, 0.16)
                at = at + np.array([math.cos(turn), math.sin(turn)]) * rng.uniform(0.036, 0.046)
            twigs.append(path)
        held = []
        for path in twigs:
            for k in range(1, 9):
                d = path[k] - path[k - 1]
                a = math.atan2(d[1], d[0])
                for side in (-1, 1):
                    if rng.random() < 0.93:
                        held.append((rng.random(), path[k], a + side * rng.uniform(0.5, 1.15), rng.uniform(0.085, 0.13)))
            held.append((1.0, path[-1], a + rng.uniform(-0.2, 0.2), 0.12))
        held.sort(key=lambda h: h[0])
        for depth, at, a, length in held:
            along, across = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
            t = np.linspace(0, 1, 14)
            wide = length * 0.24 * np.sin(np.pi * t ** 0.8) ** 0.9
            curl = 0.06 * length * np.sin(np.pi * t) * rng.uniform(-1, 1)
            mid = at + along * (t[:, None] * length) + across * curl[:, None]
            tone = (0.52 + 0.42 * depth) * rng.uniform(0.86, 1.1)
            warm = rng.uniform(-0.05, 0.07)
            # the two halves of a leaf catch the light differently
            for side, light in ((-1, 0.86), (1, 1.08)):
                edge = mid + across * (side * wide)[:, None]
                c = np.array([0.80 + warm, 0.86, 0.52 - warm]) * tone * light
                pen.polygon([tuple(p * n) for p in np.vstack([mid, edge[::-1]])], fill=(*np.clip(c * 255, 0, 255).astype(int), 255))
            vein = np.clip(np.array([0.9, 0.93, 0.66]) * tone * 255, 0, 255).astype(int)
            pen.line([tuple(p * n) for p in mid[:-2]], fill=(*vein, 255), width=over)
        for path in twigs:
            pen.line([tuple(p * n) for p in path], fill=(104, 92, 66, 255), width=over * 3)
        img = img.resize((size, size), Image.LANCZOS)
        # colour bleeds outwards under the see-through part
        a = np.asarray(img).astype(float)
        cover = a[..., 3:] / 255
        rgb, weight = a[..., :3] * cover, cover.copy()
        for s in (2, 6, 20, 80):
            more, w = gaussian_filter(a[..., :3] * cover, (s, s, 0)), gaussian_filter(cover, (s, s, 0))
            rgb, weight = rgb + more * np.clip(1 - weight, 0, 1) * 0.999, weight + w * np.clip(1 - weight, 0, 1) * 0.999
        rgb = rgb / np.maximum(weight, 1e-4)
        rgb = np.where(cover > 0.6, a[..., :3], rgb)
        sheet.paste(Image.fromarray(np.concatenate([rgb, a[..., 3:]], -1).clip(0, 255).astype(np.uint8)), (cell % 2 * size, cell // 2 * size))
    sheet.save(OUT / 'leaves.webp', quality=78, alpha_quality=80, method=6, exact=True)
    print(f'leaves: {sheet.size} {(OUT / "leaves.webp").stat().st_size // 1024} KB')


def low():
    """Half-size copies of what weighs most, for phones: relief, weathering, sky and leaves. The site loads one or the other."""
    folder = OUT / 'low'
    folder.mkdir(exist_ok=True)
    total = 0
    for path in sorted([*OUT.glob('*_wear.webp'), *OUT.glob('*_relief.jpg'), *(OUT / f'{n}.webp' for n in ('sky', 'window', 'leaves'))]):
        img = Image.open(path)
        img = img.resize((img.width // 2, img.height // 2), Image.BOX)
        img.save(folder / path.name, **(dict(quality=58, method=6) if '_wear' in path.name else dict(quality=80, method=6, exact=True) if path.suffix == '.webp' else dict(quality=80, optimize=True)))
        total += (folder / path.name).stat().st_size
    print(f'low: {total // 1024} KB')


def row():
    """The painted row that desenho.py left, as the picture the visitor sees while the street loads."""
    a = np.load(WORK / 'desenho_paint.npy').astype(float)
    alpha = np.clip(a[..., 3:], 0, 1)
    c = np.clip(a[..., :3] / np.maximum(alpha, 1e-3), 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    img = Image.fromarray((np.concatenate([c, alpha], -1) * 255 + 0.5).astype(np.uint8))
    path = HERE.parent / 'dawn' / 'row.webp'
    img.save(path, quality=52, alpha_quality=60, method=6)
    print(f'row: {img.size} {path.stat().st_size // 1024} KB')


DRAW = {f.__name__: f for f in (stucco, wood, tile, azulejo, losango, concrete, asphalt, earth, bank, sky, window, ripples, leaves, low, row)}
HOUSES = {'casa5': 0.75, 'casa6': 0.35, 'casa7': 0.45, 'casa8': 0.7, 'casa9': 0.6, 'casa10': 0.6, 'casa11': 0.55, 'casa12': 0.8, 'casa4': 0.35, 'casa3': 1.0, 'casa2': 1.0, 'casa1': 0.5, 'ginasio': 0.22, 'palacio': 0.06}  # the red one had been painted not long before the photograph

if __name__ == '__main__':
    for name in sys.argv[1:] or [*DRAW, *HOUSES]:
        DRAW[name]() if name in DRAW else wear(name, HOUSES[name])
