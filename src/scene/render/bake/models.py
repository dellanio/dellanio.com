"""Models the pieces copied from the reference photos and writes them to public/models:

    blender -b -P src/scene/render/bake/models.py -- [task_chair|crate|steel|sign_frame|cooler|bar_top ...] [--view folder]

Blender's +Y is the site's -Z. Sizes in metres; UVs in metres too, U along the piece.
"""
import math
import sys
from pathlib import Path
import bpy
import bmesh
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
V = lambda *p: np.array(p, float)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def spline(points, n, closed=False):
    """Catmull-Rom through every column (positions, widths...), evenly spaced along the first three."""
    p = np.array(points, float)
    m = len(p)
    seg = m if closed else m - 1
    out = []
    for s in np.linspace(0, seg, 40 * seg, endpoint=not closed):
        i, t = min(int(s), seg - 1), s - min(int(s), seg - 1)
        at = (lambda k: p[k % m]) if closed else (lambda k: p[min(max(k, 0), m - 1)] if 0 <= k < m else 2 * p[0 if k < 0 else -1] - p[1 if k < 0 else -2])
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.array(out)
    ring = np.vstack([out, out[:1]]) if closed else out
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ring[:, :3], axis=0), axis=1))])
    where = np.linspace(0, d[-1], n, endpoint=not closed)
    return np.stack([np.interp(where, d, ring[:, k]) for k in range(ring.shape[1])], 1)


class Piece:
    """Gathers the parts that share a material into one mesh."""
    def __init__(self):
        self.v, self.f, self.uv = [], [], []

    def add(self, verts, faces, uvs):
        k = len(self.v)
        self.v += [tuple(x) for x in verts]
        self.f += [tuple(i + k for i in f) for f in faces]
        self.uv += uvs

    def sweep(self, path, normal, w, t, closed=False, seg=14, p=3.0, ends=0.0, shift=0.0):
        """A bar of section w x t (superellipse of power p) along a path; `normal` is the way t points.
        `ends` rounds both tips over that length."""
        path = np.asarray(path, float)
        n = len(path)
        w, t = np.broadcast_to(w, n).astype(float).copy(), np.broadcast_to(t, n).astype(float).copy()
        normal = np.broadcast_to(normal, (n, 3)).astype(float)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        if ends:
            extra = [0.0, 0.03, 0.12, 0.3, 0.6]  # more rings where it curves in
            where = np.unique(np.concatenate([d, [e * ends for e in extra], [d[-1] - e * ends for e in extra]]))
            re = lambda a: np.stack([np.interp(where, d, a[:, k]) for k in range(a.shape[1])], 1)
            path, normal, w, t = re(path), re(normal), re(w[:, None])[:, 0], re(t[:, None])[:, 0]
            near = np.clip(np.minimum(where, d[-1] - where) / ends, 0, 1)
            k = np.sqrt(np.maximum(1 - (1 - near) ** 2, 0.0004))
            w, t, d, n = w * k, t * k, where, len(path)
        tangent = unit((np.roll(path, -1, 0) - np.roll(path, 1, 0)) if closed else np.gradient(path, axis=0))
        side = unit(np.cross(tangent, normal))
        up = np.cross(side, tangent)
        a = np.arange(seg) / seg * 2 * np.pi
        c, s = np.cos(a), np.sin(a)
        cx, sy = np.sign(c) * np.abs(c) ** (2 / p), np.sign(s) * np.abs(s) ** (2 / p)
        verts = [path[i] + side[i] * w[i] / 2 * cx[j] + up[i] * t[i] / 2 * sy[j] for i in range(n) for j in range(seg)]
        total = d[-1] + (np.linalg.norm(path[0] - path[-1]) if closed else 0)
        long = np.append(d, total) + shift
        girth = (w.mean() + t.mean()) * 2
        faces, uvs = [], []
        for i in range(n if closed else n - 1):
            for j in range(seg):
                k, l = (i + 1) % n, (j + 1) % seg
                faces.append((i * seg + j, k * seg + j, k * seg + l, i * seg + l))
                uvs.append([(long[i], j / seg * girth), (long[i + 1], j / seg * girth), (long[i + 1], (j + 1) / seg * girth), (long[i], (j + 1) / seg * girth)])
        if not closed:
            for i, order in ((0, range(seg)), (n - 1, range(seg - 1, -1, -1))):
                faces.append(tuple(i * seg + j for j in order))
                uvs.append([(cx[j] * w[i] / 2, sy[j] * t[i] / 2) for j in order])
        self.add(verts, faces, uvs)

    def lathe(self, profile, at=(0, 0, 0), axis=(0, 0, 1), seg=32, warp=None):
        """Turns (radius, height) points; warp(point, radius, height, angle) may push a vertex."""
        axis = unit(V(*axis))
        x = unit(np.cross(axis, V(0, 1, 0) if abs(axis[1]) < 0.9 else V(1, 0, 0)))
        y = np.cross(axis, x)
        verts, m = [], len(profile)
        for r, h in profile:
            for j in range(seg):
                a = 2 * np.pi * j / seg
                q = V(*at) + axis * h + (x * np.cos(a) + y * np.sin(a)) * max(r, 1e-5)
                verts.append(warp(q, r, h, a) if warp else q)
        d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(profile), axis=0).T))])
        faces, uvs = [], []
        for i in range(m - 1):
            for j in range(seg):
                l = (j + 1) % seg
                faces.append((i * seg + j, i * seg + l, (i + 1) * seg + l, (i + 1) * seg + j))
                R = max(r for r, _ in profile) * 2 * np.pi
                uvs.append([(j / seg * R, d[i]), ((j + 1) / seg * R, d[i]), ((j + 1) / seg * R, d[i + 1]), (j / seg * R, d[i + 1])])
        self.add(verts, faces, uvs)

    def grid(self, points, uv, closed=False):
        """rows x columns x 3 points, with their uv."""
        rows, cols = points.shape[:2]
        faces, uvs = [], []
        for i in range(rows - 1):
            for j in range(cols if closed else cols - 1):
                l = (j + 1) % cols
                faces.append((i * cols + j, i * cols + l, (i + 1) * cols + l, (i + 1) * cols + j))
                uvs.append([tuple(uv[i, j]), tuple(uv[i, l]), tuple(uv[i + 1, l]), tuple(uv[i + 1, j])])
        self.add(points.reshape(-1, 3), faces, uvs)

    def blob(self, at, radii, turn=0.0, p=2.4, n=18):
        """A superellipsoid, turned about Y."""
        pts = []
        s = lambda x: np.sign(x) * abs(x) ** (2 / p)
        c, k = math.cos(turn), math.sin(turn)
        for i in range(n // 2 + 1):
            b = -math.pi / 2 + math.pi * i / (n // 2)
            for j in range(n):
                a = 2 * math.pi * j / n
                x, y, z = radii[0] * s(math.cos(b)) * s(math.cos(a)), radii[1] * s(math.cos(b)) * s(math.sin(a)), radii[2] * s(math.sin(b))
                pts.append((at[0] + c * x + k * z, at[1] + y, at[2] - k * x + c * z))
        pts = np.array(pts).reshape(n // 2 + 1, n, 3)
        self.grid(pts, pts[..., [0, 2]], closed=True)

    def mesh(self, name, sharp=38):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        layer = me.uv_layers.new(name='UVMap')
        flat = [c for f in self.uv for c in f]
        layer.data.foreach_set('uv', np.array(flat, np.float32).ravel())
        return finish_mesh(me, sharp)


def finish_mesh(me, sharp=38):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(sharp))
    return me


def put(me, material):
    mat = bpy.data.materials.get(material) or bpy.data.materials.new(material)
    if material not in LOOKS:
        LOOKS[material] = ((0.5, 0.5, 0.5), 0.5, 0)
    colour, rough, metal = LOOKS[material]
    mat.use_nodes = True
    node = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    node.inputs['Base Color'].default_value = (*colour, 1)
    node.inputs['Roughness'].default_value = rough
    node.inputs['Metallic'].default_value = metal
    me.materials.clear()
    me.materials.append(mat)
    ob = bpy.data.objects.new(me.name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


LOOKS = {  # linear colour, roughness, metalness
    'chair_frame': ((0.018, 0.018, 0.019), 0.42, 0), 'chair_pad': ((0.012, 0.012, 0.013), 0.55, 0),
    'chair_net': ((0.06, 0.047, 0.037), 0.75, 0), 'chair_chrome': ((0.75, 0.75, 0.77), 0.16, 1),
    'crate_plastic': ((0.4, 0.03, 0.02), 0.5, 0), 'steel': ((0.6, 0.59, 0.57), 0.3, 1),
    'sign_wood': ((0.12, 0.035, 0.02), 0.5, 0), 'sign_iron': ((0.18, 0.15, 0.11), 0.45, 1), 'sign_brass': ((0.62, 0.42, 0.16), 0.28, 1),
    'sign_lamp': ((1, 0.8, 0.5), 0.5, 0), 'bar_top': ((0.1, 0.03, 0.015), 0.4, 0), 'bar_front': ((0.07, 0.025, 0.014), 0.5, 0),
    'cooler_red': ((0.36, 0.014, 0.012), 0.3, 0), 'cooler_dark': ((0.012, 0.012, 0.013), 0.5, 0), 'cooler_white': ((0.75, 0.78, 0.8), 0.4, 0),
}


def mirror(points):
    """Half an outline, from the middle of one end to the middle of the other, closed on the other side."""
    p = np.array(points, float)
    q = p[-2:0:-1].copy()
    q[:, 0] *= -1
    return np.vstack([p, q])


def task_chair():
    frame, pad, net, chrome = Piece(), Piece(), Piece(), Piece()

    # the back leans away and wraps round the sitter; the lumbar pushes in
    def back(u, v):
        lean = 0.215 + 0.15 * v + 0.24 * v * v - 0.024 * np.exp(-((v - 0.13) / 0.1) ** 2)
        return np.stack([u, -lean + 0.6 * u * u, 0.52 + 0.975 * v], -1)

    def seat(u, w):
        return np.stack([u, w, 0.462 + 0.34 * u * u - 2.0 * np.maximum(w - 0.1, 0) ** 2 + 0.5 * np.maximum(-0.08 - w, 0)], -1)

    def shell(surface, outline, thick, dish, flip):
        o = spline(np.insert(mirror(outline), 2, 0, axis=1), 84, True)
        u, v, w = o[:, 0], o[:, 1], o[:, 3]
        e = 1e-3
        facing = lambda u, v: flip * unit(np.cross(surface(u + e, v) - surface(u - e, v), surface(u, v + e) - surface(u, v - e)))
        path, n = surface(u, v), facing(u, v)
        frame.sweep(path, n, w, thick, True, seg=16, p=2.9)
        # a thin bead on the inside, where the net is clamped
        inward = unit(np.cross(unit(np.roll(path, -1, 0) - np.roll(path, 1, 0)), n))
        inward *= np.sign(((np.mean(path, 0) - path) * inward).sum(1))[:, None]
        frame.sweep(path + inward * (w[:, None] / 2 - 0.001) + n * 0.002, n, 0.007, 0.011, True, seg=8, p=2)
        cu, cv = 0, (v.max() + v.min()) / 2
        rings = []
        for k in np.linspace(0, 1, 11):
            a, b = cu + (u - cu) * k, cv + (v - cv) * k
            rings.append(surface(a, b) - facing(a, b) * dish * (1 - k * k))
        flat = np.stack([np.stack([cu + (u - cu) * k, cv + (v - cv) * k], -1) for k in np.linspace(0, 1, 11)])
        net.grid(np.array(rings), flat, closed=True)

    shell(back, [(0, 0.552, 0.056), (0.1, 0.549, 0.055), (0.17, 0.524, 0.054), (0.206, 0.466, 0.054), (0.208, 0.38, 0.056), (0.19, 0.28, 0.064),
                 (0.174, 0.19, 0.072), (0.177, 0.1, 0.064), (0.186, 0.02, 0.044), (0.165, -0.045, 0.034), (0.09, -0.07, 0.03), (0, -0.075, 0.03)], 0.022, 0.004, 1)
    shell(seat, [(0, 0.246, 0.04), (0.13, 0.244, 0.042), (0.212, 0.212, 0.046), (0.238, 0.13, 0.046), (0.236, 0.0, 0.046), (0.216, -0.11, 0.042),
                 (0.17, -0.168, 0.036), (0.08, -0.188, 0.034), (0, -0.19, 0.034)], 0.026, 0.012, 1)

    for s in (-1, 1):
        out = V(s, 0, 0)
        # upright, with its slot and height knob
        up = spline([(s * 0.216, -0.232, 0.362), (s * 0.221, -0.238, 0.45), (s * 0.222, -0.246, 0.56), (s * 0.216, -0.262, 0.70)], 14)
        frame.sweep(up, out, [0.05] * 8 + [0.048] * 6, 0.028, ends=0.022, p=3.6)
        slot = spline([(s * 0.2355, -0.24, 0.50), (s * 0.2365, -0.243, 0.545), (s * 0.236, -0.25, 0.63)], 6)
        pad.sweep(slot, out, 0.013, 0.004, ends=0.006, seg=10, p=2)
        pad.lathe([(0, 0), (0.024, 0), (0.026, 0.003), (0.026, 0.014), (0.022, 0.019), (0, 0.02)], (s * 0.219, -0.268, 0.6), (s * 0.35, -1, 0), 20)
        # arm: a broad band that dips, then climbs to the pad
        arm = spline([(s * 0.228, -0.245, 0.572), (s * 0.248, -0.19, 0.535), (s * 0.276, -0.115, 0.528), (s * 0.292, -0.045, 0.565), (s * 0.294, -0.005, 0.625), (s * 0.29, 0.005, 0.668)], 26)
        frame.sweep(arm, unit(np.stack([np.full(26, s), np.linspace(-0.5, 0, 26), np.zeros(26)], 1)), np.interp(np.arange(26), [0, 8, 18, 25], [0.06, 0.066, 0.056, 0.074]), 0.024, ends=0.01, p=3.2)
        rest = spline([(s * 0.292, -0.135, 0.674, 0.072), (s * 0.292, -0.07, 0.685, 0.088), (s * 0.288, 0.03, 0.688, 0.092), (s * 0.28, 0.11, 0.679, 0.09), (s * 0.27, 0.165, 0.654, 0.082), (s * 0.264, 0.19, 0.628, 0.07)], 26)
        lift = np.gradient(rest[:, :3], axis=0)
        pad.sweep(rest[:, :3], unit(np.cross(V(1, 0, 0), unit(lift))), rest[:, 3], 0.036, ends=0.034, seg=20, p=2.7)
        # lower bar from the upright to the tilt mechanism, and the seat's side link
        bar = spline([(s * 0.214, -0.236, 0.392), (s * 0.206, -0.17, 0.374), (s * 0.165, -0.07, 0.366), (s * 0.1, 0.0, 0.362), (s * 0.06, 0.05, 0.36)], 20)
        frame.sweep(bar, unit(np.cross(np.gradient(bar, axis=0), V(0, 0, 1))), 0.044, 0.026, ends=0.012, p=3)
        link = spline([(s * 0.222, 0.075, 0.456), (s * 0.206, 0.07, 0.42), (s * 0.176, 0.062, 0.378)], 10)
        frame.sweep(link, out, 0.052, 0.018, ends=0.02, p=2.6)
        pad.lathe([(0, 0), (0.017, 0), (0.019, 0.003), (0.017, 0.007), (0, 0.008)], (s * 0.212, 0.068, 0.408), (s, 0, 0), 18)
        cross = spline([(s * 0.18, 0.062, 0.378), (s * 0.1, 0.055, 0.362), (0, 0.05, 0.356)], 8)
        frame.sweep(cross, (0, 0, 1), 0.036, 0.024, ends=0.01)
        # the two lobes of the lumbar pad
        pad.blob((s * 0.063, -0.262, 0.628), (0.062, 0.02, 0.076), s * 0.3, 2.5, 24)
    yoke = spline([(-0.216, -0.252, 0.6), (-0.12, -0.284, 0.612), (0, -0.29, 0.616), (0.12, -0.284, 0.612), (0.216, -0.252, 0.6)], 22)
    frame.sweep(yoke, (0, 1, 0), 0.03, 0.014, ends=0.01)

    # tilt mechanism with its knob and lever
    box = spline([(0, -0.085, 0.36, 0.12, 0.05), (0, -0.04, 0.354, 0.15, 0.066), (0, 0.05, 0.35, 0.165, 0.072), (0, 0.13, 0.356, 0.13, 0.054), (0, 0.165, 0.362, 0.1, 0.04)], 18)
    frame.sweep(box[:, :3], (0, 0, 1), box[:, 3], box[:, 4], ends=0.02, seg=22, p=3.6)
    ribs = lambda q, r, h, a: q + (0 if r < 0.018 else 1) * (0.0016 * np.cos(9 * a)) * unit(V(0, q[1] - 0.118, q[2] - 0.356))
    pad.lathe([(0.009, 0), (0.009, 0.03), (0.02, 0.032), (0.023, 0.036), (0.023, 0.078), (0.019, 0.083), (0, 0.084)], (-0.075, 0.118, 0.356), (-1, 0, 0), 36, ribs)
    lever = spline([(0.07, 0.1, 0.352), (0.13, 0.115, 0.35), (0.19, 0.13, 0.345), (0.225, 0.137, 0.342)], 12)
    pad.sweep(lever, (0, 0, 1), np.interp(np.arange(12), [0, 6, 11], [0.012, 0.014, 0.03]), 0.009, ends=0.008, seg=10, p=2)

    # column and base
    frame.lathe([(0, 0.336), (0.05, 0.334), (0.048, 0.322), (0.034, 0.314), (0.031, 0.296), (0, 0.295)], seg=28)
    chrome.lathe([(0.0145, 0.19), (0.0145, 0.3)], seg=28)
    frame.lathe([(0.016, 0.206), (0.027, 0.204), (0.0285, 0.2), (0.0285, 0.178), (0.0265, 0.174), (0.0265, 0.13), (0.034, 0.122), (0.047, 0.112), (0.052, 0.098), (0.052, 0.07), (0.046, 0.062), (0, 0.06)], seg=32)
    for i in range(5):
        a = 2 * math.pi * (i + 0.12) / 5
        d, side = V(math.cos(a), math.sin(a), 0), V(-math.sin(a), math.cos(a), 0)
        leg = spline([(*(d * 0.03 + V(0, 0, 0.092)), 0.058, 0.036), (*(d * 0.12 + V(0, 0, 0.088)), 0.05, 0.033), (*(d * 0.22 + V(0, 0, 0.078)), 0.041, 0.028), (*(d * 0.312 + V(0, 0, 0.066)), 0.034, 0.022)], 16)
        frame.sweep(leg[:, :3], (0, 0, 1), leg[:, 3], leg[:, 4], ends=0.014, seg=16, p=3.2)
        hub = d * 0.297 + V(0, 0, 0.029)
        for k in (-1, 1):
            pad.lathe([(0, 0.004), (0.022, 0.004), (0.027, 0.006), (0.029, 0.01), (0.029, 0.017), (0.026, 0.022), (0.012, 0.0235), (0, 0.0235)], hub, side * k, 24)
        frame.lathe([(0, 0.0), (0.011, 0.0), (0.011, 0.03), (0, 0.03)], hub, (0, 0, 1), 12)
    return [put(frame.mesh('frame'), 'chair_frame'), put(pad.mesh('pads'), 'chair_pad'), put(net.mesh('net', 180), 'chair_net'), put(chrome.mesh('column'), 'chair_chrome')]


def slab(size, at=(0, 0, 0), round_=0.0, axis=1):
    """A box as an object, its corners rounded about an axis."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if round_:
        edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized()[axis]) > 0.9]
        bmesh.ops.bevel(bm, geom=edges, offset=round_, segments=4, profile=0.5, affect='EDGES')
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    me = bpy.data.meshes.new('slab')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('slab', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def flatten(ob):
    m = ob.modifiers.new('n', 'WEIGHTED_NORMAL')
    m.keep_sharp = True
    return ob


def rounded(ob, material, width=0.0022, segments=2, name=None):
    """Finishes a carved body: soft edges, UVs in metres and its material."""
    m = ob.modifiers.new('v', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = width, segments, 'ANGLE', math.radians(40)
    carve(ob, [])
    me = ob.data
    bpy.data.objects.remove(ob)
    me.name = name or material
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers[0].data
    for f in me.polygons:  # flat on each face
        k = max(range(3), key=lambda i: abs(f.normal[i]))
        a, b = [(1, 2), (0, 2), (0, 1)][k]
        for l in f.loop_indices:
            c = me.vertices[me.loops[l].vertex_index].co
            uv[l].uv = (c[a], c[b])
    return flatten(put(finish_mesh(me, 30), material))


def carve(body, tools, operation='DIFFERENCE'):
    for t in tools:
        m = body.modifiers.new('b', 'BOOLEAN')
        m.object, m.operation, m.solver = t, operation, 'EXACT'
    depth = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(body.evaluated_get(depth))
    body.modifiers.clear()
    body.data = me
    for t in tools:
        bpy.data.objects.remove(t)


def crate():
    out = []
    for name, x, y, h, low in (('crate', 0.46, 0.36, 0.318, False), ('crate_low', 0.5, 0.38, 0.215, True)):
        body = slab((x, y, h), (0, 0, h / 2), 0.012, 2)
        carve(body, [slab((x + 0.008, y + 0.008, 0.02), (0, 0, h - 0.0101), 0.014, 2)], 'UNION')  # rim
        cuts = [slab((x - 0.026, y - 0.026, h), (0, 0, h / 2 + 0.014), 0.01, 2)]
        top, bottom, side = h - 0.03, 0.03, 0.036
        for s in (-1, 1):
            cuts.append(slab((x - 2 * side, 0.009, top - bottom), (0, s * y / 2, (top + bottom) / 2), 0.006, 1))
            cuts.append(slab((0.009, y - 2 * side, top - bottom), (s * x / 2, 0, (top + bottom) / 2), 0.006, 0))
        for w, axis in ((0.112, 1), (0.1, 0)):  # hand holes, through both walls
            cuts.append(slab((w, y + 0.1, 0.046) if axis == 1 else (x + 0.1, w, 0.046), (0, 0, h - 0.068), 0.012, axis))
        carve(body, cuts)
        ob = rounded(body, 'crate_plastic', name=name)
        ob.name = name
        out.append(ob)
    return out


def cooler():
    """Bottle cooler, 84 x 72 cm and 2.40 m tall, its door on the -Y side (the site's front)."""
    W, front, rear = 0.84, -0.30, 0.36
    body = slab((W, rear - front, 2.36), (0, (front + rear) / 2, 1.22), 0.02, 2)
    carve(body, [slab((0.7, 0.62, 1.62), (0, front + 0.29, 1.21), 0.012, 1), slab((0.7, 0.05, 0.26), (0, front, 2.225), 0.012, 1), slab((0.72, 0.1, 0.29), (0, front, 0.215), 0.012, 1)])
    out = [rounded(body, 'cooler_red', 0.005, 3, 'body')]
    door = slab((0.82, 0.052, 1.70), (0, front - 0.027, 1.21), 0.016, 1)
    carve(door, [slab((0.69, 0.2, 1.57), (0, front, 1.21), 0.014, 1)])
    red = [rounded(door, 'cooler_red', 0.006, 3, 'door')]
    rim = slab((0.79, 0.022, 0.32), (0, front - 0.006, 2.225), 0.016, 1)
    carve(rim, [slab((0.70, 0.2, 0.235), (0, front, 2.225), 0.012, 1)])
    red.append(rounded(rim, 'cooler_red', 0.005, 3, 'rim'))
    for k in range(6):  # louvres
        blade = slab((0.71, 0.008, 0.044), (0, 0, 0))
        blade.rotation_euler = (math.radians(-38), 0, 0)
        blade.location = (0, front + 0.012, 0.095 + k * 0.047)
        bpy.context.view_layer.update()
        blade.data.transform(blade.matrix_world)
        blade.matrix_world.identity()
        red.append(rounded(blade, 'cooler_red', 0.002, 2, f'blade{k}'))
    dark = Piece()
    for x, sign in ((0.345, 1), (-0.345, -1)):  # the rubber round the glass
        dark.sweep([(x - sign * 0.004, front - 0.03, 0.43), (x - sign * 0.004, front - 0.03, 1.99)], (0, -1, 0), 0.014, 0.012, seg=8)
    for z in (0.43, 1.99):
        dark.sweep([(-0.345, front - 0.03, z), (0.345, front - 0.03, z)], (0, -1, 0), 0.014, 0.012, seg=8)
    for x in (-0.34, 0.34):
        for y in (front + 0.06, rear - 0.06):
            dark.lathe([(0, 0), (0.024, 0), (0.026, 0.004), (0.022, 0.012), (0.012, 0.016), (0.012, 0.05), (0, 0.05)], (x, y, 0), seg=16)
    grip = spline([(-0.382, front - 0.05, 1.02), (-0.384, front - 0.085, 1.045), (-0.386, front - 0.096, 1.12), (-0.386, front - 0.096, 1.32), (-0.384, front - 0.085, 1.395), (-0.382, front - 0.05, 1.42)], 26)
    dark.sweep(grip, (1, 0, 0), 0.02, 0.026, ends=0.006, p=2.8)
    out.append(put(dark.mesh('dark'), 'cooler_dark'))
    back = slab((0.74, 0.03, 0.31), (0, front + 0.045, 0.215))  # behind the louvres
    red.append(rounded(back, 'cooler_dark', 0.001, 1, 'vent'))
    liner = [((0.70, 0.01, 1.62), (0, 0.275, 1.21)), ((0.01, 0.56, 1.62), (-0.348, 0.0, 1.21)), ((0.01, 0.56, 1.62), (0.348, 0.0, 1.21)), ((0.70, 0.56, 0.01), (0, 0.0, 0.405)), ((0.70, 0.56, 0.01), (0, 0.0, 2.015))]
    white = [rounded(slab(z, p), 'cooler_white', 0.001, 1, f'liner{i}') for i, (z, p) in enumerate(liner)]
    for i, z in enumerate((0.45, 0.835, 1.22, 1.605)):
        white.append(rounded(slab((0.68, 0.46, 0.010), (0, 0.03, z - 0.005)), 'cooler_white', 0.002, 2, f'shelf{i}'))
        white.append(rounded(slab((0.68, 0.007, 0.034), (0, -0.202, z - 0.004)), 'cooler_white', 0.002, 2, f'rail{i}'))
    for same in (out[:1] + red, white):  # one mesh per material
        dark_ones = [o for o in same if o.data.materials[0].name == 'cooler_dark']
        same = [o for o in same if o not in dark_ones]
        out += join(same) + dark_ones
    return [o for o in dict.fromkeys(out) if o.name in bpy.data.objects]


def join(obs):
    for o in obs:  # keep the weighted normals of each part
        carve(o, [])
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    return [obs[0]]


def bar_top():
    """Three thick boards, the front one with a rounded nose (its top at 1.04), and the
    wide upright planks of the counter below them."""
    p = Piece()
    y = 0.37
    for i, w in enumerate((0.25, 0.26, 0.29)):  # from the wall to the customer
        p.sweep([(x, y - w / 2, 1.004) for x in np.linspace(-2.53, 2.53, 9)], (0, 0, 1), w - 0.0016, 0.072, seg=44, p=7 if i == 2 else 14, ends=0.006, shift=i * 0.37)
        y -= w
    front = Piece()
    rng = np.random.default_rng(8)

    def planks(a, b, at, normal):  # from a to b metres, side by side
        n = round((b - a) / 0.235)
        cuts = np.linspace(a, b, n + 1)
        cuts[1:-1] += rng.uniform(-0.014, 0.014, n - 1)
        for k, (l, r) in enumerate(zip(cuts[:-1], cuts[1:])):
            proud = rng.uniform(-0.0015, 0.0015)
            x, y = at((l + r) / 2)
            path = [(x + normal[0] * proud, y + normal[1] * proud, z) for z in (0.07, 0.5, 0.968)]
            front.sweep(path, normal, r - l - 0.005, 0.024, seg=20, p=9, shift=rng.uniform(0, 7))
    planks(-2.45, 2.45, lambda s: (s, -0.302), (0, -1, 0))
    for side in (-1, 1):
        planks(-0.29, 0.29, lambda s: (side * 2.45, s), (side, 0, 0))
    b = V(2.44, 0.292, 0.45)  # the dark carcass seen through the joints
    corners = [V(x, y, z) * b + V(0, 0, 0.51) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    front.add(corners, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3), (0, 2, 6, 4)], [[(0, 0)] * 4] * 6)
    return [put(p.mesh('top', 30), 'bar_top'), put(front.mesh('front', 30), 'bar_front')]


def steel():
    """The pitcher and the mug on the bar, side by side at the origin and 14 cm to its left."""
    body = Piece()
    H = 0.172

    def lip(q, r, h, a):  # the spout, pulled out of the rim on the -X side
        k = np.exp(-(((a - np.pi + np.pi) % (2 * np.pi) - np.pi) / 0.3) ** 2)
        rise = np.clip((h - 0.128) / (H - 0.128), 0, 1) ** 1.6
        return q + V(-1, 0, 0.16) * 0.026 * k * rise * (r > 0.03)
    # start angle of lathe() points along x = axis x Y = -X
    body.lathe([(0, 0.004), (0.054, 0.004), (0.057, 0.0), (0.0605, 0.001), (0.063, 0.005), (0.0635, 0.011), (0.0612, 0.015), (0.0605, 0.05), (0.058, 0.1), (0.0555, 0.145), (0.0548, 0.157),
                (0.056, 0.161), (0.0552, 0.165), (0.0556, H - 0.002), (0.0572, H), (0.0566, H + 0.0022), (0.0545, H + 0.002), (0.0532, H - 0.001), (0.0528, 0.15), (0.0565, 0.05), (0.057, 0.008), (0, 0.008)], seg=56, warp=lip)
    # lid with a hinge and thumb rest
    body.lathe([(0.0515, H - 0.004), (0.0525, H + 0.001), (0.05, H + 0.0035), (0.036, H + 0.0075), (0.03, H + 0.0115), (0.012, H + 0.0135), (0.0, H + 0.0135)], seg=40)
    body.lathe([(0.005, H + 0.013), (0.004, H + 0.018), (0.0085, H + 0.023), (0.0095, H + 0.027), (0.007, H + 0.031), (0, H + 0.032)], seg=20)
    ear = spline([(0.053, 0, 0.157), (0.072, 0, 0.164), (0.098, 0, 0.155), (0.108, 0, 0.128), (0.1, 0, 0.095), (0.08, 0, 0.067), (0.058, 0, 0.052)], 30)
    out = unit(np.stack([np.gradient(ear, axis=0)[:, 2], np.zeros(30), -np.gradient(ear, axis=0)[:, 0]], 1))
    body.sweep(ear, out, 0.017, 0.006, seg=14, p=2.6, ends=0.004)
    body.sweep(spline([(0.05, 0, H + 0.002), (0.06, 0, H + 0.004), (0.068, 0, H - 0.002)], 6), (0, 0, 1), 0.02, 0.005, ends=0.003, seg=10)

    m = (-0.145, 0.035, 0)
    body.lathe([(0, 0.003), (0.033, 0.003), (0.036, 0.0), (0.0385, 0.002), (0.0395, 0.007), (0.0375, 0.012), (0.0378, 0.07), (0.0372, 0.076), (0.0392, 0.079), (0.04, 0.0815), (0.0385, 0.083), (0.0365, 0.082),
                (0.0358, 0.075), (0.036, 0.008), (0, 0.007)], m, seg=44)
    ear = spline([(0.036, 0, 0.066), (0.052, 0, 0.069), (0.064, 0, 0.058), (0.062, 0, 0.038), (0.05, 0, 0.024), (0.036, 0, 0.02)], 24) + V(*m)
    out = unit(np.stack([np.gradient(ear, axis=0)[:, 2], np.zeros(24), -np.gradient(ear, axis=0)[:, 0]], 1))
    body.sweep(ear, out, 0.012, 0.0045, seg=12, p=2.6, ends=0.003)
    return [put(body.mesh('steel', 50), 'steel')]


def sign_frame():
    """Frame, corner plates and picture lamp round a 1.36 x 0.618 m board; it hangs on y = 0, facing -Y."""
    wood, iron, brass, lamp = Piece(), Piece(), Piece(), Piece()
    W, H, b = 1.36, 0.618, 0.058
    r = 0.045

    def loop(x, z, r, y, n=6):
        pts = []
        for cx, cz, a0 in ((x - r, z - r, 0), (-x + r, z - r, 90), (-x + r, -z + r, 180), (x - r, -z + r, 270)):
            pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), y, cz + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
        return np.array(pts)
    centre = loop(W / 2 + b / 2 - 0.008, H / 2 + b / 2 - 0.008, r, -0.03)
    wood.sweep(centre, (0, -1, 0), b, 0.056, True, seg=20, p=4.2)
    wood.sweep(loop(W / 2 - 0.004, H / 2 - 0.004, 0.018, -0.036), (0, -1, 0), 0.016, 0.02, True, seg=10, p=2)
    # stamped plates over the corners, held by dome-headed nails
    face = -0.0592
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx, cz = W / 2 + b - 0.012, H / 2 + b - 0.012
            P = lambda u, v, y=0.0: V(sx * (cx - u), face - y, sz * (cz - v))
            # an L with scalloped ends, drawn from the outer corner
            edge = [(0.012, 0.0), (0.085, 0.0), (0.098, 0.006), (0.104, 0.02), (0.098, 0.034), (0.088, 0.044), (0.07, 0.046), (0.056, 0.05), (0.05, 0.056), (0.046, 0.07), (0.044, 0.088), (0.034, 0.098), (0.02, 0.104), (0.006, 0.098), (0.0, 0.085), (0.0, 0.012), (0.004, 0.004)]
            ring = spline([(u, v, 0) for u, v in edge], 48, True)[:, :2]
            mid = V(0.03, 0.03)
            rows = []
            for k, y in ((1, -0.004), (1, 0.001), (0.975, 0.0022), (0.9, 0.0022), (0.86, 0.0010), (0.45, 0.0012), (0.0, 0.0014)):
                rows.append([P(*(mid + (q - mid) * k), y) for q in ring])
            flat = np.array([[tuple(mid + (q - mid) * k) for q in ring] for k in (1, 1, 0.975, 0.9, 0.86, 0.45, 0)])
            iron.grid(np.array(rows), flat, closed=True)
            for turn in (0, 1):  # raised scrolls on both arms
                S = lambda u, v: P(v, u, 0.002) if turn else P(u, v, 0.002)
                eye = [(0.066 + 0.0028 * t * math.cos(1.9 * t + 0.6), 0.023 + 0.0028 * t * math.sin(1.9 * t + 0.6)) for t in np.linspace(0.6, 4.6, 26)]
                iron.sweep([S(*q) for q in eye], (0, -1, 0), 0.0034, 0.004, seg=6, p=2, ends=0.002)
                iron.sweep([S(*q[:2]) for q in spline([(0.056, 0.014, 0), (0.044, 0.012, 0), (0.032, 0.018, 0), (0.026, 0.026, 0)], 10)], (0, -1, 0), 0.0036, 0.004, seg=6, p=2, ends=0.002)
            for u, v in ((0.09, 0.02), (0.02, 0.09), (0.017, 0.017)):
                iron.lathe([(0.0062, 0), (0.0058, 0.002), (0.0036, 0.0042), (0, 0.005)], P(u, v, 0.001), (0, -1, 0), 14)
    # picture lamp: a tube slit along the underside, on two bent arms
    z, y, half = H / 2 + b + 0.115, -0.215, 0.53
    tube = [(0.0265 * math.cos(a), 0.0265 * math.sin(a)) for a in np.linspace(math.radians(-52), math.radians(232), 26)]
    inner = [(0.0245 * math.cos(a), 0.0245 * math.sin(a)) for a in np.linspace(math.radians(232), math.radians(-52), 26)]
    section = tube + inner
    turned = math.radians(24)  # the slit looks back at the board
    c, s = math.cos(turned), math.sin(turned)
    section = [(c * q[0] - s * q[1], s * q[0] + c * q[1]) for q in section]
    xs = np.linspace(-half, half, 5)
    shade = np.array([[(x, y + q[0], z + q[1]) for q in section] for x in xs])
    brass.grid(shade, np.stack(np.broadcast_arrays(xs[:, None], np.arange(len(section)) * 0.006), -1), closed=True)
    for e in (-1, 1):
        brass.lathe([(0, 0.0), (0.0285, 0.0), (0.03, 0.002), (0.03, 0.012), (0.028, 0.016), (0.014, 0.021), (0.008, 0.026), (0, 0.027)], (e * (half - 0.004), y, z), (e, 0, 0), 28)
        top = H / 2 + b - 0.02
        arm = spline([(e * 0.3, -0.012, top), (e * 0.3, -0.016, top + 0.06), (e * 0.3, -0.045, top + 0.135), (e * 0.3, -0.11, top + 0.185), (e * 0.3, -0.18, top + 0.182), (e * 0.3, y, z + 0.024)], 30)
        brass.sweep(arm, (1, 0, 0), 0.0125, 0.0125, seg=12, p=2)
        brass.lathe([(0, 0), (0.024, 0), (0.026, 0.003), (0.02, 0.008), (0.009, 0.012), (0, 0.012)], (e * 0.3, -0.012, H / 2 + b - 0.014), (0, 0, 1), 24)
        brass.lathe([(0.0275, -0.011), (0.0292, -0.009), (0.0292, 0.009), (0.0275, 0.011)], (e * 0.3, y, z), (1, 0, 0), 28)
    bulb = [(x, y, z) for x in np.linspace(-half + 0.03, half - 0.03, 9)]
    lamp.sweep(bulb, (0, 0, 1), 0.026, 0.026, seg=12, p=2, ends=0.008)
    return [put(wood.mesh('wood'), 'sign_wood'), put(iron.mesh('iron', 50), 'sign_iron'), put(brass.mesh('brass', 50), 'sign_brass'), put(lamp.mesh('lamp'), 'sign_lamp')]


MAKE = {'task_chair': task_chair, 'crate': crate, 'steel': steel, 'sign_frame': sign_frame, 'cooler': cooler, 'bar_top': bar_top}
VIEW = {  # camera position, target, for --view
    'task_chair': ((1.25, -1.75, 1.35), (0, 0, 0.55)), 'crate': ((0.9, -1.1, 0.75), (0, 0, 0.15)),
    'steel': ((0.12, -0.75, 0.42), (-0.03, 0, 0.08)), 'sign_frame': ((0.75, -1.7, 0.25), (0, 0, 0.06)),
    'cooler': ((1.5, -3.6, 1.7), (0, 0, 1.2)), 'bar_top': ((-1.6, -1.6, 1.7), (-2.0, 0, 1.0)),
}


def view(name, folder):
    scene = bpy.context.scene
    at, to = VIEW[name]
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.location = at
    from mathutils import Vector
    cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    for loc, power in (((2, -2, 3), 160), ((-3, -1, 2), 60), ((0, 3, 2), 60)):
        light = bpy.data.lights.new('l', 'AREA')
        light.energy, light.size = power, 1.5
        ob = bpy.data.objects.new('l', light)
        ob.location = loc
        ob.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(ob)
    scene.world = scene.world or bpy.data.worlds.new('w')
    scene.world.color = (0.25, 0.25, 0.27)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.view_settings.exposure = 1.0
    scene.render.resolution_x, scene.render.resolution_y = 900, 900
    scene.render.filepath = str(Path(folder) / f'm-{name}.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    folder = args[args.index('--view') + 1] if '--view' in args else None
    names = [a for a in args if a in MAKE] or list(MAKE)
    for name in names:
        # only empties the scene: resetting to factory settings would switch off the
        # person's own extensions, and Blender then deletes their Python libraries
        for old in list(bpy.data.objects):
            bpy.data.objects.remove(old)
        made = MAKE[name]()
        for ob in made:
            ob.data.calc_loop_triangles()
            print(name, ob.name, len(ob.data.loop_triangles), 'tris')
        bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models' / f'{name}.glb'), export_format='GLB', export_apply=True,
                                  export_draco_mesh_compression_enable=True, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12)
        if folder:
            if name == 'crate':
                made[1].location.x = 0.6
            view(name, folder)
