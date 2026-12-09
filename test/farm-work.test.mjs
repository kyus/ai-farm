// 일꾼 농사·자동 장비 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, COOP_FERT_EVERY_S, CROPS, DECOR, DECOR_CATS, COW_EVERY_S, COW_COINS, PET_PAT_LOVE, PET_PAT_COOLDOWN_MS, PET_TREAT_COST, PET_TREAT_LOVE, PET_TREAT_COOLDOWN_MS, PET_GIFT_EVERY_S, PET_GIFT_COINS, PET_GIFT_FERT, STOCK_PER_LV, STOCK_CAPS, ORDER_EVERY_S, LEVELS, GOODS, KEEP_WORK_MIN, WORKSHOPS, MERCHANT_LEVEL, MERCHANT_STAY_S, MERCHANT_WAIT_S, MERCHANT_FIRST_S, MERCHANT_GAP_S, MERCHANT_TRADES, MERCHANT_RARES, WISH_MS, WISH_COST_MIN, SEASON_WISH_MS, SEASON_WISH_MULT, SNOWMAN_MAX, SNOWMAN_MELT_MS, LATE_ALL_S, nightOf, isLateHour, isRaining, FAIRY_EVERY_S, FAIRY_WATER, FAIRY_FERT, FAIRY_QUEEN_CHANCE, plotTile, CRYSTAL_SUN, CRYSTAL_MAX, sunflowerSun, GOODS_ORDER_SHARE, ORDER_LIFE_H, DOG_FETCH_S, CAT_NIGHT_MULT, RABBIT_GROW, HEDGEHOG_FERT, FOX_MERCHANT_GAP, RACCOON_COIN_MULT, PET_NAME_MAX, PET_SKILLS, fxCap, fxCapNextAt } from '../src/game.js';

const carrot = CROPS[0];
function newGame() {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  g.state.res = { sun: 1000, water: 1000, fert: 0 };
  return g;
}
const ripe = (g, i) => (g.state.plots[i] = { crop: carrot.id, progress: carrot.grow, last: carrot.id });
const W = [{ id: 's1', project: 'a' }];

test('일꾼이 없으면 다 자란 작물은 그대로', () => {
  const g = newGame();
  ripe(g, 0);
  g.farmWork([], Date.now());
  g.farmWork([], Date.now() + 10_000);
  assert.equal(g.state.plots[0].crop, carrot.id);
});

test('일꾼은 걸어갈 시간 뒤에 수확하고, 그다음 빈 칸에 심는다', () => {
  const g = newGame();
  ripe(g, 0);
  const t = Date.now();
  g.farmWork(W, t);
  assert.deepEqual(g.view().jobs, [{ worker: 's1', plot: 0, kind: 'harvest' }]);
  assert.equal(g.state.plots[0].crop, carrot.id, '도착 전엔 아직');
  g.farmWork(W, t + 6000);
  assert.ok(g.state.coins >= carrot.sell, '도착하면 수확');
  assert.deepEqual([g.state.plots[0].crop, g.state.plots[0].progress], [carrot.id, 0], '거둔 자리에 다시 심음');
  assert.equal(g.view().jobs[0].kind, 'plant', '이어서 빈 칸 파종을 맡음');
  g.farmWork(W, t + 12_000);
  assert.ok(g.state.plots.filter((p) => p.crop).length >= 2);
});

test('일꾼 여럿은 서로 다른 칸을 맡는다', () => {
  const g = newGame();
  ripe(g, 0); ripe(g, 1);
  g.farmWork([{ id: 'a' }, { id: 'b' }], Date.now());
  const plots = g.view().jobs.map((j) => j.plot);
  assert.equal(new Set(plots).size, 2);
});

test('자원이 모자라면 심지 않고, 모이면 심는다', () => {
  const g = newGame();
  g.state.res = { sun: 0, water: 0, fert: 0 };
  g.farmWork(W, Date.now());
  assert.equal(g.view().jobs.length, 0);
  g.state.res = { sun: 1000, water: 1000, fert: 0 };
  g.farmWork(W, Date.now());
  assert.equal(g.view().jobs[0].kind, 'plant');
});

test('퇴근한 일꾼의 일은 취소된다', () => {
  const g = newGame();
  ripe(g, 0);
  const t = Date.now();
  g.farmWork(W, t);
  g.farmWork([], t + 6000);
  assert.equal(g.state.plots[0].crop, carrot.id);
  assert.equal(g.view().jobs.length, 0);
});

test('직접 심은 씨앗을 기억해 새 칸에 심는다', () => {
  const g = newGame();
  g.state.lifetime.coins = 1e9; // 모든 작물 열림
  const other = CROPS[1];
  assert.equal(g.plant(0, other.id).ok, true);
  assert.equal(g.seedFor(1), other.id);
});

test('자동 파종기는 자원이 모자라 비었던 칸도 나중에 채운다', () => {
  const g = newGame();
  g.state.upgrades.autoPlant = 1;
  g.state.res = { sun: 0, water: 0, fert: 0 };
  g.advance(1, true);
  assert.equal(g.state.plots.filter((p) => p.crop).length, 0);
  g.state.res = { sun: 1000, water: 1000, fert: 0 };
  g.advance(1, true);
  assert.equal(g.state.plots.filter((p) => p.crop).length, g.state.plots.length);
});

test('장비가 있어도 일꾼이 나와 있으면 일꾼이 수확·파종한다', () => {
  const g = newGame();
  g.state.upgrades.autoHarvest = 1;
  g.state.upgrades.autoPlant = 1;
  ripe(g, 0);
  g.state.lastTick = Date.now() - 1000;
  g.tick(W);
  assert.equal(g.state.plots[0].crop, carrot.id, '장비가 먼저 거두지 않음');
  assert.equal(g.view().jobs[0].kind, 'harvest');
  g.farmWork(W, Date.now() + 6000);
  assert.ok(g.state.log.some((l) => l.text.startsWith('🧑‍🌾') && l.text.includes('수확')), '일꾼이 거둠');
  assert.ok(!g.state.log.some((l) => l.text.startsWith('🤖')), '장비는 쉼');
});

test('일꾼이 없으면 장비가 바로 거두고 심는다', () => {
  const g = newGame();
  g.state.upgrades.autoHarvest = 1;
  g.state.upgrades.autoPlant = 1;
  ripe(g, 0);
  g.state.lastTick = Date.now() - 1000;
  const coins = g.state.coins;
  g.tick([]);
  assert.ok(g.state.coins > coins);
  assert.equal(g.state.plots[0].crop, carrot.id, '다시 심김');
});

test('거둔 자리에 바로 다시 심는다', () => {
  const g = newGame();
  ripe(g, 0);
  const t = Date.now();
  g.farmWork(W, t);
  g.farmWork(W, t + 6000);
  assert.equal(g.state.plots[0].crop, carrot.id);
  assert.equal(g.state.plots[0].progress, 0);
});

test('다 자란 칸이 계속 있어도 빈 칸 파종이 밀리지 않는다', () => {
  const g = newGame();
  g.state.plots.forEach((_, i) => ripe(g, i));
  const last = g.state.plots.length - 1;
  g.state.plots[last] = { crop: null, progress: 0, last: carrot.id };
  let t = Date.now();
  const kinds = [];
  for (let k = 0; k < 4; k++) {
    g.farmWork(W, t);
    kinds.push(g.view().jobs[0].kind);
    t += 6000;
  }
  assert.ok(kinds.includes('plant'), kinds.join(','));
});

test('기억한 작물을 살 자원이 없으면 다른 작물로 대신 심지 않고 비워 뒀다가, 자원이 모이면 그 작물을 심는다', () => {
  const g = newGame();
  g.state.lifetime.coins = 1e9; // 모든 작물 열림
  const melon = CROPS.find((c) => c.id === 'watermelon'), corn = CROPS.find((c) => c.id === 'corn');
  g.state.plots[0] = { crop: null, progress: 0, last: melon.id };
  g.state.res = { sun: corn.cost.sun + 1, water: 1000, fert: 0 }; // 옥수수까지만 살 수 있음
  const t = Date.now();
  g.farmWork(W, t);
  g.farmWork(W, t + 6000);
  assert.equal(g.state.plots[0].crop, null, '옥수수로 대신 심지 않음');
  g.state.res = { sun: 1000, water: 1000, fert: 0 };
  g.farmWork(W, t + 12_000);
  g.farmWork(W, t + 18_000);
  assert.equal(g.state.plots[0].crop, melon.id);
});

test('닭장 하나당 2분마다 비료 1, 닭장이 없으면 없음', async () => {
  const { COOP_FERT_EVERY_S } = await import('../src/game.js');
  const g = newGame();
  g.state.decor = g.state.decor.filter((d) => d.id !== 'chicken-coop');
  const f0 = g.state.res.fert;
  g.advance(COOP_FERT_EVERY_S * 3, true);
  assert.equal(g.state.res.fert, f0);
  g.state.decor.push({ id: 'chicken-coop', i: 2, j: 2, uid: 900, flip: false }, { id: 'chicken-coop', i: 4, j: 2, uid: 901, flip: false });
  g.advance(COOP_FERT_EVERY_S * 3, true);
  assert.equal(g.state.res.fert, f0 + 6);
  assert.equal(g.view().coopEggs, 6);
});

test('벌통 3칸 안의 밭 칸만 20% 빨리 자라고, 두 개면 40%까지', async () => {
  const { plotTile, HIVE_RANGE } = await import('../src/game.js');
  const g = newGame();
  g.state.decor = g.state.decor.filter((d) => d.id !== 'beehive');
  const t0 = plotTile(g.state.fields, 0);
  assert.equal(g.hiveBonus()[0], 0);
  g.state.decor.push({ id: 'beehive', i: t0.i - 2, j: t0.j, uid: 910, flip: false });
  assert.equal(g.hiveBonus()[0], 0.2);
  g.state.decor.push({ id: 'beehive', i: t0.i, j: t0.j - 2, uid: 911, flip: false }, { id: 'beehive', i: t0.i - 1, j: t0.j - 1, uid: 912, flip: false });
  assert.equal(g.hiveBonus()[0], 0.4, '최대 40%');
  g.state.decor = g.state.decor.filter((d) => d.id !== 'beehive');
  g.state.decor.push({ id: 'beehive', i: t0.i - HIVE_RANGE - 1, j: t0.j, uid: 913, flip: false });
  assert.equal(g.hiveBonus()[0], 0, '범위 밖');
  // 실제 성장
  g.state.decor.push({ id: 'beehive', i: t0.i - 1, j: t0.j, uid: 914, flip: false });
  g.state.plots[0] = { crop: carrot.id, progress: 0, last: carrot.id };
  g.advance(10, false);
  const base = 10 * (1 + 0.15 * g.state.upgrades.sprinkler);
  assert.ok(Math.abs(g.state.plots[0].progress - base * 1.2) < 1e-9);
});

test('새 농장엔 창고·마을회관이 없고, 사서 지으면 Lv.1 효과', () => {
  const g = newGame();
  assert.deepEqual(Object.keys(g.state.buildings).sort(), ['house', 'stall']);
  assert.equal(g.fertPower, 0.5);
  assert.match(g.upgrade('barn').error, /먼저 지어/);
  g.state.coins = 1e6;
  assert.equal(g.act({ type: 'buyBuilding', id: 'barn' }).ok, true);
  assert.equal(g.act({ type: 'buyBuilding', id: 'barn' }).ok, false, '하나만');
  assert.equal(g.act({ type: 'placeBuilding', id: 'barn', i: 14, j: 5.8, flip: false }).ok, true);
  assert.equal(g.state.upgrades.barn, 1);
  assert.ok(Math.abs(g.fertPower - 0.56) < 1e-9);
  assert.equal(g.upgrade('barn').ok, true);
  assert.ok(Math.abs(g.fertPower - 0.62) < 1e-9);
});

test('마을회관 Lv 마다 오프라인 한도 +6시간', () => {
  const g = newGame();
  assert.equal(g.view().offlineCapH, 12);
  g.state.coins = 1e6;
  g.act({ type: 'buyBuilding', id: 'hall' });
  g.act({ type: 'placeBuilding', id: 'hall', i: 23.6, j: 13.9 });
  assert.equal(g.view().offlineCapH, 18);
});

test('v2 저장의 창고·마을회관은 그대로 남고 Lv.1 이 된다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-'));
  const file = path.join(dir, 'save.json');
  fs.copyFileSync(new URL('./fixtures/save-v2.json', import.meta.url), file);
  const log = console.log; console.log = () => {};
  const g = new Game(file);
  console.log = log;
  assert.ok(g.state.buildings.barn && g.state.buildings.hall);
  assert.equal(g.state.upgrades.barn, 1);
  assert.equal(g.state.upgrades.hall, 1);
});

test('모든 장식은 꾸미기 분류(cat) 하나에 속하고, 효과 있는 장식은 효과 탭, 동물을 입양하는 집은 반려동물 탭에 있다', () => {
  const cats = new Set(DECOR_CATS.map((c) => c.id));
  for (const d of DECOR) {
    assert.ok(cats.has(d.cat), `${d.id} 의 cat '${d.cat}' 이 DECOR_CATS 에 없음`);
    // 동물(pet)을 입양하는 집은 반려동물 탭에만, 반려동물 탭엔 집만
    if (d.pet) assert.equal(d.cat, 'pets', `${d.id} 는 반려동물 집이니 pets`);
    // 상인 전용 희귀품은 효과가 있어도 생김새대로의 탭에 (살 수 없고 가지고 있을 때만 보이므로)
    else if ((d.perk || d.id === 'solar') && !d.merchant) assert.equal(d.cat, 'fx', `${d.id} 는 효과가 있으니 fx`);
    if (d.cat === 'pets') assert.ok(d.pet, `${d.id} 는 입양할 동물(pet)이 없음`);
  }
  // 집마다 다른 동물
  const pets = DECOR.filter((d) => d.pet).map((d) => d.pet);
  assert.equal(new Set(pets).size, pets.length, '같은 동물을 입양하는 집이 둘');
  for (const c of DECOR_CATS) assert.ok(DECOR.some((d) => d.cat === c.id), `빈 분류 ${c.id}`);
});

test('풍차는 물(한도까지), 해바라기는 햇빛 수집을 늘린다', () => {
  const g = newGame();
  const u = { input: 2000, output: 2500, cacheRead: 0, cacheWrite: 0, toolUses: 0, at: Date.now() };
  const base = g.onUsage(u);
  let uid = 950;
  for (let k = 0; k < 3; k++) g.state.decor.push({ id: 'windmill', i: 30 + k * 3, j: 30, uid: uid++, flip: false });
  for (let k = 0; k < 5; k++) g.state.decor.push({ id: 'sunflower-bed', i: 30 + k, j: 35, uid: uid++, flip: false });
  const b = g.view().decorBonus;
  assert.equal(b.water, 0.3, '새 농장(Lv.1)은 풍차 2대까지만');
  assert.ok(Math.abs(b.sun - sunflowerSun(5)) < 1e-12, '해바라기는 5개 모두');
  const more = g.onUsage(u);
  // 새 농장은 태양광·저수지 Lv0 → 물 ×1.3, 햇빛 ×(1 + 해바라기 5개)
  assert.ok(Math.abs(more.water / base.water - 1.3) < 1e-9);
  assert.ok(Math.abs(more.sun / base.sun - (1 + sunflowerSun(5))) < 1e-9);
});

test('해바라기는 한도 없이 쌓이되 하나의 몫이 점점 준다', () => {
  assert.equal(sunflowerSun(0), 0);
  assert.ok(Math.abs(sunflowerSun(4) - 0.4) < 0.01, '4개 ≈ +40% (예전 +10%×4 와 비슷)');
  assert.ok(Math.abs(sunflowerSun(29) - 1.2) < 0.01, '29개 ≈ +120%');
  for (let n = 1; n < 300; n++) {
    assert.ok(sunflowerSun(n + 1) > sunflowerSun(n), '더 놓으면 늘 조금은 는다');
    assert.ok(sunflowerSun(n + 1) - sunflowerSun(n) < sunflowerSun(n) - sunflowerSun(n - 1), '하나의 몫은 점점 준다');
  }
  assert.ok(sunflowerSun(1000) < 3.2, '1000개여도 +320% 안쪽');
});

test('효과 한도는 농장 레벨에 따라 는다: 풍차·수정 정원 Lv.10마다 하나씩', () => {
  assert.equal(fxCap('windmill', 9), 2);
  assert.equal(fxCap('windmill', 10), 3);
  assert.equal(fxCap('crystal-garden', 25), 4);
  assert.equal(fxCapNextAt('windmill', 17), 20);
  const g = newGame();
  let uid = 970;
  for (let k = 0; k < 5; k++) g.state.decor.push({ id: 'windmill', i: 30 + k * 3, j: 35, uid: uid++, flip: false });
  assert.ok(Math.abs(g.decorBonus.water - 0.3) < 1e-9, 'Lv.1: 2대까지');
  g.state.lifetime.coins = 1e15; // 아주 높은 레벨
  assert.ok(Math.abs(g.decorBonus.water - 0.75) < 1e-9, '레벨이 높으면 놓은 5대 모두');
  const v = g.view();
  assert.equal(v.fxCaps.windmill, fxCap('windmill', g.level));
  assert.equal(v.fxCapNext.windmill, fxCapNextAt('windmill', g.level));
});

test('소 목장은 3분마다 우유를 팔아 코인을 번다 (서버를 꺼 둔 동안도)', () => {
  const g = newGame();
  g.state.decor.push({ id: 'cow-pen', i: 30, j: 30, uid: 960, flip: false });
  const c0 = g.state.coins;
  g.advance(COW_EVERY_S * 2 + 1, false);
  assert.equal(g.state.coins - c0 >= COW_COINS * 2, true);
  assert.equal(g.view().cowMilk, 2);
});

test('2×2 장식은 네 칸을 차지해서 겹쳐 놓을 수 없다', () => {
  const g = newGame();
  g.state.coins = 1e6;
  g.state.lifetime.coins = LEVELS[4]; // 연못은 Lv.5 부터
  assert.ok(g.act({ type: 'buyDecor', id: 'pond' }).ok);
  assert.ok(g.act({ type: 'buyDecor', id: 'bench' }).ok);
  assert.ok(g.act({ type: 'placeDecor', id: 'pond', i: 30, j: 30 }).ok);
  assert.equal(g.act({ type: 'placeDecor', id: 'bench', i: 31, j: 31 }).ok, false, '연못 발자국 안');
  assert.equal(g.act({ type: 'placeDecor', id: 'bench', i: 32, j: 31 }).ok, true, '바로 옆은 됨');
});

test('연속 놓기: 빈 칸이면 하나 사서 바로 놓고, 못 놓을 자리면 코인을 쓰지 않는다', () => {
  const g = newGame();
  const bench = DECOR.find((d) => d.id === 'bench');
  g.state.coins = bench.cost * 2 + 1;
  assert.ok(g.act({ type: 'buyPlaceDecor', id: 'bench', i: 31, j: 31 }).ok);
  assert.equal(g.state.coins, bench.cost + 1);
  assert.equal(g.state.inventory.bench || 0, 0, '사서 바로 놓음');
  assert.equal(g.act({ type: 'buyPlaceDecor', id: 'bench', i: 31, j: 31 }).ok, false, '같은 칸');
  assert.equal(g.state.coins, bench.cost + 1, '못 놓으면 안 삼');
  assert.ok(g.act({ type: 'buyPlaceDecor', id: 'bench', i: 32, j: 31 }).ok);
  assert.equal(g.act({ type: 'buyPlaceDecor', id: 'bench', i: 33, j: 31 }).ok, false, '코인 부족');
  assert.equal(g.state.decor.filter((d) => d.id === 'bench').length, 2);
});

// ---- 반려동물 ----
function petGame(id) {
  const g = newGame();
  g.state.decor.push({ id, i: 30, j: 30, flip: false, uid: 9001 });
  g.state.coins = 1000;
  return g;
}

test('쓰다듬으면 애정이 오르고, 15초 안에 또 쓰다듬으면 그대로', () => {
  const g = petGame('doghouse-corgi');
  assert.equal(g.act({ type: 'petAnimal', uid: 9001 }).gained, PET_PAT_LOVE);
  assert.equal(g.act({ type: 'petAnimal', uid: 9001 }).gained, 0, '쿨다운');
  g.state.pets[9001].patAt -= PET_PAT_COOLDOWN_MS;
  assert.equal(g.act({ type: 'petAnimal', uid: 9001 }).gained, PET_PAT_LOVE);
  assert.equal(g.act({ type: 'petAnimal', uid: 1 }).ok, false, '동물 집이 아닌 장식');
});

test('간식은 코인을 내고 애정이 많이 오르며, 5분에 한 번', () => {
  const g = petGame('cat-tower-gray');
  const r = g.act({ type: 'treatAnimal', uid: 9001 });
  assert.equal(r.gained, PET_TREAT_LOVE);
  assert.equal(g.state.coins, 1000 - PET_TREAT_COST);
  assert.equal(g.act({ type: 'treatAnimal', uid: 9001 }).ok, false, '배불러요');
  g.state.pets[9001].treatAt -= PET_TREAT_COOLDOWN_MS;
  g.state.coins = 0;
  assert.equal(g.act({ type: 'treatAnimal', uid: 9001 }).ok, false, '코인 부족');
});

test('하트가 있으면 시간이 지나 선물: 강아지는 코인, 고양이는 비료. 받으면 비워짐', () => {
  for (const [id, key, each] of [['doghouse', 'coins', PET_GIFT_COINS], ['cat-tower', 'fert', PET_GIFT_FERT]]) {
    const g = petGame(id);
    g.advance(PET_GIFT_EVERY_S, true);
    assert.equal(g.state.pets[9001].gift, null, '하트가 없으면 선물 없음');
    g.state.pets[9001].love = 45; // 하트 2개
    g.advance(PET_GIFT_EVERY_S, true);
    assert.deepEqual(g.view().pets[9001].gift, { [key]: each * 2 });
    g.advance(PET_GIFT_EVERY_S * 3, true);
    assert.deepEqual(g.state.pets[9001].gift, { [key]: each * 2 }, '선물은 하나만 들고 있음');
    const before = key === 'coins' ? g.state.coins : g.state.res.fert;
    assert.ok(g.act({ type: 'collectGift', uid: 9001 }).ok);
    assert.equal((key === 'coins' ? g.state.coins : g.state.res.fert) - before, each * 2);
    assert.equal(g.state.pets[9001].gift, null);
    assert.equal(g.act({ type: 'collectGift', uid: 9001 }).ok, false);
  }
});

test('집을 치우면 그 동물 기록도 사라진다', () => {
  const g = petGame('doghouse');
  g.act({ type: 'petAnimal', uid: 9001 });
  g.act({ type: 'storeDecor', uid: 9001 });
  g.advance(1, true);
  assert.equal(g.state.pets[9001], undefined);
});

// ---- 창고 재고·주문 게시판 ----
function barnGame(lv = 1, board = true) {
  const g = newGame();
  g.state.buildings.barn = { i: 14, j: 5.8 };
  g.state.upgrades.barn = lv;
  if (board) g.state.decor.push({ id: 'order-board', i: 40, j: 40, flip: false, uid: 8001 });
  return g;
}

test('창고가 없으면 수확하자마자 팔리고, 있으면 창고에 쌓인다', () => {
  const g = newGame();
  delete g.state.buildings.barn;
  const c0 = g.state.coins;
  ripe(g, 0); g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.state.coins - c0, carrot.sell);
  const b = barnGame();
  const b0 = b.state.coins, l0 = b.state.lifetime.coins;
  ripe(b, 0); b.act({ type: 'harvest', plot: 0 });
  assert.equal(b.state.coins, b0, '창고로 감');
  assert.equal(b.state.stock.carrot, 1);
  assert.equal(b.state.lifetime.coins - l0, carrot.sell, '레벨은 수확할 때 오름');
});

test('창고가 가득 차면 넘친 만큼 바로 판다', () => {
  const g = barnGame();
  g.state.stock = { tomato: STOCK_PER_LV };
  const c0 = g.state.coins;
  ripe(g, 0); g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.state.coins - c0, carrot.sell);
  assert.equal(g.state.stock.carrot, undefined);
  g.state.upgrades.barn = 2;
  assert.equal(g.view().stockCap, STOCK_CAPS[1]);
});

test('재고 팔기: 작물 하나 또는 전부', () => {
  const g = barnGame();
  g.state.stock = { carrot: 10, tomato: 2 };
  const c0 = g.state.coins, l0 = g.state.lifetime.coins;
  assert.equal(g.act({ type: 'sellStock', crop: 'carrot' }).coins, carrot.sell * 10);
  assert.deepEqual(g.state.stock, { tomato: 2 });
  g.act({ type: 'sellStock' });
  assert.deepEqual(g.state.stock, {});
  assert.equal(g.state.coins - c0, carrot.sell * 10 + CROPS[1].sell * 2);
  assert.equal(g.state.lifetime.coins, l0, '판매는 레벨에 두 번 세지 않음');
  assert.equal(g.act({ type: 'sellStock' }).ok, false);
});

test('주문: 창고가 있으면 붙고, 자리 수만큼만. 마을회관이 자리를 늘린다', () => {
  const g = newGame();
  delete g.state.buildings.barn;
  g.advance(ORDER_EVERY_S * 5, true);
  assert.equal(g.state.orders.length, 0, '창고 없으면 주문 없음');
  const b = barnGame();
  delete b.state.buildings.hall;
  b.advance(1, true);
  assert.equal(b.state.orders.length, 1, '첫 주문은 바로');
  b.advance(ORDER_EVERY_S * 5, true);
  assert.equal(b.state.orders.length, 1, '자리는 하나');
  b.state.buildings.hall = { i: 23.6, j: 13.9 };
  b.state.upgrades.hall = 5;
  b.advance(ORDER_EVERY_S * 5, true);
  assert.equal(b.state.orders.length, 4);
  for (const o of b.state.orders) for (const [id, n] of Object.entries(o.items)) assert.ok(n >= 3 && CROPS.find((c) => c.id === id).level <= b.level);
});

test('납품: 재고가 다 있어야 하고, 웃돈을 받는다', () => {
  const g = barnGame();
  g.state.orders = [{ id: 7, from: '잼 가게', items: { carrot: 5 }, coins: 100, fert: 3, expires: Date.now() + 3600_000 }];
  g.state.stock = { carrot: 4 };
  assert.equal(g.view().orders[0].ready, false);
  assert.equal(g.act({ type: 'deliverOrder', id: 7 }).ok, false);
  g.state.stock.carrot = 6;
  const c0 = g.state.coins, f0 = g.state.res.fert;
  assert.ok(g.act({ type: 'deliverOrder', id: 7 }).ok);
  assert.equal(g.state.coins - c0, 100);
  assert.equal(g.state.res.fert - f0, 3);
  assert.deepEqual(g.state.stock, { carrot: 1 });
  assert.equal(g.state.orders.length, 0);
  assert.equal(g.state.lifetime.orders, 1);
});

test('주문은 기한이 지나면 떨어지고, 거절하면 다음 주문이 빨리 온다', () => {
  const g = barnGame();
  g.state.orderAcc = 0;
  g.state.orders = [{ id: 1, from: 'a', items: { carrot: 5 }, coins: 1, fert: 0, expires: Date.now() - 1 }, { id: 2, from: 'b', items: { carrot: 5 }, coins: 1, fert: 0, expires: Date.now() + 1e7 }];
  g.advance(0.01, true);
  assert.deepEqual(g.state.orders.map((o) => o.id), [2]);
  assert.ok(g.act({ type: 'declineOrder', id: 2 }).ok);
  g.advance(ORDER_EVERY_S * 0.5, true);
  assert.equal(g.state.orders.length, 1);
});

// ---- 다음 작물 예약·갈아엎기 ----
test('예약하면 지금 작물은 그대로, 거둔 뒤 예약한 작물을 심는다', () => {
  const g = newGame();
  g.state.lifetime.coins = 1e6; // 레벨 최대
  g.state.upgrades.autoPlant = 1;
  ripe(g, 0);
  assert.equal(g.act({ type: 'reservePlots', plots: [0, 0, 1, 999], crop: 'pumpkin' }).ok, true);
  assert.equal(g.state.plots[0].crop, carrot.id, '자라는 작물은 그대로');
  g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.state.plots[0].crop, 'pumpkin', '자동 파종이 예약 작물을 심음');
  assert.equal(g.act({ type: 'reservePlots', plots: [0], crop: 'nope' }).ok, false);
});

test('예약한 칸: 예약 작물을 살 자원이 없으면 다른 작물로 대신 심지 않고 기다린다', () => {
  const g = newGame();
  g.state.lifetime.coins = 1e6;
  g.state.upgrades.autoPlant = 1;
  ripe(g, 0);
  g.act({ type: 'reservePlots', plots: [0], crop: 'strawberry' });
  g.state.res = { sun: 30, water: 1000, fert: 0 }; // 딸기(햇빛 40)는 못 사고, 옥수수(22)는 삼
  g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.state.plots[0].crop, null, '옥수수로 대신 심지 않음');
  assert.equal(g.state.plots[0].pin, 'strawberry', '예약은 그대로');
  g.state.res.sun = 100;
  g.advance(1, true, false);
  assert.equal(g.state.plots[0].crop, 'strawberry', '자원이 모이면 예약 작물');
});

test('칸마다 자동 파종 멈춤: 멈춘 칸은 일꾼·파종기가 안 심고(수확은 함), 다른 칸은 그대로, 직접 심기는 됨', () => {
  const g = newGame();
  g.state.lifetime.coins = 1e6;
  g.state.upgrades.autoPlant = 1;
  ripe(g, 0); ripe(g, 1);
  assert.equal(g.act({ type: 'setPlotHold', plots: [0, 0, 999], on: true }).count, 1);
  g.act({ type: 'harvest', plot: 0 });
  g.act({ type: 'harvest', plot: 1 });
  assert.equal(g.state.plots[0].crop, null, '멈춘 칸은 수확 뒤 다시 심지 않음');
  assert.equal(g.state.plots[0].hold, true, '수확해도 멈춤은 그대로');
  assert.ok(g.state.plots[1].crop, '다른 칸은 다시 심음');
  g.advance(1, true, false);
  g.farmWork([{ id: 'w1' }], Date.now());
  assert.equal(g.state.plots[0].crop, null, '파종기·일꾼도 안 심음');
  assert.ok(g.act({ type: 'plant', plot: 0, crop: 'tomato' }).ok, '직접 심기는 됨');
  assert.equal(g.state.plots[0].hold, true, '심어도 멈춤은 그대로');
  g.act({ type: 'setPlotHold', plots: [0], on: false });
  assert.equal(g.state.plots[0].hold, undefined);
});

test('갈아엎기: 씨앗값을 내고 바로 새 작물, 자원이 모자라면 그대로', () => {
  const g = newGame();
  g.state.lifetime.coins = 1e6;
  g.state.plots[0] = { crop: carrot.id, progress: 10, last: carrot.id };
  const w0 = g.state.res.water;
  assert.ok(g.act({ type: 'replow', plot: 0, crop: 'tomato' }).ok);
  assert.deepEqual([g.state.plots[0].crop, g.state.plots[0].progress, g.state.plots[0].last], ['tomato', 0, 'tomato']);
  assert.equal(w0 - g.state.res.water, CROPS[1].cost.water);
  g.state.res = { sun: 0, water: 0, fert: 0 };
  assert.equal(g.act({ type: 'replow', plot: 0, crop: 'corn' }).ok, false);
  assert.equal(g.state.plots[0].crop, 'tomato', '못 심으면 엎지도 않음');
});

test('주문 게시판을 놓아야 의뢰가 들어오고, 게시판은 하나만 살 수 있다', () => {
  const g = barnGame(1, false);
  g.advance(ORDER_EVERY_S * 3, true);
  assert.equal(g.state.orders.length, 0, '게시판 없으면 주문 없음');
  g.state.coins = 1e5;
  g.state.lifetime.coins = LEVELS[4]; // 게시판은 Lv.5 부터
  assert.ok(g.act({ type: 'buyDecor', id: 'order-board' }).ok);
  assert.equal(g.act({ type: 'buyDecor', id: 'order-board' }).ok, false, '두 번째는 못 삼');
  assert.ok(g.act({ type: 'placeDecor', id: 'order-board', i: 41, j: 41 }).ok);
  g.advance(1, true);
  assert.equal(g.state.orders.length, 1);
  assert.equal(g.view().hasBoard, true);
});

test('게시판이 없으면 붙어 있던 주문도 떨어진다', () => {
  const g = barnGame(1, false);
  g.state.orders = [{ id: 1, from: 'a', items: { carrot: 5 }, coins: 1, fert: 0, expires: Date.now() + 1e7 }];
  g.advance(0.1, true);
  assert.equal(g.state.orders.length, 0);
});

test('소 목장 우유: 창고가 있으면 🥛 재고로 쌓이고, 팔면 우윳값, 가득 차면 바로 판매', () => {
  const g = barnGame(1, false);
  g.state.decor.push({ uid: 990, id: 'cow-pen', i: 40, j: 40 });
  g.state.lifetime.coins = LEVELS[9]; // 레벨업 선물이 끼지 않게
  const coins = g.state.coins, life = g.state.lifetime.coins;
  g.advance(COW_EVERY_S * 2 + 1, true);
  assert.equal(g.state.stock.milk, 2);
  assert.equal(g.state.coins, coins, '쌓이는 동안은 코인 그대로');
  assert.equal(g.state.lifetime.coins - life, 2 * COW_COINS, '만든 순간 누적 수익(레벨)엔 셈');
  assert.ok(g.act({ type: 'sellStock', crop: 'milk' }).ok);
  assert.equal(g.state.coins - coins, 2 * COW_COINS);
  assert.equal(g.state.lifetime.coins - life, 2 * COW_COINS, '팔 때 또 세지 않음');
  g.state.stock = { carrot: g.stockCap }; // 가득 참
  const c2 = g.state.coins;
  g.advance(COW_EVERY_S, true);
  assert.equal(g.state.stock.milk, undefined);
  assert.equal(g.state.coins - c2, COW_COINS);
  assert.ok(GOODS.find((x) => x.id === 'milk'));
});

test('소 목장이 있을 때만 주문에 우유가 나온다', () => {
  const g = barnGame(1, false);
  g.state.lifetime.coins = LEVELS[9];
  const seen = (n) => { const ids = new Set(); for (let k = 0; k < n; k++) Object.keys(g.makeOrder().items).forEach((id) => ids.add(id)); return ids; };
  assert.equal(seen(200).has('milk'), false);
  g.state.decor.push({ uid: 991, id: 'cow-pen', i: 40, j: 40 });
  assert.equal(seen(200).has('milk'), true);
});

test('알아서 심기: 평소엔 가장 이득인 작물, 주문에 모자란 품목은 먼저, 공방이 기다리면 재료', () => {
  const g = barnGame(1, false);
  g.state.lifetime.coins = LEVELS[9]; // Lv.10 (블루베리까지)
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  g.state.plots.forEach((p, i) => { g.state.plots[i] = { crop: null, progress: 0, last: 'carrot' }; });
  assert.equal(g.seedFor(0), 'carrot', '꺼져 있으면 칸이 기억한 작물');
  const all = g.state.plots.map((_, i) => i);
  assert.equal(g.act({ type: 'setPlotAuto', plots: all, on: true }).ok, false, 'Lv.10 에선 아직 못 켬');
  g.state.lifetime.coins = LEVELS[10]; // Lv.11
  assert.ok(g.act({ type: 'setPlotAuto', plots: all, on: true }).ok);
  assert.equal(g.seedFor(0), 'blueberry', '켜면 한 칸이 버는 값이 가장 큰 블루베리');
  g.state.orders = [{ id: 1, from: '이웃', items: { tomato: 2 }, coins: 100, fert: 0, expires: Date.now() + 3600e3 }];
  assert.equal(g.seedFor(0), 'tomato', '주문에 모자란 토마토 먼저');
  g.state.stock = { tomato: 2 };
  assert.equal(g.seedFor(0), 'blueberry', '창고에 다 있으면 다시 블루베리');
  g.state.orders = [];
  g.state.lifetime.coins = LEVELS[14]; // Lv.15: 빵집
  g.state.decor.push({ uid: 950, id: 'bakery', i: 40, j: 40 });
  assert.equal(g.seedFor(0), 'pumpkin', '빵집이 재료를 기다리면 호박 (2.5배 값)');
  g.state.stock.pumpkin = 1000;
  assert.equal(g.seedFor(0), 'blueberry', '호박이 넉넉하면 다시 블루베리');
  // 자동 파종기도 같은 선택을 씀
  g.state.upgrades.autoPlant = 1;
  g.advance(1, true);
  assert.equal(g.state.plots[0].crop, 'blueberry');
});

test('알아서 심기 중 예약: 예약한 칸은 예약한 작물을 한 번 심고 다시 알아서, 취소하면 바로 알아서', () => {
  const g = barnGame(1, false);
  g.state.lifetime.coins = LEVELS[9];
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  g.state.plots.forEach((p, i) => { g.state.plots[i] = { crop: 'carrot', progress: 0, last: 'carrot' }; });
  // 켜기 전에 예약 (꺼져 있을 때의 예약도 pin 으로 남음)
  assert.ok(g.act({ type: 'reservePlots', plots: [0, 1], crop: 'tomato' }).ok);
  g.state.lifetime.coins = LEVELS[10];
  g.act({ type: 'setPlotAuto', plots: [0, 1, 2, 3], on: true });
  // 켠 뒤에도 예약 가능
  assert.ok(g.act({ type: 'reservePlots', plots: [2], crop: 'corn' }).ok);
  const ripe = (i) => { g.state.plots[i].progress = 1e9; g.harvest(i); };
  [0, 1, 2, 3].forEach(ripe);
  assert.deepEqual([0, 1, 2, 3].map((i) => g.seedFor(i)), ['tomato', 'tomato', 'corn', 'blueberry']);
  g.plant(0, g.seedFor(0), true, g.state.plots[0].last);
  assert.equal(g.state.plots[0].crop, 'tomato');
  assert.equal(g.state.plots[0].pin, undefined, '예약한 작물을 심으면 예약은 끝');
  ripe(0);
  assert.equal(g.seedFor(0), 'blueberry', '그다음부터 다시 알아서');
  // 취소 (crop: null)
  assert.ok(g.act({ type: 'reservePlots', plots: [1], crop: null }).ok);
  assert.equal(g.seedFor(1), 'blueberry');
  // 예약한 작물을 살 자원이 없으면 다른 걸 대신 심지 않고 기다림. 예약은 남음
  g.state.res = { sun: 12, water: 18, fert: 0 }; // 옥수수(💧30 ☀️22)는 못 사고 토마토까진 됨
  assert.equal(g.pickCrop(2), null);
  assert.equal(g.state.plots[2].pin, 'corn');
  // 알아서 고른 작물(블루베리)도 자원이 모자라면 싼 작물로 대신 심지 않고 기다림
  assert.equal(g.seedFor(1), 'blueberry');
  assert.equal(g.pickCrop(1), null, '토마토로 대신 심지 않음');
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  assert.equal(g.pickCrop(1), 'blueberry', '자원이 모이면 고른 작물');
  // 끄면 예약·기억한 작물대로
  g.act({ type: 'setPlotAuto', plots: [3], on: false });
  ripe(3);
  assert.equal(g.seedFor(3), 'carrot', '끈 칸은 원래 기억한 작물');
  assert.equal(g.seedFor(5), 'carrot', '켜지 않은 칸은 처음부터 기억한 작물');
  assert.equal(g.state.plots[1].auto, true, '수확·심기를 거쳐도 칸의 알아서 표시는 남음');
  // 알아서 심기를 끈 칸도 기억한 작물을 심을 자원이 없으면 대신 심지 않고 기다림
  g.state.plots[3].last = 'corn';
  g.state.res = { sun: 12, water: 18, fert: 0 }; // 옥수수(💧30 ☀️22)는 못 사고 당근·토마토는 됨
  assert.equal(g.pickCrop(3), null, '옥수수 칸에 당근을 대신 심지 않음');
});

test('공방 잠깐 멈추기: 멈춘 동안은 재료를 쓰지 않아 창고에 쌓이고, 다시 켜면 만듦', () => {
  const g = barnGame(1, false);
  g.state.lifetime.coins = LEVELS[10]; // Lv.11: 치즈 공방
  assert.equal(g.act({ type: 'pauseWorkshop', id: 'cheese-workshop', on: true }).ok, false, '공방이 없으면 못 멈춤');
  g.state.decor.push({ uid: 960, id: 'cheese-workshop', i: 40, j: 40 });
  g.state.stock = { milk: 10 };
  assert.ok(g.act({ type: 'pauseWorkshop', id: 'cheese-workshop', on: true }).ok);
  g.advanceWorkshops(600, true);
  assert.equal(g.state.stock.milk, 10, '멈춘 동안 우유 그대로');
  assert.equal(g.workshopView()['cheese-workshop'].paused, true);
  assert.equal(g.workshopView()['cheese-workshop'].working, null);
  assert.ok(g.act({ type: 'pauseWorkshop', id: 'cheese-workshop', on: false }).ok);
  g.advanceWorkshops(120, true);
  assert.equal(g.state.stock.milk, 8, '다시 켜면 1분에 하나씩');
  assert.equal(g.act({ type: 'pauseWorkshop', id: 'barn', on: true }).ok, false, '공방이 아닌 것');
});

test('증축: 누른 목장 하나만 레벨이 오르고, 그 목장만 빨라짐', () => {
  const g = barnGame(5, false);
  g.state.coins = 1e7;
  g.state.decor.push({ uid: 970, id: 'cow-pen', i: 40, j: 40 }, { uid: 971, id: 'cow-pen', i: 44, j: 40 });
  assert.equal(g.view().upgrades.some((u) => u.id === 'cowPen'), false, '상점엔 없음');
  g.advance(COW_EVERY_S, false);
  assert.equal(g.state.stock.milk, 2, 'Lv.0: 목장 2곳 × 1병');
  for (let k = 0; k < 4; k++) assert.ok(g.act({ type: 'upgradeDecor', uid: 970 }).ok);
  assert.equal(g.state.decor.find((d) => d.uid === 970).lv, 4);
  assert.equal(g.state.decor.find((d) => d.uid === 971).lv, undefined, '다른 목장은 그대로');
  assert.equal(g.view().decorUp[970].speed, 2);
  g.state.stock = {};
  g.advance(COW_EVERY_S * 2, false);
  assert.equal(g.state.stock.milk, 6, 'Lv.4 목장(×2) 2번 × 2 + Lv.0 목장 2번');
  assert.equal(g.act({ type: 'storeDecor', uid: 970 }).ok, false, '증축한 건물은 보관 못 함');
  assert.ok(g.act({ type: 'storeDecor', uid: 971 }).ok);
  assert.equal(g.act({ type: 'upgradeDecor', uid: 8001 }).ok, false, '증축 못 하는 장식');
});

test('증축: 닭장도 그 닭장만 비료가 빨라짐, 코인이 모자라면 못 올림', () => {
  const g = newGame();
  g.state.res.fert = 0;
  g.state.decor.push({ uid: 980, id: 'chicken-coop', i: 40, j: 40 });
  g.state.coins = 0;
  assert.equal(g.act({ type: 'upgradeDecor', uid: 980 }).ok, false, '코인 부족');
  g.state.coins = 1e7;
  for (let k = 0; k < 4; k++) assert.ok(g.act({ type: 'upgradeDecor', uid: 980 }).ok);
  g.advance(COOP_FERT_EVERY_S * 3, false);
  assert.equal(g.state.res.fert, 6, 'Lv.4: ×2 → 3번 × 2');
});

test('창고 부분 판매: 개수만큼, 주문·공방 몫 남기고', () => {
  const g = barnGame(1, false);
  g.state.stock = { tomato: 50, strawberry: 100, carrot: 10 };
  const tomato = CROPS.find((c) => c.id === 'tomato').sell;
  let coins = g.state.coins;
  assert.ok(g.act({ type: 'sellStock', crop: 'tomato', n: 7 }).ok);
  assert.equal(g.state.stock.tomato, 43);
  assert.equal(g.state.coins - coins, 7 * tomato);
  assert.equal(g.act({ type: 'sellStock', crop: 'tomato', n: 0 }).ok, false, '0개는 안 됨');
  assert.ok(g.act({ type: 'sellStock', crop: 'tomato', n: 999 }).ok, '가진 것보다 많이 달라면 가진 만큼');
  assert.equal(g.state.stock.tomato, undefined);
  // 주문(당근 6) + 잼 공방 하나(딸기 30분 몫)
  g.state.orders = [{ id: 1, from: '이웃', items: { carrot: 6 }, coins: 100, fert: 0, expires: Date.now() + 3600e3 }];
  g.state.decor.push({ uid: 960, id: 'jam-workshop', i: 40, j: 40 });
  const jamKeep = Math.ceil((KEEP_WORK_MIN * 60) / WORKSHOPS['jam-workshop'].every);
  assert.deepEqual(g.view().stockKeep, { carrot: 6, blueberry: jamKeep, strawberry: jamKeep });
  assert.ok(g.act({ type: 'sellStock', keep: true }).ok);
  assert.deepEqual(g.state.stock, { strawberry: jamKeep, carrot: 6 });
  assert.equal(g.act({ type: 'sellStock', crop: 'carrot', keep: true }).ok, false, '남길 몫뿐이면 못 팖');
  assert.ok(g.act({ type: 'sellStock', crop: 'carrot' }).ok, '그냥 팔기는 다 팔림');
});

test('창고 한도: 레벨마다 크게 늘고, 주문은 한도의 일부만', () => {
  const g = barnGame(5, true);
  assert.equal(g.stockCap, STOCK_CAPS[4]);
  g.state.upgrades.barn = 7;
  assert.equal(g.stockCap, STOCK_CAPS[6]);
  g.state.upgrades.barn = 8;
  assert.equal(g.stockCap, 12000, '표 끝을 넘으면 레벨마다 1.5배');
  g.state.upgrades.barn = 5;
  g.state.lifetime.coins = 1e9;
  for (let k = 0; k < 200; k++) {
    const o = g.makeOrder();
    const total = Object.values(o.items).reduce((a, b) => a + b, 0);
    assert.ok(total <= g.stockCap * 0.25, `주문 하나 ${total}개 ≤ 한도의 25%`);
  }
});

test('떠돌이 상인: 아무도 안 보면 MERCHANT_WAIT_S 기다리다 떠남', () => {
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  const now = Date.now();
  g.state.nextMerchantAt = now - 1;
  g.advanceMerchant(now);
  assert.ok(g.state.merchant);
  g.advanceMerchant(now + MERCHANT_WAIT_S * 1000 - 1);
  assert.ok(g.state.merchant, '아직 기다림');
  g.advanceMerchant(now + MERCHANT_WAIT_S * 1000);
  assert.equal(g.state.merchant, null, '떠남');
});

test('떠돌이 상인: 레벨이 되면 곧 오고, 머물다 떠난 뒤 몇 시간 뒤 다시 옴', () => {
  const g = barnGame(5, true);
  const t0 = Date.now();
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 3];
  g.advanceMerchant(t0);
  assert.equal(g.state.nextMerchantAt, 0, '레벨 전엔 안 옴');
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  g.advanceMerchant(t0);
  assert.equal(g.state.nextMerchantAt, t0 + MERCHANT_FIRST_S * 1000);
  g.advanceMerchant(t0 + MERCHANT_FIRST_S * 1000);
  const m = g.state.merchant;
  assert.ok(m && m.trades.length === MERCHANT_TRADES);
  const came = t0 + MERCHANT_FIRST_S * 1000;
  assert.equal(m.seen, null, '아직 아무도 못 봄');
  assert.equal(m.until, came + MERCHANT_WAIT_S * 1000, '볼 때까지 기다림');
  assert.ok(g.view().merchant, '화면에 보임');
  // 3시간 뒤에 처음 봄 → 그때부터 40분
  const seenAt = came + 3 * 3600 * 1000;
  assert.ok(g.merchantSeen(seenAt).ok);
  assert.equal(m.seen, seenAt);
  assert.equal(m.until, seenAt + MERCHANT_STAY_S * 1000, '본 뒤로 머묾');
  g.merchantSeen(seenAt + 60000);
  assert.equal(m.until, seenAt + MERCHANT_STAY_S * 1000, '두 번 봐도 늘어나지 않음');
  const left = m.until;
  g.advanceMerchant(left, () => 0);
  assert.equal(g.state.merchant, null, '떠남');
  assert.equal(g.state.nextMerchantAt, left + MERCHANT_GAP_S[0] * 1000);
});

test('떠돌이 상인: 창고 작물을 내고 꾸미기·반려동물을 보관함으로 받음 (코인은 그대로)', () => {
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  const now = Date.now();
  g.state.nextMerchantAt = now - 1;
  g.advanceMerchant(now);
  const tr = g.state.merchant.trades[0];
  assert.equal(g.act({ type: 'merchantTrade', k: tr.k }).ok, false, '작물이 없으면 못 바꿈');
  for (const [id, n] of Object.entries(tr.want)) g.state.stock[id] = n + 1;
  const coins = g.state.coins, inv = g.state.inventory[tr.item] || 0;
  const r = g.act({ type: 'merchantTrade', k: tr.k });
  assert.ok(r.ok);
  assert.equal(g.state.inventory[tr.item], inv + 1);
  assert.equal(g.state.coins, coins, '코인은 안 씀');
  for (const id of Object.keys(tr.want)) assert.equal(g.state.stock[id], 1);
  assert.equal(g.act({ type: 'merchantTrade', k: tr.k }).ok, false, '한 번만');
  // 상인 전용 반려동물 1마리, 코인으로 살 수 있는 물건은 안 내놓음
  const items = g.state.merchant.trades.map((x) => DECOR.find((d) => d.id === x.item));
  assert.equal(items.filter((d) => d.pet).length, 1);
  assert.ok(items.every((d) => d.merchant && d.cost == null));
  g.state.merchant.until = now - 1;
  assert.equal(g.act({ type: 'merchantTrade', k: 1 }).ok, false, '떠난 뒤엔 못 바꿈');
});

test('떠돌이 상인: 희귀품 2개 + 상인 전용 반려동물 1마리, 아직 없는 것부터, 코인으로는 못 삼', () => {
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  const rares = DECOR.filter((d) => d.merchant && !d.noTrade && !d.pet).map((d) => d.id);
  const pets = DECOR.filter((d) => d.merchant && d.pet).map((d) => d.id);
  assert.ok(rares.length >= 6);
  assert.deepEqual(pets.sort(), ['fawn-nest', 'fox-den', 'hedgehog-burrow', 'panda-house', 'raccoon-log', 'red-panda-stump']);
  for (let k = 0; k < 30; k++) {
    const items = g.makeTrades().map((x) => x.item);
    assert.equal(items.length, MERCHANT_TRADES);
    assert.equal(items.filter((id) => rares.includes(id)).length, MERCHANT_RARES);
    assert.equal(items.filter((id) => pets.includes(id)).length, 1);
  }
  // 하나 빼고 다 가지고 있으면 그 하나는 꼭 나옴 (희귀품·반려동물 각각)
  for (const id of [...rares.slice(1), ...pets.slice(1)]) g.state.inventory[id] = 1;
  for (let k = 0; k < 20; k++) {
    const items = g.makeTrades().map((x) => x.item);
    assert.ok(items.includes(rares[0]) && items.includes(pets[0]));
  }
  // 상인 전용 반려동물을 다 가졌으면 그 자리엔 희귀품
  g.state.inventory[pets[0]] = 1;
  for (let k = 0; k < 20; k++) {
    const items = g.makeTrades().map((x) => x.item);
    assert.equal(items.filter((id) => rares.includes(id)).length, MERCHANT_TRADES);
  }
  g.state.coins = 1e9;
  for (const id of pets) assert.equal(g.act({ type: 'buyDecor', id }).ok, false, '상점에선 못 삼');
});

test('소원 우물: 놓여 있으면 코인을 내고 날씨를 10분 정함 (기다림 없이 다시 빌 수 있음)', () => {
  const g = barnGame(5, true);
  const now = Date.now();
  assert.equal(g.makeWish('rain', now).ok, false, '우물이 없으면 못 빎');
  g.state.decor.push({ id: 'wishing-well', i: 30, j: 30, flip: false, uid: 9999 });
  assert.equal(g.makeWish('snow', now).ok, false);
  const cost = g.wishCost;
  assert.ok(cost >= WISH_COST_MIN);
  g.state.coins = cost * 2;
  assert.equal(g.makeWish('rain', now).ok, true);
  assert.equal(g.state.coins, cost);
  assert.equal(g.rainingAt(now + 1000), true);
  assert.equal(g.rainingAt(now + WISH_MS + 1000), isRaining(now + WISH_MS + 1000), '10분 뒤엔 원래 날씨');
  assert.equal(g.makeWish('clear', now + 2000).ok, true, '바로 다시 빌 수 있음');
  assert.equal(g.rainingAt(now + 3000), false);
  assert.equal(g.wishView(now + 3000).weather, 'clear');
  assert.equal(g.state.coins, 0);
  assert.equal(g.makeWish('rain', now + 4000).ok, false, '코인이 모자라면 못 빎');
});

test('계절 소원: 날씨 소원의 3배 값으로 1시간 동안 그 계절, 끝나면 날짜대로', async () => {
  const { seasonOfDate } = await import('../public/season.js');
  const g = barnGame(5, true);
  const now = new Date(2026, 11, 6, 12).getTime(); // 12월 → 겨울
  assert.equal(g.seasonAt(now), 'winter');
  assert.equal(g.makeSeasonWish('spring', now).ok, false, '우물이 없으면 못 빎');
  g.state.decor.push({ id: 'wishing-well', i: 30, j: 30, flip: false, uid: 9999 });
  assert.equal(g.makeSeasonWish('monsoon', now).ok, false);
  assert.equal(g.seasonWishCost, g.wishCost * SEASON_WISH_MULT);
  g.state.coins = g.seasonWishCost;
  assert.equal(g.makeSeasonWish('spring', now).ok, true);
  assert.equal(g.state.coins, 0);
  assert.equal(g.seasonAt(now + 1000), 'spring');
  assert.equal(g.view().season, g.seasonAt(), '화면에 지금 계절');
  assert.deepEqual([g.wishView(now + 1000).season, g.wishView(now + 1000).naturalSeason], ['spring', 'winter']);
  assert.equal(g.seasonAt(now + SEASON_WISH_MS + 1), seasonOfDate(new Date(now + SEASON_WISH_MS + 1)), '1시간 뒤엔 날짜대로');
  assert.equal(g.wishView(now + SEASON_WISH_MS + 1).season, null);
  assert.equal(g.makeSeasonWish('summer', now + 2000).ok, false, '코인이 모자라면 못 빎');
  assert.equal(g.act({ type: 'seasonWish', season: 'summer' }).ok, false);
});

test('눈사람: 겨울에만 빈 땅에 만들고, 겨울이 끝나면 녹았다가 하루 뒤 사라짐', () => {
  const g = barnGame(5, true);
  const dec = new Date(2026, 11, 6, 12).getTime(), apr = new Date(2027, 3, 6, 12).getTime();
  assert.equal(g.buildSnowman(30, 30, apr).ok, false, '봄엔 못 만듦');
  const r0 = g.buildSnowman(30, 30, dec, () => 0.0005); // look 0 → 실크해트
  assert.deepEqual([r0.ok, r0.kind, r0.first, r0.seen], [true, 'tophat', true, 1], '처음 만난 종류는 도감에');
  assert.equal(g.buildSnowman(30, 30, dec).ok, false, '같은 자리엔 하나');
  assert.equal(g.buildSnowman(29, 29, dec, () => 0.0005).first, false, '이미 본 종류');
  g.removeSnowman(29, 29);
  assert.equal(g.diaryView().snowmen.filter((k) => k.at).length, 1);
  assert.equal(g.diaryView().snowmen.length, 8);
  g.state.decor.push({ id: 'well', i: 31, j: 31, flip: false, uid: 9990 });
  assert.equal(g.buildSnowman(31, 31, dec).ok, false, '장식 자리엔 못 만듦');
  assert.equal(g.freeTile(30, 30), false, '눈사람 자리에 장식을 놓을 수 없음');
  for (let k = 1; k < SNOWMAN_MAX; k++) assert.equal(g.buildSnowman(20, 20 + k, dec).ok, true);
  assert.equal(g.buildSnowman(25, 25, dec).ok, false, `${SNOWMAN_MAX}개까지`);
  assert.equal(g.removeSnowman(20, 21).ok, true, '치우기');
  assert.equal(g.state.snowmen.length, SNOWMAN_MAX - 1);
  assert.ok(g.view().snowmen.length > 0);
  // 계절 소원으로 봄이 되면 녹기 시작 → 하루 뒤 사라짐
  g.state.seasonWish = { season: 'spring', until: dec + 3600_000 };
  g.meltSnowmen(dec + 1000);
  assert.ok(g.state.snowmen.every((m) => m.melted === dec + 1000));
  g.meltSnowmen(dec + 2000);
  assert.equal(g.state.snowmen[0].melted, dec + 1000, '녹기 시작한 시각은 그대로');
  assert.equal(g.freeTile(30, 30), true, '녹은 자리엔 다시 놓을 수 있음');
  g.meltSnowmen(dec + 1000 + SNOWMAN_MELT_MS);
  assert.equal(g.state.snowmen.length, 0);
});

test('밤샘: 저녁 7시~새벽 5시에 일한 시간을 그날 밤으로 모으고, 다음 밤엔 0 부터', () => {
  const g = newGame();
  const at = (d, h) => new Date(2026, 11, d, h, 30).getTime();
  assert.equal(isLateHour(at(6, 18)), false);
  assert.equal(isLateHour(at(6, 23)) && isLateHour(at(7, 3)), true);
  assert.equal(nightOf(at(6, 23)), nightOf(at(7, 3)), '자정을 넘겨도 같은 밤');
  g.addLateNight(at(6, 23), 600);
  g.addLateNight(at(7, 2), LATE_ALL_S);
  assert.equal(g.lateNightSec(at(7, 4)), 600 + LATE_ALL_S);
  assert.ok(g.state.log.some((l) => l.text.includes('창문에 불이 모두')), '다 켜지면 일지');
  assert.equal(g.lateNightSec(at(7, 20)), 0, '다음 밤은 새로');
  g.addLateNight(at(7, 20), 60);
  assert.equal(g.lateNightSec(at(7, 21)), 60);
});

test('눈사람 도감: 8종을 다 만들면 수집가 업적, 예전 저장의 눈사람은 도감에 들어감', () => {
  const g = barnGame(5, true);
  const dec = new Date(2026, 11, 6, 12).getTime();
  for (let k = 0; k < 8; k++) { assert.equal(g.buildSnowman(20 + k, 20, dec, () => (k + 0.5) / 1000).ok, true); g.removeSnowman(20 + k, 20); }
  assert.equal(Object.keys(g.state.snowmenSeen).length, 8);
  const got = g.checkAchievements().map((a) => a.id);
  assert.ok(got.includes('snowman-1') && got.includes('snowman-all'));
});

test('요정의 집: FAIRY_EVERY_S 마다 자라는 밭 하나에 물·비료를 번갈아 줌 (비료는 안 듦)', () => {
  const g = barnGame(5, true);
  const crop = CROPS[CROPS.length - 1];
  g.state.plots.forEach((p) => { if (p) { p.crop = null; p.progress = 0; } });
  const i = g.state.plots.findIndex((p) => p);
  Object.assign(g.state.plots[i], { crop: crop.id, progress: 0 });
  g.state.decor.push({ id: 'fairy-house', i: 30, j: 30, flip: false, uid: 9998 });
  const fert = g.state.res.fert;
  g.fairyAcc = 0;
  const before = g.state.plots[i].progress;
  g.advance(FAIRY_EVERY_S, true);
  const grew = g.state.plots[i].progress - before - FAIRY_EVERY_S; // 저절로 자란 만큼 빼고 (속도 1)
  assert.ok(Math.abs(grew - crop.grow * FAIRY_WATER) < 1e-6, `물: ${grew}`);
  assert.deepEqual(g.fairyLog.map((x) => [x.uid, x.plot, x.kind]), [[9998, i, 'water']]);
  const mid = g.state.plots[i].progress;
  g.advance(FAIRY_EVERY_S, true);
  assert.ok(Math.abs(g.state.plots[i].progress - mid - FAIRY_EVERY_S - crop.grow * FAIRY_FERT) < 1e-6, '다음은 비료');
  assert.equal(g.state.res.fert >= fert, true, '비료 자원은 쓰지 않음');
  // 자라는 밭이 없으면 아무것도 안 함
  g.state.plots[i].crop = null;
  g.advance(FAIRY_EVERY_S, true);
  assert.equal(g.fairyLog.length, 2);
});

test('여왕 요정: 요정의 집을 바꿀 때 아주 가끔 여왕 요정의 집이 오고, 상인이 따로 내놓지는 않음', () => {
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  for (let k = 0; k < 50; k++) assert.ok(!g.makeTrades().some((x) => x.item === 'fairy-house-queen'));
  const trade = (r) => {
    g.state.merchant = { id: 1, arrived: Date.now(), until: Date.now() + 60_000, trades: [{ k: 0, item: 'fairy-house', want: {}, done: false }] };
    return g.merchantTrade(0, () => r);
  };
  const a = trade(FAIRY_QUEEN_CHANCE + 0.01);
  assert.equal(a.item, 'fairy-house'); assert.equal(a.queen, false);
  const b = trade(FAIRY_QUEEN_CHANCE / 2);
  assert.equal(b.item, 'fairy-house-queen'); assert.equal(b.queen, true);
  assert.equal(g.state.inventory['fairy-house-queen'], 1);
});

test('여왕 요정: 물은 2배, 비료 차례엔 둘레 한 칸 안의 자라는 밭 모두에 축복', () => {
  const g = barnGame(5, true);
  const crop = CROPS[CROPS.length - 1];
  g.state.plots.forEach((p) => { if (p) { p.crop = crop.id; p.progress = 0; } });
  g.state.decor.push({ id: 'fairy-house-queen', i: 30, j: 30, flip: false, uid: 9997 });
  g.fairyAcc = 0;
  g.advance(FAIRY_EVERY_S, true);
  const w = g.fairyLog.at(-1);
  assert.equal(w.kind, 'water');
  assert.ok(Math.abs(g.state.plots[w.plot].progress - FAIRY_EVERY_S - crop.grow * FAIRY_WATER * 2) < 1e-6, '물 2배');
  const before = g.state.plots.map((p) => p?.progress);
  g.advance(FAIRY_EVERY_S, true);
  const b = g.fairyLog.at(-1);
  assert.equal(b.kind, 'bless');
  assert.ok(b.plots.length > 1, '둘레까지');
  const at = plotTile(g.state.fields, b.plot);
  for (const k of b.plots) {
    const t = plotTile(g.state.fields, k);
    assert.ok(Math.abs(t.i - at.i) <= 1 && Math.abs(t.j - at.j) <= 1);
    assert.ok(Math.abs(g.state.plots[k].progress - Math.min(crop.grow, before[k] + FAIRY_EVERY_S + crop.grow * FAIRY_FERT)) < 1e-6);
  }
});

test('수정 정원: 햇빛 수집 +15% (2개까지), 해바라기와 더해짐', () => {
  const g = barnGame(5, true);
  g.state.decor = g.state.decor.filter((d) => d.id !== 'crystal-garden' && d.id !== 'sunflower-bed');
  const add = (id, k) => g.state.decor.push({ id, i: 40 + k, j: 40, flip: false, uid: 8000 + k + (id === 'crystal-garden' ? 0 : 50) });
  assert.equal(g.decorBonus.sun, 0);
  add('crystal-garden', 0);
  assert.ok(Math.abs(g.decorBonus.sun - CRYSTAL_SUN) < 1e-9);
  add('crystal-garden', 1); add('crystal-garden', 2);
  assert.ok(Math.abs(g.decorBonus.sun - CRYSTAL_SUN * CRYSTAL_MAX) < 1e-9, '2개까지만');
  add('sunflower-bed', 3);
  assert.ok(Math.abs(g.decorBonus.sun - (CRYSTAL_SUN * CRYSTAL_MAX + sunflowerSun(1))) < 1e-9);
});

test('공방은 주문 게시판에 걸린 주문 몫은 남기고 그보다 많은 재료만 쓴다', () => {
  const g = barnGame(5, true);
  g.state.decor.push({ uid: 9901, id: 'cheese-workshop', i: 40, j: 40 });
  g.state.orders = [{ id: 1, from: '여관 주인', items: { milk: 3 }, coins: 1, fert: 0, expires: Date.now() + 3600_000 }];
  g.state.stock = { milk: 3 };
  g.advanceWorkshops(600, true);
  assert.equal(g.state.stock.milk, 3, '주문 몫뿐이면 치즈를 만들지 않음');
  g.state.stock.milk = 5;
  g.advanceWorkshops(600, true);
  assert.equal(g.state.stock.milk, 3, '넘치는 2병만 치즈로');
  g.state.orders = [];
  g.advanceWorkshops(600, true);
  assert.equal(g.state.stock.milk || 0, 0, '주문이 없으면 다 씀');
});

test('주문의 우유는 기한 동안 목장이 만들 수 있는 양의 절반까지만', () => {
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[14];
  g.state.decor.push({ uid: 9902, id: 'cow-pen', i: 40, j: 40 }, { uid: 9903, id: 'cow-pen', i: 44, j: 40 });
  let seen = 0;
  for (let k = 0; k < 400; k++) {
    const o = g.makeOrder(), n = o.items.milk;
    if (!n) continue;
    seen++;
    const lifeS = (o.expires - Date.now()) / 1000;
    assert.ok(n <= Math.max(3, Math.ceil((2 * lifeS * GOODS_ORDER_SHARE) / COW_EVERY_S)), `우유 ${n}병, 기한 ${(lifeS / 3600).toFixed(1)}시간`);
  }
  assert.ok(seen > 0);
  assert.ok(g.stockCap * 0.3 > (2 * ORDER_LIFE_H[1] * 3600 * GOODS_ORDER_SHARE) / COW_EVERY_S, '창고 크기로만 정하면 넘쳤을 상황');
});

test('길 칠하기: 낙엽도 칠하고 지울 수 있고, 모르는 종류는 무시', () => {
  const g = barnGame(5, true);
  assert.ok(g.act({ type: 'paintGround', tiles: [[30, 30, 'leaves'], [31, 30, 'lava']] }).ok);
  assert.equal(g.state.ground['30,30'], 'leaves');
  assert.equal(g.state.ground['31,30'], undefined);
  g.act({ type: 'paintGround', tiles: [[30, 30, null]] });
  assert.equal(g.state.ground['30,30'], undefined);
});

// ---- 반려동물 하트 단계 ----
function skillGame(id, love = 100) {
  const g = barnGame(5, true);
  const t = plotTile(g.state.fields, 0);
  const uid = 7700 + Math.floor(Math.random() * 99);
  g.state.decor.push({ id, i: t.i - 1, j: t.j, flip: false, uid });
  g.petRecord(uid).love = love;
  return { g, uid };
}

test('하트 5개 능력: 모든 종에 설명이 있음', () => {
  const species = new Set(DECOR.filter((d) => d.pet).map((d) => d.pet.split('-')[0]));
  for (const sp of species) assert.ok(PET_SKILLS[sp], sp);
});

test('하트 5개 강아지: 10분마다 밭의 작물 하나를 더 물어 옴 (하트 4개면 안 함)', () => {
  const { g, uid } = skillGame('doghouse');
  g.state.plots[0] = { crop: 'tomato', progress: 1 };
  g.state.stock = {};
  g.advancePets(DOG_FETCH_S - 1, true);
  assert.equal(g.state.stock.tomato || 0, 0);
  g.advancePets(2, true);
  assert.equal(g.state.stock.tomato, 1);
  assert.equal(g.view().petFx.at(-1).uid, uid);
  assert.match(JSON.stringify(g.state.log[0]), /물어 왔어요/, '켜 둔 동안에도 일지에 남음');
  g.petRecord(uid).love = 99;
  g.advancePets(DOG_FETCH_S * 2, true);
  assert.equal(g.state.stock.tomato, 1);
});

test('하트 5개 고양이: 밤에 생긴 선물은 2배', () => {
  const { g, uid } = skillGame('cat-tower');
  const night = new Date(); night.setHours(23, 0, 0, 0);
  const day = new Date(); day.setHours(12, 0, 0, 0);
  g.advancePets(PET_GIFT_EVERY_S + 1, true, night.getTime());
  assert.deepEqual(g.petRecord(uid).gift, { fert: PET_GIFT_FERT * 5 * CAT_NIGHT_MULT, why: 'night' }, '능력으로 늘어난 선물엔 이유');
  assert.ok(g.act({ type: 'collectGift', uid }).ok);
  assert.match(g.state.log[0].text || JSON.stringify(g.state.log[0]), /밤새|🌙/);
  g.advancePets(PET_GIFT_EVERY_S + 1, true, day.getTime());
  assert.deepEqual(g.petRecord(uid).gift, { fert: PET_GIFT_FERT * 5 }, '낮엔 보통 선물');
});

test('하트 5개 토끼: 집 둘레 밭이 빨리 자람, 고슴도치: 비료 효과 +10%', () => {
  const a = skillGame('rabbit-hutch'), b = skillGame('rabbit-hutch', 99);
  for (const g of [a.g, b.g]) { g.state.plots[0] = { crop: 'tomato', progress: 0 }; g.advance(10, true); }
  assert.ok(Math.abs(a.g.state.plots[0].progress / b.g.state.plots[0].progress - (1 + RABBIT_GROW)) < 0.01);
  const h = skillGame('hedgehog-burrow'), n = skillGame('hedgehog-burrow', 99);
  for (const g of [h.g, n.g]) { g.state.plots[0] = { crop: 'pumpkin', progress: 0 }; g.state.res.fert = 100; assert.ok(g.act({ type: 'fertilize', plot: 0 }).ok); }
  assert.ok(Math.abs(h.g.state.plots[0].progress / n.g.state.plots[0].progress - (1 + HEDGEHOG_FERT)) < 1e-9);
});

test('하트 5개 레서판다: 주문 보상 코인 +10%', () => {
  const got = [];
  for (const love of [100, 0]) {
    const { g } = skillGame('red-panda-stump', love);
    g.state.stock = { carrot: 10 };
    g.state.orders = [{ id: 1, from: '빵집 할머니', items: { carrot: 10 }, coins: 1000, fert: 0, expires: Date.now() + 3600_000 }];
    const before = g.state.coins, r = g.deliverOrder(1);
    assert.ok(r.ok);
    got.push(g.state.coins - before);
    assert.equal(r.coins, got.at(-1));
  }
  assert.deepEqual(got, [1100, 1000]);
});

test('하트 5개 판다: 새 주문이 1.25배 빨리 들어옴', () => {
  const got = [];
  for (const love of [100, 0]) {
    const { g } = skillGame('panda-house', love);
    g.state.orders = []; g.state.orderAcc = 0;
    assert.ok(g.orderSlots > 0, "게시판"); g.advanceOrders(ORDER_EVERY_S * 0.5);
    got.push(g.state.orderAcc);
  }
  assert.ok(Math.abs(got[0] / got[1] - 1.25) < 1e-9, String(got));
});

test('하트 5개 여우: 떠돌이 상인이 더 빨리 다시 옴', () => {
  const gaps = [];
  for (const love of [100, 0]) {
    const { g } = skillGame('fox-den', love);
    g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
    const now = Date.now();
    g.state.merchant = { id: 1, arrived: now - 1000, until: now - 1, trades: [] };
    g.advanceMerchant(now, () => 0);
    gaps.push(g.state.nextMerchantAt - now);
  }
  assert.equal(gaps[0], Math.round(gaps[1] * FOX_MERCHANT_GAP));
});

test('하트 5개 너구리: 선물 3배, 가끔 상인 전용 희귀품을 보관함으로', () => {
  const { g, uid } = skillGame('raccoon-log');
  let k = 0;
  g.advancePets(PET_GIFT_EVERY_S + 1, true, Date.now(), () => 0.9);
  assert.deepEqual(g.petRecord(uid).gift, { coins: PET_GIFT_COINS * 5 * RACCOON_COIN_MULT, why: 'shiny' });
  g.petRecord(uid).gift = null;
  g.advancePets(PET_GIFT_EVERY_S + 1, true, Date.now(), () => (k++ ? 0.5 : 0));
  const item = g.petRecord(uid).gift.item;
  assert.ok(DECOR.find((d) => d.id === item)?.merchant);
  const inv = g.state.inventory[item] || 0;
  assert.ok(g.act({ type: 'collectGift', uid }).ok);
  assert.equal(g.state.inventory[item], inv + 1);
});

test('이름 짓기: 하트 4개부터, 길이 제한·꺾쇠 제거, 빈 이름이면 원래대로', () => {
  const { g, uid } = skillGame('doghouse', 79);
  assert.equal(g.act({ type: 'namePet', uid, name: '바둑이' }).ok, false);
  g.petRecord(uid).love = 80;
  assert.equal(g.act({ type: 'namePet', uid, name: '  <b>바둑이</b>  ' }).name, 'b바둑이/b');
  assert.equal(g.act({ type: 'namePet', uid, name: '가'.repeat(30) }).name.length, PET_NAME_MAX);
  assert.equal(g.view().pets[uid].name.length, PET_NAME_MAX);
  assert.equal(g.act({ type: 'namePet', uid, name: '' }).name, null);
  assert.equal(g.act({ type: 'namePet', uid, name: 5 }).ok, false);
});

test('최근 1시간 ☀️·💧 흐름: 들어온 양과 심느라 쓴 양을 세고, 1시간이 지나면 빠진다', () => {
  const g = newGame();
  g.state.plots[0] = { crop: null, progress: 0 };
  const gain = g.onUsage({ input: 2000, output: 2500, cacheRead: 0, cacheWrite: 0, toolUses: 0, at: Date.now() });
  assert.equal(g.plant(0, carrot.id, true)?.error, undefined);
  let f = g.view().flow;
  assert.ok(Math.abs(f.sun.in - gain.sun) < 1e-9 && Math.abs(f.water.in - gain.water) < 1e-9);
  assert.equal(f.sun.out, carrot.cost.sun || 0);
  assert.equal(f.water.out, carrot.cost.water || 0);
  f = g.flowView(Date.now() + 61 * 60_000);
  assert.equal(f.sun.in + f.sun.out + f.water.in + f.water.out, 0, '1시간이 지난 칸은 세지 않음');
  assert.equal(f.mins, 60);
});
