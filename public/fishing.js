// 🎣 낚시 화면 (fishing.html). 노리기 → 속이기 → 힘겨루기(fish-fight.js) → 건져 올리기. 아직 농장에서 들어오는 문이 없고, 농장 저장도 건드리지 않음 (기록은 이 브라우저에만)
import { TripSfx } from './sfx.js';
import { Fight, KINDS } from './fish-fight.js';
const $ = (id) => document.getElementById(id), cv = $('lake'), g = cv.getContext('2d'), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const sfx = new TripSfx(); sfx.volume = 0.9;
const art = (src) => { const i = new Image(); i.src = `/assets/${src}`; return i; };
const IMG = { shore: art('sky/summer.webp'), reeds: art('props/reeds.webp'), crucian: art('props/ice-fish-crucian.webp'), rainbow: art('props/ice-fish-rainbow.webp'), catfish: art('props/ice-fish-catfish.webp') };
const BAITS = 5, SCARE = 1.15, SEE = 3.4, K = 11;
const snd = {
  cast() { sfx.play(0, (t) => sfx.sweep(t, { dur: 0.3, gain: 0.1, from: 700, to: 2600 })); },
  plop(k = 1) { sfx.play(0, (t) => { sfx.tone(t, { from: 520 * k, to: 190 * k, dur: 0.12, gain: 0.2 }); sfx.tone(t + 0.07, { from: 300 * k, to: 760 * k, dur: 0.08, gain: 0.1 }); sfx.hiss(t, { dur: 0.16, gain: 0.08, freq: 1500 }); }); },
  nib() { sfx.play(0, (t) => sfx.tone(t, { from: 840, to: 620, dur: 0.05, gain: 0.12 })); },
  gulp() { sfx.play(0, (t) => { sfx.tone(t, { from: 420, to: 90, dur: 0.26, gain: 0.36 }); sfx.hiss(t, { dur: 0.22, gain: 0.16, type: 'lowpass', freq: 900 }); }); },
  click(k) { sfx.play(0, (t) => { sfx.tone(t, { type: 'triangle', from: 1500 * k, to: 1000 * k, dur: 0.02, gain: 0.05 }); sfx.hiss(t, { dur: 0.012, gain: 0.05, type: 'highpass', freq: 3200 }); }); },
  creak(k) { sfx.play(0, (t) => sfx.tone(t, { type: 'sawtooth', from: 130 + 190 * k, to: 160 + 260 * k, dur: 0.09, gain: 0.035 + 0.035 * k, filter: { type: 'bandpass', freq: 900, q: 3 } })); },
  splash(k = 1) { sfx.play(0, (t) => { sfx.hiss(t, { dur: 0.5 * k, gain: 0.26, type: 'bandpass', freq: 1200, q: 0.5 }); sfx.hiss(t + 0.06, { dur: 0.7 * k, gain: 0.1, type: 'highpass', freq: 2600 }); sfx.tone(t, { from: 170, to: 60, dur: 0.18, gain: 0.22 }); }); },
  mud() { sfx.play(0, (t) => { sfx.tone(t, { from: 95, to: 48, dur: 0.5, gain: 0.34 }); sfx.hiss(t, { dur: 0.5, gain: 0.14, type: 'lowpass', freq: 420 }); }); },
};

// ---- 화면 좌표: X 옆(m) · D 내게서 먼 정도(m) → 물 위 한 점 ----
let W = 0, H = 0, R = 1, hy = 0, U = 0, bg = null, mirror = null;
const depth = (D) => K / (K + D), pos = (X, D) => { const s = depth(D); return { x: W / 2 + X * s * U, y: hy + (H * 1.04 - hy) * s, s: s * U }; };
const spot = (x, y) => { const s = clamp((y - hy) / (H * 1.04 - hy), 0.02, 1), D = K / s - K; return { X: (x - W / 2) / (s * U), D }; };
function fit() {
  R = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * R; cv.height = H * R; hy = Math.round(H * 0.34); U = Math.max(W / 11.5, 62); bg = mirror = null;
}
function paintShore() {
  if (!IMG.shore.complete || !IMG.shore.naturalWidth) return;
  const LOW = 1372, k = Math.max(W / 2523, hy / LOW), sh = Math.min(LOW, hy / k), sw = W / k, sx = (2523 - sw) * 0.6;
  bg = document.createElement('canvas'); bg.width = W * R; bg.height = (hy + 14) * R; const c = bg.getContext('2d'); c.scale(R, R);
  c.drawImage(IMG.shore, sx, LOW - sh, sw, sh, 0, 0, W, hy);
  const glow = c.createLinearGradient(0, 0, 0, hy); glow.addColorStop(0, 'rgba(70,80,150,.15)'); glow.addColorStop(1, 'rgba(255,190,150,.28)'); c.globalCompositeOperation = 'screen'; c.fillStyle = glow; c.fillRect(0, 0, W, hy); c.globalCompositeOperation = 'source-over';
  // 물가 둑: 풀밭이 물과 만나는 가장자리
  c.beginPath(); c.moveTo(0, hy + 14); c.lineTo(0, hy - 5); for (let x = 0; x <= W; x += 14) c.lineTo(x, hy - 3 + Math.sin(x * 0.021) * 3 + Math.sin(x * 0.083) * 1.6); c.lineTo(W, hy + 14); c.closePath(); c.fillStyle = '#3c3a2c'; c.fill();
  c.beginPath(); for (let x = 0; x <= W; x += 14) c.lineTo(x, hy - 5 + Math.sin(x * 0.021) * 3 + Math.sin(x * 0.083) * 1.6); c.strokeStyle = '#4f6b3a'; c.lineWidth = 5; c.stroke();
  for (let x = 30, n = 0; x < W; x += 60 + (n * 97) % 260, n++) { const h = 22 + (n * 17) % 26; if (IMG.reeds.complete) c.drawImage(IMG.reeds, x, hy - h + 7, h, h); }
  mirror = document.createElement('canvas'); mirror.width = W * R; mirror.height = hy * R; const m = mirror.getContext('2d'); m.scale(R, -R); m.translate(0, -hy); m.drawImage(bg, 0, 0, W * R, hy * R, 0, 0, W, hy);
}
addEventListener('resize', fit); fit();

// ---- 물고기 ----
let fish = [], ripples = [], drops = [], floats = [], bubbles = [];
const makeFish = (kind, edge) => { const k = KINDS[kind], q = Math.random(), side = Math.random() < 0.5 ? -1 : 1; return { kind, k, q, cm: +mix(k.cm[0], k.cm[1], q).toFixed(1), L: k.len * (0.78 + 0.5 * q), X: edge ? side * 8.5 : rnd(-4.5, 4.5), D: rnd(5, 14), a: edge ? (side < 0 ? 0 : Math.PI) : rnd(0, 6.28), v: k.swim, ph: rnd(0, 9), mood: 'swim', goal: null, beat: 1, dim: kind === 'catfish' ? 0.78 : 1, big: 1 }; };
const stock = () => { const want = { crucian: 2, rainbow: 2, catfish: 1 }; for (const [kind, n] of Object.entries(want)) while (fish.filter((f) => f.kind === kind && f.mood !== 'flee').length < n) fish.push(makeFish(kind, game.cast > 0)); };
const turn = (f, to, rate, dt) => { const d = Math.atan2(Math.sin(to - f.a), Math.cos(to - f.a)); f.a += clamp(d, -rate * dt, rate * dt); return Math.abs(d); };
function swim(f, dt) {
  f.fade = (f.fade ?? 1) + ((war && f !== prey ? 0.28 : 1) - (f.fade ?? 1)) * dt * 3;
  f.ph += dt * (3 + 5 * f.v) * f.beat;
  if (f.mood === 'swim') {
    if (f.drill && (!f.goal || Math.hypot(f.goal.X - f.X, f.goal.D - f.D) < 0.8)) f.goal = { X: f.X > 0 ? -3.6 : 3.6, D: 7.4 + Math.random() };
    if (!f.goal || Math.hypot(f.goal.X - f.X, f.goal.D - f.D) < 0.8) f.goal = war ? { X: rnd(-5, 5), D: rnd(11, 16) } : { X: rnd(-4.8, 4.8), D: f.kind === 'catfish' ? rnd(7, 14) : f.kind === 'rainbow' ? rnd(6, 13) : rnd(3.5, 9.5) };
    turn(f, Math.atan2(f.goal.D - f.D, f.goal.X - f.X), war ? 2.4 : 1.1, dt); f.v += (f.k.swim * (war ? 2 : 1) - f.v) * dt * 1.5;
  }
  if (f.mood === 'flee') { f.v = Math.max(1.2, f.v - dt * 2); if (Math.abs(f.X) > 11 || (f.left -= dt) < 0) f.gone = true; }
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
  } else if (f.mood === 'bite' && (f.next -= dt) <= 0) { bob.sunk = 0; flee(f); lose('미끼만 먹고 갔어요', '쑥 들어가면 바로 눌러요'); return; }
  if (f.mood !== 'hooked') { f.X += Math.cos(f.a) * f.v * dt; f.D = clamp(f.D + Math.sin(f.a) * f.v * dt, 2.6, 17); }
}
const flee = (f) => { f.mood = 'flee'; f.v = 5.5; f.left = 4; f.a = f.X < 0 ? Math.PI - rnd(-0.4, 0.4) : rnd(-0.4, 0.4); f.beat = 2; };
const ring = (X, D, r, wait = 0) => ripples.push({ X, D, r, t: -wait });
const tip = (s) => { if ($('hint').textContent !== s) $('hint').textContent = s; };
const shout = (text, x, y, size = 40, color = '#fff3c4', life = 1.5) => floats.push({ text, x, y, size, color, t: 0, life });
function spray(x, y, n, k = 1) { for (let i = 0; i < n; i++) drops.push({ x, y, vx: rnd(-170, 170) * k, vy: rnd(-420, -120) * k, r: rnd(1.5, 4.5) * k, t: 0, floor: y + rnd(-4, 10) }); }

// ---- 알려 주기: 마우스 그림 + 짧은 말. 연습에선 중요한 순간에 시간을 멈추고(hush) 맞게 할 때까지 기다림 ----
const MICE = { hold: '꾹 누르고 있기', free: '손 떼기', tap: '한 번 누르기', wait: '기다리기' };
const mouseArt = (need) => `<svg class="mouse ${need}" viewBox="0 0 44 60"><g style="transform-origin:14px 15px" class="wave"><circle cx="14" cy="15" r="20" fill="none" stroke="#ef6a2c" stroke-width="3"/></g><rect x="5" y="4" width="34" height="52" rx="17" fill="#fff6e2" stroke="#4a2c14" stroke-width="3"/><path class="btn" d="M22 5.5C12 5.5 6.5 12 6.5 21V26H22Z" stroke="#4a2c14" stroke-width="2.4"/><path d="M6 26H38M22 5V26" stroke="#4a2c14" stroke-width="2.4"/><g class="up"><path d="M14 -3V-17M7.5 -10.5L14 -17.5L20.5 -10.5" fill="none" stroke="#2f7fb8" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g><g class="bar"><circle cx="35" cy="48" r="11" fill="#6b7480" stroke="#4a2c14" stroke-width="2.4"/><path d="M31.8 43.5V52.5M38.2 43.5V52.5" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></svg>`;
const BODY = '<path d="M20 30C26 19 44 17 58 27L70 20C68 27 68 33 70 40L58 33C44 43 26 41 20 30Z" fill="#12303d"/>';
const PIC = { run: `<svg viewBox="0 0 110 60"><rect width="110" height="60" rx="10" fill="#3b8490"/>${BODY}<g fill="#eafaf8"><circle cx="80" cy="15" r="3.4"/><circle cx="90" cy="22" r="4.4"/><circle cx="84" cy="30" r="3"/><circle cx="92" cy="38" r="3.8"/><circle cx="80" cy="45" r="3"/><circle cx="100" cy="30" r="2.6"/></g></svg>`, jump: `<svg viewBox="0 0 110 60"><rect width="110" height="60" rx="10" fill="#3b8490"/>${BODY}<g fill="none" stroke="#eafaf8" stroke-width="2.4"><ellipse cx="45" cy="31" rx="38" ry="20" opacity=".55"/><circle cx="34" cy="21" r="6"/><circle cx="48" cy="33" r="7.5"/><circle cx="58" cy="18" r="4.5"/><circle cx="31" cy="38" r="4"/><circle cx="63" cy="36" r="3.4"/></g></svg>`, dive: `<svg viewBox="0 0 110 60"><rect width="110" height="60" rx="10" fill="#3b8490"/><g fill="#6d5a36" opacity=".8"><ellipse cx="30" cy="40" rx="24" ry="11"/><ellipse cx="62" cy="42" rx="27" ry="11"/><ellipse cx="46" cy="25" rx="27" ry="12" opacity=".7"/><ellipse cx="82" cy="31" rx="15" ry="8" opacity=".6"/></g><g transform="translate(11 7) scale(.76)">${BODY}</g></svg>` };
const SIGN = { run: ['꼬리로 물을 차면 달아나요', 'free', '달아나기'], jump: ['거품이 올라오면 튀어 올라요', 'free', '튀어 오르기'], dive: ['흙탕물이 번지면 파고들어요', 'hold', '파고들기'] };
const tells = (names) => `<div class="tells">${Object.entries(SIGN).map(([k, [, need, name]]) => `<div class="tell" data-k="${k}">${PIC[k]}${names ? `<span>${name}</span>` : ''}<span class="pill ${need}">${need === 'hold' ? '꾹 당기기' : '손 떼기'}</span></div>`).join('')}</div>`;
let coachKey = '', hush = null, drill = null;
function coach(c, x, y) { // c: { say, need } 또는 없음
  const el = $('coach'); if (!c) { if (coachKey) { el.hidden = true; coachKey = ''; } return; }
  const key = c.say + c.need; if (key !== coachKey) { coachKey = key; el.innerHTML = `${mouseArt(c.need)}<div class="say">${c.say}<br><span class="pill ${c.need}">${c.act || MICE[c.need]}</span></div>`; el.hidden = false; }
  const w = el.offsetWidth / 2 + 12, h = el.offsetHeight; el.classList.toggle('side', !!c.side); el.style.left = `${clamp(x, w, W - w)}px`; el.style.top = `${clamp(y, h + 74, H - 14)}px`;
}
const stop = (o) => { hush = { t: 0, min: 1, ...o }; };
const nope = () => { const el = $('coach'); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); };
function showNote() { const on = game.phase === 'fight' && !drill, el = $('note'); if (el.hidden === on) el.hidden = !on; if (on) { const k = war?.act && know[war.act.kind] < 4 ? war.act.kind : ''; for (const r of el.querySelectorAll('.tell')) r.classList.toggle('on', r.dataset.k === k); } }
function fold(v) { $('note').classList.toggle('fold', v); $('note').innerHTML = `<b>몸짓 쪽지</b>${tells()}`; try { localStorage.setItem('farm-fish-fold', v ? '1' : ''); } catch { /* 기억 못 해도 됨 */ } }
function startDrill() { // 🎓 연습: 붕어 한 마리로 던지기 → 참기 → 채기 → 감기 → 몸짓 셋. 미끼를 안 쓰고, 틀려도 놓치지 않음
  drill = { done: {} }; war = prey = null; hush = null; air = null; fish = [drillFish()]; $('veil').hidden = true; $('drill').textContent = '건너뛰기'; tip(''); go('aim');
}
const drillFish = () => Object.assign(makeFish('crucian'), { q: 0.5, cm: 25, L: KINDS.crucian.len * 1.05, X: -3.6, D: 7.4, a: 0, drill: true });
function endDrill(won) {
  drill = hush = war = prey = air = null; hold = false; fish = []; coach(null); $('drill').textContent = '연습하기'; try { localStorage.setItem('farm-fish-taught', '1'); } catch { /* 기억 못 하면 다음에 또 연습 */ }
  for (const k of ['run', 'jump', 'dive']) know[k] = won ? 1 : 0; know.nib = won ? 2 : 0; know.fight = 1; stock();
  if (!won) { $('veil').hidden = true; go('aim'); aimTip(); return; }
  go('card'); $('veil').innerHTML = `<div class="card done"><h2>이제 혼자서도 할 수 있어요</h2>${tells(true)}<button class="sign">낚시하러 가기</button></div>`; $('veil').hidden = false; sfx.bless(); $('veil').querySelector('button').onclick = () => { $('veil').hidden = true; go('aim'); aimTip(); };
}
const overPrey = () => { const p = pos(prey.X, prey.D); return { x: p.x, y: p.y - p.s * 0.9 - 34 - (air ? 150 : 0) }; }, overBob = () => { const p = pos(bob.X, bob.D); return { x: p.x, y: p.y - 54 }; };
// 연습 중에 지금 멈출 때인지. 한 번 알려 준 것도 거꾸로 하면 다시 멈춤
function drillWatch(dt) {
  const d = drill.done, a = war?.act;
  if (game.phase !== 'fight' || hush) return;
  if (!d.reel) { if (war.time > 0.15) { d.reel = 1; stop({ say: '걸렸어요! 누르고 있으면 감겨요', need: 'hold', at: overPrey, hole: prey, min: 1.2 }); } return; }
  if (!d.line && hold && war.tension > 0.4) { d.line = 1; return stop({ say: '여기가 빨개지면 줄이 끊어져요', act: '손 떼면 내려가요', need: 'wait', min: 2.6, at: () => ({ x: W - 210, y: H - 220 }), gauge: true, side: true }); }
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
  const h = hush, k = clamp(h.t / 0.25, 0, 1) * 0.5; let x, y, r; if (h.gauge) { x = W - clamp(H * 0.075, 48, 66) - 46; y = H - clamp(H * 0.075, 48, 66) - 50; r = 120; } else { const p = h.hole ? pos(h.hole.X, h.hole.D) : pos(bob.X, bob.D); x = p.x; y = p.y; r = Math.max(110, p.s * 1.9); }
  const s = g.createRadialGradient(x, y, r * 0.75, x, y, r * 1.5); s.addColorStop(0, 'rgba(8,20,32,0)'); s.addColorStop(1, `rgba(8,20,32,${k})`); g.fillStyle = s; g.fillRect(-20, -20, W + 40, H + 40);
}
function lens() { // 돋보기: 찌가 작아서 크게 보여 줌
  const p = pos(bob.X, bob.D), r = clamp(H * 0.11, 74, 104), x = clamp(p.x - r * 2.1, r + 12, W - r - 12), y = clamp(p.y + r * 0.5, r + 80, H - r - 12), z = 2.6, sw = r * 2 / z; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.drawImage(cv, (p.x - sw / 2) * R, (p.y - 12 - sw / 2) * R, sw * R, sw * R, x - r, y - r, r * 2, r * 2); g.restore(); g.lineWidth = 9; g.strokeStyle = '#4a2c14'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#d9a467'; g.stroke();
}
function aimGuide() { // 연습 첫걸음: 물고기 앞 "여기"
  const f = fish[0]; if (!f || f.mood !== 'swim') return null; const X = clamp(f.X + Math.cos(f.a) * 2.3, -5.4, 5.4), p = pos(X, f.D + Math.sin(f.a) * 2.3), b = 0.5 + 0.5 * Math.sin(now * 5); g.strokeStyle = `rgba(255,214,92,${0.55 + 0.4 * b})`; g.lineWidth = 4; for (const k of [0.55, 0.95 + 0.25 * b]) { g.beginPath(); g.ellipse(p.x, p.y, p.s * k, p.s * k * 0.5, 0, 0, 7); g.stroke(); } const y = p.y - 16 - 9 * b; g.fillStyle = '#ffd65c'; g.strokeStyle = '#4a2c14'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x - 15, y - 19); g.lineTo(p.x - 6, y - 19); g.lineTo(p.x - 6, y - 36); g.lineTo(p.x + 6, y - 36); g.lineTo(p.x + 6, y - 19); g.lineTo(p.x + 15, y - 19); g.closePath(); g.stroke(); g.fill(); return { x: p.x, y: p.y - 76 };
}

// ---- 한 판 ----
const know = { nib: 0, run: 0, jump: 0, dive: 0 }, best = (() => { try { return JSON.parse(localStorage.getItem('farm-fish-best')) || {}; } catch { return {}; } })();
const game = { phase: 'aim', bait: BAITS, cast: 0, bag: [], t: 0 }; let bob = { X: 0, D: 8, dip: 0, sunk: 0, h: 0 }, mouse = { x: innerWidth * 0.5, y: innerHeight * 0.66, over: false }, hold = false, war = null, prey = null, lift = 0, shake = 0, slow = 0, air = null, spin = 0, tick = 0;
const go = (p) => { game.phase = p; game.t = 0; document.body.classList.toggle('pull', p === 'fight'); };
function hud() {
  $('bait').innerHTML = `미끼 ${Array.from({ length: BAITS }, (_, k) => `<i class="${k < game.bait ? '' : 'gone'}"></i>`).join('')}`;
  $('bag').hidden = !game.bag.length; $('bag').innerHTML = `바구니${game.bag.map((c) => `<div><img src="/assets/props/ice-fish-${c.kind}.webp" alt="">${c.cm}cm</div>`).join('')}`;
}
function aimTip() { tip(game.cast ? '' : '물고기가 가는 쪽 앞에 찌를 던져요'); }
function lose(text, why = '') { const p = pos(bob.X, bob.D); shout(text, p.x, p.y - 84, 34, '#ffd9c9', 2.3); if (why) shout(why, p.x, p.y - 40, 27, '#fff3c4', 2.3); game.bait--; hud(); war = prey = null; bob.sunk = 0; go(game.bait > 0 ? 'back' : 'over'); game.rest = why ? 1.7 : 0.75; tip(''); }
function press() {
  sfx.ensure();
  if (hush && hush.need !== 'hold' && hush.need !== 'free') { if (hush.need === 'tap') { hush = null; const f = fish.find((o) => o.mood === 'bite'); if (f) hook(f); } else { if (game.phase === 'fight') hold = true; else nope(); } return; }
  if (game.phase === 'aim') {
    const s = target(); Object.assign(bob, { from: { ...rodTip() }, X: s.X, D: s.D, dip: 0, sunk: 0 }); snd.cast(); go('fly'); tip('');
  } else if (game.phase === 'wait') {
    const f = fish.find((o) => o.mood === 'bite' || o.mood === 'nibble' || o.mood === 'come');
    if (f?.mood === 'bite') hook(f);
    else if (drill && f) nope();
    else if (f && f.mood === 'nibble') { flee(f); const p = pos(bob.X, bob.D); shout('앗, 너무 빨랐어요', p.x, p.y - 84, 34, '#ffd9c9', 2); shout('톡톡일 땐 참아요', p.x, p.y - 40, 27, '#fff3c4', 2); game.rest = 1.3; snd.splash(0.5); go('back'); tip(''); }
    else { if (f) f.mood = 'swim'; go('back'); tip(''); }
  } else if (game.phase === 'fight') hold = true;
}
const target = () => { const s = spot(mouse.x, Math.max(mouse.y, hy + 20)); return { X: clamp(s.X, -5.6, 5.6), D: clamp(s.D, 2.6, 15.5) }; };
function hook(f) {
  know.nib++; game.cast++; prey = f; f.mood = 'hooked'; f.beat = 1.6; war = drill ? new Fight(f.kind, f.q, 9.5, Math.random, { plan: ['run', 'jump', 'dive'], last: [], gap: [1.5, 1.5], tell: 0.8, drill: 3 }) : new Fight(f.kind, f.q, Math.max(6, f.D)); if (drill) war.wait = 2.4; hold = true; cue = null; for (const o of fish) o.goal = null; slow = 0.35; shake = 7; const p = pos(f.X, f.D); if (!drill) shout('걸렸다!', p.x, p.y - 80, 56); spray(p.x, p.y, 16); snd.splash(0.6); go('fight'); tip(know.fight || drill ? '' : '꾹 누르면 감고, 놓으면 풀려요'); know.fight = (know.fight || 0) + 1;
}
const WHY = { run: ['달아날 때 당겨서 줄이 끊어졌어요', '꼬리로 물을 차면 손을 떼요'], jump: ['튀어 오를 때 당겨서 줄이 끊어졌어요', '거품이 올라오면 손을 떼요'], dive: ['줄이 빨갛게 팽팽해서 끊어졌어요', '빨개지기 전에 잠깐씩 손을 떼요'] };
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
  const ev = war.step(dt, hold), f = prey, a = war.act, p = pos(f.X, f.D);
  f.D += (war.d - f.D) * Math.min(1, dt * 7);
  const wantX = a?.kind === 'run' ? ((f.side ||= f.X > -1.2 ? -1 : 1) > 0 ? 1.4 : -4.4) : hold ? -1.1 + 0.5 * Math.sin(war.time * 1.3) : f.X + Math.sin(war.time * 1.9); f.X = clamp(f.X + clamp(wantX - f.X, -1, 1) * dt * (a?.phase === 'go' && a.kind === 'run' ? 4.2 : 0.9), -5.2, 5.2);
  const tired = war.stun > 0; f.beat = tired ? 0.35 : a ? 3.4 : hold ? 1.9 : 1.2; f.v = tired ? 0.3 : 0.9;
  const face = a?.kind === 'run' ? (f.side > 0 ? 0.55 : Math.PI - 0.55) : a?.kind === 'dive' ? Math.PI / 2 : hold || tired ? -Math.PI / 2 + Math.sin(war.time * (tired ? 1.5 : 5)) * (tired ? 0.25 : 0.55) : Math.PI / 2 + Math.sin(war.time * 2.2) * 0.9; turn(f, face, a ? 7 : 4, dt);
  const near = a?.kind === 'jump' && a.phase === 'tell' ? 1.28 : a?.kind === 'dive' ? 0.72 : 1, lit = a?.kind === 'jump' ? 1.35 : a?.kind === 'dive' ? 1.5 : 1; f.big += (near - f.big) * dt * 6; f.dim += (lit - f.dim) * dt * 6;
  if (ev === 'tell') { cue = know[a.kind] < 3 && !drill ? { say: SIGN[a.kind][0], need: SIGN[a.kind][1] } : null; tip(''); f.side = a.kind === 'run' ? (f.X > -1.2 ? -1 : 1) : f.side; if (a.kind === 'jump') snd.plop(0.8); if (a.kind === 'dive') snd.mud(); if (a.kind === 'run') snd.splash(0.35); }
  tellFx(dt); if (a) war.was = a.kind;
  if (ev === 'go' && a.kind === 'jump') { air = { t: 0, dur: 0.95, dir: f.X > 0 ? -1 : 1 }; spray(p.x, p.y, 34, 1.15); ring(f.X, f.D, 2); snd.splash(1); slow = 0.16; }
  if (ev === 'go') know[a.kind]++;
  if (air) { air.t += dt; if (air.t >= air.dur) { air = null; spray(p.x, p.y, 40, 1.2); ring(f.X, f.D, 2.4); ring(f.X, f.D, 1.6, 0.15); snd.splash(1.2); shake = 6; } }
  if (ev === 'stun') { if (!drill) shout((know.tired = (know.tired || 0) + 1) < 5 ? GOOD[war.was] : '지쳤다!', p.x, p.y - 66, 34, '#c8f59a'); cue = null; } if (ev === 'dug') { shout('놓아서 깊이 파고들었어요', p.x, p.y - 84, 32, '#ffd9c9', 2); if (know.dive < 5) shout('흙탕물이 번지면 꾹 당겨요', p.x, p.y - 42, 26, '#fff3c4', 2); tip(''); } if (!war.act) cue = null; if (war.time > 4) tip('');
  // 감기는 소리와 줄 우는 소리
  const rate = hold ? (tired ? 22 : 11) : a?.phase === 'go' && a.kind !== 'jump' ? 26 : 0; spin += dt * (hold ? (tired ? 15 : 8) : rate ? -16 : -0.8); if (rate && (tick += dt * rate) > 1) { tick = 0; snd.click(hold ? 1 : 0.7); } if (war.tension > 0.66 && Math.random() < dt * 14) snd.creak((war.tension - 0.66) * 3); if (war.tension > 0.72) shake = Math.max(shake, (war.tension - 0.72) * 12);
  lift += ((hold ? 1 : 0) - lift) * dt * 9;
  if (ev === 'snap') { sfx.snap(); shake = 12; flee(f); f.big = 1; air = null; lose(...(WHY[a?.kind] || WHY.dive)); } else if (ev === 'empty') { flee(f); air = null; lose('줄이 다 풀려 버렸어요', war.was === 'dive' ? '흙탕물이 번지면 꾹 당겨요' : '물고기가 잠잠할 땐 꾹 감아요'); }
  else if (ev === 'land') { go('land'); tip(''); spray(p.x, p.y, 50, 1.5); snd.splash(1.4); ring(f.X, f.D, 2.5); shake = 8; }
}
function show(f) { // 잰 길이 카드
  const old = best[f.kind] || 0, rec = f.cm > old, top = f.k.cm[1] > 60 ? 100 : 60; if (rec) { best[f.kind] = f.cm; try { localStorage.setItem('farm-fish-best', JSON.stringify(best)); } catch { /* 저장 못 해도 이번 판엔 남음 */ } }
  game.bag.push({ kind: f.kind, cm: f.cm }); game.bait--; fish = fish.filter((o) => o !== f); war = prey = null; hud(); go('card');
  const marks = Array.from({ length: 21 }, (_, k) => `<path d="M${k * 5} 0V${k % 5 ? 9 : 17}" stroke="#6e4422" stroke-width="${k % 5 ? 0.3 : 0.5}"/>`).join(''), nums = [0, 1, 2, 3, 4].map((k) => `<span style="position:absolute;bottom:2px;left:${k * 25}%;transform:translateX(${k === 0 ? '5px' : k === 4 ? '-115%' : '-50%'});font-size:15px;color:#6e4422">${top * k / 4}</span>`).join('');
  $('veil').innerHTML = `<div class="card"><h2>${f.k.name}</h2><div class="tape"><img src="/assets/props/ice-fish-${f.kind}.webp" style="width:${100 * f.cm / top}%" alt=""><svg viewBox="0 0 100 46" preserveAspectRatio="none"><rect width="100" height="46" fill="#f3d58c" stroke="#6e4422" stroke-width=".4"/>${marks}</svg>${nums}</div><div class="cm">0.0cm</div><div class="best"></div><button class="sign">${game.bait > 0 ? '다시 던지기' : '바구니 열기'}</button></div>`; $('veil').hidden = false; sfx.bless();
  const n = $('veil').querySelector('.cm'), t0 = performance.now(), run = (t) => { const u = Math.min(1, (t - t0) / 900); n.textContent = `${(f.cm * (1 - (1 - u) ** 3)).toFixed(1)}cm`; if (u < 1) return requestAnimationFrame(run); $('veil').querySelector('.best').textContent = old ? `지금까지 제일 큰 ${f.k.name} ${Math.max(old, f.cm)}cm` : ''; if (rec) { const s = document.createElement('div'); s.className = 'stamp'; s.textContent = old ? '새 기록!' : '처음 낚았다!'; $('veil').querySelector('.card').append(s); sfx.stamp(); } }; requestAnimationFrame(run);
  $('veil').querySelector('button').onclick = () => { $('veil').hidden = true; if (game.bait > 0) { go('aim'); aimTip(); } else finish(); };
}
function finish() {
  const all = [...game.bag].sort((a, b) => b.cm - a.cm); go('end');
  $('veil').innerHTML = `<div class="card"><h2>오늘의 바구니</h2>${all.length ? all.map((c) => `<div class="catch"><img src="/assets/props/ice-fish-${c.kind}.webp" alt=""><span>${KINDS[c.kind].name}</span><b style="font-weight:400;color:#c2571a">${c.cm}cm</b></div>`).join('') : '<p style="font-size:20px">텅 비었어요… 물고기가 한 수 위였네요</p>'}<button class="sign">한 판 더</button></div>`; $('veil').hidden = false;
  $('veil').querySelector('button').onclick = () => { $('veil').hidden = true; Object.assign(game, { bait: BAITS, bag: [] }); hud(); go('aim'); aimTip(); };
}

// ---- 그리기 ----
// 물고기 그림자: 등뼈를 물결치게 휘어 그림 (위에서 본 모양 — 종류마다 몸매가 다름)
const SHAPE = { crucian: (u) => Math.sin(Math.PI * Math.min(1, u * 1.12) ** 0.75) ** 0.85, rainbow: (u) => Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.03) ** 0.72) ** 0.8, catfish: (u) => (u < 0.22 ? Math.sqrt(u / 0.22) : (1 - (u - 0.22) / 0.84) ** 0.85) };
function shadow(f) {
  const p = pos(f.X, f.D), L = f.L * p.s * f.big, n = 16, wid = f.k.fat * L * 0.5, sq = 0.52, left = [], right = [], ca = Math.cos(f.a), sa = -Math.sin(f.a) * sq; let px = 0, py = 0, tx = 0, ty = 0;
  for (let i = 0; i <= n; i++) {
    const u = i / n, along = (0.5 - u) * L, sway = Math.sin(f.ph - u * 4.2) * L * 0.1 * u * u * (0.6 + Math.min(1.1, f.beat * 0.4)), w = Math.max(0.6, SHAPE[f.kind](u) * wid);
    const nx = Math.sin(f.a), ny = Math.cos(f.a) * sq, x = p.x + along * ca + sway * nx, y = p.y + along * sa + sway * ny; left.push([x + nx * w, y + ny * w]); right.push([x - nx * w, y - ny * w]); if (i === n - 1) { px = x; py = y; } tx = x; ty = y;
  }
  const dx = tx - px, dy = ty - py, m = Math.hypot(dx, dy) || 1, tl = L * 0.17, ux = dx / m, uy = dy / m, body = (grow) => { g.beginPath(); g.moveTo(...left[0]); for (const q of left) g.lineTo(q[0], q[1]); g.lineTo(tx + ux * tl - uy * tl * 0.6, ty + uy * tl + ux * tl * 0.5); g.lineTo(tx + ux * tl * 0.55, ty + uy * tl * 0.55); g.lineTo(tx + ux * tl + uy * tl * 0.6, ty + uy * tl - ux * tl * 0.5); for (const q of right.reverse()) g.lineTo(q[0], q[1]); right.reverse(); g.closePath(); g.lineJoin = 'round'; g.lineWidth = grow; };
  g.fillStyle = g.strokeStyle = `rgba(6,26,38,${clamp(0.17 * f.dim, 0, 0.5) * (f.fade ?? 1)})`; body(p.s * 0.16); g.stroke(); body(p.s * 0.07); g.stroke(); g.fillStyle = `rgba(6,26,38,${clamp(0.5 * f.dim, 0, 0.8) * (f.fade ?? 1)})`; g.fill();
  const fin = (u, len, back) => { const i = Math.round(u * n); for (const [s, e] of [[left[i], 1], [right[i], -1]]) { g.beginPath(); g.moveTo(...s); g.lineTo(s[0] + Math.sin(f.a) * e * len - ca * len * back, s[1] + Math.cos(f.a) * sq * e * len - sa * len * back); g.lineTo(s[0] - ca * len * 0.8, s[1] - sa * len * 0.8); g.fill(); } }; fin(0.3, L * 0.1, 0.9);
  if (f.kind === 'catfish') { g.lineWidth = Math.max(1, p.s * 0.03); g.strokeStyle = `rgba(6,26,38,${0.5 * (f.fade ?? 1)})`; for (const e of [1, -1]) { const s = left[0], nx = Math.sin(f.a) * e, ny = Math.cos(f.a) * sq * e; g.beginPath(); g.moveTo(...s); g.quadraticCurveTo(s[0] + ca * L * 0.12 + nx * L * 0.1, s[1] + sa * L * 0.12 + ny * L * 0.1, s[0] + ca * L * 0.05 + nx * L * (0.24 + 0.02 * Math.sin(f.ph)), s[1] + sa * L * 0.05 + ny * L * 0.24); g.stroke(); } }
  f.lip = { x: p.x + ca * L * 0.5, y: p.y + sa * L * 0.5 };
}
const rodBase = () => ({ x: W * 0.5 + Math.min(330, W * 0.23), y: H + 46 });
function rodTip() {
  const b = rodBase(), L = Math.min(H * 0.6, 560), t = war?.tension || 0, f = prey ? pos(prey.X, prey.D) : game.phase === 'wait' || game.phase === 'fly' ? pos(bob.X, bob.D) : { x: mouse.x, y: mouse.y }, lean = clamp((f.x - b.x) / W, -0.6, 0.4) * 0.75 - 0.1, wind = game.phase === 'fly' ? -0.5 * Math.cos(Math.min(1, game.t / 0.35) * Math.PI) - 0.1 : 0, u = prey ? 0.74 + 0.26 * lift : 0.86 + 0.14 * Math.max(0, wind), x = b.x + Math.sin(lean - wind * 0.25) * L * u, y = b.y - Math.cos(lean) * L * u;
  if (!prey) return { x, y: y + Math.sin(now * 1.4) * 2 }; const d = Math.hypot(f.x - x, f.y - y) || 1, k = L * 0.3 * t ** 0.8; return { x: x + (f.x - x) / d * k + (t > 0.7 ? rnd(-1, 1) * (t - 0.7) * 9 : 0), y: y + Math.max(0.25, (f.y - y) / d) * k, sx: x, sy: y };
}
function drawRod(tipAt) {
  const b = rodBase(), c = { x: mix(b.x, tipAt.sx ?? tipAt.x, 0.62), y: mix(b.y, tipAt.sy ?? tipAt.y, 0.62) }, at = (u) => ({ x: (1 - u) ** 2 * b.x + 2 * u * (1 - u) * c.x + u * u * tipAt.x, y: (1 - u) ** 2 * b.y + 2 * u * (1 - u) * c.y + u * u * tipAt.y }), thick = (u) => mix(15, 2.4, u ** 0.8); g.lineCap = 'round';
  for (const [col, add] of [['#3a2210', 5], ['#c08a48', 0]]) for (let i = 0; i < 26; i++) { const p = at(i / 26), q = at((i + 1) / 26); g.strokeStyle = col; g.lineWidth = thick(i / 26) + add * (1 - i / 40); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  for (let i = 0; i < 24; i++) { const p = at(i / 26), q = at((i + 1) / 26), w = thick(i / 26) * 0.24; g.strokeStyle = 'rgba(255,226,160,.75)'; g.lineWidth = Math.max(0.8, w); g.beginPath(); g.moveTo(p.x - w, p.y); g.lineTo(q.x - w, q.y); g.stroke(); }
  for (const u of [0.3, 0.44, 0.58, 0.7, 0.81, 0.9]) { const p = at(u), q = at(u + 0.02), a = Math.atan2(q.y - p.y, q.x - p.x), w = thick(u); g.save(); g.translate(p.x, p.y); g.rotate(a); g.fillStyle = '#7c2f22'; g.strokeStyle = '#3a2210'; g.lineWidth = 1.4; g.beginPath(); g.rect(-w * 0.3, -w * 0.62, Math.max(4, w * 0.6), w * 1.24); g.fill(); g.stroke(); g.strokeStyle = '#d8dde0'; g.lineWidth = 1.8; g.beginPath(); g.arc(0, -w * 0.62 - 3.2, 3.2, 0, 7); g.stroke(); g.restore(); }
}
function drawLine(a, b, t, loose) {
  const hot = clamp((t - 0.45) / 0.45, 0, 1), col = hot < 0.5 ? [255, mix(250, 214, hot * 2), mix(235, 90, hot * 2)] : [255, mix(214, 74, hot * 2 - 1), mix(90, 52, hot * 2 - 1)], sag = loose * (1 - t) * Math.min(120, Math.abs(b.y - a.y) * 0.5), j = t > 0.66 ? Math.sin(now * 90) * (t - 0.66) * 11 : 0;
  g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2 + j, (a.y + b.y) / 2 + sag + j, b.x, b.y); g.strokeStyle = 'rgba(20,40,50,.35)'; g.lineWidth = 3.4 + hot; g.stroke(); g.strokeStyle = `rgb(${col.map(Math.round)})`; g.lineWidth = 1.6 + hot * 1.6; g.stroke();
}
function drawBob() {
  const p = pos(bob.X, bob.D), k = clamp(p.s / 52, 0.6, 1.5), y = p.y - (bob.h || 0) + bob.dip * 7 * k + bob.sunk * 26 * k + Math.sin(now * 2.2) * 1.2, under = bob.h ? 0 : clamp(bob.sunk, 0, 1); g.save(); g.beginPath(); g.rect(0, 0, W, bob.h ? H : p.y + 5 * k); g.clip(); g.translate(p.x, y); g.rotate(Math.sin(now * 1.7) * 0.06 + bob.dip * 0.16); g.scale(k, k); g.lineWidth = 2.2; g.strokeStyle = '#3a2210';
  g.fillStyle = '#f7c64c'; g.beginPath(); g.rect(-1.8, -26, 3.6, 14); g.fill(); g.stroke(); g.fillStyle = '#e04a35'; g.beginPath(); g.ellipse(0, -5, 7.5, 10, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff6e2'; g.beginPath(); g.ellipse(0, -1, 7.2, 6.4, 0, 0, Math.PI); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-2.6, -9, 1.7, 3, 0.3, 0, 7); g.fill(); g.restore(); return { x: p.x, y: Math.min(y - 25 * k, p.y + 2), under };
}
function drawWater() {
  const a = g.createLinearGradient(0, hy, 0, H); a.addColorStop(0, '#5a6f8e'); a.addColorStop(0.28, '#3f8590'); a.addColorStop(0.7, '#2a6c7a'); a.addColorStop(1, '#194e60'); g.fillStyle = a; g.fillRect(0, hy, W, H - hy);
  if (mirror) { const rh = Math.min(hy, (H - hy) * 0.55); g.globalAlpha = 1; for (let y = 0; y < rh; y += 3) { const u = y / rh; g.globalAlpha = 0.62 * (1 - u) ** 1.25; const off = Math.sin(y * 0.16 - now * 1.9) * (0.6 + 7 * u) + Math.sin(y * 0.043 + now * 0.8) * 5 * u; g.drawImage(mirror, 0, (y / rh) * hy * R, W * R, (3.4 / rh) * hy * R, off, hy + 8 + y, W, 3.4); } g.globalAlpha = 1; }
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const D = 1 + (i * 37 % 46) / 46 * 26, X = ((i * 2.39 + now * 0.12 * (i % 2 ? 1 : -1)) % 16 + 16) % 16 - 8, p = pos(X, D), tw = 0.5 + 0.5 * Math.sin(now * 1.3 + i * 1.7), w = p.s * (0.3 + 0.5 * tw); g.strokeStyle = `rgba(214,240,236,${0.05 + 0.16 * tw})`; g.lineWidth = Math.max(1, p.s * 0.028); g.beginPath(); g.moveTo(p.x - w, p.y); g.quadraticCurveTo(p.x, p.y - p.s * 0.05, p.x + w, p.y); g.stroke(); }
}
function aimRing() {
  const t = target(), p = pos(t.X, t.D), near = fish.filter((f) => f.mood === 'swim').map((f) => ({ f, d: Math.hypot(t.X - f.X, t.D - f.D), off: Math.abs(Math.atan2(Math.sin(Math.atan2(t.D - f.D, t.X - f.X) - f.a), Math.cos(Math.atan2(t.D - f.D, t.X - f.X) - f.a))) })), bad = near.some((n) => n.d < SCARE), good = !bad && near.some((n) => n.d < SEE && n.off < 1.15), col = bad ? '255,112,84' : good ? '255,222,110' : '240,250,248';
  g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, p.y, SCARE * p.s * 0.8, SCARE * p.s * 0.42, 0, 0, 7); g.stroke(); g.fillStyle = `rgba(${col},.16)`; g.fill(); g.setLineDash([9, 9]); g.lineDashOffset = -now * 14; g.lineWidth = 2; g.strokeStyle = `rgba(${col},.45)`; g.beginPath(); g.ellipse(p.x, p.y, SCARE * p.s * 1.25, SCARE * p.s * 0.66, 0, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = `rgba(${col},1)`; g.beginPath(); g.ellipse(p.x, p.y, 4, 2.6, 0, 0, 7); g.fill();
}
function drawReel() { // 오른쪽 아래 릴: 바퀴는 감고 푸는 대로 돌고, 둘레는 줄이 버티는 힘
  const r = clamp(H * 0.075, 48, 66), x = W - r - 46, y = H - r - 50, t = war.tension, A = Math.PI * 0.75, Z = Math.PI * 1.5; g.lineCap = 'butt'; g.lineWidth = 26; g.strokeStyle = '#4a2c14'; g.beginPath(); g.arc(x, y, r + 19, A - 0.05, A + Z + 0.05); g.stroke(); g.lineWidth = 18; for (const [a, b, c] of [[0, 0.5, '#6f8f4a'], [0.5, 0.75, '#b98a2c'], [0.75, 1, '#a23b2c']]) { g.strokeStyle = c; g.beginPath(); g.arc(x, y, r + 19, A + Z * a, A + Z * b); g.stroke(); }
  g.strokeStyle = t < 0.5 ? '#c5ec7c' : t < 0.75 ? '#ffd24d' : Math.sin(now * 26) > 0 ? '#ff5a41' : '#ffb19e'; g.beginPath(); g.arc(x, y, r + 19, A, A + Z * clamp(t, 0.01, 1)); g.stroke();
  const wood = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 4, x, y, r); wood.addColorStop(0, '#dca868'); wood.addColorStop(1, '#8d5a2c'); g.fillStyle = wood; g.strokeStyle = '#4a2c14'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.save(); g.translate(x, y); g.rotate(spin); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillStyle = 'rgba(58,34,16,.6)'; g.beginPath(); g.arc(0, -r * 0.6, r * 0.17, 0, 7); g.fill(); } g.fillStyle = '#e8c48a'; g.strokeStyle = '#4a2c14'; g.lineWidth = 3; g.beginPath(); g.roundRect(-r * 0.12, -r * 0.1, r * 1.1, r * 0.2, 6); g.fill(); g.stroke(); g.fillStyle = '#c8362a'; g.beginPath(); g.arc(r * 0.92, 0, r * 0.19, 0, 7); g.fill(); g.stroke(); g.restore(); g.fillStyle = '#d8dde0'; g.beginPath(); g.arc(x, y, r * 0.17, 0, 7); g.fill(); g.stroke(); if (t > 0.75) label('끊어져요!', x, y - r - 46, 24, '#ffb19e'); label('줄', x, y + r + 32, 23);
}
function label(s, x, y, size, color = '#fff', edge = '#163542') { g.font = `400 ${size}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(5, size * 0.2); g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); }
function flying(f) { // 물 위로 튀어 오른 모습은 그려진 물고기로
  const u = air.t / air.dur, p = pos(f.X, f.D), w = f.L * p.s * 1.25, h = Math.sin(Math.PI * u) * (90 + p.s * 1.6), im = IMG[f.kind]; const r = mix(0.95, -0.95, u) + Math.sin(u * 22) * 0.1, cx = p.x + air.dir * (u - 0.5) * p.s * 1.6; g.save(); g.translate(cx, p.y - h); g.scale(-air.dir, 1); g.rotate(r); g.drawImage(im, -w / 2, -w * f.k.ratio / 2, w, w * f.k.ratio); g.restore(); if (Math.random() < 0.5) drops.push({ x: p.x + rnd(-w, w) * 0.3, y: p.y - h, vx: rnd(-40, 40), vy: 40, r: rnd(1.5, 3.5), t: 0, floor: p.y }); return { x: cx + air.dir * w * 0.475 * Math.cos(r), y: p.y - h - w * 0.475 * Math.sin(r) };
}
let cue = null, now = 0, last = performance.now(), flies = Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), p: rnd(0, 9) }));
function frame(ms) {
  let dt = Math.min(0.05, (ms - last) / 1000); last = ms; if (slow > 0) { slow -= dt; dt *= 0.35; } if (hush) { now += dt * 0.4; hushStep(dt); fx(dt); } else step(dt); draw(); guide(); showNote(); requestAnimationFrame(frame);
}
function step(dt) {
  now += dt; game.t += dt; for (const f of fish) swim(f, dt); fish = fish.filter((f) => !f.gone); if (game.phase === 'aim') { if (!drill) stock(); else if (!fish.length) fish = [drillFish()]; }
  bob.dip = Math.max(0, bob.dip - dt * 5); shake = Math.max(0, shake - dt * 22);
  if (game.phase === 'fly' && game.t > 0.18) { const u = Math.min(1, (game.t - 0.18) / 0.6); bob.h = Math.sin(Math.PI * u) * H * 0.16 + (1 - u) * 60; bob.u = u; if (u >= 1) { bob.h = 0; go('wait'); snd.plop(); ring(bob.X, bob.D, 0.9); const p = pos(bob.X, bob.D); spray(p.x, p.y, 9, 0.55); let scared = 0; for (const f of fish) if (f.mood === 'swim' && Math.hypot(bob.X - f.X, bob.D - f.D) < SCARE) { flee(f); scared++; } if (scared) { shout('첨벙! 놀라 달아났어요', p.x, p.y - 84, 32, '#ffd9c9', 2); if (drill || know.nib < 2) shout('조금 더 앞쪽에 던져요', p.x, p.y - 42, 26, '#fff3c4', 2); if (drill) { go('back'); game.rest = 2; } } } }
  if (game.phase === 'wait') { if (!fish.some((f) => ['come', 'nibble', 'bite'].includes(f.mood))) { const see = fish.filter((f) => f.mood === 'swim').map((f) => { const d = Math.hypot(bob.X - f.X, bob.D - f.D), to = Math.atan2(bob.D - f.D, bob.X - f.X), off = Math.abs(Math.atan2(Math.sin(to - f.a), Math.cos(to - f.a))); return { f, d, ok: d < SEE && off < 1.15 }; }).filter((o) => o.ok).sort((a, b) => a.d - b.d)[0]; if (see) { see.f.mood = 'come'; if (!know.nib && !drill) tip('눈치챘어요. 가만히…'); } else if (drill && game.t > 1.1 && !fish.some((f) => f.mood === 'come')) { const p = pos(bob.X, bob.D); shout('여긴 물고기가 못 봐요', p.x, p.y - 84, 32, '#ffd9c9', 2); shout('머리가 향한 쪽에 던져요', p.x, p.y - 42, 26, '#fff3c4', 2); go('back'); game.rest = 1.6; } else if (!know.nib && game.t > 1.5) tip('여긴 안 보나 봐요. 누르면 찌를 거둬요'); } }
  if (game.phase === 'fight') fightStep(dt); else lift += (0 - lift) * dt * 5;
  if (game.phase === 'back' && game.t > (game.rest || 0.75)) { game.rest = 0.75; go('aim'); if (!drill) aimTip(); } if (game.phase === 'over' && game.t > 2.2) finish(); if (game.phase === 'land' && game.t > 0.95) { if (drill) endDrill(true); else show(prey); }
  if (drill) drillWatch(dt); fx(dt);
}
function guide() { // 지금 띄울 안내 한 장
  if (hush) { const p = hush.at(); return coach(hush, p.x, p.y); } if (cue && war && prey) { const p = overPrey(); return coach(cue, p.x, p.y); } if (drill && game.phase === 'aim' && drill.mark) return coach({ say: '물고기가 가는 쪽 앞에 던져요', need: 'tap', act: '노란 데를 눌러요' }, drill.mark.x, drill.mark.y); if (drill && game.phase === 'wait' && fish.some((f) => f.mood === 'come')) { const p = overBob(); return coach({ say: '물고기가 찌를 봤어요', need: 'wait' }, p.x, p.y); } if (drill?.done.line && game.phase === 'fight' && !war.act && war.stun <= 0 && !hold) { const p = overPrey(); return coach({ say: '잠잠할 땐 계속 감아요', need: 'hold' }, p.x, p.y); } coach(null);
}
function fx(dt) {
  for (const r of ripples) r.t += dt; ripples = ripples.filter((r) => r.t < 1.3); for (const b of bubbles) b.t += dt; bubbles = bubbles.filter((b) => b.t < (b.kind === 'mud' ? 1.5 : 0.6)); for (const d of drops) { d.t += dt; d.vy += 1050 * dt; d.x += d.vx * dt; d.y += d.vy * dt; } drops = drops.filter((d) => d.t < 1.4 && !(d.vy > 0 && d.y > d.floor)); for (const f of floats) f.t += dt; floats = floats.filter((f) => f.t < f.life);
}
function draw() {
  if (!bg) paintShore(); g.setTransform(R, 0, 0, R, 0, 0); const sx = shake ? rnd(-1, 1) * shake * 0.5 : 0, sy = shake ? rnd(-1, 1) * shake * 0.4 : 0; g.translate(sx, sy);
  drawWater(); if (bg) g.drawImage(bg, 0, 0, W, hy + 14);
  for (const f of flies) { const x = (f.x + Math.sin(now * 0.11 + f.p) * 0.05) * W, y = hy * (0.62 + 0.42 * f.y) + Math.sin(now * 0.7 + f.p * 3) * 12, a = 0.5 + 0.5 * Math.sin(now * 1.6 + f.p * 5); g.fillStyle = `rgba(255,240,150,${0.12 * a})`; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = `rgba(255,248,190,${0.9 * a})`; g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); }
  for (const b of bubbles) if (b.kind === 'mud') { const p = pos(b.X, b.D), u = b.t / 1.5; g.fillStyle = `rgba(74,66,46,${0.3 * (1 - u)})`; g.beginPath(); g.ellipse(p.x, p.y, b.r * (0.7 + u) * p.s / 46, b.r * 0.5 * (0.7 + u) * p.s / 46, 0, 0, 7); g.fill(); }
  for (const f of [...fish].sort((a, b) => b.D - a.D)) if (!(f === prey && (air || game.phase === 'land'))) shadow(f);
  for (const r of ripples) if (r.t > 0) { const p = pos(r.X, r.D), u = r.t / 1.3, w = r.r * p.s * (0.25 + 1.1 * u); g.strokeStyle = `rgba(226,246,244,${0.75 * (1 - u) ** 1.5})`; g.lineWidth = Math.max(1, 2.6 * (1 - u)); g.beginPath(); g.ellipse(p.x, p.y, w, w * 0.45, 0, 0, 7); g.stroke(); }
  for (const b of bubbles) if (b.kind === 'air') { const p = pos(b.X, b.D), u = b.t / 0.6; g.strokeStyle = `rgba(236,252,250,${0.95 * (1 - u)})`; g.lineWidth = 1.8; g.beginPath(); g.arc(p.x, p.y - u * 5, b.r * (0.5 + u * 0.6), 0, 7); g.stroke(); }
  if (game.phase === 'aim' && $('veil').hidden) { aimRing(); if (drill) drill.mark = aimGuide(); }
  const t = rodTip(); let end = null;
  if (game.phase === 'fight') { const mouth = air ? flying(prey) : prey.lip; drawLine(t, mouth, war.tension, war.act?.phase === 'go' && hold ? 0 : hold ? 0.15 : 0.7); if (!air) { g.strokeStyle = 'rgba(232,248,246,.75)'; g.lineWidth = 2; g.beginPath(); g.ellipse(mouth.x, mouth.y, 8 + Math.sin(now * 14) * 2, 4, 0, 0, 7); g.stroke(); } const p = pos(prey.X, prey.D); label(`${Math.max(0, war.d - 1.6).toFixed(0)}m`, p.x - p.s * 0.55 - 34, Math.min(H - 40, p.y + 6), 24); }
  else if (game.phase === 'land') { const u = clamp(game.t / 0.8, 0, 1), e = 1 - (1 - u) ** 2, p = pos(prey.X, prey.D), x = mix(p.x, W / 2, e), y = mix(p.y, H * 0.46, e) - Math.sin(Math.PI * u) * H * 0.16, w = mix(prey.L * p.s * 1.1, Math.min(460, W * 0.6), e), im = IMG[prey.kind], r = mix(0.9, 0, e) + Math.sin(game.t * 26) * 0.09; g.save(); g.translate(x, y); g.scale(-1, 1); g.rotate(r); g.drawImage(im, -w / 2, -w * prey.k.ratio / 2, w, w * prey.k.ratio); g.restore(); drawLine(t, { x: x + w * 0.475 * Math.cos(r), y: y - w * 0.475 * Math.sin(r) }, 0.3, 0.1); if (Math.random() < 0.7) drops.push({ x: x + rnd(-w, w) * 0.4, y: y + 20, vx: rnd(-30, 30), vy: 30, r: rnd(2, 4), t: 0, floor: H }); }
  else if (game.phase === 'wait') { end = drawBob(); drawLine(t, end, 0.05 + bob.sunk * 0.3, bob.sunk ? 0.25 : 1); } else if (game.phase === 'fly') { if (game.t > 0.18) { const keep = { X: bob.X, D: bob.D }, p = pos(bob.X, bob.D), f = bob.from, u = bob.u || 0, s = spot(mix(f.x, p.x, u), Math.max(hy + 8, mix(Math.max(f.y, hy + 8), p.y, u))); Object.assign(bob, s); end = drawBob(); Object.assign(bob, keep); drawLine(t, end, 0.1, 0.5); } }
  drawRod(t);
  g.fillStyle = 'rgba(232,250,248,.92)'; for (const d of drops) { g.beginPath(); g.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.15, 0, 0, 7); g.fill(); }
  if (IMG.reeds.complete) { const h = Math.min(300, H * 0.34); g.save(); g.translate(-h * 0.24, H - h * 0.8); g.rotate(Math.sin(now * 0.7) * 0.012); g.drawImage(IMG.reeds, 0, 0, h, h); g.restore(); }
  if (hush && !hush.gauge) dimAround(); if (war && game.phase === 'fight') drawReel(); if (hush?.gauge) dimAround(); if (hush?.bob) lens();
  for (const f of floats) { const u = f.t, a = clamp((f.life - u) / 0.4, 0, 1), k = u < 0.18 ? 0.5 + 0.5 * (u / 0.18) * 1.15 : 1; g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(clamp(f.x, 190, W - 190), clamp(f.y - u * 16, 60, H - 90)); g.scale(k, k); label(f.text, 0, 0, f.size, f.color); g.restore(); }
}
cv.addEventListener('pointermove', (e) => { mouse = { x: e.clientX, y: e.clientY, over: true }; }); cv.addEventListener('pointerdown', (e) => { mouse = { x: e.clientX, y: e.clientY, over: true }; press(); }); for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { hold = false; });
addEventListener('keydown', (e) => { if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return; e.preventDefault(); const b = $('veil').hidden ? null : $('veil').querySelector('button'); if (b) b.click(); else press(); }); addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') hold = false; }); $('home').onclick = () => { location.href = '/'; };
$('drill').onclick = () => (drill ? endDrill(false) : startDrill()); $('note').onclick = () => fold(!$('note').classList.contains('fold')); fold((() => { try { return !!localStorage.getItem('farm-fish-fold'); } catch { return false; } })());
hud(); if ((() => { try { return !localStorage.getItem('farm-fish-taught'); } catch { return true; } })()) startDrill(); else { aimTip(); stock(); } requestAnimationFrame(frame);
