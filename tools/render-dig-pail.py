# Blender: 발굴지 흙 바구니 (게임 아이소 시점, 1 렌더 px = 발굴지 그림 1 px)
# 바구니는 그림 속 목재 크레인에 매달리므로 나무색을 그 크레인·선반 색에 맞춤
# 쓰는 법: blender -b -P tools/render-dig-pail.py -- <출력 폴더>  → pail-full.png · pail-empty.png · info.json
import bpy, math, sys, json
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1]
PX = 204.8 / math.sqrt(2)  # 화면 1 단위 = 그림 px (타일 폭 204.8px = 1.414 단위)
CX, CY = 0, 0

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'

# 카메라 (아이소 2:1)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'
cam.rotation_euler = (math.radians(60), 0, math.radians(45))
d = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1)); cam.location = -d * 30
RIGHT = Vector((0.7071, 0.7071, 0)); FWD = Vector((-0.7071, 0.7071, 0))  # 화면 오른쪽 · 화면 위로 가는 땅 방향
# 빛: 왼쪽 위에서 따뜻하게 + 은은한 하늘빛
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 4.5; sun.data.color = (1, 0.93, 0.82); sun.rotation_euler = (math.radians(50), math.radians(-25), math.radians(-30))
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.7, 0.74, 0.85, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.45

def lin(c):  # 그림에서 뽑은 sRGB(0~255) → Blender 선형 색
    return tuple(((v / 255 + 0.055) / 1.055) ** 2.4 if v / 255 > 0.04045 else v / 255 / 12.92 for v in c)
def mat(name, col, rough=0.8, noise=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    if noise:  # 나뭇결: 길게 늘인 잡음으로 색을 살짝 흔듦
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = noise
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 6; n.inputs['Detail'].default_value = 3
        r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (col[0] * 0.72, col[1] * 0.68, col[2] * 0.62, 1); r.color_ramp.elements[1].color = (*col, 1)
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        nt.links.new(n.outputs['Fac'], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*col, 1)
    return m
WOOD_LIT = (168, 100, 48)  # 발굴지 그림 속 크레인·선반 나무색 (렌더 뒤 밝은 면이 그림과 비슷하게 맞춘 값)
WOOD2 = mat('wood2', lin(WOOD_LIT), 0.85, (1, 12, 1))
IRON = mat('iron', (0.32, 0.32, 0.34), 0.5)
DIRT = mat('dirt', (0.10, 0.055, 0.025), 1.0, (40, 40, 40))
INK = mat('ink', (0.10, 0.05, 0.02), 1.0); INK.use_backface_culling = True
def outline(o, px=1.1):  # 뒤집은 껍데기로 진한 테두리 (그림체의 갈색 선)
    m = o.modifiers.new('ol', 'SOLIDIFY'); m.thickness = px / PX; m.offset = 1; m.use_flip_normals = True; m.material_offset = len(o.data.materials); o.data.materials.append(INK)

def render(path, show, w, h):
    for o in sc.objects:
        if o.type == 'MESH': o.hide_render = o.name not in show
    sc.render.resolution_x, sc.render.resolution_y = w * 2, h * 2; sc.render.resolution_percentage = 100
    cam.data.ortho_scale = max(w, h) / PX
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)

def px_of(p):  # 3D 점 → 그림 px (원점 기준)
    sv = p.dot(FWD) * 0.5 + p.z * 0.866; su = p.dot(RIGHT)
    return [round(CX + su * PX, 1), round(CY - sv * PX, 1)]

# 흙 바구니: 원점에 (그림 px 로 폭 ~32, 높이 ~24), 손잡이 꼭대기가 매다는 점
bw = 16 / PX; bh = 22 / PX
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=bw * 0.78, radius2=bw, depth=bh, location=(0, 0, bh / 2))
bk = bpy.context.object; bk.name = 'bucket'; bk.data.materials.append(WOOD2)
mod = bk.modifiers.new('s', 'SOLIDIFY'); mod.thickness = 1.6 / PX
bpy.ops.object.shade_smooth(); outline(bk, 1.2)
for zz, rr in ((bh * 0.22, bw * 0.84), (bh * 0.8, bw * 0.96)):
    bpy.ops.mesh.primitive_torus_add(major_radius=rr + 0.4 / PX, minor_radius=0.9 / PX, location=(0, 0, zz)); bpy.context.object.data.materials.append(IRON); bpy.context.object.name = f'band{zz:.3f}'
bpy.ops.mesh.primitive_torus_add(major_radius=bw * 1.02, minor_radius=0.8 / PX, location=(0, 0, bh), rotation=(math.radians(90), 0, math.radians(45)))
hd = bpy.context.object; hd.name = 'handle'; hd.data.materials.append(IRON); outline(hd, 0.6)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=bw * 0.9, location=(0, 0, bh * 0.98)); dm = bpy.context.object; dm.scale = (1, 1, 0.45); dm.name = 'dirt'; dm.data.materials.append(DIRT)
tx = bpy.data.textures.new('clouds', 'CLOUDS'); tx.noise_scale = 0.025
dp = dm.modifiers.new('d', 'DISPLACE'); dp.texture = tx; dp.strength = bw * 0.35; dp.mid_level = 0.5
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=bw * 0.22, location=(bw * 0.25, -bw * 0.1, bh * 1.12)); bpy.context.object.name = 'clod'; bpy.context.object.data.materials.append(DIRT)
# 손잡이 꼭대기 = 매다는 점
hang = Vector((0, 0, bh + bw * 1.02))
BW = BH = 80
info = {}
info['pail'] = {'hang': px_of(hang), 'box': [-BW / 2, -BH / 2, BW, BH]}
meshes = [o.name for o in sc.objects if o.type == 'MESH']
render(OUT + '/pail-full.png', meshes, BW, BH)
render(OUT + '/pail-empty.png', [n for n in meshes if n not in ('dirt', 'clod')], BW, BH)
json.dump(info, open(OUT + '/info.json', 'w'), indent=1)
