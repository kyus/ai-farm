#!/usr/bin/env python3
"""생성 이미지에서 배경(흰색/가짜 체크무늬)을 지우고 웹용 투명 스프라이트로 저장.

사용: python3 tools/extract-sprite.py 입력.png 출력이름 [--width 768]
  → public/assets/buildings/<출력이름>.webp, .png

원리: 밝고 무채색인 픽셀 중 이미지 가장자리와 이어진 영역 = 배경.
건물은 진한 외곽선으로 둘러싸여 있으므로 내부의 밝은 면(회벽 등)은 지워지지 않는다.
외곽선 바깥 1~2px 는 밝기로 알파를 추정해 부드럽게 남긴다.
"""
import sys, os, argparse
import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('src')
ap.add_argument('name')
ap.add_argument('--width', type=int, default=768)
ap.add_argument('--holes', action='store_true', help='외곽과 이어지지 않은 안쪽의 순백 영역(기둥 사이 빈 공간 등)도 배경으로')
ap.add_argument('--hole-min', type=float, default=0.0004, help='--holes 로 지울 최소 면적(이미지 대비 비율)')
ap.add_argument('--hole-rim', action='store_true',
                help='--holes 와 함께: 최소 면적보다 작은 순백 영역도 둘레가 대부분 진한 외곽선이면 지움 '
                     '(물줄기와 그릇 사이 같은 좁은 틈. 물속 반짝임처럼 둘레가 밝은 것은 남김)')
ap.add_argument('--box', help='자를 영역 x0,y0,x1,y1 을 직접 지정 (같은 캔버스에 그린 부품들을 같은 기준으로 자를 때)')
ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'buildings'))
a = ap.parse_args()

img = np.asarray(Image.open(a.src).convert('RGB')).astype(np.float32)
mn, mx = img.min(2), img.max(2)
lum = img @ np.array([0.299, 0.587, 0.114], np.float32)

# 1) 배경 후보: 밝고 채도 낮음
cand = (mn > 188) & (mx - mn < 28)
lab, n = ndimage.label(cand)
border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
bg = np.isin(lab, border[border > 0])
if a.holes:
    pure = (mn > 232) & (mx - mn < 14)
    lab_h, nh = ndimage.label(pure)
    if nh:
        sz = ndimage.sum(pure, lab_h, range(1, nh + 1))
        big = np.zeros(nh + 1, bool)
        big[1:] = sz > pure.size * a.hole_min
        bg |= big[lab_h]
        if a.hole_rim:
            # 작은 틈: 둘레 3px 띠의 60% 넘게가 진한 색(외곽선)이면 배경
            for k, sl in enumerate(ndimage.find_objects(lab_h), 1):
                if big[k] or sz[k - 1] < pure.size * 0.00002:
                    continue
                y0_, x0_ = max(0, sl[0].start - 4), max(0, sl[1].start - 4)
                win = (slice(y0_, sl[0].stop + 4), slice(x0_, sl[1].stop + 4))
                comp = lab_h[win] == k
                rim = ndimage.binary_dilation(comp, iterations=3) & ~comp & ~pure[win]
                if rim.any() and (lum[win][rim] < 120).mean() > 0.6:
                    bg[win] |= comp
# 외곽선에 닿아 있는 회색 잔여 픽셀까지 배경 쪽으로 2px 확장(밝은 것만)
grow = ndimage.binary_dilation(bg, iterations=2) & (mn > 150) & (mx - mn < 40)
bg |= grow
fg = ~bg
# 작은 부스러기 제거 (배경 속 잡티, 워터마크 조각)
lab2, n2 = ndimage.label(fg)
sizes = ndimage.sum(fg, lab2, range(1, n2 + 1))
keep = np.zeros(n2 + 1, bool)
keep[1:] = sizes >= sizes.max() * 0.002
fg = keep[lab2]

# 2) 알파: 전경 = 1, 전경 바깥 2px 띠 = 밝기로 추정한 반투명 외곽선
alpha = fg.astype(np.float32)
dist = ndimage.distance_transform_edt(~fg)
band = (~fg) & (dist <= 2.5)
# 주변 배경 밝기(체크무늬 대응): 넓은 영역의 배경 평균
bg_l = ndimage.uniform_filter(np.where(bg, lum, 0), 25) / np.maximum(ndimage.uniform_filter(bg.astype(np.float32), 25), 1e-3)
out_l = 45.0
alpha[band] = np.clip((bg_l[band] - lum[band]) / (bg_l[band] - out_l), 0, 1)
rgb = img.copy()
outline = np.array([42, 26, 18], np.float32)
rgb[band] = outline

# 3) 자르기 + 축소 (프리멀티플라이 상태로 리샘플)
ys, xs = np.nonzero(alpha > 0.02)
m = 6
y0, y1, x0, x1 = max(0, ys.min() - m), min(img.shape[0], ys.max() + m + 1), max(0, xs.min() - m), min(img.shape[1], xs.max() + m + 1)
if a.box:
    x0, y0, x1, y1 = map(int, a.box.split(','))
rgba = np.dstack([rgb, alpha * 255])[y0:y1, x0:x1].clip(0, 255).astype(np.uint8)
im = Image.fromarray(rgba, 'RGBA')
w = a.width
h = round(im.height * w / im.width)
im = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')

os.makedirs(a.out, exist_ok=True)
base = os.path.join(a.out, a.name)
im.save(base + '.webp', 'WEBP', quality=90, method=6)
im.save(base + '.png', optimize=True)
print(f'{a.name}: crop {x1 - x0}x{y1 - y0} → {w}x{h}',
      f'webp {os.path.getsize(base + ".webp") // 1024}KB, png {os.path.getsize(base + ".png") // 1024}KB')
