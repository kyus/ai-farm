# 🗿 보스 전리품 소품 합성: 그려 둔 받침대(tools/trophy-pedestal.webp) + 보스 그림의 한 자세 → props/trophy-<보스>-<별>.webp
#    등급마다 금속(접시·명패·별)과 리본 빛깔이 다르고, 깬 별 수를 명패 아래에 새김
# usage: python3 -I tools/trophy-stand.py golem public/assets/props/foe-golem.webp 451 out_dir   (451: 한 자세의 너비 · 자세 차례 = 서기·때리기·맞기)
#        python3 -I tools/trophy-stand.py haechi public/assets/props 0 out_dir   (아기 해치 시트에서: 4·8·16·32층 = 앉은 아기·은빛·금빛·사계절). 둘레를 도는 꽃·잎·단풍·얼음 조각 trophy-season.webp 도 같이 만듦
import sys, os, math, colorsys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter
boss, src, cw, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
SS, W, H, CX, GY = 2, 300, 410, 150, 356   # 그릴 때 배율 · 결과 크기 · 바닥 가운데 (기준점: scene.js 의 ax·ay)
TALL, PW = 190, 186                        # 보스 키 · 돌 밑단 너비
BRONZE = [(0, (52, 26, 14)), (.45, (146, 80, 42)), (.75, (212, 140, 84)), (1, (255, 222, 180))]
SILVER = [(0, (40, 48, 66)), (.45, (138, 152, 178)), (.75, (208, 220, 236)), (1, (255, 255, 255))]
GOLD = [(0, (92, 54, 8)), (.45, (206, 146, 34)), (.75, (250, 210, 90)), (1, (255, 248, 214))]
PEARL = [(0, (62, 44, 92)), (.45, (170, 146, 214)), (.75, (226, 210, 250)), (1, (255, 252, 255))]
LOOK = {1: (2, None, BRONZE, .0), 2: (0, SILVER, SILVER, .6), 3: (1, GOLD, None, .0)}   # 별: 자세, 조각상 빛깔, 받침대 금속(None: 그려진 금빛 그대로), 리본 빛깔(색상환에서 옮긴 만큼)
HAECHI = {  # 차례: 칸 (x, y, w, h), 조각상 빛깔 (None: 원래 색 · 'season': 흰 옥 + 갈기에 네 계절), 받침대 금속, 리본. 껍질을 벗고 나온 아기 해치 — 층이 오를수록 신남
    1: ((0, 0, 515, 593), None, BRONZE, .36), 2: ((1697, 0, 503, 656), SILVER, SILVER, .6), 3: ((1085, 0, 610, 667), GOLD, None, .0), 4: ((517, 0, 566, 671), 'season', PEARL, .0),
}

def tone(px, x, y, stops, keep=0, lit=1.2):  # 밝기를 금속 빛깔에 올림
    r, g, b, a = px[x, y]; L = min(1, (.3 * r + .59 * g + .11 * b) / 255 * lit)
    for (u0, c0), (u1, c1) in zip(stops, stops[1:]):
        if L <= u1: q = (L - u0) / (u1 - u0); c = [c0[i] + (c1[i] - c0[i]) * q for i in range(3)]; break
    px[x, y] = tuple(int(c[i] * (1 - keep) + (r, g, b)[i] * keep) for i in range(3)) + (a,)

def pedestal(star, metal, ribbon):  # 그림 속 자리는 480 너비 기준
    im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trophy-pedestal.webp')).convert('RGBA'); px = im.load(); w, h = im.size
    gold = Image.new('L', im.size, 0); g = ImageDraw.Draw(gold); g.polygon([(178, 0), (308, 0), (424, 54), (428, 142), (306, 202), (176, 202), (52, 142), (56, 54)], fill=255); g.rectangle([177, 236, 299, 317], fill=255); g.ellipse([166, 223, 188, 245], fill=255); g.ellipse([291, 223, 313, 245], fill=255); gp = gold.load()
    for y in range(h):
        for x in range(w):
            r, gg, b, a = px[x, y]
            if not a: continue
            hue, sat, v = colorsys.rgb_to_hsv(r / 255, gg / 255, b / 255)
            if metal and gp[x, y] and (hue > .085 or v < .55 or y < 190): tone(px, x, y, metal, 0, .94)
            elif ribbon and 318 < x < 402 and 176 < y < 314 and (hue > .94 or hue < .02) and sat > .45: c = colorsys.hsv_to_rgb((hue + ribbon) % 1, sat * .8, v); px[x, y] = tuple(int(q * 255) for q in c) + (a,)
    big = im.resize((w * 3, h * 3), Image.LANCZOS); d = ImageDraw.Draw(big); m = GOLD if metal in (None, BRONZE) else metal; fill, edge = m[2][1], m[0][1]  # 별 새기기
    for sx, sy in {1: [(0, 0)], 2: [(-24, 0), (24, 0)], 3: [(0, -21), (-24, 21), (24, 21)], 4: [(-24, -22), (24, -22), (-24, 22), (24, 22)]}[star]:
        pts = [((240 + sx + math.cos(t) * r) * 3, (386 + sy + math.sin(t) * r) * 3) for t, r in ((-math.pi / 2 + n * math.pi / 5, 19 if n % 2 == 0 else 8.6) for n in range(10))]
        d.line(pts + pts[:2], fill=edge + (255,), width=17, joint='curve'); d.polygon(pts, fill=fill + (255,)); d.line([pts[8], pts[9], pts[0]], fill=m[3][1] + (255,), width=6, joint='curve')
    s = PW * SS / 471; big = big.resize((round(w * s), round(h * s)), Image.LANCZOS); cv = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0)); cv.alpha_composite(big, (round(CX * SS - big.width / 2), round((GY + 47) * SS - big.height + 4 * s))); return cv, round((GY + 47) * SS - big.height + 4 * s + 90 * s)

def plate(ic, stops, eyes=True):  # 밝기를 금·은빛에 올림. 초록으로 빛나는 눈과 가슴 보석은 그대로
    px = ic.load()
    for y in range(ic.height):
        for x in range(ic.width):
            r, g, b, a = px[x, y]
            if a: tone(px, x, y, stops, max(.12, min(1, ((g - max(r, b)) / 255 - .1) / .12)) if eyes else .06)
    return ic

# 네 계절 조각: (시트, 왼쪽 위 x, y, 오릴 모양) — 계절 해치 그림에서 오림
CUT = {'flower': ('haechi-shell', 1155, 2104, None), 'leaf': ('foe-haechi-summer', 1617, 1379, [(1, 2), (9, 7), (17, 13), (22, 20), (25.5, 28), (25.5, 36), (19, 36), (12, 32), (8, 25), (4.5, 15)]),
       'maple': ('foe-haechi-autumn', 2078, 936, [(23.7, 18), (32.5, 30), (40.8, 21.5), (41.2, 34), (38, 41), (33.4, 39.6), (35.8, 46), (32.5, 45), (18, 45.6), (25.2, 39), (16.2, 32.4), (26, 32.8)]),
       'ice': ('foe-haechi-winter', 1318, 925, [(9.7, 6), (15, 9.6), (24.5, 19), (28.6, 27), (33.5, 38), (30.5, 47), (24, 55), (17, 53.5), (12, 46), (8.6, 36), (7, 27), (7.8, 17)])}
def piece(kind):  # 96px 칸에 꽉 차게. 겹쳐 있던 조각은 외곽선을 새로 두름
    f, x, y, poly = CUT[kind]; im = Image.open(os.path.join(src, f + '.webp')).convert('RGBA').crop((x, y, x + 64, y + 64)); Z = 8; im = im.resize((64 * Z, 64 * Z), Image.LANCZOS)
    if poly:
        m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon([(a * Z, b * Z) for a, b in poly], fill=255); m = m.filter(ImageFilter.GaussianBlur(Z * .5)).point(lambda a: max(0, min(255, (a - 96) * 4))); px = np.array(im); px[..., 3] = np.minimum(px[..., 3], np.array(m)); im = Image.fromarray(px)
        if kind == 'maple':  # 오른쪽이 다른 잎에 가려져 있어서, 온전한 왼쪽 반을 잎 가운데 줄(자루 → 끝)로 접어 맞춤
            (ax, ay), (bx, by) = (35.2, 47), (23.7, 18); im = im.rotate(math.degrees(math.atan2(bx - ax, ay - by)), Image.BICUBIC, center=(ax * Z, ay * Z), translate=((32 - ax) * Z, (54 - ay) * Z)); half = im.crop((0, 0, 32 * Z, 64 * Z)); im = Image.new('RGBA', im.size, (0, 0, 0, 0)); im.paste(half, (0, 0)); im.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (32 * Z, 0))
            d = ImageDraw.Draw(im); d.line([(32 * Z, 24 * Z), (32 * Z, 60 * Z)], fill=(150, 52, 20, 255), width=9); [d.line([(32 * Z, 47 * Z), ((32 + q * 11) * Z, (47 - u) * Z)], fill=(178, 72, 24, 255), width=6) for q in (-1, 1) for u in (12, 1)]; m = im.getchannel('A')
        if kind != 'leaf':
            big = m.filter(ImageFilter.MaxFilter(2 * Z + 1)).filter(ImageFilter.GaussianBlur(2)); edge = Image.new('RGBA', im.size, ((86, 22, 16) if kind == 'maple' else (30, 58, 92)) + (0,)); edge.putalpha(big); edge.alpha_composite(im); im = edge
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()); k = 92 / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    cell = Image.new('RGBA', (96, 96), (0, 0, 0, 0)); cell.alpha_composite(im, ((96 - im.width) // 2, (96 - im.height) // 2)); return cell
def season(ic):  # 흰 옥 몸 · 금빛 뿔과 방울 · 붉은 끈 · 갈기와 꼬리에 네 계절
    k = ic.width / 566; p = np.array(ic).astype(float); L = np.clip((p[..., 0] * .3 + p[..., 1] * .59 + p[..., 2] * .11) / 255 * 1.12, 0, 1); h, w = L.shape
    def ramp(st): u = [q for q, _ in st]; return np.stack([np.interp(L, u, [c[i] for _, c in st]) for i in range(3)], -1)
    rgb = ramp([(0, (84, 66, 62)), (.4, (186, 166, 156)), (.7, (242, 232, 220)), (1, (255, 254, 250))]); Y, X = np.mgrid[0:h, 0:w] / k
    red = (p[..., 0] - np.maximum(p[..., 1], p[..., 2]) > 60) & (Y < 470) & (Y > 170) & (X < 400)
    rgb[red] = rgb[red] * .25 + p[..., :3][red] * .75   # 끈·볼·입
    brown = (p[..., 0] > p[..., 1] * 1.06) & (p[..., 0] - p[..., 2] > 34) & (p[..., 0] < 216); bell = Image.new('L', (w, h), 0); d = ImageDraw.Draw(bell); d.polygon([(a * k, b * k) for a, b in [(192, 398), (222, 400), (232, 420), (230, 470), (228, 500), (200, 506), (160, 494), (128, 468), (136, 446), (160, 430), (176, 408)]], fill=255); d.polygon([(a * k, b * k) for a, b in [(234, 126), (240, 80), (254, 20), (266, 3), (284, 4), (288, 50), (304, 116), (288, 128), (268, 132)]], fill=255)
    gold = ndimage.binary_opening(ndimage.binary_closing(brown & (np.array(bell) > 0), iterations=3), iterations=1) & (np.array(bell) > 0) & ~red
    rgb[gold] = ramp(GOLD)[gold]; p[..., :3] = np.clip(rgb, 0, 255); im = Image.fromarray(p.astype('uint8'))
    for kind, x, y, r, a in [('leaf', 176, 78, 34, 0), ('leaf', 210, 66, 30, -70), ('flower', 384, 118, 40, 0), ('maple', 430, 266, 46, 14), ('maple', 446, 322, 31, -40), ('ice', 492, 372, 30, -18), ('ice', 522, 402, 22, 24)]:
        t = piece(kind).rotate(a, Image.BICUBIC, expand=True); q = 2 * r * k / 96; t = t.resize((round(t.width * q), round(t.height * q)), Image.LANCZOS); im.alpha_composite(t, (max(0, min(w - t.width, round(x * k - t.width / 2))), max(0, round(y * k - t.height / 2))))
    return im

if boss == 'haechi':
    sheet = Image.open(os.path.join(src, 'haechi-baby.webp')).convert('RGBA'); jobs = [(n, 4, sheet.crop((x, y, x + w, y + h)), season if col == 'season' else (lambda ic, st=col: plate(ic, st, False)) if col else None, metal, rib) for n, ((x, y, w, h), col, metal, rib) in HAECHI.items()]
else:
    sheet = Image.open(src).convert('RGBA'); jobs = [(star, star, sheet.crop((pose * cw, 0, (pose + 1) * cw, sheet.height)), (lambda ic, st=col: plate(ic, st)) if col else None, metal, rib) for star, (pose, col, metal, rib) in LOOK.items()]
if boss == 'haechi':
    row = Image.new('RGBA', (384, 96), (0, 0, 0, 0)); [row.paste(piece(q), (96 * i, 0)) for i, q in enumerate(CUT)]; row.save(os.path.join(out, 'trophy-season.webp'), quality=92, method=6)
for n, star, ic, tint, metal, rib in jobs:
    px = np.array(ic); lab, k = ndimage.label(px[..., 3] > 20)  # 몸에서 떨어진 조각(콧김·튀는 돌)은 뺌
    if k > 1: area = np.bincount(lab.ravel()); area[0] = 0; px[ndimage.binary_dilation(lab == area.argmax(), iterations=3) == 0] = 0; ic = Image.fromarray(px)
    ic = ic.crop(ic.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox())
    s = min(TALL / ic.height, 234 / ic.width) * SS; ic = ic.resize((round(ic.width * s), round(ic.height * s)), Image.LANCZOS); ic = tint(ic) if tint else ic
    feet = ic.crop((0, ic.height - 14 * SS, ic.width, ic.height)).getchannel('A').getbbox(); mid = (feet[0] + feet[2]) / 2
    im, top = pedestal(star, metal, rib); sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse([(CX - 50) * SS, top - 13 * SS, (CX + 50) * SS, top + 17 * SS], fill=(40, 24, 8, 130)); im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(4 * SS)))
    im.alpha_composite(ic, (max(0, min(im.width - ic.width, round(CX * SS - mid))), round(top + 13 * SS - ic.height))); im.resize((W, H), Image.LANCZOS).save(os.path.join(out, f'trophy-{boss}-{n}.webp'), quality=92, method=6)
