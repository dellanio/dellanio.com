"""Checks the finished houses against the measurements in the design document.

    python -I src/street/bake/confere.py [casa5] [casa6] [casa7 ...]

Sizes come from the exported file; openings and columns are counted on the façade's relief as a ray sees it
(houses.py --relief), not on what the script meant to build.
"""
import json
import struct
import sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
WORK = HERE.parents[2] / 'blender' / 'aurora'


def model(name):
    raw = (HERE.parent / 'models' / f'{name}.glb').read_bytes()
    j = json.loads(raw[20:20 + struct.unpack('<I', raw[12:16])[0]])
    parts = {}
    for p in (p for m in j['meshes'] for p in m['primitives']):
        a = j['accessors'][p['attributes']['POSITION']]
        parts[j['materials'][p['material']]['name']] = (np.array(a['min']), np.array(a['max']), a['count'])
    return parts, len(raw)


def runs(name, y, test, narrowest, bridge=0.12):
    """Stretches of the façade at height y where the depth passes the test, joined over gaps shorter than `bridge`."""
    d = np.load(WORK / f'{name}_relief.npz')
    x0, _, x1, top = d['rect']
    h, w = d['depth'].shape
    on = test(d['depth'][int((1 - y / top) * h)])
    m, out, start, last = w / (x1 - x0), [], None, None
    for i in np.flatnonzero(on):
        if start is None or i - last > bridge * m:
            if start is not None:
                out.append((start, last))
            start = i
        last = i
    if start is not None:
        out.append((start, last))
    return [(x0 + a / m, x0 + b / m) for a, b in out if (b - a) / m >= narrowest]


# What the photographs show of the houses modelled after the first two, read off photo 46, or 5 and 8 for houses 1 to 4 (see
# ../NOTAS.md): metres, with x
# from the house's left corner. The photo gives where an opening lies as a share of the façade; the width is the city's.
#   rows   height, centres of the openings there, their width, and True where one looks through a door, metres deep
#   edges  x, a height inside the opening, and its foot and top; behind a balcony the foot that shows is the handrail
PHOTO = {
    'casa7': dict(width=9.2, top=11.86, rows=[(6.4, (1.34, 4.33, 7.30), 1.24, False), (1.5, (1.34, 4.33), 1.24, False), (1.5, (7.30,), 1.1, True)],
                  edges=[(4.33, 6.4, 5.72, 7.71), (1.34, 1.5, 0.69, 2.78), (7.30, 1.5, 0.08, 2.78)], vertices=25_000, weight=450),
    'casa8': dict(width=7.6, top=11.15, rows=[(6.4, (1.19, 3.50, 5.84), 1.32, False), (1.4, (1.16, 3.43, 5.77), 1.26, False)],
                  edges=[(3.40, 6.3, 5.73, 7.59), (1.1, 1.4, 0.79, 2.66), (5.72, 2.4, 0.08, 2.66)], vertices=25_000, weight=450),
    'casa9': dict(width=9.7, top=13.0, rows=[(6.4, (1.16, 3.58, 6.05, 8.51), 1.32, False), (2.3, (1.17, 3.53, 5.99, 8.49), 1.35, False)],
                  edges=[(1.16, 6.4, 5.74, 7.59), (6.0, 6.3, 5.74, 7.59), (1.3, 1.4, 0.07, 2.67), (8.6, 1.4, 0.07, 2.67)], vertices=25_000, weight=450),
    'casa10': dict(width=8.1, top=18.5, rows=[(11.0, (1.75, 4.04, 6.31), 1.19, False), (6.9, (1.76, 4.04, 6.29), 1.21, False), (2.3, (1.74, 4.03, 6.30), 1.2, False)],
                   edges=[(4.03, 11.0, 10.47, 12.34), (4.03, 6.5, 5.61, 8.04), (1.74, 2.0, 0.72, 3.31), (4.03, 2.0, 0.07, 3.31)], vertices=25_000, weight=450),
    'casa11': dict(width=7.7, top=19.9, rows=[(11.2, (1.15, 3.56, 5.98), 1.32, False), (6.4, (1.19, 3.58, 6.01), 1.35, False), (1.5, (1.19, 5.99), 1.35, False), (1.5, (3.58,), 1.3, True)],
                   edges=[(3.56, 11.2, 10.33, 12.3), (3.58, 6.4, 5.6, 7.55), (1.19, 1.5, 0.07, 2.61), (3.58, 1.5, 0.07, 2.61)], vertices=25_000, weight=450),
    'casa4': dict(width=13.1, top=16.1, rows=[(10.4, (1.33, 3.81, 6.36, 8.83, 11.34), 1.27, False), (1.7, (1.28, 3.8, 6.3, 8.8, 11.3), 1.27, False)],
                  edges=[(1.35, 10.4, 9.84, 11.76), (6.35, 1.4, 0.07, 2.46), (8.83, 1.4, 0.62, 2.46), (11.35, 6.0, 5.41, 7.27)], vertices=25_000, weight=450),
    'casa3': dict(width=8.2, top=20.3, rows=[(15.27, (1.55, 4.1, 6.65), 1.0, False), (10.5, (1.55, 4.1, 6.65), 1.2, False), (6.73, (1.55, 4.1, 6.65), 1.2, False), (1.6, (1.55, 4.1, 6.65), 1.2, False)],
                  edges=[(4.1, 14.5, 13.85, 15.85), (4.1, 10.5, 9.8, 11.73), (4.1, 6.0, 5.2, 7.24), (1.55, 1.6, 1.0, 2.97)], vertices=25_000, weight=450),
    'casa2': dict(width=7.7, top=19.0, rows=[(10.6, (1.40, 3.88, 6.38), 1.17, False), (6.0, (1.40, 3.88, 6.38), 1.18, False), (1.4, (2.62,), 4.3, True), (1.4, (6.28,), 1.14, False)],
                  edges=[(3.88, 10.5, 9.85, 11.85), (3.88, 6.2, 5.5, 7.3), (6.28, 1.4, 0.07, 2.52), (3.0, 1.4, 0.02, 2.99)], vertices=25_000, weight=450),
    'casa1': dict(width=8.2, top=14.5, rows=[(10.2, (2.20, 6.15), 0.88, False), (7.1, (1.24, 3.16, 5.10, 7.03), 1.4, False), (4.3, (1.24, 3.16, 5.10, 7.03), 1.4, False), (1.0, (2.10, 5.98), 3.35, False)],
                  edges=[(2.2, 10.2, 9.67, 10.8), (1.3, 7.1, 6.48, 7.79), (3.2, 4.3, 3.69, 5.01), (2.1, 1.0, 0.0, 1.9)], vertices=25_000, weight=450),
    # 25.3 m of straight front, and the corner cut at 45 degrees beyond it
    'casa12': dict(width=27.85, top=17.98, rows=[(7.3, (1.57, 3.79, 7.81, 12.27, 16.82, 21.20, 23.24), 1.37, False), (3.5, (1.57, 3.79, 7.81, 12.27, 16.82, 21.20, 23.24), 1.37, False)],
                   edges=[(1.4, 7.3, 6.36, 8.33), (12.0, 11.5, 10.65, 12.6), (16.6, 3.3, 2.63, 4.27), (7.5, 15.3, 14.63, 15.97)], vertices=45_000, weight=700),
    # The two further north (north.py), measured on three photographs at once: to a few centimetres on the school, which
    # all three show from the front, to a few decimetres on the palace. The door is wider than the windows beside it.
    'ginasio': dict(width=68.3, top=14.37, rows=[(7.3, (2.68, 6.05, 9.44, 12.86, 17.61, 21.37, 25.2, 28.27, 31.24, 34.29, 37.27, 40.31, 43.34, 47.12, 51.16, 55.54, 58.91, 62.3, 65.66), 1.17, False)],
                    edges=[(12.86, 7.3, 6.28, 9.29), (12.86, 2.6, 1.32, 4.17), (34.29, 2.0, 0.3, 4.35)], vertices=46_000, weight=700),
    'palacio': dict(width=35.6, top=39.7, slack=0.4, rows=[(9.8, (2.6, 13.0, 17.8, 22.6, 27.7, 32.55), 2.0, False)], hidden=(7.6,),
                    edges=[(17.7, 9.8, 7.8, 11.66), (17.7, 4.0, 1.2, 6.25)], vertices=46_000, weight=700),
}


# The buildings behind (fundo.py): a part, the axis, its two ends as the photographs or the city's map give them, and how
# far off they may be, all in metres and in the scene's axes. Photo 201 fits to half a metre, 301 with 303 to about one.
BEHIND = {
    'vizinhas': dict(weight=220, parts=[
        ('tower_torre', 0, -92.0, -67.1, 0.5), ('tower_torre', 1, 0, 71.1, 0.7), ('tower_laje', 1, 0, 35.6, 0.5), ('tower_faixas', 0, -86.3, -72.8, 0.5), ('tower_faixas_lado', 1, 0, 46.9, 0.6),
        ('tower_meio', 0, 9.9, 19.0, 0.5), ('tower_meio', 1, 0, 23.6, 0.5), ('tower_amarelo', 0, 71.2, 96.0, 0.5), ('tower_amarelo', 1, 0, 37.5, 0.5)]),
    'fundo': dict(weight=80, parts=[  # the Caeté's parapets start after a pale strip 1.2 m wide at its far corner, which is what the photographs fix
        ('tower_caete', 1, 1.06, 63.9, 1.0), ('tower_caete', 2, -68.6 + 1.2 * 0.978, -27.4, 1.0), ('tower_rosa_cinza', 0, 239.9, 247.4, 0.5), ('tower_rosa_topo', 1, 0, 25.5, 0.5), ('tower_bege', 0, 308.8, 318.8, 0.5), ('tower_bege', 1, 0, 36.7, 0.7),
        ('tower_branco', 0, 322.9, 332.8, 0.5), ('tower_cinza', 0, 214.3, 223.4, 0.5)]),
}


def check_behind(name):
    parts, size = model(name)
    row = []
    for part, axis, low, high, near in BEHIND[name]['parts']:
        a, b = parts[part][0][axis], parts[part][1][axis]
        row.append((f'{part}, eixo {"xyz"[axis]}', f'{a:.1f} a {b:.1f}', f'{low} a {high} ± {near}', abs(a - low) <= near and abs(b - high) <= near))
    if name == 'fundo':  # the abandoned building stays out: nothing stands in its place behind the pediment
        there = [part for part, (a, b, _) in parts.items() if a[0] < 292 and b[0] > 281]
        row.append(('no lugar do abandonado', ' '.join(there) or 'nada', 'só peças que servem a vários prédios', all(p in ('tower_claro', 'tower_escuro', 'tower_ar') for p in there)))
    row.append(('tamanho em KB', size // 1024, f"até {BEHIND[name]['weight']}", size // 1024 <= BEHIND[name]['weight']))
    print(name)
    for what, got, expected, ok in row:
        print(f'  {"certo " if ok else "ERRADO"} {what}: {got} (esperado {expected})')
    return all(r[3] for r in row)


def edges(name, x, y):
    """Foot and top of the opening around the point (x, y) of the façade."""
    d = np.load(WORK / f'{name}_relief.npz')
    x0, _, x1, top = d['rect']
    h, w = d['depth'].shape
    on = d['depth'][:, int(x / (x1 - x0) * w)] < -0.025
    i = j = int((1 - y / top) * h)
    while i and on[i - 1]:
        i -= 1
    while j < h - 1 and on[j + 1]:
        j += 1
    return (1 - (j + 1) / h) * top, (1 - i / h) * top


def check_photo(name):
    want, (parts, size) = PHOTO[name], model(name)
    x0 = float(np.load(WORK / f'{name}_relief.npz')['rect'][0])
    size += (HERE.parent / 'maps' / f'{name}_wear.webp').stat().st_size
    vertices, width, top = sum(p[2] for p in parts.values()), parts['wall_side'][1][0] - parts['wall_side'][0][0], max(p[1][1] for p in parts.values())
    row = [('largura', f'{width:.2f}', f"{want['width']} ± {want.get('slack', 0.05)}", abs(width - want['width']) <= want.get('slack', 0.05)), ('ponto mais alto', f'{top:.2f}', f"{want['top']} ± 0,1", abs(top - want['top']) <= 0.1)]
    for y, centres, wide, deep in want['rows']:
        got = runs(name, y, (lambda d: d < -1.4) if deep else (lambda d: (d < -0.025) & (d > -1.4)), 0.7, 0.05)
        got = [r for r in got if not any(abs(sum(r) / 2 - x0 - h) < 0.6 for h in want.get('hidden', ()))]  # what no photograph shows
        at, near = [(a + b) / 2 - x0 for a, b in got], want.get('slack', 0.12)
        fits = len(at) == len(centres) and all(abs(a - b) <= near for a, b in zip(at, centres)) and all(abs(b - a - wide) <= 0.12 for a, b in got)
        row.append((f'{"portas" if deep else "janelas"} a {y} m do chão', ' '.join(f'{a:.2f}' for a in at) + ' largura ' + ' '.join(f'{b - a:.2f}' for a, b in got), f'{" ".join(f"{c:.2f}" for c in centres)} largura {wide}', fits))
    for x, y, foot, head in want['edges']:
        a, b = edges(name, x, y)
        row.append((f'vão em x = {x}: pé e topo', f'{a:.2f} e {b:.2f}', f'{foot} e {head} ± 0,1', abs(a - foot) <= 0.1 and abs(b - head) <= 0.1))
    row.append(('vértices', vertices, f"até {want['vertices']}", vertices <= want['vertices']))
    row.append(('modelo e desgaste em KB', size // 1024, f"até {want['weight']}", size // 1024 <= want['weight']))
    print(name)
    for what, got, expected, ok in row:
        print(f'  {"certo " if ok else "ERRADO"} {what}: {got} (esperado {expected})')
    return all(r[3] for r in row)


def check(name):
    if name in BEHIND:
        return check_behind(name)
    if name in PHOTO:
        return check_photo(name)
    parts, size = model(name)
    vertices = sum(p[2] for p in parts.values())
    width = parts['wall'][1][0] - parts['wall'][0][0]
    recessed = lambda d: (d < -0.025) & (d > -1.4)
    row = []
    say = lambda what, got, want, ok: row.append((what, got, want, ok))
    if name == 'casa6':
        up = runs(name, 6.9, recessed, 0.6, 0.3)
        # the carriage door is open: through it the ray meets the hall, four metres in
        down = runs(name, 1.95, recessed, 0.6, 0.3)
        door = runs(name, 1.95, lambda d: d < -1.4, 1.0, 0.3)
        say('largura', width, '17,5 ± 0,05', abs(width - 17.5) <= 0.05)
        say('altura dos pináculos', parts['trim'][1][1], '12,15 ± 0,1', abs(parts['trim'][1][1] - 12.15) <= 0.1)
        say('janelas em cima', len(up), 7, len(up) == 7)
        say('janelas embaixo', len(down) - len([d for d in down if any(a - 0.3 < d[0] and d[1] < b + 0.3 for a, b in door)]), 6, None)
        say('porta', len(door), 1, len(door) == 1)
        most, heaviest = 90_000, 900
    else:
        # the middle of the façade stands 22 cm forward: its windows are recessed from there
        ends = [u for u in runs(name, 7.0, recessed, 0.45, 0.3) if not -16.2 < sum(u) / 2 < -4.1]
        middle = [u for u in runs(name, 7.0, lambda d: (d < 0.1) & (d > -1.4), 0.6, 0.1) if -16.2 < sum(u) / 2 < -4.1]
        down = runs(name, 1.7, recessed, 0.6, 0.3)
        columns = runs(name, 6.6, lambda d: d > 0.26, 0.3)
        say('largura', width, '20,3 ± 0,05', abs(width - 20.3) <= 0.05)
        say('altura do frontão', parts['trim'][1][1], '14,3 ± 0,1', abs(parts['trim'][1][1] - 14.3) <= 0.1)
        say('janelas em cima: meio e pontas', f'{len(middle)} + {len(ends)}', '5 + 4', len(middle) == 5 and len(ends) == 4)
        say('vãos embaixo', len(down), 7, len(down) == 7)
        say('colunas', len(columns), 6, len(columns) == 6)
        most, heaviest = 110_000, 1100
    row = [(a, b, c, b == c if ok is None else ok) for a, b, c, ok in row]
    say('vértices', vertices, f'até {most}', vertices <= most)
    say('tamanho em KB', size // 1024, f'até {heaviest}', size // 1024 <= heaviest)
    print(name)
    for what, got, want, ok in row:
        print(f'  {"certo " if ok else "ERRADO"} {what}: {got:.3f} (esperado {want})' if isinstance(got, float) else f'  {"certo " if ok else "ERRADO"} {what}: {got} (esperado {want})')
    return all(r[3] for r in row)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    done = [check(n) for n in sys.argv[1:] or ['casa5', 'casa6', *PHOTO, *BEHIND]]
    sys.exit(0 if all(done) else 1)
