# Blender: 🦢 백조 보트 (물가 쉼터 특상품) — 게임 아이소 시점(30°) 밑그림 렌더
# 크기 기준은 일꾼 모델과 같음: 1 단위 = 일꾼 그림 10px = 화면 2.625 → 렌더 31.5px (화면 1 = 렌더 12px)
# 보트 좌표: 앞(머리) = +X · 왼쪽 = +Y · 위 = +Z · 물 높이 z = 0
# 쓰는 법: blender -b -P tools/render-swan-boat.py -- <출력 폴더> [방향 …] [nofront]
#   방향: ll(머리 ↙) · lr(↘) · ur(↗) · ul(↖) — boat-<방향>.png · front-<방향>.png / mask-<방향>.png(탄 일꾼 앞을 가리는 층용) · info.json
import bpy, bmesh, math, sys, json, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'swan-out'); os.makedirs(OUT, exist_ok=True)
DIRS = [a for a in argv[1:] if a in ('ll', 'lr', 'ur', 'ul')] or ['ll']
PX, RES = 31.5, 720

bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = 'BLENDER_EEVEE'
scn.render.film_transparent = True
scn.view_settings.view_transform = 'Standard'
try: scn.eevee.taa_render_samples = 32
except AttributeError: pass

# ── 재질: 셀 셰이딩(2~3단) + 뒤집은 껍데기 외곽선 (일꾼 모델과 같은 방식)
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1,)
def toon(name, base, shadow, hi=None, hi_at=0.62, sh_at=0.08):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); dif = nt.nodes.new('ShaderNodeBsdfDiffuse')
    s2r = nt.nodes.new('ShaderNodeShaderToRGB'); bw = nt.nodes.new('ShaderNodeRGBToBW')
    ramp = nt.nodes.new('ShaderNodeValToRGB'); emi = nt.nodes.new('ShaderNodeEmission')
    cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
    cr.elements[0].position = 0.0; cr.elements[0].color = lin(shadow)
    cr.elements[1].position = sh_at; cr.elements[1].color = lin(base)
    if hi: e = cr.elements.new(hi_at); e.color = lin(hi)
    L = nt.links
    L.new(dif.outputs[0], s2r.inputs[0]); L.new(s2r.outputs[0], bw.inputs[0]); L.new(bw.outputs[0], ramp.inputs[0])
    L.new(ramp.outputs[0], emi.inputs[0]); L.new(emi.outputs[0], out.inputs[0])
    return m
def flat(name, hexc):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); emi = nt.nodes.new('ShaderNodeEmission')
    emi.inputs[0].default_value = lin(hexc); nt.links.new(emi.outputs[0], out.inputs[0]); return m
OUTLINE = flat('outline', '#4a3020'); OUTLINE.use_backface_culling = True
M = {
    'white': toon('white', '#fdfaf2', '#e6dac4', '#ffffff'),
    'wing': toon('wing', '#fffcf5', '#e9dfcc', '#ffffff', 0.58),
    'inner': toon('inner', '#ede4d2', '#cdbfa5'),
    'gold': toon('gold', '#e0ac48', '#a9762a', '#f6d68a', 0.7),
    'cush': toon('cush', '#93b8d4', '#6a8fae', '#b9d4e6', 0.72),
    'beak': toon('beak', '#f0913a', '#c86a20', '#f8b56a', 0.75),
    'black': flat('black', '#2a1a12'),
    'dark': toon('dark', '#5a5f68', '#383c43', '#80868f', 0.75),
}

BOAT = []
def finish(ob, mat, outline=0.1, bevel=0.0, smooth=True):
    ob.data.materials.append(mat)
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    if smooth:
        for p in ob.data.polygons: p.use_smooth = True
    if outline:
        ob.data.materials.append(OUTLINE)
        s = ob.modifiers.new('outline', 'SOLIDIFY'); s.thickness = outline; s.offset = 1; s.use_flip_normals = True; s.use_rim = False
        s.material_offset = len(ob.data.materials) - 1
    BOAT.append(ob); return ob
def mesh_obj(name, bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); scn.collection.objects.link(ob); return ob
def ellipsoid(name, r, loc, mat, rot=(0, 0, 0), outline=0.08, seg=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=loc, rotation=rot)
    ob = bpy.context.object; ob.name = name; ob.scale = r; bpy.ops.object.transform_apply(scale=True)
    return finish(ob, mat, outline)
def rbox(name, size, loc, mat, rot=(0, 0, 0), bevel=0.2, outline=0.08):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object; ob.name = name; ob.scale = size; bpy.ops.object.transform_apply(scale=True)
    return finish(ob, mat, outline, bevel=bevel)
def loft(name, cs, ws, hs, mat, ups=None, outline=0.1, n=28, caps=True):
    # 길을 따라 타원 단면을 이어 붙인 몸 — cs: 단면 가운데 점들 · ws: 옆(길 × 위) 반지름 · hs: 위 반지름 · ups: 단면의 '위' 방향
    ups = ups or [Vector((0, 0, 1))] * len(cs)
    bm = bmesh.new(); rings = []
    for i, c in enumerate(cs):
        t = (cs[min(i + 1, len(cs) - 1)] - cs[max(i - 1, 0)]).normalized()
        side = t.cross(ups[i]).normalized(); up = side.cross(t).normalized()
        rings.append([bm.verts.new(c + side * (ws[i] * math.cos(2 * math.pi * k / n)) + up * (hs[i] * math.sin(2 * math.pi * k / n))) for k in range(n)])
    for a, b in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if caps:
        for r in (rings[0], rings[-1]):
            c = bm.verts.new(sum((v.co for v in r), Vector()) / n)
            for k in range(n): bm.faces.new((r[k], r[(k + 1) % n], c))
    return finish(mesh_obj(name, bm), mat, outline)
def bez(pts, n):  # 조절점들을 지나는 매끈한 곡선 위 n 점 (Catmull-Rom)
    P = [pts[0]] + list(pts) + [pts[-1]]; out = []
    for i in range(n):
        t = i / (n - 1) * (len(pts) - 1); k = min(int(t), len(pts) - 2); u = t - k
        p0, p1, p2, p3 = P[k], P[k + 1], P[k + 2], P[k + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return out
def lerp_list(vals, n):  # 값 목록을 n 개로 매끈하게
    return [v.x for v in bez([Vector((v, 0, 0)) for v in vals], n)]

# ══ 큰 덩어리 ══
# 몸통: 달걀꼴 그릇 — 앞(가슴)은 통통, 뒤는 좁아지며 살짝 솟음 · 위는 뱃전 높이 HT 에서 열림
LX, LY, LZ, CZ, HT = 6.2, 3.9, 2.6, 0.25, 2.15
def yfac(x):
    t = x / LX
    return 1 - 0.3 * (-t) ** 1.4 if t < 0 else 1 + 0.04 * t
def zlift(x):
    t = x / LX
    return 1 + 0.35 * (-t) ** 2 if t < 0 else 1.0
def shape(p):
    return Vector((p.x, p.y * yfac(p.x), p.z * zlift(p.x) if p.z > 0 else p.z))
def hull_y(x, z):  # 몸통 겉면 반폭
    z0 = z / zlift(x); k = math.sqrt(max(0.0, 1 - ((z0 - CZ) / LZ) ** 2)); a = LX * k
    return LY * k * math.sqrt(max(0.0, 1 - (x / a) ** 2)) * yfac(x) if a > abs(x) else 0.0
def rim_pt(a, grow=0.0):  # 뱃전 테두리 점 (a: 0 = 앞, 90° = 왼쪽)
    k = math.sqrt(max(0.0, 1 - ((HT - CZ) / LZ) ** 2))
    return shape(Vector(((LX * k + grow) * math.cos(a), (LY * k + grow) * math.sin(a), HT)))
bpy.ops.mesh.primitive_uv_sphere_add(segments=72, ring_count=36, radius=1, location=(0, 0, CZ))
hull = bpy.context.object; hull.name = 'hull'; hull.scale = (LX, LY, LZ); bpy.ops.object.transform_apply(scale=True)
bm = bmesh.new(); bm.from_mesh(hull.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, -1), clear_outer=True)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, HT), plane_no=(0, 0, 1), clear_outer=True)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)   # 위(갑판)·아래를 덮어 속이 찬 몸통
for v in bm.verts: v.co = shape(v.co)
bm.to_mesh(hull.data); bm.free()
hull.data.materials.append(M['white']); hull.data.materials.append(M['inner'])
for p in hull.data.polygons: p.use_smooth = p.normal.z < 0.98
# 조종석: 갑판 가운데 뒤쪽을 타원으로 파냄 (목은 앞 갑판에서, 등받이 뒤로 뒤 갑판)
CKX, CKA = -0.7, 3.5              # 조종석 가운데 x · 앞뒤 반지름
CKB = lambda: hull_y(CKX, HT) - 0.45  # 좌우 반지름
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=1, depth=4, location=(CKX, 0, 1.0 + 2))
ck = bpy.context.object; ck.scale = (CKA, CKB(), 1); bpy.ops.object.transform_apply(scale=True)
ck.data.materials.append(M['inner'])
bo = hull.modifiers.new('cockpit', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = ck; bo.solver = 'EXACT'; bo.material_mode = 'TRANSFER'
ck.hide_render = True
bpy.context.view_layer.objects.active = hull; bpy.ops.object.modifier_apply(modifier='cockpit')
for p in hull.data.polygons:
    if abs(p.normal.z) < 0.5 and p.center.z > 1.05 and ((p.center.x - CKX) / CKA) ** 2 + (p.center.y / CKB()) ** 2 < 1.08: p.material_index = 1  # 조종석 안쪽 벽
hull.data.materials.append(OUTLINE)
o = hull.modifiers.new('outline', 'SOLIDIFY'); o.thickness = 0.12; o.offset = 1; o.use_flip_normals = True; o.use_rim = False; o.material_offset = 2
BOAT.append(hull)
# 조종석 바닥 (얕음: 방석이 뱃전 가까이 올라옴)
FZ = 1.0
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1, depth=0.2, location=(CKX, 0, FZ))
fl = bpy.context.object; fl.scale = (CKA, CKB(), 1); bpy.ops.object.transform_apply(scale=True); finish(fl, M['inner'], 0)
# 뱃전 금테 (뱃전 선을 그대로 따라 돎)
def ring(name, pts, r, mat, outline=0.05):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
    for pt, q in zip(sp.points, pts): pt.co = (q.x, q.y, q.z, 1)
    ob = bpy.data.objects.new(name, cu); scn.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.convert(target='MESH')
    return finish(bpy.context.object, mat, outline)
ring('rim', [shape(Vector((CKX + (CKA + 0.1) * math.cos(2 * math.pi * i / 120), (CKB() + 0.1) * math.sin(2 * math.pi * i / 120), HT + 0.05))) for i in range(120)], 0.24, M['gold'])  # 조종석 둘레 금테
def band(z, grow):
    k = math.sqrt(max(0.0, 1 - ((z - CZ) / LZ) ** 2))
    return [shape(Vector(((LX * k + grow) * math.cos(2 * math.pi * i / 120), (LY * k + grow) * math.sin(2 * math.pi * i / 120), z))) for i in range(120)]
ring('band', band(0.7, 0.05), 0.13, M['gold'])
ring('band2', band(0.45, 0.03), 0.08, M['gold'])

# 의자: 조종석 뒤쪽 · 방석 윗면 SZ · 등받이는 높은 아치 (꼭대기 높이 BT)
SX, SZ = -1.3, 1.85           # 방석 가운데 x · 방석 윗면 높이 (= 탄 일꾼 엉덩이)
SEAT = Vector((SX, 0, SZ))
SW = hull_y(SX, 1.4) - 0.45
rbox('seatbase', (2.4, 2 * SW, SZ - FZ), (SX, 0, (SZ + FZ) / 2 - 0.15), M['white'], bevel=0.22)
rbox('cushion', (2.3, 2 * SW - 0.2, 0.36), (SX, 0, SZ - 0.1), M['cush'], bevel=0.15, outline=0.06)
BA = math.radians(-10); BX = SX - 1.25; BT = 4.5
BN = Vector((math.cos(BA), 0, -math.sin(BA))); BU = Vector((math.sin(BA), 0, math.cos(BA)))
BW = hull_y(BX, HT) - 0.35
def back_outline():
    h0, h1 = SZ - 0.2, BT - 0.35
    top = [(BW * (1 - 2 * i / 24), h1 - 0.55 + 0.55 * math.cos(math.pi * (1 - 2 * i / 24) / 2) ** 0.8) for i in range(25)]
    return [(-BW, h0), (BW, h0)] + top
def plate(name, poly, mapf, thick, mat, outline=0.07, bevel=0.1, cuts=2):
    bm = bmesh.new(); vs = [bm.verts.new((u, v, 0)) for u, v in poly]
    bm.faces.new(vs); bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts: v.co = mapf(v.co.x, v.co.y)
    ob = mesh_obj(name, bm); so = ob.modifiers.new('thick', 'SOLIDIFY'); so.thickness = thick; so.offset = 0
    return finish(ob, mat, outline, bevel=bevel)
BB = Vector((BX, 0, 0))
plate('back', back_outline(), lambda w, h: BB + Vector((0, w, 0)) + BU * h, 0.5, M['cush'], bevel=0.14)
# 페달 통: 조종석 앞쪽, 목 바로 뒤
bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.85, depth=2.4, location=(1.85, 0, FZ + 0.75), rotation=(math.radians(90), 0, 0))
finish(bpy.context.object, M['white'], 0.08, bevel=0.15)

# 목·머리: 가슴에서 굵게 솟아 가늘어지고, 끝에서 앞으로 숙여 머리로
# 밑동은 몸통 앞부분 안에서 넓게 퍼져 갑판과 매끈하게 이어짐 (앞으로 튀어나오지 않게 → 앞에서도 뒤에서도 같은 높이에서 솟음)
neck_c = bez([Vector(p) for p in ((3.6, 0, 1.3), (4.3, 0, 2.5), (4.7, 0, 3.9), (4.6, 0, 5.4), (4.15, 0, 6.9), (4.05, 0, 8.2), (4.25, 0, 8.95), (4.55, 0, 9.2))], 44)  # 머리가 밑동 바로 위 (앞으로 기울면 아이소 시점에서 뒷모습 목이 길어 보임)
neck_w = lerp_list([2.2, 1.45, 0.85, 0.58, 0.48, 0.46, 0.46, 0.47], 44)   # 옆 반지름 (밑동은 좌우로 넓게)
neck_h = lerp_list([1.7, 1.15, 0.78, 0.56, 0.48, 0.46, 0.46, 0.47], 44)   # 앞뒤 반지름
# 가슴: 목 뒤 앞 갑판이 백조 가슴처럼 불룩 솟음 (뒤에서 봐도 목 아랫부분이 몸통에 묻혀 앞모습과 같은 길이로 보임)
bx_ = [2.75, 3.2, 3.8, 4.4, 4.9]; bw_ = [0.6, 1.55, 1.95, 1.8, 1.2]; bh_ = [0.35, 0.95, 1.3, 1.2, 0.8]; bz_ = [2.15, 2.35, 2.55, 2.5, 2.25]
loft('breast', [Vector((x, 0, z)) for x, z in zip(bx_, bz_)], bw_, bh_, M['white'], outline=0.1)
loft('neck', neck_c, neck_w, neck_h, M['white'], ups=[Vector((-1, 0, 0.35)).normalized()] * 44, outline=0.11)
H0 = Vector((4.35, 0, 9.15)); HD = Vector((1, 0, -0.3)).normalized(); HU = Vector((0.3, 0, 1)).normalized()
hx = [-0.25, 0.1, 0.45, 0.8, 1.1, 1.3]; hw = [0.46, 0.55, 0.6, 0.55, 0.45, 0.36]; hh = [0.46, 0.6, 0.66, 0.58, 0.44, 0.34]; hz = [0, 0.06, 0.1, 0.06, -0.02, -0.07]
loft('head', [H0 + HD * x + HU * z for x, z in zip(hx, hz)], hw, hh, M['white'], ups=[HU] * 6, outline=0.09)
bx = [1.22, 1.55, 1.9, 2.2, 2.42, 2.52]; bw = [0.33, 0.3, 0.26, 0.21, 0.15, 0.06]; bh = [0.3, 0.22, 0.16, 0.11, 0.07, 0.04]; bz = [-0.08, -0.13, -0.19, -0.24, -0.27, -0.28]
loft('bill', [H0 + HD * x + HU * z for x, z in zip(bx, bz)], bw, bh, M['beak'], ups=[HU] * 6, outline=0.06)
ellipsoid('knob', (0.2, 0.14, 0.14), H0 + HD * 1.28 + HU * 0.22, M['black'], outline=0.03, seg=16)
for s in (-1, 1): ellipsoid(f'eye{s}', (0.08, 0.04, 0.1), H0 + HD * 0.72 + HU * 0.2 + Vector((0, s * 0.56, 0)), M['black'], outline=0, seg=12)

def feather(name, root, dirv, nrm, L, W, T):  # 깃 한 장: 뿌리 → 둥근 끝 (폭은 가운데가 넓고 끝이 둥글게)
    d = dirv.normalized(); n = 9
    cs = [root + d * (L * i / (n - 1)) for i in range(n)]
    ws = [W * (0.45 + 0.55 * math.sin(math.pi * min(1.0, 0.15 + 0.85 * i / (n - 1))) ** 0.6) * (1 if i < n - 1 else 0.35) for i in range(n)]
    hs = [T * (1 - 0.5 * i / (n - 1)) for i in range(n)]
    return loft(name, cs, ws, hs, M['wing'], ups=[nrm] * n, outline=0.05, n=16)
# 날개: 몸통 옆을 따라 붙은 두툼한 덩어리 — 앞은 뱃전 높이에 낮게, 뒤로 갈수록 솟아 끝은 거의 수직으로 높이 WT 까지
WT = 4.9
def wing_path(s):
    ctrl = [(2.1, 1.5), (0.7, 1.55), (-0.9, 1.7), (-2.2, 2.15), (-3.05, 3.1), (-3.45, 4.25), (-3.55, WT)]  # 가운데는 뱃전보다 조금만 위
    pts = []
    for x, z in ctrl:
        y = hull_y(max(x, -4.6), min(z, HT)) + 0.28 - 0.1 * max(0.0, z - 2.6)  # 몸통 옆면에 붙어서, 솟을수록 조금 안쪽으로
        pts.append(Vector((x, s * y, z)))
    return bez(pts, 40)
for s in (-1, 1):
    cs = wing_path(s)
    th = lerp_list([0.12, 0.45, 0.55, 0.5, 0.38, 0.24, 0.06], 40)   # 두께 (바깥 방향)
    ht = lerp_list([0.25, 0.75, 0.95, 1.0, 0.85, 0.55, 0.12], 40)   # 단면 높이
    ups = [Vector((0, s * 0.45, 1)).normalized()] * 40
    loft(f'wing{s}', cs, th, ht, M['wing'], ups=ups, outline=0.1)
    # 깃털: 날개 겉면에 붙은 두툼한 깃 (아래 가장자리 두 줄은 뒤·아래로 겹쳐 내려오고, 뒤 끝 첫째깃은 위로 솟음)
    for i in range(len(cs)):
        tg = (cs[min(i + 1, 39)] - cs[max(i - 1, 0)]).normalized(); side = tg.cross(ups[i]).normalized(); up = side.cross(tg).normalized()
        c = cs[i]
        if 3 <= i <= 31 and i % 2 == 1:
            for row, (v, L, W) in enumerate(((-0.45, 0.95, 0.38), (0.25, 0.8, 0.34))):
                if row == 1 and i > 27: continue
                root = c + side * (th[i] + 0.06 + 0.1 * row) + up * (v * ht[i])
                feather(f'f{s}_{i}_{row}', root, tg * 0.6 - up * 0.8, side, L, W, 0.11)
        if i >= 24 and i % 2 == 0:  # 첫째깃: 날개 뒤 끝에서 위·뒤로 부채처럼
            k = (i - 24) / 15
            root = c + side * (th[i] * 0.6) - up * ht[i] * 0.2
            feather(f'p{s}_{i}', root, Vector((0, 0, 1)) * (0.5 + 0.6 * k) + Vector((-1, 0, 0)) * (1.0 - 0.5 * k), side, 1.2 + 0.4 * k, 0.4, 0.1)

# ── 탄 일꾼 자리 (앞층 뽑을 때만): 앉은 몸 폭 5.4 · 깊이 4.2 · 머리 위까지
bpy.ops.mesh.primitive_cube_add(size=1, location=(SEAT.x + 0.15, 0, SEAT.z + 5.0))
proxy = bpy.context.object; proxy.name = 'rider'; proxy.scale = (4.2, 5.4, 10.0); bpy.ops.object.transform_apply(scale=True)
proxy.data.materials.append(flat('proxy', '#ffffff')); proxy.hide_render = True
root = bpy.data.objects.new('root', None); scn.collection.objects.link(root)
for ob in BOAT + [proxy]: ob.parent = root

# ── 빛·카메라 (게임 아이소: 30° 내려다봄)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scn.collection.objects.link(sun)
sun.data.energy = 4.0; sun.rotation_euler = (math.radians(50), math.radians(-25), math.radians(-30))
scn.world = bpy.data.worlds.new('w')
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scn.collection.objects.link(cam); scn.camera = cam
cam.data.type = 'ORTHO'; cam.rotation_euler = (math.radians(60), 0, math.radians(45))
d = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1)); cam.location = -d * 60
cam.data.ortho_scale = RES / PX; scn.render.resolution_x = scn.render.resolution_y = RES
R = cam.rotation_euler.to_matrix(); RIGHT, UP = R @ Vector((1, 0, 0)), R @ Vector((0, 1, 0))
def px(p):
    v = Vector(p); return (RES / 2 + v.dot(RIGHT) * PX, RES / 2 - v.dot(UP) * PX)
def yaw_for(name):
    want = {'ll': (-1, -1), 'lr': (1, -1), 'ur': (1, 1), 'ul': (-1, 1)}[name]
    for a in (0, 90, 180, 270):
        f = Matrix.Rotation(math.radians(a), 3, 'Z') @ Vector((1, 0, 0))
        if f.dot(RIGHT) * want[0] > 0 and f.dot(UP) * want[1] > 0: return a
    raise SystemExit('no yaw')
turn = [a for a in argv[1:] if a.startswith('turn=')]
if turn:  # 돌림판: 앞모습(ll)에서 시작해 한 바퀴 — turn-000.png …
    n = int(turn[0].split('=')[1]); y0 = yaw_for('ll')
    scn.eevee.taa_render_samples = 16
    for i in range(n):
        root.rotation_euler = (0, 0, math.radians(y0 + 360 * i / n)); bpy.context.view_layer.update()
        scn.render.filepath = os.path.join(OUT, f'turn-{i:03d}.png'); bpy.ops.render.render(write_still=True)
    print('DONE', OUT); raise SystemExit
info = {'px_per_unit': PX, 'res': RES, 'origin': px((0, 0, 0)), 'dirs': {}}
for dn in DIRS:
    root.rotation_euler = (0, 0, math.radians(yaw_for(dn))); bpy.context.view_layer.update()
    seat = root.matrix_world @ SEAT
    scn.render.filepath = os.path.join(OUT, f'boat-{dn}.png'); bpy.ops.render.render(write_still=True)
    if 'nofront' not in argv:
        proxy.hide_render = False; proxy.is_holdout = True
        scn.render.filepath = os.path.join(OUT, f'front-{dn}.png'); bpy.ops.render.render(write_still=True)
        proxy.is_holdout = False
        for ob in BOAT: ob.hide_render = True
        scn.render.filepath = os.path.join(OUT, f'mask-{dn}.png'); bpy.ops.render.render(write_still=True)
        for ob in BOAT: ob.hide_render = False
        proxy.hide_render = True
    info['dirs'][dn] = {'seat': px(seat)}
json.dump(info, open(os.path.join(OUT, 'info.json'), 'w'), indent=1)
print('DONE', OUT)
