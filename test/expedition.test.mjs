// 🗺️ 보물지도 원정 (0.20.0 샘플): `npm test`
import { PILL, pillOdds, lvCap } from '../public/expedition.js';
import { fareList, farePrize } from '../public/exp-fare.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GUMIHO_STONE_P, PET_SKILLS, Game, CROPS, DECOR, levelNeed, MAP_LV, SPECIALS, SPECIAL_CHANCE } from '../src/game.js';
import { typeLines } from '../public/exp-guide.js';
import { MOUNTS, HEART, HEART_STAR, HEART_GATE, heartK, heartStone, HEART_STAGE, stageOf, BREATH, CHARM, COLDPROOF, EXP_BELL, WARM, WARM_SAY, warmPct, warmRoles, makeDungeon, makeFoes, seatIn, closeSeats, fight, petStats, roleOf, rng, xpNeed, SPECIES_ROLE, EXP_START_LV, EXP_TRAIN_XP_H, EXP_REST_MS, EXP_LAYERS, EXP_STONE, EXP_PLUS_STEP, EXP_PLUS_SAFE, EXP_OVER, plusChance, plusDrop, GIFTS, GIFT, EXP_BEAD, EXP_EGG, LEGENDS, WAKE_FAST, wakeLeft, EXP_GROW, growGain, growSum, growPct, growOdds, gumihoStoneP, skillWith, GRADES, SPECIES_GRADE, rollStar, EXP_GYM_K, EXP_MEAL, EXP_FOOD, mealXp, EXP_LUNCH, lunchMeals, eatLunch, feastBonus, EXP_FEAST, EXP_LUNCH_EAT, EXP_LUNCH_FILL, lunchTurns, EXP_GUIDE, EXP_GIFT_P, TROPHIES, luckChance, luckMax, EXP_PIECES, MAP_TRAITS, rollTrait, rollTheme, THEMES, TRICKS, kidsIn, blows, guideFoes, EXP_BREW, richOf, giftOdds, pieceOdds, beadOdds, recOf, EXP_REC, EXP_WARN, EXP_PIECE_P } from '../public/expedition.js';

const PETS_ALL = [...new Set(DECOR.filter((d) => d.pet && !d.soon).map((d) => d.pet.split('-')[0]))].filter((sp) => !MOUNTS[sp]); // 펫 집에 사는 동물 종 (dog-corgi → dog) · 탈것은 싸우지 않아 뺌
const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-exp-')), 'save.json'));
const maps = (...stars) => stars.map((star, k) => ({ star, seed: 101 + k * 37 })); // 별이 정해진 지도들
// 하트 5개 펫 넷 (곰·코기·검은 고양이·롭이어)
const LUNCH = { carrot: 3000 }; // 끝까지 가고도 남는 도시락
const wide = (g) => { g.state.frontier = { ...g.state.frontier, lake: { open: true, done: 1 }, meadow: { open: true, done: 1 } }; g.state.decor.push({ id: 'spirit-gate', uid: 8100, i: 40, j: 40 }); return g; }; // 개척지를 모두 넓히고 이끼 돌문을 세운 농장 (숲의 심장에 갈 수 있음)
const withParty = () => {
  const g = newGame(); g.state.lifetime.coins = (levelNeed(28) + levelNeed(29)) / 2;
  const homes = [['bear-den', 2], ['doghouse-corgi', 1], ['cat-tower-black', 1], ['rabbit-hutch-lop', 1]];
  homes.forEach(([id], k) => { g.state.decor.push({ id, uid: 8800 + k, i: 30 + k * 3, j: 30 }); g.state.pets[8800 + k] = { love: 150 }; });
  g.state.dig.maps = maps(1, 1); g.state.stock['prem-carrot'] = 99999;
  return g;
};

test('🗺️ 역할: 모든 펫 종이 다섯 역할 중 하나', () => {
  for (const sp of PETS_ALL) assert.ok(SPECIES_ROLE[sp], sp);
  for (const sp in MOUNTS) assert.ok(!SPECIES_ROLE[sp], sp);
});

const withPony = (love = 150) => { const g = withParty(); g.state.decor.push({ id: 'pony-stable', uid: 8810, i: 44, j: 30 }); g.state.pets[8810] = { love }; return g; };
test('🐴 말 타기: 하트 다섯 개면 태워 주고, 펫 넷과 상관없이 식량이 20% 덜 듦', () => {
  const shy = withPony(20); assert.equal(shy.expRide(8810).ok, false, '하트가 모자람'); assert.equal(shy.expView().mounts[0].ok, false);
  const g = withPony(); assert.equal(g.expRide(8800).ok, false, '곰은 못 탐'); assert.ok(g.act({ type: 'expRide', uid: 8810 }).ok); assert.equal(g.expView().ride, 8810);
  assert.ok(!g.expRoster().some((p) => p.pet === 'pony') && !g.expShy().some((p) => p.pet === 'pony'), '싸울 펫 목록엔 안 나옴');
  const trip = (on) => { const q = withPony(); if (on) q.expRide(8810); q.expOpen(1); assert.ok(q.expStart([8800, 8801, 8802, 8803], LUNCH).ok); q.state.exp.seed = 77; assert.equal(q.state.exp.party.length, 4); assert.equal(q.expRide(null).ok, false, '길에서는 못 내림'); const id = q.state.exp.nodes.find((n) => n.L === 0).id; q.state.exp.nodes[id].type = 'battle'; const r = q.expMove(id); return { q, room: r.room, ate: 3000 - lunchMeals(q.state.exp.lunch) }; };
  const a = trip(false), b = trip(true); assert.equal(a.q.expView().run.ride, undefined); assert.equal(b.q.expView().run.ride, 'pony');
  assert.deepEqual(a.room.events.map((e) => [e.a, e.t, e.dmg]), b.room.events.map((e) => [e.a, e.t, e.dmg]), '싸움은 그대로'); assert.equal(b.ate, a.ate * 0.8);
  assert.ok(g.expRide(null).ok); assert.equal(g.expView().ride, undefined);
  g.expRide(8810); g.state.decor = g.state.decor.filter((d) => d.uid !== 8810); assert.equal(g.expView().ride, undefined, '마구간을 치우면 안 탄 것');
});
test('🦄 유니콘: 식량도 20% 덜 들고, 이길 때마다 살아 있는 펫이 모두 조금 회복', () => {
  const trip = (home) => { const g = withParty(); g.state.decor.push({ id: home, uid: 8811, i: 44, j: 30 }); g.state.pets[8811] = { love: 150 }; assert.ok(g.expRide(8811).ok); g.expOpen(1); assert.ok(g.expStart([8800, 8801, 8802, 8803], LUNCH).ok); const e = g.state.exp; e.seed = 77; for (const p of e.party) { p.pet = 'dog-corgi'; p.hp = Math.round(p.max * 0.8); p.atk *= 30; } e.party[3].hp = 0; const id = e.nodes.find((n) => n.L === 0).id; e.nodes[id].type = 'battle'; let r = g.expMove(id); if (r.room.wait) r = g.expOrder(0, { auto: true }); return { e, room: r.room }; };
  const pony = trip('pony-stable'), uni = trip('unicorn-stable'); assert.ok(pony.room.win && uni.room.win); assert.equal(uni.e.ride, 'pony-unicorn');
  assert.equal(lunchMeals(pony.e.lunch), lunchMeals(uni.e.lunch)); assert.ok(!(pony.room.gifts || []).some((x) => x.ride));
  const horn = uni.room.gifts.find((x) => x.ride === 'pony-unicorn'); assert.ok(horn.heal.length);
  uni.e.party.forEach((p, i) => { const was = pony.e.party[i].hp, up = was > 0 ? Math.min(p.max - was, Math.round(p.max * MOUNTS['pony-unicorn'].heal)) : 0; assert.equal(p.hp, was + up); });
});
test('🐴 말 배달: 하루 첫 보통 주문만 보상 2배 · 특급 주문은 그대로고 오늘 몫도 안 씀', () => {
  const g = withPony(); const order = (id, more = {}) => ({ id, from: '카페 주인', items: { carrot: 10 }, coins: 1000, fert: 0, kind: 'coins', expires: Date.now() + 9e6, ...more }), pay = (id) => { const was = g.state.coins, r = g.deliverOrder(id); assert.ok(r.ok, r.error); return [g.state.coins - was, r.horse]; };
  g.state.stock.carrot = 999; g.state.orders = [order(1, { special: true }), order(2), order(3), order(4)]; const mult = (id) => g.view().orders.find((o) => o.id === id); assert.equal(mult(1).horse, undefined); assert.equal(mult(2).horse, 2);
  assert.equal(pay(1)[1], undefined); assert.equal(mult(2).horse, 2, '특급 주문은 오늘 몫을 안 씀'); const base = Math.round(1000 * (mult(2).mult / 2));
  assert.deepEqual(pay(2), [base * 2, 2]); assert.equal(mult(3).horse, undefined); assert.equal(pay(3)[1], undefined);
  g.state.rideDay = '2000-01-01'; assert.equal(pay(4)[1], 2, '다음 날 다시');
});

test('🗺️ 갈림길 지도: 모든 방에 갈 수 있고 마지막은 보스 하나 · 같은 seed 면 같은 지도', () => {
  for (let seed = 1; seed < 40; seed++) {
    const d = makeDungeon(seed, 1), reach = new Set(d.nodes.filter((n) => n.L === 0).map((n) => n.id));
    for (const n of [...d.nodes].sort((a, b) => a.L - b.L)) if (reach.has(n.id)) n.next.forEach((x) => reach.add(x));
    assert.equal(reach.size, d.nodes.length, `seed ${seed}`);
    assert.deepEqual(d.nodes.filter((n) => n.type === 'boss').map((n) => n.L), [EXP_LAYERS]);
    assert.equal(d.nodes.filter((n) => n.hidden).length, 3, '층마다 숨은 방 하나');
  }
  assert.deepEqual(makeDungeon(7, 2), makeDungeon(7, 2));
});

test('🗺️ 자동 전투: 같은 난수면 같은 결과 · 이긴 쪽만 남음', () => {
  const team = () => ['bear', 'dog-corgi', 'cat-black', 'rabbit-lop'].map((p, k) => { const s = petStats(p, 8); return { key: `p${k}`, pet: p, role: roleOf(p), ...s, max: s.hp, front: k < 2 }; });
  const a = team(), b = team(), fa = makeFoes('moss', 1, 3, 'battle', rng(5)), fb = makeFoes('moss', 1, 3, 'battle', rng(5));
  const x = fight(a, fa, rng(9)), y = fight(b, fb, rng(9));
  assert.deepEqual(x, y);
  assert.ok(x.win ? fa.every((f) => f.hp === 0) : a.every((p) => p.hp === 0));
});

test('👑 보스전은 길게 끌지 않음: 어울리는 레벨에서 가운데 값이 50번 안쪽', () => {
  for (const [star, lv, plus] of [[1, 19, 0], [2, 26, 3], [3, 30, 10]]) {
    const n = [];
    for (let seed = 1; seed <= 200; seed++) {
      const team = ['bear', 'dog-corgi', 'cat-black', 'rabbit-lop'].map((p, k) => { const s = petStats(p, lv, plus); return { key: `p${k}`, pet: p, role: roleOf(p), ...s, max: s.hp, front: k < 2 }; });
      n.push(fight(team, makeFoes('moss', star, EXP_LAYERS, 'boss', rng(seed)), rng(seed + 999)).events.length);
    }
    assert.ok(n.sort((x, y) => x - y)[100] <= 50, `★${star} Lv.${lv}: ${n[100]}번`);
  }
});

test('🗺️ 원정: 지도 펼치기 → 원정대 → 방 고르기 → 물러나면 보물 다 · 경험치', () => {
  const g = withParty();
  assert.equal(g.expStart([8800], LUNCH).ok, false, '펼친 지도가 없음');
  assert.ok(g.expOpen().ok); assert.equal(g.state.dig.maps.length, 1); assert.equal(g.state.exp.star, 1);
  const roster = g.view().expedition.roster; assert.equal(roster.length, 4); assert.ok(roster.every((p) => p.lv === EXP_START_LV));
  assert.equal(g.expStart([9999], LUNCH).ok, false);
  assert.ok(g.expStart([8800, 8801, 8802, 8803], LUNCH).ok);
  const v = g.view().expedition.run; assert.equal(v.phase, 'run'); assert.ok(v.next.length >= 2);
  assert.equal(g.expMove(9999).ok, false, '못 가는 방');
  const r = g.expMove(v.next[0]); assert.ok(r.ok); assert.equal(r.room.type, 'battle'); assert.ok(r.room.events.length > 0);
  const coins = g.state.coins, loot = g.state.exp.loot.coins;
  if (g.state.exp.phase === 'run') {
    const out = g.expRetreat(); assert.equal(out.result.how, 'retreat');
    assert.equal(g.state.coins - coins, loot, '물러나면 모은 것 전부');
    assert.ok(g.state.pets[8800].xp > 0 || g.state.pets[8800].lv > EXP_START_LV, '경험치');
  }
  assert.ok(g.expClose().ok); assert.equal(g.state.exp, null);
});

test('🗺️ 전멸: 모은 보물의 1/3 · 쓰러진 펫은 1시간 쉬고 그동안 못 감', () => {
  const g = withParty(); g.state.dig.maps = maps(2); g.expOpen(2);
  assert.equal(g.state.exp.star, 2);
  for (const p of [8800, 8801, 8802, 8803]) g.state.pets[p].lv = 1;
  g.expStart([8800, 8801, 8802, 8803], LUNCH);
  g.state.exp.loot.coins = 900;
  let out;
  for (let k = 0; k < 40 && g.state.exp.phase === 'run'; k++) {
    if (g.state.exp.event) { g.expEvent('leave'); continue; }
    out = g.expMove(g.view().expedition.run.next[0]);
  }
  assert.equal(g.state.exp.result.how, 'wipe', 'Lv.1 로 ★2 는 못 깸');
  assert.ok(g.state.exp.result.coins >= 300 && g.state.exp.result.coins < 900 + 1e9);
  const now = Date.now();
  assert.ok(g.view().expedition.roster.every((p) => p.rest > EXP_REST_MS - 60_000));
  g.expClose(); g.state.dig.maps = maps(1); g.expOpen(1);
  assert.equal(g.expStart([8800], LUNCH).ok, false, '쉬는 펫');
});

test('🏋️ 훈련: Claude 가 일하는 동안만 하트 5개 펫에게 경험치', () => {
  const g = withParty(); g.state.pets[8803].love = 100; g.state.petsSeen = {}; // 하트 4개 · 하트 5개를 찍은 적 없음
  g.state.lastActivity = 0; g.advanceTraining(3600, true);
  assert.ok(!g.state.pets[8800].xp, '일 안 하면 안 오름');
  g.state.lastActivity = Date.now(); g.advanceTraining(3600, true);
  assert.equal(Math.round(g.state.pets[8800].xp + (g.state.pets[8800].lv > EXP_START_LV ? xpNeed(EXP_START_LV) : 0)), EXP_TRAIN_XP_H);
  assert.ok(!g.state.pets[8803].xp, '하트 4개는 아직');
  g.advanceTraining(3600 * 3, true); assert.ok(g.state.pets[8800].lv > EXP_START_LV, '레벨 오름');
});

test('🗺️ 지도를 펼치고 원정대 없이 닫으면 지도를 돌려줌', () => {
  const g = withParty(); g.expOpen(); assert.equal(g.state.dig.maps.length, 1);
  g.expClose(); assert.equal(g.state.dig.maps.length, 2);
});

test('🗺️ 하트 5개를 한 번 찍은 펫은 애정이 조금 줄어도 원정대에 남음', () => {
  const g = withParty(); g.state.petsSeen = {};
  assert.equal(g.expRoster().length, 4);
  g.state.pets[8800].love = 140; // 돌보지 않아 하트 4개로
  assert.equal(g.expRoster().length, 4);
  g.state.pets[8801].love = 140; delete g.state.pets[8801].five;
  assert.equal(g.expRoster().length, 3, '한 번도 안 찍었으면 빠짐');
});

test('🗺️ 지도의 별은 캐는 순간 정해짐 · 가진 지도 가운데 골라 펼침 · 접거나 바꿔 펴도 그대로', () => {
  const g = withParty(); g.state.dig.maps = [];
  assert.equal(g.addMap(() => 0.1).star, 1); assert.equal(g.addMap(() => 0.99).star, 3, '처음에도 어려운 지도가 드물게'); g.addMap(() => 0.85);
  const share = (best) => { g.state.expBest = best; const n = [0, 0, 0]; const r = rng(5); for (let k = 0; k < 2000; k++) n[rollStar(best, r) - 1]++; return n; };
  const top = [0, 1, 2, 3].map((b) => share(b)[2]); assert.ok(share(0)[0] > 1500); assert.ok(top.every((x, i) => !i || x > top[i - 1]), '강해지면 어려운 지도가 더 나옴'); assert.ok(top[3] < 500, '★3 은 끝까지 드물게');
  assert.deepEqual(g.view().expedition.mapStars, [1, 1, 1]); assert.deepEqual(g.view().dig.maps, [1, 1, 1]);
  const seed3 = g.state.dig.maps.find((m) => m.star === 3).seed;
  assert.ok(g.act({ type: 'expOpen', star: 3 }).ok); assert.equal(g.state.exp.star, 3); assert.equal(g.state.exp.seed, seed3);
  assert.ok(g.act({ type: 'expOpen', star: 1 }).ok, '떠나기 전엔 다른 지도로 바꿔 펼 수 있음'); assert.equal(g.state.exp.star, 1); assert.deepEqual(g.mapStars, [0, 1, 1]);
  assert.equal(g.act({ type: 'expOpen', star: 1 }).ok, false, '없는 별은 못 펼침'); assert.equal(g.state.exp.star, 1);
  g.expClose(); g.act({ type: 'expOpen', star: 3 }); assert.equal(g.state.exp.seed, seed3, '접었다 펴도 같은 지도');
  g.expStart([8800], LUNCH); assert.equal(g.act({ type: 'expOpen', star: 1 }).ok, false, '떠난 뒤엔 못 바꿈');
  assert.deepEqual(g.mapStars, [1, 1, 0]);
});

test('🗺️ 안 고르면 해 볼 만한 가장 어려운 지도 · 장수만 세던 예전 저장도 지도로 바뀜 · 보스가 떨군 지도에도 별', () => {
  const g = withParty(); g.state.dig.maps = maps(3, 2, 1); g.expOpen(); assert.equal(g.state.exp.star, 1, '약하면 가장 쉬운 것'); g.expClose();
  for (const p of [8800, 8801, 8802, 8803]) Object.assign(g.state.pets[p], { lv: 27, plus: 3 }); g.expOpen(); assert.equal(g.state.exp.star, 2); g.expClose();
  g.state.dig.maps = 3; g.state.dig.rolled = { star: 2, seed: 7 }; assert.equal(g.mapBag.length, 3); assert.deepEqual(g.mapBag[0], { star: 2, seed: 7 }); assert.equal(g.state.dig.rolled, undefined);
  g.state.dig.maps = maps(1); g.expOpen(1); g.expStart([8800], LUNCH); g.state.exp.loot.maps = 1; g.expFinish('clear'); assert.equal(g.state.exp.result.mapStars.length, 1); assert.equal(g.state.dig.maps.length, 1);
});

test('💎 원석: 방마다 별만큼 모이고 물러나면 전부, 전멸이면 1/3', () => {
  const g = withParty(); for (const p of [8800, 8801, 8802, 8803]) g.state.pets[p].lv = 25; g.expOpen(1); g.expStart([8800, 8801, 8802, 8803], LUNCH);
  const r = g.expMove(g.view().expedition.run.next[0]);
  assert.ok(r.room.win); assert.equal(r.room.stone, EXP_STONE.battle); assert.equal(g.state.exp.loot.stone, EXP_STONE.battle);
  g.state.exp.loot.stone = 10; g.expRetreat(); assert.equal(g.state.expBag.stone, 10);
  g.expClose(); g.state.dig.maps = maps(1); g.expOpen(1); g.expStart([8800], LUNCH); delete g.state.exp.loot.stone; // 예전에 떠난 원정엔 이 칸이 없음
  assert.ok(g.expRetreat().ok); assert.equal(g.state.expBag.stone, 10);
  g.expClose(); g.state.dig.maps = maps(1); g.expOpen(1); g.expStart([8800], LUNCH); g.state.exp.loot.stone = 10; g.expFinish('wipe'); assert.equal(g.state.expBag.stone, 13);
});

test('🧪 강화: 원석 5개로 강화제 · 단계마다 정해진 특등급 작물 · 능력치가 오름', () => {
  const g = withParty(), b = () => g.view().expedition.bag, st = g.state.stock; delete st['prem-carrot'];
  assert.equal(g.expBrew().ok, false, '원석 없음'); g.state.expBag = { stone: 7 }; assert.ok(g.expBrew().ok); assert.equal(b().stone, 2); assert.equal(b().potion, 1);
  st['prem-pineapple'] = 9000; st.carrot = 9000; assert.equal(g.expEnhance(8800).ok, false, '당근이 있어야'); assert.equal(b().potion, 1, '모자라면 아무것도 안 씀');
  st['prem-carrot'] = 5001; const at = () => g.expRoster().find((p) => p.uid === 8800), was = at(); assert.equal(was.chance, 1);
  assert.ok(g.expEnhance(8800, () => 0.999).win, '+3 까지는 반드시 성공'); assert.equal(at().plus, 1); assert.ok(at().hp > was.hp && at().atk > was.atk && at().power > was.power); assert.equal(st['prem-carrot'], 1); assert.equal(st.carrot, 9000, '보통 작물은 안 씀');
  assert.equal(b().potion, 0); assert.equal(g.expEnhance(8800).ok, false, '강화제 없음'); assert.equal(g.expEnhance(9999).ok, false);
  g.state.expBag.potion = 99; for (const id of Object.keys(b().prem)) st[`prem-${id}`] = 9000; for (let k = 2; k <= EXP_PLUS_SAFE; k++) assert.ok(g.expEnhance(8800, () => 0).win);
  assert.equal(b().potion, 99 - EXP_PLUS_STEP.slice(1).reduce((a, k) => a + k.potion, 0)); assert.equal(st['prem-grape'], 9000 - 125 - 40, '+10 은 아홉 가지 모두');
});

test('🧪 강화 실패: 재료만 사라지고 단계는 그대로 · 성공률이 올라 언젠가 반드시 · 평균 소모가 표대로', () => {
  const g = withParty(), st = g.state.stock, at = () => g.expRoster().find((p) => p.uid === 8800); g.state.expBag = { stone: 0, potion: 1e6 }; for (const id of Object.keys(g.view().expedition.bag.prem)) st[`prem-${id}`] = 1e9;
  g.state.pets[8800].plus = 7; const seen = []; for (let k = 0; k < 4; k++) { seen.push(at().chance); const r = g.expEnhance(8800, () => 0.95); assert.equal(r.win, k === 3); if (k < 3) assert.equal(at().plus, 7); }
  assert.deepEqual(seen, [0.3, 0.6, 0.9, 1]); assert.equal(at().plus, 8); assert.equal(at().chance, 0.25, '다음 단계는 처음부터');
  const want = [5000, 3000, 1800, 1000, 600, 400, 300, 250, 200, 100], r = rng(11); let pots = 0;
  want.forEach((w, plus) => { const p = g.state.pets[8800], id = `prem-${EXP_PLUS_STEP[plus].crop || 'grape'}`, a = st[id], q = g.state.expBag.potion; for (let k = 0; k < 4000; k++) { p.plus = plus; delete p.fails; while (p.plus === plus) g.expEnhance(8800, r); } const avg = (a - st[id]) / 4000; pots += (q - g.state.expBag.potion) / 4000; assert.ok(Math.abs(avg / w - 1) < 0.04, `+${plus + 1}: ${avg} ≈ ${w}`); });
  assert.ok(Math.abs(pots - 55) < 1.5, `강화제 평균 ${pots}`);
});

test('🧪 +10 위로 끝없이: 성공률이 점점 낮아지고 실패하면 한 단계 내려갈 수 있음 · +10 아래로는 +9 까지만', () => {
  const g = withParty(), st = g.state.stock, p = g.state.pets[8800], at = () => g.expRoster().find((q) => q.uid === 8800), seq = (...v) => () => v.shift(); g.state.expBag = { stone: 0, potion: 1e6 }; for (const id of Object.keys(g.view().expedition.bag.prem)) st[`prem-${id}`] = 1e9;
  p.plus = 10; const was = st['prem-carrot'], hp = at().hp; assert.equal(at().chance, EXP_OVER.p); let r = g.expEnhance(8800, seq(0)); assert.ok(r.win); assert.equal(at().plus, 11); assert.ok(at().hp > hp); assert.equal(was - st['prem-carrot'], 40, '드는 것은 +10 때와 같음');
  const c11 = at().chance; r = g.expEnhance(8800, seq(0.99, 0.99)); assert.deepEqual([r.win, r.drop, at().plus, at().chance], [false, false, 11, c11], '그대로 · 성공률은 쌓이지 않음');
  r = g.expEnhance(8800, seq(0.99, 0)); assert.deepEqual([r.drop, r.plus, at().plus], [true, 10, 10]); r = g.expEnhance(8800, seq(0.99, 0)); assert.equal(at().plus, 9, '+10 에서도 내려감'); assert.equal(at().chance, 0.2); r = g.expEnhance(8800, seq(0.99, 0)); assert.equal(at().plus, 9, '+9 아래로는 안 내려감'); assert.equal(at().chance, 0.4);
  for (let k = 10; k < 40; k++) { assert.ok(plusChance(k + 1) <= plusChance(k)); assert.ok(plusChance(k) >= EXP_OVER.min); assert.ok(plusDrop(k + 1) >= plusDrop(k)); } assert.equal(plusDrop(9), 0); p.plus = 57; delete p.fails; assert.ok(g.expEnhance(8800, seq(0)).win); assert.equal(at().plus, 58, '끝이 없음');
});

test('⚔️ 싸움에 턴 제한이 없음: 오래 걸려도 어느 한쪽이 쓰러질 때까지', () => {
  let long = 0; for (let s = 1; s <= 80; s++) {
    const party = ['rabbit-lop', 'deer', 'panda', 'turtle'].map((pet, i) => { const st = petStats(pet, 16, 2); return { key: `p${i}`, pet, role: roleOf(pet), ...st, max: st.hp, front: i > 1 }; }), foes = [0, 1, 2].map((i) => ({ id: 'slime', key: `e${i}`, hp: 2500, max: 2500, atk: 14, agi: 12 }));
    const out = fight(party, foes, rng(s)), up = (xs) => xs.some((x) => x.hp > 0); assert.notEqual(up(party), up(foes), '둘 다 남은 채로 끝나지 않음'); assert.equal(out.win, up(party)); if (out.events.length > 30 * 7) long++;
  }
  assert.ok(long > 0, '30턴을 넘기는 싸움도 끝까지 감');
});

// ── 🎁 고유 재주
const duel = (pet, foe, seed, over = {}) => { const s = petStats(pet, 12), p = { key: 'p0', pet, role: roleOf(pet), ...s, max: s.hp, front: true, ...over }, f = { id: 'slime', key: 'e0', hp: 400, max: 400, atk: 20, agi: 5, ...foe }; return { p, f, out: fight([p], [f], rng(seed)) }; };
const seen = (pet, foe, over) => { for (let s = 1; s < 60; s++) { const d = duel(pet, foe, s, over), e = [...d.out.open, ...d.out.events.flatMap((x) => x.fx || [])].find((x) => x.id === pet.split('-')[0]); if (e) return { ...d, e }; } return null; };

test('🎁 고유 재주: 모든 펫 종에 하나씩 · 이름이 겹치지 않음', () => {
  for (const sp of PETS_ALL) assert.ok(GIFTS[sp]?.name && GIFTS[sp].say, sp);
  assert.equal(new Set(Object.values(GIFTS).map((g) => g.name)).size, Object.keys(GIFTS).length);
});

test('🎁 싸움 재주: 울컥·얼음 발·대나무·퉤·등딱지·두 팔 번쩍·미끄럼·가시·노래가 사건에 적히고 체력이 맞음', () => {
  for (const pet of ['bear', 'polarbear', 'panda', 'alpaca', 'turtle', 'redpanda', 'hedgehog', 'parrot']) assert.ok(seen(pet), pet);
  for (const pet of ['bear', 'panda', 'hedgehog', 'polarbear']) for (let s = 1; s < 30; s++) { // 화면이 사건만 더해도 서버의 끝 체력과 같아야 함
    const { p, f, out } = duel(pet, {}, s), hp = { p0: p.max, e0: 400 }; for (const e of out.events) for (const x of [e, ...(e.fx || [])]) hp[x.t] = Math.max(0, hp[x.t] + (x.heal || 0) - (x.dmg || 0));
    assert.deepEqual(hp, { p0: p.hp, e0: f.hp }, `${pet} ${s}`);
  }
  const scared = duel('redpanda', {}, 3).out.events.filter((e) => e.a === 'e0'); assert.equal(scared[0].skip, 'scare'); assert.ok(!scared.slice(1).some((e) => e.skip));
  const s = petStats('penguin', 20), pen = { key: 'p0', pet: 'penguin', role: 'striker', ...s, max: s.hp, front: true }, foes = [0, 1].map((i) => ({ id: 'slime', key: `e${i}`, hp: 5, max: 5, atk: 1, agi: 1 }));
  const ev = fight([pen], foes, rng(4)).events, k = ev.findIndex((e) => e.ko); assert.equal(ev[k].fx[0].id, 'penguin'); assert.equal(ev[k + 1].a, 'p0', '이어서 한 번 더');
});

test('🎁 방 재주: 너구리·수달·토끼·여우·햄스터·카피바라·사슴·부엉이', () => {
  const at = (type, pets, over = {}) => { // 그 재주만 보게 방 하나짜리 원정
    const g = withParty(); g.state.exp = { phase: 'run', star: 2, theme: 'moss', seed: 11, step: 0, pos: null, path: [], xp: 0, event: null, result: null, loot: { coins: 0, maps: 0, stone: 0 },
      nodes: [0, 1, 2, 3, 4].map((L) => ({ id: L, L, k: 0, n: 1, type: L ? 'spring' : type, next: L < 4 ? [L + 1] : [], hidden: false })),
      party: pets.map((pet, k) => ({ key: `p${k}`, uid: 8800 + k, pet, name: pet, role: roleOf(pet), hp: 500, max: 1000, atk: 900, agi: 50, front: k < 2, ...(over[k] || {}) })) };
    return g;
  };
  const go = (g) => g.expMove(0).room, ids = (r) => (r.gifts || []).map((x) => x.id);
  for (let seed = 1; seed < 30; seed++) { const g = at('trap', ['raccoon']); g.state.exp.seed = seed; const r = go(g); assert.ok(r.disarm); assert.equal(g.state.exp.loot.stone, 2); }
  let g = at('chest', ['otter']), r = go(g); assert.deepEqual(ids(r), ['otter']); assert.equal(g.state.exp.loot.stone, EXP_STONE.chest * 2 + 2);
  assert.equal(go(at('spring', ['rabbit-lop'])).heal[0].heal, 500); assert.equal(go(at('spring', ['bear'])).heal[0].heal, 400);
  const plain = go(at('chest', ['bear'])).coins; assert.ok(Math.abs(go(at('chest', ['hamster'])).coins / plain - GIFT.hamster) < 0.01);
  const lucky = (pet) => { let n = 0; for (let seed = 1; seed <= 200; seed++) { const x = at('event', [pet]); x.state.exp.seed = seed; go(x); if (x.expEvent('open').room.coins) n++; } return n; }; assert.ok(lucky('fox') > lucky('bear') + 30);
  g = at('chest', ['capybara']); r = go(g); assert.deepEqual(ids(r), ['capybara']); assert.equal(g.state.exp.party[0].hp, 500 + 1000 * GIFT.capybara);
  g = at('battle', ['deer', 'bear']); r = go(g); assert.ok(r.win && ids(r).includes('deer'));
  const far = (pet) => at('chest', [pet]).expView().run.nodes.filter((n) => n.type !== '?').length; assert.deepEqual([far('bear'), far('tit'), far('owl')], [1, 2, 3]);
});

test('🎁 은빛 수사슴: 싸우다 쓰러진 친구를 한 번 일으킴 · 한 원정에 한 번', () => {
  const mk = (pet, k, hp) => { const s = petStats(pet, 12); return { key: `p${k}`, pet, role: roleOf(pet), ...s, hp, max: 200, front: k === 0 }; };
  const go = (opt) => { const party = [mk('fox', 0, 1), mk('stag', 1, 200)], foe = { id: 'slime', key: 'e0', hp: 900, max: 900, atk: 60, agi: 99 }; const o = fight(party, [foe], rng(2), opt); return { ...o, ups: o.events.flatMap((e) => (e.fx || []).filter((x) => x.up)) }; };
  const a = go(); assert.equal(a.ups.length, 1); assert.equal(a.ups[0].heal, 200 * GIFT.stag); assert.equal(a.ups[0].t, 'p0'); assert.ok(a.revived);
  assert.equal(go({ revive: false }).ups.length, 0);
});

test('🏅 등급: 모든 펫 종에 하나 · 높을수록 조금 세지만 가장 큰 차이가 10% 안', () => {
  const ks = Object.values(GRADES).map((g) => g.k); assert.deepEqual(ks, [...ks].sort((a, b) => a - b)); assert.ok(ks.at(-1) / ks[0] <= 1.1);
  for (const sp of PETS_ALL) assert.ok(SPECIES_GRADE[sp], sp);
});

test('🔥 어려움: 갓 하트 5개인 펫으로는 ★1 도 못 깨고, 다 키운 보통 팀도 ★3 은 절반 아래', () => {
  const g = withParty(), rate = (pets, lv, plus, star) => { let w = 0; for (let seed = 1; seed <= 100; seed++) {
    g.state.exp = { phase: 'run', star, theme: 'moss', seed: seed * 7717, step: 0, nodes: makeDungeon(seed * 7717, star).nodes, pos: null, path: [], loot: { coins: 0, maps: 0, stone: 0 }, xp: 0, event: null, result: null,
      party: pets.map((pet, k) => { const s = petStats(pet, lv, plus); return { key: `p${k}`, uid: -1 - k, pet, name: pet, role: roleOf(pet), lv, ...s, max: s.hp, front: k < 2 }; }) };
    while (g.state.exp.phase === 'run') { if (g.state.exp.event) g.expEvent('leave'); else g.expMove(g.expNext(g.state.exp)[0]); }
    if (g.state.exp.result.how === 'clear') w++;
  } return w; };
  assert.equal(rate(['bear', 'dog-corgi', 'cat-black', 'rabbit-lop'], EXP_START_LV, 0, 1), 0);
  assert.ok(rate(['panda', 'redpanda', 'raccoon', 'deer'], 30, 10, 3) < 50);
  assert.ok(rate(['panda', 'redpanda', 'raccoon', 'deer'], 26, 3, 1) > 80, '키우면 ★1 은 넉넉히');
});

test('🏋️ 훈련 자리: 넷까지 · 세워 두면 더 빨리 큼 · 집을 치우면 빠짐', () => {
  const g = withParty(); g.state.decor.push({ id: 'rabbit-hutch-lop', uid: 8804, i: 44, j: 30 }); g.state.pets[8804] = { love: 150 };
  assert.equal(g.act({ type: 'expTrain', uid: 9999 }).ok, false); for (const u of [8800, 8801, 8802, 8803]) assert.ok(g.act({ type: 'expTrain', uid: u }).on);
  assert.equal(g.act({ type: 'expTrain', uid: 8804 }).ok, false, '꽉 참'); assert.equal(g.act({ type: 'expTrain', uid: 8803 }).on, false, '다시 누르면 내려옴');
  Object.defineProperty(g, 'boosted', { get: () => true }); g.advanceTraining(600, true);
  assert.equal(Math.round(g.state.pets[8804].xp), EXP_TRAIN_XP_H / 6); assert.equal(Math.round(g.state.pets[8800].xp), EXP_TRAIN_XP_H / 6 * EXP_GYM_K);
  g.state.decor = g.state.decor.filter((d) => d.uid !== 8800); assert.deepEqual(g.view().expedition.gym, ['8801', '8802']);
});

test('🍚 특훈 먹이: 훈련 자리의 펫만 · 동물마다 좋아하는 것 · 하루 끼니 수 · 특등급은 안 씀 · 날이 바뀌면 다시', () => {
  const g = withParty(), day = new Date(2026, 5, 1, 12).getTime(), st = g.state.stock = { strawberry: 35 * 4, carrot: 9000, milk: 20, 'prem-strawberry': 90 };
  assert.equal(g.expMeal(8800, day).ok, false, '자리에 없음'); for (const u of [8800, 8801, 8802]) g.expTrain(u);
  const r = g.expMeal(8800, day); assert.ok(r.ok); assert.equal(r.xp, mealXp(EXP_START_LV)); assert.equal(r.food, 'strawberry', '곰은 딸기'); assert.equal(st.strawberry, 35 * 3);
  assert.equal(g.expMeal(8801, day).food, 'carrot'); assert.equal(st.carrot, 8800); assert.equal(g.expMeal(8802, day).food, 'milk'); assert.equal(st.milk, undefined); assert.equal(g.expMeal(8802, day).ok, false, '우유가 모자람 (당근으로 대신하지 않음)');
  for (let k = 1; k < EXP_MEAL.day; k++) assert.ok(g.expMeal(8800, day).ok); assert.equal(g.expMeal(8800, day).ok, false, '배부름');
  assert.ok(g.expMeal(8800, day + 864e5).ok, '다음 날'); assert.equal(g.expMeal(8800, day + 864e5).ok, false, '딸기가 모자람'); assert.equal(st['prem-strawberry'], 90);
});

test('🍚 먹이: 모든 동물에게 있고 등급이 높을수록 한 끼 값이 비쌈 · 강아지에게 포도를 주지 않음', () => {
  const sell = Object.fromEntries(CROPS.map((c) => [c.id, c.sell])); sell.milk = 150; const cost = {};
  for (const sp of PETS_ALL) { const f = EXP_FOOD[sp]; assert.ok(f, sp); const [id, n] = f[2] || f; assert.ok(sell[id], id); (cost[SPECIES_GRADE[sp]] ||= []).push(sell[id] * n); }
  const order = Object.keys(GRADES).filter((k) => cost[k]); for (let k = 1; k < order.length; k++) assert.ok(Math.min(...cost[order[k]]) > Math.max(...cost[order[k - 1]]) * 2, order[k]); assert.notEqual(EXP_FOOD.dog[0], 'grape');
});

test('🐟 먹이통: 얼음 낚시로 낚은 물고기가 모임 (잡동사니는 빼고) · 수달·펭귄이 먹고 없으면 블루베리', () => {
  const g = newGame(), now = Date.UTC(2026, 0, 10, 3); g.state.decor.push({ id: 'ice-fishing', uid: 7, i: 40, j: 40 });
  assert.ok(g.fishCatch('smelt', now).ok); assert.equal(g.state.expBag.fish, 1); g.fishCatch('boot', now); assert.equal(g.state.expBag.fish, 1, '장화는 못 먹음');
  assert.deepEqual(g.foodOf('otter'), { id: 'fish', n: 1, have: 1 }); g.state.expBag.fish = 0; g.state.stock.blueberry = 50; assert.deepEqual(g.foodOf('penguin'), { id: 'blueberry', n: 40, have: 50 });
});

test('🗺️ 지면 얼마나 아까웠는지 알려 줌', () => {
  const g = withParty(); g.state.dig.maps = maps(3); g.expOpen(3); g.expStart([8800], LUNCH); let r; for (let k = 0; k < 14 && g.state.exp.phase === 'run'; k++) { if (g.state.exp.event) { g.expEvent('leave'); continue; } r = g.expMove(g.expNext(g.state.exp)[0]); }
  const n = g.view().expedition.run.result; assert.equal(n.how, 'wipe'); assert.ok(n.near.left >= 1 && n.near.left <= 100); assert.equal(n.near.boss, false); assert.ok(n.near.steps > 0);
});

test('🧺 도시락: 특등급 작물을 담아 떠남 · 빈 바구니나 없는 작물로는 못 떠남 · 물러나면 남은 걸 돌려받음', () => {
  const g = withParty(); g.state.stock['prem-carrot'] = 50; g.state.stock['prem-pineapple'] = 4; g.expOpen(1);
  assert.equal(g.expStart([8800]).ok, false, '빈 바구니'); assert.equal(g.expStart([8800], { carrot: 51 }).ok, false, '모자람'); assert.equal(g.expStart([8800], { carrot: -5, gold: 9 }).ok, false); assert.equal(g.state.stock['prem-carrot'], 50);
  assert.ok(g.act({ type: 'expStart', party: [8800], lunch: { carrot: 30, pineapple: 2 } }).ok); assert.equal(g.state.stock['prem-carrot'], 20); assert.equal(g.state.stock['prem-pineapple'], 2);
  assert.deepEqual(g.view().expedition.run.lunch, { items: { carrot: 30, pineapple: 2 }, meals: 30 + 2 * EXP_LUNCH.pineapple });
  g.expRetreat(); assert.equal(g.state.stock['prem-carrot'], 50); assert.equal(g.state.stock['prem-pineapple'], 4); assert.deepEqual(g.view().expedition.run.result.lunch, { carrot: 30, pineapple: 2 });
});
test('🧺 도시락은 싼 작물부터 먹고, 먹다 만 작물은 다음에 이어 먹음', () => {
  const l = { items: { carrot: 3, strawberry: 2 }, open: 0 }; assert.equal(lunchMeals(l), 13);
  eatLunch(l, 4); assert.deepEqual(l, { items: { strawberry: 1 }, open: 4 }); eatLunch(l, 3); assert.deepEqual(l, { items: { strawberry: 1 }, open: 1 }); eatLunch(l, 6); assert.deepEqual(l, { items: {}, open: 0 }); assert.equal(lunchMeals(l), 0);
  const keys = Object.values(EXP_LUNCH); assert.deepEqual(keys, [...keys].sort((a, b) => a - b), '비싼 작물일수록 든든함');
});
test('🧺 펫은 제 차례마다 먹음 · 별이 높을수록 많이 · 모자라면 있는 만큼만 먹고 움직임 · 다 떨어지면 배고파서 쉬고, 적은 그대로 때려 끝이 남', () => {
  const pet = (k) => ({ key: k, pet: 'bear', role: 'guard', hp: 400, max: 400, atk: 20, agi: 10, front: true }), foe = () => ({ key: 'e0', id: 'x', hp: 900, max: 900, atk: 30, agi: 10 });
  const party = [pet('p0'), pet('p1')], out = fight(party, [foe()], rng(5), { food: 6 }), mine = out.events.filter((e) => e.a !== 'e0');
  assert.deepEqual(mine.slice(0, 6).map((e) => e.food), [5, 4, 3, 2, 1, 0]); assert.ok(mine.length > 6 && mine.slice(6).every((e) => e.skip === 'hungry')); assert.equal(out.food, 0); assert.equal(out.win, false);
  const big = fight([pet('p0'), pet('p1')], [foe()], rng(5), { food: 25, eat: 10 }).events.filter((e) => e.a !== 'e0'); assert.deepEqual(big.slice(0, 3).map((e) => e.food), [15, 5, 0]); assert.equal(big[3].skip, 'hungry');
  assert.ok(EXP_LUNCH_EAT[1] < EXP_LUNCH_EAT[2] && EXP_LUNCH_EAT[2] < EXP_LUNCH_EAT[3]); assert.equal(lunchTurns(5600, 4, 1), EXP_LUNCH_FILL[1]); assert.equal(lunchTurns(16800, 4, 3), EXP_LUNCH_FILL[3]);
  const free = fight([pet('p0'), pet('p1')], [foe()], rng(5)); assert.ok(free.events.every((e) => e.skip !== 'hungry' && e.food === undefined)); // 바구니가 생기기 전에 떠난 원정
});
test('🧺 싸운 만큼 바구니가 줄고, 배고파서 지면 그렇다고 알려 줌 · 쓰러지면 도시락은 두고 옴', () => {
  const g = withParty(); g.state.dig.maps = maps(1); g.expOpen(1); g.expStart([8800, 8801, 8802, 8803], { carrot: 95 }); let r, left = 95;
  for (let k = 0; k < 20 && g.state.exp.phase === 'run'; k++) { if (g.state.exp.event) { g.expEvent('leave'); continue; } r = g.expMove(g.expNext(g.state.exp)[0]); if (r.room.events) { assert.equal(r.room.food, left); left = Math.max(0, left - EXP_LUNCH_EAT[1] * r.room.events.filter((e) => e.food !== undefined).length); assert.equal(lunchMeals(g.state.exp.lunch), left); } }
  const n = g.view().expedition.run.result; assert.equal(n.how, 'wipe'); assert.equal(n.near.hungry, true); assert.equal(n.lunch, undefined); assert.equal(g.state.stock['prem-carrot'], 99999 - 95);
});
test('🎉 승리 잔치: 이기면 남은 도시락을 다 먹고 경험치 덤 · 정해진 턴 치가 넘으면 덤은 그대로', () => {
  assert.equal(feastBonus(0, 4, 1), 0); for (const star of [1, 2, 3]) { const full = EXP_FEAST.turns * 4 * EXP_LUNCH_EAT[star]; assert.equal(feastBonus(full / 2, 4, star), EXP_FEAST.xp / 2); assert.equal(feastBonus(full, 4, star), EXP_FEAST.xp); assert.equal(feastBonus(full * 9, 4, star), EXP_FEAST.xp); }
  const win = (lunch) => { const g = withParty(); g.state.dig.maps = maps(1); g.expOpen(1); assert.ok(g.expStart([8800], lunch).ok); g.state.exp.xp = 100; g.expFinish('clear'); return [g.state.exp.result, g.state.stock['prem-carrot']]; };
  const [a, left] = win({ carrot: 250 }); assert.deepEqual(a.feast, { items: { carrot: 250 }, xp: 15 }); assert.equal(a.xp, 115); assert.equal(a.lunch, undefined); assert.equal(left, 99999 - 250, '창고로 안 돌아옴');
  const [b, rest] = win({ carrot: 5000 }); assert.equal(b.xp, 130); assert.equal(rest, 99999 - 5000);
});

// 👴 촌장의 낡은 지도 (별 0): 발굴지가 있는 농장에서 한 번 깰 때까지
const withChief = () => { const g = withParty(); g.state.decor.push({ id: 'dig-site', uid: 8900, i: 50, j: 40 }); return g; };
const walk = (g) => { for (let k = 0; k < 12 && g.state.exp.phase === 'run'; k++) { if (g.state.exp.event) g.expEvent('open'); else g.expMove(g.view().expedition.run.next[0]); } return g.state.exp.result; };

test('👴 촌장의 지도: 발굴지가 있어야 펼침 · 내 지도는 그대로 · 한 번 깨면 끝', () => {
  assert.equal(withParty().expOpen(0).ok, false, '발굴지가 없음');
  const g = withChief(), mine = structuredClone(g.state.dig.maps);
  assert.ok(g.view().expedition.guide); assert.ok(g.act({ type: 'expOpen', star: 0 }).ok); assert.equal(g.state.exp.star, 0);
  g.expClose(); assert.deepEqual(g.state.dig.maps, mine, '접어도 내 지도가 늘거나 줄지 않음');
  g.expOpen(1); g.expOpen(0); assert.equal(g.state.dig.maps.length, mine.length, '펼쳐 둔 내 지도는 돌려줌');
  assert.ok(g.expStart([8800, 8801, 8802, 8803], { carrot: 2000 }).ok);
  const r = walk(g); assert.equal(r.how, 'clear'); assert.ok(r.stone >= EXP_BREW.stone, '강화제 하나는 만들 만큼'); assert.equal(r.maps, 1);
  g.expClose(); assert.deepEqual(g.state.dig.maps.map((m) => m.star).sort(), [1, ...mine.map((m) => m.star)].sort(), '다음에 떠날 ★1 한 장');
  assert.ok(!g.state.expBest, '깬 별 기록은 진짜 지도만'); assert.equal(g.view().expedition.guide, false); assert.equal(g.expOpen(0).ok, false);
});

test('👴 촌장의 지도: 도시락은 촌장의 당근 · 내 작물은 줄지도 늘지도 않음', () => {
  const g = withChief(); g.state.stock['prem-carrot'] = 5; g.state.stock['prem-tomato'] = 100; g.expOpen(0);
  assert.equal(g.view().expedition.run.pack.carrot, EXP_GUIDE.pack.carrot);
  assert.equal(g.expStart([8800], { tomato: 10 }).ok, false, '내 작물은 안 씀'); assert.equal(g.expStart([8800], { carrot: EXP_GUIDE.pack.carrot + 1 }).ok, false);
  assert.ok(g.expStart([8800, 8801], { carrot: 2000 }).ok); assert.equal(g.state.stock['prem-carrot'], 5);
  const r = g.expRetreat().result; assert.equal(r.lunch, undefined); assert.equal(g.state.stock['prem-carrot'], 5); assert.equal(g.state.stock['prem-tomato'], 100);
  g.expClose(); assert.ok(g.expOpen(0).ok, '물러났으면 다시 갈 수 있음');
});

test('👴 촌장의 지도: 쓰러져도 잃는 것 없이 다시 도전', () => {
  const g = withChief(); g.expOpen(0); g.expStart([8800, 8801], { carrot: 2000 }); g.state.exp.loot.coins = 900; g.state.exp.loot.stone = 3;
  for (const p of g.state.exp.party) p.hp = 0; const r = g.expFinish('wipe').result;
  assert.equal(r.coins, 900); assert.equal(r.stone, 3); assert.deepEqual(r.down, []);
  g.expClose(); assert.ok(g.view().expedition.roster.every((p) => !p.rest), '쉬지 않음'); assert.ok(g.expOpen(0).ok);
});

test('👴 촌장의 지도: 물러나기를 되풀이해도 한 번 깬 만큼까지만 받음', () => {
  const g = withChief(), once = withChief(), all = [8800, 8801, 8802, 8803];
  once.expOpen(0); once.expStart(all, { carrot: 2000 }); const full = walk(once);
  for (let k = 0; k < 5; k++) { g.expOpen(0); g.expStart(all, { carrot: 2000 }); g.expMove(g.view().expedition.run.next[0]); const r = g.expRetreat().result; assert.equal(r.stone, k ? 0 : EXP_GUIDE.stone.battle); if (k) assert.equal(r.coins, 0); if (k) assert.equal(r.xp, 0); g.expClose(); }
  g.expOpen(0); g.expStart(all, { carrot: 2000 }); assert.equal(walk(g).how, 'clear');
  assert.ok(g.expBag.stone >= EXP_BREW.stone && g.expBag.stone <= 6, `원석 ${g.expBag.stone}`); assert.ok(full.stone >= EXP_BREW.stone); assert.equal(g.state.expGuideGot, undefined);
});

test('👴 촌장의 지도: 데려갈 펫이 둘이 안 되면 촌장네 펫이 함께 감 · 진짜 지도에는 못 감', () => {
  const g = withChief(); for (const k of [8800, 8801, 8802, 8803]) { g.state.pets[k].love = 0; delete g.state.pets[k].five; } g.state.petsSeen = {}; g.expOpen(0);
  const lent = g.view().expedition.roster.filter((p) => p.lent); assert.equal(lent.length, EXP_GUIDE.lend.length);
  assert.ok(g.expStart(lent.map((p) => p.uid), { carrot: 2000 }).ok); assert.equal(walk(g).how, 'clear'); g.expClose();
  assert.ok(!Object.keys(g.state.pets).some((k) => k.startsWith('chief')), '내 펫으로 남지 않음');
  g.expOpen(1); assert.ok(!g.view().expedition.roster.some((p) => p.lent)); assert.equal(g.expStart(['chief-0'], { carrot: 2000 }).ok, false);
});

test('👴 촌장의 지도: 어떤 펫을 데려가도 넉넉히 이김', () => {
  for (const [names, lv] of [[['cat-black'], 1], [['rabbit-lop'], 5], [['bear', 'dog-corgi', 'cat-black', 'rabbit-lop'], 5], [['rabbit-lop', 'rabbit-lop', 'rabbit-lop', 'rabbit-lop'], 5], [['bear', 'dog-corgi', 'cat-black', 'owl'], 40]]) for (let seed = 1; seed <= 60; seed++) {
    const r = rng(seed), party = names.map((p, k) => { const s = petStats(p, lv); return { key: `p${k}`, uid: k, pet: p, role: roleOf(p), ...s, max: s.hp, front: k < 2 }; }); let food = 2000;
    for (const n of makeDungeon(1, 0).nodes.filter((x) => EXP_GUIDE.foes[x.L] && (x.type === 'battle' || x.type === 'boss'))) { const out = fight(party, guideFoes('moss', n.L, party), r, { food, eat: 10 }); food = out.food; assert.ok(out.win, `${names} Lv.${lv} seed ${seed}`); }
  }
});

// 🧩 새 땅의 지도 조각
const beat = (g, star, seed, theme) => { g.state.exp = { ...g.freshExp(star, seed, undefined, theme), phase: 'run', party: [], xp: 0 }; g.state.exp.loot.stone = 0; const r = g.expFinish('clear').result; g.expClose(); return r; };
test('🧩 지도 조각: 촌장의 지도를 처음 깨면 하나 · 물러나거나 쓰러지면 없음', () => {
  const g = withChief(); g.expOpen(0); g.expStart([8800, 8801], { carrot: 2000 }); assert.equal(g.expRetreat().result.piece, undefined); g.expClose(); assert.equal(g.view().expedition.pieces, 0);
  g.expOpen(0); g.expStart([8800, 8801, 8802, 8803], { carrot: 2000 }); const r = walk(g); assert.equal(r.how, 'clear'); assert.equal(r.piece, 1); assert.equal(g.view().expedition.pieces, 1);
});

test('🧩 지도 조각: ★1 은 안 줌 · ★2 는 드물게(열 번째엔 꼭) · ★3 은 절반(세 번째엔 꼭) · 다 모으면 끝', () => {
  const g = withParty(); for (let k = 0; k < 20; k++) assert.equal(beat(g, 1, 500 + k).piece, undefined); assert.equal(g.state.expPieces, undefined);
  for (const [star, most, lo, hi] of [[2, 10, 0.11, 0.21], [3, 3, 0.5, 0.65]]) { let miss = 0, got = 0; for (let k = 0; k < 1200; k++) { g.state.expPieces = 0; if (beat(g, star, 9000 + k * 13).piece) { got++; miss = 0; } else assert.ok(++miss < most, `★${star} ${most} 번 안에 꼭`); } assert.ok(got / 1200 > lo && got / 1200 < hi, `★${star} ${got / 1200}`); delete g.state.expPieceMiss; }
  g.state.expPieces = 0; let was = 0; for (let k = 0; k < EXP_PIECES * 3; k++) { const n = beat(g, 3, 70 + k).piece; if (n) assert.equal(n, ++was, '늘 새 조각'); } assert.equal(was, EXP_PIECES); assert.equal(beat(g, 3, 99).piece, undefined); assert.equal(g.view().expedition.pieces, EXP_PIECES);
  const h = withParty(); h.state.exp = { ...h.freshExp(3, 5), phase: 'run', party: [], xp: 0 }; assert.equal(h.expFinish('wipe').result.piece, undefined);
});

// 🗺️ 보물지도가 들어오는 길
test('🗺️ 촌장의 지도를 깨면 ★1 한 장 · 물러나거나 쓰러지면 없음', () => {
  const g = withChief(), n0 = g.view().expedition.maps; for (const how of ['retreat', 'wipe']) { g.state.exp = { ...g.freshExp(0, 1), phase: 'run', party: [], xp: 0 }; assert.equal(g.expFinish(how).result.maps, 0); g.expClose(); } assert.equal(g.view().expedition.maps, n0);
  const r = beat(g, 0, 1); assert.deepEqual([r.maps, r.mapStars, g.mapBag.at(-1).trait], [1, [1], 'dew'], '처음엔 쉬운 이슬 길'); assert.equal(g.view().expedition.maps, n0 + 1);
});

test('🗺️ 떠돌이 상인: 발굴지가 있으면 특상품 가운데 하나로 지도 · 특등급을 받고 그 별의 지도를 줌', () => {
  const g = withChief(), s = g.state, seq = (...xs) => () => xs.shift() ?? 0; s.stock = { 'prem-grape': 500, carrot: 9 }; const row = g.specialRow(seq(0, 0.999, 0.999, 0.999)); assert.equal(row.map, 3); assert.ok(row.special); assert.deepEqual(row.want, { 'prem-grape': 125 }, '창고에 있는 특등급으로 · ★3 은 강화 한 번 몫');
  let n = 0; for (let k = 0; k < 20000; k++) if (g.specialRow()?.map) n++; assert.ok(Math.abs(n / 20000 - SPECIAL_CHANCE / (Object.keys(SPECIALS).length + 1)) < 0.006, String(n / 20000));
  s.merchant = { id: 1, arrived: Date.now(), until: Date.now() + 9e5, trades: [{ ...row, k: 0 }] }; const before = g.mapStars[2]; assert.deepEqual(g.merchantTrade(0), { ok: true, map: 3 }); assert.equal(g.mapBag.at(-1).trait, row.trait); assert.equal(g.mapStars[2], before + 1); assert.equal(s.stock['prem-grape'], 375); assert.equal(g.merchantTrade(0).ok, false, '한 번만'); assert.equal(g.mapStars[2], before + 1);
  s.stock = {}; for (let k = 0; k < 200; k++) { const w = Object.entries(g.mapRow().want); assert.ok(w.length && w.every(([id, x]) => id.startsWith('prem-') && CROPS.some((c) => `prem-${c.id}` === id) && Number.isInteger(x) && x > 0)); }
  s.decor = s.decor.filter((d) => d.id !== 'dig-site'); s.lifetime.coins = levelNeed(MAP_LV) - 1; assert.equal(g.level, MAP_LV - 1); for (let k = 0; k < 3000; k++) assert.ok(!g.specialRow()?.map, '레벨 24 전엔 발굴지가 없으면 안 가져옴');
});

test('🗺️ 세계수 카드: 발굴지가 있을 때만 드물게 지도', () => {
  const g = withChief(), s = g.state; s.decor.push({ id: 'world-tree', i: 1, j: 1, uid: 99001 }); const run = () => { let n = 0; for (let k = 0; k < 6000; k++) { s.treeCard.next = 0; s.merchant = null; const was = g.mapBag.length, c = g.drawTreeCard().card; if (c.id === 'treasure') { n++; assert.equal(c.star, 3); assert.ok(MAP_TRAITS[g.mapBag.at(-1).trait]); assert.equal(g.mapBag.at(-1).star, 3); assert.equal(g.mapBag.length, was + 1); } else assert.equal(g.mapBag.length, was); } return n / 6000; };
  s.treeCard = { next: 0, draws: 0 }; const p = run(); assert.ok(p > 0.017 && p < 0.037, String(p)); s.decor = s.decor.filter((d) => d.id !== 'dig-site'); s.lifetime.coins = levelNeed(MAP_LV) - 1; assert.equal(run(), 0);
});

test('🗺️ 레벨 24부터는 발굴지가 없어도 지도를 모아 둠: 대개 ★1 · 값도 별만큼 · 소문은 아직', () => {
  const g = withChief(), s = g.state; s.decor = s.decor.filter((d) => d.id !== 'dig-site'); s.lifetime.coins = levelNeed(MAP_LV); s.decor.push({ id: 'world-tree', i: 1, j: 1, uid: 99001 }); s.treeCard = { next: 0, draws: 0 }; assert.equal(g.level, MAP_LV); assert.ok(g.mapsOut && !g.hasDigSite);
  const own = g.mapBag.length; let cards = 0, rows = 0; const stars = [0, 0, 0, 0]; for (let k = 0; k < 8000; k++) { s.treeCard.next = 0; s.merchant = null; const c = g.drawTreeCard().card; if (c.id === 'treasure') { cards++; stars[c.star]++; assert.equal(g.mapBag.at(-1).star, c.star); } } assert.ok(cards / 8000 > 0.017 && cards / 8000 < 0.037, String(cards)); assert.ok(stars[1] / cards > 0.65 && stars[1] / cards < 0.93, String(stars));
  s.stock = { 'prem-grape': 500 }; for (let k = 0; k < 6000; k++) { const r = g.specialRow(); if (!r?.map) continue; rows++; assert.equal(r.want['prem-grape'], Math.round((125 * r.map) / 3)); } assert.ok(rows > 100, String(rows));
  assert.ok(g.expView().early && !g.expView().guide); assert.equal(g.expView().maps, own + cards); assert.equal(g.rumorView, null); assert.equal(g.callRumor().ok, false);
  const had = g.mapBag.length; s.decor.push({ id: 'dig-site', uid: 8900, i: 50, j: 40 }); assert.ok(!g.expView().early && g.expView().guide, '발굴지를 지으면 촌장의 지도부터'); assert.equal(g.mapBag.length, had, '모아 둔 지도는 그대로'); s.expGuided = 1; s.decor = s.decor.filter((d) => d.id !== 'dig-site'); assert.ok(!g.expView().early, '원정을 아는 사람에겐 다시 안 함');
});

// 🧭 지도마다 하나인 특징
test('🧭 지도의 특징: 얻을 때 고르게 정해지고 접었다 펴도 그대로 · 떠나기 전엔 안 알려 줌', () => {
  const g = withParty(), n = {}; g.state.dig.maps = []; for (let k = 0; k < 6000; k++) { const x = rollTrait(); n[x] = (n[x] || 0) + 1; } for (const id in MAP_TRAITS) assert.ok(Math.abs(n[id] / 6000 - 1 / Object.keys(MAP_TRAITS).length) < 0.03, id);
  g.state.dig.maps = [{ star: 1, seed: 11, trait: 'gem' }, { star: 1, seed: 12, trait: 'dark' }, { star: 2, seed: 14 }]; assert.deepEqual(g.view().expedition.mapKinds, [{ star: 1, theme: 'moss', n: 2 }, { star: 2, theme: 'moss', n: 1 }]);
  assert.ok(g.act({ type: 'expOpen', star: 1 }).ok); assert.deepEqual([g.state.exp.seed, g.state.exp.trait, g.view().expedition.run.trait], [11, 'gem', null], '펼쳐도 아직 모름');
  assert.ok(g.act({ type: 'expOpen', star: 2 }).ok); assert.ok(g.act({ type: 'expOpen', star: 1 }).ok); assert.equal(g.state.exp.seed, 11, '바꿔 펴도 같은 지도 (골라 뽑을 수 없음)'); g.expClose(); assert.equal(g.state.dig.maps.length, 3); assert.ok(g.state.dig.maps.some((m) => m.seed === 11 && m.trait === 'gem'));
  g.expOpen(1); assert.ok(g.expStart([8800], LUNCH).ok); assert.equal(g.view().expedition.run.trait, 'gem', '떠나면 밝혀짐');
});

test('🧭 지도의 특징: 방의 수 · 보물 · 경험치 · 앞길 · 보스', () => {
  const rooms = (trait, type) => { let n = 0; for (let s = 1; s <= 200; s++) n += makeDungeon(s * 77, 2, trait).nodes.filter((x) => x.type === type && !x.hidden).length; return n; };
  assert.ok(rooms('dew', 'spring') > rooms(undefined, 'spring') * 1.7); assert.ok(rooms('trap', 'trap') > rooms(undefined, 'trap') * 1.6); assert.ok(rooms('trap', 'chest') > rooms(undefined, 'chest') * 1.4); assert.ok(rooms('crowd', 'battle') > rooms(undefined, 'battle') * 1.25);
  for (const t of Object.keys(MAP_TRAITS)) for (let s = 1; s <= 40; s++) { const { nodes } = makeDungeon(s * 31, 3, t), seen = new Set(nodes.filter((x) => x.L === 0).map((x) => x.id)); for (const x of nodes.slice().sort((a, b) => a.L - b.L)) if (seen.has(x.id)) x.next.forEach((id) => seen.add(id)); assert.equal(seen.size, nodes.length, `${t} ${s} 못 가는 방`); }
  const room = (trait, type) => { const g = withParty(); g.state.exp = { ...g.freshExp(2, 5, trait), phase: 'run', party: [{ key: 'p0', uid: 8800, pet: 'bear', role: 'guard', hp: 9e5, max: 9e5, atk: 9e5, agi: 9, front: true }] }; const e = g.state.exp, n = e.nodes.find((x) => x.L === 0); n.type = type; g.expMove(n.id); return e; };
  const base = room(undefined, 'chest').loot; assert.ok(base.coins > 0 && base.stone > 0); assert.deepEqual([room('gem', 'chest').loot.coins, room('gem', 'chest').loot.stone], [0, base.stone * 2]); assert.ok(Math.abs(room('dark', 'chest').loot.coins / base.coins - 2) < 0.01); assert.equal(room('dark', 'battle').loot.stone, room(undefined, 'battle').loot.stone, '상자만 두 배'); assert.equal(room('crowd', 'battle').xp, room(undefined, 'battle').xp * 2);
  const sees = (trait, pets) => { const g = withParty(); return g.expSees({ trait, party: pets.map((pet, k) => ({ key: k, pet, role: roleOf(pet), hp: 9 })) }).far; }; assert.deepEqual([sees(undefined, ['bear']), sees('dark', ['bear']), sees('dark', ['parrot']), sees('dark', ['owl'])], [1, 0, 1, 3], '부엉이는 캄캄해도 봄');
  const [a] = makeFoes('moss', 3, 12, 'boss', rng(1)), [b] = makeFoes('moss', 3, 12, 'boss', rng(1), 'rage'); assert.ok(b.hp > a.hp && b.atk > a.atk); assert.equal(b.name, '성난 이끼 골렘');
  const g = withParty(); let plain = 0, rage = 0; for (let k = 0; k < 1500; k++) { delete g.state.expTrophy; const go = (t) => { g.state.exp = { ...g.freshExp(1, 300 + k * 19, t), phase: 'run', party: [], xp: 0 }; const r = g.expFinish('clear').result; g.expClose(); return !!r.gift; }; plain += go(undefined); rage += go('rage'); } assert.ok(Math.abs(rage / plain - 2) < 0.3, `${rage} ${plain}`);
});

// ❄️ 스테이지와 몬스터의 재주
test('❄️ 스테이지: 이끼 숲은 늘, 계절 스테이지는 그 계절에 얻는 지도의 절반 · 접었다 펴도 그대로 · 예전 지도는 이끼 숲', () => {
  const share = (season) => { const n = {}, r = rng(3); for (let k = 0; k < 3000; k++) { const x = rollTheme(season, r); n[x] = (n[x] || 0) + 1; } return n; };
  assert.deepEqual(share('spring'), { moss: 3000 }); assert.ok(Math.abs(share('winter').ice / 3000 - 0.5) < 0.04); assert.deepEqual(Object.keys(share('summer')), ['moss']);
  const g = withParty(), s = g.state; s.dig.maps = []; g.seasonAt = () => 'winter'; for (let k = 0; k < 40; k++) g.addMap(); assert.ok(new Set(s.dig.maps.map((m) => m.theme)).size === 2); g.seasonAt = () => 'spring'; assert.equal(g.addMap().theme, 'moss');
  s.dig.maps = [{ star: 1, seed: 5 }, { star: 1, seed: 6, trait: 'gem', theme: 'ice' }, { star: 1, seed: 7, trait: 'gem', theme: 'moss' }];
  assert.ok(g.act({ type: 'expOpen', star: 1, theme: 'ice' }).ok); assert.deepEqual([s.exp.seed, s.exp.theme, g.view().expedition.run.theme], [6, 'ice', 'ice']); for (const bad of ['constructor', '__proto__', 'leaf']) assert.equal(g.act({ type: 'expOpen', star: 1, theme: bad }).ok, false);
  g.expClose(); assert.deepEqual(s.dig.maps[0], { star: 1, seed: 6, trait: 'gem', theme: 'ice' }); assert.ok(g.act({ type: 'expOpen', star: 1, theme: 'moss' }).ok); assert.equal(s.exp.theme, 'moss');
  for (const [id, T] of Object.entries(THEMES)) { assert.ok(fs.existsSync(`public/assets/stages/${id}.webp`)); assert.equal(T.foes.length, 4); for (const f of [...T.foes, T.boss]) { assert.ok(fs.existsSync(`public/assets/props/foe-${f.id}.webp`), f.id); assert.ok(f.skill ? TRICKS[f.skill] : f.armor, `${f.id} 재주`); } }
});

const foe = (skill, more = {}) => ({ key: 'e0', id: 'x', skill, hp: 4000, max: 4000, atk: 40, agi: 5, ...more }), hero = (key, pet, more = {}) => ({ key, pet, role: roleOf(pet), hp: 5000, max: 5000, atk: 60, agi: 9, front: key < 'p2', ...more });
test('👾 몬스터의 재주: 하나씩 제대로 · 얼면 한 차례 쉬고 치유가 녹임 · 추위에 사는 펫은 안 얾', () => {
  const all = (evs, id) => evs.flatMap((e) => blows(e)).filter((x) => x.id === id), run = (party, foes, seed = 7) => fight(party, foes, rng(seed));
  let o = run([hero('p0', 'cat')], [foe('soft')]); assert.ok(all(o.events, 'soft').length > 3); assert.ok(o.events.every((e) => !(e.a === 'p0' && e.crit)), '급소가 안 통함');
  o = run([hero('p0', 'bear')], [foe('drain')]); assert.ok(all(o.events, 'drain').length > 3 && all(o.events, 'drain').every((x) => x.heal > 0 && x.t === 'e0'));
  o = run([hero('p0', 'bear')], [foe('sneeze')]); assert.ok(all(o.events, 'sneeze').length > 1);
  o = run([hero('p0', 'bear'), hero('p1', 'dog'), hero('p2', 'rabbit'), hero('p3', 'owl')], [foe('back')]); assert.ok(o.events.filter((e) => e.a === 'e0' && e.t).every((e) => e.t > 'p1'), '뒷줄만 노림');
  o = run([hero('p0', 'bear')], [foe('back', { hp: 300 })]); assert.ok(o.events.some((e) => e.a === 'e0' && e.t === 'p0'), '뒷줄이 없으면 앞줄');
  const two = () => [foe(null, { hp: 9000, max: 9000, atk: 5 }), foe('cover', { key: 'e1', atk: 5 })]; o = run([hero('p0', 'dog')], two()); assert.ok(all(o.events, 'cover').length > 3 && all(o.events, 'cover').every((x) => x.k === 'e1' && x.from === 'e0')); assert.equal(all(run([hero('p0', 'raccoon')], two()).events, 'cover').length, 0, '날쌘 펫은 돌아서 감');
  o = run([hero('p0', 'dog')], [foe('freeze')]); const ice = all(o.events, 'freeze').length; assert.ok(ice > 2); assert.ok(Math.abs(o.events.filter((e) => e.skip === 'cold').length - ice) <= 1, '언 만큼 쉼'); for (const pet of ['polarbear', 'penguin']) assert.equal(all(run([hero('p0', pet)], [foe('freeze')]).events, 'freeze').length, 0, pet);
  let thaw = 0; for (let k = 0; k < 20; k++) thaw += run([hero('p0', 'dog'), hero('p2', 'rabbit')], [foe('freeze')], k).events.filter((e) => e.thaw && e.a === 'p2' && e.heal >= 0).length; assert.ok(thaw > 5, '치유가 녹임');
  o = run([hero('p0', 'bear'), hero('p1', 'dog'), hero('p2', 'owl')], [foe('gust', { hp: 9000, max: 9000 })]); const mine = o.events.filter((e) => e.a === 'e0' && !e.skip); mine.forEach((e, i) => assert.equal(!!e.gust, (i + 1) % TRICKS.gust.every === 0, `${i}`)); const g3 = mine.find((e) => e.gust); assert.deepEqual([g3.t, ...g3.gust.map((x) => x.t)].sort(), ['p0', 'p1', 'p2']); assert.equal(g3.fx.filter((x) => x.id === 'freeze').length, 1);
  o = run([hero('p0', 'dog', { atk: 900 })], [foe('split', { hp: 500, max: 500 })]); const kids = kidsIn(o.events); assert.deepEqual(kids.map((k) => [k.key, k.from, k.hp]), [['e0a', 'e0', 175], ['e0b', 'e0', 175]]); assert.ok(o.win && kids.every((k) => !k.skill), '작은 눈뭉치는 더 안 갈라짐');
  assert.ok([0, 3, 4].every((L) => guideFoes('moss', L, [hero('p0', 'dog')]).every((f) => !f.skill)), '촌장의 지도에선 재주를 안 부림');
});

test('👾 화면이 이벤트만 따라가도 끝난 체력이 서버와 같음 (얼음 신전 · 이끼 숲)', () => {
  for (const theme in THEMES) for (let k = 0; k < 120; k++) {
    const r = rng(k * 31 + 1), party = ['bear', 'dog', 'rabbit', 'cat'].map((p, i) => hero(`p${i}`, p, { hp: 900, max: 900, atk: 120 })), foes = makeFoes(theme, 1 + k % 3, k % 12, ['battle', 'elite', 'boss'][k % 3], r), hp = Object.fromEntries([...party, ...foes].map((x) => [x.key, x.hp])), o = fight(party, foes, r);
    for (const q of kidsIn(o.events)) hp[q.key] = q.hp; for (const e of o.events) for (const f of blows(e)) hp[f.t] = Math.max(0, hp[f.t] + (f.heal || 0) - (f.dmg || 0)); assert.deepEqual(hp, Object.fromEntries([...party, ...foes].map((x) => [x.key, x.hp])), `${theme} ${k}`);
  }
});

// 🌳 숲의 해치 (★4 수호자)
const haechi = (o = {}) => ({ ...HEART_STAGE.boss, key: 'e0', max: HEART_STAGE.boss.hp, ...o }), four = (plus) => ['panda', 'redpanda', 'cat', 'rabbit'].map((pet, k) => { const s = petStats(pet, 30, plus, 0); return hero(`p${k}`, pet, { hp: s.hp, max: s.hp, atk: s.atk, agi: s.agi, front: k < 2 }); });
test('🌳 숲의 해치: 봄·여름·가을·겨울이 차례로 하나씩 · 겨울을 오래 끌면 다시 봄 · 화면이 이벤트만 따라가도 끝 체력이 같음', () => {
  let wins = 0, full = 0, again = 0;
  for (let k = 1; k <= 150; k++) {
    const P = four(15), F = [haechi()], hp = Object.fromEntries([...P, ...F].map((x) => [x.key, x.hp])), o = fight(P, F, rng(k)), mine = o.events.filter((e) => e.season !== undefined); let was = 0, buds = 0;
    for (const e of mine) { assert.ok(e.season === was || e.season === was + 1 || (e.again && was === 3 && e.season === 0), `${k}: ${was}→${e.season}`); assert.equal(!!e.turned, e.season !== was); if (e.again) buds = 0; buds += blows(e).filter((x) => x.id === 'bud').length; assert.ok(buds <= HEART.buds); was = e.season; }
    for (const e of o.events) { if (e.again) hp.e0 += e.again; for (const f of blows(e)) hp[f.t] = Math.max(0, hp[f.t] + (f.heal || 0) - (f.dmg || 0)); } assert.deepEqual(hp, Object.fromEntries([...P, ...F].map((x) => [x.key, x.hp])), `${k}`);
    wins += o.win; again += mine.some((e) => e.again); full += o.win && new Set(mine.map((e) => e.season)).size === 4;
  }
  assert.ok(wins > 25 && wins < 70, `전설 없는 Lv.30 +15 가 이긴 판 ${wins}/150`); assert.ok(full > wins * .75, '이긴 판은 거의 네 계절을 다 봄'); assert.ok(again > 0, '다시 봄이 오는 판도 있음');
});
test('🌳 숲의 해치: 계절마다 싸우는 법 · 가을엔 날쌘 펫과 정찰만 제대로 맞힘 · 겨울엔 차례마다 얼림', () => {
  const evs = []; for (let k = 1; k <= 60; k++) { const P = four(15); for (const e of fight(P, [haechi()], rng(k)).events) evs.push(e); }
  const mine = (q) => evs.filter((e) => e.season === q); assert.ok(mine(1).some((e) => e.blow) && !mine(0).some((e) => e.blow)); assert.ok(mine(2).some((e) => e.gust) && mine(3).some((e) => e.gust) && !mine(1).some((e) => e.gust)); assert.ok(mine(3).filter((e) => blows(e).some((x) => x.id === 'freeze')).length > mine(3).length * .7);
  const veil = evs.filter((e) => e.veil); assert.ok(veil.length > 20 && veil.every((e) => !['nimble', 'scout'].includes(roleOf({ p0: 'panda', p1: 'redpanda', p2: 'cat', p3: 'rabbit' }[e.a]))));
});
test('🌳 숲의 심장: 조각이 하나라도 모자라면 안 보이고 못 들어감 · 지도로는 안 나옴', () => {
  assert.equal(HEART_GATE.open, true); const g = withParty(); g.state.expPieces = EXP_PIECES - 1; assert.equal(g.view().expedition.heart, undefined); assert.equal(g.expOpen(HEART_STAR).ok, false); assert.equal(g.state.dig.maps.length, 2, '지도는 그대로');
  assert.ok(!('heart' in THEMES)); assert.equal(stageOf('heart'), HEART_STAGE); assert.equal(stageOf('moss'), THEMES.moss); assert.equal(stageOf('없는 곳'), THEMES.moss);
});

test('🌳 숲의 심장: 조각을 다 모아야 열림 · 쉬운 지도 한 장을 내고, 안 떠나면 돌려받음', () => {
  const g = wide(withParty()), e = () => g.view().expedition; g.state.dig.maps = [{ star: 3, seed: 1, theme: 'moss' }, { star: 1, seed: 2, theme: 'ice' }, { star: 1, seed: 3, theme: 'moss', trait: 'gem' }];
  g.state.expPieces = EXP_PIECES - 1; assert.equal(e().heart, undefined); assert.equal(g.expOpen(HEART_STAR).ok, false); g.state.expPieces = EXP_PIECES; assert.deepEqual(e().heart, { floor: 1 });
  assert.ok(g.expOpen(HEART_STAR).ok); assert.deepEqual([e().run.star, e().run.floor, e().run.fare], [HEART_STAR, 1, { star: 1, theme: 'moss' }]); assert.deepEqual(g.state.dig.maps.map((m) => m.seed).sort(), [1, 2]);
  assert.ok(g.expOpen(HEART_STAR).ok); assert.equal(g.state.dig.maps.length, 2, '다시 눌러도 한 장만'); assert.ok(g.expOpen(3, 'moss').ok, '다른 지도로 바꿔 펼 수 있음'); assert.equal(e().run.floor, null); assert.deepEqual(g.state.dig.maps.map((m) => m.seed).sort(), [2, 3]);
  assert.ok(g.expOpen(HEART_STAR).ok); assert.ok(g.expClose().ok); assert.deepEqual(g.state.dig.maps.map((m) => [m.seed, m.trait]).sort(), [[1, undefined], [2, undefined], [3, 'gem']], '특징까지 그대로 돌려받음');
  g.state.dig.maps = []; assert.equal(g.expOpen(HEART_STAR).ok, false); g.state.dig.maps = maps(1); g.expOpen(1); assert.ok(g.expOpen(HEART_STAR).ok, '펼쳐 둔 한 장도 낼 수 있음'); assert.equal(g.state.dig.maps.length, 0);
});

test('🌳 숲의 심장: 낼 지도를 고름 · 바꾸면 앞의 것은 돌려받고 · 없는 지도로는 못 바꿈', () => {
  const g = wide(withParty()), run = () => g.view().expedition.run, seeds = () => g.state.dig.maps.map((m) => m.seed).sort(), act = (a) => g.act(a); g.state.expPieces = EXP_PIECES;
  g.state.dig.maps = [{ star: 1, seed: 1, theme: 'moss', trait: 'gem' }, { star: 2, seed: 2, theme: 'ice' }, { star: 3, seed: 3, theme: 'moss' }];
  assert.ok(act({ type: 'expOpen', star: HEART_STAR }).ok); assert.deepEqual(run().fare, { star: 1, theme: 'moss' }); const way = g.state.exp.seed;
  assert.ok(act({ type: 'expOpen', star: HEART_STAR, fare: { star: 2, theme: 'ice' } }).ok); assert.deepEqual(run().fare, { star: 2, theme: 'ice' }); assert.deepEqual(seeds(), [1, 3]); assert.equal(g.state.exp.seed, way, '지도를 바꿔도 길은 그대로');
  assert.equal(act({ type: 'expOpen', star: HEART_STAR, fare: { star: 3, theme: 'ice' } }).ok, false); assert.deepEqual(run().fare, { star: 2, theme: 'ice' }, '못 바꾸면 그대로'); assert.deepEqual(seeds(), [1, 3]);
  assert.ok(act({ type: 'expClose' }).ok); assert.deepEqual(g.state.dig.maps.map((m) => [m.seed, m.trait]).sort(), [[1, 'gem'], [2, undefined], [3, undefined]]);
});
test('🌳 숲의 심장: 전설이 나올 수 있는 지도(★★ 부터)를 알아봄 · 얻은 뒤엔 키우는 것으로', () => {
  assert.equal(farePrize({ star: 1, theme: 'moss' }, {}), null); assert.equal(farePrize({ star: 2, theme: 'ice' }, {}).id, 'ice-egg'); assert.equal(farePrize({ star: 3, theme: 'moss' }, { bead: [], grow: {} }).id, 'fox-bead'); assert.equal(farePrize({ star: 2, theme: 'moss' }, { bead: ['fox-bead'], grow: {} }).id, 'fox-fire');
  assert.deepEqual(fareList({ mapKinds: [{ star: 2, theme: 'moss', n: 1 }, { star: 1, theme: 'ice', n: 1 }] }, { star: 1, theme: 'moss' }).map((f) => [f.star, f.theme, f.n]), [[1, 'moss', 1], [1, 'ice', 1], [2, 'moss', 1]]); assert.deepEqual(fareList({ mapKinds: [{ star: 1, theme: 'moss', n: 2 }] }, { star: 1, theme: 'moss' })[0].n, 3);
});

test('🌳 숲의 심장: 계절마다 방 하나(갈래 둘) 뒤에 해치 · 이기면 한 층 더 깊이 · 홀수 층 클로버, 짝수 층 부적, 4·8·16·32층 석상 · 지면 층은 그대로', () => {
  const g = wide(withParty()), bag = () => g.view().expedition.bag; g.state.expPieces = EXP_PIECES; g.state.stock['prem-pineapple'] = 9e6;
  const go = (road, hp = 1e6) => { g.state.dig.maps = maps(1); assert.ok(g.expOpen(HEART_STAR).ok); const list = g.view().expedition.roster.map((p) => p.uid); for (const u of list) delete g.state.pets[u].restUntil; assert.ok(g.expStart(list, { pineapple: 3000 }).ok); const e = g.state.exp; for (const p of e.party) Object.assign(p, { hp, max: hp, atk: hp > 1e5 ? 1e5 : 1 }); const seen = []; while (e.phase === 'run') { const next = g.expNext(e), id = next[Math.min(road, next.length - 1)]; seen.push(e.nodes[id].type); g.expMove(id); if (e.event) g.expEvent('leave'); } return { ...e.result, seen }; };
  const got = []; for (let f = 1; f <= 32; f++) { const st = bag().stone, r = go(f % 2); assert.equal(r.how, 'clear'); assert.equal(r.floor, f); assert.equal(r.gift, f % 2 ? 'luck' : 'ward'); assert.equal(r.maps, 0); assert.equal(r.piece, undefined); assert.equal(bag().stone - st, r.stone); assert.deepEqual(r.seen, f % 2 ? ['event', 'elite', 'elite', 'chest', 'boss'] : ['battle', 'battle', 'trap', 'spring', 'boss']); assert.equal(r.stone, heartStone(f) + (f % 2 ? 32 : 8)); if (r.statue) got.push([f, r.statue]); }
  assert.deepEqual(got.map(([f]) => f), [4, 8, 16, 32]); for (const [, id] of got) { assert.equal(g.state.inventory[id], 1); assert.ok(fs.existsSync(`public/assets/props/${id}.webp`)); assert.ok(DECOR.some((d) => d.id === id && d.cost == null)); }
  assert.deepEqual([g.state.expHeart, bag().luck, bag().ward, g.state.expBest], [32, 16, 16, 3]); assert.ok(g.addMap().star <= 3, '새 지도의 별은 그대로 셋까지');
  const r = go(0, 5); assert.equal(r.how, 'wipe'); assert.equal(r.gift, undefined); assert.equal(g.state.expHeart, 32); assert.deepEqual(g.view().expedition.heart, { floor: 33 });
});

test('🌳 숲의 심장: 지도 한 장에 한 층 — 이기면 남은 도시락은 잔치로 · 다음 층은 새 지도와 새 도시락으로, 다시 온전한 체력으로', () => {
  const g = wide(withParty()), run = () => g.view().expedition.run; g.state.expPieces = EXP_PIECES; g.state.dig.maps = maps(1); g.state.stock['prem-pineapple'] = 9000; assert.ok(g.expOpen(HEART_STAR).ok); const team = g.view().expedition.roster.map((p) => p.uid); assert.ok(g.expStart(team, { pineapple: 3000 }).ok);
  const e = g.state.exp, max = e.party.map((p) => p.max); for (const p of e.party) Object.assign(p, { hp: 1e6, max: 1e6, atk: 1e5 }); while (e.phase === 'run') { g.expMove(g.expNext(e)[0]); if (e.event) g.expEvent('leave'); } assert.equal(e.result.how, 'clear'); assert.ok(e.result.feast.xp > 0); for (const p of e.party) p.hp = 5;
  assert.ok(g.expClose().ok); assert.equal(g.expOpen(HEART_STAR).ok, false, '지도가 없으면 못 감'); g.state.dig.maps = maps(1); assert.ok(g.expOpen(HEART_STAR).ok); assert.equal(run().floor, 2); assert.equal(g.expStart(team, {}).ok, false, '도시락도 새로'); assert.ok(g.expStart(team, { pineapple: 3000 }).ok); assert.ok(run().party.every((p, i) => p.hp === p.max && p.max >= max[i])); assert.equal(g.state.dig.maps.length, 0); assert.equal(g.state.stock['prem-pineapple'], 3000);
});

test('🌳 숲의 심장: 평균 5%씩 세지되 석상이 걸린 층에서 한꺼번에 뜀 · 방은 어느 깊이든 같은 세기', () => {
  const boss = (f) => makeFoes('heart', HEART_STAR, 4, 'boss', rng(1), undefined, f)[0], B = HEART_STAGE.boss; assert.deepEqual([boss(1).hp, boss(1).atk, boss(1).seasons], [B.hp, B.atk, true]);
  for (const f of [2, 8, 64]) { assert.ok(Math.abs(boss(f).hp / B.hp - heartK(f)) < 0.001); } const step = (f) => heartK(f) - heartK(f - 1), big = TROPHIES.flatMap((x) => x.floor || []); assert.equal(heartK(1), 1); for (const f of big) assert.ok(Math.abs(heartK(f) - 1 - 0.05 * (f - 1)) < 1e-9, '석상 층에서 평균 5%'); for (let f = 2; f <= 32; f++) assert.ok(big.includes(f) ? step(f) > 0.085 : Math.abs(step(f) - 0.02) < 1e-9, `${f}층`); for (const f of [33, 64, 200]) assert.ok(Math.abs(step(f) - 0.05) < 1e-9, '마지막 석상 뒤로는 5%씩 끝없이'); assert.ok(recOf(HEART_STAR, 'heart', 8) > recOf(HEART_STAR, 'heart', 1));
  const ids = (L) => new Set(Array.from({ length: 80 }, (_, k) => makeFoes('heart', HEART_STAR, L, 'battle', rng(k), undefined, 1)).flat().map((f) => f.id)), moss = THEMES.moss.foes.map((f) => f.id), ice = THEMES.ice.foes.map((f) => f.id); assert.deepEqual([...ids(0)].sort(), [...moss].sort()); assert.deepEqual([...ids(3)].sort(), [...ice].sort()); assert.equal(ids(2).size, 8);
});

// 🍀 행운의 네잎클로버
test('🎁 보스 상자의 특별한 것: 이겼을 때만 별마다 정한 확률로 하나 · 촌장의 지도에서는 안 나옴', () => {
  const g = withParty(); g.state.foxBead = { got: 1 }; for (const star of [1, 2, 3]) { const n = Object.fromEntries(Object.keys(EXP_GIFT_P[star]).map((k) => [k, 0])); for (let k = 0; k < 1500; k++) { delete g.state.expTrophy; const x = beat(g, star, 40000 + k * 17).gift; if (x) n[x.startsWith('trophy') ? 'trophy' : x]++; } for (const k in n) assert.ok(Math.abs(n[k] / 1500 - EXP_GIFT_P[star][k]) < 0.035, `★${star} ${k} ${n[k] / 1500}`); }
  const { luck, ward } = g.view().expedition.bag; assert.ok(luck > 0 && ward > 0); for (let k = 0; k < 200; k++) { delete g.state.expGuided; assert.equal(beat(g, 0, 900 + k).gift, undefined); }
  for (const how of ['wipe', 'retreat']) for (let k = 0; k < 60; k++) { g.state.exp = { ...g.freshExp(3, 40000 + k * 17), phase: 'run', party: [], xp: 0 }; assert.equal(g.expFinish(how).result.gift, undefined); g.expClose(); } assert.deepEqual([g.view().expedition.bag.luck, g.view().expedition.bag.ward], [luck, ward]);
});

test('🔮 여우구슬: 이끼 숲 보스에서 한 번만 · ★1 은 안 주고 안 셈 · ★2 이상을 sure 번째 이기면 꼭', () => {
  const bead = withParty(), n = { 1: 0, 2: 0, 3: 0 }; for (const star of [1, 2, 3]) for (let k = 0; k < 1500; k++) { delete bead.state.foxBead; if (beat(bead, star, 40000 + k * 17).gift === EXP_BEAD.id) n[star]++; }
  assert.equal(n[1], 0); for (const star of [2, 3]) assert.ok(n[star] && Math.abs(n[star] / 1500 - EXP_BEAD.p[star]) < 0.015, `★${star} ${n[star] / 1500}`);
  const easy = withParty(); for (let k = 0; k < EXP_BEAD.sure + 5; k++) assert.notEqual(beat(easy, 1, 7000 + k * 13).gift, EXP_BEAD.id); assert.equal(easy.state.foxBead, undefined, '★1 승리는 보장 횟수에 안 셈');
  const g = withParty(); let at = 0; const dry = Array.from({ length: 400 }, (_, k) => 7000 + k * 13).filter((q) => { const t = withParty(); return beat(t, 2, q).gift !== EXP_BEAD.id; }).slice(0, EXP_BEAD.sure + 10); dry.forEach((q, k) => { if (beat(g, 2, q).gift === EXP_BEAD.id) { assert.equal(at, 0, '두 번 나오면 안 됨'); at = k + 1; } }); assert.equal(at, EXP_BEAD.sure, '내내 안 나오면 이 번째에 꼭'); assert.equal(g.state.inventory[EXP_BEAD.id], 1);
  const ice = withParty(); for (let k = 0; k < 40; k++) assert.notEqual(beat(ice, 3, 7000 + k * 13, 'ice').gift, EXP_BEAD.id); assert.equal(ice.state.foxBead, undefined);
});

test('🌙 아기 구미호: 구슬을 놓고 Claude 가 열두 시간 일하면 깨어남 · 구슬을 치웠다 놓아도 그대로', () => {
  const g = withParty(), d = { id: EXP_BEAD.id, i: 3, j: 3, flip: false, uid: 7777 }, here = () => g.petHomes().some((h) => h.pet === 'gumiho'); g.state.foxBead = { got: 1 };
  Object.defineProperty(g, 'boosted', { get: () => work, configurable: true }); let work = true;
  g.advanceBead(EXP_BEAD.wait * 2, true); assert.ok(!here(), '놓기 전엔 안 옴'); assert.equal(g.view().foxBead, null); g.state.decor.push(d); assert.ok(!here());
  work = false; g.advanceBead(3600, true); assert.deepEqual(g.view().foxBead, { left: EXP_BEAD.wait - 3600 }, 'Claude 가 없어도 시간은 흐름'); g.advanceBead(1e6, false); assert.deepEqual(g.view().foxBead, { left: EXP_BEAD.wait - 3600 }, '농장이 꺼져 있던 동안은 안 셈'); work = true; g.advanceBead(3600, true); assert.deepEqual(g.view().foxBead, { left: EXP_BEAD.wait - 3600 * (1 + WAKE_FAST) }, 'Claude 가 일하면 빨라짐'); g.advanceBead((g.view().foxBead.left - 60) / WAKE_FAST, true); assert.ok(!here()); assert.deepEqual(g.view().foxBead, { left: 60 }, '방석에서 자는 동안 남은 초'); assert.equal(g.view().pets[7777], undefined);
  g.advanceBead(61, true); assert.ok(here()); assert.ok(g.view().foxBead.at > 0); assert.equal(g.view().pets[7777].hearts, 0);
  g.petRecord(7777).love = 1e6; g.keepPet(d); g.state.decor.pop(); assert.ok(!here()); const d2 = { ...d, uid: 7778 }; g.state.decor.push(d2); g.returnPet(d2); assert.ok(here()); assert.equal(g.state.pets[7778].love, 1e6);
  let stone = 0; for (let k = 0; k < 600; k++) { g.state.dig.shards = [{ id: 1, at: 0 }]; stone += g.collectShard(1).stone || 0; } assert.ok(Math.abs(stone / 600 - GUMIHO_STONE_P) < 0.07, String(stone / 600));
});

test('🥚 얼음 알: 얼음 신전 ★2·★3 보스에서만 한 번 · ★1 은 안 주고 안 셈 · sure 번째 이기면 꼭 · 여우구슬과 따로 셈', () => {
  const g = withParty(), n = { 1: 0, 2: 0, 3: 0 }; for (const star of [1, 2, 3]) for (let k = 0; k < 1500; k++) { delete g.state.iceEgg; if (beat(g, star, 40000 + k * 17, 'ice').gift === EXP_EGG.id) n[star]++; }
  assert.equal(n[1], 0); for (const q of [2, 3]) assert.ok(Math.abs(n[q] / 1500 - EXP_EGG.p[q] * THEMES.ice.pay) < 0.018, `★${q} ${n[q] / 1500}`); assert.equal(g.state.foxBead, undefined);
  const w = withParty(), dry = Array.from({ length: 400 }, (_, k) => 7000 + k * 13).filter((q) => beat(withParty(), 3, q, 'ice').gift !== EXP_EGG.id).slice(0, EXP_EGG.sure + 10); let at = 0; for (let k = 0; k < 30; k++) beat(w, 1, 900 + k, 'ice'); dry.forEach((q, k) => { if (beat(w, 3, q, 'ice').gift === EXP_EGG.id) { assert.equal(at, 0, '두 번 나오면 안 됨'); at = k + 1; } }); assert.equal(at, EXP_EGG.sure); assert.equal(w.state.inventory[EXP_EGG.id], 1); assert.deepEqual(w.view().expedition.bead, [EXP_EGG.id]);
  assert.equal(new Set(LEGENDS.map((x) => x.theme)).size, Object.keys(THEMES).length, '스테이지마다 하나');
});

test('🔥 여우불·눈꽃 비늘: 전설을 얻은 뒤에만, 다른 보상을 밀어내지 않고 끝없이 · 비켜 가도 sure 번째엔 꼭 · 막 나온 상자엔 없음', () => {
  for (const L of LEGENDS) {
    const seeds = Array.from({ length: 1200 }, (_, k) => 50000 + k * 19), plain = withParty(), own = withParty(), other = LEGENDS.find((x) => x !== L); let got = 0, dry = 0, long = 0;
    for (const g of [plain, own]) { g.state[L.key] = { got: 1 }; g.state.expTrophy = Object.fromEntries(TROPHIES.map((x) => [x.id, 1])); }
    for (const q of seeds) { const r = beat(own, 3, q, L.theme); if (r.grow) { got++; dry = 0; assert.deepEqual(r.grow, { id: L.grow.id, n: got }); } else long = Math.max(long, ++dry); assert.notEqual(r.gift, L.id); delete plain.state[L.key].dry; plain.expGrow = () => undefined; assert.equal(beat(plain, 3, q, L.theme).gift, r.gift, '여우불이 나와도 다른 보상은 그대로'); }
    assert.ok(got / 1200 > growOdds(3, L.theme) - 0.03, String(got / 1200)); assert.ok(long < EXP_GROW.sure, String(long)); assert.equal(own.state[L.key].grow, got); assert.ok(got > EXP_GROW.round * 5, '한 바퀴를 넘어도 계속');
    for (let k = 0; k < 40; k++) { assert.equal(beat(own, 1, 90 + k, L.theme).grow, undefined); delete own.state[other.key]; assert.equal(beat(own, 3, 90 + k, other.theme).grow, undefined); }
    const fresh = withParty(); fresh.state[L.key] = { wins: L.sure - 1 }; const first = beat(fresh, 3, 7, L.theme); assert.equal(first.gift, L.id); assert.equal(first.grow, undefined); assert.equal(own.view().expedition.grow[L.grow.id], got);
  }
});

test('🔥 여우불 하나하나: 처음 아홉 개는 +1% 씩, 바퀴마다 덜 오르지만 멈추지 않음 · 능력치·원정대·원석 찾기에 듦', () => {
  assert.deepEqual([1, 9, 10, 18, 19, 27, 36, 45].map((n) => growPct(growSum(n))), [1, 9, 9.5, 13.5, 13.8, 16.2, 18, 18.9]); assert.equal(growSum(0), 0); for (let n = 1; n < 400; n++) { assert.ok(growSum(n) > growSum(n - 1)); assert.ok(growGain(n + 1) <= growGain(n)); assert.ok(Math.abs(growSum(n) - growSum(n - 1) - growGain(n)) < 1e-9); }
  const a = petStats('gumiho', 20, 10), b = petStats('gumiho', 20, 10, 9); for (const k of ['hp', 'atk', 'agi']) assert.ok(Math.abs(b[k] / a[k] - 1.09) < 0.012, k);
  const g = withParty(); g.state.foxBead = { got: 1, at: 1 }; g.state.decor.push({ id: EXP_BEAD.id, i: 3, j: 3, flip: false, uid: 7780 }); g.petRecord(7780).love = 1e6; const me = () => g.expRoster().find((p) => p.pet === 'gumiho'), was = me(); g.state.foxBead.grow = 9; assert.equal(me().grow, 9); assert.ok(me().power > was.power); assert.equal(g.view().pets[7780].grow, 9);
  assert.equal(gumihoStoneP(0), GUMIHO_STONE_P); assert.ok(Math.abs(gumihoStoneP(9) - 0.285) < 1e-9); assert.ok(gumihoStoneP(1e5) <= 1); assert.ok(PET_SKILLS.gumiho.includes('15%')); assert.ok(skillWith('gumiho', PET_SKILLS.gumiho, 9).includes(`${Math.round(gumihoStoneP(9) * 100)}%`)); assert.equal(skillWith('fox', '20%', 9), '20%');
});

test('⏳ 깨어날 때까지: 일·시간·분으로 · 0 인 자리는 빼고 · 마지막까지 0분은 안 나옴', () => {
  const say = (s) => wakeLeft(s).map(([u, n]) => u.replace('{n}', n)).join(' ');
  assert.deepEqual([EXP_EGG.wait, EXP_EGG.wait - 60, 86400 + 300, 7200, 3601, 59 * 60, 30, 0].map(say), ['4일', '3일 23시간 59분', '1일 5분', '2시간', '1시간 1분', '59분', '1분', '1분']);
});

test('🐣 눈꽃 아기 용: 둥지에 놓고 나흘이면 태어나고 Claude 가 일하면 네 배 빨리 · 아직 원정에는 안 감', () => {
  const g = withParty(), d = { id: EXP_EGG.id, i: 3, j: 3, flip: false, uid: 7779 }, here = () => g.petHomes().some((h) => h.pet === 'dragon'); g.state.iceEgg = { got: 1 }; let work = true; Object.defineProperty(g, 'boosted', { get: () => work, configurable: true });
  g.advanceBead(EXP_EGG.wait * 2, true); assert.ok(!here(), '놓기 전엔 안 태어남'); assert.equal(g.view().iceEgg, null); g.state.decor.push(d); work = false; g.advanceBead(EXP_EGG.wait / 2, true); assert.ok(!here()); work = true;
  g.advanceBead((EXP_EGG.wait / 2 - 60) / WAKE_FAST, true); assert.deepEqual(g.view().iceEgg, { left: 60 }); assert.ok(!here()); g.advanceBead(61, true); assert.ok(here()); assert.ok(g.view().iceEgg.at > 0); assert.equal(g.view().foxBead, null);
  g.petRecord(7779).love = 1e6; assert.ok(g.expRoster().some((p) => p.pet === 'dragon')); assert.ok(!g.expShy().some((p) => p.pet === 'dragon')); assert.ok(g.diaryView?.().pets.some((p) => p.pet === 'dragon') ?? true);
});

test('🌙 꼬리 방패: 쓰러질 한 방을 싸움마다 두 번, 다치지 않고 대신 막음 · 제 몫은 안 막음', () => {
  const mk = (pet, k, hp) => { const s = petStats(pet, 12); return { key: `p${k}`, pet, role: roleOf(pet), ...s, atk: 1, hp, max: 200, front: k < 2 }; };
  const party = [mk('fox', 0, 1), mk('cat', 1, 1), mk('dog', 2, 1), mk('gumiho', 3, 200)], foe = { id: 'slime', key: 'e0', hp: 9e4, max: 9e4, atk: 40, agi: 99 }, o = fight(party, [foe], rng(5));
  const saves = o.events.filter((e) => e.save); assert.equal(saves.length, GIFT.gumiho); for (const e of saves) { assert.equal(e.t, 'p3'); assert.notEqual(e.save, 'p3'); assert.equal(e.dmg, 0); assert.ok(!e.ko); assert.ok(e.fx.some((x) => x.id === 'gumiho')); }
  assert.equal(o.events.filter((e) => e.ko && e.t !== 'p3').length, 3, '두 번 뒤에는 막지 못함'); for (const f of ['pet-gumiho', 'pet-gumiho-l', 'pet-gumiho-face', 'fox-bead', 'fox-cushion', 'fox-orb']) assert.ok(fs.existsSync(`public/assets/props/${f}.webp`), f);
});

test('🐉 서리 브레스: 세 차례마다 한 번 (처음은 둘째 차례) 적 모두를 한 번에 · 막아서는 적도 못 막음 · 하나면 더 세게 · 얼지 않음', () => {
  const mk = (hp = 9e4) => { const s = petStats('dragon', 12); return { key: 'p0', pet: 'dragon', role: roleOf('dragon'), ...s, agi: 60, hp, max: hp, front: true }; }, foe = (k, m = {}) => ({ id: 'slime', key: `e${k}`, hp: 900, max: 900, atk: 1, agi: 5, ...m });
  assert.equal(roleOf('dragon'), 'striker'); assert.ok(COLDPROOF.includes('dragon'));
  const o = fight([mk()], [foe(0), foe(1, { id: 'snowman', skill: 'cover' }), foe(2, { skill: 'freeze', id: 'frostfox' })], rng(11)), mine = o.events.filter((e) => e.a === 'p0'); assert.ok(!o.events.some((e) => e.t === 'p0' && e.skip === 'cold'));
  mine.forEach((e, i) => assert.equal(!!e.breath, (i + 1) % BREATH.every === BREATH.first, `${i + 1}번째 차례`)); const b = mine.find((e) => e.breath); assert.deepEqual([b, ...b.gust].map((e) => e.t).sort(), ['e0', 'e1', 'e2']); assert.ok(![b, ...b.gust].some((e) => (e.fx || []).some((x) => x.id === 'cover')));
  const mean = (n) => { let sum = 0, c = 0; for (let s = 1; s < 200; s++) for (const e of fight([mk()], Array.from({ length: n }, (_, k) => foe(k, { hp: 4000, max: 4000 })), rng(s)).events) if (e.breath && (n === 1 || e.gust.length === n - 1)) for (const g of [e, ...e.gust]) if (g.dmg && !g.ko) { sum += g.dmg; c++; } return sum / c; }; assert.ok(Math.abs(mean(1) / mean(3) - BREATH.solo / BREATH.k) < 0.1);
  const kids = fight([mk()], [0, 1, 2].map((k) => foe(k, { id: 'puff', skill: 'split', hp: 20, max: 20 })), rng(3)); assert.ok(kids.win); const all = new Set(['p0', 'e0', 'e1', 'e2', ...kidsIn(kids.events).map((q) => q.key)]); for (const e of kids.events) for (const q of blows(e)) assert.ok(all.has(q.t)); // 갈라져 나온 작은 적도 화면이 아는 적
  for (const f of ['pet-dragon', 'pet-dragon-l', 'pet-dragon-face']) assert.ok(fs.existsSync(`public/assets/props/${f}.webp`), f);
});

test('🦊 혼몽: 세 차례마다 한 번 가장 센 적을 홀림 · 홀린 적은 제 편을 때리고, 혼자면 멍하니 쉼 · 보스는 안 홀리고 대신 여우불을 맞음', () => {
  const mk = (over = {}) => { const s = petStats('gumiho', 12); return { key: 'p0', pet: 'gumiho', role: roleOf('gumiho'), ...s, agi: 60, hp: 9e4, max: 9e4, front: true, ...over }; }, foe = (k, m = {}) => ({ id: 'slime', key: `e${k}`, hp: 900, max: 900, atk: 10 + k, agi: 5, ...m });
  let o = fight([mk()], [foe(0), foe(1), foe(2)], rng(4)); const mine = o.events.filter((e) => e.a === 'p0'), full = mine.findIndex((e) => e.ko); assert.equal(mine[0].t, 'e2', '가장 센 적부터');
  mine.slice(0, full).forEach((e, i) => assert.equal(!!e.lure, (i + 1) % CHARM.every === CHARM.first, `${i + 1}번째 차례`)); assert.ok(mine.filter((e) => e.lure).every((e) => e.dmg === undefined && !e.miss));
  for (const [i, e] of o.events.entries()) if (e.lure && !e.miss) { const next = o.events.slice(i + 1).find((q) => q.a === e.t || q.t === e.t && q.ko); if (next && next.a === e.t) assert.ok(next.charm && next.t[0] === 'e' && next.t !== e.t && next.dmg > 0 || next.skip === 'charm'); }
  assert.ok(o.events.some((e) => e.charm)); assert.ok(o.events.filter((e) => e.a[0] === 'e' && !e.charm && !e.skip).every((e) => e.t === 'p0'));
  o = fight([mk()], [foe(0, { hp: 4000, max: 4000 })], rng(4)); assert.ok(!o.events.some((e) => e.charm)); assert.ok(o.events.some((e) => e.skip === 'charm'), '혼자면 멍하니');
  for (let s = 1; s < 30; s++) { const E = fight([mk()], [foe(0, { boss: true, atk: 99, hp: 3000, max: 3000 }), foe(1)], rng(s)).events; assert.ok(E.every((e) => !(e.lure && e.t === 'e0') && !(e.a === 'e0' && (e.skip || e.charm))), '보스는 안 홀리고 차례를 안 놓침'); assert.ok(E.some((e) => e.lure && e.t === 'e1')); assert.ok(E.every((e) => !e.fire || e.a === 'p0' && e.t === 'e0')); }
  { let f = [0, 0], q = [0, 0]; for (let s = 1; s < 40; s++) fight([mk()], [foe(0, { boss: true, hp: 6000, max: 6000 })], rng(s)).events.filter((e) => e.a === 'p0').forEach((e, i) => { assert.equal(!!e.fire, (i + 1) % CHARM.every === CHARM.first); if (e.dmg && !e.ko) { const w = e.fire ? f : q; w[0] += e.dmg; w[1]++; } }); assert.ok(Math.abs(f[0] / f[1] / (q[0] / q[1]) - CHARM.fire) < 0.12, '보스에겐 여우불'); }
  // 제 편에게 쓰러져도 구미호의 방패·수사슴·방울은 우리 편에만 · 갈라지는 적은 갈라짐
  const kids = fight([mk({ atk: 1 }), { ...mk(), key: 'p1', pet: 'stag', role: 'healer', atk: 1 }], [foe(0, { id: 'puff', skill: 'split', hp: 8, max: 8 }), foe(1, { atk: 40, hp: 400, max: 400 })], rng(2), { bell: true }); const down = kids.events.find((e) => e.charm && e.ko);
  assert.ok(down.fx.some((g) => g.id === 'split' && g.kids.length === 2)); assert.ok(!kids.events.some((e) => e.charm && (e.save || (e.fx || []).some((g) => g.up)))); assert.ok(kids.rung === false);
});

test('❄️ 동결: 서리 브레스에 맞은 적이 얼어 한 차례 쉼 · 언 적은 처음 한 대만 얼음이 깨지며 더 아픔 · 보스는 안 얼고 서리만 앉아 다음 한 대가 더 아픔', () => {
  const s = petStats('dragon', 12), mk = () => [{ key: 'p0', pet: 'dragon', role: roleOf('dragon'), ...s, agi: 60, hp: 9e4, max: 9e4, front: true }, { key: 'p1', pet: 'fox', role: 'striker', ...s, agi: 50, hp: 9e4, max: 9e4, front: true }], foe = (k, m = {}) => ({ id: 'slime', key: `e${k}`, hp: 9000, max: 9000, atk: 1, agi: 5, ...m }), ices = (e) => [e, ...(e.gust || [])].filter((g) => (g.fx || []).some((f) => f.id === 'dragon'));
  let ice = 0, n = 0, c = [0, 0], d = [0, 0]; for (let k = 1; k < 80; k++) {
    const E = fight(mk(), [foe(0), foe(1), foe(2)], rng(k)).events, cold = new Set(); for (const e of E) {
      if (e.skip === 'cold') { assert.ok(cold.delete(e.a), '언 적만 쉼'); continue; } assert.ok(!cold.has(e.a), '얼어 있으면 못 움직임');
      if (e.breath) { for (const g of [e, ...e.gust]) if (!g.miss && !g.ko && !cold.has(g.t)) n++; for (const g of ices(e)) { assert.ok(!cold.has(g.t)); cold.add(g.t); ice++; } }
      else if (e.a === 'p1' && e.dmg && !e.ko) { const w = +!(e.fx || []).some((f) => f.id === 'crack'); c[w] += e.dmg; d[w]++; } }
    let rime = false; for (const e of fight(mk(), [foe(0, { boss: true })], rng(k)).events) { assert.ok(!e.skip, '보스는 안 얾'); if (e.a[0] === 'e' || e.miss) continue; const cr = (e.fx || []).some((f) => f.id === 'crack'); assert.equal(cr, rime, '서리 앉은 뒤 처음 한 대만'); rime = !!e.breath && !e.ko; assert.equal(ices(e).length, +rime); } }
  assert.ok(Math.abs(ice / n - BREATH.ice) < 0.05, `얼 확률 ${ice / n}`); assert.ok(Math.abs(c[0] / d[0] / (c[1] / d[1]) - BREATH.crack) < 0.12);
});

test('🗿 보스 전리품: 별마다 한 번만 · 보관함으로 · 치워도 다시 안 줌 · 그림이 있음', () => {
  const g = withParty(); for (const theme in THEMES) for (const star of [1, 2, 3]) for (let k = 0; k < 300; k++) beat(g, star, 40000 + k * 17, theme); const mine = TROPHIES.filter((x) => !x.floor); assert.equal(mine.length, Object.keys(THEMES).length * 3); for (const x of mine) { const d = DECOR.find((q) => q.id === x.id); assert.ok(d && d.cost == null && d.noTrade && d.trophy === x.star); assert.equal(g.state.inventory[x.id], 1, x.id); assert.ok(fs.existsSync(`public/assets/props/${x.id}.webp`)); }
  g.state.inventory[TROPHIES[2].id] = 0; let none = 0; for (let k = 0; k < 1500; k++) { const x = beat(g, 3, 40000 + k * 17).gift; assert.ok(!x?.startsWith('trophy')); if (!x) none++; } assert.ok(Math.abs(none / 1500 - 0.4) < 0.04, '이미 얻은 전리품의 몫은 네잎클로버로'); assert.equal(g.state.inventory[TROPHIES[2].id], 0);
});

test('🛡️ 이끼 부적: +10 부터 · 내려갈 때만 대신 부서짐', () => {
  const g = withParty(), st = g.state.stock, p = g.state.pets[8800], b = (g.state.expBag = { stone: 0, potion: 999, ward: 2 }), seq = (...xs) => () => xs.shift(); for (const id of Object.keys(g.view().expedition.bag.prem)) st[`prem-${id}`] = 90000;
  p.plus = 9; assert.equal(g.expEnhance(8800, () => 0, 0, true).ok, false, '+9 에선 못 씀'); assert.equal(b.potion, 999); p.plus = 12; let r = g.expEnhance(8800, seq(0.99, 0), 0, true); assert.deepEqual([r.win, r.drop, r.saved, p.plus, b.ward], [false, false, true, 12, 1]);
  r = g.expEnhance(8800, seq(0.99, 0.99), 0, true); assert.deepEqual([r.saved, p.plus, b.ward], [false, 12, 1], '안 내려가면 그대로'); r = g.expEnhance(8800, seq(0), 0, true); assert.deepEqual([r.win, p.plus, b.ward], [true, 13, 1]);
  r = g.expEnhance(8800, seq(0.99, 0)); assert.deepEqual([r.drop, p.plus, b.ward], [true, 12, 1], '안 걸면 내려감'); g.expEnhance(8800, seq(0.99, 0), 0, true); assert.equal(b.ward, 0); assert.equal(g.expEnhance(8800, () => 0, 0, true).ok, false, '없으면 못 씀'); assert.equal(p.plus, 12);
});

test('🔔 깨우는 방울: ★1 에서만 나옴 · 챙겨 가면 처음 쓰러진 펫을 한 번 일으키고, 안 울리면 그대로 남음', () => {
  assert.ok(EXP_GIFT_P[1].bell > 0); for (const star of [2, 3]) assert.equal(EXP_GIFT_P[star].bell, undefined);
  const duel = (opt, pets = ['dog']) => { const party = pets.map((q, i) => hero(`p${i}`, q, { hp: 100, max: 100, atk: 1 })), o = fight(party, [{ key: 'e0', id: 'slime', hp: 9000, max: 9000, atk: 60, agi: 10 }], rng(5), opt), ups = o.events.flatMap((e) => blows(e)).filter((x) => x.up); return { o, ups }; };
  let d = duel({ bell: true }); assert.deepEqual(d.ups.map((x) => [x.id, x.heal]), [['bell', Math.round(100 * EXP_BELL.hp)]], '혼자 남은 펫도 일으킴'); assert.equal(d.o.rung, true); assert.equal(d.o.win, false);
  d = duel({}); assert.equal(d.ups.length, 0); assert.equal(d.o.rung, false);
  d = duel({ bell: true }, ['dog', 'stag', 'cat']); assert.deepEqual(d.ups.map((x) => x.id).sort(), ['bell', 'stag'], '수사슴과 방울이 한 번씩');
  const go = (bell, have, lv) => { const g = withParty(); for (const p of [8800, 8801, 8802, 8803]) Object.assign(g.state.pets[p], { lv, plus: lv > 1 ? 10 : 0 }); g.expBag.bell = have; g.state.dig.maps = maps(1); g.expOpen(1); assert.ok(g.act({ type: 'expStart', party: [8800, 8801, 8802, 8803], lunch: { carrot: 30000 }, bell }).ok); const took = g.view().expedition.run.bell; for (let k = 0; k < 14 && g.state.exp.phase === 'run'; k++) { if (g.state.exp.event) { g.expEvent('leave'); continue; } g.expMove(g.expNext(g.state.exp)[0]); } return [took, g.view().expedition.bag.bell]; };
  assert.deepEqual(go(true, 2, 1), [true, 1], '약한 원정대: 울려서 하나 줄어듦'); assert.deepEqual(go(true, 2, 30), [true, 2], '아무도 안 쓰러지면 그대로'); assert.deepEqual(go(false, 2, 1), [false, 2], '두고 가면 안 울림'); assert.deepEqual(go(true, 0, 1), [false, 0], '없으면 못 챙김');
});

test('🍀 네잎클로버: 하나에 5%p · 100% 면 못 씀 · 남는 건 안 씀 · 실패해도 사라짐', () => {
  const g = withParty(), st = g.state.stock, p = g.state.pets[8800], b = (g.state.expBag = { stone: 0, potion: 999, luck: 30 }); for (const id of Object.keys(g.view().expedition.bag.prem)) st[`prem-${id}`] = 90000;
  p.plus = 0; const was = { ...b }, no = g.expEnhance(8800, () => 0, 1); assert.equal(no.ok, false, '이미 100%'); assert.deepEqual({ ...b }, was, '아무것도 안 씀'); assert.equal(p.plus, 0);
  p.plus = 9; assert.equal(plusChance(9), 0.2); let r = g.expEnhance(8800, () => 0.299, 2); assert.ok(r.win, '20% + 10%p'); assert.equal(b.luck, 28); p.plus = 9; r = g.expEnhance(8800, () => 0.301, 2); assert.equal(r.win, false); assert.equal(b.luck, 26); assert.equal(r.chance, 0.4, '다음 성공률엔 클로버 몫이 안 남음');
  assert.equal(luckMax(0.4), 12); r = g.expEnhance(8800, () => 0.9999, 20); assert.ok(r.win, '채우면 반드시'); assert.equal(b.luck, 14, '남는 여덟은 그대로'); p.plus = 12; b.luck = 1; const pot = b.potion; assert.equal(g.expEnhance(8800, () => 0, 2).ok, false); assert.equal(b.potion, pot); assert.equal(b.luck, 1);
  for (const bad of [-3, 1.5, '2', null, 1e9]) { b.luck = 1; p.plus = 12; g.act({ type: 'expEnhance', uid: 8800, luck: bad }); assert.ok(b.luck === 1 || bad === 1e9, String(bad)); assert.ok(b.luck >= 0); }
  assert.ok(plusDrop(12, luckChance(plusChance(12), 4)) < plusDrop(12)); for (let c = 0; c <= 100; c++) assert.equal(luckChance(c / 100, luckMax(c / 100)), 1);
});

test('❄️ 얼음 신전: 더 어려운 만큼 코인·원석·경험치·보스 상자가 1.5배 · 추천 힘도 높음 · 여우구슬은 안 나옴', () => {
  const g = withParty(); g.state.foxBead = { got: 1 }; g.state.iceEgg = { got: 1 }; const pay = THEMES.ice.pay; assert.equal(pay, 1.5); assert.equal(THEMES.moss.pay, undefined);
  for (const star of [1, 2, 3]) { assert.ok(recOf(star, 'ice') > recOf(star, 'moss')); assert.equal(recOf(star, 'moss'), EXP_REC[star]); assert.equal(beadOdds(star, 'ice'), (EXP_EGG.p[star] || 0) * pay); assert.equal(beadOdds(star, 'moss'), EXP_BEAD.p[star] || 0); }
  const take = (theme, trait) => { const e = (g.state.exp = { ...g.freshExp(2, 77, trait, theme), phase: 'run', party: [], xp: 0 }), room = {}; g.expCoins(e, room, 'boss'); g.expStone(e, room, 'boss'); return room; };
  const m = take('moss'), i = take('ice'); assert.ok(Math.abs(i.coins / m.coins - pay) < 0.01); assert.equal(i.stone, m.stone * pay); assert.equal(take('ice', 'gem').coins, 0); g.state.exp = null;
  const n = { luck: 0, ward: 0, trophy: 0 }; for (let k = 0; k < 1500; k++) { delete g.state.expTrophy; const x = beat(g, 2, 40000 + k * 17, 'ice').gift; if (x) n[x.startsWith('trophy') ? 'trophy' : x]++; } for (const k in n) assert.ok(Math.abs(n[k] / 1500 - EXP_GIFT_P[2][k] * pay) < 0.035, `${k} ${n[k] / 1500}`);
});

test('🎁 보스 상자 확률: 어떤 지도든 다 합쳐 100% 를 안 넘고, 전리품이 밀려나지 않음', () => {
  for (const star of [1, 2, 3]) for (const th of Object.keys(THEMES)) for (const tr of [undefined, ...Object.keys(MAP_TRAITS)]) { const o = giftOdds(star, th, tr), P = EXP_GIFT_P[star], sum = Object.values(o).reduce((a, x) => a + x, 0); assert.ok(sum <= 1 + 1e-9); for (const k in P) assert.ok(o[k] >= P[k] - 1e-9 && Math.abs(o[k] / P[k] - o.luck / P.luck) < 1e-9, `${star} ${th} ${tr} ${k}`); assert.ok(pieceOdds(star, th, tr) <= 1); }
});

test('🗺️ 지도를 안 고르고 펼치면: 해 볼 만한 가장 어려운 지도 (얼음 신전은 같은 별이라도 더 어려운 쪽), 없으면 가장 쉬운 지도', () => {
  const g = withParty(), power = (p) => { g.expRoster = () => Array.from({ length: 4 }, () => ({ power: p / 4, rest: 0 })); }, bag = () => { g.state.exp = null; g.state.dig.maps = [{ star: 2, seed: 1, theme: 'ice' }, { star: 1, seed: 2, theme: 'ice' }, { star: 1, seed: 3, theme: 'moss' }, { star: 2, seed: 4, theme: 'moss' }]; }, got = (p) => { bag(); power(p); g.expOpen(); return [g.state.exp.star, g.state.exp.theme]; };
  assert.deepEqual(got(10), [1, 'moss']); assert.deepEqual(got(recOf(1, 'ice') * EXP_WARN), [1, 'ice']); assert.deepEqual(got(recOf(2, 'moss') * EXP_WARN), [2, 'moss']); assert.deepEqual(got(9999), [2, 'ice']); bag(); assert.ok(!g.expOpen(3).ok); assert.equal(g.state.dig.maps.length, 4);
});

test('🗺️ 하트가 덜 찬 펫: 야영지엔 못 가는 펫으로 따로 (하트 수와 함께) · 한 번 채우면 줄어도 갈 수 있음', () => {
  const g = withParty(), uid = g.view().expedition.roster[0].uid, pet = g.view().expedition.roster[0].pet, r = g.state.pets[uid], full = r.love;
  assert.deepEqual(g.view().expedition.shy, []); assert.equal(g.view().pets[uid].trip, true);
  r.love = 0; assert.ok(g.view().expedition.roster.some((p) => p.uid === uid), '한 번 채웠으면 그대로'); assert.equal(g.view().pets[uid].trip, true);
  delete r.five; if (g.state.petsSeen?.[pet]) g.state.petsSeen[pet].hearts = 0;
  const v = g.view(); assert.ok(!v.expedition.roster.some((p) => p.uid === uid)); assert.deepEqual(v.expedition.shy.map((p) => [p.uid, p.hearts]), [[uid, 0]]); assert.equal(v.pets[uid].trip, false);
  r.love = full; assert.ok(g.view().expedition.roster.some((p) => p.uid === uid));
});

test('❄️ 얼음 신전: 몬스터의 체력과 힘이 1.05배 · 추천 전력도 그만큼 높음', () => {
  const T = THEMES.ice, sum = (kind, seed) => makeFoes('ice', 2, 3, kind, rng(seed)).map((f) => [f.hp, f.atk]), hard = [sum('boss', 1), sum('battle', 5)].flat(), k = T.foe; T.foe = 1;
  const plain = [sum('boss', 1), sum('battle', 5)].flat(); T.foe = k; assert.equal(k, 1.05); hard.forEach(([hp, atk], i) => { assert.ok(Math.abs(hp - plain[i][0] * k) <= 1 && Math.abs(atk - plain[i][1] * k) <= 1.1, `${hp} ${plain[i][0]} ${atk} ${plain[i][1]}`); });
  assert.equal(makeFoes('ice', 1, 12, 'boss', rng(1))[0].name, '서리 매머드', '세졌다고 성난 이름이 되지 않음'); assert.deepEqual([1, 2, 3].map((n) => recOf(n, 'ice')), [970, 1220, 1750]);
});

test('♨️ 카피바라의 느긋한 온기: 함께 간 친구의 역할마다 한 번 · 혼자거나 다른 수호면 없음 · 화면이 사건만 더해도 끝 체력이 같음', () => {
  const P = (pets, down) => pets.map((pet, i) => { const st = petStats(pet, 12); return { key: `p${i}`, pet, role: roleOf(pet), ...st, max: st.hp, hp: i === down ? 0 : Math.round(st.hp / 2), front: i < 2 }; }), F = () => [0, 1].map((i) => ({ id: 'slime', key: `e${i}`, hp: 400, max: 400, atk: 18, agi: 6 })), warm = (pets, down) => fight(P(pets, down), F(), rng(1)).open.find((o) => o.id === 'capybara')?.pals.map((q) => q.role);
  assert.deepEqual(warm(['capybara', 'otter', 'hedgehog', 'deer']), ['striker', 'nimble', 'healer']); assert.deepEqual(warm(['capybara', 'otter', 'otter', 'bear']), ['striker', 'guard'], '같은 역할은 한 번'); assert.deepEqual(warm(['capybara', 'otter', 'deer'], 2), ['striker'], '쓰러진 친구는 빼고'); assert.equal(warm(['capybara']), undefined); assert.equal(warm(['polarbear', 'otter']), undefined);
  assert.deepEqual(warmRoles([{ pet: 'capybara', role: 'guard' }, { pet: 'otter', role: 'striker' }]), ['striker']); assert.deepEqual(warmRoles([{ pet: 'otter', role: 'striker' }]), []); for (const k of Object.keys(WARM)) assert.ok(WARM_SAY[k] && warmPct(k).p > 0, k);
  let healed = 0; for (let s = 1; s < 40; s++) for (const mates of [['otter', 'hedgehog', 'deer'], ['otter', 'hedgehog', 'dog']]) {
    const party = P(['capybara', ...mates]), foes = F(), hp = Object.fromEntries([...party, ...foes].map((x) => [x.key, x.hp])), { events } = fight(party, foes, rng(s));
    for (const e of events) for (const x of [e, ...(e.fx || [])]) { if (x.id === 'capybara') { healed++; assert.equal(mates[2], 'deer', '치유 친구가 있을 때만'); assert.ok(hp[x.t] > 0 && x.heal > 0 && x.heal <= Math.max(1, Math.round(party.find((p) => p.key === x.t).max * WARM.healer))); } hp[x.t] = Math.max(0, hp[x.t] + (x.heal || 0) - (x.dmg || 0)); }
    assert.deepEqual(hp, Object.fromEntries([...party, ...foes].map((x) => [x.key, x.hp])), String(s));
  } assert.ok(healed > 60, String(healed));
});

test('가방의 별 칸에 적힌 추천 힘은 그 칸을 눌러도 바뀌지 않음 (고른 곳이 얼음 신전이어도 숲의 심장은 제값)', async () => {
  const { stageFor, recOf, HEART_STAR } = await import('../public/expedition.js');
  assert.equal(recOf(HEART_STAR, stageFor(HEART_STAR, 'ice', []), 1), recOf(HEART_STAR, 'heart', 1), '얼음 신전 지도가 골라져 있어도');
  assert.notEqual(recOf(HEART_STAR, 'ice', 1), recOf(HEART_STAR, 'heart', 1));
  assert.equal(stageFor(3, 'moss', ['ice']), 'ice', '그 별의 지도가 얼음 신전뿐이면 얼음 신전'); assert.equal(stageFor(3, 'ice', ['moss', 'ice']), 'ice', '있으면 고른 곳 그대로'); assert.equal(stageFor(2, 'heart', []), 'moss');
});
test('🪑 야영지 자리: 빼도 나머지는 제자리 · 서 있던 펫끼리는 맞바꿈 · 새 펫은 그 자리 펫과 교대 · 떠날 때만 빈자리를 메움', () => {
  const four = ['a', 'b', 'c', 'd'], gap = [null, 'b', 'c', 'd'];
  assert.deepEqual(seatIn(four, 'a', 3), { seats: ['d', 'b', 'c', 'a'], out: null });
  assert.deepEqual(seatIn(gap, 'd', 0), { seats: ['d', 'b', 'c', null], out: null }, '빈자리로 옮기면 있던 자리가 빔');
  assert.deepEqual(seatIn(gap, 'e', 0), { seats: ['e', 'b', 'c', 'd'], out: null });
  assert.deepEqual(seatIn(four, 'e', 1), { seats: ['a', 'e', 'c', 'd'], out: 'b' });
  assert.deepEqual(seatIn(four, 'c', 2), { seats: four, out: null }, '제자리에 놓으면 그대로');
  assert.deepEqual(four, ['a', 'b', 'c', 'd'], '받은 목록은 안 건드림');
  assert.deepEqual(closeSeats([null, 'b', null, 'd']), ['b', 'd', null, null]);
});
test('👴 촌장의 말은 윗줄을 다 쓴 다음에 아랫줄을 씀 (둘째 줄이 같이 나왔다 사라졌다 다시 써지지 않음)', () => {
  const lines = ['여기가 훈련 자리일세. 아래에서 ', '키울 펫을 누르면 이 자리에 선다네. ', '넷까지!'], all = lines.join(''); let was = '';
  for (let n = -5; n <= all.length + 5; n++) { const got = typeLines(lines, n).join(''); assert.equal(got, all.slice(0, Math.max(0, n)), `${n}글자`); assert.ok(got.startsWith(was)); was = got; }
});

test('🌟 영단: 최대 레벨에 도달한 펫만 먹고 한계가 5 늘어남 · 몇 번이고 · 먹기 전엔 훈련도 먹이도 멈춤', () => {
  const g = wide(withParty()), p = () => g.view().expedition.roster[0], uid = p().uid, r = g.state.pets[uid]; r.lv = 29; r.xp = 0; assert.ok(p().need > 0); g.expBag.pill = 2;
  assert.equal(g.act({ type: 'expPill', uid }).ok, false, '아직 클 수 있으면 안 씀'); assert.equal(g.expBag.pill, 2); g.expGainXp(r, 1e6); assert.deepEqual([r.lv, r.xp, p().need], [30, 0, 0]);
  g.expGainXp(r, 1e6); assert.equal(r.lv, 30, '영단 없이는 그대로'); g.state.expGym = [String(uid)]; assert.match(g.expMeal(uid).error, /영단/); const hp = p().hp;
  assert.deepEqual(g.act({ type: 'expPill', uid }).cap, 35); assert.deepEqual([g.expBag.pill, r.pill, p().lv, p().need], [1, 1, 30, xpNeed(30)]); assert.equal(g.act({ type: 'expPill', uid }).ok, false, '다시 닿기 전엔 또 못 먹음');
  g.expGainXp(r, 1e6); assert.equal(r.lv, 35); assert.ok(p().hp > hp); assert.ok(g.act({ type: 'expPill', uid }).ok); g.expGainXp(r, 1e7); assert.equal(r.lv, 40); assert.equal(g.act({ type: 'expPill', uid }).ok, false, '영단이 떨어짐'); assert.equal(g.view().expedition.bag.pill, 0);
});
test('🌟 영단: ★★ 부터 보스 상자에서 · 촌장의 지도와 ★ 은 안 줌 · 안 나올수록 쌓여 꼭 나옴', () => {
  const g = wide(withParty()), drop = (star, seed, theme = 'moss') => g.expPillDrop({ star, seed, theme }); for (const star of [0, 1]) for (let i = 0; i < 60; i++) assert.equal(drop(star, i), undefined); assert.equal(g.state.expPillDry, undefined);
  for (const [star, most] of [[2, 12], [3, 6], [HEART_STAR, 4]]) { let got = 0, dry = 0, far = 0; delete g.state.expPillDry; for (let i = 0; i < 4000; i++) { if (drop(star, i * 7919 + star, star === HEART_STAR ? 'heart' : 'moss')) { got++; dry = 0; } else far = Math.max(far, ++dry); } assert.ok(far < most, `★${star} 는 ${most}번째엔 꼭`); const every = 4000 / got; assert.ok(every > most * .5 && every < most * .8, `★${star}: ${every.toFixed(1)}번에 하나`); }
  assert.ok(pillOdds(2, 'ice') > pillOdds(2, 'moss')); assert.equal(pillOdds(1, 'moss'), 0);
});
