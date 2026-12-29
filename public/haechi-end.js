// 🔔 고목 해치의 마지막 장면: 방울이 딸랑 → 묵은 나무껍질에 금빛 금이 세 번 쩍 → 껍질이 터져 날아가면 아기 해치가 '최고!'. haechi.js 가 흐른 시간(ms)만 넘겨 줌
// 좌표는 해치 발밑이 (0, 0)
import { TAU, clamp, lerp, rnd } from './stage-kit.js';
import { K, SC, drawBent, drawBell, hinge, nodded, drawBaby, babySpot } from './haechi-body.js';
import { SHELL, SPOT } from './haechi-shell.js';

const io = (p) => p * p * (3 - 2 * p), out = (p) => 1 - (1 - p) ** 3, sin = Math.sin, cos = Math.cos, PI = Math.PI, pct = (t, a, ms) => clamp((t - a) / ms, 0, 1);
const PREP = 0, SHUT = 140, CALM = 240, RING = 720, CRACK = [1240, 1560, 1850], SPLIT = 1910, BURST = 2400, POP = BURST + 190, TOK = POP + 470, SIT = POP + 1240, HOP = SIT + 110, LAND = HOP + 270, HOLD = LAND + 130, LEAN = HOLD + 470, WHIP = LEAN + 130, UP = WHIP + 60, DIP = UP + 930, CHEER = DIP + 100;
export const END = { RING, CRACK, SPLIT, BURST, POP, TOK, HOP, LAND, UP, CHEER, all: CHEER + 4 * 340 + 260 };
export const BABY = [-36, -70]; // 아기가 서는 자리 (다 끝난 뒤 뜨는 나무 단추에 발이 가리지 않는 높이)
const CX = -61, CY = -242; // 큰 해치의 가운데

const ripple = (t, k = .011, w = .022) => Math.exp(-k * t) * cos(w * t);
const hops = (u, hs) => { const n = Math.floor(u / 340), on = n < hs.length, m = u % 340, p = on ? Math.min(1, m / 280) : 1, l = on && m > 280 ? (m - 280) / 60 : 0, q = l ? sin(PI * l) : 0, v = on && !l ? Math.abs(1 - 2 * p) : 0; return { y: on ? -hs[n] * 4 * p * (1 - p) : 0, sx: 1 - .06 * v + .1 * q, sy: 1 + .09 * v - .12 * q, rot: (n % 2 ? 1 : -1) * .079 * (on ? sin(PI * p) : 0), n, p, l }; }; // 두 손 들고 콩콩
function babyAt(t) { // 아기의 모습: { k 그림, x, y, sx, sy, rot }
  if (t < POP) return null;
  if (t < SIT) { const u = t - POP, q = ripple(u, .007, .021), k = t > TOK ? ripple(t - TOK, .009, .026) : 0; return { k: 0, sx: 1 + .2 * q + .13 * k, sy: 1 - .22 * q - .17 * k, rot: .079 * sin((u - 260) * .0095) * clamp((u - 260) / 120, 0, 1) * Math.exp(-Math.max(0, u - 260) * .0016) }; } // 뿅 → 어리둥절 → 머리에 껍질이 톡
  if (t < HOP) { const p = io((t - SIT) / 110); return { k: 0, sx: 1 + .12 * p, sy: 1 - .16 * p }; }
  if (t < LAND) { const p = (t - HOP) / 270, v = Math.abs(1 - 2 * p); return { k: p < .17 ? 0 : 1, y: -312 * p * (1 - p), sx: 1 - .1 * v, sy: 1 + .14 * v, rot: -.087 * sin(PI * p) }; }
  if (t < HOLD) { const q = sin(PI * (t - LAND) / 130); return { k: 1, sx: 1 + .1 * q, sy: 1 - .12 * q }; }
  if (t < LEAN) { const u = (t - HOLD) / 470, q = sin((t - HOLD) * .095) * (.35 + .65 * u); return { k: 1, x: 1.3 * q, sx: 1 + .035 * u + .006 * q, sy: 1 + .02 * u - .008 * q, rot: .017 * q }; } // 웃음 참기
  if (t < WHIP) { const p = io((t - LEAN) / 130); return { k: 1, x: 12 * p, sx: 1.035 + .05 * p, sy: 1.02 - .1 * p, rot: .017 + .14 * p }; }
  if (t < UP) { const p = (t - WHIP) / 60; return { k: p < .4 ? 1 : 2, x: 12 - 34 * p, sx: 1.085 - .1 * p, sy: .92 + .17 * p, rot: .157 - .314 * p }; }
  if (t < DIP) { const u = t - UP, q = ripple(u, .0075, .021), b = u > 420 ? sin((u - 420) * .0123) : 0; return { k: 2, x: -10 - 12 * q, sx: 1 - .03 * q - .012 * b, sy: 1 + .07 * q + .016 * b, rot: -.052 - .105 * q }; } // 최고!
  if (t < CHEER) { const p = io((t - DIP) / 100); return { k: 2, x: -10 + 10 * p, sx: 1 + .1 * p, sy: 1 - .14 * p, rot: -.052 * (1 - p) }; }
  const h = hops(t - CHEER, [66, 54, 46, 38]); return { ...h, k: h.n === 0 && h.p < .12 ? 2 : 3 };
}
function resting(ms) { // 다 끝난 뒤: 쌍따봉으로 숨 쉬다가 가끔 콩콩
  const m = ms % 3800, b = sin(ms / 420); if (m < 2900) return { k: 3, sx: 1 - .008 * b, sy: 1 + .014 * b, rot: .012 * sin(ms / 900) }; if (m < 3010) { const p = io((m - 2900) / 110); return { k: 3, sx: 1 + .1 * p, sy: 1 - .13 * p }; } return { ...hops(m - 3010, [40, 30]), k: 3 };
}

// ── 조각 그림
function star(c, x, y, r, rot, a = 1) { if (r < .5) return; c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(rot); for (const [k, col] of [[1, '#ffc446'], [.72, '#fffad6']]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 4; i++) { const p = i * PI / 2; c[i ? 'lineTo' : 'moveTo'](cos(p) * r * k, sin(p) * r * k); c.quadraticCurveTo(cos(p + PI / 4) * r * .16, sin(p + PI / 4) * r * .16, cos(p + PI / 2) * r * k, sin(p + PI / 2) * r * k); } c.closePath(); c.fill(); } c.restore(); }
function twinkle(c, B, t) { // 엄지 끝에서 반짝
  const one = (px, py, q, m) => { if (q <= 0 || q >= 1) return; const [x, y] = babySpot(B.k, px, py, B); star(c, x, y, 78 * m * sin(PI * q) ** .7, .87 * q); };
  if (B.k === 2 && t >= UP && t < DIP) { const u = t - UP; one(176, 262, u / 480, .44); one(120, 330, (u - 130) / 360, .22); one(236, 240, (u - 230) / 360, .18); }
  if (B.k === 3 && t >= CHEER) { const u = (t - CHEER) % 680; one(118, 300, (u - 60) / 330, .26); one(392, 335, (u - 300) / 330, .26); }
}
// ── 묵은 껍질: 해치 그림을 나뭇결 따라 쪼갠 조각 (haechi-shell.js)
const U = K / SC, pic = (c, im, [x, y, w, h, ox, oy], k = U) => c.drawImage(im, x, y, w, h, -ox * k, -oy * k, w * k, h * k);
const G = 1900, seed = (i, n) => { const v = sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
const lie = new Map([[17, [-160, -2]], [32, [-104, 42]], [26, [-190, -38]], [38, [116, 36]], [16, [158, -48]]]); // 끝까지 바닥에 남는 고운 조각과 놓이는 자리 (아기 발밑에서)
const BITS = SPOT.map(([x, y, area, gone], i) => { // 조각마다 날아가는 길을 미리 정해 둠: 어디에 떨어져 어떻게 누울지
  const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy) || 1, at = lie.get(i), AWAY = 150, chip = !gone && area < 5200 && y < -150, front = at ? at[1] > 0 : seed(i, 1) < .35, floor = at ? BABY[1] + at[1] : front ? lerp(-40, 26, seed(i, 2)) : lerp(-175, -110, seed(i, 2)), vy = dy / d * 260 - lerp(300, 640, seed(i, 3)), fall = Math.max(10, floor - y), t1 = (-vy + Math.sqrt(vy * vy + 2 * G * fall)) / G, hit = Math.min(230, .28 * (vy + G * t1)), t2 = 2 * hit / G, side = dx < 0 ? -1 : 1;
  const T = t1 + .4 * t2, v0 = dx / d * lerp(330, 700, seed(i, 4)) + side * 190, end = x + v0 * T - BABY[0], vx = at ? (BABY[0] + at[0] - x) / T : Math.abs(end) < AWAY ? (BABY[0] + side * (AWAY + 60 * seed(i, 13)) - x) / T : v0; return { x, y, dx: dx / d, dy: dy / d, area, gone, at, chip, front, floor, vx, vy, t1, t2, hit, w: (seed(i, 5) - .5) * 15, f: lerp(7, 15, seed(i, 6)), back: at ? +(i === 32) : seed(i, 7) < .55 ? 1 : 0, ph: seed(i, 8) * TAU, rot: (seed(i, 9) - .5) * 1.5 };
});
function bit(c, im, i, x, y, rot, flip, flat, al, k = 1) { if (al <= .01) return; const f = Math.abs(flip) < .08 ? .08 : flip; c.save(); c.globalAlpha *= al; c.translate(x, y); c.scale(k, k * flat); c.rotate(rot); c.scale(Math.abs(f), 1); pic(c, im, SHELL[f < 0 ? 'b' : 'f'][i]); c.restore(); }
function flying(c, im, t, front) { // 터져 나간 조각: 빙글 돌며 떨어져 한 번 튀고 누움
  BITS.forEach((b, i) => {
    if (b.gone && t < POP !== front) return; const u = (t - (b.chip ? SPLIT + 110 + b.ph * 26 : BURST)) / 1000; if (u < 0) return;
    if (b.gone) { if (u < .46) bit(c, im, i, b.x + b.vx * .8 * u, b.y + b.vy * u + G / 2 * u * u, b.w * u, cos(Math.min(PI, u * 15)), 1, 1 - io(clamp((u - .16) / .3, 0, 1)), 1 - .5 * u); return; } // 낯과 발은 바로 나무 안쪽으로 뒤집혀 사라짐
    const vx = b.chip ? b.vx * .34 : b.vx, vy = b.chip ? -120 : b.vy, t1 = b.chip ? (120 + Math.sqrt(14400 + 2 * G * Math.max(10, b.floor - b.y))) / G : b.t1, end = b.back ? -1 : 1; let x, y, rot, flip, flat = 1, al = 1;
    if (u < t1) { const p = u / t1; x = b.x + vx * u; y = b.y + vy * u + G / 2 * u * u; rot = lerp(0, b.rot + b.w * .4, p) + b.w * u * (1 - p); flip = lerp(cos(b.f * u), end, io(clamp((p - .7) / .3, 0, 1))); flat = 1 - .3 * clamp((p - .8) / .2, 0, 1); }
    else { const v = Math.min(u - t1, b.t2), q = b.t2 ? v / b.t2 : 1; x = b.x + vx * t1 + .4 * vx * v; y = b.floor - (b.hit * v - G / 2 * v * v); rot = b.rot + b.w * .4 * (1 - out(q)); flip = end; flat = lerp(.7, .5, q); if (!b.at) al = 1 - clamp((u - t1 - b.t2 - .35 - seed(i, 10) * .5) / .45, 0, 1); }
    if ((t < POP || b.front && Math.abs(x - BABY[0]) > 118) !== front) return; /* 아기 앞은 가리지 않게 뒤로 지나감 */ bit(c, im, i, x, y, rot, flip, flat, al, b.at ? lerp(1, .82, Math.min(1, u / t1)) : 1);
  });
}
function lying(c, im, front) { BITS.forEach((b, i) => { if (b.at && b.front === front) bit(c, im, i, b.x + b.vx * (b.t1 + .4 * b.t2), b.floor, b.rot, b.back ? -1 : 1, .5, 1, .82); }); } // 다 끝난 뒤 바닥에 남은 조각
function clinging(c, im, t) { // 터지기 직전: 조각이 들썩이고 틈으로 빛이 샘
  const u = t - SPLIT, p = u / (BURST - SPLIT), g = lerp(6, 17, p * p) + 3 * ripple(u, .012, .03), q = lerp(.6, 2.6, p);
  BITS.forEach((b, i) => { if (b.chip && t >= SPLIT + 110 + b.ph * 26) return; const s = sin(t * .06 + b.ph), k = 1 - .03 * p; bit(c, im, i, b.x + b.dx * g + s * q, b.y + b.dy * g + cos(t * .071 + b.ph) * q, .02 * s * q, 1, 1, 1, k); });
  c.save(); c.globalAlpha *= 1 - p; pic(c, im, SHELL.crack[0]); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .8 + .2 * sin(t * .05); pic(c, im, SHELL.glow[0], U * 2); c.restore(); // 금빛이 끊기지 않고 틈으로 이어짐
}
// 🥚 머리에 톡 얹히는 껍질 한 조각
const CAP = [1, -172], capPic = (c, im, x, y, rot, sx, sy) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); pic(c, im, SHELL.cap[0], U * 1.16); c.restore(); };
const OFFAT = HOP + 46, OFF = [212, 6]; // 벗겨진 껍질이 떨어지는 자리 (아기 발밑에서)
function cap(c, im, t, B) {
  if (t < TOK - 420 || !B) return; if (t < TOK) { const p = (t - TOK + 420) / 420; return capPic(c, im, BABY[0] + CAP[0] + 26 * (1 - p), BABY[1] + CAP[1] - 430 * (1 - p * p), 3.4 * (1 - p) - .1, 1, 1); }
  if (t < OFFAT) { const q = ripple(t - TOK, .008, .024), w = .07 * sin((t - TOK) * .0105) * Math.exp(-(t - TOK) * .0022); c.save(); c.translate(B.x, B.y); c.rotate(B.rot || 0); c.scale(B.sx, B.sy); capPic(c, im, CAP[0], CAP[1] + 5 * q, -.1 + w + .08 * q, 1 + .08 * q, 1 - .12 * q); c.restore(); return; }
  const y0 = CAP[1] - 92, u = (t - OFFAT) / 1000, v0 = -400, h = OFF[1] - y0, t1 = (-v0 + Math.sqrt(v0 * v0 + 2 * G * h)) / G, p = Math.min(1, u / t1), v = clamp((u - t1) / .16, 0, 1), hop = 14 * sin(PI * v); capPic(c, im, BABY[0] + lerp(CAP[0], OFF[0], p) + 10 * out(v), BABY[1] + (p < 1 ? y0 + v0 * u + G / 2 * u * u : OFF[1] - hop), lerp(-.1, TAU + .16, p) + .1 * sin(PI * v), 1, lerp(1, .8, p)); // 폴짝 뛸 때 튕겨 나감
}
// ── 빛
let glow = null; function light(c, x, y, r, a) { // 껍질 속에서 새어 나오는 금빛
  if (a <= .01) return; if (!glow) { glow = document.createElement('canvas'); glow.width = glow.height = 128; const g = glow.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,248,214,1)'); f.addColorStop(.35, 'rgba(255,214,122,.6)'); f.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
  c.save(); c.globalAlpha *= Math.min(1, a); c.globalCompositeOperation = 'lighter'; c.drawImage(glow, x - r, y - r, r * 2, r * 2); c.restore();
}
function rays(c, x, y, r, a, t) { // 사방으로 뻗는 빛살
  if (a <= .01) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,240,190,.9)'); g.addColorStop(1, 'rgba(255,190,90,0)'); c.save(); c.globalAlpha *= a; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); for (let i = 0; i < 13; i++) { const an = i * TAU / 13 + t * .0004 * (i % 2 ? 1 : 1.3), w = .035 + .05 * seed(i, 11), R = r * lerp(.6, 1, seed(i, 12)); c.moveTo(x, y); c.lineTo(x + cos(an - w) * R, y + sin(an - w) * R); c.lineTo(x + cos(an + w) * R, y + sin(an + w) * R); c.closePath(); } c.fill(); c.restore();
}
function cracks(c, im, t, sx, sy) { // 방울 있는 가슴에서 시작해 세 번에 걸쳐 쩍, 쩍 번짐
  if (t < CRACK[0]) return; let R = 0; [150, 300, 660].forEach((r, i) => { R = lerp(R, r, out(pct(t, CRACK[i], 110))); }); const beat = CRACK.reduce((n, a) => n + (t >= a ? Math.exp(-(t - a) * .008) : 0), 0);
  c.save(); c.scale(sx, sy); c.beginPath(); c.arc(-150, -230, R, 0, TAU); c.clip(); pic(c, im, SHELL.crack[0]); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= Math.min(1, .45 + .55 * beat); pic(c, im, SHELL.glow[0], U * 2); c.restore();
}
function core(c, im, t) { // 껍질 속 빛덩이: 큰 해치 모양 → 휙 줄어 아기 모양
  if (t < SPLIT || t > POP + 170) return; if (t < BURST) { pic(c, im, SHELL.sil[0], U * 2); return; }
  const p = Math.min(1, (t - BURST) / (POP - BURST)), e = io(p), x = lerp(0, BABY[0], e), y = lerp(0, BABY[1], e); c.save(); c.translate(x, y); const a = c.globalAlpha;
  if (p < 1) { const k = lerp(1, .4, e); c.globalAlpha = a * (1 - clamp((p - .55) / .45, 0, 1)); c.save(); c.scale(k, k); pic(c, im, SHELL.sil[0], U * 2); c.restore(); const q = lerp(1.7, 1, e); c.globalAlpha = a * clamp((p - .3) / .4, 0, 1); c.scale(q, q); pic(c, im, SHELL.baby[0], U * 2); }
  else { const B = babyAt(t); c.globalAlpha = a * (1 - (t - POP) / 170); c.rotate(B.rot || 0); c.scale(B.sx, B.sy); pic(c, im, SHELL.baby[0], U * 2); } c.restore();
}
const FALL = Array.from({ length: 34 }, (_, i) => ({ x: rnd(-170, 150), y: rnd(-400, -120), vx: rnd(-520, 520), vy: rnd(-620, -160), w: rnd(-3, 3), p: rnd(0, TAU), s: rnd(.8, 1.35), k: i, d: rnd(0, 700) }));
function flowers(c, im, t, front) { // 🌸 몸에 피어 있던 매화가 흩날려 내림
  const u0 = t - BURST; if (u0 < 0 || u0 > 3400) return; const all = c.globalAlpha, L = SHELL.flower;
  for (const p of FALL) { const u = u0 / 1000, d = (1 - Math.exp(-u * 3.2)) / 3.2, x = p.x * .6 + CX * .4 + p.vx * 1.5 * d + 24 * sin(u * 2.6 + p.p) * Math.min(1, u), y = p.y + p.vy * 1.2 * d + 62 * u * u + 40 * u; if (Math.abs(x - BABY[0]) > 160 !== front) continue; /* 아기 앞은 가리지 않게 뒤로 지나감 */ const al = clamp((2500 + p.d - u0) / 500, 0, 1) * (y < 0 ? 1 : clamp((40 - y) / 40, 0, 1)); if (al <= 0) continue; c.save(); c.globalAlpha = all * al; c.translate(x, y); c.rotate(p.w * (1.4 + u * .6) + p.p); c.scale(1, .55 + .45 * Math.abs(cos(u * 3.4 + p.p))); pic(c, im, L[p.k % L.length], U * p.s); c.restore(); }
}
const shade = (c, x, y, w, h, a) => { c.save(); c.globalAlpha *= a; c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, TAU); c.fill(); c.restore(); };

// ── 한 장면
const same = { s: 'b1' };
function big(c, art, t) { // 큰 해치: 입을 다물고 → 방울 → 금이 가고 → 조각조각 들썩임
  const im = art.roar, sh = art.shell; let L; const cool = (kw) => [{ ...same, P: nodded(kw.nod || 0), ...kw }]; let sx = 1, sy = 1;
  if (t < SHUT) { const p = io(t / 140); L = [{ s: 'idle', P: nodded(-10 * p), sy: 1 + .01 * p }]; }
  else if (t < CALM) L = Array.from({ length: 8 }, (_, i) => { const p = clamp((t - SHUT + i / 8 * 11.3) / 100, 0, 1), e = io(p); return { s: p < .5 ? 'idle' : 'b1', P: nodded(lerp(-10, 30, e)), sy: lerp(1.01, .988, e) }; }); // 입을 다묾
  else { const p = Math.min(1, (t - CALM) / 480); sy = lerp(.988, 1, io(p)); for (const a of CRACK) if (t >= a) { const q = ripple(t - a, .013, .034); sx += .026 * q; sy -= .034 * q; } L = cool({ sx, sy, nod: 30 * (1 - io(Math.min(1, p * 1.4))) }); }
  const [x, y] = hinge(L[L.length >> 1]), r = t - RING, on = r >= 0, bell = (big = 1, X = x, Y = y) => drawBell(c, im, X, Y, on ? .52 * sin(r * .0205) * Math.exp(-Math.max(0, r - 420) * .0022) * Math.min(1, r / 40) + (t > CRACK[0] ? .1 * sin(t * .05) : 0) : 0, big * (on ? 1 + .42 * io(Math.min(1, r / 120)) * (1 - io(clamp((r - 420) / 260, 0, 1))) : 1));
  if (t < SPLIT || !sh) { drawBent(c, im, L); if (sh) cracks(c, sh, t, sx, sy); } else { const g = 1 + .035 * pct(t, SPLIT, BURST - SPLIT) ** 2; c.save(); c.scale(g, g); core(c, sh, t); clinging(c, sh, t); c.restore(); } bell();
  if (on && r < 980) for (const t0 of [30, 190, 340, 500, 650]) { const q = (r - t0) / 330; if (q <= 0 || q >= 1) continue; c.save(); c.globalAlpha *= (1 - q) ** 1.2; c.strokeStyle = '#ffe278'; c.lineCap = 'round'; c.lineWidth = 4.5 - 2.5 * q; for (const d of [0, PI]) { c.beginPath(); c.arc(x, y + 34, 44 + 92 * out(q), d - .6, d + .6); c.stroke(); } c.restore(); } // 딸랑: 양옆으로 퍼지는 소리
}
export const small = (t) => t >= BURST; // 이때부터 큰 해치는 없음
export function drawEnd(c, art, t, rest) { // rest: 다 끝나고 쉰 시간 (있으면 아기만)
  const on = rest == null, im = art.shell, B = on ? babyAt(t) : resting(rest), lit = on ? pct(t, CRACK[0], BURST - CRACK[0]) ** 2 * clamp((POP + 240 - t) / 240, 0, 1) : 0, burst = on ? (t - BURST) / 620 : -1;
  if (on && t < BURST) { light(c, CX, CY, 430, lit * .8); big(c, art, t); light(c, CX, CY, 330, .5 * pct(t, BURST - 150, 150) ** 2); if (im) { flying(c, im, t, false); flying(c, im, t, true); } return; }
  if (burst >= 0 && burst < 1) { rays(c, lerp(CX, BABY[0], out(burst)), lerp(CY, BABY[1] - 100, out(burst)), 620 * out(Math.min(1, burst * 1.6 + .25)), (1 - burst) ** 1.4 * .8, t); light(c, BABY[0], BABY[1] - 130, 300 + 260 * out(burst), (1 - burst) ** 1.5); }
  if (im) { if (on) flowers(c, im, t, false); on ? flying(c, im, t, false) : lying(c, im, false); }
  if (B) { const up = 1 + (B.y || 0) / 260; shade(c, BABY[0], BABY[1] + 2, 84 * up * B.sx, 13 * up, .42); B.x = (B.x || 0) + BABY[0]; B.y = (B.y || 0) + BABY[1]; drawBaby(c, art.baby, B.k, B); }
  if (im) { if (on) { core(c, im, t); cap(c, im, t, B); flying(c, im, t, true); flowers(c, im, t, true); } else { lying(c, im, true); capPic(c, im, BABY[0] + OFF[0] + 10, BABY[1] + OFF[1], TAU + .16, 1, .8); } }
  if (on && B) twinkle(c, B, t);
}
