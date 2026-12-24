"""Draws everything printed or painted by hand in the two rooms, with this machine's fonts:

    python src/scene/render/bake/prints.py [sign|prints ...]

  maps/sign.webp, sign_relief.jpg   the bar's painted board (same format as surfaces.py)
  maps/prints.webp, prints.json     bottle labels, crate logos, the fridge's header,
                                    magazine covers: one transparent sheet and where each is
"""
import json
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
from surfaces import OUT, field, smooth, mix, rgb, blur, save

FONTS = 'C:/Windows/Fonts/'
font = lambda name, size: ImageFont.truetype(FONTS + name, int(size))
BERNARD, DECO, SLAB, SCRIPT, BRUSH, SANS = 'BERNHC.TTF', 'BRITANIC.TTF', 'ROCKB.TTF', 'SCRIPTBL.TTF', 'BRUSHSCI.TTF', 'arialbd.ttf'


def text(d, xy, s, f, fill, spacing=0):
    if not spacing:
        return d.text(xy, s, font=f, fill=fill, anchor='mm')
    # letters share a baseline; the middle dot is drawn, as some of the fonts have none
    widths = [(f.size * 0.3 if c == '·' else f.getlength(c)) + spacing for c in s]
    x, base = xy[0] - (sum(widths) - spacing) / 2, xy[1] + f.getbbox('H', anchor='ls')[1] / -2
    for c, w in zip(s, widths):
        if c == '·':
            r, cx = f.size * 0.09, x + f.size * 0.15
            d.ellipse((cx - r, xy[1] - r, cx + r, xy[1] + r), fill=fill)
        else:
            d.text((x, base), c, font=f, fill=fill, anchor='ls')
        x += w


def small_caps(d, xy, s, name, big, small, fill, spacing=0):
    """Capitals bigger than the rest, on one baseline."""
    fs = {True: font(name, big), False: font(name, small)}
    runs = [(c.upper(), fs[c.isupper() or c == '&']) for c in s]
    widths = [f.getlength(c) + spacing for c, f in runs]
    x = xy[0] - (sum(widths) - spacing) / 2
    for (c, f), w in zip(runs, widths):
        d.text((x, xy[1]), c, font=f, fill=fill, anchor='ls')
        x += w


def curl(cx, cy, r, turns, start, k, hand=1, flip=(1, 1), n=70):
    """Points of a spiral that opens out from its eye."""
    out = []
    for i in range(n):
        t = i / (n - 1)
        a = start + hand * turns * 2 * np.pi * t
        q = r * (0.12 + 0.88 * t ** k)
        out.append((cx + flip[0] * q * np.cos(a), cy + flip[1] * q * np.sin(a)))
    return out


def stroke(d, pts, fill, w0, w1):
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        r = (w0 + (w1 - w0) * i / (n - 1)) / 2
        d.ellipse((x - r, y - r, x + r, y + r), fill=fill)
        if i:
            d.line((*pts[i - 1], x, y), fill=fill, width=max(1, int(2 * r)))


def bend(p0, p1, p2, p3, n=60):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return [tuple(p) for p in (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3]


def sign():
    W, H, k = 1200, 545, 3.4  # drawing units, then how many pixels each
    w, h = int(W * k), int(H * k)
    layers = {}

    def layer(name):
        im = Image.new('L', (w, h), 0)
        layers[name] = im
        return ImageDraw.Draw(im)
    S = lambda *v: tuple(x * k for x in v)
    gold = layer('gold')
    # border line, stopping where the corner scrolls begin
    x0, y0, x1, y1, c = 34, 34, W - 34, H - 34, 128
    for a, b in [((x0 + c, y0), (x1 - c, y0)), ((x0 + c, y1), (x1 - c, y1)), ((x0, y0 + c * 0.82), (x0, y1 - c * 0.82)), ((x1, y0 + c * 0.82), (x1, y1 - c * 0.82))]:
        gold.line((*S(*a), *S(*b)), fill=255, width=int(4.4 * k))
    for sx, sy, ox, oy in [(1, 1, x0, y0), (-1, 1, x1, y0), (1, -1, x0, y1), (-1, -1, x1, y1)]:
        P = lambda x, y: (k * (ox + sx * x), k * (oy + sy * y))
        def go(pts, a, b):
            stroke(gold, [P(*p) for p in pts], 255, a * k, b * k)
        go(curl(27, 27, 25, 1.35, 0.6, 0.8), 6, 4.5)
        go(bend((10, 44), (-6, 70), (-4, 92), (0, 106)), 4.6, 4.2)
        go(bend((44, 10), (72, -6), (100, -3), (130, 0)), 4.6, 4.2)
        go(curl(70, 21, 14, 1.2, 2.6, 0.8, -1), 5.4, 3.8)
        go(curl(101, 16, 9.5, 1.1, 2.4, 0.8), 4.4, 3)
        go(curl(20, 68, 13, 1.2, -1.0, 0.8), 5.2, 3.6)
        go(curl(15, 95, 8, 1.1, -1.2, 0.8, -1), 4, 3)
        go(bend((52, 40), (66, 44), (74, 40), (84, 32)), 1.6, 5)
        go(bend((40, 52), (44, 64), (40, 72), (32, 80)), 1.6, 5)
        x, y = P(56, 54)
        gold.ellipse((x - 5 * k, y - 5 * k, x + 5 * k, y + 5 * k), fill=255)
    for y, s in ((y0, 1), (y1, -1)):
        x = W / 2
        gold.polygon([S(x - 16, y), S(x, y - 6), S(x + 16, y), S(x, y + 9 * s)], fill=255)
    small_caps(gold, S(596, 354), 'Boteco & Sinuca', DECO, 74 * k, 57 * k, 255, 2.6 * k)
    # the name: cream over a red block shadow
    big = font(BERNARD, 190 * k)
    red, cream, dark = layer('red'), layer('cream'), layer('dark')
    at = S(592, 172)
    for i in range(int(12 * k)):
        text(red, (at[0] - i, at[1] + i * 0.8), 'DELL BAR', big, 255, 3 * k)
    text(cream, at, 'DELL BAR', big, 255, 3 * k)
    # banner
    cream.rounded_rectangle((*S(182, 404), *S(1000, 474)), radius=33 * k, fill=255)
    dark.rounded_rectangle((*S(190, 411), *S(992, 467)), radius=27 * k, outline=255, width=int(2.2 * k))
    text(dark, S(591, 439), 'CERVEJA ESTUPIDAMENTE GELADA · PETISCOS · SINUCA', font(SLAB, 25.5 * k), 255, 0.1 * k)
    # crossed cues with two balls
    for a, b in [((985, 158), (1112, 340)), ((1100, 158), (973, 340))]:
        q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, 90)]
        stroke(cream, [S(*p) for p in q], 255, 2.6 * k, 7 * k)
        q = q[66:]
        stroke(red, [S(*p) for p in q], 255, 5.2 * k, 7.4 * k)
        for l in ('cream',):
            stroke(cream, [S(*p) for p in q], 0, 5.2 * k, 7.6 * k)
    def ball(d, x, y, r, v=255):
        d.ellipse((*S(x - r, y - r), *S(x + r, y + r)), fill=v)
    ball(cream, 1043, 160, 17)
    ball(cream, 1043, 316, 25)
    ball(red, 1043, 316, 25)
    band = Image.new('L', (w, h), 0)
    b = ImageDraw.Draw(band)
    ball(b, 1043, 316, 25)
    cut = ImageDraw.Draw(band)
    cut.polygon([S(1012, 286), S(1040, 280), S(1072, 352), S(1046, 352)], fill=0)
    layers['cream'] = ImageChops.subtract(layers['cream'], band)
    # beer mug
    beer, foam, glass = layer('beer'), layer('foam'), layer('glass')
    glass.rounded_rectangle((*S(163, 208), *S(207, 312)), radius=20 * k, outline=255, width=int(9 * k))
    glass.polygon([S(66, 186), S(174, 186), S(164, 344), S(76, 344)], fill=255)
    glass.rounded_rectangle((*S(70, 330), *S(170, 354)), radius=9 * k, fill=255)
    beer.polygon([S(75, 194), S(165, 194), S(156, 330), S(84, 330)], fill=255)
    for x in (97, 120, 143):
        stroke(glass, [S(x + (120 - x) * 0.1 * t, 214 + 100 * t) for t in np.linspace(0, 1, 30)], 255, 5 * k, 4 * k)
    for x, y, r in [(76, 180, 20), (100, 168, 25), (128, 160, 27), (154, 172, 23), (170, 184, 16), (88, 192, 15), (118, 186, 22), (146, 192, 17)]:
        ball(foam, x, y, r)

    m = {name: np.asarray(im.filter(ImageFilter.GaussianBlur(1.1)), float) / 255 for name, im in layers.items()}
    y, x = np.mgrid[0:h, 0:w]
    cloud, mid, brush, grain = field(h, w, 1600, 2.1), field(h, w, 330, 1.7), field(h, w, 420, 1.2, 22.0), field(h, w, 7, 0.5)
    rim = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)) / k
    colour = np.broadcast_to(rgb('#24473d'), (h, w, 3)) * (1 + 0.05 * cloud + 0.03 * mid + 0.025 * brush + 0.012 * grain)[..., None]
    colour = mix(colour, rgb('#142a25'), (1 - smooth(12, 15, rim)) * 0.8)
    def paint(colour, code, mask, tone=0.03):
        return mix(colour, rgb(code) * (1 + tone * mid + 0.03 * brush + 0.015 * grain)[..., None], mask)
    letters = np.clip(m['red'] + m['cream'], 0, 1)
    colour = mix(colour, rgb('#0f211c'), 0.55 * np.clip(blur(letters, 7) * 1.5, 0, 1))
    colour = paint(colour, '#d9b061', m['gold'], 0.04)
    colour = paint(colour, '#a92f20', m['red'], 0.05)
    colour = paint(colour, '#efe3c3', m['cream'], 0.035)
    colour = paint(colour, '#e9ddbd', m['glass'] * 0.92)
    glow = np.clip((y / k - 194) / 140, 0, 1)
    colour = mix(colour, rgb('#f0aa2e') * (1 - glow[..., None]) + rgb('#bf6d14') * glow[..., None], m['beer'] * (1 - 0.55 * m['glass'] * (np.abs(((x / k - 97) % 23) - 0) < 4)))
    colour = paint(colour, '#f7efd9', m['foam'])
    shade = np.clip(blur(m['foam'], 16) - np.roll(blur(m['foam'], 16), -22, 0), 0, 1) * m['foam']
    colour = mix(colour, rgb('#cdb98d'), np.clip(shade * 2.4, 0, 0.7))
    colour = paint(colour, '#1d3a32', m['dark'])
    # forty years on the wall: hairline crackle, rubbed edges, a brown film of smoke
    crack = (1 - smooth(0.004, 0.016, np.abs(field(h, w, 260, 1.7)))) * smooth(0.1, 1.3, cloud)
    colour = mix(colour, rgb('#101a17'), 0.38 * crack)
    lump = field(h, w, 60, 1.6)
    chip = smooth(2.5, 2.6, lump + 1.5 * np.exp(-rim / 14)) * (rim > 3)
    colour = mix(colour, rgb('#8c7a5c'), 0.8 * chip)
    scratch = smooth(3.1, 3.5, field(h, w, 300, 0.9, 0.07)) + smooth(3.2, 3.6, field(h, w, 300, 0.9, 11.0))
    colour = mix(colour, rgb('#a59a80'), 0.35 * np.clip(scratch, 0, 1))
    film = 0.16 + 0.12 * smooth(-0.5, 1.6, mid) + 0.25 * np.exp(-rim / 30)
    colour = colour * (1 - film[..., None] * np.array([0.35, 0.55, 0.85]))
    body = np.clip(m['gold'] + m['cream'] + m['red'] + m['foam'] + m['glass'] + m['beer'], 0, 1)
    height = 0.00022 * blur(body, 2.2) + 0.00004 * brush + 0.00025 * cloud - 0.00012 * crack - 0.0002 * chip + 0.00001 * grain
    rough = 0.34 + 0.05 * mid + 0.05 * cloud + 0.05 * body + 0.3 * chip + 0.15 * np.exp(-rim / 30) + 0.04 * grain

    def down(a, s=2048):
        im = [Image.fromarray(a[..., i].astype(np.float32)).resize((s, round(s * h / w)), Image.LANCZOS) for i in range(a.shape[2])]
        return np.stack([np.asarray(i) for i in im], -1).astype(float)
    colour, extra = down(colour), down(np.stack([height * 1000, rough], -1))
    return save('sign', colour, extra[..., 0] / 1000, extra[..., 1], 2048 / 1.36, (88, 84))


# ---- the sheet of prints ----
SHEET = 2048
CREAM, INK, RED, YELLOW = '#f3ead2', '#231a14', '#b3231b', '#f0bd2f'


def new(w, h, fill=None):
    im = Image.new('RGBA', (w * 2, h * 2), fill or (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def arc_text(im, s, f, fill, cx, cy, r, spread):
    """Letters along the top of a circle, `spread` radians in all."""
    widths = [f.getlength(c) for c in s]
    total, x = sum(widths), 0
    for c, w in zip(s, widths):
        a = ((x + w / 2) / total - 0.5) * spread
        x += w
        g = Image.new('RGBA', (int(f.size * 2), int(f.size * 2)), (0, 0, 0, 0))
        ImageDraw.Draw(g).text((f.size, f.size), c, font=f, fill=fill, anchor='mm')
        g = g.rotate(-np.degrees(a), Image.BICUBIC)
        im.alpha_composite(g, (int(cx + r * np.sin(a) - f.size), int(cy - r * np.cos(a) - f.size)))


def crate(kind):
    im, d = new(512, 320)
    if kind == 'brahma':
        ink = '#f5efe2'
        text(d, (512, 170), 'cerveja', font(BRUSH, 110), ink)
        t = Image.new('RGBA', im.size, (0, 0, 0, 0))
        text(ImageDraw.Draw(t), (512, 330), 'BRAHMA', font(SLAB, 200), ink, 2)
        im.alpha_composite(t.transform(t.size, Image.AFFINE, (1, 0.16, -48, 0.05, 1, -22), Image.BICUBIC))
        stroke(d, bend((130, 500), (380, 590), (640, 560), (900, 440)), ink, 6, 30)
        d.arc((70, 60, 954, 640), 200, 340, fill=ink, width=10)
    elif kind == 'antarctica':
        ink = '#f5efe2'
        text(d, (512, 96), 'ANTARCTICA', font(SLAB, 142), ink, 4)
        for s in (-1, 1):
            for i in range(9):  # laurel
                a = -0.55 + i * 0.24
                x, y = 512 + s * 176 * np.cos(a), 400 + 176 * np.sin(a)
                leaf = Image.new('RGBA', (120, 120), (0, 0, 0, 0))
                ImageDraw.Draw(leaf).ellipse((44, 14, 76, 106), fill=ink)
                leaf = leaf.rotate(-np.degrees(s * (a + 0.5)) , Image.BICUBIC)
                im.alpha_composite(leaf, (int(x - 60), int(y - 60)))
            d.ellipse((512 + s * 46 - 40, 300, 512 + s * 46 + 40, 500), fill=ink)  # the two penguins
            d.ellipse((512 + s * 40 - 30, 254, 512 + s * 40 + 30, 330), fill=ink)
            d.polygon([(512 + s * 12, 286), (512 + s * 2, 296), (512 + s * 14, 302)], fill=ink)
            d.ellipse((512 + s * 40 - 21, 330, 512 + s * 40 + 17, 484), fill=(0, 0, 0, 0))
    elif kind == 'skol':
        d.ellipse((150, 70, 874, 570), fill='#b8271c')
        d.ellipse((172, 88, 852, 552), outline=YELLOW, width=9)
        text(d, (506, 310), 'Skol', font(SCRIPT, 310), YELLOW)
    else:
        text(d, (512, 200), 'Dell Bar', font(SCRIPT, 230), '#a3241b')
        stroke(d, bend((180, 330), (400, 380), (640, 370), (860, 310)), '#a3241b', 4, 20)
        text(d, (512, 470), 'RECIFE · PE', font(SLAB, 92), '#a3241b', 8)
    # worn ink
    n = field(im.height, im.width, 60, 1.3) + 0.5 * field(im.height, im.width, 6, 0.4)
    a = np.asarray(im.getchannel('A'), float) * (1 - 0.92 * smooth(1.35, 1.7, n)) * (0.88 + 0.06 * n.clip(-1, 1))
    im.putalpha(Image.fromarray(a.clip(0, 255).astype(np.uint8)))
    return im


def header():
    y, x = np.mgrid[0:600, 0:2048]
    glow = np.exp(-(((x - 1024) / 900) ** 2 + ((y - 300) / 330) ** 2))
    base = rgb('#7d0f0c') * (1 - glow[..., None]) + rgb('#d9301f') * glow[..., None]
    base = base * (1 + 0.04 * field(600, 2048, 200, 1.8))[..., None]
    im = Image.fromarray((base.clip(0, 1) * 255).astype(np.uint8)).convert('RGBA')
    d = ImageDraw.Draw(im)
    f = font(BRUSH, 330)
    for dx, dy, c in ((8, 12, '#5c0906'), (0, 0, '#fbe9bd')):
        text(d, (1024 + dx, 262 + dy), 'Cerveja Gelada', f, c)
    stroke(d, bend((420, 470), (800, 545), (1300, 520), (1660, 420)), '#fbe9bd', 4, 20)
    return im


LABELS = {
    'caramelo': ('#f1e2bd', '#8a3a17', '#d98a2b', 'Caramelo', 'PURO MALTE'),
    'frevo': ('#d9601f', '#fbe7b8', '#8f2413', 'Frevo', 'LAGER'),
    'recife': ('#eef1ec', '#1c4f86', '#c0392b', 'Recife', 'PILSEN'),
    'pingado': ('#e9b43a', '#4b1d0d', '#f6e6b8', 'Pingado', 'BOCK'),
    'maria': ('#efe6df', '#b2345c', '#d9738f', 'Maria', 'WEISS'),
}


def label(kind):
    """384 x 384: the body label fills the lower three fifths, the neck band the top."""
    paper, ink, accent, name, sort = LABELS[kind]
    im, d = new(384, 384)
    d.rounded_rectangle((6, 306, 762, 762), radius=46, fill=paper)
    d.rounded_rectangle((26, 326, 742, 742), radius=34, outline=ink, width=8)
    d.ellipse((234, 306 + 34, 534, 306 + 250), fill=accent)
    d.ellipse((246, 306 + 46, 522, 306 + 238), outline=paper, width=8)
    # an ear of barley in the medallion
    for i in range(6):
        for s in (-1, 1):
            d.ellipse((384 + s * 24 - 13, 368 + i * 27, 384 + s * 24 + 13, 368 + i * 27 + 36), fill=paper)
    d.rectangle((381, 372, 387, 540), fill=paper)
    d.polygon([(40, 520), (728, 520), (728, 650), (40, 650)], fill=ink)
    text(d, (384, 580), name, font(SCRIPT, 136), paper)
    text(d, (384, 696), sort + ' · 600 ML', font(SLAB, 48), ink, 3)
    d.rounded_rectangle((60, 20, 708, 210), radius=30, fill=paper)
    d.rounded_rectangle((74, 34, 694, 196), radius=22, outline=ink, width=6)
    text(d, (384, 112), name, font(SCRIPT, 104), ink)
    return im


def sauce():
    im, d = new(256, 256)
    d.rounded_rectangle((4, 4, 508, 508), radius=18, fill='#efc02b')
    d.rectangle((4, 330, 508, 440), fill='#b3231b')
    text(d, (256, 74), 'PIMENTA', font(BERNARD, 116), '#8e1a14')
    text(d, (256, 386), 'DA BOA', font(BERNARD, 112), '#f8e7a8')
    stroke(d, bend((120, 160), (180, 290), (320, 320), (420, 210)), '#b3231b', 46, 6)
    stroke(d, bend((112, 168), (96, 150), (96, 140), (110, 126)), '#2d5a26', 14, 9)
    text(d, (256, 474), 'MALAGUETA · 150 ML', font(SANS, 34), '#5c2a10')
    return im


def cover(i):
    im, d = new(288, 384, ['#1d3b46', '#d8cdb8', '#b5512c'][i])
    w, h = im.size
    if i == 0:
        for k in range(9):
            d.arc((60 + k * 26, 230 + k * 26, 516 - k * 26 + 60, 686 - k * 26), 0, 360, fill='#e9c46a' if k % 2 else '#7fb0ab', width=9)
    elif i == 1:
        for k in range(7):
            d.rectangle((70 + k * 64, 640 - 60 * ((k * 3) % 5) - 90, 116 + k * 64, 680), fill=['#c0452b', '#25584f', '#22384a'][k % 3])
    else:
        d.ellipse((130, 260, 446, 576), fill='#f0d79a')
        d.polygon([(0, 640), (200, 440), (330, 560), (470, 420), (576, 520), (576, 768), (0, 768)], fill='#5a2415')
    text(d, (w / 2, 96), ['SISTEMAS', 'CASA', 'RECIFE'][i], font([DECO, SLAB, BERNARD][i], [104, 150, 150][i]), ['#f3ead2', '#22384a', '#f8ecd0'][i])
    text(d, (w / 2, 178), ['arquitetura crítica', 'luz, madeira, concreto', 'cidade e memória'][i], font('georgiai.ttf', 38), ['#d8cdb8', '#6b5b45', '#f0d79a'][i])
    return im


def prints():
    items = {f'crate_{k}': crate(k) for k in ('brahma', 'antarctica', 'skol', 'dell')}
    items['header'] = header()
    items |= {f'label_{k}': label(k) for k in LABELS}
    items['sauce'] = sauce()
    items |= {f'cover_{i}': cover(i) for i in range(3)}
    page = Image.new('RGBA', (SHEET, SHEET), (0, 0, 0, 0))
    rects, x, y, row = {}, 4, 4, 0
    first = lambda k: 0 if k[0] in 'ls' else 1 if k[:2] == 'co' or k in ('crate_brahma', 'crate_antarctica') else 2
    for name, im in sorted(items.items(), key=lambda kv: first(kv[0])):
        im = im.resize((int(im.width * 0.45), int(im.height * 0.45)), Image.LANCZOS)
        if x + im.width + 4 > SHEET:
            x, y, row = 4, y + row + 8, 0
        page.paste(im, (x, y))
        rects[name] = [x, y, im.width, im.height]
        x, row = x + im.width + 8, max(row, im.height)
    used = 1 << int(np.ceil(np.log2(y + row + 4)))
    page = page.crop((0, 0, SHEET, used))
    # carry colour out under the transparent parts, so edges don't darken in the smaller mips
    a = np.asarray(page).astype(float)
    solid = a[..., 3:] / 255
    spread, weight = a[..., :3] * solid, solid
    for s in (2, 6, 18):
        spread, weight = spread + blur(a[..., :3] * solid, s) * 0.01, weight + blur(solid, s) * 0.01
    a[..., :3] = np.where(solid > 0.02, a[..., :3], spread / np.maximum(weight, 1e-6))
    page = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
    page.save(OUT / 'prints.webp', quality=86, method=6, exact=True)
    uv = {k: [round(v, 5) for v in (x / SHEET, 1 - (y + h) / used, w / SHEET, h / used)] for k, (x, y, w, h) in rects.items()}
    (OUT / 'prints.json').write_text(json.dumps(uv, indent=1) + '\n')
    print('prints:', SHEET, used, (OUT / 'prints.webp').stat().st_size // 1024, 'KB')
    return page


if __name__ == '__main__':
    args = sys.argv[1:]
    sheet = args[args.index('--sheet') + 1] if '--sheet' in args else None
    if not sheet or 'sign' in args:
        page, _ = sign()
        if sheet:
            page.save(sheet + '-sign.png')
    if not sheet or 'prints' in args:
        page = prints()
        if sheet:
            back = Image.new('RGBA', page.size, '#5d6a72')
            back.alpha_composite(page)
            back.save(sheet + '-prints.png')
