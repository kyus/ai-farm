// 🎣 낚시 창: 낚시터를 누르면 열림. 노리기 → 속이기 → 힘겨루기(fish-fight.js) → 건져 올리기. 미끼·도감·가장 큰 길이는 서버(game.js fishLand·fishLose)가 적음
// 그림자 크기가 곧 물고기 크기라 눈으로 고르고, 몸짓을 읽으면 늘 잡힘 (test/fishing.test.mjs)
import { t as word, tr } from './i18n.js'; // t 는 이 파일에서 시각·비율로 씀
import { CAST, Fight, KINDS, LORDS, LORD_LEN, LordFight, SHOW, castFar, fightFrom, kindOf, pickKind, shadowLen } from './fish-fight.js';
import { openPrint, pressPrint } from './fish-print.js';
import { DAILY, DONE, EMPTY, HELLO, HUSH, MEET, NO_BAIT, WHY_BACK, createSage, faceRow, nextDaily } from './taegong.js';
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const TAUGHT = 'farm-fish-taught', FOLD = 'farm-fish-fold', GOT = 'farm-bait-got', MET = 'farm-fish-sage', DAY = 'farm-fish-day', SAID = 'farm-fish-said', THROW = 'farm-fish-throw';
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* 기억 못 해도 낚시는 됨 */ } return null; };
// act 서버에 보내기 · look() { season, hour, snow, lake } 지금 농장의 계절·시각·함박눈·호숫가인지 · openDex 물고기 도감
export function createFishBoard({ act, getState, sfx, look, openDex, onHang = () => {}, onPlace = () => {}, hungry = () => false, onOpen = () => {}, onClose = () => {} }) {
const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fish-board', hidden: true }));
el.innerHTML = `<canvas class="fb-lake"></canvas><div class="fb-bait fb-sign"></div><div class="fb-top"><button class="fb-log fb-sign">${word('낚시 기록')}</button><button class="fb-drill fb-sign">${word('연습하기')}</button><button class="fb-home fb-sign">${word('농장으로')}</button></div><div class="fb-lord" hidden></div><div class="fb-row" hidden></div><div class="fb-note" hidden></div><div class="fb-bag fb-sign" hidden></div><div class="fb-sage" hidden></div><div class="fb-hint"></div><div class="fb-coach" hidden></div><div class="fb-veil" hidden></div><div class="fb-host" hidden></div>`;
const $ = (id) => el.querySelector('.fb-' + id), sage = createSage(el.querySelector('.fb-host'), el.querySelector('.fb-sage')), cv = $('lake'), g = cv.getContext('2d'), box = () => getState()?.fishing || {};
const pics = {}, pic = (src) => pics[src] ||= Object.assign(new Image(), { src: `/assets/${src}` }), art = (k) => pic(`props/${k.pic}.webp`), ready = (i) => i.complete && i.naturalWidth > 0;
let on = false, raf = 0, sky = { season: 'summer', hour: 12 }, time = 'day';
const SCARE = 1.15, SEE = 3.4, K = 11;
const snd = {
  cast(k) { sfx.play(0, (t) => { sfx.sweep(t, { dur: 0.16 + 0.08 * k, gain: 0.09 + 0.13 * k, from: 320, to: 2400 + 1400 * k }); sfx.tone(t, { from: 150, to: 62, dur: 0.16, gain: 0.05 + 0.13 * k }); if (k > 0.3) sfx.sweep(t + 0.12, { dur: 0.3 + 0.45 * k, gain: 0.05 * k, from: 2800, to: 700 }); }); }, // k: 얼마나 힘껏 던졌는지
  plunk(k) { sfx.play(0, (t) => { sfx.tone(t, { from: 330, to: 82, dur: 0.16, gain: 0.34 }); sfx.hiss(t, { dur: 0.2, gain: 0.15, type: 'lowpass', freq: 1100 }); sfx.hiss(t + 0.02, { dur: 0.34 * k, gain: 0.1, type: 'bandpass', freq: 2300, q: 0.6 }); }); }, // 찌가 물에 첨벙 꽂힘
  pop() { sfx.play(0, (t) => { sfx.tone(t, { from: 240, to: 690, dur: 0.1, gain: 0.17 }); sfx.hiss(t + 0.02, { dur: 0.12, gain: 0.04, type: 'highpass', freq: 2800 }); }); }, // 잠겼던 찌가 퐁 떠오름
  plop(k = 1) { sfx.play(0, (t) => { sfx.tone(t, { from: 520 * k, to: 190 * k, dur: 0.12, gain: 0.2 }); sfx.tone(t + 0.07, { from: 300 * k, to: 760 * k, dur: 0.08, gain: 0.1 }); sfx.hiss(t, { dur: 0.16, gain: 0.08, freq: 1500 }); }); },
  nib() { sfx.play(0, (t) => sfx.tone(t, { from: 840, to: 620, dur: 0.05, gain: 0.12 })); },
  gulp() { sfx.play(0, (t) => { sfx.tone(t, { from: 420, to: 90, dur: 0.26, gain: 0.36 }); sfx.hiss(t, { dur: 0.22, gain: 0.16, type: 'lowpass', freq: 900 }); }); },
  click(k) { sfx.play(0, (t) => { sfx.tone(t, { type: 'triangle', from: 1500 * k, to: 1000 * k, dur: 0.02, gain: 0.05 }); sfx.hiss(t, { dur: 0.012, gain: 0.05, type: 'highpass', freq: 3200 }); }); },
  creak(k) { sfx.play(0, (t) => sfx.tone(t, { type: 'sawtooth', from: 130 + 190 * k, to: 160 + 260 * k, dur: 0.09, gain: 0.035 + 0.035 * k, filter: { type: 'bandpass', freq: 900, q: 3 } })); },
  splash(k = 1) { sfx.play(0, (t) => { sfx.hiss(t, { dur: 0.5 * k, gain: 0.26, type: 'bandpass', freq: 1200, q: 0.5 }); sfx.hiss(t + 0.06, { dur: 0.7 * k, gain: 0.1, type: 'highpass', freq: 2600 }); sfx.tone(t, { from: 170, to: 60, dur: 0.18, gain: 0.22 }); }); },
  deep() { sfx.play(0, (t) => { sfx.tone(t, { from: 64, to: 36, dur: 1.5, gain: 0.34 }); sfx.hiss(t, { dur: 1.5, gain: 0.16, type: 'lowpass', freq: 260 }); }); }, // 👑 물 밑에서 커다란 것이 올라옴
  mud() { sfx.play(0, (t) => { sfx.tone(t, { from: 95, to: 48, dur: 0.5, gain: 0.34 }); sfx.hiss(t, { dur: 0.5, gain: 0.14, type: 'lowpass', freq: 420 }); }); },
};

// ---- 화면 좌표: X 옆(m) · D 내게서 먼 정도(m) → 물 위 한 점 ----
let W = 0, H = 0, R = 1, hy = 0, U = 0, bg = null, mirror = null;
const depth = (D) => K / (K + D), pos = (X, D) => { const s = depth(D); return { x: W / 2 + X * s * U, y: hy + (H * 1.04 - hy) * s, s: s * U }; };
const wide = (D) => 5 * (1 + D / 16), edge = (D) => W / 2 / (depth(D) * U) + 1.4; // 그 거리에서 물고기가 노는 너비 · 화면 바깥
const spot = (x, y) => { const s = clamp((y - hy) / (H * 1.04 - hy), 0.02, 1), D = K / s - K; return { X: (x - W / 2) / (s * U), D }; };
function fit() {
  R = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * R; cv.height = H * R; hy = Math.round(H * 0.34); U = Math.max(W / 11.5, 62); bg = mirror = null;
}
const TINT = { night: ['rgba(70,80,150,.15)', 'rgba(255,190,150,.28)'], morning: ['rgba(255,214,190,.1)', 'rgba(255,190,150,.34)'], evening: ['rgba(255,150,90,.16)', 'rgba(255,150,80,.42)'] };
const WATER = { night: ['#5a6f8e', '#3f8590', '#2a6c7a', '#194e60'], day: ['#a4d2e4', '#62b2c2', '#3b91a4', '#237187'], morning: ['#d9c9cf', '#7bb3bf', '#3f8fa1', '#256f84'], evening: ['#d9a58c', '#7d9a9d', '#3f7f8e', '#22596d'] };
function paintShore() {
  const winter = sky.season === 'winter', night = time === 'night', src = pic(`sky/${sky.season}${night ? '' : '-day'}.webp`), reeds = pic('props/reeds.webp'); if (!ready(src) || !ready(reeds)) return;
  const LOW = night ? 1372 : 852, k = Math.max(W / 2523, hy / LOW), sh = Math.min(LOW, hy / k), sw = W / k, sx = (2523 - sw) * 0.6; // 낮 그림은 밤 그림의 y 520 아래만 잘라 만듦
  bg = document.createElement('canvas'); bg.width = W * R; bg.height = (hy + 14) * R; const c = bg.getContext('2d'); c.scale(R, R);
  c.drawImage(src, sx, LOW - sh, sw, sh, 0, 0, W, hy);
  if (TINT[time]) { const glow = c.createLinearGradient(0, 0, 0, hy); TINT[time].forEach((col, n) => glow.addColorStop(n, col)); c.globalCompositeOperation = night ? 'screen' : 'source-over'; c.fillStyle = glow; c.fillRect(0, 0, W, hy); c.globalCompositeOperation = 'source-over'; }
  // 물가 둑: 풀밭(겨울엔 눈밭)이 물과 만나는 가장자리
  const edge = (x, up) => hy - up + Math.sin(x * 0.021) * 3 + Math.sin(x * 0.083) * 1.6;
  c.beginPath(); c.moveTo(0, hy + 14); for (let x = 0; x <= W + 14; x += 14) c.lineTo(x, edge(x, 3)); c.lineTo(W, hy + 14); c.closePath(); c.fillStyle = winter ? (night ? '#6c7a9c' : '#a9bccd') : night ? '#3c3a2c' : '#6b5a3c'; c.fill();
  c.beginPath(); for (let x = 0; x <= W + 14; x += 14) c.lineTo(x, edge(x, 5)); c.strokeStyle = winter ? (night ? '#b9c6df' : '#f6fafc') : night ? '#4f6b3a' : '#7da04a'; c.lineWidth = winter ? 8 : 5; c.stroke();
  if (!winter) for (let x = 30, n = 0; x < W; x += 60 + (n * 97) % 260, n++) { const h = 22 + (n * 17) % 26; c.drawImage(reeds, x, hy - h + 7, h, h); }
  mirror = document.createElement('canvas'); mirror.width = W * R; mirror.height = hy * R; const m = mirror.getContext('2d'); m.scale(R, -R); m.translate(0, -hy); m.drawImage(bg, 0, 0, W * R, hy * R, 0, 0, W, hy);
}
// ❄️ 겨울: 얼음을 넓게 깨 놓은 물 (건너편과 발치에 얼음판, 떠다니는 얼음 조각). 윗면은 겨울 풍경 그림의 눈밭 붓질로 칠함
let snow = null;
function snowPaint() { const src = pic(`sky/winter${time === 'night' ? '' : '-day'}.webp`); if (!ready(src)) return '#eef6fa'; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1040; c.height = 320; const top = time === 'night' ? 1180 : 660; x.drawImage(src, 130, top, 520, 110, 0, 0, 520, 160); x.save(); x.translate(1040, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, 520, 160, 0, 0, 520, 160); x.restore(); x.save(); x.translate(0, 320); x.scale(1, -1); x.drawImage(c, 0, 0, 1040, 160, 0, 0, 1040, 160); x.restore(); return g.createPattern(c, 'repeat'); }
function drawIce() {
  const night = time === 'night', line = night ? '#26324f' : '#3f5a72', far = (x) => hy + 15 + H * 0.022 + Math.sin(x * 0.012 + 1) * H * 0.009 + Math.sin(x * 0.05) * 3; snow ||= snowPaint();
  const way = (pts, dy) => { g.beginPath(); pts.forEach(([x, y], n) => (n ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy))); g.closePath(); };
  const slab = (pts, thick) => {
    const top = Math.min(...pts.map((p) => p[1])), low = Math.max(...pts.map((p) => p[1])), mid = pts.reduce((a, p) => a + p[0], 0) / pts.length; g.lineJoin = 'round';
    way(pts, thick * 2.1); g.fillStyle = night ? 'rgba(120,150,200,.16)' : 'rgba(190,235,245,.28)'; g.fill(); // 물속으로 비치는 얼음 밑동
    way(pts, thick); const side = g.createLinearGradient(0, top, 0, low + thick); side.addColorStop(0, night ? '#56699a' : '#8fbccf'); side.addColorStop(1, night ? '#33436b' : '#5c93ab'); g.fillStyle = side; g.fill(); g.strokeStyle = line; g.lineWidth = 2; g.stroke();
    way(pts, 0); g.fillStyle = snow; g.fill(); g.save(); g.clip(); g.strokeStyle = night ? 'rgba(200,215,250,.5)' : 'rgba(255,255,255,.95)'; g.lineWidth = thick * 1.3; way(pts, 1); g.stroke(); // 가장자리에 소복한 눈
    g.strokeStyle = night ? 'rgba(50,66,110,.5)' : 'rgba(110,150,178,.55)'; g.lineWidth = 1.4; for (const k of [-0.3, 0.12, 0.42]) { const w = low - top, x = mid + k * w * 2.2, y = top + w * (0.45 + k * 0.5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w * 0.24, y - w * 0.05, x + w * 0.5, y + w * 0.03); g.stroke(); } g.restore();
    way(pts, 0); g.strokeStyle = line; g.lineWidth = 1.6; g.stroke();
  };
  const back = [[-9, hy + 4]]; for (let x = -9; x <= W + 30; x += 30) back.push([x, far(x)]); back.push([W + 30, hy + 4]); slab(back, 5);
  for (const [X, D, r, s] of [[-7.4, 12, 1.1, 1], [6.9, 15, 1.3, 2.4], [-6.6, 20, 1.5, 4], [7.6, 8.5, 0.9, 5.5]]) { const p = pos(X + Math.sin(now * 0.09 + s) * 0.5, D), w = r * p.s, bob = Math.sin(now + s) * 1.2; slab([0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const a = n / 9 * 6.283 + s, k = 0.84 + 0.2 * Math.sin(n * 2.3 + s); return [p.x + Math.cos(a) * w * k, p.y + Math.sin(a) * w * 0.42 * k + bob]; }), Math.max(3, p.s * 0.09)); }
  const h = H * 0.2; slab([[-20, H - h], [W * 0.03, H - h * 1.02], [W * 0.055, H - h * 0.9], [W * 0.09, H - h * 0.66], [W * 0.13, H - h * 0.6], [W * 0.165, H - h * 0.46], [W * 0.19, H - h * 0.2], [W * 0.235, H - h * 0.1], [W * 0.25, H + 20], [-20, H + 20]], 10); slab([[W + 20, H - h * 0.56], [W * 0.965, H - h * 0.5], [W * 0.93, H - h * 0.36], [W * 0.905, H - h * 0.16], [W * 0.86, H - h * 0.06], [W * 0.85, H + 20], [W + 20, H + 20]], 10);
}
addEventListener('resize', () => { if (on) fit(); });

// ---- 물고기 ----
let fish = [], ripples = [], drops = [], floats = [], bubbles = [];
const roam = (f) => (f.deep ? rnd(8, 24) : f.L > 2 ? rnd(7, 25) : rnd(3.5, 17)); // 큰 놈일수록 먼 물까지
const makeFish = (kind, far) => { const f = spawn(kind, far); f.D = f.k.lord ? 12.5 : roam(f); f.X = far ? f.side * (edge(f.D) + (f.k.lord ? 1.5 : 0)) : rnd(-0.9, 0.9) * wide(f.D); return f; };
const spawn = (kind, far) => { const k = kindOf(kind), q = Math.random(), cm = +mix(k.cm[0], k.cm[1], q).toFixed(1), side = Math.random() < 0.5 ? -1 : 1; art(k); return { kind, k, q, cm, side, L: k.lord ? LORD_LEN : shadowLen(cm), X: 0, D: 0, a: far ? (side < 0 ? 0 : Math.PI) : rnd(0, 6.28), v: k.swim, ph: rnd(0, 9), mood: 'swim', goal: null, beat: 1, deep: k.plan[0] === 'dive', dim: k.plan[0] === 'dive' ? 0.78 : 1, big: 1 }; };
// 물에는 늘 여덟 마리, 가까운 물부터 먼 물까지. 밤·아침·저녁·함박눈에만 나오는 것도 섞임
const stock = () => { if (lordIn()) { if (!call && !fish.some((f) => f.k.lord && f.mood !== 'flee')) callLord(); return; } while (fish.filter((f) => f.mood !== 'flee').length < 8) fish.push(makeFish(pickKind(Math.random(), sky.when), game.cast > 0)); };
// 👑 물의 주인: 나타나면 다른 물고기는 모두 달아나고, 잡힐 때까지 주인만 먼 물을 오감. 놓쳐도 잠시 뒤 다시 옴
const lordBox = () => box().lord || {}, lordIn = () => !!lordBox().ready && !drill, scares = (f, X, D) => { const x = X - f.X, y = D - f.D; if (!f.k.lord) return Math.hypot(x, y) < SCARE; const c = Math.cos(f.a), s = Math.sin(f.a); return Math.abs(x * c + y * s) < f.L * 0.5 + 0.35 && Math.abs(y * c - x * s) < 2.3; }, seeAt = (f) => SEE + (f.k.lord ? 3.3 : 0);
const WATERS = { spring: '봄 물의 주인', summer: '여름 물의 주인', autumn: '가을 물의 주인', winter: '겨울 물의 주인' };
let call = null, met = false, far = 6;
function callLord() {
  const first = !met; met = true; for (const f of fish) if (f.mood === 'swim') flee(f); call = { t: 0, wait: first ? 2.4 : 1.8, X: Math.random() < 0.5 ? -3 : 3 }; snd.deep(); shake = first ? 12 : 6; tip('');
  if (first) shout('물 밑에서 커다란 그림자가 올라와요', W / 2, H * 0.52, 40, '#fff3c4', 2.6); else shout('주인은 아직 물속에 있어요', W / 2, H * 0.52, 34, '#fff3c4', 2); if (first) { const L = lordBox(), any = Object.keys(L.met || {}).length + Object.keys(L.got || {}).length; sage.say('hush', HUSH[any ? 1 + Math.floor(Math.random() * 2) : 0]); } if (!lordBox().met?.[lordBox().kind]) act({ type: 'lordMet' }).catch(() => {});
}
function lordStep(dt) {
  if (call) { call.t += dt; if (Math.random() < dt * 9) ring(call.X + rnd(-2, 2), 12 + rnd(-2, 2), rnd(1.5, 3.5)); if (call.t > call.wait) { call = null; fish.push(makeFish(lordBox().kind, true)); aimTip(); } return; }
  if (drill || lordIn() || game.phase !== 'aim' || (lordBox().n || 0) < lordBox().need * 0.4) return; // 가까워지면 먼 물에 커다란 물결
  if ((far -= dt) < 0) { far = rnd(9, 15); const X = rnd(-5, 5); for (let n = 0; n < 3; n++) ring(X, 20, 3 + n, n * 0.25); snd.mud(); }
}
const turn = (f, to, rate, dt) => { const d = Math.atan2(Math.sin(to - f.a), Math.cos(to - f.a)); f.a += clamp(d, -rate * dt, rate * dt); return Math.abs(d); };
function swim(f, dt) {
  f.fade = (f.fade ?? 1) + ((war && f !== prey ? 0.28 : 1) - (f.fade ?? 1)) * dt * 3;
  f.ph += dt * (3 + 5 * f.v) * f.beat;
  if (f.mood === 'swim') {
    if (f.drill && (!f.goal || Math.hypot(f.goal.X - f.X, f.goal.D - f.D) < 0.8)) f.goal = { X: f.X > 0 ? -3.6 : 3.6, D: 7.4 + Math.random() };
    if (f.k.lord) { if (!f.goal || Math.hypot(f.goal.X - f.X, f.goal.D - f.D) < 1.8) f.goal = { X: f.X > 0 ? -5.5 : 5.5, D: rnd(10, 16) }; } else if (!f.goal || Math.hypot(f.goal.X - f.X, f.goal.D - f.D) < 0.8) { const D = war ? rnd(14, 24) : roam(f); f.goal = { X: rnd(-0.9, 0.9) * wide(D), D }; }
    turn(f, Math.atan2(f.goal.D - f.D, f.goal.X - f.X), war ? 2.4 : 1.1, dt); f.v += (f.k.swim * (war ? 2 : Math.abs(f.X) > (f.k.lord ? 6 : wide(f.D)) ? 3.2 : drill && game.phase === 'fly' ? 0.15 : 1) - f.v) * dt * 1.5;
  }
  if (f.mood === 'flee') { f.v = Math.max(1.2, f.v - dt * 2); if (Math.abs(f.X) > edge(f.D) + 1 || (f.left -= dt) < 0) f.gone = true; }
  if (f.mood === 'come') {
    const d = Math.hypot(bob.X - f.X, bob.D - f.D), lip = f.L * 0.5 + 0.12; turn(f, Math.atan2(bob.D - f.D, bob.X - f.X), 2.4, dt); f.v += ((d > lip + 0.5 ? f.k.swim * 1.25 + 0.25 : 0.32) - f.v) * dt * 4;
    if (d <= lip) { f.mood = 'nibble'; f.v = 0; const [a, b] = f.k.nibbles; f.left = drill ? 2 : a + Math.floor(Math.random() * (b - a + 1)); f.next = rnd(0.45, 1.0); }
  }
  if (f.mood === 'nibble') {
    turn(f, Math.atan2(bob.D - f.D, bob.X - f.X), 3, dt); f.v = 0;
    if ((f.next -= dt) <= 0) {
      if (f.left-- > 0) { bob.dip = 1; snd.nib(); ring(bob.X, bob.D, 0.35); f.next = rnd(0.5, 1.15); if (drill && !drill.done.nib) { drill.done.nib = 1; stop({ say: '톡톡 건드려 보는 중이에요', act: '아직 누르지 마요', need: 'wait', bob: 'nib', at: overBob, min: 2.4 }); } else if (!know.nib && !drill) tip('톡톡… 아직이에요'); }
      else { f.mood = 'bite'; f.next = f.k.bite; bob.sunk = 1; snd.gulp(); ring(bob.X, bob.D, 1.1); ring(bob.X, bob.D, 0.7, 0.12); if (drill) stop({ say: '쑥! 찌가 물속으로 들어갔어요', act: '지금 눌러요!', need: 'tap', bob: 'bite', at: overBob }); else if (know.nib < 2) tip('쑥! 지금 눌러요!'); }
    }
  } else if (f.mood === 'bite' && (f.next -= dt) <= 0) { bob.sunk = 0; flee(f); lose('미끼만 먹고 갔어요', 'late'); return; }
  if (f.mood !== 'hooked') { f.X += Math.cos(f.a) * f.v * dt; f.D = clamp(f.D + Math.sin(f.a) * f.v * dt, 2.6, 27); }
}
const flee = (f) => { f.mood = 'flee'; f.v = 5.5; f.left = 4; f.a = f.X < 0 ? Math.PI - rnd(-0.4, 0.4) : rnd(-0.4, 0.4); f.beat = 2; };
const ring = (X, D, r, wait = 0) => ripples.push({ X, D, r, t: -wait });
const tip = (s) => { if ($('hint').textContent !== word(s)) $('hint').textContent = s && word(s); };
const shout = (text, x, y, size = 40, color = '#fff3c4', life = 1.5) => floats.push({ text: word(text), x, y, size, color, t: 0, life });
function spray(x, y, n, k = 1) { for (let i = 0; i < n; i++) drops.push({ x: k > 1.3 ? x + rnd(-90, 90) * k : x, y: k > 1.3 ? y + rnd(-34, 34) : y, vx: rnd(-170, 170) * k, vy: rnd(-420, -120) * k, r: rnd(1.5, 4.5) * k, t: 0, floor: y + rnd(-4, 10) }); }

// ---- 알려 주기: 마우스 그림 + 짧은 말. 연습에선 중요한 순간에 시간을 멈추고(hush) 맞게 할 때까지 기다림 ----
const MICE = { hold: '꾹 누르고 있기', free: '손 떼기', tap: '한 번 누르기', wait: '기다리기' };
const mouseArt = (need) => `<svg class="fb-mouse ${need}" viewBox="0 0 44 60"><g style="transform-origin:14px 15px" class="wave"><circle cx="14" cy="15" r="20" fill="none" stroke="#ef6a2c" stroke-width="3"/></g><rect x="5" y="4" width="34" height="52" rx="17" fill="#fff6e2" stroke="#4a2c14" stroke-width="3"/><path class="btn" d="M22 5.5C12 5.5 6.5 12 6.5 21V26H22Z" stroke="#4a2c14" stroke-width="2.4"/><path d="M6 26H38M22 5V26" stroke="#4a2c14" stroke-width="2.4"/><g class="up"><path d="M14 -3V-17M7.5 -10.5L14 -17.5L20.5 -10.5" fill="none" stroke="#2f7fb8" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g><g class="bar"><circle cx="35" cy="48" r="11" fill="#6b7480" stroke="#4a2c14" stroke-width="2.4"/><path d="M31.8 43.5V52.5M38.2 43.5V52.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></svg>`;
const SIGN = { run: ['꼬리로 물을 차면 달아나요', 'free', '달아나기'], jump: ['거품이 올라오면 튀어 올라요', 'free', '튀어 오르기'], dive: ['흙탕물이 번지면 파고들어요', 'hold', '파고들기'] };
const tells = (names) => `<div class="fb-tells">${Object.entries(SIGN).map(([k, [, need, name]]) => `<div class="fb-tell" data-k="${k}"><img src="/assets/props/fish-sign-${k}.webp" alt="">${names ? `<span>${word(name)}</span>` : ''}<span class="fb-pill ${need}">${word(need === 'hold' ? '꾹 당기기' : '손 떼기')}</span></div>`).join('')}</div>`;
let coachKey = '', hush = null, drill = null;
function coach(c, x, y) { // c: { say, need } 또는 없음
  const co = $('coach'); if (!c) { if (coachKey) { co.hidden = true; coachKey = ''; } return; }
  const key = c.say + c.need; if (key !== coachKey) { coachKey = key; co.innerHTML = `${mouseArt(c.need)}<div class="fb-say">${word(c.say)}<br><span class="fb-pill ${c.need}">${word(c.act || MICE[c.need])}</span></div>`; co.hidden = false; }
  const w = co.offsetWidth / 2 + 12, h = co.offsetHeight; co.classList.toggle('side', !!c.side); co.style.left = `${clamp(x, w, W - w)}px`; co.style.top = `${clamp(y, h + 74, H - 14)}px`;
}
const stop = (o) => { hush = { t: 0, min: 1, ...o }; };
const nope = () => { const co = $('coach'); co.classList.remove('no'); void co.offsetWidth; co.classList.add('no'); };
function showNote() { const show = game.phase === 'fight' && !drill && !war?.k.lord, no = $('note'); if (no.hidden === show) no.hidden = !show; if (show) { const k = war?.act && know[war.act.kind] < 4 ? war.act.kind : ''; for (const r of no.querySelectorAll('.fb-tell')) r.classList.toggle('on', r.dataset.k === k); } }
function fold(v) { $('note').classList.toggle('fold', v); $('note').innerHTML = `<b>${word('몸짓 쪽지')}</b>${tells()}`; keep(FOLD, v ? '1' : ''); }
function startDrill() { // 🎓 연습: 붕어 한 마리로 던지기 → 참기 → 채기 → 감기 → 몸짓 셋. 미끼를 안 쓰고, 틀려도 놓치지 않음
  drill = { done: {} }; war = prey = null; hush = null; air = null; fish = [drillFish()]; $('veil').hidden = true; $('drill').textContent = word('건너뛰기'); tip(''); go('aim'); sage.stand('teach');
}
const drillFish = () => Object.assign(makeFish('crucian'), { q: 0.5, cm: 25, L: shadowLen(25), X: -3.6, D: 7.4, a: 0, drill: true });
function endDrill(won) {
  drill = hush = war = prey = air = null; hold = false; fish = []; coach(null); sage.off(); $('drill').textContent = word('연습하기'); keep(TAUGHT, '1');
  for (const k of ['run', 'jump', 'dive']) know[k] = won ? 1 : 0; know.nib = won ? 2 : 0; know.fight = 1; stock();
  if (!won) return begin();
  go('card'); card(`<h2>${word('이제 혼자서도 할 수 있어요')}</h2>${faceRow('joy', DONE[know.drills ? 1 : 0])}${tells(true)}`, [[word('낚시하러 가기'), begin]], 'fb-done'); know.drills = 1; sfx.bless();
}
// 👑 주인 이름패(남은 고비 셋) · 미리 보여 주는 몸짓 차례. 움직이기 시작하면 쪽지가 뒤집혀 외워야 함
let rowKey = '', rowLeft = 0, plateKey = '', leap = 0;
function lordShow(dt) {
  const L = fish.find((f) => f.k.lord && f.mood !== 'flee') || (prey?.k.lord ? prey : null), w = war?.k.lord ? war : null, on = L && ['aim', 'fly', 'wait', 'fight', 'back'].includes(game.phase), pk = on ? L.kind + (w?.stage ?? 0) : '', P = $('lord'), R = $('row');
  if (pk !== plateKey) { plateKey = pk; P.hidden = !pk; if (pk) P.innerHTML = `<small>${word(WATERS[L.k.season])}</small><b>${tr(L.k.name)}</b><span>${[0, 1, 2].map((n) => `<i class="${n < (w?.stage ?? 0) ? 'gone' : ''}"></i>`).join('')}</span>`; el.classList.toggle('lord', !!pk); }
  if (w?.row) rowLeft = 1.1; else rowLeft -= dt; const key = w && w.n && rowLeft > 0 ? `${w.n}` : ''; if (key !== rowKey) { rowKey = key; R.hidden = !key; if (key) R.innerHTML = w.row.map((k, n) => `<div class="fb-move" style="--n:${n * SHOW}s"><div class="front"><img src="/assets/props/fish-sign-${k}.webp" alt=""><span class="fb-pill ${SIGN[k][1]}">${word(SIGN[k][1] === 'hold' ? '꾹 당기기' : '손 떼기')}</span></div><div class="back">${n + 1}</div></div>`).join(''); }
  if (key) { const hid = !!w.act || w.marks.length > 0 || !w.row; [...R.children].forEach((c, n) => { const m = w.marks[n]; c.classList.toggle('over', hid && m === undefined); c.classList.toggle('now', hid && !!w.row && n === w.at); c.classList.toggle('ok', m === true); c.classList.toggle('no', m === false); }); }
}
const overPrey = () => { const p = pos(prey.X, prey.D); return { x: p.x, y: p.y - p.s * 0.9 - 34 - (air ? 150 : 0) }; }, overBob = () => { const p = pos(bob.X, bob.D); return { x: p.x, y: p.y - 54 }; };
// 연습 중에 지금 멈출 때인지. 한 번 알려 준 것도 거꾸로 하면 다시 멈춤
function drillWatch(dt) {
  const d = drill.done, a = war?.act;
  if (game.phase !== 'fight' || hush) return;
  if (!d.reel) { if (war.time > 0.15) { d.reel = 1; stop({ say: '걸렸어요! 누르고 있으면 감겨요', need: 'hold', at: overPrey, hole: prey, min: 1.2 }); } return; }
  if (!d.line && hold && war.tension > 0.4) { d.line = 1; return stop({ say: '여기가 빨개지면 줄이 끊어져요', act: '손 떼면 내려가요', need: 'wait', min: 2.6, at: () => { const q = reelAt(); return { x: q.x - q.r * 0.7, y: q.y - q.r - 16 }; }, gauge: true, side: true }); }
  const want = a ? SIGN[a.kind][1] : war.stun > 0 ? 'hold' : null; if (a?.phase === 'tell' && a.t < 0.4) return;
  if (a && !d[a.kind]) { d[a.kind] = 1; return stop({ say: SIGN[a.kind][0], need: want, at: overPrey, hole: prey, min: 1.5 }); }
  if (!a && war.stun > 0 && !d.rest) { d.rest = 1; return stop({ say: '지쳤어요! 지금이 감을 때예요', need: 'hold', at: overPrey, hole: prey, min: 1.1 }); }
  drill.off = want && (want === 'hold') !== hold ? (drill.off || 0) + dt : 0;
  if (drill.off > (a ? 0.22 : 0.7)) { drill.off = 0; stop({ say: a ? (want === 'free' ? '아직이에요! 끝날 때까지' : '놓지 말고 버텨요!') : '지쳤을 때 얼른 감아요', need: want, at: overPrey, hole: prey, min: 0.5 }); }
}
// 멈춘 동안: 몸짓은 계속 움직여 보이고, 맞게 하면 다시 흐름
function hushStep(dt) {
  const h = hush; h.t += dt; if (prey) { prey.ph += dt * 13; tellFx(dt); } if (h.bob) { if (h.bob === 'nib') bob.dip = Math.max(0, Math.sin(h.t * 8)) * (Math.sin(h.t * 2) > -0.3 ? 1 : 0); if ((h.ring = (h.ring || 0) + dt) > 0.55) { h.ring = 0; ring(bob.X, bob.D, h.bob === 'nib' ? 0.35 : 1.1); } }
  if (h.t >= h.min && (h.need === 'hold' ? hold : h.need === 'free' ? !hold : h.need === 'wait')) hush = null;
}
function dimAround() { // 볼 곳만 밝게
  const h = hush, k = clamp(h.t / 0.25, 0, 1) * 0.5; let x, y, r; if (h.gauge) { ({ x, y, r } = reelAt()); r *= 1.25; } else { const p = h.hole ? pos(h.hole.X, h.hole.D) : pos(bob.X, bob.D); x = p.x; y = p.y; r = Math.max(110, p.s * 1.9); }
  const s = g.createRadialGradient(x, y, r * 0.75, x, y, r * 1.5); s.addColorStop(0, 'rgba(8,20,32,0)'); s.addColorStop(1, `rgba(8,20,32,${k})`); g.fillStyle = s; g.fillRect(-20, -20, W + 40, H + 40);
}
function lens() { // 돋보기: 찌가 작아서 크게 보여 줌
  const p = pos(bob.X, bob.D), r = clamp(H * 0.11, 74, 104), x = clamp(p.x - r * 2.1, r + 12, W - r - 12), y = clamp(p.y + r * 0.5, r + 80, H - r - 12), z = 2, sw = r * 2 / z; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(cv, (p.x - sw / 2) * R, (p.y - 24 - sw / 2) * R, sw * R, sw * R, x - r, y - r, r * 2, r * 2); g.restore(); g.lineWidth = 9; g.strokeStyle = '#4a2c14'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#d9a467'; g.stroke();
}
function aimGuide() { // 연습 첫걸음: 물고기 앞 "여기"
  const f = fish[0]; if (!f || f.mood !== 'swim') return null; const X = clamp(f.X + Math.cos(f.a) * 2.3, -5.4, 5.4), p = pos(X, f.D + Math.sin(f.a) * 2.3); drill.spot = { X, D: f.D + Math.sin(f.a) * 2.3 }; const b = 0.5 + 0.5 * Math.sin(now * 5); g.strokeStyle = `rgba(255,214,92,${0.55 + 0.4 * b})`; g.lineWidth = 4; for (const k of [0.55, 0.95 + 0.25 * b]) { g.beginPath(); g.ellipse(p.x, p.y, p.s * k, p.s * k * 0.5, 0, 0, 7); g.stroke(); } const y = p.y - 16 - 9 * b; g.fillStyle = '#ffd65c'; g.strokeStyle = '#4a2c14'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x - 15, y - 19); g.lineTo(p.x - 6, y - 19); g.lineTo(p.x - 6, y - 36); g.lineTo(p.x + 6, y - 36); g.lineTo(p.x + 6, y - 19); g.lineTo(p.x + 15, y - 19); g.closePath(); g.stroke(); g.fill(); return { x: p.x, y: p.y - 76 };
}

// ---- 한 판 ----
const know = { nib: 0, run: 0, jump: 0, dive: 0 };
// bait 이번 판에 남은 미끼 · size 들고 온 미끼 · cast 건 횟수 · bag 이번 판에 낚은 것
const game = { phase: 'off', bait: 0, size: 0, cast: 0, bag: [], t: 0 }; let bob = { X: 0, D: 8, dip: 0, sunk: 0, tilt: 0, spin: 0, drop: 0, dv: 0, held: 0, rel: null, far: 0 }, mouse = { x: innerWidth * 0.4, y: innerHeight * 0.66 }, hold = false, war = null, prey = null, lift = 0, shake = 0, slow = 0, air = null, spin = 0, tick = 0;
const go = (p) => {
  if (game.phase === 'fight' && p !== 'fight' && flex.last) { const b = rodBase(), x = flex.last.x - b.x, y = b.y - flex.last.y; Object.assign(flex, { q: Math.atan2(x, y), u: Math.hypot(x, y) / rodLong(), dq: 0, du: 0 }); } if (p === 'fight') { hang = null; flex.join = 1; }
  if (p === 'back' || p === 'over') { hang = null; if (game.phase === 'wait') { const q = pos(bob.X, bob.D), t = rodTip(), k = clamp(q.s / 52, 0.6, 1.5); hang = { x: q.x, y: q.y, vx: 0, vy: 0, len: Math.max(4, Math.hypot(q.x - t.x, q.y - t.y) - 54 * k), k }; } }
  game.phase = p; game.t = 0; el.classList.toggle('pull', p === 'fight'); $('log').disabled = p !== 'aim'; };
function hud() {
  const spare = Math.max(0, (box().bait || 0) - game.bait); $('bait').innerHTML = `${word('미끼')} ${Array.from({ length: game.size }, (_, k) => `<i class="${k < game.bait ? '' : 'gone'}"></i>`).join('')}${game.size ? '' : '0'}${spare && !drill ? `<small>${word('상자에 {n}개 더', { n: spare })}</small>` : ''}`; $('bait').hidden = !!drill;
  $('log').hidden = !!drill; $('log').classList.toggle('new', fresh);
  $('bag').hidden = !game.bag.length || !!drill; $('bag').innerHTML = `${word('바구니')}${game.bag.slice(-4).map((c) => `<div><img src="/assets/props/${kindOf(c.kind).art}.webp" alt="">${c.cm}cm</div>`).join('')}`;
}
// 가운데 종이 카드. buttons: [[글, 누르면], …]
let esc = null, fresh = false; // 카드에서 Esc 를 누르면 할 일 · 새 기록을 아직 안 봄 (팻말에 점)
function card(html, buttons, cls = '') { tip(''); sage.hide(); esc = null; const v = $('veil'); v.innerHTML = `<div class="fb-card ${cls}">${html}<div class="fb-btns">${buttons.map(([s]) => `<button class="fb-sign">${s}</button>`).join('')}</div></div>`; v.hidden = false; v.querySelectorAll('.fb-btns button').forEach((b, k) => { b.onclick = () => { v.hidden = true; buttons[k][1](); }; }); }
const mins = () => Math.max(1, Math.ceil((box().left ?? box().every ?? 720) / 60));
// 👑 한 번이라도 만난 뒤엔 기록판 맨 위에 네 계절의 주인. 지금 계절 주인은 다시 만날 때까지 그림자가 왼쪽부터 차오름
function lordRow() {
  const L = lordBox(), B = box().big || {}; if (!Object.keys(L.met || {}).length && !Object.keys(L.got || {}).length) return '';
  return `<div class="fb-lords">${Object.values(LORDS).map((k) => { const n = L.got?.[k.id] || 0, here = L.kind === k.id, known = n || L.met?.[k.id], img = `/assets/props/${k.art}.webp`, left = L.need - L.n; return `<div class="fb-lordslot${n ? '' : ' none'}${here ? ' here' : ''}"><small>${word(WATERS[k.season])}</small><div class="pic"><img src="${img}" alt="">${here && !n ? `<img class="fill" src="${img}" alt="" style="clip-path:inset(0 ${100 - 100 * L.n / L.need}% 0 0)">` : ''}</div><span>${known ? tr(k.name) : '???'}</span>${n ? `<b>${B[k.id]}cm</b>` : ''}${here ? `<em>${L.ready ? word('지금 물속에 있어요') : word(n ? '{n}마리 더 낚으면 또 만나요' : '{n}마리 더 낚으면 만나요', { n: left })}</em>` : ''}${n ? (inky(k.id) ? `<button class="fb-ink" data-ink="${k.id}">${word('어탁 뜨기')}</button>` : `<button class="fb-ink got" data-see="${k.id}">${word('어탁')}</button>`) : ''}</div>`; }).join('')}</div>`;
}
// 📏 낚시 기록: 직접 낚은 종류마다 제일 큰 길이 (큰 것부터). 못 낚은 자리는 그림자로
function openLog(back) {
  const B = box().big || {}, mine = Object.values(KINDS).filter((k) => B[k.id]).sort((a, b) => B[b.id] - B[a.id]), rest = Object.values(KINDS).filter((k) => !B[k.id]); fresh = false; hud(); go('end');
  const slot = (k, cm) => `<div class="fb-slot${cm ? '' : ' none'}"><img src="/assets/props/${k.art}.webp" alt=""><span>${cm ? tr(k.name) : '???'}</span><b>${cm ? `${cm}cm` : '–'}</b>${!cm ? '' : inky(k.id) ? `<button class="fb-ink" data-ink="${k.id}">${word('어탁 뜨기')}</button>` : `<button class="fb-ink got" data-see="${k.id}">${word('어탁')}</button>`}</div>`;
  card(`<h2>${word('낚시 기록')}</h2><p class="fb-dim">${mine.length ? word('직접 낚은 물고기 {n}/{all}', { n: mine.length, all: mine.length + rest.length }) : word('낚으면 제일 큰 길이가 여기에 적혀요')}</p>${lordRow()}<div class="fb-slots">${mine.map((k) => slot(k, B[k.id])).join('')}${rest.map((k) => slot(k)).join('')}</div>`, [[word('돌아가기'), back], [word('도감 보기'), () => { close(); openDex(); }]], 'fb-book'); esc = back;
  const top = () => { const s = $('veil').querySelector('.fb-slots'), at = s.scrollTop; return () => { openLog(back); const n = $('veil').querySelector('.fb-slots'); if (n) n.scrollTop = at; }; };
  $('veil').querySelectorAll('.fb-ink').forEach((b) => { b.onclick = () => (b.dataset.see ? openPrint(b.dataset.see, getState().prints[b.dataset.see]) : ink(b.dataset.ink, [word('돌아가기'), top()])); });
}
// 🖌️ 어탁 뜨기: 가장 큰 기록으로 종류마다 한 장. 더 큰 것을 낚으면 새로 뜰 수 있고, 걸려 있던 어탁도 함께 바뀜
const inky = (kind) => (box().big?.[kind] || 0) > (getState()?.prints?.[kind]?.cm || 0);
async function ink(kind, back) {
  const r = await act({ type: 'fishPrint', kind }).catch(() => null); if (!on) return; if (!r?.ok) return back[1]();
  card(`<h2>${word('{name} 어탁', { name: tr(kindOf(kind).name) })}</h2><div class="fp-stage"></div><p class="fp-after"></p>`, [...(r.hung ? [] : [[word('농장에 걸기'), () => { close(); onHang(kind); }]]), back], 'fb-print'); esc = back[1];
  const v = $('veil'), b = v.querySelector('.fb-btns'), say = v.querySelector('.fp-after'); b.classList.add('wait');
  await pressPrint(v.querySelector('.fp-stage'), kind, r, sfx); b.classList.remove('wait');
  say.textContent = [r.was && word('{a}cm → {b}cm', { a: r.was, b: r.cm }), r.hung && word('농장에 걸린 어탁도 바뀌었어요')].filter(Boolean).join(' · ');
}
const nextBait = () => word('Claude 가 {m}분 더 일하면 미끼가 하나 와요', { m: mins() });
// 🧙 하루에 처음 여는 낚시 창이면 태공도사가 한마디 (미끼가 없으면 빈 상자 카드 안에서)
let greet = false; const today = () => new Date().toDateString();
function daily() { if (!greet || lordIn()) return; greet = false; keep(DAY, today()); if (!game.bait) return; const n = nextDaily(+(keep(SAID) ?? -1), [time, sky.season]); keep(SAID, n); sage.say(DAILY[n][0], DAILY[n][1], 2600); }
// 새 판: 상자에서 미끼를 다섯 개까지 꺼냄
function begin() {
  Object.assign(game, { size: Math.min(box().round || 5, box().bait || 0), bag: [] }); game.bait = game.size; $('veil').hidden = true; hud(); stock(); go('aim'); if (game.bait) return aimTip();
  go('end'); card(`<h2>${word('미끼 상자가 비었어요')}</h2>${greet ? faceRow('needle', NO_BAIT) : ''}<p>${nextBait()}</p>`, [[word('낚시 기록'), () => openLog(begin)], [word('연습하기'), startDrill], [word('농장으로'), close]]);
}
const thrown = () => +(keep(THROW) || 0); // 멀리 던져 본 횟수: 세 번까지는 누르는 법을 알려 줌
function aimTip() { if (!call) tip(thrown() < 3 ? '꾹 누를수록 멀리 날아가요' : game.cast ? '' : '물고기가 가는 쪽 앞에 찌를 던져요'); }
function lose(text, why) { const p = pos(bob.X, bob.D); shout(text, Math.max(p.x, Math.min(W * 0.58, 560)), p.y - 84, 34, '#ffd9c9', 2.3); sage.tip(why); game.bait--; // why: 태공도사가 다음엔 어떻게 할지 말해 줌 (taegong.js TIPS)
  act({ type: 'fishLose' }).then((r) => { if (r?.saved) { game.bait++; if (on && game.phase === 'over') go('back'); if (on) shout('별주부가 미끼를 건져 왔어요', W / 2, H * 0.3, 32, '#c8f59a', 2.2); } if (on) hud(); }).catch(() => {}); hud(); war = prey = null; bob.sunk = 0; go(game.bait > 0 ? 'back' : 'over'); game.rest = 1.7; tip(''); }
function press() {
  sfx.ensure();
  if (hush && hush.need !== 'hold' && hush.need !== 'free') { if (hush.need === 'tap') { hush = null; const f = fish.find((o) => o.mood === 'bite'); if (f) hook(f); } else { if (game.phase === 'fight') hold = true; else nope(); } return; }
  if (game.phase === 'aim') {
    sage.done(); Object.assign(bob, { from: null, sung: false, rel: null, held: 0, far: 0, ...reach(0), dip: 0, sunk: 0, tilt: 0, spin: 0, drop: 0, dv: 0 }); grip = hold = true; if (drill) drill.goal = drill.spot; go('fly'); tip('');
  } else if (game.phase === 'wait') {
    const f = fish.find((o) => o.mood === 'bite' || o.mood === 'nibble' || o.mood === 'come');
    if (f?.mood === 'bite') hook(f);
    else if (drill && f) nope();
    else if (f && f.mood === 'nibble') { flee(f); const p = pos(bob.X, bob.D); shout('앗, 너무 빨랐어요', Math.max(p.x, Math.min(W * 0.58, 560)), p.y - 84, 34, '#ffd9c9', 2); sage.tip('early'); game.rest = 1.3; snd.splash(0.5); go('back'); tip(''); }
    else { if (f) f.mood = 'swim'; go('back'); tip(''); }
  } else if (game.phase === 'fight') hold = true;
}
const target = () => { const D = clamp(spot(mouse.x, Math.max(mouse.y, hy + 20)).D, CAST.near, CAST.far), m = wide(D) * 1.08; return { X: clamp((mouse.x - W / 2) / (depth(D) * U), -m, m), D }; };
// 누르고 있는 동안 떨어질 자리: 낚싯대에서 마우스 쪽으로 곧게 나아감
const reach = (held) => { const t = target(), D = castFar(held), X = (rodBase().x - W / 2) / U, m = wide(D) * 1.08; return { X: clamp(X + (t.X - X) * D / t.D, -m, m), D }; }, might = () => Math.log(bob.D / CAST.near) / Math.log(CAST.far / CAST.near);
function hook(f) {
  know.nib++; game.cast++; prey = f; f.mood = 'hooked'; f.beat = 1.6; war = drill ? new Fight(f.kind, f.q, 9.5, Math.random, { plan: ['run', 'jump', 'dive'], last: [], gap: [1.5, 1.5], tell: 0.8, drill: 3 }) : f.k.lord ? new LordFight(f.kind, f.q) : new Fight(f.kind, f.q, fightFrom(f.D)); war.d0 = war.d; f.far = Math.max(0, f.D - war.d); if (drill) war.wait = 2.4; hold = true; cue = null; for (const o of fish) o.goal = null; slow = 0.35; shake = 7; const p = pos(f.X, f.D); if (!drill) shout(f.k.lord ? '물의 주인이 걸렸다!' : '걸렸다!', p.x, p.y - 80, 56); if (f.k.lord) { snd.deep(); shake = 14; leap = 0; } spray(p.x, p.y, 16); snd.splash(0.6); go('fight'); tip(know.fight || drill ? '' : '꾹 누르면 감고, 놓으면 풀려요'); know.fight = (know.fight || 0) + 1;
}
const WHY = { run: '달아날 때 당겨서 줄이 끊어졌어요', jump: '튀어 오를 때 당겨서 줄이 끊어졌어요', dive: '줄이 빨갛게 팽팽해서 끊어졌어요' };
const GOOD = { run: '잘 풀어 줬어요! 이제 감아요', jump: '잘 놔줬어요! 이제 감아요', dive: '잘 버텼어요! 이제 감아요' };
function tellFx(dt) { // 몸짓: 튀기 = 물이 부풀고 거품 · 파고들기 = 흙탕물 · 달아나기 = 꼬리로 물을 참
  const a = war?.act, f = prey; if (!a) return;
  if (a.phase === 'tell') {
    if (a.kind === 'jump' && Math.random() < dt * 26) bubbles.push({ X: f.X + rnd(-0.7, 0.7), D: f.D + rnd(-0.5, 0.5), t: 0, r: rnd(3, 8), kind: 'air' });
    if (a.kind === 'jump' && Math.random() < dt * 7) ring(f.X, f.D, 1.5);
    if (a.kind === 'run' && Math.random() < dt * 24) { const tail = pos(f.X - Math.cos(f.a) * f.L * 0.5, f.D - Math.sin(f.a) * f.L * 0.5); spray(tail.x, tail.y, 2, 0.6); }
  }
  if (a.kind === 'dive' && Math.random() < dt * 22) bubbles.push({ X: f.X + rnd(-1, 1), D: f.D + rnd(-0.6, 0.6), t: 0, r: rnd(14, 34), kind: 'mud' });
}
function fightStep(dt) {
  const w0 = war, ev = war.step(dt, hold), f = prey, a = war.act, p = pos(f.X, f.D);
  f.D += (war.d + f.far * clamp((war.d - 3) / (war.d0 - 3), 0, 1.15) - f.D) * Math.min(1, dt * 7);
  const wantX = a?.kind === 'run' ? ((f.side ||= f.X > -1.2 ? -1 : 1) > 0 ? 1.4 : -4.4) : hold ? -1.1 + 0.5 * Math.sin(war.time * 1.3) : f.X + Math.sin(war.time * 1.9); f.X = clamp(f.X + clamp(wantX - f.X, -1, 1) * dt * ((a?.phase === 'go' && a.kind === 'run' ? 4.2 : 0.9) + Math.max(0, Math.abs(f.X) - 5)), -wide(f.D) * 1.1, wide(f.D) * 1.1);
  const tired = war.stun > 0; f.beat = tired ? 0.35 : a ? 3.4 : hold ? 1.9 : 1.2; f.v = tired ? 0.3 : 0.9;
  const face = a?.kind === 'run' ? (f.side > 0 ? 0.55 : Math.PI - 0.55) : a?.kind === 'dive' ? Math.PI / 2 : hold || tired ? -Math.PI / 2 + Math.sin(war.time * (tired ? 1.5 : 5)) * (tired ? 0.25 : 0.55) : Math.PI / 2 + Math.sin(war.time * 2.2) * 0.9; turn(f, face, a ? 7 : 4, dt);
  const near = a?.kind === 'jump' && a.phase === 'tell' ? 1.28 : a?.kind === 'dive' ? 0.72 : 1, lit = a?.kind === 'jump' ? 1.35 : a?.kind === 'dive' ? 1.5 : 1; f.big += (near - f.big) * dt * 6; f.dim += (lit - f.dim) * dt * 6;
  if (ev === 'tell') { cue = know[a.kind] < 3 && !drill && !f.k.lord ? { say: SIGN[a.kind][0], need: SIGN[a.kind][1] } : null; tip(''); f.side = a.kind === 'run' ? (f.X > -1.2 ? -1 : 1) : f.side; if (a.kind === 'jump') snd.plop(0.8); if (a.kind === 'dive') snd.mud(); if (a.kind === 'run') snd.splash(0.35); }
  tellFx(dt); if (a) war.was = a.kind;
  if (f.k.lord) { // 👑 차례 보여 주기 · 하나 넘김 · 틀림 · 고비를 넘기면 솟구침
    if (ev === 'show') { war.row.forEach((_, n) => setTimeout(() => on && war === w0 && sfx.signUp(n), n * SHOW * 1000)); if ((know.row = (know.row || 0) + 1) < 3) tip('차례를 외워 두세요'); } if (ev === 'tell') tip('');
    if (ev === 'good') sfx.tok(1.3); if (ev === 'again') { shout('틀렸어요! 더 멀리 달아나요', p.x, p.y - 84, 34, '#ffd9c9', 1.8); snd.splash(1); shake = 8; }
    if (ev === 'rage') { leap = 0.7; snd.deep(); shake = 12; } if (leap > 0) { if (Math.random() < dt * 40) bubbles.push({ X: f.X + rnd(-2.4, 2.4), D: f.D + rnd(-1, 1), t: 0, r: rnd(4, 11), kind: 'air' }); if ((leap -= dt) <= 0) { air = { t: 0, dur: 1.7, dir: f.X > 0 ? -1 : 1, big: 1.7 }; spray(p.x, p.y, 70, 1.5); ring(f.X, f.D, 4); snd.splash(1.5); slow = 0.5; shake = 16; shout(war.stage === 1 ? '아직 안 끝났어요!' : '마지막 힘을 짜내요!', W / 2, H * 0.66, 52, '#ffe08a', 2); } }
  }
  if (ev === 'go' && a.kind === 'jump') { air = { t: 0, dur: 0.95, dir: f.X > 0 ? -1 : 1 }; spray(p.x, p.y, 34, 1.15); ring(f.X, f.D, 2); snd.splash(1); slow = 0.16; }
  if (ev === 'go') know[a.kind]++;
  if (air) { air.t += dt; if (air.t >= air.dur) { if (air.big) { spray(p.x, p.y, 60, 1.7); ring(f.X, f.D, 5); shake = 18; } air = null; spray(p.x, p.y, 40, 1.2); ring(f.X, f.D, 2.4); ring(f.X, f.D, 1.6, 0.15); snd.splash(1.2); shake = 6; } }
  if (ev === 'stun') { if (f.k.lord) { shout('지쳤어요! 지금 감아요', p.x, p.y - 66, 36, '#c8f59a', 1.8); sfx.bless(); } else if (!drill) shout((know.tired = (know.tired || 0) + 1) < 5 ? GOOD[war.was] : '지쳤다!', p.x, p.y - 66, 34, '#c8f59a'); cue = null; } if (ev === 'dug') { shout('놓아서 깊이 파고들었어요', p.x, p.y - 84, 32, '#ffd9c9', 2); if (know.dive < 5) shout('흙탕물이 번지면 꾹 당겨요', p.x, p.y - 42, 26, '#fff3c4', 2); tip(''); } if (!war.act) cue = null; if (war.time > 4) tip('');
  // 감기는 소리와 줄 우는 소리
  const rate = hold ? (tired ? 22 : 11) : a?.phase === 'go' && a.kind !== 'jump' ? 26 : 0; spin += dt * (hold ? (tired ? 15 : 8) : rate ? -16 : -0.8); if (rate && (tick += dt * rate) > 1) { tick = 0; snd.click(hold ? 1 : 0.7); } if (war.tension > 0.66 && Math.random() < dt * 14) snd.creak((war.tension - 0.66) * 3); if (war.tension > 0.72) shake = Math.max(shake, (war.tension - 0.72) * 12);
  lift += ((hold ? 1 : 0) - lift) * dt * 9;
  if (ev === 'snap') { sfx.snap(); shake = 12; flee(f); f.big = 1; air = null; const k = WHY[a?.kind] ? a.kind : 'dive'; lose(WHY[k], k); } else if (ev === 'empty') { flee(f); air = null; lose('줄이 다 풀려 버렸어요', war.was === 'dive' ? 'mud' : 'slack'); }
  else if (ev === 'land') { go('land'); tip(''); if (drill) sage.stand('joy'); if (f.k.lord) { floats = []; slow = 0.8; spray(p.x, p.y, 90, 2); snd.deep(); sfx.bless(); } spray(p.x, p.y, 50, 1.5); snd.splash(1.4); ring(f.X, f.D, 2.5); shake = 8; }
}
const onward = () => [word(game.bait > 0 ? '다시 던지기' : '바구니 열기'), next];
async function show(f) { // 잰 길이 카드
  const was = (box().bait || 0) - 1;  go('card'); fish = fish.filter((o) => o !== f); war = prey = null; const r = await act({ type: 'fishLand', kind: f.kind, cm: f.cm }).catch(() => null); if (!on || game.phase !== 'card') return; game.bait--; if (r?.saved) game.bait++;
  if (!r?.ok) { hud(); return next(); } if (f.k.lord) fish.push(Object.assign(f, { mood: 'flee', X: 0, D: 9, a: 0.5, v: 2.2, left: 9, big: 1, dim: 1, beat: 1 })); game.bag.push({ kind: f.kind, cm: f.cm, first: r.first }); if (r.record) fresh = true; hud();
  const hi = f.k.cm[1], top = hi > 300 ? 400 : hi > 200 ? 300 : hi > 100 ? 200 : hi > 60 ? 100 : hi > 30 ? 60 : hi > 18 ? 30 : 20, marks = Array.from({ length: 21 }, (_, k) => `<path d="M${k * 5} 0V${k % 5 ? 9 : 17}" stroke="#6e4422" stroke-width="${k % 5 ? 0.3 : 0.5}"/>`).join(''), nums = [0, 1, 2, 3, 4].map((k) => `<span style="left:${k * 25}%;transform:translateX(${k === 0 ? '5px' : k === 4 ? '-115%' : '-50%'})">${top * k / 4}</span>`).join(''), legend = f.k.rarity === 'legend' || f.k.lord, back = !f.k.lord ? '' : `<div class="fb-gift"><img src="/assets/props/${r.gift || 'fish-float'}.webp" alt=""><span>${r.gift ? word('물로 돌려보냈더니 목어를 두고 갔어요') : word('물로 돌려보냈더니 미끼 {n}개를 두고 갔어요', { n: r.bait - was - (r.saved ? 1 : 0) })}</span></div>`, kept = r.saved ? `<div class="fb-gift"><img src="/assets/props/pet-turtle-byeol-face.webp" alt=""><span>${word('별주부가 미끼를 건져 왔어요')}</span></div>` : '', word2 = r.envoy ? `<p class="fb-dim">${word('물가에 누가 찾아온 것 같아요')}</p>` : '';
  card(`${legend ? '<div class="fb-rays"></div>' : ''}<h2>${f.k.lord ? `<small>${word(WATERS[f.k.season])}</small>` : ''}${tr(f.k.name)}</h2><div class="fb-tape"><img src="/assets/props/${f.k.pic}.webp" style="width:${100 * f.cm / top}%" alt=""><svg viewBox="0 0 100 46" preserveAspectRatio="none"><rect width="100" height="46" fill="#f3d58c" stroke="#6e4422" stroke-width=".4"/>${marks}</svg>${nums}</div><div class="fb-cm">0.0cm</div><div class="fb-best"></div>${back}${f.k.lord && r.first ? faceRow('joy', WHY_BACK) : ''}${kept}${word2}`, [...(r.record ? [[word('어탁 뜨기'), () => ink(f.kind, onward())]] : []), ...(r.gift ? [[word('농장에 놓기'), () => { close(); onPlace(r.gift); }]] : []), onward()], legend ? 'fb-legend' : ''); if (legend) sfx.tada?.(); else sfx.bless();
  const v = $('veil'), n = v.querySelector('.fb-cm'), t0 = performance.now(), run = (at) => { if (!n.isConnected) return; const u = Math.min(1, (at - t0) / 900); n.textContent = `${(f.cm * (1 - (1 - u) ** 3)).toFixed(1)}cm`; if (u < 1) return requestAnimationFrame(run); v.querySelector('.fb-best').textContent = !r.record ? word('내 최고 기록 {cm}cm', { cm: r.big }) : r.was ? word('낚시 기록을 새로 썼어요 · 지난 기록 {cm}cm', { cm: r.was }) : word('낚시 기록에 적었어요') + (r.first && !f.k.lord ? ` · ${word('물고기 도감 {n}/{all}', { n: r.seen, all: r.all })}` : ''); if (r.first || r.record && r.was) { const s = document.createElement('div'); s.className = 'fb-stamp'; s.textContent = word(r.first ? '처음 낚았다!' : '새 기록!'); v.querySelector('.fb-card').append(s); sfx.stamp(); } }; requestAnimationFrame(run);
}
const next = () => { if (game.bait > 0) { go('aim'); aimTip(); } else finish(); };
// 물의 주인이 가까워지는 낌새. 숫자는 한 번 만난 뒤 낚시 기록에만
const omen = () => { const L = lordBox(), u = L.n / L.need; return L.ready ? `<p>${word(met ? '물의 주인이 아직 물속에 있어요' : '물 밑이 어쩐지 조용해요…')}</p>` : u >= 0.75 ? `<p>${word('물고기들이 무언가를 피해 다녀요')}</p>` : u >= 0.4 ? `<p>${word('먼 물결이 유난히 커요')}</p>` : ''; };
function finish() {
  const all = [...game.bag].sort((a, b) => b.cm - a.cm), left = box().bait || 0; go('end');
  card(`<h2>${word('오늘의 바구니')}</h2>${all.length ? `${all.map((c) => `<div class="fb-catch"><img src="/assets/props/${kindOf(c.kind).art}.webp" alt=""><span>${tr(kindOf(c.kind).name)}${c.first ? ` <em>${word('새 물고기')}</em>` : ''}</span><b>${c.cm}cm</b></div>`).join('')}${hungry() && all.some((c) => !kindOf(c.kind).lord) ? `<p>${word('물고기는 펫 먹이통에 넣어 뒀어요')}</p>` : ''}` : faceRow('needle', EMPTY[Math.floor(Math.random() * EMPTY.length)])}${omen()}<p class="fb-dim">${left ? word('상자에 미끼가 {n}개 남았어요', { n: left }) : nextBait()}</p>`, [...(left ? [[word('한 판 더'), begin]] : []), [word('낚시 기록'), () => openLog(finish)], [word('농장으로'), close]]);
}

// ---- 그리기 ----
// 물고기 그림자: 등뼈를 물결치게 휘어 그림 (위에서 본 모양 — 종류마다 몸매가 다름)
const SHAPE = { stout: (u) => Math.sin(Math.PI * Math.min(1, u * 1.12) ** 0.75) ** 0.85, slim: (u) => Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.03) ** 0.72) ** 0.8, cat: (u) => (u < 0.22 ? Math.sqrt(u / 0.22) : (1 - (u - 0.22) / 0.84) ** 0.85), long: (u) => Math.sin(Math.PI * Math.min(1, u * 1.03) ** 0.66) ** 1.15, eel: (u) => Math.min(1, Math.sqrt(u / 0.12)) * (1 - 0.55 * u) };
function shadow(f) {
  const p = pos(f.X, f.D), L = f.L * p.s * f.big, n = f.k.lord ? 30 : 16, wid = f.k.fat * L * 0.5, sq = 0.52, left = [], right = [], ca = Math.cos(f.a), sa = -Math.sin(f.a) * sq; let px = 0, py = 0, tx = 0, ty = 0;
  for (let i = 0; i <= n; i++) {
    const u = i / n, along = (0.5 - u) * L, sway = Math.sin(f.ph - u * 4.2) * L * (f.k.body === 'eel' ? 0.2 : 0.1) * u * u * (0.6 + Math.min(1.1, f.beat * 0.4)), w = Math.max(0.6, SHAPE[f.k.body](u) * wid);
    const nx = Math.sin(f.a), ny = Math.cos(f.a) * sq, x = p.x + along * ca + sway * nx, y = p.y + along * sa + sway * ny; left.push([x + nx * w, y + ny * w]); right.push([x - nx * w, y - ny * w]); if (i === n - 1) { px = x; py = y; } tx = x; ty = y;
  }
  const dx = tx - px, dy = ty - py, m = Math.hypot(dx, dy) || 1, tl = L * 0.17, ux = dx / m, uy = dy / m, body = (grow) => { g.beginPath(); g.moveTo(...left[0]); for (const q of left) g.lineTo(q[0], q[1]); g.lineTo(tx + ux * tl - uy * tl * 0.6, ty + uy * tl + ux * tl * 0.5); g.lineTo(tx + ux * tl * 0.55, ty + uy * tl * 0.55); g.lineTo(tx + ux * tl + uy * tl * 0.6, ty + uy * tl - ux * tl * 0.5); for (const q of right.reverse()) g.lineTo(q[0], q[1]); right.reverse(); g.closePath(); g.lineJoin = 'round'; g.lineWidth = grow; };
  g.fillStyle = g.strokeStyle = `rgba(6,26,38,${clamp(0.17 * f.dim, 0, 0.5) * (f.fade ?? 1)})`; body(p.s * 0.16); g.stroke(); body(p.s * 0.07); g.stroke(); g.fillStyle = `rgba(6,26,38,${clamp(0.5 * f.dim, 0, 0.8) * (f.fade ?? 1)})`; g.fill();
  const fin = (u, len, back) => { const i = Math.round(u * n); for (const [s, e] of [[left[i], 1], [right[i], -1]]) { g.beginPath(); g.moveTo(...s); g.lineTo(s[0] + Math.sin(f.a) * e * len - ca * len * back, s[1] + Math.cos(f.a) * sq * e * len - sa * len * back); g.lineTo(s[0] - ca * len * 0.8, s[1] - sa * len * 0.8); g.fill(); } }; fin(0.3, L * (f.k.lord ? 0.12 : 0.1), 0.9); if (f.k.lord) { fin(0.62, L * 0.065, 1.1); sheen(f, left, right, L); }
  if (f.k.body === 'cat') { g.lineWidth = Math.max(1, p.s * 0.03); g.strokeStyle = `rgba(6,26,38,${0.5 * (f.fade ?? 1)})`; for (const e of [1, -1]) { const s = left[0], nx = Math.sin(f.a) * e, ny = Math.cos(f.a) * sq * e; g.beginPath(); g.moveTo(...s); g.quadraticCurveTo(s[0] + ca * L * 0.12 + nx * L * 0.1, s[1] + sa * L * 0.12 + ny * L * 0.1, s[0] + ca * L * 0.05 + nx * L * (0.24 + 0.02 * Math.sin(f.ph)), s[1] + sa * L * 0.05 + ny * L * 0.24); g.stroke(); } }
  if (f.k.rarity === 'legend') for (let n = 0; n < 3; n++) { const u = (now * 0.55 + n / 3 + f.ph * 0.01) % 1, i = 2 + n * 5, [sx, sy] = left[i], r = Math.sin(Math.PI * u) * Math.max(3, p.s * 0.09); g.fillStyle = `rgba(255,226,120,${0.9 * Math.sin(Math.PI * u) * (f.fade ?? 1)})`; g.beginPath(); for (let a = 0; a < 8; a++) { const q = a % 2 ? r * 0.3 : r; g.lineTo(sx + Math.cos(a * Math.PI / 4) * q, sy + Math.sin(a * Math.PI / 4) * q); } g.fill(); } // ✨ 전설은 비늘이 금빛으로 반짝
  f.lip = { x: p.x + ca * L * 0.5, y: p.y + sa * L * 0.5 };
}
const SHEEN = { spring: '255,206,120', summer: '176,196,255', autumn: '255,160,110', winter: '214,242,255' };
function sheen(f, left, right, L) { // 👑 등줄기를 따라 비늘이 차례로 은은하게 빛남
  for (let i = 3; i < left.length - 4; i += 2) { const [ax, ay] = left[i], [bx, by] = right[i], [cx, cy] = left[i + 1], [dx, dy] = right[i + 1], x = (ax + bx) / 2, y = (ay + by) / 2, ux = (cx + dx) / 2 - x, uy = (cy + dy) / 2 - y, m = Math.hypot(ux, uy) || 1, r = L * 0.014, k = 0.22 + 0.5 * Math.max(0, Math.sin(now * 2.2 - i * 0.35)) ** 4; g.fillStyle = `rgba(${SHEEN[f.k.season]},${k * (f.fade ?? 1)})`; g.beginPath(); g.moveTo(x - ux / m * r * 1.6, y - uy / m * r * 1.6); g.lineTo(x + uy / m * r, y - ux / m * r * 0.6); g.lineTo(x + ux / m * r * 1.6, y + uy / m * r * 1.6); g.lineTo(x - uy / m * r, y + ux / m * r * 0.6); g.fill(); }
}
const rodBase = () => ({ x: W * 0.5 + Math.min(330, W * 0.23), y: H + 46 });
// 던지기: 누르고 있는 만큼 낚싯대를 깊이 젖혔다가, 놓으면 채찍처럼 내리침. 그 힘(LET)에 찌가 머리 위로 날아가 멀어지며 물에 꽂힘
const LOAD = 0.2, LET = 0.13, ROPE = 30, flex = { base: null, lean: 0, len: 0.86, q: 0, dq: 0, u: 0.86, du: 0, join: 0, last: null };
const soft = (u) => u * u * (3 - 2 * u);
function sway() { // 1 뒤로 끝까지 · -1 앞으로 끝까지
  const m = might(), A = 0.3 + 0.78 * m; if (bob.rel == null) return A * soft(Math.min(1, game.t / LOAD)) + (m > 0.8 ? Math.sin(now * 46) * 0.02 * (m - 0.8) * 5 : 0);
  const F = 0.42 + 0.58 * m, K = [[0, A], [0.045, A * 1.07], [0.165, -0.84 * F], [0.3, -0.7 * F], [0.95, 0]]; for (let i = 1; i < K.length; i++) if (bob.rel < K[i][0]) { const [a, v] = K[i - 1], [b, w] = K[i]; return mix(v, w, soft((bob.rel - a) / (b - a))); } return 0;
}
const rodLong = () => Math.min(H * 0.6, 560), leanTo = (f) => clamp((f.x - rodBase().x) / W, -0.6, 0.4) * 0.75 - 0.1, rodAt = (a, u) => { const b = rodBase(), L = rodLong(); return { x: b.x + Math.sin(a) * L * u, y: b.y - Math.cos(a) * L * u }; };
let hang = null; // 낚싯대 끝에 매달린 찌 { x, y, vx, vy, len, k }
function rodStep(dt) {
  const cast = game.phase === 'wait' || game.phase === 'fly', at = cast ? pos(bob.X, bob.D) : mouse; let to = leanTo(at); if (flex.base === null) flex.base = flex.q = to;
  if (cast) { const b = rodBase(), far = Math.hypot(at.x - b.x, b.y - at.y), a = Math.atan2(at.x - b.x, b.y - at.y), gap = clamp(76 / far, 0.13, 0.5); if (far < rodLong() * 1.05 && Math.abs(to - a) < gap) to = a + (to < a - 0.04 ? -gap : gap); } // 낚싯대가 찌를 가리면 옆으로 비켜섬
  const s = game.phase === 'fly' ? sway() : 0;
  flex.base += (to - flex.base) * Math.min(1, dt * 8); flex.lean = flex.base + s * (s > 0 ? 0.78 : 0.62); flex.len = 0.86 + s * (s > 0 ? 0.13 : 0.2); flex.join = Math.max(0, flex.join - dt * 5); const h = dt / 2;
  for (let n = 0; n < 2; n++) { flex.dq += ((flex.lean - flex.q) * 430 - flex.dq * 13) * h; flex.q += flex.dq * h; flex.du += ((flex.len - flex.u) * 430 - flex.du * 14) * h; flex.u += flex.du * h; }
}
function hangStep(dt) {
  if (game.phase === 'aim' && !hang) { const t = rodTip(); hang = { x: t.x, y: t.y + 48, vx: 0, vy: 0, len: 4, k: 0.8 }; } if (!hang) return;
  const e = Math.min(1, dt * 7), h = dt / 3, t = rodTip(), o = hang; o.len += (ROPE - o.len) * e; o.k += (0.8 - o.k) * e; const far = o.len + 54 * o.k;
  for (let n = 0; n < 3; n++) { const x0 = o.x, y0 = o.y; o.vy += 2600 * h; o.x += o.vx * h; o.y += o.vy * h; const dx = o.x - t.x, dy = o.y - t.y, d = Math.hypot(dx, dy) || 1; if (d > far) { o.x = t.x + dx / d * far; o.y = t.y + dy / d * far; } const calm = Math.exp(-2.2 * h); o.vx = clamp((o.x - x0) / h, -2600, 2600) * calm; o.vy = clamp((o.y - y0) / h, -2600, 2600) * calm; }
}
// 첨벙: 찌가 떨어지던 힘으로 물속에 꽂혔다가(drop) 퐁 떠올라 몇 번 까딱이고 섬. 입질(sunk)보다 얕고 금방 끝남
const bobSize = () => clamp(pos(bob.X, bob.D).s / 52, 0.6, 1.5);
function plunge() {
  const p = pos(bob.X, bob.D), k = bobSize(); Object.assign(bob, { drop: 0, dv: 620, up: false }); slow = 0.07; shake = Math.max(shake, 3); flex.du -= 1.5; snd.plunk(k); ripples.push({ X: bob.X, D: bob.D, r: 0.62, t: 0, foam: true }); ring(bob.X, bob.D, 1.15); ring(bob.X, bob.D, 1.7, 0.13);
  for (let n = 0; n < 24; n++) { const a = n / 24 * 6.283 + rnd(-0.12, 0.12), v = rnd(70, 190) * k; drops.push({ x: p.x + Math.cos(a) * 11 * k, y: p.y + Math.sin(a) * 4 * k, vx: Math.cos(a) * v, vy: -rnd(200, 430) * k + Math.sin(a) * 50, r: rnd(1.4, 3.9) * k, t: 0, floor: p.y + Math.sin(a) * v * 0.18 + 3 }); }
}
function floatUp(dt) {
  const h = dt / 2; for (let n = 0; n < 2; n++) { bob.dv += (-bob.drop * 175 - bob.dv * 7.2) * h; bob.drop += bob.dv * h; } if (bob.up || bob.dv > 0 || bob.drop > 5) return;
  const p = pos(bob.X, bob.D), k = bobSize(); bob.up = true; snd.pop(); ring(bob.X, bob.D, 0.75); for (let n = 0; n < 7; n++) drops.push({ x: p.x + rnd(-5, 5) * k, y: p.y, vx: rnd(-46, 46) * k, vy: -rnd(190, 360) * k, r: rnd(1.3, 3.2) * k, t: 0, floor: p.y + rnd(0, 7) });
}
const toTip = (o, t) => Math.atan2(t.x - o.x, o.y - t.y), near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let grip = false, trail = [], blur = []; const cam = { z: 1, x: 0, y: 0 }; // 누른 채 버티는 중 · 찌가 지나온 자리 · 낚싯대 잔상 · 찌를 따라가는 눈
function flyStep(dt) { // 찌는 무거운 쪽이 앞서고 고리는 줄에 끌려 뒤따름. 물 위의 진짜 자리(X·D·높이)로 날아가니 멀어질수록 작아짐
  if (bob.rel == null) {
    if (grip) bob.held += dt; Object.assign(bob, reach(bob.held)); const y = drill?.goal;
    if (y && grip && !drill.done.cast && bob.D >= y.D) { drill.done.cast = 1; return stop({ say: '노란 데까지 왔어요', act: '지금 놓아요!', need: 'free', at: () => { const q = pos(bob.X, bob.D); return { x: q.x, y: q.y - 30 }; }, hole: bob, min: 0.2 }); }
    if (grip || game.t < LOAD) return; bob.rel = 0; bob.far = might();
  }
  bob.rel += dt; if (bob.rel > 0.05 && !bob.sung) { bob.sung = true; snd.cast(bob.far); } if (bob.rel < LET) return; const t = rodTip();
  if (!bob.from) { const D = Math.min(1.5, bob.D * 0.5), q = pos(0, D); bob.from = { k: hang.k, D, X: (hang.x - W / 2) / q.s, up: (q.y - hang.y) / q.s }; bob.rot = toTip(hang, t); bob.air = 0.42 + 0.025 * bob.D; hang = null; trail = []; shake = Math.max(shake, 1.5 + 4.5 * bob.far); }
  const f = bob.from, u = Math.min(1, (bob.rel - LET) / bob.air), q = pos(mix(f.X, bob.X, u), mix(f.D, bob.D, u)), up = f.up * (1 - u) + 4 * (0.9 + 0.15 * bob.D) * u * (1 - u); Object.assign(bob, { u, ax: q.x, ay: q.y - up * q.s, ak: mix(f.k, clamp(q.s / 52, 0.6, 2), clamp(u * 6, 0, 1)), gx: q.x, gy: q.y, gs: q.s });
  if ((tick += dt * 52 * (1 - 0.75 * u)) > 1) { tick = 0; snd.click(1.3 - 0.4 * u); } // 줄 풀리는 소리: 차르르 잦아듦
  trail.push({ x: bob.ax, y: bob.ay, k: bob.ak, t: now }); trail = trail.filter((o) => now - o.t < 0.2);
  bob.rot = near(bob.rot + near(toTip({ x: bob.ax, y: bob.ay }, t) * (1 - 0.55 * clamp((u - 0.6) / 0.4, 0, 1)) - bob.rot) * Math.min(1, dt * 30));
}
function camStep(dt) { // 젖힐 땐 낚싯대 쪽으로, 날아갈 땐 찌가 떨어질 곳으로 살짝 다가갔다가 돌아옴
  const fly = game.phase === 'fly', to = fly ? (bob.from ? 1.03 + 0.1 * bob.far : 1 + 0.045 * might()) : 1, p = fly && bob.from ? pos(bob.X, bob.D) : fly ? { x: rodBase().x, y: H * 0.8 } : cam, e = Math.min(1, dt * (fly ? 5 : 4)); if (cam.z < 1.002) Object.assign(cam, { x: p.x, y: p.y }); cam.z += (to - cam.z) * e; cam.x += (p.x - cam.x) * e; cam.y += (p.y - cam.y) * e;
  if (fly && bob.rel > 0.03 && bob.rel < 0.28) blur.push({ ...rodTip(), t: now }); blur = blur.filter((o) => now - o.t < 0.07);
}
function rodTip() {
  if (!prey) { const s = rodAt(flex.lean, flex.len), e = rodAt(flex.q + flex.lean * 0.14, flex.u); return { x: e.x, y: e.y + Math.sin(now * 1.4) * 2, sx: s.x, sy: s.y }; }
  const L = rodLong(), t = war?.tension || 0, f = pos(prey.X, prey.D), { x, y } = rodAt(leanTo(f), 0.74 + 0.26 * lift), d = Math.hypot(f.x - x, f.y - y) || 1, k = L * 0.3 * t ** 0.8, j = flex.join ** 2, o = rodAt(flex.q, flex.u);
  return { x: mix(x + (f.x - x) / d * k + (t > 0.7 ? rnd(-1, 1) * (t - 0.7) * 9 : 0), o.x, j), y: mix(y + Math.max(0.25, (f.y - y) / d) * k, o.y, j), sx: mix(x, o.x, j), sy: mix(y, o.y, j) };
}
// 곧은 낚싯대 그림(1320×78 · 가운데 선 y 48.7 · 끝 고리 x 1306.6)을 잘게 나눠 휜 선을 따라 이어 붙임
function drawRod(tipAt) {
  const im = pic('props/fish-rod.webp'); if (!ready(im)) return;
  const b = rodBase(), c = { x: mix(b.x, tipAt.sx ?? tipAt.x, 0.62), y: mix(b.y, tipAt.sy ?? tipAt.y, 0.62) }, N = 44, P = Array.from({ length: N + 1 }, (_, i) => { const u = i / N, v = 1 - u; return { x: v * v * b.x + 2 * u * v * c.x + u * u * tipAt.x, y: v * v * b.y + 2 * u * v * c.y + u * u * tipAt.y }; }), far = [0];
  for (let i = 0; i < N; i++) far.push(far[i] + Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y)); const k = far[N] / 1306.6;
  for (let i = 0; i < N; i++) { const from = far[i] / k, w = i === N - 1 ? 1320 - from : Math.min(1320 - from, (far[i + 1] - far[i]) / k + 2.5); g.save(); g.imageSmoothingQuality = 'high'; g.translate(P[i].x, P[i].y); g.rotate(Math.atan2(P[i + 1].y - P[i].y, P[i + 1].x - P[i].x)); g.drawImage(im, from, 0, w, 78, 0, -48.7 * k, w * k, 78 * k); g.restore(); }
}
function flight() { // 날아가는 동안: 떨어질 자리로 조여 드는 물결 · 물 위를 달려가는 그림자 · 찌 뒤의 바람결
  const p = pos(bob.X, bob.D), u = bob.u, w = p.s * mix(1, 0.2, u * u); g.strokeStyle = `rgba(240,250,248,${0.3 + 0.6 * u})`; g.lineWidth = 2 + u; g.beginPath(); g.ellipse(p.x, p.y, w, w * 0.5, 0, 0, 7); g.stroke();
  g.fillStyle = `rgba(6,26,38,${0.1 + 0.26 * u})`; g.beginPath(); g.ellipse(bob.gx, bob.gy, bob.gs * 0.2, bob.gs * 0.08, 0, 0, 7); g.fill();
  g.lineCap = 'round'; for (let n = 1; n < trail.length; n++) { const a = trail[n - 1], b = trail[n], v = n / trail.length; g.strokeStyle = `rgba(255,255,255,${0.5 * v * v})`; g.lineWidth = 13 * b.k * v; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
}
function drawLine(a, b, t, loose) {
  const hot = clamp((t - 0.45) / 0.45, 0, 1), col = hot < 0.5 ? [255, mix(250, 214, hot * 2), mix(235, 90, hot * 2)] : [255, mix(214, 74, hot * 2 - 1), mix(90, 52, hot * 2 - 1)], sag = loose * (1 - t) * Math.min(120, Math.abs(b.y - a.y) * 0.5), j = t > 0.66 ? Math.sin(now * 90) * (t - 0.66) * 11 : 0;
  g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2 + j, (a.y + b.y) / 2 + sag + j, b.x, b.y); g.strokeStyle = 'rgba(20,40,50,.35)'; g.lineWidth = 3.4 + hot; g.stroke(); g.strokeStyle = `rgb(${col.map(Math.round)})`; g.lineWidth = 1.6 + hot * 1.6; g.stroke();
}
// 찌 그림 110×425: 꼭대기 고리 y 16 · 물에 잠기는 선(놋쇠 띠 아랫변) y 268 · 물 아래는 비쳐 보이게
function floatPic(x, y, k, rot) { const im = pic('props/fish-float.webp'), K = 54 * k / 252; if (!ready(im)) return; g.translate(x, y); g.rotate(rot); g.imageSmoothingQuality = 'high'; g.drawImage(im, -55 * K, -268 * K, 110 * K, 425 * K); }
function drawAir(x, y, k, rot) { g.save(); floatPic(x, y, k, rot); g.restore(); return { x: x + Math.sin(rot) * 54 * k, y: y - Math.cos(rot) * 54 * k }; }
function drawBob() {
  const p = pos(bob.X, bob.D), k = clamp(p.s / 52, 0.6, 1.5), y = p.y + (bob.dip * 10 + bob.drop + bob.sunk * 44) * k + Math.sin(now * 2.2) * 1.2, rot = Math.sin(now * 1.7) * 0.06 + bob.dip * 0.16 + bob.tilt, surf = p.y + 2 * k;
  const put = (y0, y1, a) => { g.save(); g.beginPath(); g.rect(p.x - 90 * k, y0, 180 * k, y1 - y0); g.clip(); g.globalAlpha = a; floatPic(p.x, y, k, rot); g.restore(); };
  put(surf, H, 0.3); put(-50, surf, 1); g.strokeStyle = 'rgba(232,250,250,.7)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(p.x, surf, 12 * k, 3.6 * k, 0, 0, 7); g.stroke();
  return { x: p.x + Math.sin(rot) * 54 * k, y: Math.min(y - 54 * k * Math.cos(rot), p.y + 2), under: clamp(bob.sunk, 0, 1) };
}
function drawWater() {
  const a = g.createLinearGradient(0, hy, 0, H); [0, 0.28, 0.7, 1].forEach((at, n) => a.addColorStop(at, WATER[time][n])); g.fillStyle = a; g.fillRect(0, hy, W, H - hy);
  if (mirror) { const rh = Math.min(hy, (H - hy) * 0.55); g.globalAlpha = 1; for (let y = 0; y < rh; y += 3) { const u = y / rh; g.globalAlpha = 0.62 * (1 - u) ** 1.25; const off = Math.sin(y * 0.16 - now * 1.9) * (0.6 + 7 * u) + Math.sin(y * 0.043 + now * 0.8) * 5 * u; g.drawImage(mirror, 0, (y / rh) * hy * R, W * R, (3.4 / rh) * hy * R, off, hy + 8 + y, W, 3.4); } g.globalAlpha = 1; }
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const D = 1 + (i * 37 % 46) / 46 * 26, X = ((i * 2.39 + now * 0.12 * (i % 2 ? 1 : -1)) % 16 + 16) % 16 - 8, p = pos(X, D), tw = 0.5 + 0.5 * Math.sin(now * 1.3 + i * 1.7), w = p.s * (0.3 + 0.5 * tw); g.strokeStyle = `rgba(214,240,236,${0.05 + 0.16 * tw})`; g.lineWidth = Math.max(1, p.s * 0.028); g.beginPath(); g.moveTo(p.x - w, p.y); g.quadraticCurveTo(p.x, p.y - p.s * 0.05, p.x + w, p.y); g.stroke(); }
}
// 겨누기: 마우스 자리(가고 싶은 곳)와 낚싯대에서 그리로 가는 길. 누르는 동안엔 고리가 그 길을 따라 나아가고, 놓으면 고리 자리로 날아감
// 금빛은 거기 떨어지면 물고기가 볼 자리, 빨강은 놀라 달아날 자리 (날아가는 동안 물고기가 갈 만큼을 미리 셈)
function aimRing() {
  const load = game.phase === 'fly', wish = target(), t = load ? bob : wish, hit = Math.abs(Math.log(t.D / wish.D)) < 0.09, late = (load ? 0 : Math.max(0, Math.log(t.D / CAST.near) / Math.log(CAST.far / CAST.near)) * CAST.time) + LET + 0.42 + 0.025 * t.D;
  const near = fish.filter((f) => f.mood === 'swim').map((f) => { const X = f.X + Math.cos(f.a) * f.v * late, D = f.D + Math.sin(f.a) * f.v * late, to = Math.atan2(t.D - D, t.X - X) - f.a; return { f: { ...f, X, D }, d: Math.hypot(t.X - X, t.D - D), off: Math.abs(Math.atan2(Math.sin(to), Math.cos(to))) }; }), bad = near.some((n) => scares(n.f, t.X, t.D)), good = !bad && near.some((n) => n.d < seeAt(n.f) && n.off < 1.15), col = bad ? '255,112,84' : good ? '255,222,110' : '240,250,248';
  const X0 = (rodBase().x - W / 2) / U, way = (D) => pos(X0 + (wish.X - X0) * D / wish.D, D); g.setLineDash([3, 13]); g.lineCap = 'round'; g.lineWidth = 3.4; g.strokeStyle = `rgba(240,250,248,${load ? 0.55 : 0.3})`; g.beginPath(); for (let n = 0; n <= 12; n++) { const p = way(mix(1.6, load ? CAST.far : wish.D, n / 12)); if (n) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } g.stroke(); g.setLineDash([]);
  if (load) { const p = pos(wish.X, wish.D), w = Math.max(p.s, 46); g.strokeStyle = `rgba(255,255,255,${hit ? 0.95 : 0.5})`; g.lineWidth = 2.4; for (const [a, c] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.beginPath(); g.moveTo(p.x + a * w * 0.34, p.y + c * w * 0.18); g.lineTo(p.x + a * w * 0.56, p.y + c * w * 0.3); g.stroke(); } }
  const p = pos(t.X, t.D), w = Math.max(p.s, 40) * (load && hit ? 1.12 : 1); g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = load ? 4 : 3; g.beginPath(); g.ellipse(p.x, p.y, SCARE * w * 0.8, SCARE * w * 0.42, 0, 0, 7); g.stroke(); g.fillStyle = `rgba(${col},${load ? 0.3 : 0.16})`; g.fill();
  if (!load) { g.setLineDash([9, 9]); g.lineDashOffset = -now * 14; g.lineWidth = 2; g.strokeStyle = `rgba(${col},.45)`; g.beginPath(); g.ellipse(p.x, p.y, SCARE * w * 1.25, SCARE * w * 0.66, 0, 0, 7); g.stroke(); g.setLineDash([]); } else label(`${Math.round(t.D - 1.6)}m`, p.x, p.y - w * 0.5 - 22, 24, '#fff3c4');
  g.fillStyle = `rgba(${col},1)`; g.beginPath(); g.ellipse(p.x, p.y, 4, 2.6, 0, 0, 7); g.fill();
}
const reelAt = () => { const r = clamp(H * 0.128, 84, 120); return { r, x: W - r - 24, y: H - r * 1.03 - 20 }; };
function drawReel() { // 오른쪽 아래 릴: 바퀴와 손잡이는 감고 푸는 대로 돌고, 둘레 타일은 줄이 버티는 만큼 켜짐
  const { x, y, r } = reelAt(), t = clamp(war.tension, 0, 1), A = Math.PI * 0.75, Z = Math.PI * 1.5, tip = A + Z * Math.max(0.012, t), ring = pic('props/fish-gauge.webp'), wheel = pic('props/fish-wheel.webp'), crank = pic('props/fish-crank.webp');
  const disc = (dx, dy, R, col) => { g.fillStyle = col; g.beginPath(); g.arc(x + dx, y + dy, R, 0, 7); g.fill(); }, band = (from, to, col) => { g.strokeStyle = col; g.beginPath(); g.arc(x, y, r * 0.785, from, to); g.stroke(); };
  disc(1, 6, r, 'rgba(12,34,44,.3)'); disc(0, 0, r * 0.62, '#2e1a0b');
  g.save(); g.translate(x, y); g.rotate(spin); if (ready(wheel)) { const k = r * 0.61 / 207; g.drawImage(wheel, -210 * k, -210 * k, 420 * k, 420 * k); } if (ready(crank)) { const k = r * 0.46 / 261; g.drawImage(crank, -40 * k, -57.4 * k, 360 * k, 116 * k); } g.restore(); // 손잡이 그림: 축 (40, 57.4) · 축에서 알까지 261
  if (ready(ring)) { const k = r / 276; g.drawImage(ring, -280.2 * k + x, -280.2 * k + y, 560 * k, 568 * k); }
  g.lineCap = 'butt'; g.lineWidth = r * 0.2; band(tip, A + Z, 'rgba(36,20,9,.5)'); g.save(); g.globalCompositeOperation = 'lighter'; band(A, tip, t > 0.75 && Math.sin(now * 26) > 0 ? 'rgba(255,170,130,.5)' : 'rgba(255,236,170,.14)'); g.restore();
  g.save(); g.translate(x, y); g.rotate(tip); g.fillStyle = '#fff3d0'; g.strokeStyle = '#4a2c14'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(r * 0.655, -r * 0.032, r * 0.26, r * 0.064, 3); g.fill(); g.stroke(); g.restore(); // 지금 어디까지 왔는지
  if (t > 0.75) label(word('끊어져요!'), x, y - r - 20, 24, '#ffb19e'); label(word('줄'), x, y + r * 0.865, r * 0.165, '#fff3d8', '#4a2c14');
}
function label(s, x, y, size, color = '#fff', edge = '#163542') { g.font = `400 ${size}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(5, size * 0.2); g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); }
const lipAt = (k, x, y, w, dir, r) => { const [u, v] = k.lip || [0.025, 0.5], a = (u - 0.5) * w, b = (v - 0.5) * k.ratio * w; return { x: x - dir * (a * Math.cos(r) - b * Math.sin(r)), y: y + a * Math.sin(r) + b * Math.cos(r) }; }; // 튀어 오른 그림에서 줄이 걸린 입
function flying(f) { // 물 위로 튀어 오른 모습은 그려진 물고기로
  const u = air.t / air.dur, p = pos(f.X, f.D), w = f.L * p.s * (air.big ? 1.45 : f.k.lord ? 1.05 : 1.25), h = Math.sin(Math.PI * u) * (90 + p.s * 1.6) * (air.big || 1), im = art(f.k); const r = mix(0.95, -0.95, u) + Math.sin(u * 22) * 0.1, cx = p.x + air.dir * (u - 0.5) * p.s * 1.6; g.save(); g.translate(cx, p.y - h); g.scale(-air.dir, 1); g.rotate(r); g.imageSmoothingQuality = 'high'; g.drawImage(im, -w / 2, -w * f.k.ratio / 2, w, w * f.k.ratio); g.restore(); if (Math.random() < 0.5) drops.push({ x: p.x + rnd(-w, w) * 0.3, y: p.y - h, vx: rnd(-40, 40), vy: 40, r: rnd(1.5, 3.5), t: 0, floor: p.y }); return lipAt(f.k, cx, p.y - h, w, air.dir, r);
}
let cue = null, now = 0, last = performance.now(), flies = Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), p: rnd(0, 9) }));
function frame(ms) {
  if (!on) return;
  let dt = Math.min(0.05, (ms - last) / 1000); last = ms; if (slow > 0) { slow -= dt; dt *= 0.35; } if (hush) { now += dt * 0.4; hushStep(dt); fx(dt); } else step(dt); draw(); guide(); showNote(); lordShow(dt); raf = requestAnimationFrame(frame);
}
function step(dt) {
  now += dt; game.t += dt; for (const f of fish) swim(f, dt); fish = fish.filter((f) => !f.gone); if (game.phase === 'aim') { if (!drill) stock(); else if (!fish.length) fish = [drillFish()]; }
  bob.dip = Math.max(0, bob.dip - dt * 5); shake = Math.max(0, shake - dt * 22);
  rodStep(dt); hangStep(dt); if (game.phase === 'wait') { bob.spin += (-bob.tilt * 90 - bob.spin * 5) * dt; bob.tilt += bob.spin * dt; floatUp(dt); } camStep(dt);
  if (game.phase === 'fly') { flyStep(dt); if (bob.from && bob.u >= 1) { Object.assign(bob, { tilt: bob.rot, spin: 0 }); go('wait'); plunge(); if (bob.D > 6 && !drill && thrown() < 3) keep(THROW, thrown() + 1); const p = pos(bob.X, bob.D); let scared = 0; for (const f of fish) if (f.mood === 'swim' && scares(f, bob.X, bob.D)) { flee(f); scared++; } if (scared) { shout('첨벙! 놀라 달아났어요', p.x, p.y - 84, 32, '#ffd9c9', 2); if (drill || know.nib < 2) shout('조금 더 앞쪽에 던져요', p.x, p.y - 42, 26, '#fff3c4', 2); if (drill) { go('back'); game.rest = 2; } } } }
  if (game.phase === 'wait') { if (!fish.some((f) => ['come', 'nibble', 'bite'].includes(f.mood))) { const see = fish.filter((f) => f.mood === 'swim').map((f) => { const d = Math.hypot(bob.X - f.X, bob.D - f.D), to = Math.atan2(bob.D - f.D, bob.X - f.X), off = Math.abs(Math.atan2(Math.sin(to - f.a), Math.cos(to - f.a))); return { f, d, ok: d < seeAt(f) && off < 1.15 }; }).filter((o) => o.ok).sort((a, b) => a.d - b.d)[0]; if (see) { see.f.mood = 'come'; if (!know.nib && !drill) tip('눈치챘어요. 가만히…'); } else if (drill && game.t > 1.1 && !fish.some((f) => f.mood === 'come')) { const p = pos(bob.X, bob.D); shout('여긴 물고기가 못 봐요', p.x, p.y - 84, 32, '#ffd9c9', 2); shout(drill.goal && bob.D < drill.goal.D - 1 ? '조금 더 오래 눌러요' : '머리가 향한 쪽에 던져요', p.x, p.y - 42, 26, '#fff3c4', 2); go('back'); game.rest = 1.6; } else if (!know.nib && game.t > 1.5) tip('여긴 안 보나 봐요. 누르면 찌를 거둬요'); } }
  lordStep(dt); if (game.phase === 'fight') fightStep(dt); else lift += (0 - lift) * dt * 5;
  if (game.phase === 'back' && game.t > (game.rest || 0.75)) { game.rest = 0.75; go('aim'); if (!drill) aimTip(); } if (game.phase === 'over' && game.t > 3.2) finish(); if (game.phase === 'land' && game.t > (prey.k.lord ? 2.8 : 0.95)) { if (drill) endDrill(true); else show(prey); }
  if (drill) drillWatch(dt); fx(dt);
}
function guide() { // 지금 띄울 안내 한 장
  if (hush) { const p = hush.at(); return coach(hush, p.x, p.y); } if (cue && war && prey) { const p = overPrey(); return coach(cue, p.x, p.y); } if (drill && game.phase === 'aim' && drill.mark) return coach({ say: '물고기가 가는 쪽 앞에 던져요', need: 'hold', act: '노란 데를 꾹 눌러요' }, drill.mark.x, drill.mark.y); if (drill && game.phase === 'wait' && fish.some((f) => f.mood === 'come')) { const p = overBob(); return coach({ say: '물고기가 찌를 봤어요', need: 'wait' }, p.x, p.y); } if (drill?.done.line && game.phase === 'fight' && !war.act && war.stun <= 0 && !hold) { const p = overPrey(); return coach({ say: '잠잠할 땐 계속 감아요', need: 'hold' }, p.x, p.y); } coach(null);
}
function fx(dt) {
  for (const r of ripples) r.t += dt; ripples = ripples.filter((r) => r.t < 1.3); for (const b of bubbles) b.t += dt; bubbles = bubbles.filter((b) => b.t < (b.kind === 'mud' ? 1.5 : 0.6)); for (const d of drops) { d.t += dt; d.vy += 1050 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } drops = drops.filter((d) => d.t < 1.4 && !(d.vy > 0 && d.y > d.floor)); for (const f of floats) f.t += dt; floats = floats.filter((f) => f.t < f.life);
}
function glory(x, y, e) { // 👑 물의 주인 뒤로 퍼지는 금빛
  const r = Math.max(W, H) * 0.75; g.save(); g.fillStyle = `rgba(6,20,34,${0.45 * e})`; g.fillRect(-20, -20, W + 40, H + 40); g.translate(x, y); g.globalCompositeOperation = 'lighter'; const c = g.createRadialGradient(0, 0, 0, 0, 0, r); c.addColorStop(0, `rgba(255,226,160,${0.34 * e})`); c.addColorStop(0.45, `rgba(255,206,130,${0.13 * e})`); c.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = c; g.fillRect(-r, -r, r * 2, r * 2); g.rotate(now * 0.12); for (let n = 0; n < 12; n++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(r, -r * 0.09); g.lineTo(r, r * 0.09); g.fill(); } g.restore();
}
function snowfall() { for (let n = 0; n < 46; n++) { const s = 0.5 + (n * 37 % 50) / 50, x = ((n * 97.3 + now * (9 + 14 * s) + Math.sin(now * 0.8 + n) * 16) % (W + 40)) - 20, y = (n * 61.7 + now * (26 + 44 * s)) % (H + 20) - 10; g.fillStyle = `rgba(255,255,255,${0.35 + 0.45 * s})`; g.beginPath(); g.arc(x, y, 1 + 1.9 * s, 0, 7); g.fill(); } }
function draw() {
  if (!bg) paintShore(); g.setTransform(R, 0, 0, R, 0, 0); const sx = shake ? rnd(-1, 1) * shake * 0.5 : 0, sy = shake ? rnd(-1, 1) * shake * 0.4 : 0; g.translate(sx, sy); if (cam.z > 1.001) { g.translate(cam.x, cam.y); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y); }
  drawWater(); if (bg) g.drawImage(bg, 0, 0, W, hy + 14);
  if (time === 'night' && sky.season !== 'winter') for (const f of flies) { const x = (f.x + Math.sin(now * 0.11 + f.p) * 0.05) * W, y = hy * (0.62 + 0.42 * f.y) + Math.sin(now * 0.7 + f.p * 3) * 12, a = 0.5 + 0.5 * Math.sin(now * 1.6 + f.p * 5); g.fillStyle = `rgba(255,240,150,${0.12 * a})`; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = `rgba(255,248,190,${0.9 * a})`; g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); }
  for (const b of bubbles) if (b.kind === 'mud') { const p = pos(b.X, b.D), u = b.t / 1.5; g.fillStyle = `rgba(74,66,46,${0.3 * (1 - u)})`; g.beginPath(); g.ellipse(p.x, p.y, b.r * (0.7 + u) * p.s / 46, b.r * 0.5 * (0.7 + u) * p.s / 46, 0, 0, 7); g.fill(); }
  for (const f of [...fish].sort((a, b) => b.D - a.D)) if (!(f === prey && (air || game.phase === 'land'))) shadow(f);
  if (sky.season === 'winter') drawIce(); // 얼음은 물 위에 떠 있으니 물고기 그림자보다 나중에
  for (const r of ripples) if (r.foam && r.t < 0.5) { const p = pos(r.X, r.D), u = r.t / 0.5, w = r.r * p.s * (0.35 + 0.75 * Math.sqrt(u)); g.fillStyle = `rgba(236,250,248,${0.62 * (1 - u) ** 1.4})`; g.beginPath(); g.ellipse(p.x, p.y, w, w * 0.42, 0, 0, 7); g.fill(); }
  for (const r of ripples) if (r.t > 0 && !r.foam) { const p = pos(r.X, r.D), u = r.t / 1.3, w = r.r * p.s * (0.25 + 1.1 * u); g.strokeStyle = `rgba(226,246,244,${0.75 * (1 - u) ** 1.5})`; g.lineWidth = Math.max(1, 2.6 * (1 - u)); g.beginPath(); g.ellipse(p.x, p.y, w, w * 0.45, 0, 0, 7); g.stroke(); }
  for (const b of bubbles) if (b.kind === 'air') { const p = pos(b.X, b.D), u = b.t / 0.6; g.strokeStyle = `rgba(236,252,250,${0.95 * (1 - u)})`; g.lineWidth = 1.8; g.beginPath(); g.arc(p.x, p.y - u * 5, b.r * (0.5 + u * 0.6), 0, 7); g.stroke(); }
  if ((game.phase === 'aim' || game.phase === 'fly' && !bob.from) && $('veil').hidden) { aimRing(); if (drill) drill.mark = game.phase === 'aim' ? aimGuide() : null; if (game.phase === 'fly' && drill?.goal) { const p = pos(drill.goal.X, drill.goal.D); g.strokeStyle = '#ffd65c'; g.lineWidth = 4; g.beginPath(); g.ellipse(p.x, p.y, p.s * 0.95, p.s * 0.48, 0, 0, 7); g.stroke(); } }
  if (game.phase === 'fly' && bob.from) flight();
  const t = rodTip(); let end = null;
  if (game.phase === 'fight') { const mouth = air ? flying(prey) : prey.lip; drawLine(t, mouth, war.tension, war.act?.phase === 'go' && hold ? 0 : hold ? 0.15 : 0.7); if (!air) { g.strokeStyle = 'rgba(232,248,246,.75)'; g.lineWidth = 2; g.beginPath(); g.ellipse(mouth.x, mouth.y, 8 + Math.sin(now * 14) * 2, 4, 0, 0, 7); g.stroke(); } const p = pos(prey.X, prey.D), big = prey.k.lord; label(`${Math.max(0, prey.D - 1.6).toFixed(0)}m`, p.x - (big ? Math.abs(Math.sin(prey.a)) * (p.s * 1.3 + 34) : p.s * 0.55 + 34), Math.min(H - 40, p.y + (big ? Math.abs(Math.cos(prey.a)) * (p.s * 0.9 + 24) : 6)), 24); }
  else if (game.phase === 'land') { const lord = prey.k.lord, u = clamp(game.t / (lord ? 1.5 : 0.8), 0, 1), e = 1 - (1 - u) ** 2, p = pos(prey.X, prey.D), x = mix(p.x, W / 2, e), y = mix(p.y, H * 0.46, e) - Math.sin(Math.PI * u) * H * 0.16, w = mix(prey.L * p.s * (lord ? 0.9 : 1.1), lord ? Math.min(1000, W * 0.8, H * 0.8 / prey.k.ratio) : Math.min(460, W * 0.6), e), im = art(prey.k), r = mix(0.9, 0, e) + Math.sin(game.t * (lord ? 12 : 26)) * (lord ? 0.05 : 0.09); if (lord) glory(x, y, e); g.save(); g.translate(x, y); g.scale(-1, 1); g.rotate(r); g.imageSmoothingQuality = 'high'; g.drawImage(im, -w / 2, -w * prey.k.ratio / 2, w, w * prey.k.ratio); g.restore(); drawLine(t, lipAt(prey.k, x, y, w, 1, r), 0.3, 0.1); if (Math.random() < 0.7) drops.push({ x: x + rnd(-w, w) * 0.4, y: y + 20, vx: rnd(-30, 30), vy: 30, r: rnd(2, 4), t: 0, floor: H }); }
  else if (game.phase === 'wait') { end = drawBob(); drawLine(t, end, 0.05 + bob.sunk * 0.3, bob.sunk ? 0.25 : 1 - 0.95 * Math.exp(-3.2 * game.t) * Math.cos(6.5 * game.t)); } else if (game.phase === 'fly' && bob.from) { end = drawAir(bob.ax, bob.ay, bob.ak, bob.rot); drawLine(t, end, 0.1, mix(-0.8, 0.05, bob.u)); } else if (hang) { end = drawAir(hang.x, hang.y, hang.k, toTip(hang, t)); drawLine(t, end, 0.1, 0); }
  flex.last = t; for (const o of blur) { g.globalAlpha = 0.16; drawRod(o); } g.globalAlpha = 1;
  drawRod(t);
  g.fillStyle = 'rgba(232,250,248,.92)'; for (const d of drops) { g.beginPath(); g.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.15, 0, 0, 7); g.fill(); }
  const reeds = pic('props/reeds.webp'); if (sky.season === 'winter') snowfall(); else if (ready(reeds)) { const h = Math.min(300, H * 0.34); g.save(); g.translate(-h * 0.24, H - h * 0.8); g.rotate(Math.sin(now * 0.7) * 0.012); g.drawImage(reeds, 0, 0, h, h); g.restore(); }
  if (hush && !hush.gauge) dimAround(); if (war && game.phase === 'fight') drawReel(); if (hush?.gauge) dimAround(); if (hush?.bob) lens();
  for (const f of floats) { const u = f.t, a = clamp((f.life - u) / 0.4, 0, 1), k = u < 0.18 ? 0.5 + 0.5 * (u / 0.18) * 1.15 : 1; g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(clamp(f.x, 190, W - 190), clamp(f.y - u * 16, 60, H - 90)); g.scale(k, k); label(f.text, 0, 0, f.size, f.color); g.restore(); }
}
cv.addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY }; }); cv.addEventListener('pointerdown', (e) => { if (e.button > 0) return; mouse = { x: e.clientX, y: e.clientY }; press(); }); for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { hold = grip = false; });
const isKey = (e) => e.code === 'Space' || e.code === 'Enter';
document.addEventListener('keydown', (e) => { if (!on) return; e.stopImmediatePropagation(); if (e.key === 'Escape') { if (!esc) return close(); const back = esc; esc = null; $('veil').hidden = true; return back(); } if (!isKey(e)) return; e.preventDefault(); if (e.repeat) return; if (sage.talking) return sage.next(); const b = $('veil').hidden ? null : $('veil').querySelector('.fb-btns button'); if (b) b.click(); else press(); }, true); // 낚시하는 동안 농장 단축키는 쉼
document.addEventListener('keyup', (e) => { if (on && isKey(e)) { e.stopImmediatePropagation(); hold = grip = false; } }, true);
$('home').onclick = () => close(); $('log').onclick = () => openLog(() => { go('aim'); aimTip(); }); $('drill').onclick = () => (drill ? endDrill(false) : startDrill()); $('note').onclick = () => fold(!$('note').classList.contains('fold'));
function open() {
  if (on) return; on = true; el.hidden = false; onOpen(); sky = look(); const w = sky.when || {}; time = w.night ? 'night' : w.morning ? 'morning' : w.evening ? 'evening' : 'day'; snow = null; fit(); fold(!!keep(FOLD));
  fish = []; ripples = []; drops = []; floats = []; bubbles = []; war = prey = air = hush = drill = cue = hang = null; flex.base = null; game.cast = 0; hold = false; $('veil').hidden = true; coach(null); tip(''); call = null; met = false; grip = false; trail = []; blur = []; cam.z = 1; rowKey = plateKey = ''; $('lord').hidden = $('row').hidden = true; el.classList.remove('lord'); for (const n of ['gauge', 'wheel', 'crank', 'float', 'rod']) pic(`props/fish-${n}.webp`); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame);
  sage.off(); const met0 = keep(MET), hi = (list, then) => sage.meet(list).then((ok) => { if (!ok) return; keep(MET, '1'); keep(DAY, today()); then?.(); }); greet = false;
  if (!keep(TAUGHT)) { game.size = game.bait = 0; game.bag = []; if (met0) return startDrill(); fish = [drillFish()]; hud(); $('bait').hidden = true; go('end'); hi(MEET, startDrill); return; }
  greet = !!met0 && keep(DAY) !== today(); begin(); if (!met0 && !lordIn()) hi(HELLO); daily(); const got = box().got || 0, was = Math.min(got, +keep(GOT) || 0); keep(GOT, got); if (got > was && game.bait) tip(word('Claude 가 일하는 동안 미끼가 {n}개 모였어요', { n: got - was })); // 모르는 새 모인 미끼는 까닭을 말해 줌
}
function close() { if (!on) return; if (war && !drill) act({ type: 'fishLose' }).catch(() => {}); /* 싸우다 나가면 그 미끼는 쓴 것 */ on = false; sage.off(); war = prey = null; el.hidden = true; cancelAnimationFrame(raf); bg = mirror = null; onClose(); }
return { open, close, get on() { return on; }, refresh() { if (on) hud(); } };
}
