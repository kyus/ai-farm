// 🧑‍🌾 원정을 이끄는 클로드 농사꾼: 야영지에서 누구를 데려갈지 고르고, 길에선 펫들 뒤를 따라 달리고, 싸울 땐 뒤에서 깃발 단 쇠스랑을 흔들며 응원함.
// 그림은 농장 일꾼(assets/sprites3d/farmer-*). 화면·시간은 부르는 쪽 것을 빌려 씀 (adventure.js · battle.js · lobby.js)
import { INK, TAU, clamp, E } from './stage-kit.js';
import { drawMount, mountFrame, seatAt, riderTop, REAR_MS } from './mount.js';

const src = (f) => `/assets/sprites3d/farmer-${f}.webp`;
const CELL = { 'pull-right': [360, 174, 349], 'fall-right': [480, 194, 356] }; // 그림 너비 · 몸 가운데 x · 발바닥 y (나머지는 240 · 120 · 366, 높이는 모두 372)
export const KEEPER_ART = ['right-0', 'right-1', 'left-0', 'left-1', 'down-0', 'down-1', 'pull-right-0', 'pull-right-1', 'fall-right-0'].map(src);
export const keeperSpot = (n) => [[352, 484], [236, 482], [132, 480], [150, 464]][clamp(n, 1, 4) - 1]; // 펫 n 마리의 뒤 (길과 전투가 같은 자리)

const RIDE_K = .9 / .43; // 말을 타면 농부는 10% 작게 (안장이 보이게) · 말은 농부에 맞춘 크기

export function createKeeper(c, kit, art, { x = 0, y = 0, h = 150, now = () => 0 } = {}) {
  const k = { x, y, h, ox: 0, z: 0, run: 0, face: 1, flag: true, mood: '', word: '', hide: false, ride: '', trot: false, calm: false }; // ride: 타고 있는 동물 (MOUNTS) · trot: 달릴 때도 걷는 걸음으로 · calm: 짧은 기쁨엔 말이 앞발을 안 듦 (전투)
  let reared = -1, from = 0, until = 0, said = -9999, saidMs = 0, seatY = null, seatT = 0;
  const steed = () => k.h / 247 * RIDE_K; k.tall = () => (k.ride ? riderTop(steed()) : k.h * 1.06); k.mouth = () => (k.ride ? riderTop(steed()) - k.h * .4 : k.h * .62); // 발바닥에서 머리 끝 · 입까지
  // mood: cheer 폴짝폴짝 응원 · joy 만세 · gasp 화들짝 · think 두리번 (야영지)
  k.act = (mood, ms = 1200) => { k.mood = mood; from = now(); until = from + ms; };
  k.say = (text, ms = 1500) => { k.word = text; said = now(); saidMs = ms; };
  k.cheer = (text, ms = 1200) => { k.act('cheer', ms); if (text) k.say(text, ms + 300); };
  k.joy = (text, ms = 1300) => { k.act('joy', ms); if (text) k.say(text, ms + 300); };
  k.gasp = (text, ms = 1000) => { k.act('gasp', ms); if (text) k.say(text, ms + 400); };
  k.quiet = (ms) => now() - said > saidMs + ms; // 마지막 말이 끝나고 ms 가 지났는지
  // 등에 멘 쇠스랑. 길을 떠나면(k.flag) 발바닥 도장이 찍힌 깃발을 매닮 · drop: 화들짝 놀라 떨어뜨린 정도 (0~1)
  function fork(n, wild, drop, face = k.face) {
    c.save(); c.scale(face < 0 ? -1 : 1, 1); c.translate(-46 - drop * 34, -56 + drop * 40); c.rotate(-.24 + Math.sin(n / (wild ? 85 : 520)) * (wild ? .34 : .05) * (1 - drop) - drop * 1.02); c.lineCap = c.lineJoin = 'round';
    const pole = () => { c.beginPath(); c.moveTo(0, 44); c.lineTo(0, -196); }, head = () => { c.beginPath(); c.moveTo(-25, -262); c.lineTo(-25, -228); c.quadraticCurveTo(-25, -210, 0, -210); c.quadraticCurveTo(25, -210, 25, -228); c.lineTo(25, -262); c.moveTo(0, -268); c.lineTo(0, -194); };
    for (const [w, col] of [[13, INK], [6.5, '#c98d4e']]) { c.strokeStyle = col; c.lineWidth = w; pole(); c.stroke(); } for (const [w, col] of [[14, INK], [7, '#c3ced8']]) { c.strokeStyle = col; c.lineWidth = w; head(); c.stroke(); }
    c.strokeStyle = '#f4f9ff'; c.lineWidth = 2.4; c.beginPath(); for (const x of [-26, -1, 24]) { c.moveTo(x, -258); c.lineTo(x, -234); } c.stroke();
    if (k.flag) banner(n, wild); c.restore();
  }
  function banner(n, wild) {
    const wave = (t) => Math.sin(n / (wild ? 70 : 240) - t * 4) * 9 * t, L = 82, top = -186, lo = -120; c.beginPath(); c.moveTo(0, top); for (let i = 1; i <= 8; i++) c.lineTo(-L * i / 8, top + 8 * i / 8 + wave(i / 8)); c.lineTo(-L * .8, (top + lo) / 2 + wave(.8)); for (let i = 8; i >= 0; i--) c.lineTo(-L * i / 8, lo - 8 * i / 8 + wave(i / 8)); c.closePath(); c.fillStyle = '#ffb23e'; c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.fill();
    c.translate(-34, (top + lo) / 2 + 2 + wave(.4)); c.scale(.86, .86); c.fillStyle = '#fff6dc'; c.beginPath(); c.ellipse(0, 7, 13, 10, 0, 0, TAU); c.fill(); for (const [a, b] of [[-15, -5], [-5.5, -13], [5.5, -13], [15, -5]]) { c.beginPath(); c.ellipse(a, b, 4.8, 6, a / 40, 0, TAU); c.fill(); }
  }
  // 🐴 말을 탄 모습: 달리면 말이 달리고, 크게 기쁘면 말이 앞발을 들며 히힝, 놀라면 말도 농부도 움찔
  function drawRide(n, live, t) {
    const p = steed(), ms = until - from, rear = live === 'joy' && ms >= (k.calm ? 3000 : 1100) && t < REAR_MS; let how = '', at = n, pose = 'sit', up = 0, lean = 0, jit = 0, f = 0;
    if (k.run) { how = k.trot ? 'walk' : 'run'; lean = k.trot ? 0 : .07; if (live === 'cheer' || live === 'joy') pose = 'cheer'; }
    else if (rear) { how = 'rear'; at = t; pose = 'cheer'; if (reared !== from) { reared = from; k.onRear?.(); } }
    else if (live === 'cheer' || live === 'joy') { pose = 'cheer'; up = Math.abs(Math.sin(t / 118)) * (live === 'joy' ? 13 : 8); lean = Math.sin(t / 118) * .06; }
    else if (live === 'gasp') { pose = 'gasp'; f = t < 70 || t > ms - 90 ? 18 : 9; up = Math.sin(clamp(t / 180, 0, 1) * Math.PI) * 15; jit = Math.sin(n / 22) * 1.4; }
    else if (live === 'think') lean = Math.sin(t / 420) * .07;
    f ||= mountFrame(how, at); const y = seatAt(f)[2], dt = n - seatT; seatT = n; seatY = seatY == null || dt > 200 || dt < 0 ? y : seatY + (y - seatY) * (1 - Math.exp(-dt / 40)); const lag = clamp(y - seatY, -5, 8); // 말 등이 오르내리면 농부는 반 박자 늦게 따라감
    const X = k.x + k.ox + jit, wild = live === 'cheer' || live === 'joy', drop = live === 'gasp' ? E.out(clamp(t / 260, 0, 1)) : 0;
    c.save(); c.globalAlpha *= .42 * clamp(1 - k.z / 260, .4, 1); c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(X - 6 * p * k.face, k.y - 2, 82 * p, 13 * p, 0, 0, TAU); c.fill(); c.restore();
    drawMount(c, art, { pet: k.ride, x: X, y: k.y - k.z, k: p, face: k.face, frame: f, pose, up: up + lag, lean, behind: () => fork(n, wild, drop, 1) }); const mx = X - 15 * p * k.face, my = k.y - k.z; if (k.late) k.word2 = () => talk(n, mx, my); else talk(n, mx, my);
  }
  k.draw = () => {
    if (k.hide) return; if (k.ride) { const n = now(); return drawRide(n, n < until ? k.mood : '', n - from); } const n = now(), t = n - from, live = n < until ? k.mood : '', back = k.face < 0, side = back ? 'left' : 'right';
    let f = `${side}-0`, up = k.z, tilt = 0, sx = 1, sy = 1 + Math.sin(n / 430) * .018;
    if (k.run) { f = `${side}-${Math.floor(n / 110) % 2}`; up += Math.abs(Math.sin(n / 78)) * 9; tilt = .05 * k.face; }
    else if (live === 'cheer') { f = `pull-right-${Math.floor(t / 130) % 2}`; up += Math.abs(Math.sin(t / 118)) * 22; tilt = .16 + Math.sin(t / 118) * .05; }
    else if (live === 'joy') { f = `down-${Math.floor(t / 150) % 2}`; const q = Math.abs(Math.sin(t / 150)); up += q * 38; sy = 1 + q * .05; sx = 1 - q * .04; tilt = Math.sin(t / 150) * .08; }
    else if (live === 'gasp') { f = 'fall-right-0'; const q = clamp(t / 160, 0, 1); up += Math.sin(q * Math.PI) * 34; tilt = -.62; sx = sy = .9 + E.back(q) * .1; if (t > 160) k.jit = Math.sin(n / 22) * 1.6; }
    else if (live === 'think') { f = ['left-0', 'down-0', 'left-1', 'down-0'][Math.floor(t / 620) % 4]; }
    if (live !== 'gasp') k.jit = 0;
    const [w, cx, foot] = CELL[f.replace(/-\d$/, '')] || [240, 120, f.startsWith('down') ? 358 : 366], img = art[src(f)], q = k.h / 247, X = k.x + k.ox + (k.jit || 0);
    c.save(); c.globalAlpha *= .42 * clamp(1 - up / 260, .4, 1); c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(X, k.y - 2, k.h * .34, k.h * .075, 0, 0, TAU); c.fill(); c.restore();
    if (img) { c.save(); c.translate(X, k.y - up); c.scale(q, q); fork(n, live === 'cheer' || live === 'joy', live === 'gasp' ? E.out(clamp(t / 260, 0, 1)) : 0); c.translate(0, -120); c.rotate(tilt); c.translate(0, 120); c.scale(sx, sy); c.drawImage(img, -cx, -foot, w, 372); c.restore(); }
    if (k.late) k.word2 = () => talk(n, X, k.y - up); else talk(n, X, k.y - up); // late: 말풍선만 나중에 그림 (펼친 판에 안 가리게)
  };
  function talk(n, X, Y) { // 머리 위 말풍선 (등에 멘 쇠스랑을 안 가리게 앞쪽으로)
    const t = n - said; if (!k.word || t > saidMs) return; const z = E.back(clamp(t / 200, 0, 1)) * (t > saidMs - 160 ? clamp((saidMs - t) / 160, 0, 1) : 1); if (z <= 0) return;
    c.save(); c.font = "24px 'Jua', 'Apple SD Gothic Neo', sans-serif"; const w = c.measureText(k.word).width + 34, y = Y - k.tall() - 34, x = clamp(X + (k.face < 0 || k.late ? -1 : 1) * Math.max(0, w / 2 - 34), w / 2 + 14, 1266 - w / 2); c.translate(X, y + 34); c.scale(z, z); c.translate(-X, -y - 34);
    c.lineJoin = 'round'; c.fillStyle = '#fffaf0'; c.strokeStyle = INK; c.lineWidth = 8; const body = () => { c.beginPath(); c.roundRect(x - w / 2, y - 22, w, 44, 18); }, tail = () => { c.beginPath(); c.moveTo(X - 9, y + 18); c.lineTo(X + 2, y + 34); c.lineTo(X + 12, y + 18); }; body(); c.stroke(); tail(); c.stroke(); body(); c.fill(); tail(); c.fill(); kit.text(k.word, x, y + 1, 24, { fill: '#4a2b12', stroke: 'rgba(0,0,0,0)', lw: .01 }); c.restore();
  }
  return k;
}
