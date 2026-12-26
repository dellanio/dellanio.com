"""Shapes the clouds of the sky: fair-weather cumulus as volumes that Blender only has to light (see sky.py).

Numbers on a grid instead of noise worked out at each step of each ray: the same time then buys many more rays, and
the edges come out torn instead of smeared. Two grids of the same clouds: fine around the visitor, coarse out to the
horizon. Lengths in kilometres, the visitor at 0, 0, 0 and north, seen from the houses, to the right (as in Blender).
"""
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import openvdb

BASE, TALL = 0.8, 2.2  # where they start, and how much air they have to grow in
NEAR, FAR = 14.0, 46.0  # how far each grid reaches
# size of the lumps, how much they add or take, whether round (lumps with creases between them) or smooth
LUMPS = ((1.5, 0.22, False), (0.78, 0.30, True), (0.40, 0.29, True), (0.20, 0.22, True), (0.10, 0.15, True), (0.05, 0.095, True), (0.032, 0.05, False))


class Noise:
    """Smooth random numbers that depend only on the place, so that both grids agree."""

    def __init__(self, seed, size, reach, high):
        self.size, self.reach = size, reach
        n, m = int(2 * reach / size) + 5, int(high / size) + 5
        self.grid = np.random.default_rng(seed).normal(size=(n, n, m)).astype(np.float32)

    @staticmethod
    def weights(at):
        """Places and weights of a cubic B-spline."""
        i = np.floor(at).astype(np.int64)
        f = (at - i).astype(np.float32)
        return i, np.stack([(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6])

    def __call__(self, x, y, z):
        """On the grid of these three lines, spread evenly around 0 with a deviation of 1."""
        lines = [self.weights(at) for at in ((x + self.reach) / self.size + 1, (y + self.reach) / self.size + 1, z / self.size + 1)]
        a = self.grid[tuple(slice(i.min() - 1, i.max() + 3) for i, _ in lines)]  # the piece it takes
        for axis in (2, 1, 0):
            i, w = lines[axis]
            shape = [1, 1, 1]
            shape[axis] = -1
            a = sum(np.take(a, i - i.min() + k, axis=axis) * w[k].reshape(shape) for k in range(4))
        return a / 0.336  # what is left of the deviation after so much smoothing


def smooth(v, lo, hi):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


class Clouds:
    def __init__(self, seed, cover):
        self.cover = cover
        self.fields = [Noise(seed * 100 + 1, 3.1, FAR + 1, 0.1), Noise(seed * 100 + 2, 1.05, FAR + 1, 0.1)]
        self.lumps = [Noise(seed * 100 + 10 + i, size, FAR + 1 if size > 0.15 else NEAR + 0.5, TALL + 0.2) for i, (size, _, _) in enumerate(LUMPS)]

    def __call__(self, x, y, z, voxel):
        """How thick the cloud is, from 0 to 1. `z` starts at their base."""
        flat = np.zeros(1)
        field = 0.55 * self.fields[0](x, y, flat)[..., 0] + 0.75 * self.fields[1](x, y, flat)[..., 0]
        away = np.hypot(x[:, None], y[None, :])
        # few right above, where one would only see a grey underside
        grow = np.clip((field - self.cover - 1.1 * (1 - smooth(away, 1.6, 5.0))) / 1.5, 0, 1)[..., None]
        if not grow.any():
            return None
        z = z[z < 0.4 + 1.8 * (TALL - 1.3) * grow.max()]
        h = z[None, None, :] - 0.05 - 0.05 * self.fields[1](x, y, flat + 0.05)  # no base is quite level
        top = 0.2 + (TALL - 1.3) * grow
        shape = grow ** 0.6 - 0.6 * np.clip(h / top, 0, 3) ** 1.2 - 0.2
        rise = smooth(h, 0.02, 0.45)  # ragged and level below, heaped above
        lively = (0.55 + 0.45 * rise) * smooth(shape, -0.6, -0.12)  # few crumbs come off
        for noise, (size, much, round_) in zip(self.lumps, LUMPS):
            if size < voxel * 1.9 or (size <= 0.15 and away.max() > NEAR + 0.4):
                continue
            n = noise(x, y, z)
            n = (np.abs(n) - 0.8) * 1.1 if round_ else n
            shape = shape + n * much * lively
        shape = np.where(grow > 0, shape, -1)
        thick = np.clip(shape / 0.32, 0, 1)
        return (thick ** 1.5 * smooth(h, -0.02, 0.13) * (0.55 + 0.45 * rise)).astype(np.float32)


def grid(clouds, voxel, reach, hole, name):
    """An OpenVDB grid of the clouds out to `reach`, but for what the finer one has (`hole`)."""
    out = openvdb.FloatGrid()
    out.name, out.gridClass = name, openvdb.GridClass.FOG_VOLUME
    n, m, step = int(round(reach / voxel)), int(TALL / voxel), 128
    z = (np.arange(m) + 0.5) * voxel

    def block(corner):
        i, j = corner
        a, b = np.arange(i, min(i + step, n)), np.arange(j, min(j + step, n))
        x, y = (a + 0.5) * voxel, (b + 0.5) * voxel
        near = np.hypot(np.abs(x).min() if i * (i + step) > 0 else 0, np.abs(y).min() if j * (j + step) > 0 else 0)
        if near > reach or max(np.abs(x).max(), np.abs(y).max()) < hole:
            return corner, None
        d = clouds(x, y, z, voxel)
        if d is not None and hole:
            d[np.maximum(np.abs(x)[:, None], np.abs(y)[None, :]) < hole] = 0
        return corner, d

    with ThreadPoolExecutor(8) as pool:
        for (i, j), d in pool.map(block, [(i, j) for i in range(-n, n, step) for j in range(-n, n, step)]):
            if d is not None and d.max() > 0:
                out.copyFromArray(d, ijk=(i, j, 0), tolerance=0.004)
    out.transform = openvdb.createLinearTransform([[voxel, 0, 0, 0], [0, voxel, 0, 0], [0, 0, voxel, 0], [voxel / 2, voxel / 2, BASE + voxel / 2, 1]])
    print(f'{name}: {out.activeVoxelCount() / 1e6:.1f} million voxels', flush=True)
    return out


def write(folder, seed, cover, fine=0.016):
    """Writes both grids and gives back their files."""
    clouds, files = Clouds(seed, cover), []
    for name, voxel, reach, hole in (('near', fine, NEAR, 0), ('far', fine * 3.5, FAR, NEAR)):
        path = folder / f'clouds-{name}.vdb'
        openvdb.write(str(path), grids=[grid(clouds, voxel, reach, hole, 'density')])
        files.append(path)
    return files
