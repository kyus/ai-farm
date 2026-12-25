// 🎩 일꾼 모자 색 바꾸기 — 블렌더로 렌더한 일꾼 그림(assets/sprites3d)은 모자·목도리·털모자를 모자 색표 6색(HAT_SRC)으로만 칠하고,
// 그 부분만 따로 렌더한 '모자 층'(<이름>.hat.webp, 몸에 가려진 곳은 비어 있음)을 같이 둠.
// 모자 층 픽셀은 모자 색표 색이거나, 두 색 또는 한 색과 테두리 잉크가 섞인 경계 픽셀 → 같은 비율로 새 모자 색에 옮기고,
// 본 그림에는 그 픽셀이 차지한 몫(모자 층 투명도)만큼만 바뀐 색을 더함 → 몸·얼굴 색은 건드리지 않고 경계도 매끈.
// 섞임은 렌더러처럼 선형 빛 공간에서 계산 (sRGB 그대로 섞으면 경계 색이 어긋남)
const LIN = Float32Array.from({ length: 256 }, (_, c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const srgb = (v) => Math.max(0, Math.min(255, Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))));
const hex = (h) => [1, 3, 5].map((k) => LIN[parseInt(h.slice(k, k + 2), 16)]);
export const HAT_INK = '#2a1a12';
const TOL = 0.03; // 선형 공간 거리 — 모자 층에는 몸 색이 없어서 넉넉해도 됨

// src·to: HAT_SRC 와 바꿀 모자 색 6개 (#rrggbb). 돌려주는 함수: 선형 [r, g, b] → 바뀐 선형 [r, g, b] (모자 색이 아니면 null)
export function hatColorMap(src, to, ink = HAT_INK) {
  const S = src.map(hex), T = to.map(hex), K = hex(ink);
  const segs = [];
  for (let a = 0; a < 6; a++) segs.push([S[a], K, T[a], K]);
  for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) segs.push([S[a], S[b], T[a], T[b]]);
  return (p) => {
    let best = TOL, out = null;
    for (const [a, b, ta, tb] of segs) {
      const d0 = b[0] - a[0], d1 = b[1] - a[1], d2 = b[2] - a[2], L = d0 * d0 + d1 * d1 + d2 * d2;
      const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * d0 + (p[1] - a[1]) * d1 + (p[2] - a[2]) * d2) / L));
      const e = Math.hypot(p[0] - a[0] - t * d0, p[1] - a[1] - t * d1, p[2] - a[2] - t * d2);
      if (e < best) { best = e; out = [ta[0] + t * (tb[0] - ta[0]), ta[1] + t * (tb[1] - ta[1]), ta[2] + t * (tb[2] - ta[2])]; }
    }
    return out;
  };
}

// base: 일꾼 그림 · hat: 그 모자 층 (같은 크기) → 모자 색을 바꾼 새 캔버스
export function tintHat(base, hat, src, to) {
  const w = base.naturalWidth || base.width, h = base.naturalHeight || base.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(hat, 0, 0, w, h);
  const H = cx.getImageData(0, 0, w, h).data;
  cx.clearRect(0, 0, w, h);
  cx.drawImage(base, 0, 0);
  const im = cx.getImageData(0, 0, w, h), d = im.data, f = hatColorMap(src, to), memo = new Map();
  for (let i = 0; i < d.length; i += 4) {
    const ah = H[i + 3];
    if (!ah || !d[i + 3]) continue;
    const key = (H[i] << 16) | (H[i + 1] << 8) | H[i + 2];
    let m = memo.get(key);
    if (m === undefined) {
      const p = [LIN[H[i]], LIN[H[i + 1]], LIN[H[i + 2]]], q = f(p);
      m = q ? [q[0] - p[0], q[1] - p[1], q[2] - p[2]] : null; // 모자 색이 바뀌는 만큼 (선형)
      memo.set(key, m);
    }
    if (!m) continue;
    const k = Math.min(1, ah / d[i + 3]); // 본 그림 픽셀 가운데 모자가 차지한 몫
    for (let ch = 0; ch < 3; ch++) d[i + ch] = srgb(LIN[d[i + ch]] + k * m[ch]);
  }
  cx.putImageData(im, 0, 0);
  return c;
}
