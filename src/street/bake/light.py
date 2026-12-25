"""Lights a model with the dawn sky, stores the result per vertex and writes the GLB."""
import math
from pathlib import Path
import numpy as np
import bpy
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
WORK = HERE.parents[2] / 'blender' / 'aurora'  # bulky files between two steps; outside git
SUN_HEIGHT, SUN_SIDE = 13.0, 38.0  # degrees above the horizon, and to the north of straight at the façades


def sun_direction():
    """Towards the sun, in the site's axes."""
    h, s = math.radians(SUN_HEIGHT), math.radians(SUN_SIDE)
    return np.array([math.cos(h) * math.sin(s), math.sin(h), math.cos(h) * math.cos(s)])


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            if any(d.use for d in prefs.devices):
                scene.cycles.device = 'GPU'
                break
        except TypeError:
            pass
    scene.world = bpy.data.worlds.new('sky')
    scene.world.use_nodes = True
    scene.view_settings.view_transform = 'Standard'


def lamp(strength=3.2, colour=(1.0, 0.72, 0.42)):
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy, light.color, light.angle = strength, colour, 0.0093
    ob = bpy.data.objects.new('sun', light)
    x, y, z = sun_direction()
    ob.rotation_euler = Vector((x, -z, y)).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def sky(strength=1.0):
    tree = bpy.context.scene.world.node_tree
    bg = next(n for n in tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.45, 0.55, 0.72, 1)
    bg.inputs['Strength'].default_value = strength


def front(name, folder, lo, hi, pixels=1700):
    """Straight-on view, to lay beside a photograph."""
    scene = bpy.context.scene
    sun = lamp()
    sky(0.7)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type = 'ORTHO'
    w, h = hi[0] - lo[0] + 1, hi[1] - lo[1] + 1
    cam.data.ortho_scale = max(w, h)
    cam.location = ((lo[0] + hi[0]) / 2, -60, (lo[1] + hi[1]) / 2)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = pixels, int(pixels * h / w)
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.filepath = str(Path(folder) / f'{name}.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    bpy.data.objects.remove(sun)


def relief(name, x0, x1, height, width=2048):
    """How far every centimetre of the façade stands out of the wall: tells maps.py where rain runs and dirt gathers."""
    scene = bpy.context.scene
    m = bpy.data.materials.new('relief')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    at, split, glow, out = (t.nodes.new(n) for n in ('ShaderNodeNewGeometry', 'ShaderNodeSeparateXYZ', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial'))
    add = t.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value, add.inputs[2].default_value = -1, 10
    t.links.new(at.outputs['Position'], split.inputs[0])
    t.links.new(split.outputs['Y'], add.inputs[0])
    t.links.new(add.outputs[0], glow.inputs['Strength'])
    t.links.new(glow.outputs[0], out.inputs[0])
    layer = scene.view_layers[0]
    layer.material_override = m
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', max(x1 - x0, height)
    cam.location, cam.rotation_euler = ((x0 + x1) / 2, -60, height / 2), (math.pi / 2, 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    r = scene.render
    r.resolution_x, r.resolution_y = width, int(round(width * height / (x1 - x0)))
    scene.cycles.samples, scene.cycles.use_denoising = 1, False
    r.image_settings.file_format, r.image_settings.color_depth = 'OPEN_EXR', '32'
    WORK.mkdir(parents=True, exist_ok=True)
    r.filepath = str(WORK / f'{name}_relief.exr')
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(r.filepath)
    a = np.empty(len(img.pixels), np.float32)
    img.pixels.foreach_get(a)
    np.savez_compressed(WORK / f'{name}_relief.npz', depth=a.reshape(r.resolution_y, r.resolution_x, 4)[::-1, :, 0] - 10, rect=[x0, 0, x1, height])
    Path(r.filepath).unlink()
    layer.material_override = None
    bpy.data.objects.remove(cam)


TOP = 2.5  # brightest value the stored light can hold (stored as a square root)


# The twelve houses were lit by an earlier sky, with more cloud before the sun: what is lit now must not stand out.
MATCH = (0.64, 0.69, 0.82)


def dawn():
    """The sky the site loads as the world (the smaller copy is plenty here); under the horizon, a dim ground."""
    source = bpy.data.images.load(str(HERE.parent / 'maps' / 'low' / 'sky.webp'))
    w, h = source.size
    top = np.empty(w * h * 4, np.float32)
    source.pixels.foreach_get(top)
    top = top.reshape(h, w, 4)
    e2 = np.clip(top[..., :3], 0, 0.99) ** 2  # eight bits, squeezed by maps.py
    top[..., :3] = 0.6 * e2 / (1 - e2) * MATCH
    low = np.repeat(top[1:4].mean((0, 1), keepdims=True) * 0.25, h, 0).repeat(w, 1)
    image = bpy.data.images.new('dawn', w, h * 2, float_buffer=True)
    image.pixels.foreach_set(np.vstack([low, top]).astype(np.float32).ravel())
    image.pack()
    tree = bpy.context.scene.world.node_tree
    tree.nodes.clear()
    new = tree.nodes.new
    out, bg, env, turn, at = new('ShaderNodeOutputWorld'), new('ShaderNodeBackground'), new('ShaderNodeTexEnvironment'), new('ShaderNodeMapping'), new('ShaderNodeTexCoord')
    env.image = image
    turn.inputs['Rotation'].default_value = (0, 0, -math.pi / 2)
    for a, b in ((at.outputs['Generated'], turn.inputs['Vector']), (turn.outputs[0], env.inputs['Vector']), (env.outputs[0], bg.inputs['Color']), (bg.outputs[0], out.inputs[0])):
        tree.links.new(a, b)
    return bg


# the whole row as plain volumes: from x to x, height of the walls (not of roofs set back from them), paint
ROW = {
    'casa1': (-57.5, -49.3, 12.3, '#D3A798'), 'casa2': (-49.3, -41.6, 14.2, '#B3ABA2'), 'casa3': (-41.6, -33.4, 18.4, '#C0C4B9'), 'casa4': (-33.4, -20.3, 14.5, '#C0D9E0'),
    'casa5': (-20.3, 0.0, 10.4, '#CCC7BA'), 'casa6': (0.0, 17.5, 10.7, '#8F3A45'), 'casa7': (17.5, 26.7, 10.9, '#7B9ABA'), 'casa8': (26.7, 34.3, 11.1, '#B5B9C4'),
    'casa9': (34.3, 44.0, 11.0, '#C1A9AC'), 'casa10': (44.0, 52.1, 14.95, '#D2BE6A'), 'casa11': (52.1, 59.8, 14.95, '#C3D8B8'), 'casa12': (59.8, 85.1, 17.95, '#A6BCC2'),
}


def surroundings(skip=()):
    """Plain volumes that shade the piece being lit and throw light back at it."""
    from kit import Kit
    k = Kit()
    if 'ground' not in skip:
        k.block('walk', (-90, -0.3, 0), (90, 0.0, 3.2), skip='y- z-', cell=99)
        k.block('road', (-90, -0.3, 3.2), (90, -0.12, 16.2), skip='y- z- z+', cell=99)
        k.block('earth', (-90, -2, 16.2), (90, 0.0, 22), skip='y- z-', cell=99)
    k.block('river', (-200, -3, 22.6), (200, -1.5, 142), skip='y- z- z+ x- x+', cell=999)
    for name, (x0, x1, h, _) in ROW.items():
        if name not in skip:
            k.block(name, (x0 + 0.02, 0, -14), (x1 - 0.02, h, 0), skip='y- z-', cell=99)
    return k.to_object('around', {'walk': '#978D82', 'road': '#5A5957', 'earth': '#947C65', 'river': '#35342e', **{name: colour for name, (*_, colour) in ROW.items()}})


def bake(ob, kind, passes, samples):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type=kind, pass_filter=passes, target='VERTEX_COLORS')
    data = ob.data.color_attributes.active_color.data
    out = np.empty(len(data) * 4, np.float32)
    data.foreach_get('color', out)
    return out.reshape(-1, 4)[:, :3].copy()


def finish(ob, path, samples, sun_strength=5.0, skip=(), around=None, move=0.0):
    """Stores the light of the sky and what bounces around (but not the sun itself, which the site draws). `around` are the
    plain volumes next to it, if not the row's; `move` takes the piece along the street once it is lit."""
    scene = bpy.context.scene
    mesh = ob.data
    mesh.color_attributes.new('light', 'FLOAT_COLOR', 'POINT')
    mesh.color_attributes.active_color = mesh.color_attributes['light']
    around = around or surroundings(skip)
    bg = dawn()
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 6
    scene.cycles.use_denoising = False
    scene.world.light_settings.distance = 0.3
    open_ = bake(ob, 'AO', set(), 64)[:, 0]
    light = bake(ob, 'DIFFUSE', {'DIRECT', 'INDIRECT'}, samples)
    bg.inputs['Strength'].default_value = 0
    lamp(sun_strength)
    light += bake(ob, 'DIFFUSE', {'INDIRECT'}, samples)
    # vertices buried in another piece saw nothing: they take after their neighbours
    edges = np.empty(len(mesh.edges) * 2, int)
    mesh.edges.foreach_get('vertices', edges)
    a, b = edges.reshape(-1, 2).T
    known = open_ > 0.1
    print(f'   buried: {(~known).sum()} of {len(known)}')
    for _ in range(12):
        total, count = np.zeros_like(light), np.zeros(len(light))
        for p, q in ((a, b), (b, a)):
            np.add.at(total, p, light[q] * known[q, None])
            np.add.at(count, p, known[q])
        fill = ~known & (count > 0)
        if not fill.any():
            break
        light[fill] = total[fill] / count[fill, None]
        known |= fill
    print('   light: median', np.round(np.median(light, 0), 3), 'max', np.round(light.max(0), 2))
    stored = np.sqrt(np.clip(light / TOP, 0, 1))
    mesh.color_attributes['light'].data.foreach_set('color', np.column_stack([stored, np.ones(len(stored))]).astype(np.float32).ravel())
    bpy.data.objects.remove(around)
    mesh.transform(Matrix.Translation((move, 0, 0)))
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    Path(path).parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_texcoords=False, export_vertex_color='ACTIVE', export_materials='EXPORT', export_animations=False,
                              export_draco_mesh_compression_enable=True, export_draco_position_quantization=15, export_draco_normal_quantization=9, export_draco_color_quantization=8)
    print(f'   {Path(path).name}: {Path(path).stat().st_size // 1024} KB')
