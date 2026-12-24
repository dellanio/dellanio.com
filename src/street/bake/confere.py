"""Checks the finished houses against the measurements in the design document.

    python -I src/street/bake/confere.py [casa5] [casa6]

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


def check(name):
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
    done = [check(n) for n in sys.argv[1:] or ['casa5', 'casa6']]
    sys.exit(0 if all(done) else 1)
