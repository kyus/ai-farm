// 🌳 해치의 여름·가을·겨울 공격: 이끼 바위 · 단풍 톱날과 회오리 · 얼음 왕관. 셋 다 노리는 펫의 발밑이 먼저 빛나고 → 힘을 모았다가 → 확 때림. 그림은 haechi-fx.js (블렌더로 그린 것)
// how: hit 맞음 · held 방패에 막힘 · miss 펫이 뛰어 피하고 빈자리를 침. 때리는 순간에 끝나므로, 부른 쪽이 바로 이어서 맞는 처리를 함
import { TAU, clamp, lerp, rnd, E } from './stage-kit.js';
import { HAECHI_ART } from './haechi-body.js';
import { FX } from './haechi-fx.js';

const SUN = ['#ffd84a', '#ffb02e', '#fff6bf'], LEAF = ['#ff9a4a', '#e8571f', '#ffe0a0'], ICE = ['#8fdcff', '#4fa8e8', '#f2fcff'];
const upTo = (list, ms) => { for (const [k, d] of list) { if (ms < d) return k; ms -= d; } return list.at(-1)[0]; }, total = (list) => list.reduce((n, [, d]) => n + d, 0);

export function createActs(h, { mark, shade, soil, petal, bolt }) {
  const { c, art, now, tween, sleep, burst, fx, ring, crack, rocks, dust, shake, flash, cue, atX, midY, slash, snow, sparks, glow, skipping } = h;
  function pic(kind, n, x, y, s, { rot = 0, al = 1 } = {}) { // s: 3D 한 칸을 몇 px 로 그릴지
    const F = FX[kind], im = art[HAECHI_ART[F.im]]; if (!im || al <= 0) return; const [a, b, w, hh, ox, oy] = F.f[n], k = s / F.u; c.save(); c.globalAlpha *= Math.min(1, al); c.translate(x, y); if (rot) c.rotate(rot); c.scale(k, k); c.drawImage(im, a, b, w, hh, -ox, -oy, w, hh); c.restore();
  }
  const halo = (col, x, y, r, al) => { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al; c.drawImage(glow(col), x - r, y - r, r * 2, r * 2); c.restore(); };
  const leaves = (x, y, n, v, o = {}) => burst(n, () => { const an = rnd(0, TAU), s = rnd(140, 460) * v; return petal(2, x, y, { vx: Math.cos(an) * s, vy: Math.sin(an) * s, drag: 2.2, size: rnd(9, 17), life: rnd(420, 900), ...o }); });
  function sting(x, y, r, seed) { // 바위를 휘감은 번개 한 가닥
    const a0 = seed * 2.4, span = 1.5; c.beginPath(); for (let i = 0; i <= 7; i++) { const a = a0 + (span * i) / 7, d = r * (1.02 + (i % 2 ? .2 : -.04) + rnd(-.07, .07)); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } for (const [w, col] of [[7, 'rgba(255,190,60,.6)'], [2.6, '#fffbe0']]) { c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  }

  // ☀️ 여름: 땅에서 이끼 바위가 뽑혀 번개를 두르고 떠올랐다가, 머리 위로 쾅 떨어져 부서짐
  async function boulder(v, x, y, s, how, big, hop) {
    await mark(v, y, s * 1.35, SUN); if (skipping()) return; const RISE = 300, HANG = big ? 330 : 170, DROP = 120, all = RISE + HANG + DROP, r = s * 1.2, top = how === 'hit' ? v.h * v.k * .8 : how === 'held' ? 62 : -r * .1, bx = x + 185, by = y + 34, hx = x + 84, hy = Math.max(212, y - 372), tx = x + (how === 'held' ? 22 : 0), ty = y - top - r * .74;
    const at = (ms) => { if (ms < RISE) { const p = E.out(ms / RISE); return [lerp(bx, hx, p), lerp(by + r, hy, p)]; } if (ms < RISE + HANG) { const q = (ms - RISE) / HANG; return [hx + Math.sin(ms / 13) * 2.4, hy - 16 * Math.sin((q * Math.PI) / 2)]; } const p = clamp((ms - RISE - HANG) / DROP, 0, 1) ** 1.7; return [lerp(hx, tx, p), lerp(hy - 16, ty, p)]; };
    cue('quake'); shake(big ? 22 : 15); crack(bx, by, big ? 170 : 130); dust(bx, by, 12, 1.9); soil(bx, by, big ? 34 : 24, 1.35); rocks(bx, by, big ? 10 : 6, .9); shade(all, x + 210, y - 210);
    fx(all, (p) => { const q = clamp((p * all - RISE * .5) / (all - RISE * .5), 0, 1); c.globalAlpha = .5 * q; c.fillStyle = '#0a0d06'; c.beginPath(); c.ellipse(x, y, r * (.5 + .75 * q), r * (.16 + .2 * q), 0, 0, TAU); c.fill(); }, 'under'); // 머리 위에 드리우는 그림자
    fx(all, (p) => { const ms = p * all, [X, Y] = at(ms), f = Math.min(7.99, p * 8), n = Math.floor(f), fall = ms > RISE + HANG; c.save(); if (ms < RISE * .7) { c.beginPath(); c.rect(X - 500, -600, 1000, by + 612); c.clip(); }
      if (fall) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const [x0, y0] = at(ms - 60); for (let i = -2; i <= 2; i++) { c.globalAlpha = .5; c.strokeStyle = '#ffe58a'; c.lineWidth = 9 - Math.abs(i) * 2; c.beginPath(); c.moveTo(X + i * r * .42, Y - r * .5); c.lineTo(x0 + i * r * .36, y0 - r * (.9 + .3 * Math.abs(i))); c.stroke(); } c.restore(); }
      halo('#ffd84a', X, Y, r * (big ? 3.1 : 2.3), big ? .6 : .34); pic('rock', n, X, Y, s, { rot: -(f - n) * .393 }); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; if (ms > RISE * .45) for (let i = 0; i < (big ? 4 : 2); i++) sting(X, Y, r, Math.floor(ms / 62) + i * 1.7); c.restore(); if (ms < RISE && rnd(0, 1) < .5) soil(X, Y + r * .7, 1, .25); }, 'mid');
    if (big) sleep(RISE + 40).then(() => { if (skipping()) return; bolt(hx, hy); flash(.3, '#fff3b8'); shake(12); }); sleep(RISE + HANG - 50).then(() => { if (!skipping()) hop(); }); sleep(RISE + HANG).then(() => { if (!skipping()) cue('whoosh', .6); });
    await sleep(all); if (skipping()) return; const BREAK = [[0, 34], [1, 40], [2, 50], [3, 62], [4, 74], [5, 84], [6, 92], [7, 96]], T = total(BREAK), up = Math.max(0, top) * .9;
    fx(T, (p) => pic('rburst', upTo(BREAK, p * T), tx + (how === 'held' ? 54 * p : 0), y - up * (1 - p) ** 1.4, s * 1.36, { al: (1 - p) * 5 }), 'mid'); cue('quake'); shake(big ? 30 : how === 'miss' ? 22 : 19); ring(tx, y, big ? 330 : 220, '#ffe27a', 460, .32, big ? 26 : 18); crack(tx, y, big ? 210 : how === 'miss' ? 180 : 130); dust(tx, y, how === 'miss' ? 20 : 13, 2.2); soil(tx, y, 10, 1.1); if (big) { bolt(tx, y - 20); flash(.5, '#fff3b8'); }
  }

  // 🍁 가을: 단풍잎이 톱날로 뭉쳐 돌다가 날아들어 드드득 베고 흩어짐
  async function saw(v, x, y, s, how, hop) {
    await mark(v, y, 74, LEAF); if (skipping()) return; const GATHER = 250, WIND = 130, FLY = 130, CUT = how === 'hit' ? 240 : how === 'held' ? 320 : 0, TAIL = how === 'miss' ? 300 : how === 'held' ? 320 : 110, t1 = GATHER + WIND, t2 = t1 + FLY, t3 = t2 + CUT, all = t3 + TAIL, low = how === 'miss', cy = low ? y - s * 1.05 : midY(v) + (how === 'held' ? -4 : -10), bx = x + 235, by = Math.max(170, cy - 96), tx = x + (how === 'held' ? 40 : 14);
    const at = (ms) => { if (ms < GATHER) return [bx, by, E.back(ms / GATHER), 1]; if (ms < t1) { const p = E.out((ms - GATHER) / WIND); return [bx + 46 * p, by - 18 * p, 1 + .12 * p, 1]; } if (ms < t2) { const p = ((ms - t1) / FLY) ** 1.6; return [lerp(bx + 46, tx, p), lerp(by - 18, cy, p), 1.12, 1]; } if (ms < t3) { const q = ms - t2; return [tx + Math.sin(q / 14) * 7 - (how === 'hit' ? q * .06 : 0), cy + Math.sin(q / 9) * 5, 1.12, 1]; } const p = (ms - t3) / TAIL; return low ? [tx - 380 * p, cy - 26 * p, 1.12 - .3 * p, 1 - p ** 2] : how === 'held' ? [tx + 210 * p, cy - 250 * E.out(p), 1.12 - .5 * p, 1 - p ** 2] : [tx - 20 - 40 * p, cy, 1.12 + .7 * p, (1 - p) ** 1.5]; };
    cue('whirr', (t3 + 80) / 1000); burst(34, () => { const an = rnd(0, TAU), d = rnd(120, 260); return petal(2, bx + Math.cos(an) * d, by + Math.sin(an) * d * .8, { vx: -Math.cos(an) * d * 3.4 - Math.sin(an) * 260, vy: -Math.sin(an) * d * 2.8 + Math.cos(an) * 260, drag: .4, sway: 0, size: rnd(9, 16), life: rnd(230, 300) }); }); shade(all, x + 235, y - 170);
    fx(all, (p) => { const ms = p * all, n = Math.floor(ms / 13) % 8, fast = ms > t1 && ms < t2 || low && ms >= t2; if (fast) for (let i = 3; i > 0; i--) { const [X, Y, k, al] = at(ms - i * 15); pic('saw', (n + 8 - i) % 8, X, Y, s * k, { al: al * (.36 - i * .08) }); } const [X, Y, k, al] = at(ms); halo('#ff8a3a', X, Y, s * 2.7 * k, .4 * al); pic('saw', n, X, Y, s * k, { al }); }, 'mid');
    sleep(t1 - 40).then(() => { if (!skipping()) hop(); }); await sleep(t1); if (skipping()) return; cue('whoosh', 1.2); await sleep(FLY); if (skipping()) return; if (low) { dust(x, y, 8, 1.4); shake(8); leaves(tx - 120, cy, 16, .8); return void cue('gale', .4); }
    for (let ms = 0, i = 0; ms < CUT - 10; ms += 40, i++) { // 드드득: 닿아 있는 동안 잎과 불꽃이 튐
      if (how === 'held') { sparks(tx - 34, cy + rnd(-20, 20), 4, i % 2 ? '#fff0c0' : '#a9deff', .8); v.jit = 4; if (i % 2 === 0) cue('grind'); } else if (i % 2 === 0) { cue('hit'); v.jit = 9; v.flash = .42; v.flashC = '#ffd9a0'; slash(atX(v), midY(v), 74, [-.7, .5, -.1][(i / 2) % 3], '#ffb060', 200, .4); }
      leaves(tx - 20, cy, 3, .9); shake(5); await sleep(40); if (skipping()) return;
    }
    leaves(tx - 10, cy, how === 'hit' ? 34 : 18, 1.2); if (how === 'hit') { slash(atX(v), midY(v), 118, -.35, '#ff9a3c', 300, .46); slash(atX(v), midY(v), 104, .75, '#ffd9a0', 280, .3); }
  }

  // ❄️ 겨울: 얼음이 땅을 타고 달려와 발밑에서 왕관처럼 터져 오름
  const GROW = [[0, 30], [1, 30], [2, 36]], SHARD = [...GROW, [3, 190], [4, 45], [5, 50], [6, 60]], BREAK = [[5, 50], [6, 62], [7, 78], [8, 96]];
  function shard(x, y, s, layer) { const T = total(SHARD); fx(T, (p) => pic('shard', upTo(SHARD, p * T), x, y, s, { al: (1 - p) * 9 }), layer); snow(x, y - 8, 1, .6); }
  function bloom(v, x, y, s, keep, held) { // 왕관 한 송이: 뒤쪽은 펫 뒤에, 앞쪽은 펫 앞에
    const list = [...GROW, [3, keep], ...BREAK], T = total(list), draw = (kind) => (p) => pic(kind, upTo(list, p * T), x, y, s, { al: (1 - p) * 6 }); fx(T, draw('crownb'), held ? v.key : v); fx(T, draw('crownf'), v.key);
    fx(300, (p) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) * .8; const w = s * (1.4 + p * .5), H = s * 4.2 * E.out(p); const g = c.createLinearGradient(0, y, 0, y - H); g.addColorStop(0, 'rgba(190,240,255,.9)'); g.addColorStop(1, 'rgba(120,200,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w * .6, y); c.lineTo(x - w, y - H); c.lineTo(x + w, y - H); c.lineTo(x + w * .6, y); c.closePath(); c.fill(); }, v); // 솟는 순간의 찬 빛
    sleep(total(GROW) + keep).then(() => { if (skipping()) return; cue('ice', .6); snow(x, y - s * 1.2, 10, 1.1); });
  }
  async function crown(v, x, y, s, how, from, layer, hop) {
    await mark(v, y, 80, ICE); if (skipping()) return; const n = clamp(Math.round((from[0] - x - 40) / 92), 2, 6); shade(700, x + 200, y - 160);
    for (let i = 1; i <= n; i++) { const k = i / (n + .7); shard(lerp(from[0], x, k), lerp(from[1], y, k) + 5, 42 + i * 4, layer); cue('whoosh', 1.5 + i * .12); shake(6); if (i === n - 1) hop(); await sleep(50); if (skipping()) return; }
    await sleep(40); if (skipping()) return; bloom(v, x + (how === 'held' ? 46 : 0), y + 6, s, how === 'held' ? 170 : how === 'miss' ? 300 : 340, how === 'held'); cue('ice'); shake(how === 'held' ? 13 : 20); ring(x, y, 220, '#dff5ff', 460, .32, 18); crack(x, y, 140); dust(x, y, 5, 1.6); snow(x, y - 40, 7, 1.7); await sleep(34);
  }
  const toss = (v, up = 84, ms = 460) => tween(ms, (p) => { v.z = Math.sin(Math.PI * p) * up; }, E.lin); // 솟는 얼음에 튕겨 떠오름

  // 🍂 가을 회오리: 낙엽 기둥이 원정대를 훑고 지나가며 하나씩 휘말리게 함
  async function twister(all, layer, hit) {
    const s = 60, y = 596, X0 = 800, GROW = 330, V = .8, T = GROW + (X0 + 170) / V, at = (ms) => (ms < GROW ? X0 : X0 - (ms - GROW) * V) + Math.sin(ms / 95) * 13; cue('gale', T / 1000);
    fx(T, (p) => { const ms = p * T, g = Math.max(.01, E.back(clamp(ms / GROW, 0, 1))), X = at(ms), n = Math.floor(ms / 17) % 8, al = Math.min(1, (T - ms) / 160); c.save(); c.globalAlpha = .4 * al; c.fillStyle = '#0a0d06'; c.beginPath(); c.ellipse(X, y, 96 * g, 20 * g, 0, 0, TAU); c.fill(); c.restore(); halo('#ff9a4a', X, y - 130 * g, 210 * g, .3 * al); c.translate(X, y); c.transform(1, 0, .10 + Math.sin(ms / 130) * .07, 1, 0, 0); pic('twist', n, 0, 0, s * (.35 + .65 * g), { al }); }, layer);
    const t0 = now(); const until = async (to) => { for (let ms; (ms = now() - t0) < to && !skipping();) { const X = at(ms); { leaves(X, y - rnd(20, 240), 2, .9); dust(X + rnd(-60, 60), y, 1, 1.2); } shake(4); await sleep(Math.min(50, to - ms)); } };
    for (const g of all) { const v = h.by[g.t]; await until(GROW + (X0 - atX(v) - 26) / V); if (skipping()) return; hit(g, v); if (!g.miss && !g.ko && !g.save) { const d = rnd(0, 1) < .5 ? -1 : 1; toss(v, 72, 520); tween(520, (p) => { v.rot = Math.sin(p * TAU) * .32 * d; }, E.lin).then(() => { v.rot = 0; }); } leaves(atX(v), midY(v), 12, 1); }
    await until(T - 180);
  }
  // ❄️ 서리 방울: 모두의 발밑에서 작은 얼음 왕관이 차례로 돋음
  const frost = (v) => { bloom(v, atX(v), v.y + 6, 42, 150); cue('ice', .8); ring(v.x, v.y, 130, '#dff5ff', 380, .32, 12); };
  const warm = () => { for (const k of ['rock', 'saw', 'crownb']) pic(k, 0, 0, 0, 40); };
  return { boulder, saw, crown, toss, twister, frost, warm };
}
