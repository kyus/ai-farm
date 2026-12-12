#!/usr/bin/env python3
"""🚝 모노레일 계절 테마 그림 자르기 (Gemini 가 가이드대로 그린 두 장 → 부품 그림)

사용: python3 tools/cut-monorail.py <테마> <열차.png> <선로.png>
     python3 tools/cut-monorail.py <테마> --turn <옆.png> <앞.png>   (곡선용 45° 열차: 가이드 guide-4-turn 의 B·C 를 한 장에 하나씩)
     python3 tools/cut-monorail.py --lit                         (지금 있는 열차 그림 모두의 밤 창문 그림 -lit 다시 만들기)
     python3 tools/cut-monorail.py <테마> --turn <옆·앞.png>         (한 장에 둘 다: 세로가 더 긴 쪽이 앞 C, 가로가 긴 쪽이 옆 B.
                                                                  A 비스듬히 까지 셋이면 car-a 도 바꿈 — 가이드 guide-5-views 대로 한 장에 그린 세 시점)
  테마: spring | summer | autumn | winter
  → public/assets/props/rail-<테마>-<부품>.webp
     열차 (가이드 guide-2-train): car-a(↘ 비스듬히)만 씀 — 같이 그려진 옆·앞모습은 순서 맞추기용으로만 찾고 저장 안 함
     곡선용 (--turn): car-b(→ 위에서 본 옆, 지붕 띠가 보이는) · car-c(↓ 위에서 본 앞)
     선로 (가이드 guide-3-track): straight · pillar · end · cap(곡선 ∩) · cup(곡선 ∪) · side(곡선 <)

열차 그림을 저장할 때마다 밤에 불 켜진 창문만 담은 rail-<테마>-car-?-lit.webp 도 같은 크기로 만듦 (make_lit).
한 장에 따로 떨어져 그려진 덩어리를 찾아 위→아래, 왼쪽→오른쪽 순서로 부품 이름을 붙이고,
배경 지우기는 tools/extract-sprite.py 를 덩어리마다 --box 로 불러서 함.
게임에서 놓는 자리·크기는 그림 크기와 상관없이 scene.js 의 RAIL_PIECES (가이드에서 잰 값) 로 맞춤
"""
import sys, os, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage

THEMES = ('spring', 'summer', 'autumn', 'winter')
TRAIN = ('car-a', None, None)  # 옆·앞모습은 아이소메트릭 화면에서 뒤집힌 듯 보여 안 씀
TRACK = ('straight', 'pillar', 'end', 'cap', 'cup', 'side')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'assets', 'props')


def parts(src, n, row_h, quiet=False):
    """흰 바탕 위 큰 덩어리 n 개의 상자 (x0, y0, x1, y1), 줄(row_h 간격) → 왼쪽부터"""
    a = np.asarray(Image.open(src).convert('RGB')).astype(int)
    fg = ndimage.binary_closing(a.min(axis=2) < 235, iterations=6)
    lab, k = ndimage.label(fg)
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(fg, lab, range(1, k + 1))
    big = [i for i in sorted(range(k), key=lambda i: -sizes[i])[:n] if sizes[i] >= sizes.max() * 0.05]  # 부스러기 빼고
    boxes = [(objs[i][1].start, objs[i][0].start, objs[i][1].stop, objs[i][0].stop) for i in big]
    if len(boxes) < n:
        if quiet:
            return boxes, a.shape
        sys.exit(f'{src}: 부품 {n}개를 찾지 못했어요 ({len(boxes)}개)')
    return sorted(boxes, key=lambda b: (b[1] // row_h, b[0])), a.shape


def make_lit(path):
    """열차 그림에서 유리창만 골라 따뜻한 불빛 색으로 칠한 같은 크기 그림 (<이름>-lit.webp).
    유리 = 진한 외곽선·갈색 창틀로 둘러싸인 덩어리 중 푸르스름하고 몸통보다 어두운 것 (겨울 열차처럼 몸통이 푸른 것도 구분)"""
    im = np.asarray(Image.open(path).convert('RGBA')).astype(int)
    r, g, b, a = (im[..., k] for k in range(4))
    lum = (r * 299 + g * 587 + b * 114) // 1000
    mx, mn = im[..., :3].max(2), im[..., :3].min(2)
    bluish = (b >= r + 4) & (mx < 235) & (mx > 60) & ((mx - mn) < 90)
    solid = a > 200
    frame = (lum < 100) | ((r > b + 25) & (lum < 150))
    lab, k = ndimage.label(solid & ~frame)
    idx = range(1, k + 1)
    area, sz = solid.sum(), ndimage.sum(np.ones_like(lab), lab, idx)
    gf, ml = ndimage.mean(bluish, lab, idx), ndimage.mean(lum, lab, idx)
    body = np.percentile(lum[solid & ~frame], 75)
    keep = np.zeros(k + 1, bool)
    keep[1:] = (sz > area * 0.002) & (sz < area * 0.3) & (gf > 0.45) & (ml < body - 12)
    glass = ndimage.binary_closing(keep[lab], iterations=2) & solid
    alpha = ndimage.gaussian_filter(glass.astype(float), 0.7) * glass
    v = 0.8 + 0.2 * lum / 255  # 유리 안 좌석 무늬가 살짝 비치게
    out = np.zeros_like(im)
    out[..., 0], out[..., 1], out[..., 2] = 246 * v, 184 * v, 102 * v  # 은은한 호박색
    out[..., 3] = np.clip(alpha * 255 * 1.4, 0, 255)
    Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA').save(path.replace('.webp', '-lit.webp'), 'WEBP', quality=90, method=6)


def cut(theme, src, names, row_h, scale):
    boxes = parts(src, len(names), row_h)[0]
    for name, box in zip(names, boxes):
        if name:
            cut_box(theme, src, name, box, scale)


def cut_box(theme, src, name, xyxy, scale):
    x0, y0, x1, y1 = xyxy
    H, W = Image.open(src).size[::-1]
    m = 14
    box = f'{max(0, x0 - m)},{max(0, y0 - m)},{min(W, x1 + m)},{min(H, y1 + m)}'
    width = max(16, round((x1 - x0 + 2 * m) * scale))
    out = f'rail-{theme}-{name}'
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, '-I', os.path.join(HERE, 'extract-sprite.py'), src, out, '--width', str(width), '--box', box, '--out', tmp], check=True, stdout=subprocess.DEVNULL)
        im = Image.open(os.path.join(tmp, out + '.webp')).convert('RGBA')
        a = np.asarray(im)[..., 3]
        ys, xs = np.nonzero(a > 24)  # 칠해진 가장자리까지 딱 맞게 (게임이 그림 상자를 자리 상자에 맞춤)
        im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)).save(os.path.join(OUT, out + '.webp'), 'WEBP', quality=90, method=6)
    if name.startswith('car-'):
        make_lit(os.path.join(OUT, out + '.webp'))
    print(f'{out}: {x1 - x0}x{y1 - y0} → {width}px')


if __name__ == '__main__':
    if sys.argv[1:] == ['--lit']:
        for t in THEMES:
            for n in ('car-a', 'car-b', 'car-c'):
                f = os.path.join(OUT, f'rail-{t}-{n}.webp')
                if os.path.exists(f):
                    make_lit(f)
                    print(os.path.basename(f).replace('.webp', '-lit.webp'))
        sys.exit()
    if len(sys.argv) == 4 and sys.argv[1] in THEMES and sys.argv[2] == '--turn':
        src = sys.argv[3]
        n = 3 if len(parts(src, 3, 700, quiet=True)[0]) == 3 else 2
        boxes = parts(src, n, 700)[0]
        # 앞(C): 세로/가로 가 가장 큰 것, 옆(B): 남은 것 중 가로/세로 가 가장 큰 것, 남은 하나 = A 비스듬히
        c = max(boxes, key=lambda b: (b[3] - b[1]) / (b[2] - b[0]))
        b = max((x for x in boxes if x != c), key=lambda b: (b[2] - b[0]) / (b[3] - b[1]))
        cut_box(sys.argv[1], src, 'car-b', b, 0.32)
        cut_box(sys.argv[1], src, 'car-c', c, 0.32)
        for a in (x for x in boxes if x not in (b, c)):
            cut_box(sys.argv[1], src, 'car-a', a, 0.32)
        sys.exit()
    if len(sys.argv) == 5 and sys.argv[1] in THEMES and sys.argv[2] == '--turn':
        cut(sys.argv[1], sys.argv[3], ('car-b',), 700, 0.32)
        cut(sys.argv[1], sys.argv[4], ('car-c',), 700, 0.32)
        sys.exit()
    if len(sys.argv) != 4 or sys.argv[1] not in THEMES:
        sys.exit(__doc__)
    theme, train, track = sys.argv[1:]
    cut(theme, train, TRAIN, 700, 0.32)
    cut(theme, track, TRACK, 700, 0.5)
