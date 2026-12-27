// 🦊♨️ 구미호 온천: 여우인 채로 온천 둘레 돌을 통통 밟고 바위로 → 바위 위에서 펑 하고 여자아이로 변신 → 귀를 못 숨긴 걸 알고 가림 → 그 자리에 앉아 족욕(첨벙·스르르·꾸벅) → 구슬을 쥐고 다시 여우로 → 폴짝 내려옴.
// 졸면 꼬리 아홉이 튀어나오고, 깜짝 놀라 깸. 시트(gumiho-bath, 4×2): 0 짠! · 1 귀 가리기 · 2 앉음 · 3 첨벙 · 4 지그시 · 5 꾸벅(꼬리 아홉) · 6 깜짝 · 7 구슬 · 8~11 놀란 채 두리번 (왼쪽 · 왼쪽 살짝 · 오른쪽 살짝 · 오른쪽)
export const GIRL = { c: 290, ax: 145, ay: 280, s: 21 / 268, dip: 1.5, p: 0.15, // s: 그림 1px = 논리 px (선 키 21) · dip: 발이 물에 잠기는 깊이 · p: 한 번 쉴 때 온천에 갈 확률
  seat: [153, 236], rock: [140, 197], // 온천 그림에서: 앉았을 때 발끝이 물에 닿는 자리 · 그 바위 위에 서는 자리
  stones: [[400, 372], [280, 384], [150, 358], [50, 280]], hop: 0.4, // 바위까지 밟고 가는 둘레 돌 (앞쪽부터) · 한 번 뛰는 데 (초)
  loops: [3, 5] }; // 족욕 한 바퀴(SOAK)를 몇 번
// [어디, 칸(-1 = 여우), 초]: ground 온천 옆 땅 · leap 여우가 바위로 폴짝(back 은 내려옴) · rock 바위 위 · down·up 앉고 일어남
const IN = (n) => [['ground', -1, 0.35], ['leap', -1, GIRL.hop * n], ['rock', -1, 0.65], ['rock', 0, 1.7], ['rock', 1, 1.6], ['down', 2, 0.32]], OUT = (n) => [['up', 2, 0.3], ['rock', 7, 1.9], ['rock', -1, 0.75], ['back', -1, GIRL.hop * n], ['ground', -1, 0.2]];
const sum = (xs) => xs.reduce((a, x) => a + x.at(-1), 0), PUFF = { in: (n) => 0.35 + GIRL.hop * n + 0.37, out: 0.3 + 1.9 - 0.28 }; // 연기가 터지는 때 (모습은 0.28초 뒤 연기 속에서 바뀜)
export const girlIn = (n) => sum(IN(n));
// 온천 옆 땅(그림 좌표)에서 바위까지 밟고 갈 돌들: 한 번에 닿는 돌 중 바위에 가장 가까운 것부터 차례로
export function girlStones(px, py) { const far = GIRL.stones.map(([a, b]) => Math.hypot(a - px, b - py)); const near = far.findLastIndex((d) => d < 130); return GIRL.stones.slice(near >= 0 ? near : far.indexOf(Math.min(...far))); }
const SOAK = [[2, 2.4], [3, 1.5], [2, 1.6], [3, 1.1], [4, 6.2], [5, 7.2], [6, 1, 'wake'], [9, 0.07], [8, 0.62], [9, 0.06], [10, 0.06], [11, 0.62], [10, 0.06], [9, 0.45, 'worry'], [9, 0.2, 'hide'], [2, 2.4, 'tuck']], ROUND = SOAK.reduce((a, [, s]) => a + s, 0); // [칸, 초, 무엇]: 깜짝(wake) → 두리번 → 울상(worry) → 재빨리 꼬리를 감추고(hide) → 시치미(tuck)
export const girlSoak = (r = Math.random()) => ROUND * (GIRL.loops[0] + Math.floor(r * (GIRL.loops[1] - GIRL.loops[0] + 1)));
export const girlSpan = (dur, n) => girlIn(n) + dur + sum(OUT(n));
// 온천에 온 지 u 초 (n = 뛰는 횟수): { at: 어디, f: 칸, v: 그 동작이 된 지 몇 초, q: 그 동작이 얼마나 갔나 (0~1), poof: 연기가 터진 지 몇 초 }
export function girlAt(u, dur, n) {
  const step = (list, w, t0) => { for (const [at, f, s] of list) { if (w < s) return { at, f, v: w, q: w / s, poof: t0 >= 0 ? t0 : undefined }; w -= s; } const [at, f, s] = list.at(-1); return { at, f, v: s, q: 1 }; };
  const t0 = girlIn(n), w = u - t0; if (w < 0) return step(IN(n), u, u - PUFF.in(n)); if (w >= dur) return step(OUT(n), w - dur, w - dur - PUFF.out);
  let v = w % ROUND; for (const [f, s, tag] of SOAK) { if (v < s) return { at: 'seat', f, v, q: v / s, tag }; v -= s; } return { at: 'seat', f: 2, v: 0, q: 0 };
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
    else if (S.f === 7) { const z = 3.6 + Math.sin(t * 5) * 0.4 + S.v * 0.7, g = c.createRadialGradient(x, y - 8.4, 0, x, y - 8.4, z); g.addColorStop(0, 'rgba(255,226,246,.9)'); g.addColorStop(0.45, 'rgba(236,170,255,.38)'); g.addColorStop(1, 'rgba(243,190,255,0)'); sprite(c, img, 7, x, y, m, jelly(S.v)); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7; c.fillStyle = g; c.beginPath(); c.arc(x, y - 8.4, z, 0, TAU); c.fill(); c.restore(); }
    else sprite(c, img, S.f, x + (S.f === 1 ? Math.sin(S.v * 26) * 0.35 * clamp(1.2 - S.v) : 0), y - (S.f === 0 ? Math.sin(clamp((S.v - 0.12) / 0.36) * Math.PI) * 2.6 : 0), m, jelly(S.v, 0.12));
    if (S.poof != null) poof(c, x, y, S.poof); return;
  }
  if (S.at === 'down' || S.at === 'up') { // 그 자리에서 살짝 들썩이며 앉고 일어남
    const q = clamp(S.q), e = (S.at === 'down' ? q : 1 - q), k = e * e * (3 - 2 * e); const sit = e > 0.45, dip = Math.sin(q * Math.PI); // 선 채로 무릎을 굽혔다가(납작) 앉은 모습으로
    return sit ? sprite(c, img, 2, P.x + (R.x - P.x) * (1 - k) * 0.35, P.y + (R.y - P.y) * (1 - k) * 0.35, m, -0.07 * dip) : sprite(c, img, S.at === 'down' ? 1 : 7, R.x + (P.x - R.x) * k, R.y + (P.y - R.y) * k * 0.5, m, -0.16 * dip);
  }
  // 바위에 앉아 족욕: 발끝은 물에 잠겨 비쳐 보이고 둘레에 물결
  const w = P.y - G.dip, kick = S.f === 3, doze = S.f === 5, wake = S.tag === 'wake', look = S.f > 7, up = wake ? Math.sin(clamp(S.v / 0.3) * Math.PI) * 2.2 : 0, sq = (look && S.tag !== 'hide' ? 0 : S.tag === 'hide' ? -0.1 * S.q : jelly(S.v, wake || doze || S.tag === 'tuck' ? 0.12 : 0.05)) + (doze ? Math.sin(S.v * 2.1) * 0.012 : 0), turn = look ? [-1, -0.4, 0.4, 1][S.f - 8] * (S.tag ? m : 1) : 0, lean = turn, rot = doze ? Math.sin(S.v * 2.1) * 0.02 : lean * 0.06 * m, f = look && !S.tag && m < 0 ? 19 - S.f : S.f; // 뒤집힌 온천에서도 왼쪽부터 살핌
  const sx = P.x + lean * 0.5;
  c.save(); c.globalAlpha = 0.22; c.fillStyle = '#2b1b3a'; c.beginPath(); c.ellipse(P.x, P.y - 4.6, 6.4, 1.8, 0, 0, TAU); c.fill(); c.restore();
  c.save(); c.beginPath(); c.rect(P.x - 40, w, 80, 12); c.clip(); c.globalAlpha = 0.4; sprite(c, img, f, sx, P.y - up, m, sq, rot); c.restore();
  c.save(); c.beginPath(); c.rect(P.x - 40, w - 60, 80, 60); c.clip(); sprite(c, img, f, sx, P.y - up, m, sq, rot); c.restore();
  c.save(); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 0.4; const X = P.x + (kick ? 1 * m : 0), rw = kick ? 1.8 : 3; c.beginPath(); c.ellipse(X, w, rw, rw * 0.32, 0, 0, TAU); c.stroke(); const q = (t * (kick ? 1.3 : 0.5)) % 1; c.globalAlpha = 0.6 * (1 - q); c.beginPath(); c.ellipse(X, w, rw + q * 6, (rw + q * 6) * 0.32, 0, 0, TAU); c.stroke(); c.restore();
  if (kick) { // 연못 쪽으로 첨벙: 물방울이 튀고, 떨어진 자리에 물결
    c.save(); c.fillStyle = '#f2fdff'; c.strokeStyle = '#ffffff'; c.lineWidth = 0.35;
    for (let i = 0; i < 9; i++) { const u = (S.v * 1.6 + i / 9) % 1, far = 5 + (i * 5 % 9) * 0.9, x = P.x - (6 + far * u) * m, fall = w + 1 + (i % 4) * 0.9; c.globalAlpha = 0.95 * (1 - u * 0.6); c.beginPath(); c.arc(x, P.y - 4 + (fall - P.y + 4) * u * u - Math.sin(u * Math.PI) * (3.6 + i % 3 * 1.3), 0.42 + (i % 3) * 0.16, 0, TAU); c.fill(); }
    for (let i = 0; i < 3; i++) { const u = (S.v * 1.2 + i / 3) % 1, x = P.x - (9 + i * 2.6) * m, y = w + 1.4 + (i % 2) * 1.6; c.globalAlpha = 0.7 * (1 - u); c.beginPath(); c.ellipse(x, y, 0.6 + u * 3.4, (0.6 + u * 3.4) * 0.34, 0, 0, TAU); c.stroke(); } c.restore();
  }
  if (doze) poof(c, P.x, P.y - 1, S.v, 0.95);
  if (S.tag === 'hide' || S.tag === 'tuck') poof(c, P.x, P.y - 1, (S.v + (S.tag === 'tuck' ? 0.2 : 0)) * 1.5, 0.95); // 꼬리를 감추는 연기는 재빠르게
  if (doze) { c.save(); c.lineJoin = 'round'; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (S.v * 0.42 + i / 3) % 1; if (S.v < 0.8 + i * 0.5) continue; c.globalAlpha = Math.sin(u * Math.PI); c.font = `bold ${2.4 + u * 2.2}px sans-serif`; const x = P.x - (6 + u * 4 + Math.sin(u * 6) * 0.8) * m, y = P.y - 19 - u * 9; c.lineWidth = 0.7; c.strokeStyle = '#fff'; c.strokeText('z', x, y); c.fillStyle = '#8a5fc0'; c.fillText('z', x, y); } c.restore(); }
  if (wake && S.v < 1.1) { const z = Math.min(1, S.v * 7); c.save(); c.translate(P.x, P.y - 21.5 - z); c.scale(z, z); c.textAlign = 'center'; c.font = 'bold 6px sans-serif'; c.lineJoin = 'round'; c.lineWidth = 1.4; c.strokeStyle = '#fff'; c.strokeText('!', 0, 0); c.fillStyle = '#e0457b'; c.fillText('!', 0, 0); c.restore(); }
  if (S.f === 4) { c.save(); for (let i = 0; i < 2; i++) { const u = (S.v * 0.35 + i / 2) % 1, x = P.x + (7 + Math.sin(u * 5 + i) * 1.2) * m, y = P.y - 15 - u * 9; c.globalAlpha = 0.9 * Math.sin(u * Math.PI); c.fillStyle = '#ff9ebd'; c.beginPath(); c.moveTo(x, y + 1.3); c.bezierCurveTo(x - 2.4, y - 0.6, x - 1, y - 2, x, y - 0.7); c.bezierCurveTo(x + 1, y - 2, x + 2.4, y - 0.6, x, y + 1.3); c.fill(); } c.restore(); }
}
