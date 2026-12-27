// 🔮 아기 구미호의 여우구슬 놀이: 구슬과 여우불을 그때그때 그림 (농장 scene.js · 펫 도감 diary.js 가 함께 씀)
// 자리·크기는 모두 '놀이를 시작한 지 u 초'만으로 정해져서 따로 기억할 것이 없음. 좌표는 구미호 시트 px, 기준점(발밑 가운데)이 0,0
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), io = (p) => p * p * (3 - 2 * p);
// 몸 동작 [칸, 초]: 앉기 → 눈 동그랗게 → 엎드려 톡톡 → 발로 꾹 → 둘레를 도는 구슬 보기 → 코에 얹기 → 돌려보내기
export const PEARL_SEQ = [[8, 0.5], [23, 1.6], [20, 1.5], [21, 1.1], [23, 2.1], [22, 2.1], [23, 0.9], [8, 0.6]];
export const PEARL_LEN = PEARL_SEQ.reduce((a, [, s]) => a + s, 0);
const NECK = [15, -51], NECK8 = [15, -47], R = 19;
// 구슬이 지나는 자리 [초, x, y, 크기]
const KEYS = [
  [0.3, ...NECK8, 0.2], [0.75, 26, -62, 0.6], [1.35, 66, -112, 1], [2.0, 74, -124, 1], // 목걸이에서 피어나 떠오름
  [2.45, 78, -R, 1], [2.75, 100, -R - 12, 1], [3.05, 78, -R, 1], [3.35, 104, -R - 8, 1], [3.65, 74, -R, 1], // 앞발로 톡톡
  [3.95, 70, -R + 2, 1], [4.55, 70, -R + 2, 1], // 발밑에 꾹 (발이 구슬 위로 보이게 뒤에 그림)
];
const ORBIT = [4.7, 6.6], NOSE = [48, -122], LAND = 7.05, LEAVE = 8.75, HOME = 9.45; // 몸 둘레 한 바퀴 반 · 코에 앉음 · 목걸이로
const POPS = [[0.55, 20, -56], [LAND, ...NOSE], [HOME, ...NECK]]; // 빛이 터지는 때
const spline = (a, b, c, d, p) => 0.5 * (2 * b + (c - a) * p + (2 * a - 5 * b + 4 * c - d) * p * p + (3 * b - a - 3 * c + d) * p * p * p);
export const PEARL_FLY = [KEYS[0][0], 1.35, LEAVE, HOME], PEARL_R = R; // 방석에서 날아오는 때 · 방석으로 돌아가는 때
// H: 방석 위 구슬 자리 {x, y, k} (농장). 없으면(도감) 목걸이에서 나오고 목걸이로 돌아감
export function pearlAt(u, H) { // {x, y, k: 크기, back: 몸 뒤} · 없으면 null
  if (u < KEYS[0][0] || u > HOME) return null;
  if (H && (u < PEARL_FLY[1] || u >= LEAVE)) { // 둥실 떠올라 포물선으로
    const go = u < LEAVE, p = go ? (u - KEYS[0][0]) / (PEARL_FLY[1] - KEYS[0][0]) : (u - LEAVE) / (HOME - LEAVE), A = go ? H : { x: NOSE[0], y: NOSE[1], k: 1 }, B = go ? { x: KEYS[2][1], y: KEYS[2][2], k: 1 } : H, e = io(p);
    return { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e - Math.sin(p * Math.PI) * Math.min(70, 24 + Math.hypot(B.x - A.x, B.y - A.y) * 0.18), k: A.k + (B.k - A.k) * e, back: false };
  }
  const n = KEYS.length, end = KEYS[n - 1];
  if (u < end[0]) {
    let i = 0; while (i < n - 2 && u >= KEYS[i + 1][0]) i++;
    const p = (u - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]), g = (j) => KEYS[clamp(j, 0, n - 1)], v = (c) => spline(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], p);
    return { x: v(1), y: Math.min(-R + 1, v(2)), k: v(3), back: u > 3.8 };
  }
  const ring = (q) => { const a = 0.15 + q * TAU * 1.5; return { x: -22 + Math.cos(a) * 112, y: -62 + Math.sin(a) * 40 - q * 18, k: 1 + Math.sin(a) * 0.16, back: Math.sin(a) < 0 }; }; // 앞에서 커지고 뒤에서 작아짐
  if (u < ORBIT[0]) { const p = io((u - end[0]) / (ORBIT[0] - end[0])), b = ring(0); return { x: end[1] + (b.x - end[1]) * p, y: end[2] + (b.y - end[2]) * p, k: end[3] + (b.k - end[3]) * p, back: p < 0.35 }; }
  if (u < ORBIT[1]) { const p = (u - ORBIT[0]) / (ORBIT[1] - ORBIT[0]); return ring(p < 0.5 ? p * p * 0.7 + p * 0.65 : p * 1 - 0.0); }
  if (u < LAND) { const p = (u - ORBIT[1]) / (LAND - ORBIT[1]), a = ring(1), e = io(p); return { x: a.x + (NOSE[0] - a.x) * e, y: a.y + (NOSE[1] - a.y) * e - Math.sin(p * Math.PI) * 46, k: a.k + (1 - a.k) * e, back: a.back && p < 0.45 }; }
  if (u < LEAVE) { const v = u - LAND, d = Math.exp(-v * 1.6); return { x: NOSE[0] + Math.sin(v * 4.2) * 3.2 * d + Math.sin(v * 2) * 0.8, y: NOSE[1] - Math.abs(Math.sin(v * 5)) * 7 * d, k: 1, back: false }; }
  const p = (u - LEAVE) / (HOME - LEAVE), e = io(p); return { x: NOSE[0] + (NECK[0] - NOSE[0]) * e + Math.sin(p * Math.PI) * 26, y: NOSE[1] + (NECK[1] - NOSE[1]) * e, k: 1 - 0.8 * e * e, back: false };
}
const soft = (c, x, y, r, rgb, a) => { if (a <= 0.004 || r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`); g.addColorStop(0.45, `rgba(${rgb},${(a * 0.42).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
// 여우불 한 송이: 둥근 밑동에서 혀 세 갈래가 날름거리며 타오름 (ang: 불꽃이 눕는 쪽)
function flame(c, x, y, s, ang, t, a) {
  if (a <= 0.02 || s <= 0.2) return;
  soft(c, x, y, s * 2.8, '176,104,255', 0.5 * a);
  c.save(); c.translate(x, y); c.rotate(ang + Math.PI / 2);
  const L = (n, sp) => Math.sin(t * sp + n * 2.1 + x * 0.02);
  for (const [k, col, dy] of [[1, `rgba(150,92,246,${0.72 * a})`, 0], [0.72, `rgba(240,138,232,${0.92 * a})`, 0.1], [0.42, `rgba(255,247,255,${a})`, 0.2]]) {
    const w = s * k, o = s * dy, h = w * (2.7 + 0.5 * L(0, 11)), q = w * 0.55 * L(1, 8), l = w * (1.45 + 0.35 * L(2, 13)), e = w * (1.75 + 0.35 * L(3, 12));
    c.fillStyle = col; c.beginPath(); c.moveTo(0, w * 0.8 + o);
    c.bezierCurveTo(-w * 1.0, w * 0.75 + o, -w * 1.25, -w * 0.2 + o, -w * 0.95 + q * 0.3, -l + o); // 왼쪽 혀
    c.quadraticCurveTo(-w * 0.72, -w * 0.75 + o, -w * 0.42, -w * 0.95 + o);
    c.quadraticCurveTo(-w * 0.5 + q * 0.5, -h * 0.72 + o, q, -h + o); // 가운데 혀
    c.quadraticCurveTo(w * 0.42 + q * 0.4, -h * 0.62 + o, w * 0.4, -w * 1.05 + o);
    c.quadraticCurveTo(w * 0.62, -w * 0.95 + o, w * 0.92 + q * 0.3, -e + o); // 오른쪽 혀
    c.bezierCurveTo(w * 1.3, -w * 0.3 + o, w * 1.0, w * 0.75 + o, 0, w * 0.8 + o); c.fill();
  }
  for (let i = 0; i < 2; i++) { const p = (t * 1.1 + i * 0.5) % 1; c.fillStyle = `rgba(226,150,255,${(0.9 * a * (1 - p)).toFixed(2)})`; c.beginPath(); c.arc(s * (0.5 * Math.sin(t * 3 + i * 4)), -s * (1.8 + p * 2.6), s * 0.17 * (1 - p * 0.6), 0, TAU); c.fill(); } // 불티
  c.restore();
}
const petal = (c, x, y, s, r, a) => { c.save(); c.translate(x, y); c.rotate(r); c.globalAlpha *= a; c.fillStyle = '#f7a8cf'; c.strokeStyle = 'rgba(150,80,140,.55)'; c.lineWidth = s * 0.16; c.beginPath(); c.moveTo(0, s); c.bezierCurveTo(-s, s * 0.1, -s * 0.6, -s, -s * 0.12, -s * 0.8); c.lineTo(0, -s * 0.5); c.lineTo(s * 0.12, -s * 0.8); c.bezierCurveTo(s * 0.6, -s, s, s * 0.1, 0, s); c.fill(); c.stroke(); c.restore(); };
const ORB = typeof Image === 'undefined' ? null : Object.assign(new Image(), { src: '/assets/props/fox-orb.webp' });
function orb(c, x, y, r, t) { // 진주빛 구슬 속에서 보랏빛 기운이 소용돌이침
  if (ORB?.complete && ORB.naturalWidth) { // 그림이 있으면 그림으로: 살짝 갸웃거리고 속에서 빛이 흐름
    c.save(); c.translate(x, y); c.save(); c.rotate(Math.sin(t * 1.3) * 0.22); c.imageSmoothingQuality = 'high'; c.drawImage(ORB, -r * 1.02, -r * 1.02, r * 2.04, r * 2.04); c.restore();
    c.beginPath(); c.arc(0, 0, r * 0.92, 0, TAU); c.clip(); const a = t * 1.7; soft(c, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.36, r * 0.6, '255,240,255', 0.5); soft(c, 0, 0, r * 0.7, '255,214,240', 0.22 + 0.16 * Math.sin(t * 3)); c.restore(); return;
  }
  c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.save(); c.clip();
  let g = c.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r); g.addColorStop(0, '#fff7fd'); g.addColorStop(0.45, '#fbc9e6'); g.addColorStop(0.8, '#c990f0'); g.addColorStop(1, '#8a5bd6'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const a = t * 2.4 + i * TAU / 3; c.strokeStyle = ['rgba(255,255,255,.75)', 'rgba(167,96,236,.6)', 'rgba(255,150,205,.7)'][i]; c.lineWidth = r * 0.24; c.beginPath(); for (let j = 0; j <= 8; j++) { const q = j / 8, b = a + q * 2.6, d = r * (0.12 + 0.74 * q); c.lineTo(Math.cos(b) * d, Math.sin(b) * d * 0.86); } c.stroke(); }
  soft(c, 0, 0, r * 0.62, '255,255,255', 0.75 + 0.2 * Math.sin(t * 5));
  c.restore(); c.strokeStyle = '#7a48a6'; c.lineWidth = Math.max(0.8, r * 0.1); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.44, r * 0.26, r * 0.15, -0.6, 0, TAU); c.fill(); c.beginPath(); c.arc(r * 0.36, r * 0.4, r * 0.08, 0, TAU); c.fill(); c.restore();
}
// side: 'back' 은 구미호를 그리기 전, 'front' 는 그린 뒤. c 의 원점은 구미호 발밑, 단위는 시트 px
export function drawPearl(c, u, side, H) {
  if (!(u >= 0 && u < PEARL_LEN)) return;
  const P = pearlAt(u, H), front = side === 'front'; c.save();
  if (P) {
    const r = R * P.k, glow = 0.8 + 0.2 * Math.sin(u * 6), low = clamp(1 + P.y / 90);
    if (!front) { c.save(); c.scale(1, 0.34); soft(c, P.x, 6, 46 * P.k, '186,120,255', 0.5 * low); c.restore(); if (low > 0) { c.fillStyle = `rgba(50,20,70,${0.2 * low})`; c.beginPath(); c.ellipse(P.x, 1, r * 0.85, r * 0.26, 0, 0, TAU); c.fill(); } } // 땅에 비친 보랏빛과 그림자
    // 지나온 길: 끝으로 갈수록 가늘어지는 빛 꼬리 (구슬과 겹치는 곳은 빼서 멈춰 있을 때 구슬을 덮지 않음)
    for (let i = 26; i >= 1; i--) { const q = pearlAt(u - i * 0.02, H); if (!q || q.back === front || Math.hypot(q.x - P.x, q.y - P.y) < r * 0.9) continue; const e = 1 - i / 27; soft(c, q.x, q.y, r * (0.3 + 1.25 * e), i % 2 ? '176,104,255' : '255,130,210', 0.42 * e * (q.x < 40 && q.y > -110 && front ? 0.6 : 1)); }
    // 구슬을 따라 도는 여우불 셋 (구슬이 떠오르면 하나씩 켜지고, 돌아갈 때 꺼짐)
    for (let i = 0; i < 3; i++) {
      const on = clamp((u - 1.0 - i * 0.3) / 0.4) * clamp((LEAVE + 0.35 - u) / 0.35); if (on <= 0) continue;
      const w = pearlAt(u - 0.05 - i * 0.035, H) || P, a = u * 3.1 + i * TAU / 3, d = r * 2.05, fx = w.x + Math.cos(a) * d, fy = w.y + Math.sin(a) * d * 0.5 - 2, behind = w.back;
      if (behind === front) continue;
      const v = pearlAt(u - 0.12, H) || P, mx = P.x - v.x, my = P.y - v.y, sp = Math.hypot(mx, my), up = -Math.PI / 2, go = Math.atan2(-my, -mx), k = clamp(sp / 26); // 빨리 날면 꼬리가 뒤로 눕고 멈추면 위로 탐
      flame(c, fx, Math.min(fy, -8), 9.5 * on, up + Math.atan2(Math.sin(go - up), Math.cos(go - up)) * k, u + i, on);
    }
    if (P.back !== front) {
      const over = front && P.x < 40 && P.y > -110 ? 0.4 : 1; soft(c, P.x, P.y, r * 3.2, '176,104,255', 0.6 * glow * over); soft(c, P.x, P.y, r * 1.9, '255,160,222', 0.75 * glow); // 몸 앞을 지날 땐 얼굴이 가리지 않게 옅게
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + u * 0.8, l = r * (1.7 + 0.35 * Math.sin(u * 5 + i * 2)); c.fillStyle = `rgba(255,236,255,${0.5 * glow})`; c.beginPath(); c.moveTo(P.x + Math.cos(a - 0.12) * r * 0.9, P.y + Math.sin(a - 0.12) * r * 0.9); c.lineTo(P.x + Math.cos(a) * l, P.y + Math.sin(a) * l); c.lineTo(P.x + Math.cos(a + 0.12) * r * 0.9, P.y + Math.sin(a + 0.12) * r * 0.9); c.fill(); }
      orb(c, P.x, P.y, r, u);
    }
  }
  if (front) for (const [at, x, y] of H ? [[KEYS[0][0], H.x, H.y], POPS[1], [HOME, H.x, H.y]] : POPS) { // 피어나고 내려앉고 스며들 때: 고리 + 벚꽃잎
    const p = (u - at) / 0.95; if (p < 0 || p > 1) continue;
    const e = 1 - (1 - p) ** 3; soft(c, x, y, 48 * (1 - p * 0.4), '255,205,245', 0.75 * (1 - p) ** 2);
    c.strokeStyle = `rgba(176,108,246,${0.8 * (1 - p)})`; c.lineWidth = 5 * (1 - p) + 0.5; c.beginPath(); c.arc(x, y, 14 + e * 52, 0, TAU); c.stroke();
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + at, d = 18 + e * (44 + (i % 3) * 12); petal(c, x + Math.cos(a) * d + Math.sin(p * 6 + i) * 3, y + Math.sin(a) * d * 0.85 + p * p * 26, 7.5, a + p * 4, 1 - p * p); }
  }
  c.restore();
}
// 🪷 방석 위에 떠 있는 구슬 (x, y: 구슬 가운데, r: 반지름 — 농장 논리 좌표)
export function drawOrb(c, x, y, r, t, a = 1) {
  if (a <= 0.02 || r <= 0.1) return; c.save(); c.globalAlpha *= a; const g = 0.8 + 0.2 * Math.sin(t * 2.2); soft(c, x, y, r * 2.7, '176,104,255', 0.42 * g); soft(c, x, y, r * 1.7, '255,170,225', 0.5 * g); orb(c, x, y, r, t);
  for (let i = 0; i < 3; i++) { const p = (t * 0.32 + i / 3) % 1, b = i * 2.4 + Math.floor(t * 0.32 + i / 3) * 1.9; c.fillStyle = `rgba(214,140,255,${(0.9 * Math.sin(p * Math.PI)).toFixed(2)})`; c.beginPath(); c.arc(x + Math.cos(b) * r * 1.25, y + r * 0.6 - p * r * 2.6, r * 0.11, 0, TAU); c.fill(); }
  c.restore();
}
// 🌙 구슬을 물고 자는 동안: 꼬리 사이로 숨 쉬듯 새어 나오는 빛
export function drawOrbGlow(c, x, y, r, t) { const g = 0.5 + 0.5 * Math.sin(t * 1.5); c.save(); soft(c, x, y, r * (1.5 + 0.35 * g), '190,120,255', 0.12 + 0.14 * g); soft(c, x, y, r * (0.7 + 0.2 * g), '255,176,232', 0.16 + 0.2 * g); c.restore(); }
