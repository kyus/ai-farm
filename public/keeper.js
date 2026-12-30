// 🧑‍🌾 원정을 이끄는 클로드 농사꾼: 야영지에서 누구를 데려갈지 고르고, 길에선 펫들 뒤를 따라 달리고, 싸울 땐 뒤에서 깃발 단 쇠스랑을 흔들며 응원함.
// 그림은 농장 일꾼(assets/sprites3d/farmer-*). 화면·시간은 부르는 쪽 것을 빌려 씀 (adventure.js · battle.js · lobby.js)
import { INK, TAU, clamp, E } from './stage-kit.js';

const src = (f) => `/assets/sprites3d/farmer-${f}.webp`;
const CELL = { 'pull-right': [360, 174, 349], 'fall-right': [480, 194, 356] }; // 그림 너비 · 몸 가운데 x · 발바닥 y (나머지는 240 · 120 · 366, 높이는 모두 372)
export const KEEPER_ART = ['right-0', 'right-1', 'left-0', 'left-1', 'down-0', 'down-1', 'pull-right-0', 'pull-right-1', 'fall-right-0'].map(src);
export const keeperSpot = (n) => [[352, 484], [236, 482], [132, 480], [150, 464]][clamp(n, 1, 4) - 1]; // 펫 n 마리의 뒤 (길과 전투가 같은 자리)

export function createKeeper(c, kit, art, { x = 0, y = 0, h = 150, now = () => 0 } = {}) {
  const k = { x, y, h, ox: 0, z: 0, run: 0, face: 1, flag: true, mood: '', word: '', hide: false };
  let from = 0, until = 0, said = -9999, saidMs = 0;
  // mood: cheer 폴짝폴짝 응원 · joy 만세 · gasp 화들짝 · think 두리번 (야영지)
  k.act = (mood, ms = 1200) => { k.mood = mood; from = now(); until = from + ms; };
  k.say = (text, ms = 1500) => { k.word = text; said = now(); saidMs = ms; };
  k.cheer = (text, ms = 1200) => { k.act('cheer', ms); if (text) k.say(text, ms + 300); };
  k.joy = (text, ms = 1300) => { k.act('joy', ms); if (text) k.say(text, ms + 300); };
  k.gasp = (text, ms = 1000) => { k.act('gasp', ms); if (text) k.say(text, ms + 400); };
  k.quiet = (ms) => now() - said > saidMs + ms; // 마지막 말이 끝나고 ms 가 지났는지
  // 등에 멘 쇠스랑. 길을 떠나면(k.flag) 발바닥 도장이 찍힌 깃발을 매닮 · drop: 화들짝 놀라 떨어뜨린 정도 (0~1)
  function fork(n, wild, drop) {
    c.save(); c.scale(k.face < 0 ? -1 : 1, 1); c.translate(-46 - drop * 34, -56 + drop * 40); c.rotate(-.24 + Math.sin(n / (wild ? 85 : 520)) * (wild ? .34 : .05) * (1 - drop) - drop * 1.02); c.lineCap = c.lineJoin = 'round';
    const pole = () => { c.beginPath(); c.moveTo(0, 44); c.lineTo(0, -196); }, head = () => { c.beginPath(); c.moveTo(-25, -262); c.lineTo(-25, -228); c.quadraticCurveTo(-25, -210, 0, -210); c.quadraticCurveTo(25, -210, 25, -228); c.lineTo(25, -262); c.moveTo(0, -268); c.lineTo(0, -194); };
    for (const [w, col] of [[13, INK], [6.5, '#c98d4e']]) { c.strokeStyle = col; c.lineWidth = w; pole(); c.stroke(); } for (const [w, col] of [[14, INK], [7, '#c3ced8']]) { c.strokeStyle = col; c.lineWidth = w; head(); c.stroke(); }
    c.strokeStyle = '#f4f9ff'; c.lineWidth = 2.4; c.beginPath(); for (const x of [-26, -1, 24]) { c.moveTo(x, -258); c.lineTo(x, -234); } c.stroke();
    if (k.flag) banner(n, wild); c.restore();
  }
  function banner(n, wild) {
    const wave = (t) => Math.sin(n / (wild ? 70 : 240) - t * 4) * 9 * t, L = 82, top = -186, lo = -120; c.beginPath(); c.moveTo(0, top); for (let i = 1; i <= 8; i++) c.lineTo(-L * i / 8, top + 8 * i / 8 + wave(i / 8)); c.lineTo(-L * .8, (top + lo) / 2 + wave(.8)); for (let i = 8; i >= 0; i--) c.lineTo(-L * i / 8, lo - 8 * i / 8 + wave(i / 8)); c.closePath(); c.fillStyle = '#ffb23e'; c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.fill();
    c.translate(-34, (top + lo) / 2 + 2 + wave(.4)); c.scale(.86, .86); c.fillStyle = '#fff6dc'; c.beginPath(); c.ellipse(0, 7, 13, 10, 0, 0, TAU); c.fill(); for (const [a, b] of [[-15, -5], [-5.5, -13], [5.5, -13], [15, -5]]) { c.beginPath(); c.ellipse(a, b, 4.8, 6, a / 40, 0, TAU); c.fill(); }
  }
  k.draw = () => {
    if (k.hide) return; const n = now(), t = n - from, live = n < until ? k.mood : '', back = k.face < 0, side = back ? 'left' : 'right';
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
    c.save(); c.font = "24px 'Jua', 'Apple SD Gothic Neo', sans-serif"; const w = c.measureText(k.word).width + 34, y = Y - k.h * 1.06 - 34, x = clamp(X + (k.face < 0 || k.late ? -1 : 1) * Math.max(0, w / 2 - 34), w / 2 + 14, 1266 - w / 2); c.translate(X, y + 34); c.scale(z, z); c.translate(-X, -y - 34);
    c.lineJoin = 'round'; c.fillStyle = '#fffaf0'; c.strokeStyle = INK; c.lineWidth = 8; const body = () => { c.beginPath(); c.roundRect(x - w / 2, y - 22, w, 44, 18); }, tail = () => { c.beginPath(); c.moveTo(X - 9, y + 18); c.lineTo(X + 2, y + 34); c.lineTo(X + 12, y + 18); }; body(); c.stroke(); tail(); c.stroke(); body(); c.fill(); tail(); c.fill(); kit.text(k.word, x, y + 1, 24, { fill: '#4a2b12', stroke: 'rgba(0,0,0,0)', lw: .01 }); c.restore();
  }
  return k;
}
