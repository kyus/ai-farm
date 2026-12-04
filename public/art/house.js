// 고해상도 일러스트풍 농가. 3D 면(월드 좌표)을 아이소메트릭으로 래스터화하고,
// 깊이 버퍼로 가림을 처리한 뒤 접합부 그림자(AO)와 부드러운 윤곽선을 후처리로 입힌다.
// 논리 1px = A 화소. buildHouse({ night }) → { canvas, scale: A, ax, ay, glows, smoke }

const A = 5;                 // 논리 1px 당 화소
const HW = 16 * A, HH = 8 * A;
const TILE_LEN = 17.9 * A;   // 타일 한 변의 화면상 길이(질감 스케일용)

// ---------------- 유틸 ----------------
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...hs) => hs.map(hex);
function at(p, t) {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const f = t * (p.length - 1), i = Math.min(p.length - 2, Math.floor(f)), k = f - i;
  const a = p[i], b = p[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (a, b, t) => { t = clamp01((t - a) / (b - a)); return t * t * (3 - 2 * t); };
function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.5 + vnoise(x * 2.03, y * 2.03, s + 5) * 0.28 + vnoise(x * 4.1, y * 4.1, s + 11) * 0.14 + vnoise(x * 8.3, y * 8.3, s + 17) * 0.08;

// 보로노이: 자연석 쌓기용. 반환 {id, edge(px), dx, dy}
function voronoi(x, y, sx, sy, seed) {
  const gx = x / sx, gy = y / sy;
  const cx = Math.floor(gx), cy = Math.floor(gy);
  let d1 = 1e9, d2 = 1e9, id = 0, bx = 0, by = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const px = cx + i + 0.15 + hash(cx + i, cy + j, seed) * 0.7;
    const py = cy + j + 0.15 + hash(cx + i, cy + j, seed + 1) * 0.7;
    const dx = (gx - px) * sx, dy = (gy - py) * sy;
    const d = Math.hypot(dx, dy);
    if (d < d1) { d2 = d1; d1 = d; id = (cx + i) * 7919 + (cy + j); bx = dx; by = dy; }
    else if (d < d2) d2 = d;
  }
  return { id, edge: d2 - d1, dx: bx, dy: by };
}

// ---------------- 팔레트 (어두움 → 밝음) ----------------
const CLAY = ramp('#43150e', '#6e2214', '#9a341d', '#be4c2a', '#d9683a', '#ec8c55', '#f6b37f', '#fcd6ad');
const SLATE = ramp('#1b212b', '#2b3442', '#3e4a5e', '#536379', '#6c7f98', '#8fa1b8', '#b8c6d6');
const PLASTER = ramp('#5e5446', '#8c7f69', '#b6a88d', '#d5c9ae', '#eae1cb', '#f7f2e4', '#fffcf4');
const TIMBER = ramp('#1a1009', '#2f1d0e', '#4a2e16', '#64401f', '#80552a', '#9c6c38', '#b88a50');
const STONE = ramp('#34322f', '#4f4b46', '#6c665e', '#8a8378', '#a69e91', '#c2baab', '#ddd6c8');
const PLANK = ramp('#2e1d10', '#4a301a', '#6a4626', '#8a5e33', '#a87843', '#c49357', '#dcb072');
const GLASS = ramp('#0b1626', '#16294a', '#244271', '#3a649a', '#5f8fc2', '#9cc2e4', '#dcefff');
const GLASS_N = ramp('#5a3410', '#9a5e1c', '#d08a2c', '#f2b44a', '#ffd877', '#fff3c2');
const SHUTTER = ramp('#10241a', '#1b3a28', '#2a5438', '#3b704a', '#528e5f', '#73ad7d');
const MOSS = ramp('#26331a', '#3c4f24', '#566c30', '#728a3e');
const LEAF = ramp('#163019', '#22481f', '#336528', '#4a8433', '#68a344', '#8cc25a');
const FLOWERS = ['#e8435a', '#ffcf3f', '#f7f2e8', '#b46ae0', '#ff8a3d', '#ff6fa8'].map(hex);
const IRON = ramp('#141414', '#2a2a2c', '#46464a', '#6a6a70');

// ---------------- 래스터 + 깊이 버퍼 ----------------
class Scene3 {
  constructor(w, h, ox, oy) {
    this.w = w; this.h = h; this.ox = ox; this.oy = oy;
    this.col = new Float32Array(w * h * 3);
    this.dep = new Float32Array(w * h).fill(-1e9);
    this.fid = new Int32Array(w * h).fill(-1);
    this.emis = new Uint8Array(w * h);
    this.faces = 0;
  }
  proj(p) { return { x: this.ox + (p[0] - p[1]) * HW, y: this.oy + (p[0] + p[1]) * HH - p[2] * A }; }
  // O + u*Eu + v*Ev (월드: [i, j, z(논리 px)]). shader(u, v, P, x, y) → rgb | null | {c, e}
  quad(O, Eu, Ev, shader, tri = false) {
    const id = this.faces++;
    const o = this.proj(O);
    const su = { x: (Eu[0] - Eu[1]) * HW, y: (Eu[0] + Eu[1]) * HH - Eu[2] * A };
    const sv = { x: (Ev[0] - Ev[1]) * HW, y: (Ev[0] + Ev[1]) * HH - Ev[2] * A };
    const det = su.x * sv.y - su.y * sv.x;
    if (Math.abs(det) < 1e-6) return;
    const xs = [o.x, o.x + su.x, o.x + sv.x, o.x + su.x + sv.x], ys = [o.y, o.y + su.y, o.y + sv.y, o.y + su.y + sv.y];
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(this.w, Math.ceil(Math.max(...xs)));
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(this.h, Math.ceil(Math.max(...ys)));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const dx = x + 0.5 - o.x, dy = y + 0.5 - o.y;
      const u = (dx * sv.y - dy * sv.x) / det, v = (su.x * dy - su.y * dx) / det;
      if (u < 0 || u >= 1 || v < 0 || v >= 1 || (tri && u + v >= 1)) continue;
      const P = [O[0] + u * Eu[0] + v * Ev[0], O[1] + u * Eu[1] + v * Ev[1], O[2] + u * Eu[2] + v * Ev[2]];
      const d = P[0] + P[1] + P[2] / 8;
      const k = y * this.w + x;
      if (d <= this.dep[k]) continue;
      let c = shader(u, v, P, x, y);
      if (!c) continue;
      let e = 0;
      if (c.c) { e = c.e; c = c.c; }
      this.dep[k] = d; this.fid[k] = id; this.emis[k] = e ? 1 : 0;
      this.col[k * 3] = c[0]; this.col[k * 3 + 1] = c[1]; this.col[k * 3 + 2] = c[2];
    }
  }
  // 보이는 세 면(+j 앞, +i 오른쪽, 위)만 그리는 상자
  box(i0, j0, z0, wi, dj, h, sh) {
    if (sh.front) this.quad([i0, j0 + dj, z0], [wi, 0, 0], [0, 0, h], (u, v, P, x, y) => sh.front(u, v, P, x, y));
    if (sh.side) this.quad([i0 + wi, j0 + dj, z0], [0, -dj, 0], [0, 0, h], (u, v, P, x, y) => sh.side(u, v, P, x, y));
    if (sh.top) this.quad([i0, j0, z0 + h], [wi, 0, 0], [0, dj, 0], (u, v, P, x, y) => sh.top(u, v, P, x, y));
  }
  // 후처리: 접합부 그림자 + 윤곽선 → 캔버스
  finish() {
    const { w, h, col, dep, fid, emis } = this;
    const out = new Uint8ClampedArray(w * h * 4);
    const R = 7, samples = [];
    for (let n = 0; n < 16; n++) { const a = (n / 16) * Math.PI * 2, r = R * (0.4 + (n % 4) * 0.2); samples.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.8)]); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (fid[k] < 0) continue;
      let c = [col[k * 3], col[k * 3 + 1], col[k * 3 + 2]];
      if (!emis[k]) {
        // AO: 더 앞(가까이)에 있는 이웃이 많으면 어둡게 → 처마 밑, 안쪽 모서리, 돌출부 아래
        let occ = 0;
        for (const [sx, sy] of samples) {
          const xx = x + sx, yy = y + sy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const kk = yy * w + xx;
          if (fid[kk] >= 0 && dep[kk] - dep[k] > 0.06 && sy <= 2) occ += Math.min(1, (dep[kk] - dep[k]) * 3);
        }
        c = mul(c, 1 - Math.min(0.42, occ / samples.length * 1.1));
      }
      // 윤곽선: 다른 면과 맞닿고 깊이 차가 크면 진하게, 작으면(모서리 접힘) 옅게
      let edge = 0;
      for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + nx, yy = y + ny;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) { edge = Math.max(edge, 1); continue; }
        const kk = yy * w + xx;
        if (fid[kk] < 0) edge = Math.max(edge, 1);
        else if (fid[kk] !== fid[k]) edge = Math.max(edge, dep[kk] - dep[k] > 0.15 ? 0.75 : dep[kk] > dep[k] ? 0.3 : 0);
      }
      if (edge) c = mix(c, [32, 20, 14], edge * 0.7);
      out[k * 4] = c[0]; out[k * 4 + 1] = c[1]; out[k * 4 + 2] = c[2]; out[k * 4 + 3] = 255;
    }
    // 바깥쪽 1px 반투명 테두리 (실루엣을 부드럽게 정리)
    const halo = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const k = y * w + x;
      if (fid[k] >= 0) continue;
      if (fid[k - 1] >= 0 || fid[k + 1] >= 0 || fid[k - w] >= 0 || fid[k + w] >= 0) halo.push(k);
    }
    for (const k of halo) { out[k * 4] = 30; out[k * 4 + 1] = 18; out[k * 4 + 2] = 12; out[k * 4 + 3] = 150; }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
    return c;
  }
}

// ---------------- 재질 셰이더 ----------------
// 면 위 좌표: U = 가로 화소(오른쪽 +), V = 높이 화소(위 +)
function stoneAt(U, V, light, seed = 1) {
  const vo = voronoi(U, V, 26, 15, seed);
  if (vo.edge < 2.2) return at(STONE, light * 0.45 - 0.05 + (vo.edge / 2.2) * 0.12);
  let t = light * 0.82 + (hash(vo.id, seed) - 0.5) * 0.22;
  t += clamp01((-vo.dx + vo.dy) / 18) * 0.16 - clamp01((vo.dx - vo.dy) / 22) * 0.12; // 왼쪽 위 빛
  t += (fbm(U * 0.12, V * 0.12, seed + 3) - 0.5) * 0.12;
  const c = at(STONE, t);
  const warm = hash(vo.id, seed + 7);
  return warm < 0.3 ? mix(c, [176, 150, 118], 0.18) : warm > 0.85 ? mix(c, [120, 132, 140], 0.15) : c;
}
function timberAt(U, V, light, alongV = false) {
  const g = alongV ? fbm(U * 0.5, V * 0.04, 31) : fbm(U * 0.04, V * 0.5, 31);
  return at(TIMBER, light * 0.75 + (g - 0.5) * 0.25);
}
function plasterAt(U, V, light, seed) {
  let t = light + (fbm(U * 0.015, V * 0.02, seed) - 0.5) * 0.12 + (fbm(U * 0.15, V * 0.15, seed + 2) - 0.5) * 0.04;
  t -= smooth(40, 0, V) * 0.12; // 아래쪽 흙때
  return at(PLASTER, t);
}
function plankAt(U, V, light, seed) {
  const bw = 15, b = Math.floor(U / bw), bx = U - b * bw;
  if (bx < 1.6) return at(PLANK, light * 0.35);
  let t = light * 0.85 + (hash(b, seed) - 0.5) * 0.18 + (fbm(U * 0.25, V * 0.02 + b * 3, seed) - 0.5) * 0.2;
  if (bx < 4) t += 0.08; // 판자 왼쪽 모서리 하이라이트
  if (bx > bw - 3) t -= 0.08;
  if (hash(b, Math.floor(V / 60), seed) < 0.15 && Math.abs((V % 60) - 30) < 1.5) return at(IRON, 0.6); // 못줄
  return at(PLANK, t);
}

// 창문: 벽 셰이더 안에서 호출. win = { c(U 중심), w, z0, z1 (화소), shutters, arch }
function windowAt(U, V, win, light, night) {
  const dx = U - win.c, half = win.w / 2;
  const top = win.arch ? win.z1 - Math.max(0, Math.abs(dx) * 1.0 - half * 0.2) ** 2 / (half * 1.4) : win.z1;
  const frame = 4;
  if (Math.abs(dx) < half + frame && V >= win.z0 - frame && V < top + frame) {
    const inGlass = Math.abs(dx) < half && V >= win.z0 && V < top;
    if (!inGlass) return at(PLASTER, light + 0.22); // 흰 창틀
    if (Math.abs(dx) < 1.4 || Math.abs(V - (win.z0 + win.z1) / 2) < 1.4) return at(PLASTER, light + 0.1); // 창살
    if (night) return { c: at(GLASS_N, 0.55 + fbm(U * 0.1, V * 0.1, 4) * 0.4 - smooth(win.z1 - 8, win.z1, V) * 0.2), e: 1 };
    let t = 0.28 + ((V - win.z0) / (win.z1 - win.z0)) * 0.12;
    t -= smooth(top - 6, top, V) * 0.18 + smooth(-half + 5, -half, dx) * 0.12; // 창 안쪽 그늘
    const streak = Math.abs(dx + (V - win.z0) * 0.7 - half * 0.2);
    if (streak < 3) t += 0.45 * (1 - streak / 3);
    return at(GLASS, t);
  }
  if (win.shutters && Math.abs(dx) >= half + frame && Math.abs(dx) < half + frame + 13 && V >= win.z0 - 2 && V < win.z1 + 2) {
    const sx = Math.abs(dx) - half - frame;
    let t = light * 0.8 + ((V | 0) % 6 < 2 ? -0.15 : 0.04);
    if (sx < 1.5 || sx > 11.5) t -= 0.2;
    return at(SHUTTER, t);
  }
  if (Math.abs(dx) < half + frame + 3 && V >= win.z0 - frame - 4 && V < win.z0 - frame) return stoneAt(U + 100, V, light + 0.1, 9); // 창턱
  return null;
}

// ---------------- 집 ----------------
export function buildHouse({ night = false } = {}) {
  const pad = 30, ZMAX = 94;
  const W = Math.ceil(7.8 * HW + pad * 2), ox = 3.8 * HW + pad, oy = ZMAX * A + pad;
  const H = Math.ceil(oy + 7.8 * HH + pad);
  const S = new Scene3(W, H, ox, oy);
  const glows = [];
  const L_FRONT = 0.78, L_SIDE = 0.5, L_ROOF_LIT = 0.86, L_ROOF_SHADE = 0.5;

  // ===== 본채: i 0..2.2, j 0..3, 벽 40, 박공이 정면(+j)을 향함, 용마루는 j 방향 =====
  const M = { i0: 0, i1: 2.2, j0: 0, j1: 3, wall: 40, roof: 32 };
  const mi = (M.i0 + M.i1) / 2;
  const floor1 = 18; // 1층 돌벽 높이 (논리 px)
  const frontWins = [
    { c: 0.45, z0: 23, z1: 34, w: 0.34, shutters: true, box: true },
    { c: 1.75, z0: 23, z1: 34, w: 0.34, shutters: true, box: true },
  ];
  const lowerWins = [{ c: 0.42, z0: 5, z1: 14, w: 0.3, shutters: false, box: true }];
  const door = { c: 1.15, w: 0.42, h: 15 };
  // 정면 벽 (j = 3)
  S.quad([M.i0, M.j1, 0], [M.i1 - M.i0, 0, 0], [0, 0, M.wall], (u, v, P, x, y) => {
    const U = (P[0] - M.i0) * TILE_LEN, V = P[2] * A;
    const Lw = (M.i1 - M.i0) * TILE_LEN;
    // 문 (아치형 돌 문틀)
    const dc = door.c * TILE_LEN, dw = door.w * TILE_LEN / 2, dh = door.h * A;
    const dx = U - dc;
    const archTop = dh - Math.max(0, Math.abs(dx) - dw * 0.3) ** 2 / (dw * 1.2);
    if (Math.abs(dx) < dw + 8 && V < archTop + 8) {
      if (Math.abs(dx) < dw && V < archTop) {
        const plank = Math.floor((dx + dw) / 9);
        let t = 0.42 + (hash(plank, 5) - 0.5) * 0.12 + (fbm(U * 0.3, V * 0.02, 8) - 0.5) * 0.15;
        if ((dx + dw) % 9 < 1.3) t -= 0.25;
        if (Math.abs(V - dh * 0.25) < 2.5 || Math.abs(V - dh * 0.7) < 2.5) return at(IRON, 0.5 + (Math.abs(V - dh * 0.25) < 1 ? 0.3 : 0));
        if (Math.hypot(dx - dw * 0.55, V - dh * 0.5) < 3) return [238, 196, 84];
        return at(PLANK, t * (night ? 0.8 : 1));
      }
      return stoneAt(U + 50, V, 0.95, 4);
    }
    for (const wn of [...frontWins, ...lowerWins]) {
      const r = windowAt(U, V, { ...wn, c: wn.c * TILE_LEN, w: wn.w * TILE_LEN, z0: wn.z0 * A, z1: wn.z1 * A }, L_FRONT, night);
      if (r) return r;
    }
    if (U < 6 || U > Lw - 6) return timberAt(U, V, L_FRONT, true);
    if (V < floor1 * A) return stoneAt(U, V, L_FRONT);
    // 2층 반목조
    if (V < floor1 * A + 7) return timberAt(U, V, L_FRONT + 0.05);
    if (V > M.wall * A - 7) return timberAt(U, V, L_FRONT - 0.1);
    const panel = Lw / 4, px = U % panel;
    if (px < 5 && !frontWins.some((wn) => Math.abs(U - wn.c * TILE_LEN) < wn.w * TILE_LEN / 2 + 18)) return timberAt(U, V, L_FRONT, true);
    return plasterAt(U, V, L_FRONT + 0.05, 2);
  });
  // 정면 박공 삼각형
  {
    const z0 = M.wall, h = M.roof;
    S.quad([M.i0, M.j1, z0], [M.i1 - M.i0, 0, 0], [mi - M.i0, 0, h], (u, v, P, x, y) => {
      const U = (P[0] - M.i0) * TILE_LEN, V = (P[2] - z0) * A, cU = (mi - M.i0) * TILE_LEN;
      const r = Math.hypot(U - cU, (V - h * A * 0.38) * 1.0);
      if (r < 20) {
        if (r > 15) return at(PLASTER, L_FRONT + 0.2);
        if (Math.abs(U - cU) < 1.4 || Math.abs(V - h * A * 0.38) < 1.4) return at(PLASTER, L_FRONT + 0.1);
        return night ? { c: at(GLASS_N, 0.7), e: 1 } : at(GLASS, 0.3 + (V - h * A * 0.38 + 15) / 60);
      }
      if (V < 7) return timberAt(U, V, L_FRONT);
      if (Math.abs(U - cU) < 3.5 && (V > h * A * 0.38 + 20 || V < h * A * 0.38 - 20)) return timberAt(U, V, L_FRONT, true);
      // 부챗살 모양 장식 골조
      const ang = Math.atan2(V, U - cU);
      for (const a of [0.55, 2.6]) if (Math.abs(ang - a) < 0.05 && r > 22) return timberAt(U, V, L_FRONT);
      return plasterAt(U, V + 200, L_FRONT, 3);
    }, true);
    glows.push([mi, M.j1, z0 + h * 0.38]);
  }
  // 본채 오른쪽 벽 (i = 2.2) — 곁채 위로 보이는 부분
  S.quad([M.i1, M.j1, 0], [0, -(M.j1 - M.j0), 0], [0, 0, M.wall], (u, v, P) => {
    const U = (M.j1 - P[1]) * TILE_LEN, V = P[2] * A;
    const r = windowAt(U, V, { c: 1.5 * TILE_LEN, w: 0.32 * TILE_LEN, z0: 26 * A, z1: 35 * A, shutters: true }, L_SIDE, night);
    if (r) return r;
    if (V < floor1 * A) return stoneAt(U, V, L_SIDE, 2);
    if (V < floor1 * A + 7 || V > M.wall * A - 7 || U % (TILE_LEN * 0.75) < 5) return timberAt(U, V, L_SIDE);
    return plasterAt(U, V, L_SIDE, 5);
  });
  glows.push([M.i1, 1.5, 30]);
  // 본채 지붕 (용마루 j 방향): -i 면(밝음), +i 면(그늘). 처마·박공 돌출
  const clayRoof = (light, Lu, Lv, seed, mossy) => (u, v, P, x, y) => {
    const U = u * Lu, Vs = v * Lv; // U: 처마를 따라, Vs: 처마→용마루
    if (Vs < 5) return timberAt(U, Vs, light * 0.6); // 처마판
    if (U < 5 || U > Lu - 5) return timberAt(U, Vs, light * 0.7, true); // 박공판
    if (Vs > Lv - 9) { // 용마루 기와
      const seg = (U % 22) / 22;
      return at(CLAY, light * 0.72 + Math.cos((Vs - (Lv - 9)) / 9 * Math.PI - Math.PI / 2) * 0.1 - (seg < 0.06 ? 0.2 : 0));
    }
    const rowH = 13, tw = 17;
    const row = Math.floor((Vs - 5) / rowH), off = row % 2 ? tw / 2 : 0;
    const col = Math.floor((U + off) / tw);
    const ry = ((Vs - 5) % rowH) / rowH, rx = ((U + off) % tw) / tw;
    let t = light + (hash(row, col, seed) - 0.5) * 0.12;
    t += Math.cos((rx - 0.5) * Math.PI) * 0.1 - 0.05; // 기와의 둥근 단면
    t -= smooth(0.25, 0, ry) * 0.32; // 윗줄 기와가 드리운 그림자
    t += smooth(0.75, 1, ry) * 0.08;
    t += (Vs / Lv) * 0.06;
    let c = at(CLAY, t);
    if (mossy) {
      const m = fbm(U * 0.02, Vs * 0.03, seed + 40);
      const mm = smooth(0.68, 0.78, m) * (ry > 0.2 ? 1 : 0.4);
      if (mm > 0) c = mix(c, at(MOSS, light * 0.7 + fbm(U * 0.2, Vs * 0.2, 9) * 0.3), mm * 0.85);
    }
    return c;
  };
  {
    const ov = 0.18, ovg = 0.16, zr = M.wall + M.roof, ze = M.wall - 4;
    const LuJ = (M.j1 - M.j0 + ovg * 2) * TILE_LEN;
    // -i 면: 처마(i0-ov) → 용마루(mi)
    {
      const O = [M.i0 - ov, M.j1 + ovg, ze], Eu = [0, -(M.j1 - M.j0 + ovg * 2), 0], Ev = [mi - M.i0 + ov, 0, zr - ze];
      const Lv = Math.hypot((mi - M.i0 + ov) * TILE_LEN, (zr - ze) * A);
      S.quad(O, Eu, Ev, clayRoof(L_ROOF_LIT, LuJ, Lv, 1, true));
    }
    // +i 면
    {
      const O = [M.i1 + ov, M.j1 + ovg, ze], Eu = [0, -(M.j1 - M.j0 + ovg * 2), 0], Ev = [-(M.i1 - mi + ov), 0, zr - ze];
      const Lv = Math.hypot((M.i1 - mi + ov) * TILE_LEN, (zr - ze) * A);
      S.quad(O, Eu, Ev, clayRoof(L_ROOF_SHADE, LuJ, Lv, 2, true));
    }
    // 처마 두께 (앞쪽 박공 끝)
    S.quad([M.i0 - ov, M.j1 + ovg, ze], [mi - M.i0 + ov, 0, zr - ze], [0, 0, -3], () => at(TIMBER, 0.35));
    S.quad([mi, M.j1 + ovg, zr], [M.i1 + ov - mi, 0, ze - zr], [0, 0, -3], () => at(TIMBER, 0.25));
  }
  // 지붕창 (+i 면): 앞면이 +i 를 향함
  {
    const j0 = 1.05, j1 = 1.95, iF = 1.9, z0 = M.wall + 6, z1 = z0 + 14, zr = z1 + 9;
    S.quad([iF, j1, z0], [0, -(j1 - j0), 0], [0, 0, z1 - z0], (u, v, P) => {
      const U = (j1 - P[1]) * TILE_LEN, V = (P[2] - z0) * A;
      const r = windowAt(U, V, { c: (j1 - j0) / 2 * TILE_LEN, w: 0.42 * TILE_LEN, z0: 10, z1: (z1 - z0) * A - 8, shutters: false }, L_SIDE + 0.1, night);
      if (r) return r;
      if (U < 5 || U > (j1 - j0) * TILE_LEN - 5) return timberAt(U, V, L_SIDE);
      return plasterAt(U, V, L_SIDE + 0.1, 6);
    });
    glows.push([iF, (j0 + j1) / 2, (z0 + z1) / 2]);
    // 지붕창 박공 삼각
    S.quad([iF, j1, z1], [0, -(j1 - j0), 0], [0, -(j1 - j0) / 2, zr - z1], (u, v, P) => plasterAt(P[1] * 50, P[2] * 5, L_SIDE, 7), true);
    // 지붕창 지붕 (용마루 i 방향) 두 면: +j 면 밝게, -j 면
    const ov = 0.1, jm = (j0 + j1) / 2;
    const LuI = (iF + ov - 1.0) * TILE_LEN;
    S.quad([iF + ov, j1 + ov, z1 - 2], [-(iF + ov - 1.0), 0, 0], [0, -(j1 + ov - jm), zr - z1 + 2], clayRoof(0.72, LuI, 60, 5, false));
    S.quad([iF + ov, j0 - ov, z1 - 2], [-(iF + ov - 1.0), 0, 0], [0, jm - j0 + ov, zr - z1 + 2], clayRoof(0.45, LuI, 60, 6, false));
  }

  // ===== 곁채: i 2.2..4, j 0.6..3, 벽 24, 용마루 i 방향, 판자벽 + 슬레이트 지붕 =====
  const B = { i0: 2.2, i1: 4, j0: 0.6, j1: 3, wall: 24, roof: 17 };
  const bjm = (B.j0 + B.j1) / 2;
  const bWin = { c: 1.0, z0: 8, z1: 18, w: 0.34 };
  // 정면 (j = 3)
  S.quad([B.i0, B.j1, 0], [B.i1 - B.i0, 0, 0], [0, 0, B.wall], (u, v, P) => {
    const U = (P[0] - B.i0) * TILE_LEN, V = P[2] * A;
    const r = windowAt(U, V, { c: bWin.c * TILE_LEN, w: bWin.w * TILE_LEN, z0: bWin.z0 * A, z1: bWin.z1 * A, shutters: true }, L_FRONT, night);
    if (r) return r;
    if (V < 4 * A) return stoneAt(U, V, L_FRONT - 0.05, 6);
    if (U < 6 || U > (B.i1 - B.i0) * TILE_LEN - 6) return timberAt(U, V, L_FRONT, true);
    return plankAt(U, V, L_FRONT, 3);
  });
  glows.push([B.i0 + bWin.c, B.j1, 13]);
  // 오른쪽 (i = 4) + 박공
  S.quad([B.i1, B.j1, 0], [0, -(B.j1 - B.j0), 0], [0, 0, B.wall], (u, v, P) => {
    const U = (B.j1 - P[1]) * TILE_LEN, V = P[2] * A;
    if (V < 4 * A) return stoneAt(U, V, L_SIDE, 7);
    if (U < 6 || U > (B.j1 - B.j0) * TILE_LEN - 6) return timberAt(U, V, L_SIDE, true);
    return plankAt(U + 7, V, L_SIDE, 4);
  });
  S.quad([B.i1, B.j1, B.wall], [0, -(B.j1 - B.j0), 0], [0, -(B.j1 - bjm), B.roof], (u, v, P) => {
    const U = (B.j1 - P[1]) * TILE_LEN, V = (P[2] - B.wall) * A;
    const cU = (B.j1 - bjm) * TILE_LEN;
    if (Math.abs(U - cU) < 9 && Math.abs(V - 30) < 9) return Math.abs(U - cU) < 7 && Math.abs(V - 30) < 7 ? ((Math.floor(V / 3) % 2) ? at(TIMBER, 0.2) : at(TIMBER, 0.45)) : at(TIMBER, 0.3); // 환기창
    return plankAt(U + 3, V + 300, L_SIDE - 0.04, 5);
  }, true);
  // 슬레이트 지붕 (용마루 i 방향)
  const slateRoof = (light, Lu, Lv, seed) => (u, v) => {
    const U = u * Lu, Vs = v * Lv;
    if (Vs < 4) return timberAt(U, Vs, light * 0.6);
    if (U > Lu - 5) return timberAt(U, Vs, light * 0.7, true);
    if (Vs > Lv - 7) return at(SLATE, light * 0.55 + (Vs > Lv - 3 ? 0.15 : 0));
    const rowH = 11, tw = 20;
    const row = Math.floor((Vs - 4) / rowH), off = row % 2 ? tw / 2 : 0;
    const col = Math.floor((U + off) / tw);
    const ry = ((Vs - 4) % rowH) / rowH, rx = ((U + off) % tw) / tw;
    let t = light + (hash(row, col, seed) - 0.5) * 0.16;
    t -= smooth(0.2, 0, ry) * 0.3;
    if (rx < 0.06) t -= 0.18;
    t += (fbm(U * 0.05, Vs * 0.05, seed) - 0.5) * 0.1;
    return at(SLATE, t);
  };
  {
    const ov = 0.16, zr = B.wall + B.roof, ze = B.wall - 3;
    const Lu = (B.i1 - B.i0 + ov) * TILE_LEN;
    // +j 면 (앞, 밝음)
    const Lv1 = Math.hypot((B.j1 + ov - bjm) * TILE_LEN, (zr - ze) * A);
    S.quad([B.i0, B.j1 + ov, ze], [B.i1 - B.i0 + ov, 0, 0], [0, -(B.j1 + ov - bjm), zr - ze], slateRoof(0.82, Lu, Lv1, 1));
    // -j 면
    S.quad([B.i0, B.j0 - ov, ze], [B.i1 - B.i0 + ov, 0, 0], [0, bjm - B.j0 + ov, zr - ze], slateRoof(0.55, Lu, Lv1, 2));
    S.quad([B.i1 + ov, B.j1 + ov, ze], [0, -(B.j1 + ov - bjm), zr - ze], [0, 0, -3], () => at(TIMBER, 0.3));
  }

  // ===== 굴뚝 (본채 +i 면을 뚫고 올라감) =====
  let smoke;
  {
    const i0 = 1.45, j0 = 0.35, s = 0.42, z1 = M.wall + M.roof + 14;
    const stoneFace = (light) => (u, v, P) => {
      const U = (P[0] + P[1]) * TILE_LEN * 0.7, V = P[2] * A;
      if (V > (z1 - 3) * A) return stoneAt(U * 1.8, V * 1.8, light + 0.1, 12);
      return stoneAt(U * 1.8, V * 1.8, light, 11);
    };
    S.box(i0, j0, M.wall, s, s, z1 - M.wall, { front: stoneFace(L_FRONT), side: stoneFace(L_SIDE) });
    S.box(i0 - 0.05, j0 - 0.05, z1, s + 0.1, s + 0.1, 3, { front: () => at(STONE, 0.5), side: () => at(STONE, 0.35), top: (u, v) => (u > 0.2 && u < 0.8 && v > 0.2 && v < 0.8 ? [24, 16, 12] : at(STONE, 0.75)) });
    smoke = [i0 + s / 2, j0 + s / 2, z1 + 6];
  }

  // ===== 발코니 (본채 정면 2층) + 현관 비가림 =====
  {
    const bi0 = 0.75, bi1 = 1.55, bj = M.j1, dj = 0.42, zf = floor1 + 1;
    const wood = (light) => (u, v, P) => timberAt(P[0] * 90, P[2] * 5, light);
    // 바닥판
    S.box(bi0, bj, zf, bi1 - bi0, dj, 2.2, {
      front: wood(L_FRONT), side: wood(L_SIDE),
      top: (u, v, P) => at(PLANK, 0.6 + ((P[0] * 60) % 9 < 1 ? -0.2 : 0) + (hash(Math.floor(P[0] * 60 / 9), 3) - 0.5) * 0.1),
    });
    // 받침 까치발
    for (const ii of [bi0 + 0.06, bi1 - 0.1]) S.box(ii, bj, zf - 6, 0.05, dj * 0.8, 6, { front: wood(L_FRONT * 0.8), side: wood(L_SIDE * 0.8) });
    // 난간: 위 가로대 + 살
    S.box(bi0, bj + dj - 0.04, zf + 9, bi1 - bi0, 0.04, 1.4, { front: wood(L_FRONT + 0.1), side: wood(L_SIDE), top: wood(0.9) });
    S.box(bi1 - 0.04, bj, zf + 9, 0.04, dj, 1.4, { front: wood(L_FRONT), side: wood(L_SIDE + 0.1), top: wood(0.9) });
    for (let k = 0; k <= 8; k++) S.box(bi0 + (k / 8) * (bi1 - bi0 - 0.04), bj + dj - 0.035, zf + 2, 0.03, 0.03, 7, { front: wood(L_FRONT), side: wood(L_SIDE) });
    for (let k = 1; k <= 4; k++) S.box(bi1 - 0.035, bj + (k / 5) * dj, zf + 2, 0.03, 0.03, 7, { front: wood(L_FRONT), side: wood(L_SIDE) });
    // 발코니 위 화분
    for (const [ii, col] of [[bi0 + 0.08, 0], [bi0 + 0.55, 3]]) {
      S.box(ii, bj + 0.08, zf + 2.2, 0.12, 0.12, 3, { front: () => at(CLAY, 0.55), side: () => at(CLAY, 0.38), top: (u, v, P, x, y) => (hash(x, y, 3) < 0.3 ? FLOWERS[(col + (hash(x >> 2, y >> 2, 1) * 3 | 0)) % 6] : at(LEAF, 0.4 + hash(x, y, 8) * 0.4)) });
    }
  }

  // ===== 꽃상자 (창 아래) =====
  const flowerTop = (seed) => (u, v, P, x, y) => {
    const n = hash(Math.floor(x / 3), Math.floor(y / 3), seed);
    if (n < 0.32) return mul(FLOWERS[Math.floor(hash(Math.floor(x / 3), Math.floor(y / 3), seed + 1) * 6)], 0.85 + hash(x, y, 2) * 0.2);
    return at(LEAF, 0.35 + fbm(x * 0.2, y * 0.2, seed) * 0.5);
  };
  const planter = (i0, j0, z0, wi, seed) => {
    S.box(i0, j0, z0, wi, 0.1, 2.6, { front: (u, v, P) => at(PLANK, 0.55 + (v > 0.8 ? 0.15 : 0) - (v < 0.15 ? 0.15 : 0)), side: () => at(PLANK, 0.35), top: flowerTop(seed) });
    // 넘쳐 흐르는 덩굴/꽃
    S.box(i0 + 0.02, j0 + 0.02, z0 + 2.6, wi - 0.04, 0.06, 1.6, { front: flowerTop(seed + 3), side: flowerTop(seed + 4), top: flowerTop(seed + 5) });
  };
  for (const wn of frontWins) planter(wn.c - wn.w / 2 - 0.04, M.j1, wn.z0 - 3.5, wn.w + 0.08, Math.round(wn.c * 10));
  planter(lowerWins[0].c - 0.2, M.j1, lowerWins[0].z0 - 3.5, 0.4, 21);
  planter(B.i0 + bWin.c - 0.21, B.j1, bWin.z0 - 3.5, 0.42, 22);

  // ===== 곁채 앞 차양 + 기둥 =====
  {
    const i0 = B.i0 + 0.15, i1 = B.i1 - 0.05, j0 = B.j1, dj = 0.62, zt = 21, zb = 16;
    // 벤치
    const bw = (light) => (u, v, P) => timberAt(P[0] * 70, P[2] * 6, light);
    S.box(B.i0 + 0.95, j0 + 0.08, 4, 0.7, 0.2, 1.2, { front: bw(0.7), side: bw(0.5), top: bw(0.9) });
    S.box(B.i0 + 0.95, j0 + 0.02, 5.2, 0.7, 0.05, 4, { front: bw(0.75), side: bw(0.5), top: bw(0.9) });
    for (const ii of [B.i0 + 0.98, B.i0 + 1.58]) S.box(ii, j0 + 0.2, 0, 0.05, 0.05, 4, { front: bw(0.55), side: bw(0.4) });
    // 통 두 개
    for (const [bi, bjj] of [[B.i0 + 0.25, j0 + 0.3], [B.i0 + 0.48, j0 + 0.42]]) {
      S.box(bi, bjj, 0, 0.18, 0.18, 9, {
        front: (u, v) => (Math.abs(v - 0.2) < 0.06 || Math.abs(v - 0.8) < 0.06 ? at(IRON, 0.55) : at(PLANK, 0.5 + Math.cos((u - 0.4) * Math.PI) * 0.15 + ((u * 6) % 1 < 0.1 ? -0.15 : 0))),
        side: (u, v) => (Math.abs(v - 0.2) < 0.06 || Math.abs(v - 0.8) < 0.06 ? at(IRON, 0.35) : at(PLANK, 0.32 + ((u * 6) % 1 < 0.1 ? -0.1 : 0))),
        top: (u, v) => at(PLANK, 0.55 + (Math.abs(u - 0.5) > 0.4 || Math.abs(v - 0.5) > 0.4 ? -0.2 : 0)),
      });
    }
  }

  // ===== 장작더미 (곁채 오른쪽) =====
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5 - r; c++) {
    const jj = B.j0 + 0.35 + c * 0.22 + r * 0.11, zz = r * 3.2;
    S.box(B.i1 + 0.02, jj, zz, 0.3, 0.18, 3.2, {
      front: (u, v, P, x, y) => { const d = Math.hypot(u - 0.5, v - 0.5); return d < 0.42 ? at(PLANK, 0.85 - d * 0.6 + (Math.sin(d * 40) * 0.04)) : at(PLANK, 0.3); },
      side: (u, v, P, x, y) => { const d = Math.hypot((u - 0.5) * 1.2, v - 0.5); return d < 0.42 ? at(PLANK, 0.75 - d * 0.6 + Math.sin(d * 40) * 0.04) : at(PLANK, 0.25); },
      top: (u, v) => at(TIMBER, 0.55 + (hash(c, r, 3) - 0.5) * 0.2),
    });
  }

  // ===== 랜턴 (현관 옆), 현관 앞 화분 =====
  {
    const li = door.c + 0.32, lz = 11;
    S.box(li, M.j1, lz, 0.1, 0.1, 4.5, {
      front: (u, v) => (u < 0.18 || u > 0.82 || v < 0.12 || v > 0.88 ? at(IRON, 0.4) : night ? { c: [255, 226, 140], e: 1 } : at(GLASS, 0.55)),
      side: (u, v) => (u < 0.18 || u > 0.82 || v < 0.12 || v > 0.88 ? at(IRON, 0.3) : night ? { c: [240, 196, 110], e: 1 } : at(GLASS, 0.35)),
      top: () => at(IRON, 0.5),
    });
    glows.push([li + 0.05, M.j1 + 0.1, lz + 2]);
    for (const ii of [door.c - 0.42, door.c + 0.34]) {
      S.box(ii, M.j1 + 0.15, 0, 0.16, 0.16, 4, { front: () => at(CLAY, 0.55), side: () => at(CLAY, 0.35), top: () => at(LEAF, 0.4) });
      S.box(ii + 0.01, M.j1 + 0.16, 4, 0.14, 0.14, 4, { front: flowerTop(40 + ii * 10), side: flowerTop(41), top: flowerTop(42) });
    }
    // 문 앞 디딤돌
    S.box(door.c - 0.28, M.j1, 0, 0.56, 0.22, 1.4, { front: (u, v, P) => stoneAt(P[0] * 90, P[2] * 5, 0.75, 13), side: () => at(STONE, 0.4), top: (u, v, P) => stoneAt(P[0] * 90, P[1] * 90, 0.95, 14) });
  }

  const canvas = S.finish();
  const anchor = S.proj([0, 0, 0]);
  const rel = (p) => { const q = S.proj(p); return [Math.round(q.x - anchor.x), Math.round(q.y - anchor.y)]; };
  return { canvas, scale: A, ax: anchor.x, ay: anchor.y, glows: glows.map(rel), smoke: rel(smoke) };
}
