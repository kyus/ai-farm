// 🎬 컷인: 큰 기술을 처음 쓸 때 싸움이 잠깐 멈추고, 왼쪽 위에서 작은 띠가 쓱 밀고 들어옴 ① 눈을 바짝 잡아 번쩍 ② 확 물러나며 외치고 기술 이름이 쾅쾅 ③ 띠가 베이며 바로 발사
// 싸움판과 펫은 가리지 않음. 지난 시간(ms)만 보고 그림 — 멈춘 싸움판은 한 번만 찍어 두고(freezeShot) 깔아서, 컷인 동안은 싸움을 다시 그리지 않음
const TAU = Math.PI * 2;
export const CUTIN = { GLINT: 170, OPEN: 420, WORD: 520, STEP: 120, OUT: 1000, GO: 1030, all: 1180 }; // 눈빛 · 외침 · 이름 첫 마디 · 마디 사이 · 베임 · 싸움이 다시 흐름 · 끝
// crop: 그림에서 [x, y, 너비, 높이] · at: 그 칸의 왼쪽 위가 원래 그림의 어디인지 · z: 원래 그림의 몇 배인지 · eyes·head: 띠 가운데 놓을 자리(원래 그림 px) · glint: 번쩍일 눈 · close: 눈을 바짝 잡을 때 쓰는 더 또렷한 칸 · skin: 띠의 빛깔
export const CUT_ART = {
  dragon: { skin: 'frost', src: '/assets/props/cutin-dragon.webp', crop: [0, 0, 1662, 1732], at: [300, 110], z: 3.5, eyes: [652, 376], near: 2.15, head: [600, 392], far: 1.03, glint: [724, 361] },
  lure: { skin: 'fox', src: '/assets/props/cutin-fox-smile.webp', crop: [0, 666, 1107, 775], at: [105, 66], z: 1.15, close: { crop: [0, 0, 1470, 660], at: [470, 395], z: 3 }, eyes: [722, 508], near: 1.5, head: [690, 470], far: .5, glint: [648, 498] }, // 혼몽: 방긋
  foxfire: { skin: 'fox', src: '/assets/props/cutin-fox-glare.webp', crop: [0, 666, 1111, 757], at: [2030, 272], z: 1.15, close: { crop: [0, 0, 1530, 660], at: [2500, 445], z: 3 }, eyes: [2797, 556], near: 1.5, head: [2690, 512], far: .56, glint: [2716, 548] }, // 여우불: 꼬리로 막아서며 찌릿
};
const SKIN = {
  frost: { ink: '#0b1a45', bar: '#4fc3ff', sky: ['#7fd0ff', '#2f86dc', '#0d2c78'], dark: 'rgba(8,28,92,.55)', light: 'rgba(226,246,255,.75)', low: ['#c4ecff', '#8fd6ff'], halo: ['rgba(235,250,255,.95)', 'rgba(170,222,255,.4)', 'rgba(150,210,255,0)'] },
  fox: { ink: '#3b1152', bar: '#ff8ccf', sky: ['#ffb4e0', '#b65ad8', '#46187f'], dark: 'rgba(66,16,110,.5)', light: 'rgba(255,232,250,.75)', low: ['#ffd3f0', '#ff9fdc'], halo: ['rgba(255,244,252,.95)', 'rgba(255,176,232,.4)', 'rgba(230,140,255,0)'] },
};
const unit = (v) => Math.min(1, Math.max(0, v)), out3 = (v) => 1 - (1 - unit(v)) ** 3, back = (v) => { const q = unit(v) - 1; return 1 + 2.4 * q ** 3 + 1.4 * q ** 2; }, mix = (a, b, p) => a + (b - a) * p, rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const made = {}; function stamp(id, w, h, paint) { if (made[id]) return made[id]; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d')); return (made[id] = cv); }
const halo = (k) => stamp(`halo:${k}`, 256, 256, (c) => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); SKIN[k].halo.forEach((col, i) => g.addColorStop(i / 2, col)); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
const sky = (k) => stamp(`sky:${k}`, 256, 256, (c) => { const g = c.createRadialGradient(80, 118, 10, 80, 118, 230); SKIN[k].sky.forEach((col, i) => g.addColorStop([0, 0.35, 1][i], col)); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
const PAD = 40, word = (s, skin) => stamp(`w:${skin}:${s}`, 1000, 300, (c) => { // 기술 이름 한 마디: 뒤로 기운 굵은 글씨
  const { ink: INK, bar, low } = SKIN[skin];
  const font = (n) => { c.font = `${n}px 'Jua', 'Apple SD Gothic Neo', sans-serif`; return c.measureText(s).width; }; const size = Math.min(180, (180 * 860) / font(180)); font(size); c.setTransform(1, 0, -0.2, 1, 30, 0); c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const y = 150;
  c.strokeStyle = c.fillStyle = INK; c.lineWidth = 50; c.strokeText(s, PAD + 8, y + 9); c.strokeText(s, PAD, y); c.strokeStyle = bar; c.lineWidth = 27; c.strokeText(s, PAD, y); c.strokeStyle = INK; c.lineWidth = 15; c.strokeText(s, PAD, y); const g = c.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.45); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#ffffff'); g.addColorStop(0.56, low[0]); g.addColorStop(1, low[1]); c.fillStyle = g; c.fillText(s, PAD, y); c.canvas.wide = font(size); });
function twinkle(c, x, y, r, rot, skin) { c.save(); c.translate(x, y); c.rotate(rot); c.globalCompositeOperation = 'lighter'; c.drawImage(halo(skin), -r * 0.8, -r * 0.8, r * 1.6, r * 1.6); c.fillStyle = '#ffffff'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, d = i % 2 ? r * 0.09 : r * (i % 4 ? 0.62 : 1); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); c.restore(); }
function put(c, im, P, ax, ay, x, y, s) { const [sx, sy, w, h] = P.crop; c.drawImage(im, sx, sy, w, h, x + (P.at[0] - ax) * s, y + (P.at[1] - ay) * s, (w / P.z) * s, (h / P.z) * s); }
const trace = (c, q) => { c.beginPath(); q.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };
function rays(c, x, y, n, r0, seed, col, w) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) { const a = ((i + rnd(seed + i)) / n) * TAU, k = w * (0.3 + rnd(seed + i + 90)), r = r0 * (0.8 + rnd(seed + i + 40) * 0.7); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a - k) * 1300, y + Math.sin(a - k) * 1300); c.lineTo(x + Math.cos(a + k) * 1300, y + Math.sin(a + k) * 1300); } c.fill(); } // 얼굴로 모이는 집중선
const BAND = [[-40, 68], [612, 44], [550, 270], [-40, 292]];
function band(c, A, im, t, calm, a, orb) { // 작은 띠: 왼쪽에서 밀려 들어와 천천히 흐르고, 외치는 순간 눈에서 얼굴 전체로 확 물러남
  const slide = calm ? 0 : (back(t / 190) - 1) * 720 + t * 0.012, q = BAND.map(([x, y], i) => [i === 1 || i === 2 ? x + slide : x, y]), s = t - CUTIN.OPEN, p = s < 0 ? 0 : calm ? 1 : back(s / 150), k = mix(A.near + t * 0.00025, A.far + Math.max(0, s) * 0.00006, p), ax = mix(A.eyes[0], A.head[0], p), ay = mix(A.eyes[1], A.head[1], p), X = mix(318, 292, p) + slide + (s < 0 ? t * 0.03 : 12 + s * 0.014), Y = mix(173, 188, p);
  const K = SKIN[A.skin], INK = K.ink; c.globalAlpha = a; c.fillStyle = K.bar; trace(c, q.map(([x, y], i) => [i === 1 || i === 2 ? x + 24 : x, y])); c.fill(); c.lineJoin = 'miter'; trace(c, q); c.strokeStyle = INK; c.lineWidth = 17; c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.stroke();
  c.save(); trace(c, q); c.clip(); c.drawImage(sky(A.skin), -40 + slide, 40, 680, 290); const beat = calm ? 0 : Math.floor(t / 55) % 4; rays(c, X + 40, Y - 10, 40, 150, 3 + beat * 200, K.dark, 0.035); rays(c, X + 40, Y - 10, 34, 180, 60 + beat * 200, K.light, 0.02); if (s < 0) put(c, im, A.close || A, ax, ay, X, Y, k); c.restore();
  if (s >= 0) { c.save(); c.beginPath(); c.moveTo(-80, -80); c.lineTo(1400, -80); c.lineTo(1400, 226); c.lineTo(q[2][0], q[2][1] - 4); c.lineTo(q[3][0], q[3][1] - 4); c.closePath(); c.clip(); put(c, im, A, ax, ay, X, Y, k); c.restore(); } // 뿔·귀·꼬리는 띠 밖으로 튀어나옴
  if (orb && s >= 0) { const p = calm ? 1 : back(s / 200), r = 37 * p * (1 + 0.04 * Math.sin(t / 60)), x = 538 + slide + s * 0.02, y = 118 + Math.sin(t / 150) * 5; c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.drawImage(halo(A.skin), x - r * 2.3, y - r * 2.3, r * 4.6, r * 4.6); c.restore(); c.drawImage(orb, x - r, y - r, r * 2, r * 2); if (s < 240) twinkle(c, x + r * 0.4, y - r * 0.5, 46 * Math.sin((s / 240) * Math.PI), s / 300, A.skin); } // 여우구슬
  if (s < 0 && t > CUTIN.GLINT) { const g = (t - CUTIN.GLINT) / (CUTIN.OPEN - CUTIN.GLINT); c.globalAlpha = a; twinkle(c, X + (A.glint[0] - ax) * k, Y + (A.glint[1] - ay) * k - 8, 104 * Math.sin(g * Math.PI) ** 0.7, g * 0.7, A.skin); }
  if (!calm && s >= 0 && s < 70) { c.globalAlpha = a * 0.8 * (1 - s / 70); c.fillStyle = '#ffffff'; trace(c, q); c.fill(); }
}
function names(c, words, t, calm, a, away, skin) { // 기술 이름: 띠 오른쪽 아래에 한 마디씩 쾅 찍힘
  let x = 452; words.forEach((w, i) => { const im = word(w, skin), wide = im.wide * 0.42, s = t - CUTIN.WORD - i * CUTIN.STEP, x0 = x; x += wide + 14; if (s < 0) return; const p = calm ? 1 : unit(s / 80), z = 0.42 * mix(2, 1, p * p) * (calm || p < 1 ? 1 : 1 + 0.08 * Math.exp(-(s - 80) / 70) * Math.cos((s - 80) / 22)); c.save(); c.globalAlpha = a * Math.min(1, p * 1.6); c.translate(x0 + wide / 2 + s * 0.01 + away + (1 - p * p) * 150, 264 - (x0 - 452) * 0.05); c.rotate(-0.05); c.scale(z, z); c.drawImage(im, -PAD - im.wide / 2, -150); c.restore(); });
}
// 멈춘 싸움판 한 장: 살짝만 어둡게 (펫과 적은 제 색 그대로 보임)
export function freezeShot(shot, src) { const k = shot.getContext('2d'); k.globalAlpha = 1; k.drawImage(src, 0, 0, shot.width, shot.height); k.fillStyle = 'rgba(10,18,48,.16)'; k.fillRect(0, 0, shot.width, shot.height); }
export function warmCutin(c, who, im, words, orb) { if (!im) return; for (const t of [300, 900]) drawCutin(c, who, im, t, { words, orb, ghost: 0.004 }); }
// t: 시작한 뒤 지난 ms · words: 기술 이름을 마디로 나눈 것 · orb: 곁에 띄울 여우구슬 그림 · calm: 움직임 줄이기
export function drawCutin(c, who, im, t, { words = [], calm = false, ghost = 1, orb = null } = {}) {
  if (!im || t < 0 || t >= CUTIN.all) return; const A = CUT_ART[who], { OUT, all } = CUTIN, cut = unit((t - OUT) / (all - OUT)), a = ghost * (calm ? Math.min(1, t / 120) * (1 - cut) : 1 - cut ** 2); c.save();
  const jolt = words.reduce((n, _, i) => { const s = t - CUTIN.WORD - i * CUTIN.STEP - 80; return s < 0 || calm ? n : n + 7 * Math.exp(-s / 50) * Math.cos(s / 9); }, 0); c.translate(jolt * 0.5, jolt);
  if (!cut || calm) { band(c, A, im, t, calm, a, orb); names(c, words, t, calm, a, 0, A.skin); }
  else { // ③ 비스듬히 베여 위아래 두 조각으로 왼쪽으로 날아감
    const q = cut ** 1.3; for (const [far, dx, dy] of [[-900, -430, -120], [1700, -560, 40]]) { c.save(); c.translate(dx * q, dy * q); c.beginPath(); c.moveTo(-700, 473); c.lineTo(1400, -127); c.lineTo(1400, far); c.lineTo(-700, far); c.closePath(); c.clip(); band(c, A, im, t, calm, a, orb); c.restore(); }
    names(c, words, t, calm, a, 700 * q, A.skin); c.globalAlpha = ghost * (1 - cut); c.fillStyle = '#ffffff'; const w = 16 * (1 - cut) ** 2; c.beginPath(); c.moveTo(-60, 290); c.lineTo(300, 187 - w); c.lineTo(720, 67); c.lineTo(300, 187 + w); c.closePath(); c.fill(); }
  c.restore();
}
