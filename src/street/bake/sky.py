"""Paints the sky of the scene once: an early sun, thin haze and a broken deck of trade-wind cumulus.

    sh src/street/bake/run.sh sky.py out.exr [--width 3072] [--samples 128] [--seconds 50] [--window | --part left,right,low,high]

An equirectangular picture of the half above the horizon, whose middle looks at the houses. With --window, only the
part the visitor looks at, four times finer (WINDOW, also in ../sky.js). The sun's disc is left out: the scene adds it.
"""
import math
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from light import SUN_HEIGHT, SUN_SIDE, fresh, lamp  # noqa: E402


GLOW = (0.034, 0.038, 0.047, 1)  # and its unseen many-times-scattered light
DENSITY = 60  # per kilometre at the heart of a cloud
WINDOW = (-34, 110, 0, 36)  # degrees to the right of the houses, and above the horizon


def world():
    tree = bpy.context.scene.world.node_tree
    tree.nodes.clear()
    out, bg, air = (tree.nodes.new(n) for n in ('ShaderNodeOutputWorld', 'ShaderNodeBackground', 'ShaderNodeTexSky'))
    air.sky_type = 'MULTIPLE_SCATTERING'
    air.sun_disc = False
    air.sun_elevation = math.radians(SUN_HEIGHT - 5)  # a little earlier than the sun we draw: warmer near the horizon
    air.sun_rotation = math.radians(180 - SUN_SIDE)
    for name, value in (('air_density', 1.0), ('aerosol_density', 1.6), ('dust_density', 1.6), ('ozone_density', 1.4)):
        if hasattr(air, name):
            setattr(air, name, value)
    tree.links.new(air.outputs[0], bg.inputs['Color'])
    tree.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs['Strength'].default_value = 0.1


def clouds(seed=0, cover=0.75):
    """A slab of air in kilometres with noise for density."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 1.45))
    ob = bpy.context.object
    ob.scale = (44, 44, 1.5)
    m = bpy.data.materials.new('cloud')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    new, link = t.nodes.new, t.links.new

    def maths(op, a, b=None, c=None, clamp=False):
        n = new('ShaderNodeMath')
        n.operation, n.use_clamp = op, clamp
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                link(v, n.inputs[i])
        return n.outputs[0]

    def noise(scale, detail, offset, rough=0.55, warp=0.0):
        at = new('ShaderNodeMapping')
        at.inputs['Location'].default_value = offset
        n = new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail
        n.inputs['Roughness'].default_value, n.inputs['Distortion'].default_value = rough, warp
        link(pos.outputs['Position'], at.inputs['Vector'])
        link(at.outputs[0], n.inputs['Vector'])
        return n.outputs[0]

    pos = new('ShaderNodeNewGeometry')
    split = new('ShaderNodeSeparateXYZ')
    link(pos.outputs['Position'], split.inputs[0])
    z = maths('DIVIDE', maths('SUBTRACT', split.outputs['Z'], 0.75), 1.35, clamp=True)
    # flat bases, rounded tops
    shape = maths('MULTIPLY', maths('MULTIPLY', z, 9, clamp=True), maths('SUBTRACT', 1, maths('POWER', z, 1.6)), clamp=True)
    broad = noise(0.2, 2, (3.1 + seed * 13.7, 7.7 - seed * 5.3, 0))
    puff = noise(0.95, 11, (11.3 + seed * 3.1, 2.9, 4.0), 0.64, 0.2)
    base = maths('ADD', maths('MULTIPLY', broad, 0.75), maths('MULTIPLY', puff, 0.75))
    dense = maths('SUBTRACT', maths('MULTIPLY', base, maths('ADD', 0.62, maths('MULTIPLY', shape, 0.38))), cover)
    dense = maths('MULTIPLY', maths('MULTIPLY', dense, 15, clamp=True), DENSITY)
    dense = maths('MULTIPLY', dense, maths('GREATER_THAN', z, 0.001))
    vol = new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (0.99, 0.99, 0.99, 1)
    vol.inputs['Anisotropy'].default_value = 0.45
    link(dense, vol.inputs['Density'])
    # light that went through dozens of scatterings, too many to follow: an even glow inside
    vol.inputs['Emission Color'].default_value = GLOW
    link(dense, vol.inputs['Emission Strength'])
    out = new('ShaderNodeOutputMaterial')
    link(vol.outputs[0], out.inputs['Volume'])
    ob.data.materials.append(m)


def main(argv):
    out = argv[0]
    get = lambda name, d: type(d)(argv[argv.index(name) + 1]) if name in argv else d
    fresh()
    scene = bpy.context.scene
    world()
    clouds(get('--seed', 1), get('--cover', 0.765))
    lamp(3.6, (1.0, 0.58, 0.27))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
    cam.data.clip_end = 1000
    cam.rotation_euler = (math.pi / 2, 0, 0)
    cam.location = (0, 0, 0.01)
    scene.collection.objects.link(cam)
    scene.camera = cam
    w = get('--width', 3072)
    left, right, low, high = WINDOW if '--window' in argv else (-180, 180, 0, 90)
    if '--part' in argv:  # a proof
        left, right, low, high = map(float, argv[argv.index('--part') + 1].split(','))
    scene.render.resolution_x = round(w * 360 / (right - left))
    scene.render.resolution_y = scene.render.resolution_x // 2
    r = scene.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0.5 + left / 360, 0.5 + right / 360, 0.5 + low / 180, 0.5 + high / 180
    c = scene.cycles
    c.samples, c.use_denoising = get('--samples', 128), True
    c.volume_bounces, c.max_bounces = 6, 8
    if hasattr(c, 'time_limit'):
        c.time_limit = get('--seconds', 50)
    scene.render.image_settings.file_format = 'OPEN_EXR'
    scene.render.image_settings.color_depth = '16'
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(out)
    w, h = img.size
    keep = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(keep)
    np.save(Path(out).with_suffix('.npy'), keep.reshape(h, w, 4)[::-1, :, :3].astype(np.float16))  # for maps.py
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    scene.render.image_settings.file_format = 'JPEG'
    scene.view_settings.exposure = 0.6
    img.save_render(str(Path(out).with_suffix('.jpg')), scene=scene)


main(sys.argv[sys.argv.index('--') + 1:])
