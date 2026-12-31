// 🗺️ 원정 길: 떠나면 농장이 사라지고 화면 전체가 동굴이 됨. 원정대가 달려가고 갈림길마다 표지판을 골라 나아감 (전투는 battle.js 가 같은 자리에서 이어받음).
// 규칙·결과는 서버가 정함: api.move/event/retreat 의 답을 연출만 함. 화면은 1280×720 캔버스 하나, HTML 단추 없음.
import { t, tr } from './i18n.js';
import { cmdAt, canCommand, floorShown, HEART_STAR, THEMES, stageOf, recOf, EXP_GUIDE, layersOf, GIFTS, EXP_WARN, EXP_LUNCH, EXP_LUNCH_LOW, EXP_LUNCH_WARN, lunchTurns, EXP_PIECES, TROPHIES, LEGENDS, growGain, growPct, MAP_TRAITS, kidsIn, blows } from './expedition.js';
import { drawGrow, drawGrowOne, growOf } from './legend-glow.js';
import { landBoard, landPiece, slotOf, LAND_RATIO } from './land-map.js';
import { fareName, farePrize, fareWarn } from './exp-fare.js';
import { flap, W, H, TAU, INK, petH, petCell, clamp, lerp, rnd, E, load, unload, pacer, createKit, stageSrc } from './stage-kit.js';
import { createMapMoss } from './map-moss.js';
import { createBattle, FOE, MOOD, petSpot, foeSpot } from './battle.js';
import { createLobby, CAMP_ART, campFaces } from './lobby.js';
import { createKeeper, KEEPER_ART, keeperSpot } from './keeper.js';
import { rideArt } from './mount.js';
import { leadGauge } from './tactics.js';
import { createGuide, GUIDE_ART } from './exp-guide.js';
import { SEASON, createAir, seasonSky, HAECHI_ART, drawMerry, haechiFace } from './haechi.js';

const TRIP = W * 2; // 방 하나를 갈 때 달리는 거리 (배경 두 장: 한 장씩 뒤집어 이어서 두 장마다 제자리)
const ROOM = { battle: ['싸움', '#e2683f'], elite: ['강한 적', '#a05ad6'], trap: ['덫', '#8d95a0'], spring: ['샘물', '#58b4e6'], chest: ['보물', '#f0b93a'], event: ['수상한 상자', '#86c95a'], boss: ['보스', '#e0403a'], secret: ['비밀 길', '#ffd65a'], '?': ['?', '#6d6453'] };
const PROP = { chest: '/assets/props/ice-fish-chest.webp', spring: '/assets/props/dew-spring.webp', glow: '/assets/props/glow-mushrooms.webp', shroom: '/assets/props/mushrooms.webp', stump: '/assets/props/mushroom-stump.webp', feast: '/assets/props/feast-full.webp', feast2: '/assets/props/feast-empty.webp', crystal: '/assets/props/crystal-garden.webp', duck: '/assets/props/snow-duck.webp' };
const SCENE = { moss: ['glow', 'glow', 'shroom', 'stump'], ice: ['crystal', 'crystal', 'duck'] }; // 스테이지마다 지나치는 풍경
const AT = { x: 850, y: 590 }; // 방 안의 물건이 놓이는 자리

const PILL_TOLD = 'ai-farm-pill-told'; // 촌장이 영단을 일러 줬음 ('full' 최대 레벨에 도달한 펫을 처음 봄 · 'pill' 영단을 처음 얻음)
const LEAD_TOLD = 'ai-farm-exp-cmd'; // 촌장이 작전판을 일러 줬음
const GYM_TOLD = 'ai-farm-gym-told'; // 촌장이 훈련 자리를 일러 줬음
export function createAdventure({ pets, sfx, toggleSfx, music, fmtCost, api, onEnter, onLeave }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let box = null, canvas, c, kit, art = {}, raf = 0, last = 0, now = 0, on = false, speed = 1, bt = null, lob = null, keep = null, guide = null, lesson = '', told = {};
  let tweens = [], parts = [], pops = [], objs = [], units = [], motes = [], run = null;
  let mode = 'lock', s = 0, trip = 0, tripWas = 0, hover = '', press = '', spots = [];
  const ui = { iris: 0, hud: 0, title: 0, map: 0, ask: null, done: null, doneP: 0, dim: 0, flash: 0, shake: 0, mark: 0, rush: 0, piece: null, charm: null, gate: 0, light: 0, coins: 0, stone: 0, seeds: [] };

  // ── 시간·알갱이
  const tween = (ms, fn, ease = E.out) => new Promise((ok) => tweens.push({ t: 0, ms, fn, ease, ok }));
  const sleep = (ms) => tween(ms, () => {}, E.lin);
  const move = (u, to, ms, ease) => { const from = Object.fromEntries(Object.keys(to).map((k) => [k, u[k]])); return tween(ms, (p) => { for (const k in to) u[k] = lerp(from[k], to[k], p); }, ease); };
  const part = (p) => parts.push({ t: 0, life: 600, vx: 0, vy: 0, g: 0, drag: 0, size: 8, rot: rnd(0, TAU), vr: 0, color: '#fff', kind: 'dot', ...p });
  const burst = (n, f) => { for (let i = 0; i < n; i++) part(f(i / n)); };
  const dust = (x, y, n = 3) => burst(n, () => ({ low: true, kind: 'dust', x: x + rnd(-14, 14), y: y + rnd(-4, 4), vx: rnd(-190, -40), vy: rnd(-50, -5), drag: 3, size: rnd(9, 20), life: rnd(300, 600), color: mood().dust }));
  const sparkle = (x, y, n, color, w = 60, low = false) => burst(n, () => ({ low, x: x + rnd(-w, w), y: y + rnd(-w * .5, w * .5), vy: rnd(-150, -30), vx: rnd(-40, 40), size: rnd(9, 24), life: rnd(500, 1100), color }));
  const pop = (x, y, text, col = ['#fff7c0', '#ffc13d'], size = 42, ms = 1300) => pops.push({ t: 0, x, y, text, col, size, ms }); // ms: 떠 있는 시간
  const shake = (v) => { ui.shake = Math.max(ui.shake, calm ? v * .2 : v); };

  // ── 원정대
  const alive = () => units.filter((u) => !u.down);
  function unit(p, x, y) { const P = pets[p.pet]; return { ...p, max: p.max ?? p.hp, isPet: true, x, y, ...petCell(p.pet, P), h: petH(p.pet), k: y < 560 ? .92 : 1, ox: 0, z: 0, sx: 1, sy: 1, rot: 0, alpha: 1, frame: 8, run: 0, ph: rnd(0, TAU), hpv: p.hp, hpg: p.hp, hud: 0, lift: 0, bend: 0, bv: 0, str: 0, px: 0, pz: 0, soft: 1, face: 1, down: p.hp <= 0 }; }
  function gather() { // 서버 상태 → 화면의 원정대
    run = api.run(); ui.coins = run.loot.coins; ui.stone = run.loot.stone || 0; Object.assign(yr, { from: 0, to: seasonOf(run.nodes.find((n) => n.id === run.pos)?.L), mix: 1 });
    units = run.party.map((p, k) => unit(p, ...petSpot(k))); const [x, y] = keeperSpot(units.length); keep = createKeeper(c, kit, art, { x, y, now: () => now }); keep.onRear = neigh; if ((keep.ride = run.ride || '')) keep.x += 18; // 말은 길어서 조금 안쪽으로
  }
  function sync() { run = api.run() || run; music.depth(run.pos == null ? 0 : run.nodes.find((n) => n.id === run.pos).L / layersOf(run.star)); for (const u of units) { const p = run.party.find((q) => q.key === u.key); if (p) { u.hp = p.hp; if (u.hpv !== p.hp) { u.hud = 1; u.hpv = p.hp; } u.down = p.hp <= 0; } } ui.coins = run.loot.coins; ui.stone = run.loot.stone || 0; }
  const lunchLeft = () => lunchTurns(run.lunch?.meals || 0, alive().length, run.star, run.ride), lunchArt = () => Object.keys(run.lunch?.items || {}).slice(-3); // 🧺 남은 턴 · 바구니 위로 보이는 작물
  const squash = (u, v = .16) => { u.sx = 1 + v; u.sy = 1 - v; return move(u, { sx: 1, sy: 1 }, 260, E.back); };
  const hop = async (u, z = 40, ms = 280) => { await tween(ms, (p) => { u.z = Math.sin(p * Math.PI) * z; }, E.lin); squash(u); };

  // ── 길 가기
  // 🌳 숲의 심장: 방마다 한 계절. 다음 방으로 달리는 동안 빛깔이 바뀌고, 해치 앞은 다시 봄
  const yr = { from: 0, to: 0, mix: 1 }, air = createAir(), seasonOf = (L) => (L == null || L >= 4 ? 0 : Math.floor(L));
  function turnSeason(L) { yr.from = yr.to; yr.to = seasonOf(L); yr.mix = 0; tween(1900, (p) => { yr.mix = p; }, E.io); if (L < 4) sleep(820).then(() => on && pop(W / 2, 240, t(SEASON[yr.to].name), ['#ffffff', SEASON[yr.to].color], 78)); }
  const label = (n) => (n.hidden ? 'secret' : n.type);
  const mood = () => MOOD[run?.theme] || MOOD.moss;
  const teach = () => !!run && run.phase !== 'camp' && !run.star; // 👴 촌장의 낡은 지도 (별 0): 길목마다 촌장이 일러 줌
  const neigh = () => sfx.dip('neigh'); // 🐴 말이 앞발을 들 때
  const placeName = () => [t(teach() ? EXP_GUIDE.name : stageOf(run.theme).name), floorShown(run.floor) ? t('{n}층', { n: run.floor }) : ''].filter(Boolean).join(' '), heart = () => run?.star === HEART_STAR, traitName = (id) => (MAP_TRAITS[id] ? t(MAP_TRAITS[id].name) : ''), mapNames = (r) => (r.mapStars || [1]).map((n, i) => ['★'.repeat(n), t(THEMES[r.mapThemes?.[i]]?.name || '')].filter(Boolean).join(' ')).join(' · '), nameOf = (k) => (k === 'boss' ? t(teach() ? EXP_GUIDE.boss : stageOf(run.theme).boss[run.trait === 'rage' ? 'angry' : 'name']) : t(ROOM[k][0]));
  function scenery() { // 지나치는 풍경: 빛나는 버섯·그루터기 (서는 자리엔 안 둠)
    for (let x = W + 60; x < TRIP - 260; x += rnd(170, 340)) { const set = SCENE[run.theme] || SCENE.moss, k = set[Math.floor(rnd(0, set.length))], back = Math.random() < .7; objs.push({ kind: 'prop', img: k, x, y: back ? rnd(462, 486) : rnd(676, 700), h: rnd(70, 120) * (back ? .9 : 1.25), flip: Math.random() < .5, glow: k === 'glow' || k === 'crystal' }); }
  }
  async function fork() { // 갈림길: 갈 수 있는 방마다 표지판이 솟음
    if (!on) return;
    sync(); objs = objs.filter((o) => o.kind !== 'sign');
    const next = run.next.map((id) => run.nodes.find((n) => n.id === id)).filter(Boolean).sort((a, b) => (a.k + .5) / a.n - (b.k + .5) / b.n), n = next.length;
    const at = n === 1 ? [[930, 566]] : n === 2 ? [[850, 508], [1010, 626]] : n === 3 ? [[790, 490], [950, 558], [1100, 636]] : next.map((_, i) => [760 + i * 125, 488 + i * 50]);
    next.forEach((node, i) => { const o = { kind: 'sign', id: node.id, type: label(node), x: at[i][0], y: at[i][1], p: 0, sway: 0 }; objs.push(o); sleep(i * 120).then(() => { sfx.signUp(i); dust(o.x, o.y, 4); tween(380, (p) => { o.p = p; }, E.back); }); });
    if (run.lunch && !run.event) { const n = lunchLeft(), word = !n ? '도시락이 다 떨어졌어요' : n < EXP_LUNCH_LOW ? '도시락이 얼마 안 남았어요' : ''; if (word) { sfx.boing(); pop(W - 170, 186, t(word), ['#ffe1d2', '#ff6a4a'], 27); } }
    if (teach()) { await sleep(420); await guide.say(run.pos == null ? 'door' : `fork${next[0]?.L}`); if (!on) return; }
    mode = 'idle';
    if (next.some((x) => x.hidden)) { const u = alive().find((x) => x.pet.startsWith('dog-')) || alive().find((x) => x.role === 'scout'); if (u) sleep(420).then(async () => { if (!on || u.down || mode !== 'idle') return; pop(u.x, u.y - u.h * u.k - 14, t(u.pet.startsWith('dog-') ? '킁킁! 비밀 길이에요' : '비밀 길이 보여요'), ['#fff7c0', '#ffc13d'], 32); sparkle(u.x, u.y - 60, 12, '#ffe08a'); await hop(u, 44); hop(u, 30); }); } // 누가 찾았는지 보이게
  }
  async function go(id) {
    if (mode !== 'idle') return;
    mode = 'lock'; hover = ''; ui.map = 0; sfx.tap();
    const sign = objs.find((o) => o.kind === 'sign' && o.id === id), node = run.nodes.find((n) => n.id === id), before = run;
    if (sign) { sign.on = true; tween(300, (p) => { sign.sway = Math.sin(p * Math.PI * 3) * (1 - p) * .16; }, E.lin); }
    for (const u of alive()) hop(u, 26, 200);
    const r = await api.move(id, lead());
    if (!r?.ok) { mode = 'idle'; return; }
    const room = r.room, fight = !!room.events; await sleep(180);
    // 방 안의 것을 길 끝에 미리 놓아 둠
    if (fight && node.type !== 'boss') room.foes.forEach((f, k) => { const [x, y] = foeSpot(k, room.foes.length); objs.push({ kind: 'foe', f, x: TRIP + x, y, h: FOE[f.id].h * (room.type === 'elite' && k === 0 ? 1.3 : 1), k: y < 560 ? .92 : 1, ph: rnd(0, TAU), z: 0 }); });
    if (room.type === 'chest') objs.push({ kind: 'chest', x: TRIP + AT.x, y: AT.y, open: 0, big: node.hidden });
    if (room.type === 'event') objs.push({ kind: 'chest', x: TRIP + AT.x, y: AT.y, open: 0, moss: true });
    if (room.type === 'trap') objs.push({ kind: 'trap', x: TRIP + 575, y: 628, shut: 0 });
    if (room.type === 'spring') objs.push({ kind: 'prop', img: 'spring', x: TRIP + AT.x + 20, y: AT.y + 18, h: 190, water: true });
    scenery(); if (heart()) turnSeason(node.L);
    // 달림
    keep.run = 1; for (const u of alive()) { u.run = 1; u.bv -= 500; } let foot = 0; const trip0 = trip;
    await tween(2350, (p) => { s = TRIP * p; trip = trip0 + s; if (now - foot > 165 && p < .96) { foot = now; sfx.step(); const xs = alive(), u = xs[Math.floor(rnd(0, xs.length))]; if (u) dust(u.x - 30, u.y, 1); } }, (p) => (p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2));
    s = 0; objs = objs.filter((o) => o.x > TRIP - 200 && o.kind !== 'sign'); for (const o of objs) o.x -= TRIP;
    keep.run = 0; for (const u of alive()) { u.run = 0; u.bv += 620; squash(u, .1); }
    if (fight) return meet(room, before, node);
    await sleep(160); await (({ chest: openChest, trap: snapTrap, spring: drink, event: ask })[room.type] || (() => {}))(room);
    if (room.type !== 'event') { await parting(room); await sleep(260); fork(); }
  }
  // 🎁 고유 재주: 그 펫이 폴짝 뛰며 재주 이름을 띄움. now = 방 안에서 바로, parting = 길을 나서기 전 (간호·온기)
  const LATER = ['deer', 'capybara'], later = (g) => !!g.ride || LATER.includes(g.id);
  const mended = (list) => { for (const h of list || []) { const x = units.find((q) => q.key === h.key); if (x && h.heal) sleep(rnd(160, 380)).then(() => { sparkle(x.x, x.y - 50, 6, '#b9ff9a', 36); pop(x.x, x.y - x.h * x.k - 6, `+${h.heal}`, ['#f1ffd6', '#6ed84a'], 30); }); } };
  function gift(g) {
    if (g.ride) { if (!on) return; const x = keep.x + (keep.ox || 0) + 50; keep.joy('', 900); pop(clamp(x + 150, 128, W - 128), keep.y - 205, t('치유의 뿔'), ['#fff0fb', '#ff9fd0'], 32); sparkle(x + 100, keep.y - 190, 16, '#ffd6f0', 60); return mended(g.heal); } // 🦄 타고 있는 유니콘: 글자는 뿔 옆에 (머리 위는 지휘 경험치 막대 자리)
    const u = units.find((x) => x.key === g.k); if (!u || !on) return; pop(u.x, u.y - u.h * u.k - 46, t(GIFTS[g.id].name), ['#f4ffe0', '#8fe0c0'], 32); sparkle(u.x, u.y - 60, 10, '#b9ffd8'); hop(u, 40);
    if (g.stone) sleep(260).then(() => pop(u.x, u.y - u.h * u.k - 6, `${t('강화 원석')} +${g.stone}`, ['#f6e6ff', '#c08cff'], 28));
    mended(g.heal);
  }
  const nowGifts = (room) => (room.gifts || []).filter((g) => !later(g)).forEach((g, i) => sleep(i * 320).then(() => gift(g)));
  async function parting(room) { for (const g of (room.gifts || []).filter(later)) { gift(g); await sleep(g.id === 'capybara' ? 420 : 760); } }
  const things = (k) => objs.find((o) => o.kind === k);
  async function lift(o) { // 상자가 덜컹거리다 열림
    for (const d of [-1, 1, -1]) { o.tilt = d * .05; sfx.step(); await sleep(80); } o.tilt = 0; sfx.chest(); await sleep(300); o.open = 1; o.pop = 1; tween(420, (p) => { o.pop = 1 - p; }); shake(5); ui.flash = .16;
  }
  function pour(o, { coins = 0, stone = 0 }) { // 동전과 원석이 쏟아져 주머니로
    burst(Math.min(stone, 12), () => ({ kind: 'stone', x: o.x, y: o.y - 60, vx: rnd(-200, 200), vy: rnd(-700, -380), g: 1500, floor: o.y + rnd(-4, 40), size: rnd(11, 15), life: rnd(1100, 1600) })); if (stone) sleep(260).then(() => pop(o.x, o.y - 204, `${t('강화 원석')} +${stone}`, ['#f6e6ff', '#c08cff'], 34));
    sfx.coins(8); burst(26, () => ({ kind: 'coin', x: o.x, y: o.y - 60, vx: rnd(-260, 260), vy: rnd(-620, -260), g: 1500, floor: o.y + rnd(-4, 40), size: rnd(8, 13), vr: rnd(4, 11), life: rnd(900, 1500) })); sparkle(o.x, o.y - 60, 16, '#ffe08a', 80); pop(o.x, o.y - 150, `+${fmtCost(coins)}`); for (const u of alive()) sleep(rnd(0, 200)).then(() => hop(u, 46));
  }
  async function openChest(room) { const o = things('chest'); await lift(o); pour(o, room); keep.joy(t('우아, 보물이다!')); nowGifts(room); sync(); await sleep(1100); await fade(o); }
  const fade = (o) => tween(260, (p) => { o.alpha = 1 - p; }).then(() => { objs = objs.filter((x) => x !== o); });
  const hurt = (list) => { for (const h of list || []) { const u = units.find((x) => x.key === h.key); if (!u) continue; pop(u.x, u.y - u.h * u.k - 14, String(h.dmg), ['#ffd2bd', '#ff5a3c'], 40); u.bv -= 900; u.sx = 1.3; u.sy = .66; move(u, { sx: 1, sy: 1 }, 420, E.bounce); hop(u, 34); } shake(12); ui.flash = .14; };
  async function snapTrap(room) {
    const o = things('trap');
    if (room.disarm) { const u = alive().find((x) => x.pet === 'raccoon') || alive().find((x) => x.role === 'nimble') || alive()[0]; if (u) { await tween(260, (p) => { u.ox = (o.x - 90 - u.x) * p; u.z = Math.sin(p * Math.PI) * 60; }, E.io); sfx.disarm(); await sleep(330); } await tween(70, (p) => { o.shut = .35 * p; }, E.in); sparkle(o.x, o.y - 10, 12, '#bfe8ff'); pop(o.x + 40, o.y - 215, t('덫을 풀었어요'), ['#f2fbff', '#8fd0ff'], 34); keep.cheer(t('솜씨 좋은데?')); nowGifts(room); sync(); await sleep(420); if (u) await tween(280, (p) => { u.ox = (o.x - 90 - u.x) * (1 - p); u.z = Math.sin(p * Math.PI) * 50; }, E.io); }
    else { sfx.snap(); tween(90, (p) => { o.shut = p; }, E.in); await sleep(80); hurt(room.hurt); keep.gasp(t('앗, 덫이다!')); sync(); await sleep(800); }
    await fade(o);
  }
  async function drink(room) {
    sfx.spring(); keep.joy(t('시원하다!')); const o = objs.find((x) => x.water); sparkle(o.x, o.y - 70, 22, '#9fe8ff', 90); nowGifts(room);
    for (const h of room.heal || []) { const u = units.find((x) => x.key === h.key); if (!u || !h.heal) continue; sleep(rnd(100, 400)).then(() => { hop(u, 30); sparkle(u.x, u.y - 50, 10, '#b9ff9a', 40); pop(u.x, u.y - u.h * u.k - 14, `+${h.heal}`, ['#f1ffd6', '#6ed84a'], 38); }); } sync(); await sleep(1500); await fade(o);
  }
  async function ask() { // 수상한 상자: 열지 지나칠지
    sfx.paper(); sync(); ui.ask = { p: 0, title: t(run.theme === 'ice' ? '눈에 덮인 상자가 놓여 있어요' : '이끼에 덮인 상자가 놓여 있어요'), opts: [['open', t('열어 본다')], ['leave', t('지나친다')]], pick: answer }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back);
  }
  async function answer(k) {
    mode = 'lock'; sfx.tap(); ui.ask = null; const r = await api.event(k), o = things('chest'); if (!r?.ok) return fork();
    if (k === 'open') { await lift(o); if (r.room.coins) { pour(o, r.room); keep.joy(t('우아, 보물이다!')); nowGifts(r.room); sync(); await sleep(1000); } else { o.open = 0; o.thorn = 1; sfx.snap(); keep.gasp(t('으악!')); pop(o.x, o.y - 140, t('가시 덫이었어요!'), ['#ffe1d2', '#ff6a4a'], 34); hurt(r.room.hurt); sync(); await sleep(900); } }
    await fade(o); await parting(r.room); fork();
  }

  // ── 전투: 같은 자리에서 그대로 시작해 끝나면 다시 길로
  // ✋ 직접 지휘: 켜 두면 싸움마다 물어봄 (끄면 예전처럼 알아서)
  const LEAD = 'ai-farm-exp-lead', canLead = () => !!run?.star && canCommand(api.view().command?.know), lead = () => { if (!canLead()) return false; try { return localStorage.getItem(LEAD) !== '0'; } catch { return true; } };
  function toggleLead() { const v = !lead(); try { localStorage.setItem(LEAD, v ? '1' : '0'); } catch {} keep.cheer(t(v ? '내가 이끌게!' : '너희를 믿어!'), 900); }
  // 🚩 싸운 뒤 농부 머리 위에 차오르는 지휘 경험치 (x: { from, gain } · old: 이미 축하한 데까지 · stay: 결과판에서는 그대로 둠)
  let cred = null; const ptsLeft = () => api.view().command?.pts || 0;
  async function credit(x, old = x?.from, stay = false) {
    if (!x) return; const v = cred = { ...x, q: 0, a: 0, lv: cmdAt(x.from).lv }; tween(220, (p) => { v.a = p; }); await tween(calm ? 1 : clamp(500 + x.gain * 3, 700, 1500), (p) => {
      v.q = p; const at = x.from + x.gain * p, lv = cmdAt(at).lv; if (lv > v.lv) { v.lv = lv; if (at < old) return; sfx.bless(); v.up = true; keep.joy('', 1300); const [X, Y] = credAt(); sparkle(X, Y + 60, 26, '#ffd65a', 90); pop(X + 40, Y - 44, t('지휘 Lv.{n}!', { n: lv }), ['#fff7c0', '#ffb02e'], 44, 1900); }
    }, E.io); if (stay) return; await sleep(1500); if (cred === v) { await tween(300, (p) => { v.a = 1 - p; }); if (cred === v) cred = null; if (v.up && on && keep) keep.say(t('작전이 떠올랐어! 야영지에서 짜 보자'), 2800); }
  }
  const credAt = () => [clamp(keep.x + (keep.ox || 0), 128, W - 128), keep.y - (keep.ride ? keep.tall() + 66 : 252)];
  function drawCred() { if (!cred || !keep) return; const [x, y] = credAt(); leadGauge(c, kit, { x, y, w: 190, at: cred.from + cred.gain * cred.q, gain: Math.round(cred.gain * cred.q), a: cred.a }); }
  async function rejoin() { // 싸우다 나갔다 돌아옴: 그 자리에서 이어 싸움
    const r = await api.order(null, null); if (!r?.ok) return fork(); return meet(r.room, run, run.nodes.find((n) => n.id === r.room.id));
  }
  async function meet(room, before, node) {
    const boss = node.type === 'boss'; for (const u of alive()) u.aloft = !!u.wing; // 날아온 펫은 내려앉지 않고 뜬 채로 싸움에 들어감
    if (teach() && !node.L) { await guide.say('fight'); if (!on) return; } sfx.encounter(); keep.gasp(t(boss ? '여긴가…?' : '나왔다!'), 700); music.scene(boss ? (run.theme === 'heart' ? 'haechi' : 'boss') : 'battle'); tween(200, (p) => { ui.mark = p; }, E.back); for (const u of alive()) hop(u, 30, 240); if (boss) { shake(10); tween(700, (p) => { ui.dim = p * .4; }); }
    await sleep(boss ? 900 : 620); ui.mark = 0;
    const cv = document.createElement('canvas'); cv.className = 'adv-battle'; box.appendChild(cv);
    const from = room.now ? room.events.length : 0, hp = Object.fromEntries((room.now?.party || room.start).map((x) => [x.key, x.hp])), foes = (room.now?.foes || room.foes).map((f, k) => ({ ...f, elite: room.type === 'elite' && k === 0 })), party = before.party.map((p) => ({ ...p, hp: hp[p.key], aloft: units.some((u) => u.key === p.key && u.aloft) }));
    const tally = (events) => { const after = Object.fromEntries([...party, ...foes, ...kidsIn(events)].map((u) => [u.key, u.hp])); for (const e of events) for (const f of blows(e)) after[f.t] = Math.max(0, after[f.t] + (f.heal || 0) - (f.dmg || 0)); return after; }; let got = from; // got: 화면에 넘긴 사건 수
    const order = async (x) => { const r = await api.order(room.n, x); if (!r?.ok) return null; const events = r.room.events.slice(got); got = r.room.events.length; room = r.room; return { events, wait: room.wait, win: room.win, stone: boss ? 0 : room.stone, loot: room.coins && !boss ? fmtCost(room.coins) : '', after: tally(room.events.slice(from)) }; };
    await new Promise((ok) => {
      bt = createBattle(cv, { party, foes, after: tally(room.events.slice(from)), events: room.events.slice(from), open: from ? [] : room.open, win: room.win, wait: room.wait, on: room.now && room.wait?.on, order: room.wait && order, stage: run.theme, star: run.star, ride: run.ride, season: heart() && !boss ? node.L : undefined, stone: boss ? 0 : room.stone, pets, sfx, speed, onSpeed: (v) => { speed = v; }, seamless: true, food: room.now ? room.now.food : room.food, lunch: before.lunch, tips: teach() && !node.L, loot: room.coins && !boss ? fmtCost(room.coins) : '',
        onHeat: music.heat, onHush: () => music.scene(null, 1.4), onResult: (w) => { if (w) { music.scene(boss ? 'home' : 'cave'); sfx.win(); } else { music.scene('lose', .9); if (!music.on) sfx.lose(); } /* 음악을 꺼 두었으면 뿔피리로 */ }, onEnd: ok });
      bt.play();
    });
    const b = bt; bt = null; for (const u of units) u.aloft = false; if (!on) { b.stop(); cv.remove(); return; }
    ui.dim = 0; objs = objs.filter((o) => o.kind !== 'foe'); if (room.win && boss && heart()) objs.push({ kind: 'haechi', x: FOE.haechi.x, y: FOE.haechi.y, at: now }); sync(); if (boss && room.win) { ui.coins -= room.coins || 0; ui.stone -= room.stone || 0; } if (room.win) keep.joy('', 900); await cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished; b.stop(); cv.remove();
    if (run.phase === 'done') return finish(true, room); credit(room.cmd); await sleep(200); await parting(room); fork();
  }

  // ── 끝
  async function feast(f) { // 🎉 승리 잔치: 잔칫상이 쿵 떨어지고 둘레에 모여 남은 도시락을 와구와구 → 펑 하고 빈 상 (side: 해치가 앉은 자리를 비켜서)
    const xs = alive(), ids = Object.keys(f.items), side = heart(), o = { kind: 'feast', x: side ? 516 : 640, y: 616, z: 560, jig: 0, gone: 0 }, SEAT = side ? [[290, 536], [742, 540], [242, 604], [764, 626]] : [[414, 536], [866, 536], [366, 604], [916, 604]]; if (!ids.length) ids.push('carrot'); objs.push(o);
    tween(300, (p) => { o.z = 560 * (1 - p); }, E.in).then(() => { sfx.thud(); shake(9); for (const d of [-150, 0, 150]) dust(o.x + d, o.y, 6); o.jig = 1; tween(420, (p) => { o.jig = 1 - p; }, E.bounce); }); const home = xs.map((u) => u.y);
    await Promise.all(xs.map(async (u, k) => { const [x, y] = SEAT[k]; await sleep(k * 60); u.run = 1; u.face = x < u.x + u.ox ? -1 : 1; await move(u, { ox: x - u.x, y }, 620, E.io); u.run = 0; u.face = x < o.x ? 1 : -1; squash(u); })); if (!on) return;
    keep.joy(t('많이 먹어!'), 3200); pop(640, 214, t('승리 잔치!'), ['#fffbd0', '#ffa928'], 76); sfx.win?.(); for (const u of xs) hop(u, 40, 260); await sleep(420);
    const n = Math.max(8, xs.length * 4); await Promise.all(Array.from({ length: n }, async (_, i) => { // 한 입씩 날아가 입으로
      await sleep(i * 120); if (!on) return; const u = xs[i % xs.length], b = { kind: 'bite', id: ids[Math.floor(i / xs.length) % ids.length], x: 0, y: 660, by: 0 }, x0 = o.x + u.face * -rnd(20, 130), y0 = o.y - rnd(110, 170); b.x = x0; b.by = y0; objs.push(b); tween(200, (p) => { o.jig = (1 - p) * .5; });
      const tx = u.x + u.ox + u.face * u.h * .3, ty = u.y - u.h * u.k * .6; await tween(260, (p) => { b.x = lerp(x0, tx, p); b.by = lerp(y0, ty, p) - Math.sin(p * Math.PI) * 70; }, E.io); objs = objs.filter((q) => q !== b); if (i % 2 === 0) sfx.jeer('munch'); squash(u, .13); sparkle(tx, ty, 3, '#ffd98a', 14); }));
    for (const d of [-130, -45, 45, 130]) dust(o.x + d, o.y - 130, 7); sfx.whoosh(); o.jig = 1; tween(320, (p) => { o.jig = 1 - p; }, E.bounce); await tween(200, (p) => { o.gone = p; }); if (f.xp) { pop(640, 330, `${t('경험치')} +${f.xp}%`, ['#f1ffd6', '#8fdc5a'], 46); sfx.bless(); for (const u of xs) { sparkle(u.x + u.ox, u.y - 60, 8, '#b9ff9a', 40); hop(u, 46, 300); } } await sleep(720); if (!on) return;
    tween(240, (p) => { o.alpha = 1 - p; }).then(() => { objs = objs.filter((q) => q !== o); });
    await Promise.all(xs.map(async (u, k) => { u.run = 1; u.face = u.ox > 0 ? -1 : 1; await move(u, { ox: 0, y: home[k] }, 520, E.io); u.run = 0; u.face = 1; }));
  }
  async function bossChest(room, r) { // 🎁 보스가 지키던 큰 상자: 쿵 떨어져 열리면 코인·원석 → 보물지도 → 지도 조각 (숲의 심장에선 웃고 앉은 해치 앞에)
    const o = { kind: 'chest', x: heart() ? 688 : 900, y: heart() ? 630 : 578, z: 640, open: 0, big: true }; objs.push(o); await tween(360, (p) => { o.z = 640 * (1 - p); }, E.in); if (!on) return; sfx.thud(); shake(13); for (const d of [-90, -30, 30, 90]) dust(o.x + d, o.y, 6); o.pop = .8; tween(320, (p) => { o.pop = .8 * (1 - p); }, E.bounce); for (const u of alive()) sleep(rnd(0, 120)).then(() => hop(u, 34));
    await sleep(520); if (!on) return; await lift(o); pour(o, room); keep.joy(t('우아, 보물이다!')); sync(); await sleep(1250); if (!on) return;
    if (r.maps) { sfx.paper(true); sparkle(o.x, o.y - 120, 22, '#ffe08a', 90); pop(o.x, o.y - 190, `${t('보물지도')} ${mapNames(r)}`, ['#fff7c0', '#ffb02e'], 42); await sleep(1150); if (!on) return; }
    for (const id of [r.gift, r.statue].filter(Boolean)) { // 🎁 가끔 나오는 특별한 것 하나: 네잎클로버 · 이끼 부적 · 깨우는 방울 · 보스 전리품
      const won = prizeOf(id), big = won ? 1.5 : 1, v = ui.charm = { id, x: o.x, y: o.y - 90, r: 12, a: 1 }, tone = id === 'bell' ? ['#f3e2ff', '#b478ff'] : won ? ['#fff7c0', '#ffb02e'] : ['#f4ffd8', '#8fdc5a'], name = won ? won.name : { ward: '이끼 부적', bell: '깨우는 방울' }[id] || '행운의 네잎클로버'; if (won) await trophyArt(r); sfx.signUp(3); sparkle(o.x, o.y - 120, 26, won ? '#ffe08a' : id === 'bell' ? '#d79bff' : '#a6f06a', 100);
      await tween(calm ? 160 : 620, (p) => { v.y = o.y - 90 - p * 150 * big; v.r = 12 + p * 38 * big; }, E.back); if (!on) return; if (won) { sfx.win(); shake(6); } else id === 'bell' ? sfx.bell() : sfx.unlock(); pop(o.x - (won ? 60 : 0), o.y - (won ? 420 : 322), `${t(name)}!`, tone, 42); if (won) pop(o.x - 60, o.y - 378, t('꾸미기 보관함에 넣어 뒀어요'), undefined, 24); await sleep(won ? 1900 : 1300); if (!on) return; await tween(240, (p) => { v.a = 1 - p; }); ui.charm = null;
    }
    if (r.grow) { // 🔥❄️ 이미 얻은 전설을 키우는 여우불·눈꽃 비늘
      const G = LEGENDS.find((L) => L.grow.id === r.grow.id).grow, fire = G.id === 'fox-fire', v = ui.charm = { id: G.id, n: r.grow.n, x: o.x, y: o.y - 90, r: 12, a: 1 }; sfx.signUp(3); sparkle(o.x, o.y - 120, 26, fire ? '#d79bff' : '#a9dcff', 100);
      await tween(calm ? 160 : 620, (p) => { v.y = o.y - 90 - p * 175; v.r = 12 + p * 44; }, E.back); if (!on) return; sfx.unlock(); pop(o.x, o.y - 362, `${t(G.name)}!`, fire ? ['#f6e6ff', '#b478ff'] : ['#f2fbff', '#6fb8ff'], 42); pop(o.x, o.y - 322, `${t('체력·힘·재주')} +${growPct(growGain(r.grow.n))}%`, undefined, 26); await sleep(1700); if (!on) return; await tween(240, (p) => { v.a = 1 - p; }); ui.charm = null;
    }
    if (r.pill) { // 🌟 영단: 그릇에 담긴 채 떠오름
      const v = ui.charm = { id: 'pill', x: o.x, y: o.y - 90, r: 12, a: 1 }; sfx.signUp(3); sparkle(o.x, o.y - 120, 26, '#9ff0d0', 100);
      await tween(calm ? 160 : 620, (p) => { v.y = o.y - 90 - p * 175; v.r = 12 + p * 44; }, E.back); if (!on) return; sfx.win(); pop(o.x, o.y - 366, `${t('영단')}!`, ['#f2fff4', '#5fcfa8'], 46); pop(o.x, o.y - 322, t('최대 레벨에 도달한 펫의 한계를 풀어 줘요'), undefined, 25); await sleep(1900); if (!on) return; await tween(240, (p) => { v.a = 1 - p; }); ui.charm = null;
    }
    if (r.piece) { await newPiece(o, r.piece); if (!on) return; }
    if (r.land) { await fade(o); if (!on) return; sfx.signUp(2); shake(5); keep.gasp(t('저기 좀 봐!'), 1200); for (const u of alive()) sleep(rnd(0, 200)).then(() => hop(u, 34)); await tween(calm ? 300 : 1300, (p) => { ui.gate = p; }, E.io); if (!on) return; sfx.win(); await sleep(500); tween(900, (p) => { ui.gate = lerp(1, AJAR, p); }, E.io); await sleep(500); return; } // 🍄 처음 이기면 나무 틈이 환하게 열림 (무엇이 있는지는 나가 봐야 앎)
    await fade(o);
  }
  async function newPiece(o, n) { // 🧩 상자에서 떠오른 조각이 커다랗게 빛나다 빈 지도판의 제자리에 끼워짐
    const v = ui.piece = { n, a: 0, q: 0, board: 0, fit: 0, glow: 1, x: o.x, y: o.y - 110 }; sfx.paper(true); sfx.signUp(3); tween(300, (p) => { v.a = p; }); await tween(calm ? 200 : 760, (p) => { v.q = p; }, E.out); if (!on) return; sfx.win(); await sleep(900);
    await tween(320, (p) => { v.board = p; }, E.out); await sleep(260); await tween(calm ? 160 : 460, (p) => { v.fit = p; }, E.in); if (!on) return; sfx.thud(); shake(8); const [sx, sy] = slotOf(n); sparkle(640 + sx * LAND.w, LAND.y + sy * LAND.w, 26, '#fff2a8', 90); tween(1500, (p) => { v.glow = 1 - p; }, E.lin);
    await sleep(900); if (teach()) await guide.say('piece'); else await sleep(1500); if (!on) return; await tween(260, (p) => { v.a = 1 - p; }); ui.piece = null;
  }
  const GROWS = LEGENDS.map((L) => L.grow.id), trophySrc = (id) => `/assets/props/${id}.webp`, prizeOf = (id) => [...TROPHIES, ...LEGENDS].find((x) => x.id === id), trophyArt = async (r) => { for (const id of [r?.gift, r?.statue]) if (prizeOf(id)) art[trophySrc(id)] ||= await load(trophySrc(id)); };
  function drawGift(id, x, y, r, rot = 0, n = 1) { // 특별한 것 하나 (r: 반쯤 되는 크기)
    if (GROWS.includes(id)) return drawGrowOne(c, id, x, y, r, { n, rot });
    if (id === 'luck') return kit.clover(x, y, r, rot); if (id === 'ward') return kit.ward(x, y, r, rot); if (id === 'bell') return kit.bell(x, y, r, rot * 1.6); if (id === 'pill') return kit.pill(x, y, r, rot); const src = trophySrc(id), img = art[src]; if (!img) return void load(src).then((im) => { art[src] = im; }); const h = r * 2.7, w = h * img.width / img.height; c.drawImage(img, x - w / 2, y - h * .54, w, h);
  }
  function drawCharm() {
    const v = ui.charm; if (!v) return; const z = v.r * 7; c.save(); c.globalAlpha = v.a; c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(kit.glow({ 'fox-bead': '#f3a8ff', 'ice-egg': '#8fd8ff', 'fox-fire': '#c98bff', 'snow-scale': '#8fd8ff', pill: '#8ff0cc' }[v.id] || (v.id.startsWith('trophy') ? '#ffc13d' : v.id === 'bell' ? '#d79bff' : '#9be35c')), v.x - z / 2, v.y - z / 2, z, z); c.restore(); drawGift(v.id, v.x, v.y + Math.sin(now / 300) * 4, v.r, Math.sin(now / 420) * .16, v.n); c.restore();
  }
  // 🍄 숲의 심장 1층을 처음 이김: 해치 뒤 나무 틈이 이끼 숲으로 이어지는 문이 됨 (gate: 0 닫힘 → 1 열림 → 2 걸어 들어감 · light: 화면을 덮는 빛)
  const landed = () => heart() && ui.done?.how === 'clear' && ui.done.r.land === true && !!api.view().out, GATE = [640, 372], AJAR = .4; // AJAR: 열린 채 기다리는 동안의 은은한 빛
  function gateLight() {
    const g = ui.gate; if (g <= 0) return; const [x, y] = GATE, z = 300 * Math.min(1, g) + 900 * Math.max(0, g - 1), beat = 1 + Math.sin(now / 420) * .05; c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
    c.save(); c.rotate(now / 5200); const ray = c.createRadialGradient(0, 0, 20, 0, 0, z * 1.7); ray.addColorStop(0, 'rgba(206,255,160,.42)'); ray.addColorStop(1, 'rgba(206,255,160,0)'); c.fillStyle = ray; c.globalAlpha = Math.min(1, g); for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.beginPath(); c.moveTo(0, 0); c.lineTo(z * 1.7, -z * .16); c.lineTo(z * 1.7, z * .16); c.fill(); } c.restore();
    for (const [col, k, al] of [['#8fe06a', 2.5, .55], ['#e6ffb0', 1.5, .85], ['#ffffff', .8, .9]]) { c.globalAlpha = al * Math.min(1, g); const w = z * k * beat; c.drawImage(kit.glow(col), -w / 2, -w * .62, w, w * 1.24); } c.restore();
  }
  function walkIn(ms) { // 원정대가 나무 틈으로 하나씩 걸어 들어감 (발소리를 돌려줌: 끝나면 끌 것)
    const [x, y] = [GATE[0], 474], st = setInterval(() => { if (!document.hidden) sfx.step(); }, 130);
    alive().forEach((u, i) => sleep(i * 130).then(async () => { u.run = 1; u.face = u.x < x ? 1 : -1; await move(u, { ox: x - u.x, y, k: .36 }, ms, E.io); units = units.filter((q) => q !== u); })); keep.run = 1; keep.face = 1; move(keep, { ox: x - keep.x, y, h: keep.h * .4 }, ms + 420, E.io).then(() => { keep.hide = true; }); return st;
  }
  async function toForest() { // 원정대가 빛 속으로 걸어 들어가고, 빛이 걷히면 안개 낀 이끼 숲의 심장 나무 앞
    mode = 'leave'; hover = ''; canvas.style.cursor = 'default'; sfx.tap(); keep.flag = true; keep.cheer(t('나가 보자!'), 700); const dim = ui.dim; tween(320, (p) => { ui.doneP = 1 - p; ui.hud = 1 - p; ui.dim = dim * (1 - p); }).then(() => { ui.hud = 0; }); await sleep(calm ? 200 : 620); if (!on) return;
    const crew = alive().map((u) => u.pet), ms = calm ? 300 : 1150, from = ui.gate, st = walkIn(ms); tween(ms + 700, (p) => { ui.gate = lerp(from, 2, p); }, E.in);
    await sleep(ms * .8); if (!on) return clearInterval(st); sfx.whoosh(.6); await tween(calm ? 200 : 820, (p) => { ui.light = p; }, E.io); clearInterval(st); music.leave(); if (api.run()) await api.close(); stop();
    const veil = document.createElement('div'); veil.className = 'adv-light'; document.body.appendChild(veil); onLeave?.('moss', crew); await veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 300 : 1300, easing: 'ease-in', fill: 'forwards' }).finished; veil.remove();
  }
  const LAND = { w: 500, y: 286 };
  function drawPiece() {
    const v = ui.piece; if (!v) return; const [sx, sy] = slotOf(v.n), done = v.fit >= 1; c.save(); c.globalAlpha = v.a; c.fillStyle = 'rgba(8,9,6,.72)'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(640, LAND.y); c.rotate(now / 5200); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 30, 0, 0, 430); g.addColorStop(0, 'rgba(180,255,190,.42)'); g.addColorStop(1, 'rgba(180,255,190,0)'); c.fillStyle = g; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(430, -48); c.lineTo(430, 48); c.fill(); } c.restore();
    if (v.board > 0) { c.save(); c.globalAlpha = v.a * v.board; landBoard(c, 640, LAND.y, LAND.w * lerp(.9, 1, v.board), done ? v.n : v.n - 1, { glow: v.glow, t: now }); c.restore(); }
    if (!done) { const x = lerp(lerp(v.x, 640, v.q), 640 + sx * LAND.w, v.fit), y = lerp(lerp(v.y, LAND.y, v.q) - Math.sin(v.q * Math.PI) * 60, LAND.y + sy * LAND.w, v.fit), z = lerp(lerp(190, 980, v.q), LAND.w, v.fit); landPiece(c, v.n, x, y + Math.sin(now / 380) * 5 * (1 - v.fit), z, (1 - v.fit) * (.1 * Math.sin(now / 520) - (1 - v.q) * 1.4), .5 + Math.sin(now / 200) * .3); }
    const z = E.back(clamp(v.q * 1.4 - .4, 0, 1)); c.save(); c.translate(640, 78); c.scale(z, z); kit.text(t(done && v.n >= EXP_PIECES ? '지도가 완성됐어요!' : '지도 조각을 찾았어요!'), 0, 0, 56, { fill: kit.grad(0, 56, '#f4ffd8', '#a6e06a') }); c.restore(); if (v.board > 0) { c.globalAlpha = v.a * v.board; kit.text(`${done ? v.n : v.n - 1} / ${EXP_PIECES}`, 640, LAND.y + LAND.w * LAND_RATIO / 2 + 50, 38, { fill: '#fff4c8' }); } c.restore();
  }
  async function finish(quiet, won) { // won: 방금 이긴 보스 방 (다시 들어왔을 때는 잔치를 되풀이하지 않음)
    mode = 'lock'; run = api.run(); const r = run.result; ui.done = { how: r.how, r }; if (landed() && !won) ui.gate = AJAR; trophyArt(r); ui.ask = null; ui.map = 0; objs = objs.filter((o) => o.kind !== 'sign'); if (won?.coins) { await bossChest(won, r); if (!on) return; } if (won && r.feast) { await feast(r.feast); if (!on) return; }
    if (r.how === 'clear') keep.joy('', 6000); else { keep.flag = false; keep.say(t(r.how === 'retreat' ? '오늘은 여기까지!' : '푹 쉬고 다시 오자'), 3200); }
    if (!quiet) { if (r.how === 'retreat') { sfx.comeHome(); music.scene('home'); } } if (r.how === 'clear') burst(50, () => ({ kind: 'coin', x: rnd(200, 1080), y: rnd(-260, -20), vy: rnd(60, 260), g: 700, floor: rnd(520, 660), size: rnd(9, 14), vr: rnd(4, 11), life: rnd(2200, 3600) }));
    if (r.how !== 'wipe') for (const u of alive()) (async () => { for (let i = 0; i < 4 && on; i++) { await sleep(rnd(0, 120)); await hop(u, 50, 320); } })();
    if (run.cmd) sleep(500).then(() => on && ui.done && credit(run.cmd, won ? run.cmd.from + run.cmd.gain - (won.cmd?.gain || 0) : quiet ? run.cmd.from + run.cmd.gain : Infinity, true));
    tween(400, (p) => { ui.dim = p * (r.how === 'wipe' ? .62 : .42); }); await tween(700, (p) => { ui.doneP = p; }, E.lin); if (teach() && (won || !quiet)) { await sleep(700); await guide.say(r.how === 'clear' ? 'clear' : 'again'); if (!on) return; } mode = 'done';
  }
  async function cover() { // 🌿 떠나는 뒤로 이끼가 자라 지나온 길을 덮음. 누르거나 Esc 면 바로 넘어감
    const o = ui.cover = { q: 0, say: 0, fast: false, moss: createMapMoss(c, kit.leafPath, run.theme === 'ice' ? [art[PROP.duck]] : [art[PROP.glow], art[PROP.shroom]], run.theme) }, run2 = (ms, fn, e) => (o.fast ? (fn(1), null) : tween(calm ? ms / 3 : ms, fn, e)); mode = 'cover'; hover = ''; canvas.style.cursor = 'default';
    sfx.paper(true); await run2(400, (p) => { ui.map = p; }, E.io); await run2(420, () => {}); if (!on) return; if (!o.fast) sfx.moss();
    await run2(1700, (p) => { o.q = p; }, E.lin); if (!on) return; await run2(320, (p) => { o.say = p; }, E.back); await run2(1000, () => {});
  }
  const hurry = () => { if (!ui.cover) return; ui.cover.fast = true; for (const w of tweens) w.t = w.ms; };
  async function retreat(k) { mode = 'lock'; sfx.tap(); ui.ask = null; if (k !== 'yes') { mode = 'idle'; return; } const r = await api.retreat(); if (r?.ok) finish(); else fork(); }

  // ── 들어오고 나가기
  const irisEl = () => { const d = document.createElement('div'); d.className = 'adv-iris'; document.body.appendChild(d); return d; };
  const big = { width: '150vmax', height: '150vmax' }, none = { width: 0, height: 0 };
  async function enter() {
    if (on) return; on = true; onEnter?.(); const visit = !api.run(), camp = visit || api.run().phase === 'party'; music.enter(camp ? 'camp' : 'cave'); if (camp) sfx.paper(true); else sfx.depart();
    const ir = irisEl(), done = ir.animate([big, none], { duration: calm ? 200 : 760, easing: 'cubic-bezier(.55,0,.75,.4)', fill: 'forwards' }).finished;
    box = document.createElement('div'); box.className = 'adv'; box.style.visibility = 'hidden'; box.innerHTML = '<canvas></canvas>'; document.body.appendChild(box); canvas = box.firstChild; c = canvas.getContext('2d'); kit = createKit(c, calm);
    Object.assign(ui, { iris: 0, hud: 0, title: 0, map: 0, ask: null, done: null, doneP: 0, dim: 0, flash: 0, shake: 0, mark: 0, cover: null, piece: null, charm: null, gate: 0, light: 0 }); tweens = []; parts = []; pops = []; objs = []; s = 0; trip = tripWas = 0; now = 0; mode = 'lock'; lob = null; lesson = ''; told = {}; keep = null; guide = createGuide({ c, kit, art, tween, sfx, now: () => now, calm }); if (camp) { run = api.run() || { phase: 'camp', theme: 'moss', star: 0 }; units = []; } else gather();
    motes = Array.from({ length: 30 }, () => ({ x: rnd(0, W), y: rnd(120, 640), v: rnd(6, 20), p: rnd(0, TAU), s: rnd(6, 15) })); ui.seeds = Array.from({ length: 24 }, () => [rnd(.7, 1.3), rnd(-20, 20), rnd(0, TAU)]);
    const srcs = [stageSrc(run.theme, run.star), ...Object.values(PROP), ...KEEPER_ART, ...rideArt(camp ? api.view().mounts : run.ride && [{ pet: run.ride }]), ...(camp ? (api.view().mounts || []).map((m) => `/assets/props/pet-${m.pet}-face.webp`) : []), ...GUIDE_ART, ...Object.keys(FOE).filter((k) => k !== 'haechi' || run.theme === 'heart').map((k) => `/assets/props/foe-${k}.webp`), ...(run.theme === 'heart' ? Object.values(HAECHI_ART) : []), ...units.flatMap((u) => [u.src, `/assets/props/pet-${u.pet}-face.webp`]), ...(camp ? [...CAMP_ART, ...campFaces([...api.view().roster, ...(api.view().shy || [])])] : [])];
    await Promise.all([done, document.fonts?.load("40px 'Jua'"), ...srcs.map(async (x) => { art[x] = await load(x); })]);
    canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp); addEventListener('keydown', onKey, true);
    box.style.visibility = ''; document.body.classList.add('adv-on'); ir.remove(); last = performance.now(); raf = requestAnimationFrame(loop);
    if (!camp) return trail();
    openCamp();
  }
  function openCamp(first) {
    keep = createKeeper(c, kit, art, { x: 552, y: 404, h: 138, now: () => now }); keep.onRear = neigh; keep.face = -1; keep.flag = false; keep.ride = api.view().mounts?.find((m) => m.uid === api.view().ride)?.pet || ''; keep.trot = true;
    lob = createLobby({ gift: drawGift, query, help: (key) => guide.say(key), chief: () => !teach() && !lesson, first, keep, c, kit, art, ui, units, run, api, view: api.view, now: () => now, spots: () => spots, hover: () => hover, unit, tween, sleep, move, hop, squash, dust, sparkle, part, low() { for (const p of parts) if (p.low) drawPart(p); }, pop, plank, button: (k, x, y, name, draw, below) => button(k, x, y, name, draw || GLYPH[k], below), icon, drawPet, sfx, music });
    mode = 'lobby'; tween(800, (p) => { ui.iris = p; }, E.io); if (teach() && first !== 'again') sleep(700).then(() => on && guide.say('camp', api.view().roster.some((p) => p.lent) ? 'lent' : '')); else if (lesson) sleep(700).then(() => on && guide.say(lesson));
  }
  const grown = () => !!run?.party?.length && run.party.every((p) => api.view().roster.find((q) => String(q.uid) === String(p.uid))?.need === 0); // 다 큰 원정대는 훈련 대신 강화
  async function regroup() { // 지고 나서 곧장 야영지 훈련 자리로 (남은 지도가 있으면 펼쳐 둠)
    if (mode !== 'done') return; sfx.tap(); const taught = teach(), won = ui.done.how === 'clear'; if (!taught || won) await cover(); if (!on) return; mode = 'lock'; lesson = taught && won ? 'potion' : ''; const next = heart() && api.view().heart ? HEART_STAR : undefined, board = !taught && ptsLeft() ? 'tact' : won ? '' : grown() ? 'bench' : 'gym'; cred = null; await api.close(); await tween(calm ? 150 : 520, (p) => { ui.iris = 1 - p; }, E.io); if (!on) return;
    if (taught ? !won : api.view().maps > 0) await api.open(taught ? 0 : next); run = api.run() || { phase: 'camp', theme: 'moss', star: 0 }; units = []; objs = []; tweens = []; parts = []; pops = []; s = 0; trip = tripWas = 0; Object.assign(ui, { iris: 0, hud: 0, title: 0, map: 0, ask: null, done: null, doneP: 0, dim: 0, flash: 0, shake: 0, mark: 0, cover: null, piece: null, charm: null, gate: 0, light: 0 });
    await Promise.all([stageSrc(run.theme, run.star), ...CAMP_ART, ...campFaces([...api.view().roster, ...(api.view().shy || [])])].map(async (x) => { art[x] ||= await load(x); })); if (!on) return; music.scene('camp'); openCamp(taught ? (won ? 'bench' : 'again') : board);
  }
  // 못 떠났을 때: 다른 창에서 지도를 써 버렸으면 지금 상태에 맞춤 (이미 떠났으면 그 길로 · 지도가 남았으면 새로 펼침 · 없으면 야영지만). 아무 말 없이 멈추지 않게
  async function remap(r) {
    const say = (text) => pop(1096, 560, text, undefined, 28), have = () => { const e = api.run(); return e && e.phase !== 'done' ? e : null; };
    if (have()?.phase === 'run') return true;
    if (have()) { sfx.boing(); say(t(r?.error || '지금은 떠날 수 없어요')); return false; }
    if (api.view().maps > 0 && (await api.open(heart() && api.view().heart ? HEART_STAR : api.view().mapStars[run.star - 1] ? run.star : undefined))?.ok && have()) { Object.assign(run, api.run()); const src = stageSrc(run.theme, run.star); art[src] ||= await load(src); sfx.paper(true); say(t('새 지도를 펼쳤어요')); return false; }
    Object.assign(run, { phase: 'camp', star: 0 }); sfx.boing(); return false;
  }
  function query(title, sub, opts, pick) { // 야영지에서 한 번 물어봄 (아무 일도 안 하는 쪽이 'no')
    const done = (k) => { sfx.tap(); ui.ask = null; hover = ''; mode = 'lobby'; pick(k); }; sfx.paper(true); hover = ''; ui.ask = { p: 0, title, sub, tone: '#d9f3a8', opts, pick: done, back: () => done('no') }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back);
  }
  function thin(n) { // 도시락이 모자랄 듯하면 한 번 물어봄
    sfx.encounter(); hover = ''; ui.ask = { p: 0, title: t('도시락이 모자랄지도 몰라요'), sub: t('{n}턴쯤 지나면 배고파서 못 싸워요', { n }), opts: [['yes', t('그래도 간다')], ['no', t('더 담는다')]], pick: (k) => { sfx.tap(); ui.ask = null; hover = ''; mode = 'lobby'; if (k === 'yes') setOut(3); else lob.openPack(); } }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back);
  }
  function warn(sum, need, bare) { // 원정대보다 훨씬 센 지도: 떠나기 전에 한 번 물어봄 (치료할 펫도 없으면 함께)
    sfx.encounter(); hover = ''; ui.ask = { p: 0, title: t('원정대보다 훨씬 센 지도예요'), sub: `${t('원정대 힘')} ${sum}  ·  ${t('추천 {n}', { n: need })}${bare ? `  ·  ${t('치료할 펫도 없어요')}` : ''}`, opts: [['yes', t('그래도 간다')], ['no', t('다시 고른다')]], pick: dare(bare ? 2 : 1) }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back);
  }
  function unhealed() { // 치료할 펫이 없음: 추천 힘의 1.3배로 가도 스무 번에 한 번 깰까 말까
    const own = api.view().roster.some((p) => p.role === 'healer' && !p.rest); sfx.encounter(); hover = ''; ui.ask = { p: 0, title: t('치료할 펫이 없어요'), sub: t(own ? '치료 없이는 보스까지 버티기 어려워요' : '토끼·햄스터·사슴의 하트를 다 채우면 치료해 줘요'), opts: [['yes', t('그래도 간다')], ['no', t('다시 고른다')]], pick: dare(2) }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back);
  }
  function spare() { // ★★ 부터는 전설 펫이 나올 수 있는 지도: 숲의 심장에 내기 전에 꼭 물어봄
    const f = run.fare, prize = farePrize(f, api.view()); sfx.encounter(); hover = ''; ui.ask = { p: 0, title: t('{map} 지도를 낼까요?', { map: fareName(f) }), sub: fareWarn(f, prize), opts: [['yes', t('이 지도를 낸다')], ['no', t('다시 고른다')]], pick: (k) => { sfx.tap(); ui.ask = null; hover = ''; mode = 'lobby'; if (k === 'yes') setOut(4); else lob.openBag(); } }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back);
  }
  const dare = (sure) => (k) => { sfx.tap(); ui.ask = null; hover = ''; mode = 'lobby'; if (k === 'yes') setOut(sure); };
  async function setOut(sure = 0) { // sure: 1 센 지도여도 · 2 치료할 펫이 없어도 · 3 도시락이 적어도 · 4 귀한 지도를 내도. 야영지에서 동굴로: 모두 달려 나가면 화면이 닫혔다가 동굴에서 열림
    if (mode !== 'lobby' || !lob.picked.length || run.phase !== 'party') return; const need = recOf(run.star, run.theme, run.floor), sum = lob.power; const n = lob.turns; if (!Object.keys(lob.lunch).length) { sfx.boing(); lob.openPack(); return pop(836, 380, t('빈속으로는 못 싸워요'), undefined, 27); } const bare = !!run.star && !api.view().roster.some((p) => p.role === 'healer' && lob.picked.includes(String(p.uid))); if (run.star && sure < 1 && sum < need * EXP_WARN) return warn(sum, need, bare); if (bare && sure < 2) return unhealed(); if (sure < 3 && n < EXP_LUNCH_WARN[run.star]) return thin(n); if (sure < 4 && heart() && farePrize(run.fare, api.view())) return spare(); mode = 'lock'; hover = ''; sfx.tap(); lob.off(true); const r = await api.start(lob.picked, lob.lunch, lob.bell); if (!r?.ok && !(await remap(r))) { lob.off(false); mode = 'lobby'; return; }
    sfx.depart(); music.scene('cave'); keep.face = 1; keep.flag = true; keep.trot = false; if (keep.ride) { keep.joy(t('자, 출발!'), 1150); await sleep(560); if (!on) return; } else keep.cheer(t('자, 출발!'), 700); const go = units.filter((u) => !u.gone); await Promise.all([...go.map((u) => hop(u, 46, 260)), sleep(420)]); keep.run = 1; move(keep, { ox: W + 160 - keep.x }, 1300, (p) => p * p); for (const u of go) { u.run = 1; u.face = 1; u.bv -= 500; } const st = setInterval(() => { if (!document.hidden) sfx.step(); }, 130);
    go.forEach((u, k) => sleep(k * 70).then(() => move(u, { ox: W + 160 - u.x }, 1150, (p) => p * p))); await sleep(620); await tween(calm ? 150 : 560, (p) => { ui.iris = 1 - p; }, E.io); clearInterval(st); if (!on) return;
    lob = null; tweens = []; parts = []; pops = []; gather(); await Promise.all(units.map(async (u) => { art[u.src] ||= await load(u.src); })); trail();
  }
  async function trail() { // 동굴 길로 들어섬
    const over = run.phase === 'done', walkers = alive(); if (!over) for (const u of [...walkers, keep]) { u.ox = -640; u.run = 1; }
    tween(900, (p) => { ui.iris = p; }, E.io); if (over) return finish(true); tween(700, (p) => { ui.title = p; }); ui.road = 0; if (run.trait) sleep(750).then(() => { sfx.paper(true); tween(420, (p) => { ui.road = p; }, E.back); }); // 어떤 길인지 여기서 처음 밝혀짐
    if (run.event) objs.push({ kind: 'chest', x: AT.x, y: AT.y, open: 0, moss: true });
    await sleep(260); const st = setInterval(() => { if (!document.hidden) sfx.step(); }, 150); sleep(walkers.length * 110).then(() => move(keep, { ox: 0 }, 1050, E.out)).then(() => { keep.run = 0; }); await Promise.all(walkers.map(async (u, k) => { await sleep(k * 110); await move(u, { ox: 0 }, 1050, E.out); u.run = 0; squash(u); })); clearInterval(st);
    await sleep(run.trait ? 1500 : 500); tween(420, (p) => { ui.title = 1 - p; }); await tween(360, (p) => { ui.hud = p; }, E.back);
    if (run.fight) rejoin(); else if (run.event) ask(); else fork();
  }
  async function leave(fold) { // 농장으로 (원정 중이면 그대로 남아 있다가 다시 이어 감)
    if (mode === 'leave' || mode === 'cover') return; if (landed()) return toForest(); const over = ui.done || fold === true; if (ui.done && !(teach() && ui.done.how !== 'clear')) { await cover(); if (!on) return; } mode = 'leave'; hover = ''; sfx.comeHome(); music.leave();
    if (over && api.run()) await api.close();
    await tween(calm ? 150 : 520, (p) => { ui.iris = 1 - p; }, E.io); stop();
    const ir = irisEl(); onLeave?.(); await ir.animate([none, big], { duration: calm ? 200 : 640, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }).finished; ir.remove();
  }
  function stop() { on = false; lob = null; guide?.stop(); document.body.classList.remove('adv-on'); cancelAnimationFrame(raf); if (bt) { bt.stop(); bt = null; } removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); removeEventListener('keydown', onKey, true); box?.remove(); box = null; tweens = []; unload(art); }

  // ── 그리기
  function ground() {
    const bg = art[stageSrc(run.theme, run.star)], i0 = Math.floor(s / W);
    for (let i = i0; i <= i0 + 1; i++) { c.save(); c.translate(i * W - s, 0); if (i % 2) { c.translate(W, 0); c.scale(-1, 1); } if (bg) c.drawImage(bg, -1, -4, W + 2, H + 8); if (run.theme === 'moss') for (let k = 0; k < 7; k++) { c.save(); c.translate(1222, 690); c.rotate(-2.6 + k * .36 + Math.sin(now / 1000 + k) * .04); c.translate(26, 0); kit.leafPath(c, 27); c.lineWidth = 4; c.strokeStyle = '#1d2a14'; c.stroke(); c.fillStyle = k % 2 ? '#4f7a35' : '#3f662d'; c.fill(); c.restore(); } c.restore(); }
    c.save(); c.globalCompositeOperation = 'lighter'; for (const m of motes) { c.globalAlpha = .35 + .35 * Math.sin(now / 600 + m.p); const x = ((m.x - trip * .8) % W + W) % W; c.drawImage(kit.glow(run.star >= 3 ? mood().deep : mood().mote), x + Math.sin(now / 1400 + m.p) * 22, ((m.y + (now / 1000) * m.v * mood().fall) % 560 + 560) % 560 + 90, m.s, m.s); } c.restore(); if (heart()) seasonSky(c, kit.leafPath, air, yr, now);
  }
  function ferns() { // 달릴 때만 앞을 스쳐 가는 어두운 풀 (속도가 더 크게 느껴짐)
    if (ui.rush < .02) return;
    for (let i = 0; i < 8; i++) { const w = 1700, x = ((i * 212 + ui.seeds[i][1] * 3 - trip * 1.7) % w + w) % w - 210, k = ui.seeds[i][0]; c.save(); c.translate(x, H + 60 - 30 * ui.rush); c.transform(1, 0, .35 * ui.rush, 1, 0, 0); c.scale(k * 1.3, k); c.globalAlpha = .7 * ui.rush; c.fillStyle = mood().fern; for (let j = 0; j < 9; j++) { c.save(); c.rotate(-Math.PI / 2 + (j - 4) * .3); c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(60, -16 - (j % 3) * 4, 108 - Math.abs(j - 4) * 9, (j - 4) * 5); c.quadraticCurveTo(56, 8, 0, 6); c.fill(); c.restore(); } c.restore(); }
  }
  const shadow = (x, y, w, a = .42) => { c.save(); c.globalAlpha *= a; c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(x, y - 2, w, w * .2, 0, 0, TAU); c.fill(); c.restore(); };
  function drawPet(u) {
    if (!art[u.src] || u.down && !(ui.done && ui.done.how)) return; const up = u.wing && !u.down ? E.io(u.up || 0) : 0, f = u.down ? 11 : up > .1 ? flap(now, u.ph, u.run ? 75 : 105) : u.run && !u.wing ? 4 + (Math.floor((now + u.ph * 60) / 70) % 4) : u.frame, b = u.run ? 0 : Math.sin(now / 420 + u.ph), bob = up ? up * (u.wing.air + Math.sin(now / 160 + u.ph) * 5) : u.run ? Math.abs(Math.sin(now / 75 + u.ph)) * 7 : 0; // 🐉 용은 떠서 날아가고, 멈추면 내려앉음
    if (u.plus >= 5 && !u.down) { const g = u.h * Math.min(1, u.k); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (u.plus >= 10 ? .6 : .36) + Math.sin(now / 420 + u.ph) * .1; c.drawImage(kit.glow(u.plus >= 10 ? '#ffc94a' : '#b57aff'), u.x + u.ox - g * .8, u.y - g * 1.16 - u.z, g * 1.6, g * 1.46); c.restore(); } // 강화한 펫은 은은하게 빛남
    shadow(u.x + u.ox, u.y, Math.min(u.h * .42, 66) * clamp(1 - u.z / 420, .4, 1) * Math.min(1, u.k)); c.save(); c.translate(u.x + u.ox, u.y - u.z - bob); c.scale(u.face * u.k * u.sx * (1 - u.str * .7) * (1 - b * .012), u.k * u.sy * (1 + u.str) * (1 + b * .022)); const [R, r, gx, gy] = u.wing?.ring || [.62, .1, -.08, -.46], grow = (front) => { if (u.grow && !u.down) drawGrow(c, growOf(u.pet), u.grow, now / 1000, u.h * R, u.h * r, u.h * gx, u.h * gy, { front }); }; grow(false); kit.drawSprite(u, art[u.src], (f % 4) * u.cw, Math.floor(f / 4) * u.ch, u.cw, u.ch); grow(true); c.restore();
  }
  function drawFoe(o, x) { const F = FOE[o.f.id], w = (F.cw / F.ch) * o.h, fly = F.fly ? F.fly + Math.sin(now / 420 + o.ph) * 8 : 0, b = Math.sin(now / 420 + o.ph) * .022, img = art[`/assets/props/foe-${o.f.id}.webp`]; shadow(x, o.y, w * .4); c.save(); c.translate(x, o.y - fly); c.scale(o.k, o.k * (1 + b)); if (img) c.drawImage(img, 0, 0, F.cw, F.ch, -w / 2, -o.h, w, o.h); c.restore(); }
  const FACES = { moss: { battle: ['slime', 1.55], elite: ['rockturtle', 1.95], boss: ['golem', 2] }, ice: { battle: ['puff', 1.6], elite: ['snowman', 1.65], boss: ['mammoth', 2] }, heart: { boss: ['haechi', 2] } }; // 스테이지마다 표지판에 그릴 몬스터
  const PIC = { spring: [PROP.spring, 1.65], chest: [PROP.chest, 1.65] };
  function icon(k, x, y, r, theme = run.theme) { // 방 종류: 들어가면 보게 될 것을 그대로 그림 (덫·이끼 상자는 방에 놓이는 그림을 줄여서)
    const [, col] = ROOM[k], a = c.globalAlpha; c.save(); c.translate(x, y); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, r * 1.12, 0, TAU); c.fill(); const g = c.createRadialGradient(-r * .3, -r * .4, 1, 0, 0, r); g.addColorStop(0, '#fff6d8'); g.addColorStop(.75, col); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    if (k === '?') { c.fillStyle = '#2c1a0c'; c.font = `${r * 1.15}px 'Jua'`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, r * .07); }
    else if (k === 'trap') { c.scale(r / 82, r / 82); drawTrap({ y: 12, shut: .35, alpha: a }, 0); }
    else if (k === 'event') { c.scale(r / 118, r / 118); drawChest({ y: 62, moss: true, alpha: a }, 0); }
    else if (k === 'secret') { c.scale(r / 30, r / 30); c.rotate(-.7); c.lineCap = c.lineJoin = 'round'; for (const [w, st] of [[13, INK], [6.5, '#fff3b8']]) { c.lineWidth = w; c.strokeStyle = st; c.beginPath(); c.arc(-10, 0, 7, 0, TAU); c.moveTo(-3, 0); c.lineTo(18, 0); c.moveTo(11, 0); c.lineTo(11, 7); c.moveTo(18, 0); c.lineTo(18, 8); c.stroke(); } }
    else { const [src, z] = PIC[k] || FACES[theme]?.[k] || FACES.moss[k], F = FOE[src], im = art[F ? `/assets/props/foe-${src}.webp` : src]; if (im) { const w = F?.cw || im.width, h = F?.ch || im.height, q = (r * z) / Math.max(w, h); if (src === 'haechi') { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); c.drawImage(haechiFace(art), -r, -r, r * 2, r * 2); } else c.drawImage(im, 0, 0, w, h, -w * q / 2, -h * q / 2, w * q, h * q); } }
    c.restore();
  }
  function drawSign(o, x) {
    const hot = mode === 'idle' && hover === `go:${o.id}`, k = (.84 + (o.y - 480) / 620) * (hot ? 1.08 : 1); if (o.p <= 0) return; shadow(x, o.y, 34 * k); c.save(); c.translate(x, o.y); c.rotate(o.sway + (hot ? Math.sin(now / 160) * .02 : 0)); c.scale(k * o.p, k * o.p);
    if (hot || o.on) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .7; c.drawImage(kit.glow('#ffd65a'), -120, -260, 240, 240); c.restore(); }
    c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = '#7d4f28'; c.beginPath(); c.roundRect(-9, -112, 18, 114, 4); c.stroke(); c.fill(); c.fillStyle = 'rgba(255,214,150,.25)'; c.fillRect(-6, -108, 4, 106); if (run.theme === 'ice') { for (const [w, h, col, dy] of [[34, 15, INK, 2], [30, 11, '#cfeaf8', 1], [22, 7, '#ffffff', -3]]) { c.fillStyle = col; c.beginPath(); c.ellipse(0, dy, w, h, 0, Math.PI, TAU); c.fill(); } } else for (const d of [-1, 1]) { // 발치: 얼음 신전은 눈더미, 이끼 숲은 새잎
      c.save(); c.translate(d * 12, 0); c.rotate(-Math.PI / 2 + d * .7); c.translate(12, 0); kit.leafPath(c, 15); c.lineWidth = 4; c.stroke(); c.fillStyle = '#7fae45'; c.fill(); c.restore(); }
    const bob = mode === 'idle' ? Math.sin(now / 500 + o.id) * 2.5 : 0; kit.wood(0, -146 + bob, 46, hot || o.on ? '#ffe08a' : '#caa05c'); icon(o.type, 0, -146 + bob, 30); kit.text(nameOf(o.type), 0, -82, 23); c.restore();
    if (mode === 'idle') spots.push({ k: `go:${o.id}`, x, y: o.y - 105 * k, r: 78 * k });
    if (hot) for (let i = 0; i < 9; i++) { const q = ((i + now / 260) % 9) / 9, px = lerp(610, x - 20, q), py = lerp(590, o.y + 6, q); c.save(); c.globalAlpha = Math.sin(q * Math.PI) * .9; c.fillStyle = '#ffe9a0'; c.beginPath(); c.ellipse(px, py, 8, 4, 0, 0, TAU); c.fill(); c.restore(); }
  }
  function drawChest(o, x) {
    c.save(); c.globalAlpha = o.alpha ?? 1; shadow(x, o.y, 92 * (1 - (o.z || 0) / 900)); const k = (o.big ? 1.18 : 1) * (1 + (o.pop || 0) * .22); c.translate(x, o.y - (o.z || 0)); c.rotate(o.tilt || 0); c.scale(k * (1 + (o.pop || 0) * .1), k);
    if (o.open) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .75; c.drawImage(kit.glow('#ffd65a'), -170, -240, 340, 300); c.restore(); if (art[PROP.chest]) c.drawImage(art[PROP.chest], -92, -170, 184, 180); }
    else {
      const wood = c.createLinearGradient(0, -120, 0, 0); wood.addColorStop(0, '#c98a4b'); wood.addColorStop(1, '#7e4c25'); c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = wood;
      c.beginPath(); c.roundRect(-78, -70, 156, 70, 6); c.stroke(); c.fill(); c.beginPath(); c.moveTo(-82, -68); c.lineTo(-82, -84); c.quadraticCurveTo(-76, -126, 0, -128); c.quadraticCurveTo(76, -126, 82, -84); c.lineTo(82, -68); c.closePath(); c.stroke(); c.fill();
      c.strokeStyle = 'rgba(60,32,12,.5)'; c.lineWidth = 2; for (const yy of [-46, -22, -100]) { c.beginPath(); c.moveTo(-72, yy); c.lineTo(72, yy); c.stroke(); }
      const gold = c.createLinearGradient(0, -128, 0, 0); gold.addColorStop(0, '#ffe58a'); gold.addColorStop(1, '#c98a22'); c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = gold; for (const xx of [-62, 48]) { c.beginPath(); c.roundRect(xx, -120 + 6, 14, 114, 3); c.stroke(); c.fill(); } c.beginPath(); c.roundRect(-84, -74, 168, 12, 4); c.stroke(); c.fill(); c.beginPath(); c.roundRect(-15, -84, 30, 34, 6); c.stroke(); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(0, -70, 5, 0, TAU); c.fill(); c.fillRect(-2, -70, 4, 12);
      if (o.moss && run.theme === 'ice') for (const [grow, col, dy] of [[4, '#3f6f8c', 0], [0, '#bfe3f5', 0], [-3, '#f7fdff', -4]]) { // 뚜껑에 소복이 쌓인 눈과 발치의 눈더미
        c.fillStyle = col; for (const [a, b, r] of [[-60, -106, 15], [-40, -116, 19], [-14, -122, 22], [14, -121, 21], [40, -117, 19], [61, -107, 14], [-66, -4, 15], [-48, 0, 11], [64, -3, 16], [45, 1, 10]]) { c.beginPath(); c.ellipse(a, b, r + grow, (r + grow) * .74, 0, 0, TAU); c.fill(); }
      }
      else if (o.moss) for (const [a, b, r] of [[-60, -112, 24], [-30, -124, 26], [6, -128, 24], [40, -122, 22], [66, -104, 18], [-74, -70, 14], [72, -12, 15], [-70, -8, 16]]) { c.save(); c.translate(a, b); for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * 1.26 + a); c.translate(r * .4, 0); kit.leafPath(c, r * .62); c.lineWidth = 2.5; c.strokeStyle = '#26401a'; c.stroke(); c.fillStyle = i % 2 ? '#7fae45' : '#5d8f38'; c.fill(); c.restore(); } c.restore(); }
      if (o.thorn) for (let i = 0; i < 9; i++) { c.save(); c.translate(-64 + i * 16, -112); c.rotate((i - 4) * .16); c.fillStyle = '#5c8a3a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-7, 6); c.lineTo(0, -54 - (i % 3) * 14); c.lineTo(7, 6); c.closePath(); c.stroke(); c.fill(); c.restore(); }
    } c.restore();
  }
  function drawTrap(o, x) { // 덫: 벌어진 톱니 → 철컥
    c.save(); c.globalAlpha = o.alpha ?? 1; shadow(x, o.y + 4, 74); c.translate(x, o.y); c.lineJoin = 'round'; const up = o.shut; for (const d of [-1, 1]) { c.save(); c.scale(d, 1); c.rotate(-up * 1.15); c.lineWidth = 6; c.strokeStyle = INK; c.fillStyle = '#9aa3ad'; c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(40, 12, 74, -4); for (let i = 5; i >= 0; i--) { c.lineTo(10 + i * 12 + 6, -26); c.lineTo(8 + i * 11, -6); } c.closePath(); c.stroke(); c.fill(); c.restore(); }
    c.fillStyle = '#6d7680'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 4, 17, 9, 0, 0, TAU); c.stroke(); c.fill(); c.restore();
  }
  function drawObj(o) {
    const x = o.x - s; if (x < -260 || x > W + 260) return; if (o.kind === 'sign') return drawSign(o, x); if (o.kind === 'foe') return drawFoe(o, x); if (o.kind === 'chest') return drawChest(o, x); if (o.kind === 'trap') return drawTrap(o, x);
    if (o.kind === 'haechi') { c.save(); c.translate(x, o.y); drawMerry(c, art, now - o.at + 1); c.restore(); return; }
    if (o.kind === 'bite') { kit.food(o.id, x, o.by, 24); return; }
    if (o.kind === 'feast') { // 잔칫상: 가득 찬 그림 위로 빈 그림이 스며듦 (두 그림은 자리가 똑같음) · 등불은 은은하게, 수프에선 김이
      const f = art[PROP.feast], e = art[PROP.feast2]; if (!f || !e) return; const w = 424, h = w * f.height / f.width, y = o.y - o.z, a = o.alpha ?? 1, at = (u, v) => [x - w / 2 + w * u, y - h + h * v];
      c.save(); c.globalAlpha = a; shadow(x, o.y - 30, 168 * clamp(1 - o.z / 900, .4, 1)); c.translate(x, y); c.scale(1 + o.jig * .025, 1 - o.jig * .05); for (const [im, k] of [[f, 1 - o.gone], [e, o.gone]]) if (k > 0) { c.globalAlpha = a * (k < 1 && im === f ? 1 : k); c.drawImage(im, -w / 2, -h, w, h); } c.restore();
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * (.42 + Math.sin(now / 170) * .05); for (const u of [.127, .873]) { const [X, Y] = at(u, .45); c.drawImage(kit.glow('#ffb84a'), X - 62, Y - 62, 124, 124); } c.restore();
      if (o.gone < 1) { const [X, Y] = at(.745, .28); c.save(); c.lineCap = 'butt'; for (const [dx, ph] of [[-9, 0], [8, 2.1]]) for (let i = 0; i < 9; i++) { const q = i / 9, sway = (k) => Math.sin(now / 520 + ph + k * 4.4) * (3 + k * 9); c.globalAlpha = a * (1 - o.gone) * .42 * Math.sin((q + .08) * Math.PI) * (.75 + Math.sin(now / 700 + ph) * .25); c.strokeStyle = '#fff4dc'; c.lineWidth = 4 + q * 5; c.beginPath(); c.moveTo(X + dx + sway(q), Y - q * 52); c.lineTo(X + dx + sway(q + .11), Y - (q + .11) * 52); c.stroke(); } c.restore(); } return;
    }
    const img = art[PROP[o.img]]; if (!img) return; const w = (img.width / img.height) * o.h; c.save(); c.globalAlpha = o.alpha ?? 1; if (!o.water) shadow(x, o.y, w * .4); c.translate(x, o.y); if (o.flip) c.scale(-1, 1); c.drawImage(img, -w / 2, -o.h, w, o.h); if (o.glow || o.water) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .3 + .12 * Math.sin(now / 500 + o.x); c.drawImage(kit.glow('#7ff4e6'), -w * .8, -o.h * 1.2, w * 1.6, o.h * 1.5); } c.restore();
  }
  function drawPart(p) {
    const q = p.t / p.life, al = 1 - q * q; c.save(); c.globalAlpha = al;
    if (p.kind === 'dust') { c.globalAlpha = al * .5; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (.5 + q * .7), 0, TAU); c.fill(); } else if (p.kind === 'coin') { c.translate(p.x, p.y); kit.coin(0, 0, p.size, Math.abs(Math.cos(p.rot))); } else if (p.kind === 'stone') kit.stone(p.x, p.y, p.size); else { c.globalCompositeOperation = 'lighter'; const z = p.size * (1 - q * .5); c.drawImage(kit.glow(p.color), p.x - z / 2, p.y - z / 2, z, z); } c.restore();
  }

  // ── 그리기: 앞에 뜨는 것
  const GLYPH = { // 나무 단추의 문양
    sfx() { c.beginPath(); c.moveTo(-15, -5); c.lineTo(-8, -5); c.lineTo(1, -13); c.lineTo(1, 13); c.lineTo(-8, 5); c.lineTo(-15, 5); c.closePath(); c.stroke(); c.fill(); for (const [w, col] of [[8, INK], [4, '#fff1c9']]) { c.strokeStyle = col; c.lineWidth = w; for (const r of [7, 14]) { c.beginPath(); c.arc(3, 0, r, -.75, .75); c.stroke(); } } if (!sfx.on) { c.strokeStyle = '#e2563a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-15, 15); c.lineTo(15, -15); c.stroke(); } },
    lead() { const p = () => { c.beginPath(); c.moveTo(-14, -3); c.lineTo(3, -3); c.lineTo(3, -12); c.lineTo(16, 1); c.lineTo(3, 14); c.lineTo(3, 5); c.lineTo(-14, 5); c.closePath(); }; c.lineWidth = 7; p(); c.stroke(); c.fillStyle = '#ffd65a'; c.fill(); },
    auto() { for (const [w, col] of [[9, INK], [4.5, '#fff1c9']]) { c.strokeStyle = col; c.lineWidth = w; for (const d of [0, Math.PI]) { c.save(); c.rotate(d); c.beginPath(); c.arc(0, 0, 12, -2.7, -.5); c.stroke(); c.beginPath(); c.moveTo(6, -9); c.lineTo(13, -4); c.lineTo(15, -12); c.stroke(); c.restore(); } } },
    map() { c.fillStyle = '#f1dfae'; c.beginPath(); c.moveTo(-15, -11); c.lineTo(-5, -15); c.lineTo(5, -11); c.lineTo(15, -15); c.lineTo(15, 11); c.lineTo(5, 15); c.lineTo(-5, 11); c.lineTo(-15, 15); c.closePath(); c.stroke(); c.fill(); c.strokeStyle = '#c0532f'; c.lineWidth = 3; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(-10, 6); c.lineTo(-1, -2); c.lineTo(9, 1); c.stroke(); c.setLineDash([]); },
    music() { const n = () => { c.beginPath(); c.moveTo(-6, 9); c.lineTo(-6, -12); c.lineTo(10, -15); c.lineTo(10, 6); }; c.lineWidth = 8; n(); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#fff1c9'; n(); c.stroke(); for (const [a, b] of [[-9, 10], [7, 7]]) { c.beginPath(); c.ellipse(a, b, 5.5, 4.5, -.3, 0, TAU); c.fill(); } if (!music.on) { c.strokeStyle = '#e2563a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-15, 15); c.lineTo(15, -15); c.stroke(); } },
    home() { c.beginPath(); c.moveTo(-16, 0); c.lineTo(0, -15); c.lineTo(16, 0); c.lineTo(11, 0); c.lineTo(11, 14); c.lineTo(-11, 14); c.lineTo(-11, 0); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#8a5829'; c.fillRect(-4, 4, 8, 10); },
    flag() { c.beginPath(); c.moveTo(-9, 15); c.lineTo(-9, -15); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-9, -14); c.quadraticCurveTo(2, -20, 14, -11); c.lineTo(13, 2); c.quadraticCurveTo(2, -6, -9, 1); c.closePath(); c.stroke(); c.fill(); },
  };
  function button(k, x, y, name, draw, below) { // 나무 단추
    const hot = hover === k; c.save(); c.translate(x, y); const z = (hot ? 1.08 : 1) * (press === k ? .9 : 1); c.scale(z, z); kit.wood(0, 0, 29, hot ? '#ffe08a' : '#caa05c'); c.fillStyle = '#fff1c9'; c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = c.lineCap = 'round'; draw(); c.restore(); if (hot) kit.text(name, clamp(x, 70, W - 90), y + (below ? 54 : -58), 24); spots.push({ k, x, y, r: 36 });
  }
  function plank(k, x, y, w, label, h = 62, size = 31) { // 나무 널빤지 단추
    const hot = hover === k; c.save(); c.translate(x, y); const z = (hot ? 1.05 : 1) * (press === k ? .95 : 1); c.scale(z, z); c.fillStyle = 'rgba(8,6,2,.5)'; c.beginPath(); c.roundRect(-w / 2 + 2, -h / 2 + 8, w, h, 12); c.fill(); const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, hot ? '#e8b873' : '#cf9a5b'); g.addColorStop(1, '#8a5829'); c.lineWidth = 8; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = g; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 12); c.stroke(); c.fill(); c.strokeStyle = 'rgba(82,47,19,.4)'; c.lineWidth = 2; for (const d of [-14, 4, 19]) { c.beginPath(); c.moveTo(-w / 2 + 12, d); c.bezierCurveTo(-w / 6, d - 5, w / 6, d + 5, w / 2 - 12, d - 1); c.stroke(); } c.fillStyle = '#4b2f16'; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * (w / 2 - 14), 0, 4, 0, TAU); c.fill(); } kit.text(label, 0, 1, size); c.restore(); spots.push({ k, x, y, w: w / 2, h: h / 2 });
  }
  function drawTop() { // 왼쪽 위: 보스까지의 길 · 오른쪽 위: 챙긴 보물
    const p = ui.hud, at = run.pos == null ? -1 : Math.floor(run.nodes.find((n) => n.id === run.pos)?.L ?? 0); c.save(); c.translate(0, -(1 - p) * 130); c.lineCap = 'round'; const vine = (x) => 74 + Math.sin(x / 60) * 5, last = layersOf(run.star), X = (i) => 40 + i * (last > 4 ? 33 : 62);
    kit.text(placeName(), 32, 34, 32, { align: 'left', fill: kit.grad(34, 32, '#fffbe0', mood().title) }); c.font = "32px 'Jua'"; const tw = c.measureText(placeName()).width; for (let i = 0; i < run.star; i++) kit.starPath(32 + tw + 26 + i * 28, 32, 12, '#ffd65a'); if (run.trait) kit.text(traitName(run.trait), 32 + tw + 26 + run.star * 28, 35, 22, { align: 'left', fill: '#ffe08a' });
    for (const [w, col] of [[11, INK], [6, '#6b8f3a']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let x = X(0) - 14; x <= X(last); x += 8) c.lineTo(x, vine(x)); c.stroke(); }
    for (let i = 0; i <= last; i++) { const x = X(i), y = vine(x), boss = i === last, here = i === at; if (boss) { icon('boss', x + 8, y, 17); continue; } c.fillStyle = INK; c.beginPath(); c.arc(x, y, here ? 14 : 10, 0, TAU); c.fill(); c.fillStyle = heart() ? SEASON[i].color : here ? '#ffe08a' : i < at ? '#d99a3a' : '#5d6b42'; if (heart() && !here) c.globalAlpha = i < at ? .45 : .8; c.beginPath(); c.arc(x, y, here ? 10 + Math.sin(now / 250) : 6.5, 0, TAU); c.fill(); c.globalAlpha = 1; }
    const s2 = fmtCost(ui.coins); c.font = "38px 'Jua'"; const cw = c.measureText(s2).width; kit.coin(W - 52 - cw, 42, 17); kit.text(s2, W - 26, 43, 38, { align: 'right', fill: kit.grad(43, 38, '#fff7c0', '#ffc13d') }); if (ui.stone) { const n = String(ui.stone); c.font = "32px 'Jua'"; kit.stone(W - 50 - c.measureText(n).width, 88, 15); kit.text(n, W - 26, 89, 32, { align: 'right', fill: kit.grad(89, 32, '#f6e6ff', '#c08cff') }); }
    if (run.lunch && !ui.done) { const n = lunchLeft(), low = n < EXP_LUNCH_LOW, s3 = t('식량 {n}', { n: run.lunch.meals.toLocaleString() }); c.font = "26px 'Jua'"; kit.basket(W - 54 - c.measureText(s3).width, 134, 17 * (low ? 1 + Math.sin(now / 200) * .08 : 1), lunchArt()); kit.text(s3, W - 26, 135, 26, { align: 'right', fill: low ? '#ff9a7a' : '#fff1c9' }); kit.text(t('약 {n}턴', { n }), W - 26, 162, 19, { align: 'right', fill: low ? '#ff9a7a' : '#e6d9bb' }); if (run.bell) kit.bell(W - 46, 204, 17, Math.sin(now / 500) * .12); } c.restore();
  }
  function drawHud() {
    const p = ui.hud; if (p <= 0) return; drawTop(); units.forEach((u, i) => kit.medal(u, i, ui.done ? p * (1 - clamp(ui.doneP * 2, 0, 1)) : p, now, art[`/assets/props/pet-${u.pet}-face.webp`])); if (ui.done) return; const y = 664 + (1 - p) * 150, free = mode === 'idle'; c.save(); if (!free) c.globalAlpha = .55;
    if (canLead()) button('lead', 856, y, t(lead() ? '직접 지휘해요' : '알아서 싸워요'), lead() ? GLYPH.lead : GLYPH.auto); button('map', 930, y, t('지도'), GLYPH.map); button('sfx', 1004, y, sfx.on ? t('효과음 끄기') : t('효과음 켜기'), GLYPH.sfx); button('music', 1078, y, music.on ? t('음악 끄기') : t('음악 켜기'), GLYPH.music); button('home', 1152, y, t('농장에 다녀오기'), GLYPH.home); button('flag', 1226, y, t('물러나기'), GLYPH.flag); c.restore();
  }
  function drawMap() { // 양피지 지도: 두루마리가 양옆으로 펼쳐짐
    const q = ui.map; spots = [{ k: 'shut', x: W / 2, y: H / 2, w: W, h: H }]; c.fillStyle = `rgba(6,9,4,${.6 * q})`; c.fillRect(0, 0, W, H); const hw = 575 * q, y0 = 122, y1 = 598, edge = (y) => Math.sin(y / 23) * 4; c.save(); c.beginPath(); c.rect(W / 2 - hw, 0, hw * 2, H); c.clip();
    const g = c.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 660); g.addColorStop(0, '#f5e3b5'); g.addColorStop(.75, '#e2c589'); g.addColorStop(1, '#b98f50'); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 8; c.lineJoin = 'round'; c.beginPath(); for (let x = 60; x <= 1220; x += 20) c.lineTo(x, y0 + edge(x)); for (let x = 1220; x >= 60; x -= 20) c.lineTo(x, y1 + edge(x + 40)); c.closePath(); c.stroke(); c.fill(); c.fillStyle = 'rgba(140,96,44,.13)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(120 + i * 96, 190 + ((i * 137) % 360), 30 + (i % 4) * 16, 18 + (i % 3) * 10, i, 0, TAU); c.fill(); }
    kit.text(run.trait ? `${placeName()} · ${traitName(run.trait)}` : placeName(), W / 2, y0 + 40, 36, { fill: '#5a3516', stroke: 'rgba(255,240,200,.9)' }); if (run.trait) { const T = MAP_TRAITS[run.trait], a = t(T.good), b = t(T.bad); c.font = "21px 'Jua'"; const wa = c.measureText(a).width, x0 = W / 2 - (wa + 26 + c.measureText(b).width) / 2, ink = { align: 'left', stroke: 'rgba(255,240,200,.95)' }; kit.text(a, x0, y0 + 71, 21, { ...ink, fill: '#2f7a3a' }); kit.text(b, x0 + wa + 26, y0 + 71, 21, { ...ink, fill: '#b8402c' }); } const pos = (n) => [160 + n.L * (972 / layersOf(run.star)), n.hidden ? 328 : 205 + ((n.k + .5) / n.n) * 370], R = { boss: 38, secret: 17, '?': 14 }, names = [], by = Object.fromEntries(run.nodes.map((n) => [n.id, n])), seen = run.path;
    for (const n of run.nodes) for (const id of n.next) { const m = by[id]; if (!m) continue; const [a, b] = pos(n), [d, e] = pos(m), i = seen.indexOf(n.id), walked = i >= 0 && seen[i + 1] === id; c.strokeStyle = walked ? '#c0392b' : 'rgba(96,60,24,.55)'; c.lineWidth = walked ? 6 : 3.5; c.lineCap = 'round'; c.setLineDash(walked ? [] : [2, 9]); c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2, (b + e) / 2 + Math.sin(n.id * 2.3) * 12, d, e); c.stroke(); } c.setLineDash([]);
    for (const n of run.nodes) { const [x, y] = pos(n), can = run.next.includes(n.id), hot = hover === `go:${n.id}`, k = label(n); c.save(); if (seen.includes(n.id) && n.id !== run.pos) c.globalAlpha = .5; if (can) { c.save(); c.globalAlpha = .55 + .35 * Math.sin(now / 220); c.strokeStyle = '#d8451f'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 34 + Math.sin(now / 220) * 3, 0, TAU); c.stroke(); c.restore(); spots.push({ k: `go:${n.id}`, x, y, r: 32 }); } const r = R[k] || 25; icon(k, x, y, r * (hot ? 1.15 : 1)); c.restore(); if (k !== '?') names.push([nameOf(k), x, y + r + 17, seen.includes(n.id) && n.id !== run.pos]); }
    if (heart()) SEASON.forEach((q, i) => kit.text(t(q.name), 160 + i * 243, 566, 30, { fill: ['#c8527e', '#4f8a2a', '#c0591c', '#3f7fb0'][i], stroke: 'rgba(255,240,200,.95)' }));
    for (const [name, x, y, gone] of names) { c.save(); if (gone) c.globalAlpha = .55; kit.text(name, x, y, 18, { fill: '#5a3516', stroke: 'rgba(255,240,200,.95)' }); c.restore(); }
    const me = run.pos != null && by[run.pos], face = alive()[0]; const [mx, my] = me ? pos(me) : [104, 387]; if (face && !ui.cover) { const yy = my - (me ? 52 : 0) + Math.sin(now / 260) * 5; kit.wood(mx, yy, 24, '#ffe08a'); c.fillStyle = '#6f9a4c'; c.beginPath(); c.arc(mx, yy, 21, 0, TAU); c.fill(); kit.faceDisc(art[`/assets/props/pet-${face.pet}-face.webp`], mx, yy, 21); } c.restore(); if (ui.cover?.q) ui.cover.moss.draw(ui.cover.q); // 막대 뒤로 삐져나오게 (지도 밖으로 자르지 않음)
    for (const d of [-1, 1]) { const x = W / 2 + d * hw, r = c.createLinearGradient(x - 22, 0, x + 22, 0); r.addColorStop(0, '#a87a3d'); r.addColorStop(.4, '#f3dba2'); r.addColorStop(1, '#8a5f2b'); c.fillStyle = r; c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.roundRect(x - 20, y0 - 20, 40, y1 - y0 + 40, 14); c.stroke(); c.fill(); }
    if (ui.cover?.say) { const z = ui.cover.say; c.save(); c.translate(W / 2, H / 2); c.scale(z, z); kit.text(t(stageOf(run.theme).cover), 0, 0, 60, { fill: kit.grad(0, 60, '#fffbe0', run.theme === 'ice' ? '#a9e4ff' : '#d5f08a') }); c.restore(); }
  }
  function drawAsk() { const a = ui.ask, p = a.p; c.save(); c.fillStyle = `rgba(6,9,4,${.4 * clamp(p, 0, 1)})`; c.fillRect(0, 0, W, H); c.restore(); spots = []; kit.text(a.title, W / 2, 236 - (1 - p) * 60, 42, { fill: kit.grad(236, 42, '#fffbe0', '#ffd27a') }); if (a.sub) kit.text(a.sub, W / 2, 282 - (1 - p) * 40, 24, { fill: a.tone || '#ffb39c' }); a.opts.forEach(([k, l], i) => plank(`opt:${k}`, W / 2 + (i - .5) * 330, (a.sub ? 350 : 330) + (1 - p) * 60, 280, l)); }
  function drawDone() {
    const { how, r } = ui.done, q = ui.doneP, isle = landed(), y = 176, win = how === 'clear'; spots = []; if (how !== 'wipe') { c.save(); c.translate(W / 2, y + 20); c.rotate(now / 5000); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 30, 0, 0, 420); g.addColorStop(0, `rgba(255,226,130,${win ? .5 : .25})`); g.addColorStop(1, 'rgba(255,226,130,0)'); c.fillStyle = g; c.globalAlpha = Math.min(1, q * 2); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(420, -50); c.lineTo(420, 50); c.fill(); } c.restore(); }
    const z = lerp(1.5, 1, E.out(clamp(q * 2, 0, 1))); c.save(); c.globalAlpha = clamp(q * 4, 0, 1); c.translate(W / 2, y); c.scale(z, z); kit.text(t({ clear: '원정 성공!', retreat: '무사히 돌아왔어요', wipe: alive().length ? '지쳐서 돌아왔어요' : '원정대가 쓰러졌어요' }[how]), 0, 0, win ? 96 : 66, { fill: how === 'wipe' ? kit.grad(0, 66, '#dfe5ee', '#8b95a8') : kit.grad(0, 90, '#fffbd0', '#ffa928') }); c.restore(); if (q < .45) return; c.save(); c.globalAlpha = clamp((q - .45) * 3, 0, 1);
    c.font = "52px 'Jua'"; const got = [(r.coins || run.theme !== 'heart') && [(x) => kit.coin(x, 276, 23), `+${fmtCost(r.coins)}`, '#fff7c0', '#ffc13d'], r.stone && [(x) => kit.stone(x, 276, 22), `+${r.stone}`, '#f6e6ff', '#c08cff'], r.piece && [(x) => landPiece(c, r.piece, x - 8, 276, 236, -.08), `${r.piece}/${EXP_PIECES}`, '#f4ffd8', '#a6e06a'], ...[r.gift, r.statue, r.pill && 'pill'].map((id) => id && [(x) => drawGift(id, x, 276, 25), '+1', '#f4ffd8', '#8fdc5a']), r.grow && [(x) => drawGift(r.grow.id, x, 276, 25, 0, r.grow.n), '+1', '#f6e6ff', '#b478ff']].filter(Boolean).map((g) => [...g, c.measureText(g[1]).width + 34]); let gx = W / 2 - (got.reduce((a, g) => a + g[4], 0) + (got.length - 1) * 66) / 2; // 얻은 것 한 줄: 코인 · 원석 · 지도 조각
    for (const [pic, s, a, b, wd] of got) { pic(gx); kit.text(s, gx + 34, 277, 52, { align: 'left', fill: kit.grad(277, 52, a, b) }); gx += wd + 66; }
    const line = [r.xp || run.theme !== 'heart' ? `${t('경험치')} +${r.xp}` : '', r.maps ? `${t('보물지도')} ${mapNames(r)}` : '', how === 'clear' && r.floor && !isle ? t('다음은 {n}층이에요', { n: r.floor + 1 }) : how !== 'clear' && floorShown(run.floor) ? t('다음에도 {n}층부터예요', { n: run.floor }) : '', how === 'wipe' && run.star && (r.coins || r.stone || !heart()) ? t(r.near?.hungry ? '챙긴 보물의 1/3만 들고 왔어요' : '챙긴 보물의 1/3만 들고, 도시락은 두고 왔어요') : ''].filter(Boolean).join('   '); kit.text(line, W / 2, 332, 28, { fill: '#d9f3a8' }); if (r.near) kit.text((r.near.hungry ? `${t('도시락이 다 떨어졌어요')}  ·  ` : '') + (r.near.boss ? t('보스 체력이 {n}% 남았어요', { n: r.near.left }) : t('보스까지 {n}칸 남았어요', { n: Math.ceil(r.near.steps) })), W / 2, 228, 27, { fill: r.near.boss && r.near.left <= 30 ? '#ffb39c' : '#e6d9bb' }); const food = r.lunch || r.feast?.items; let yy = 374; if (food && Object.keys(food).length) { const xs = Object.entries(food).slice(-6), say = r.feast ? `${t('승리 잔치!')}  ${t('경험치')} +${r.feast.xp}%` : t('남은 도시락'); c.font = "25px 'Jua'"; const tw = c.measureText(say).width + 18, ws = xs.map(([, n]) => c.measureText(`${n}`).width + 62); let x = W / 2 - (tw + ws.reduce((a, b) => a + b, 0)) / 2; kit.text(say, x, yy, 25, { align: 'left', fill: '#e6d9bb' }); x += tw; xs.forEach(([id, n], i) => { kit.food(id, x + 20, yy, 18); kit.text(`${n}`, x + 44, yy, 25, { align: 'left', fill: '#fff1c9' }); x += ws[i]; }); yy += 38; } if (r.ups.length) { kit.text(r.ups.map((u) => `${tr(u.name)} Lv.${u.lv}!`).join('   '), W / 2, yy, 28, { fill: '#ffe08a' }); yy += 38; } if (r.down.length) kit.text(`${r.down.map((n) => tr(n)).join(', ')} — ${t('한 시간 쉬어요')}`, W / 2, yy, 24, { fill: '#cfd6c4' }), yy += 36; c.restore(); if (mode === 'done') planks(win, isle);
  }
  function planks(win, isle) { // 결과판 아래 단추: 가는 곳을 그대로 적음
    if (isle) return plank('out', W / 2, 664, 370, t('빛을 따라 나가기')); const more = win && heart() && api.view().maps > 0; // 숲의 심장은 지도 한 장에 한 층: 지도가 남았으면 야영지에서 다음 층 채비
    if (win && !teach() && !ptsLeft() && !more) return plank('out', W / 2 + 50, 640, 300, t('농장으로'));
    plank('regroup', W / 2 - 120, 640, 310, t(!teach() && ptsLeft() ? '스킬 찍으러 가기' : more ? '야영지로' : !teach() ? (grown() ? '강화하러 가기' : '훈련하러 가기') : win ? '야영지로' : '다시 가 보기')); plank('out', W / 2 + 220, 640, 270, t('농장으로'));
  }
  function drawPops() {
    for (const p of pops) { const q = p.t / 1300, z = q < .1 ? lerp(.4, 1.3, q / .1) : q < .2 ? lerp(1.3, 1, (q - .1) / .1) : 1; c.save(); c.globalAlpha = clamp((p.ms - p.t) / 390, 0, 1); c.translate(p.x, p.y - E.out(Math.min(1, q)) * 50); c.scale(z, z); kit.text(p.text, 0, 0, p.size, { fill: kit.grad(0, p.size, ...p.col) }); c.restore(); }
  }
  function drawIris() {
    if (ui.iris < 1) { c.fillStyle = '#0c1208'; c.beginPath(); c.rect(0, 0, W, H); const R = E.io(ui.iris) * 820; for (let i = 60; i >= 0; i--) { const a = (i / 60) * TAU, d = R * (1 + .06 * Math.sin(i * 1.7)); c[i === 60 ? 'moveTo' : 'lineTo'](W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); } c.closePath(); c.fill('evenodd'); }
  }
  function draw() {
    const dpr = canvas.width / W, sh = ui.shake; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); spots = []; c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    if (lob) { lob.draw(); for (const p of parts) if (!p.low) drawPart(p); lob.note(); drawPops(); if (ui.ask) drawAsk(); else if (mode === 'lobby' && ui.iris === 1) campHint(); spots = guide.busy || !ui.ask ? guided() : spots; drawIris(); c.restore(); return; }
    c.save(); c.translate(W / 2 + rnd(-sh, sh), H / 2 + rnd(-sh, sh)); c.scale(1.02, 1.02); c.translate(-W / 2, -H / 2); ground(); gateLight();
    const all = [...objs.map((o) => [o.y - (o.kind === 'haechi' ? 60 : 0), () => drawObj(o)]), ...units.map((u) => [u.y, () => drawPet(u)]), [keep.y, keep.draw]].sort((a, b) => a[0] - b[0]); for (const [, f] of all) f(); for (const p of parts) drawPart(p); ferns();
    if (ui.mark > 0) { const u = alive()[0]; if (u) { c.save(); c.translate(u.x + 10, u.y - 176); c.scale(ui.mark, ui.mark); kit.text('!', 0, 0, 84, { fill: kit.grad(0, 84, '#fff3b0', '#ff5a34') }); c.restore(); } } c.restore();
    const v = c.createRadialGradient(W / 2, H * .52, 360, W / 2, H * .52, 800); v.addColorStop(0, 'rgba(6,10,4,0)'); v.addColorStop(1, 'rgba(6,10,4,.72)'); c.fillStyle = v; c.fillRect(0, 0, W, H); if (ui.dim > 0) { c.fillStyle = `rgba(8,10,16,${ui.dim})`; c.fillRect(0, 0, W, H); } if (ui.flash > .01) { c.globalAlpha = ui.flash; c.fillStyle = '#fff3cf'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    drawPops();
    drawHud(); if (ui.title > 0) { c.save(); c.globalAlpha = ui.title; kit.text(placeName(), W / 2, 220, 84, { fill: kit.grad(220, 84, '#fffbe0', mood().title) }); for (let i = 0; i < run.star; i++) kit.starPath(W / 2 + (i - (run.star - 1) / 2) * 58, 304, 24, '#ffd65a'); if (run.trait && ui.road > 0) { const T = MAP_TRAITS[run.trait]; c.translate(W / 2, 372); c.scale(ui.road, ui.road); kit.text(traitName(run.trait), 0, 0, 46, { fill: '#ffe08a' }); kit.text(t(T.good), 0, 42, 26, { fill: '#cdf59a' }); kit.text(t(T.bad), 0, 74, 26, { fill: '#ffb39a' }); } c.restore(); }
    if (ui.done && !(ui.cover && ui.map === 1)) drawDone(); if (mode !== 'lobby' && !lob) drawCred(); if (ui.map > 0) drawMap(); drawCharm(); drawPiece(); if (ui.ask) drawAsk(); if (teach()) { if (mode === 'idle') trailHint(); else if (mode === 'done' && ui.done?.how === 'clear') guide.hint('야영지에서 원석을 써 보게', [520, 604], 520, 440); } spots = guided();
    drawIris(); if (ui.light > 0) { c.globalAlpha = ui.light; c.fillStyle = '#f4ffdc'; c.fillRect(0, 0, W, H); } c.restore();
  }
  const guided = () => { const xs = guide.draw(hover); return guide.busy ? xs : spots; }; // 촌장이 말하는 동안엔 말풍선만 눌림
  function campHint() { // 야영지: 고르기 → 도시락 → 떠나기, 그리고 처음 다녀온 뒤엔 강화제
    if (guide.busy) return; if (lob.training && !told.gym && api.view().roster.some((p) => !p.lent)) { told.gym = true; let seen = ''; try { seen = localStorage.getItem(GYM_TOLD); localStorage.setItem(GYM_TOLD, '1'); } catch {} if (!seen || lesson) { guide.say('gym'); return; } } // 훈련 자리를 처음 펼쳤을 때 한 번
    if (!teach() && !lesson && !told.lead && ptsLeft()) { told.lead = true; let seen = ''; try { seen = localStorage.getItem(LEAD_TOLD); localStorage.setItem(LEAD_TOLD, '1'); } catch {} if (!seen) { told.pill = true; lob.openPlans(); guide.say('lead'); return; } } // 🚩 처음으로 스킬을 찍을 수 있을 때 한 번
    if (!teach() && !lesson && !told.pill) { // 🌟 최대 레벨에 처음 도달했거나 영단을 처음 얻었을 때 한 번씩 (영단 이야기를 들었으면 앞의 것은 건너뜀)
      told.pill = true; const v = api.view(), key = v.bag.pill ? 'pill' : v.roster.some((p) => !p.lent && p.need === 0) ? 'full' : ''; let seen = ''; try { seen = localStorage.getItem(PILL_TOLD) || ''; if (key && seen !== 'pill' && seen !== key) localStorage.setItem(PILL_TOLD, key); } catch {} if (key && seen !== 'pill' && seen !== key) { guide.say(key); return; }
    }
    if (lesson === 'gym') { if (!lob.training) return guide.hint('훈련하기를 눌러 보게', [1022, 500], 668, 60); if (!api.view().gym.length) return guide.hint('키울 펫을 고르게. 넷까지 세울 수 있다네', lob.seat(0), 668, 60); lesson = ''; sleep(900).then(() => on && mode === 'lobby' && guide.say('bye')); return; }
    if (lesson) { const v = api.view(), b = v.bag, up = v.roster.reduce((a, p) => a + (p.plus || 0), 0), end = (key, ms) => { lesson = ''; sleep(ms).then(() => on && mode === 'lobby' && guide.say(key).then(() => { if (key !== 'alone') lesson = 'gym'; })); }; told.up ??= up; if (up > told.up) return end('strong', 1700); if (!lob.board) return; if (b.potion && !lob.canFeed) return end(v.roster.length ? 'later' : 'alone', 900); if (b.potion) guide.hint('특등급 작물을 더하면 펫이 더 세진다네', [779, 290, 1], 668, 60); else if (b.stone >= 5) guide.hint('원석 다섯 개로 강화제를 하나 만들어 보게', [521, 290, 1], 668, 60); return; }
    if (!teach()) return; const n = lob.picked.length, full = n >= Math.min(4, api.view().roster.filter((p) => !p.rest).length), fed = Object.keys(lob.lunch).length;
    if (!n) return guide.hint('함께 갈 펫을 누르게. 넷까지 데려갈 수 있다네', lob.seat(0)); if (lob.packing && !fed) { if (!told.lunch) { told.lunch = true; guide.say('lunch'); return; } return guide.hint('‘알아서 담기’를 눌러 보게', [505, 290, 1]); }
    if (!fed) return guide.hint(full ? '빈속으로는 못 싸우지! 도시락 바구니를 누르게' : '더 데려가도 좋네. 다 골랐으면 도시락을 싸게', [872, 372]); guide.hint(lob.packing ? ['{n}턴은 거뜬하겠구먼. 이제 떠나 보세!', { n: lob.turns }] : '채비가 끝났구먼! 이제 떠나 보세', [1096, 588]);
  }
  function trailHint() { // 갈림길: 무엇을 누르면 되는지
    if (guide.busy) return; if (ui.map) { if (ui.map === 1) guide.hint('빨간 줄이 지나온 길일세. 다 봤으면 아무 데나 누르게', null, 640, 60, 640); return; } const L = run.next.length ? run.nodes.find((n) => n.id === run.next[0]).L : -1, sign = objs.find((o) => o.kind === 'sign'), top = sign && [sign.x, sign.y - 190]; if (L === 0) guide.hint('표지판을 눌러 보게', top, 640); else if (L === 1 || L === 2) guide.hint('한쪽만 갈 수 있다네. 마음 가는 길로 고르게', null, 640); else if (L === 3) told.map ? guide.hint('표지판을 눌러 계속 가 보세', top, 640) : guide.hint('지도를 누르면 앞길이 보인다네', [930, 628], 640); else if (L === 4) guide.hint('이제 이 굴의 주인을 만나러 가세', top, 640);
  }
  function step(ms) {
    const dt = Math.min(ms, 50); now += dt; const over = []; for (const w of tweens) { w.t += dt; const p = clamp(w.t / w.ms, 0, 1); w.fn(w.ease(p)); if (p >= 1) over.push(w); } tweens = tweens.filter((w) => !over.includes(w)); for (const w of over) w.ok();
    const k = dt / 1000; parts = parts.filter((p) => (p.t += dt) < p.life); pops = pops.filter((p) => (p.t += dt) < p.ms); for (const p of parts) { p.vy += p.g * k; const d = Math.exp(-p.drag * k); p.vx *= d; p.vy *= d; p.x += p.vx * k; p.y += p.vy * k; p.rot += p.vr * k; if (p.floor && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -.35; p.vx *= .5; p.vr *= .5; } }
    ui.rush = lerp(ui.rush, clamp((trip - tripWas) / Math.max(dt, 1) / 1.1, 0, 1), 1 - Math.exp(-dt / 160)); tripWas = trip;
    ui.shake *= Math.exp(-dt / 70); if (ui.shake < .3) ui.shake = 0; ui.flash *= Math.exp(-dt / 110); for (const u of units) { kit.flex(u, dt); if (u.wing) u.up = clamp((u.up || 0) + dt * (u.run || u.aloft ? .004 : -.003), 0, 1); u.hud *= Math.exp(-dt / 160); u.hpg = u.hpg > u.hpv ? Math.max(u.hpv, u.hpg - u.max * k * .55) : u.hpv; if ((mode === 'idle' || mode === 'lobby' && !u.run) && !u.down && !u.z && Math.random() < dt / 5200) hop(u, 24, 260); }
  }
  const due = pacer();
  function loop(ts) { if (!on) return; raf = requestAnimationFrame(loop); if (!due(ts)) return; const r = canvas.getBoundingClientRect(), w = Math.round(Math.min(r.width * devicePixelRatio, 2560)); if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round((w * H) / W); } step(Math.max(0, ts - last)); last = ts; if (!bt?.shown) draw(); }

  // ── 손
  const xy = (ev) => { const r = canvas.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * W, ((ev.clientY - r.top) / r.height) * H]; };
  const spot = (ev) => { const [x, y] = xy(ev); for (let i = spots.length - 1; i >= 0; i--) { const o = spots[i]; if (o.r ? Math.hypot(x - o.x, y - o.y) < o.r : Math.abs(x - o.x) < o.w && Math.abs(y - o.y) < o.h) return o.k; } return ''; };
  const usable = (k) => (guide?.busy ? k.startsWith('chief') : mode === 'lobby' ? k !== 'depart' || lob.picked.length > 0 && run.phase === 'party' : k === 'music' || k === 'sfx' ? !ui.map && !ui.ask : k.startsWith('go:') || ['map', 'home', 'flag', 'shut', 'lead'].includes(k) ? mode === 'idle' : k.startsWith('opt:') ? mode === 'ask' : (k === 'out' || k === 'regroup') && mode === 'done');
  const CALM = ['shut', 'chief', 'lb:shut:', 'lb:hold:']; // 넓게 깔린 자리: 지나가도 소리가 안 남
  const onMove = (ev) => { if (lob) { lob.haul(...xy(ev)); if (lob.holding) { hover = ''; canvas.style.cursor = 'grabbing'; return; } } const k = spot(ev), h = usable(k) ? k : ''; if (h && h !== hover && !CALM.includes(h)) sfx.step(); hover = h; canvas.style.cursor = h && (h === 'chief' || !CALM.includes(h)) ? (lob?.loose(h) ? 'grab' : 'pointer') : 'default'; };
  const showMap = (v) => { if (v) told.map = true; sfx.paper(v); tween(v ? 420 : 220, (p) => { ui.map = v ? p : 1 - p; }, E.io); };
  function onDown(ev) {
    if (mode === 'cover') return hurry();
    if (guide.busy) { onMove(ev); return hover === 'chief:skip' ? guide.skip() : guide.next(); }
    onMove(ev); const k = hover; press = k; if (!k) { if (mode === 'lobby' && spot(ev) === 'depart') lob.nobody(); return; }
    if (k.startsWith('go:')) return go(Number(k.slice(3))); if (k.startsWith('opt:')) return ui.ask?.pick(k.slice(4)); if (k.startsWith('lb:pet:') && lob.grab(k.slice(7), ...xy(ev))) { try { canvas.setPointerCapture(ev.pointerId); } catch {} return; } if (k.startsWith('lb:')) return lob.press(k.slice(3)); if (k === 'depart') return setOut(); if (k === 'regroup') return regroup(); if (k === 'fold') return leave(true); if (k === 'shut') return showMap(false); if (k === 'out' || k === 'home') return leave(); sfx.tap(); if (k === 'map') return showMap(true); if (k === 'lead') return toggleLead(); if (k === 'music') return music.toggle(); if (k === 'sfx') return toggleSfx();
    if (k === 'flag') { ui.ask = { p: 0, title: t('이만 물러날까요?'), sub: run.star ? t('지금은 보물도 도시락도 다 들고 가요 · 쓰러지면 보물 1/3만 남아요') : '', opts: [['yes', t('물러난다')], ['no', t('더 간다')]], pick: retreat }; mode = 'ask'; tween(300, (p) => { if (ui.ask) ui.ask.p = p; }, E.back); }
  }
  const onUp = (ev) => { press = ''; if (mode === 'lobby') lob?.letGo(ev?.type === 'pointercancel'); };
  function onKey(e) { // 농장 단축키는 막고 Esc(뒤로)·M(음악)만
    if (e.ctrlKey || e.metaKey || e.altKey) return; e.stopPropagation(); if (e.repeat) return; if (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') return music.toggle(); if (guide.busy) { if (e.key === 'Escape') guide.skip(); else if (e.key === 'Enter' || e.key === ' ') guide.next(); return; } if (mode === 'lobby' && e.key === 'Enter') return setOut(); if (e.key !== 'Escape') return; if (mode === 'cover') return hurry();
    if (bt) return bt.skip(); if (mode === 'lobby' && lob.back()) return; if (ui.map === 1) return showMap(false); if (mode === 'ask' && ui.ask?.back) return ui.ask.back(); if (mode === 'ask' && ui.ask?.pick === retreat) return retreat('no'); if (mode === 'ask' && ui.ask?.pick === dare) return dare('no'); if (mode === 'idle' && !ui.map || mode === 'done' || mode === 'lobby') leave();
  }
  return { enter, get open() { return on; } };
}
