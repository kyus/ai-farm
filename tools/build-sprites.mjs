// 건물·나무·소품·농부·작물·아이콘을 바닥 타일과 같은 카툰풍 SVG 로 생성한다.
//   node tools/build-sprites.mjs  →  public/assets/sprites/*.svg + sprites.json
// 좌표 단위: SVG px. 게임 논리 px 의 4배 (타일 윗면 128×64 = 논리 32×16). 빛은 왼쪽 위.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/sprites');
const S = 4;
const OL = '#1d1a17';
const OLW = 3;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shade(h, k) {
  const c = [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const f1 = (n) => +n.toFixed(1);
const pts = (...ps) => ps.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ');
const poly = (ps, fill, stroke = OL, sw = OLW) => `<polygon points="${pts(...ps)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const svgDoc = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${Math.ceil(h)}" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [b[0] - a[0], b[1] - a[1]];
const scl = (a, k) => [a[0] * k, a[1] * k];
let uid = 0;
const id = (p) => `${p}${++uid}`;

// ======================= 건물 =======================
function stones(L, H, r, base, rowH = 12) {
  let s = '';
  for (let y = 0, row = 0; y < H; y += rowH, row++) {
    let x = row % 2 ? -10 : 0;
    while (x < L) {
      const w = 18 + r() * 14;
      const c = shade(base, 0.88 + r() * 0.24);
      s += `<rect x="${f1(x + 1)}" y="${f1(y + 1)}" width="${f1(w - 2)}" height="${rowH - 2}" rx="4" fill="${c}" stroke="${shade(base, 0.55)}" stroke-width="1.5"/>`;
      s += `<rect x="${f1(x + 3)}" y="${f1(y + rowH - 4)}" width="${f1(w - 8)}" height="2" rx="1" fill="rgba(255,255,255,.18)"/>`;
      x += w;
    }
  }
  return s;
}

function windowEl(cx, y0, y1, night, shutters = true) {
  const w = 34, h = y1 - y0;
  const glass = night ? '#ffd36a' : '#3a5f94';
  const gid = id('glass');
  let s = '';
  if (shutters) for (const sx of [cx - w / 2 - 13, cx + w / 2 + 1]) {
    s += `<rect x="${sx}" y="${y0}" width="12" height="${h}" rx="2" fill="#3f7a46" stroke="${OL}" stroke-width="2"/>`;
    for (let yy = y0 + 6; yy < y1 - 3; yy += 7) s += `<line x1="${sx + 2}" y1="${yy}" x2="${sx + 10}" y2="${yy}" stroke="#2c5a33" stroke-width="1.5"/>`;
  }
  s += `<rect x="${cx - w / 2 - 3}" y="${y0 - 3}" width="${w + 6}" height="${h + 6}" rx="2" fill="#f2ead8" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="${cx - w / 2}" y="${y0}" width="${w}" height="${h}" fill="url(#${gid})"/>`;
  if (!night) s += `<polygon points="${pts([cx - w / 2 + 3, y1 - 3], [cx - w / 2 + 14, y1 - 3], [cx - w / 2 + 3, y1 - 16])}" fill="rgba(255,255,255,.45)"/>`;
  s += `<line x1="${cx}" y1="${y0}" x2="${cx}" y2="${y1}" stroke="#f2ead8" stroke-width="3"/><line x1="${cx - w / 2}" y1="${(y0 + y1) / 2}" x2="${cx + w / 2}" y2="${(y0 + y1) / 2}" stroke="#f2ead8" stroke-width="3"/>`;
  s += `<rect x="${cx - w / 2 - 6}" y="${y0 - 7}" width="${w + 12}" height="5" rx="1.5" fill="#8a5a34" stroke="${OL}" stroke-width="2"/>`;
  const defs = `<linearGradient id="${gid}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${night ? '#fff0b0' : '#6f9bd0'}"/><stop offset="1" stop-color="${glass}"/></linearGradient>`;
  return { s, defs };
}

function doorEl(cx, H, big) {
  const w = big ? 76 : 40, h = big ? Math.min(H - 20, 92) : 66;
  let s = `<rect x="${cx - w / 2 - 4}" y="0" width="${w + 8}" height="${h + 4}" fill="#4a2c18" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="${cx - w / 2}" y="0" width="${w}" height="${h}" fill="#8a5730"/>`;
  for (let x = cx - w / 2 + 8; x < cx + w / 2; x += 8) s += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#6b4224" stroke-width="1.5"/>`;
  if (big) {
    s += `<line x1="${cx}" y1="0" x2="${cx}" y2="${h}" stroke="#4a2c18" stroke-width="4"/>`;
    for (const [a, b] of [[cx - w / 2, cx], [cx, cx + w / 2]]) {
      s += `<polyline points="${pts([a + 3, 3], [b - 3, h - 3])}" stroke="#5e3a1e" stroke-width="5" fill="none"/><polyline points="${pts([a + 3, h - 3], [b - 3, 3])}" stroke="#5e3a1e" stroke-width="5" fill="none"/>`;
      s += `<rect x="${a + 2}" y="${h / 2 - 3}" width="${w / 2 - 4}" height="6" fill="#5e3a1e"/>`;
    }
  } else {
    s += `<circle cx="${cx + w / 2 - 8}" cy="${h * 0.45}" r="3" fill="#f2c94c" stroke="${OL}" stroke-width="1.5"/>`;
    s += `<rect x="${cx - w / 2 + 5}" y="${h - 22}" width="${w - 10}" height="16" rx="2" fill="none" stroke="#6b4224" stroke-width="2"/>`;
  }
  return s;
}

// 벽 내용 (로컬 좌표: x 는 벽을 따라, y 는 위로)
function wallContent(o, L, H, r) {
  let s = '', defs = '';
  const mid = Math.round(H * 0.42);
  const openings = [...(o.windows || []), ...(o.door != null ? [o.door] : [])];
  const nearOpen = (x, m) => openings.some((c) => Math.abs(c - x) < m);
  if (o.stone) {
    s += `<rect x="0" y="0" width="${L}" height="${H}" fill="${o.wall}"/>` + stones(L, H, r, o.wall, 14);
    s += `<rect x="0" y="${H - 8}" width="${L}" height="8" fill="#4a2c18"/>`;
  } else {
    s += `<rect x="0" y="0" width="${L}" height="${H}" fill="${o.wall}"/>`;
    for (let k = 0; k < 8; k++) s += `<ellipse cx="${f1(r() * L)}" cy="${f1(30 + r() * (H - 40))}" rx="${f1(8 + r() * 14)}" ry="${f1(4 + r() * 5)}" fill="rgba(160,130,90,.12)"/>`;
    s += `<rect x="0" y="0" width="${L}" height="24" fill="#8d8a84"/>` + stones(L, 24, r, '#8d8a84', 12);
    const T = '#4a2c18';
    s += `<rect x="0" y="22" width="${L}" height="7" fill="${T}"/><rect x="0" y="${mid - 3}" width="${L}" height="7" fill="${T}"/><rect x="0" y="${H - 8}" width="${L}" height="8" fill="${T}"/>`;
    for (let x = 0; x <= L; x += 64) {
      if (nearOpen(x, 26)) continue;
      s += `<rect x="${x - 3.5}" y="22" width="7" height="${H - 22}" fill="${T}"/>`;
    }
    for (let x = 0; x < L; x += 64) {
      if (nearOpen(x + 32, 40)) continue;
      s += `<polyline points="${pts([x + 6, 29], [x + 58, mid - 3])}" stroke="${T}" stroke-width="6" fill="none"/>`;
    }
  }
  for (const c of o.windows || []) {
    const w = windowEl(c, o.stone ? H * 0.38 : mid + 12, H - 18, o.night, !o.stone);
    s += w.s; defs += w.defs;
  }
  if (o.door != null) s += doorEl(o.door, H, o.bigDoor);
  return { s, defs };
}

function building(o) {
  const r = rng(o.seed || 1);
  const { w, d } = o;
  const WH = o.wallH * S, RH = o.roofH * S, pad = 16, chim = o.chimney ? 60 : 0;
  const top = WH + RH + pad + chim;
  const W = (w + d) * 64 + pad * 2, H = (w + d) * 32 + top + pad;
  const P = (i, j, z = 0) => [(i - j) * 64 + d * 64 + pad, (i + j) * 32 + top - z];
  let body = '', defs = '';
  const roof = o.roof, roofDark = shade(roof, 0.62);
  const ov = 0.12;
  const glows = [];

  // 뒤쪽 지붕
  {
    const A = P(0, 0, WH), B = P(w, 0, WH), Rr = P(0, d / 2, WH + RH), R2 = P(w, d / 2, WH + RH);
    const e = scl(sub(A, Rr), -ov), s2 = scl(sub(A, B), 0.04);
    body += poly([add(add(A, e), scl(s2, -1)), add(add(B, e), s2), add(R2, s2), add(Rr, scl(s2, -1))], shade(roof, 0.55));
  }
  // 굴뚝
  let smoke = null;
  if (o.chimney) {
    const ci = w * 0.7, cj = d * 0.22, cw = 0.42, z0 = WH + RH * 0.3, z1 = WH + RH + 44;
    const Lf = [P(ci, cj + cw, z0), P(ci + cw, cj + cw, z0), P(ci + cw, cj + cw, z1), P(ci, cj + cw, z1)];
    const Rf = [P(ci + cw, cj + cw, z0), P(ci + cw, cj, z0), P(ci + cw, cj, z1), P(ci + cw, cj + cw, z1)];
    const Tf = [P(ci, cj, z1), P(ci + cw, cj, z1), P(ci + cw, cj + cw, z1), P(ci, cj + cw, z1)];
    body += poly(Lf, '#a64a34') + poly(Rf, '#7e3626') + poly(Tf, '#3a2418');
    for (let z = z0 + 8; z < z1; z += 9) {
      body += `<polyline points="${pts(P(ci, cj + cw, z), P(ci + cw, cj + cw, z), P(ci + cw, cj, z))}" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/>`;
    }
    const capZ = z1;
    body += poly([P(ci - 0.06, cj - 0.06, capZ + 6), P(ci + cw + 0.06, cj - 0.06, capZ + 6), P(ci + cw + 0.06, cj + cw + 0.06, capZ + 6), P(ci - 0.06, cj + cw + 0.06, capZ + 6)], '#5a5d66');
    body += poly([P(ci + 0.08, cj + 0.08, capZ + 6), P(ci + cw - 0.08, cj + 0.08, capZ + 6), P(ci + cw - 0.08, cj + cw - 0.08, capZ + 6), P(ci + 0.08, cj + cw - 0.08, capZ + 6)], '#1d1612', 'none', 0);
    smoke = P(ci + cw / 2, cj + cw / 2, capZ + 10);
  }
  // 왼쪽 벽 (j = d)
  {
    const D = P(0, d), L = w * 64;
    const c = wallContent({ ...o, windows: o.leftWindows, door: o.door }, L, WH, r);
    const cid = id('wl');
    defs += c.defs + `<clipPath id="${cid}"><rect x="0" y="0" width="${L}" height="${WH}"/></clipPath>`;
    body += `<g transform="matrix(1,0.5,0,-1,${D[0]},${D[1]})"><g clip-path="url(#${cid})">${c.s}</g></g>`;
    body += poly([D, P(w, d), P(w, d, WH), P(0, d, WH)], 'none');
    for (const x of o.leftWindows || []) { const y = WH * 0.72; glows.push([D[0] + x, D[1] + 0.5 * x - y]); }
  }
  // 오른쪽 벽 (i = w)
  {
    const C = P(w, d), L = d * 64;
    const c = wallContent({ ...o, windows: o.rightWindows, door: null }, L, WH, r);
    const cid = id('wr');
    defs += c.defs + `<clipPath id="${cid}"><rect x="0" y="0" width="${L}" height="${WH}"/></clipPath>`;
    body += `<g transform="matrix(1,-0.5,0,-1,${C[0]},${C[1]})"><g clip-path="url(#${cid})">${c.s}</g></g>`;
    body += poly([C, P(w, 0), P(w, 0, WH), P(w, d, WH)], 'rgba(20,15,30,.24)');
    for (const x of o.rightWindows || []) { const y = WH * 0.72; glows.push([C[0] + x, C[1] - 0.5 * x - y]); }
    // 박공
    const G = [P(w, d, WH), P(w, 0, WH), P(w, d / 2, WH + RH)];
    body += poly(G, o.stone ? shade(o.wall, 0.78) : shade(o.wall, 0.8));
    if (!o.stone) {
      const top2 = P(w, d / 2, WH + RH), bot = P(w, d / 2, WH);
      body += `<line x1="${bot[0]}" y1="${bot[1]}" x2="${top2[0]}" y2="${top2[1] + 10}" stroke="#4a2c18" stroke-width="6"/>`;
      const m1 = P(w, d * 0.2, WH + 4), m2 = P(w, d * 0.8, WH + 4);
      body += `<line x1="${m1[0]}" y1="${m1[1]}" x2="${m2[0]}" y2="${m2[1]}" stroke="#4a2c18" stroke-width="6"/>`;
      const rw = P(w, d / 2, WH + RH * 0.45);
      body += `<circle cx="${rw[0] + 8}" cy="${rw[1]}" r="9" fill="${o.night ? '#ffd36a' : '#3a5f94'}" stroke="${OL}" stroke-width="2.5"/>`;
      if (o.night) glows.push([rw[0] + 8, rw[1]]);
    }
    body += poly(G, 'none');
  }
  // 앞쪽 지붕
  {
    const D = P(0, d, WH), Cc = P(w, d, WH), Rr = P(0, d / 2, WH + RH);
    let eu = sub(D, Cc), ev = sub(D, Rr);
    const o0 = add(add(D, scl(ev, -ov)), scl(eu, -0.04));
    eu = scl(eu, 1.08); ev = scl(ev, 1 + ov);
    const Lu = Math.hypot(...eu), Lv = Math.hypot(...ev);
    const cid = id('rf');
    defs += `<clipPath id="${cid}"><rect x="0" y="0" width="${f1(Lu)}" height="${f1(Lv)}"/></clipPath>`;
    let s = `<rect x="0" y="0" width="${f1(Lu)}" height="${f1(Lv)}" fill="${roof}"/>`;
    const rowH = 17, sw = 30;
    for (let y = 0, row = 0; y < Lv; y += rowH - 3, row++) {
      for (let x = row % 2 ? -sw / 2 : 0; x < Lu; x += sw) {
        const c = shade(roof, 0.9 + r() * 0.2 + (y / Lv) * 0.12);
        s += `<path d="M${f1(x + 1)},${f1(y + rowH)} L${f1(x + 1)},${f1(y + 6)} Q${f1(x + 1)},${f1(y)} ${f1(x + 7)},${f1(y)} L${f1(x + sw - 7)},${f1(y)} Q${f1(x + sw - 1)},${f1(y)} ${f1(x + sw - 1)},${f1(y + 6)} L${f1(x + sw - 1)},${f1(y + rowH)} Z" fill="${c}" stroke="${roofDark}" stroke-width="2"/>`;
        s += `<path d="M${f1(x + 6)},${f1(y + 3)} L${f1(x + sw - 9)},${f1(y + 3)}" stroke="rgba(255,255,255,.22)" stroke-width="2" stroke-linecap="round"/>`;
      }
    }
    s += `<rect x="0" y="${f1(Lv - 14)}" width="${f1(Lu)}" height="14" fill="${shade(roof, 0.7)}"/>`;
    for (let x = 0; x < Lu; x += 22) s += `<line x1="${x}" y1="${f1(Lv - 14)}" x2="${x}" y2="${f1(Lv)}" stroke="${roofDark}" stroke-width="2"/>`;
    s += `<rect x="0" y="0" width="${f1(Lu)}" height="5" fill="${roofDark}"/>`;
    body += `<g transform="matrix(${f1(eu[0] / Lu * 1000) / 1000},${f1(eu[1] / Lu * 1000) / 1000},${f1(ev[0] / Lv * 1000) / 1000},${f1(ev[1] / Lv * 1000) / 1000},${f1(o0[0])},${f1(o0[1])})"><g clip-path="url(#${cid})">${s}</g></g>`;
    body += poly([o0, add(o0, eu), add(add(o0, eu), ev), add(o0, ev)], 'none');
    // 오른쪽 처마 끝 단면
    const e1 = add(o0, eu), e2 = add(add(o0, eu), ev);
    body += poly([e1, e2, add(e2, [0, 8]), add(e1, [0, 8])], roofDark);
  }
  const a = P(0, 0);
  return {
    svg: svgDoc(W, H, body, defs), w: W, h: H, ax: a[0], ay: a[1],
    glows: glows.map(([x, y]) => [f1(x - a[0]), f1(y - a[1])]),
    smoke: smoke && [f1(smoke[0] - a[0]), f1(smoke[1] - a[1])],
  };
}

// ======================= 나무 =======================
const TREE_COLORS = {
  green: { dark: '#2f6b2a', base: '#4f9a36', light: '#7cc24a', hl: '#b9e57e' },
  lime: { dark: '#3f7a26', base: '#62ad38', light: '#8fd04e', hl: '#c9ef8a' },
  orange: { dark: '#9c4318', base: '#d6752a', light: '#f2a548', hl: '#ffd98e' },
  yellow: { dark: '#8a7f1c', base: '#c6b82c', light: '#e8d957', hl: '#fff2a4' },
  pine: { dark: '#1f4d2b', base: '#2f7040', light: '#4c9452', hl: '#7cbf72' },
};

function trunkPath(cx, y0, y1, w) {
  return `<path d="M${cx - w / 2},${y0} L${cx - w / 2 - 1},${y1 - 8} Q${cx - w / 2 - 3},${y1} ${cx - w / 2 - 9},${y1} L${cx + w / 2 + 9},${y1} Q${cx + w / 2 + 3},${y1} ${cx + w / 2 + 1},${y1 - 8} L${cx + w / 2},${y0} Z" fill="#7a4a28" stroke="${OL}" stroke-width="${OLW}" stroke-linejoin="round"/>` +
    `<path d="M${cx - w / 2 + 4},${y0 + 4} L${cx - w / 2 + 4},${y1 - 6}" stroke="#a06a3a" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M${cx + w / 2 - 4},${y0 + 4} L${cx + w / 2 - 4},${y1 - 6}" stroke="#5a3418" stroke-width="3" stroke-linecap="round"/>`;
}

function treeRound(seed, R, col, trunk = true) {
  const r = rng(seed);
  const W = R * 2.7 + 16, trunkH = trunk ? R * 0.85 : 0;
  const H = R * 2.2 + trunkH + 12;
  const cx = W / 2, cy = R * 1.1 + 6;
  const blobs = [{ x: cx, y: cy + R * 0.1, r: R * 0.78 }];
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI + (k / 6) * Math.PI * 1.0 + (r() - 0.5) * 0.5 - (k > 5 ? Math.PI * 0.5 : 0);
    const dist = R * (0.45 + r() * 0.2);
    blobs.push({ x: cx + Math.cos(a) * dist * 1.25, y: cy + Math.sin(a) * dist * 0.9 + R * 0.05, r: R * (0.42 + r() * 0.16) });
  }
  blobs.push({ x: cx - R * 0.35, y: cy + R * 0.45, r: R * 0.5 }, { x: cx + R * 0.4, y: cy + R * 0.42, r: R * 0.48 });
  blobs.sort((a, b) => a.y - b.y);
  let s = '', defs = '';
  if (trunk) s += trunkPath(cx, cy + R * 0.4, H - 4, R * 0.28);
  s += blobs.map((b) => `<circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="${f1(b.r + OLW)}" fill="${OL}"/>`).join('');
  for (const b of blobs) {
    const cid = id('tb');
    defs += `<clipPath id="${cid}"><circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="${f1(b.r)}"/></clipPath>`;
    s += `<circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="${f1(b.r)}" fill="${col.dark}"/>`;
    s += `<g clip-path="url(#${cid})"><circle cx="${f1(b.x - b.r * 0.18)}" cy="${f1(b.y - b.r * 0.24)}" r="${f1(b.r * 0.9)}" fill="${col.base}"/>`;
    s += `<circle cx="${f1(b.x - b.r * 0.32)}" cy="${f1(b.y - b.r * 0.42)}" r="${f1(b.r * 0.55)}" fill="${col.light}"/>`;
    s += `<ellipse cx="${f1(b.x - b.r * 0.38)}" cy="${f1(b.y - b.r * 0.55)}" rx="${f1(b.r * 0.22)}" ry="${f1(b.r * 0.14)}" fill="${col.hl}"/></g>`;
    s += `<circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="${f1(b.r)}" fill="none" stroke="${shade(col.dark, 0.75)}" stroke-width="2"/>`;
    for (let k = 0; k < 2; k++) {
      const a = r() * Math.PI * 2, rr = b.r * (0.3 + r() * 0.4);
      const x = b.x + Math.cos(a) * rr, y = b.y + Math.sin(a) * rr;
      s += `<path d="M${f1(x - 4)},${f1(y)} q4,-4 8,0" fill="none" stroke="${col.dark}" stroke-width="2" stroke-linecap="round"/>`;
    }
  }
  return { svg: svgDoc(W, H, s, defs), w: W, h: H, ax: f1(cx), ay: f1(H - 6), r: R };
}

function treePine(seed, Ht, col = TREE_COLORS.pine) {
  const r = rng(seed);
  const W = Ht * 0.62 + 16, H = Ht + 36;
  const cx = W / 2;
  let s = trunkPath(cx, Ht - 20, H - 4, 14), defs = '';
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const ay = 6 + t * Ht * 0.19, by = ay + Ht * 0.36;
    const hw = ((t + 1.5) / (tiers + 0.5)) * (W / 2 - 6);
    const gid = id('pg');
    defs += `<linearGradient id="${gid}" x1="0" x2="1"><stop offset="0" stop-color="${col.light}"/><stop offset="0.5" stop-color="${col.light}"/><stop offset="0.5" stop-color="${col.base}"/><stop offset="1" stop-color="${col.base}"/></linearGradient>`;
    const d = `M${f1(cx)},${f1(ay)} Q${f1(cx + hw * 0.35)},${f1(ay + (by - ay) * 0.5)} ${f1(cx + hw)},${f1(by - 4)} Q${f1(cx + hw * 0.5)},${f1(by + 6)} ${f1(cx)},${f1(by)} Q${f1(cx - hw * 0.5)},${f1(by + 6)} ${f1(cx - hw)},${f1(by - 4)} Q${f1(cx - hw * 0.35)},${f1(ay + (by - ay) * 0.5)} ${f1(cx)},${f1(ay)} Z`;
    s += `<path d="${d}" fill="url(#${gid})" stroke="${OL}" stroke-width="${OLW}" stroke-linejoin="round"/>`;
    s += `<path d="M${f1(cx - hw * 0.7)},${f1(by - 4)} Q${f1(cx)},${f1(by + 2)} ${f1(cx + hw * 0.8)},${f1(by - 4)}" fill="none" stroke="${col.dark}" stroke-width="3" stroke-linecap="round"/>`;
    s += `<path d="M${f1(cx - 3)},${f1(ay + 8)} Q${f1(cx - hw * 0.25)},${f1(ay + (by - ay) * 0.5)} ${f1(cx - hw * 0.55)},${f1(by - 8)}" fill="none" stroke="${col.hl}" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`;
    if (r() < 2) s += '';
  }
  return { svg: svgDoc(W, H, s, defs), w: W, h: H, ax: f1(cx), ay: f1(H - 6), r: W * 0.36 };
}

// ======================= 소품 =======================
function iso4(ox, oy) {
  return (i, j, z = 0) => [ox + (i - j) * 64, oy + (i + j) * 32 - z];
}
function boxFaces(P, i, j, w, d, z0, z1, cl, cr, ct, extra = {}) {
  const L = [P(i, j + d, z0), P(i + w, j + d, z0), P(i + w, j + d, z1), P(i, j + d, z1)];
  const R = [P(i + w, j + d, z0), P(i + w, j, z0), P(i + w, j, z1), P(i + w, j + d, z1)];
  const T = [P(i, j, z1), P(i + w, j, z1), P(i + w, j + d, z1), P(i, j + d, z1)];
  return poly(L, cl) + (extra.l || '') + poly(R, cr) + (extra.r || '') + poly(T, ct) + (extra.t || '');
}

function well() {
  const W = 200, H = 230, cx = 100, by = 190, rx = 56, ry = 28, hgt = 46;
  let s = '';
  // 뒤 기둥
  for (const x of [cx - rx + 10, cx + rx - 10]) s += `<rect x="${x - 6}" y="60" width="12" height="${by - 80}" fill="#7a4a28" stroke="${OL}" stroke-width="${OLW}"/>`;
  // 몸통
  const r = rng(5);
  s += `<path d="M${cx - rx},${by - hgt} L${cx - rx},${by} A${rx},${ry} 0 0 0 ${cx + rx},${by} L${cx + rx},${by - hgt} Z" fill="#8d8a84" stroke="${OL}" stroke-width="${OLW}"/>`;
  for (let row = 0; row < 4; row++) {
    const y = by - hgt + 12 + row * 11;
    for (let k = 0; k < 7; k++) {
      const t0 = -1 + (k + (row % 2) * 0.5) / 3.5, t1 = t0 + 0.26;
      if (t0 < -1 || t1 > 1) continue;
      const x0 = cx + t0 * rx, x1 = cx + t1 * rx;
      const yy = y + Math.sqrt(1 - t0 * t0) * ry * 0.95;
      s += `<rect x="${f1(x0 + 1)}" y="${f1(yy - 10)}" width="${f1(x1 - x0 - 2)}" height="9" rx="3" fill="${shade('#8d8a84', (1.15 - (t0 + 1) * 0.3) * (0.9 + r() * 0.15))}" stroke="#55534f" stroke-width="1.5"/>`;
    }
  }
  s += `<ellipse cx="${cx}" cy="${by - hgt}" rx="${rx}" ry="${ry}" fill="#a3a09a" stroke="${OL}" stroke-width="${OLW}"/>`;
  s += `<ellipse cx="${cx}" cy="${by - hgt + 2}" rx="${rx - 12}" ry="${ry - 7}" fill="#1f3550" stroke="#55534f" stroke-width="2"/>`;
  s += `<ellipse cx="${cx - 10}" cy="${by - hgt}" rx="14" ry="4" fill="rgba(140,190,240,.5)"/>`;
  // 가로대, 밧줄, 두레박
  s += `<rect x="${cx - rx + 4}" y="64" width="${rx * 2 - 8}" height="10" rx="4" fill="#8d5d34" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<line x1="${cx + 8}" y1="74" x2="${cx + 8}" y2="104" stroke="#e0d0a8" stroke-width="2.5"/>`;
  s += `<path d="M${cx - 4},104 L${cx + 20},104 L${cx + 17},124 L${cx - 1},124 Z" fill="#9a6234" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/><line x1="${cx - 3}" y1="112" x2="${cx + 19}" y2="112" stroke="#5d5f66" stroke-width="2.5"/>`;
  // 앞 기둥 (가운데)
  // 지붕
  const P = iso4(cx, 52);
  const roof = '#d0623c';
  s += poly([P(-0.95, -0.95, 0), P(0.95, -0.95, 0), P(0.95, 0, 30), P(-0.95, 0, 30)], shade(roof, 0.6));
  s += poly([P(-0.95, 0.95, 0), P(0.95, 0.95, 0), P(0.95, 0, 30), P(-0.95, 0, 30)], roof);
  for (let t = 0.2; t < 1; t += 0.22) {
    const a = P(-0.95, 0.95 - t * 0.95, t * 30), b = P(0.95, 0.95 - t * 0.95, t * 30);
    s += `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${shade(roof, 0.65)}" stroke-width="2.5"/>`;
  }
  s += poly([P(0.95, 0.95, 0), P(0.95, -0.95, 0), P(0.95, 0, 30)], shade(roof, 0.5));
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: cx, ay: by + 20 };
}

function stall() {
  const W = 300, H = 250;
  const P = iso4(110, 170);
  let s = '';
  const post = (i, j) => { const b = P(i, j, 0), t = P(i, j, 130); return `<rect x="${f1(b[0] - 5)}" y="${f1(t[1])}" width="10" height="${f1(b[1] - t[1])}" fill="#8d5d34" stroke="${OL}" stroke-width="2.5"/>`; };
  s += post(0, 0) + post(2, 0);
  s += boxFaces(P, 0, 0.1, 2, 0.8, 0, 44, '#a8743f', '#86592f', '#c48c52', {
    l: [10, 22, 34].map((z) => `<polyline points="${pts(P(0, 0.9, z), P(2, 0.9, z))}" stroke="#7a4f2a" stroke-width="2" fill="none"/>`).join(''),
  });
  const goods = ['#e0412f', '#f08a24', '#f7d64a', '#86c94c', '#e0412f', '#f08a24'];
  goods.forEach((g, n) => {
    const [x, y] = P(0.3 + (n % 3) * 0.65, 0.3 + Math.floor(n / 3) * 0.38, 50);
    s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="13" ry="9" fill="${g}" stroke="${OL}" stroke-width="2.5"/><ellipse cx="${f1(x - 4)}" cy="${f1(y - 3)}" rx="4" ry="2.5" fill="rgba(255,255,255,.5)"/>`;
  });
  s += post(0, 1) + post(2, 1);
  // 차양
  const A = P(-0.05, -0.15, 134), eu = sub(A, P(2.1, -0.15, 134)), ev = sub(A, P(-0.05, 1.4, 96));
  const n = 8;
  for (let k = 0; k < n; k++) {
    const a = add(A, scl(eu, k / n)), b = add(A, scl(eu, (k + 1) / n));
    s += poly([a, b, add(b, ev), add(a, ev)], k % 2 ? '#f6f0e2' : '#d9473a', OL, 2);
  }
  for (let k = 0; k < n; k++) {
    const c = add(add(A, ev), scl(eu, (k + 0.5) / n));
    s += `<path d="M${f1(c[0] - 15)},${f1(c[1] - 7)} Q${f1(c[0] - 15)},${f1(c[1] + 12)} ${f1(c[0] + 1)},${f1(c[1] + 8)} Q${f1(c[0] + 15)},${f1(c[1] + 4)} ${f1(c[0] + 15)},${f1(c[1] - 14)}" fill="${k % 2 ? '#e4dccb' : '#b8362b'}" stroke="${OL}" stroke-width="2"/>`;
  }
  s += poly([A, add(A, eu), add(add(A, eu), ev), add(A, ev)], 'none');
  const a0 = P(0, 0);
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: a0[0], ay: a0[1] };
}

function campfire() {
  const W = 120, H = 70, cx = 60, cy = 40;
  let s = '';
  for (let k = 0; k < 9; k++) {
    const t = (k / 9) * Math.PI * 2;
    const x = cx + Math.cos(t) * 40, y = cy + Math.sin(t) * 18;
    s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="11" ry="8" fill="${shade('#8d8a84', 0.9 + Math.sin(t) * 0.15)}" stroke="${OL}" stroke-width="2.5"/>`;
  }
  s += `<ellipse cx="${cx}" cy="${cy}" rx="26" ry="11" fill="#2a1d14"/>`;
  s += `<rect x="${cx - 30}" y="${cy - 8}" width="60" height="11" rx="5" fill="#7a4a28" stroke="${OL}" stroke-width="2.5" transform="rotate(18 ${cx} ${cy})"/>`;
  s += `<rect x="${cx - 30}" y="${cy - 8}" width="60" height="11" rx="5" fill="#8d5d34" stroke="${OL}" stroke-width="2.5" transform="rotate(-18 ${cx} ${cy})"/>`;
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: cx, ay: cy + 22 };
}

function crate() {
  const W = 100, H = 100;
  const P = iso4(50, 34);
  const plank = (face) => face;
  let s = boxFaces(P, 0, 0, 0.6, 0.6, 0, 40, '#b07c46', '#8a5d34', '#c9945a', {
    l: `<polyline points="${pts(P(0, 0.6, 20), P(0.6, 0.6, 20))}" stroke="#6b4224" stroke-width="2.5" fill="none"/><polyline points="${pts(P(0, 0.6, 2), P(0.6, 0.6, 38))}" stroke="#6b4224" stroke-width="3" fill="none"/>`,
    r: `<polyline points="${pts(P(0.6, 0.6, 20), P(0.6, 0, 20))}" stroke="#5a3418" stroke-width="2.5" fill="none"/>`,
    t: `<polyline points="${pts(P(0.2, 0, 40), P(0.2, 0.6, 40))}" stroke="#8a5d34" stroke-width="2" fill="none"/><polyline points="${pts(P(0.4, 0, 40), P(0.4, 0.6, 40))}" stroke="#8a5d34" stroke-width="2" fill="none"/>`,
  });
  plank(s);
  const b = P(0.6, 0.6);
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: b[0], ay: b[1] };
}

function barrel() {
  const W = 70, H = 90, cx = 35, by = 78, rx = 24, ry = 11, hgt = 56;
  let s = `<path d="M${cx - rx},${by - hgt} Q${cx - rx - 5},${by - hgt / 2} ${cx - rx},${by} A${rx},${ry} 0 0 0 ${cx + rx},${by} Q${cx + rx + 5},${by - hgt / 2} ${cx + rx},${by - hgt} Z" fill="#a0683a" stroke="${OL}" stroke-width="${OLW}"/>`;
  s += `<path d="M${cx + 6},${by - hgt + 6} Q${cx + 22},${by - hgt / 2} ${cx + 8},${by + ry - 2}" fill="none" stroke="#7a4a28" stroke-width="8" opacity=".6"/>`;
  s += `<path d="M${cx - 14},${by - hgt + 8} Q${cx - 20},${by - hgt / 2} ${cx - 14},${by}" fill="none" stroke="#c48c52" stroke-width="4" opacity=".8"/>`;
  for (const t of [0.18, 0.82]) {
    const y = by - hgt * (1 - t);
    s += `<path d="M${cx - rx - 2},${f1(y)} A${rx + 2},${ry} 0 0 0 ${cx + rx + 2},${f1(y)}" fill="none" stroke="#4a4d55" stroke-width="5"/>`;
  }
  s += `<ellipse cx="${cx}" cy="${by - hgt}" rx="${rx}" ry="${ry}" fill="#8a5730" stroke="${OL}" stroke-width="${OLW}"/><ellipse cx="${cx}" cy="${by - hgt}" rx="${rx - 6}" ry="${ry - 3}" fill="none" stroke="#6b4224" stroke-width="2"/>`;
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: cx, ay: by + 6 };
}

function scarecrow(on) {
  const W = 110, H = 170, cx = 55;
  let s = `<rect x="${cx - 4}" y="70" width="8" height="94" fill="#8d5d34" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<rect x="10" y="84" width="90" height="10" rx="4" fill="#8d5d34" stroke="${OL}" stroke-width="2.5"/>`;
  s += `<path d="M${cx - 24},80 L${cx + 24},80 L${cx + 20},128 L${cx - 20},128 Z" fill="#f08a24" stroke="${OL}" stroke-width="${OLW}" stroke-linejoin="round"/>`;
  s += `<path d="M${cx - 26},82 L${cx - 44},88 L${cx - 44},100 L${cx - 24},96 Z M${cx + 26},82 L${cx + 44},88 L${cx + 44},100 L${cx + 24},96 Z" fill="#e0761a" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += `<rect x="${cx - 6}" y="96" width="12" height="10" rx="2" fill="#4a7fc0" stroke="${OL}" stroke-width="2"/>`;
  // 로봇 머리
  s += `<line x1="${cx}" y1="18" x2="${cx}" y2="34" stroke="${OL}" stroke-width="3"/>`;
  s += `<circle cx="${cx}" cy="14" r="7" fill="${on ? '#ffe066' : '#a03a2a'}" stroke="${OL}" stroke-width="2.5"/>`;
  if (on) s += `<circle cx="${cx}" cy="14" r="13" fill="rgba(255,230,100,.35)"/>`;
  s += `<rect x="${cx - 26}" y="32" width="52" height="42" rx="12" fill="#eef0f2" stroke="${OL}" stroke-width="${OLW}"/>`;
  s += `<rect x="${cx - 19}" y="40" width="38" height="24" rx="7" fill="#2a3340"/>`;
  for (const ex of [cx - 9, cx + 9]) s += `<ellipse cx="${ex}" cy="52" rx="5" ry="${on ? 6 : 2}" fill="${on ? '#6fd3ff' : '#5a6a7a'}"/>`;
  s += `<rect x="${cx - 30}" y="46" width="5" height="14" rx="2" fill="#c9ced4" stroke="${OL}" stroke-width="2"/><rect x="${cx + 25}" y="46" width="5" height="14" rx="2" fill="#c9ced4" stroke="${OL}" stroke-width="2"/>`;
  s += `<path d="M${cx - 20},36 Q${cx - 10},34 ${cx - 4},36" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: cx, ay: 162 };
}

// ======================= 농부 =======================
const SKIN = '#f4c7a0', SKIN_D = '#d99a72', HAT = '#efcb62', HAT_D = '#c99c34', SHIRT = '#4a86d0', SHIRT_D = '#33669f', PANTS = '#7a5434', BOOT = '#3b2a1a', HAIR = '#6a3f20';

function farmer(dir, frame) {
  const W = 80, H = 124, cx = 40;
  const sw = frame === 1 ? 1 : -1;
  let s = `<ellipse cx="${cx}" cy="118" rx="18" ry="5" fill="rgba(0,0,0,.25)"/>`;
  const st = `stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"`;
  if (dir === 'right') {
    // 다리 (앞뒤 교차)
    const legs = frame === 0 ? [[cx - 6, 0], [cx + 4, 0]] : [[cx - 10, -3], [cx + 8, 0]];
    for (const [x, lift] of legs) {
      s += `<rect x="${x - 5}" y="${86 + lift}" width="11" height="22" rx="4" fill="${PANTS}" ${st}/>`;
      s += `<path d="M${x - 6},${106 + lift} h16 q4,0 4,4 v3 h-20 z" fill="${BOOT}" ${st}/>`;
    }
    s += `<rect x="${cx - 14}" y="58" width="28" height="34" rx="9" fill="${SHIRT}" ${st}/>`;
    s += `<rect x="${cx - 4}" y="60" width="6" height="30" fill="${PANTS}"/>`;
    s += `<g transform="rotate(${sw * 18} ${cx} 64)"><rect x="${cx - 5}" y="62" width="11" height="24" rx="5" fill="${SHIRT_D}" ${st}/><circle cx="${cx + 0.5}" cy="88" r="5" fill="${SKIN}" ${st}/></g>`;
    s += `<circle cx="${cx + 2}" cy="40" r="19" fill="${SKIN}" ${st}/>`;
    s += `<path d="M${cx - 17},36 Q${cx - 14},50 ${cx - 6},54 Q${cx - 10},40 ${cx - 2},30 Z" fill="${HAIR}"/>`;
    s += `<ellipse cx="${cx + 11}" cy="40" rx="3" ry="4" fill="${OL}"/><circle cx="${cx + 12}" cy="38.5" r="1.2" fill="#fff"/>`;
    s += `<ellipse cx="${cx + 8}" cy="48" rx="4" ry="2.5" fill="#f29a9a" opacity=".6"/>`;
    s += `<path d="M${cx + 19},42 q4,2 0,5" fill="${SKIN}" stroke="${OL}" stroke-width="2"/>`;
    s += `<ellipse cx="${cx + 4}" cy="27" rx="30" ry="7" fill="${HAT}" ${st}/>`;
    s += `<path d="M${cx - 12},27 Q${cx - 12},6 ${cx + 4},6 Q${cx + 20},6 ${cx + 18},27 Z" fill="${HAT}" ${st}/>`;
    s += `<path d="M${cx - 12},22 L${cx + 18},22 L${cx + 18},27 L${cx - 12},27 Z" fill="#d9473a"/>`;
    s += `<path d="M${cx - 6},10 Q${cx + 4},6 ${cx + 12},10" stroke="${HAT_D}" stroke-width="2" fill="none"/>`;
  } else {
    const back = dir === 'up';
    const legs = frame === 0 ? [[cx - 8, 0], [cx + 8, 0]] : [[cx - 8, -4], [cx + 8, 0]];
    if (frame === 2) legs.reverse();
    for (const [x, lift] of legs) {
      s += `<rect x="${x - 6}" y="${86 + lift}" width="12" height="22" rx="4" fill="${PANTS}" ${st}/>`;
      s += `<rect x="${x - 7}" y="${104 + lift}" width="14" height="9" rx="3" fill="${BOOT}" ${st}/>`;
    }
    for (const side of [-1, 1]) {
      const a = side * (frame ? 12 * -side : 0);
      s += `<g transform="rotate(${a} ${cx + side * 15} 62)"><rect x="${cx + side * 17 - 6}" y="60" width="12" height="26" rx="5" fill="${SHIRT_D}" ${st}/><circle cx="${cx + side * 17}" cy="88" r="5.5" fill="${SKIN}" ${st}/></g>`;
    }
    s += `<rect x="${cx - 16}" y="56" width="32" height="36" rx="10" fill="${SHIRT}" ${st}/>`;
    if (!back) {
      s += `<path d="M${cx - 9},58 v32 M${cx + 9},58 v32" stroke="${PANTS}" stroke-width="5"/>`;
      s += `<rect x="${cx - 12}" y="76" width="24" height="16" rx="3" fill="${PANTS}"/>`;
      s += `<circle cx="${cx - 9}" cy="64" r="2.5" fill="#f2c94c"/><circle cx="${cx + 9}" cy="64" r="2.5" fill="#f2c94c"/>`;
    } else {
      s += `<path d="M${cx - 9},58 L${cx + 9},80 M${cx + 9},58 L${cx - 9},80" stroke="${PANTS}" stroke-width="5"/>`;
    }
    s += `<circle cx="${cx}" cy="40" r="20" fill="${back ? HAIR : SKIN}" ${st}/>`;
    if (!back) {
      s += `<path d="M${cx - 19},34 Q${cx - 18},26 ${cx - 8},25 L${cx + 8},25 Q${cx + 18},26 ${cx + 19},34 Q${cx + 8},30 ${cx},32 Q${cx - 8},30 ${cx - 19},34 Z" fill="${HAIR}"/>`;
      for (const ex of [cx - 7, cx + 7]) s += `<ellipse cx="${ex}" cy="41" rx="3" ry="4" fill="${OL}"/><circle cx="${ex + 1}" cy="39.5" r="1.2" fill="#fff"/>`;
      s += `<ellipse cx="${cx - 12}" cy="48" rx="4" ry="2.5" fill="#f29a9a" opacity=".6"/><ellipse cx="${cx + 12}" cy="48" rx="4" ry="2.5" fill="#f29a9a" opacity=".6"/>`;
      s += `<path d="M${cx - 4},49 Q${cx},53 ${cx + 4},49" stroke="${OL}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    } else {
      s += `<path d="M${cx - 10},50 Q${cx},56 ${cx + 10},50" stroke="${shade(HAIR, 0.7)}" stroke-width="2" fill="none"/>`;
    }
    s += `<ellipse cx="${cx}" cy="27" rx="32" ry="8" fill="${HAT}" ${st}/>`;
    s += `<path d="M${cx - 16},27 Q${cx - 16},5 ${cx},5 Q${cx + 16},5 ${cx + 16},27 Z" fill="${HAT}" ${st}/>`;
    s += `<path d="M${cx - 16},21 L${cx + 16},21 L${cx + 16},27 L${cx - 16},27 Z" fill="#d9473a"/>`;
    s += `<path d="M${cx - 8},10 Q${cx},6 ${cx + 8},10" stroke="${HAT_D}" stroke-width="2" fill="none"/>`;
    s += `<path d="M${cx - 26},29 Q${cx},34 ${cx + 26},29" stroke="${HAT_D}" stroke-width="2" fill="none"/>`;
  }
  return { svg: svgDoc(W, H, s), w: W, h: H, ax: cx, ay: 116 };
}


// ======================= 농부: 밀짚모자 쓴 Claude =======================
// 주황 네모 몸 + 세로로 긴 두 눈 + 양옆 짧은 팔 + 네 다리. 굵은 갈색 외곽선, 2~3단 셀 명암.
const CL = { ol: '#2a1a12', body: '#d97757', lite: '#f0a07c', shade: '#b4583c', rim: '#8f4a42', eye: '#1f1310', blush: '#f4a3a0' };
const STRAW = { base: '#e9c46a', lite: '#f8e0a0', dark: '#c4973f', deep: '#9c7330', band: '#d9473a', bandD: '#a83228' };
function clawd(dir, frame) {
  const W = 80, H = 124, cx = 40, ow = 3;
  const st = `stroke="${CL.ol}" stroke-width="${ow}" stroke-linejoin="round"`;
  const bob = frame === 1 ? -2 : 0;
  const side = dir === 'right';
  const back = dir === 'up';
  let s = `<ellipse cx="${cx}" cy="116" rx="${side ? 20 : 24}" ry="5.5" fill="rgba(0,0,0,.22)"/>`;
  const defs = [];
  // 다리
  const legs = side
    ? [[cx - 12, frame ? -3 : 0, frame ? -4 : 0, true], [cx + 8, 0, frame ? 4 : 0, false], [cx - 4, frame ? 0 : -3, 0, true], [cx + 15, frame ? -3 : 0, 0, false]]
    : [[cx - 18, frame ? -3 : 0, 0], [cx - 6, frame ? 0 : -3, 0], [cx + 6, frame ? -3 : 0, 0], [cx + 18, frame ? 0 : -3, 0]];
  for (const [x, lift, dx, far] of legs) {
    const fill = far ? CL.shade : CL.body;
    s += `<rect x="${x + (dx || 0) - 5}" y="${100 + lift}" width="10" height="${15}" rx="3" fill="${fill}" ${st}/>`;
    s += `<rect x="${x + (dx || 0) - 2.5}" y="${102 + lift}" width="3" height="9" rx="1.5" fill="${far ? CL.rim : CL.lite}" opacity=".7"/>`;
  }
  // 팔(뒤쪽)
  const armY = 74 + bob, swing = frame ? 3 : -3;
  const arm = (x, y, w, lite) => `<rect x="${x}" y="${y}" width="${w}" height="13" rx="4" fill="${lite ? CL.body : CL.shade}" ${st}/>` +
    `<rect x="${x + 2}" y="${y + 2}" width="${w - 5}" height="3" rx="1.5" fill="${lite ? CL.lite : CL.rim}" opacity=".8"/>`;
  if (side) s += arm(cx - 24, armY + swing, 9, false);
  // 몸통
  const bx = side ? cx - 20 : cx - 27, bw = side ? 40 : 54, by = 58 + bob, bh = 46;
  const clip = id('cb');
  defs.push(`<clipPath id="${clip}"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7"/></clipPath>`);
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="${CL.body}"/>`;
  s += `<g clip-path="url(#${clip})">`;
  // 셀 명암: 오른쪽·아래 그늘, 왼쪽 위 하이라이트(빛은 왼쪽 위)
  s += `<path d="M${bx + bw * 0.72},${by - 2} Q${bx + bw * 0.64},${by + bh * 0.55} ${bx + bw * 0.78},${by + bh + 2} L${bx + bw + 2},${by + bh + 2} L${bx + bw + 2},${by - 2} Z" fill="${CL.shade}"/>`;
  s += `<path d="M${bx - 2},${by + bh * 0.78} Q${bx + bw * 0.5},${by + bh * 0.9} ${bx + bw + 2},${by + bh * 0.74} L${bx + bw + 2},${by + bh + 2} L${bx - 2},${by + bh + 2} Z" fill="${CL.rim}" opacity=".55"/>`;
  s += `<path d="M${bx + 5},${by + 6} Q${bx + 6},${by + 3} ${bx + 12},${by + 3} L${bx + bw * 0.45},${by + 3}" stroke="${CL.lite}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  s += `<path d="M${bx + 5},${by + 10} L${bx + 5},${by + bh * 0.5}" stroke="${CL.lite}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>`;
  s += `</g>`;
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="none" ${st}/>`;
  // 얼굴
  if (!back) {
    const ey = by + 20, eyes = side ? [cx - 1, cx + 9] : [cx - 11, cx + 11];
    for (const ex of eyes) {
      s += `<rect x="${ex - 3.5}" y="${ey - 7}" width="7" height="14" rx="3.5" fill="${CL.eye}"/>`;
      s += `<circle cx="${ex - 1}" cy="${ey - 3.5}" r="1.6" fill="#fff"/>`;
    }
    const ch = side ? [cx + 13] : [cx - 18, cx + 18];
    for (const c of ch) s += `<ellipse cx="${c}" cy="${ey + 10}" rx="4.5" ry="2.6" fill="${CL.blush}" opacity=".75"/>`;
  } else {
    // 뒤: 모자 끈 매듭
    s += `<path d="M${cx - 3},${by + 4} q3,6 0,12 M${cx + 3},${by + 4} q-3,6 0,12" stroke="${STRAW.band}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  }
  // 팔(앞쪽)
  if (side) s += arm(cx + 17, armY + 4 - swing, 9, true);
  else { s += arm(cx - 34, armY + swing, 9, true); s += arm(cx + 25, armY - swing, 9, false); }
  // 밀짚모자
  const hy = by + 1, hx = side ? cx + 3 : cx, rx = side ? 33 : 36;
  const hc = id('hc');
  defs.push(`<clipPath id="${hc}"><ellipse cx="${hx}" cy="${hy}" rx="${rx}" ry="9"/></clipPath>`);
  s += `<ellipse cx="${hx}" cy="${hy}" rx="${rx}" ry="9" fill="${STRAW.base}" ${st}/>`;
  s += `<g clip-path="url(#${hc})">`;
  s += `<ellipse cx="${hx}" cy="${hy + 5}" rx="${rx}" ry="7" fill="${STRAW.dark}"/>`;
  for (let k = -5; k <= 5; k++) s += `<path d="M${hx + k * rx / 5.5},${hy - 9} L${hx + k * rx / 4.2},${hy + 9}" stroke="${STRAW.deep}" stroke-width="1" opacity=".35"/>`;
  s += `</g>`;
  // 모자 꼭대기
  const tw = 19, ty = hy - 25;
  const crown = `M${hx - tw},${hy - 1} Q${hx - tw - 1},${ty + 4} ${hx - tw + 6},${ty} Q${hx},${ty - 3} ${hx + tw - 6},${ty} Q${hx + tw + 1},${ty + 4} ${hx + tw},${hy - 1} Q${hx},${hy + 3} ${hx - tw},${hy - 1} Z`;
  const cc = id('cc');
  defs.push(`<clipPath id="${cc}"><path d="${crown}"/></clipPath>`);
  s += `<path d="${crown}" fill="${STRAW.base}"/>`;
  s += `<g clip-path="url(#${cc})">`;
  s += `<rect x="${hx + tw * 0.35}" y="${ty - 5}" width="${tw}" height="40" fill="${STRAW.dark}"/>`;
  s += `<path d="M${hx - tw + 5},${ty + 6} Q${hx - tw + 4},${ty + 2} ${hx - 6},${ty + 1}" stroke="${STRAW.lite}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  for (let k = 0; k < 4; k++) s += `<path d="M${hx - tw},${ty + 5 + k * 5} Q${hx},${ty + 2 + k * 5} ${hx + tw},${ty + 5 + k * 5}" stroke="${STRAW.deep}" stroke-width="1" fill="none" opacity=".35"/>`;
  s += `<rect x="${hx - tw - 2}" y="${hy - 8}" width="${tw * 2 + 4}" height="6" fill="${back ? STRAW.bandD : STRAW.band}"/>`;
  s += `<rect x="${hx + tw * 0.35}" y="${hy - 8}" width="${tw}" height="6" fill="${STRAW.bandD}"/>`;
  s += `</g>`;
  s += `<path d="${crown}" fill="none" ${st}/>`;
  // 챙 앞쪽 가장자리 하이라이트
  s += `<path d="M${hx - rx + 6},${hy + 3} Q${hx},${hy + 11} ${hx + rx - 6},${hy + 3}" stroke="${STRAW.lite}" stroke-width="2" fill="none" opacity=".8"/>`;
  return { svg: svgDoc(W, H, s, defs.join('')), w: W, h: H, ax: cx, ay: 116 };
}

// ======================= 작물 =======================
function leaf(x, y, len, ang, wid, col, dark = shade(col, 0.7)) {
  const rad = (ang * Math.PI) / 180;
  const ex = x + Math.cos(rad) * len, ey = y + Math.sin(rad) * len;
  const nx = -Math.sin(rad) * wid, ny = Math.cos(rad) * wid;
  const mx = (x + ex) / 2, my = (y + ey) / 2;
  return `<path d="M${f1(x)},${f1(y)} Q${f1(mx + nx)},${f1(my + ny)} ${f1(ex)},${f1(ey)} Q${f1(mx - nx)},${f1(my - ny)} ${f1(x)},${f1(y)} Z" fill="${col}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="M${f1(x)},${f1(y)} Q${f1(mx + nx * 0.2)},${f1(my + ny * 0.2)} ${f1(ex)},${f1(ey)}" fill="none" stroke="${dark}" stroke-width="1.5"/>`;
}
const G1 = '#5fae3a', G2 = '#3f8a2c', G3 = '#86cc4e';
const cropDoc = (W, H, s) => ({ svg: svgDoc(W, H, s), w: W, h: H, ax: W / 2, ay: H - 6 });
const mound = (cx, y) => `<ellipse cx="${cx}" cy="${y}" rx="18" ry="6" fill="#6b4226" stroke="${OL}" stroke-width="2"/><ellipse cx="${cx - 4}" cy="${y - 2}" rx="7" ry="2" fill="#8a5a34"/>`;

const STAGES = [
  (hint) => { const cx = 40; let s = mound(cx, 64); for (const [dx, dy] of [[-8, -1], [2, -3], [9, 0]]) s += `<ellipse cx="${cx + dx}" cy="${64 + dy}" rx="2.5" ry="1.8" fill="#f2e2b0" stroke="${OL}" stroke-width="1"/>`; return cropDoc(80, 76, s); },
  (hint) => { const cx = 40; let s = mound(cx, 64) + `<path d="M${cx},62 v-14" stroke="${G2}" stroke-width="3"/>` + leaf(cx, 50, 16, -150, 6, G3) + leaf(cx, 50, 16, -30, 6, G1); return cropDoc(80, 76, s); },
  (hint) => { const cx = 40; let s = mound(cx, 74) + `<path d="M${cx},72 v-28" stroke="${G2}" stroke-width="3.5"/>`; s += leaf(cx, 62, 22, -160, 8, G1) + leaf(cx, 62, 22, -20, 8, G1) + leaf(cx, 48, 18, -130, 7, G3) + leaf(cx, 48, 18, -50, 7, G3); return cropDoc(80, 86, s); },
  (hint) => {
    const cx = 44; let s = mound(cx, 86) + `<path d="M${cx},84 v-40" stroke="${G2}" stroke-width="4"/>`;
    s += leaf(cx, 74, 28, -165, 10, G1) + leaf(cx, 74, 28, -15, 10, G1) + leaf(cx, 60, 24, -140, 9, G3) + leaf(cx, 60, 24, -40, 9, G3) + leaf(cx, 48, 18, -100, 7, G3);
    for (const [dx, dy] of [[-14, 66], [12, 56], [0, 46]]) s += `<circle cx="${cx + dx}" cy="${dy}" r="5" fill="${hint}" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(88, 98, s);
  },
];

const READY = {
  carrot: () => {
    const cx = 44; let s = '';
    s += leaf(cx, 62, 34, -120, 9, G1) + leaf(cx, 62, 38, -90, 9, G3) + leaf(cx, 62, 34, -60, 9, G1) + leaf(cx, 62, 26, -150, 8, G3) + leaf(cx, 62, 26, -30, 8, G3);
    s += `<path d="M${cx - 16},64 Q${cx},56 ${cx + 16},64 L${cx + 6},90 Q${cx},96 ${cx - 6},90 Z" fill="#f08a24" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<path d="M${cx - 10},72 h8 M${cx + 3},78 h7 M${cx - 6},84 h6" stroke="#b9561a" stroke-width="2" stroke-linecap="round"/>`;
    s += `<path d="M${cx - 9},66 Q${cx - 5},62 ${cx - 1},65" stroke="#ffc07a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    s += `<ellipse cx="${cx}" cy="94" rx="20" ry="5" fill="#6b4226" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(88, 104, s);
  },
  tomato: () => {
    const cx = 48; let s = `<path d="M${cx},100 v-60" stroke="${G2}" stroke-width="5"/>`;
    for (const [x, y, a, l] of [[cx, 84, -160, 30], [cx, 84, -20, 30], [cx, 66, -150, 28], [cx, 66, -30, 28], [cx, 50, -120, 24], [cx, 50, -60, 24], [cx, 42, -90, 20]]) s += leaf(x, y, l, a, 11, a % 20 ? G1 : G3);
    for (const [dx, dy, rr] of [[-18, 76, 10], [16, 70, 11], [-6, 58, 9], [20, 90, 9], [-20, 94, 8]]) {
      s += `<circle cx="${cx + dx}" cy="${dy}" r="${rr}" fill="#e0412f" stroke="${OL}" stroke-width="2.5"/><ellipse cx="${cx + dx - rr * 0.35}" cy="${dy - rr * 0.35}" rx="${rr * 0.3}" ry="${rr * 0.2}" fill="rgba(255,255,255,.6)"/><path d="M${cx + dx - 4},${dy - rr + 1} l4,3 l4,-3" stroke="${G2}" stroke-width="2.5" fill="none"/>`;
    }
    return cropDoc(96, 108, s);
  },
  corn: () => {
    const cx = 44; let s = `<path d="M${cx},150 Q${cx - 2},90 ${cx},20" stroke="${G2}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    for (const [y, a, l] of [[130, -160, 40], [118, -20, 42], [96, -150, 36], [80, -30, 34], [56, -130, 28], [44, -60, 26]]) s += leaf(cx, y, l, a, 8, l > 34 ? G1 : G3);
    s += `<path d="M${cx + 4},98 Q${cx + 24},70 ${cx + 14},48 Q${cx + 2},62 ${cx + 4},98 Z" fill="#f7d64a" stroke="${OL}" stroke-width="2.5"/>`;
    for (let y = 56; y < 92; y += 7) s += `<path d="M${cx + 7},${y} q6,-1 10,-2" stroke="#c99a24" stroke-width="2" fill="none"/>`;
    s += `<path d="M${cx + 2},100 Q${cx + 8},70 ${cx + 10},54 Q${cx + 24},76 ${cx + 10},100 Z" fill="${G3}" stroke="${OL}" stroke-width="2.2" opacity=".95"/>`;
    s += `<path d="M${cx + 14},48 q4,-8 -2,-14 M${cx + 14},48 q8,-4 8,-12" stroke="#c96a2a" stroke-width="2" fill="none"/>`;
    s += `<path d="M${cx - 10},20 l10,-12 l10,12" stroke="#c99a24" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return cropDoc(88, 160, s);
  },
  strawberry: () => {
    const cx = 48; let s = '';
    for (const [a, l, c] of [[-170, 34, G1], [-10, 34, G1], [-140, 30, G3], [-40, 30, G3], [-110, 26, G1], [-70, 26, G1]]) s += leaf(cx, 66, l, a, 12, c);
    s += `<circle cx="${cx - 16}" cy="52" r="7" fill="#fffbe8" stroke="${OL}" stroke-width="2"/><circle cx="${cx - 16}" cy="52" r="2.5" fill="#f7d64a"/>`;
    for (const [dx, dy] of [[-22, 76], [18, 74], [-2, 82]]) {
      s += `<path d="M${cx + dx - 9},${dy - 4} Q${cx + dx},${dy - 9} ${cx + dx + 9},${dy - 4} Q${cx + dx + 8},${dy + 10} ${cx + dx},${dy + 14} Q${cx + dx - 8},${dy + 10} ${cx + dx - 9},${dy - 4} Z" fill="#e33a3a" stroke="${OL}" stroke-width="2.5"/>`;
      for (const [sx, sy] of [[-4, 0], [3, 2], [-1, 6], [4, 8]]) s += `<ellipse cx="${cx + dx + sx}" cy="${dy + sy}" rx="1" ry="1.4" fill="#ffe08a"/>`;
      s += `<path d="M${cx + dx - 7},${dy - 5} l4,-4 l3,3 l3,-3 l4,4" fill="${G1}" stroke="${OL}" stroke-width="1.5"/>`;
    }
    return cropDoc(96, 100, s);
  },
  pumpkin: () => {
    const cx = 48; let s = leaf(cx - 10, 60, 30, -160, 13, G1) + leaf(cx + 10, 58, 28, -25, 12, G3);
    s += `<ellipse cx="${cx}" cy="74" rx="38" ry="24" fill="#f08a24" stroke="${OL}" stroke-width="3"/>`;
    for (const dx of [-20, 0, 20]) s += `<path d="M${cx + dx},52 Q${cx + dx * 1.6},74 ${cx + dx},97" stroke="#c25e12" stroke-width="2.5" fill="none"/>`;
    s += `<ellipse cx="${cx - 18}" cy="64" rx="8" ry="5" fill="rgba(255,220,150,.55)"/>`;
    s += `<path d="M${cx - 3},54 Q${cx - 4},40 ${cx + 6},34" stroke="#6b4a2b" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${cx + 6},40 q10,-6 14,4" stroke="${G2}" stroke-width="2.5" fill="none"/>`;
    return cropDoc(96, 106, s);
  },
  watermelon: () => {
    const cx = 48; let s = leaf(cx - 22, 58, 26, -150, 11, G1) + leaf(cx + 20, 56, 26, -30, 11, G3);
    s += `<ellipse cx="${cx}" cy="76" rx="40" ry="22" fill="#4f9e36" stroke="${OL}" stroke-width="3"/>`;
    for (const dx of [-26, -12, 2, 16, 30]) s += `<path d="M${cx + dx},55 Q${cx + dx + 8},76 ${cx + dx},97" stroke="#2f6a2a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += `<ellipse cx="${cx}" cy="76" rx="40" ry="22" fill="none" stroke="${OL}" stroke-width="3"/>`;
    s += `<ellipse cx="${cx - 18}" cy="66" rx="10" ry="5" fill="rgba(220,255,200,.45)"/>`;
    s += `<path d="M${cx + 30},62 q10,-8 4,-16" stroke="${G2}" stroke-width="2.5" fill="none"/>`;
    return cropDoc(96, 104, s);
  },
};
const HINT = { carrot: '#f08a24', tomato: '#e0412f', corn: '#f7d64a', strawberry: '#fffbe8', pumpkin: '#f08a24', watermelon: '#86c94c' };

// ======================= 아이콘 =======================
const ICONS = {
  coin: `<circle cx="32" cy="32" r="26" fill="#f2b632" stroke="${OL}" stroke-width="4"/><circle cx="32" cy="32" r="18" fill="#ffd24a" stroke="#c98a1a" stroke-width="3"/><path d="M26,24 v16 M32,22 v20 M38,24 v16" stroke="#c98a1a" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="20" rx="6" ry="3" fill="rgba(255,255,255,.6)"/>`,
  sun: [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M32,32 l-5,-26 l10,0 z" fill="#ffb42a" stroke="${OL}" stroke-width="3" stroke-linejoin="round" transform="rotate(${a} 32 32)"/>`).join('') + `<circle cx="32" cy="32" r="16" fill="#ffd84a" stroke="${OL}" stroke-width="4"/><ellipse cx="27" cy="26" rx="5" ry="3" fill="rgba(255,255,255,.6)"/>`,
  water: `<path d="M32,6 Q50,30 50,40 A18,18 0 0 1 14,40 Q14,30 32,6 Z" fill="#4aa3e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M22,40 q0,8 8,11" stroke="#bfe4ff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  fert: `<rect x="24" y="4" width="16" height="10" rx="3" fill="#c9a06a" stroke="${OL}" stroke-width="3.5"/><path d="M26,14 h12 v8 q12,6 12,18 v14 q0,6 -6,6 h-24 q-6,0 -6,-6 v-14 q0,-12 12,-18 z" fill="#6fc24a" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><rect x="18" y="38" width="28" height="14" rx="3" fill="#fffbe8" stroke="${OL}" stroke-width="2.5"/><path d="M26,45 h12 M32,41 v8" stroke="#3f8a2c" stroke-width="3" stroke-linecap="round"/><path d="M20,30 q2,-6 8,-8" stroke="#b9f08a" stroke-width="3" fill="none" stroke-linecap="round"/>`,
};

// ======================= 출력 =======================
const sprites = {};
const put = (name, spr) => (sprites[name] = spr);

const houseOpt = { w: 4, d: 3, wallH: 30, roofH: 26, wall: '#efe3c4', roof: '#d0623c', chimney: true, door: 128, leftWindows: [40, 216], rightWindows: [96], seed: 3 };
const barnOpt = { w: 4, d: 3, wallH: 32, roofH: 24, wall: '#9a968f', roof: '#3f74b8', stone: true, door: 128, bigDoor: true, leftWindows: [36, 220], rightWindows: [52, 140], seed: 4 };
put('house', building(houseOpt));
put('house-night', building({ ...houseOpt, night: true }));
put('barn', building(barnOpt));
put('barn-night', building({ ...barnOpt, night: true }));

for (let k = 0; k < 4; k++) put(`tree-round-${k}`, treeRound(100 + k, 48 + (k % 2) * 10, k % 2 ? TREE_COLORS.lime : TREE_COLORS.green));
for (let k = 0; k < 3; k++) put(`tree-pine-${k}`, treePine(200 + k, 140 + k * 14));
put('tree-orange', treeRound(300, 52, TREE_COLORS.orange));
put('tree-yellow', treeRound(301, 44, TREE_COLORS.yellow));
put('bush', treeRound(302, 26, TREE_COLORS.lime, false));

put('well', well());
put('stall', stall());
put('campfire', campfire());
put('crate', crate());
put('barrel', barrel());
put('scarecrow-on', scarecrow(true));
put('scarecrow-off', scarecrow(false));

for (const dir of ['down', 'up', 'right']) for (const fr of [0, 1]) put(`farmer-${dir}-${fr}`, clawd(dir, fr));

for (const crop of Object.keys(READY)) {
  STAGES.forEach((fn, i) => put(`crop-${crop}-${i}`, fn(HINT[crop])));
  put(`crop-${crop}-4`, READY[crop]());
}

fs.mkdirSync(OUT, { recursive: true });
const meta = { scale: S, sprites: {} };
for (const [name, spr] of Object.entries(sprites)) {
  fs.writeFileSync(path.join(OUT, `${name}.svg`), spr.svg);
  const { svg, ...m } = spr;
  meta.sprites[name] = m;
}
for (const [name, body] of Object.entries(ICONS)) fs.writeFileSync(path.join(OUT, `icon-${name}.svg`), svgDoc(64, 64, body));
fs.writeFileSync(path.join(OUT, 'sprites.json'), JSON.stringify(meta, null, 1));
console.log(`${Object.keys(sprites).length} sprites + ${Object.keys(ICONS).length} icons → ${OUT}`);
