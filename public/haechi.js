// 🌳 숲의 해치 ('숲의 심장'의 수호자): 계절마다 다른 몸과 공격 · 계절이 바뀌는 장면 · 다 이기면 앉아서 고개를 끄덕이는 마지막 장면.
// 규칙은 expedition.js (HEART · guardian), 여기는 그림과 움직임만. battle.js 가 도구를 건네고 부름
import { t } from './i18n.js';
import { W, H, TAU, clamp, lerp, rnd, E } from './stage-kit.js';

export const HAECHI_BOW = '/assets/props/haechi-bow.webp';
export const HAECHI_FOE = { cw: 539, ch: 542, h: 424, ax: 291.2, disc: [.3, .46, 2.2] }; // foe-haechi.webp: 서기·공격·맞기 × 봄·여름·가을·겨울
// 마지막 장면 시트 (칸 순서: 서기 0 · 내려앉는 중 1~6 · 앉기 7 · 끄덕임 ~16 · 부드러운 얼굴 ~25 · 앞발 26·27 · 방울 28 · 웃음 ~36). head~neck 사이는 웃을 때 늘어나는 곳
const Z = HAECHI_FOE.h / HAECHI_FOE.ch, BOW = { cw: 554, ch: 496, ax: 229.7, cols: 8, foot: 21.7, head: 224, neck: 404 }, SIT = 7, NOD = 16, SOFT = 25, LOW = 26, NEAR = 27, TAP = 28, LAUGH = 36;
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
const chuckle = (ms) => { if (ms < 0 || ms >= 1840) return 0; const k = Math.floor(ms / 460); return [7.7, 6.5, 4.7, 3][k] * Math.sin(((ms / 460) % 1) * Math.PI) ** 2; }; // 허허허허: 머리와 가슴만 네 번 들썩
export function drawBow(c, im, f, b = 0) { // 발끝이 (0,0). b: 머리가 들린 높이
  if (!im) return; const sx = (f % BOW.cols) * BOW.cw, sy = Math.floor(f / BOW.cols) * BOW.ch, x = -BOW.ax * Z, w = BOW.cw * Z, top = (BOW.foot - BOW.ch) * Z, cut = (y0, y1, l0, l1) => c.drawImage(im, sx, sy + y0, BOW.cw, y1 - y0, x, top + y0 * Z - l0, w, (y1 - y0) * Z + l0 - l1 + (y1 < BOW.ch ? .6 : 0));
  if (b < .05) return cut(0, BOW.ch, 0, 0);
  const N = 9, lift = (q) => { const p = 1 - q; return b * p * p * (3 - 2 * p); }; cut(0, BOW.head, b, b); for (let i = 0; i < N; i++) cut(lerp(BOW.head, BOW.neck, i / N), lerp(BOW.head, BOW.neck, (i + 1) / N), lift(i / N), lift((i + 1) / N)); cut(BOW.neck, BOW.ch, 0, 0);
}
export const drawMerry = (c, im, ms) => drawBow(c, im, LAUGH, chuckle(ms % 3600)); // 웃으며 쉬는 모습 (가끔 다시 허허)

export function createHaechi(u, h) {
  const { c, art, now, tween, sleep, move, burst, fx, ring, crack, rocks, dust, shake, flash, call, focus, unfocus, cam, cue, pop, land, by, tails, atX, midY, squash, setHp, spike, snow, gale, slash, keep, glow, leafPath, drawSprite, calm, skipping, pets } = h;
  const S = { from: 0, to: 0, mix: 1, wipe: null, hide: 0, bow: null, merry: 0, base: u.max, done: false, veils: 0 }; u.row = 0;
  const air = createAir();
  const bellAt = () => [atX(u) - 87, u.y - u.z - 106], bits = (q) => SEASON[q].bits[Math.floor(rnd(0, 3))];
  const petal = (q, x, y, o = {}) => (q === 3 ? { kind: 'dust', x, y, drag: 2, size: rnd(7, 16), life: rnd(600, 1100), color: bits(q), ...o } : { kind: 'leaf', x, y, sway: rnd(14, 40), size: rnd(7, 13), vr: rnd(-5, 5), life: rnd(700, 1300), color: bits(q), ...o });
  const jingle = (color, r = 170) => { const [x, y] = bellAt(); cue('bell'); for (let i = 0; i < 3; i++) sleep(i * 120).then(() => ring(...(() => { const b = bellAt(); return S.bow ? b : [x, y]; })(), r + i * 50, color, 620, 1, 8, 'over')); };

  // ── 그림
  function leaves(front) { // 🍂 몸을 감싸고 도는 낙엽 (뒤쪽 → 앞쪽)
    if (S.hide < .02) return; const T = now();
    for (let i = 0; i < 20; i++) { const an = i * 2.4 + T / (i % 2 ? 640 : 820), s = Math.sin(an); if (s > 0 !== front) continue; c.save(); c.globalAlpha *= S.hide; c.translate(Math.cos(an) * (150 + (i % 4) * 24) - 14, -u.h * (.1 + .68 * ((i * .37) % 1)) + s * 26); c.rotate(an * 1.7 + i); leafPath(c, 13 + (i % 3) * 4); c.lineWidth = 3; c.strokeStyle = SEASON[2].edge; c.stroke(); c.fillStyle = SEASON[2].bits[i % 3]; c.fill(); c.restore(); }
  }
  function paint(sx, sy) { // drawUnit 이 자리를 잡아 준 뒤 (발끝이 0,0)
    const a = c.globalAlpha, row = (r) => drawSprite(u, art[u.src], sx, r * u.ch, u.cw, u.ch); leaves(false); c.globalAlpha = a * (1 - .28 * S.hide);
    if (S.bow) drawBow(c, art[HAECHI_BOW], S.bow.f, S.bow.b || (S.merry && now() > S.merry ? chuckle((now() - S.merry) % 3600) : 0));
    else if (S.wipe) for (const [r, y, hh] of [[S.wipe.from, -900, 900 - u.h * S.wipe.p], [u.row, -u.h * S.wipe.p, 900]]) { c.save(); c.beginPath(); c.rect(-700, y, 1400, hh); c.clip(); row(r); c.restore(); }
    else row(u.row);
    c.globalAlpha = a; leaves(true);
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
    const q = e.season, D = SEASON[q]; u.frame = 0; focus(u.x - 90, 450, 1.1, 260); call(e.again ? t('다시 봄') : `${t(D.name)} · ${t(D.move)}`, D.color); jingle(D.color); tween(300, (p) => { if (q !== 2) S.hide = Math.min(S.hide, 1 - p); }); await sleep(200);
    await spread(q, e.again ? 900 : 620); cue(['heal', 'roar', 'whoosh', 'gale'][q]); squash(u, .1); ring(u.x, u.y, 380, D.color, 640, .32, 22); shake(q === 1 ? 14 : 6); burst(24, () => { const an = rnd(0, TAU), s = rnd(120, 420); return petal(q, atX(u) + Math.cos(an) * 60, midY(u) + Math.sin(an) * 60, { vx: Math.cos(an) * s, vy: Math.sin(an) * s * .7, drag: 2.4 }); });
    if (e.again) { flash(.3, '#ffe3ef'); setHp(u, u.hp + e.again); S.base = u.hp; pop(u, `+${e.again}`, 'heal'); } if (q === 2) tween(420, (p) => { S.hide = p; }); await sleep(320); unfocus();
  }

  // ── 공격
  function bolt(x, y) { // ⚡ 하늘에서 내리꽂히는 천둥
    const zig = () => { const p = [[x + rnd(-40, 40), -30]]; for (let i = 1; i < 9; i++) p.push([lerp(p[0][0], x, i / 9) + rnd(-38, 38), lerp(-30, y, i / 9)]); p.push([x, y]); return p; }, A = [zig(), zig()];
    fx(360, (p) => { c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; const P = A[p < .4 ? 0 : 1]; for (const [w, col] of [[26, '#ffb52e'], [12, '#fff08a'], [5, '#ffffff']]) { c.globalAlpha = (1 - p) * (w > 20 ? .5 : 1); c.strokeStyle = col; c.lineWidth = w * (1 - p * .6); c.beginPath(); P.forEach(([a, b]) => c.lineTo(a, b)); c.stroke(); } const s = 420 * (1 - p); c.globalAlpha = 1 - p; c.drawImage(glow('#ffe27a'), x - s / 2, y - s / 2, s, s); });
  }
  function sprout(x, y, s) { // 🌱 땅에서 돋는 새순
    const lean = rnd(-.2, .2); burst(3, () => petal(0, x, y - s * .5, { vx: rnd(-60, 60), vy: rnd(-200, -80) })); dust(x, y, 2);
    fx(760, (p) => { const q = p < .22 ? E.back(p / .22) : 1 - E.in(clamp((p - .66) / .34, 0, 1)); c.translate(x, y); c.rotate(lean); c.scale(1, q); c.lineJoin = 'round'; for (const [a, k, col] of [[-.55, .72, '#6fae3c'], [.5, .78, '#7fc046'], [0, 1, '#a6dc62']]) { c.save(); c.rotate(a - Math.PI / 2); c.translate(s * .5 * k, 0); leafPath(c, s * .5 * k); c.lineWidth = 6; c.strokeStyle = '#26401a'; c.stroke(); c.fillStyle = col; c.fill(); c.restore(); } c.fillStyle = '#ffb3d0'; c.strokeStyle = SEASON[0].edge; c.lineWidth = 4; c.beginPath(); c.arc(0, -s, s * .13, 0, TAU); c.stroke(); c.fill(); }, 'mid');
  }
  async function rear(big) { // 웅크렸다가 앞발을 들고 우뚝
    await move(u, { sy: .88, sx: 1.08 }, 170); u.frame = 1; u.sy = .92; u.sx = 1.06; cue('whoosh', .7); await move(u, { sy: 1.05, sx: .98, rot: .07, ox: u.ox - 24 }, big ? 320 : 230, E.back); await sleep(big ? 260 : 130);
  }
  async function slam(big) { // 쿵: 앞발이 땅에 닿는 순간은 납작해진 서기 그림
    await move(u, { rot: -.16, sy: .96 }, 80, E.in); u.frame = 0; u.rot = -.07; u.sy = .8; u.sx = 1.14; move(u, { sy: .96, sx: 1.03, rot: -.03 }, 420, E.back);
    const x = atX(u) - 130; cue('quake'); shake(big ? 28 : 16); h.hitstop(big ? 80 : 50); ring(x, u.y, big ? 380 : 260, SEASON[u.row].color, 620, .32, big ? 28 : 20); crack(x, u.y, big ? 220 : 130); dust(x, u.y, 12, 2); return x;
  }
  async function attack(a, x, e, y, st) {
    if (e.turned) await change(e); const q = e.season, D = SEASON[q], out = async () => { unfocus(); u.frame = 0; move(u, { sx: 1, sy: 1, rot: 0 }, 240); await move(u, { ox: 0 }, 320, E.io); };
    if (e.gust) { // 가을 회오리 · 겨울 서리 방울: 모두에게
      const all = [e, ...e.gust].sort((p, r) => by[r.t].x - by[p.t].x), cold = q === 3; call(t(cold ? '서리 방울' : '낙엽 회오리'), D.color); focus(620, 450, 1.02, 380); move(cam, { dim: .3 }, 280); if (!cold) tween(260, (p) => { S.hide = 1 - p; });
      if (cold) { for (let i = 0; i < 2; i++) { u.frame = 0; jingle(D.color, 240); await move(u, { rot: .035 }, 110); await move(u, { rot: -.035 }, 150); } } await rear(true); await slam(true); cue('gale'); flash(.25, cold ? '#e6f7ff' : '#ffe2b8'); if (cold) gale(1150);
      const wind = (async () => { for (let i = 0; i < 26 && !skipping(); i++) { burst(cold ? 5 : 4, () => petal(q, atX(u) - rnd(60, 200), u.y - rnd(10, 330), { vx: rnd(-1450, -760), vy: rnd(-120, 160), drag: .4, sway: cold ? 0 : rnd(20, 60), size: cold ? rnd(9, 24) : rnd(11, 19), life: rnd(560, 900) })); if (i % 4 === 0) shake(7); await sleep(34); } })(); await sleep(230);
      for (const g of all) { if (g.save) tails(by[g.t], by[g.save], g); else land(a, by[g.t], g, { color: D.color }); if (!cold && !g.miss) slash(atX(by[g.t]), midY(by[g.t]), 84, rnd(-.6, .2), '#ff9a3c', 280); else if (!g.miss) snow(atX(by[g.t]), midY(by[g.t]), 8); await sleep(110); }
      await wind; move(cam, { dim: 0 }, 260); if (!cold) tween(420, (p) => { S.hide = p; }); return out();
    }
    const big = !!e.blow, X = atX(x) + (st ? 124 : 0); focus(820, 500, 1.06, 380); if (big) { call(t('천둥 발구르기'), D.color); move(cam, { dim: .36 }, 260); } if (q === 3) jingle(D.color, 150); if (q === 2) tween(200, (p) => { S.hide = 1 - p * .7; });
    if (big) for (let i = 0; i < 2; i++) sleep(200 + i * 190).then(() => { flash(.18, '#fff3b8'); bolt(u.x + rnd(-180, 200), u.y - 330); }); await rear(big); const X0 = await slam(big);
    for (let i = 1; i <= 5; i++) { const px = lerp(X0, X, i / 5), py = lerp(u.y, x.y, i / 5) + 4, s = 54 + i * 14; if (q === 0) sprout(px, py, s); else if (q === 2) burst(5, () => petal(2, px + rnd(-24, 24), py - rnd(0, 70), { vx: rnd(-460, -180), vy: rnd(-170, 30), size: rnd(11, 18) })); else spike(px, py, s, q === 3 ? ['#6fb7dc', '#dff5ff'] : undefined); shake(big ? 10 : 6); await sleep(50); }
    if (big) { bolt(X, x.y - 20); flash(.5, '#fff3b8'); rocks(X, x.y, 12, 1.2); } if (q === 2) slash(X, midY(x), 116, -.3, '#ff9a3c', 300, .46); if (q === 3 && !e.miss) snow(X, midY(x), 12);
    land(a, x, e, { color: D.color, heavy: true, st }); if (!e.miss && !st) x.z = 0; await sleep(big ? 420 : 300); if (big) move(cam, { dim: 0 }, 260); if (q === 2) tween(420, (p) => { S.hide = .3 + .7 * p; }); await out();
  }
  function bud(g) { // 🌱 새순이 돋아 상처가 아묾
    sleep(260).then(() => { if (skipping()) return; cue('heal'); ring(u.x, u.y, 260, '#ffc4dc', 620); burst(20, () => petal(0, atX(u) + rnd(-140, 110), u.y - rnd(0, 120), { vx: rnd(-20, 20), vy: rnd(-230, -110) })); u.flash = .35; u.flashC = '#ffd3e4'; setHp(u, u.hp + g.heal); pop(u, `+${g.heal}`, 'heal', -10); });
  }
  function veiled() { const X = atX(u), Y = midY(u); burst(12, () => { const an = rnd(0, TAU), s = rnd(140, 380); return petal(2, X, Y, { vx: Math.cos(an) * s, vy: Math.sin(an) * s, drag: 2.4, size: rnd(10, 17) }); }); if (S.veils++ < 4) pop(u, t('빗맞음'), 'miss', 78); }

  // ── 처음: 어둠 속 방울 소리 → 꽃잎이 모이고 → 앞발로 쿵
  async function enter() {
    u.frame = 1; const swirl = () => burst(16, () => { const an = rnd(0, TAU), d = rnd(200, 380); return petal(0, u.x + Math.cos(an) * d, u.y - 150 + Math.sin(an) * d * .7, { vx: -Math.cos(an) * d * 1.5, vy: -Math.sin(an) * d, drag: .6, life: 760 }); });
    for (let i = 0; i < 2; i++) { cue('bell'); ring(u.x, u.y, 210 + i * 90, '#ffd3e4', 640); swirl(); await sleep(430); }
    await move(u, { z: 0 }, 300, E.in); u.frame = 0; cue('quake'); shake(30); flash(.45, '#fff0f6'); squash(u, .22); ring(u.x, u.y, 440, '#ffd3e4', 760, .32, 30); crack(u.x, u.y, 260); dust(u.x, u.y, 26, 3.4); burst(40, () => petal(0, u.x + rnd(-200, 200), u.y - rnd(0, 40), { vx: rnd(-220, 220), vy: rnd(-520, -160), g: 260 })); keep.gasp(t('우아, 크다!'), 1500); await sleep(430);
    u.frame = 1; cue('roar'); focus(u.x - 40, 400, 1.2, 300); cam.lx = u.x - 90; cam.ly = u.y - 330; cam.lines = calm ? 0 : .8; for (let i = 0; i < 4; i++) { ring(u.x - 95, u.y - 300, 260, '#ffe0ec', 420, 1, 12, 'over'); shake(12); await sleep(130); } move(cam, { lines: 0 }, 200); await sleep(180); u.frame = 0; squash(u, .06);
  }

  // ── 끝: 쓰러지지 않고, 봄이 돌아와 앉아서 인정해 줌
  async function bow() {
    if (S.done) return; S.done = true; u.down = false; h.hush?.(); keep.gasp(t('어…?'), 1500); tween(300, (p) => { S.hide = Math.min(S.hide, 1 - p); }); await sleep(260); await move(u, { ox: 0, rot: 0, sx: 1, sy: 1 }, 300, E.io); u.frame = 0; u.jit = 0; squash(u, .06); await sleep(300);
    focus(u.x - 90, 450, 1.12, 600); jingle('#ffd3e4'); if (u.row) await spread(0, 1100, 4); else { burst(30, () => petal(0, atX(u) + rnd(-170, 150), u.y - rnd(0, 330), { vy: rnd(-120, -30) })); await sleep(620); }
    const B = S.bow = { f: 0, b: 0 }, run = (a, b, ms) => tween(ms, (p) => { B.f = Math.round(lerp(a, b, p)); }, E.lin), AT = [133, 200, 233, 267, 300, 333];
    await tween(366, (p) => { const ms = p * 366; B.f = AT.filter((x) => ms >= x).length; }, E.lin); B.f = SIT; cue('thud'); shake(6); u.sy = .965; u.sx = 1.02; move(u, { sx: 1, sy: 1 }, 300, E.back); for (const d of [-90, 70, 130]) dust(u.x + d, u.y + 4, 4, 1.4); await sleep(900); // 휙 앉음
    await run(SIT, NOD, 360); await sleep(200); await run(NOD, SIT, 300); await run(SIT, NOD, 300); await sleep(320); unfocus(700); await run(NOD, SOFT, 340); await sleep(180); B.f = LOW; await sleep(100); B.f = NEAR; await sleep(100);
    B.f = TAP; jingle('#ffe27a', 220); keep.joy(t('우리를 인정해 준 거야!'), 3200); pets(); burst(26, () => petal(0, rnd(200, 1160), rnd(-30, 60), { vx: rnd(-40, 20), vy: rnd(60, 190), life: rnd(1500, 2400) })); await sleep(420); B.f = NEAR; await sleep(100); B.f = LOW; await sleep(100);
    await run(29, LAUGH, 270); cue('hoho'); await tween(1840, (p) => { B.b = p < 1 ? chuckle(p * 1840) : 0; }, E.lin); S.merry = now() + 1500; await sleep(300);
  }
  function settle(win, last = 0) { Object.assign(S, { wipe: null, from: win ? 0 : last, mix: 1, hide: !win && last === 2 ? 1 : 0, done: win }); S.to = S.from; u.row = S.to; u.down = false; u.alpha = 1; u.flash = 0; if (win) { S.bow = { f: LAUGH, b: 0 }; S.merry = now() + 900; } } // 건너뛰었을 때
  return { u, get sitting() { return !!S.bow; }, paint, sky, marks, attack, bud, veiled, enter, bow, settle, get color() { return SEASON[S.to].color; }, petals: () => burst(46, () => petal(0, rnd(120, 1160), rnd(-60, 40), { vx: rnd(-50, 30), vy: rnd(90, 260), life: rnd(1600, 2800) })) };
}
