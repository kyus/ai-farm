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
const TADA = [[0, 0.42], [1, 0.14], [2, 0.95], [3, 0.8], [4, 0.75], [5, 0.85], [6, 0.7], [7, 1.05]];
const IN = (n) => [['ground', -1, 0.35], ['leap', -1, GIRL.hop * n], ['rock', -1, 0.65], ...TADA.map(([f, s]) => ['rock', f, s]), ['down', 16, 0.36]], OUT = (n) => [['up', 16, 0.3], ['rock', 20, 1.9], ['rock', -1, 0.75], ['back', -1, GIRL.hop * n], ['ground', -1, 0.2]];
const sum = (xs) => xs.reduce((a, x) => a + x.at(-1), 0), PUFF = { in: (n) => 0.35 + GIRL.hop * n + 0.37, out: 0.3 + 1.9 - 0.28 }; // 연기가 터지는 때 (모습은 0.28초 뒤 연기 속에서 바뀜)
export const girlIn = (n) => sum(IN(n));
// 온천 옆 땅(그림 좌표)에서 바위까지 밟고 갈 돌들: 한 번에 닿는 돌 중 바위에 가장 가까운 것부터 차례로
export function girlStones(px, py) { const far = GIRL.stones.map(([a, b]) => Math.hypot(a - px, b - py)); const near = far.findLastIndex((d) => d < 130); return GIRL.stones.slice(near >= 0 ? near : far.indexOf(Math.min(...far))); }
// 물장구: 두 발을 번갈아 첨벙첨벙(flutter 한 번 = 앞발·뒷발 한 번씩) → 두 발 번쩍 → 풍덩
const flutter = (n) => Array.from({ length: n }, () => [[10, 0.15], [11, 0.1], [12, 0.12], [13, 0.1]]).flat();
const SOAK = [[16, 1.8], [8, 0.4], [9, 0.26], ...flutter(4), [14, 0.6], [15, 0.5], [16, 1.4], [9, 0.22], ...flutter(2), [14, 0.5], [15, 0.4], [17, 4.4], [18, 8.8], [19, 1, 'wake'], [22, 0.07], [21, 0.62], [22, 0.06], [23, 0.06], [24, 0.62], [23, 0.06], [22, 0.45, 'worry'], [22, 0.2, 'hide'], [16, 2.2, 'tuck']], ROUND = SOAK.reduce((a, [, s]) => a + s, 0);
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
// 졸 때 나오는 꼬리: [칸, x, y, 너비, 높이, 몸 뒤에 다 숨는 크기, 뿌리 x, 뿌리 y, 나오는 차례] — 뒤에서 앞 순서로 그림. 꼬리마다 제 뿌리(몸에 가린 자리)에서 자라고 흔들림
const TAILS = [[25, 34, 84, 54, 58, 0.15, 78, 119, 5], [25, 192, 37, 48, 76, 0.15, 201, 92, 6], [26, 15, 125, 96, 58, 0.15, 99, 161, 3], [26, 170, 93, 99, 72, 0.15, 188, 140, 4], [25, 188, 133, 90, 49, 0.15, 187, 171, 2], [25, 31, 167, 74, 56, 0.15, 97, 198, 1], [26, 194, 166, 69, 56, 0.15, 200, 196, 0]];
export const TAIL_POP = 4.6, TAIL_DONE = TAIL_POP + 0.5; // 존 지 몇 초에 뿅 터지나 · 다 펴진 그림으로 바꾸는 때
// i 번째 꼬리가 존 지 v 초에: k 크기(1 = 다 나옴), rot 흔들림 — 스멀스멀(조금 나왔다 살짝 물러났다) → 움츠림 → 뿅
export function tailAt(i, v) {
  const hide = TAILS[i][5], from = 0.7 + TAILS[i][8] * 0.3, p = clamp((v - from) / 1.7), out = clamp(p + 0.085 * Math.sin(p * TAU * 2.5)) * 0.8, duck = clamp((v - TAIL_POP + 0.3) / 0.22), e = out + (0.45 - out) * duck * duck * (3 - 2 * duck), w = v - TAIL_POP;
  if (w < 0) return { k: hide + (1 - hide) * (v < from ? 0 : e), rot: Math.sin(v * 4.6 + i * 1.9) * 0.12 * Math.min(1, p * 3) * (1 - duck * 0.6) };
  const q = clamp(w / 0.2) - 1, k0 = hide + (1 - hide) * 0.45; return { k: w < 0.2 ? k0 + (1 - k0) * (1 + 2.6 * q * q * q + 1.6 * q * q) : 1 + 0.05 * Math.exp(-9 * (w - 0.2)) * Math.sin(24 * (w - 0.2)), rot: 0 };
}
function tails(c, img, x, y, m, v) {
  const G = GIRL, put = ([f, bx, by, bw, bh, , ox, oy], k, rot) => { c.save(); c.translate(x, y); c.scale(m * G.s, G.s); c.translate(ox - G.ax, oy - G.ay); c.rotate(rot); c.scale(k, k); c.imageSmoothingQuality = 'high'; c.drawImage(img, (f % 4) * G.c + bx, Math.floor(f / 4) * G.c + by, bw, bh, bx - ox, by - oy, bw, bh); c.restore(); };
  TAILS.forEach((T, i) => { const { k, rot } = tailAt(i, v); if (k > T[5] + 0.005) put(T, k, rot); });
  if (v < TAIL_POP + 0.06) put([28, 0, 0, G.c, G.c, 0, 180, 215], 1, Math.sin(v * 2.4) * 0.03); // 늘 보이던 꼬리 하나는 뿅 할 때 함께 부챗살로
}
// 온천 그림 위에 한 장면. gx, gy: 온천 옆 땅 · P: 앉은 자리(발끝) · R: 바위 위 · way: 밟고 갈 돌들 · m: 온천이 뒤집혔으면 -1 (아이는 그 반대로 그려야 차는 발이 연못 쪽·꼬리가 바위 쪽) · fox(x, y, 칸, 방향): 여우 모습 그리기
export function drawFoxGirl(c, img, S, { gx, gy, P, R, way, m: side, t, fox }) {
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
  const F = kick && S.f in FOOT ? FOOT[S.f] : [0, 3]; // 물에 잠긴 발 둘레의 물결 (두 발이 다 떠 있으면 없음)
  if (F) { const [dx, rw] = F, X = P.x + dx * m, q = (t * 0.5) % 1; c.save(); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 0.4; c.beginPath(); c.ellipse(X, w, rw, rw * 0.32, 0, 0, TAU); c.stroke(); if (!kick) { c.globalAlpha = 0.6 * (1 - q); c.beginPath(); c.ellipse(X, w, rw + q * 6, (rw + q * 6) * 0.32, 0, 0, TAU); c.stroke(); } c.restore(); }
  for (const h of S.hits || []) splash(c, P.x - 5 * m, w, m, h);
  if (S.tag === 'hide' || S.tag === 'tuck') poof(c, P.x, P.y - 1, (S.v + (S.tag === 'tuck' ? 0.2 : 0)) * 1.5, 0.95); // 꼬리를 감추는 연기는 재빠르게
  if (doze) { c.save(); c.lineJoin = 'round'; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (S.v * 0.42 + i / 3) % 1; if (S.v < 0.8 + i * 0.5) continue; c.globalAlpha = Math.sin(u * Math.PI); c.font = `bold ${2.4 + u * 2.2}px sans-serif`; const x = P.x - (6 + u * 4 + Math.sin(u * 6) * 0.8) * m, y = P.y - 19 - u * 9; c.lineWidth = 0.7; c.strokeStyle = '#fff'; c.strokeText('z', x, y); c.fillStyle = '#8a5fc0'; c.fillText('z', x, y); } c.restore(); }
  if (wake && S.v < 1.1) { const z = Math.min(1, S.v * 7); c.save(); c.translate(P.x, P.y - 21.5 - z); c.scale(z, z); c.textAlign = 'center'; c.font = 'bold 6px sans-serif'; c.lineJoin = 'round'; c.lineWidth = 1.4; c.strokeStyle = '#fff'; c.strokeText('!', 0, 0); c.fillStyle = '#e0457b'; c.fillText('!', 0, 0); c.restore(); }
  if (S.f === 17) { c.save(); for (let i = 0; i < 2; i++) { const u = (S.v * 0.35 + i / 2) % 1, x = P.x + (7 + Math.sin(u * 5 + i) * 1.2) * m, y = P.y - 15 - u * 9; c.globalAlpha = 0.9 * Math.sin(u * Math.PI); c.fillStyle = '#ff9ebd'; c.beginPath(); c.moveTo(x, y + 1.3); c.bezierCurveTo(x - 2.4, y - 0.6, x - 1, y - 2, x, y - 0.7); c.bezierCurveTo(x + 1, y - 2, x + 2.4, y - 0.6, x, y + 1.3); c.fill(); } c.restore(); }
}
