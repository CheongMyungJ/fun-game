# 블렌더에 물체를 올리고, 빠르게 한 장 찍어 보는 도구
import bpy, addon_utils, math, os
import numpy as np
from mathutils import Vector
addon_utils.enable('cycles', default_set=False)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable('cycles', default_set=False)


def mesh(name, v, f, uv=None, smooth=True, mat=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, a)) for a in v], [], [tuple(int(i) for i in a) for a in f])
    if uv is not None:
        L = m.uv_layers.new(name='UVMap'); flat = [c for a in uv for b in a for c in b]; L.data.foreach_set('uv', flat)
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if mat: m.materials.append(mat)
    return o


def verts(o, ev=False):
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh() if ev else o.data
    a = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', a); return a.reshape(-1, 3)


def material(name, color=(0.8, 0.8, 0.8), rough=0.6, metal=0, tex=None, alpha=False, sss=0, normal=None, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; b = n.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1, 0.35, 0.2); b.inputs['Subsurface Scale'].default_value = 0.004
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if tex:
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if alpha: m.node_tree.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    return m


def light(kind='AREA', pos=(2, -3, 3), energy=200, size=2, color=(1, 1, 1), look=(0, 0, 1)):
    l = bpy.data.lights.new('l', kind); l.energy = energy; l.color = color
    if kind == 'AREA': l.size = size
    o = bpy.data.objects.new('l', l); o.location = pos; o.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return o


def world(v=0.4, hdr=None, turn=0):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n = w.node_tree.nodes; bg = n.get('Background') or n.new('ShaderNodeBackground'); bg.inputs[1].default_value = v
    if hdr:
        t = n.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(hdr); w.node_tree.links.new(t.outputs[0], bg.inputs[0])


def shoot(path, cam=(0, -4, 1.2), look=(0, 0, 0.95), lens=70, w=640, h=960, samples=24):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o)
    o.location = cam; o.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x = w; s.render.resolution_y = h; s.render.filepath = path
    s.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
