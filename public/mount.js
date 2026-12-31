// 🐴 농부의 탈것: 안장 얹은 조랑말 + 그 위의 농부. 겹치는 차례는 늘 말 → (쇠스랑) → 농부. 농부 그림에는 이쪽 다리 둘만 있어서 말 옆구리 앞으로 내려오고, 저쪽 다리는 말에 가려 안 그림.
// 그리는 곳: keeper.js (야영지·원정길·전투) · lobby.js (매어 둔 말) · 주문 배달 (rideOut)
import { load, TAU, clamp } from './stage-kit.js';

const RIDER = '/assets/props/rider.webp', SADDLE = { pony: '/assets/props/pony-saddle.webp', 'pony-night': '/assets/props/pony-night-saddle.webp', 'pony-unicorn': '/assets/props/pony-unicorn-saddle.webp' }, bareOf = (pet) => `/assets/props/pet-${pet}.webp`; // 말마다 안장 얹은 시트 (장면 차례·안장 자리는 모두 같음)
export const rideArt = (mounts) => (mounts?.length ? [RIDER, ...mounts.map((m) => (m.ok === false ? bareOf(m.pet) : SADDLE[m.pet]))] : []); // 안장은 태워 줄 말만
const CW = 249, CH = 232, FX = 124.4, FY = 224.2, Z = 1.5; // 말 한 칸 (펫 시트와 같은 크기·발 자리) · Z: 안장 시트는 1.5배로 또렷하게
const CELL = { 'pony-unicorn': [261, 246, 126.4, 238.2] }; // 🦄 뿔이 들어가게 위·옆을 넓힌 칸: [너비, 높이, 발 x, 발 y]
const POSE = { sit: 0, cheer: 1, gasp: 2 }, RW = 330, RH = 420, RX = 140, RY = 345, MAN = .43; // 농부 한 칸 · 안장에 닿는 자리 · 말에 견준 크기
// 펫 시트의 장면 번호 → [안장 시트의 몇째 칸, 앉는 자리 x, y, 농부가 뒤로 젖는 각도]
const SEAT = { 0: [0, 107.5, 107.2, 0.4], 12: [1, 107.0, 107.0, 0.7], 1: [2, 108.0, 106.8, 0.1], 13: [3, 108.5, 106.7, 0.1], 2: [4, 107.5, 107.1, 0.7], 14: [5, 107.0, 107.8, 1.1], 3: [6, 107.0, 106.9, -0.2], 15: [7, 107.0, 107.8, 0.4], 4: [8, 102.3, 75.1, -3.0], 16: [9, 102.9, 84.5, -5.9], 5: [10, 100.4, 87.2, -4.1], 6: [11, 98.0, 98.1, 0.5], 17: [12, 96.5, 102.1, 3.7], 7: [13, 97.4, 107.5, 5.4], 8: [14, 109.6, 102.0, -1.5], 31: [15, 109.6, 102.0, -1.5], 18: [16, 102.5, 109.9, 1.3], 9: [17, 93.2, 112.6, 12.8], 19: [18, 89.5, 115.7, 22.7], 20: [19, 89.0, 115.1, 22.1], 21: [20, 90.0, 115.4, 22.4], 22: [21, 100.8, 111.5, 12.7], 23: [22, 98.0, 106.7, 0.0] };
const WALK = [0, 12, 1, 13, 2, 14, 3, 15], RUN = [4, 16, 5, 6, 17, 7], REAR = [[18, 110], [9, 80], [19, 60], [20, 130], [19, 60], [21, 130], [19, 60], [20, 130], [22, 90], [23, 130]];
export const REAR_MS = REAR.reduce((a, [, ms]) => a + ms, 0); // 히힝! 앞발 들기 한 번
export const mountFrame = (how, t) => {
  if (how === 'walk') return WALK[Math.floor(t / 105) % WALK.length]; if (how === 'run') return RUN[Math.floor(t / 72) % RUN.length];
  if (how === 'rear') for (const [f, ms] of REAR) { if (t < ms) return f; t -= ms; }
  return t % 4300 > 4170 ? 31 : 8; // 서 있다가 가끔 눈을 깜빡임
};
export const seatAt = (frame) => SEAT[frame] || SEAT[8];
export const riderTop = (k) => (FY - 102 + 232 * MAN) * k; // 발바닥에서 모자 끝까지

// (x, y): 발바닥 자리 · k: 말 한 칸의 배율 · pose: 농부 자세 (없으면 말만) · up: 안장에서 뜬 만큼 · lean: 기울기 · bare: 안장 없이 · behind: 농부 등 뒤에 그릴 것 (농부 발바닥이 0,0)
export function drawMount(c, art, { pet = 'pony', x, y, k = 1, face = 1, frame = 8, pose = '', up = 0, lean = 0, bare = false, behind }) {
  const [i, sx, sy, ang] = seatAt(frame), img = art[bare ? bareOf(pet) : SADDLE[pet]]; if (!img) return; const [cw, ch, fx, fy] = CELL[pet] || [CW, CH, FX, FY];
  c.save(); c.translate(x, y); c.scale(face < 0 ? -k : k, k);
  if (bare) c.drawImage(img, (frame % 4) * cw, Math.floor(frame / 4) * ch, cw, ch, -fx, -fy, cw, ch); else { const w = Math.round(cw * Z), h = ch * Z; c.drawImage(img, (i % 6) * w, Math.floor(i / 6) * h, w, h, -fx, -fy, cw, ch); }
  if (pose && art[RIDER]) { c.translate(sx - FX, sy - FY - up); c.rotate(-ang * Math.PI / 180 + lean); c.scale(MAN, MAN); if (behind) { c.save(); c.translate(2, 37); behind(); c.restore(); } c.drawImage(art[RIDER], POSE[pose] * RW, 0, RW, RH, -RX, -RY, RW, RH); }
  c.restore();
}

// 📦 말 배달: 농장 화면 위로 달려 들어와 히힝 하고 다시 달려 나감. 달려 나가기 시작하면 끝난 것으로 알려 줌 (그때 감사 인사가 뜸)
export async function rideOut(word, floor = innerHeight * .9, neigh, pet = 'pony') { // floor: 말이 딛는 높이 (화면 px)
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const art = {}; await Promise.all([SADDLE[pet], RIDER].map(async (s) => { art[s] = await load(s); })); if (!art[SADDLE[pet]]) return;
  const cv = document.createElement('canvas'), W = innerWidth, H = innerHeight, r = Math.min(2, devicePixelRatio || 1); cv.width = W * r; cv.height = H * r; cv.style.cssText = `position:fixed;inset:0;width:${W}px;height:${H}px;pointer-events:none;z-index:9000`; document.body.appendChild(cv); const c = cv.getContext('2d');
  const k = clamp(H / 720, .75, 1.6) * 1.15, y = clamp(floor, H * .5, H * .92), mid = W * .4, IN = 620, OUT = 700, dust = [], t0 = performance.now(); let foot = 0, last = t0;
  return new Promise((ok) => { const tick = (now) => {
    const t = now - t0, dt = Math.min(50, now - last) / 1000; last = now; if (t > IN + REAR_MS + OUT) { cv.remove(); return ok(); }
    const a = clamp(t / IN, 0, 1), b = clamp((t - IN - REAR_MS) / OUT, 0, 1), stop = t >= IN && t < IN + REAR_MS; if (stop && neigh) { neigh(); neigh = null; } const x = b ? mid + (W - mid + 260 * k) * b * b : -200 * k + (mid + 200 * k) * (1 - (1 - a) ** 2); if (b) ok();
    if (!stop && now - foot > 110) { foot = now; for (let i = 0; i < 4; i++) dust.push({ x: x - 60 * k + Math.random() * 60 * k, y: y - 4, vx: -60 - Math.random() * 120, vy: -20 - Math.random() * 60, s: (9 + Math.random() * 12) * k, t: 0 }); }
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); for (const d of dust) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; const q = 1 - d.t / .5; if (q <= 0) continue; c.globalAlpha = q * .6; c.fillStyle = '#e8d3a8'; c.beginPath(); c.arc(d.x, d.y, d.s * (1.3 - q * .5), 0, TAU); c.fill(); }
    c.globalAlpha = .34; c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(x, y - 2, 84 * k, 13 * k, 0, 0, TAU); c.fill(); c.globalAlpha = 1; drawMount(c, art, { pet, x, y, k, frame: stop ? mountFrame('rear', t - IN) : mountFrame('run', t), pose: stop ? 'cheer' : 'sit', lean: stop ? 0 : .07 });
    if (stop) { const z = Math.min(1, (t - IN) / 160), Y = y - 262 * k; c.save(); c.translate(x, Y); c.scale(z, z); c.font = `${Math.round(40 * k)}px 'Jua', 'Apple SD Gothic Neo', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = '#2a1a0c'; c.lineWidth = 9 * k; c.strokeText(word, 0, 0); c.fillStyle = '#ffd65a'; c.fillText(word, 0, 0); c.restore(); }
    requestAnimationFrame(tick);
  }; requestAnimationFrame(tick); });
}
