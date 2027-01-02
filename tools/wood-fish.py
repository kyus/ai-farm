# 🐟 목어: 물의 주인을 나무로 깎아 매단 꾸미기. 물고기 그림(props/fish-lord-<계절>.webp) → 나뭇결 물고기 props/wood-fish-<계절>-body.webp (줄까지, 흔들리는 부분)
#    + 이불 건조대의 빈 틀(props/quilt-rack-empty.webp)에 매단 모습 props/wood-fish-<계절>.webp (꾸미기 목록·들고 있을 때)
# usage: python3 -I tools/wood-fish.py public/assets/props out_dir
import sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
src, out = sys.argv[1:3]
TINT = {'spring': (214, 96, 104), 'summer': (74, 128, 176), 'autumn': (206, 108, 40), 'winter': (150, 196, 214)}   # 오래된 단청처럼 지느러미에만 바랜 색
WOOD = [(0, (48, 26, 12)), (.28, (104, 62, 30)), (.55, (164, 106, 56)), (.8, (208, 154, 92)), (1, (242, 204, 146))]
def noise(rng, h, w, sy, sx): n = nd.gaussian_filter(rng.standard_normal((h, w)), (sy, sx)); return n / n.std()
def carve(season, seed):
    im = Image.open(f'{src}/fish-lord-{season}.webp').convert('RGBA'); W = 520; im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS); a = np.asarray(im).astype(float); h, w = a.shape[:2]; al = a[..., 3]; rng = np.random.default_rng(seed)
    L = (a[..., :3] @ [.3, .59, .11]) / 255; body = al > 200; lo, hi = np.percentile(L[body], [2, 98]); L = np.clip((L - lo) / (hi - lo), 0, 1); y = np.linspace(1, 0, h)[:, None]
    L = np.clip(.16 + .58 * L + .16 * y + .05 * noise(rng, h, w, 1.1, 26) + .03 * noise(rng, h, w, .8, 7), 0, 1); rim = body & ~nd.binary_erosion(body, iterations=3); L = np.where(rim, L * .45, L)
    c = np.stack([np.interp(L, [s[0] for s in WOOD], [s[1][k] for s in WOOD]) for k in range(3)], -1); core = nd.binary_opening(body, iterations=max(8, h // 9)); paint = nd.gaussian_filter((body & ~nd.binary_dilation(core, iterations=3)).astype(float), 3) * .9 * np.clip(.75 + .22 * noise(rng, h, w, 3, 5), .2, 1)
    paint = np.maximum(paint, .34 * y * core); c = c * (1 - paint[..., None]) + np.array(TINT[season]) * (.35 + .9 * L[..., None]) * paint[..., None]; return Image.fromarray(np.dstack([c, al]).clip(0, 255).astype('uint8'))
POLE, TILT = [(28, 18), (275, 132)], .4   # 건조대 그림(300×335)에서 윗대 양 끝 · 물고기 기울기
def hung(season, seed):  # 건조대와 같은 자리에 그린 줄 두 가닥 + 물고기 (두 배 크기 600×670) — 윗대를 축으로 흔들림
    f = carve(season, seed); W, H = f.size; w = 2 * (236 if H / W < .5 else 212); k = w / W; (x0, y0), (x1, y1) = POLE; cx = 156 * 2; cy = (y0 + (y1 - y0) * (156 - x0) / (x1 - x0)) * 2 + 2 * 46 + H * k / 2; o = Image.new('RGBA', (600, 670))
    fish = f.transform(o.size, Image.AFFINE, (1 / k, 0, -(cx - w / 2) / k, -TILT / k, 1 / k, (TILT * cx - cy + H * k / 2) / k), Image.BICUBIC); al = np.asarray(fish)[..., 3]; d = ImageDraw.Draw(o)
    for u in (-.2, .2):
        x = round(cx + w * u); col = np.nonzero(al[:, x] > 200)[0]; low = int(col[0]) + 12; top = round((y0 + (y1 - y0) * (x / 2 - x0) / (x1 - x0)) * 2) - 2; d.line((x, top, x, low), fill=(58, 34, 16), width=9); d.line((x, top, x, low), fill=(212, 176, 120), width=5)
        for y in range(top, low, 11): d.line((x - 3, y + 4, x + 3, y), fill=(140, 100, 58), width=2)
        d.rounded_rectangle((x - 9, top - 13, x + 9, top + 9), 6, fill=(212, 176, 120), outline=(58, 34, 16), width=3)
    o.alpha_composite(fish); return o
if __name__ == '__main__':
    rack, over = (Image.open(f'{src}/quilt-rack-{n}.webp').convert('RGBA') for n in ('empty', 'over'))
    for n, s in enumerate(TINT): b = hung(s, 5 + n); b.save(f'{out}/wood-fish-{s}-body.webp', quality=86, method=6); r = rack.copy(); r.alpha_composite(b.resize(rack.size, Image.LANCZOS)); r.alpha_composite(over); r.save(f'{out}/wood-fish-{s}.webp', quality=86, method=6)
