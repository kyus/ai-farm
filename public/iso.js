// 아이소메트릭 도트 렌더러: 픽셀 단위 래스터라이저로 면·질감·명암을 직접 찍는다.
export const TW = 32;
export const TH = 16;

// ---------------- 색/노이즈 ----------------
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const shade = (c, k) => [cl(c[0] * k), cl(c[1] * k), cl(c[2] * k)];
export const mix = (a, b, t) => [cl(a[0] + (b[0] - a[0]) * t), cl(a[1] + (b[1] - a[1]) * t), cl(a[2] + (b[2] - a[2]) * t)];
export const pal = (...hs) => hs.map(hex);

export function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s = 0) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 9) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 17) * 0.15;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
// 0..1 값을 팔레트 단계로 (디더링 포함)
export function quant(p, t, x, y) {
  const n = p.length;
  let i = Math.floor(t * n + BAYER[(y & 3) * 4 + (x & 3)] - 0.5);
  return p[i < 0 ? 0 : i >= n ? n - 1 : i];
}

// ---------------- 래스터 ----------------
export class Raster {
  constructor(w, h) {
    this.w = Math.ceil(w);
    this.h = Math.ceil(h);
    this.c = document.createElement('canvas');
    this.c.width = this.w;
    this.c.height = this.h;
    this.ctx = this.c.getContext('2d');
    this.img = this.ctx.createImageData(this.w, this.h);
    this.d = this.img.data;
  }
  set(x, y, c, a = 255) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4;
    this.d[k] = c[0]; this.d[k + 1] = c[1]; this.d[k + 2] = c[2]; this.d[k + 3] = a;
  }
  alpha(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[(y * this.w + x) * 4 + 3];
  }
  // 평행사변형 면: o + u*eu + v*ev (u,v ∈ [0,1)). shader(u,v,x,y) → rgb | null
  face(o, eu, ev, shader, tri = false) {
    const xs = [o.x, o.x + eu.x, o.x + ev.x, o.x + eu.x + ev.x];
    const ys = [o.y, o.y + eu.y, o.y + ev.y, o.y + eu.y + ev.y];
    const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs));
    const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    const det = eu.x * ev.y - eu.y * ev.x;
    if (!det) return;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const dx = x + 0.5 - o.x, dy = y + 0.5 - o.y;
        const u = (dx * ev.y - dy * ev.x) / det;
        const v = (eu.x * dy - eu.y * dx) / det;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
        if (tri && u + v >= 1) continue;
        const c = shader(u, v, x, y);
        if (c) this.set(x, y, c);
      }
    }
  }
  outline(c) {
    const pts = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.alpha(x, y)) continue;
      if (!this.alpha(x - 1, y) || !this.alpha(x + 1, y) || !this.alpha(x, y - 1) || !this.alpha(x, y + 1)) pts.push([x, y]);
    }
    for (const [x, y] of pts) this.set(x, y, c);
  }
  done() {
    this.ctx.putImageData(this.img, 0, 0);
    return this.c;
  }
}

const sub = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });
const scaleV = (v, k) => ({ x: v.x * k, y: v.y * k });

// 상자 (위/왼쪽/오른쪽 면). P(i,j,z) → 로컬 픽셀 좌표
function box(R, P, i, j, w, d, z0, z1, sh) {
  const L0 = P(i, j + d, z0), Rt0 = P(i + w, j, z0), T0 = P(i, j, z1);
  R.face(L0, sub(L0, P(i + w, j + d, z0)), { x: 0, y: -(z1 - z0) }, (u, v, x, y) => sh('left', u, v, x, y));
  R.face(Rt0, sub(Rt0, P(i + w, j + d, z0)), { x: 0, y: -(z1 - z0) }, (u, v, x, y) => sh('right', u, v, x, y));
  R.face(T0, sub(T0, P(i + w, j, z1)), sub(T0, P(i, j + d, z1)), (u, v, x, y) => sh('top', u, v, x, y));
}

// ---------------- 셰이더 ----------------
const TIMBER = hex('#4a2c18');
const STONE = hex('#8d8a84');

function roofShader(base, lenU, lenV, k) {
  return (u, v) => {
    const U = u * lenU, V = v * lenV;
    if (v < 1.2 / lenV) return shade(base, 0.38 * k);
    if (U < 1 || U > lenU - 1) return shade(base, 0.45 * k);
    if (v > 1 - 2.2 / lenV) return shade(base, 0.55 * k);
    const row = Math.floor(V / 3);
    const off = row % 2 ? 3 : 0;
    const col = Math.floor((U + off) / 6);
    let kk = k * (0.82 + hash(row, col, 3) * 0.22) * (0.88 + v * 0.22);
    if (V % 3 < 1) kk *= 0.68;
    else if ((U + off) % 6 < 1) kk *= 0.8;
    else if (V % 3 >= 2) kk *= 1.08;
    return shade(base, kk);
  };
}

function stoneWall(U, V, k) {
  const row = Math.floor(V / 3);
  const off = row % 2 ? 4 : 0;
  const col = Math.floor((U + off) / 7);
  if (V % 3 < 0.9 || (U + off) % 7 < 1) return shade(STONE, 0.58 * k);
  let kk = k * (0.82 + hash(row, col, 5) * 0.3);
  if ((U + off) % 7 < 2.2 && V % 3 > 2) kk *= 1.12;
  return shade(STONE, kk);
}

function wallShader({ len, H, base, k, stone = false, windows = [], door = null, bigDoor = false, night, glows, at }) {
  const wy0 = Math.round(H * 0.45) + 2;
  const wy1 = H - 4;
  return (u, v, x, y) => {
    const U = u * len, V = v * H;
    if (U < 1.5 || U > len - 1.5) return shade(TIMBER, k * 0.85);
    if (V > H - 2) return shade(TIMBER, k * 0.9);
    // 문
    if (door != null) {
      const dc = door * len, half = bigDoor ? 9 : 5, dh = bigDoor ? 22 : 17;
      if (Math.abs(U - dc) < half && V < dh) {
        if (Math.abs(U - dc) > half - 1.2 || V > dh - 1.2) return shade(TIMBER, k * 0.7);
        const lx = U - dc + half;
        if (bigDoor && (Math.abs(lx - (V / dh) * half * 2) < 1 || Math.abs(lx - (1 - V / dh) * half * 2) < 1)) return shade(hex('#5e3a1e'), k);
        if (bigDoor && Math.abs(U - dc) < 0.6) return shade(TIMBER, k * 0.7);
        if (!bigDoor && Math.abs(U - dc - 2.5) < 0.8 && Math.abs(V - 8) < 0.8) return hex('#f2c94c');
        return shade(hex('#8a5730'), k * (lx % 3 < 0.9 ? 0.75 : 1));
      }
    }
    if (V < 5) return stoneWall(U, V, k);
    // 창문
    for (const wc of windows) {
      const c = wc * len, dx = Math.abs(U - c);
      if (V >= wy0 - 1 && V < wy1 + 1) {
        if (dx < 3.5) {
          if (glows && at) { const key = `${wc}`; if (!glows.has(key)) glows.set(key, at(wc, (wy0 + wy1) / 2)); }
          if (dx < 0.6 || Math.abs(V - (wy0 + wy1) / 2) < 0.6) return shade(hex('#efe6d2'), k);
          if (night) return hash(x, y, 1) < 0.15 ? hex('#ffe9a8') : hex('#ffc95a');
          return V > wy1 - 3 && U < c ? hex('#a9cdf0') : shade(hex('#2f4c78'), k);
        }
        if (dx < 4.6) return shade(hex('#efe6d2'), k);
        if (dx < 7 && !stone) return shade(hex('#3f7a46'), k * ((V | 0) % 2 ? 0.8 : 1));
      }
    }
    if (stone) return stoneWall(U, V, k);
    // 반목조 골조
    const mid = Math.round(H * 0.45);
    if ((V >= 5 && V < 6.5) || Math.abs(V - mid) < 0.8) return shade(TIMBER, k);
    const lx = U % 16;
    if (lx < 1.5) return shade(TIMBER, k);
    if (V < mid) {
      const t = (V - 6.5) / (mid - 6.5);
      const nearOpen = windows.some((w) => Math.abs(U - w * len) < 10) || (door != null && Math.abs(U - door * len) < 10);
      if (!nearOpen && Math.abs(lx - 1.5 - t * 13) < 1.1) return shade(TIMBER, k);
    }
    return shade(base, k * (0.93 + hash(x, y, 9) * 0.08));
  };
}

// ---------------- 건물 ----------------
// 마름모 격자에서 w(i 방향) × d(j 방향) 크기. 결과 캔버스의 (ax, ay) 가 월드 (0,0) 모서리.
export function building(o) {
  const { w, d, wallH, roofH } = o;
  const pad = 10, chim = o.chimney ? 18 : 0;
  const top = wallH + roofH + pad + chim;
  const R = new Raster((w + d) * 16 + pad * 2, (w + d) * 8 + top + pad);
  const P = (i, j, z = 0) => ({ x: (i - j) * 16 + d * 16 + pad, y: (i + j) * 8 + top - z });
  const wallC = hex(o.wall), roofC = hex(o.roof);
  const glows = new Map();
  const ov = 0.14;

  // 뒤쪽 지붕
  {
    const A = P(0, 0, wallH);
    let eu = sub(A, P(w, 0, wallH)), ev = sub(A, P(0, d / 2, wallH + roofH));
    const or = { x: A.x - ev.x * ov - eu.x * 0.04, y: A.y - ev.y * ov - eu.y * 0.04 };
    eu = scaleV(eu, 1.08); ev = scaleV(ev, 1 + ov);
    R.face(or, eu, ev, roofShader(roofC, Math.hypot(eu.x, eu.y), Math.hypot(ev.x, ev.y), 0.6));
  }
  // 굴뚝
  let smoke = null;
  if (o.chimney) {
    const ci = w * 0.72, cj = d * 0.22, z0 = wallH + roofH * 0.3, z1 = wallH + roofH + 10;
    box(R, P, ci, cj, 0.45, 0.45, z0, z1, (side, u, v, x, y) => {
      const k = side === 'left' ? 0.95 : side === 'right' ? 0.7 : 0.5;
      if (side === 'top') return hex('#2a1a12');
      const row = Math.floor(y / 2), off = row % 2 ? 2 : 0;
      return shade(hex('#9a4a36'), k * ((x + off) % 4 < 1 || y % 2 < 1 ? 0.7 : 1));
    });
    smoke = P(ci + 0.22, cj + 0.22, z1 + 2);
  }
  const ctxAt = (origin, eu) => (uu, vv) => ({ x: origin.x + eu.x * uu, y: origin.y + eu.y * uu - vv });
  // 왼쪽 벽 (j = d, 앞면)
  {
    const D = P(0, d), eu = sub(D, P(w, d));
    R.face(D, eu, { x: 0, y: -wallH }, wallShader({ len: w * 16, H: wallH, base: wallC, k: 1, stone: o.stone, windows: o.leftWindows || [], door: o.door, bigDoor: o.bigDoor, night: o.night, glows, at: ctxAt(D, eu) }));
  }
  // 오른쪽 벽 (i = w)
  {
    const B = P(w, 0), eu = sub(B, P(w, d));
    R.face(B, eu, { x: 0, y: -wallH }, wallShader({ len: d * 16, H: wallH, base: wallC, k: 0.72, stone: o.stone, windows: o.rightWindows || [], night: o.night, glows, at: ctxAt(B, eu) }));
    // 박공 삼각형
    const G = P(w, 0, wallH);
    R.face(G, sub(G, P(w, d, wallH)), sub(G, P(w, d / 2, wallH + roofH)), (u, v, x, y) => {
      if (o.stone) return stoneWall(x, y, 0.7);
      const cx = P(w, d / 2, wallH).x;
      if (Math.abs(x + 0.5 - cx) < 1) return shade(TIMBER, 0.72);
      if (u + v > 0.92) return shade(TIMBER, 0.6);
      return shade(wallC, 0.72 * (0.93 + hash(x, y, 9) * 0.08));
    }, true);
  }
  // 앞쪽 지붕
  {
    const D = P(0, d, wallH);
    let eu = sub(D, P(w, d, wallH)), ev = sub(D, P(0, d / 2, wallH + roofH));
    const or = { x: D.x - ev.x * ov - eu.x * 0.04, y: D.y - ev.y * ov - eu.y * 0.04 };
    eu = scaleV(eu, 1.08); ev = scaleV(ev, 1 + ov);
    R.face(or, eu, ev, roofShader(roofC, Math.hypot(eu.x, eu.y), Math.hypot(ev.x, ev.y), 1));
  }
  const a = P(0, 0);
  return {
    canvas: R.done(),
    ax: a.x, ay: a.y,
    glows: [...glows.values()].map((g) => ({ x: g.x - a.x, y: g.y - a.y })),
    smoke: smoke && { x: smoke.x - a.x, y: smoke.y - a.y },
  };
}

// ---------------- 나무 ----------------
export const TREE_PALS = {
  green: pal('#16301a', '#244a22', '#336628', '#4a8a30', '#6aac3c', '#93cc52', '#bfe476'),
  deep: pal('#122617', '#1c3d22', '#285530', '#36703a', '#4c8c44', '#6aa856', '#8cc46a'),
  orange: pal('#3a1a0c', '#7a3210', '#a84d16', '#d0701e', '#ec962e', '#f8bd4a', '#ffe08a'),
  yellow: pal('#2a2a0e', '#4e5618', '#76801e', '#a0a62a', '#c6c83a', '#e4e05a', '#fbf598'),
};
const TRUNK = pal('#2c1a0e', '#4a2e18', '#6e4526', '#8d5d34');

function trunk(R, cx, y0, y1, wd) {
  for (let y = y0; y < y1; y++) {
    const flare = y > y1 - 3 ? 1 : 0;
    for (let x = -wd - flare; x <= wd + flare; x++) {
      const t = (x + wd) / (2 * wd);
      R.set(cx + x, y, quant(TRUNK, 0.9 - t * 0.8, cx + x, y));
    }
  }
}

export function treeRound(seed, r, p = TREE_PALS.green) {
  const rand = rng(seed);
  const W = Math.ceil(r * 2.3 + 6), trunkH = Math.round(r * 0.7) + 3;
  const H = Math.ceil(r * 2 + trunkH + 4);
  const R = new Raster(W, H);
  const cx = W / 2, cy = r + 3;
  trunk(R, Math.floor(cx), Math.floor(cy + r * 0.55), H - 1, 2);
  const blobs = [{ x: cx, y: cy + r * 0.05, r: r * 0.82, z: 0 }];
  for (let k = 0; k < 7; k++) {
    const a = rand() * Math.PI * 2;
    const dist = r * (0.35 + rand() * 0.25);
    blobs.push({ x: cx + Math.cos(a) * dist * 1.2, y: cy + Math.sin(a) * dist * 0.85 - r * 0.08, r: r * (0.42 + rand() * 0.18), z: rand() * 3 + (Math.sin(a) > 0 ? 2 : 0) });
  }
  const best = new Int8Array(W * H).fill(-1);
  const hb = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let bi = -1, bh = -1e9;
    blobs.forEach((b, i) => {
      const d2 = ((x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2) / (b.r * b.r);
      if (d2 >= 1) return;
      const h = b.z + b.r * Math.sqrt(1 - d2) + b.y * 0.25;
      if (h > bh) { bh = h; bi = i; }
    });
    best[y * W + x] = bi; hb[y * W + x] = bh;
  }
  const lp = p.slice(1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bi = best[y * W + x];
    if (bi < 0) continue;
    const b = blobs[bi];
    const nx = (x + 0.5 - b.x) / b.r, ny = (y + 0.5 - b.y) / b.r;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    let I = (-0.55 * nx - 0.62 * ny + 0.56 * nz) * 0.5 + 0.5;
    I -= ((y - cy) / r) * 0.1;
    I += (vnoise(x * 0.7, y * 0.7, seed) - 0.5) * 0.28;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (nb.some(([dx, dy]) => best[(y + dy) * W + x + dx] === -1 || x + dx < 0 || x + dx >= W)) { R.set(x, y, p[0]); continue; }
    if (nb.some(([dx, dy]) => { const o = best[(y + dy) * W + x + dx]; return o !== bi && hb[(y + dy) * W + x + dx] > hb[y * W + x] + 1.5; })) I -= 0.3;
    R.set(x, y, quant(lp, I, x, y));
  }
  return { canvas: R.done(), bx: Math.floor(cx), by: H - 1, r };
}

export function treePine(seed, h, p = TREE_PALS.deep) {
  const W = Math.ceil(h * 0.62 + 6), H = h + 8;
  const R = new Raster(W, H);
  const cx = W / 2;
  trunk(R, Math.floor(cx), h - 6, H - 1, 1);
  const tiers = 4;
  const lp = p.slice(1);
  for (let t = 0; t < tiers; t++) {
    const ay = 1 + t * h * 0.19, by = ay + h * 0.36;
    const hw = ((t + 1.6) / (tiers + 0.6)) * (W / 2 - 2);
    for (let y = Math.floor(ay); y < by; y++) {
      const k = (y + 0.5 - ay) / (by - ay);
      const span = hw * k + 0.5;
      for (let x = Math.floor(cx - span); x < cx + span; x++) {
        const sx = (x + 0.5 - cx) / span;
        let I = 0.62 - sx * 0.38 - k * 0.12 + (hash(x, y, seed) - 0.5) * 0.2;
        if (by - y < 1.6) I -= 0.35;
        if (Math.abs(sx) > 0.85 && hash(x, y, seed + 1) < 0.5) I -= 0.2;
        R.set(x, y, quant(lp, I, x, y));
      }
    }
  }
  R.outline(p[0]);
  return { canvas: R.done(), bx: Math.floor(cx), by: H - 1, r: W / 2 - 2 };
}

// ---------------- 소품 ----------------
function cylinder(R, cx, by, r, h, sh) {
  const ry = r / 2;
  for (let x = -r; x < r; x++) {
    const s = Math.sqrt(Math.max(0, 1 - ((x + 0.5) / r) ** 2));
    const yb = by + ry * s, yt = by - h + ry * s;
    for (let y = Math.floor(yt); y < yb; y++) R.set(cx + x, y, sh((x + r) / (2 * r), (yb - y) / h, cx + x, y));
  }
}
function ellipseFill(R, cx, cy, rx, ry, f) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    if (d < 1) { const c = f(d, x, y); if (c) R.set(x, y, c); }
  }
}

export function well() {
  const R = new Raster(44, 52);
  const cx = 22, by = 40, r = 11;
  // 기둥 (뒤)
  for (let y = 10; y < by - 4; y++) { R.set(cx - r + 2, y, TRUNK[2]); R.set(cx - r + 3, y, TRUNK[1]); R.set(cx + r - 3, y, TRUNK[2]); R.set(cx + r - 2, y, TRUNK[1]); }
  cylinder(R, cx, by, r, 9, (t, v, x, y) => {
    const row = Math.floor((by + 6 - y) / 3), col = Math.floor(t * 9 + (row % 2) * 0.5);
    if ((by + 6 - y) % 3 < 0.9) return shade(STONE, 0.55);
    return shade(STONE, (1.1 - t * 0.5) * (0.85 + hash(row, col, 4) * 0.25));
  });
  ellipseFill(R, cx, by - 9, r, r / 2, (d) => (d > 0.55 ? shade(STONE, d > 0.85 ? 0.75 : 1.15) : hex(d < 0.25 ? '#1b2c44' : '#243a58')));
  // 기둥 (앞)
  for (let y = 10; y < by - 6; y++) { R.set(cx - 1, y + 2, TRUNK[3]); }
  // 도르래 가로대 + 두레박
  for (let x = cx - r + 2; x < cx + r - 1; x++) { R.set(x, 12, TRUNK[3]); R.set(x, 13, TRUNK[1]); }
  for (let y = 14; y < 22; y++) R.set(cx + 3, y, hex('#d8c8a0'));
  for (let y = 22; y < 26; y++) for (let x = cx + 1; x < cx + 6; x++) R.set(x, y, shade(hex('#8d5d34'), y === 22 ? 1.2 : x < cx + 3 ? 1 : 0.75));
  // 지붕
  const P = (i, j, z) => ({ x: cx + (i - j) * 12, y: 14 + (i + j) * 6 - z });
  const A = P(-0.9, -0.9, 0), B = P(0.9, -0.9, 0), Rr = P(-0.9, 0, 8), D = P(-0.9, 0.9, 0);
  R.face(A, sub(A, B), sub(A, Rr), roofShader(hex('#c4513a'), 22, 10, 0.6));
  R.face(D, sub(D, P(0.9, 0.9, 0)), sub(D, Rr), roofShader(hex('#c4513a'), 22, 10, 1));
  return { canvas: R.done(), bx: cx, by: by + 5 };
}

export function stall() {
  const R = new Raster(76, 64);
  const P = (i, j, z = 0) => ({ x: 26 + (i - j) * 16, y: 34 + (i + j) * 8 - z });
  const wood = hex('#9a6a3c');
  const post = (i, j) => { const b = P(i, j, 0); for (let y = b.y - 30; y < b.y; y++) { R.set(b.x, y, TRUNK[3]); R.set(b.x + 1, y, TRUNK[1]); } };
  post(0, 0); post(2, 0);
  box(R, P, 0, 0.1, 2, 0.8, 0, 11, (side, u, v, x, y) => {
    const k = side === 'left' ? 1 : side === 'right' ? 0.72 : 1.15;
    if (side !== 'top' && v > 0.85) return shade(wood, k * 0.7);
    return shade(wood, k * ((side === 'top' ? y : x) % 4 < 1 ? 0.78 : 1));
  });
  // 진열 작물
  const goods = ['#e0412f', '#f08a24', '#f7d64a', '#86c94c', '#e0412f', '#f08a24'];
  goods.forEach((g, n) => {
    const p = P(0.25 + (n % 3) * 0.6, 0.3 + Math.floor(n / 3) * 0.35, 12);
    ellipseFill(R, p.x, p.y, 4, 2.5, (d, x, y) => shade(hex(g), d > 0.6 ? 0.7 : y < p.y ? 1.2 : 1));
  });
  post(0, 1); post(2, 1);
  // 줄무늬 차양
  const A = P(0, -0.1, 33), eu = sub(A, P(2.1, -0.1, 33)), ev = sub(A, P(0, 1.35, 24));
  R.face({ x: A.x - 2, y: A.y }, eu, ev, (u, v) => {
    const stripe = Math.floor(u * 8) % 2;
    const c = stripe ? hex('#f3ede0') : hex('#d6453a');
    return shade(c, v > 0.88 ? 0.75 : 0.85 + v * 0.25);
  });
  // 차양 끝 물결
  for (let n = 0; n < 8; n++) {
    const p = { x: A.x - 2 + ev.x + eu.x * ((n + 0.5) / 8), y: A.y + ev.y + eu.y * ((n + 0.5) / 8) };
    ellipseFill(R, p.x, p.y + 1, 3, 2, () => (n % 2 ? hex('#cfc7b4') : hex('#a8332a')));
  }
  return { canvas: R.done(), bx: P(0, 0).x, by: P(0, 0).y };
}

export function campfireBase() {
  const R = new Raster(24, 14);
  for (let a = 0; a < 10; a++) {
    const t = (a / 10) * Math.PI * 2;
    const x = 12 + Math.cos(t) * 9, y = 7 + Math.sin(t) * 4.5;
    ellipseFill(R, x, y, 2, 1.5, (d) => shade(STONE, d > 0.5 ? 0.65 : 1.05));
  }
  for (let k = -5; k <= 5; k++) { R.set(12 + k, 7 + (k >> 1), TRUNK[2]); R.set(12 + k, 8 + (k >> 1), TRUNK[1]); R.set(12 - k, 7 + (k >> 1), TRUNK[3]); }
  return { canvas: R.done(), bx: 12, by: 11 };
}

export function crate() {
  const R = new Raster(22, 22);
  const P = (i, j, z = 0) => ({ x: 11 + (i - j) * 16, y: 6 + (i + j) * 8 - z });
  box(R, P, 0, 0, 0.6, 0.6, 0, 10, (side, u, v, x, y) => {
    const k = side === 'left' ? 1 : side === 'right' ? 0.72 : 1.18;
    if (u < 0.12 || u > 0.88 || v < 0.12 || v > 0.88) return shade(hex('#7a4f2a'), k * 0.8);
    return shade(hex('#b07c46'), k * (y % 3 < 1 ? 0.85 : 1));
  });
  return { canvas: R.done(), bx: 11, by: P(0.6, 0.6).y };
}

export function barrel() {
  const R = new Raster(16, 20);
  cylinder(R, 8, 15, 6, 12, (t, v) => {
    const k = 1.15 - t * 0.55;
    if (Math.abs(v - 0.2) < 0.08 || Math.abs(v - 0.8) < 0.08) return shade(hex('#5d5f66'), k);
    return shade(hex('#9a6234'), k * (Math.floor(t * 6) % 2 ? 0.9 : 1));
  });
  ellipseFill(R, 8, 3, 6, 3, (d) => shade(hex('#8a5730'), d > 0.6 ? 0.7 : 1.1));
  return { canvas: R.done(), bx: 8, by: 18 };
}

// 밭 흙 (낮은 상자 + 고랑)
export function soil(wet) {
  const R = new Raster(32, 19);
  const P = (i, j, z = 0) => ({ x: 16 + (i - j) * 16, y: 1 + (i + j) * 8 - z + 2 });
  const base = hex(wet ? '#5a3a22' : '#8a5a34');
  box(R, P, 0.06, 0.06, 0.88, 0.88, 0, 2, (side, u, v, x, y) => {
    if (side !== 'top') return shade(base, side === 'left' ? 0.6 : 0.45);
    if (u < 0.05 || v < 0.05) return shade(base, 0.7);
    const t = (u * 4) % 1;
    const k = t < 0.22 ? 0.66 : t < 0.5 ? 0.9 : t < 0.85 ? 1.12 : 0.95;
    return shade(base, k * (0.94 + hash(x, y, wet ? 2 : 1) * 0.1));
  });
  return R.done();
}

// ---------------- 지면 ----------------
const GRASS = pal('#2f5a22', '#3d7228', '#4c8a2e', '#5fa034', '#74b63c', '#8cc948', '#a6d95c');
const DIRT = pal('#7a5432', '#93693f', '#a87d4c', '#bb915c', '#cca66e');
const COBBLE = pal('#5a5d66', '#72757d', '#8a8c92', '#a3a3a6', '#bcbab4');
const WATER = pal('#1d4a7a', '#24609a', '#2f78b4', '#4a94c8', '#6fb2da');
const FLOWERS = pal('#fffbe8', '#ffd84a', '#ff8fb0', '#b9a2ff');

export function ground(W, H, iso, terr) {
  const R = new Raster(W, H);
  const NB = [[0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const { i, j } = iso.inv(x + 0.5, y + 0.5);
    const t = terr(i, j);
    let c;
    if (t.type === 'grass' || t.type === 'forest') {
      let n = fbm(i * 0.22, j * 0.22, 1) * 0.85 + (hash(x, y, 2) - 0.5) * 0.06;
      if (t.type === 'forest') n -= 0.28;
      const edge = NB.some(([di, dj]) => { const o = terr(i + di, j + dj).type; return o === 'path' || o === 'cobble'; });
      if (edge) n -= 0.3;
      const fl = hash(Math.floor(i * 7), Math.floor(j * 7), 3);
      if (!edge && t.type === 'grass' && fl < 0.004 && hash(x, y, 4) < 0.5) c = FLOWERS[Math.floor(fl * 1000) % 4];
      else if (!edge && hash(Math.floor(i * 9), Math.floor(j * 9), 5) < 0.02 && hash(x, y, 6) < 0.35) c = GRASS[5];
      else c = quant(GRASS, n, x, y);
    } else if (t.type === 'path') {
      let n = fbm(i * 0.9, j * 0.9, 7) * 0.8 + 0.15;
      const edge = NB.some(([di, dj]) => { const o = terr(i + di, j + dj).type; return o === 'grass' || o === 'forest'; });
      if (edge) n -= 0.25;
      c = hash(x, y, 8) < 0.03 ? DIRT[4] : quant(DIRT, n, x, y);
    } else if (t.type === 'cobble') {
      const row = Math.floor(j * 3);
      const cu = i * 3 + (row % 2) * 0.5, cv = j * 3;
      const fu = cu - Math.floor(cu), fv = cv - Math.floor(cv);
      if (fu < 0.13 || fv < 0.13) c = hex('#43454c');
      else {
        let n = 0.25 + hash(Math.floor(cu), Math.floor(cv), 11) * 0.45;
        if (fu < 0.3 && fv < 0.3) n += 0.25;
        if (fu > 0.85 || fv > 0.85) n -= 0.2;
        c = quant(COBBLE, n, x, y);
      }
    } else if (t.type === 'water') {
      if (t.d > 0.86) c = quant(pal('#7d6a44', '#a08a5a', '#c4ad78'), (1 - t.d) * 5 + 0.2, x, y);
      else c = quant(WATER, 0.15 + t.d * 0.75 + (fbm(i * 1.5, j * 1.5, 13) - 0.5) * 0.25, x, y);
    }
    R.set(x, y, c);
  }
  return R.done();
}
