// 📮 심부름센터: 코인을 내면 특등급 주문을 바로 한 장 — `npm test`
import { test } from 'node:test';
import { localDay } from '../src/records.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { visitView } from '../src/village.js';
import { NARU_HOME, NARU_ART, RUMOR_PRICE, RUMOR_S, Game, DECOR, DECOR_LEVELS, ERRAND, ERRAND_LV, ERRAND_PRICE, ERRAND_DAY, ERRAND_GIFT, GOURMET_NAME, BOX_HEARTS, REGULAR_STEPS, KITCHEN_BOXES, CROPS, levelNeed, PET_ERRAND_SHARE, PET_TREAT_LOVE, PET_LOVE_PER_DAY, PET_LOVE_MAX, ERRAND_TRIP_S } from '../src/game.js';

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

test('🥚 황금알 줍기: 찾은 알 중 몇 개는 심부름꾼 몫 · 그날 맡길 때마다 하나씩 더 · 미리 내는 돈 없음', async () => {
  const { eggTake, ERRAND_TRIP_S } = await import('../src/game.js');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map((k) => eggTake(10, k)), [3, 4, 5, 6, 7, 7, 7], '열 개면 3개부터 7개까지');
  assert.deepEqual([0, 1, 2, 3, 5].map((n) => eggTake(n, 1)), [0, 0, 1, 1, 2]); for (let n = 1; n < 40; n++) for (let k = 1; k < 9; k++) assert.ok(eggTake(n, k) < n && eggTake(n, k + 1) >= eggTake(n, k), '하나는 꼭 남기고, 줄지는 않음');
  const g = farm(), s = g.state, now = new Date(2026, 5, 10, 9).getTime(), trip = ERRAND_TRIP_S.eggs * 1000, coin = () => 0;
  s.lifetime.coins = (levelNeed(20) + levelNeed(21)) / 2; // 레벨업 선물이 섞이지 않게 구간 한가운데
  assert.equal(g.view().errand.eggs, null, '황금 닭장이 없으면 봉투가 안 보임'); assert.ok(!g.eggErrand(now).ok);
  const uids = Array.from({ length: 10 }, (_, k) => 9101 + k), lay = (list) => { for (const u of list) s.goldenEggs[u] = { acc: 0, egg: true, at: { di: 1, dj: 1 } }; };
  for (const uid of uids) s.decor.push({ uid, id: 'golden-coop', i: uid - 9060, j: 10 }); s.goldenEggs = { 9110: { acc: 0.5, egg: false } }; lay(uids.slice(0, 8));
  assert.deepEqual(g.view().errand.eggs, { n: 8, nth: 1, take: 2 });
  const c0 = s.coins; assert.ok(g.eggErrand(now).ok); assert.equal(s.coins, c0, '맡길 때는 돈이 안 나감'); assert.ok(!g.eggErrand(now).ok, '다녀오는 동안은 다른 일을 못 맡김');
  g.advanceErrand(now + trip - 1, coin); assert.ok(s.errandJob, '아직');
  lay([9109]); g.advanceErrand(now + trip, coin); // 다녀오는 사이 나온 알까지 아홉 개여도 맡길 때 말한 둘만 심부름꾼 몫 (rand 0 이면 앞의 둘)
  const want = uids.slice(2, 9).reduce((a, u) => a + g.goldenEggValue(u), 0);
  assert.deepEqual([s.errandBack.n, s.errandBack.take, s.errandBack.nth], [9, 2, 1]); assert.deepEqual(s.errandBack.got, { coins: want, sun: 0, water: 0 }); assert.equal(s.coins - c0, want);
  assert.ok(uids.slice(0, 9).every((u) => !s.goldenEggs[u].egg), '챙긴 알도 농장에서 사라짐'); assert.equal(s.goldenEggs[9110].acc, 0.5, '아직 안 나온 알은 그대로 자람');
  assert.ok(!g.eggErrand(now + trip).ok, '주울 알이 없으면 못 맡김');
  // 같은 날 또 맡기면 하나 더 · 다음 날은 처음부터
  lay(uids); assert.ok(g.eggErrand(now + trip).ok); g.advanceErrand(now + 2 * trip, coin); assert.deepEqual([s.errandBack.nth, s.errandBack.take], [2, 4]);
  assert.equal(g.eggErrandNth(now + 2 * trip), 3); assert.equal(g.eggErrandNth(now + 86400_000), 1);
  // 하나뿐이면 안 챙김 · 그사이 손수 다 주웠으면 빈손으로
  lay([9101]); g.eggErrand(now + 2 * trip); g.advanceErrand(now + 3 * trip, () => 0.99); assert.equal(s.errandBack.take, 0); assert.ok(s.errandBack.got.water > 0);
  lay([9101]); g.eggErrand(now + 2 * trip); lay([9102, 9103]); g.advanceErrand(now + 3 * trip, coin); assert.deepEqual([s.errandBack.n, s.errandBack.take], [3, 0], '하나뿐일 때 맡겼으면 그사이 더 나와도 안 챙김');
  lay(uids); g.eggErrand(now + 2 * trip); assert.equal(s.errandJob.take, 7); for (const u of uids.slice(2)) g.collectGoldenEgg(u, coin); g.advanceErrand(now + 3 * trip, coin); assert.deepEqual([s.errandBack.n, s.errandBack.take], [2, 1], '손수 주워 모자라면 하나는 남김');
  lay([9101]); g.eggErrand(now + 3 * trip); g.collectGoldenEgg(9101, coin); const c1 = s.coins; g.advanceErrand(now + 4 * trip, coin); assert.equal(s.errandBack.n, 0); assert.equal(s.coins, c1);
});

test('🏠 나루네 살림: 심부름값이 몰래 쌓여 다음 날 집이 바뀜 · 빈손으로 오면 안 쌓임 · 몰아 맡겨도 한 번에 2까지', () => {
  const g = farm(), s = g.state, day = new Date(2026, 11, 26, 10).getTime(), T = ERRAND_TRIP_S.guest * 1000; let now = day;
  const guest = () => { s.orders = s.orders.filter((o) => !o.gourmet); assert.ok(g.callErrand(null, now).ok); now += T; g.advanceErrand(now); };
  guest(); assert.equal(s.naru.n, 1); guest(); assert.equal(s.naru.n, 3); guest(); guest(); assert.equal(s.naru.n, 7, '1 + 2 + 2 + 2'); assert.equal(g.view().naruHome, 0);
  s.orders = s.orders.filter((o) => !o.gourmet); g.callErrand(null, now); s.orders.push({ id: 1, gourmet: true, items: {} }); now += T; g.advanceErrand(now); assert.ok(s.errandBack.refund); assert.equal(s.naru.n, 7);
  s.naru.n = NARU_HOME[0] - 0.5; guest(); assert.equal(s.naru.home, 1); assert.equal(g.naruHome(now), 0, '그날은 그대로'); assert.equal(g.naruHome(now + 24 * 3600_000), 1, '다음 날 보면 바뀌어 있음');
  s.naru.n = 1e6; now += 24 * 3600_000; guest(); assert.equal(s.naru.home, Math.min(2, NARU_ART), '그림이 있는 단계까지 · 하루에 한 단계');
  for (const want of [3, 3]) { now += 24 * 3600_000; s.errand.n = 0; s.orders = s.orders.filter((o) => !o.gourmet); g.naruEarn(1, now); assert.equal(s.naru.home, Math.min(want, NARU_ART), '4단계가 마지막'); }
});

test('🏠 나루네 살림: 전부터 맡겨 온 농장은 다녀온 횟수로 어림 · 손님에겐 집 단계만', () => {
  const g = farm(), s = g.state; s.errandBack = { id: 16, kind: 'eggs', at: 1 }; s.rumor = { id: 4, day: '2026-12-01', back: { star: 1, theme: 'moss', at: 1 } };
  assert.equal(g.naru().n, 24); const v = visitView(g.view(), { name: 'x' }); assert.equal(v.naruHome, 0); assert.ok(!('naru' in v) && !('naru' in g.view()), '쌓인 값은 어디에도 안 내보냄');
});
