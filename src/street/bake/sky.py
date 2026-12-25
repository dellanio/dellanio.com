"""The air of the dawn without a cloud, for nuvens.py to put them in: blender/aurora/air.npy.

    sh src/street/bake/run.sh sky.py

An equirectangular picture of the half above the horizon, whose middle looks at the houses. The sun's disc is left
out: the scene adds it.
"""
import math
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from light import SUN_HEIGHT, SUN_SIDE, WORK, fresh  # noqa: E402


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


fresh()
world()
scene, cam = bpy.context.scene, bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.type, cam.data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
cam.rotation_euler = (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam
r = scene.render
r.resolution_x, r.resolution_y = 1440, 720
scene.cycles.samples, scene.cycles.use_denoising = 4, False
r.image_settings.file_format, r.image_settings.color_depth = 'OPEN_EXR', '32'
r.filepath = str(WORK / 'air.exr')
bpy.ops.render.render(write_still=True)
img = bpy.data.images.load(r.filepath)
a = np.empty(len(img.pixels), np.float32)
img.pixels.foreach_get(a)
np.save(WORK / 'air.npy', a.reshape(720, 1440, 4)[::-1][:360, :, :3])
