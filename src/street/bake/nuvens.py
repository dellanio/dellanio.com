"""The clouds of the dawn, followed ray by ray: fair-weather cumulus with flat bases and heads like cauliflowers.

    pip install numba
    sh src/street/bake/run.sh sky.py                        # once: the air they float in
    python src/street/bake/nuvens.py sky                    # all around, 8192 x 2048
    python src/street/bake/nuvens.py window                 # what one sees from the other bank, finer (WINDOW)
    python src/street/bake/nuvens.py proof out.png [seed]   # small and quick

Cycles leaves noise in thin volumes, and taking the noise out took the shape too. This knows only clouds: a ray walks
through the layer and at each step asks how much sun and sky reach that point. After A. Schneider, "The Real-Time
Volumetric Cloudscapes of Horizon Zero Dawn" (2015), and M. Wrenninge et al. for light scattered many times.
Kilometres; x north, y up, z towards the river, as in the scene.
"""
import math
import sys
import time
from pathlib import Path
import numpy as np
from numba import njit, prange

WORK = Path(__file__).resolve().parents[3] / 'blender' / 'aurora'
WINDOW = (-42, 42, 0, 24)  # degrees to the right of the houses, and above the horizon; also in ../sky.js
SUN_HEIGHT, SUN_SIDE = math.radians(13.0), math.radians(38.0)  # as in light.py, where Blender is needed
SUN = (math.cos(SUN_HEIGHT) * math.sin(SUN_SIDE), math.sin(SUN_HEIGHT), math.cos(SUN_HEIGHT) * math.cos(SUN_SIDE))
LIGHT = np.array([5.0, 3.55, 2.05])  # the sun on the houses (../shading.js)
BASE, TOP = 0.95, 3.1
THICK = 62.0  # per kilometre, at the heart of a cloud
FAR = 60.0
CLEARING = 0.15


@njit(cache=True)
def rnd(i, j, k, s):
    h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 16)) * 2246822519) & 0xffffffff
    return ((h ^ (h >> 15)) & 0xffffff) / 16777216.0


@njit(cache=True)
def worley(x, y, z, n, s):
    """1 at scattered points, falling to 0 between them; repeats every n cells."""
    i, j, k = math.floor(x), math.floor(y), math.floor(z)
    best = 9.0
    for a in range(-1, 2):
        for b in range(-1, 2):
            for c in range(-1, 2):
                u, v, w = (i + a) % n, (j + b) % n, (k + c) % n
                dx, dy, dz = i + a + rnd(u, v, w, s) - x, j + b + rnd(u, v, w, s + 1) - y, k + c + rnd(u, v, w, s + 2) - z
                best = min(best, dx * dx + dy * dy + dz * dz)
    return max(0.0, 1.0 - math.sqrt(best))


@njit(cache=True)
def value(x, y, z, n, s):
    i, j, k = math.floor(x), math.floor(y), math.floor(z)
    fx, fy, fz = x - i, y - j, z - k
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    t = 0.0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                t += rnd((i + a) % n, (j + b) % n, (k + c) % n, s) * (fx if a else 1 - fx) * (fy if b else 1 - fy) * (fz if c else 1 - fz)
    return t


@njit(parallel=True, cache=True)
def billows(n, seed, body):
    """Rounded heads crowding each other: for the body of the clouds, or finer, to eat into its surface."""
    out = np.empty((n, n, n), np.float32)
    for a in prange(n):
        for b in range(n):
            for c in range(n):
                x, y, z = a / n, b / n, c / n
                if body:
                    soft, amp, f = 0.0, 0.5, 5
                    for o in range(4):
                        soft += amp * value(x * f, y * f, z * f, f, seed + o)
                        amp, f = amp * 0.5, f * 2
                    out[a, b, c] = 0.36 * soft + 0.86 * (0.52 * worley(x * 5, y * 5, z * 5, 5, seed + 11) + 0.31 * worley(x * 12, y * 12, z * 12, 12, seed + 21) + 0.17 * worley(x * 26, y * 26, z * 26, 26, seed + 31))
                else:
                    out[a, b, c] = 0.58 * worley(x * 7, y * 7, z * 7, 7, seed + 41) + 0.28 * worley(x * 15, y * 15, z * 15, 15, seed + 51) + 0.14 * worley(x * 31, y * 31, z * 31, 31, seed + 61)
    return out


def shapes():
    kept = WORK / 'gomos.npz'  # the same billows for every arrangement
    if not kept.exists():
        np.savez(kept, big=billows(216, 105, True), fine=billows(144, 105, False))
    a = np.load(kept)
    return a['big'], a['fine']


@njit(cache=True, fastmath=True)
def pick(t, x, y, z):
    n = t.shape[0]
    x, y, z = (x - math.floor(x)) * n, (y - math.floor(y)) * n, (z - math.floor(z)) * n
    i, j, k = int(x) % n, int(y) % n, int(z) % n
    fx, fy, fz = x - int(x), y - int(y), z - int(z)
    p, q, r = (i + 1) % n, (j + 1) % n, (k + 1) % n
    return ((t[i, j, k] * (1 - fz) + t[i, j, r] * fz) * (1 - fy) + (t[i, q, k] * (1 - fz) + t[i, q, r] * fz) * fy) * (1 - fx) \
        + ((t[p, j, k] * (1 - fz) + t[p, j, r] * fz) * (1 - fy) + (t[p, q, k] * (1 - fz) + t[p, q, r] * fz) * fy) * fx


@njit(cache=True, fastmath=True)
def cover(x, z, seed, amount):
    """How much cloud this part of the sky holds: gatherings some kilometres wide, with clear lanes between."""
    c = 0.62 * value(x / 7.0 + 31.3, 0.5, z / 7.0 + 17.7, 4096, seed) + 0.38 * value(x / 2.9 + 5.1, 7.5, z / 2.9 + 9.2, 4096, seed + 3)
    return min(1.0, max(0.0, (c - 0.5) * 2.6 + amount))


@njit(cache=True, fastmath=True)
def dense(big, fine, x, y, z, seed, amount, close):
    r = math.sqrt(x * x + z * z) + 1e-6
    amount = amount - 0.0085 * r - CLEARING * max(0.0, -z / r) ** 10 * min(1.0, r / 6.0)  # fewer far away, where they would only be stripes, and behind the houses
    h = (y - BASE) / (TOP - BASE)
    if h <= 0.0 or h >= 1.0:
        return 0.0
    c = cover(x, z, seed, amount)
    if c <= 0.02:
        return 0.0
    tall = 0.3 + 0.7 * c  # where much gathers, it towers
    k = h / tall
    if k >= 1.0:
        return 0.0
    body = min(1.0, h * 30.0) * (1.0 - k * k)
    b = pick(big, x / 4.2, y / 4.2, z / 4.2)
    d = b * (0.42 + 0.58 * body) * min(1.0, body * 4.0) - (0.66 - 0.36 * c) - 0.34 * max(0.0, 1.0 - c / 0.22) ** 2  # thinning out where little gathers, not cut off
    if d <= 0.0:
        return 0.0
    d = min(1.0, d * 7.5)
    if close > 0.0:
        e = 0.55 * pick(fine, x / 0.95 + 0.25 * b, y / 0.95, z / 0.95) + 0.45 * pick(fine, x / 0.23, y / 0.23 + 0.2 * b, z / 0.23)
        eaten = (1.0 - e) if h > 0.04 else 0.5 + 0.5 * e  # round heads; under them, shreds
        eaten = min(0.97, eaten * 0.98 * close)
        d = (d - eaten) / (1.0 - eaten)
    return max(0.0, min(1.0, d * 2.4))


@njit(cache=True, fastmath=True)
def phase(m, g):
    return (1 - g * g) / (4 * math.pi * (1 + g * g - 2 * g * m) ** 1.5)


@njit(parallel=True, cache=True, fastmath=True)
def follow(big, fine, air, left, right, low, high, w, h, rows, seed, amount, spp, light, sun):
    y0, y1 = rows
    out = np.zeros((y1 - y0, w, 3), np.float32)
    ah, aw = air.shape[0], air.shape[1]
    reach = np.array([0.012, 0.028, 0.05, 0.085, 0.14, 0.22, 0.34, 0.52, 0.8, 1.2, 1.8])
    # towards the sun, but not all along one line: shadows with soft edges, as if light seeped in from the sides
    aside = np.array([[0.1, 0.3, -0.2], [-0.4, 0.1, 0.3], [0.3, -0.3, 0.4], [-0.2, 0.5, -0.4], [0.5, 0.2, 0.3], [-0.5, -0.2, -0.3],
                      [0.2, 0.55, 0.4], [-0.35, 0.3, 0.5], [0.55, -0.15, -0.4], [-0.3, 0.45, -0.5], [0.1, 0.2, 0.1]]) * 0.6
    for row in prange(y0, y1):
        for col in range(w):
            for s in range(spp):
                u, v = (col + (s % 2 + rnd(col, row, s, 5)) / 2) / w, (row + (s // 2 % 2 + rnd(col, row, s, 6)) / 2) / h
                az, el = math.radians(left + (right - left) * u), math.radians(high - (high - low) * v)
                dx, dy, dz = math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el)
                # the air behind
                fx, fy = (math.degrees(az) / 360 + 0.5) % 1.0 * aw - 0.5, (1 - math.degrees(el) / 90) * ah - 0.5
                i0, j0 = int(math.floor(fx)), int(max(0, min(ah - 2, math.floor(fy))))
                tx, ty = fx - i0, max(0.0, min(1.0, fy - j0))
                r = g = b = 0.0
                ar, ag, ab = 0.0, 0.0, 0.0
                for q, wt in ((0, 1 - ty), (1, ty)):
                    for p, ws in ((0, 1 - tx), (1, tx)):
                        a = air[j0 + q, (i0 + p) % aw]
                        ar += a[0] * wt * ws; ag += a[1] * wt * ws; ab += a[2] * wt * ws
                clear = 1.0
                if dy > 0.004:
                    # a round earth keeps the far clouds from piling up at the horizon
                    t0, t1 = BASE / (dy + 0.02), min(FAR, TOP / (dy + 0.02))
                    m = dx * sun[0] + dy * sun[1] + dz * sun[2]
                    scatter = np.empty(4)
                    for o in range(4):
                        scatter[o] = 0.72 * phase(m, 0.78 * 0.62 ** o) + 0.28 * phase(m, -0.28 * 0.62 ** o)
                    t, idle = t0 + rnd(col, row, s, 7) * 0.02, 9
                    while t < t1 and clear > 0.012:
                        inside = idle < 5
                        step = (0.012 if inside else 0.05) * (1 + t * 0.08)
                        x, y, z = dx * t, dy * t + t * t * 0.00016, dz * t
                        close = max(0.35, 1.0 - t / 70.0)
                        d = dense(big, fine, x, y, z, seed, amount, close if inside else 0.0)
                        if d <= 0.0:
                            idle += 1
                            t += step
                            continue
                        if not inside:  # go back a little and look closer
                            idle = 0
                            t -= step
                            continue
                        idle = 0
                        depth, before = 0.0, 0.0
                        for q in range(11):
                            f = reach[q]
                            k = (q * 5 + s * 3 + 1) % 11 if s else q  # other ways round in each of the rays that make up a pixel
                            flip = -1.0 if s % 2 else 1.0
                            depth += dense(big, fine, x + (sun[0] + flip * aside[k, 0]) * f, y + (sun[1] + abs(aside[k, 1])) * f, z + (sun[2] + flip * aside[k, 2]) * f, seed, amount, close if q < 5 else 0.0) * (f - before)
                            before = f
                        depth *= THICK
                        lit = 0.0
                        for o in range(4):
                            lit += 0.66 ** o * scatter[o] * math.exp(-depth * 0.36 ** o)
                        # the sky reaches the heads more than the folds between them
                        over = dense(big, fine, x, y + 0.025, z, seed, amount, close) * 0.05 + dense(big, fine, x + 0.02, y + 0.08, z - 0.02, seed, amount, close) * 0.09 + dense(big, fine, x - 0.04, y + 0.22, z + 0.05, seed, amount, 0.0) * 0.2
                        level = min(1.0, max(0.0, (y - BASE) / 1.1))
                        sky = (0.5 + 0.5 * level) * (0.42 + 1.0 * math.exp(-over * THICK * 0.34))
                        edge = 1.0 - 0.55 * math.exp(-d * 5.0)  # light goes straight through a thin edge
                        lr = light[0] * lit * edge * 2.5 + 0.185 * sky + 0.036
                        lg = light[1] * lit * edge * 2.5 + 0.240 * sky + 0.034
                        lb = light[2] * lit * edge * 2.65 + 0.335 * sky + 0.034
                        hold = math.exp(-d * THICK * step)
                        far = math.exp(-t / 28.0)  # and the air in front
                        lr, lg, lb = lr * far + ar * (1 - far), lg * far + ag * (1 - far), lb * far + ab * (1 - far)
                        r += clear * (1 - hold) * lr; g += clear * (1 - hold) * lg; b += clear * (1 - hold) * lb
                        clear *= hold
                        t += step
                out[row - y0, col, 0] += (r + clear * ar) / spp
                out[row - y0, col, 1] += (g + clear * ag) / spp
                out[row - y0, col, 2] += (b + clear * ab) / spp
    return out


SEED, AMOUNT = 8, 0.37


def main(argv):
    air = np.load(WORK / 'air.npy').astype(np.float64)
    seed, amount = int(argv[2]) if len(argv) > 2 else SEED, float(argv[3]) if len(argv) > 3 else AMOUNT
    if argv[0] == 'sky':
        (left, right, low, high), w, h, spp = (-180, 180, 0, 90), 8192, 2048, 4
    elif argv[0] == 'window':
        (left, right, low, high), w, h, spp = WINDOW, 4096, 1170, 4
    else:
        (left, right, low, high), w, h, spp = (-180, 180, 0, 90), 1536, 384, 1
    t = time.time()
    big, fine = shapes()
    out = np.empty((h, w, 3), np.float32)
    for y in range(0, h, 128):  # in strips, to say how far it is
        out[y:y + 128] = follow(big, fine, air, left, right, low, high, w, h, (y, min(h, y + 128)), seed, amount, spp, LIGHT, np.array(SUN))
        if argv[0] != 'proof':
            print(f'{y + 128} of {h}, {time.time() - t:.0f} s', flush=True)
    if argv[0] == 'proof':
        from PIL import Image
        Image.fromarray((np.clip(1 - np.exp(-out * 1.5), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(argv[1])
        print(f'{time.time() - t:.0f} s, mean {out.mean((0, 1)).round(3)}')
    else:
        np.save(WORK / f'{argv[0]}.npy', out.astype(np.float16))


if __name__ == '__main__':
    main(sys.argv[1:])
