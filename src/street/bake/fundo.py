"""The buildings behind that the photographs show: five behind the row (they go in vizinhas.glb, see ground.py) and five
around the school (fundo.glb, which comes with it).

    sh src/street/bake/run.sh fundo.py [--draft] [--view FOLDER]

Only what changes a building's outline or throws a shade is modelled. Its windows are cut by the site's own calculation
(../shading.js, STREET_TOWER), from the measurements below, which this script writes to ../windows.json. Measurements:
docs/superpowers/specs/2026-12-25-rua-da-aurora-predios-do-fundo-design.md; what no photograph shows is in ../NOTAS.md.
"""
import json
import math
import sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import Kit, points

SCHOOL = 262.0  # as in north.py
REPLACED = {15, 16, 20, 21, 23, 61, 63, 66, 73}  # rows of predios.csv modelled here
ABSENT = {22}  # the abandoned one behind the school's pediment: left out by the owner's choice
LOWER = {26: 19.5, 27: 19.5}  # photo 201 looks right over these two, which the map gives 22 m

COLOURS = {
    'tower_claro': '#C9C4B8', 'tower_escuro': '#4F4A44', 'tower_ar': '#A9A69C',
    # behind the row
    'tower_laje': '#BDB49C', 'tower_laje_alto': '#A39F95', 'tower_faixas': '#3B3027', 'tower_faixas_lado': '#938E9F', 'tower_torre': '#B0956B', 'tower_torre_lado': '#BCA274',
    'tower_varanda': '#3C5548', 'tower_guarda': '#CFCCC2', 'tower_meio': '#D2A58F', 'tower_meio_lado': '#B08A60', 'tower_amarelo': '#CBBB93', 'tower_amarelo_lado': '#8E8674', 'tower_laranja': '#C39A5C',
    # around the school
    'tower_caete': '#7F7A70', 'tower_caete_fita': '#6F6B63', 'tower_rosa_cinza': '#77777A', 'tower_rosa': '#8E4A50', 'tower_rosa_liso': '#8E4C52', 'tower_rosa_lado': '#7E7E80', 'tower_rosa_topo': '#7E7E80',
    'tower_bege': '#B09C62', 'tower_bege_lado': '#A38F58', 'tower_tijolo': '#94533F', 'tower_branco': '#CFC9BC', 'tower_branco_alto': '#857B6B', 'tower_cinza': '#706C73', 'tower_caixa': '#B0452F', 'tower_verde': '#3E5B49',
}


def openings(x0, y0, wide, storey, holes, top, deep=0.22, over=0.3, stained=0.8, sash=0.7, curtains=0.35, boxes=0.0, frames=0.6):
    """How a wall is cut: see STREET_TOWER in ../shading.js. x0 is a place in the scene, along x or z."""
    return {'cell': [round(wide, 3), storey], 'at': [round(x0, 3), round(y0, 3)], 'holes': [[round(float(v), 3) for v in h] for h in holes], 'deep': [deep, over, stained], 'sash': [sash, curtains, boxes, frames], 'top': top}


def blind(top, stained=0.8):
    return openings(0, 0, 9, 3, [], top, stained=stained)


def turned(k, angle, at):
    """The kit turned about the vertical axis by an angle whose sine is given, then taken to `at`."""
    s, c, out = angle, math.sqrt(1 - angle * angle), Kit()
    for mat, (v, f, _) in k.parts.items():
        v = np.vstack(v)
        out.add(mat, np.column_stack([v[:, 0] * c - v[:, 2] * s, v[:, 1], v[:, 0] * s + v[:, 2] * c]) + points(at), f)
    return out


def dish(k, x, y, z, r=0.55):
    k.lathe('tower_ar', [(0.05, 0), (0.05, 0.7)], (x, y, z), 5)
    g = np.array([[(x + q * r * math.cos(t), y + 1.0 + q * r * math.sin(t) * 0.8, z + 0.25 * q * q + q * r * math.sin(t) * 0.6) for q in (0.05, 0.6, 1.0)] for t in np.linspace(0, 2 * math.pi, 11)])
    k.grid('tower_ar', g[:, ::-1])


def air(k, spots, face):
    """Air conditioners in the wall's own frame: `face` 'x' or 'z' is the way it looks, spots are (along, foot, out)."""
    for a, y, out in spots:
        lo, hi = ((out, y, a - 0.37), (out + 0.42, y + 0.5, a + 0.37)) if face == 'x' else ((a - 0.37, y, out), (a + 0.37, y + 0.5, out + 0.42))
        k.block('tower_ar', lo, hi, skip='x-' if face == 'x' else 'z-', cell=9)


# ---- behind the row, in the scene's axes --------------------------------------------------------------------------------

def laje():
    """A slab end on to the street; its long side, turned 8 degrees, has a broad pilaster every 6 m and two windows between."""
    k, top, deep = Kit(), 35.6, 51.0
    k.block('tower_laje', (-15, 0, -deep), (0, top, 0), skip='y- z- x-', cell=6)
    for i in range(9):
        s = 3.15 + 6.07 * i
        k.block('tower_claro', (0, 0, -s - 0.55), (0.22, top + 0.12, -s + 0.55), skip='x- y-', cell=9)
        k.block('tower_claro', (0, 0, -s - 3.2), (0.09, top, -s - 2.87), skip='x- y- y+', cell=9)
        if s + 5.5 < deep:
            k.block('tower_laje_alto', (0, 33.25, -s - 5.5), (0.06, top - 0.15, -s - 0.57), skip='x-', cell=9)
    pick = np.random.default_rng(4)
    air(k, [(-(3.15 + 6.07 * i) + float(pick.choice([-1.2, 1.2])) * 0.4, 31.0 - 2.85 * j, 0.2) for i in range(8) for j in range(6) if pick.random() < 0.45], 'x')
    return turned(k, 0.136, (-81, 0, -76))


def faixas():
    """A blind front, black with mould, under a white parapet; along the north side, white fins between the windows."""
    k, z, back, top = Kit(), -179.0, -216.5, 46.9
    k.block('tower_faixas', (-86.3, 0, back), (-72.8, top - 2.1, z), skip='y- z- x+', cell=6)
    k.grid('tower_faixas_lado', np.array([[(-72.8, y, q) for y in np.linspace(0, top, 9)] for q in np.linspace(z, back, 7)]))
    k.block('tower_claro', (-86.4, top - 2.1, z - 0.3), (-72.8, top, z + 0.06), skip='', cell=6)
    for q in np.linspace(z - 0.3, back + 0.3, 13):
        k.block('tower_claro', (-72.8, 0, q - 0.17), (-72.62, top - 1.6, q + 0.17), skip='x- y-', cell=16)
    k.block('tower_escuro', (-79.6, top, -186), (-76.2, top + 1.7, -182), skip='y- z-', cell=9)
    return k


def torre():
    """The tall ochre one: green verandas set back in the middle, two windows on the left and three on the right."""
    k, x, z, top = Kit(), -92.0, -228.0, 71.1
    k.block('tower_torre', (x, 0, z - 12), (x + 6.9, top, z), skip='y- z- x+', cell=8)
    k.block('tower_torre', (x + 13.7, 0, z - 12), (x + 24.9, top, z), skip='y- z- x- x+', cell=8)
    k.grid('tower_torre_lado', np.array([[(x + 24.9, y, q) for y in np.linspace(0, top, 10)] for q in (z, z - 6, z - 12)]))
    k.block('tower_varanda', (x + 6.9, 0, z - 12), (x + 13.7, top, z - 1.7), skip='y- z- x- x+', cell=8)
    for a, side in ((x + 6.9, 1), (x + 13.7, -1)):  # the cheeks of the recess
        g = np.array([[(a, y, q) for y in np.linspace(0, top, 10)] for q in (z, z - 1.7)])
        k.grid('tower_torre_lado', g if side > 0 else g[:, ::-1])
    k.block('tower_varanda', (x + 10.15, 0, z - 1.7), (x + 10.45, top, z - 0.05), skip='z- y-', cell=20)
    for i in range(25):
        y = 2.0 + 2.83 * i
        if y + 1.1 > top:
            break
        k.block('tower_guarda', (x + 6.95, y - 0.16, z - 1.7), (x + 13.65, y, z - 0.1), skip='z- x- x+', cell=9)
        k.block('tower_guarda', (x + 6.95, y + 0.12, z - 0.14), (x + 13.65, y + 0.95, z - 0.1), skip='z- x- x+', cell=9)
    k.block('tower_claro', (x + 3.4, top, z - 11), (x + 20.5, top + 1.7, z - 1.2), skip='y- z-', cell=9)
    k.block('tower_escuro', (x + 8.6, top + 1.7, z - 9), (x + 16.2, top + 4.3, z - 3), skip='y- z-', cell=9)
    return k


def meio():
    """Small and pink: three broad openings between white pilasters."""
    k, x, z, top = Kit(), 9.9, -115.0, 23.6
    k.block('tower_meio', (x, 0, z - 20), (x + 9.1, top, z), skip='y- z- x+', cell=4)
    k.grid('tower_meio_lado', np.array([[(x + 9.1, y, q) for y in np.linspace(0, top, 6)] for q in (z, z - 7, z - 14, z - 20)]))
    for i in range(4):
        a = x + 0.2 + 2.9 * i
        k.block('tower_claro', (a - 0.2, 0, z), (a + 0.2, top + 0.05, z + 0.32), skip='z- y-', cell=9)
    k.block('tower_branco', (x - 2.7, 0, z - 14), (x, 21.4, z - 1.5), skip='y- z- x+', cell=6)
    k.block('tower_tijolo', (x - 4.4, 0, z - 14), (x - 2.7, 21.5, z - 5), skip='y- z- x+', cell=6)
    return k


def amarelo():
    """Pale yellow and patched, with an orange pier that stands out of the front."""
    k, x, z, top = Kit(), 71.2, -66.0, 37.5
    k.block('tower_amarelo', (x, 0, z - 10), (x + 24.8, top, z), skip='y- z- x-', cell=5)
    k.grid('tower_amarelo_lado', np.array([[(x, y, q) for y in np.linspace(0, top, 8)] for q in (z - 10, z - 5, z)]))
    k.block('tower_laranja', (x + 9.8, 0, z), (x + 11.7, top + 0.1, z + 0.3), skip='z- y-', cell=6)
    air(k, [(x + 14.6, 32.4 - 2.75 * j, z + 0.0) for j in (0, 1, 3, 4, 7)], 'z')
    return k


def row():
    k = Kit()
    for part in (laje, faixas, torre, meio, amarelo):
        k.join(part())
    return k


ROW_WINDOWS = {
    # along z: a pilaster stands every 6.07 m of a wall turned by 8 degrees
    'tower_laje': openings(-76 + 2.92 * 0.991, 0.05, 6.07 * 0.991, 2.85, [(1.33, 2.53, 2.65, 2.85), (3.53, 4.73, 2.65, 2.85), (1.33, 2.53, 0.0, 1.4), (3.53, 4.73, 0.0, 1.4)], 35.6, deep=0.2, stained=0.7, sash=0.6, curtains=0.3, frames=0.35),
    'tower_faixas': blind(44.8, 1.6),
    'tower_faixas_lado': openings(-179.3, 1.65, 36.9 / 12, 3.08, [(0.42, 2.66, 0.7, 2.2)], 46.9, deep=0.08, over=0.3, stained=0.5, sash=0.75, curtains=0.4, boxes=0.18, frames=0.5),
    'tower_torre': openings(-92.0, 2.8 - 0.9, 24.9, 2.83, [(1.3, 3.1, 0.9, 2.3), (3.55, 5.5, 0.9, 2.3), (15.5, 17.1, 0.9, 2.3), (17.75, 20.3, 0.9, 2.3), (21.2, 22.9, 0.9, 2.3)], 71.1, deep=0.18, stained=0.45, sash=0.85, curtains=0.5, boxes=0.06, frames=0.75),
    'tower_torre_lado': openings(-240.0, 1.9, 12.0, 2.83, [(5.4, 6.3, 1.2, 2.1)], 71.1, deep=0.18, stained=0.45, sash=0.9),
    'tower_varanda': openings(-92.0 + 6.9, 2.0, 3.4, 2.83, [(0.35, 3.0, 0.05, 2.25)], 71.1, deep=0.1, over=1.5, stained=0.3, sash=0.9, curtains=0.55, frames=0.7),
    'tower_meio': openings(9.9 + 0.2, 20.44 - 0.95 - 3.08 * 6, 2.9, 3.08, [(0.24, 2.66, 0.95, 2.38)], 23.6, deep=0.3, over=0.5, stained=0.7, sash=0.48, curtains=0.45, frames=0.12),
    'tower_meio_lado': blind(23.6, 1.3),
    'tower_amarelo': openings(71.2, 2.05 - 0.9, 24.8, 2.75, [(1.35, 2.65, 0.9, 2.3), (5.1, 6.45, 0.9, 2.3), (7.75, 9.7, 0.9, 2.3), (11.85, 13.8, 0.9, 2.3), (15.4, 16.8, 0.9, 2.3), (19.9, 21.3, 0.9, 2.3)], 37.5, deep=0.16, stained=0.85, sash=0.42, curtains=0.4, frames=0.85),
    'tower_amarelo_lado': blind(37.5, 1.2), 'tower_laranja': blind(37.5, 0.9), 'tower_laje_alto': blind(35.6, 0.6),
}


# ---- around the school: x from its south corner, as in north.py -----------------------------------------------------------

STOREY, FOOT = 3.09, 2.79  # Edifício Caeté: from one floor to the next, and the foot of the lowest windows


def caete():
    """64 m tall, side on to the river. Concrete parapets stand out at every floor, with a ribbon of windows between them."""
    k, top, long, wide = Kit(), 63.9, 42.0, 14.0
    k.grid('tower_caete_fita', np.array([[(0, y, q) for y in np.linspace(0, top - 0.6, 12)] for q in np.linspace(long, 1.2, 8)]))
    k.grid('tower_claro', np.array([[(x, y, long + 0.3) for y in np.linspace(0, top, 9)] for x in np.linspace(-wide, 0.45, 4)]))
    k.block('tower_claro', (-wide, top - 0.6, 0), (0.0, top, long), skip='y- x+ z- z+', cell=9)
    k.block('tower_claro', (-1.0, 0, 0), (0.75, top + 0.2, 1.2), skip='y- x-', cell=8)
    k.block('tower_claro', (-1.0, 0, long), (0.45, top, long + 0.3), skip='y- x-', cell=8)
    for i in range(21):
        foot = FOOT + STOREY * i
        lo, hi = max(foot - STOREY + 1.36, 0), min(foot, top)
        k.block('tower_caete', (0, lo, 1.2), (0.45, hi if i < 20 else top, long), skip='x- z- z+', cell=6)
    pick = np.random.default_rng(11)
    air(k, [(float(pick.uniform(2.5, long - 1.5)), FOOT + STOREY * int(pick.integers(3, 20)) - 0.62, 0.45) for _ in range(46)], 'x')
    return turned(k, 0.2079, (-94.4, 0, -68.6))


def rosa():
    """Grey, with a tall pink recess in the front and pink panels down the side."""
    k, top, wide, deep, z = Kit(), 25.5, 7.5, 60.0, 0.0
    a, b, head = 2.85, 7.2, 24.1
    k.block('tower_rosa_cinza', (0, 0, -6), (a, top, z), skip='y- z- x+', cell=4)
    k.block('tower_rosa_liso', (a, 0, z - 0.75), (a + 0.01, head, z), skip='y- z- x- z+ y+', cell=8)
    k.block('tower_rosa_topo', (a, head, z - 0.75), (b, top, z), skip='y+ z- x- x+', cell=4)
    k.block('tower_rosa_topo', (b, 0, z - 0.75), (wide, top, z), skip='y- z- x+', cell=8)
    k.grid('tower_rosa', np.array([[(x, y, z - 0.75) for y in np.linspace(0, head, 7)] for x in np.linspace(a, b, 3)]))
    for i in range(8):
        y = 22.5 - 2.97 * i - 1.42
        k.block('tower_rosa_cinza', (a, y - 0.12, z - 0.75), (b, y + 0.06, z - 0.2), skip='z- x- x+', cell=9)
    k.grid('tower_rosa_lado', np.array([[(wide, y, q) for y in np.linspace(0, top, 7)] for q in np.linspace(z, -deep, 13)]))
    for i in range(14):
        for j in range(8):
            q, y = -(2.0 + 4.2 * i), 22.5 - 2.97 * j
            k.grid('tower_rosa_liso', np.array([[(wide + 0.03, v, w) for v in (y - 1.1, y + 1.45)] for w in (q, q - 1.7)]))
    for x, q in ((4.4, -1.5), (7.0, -11), (7.0, -24)):
        dish(k, x, top, q)
    return turned(k, -0.0487, (-22.1, 0, -56.4))


def bege():
    """A blind front before a broader body, and a water tank that opens upwards."""
    k, z = Kit(), -54.4
    k.block('tower_bege', (46.8, 0, z - 3), (56.8, 32.8, z), skip='y- z-', cell=5)
    k.block('tower_bege_lado', (45.6, 0, z - 40), (59.4, 33.8, z - 2.2), skip='y- z-', cell=6)
    for q in (-4.0, -9.0, -14.0, -19.0, -24.0, -29.0):
        k.block('tower_tijolo', (45.45, 0, z + q - 1.1), (45.6, 33.0, z + q), skip='x+ y-', cell=11)
    k.lathe('tower_bege', [(3.0 * 1.414, 33.6), (3.55 * 1.414, 36.7)], (51.1, 0, z - 6.5), 4, turn=math.pi / 4)
    k.block('tower_escuro', (48.3, 33.6, z - 9.2), (53.9, 34.2, z - 3.6), skip='y- z-', cell=9)
    return k


def branco():
    """Low and pale, with ribbons of windows; a stained storey set back on top, and a lower neighbour on the right."""
    k, x, z = Kit(), 60.9, -58.0
    k.block('tower_branco', (x, 0, z - 16), (x + 9.9, 23.7, z), skip='y- z- x-', cell=4)
    k.block('tower_escuro', (x - 1.9, 0, z - 16), (x, 24.3, z - 0.8), skip='y- z- x+', cell=6)
    k.block('tower_branco_alto', (x - 0.9, 23.7, z - 13), (x + 9.3, 26.7, z - 1.4), skip='y- z-', cell=4)
    k.block('tower_branco_alto', (x + 9.9, 0, z - 16), (x + 18.0, 18.6, z - 1), skip='y- z- x-', cell=5)
    k.block('tower_escuro', (x + 10.1, 18.6, z - 10), (x + 12.7, 20.5, z - 3), skip='y- z-', cell=9)
    dish(k, x + 15.2, 18.6, z - 4, 0.9)
    return k


def cinza():
    """Behind the palace: a blind grey wall with a red and a green box on its roof, and a dark one beside it."""
    k, z = Kit(), -59.6
    k.block('tower_cinza', (-47.7, 0, z - 50), (-38.6, 23.7, z), skip='y- z-', cell=5)
    k.block('tower_escuro', (-57.6, 0, z - 50), (-47.7, 22.3, z - 3), skip='y- z- x+', cell=6)
    k.block('tower_caixa', (-57.6, 22.3, z - 50), (-53.0, 24.6, z - 2.7), skip='y- z- x+', cell=9)
    k.block('tower_claro', (-53.0, 22.3, z - 50), (-47.7, 24.4, z - 2.7), skip='y- z-', cell=9)
    k.block('tower_escuro', (-45.0, 23.7, z - 6), (-39.4, 24.9, z - 1), skip='y- z-', cell=9)
    k.block('tower_caixa', (-45.0, 24.9, z - 6), (-39.4, 26.2, z - 1), skip='y- z-', cell=9)
    k.block('tower_verde', (-39.3, 23.7, z - 12), (-36.9, 25.5, z - 2), skip='y- z-', cell=9)
    return k


def north():
    k = Kit()
    for part in (caete, rosa, bege, branco, cinza):
        k.join(part())
    return k


FAR = 0.9782  # the Caeté's wall is laid out along z, from which it is turned by 12 degrees
NORTH_WINDOWS = {
    'tower_caete': blind(63.9, 1.0),
    'tower_caete_fita': openings(-68.6 + 1.2 * FAR, FOOT - 0.4, 2.55 * FAR, STOREY, [(0.05, 2.44, 0.4, 1.78)], 63.9, deep=0.1, over=0.95, stained=0.4, sash=0.6, curtains=0.5, frames=0.95),
    'tower_rosa_cinza': openings(SCHOOL - 22.1, 22.5 - 0.9 - 2.97 * 7, 2.85, 2.97, [(0.75, 1.75, 0.9, 1.95)], 25.5, deep=0.15, stained=1.0, sash=0.5, frames=0.7),
    'tower_rosa': openings(SCHOOL - 22.1 + 2.85, 22.5 - 0.9 - 2.97 * 7, 4.35, 2.97, [(0.15, 2.75, 0.9, 2.0)], 25.5, deep=0.12, over=0.8, stained=0.8, sash=0.62, curtains=0.6, boxes=0.0, frames=0.75),
    'tower_rosa_lado': openings(-56.4, 22.5 - 0.9 - 2.97 * 7, 4.2 * 0.9988, 2.97, [(2.5, 3.9, 0.9, 2.1)], 25.5, deep=0.15, stained=1.0, sash=0.7, boxes=0.1, frames=0.7),
    'tower_rosa_liso': blind(25.5, 0.7), 'tower_rosa_topo': blind(25.5, 0.9),
    'tower_bege': blind(32.8, 0.35),
    'tower_bege_lado': openings(SCHOOL + 45.6, 1.2, 13.8, 3.0, [(0.28, 0.95, 1.1, 2.0)], 33.8, deep=0.2, stained=0.6, sash=0.17, curtains=0.0, frames=0.5),
    'tower_tijolo': blind(33.0, 0.8),
    'tower_branco': openings(SCHOOL + 60.9, 23.7 - 1.0 - 1.5 - 0.7 - 2.8 * 7, 9.9, 2.8, [(0.4, 2.95, 0.7, 2.2), (3.35, 5.3, 0.7, 2.2), (5.75, 9.4, 0.7, 2.2)], 23.7, deep=0.25, stained=0.9, sash=0.85, curtains=0.6, frames=0.8),
    'tower_branco_alto': blind(26.7, 1.5),
    'tower_cinza': blind(23.7, 0.6), 'tower_caixa': blind(26.2, 0.5), 'tower_verde': blind(25.5, 0.4),
}
SHARED = {'tower_claro': blind(60.0, 0.6), 'tower_escuro': blind(60.0, 0.5), 'tower_ar': blind(60.0, 0.2), 'tower_guarda': blind(71.0, 0.3)}
WINDOWS = {'vizinhas': {**ROW_WINDOWS, **{k: SHARED[k] for k in ('tower_claro', 'tower_escuro', 'tower_ar', 'tower_guarda')}, 'tower_tijolo': NORTH_WINDOWS['tower_tijolo'], 'tower_branco': blind(21.4, 0.8)},
           'fundo': {**NORTH_WINDOWS, **{k: SHARED[k] for k in ('tower_claro', 'tower_escuro', 'tower_ar')}}}


def write(path, new):
    """Adds to a file the site and other scripts also use, keeping what they put there."""
    old = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
    path.write_text(json.dumps({**old, **new}, indent=1) + '\n', encoding='utf-8')


def main(argv):
    from light import finish, fresh, front
    from north import neighbours
    write(HERE.parent / 'windows.json', WINDOWS)
    fresh()
    k = north()
    lo, hi, verts, tris = k.size()
    print(f'fundo: {np.round(lo, 1)} to {np.round(hi, 1)}, {verts} vertices, {tris} triangles')
    paints = {m: COLOURS[m] for m in sorted(k.parts)}
    write(HERE.parent / 'paints.json', {'fundo': paints})
    ob = k.to_object('fundo', paints)
    if '--view' in argv:
        front('fundo', argv[argv.index('--view') + 1], lo, hi)
    if '--draft' not in argv:
        finish(ob, HERE.parent / 'models' / 'fundo.glb', int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 256, around=neighbours('fundo'), move=SCHOOL)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
