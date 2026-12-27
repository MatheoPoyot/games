"""Game illustrations: one glossy 3D object per game, rendered on a transparent background.

Run inside Blender 5.x (Blender MCP or Text Editor):
    g = {}; exec(open(r'\\\\wsl.localhost\\Ubuntu\\home\\matpo\\games\\assets\\tiles\\tiles.py', encoding='utf-8').read(), g)
    g['render']('bombe')           # -> public/tiles/bombe.webp
    g['render_all']()               # every game in OBJECTS

Works in its own scene "Tiles": the Loup-Garou cards scene is never touched.
"""
import math
import os

import bpy
from mathutils import Vector

ROOT = r'\\wsl.localhost\Ubuntu\home\matpo\games'
SIZE = 768


def rgb(h):
    h = h.lstrip('#')
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1.0,)


def mat(name, color, rough=0.18, metal=0.0, coat=1.0, transmission=0.0, emit=0.0):
    """Lacquered-toy material: glossy base + clear coat (optionally see-through or glowing)."""
    m = bpy.data.materials.get(f'tile_{name}') or bpy.data.materials.new(f'tile_{name}')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    b.inputs['Base Color'].default_value = rgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.05
    b.inputs['Transmission Weight'].default_value = transmission
    if emit:
        b.inputs['Emission Color'].default_value = rgb(color)
        b.inputs['Emission Strength'].default_value = emit
    return m


# ---------- scene ----------

def scene():
    sc = bpy.data.scenes.get('Tiles') or bpy.data.scenes.new('Tiles')
    bpy.context.window.scene = sc
    col = bpy.data.collections.get('TileObjects')
    if not col:
        col = bpy.data.collections.new('TileObjects')
        sc.collection.children.link(col)
    for o in list(col.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for o in list(sc.collection.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    r = sc.render
    r.engine = 'CYCLES'
    sc.cycles.samples = 96
    sc.cycles.use_denoising = True
    r.resolution_x = r.resolution_y = SIZE
    r.film_transparent = True
    r.image_settings.file_format = 'WEBP'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.quality = 82
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.get('TilesWorld') or bpy.data.worlds.new('TilesWorld')
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    if not bg:  # Blender 5.x: a new world may start without nodes
        bg = w.node_tree.nodes.new('ShaderNodeBackground')
        out = w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld')
        w.node_tree.links.new(bg.outputs['Background'], out.inputs['Surface'])
    bg.inputs['Color'].default_value = rgb('#cfd6f5')
    bg.inputs['Strength'].default_value = 0.7
    sc.world = w
    return sc, col


def add(col, obj):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def light(col, name, loc, power, size=3.0, color='#ffffff'):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy, d.size, d.color = power, size, rgb(color)[:3]
    o = add(col, bpy.data.objects.new(name, d))
    o.location = loc
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


def frame(sc, col):
    bpy.context.view_layer.update()
    """Lights + a 3/4 camera that fits every object of the collection."""
    pts = [o.matrix_world @ Vector(c) for o in col.objects if o.type in {'MESH', 'CURVE', 'FONT', 'META'} for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) / 2
    cam_data = bpy.data.cameras.new('TileCam')
    cam_data.lens = 70
    cam = add(col, bpy.data.objects.new('TileCam', cam_data))
    direction = Vector((0.75, -1.0, 0.62)).normalized()
    basis = (-direction).to_track_quat('-Z', 'Y').to_matrix()
    right, up = basis.col[0], basis.col[1]
    t = math.tan(math.atan(36 / 2 / cam_data.lens)) * 0.95  # keep a small margin around the object
    # closest distance at which every corner of every object still fits in the frame
    dist = max(max(abs((p - center).dot(right)), abs((p - center).dot(up))) / t + (p - center).dot(direction) for p in pts)
    cam.location = center + direction * dist
    cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    light(col, 'Key', (-4, -5, 6), 900, 5)
    light(col, 'Fill', (5, -3, 2), 300, 4, '#dfe6ff')
    light(col, 'Rim', (1, 5, 5), 700, 4, '#fff1d6')


def smooth(o, subdiv=0):
    for p in o.data.polygons:
        p.use_smooth = True
    if subdiv:
        o.modifiers.new('Sub', 'SUBSURF').levels = subdiv
        o.modifiers['Sub'].render_levels = subdiv
    return o


def prim(col, kind, **kw):
    getattr(bpy.ops.mesh, f'primitive_{kind}_add')(**kw)
    return add(col, bpy.context.active_object)


# ---------- objects ----------

def d20(col):
    """Pile Poil: a red see-through twenty-sided die with white numbers."""
    die = prim(col, 'ico_sphere', subdivisions=1, radius=1.0)
    b = die.modifiers.new('Bevel', 'BEVEL')
    b.width, b.segments, b.limit_method = 0.06, 4, 'ANGLE'
    die.data.materials.append(mat('die', '#e8202a', rough=0.08, transmission=0.55))
    die.rotation_euler = (0.35, 0.2, 0.5)
    bpy.context.view_layer.update()
    white = mat('pip', '#ffffff', rough=0.3, coat=0.3)
    view = Vector((0.75, -1.0, 0.62)).normalized()
    for n, poly in enumerate(die.data.polygons, start=1):
        normal = (die.matrix_world.to_3x3() @ poly.normal).normalized()
        if normal.dot(view) < 0.6:
            continue
        bpy.ops.object.text_add()
        t = add(col, bpy.context.active_object)
        t.data.body = str(n)
        t.data.align_x, t.data.align_y = 'CENTER', 'CENTER'
        t.data.size, t.data.extrude = 0.36, 0.015
        t.data.materials.append(white)
        t.location = die.matrix_world @ poly.center + normal * 0.012
        t.rotation_euler = normal.to_track_quat('Z', 'Y').to_euler()


def bombe(col):
    """La Bombe: shiny black bomb, metal cap, rope fuse and a glowing spark."""
    body = smooth(prim(col, 'uv_sphere', radius=1.0, segments=48, ring_count=24))
    body.data.materials.append(mat('bomb', '#1b1c26', rough=0.22))
    cap = smooth(prim(col, 'cylinder', radius=0.33, depth=0.28, location=(0.35, -0.1, 0.92)))
    cap.rotation_euler = (0.25, 0.35, 0)
    cap.data.materials.append(mat('cap', '#9aa0ad', rough=0.25, metal=1.0))
    curve = bpy.data.curves.new('Fuse', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', 0.06, 4
    sp = curve.splines.new('BEZIER')
    sp.bezier_points.add(2)
    for p, co in zip(sp.bezier_points, [(0.42, -0.12, 1.02), (0.7, -0.2, 1.45), (0.55, -0.25, 1.85)]):
        p.co = co
        p.handle_left_type = p.handle_right_type = 'AUTO'
    fuse = add(col, bpy.data.objects.new('Fuse', curve))
    fuse.data.materials.append(mat('rope', '#d9b77a', rough=0.7, coat=0.0))
    spark = smooth(prim(col, 'ico_sphere', subdivisions=2, radius=0.13, location=(0.55, -0.25, 1.9)))
    spark.data.materials.append(mat('spark', '#ffb02e', emit=25, coat=0))
    for i in range(8):  # star rays
        a = i * math.pi / 4
        ray = prim(col, 'cone', radius1=0.035, radius2=0, depth=0.42, location=(0.55 + 0.2 * math.cos(a), -0.25, 1.9 + 0.2 * math.sin(a)))
        ray.rotation_euler = (0, math.pi / 2 - a, 0)
        ray.data.materials.append(mat('spark', '#ffb02e', emit=25, coat=0))
    d = bpy.data.lights.new('SparkLight', 'POINT')
    d.energy, d.color = 60, rgb('#ffb02e')[:3]
    add(col, bpy.data.objects.new('SparkLight', d)).location = (0.55, -0.4, 1.9)


def proces(col):
    """Le Procès: varnished wooden gavel with gold bands, hovering over its sound block."""
    wood, dark, gold = mat('wood', '#9a5426', rough=0.28, coat=0.9), mat('wood2', '#5c2f15', rough=0.3), mat('gold', '#f2b23a', rough=0.2, metal=1.0)
    block = smooth(prim(col, 'cylinder', radius=0.95, depth=0.3, location=(0, 0, -1.2), vertices=64))
    block.data.materials.append(dark)
    rim = smooth(prim(col, 'torus', major_radius=0.95, minor_radius=0.06, location=(0, 0, -1.05)))
    rim.data.materials.append(gold)
    # gavel built flat (head along X, handle along -Y), then tilted as a whole
    pivot = add(col, bpy.data.objects.new('Gavel', None))
    parts = []
    head = smooth(prim(col, 'cylinder', radius=0.42, depth=1.5, vertices=64))
    head.rotation_euler = (0, math.pi / 2, 0)
    head.data.materials.append(wood)
    parts.append(head)
    for x in (-0.55, 0.55):
        band = smooth(prim(col, 'cylinder', radius=0.445, depth=0.12, vertices=64, location=(x, 0, 0)))
        band.rotation_euler = (0, math.pi / 2, 0)
        band.data.materials.append(gold)
        parts.append(band)
    handle = smooth(prim(col, 'cylinder', radius=0.11, depth=2.2, vertices=32, location=(0, -1.25, 0)))
    handle.rotation_euler = (math.pi / 2, 0, 0)
    handle.data.materials.append(wood)
    knob = smooth(prim(col, 'uv_sphere', radius=0.17, location=(0, -2.4, 0)))
    knob.data.materials.append(gold)
    parts += [handle, knob]
    for o in parts:
        o.parent = pivot
    pivot.location = (0.1, 0.2, 0.15)
    pivot.rotation_euler = (math.radians(-28), math.radians(18), math.radians(-35))
    bpy.context.view_layer.update()



# ---------- helpers for the remaining objects ----------

FACE_Z = math.atan2(0.75, 1.0)  # turns a part built facing -Y towards the camera azimuth


def cyl(col, r, depth, loc=(0, 0, 0), rot=(0, 0, 0), m=None, verts=64):
    o = smooth(prim(col, 'cylinder', radius=r, depth=depth, vertices=verts, location=loc))
    o.rotation_euler = rot
    if m:
        o.data.materials.append(m)
    return o


def sph(col, r, loc=(0, 0, 0), m=None, scale=(1, 1, 1)):
    o = smooth(prim(col, 'uv_sphere', radius=r, segments=48, ring_count=24, location=loc))
    o.scale = scale
    if m:
        o.data.materials.append(m)
    return o


def box(col, size, loc=(0, 0, 0), rot=(0, 0, 0), m=None, bevel=0.03):
    o = prim(col, 'cube', size=1, location=loc)
    o.scale, o.rotation_euler = size, rot
    if bevel:
        b = o.modifiers.new('Bevel', 'BEVEL')
        b.width, b.segments = bevel, 3
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if m:
        o.data.materials.append(m)
    return o


def ring(col, R, r, loc=(0, 0, 0), rot=(0, 0, 0), m=None):
    o = smooth(prim(col, 'torus', major_radius=R, minor_radius=r, location=loc, major_segments=64, minor_segments=16))
    o.rotation_euler = rot
    if m:
        o.data.materials.append(m)
    return o


def text(col, body, size, loc, rot=(math.pi / 2, 0, 0), m=None, extrude=0.03):
    bpy.ops.object.text_add()
    t = add(col, bpy.context.active_object)
    t.data.body, t.data.size, t.data.extrude = body, size, extrude
    t.data.align_x, t.data.align_y = 'CENTER', 'CENTER'
    t.location, t.rotation_euler = loc, rot
    if m:
        t.data.materials.append(m)
    return t


def wedge(col, r, a0, a1, depth, m, y=0.0):
    """Pie slice in the XZ plane (facing -Y), angles in radians from +Z clockwise."""
    import bmesh
    me = bpy.data.meshes.new('Wedge')
    bm = bmesh.new()
    pts = [Vector((0, y, 0))] + [Vector((r * math.sin(a0 + (a1 - a0) * k / 16), y, r * math.cos(a0 + (a1 - a0) * k / 16))) for k in range(17)]
    verts = [bm.verts.new(v) for v in pts]
    face = bm.faces.new(verts)
    bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in bm.verts:
        if v not in verts:
            v.co.y += depth
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = add(col, bpy.data.objects.new('Wedge', me))
    o.data.materials.append(m)
    b = o.modifiers.new('Bevel', 'BEVEL')
    b.width, b.segments = 0.02, 2
    return o


def group(col, parts, loc=(0, 0, 0), rot=(0, 0, FACE_Z)):
    """Parent parts to one pivot, then place/rotate the whole object."""
    pivot = add(col, bpy.data.objects.new('Pivot', None))
    for o in parts:
        o.parent = pivot
    pivot.location, pivot.rotation_euler = loc, rot
    bpy.context.view_layer.update()
    return pivot


def heart_curve(col, size, m, loc=(0, 0, 0), rot=(0, 0, 0)):
    c = bpy.data.curves.new('Heart', 'CURVE')
    c.dimensions, c.extrude, c.bevel_depth, c.bevel_resolution, c.fill_mode = '2D', 0.18 * size, 0.12 * size, 6, 'BOTH'
    sp = c.splines.new('BEZIER')
    pts = [(0, -1.0), (1.0, 0.1), (0.5, 0.75), (0, 0.4), (-0.5, 0.75), (-1.0, 0.1)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, (x, y) in zip(sp.bezier_points, pts):
        bp.co = (x * size, y * size, 0)
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    sp.bezier_points[0].handle_left_type = sp.bezier_points[0].handle_right_type = 'VECTOR'
    sp.bezier_points[3].handle_left_type = sp.bezier_points[3].handle_right_type = 'VECTOR'
    sp.use_cyclic_u = True
    o = add(col, bpy.data.objects.new('Heart', c))
    o.data.materials.append(m)
    o.location, o.rotation_euler = loc, rot
    return o


# ---------- the other twelve games ----------

def marathon(col):
    """Le Marathon: a red stopwatch."""
    red, chrome, white, black = mat('swred', '#e5322d'), mat('chrome', '#d6dae2', rough=0.12, metal=1.0), mat('face', '#fbfbf5', rough=0.4, coat=0.2), mat('ink', '#16161c', rough=0.3)
    parts = [cyl(col, 1.0, 0.36, rot=(math.pi / 2, 0, 0), m=red), ring(col, 0.98, 0.07, (0, -0.19, 0), (math.pi / 2, 0, 0), chrome),
             cyl(col, 0.86, 0.02, (0, -0.19, 0), (math.pi / 2, 0, 0), white)]
    for k in range(12):
        a = k * math.pi / 6
        parts.append(box(col, (0.04, 0.02, 0.16 if k % 3 == 0 else 0.08), (0.72 * math.sin(a), -0.21, 0.72 * math.cos(a)), (0, a, 0), black, bevel=0))
    parts += [box(col, (0.05, 0.03, 0.62), (0.16, -0.23, 0.22), (0, 0.5, 0), mat('hand', '#e5322d', rough=0.3), bevel=0),
              cyl(col, 0.08, 0.06, (0, -0.24, 0), (math.pi / 2, 0, 0), black),
              cyl(col, 0.12, 0.3, (0, 0, 1.12), m=chrome), cyl(col, 0.22, 0.12, (0, 0, 1.3), m=red),
              ring(col, 0.16, 0.05, (0, 0, 1.45), (math.pi / 2, 0, 0), chrome),
              cyl(col, 0.09, 0.16, (0.62, 0, 0.92), (0, 0.6, 0), chrome)]
    group(col, parts, rot=(math.radians(-12), 0, FACE_Z))


def quitte(col):
    """Quitte ou Double: a stack of gold coins, one standing in front."""
    gold, edge = mat('coin', '#f5b82e', rough=0.18, metal=1.0), mat('coinedge', '#d99a16', rough=0.22, metal=1.0)
    for k in range(6):
        c = cyl(col, 0.8, 0.17, (0.03 * math.sin(k * 2.1), 0.03 * math.cos(k * 1.7), k * 0.18), m=gold)
        ring(col, 0.8, 0.03, (c.location.x, c.location.y, c.location.z + 0.085), m=edge)
    face_coin = cyl(col, 0.8, 0.17, (0.95, -0.9, 0.2), (math.pi / 2 - 0.15, 0, FACE_Z), gold)
    r = ring(col, 0.66, 0.035, (0, 0, 0), m=edge)
    r.parent, r.location = face_coin, (0, 0, 0.09)
    t = text(col, '€', 0.85, (0, 0, 0.09), (0, 0, 0), edge, 0.04)
    t.parent = face_coin


def classement(col):
    """Classement Secret: a three-step podium with gold numbers."""
    pink, white, gold = mat('podium1', '#ff5fa2'), mat('podium2', '#f4f1ff', rough=0.25), mat('gold', '#f2b23a', rough=0.2, metal=1.0)
    parts = []
    for x, h, n, m in ((0, 1.2, '1', pink), (-1.05, 0.8, '2', white), (1.05, 0.55, '3', white)):
        parts.append(box(col, (1.0, 1.0, h), (x, 0, h / 2), m=m, bevel=0.06))
        parts.append(text(col, n, 0.6, (x, -0.52, h / 2), m=gold, extrude=0.05))
    parts.append(sph(col, 0.22, (0, 0, 1.45), gold))  # a little medal ball on top
    group(col, parts)


def roue(col):
    """La Roue: a colourful wheel of fortune on a stand."""
    gold = mat('gold', '#f2b23a', rough=0.2, metal=1.0)
    colors = ['#ff4d6d', '#ffd23f', '#3ec1ff', '#7bd389', '#b388ff', '#ff9f1c', '#2ec4b6', '#f15bb5']
    parts = [wedge(col, 1.0, k * math.pi / 4, (k + 1) * math.pi / 4, 0.18, mat(f'wh{k}', c, rough=0.2)) for k, c in enumerate(colors)]
    parts += [ring(col, 1.0, 0.07, (0, 0.09, 0), (math.pi / 2, 0, 0), gold), cyl(col, 0.16, 0.3, (0, 0.05, 0), (math.pi / 2, 0, 0), gold)]
    for k in range(8):
        a = k * math.pi / 4
        parts.append(sph(col, 0.05, (1.0 * math.sin(a), -0.02, 1.0 * math.cos(a)), gold))
    pointer = smooth(prim(col, 'cone', radius1=0.14, radius2=0, depth=0.32, location=(0, -0.05, 1.18)))
    pointer.rotation_euler = (math.pi, 0, 0)
    pointer.data.materials.append(mat('pointer', '#e5322d'))
    parts += [pointer, box(col, (0.18, 0.18, 0.9), (0, 0.2, -1.25), m=mat('stand', '#5c2f15', rough=0.3), bevel=0.04),
              box(col, (1.0, 0.5, 0.14), (0, 0.2, -1.7), m=mat('stand', '#5c2f15', rough=0.3), bevel=0.04)]
    group(col, parts, rot=(math.radians(-8), 0, FACE_Z))


def pitch(col):
    """Pitch Raté: a film clapperboard, slightly open."""
    black, white = mat('clapblk', '#1d1d24', rough=0.25), mat('clapwht', '#f7f7f2', rough=0.3)
    parts = [box(col, (2.2, 0.16, 1.5), (0, 0, 0), m=black, bevel=0.04)]
    for k in range(6):  # striped bar at the bottom of the board top edge
        parts.append(box(col, (0.37, 0.17, 0.22), (-0.92 + k * 0.37, 0, 0.64), m=white if k % 2 else black, bevel=0))
    for row in range(3):  # chalk lines
        parts.append(box(col, (1.8, 0.02, 0.03), (0, -0.09, 0.25 - row * 0.35), m=white, bevel=0))
    stick = [box(col, (2.25, 0.16, 0.26), (0, 0, 0), m=black, bevel=0.03)]
    stick += [box(col, (0.37, 0.17, 0.27), (-0.92 + k * 0.37, 0, 0), m=white, bevel=0) for k in range(0, 6, 2)]
    hinge = group(col, stick, loc=(0, 0, 0), rot=(0, 0, 0))
    for o in stick:
        o.location.x += 1.1
    hinge.location, hinge.rotation_euler = (-1.1, 0, 0.92), (0, math.radians(-22), 0)
    parts.append(hinge)
    group(col, parts, rot=(math.radians(-6), 0, FACE_Z))


def jauge(col):
    """La Jauge: a half-circle gauge from green to red with a needle."""
    parts = [wedge(col, 1.2, -math.pi / 2 + k * math.pi / 3, -math.pi / 2 + (k + 1) * math.pi / 3, 0.2, mat(f'g{k}', c, rough=0.2))
             for k, c in enumerate(['#3ddc84', '#ffd23f', '#ff4d4d'])]
    parts.append(wedge(col, 0.7, -math.pi / 2, math.pi / 2, 0.24, mat('gface', '#ffffff', rough=0.3), y=-0.02))
    needle = box(col, (0.07, 0.05, 1.05), (0, -0.05, 0.5), m=mat('needle', '#1d1d24', rough=0.3), bevel=0.01)
    pivot = group(col, [needle], rot=(0, math.radians(38), 0))
    parts += [pivot, cyl(col, 0.14, 0.35, (0, -0.05, 0), (math.pi / 2, 0, 0), mat('chrome', '#d6dae2', rough=0.12, metal=1.0)),
              box(col, (2.6, 0.5, 0.18), (0, 0.1, -0.12), m=mat('gbase', '#2f3550', rough=0.3), bevel=0.05)]
    group(col, parts, rot=(math.radians(-10), 0, FACE_Z))


def copain(col):
    """Qui Me Connaît ?: two glossy hearts, one red, one pink."""
    a = heart_curve(col, 1.0, mat('heart1', '#ff2d55'), (-0.35, 0, 0.2), (math.pi / 2, math.radians(-12), FACE_Z))
    b = heart_curve(col, 0.7, mat('heart2', '#ff9ec7'), (0.75, -0.45, -0.25), (math.pi / 2, math.radians(15), FACE_Z))
    return a, b


def compte(col):
    """Le Bon Compte: a red and white target with a dart in the bullseye."""
    red, white = mat('tred', '#e5322d'), mat('twht', '#fbfbf5', rough=0.3)
    parts = [cyl(col, 1.0 - k * 0.2, 0.18 + k * 0.03, (0, 0, 0), (math.pi / 2, 0, 0), red if k % 2 == 0 else white) for k in range(5)]
    parts.append(ring(col, 1.0, 0.06, (0, 0, 0), (math.pi / 2, 0, 0), mat('tedge', '#1d1d24', rough=0.3)))
    shaft = cyl(col, 0.035, 0.9, (0, -0.5, 0), (math.pi / 2, 0, 0), mat('chrome', '#d6dae2', rough=0.12, metal=1.0))
    body = cyl(col, 0.07, 0.35, (0, -0.85, 0), (math.pi / 2, 0, 0), mat('dart', '#1f6fff', rough=0.2))
    flights = [box(col, (0.36, 0.3, 0.02), (0, -1.12, 0), (0, a, 0), mat('flight', '#ffd23f', rough=0.3), bevel=0) for a in (0, math.pi / 2)]
    dart = group(col, [shaft, body] + flights, rot=(math.radians(-38), 0, math.radians(48)))
    parts.append(dart)
    group(col, parts, rot=(math.radians(-6), 0, FACE_Z))


def miroir(col):
    """Le Miroir: a pink hand mirror with a gold frame."""
    pink, gold = mat('mpink', '#ff7eb6'), mat('gold', '#f2b23a', rough=0.2, metal=1.0)
    glass = cyl(col, 0.78, 0.06, (0, -0.06, 0.55), (math.pi / 2, 0, 0), mat('mglass', '#bfe3ff', rough=0.04))
    parts = [cyl(col, 0.92, 0.16, (0, 0, 0.55), (math.pi / 2, 0, 0), pink), ring(col, 0.85, 0.07, (0, -0.08, 0.55), (math.pi / 2, 0, 0), gold), glass,
             cyl(col, 0.12, 1.3, (0, 0, -0.95), m=pink), sph(col, 0.16, (0, 0, -1.65), gold), ring(col, 0.13, 0.04, (0, 0, -0.32), m=gold)]
    for k in range(10):  # little pearls around the frame
        a = k * math.pi / 5
        parts.append(sph(col, 0.06, (0.92 * math.sin(a), -0.08, 0.55 + 0.92 * math.cos(a)), mat('pearl', '#fff6fb', rough=0.15)))
    group(col, parts, rot=(math.radians(-8), math.radians(-14), FACE_Z))


def telepathie(col):
    """Télépathie: a glossy pink brain, two hemispheres with folds and a central groove."""
    import random
    mb = bpy.data.metaballs.new('Brain')
    mb.resolution, mb.render_resolution = 0.06, 0.035
    rnd = random.Random(4)
    for side in (-1, 1):
        core = mb.elements.new(type='ELLIPSOID')
        core.co, core.radius = (side * 0.36, 0, 0.1), 0.72
        core.size_x, core.size_y, core.size_z = 0.55, 1.15, 1.0
        for k in range(150):  # folds: small blobs on the hemisphere surface
            u, v = rnd.uniform(0, 2 * math.pi), rnd.uniform(-0.2, 1.0)
            x = side * (0.38 + 0.36 * math.cos(u) * math.cos(v))
            if x * side < 0.06:  # keep the central groove open
                continue
            e = mb.elements.new()
            e.co = (x, 0.85 * math.sin(u) * math.cos(v), 0.1 + 0.8 * math.sin(v))
            e.radius = rnd.uniform(0.16, 0.22)
    for k in range(3):  # cerebellum
        e = mb.elements.new()
        e.co, e.radius = ((k - 1) * 0.22, 0.6, -0.35), 0.28
    o = add(col, bpy.data.objects.new('Brain', mb))
    o.data.materials.append(mat('brain', '#ff8fb1', rough=0.22))
    o.rotation_euler = (math.radians(30), 0, FACE_Z + math.radians(35))


def petitbac(col):
    """Le Petit Bac: a spiral notebook with a yellow pencil on it."""
    blue, white, metal = mat('nbcover', '#2f6bff'), mat('nbpage', '#fbfbf5', rough=0.5, coat=0), mat('chrome', '#d6dae2', rough=0.12, metal=1.0)
    parts = [box(col, (1.6, 2.1, 0.12), (0, 0, 0), m=blue, bevel=0.04), box(col, (1.5, 2.0, 0.1), (0.03, 0, 0.1), m=white, bevel=0.02)]
    for k in range(7):
        parts.append(ring(col, 0.1, 0.025, (-0.8, -0.85 + k * 0.28, 0.08), (0, math.pi / 2, 0), metal))
    for k in range(5):
        parts.append(box(col, (1.1, 0.025, 0.004), (0.1, -0.6 + k * 0.3, 0.155), m=mat('nbline', '#9db8ff', rough=0.5, coat=0), bevel=0))
    pen = [cyl(col, 0.12, 2.0, (0, 0, 0), (0, math.pi / 2, 0), mat('pencil', '#ffc928'), verts=6),
           cyl(col, 0.125, 0.18, (-1.08, 0, 0), (0, math.pi / 2, 0), metal), cyl(col, 0.12, 0.26, (-1.3, 0, 0), (0, math.pi / 2, 0), mat('eraser', '#ff7aa2'))]
    tip = smooth(prim(col, 'cone', radius1=0.12, radius2=0.03, depth=0.4, location=(1.2, 0, 0)))
    tip.rotation_euler = (0, math.pi / 2, 0)
    tip.data.materials.append(mat('woodtip', '#e9c08a', rough=0.5))
    lead = smooth(prim(col, 'cone', radius1=0.035, radius2=0, depth=0.12, location=(1.45, 0, 0)))
    lead.rotation_euler = (0, math.pi / 2, 0)
    lead.data.materials.append(mat('lead', '#2a2a30', rough=0.3))
    pencil = group(col, pen + [tip, lead], loc=(0.1, -0.1, 0.4), rot=(0, math.radians(-12), math.radians(40)))
    parts.append(pencil)
    group(col, parts, rot=(math.radians(18), 0, FACE_Z - math.radians(10)))


def intrus(col):
    """L'Intrus: three glossy pawns, the red one in front hides behind dark glasses."""
    def pawn(x, y, m):
        body = smooth(prim(col, 'cone', radius1=0.52, radius2=0.2, depth=1.3, vertices=64, location=(x, y, 0.75)))
        body.data.materials.append(m)
        return [cyl(col, 0.62, 0.22, (x, y, 0.08), m=m), ring(col, 0.56, 0.1, (x, y, 0.2), m=m), body,
                ring(col, 0.24, 0.09, (x, y, 1.36), m=m), sph(col, 0.46, (x, y, 1.78), m)]
    white, red, black = mat('pwhite', '#f4f6fb'), mat('pred', '#ff2d46'), mat('pglass', '#14141a', rough=0.08)
    parts = pawn(-0.95, 0.55, white) + pawn(0.95, 0.55, white) + pawn(0, -0.55, red)
    for x in (-0.19, 0.19):
        parts.append(sph(col, 0.17, (x, -0.97, 1.82), black, scale=(1.0, 0.4, 0.8)))
    parts.append(box(col, (0.86, 0.06, 0.06), (0, -0.96, 1.89), m=black, bevel=0.02))
    group(col, parts)


def moon_mat():
    """Pale glowing moon whose darker 'seas' come from a noise texture (no bumps)."""
    m = mat('moon', '#ffe9a8', rough=0.4, emit=1.0)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 2.2, 6.0
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.45, 0.62
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = rgb('#d9b65c'), rgb('#fff1c2')
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
    return m


def loup(col):
    """Loup-Garou: a glowing full moon (noise-textured seas) and a wolf paw print."""
    moon = sph(col, 1.1, (0, 0, 0), moon_mat())
    paw = mat('paw', '#2a2340', rough=0.25)
    pad = sph(col, 0.24, (0.35, -1.18, -0.45), paw, scale=(1.1, 0.4, 0.9))
    toes = [sph(col, 0.1, (0.35 + x * 0.75, -1.18, -0.45 + z * 0.75), paw, scale=(1, 0.4, 1.2)) for x, z in ((-0.36, 0.25), (-0.13, 0.42), (0.13, 0.42), (0.36, 0.25))]
    group(col, [moon, pad] + toes, rot=(math.radians(-10), 0, FACE_Z))


OBJECTS = {
    'pilepoil': d20, 'bombe': bombe, 'proces': proces, 'marathon': marathon, 'quitte': quitte, 'classement': classement,
    'roue': roue, 'pitch': pitch, 'jauge': jauge, 'copain': copain, 'compte': compte, 'miroir': miroir,
    'telepathie': telepathie, 'petitbac': petitbac, 'intrus': intrus, 'loup': loup,
}


def render(game_id, path=None):
    sc, col = scene()
    OBJECTS[game_id](col)
    frame(sc, col)
    sc.render.filepath = path or os.path.join(ROOT, 'public', 'tiles', f'{game_id}.webp')
    os.makedirs(os.path.dirname(sc.render.filepath), exist_ok=True)
    bpy.ops.render.render(write_still=True, scene=sc.name)
    return sc.render.filepath


def render_all():
    return [render(k) for k in OBJECTS]
