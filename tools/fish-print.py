# 🖌️ 어탁: 물고기 큰 그림(props/fish-big-<종류>.webp) → 먹으로 찍은 그림 props/fish-ink-<종류>.webp (속이 비치는 먹)
#    + 월척 리본 props/fish-ribbon.webp
#    + 통나무 틀(props/tactics-easel.webp)에 한지를 붙이고 그 먹 그림을 얹은 꾸미기 props/fish-print-<종류>.webp
# usage: python3 -I tools/fish-print.py public/assets/props out_dir smelt:fish-big-smelt crucian:fish-big-crucian …
import sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
src, out, *kinds = sys.argv[1:]
blur = nd.gaussian_filter
def noise(rng, h, w, sy, sx):  # 0~1 로 고르게 편 얼룩 (sy·sx: 얼룩 크기)
    n = blur(rng.standard_normal((h, w)), (sy, sx), mode='wrap'); return np.clip(.5 + n / (n.std() * 4), 0, 1)
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ink(art, seed):  # 먹이 묻은 만큼 0~1
    rng = np.random.default_rng(seed); im = Image.open(f'{src}/{art}.webp').convert('RGBA'); W = 500; M = 20; im = im.resize((W - 2 * M, round(im.height * (W - 2 * M) / im.width)), Image.LANCZOS)
    a = np.pad(np.asarray(im).astype(float), ((M, M), (M, M), (0, 0))); h, w = a.shape[:2]; al = a[..., 3] / 255; L = (a[..., :3] @ [.3, .59, .11]) / 255; L = np.where(al > .02, L, 1)
    body = al > .5; m = np.maximum(blur(al, 9), .05); near = blur(L * al, 9) / m; wide = blur(L * al, 40) / np.maximum(blur(al, 40), .05); lo, hi = np.percentile(L[body], [3, 97]); tone = np.clip((L - lo) / max(.1, hi - lo), 0, 1)
    fine = (L - near) / max(.035, np.std((L - near)[body]))          # 비늘·지느러미 줄기: 둘레보다 밝은 데는 먹이 덜 묻음
    d = .87 - .34 * tone - .17 * fine - .25 * np.clip((near - wide) * 2.2, -1, 1)
    rim = body & ~nd.binary_erosion(body, iterations=5); d += .30 * blur(rim.astype(float), 2.2)
    grain, streak, patch = noise(rng, h, w, .8, 1.0), noise(rng, h, w, 1.2, 18), noise(rng, h, w, 20, 34)
    d = d * (.72 + .50 * patch) - .22 * (streak - .45)                # 탁본처럼 결 따라 덜 찍힌 자리
    d = step(d, .20, .86) * (1 - .62 * step(grain, .60, .80) * (1 - step(d, .62, .95)))
    edge = blur(al, 1.6) + (noise(rng, h, w, 2.4, 2.4) - .5) * .5; d *= step(edge, .38, .60)
    return np.clip(d, 0, 1)
def save_ink(d, path): h, w = d.shape; o = np.zeros((h, w, 4), 'uint8'); o[..., :3] = (34, 31, 34); o[..., 3] = (d * 242).astype('uint8'); im = Image.fromarray(o); im.save(path, quality=80, alpha_quality=70, method=6); return im
# 통나무 틀: 칠판 자리를 한지로 바꿈 (그림 420×516 안의 자리)
OUT, IN = [(70, 50), (368, 102), (350, 326), (44, 268)], [(96, 74), (344, 122), (328, 300), (74, 246)]   # 통나무 밑까지 · 통나무에 안 닿는 안쪽
SHEET = [(74, 58), (364, 106), (345, 320), (49, 264)]                                                    # 한지 네 모서리 (왼쪽 위부터 시계 방향)
def poly(pts, size, k): m = Image.new('L', size, 0); ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in pts], fill=255); return np.asarray(m) / 255
def warp(img, quad, size):  # 반듯한 그림을 네 모서리에 맞춰 눕힘
    w, h = img.size; A, b = [], []
    for (x, y), (u, v) in zip(quad, [(0, 0), (w, 0), (w, h), (0, h)]): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    return img.transform(size, Image.PERSPECTIVE, np.linalg.solve(np.array(A, float), np.array(b, float)), Image.BICUBIC)
def plate(size):  # 길이를 적는 나무패: 릴 이름패(props/fish-gauge.webp)를 떼어 틀 아래쪽 통나무의 가운데에 비스듬히 (틀이 왼쪽 아래로 기울어 그림 한가운데보다 왼쪽). 가운데·기울기는 scene.js PRINT_TAG 와 같게
    im = Image.open(f'{src}/fish-gauge.webp').convert('RGBA').crop((179, 476, 382, 567)); W, H = im.size; m = Image.new('L', (W * 4, H * 4), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, W * 4 - 1, H * 4 - 1], 84, fill=255)
    al = np.minimum(np.asarray(im)[..., 3], np.asarray(m.resize((W, H), Image.LANCZOS))); im.putalpha(Image.fromarray(al)); cx, cy, w, k, e = 180, 372.4, 272, .187, -.15; h = w * H / W  # k: 가로 통나무 기울기 · e: 세로 통나무가 누운 정도
    return warp(im, [((cx + u * w / 2 + v * h / 2 * e) * 2, (cy + u * w / 2 * k + v * h / 2) * 2) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], size)
def ribbon(path):  # 월척 리본: 전리품 받침대(tools/trophy-pedestal.webp)에 달린 붉은 리본만 오림
    import os
    im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trophy-pedestal.webp')).convert('RGBA').crop((318, 178, 402, 318)); im = im.resize((im.width * 3, im.height * 3), Image.LANCZOS); a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (r > 120) & (r - g > 62) & (g - b < 14); m = nd.binary_opening(m, iterations=2); m = nd.binary_closing(m, iterations=9); lab, n = nd.label(m); m = nd.binary_fill_holes(lab == np.bincount(lab[lab > 0]).argmax()); m = nd.binary_dilation(m, iterations=5); al = np.clip(blur(m.astype(float), 1.6) * 1.6 - .3, 0, 1)
    a[..., 3] = al * 255; o = Image.fromarray(a.clip(0, 255).astype('uint8')); o = o.crop(o.getbbox()); o.resize((round(o.width / 2), round(o.height / 2)), Image.LANCZOS).save(path, quality=90, method=6)
def frame():
    im = Image.open(f'{src}/tactics-easel.webp').convert('RGBA'); K = 2; im = im.resize((840, 1032), Image.LANCZOS); a = np.asarray(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    board = (poly(OUT, im.size, K) > .5) & (r - b < 34) & (r - g < 12) & (a[..., 3] > 200); board = nd.binary_opening(board, iterations=2) | (poly(IN, im.size, K) > .5); lab, n = nd.label(board); board = lab == np.bincount(lab[lab > 0]).argmax(); board = nd.binary_fill_holes(nd.binary_dilation(board, iterations=2)); return a, board, plate(im.size)
def sheet(d, seed):  # 반듯한 한지 (920×660) + 먹 + 붉은 도장
    W, H = 920, 660; rng = np.random.default_rng(seed); base = np.ones((H, W, 3)) * (246, 236, 212); f = noise(rng, H, W, 1.2, 9) * .6 + noise(rng, H, W, 9, 1.2) * .4; base *= (.955 + .07 * f + .03 * noise(rng, H, W, 40, 50))[..., None]
    h, w = d.shape; k = min(W * 1.0 / w, H * .82 / h); q = np.asarray(Image.fromarray((d * 255).astype('uint8')).resize((round(w * k), round(h * k)), Image.LANCZOS)) / 255; x, y = (W - q.shape[1]) // 2, round(H * .46 - q.shape[0] / 2); m = np.zeros((H, W)); m[y:y + q.shape[0], x:x + q.shape[1]] = q
    base = base * (1 - m[..., None]) + np.array((34, 31, 34)) * m[..., None]; s = 74; sx, sy = W - 128, H - 122; seal = np.zeros((H, W)); seal[sy:sy + s, sx:sx + s] = 1
    for a0, b0, a1, b1 in ((.17, .17, .83, .27), (.17, .73, .83, .83), (.17, .17, .27, .83), (.73, .17, .83, .83), (.40, .40, .60, .60)): seal[sy + round(b0 * s):sy + round(b1 * s), sx + round(a0 * s):sx + round(a1 * s)] = 0
    seal = blur(seal, 1.2) * (.80 + .2 * noise(rng, H, W, 2, 2)); base = base * (1 - seal[..., None]) + np.array((196, 46, 34)) * seal[..., None]; return Image.fromarray(base.clip(0, 255).astype('uint8'))
def stand(fr, d, seed):
    a, board, tag = fr; size = (a.shape[1], a.shape[0]); p = np.asarray(warp(sheet(d, seed), [(x * 2, y * 2) for x, y in SHEET], size)).astype(float); bare = p.sum(2) < 30; p[bare] = (226, 212, 184); m = blur(board.astype(float), 1.0)
    logs = blur((~board & (a[..., 3] > 200)).astype(float), 9); up = np.roll(logs, (9, 7), (0, 1)); p *= (1 - .42 * np.clip(up, 0, 1))[..., None]; o = a.copy(); o[..., :3] = a[..., :3] * (1 - m[..., None]) + p * m[..., None]; o = Image.fromarray(o.clip(0, 255).astype('uint8')); o.alpha_composite(tag); return o.resize((300, 369), Image.LANCZOS)
if __name__ == '__main__':
    fr = frame(); ribbon(f'{out}/fish-ribbon.webp')
    for n, k in enumerate(kinds): kind, art = k.split(':'); d = ink(art, 7 + n); save_ink(d, f'{out}/fish-ink-{kind}.webp'); stand(fr, d, 70 + n).save(f'{out}/fish-print-{kind}.webp', quality=86, method=6)
