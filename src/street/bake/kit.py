"""Building blocks for the façades of Rua da Aurora: walls with openings, mouldings, columns, railings.

Everything is in the site's axes and in metres: x runs north along the street, y up, z towards the river, and the
façades' wall is z = 0. A Kit gathers triangles by material; `to_object` hands them to Blender, whose axes are (x, -z, y).

Vertices are shared only where the surface is meant to look round, so plain smooth shading gives hard edges too.
"""
import math
import numpy as np
import bpy
from mathutils.geometry import delaunay_2d_cdt

SOFT = math.cos(math.radians(38))  # sharper turns than this are hard edges


def points(p):
    return np.asarray(p, float)


def arc(cx, cy, r, a0, a1, n):
    a = np.radians(np.linspace(a0, a1, n + 1))
    return np.stack([cx + r * np.cos(a), cy + r * np.sin(a)], 1)


def opening(cx, y0, spring, half, rise, n=14):
    """Outline of a door or window from bottom left, over the top, to bottom right. `rise` 0 is a flat lintel,
    `half` a round arch, anything between a segment of a circle."""
    if rise <= 0:
        top = points([(cx - half, spring), (cx + half, spring)])
    elif rise > half:  # stilted: an ellipse
        a = np.radians(np.linspace(180, 0, n + 1))
        top = np.stack([cx + half * np.cos(a), spring + rise * np.sin(a)], 1)
    else:
        r = (half * half + rise * rise) / (2 * rise)
        a = math.degrees(math.asin(min(1, half / r)))
        if rise > half - 1e-6:
            a = 90
        top = arc(cx, spring + rise - r, r, 90 + a, 90 - a, n)
    return np.vstack([[(cx - half, y0)], top, [(cx + half, y0)]])


def resample(path, cell, closed=False):
    """Splits long segments so that none is longer than `cell`."""
    p = points(path)
    q = np.vstack([p, p[:1]]) if closed else p
    out = []
    for a, b in zip(q[:-1], q[1:]):
        n = max(1, int(math.ceil(np.linalg.norm(b - a) / cell - 1e-6)))
        out += [a + (b - a) * k / n for k in range(n)]
    if not closed:
        out.append(q[-1])
    return np.array(out)


def inside(poly, p):
    x, y = p[:, 0], p[:, 1]
    a, b = poly, np.roll(poly, -1, 0)
    hit = np.zeros(len(p), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        if y0 == y1:
            continue
        hit ^= ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return hit


def runs(path, closed=False):
    """Index ranges of a path between its hard corners."""
    n = len(path)
    if n < 3:
        return [list(range(n))]
    d = np.diff(np.vstack([path, path[:1]]) if closed else path, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    if closed:
        hard = [i for i in range(n) if d[i - 1] @ d[i] < SOFT]
        if not hard:
            return [list(range(n)) + [0]]
        return [[k % n for k in range(a, b + 1)] for a, b in zip(hard, hard[1:] + [hard[0] + n])]
    hard = [0] + [i for i in range(1, n - 1) if d[i - 1] @ d[i] < SOFT] + [n - 1]
    return [list(range(a, b + 1)) for a, b in zip(hard[:-1], hard[1:])]


class Kit:
    def __init__(self):
        self.parts = {}
        self.shift = np.zeros(3)

    def add(self, mat, verts, faces):
        verts = points(verts) + self.shift
        v, f, count = self.parts.setdefault(mat, ([], [], [0]))
        v.append(verts)
        f += [tuple(int(i) + count[0] for i in face) for face in faces]
        count[0] += len(verts)

    def grid(self, mat, g):
        """A sheet of quads through an (n, m, 3) grid; its front is n-direction × m-direction."""
        n, m = g.shape[:2]
        k = np.arange(n * m).reshape(n, m)
        self.add(mat, g.reshape(-1, 3), np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]], -1).reshape(-1, 4))

    def wall(self, mat, outline, holes=(), z=0.0, cell=0.3, lines=(), back=False):
        """A flat wall facing the river, with holes, finely divided so that it can carry light per vertex.
        `lines` are extra polylines the mesh must follow: the outlines of what is applied on it."""
        rings = [resample(outline, cell, True)] + [resample(h, cell, True) for h in holes]
        verts, edges = [], []
        for ring in rings:
            k = len(verts)
            verts += [tuple(p) for p in ring]
            edges += [(k + i, k + (i + 1) % len(ring)) for i in range(len(ring))]
        for line in lines:
            line = resample(line, cell)
            k = len(verts)
            verts += [tuple(p) for p in line]
            edges += [(k + i, k + i + 1) for i in range(len(line) - 1)]
        fixed = np.array(verts)
        lo, hi = rings[0].min(0), rings[0].max(0)
        nx, ny = max(1, int((hi[0] - lo[0]) / cell)), max(1, int((hi[1] - lo[1]) / (cell * 0.87)))
        gx, gy = np.meshgrid(np.arange(nx + 1), np.arange(ny + 1))
        p = np.stack([lo[0] + (gx + 0.5 * (gy % 2)) * (hi[0] - lo[0]) / nx, lo[1] + gy * (hi[1] - lo[1]) / ny], -1).reshape(-1, 2)
        keep = inside(rings[0], p)
        for h in rings[1:]:
            keep &= ~inside(h, p)
        p = p[keep]
        if len(p):
            near = np.min(np.linalg.norm(p[:, None] - fixed[None], axis=-1), axis=1) if len(p) * len(fixed) < 4e7 else np.concatenate([np.min(np.linalg.norm(q[:, None] - fixed[None], axis=-1), axis=1) for q in np.array_split(p, 20)])
            p = p[near > cell * 0.5]
        v2, _, tris, *_ = delaunay_2d_cdt([tuple(map(float, q)) for q in np.vstack([fixed, p])], edges, [], 0, 1e-5)
        v2 = np.array([tuple(q) for q in v2])
        tris = np.array([t for t in tris])
        mid = v2[tris].mean(1)
        keep = inside(rings[0], mid)
        for h in rings[1:]:
            keep &= ~inside(h, mid)
        tris = tris[keep]
        a, b, c = v2[tris[:, 0]], v2[tris[:, 1]], v2[tris[:, 2]]
        area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
        tris = tris[np.abs(area) > 1e-7]
        area = area[np.abs(area) > 1e-7]
        flip = (area < 0) != back
        tris[flip] = tris[flip][:, ::-1]
        used, tris = np.unique(tris, return_inverse=True)
        v = np.column_stack([v2[used], np.full(len(used), z)])
        self.add(mat, v, tris.reshape(-1, 3))

    def reveal(self, mat, path, z0, z1, closed=False, cell=0.4):
        """The sides of an opening, from z0 back to z1. `path` runs as in opening()."""
        p = resample(path, cell, closed)
        for run in runs(p, closed):
            q = p[run]
            steps = max(1, int(abs(z1 - z0) / 0.45))
            zs = np.linspace(z1, z0, steps + 1)
            g = np.stack([np.column_stack([q, np.full(len(q), z)]) for z in zs], 1)
            self.grid(mat, g)

    def raised(self, mat, outline, z0, z1, cell=0.4):
        """A flat piece standing out of the wall; the outline runs counterclockwise."""
        self.wall(mat, outline, z=z1, cell=cell)
        self.reveal(mat, outline, z1, z0, closed=True, cell=cell)

    def mould(self, mat, path, profile, closed=False, z=0.0, cell=0.35, caps=True):
        """Runs a profile of (offset to the left of the path, distance out of the wall) along a path on the façade,
        mitred at the corners. Draw the path left to right and the profile bottom, out, up and back."""
        p = resample(path, cell, closed)
        n = len(p)
        d = np.diff(np.vstack([p, p[:1]]) if closed else p, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        before = d[np.arange(n) - 1] if closed else np.vstack([d[:1], d])
        after = d if closed else np.vstack([d, d[-1:]])
        left = lambda t: np.stack([-t[:, 1], t[:, 0]], 1)
        mitre = left(before) + left(after)
        mitre /= np.maximum((mitre * left(after)).sum(1, keepdims=True), 0.25)
        prof = points(profile)
        out = lambda i, j: np.concatenate([p[i] + mitre[i] * prof[j, 0], [z + prof[j, 1]]])
        for run in runs(p, closed):
            for part in runs(prof):
                self.grid(mat, np.array([[out(i, j) for j in part] for i in run]))
        if caps and not closed:
            for i, side in ((0, True), (n - 1, False)):
                self.cap(mat, np.array([out(i, j) for j in range(len(prof))]), -after[i] if side else after[i])

    def cap(self, mat, ring, facing):
        """Closes a flat polygon given in space; `facing` (x, y) is the way it looks."""
        facing = np.array([facing[0], facing[1], 0.0]) if len(facing) == 2 else points(facing)
        u = np.cross([0, 0, 1.0], facing) if abs(facing[2]) < 0.9 else np.array([1.0, 0, 0])
        u /= np.linalg.norm(u)
        w = np.cross(facing, u)
        flat = [(float(q @ u), float(q @ w)) for q in ring]
        _, _, tris, orig, *_ = delaunay_2d_cdt(flat, [], [list(range(len(flat)))], 1, 1e-6)
        back = [o[0] if o else None for o in orig]
        faces = []
        for t in tris:
            if any(back[i] is None for i in t):
                continue
            t = [back[i] for i in t]
            a, b, c = ring[t[0]], ring[t[1]], ring[t[2]]
            faces.append(t if np.cross(b - a, c - a) @ facing > 0 else t[::-1])
        self.add(mat, ring, faces)

    def block(self, mat, lo, hi, skip='z-', cell=0.6):
        """A box; `skip` lists faces nobody sees, such as 'z- y-'."""
        lo, hi = points(lo), points(hi)
        for axis in range(3):
            for sign in (0, 1):
                if 'xyz'[axis] + '-+'[sign] in skip:
                    continue
                u, v = (axis + 1) % 3, (axis + 2) % 3
                if not sign:
                    u, v = v, u
                nu, nv = (max(1, int(round((hi[k] - lo[k]) / cell))) for k in (u, v))
                g = np.zeros((nu + 1, nv + 1, 3))
                g[..., axis] = (hi if sign else lo)[axis]
                g[..., u] = np.linspace(lo[u], hi[u], nu + 1)[:, None]
                g[..., v] = np.linspace(lo[v], hi[v], nv + 1)[None]
                self.grid(mat, g)

    def tube(self, mat, path, radius, sides=5, closed=False, squash=None, turn=0.0, hard=False):
        """A round bar along a path in space. `squash` (across, up) makes it flat."""
        p = points(path)
        n = len(p)
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0) if closed else np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        up = np.array([0, 0, 1.0]) if abs(t[0] @ [0, 0, 1.0]) < 0.9 else np.array([1.0, 0, 0])
        r = np.broadcast_to(radius, n)
        g = np.zeros((n, sides + 1, 3))
        a = turn - np.linspace(0, 2 * math.pi, sides + 1)
        sx, sy = squash or (1, 1)
        for i in range(n):
            u = np.cross(up, t[i])
            u /= max(np.linalg.norm(u), 1e-9)
            w = np.cross(t[i], u)
            up = w
            g[i] = p[i] + r[i] * (np.cos(a)[:, None] * u * sx + np.sin(a)[:, None] * w * sy)
        if closed:
            g = np.concatenate([g, g[:1]])
        if hard:
            for k in range(sides):
                self.grid(mat, g[:, k:k + 2])
        else:
            m = len(g)
            k = np.arange(m * sides).reshape(m, sides)
            j = (np.arange(sides) + 1) % sides
            self.add(mat, g[:, :-1].reshape(-1, 3), np.stack([k[:-1], k[1:], k[1:, j], k[:-1, j]], -1).reshape(-1, 4))

    def lathe(self, mat, profile, at, sides=12, turn=0.0, half=False):
        """Turns a profile of (radius, height), bottom to top, around a vertical axis at (x, y, z).
        With four sides it is a square post. `half` keeps the side that faces the river."""
        prof = points(profile)
        flat = sides <= 8
        a = np.radians(np.linspace(-180, 0, sides // 2 + 1)) if half else np.linspace(0, 2 * math.pi, sides + 1) + turn
        for part in runs(prof):
            q = prof[part]
            g = np.stack([np.stack([at[0] + q[:, 0] * math.cos(t), at[1] + q[:, 1], at[2] - q[:, 0] * math.sin(t)], 1) for t in a])
            if flat and not half:
                for k in range(len(a) - 1):
                    self.grid(mat, g[k:k + 2])
            else:
                self.grid(mat, g)

    def ribbon(self, mat, centre, across, thick=0.0):
        """A strip along `centre` whose half width vector at each point is `across`; seen from both sides if thick is 0."""
        c, w = points(centre), points(across)
        self.grid(mat, np.stack([c + w, c - w], 1))

    def ball(self, mat, at, r, sides=12, rings=7):
        a = np.linspace(-math.pi / 2, math.pi / 2, rings + 1)
        r = np.broadcast_to(points(r), 3)
        g = np.array([[(at[0] + r[0] * math.cos(b) * math.cos(t), at[1] + r[1] * math.sin(b), at[2] - r[2] * math.cos(b) * math.sin(t)) for b in a]
                      for t in np.linspace(0, 2 * math.pi, sides + 1)])
        self.grid(mat, g)

    def join(self, other, move=(0, 0, 0)):
        for mat, (v, f, _) in other.parts.items():
            self.add(mat, np.vstack(v) + points(move), f)

    def mirrored(self, x):
        """The same pieces on the other side of the vertical plane at x."""
        k = Kit()
        for mat, (v, f, _) in self.parts.items():
            w = np.vstack(v).copy()
            w[:, 0] = 2 * x - w[:, 0]
            k.add(mat, w, [t[::-1] for t in f])
        return k

    def size(self):
        v = np.vstack([np.vstack(p[0]) for p in self.parts.values()])
        return v.min(0), v.max(0), len(v), sum(len(f) - 2 for p in self.parts.values() for f in p[1])

    def to_object(self, name, colours):
        """One mesh with a material slot per part. `colours` are sRGB hex albedos, for the light that bounces."""
        verts, faces, slots = [], [], []
        mesh = bpy.data.meshes.new(name)
        base = 0
        for i, (mat, (v, f, _)) in enumerate(sorted(self.parts.items())):
            v = np.vstack(v)
            verts.append(np.column_stack([v[:, 0], -v[:, 2], v[:, 1]]))
            faces += [tuple(k + base for k in face) for face in f]
            slots += [i] * len(f)
            base += len(v)
            mesh.materials.append(material(mat, colours.get(mat, '#808080')))
        mesh.from_pydata(np.vstack(verts).tolist(), [], faces)
        mesh.polygons.foreach_set('material_index', slots)
        mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
        mesh.update()
        ob = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def linear(code):
    c = np.array([int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def material(name, code):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    tree.nodes.clear()
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    paint = tree.nodes.new('ShaderNodeBsdfDiffuse')
    paint.inputs['Color'].default_value = (*linear(code), 1)
    tree.links.new(paint.outputs[0], out.inputs[0])
    m.diffuse_color = (*linear(code), 1)
    return m
