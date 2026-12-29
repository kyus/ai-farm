// 🏡 사계절 온실텃밭: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, levelNeed, GREENHOUSE, CROPS, ghCap, levelPreview } from '../src/game.js';

const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));
const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-gh-')), 'save.json'));
const WINTER = new Date(2026, 11, 20, 13).getTime();
// 🏠 온실은 농가 3단계부터 (Lv.26 이후 건물)
const lv29 = () => { const g = newGame(); g.state.lifetime.coins = (levelNeed(29) + levelNeed(30)) / 2; g.state.coins = GREENHOUSE.cost * 2; g.state.houseTier = 3; return g; };

test('🏡 온실: Lv.29 한 채 · Lv.30 두 채 더 · Lv.31 한 채 더 · 그림 있음 · 상점에선 안 삼', () => {
  const d = DECOR.find((x) => x.id === 'greenhouse');
  assert.equal(d.level, 29); assert.equal(d.max, 4);
  assert.deepEqual([28, 29, 30, 31, 35].map(ghCap), [0, 1, 3, 4, 4]);
  assert.ok(levelPreview(30).some((u) => u.kind === 'ghMore' && u.n === 2));
  assert.ok(levelPreview(31).some((u) => u.kind === 'ghMore' && u.n === 1), 'Lv.31 에 한 채 더');
  assert.ok(fs.existsSync('public/assets/props/greenhouse.webp'));
  for (const n of ['greenhouse-back', 'greenhouse-front', 'greenhouse-door']) assert.ok(fs.existsSync(`public/assets/props/${n}.webp`));
  assert.equal(lv29().buyDecor('greenhouse').ok, false);
});

test('🏡 씌우기: 레벨·코인 확인 · 한 채마다 값 · from 을 주면 공짜로 옮김', () => {
  const low = newGame(); low.state.coins = GREENHOUSE.cost;
  assert.equal(low.placeGreenhouse(0).ok, false, 'Lv.29 전엔 안 됨');
  const g = lv29(); g.state.fields.push({ i: 0, j: 0 });
  const c0 = g.state.coins;
  assert.ok(g.placeGreenhouse(0).ok);
  assert.equal(g.state.coins, c0 - GREENHOUSE.cost);
  assert.equal(g.placeGreenhouse(0).ok, false, '같은 밭엔 또 못 씌움');
  assert.equal(g.placeGreenhouse(1).ok, false, 'Lv.29 는 한 채까지');
  assert.ok(g.placeGreenhouse(1, 0).moved);
  assert.equal(g.state.coins, c0 - GREENHOUSE.cost, '옮길 땐 공짜');
  assert.deepEqual(g.state.fields.map((f) => !!f.gh), [false, true]);
});

test('🏡 효과: 제철 아닌 작물은 수확 ×1.5 · 제철 작물은 성장 +30%', () => {
  const g = lv29(); g.placeGreenhouse(0);
  const harvestN = (id) => {
    const t = g.day; const was = t.crops[id] || 0;
    for (let n = 0; n < 20; n++) { g.state.plots[0] = { ...g.state.plots[0], crop: id, progress: CROP[id].grow }; g.harvest(0); }
    return (t.crops[id] || 0) - was;
  };
  g.inSeason = (id) => id === 'carrot'; // 겨울: 당근은 제철, 옥수수는 아님
  g.state.mastery = { corn: 0, carrot: 0 };
  const corn = harvestN('corn'), carrot = harvestN('carrot');
  assert.ok(corn >= 29 && corn <= 31, `옥수수 20번 → ${corn}`);
  assert.ok(carrot <= 21, `제철 당근은 수확 덤 없음 → ${carrot}`);
  assert.equal(g.ghGrow(0, 'carrot', WINTER), 1 + GREENHOUSE.grow);
  assert.equal(g.ghGrow(0, 'corn', WINTER), 1);
  assert.equal(g.ghGrow(16, 'carrot', WINTER), 1, '온실 밖');
});

test('🏡 Lv.30: 두 채 더 (한 채마다 값) · 네 번째는 안 됨 · 옮길 땐 빈 밭으로만', () => {
  const g = newGame(); g.state.lifetime.coins = levelNeed(30); g.state.coins = GREENHOUSE.cost * 4; g.state.houseTier = 3;
  for (let n = 0; n < 3; n++) g.state.fields.push({ i: 0, j: 6 * n });
  assert.ok(g.placeGreenhouse(0).ok); assert.ok(g.placeGreenhouse(1).ok); assert.ok(g.placeGreenhouse(2).ok);
  assert.equal(g.state.coins, GREENHOUSE.cost, '세 채 값');
  const r = g.placeGreenhouse(3);
  assert.equal(r.ok, false, '네 번째는 안 됨');
  assert.match(r.error, /농장 레벨 31부터 1채 더/, 'Lv.31 에 한 채 더 열린다고 알려 줌');
  assert.equal(g.placeGreenhouse(1, 0).ok, false, '온실 있는 밭으로는 못 옮김');
  assert.ok(g.placeGreenhouse(3, 0).moved);
  assert.equal(g.state.coins, GREENHOUSE.cost);
  assert.deepEqual(g.state.fields.map((f) => !!f.gh), [false, true, true, true]);
});

test('🏡 Lv.31: 한 채 더 → 네 채 · 다섯 번째는 안 됨', () => {
  const g = newGame(); g.state.lifetime.coins = levelNeed(31); g.state.coins = GREENHOUSE.cost * 5; g.state.houseTier = 3;
  for (let n = 0; n < 4; n++) g.state.fields.push({ i: 0, j: 6 * n });
  for (let k = 0; k < 4; k++) assert.ok(g.placeGreenhouse(k).ok, `${k + 1}번째`);
  const r = g.placeGreenhouse(4);
  assert.equal(r.ok, false, '다섯 번째는 안 됨');
  assert.match(r.error, /채까지/);
});

test('🏡 벗기기: 보관함으로 (값은 안 돌려줌) · 다시 씌울 땐 공짜 · 보관한 것도 채 수에 셈', () => {
  const g = lv29(); g.state.fields.push({ i: 0, j: 0 });
  assert.ok(g.placeGreenhouse(0).first, '처음 씌울 땐 안내');
  const c0 = g.state.coins;
  assert.equal(g.storeGreenhouse(1).ok, false, '온실 없는 밭');
  assert.ok(g.storeGreenhouse(0).ok);
  assert.equal(g.state.ghStored, 1); assert.equal(g.state.coins, c0, '값은 그대로');
  assert.equal(g.state.fields.some((f) => f.gh), false);
  const r = g.placeGreenhouse(1);
  assert.ok(r.ok); assert.equal(r.first, false, '다시 씌울 땐 안내 없음');
  assert.equal(g.state.coins, c0, '보관한 것은 공짜'); assert.equal(g.state.ghStored, 0);
  g.storeGreenhouse(1);
  assert.equal(g.placeGreenhouse(0).ok, true);
  g.storeGreenhouse(0); g.state.ghStored = 1;
  g.state.fields[1].gh = false;
  assert.ok(g.placeGreenhouse(1).ok, '보관한 것 하나 → 씌움');
  assert.equal(g.placeGreenhouse(0).ok, false, 'Lv.29: 씌운 것 하나면 더는 안 됨');
});

test('🏠 Lv.26 이후 건물(별 관측소·발굴지·온실·물레방아)은 농가 3단계 증축이 돼야 지음 · 3단계 증축 창에 나옴', async () => {
  const { HOUSE_TIERS, HOUSE_LATE_LEVEL, HOUSE_LATE_TIER } = await import('../src/game.js');
  const late = DECOR.filter((d) => (d.level || 0) >= HOUSE_LATE_LEVEL && !d.merchant && d.cat !== 'sets').map((d) => d.id).sort();
  assert.deepEqual(late, ['dig-site', 'greenhouse', 'observatory', 'waterwheel']);
  for (const id of late) assert.equal(DECOR.find((d) => d.id === id).house, HOUSE_LATE_TIER, id);
  assert.deepEqual([...HOUSE_TIERS.find((h) => h.tier === HOUSE_LATE_TIER).unlocks].sort(), late);
  assert.ok(!DECOR.some((d) => (d.level || 0) < HOUSE_LATE_LEVEL && d.house === HOUSE_LATE_TIER), 'Lv.26 전 건물은 그대로');
  const g = newGame(); g.state.lifetime.coins = levelNeed(30); g.state.coins = 5e9; g.state.fields.push({ i: 0, j: 0 });
  g.state.houseTier = 2;
  for (const id of ['observatory', 'dig-site', 'waterwheel']) assert.equal(g.buyDecor(id).ok, false, `${id}: 2단계면 못 지음`);
  assert.equal(g.placeGreenhouse(0).ok, false, '온실: 2단계면 못 씌움');
  g.state.houseTier = 3;
  for (const id of ['observatory', 'dig-site', 'waterwheel']) assert.ok(g.buyDecor(id).ok, `${id}: 3단계면 지음`);
  assert.ok(g.placeGreenhouse(0).ok, '온실: 3단계면 씌움');
});

test('🏠💰 농가 3단계: 작물 판매 코인 +15% (농장 레벨 값은 그대로)', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));
  const s = g.state;
  const base = g.cropSell('carrot');
  s.houseTier = 2;
  assert.equal(g.cropPay('carrot'), base);
  s.stock.carrot = 10;
  const a = g.sellStock('carrot', 10);
  assert.equal(a.coins, base * 10);
  s.houseTier = 3;
  assert.equal(g.cropPay('carrot'), Math.round(base * 1.15));
  s.stock.carrot = 10;
  const b = g.sellStock('carrot', 10);
  assert.equal(b.coins, Math.round(base * 1.15) * 10);
  // 레벨이 오르는 값(lifetime.coins)은 그대로: 판매는 lifetime 을 건드리지 않음
  assert.equal(g.cropSell('carrot'), base);
});

test('🧪 비료: 효율 × min(자라는 시간, 20분) · 다시 줄 때마다 비료 3배', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));
  const s = g.state;
  s.res.fert = 1000;
  const grow = (id) => CROPS.find((c) => c.id === id).grow;
  const plant = (i, id) => { s.plots[i] = { ...s.plots[i], crop: id, progress: 0 }; delete s.plots[i].fed; };
  // 창고 없음: 효율 50%
  plant(0, 'strawberry'); g.fertilize(0);
  assert.equal(s.plots[0].progress, grow('strawberry') * 0.5); // 15분 × 50%
  plant(1, 'grape'); g.fertilize(1);
  assert.equal(s.plots[1].progress, 20 * 60 * 0.5); // 2시간이어도 20분어치 × 50% = 10분
  // 두 번째는 비료 ×3, 세 번째는 ×9 — 줄 때마다 또 앞당김 (포도 비료 6 → 18 → 54)
  let f = s.res.fert;
  assert.equal(g.fertilize(1).ok, true);
  assert.equal(f - s.res.fert, 6 * 3);
  assert.equal(s.plots[1].fed, 2);
  assert.equal(s.plots[1].progress, 20 * 60 * 0.5 * 2);
  f = s.res.fert;
  assert.equal(g.fertilize(1).ok, true);
  assert.equal(f - s.res.fert, 6 * 9);
  // 모자라면 안 줌 (네 번째 162개)
  s.res.fert = 100; f = s.res.fert;
  assert.equal(g.fertilize(1).ok, false);
  assert.equal(s.res.fert, f);
  // 예전 저장의 fed: true 는 한 번 준 것으로 (다음은 ×3)
  s.res.fert = 1000; plant(4, 'grape'); s.plots[4].fed = true; f = s.res.fert;
  assert.equal(g.fertilize(4).ok, true);
  assert.equal(f - s.res.fert, 18);
  assert.equal(s.plots[4].fed, 2);
  // 창고 Lv.9+ (효율 100%): 15분 딸기는 바로 다 자라고, 포도는 20분만
  s.buildings.barn = true; s.upgrades.barn = 11;
  plant(2, 'strawberry'); g.fertilize(2);
  assert.equal(s.plots[2].progress, grow('strawberry'));
  plant(3, 'grape'); g.fertilize(3);
  assert.equal(s.plots[3].progress, 20 * 60);
});

test('✨ 특등급 재배: 넘치는 자원(100만 위)만 10배 더 써서, 거두면 특등급 작물로 창고에 (팔면 ×3 · 레벨 값은 그대로)', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));
  const s = g.state;
  s.buildings.barn = true; s.upgrades.barn = 3;
  s.res.sun = 500_000; s.res.water = 300_000;
  assert.equal(g.setFieldPremium(0, true).ok, false); // 넘치지 않으면 못 켬
  s.res.sun = 2_000_000;
  assert.equal(g.setFieldPremium(0, true).ok, true);
  const carrot = CROPS.find((c) => c.id === 'carrot');
  s.plots[0] = { crop: null, progress: 0 };
  const sun0 = s.res.sun, water0 = s.res.water;
  assert.equal(g.plant(0, 'carrot').ok, true);
  assert.equal(s.plots[0].premium, 'sun'); // 더 많이 쌓인 햇빛을 씀
  assert.equal(sun0 - s.res.sun, carrot.cost.sun * 11); // 씨앗 값 + 10배
  assert.equal(water0 - s.res.water, carrot.cost.water);
  // 거두기: 보통 당근 대신 특등급 당근이 창고에. 레벨 값은 보통 당근 값
  s.plots[0].progress = carrot.grow;
  s.stock = {};
  const l0 = s.lifetime.coins;
  g.harvest(0);
  assert.equal(s.stock['prem-carrot'], 1);
  assert.ok(!s.stock.carrot);
  assert.equal(s.lifetime.coins - l0 >= g.cropSell('carrot'), true);
  assert.equal((s.lifetime.coins - l0) % g.cropSell('carrot'), 0);
  // 팔면 ×3
  const c0 = s.coins;
  assert.equal(g.sellStock('prem-carrot', 1).coins, g.cropPay('carrot') * 3);
  assert.equal(s.coins - c0, g.cropPay('carrot') * 3);
  // 100만 아래로는 안 씀
  s.res.sun = 1_000_010;
  s.plots[1] = { crop: null, progress: 0 };
  g.plant(1, 'tomato');
  assert.ok(!s.plots[1].premium);
  assert.equal(g.setFieldPremium(0, false).ok, true);
  assert.ok(!s.fields[0].premium);
});

test('🍽️ 미식가: 특등급을 키우면 게시판에 따로 한 장 · 특등급만 받고 판매값 × 1.5 · 가끔 🎫', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));
  g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
  const s = g.state;
  const now = Date.now();
  g.advanceGourmet(now, () => 0.5);
  assert.equal(s.nextGourmetAt, null); // 특등급을 안 키우면 안 옴
  s.stock['prem-strawberry'] = 3;
  g.advanceGourmet(now, () => 0.5); // 시각을 정함
  assert.ok(s.nextGourmetAt > now);
  g.advanceGourmet(s.nextGourmetAt + 1, () => 0.1); // 붙음 (0.1 → 티켓 당첨, 한 가지)
  const o = s.orders.find((x) => x.gourmet);
  assert.ok(o);
  assert.deepEqual(Object.keys(o.items), ['prem-strawberry']);
  assert.equal(g.normalOrders.includes(o), false); // 주문 자리와 따로
  assert.equal(o.ticket, true);
  const n = o.items['prem-strawberry'];
  assert.equal(o.coins, Math.round((n * g.premiumPay('strawberry') * 1.5) / 10) * 10);
  // 보통 딸기로는 못 냄
  s.stock = { strawberry: 99 };
  assert.equal(g.deliverOrder(o.id).ok, false);
  s.stock = { 'prem-strawberry': n };
  const c0 = s.coins, t0 = s.seasonTickets || 0;
  const r = g.deliverOrder(o.id);
  assert.equal(r.ok, true);
  assert.equal(s.coins - c0, o.coins);
  assert.equal((s.seasonTickets || 0) - t0, 1);
  assert.ok(!s.orders.some((x) => x.gourmet));
});
