// 📮 심부름센터: 코인을 내면 특등급 주문을 바로 한 장 — `npm test`
import { test } from 'node:test';
import { localDay } from '../src/records.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RUMOR_PRICE, RUMOR_S, Game, DECOR, DECOR_LEVELS, ERRAND, ERRAND_LV, ERRAND_PRICE, ERRAND_DAY, ERRAND_GIFT, GOURMET_NAME, BOX_HEARTS, REGULAR_STEPS, KITCHEN_BOXES, CROPS, levelNeed, PET_ERRAND_SHARE, PET_TREAT_LOVE, PET_LOVE_PER_DAY, PET_LOVE_MAX, ERRAND_TRIP_S } from '../src/game.js';

const sig2 = (v) => { const e = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / e) * e; };
// 창고·게시판·특등급 작물·코인이 있는 농장. center: 심부름센터를 지어 둘지
const farm = (center = true) => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-errand-')), 'save.json'));
  const s = g.state;
  s.buildings.barn = s.buildings.barn || { i: 30, j: 30 };
  s.decor.push({ uid: 9001, id: 'order-board', i: 20, j: 20 });
  if (center) s.decor.push({ uid: 9002, id: ERRAND, i: 24, j: 20 });
  s.stock['prem-blueberry'] = 100; s.coins = 1e12;
  return g;
};

test('📮 심부름센터: 하나뿐인 3×3 건축물 · Lv.18', () => {
  const d = DECOR.find((x) => x.id === ERRAND);
  assert.ok(d && d.cat === 'fx' && d.max === 1 && d.foot === 3 && d.cost > 0);
  assert.ok(DECOR_LEVELS[ERRAND_LV].includes(ERRAND));
  for (const b of KITCHEN_BOXES) { const c = CROPS.find((x) => x.id === b.likes); assert.ok(c && !c.golden && c.level <= ERRAND_LV, `${b.id} 좋아하는 작물은 Lv.${ERRAND_LV} 안에`); }
});

test('📮 값: 레벨 요구치 × 비율 · 그날 부를수록 두 배 · 다음 날 처음 값', () => {
  const g = farm();
  assert.ok(g.orderSlots > 0, '게시판 자리');
  const base = sig2(levelNeed(Math.max(g.level, ERRAND_LV)) * ERRAND_PRICE), day = new Date(2026, 11, 26, 10).getTime();
  assert.equal(g.errandCost(day), base);
  const c0 = g.state.coins, r = g.callErrand(null, day);
  assert.ok(r.ok, r.error); assert.equal(g.state.coins, c0 - base, '보수는 맡길 때');
  assert.ok(!g.state.orders.some((o) => o.gourmet), '다녀오기 전엔 손님이 없음');
  g.advanceErrand(day + ERRAND_TRIP_S.guest * 1000 - 1);
  assert.ok(g.state.errandJob, '아직 다녀오는 중');
  g.advanceErrand(day + ERRAND_TRIP_S.guest * 1000);
  assert.ok(!g.state.errandJob); assert.equal(g.state.errandBack.from, GOURMET_NAME);
  assert.ok(g.state.orders.some((o) => o.gourmet), '돌아오면 게시판에');
  assert.equal(g.errandCost(day + 1000), base * ERRAND_DAY, '두 번째는 두 배');
  assert.equal(g.errandCost(day + 86400_000), base, '다음 날엔 처음 값');
});

test('📮 부르기 조건: 건물 · 특등급 주문이 이미 있으면 안 됨 · 골라 부르면 코인 + 그 이웃이 좋아하는 특등급 작물', () => {
  assert.equal(farm(false).callErrand().ok, false, '건물 없으면 안 됨');
  const g = farm();
  assert.equal(g.callErrand('fire').ok, false, '하트 11개 전엔 못 고름');
  g.state.regulars = { '식당 주인': REGULAR_STEPS[BOX_HEARTS - 1] };
  assert.equal(g.callErrand('fire').ok, false, '좋아하는 특등급 작물(토마토)이 없으면 못 고름');
  g.state.stock['prem-tomato'] = ERRAND_GIFT + 2;
  const now = Date.now(), c0 = g.state.coins, cost = g.errandCost(), r = g.callErrand('fire', now);
  assert.ok(r.ok, r.error); assert.equal(r.pick, 'fire');
  assert.equal(g.callErrand(null, now + 1000).ok, false, '다녀오는 동안 또 못 맡김');
  g.advanceErrand(now + ERRAND_TRIP_S.guest * 1000);
  assert.equal(g.state.errandBack.from, '식당 주인');
  assert.equal(g.state.coins, c0 - cost, '코인은 아무나 부르기와 같은 값');
  assert.equal(g.state.stock['prem-tomato'], 2, '특등급 토마토가 빠짐');
  assert.equal(g.callErrand().ok, false, '게시판에 특등급 주문이 있으면 못 부름');
  g.state.orders = g.state.orders.filter((o) => !o.gourmet);
  g.state.coins = 0;
  assert.equal(g.callErrand().ok, false, '코인이 모자라면 안 됨');
});

test('📮 다녀오는 사이 특등급 주문이 붙으면 빈손으로 돌아와 보수를 돌려줌', () => {
  const g = farm(), now = Date.now();
  g.state.regulars = { '식당 주인': REGULAR_STEPS[BOX_HEARTS - 1] }; g.state.stock['prem-tomato'] = ERRAND_GIFT;
  const c0 = g.state.coins;
  assert.ok(g.callErrand('fire', now).ok);
  assert.equal(g.state.stock['prem-tomato'], undefined);
  g.state.orders.push({ id: 999, from: GOURMET_NAME, items: {}, coins: 1, gourmet: true, expires: now + 3600_000 });
  g.advanceErrand(now + ERRAND_TRIP_S.guest * 1000);
  assert.ok(g.state.errandBack.refund); assert.equal(g.state.coins, c0); assert.equal(g.state.stock['prem-tomato'], ERRAND_GIFT);
});

test('🍖 동물 돌봄 심부름: 그날 맡길수록 두 배 · 오늘 애정이 남은 동물마다 간식 하나 · 모두 돌본 것으로 침 · 다 배부르면 못 맡김', () => {
  const home = DECOR.find((d) => d.pet);
  assert.ok(home, '동물 집');
  const g0 = farm(false); g0.state.decor.push({ uid: 9101, id: home.id, i: 40, j: 40 });
  assert.ok(!g0.petErrand().ok, '건물이 없으면 못 함');
  const g = farm(); assert.ok(!g.petErrand().ok, '동물이 없으면 못 함');
  g.state.decor.push({ uid: 9101, id: home.id, i: 40, j: 40 }, { uid: 9102, id: home.id, i: 44, j: 40 }, { uid: 9103, id: home.id, i: 48, j: 40 });
  const day = new Date(2026, 11, 26, 10).getTime(), P = g.state.pets;
  P[9101] = { love: 10, careAt: 0, patAt: 0, treatAt: 0, giftAcc: 0, gift: null, name: null, skillAcc: 0 };
  P[9102] = { love: PET_LOVE_MAX, careAt: 0, patAt: 0, treatAt: 0, giftAcc: 0, gift: null, name: null, skillAcc: 0 };
  P[9103] = { love: 30, careAt: 0, patAt: 0, treatAt: 0, giftAcc: 0, gift: null, name: null, skillAcc: 0, loveDay: localDay(day), loveToday: PET_LOVE_PER_DAY };
  const cost = sig2(levelNeed(Math.max(g.level, ERRAND_LV)) * ERRAND_PRICE * PET_ERRAND_SHARE), c0 = g.state.coins;
  assert.equal(g.petErrandCost(), cost);
  const r = g.petErrand(day);
  assert.ok(r.ok, r.error); assert.equal(g.state.coins, c0 - cost);
  assert.equal(P[9101].love, 10, '다녀오기 전엔 그대로');
  g.advanceErrand(day + ERRAND_TRIP_S.pet * 1000);
  const b = g.state.errandBack; assert.equal(b.kind, 'pet'); assert.equal(b.n, 3);
  assert.equal(P[9101].love, 10 + PET_TREAT_LOVE, '간식 하나');
  assert.equal(P[9102].love, PET_LOVE_MAX, '다 찬 동물은 그대로');
  assert.deepEqual(b.fed, [9101], '애정이 오른 동물만 하트 반응');
  for (const k of [9101, 9102, 9103]) assert.equal(P[k].careAt, day + ERRAND_TRIP_S.pet * 1000, '모두 돌본 것으로 (애정이 줄지 않게)');
  assert.equal(g.petHungry(day + 1000), 1, '오늘 애정이 남은 동물은 9101 하나');
  assert.equal(g.petErrandCost(day + 1000), cost * 2, '같은 날 또 맡기면 두 배');
  assert.ok(g.petErrand(day + 1000).ok, '같은 날 또 맡김');
  g.advanceErrand(day + 1000 + ERRAND_TRIP_S.pet * 1000);
  assert.equal(P[9101].love, 10 + 2 * PET_TREAT_LOVE);
  assert.equal(g.petErrandCost(day + 2000), cost * 4);
  P[9101].loveToday = PET_LOVE_PER_DAY;
  assert.equal(g.petHungry(day + 2000), 0);
  assert.ok(!g.petErrand(day + 2000).ok, '다 배부르면 못 맡김');
  const next = day + 86400_000;
  assert.equal(g.petErrandCost(next), cost, '다음 날 처음 값');
  assert.ok(g.petErrand(next).ok, '다음 날 다시');
  g.advanceErrand(next + ERRAND_TRIP_S.pet * 1000);
  g.state.coins = 0; g.state.petErrand = null;
  assert.ok(!g.petErrand(day + 2 * 86400_000).ok, '코인이 모자라면 못 함');
});

test('🗺️ 보물지도 소문: 하루 한 번 · 다섯 시간 뒤 지도 한 장은 꼭 · 그동안 다른 심부름은 그대로 · 꺼 둔 사이에도 시간이 감', () => {
  const day = new Date(2026, 11, 26, 10).getTime(), n = (g) => g.mapStars.reduce((a, b) => a + b, 0);
  assert.equal(farm(false).callRumor(day).ok, false, '심부름센터가 없으면 안 됨'); const g = farm(); assert.equal(g.callRumor(day).ok, false, '발굴지가 없으면 안 됨'); assert.equal(g.view().errand.rumor, null);
  g.state.decor.push({ uid: 9003, id: 'dig-site', i: 40, j: 40 }); const cost = sig2(levelNeed(Math.max(g.level, ERRAND_LV)) * RUMOR_PRICE), c0 = g.state.coins, had = n(g); assert.equal(g.rumorCost(), cost);
  g.state.coins = cost - 1; assert.equal(g.callRumor(day).ok, false, '코인이 모자라면 안 됨'); g.state.coins = c0;
  assert.ok(g.callRumor(day).ok); assert.equal(g.state.coins, c0 - cost); assert.equal(g.callRumor(day + 1000).ok, false, '소문이 퍼지는 동안 또 못 맡김'); assert.equal(g.view().errand.rumor.doneAt, day + RUMOR_S * 1000);
  assert.ok(g.callErrand(null, day + 1000).ok, '손님은 그대로 모셔 옴'); g.advanceErrand(day + 1000 + ERRAND_TRIP_S.guest * 1000); assert.ok(g.state.errandBack.from);
  g.advanceRumor(day + RUMOR_S * 1000 - 1); assert.equal(n(g), had, '아직'); g.advanceRumor(day + RUMOR_S * 1000 + 9e6); assert.equal(n(g), had + 1); g.advanceRumor(day + RUMOR_S * 1000 + 9e6 + 1000); assert.equal(n(g), had + 1, '한 장만');
  const b = g.state.rumor.back; assert.ok(b.star >= 1 && b.star <= 3 && b.theme); assert.equal(g.callRumor(day + RUMOR_S * 1000 + 9e6).ok, false, '같은 날 또는 안 됨'); assert.equal(g.rumorCost(), cost, '값은 그대로'); assert.ok(g.callRumor(day + 86400_000).ok, '다음 날엔 됨'); assert.equal(g.state.rumor.id, 2);
});
