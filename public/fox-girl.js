// 🦊♨️ 구미호 온천: 여우인 채로 온천 둘레 돌을 통통 밟고 바위로 → 바위 위에서 펑 하고 여자아이로 변신(짠! → 어? 귀가…) → 그 자리에 앉아 족욕(물장구·스르르·꾸벅) → 구슬을 쥐고 다시 여우로 → 폴짝 내려옴.
// 졸면 꼬리 아홉이 등 뒤에서 스멀스멀 기어 나오다 뿅 터지고, 깜짝 놀라 깸. 시트(gumiho-bath, 4×8)
//   0~7 변신: 웅크림 · 발돋움 · 짠! · 뿌듯 · 어? · 귀 끝을 만져 봄 · 두 귀를 꾹 · 들킴 / 8~15 물장구: 준비 · 다리 뒤로 · 앞발 위 · 앞발 내림 · 뒷발 위로 · 앞발 다시 위로 · 두 발 번쩍 · 내려놓음
//   16 앉음 · 17 지그시 · 18 꾸벅(꼬리 아홉) · 19 깜짝 · 20 구슬 · 21~24 놀란 채 두리번 (왼쪽 · 왼쪽 살짝 · 오른쪽 살짝 · 오른쪽)
//   25·26 꾸벅의 꼬리 일곱 가닥 (TAILS 가 자리) · 27 꾸벅의 몸만 · 28 늘 보이던 꼬리 하나
export const GIRL = { c: 290, ax: 145, ay: 280, s: 21 / 268, dip: 1.5, p: 0.15, // s: 그림 1px = 논리 px (선 키 21) · dip: 발이 물에 잠기는 깊이 · p: 한 번 쉴 때 온천에 갈 확률
  seat: [153, 236], rock: [140, 197], // 온천 그림에서: 앉았을 때 발끝이 물에 닿는 자리 · 그 바위 위에 서는 자리
  stones: [[400, 372], [280, 384], [150, 358], [50, 280]], hop: 0.4, // 바위까지 밟고 가는 둘레 돌 (앞쪽부터) · 한 번 뛰는 데 (초)
  loops: [3, 5] }; // 족욕 한 바퀴(SOAK)를 몇 번
// [어디, 칸(-1 = 여우), 초]: ground 온천 옆 땅 · leap 여우가 바위로 폴짝(back 은 내려옴) · rock 바위 위 · down·up 앉고 일어남
const TADA = [[0, 0.42], [1, 0.14], [2, 0.95], [3, 0.8], [4, 0.75], [5, 0.85], [6, 0.7], [7, 1.4]];
const IN = (n) => [['ground', -1, 0.35], ['leap', -1, GIRL.hop * n], ['rock', -1, 0.65], ...TADA.map(([f, s]) => ['rock', f, s]), ['down', 16, 0.36]], OUT = (n) => [['up', 16, 0.3], ['rock', 20, 1.9], ['rock', -1, 0.75], ['back', -1, GIRL.hop * n], ['ground', -1, 0.2]];
const sum = (xs) => xs.reduce((a, x) => a + x.at(-1), 0), PUFF = { in: (n) => 0.35 + GIRL.hop * n + 0.37, out: 0.3 + 1.9 - 0.28 }; // 연기가 터지는 때 (모습은 0.28초 뒤 연기 속에서 바뀜)
export const girlIn = (n) => sum(IN(n));
// 온천 옆 땅(그림 좌표)에서 바위까지 밟고 갈 돌들: 한 번에 닿는 돌 중 바위에 가장 가까운 것부터 차례로
export function girlStones(px, py) { const far = GIRL.stones.map(([a, b]) => Math.hypot(a - px, b - py)); const near = far.findLastIndex((d) => d < 130); return GIRL.stones.slice(near >= 0 ? near : far.indexOf(Math.min(...far))); }
// 물장구: 두 발을 번갈아 첨벙첨벙(flutter 한 번 = 앞발·뒷발 한 번씩) → 두 발 번쩍 → 풍덩
const flutter = (n) => Array.from({ length: n }, () => [[10, 0.15], [11, 0.1], [12, 0.12], [13, 0.1]]).flat();
const SOAK = [[16, 1.8], [8, 0.4], [9, 0.26], ...flutter(4), [14, 0.6], [15, 0.5], [16, 1.4], [9, 0.22], ...flutter(2), [14, 0.5], [15, 0.4], [17, 3.8], [18, 9.8], [19, 1, 'wake'], [22, 0.07], [21, 0.62], [22, 0.06], [23, 0.06], [24, 0.62], [23, 0.06], [22, 0.45, 'worry'], [22, 0.2, 'hide'], [16, 2.2, 'tuck']], ROUND = SOAK.reduce((a, [, s]) => a + s, 0);
// 물이 튀는 때: 그 칸이 시작하는 순간, 세기 p (찰 때 · 발이 물을 칠 때 · 두 발 번쩍 · 두 발 풍덩)
const SPLASH = { 10: 0.8, 11: 1, 14: 1.5, 15: 1.9 }, SPLASH_S = 1.3, HITS = []; { let at = 0; for (const [f, s] of SOAK) { if (SPLASH[f]) HITS.push({ at, f, p: SPLASH[f] }); at += s; } }
export const girlSoak = (r = Math.random()) => ROUND * (GIRL.loops[0] + Math.floor(r * (GIRL.loops[1] - GIRL.loops[0] + 1)));
export const girlSpan = (dur, n) => girlIn(n) + dur + sum(OUT(n));
// 온천에 온 지 u 초 (n = 뛰는 횟수): { at: 어디, f: 칸, v: 그 동작이 된 지 몇 초, q: 그 동작이 얼마나 갔나 (0~1), poof: 연기가 터진 지 몇 초, hits: 아직 튀는 중인 물 }
export function girlAt(u, dur, n) {
  const step = (list, w, t0) => { for (const [at, f, s] of list) { if (w < s) return { at, f, v: w, q: w / s, poof: t0 >= 0 ? t0 : undefined }; w -= s; } const [at, f, s] = list.at(-1); return { at, f, v: s, q: 1 }; };
  const t0 = girlIn(n), w = u - t0; if (w < 0) return step(IN(n), u, u - PUFF.in(n)); if (w >= dur) return step(OUT(n), w - dur, w - dur - PUFF.out);
  let v = w % ROUND; const hits = HITS.filter((h) => v >= h.at && v < h.at + SPLASH_S).map((h) => ({ ...h, v: v - h.at })); for (const [f, s, tag] of SOAK) { if (v < s) return { at: 'seat', f, v, q: v / s, tag, hits }; v -= s; } return { at: 'seat', f: 16, v: 0, q: 0, hits: [] };
}
// 💦 어쩔 줄 몰라 흘리는 땀: 바위 위에서 두 귀를 붙잡은 때부터 · 꼬리를 들켜 깬 때부터 (stop 뒤로는 새로 안 맺히고, 흐르던 것만 마저 흐름)
const FRET = { rock: [TADA.slice(0, 6).reduce((a, [, s]) => a + s, 0), 1.05], seat: [SOAK.slice(0, SOAK.findIndex((x) => x[2] === 'wake')).reduce((a, [, s]) => a + s, 0), 2.7] }, BEAD_S = 1.15, FLY_S = 0.55;
export function sweatAt(u, dur, n) {
  const t0 = girlIn(n), rock = u < t0, v = rock ? u - (0.35 + GIRL.hop * n + 0.65 + FRET.rock[0]) : u < t0 + dur ? ((u - t0) % ROUND) - FRET.seat[0] : -1, stop = FRET[rock ? 'rock' : 'seat'][1], out = [];
  if (v < 0 || v > stop + BEAD_S || (rock && u > t0 - 0.36)) return out;
  for (let i = 0; 0.1 + i * 0.44 < Math.min(v, stop); i++) { const q = (v - 0.1 - i * 0.44) / BEAD_S; if (q < 1) out.push({ kind: 'bead', side: i % 2 ? 1 : -1, q, i }); } // 볼을 타고 흐르는 방울
  for (let i = 0; i * 0.4 < Math.min(v, stop + 0.1); i++) { const q = (v - i * 0.4) / FLY_S; if (q < 1) for (const side of i ? [i % 2 ? -1 : 1] : [-1, 1]) for (let k = 0; k < 2; k++) out.push({ kind: 'fly', side, q, i: i * 2 + k }); } // 머리 옆으로 튀는 방울 (놀란 순간엔 양쪽)
  return out;
}
const TAU = Math.PI * 2, clamp = (x) => Math.max(0, Math.min(1, x));
function poof(c, x, y, v, k = 1) { // 분홍·연보라 연기와 꽃잎
  const q = v / 0.75; if (!(q >= 0 && q < 1)) return; c.save();
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.4, r = (3 + 9 * (1 - (1 - q) ** 3)) * k; c.globalAlpha = 0.9 * (1 - q) ** 0.8; c.fillStyle = ['#fff7fb', '#f3dcff', '#ffdbea'][i % 3]; c.beginPath(); c.arc(x + Math.cos(a) * r, y - 9 * k + Math.sin(a) * r * 0.75 - q * 3, (4.6 - q * 2.2) * k, 0, TAU); c.fill(); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.9, r = (6 + 15 * q) * k; c.globalAlpha = 1 - q; c.fillStyle = i % 2 ? '#ff9ebd' : '#c9a2f5'; c.save(); c.translate(x + Math.cos(a) * r, y - 10 * k + Math.sin(a) * r * 0.7 + q * q * 6); c.rotate(a + q * 5); c.beginPath(); c.ellipse(0, 0, 1.2, 0.6, 0, 0, TAU); c.fill(); c.restore(); }
  c.restore();
}
function sprite(c, img, f, x, y, m, sq = 0, rot = 0) { const G = GIRL; c.save(); c.translate(x, y); c.rotate(rot * m); c.scale(m * G.s * (1 - sq), G.s * (1 + sq)); c.imageSmoothingQuality = 'high'; c.drawImage(img, (f % 4) * G.c, Math.floor(f / 4) * G.c, G.c, G.c, -G.ax, -G.ay, G.c, G.c); c.restore(); }
const jelly = (v, a = 0.09) => -a * Math.exp(-5 * v) * Math.cos(16 * v); // 동작이 바뀔 때 말랑
const FOOT = { 10: [1, 1.7], 11: [-4.6, 1.7], 12: [-4, 1.7], 13: [-3.2, 1.4], 14: null }; // 물장구 칸마다 물에 잠긴 발: [가운데에서 연못 쪽(−)으로, 물결 크기]
const rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// 발이 물을 친 자리에서 한 번 튀는 물: 연못 쪽으로 부채꼴로 솟았다 떨어지고, 떨어진 자리마다 작은 물결
function splash(c, x, w, m, { v, p, at }) {
  c.save(); c.strokeStyle = '#fff'; c.lineWidth = 0.4;
  if (v < 0.7) { const q = v / 0.7, r = 1.4 + q * 5 * Math.sqrt(p); c.globalAlpha = 0.75 * (1 - q); c.beginPath(); c.ellipse(x, w + 0.6, r, r * 0.34, 0, 0, TAU); c.stroke(); }
  for (let i = 0, n = Math.round(6 + p * 6); i < n; i++) { // 방울마다 나가는 곳·높이·때가 조금씩 다름
    const a = rnd(at * 7.3 + i * 1.7), b = rnd(at * 13.1 + i * 3.9), d = v - rnd(i * 8.1 + at) * 0.09; if (d < 0) continue;
    const up = (6 + 10 * b) * (0.6 + 0.4 * p), T = up / 24, go = Math.min(1, d / T), vx = (2 + 13 * a) * (0.7 + 0.3 * p), X = x - ((rnd(i * 2.9 + at) - 0.4) * 3 + vx * Math.min(d, T)) * m, Y = w + 0.4 + (a * 3.4 - 0.6) * go;
    if (d < T) { const vy = up - 48 * d, k = 0.26 + 0.34 * rnd(i * 5.3 + at); c.save(); c.translate(X, Y - up * d + 24 * d * d); c.rotate(Math.atan2(-vy, -vx * m)); c.globalAlpha = 0.92; c.fillStyle = '#f4fdff'; c.beginPath(); c.ellipse(0, 0, k * 1.25, k * 0.85, 0, 0, TAU); c.fill(); c.restore(); }
    else if (d < T + 0.45) { const q = (d - T) / 0.45, r = 0.4 + q * 2; c.globalAlpha = 0.55 * (1 - q); c.lineWidth = 0.28; c.beginPath(); c.ellipse(X, Y, r, r * 0.34, 0, 0, TAU); c.stroke(); }
  }
  c.restore();
}
// 졸 때 나오는 꼬리: [칸, x, y, 너비, 높이, 뿌리 x, 뿌리 y, 오른쪽인가, 나오는 차례, 기어 나와 고개 드는 각, 기어 나오는 길이] — 뒤에서 앞 순서로 그림
const TAILS = [[25, 34, 84, 54, 58, 78, 119, 0, 4, 1.15, 112], [25, 192, 37, 48, 76, 201, 92, 1, 6, 1.4, 116], [26, 15, 125, 96, 58, 99, 161, 0, 2, 0.68, 108], [26, 170, 93, 99, 72, 188, 140, 1, 5, 1, 112], [25, 188, 133, 90, 49, 187, 171, 1, 3, 0.6, 110], [25, 31, 167, 74, 56, 97, 198, 0, 0, 0.22, 100], [26, 194, 166, 69, 56, 200, 196, 1, 1, 0.2, 104]];
const HIP = [[108, 198], [184, 198]], CREEP_S = 2.5, HID = 20; // 기어 나오는 곳: 엉덩이 뒤 왼쪽·오른쪽 (몸에 가린 자리) · 하나가 다 기어 나오는 데 걸리는 시간 · 아직 몸에 가려 안 보이는 길이
export const TAIL_POP = 5.6, TAIL_DONE = TAIL_POP + 0.5; // 존 지 몇 초에 뿅 터지나 · 다 펴진 그림으로 바꾸는 때
const ease = (x) => { const q = clamp(x); return q * q * (3 - 2 * q); };
// 자벌레 걸음: 쭉 나왔다가 살짝 물러나기를 네 번
const inch = (p) => { const n = 4, a = Math.min(n - 1e-6, clamp(p) * n), k = Math.floor(a), f = a - k; return (k + (f < 0.5 ? ease(f * 2) * 1.35 : 1.35 - 0.35 * ease(f * 2 - 1))) / n; };
// i 번째 꼬리가 존 지 v 초에: 터지기 전엔 len 엉덩이에서 끝까지 나온 길이 · rise 고개 든 각 · wave 꿈틀거림 (끝부터 바위를 따라 기어 나옴 → 움츠림), 터진 뒤엔 k 제 뿌리에서 활짝 펴진 크기
export function tailAt(i, v) {
  const T = TAILS[i], w = v - TAIL_POP; if (w >= 0) { const q = clamp(w / 0.22) - 1; return { k: w < 0.22 ? 0.45 + 0.55 * (1 + 2.6 * q * q * q + 1.6 * q * q) : 1 + 0.05 * Math.exp(-9 * (w - 0.22)) * Math.sin(24 * (w - 0.22)) }; }
  const p = clamp((v - 0.6 - T[8] * 0.36) / CREEP_S), duck = ease((w + 0.36) / 0.28); return { len: p > 0 ? HID + (T[10] - HID) * inch(p) * (1 - duck * 0.5) : 0, rise: T[9] * ease(p * 1.15 - 0.1), wave: Math.min(1, p * 5) * (1 - duck * 0.6) };
}
// 기어 나오는 꼬리 한 가닥: 온전한 꼬리(r3)를 곧게 눕혀 두고, 가늘게 썰어 휘는 길을 따라 이어 그림. 모자란 뿌리 쪽은 가는 목을 늘여 씀
const STRIP = { f: 25, x: 188, y: 133, w: 90, h: 49, ox: 187, oy: 171, ang: -0.113, len: 89, neck: 11, half: 34 }; let strip;
const tailStrip = (img) => { if (strip) return strip; const R = STRIP, k = (strip = Object.assign(document.createElement('canvas'), { width: (R.len + 4) * 2, height: R.half * 4 })).getContext('2d'); k.scale(2, 2); k.translate(0, R.half); k.rotate(-R.ang); k.imageSmoothingQuality = 'high'; k.drawImage(img, (R.f % 4) * GIRL.c + R.x, Math.floor(R.f / 4) * GIRL.c + R.y, R.w, R.h, R.x - R.ox, R.y - R.oy, R.w, R.h); return strip; };
function tails(c, img, x, y, m, v) {
  const G = GIRL, R = STRIP, SL = 2.5; c.save(); c.translate(x, y); c.scale(m * G.s, G.s); c.translate(-G.ax, -G.ay); c.imageSmoothingQuality = 'high';
  if (v < TAIL_POP + 0.06) { c.save(); c.translate(186, 222); c.rotate(0.16 * ease(v / 1.1) + Math.sin(v * 2) * 0.03); c.drawImage(img, (28 % 4) * G.c, Math.floor(28 / 4) * G.c, G.c, G.c, -186, -222, G.c, G.c); c.restore(); } // 늘 보이던 꼬리는 맨 뒤에서 살짝 처지고, 뿅 할 때 함께 부챗살로
  TAILS.forEach(([f, bx, by, bw, bh, ox, oy, right], i) => {
    const A = tailAt(i, v); c.save();
    if (A.k) { c.translate(ox, oy); c.scale(A.k, A.k); c.drawImage(img, (f % 4) * G.c + bx, Math.floor(f / 4) * G.c + by, bw, bh, bx - ox, by - oy, bw, bh); }
    else if (A.len > HID) {
      const cv = tailStrip(img), up = right ? -1 : 1; let [px, py] = HIP[right]; // up: 고개를 드는 쪽으로 도는 방향
      for (let u = 0; u < A.len; u += SL) {
        const q = u / A.len, th = (right ? 0 : Math.PI) + up * A.rise * (0.2 + q) + A.wave * 0.4 * Math.min(1, u / 30) * Math.cos(u * 0.058 - v * 5.6 + i * 2.1), a = Math.max(R.neck, R.len + 2 - (A.len - u)), wide = Math.min(SL * 3.2, R.len + 4 - a);
        c.save(); c.translate(px, py); c.rotate(th); c.scale(1, up); c.drawImage(cv, a * 2, 0, wide * 2, R.half * 4, -SL * 1.1, -R.half, wide, R.half * 2); c.restore(); px += Math.cos(th) * SL; py += Math.sin(th) * SL;
      }
    }
    c.restore();
  });
  c.restore();
}
// 땀: 칸마다 [얼굴 한가운데 x, y, 왼볼까지, 오른볼까지] 를 기준으로 그려 고개를 돌려도 볼에 붙어 다님
const FACE = { 6: [145, 104, 43, 43], 7: [145, 104, 43, 43], 16: [145, 100, 43, 43], 19: [145, 102, 43, 43], 21: [128, 94, 29, 43], 22: [136, 94, 36, 43], 23: [150, 94, 43, 36], 24: [160, 94, 43, 29] };
function drop(c, x, y, r, rot, a) { // 물방울 하나 (뾰족한 쪽이 위)
  c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a; c.beginPath(); c.moveTo(0, -r * 1.75); c.bezierCurveTo(r * 0.35, -r * 0.95, r, -r * 0.45, r, r * 0.15); c.arc(0, r * 0.15, r, 0, Math.PI); c.bezierCurveTo(-r, -r * 0.45, -r * 0.35, -r * 0.95, 0, -r * 1.75); c.closePath();
  c.fillStyle = '#c4ecff'; c.fill(); c.lineWidth = 2.4; c.lineJoin = 'round'; c.strokeStyle = '#4a8fc6'; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * 0.35, r * 0.1, r * 0.24, r * 0.4, 0.3, 0, TAU); c.fill(); c.restore();
}
function sweat(c, f, x, y, m, rot, list) {
  const at = FACE[f], G = GIRL; if (!at || !list?.length) return; c.save(); c.translate(x, y); c.rotate(rot * m); c.scale(m * G.s, G.s); c.translate(at[0] - G.ax, at[1] - G.ay);
  for (const { kind, side, q, i } of list) {
    if (kind === 'fly') { const go = 1 - (1 - q) ** 2, up = i % 2 ? 1 : 0, X = side * (56 + go * (up ? 26 : 40)), Y = -58 - up * 16 - go * (up ? 34 : 14) + q * q * 26; drop(c, X, Y, up ? 5.5 : 7, side * (up ? 0.5 : 1), Math.min(1, q * 8) * Math.min(1, (1 - q) * 3)); continue; }
    // 관자놀이에서 맺혀 부풀다가 → 멈칫멈칫 볼을 타고 → 턱에서 똑
    const grow = Math.min(1, q / 0.22), s = clamp((q - 0.2) / 0.58), slide = s - Math.sin(s * Math.PI * 4) / (Math.PI * 4) * 0.9, fall = clamp((q - 0.78) / 0.22), Y = -12 + slide * 40 + fall * fall * 34, X = side * (at[side < 0 ? 2 : 3] - Math.max(0, slide - 0.35) * 16);
    drop(c, X, Y, 8.5 * (0.35 + 0.65 * grow), 0, Math.min(1, q * 12) * (1 - fall ** 3));
  }
  c.restore();
}
// 온천 그림 위에 한 장면. gx, gy: 온천 옆 땅 · P: 앉은 자리(발끝) · R: 바위 위 · way: 밟고 갈 돌들 · m: 온천이 뒤집혔으면 -1 (아이는 그 반대로 그려야 차는 발이 연못 쪽·꼬리가 바위 쪽) · fox(x, y, 칸, 방향): 여우 모습 그리기
export function drawFoxGirl(c, img, S, { gx, gy, P, R, way, m: side, t, fox, drops }) {
  const m = -side, G = GIRL, pts = [{ x: gx, y: gy }, ...way, R], shade = (x, y, w, a = 0.22) => { c.save(); c.globalAlpha = a; c.fillStyle = '#2b1b3a'; c.beginPath(); c.ellipse(x, y, w, w * 0.34, 0, 0, TAU); c.fill(); c.restore(); };
  if (S.at === 'ground') return fox(gx, gy, 8, pts[1].x > gx ? 1 : -1);
  if (S.at === 'leap' || S.at === 'back') { // 여우의 뛰기 동작으로: 웅크림 → 쭉 → 사뿐
    const L = S.at === 'leap' ? pts : pts.slice().reverse(), all = clamp(S.q) * (L.length - 1), k = Math.min(L.length - 2, Math.floor(all)), q = all - k, A = L[k], B = L[k + 1], e = clamp((q - 0.1) / 0.8), z = Math.sin(e * Math.PI) * (3 + Math.hypot(B.x - A.x, B.y - A.y) * 0.2), x = A.x + (B.x - A.x) * e, y = A.y + (B.y - A.y) * e;
    shade(x, y, 4.6 - z * 0.12, 0.16); return fox(x, y - z, q < 0.16 ? 4 : q < 0.7 ? 5 : q < 0.9 ? 6 : 7, B.x > A.x ? 1 : -1);
  }
  if (S.at === 'rock') { // 바위 위: 여우로 앉았다가 연기 속에서 바뀜
    const { x, y } = R; shade(x, y, 5.4);
    if (S.f < 0) fox(x, y, 8, side);
    else if (S.f === 20) { const z = 3.6 + Math.sin(t * 5) * 0.4 + S.v * 0.7, g = c.createRadialGradient(x, y - 8.4, 0, x, y - 8.4, z); g.addColorStop(0, 'rgba(255,226,246,.9)'); g.addColorStop(0.45, 'rgba(236,170,255,.38)'); g.addColorStop(1, 'rgba(243,190,255,0)'); sprite(c, img, 20, x, y, m, jelly(S.v)); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7; c.fillStyle = g; c.beginPath(); c.arc(x, y - 8.4, z, 0, TAU); c.fill(); c.restore(); }
    else { // 웅크렸다가 폴짝 튀어 오르며 짠! → 뿌듯하게 까딱 → 어? (멈칫) → 귀 끝을 만져 봄 → 화들짝 두 귀를 꾹 (파르르) → 멋쩍게 웃음
      const f = S.f, z = f === 1 ? Math.sin(S.q * Math.PI / 2) * 3 : f === 2 ? Math.cos(clamp(S.v / 0.16) * Math.PI / 2) * 3 : 0;
      const sq = f === 0 ? -0.05 * Math.sin(S.q * Math.PI) : f === 2 ? (S.v > 0.16 ? jelly(S.v - 0.16, 0.12) : 0.04) : f === 6 ? jelly(S.v, 0.1) : f === 3 || f === 5 || f === 7 ? jelly(S.v, 0.03) : 0;
      sprite(c, img, f, x + (f === 6 ? Math.sin(S.v * 30) * 0.3 * clamp(1 - S.v) : 0), y - z, m, sq, f === 3 ? Math.sin(S.v * 7.5) * 0.03 : 0);
      sweat(c, f, x, y - z, m, 0, drops);
    }
    if (S.poof != null) poof(c, x, y, S.poof); return;
  }
  if (S.at === 'down' || S.at === 'up') { // 그 자리에서 살짝 들썩이며 앉고 일어남
    const q = clamp(S.q), e = (S.at === 'down' ? q : 1 - q), k = e * e * (3 - 2 * e); const sit = e > 0.45, dip = Math.sin(q * Math.PI); // 선 채로 무릎을 굽혔다가(납작) 앉은 모습으로
    return sit ? sprite(c, img, 16, P.x + (R.x - P.x) * (1 - k) * 0.35, P.y + (R.y - P.y) * (1 - k) * 0.35, m, -0.07 * dip) : sprite(c, img, S.at === 'down' ? 4 : 20, R.x + (P.x - R.x) * k, R.y + (P.y - R.y) * k * 0.5, m, -0.16 * dip);
  }
  // 바위에 앉아 족욕: 발끝은 물에 잠겨 비쳐 보이고 둘레에 물결
  const w = P.y - G.dip, kick = S.f > 7 && S.f < 16, doze = S.f === 18, wake = S.tag === 'wake', look = S.f > 20, creep = doze && S.v < TAIL_DONE, popped = S.v - TAIL_POP, up = wake ? Math.sin(clamp(S.v / 0.3) * Math.PI) * 2.2 : creep && popped > 0 ? Math.sin(clamp(popped / 0.3) * Math.PI) * 1.3 : 0, sq = (look && S.tag !== 'hide' ? 0 : S.tag === 'hide' ? -0.1 * S.q : doze ? (popped > 0 ? jelly(popped, 0.1) : jelly(S.v, 0.05)) : jelly(S.v, wake || S.tag === 'tuck' ? 0.12 : !kick ? 0.05 : S.f > 13 ? 0.04 : 0)) + (doze ? Math.sin(S.v * 2.1) * 0.012 : 0), turn = look ? [-1, -0.4, 0.4, 1][S.f - 21] * (S.tag ? m : 1) : 0, lean = turn, rot = doze ? Math.sin(S.v * 2.1) * 0.02 : lean * 0.06 * m, f = look && !S.tag && m < 0 ? 45 - S.f : creep ? 27 : S.f; // 뒤집힌 온천에서도 왼쪽부터 살핌
  const sx = P.x + lean * 0.5 + (creep && popped < 0 && popped > -0.3 ? Math.sin(S.v * 70) * 0.16 : 0); // 터지기 직전 파르르
  c.save(); c.globalAlpha = 0.22; c.fillStyle = '#2b1b3a'; c.beginPath(); c.ellipse(P.x, P.y - 4.6, 6.4, 1.8, 0, 0, TAU); c.fill(); c.restore();
  if (doze) poof(c, P.x, P.y - 1, popped, 1.2); // 꼬리가 터지는 게 보이게 연기는 등 뒤에서
  if (creep) tails(c, img, sx, P.y - up, m, S.v);
  c.save(); c.beginPath(); c.rect(P.x - 40, w, 80, 12); c.clip(); c.globalAlpha = 0.4; sprite(c, img, f, sx, P.y - up, m, sq, rot); c.restore();
  c.save(); c.beginPath(); c.rect(P.x - 40, w - 60, 80, 60); c.clip(); sprite(c, img, f, sx, P.y - up, m, sq, rot); c.restore();
  sweat(c, f, sx, P.y - up, m, rot, drops);
  const F = kick && S.f in FOOT ? FOOT[S.f] : [0, 3]; // 물에 잠긴 발 둘레의 물결 (두 발이 다 떠 있으면 없음)
  if (F) { const [dx, rw] = F, X = P.x + dx * m, q = (t * 0.5) % 1; c.save(); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 0.4; c.beginPath(); c.ellipse(X, w, rw, rw * 0.32, 0, 0, TAU); c.stroke(); if (!kick) { c.globalAlpha = 0.6 * (1 - q); c.beginPath(); c.ellipse(X, w, rw + q * 6, (rw + q * 6) * 0.32, 0, 0, TAU); c.stroke(); } c.restore(); }
  for (const h of S.hits || []) splash(c, P.x - 5 * m, w, m, h);
  if (S.tag === 'hide' || S.tag === 'tuck') poof(c, P.x, P.y - 1, (S.v + (S.tag === 'tuck' ? 0.2 : 0)) * 1.5, 0.95); // 꼬리를 감추는 연기는 재빠르게
  if (doze) { c.save(); c.lineJoin = 'round'; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (S.v * 0.42 + i / 3) % 1; if (S.v < 0.8 + i * 0.5) continue; c.globalAlpha = Math.sin(u * Math.PI); c.font = `bold ${2.4 + u * 2.2}px sans-serif`; const x = P.x - (6 + u * 4 + Math.sin(u * 6) * 0.8) * m, y = P.y - 19 - u * 9; c.lineWidth = 0.7; c.strokeStyle = '#fff'; c.strokeText('z', x, y); c.fillStyle = '#8a5fc0'; c.fillText('z', x, y); } c.restore(); }
  if (wake && S.v < 1.1) { const z = Math.min(1, S.v * 7); c.save(); c.translate(P.x, P.y - 21.5 - z); c.scale(z, z); c.textAlign = 'center'; c.font = 'bold 6px sans-serif'; c.lineJoin = 'round'; c.lineWidth = 1.4; c.strokeStyle = '#fff'; c.strokeText('!', 0, 0); c.fillStyle = '#e0457b'; c.fillText('!', 0, 0); c.restore(); }
  if (S.f === 17) { c.save(); for (let i = 0; i < 2; i++) { const u = (S.v * 0.35 + i / 2) % 1, x = P.x + (7 + Math.sin(u * 5 + i) * 1.2) * m, y = P.y - 15 - u * 9; c.globalAlpha = 0.9 * Math.sin(u * Math.PI); c.fillStyle = '#ff9ebd'; c.beginPath(); c.moveTo(x, y + 1.3); c.bezierCurveTo(x - 2.4, y - 0.6, x - 1, y - 2, x, y - 0.7); c.bezierCurveTo(x + 1, y - 2, x + 2.4, y - 0.6, x, y + 1.3); c.fill(); } c.restore(); }
}
