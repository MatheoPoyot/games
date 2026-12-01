"""Loup-Garou cards: dark gothic cards built by script in Blender 5.2.

Each card: dark wood planks, a wrought-iron border with rivets and corner spikes, a pointed-arch
(ogive) window with a red glow, and the role in high relief coming out of the window.

Run inside Blender (Blender MCP or Text Editor):
    g = {}; exec(open(r'\\\\wsl.localhost\\Ubuntu\\home\\matpo\\games\\assets\\loup\\cards.py', encoding='utf-8').read(), g)
    g['build']('loup'); g['shot']('loup'); g['export']('loup')

Axes: the card stands in the XZ plane and its face looks towards -Y (Blender front view),
so it faces +Z once exported to glTF (Y up).
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Vector

ROOT = r'\\wsl.localhost\Ubuntu\home\matpo\games'
W, H, T = 2.5, 3.5, 0.12  # card width, height, thickness
FPS, LOOP = 24, 72  # idle animation: 3 s loop

PALETTE = {
    'wood': '#3b2416', 'wood2': '#2e1c12', 'wood3': '#452b1a',
    'iron': '#34343c', 'iron2': '#55555e', 'void': '#0a0810', 'fog': '#6e0f0b',
    'fur': '#3b3a40', 'fur2': '#5a5860', 'fur3': '#1d1c21', 'tooth': '#e8dcc0', 'gum': '#5a1a1f', 'nose': '#111114',
    'eye': '#ff1a00', 'amber': '#ffb21a', 'earin': '#5a4038', 'tongue': '#9c3a44', 'bronze': '#7a5a2a', 'moon': '#d9e3ff',
    'village': '#3ddc84', 'loups': '#ff3b30', 'gold': '#ffc83d', 'nightblue': '#1a3f8a',
    'cloth': '#ffffff', 'skin': '#6e4a38', 'glass': '#8f7dff', 'glassg': '#4dff88', 'glassr': '#ff4d6a', 'flame': '#ffb347', 'wax': '#d8cfb8',
    'woodl': '#6b4a2c', 'straw': '#b89a4a', 'rust': '#7a3e1c', 'steel': '#8a8d96', 'bone': '#d6ccb4', 'heart': '#b0102a',
    'feather': '#e8e2d6', 'horn': '#6b5d48', 'raven': '#0b0b12', 'beak': '#2a2a30', 'red': '#9c1c2c', 'green': '#1f6a3a', 'leather': '#3a2416', 'white': '#e8e4da', 'velvet': '#6a0f1e', 'masks': '#d9b25a', 'maskt': '#b8bcc8', 'leaf': '#3f6b2a', 'blue': '#4da6ff',
}


def hexrgb(h):
    h = h.lstrip('#')
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1.0,)


def mat(name, glow=0.0, metal=0.0, rough=0.85):
    """One material per palette colour (exported to glTF as MeshStandardMaterial)."""
    key = f'loup_{name}' + (f'_g{glow:g}' if glow else '')
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = bpy.data.materials.new(key)
    if hasattr(m, 'use_nodes'):
        m.use_nodes = True
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf:  # Blender 5.x: a new material may start without nodes
        nt.nodes.clear()
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    bsdf.inputs['Base Color'].default_value = hexrgb(PALETTE[name])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if glow:
        bsdf.inputs['Emission Color'].default_value = hexrgb(PALETTE[name])
        bsdf.inputs['Emission Strength'].default_value = glow
    return m


IRON = lambda: mat('iron', metal=0.85, rough=0.45)  # noqa: E731
RIVET = lambda: mat('iron2', metal=0.9, rough=0.35)  # noqa: E731


def coll():
    c = bpy.data.collections.get('Card')
    if not c:
        c = bpy.data.collections.new('Card')
        bpy.context.scene.collection.children.link(c)
    return c


def reset():
    for o in list(coll().objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)


def obj(name, mesh, material, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, mesh)
    coll().objects.link(o)
    o.location = loc
    o.data.materials.append(material)
    if parent:
        o.parent = parent
    return o


def empty(name, loc, parent=None, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    coll().objects.link(o)
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    o.empty_display_size = 0.1
    if parent:
        o.parent = parent
    return o


def smooth(o, levels=1):
    """Organic part: smooth shading + subdivision (applied at export)."""
    for p in o.data.polygons:
        p.use_smooth = True
    if levels:
        o.modifiers.new('subd', 'SUBSURF').levels = levels
    return o


def prim(kind, name, material, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), parent=None, **kw):
    """bmesh primitive. kind: cube | ico | sphere | cone. `bend(v)` may deform vertices (local, before scale)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    if kind == 'cube':
        bmesh.ops.create_cube(bm, size=1)
    elif kind == 'ico':
        bmesh.ops.create_icosphere(bm, subdivisions=kw.get('sub', 1), radius=1)
    elif kind == 'sphere':
        bmesh.ops.create_uvsphere(bm, u_segments=kw.get('u', 12), v_segments=kw.get('v', 8), radius=1)
    elif kind == 'cone':
        bmesh.ops.create_cone(bm, cap_ends=True, segments=kw.get('seg', 8), radius1=kw.get('r1', 1), radius2=kw.get('r2', 0), depth=kw.get('depth', 1))
    bend = kw.get('bend')
    for v in bm.verts:
        if bend:
            v.co = Vector(bend(v.co.copy()))
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    bm.to_mesh(me)
    bm.free()
    o = obj(name, me, material, loc, parent)
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def slab(name, pts, y0, y1, material, parent=None):
    """Extrudes a polygon of the XZ plane between y0 (front) and y1 (back)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front = [bm.verts.new((x, y0, z)) for x, z in pts]
    back = [bm.verts.new((x, y1, z)) for x, z in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return obj(name, me, material, parent=parent)


def ring(name, outer, inner, y0, y1, material, parent=None):
    """A frame between two outlines with the same number of points (front at y0, back at y1)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    of = [bm.verts.new((x, y0, z)) for x, z in outer]
    ob = [bm.verts.new((x, y1, z)) for x, z in outer]
    inf = [bm.verts.new((x, y0, z)) for x, z in inner]
    inb = [bm.verts.new((x, y1, z)) for x, z in inner]
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((of[i], of[j], inf[j], inf[i]))  # front
        bm.faces.new((ob[i], inb[i], inb[j], ob[j]))  # back
        bm.faces.new((of[i], ob[i], ob[j], of[j]))  # outer wall
        bm.faces.new((inf[i], inf[j], inb[j], inb[i]))  # inner wall
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return obj(name, me, material, parent=parent)


def rect(w, h, n_side=6):
    """Rectangle outline with evenly spaced points (so it can pair with another outline in `ring`)."""
    pts = []
    for (x0, z0), (x1, z1) in (((w / 2, -h / 2), (w / 2, h / 2)), ((w / 2, h / 2), (-w / 2, h / 2)), ((-w / 2, h / 2), (-w / 2, -h / 2)), ((-w / 2, -h / 2), (w / 2, -h / 2))):
        for i in range(n_side):
            t = i / n_side
            pts.append((x0 + (x1 - x0) * t, z0 + (z1 - z0) * t))
    return pts


def ogive(w, bottom, spring, n=12):
    """Pointed (equilateral) arch outline: straight sides from `bottom` to `spring`, then two arcs of radius w."""
    pts = [(w / 2, bottom), (w / 2, spring)]
    for i in range(1, n + 1):  # right arc, centre on the left springing point
        a = math.radians(60 * i / n)
        pts.append((-w / 2 + w * math.cos(a), spring + w * math.sin(a)))
    for i in range(n - 1, -1, -1):  # left arc, centre on the right springing point
        a = math.radians(60 * i / n)
        pts.append((w / 2 - w * math.cos(a), spring + w * math.sin(a)))
    pts.append((-w / 2, bottom))
    # bottom edge, evenly split so outlines of different widths pair up in `ring`
    for i in range(1, 4):
        pts.append((-w / 2 + w * i / 4, bottom))
    return pts


def key_loop(o, path, frames, axes):
    """Keyframes a looping channel; frames = [(frame, value)], same value on each axis index of `axes`."""
    for f, v in frames:
        for i in axes:
            getattr(o, path)[i] = v
            o.keyframe_insert(path, index=i, frame=f)


# ---------- The gothic card ----------

ARCH = dict(w=1.5, bottom=-0.72, spring=0.15)  # window opening


HALO = {'loups': 'fog', 'village': 'nightblue', 'gold': 'nightblue'}


def card(camp, root):
    rnd = random.Random(7)
    # wood planks (slightly uneven) form the body of the card
    n = 5
    for i in range(n):
        x0 = -W / 2 + W * i / n
        dz = rnd.uniform(-0.02, 0.02)
        p = slab(f'plank{i}', [(x0 + 0.008, -H / 2 + 0.01 + dz), (x0 + W / n - 0.008, -H / 2 + 0.01 - dz), (x0 + W / n - 0.008, H / 2 - 0.01 + dz), (x0 + 0.008, H / 2 - 0.01 - dz)],
                 rnd.uniform(0.0, 0.012), T, mat(rnd.choice(['wood', 'wood2', 'wood3'])), root)
    # wrought-iron border with rivets
    ring('border', rect(W, H), rect(W - 0.22, H - 0.22), -0.045, 0.02, IRON(), root)
    ring('border_back', rect(W, H), rect(W - 0.22, H - 0.22), T - 0.02, T + 0.03, IRON(), root)
    for i in range(14):
        t = i / 14
        for k, (x, z) in enumerate(((-W / 2 + 0.055, -H / 2 + H * t + 0.12), (W / 2 - 0.055, -H / 2 + H * t + 0.12))):
            prim('sphere', f'rivet{i}_{k}', RIVET(), (x, -0.05, z), (0.03, 0.02, 0.03), u=6, v=4, parent=root)
    for i in range(8):
        for k, z in enumerate((H / 2 - 0.055, -H / 2 + 0.055)):
            prim('sphere', f'rivetx{i}_{k}', RIVET(), (-W / 2 + 0.3 + i * (W - 0.6) / 7, -0.05, z), (0.03, 0.02, 0.03), u=6, v=4, parent=root)
    # corner spikes: a fleur of three iron thorns
    for k, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        c = empty(f'corner{k}', (sx * (W / 2 - 0.16), -0.05, sz * (H / 2 - 0.16)), root, rot=(0, -math.degrees(math.atan2(sz, sx)) + 90, 0))
        prim('ico', f'corner{k}_boss', RIVET(), (0, 0, 0), (0.07, 0.04, 0.07), parent=c)
        for j, a in enumerate((-35, 0, 35)):
            prim('cone', f'corner{k}_thorn{j}', IRON(), (0, 0, 0), rot=(0, a, 0), seg=4, r1=0.035, r2=0, depth=0.32 if a == 0 else 0.22, parent=c).location = (
                math.sin(math.radians(a)) * 0.12, 0, math.cos(math.radians(a)) * 0.12)
    # pointed-arch window: dark void, red mist, iron arch frame with a finial
    w, b, s = ARCH['w'], ARCH['bottom'], ARCH['spring']
    inner = ogive(w, b, s)
    outer = ogive(w + 0.26, b - 0.13, s - 0.07)
    slab('void', inner, -0.004, 0.0, mat('void'), root)
    ring('arch', outer, inner, -0.13, 0.0, IRON(), root)
    ring('arch_lining', inner, ogive(w - 0.08, b + 0.04, s), -0.03, -0.004, mat('bronze', metal=0.9, rough=0.35), root)
    for k, sx in enumerate((-1, 1)):  # pinnacles flanking the arch
        x = sx * (w / 2 + 0.26)
        prim('cube', f'pin_base{k}', IRON(), (x, -0.06, s - 0.15), (0.05, 0.05, 0.08), parent=root)
        prim('cone', f'pin{k}', IRON(), (x, -0.06, s + 0.08), seg=4, r1=0.04, r2=0, depth=0.38, parent=root)
        prim('ico', f'pin_ball{k}', RIVET(), (x, -0.06, s - 0.06), (0.03,) * 3, parent=root)
        spiral(f'scroll_mid{k}', x, b + 0.35, 0.08, -sx, IRON(), root)
        spiral(f'scroll_top{k}', sx * 0.72, 1.22, 0.11, sx, IRON(), root)
        spiral(f'scroll_low{k}', sx * 1.03, -1.27, 0.06, -sx, IRON(), root)
    for i in range(5):  # nails at both ends of each plank
        x = -W / 2 + W * (i + 0.5) / 5
        for k, z in enumerate((1.56, -1.58)):
            if not (i == 2 and k == 0):
                prim('sphere', f'nail{i}_{k}', RIVET(), (x, -0.01, z), (0.022, 0.012, 0.022), u=6, v=4, parent=root)
    apex = s - 0.07 + (w + 0.26) * math.sin(math.radians(60))
    prim('ico', 'apex_boss', RIVET(), (0, -0.13, apex - 0.02), (0.06, 0.04, 0.06), parent=root)
    # red glow behind the relief: stacked discs, brighter towards the centre (a fake halo, cheap in WebGL)
    for i, (r, g) in enumerate(((0.74, 0.06), (0.62, 0.12), (0.5, 0.22), (0.38, 0.38), (0.26, 0.6))):
        halo = prim('cone', f'halo{i}', mat(HALO[camp], g), (0, -0.005 - i * 0.002, 0.3), rot=(90, 0, 0), seg=24, r1=r, r2=r, depth=0.002, parent=root)
        key_loop(halo, 'scale', [(0, 1), (LOOP / 2, 1.06 + i * 0.03), (LOOP, 1)], (0, 1, 2))
    # name plaque with the camp gem
    plaque = [(-0.85, -1.05), (0.85, -1.05), (0.95, -1.27), (0.85, -1.49), (-0.85, -1.49), (-0.95, -1.27)]
    slab('plaque', plaque, -0.07, 0.0, IRON(), root)
    slab('plaque_inset', [(x * 0.9, -1.27 + (z + 1.27) * 0.75) for x, z in plaque], -0.075, -0.06, mat('wood2'), root)
    gem = prim('ico', 'gem', mat(camp, 4), (0, -0.1, -1.27), (0.1, 0.06, 0.14), sub=1, parent=root)
    key_loop(gem, 'scale', [(0, 1), (LOOP / 2, 1.2), (LOOP, 1)], (0, 1, 2))
    # back: iron straps and a pale moon medallion
    for k, z in enumerate((0.9, -0.9)):
        slab(f'strap{k}', [(-W / 2 + 0.1, z - 0.09), (W / 2 - 0.1, z - 0.09), (W / 2 - 0.1, z + 0.09), (-W / 2 + 0.1, z + 0.09)], T, T + 0.025, IRON(), root)
    prim('cone', 'medallion', IRON(), (0, T + 0.03, 0), rot=(90, 0, 0), seg=24, r1=0.55, r2=0.5, depth=0.05, parent=root)
    moon = [(0.42 * math.cos(math.radians(a)), 0.42 * math.sin(math.radians(a))) for a in range(40, 330, 10)]
    moon += [(0.2 + 0.33 * math.cos(math.radians(a)), 0.08 + 0.33 * math.sin(math.radians(a))) for a in range(300, 40, -10)]
    slab('back_moon', [(-x, z) for x, z in moon], T + 0.06, T + 0.05, mat('moon', 2), root)


# ---------- Organic helpers ----------

def lerp(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def vc_mat(name, rough=0.8):
    """Material whose colour comes from the mesh's vertex colours ('Col'), exported as glTF COLOR_0."""
    key = f'loup_vc_{name}'
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = mat(name, rough=rough).copy()
    m.name = key
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    return m


def paint(me, fn):
    attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        attr.data[i].color = (*fn(tuple(v.co)), 1.0)


def blob(name, elements, parent, material, res=0.016, color=None):
    """One smooth organic mesh from metaballs. elements: (type, (x, y, z), radius, (sx, sy, sz) or None)."""
    mb = bpy.data.metaballs.new(name + '_mb')
    mb.resolution = mb.render_resolution = res
    mb.threshold = 0.6
    for kind, co, r, size, *neg in elements:
        e = mb.elements.new(type=kind)
        e.co, e.radius = co, r
        if size:
            e.size_x, e.size_y, e.size_z = size
        e.use_negative = bool(neg and neg[0])  # 5th item True: carves into the shape
    tmp = bpy.data.objects.new(name + 'Meta', mb)  # its own metaball family (name before the dot)
    coll().objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.metaballs.remove(mb)
    me.name = name
    for p in me.polygons:
        p.use_smooth = True
    if color:
        paint(me, color)
    return obj(name, me, material, parent=parent)


def hit(o, origin, direction):
    """First surface point of `o` (object space) along a ray, or None."""
    bpy.context.view_layer.update()
    ok, loc, normal, _ = o.ray_cast(Vector(origin), Vector(direction).normalized())
    return (loc, normal) if ok else None


def fur(name, base, length, color, parent, count=700, seed=1):
    """Hundreds of flattened fur clumps growing from `base`'s surface, swept back towards +Y. One mesh."""
    rnd = random.Random(seed)
    verts = list(base.data.vertices)
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    cols = []
    for v in rnd.sample(verts, min(count, len(verts))):
        co, n = v.co.copy(), v.normal.copy()
        ln = length(tuple(co)) * rnd.uniform(0.75, 1.25)
        if ln <= 0:
            continue
        d = (n * 0.55 + Vector((0, 1, 0)) * 0.8 + Vector((0, 0, -0.25)) + Vector((rnd.uniform(-.2, .2), 0, rnd.uniform(-.2, .2)))).normalized()
        u = d.orthogonal().normalized()
        w = d.cross(u)
        wd = ln * 0.2
        base_c = co - n * 0.004
        ring_v = [bm.verts.new(base_c + (u * math.cos(a) * wd + w * math.sin(a) * wd * 0.45)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]
        tip = bm.verts.new(co + d * ln)
        for i in range(4):
            bm.faces.new((ring_v[i], ring_v[(i + 1) % 4], tip))
        c = color(tuple(co))
        j = rnd.uniform(0.85, 1.12)
        cols += [tuple(x * 0.7 * j for x in c)] * 4 + [tuple(min(1, x * 1.05 * j) for x in c)]
    bm.to_mesh(me)
    bm.free()
    attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols):
        attr.data[i].color = (*c, 1.0)
    o = obj(name, me, base.active_material, parent=parent)
    o.location, o.rotation_euler = base.location.copy(), base.rotation_euler.copy()
    return o


def spiral(name, x, z, size, flip, material, parent, turns=1.6, y=-0.035):
    """Wrought-iron scroll: a flat spiral with a tail, as a bevelled curve turned into a mesh."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.014
    cu.bevel_resolution = 1
    sp = cu.splines.new('POLY')
    pts = []
    n = 40
    for i in range(n + 1):
        t = turns * 2 * math.pi * i / n
        r = size * (0.2 + 0.8 * i / n)
        pts.append((flip * r * math.cos(t), y, r * math.sin(t)))
    pts.append((pts[-1][0] + flip * size * 0.2, y, pts[-1][2] - size * 1.2))
    sp.points.add(len(pts) - 1)
    for p, (px, py, pz) in zip(sp.points, pts):
        p.co = (px, py, pz, 1)
    tmp = bpy.data.objects.new(name + 'Curve', cu)
    coll().objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    return obj(name, me, material, (x, 0, z), parent)


def merge_static(root):
    """Joins the non-animated meshes per material (fewer nodes and draw calls in three.js)."""
    animated = {o for o in coll().objects if o.animation_data and o.animation_data.action}

    def moving(o):
        while o:
            if o in animated:
                return True
            o = o.parent
        return False

    groups = {}
    for o in coll().objects:
        if o.type == 'MESH' and not moving(o) and not o.modifiers and not o.data.color_attributes:
            groups.setdefault(o.active_material.name, []).append(o)
    for objs in groups.values():
        if len(objs) > 1:
            with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
                bpy.ops.object.join()


# ---------- High reliefs ----------

# linear values (vertex colours are not gamma-corrected): about #5a5550, #2a2724, #a89c88, #6e5338
GREY, DARK, CREAM, TAN, BLACK = (0.1, 0.09, 0.08), (0.023, 0.02, 0.018), (0.39, 0.33, 0.25), (0.16, 0.088, 0.04), (0.006, 0.006, 0.006)
EYES = ((-0.11, -0.27, 0.085), (0.11, -0.27, 0.085))


def wolf_coat(c):
    """Grey wolf coat: dark saddle on top, cream underneath and on the cheeks, tan muzzle, pale mask, black lips."""
    x, y, z = c
    col = lerp(GREY, DARK, smoothstep(0.1, 0.32, z) * 0.75)
    col = lerp(col, CREAM, smoothstep(-0.02, -0.16, z))
    col = lerp(col, CREAM, smoothstep(0.1, 0.22, abs(x)) * smoothstep(0.06, -0.08, z) * 0.6)
    col = lerp(col, TAN, smoothstep(-0.26, -0.42, y) * smoothstep(-0.06, 0.03, z) * 0.75)
    for e in EYES:
        dist = (Vector(c) - Vector(e)).length
        col = lerp(col, CREAM, (1 - smoothstep(0.035, 0.08, dist)) * 0.65)
        col = lerp(col, BLACK, 1 - smoothstep(0.018, 0.034, dist))
    if y < -0.22:
        col = lerp(col, BLACK, 1 - smoothstep(0.0, 0.025, abs(z + 0.075)))
    j = 0.92 + 0.16 * ((math.sin(x * 91 + y * 37) * math.sin(z * 53 + x * 17)) * 0.5 + 0.5)
    return tuple(v * j for v in col)


def wolf_fur(c):
    x, y, z = c
    if y < -0.4 or (y < -0.2 and z < -0.05):
        return 0  # nose and lips stay bare
    if any((Vector(c) - Vector(e)).length < 0.06 for e in EYES):
        return 0
    if y > 0.08:
        return 0.13  # neck mane
    if abs(x) > 0.13 and z < 0.06:
        return 0.09  # cheek ruff
    if y < -0.26:
        return 0.018  # short muzzle fur
    return 0.035


def r_loup(root):
    """Realistic grey wolf head, mounted like a trophy in the window: snarls, turns, ears twitch."""
    coat = vc_mat('fur', rough=0.85)
    head = empty('head', (0, -0.22, 0.3), root)
    head.scale = (1.5, 1.5, 1.5)
    E, B = 'ELLIPSOID', 'BALL'
    skull = blob('skull', [
        (E, (0, 0.02, 0.08), 0.3, (1.0, 1.15, 0.85)),  # cranium
        (E, (0, -0.19, 0.07), 0.2, (0.9, 0.8, 0.7)),  # forehead, stop
        (E, (0, -0.3, -0.005), 0.16, (1.05, 1.1, 0.95)), (E, (0, -0.4, -0.02), 0.13, (1.0, 1.1, 0.9)),  # muzzle
        (E, (0, -0.48, -0.035), 0.1, (1.0, 1.0, 0.85)),
        (E, (-0.15, -0.11, -0.05), 0.17, (1, 1.2, 0.9)), (E, (0.15, -0.11, -0.05), 0.17, (1, 1.2, 0.9)),  # cheeks
        (B, (-0.1, -0.23, 0.14), 0.08, None), (B, (0.1, -0.23, 0.14), 0.08, None),  # brows
        (E, (0, 0.26, -0.2), 0.32, (1.1, 1.2, 1.0)), (E, (0, -0.04, -0.2), 0.18, (1, 1.3, 0.7)),  # neck, throat
    ], head, coat, color=wolf_coat)
    fur('skull_fur', skull, wolf_fur, wolf_coat, head, count=1500)
    skull.modifiers.new('dec', 'DECIMATE').ratio = 0.35  # after the fur, which grows from the full-resolution surface
    # nose, eyes, ears placed on the surface by ray casts
    tip = hit(skull, (0, -1.5, -0.01), (0, 1, 0))
    nose = smooth(prim('ico', 'nose', mat('nose', rough=0.25), tip[0] + Vector((0, 0.012, 0.012)), (0.055, 0.035, 0.04), sub=2, parent=head), 0)
    for i, (ex, ey, ez) in enumerate(EYES):
        h = hit(skull, (ex, -1.5, ez), (0, 1, 0))
        at = h[0] + Vector((0, 0.008, 0))
        prim('ico', f'eye{i}', mat('amber', 3, rough=0.1), at, (0.03, 0.016, 0.017), rot=(0, 18 if ex < 0 else -18, 0), sub=2, parent=head)
        prim('ico', f'pupil{i}', mat('nose', rough=0.1), at + Vector((0, -0.012, 0)), (0.011, 0.005, 0.012), sub=1, parent=head)
    ears = []
    for i, x in enumerate((-0.16, 0.16)):
        h = hit(skull, (x, 0.0, 1.0), (0, 0, -1))
        ear = empty(f'ear{i}', h[0] - Vector((0, 0, 0.02)), head, rot=(-18, -18 if x < 0 else 18, 0))
        prim('cone', f'ear{i}_out', mat('fur3', rough=0.9), (0, 0.01, 0.13), seg=6, r1=0.1, r2=0.004, depth=0.28, scale=(1, 0.45, 1), parent=ear)
        prim('cone', f'ear{i}_in', mat('earin', rough=0.9), (0, -0.025, 0.11), seg=6, r1=0.07, r2=0.003, depth=0.21, scale=(1, 0.3, 1), parent=ear)
        for k in range(5):  # pale tufts inside the ear
            prim('cone', f'ear{i}_tuft{k}', mat('fur2', rough=0.9), (rnd_x := (k - 2) * 0.018, -0.04, 0.03 + k % 2 * 0.02), rot=(-15, rnd_x * 300, 0), seg=4, r1=0.012, r2=0, depth=0.1, parent=ear)
        ears.append(ear)
    # upper teeth hanging from the muzzle
    tooth = mat('tooth', rough=0.35)
    for i, x in enumerate((-0.042, 0.042)):
        h = hit(skull, (x, -0.42, -1.0), (0, 0, 1))
        prim('cone', f'fang{i}', tooth, h[0] - Vector((0, 0, 0.035)), rot=(182, 0, 0), seg=6, r1=0.016, r2=0.002, depth=0.085, parent=head)
    for i, x in enumerate((-0.024, -0.008, 0.008, 0.024)):
        h = hit(skull, (x, -0.49, -1.0), (0, 0, 1))
        if h:
            prim('cone', f'incisor{i}', tooth, h[0] - Vector((0, 0, 0.012)), rot=(180, 0, 0), seg=4, r1=0.008, r2=0.002, depth=0.03, parent=head)
    # lower jaw, open in a snarl, with tongue and fangs
    jaw = empty('jaw', (0, -0.14, -0.13), head)
    jawm = blob('jaw_mesh', [
        (E, (0, -0.1, -0.02), 0.11, (0.9, 1.7, 0.55)), (E, (0, -0.25, -0.03), 0.085, (0.85, 1.6, 0.55)),
    ], jaw, coat, color=lambda c: lerp(CREAM, BLACK, 1 - smoothstep(0.0, 0.02, abs(c[2] + 0.0))))
    smooth(prim('ico', 'tongue', mat('tongue', rough=0.35), (0, -0.2, 0.01), (0.055, 0.11, 0.018), sub=2, parent=jaw), 0)
    for i, x in enumerate((-0.05, 0.05)):
        prim('cone', f'lfang{i}', tooth, (x * 0.8, -0.28, 0.025), seg=6, r1=0.012, r2=0.002, depth=0.055, parent=jaw)
    # animation: head turns towards the left, snarls twice, ears twitch
    d = math.radians
    key_loop(head, 'rotation_euler', [(0, d(-26)), (24, d(-18)), (48, d(-32)), (LOOP, d(-26))], (2,))
    key_loop(head, 'rotation_euler', [(0, d(10)), (36, d(4)), (LOOP, d(10))], (0,))
    key_loop(jaw, 'rotation_euler', [(0, d(14)), (10, d(3)), (20, d(18)), (30, d(4)), (50, d(14)), (LOOP, d(14))], (0,))
    for i, ear in enumerate(ears):
        base = ear.rotation_euler[0]
        key_loop(ear, 'rotation_euler', [(0, base), (40 + i * 4, base), (44 + i * 4, base - d(14)), (50 + i * 4, base), (LOOP, base)], (0,))


# ---------- Shared builders for the other roles ----------

def tube(name, pts, material, parent, loc=(0, 0, 0), bevel=0.02, res=2):
    """Bevelled curve through pts [(x, y, z, radius scale)] → mesh. For bows, staffs, chains, horns, handles."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = bevel
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, (x, y, z, r) in zip(sp.points, pts):
        p.co = (x, y, z, 1)
        p.radius = r
    tmp = bpy.data.objects.new(name + 'Curve', cu)
    coll().objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    for poly in me.polygons:
        poly.use_smooth = True
    return obj(name, me, material, loc, parent)


def arc(cx, cz, r, a0, a1, n=12, y=0.0, taper=None):
    """Points of an arc in the XZ plane; taper(t) gives the radius scale along it."""
    out = []
    for i in range(n + 1):
        t = i / n
        a = math.radians(a0 + (a1 - a0) * t)
        out.append((cx + r * math.cos(a), y, cz + r * math.sin(a), taper(t) if taper else 1.0))
    return out


def cloth_coat(base, inner=(0.004, 0.004, 0.005)):
    """Cloth colour: soft vertical folds, darker deep inside the hood."""
    def fn(c):
        x, y, z = c
        fold = 0.78 + 0.22 * (math.sin(x * 22 + math.sin(z * 5) * 2) * 0.5 + 0.5)
        col = tuple(v * fold for v in base)
        depth = (Vector(c) - Vector((0, -0.18, 0.1))).length
        return lerp(inner, col, smoothstep(0.12, 0.3, depth) if z > -0.15 else 1)
    return fn


def lin(hexcol):
    return hexrgb(hexcol)[:3]


def lathe(name, rings, seg, material, parent, color=None, folds=9):
    """Surface of revolution from rings [(z, rx, ry, fold amplitude)], top to bottom, front towards -Y."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rows = []
    for z, rx, ry, amp in rings:
        rows.append([bm.verts.new((math.cos(a) * rx * (1 + amp * math.sin(a * folds + z * 4)), math.sin(a) * ry * (1 + amp * math.sin(a * folds + z * 4)), z))
                     for a in (2 * math.pi * k / seg for k in range(seg))])
    for i in range(len(rows) - 1):
        for k in range(seg):
            bm.faces.new((rows[i][k], rows[i + 1][k], rows[i + 1][(k + 1) % seg], rows[i][(k + 1) % seg]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    if color:
        paint(me, color)
    return obj(name, me, material, parent=parent)


def folds_color(base, folds=9):
    """Cloth shading baked in: darker in the valleys of the folds, darker at the hem."""
    def fn(c):
        x, y, z = c
        a = math.atan2(y, x)
        k = 0.7 + 0.3 * (math.sin(a * folds + z * 4) * 0.5 + 0.5)
        return tuple(v * k for v in base)
    return fn


def hood_shell(name, parent, material, base, peak=True):
    """A real hood: an egg-shaped shell pointed at the back, open at the front, given thickness."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        x, y, z = x * 0.3, y * (0.32 if y < 0 else 0.14), z * 0.36  # flat back: stays in front of the card
        if peak and z > 0:
            k = (z / 0.36) ** 3
            y += 0.14 * k
            z += 0.12 * k
        v.co = Vector((x, y, z))
    kill = [f for f in bm.faces if (lambda c: (c.y < -0.05 and (c.x / 0.2) ** 2 + ((c.z + 0.01) / 0.25) ** 2 < 1) or c.z < -0.26)(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    for v in bm.verts:  # snap the opening's rim onto a clean oval
        if v.is_boundary and v.co.y < 0 and v.co.z > -0.24:
            ex, ez = v.co.x / 0.2, (v.co.z + 0.01) / 0.25
            k = 1 / max(1e-6, math.hypot(ex, ez))
            v.co.x, v.co.z = ex * k * 0.2, ez * k * 0.25 - 0.01
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True

    def col(c):
        x, y, z = c
        inside = smoothstep(0.0, -0.25, y) * (1 - smoothstep(0.18, 0.3, abs(x) + max(0, abs(z) - 0.1)))
        k = 0.75 + 0.25 * (math.sin(math.atan2(z, x) * 7) * 0.5 + 0.5)
        return lerp(tuple(v * k for v in base), (0.004, 0.004, 0.005), inside * 0.8)
    paint(me, col)
    o = obj(name, me, material, parent=parent)
    sol = o.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.03
    sol.offset = 1
    return o


def hooded(name, root, cloth, loc=(0, -0.28, 0.3), s=1.55, eyes=None, skin='#6e4a38', hands=None, beard=False, peak=True, face_paint=None):
    """Hooded bust in high relief: draped cloak, a real hood, a face set back in its shadow, optional sleeves and hands."""
    bust = empty(name, loc, root)
    bust.scale = (s, s, s)
    base = tuple(min(1, v * 1.6) for v in lin(cloth))
    clothm = vc_mat('cloth', rough=0.9)
    lathe(f'{name}_cloak', [(-0.18, 0.15, 0.13, 0.0), (-0.27, 0.3, 0.2, 0.02), (-0.36, 0.44, 0.26, 0.03), (-0.5, 0.47, 0.29, 0.05), (-0.68, 0.5, 0.3, 0.06)],
          36, clothm, bust, color=folds_color(base))
    hood_shell(f'{name}_hood', bust, clothm, base, peak)
    sk = lin(skin)
    prim('sphere', f'{name}_shadow', mat('void'), (0, 0.0, 0.0), (0.2, 0.1, 0.25), u=16, v=10, parent=bust)  # inside of the hood
    face = smooth(prim('sphere', f'{name}_face', vc_mat('skin'), (0, -0.07, -0.01), (0.14, 0.12, 0.19), u=16, v=12, parent=bust), 1)
    paint(face.data, face_paint or (lambda c: tuple(v * (0.15 + 0.6 * smoothstep(0.15, -0.5, c[2] * 0.5 - (c[1] + 0.12))) for v in sk)))
    smooth(prim('cone', f'{name}_nose', vc_mat('skin'), (0, -0.2, -0.02), rot=(90, 0, 0), seg=6, r1=0.03, r2=0.012, depth=0.07, parent=bust), 0)
    paint(bpy.data.objects[f'{name}_nose'].data, lambda c: tuple(v * 0.6 for v in sk))
    if eyes:
        for i, x in enumerate((-0.05, 0.05)):
            prim('ico', f'{name}_eye{i}', mat(eyes, 2.5, rough=0.2), (x, -0.185, 0.035), (0.018, 0.008, 0.009), sub=1, parent=bust)
    if beard:
        blob(f'{name}_beard', [(E_, (0, -0.17, -0.1), 0.14, (1.1, 0.6, 1.0)), (E_, (0, -0.22, -0.3), 0.12, (0.95, 0.55, 1.6)), (B_, (0, -0.25, -0.5), 0.07, None)],
             bust, vc_mat('skin'), color=lambda c: tuple(v * (0.8 + 0.2 * math.sin(c[0] * 120)) for v in lin('#cfc8ba')))
    if hands:
        hx, hy, hz = hands
        for k, sx in enumerate((-1, 1)):
            tube(f'{name}_sleeve{k}', [(sx * 0.36, -0.02, -0.38, 1.0), (sx * 0.36, -0.2, -0.52, 0.95), (hx + sx * 0.17, hy + 0.06, hz, 0.8)], clothm, bust, bevel=0.085, res=3)
            paint(bpy.data.objects[f'{name}_sleeve{k}'].data, lambda c: tuple(v * 0.8 for v in base))
            smooth(prim('ico', f'{name}_hand{k}', vc_mat('skin'), (hx + sx * 0.1, hy - 0.02, hz), (0.055, 0.07, 0.045), sub=2, parent=bust), 0)
            paint(bpy.data.objects[f'{name}_hand{k}'].data, lambda c: tuple(v * 0.8 for v in sk))
    key_loop(bust, 'scale', [(0, s), (LOOP / 2, s * 1.015), (LOOP, s)], (2,))  # breathing
    return bust


def make_coat(base, top, under, muzzle, eyes, lip_z, patch=None):
    """Animal coat in the wolf's manner, with other colours. patch(c, col) may add markings."""
    base, top, under, muzzle = (lin(h) for h in (base, top, under, muzzle))

    def fn(c):
        x, y, z = c
        col = lerp(base, top, smoothstep(0.1, 0.32, z) * 0.75)
        col = lerp(col, under, smoothstep(-0.02, -0.16, z))
        col = lerp(col, under, smoothstep(0.1, 0.22, abs(x)) * smoothstep(0.06, -0.08, z) * 0.6)
        col = lerp(col, muzzle, smoothstep(-0.26, -0.42, y) * smoothstep(-0.06, 0.03, z) * 0.75)
        for e in eyes:
            d = (Vector(c) - Vector(e)).length
            col = lerp(col, BLACK, 1 - smoothstep(0.016, 0.032, d))
        if y < -0.22:
            col = lerp(col, BLACK, 1 - smoothstep(0.0, 0.022, abs(z - lip_z)))
        if patch:
            col = patch(c, col)
        j = 0.92 + 0.16 * ((math.sin(x * 91 + y * 37) * math.sin(z * 53 + x * 17)) * 0.5 + 0.5)
        return tuple(v * j for v in col)
    return fn


def make_fur(eyes, neck=0.13, cheek=0.09, muzzle=0.018, top=0.035, bare_y=-0.4, lip_z=-0.05):
    def fn(c):
        x, y, z = c
        if y < bare_y or (y < -0.2 and z < lip_z):
            return 0
        if any((Vector(c) - Vector(e)).length < 0.06 for e in eyes):
            return 0
        if y > 0.08:
            return neck
        if abs(x) > 0.13 and z < 0.06:
            return cheek
        if y < -0.26:
            return muzzle
        return top
    return fn


def beast(root, els, coat, furlen, eyes, eye_mat, ears, loc=(0, -0.22, 0.3), scale=1.5, fangs=True, jaw=None, jaw_open=12, pupil=(0.011, 0.005, 0.012), fur_count=1500, turn=-26):
    """Animal head in high relief (same recipe as the wolf). ears: [(x, tilt, side, r, depth, outer, inner)]."""
    head = empty('head', loc, root)
    head.scale = (scale,) * 3
    skin = vc_mat('fur', rough=0.85)
    skull = blob('skull', els, head, skin, color=coat)
    fur('skull_fur', skull, furlen, coat, head, count=fur_count)
    skull.modifiers.new('dec', 'DECIMATE').ratio = 0.35
    tip = hit(skull, (0, -1.5, -0.01), (0, 1, 0))
    if tip:
        smooth(prim('ico', 'nose', mat('nose', rough=0.25), tip[0] + Vector((0, 0.012, 0.012)), (0.05, 0.032, 0.036), sub=2, parent=head), 0)
    for i, e in enumerate(eyes):
        h = hit(skull, (e[0], -1.5, e[2]), (0, 1, 0))
        at = h[0] + Vector((0, 0.008, 0)) if h else Vector(e)
        prim('ico', f'eye{i}', eye_mat[i] if isinstance(eye_mat, list) else eye_mat, at, (0.028, 0.015, 0.016), rot=(0, 18 if e[0] < 0 else -18, 0), sub=2, parent=head)
        prim('ico', f'pupil{i}', mat('nose', rough=0.1), at + Vector((0, -0.011, 0)), pupil, sub=1, parent=head)
    ear_objs = []
    for i, (x, tilt, side, r, depth, outer, inner) in enumerate(ears):
        h = hit(skull, (x, 0.0, 1.0), (0, 0, -1))
        ear = empty(f'ear{i}', (h[0] if h else Vector((x, 0, 0.25))) - Vector((0, 0, 0.02)), head, rot=(tilt, side, 0))
        prim('cone', f'ear{i}_out', mat(outer, rough=0.9), (0, 0.01, depth * 0.45), seg=6, r1=r, r2=0.004, depth=depth, scale=(1, 0.45, 1), parent=ear)
        prim('cone', f'ear{i}_in', mat(inner, rough=0.9), (0, -0.025, depth * 0.38), seg=6, r1=r * 0.7, r2=0.003, depth=depth * 0.75, scale=(1, 0.3, 1), parent=ear)
        ear_objs.append(ear)
    if fangs:
        for i, x in enumerate((-0.042, 0.042)):
            h = hit(skull, (x, -0.42, -1.0), (0, 0, 1))
            if h:
                prim('cone', f'fang{i}', mat('tooth', rough=0.35), h[0] - Vector((0, 0, 0.03)), rot=(182, 0, 0), seg=6, r1=0.014, r2=0.002, depth=0.07, parent=head)
    jaw_o = None
    if jaw:
        jaw_o = empty('jaw', (0, -0.14, -0.13), head)
        blob('jaw_mesh', jaw, jaw_o, skin, color=lambda c: lerp(lin('#a89c88'), BLACK, 1 - smoothstep(0.0, 0.02, abs(c[2]))))
    d = math.radians
    key_loop(head, 'rotation_euler', [(0, d(turn)), (24, d(turn + 8)), (48, d(turn - 6)), (LOOP, d(turn))], (2,))
    key_loop(head, 'rotation_euler', [(0, d(8)), (36, d(3)), (LOOP, d(8))], (0,))
    if jaw_o:
        key_loop(jaw_o, 'rotation_euler', [(0, d(jaw_open)), (20, d(jaw_open * 0.3)), (40, d(jaw_open)), (LOOP, d(jaw_open))], (0,))
    for i, ear in enumerate(ear_objs):
        base = ear.rotation_euler[0]
        key_loop(ear, 'rotation_euler', [(0, base), (40 + i * 4, base), (44 + i * 4, base - d(14)), (50 + i * 4, base), (LOOP, base)], (0,))
    return head, skull


E_, B_ = 'ELLIPSOID', 'BALL'


def canine_skull(muzzle=1.0, width=1.0, short=0.0):
    """Wolf-like skull elements; muzzle stretches the snout, short pulls it back (bear)."""
    m = muzzle
    return [
        (E_, (0, 0.02, 0.08), 0.3, (1.0 * width, 1.15, 0.85)), (E_, (0, -0.19, 0.07), 0.2, (0.9 * width, 0.8, 0.7)),
        (E_, (0, -0.3 * m + short, -0.005), 0.16, (1.05 * width, 1.1, 0.95)), (E_, (0, -0.4 * m + short, -0.02), 0.13, (1.0 * width, 1.1, 0.9)),
        (E_, (0, -0.48 * m + short, -0.035), 0.1, (1.0 * width, 1.0, 0.85)),
        (E_, (-0.15 * width, -0.11, -0.05), 0.17, (1, 1.2, 0.9)), (E_, (0.15 * width, -0.11, -0.05), 0.17, (1, 1.2, 0.9)),
        (B_, (-0.1, -0.23, 0.14), 0.08, None), (B_, (0.1, -0.23, 0.14), 0.08, None),
        (E_, (0, 0.26, -0.2), 0.32, (1.1 * width, 1.2, 1.0)), (E_, (0, -0.04, -0.2), 0.18, (1, 1.3, 0.7)),
    ]


CANINE_JAW = [(E_, (0, -0.1, -0.02), 0.11, (0.9, 1.7, 0.55)), (E_, (0, -0.25, -0.03), 0.085, (0.85, 1.6, 0.55))]


def glass(name, color, glow=1.5):
    m = mat(color, glow, rough=0.05)
    return m


# ---------- Roles ----------

def r_villageois(root):
    hooded('peasant', root, '#5a4630', hands=(0.0, -0.42, -0.48), eyes=None)
    wood, iron = mat('woodl', rough=0.8), mat('steel', metal=0.9, rough=0.35)
    fork = empty('fork', (0.52, -0.72, -0.05), root, rot=(0, -10, 0))
    tube('fork_shaft', [(0, 0, -0.9, 1), (0, 0, 0.75, 1)], wood, fork, bevel=0.025)
    tube('fork_bar', [(-0.12, 0, 0.75, 1), (0.12, 0, 0.75, 1)], iron, fork, bevel=0.018)
    for i, x in enumerate((-0.12, 0, 0.12)):
        tube(f'fork_tine{i}', [(x, 0, 0.75, 1), (x * 1.1, -0.01, 1.05, 0.5)], iron, fork, bevel=0.014)
    lamp = empty('lantern', (-0.5, -0.7, -0.35), root)
    tube('lantern_hook', arc(0, 0.2, 0.06, 0, 180, 8), iron, lamp, bevel=0.01)
    for i, (x, y) in enumerate(((-0.08, -0.08), (0.08, -0.08), (-0.08, 0.08), (0.08, 0.08))):
        tube(f'lantern_bar{i}', [(x, y, -0.12, 1), (x, y, 0.12, 1)], iron, lamp, bevel=0.008)
    prim('cone', 'lantern_roof', iron, (0, 0, 0.17), seg=4, r1=0.13, r2=0.02, depth=0.1, rot=(0, 0, 45), parent=lamp)
    prim('cube', 'lantern_base', iron, (0, 0, -0.13), (0.19, 0.19, 0.03), parent=lamp)
    flame = prim('ico', 'lantern_flame', mat('flame', 6), (0, 0, -0.02), (0.035, 0.035, 0.07), sub=2, parent=lamp)
    key_loop(flame, 'scale', [(0, 1), (6, 1.25), (14, 0.9), (24, 1.15), (36, 0.95), (50, 1.2), (LOOP, 1)], (2,))
    key_loop(lamp, 'rotation_euler', [(0, math.radians(-6)), (LOOP / 2, math.radians(6)), (LOOP, math.radians(-6))], (1,))


def r_voyante(root):
    hooded('seer', root, '#3a2358', eyes='glass', hands=(0, -0.48, -0.42))
    ball = empty('ball', (0, -0.62, -0.32), root)
    prim('sphere', 'ball_glass', mat('glass', 0.35, rough=0.05), (0, 0, 0), (0.2, 0.2, 0.2), u=24, v=16, parent=ball)
    core = prim('ico', 'ball_core', mat('blue', 4), (0, 0, 0), (0.07, 0.05, 0.09), sub=2, parent=ball)
    key_loop(core, 'rotation_euler', [(0, 0), (LOOP, math.radians(360))], (2,))
    key_loop(core, 'scale', [(0, 1), (LOOP / 2, 1.5), (LOOP, 1)], (0, 1, 2))
    iron = mat('bronze', metal=0.9, rough=0.35)
    prim('cone', 'ball_stand', iron, (0, 0, -0.24), seg=8, r1=0.13, r2=0.08, depth=0.1, parent=ball)
    for i in range(3):
        a = math.radians(i * 120 + 90)
        tube(f'ball_claw{i}', [(0.08 * math.cos(a), 0.08 * math.sin(a), -0.2, 1), (0.17 * math.cos(a), 0.17 * math.sin(a), -0.1, 0.7), (0.14 * math.cos(a), 0.14 * math.sin(a), 0.0, 0.3)], iron, ball, bevel=0.015)


def r_sorciere(root):
    bust = hooded('witch', root, '#1f2a1c', eyes='glassg', loc=(0, -0.1, 0.25), peak=False)
    hat = empty('hat', (0, 0.0, 0.42), bust, rot=(-12, 0, 8))
    prim('cone', 'hat_brim', mat('nose', rough=0.8), (0, 0, 0), seg=24, r1=0.42, r2=0.4, depth=0.025, parent=hat)
    tube('hat_cone', [(0, 0, 0, 1), (0, 0.02, 0.25, 0.65), (0.05, 0.08, 0.45, 0.3), (0.16, 0.14, 0.58, 0.05)], mat('nose', rough=0.8), hat, bevel=0.22, res=4)
    tube('hat_band', [(0.215 * math.cos(math.radians(a)), 0.215 * math.sin(math.radians(a)), 0.04, 1) for a in range(0, 361, 15)], mat('bronze', metal=0.8, rough=0.4), hat, bevel=0.02)
    pot = empty('cauldron', (0, -0.55, -0.62), root)
    blob('cauldron_body', [(E_, (0, 0, 0), 0.3, (1.2, 1.2, 0.95)), (E_, (0, 0, 0.22), 0.26, (1.05, 1.05, 0.6), True)], pot, vc_mat('iron'), color=lambda c: lin('#26262c'))
    tube('cauldron_rim', [(0.31 * math.cos(math.radians(a)), 0.31 * math.sin(math.radians(a)), 0.13, 1) for a in range(0, 361, 15)], mat('iron', metal=0.85, rough=0.45), pot, bevel=0.03)
    prim('cone', 'brew', mat('glassg', 3), (0, 0, 0.1), seg=24, r1=0.28, r2=0.28, depth=0.01, parent=pot)
    for i in range(4):
        x, y = (-0.1, 0.05, 0.12, -0.02)[i], (0.05, -0.1, 0.08, -0.04)[i]
        bub = prim('ico', f'bubble{i}', mat('glassg', 4), (x, y, 0.12), (0.035,) * 3, sub=1, parent=pot)
        f0 = i * 18
        key_loop(bub, 'location', [(0, 0.12), (f0, 0.12), (f0 + 24, 0.4), (min(f0 + 25, LOOP), 0.12), (LOOP, 0.12)], (2,))
    for i, (x, col) in enumerate(((-0.62, 'glassr'), (0.62, 'glassg'))):
        b = empty(f'potion{i}', (x, -0.5, -0.75), root)
        prim('sphere', f'potion{i}_body', mat(col, 1.5, rough=0.05), (0, 0, 0), (0.12, 0.12, 0.13), u=16, v=10, parent=b)
        tube(f'potion{i}_neck', [(0, 0, 0.1, 1), (0, 0, 0.24, 1)], mat(col, 0.5, rough=0.05), b, bevel=0.035)
        prim('cone', f'potion{i}_cork', mat('woodl'), (0, 0, 0.27), seg=8, r1=0.04, r2=0.045, depth=0.06, parent=b)


def r_chasseur(root):
    hooded('hunter', root, '#2f3a22', hands=(-0.25, -0.45, -0.3), loc=(0.12, -0.15, 0.15))
    bow = empty('bow', (-0.45, -0.55, -0.15), root)
    wood = mat('woodl', rough=0.7)
    tube('bow_limb', arc(0.55, 0, 0.75, 135, 225, 16, taper=lambda t: 1 - abs(t - 0.5) * 1.1), wood, bow, bevel=0.03)
    (tx, _, tz, _), (bx, _, bz, _) = arc(0.55, 0, 0.75, 135, 225, 1)
    nx = tx + 0.22  # string drawn back to the nock
    tube('string', [(tx, 0, tz, 1), (nx, 0, 0, 1), (bx, 0, bz, 1)], mat('wax'), bow, bevel=0.006)
    tube('arrow_shaft', [(nx, 0, 0, 1), (nx - 0.9, 0, 0, 1)], wood, bow, bevel=0.012)
    prim('cone', 'arrow_head', mat('steel', metal=0.9, rough=0.3), (nx - 0.95, 0, 0), rot=(0, -90, 0), seg=4, r1=0.035, r2=0, depth=0.1, parent=bow)
    for i, a in enumerate((0, 120, 240)):
        prim('cube', f'fletch{i}', mat('feather'), (nx - 0.06, 0, 0), (0.09, 0.004, 0.035), rot=(a, 0, 0), parent=bow)
    key_loop(bow, 'rotation_euler', [(0, math.radians(-3)), (LOOP / 2, math.radians(3)), (LOOP, math.radians(-3))], (1,))  # aiming


def r_petitefille(root):
    hooded('girl', root, '#7a0f16', eyes='amber', s=1.05, loc=(0, -0.26, 0.05), hands=(0, -0.4, -0.38), skin='#8a6250')
    candle = empty('candle', (0, -0.72, -0.4), root)
    tube('candle_wax', [(0, 0, 0, 1), (0, 0, 0.2, 1)], mat('wax', rough=0.5), candle, bevel=0.035)
    prim('cone', 'candle_dish', mat('bronze', metal=0.8, rough=0.4), (0, 0, -0.01), seg=16, r1=0.1, r2=0.08, depth=0.03, parent=candle)
    flame = prim('ico', 'candle_flame', mat('flame', 7), (0, 0, 0.26), (0.025, 0.025, 0.06), sub=2, parent=candle)
    key_loop(flame, 'scale', [(0, 1), (7, 1.3), (15, 0.85), (26, 1.2), (40, 0.9), (55, 1.25), (LOOP, 1)], (2,))


def r_ancien(root):
    hooded('elder', root, '#4a4a52', beard=True, eyes='moon', hands=(0.32, -0.38, -0.25))
    staff = empty('staff', (0.48, -0.42, 0.0), root, rot=(0, 6, 0))
    wood = mat('woodl', rough=0.8)
    tube('staff_shaft', [(0, 0, -1.0, 1), (0.02, 0, 0.3, 1), (0.0, 0, 0.75, 0.9)], wood, staff, bevel=0.03)
    tube('staff_curl', [(0.0, 0, 0.75, 0.9)] + [(0.12 + 0.12 * math.cos(math.radians(a)), 0, 0.9 + 0.12 * math.sin(math.radians(a)), 0.8 - a / 900) for a in range(180, -200, -20)], wood, staff, bevel=0.03)
    orb = prim('ico', 'staff_orb', mat('moon', 4), (0.12, 0, 0.9), (0.05,) * 3, sub=2, parent=staff)
    key_loop(orb, 'scale', [(0, 1), (LOOP / 2, 1.4), (LOOP, 1)], (0, 1, 2))


def collar(parent, z, y0, r, spikes=False, chain=False):
    iron = mat('iron', metal=0.85, rough=0.45)
    tube('collar', [(r * math.cos(math.radians(a)), y0 + r * 0.8 * math.sin(math.radians(a)), z, 1) for a in range(0, 361, 15)], iron, parent, bevel=0.035)
    if spikes:
        for k in range(9):
            a = math.radians(200 + k * 17.5)
            x, y = r * math.cos(a), y0 + r * 0.8 * math.sin(a)
            prim('cone', f'spike{k}', mat('steel', metal=0.9, rough=0.3), (x * 1.12, y - 0.03 + (y - y0) * 0.12, z), rot=(90 - math.degrees(math.atan2(-(y - y0), -x)) * 0, 0, 0), seg=4, r1=0.03, r2=0, depth=0.1, parent=parent).rotation_euler = (math.radians(90), 0, a + math.pi / 2)
    if chain:
        for k in range(4):
            tube(f'link{k}', [(0.045 * math.cos(math.radians(a)), y0 - r * 0.8 - 0.02, z - 0.06 - k * 0.09 + 0.06 * math.sin(math.radians(a)), 1) for a in range(0, 361, 30)],
                 iron, parent, bevel=0.012).rotation_euler = (0, math.radians(90 * (k % 2)), 0)


def r_renard(root):
    eyes = [(-0.1, -0.27, 0.085), (0.1, -0.27, 0.085)]
    coat = make_coat('#b5521c', '#7a3210', '#e6ddcc', '#b5521c', eyes, -0.075)
    beast(root, canine_skull(muzzle=1.12, width=0.85), coat, make_fur(eyes, neck=0.11, cheek=0.1), eyes, mat('amber', 3, rough=0.1),
          [(-0.15, -12, -14, 0.13, 0.36, 'nose', 'earin'), (0.15, -12, 14, 0.13, 0.36, 'nose', 'earin')], fangs=False, turn=-30)


def r_ours(root):
    eyes = [(-0.12, -0.25, 0.07), (0.12, -0.25, 0.07)]
    coat = make_coat('#4a2e1a', '#2c1a0e', '#6a4a30', '#8a6a4a', eyes, -0.07)
    head, skull = beast(root, canine_skull(muzzle=0.8, width=1.2, short=0.04), coat, make_fur(eyes, neck=0.15, cheek=0.11, top=0.05), eyes, mat('nose', rough=0.15),
                        [(-0.2, 0, -30, 0.085, 0.13, 'fur3', 'earin'), (0.2, 0, 30, 0.085, 0.13, 'fur3', 'earin')], jaw=CANINE_JAW, jaw_open=16, scale=1.55, pupil=(0.001,) * 3)
    collar(head, -0.32, 0.12, 0.32, chain=True)


def r_bouc(root):
    eyes = [(-0.11, -0.25, 0.08), (0.11, -0.25, 0.08)]
    coat = make_coat('#b8ab92', '#7d6f58', '#ddd4c2', '#9a8c74', eyes, -0.08)
    head, skull = beast(root, canine_skull(muzzle=1.05, width=0.82), coat, make_fur(eyes, neck=0.1, cheek=0.06, top=0.03), eyes, mat('amber', 2.5, rough=0.1),
                        [(-0.17, 60, -75, 0.09, 0.26, 'fur2', 'earin'), (0.17, 60, 75, 0.09, 0.26, 'fur2', 'earin')], fangs=False, pupil=(0.02, 0.005, 0.006), turn=-22)
    blob('goat_beard', [(E_, (0, -0.4, -0.16), 0.07, (0.8, 0.7, 1.2)), (E_, (0, -0.42, -0.3), 0.05, (0.7, 0.6, 1.6))], head, vc_mat('fur'),
         color=lambda c: tuple(v * (0.8 + 0.2 * math.sin(c[0] * 150)) for v in lin('#cfc4ae')))
    for k, sx in enumerate((-1, 1)):  # ridged horns sweeping back and curling down
        pts = []
        for i in range(19):
            t = i / 18
            th = math.radians(180 - 230 * t)
            pts.append((sx * (0.1 + 0.16 * t), 0.12 + 0.22 * math.cos(th), 0.26 + 0.22 * math.sin(th), (1 - 0.8 * t) * (1 if i % 2 else 0.88)))
        tube(f'horn{k}', pts, mat('horn', rough=0.6), head, bevel=0.06, res=3)


def r_chienloup(root):
    eyes = [(-0.11, -0.27, 0.085), (0.11, -0.27, 0.085)]
    coat = make_coat('#6a4a2a', '#1e1712', '#c9a77a', '#b08a5a', eyes, -0.075)
    head, skull = beast(root, canine_skull(muzzle=0.95), coat, make_fur(eyes), eyes, [mat('amber', 3, rough=0.1), mat('blue', 3, rough=0.1)],
                        [(-0.16, -15, -16, 0.11, 0.3, 'fur3', 'earin'), (0.16, -15, 16, 0.11, 0.3, 'fur3', 'earin')], jaw=CANINE_JAW, jaw_open=10)
    collar(head, -0.3, 0.12, 0.3, spikes=True)


def r_corbeau(root):
    """A raven perched on a skull: head tilts, beak opens, wings flutter."""
    bone = vc_mat('bone')
    sk = empty('skull_base', (0, -0.34, -0.36), root)
    sk.scale = (1.05,) * 3
    skull = blob('human_skull', [
        (E_, (0, 0.02, 0.06), 0.24, (0.95, 1.1, 1.0)), (E_, (0, -0.12, -0.08), 0.16, (0.9, 0.8, 0.9)),
        (E_, (-0.075, -0.2, -0.02), 0.07, (1, 0.8, 0.9), True), (E_, (0.075, -0.2, -0.02), 0.07, (1, 0.8, 0.9), True),  # eye sockets
        (E_, (0, -0.23, -0.1), 0.035, (0.7, 1, 1.2), True),  # nose
    ], sk, bone, color=lambda c: lerp(lin('#8f846e'), (0.05, 0.04, 0.03), smoothstep(-0.12, -0.2, c[1]) * smoothstep(0.02, -0.02, c[2]) * 0.6))
    for i in range(6):
        prim('cube', f'skull_tooth{i}', mat('bone', rough=0.5), (-0.06 + i * 0.024, -0.19, -0.2), (0.01, 0.01, 0.025), parent=sk)
    bird = empty('raven', (0, -0.38, -0.08), root)
    bird.scale = (1.8,) * 3
    bird.rotation_euler = (0, 0, math.radians(-28))
    black = vc_mat('raven', rough=0.35)
    plum = lambda c: tuple(v * (0.8 + 0.4 * (math.sin(c[0] * 60 + c[2] * 40) * 0.5 + 0.5)) for v in (0.03, 0.032, 0.06))
    body = blob('raven_body', [
        (E_, (0, 0.05, 0.12), 0.2, (0.8, 1.25, 0.9)), (E_, (0, -0.08, 0.26), 0.12, (0.8, 0.9, 1.0)),
        (E_, (0, 0.28, 0.0), 0.12, (0.6, 1.6, 0.3)),  # tail
    ], bird, black, color=plum)
    fur('raven_feathers', body, lambda c: 0.04 if c[2] > 0.02 else 0.0, plum, bird, count=500, seed=4)
    head = empty('raven_head', (0, -0.1, 0.3), bird)
    hb = blob('raven_headmesh', [(B_, (0, 0, 0), 0.12, None), (E_, (0, -0.06, -0.01), 0.08, (0.9, 1.1, 0.9))], head, black, color=plum)
    prim('cone', 'beak_top', mat('beak', rough=0.3), (0, -0.17, 0.0), rot=(98, 0, 0), seg=6, r1=0.04, r2=0.002, depth=0.2, scale=(1, 1, 0.7), parent=head)
    low = empty('beak_low', (0, -0.08, -0.025), head)
    prim('cone', 'beak_bottom', mat('beak', rough=0.3), (0, -0.08, 0.0), rot=(84, 0, 0), seg=6, r1=0.03, r2=0.002, depth=0.16, scale=(1, 1, 0.5), parent=low)
    for i, x in enumerate((-0.055, 0.055)):
        prim('ico', f'raven_eye{i}', mat('nose', rough=0.05), (x, -0.06, 0.03), (0.018,) * 3, sub=2, parent=head)
    wings = []
    for k, sx in enumerate((-1, 1)):
        w = empty(f'wing{k}', (sx * 0.13, 0.0, 0.2), bird, rot=(0, sx * 10, 0))
        for j in range(6):
            prim('ico', f'wing{k}_f{j}', vc_mat('raven', rough=0.35), (sx * 0.02, 0.06 + j * 0.06, -0.02 - j * 0.035), (0.05, 0.2 - j * 0.012, 0.012), rot=(-25, sx * 8, 0), sub=1, parent=w)
            paint(bpy.data.objects[f'wing{k}_f{j}'].data, plum)
        wings.append(w)
    d = math.radians
    key_loop(head, 'rotation_euler', [(0, 0), (16, d(-25)), (34, d(-25)), (44, d(15)), (LOOP, 0)], (1,))
    key_loop(low, 'rotation_euler', [(0, 0), (20, 0), (24, d(-25)), (30, 0), (LOOP, 0)], (0,))
    for k, w in enumerate(wings):
        sx = -1 if k == 0 else 1
        key_loop(w, 'rotation_euler', [(0, d(sx * 10)), (50, d(sx * 10)), (54, d(sx * 40)), (58, d(sx * 10)), (62, d(sx * 35)), (66, d(sx * 10)), (LOOP, d(sx * 10))], (1,))


def shell(name, parent, material, size, holes, paint_fn=None):
    """Front half of an egg, with holes (eyes, mouth), given thickness: masks and visors."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    kill = [f for f in bm.faces if (lambda c: c.y > 0.0 or any(h(c) for h in holes))(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    if paint_fn:
        paint(me, paint_fn)
    o = obj(name, me, material, parent=parent)
    o.modifiers.new('thick', 'SOLIDIFY').thickness = 0.02
    return o


def r_cupidon(root):
    """A winged heart pierced by an arrow: it beats, the wings beat."""
    h = empty('heart', (0, -0.42, 0.25), root)
    h.scale = (1.45,) * 3
    blob('heart_mesh', [(B_, (-0.1, 0, 0.08), 0.17, None), (B_, (0.1, 0, 0.08), 0.17, None), (E_, (0, 0, -0.1), 0.16, (0.85, 0.7, 1.35)), (B_, (0, 0, -0.27), 0.06, None)],
         h, vc_mat('heart', rough=0.25), color=lambda c: lerp(lin('#3a0410'), lin('#c0182e'), smoothstep(-0.3, 0.15, c[2] - c[1])))
    for k, sx in enumerate((-1, 1)):
        w = empty(f'wing{k}', (sx * 0.2, 0.05, 0.1), h)
        for j in range(8):
            a = math.radians(15 + j * 13)
            ln = 0.42 - j * 0.03
            prim('ico', f'wing{k}_f{j}', mat('feather', rough=0.7), (sx * math.cos(a) * ln * 0.55, 0.02 * j, math.sin(a) * ln * 0.55), (ln * 0.5, 0.012, 0.05), rot=(0, -sx * math.degrees(a), 0), sub=1, parent=w)
        key_loop(w, 'rotation_euler', [(0, 0), (12, math.radians(sx * 25)), (24, 0), (36, math.radians(sx * 25)), (48, 0), (LOOP, 0)], (1,))
    wood, gold = mat('woodl', rough=0.6), mat('gold', 0.5, metal=0.9, rough=0.3)
    tube('cupid_arrow', [(-0.55, -0.05, -0.35, 1), (0.55, -0.05, 0.4, 1)], wood, h, bevel=0.014)
    prim('cone', 'cupid_tip', gold, (0.6, -0.05, 0.44), rot=(0, 56, 0), seg=4, r1=0.04, r2=0, depth=0.12, parent=h)
    for i, a in enumerate((0, 120, 240)):
        prim('cube', f'cupid_fletch{i}', mat('heart'), (-0.5, -0.05, -0.31), (0.08, 0.004, 0.03), rot=(a, -34, 0), parent=h)
    key_loop(h, 'scale', [(0, 1.45), (6, 1.62), (12, 1.45), (18, 1.57), (24, 1.45), (LOOP, 1.45)], (0, 1, 2))


def r_salvateur(root):
    hooded('guard', root, '#5a5f6a', eyes='moon', loc=(0, -0.2, 0.35), s=1.4)
    sh = empty('shield', (0, -0.62, -0.2), root)
    kite = [(0, 0.5), (0.36, 0.38), (0.34, -0.05), (0.18, -0.38), (0, -0.6), (-0.18, -0.38), (-0.34, -0.05), (-0.36, 0.38)]
    slab('shield_face', kite, -0.03, 0.03, mat('steel', metal=0.85, rough=0.4), sh)
    ring('shield_rim', kite, [(x * 0.88, z * 0.88 + 0.01) for x, z in kite], -0.05, 0.0, mat('bronze', metal=0.9, rough=0.35), sh)
    cross = empty('emblem', (0, -0.05, 0.02), sh)
    slab('emblem_v', [(-0.04, -0.35), (0.04, -0.35), (0.04, 0.35), (-0.04, 0.35)], -0.03, 0.0, mat('moon', 2.5), cross)
    slab('emblem_h', [(-0.22, 0.12), (0.22, 0.12), (0.22, 0.2), (-0.22, 0.2)], -0.03, 0.0, mat('moon', 2.5), cross)
    key_loop(cross, 'scale', [(0, 1), (LOOP / 2, 1.06), (LOOP, 1)], (0, 2))
    key_loop(sh, 'rotation_euler', [(0, math.radians(-4)), (LOOP / 2, math.radians(4)), (LOOP, math.radians(-4))], (2,))


def r_idiot(root):
    """The village fool: painted mask, jester's cap with three bells."""
    white, black, red = lin('#e6dccb'), (0.01, 0.01, 0.01), lin('#b01a2a')

    def mask(c):
        x, y, z = c
        col = white
        for ex in (-0.05, 0.05):  # diamond eyes
            if abs(x - ex) / 0.035 + abs(z - 0.04) / 0.06 < 1:
                col = black
        mz = -0.07 + 6 * x * x  # wide grin
        if abs(z - mz) < 0.012 and abs(x) < 0.09:
            col = red
        return col
    bust = hooded('fool', root, '#6a1a5a', peak=False, face_paint=mask, hands=(0, -0.42, -0.45))
    cap = empty('cap', (0, 0.0, 0.3), bust)
    for k, (sx, col) in enumerate(((-1, 'red'), (0, 'green'), (1, 'red'))):
        pts = [(sx * 0.05, 0, 0, 1), (sx * 0.2, 0.02, 0.2 - abs(sx) * 0.05, 0.8), (sx * 0.38, 0.05, 0.22 - abs(sx) * 0.1, 0.55), (sx * 0.48 + (0.12 if sx == 0 else 0), 0.06, 0.05 - abs(sx) * 0.08, 0.3)]
        if sx == 0:
            pts = [(0, 0, 0, 1), (0.02, 0.05, 0.25, 0.8), (0.12, 0.08, 0.38, 0.55), (0.24, 0.08, 0.3, 0.3)]
        tube(f'cap_horn{k}', pts, mat(col, rough=0.8), cap, bevel=0.1, res=3)
        end = pts[-1]
        bell = empty(f'bell{k}', (end[0], end[1], end[2] - 0.05), cap)
        prim('sphere', f'bell{k}_mesh', mat('gold', 0.4, metal=0.9, rough=0.25), (0, 0, -0.04), (0.045,) * 3, u=10, v=8, parent=bell)
        key_loop(bell, 'rotation_euler', [(0, math.radians(-15)), (9 + k * 3, math.radians(15)), (18 + k * 3, math.radians(-15)), (LOOP, math.radians(-15))], (1,))


def r_juge(root):
    """Scales of justice that never settle, and a gavel."""
    bronze, iron = mat('bronze', metal=0.9, rough=0.3), mat('iron', metal=0.85, rough=0.45)
    base = empty('scales', (0, -0.45, 0.0), root)
    base.scale = (1.3,) * 3
    tube('post', [(0, 0, -0.6, 1.3), (0, 0, 0.55, 0.9)], bronze, base, bevel=0.03)
    prim('cone', 'post_foot', bronze, (0, 0, -0.62), seg=12, r1=0.22, r2=0.12, depth=0.1, parent=base)
    prim('ico', 'post_top', bronze, (0, 0, 0.6), (0.06,) * 3, sub=2, parent=base)
    beam = empty('beam', (0, 0, 0.52), base)
    tube('beam_bar', [(-0.55, 0, 0, 0.6), (0, 0, 0.03, 1), (0.55, 0, 0, 0.6)], bronze, beam, bevel=0.03)
    pans = []
    for k, sx in enumerate((-1, 1)):
        pan = empty(f'pan{k}', (sx * 0.55, 0, 0), beam)
        for j in range(3):
            a = math.radians(j * 120)
            tube(f'pan{k}_chain{j}', [(0, 0, 0, 1), (0.16 * math.cos(a), 0.16 * math.sin(a), -0.5, 1)], iron, pan, bevel=0.006)
        prim('cone', f'pan{k}_dish', bronze, (0, 0, -0.52), seg=16, r1=0.08, r2=0.19, depth=0.06, parent=pan)
        pans.append(pan)
    d = math.radians
    key_loop(beam, 'rotation_euler', [(0, d(-9)), (LOOP / 2, d(9)), (LOOP, d(-9))], (1,))
    for pan in pans:  # pans stay level
        key_loop(pan, 'rotation_euler', [(0, d(9)), (LOOP / 2, d(-9)), (LOOP, d(9))], (1,))
    g = empty('gavel', (0.32, -0.75, -0.62), root, rot=(0, 0, 25))
    tube('gavel_handle', [(0, 0, 0, 1), (0.42, 0, 0.05, 0.8)], mat('woodl', rough=0.6), g, bevel=0.02)
    tube('gavel_head', [(0, -0.12, 0, 1), (0, 0.12, 0, 1)], mat('wood3', rough=0.5), g, bevel=0.065)
    prim('cube', 'gavel_block', mat('wood3', rough=0.6), (0.05, -0.75, -0.72), (0.5, 0.25, 0.08), parent=root)


def r_chevalier(root):
    """A rusty great helm in front of a rusty sword."""
    def rust(c):
        n = math.sin(c[0] * 70 + c[2] * 30) * math.sin(c[2] * 55 - c[1] * 40) * 0.5 + 0.5
        return lerp(lin('#5a5d66'), lin('#7a3e1c'), smoothstep(0.35, 0.75, n))
    sw = empty('sword', (0, -0.15, 0.05), root)
    steel = vc_mat('steel', rough=0.45)
    slab('blade', [(0, -0.55), (0.06, -0.4), (0.055, 1.0), (-0.055, 1.0), (-0.06, -0.4)], -0.015, 0.015, steel, sw)
    paint(bpy.data.objects['blade'].data, rust)
    tube('guard', [(-0.32, 0, 1.0, 0.8), (0, 0, 1.02, 1), (0.32, 0, 1.0, 0.8)], mat('rust', metal=0.6, rough=0.6), sw, bevel=0.035)
    tube('grip', [(0, 0, 1.03, 1), (0, 0, 1.3, 1)], mat('leather', rough=0.8), sw, bevel=0.035)
    prim('ico', 'pommel', mat('rust', metal=0.6, rough=0.6), (0, 0, 1.36), (0.06,) * 3, sub=2, parent=sw)
    sw.rotation_euler = (0, math.radians(180), 0)
    sw.location = (0, -0.1, 0.55)
    helm = empty('helm', (0, -0.5, 0.15), root)
    helm.scale = (1.35,) * 3
    lathe('helm_shell', [(0.3, 0.0, 0.0, 0), (0.3, 0.2, 0.19, 0), (0.25, 0.25, 0.24, 0), (0.0, 0.27, 0.26, 0), (-0.25, 0.27, 0.26, 0), (-0.33, 0.25, 0.24, 0)],
          32, vc_mat('steel', rough=0.45), helm, color=rust)
    slab('slit', [(-0.2, 0.02), (0.2, 0.02), (0.2, 0.06), (-0.2, 0.06)], -0.27, -0.2, mat('void'), helm)
    slab('slit2', [(-0.025, -0.25), (0.025, -0.25), (0.025, 0.02), (-0.025, 0.02)], -0.275, -0.2, mat('rust', metal=0.6, rough=0.6), helm)
    for i in range(6):
        prim('ico', f'vent{i}', mat('void'), (0.07 + (i % 3) * 0.04, -0.255, -0.08 - (i // 3) * 0.05), (0.012,) * 3, parent=helm)
    tube('helm_band', [(0.27 * math.cos(math.radians(a)), 0.26 * math.sin(math.radians(a)), 0.1, 1) for a in range(0, 361, 15)], mat('bronze', metal=0.9, rough=0.35), helm, bevel=0.02)
    key_loop(helm, 'rotation_euler', [(0, math.radians(-12)), (LOOP / 2, math.radians(-4)), (LOOP, math.radians(-12))], (2,))


def r_comedien(root):
    """Comedy and tragedy masks, side by side, swaying."""
    def face(gold, smile):
        def holes(c):
            out = []
            return out
        eye = lambda ex: (lambda c: ((c.x - ex) / 0.05) ** 2 + ((c.z - 0.05) / (0.03 if smile else 0.035)) ** 2 < 1)
        mouth = (lambda c: abs(c.z - (-0.12 + (2.5 if smile else -2.5) * c.x * c.x + (0 if smile else 0.03))) < 0.025 and abs(c.x) < 0.11)
        base = lin('#d9b25a') if gold else lin('#b8bcc8')
        return [eye(-0.07), eye(0.07), mouth], (lambda c: tuple(v * (0.75 + 0.25 * smoothstep(-0.2, 0.2, -c[1] - abs(c[0]))) for v in base))
    pivots = []
    for k, (x, gold, smile, tilt) in enumerate(((-0.25, True, True, 14), (0.25, False, False, -14))):
        m = empty(f'mask{k}', (x * 1.4, -0.45, 0.3 - k * 0.18), root, rot=(0, tilt, 20 if k == 0 else -20))
        m.scale = (1.55,) * 3
        holes, col = face(gold, smile)
        shell(f'mask{k}_shell', m, vc_mat('masks' if gold else 'maskt', rough=0.3), (0.2, 0.12, 0.27), holes, col)
        tube(f'mask{k}_ribbon', [(0.19 * (1 if k else -1), 0.02, 0.05, 1), (0.32 * (1 if k else -1), 0.05, -0.1, 0.8), (0.28 * (1 if k else -1), 0.06, -0.35, 0.6)], mat('red' if gold else 'nightblue', rough=0.6), m, bevel=0.025)
        pivots.append(m)
    d = math.radians
    for k, m in enumerate(pivots):
        base = m.rotation_euler[1]
        key_loop(m, 'rotation_euler', [(0, base), (LOOP / 2, base + d(8 if k else -8)), (LOOP, base)], (1,))
        key_loop(m, 'location', [(0, m.location[2]), (LOOP / 2 + k * 6, m.location[2] + 0.04), (LOOP, m.location[2])], (2,))


def r_soeur(root):
    for k, (x, col) in enumerate(((-0.33, '#2a3a6a'), (0.33, '#3a2a5a'))):
        hooded(f'sister{k}', root, col, loc=(x, -0.3, 0.2), s=1.0, eyes='moon')
    candle = empty('candle', (0, -0.6, -0.45), root)
    tube('candle_wax', [(0, 0, 0, 1), (0, 0, 0.22, 1)], mat('wax', rough=0.5), candle, bevel=0.035)
    flame = prim('ico', 'candle_flame', mat('flame', 7), (0, 0, 0.28), (0.025, 0.025, 0.06), sub=2, parent=candle)
    key_loop(flame, 'scale', [(0, 1), (7, 1.3), (15, 0.85), (26, 1.2), (40, 0.9), (55, 1.25), (LOOP, 1)], (2,))


def r_frere(root):
    for k, (x, z) in enumerate(((-0.42, 0.05), (0, 0.32), (0.42, 0.05))):
        hooded(f'brother{k}', root, '#4a3422', loc=(x, -0.3 - (0.08 if k == 1 else 0), z), s=0.85, eyes='flame')


def r_sauvage(root):
    """The wild child: a fur cloak, a crown of twigs, green eyes."""
    bust = hooded('wild', root, '#4a4a40', eyes='glassg', s=1.25, loc=(0, -0.28, 0.2), skin='#8a6250')
    cloak = bpy.data.objects['wild_cloak']
    fur('wild_pelt', cloak, lambda c: 0.07 if c[2] > -0.45 else 0.0, lambda c: lin('#5a5550'), bust, count=600, seed=9)
    for k in range(7):
        a = math.radians(30 + k * 20)
        tw = empty(f'twig{k}', (0.24 * math.cos(a), -0.02, 0.2 + 0.18 * math.sin(a)), bust, rot=(0, 90 - math.degrees(a), 0))
        tube(f'twig{k}_m', [(0, 0, 0, 1), (0.02, 0, 0.12, 0.7), (-0.02, 0, 0.22, 0.4)], mat('woodl', rough=0.8), tw, bevel=0.015)
        prim('ico', f'leaf{k}', mat('leaf', rough=0.7), (0.03, -0.01, 0.16), (0.04, 0.008, 0.025), rot=(0, 30, 0), sub=1, parent=tw)


def r_servante(root):
    hooded('maid', root, '#22222a', hands=(0.05, -0.45, -0.35))
    tube('maid_collar', [(0.2 * math.cos(math.radians(a)), -0.02 + 0.16 * math.sin(math.radians(a)), -0.22, 1) for a in range(200, 341, 10)], mat('white', rough=0.7), bpy.data.objects['maid'], bevel=0.035)
    br = empty('broom', (0.05, -0.75, -0.2), root, rot=(0, -35, 0))
    tube('broom_stick', [(0, 0, -0.2, 1), (0, 0, 1.05, 1)], mat('woodl', rough=0.7), br, bevel=0.025)
    prim('cone', 'broom_head', mat('straw', rough=0.9), (0, 0, -0.42), seg=12, r1=0.2, r2=0.05, depth=0.45, scale=(1, 0.45, 1), parent=br)
    tube('broom_tie', [(0.06 * math.cos(math.radians(a)), 0.03 * math.sin(math.radians(a)), -0.22, 1) for a in range(0, 361, 30)], mat('leather'), br, bevel=0.015)
    key_loop(br, 'rotation_euler', [(0, math.radians(-35)), (LOOP / 2, math.radians(-28)), (LOOP, math.radians(-35))], (1,))


def r_capitaine(root):
    """The captain's crown on a velvet cushion, slowly turning."""
    cush = empty('cushion', (0, -0.45, -0.25), root)
    cush.scale = (1.5,) * 3
    blob('cushion_mesh', [(E_, (0, 0, 0), 0.4, (1.3, 0.9, 0.35))], cush, vc_mat('velvet', rough=0.95), color=lambda c: lerp(lin('#3a0610'), lin('#7a1222'), smoothstep(-0.1, 0.1, c[2])))
    for k, (x, y) in enumerate(((-0.42, -0.25), (0.42, -0.25))):
        prim('cone', f'tassel{k}', mat('gold', 0.3, metal=0.8, rough=0.4), (x, y, -0.1), seg=8, r1=0.04, r2=0.0, depth=0.18, rot=(180, 0, 0), parent=cush)
    crown = empty('crown', (0, 0, 0.15), cush)
    gold = mat('gold', 0.4, metal=0.95, rough=0.25)
    tube('crown_band', [(0.24 * math.cos(math.radians(a)), 0.24 * math.sin(math.radians(a)), 0, 1) for a in range(0, 361, 12)], gold, crown, bevel=0.06, res=2)
    for k in range(8):
        a = math.radians(k * 45)
        prim('cone', f'crown_spike{k}', gold, (0.24 * math.cos(a), 0.24 * math.sin(a), 0.14), seg=4, r1=0.05, r2=0, depth=0.24, parent=crown)
        prim('ico', f'crown_ball{k}', gold, (0.24 * math.cos(a), 0.24 * math.sin(a), 0.27), (0.025,) * 3, sub=1, parent=crown)
        prim('ico', f'crown_gem{k}', mat('loups' if k % 2 else 'blue', 2), (0.25 * math.cos(a + 0.39), 0.25 * math.sin(a + 0.39), 0.0), (0.03,) * 3, sub=1, parent=crown)
    key_loop(crown, 'rotation_euler', [(0, 0), (LOOP, math.radians(45))], (2,))  # 45° = one spike: loops seamlessly


RELIEFS = {
    'loup': ('loups', r_loup), 'villageois': ('village', r_villageois), 'voyante': ('village', r_voyante), 'sorciere': ('village', r_sorciere),
    'chasseur': ('village', r_chasseur), 'petitefille': ('village', r_petitefille), 'ancien': ('village', r_ancien),
    'renard': ('village', r_renard), 'ours': ('village', r_ours), 'bouc': ('village', r_bouc), 'chienloup': ('village', r_chienloup), 'corbeau': ('village', r_corbeau),
    'cupidon': ('village', r_cupidon), 'salvateur': ('village', r_salvateur), 'idiot': ('village', r_idiot), 'juge': ('village', r_juge),
    'chevalier': ('village', r_chevalier), 'comedien': ('village', r_comedien), 'soeur': ('village', r_soeur), 'frere': ('village', r_frere),
    'sauvage': ('village', r_sauvage), 'servante': ('village', r_servante), 'capitaine': ('gold', r_capitaine),
}


def sheet(roles, path, size=256):
    """Contact sheet: one thumbnail per role, side by side (for reviewing a batch)."""
    import numpy as np
    tiles = []
    for r in roles:
        build(r)
        p = os.path.join(bpy.app.tempdir, f'sheet_{r}.webp')
        shot(r, path=p, size=size)
        img = bpy.data.images.load(p)
        px = np.empty(len(img.pixels), dtype=np.float32)
        img.pixels.foreach_get(px)
        tiles.append(px.reshape(img.size[1], img.size[0], 4))
        bpy.data.images.remove(img)
    h, w = tiles[0].shape[:2]
    cols = min(4, len(tiles))
    rows = (len(tiles) + cols - 1) // cols
    out = np.zeros((rows * h, cols * w, 4), dtype=np.float32)
    out[..., 3] = 1
    out[..., :3] = 0.05
    for i, t in enumerate(tiles):
        r, c = rows - 1 - i // cols, i % cols  # image rows start at the bottom
        a = t[..., 3:4]
        out[r * h:(r + 1) * h, c * w:(c + 1) * w, :3] = t[..., :3] * a + 0.05 * (1 - a)
    img = bpy.data.images.new('sheet', cols * w, rows * h)
    img.pixels.foreach_set(out.ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return path


def flatten_back(objs, limit=-0.006):
    """Nothing of the relief may come out through the back of the card: squash it onto the face plane."""
    bpy.context.view_layer.update()
    for o in objs:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world
        inv = mw.inverted()
        for v in o.data.vertices:
            w = mw @ v.co
            if w.y > limit:
                w.y = limit
                v.co = inv @ w


def build(role):
    reset()
    root = empty('card', (0, 0, 0))
    camp, fn = RELIEFS[role]
    card(camp, root)
    frame = set(coll().objects)
    fn(root)
    flatten_back(set(coll().objects) - frame)
    merge_static(root)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 0, LOOP
    return root


def export(role):
    out = os.path.join(ROOT, 'public', 'loup', f'{role}.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in coll().objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', use_selection=True, export_apply=True,
        export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_yup=True,
        # Draco: about 5x smaller; three.js decodes it with the decoder copied into public/draco (works offline)
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
    )
    return out


def light(name, kind, energy, color, loc, rot=(0, 0, 0), size=None):
    sc = bpy.context.scene
    o = bpy.data.objects.get(name)
    if not o:
        o = bpy.data.objects.new(name, bpy.data.lights.new(name, kind))
        sc.collection.objects.link(o)
    o.data.energy = energy
    o.data.color = color
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    if size is not None:
        o.data.shadow_soft_size = size
    return o


def shot(role, path=None, size=512, frame=20, close=False):
    """Thumbnail for the selection grid: 3/4 view of the card, transparent background, moody lighting."""
    sc = bpy.context.scene
    cam = bpy.data.objects.get('LoupCam')
    if not cam:
        cam = bpy.data.objects.new('LoupCam', bpy.data.cameras.new('LoupCam'))
        sc.collection.objects.link(cam)
    cam.location = (0.9, -3.0, 0.5) if close else (1.4, -6.6, 0.4)
    cam.rotation_euler = (math.radians(88), 0, math.radians(16 if close else 12))
    cam.data.lens = 50
    for o in sc.objects:
        if o.name in ('Cube', 'Light', 'Camera', 'LoupSun'):
            o.hide_render = True
    light('LoupKey', 'AREA', 120, (1.0, 0.85, 0.7), (-2.2, -3.2, 2.6), (55, 0, -35), size=2.0)
    light('LoupRim', 'POINT', 25, (1.0, 0.12, 0.08) if RELIEFS[role][0] == 'loups' else (0.25, 0.45, 1.0), (0.0, -0.08, 0.15))
    light('LoupFill', 'AREA', 60, (0.45, 0.55, 1.0), (3.0, -2.5, 0.5), (75, 0, 50), size=3.0)
    sc.camera = cam
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = size, int(size * 1.4)
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.quality = 85
    sc.world = sc.world or bpy.data.worlds.new('World')
    sc.world.use_nodes = True
    bg = next((n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value = (0.02, 0.02, 0.04, 1)
        bg.inputs['Strength'].default_value = 0.5
    sc.frame_set(frame)
    sc.render.filepath = path or os.path.join(ROOT, 'public', 'loup', f'{role}.webp')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath
