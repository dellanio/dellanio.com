"""Draws the large surfaces of both rooms: floor tiles, wall tiles, painted plaster, varnished wood and the desk top.

    python src/scene/render/bake/surfaces.py [floor|tiles|plaster|wood|desk|boteco_tiles|boteco_plaster ...] [--sheet out.png]

Each surface becomes two tiling images in src/scene/render/maps:
  <name>.webp       colour (sRGB)
  <name>_relief.jpg slope across and up the surface in red and green (z is rebuilt
                    in the shader) and roughness in blue. Linear, no chroma subsampling.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

OUT = Path(__file__).resolve().parent.parent / 'maps'
rng = np.random.default_rng(41)


def field(h, w, period, slope=2.0, stretch=1.0, seed=None):
    """Tiling fractal noise with unit deviation; `period` is the largest feature in pixels."""
    r = rng if seed is None else np.random.default_rng(seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(h), np.fft.rfftfreq(w), indexing='ij')
    f = np.hypot(fy, fx * stretch)
    amp = np.where(f < 1 / period, 0, np.maximum(f, 1e-6) ** -slope)
    n = np.fft.irfft2(np.fft.rfft2(r.normal(size=(h, w))) * amp, s=(h, w))
    return (n - n.mean()) / n.std()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t)
    return a * (1 - t[..., None]) + np.asarray(b) * t[..., None] if np.ndim(a) == 3 else a + (b - a) * t


def rgb(code):
    return np.array([int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def blur(a, s):
    return gaussian_filter(a, (s, s, 0) if a.ndim == 3 else s, mode='wrap')


def save(name, colour, height, rough, metre, quality=(84, 86)):
    """`height` in metres, `metre` = pixels per metre."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * metre
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * 0.5 * metre  # image rows run down, v runs up
    z = 1 / np.sqrt(1 + dx * dx + dy * dy)
    relief = np.stack([-dx * z * 0.5 + 0.5, -dy * z * 0.5 + 0.5, np.clip(rough, 0.02, 1)], -1)
    byte = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    OUT.mkdir(exist_ok=True)
    byte(colour).save(OUT / f'{name}.webp', quality=quality[0], method=6)
    byte(relief).save(OUT / f'{name}_relief.jpg', quality=quality[1], subsampling=0, optimize=True)
    slope = np.degrees(np.arctan(np.hypot(dx, dy)))
    print(f'{name}: {colour.shape[1]}x{colour.shape[0]}',
          *(f'{p.name} {p.stat().st_size // 1024} KB' for p in (OUT / f'{name}.webp', OUT / f'{name}_relief.jpg')),
          f'slope mean {slope.mean():.1f} p99 {np.percentile(slope, 99):.0f} deg, rough {rough.mean():.2f}')
    return byte(colour), byte(relief)


def joints(n, count):
    """Distance in pixels to the nearest joint, and each tile's own coordinates (-1..1)."""
    size = n / count
    y, x = np.mgrid[0:n, 0:n] + 0.5
    u, v = x % size, y % size
    return np.minimum(np.minimum(u, size - u), np.minimum(v, size - v)), u / size * 2 - 1, v / size * 2 - 1


def floor():
    # Ladrilho hidráulico: pressed pigmented cement, two by two tiles of 43 cm.
    n, metre = 1024, 1024 / 0.857
    s = n / 2
    big = 3
    wob = [field(n, n, 70, 2.0) * 0.45 for _ in range(2)]  # pigment never runs perfectly straight
    y, x = np.mgrid[0:n * big, 0:n * big] / big
    warp = [np.kron(w, np.ones((big, big))) for w in wob]
    x, y = (x + warp[0]) % n, (y + warp[1]) % n
    i, j = np.floor(x / s).astype(int) % 2, np.floor(y / s).astype(int) % 2
    u, v = (x % s) / s - 0.5, (y % s) / s - 0.5

    def star(u, v, R, r):
        a = np.abs(np.arctan2(v, u))
        a = np.abs((a + np.pi / 4) % (np.pi / 2) - np.pi / 4)
        d = np.hypot(u, v)
        px, py = d * np.cos(a), d * np.sin(a)
        ex, ey = r * np.cos(np.pi / 4), r * np.sin(np.pi / 4)
        return (ex - R) * py - ey * (px - R) > 0  # on the inner side of the edge from tip to notch

    terracotta, green, cream, navy = rgb('#b8452c'), rgb('#25584f'), rgb('#e9dcc2'), rgb('#22384a')
    ink = np.where(((i + j) % 2 == 0)[..., None], terracotta, green)
    colour = np.broadcast_to(cream, ink.shape).copy()
    lozenge = np.abs(u) + np.abs(v) < 0.5 - 10 / 256 * 0.9
    colour[lozenge] = ink[lozenge]
    inner = star(u, v, 0.36, 0.1)
    colour[inner] = cream
    core = star(u, v, 0.12, 0.04)
    colour[core] = ink[core]
    corner = star(np.abs(np.abs(u) - 0.5), np.abs(np.abs(v) - 0.5), 0.16, 0.05)
    colour[corner] = navy
    colour = colour.reshape(n, big, n, big, 3).mean((1, 3))

    d, tu, tv = joints(n, 2)
    d = d + field(n, n, 30, 1.5) * 0.35
    grout = 1 - smooth(1.2, 2.8, d)
    cloud, mid, fine = field(n, n, 420, 1.7), field(n, n, 60, 1.4), field(n, n, 5, 0.6)
    tone = 1 + 0.055 * cloud + 0.035 * mid + 0.03 * fine
    colour = colour * tone[..., None]
    bloom = smooth(0.6, 2.4, field(n, n, 260, 1.8))  # lime that worked its way up
    colour = mix(colour, rgb('#cfc4b0'), bloom * 0.2)
    grime = np.exp(-d / 9) * (0.55 + 0.25 * mid)
    colour = colour * (1 - 0.42 * np.clip(grime, 0, 1))[..., None]
    sand = field(n, n, 3, 0)
    colour = mix(colour, rgb('#f1e8d8'), 0.32 * smooth(2.7, 3.6, sand))
    colour = mix(colour, rgb('#2c241d'), 0.4 * smooth(2.7, 3.6, -sand))
    vein = np.abs(field(n, n, 500, 1.9))  # hairline cracks where slow noise crosses zero
    crack = (1 - smooth(0.004, 0.012, vein)) * smooth(0.9, 1.5, field(n, n, 500, 2.2))
    colour = mix(colour, rgb('#3a2f27'), 0.55 * crack)
    colour = mix(colour, rgb('#8d8172') * 1.0, grout)
    colour = colour * (1 + 0.1 * grout * fine)[..., None]

    height = 0.0011 * smooth(0, 10, d) + 0.00005 * mid + 0.00016 * cloud + 0.000012 * fine
    height -= 0.00012 * smooth(2.2, 3.4, -sand) + 0.0001 * crack
    height += grout * 0.00004 * fine
    rough = 0.36 + 0.055 * cloud + 0.05 * mid + 0.035 * fine + 0.1 * bloom + 0.2 * np.exp(-d / 12)
    rough = mix(np.clip(rough, 0.2, 0.75), 0.93, grout)
    return save('floor', colour, blur(height, 0.6), rough, metre)


def tiles():
    # Hand-dipped white glaze, four by four tiles of 25 cm so that no two neighbours match.
    n, count, metre = 1024, 4, 1024
    d, tu, tv = joints(n, count)
    size = n // count
    row, col = np.mgrid[0:n, 0:n] // size
    each = lambda: rng.normal(size=(count, count))[row, col]
    d = d + field(n, n, 40, 1.5) * 0.45
    face = smooth(1.8, 3.4, d)  # 4 mm joint
    cloud, mid, fine = field(n, n, 200, 2.0), field(n, n, 46, 1.8), field(n, n, 4, 0.4)
    colour = np.broadcast_to(rgb('#ece7da'), (n, n, 3)) * (1 + 0.022 * each() + 0.012 * cloud)[..., None]
    colour = colour * (1 + np.clip(each(), -1.5, 1.5)[..., None] * np.array([0.006, 0, -0.02]))
    thin = np.exp(-np.maximum(d - 3, 0) / 5)  # glaze pulls back from the edge and shows the biscuit
    colour = mix(colour, rgb('#c3ae8c'), 0.42 * thin * (0.75 + 0.25 * np.clip(mid, -1, 1)))
    specks = smooth(3.1, 3.7, field(n, n, 4, 0.3))
    colour = mix(colour, rgb('#8a7358'), 0.5 * specks)
    crazing = 1 - smooth(0.0, 0.035, np.abs(field(n, n, 60, 1.6)))
    colour = mix(colour, rgb('#b5a88f'), 0.13 * crazing * smooth(0.2, 1.4, cloud))
    colour = mix(rgb('#a99c86') * (1 + 0.06 * fine[..., None] + 0.05 * mid[..., None]), colour, face)
    # pillowed face, a wavy dip and a slight tilt for each tile
    height = 0.0016 * (1 - np.exp(-np.maximum(d - 1.4, 0) / 5.5))
    height += face * (0.00026 * blur(cloud, 2) + 0.00007 * blur(mid, 2) + (each() * tu + each() * tv) * 0.00035)
    height += (1 - face) * 0.00005 * fine
    rough = mix(0.93 + 0 * d, 0.17 + 0.03 * cloud + 0.02 * mid + 0.16 * thin + 0.3 * specks, face)
    return save('tiles', colour, blur(height, 0.8), rough, metre)


def plaster():
    # Lime paint rolled over hand-floated plaster, two metres square.
    n, metre = 1024, 512
    wave, float_, roller, grain = field(n, n, 700, 2.4), field(n, n, 170, 1.9, 0.45), field(n, n, 14, 1.1), field(n, n, 4, 0.5)
    patch = smooth(0.7, 1.5, field(n, n, 420, 2.1))  # older coats showing where it was patched
    tone = 1 + 0.022 * wave + 0.014 * float_ + 0.012 * roller + 0.012 * grain - 0.035 * patch
    colour = np.broadcast_to(rgb('#ecd29a'), (n, n, 3)) * tone[..., None]
    colour = mix(colour, rgb('#dfc48e'), 0.3 * patch)
    pores = smooth(3.0, 3.8, field(n, n, 5, 0.3))
    colour = colour * (1 - 0.16 * pores)[..., None]
    height = 0.0016 * wave + 0.0005 * float_ + 0.00009 * roller + 0.00003 * grain + 0.0004 * blur(patch, 2) - 0.0003 * pores
    rough = 0.82 + 0.03 * wave + 0.04 * roller - 0.06 * patch
    return save('plaster', colour, height, rough, metre)


def wood():
    # Varnished hardwood, a metre along the grain (across the image) by half a metre.
    h, w, metre = 512, 1024, 1024
    y, x = np.mgrid[0:h, 0:w].astype(float)
    bend = field(h, w, 900, 2.4, 5.0) * 26 + field(h, w, 300, 2.0, 6.0) * 5
    ring = ((y + bend) / h * 13) % 1.0
    ring = ring + 0.16 * field(h, w, 200, 1.4, 14.0)
    late = smooth(0.35, 0.95, ring) * (1 - smooth(0.97, 1.03, ring))  # dark summer wood, sharp on one side
    late = blur(late, 0.8)
    streak = field(h, w, 700, 1.0, 40.0)
    fibre = field(h, w, 260, 0.45, 26.0)
    pore = smooth(1.5, 2.6, field(h, w, 60, 0.35, 11.0))
    base = mix(np.broadcast_to(rgb('#96592f'), (h, w, 3)).copy(), rgb('#5b2f16'), np.clip(0.75 * late + 0.1 * streak, 0, 1))
    colour = base * (1 + 0.07 * streak + 0.05 * fibre)[..., None]
    colour = mix(colour, rgb('#2c150a'), 0.55 * pore)
    height = -0.00005 * late + 0.000012 * fibre - 0.00007 * pore + 0.0002 * field(h, w, 500, 2.4, 3.0)
    rough = 0.42 + 0.08 * late + 0.045 * fibre + 0.3 * pore + 0.03 * streak
    return save('wood', colour, blur(height, 0.5), rough, metre)


def desk():
    # The desk's whole top and its edges: 2.76 by 1.40 m of oiled planks, flat sawn,
    # each cut from its own place in its own tree.
    h, w = 1024, 2048
    metre = w / 2.76
    y, x = np.mgrid[0:h, 0:w] / metre
    r = np.random.default_rng(12)
    cuts = np.cumsum(r.uniform(0.8, 1.25, 7))
    cuts = np.concatenate([[0], cuts / cuts[-1] * h]).round().astype(int)
    late, tone, tint = np.zeros((h, w)), np.zeros((h, w)), np.zeros((h, w))
    joint = np.full((h, w), 99.0)
    slow, wavy = field(h, w, 1500, 2.6, 6.0), field(h, w, 500, 2.0, 7.0)
    for a, b in zip(cuts[:-1], cuts[1:]):
        rows = slice(a, b)
        mid = (a + b) / 2 / metre + r.uniform(-0.05, 0.05)
        lean = r.choice([-1, 1]) * r.uniform(0.022, 0.05)
        deep = r.uniform(0.03, 0.09) + lean * (x[rows] - r.uniform(0.4, 2.3)) + 0.014 * slow[rows]
        ring = np.hypot(y[rows] - mid + 0.006 * wavy[rows] + 0.004 * slow[rows], deep)
        ring = ring / r.uniform(0.0048, 0.0072) + 0.5 * np.sin(ring * 240 + r.uniform(0, 6))
        ring = ring + 0.05 * wavy[rows]
        ring_id, ring = np.floor(ring), ring % 1.0
        late[rows] = smooth(0.42, 0.94, ring) * (1 - smooth(0.95, 1.0, ring)) * (0.75 + 0.25 * np.sin(ring_id * 2.4))
        tone[rows], tint[rows] = r.normal() * 0.09, r.normal()
        edge = np.minimum(np.arange(a, b) - a, b - 1 - np.arange(a, b)) + 0.5
        joint[rows] = edge[:, None]
    late = blur(late, 0.6)
    streak, fibre = field(h, w, 900, 1.0, 34.0), field(h, w, 200, 0.4, 22.0)
    pore = smooth(1.5, 2.6, field(h, w, 46, 0.3, 9.0)) * (0.45 + 0.55 * late)
    ray = smooth(1.9, 3.0, field(h, w, 26, 0.8, 3.0)) * (1 - late)  # pale flecks of figure
    base = mix(np.broadcast_to(rgb('#a56a3b'), (h, w, 3)).copy(), rgb('#5c3217'), np.clip(0.6 * late + 0.09 * streak + 0.06, 0, 1))
    colour = base * (1 + tone + 0.07 * streak + 0.055 * fibre)[..., None]
    colour = colour * (1 + tint[..., None] * np.array([0.0, 0.012, 0.035]))
    colour = mix(colour, rgb('#c08c5a'), 0.16 * ray)
    colour = mix(colour, rgb('#26130a'), 0.6 * pore)
    gap = 1 - smooth(0.4, 1.5, joint)
    colour = mix(colour, rgb('#1d0f08'), 0.7 * gap)
    height = -0.00016 * late + 0.00002 * fibre - 0.00016 * pore - 0.0006 * gap + 0.0003 * slow
    rough = 0.4 + 0.12 * late + 0.045 * fibre + 0.3 * pore + 0.035 * streak + 0.3 * gap + 0.04 * field(h, w, 500, 1.8)
    return save('desk', colour, blur(height, 0.5), rough, metre, (76, 76))


def boteco_tiles():
    # Pressed glazed tiles of 22.5 cm that saw decades of smoke and rags: a raised
    # quatrefoil in each, joints gone brown, a chip here and there.
    n, count = 1024, 4
    metre = n / 0.9
    d, tu, tv = joints(n, count)
    size = n // count
    row, col = np.mgrid[0:n, 0:n] // size
    each = lambda: rng.normal(size=(count, count))[row, col]
    d = d + field(n, n, 40, 1.5) * 0.55
    face = smooth(1.6, 3.4, d)
    cloud, mid, fine = field(n, n, 300, 2.0), field(n, n, 46, 1.8), field(n, n, 4, 0.4)
    # arcs centred on the corners meet in a four-pointed star; a small bud in the middle
    au, av = np.abs(tu), np.abs(tv)
    arc = np.abs(np.hypot(au - 1, av - 1) - 0.86)
    ridge = np.exp(-(arc / 0.028) ** 2)
    outer = np.exp(-(np.abs(np.hypot(au - 1, av - 1) - 0.70) / 0.02) ** 2) * 0.55
    bud = np.exp(-((np.hypot(tu, tv) - 0.15) / 0.03) ** 2) * 0.8
    motif = np.clip(ridge + outer + bud, 0, 1)
    colour = np.broadcast_to(rgb('#d9cfb8'), (n, n, 3)) * (1 + 0.035 * each() + 0.02 * cloud)[..., None]
    colour = colour * (1 + np.clip(each(), -1.5, 1.5)[..., None] * np.array([0.008, 0, -0.03]))
    valley = np.clip(blur(motif, 5) * 1.9 - motif, 0, 1)
    colour = mix(colour, rgb('#96794d'), np.clip(0.62 * valley * (0.75 + 0.3 * mid), 0, 1))  # glaze and grease pool beside the relief
    thin = np.exp(-np.maximum(d - 3, 0) / 6)
    colour = mix(colour, rgb('#9d8259'), 0.5 * np.clip(thin * (0.8 + 0.3 * mid), 0, 1))
    stain = smooth(0.4, 2.2, field(n, n, 380, 2.2, 0.35))
    colour = mix(colour, rgb('#a58c62'), 0.34 * stain)
    crazing = 1 - smooth(0.0, 0.03, np.abs(field(n, n, 70, 1.6)))
    colour = mix(colour, rgb('#8a7552'), 0.22 * crazing * smooth(-0.2, 1.2, cloud))
    chip = smooth(2.75, 2.95, field(n, n, 70, 1.7) + 1.3 * np.exp(-np.maximum(d, 0) / 10))
    colour = mix(colour, rgb('#b08a62') * 1.0, 0.85 * chip * face)
    specks = smooth(3.0, 3.6, field(n, n, 4, 0.3))
    colour = mix(colour, rgb('#5d4a33'), 0.5 * specks)
    colour = mix(rgb('#6b5a43') * (1 + 0.1 * fine[..., None] + 0.12 * mid[..., None]), colour, face)
    height = 0.0016 * (1 - np.exp(-np.maximum(d - 1.4, 0) / 5.5)) + 0.0014 * blur(motif, 1.6)
    height += face * (0.00022 * blur(cloud, 2) + 0.00007 * blur(mid, 2) + (each() * tu + each() * tv) * 0.0004)
    height -= 0.0007 * blur(chip, 1) * face
    rough = mix(0.95 + 0 * d, 0.2 + 0.04 * cloud + 0.035 * mid + 0.18 * thin + 0.12 * stain + 0.3 * specks + 0.5 * chip, face)
    return save('boteco_tiles', colour, blur(height, 0.8), rough, metre)


def boteco_plaster():
    # Four metres of the wall above the tiles by two high (it doesn't repeat upwards in the
    # room): limewash over limewash, smoke under the ceiling, blown plaster showing cement.
    h, w, metre = 1024, 2048, 512
    y = np.mgrid[0:h, 0:w][0] / h  # 0 under the ceiling, 1 behind the tile trim
    wave, float_, roller, grain = field(h, w, 900, 2.4), field(h, w, 190, 1.9, 0.5), field(h, w, 16, 1.1), field(h, w, 4, 0.4)
    coat = smooth(0.1, 1.1, field(h, w, 620, 2.0))
    colour = mix(np.broadcast_to(rgb('#c9a262'), (h, w, 3)).copy(), rgb('#b58a4d'), 0.7 * coat)
    colour = colour * (1 + 0.05 * wave + 0.035 * float_ + 0.02 * roller + 0.018 * grain)[..., None]
    pale = smooth(0.8, 2.0, field(h, w, 260, 2.0))
    colour = mix(colour, rgb('#dcc291'), 0.4 * pale)
    run = blur(np.abs(field(h, w, 700, 1.5, 0.05)), 1.5)  # damp that ran down
    runs = smooth(0.9, 2.6, run) * smooth(0.95, 0.2, y)
    colour = mix(colour, rgb('#7d5c33'), 0.34 * runs)
    smoke = smooth(0.42, 0.0, y + 0.05 * wave) * 0.42 + smooth(0.86, 1.0, y + 0.02 * float_) * 0.32
    colour = mix(colour, rgb('#5b4226'), np.clip(smoke * (0.85 + 0.2 * float_), 0, 1))
    # blown patches, mostly along a band under the ceiling and just over the tiles
    where = 1.05 * np.exp(-((y - 0.2) / 0.1) ** 2) + 0.8 * np.exp(-((y - 0.93) / 0.07) ** 2)
    lump = field(h, w, 230, 2.2, 0.7) + 0.14 * field(h, w, 40, 1.4) + 0.05 * field(h, w, 9, 1.0) + where
    gone = smooth(2.3, 2.34, lump)
    edge = np.clip(smooth(2.17, 2.3, lump) - gone, 0, 1)  # the undercoat along the break
    cement = rgb('#857b6b') * (1 + 0.12 * roller + 0.1 * grain + 0.08 * float_)[..., None]
    colour = mix(colour, rgb('#e2d1a8'), 0.6 * edge)
    colour = colour * (1 - 0.35 * np.clip(blur(gone, 5) - gone, 0, 1))[..., None]
    colour = mix(colour, cement, gone)
    crack = (1 - smooth(0.004, 0.013, np.abs(field(h, w, 900, 2.0)))) * smooth(0.5, 1.4, field(h, w, 700, 2.2))
    colour = mix(colour, rgb('#4a3721'), 0.7 * crack)
    height = 0.0022 * wave + 0.0007 * float_ + 0.0001 * roller + 0.00004 * grain - 0.0032 * blur(gone, 1.2)
    height += gone * (0.0005 * blur(field(h, w, 9, 0.8), 0.8)) - 0.0008 * crack
    rough = np.clip(0.86 + 0.03 * wave - 0.05 * pale + 0.1 * gone, 0.5, 1)
    return save('boteco_plaster', colour, height, rough, metre, (80, 82))


if __name__ == '__main__':
    ALL = ['floor', 'tiles', 'plaster', 'wood', 'desk', 'boteco_tiles', 'boteco_plaster']
    args = sys.argv[1:]
    sheet = args[args.index('--sheet') + 1] if '--sheet' in args else None
    names = [a for a in args if a in ALL] or ALL
    pages = [globals()[name]() for name in names]
    if sheet:
        page = Image.new('RGB', (700 * len(pages), 1400))
        for k, (a, b) in enumerate(pages):
            page.paste(a.crop((0, 0, 700, 700)), (700 * k, 0))
            page.paste(b.crop((0, 0, 700, 700)), (700 * k, 700))
        page.save(sheet)
