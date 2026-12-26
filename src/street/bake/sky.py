"""Paints the sky of the scene once: an early sun, thin haze and the heaped clouds of clouds.py.

    sh src/street/bake/run.sh sky.py out.exr [--width 3072] [--samples 128] [--seconds 50] [--window | --part left,right,low,high]
        [--seed 2] [--cover 0.35] [--voxel 0.016] [--shapes folder] [--keep]

An equirectangular picture of the half above the horizon, whose middle looks at the houses. With --window, only the
part the visitor looks at, four times finer (WINDOW, also in ../sky.js). The sun's disc is left out: the scene adds it.
--keep lights the clouds shaped last time instead of shaping them again.
"""
import math
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from light import SUN_HEIGHT, SUN_SIDE, WORK, fresh, lamp  # noqa: E402
from clouds import write  # noqa: E402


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


def clouds(files):
    """The volumes of clouds.py, made of water: they scatter nearly all light, mostly onwards."""
    m = bpy.data.materials.new('cloud')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    vol, end, info, dense = (t.nodes.new(n) for n in ('ShaderNodeVolumePrincipled', 'ShaderNodeOutputMaterial', 'ShaderNodeVolumeInfo', 'ShaderNodeMath'))
    dense.operation = 'MULTIPLY'
    dense.inputs[1].default_value = DENSITY
    t.links.new(info.outputs['Density'], dense.inputs[0])
    vol.inputs['Color'].default_value = (0.995, 0.995, 0.995, 1)
    vol.inputs['Anisotropy'].default_value = 0.5
    vol.inputs['Density Attribute'].default_value = ''
    t.links.new(dense.outputs[0], vol.inputs['Density'])
    # light that went through dozens of scatterings, too many to follow: an even glow inside
    vol.inputs['Emission Color'].default_value = GLOW
    t.links.new(dense.outputs[0], vol.inputs['Emission Strength'])
    t.links.new(vol.outputs[0], end.inputs['Volume'])
    for path in files:
        data = bpy.data.volumes.new(path.stem)
        data.filepath = str(path)
        data.materials.append(m)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(path.stem, data))


def main(argv):
    out = argv[0]
    get = lambda name, d: type(d)(argv[argv.index(name) + 1]) if name in argv else d
    fresh()
    scene = bpy.context.scene
    world()
    folder = Path(get('--shapes', str(WORK)))
    shapes = [folder / 'clouds-near.vdb', folder / 'clouds-far.vdb']
    if '--keep' not in argv or not all(f.exists() for f in shapes):  # the last ones will do, only seen otherwise
        shapes = write(folder, get('--seed', 2), get('--cover', 0.35), get('--voxel', 0.016))
    clouds(shapes)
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
    c.volume_biased = '--fair' not in argv  # by steps: the other way leaves white blots where a cloud is thin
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
