// 🌳 숲의 해치 ('숲의 심장'의 수호자): 계절마다 다른 공격 · 계절이 바뀌는 장면 · 포효하는 등장 · 다 이기면 방울을 울리고 묵은 껍질을 벗어 아기 해치가 되는 마지막 장면.
// 몸 그림은 haechi-body.js, 마지막 장면의 그림은 haechi-end.js.
// 규칙은 expedition.js (HEART · guardian), 여기는 그림과 움직임만. battle.js 가 도구를 건네고 부름
import { t } from './i18n.js';
import { W, H, TAU, clamp, lerp, rnd, E } from './stage-kit.js';
import { ROOT, ROOT_U } from './haechi-root.js';
import { HAECHI_ART, LOOK, POSE, K, SC, AX, AY, haechiFace, drawPose, drawBent, drawBell, hinge, roarAt, ROAR_AT } from './haechi-body.js';
import { drawEnd, small, END, BABY } from './haechi-end.js';
import { createActs } from './haechi-acts.js';

export { HAECHI_ART, haechiFace };
export const HAECHI_FOE = { cw: POSE.idle[2], ch: POSE.idle[3], h: 502, x: 940, y: 660, wide: 1.32 }; // y: 발밑 (몸이 커서 다른 보스보다 조금 앞에 섬) · wide: 그림자 너비
export const SEASON = [
  { name: '봄', move: '새순', color: '#ffc4dc', tint: [255, 170, 205, .15], bits: ['#ffd3e4', '#fff0f6', '#ffb3d0'], edge: '#b8587f' },
  { name: '여름', move: '천둥 발구르기', color: '#ffe27a', tint: [255, 224, 96, .12], bits: ['#8fd35a', '#c9f07a', '#ffe98a'], edge: '#3f6a22' },
  { name: '가을', move: '낙엽 숨기', color: '#ffb060', tint: [226, 100, 26, .2], bits: ['#f08a34', '#d9502a', '#f7b84a'], edge: '#6e2a12' },
  { name: '겨울', move: '서리 방울', color: '#bfeaff', tint: [96, 160, 255, .26], bits: ['#ffffff', '#d5f0ff', '#a9dcf7'], edge: '' },
];
export const createAir = () => Array.from({ length: 26 }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(34, 78), w: rnd(16, 40), s: rnd(6, 11), p: rnd(0, TAU) }));
export function seasonSky(c, leafPath, air, S, now) { // 배경 위에 계절의 빛깔과 흩날리는 것 (S: from → to 로 mix 만큼)
  const a = SEASON[S.from].tint, b = SEASON[S.to].tint, k = a.map((v, i) => lerp(v, b[i], S.mix)), T = now / 1000; c.save(); c.fillStyle = `rgba(${k[0] | 0},${k[1] | 0},${k[2] | 0},${k[3].toFixed(3)})`; c.fillRect(-4, -4, W + 8, H + 8);
  air.forEach((p, i) => { const q = i / air.length < S.mix ? S.to : S.from, D = SEASON[q], x = (((p.x - T * p.w) % (W + 60)) + W + 60) % (W + 60) - 30 + Math.sin(T + p.p) * 16, y = (p.y + T * p.v * (q === 1 ? .45 : 1)) % (H + 40) - 20; c.globalAlpha = .8; c.fillStyle = D.bits[i % 3]; if (q === 3) { c.beginPath(); c.arc(x, y, p.s * .42, 0, TAU); c.fill(); } else { c.save(); c.translate(x, y); c.rotate(T * 1.3 + p.p); c.scale(1, .45 + .5 * Math.abs(Math.sin(T * 1.7 + p.p))); leafPath(c, p.s); c.fill(); c.restore(); } });
  c.restore();
}
export const drawMerry = (c, art, ms) => drawEnd(c, art3(art), 0, ms); // 싸움이 끝난 뒤 남아 있는 아기 해치 (발밑이 0,0)
const art3 = (art) => ({ roar: art[HAECHI_ART.roar], baby: art[HAECHI_ART.baby], shell: art[HAECHI_ART.shell] });

export function createHaechi(u, h) {
  const { c, art, now, tween, sleep, move, burst, fx, ring, crack, dust, shake, flash, call, focus, unfocus, cam, cue, pop, land, by, tails, atX, midY, squash, setHp, snow, gale, keep, glow, leafPath, drawSprite, calm, skipping, pets } = h;
  const S = { from: 0, to: 0, mix: 1, wipe: null, hide: 0, pose: 'idle', roar: null, end: null, rest: 0, base: u.max, done: false, veils: 0 }; u.row = 0; // roar·end: 흐른 시간(ms) · u.row: 지금 계절 (몸 그림도 이걸로 고름)
  let act = 0; const swing = { x: null, y: 0, vx: 0, vy: 0, th: 0, om: 0, at: 0 }; // act: 지금 이어 그리는 동작의 번호 (새 동작이 오면 앞 동작은 멈춤) · swing: 포효할 때 흔들리는 방울
  const air = createAir();
  const bellAt = () => [atX(u) + (706 - AX) * K, u.y - u.z + (895 - AY) * K], bits = (q) => SEASON[q].bits[Math.floor(rnd(0, 3))];
  const petal = (q, x, y, o = {}) => (q === 3 ? { kind: 'dust', x, y, drag: 2, size: rnd(7, 16), life: rnd(600, 1100), color: bits(q), ...o } : { kind: 'leaf', x, y, sway: rnd(14, 40), size: rnd(7, 13), vr: rnd(-5, 5), life: rnd(700, 1300), color: bits(q), ...o });
  const jingle = (color, r = 170) => { const [x, y] = bellAt(); cue('bell'); for (let i = 0; i < 3; i++) sleep(i * 120).then(() => ring(x, y, r + i * 50, color, 620, 1, 8, 'over')); };

  // ── 그림
  function leaves(front) { // 🍂 몸을 감싸고 도는 낙엽 (뒤쪽 → 앞쪽)
    if (S.hide < .02) return; const T = now();
    for (let i = 0; i < 20; i++) { const an = i * 2.4 + T / (i % 2 ? 640 : 820), s = Math.sin(an); if (s > 0 !== front) continue; c.save(); c.globalAlpha *= S.hide; c.translate(Math.cos(an) * (190 + (i % 4) * 28) - 14, -u.h * (.1 + .68 * ((i * .37) % 1)) + s * 26); c.rotate(an * 1.7 + i); leafPath(c, 16 + (i % 3) * 5); c.lineWidth = 3; c.strokeStyle = SEASON[2].edge; c.stroke(); c.fillStyle = SEASON[2].bits[i % 3]; c.fill(); c.restore(); }
  }
  function sway(x, y) { // 방울: 고리를 축으로, 몸이 움직인 만큼 뒤처져 흔들림
    const w = swing, T = now(), f = Math.min(4, (T - w.at) * .06); w.at = T; if (w.x == null || f <= 0) { w.x = x; w.y = y; return w.th; } const vx = (x - w.x) / f, vy = (y - w.y) / f; w.om += (-.028 * w.th - .05 * w.om) * f - (vx - w.vx) * .012 + (vy - w.vy) * .006; w.th = clamp(w.th + w.om * f, -.3, .3); Object.assign(w, { x, y, vx, vy }); return w.th;
  }
  function paint() { // drawUnit 이 자리를 잡아 준 뒤 (발끝이 0,0)
    const a = c.globalAlpha; if (S.rest) return drawEnd(c, art3(art), 0, now() - S.rest); if (S.end != null) return drawEnd(c, art3(art), S.end);
    leaves(false); c.globalAlpha = a * (1 - .28 * S.hide);
    if (S.roar != null) { const L = roarAt(S.roar), [x, y] = hinge(L[L.length >> 1]), im = art[HAECHI_ART.roar]; drawBent(c, im, L); drawBell(c, im, x, y, sway(x, y)); } else bodies();
    c.globalAlpha = a; leaves(true);
  }
  const body = (q) => { const [src, P] = LOOK[q], im = art[src]; return im ? [im, P] : [art[LOOK[0][0]], LOOK[0][1]]; };
  function bodies() { // 계절이 번지는 동안엔 물결치는 금 아래가 새 계절, 위가 앞 계절
    const w = S.wipe, now_ = body(u.row), was = w && body(w.from); if (!w || was[0] === now_[0]) return drawPose(c, now_[0], S.pose, now_[1]);
    const y = -u.h * 1.06 * w.p, T = now() / 90, line = (up) => { c.beginPath(); c.moveTo(-460, up ? -900 : 90); for (let x = -460; x <= 460; x += 20) c.lineTo(x, y + 9 * Math.sin(x * .045 + T) + 5 * Math.sin(x * .11 - T * 1.4)); c.lineTo(460, up ? -900 : 90); c.closePath(); };
    for (const [up, [im, P]] of [[true, was], [false, now_]]) { c.save(); line(up); c.clip(); drawPose(c, im, S.pose, P); c.restore(); }
  }
  const shapes = new Map();
  function tint(col) { // 지금 자세 그대로의 한 빛깔 (맞는 순간의 흰빛·서리·굳은 빛)
    const [im, P] = body(u.row), key = u.row + S.pose + col, [x, y, w, hh, ox, oy] = P[S.pose]; if (!shapes.has(key)) { const k = document.createElement('canvas'), g = k.getContext('2d'); k.width = w >> 1; k.height = hh >> 1; g.drawImage(im, x, y, w, hh, 0, 0, k.width, k.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, k.width, k.height); shapes.set(key, k); }
    c.drawImage(shapes.get(key), (ox - AX) * K, (oy - AY) * K, w * K / SC, hh * K / SC);
  }
  function warm() { // 싸움 전에: 그림을 그래픽 칩에 올리고 휘는 셈을 미리 해 둠 (포효 첫 순간에 멈칫하지 않게). 한꺼번에 하면 0.1초 멈춰서 할 일을 잘게 나눠 돌려줌 → 부르는 쪽이 한 장면에 하나씩
    const all = [0, 1, 2, 3], jobs = [...all.map((q) => () => { const [im, P] = body(q); drawPose(c, im, 'idle', P); }), ...all.map((q) => () => haechiFace(art, q)), ...[0, 200, 420, 700, 1300].map((ms) => () => drawBent(c, art[HAECHI_ART.roar], roarAt(ms))), () => drawMerry(c, art, 0), ...acts.warm()];
    return jobs.map((job) => () => { c.save(); c.globalAlpha = .004; c.scale(.02, .02); job(); c.restore(); });
  }
  const sky = () => seasonSky(c, leafPath, air, S, now());
  // 체력 막대의 계절 눈금 (4분의 1마다)
  function marks(x, y, w, hh) { const k = S.base / u.max; for (let i = 1; i < 4; i++) { const X = x + w * k * (1 - i / 4); c.fillStyle = '#2a190d'; c.fillRect(X - 2.5, y - 3, 5, hh + 6); c.fillStyle = SEASON[i].color; c.beginPath(); c.arc(X, y + hh + 9, 6.5, 0, TAU); c.lineWidth = 4; c.strokeStyle = '#2a190d'; c.stroke(); c.fill(); } }

  // ── 계절이 바뀜: 새 계절이 발끝에서 뿔까지 번져 올라감
  async function spread(q, ms, n = 3) {
    S.wipe = { from: u.row, p: 0 }; u.row = q; S.from = S.to; S.to = q; S.mix = 0; let k = 0;
    await tween(ms, (p) => { if (!S.wipe) return; S.wipe.p = p * .9; S.mix = p; if (k++ % 2) return; const y = u.y - u.h * .9 * p; burst(n, () => petal(q, atX(u) + rnd(-170, 150), y + rnd(-16, 16), { vx: rnd(-90, 90), vy: rnd(-150, -30) })); burst(1, () => ({ kind: 'dot', x: atX(u) + rnd(-120, 110), y, size: rnd(60, 110), life: 260, color: SEASON[q].color })); }, E.io);
    S.wipe = null;
  }
  async function change(e) {
    const q = e.season, D = SEASON[q]; still(); focus(u.x - 90, 340, 1.05, 260); call(e.again ? t('다시 봄') : `${t(D.name)} · ${t(D.move)}`, D.color); jingle(D.color); tween(300, (p) => { if (q !== 2) S.hide = Math.min(S.hide, 1 - p); }); await sleep(200);
    await spread(q, e.again ? 900 : 620); cue(['heal', 'roar', 'whoosh', 'gale'][q]); squash(u, .1); ring(u.x, u.y, 380, D.color, 640, .32, 22); shake(q === 1 ? 14 : 6); burst(24, () => { const an = rnd(0, TAU), s = rnd(120, 420); return petal(q, atX(u) + Math.cos(an) * 60, midY(u) + Math.sin(an) * 60, { vx: Math.cos(an) * s, vy: Math.sin(an) * s * .7, drag: 2.4 }); });
    if (e.again) { flash(.3, '#ffe3ef'); setHp(u, u.hp + e.again); S.base = u.hp; pop(u, `+${e.again}`, 'heal'); } if (q === 2) tween(420, (p) => { S.hide = p; }); await sleep(320); unfocus();
  }

  // ── 공격
  function bolt(x, y) { // ⚡ 하늘에서 내리꽂히는 천둥
    const zig = () => { const p = [[x + rnd(-40, 40), -30]]; for (let i = 1; i < 9; i++) p.push([lerp(p[0][0], x, i / 9) + rnd(-38, 38), lerp(-30, y, i / 9)]); p.push([x, y]); return p; }, A = [zig(), zig()];
    fx(360, (p) => { c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; const P = A[p < .4 ? 0 : 1]; for (const [w, col] of [[26, '#ffb52e'], [12, '#fff08a'], [5, '#ffffff']]) { c.globalAlpha = (1 - p) * (w > 20 ? .5 : 1); c.strokeStyle = col; c.lineWidth = w * (1 - p * .6); c.beginPath(); P.forEach(([a, b]) => c.lineTo(a, b)); c.stroke(); } const s = 420 * (1 - p); c.globalAlpha = 1 - p; c.drawImage(glow('#ffe27a'), x - s / 2, y - s / 2, s, s); });
  }
  // 🌿 봄: 가시 돋친 고목 뿌리가 땅을 뚫고 솟았다가 도로 파고듦 (솟기 0~4 → 꽃 피며 버티기 5~7 → 거꾸로 들어가기)
  const RISE = 36, SINK = 56; function rootAt(ms, all) { const back = all - ms; if (back < SINK * 5) return Math.max(0, Math.floor(back / SINK)); return ms < RISE * 5 ? Math.floor(ms / RISE) : Math.min(7, 5 + Math.floor((ms - RISE * 5) / 60)); }
  function rootPic(kind, x, y, s, all, layer, at = (ms) => rootAt(ms, all)) { fx(all, (p) => { const im = art[HAECHI_ART.root], n = at(p * all); if (!im || n < 0) return; const [a, b, w, hh, ox, oy] = ROOT[kind][n], k = s / ROOT_U[kind]; c.translate(x, y); c.scale(k, k); c.drawImage(im, a, b, w, hh, -ox, -oy, w, hh); }, layer); }
  const soil = (x, y, n, v) => burst(n, () => ({ kind: 'rock', x: x + rnd(-24, 24), y, vx: rnd(-230, 230) * v, vy: rnd(-460, -170) * v, g: 1300, floor: y + rnd(0, 14), size: rnd(3, 7.5), vr: rnd(-9, 9), life: rnd(450, 800), color: ['#5a3b24', '#7a5434', '#3f2918'][Math.floor(rnd(0, 3))] })); // 흙 부스러기
  function roots(x, y, s, i, layer) { dust(x, y, 4, 1.2); soil(x, y, 6, .8); rootPic(i % 2 ? 'a' : 'b', x, y, s, 470, layer); sleep(200).then(() => burst(3, () => petal(0, x + rnd(-30, 10), y - s * rnd(.8, 1.6), { vx: rnd(-90, 20), vy: rnd(-120, -30) }))); }
  async function mark(v, y, s, [halo, edge, core]) { // 노리는 펫의 발밑이 먼저 빛나며 갈라짐: 누가 맞는지 보임 (빛깔 셋: 번짐 · 테 · 속)
    const x = atX(v); focus(x + 130, y - 150, 1.12, 260); fx(620, (p) => { const q = Math.min(1, p * 4), al = Math.min(1, (1 - p) * 2.2); c.translate(x, y); c.scale(1, .34); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * .85; const R = s * 2.1 * q; c.drawImage(glow(halo), -R, -R, R * 2, R * 2); c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = i * .7 + .3, r = s * 1.45 * q * (.75 + .25 * Math.sin(i * 5)); for (const [w, col] of [[9, edge], [4, core]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * .5 + Math.sin(i * 9) * 9, Math.sin(a) * r * .5); c.lineTo(Math.cos(a + .12) * r, Math.sin(a + .12) * r); c.stroke(); } } }, v); await sleep(170);
  }
  function shade(ms, X, Y) { fx(ms, (p) => { const g = c.createRadialGradient(X, Y, 60, X, Y, 360); g.addColorStop(0, 'rgba(6,10,8,.62)'); g.addColorStop(.6, 'rgba(6,10,8,.42)'); g.addColorStop(1, 'rgba(6,10,8,0)'); c.globalAlpha = Math.min(1, p * 8, (1 - p) * 5); c.fillStyle = g; c.fillRect(X - 360, Y - 360, 720, 720); }, u.key); } // 해치에 그늘을 드리워 공격이 도드라지게
  // 굵은 가시덩굴이 펫 앞에서 솟아 뒤로 젖혔다가 채찍처럼 내리침 [장면, 머무는 ms]. 막히면 방패에 튕기고, 빗나가면 펫이 뛰어 피한 빈 땅을 침
  const REACH = { held: 1.48, hit: 2.03, miss: 2.1 }, NEAR = 46, WIND = [[0, 34], [1, 34], [2, 42], [3, 50], [4, 150], [5, 26], [6, 26]], SWING = 310, SLAM = 362, AFTER = { held: [[7, 70], [10, 90], [6, 80], [10, 70], [11, 60], [12, 55], [13, 55]], hit: [[8, 230], [10, 90], [11, 60], [12, 55], [13, 55]], miss: [[9, 330], [10, 90], [11, 60], [12, 55], [13, 55]] };
  async function whip(v, x, y, s, how, layer, hop) { // x: 덩굴 끝이 닿을 자리 (밑동은 NEAR 만큼 앞쪽 빈 땅)
    const list = [...WIND, ...AFTER[how]], all = list.reduce((n, [, ms]) => n + ms, 0), at = (ms) => { for (const [k, d] of list) { if (ms < d) return k; ms -= d; } return 13; }, bx = x + REACH[how] * s, by = y + NEAR;
    await mark(v, y, s, ['#ffc34a', '#ff9a2e', '#fff2b0']); if (skipping()) return;
    cue('quake'); shake(12); crack(bx, by, 110); dust(bx, by, 9, 1.6); soil(bx, by, 20, 1.2); shade(all, atX(u) - 10, u.y - 190); rootPic('whip', bx, by, s, all, layer, at); // 해치에 그늘을 드리워 덩굴이 도드라지게
    sleep(SWING).then(() => { if (skipping()) return; cue('whoosh', .7); hop?.(); fx(230, (p) => { // 휘두른 자리에 남는 바람 자국
      const a0 = -.5, a1 = -2.9, head = lerp(a0, a1, Math.min(1, p * 2.6)), tail = lerp(a0, a1, clamp(p * 1.7 - .55, 0, 1)), R = s * 3.1; c.translate(bx, by - s * .9); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) * .55 * clamp(p * 6 - .6, 0, 1); c.fillStyle = '#ffe7b0'; c.beginPath(); for (let i = 0; i <= 18; i++) { const a = lerp(tail, head, i / 18); c.lineTo(Math.cos(a) * R, Math.sin(a) * R * .95); } for (let i = 18; i >= 0; i--) { const a = lerp(tail, head, i / 18), r = R * (1 - .34 * (i / 18)); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * .95); } c.closePath(); c.fill(); }, layer); });
    await sleep(SLAM); if (skipping()) return; const hx = x, low = how === 'miss'; shake(low ? 17 : 20); burst(14, () => petal(0, hx + rnd(-40, 90), y - s * rnd(.6, 2), { vx: rnd(-260, 160), vy: rnd(-300, -60) }));
    if (how !== 'held') { cue('quake'); ring(hx, y, low ? 190 : 230, '#ffe2b0', 440, .32, 18); crack(hx, y, low ? 150 : 120); dust(hx, y, low ? 16 : 11, 2); soil(hx + 20, y, low ? 14 : 10, low ? .8 : 1); }
  }
  const acts = createActs(h, { mark, shade, soil, petal, bolt });
  const still = () => { act++; S.pose = 'idle'; };
  async function run(n, list) { for (const [k, ms, f] of list) { if (act !== n) return; S.pose = k; await tween(ms, (p) => { if (act === n) f?.(p); }, E.lin); } } // 그림을 차례로 갈아 끼움
  const set = (sx, sy) => { u.sx = sx; u.sy = sy; }, soft = (p) => 1 - (1 - p) ** 3;
  async function rear(big) { // 웅크려 힘을 모았다가 앞발을 들고 우뚝
    const n = ++act; sleep(130).then(() => cue('whoosh', .7)); await run(n, [['idle', 50, (p) => set(1 + .02 * p, .97 - .06 * p)], ['p1', 83, (p) => set(1, 1.05 - .07 * p)], ['p6', 300, (p) => set(1 + .012 * soft(p), 1 - .025 * soft(p))], ['i1', 50, () => set(1, 1)], ['lift', 34], ['i2', 50], ['p2', big ? 330 : 250, (p) => set(1, 1 + .02 * soft(p))]]);
  }
  async function slam(big) { // 쿵: 두 앞발로 내리찍고, 잠시 버티다 일어섬
    const n = act; await run(n, [['i3', 50, () => set(1, 1)], ['p3', 50], ['i4', 1, () => set(1, .98)]]); run(n, [['i4', 300, (p) => set(1, .98 + .02 * p)], ['p3', 100], ['p1', 100, (p) => set(1, 1 + .06 * p)], ['idle', 84, (p) => set(1, .93 + .07 * soft(p))]]);
    const x = atX(u) - 165; cue('quake'); shake(big ? 28 : 16); h.hitstop(big ? 80 : 50); ring(x, u.y, big ? 380 : 260, SEASON[u.row].color, 620, .32, big ? 28 : 20); crack(x, u.y, big ? 220 : 130); dust(x, u.y, 12, 2); return x;
  }
  function hurt(big) { // 맞음: 고개가 젖혀졌다가 → 휘청 → 버티고 → 제자리
    if (S.roar != null || S.end != null || S.rest) return; const n = ++act, ox = (a, b) => (p) => { u.ox = lerp(a, b, p); }, back = ['idle', big ? 100 : 84, (p) => { u.ox = (big ? 12 : 4) * (1 - soft(p)); u.sy = .965 + .035 * soft(p); }]; u.rot = 0; set(1, 1);
    run(n, big ? [['h1', 84, ox(6, 18)], ['h2', 200, (p) => { u.ox = 18 + 22 * soft(p); }], ['h3', 217, ox(40, 30)], ['h4', 150, ox(30, 12)], back] : [['h1', 100, ox(4, 12)], ['h4', 100, ox(12, 4)], back]);
  }
  const under = (y) => Object.values(by).filter((v) => v !== u && !v.out && v.y <= y).sort((p, r) => r.y - p.y)[0]?.key || 'mid'; // 그 줄까지의 펫 바로 앞에 그림
  async function attack(a, x, e, y, st) {
    if (e.turned) await change(e); const q = e.season, D = SEASON[q], out = async () => { unfocus(); move(u, { rot: 0 }, 240); await move(u, { ox: 0 }, 320, E.io); };
    if (e.gust) { // 가을 회오리 · 겨울 서리 방울: 모두에게
      const all = [e, ...e.gust].sort((p, r) => by[r.t].x - by[p.t].x), cold = q === 3; call(t(cold ? '서리 방울' : '낙엽 회오리'), D.color); focus(620, 350, 1.02, 380); move(cam, { dim: .3 }, 280); if (!cold) tween(260, (p) => { S.hide = 1 - p; });
      if (cold) { for (let i = 0; i < 2; i++) { still(); jingle(D.color, 240); await move(u, { rot: .035 }, 110); await move(u, { rot: -.035 }, 150); } } await rear(true); await slam(true); flash(.25, cold ? '#e6f7ff' : '#ffe2b8');
      if (!cold) { const lay = under(576); await acts.twister(all, lay, (g, v) => (g.save ? tails(v, by[g.save], g) : land(a, v, g, { color: D.color }))); move(cam, { dim: 0 }, 260); tween(420, (p) => { S.hide = p; }); return out(); } cue('gale'); gale(1150);
      const wind = (async () => { for (let i = 0; i < 26 && !skipping(); i++) { burst(5, () => petal(q, atX(u) - rnd(60, 200), u.y - rnd(10, 330), { vx: rnd(-1450, -760), vy: rnd(-120, 160), drag: .4, size: rnd(9, 24), life: rnd(560, 900) })); if (i % 4 === 0) shake(7); await sleep(34); } })(); await sleep(230);
      for (const g of all) { const v = by[g.t]; if (!g.save) acts.frost(v); await sleep(34); if (g.save) tails(v, by[g.save], g); else land(a, v, g, { color: D.color }); if (!g.miss && !g.save) { if (!g.ko) acts.toss(v, 46, 380); snow(atX(v), midY(v), 8); } await sleep(120); }
      await wind; move(cam, { dim: 0 }, 260); return out();
    }
    const big = !!e.blow, how = st ? 'held' : e.miss ? 'miss' : 'hit', gx = atX(x) + (st ? 122 : 6), gy = x.y + 6, hop = (dodge) => () => { if (e.miss) land(a, x, e, { dodge }); }; focus(820, 340, 1.04, 380); if (big) { call(t('천둥 발구르기'), D.color); move(cam, { dim: .36 }, 260); } if (q === 3) jingle(D.color, 150); if (q === 2) tween(200, (p) => { S.hide = 1 - p * .7; });
    if (big) for (let i = 0; i < 2; i++) sleep(200 + i * 190).then(() => { flash(.18, '#fff3b8'); bolt(u.x + rnd(-200, 160), u.y - 470); }); await rear(big); const X0 = await slam(big);
    if (q === 0) { const s0 = st ? 80 : 74, n = X0 - gx - REACH.hit * s0 > 190 ? 3 : 0, lay = n ? under(x.y + NEAR) : 'mid'; for (let i = 1; i <= n; i++) { roots(lerp(X0, gx + REACH.hit * s0 + 80, i / n), lerp(u.y, x.y, i / (n + 1)) + 4, 60 + i * 9, i, lay); shake(6); await sleep(70); } await whip(x, gx, gy, s0, how, lay, hop({ far: 118, up: 74, hold: 420 })); }
    else if (q === 1) await acts.boulder(x, gx, gy, big ? 62 : 46, how, big, hop({ far: 128, up: 70, hold: 460 })); else if (q === 2) await acts.saw(x, gx, gy, 46, how, hop({ far: 16, up: 168 })); else await acts.crown(x, gx, gy, st ? 58 : 66, how, [X0, u.y], under(x.y + 1), hop({ far: 150, up: 62, hold: 460 }));
    if (!e.miss) land(a, x, e, { color: D.color, heavy: true, st, smash: q < 2 && !st }); if (!e.miss && !st) x.z = 0; if (q === 3 && how === 'hit' && !e.ko) acts.toss(x); await sleep([460, big ? 560 : 480, 380, 520][q]); if (big) move(cam, { dim: 0 }, 260); if (q === 2) tween(420, (p) => { S.hide = .3 + .7 * p; }); await out();
  }
  function bud(g) { // 🌱 새순이 돋아 상처가 아묾
    sleep(260).then(() => { if (skipping()) return; cue('heal'); ring(u.x, u.y, 260, '#ffc4dc', 620); burst(20, () => petal(0, atX(u) + rnd(-140, 110), u.y - rnd(0, 120), { vx: rnd(-20, 20), vy: rnd(-230, -110) })); u.flash = .35; u.flashC = '#ffd3e4'; setHp(u, u.hp + g.heal); pop(u, `+${g.heal}`, 'heal', -10); });
  }
  function veiled() { const X = atX(u), Y = midY(u); burst(12, () => { const an = rnd(0, TAU), s = rnd(140, 380); return petal(2, X, Y, { vx: Math.cos(an) * s, vy: Math.sin(an) * s, drag: 2.4, size: rnd(10, 17) }); }); if (S.veils++ < 4) pop(u, t('빗맞음'), 'miss', 78); }

  // ── 처음: 어둠 속 방울 소리 → 꽃잎이 모이고 → 앞발로 쿵 → 하늘과 원정대를 향해 포효
  async function enter() {
    S.pose = 'p2'; const swirl = () => burst(16, () => { const an = rnd(0, TAU), d = rnd(200, 380); return petal(0, u.x + Math.cos(an) * d, u.y - 150 + Math.sin(an) * d * .7, { vx: -Math.cos(an) * d * 1.5, vy: -Math.sin(an) * d, drag: .6, life: 760 }); });
    for (let i = 0; i < 2; i++) { cue('bell'); ring(u.x, u.y, 210 + i * 90, '#ffd3e4', 640); swirl(); await sleep(430); }
    sleep(200).then(() => { S.pose = 'i3'; }); await move(u, { z: 0 }, 300, E.in); const n = ++act; cue('quake'); shake(30); flash(.45, '#fff0f6'); ring(u.x, u.y, 440, '#ffd3e4', 760, .32, 30); crack(u.x - 60, u.y, 260); dust(u.x, u.y, 26, 3.4); burst(40, () => petal(0, u.x + rnd(-220, 220), u.y - rnd(0, 40), { vx: rnd(-220, 220), vy: rnd(-520, -160), g: 260 })); keep.gasp(t('우아, 크다!'), 1500);
    await run(n, [['i4', 380, (p) => set(1 + .05 * (1 - soft(p)), .9 + .1 * soft(p))], ['p3', 100], ['p1', 100, (p) => set(1, 1 + .06 * p)], ['idle', 84, (p) => set(1, .93 + .07 * soft(p))], ['idle', 140]]);
    S.roar = 0; swing.x = null; focus(u.x - 60, 330, 1.05, 500); const mouth = (px, py) => [u.x + (px - AX) * K, u.y + (py - AY) * K], herd = Object.values(by).filter((p) => p.isPet && !p.out && !p.down), k = calm ? .4 : 1; let blow = 0; cue('inhale');
    const howl = (X, Y, an, r, w) => fx(640, (p) => { const q = E.out(p); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; for (const [d, al, lw] of [[0, .5, 1], [.13, .3, .6], [.25, .16, .4]]) { const R = 92 + r * Math.max(0, q - d); c.globalAlpha = al * Math.min(1, p * 9) * (1 - p) ** 1.3; c.strokeStyle = '#ffe9d2'; c.lineWidth = w * lw * (.7 + q * 1.5); c.beginPath(); c.ellipse(X - Math.cos(an) * 34, Y - Math.sin(an) * 34, R, R * .86, an, -.62 + q * .1, .62 - q * .1); c.stroke(); } }); // 소리 물결: 입 앞에서 나가는 쪽으로만 퍼짐 (얼굴을 가리지 않게)
    const wave = async (px, py, an, ms, r, power) => { const [X, Y] = mouth(px, py), n = Math.round(ms / 125); cam.lx = X; cam.ly = Y; cam.lines = calm ? 0 : .7; for (let i = 0; i < n && !skipping(); i++) { const q = Math.sin(Math.PI * (i + 1) / (n + 1)); howl(X, Y, an + rnd(-.06, .06), r * (.8 + .4 * q), 10 + 8 * q); shake((power + 4 * q) * k); await sleep(125); } };
    sleep(ROAR_AT.sky).then(() => { cue('bellow'); burst(14, () => petal(0, mouth(690, 490)[0] + rnd(-40, 40), mouth(690, 490)[1], { vx: rnd(-260, 200), vy: rnd(-520, -220), g: 300 })); return wave(690, 490, -2.25, ROAR_AT.foe - ROAR_AT.sky - 200, 360, 6); });
    sleep(ROAR_AT.foe - 40).then(async () => { focus(650, 380, 1.035, 420); tween(200, (p) => { blow = p; }); wave(630, 700, Math.PI - .12, ROAR_AT.shut - ROAR_AT.foe - 120, 640, 8); // 원정대가 소리에 밀려 버팀
      while (S.roar != null && S.roar < ROAR_AT.shut - 60 && !skipping()) { burst(3, () => petal(0, u.x - rnd(150, 260), u.y - rnd(40, 400), { vx: rnd(-1250, -700), vy: rnd(-140, 170), drag: .5, life: rnd(600, 950) })); await sleep(55); } move(cam, { lines: 0 }, 260); tween(420, (p) => { blow = 1 - p; }, E.io); });
    await tween(ROAR_AT.all, (p) => { S.roar = p * ROAR_AT.all; herd.forEach((v, i) => { v.ox = -blow * (36 + 6 * Math.sin(now() / 47 + i * 2)) * k; v.rot = -blow * (.17 + .03 * Math.sin(now() / 38 + i)) * k; }); }, E.lin); S.roar = null; for (const v of herd) v.ox = v.rot = 0;
    const [nx, ny] = mouth(600, 660); burst(7, () => ({ kind: 'dust', x: nx + rnd(-8, 8), y: ny, vx: rnd(-130, -50), vy: rnd(-40, 10), drag: 1.6, size: rnd(12, 24), life: rnd(500, 850), color: '#efe6da' })); cue('snort'); await sleep(260); // 거친 숨을 훅 내쉬고 마무리
  }

  // ── 끝: 쓰러지지 않고, 봄이 돌아와 방울이 울리면 아기 해치가 되어 최고라고 해 줌
  async function bow() {
    if (S.done) return; S.done = true; u.down = false; h.hush?.(); keep.gasp(t('어…?'), 1500); tween(300, (p) => { S.hide = Math.min(S.hide, 1 - p); }); await sleep(620); still(); u.jit = 0; await move(u, { ox: 0, rot: 0, sx: 1, sy: 1 }, 200, E.io); await sleep(260);
    focus(u.x - 60, 360, 1.03, 600); if (u.row) await spread(0, 1100, 4); else { burst(30, () => petal(0, atX(u) + rnd(-190, 170), u.y - rnd(0, 420), { vy: rnd(-120, -30) })); await sleep(420); }
    const chips = (n) => burst(n, () => { const an = rnd(0, TAU), s = rnd(120, 420); return { kind: 'rock', x: atX(u) - 60 + Math.cos(an) * rnd(40, 170), y: u.y - 240 + Math.sin(an) * rnd(40, 180), vx: Math.cos(an) * s, vy: Math.sin(an) * s - 160, g: 1500, floor: u.y + rnd(-60, 20), size: rnd(4, 10), vr: rnd(-9, 9), life: rnd(600, 1100), color: ['#8a5a34', '#b07c4a', '#5a3b24', '#4d6b2c'][Math.floor(rnd(0, 4))] }; }); // 껍질 부스러기
    const at = (ms, f) => sleep(ms).then(f), [bx, by] = [u.x + BABY[0], u.y + BABY[1]]; S.end = 0;
    at(END.RING, () => cue('bell')); at(END.RING + 420, () => cue('bell')); END.CRACK.forEach((ms, i) => at(ms, () => { cue('split', 1 + i * .12); shake(5 + i * 4); chips(3 + i * 4); })); at(END.SPLIT + 60, () => cue('inhale')); at(END.BURST, () => { cue('quake'); cue('shine'); shake(20); flash(.4, '#fff0c4'); ring(bx, by, 420, '#ffe2a0', 700, .32, 26); dust(bx, by, 14, 2.2); chips(26); }); at(END.POP, () => cue('peep')); at(END.POP + 180, () => move(cam, { x: bx - 14, y: by - 140, z: 1.82 }, 560, E.io)); at(END.TOK, () => { cue('tok'); cue('peep', 1.1); }); at(END.HOP, () => cue('peep', 1.2)); at(END.HOP + 620, () => cue('tok', .7));  at(END.UP, () => { cue('shine'); keep.joy('', 2600); });
    for (let i = 0; i < 4; i++) at(END.CHEER + i * 340, () => cue('peep', 1.3 + i * .08)); at(END.CHEER, pets); at(END.CHEER + 700, () => { unfocus(700); keep.joy(t('우리를 인정해 준 거야!'), 3200); });
    await tween(END.all, (p) => { S.end = p * END.all; }, E.lin); S.end = null; S.rest = now() || 1;
  }
  function settle(win, last = 0) { still(); Object.assign(S, { wipe: null, roar: null, end: null, from: win ? 0 : last, mix: 1, hide: !win && last === 2 ? 1 : 0, done: win }); S.to = S.from; u.row = S.to; u.down = false; u.alpha = 1; u.flash = 0; if (win) S.rest = now() || 1; } // 건너뛰었을 때
  const face = () => haechiFace(art, u.row); // 차례 얼굴패: 지금 계절의 얼굴
  return { u, face, get small() { return !!S.rest || S.end != null && small(S.end); }, get busy() { return S.roar != null || S.end != null; }, paint, tint, warm, hurt, sky, marks, attack, bud, veiled, enter, bow, settle, get color() { return SEASON[S.to].color; }, petals: () => burst(46, () => petal(0, rnd(120, 1160), rnd(-60, 40), { vx: rnd(-50, 30), vy: rnd(90, 260), life: rnd(1600, 2800) })) };
}
