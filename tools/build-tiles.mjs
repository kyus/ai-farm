// 아이소메트릭 바닥 타일을 깔끔한 카툰풍 SVG 로 생성한다.
//   node tools/build-tiles.mjs  →  public/assets/tiles/*.svg
// 타일 윗면은 128×64 마름모, 두께 14px. 왼쪽 위에서 빛이 온다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/tiles');
const TW = 128, TH = 64, DEPTH = 14, PAD = 2;
const SW = TW + PAD * 2, SH = TH + DEPTH + PAD * 2;
const OUTLINE = '#1d1a17';

// 윗면 좌표 (u: 위→오른쪽 모서리 방향, v: 위→왼쪽 모서리 방향, 0..1)
const P = (u, v) => [PAD + TW / 2 + (TW / 2) * u - (TW / 2) * v, PAD + (TH / 2) * u + (TH / 2) * v];
const T = P(0, 0), R = P(1, 0), B = P(1, 1), L = P(0, 1);
const down = ([x, y], d = DEPTH) => [x, y + d];
const pts = (...ps) => ps.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const poly = (ps, fill, extra = '') => `<polygon points="${pts(...ps)}" fill="${fill}" ${extra}/>`;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 공통 틀: 옆면 + 윗면 + 베벨 + 외곽선
function tile({ id, top, topLight, topDark, side, sideDark, bevel = 0.07, body = '', sideDeco = '', defs = '', depth = DEPTH, noBevel = false }) {
  const e = bevel;
  const Ld = down(L, depth), Bd = down(B, depth), Rd = down(R, depth);
  const grad = `<linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${topLight}"/><stop offset="1" stop-color="${top}"/></linearGradient>`;
  const inner = [P(e, e), P(1 - e, e), P(1 - e, 1 - e), P(e, 1 - e)];
  const bevels = noBevel ? '' : [
    poly([T, P(e, e), P(e, 1 - e), L], shadeHex(topLight, 1.18)),           // 왼쪽 위 모서리: 가장 밝게
    poly([T, R, P(1 - e, e), P(e, e)], shadeHex(topLight, 1.08)),           // 오른쪽 위 모서리
    poly([R, B, P(1 - e, 1 - e), P(1 - e, e)], shadeHex(topDark, 0.82)),    // 오른쪽 아래: 가장 어둡게
    poly([L, P(e, 1 - e), P(1 - e, 1 - e), B], shadeHex(topDark, 0.95)),    // 왼쪽 아래
  ].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">
  <defs>${grad}
    <clipPath id="${id}-top"><polygon points="${pts(...(noBevel ? [T, R, B, L] : inner))}"/></clipPath>
    <clipPath id="${id}-sides"><polygon points="${pts(L, B, R, Rd, Bd, Ld)}"/></clipPath>${defs}
  </defs>
  ${poly([L, B, Bd, Ld], side)}
  ${poly([B, R, Rd, Bd], sideDark)}
  <g clip-path="url(#${id}-sides)">${sideDeco}</g>
  ${poly([T, R, B, L], `url(#${id}-g)`)}
  ${bevels}
  <g clip-path="url(#${id}-top)">${body}</g>
  <polyline points="${pts(L, B, R)}" fill="none" stroke="${OUTLINE}" stroke-opacity=".45" stroke-width="1"/>
  <polygon points="${pts(T, R, Rd, Bd, Ld, L)}" fill="none" stroke="${OUTLINE}" stroke-width="2" stroke-linejoin="round"/>
</svg>`;
}

function shadeHex(h, k) {
  const c = [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ---------------- 디테일 ----------------
function crack(r, len = 4) {
  let u = 0.15 + r() * 0.7, v = 0.15 + r() * 0.7;
  const a = r() * Math.PI * 2;
  const ps = [P(u, v)];
  for (let k = 0; k < len; k++) {
    const ang = a + (r() - 0.5) * 1.4;
    u += Math.cos(ang) * 0.09; v += Math.sin(ang) * 0.09;
    ps.push(P(u, v));
  }
  const branch = ps[Math.floor(ps.length / 2)];
  const b2 = [branch[0] + (r() - 0.5) * 14, branch[1] + (r() - 0.2) * 7];
  const line = (o, col, w) =>
    `<polyline points="${pts(...ps.map(([x, y]) => [x + o, y + o]))}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<polyline points="${pts([branch[0] + o, branch[1] + o], [b2[0] + o, b2[1] + o])}" fill="none" stroke="${col}" stroke-width="${w * 0.8}" stroke-linecap="round"/>`;
  return line(1, 'rgba(255,255,255,.14)', 1.2) + line(0, 'rgba(10,10,15,.55)', 1.4);
}

function pebble(r, cols) {
  const [x, y] = P(0.12 + r() * 0.76, 0.12 + r() * 0.76);
  const rx = 2.5 + r() * 3.5, ry = rx * 0.62;
  const c = cols[Math.floor(r() * cols.length)];
  return `<ellipse cx="${x}" cy="${y + 1}" rx="${rx}" ry="${ry}" fill="rgba(40,25,10,.35)"/>` +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="rgba(40,28,18,.8)" stroke-width="1"/>` +
    `<ellipse cx="${x - rx * 0.3}" cy="${y - ry * 0.35}" rx="${rx * 0.4}" ry="${ry * 0.3}" fill="rgba(255,255,255,.45)"/>`;
}

function tuft(r, dark, light) {
  const [x, y] = P(0.1 + r() * 0.8, 0.1 + r() * 0.8);
  const s = 0.8 + r() * 0.6;
  const blade = (dx, h, lean) => `M${x + dx},${y} q${lean * s},${-h * s * 0.6} ${lean * 1.6 * s},${-h * s} q${-lean * 0.4 * s},${h * s * 0.55} ${-lean * 0.2 * s + 2.2},${h * s}z`;
  return `<path d="${blade(-3, 7, -2)} ${blade(0, 9, 0.5)} ${blade(3, 6.5, 2.2)}" fill="${dark}"/>` +
    `<path d="M${x - 0.5},${y - 1} q0.3,-3 0.8,-6.5" stroke="${light}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
}

function blob(r, col, sz = 1) {
  const [x, y] = P(0.15 + r() * 0.7, 0.15 + r() * 0.7);
  const rx = (6 + r() * 9) * sz;
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.5}" fill="${col}"/>`;
}

// 옆면 장식
const sideLines = (col, ys = [0.5]) => ys.map((t) => {
  const d = DEPTH * t;
  return `<polyline points="${pts(down(L, d), down(B, d), down(R, d))}" fill="none" stroke="${col}" stroke-width="1"/>`;
}).join('');

function grassLip(r, col, colDark) {
  // 옆면 위쪽으로 잔디가 살짝 늘어진 물결 테두리
  let d = `M${L[0]},${L[1]} `;
  const seg = 14;
  for (const [a, b] of [[L, B], [B, R]]) {
    for (let k = 1; k <= seg; k++) {
      const t = k / seg, tm = (k - 0.5) / seg;
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      const xm = a[0] + (b[0] - a[0]) * tm, ym = a[1] + (b[1] - a[1]) * tm;
      d += `Q${xm.toFixed(1)},${(ym + 4 + r() * 3).toFixed(1)} ${x.toFixed(1)},${(y + 1.5).toFixed(1)} `;
    }
  }
  d += `L${R[0]},${R[1] - 2} L${T[0]},${T[1]} Z`;
  return `<path d="${d}" fill="${colDark}"/><path d="${d}" fill="${col}" transform="translate(0,-1.5)"/>`;
}

// ---------------- 타일 정의 ----------------
const tiles = {};

tiles['stone'] = (() => {
  const r = rng(11);
  return tile({
    id: 'stone', top: '#474c56', topLight: '#5a606b', topDark: '#3e434c', side: '#363a42', sideDark: '#2a2d33',
    body: crack(r, 5) + crack(r, 3),
    sideDeco: sideLines('rgba(255,255,255,.08)'),
  });
})();

tiles['stone-quad'] = (() => {
  // 한 타일을 2×2 작은 판석으로
  const r = rng(12);
  let body = '';
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
    const u0 = a / 2, v0 = b / 2, e = 0.035;
    const k = 0.9 + r() * 0.2;
    body += poly([P(u0, v0), P(u0 + 0.5, v0), P(u0 + 0.5, v0 + 0.5), P(u0, v0 + 0.5)], shadeHex('#4c515b', k));
    body += poly([P(u0, v0), P(u0 + 0.5, v0), P(u0 + 0.5 - e, v0 + e), P(u0 + e, v0 + e)], 'rgba(255,255,255,.12)');
    body += poly([P(u0, v0), P(u0 + e, v0 + e), P(u0 + e, v0 + 0.5 - e), P(u0, v0 + 0.5)], 'rgba(255,255,255,.16)');
    body += poly([P(u0 + 0.5, v0), P(u0 + 0.5, v0 + 0.5), P(u0 + 0.5 - e, v0 + 0.5 - e), P(u0 + 0.5 - e, v0 + e)], 'rgba(0,0,0,.25)');
    body += poly([P(u0, v0 + 0.5), P(u0 + e, v0 + 0.5 - e), P(u0 + 0.5 - e, v0 + 0.5 - e), P(u0 + 0.5, v0 + 0.5)], 'rgba(0,0,0,.18)');
  }
  body += `<polyline points="${pts(P(0.5, 0), P(0.5, 1))}" stroke="#23262c" stroke-width="1.5"/><polyline points="${pts(P(0, 0.5), P(1, 0.5))}" stroke="#23262c" stroke-width="1.5"/>`;
  body += crack(r, 3);
  return tile({ id: 'stone-quad', top: '#474c56', topLight: '#5a606b', topDark: '#3e434c', side: '#363a42', sideDark: '#2a2d33', body, sideDeco: sideLines('rgba(255,255,255,.08)') });
})();

tiles['grass'] = (() => {
  const r = rng(21);
  let body = '';
  for (let k = 0; k < 5; k++) body += blob(r, 'rgba(160,220,90,.35)');
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(40,100,30,.18)', 0.8);
  for (let k = 0; k < 9; k++) body += tuft(r, '#3f8a2c', '#a8e070');
  return tile({
    id: 'grass', top: '#6db441', topLight: '#86c852', topDark: '#5a9e36', side: '#8a5a34', sideDark: '#6b4426', bevel: 0.05,
    body, sideDeco: grassLip(r, '#5a9e36', '#3d7a26') + sideLines('rgba(0,0,0,.18)', [0.8]),
  });
})();

tiles['grass-flowers'] = (() => {
  const r = rng(22);
  let body = '';
  for (let k = 0; k < 5; k++) body += blob(r, 'rgba(160,220,90,.35)');
  for (let k = 0; k < 6; k++) body += tuft(r, '#3f8a2c', '#a8e070');
  const cols = ['#fff7e0', '#ffd84a', '#ff8fb0'];
  for (let k = 0; k < 7; k++) {
    const [x, y] = P(0.15 + r() * 0.7, 0.15 + r() * 0.7);
    const c = cols[k % 3];
    body += `<g transform="translate(${x},${y})"><path d="M0,0 v-5" stroke="#3f8a2c" stroke-width="1.2"/>` +
      [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${(Math.cos((a * Math.PI) / 180) * 2.2).toFixed(2)}" cy="${(-6 + Math.sin((a * Math.PI) / 180) * 1.3).toFixed(2)}" rx="1.6" ry="1.1" fill="${c}" stroke="rgba(60,40,20,.5)" stroke-width=".5"/>`).join('') +
      `<circle cx="0" cy="-6" r="1" fill="#e8a020"/></g>`;
  }
  return tile({
    id: 'grass-flowers', top: '#6db441', topLight: '#86c852', topDark: '#5a9e36', side: '#8a5a34', sideDark: '#6b4426', bevel: 0.05,
    body, sideDeco: grassLip(r, '#5a9e36', '#3d7a26') + sideLines('rgba(0,0,0,.18)', [0.8]),
  });
})();

tiles['path'] = (() => {
  const r = rng(31);
  let body = '';
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(120,80,40,.16)');
  for (let k = 0; k < 3; k++) body += blob(r, 'rgba(255,240,200,.18)', 0.7);
  for (let k = 0; k < 7; k++) body += pebble(r, ['#b6a58e', '#9d8f7e', '#cbbda5']);
  body += crack(r, 3).replaceAll('rgba(10,10,15,.55)', 'rgba(90,55,25,.6)');
  return tile({ id: 'path', top: '#c69660', topLight: '#d8ac72', topDark: '#b58552', side: '#8f6238', sideDark: '#734c2a', bevel: 0.05, body, sideDeco: sideLines('rgba(0,0,0,.15)', [0.45, 0.8]) });
})();

function soilTile(id, wet) {
  const r = rng(wet ? 42 : 41);
  const base = wet ? '#4f3220' : '#7a4c2b';
  let body = '';
  const rows = 4;
  for (let k = 0; k < rows; k++) {
    const v0 = (k + 0.15) / rows, v1 = (k + 0.85) / rows, vm = (v0 + v1) / 2;
    body += poly([P(0, v0), P(1, v0), P(1, vm), P(0, vm)], shadeHex(base, 1.32));
    body += poly([P(0, vm), P(1, vm), P(1, v1), P(0, v1)], shadeHex(base, 1.05));
    body += `<polyline points="${pts(P(0, v0), P(1, v0))}" stroke="${shadeHex(base, 1.55)}" stroke-width="1"/>`;
    body += `<polyline points="${pts(P(0, v1), P(1, v1))}" stroke="${shadeHex(base, 0.6)}" stroke-width="1.5"/>`;
  }
  for (let k = 0; k < 10; k++) {
    const [x, y] = P(r(), r());
    body += `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="0.9" fill="${shadeHex(base, 1.6)}"/>`;
  }
  if (wet) for (let k = 0; k < 6; k++) {
    const [x, y] = P(0.1 + r() * 0.8, 0.1 + r() * 0.8);
    body += `<ellipse cx="${x}" cy="${y}" rx="${3 + r() * 3}" ry="1.2" fill="rgba(170,210,255,.35)"/>`;
  }
  return tile({ id, top: base, topLight: shadeHex(base, 1.12), topDark: shadeHex(base, 0.9), side: wet ? '#3d2616' : '#5e3a20', sideDark: wet ? '#2e1c10' : '#4a2d18', bevel: 0.06, body, sideDeco: sideLines('rgba(0,0,0,.2)', [0.5]) });
}
tiles['soil'] = soilTile('soil', false);
tiles['soil-wet'] = soilTile('soil-wet', true);

tiles['water'] = (() => {
  const r = rng(51);
  let body = '';
  // 물결 무늬: 마름모 방향으로 눌린 곡선 그물
  for (let k = 0; k < 22; k++) {
    const [x, y] = P(r() * 1.1 - 0.05, r() * 1.1 - 0.05);
    const w = 8 + r() * 12;
    body += `<path d="M${x - w},${y} q${w / 2},${-3 - r() * 2} ${w},0 t${w},0" fill="none" stroke="rgba(150,210,255,.55)" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  for (let k = 0; k < 6; k++) {
    const [x, y] = P(0.1 + r() * 0.8, 0.1 + r() * 0.8);
    body += `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1" fill="rgba(255,255,255,.75)"/>`;
  }
  return tile({
    id: 'water', top: '#2a68ad', topLight: '#3a82c6', topDark: '#235c9a', side: '#1d4f86', sideDark: '#163f6d', bevel: 0.04,
    body, sideDeco: sideLines('rgba(150,210,255,.25)', [0.3]),
  });
})();

tiles['sand'] = (() => {
  const r = rng(61);
  let body = '';
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(255,250,220,.25)');
  for (let k = 0; k < 30; k++) {
    const [x, y] = P(r(), r());
    body += `<circle cx="${x}" cy="${y}" r=".7" fill="rgba(140,110,60,.55)"/>`;
  }
  for (let k = 0; k < 3; k++) body += pebble(r, ['#e8dcc0', '#cfc0a0']);
  return tile({ id: 'sand', top: '#dcc08a', topLight: '#ead19c', topDark: '#cdb07a', side: '#b08f5c', sideDark: '#927448', bevel: 0.05, body, sideDeco: sideLines('rgba(0,0,0,.12)', [0.5]) });
})();

// ---------------- 이음매 없는(flat) 변형 ----------------
// 게임 바닥용: 외곽선·베벨·옆면 없이 윗면만. 이웃 타일과 자연스럽게 이어진다.
// 경계선은 게임 렌더러가 지형 종류가 바뀌는 곳에만 그린다.
// 낙엽: 흙 위에 주황·빨강·노랑·갈색 잎이 흩어져 겹쳐 있음 (잎은 바닥에 눕혀 세로로 납작하게)
const LEAF_COLS = ['#e07a2c', '#c9501f', '#f0b43a', '#a8582a', '#d9902f', '#b8402a', '#e8a33a'];
function leaf(r, x, y, sz) {
  const col = LEAF_COLS[Math.floor(r() * LEAF_COLS.length)], a = r() * 360, L = (7 + r() * 4.5) * sz, W = L * (0.45 + r() * 0.2);
  const dark = shadeHex(col, 0.68);
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(1,.58) rotate(${a.toFixed(0)})">` +
    `<path d="M0,${-L} Q${W},${-L * 0.2} 0,${L} Q${-W},${-L * 0.2} 0,${-L}z" fill="${col}" stroke="${dark}" stroke-width=".7"/>` +
    `<path d="M0,${-L * 0.8} L0,${L * 1.25}" stroke="${dark}" stroke-width=".7" stroke-linecap="round"/></g>`;
}
function leavesBody(r) {
  let body = '';
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(90,55,25,.18)');
  // 아래층은 어둡고 바랜 잎, 위층은 선명한 잎이 바닥을 거의 덮음
  for (let k = 0; k < 26; k++) { const [x, y] = P(r() * 1.1 - 0.05, r() * 1.1 - 0.05); body += `<g opacity=".55">${leaf(r, x, y, 0.8 + r() * 0.4)}</g>`; }
  for (let k = 0; k < 30; k++) { const [x, y] = P(r() * 1.1 - 0.05, r() * 1.1 - 0.05); body += leaf(r, x, y, 0.75 + r() * 0.45); }
  return body;
}
const LEAF_VARIANTS = 3;
for (let v = 0; v < LEAF_VARIANTS; v++) {
  tiles[v ? `leaves-${v}` : 'leaves'] = tile({ id: v ? `leaves-${v}` : 'leaves', top: '#8e6436', topLight: '#a0743f', topDark: '#7a552d', side: '#7a5530', sideDark: '#5f4024', bevel: 0.05,
    body: leavesBody(rng(4100 + v * 29)), sideDeco: sideLines('rgba(0,0,0,.15)', [0.45, 0.8]) });
}

function flatTile(id, color, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">
  <defs><clipPath id="${id}-c"><polygon points="${pts(T, R, B, L)}"/></clipPath></defs>
  <polygon points="${pts(T, R, B, L)}" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>
  <g clip-path="url(#${id}-c)">${body}</g>
</svg>`;
}

function grassBody(r, flowers) {
  let body = '';
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(160,220,90,.3)');
  for (let k = 0; k < 3; k++) body += blob(r, 'rgba(40,100,30,.14)', 0.8);
  for (let k = 0; k < (flowers ? 5 : 8); k++) body += tuft(r, '#3f8a2c', '#a8e070');
  if (flowers) {
    const cols = ['#fff7e0', '#ffd84a', '#ff8fb0'];
    for (let k = 0; k < 6; k++) {
      const [x, y] = P(0.18 + r() * 0.64, 0.18 + r() * 0.64);
      body += `<g transform="translate(${x},${y})"><path d="M0,0 v-5" stroke="#3f8a2c" stroke-width="1.2"/>` +
        [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${(Math.cos((a * Math.PI) / 180) * 2.2).toFixed(2)}" cy="${(-6 + Math.sin((a * Math.PI) / 180) * 1.3).toFixed(2)}" rx="1.6" ry="1.1" fill="${cols[k % 3]}" stroke="rgba(60,40,20,.5)" stroke-width=".5"/>`).join('') +
        `<circle cx="0" cy="-6" r="1" fill="#e8a020"/></g>`;
    }
  }
  return body;
}
function pathBody(r) {
  let body = '';
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(120,80,40,.14)');
  for (let k = 0; k < 3; k++) body += blob(r, 'rgba(255,240,200,.16)', 0.7);
  for (let k = 0; k < 5; k++) body += pebble(r, ['#b6a58e', '#9d8f7e', '#cbbda5']);
  if (r() < 0.6) body += crack(r, 3).replaceAll('rgba(10,10,15,.55)', 'rgba(90,55,25,.5)');
  return body;
}
function sandBody(r) {
  let body = '';
  for (let k = 0; k < 4; k++) body += blob(r, 'rgba(255,250,220,.22)');
  for (let k = 0; k < 26; k++) { const [x, y] = P(r(), r()); body += `<circle cx="${x}" cy="${y}" r=".7" fill="rgba(140,110,60,.5)"/>`; }
  for (let k = 0; k < 2; k++) body += pebble(r, ['#e8dcc0', '#cfc0a0']);
  return body;
}
function waterBody(r) {
  let body = '';
  for (let k = 0; k < 20; k++) {
    const [x, y] = P(r() * 1.2 - 0.1, r() * 1.2 - 0.1);
    const w = 8 + r() * 12;
    body += `<path d="M${x - w},${y} q${w / 2},${-3 - r() * 2} ${w},0 t${w},0" fill="none" stroke="rgba(150,210,255,.5)" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  for (let k = 0; k < 4; k++) { const [x, y] = P(0.1 + r() * 0.8, 0.1 + r() * 0.8); body += `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1" fill="rgba(255,255,255,.7)"/>`; }
  return body;
}

const FLAT = { leaves: ['#8e6436', leavesBody, 3], grass: ['#6db441', (r) => grassBody(r, false), 3], 'grass-flowers': ['#6db441', (r) => grassBody(r, true), 2], path: ['#c69660', pathBody, 3], sand: ['#dcc08a', sandBody, 2], water: ['#2a68ad', waterBody, 3] };
const flatVariants = {};
for (const [name, [color, bodyFn, count]] of Object.entries(FLAT)) {
  flatVariants[name] = count;
  for (let v = 0; v < count; v++) tiles[`${name}-flat-${v}`] = flatTile(`${name}-flat-${v}`, color, bodyFn(rng(1000 + v * 17 + name.length * 131)));
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, svg] of Object.entries(tiles)) fs.writeFileSync(path.join(OUT, `${name}.svg`), svg);
fs.writeFileSync(path.join(OUT, 'tiles.json'), JSON.stringify({ tileWidth: TW, tileHeight: TH, depth: DEPTH, pad: PAD, flatVariants, tiles: Object.keys(tiles) }, null, 2));
console.log(`${Object.keys(tiles).length} tiles → ${OUT}`);
