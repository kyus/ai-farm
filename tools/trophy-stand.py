# 🗿 보스 전리품 소품 합성: 별마다 다른 받침대(코드로 그림) + 보스 그림의 한 자세 → props/trophy-<보스>-<별>.webp
# usage: python3 -I tools/trophy-stand.py golem public/assets/props/foe-golem.webp 451 out_dir   (451: 한 자세의 너비 · 자세 차례 = 서기·때리기·맞기)
#        python3 -I tools/trophy-stand.py haechi public/assets/props 539 out_dir   (해치는 두 시트에서: 4·8·16·32층 = 웃는 해치·은빛·금빛·무지개)
import sys, os, math, random, colorsys
from PIL import Image, ImageDraw, ImageFilter
boss, src, cw, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
SS, W, H, CX, GY = 3, 240, 370, 120, 312   # 슈퍼샘플 · 결과 크기 · 바닥 마름모 가운데 (기준점: scene.js 의 ax·ay)
TALL = 196                                 # 보스 키
LOOK = {  # 별: 자세, 빛깔, 테두리, 받침 세 단(윗면·왼쪽·오른쪽)
    1: (2, None, (74, 52, 36), [((214, 202, 178), (178, 164, 138), (150, 136, 112)), ((206, 194, 168), (186, 172, 146), (158, 144, 118)), ((226, 216, 194), (184, 170, 144), (156, 142, 116))]),
    2: (0, [(0, (40, 48, 66)), (.45, (138, 152, 178)), (.75, (208, 220, 236)), (1, (255, 255, 255))], (62, 70, 92), [((214, 224, 238), (158, 172, 196), (124, 138, 164)), ((240, 243, 248), (214, 221, 232), (184, 193, 208)), ((226, 234, 246), (166, 180, 204), (132, 146, 172))]),
    3: (1, [(0, (92, 54, 8)), (.45, (206, 146, 34)), (.75, (250, 210, 90)), (1, (255, 248, 214))], (128, 84, 20), [((250, 222, 130), (222, 176, 70), (190, 140, 44)), ((246, 242, 232), (228, 222, 208), (204, 196, 180)), ((255, 230, 140), (226, 180, 72), (194, 144, 46))]),
}

HAECHI = {  # 차례: 시트, 칸 (x, y, w, h), 빛깔은 LOOK 의 몇 번째 것 (0: 원래 색 · 4: 무지개)
    1: ('haechi-bow.webp', (4 * 554, 4 * 496, 554, 496), 0), 2: ('foe-haechi.webp', (0, 0, 539, 542), 2), 3: ('foe-haechi.webp', (539, 0, 539, 542), 3), 4: ('haechi-bow.webp', (4 * 554, 4 * 496, 554, 496), 4),
}
MOSSY = ((58, 62, 40), [((196, 206, 160), (150, 160, 116), (120, 130, 92)), ((214, 210, 184), (186, 182, 152), (156, 152, 122)), ((206, 218, 168), (158, 170, 120), (128, 140, 96))])
PEARL = ((96, 78, 120), [((236, 222, 250), (196, 180, 224), (164, 148, 200)), ((250, 247, 255), (228, 220, 242), (202, 192, 226)), ((244, 232, 255), (204, 188, 232), (172, 156, 208))])

def pedestal(star, line_col, tiers):
    im = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(im); k = lambda pts: [(x * SS, y * SS) for x, y in pts]
    for (cy, rw, h), cols in zip([(GY, 96, 16), (GY - 16, 80, 58), (GY - 74, 92, 15)], tiers):
        rh, yt = rw / 2, cy - h
        for poly, col in zip([[(CX - rw, yt), (CX, yt - rh), (CX + rw, yt), (CX, yt + rh)], [(CX - rw, cy), (CX, cy + rh), (CX, yt + rh), (CX - rw, yt)], [(CX, cy + rh), (CX + rw, cy), (CX + rw, yt), (CX, yt + rh)]], cols): d.polygon(k(poly), fill=col + (255,))
        ring = [(CX - rw, cy), (CX, cy + rh), (CX + rw, cy), (CX + rw, yt), (CX, yt - rh), (CX - rw, yt)]
        d.line(k(ring + ring[:2]), fill=line_col + (255,), width=5 * SS, joint='curve'); d.line(k([(CX - rw, yt), (CX, yt + rh), (CX + rw, yt)]), fill=line_col + (255,), width=3 * SS, joint='curve'); d.line(k([(CX, yt + rh), (CX, cy + rh)]), fill=line_col + (255,), width=3 * SS)
    for side in (-1, 1):  # 앞의 두 면에 깬 별 수만큼
        for i in range(star):
            u = side * (40 + (i - (star - 1) / 2) * (22 if star < 4 else 16.5) * side); y0 = GY - 16 - 29 + 40 - abs(u) / 2
            pts = [(CX + u + math.cos(a) * r * .9, y0 + math.sin(a) * r - math.cos(a) * r * .45 * side) for a, r in ((-math.pi / 2 + j * math.pi / 5, (11 if j % 2 == 0 else 5) * (1 if star < 4 else .74)) for j in range(10))]
            d.line(k(pts + pts[:2]), fill=line_col + (255,), width=(5 if star < 4 else 4) * SS, joint='curve'); d.polygon(k(pts), fill=(255, 214, 90, 255))
    A = im.getchannel('A'); rnd = random.Random(7); tex = Image.new('RGBA', im.size, (0, 0, 0, 0)); td = ImageDraw.Draw(tex)
    for _ in range(260):
        x, y, r = rnd.uniform(CX - 96, CX + 96) * SS, rnd.uniform(GY - 110, GY + 48) * SS, rnd.uniform(1.5, 5) * SS
        td.ellipse([x - r, y - r * .7, x + r, y + r * .7], fill=(255, 250, 235, rnd.randint(14, 32)) if rnd.random() < .5 else (70, 55, 40, rnd.randint(10, 24)))
    tex.putalpha(Image.composite(tex.getchannel('A'), Image.new('L', im.size, 0), A)); return Image.alpha_composite(im, tex).resize((W, H), Image.LANCZOS)

def plate(ic, stops, eyes=True):  # 밝기를 금·은빛에 올림. 초록으로 빛나는 눈과 가슴 보석은 그대로
    px = ic.load()
    for y in range(ic.height):
        for x in range(ic.width):
            r, g, b, a = px[x, y]
            if not a: continue
            L = min(1, (.3 * r + .59 * g + .11 * b) / 255 * 1.2); keep = max(.12, min(1, ((g - max(r, b)) / 255 - .1) / .12)) if eyes else .06
            for (u0, c0), (u1, c1) in zip(stops, stops[1:]):
                if L <= u1: q = (L - u0) / (u1 - u0); c = [c0[i] + (c1[i] - c0[i]) * q for i in range(3)]; break
            px[x, y] = tuple(int(c[i] * (1 - keep) + (r, g, b)[i] * keep) for i in range(3)) + (a,)
    return ic

def rainbow(ic):  # 밝기는 두고 빛깔만 왼쪽 위 → 오른쪽 아래로 무지개 (은은하게)
    px = ic.load(); w, h = ic.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if not a: continue
            L = min(1, (.3 * r + .59 * g + .11 * b) / 255 * 1.15); hue = (x / w * .55 + y / h * .45 + .92) % 1; c = colorsys.hls_to_rgb(hue, .2 + L * .76, .62)
            m = .3 * r + .59 * g + .11 * b; px[x, y] = tuple(int(c[i] * 255 * .72 + min(255, m * 1.12) * .28) for i in range(3)) + (a,)
    return ic

if boss == 'haechi':
    jobs = []
    for n, (name, (x, y, w, h), look) in HAECHI.items():
        line_col, tiers = MOSSY if look == 0 else PEARL if look == 4 else LOOK[look][2:]; jobs.append((n, 4, Image.open(os.path.join(src, name)).convert('RGBA').crop((x, y, x + w, y + h)), rainbow if look == 4 else (lambda ic, st=LOOK[look][1]: plate(ic, st, False)) if look else None, line_col, tiers))
else:
    sheet = Image.open(src).convert('RGBA'); jobs = [(star, star, sheet.crop((pose * cw, 0, (pose + 1) * cw, sheet.height)), (lambda ic, st=stops: plate(ic, st)) if stops else None, line_col, tiers) for star, (pose, stops, line_col, tiers) in LOOK.items()]
for n, star, ic, tint, line_col, tiers in jobs:
    ic = ic.crop(ic.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox())
    s = min(TALL / ic.height, (W - 6) / ic.width); ic = ic.resize((round(ic.width * s), round(ic.height * s)), Image.LANCZOS); ic = tint(ic) if tint else ic
    feet = ic.crop((0, ic.height - 14, ic.width, ic.height)).getchannel('A').getbbox(); mid = (feet[0] + feet[2]) / 2; top = GY - 89
    im = pedestal(star, line_col, tiers); sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse([CX - 62, top - 12, CX + 62, top + 24], fill=(40, 28, 14, 120)); im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(4)))
    im.alpha_composite(ic, (max(0, min(W - ic.width, round(CX - mid))), round(top + 20 - ic.height))); im.save(os.path.join(out, f'trophy-{boss}-{n}.webp'), quality=92, method=6)
