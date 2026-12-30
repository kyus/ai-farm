// 🐉♨️ 눈꽃 아기 용의 온천: 뭔지도 모르고 신나게 돌진해 풍덩, 닿자마자 아뜨뜨! 튕겨 나와 바위에 엉덩방아 → 두 발을 끌어안고 부들부들 → 호호 불고 → 발끝 하나로 간보기 → 살금살금 들어감
//   → 꾹 참다가 → 어? → 스르르 녹아 헤벌레 둥둥 → 너무 오래 있어 새빨개지고 눈이 뺑뺑 → 나와서 오뚝이처럼 기우뚱기우뚱 → 앞으로 풀썩, 철푸덕 → 머리를 짚고 정신 차림
// 시트(dragon-bath, 4×4): 0 아뜨뜨 · 1 호호 · 2 간보기 · 12 빈칸 · 13 앗 뜨 (두 발을 끌어안음) · 4 비틀의 몸만 · 3 비틀의 머리만 · 5 철푸덕 · 14 정신 차리기
//   물속 6 꾹 · 7 어? · 8 녹는 중 · 9 헤벌레의 몸만 · 10·15 헤벌레의 머리만 (침·활짝 — 목을 축으로 돌려 고개가 이어서 넘어감) · 11 어질어질. M 을 더한 칸은 평소 시트(pet-dragon)
export const DIP = { c: [210, 244], ax: 115, ay: 190, s: 1 / 11.5, p: 0.15, // 기준점: 물 밖은 발밑, 물속은 물 높이 · p: 한 번 쉴 때 온천에 갈 확률
  dive: [205, 292], rock: [74, 262], enter: [158, 298], soak: [214, 304], edge: [140, 348], seat: 0, // 온천 그림에서: 뛰어드는 곳 · 왼쪽 바위 · 살금살금 들어가는 곳 · 둥둥 떠가 머무는 곳 · 나올 때 딛는 앞 바위 · 대신 비워 둘 자리(ONSEN.seats)
  loops: [3, 6] }; // 헤벌레 한 바퀴(BLISS)를 몇 번
const M = 100, TAU = Math.PI * 2;
// 뺑뺑 도는 눈 자리 [x, y, 반지름 x, y] (시트 px, 기준점에서)
const EYES = { 3: [[25.3, -124.9, 8.2, 8.1], [54.4, -115.2, 6.4, 7.6]], 5: [[25.3, -40.3, 8.2, 8.1], [55.6, -38, 6.4, 7.6]], 11: [[-10.9, -66.6, 6.5, 6.4], [20, -64.4, 5, 6.1]] };
// [어디, 칸, 초, 이름]
const IN = [['look', M + 8, 0.7], ['look', M + 12, 0.95, 'hop'], ['charge', M, 1], ['under', -1, 0.2], ['burst', 0, 0.62], ['hot', 13, 1.4], ['blow', 1, 3.6], ['toe', 2, 5.2], ['slide', 6, 0.95]];
const WARM = [['soak', 6, 2, 'brace'], ['soak', 7, 1.9, 'oh'], ['soak', 8, 3.4, 'melt']], LOLL = 3.2, BLISS = [['soak', 9, LOLL * 2, 'drool'], ['soak', 8, 2.2, 'melt'], ['soak', 9, LOLL * 2, 'laugh'], ['soak', 8, 2.2, 'melt']] /* LOLL: 고개가 한 번 갔다 오는 데 */, BOIL = [['soak', 11, 4.8, 'boil']];
const REEL = 3.65, FALL = 0.5, OUT = [['climb', 4, 0.62, 'reel'], ['edge', 4, 0.95, 'reel'], ['down', 4, 0.5, 'reel'], ['stagger', 4, REEL, 'reel'], ['flop', 5, 4.8], ['wake', 14, 2.7], ['up', M + 8, 0.5]];
const sum = (xs) => xs.reduce((a, x) => a + x[2], 0), when = (list, at) => sum(list.slice(0, list.findIndex((x) => x[0] === at)));
export const dipIn = sum(IN), dipSoak = (n) => sum(WARM) + sum(BLISS) * n + sum(BOIL), dipSpan = (n) => dipIn + dipSoak(n) + sum(OUT);
export const dipLoops = (r = Math.random()) => DIP.loops[0] + Math.floor(r * (DIP.loops[1] - DIP.loops[0] + 1));
export const DIP_T = Object.fromEntries(['charge', 'under', 'burst', 'hot', 'blow', 'toe', 'slide'].map((k) => [k, when(IN, k)])); // 들어가기 전 장면마다 시작하는 때
export const DIP_CUES = [['plunge', DIP_T.under], ['hothot', DIP_T.burst]]; // 🔔 소리 나는 때 (sfx.js dip)
// 온천에 온 지 u 초 (n = 헤벌레 바퀴 수): { at 어디, f 칸, v 그 동작이 된 지 몇 초, q 얼마나 갔나 (0~1), tag, w 물에 들어간 지 몇 초, heat 얼굴이 달아오른 정도, dizzy 눈이 돌기 시작한 지 몇 초, out 나오기 시작한 지 몇 초 }
export function dipAt(u, n) {
  const step = (list, v, prev) => { for (const [at, f, s, tag] of list) { if (v < s) return { at, f, v, q: v / s, tag, prev }; v -= s; prev = [f, tag]; } const [at, f, s, tag] = list.at(-1); return { at, f, v: s, q: 1, tag }; };
  if (u < dipIn) { const s = step(IN, u); if (s.at === 'toe' && s.v >= TOE[0] + YANK && s.v < TOE[0] + YANK + EEK) s.f = 13; return { ...s, heat: 0 }; } const w = u - dipIn, dur = dipSoak(n), hot = dur - sum(BOIL);
  if (w >= dur) return { ...step(OUT, w - dur), dizzy: w - hot, out: w - dur, heat: 1 };
  const warm = sum(WARM), S = w < warm ? step(WARM, w) : w < hot ? step(BLISS, (w - warm) % sum(BLISS), [8, 'melt']) : step(BOIL, w - hot); return { ...S, w, heat: unit((w - hot + 14) / 14), dizzy: w >= hot ? w - hot : undefined };
}
// 헤벌레하며 넘어가는 고개의 기울기 (라디안, 오른쪽이 +). 앞뒤 칸(8)의 고개와 같은 NOD 에서 시작하고 끝남
const NOD = -0.19, SWAY = { drool: [-0.075, 0.225], laugh: [0, 0.24] };
export const lollAt = (tag, v) => { const [mid, amp] = SWAY[tag]; return mid - amp * Math.cos(v / LOLL * TAU - Math.acos((mid - NOD) / amp)); };
// 기우뚱: 나오기 시작한 지 w 초에 몸이 기운 각 rot · 한 박자 늦게 따라 휘청이는 고개 head · 휘청 디딘 만큼 step (모두 보는 쪽이 +) · 마지막 FALL 초엔 앞으로 풀썩 (fall 0~1)
const TIP = sum(OUT.slice(0, 4)) - FALL, SWING = TIP / 4;
export function reelAt(w) {
  const a = w / SWING * TAU, k = 0.075 + 0.115 * ease(w / (TIP * 0.8)), fall = unit((w - TIP) / FALL), z = 1 - fall;
  return { rot: Math.sin(a) * k * z + 1.15 * fall * fall, head: -0.12 + Math.sin(a - 1.15) * k * 1.5 * z - 0.22 * Math.sin(fall * Math.PI * 0.75), step: 1.05 * Math.tanh(2.6 * Math.sin(a - 0.4)) * unit(w - 1.4), hop: Math.max(0, Math.abs(Math.cos(a - 0.4)) - 0.8) * 3 * z * unit(w - 1.4), fall };
}
const FEET = [-33, 30]; // 비틀 그림의 뒷발·앞발 (시트 px): 기운 쪽 발을 축으로 돎
const HEAD = { drool: [10, -0.297, -8.3, -37.7], laugh: [15, 0.19, -6.1, -36.3], reel: [3, 0, 27.3, -88] }, NECK = [-8.3, -37.7]; // 머리 칸 · 그림에서 이미 기운 각 · 그 칸의 목 자리 · 헤벌레 몸의 목 자리 (시트 px)
// 간보기: 발끝을 물 쪽으로 얼마나 뻗었나 (1 = 물에 닿음, 음수 = 움찔 물러남)
export const TOE = [1.35, 3.5], YANK = 0.16, EEK = 1.05; // 첫 번째·두 번째로 닿는 때 · 첫 번째에 닿고 나서 화들짝 빼는 때 · 발을 끌어안고 있는 동안
export function toeAt(v) {
  const [a, b] = TOE; if (v < a - 0.7) return Math.sin(v * 9) * 0.05; if (v < a + YANK) return ease((v - a + 0.7) / 0.7); // 머뭇머뭇 → 쑥
  if (v < b - 0.8) { const k = v - a - YANK; return -0.55 * Math.exp(-2.4 * k) + 1.55 * Math.max(0, 1 - k / 0.09); } return ease((v - b + 0.8) / 0.8); // 앗 뜨! → 살금살금 다시
}
const unit = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { const q = unit(x); return q * q * (3 - 2 * q); }, jelly = (v, a) => -a * Math.exp(-5 * v) * Math.cos(16 * v), rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// 뺑뺑 도는 정도: 천천히 돌기 시작해 점점 빨라지고, 엎어지면 서서히 풀림
const FLOP = when(OUT, 'flop'), spin = (S) => { const v = S.dizzy, q = Math.min(v, 2.4), a = q * q * 2 + Math.max(0, v - 2.4) * 9.6, k = S.out > FLOP ? S.out - FLOP : 0; return a - (k ? Math.min(k, 5) ** 2 * 0.96 : 0); };
// —— 미리 그려 두고 찍는 것들 (장면마다 번짐을 새로 만들지 않게) ——
const made = {}, stamp = (id, w, h, paint) => { if (made[id]) return made[id]; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d')); return (made[id] = cv); };
const puff = () => stamp('puff', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const chill = () => stamp('chill', 64, 64, (c) => { for (const [r, a, b] of [[32, 'rgba(120,190,245,.75)', 'rgba(120,190,245,0)'], [22, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)']]) { const g = c.createRadialGradient(32, 32, 0, 32, 32, r); g.addColorStop(0, a); g.addColorStop(0.5, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, 64, 64); } }); // 호 부는 찬 입김
const cellAt = (f) => [(f % 4) * DIP.c[0], Math.floor(f / 4) * DIP.c[1], DIP.c[0], DIP.c[1]];
const FLUSH = { 8: [114, 126], 10: [101, 122], 15: [116, 126] };
const blush = (img, f) => stamp(`blush${f}`, ...DIP.c, (c) => { const [w, h] = DIP.c, [x, y] = FLUSH[f]; c.drawImage(img, ...cellAt(f), 0, 0, w, h); c.globalCompositeOperation = 'source-in'; const g = c.createRadialGradient(x, y + 3, 6, x, y + 3, 45); g.addColorStop(0, 'rgba(255,62,52,.62)'); g.addColorStop(0.6, 'rgba(255,88,76,.42)'); g.addColorStop(1, 'rgba(255,110,96,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); // 달아오른 얼굴빛
let swirl; const spiral = () => { if (swirl) return swirl; swirl = new Path2D(); for (let i = 0; i <= 46; i++) { const a = i / 46 * TAU * 2.35, r = 0.05 + 0.85 * i / 46; swirl[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return swirl; };
// 한 칸 그리기. dir: 보는 쪽 · sq: 말랑 (+ 길쭉) · rot: 기울기 (보는 쪽으로 +)
function sprite(c, img, S, x, y, dir, { sq = 0, rot = 0, heat = 0, head = 0 } = {}) {
  const D = DIP, f = S.f, [w, h] = D.c, put = (k) => { c.drawImage(img, ...cellAt(k), -D.ax, -D.ay, w, h); if (heat > 0.02 && FLUSH[k]) { const a = c.globalAlpha; c.globalAlpha = a * heat; c.drawImage(blush(img, k), -D.ax, -D.ay, w, h); c.globalAlpha = a; } };
  c.save(); c.translate(x, y); c.rotate(rot * dir); c.scale(dir * D.s * (1 - sq), D.s * (1 + sq)); c.imageSmoothingQuality = 'high'; put(f);
  const eyes = (k) => { if (!EYES[k] || S.dizzy == null) return; const a = spin(S), P = spiral(); c.strokeStyle = '#5a3a3a'; c.lineCap = 'round'; EYES[k].forEach(([ex, ey, rx, ry], i) => { c.save(); c.translate(ex, ey); c.scale(rx, ry); c.rotate((i ? -1 : 1) * a); c.lineWidth = 0.2; c.stroke(P); c.restore(); }); }; eyes(f);
  if (HEAD[S.tag]) { const [k, own, nx, ny] = HEAD[S.tag], reel = S.tag === 'reel'; c.save(); if (reel) c.translate(nx, ny); else c.translate(...NECK); c.rotate(reel ? head : lollAt(S.tag, S.v) - own); c.translate(-nx, -ny); put(k); eyes(k); c.restore(); }
  c.restore();
}
const shade = (c, x, y, w, a = 0.2) => { c.save(); c.globalAlpha = a; c.fillStyle = '#2b1b3a'; c.beginPath(); c.ellipse(x, y, w, w * 0.34, 0, 0, TAU); c.fill(); c.restore(); };
const ring = (c, x, y, r, a, w = 0.45) => { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, r, r * 0.32, 0, 0, TAU); c.stroke(); };
// 첨벙: 부채꼴로 솟는 물방울과 퍼지는 물결 (p 세기)
function splash(c, x, y, v, p, seed) {
  if (!(v >= 0 && v < 1.5)) return; c.save(); c.strokeStyle = '#fff';
  for (let i = 0; i < 3; i++) { const q = (v - i * 0.16) / 0.95; if (q > 0 && q < 1) ring(c, x, y, 2 + q * 13 * p, 0.8 * (1 - q), 0.6); }
  // 물기둥: 가운데가 솟았다가 넓게 주저앉음
  if (p > 0.8 && v < 0.42) { const q = v / 0.42, h = Math.sin(Math.sqrt(q) * Math.PI) * 11 * p, w = (3.2 + q * 4.5) * p; for (const [k, a] of [[1, 0.5], [0.62, 0.8]]) { c.globalAlpha = a * (1 - q * q); c.fillStyle = k < 1 ? '#ffffff' : '#c9f1f4'; c.beginPath(); c.moveTo(x - w * k, y); c.quadraticCurveTo(x - w * 0.5 * k, y - h * 0.4 * k, x - w * 0.72 * k, y - h * 0.8 * k); c.quadraticCurveTo(x - w * 0.24 * k, y - h * 0.62 * k, x, y - h * k); c.quadraticCurveTo(x + w * 0.24 * k, y - h * 0.62 * k, x + w * 0.72 * k, y - h * 0.8 * k); c.quadraticCurveTo(x + w * 0.5 * k, y - h * 0.4 * k, x + w * k, y); c.closePath(); c.fill(); } }
  for (let i = 0, n = Math.round(34 * p); i < n; i++) { // 튀는 방향으로 길쭉한 물방울 (큰 건 몇 개만)
    const a = rnd(seed + i * 1.7) - 0.5, b = rnd(seed + i * 3.9), up = (15 + 27 * b * (1 - Math.abs(a))) * Math.sqrt(p), d = v - rnd(seed + i * 8.1) * 0.1, T = up / 42; if (d < 0) continue;
    const vx = a * 32 * p, X = x + a * 5 * p + vx * Math.min(d, T), Y = y + (rnd(i * 2.3 + seed) - 0.5) * 2.4;
    if (d < T) { const vy = up - 84 * d, R = 0.24 + 0.42 * rnd(seed + i * 5.3) ** 3 * p, L = R * (1 + Math.min(1.6, Math.hypot(vx, vy) * 0.045)); c.globalAlpha = 0.92; c.fillStyle = i % 3 ? '#f6feff' : '#bfeaf2'; c.beginPath(); c.ellipse(X, Y - up * d + 42 * d * d, L, R, Math.atan2(-vy, vx), 0, TAU); c.fill(); } else if (d < T + 0.4) { const q = (d - T) / 0.4; ring(c, X, Y, 0.3 + q * 1.7, 0.5 * (1 - q), 0.25); }
  }
  c.restore();
}
// 모락모락: n 가닥이 차례로 피어오름 (k 짙기 · w 퍼지는 너비 · up 오르는 높이)
function steam(c, x, y, t, n, { k = 0.8, w = 5, up = 9, r = 2.4, fast = 0.7 } = {}) {
  if (k <= 0.01) return; const P = puff(); c.save(); for (let i = 0; i < n; i++) { const a = t * fast + i / n, u = a % 1, j = Math.floor(a) + i * 7, X = x + (rnd(j) - 0.5) * w + Math.sin(u * 5 + i * 2) * 0.9, R = r * (0.55 + u * 0.95); c.globalAlpha = k * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.8; c.drawImage(P, X - R, y - u * up - R, R * 2, R * 2); } c.restore();
}
function word(c, s, x, y, z, a, [ink, fill], size = 4.6, rot = 0) { if (!s || a <= 0.01) return; c.save(); c.translate(x, y); c.rotate(rot); c.scale(z, z); c.globalAlpha = a; c.font = `${size}px 'Jua', sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = size * 0.28; c.strokeStyle = ink; c.fillStyle = fill; c.strokeText(s, 0, 0); c.fillText(s, 0, 0); c.restore(); }
function twinkle(c, x, y, r, a, col) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) { const R = i % 2 ? r * 0.32 : r, b = i * TAU / 8 - TAU / 4; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(b) * R, y + Math.sin(b) * R); } c.closePath(); c.fill(); }
function heart(c, x, y, z, a) { c.globalAlpha = a; c.fillStyle = '#ff9ebd'; c.beginPath(); c.moveTo(x, y + 1.3 * z); c.bezierCurveTo(x - 2.4 * z, y - 0.6 * z, x - z, y - 2 * z, x, y - 0.7 * z); c.bezierCurveTo(x + z, y - 2 * z, x + 2.4 * z, y - 0.6 * z, x, y + 1.3 * z); c.fill(); }
const HOT = ['#a3271c', '#fff1e6'], COOL = ['#35619a', '#f4fbff'], MELT = ['#c2557f', '#fff3f8'];
// 온천 그림 위에 한 장면. gx, gy: 온천 옆 땅 · pt: 온천 그림 자리 → 화면 · m: 온천이 뒤집혔으면 -1 · dragon(x, y, 칸, 방향, 기울기): 평소 모습 그리기 · say: 외치는 말
export function drawDragonBath(c, img, S, { u, gx, gy, pt, m, t, dragon, say }) {
  const T = DIP_T, dive = pt(DIP.dive), rock = pt(DIP.rock), en = pt(DIP.enter), far = pt(DIP.soak), edge = pt(DIP.edge), mix = (a, b, q) => a + (b - a) * q;
  if (S.at === 'look') { // 물끄러미 → 신나서 폴짝폴짝
    const j = S.tag ? Math.abs(Math.sin(S.v / 0.95 * Math.PI * 2)) : 0; shade(c, gx, gy, 5 - j); dragon(gx, gy - j * 2.6, S.f, m); if (S.tag) { c.save(); for (let i = 0; i < 3; i++) twinkle(c, gx + m * (5 + i * 2.2), gy - 13 - i * 1.6 + (i % 2) * 2.4, 1.3 * Math.sin(unit(S.q * 1.3 - i * 0.1) * Math.PI), 0.95, '#ffd76a'); c.restore(); }
  } else if (S.at === 'charge') { // 날아올라 온천으로 쏜살같이
    const e = S.q ** 1.45, top = Math.min(gy, dive.y) - 24, x = mix(gx, dive.x, e), y = (1 - e) ** 2 * gy + 2 * e * (1 - e) * (top - 4) + e * e * (dive.y + 7), down = S.q > 0.56; shade(c, x, mix(gy, dive.y, e), 4.4 - Math.sin(e * Math.PI) * 1.6, 0.15);
    c.save(); if (down) { c.beginPath(); c.rect(x - 40, dive.y - 90, 80, 90); c.clip(); } dragon(x, y, down ? M + 19 : M + [0, 1, 2, 3][Math.floor(S.v * 13) % 4], m, down ? 0.1 + (S.q - 0.56) * 1.5 : 0); c.restore();
  } else if (S.at === 'burst' || S.at === 'hot') { // 물에서 튕겨 나와 바위에 엉덩방아 (한 번 통 튀고) → 두 발을 끌어안고 부들부들
    let x = rock.x, y = rock.y, rot = 0, sq = 0; if (S.at === 'burst') { const q = S.q; x = mix(dive.x, rock.x, q); y = mix(dive.y + 4 * (1 - q), rock.y, q) - Math.sin(q * Math.PI) * 17; rot = Math.sin(S.v * 34) * 0.1; sq = 0.1 * (1 - q); } else { const v = S.v - 0.3; if (v < 0) y -= Math.sin(S.q * 1.4 / 0.3 * Math.PI) * 2.2; else x += Math.sin(v * 52) * 0.17 * unit(1.1 - v); sq = v < 0 ? -0.2 * Math.exp(-16 * S.v) : jelly(v, 0.11); shade(c, rock.x, rock.y, 5); }
    c.save(); if (S.at === 'burst' && S.q < 0.3) { c.beginPath(); c.rect(x - 40, dive.y - 90, 80, 90); c.clip(); } sprite(c, img, S, x, y, m, { rot, sq }); c.restore();
    const b = u - T.burst; steam(c, x, y - 6, b, 5, { k: 0.75, w: 9, up: 8, fast: 1.3 }); drips(c, x, y, b, m); word(c, say.hot, x + m * 2 + Math.sin(b * 40) * 0.3, y - 18.5, Math.min(1, b * 9) * (1 + 0.3 * Math.exp(-b * 8)), 1, HOT, 5, -0.08 * m);
  } else if (S.at === 'blow') { // 발을 붙잡고 호~ 호~ 호~
    const k = Math.floor(S.v / 1.2), v = S.v - k * 1.2, on = unit(v / 0.12) * unit((0.85 - v) / 0.25); shade(c, rock.x, rock.y, 5.4); sprite(c, img, S, rock.x, rock.y, m, { sq: jelly(S.v, 0.1) + 0.02 * Math.sin(unit(v / 0.35) * Math.PI) - 0.015 * on, rot: 0.035 * on });
    const x = rock.x + m * 2, y = rock.y - 6.4; steam(c, rock.x + m * 2.6, rock.y - 8, S.v, 3, { k: 0.7 * (1 - S.q), w: 2, up: 6, r: 1.6 }); const P = chill(); c.save(); for (let i = 0; i < 6; i++) { const w = v - 0.08 - i * 0.09, q = w / 0.6; if (q <= 0 || q >= 1) continue; const X = x + m * (0.6 + q * 7), Y = y + 0.6 + Math.sin(i * 2.1) * 1.1 * q, R = 0.6 + q * 1.5; c.globalAlpha = 0.95 * (1 - q); c.drawImage(P, X - R, Y - R, R * 2, R * 2); } c.restore();
    word(c, say.blow, rock.x + m * (8.6 + v * 1.6), rock.y - 9 - v * 1.4, 1, on, COOL, 3.4, 0.05 * m);
  } else if (S.at === 'toe') { // 발끝 하나로 간보기: 살짝 → 앗 뜨! → 살금살금 다시, 조금 견딜 만한데?
    const eek = S.f === 13, k = eek ? 0 : toeAt(S.v), v0 = S.v - TOE[0] - YANK, v1 = S.v - TOE[1], jump = v0 > 0 && v0 < 0.32 ? Math.sin(v0 / 0.32 * Math.PI) * 3.4 : 0, x = rock.x + m * k * 1.5, y = rock.y + k * 0.5; shade(c, rock.x, rock.y, 5.4);
    sprite(c, img, S, x, y - jump, m, { rot: k * 0.075 + (v1 > 0 ? Math.sin(v1 * 6) * 0.012 : 0), sq: eek ? jelly(v0, 0.12) + Math.sin(v0 * 44) * 0.012 * unit(1 - v0) : v0 > EEK ? jelly(v0 - EEK, 0.05) : 0 }); const tx = rock.x + m * 6.7, ty = rock.y + 1.3;
    c.save(); c.strokeStyle = '#fff'; for (const at of [TOE[0], TOE[1], TOE[1] + 0.55, TOE[1] + 1.1]) { const q = (S.v - at + 0.06) / 0.9; if (q > 0 && q < 1) ring(c, tx, ty, 0.6 + q * 5, 0.85 * (1 - q)); } c.restore();
    if (v0 > 0) { steam(c, tx, ty - 1, v0, 2, { k: 0.6 * unit(1 - v0), w: 2, up: 5, r: 1.3 }); word(c, '!', rock.x + m * 1, rock.y - 16.5, Math.min(1, v0 * 10), unit((0.9 - v0) * 5), HOT, 6); }
  } else if (S.at === 'slide' || S.at === 'soak') soak(c, img, S, { t, m, rock, en, far, say });
  else if (S.at !== 'under') out(c, img, S, { gx, gy, far, edge, m, dragon });
  // 물에 남는 자취: 첫 풍덩 · 튀어나올 때 · 물속에 있는 동안의 거품
  if (u < T.blow + 1) { splash(c, dive.x, dive.y, u - T.under + 0.05, 1.25, 3.1); splash(c, dive.x, dive.y, u - T.burst, 0.95, 9.4); const b = u - T.under; if (b > 0 && b < 2.4) { steam(c, dive.x, dive.y, b, 8, { k: 0.9 * unit(2.4 - b), w: 13, up: 13, r: 3.6, fast: 0.9 }); if (S.at === 'under') { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 0.35; for (let i = 0; i < 7; i++) { const q = (b * 2.2 + i / 7) % 1, j = Math.floor(b * 2.2 + i / 7) * 5 + i; c.globalAlpha = 0.9 * (1 - q * q) * unit(b * 4); c.beginPath(); c.arc(dive.x + (rnd(j) - 0.5) * 9, dive.y + (rnd(j + 3) - 0.5) * 2.6 - q * 1.4, 0.3 + q * 0.85, 0, TAU); c.stroke(); } c.restore(); } } }
  if (S.out >= 0 && S.out < 1.4) splash(c, far.x, far.y, S.out, 0.55, 5.7);
}
function drips(c, x, y, v, m) { if (v > 1.7) return; c.save(); c.fillStyle = '#e8faff'; for (let i = 0; i < 9; i++) { const q = v * 2.1 - i * 0.24; if (q <= 0 || q >= 1) continue; const a = rnd(i * 3.3) - 0.5; c.globalAlpha = 0.9 * (1 - q * 0.5); c.beginPath(); c.arc(x + a * 13 * (1 + q * 0.7), y - 4 - rnd(i * 7.7) * 7 + q * q * 11 - q * 4, 0.55, 0, TAU); c.fill(); } c.restore(); }
// 물속: 다른 펫들처럼 물 높이 위만
function soak(c, img, S, { t, m, rock, en, far, say }) {
  const into = S.at === 'slide', w = into ? 0 : S.w, go = into ? 0 : ease((w - 3.4) / 13), wob = (1 - S.heat * 0.5) * go, boil = S.tag === 'boil';
  let x = en.x + (far.x - en.x) * go + Math.sin(t * 0.5) * 1.1 * wob, y = en.y + (far.y - en.y) * go + Math.sin(t * 0.37) * 0.5 * wob, dip = 0, rot = 0, sq = 0;
  if (into) { const q = S.q, e = ease(q); x = rock.x + m * 4 + (en.x - rock.x - m * 4) * e; dip = -(en.y - rock.y - 1) * (1 - e) - 4.7 * (1 - e) - Math.sin(q * Math.PI) * 1.6; sq = jelly(S.v, 0.12); } // 바위에서 조심조심 미끄러져 내려옴
  else if (S.tag === 'brace') { dip = 0.2; x += Math.sin(S.v * 46) * 0.16 * unit(1.7 - S.v); sq = jelly(S.v, 0.05); } // 바들바들
  else if (S.tag === 'oh') { sq = jelly(S.v, 0.1); dip = -0.5 * Math.exp(-3 * S.v); }
  else if (S.tag === 'melt') { const k = S.w > 8 ? 1 : ease(S.v / 1.6); dip = 1.1 * k + (S.w > 8 ? Math.sin(S.v * 1.9) * 0.3 : 0); sq = (S.w > 8 ? 0 : jelly(S.v, 0.05)) - 0.045 * k; } // 처음 녹을 때만 스르르 가라앉음
  else if (HEAD[S.tag]) { const a = lollAt(S.tag, S.v) - NOD; rot = a * 0.14; x += m * a * 2.6; dip = 1.1 + Math.sin(S.v * 1.9) * 0.3; sq = -0.045 + Math.sin(S.v * 1.9) * 0.012; } // 고개가 먼저, 몸은 조금 따라감
  else if (boil) { const k = unit(S.v / 1.2), a = S.v * 3.4; rot = Math.sin(a) * 0.1 * k; x += Math.sin(a) * 1.1 * k; dip = 1.1 + ease((S.v - 1.6) / 1.9) * 2.6 - ease((S.v - 4.35) / 0.4) * 3.4; sq = jelly(S.v, 0.08); }
  const FADE = 0.14, fade = S.prev && S.v < FADE && !boil && S.w > 7 ? 1 - S.v / FADE : 0, old = fade ? { ...S, ...(S.prev[1] === 'melt' ? { f: 8, tag: 'melt' } : { f: 9, tag: S.prev[1], v: 0 }) } : null; // 표정이 바뀔 때 고개 각도를 맞춰 짧게 겹침
  const bob = into ? 0 : Math.sin(t * 1.6) * 0.3, Y = y + dip + bob, o = { rot, sq, heat: S.heat }, box = (a, h) => { c.beginPath(); c.rect(x - 40, a, 80, h); c.clip(); };
  const wet = into ? ease((S.q - 0.25) / 0.6) : 1, line = y; if (into && S.q < 0.55) { sprite(c, img, S, x, Y, m, o); } else { c.save(); box(line - 60, 60); sprite(c, img, S, x, Y, m, o); if (old) { c.globalAlpha = fade; sprite(c, img, old, x, Y, m, { ...o, heat: S.heat }); } c.restore(); }
  c.save(); c.strokeStyle = '#fff'; const rw = 5.4; if (wet > 0.3) { ring(c, x, line, rw, 0.6 * wet, 0.35); const q = (t * 0.45) % 1; ring(c, x, line, rw + q * 7, 0.5 * (1 - q) * wet, 0.35); if (S.tag === 'brace') for (let i = 0; i < 2; i++) { const p = (t * 1.9 + i / 2) % 1; ring(c, x, line, rw + p * 3, 0.45 * (1 - p), 0.22); } } c.restore(); // 떨 땐 잔물결
  const hx = x + m * 0.5, hy = line - 9.5 + dip; // 머리 위
  if (S.tag === 'oh') { c.save(); for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.08 + i * 0.168), q = unit((S.v - 0.1 - (i % 3) * 0.13) / 1.1); twinkle(c, x + Math.cos(a) * (8 + q * 3.5), line - 6 + Math.sin(a) * (6.5 + q * 3), 1.5 * Math.sin(q * Math.PI), 1, i % 2 ? '#ffe58a' : '#ffffff'); } c.restore(); }
  if (HEAD[S.tag] || S.tag === 'melt') { const k = S.heat; if (k < 0.75) { c.save(); for (let i = 0; i < 2; i++) { const q = (S.w * 0.3 + i / 2) % 1; heart(c, x + m * (i ? -7.5 : 6.2) + Math.sin(q * 5 + i) * 1.2, line - 7 - q * 9, 0.85, 0.9 * Math.sin(q * Math.PI) * unit((0.75 - k) * 4)); } c.restore(); } if (HEAD[S.tag]) { const a = unit((S.v - 0.35) * 5) * unit((2.6 - S.v) * 2); word(c, say.bliss, x + m * 10.5, line - 7.5 - S.v * 0.9, 1 + 0.04 * Math.sin(S.v * 6), a, MELT, 3.6, 0.1 * m); } }
  if (S.heat > 0) { steam(c, hx, hy, t, 5, { k: 0.85 * S.heat, w: 7, up: 9 + S.heat * 3, r: 2.2 + S.heat, fast: 0.6 + S.heat * 0.5 }); sweat(c, x, line - 7 + dip, S.w, m, S.heat); }
  if (S.dizzy != null) stars(c, hx + rot * 60 * m, hy - 0.6, S.dizzy, unit(S.dizzy * 2)); if (boil && S.v > 1.8) { c.save(); c.strokeStyle = '#fff'; c.lineWidth = 0.32; for (let i = 0; i < 5; i++) { const q = (S.v * 1.6 + i / 5) % 1, j = Math.floor(S.v * 1.6 + i / 5) * 3 + i; c.globalAlpha = 0.9 * (1 - q); c.beginPath(); c.arc(x + (rnd(j) - 0.5) * 10, line + 0.8 - q * 1.6, 0.3 + q * 0.8, 0, TAU); c.stroke(); } c.restore(); }
}
function sweat(c, x, y, v, m, k) { c.save(); c.fillStyle = '#bfe9ff'; c.strokeStyle = '#4a8fc6'; c.lineWidth = 0.22; for (let i = 0; i < 4; i++) { const a = v * 0.75 + i / 4, q = a % 1, s = i % 2 ? 1 : -1; if (rnd(Math.floor(a) * 3.1 + i) > k) continue; const X = x + s * (3.9 + q * 3), Y = y + 1.2 - Math.sin(q * Math.PI * 0.8) * 2.2 + q * q * 3.4, r = 0.7; c.globalAlpha = Math.min(1, q * 8) * unit((1 - q) * 3); c.beginPath(); c.moveTo(X, Y - r * 1.8); c.quadraticCurveTo(X + r * 1.1, Y - r * 0.2, X + r * 0.9, Y + r * 0.3); c.arc(X, Y + r * 0.2, r * 0.9, 0.1, Math.PI - 0.1); c.quadraticCurveTo(X - r * 1.1, Y - r * 0.2, X, Y - r * 1.8); c.fill(); c.stroke(); } c.restore(); }
// 머리 위를 도는 별
const star = () => stamp('star', 64, 64, (c) => { c.translate(32, 33); c.beginPath(); for (let i = 0; i < 10; i++) { const R = i % 2 ? 11.5 : 24, b = i * TAU / 10 - TAU / 4; c[i ? 'lineTo' : 'moveTo'](Math.cos(b) * R, Math.sin(b) * R); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = '#a8641a'; c.stroke(); c.fillStyle = '#ffd84f'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff1ae'; c.stroke(); });
function stars(c, x, y, v, a) { const P = star(); c.save(); for (let i = 0; i < 3; i++) { const b = v * 3.6 + i * TAU / 3, back = Math.sin(b) < 0; const R = back ? 1.25 : 1.65; c.globalAlpha = a * (back ? 0.7 : 1); c.drawImage(P, x + Math.cos(b) * 5.4 - R, y + Math.sin(b) * 1.7 - R, R * 2, R * 2); } c.restore(); }
// 기우뚱기우뚱 나와서 철푸덕
const STAND = -2.4; // 휘청이는 자리 (땅에서, 보는 쪽으로 +) — 앞으로 풀썩 쓰러지면 gx 에 엎어짐
function out(c, img, S, { gx, gy, far, edge, m, dragon }) {
  const d = -m, reel = S.tag === 'reel', R = reel ? reelAt(S.out) : null; let x = gx, y = gy, rot = 0, sq = 0, z = 0; const hop = (a, b, up) => { const e = ease(S.q); x = a.x + (b.x - a.x) * e; y = a.y + (b.y - a.y) * e; z = Math.sin(S.q * Math.PI) * up; };
  const at = { x: gx + d * STAND, y: gy }; if (S.at === 'climb') hop({ x: far.x, y: far.y + 7 }, edge, 6); else if (S.at === 'edge') { x = edge.x; y = edge.y; sq = jelly(S.v, 0.07); } else if (S.at === 'down') hop(edge, at, 3.5); else if (S.at === 'stagger') { x = at.x; y = at.y; sq = jelly(S.v, 0.07); }
  if (reel) { rot = R.rot; x += d * R.step; const f = FEET[rot > 0 ? 1 : 0] * DIP.s; z += R.hop + f * Math.sin(rot); x += d * f * (1 - Math.cos(rot)); } // 기운 쪽 발은 땅에 붙어 있고 반대 발이 들림
  if (S.at === 'up') { const j = Math.sin(unit(S.q * 1.4) * Math.PI) * 2.4; shade(c, gx, gy, 5); return dragon(gx, gy - j, S.f, d); }
  const flop = S.at === 'flop', wake = S.at === 'wake'; if (wake) { sq = jelly(S.v, 0.1) + Math.sin(S.v * 3) * 0.01; rot = Math.sin(S.v * 13) * 0.05 * unit((S.v - 0.9) * 6) * unit((1.75 - S.v) * 3); } /* 머리를 짚고 도리도리 */ if (flop) { sq = -0.32 * Math.exp(-7 * S.v) * Math.cos(15 * S.v) + Math.sin(S.v * 2.6) * 0.015; }
  shade(c, x, y, flop ? 8 : 5 - z * 0.2); if (S.at === 'climb' && S.q < 0.35) { c.save(); c.beginPath(); c.rect(x - 40, far.y - 90, 80, 90); c.clip(); sprite(c, img, S, x, y - z, d, { rot, sq, head: R?.head }); c.restore(); } else sprite(c, img, S, x, y - z, d, { rot, sq, head: R?.head });
  const cool = wake ? 0.3 * unit(1 - S.v / 1.6) : flop ? 0.3 + 0.7 * unit(1 - S.v / 4.4) : 1, hy0 = y - z, top = reel ? (() => { const [, , nx, ny] = HEAD.reel, h = R.head, X = nx + 4 * Math.cos(h) + 80 * Math.sin(h), Y = ny - 80 * Math.cos(h) + 4 * Math.sin(h); return [d * (X * Math.cos(rot) - Y * Math.sin(rot)) * DIP.s, (X * Math.sin(rot) + Y * Math.cos(rot)) * DIP.s]; })() : null, hx = reel ? x + top[0] : wake ? x + d : x + d * 3.4, hy = reel ? hy0 + top[1] : flop ? y - 7 : y - 14.5; steam(c, hx, hy, S.out, 5, { k: 0.85 * cool, w: 6, up: 10, r: 2.8, fast: 0.9 }); stars(c, hx, hy, S.dizzy, wake ? 0 : flop ? unit((4.8 - S.v) * 1.5) : 1); drips(c, x, y - z, S.out * 0.7, m);
  if (flop && S.v < 0.6) { const P = puff(), q = S.v / 0.6; c.save(); for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, X = x + s * (6.4 + q * 2.8 + (i >> 1) * 0.5), R = 1 + q * 1.3; c.globalAlpha = 0.8 * (1 - q); c.drawImage(P, X - R, y - 0.6 - (i >> 1) * 0.7 * q - R, R * 2, R * 2); } c.restore(); }
}
