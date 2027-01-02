// 🗺️ 원정 전투 무대: 서버가 정한 전투 결과(events)를 캔버스 하나에 재생함 (규칙 없음 · HTML 없음).
// createBattle(canvas, { party, foes, events, win, pets: 동물 시트 표(scene.js PETS), … }) → { play, stop, skip }. 화면은 1280×720 으로 그리고 칸에 맞춰 늘림.
import { t, tr } from './i18n.js';
import { GIFTS, WARM_SAY, warmPct, EXP_LUNCH, EXP_LUNCH_LOW, eatLunch, lunchTurns, TRICKS, kidsIn, blows, ORDER } from './expedition.js';
import { drawGrow, drawGrowOne, growOf } from './legend-glow.js';
import { drawBreath, warmBreath, BREATH_ART, breathPose, breathMouth, BREATH_TAIL } from './frost-breath.js';
import { flap, stageSrc, ROLE_COLOR, W, H, TAU, INK, petH, petCell, clamp, lerp, rnd, E, load, pacer, createKit } from './stage-kit.js';
import { createKeeper, KEEPER_ART, keeperSpot } from './keeper.js';
import { rideArt } from './mount.js';
import { createGuide, GUIDE_ART } from './exp-guide.js';
import { CUTIN, cutinEnd, cutinOut, CUT_ART, MINI, MINI_ART, drawCutin, drawMini, freezeShot, warmCutin, warmMini } from './cutin.js';
import { createBossActs, BOSS_ART } from './boss-acts.js';
import { createBossEnter, offstage } from './boss-enter.js';
import { actGlyph, createCommand } from './command.js';
import { createHaechi, createAir, seasonSky, HAECHI_FOE, HAECHI_ART } from './haechi.js';

export const FOE = { slime: { cw: 210, ch: 200, h: 108 }, bat: { cw: 308, ch: 200, h: 118, fly: 58 }, shroom: { cw: 228, ch: 200, h: 142 }, rockturtle: { cw: 283, ch: 200, h: 128 }, golem: { cw: 451, ch: 400, h: 340 },
  puff: { cw: 207, ch: 200, h: 116 }, icebat: { cw: 308, ch: 200, h: 120, fly: 58 }, snowman: { cw: 210, ch: 200, h: 150, disc: [.52, .28, 1.75] }, frostfox: { cw: 285, ch: 200, h: 134, disc: [.33, .34, 1.7] }, mammoth: { cw: 482, ch: 400, h: 350, disc: [.33, .38, 1.9] }, haechi: HAECHI_FOE }; // disc: 얼굴패에 담을 자리와 배율
const SOFT = { golem: .3, rockturtle: .45, slime: 1.5, shroom: 1.25, puff: 1.35, snowman: .55, mammoth: .3, haechi: .3 };
// 홀렸을 때 붉어지는 볼 자리: 그림 세 칸(서기 · 때리기 · 맞기)마다 [가로, 세로] (칸 크기를 1로) · r: 볼 크기 배율. 보스는 안 홀려서 없음
const BATS = [[[.33, .54], [.565, .54]], [[.315, .57], [.535, .57]], [[.485, .5], [.665, .55]]];
const BLUSH = { slime: { at: [[[.157, .715], [.633, .73]], [[.09, .68], [.62, .69]], [[.143, .65], [.61, .735]]] }, bat: { r: .82, at: BATS }, icebat: { r: .82, at: BATS }, shroom: { r: .68, at: [[[.455, .485], [.665, .49]], [[.49, .505], [.695, .51]], [[.355, .44], [.55, .49]]] }, rockturtle: { r: 1.05, at: [[[.255, .56]], [[.24, .53]], [[.28, .46]]] }, puff: { at: [[[.2, .61], [.665, .61]], [[.13, .775], [.55, .74]], [[.25, .59], [.675, .635]]] }, snowman: { r: .62, at: [[[.36, .455], [.625, .42]], [[.375, .5], [.605, .44]], [[.465, .42], [.675, .43]]] }, frostfox: { r: .85, at: [[[.215, .475], [.45, .49]], [[.235, .56], [.43, .59]], [[.41, .415], [.58, .455]]] } };
// 스테이지마다 다른 빛: 떠다니는 알갱이(위로 오르는 홀씨 / 내리는 눈) · 배경에서 빛나는 자리 · 쓰러질 때 흩어지는 것
export const MOOD = {
  moss: { mote: '#d8ff9a', deep: '#e2a8ff', fall: -1, ko: '#b9ff8a', bits: null, crack: ['#2d2413', '#e9d79a'], title: '#b9e36a', dust: '#cdb88a', fern: '#101d0b', glows: [['#5fffe6', 107, 280, 220], ['#5fffe6', 274, 405, 120], ['#5fffe6', 1167, 290, 220], ['#5fffe6', 1073, 404, 120]] },
  ice: { mote: '#eaf8ff', deep: '#d9c6ff', fall: 1.6, ko: '#cdefff', crack: ['#1d3c50', '#d9f3ff'], bits: ['#ffffff', '#d5f0ff', '#a9dcf7'], title: '#9fdcf7', dust: '#dfeef7', fern: '#0c1a26', glows: [['#7fb4ff', 88, 618, 210], ['#7fb4ff', 1188, 626, 210], ['#ffa64a', 91, 392, 190], ['#ffa64a', 1190, 388, 190]] },
  heart: { mote: '#ffdf9a', deep: '#ffdf9a', fall: -1, ko: '#ffe3a0', bits: null, crack: ['#2a1a10', '#ecc890'], title: '#ffcf7a', dust: '#cbb08a', fern: '#14180c', dark: true, beat: [642, 366, 330], glows: [['#ffb04a', 118, 302, 170], ['#ffb04a', 1166, 308, 170]] }, // beat: 나무 틈의 빛 (두근두근)
}; // 몸이 휘는 정도 (바위는 뻣뻣, 슬라임은 출렁)
// 😏 수호 펫의 도발: 싸우는 내내 딴청(idle)을 부리고, 막아 내면 약을 올림(jeer). 칸 번호는 pet-*.webp 시트. hide: 맞는 동안 숨는 칸 · hit: 맞은 순간의 표정
const MOCK = {
  panda: { idle: [29, 30, 31, 32, 33, 34, 35, 32], ms: 210, jeer: [22, 23], word: '냠냠', snd: 'munch' },
  capybara: { idle: [20, 21, 22, 22, 23, 21], ms: 520, hit: 24, jeer: [22, 21], word: '어~ 시원하다', snd: 'splash' },
  turtle: { idle: [22, 23, 20, 23], ms: 620, hide: 13, jeer: [14, 13], word: '빼꼼', snd: 'giggle' },
  'turtle-byeol': { idle: [10, 10, 10, 10, 10, 15], ms: 380, hide: 11, jeer: [13, 14], word: '어험!', snd: 'giggle' }, // 🎩 두루마리만 들여다봄
  alpaca: { idle: [23, 20], ms: 700, jeer: [21, 22], word: '퉤!', snd: 'spit' },
  bear: { idle: [13, 14, 15, 14], ms: 300, hit: 12, jeer: [16, 17], word: '간질간질~', snd: 'giggle' },
  polarbear: { idle: [33, 34, 35, 34], ms: 190, hit: 24, jeer: [30, 31], word: '긁적긁적', snd: 'giggle' },
  gumiho: { idle: [8, 25, 24, 25, 8, 26, 27, 26], ms: 210, hide: 16, hit: 17, jeer: [12, 30, 13, 30, 12, 31, 14, 15], word: '호호호', snd: 'giggle' },
};
// 서는 자리 (동굴 길에서도 같은 자리에 서 있다가 그대로 싸움이 시작됨)
export const petSpot = (k) => [[500, 372, 244, 116][k], k % 2 ? 606 : 522];
export const foeSpot = (k, n, boss) => [n === 1 ? 960 : (n === 2 ? [830, 1060] : [800, 960, 1130])[k], boss ? 612 : k % 2 ? 522 : 606];

const ORB = '/assets/props/fox-orb.webp';
const CRUMB = { carrot: '#ff9a3c', tomato: '#f0523c', corn: '#ffd84d', strawberry: '#f0445a', pumpkin: '#f09a2e', watermelon: '#f2596a', blueberry: '#5a7be0', grape: '#9a5ad0', pineapple: '#ffd24a' }; // 먹을 때 튀는 부스러기
export function createBattle(canvas, o) {
  const c = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { party, foes, pets, sfx, stage = 'moss', title = '', sub = '', onEnd } = o, events = [...o.events]; let { win, loot = '', wait } = o; // wait: ✋ 지휘하는 싸움이 지금 묻는 것 (o.order 로 답하면 이어지는 사건이 옴)
  const art = {}, sil = new Map(), { glow, leafPath, feather, text, grad, wood, roleIcon, gauge, drawSprite, starPath, coin, faceDisc, flex, medal, food, basket, bell, stone: gem } = createKit(c, calm);
  // 🧺 도시락: 한 바퀴를 돌 때마다 바구니에 둘러앉아 한 입씩 먹고 힘을 냄 (o.food 가 없으면 바구니 없이 떠난 원정)
  const LX = 606, LY = 652, lunch = o.food === undefined ? null : { left: o.food, l: { items: { ...o.lunch?.items }, open: 0 }, id: '', pop: 0, out: false, said: new Set(), fed: new Set(), meals: 0 }; let bites = [];
  async function meal(i) { // events[i] 부터 이번 바퀴에 먹는 펫을 모아 한꺼번에
    const L = lunch, who = []; L.ate = []; const seen = new Set(), was = L.left; for (let j = i; j < events.length; j++) { const e = events[j]; if (!by[e.a]?.isPet || e.food === undefined && e.skip !== 'hungry') continue; if (seen.has(e.a)) break; seen.add(e.a); if (e.food !== undefined) { who.push(by[e.a]); L.ate.push(L.left - e.food); L.left = e.food; } }
    L.fed = new Set(who.map((u) => u.key)); const first = !L.meals++, ids = who.map((u, k) => { if (!L.l.open) L.id = Object.keys(EXP_LUNCH).find((id) => L.l.items[id]) || L.id; eatLunch(L.l, L.ate[k]); return L.id; }); if (skip || !who.length) return;
    L.pop = 1; tween(420, (p) => { L.pop = 1 - p; }); const less = was - L.left; if (less > 0) pops.push({ t: 0, x: LX + 62, y: LY - 40, vx: 14, text: t('식량 -{n}', { n: less }), style: 'bite' }); sleep(first ? 330 : 200).then(() => cue('jeer', 'munch'));
    who.forEach(async (u, k) => { const b = { id: ids[k], u, p: 0, bit: 0 }; await sleep(k * 45); bites.push(b); await tween(first ? 330 : 230, (p) => { b.p = p; }, E.io);
      for (let n = 1; n <= 3; n++) { b.bit = n / 3; const [X, Y] = mouth(u); burst(5, () => ({ kind: 'crumb', x: X + 8, y: Y, vx: rnd(20, 190), vy: rnd(-190, -40), g: 1000, floor: u.y + 6, size: rnd(2, 4), life: rnd(320, 560), color: CRUMB[b.id] || '#ffd98a' })); squash(u, .11); await sleep(first ? 130 : 85); }
      bites = bites.filter((x) => x !== b); if (skip || u.down) return; pop(u, t(first && !k ? '힘이 나요!' : '냠!'), 'bite', first && !k ? -34 : -8); u.flash = .55; u.flashC = '#ffe28a'; ring(u.x, u.y, 84, '#ffd65a', 420, .3, 9); burst(9, () => ({ kind: 'dot', x: atX(u) + rnd(-46, 46), y: u.y - rnd(0, 40), vx: 0, vy: rnd(-230, -110), size: rnd(12, 24), life: rnd(420, 700), color: '#ffd65a' })); });
    await sleep(first ? 900 : o.order ? 130 : 430);
  }
  const mouth = (u) => [atX(u) + u.h * u.k * .2, u.y - u.h * u.k * .5];
  const turnsLeft = () => lunchTurns(lunch.left, units.filter((u) => u.isPet && !u.down).length, o.star || 1, o.ride);
  const cue = (n, ...a) => { if (!skip) sfx?.[n]?.(...a); };
  let raf = 0, last = 0, dead = false, now = 0, speed = o.speed || 1, tempo = 1, shows = 0, skip = false, stopMs = 0, slowMs = 0, ended = false;
  let tweens = [], parts = [], fxs = [], pops = [], ghosts = [];
  const cam = { x: W / 2, y: H / 2, z: 1.03, shake: 0, dim: 0, flash: 0, flashC: '#fff', lines: 0, lx: 0, ly: 0, punch: 0 };
  const hud = { fold: 0, in: 0, iris: 0, title: 0, call: null, cut: null, mini: null, turn: 0, slide: 0, end: 0, press: {}, hover: '' };

  // ── 시간: 모든 움직임은 게임 시계를 따름 (배속·타격 멈춤·건너뛰기가 한곳에서 됨)
  const tween = (ms, fn, ease = E.out) => (skip ? (fn(1), Promise.resolve()) : new Promise((ok) => tweens.push({ t: 0, ms, fn, ease, ok })));
  const sleep = (ms) => tween(ms, () => {}, E.lin);
  const move = (u, to, ms, ease) => { const from = Object.fromEntries(Object.keys(to).map((k) => [k, u[k]])); return tween(ms, (p) => { for (const k in to) u[k] = lerp(from[k], to[k], p); }, ease); };

  // ── 등장인물
  const mood = MOOD[stage] || MOOD.moss, kids = kidsIn(events), born = Object.fromEntries(foes.map((f, k) => [f.key, foeSpot(k, foes.length, f.boss)])); // kids: 눈뭉치가 갈라질 때 나올 작은 눈뭉치 (그때까지는 안 보임)
  const units = [...party.map((p, k) => ({ ...p, isPet: true, face: 1, x: petSpot(k)[0], y: petSpot(k)[1], ...petCell(p.pet, pets[p.pet]), h: petH(p.pet), idle: 8, mock: p.role === 'guard' ? MOCK[p.pet] || MOCK[p.pet.split('-')[0]] : null, out: p.hp <= 0 })),
    ...foes.map((f, k) => { const F = FOE[f.id], n = foes.length; return { ...f, face: 1, x: foeSpot(k, n, f.boss)[0], y: foeSpot(k, n, f.boss)[1], src: `/assets/props/foe-${f.id}.webp`, ...F, h: F.h * (f.elite ? 1.3 : 1) * (f.small || 1), idle: 0 }; }), ...kids.map(kidOf)]
    .map(ready);
  function kidOf(f, k) { const F = FOE[f.id], [x, y] = born[f.from] || [960, 606], d = k % 2 ? 1 : -1; return { ...f, ...F, face: 1, x: x + d * 56, y: y + (d > 0 ? 16 : -6), src: `/assets/props/foe-${f.id}.webp`, h: F.h * (f.small || 1), idle: 0, kid: true, out: true }; }
  function ready(u) { return { fly: u.aloft && u.wing ? u.wing.air : 0, ...u, ox: 0, z: 0, sx: 1, sy: 1, rot: 0, alpha: 1, frame: u.idle, run: 0, flash: 0, flashC: '#ffffff', jit: 0, stiff: 0, down: false, k: u.y < 560 ? .92 : 1, ph: Math.random() * TAU, hpv: u.hp, hpg: u.hp, hud: 0, lift: 0, bend: 0, bv: 0, str: 0, px: 0, pz: 0, soft: SOFT[u.id] || 1, ...(u.out ? { down: true, alpha: 0 } : {}) }; } // out: 앞 방에서 이미 쓰러져 이번엔 안 나옴
  const by = Object.fromEntries(units.map((u) => [u.key, u]));
  let baton = 0; /* 약점을 넘겨받은 표시 */ const heir = () => { // 지금 약점이 보이면, 다음에 움직일 펫 (때리지 않으면 그다음 펫에게 넘어감)
    if (!units.some((u) => u.boss && u.weak > .01)) return ''; if (cmd.on) return wait?.who; const e = events[hud.turn]; if (e && by[e.a]?.isPet && (e.dmg || e.miss)) return e.a; return events.slice(hud.turn + 1).find((q) => by[q.a]?.isPet && !q.skip)?.a ?? wait?.who; };
  let aimed = null; const cmd = createCommand({ c, kit: { text, grad, wood, glow, leafPath, roleIcon }, party, by, now: () => now, tween, cue: (...a) => cue(...a), atX: (u) => u.x + u.ox, midY: (u) => midY(u), heir: (u) => (baton > 0 && heir() === u.key ? baton : 0), foeFace: (u, x, y, r) => foeDisc(u, x, y, r), petFace: (u, x, y, r) => faceDisc(art[`/assets/props/pet-${u.pet}-face.webp`], x, y, r) }); // ✋ 지휘
  // 🧑‍🌾 뒤에서 응원하는 농사꾼: 싸움의 흐름을 보고 외침 (큰일이면 바로, 아니면 뜸을 두고)
  const [kx, ky] = keeperSpot(party.length), keep = createKeeper(c, { text }, art, { x: kx + (o.ride ? 18 : 0), y: ky, now: () => now }), any = (xs) => xs[Math.floor(Math.random() * xs.length)];
  keep.ride = o.ride || ''; keep.onRear = () => cue('dip', 'neigh');
  const chief = o.tips ? createGuide({ c, kit: { text, wood }, art, tween, sfx, now: () => now, calm }) : null; // 👴 첫 싸움에서만: 차례와 식량을 짚어 줌
  function tip() { if (!chief || hud.in < 1 || ended) return; if (hud.turn < 4) chief.hint('덩굴에 걸린 얼굴 순서대로 움직인다네', [52, 112, 1], 700); else if (hud.turn < 9) chief.hint('바구니의 식량을 먹으며 힘을 내는구먼', [LX, LY - 46], 700); }
  function root(e, a, x) {
    if (skip || dead || e.ko && x === lord?.u) return; const name = tr(a.isPet ? a.name : x.name), calm1 = keep.quiet(900);
    if (e.charm) return void (calm1 && keep.joy(t(any(['저것 봐, 홀렸어!', '자기들끼리 싸운다!']))));
    if (e.ko) return a.isPet ? keep.joy(t(any(['해치웠다!', '좋았어!', '최고야!']))) : keep.gasp(t('안 돼!'), 1300); if (!a.isPet && !e.miss && e.dmg > x.max * .2 && calm1) return keep.gasp(t(any(['앗, 조심해!', '아프겠다…'])));
    if (a.isPet && e.crit && calm1) return keep.cheer(t('바로 그거야!')); if (e.heal && calm1) return keep.cheer(t('고마워, {name}!', { name })); if (!a.isPet && e.miss && calm1) return keep.cheer(t('잘 피했어!'));
    if (a.isPet && keep.quiet(2400)) keep.cheer(Math.random() < .5 ? t('{name}, 힘내!', { name }) : t(any(['할 수 있어!', '조금만 더!', '잘한다!'])));
  }
  const midY = (u) => u.y - u.z - (u.fly || 0) - u.h * u.k * .48, atX = (u) => u.x + u.ox;

  const cellAt = (u, f = u.wing && !u.down && !u.ice && (u.run || u.frame === u.idle && u.fly > 4) ? flap(now, u.ph, u.run ? 75 : 105) : u.run ? 4 + (Math.floor(now / 75) % 4) : u.sly && !u.ice && u.frame === u.idle ? u.mock.idle[Math.floor(now / u.mock.ms + u.ph) % u.mock.idle.length] : u.frame) => (u.isPet ? [(f % 4) * u.cw, Math.floor(f / 4) * u.ch] : [f * u.cw, (u.row || 0) * u.ch]);
  function silhouette(u, sx, sy, color) { // 한 색으로 칠한 그림자 (번쩍임·잔상)
    const key = `${u.src}|${sx}|${sy}|${color}`;
    if (!sil.has(key)) {
      const k = document.createElement('canvas'); k.width = u.cw; k.height = u.ch; const g = k.getContext('2d');
      g.drawImage(art[u.src], sx, sy, u.cw, u.ch, 0, 0, u.cw, u.ch); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, u.cw, u.ch); sil.set(key, k);
    }
    return sil.get(key);
  }

  // ── 알갱이·효과
  const part = (p) => { if (!skip) parts.push({ t: 0, life: 600, vx: 0, vy: 0, g: 0, drag: 0, size: 8, rot: rnd(0, TAU), vr: 0, color: '#fff', kind: 'dot', ...p }); };
  const burst = (n, f) => { for (let i = 0; i < n; i++) part(f(i / n)); };
  const fx = (ms, draw, layer = 'over') => { if (!skip) fxs.push({ t: 0, ms, draw, layer }); };
  const shake = (v) => { if (!skip) cam.shake = Math.max(cam.shake, calm ? v * .2 : v); };
  const flash = (v, col = '#fff') => { if (!skip && !calm) { cam.flash = v; cam.flashC = col; } };
  const hitstop = (ms) => { if (!skip) stopMs = Math.max(stopMs, ms); };
  const pop = (u, text, style = 'hit', dy = 0) => { if (!skip) pops.push({ t: 0, x: atX(u) + rnd(-10, 10), y: Math.max(130, u.y - u.z - (u.fly || 0) - u.h * u.k * (u === guest ? .62 : .8) + dy), vx: rnd(-30, 30), text: String(text), style }); };
  const dust = (x, y, n = 8, w = 1) => burst(n, () => ({ kind: 'dust', x: x + rnd(-20, 20) * w, y: y + rnd(-4, 4), vx: rnd(-130, 130) * w, vy: rnd(-60, -5), drag: 3, size: rnd(14, 30), life: rnd(400, 750), color: mood.dust }));
  const rocks = (x, y, n = 8, v = 1) => burst(n, () => ({ kind: 'rock', x: x + rnd(-20, 20), y, vx: rnd(-260, 260) * v, vy: rnd(-520, -180) * v, g: 1300, floor: y + rnd(0, 14), size: rnd(5, 13), vr: rnd(-9, 9), life: rnd(600, 950), color: ['#8b8874', '#6f6d5c', '#a7a48c'][Math.floor(rnd(0, 3))] }));
  const sparks = (x, y, n, color, v = 1) => burst(n, () => { const a = rnd(0, TAU), s = rnd(160, 620) * v; return { kind: 'line', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 4, size: rnd(3, 6), life: rnd(220, 420), color }; });
  const leaves = (x, y, n, w = 50) => burst(n, () => ({ kind: 'leaf', x: x + rnd(-w, w), y: y + rnd(-20, 20), vx: rnd(-40, 40), vy: rnd(-170, -70), sway: rnd(20, 60), size: rnd(8, 15), vr: rnd(-4, 4), life: rnd(800, 1300), color: ['#8fe06a', '#c9f59a', '#5fbf58'][Math.floor(rnd(0, 3))] }));
  const ghost = (u, color, life = 260) => { if (!skip) { const [sx, sy] = cellAt(u); ghosts.push({ t: 0, life, color, sx, sy, u: { ...u } }); } };

  function ring(x, y, r, color, ms = 420, flat = .32, lw = 14, layer = 'under') {
    fx(ms, (p) => { const q = E.out(p); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - p; c.strokeStyle = color; c.lineWidth = lw * (1 - p) + 1; c.beginPath(); c.ellipse(x, y, r * q, r * q * flat, 0, 0, TAU); c.stroke(); }, layer);
  }
  function impact(x, y, size, color) { // 삐죽한 별 모양 타격
    const n = 11, rs = Array.from({ length: n * 2 }, (_, i) => (i % 2 ? rnd(.28, .42) : rnd(.7, 1.1))), a0 = rnd(0, TAU);
    fx(230, (p) => {
      const s = size * (.55 + .6 * E.out(p)); c.globalAlpha = 1 - p ** 3;
      for (const [k, col] of [[1, color], [.66, '#fff']]) { c.fillStyle = col; c.beginPath(); rs.forEach((r, i) => { const a = a0 + (i / rs.length) * TAU, d = r * s * k * (1 - p * .35); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }); c.fill(); }
    });
    fx(260, (p) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) * .8; const s = size * 3.4; c.drawImage(glow(color), x - s / 2, y - s / 2, s, s); });
  }
  function slash(x, y, r, ang, color, ms = 260, wide = .42, flip = 1) { // 초승달 칼자국 (flip -1: 위에서 왼쪽 아래로 내려침)
    fx(ms, (p) => {
      const a1 = ang - 1.5 + 3 * E.out(clamp(p * 1.7, 0, 1)), a0 = ang - 1.5 + 3 * E.in(clamp(p * 1.25 - .2, 0, 1)); if (a1 - a0 < .02) return;
      c.translate(x, y); c.scale(1, flip); c.globalCompositeOperation = 'lighter';
      for (const [w, col, al] of [[wide, color, .75], [wide * .5, '#fff', 1]]) {
        c.globalAlpha = al * (1 - p ** 4); c.fillStyle = col; c.beginPath();
        for (let i = 0; i <= 20; i++) { const a = lerp(a0, a1, i / 20); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * .8); }
        for (let i = 20; i >= 0; i--) { const q = i / 20, a = lerp(a0, a1, q), d = r * (1 - w * Math.sin(q * Math.PI)); c.lineTo(Math.cos(a) * d, Math.sin(a) * d * .8); }
        c.fill();
      }
    });
  }
  function claws(x, y, s, dir, color) { // 세 줄 할퀴기
    fx(300, (p) => {
      c.translate(x, y); c.rotate(dir * .75); c.globalCompositeOperation = 'lighter'; const q = E.out(clamp(p * 2.4, 0, 1)), out = clamp(p * 1.6 - .6, 0, 1);
      for (let i = -1; i <= 1; i++) for (const [w, col] of [[11, color], [5, '#fff']]) {
        c.globalAlpha = 1 - out; c.fillStyle = col; const y0 = -s + 2 * s * out * .5, y1 = -s + 2 * s * q; c.beginPath(); c.moveTo(i * s * .42 - 6, y0); c.quadraticCurveTo(i * s * .42 + w, (y0 + y1) / 2, i * s * .42 - 6, y1); c.quadraticCurveTo(i * s * .42 - w, (y0 + y1) / 2, i * s * .42 - 6, y0); c.fill();
      }
    });
  }
  const snow = (x, y, n, v = 1) => burst(n, () => { const a = rnd(0, TAU), s = rnd(60, 280) * v; return { kind: 'dust', x: x + rnd(-14, 14), y: y + rnd(-10, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .6 - 50, drag: 3, size: rnd(8, 22), life: rnd(400, 900), color: MOOD.ice.bits[Math.floor(rnd(0, 3))] }; }); // 눈가루
  const litter = (x, y, n, w) => (mood.bits ? snow(x, y, n) : leaves(x, y, n, w)); // 쓰러지거나 나타날 때 흩어지는 것
  function gale(ms) { // 화면을 가로지르는 눈보라 줄기
    const S = Array.from({ length: 26 }, () => ({ y: rnd(150, 640), at: rnd(0, .62), len: rnd(180, 460), w: rnd(3, 11), amp: rnd(6, 26), ph: rnd(0, TAU) }));
    fx(ms, (p) => { c.lineCap = 'round'; const g = c.createLinearGradient(0, 0, 940, 0); g.addColorStop(0, 'rgba(226,246,255,.34)'); g.addColorStop(1, 'rgba(226,246,255,0)'); c.globalAlpha = Math.sin(p * Math.PI); c.fillStyle = g; c.fillRect(-60, -60, 1000, 840); for (const s of S) { const q = (p - s.at) / .38; if (q <= 0 || q >= 1) continue; const x = lerp(900, -s.len, q); c.globalAlpha = .75 * Math.sin(q * Math.PI); c.strokeStyle = '#f2fbff'; c.lineWidth = s.w; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(x + s.len * i / 8, s.y + (1 - q) * -30 + Math.sin(i / 2.4 + s.ph + p * 9) * s.amp); c.stroke(); } }, 'over');
  }
  const spores = (x, y, n, v = 1) => burst(n, () => { const a = rnd(0, TAU), s = rnd(60, 260) * v; return { kind: 'dust', x: x + rnd(-14, 14), y: y + rnd(-8, 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .6 - 40, drag: 3.2, size: rnd(12, 28), life: rnd(450, 900), color: ['#ffd9a0', '#ffb98a', '#fff0cf'][Math.floor(rnd(0, 3))] }; }); // 버섯 홀씨
  function crack(x, y, r) { // 바닥 금
    const arms = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + rnd(-.25, .25); let d = 0; const pts = [[0, 0]]; for (let k = 0; k < 4; k++) { d += (r / 4) * rnd(.7, 1.3); pts.push([Math.cos(a + rnd(-.3, .3)) * d, Math.sin(a + rnd(-.3, .3)) * d * .32]); } return pts; });
    fx(1300, (p) => { c.translate(x, y); c.globalAlpha = 1 - p ** 3; c.lineJoin = 'round'; const q = E.out(clamp(p * 6, 0, 1)); for (const [w, col, dy] of [[7, mood.crack[0], 0], [2, mood.crack[1], -2]]) { c.strokeStyle = col; c.lineWidth = w * (1 - p * .5); for (const a of arms) { c.beginPath(); a.forEach(([ax, ay]) => c.lineTo(ax * q, ay * q + dy)); c.stroke(); } } }, 'under');
  }
  function circle(x, y, r, color, ms) { // 바닥에 도는 잎 고리
    fx(ms, (p) => {
      const q = E.back(clamp(p * 4, 0, 1)), al = Math.min(1, (1 - p) * 4); c.translate(x, y); c.scale(q, q * .34); c.rotate(now / 700); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * .9; c.strokeStyle = color;
      c.lineWidth = 6; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r * .72, 0, TAU); c.stroke();
      c.fillStyle = color; for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); c.translate(r * .86, 0); c.rotate(.9); leafPath(c, r * .2); c.fill(); c.restore(); }
    }, 'under');
  }
  function orb(from, to, color, ms, arc) { // 휘어 날아가는 빛 (꼬리 남김)
    const [x0, y0] = from, [x1, y1] = to, mx = (x0 + x1) / 2 + rnd(-30, 30), my = Math.min(y0, y1) - arc;
    return tween(ms, (p) => { const x = (1 - p) ** 2 * x0 + 2 * (1 - p) * p * mx + p * p * x1, y = (1 - p) ** 2 * y0 + 2 * (1 - p) * p * my + p * p * y1; part({ x, y, size: 34, life: 260, color }); part({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), vy: 40, size: 12, life: 420, color }); }, E.io);
  }
  function shieldFx(u, st) { // 빛 방패: st.on 이 0→1 로 들어서고, 맞으면 st.hit 이 1 에서 스러짐
    fxs.push({ t: 0, ms: 4000, layer: 'over', done: () => st.off, draw: () => {
      const s = 82 * u.k * (1.5 - .5 * st.on) * (1 + st.hit * .16), x = atX(u) + 104 * u.k, y = midY(u) + 4; c.translate(x, y); c.scale(.62, 1); c.globalAlpha = st.on;
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = st.on * (.4 + st.hit * .2); c.drawImage(glow('#5fb4ff'), -s * 2, -s * 2, s * 4, s * 4); c.restore();
      const body = (k) => { c.beginPath(); c.moveTo(0, -s * k); c.quadraticCurveTo(s * .5 * k, -s * .86 * k, s * .84 * k, -s * .72 * k); c.quadraticCurveTo(s * .9 * k, s * .42 * k, 0, s * 1.08 * k); c.quadraticCurveTo(-s * .9 * k, s * .42 * k, -s * .84 * k, -s * .72 * k); c.quadraticCurveTo(-s * .5 * k, -s * .86 * k, 0, -s * k); };
      const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, 'rgba(215,243,255,.85)'); g.addColorStop(.5, 'rgba(96,176,245,.5)'); g.addColorStop(1, 'rgba(50,110,205,.72)');
      body(1); c.fillStyle = g; c.fill(); c.lineWidth = 9; c.strokeStyle = '#1f4a86'; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#e6f8ff'; c.stroke(); body(.8); c.lineWidth = 2.5; c.globalAlpha *= .8; c.stroke();
      c.save(); c.translate(0, s * .28); c.rotate(-Math.PI / 2); c.fillStyle = '#f3fcff'; leafPath(c, s * .42); c.fill(); c.restore();
      if (st.hit > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = st.hit * .22; body(1); c.fillStyle = '#d8f2ff'; c.fill(); }
    } });
  }

  // ── 맞는 순간
  function setHp(u, v) { u.hp = clamp(v, 0, u.max); u.hpv = u.hp; u.hud = 1; }
  function anger(u, ms = 1000) { // 핏대: 머리 옆에 불끈
    if (u.down || u.alpha < .5) return; u.jit = Math.max(u.jit, u.boss ? 5 : 8); u.flash = .5; u.flashC = '#ff4a2e'; burst(u.boss ? 10 : 5, () => ({ kind: 'dust', x: atX(u) + rnd(-20, 20), y: midY(u) - u.h * u.k * .45, vx: rnd(-80, 80), vy: rnd(-150, -60), drag: 2, size: rnd(9, 17), life: rnd(400, 800), color: '#fff3ea' }));
    fx(ms, (p) => { const q = E.back(clamp(p * 6, 0, 1)) * (1 + Math.sin(now / 60) * .09), r = (u.boss ? 34 : 21) * q; c.globalAlpha = Math.min(1, (1 - p) * 4); c.translate(atX(u) - u.h * u.k * .3, u.y - u.z - (u.fly || 0) - u.h * u.k * .92); c.rotate(.2); c.lineCap = 'round'; for (const [w, col] of [[.62, INK], [.32, '#ff4a2e']]) { c.strokeStyle = col; c.lineWidth = r * w; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); c.beginPath(); c.moveTo(r * .3, r); c.quadraticCurveTo(r * .34, r * .34, r, r * .3); c.stroke(); c.restore(); } } });
  }
  async function jeer(u, a) { // 막아 낸(피한) 뒤 약 올리기: 때린 적이 돌아가는 동안 뒤에서
    const M = u.mock, id = (u.jeer = (u.jeer || 0) + 1), on = () => !skip && !dead && !u.down && !u.ice && u.jeer === id; if (!M || skip) return; if (M.hit && !u.boss) { u.frame = M.hit; await sleep(230); if (!on()) return; }
    pop(u, t(M.word), 'mock', u.pet === 'gumiho' ? -176 : -124); /* 구미호는 '꼬리 방패' 글자 위로 */ cue('jeer', M.snd); if (M.snd === 'spit') spit(u, a); else sleep(240).then(() => { if (!skip) anger(a); });
    if (M.snd === 'splash') burst(16, () => ({ kind: 'goo', x: atX(u) + rnd(-50, 50), y: u.y - 14, vx: rnd(-150, 150), vy: rnd(-330, -120), g: 1000, floor: u.y + 6, size: rnd(4, 8), life: rnd(400, 700), color: '#a9dcf2', edge: '#4d93b8' }));
    for (let i = 0; i < 8 && on(); i++) { u.frame = M.jeer[i % M.jeer.length]; if (i % 2 === 0) { u.sx = 1.07; u.sy = .93; move(u, { sx: 1, sy: 1 }, 130, E.back); } await sleep(135); } if (on()) u.frame = u.idle;
  }
  async function spit(u, a) { const x0 = atX(u) + 58 * u.k, y0 = u.y - u.h * u.k * .66; await tween(330, (p) => { const x = lerp(x0, atX(a) - 10, p), y = lerp(y0, midY(a) - 14, p) - Math.sin(p * Math.PI) * 70; part({ kind: 'goo', x, y, size: 9, life: 130, color: '#dff4fb', edge: '#6fa9c2' }); }, E.lin); if (skip || a.down) return; cue('puff'); burst(12, () => ({ kind: 'goo', x: atX(a), y: midY(a) - 14, vx: rnd(-190, 190), vy: rnd(-230, 40), g: 900, size: rnd(3, 7), life: rnd(300, 600), color: '#dff4fb', edge: '#6fa9c2' })); a.sx = 1.12; a.sy = .9; move(a, { sx: 1, sy: 1 }, 260, E.back); anger(a); }
  // 광역 도발: 수호 펫이 나서서 딴청 → 붉은 파동이 바닥을 쓸고 지나가며, 닿은 적부터 눈이 뒤집혀 끌려옴
  function wave(x, y) { // 바닥을 쓰는 파동 + 입에서 퍼지는 소리 결
    fx(900, (p) => { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const q = clamp(p * 1.3 - i * .1, 0, 1); if (!q || q >= 1) continue; const r = 1000 * q; c.globalAlpha = (1 - q) * (i ? .55 : 1); c.strokeStyle = i % 2 ? '#ffb45c' : '#ff4a2e'; c.lineWidth = (i ? 9 : 26) * (1 - q * .5); c.beginPath(); c.ellipse(x, y, r, r * .3, 0, 0, TAU); c.stroke(); } const q = clamp(p * 1.3, 0, 1); c.globalAlpha = (1 - q) * .3; c.fillStyle = '#ff3a1e'; c.beginPath(); c.ellipse(x, y, 1000 * q, 300 * q, 0, 0, TAU); c.fill(); }, 'under');
    fx(720, (p) => { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.strokeStyle = '#ffd9a0'; for (let i = 0; i < 5; i++) { const q = clamp(p * 1.6 - i * .14, 0, 1); if (!q || q >= 1) continue; c.globalAlpha = 1 - q; c.lineWidth = 8 * (1 - q) + 2; c.beginPath(); c.arc(x + 24, y - 72, 40 + 330 * q, -.5, .42); c.stroke(); } });
  }
  function drag(m, g) { // 적 → 수호 펫으로 흘러가는 붉은 화살 결
    fx(1150, (p) => { const x0 = atX(m) - 34, y0 = midY(m), x1 = atX(g) + 46, y1 = midY(g), mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 76, al = Math.min(1, p * 6, (1 - p) * 4), at = (q) => [(1 - q) ** 2 * x0 + 2 * q * (1 - q) * mx + q * q * x1, (1 - q) ** 2 * y0 + 2 * q * (1 - q) * my + q * q * y1]; c.lineCap = c.lineJoin = 'round'; c.globalAlpha = al * .4; c.strokeStyle = '#ff4a2e'; c.lineWidth = 5; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
      for (let i = 0; i < 6; i++) { const q = (i / 6 + now / 700) % 1, [x, y] = at(q), [a, b] = at(Math.min(1, q + .02)); c.save(); c.globalAlpha = al * Math.sin(q * Math.PI); c.translate(x, y); c.rotate(Math.atan2(b - y, a - x)); for (const [w, col] of [[11, INK], [6, '#ff7a4a']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-8, -10); c.lineTo(5, 0); c.lineTo(-8, 10); c.stroke(); } c.restore(); } });
  }
  function furyFace(x, y, r) { // 도발에 걸린 표식: 이를 가는 붉은 얼굴
    c.save(); c.translate(x, y + Math.sin(now / 90) * 1.5); c.fillStyle = INK; c.beginPath(); c.arc(0, 0, r * 1.22, 0, TAU); c.fill(); c.fillStyle = grad(0, r * 2, '#ff8a5a', '#d92a1a'); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.strokeStyle = '#3a0d06'; c.fillStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = r * .2; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * r * .38, -r * .02, r * .2, 0, TAU); c.fill(); c.beginPath(); c.moveTo(d * r * .72, -r * .52); c.lineTo(d * r * .14, -r * .22); c.stroke(); } c.lineWidth = r * .15; c.beginPath(); for (let i = 0; i <= 4; i++) c.lineTo(-r * .44 + i * r * .22, r * (i % 2 ? .42 : .58)); c.stroke(); c.restore();
  }
  const lured = (u) => u.fury && !u.down && hud.end === 0 && (u.fury > now || (hud.in > 0 && by[events.slice(hud.turn).find((e) => e.a === u.key)?.t ?? (u.boss ? wait?.next?.t : undefined)]?.sly)); // 걸린 적: 방금 파동을 맞았거나 다음에 수호 펫을 때릴 적
  async function provoke() {
    const gs = units.filter((u) => u.mock && !u.out && !u.down), mad = units.filter((u) => !u.isPet && !u.kid); if (!gs.length || skip) return; const g = gs[0]; focus(g.x + 110, g.y - 70, 1.22, 280);
    await Promise.all(gs.map(async (u, k) => { await sleep(k * 140); await hopTo(u, { ox: 64 }, 260, 46); dust(atX(u), u.y, 5); u.sly = true; squash(u, .2); pop(u, t(u.mock.word), 'mock', -14); })); cue('taunt'); await sleep(400);
    unfocus(240); move(cam, { dim: .38 }, 200); call(t('광역 도발!'), '#ff8a5a'); cue('rage'); for (const u of gs) { squash(u, .26); wave(atX(u), u.y); } shake(9);
    await Promise.all(mad.map(async (m) => { const to = gs.reduce((a, b) => (Math.abs(b.y - m.y) < Math.abs(a.y - m.y) ? b : a)); await sleep(140 + (m.x - g.x) * .55); m.fury = now + 1500; anger(m, 1100); drag(m, to); ring(atX(m), m.y, m.boss ? 260 : 120, '#ff5a3a', 420); if (!m.boss) await hopTo(m, { ox: 0 }, 190, 30); await move(m, { ox: m.boss ? -14 : -34, rot: m.boss ? -.03 : -.12 }, 200); for (let i = 0; i < 3; i++) { dust(atX(m), m.y, 3); shake(m.boss ? 9 : 4); await move(m, { sx: 1.08, sy: .92 }, 60); await move(m, { sx: 1, sy: 1 }, 80); } }));
    await sleep(160); move(cam, { dim: 0 }, 240); mad.forEach((m) => move(m, { ox: 0, rot: 0 }, 260, E.io)); await Promise.all(gs.map((u) => move(u, { ox: 0 }, 240, E.io)));
  }
  async function guardUp(u) { if (skip) return null; const st = { on: 0, hit: 0, off: false }; shieldFx(u, st); u.frame = u.mock?.hide ?? u.idle; dust(atX(u), u.y, 4); move(u, { ox: u.ox + 26, sx: 1.08, sy: .94 }, 160, E.back); await tween(170, (p) => { st.on = p; }, E.out); return st; }
  function guardDown(u, st) { if (!st || st.gone) return; st.gone = true; tween(220, (p) => { st.on = 1 - p; }).then(() => { st.off = true; }); move(u, { ox: 0, sx: 1, sy: 1 }, 260, E.io); }
  function strike(a, x, e, { color = '#ffd27a', heavy = false, st = null, smash = false, lift = null, dir = a.isPet ? 1 : -1 } = {}) { // smash: 위에서 내려찍혀 납작해졌다 튀어 오름 · lift [높이, ms]: 밑에서 쳐올려져 붕 떴다 떨어짐 · dir: 밀리는 쪽
    const X = atX(x), Y = midY(x), big = heavy || e.crit || e.ko;
    a.bv += dir * 620 * a.soft; if (!skip && !calm) { cam.punch = st ? .035 : e.crit || e.ko ? .11 : big ? .075 : .04; if (e.crit || e.ko) slowMs = e.ko ? 260 : 170; }
    setHp(x, x.hp - e.dmg); cue(st ? 'clang' : smash ? 'thud' : e.crit ? 'crit' : x.id === 'shroom' ? 'puff' : big ? 'smack' : 'hit'); if (e.ko && x !== lord?.u) cue('ko', x.boss); if (e.veil) lord?.veiled();
    if (st) { // 방패로 받아 냄
      st.hit = 1; tween(420, (p) => { st.hit = 1 - p; }); const sx = X + 124 * x.k; impact(sx, Y, 62, '#8fd0ff'); sparks(sx, Y, 16, '#cdeeff'); fx(420, (p) => { c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#a9deff'; for (const d of [0, .22]) { const q = clamp(p - d, 0, 1); c.globalAlpha = (1 - p) * .9; c.lineWidth = 7 * (1 - p); c.beginPath(); c.ellipse(sx, Y, 34 + 110 * q, 56 + 150 * q, 0, -1.25, 1.25); c.stroke(); } });
      if (!e.save) pop(x, t('막음!'), 'guard', -58); /* 구미호가 대신 막으면 '꼬리 방패' 가 뜸 */ dust(X - 20, x.y, 8); move(x, { ox: x.ox - 44 }, 200, E.out); hitstop(heavy ? 110 : 80); shake(heavy ? 15 : 9);
    } else {
      const hy = smash ? Y - x.h * x.k * .3 : Y; impact(X + (smash ? 14 : 0), hy, smash ? 66 : big ? 96 : 62, color); sparks(X, hy, big ? 22 : 11, color, big ? 1.2 : .9);
      x.flash = smash ? .55 : 1; x.flashC = '#ffffff'; if (x === lord?.u) lord.hurt(big); else if (!x.isPet) x.frame = 2; else if (x.wing && !e.ko) x.frame = x.wing.hurt; x.jit = big ? 12 : 6;
      x.bv += dir * (big ? 1150 : 760) * x.soft; if (big && !smash && !x.boss && !e.ko) { const [hi, ms] = lift || [40, 280]; tween(ms, (p) => { x.z = Math.sin(p ** (lift ? .62 : 1) * Math.PI) * hi; }, E.lin).then(() => { if (lift && !skip) { squash(x, .3); dust(atX(x), x.y, 7, 1.3); shake(5); } }); } // 세게 맞으면 붕 뜸
      const back = { ox: x.ox + dir * (x.boss ? 12 : lift ? 8 : big ? 62 : 32), rot: dir * (x.boss ? .02 : lift ? .24 : .13) };
      if (x !== lord?.u) move(x, back, 90, E.out).then(() => (x.hp > 0 ? move(x, { ox: 0, rot: 0 }, lift ? lift[1] * .7 : 260, E.io) : null)).then(() => { if (x.hp > 0 && (!x.isPet || x.wing && x.frame === x.wing.hurt)) x.frame = x.idle; });
      if (smash) { x.sx = 1.42; x.sy = .5; sleep(110).then(() => { move(x, { sx: 1, sy: 1 }, 420, E.bounce); if (!e.ko) tween(300, (p) => { x.z = Math.sin(p * Math.PI) * 36; }, E.lin); }); }
      if (x.id === 'shroom' && !e.ko) { x.sx = 1.26; x.sy = .7; move(x, { sx: 1, sy: 1 }, 460, E.bounce); spores(X, Y - x.h * x.k * .28, big ? 22 : 13, big ? 1.4 : 1); } // 말랑한 갓이 눌렸다 튀며 홀씨를 뿜음
      hitstop(e.crit ? 150 : big ? 100 : 55); shake(e.crit ? 18 : big ? 13 : 6); if (e.crit) flash(.55, '#fff3cf');
    }
    if (e.soak) soaked(x, e.soak); if (!e.save && !(e.soak && !e.dmg)) pop(x, e.dmg, e.crit ? 'crit' : x.isPet ? 'hurt' : 'hit');
    [[e.crit && !e.sure && t('급소!'), e.sure && t('약점 적중! ×{n}', { n: ORDER.mark }), e.burst && t('모은 힘!')].filter(Boolean).join(' '), e.chain && t('{n}연타! +{p}%', { n: e.chain + 1, p: Math.round(Math.min(e.chain, ORDER.chain.max) * ORDER.chain.step * 100) })].filter(Boolean).forEach((s, i) => pop(x, s, 'tag', -62 - i * 38));
    if (e.sure) { baton = 0; tween(200, (p) => { x.weak = 1 - p; }); } if (e.burst) { tween(240, (p) => { a.power = 1 - p; }); cue('thud'); crack(X, x.y, x.boss ? 170 : 110); rocks(X, x.y, 12, 1.2); ring(X, x.y, 260, '#ffb14a', 520, .32, 18); if (!skip && !calm) cam.punch = .12; shake(20); }
    if (e.ko) koFx(x);
  }
  function soaked(u, n) { // 🫧 감싼 잎 방울이 대신 받아 냄 (다 쓰면 터짐)
    u.wrap = Math.max(0, (u.wrap || 0) - n); u.wrapRest = Math.min(u.wrapRest || 0, u.wrap); u.wrapHit = 1; tween(380, (p) => { u.wrapHit = 1 - p; }); pop(u, t('감쌌다! -{n}', { n }), 'gift', -96); ring(atX(u), midY(u) + 30, 120, '#a5f2df', 420); leaves(atX(u), midY(u), u.wrap ? 6 : 16, 60); if (!u.wrap) cue('puff');
  }
  function unwrap(u) { if (!(u.wrap > 0)) return; const n = u.wrap; tween(260, (p) => { u.wrapP = 1 - p; }).then(() => { if (u.wrap === n) u.wrap = 0; }); }
  function koFx(u) {
    if (u === lord?.u) { flash(.5, '#fff0f6'); shake(18); ring(atX(u), u.y, 380, '#ffd3e4', 800, .32, 24); return; } // 🌳 쓰러지지 않음 (lord.bow)
    u.down = true; if (u.isPet) rise(u.key); const X = atX(u), Y = midY(u);
    if (u.isPet) { u.frame = 11; if (u.wing) move(u, { fly: 0 }, 300, E.in); move(u, { z: 60, rot: -.5 }, 170, E.out).then(() => move(u, { z: 0, rot: 0, ox: 0 }, 240, E.in)).then(() => { dust(X, u.y, 8); shake(5); }); return; }
    if (u.boss) { flash(.5); shake(26); hitstop(260); ring(X, u.y, 420, '#d9ffb0', 900, .32, 26); crack(X, u.y, 260); for (let i = 0; i < 6; i++) sleep(i * 110).then(() => { rocks(X + rnd(-90, 90), Y + rnd(-60, 80), 8); impact(X + rnd(-100, 100), Y + rnd(-110, 110), 70, '#c6ff9a'); shake(12); }); }
    if (!u.boss) { move(u, { ox: u.ox + 170, rot: 3.6 }, 460, E.out); tween(460, (p) => { u.z = Math.sin(p * Math.PI * .8) * 130; }, E.lin); } // 빙글 돌며 날아감
    tween(u.boss ? 900 : 480, (p) => { u.alpha = 1 - p; u.flash = p < .6 ? 1 - p : 0; u.sy = 1 - p * .35; u.sx = 1 + p * .18; }, E.in);
    burst(u.boss ? 50 : 18, () => ({ x: X + rnd(-u.h * .4, u.h * .4), y: Y + rnd(-u.h * .4, u.h * .4), vx: rnd(-50, 50), vy: rnd(-190, -40), size: rnd(10, 26), life: rnd(600, 1300), color: mood.ko })); litter(X, Y, u.boss ? 24 : 8, 60); u.ice = u.charm = false; u.rime = u.stiff = 0;
  }
  function dodge(a, x, { far = 54, up = 34, hold = 0, say = 0 } = {}) { cue('whoosh'); ghost(x, '#ffffff', 320); pop(x, t('빗나감'), 'miss', -say); move(x, { ox: (a.isPet ? 1 : -1) * far, z: up }, 130, E.out).then(() => (hold ? move(x, { z: 0 }, 120, E.in).then(() => { dust(atX(x), x.y, 4); squash(x, .14); return sleep(hold); }) : null)).then(() => move(x, { ox: 0, z: 0 }, 230, E.io)); }
  // 🎁 고유 재주: 그 펫 머리 위에 재주 이름이 뜨고 받는 쪽에 표시가 남음
  const told = new Set();
  function gift(g) {
    if (skip) return; if (TRICKS[g.id]) return trick(g); const u = by[g.k], x = by[g.t]; if (!u || !x) return; if (!told.has(g.k)) { told.add(g.k); if (!mini(g.id, t(GIFTS[g.id].name))) pop(u, t(GIFTS[g.id].name), 'gift', -72); ring(atX(u), u.y, 90, '#a8f0d0', 420); } // 이름은 한 싸움에 한 번
    if (g.heal) { setHp(x, x.hp + g.heal); pop(x, `+${g.heal}`, 'heal', -20); leaves(atX(x), x.y - 40, 5); }
    if (g.dmg) { setHp(x, x.hp - g.dmg); pop(x, g.dmg, 'hit'); x.flash = .7; x.flashC = '#ffffff'; x.jit = 7; sparks(atX(x), midY(x), 12, '#e0c8ff'); cue('hit'); if (g.ko) { cue('ko', x.boss); koFx(x); } }
    if (g.id === 'capybara') { if (x === u) cue('heal'); burst(6, () => ({ kind: 'dot', x: atX(x) + rnd(-34, 34), y: x.y - rnd(20, 70), vx: rnd(-14, 14), vy: rnd(-90, -40), size: rnd(12, 24), life: rnd(500, 900), color: '#fff3dc' })); } // ♨️ 김
    if (g.id === 'bear') { x.flash = .5; x.flashC = '#ff8a4a'; ring(atX(x), x.y, 130, '#ff8a4a', 420); }
    if (g.id === 'polarbear') { x.ice = true; x.flash = .8; x.flashC = '#9fe4ff'; sparks(atX(x), midY(x), 16, '#bff0ff'); }
    if (g.id === 'dragon') x.boss ? frost(x) : freezeUp(x, t(TRICKS.freeze.name));
    if (g.id === 'alpaca') { x.flash = .5; x.flashC = '#c9f07a'; burst(10, () => ({ kind: 'goo', x: atX(x), y: midY(x), vx: rnd(-160, 160), vy: rnd(-220, -40), g: 900, floor: x.y, size: rnd(4, 9), life: rnd(400, 700), color: '#d9f2a0' })); }
  }
  const freezeUp = (x, name) => { x.ice = true; x.flash = .9; x.flashC = '#9fe4ff'; x.jit = 6; pop(x, name, 'guard', x.role === 'guard' ? -92 : -34); snow(atX(x), midY(x), 12, .7); ring(atX(x), x.y, 100, '#bfeaff', 420); cue('unlock'); };
  const frost = (x) => { x.rime = 1; x.flash = .8; x.flashC = '#9fe4ff'; sleep(260).then(() => { if (x.rime) pop({ ...x, ox: x.ox - 52 }, t('서리가 앉았다!'), 'guard', -64); }); snow(atX(x), midY(x), 14, .8); cue('unlock'); }; // 보스는 안 얼고 서리만 앉음: 다음 한 대에 깨짐
  function shatter(x) { // ❄️ 언 적을 때리면 얼음이 깨지며 더 아픔
    const X = atX(x), Y = midY(x); x.ice = false; x.rime = 0; pop(x, t(TRICKS.crack.name), 'guard', -66); cue('clang'); flash(.22, '#dff4ff'); impact(X, Y, x.boss ? 150 : 104, '#bfe9ff'); sparks(X, Y, 18, '#e8f8ff', 1.1); snow(X, Y, 14, 1.1);
    burst(x.boss ? 26 : 16, () => ({ kind: 'rock', x: X + rnd(-34, 34), y: Y + rnd(-50, 40), vx: rnd(-420, 420), vy: rnd(-620, -160), g: 1400, floor: x.y + rnd(0, 14), size: rnd(6, 15), vr: rnd(-11, 11), life: rnd(600, 950), color: ['#a9e0f8', '#e6f8ff', '#7cc4ec'][Math.floor(rnd(0, 3))] }));
  }
  // 👾 몬스터의 재주
  function trick(g) {
    const u = by[g.k], x = by[g.t], name = t(TRICKS[g.id].name); if (!u || !x) return;
    if (g.id === 'freeze') freezeUp(x, name);
    else if (g.id === 'crack') shatter(x);
    else if (g.id === 'drain') { setHp(x, x.hp + g.heal); pop(u, `+${g.heal}`, 'heal', -20); pop(u, name, 'mock', -56); }
    else if (g.id === 'sneeze') { pop(x, name, 'mock', x.role === 'guard' ? -92 : -34); spores(atX(x) + 24, x.y - x.h * x.k * .6, 9, .7); squash(x, .22); }
    else if (g.id === 'soft') { pop(x, name, 'mock', -40); squash(x, .3); }
    else if (g.id === 'bud') lord?.bud(g);
    else if (g.id === 'split') sleep(260).then(() => split(u, g.kids));
  }
  async function split(u, list) { // 쓰러진 눈뭉치에서 작은 눈뭉치 둘이 데굴데굴
    if (skip || dead) return; pop({ ...u, ox: 0, z: 0 }, t(TRICKS.split.name), 'mock', -64); snow(u.x, u.y - 50, 20); cue('boing');
    await Promise.all(list.map(async (q, i) => { const k = by[q.key], x0 = u.x - k.x; Object.assign(k, { out: false, down: false, alpha: 1, ox: x0, frame: 1 }); const d = i ? 1 : -1; tween(420, (p) => { k.rot = d * TAU * p; }).then(() => { k.rot = 0; }); await hopTo(k, { ox: 0 }, 420, 90); k.frame = k.idle; dust(k.x, k.y, 3); squash(k, .26); }));
  }
  async function shield(u, to) { // 눈사람 병정(적)·구미호(우리)가 친구 앞으로 뛰어나와 대신 맞음 (자리째 옮겼다가 돌아감)
    const o0 = [u.x, u.y], d = u.isPet ? 1 : -1; if (skip) return () => {}; const go = async (nx, ny, ms, z) => { u.ox += u.x - nx; u.x = nx; await hopTo(u, { ox: 0, y: ny }, ms, z); };
    cue('whoosh', 1.2); u.frame = u.isPet ? 5 : 1; await go(to.x + d * 86, to.y + 5, 210, 54); if (u.isPet) u.frame = u.idle; else pop(u, t(TRICKS.cover.name), 'guard', -20); squash(u, .2); dust(u.x + d * 30, u.y, 5); return async () => { if (u.down) return; u.frame = u.idle; await go(o0[0], o0[1], 260, 40); };
  }
  function tails(u, to, e) { // 눈보라 속에서 구미호의 꼬리 부채가 친구를 감쌈
    if (skip) return; for (const g of e.fx) gift(g); u.frame = u.mock.hide; pop(to, t('막음!'), 'guard', -40); cue('clang'); ring(to.x, to.y, 130, '#e9c8ff', 520); burst(12, () => ({ kind: 'dot', x: atX(to) + rnd(-50, 50), y: to.y - rnd(0, 90), vx: 0, vy: rnd(-160, -60), size: rnd(10, 22), life: rnd(420, 760), color: '#f3cfff' })); sleep(900).then(() => { if (!u.down) u.frame = u.idle; });
  }
  async function raise(g) { // 숲의 숨결: 쓰러진 친구가 꽃잎 속에서 일어남
    if (skip) return; await sleep(260); const u = by[g.k], x = by[g.t]; if (g.id === 'bell') await jingle(x); else { if (cutNew('stag')) await cutin('stag', t(GIFTS.stag.name)); else call(t(GIFTS.stag.name), '#c8ffb0'); focus(x.x, x.y - 70, 1.2, 260); circle(u.x, u.y, 92, '#8df07c', 1100); circle(x.x, x.y, 92, '#e6ffb8', 1300); cue('heal'); leaves(x.x, x.y - 20, 18, 60); await sleep(520); }
    x.down = false; x.frame = x.idle; lift(); x.flash = .8; x.flashC = g.id === 'bell' ? '#ecd0ff' : '#dfffb0'; setHp(x, g.heal); pop(x, `+${g.heal}`, 'heal'); ring(x.x, x.y, 170, g.id === 'bell' ? '#d79bff' : '#d4ff9e', 620); await hopTo(x, { ox: 0 }, 300, 60); squash(x); await sleep(260); unfocus();
  }
  async function jingle(x) { // 🔔 깨우는 방울: 쓰러진 친구 위로 내려와 딸랑딸랑 흔들리고, 다 울리면 빛으로 흩어짐
    call(t('깨우는 방울'), '#e6c4ff'); focus(x.x, x.y - 80, 1.24, 260); circle(x.x, x.y, 92, '#d79bff', 1300); const X = x.x, Y = x.y - 150;
    fx(1080, (p) => { const q = E.back(clamp(p * 6, 0, 1)), a = clamp((1 - p) * 8, 0, 1), z = 150 * q; c.globalAlpha = a; c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(glow('#d79bff'), X - z, Y - z, z * 2, z * 2); c.restore(); bell(X, Y - (1 - q) * 60, 44 * q + (p > .88 ? (p - .88) * 160 : 0), Math.sin(p * 34) * .5 * clamp((p - .12) * 6, 0, 1)); });
    await sleep(240); for (let i = 0; i < 2 && !skip; i++) { cue('bell'); ring(X, Y + 10, 150, '#e6c4ff', 520); await sleep(330); } sparks(X, Y, 16, '#f0d6ff', .7); await sleep(120);
  }
  async function lose(u, why) {
    if (why === 'hungry') { if (!lunch.out) { lunch.out = true; call(t('도시락이 다 떨어졌어요'), '#ffb07a'); cue('boing'); await sleep(620); } const first = !lunch.said.has(u.key); lunch.said.add(u.key); pop(u, t(first ? '배고파요…' : '꼬르륵'), 'mock'); squash(u); return sleep(first ? 420 : 170); }
    return lost(u, why);
  }
  async function lost(u, why) { // 차례를 놓침: 꽁꽁 얼었거나 깜짝 놀람
    if (why === 'charm') { pop(u, t('헤롱헤롱~'), 'mock'); hearts(u, 6); await tween(760, (p) => { u.rot = Math.sin(p * TAU * 2) * .12; }, E.lin); u.rot = 0; u.charm = false; return sleep(120); } // 혼자 남아 홀린 채 멍하니
    if (why === 'scare') return thawFear(u);
    u.flash = .9; u.flashC = '#9fe4ff'; pop(u, t(u.ice ? '꽁꽁!' : '얼얼…'), 'guard'); sparks(atX(u), midY(u), 14, '#bff0ff', .6);
    for (let i = 0; i < 4; i++) { u.jit = u.boss ? 4 : 7; await sleep(90); } if (u.ice) { u.ice = false; snow(atX(u), midY(u), 14, .8); } await sleep(160);
  }
  function heart(x, y, r, col, rot = 0) { c.save(); c.translate(x, y); c.rotate(rot); c.scale(r / 10, r / 10); c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-15, -2, -9, -13, 0, -5); c.bezierCurveTo(9, -13, 15, -2, 0, 9); c.closePath(); c.lineWidth = 4.5; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); c.fillStyle = col; c.fill(); c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.ellipse(-4.2, -4.4, 2.3, 1.6, -.6, 0, TAU); c.fill(); c.restore(); }
  function hearts(u, n) { const X = atX(u), Y = u.y - u.z - (u.fly || 0) - u.h * u.k * .8; for (let i = 0; i < n; i++) { const dx = rnd(-44, 44), up = rnd(50, 110), r = rnd(8, 13), w = rnd(0, TAU); sleep(i * 70).then(() => fx(rnd(700, 1000), (p) => { c.globalAlpha = Math.min(1, (1 - p) * 2.4); heart(X + dx + Math.sin(p * 7 + w) * 9, Y - up * E.out(p), r * Math.min(1, p * 6), i % 2 ? '#ff9ed2' : '#d79bff', Math.sin(p * 6 + w) * .3); })); } }
  // 🙀 레서판다의 두 팔 번쩍: 왁! 소리가 물결로 날아가고, 맞은 적은 하얗게 질려 제 차례가 지날 때까지 굳어 있음 (stiff: 0~1)
  async function boo(u, x) {
    const named = mini('redpanda', t(GIFTS.redpanda.name)); told.add(u.key); focus((atX(u) + atX(x)) / 2 + 60, 470, 1.12, 260); squash(u, .2); await sleep(110); u.frame = 13; await sleep(130); if (skip) return;
    u.frame = 15; if (!named) call(t(GIFTS.redpanda.name), '#ffe27a'); cue('boo'); hopTo(u, { ox: 0 }, 260, 40).then(() => squash(u, .16));
    const X = atX(u) + 40, Y = u.y - u.h * u.k * .62, D = Math.max(120, atX(x) - X - 30), dy = midY(x) - Y;
    fx(900, (p) => { const q = E.back(clamp(p * 6, 0, 1)); c.globalAlpha = clamp((1 - p) * 5, 0, 1); c.translate(atX(u) + 8, u.y - u.z - u.h * u.k * 1.04 - 40); c.rotate(-.1 + Math.sin(now / 38) * .03 * (1 - p)); c.scale(q, q); text(t('왁!'), 0, 0, 62, { fill: grad(0, 62, '#fff7c0', '#ffa21f'), lw: 18 }); }); // 번쩍 든 앞발을 가리지 않게 그 위에
    fx(420, (p) => { c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const q = p * 1.5 - i * .17; if (q <= 0 || q >= 1) continue; const r = 26 + 62 * q; c.globalAlpha = Math.min(1, (1 - q) * 2.6); for (const [w, col] of [[13, INK], [7, '#ffe27a']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(X + D * q - r * .6, Y + dy * q, r, -.62, .62); c.stroke(); } } });
    await sleep(300); if (skip || x.down) return; x.stiff = 1; x.flash = 1; x.flashC = '#ffffff'; x.jit = 12; cue('clang'); shake(6); hopTo(x, { ox: 0 }, 190, x.boss ? 16 : 50).then(() => squash(x, .2)); sleep(190).then(() => pop(x, t('굳었다!'), 'mock', -92)); keep.joy(t('지금이야, 얘들아!'));
    await tween(880, (p) => { u.frame = 20 + Math.min(7, Math.floor(p * 8)); u.ox = 44 * p; }, E.lin); u.frame = 13; await sleep(80); await home(u, u.y, 260, 30); unfocus(); // 두 팔 든 채 뒤뚱뒤뚱 다가갔다가 제자리로
  }
  async function thawFear(u) { // 굳은 적의 차례: 꼼짝도 못 하고 넘어간 뒤 숨을 내쉬며 풀림
    focus(atX(u), midY(u), 1.12, 200); pop(u, t('꼼짝도 못 해!'), 'mock', -92); for (let i = 0; i < 5; i++) { u.jit = u.boss ? 6 : 9; await sleep(110); }
    pop(u, t('휴…'), 'miss', -30); squash(u, .18); tween(320, (p) => { u.stiff = 1 - p; }).then(() => { u.stiff = 0; }); dust(atX(u), u.y, 4); await sleep(240); unfocus(); return sleep(80);
  }
  function fearMark(u) { // 굳은 표시: 머리 위 느낌표 + 양옆으로 튀는 식은땀 (해치는 키가 커서 체력 줄에 가리지 않게 얼굴 옆에)
    const X = atX(u) - (u === guest ? u.h * .52 : 0), Y = u === guest ? u.y - u.h * .8 : Math.max(132, u.y - u.z - (u.fly || 0) - u.h * u.k - (u.boss ? 34 : 58)), z = u.boss ? 1.35 : 1, k = 1 + .08 * Math.sin(now / 95); c.save(); c.globalAlpha = u.stiff; c.save(); c.translate(X, Y); c.rotate(Math.sin(now / 60) * .05); c.scale(k, k); text('!', 0, 0, 58 * z, { fill: '#ffe27a', lw: 15 }); c.restore();
    for (let i = 0; i < 4; i++) { const p = ((now / 780 + i * .27) % 1), d = i % 2 ? 1 : -1, w = u === guest ? 34 : u.h * u.k * .3; sweat(X + d * (w + 26 * p + (i > 1 ? 12 : 0)), Y + 44 * z - 30 * Math.sin(p * Math.PI * .8) + (i > 1 ? 20 : 0), 8.5 * z, d * (.9 - p * .5), u.stiff * Math.min(1, (1 - p) * 3)); } c.restore();
  }
  function sweat(x, y, r, rot, al) { c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(rot); c.beginPath(); c.moveTo(0, -r * 1.5); c.quadraticCurveTo(r * 1.15, -r * .1, r * .8, r * .5); c.arc(0, r * .4, r * .82, .1, Math.PI - .1); c.quadraticCurveTo(-r * 1.15, -r * .1, 0, -r * 1.5); c.closePath(); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#9fdcff'; c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-r * .28, r * .3, r * .22, 0, TAU); c.fill(); c.restore(); }
  function charmMark(u) { // 홀린 표시: 머리 양옆에서 하트가 뿅뿅 튀어나와 둥실 떠오름 (볼은 blush 가 붉힘)
    const X = atX(u), Y = u.y - u.z - (u.fly || 0) - u.h * u.k * .9, w = u.h * u.k * .34; for (let i = 0; i < 5; i++) { const q = now / 1350 + i / 5, n = Math.floor(q), p = q - n, d = (n + i) % 2 ? 1 : -1, j = ((n * 7 + i * 13) % 5) / 4, z = p < .1 ? E.back(p / .1) * 1.25 : 1 + .25 * Math.exp(-(p - .1) * 16); c.save(); c.globalAlpha = Math.min(1, (1 - p) * 3) * (u.blush || 0); heart(X + d * (w * (.3 + .6 * j) + 40 * E.out(p)) + Math.sin(p * 9 + i) * 5, Y - 92 * p - 26 * E.out(Math.min(1, p * 4)), (9 + 5 * j) * z, ['#ff7fbd', '#ff9ed2', '#d79bff'][(n + i) % 3], d * .28 + Math.sin(p * 8) * .14); c.restore(); }
  }
  const cheek = document.createElement('canvas'); cheek.width = cheek.height = 96; { const k = cheek.getContext('2d'), g = k.createRadialGradient(48, 48, 4, 48, 48, 47); g.addColorStop(0, 'rgba(255,72,124,.95)'); g.addColorStop(.5, 'rgba(255,92,142,.72)'); g.addColorStop(1, 'rgba(255,120,164,0)'); k.fillStyle = g; k.fillRect(0, 0, 96, 96); }
  function blush(u, f) { // 홀린 적의 발그레한 볼: 붉은 기 + 빗금 셋 (몸과 같이 움직이게 몸 그림 바로 위에)
    const w = (u.cw / u.ch) * u.h, r = u.h * .1 * (BLUSH[u.id].r || 1) * (1 + .07 * Math.sin(now / 170)); for (const [x, y] of BLUSH[u.id].at[f] || []) { const q = 1 - y; c.save(); c.globalAlpha = u.alpha * u.blush; c.translate((x - .5) * w + u.bend * q * q, -q * u.h); c.scale(1, .68); c.drawImage(cheek, -r * 1.35, -r * 1.35, r * 2.7, r * 2.7); c.lineCap = 'round'; c.lineWidth = Math.max(1.8, r * .15); c.strokeStyle = '#c91f55'; c.beginPath(); for (const d of [-.42, 0, .42]) { c.moveTo((d + .14) * r, -r * .36); c.lineTo((d - .14) * r, r * .36); } c.stroke(); c.restore(); }
  }
  function frostMark(u) { // 서리 앉은 보스: 머리 둘레를 도는 눈 결정
    const X = atX(u) - 6, Y = u.y - u.z - u.h * u.k * .86, R = u.h * u.k * .36; for (let i = 0; i < 5; i++) { const a = now / 900 + i * TAU / 5, d = Math.sin(a); drawGrowOne(c, 'snow-scale', X + Math.cos(a) * R, Y + d * R * .3 + Math.sin(now / 300 + i) * 4, 14 * (1 + d * .28), { rot: now / 1400 + i, al: .7 + .3 * d }); }
  }
  function badge(u, role, say) { // 받은 온기: 역할 문양과 숫자가 머리 위로 떠오름
    const x = atX(u), y = Math.max(150, u.y - u.h * u.k - 34); fx(1500, (p) => { const q = E.back(clamp(p * 5, 0, 1)); c.globalAlpha = clamp((1 - p) * 4, 0, 1); c.translate(x, y - E.out(p) * 26); c.scale(q, q); roleIcon(role, 0, -26, 17); text(say, 0, 14, 27, { fill: ROLE_COLOR[role] }); });
  }
  async function warmUp(u, pals) { // ♨️ 함께 간 친구가 하나씩 폴짝 — 그때마다 온기가 모두에게 퍼짐
    const team = units.filter((p) => p.isPet && !p.out && !p.down); told.add(u.key); u.frame = 20; squash(u); cue('splash'); pop(u, t(GIFTS.capybara.name), 'gift', -72); ring(u.x, u.y, 130, '#ffe9c4', 620); await sleep(420);
    for (const { role, k } of pals) { const q = by[k]; if (skip || !q) return; cue('bless'); badge(q, role, t(WARM_SAY[role], warmPct(role))); for (const p of team) { ring(p.x, p.y, 84, ROLE_COLOR[role], 560); p.flash = .35; p.flashC = ROLE_COLOR[role]; } await hopTo(q, { ox: 0 }, 260, 48); squash(q); await sleep(300); }
    await sleep(260); u.frame = u.idle;
  }
  async function opening() { // 싸움을 열 때의 재주 (응원 노래·두 팔 번쩍)
    for (const g of o.open || []) { if (skip) return; const u = by[g.k], x = by[g.t]; if (!u || !x) continue; if (g.id === 'capybara') { if (g.pals) await warmUp(u, g.pals); continue; } if (g.id === 'redpanda') { await boo(u, x); continue; } cue('boing'); gift(g); if (g.id === 'parrot') for (const p of units) if (p.isPet && !p.out) ring(p.x, p.y, 80, '#ffe08a', 520); await hopTo(u, { ox: 0 }, 260, 46); squash(u); if (x !== u) { x.jit = 9; await hopTo(x, { ox: 0 }, 200, x.boss ? 12 : 40); } await sleep(260); u.frame = u.idle; }
  }
  const land = (a, x, e, opt) => { root(e, a, x); if (e.miss) dodge(a, x, opt?.dodge); else strike(a, x, e, opt); for (const g of e.fx || []) if (!g.dmg && !g.up) sleep(g.id === 'capybara' ? 640 : 150).then(() => gift(g)); if (!a.isPet && x.sly && !e.ko && !skip) { x.teased = true; sleep(e.miss ? 380 : 210).then(() => { guardDown(x, opt?.st?.real || null); jeer(x, a); }); } }; // 카피바라의 온기는 때린 숫자가 지나간 뒤에
  const focus = (x, y, z, ms = 260) => move(cam, { x: lerp(W / 2, x, .55), y: lerp(H / 2, y, .5), z }, ms, E.io);
  const unfocus = (ms = 320) => move(cam, { x: W / 2, y: H / 2, z: 1.03, dim: 0, lines: 0 }, ms, E.io);
  const foxCuts = () => ['lure', 'foxfire'].filter((k) => units.some((u) => !u.isPet && !!u.boss === (k === 'foxfire'))); // 보스는 안 홀리니 여우불, 나머지는 혼몽
  const cutSeen = new Set(), shot = document.createElement('canvas'); // 🎬 컷인은 한 싸움에서 기술마다 처음 한 번만 (그다음부터는 이름만) · shot: 멈춘 싸움판 한 장
  const cutOpt = () => ({ calm, words: hud.cut.words, orb: /^(lure|foxfire)$/.test(hud.cut.who) ? art[ORB] : null }), paintCut = () => drawCutin(c, hud.cut.who, art[CUT_ART[hud.cut.who].src], hud.cut.t, cutOpt());
  const cutNew = (who) => !cutSeen.has(who) && !!art[CUT_ART[who].src]; // 이번이 처음인지 (처음엔 컷인이 이름을 대신 외침)
  function cutin(who, say) { // 싸움 시계를 멈추고 컷인만 흐름 (끝나기 직전 GO 부터 싸움이 다시 흐름)
    if (skip || cutSeen.has(who) || !art[CUT_ART[who].src]) return null; cutSeen.add(who); const words = say.split(' '), k = { who, words, t: 0, shot: false, beats: [[CUTIN.GLINT, () => cue('glint')], [CUTIN.OPEN, () => cue('cutOpen')], ...words.map((_, i) => [CUTIN.WORD + i * CUTIN.STEP + 80, () => cue('stamp', 1 + i * .25)]), ...(calm ? [] : cutinOut(who).map(([at, s]) => [at, () => cue(...s)]))] };
    hud.cut = k; hud.mini = null; cam.shake = 0; cue('freeze'); return new Promise((ok) => { k.ok = ok; });
  }
  function mini(who, say) { // 작은 컷인: 싸움은 그대로 흐르고 옆에서 쓱 지나감. 띄웠으면 true
    if (skip || cutSeen.has(who) || !art[MINI_ART[who]?.src]) return false; cutSeen.add(who); hud.mini = { who, say, t: 0 }; cue('whoosh', 1.3); return true;
  }
  function stepMini(k, ms) { const t0 = k.t; k.t += Math.min(ms, 50) * (1 + (speed - 1) * .5); if (t0 < MINI.WORD + 80 && k.t >= MINI.WORD + 80 && !MINI_ART[k.who].hush) cue('stamp', 1.4); if (k.t >= MINI.all) hud.mini = null; }
  function stepCut(k, ms) { // 싸움을 멈춰 둘 동안 true
    const t0 = k.t; k.t = skip ? 1e9 : t0 + Math.min(ms, 50) * (1 + (speed - 1) * .5); for (const [at, f] of k.beats) if (t0 < at && k.t >= at) f(); if (k.t >= CUTIN.GO && k.ok) { k.ok(); k.ok = null; } if (k.t >= cutinEnd(k.who, calm)) hud.cut = null; return k.t < CUTIN.GO;
  }
  function call(text, color) { if (skip) return; const k = { text, color, p: 0, a: 1 }; hud.call = k; tween(220, (p) => { k.p = p; }).then(() => sleep(620)).then(() => tween(200, (p) => { k.a = 1 - p; })).then(() => { if (hud.call === k) hud.call = null; }); }

  // ── 동작: 역할·적마다 따로
  async function hopTo(u, to, ms, z, ease = E.io) { const x0 = u.ox, y0 = u.y, y1 = to.y ?? u.y; await tween(ms, (p) => { u.ox = lerp(x0, to.ox, p); u.y = lerp(y0, y1, p); u.z = Math.sin(p * Math.PI) * z; }, ease); }
  const home = async (u, y, ms = 300, z = 70) => { u.run = 0; await hopTo(u, { ox: 0, y }, ms, z); u.frame = u.idle; squash(u); };
  const lift = (ms = 420) => { for (const u of units) if (u.wing && !u.out && !u.down) move(u, { fly: u.wing.air }, ms, E.back); }; // 날아다니는 펫은 싸우는 동안 떠 있음
  const squash = (u, v = .16) => { u.sx = 1 + v; u.sy = 1 - v; return move(u, { sx: 1, sy: 1 }, 240, E.back); };
  const castF = (a) => (/^(rabbit|hamster)/.test(a.pet) ? 9 : 8); // 앞발을 모은 칸 (사슴은 풀 뜯는 칸이라 서 있는 채로)
  const gap = (a, x, d) => x.x - a.x - d * (a.isPet ? 1 : -1);

  const ACT = {
    async guard(a, x, e, y) { // 달려가 뛰어올라 온몸으로 내려찍음
      a.run = 1; dust(a.x, a.y, 5); await hopTo(a, { ox: gap(a, x, 200), y: x.y + 2 }, 330, 0); a.run = 0; a.frame = 6;
      await move(a, { sx: 1.18, sy: .78 }, 110); a.frame = 5; a.sx = .92; a.sy = 1.12; focus(x.x, x.y - 120, 1.12);
      const x0 = a.ox, x1 = gap(a, x, 60); await tween(270, (p) => { a.ox = lerp(x0, x1, p * .8); a.z = 190 * E.out(p); a.rot = (TAU - .35) * E.io(p); if (p > .15 && p < .85) ghost(a, '#8fc8ff', 110); }, E.lin); a.rot = -.35; await sleep(60);
      cue('whoosh'); const z0 = a.z, o0 = a.ox; await tween(110, (p) => { a.z = z0 * (1 - p); a.ox = lerp(o0, x1, p); a.rot = lerp(-.35, .3, p); ghost(a, '#8fc8ff', 160); }, E.in);
      a.rot = 0; squash(a, .3); ring(atX(a) + 40, a.y, 240, '#bfe2ff', 480, .32, 20); crack(atX(a) + 40, a.y, 110); dust(atX(a) + 30, a.y, 14, 1.8); rocks(atX(a) + 40, a.y, 9); land(a, x, e, { color: '#9fd2ff', heavy: true });
      await sleep(260); unfocus(); await home(a, y, 340, 90);
    },
    async striker(a, x, e, y) { // 기를 모았다 한 번에 꿰뚫음
      a.frame = 6; focus(a.x + 60, a.y - 60, 1.08, 200); move(a, { ox: -34, sx: 1.12, sy: .86 }, 260);
      fx(280, (p) => { c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#ffc36a'; c.lineCap = 'round'; const X = atX(a), Y = midY(a); for (let i = 0; i < 12; i++) { const an = i * .524 + 1, d = 150 * (1 - ((p * 1.6 + i * .37) % 1)) + 26; c.globalAlpha = .8 * p; c.lineWidth = 4; c.beginPath(); c.moveTo(X + Math.cos(an) * d, Y + Math.sin(an) * d * .8); c.lineTo(X + Math.cos(an) * (d + 26), Y + Math.sin(an) * (d + 26) * .8); c.stroke(); } });
      await sleep(280); a.frame = 5; a.sx = 1.25; a.sy = .86; cue('whoosh'); dust(atX(a), a.y, 10, 1.4); flash(.18, '#ffd9a0');
      cam.lines = calm ? 0 : 1; cam.lx = x.x; cam.ly = midY(x); const x0 = a.ox, x1 = gap(a, x, 74), y0 = a.y; focus(x.x, x.y - 80, 1.16, 130);
      await tween(130, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y + 2, p); ghost(a, '#ffb45a', 240); }, E.in);
      a.sx = 1; a.sy = 1; const X = x.x, Y = midY(x); slash(X - 10, Y, 128, -.35, '#ff9a3c', 300, .5); sleep(60).then(() => slash(X - 6, Y, 104, .6, '#ffd06a', 260)); land(a, x, e, { color: '#ffb04a', heavy: true });
      move(cam, { lines: 0 }, 260); await sleep(240); unfocus(); a.frame = 5; const r = tween(380, (p) => { a.rot = -TAU * p; }, E.io); await home(a, y, 380, 150); await r; a.rot = 0; // 뒤로 공중제비 돌아 제자리
    },
    async swoop(a, x, e, y) { // 🐉 휙 솟았다가 두 앞발을 뻗고 덮침
      a.frame = 18; focus(a.x + 60, a.y - 90, 1.07, 220); await move(a, { ox: -30, z: 34, sx: 1.06, sy: .94 }, 220); await sleep(90); cue('whoosh', 1.2); a.sx = a.sy = 1; await move(a, { ox: 24, z: 120 }, 190, E.out);
      a.frame = 19; focus(x.x, x.y - 80, 1.15, 200); const x0 = a.ox, x1 = gap(a, x, 86), y0 = a.y, z0 = a.z, z1 = x.boss ? 60 : 6; let n = 0; await tween(210, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y + 2, p); a.z = lerp(z0, z1, p); ghost(a, '#a9dcff', 200); if (n++ % 2) snow(atX(a) - 70, midY(a) - 30, 1, .3); }, E.in);
      const X = x.x, Y = midY(x); claws(X, Y, 58, 1, '#8fd0ff'); land(a, x, e, { color: '#a9dcff', heavy: true }); if (!e.miss) snow(X, Y, 12); await sleep(210); unfocus(); a.frame = a.idle; await home(a, y, 420, 130); a.z = 0;
    },
    async breath(a, x, e, y) { // 🐉 서리 브레스: 가슴이 빵빵하게 들이마셨다가 적 모두에게 뿜음
      const all = [e, ...e.gust].sort((p, q) => by[p.t].x - by[q.t].x), s = a.h * a.room / 236 * a.k, mouth = (f) => [atX(a) + (f === 23 ? 64 : 36) * s, a.y - a.z - a.fly - (f === 23 ? 56 : 102) * s]; told.add(a.key); const first = cutNew('dragon'); if (!first) call(t(GIFTS.dragon.name), '#bfe6ff');
      const X = all.length > 1 ? all.reduce((n, g) => n + by[g.t].x, 0) / all.length : x.x, Y = Math.min(...all.map((g) => midY(by[g.t]))) + 24; focus(620, 430, 1.04, 380); move(cam, { dim: .36 }, 320); a.frame = 22; cue('whoosh', .7);
      await move(a, { ox: clamp(X - 560, 330, 520) - a.x, z: 96, sx: 1.05, sy: 1.05 }, 420, E.io); const [ix, iy] = mouth(24); burst(24, () => { const an = rnd(-1.1, 1.1), d = rnd(120, 300); return { x: ix + Math.cos(an) * d, y: iy + Math.sin(an) * d, vx: -Math.cos(an) * d * 2.2, vy: -Math.sin(an) * d * 2.2, size: rnd(10, 22), life: 430, color: '#d5f0ff' }; }); await move(a, { sx: 1.14, sy: 1.1 }, first ? 300 : 430, E.io); await cutin('dragon', t(GIFTS.dragon.name)); // 가슴이 가장 부푼 순간에 멈춤
      a.sx = a.sy = 1; a.frame = 23; cue('breath', 1.7); shake(12); flash(.25, '#e6f7ff'); const DUR = 1.75, TURN = .9, x0 = atX(a), ox0 = a.ox, y0 = a.y - a.z - a.fly, M = pets.dragon.breath.from, at = (b) => { const [mx, my] = breathMouth(b, TURN, M), px = x0 + mx * s, py = y0 + my * s; return [px, py, Math.atan2(Y - py, X - px)]; }, A = at(0);
      const reach = Math.hypot(X - A[0], Y - A[1]) + (all.length > 1 ? 230 : 130); fx((DUR + BREATH_TAIL) * 1000, (p) => { const q = p * (DUR + BREATH_TAIL); drawBreath(c, q, { dur: DUR, len: reach, wide: all.length > 1 ? .24 : .17, from: at, dense: calm ? 30 : 64 }); });
      const push = tween(DUR * 1000, (p) => { const b = p * DUR, P = breathPose(b, TURN); a.frame = b < TURN ? 23 : 24; a.jit = b < TURN ? 1 : 3; a.rot = P.rot; a.ox = ox0 + P.dx * s; }, (p) => p); await sleep(300);
      for (const g of all) { const u = by[g.t]; land(a, u, g, { color: '#bfe6ff' }); if (!g.miss) { u.flashC = '#9fe4ff'; snow(atX(u), midY(u), 9); } await sleep(all.length > 1 ? 230 : 90); } await push;
      a.frame = 25; a.rot = a.jit = 0; move(cam, { dim: 0 }, 300); const [px, py] = mouth(24); burst(5, () => ({ kind: 'dust', x: px, y: py, vx: rnd(30, 90), vy: rnd(-60, -10), drag: 2, size: rnd(8, 15), life: rnd(400, 700), color: '#eaf7ff' })); await move(a, { z: 30, sx: 1.04, sy: .95 }, 420, E.io); await sleep(260); a.sx = a.sy = 1; unfocus(); a.frame = a.idle; await home(a, y, 360, 40); a.z = 0;
    },
    async lure(a, x, e) { // 🦊 혼몽: 여우구슬을 띄워 적의 눈앞에서 추처럼 흔듦
      const img = art[ORB], s = a.h * a.k, X0 = atX(a) + s * .3, Y0 = a.y - s * .82, L = 92, X = atX(x) - 8, Y = x.y - (x.fly || 0) - x.h * x.k * .62 - L, st = { x: X0, y: Y0, r: 0, an: 0, cord: 0, off: false }, big = 25;
      const first = cutNew('lure'); if (!first) call(t('혼몽'), '#f0c2ff'); a.frame = 22; squash(a, .12); if (first) { await sleep(150); await cutin('lure', t('혼몽')); } focus((atX(a) + X) / 2 + 40, 420, 1.08, 320); move(cam, { dim: .36 }, 280); cue('charm');
      fxs.push({ t: 0, ms: 9000, layer: 'over', done: () => st.off, draw: () => {
        const z = st.r * 5.2; if (st.cord > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = st.cord * .55; c.strokeStyle = '#f3b8ff'; c.lineWidth = 3; c.setLineDash([3, 9]); c.lineDashOffset = -now / 40; c.beginPath(); c.moveTo(X, Y); c.lineTo(st.x, st.y); c.stroke(); c.restore(); }
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .8 + .2 * Math.sin(now / 120); c.drawImage(glow('#f3a8ff'), st.x - z / 2, st.y - z / 2, z, z); c.restore(); c.save(); c.translate(st.x, st.y); c.rotate(-st.an * .6); if (img) c.drawImage(img, -st.r, -st.r, st.r * 2, st.r * 2); c.restore(); } });
      let n = 0; const trail = () => { if (n++ % 2 === 0) part({ kind: 'dot', x: st.x + rnd(-8, 8), y: st.y + rnd(-8, 8), vy: rnd(10, 60), size: rnd(12, 24), life: rnd(320, 620), color: n % 4 ? '#f3a8ff' : '#c98bff' }); };
      await tween(300, (p) => { st.r = big * .8 * p; st.y = Y0 - 34 * E.out(p); }, E.back); const y1 = st.y, sw = .72, x2 = X - Math.sin(sw) * L, y2 = Y + Math.cos(sw) * L;
      await tween(460, (p) => { st.x = lerp(X0, x2, p); st.y = lerp(y1, y2, p) - Math.sin(p * Math.PI) * 120; st.r = lerp(big * .8, big, p); trail(); }, E.io); a.frame = 12; const SW = 3, r0 = x.rot;
      await tween(SW * 380, (p) => { const q = Math.cos(p * SW * Math.PI), soft = 1 - p * .25; st.cord = Math.min(1, p * 8, (1 - p) * 6); st.an = -sw * q * soft; st.x = X + Math.sin(st.an) * L; st.y = Y + Math.cos(st.an) * L; x.rot = r0 - q * .11 * Math.min(1, p * 2.4); a.frame = [12, 30, 13, 31][Math.floor(p * 8) % 4]; trail(); if (n % 14 === 0) ring(st.x, st.y, 78, '#f3b8ff', 420, 1, 5, 'over'); }, E.lin);
      const x3 = st.x, y3 = st.y; x.charm = true; x.flash = .7; x.flashC = '#ffc2ec'; pop(x, t('홀렸다!'), 'gift', -78); hearts(x, 7); ring(atX(x), x.y, 120, '#f3a8ff', 560); squash(x, .14); cue('bless'); tween(260, (p) => { x.rot = lerp(x.rot, 0, p); });
      a.frame = 15; await tween(380, (p) => { st.x = lerp(x3, X0, p); st.y = lerp(y3, Y0, p) - Math.sin(p * Math.PI) * 90; st.r = lerp(big, 6, p); st.an = 0; trail(); }, E.io); st.off = true; sparks(X0, Y0, 6, '#f3b8ff', .4); move(cam, { dim: 0 }, 240); await sleep(160); unfocus(); a.frame = a.idle;
    },
    async foxfire(a, x, e) { // 🔥 보스는 안 홀리니 꼬리 끝에서 여우불 세 송이를 피워 던짐
      const s = a.h * a.k, CX = atX(a) - s * .1, CY = a.y - s * .5, F = [-2.25, -1.57, -.89].map((g, i) => ({ i, x: CX + Math.cos(g) * s * .62, y: CY + Math.sin(g) * s * .72, r: 0, rot: 0, on: true })), X = atX(x) - x.h * x.k * .06 + (e.miss ? 330 : 0), Y = midY(x) - (e.miss ? 70 : 12), n = Math.max(1, a.grow || 1);
      const first = cutNew('foxfire'); if (!first) call(t('여우불'), '#d79bff'); a.frame = 22; squash(a, .12); if (first) { await sleep(150); await cutin('foxfire', t('여우불')); } focus((atX(a) + atX(x)) / 2, 420, 1.06, 320); move(cam, { dim: .42 }, 280);
      fxs.push({ t: 0, ms: 9000, layer: 'over', done: () => F.every((f) => !f.on), draw: () => { for (const f of F) if (f.on && f.r > 0) { const z = f.r * 5.4; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .6 + .15 * Math.sin(now / 90 + f.i * 2); c.drawImage(glow('#c08bff'), f.x - z / 2, f.y - z / 2, z, z); c.restore(); drawGrowOne(c, 'fox-fire', f.x, f.y, f.r * (1 + Math.sin(now / 60 + f.i * 2) * .06), { n, rot: f.rot + Math.sin(now / 130 + f.i * 1.7) * .12 }); } } });
      await Promise.all(F.map(async (f) => { await sleep(f.i * 150); cue('foxfire'); sparks(f.x, f.y, 6, '#e2b6ff', .35); const y0 = f.y; await tween(300, (p) => { f.r = 27 * p; f.y = y0 - 10 * p; }, E.back); })); a.frame = 12; await sleep(170);
      await Promise.all(F.map(async (f) => { const k = 2 - f.i, x0 = f.x, y0 = f.y, up = 150 - k * 55; await sleep(k * 170); cue('whoosh', 1.3); a.frame = 15; let m = 0, px = x0, py = y0; const last = k === 2;
        await tween(380, (p) => { f.x = lerp(x0, X, p); f.y = lerp(y0, Y + (k - 1) * 34, p) - Math.sin(p * Math.PI) * up; f.rot = Math.atan2(f.y - py, f.x - px) - Math.PI / 2; px = f.x; py = f.y; if (m++ % 2 === 0) part({ kind: 'dot', x: f.x + rnd(-9, 9), y: f.y + rnd(-9, 9), vy: rnd(-70, -10), size: rnd(14, 28), life: rnd(260, 480), color: m % 4 ? '#c98bff' : '#f3a8ff' }); }, E.in); f.on = false;
        if (e.miss) { if (!k) land(a, x, e); return; } if (last) land(a, x, e, { color: '#d79bff', heavy: true }); else { cue('hit'); x.jit = 7; x.flash = .5; x.flashC = '#d79bff'; } impact(f.x, f.y, last ? 110 : 60, '#c98bff'); sparks(f.x, f.y, last ? 18 : 9, '#f3c8ff'); burst(last ? 16 : 7, () => ({ x: f.x + rnd(-40, 40), y: f.y + rnd(-30, 30), vx: rnd(-60, 60), vy: rnd(-240, -70), size: rnd(12, 26), life: rnd(420, 800), color: rnd(0, 1) < .5 ? '#b77bff' : '#ff9ee6' })); }));
      move(cam, { dim: 0 }, 260); await sleep(320); unfocus(); a.frame = a.idle;
    },
    async dazed(a, x, e, y) { // 홀린 적이 돌아서서 제 편을 꽁
      const d = x.x + x.y * .001 >= a.x + a.y * .001 ? 1 : -1; hearts(a, 4); await tween(420, (p) => { a.rot = Math.sin(p * TAU * 1.5) * .12; }, E.lin); a.rot = 0; await move(a, { sx: .2 }, 70, E.in); a.mir = d > 0; await move(a, { sx: 1 }, 90, E.out); a.frame = 1; cue('boing');
      await hopTo(a, { ox: x.x - a.x - d * 78, y: x.y + 2 }, 360, 92); squash(a, .3); await move(a, { rot: d * .34 }, 90, E.in); land(a, x, e, { color: '#ffb0e2', heavy: true, dir: d }); move(a, { rot: 0 }, 200, E.back); await sleep(240); if (!e.ko) { pop(x, t('왜 나를?!'), 'mock', -30); anger(x, 700); }
      a.charm = false; a.frame = a.idle; await sleep(200); pop(a, '?', 'mock', -8); a.mir = false; await home(a, y, 340, 80);
    },
    async nimble(a, x, e, y) { // 연기처럼 사라졌다 적 위에서 할큄
      const puff = (X, Y) => burst(9, () => ({ kind: 'dust', x: X + rnd(-14, 14), y: Y + rnd(-30, 20), vx: rnd(-110, 110), vy: rnd(-90, 20), drag: 4, size: rnd(18, 34), life: rnd(300, 520), color: '#cdb6f2' }));
      a.frame = a.pet.startsWith('cat') ? 15 : 6; await move(a, { sx: 1.1, sy: .84 }, 130); puff(atX(a), midY(a)); cue('whoosh', 1.5); ghost(a, '#b98cff', 340); a.alpha = 0;
      if (e.crit) { call(t('그림자 발톱'), '#c9a2ff'); move(cam, { dim: .62 }, 120); focus(x.x, x.y - 90, 1.24, 220); }
      const mid = gap(a, x, 0); for (const [k, h] of [[.35, 40], [.62, 120], [.85, 60]]) { ghost({ ...a, ox: mid * k, z: h, alpha: 1 }, '#b98cff', 220); await sleep(52); }
      a.y = x.y + 2; a.ox = gap(a, x, 78); a.z = x.h * x.k * .42 + (x.fly || 0); a.sx = 1; a.sy = 1; a.alpha = 1; a.frame = a.pet.startsWith('cat') ? 13 : 5; a.rot = .1; puff(atX(a) - 20, midY(a));
      const X = x.x, Y = midY(x); move(a, { ox: a.ox + 26 }, 120); claws(X, Y, 58, 1, '#c08bff'); if (!e.miss) { x.flash = .7; x.jit = 5; } await sleep(110); claws(X, Y, 62, -1, '#e0b8ff');
      if (e.crit) { slash(X, Y, 170, -.5, '#d9a8ff', 340, .3); slash(X, Y, 170, 2.6, '#ffffff', 340, .2); } land(a, x, e, { color: '#cf9dff' });
      await sleep(e.crit ? 330 : 170); unfocus(); a.frame = 5; const r = tween(360, (p) => { a.rot = -TAU * p; }, E.io); await home(a, y, 360, 130); await r; a.rot = 0;
    },
    async scout(a, x, e, y) { // 날아올라 깃털을 쏨
      a.run = 1; await move(a, { z: 110, ox: 40 }, 300); const X = x.x, Y = midY(x);
      for (let i = 0; i < 4; i++) {
        const x0 = atX(a) + 30, y0 = midY(a) + rnd(-14, 14), y1 = Y + rnd(-26, 26); ring(x0, y0, 34, '#a5f5ec', 220, 1, 6, 'over'); move(a, { ox: 32 }, 40).then(() => move(a, { ox: 40 }, 60));
        const shot = { x: x0, y: y0, a: Math.atan2(y1 - y0, X - x0), on: true }; fxs.push({ t: 0, ms: 2000, layer: 'over', done: () => !shot.on, draw: () => { c.translate(shot.x, shot.y); c.rotate(shot.a); feather(c, 34, '#eafffb', '#3fae9f'); } });
        tween(170, (p) => { shot.x = lerp(x0, X, p); shot.y = lerp(y0, y1, p); part({ x: shot.x, y: shot.y, size: 14, life: 220, color: '#8fe9e0' }); }, E.lin).then(() => { shot.on = false; if (e.miss) return i === 3 && dodge(a, x); if (i === 3) land(a, x, e, { color: '#8ff0e4' }); else { impact(X, y1, 30, '#8ff0e4'); x.flash = .6; x.jit = 4; } }); await sleep(95);
      }
      await sleep(300); await move(a, { z: 0, ox: 0 }, 300, E.io); a.run = 0; a.frame = a.idle; a.y = y; squash(a);
    },
    async healer(a, x, e) { // 씨앗 빛을 던져 꽃잎으로 터뜨림
      circle(a.x, a.y, 74, '#8df07c', 760); await hopTo(a, { ox: 0 }, 240, 46); squash(a); a.frame = castF(a); const X = x.x, Y = midY(x);
      await orb([a.x + 40, midY(a)], [X, Y], '#a6ff7a', 330, 130); land(a, x, e, { color: '#a6f07a' }); if (!e.miss) burst(12, () => { const an = rnd(0, TAU), s = rnd(90, 260); return { kind: 'leaf', x: X, y: Y, vx: Math.cos(an) * s, vy: Math.sin(an) * s, drag: 2.4, size: rnd(9, 15), vr: rnd(-6, 6), life: rnd(500, 800), color: ['#ffd0e2', '#ffeaf2', '#b9f59a'][Math.floor(rnd(0, 3))] }; });
      await sleep(260); a.frame = a.idle;
    },
    async wrap(a, x, e) { // 잎사귀가 날아가 방울이 되어 감쌈
      call(t('포근히 감싸기'), '#8fe9e0'); move(cam, { dim: .3 }, 220); focus((a.x + x.x) / 2, 540, 1.12, 300); circle(a.x, a.y, 88, '#8fe9e0', 1100); a.frame = castF(a); move(a, { z: 20 }, 260, E.out); await sleep(240); sleep(220).then(() => cue('heal'));
      for (let i = 0; i < 4; i++) { orb([a.x, midY(a) - 30], [x.x, midY(x)], ['#a5f2df', '#d8ff9e'][i % 2], a === x ? 240 : 380, 90 + i * 45); await sleep(70); } await sleep(a === x ? 150 : 270);
      root({ ...e, heal: 1 }, a, x); x.wrap = Math.max(e.wrap, x.wrap || 0); x.wrapBy = a.key; x.wrapP = 0; ring(x.x, x.y, 150, '#c9fff0', 560); leaves(x.x, midY(x), 14, 60); squash(x, .2); tween(420, (p) => { x.wrapP = p; }, E.back); await sleep(460); unfocus(); await move(a, { z: 0 }, 180); a.frame = a.idle;
    },
    async share(a, x, e) { // 🫧 모두에게 잎 방울을 하나씩 (깨질 때까지 남음)
      call(t('나눠 감싸기'), '#8fe9e0'); move(cam, { dim: .3 }, 220); focus(330, 540, 1.08, 300); circle(a.x, a.y, 96, '#8fe9e0', 1300); a.frame = castF(a); move(a, { z: 26 }, 260, E.out); await sleep(260); sleep(240).then(() => cue('heal')); const all = units.filter((u) => u.isPet && !u.down && !u.out);
      await Promise.all(all.map(async (u, k) => { await sleep(k * 80); for (let i = 0; i < 2; i++) { orb([a.x, midY(a) - 30], [atX(u), midY(u)], ['#a5f2df', '#d8ff9e'][i], a === u ? 240 : 360, 100 + i * 50); await sleep(60); } await sleep(a === u ? 160 : 290); u.wrapBy = a.key; if ((u.wrap || 0) < e.share) { u.wrap = e.share; u.wrapP = 0; tween(420, (p) => { u.wrapP = p; }, E.back); } u.wrapRest = Math.max(u.wrapRest || 0, e.share); ring(atX(u), u.y, 130, '#c9fff0', 520); leaves(atX(u), midY(u), 8, 50); squash(u, .16); }));
      root({ ...e, heal: 1 }, a, x); await sleep(420); unfocus(); await move(a, { z: 0 }, 180); a.frame = a.idle;
    },
    async brace(a) { // 🛡️ 수호 펫의 신호에 다 같이 몸을 낮춤 (다음 차례까지)
      call(t('다 같이 웅크리기'), '#7fc4ff'); move(cam, { dim: .24 }, 220); focus(330, 530, 1.1, 280); await hopTo(a, { ox: 34 }, 260, 56); dust(atX(a), a.y, 8); shake(7); cue('clang'); pop(a, t('다들 숙여!'), 'mock', -66); ring(atX(a), a.y, 340, '#8fd0ff', 640, .32, 18);
      units.filter((u) => u.isPet && !u.down && !u.out).forEach((u, k) => sleep(90 + k * 70).then(() => { u.duckBy = a.key; tween(240, (p) => { u.duck = p; }, E.back); dust(atX(u), u.y, 3); ring(atX(u), u.y, 100, '#8fd0ff', 460); u.flash = .35; u.flashC = '#9fd8ff'; })); await sleep(760); move(cam, { dim: 0 }, 220); unfocus(); await home(a, a.y, 240, 26);
    },
    async block(a) { // 앞으로 나서서 방패를 세움
      call(t('막아서기'), '#7fc4ff'); focus(a.x + 60, a.y - 60, 1.16, 260); await hopTo(a, { ox: 74 }, 280, 60); dust(atX(a), a.y, 8); shake(7); squash(a, .24); const st = await guardUp(a); cue('clang'); pop(a, t('내가 막을게!'), 'mock', -20); ring(atX(a), a.y, 170, '#8fd0ff', 560); tween(300, (p) => { a.stance = p; }, E.back); await sleep(520); guardDown(a, st); unfocus(); await home(a, a.y, 260, 34);
    },
    async charge(a) { // 힘을 모음: 빛이 몸으로 빨려 들다가 확 타오름
      call(t('힘 모으기'), '#ffb14a'); move(cam, { dim: .36 }, 240); focus(a.x + 50, a.y - 76, 1.24, 280); a.frame = a.wing ? 18 : 6; cue('whoosh', .5); move(a, { sx: 1.15, sy: .84 }, 420);
      fx(760, (p) => { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const X = atX(a), Y = midY(a); for (let i = 0; i < 18; i++) { const v = (p * 2.1 + i * .31) % 1, an = i * .91 + p, d = 190 * (1 - v) + 22; c.globalAlpha = Math.sin(v * Math.PI) * .9; c.strokeStyle = i % 3 ? '#ffb14a' : '#fff0b0'; c.lineWidth = 5; c.beginPath(); c.moveTo(X + Math.cos(an) * d, Y + Math.sin(an) * d * .8); c.lineTo(X + Math.cos(an) * (d + 32), Y + Math.sin(an) * (d + 32) * .8); c.stroke(); } });
      tween(720, (p) => { a.power = p * .8; if (!calm) a.jit = p * 5; }, E.in); await sleep(740); a.jit = 0; a.power = 1; cue('glint'); flash(.2, '#ffd9a0'); shake(8); ring(atX(a), a.y, 190, '#ffb14a', 520); sparks(atX(a), midY(a), 18, '#ffd06a'); a.frame = a.wing ? a.idle : 5; pop(a, t('준비됐어!'), 'mock', -20); move(a, { sx: 1, sy: 1 }, 300, E.back); await hopTo(a, { ox: 0 }, 260, 44); await sleep(260); a.frame = a.idle; move(cam, { dim: 0 }, 240); unfocus();
    },
    async mark(a, x) { // 돋보기로 훑다가 약점을 찾아냄
      baton = 0; call(t('약점 살피기'), '#ffe45c'); move(cam, { dim: .34 }, 240); a.frame = castF(a); move(a, { z: 26 }, 260, E.out); focus(x.x - 40, x.y - 120, 1.12, 320); cue('paper', true); const X = atX(x), Y = midY(x), w = x.h * x.k * .24, way = [[-1, -.9], [.9, -.5], [-.7, .5], [0, 0]];
      const at = (p) => { const q = Math.min(2.999, p * 3), i = Math.floor(q), v = E.io(q - i); return [X + lerp(way[i][0], way[i + 1][0], v) * w, Y + lerp(way[i][1], way[i + 1][1], v) * w]; };
      fx(980, (p) => { const [gx, gy] = at(clamp(p * 1.12, 0, 1)), z = E.back(clamp(p * 7, 0, 1)) * (1 - E.in(clamp(p * 8 - 7, 0, 1))); if (z <= .01) return; c.translate(gx, gy); c.scale(z, z); c.rotate(-.12 + Math.sin(p * 14) * .06); c.lineCap = 'round'; c.fillStyle = 'rgba(200,246,255,.2)'; c.beginPath(); c.arc(0, 0, 50, 0, TAU); c.fill(); for (const [lw, col] of [[21, INK], [12, '#b97a3e']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(41, 41); c.lineTo(84, 84); c.stroke(); } for (const [lw, col] of [[16, INK], [8, '#ffd65a']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, 50, 0, TAU); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 37, -2.7, -1.9); c.stroke(); });
      await sleep(860); cue('glint'); tween(320, (p) => { x.weak = p; }, E.back); flash(.12, '#fff3b0'); ring(X, Y, 120, '#ffe45c', 460, 1); pop(x, t('약점 발견!'), 'mock', 6); await sleep(420); unfocus(260); move(a, { z: 0 }, 200).then(() => { a.frame = a.idle; squash(a); }); const to = by[heir()]; if (to && !skip) { pop(a, t('다음 친구, 부탁해!'), 'mock', -10); await sleep(200); cue('whoosh', 1.3); await orb([X, Y], [atX(to), midY(to)], '#ffe45c', 460, 120); cue('tap'); ring(atX(to), to.y, 130, '#ffe45c', 520); to.flash = .45; to.flashC = '#fff3a0'; } tween(260, (p) => { baton = p; }, E.back); await sleep(420); move(cam, { dim: 0 }, 240);
    },
    async snipe(a, x, e, y, st) { // 숨을 고르고 한 점을 노린 뒤 덮침
      call(t('급소 노리기'), '#d3aaff'); move(cam, { dim: .52 }, 200); focus(x.x, x.y - 100, 1.18, 300); a.frame = 6; move(a, { sx: 1.1, sy: .86 }, 260); const X = atX(x), Y = midY(x);
      fx(640, (p) => { const r = lerp(150, 34, E.out(clamp(p * 1.35, 0, 1))); c.translate(X, Y); c.rotate((1 - p) * 1.6); c.globalAlpha = Math.min(1, p * 5) * (1 - E.in(clamp(p * 4 - 3, 0, 1))); c.lineCap = 'round'; for (const [lw, col] of [[10, INK], [5, '#e0b8ff']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * TAU / 4); c.beginPath(); c.moveTo(r - 12, 0); c.lineTo(r + 24, 0); c.stroke(); c.restore(); } } });
      await sleep(420); cue('glint'); await sleep(160); a.sx = a.sy = 1; await ACT[a.wing ? 'swoop' : 'nimble'](a, x, e, y, st); move(cam, { dim: 0 }, 220);
    },
    async heal(a, x, e) { // 잎 고리 → 빛 세 줄기 → 빛기둥
      sleep(420).then(() => cue('heal'));
      call(t('새싹 돌봄'), '#8df07c'); move(cam, { dim: .34 }, 220); focus((a.x + x.x) / 2, 540, 1.12, 300); circle(a.x, a.y, 92, '#8df07c', 1500); circle(x.x, x.y, 92, '#c8ff9a', 1700);
      a.frame = castF(a); move(a, { z: 22 }, 300, E.out); leaves(a.x, a.y - 20, 10); await sleep(300);
      for (let i = 0; i < 3; i++) { orb([a.x, midY(a) - 30], [x.x, midY(x)], ['#b6ff8a', '#fff2a0', '#8dffc0'][i], a === x ? 260 : 420, 120 + i * 50); await sleep(90); } await sleep(a === x ? 190 : 330);
      fx(950, (p) => { // 부드러운 빛기둥 + 안에서 오르는 빛살
        const X = atX(x), k = E.out(clamp(p * 5, 0, 1)) * (1 - E.in(clamp(p * 1.5 - .5, 0, 1))); c.beginPath(); c.rect(X - 260, x.y - 560, 520, 574); c.clip(); c.globalCompositeOperation = 'lighter';
        c.globalAlpha = .62 * k; c.drawImage(glow('#7fe85a'), X - 150 * k, x.y - 560, 300 * k, 1120); c.globalAlpha = .4 * k; c.drawImage(glow('#e9ffb8'), X - 70 * k, x.y - 620, 140 * k, 1240);
        for (let i = 0; i < 7; i++) { const q = (p * 2.2 + i * .29) % 1, lx = X + Math.sin(i * 2.4) * 58 * k; c.globalAlpha = k * Math.sin(q * Math.PI) * .8; c.drawImage(glow('#d8ff9e'), lx - 5, x.y - 60 - q * 330, 10, 100); }
      }, 'mid');
      ring(x.x, x.y, 170, '#d4ff9e', 620); leaves(x.x, x.y - 30, 16, 56); burst(8, () => ({ kind: 'plus', x: x.x + rnd(-54, 54), y: x.y - rnd(10, 80), vy: rnd(-130, -60), size: rnd(9, 16), life: rnd(700, 1100), rot: 0, color: '#d9ffb0' }));
      root(e, a, x); x.flash = .5; x.flashC = '#c9ff9a'; setHp(x, x.hp + e.heal); if (e.heal) pop(x, `+${e.heal}`, 'heal'); if (e.thaw) { x.ice = false; pop(x, t('녹았다!'), 'gift', -44); snow(atX(x), midY(x), 14, .8); } hopTo(x, { ox: 0 }, 300, 34).then(() => squash(x)); await sleep(520); unfocus(); await move(a, { z: 0 }, 200); a.frame = a.idle;
    },
    async slime(a, x, e, y, st) { a.frame = 0; await move(a, { sx: 1.3, sy: .66 }, 200); a.frame = 1; a.sx = .84; a.sy = 1.22; cue('boing'); await hopTo(a, { ox: gap(a, x, st ? 156 : 34), y: x.y + 2 }, 380, 230, E.lin); squash(a, .4); const X = atX(a); burst(16, () => ({ kind: 'goo', x: X, y: a.y - 30, vx: rnd(-280, 280), vy: rnd(-420, -120), g: 1200, floor: a.y + rnd(0, 12), size: rnd(6, 14), life: rnd(500, 800), color: '#8fdc55' })); ring(X, a.y, 130, '#b8ff7a', 380); land(a, x, e, { color: '#b4f06a', st }); await sleep(200); await home(a, y, 340, 110); },
    async bat(a, x, e, y, st) { a.frame = 1; await move(a, { z: 80, ox: 40, rot: .2 }, 220); for (let i = 0; i < 2; i++) ring(atX(a) - 50, midY(a), 70 + i * 40, '#d3a5ff', 360 + i * 120, 1, 7, 'over'); await sleep(90); cue('whoosh', 1.3); const x0 = a.ox, x1 = gap(a, x, st ? 166 : 56), y0 = a.y; await tween(250, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y, p); a.z = 80 * (1 - p) - 20 * p; ghost(a, '#7a5cc0', 150); }, E.in); claws(atX(x), midY(x), 40, -1, '#ff8fa8'); land(a, x, e, { color: '#ff9fb4', st }); await sleep(170); a.rot = 0; await home(a, y, 380, 120); },
    async shroom(a, x, e, y, st) { // 몽둥이를 머리 위로 들고 뛰어올라 내려찍음
      const x1 = gap(a, x, st ? 236 : 122); await hopTo(a, { ox: x1 * .62, y: lerp(a.y, x.y, .62) }, 200, 44); dust(atX(a), a.y, 3);
      a.frame = 1; await move(a, { sx: 1.2, sy: .74, rot: .16 }, 170); focus(x.x, x.y - 80, 1.1, 260); a.sx = .9; a.sy = 1.14; dust(atX(a), a.y, 6);
      const x0 = a.ox, y0 = a.y; await tween(330, (p) => { a.ox = lerp(x0, x1 + 26, p); a.y = lerp(y0, x.y + 2, p); a.z = 150 * E.out(p); a.rot = lerp(.16, .62 - TAU, E.io(p)); if (p > .12 && p < .88) ghost(a, '#ffb27a', 120); }, E.lin); a.rot = .62; await sleep(80); // 한 바퀴 돌아 몽둥이를 치켜듦
      cue('whoosh', .8); const z0 = a.z, o0 = a.ox, r0 = a.rot; slash(x.x + (st ? 236 : 122), x.y - 26, 150, 2.7, '#ffb27a', 260, .34, -1);
      await tween(95, (p) => { a.z = z0 * (1 - p); a.ox = lerp(o0, x1, p); a.rot = lerp(r0, -.72, p); ghost(a, '#ff9a5a', 150); }, E.in);
      const X = atX(x) + (st ? 110 : 0); a.sx = 1.16; a.sy = .84; move(a, { sx: 1, sy: 1 }, 260, E.back); crack(X, x.y, 96); ring(X, x.y, 170, '#ffd9a0', 420, .32, 16); dust(X, x.y, 10, 1.7); spores(X, x.y - 30, 16, 1.5); if (e.miss) { cue('thud'); shake(6); }
      land(a, x, e, { color: '#ff9a5a', heavy: true, smash: true, st }); if (st) move(a, { rot: .3, ox: a.ox + 34 }, 200); // 방패에 튕김
      await sleep(st ? 230 : 190); move(a, { rot: 0 }, 200); await sleep(90); unfocus(); await home(a, y, 320, 70);
    },
    async rockturtle(a, x, e, y, st) { a.frame = 1; await move(a, { ox: 40, sx: 1.08, sy: .9 }, 260); for (let i = 0; i < 2; i++) { dust(atX(a) + 50, a.y, 4); shake(4); await sleep(80); } const x0 = a.ox, x1 = gap(a, x, st ? 214 : 112), y0 = a.y; let n = 0; await tween(300, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y + 2, p); if (n++ % 2) dust(atX(a) + 60, a.y, 2); }, E.in); rocks(atX(x) + 50, x.y, 10); crack(atX(a) - 40, a.y, 90); squash(a, .2); land(a, x, e, { color: '#ffcf7a', heavy: true, st }); await sleep(260); await home(a, y, 420, 40); },
    async puff(a, x, e, y, st) { // 데굴데굴 굴러가 들이받음
      a.frame = 0; await move(a, { sx: 1.2, sy: .76 }, 170); a.frame = 1; a.sx = a.sy = 1; const x0 = a.ox, x1 = gap(a, x, st ? 160 : 40), y0 = a.y, n = 3; let k = 0; cue('whoosh', 1.2);
      await tween(430, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y + 2, p); a.rot = -TAU * n * p; a.z = Math.abs(Math.sin(p * Math.PI * 3)) * 22; if (k++ % 3 === 0) snow(atX(a) + 30, a.y - 14, 1, .4); }, E.in); a.rot = 0; snow(atX(x) + 20, midY(x), 14); squash(a, .32);
      land(a, x, e, { color: '#d5f0ff', st }); await sleep(190); await home(a, y, 340, 100);
    },
    async icebat(a, x, e, y, st) { // 높이 떠올라 앞줄을 넘어 뒷줄로 내리꽂힘
      a.frame = 1; if (!x.front) pop(a, t(TRICKS.back.name), 'mock', -10); cue('whoosh', 1.4); await move(a, { z: 210, ox: gap(a, x, 210) * .45, rot: .16 }, 330, E.out); await sleep(60); const x0 = a.ox, x1 = gap(a, x, st ? 166 : 52), y0 = a.y, z0 = a.z;
      await tween(210, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y, p); a.z = lerp(z0, -18, p); a.rot = lerp(.16, -.5, p); ghost(a, '#8fc6ff', 150); }, E.in); claws(atX(x), midY(x), 40, -1, '#bfeaff'); snow(atX(x), midY(x), 8); land(a, x, e, { color: '#bfe6ff', st }); await sleep(170); a.rot = 0; await home(a, y, 420, 170);
    },
    async snowman(a, x, e, y, st) { // 방패를 앞세워 쿵쿵 달려가 들이받음
      a.frame = 1; await move(a, { ox: 36, sx: 1.06, sy: .92 }, 240); const x0 = a.ox, x1 = gap(a, x, st ? 200 : 96), y0 = a.y; let n = 0; await tween(330, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y + 2, p); a.z = Math.abs(Math.sin(p * Math.PI * 3)) * 12; if (n++ % 3 === 0) snow(atX(a) + 40, a.y - 6, 1, .4); }, E.in); a.z = 0; a.rot = -.12; move(a, { rot: 0 }, 240, E.back);
      snow(atX(x) + 40, x.y - 40, 12); squash(a, .2); land(a, x, e, { color: '#e6d3a8', heavy: true, st }); await sleep(230); await home(a, y, 400, 46);
    },
    async frostfox(a, x, e, y, st) { // 살금살금 다가가 서리 입김을 훅
      a.frame = 0; await move(a, { ox: 30, sx: 1.1, sy: .86 }, 200); a.frame = 1; a.sx = a.sy = 1; cue('whoosh', 1.1); await hopTo(a, { ox: gap(a, x, st ? 300 : 215), y: x.y + 2 }, 330, 70); const X0 = atX(a) - 92, Y0 = a.y - a.h * a.k * .4, X1 = atX(x) + (st ? 110 : 10), Y1 = midY(x);
      for (let i = 0; i < 12; i++) part({ kind: 'dust', x: X0, y: Y0 + rnd(-8, 8), vx: (X1 - X0) * rnd(2.6, 3.8), vy: (Y1 - Y0) * 3 + rnd(-50, 50), drag: .6, size: rnd(10, 24), life: rnd(260, 420), color: MOOD.ice.bits[i % 3] }); await sleep(190); ring(X1, Y1, 74, '#bfeaff', 360, 1, 8, 'over');
      land(a, x, e, { color: '#a9e4ff', st }); await sleep(210); await home(a, y, 340, 80);
    },
    async mammoth(a, x, e, y, st) {
      const all = [e, ...(e.gust || [])], X0 = () => atX(a) - 130, Y0 = () => a.y - a.h * .58;
      if (e.gust) { // 눈보라: 코를 치켜들고 숨을 들이마셨다가 모두에게 뿜음
        call(t(TRICKS.gust.name), '#bfeaff'); focus(600, 440, 1.02, 400); move(cam, { dim: .34 }, 300); a.frame = 0; await move(a, { sx: 1.06, sy: .96, ox: 26, rot: .04 }, 300); burst(26, () => { const an = rnd(-.9, .9), d = rnd(180, 420); return { x: X0() - Math.cos(an) * d, y: Y0() + Math.sin(an) * d, vx: Math.cos(an) * d * 2.1, vy: -Math.sin(an) * d * 2.1, size: rnd(10, 22), life: 460, color: '#d5f0ff' }; }); await sleep(430);
        a.frame = 1; cue('trumpet', .75); cue('gale'); shake(18); flash(.3, '#e6f7ff'); await move(a, { sx: .96, sy: 1.06, ox: -22, rot: -.05 }, 110, E.in); gale(1250); beast.blizzard([X0(), Y0()], 1350); const wind = async () => { for (let i = 0; i < 30 && !skip; i++) { for (let k = 0; k < 4; k++) part({ kind: k ? 'dust' : 'line', x: X0() + rnd(-20, 30), y: Y0() + rnd(-40, 90), vx: rnd(-1500, -820), vy: rnd(-90, 210), size: k ? rnd(9, 26) : rnd(4, 8), life: rnd(520, 900), color: MOOD.ice.bits[k % 3] }); if (i % 4 === 0) shake(8); await sleep(34); } }; const w = wind(); await sleep(240);
        for (const g of all.slice().sort((p, q) => by[q.t].x - by[p.t].x)) { if (g.save) tails(by[g.t], by[g.save], g); else land(a, by[g.t], g, { color: '#bfe6ff' }); if (!g.miss) snow(atX(by[g.t]), midY(by[g.t]), 8); await sleep(110); } await w; await sleep(260); move(cam, { dim: 0 }, 260); unfocus();
      } else { // 상아를 앞세워 쿵쿵 돌진
        const how = st ? 'held' : e.miss ? 'miss' : 'hit', tx = x.x + (st ? 200 : 16); a.frame = 0; for (let i = 0; i < 2; i++) { if (i) beast.aimMammoth(x); await hopTo(a, { ox: a.ox + 24 }, 190, 10); dust(atX(a) - 60, a.y, 6, 1.5); shake(7); } focus(x.x + 120, 500, 1.08, 320); a.frame = 1; cue('whoosh', .7); const x0 = a.ox, x1 = gap(a, x, st ? 440 : 330), y0 = a.y; let n = 0; await tween(360, (p) => { a.ox = lerp(x0, x1, p); a.y = lerp(y0, x.y + 6, p); a.rot = .05 * (1 - p) - .06 * p; if (n++ % 3 === 0) { dust(atX(a) + 90, a.y, 2, 1.6); shake(4); } }, E.in);
        cue('quake'); squash(a, .1); if (e.miss) land(a, x, e, { dodge: { far: 120, up: 70, hold: 420, say: 130 } }); await beast.tusks(a, x, tx, x.y, how); if (!e.miss) land(a, x, e, { color: '#d5f0ff', heavy: true, st, lift: [118, 560] }); await sleep(560); unfocus(); a.frame = 0;
      }
      move(a, { sx: 1, sy: 1, rot: 0 }, 220); await hopTo(a, { ox: 0, y }, 420, 12, E.io); a.frame = 0;
    },
    async golem(a, x, e, y, st) { // 땅을 내리쳐 바위를 솟구치게 함
      call(t('땅울림'), '#c6ff8a'); focus(820, 520, 1.08, 400); for (let i = 0; i < 2; i++) { await hopTo(a, { ox: a.ox - 40 }, 210, 14); dust(atX(a) - 60, a.y, 7, 1.6); shake(9); }
      const how = st ? 'held' : e.miss ? 'miss' : 'hit', tx = x.x + (st ? 226 : 0); beast.aimGolem(x);
      a.frame = 0; await move(a, { sy: 1.1, sx: .95, rot: .08 }, 260); burst(14, () => { const an = rnd(0, TAU); return { x: atX(a) - 10 + Math.cos(an) * 110, y: midY(a) + Math.sin(an) * 110, vx: -Math.cos(an) * 260, vy: -Math.sin(an) * 260, size: 16, life: 380, color: '#7dff9a' }; }); await sleep(240);
      a.frame = 1; await move(a, { sy: .9, sx: 1.08, rot: -.08 }, 90, E.in); const X0 = atX(a) - 150; cue('quake'); shake(22); flash(.22, '#eaffc8'); hitstop(60); ring(X0, a.y, 300, '#e5ffb0', 620, .32, 24); crack(X0, a.y, 170); rocks(X0, a.y, 16, 1.2); dust(X0, a.y, 16, 2.4);
      await beast.uppercut(a, x, tx, x.y, how, [X0, a.y], () => { if (e.miss) land(a, x, e, { dodge: { far: 120, up: 74, hold: 430, say: 120 } }); });
      if (!e.miss) land(a, x, e, { color: '#ffd98a', heavy: true, st, lift: [158, 640] }); await sleep(580); unfocus(); a.frame = 0; move(a, { sx: 1, sy: 1, rot: 0 }, 220); await move(a, { ox: 0 }, 380, E.io);
    },
  };

  // 🌳 숲의 해치: 계절마다 달라지는 수호자 (haechi.js)
  const air = o.season != null ? createAir() : null; // 🌳 숲의 심장의 방: 그 계절의 빛깔
  const guest = units.find((u) => u.id === 'haechi'), lord = guest ? createHaechi(guest, { c, art, now: () => now, tween, sleep, move, burst, fx, ring, crack, rocks, dust, shake, flash, hitstop, call, focus, unfocus, cam, cue, pop, land, by, tails, atX, midY, squash, setHp, snow, gale, slash, sparks, keep, glow, leafPath, drawSprite, calm, hush: o.onHush, skipping: () => skip || dead, pets: () => { for (const u of units) if (u.isPet && !u.down && !u.out) sleep(rnd(0, 160)).then(async () => { await hopTo(u, { ox: 0 }, 300, 50); squash(u); }); } }) : null;
  if (lord) ACT.haechi = lord.attack;
  const beast = createBossActs({ c, art, by, sleep, burst, fx, ring, crack, rocks, dust, snow, shake, flash, cue, focus, atX, glow, skipping: () => skip || dead }); // 🗿🦣 두 보스의 큰 공격
  function next(i) { if (hud.at === i) return; hud.at = hud.turn = i; if (i) { hud.slide = 1; tween(260, (p) => { hud.slide = 1 - p; }); } } // 덩굴의 차례를 한 칸 넘김
  async function turn(e, i) {
    if (e.farm) { next(i); return lend(e); } const a = by[e.a], x = by[e.t], y = a.y; next(i); if (a.isPet && !e.extra) { rise(a.key); if (a.stance) { const from = a.stance; tween(200, (p) => { a.stance = from * (1 - p); }); } for (const u of units) if (u.wrapBy === a.key) { if (u.wrapRest > 0) u.wrap = Math.min(u.wrap, u.wrapRest); else if (!(e.wrap && u === x)) unwrap(u); } }
    if (e.skip) return lose(a, e.skip); if (lunch && e.food !== undefined) { if (!lunch.fed.has(a.key)) await meal(i); lunch.fed.delete(a.key); }
    if (a.isPet) move(a, { lift: 1 }, 160, E.back);
    const aid = e.heal !== undefined || e.wrap || e.share || e.block || e.brace || e.charge || e.mark; for (const u of [a, x]) if (u.mock && !aid) { u.jeer = (u.jeer || 0) + 1; if (!u.down) u.frame = u.idle; } if (!a.isPet && x.sly && !e.ko) sleep(60).then(() => anger(a, 620));
    let st = null, up = null; const guard = !a.isPet && x.role === 'guard' && !e.miss && !e.ko && !e.gust, cover = (e.fx || []).find((g) => g.id === 'cover'), back = (cover || e.save) && !skip ? await shield(x, by[cover?.from || e.save]) : null;
    if (guard) { st = { on: 0, hit: 0, off: true }; up = sleep(a.boss ? 700 : 120).then(() => guardUp(x)).then((s) => { if (s) Object.assign(st, { real: s }); }); }
    const ref = guard ? new Proxy({}, { get: (_, k) => (k === 'real' ? st.real : st.real?.[k]), set: (_, k, v) => { if (st.real) st.real[k] = v; return true; } }) : null;
    await ACT[e.heal !== undefined ? 'heal' : e.wrap ? 'wrap' : e.share ? 'share' : e.block ? 'block' : e.brace ? 'brace' : e.charge ? 'charge' : e.mark ? 'mark' : e.snipe ? 'snipe' : e.lure ? 'lure' : e.fire ? 'foxfire' : e.charm ? 'dazed' : e.breath ? 'breath' : a.wing ? 'swoop' : a.isPet ? a.role : a.id](a, x, e, y, ref); await up; if (st?.real) guardDown(x, st.real); if (back) await back(); if (e.gust) for (const g of e.gust) by[g.t].teased = false;
    for (const g of blows(e).filter((q) => q.id)) if (g.id === 'riposte') await counter(by[g.k], by[g.t], g); else if (g.dmg && !skip) { gift(g); await sleep(g.ko ? 520 : 300); } else if (g.up) await raise(g);
    if (x.teased) { x.teased = false; if (++shows <= 2 && !skip) { focus(x.x + 70, x.y - 70, 1.28, 180); await sleep(620); unfocus(200); } } // 처음 두 번은 약 올리는 얼굴을 당겨 비춤
    if (a.fooled > .01) tween(200, (p) => { a.fooled = 1 - p; }); a.y = y; if (a.isPet) move(a, { lift: 0 }, 200); await sleep(90); if (guest && guest.hp <= 0 && !skip) { sleep(1500).then(() => tween(420, (p) => { hud.fold = p; }, E.io)); await lord.bow(); }
  }

  const rise = (k) => { for (const u of units) if (u.duckBy === k) { u.duckBy = ''; const d = u.duck; tween(200, (p) => { u.duck = d * (1 - p); }); } }; // 웅크린 펫들이 다시 일어남
  async function counter(u, b, g) { // 🛡️ 되받아치기: 막아선 자리에서 그대로 튀어 나가 한 방
    if (skip || !u || !b) return; const y = u.y; pop(u, t(TRICKS.riposte.name), 'gift', -72); u.frame = 6; cue('glint'); await move(u, { ox: -16, sx: 1.14, sy: .84 }, 130); u.frame = 5; u.sx = 1.2; u.sy = .88; cue('whoosh'); dust(atX(u), u.y, 6); focus(b.x, b.y - 100, 1.1, 140);
    const x0 = u.ox, x1 = gap(u, b, b.boss ? 190 : 74); await tween(150, (p) => { u.ox = lerp(x0, x1, p); u.y = lerp(y, b.y + 2, p); ghost(u, '#8fc8ff', 220); }, E.in); u.sx = u.sy = 1; slash(atX(b) - 20, midY(b), 118, -.35, '#8fd0ff', 280, .5); strike(u, b, { a: u.key, t: b.key, dmg: g.dmg, ko: g.ko }, { color: '#8fd0ff', heavy: true }); await sleep(230); unfocus(); await home(u, y, 320, 90); if (g.ko) await sleep(300);
  }
  async function lend(e) { // 🧑‍🌾 농부의 한 수: 뒤에서 응원하던 농부가 직접 거듦
    const X = keep.x + 20, Y = keep.y - keep.mouth(), x = by[e.t], col = '#ffd65a'; if (skip) return;
    if (e.farm === 'horn') {
      call(t('호루라기'), col); focus(260, 480, 1.1, 240); keep.act('cheer', 1100); await sleep(160); cue('whistle'); for (let i = 0; i < 3; i++) sleep(i * 130).then(() => ring(X + 26, Y, 90 + i * 46, '#fff0b0', 460, 1, 9, 'over')); pops.push({ t: 0, x: X + 70, y: Y - 60, vx: 20, text: t('삐익!'), style: 'mock' }); await sleep(330);
      x.flash = .6; x.flashC = '#fff3a0'; ring(x.x, x.y, 150, col, 520); sparks(atX(x), midY(x), 14, col, .8); pop(x, t('한 번 더!'), 'mock', -16); await hopTo(x, { ox: x.ox }, 260, 52); squash(x); unfocus(); await sleep(160); return;
    }
    if (e.farm === 'snack') {
      call(t('새참 던지기'), col); focus(300, 500, 1.06, 260); keep.joy(t('새참 먹고 하자!'), 1300); await sleep(280); const all = [e, ...e.gust];
      await Promise.all(all.map(async (g, k) => { const u = by[g.t]; await sleep(k * 130); cue('whoosh', 1.2); const [mx, my] = mouth(u), ms = 380; fx(ms, (p) => { const px = lerp(X, mx, p), py = lerp(Y - 40, my, p) - Math.sin(p * Math.PI) * 130; c.translate(px, py); c.rotate(p * 7); actGlyph(c, { leafPath, grad }, 'snack', 24); }); await sleep(ms - 20); cue('jeer', 'munch'); burst(9, () => ({ kind: 'crumb', x: mx, y: my, vx: rnd(-160, 190), vy: rnd(-240, -60), g: 1000, floor: u.y + 6, size: rnd(2, 5), life: rnd(320, 620), color: '#fff6e0' })); squash(u, .2); u.flash = .5; u.flashC = '#fff0b8'; setHp(u, u.hp + g.heal); if (g.heal) pop(u, `+${g.heal}`, 'heal'); ring(atX(u), u.y, 110, col, 480); leaves(atX(u), midY(u), 6, 40); if (u.ice) return; await hopTo(u, { ox: u.ox }, 260, 34); squash(u); }));
      await sleep(260); unfocus(); return;
    }
    call(t('깃발 흔들기'), col); focus(300, 470, 1.08, 240); keep.cheer(t('여기야, 여기!'), 1500); for (let i = 0; i < 4; i++) sleep(i * 170).then(() => cue('whoosh', .7 + i % 2 * .3)); await sleep(620); unfocus(260); cue('taunt'); for (let i = 0; i < 9; i++) sleep(i * 45).then(() => part({ kind: 'line', x: X + 60, y: Y - 40 + rnd(-40, 40), vx: rnd(900, 1300), vy: rnd(-120, 60), size: rnd(4, 7), life: 620, color: i % 2 ? '#ffd65a' : '#ffb23e' })); await sleep(420);
    x.fooled = .01; tween(320, (p) => { x.fooled = p; }, E.back); pop(x, t('저게 뭐지?'), 'mock', 74); if (x !== lord?.u) { await move(x, { rot: .05, ox: 14 }, 180, E.io); await move(x, { rot: -.04, ox: -8 }, 220, E.io); await move(x, { rot: 0, ox: 0 }, 180, E.io); } await sleep(280);
  }

  // ── 처음과 끝
  const bossIn = createBossEnter({ c, herd: () => units.filter((u) => u.isPet && !u.out && !u.down), sleep, tween, move, hopTo, squash, burst, fx, ring, crack, rocks, dust, snow, leaves, shake, flash, cue, focus, cam, calm, glow, atX, midY, gasp: (ms) => keep.gasp(t('우아, 크다!'), ms), skipping: () => skip || dead });
  async function intro() {
    lift(900);
    if (o.seamless) { // 동굴 길에서 서 있던 자리 그대로: 보스만 나타남
      const boss = units.find((u) => u.boss); hud.iris = 1; if (boss) { offstage(boss); await (lord ? lord.enter() : bossIn(boss)); } else { cam.punch = calm ? 0 : .09; shake(6); for (const u of units) if (!u.out) squash(u, .2); await sleep(160); }
      unfocus(); keep.cheer(t('다 같이 힘내자!'), 1500); await tween(320, (p) => { hud.in = p; }, E.back); return;
    }
    for (const u of units) { if (u.out) continue; if (u.isPet) { u.ox = -640; u.run = 1; } else if (u.boss) { offstage(u); } else { u.alpha = 0; } }
    tween(620, (p) => { hud.iris = p; }, E.io); tween(520, (p) => { hud.title = p; }); await sleep(120);
    await Promise.all(units.filter((u) => u.isPet && !u.out).map(async (u, k) => { await sleep(k * 70); await move(u, { ox: 0 }, 720, E.out); u.run = 0; squash(u); }));
    const boss = units.find((u) => u.boss);
    if (boss) { await sleep(260); await tween(200, (p) => { hud.title = 1 - p; }); await (lord ? lord.enter() : bossIn(boss)); }
    else await Promise.all(units.filter((u) => !u.isPet && !u.kid).map(async (u, k) => { await sleep(k * 130); u.alpha = 1; u.z = 130; u.frame = 1; litter(u.x, u.y - 40, 6); await move(u, { z: 0 }, 260, E.in); dust(u.x, u.y, 9); shake(u.elite ? 14 : 5); squash(u, .26); await sleep(180); u.frame = 0; }));
    unfocus(); const t0 = hud.title; tween(300, (p) => { hud.title = t0 * (1 - p); }); await tween(320, (p) => { hud.in = p; }, E.back);
  }
  async function outro() {
    if (skip) { skip = false; hud.in = 1; hud.title = 0; hud.iris = 1; hud.call = hud.cut = hud.mini = null; Object.assign(cam, { x: W / 2, y: H / 2, z: 1.03, dim: 0, lines: 0, shake: 0, punch: 0 }); slowMs = 0; for (const u of units) { if (u.kid) u.out = false; const v = o.after?.[u.key] ?? u.hp; u.hp = u.hpv = v; Object.assign(u, { weak: 0, power: 0, fooled: 0, duck: 0, charm: false, rime: 0, stiff: 0, mir: false, ox: 0, z: 0, sx: 1, sy: 1, rot: 0, run: 0, lift: 0, bend: 0, bv: 0, str: 0, px: 0, pz: 0 }); u.down = v <= 0; if (u.wing) u.fly = u.down ? 0 : u.wing.air; u.frame = u.down && u.isPet ? 11 : u.idle; u.alpha = u.out || (u.down && !u.isPet) ? 0 : 1; } lord?.settle(win, events.findLast((e) => e.season !== undefined)?.season); }
    await sleep(500); o.onResult?.(win); tween(260, (p) => { hud.in = 1 - p; });
    if (win) keep.joy(t('해냈다!'), 9000); else { keep.mood = ''; keep.flag = false; keep.say(t('다들 고생했어…'), 6000); } if (win) { flash(.3, '#fff6c8'); for (const u of units) if (u.isPet && !u.down) (async () => { if (u.wing) u.frame = u.wing.win; for (let i = 0; i < 4 && !dead; i++) { await sleep(rnd(0, 90)); await hopTo(u, { ox: 0 }, 320, 54); squash(u); } })(); if (lord) lord.petals(); else burst(46, () => ({ kind: 'coin', x: 960 + rnd(-120, 120), y: 520, vx: rnd(-420, 160), vy: rnd(-900, -420), g: 1500, floor: rnd(540, 640), size: rnd(9, 13), vr: rnd(4, 11), life: rnd(1800, 2600) })); }
    tween(500, (p) => { cam.dim = p * (win ? .4 : .72); }); await tween(900, (p) => { hud.end = p; }, E.lin); ended = true; tween(500, (p) => { hud.tap = p; });
  }
  async function play() {
    keep.calm = true; const srcs = [...new Set([...KEEPER_ART, ...(o.ride ? rideArt([{ pet: o.ride }]) : []), ...(chief ? GUIDE_ART : []), ...units.map((u) => u.src), ...party.map((p) => `/assets/props/pet-${p.pet}-face.webp`), ...(lord ? Object.values(HAECHI_ART) : []), ...units.map((u) => BOSS_ART[u.id]).filter(Boolean), ...(party.some((p) => p.pet === 'gumiho') ? [ORB, ...foxCuts().map((k) => CUT_ART[k].src)] : []), ...(party.some((p) => p.pet === 'dragon') ? [CUT_ART.dragon.src] : []), ...(party.some((p) => p.pet === 'stag') ? [CUT_ART.stag.src] : []), ...party.map((p) => MINI_ART[p.pet]?.src).filter(Boolean), stageSrc(stage, o.star)])];
    await Promise.all([...srcs.map(async (s) => { art[s] = await load(s); }), document.fonts?.load("40px 'Jua'")]);
    if (dead) return; const wing = units.some((u) => u.wing), fox = units.some((u) => u.pet === 'gumiho'), deer = units.some((u) => u.pet === 'stag'), jobs = [...(lord?.warm() || []), ...units.filter((u) => BOSS_ART[u.id]).flatMap((u) => beast.warm(u.id))]; // 큰 그림 미리 올리기: 한 장면에 하나씩 (한꺼번에 하면 싸움 첫머리가 멈칫)
    if (wing) for (let k = 0; k < BREATH_ART; k++) jobs.push(() => warmBreath(k));
    if (wing || fox || deer) jobs.push(() => { shot.width = Math.max(W, canvas.width / 2); shot.height = Math.round((shot.width * H) / W); freezeShot(shot, canvas); c.save(); c.globalAlpha = .004; c.drawImage(shot, 0, 0, W, H); c.restore(); });
    if (wing) jobs.push(() => warmCutin(c, 'dragon', art[CUT_ART.dragon.src], t(GIFTS.dragon.name).split(' ')));
    if (fox) for (const k of foxCuts()) jobs.push(() => warmCutin(c, k, art[CUT_ART[k].src], t(k === 'lure' ? '혼몽' : '여우불').split(' '), art[ORB]));
    if (deer) jobs.push(() => warmCutin(c, 'stag', art[CUT_ART.stag.src], t(GIFTS.stag.name).split(' ')));
    for (const who of new Set(party.map((p) => p.pet))) if (MINI_ART[who]) jobs.push(() => warmMini(c, who, art[MINI_ART[who].src], t(GIFTS[who].name)));
    for (const job of jobs) { job(); await new Promise((ok) => { const id = setTimeout(ok, 120); requestAnimationFrame(() => { clearTimeout(id); ok(); }); }); if (dead) return; }
    last = performance.now(); raf = requestAnimationFrame(loop);
    await intro(); await provoke(); await opening(); if (o.on) dress(o.on); for (let i = 0; (i < events.length || await more()) && !dead && !skip; i++) { o.onHeat?.(o.order ? 1 - foes.reduce((a, f) => a + by[f.key].hp, 0) / foes.reduce((a, f) => a + f.max, 0) : i / events.length); tempo = i === events.length - 1 && !wait ? 1 : o.order ? Math.min(1.45, 1 + i * .02) : Math.min(1.8, 1 + Math.max(0, i - 3) * .08) + Math.min(3, Math.max(0, i - 60) * .02); /* 긴 싸움은 갈수록 빨리 */ await turn(events[i], i); } tempo = 1; // 첫 바퀴는 제 속도로, 그 뒤로 조금씩 빨라지다 마지막 한 방은 다시 제 속도로
    while (!dead && skip && wait) { await answer({ auto: true }); if (wait) await new Promise((ok) => setTimeout(ok, 900)); } if (!dead) await outro(); // 건너뛰면 나머지는 알아서 (답을 못 받으면 잠시 뒤 다시)
  }
  // ✋ 지휘: 아는 데까지 다 보여 줬으면 물어보고, 답을 보내 이어지는 사건을 받음 (끝났으면 false)
  async function more() {
    while (wait && !dead && !skip) {
      tempo = 1; next(events.length); dress(wait.on); unfocus(200); move(cam, { dim: .26 }, 240); const was = wait; if (was.kind === 'turn') move(by[was.who], { lift: 1 }, 160, E.back); else keep.act('think', 60000); if (was.farm) keep.say('', 0); // 농부 머리 위에 단추가 뜨니 말풍선은 거둠
      const x = easy ? { auto: true } : await cmd.ask(was); keep.act('', 0); if (dead || !x) return false; move(cam, { dim: 0 }, 200); if (was.kind === 'aim') { aimed = x.t || null; if (aimed) { cue('taunt'); keep.cheer(t('저 녀석부터!'), 900); anger(by[aimed], 700); } }
      const n = events.length; await answer(x); if (events.length > n) return true;
    }
    return false;
  }
  async function answer(x) { // 못 받았으면 물음이 그대로 남아 다시 물음
    const r = await o.order(x); if (!r) return void cue('boing'); for (const f of kidsIn(r.events)) if (!by[f.key]) { const u = ready(kidOf(f, units.filter((q) => q.from === f.from).length)); units.push(u); by[f.key] = u; } events.push(...r.events); wait = r.wait; if (!wait) { win = r.win; loot = r.loot || ''; o.stone = r.stone; o.after = r.after; }
  }
  function dress(on) { for (const u of units) { if (u.boss) { u.weak = on.mark === u.key ? 1 : 0; baton = u.weak; u.fooled = on.fooled ? 1 : 0; } if (!u.isPet) continue; u.power = on.charge?.includes(u.key) ? 1 : 0; const n = on.wrap[u.key] || 0; if (n) Object.assign(u, { wrap: n, wrapP: 1, wrapBy: u.wrapBy || units.find((q) => q.role === 'healer')?.key, wrapRest: on.rest?.[u.key] || 0 }); else unwrap(u); if (on.brace?.length) { u.duckBy = on.brace[0]; u.duck = 1; } else if (u.duckBy) rise(u.duckBy); u.stance = on.block.includes(u.key) ? 1 : 0; if (on.cold.includes(u.key)) u.ice = true; } } // 서버가 말한 지금 모습에 맞춤 (돌아와서 이어 할 때도)


  // ── 그리기: 무대
  function place(u, idle) { const fly = (u.fly || 0) * (u.alpha ? 1 : 0), b = idle ? Math.sin(now / 420 + u.ph) : 0; c.translate(atX(u) + (u.jit ? rnd(-u.jit, u.jit) : 0) + (u.stiff && !calm ? Math.sin(now / 17) * 1.8 * u.stiff : 0), u.y - u.z - (fly ? fly + b * 8 : 0)); c.translate(0, -u.h * u.k / 2); c.rotate(u.rot); c.translate(0, u.h * u.k / 2); c.scale((u.mir ? -1 : 1) * u.k * u.sx * (1 - u.str * .7) * (1 + (u.duck || 0) * .09) * (1 - (fly ? 0 : b * .012)), u.k * u.sy * (1 - (u.duck || 0) * .15) * (1 + u.str) * (1 + (fly ? 0 : b * .022))); }
  function drawUnit(u) {
    if (u.alpha <= 0 || !art[u.src]) return; const s = clamp(1 - (u.z + (u.fly || 0)) / 420, .35, 1), w = (u.cw / u.ch) * u.h * u.k, tint = (sx, sy, col) => (u === guest ? lord.tint(col) : drawSprite(u, silhouette(u, sx, sy, col), 0, 0, u.cw, u.ch)), plain = u !== guest || !lord.small && !lord.busy; // plain: 빛깔을 덧입힐 수 있는 때
    if (u !== guest || !lord.small) { c.save(); c.globalAlpha = .42 * u.alpha * s; c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(atX(u), u.y - 2, Math.min(w, u.h * 1.15, u.isPet ? 170 : 999) * .4 * s * (u.wide || 1), 13 * s * (u.boss ? 2 : 1), 0, 0, TAU); c.fill(); c.restore(); }
    if (lured(u)) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + .25 * Math.sin(now / 130); c.strokeStyle = '#ff4a2e'; c.lineWidth = 5; c.setLineDash([16, 10]); c.lineDashOffset = -now / 22; c.beginPath(); c.ellipse(atX(u), u.y, u.h * u.k * (u.boss ? .46 : .56), u.h * u.k * .15, 0, 0, TAU); c.stroke(); c.restore(); }
    const [sx, sy] = cellAt(u); if (u.dxs) u.ax = u.ax0 + (u.dxs[sx / u.cw + sy / u.ch * 4] || 0) * u.big; c.save(); place(u, !u.down && !u.run && !u.stiff); c.globalAlpha = u.alpha;
    if (u.elite) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = u.alpha * (.5 + .2 * Math.sin(now / 200)); const g = u.h * 1.9; c.drawImage(glow('#ff5a34'), -g / 2, -u.h / 2 - g / 2, g, g); c.restore(); }
    const ring1 = (front) => { if (!u.grow || u.down) return; const [R, r, gx, gy] = u.wing?.ring || [.62, .1, -.08, -.46]; drawGrow(c, growOf(u.pet), u.grow, now / 1000, u.h * R, u.h * r, u.h * gx, u.h * gy, { front }); }; ring1(false); // 🔥❄️ 모은 여우불·눈꽃 비늘 (몸 뒤 → 앞)
    // 얼면 명암은 남기고 푸르게
    if (u === guest) lord.paint(); else { drawSprite(u, art[u.src], sx, sy, u.cw, u.ch); if (u.blush > .02 && BLUSH[u.id]) blush(u, sx / u.cw); } if (u.flash > .02 && plain) { c.globalAlpha = u.alpha * Math.min(1, u.flash) * (u === guest ? .46 : 1); tint(sx, sy, u.flashC); } /* 해치는 몸이 커서 그대로 하얘지면 눈부심 */ if (u.ice && !u.down) for (const [mix, k, col] of [['color', .9, '#4db4f5'], ['screen', .42, '#5c9fc4']]) { c.globalCompositeOperation = mix; c.globalAlpha = u.alpha * k; drawSprite(u, silhouette(u, sx, sy, col), 0, 0, u.cw, u.ch); } if (u.stiff && !u.ice && !u.down && plain) for (const [mix, k, col] of [['color', .94, '#a09c98'], ['screen', .56, '#8b8783']]) { c.globalCompositeOperation = mix; c.globalAlpha = u.alpha * k * u.stiff; tint(sx, sy, col); } if (u.rime && !u.ice && !u.down && plain) for (const [mix, k, col] of [['color', .3, '#4db4f5'], ['screen', .2, '#5c9fc4']]) { c.globalCompositeOperation = mix; c.globalAlpha = u.alpha * k; tint(sx, sy, col); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = u.alpha; ring1(true); c.restore(); if (u.ice && !u.down) shards(atX(u), u.y, u.h * u.k);
    if (u.isPet && u.down && !u.out && !ended) { c.save(); for (let i = 0; i < 3; i++) { const a = now / 420 + i * 2.09; c.globalAlpha = .9; starPath(atX(u) + 26 + Math.cos(a) * 30, u.y - u.h * u.k * .62 + Math.sin(a) * 8, 8, '#ffe27a'); } c.restore(); }
  }
  function shards(x, y, h) { // 언 발치에 돋은 고드름
    c.save(); c.translate(x, y + 4); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#2b5673'; for (const [dx, w, k, lean] of [[-.34, 9, .34, -.25], [-.16, 12, .5, -.08], [.06, 10, .38, .04], [.24, 13, .52, .16], [.4, 8, .3, .3]]) { const H1 = h * k * .78; c.save(); c.translate(dx * h, 0); c.rotate(lean); c.globalAlpha = .92; c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * .7, -H1 * .62); c.lineTo(0, -H1); c.lineTo(w * .7, -H1 * .58); c.lineTo(w, 0); c.closePath(); c.stroke(); c.fillStyle = '#a9e0f8'; c.fill(); c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * .7, -H1 * .62); c.lineTo(0, -H1); c.lineTo(-w * .1, 0); c.closePath(); c.fillStyle = '#e6f8ff'; c.fill(); c.restore(); } c.restore();
  }
  function drawLunch() { // 원정대 앞에 놓인 바구니와 남은 식량 (턴으로 적으면 펫이 쓰러질 때 숫자가 늘어 헷갈림) · 입으로 날아가 세 입에 사라지는 작물
    if (!lunch || hud.in * (1 - hud.fold) <= .02) return; const n = turnsLeft(), low = n < EXP_LUNCH_LOW, z = hud.in * (1 - hud.fold) * (1 + Math.sin(lunch.pop * Math.PI) * .2 + (low ? Math.sin(now / 180) * .05 : 0));
    c.save(); c.globalAlpha = .4; c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(LX, LY + 24, 44 * hud.in, 10, 0, 0, TAU); c.fill(); c.restore(); basket(LX, LY, 30 * z, Object.keys(lunch.l.items).slice(-3)); const ink = low ? '#ff9a7a' : '#fff1c9'; text(t('식량 {n}', { n: lunch.left.toLocaleString() }), LX + 44, LY - 2, 25, { align: 'left', fill: ink }); text(t('약 {n}턴', { n }), LX + 45, LY + 24, 19, { align: 'left', fill: low ? ink : '#e6d9bb' });
    for (const b of bites) { const [X, Y] = mouth(b.u), r = lerp(20, 25, b.p); c.save(); c.translate(lerp(LX, X, b.p), lerp(LY - 24, Y + 12, b.p) - Math.sin(b.p * Math.PI) * 90); c.rotate((1 - b.p) * -1.2 - .3); c.beginPath(); c.rect(-60, -r * 1.35 + r * 2.5 * b.bit, 120, 120); c.clip(); food(b.id, 0, 0, r); c.restore(); }
  }
  function drawPart(p) {
    const q = p.t / p.life, al = 1 - q * q; c.save(); c.globalAlpha = al;
    if (p.kind === 'dot') { c.globalCompositeOperation = 'lighter'; const s = p.size * (1 - q * .5); c.drawImage(glow(p.color), p.x - s / 2, p.y - s / 2, s, s); }
    else if (p.kind === 'dust') { c.globalAlpha = al * .55; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (.5 + q * .7), 0, TAU); c.fill(); }
    else if (p.kind === 'line') { c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.color; c.lineCap = 'round'; c.lineWidth = p.size * (1 - q); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); c.stroke(); }
    else { c.translate(p.x + (p.sway ? Math.sin(p.t / 180 + p.rot) * p.sway * q : 0), p.y); if (p.kind !== 'coin') c.rotate(p.rot); c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round'; const s = p.size;
      if (p.kind === 'leaf') { c.fillStyle = p.color; c.scale(1, .5 + .5 * Math.abs(Math.sin(p.t / 160 + p.rot))); leafPath(c, s); c.lineWidth = 2; c.strokeStyle = 'rgba(35,60,20,.55)'; c.stroke(); c.fill(); }
      else if (p.kind === 'rock') { c.fillStyle = p.color; c.beginPath(); c.moveTo(-s, s * .3); c.lineTo(-s * .5, -s * .8); c.lineTo(s * .6, -s * .7); c.lineTo(s, s * .2); c.lineTo(s * .2, s * .8); c.closePath(); c.stroke(); c.fill(); }
      else if (p.kind === 'crumb') { c.fillStyle = p.color; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke(); c.fill(); }
      else if (p.kind === 'goo') { c.fillStyle = p.color; c.strokeStyle = p.edge || '#3e7a20'; c.beginPath(); c.ellipse(0, 0, s, s * .8, 0, 0, TAU); c.stroke(); c.fill(); }
      else if (p.kind === 'plus') { c.fillStyle = p.color; c.strokeStyle = '#2f6a24'; c.beginPath(); const k = s * .34; for (const [a, b] of [[-k, -s], [k, -s], [k, -k], [s, -k], [s, k], [k, k], [k, s], [-k, s], [-k, k], [-s, k], [-s, -k], [-k, -k]]) c.lineTo(a, b); c.closePath(); c.stroke(); c.fill(); }
      else if (p.kind === 'coin') coin(0, 0, s, Math.abs(Math.cos(p.rot))); }
    c.restore();
  }
  function drawPop(p) {
    const q = p.t / 1000, pop1 = q < .12 ? lerp(.4, 1.35, q / .12) : q < .24 ? lerp(1.35, 1, (q - .12) / .12) : 1, S = { hit: [46, '#fffbe6', '#ffcf5a'], hurt: [44, '#ffd2bd', '#ff5a3c'], crit: [68, '#fff7c0', '#ffa21f'], heal: [48, '#f1ffd6', '#6ed84a'], guard: [36, '#f2fbff', '#74bdf5'], miss: [32, '#f4f1e2', '#c9c6b2'], mock: [37, '#fffdf0', '#ffe49a'], bite: [40, '#fffbe0', '#ffc13d'], tag: [32, '#ffe9ff', '#d48cff'], gift: [31, '#f4ffe0', '#8fe0c0'] }[p.style];
    const y = p.y - (['hit', 'hurt', 'crit'].includes(p.style) ? Math.sin(Math.min(1, q * 2.2) * Math.PI) * 46 : E.out(Math.min(1, q * 1.6)) * 46); c.save(); c.globalAlpha = q > .72 ? 1 - (q - .72) / .28 : 1; c.translate(p.x + p.vx * q, y); c.scale(pop1, pop1); if (p.style === 'crit') c.rotate(-.08); text(p.text, 0, 0, S[0], { fill: grad(0, S[0], S[1], S[2]), lw: S[0] * .3 }); c.restore();
  }

  // ── 그리기: 앞에 뜨는 것
  function foeDisc(u, x, y, r) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); if (u === guest) { c.drawImage(lord.face(), x - r, y - r, r * 2, r * 2); c.restore(); return; } if (u.disc) { const [a, b, z] = u.disc, q = (r * 2.05) / u.ch * z; c.drawImage(art[u.src], 0, 0, u.cw, u.ch, x - u.cw * a * q, y - u.ch * b * q, u.cw * q, u.ch * q); c.restore(); return; } const s = (r * 2.05) / u.ch, k = u.id === 'golem' ? 1.75 : 1.1; c.drawImage(art[u.src], 0, 0, u.cw, u.ch, x - u.cw * s * k / 2 + (u.id === 'rockturtle' ? r * .4 : 0), y - r * (u.id === 'golem' ? .95 : 1), u.cw * s * k, u.ch * s * k); c.restore(); }
  function drawHud() {
    const on = hud.in, p = on * (1 - hud.fold); if (on > 0) { // fold: 마지막 장면을 크게 비출 때 단추만 남기고 치움
      units.filter((u) => u.isPet).forEach((u, i) => { // 원정대 얼굴패
        medal(u, i, p, now, art[`/assets/props/pet-${u.pet}-face.webp`]);
      });
      // 덩굴에 매달린 차례
      c.save(); c.translate(0, -(1 - p) * 130); c.lineCap = 'round'; const vine = (x) => 20 + Math.sin(x / 70) * 6; for (const [w, col] of [[11, INK], [6, '#6b8f3a']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let x = -10; x <= 430; x += 10) c.lineTo(x, vine(x)); c.stroke(); } for (let x = 20; x < 430; x += 47) { c.save(); c.translate(x, vine(x) - 7); c.rotate(-.7 + Math.sin(now / 900 + x) * .1); leafPath(c, 13); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#9ccc55'; c.fill(); c.restore(); }
      const line = [...events.slice(hud.turn, hud.turn + 9).filter((e) => !e.farm).slice(0, 7).map((e) => e.a), ...(wait ? [wait.who, ...wait.queue] : [])]; for (let i = 6; i >= 0; i--) { const u = by[line[i]]; if (!u) continue; const s = i + hud.slide, r = lerp(31, 21, clamp(s, 0, 1)), x = 52 + (s ? 14 + s * 53 : 0), y = vine(x) + 20 + r + Math.sin(now / 800 + i) * 1.5; c.globalAlpha = i === 6 ? 1 - hud.slide : 1; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(x, vine(x)); c.lineTo(x, y - r); c.stroke(); wood(x, y, r, u.isPet ? '#b6e26a' : '#e2683f'); c.fillStyle = u.isPet ? '#5d8a45' : '#54301f'; c.beginPath(); c.arc(x, y, r - 4, 0, TAU); c.fill(); if (u.isPet) faceDisc(art[`/assets/props/pet-${u.pet}-face.webp`], x, y, r - 4); else foeDisc(u, x, y, r - 4); }
      c.restore();
      const b = units.find((u) => u.boss); if (b) { const y = 74 - (1 - p) * 130, x = 520, w = 660; text(tr(b.name), x + w / 2, y - 32, 32, { fill: grad(y - 32, 32, '#fff3c4', '#ffb45c') }); gauge(x, y, w, 20, b.hpv / b.max, b.hpg / b.max, ['#ffb36a', '#c23a22']); lord?.marks(x, y, w, 20); for (const gx of [x - 6, x + w + 6]) { c.save(); c.translate(gx, y + 10); c.rotate(Math.PI / 4); c.fillStyle = INK; c.fillRect(-17, -17, 34, 34); c.fillStyle = '#3fbf62'; c.fillRect(-12, -12, 24, 24); c.fillStyle = '#b6ffb0'; c.fillRect(-12, -12, 12, 12); c.restore(); } }
      if (wait) { const x = 1078, s = (hud.hover === 'auto' ? 1.07 : 1) * (hud.press.auto ? .9 : 1); c.save(); c.translate(x, 664 + (1 - on) * 150); c.scale(s, s); wood(0, 0, 29, easy || hud.hover === 'auto' ? '#ffe08a' : '#caa05c'); c.lineCap = c.lineJoin = 'round'; for (const [w, col] of [[9, INK], [4.5, '#fff1c9']]) { c.strokeStyle = c.fillStyle = col; c.lineWidth = w; for (const d of [0, Math.PI]) { c.save(); c.rotate(d); c.beginPath(); c.arc(0, 0, 12, -2.7, -.5); c.stroke(); c.beginPath(); c.moveTo(6, -9); c.lineTo(13, -4); c.lineTo(15, -12); c.stroke(); c.restore(); } } c.restore(); if (hud.hover !== 'speed') text(t('알아서'), x, 616 + (1 - on) * 150, 21, { fill: hud.hover === 'auto' ? '#ffe08a' : '#fff4d6' }); }
      for (const [k, x] of [['speed', 1152], ['skip', 1226]]) { // 나무 단추
        const s = (hud.hover === k ? 1.07 : 1) * (hud.press[k] ? .9 : 1); c.save(); c.translate(x, 664 + (1 - on) * 150); c.scale(s, s); wood(0, 0, 29, hud.hover === k ? '#ffe08a' : '#caa05c'); c.fillStyle = '#fff1c9'; c.strokeStyle = INK; c.lineWidth = 6; c.lineJoin = 'round'; const n = k === 'skip' ? 2 : speed, tri = 11; for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * 12 - (k === 'skip' ? 3 : 0); c.beginPath(); c.moveTo(ox - tri * .5, -tri); c.lineTo(ox + tri * .75, 0); c.lineTo(ox - tri * .5, tri); c.closePath(); c.stroke(); c.fill(); } if (k === 'skip') { c.beginPath(); c.rect(13, -tri, 4, tri * 2); c.stroke(); c.fill(); } c.restore(); if (hud.hover === k) text(k === 'skip' ? t('건너뛰기') : t('빠르기 ×{n}', { n: speed }), Math.min(x, W - 70), 606, 24); }
    }
    cmd.draw(); if (hud.cut?.shot) paintCut(); else if (hud.mini) drawMini(c, hud.mini.who, art[MINI_ART[hud.mini.who].src], hud.mini.t, { say: hud.mini.say, calm });
    if (hud.call) { const k = hud.call, y = 176, w = 470 * k.p; c.save(); c.globalAlpha = k.a; c.fillStyle = 'rgba(20,14,6,.82)'; c.beginPath(); c.moveTo(W / 2 - w * .62, y + 6); c.quadraticCurveTo(W / 2 - w * .3, y - 38, W / 2 + w * .5, y - 27); c.lineTo(W / 2 + w * .66, y - 6); c.quadraticCurveTo(W / 2 + w * .2, y + 36, W / 2 - w * .5, y + 27); c.fill(); c.fillStyle = k.color; c.beginPath(); c.moveTo(W / 2 - w * .5, y + 28); c.quadraticCurveTo(W / 2 + w * .2, y + 35, W / 2 + w * .6, y); c.quadraticCurveTo(W / 2 + w * .2, y + 29, W / 2 - w * .5, y + 28); c.fill(); text(k.text, W / 2 + (1 - k.p) * -120, y, 40, { fill: grad(y, 40, '#ffffff', k.color) }); c.restore(); }
    if (hud.title > 0) { const q = hud.title; c.save(); c.globalAlpha = q; text(title, W / 2, 214, 66, { fill: grad(214, 66, '#fffbe0', '#b9e36a') }); if (sub) text(sub, W / 2, 272, 30); c.lineCap = 'round'; for (const d of [-1, 1]) { const x0 = W / 2 + d * 70, x1 = W / 2 + d * (70 + 190 * q); for (const [lw, col] of [[8, INK], [3, '#d9f09a']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, 272); c.quadraticCurveTo((x0 + x1) / 2, 284, x1, 270); c.stroke(); } c.save(); c.translate(x1, 266); c.rotate(d > 0 ? -.4 : Math.PI + .4); leafPath(c, 14); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#a7d95c'; c.fill(); c.restore(); } c.restore(); }
    if (hud.tap) { c.save(); c.globalAlpha = hud.tap * (.75 + Math.sin(now / 300) * .25); text(t('눌러서 계속'), W / 2, 640, 27, { fill: '#fff1c9' }); c.restore(); }
    if (hud.end > 0) {
      const y = 262; if (win) { c.save(); c.translate(W / 2, y); c.rotate(now / 5000); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 30, 0, 0, 380); g.addColorStop(0, 'rgba(255,226,130,.55)'); g.addColorStop(1, 'rgba(255,226,130,0)'); c.fillStyle = g; c.globalAlpha = Math.min(1, hud.end * 2); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(380, -46); c.lineTo(380, 46); c.fill(); } c.restore(); }
      const s = [...t(win ? '승리!' : '원정 실패')], size = win ? 132 : 88; c.font = `${size}px 'Jua'`; const ws = s.map((k) => c.measureText(k).width + 6), all = ws.reduce((a, b) => a + b, 0); let x = W / 2 - all / 2;
      s.forEach((k, i) => { const q = clamp(hud.end * 2.4 - i * .28, 0, 1); if (q > 0) { c.save(); c.globalAlpha = Math.min(1, q * 3); c.translate(x + ws[i] / 2, y + (win ? (1 - E.back(q)) * -130 : (1 - E.bounce(q)) * -80)); c.rotate(win ? Math.sin(now / 500 + i) * .035 : 0); const z = win ? lerp(1.8, 1, E.out(q)) : 1; c.scale(z, z); text(k, 0, 0, size, { fill: win ? grad(0, size, '#fffbd0', '#ffa928') : grad(0, size, '#dfe5ee', '#7d879c'), lw: size * .2 }); c.restore(); } x += ws[i]; });
      if (win && loot && hud.end > .7) { const q = E.back((hud.end - .7) / .3); c.save(); c.translate(W / 2, 372); c.scale(q, q); c.font = "44px 'Jua'"; const w = c.measureText(`+${loot}`).width; if (o.stone) { gem(-34, 58, 17); text(`+${o.stone}`, 18, 59, 36, { fill: grad(59, 36, '#f6e6ff', '#c08cff') }); } coin(-w / 2 - 14, 0, 20); text(`+${loot}`, 16, 0, 44, { fill: grad(0, 44, '#fff7c0', '#ffc13d') }); c.restore(); }
    }
    if (hud.iris < 1) { c.fillStyle = '#0c1208'; c.beginPath(); c.rect(0, 0, W, H); const R = E.io(hud.iris) * 820; for (let i = 60; i >= 0; i--) { const a = (i / 60) * TAU, d = R * (1 + .06 * Math.sin(i * 1.7)); c[i === 60 ? 'moveTo' : 'lineTo'](W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); } c.closePath(); c.fill('evenodd'); }
  }
  const motes = Array.from({ length: 26 }, () => ({ x: rnd(0, W), y: rnd(120, 640), v: rnd(6, 20), p: rnd(0, TAU), s: rnd(6, 15) }));
  function draw() {
    const dpr = canvas.width / W; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; const still = () => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.drawImage(shot, 0, 0, W, H); paintCut(); }; if (hud.cut?.shot && hud.cut.t < CUTIN.GO) return still(); // 컷인 동안은 멈춘 한 장만 깖
    c.fillStyle = '#0c1208'; c.fillRect(0, 0, W, H);
    const z = cam.z * (1 + cam.punch), sh = cam.shake, vx = W / 2 / z, vy = H / 2 / z, cx = clamp(cam.x + rnd(-sh, sh), vx, W - vx), cy = clamp(cam.y + rnd(-sh, sh), vy, H - vy); c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.rotate(calm ? 0 : rnd(-sh, sh) * .0004); c.translate(-cx, -cy);
    const bg = art[stageSrc(stage, o.star)]; if (bg) c.drawImage(bg, -4, -4, W + 8, H + 8);
    if (lord) lord.sky(); else if (o.season != null) seasonSky(c, leafPath, air, { from: o.season, to: o.season, mix: 1 }, now); if (stage === 'moss') for (let i = 0; i < 7; i++) { c.save(); c.translate(1222, 690); c.rotate(-2.6 + i * .36 + Math.sin(now / 1000 + i) * .04); c.translate(26, 0); leafPath(c, 27); c.lineWidth = 4; c.strokeStyle = '#1d2a14'; c.stroke(); c.fillStyle = i % 2 ? '#4f7a35' : '#3f662d'; c.fill(); c.restore(); } // 오른쪽 아래 풀 한 포기
    c.save(); c.globalCompositeOperation = 'lighter'; if (!mood.dark) { c.globalAlpha = .16 + .1 * Math.sin(now / 1500); c.drawImage(glow('#fff2b0'), 480, -170, 520, 560); } if (mood.beat) { const [x, y, s] = mood.beat, p = (now % 2100) / 2100, b = Math.exp(-(((p - .12) / .06) ** 2)) + .65 * Math.exp(-(((p - .32) / .08) ** 2)), z = s * (1 + b * .12); c.globalAlpha = .26 + .34 * b; c.drawImage(glow('#ffbe5c'), x - z / 2, y - z / 2, z, z); } mood.glows.forEach(([col, x, y, s], k) => { c.globalAlpha = .3 + .18 * Math.sin(now / 760 + k * 1.7); c.drawImage(glow(col), x - s / 2, y - s / 2, s, s); }); for (const m of motes) { c.globalAlpha = .35 + .35 * Math.sin(now / 600 + m.p); c.drawImage(glow(mood.mote), m.x + Math.sin(now / 1400 + m.p) * 22, ((m.y + (now / 1000) * m.v * mood.fall) % 560 + 560) % 560 + 90, m.s, m.s); } c.restore();
    if (cam.dim > 0) { c.fillStyle = `rgba(8,10,16,${cam.dim})`; c.fillRect(-50, -50, W + 100, H + 100); }
    const layer = (n) => { for (const f of fxs) if (f.layer === n) { c.save(); f.draw(f.t / f.ms); c.restore(); } };
    cmd.under(); layer('under'); for (const g of ghosts) { const u = g.u; c.save(); place(u, false); c.globalAlpha = .38 * (1 - g.t / g.life); drawSprite(u, silhouette(u, g.sx, g.sy, g.color), 0, 0, u.cw, u.ch); c.restore(); }
    for (const u of [...units, keep].sort((a, b) => a.y - b.y)) if (u === keep) keep.draw(); else { layer(u); drawUnit(u); if (u.isPet || u.boss) cmd.over(u); layer(u.key); } drawLunch(); layer('mid'); for (const p of parts) drawPart(p); layer('over');
    if (hud.in > 0) for (const u of units) if (!u.isPet && !u.boss && u.alpha > .5 && !u.down) { const w = u.elite ? 116 : 86, x = atX(u) - w / 2, y = u.y - u.z - (u.fly || 0) - u.h * u.k - 22; c.save(); c.globalAlpha = hud.in; gauge(x, y, w, 9, u.hpv / u.max, u.hpg / u.max, ['#ffab74', '#cf4326']); if (u.elite) starPath(x - 8, y + 4, 13, '#ff7a45'); c.restore(); }
    if (aimed) cmd.aimed(by[aimed], hud.end === 0);
    for (const u of units) if (lured(u)) { if (u.boss) furyFace(atX(u) + 118, u.y - u.z - u.h * u.k * .9, 25); else furyFace(atX(u) + (u.elite ? 82 : 65), u.y - u.z - (u.fly || 0) - u.h * u.k - 18, 15); }
    for (const u of units) if (!u.down && hud.end === 0) { if (u.blush > .02) charmMark(u); if (u.rime) frostMark(u); if (u.stiff) fearMark(u); }
    for (const p of pops) drawPop(p); c.restore();
    if (cam.lines > 0) { c.save(); c.translate((cam.lx - cx) * z + W / 2, (cam.ly - cy) * z + H / 2); c.fillStyle = '#fff8dc'; for (let i = 0; i < 44; i++) { const a = rnd(0, TAU), d = rnd(300, 420), w = rnd(.004, .016); c.globalAlpha = cam.lines * rnd(.25, .6); c.beginPath(); c.moveTo(Math.cos(a) * d, Math.sin(a) * d); c.lineTo(Math.cos(a - w) * 1500, Math.sin(a - w) * 1500); c.lineTo(Math.cos(a + w) * 1500, Math.sin(a + w) * 1500); c.fill(); } c.restore(); }
    const v = c.createRadialGradient(W / 2, H * .52, 360, W / 2, H * .52, 800); v.addColorStop(0, 'rgba(6,10,4,0)'); v.addColorStop(1, 'rgba(6,10,4,.72)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    if (cam.flash > .01) { c.globalAlpha = cam.flash; c.fillStyle = cam.flashC; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } drawHud(); tip(); if (hud.cut && !hud.cut.shot) { freezeShot(shot, canvas); hud.cut.shot = true; still(); }
  }

  // ── 한 걸음
  function step(ms) {
    if (hud.cut && stepCut(hud.cut, ms)) return; if (hud.mini) stepMini(hud.mini, ms);
    let dt = Math.min(ms, 50) * speed * tempo; if (stopMs > 0) { const s = Math.min(stopMs, dt); stopMs -= s; dt -= s; cam.shake *= .985; }
    if (slowMs > 0) { slowMs -= ms; dt *= .35; } // 급소·마지막 한 방은 잠깐 느리게
    now += dt; const done = []; for (const w of tweens) { w.t += dt; const p = skip ? 1 : clamp(w.t / w.ms, 0, 1); w.fn(w.ease(p)); if (p >= 1) done.push(w); } tweens = tweens.filter((w) => !done.includes(w)); for (const w of done) w.ok();
    const s = dt / 1000, live = (xs) => xs.filter((x) => (x.t += dt) < (x.life || x.ms || 1000) && !x.done?.()); parts = live(parts); fxs = live(fxs); ghosts = live(ghosts); pops = live(pops); if (parts.length > 420) parts.splice(0, parts.length - 420);
    for (const p of parts) { p.vy += p.g * s; const d = Math.exp(-p.drag * s); p.vx *= d; p.vy *= d; p.x += p.vx * s; p.y += p.vy * s; p.rot += p.vr * s; if (p.floor && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -.35; p.vx *= .5; p.vr *= .5; } }
    const f = Math.exp(-dt / 70); cam.shake *= f; if (cam.shake < .3) cam.shake = 0; cam.flash *= Math.exp(-dt / 90); cam.punch *= Math.exp(-dt / 110); for (const u of units) { flex(u, dt); u.blush = clamp((u.blush || 0) + (u.charm ? dt / 260 : -dt / 420), 0, 1); if (u.sly && !u.ice && !u.run && !u.down && u.frame === u.idle && Math.random() < dt / 420) { const X = atX(u), Y = u.y - u.h * u.k * .55; if (u.mock.snd === 'munch') part({ kind: 'leaf', x: X + 14, y: Y, vx: rnd(-20, 50), vy: rnd(-40, 10), g: 260, sway: 12, size: rnd(4, 7), vr: 3, life: 700, color: '#9ed45a' }); else if (u.mock.snd === 'splash') part({ kind: 'dust', x: X + rnd(-24, 24), y: Y - 14, vy: -46, size: rnd(9, 15), life: 1000, color: '#eef8ff' }); } u.flash *= Math.exp(-dt / 80); u.jit = u.jit > .4 ? u.jit * f : 0; u.hud *= Math.exp(-dt / 160); if (u.hpg > u.hpv) u.hpg = Math.max(u.hpv, u.hpg - u.max * s * .55); else u.hpg = u.hpv; }
  }
  function fit() { const r = canvas.getBoundingClientRect(), w = Math.round(Math.min(r.width * devicePixelRatio, 2560)); if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round((w * H) / W); } }
  const due = pacer();
  function loop(ts) { if (dead) return; raf = requestAnimationFrame(loop); if (!due(ts)) return; fit(); step(Math.max(0, ts - last)); last = ts; draw(); }

  // ── 손
  const spot = (ev) => { const r = canvas.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * W, y = ((ev.clientY - r.top) / r.height) * H; if (ended) return 'end'; return hud.in < 1 ? '' : Math.hypot(x - 1152, y - 664) < 36 ? 'speed' : Math.hypot(x - 1226, y - 664) < 36 ? 'skip' : wait && Math.hypot(x - 1078, y - 660) < 42 ? 'auto' : cmd.spot(x, y); };
  const onMove = (ev) => { hud.hover = spot(ev); canvas.style.cursor = hud.hover ? 'pointer' : 'default'; };
  const onDown = (ev) => { const k = spot(ev); hud.press = { [k]: true }; if (k === 'speed') { speed = (speed % 3) + 1; o.onSpeed?.(speed); } if (k === 'skip') { skip = true; cmd.done(null); } if (k === 'auto') auto(); if (k === 'end') onEnd?.(); if (cmd.on && !cmd.press(k) && !k) cmd.cancel(); };
  let easy = false; function auto() { easy = !easy; cue('tap'); if (cmd.on) cmd.done({ auto: true }); } // 알아서: 움직이는 동안 눌러도 다음 물음에서 바로 맡김
  const onUp = () => { hud.press = {}; };
  canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp);
  function stop() { dead = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); removeEventListener('pointerup', onUp); }
  return { play, stop, get shown() { return last > 0; }, skip: () => { if (ended) onEnd?.(); else if (wait) cmd.cancel(); else if (hud.in >= 1) skip = true; } }; // Esc (지휘하는 동안엔 고르던 것만 물림: 실수로 싸움을 통째로 넘기지 않게)
}
