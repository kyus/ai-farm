// 일꾼 농사·자동 장비 테스트: `npm test`
import { test } from 'node:test';
import { ACHIEVEMENTS } from '../src/records.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { shoreDist } from '../public/water.js';
import { SPRINKLER_YIELD, MACHINE_HELP_MS, TEND_WALK_MS, TEND_BOOST, TEND_MIN, TEND_GAP_MS, BEAR_SNOWMAN_S, BEAR_SNOWMAN_MAX, BEAR_GROW, TIT_SUN, OTTER_WATER, OTTER_SHELL_MULT, CAPY_GIFT_RATE, CAPY_BOOST, ALPACA_WATER, PENGUIN_WINTER_MULT, BEAR_BERRY_MULT, HAMSTER_SEED_SAVE, UPGRADES, MIGRATIONS, HOUSE_TIERS, levelUnlocks, MONORAIL, levelNeed, GOLDEN_EGG_EVERY_S, GOLDEN_EGG_SHARE, GOLDEN_EGG_EXTRA, GOLDEN_EGG_KINDS, GOLDEN_EGG_RANGE, GOLDEN_CROP, GOLDEN_VALUE, GOLDEN_COST, ORDER_FERT_SHARE, orderFert } from '../src/game.js';
import { isLake, WATER_TILE_BONUS, RESERVOIR_TILES, START_WATER, shoreTiles } from '../public/water.js';
import { Game, SEED_YIELD_MAX, SEED_LAB_LV, SEED_LAB_YIELD_UP, SEED_LAB_COSTS, SEED_LAB_BUILD_H, SEED_SAVE_MAXES, SEED_SAVE_STEP, SEED_SAVE_MAX, SEED_COST_FLOOR, masteryStar, masteryBonus, MASTERY_STEPS, petHearts, PET_LOVE_MAX, PET_HEART_LOVE, PET_LOVE_PER_DAY, DECOR_UPGRADES, COOP_FERT_EVERY_S, CROPS, DECOR, DECOR_CATS, COW_EVERY_S, COW_COINS, PET_PAT_LOVE, PET_PAT_COOLDOWN_MS, PET_TREAT_COST, PET_TREAT_LOVE, PET_TREAT_COOLDOWN_MS, PET_GIFT_EVERY_S, PET_GIFT_COINS, PET_GIFT_FERT, STOCK_PER_LV, STOCK_CAPS, ORDER_EVERY_S, LEVELS, GOODS, KEEP_WORK_MIN, WORKSHOPS, MERCHANT_LEVEL, MERCHANT_STAY_S, MERCHANT_WAIT_S, MERCHANT_FIRST_S, MERCHANT_GAP_S, MERCHANT_TRADES, MERCHANT_RARES, MERCHANT_OLD_PET, PARROT_ORDER, WISH_MS, WISH_COST_MIN, SEASON_WISH_MS, SEASON_WISH_MULT, SNOWMAN_MAX, SNOWMAN_MELT_MS, LATE_ALL_S, nightOf, isLateHour, isRaining, FAIRY_EVERY_S, FAIRY_WATER, FAIRY_FERT, FAIRY_QUEEN_CHANCE, plotTile, CRYSTAL_SUN, CRYSTAL_MAX, sunflowerSun, GOODS_ORDER_H, GOODS_SPECIAL_H, ORDER_LIFE_H, DOG_FETCH_S, CAT_NIGHT_MULT, RABBIT_GROW, HEDGEHOG_FERT, FOX_MERCHANT_GAP, RACCOON_COIN_MULT, PET_NAME_MAX, PET_SKILLS, fxCap, fxCapNextAt, SEASON_CROPS, SEASON_MULT, REWARD_KINDS, ORDER_LACK_WEIGHT } from '../src/game.js';

const carrot = CROPS[0];
function newGame() {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  g.state.res = { sun: 1000, water: 1000, fert: 0 };
  g.inSeason = () => false; // 판매값이 날짜(계절)에 따라 바뀌지 않게 — 제철 시험은 이걸 지우고 계절을 정함
  g.onSnack = () => false; // 새참 때(실제 시각)에 걸려 일을 안 받는 일이 없게 — 새참 시험은 이걸 바꿈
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

test('일꾼 여럿은 밭 구획을 고르게 나눠 맡는다 (첫 구획에 몰리지 않음)', () => {
  const g = newGame();
  g.state.fields = [g.state.fields[0], { ...g.state.fields[0], i: 0, j: 0 }, { ...g.state.fields[0], i: 0, j: 8 }];
  g.state.plots.length = 48;
  for (let i = 0; i < 48; i++) ripe(g, i);
  g.farmWork([{ id: 'a' }, { id: 'b' }, { id: 'c' }], Date.now());
  const fields = g.view().jobs.map((j) => Math.floor(j.plot / 16)).sort();
  assert.deepEqual(fields, [0, 1, 2]);
});

test('일꾼 하나도 구획을 돌아가며 일한다 (가장 오래전에 일한 구획부터)', () => {
  const g = newGame();
  g.state.fields = [g.state.fields[0], { ...g.state.fields[0], i: 0, j: 0 }, { ...g.state.fields[0], i: 0, j: 8 }];
  g.state.plots.length = 48;
  for (let i = 0; i < 48; i++) ripe(g, i);
  g.state.res = { sun: 0, water: 0, fert: 0 }; // 다시 심지 않게
  const seen = [];
  let t = Date.now();
  for (let k = 0; k < 3; k++) { g.farmWork(W, t); seen.push(Math.floor(g.view().jobs[0].plot / 16)); t += 6000; }
  assert.deepEqual(seen.sort(), [0, 1, 2]);
});

test('🐄🐔 일꾼이 목장·닭장을 돌보면 그 건물만 TEND_MIN 분 동안 생산 ×TEND_BOOST', () => {
  const g = newGame();
  g.state.decor = g.state.decor.filter((d) => d.id !== 'cow-pen' && d.id !== 'chicken-coop');
  g.state.decor.push({ uid: 7001, id: 'cow-pen', i: 40, j: 40 }, { uid: 7002, id: 'cow-pen', i: 44, j: 40 });
  g.state.res = { sun: 0, water: 0, fert: 0 }; // 심을 씨앗값이 없어 밭일이 없음
  const t = Date.now();
  g.farmWork(W, t); // 밭일이 없으니 바로 돌보러 감 (둘 다 안 돌본 곳이라 아무 데나)
  const a = g.view().jobs[0].uid, b = a === 7001 ? 7002 : 7001;
  assert.deepEqual(g.view().jobs, [{ worker: 's1', uid: a, kind: 'tend', pen: 'cow-pen' }]);
  assert.equal(g.decorSpeed('cow-pen'), 2, '도착 전엔 그대로');
  g.farmWork(W, t + 6000);
  assert.equal(g.view().jobs[0].uid, a, '돌보기는 밭일(5초)보다 오래 걸어감 — 아직 가는 중');
  g.farmWork(W, t + TEND_WALK_MS + 1000);
  assert.ok(Math.abs(g.decorSpeed('cow-pen') - (1 + TEND_BOOST)) < 1e-9, '돌본 곳만 빨라짐');
  assert.equal(g.view().decorUp[a].care, TEND_BOOST);
  assert.equal(g.view().decorUp[b].care, 1);
  assert.equal(g.view().jobs[0].uid, b, '다음엔 안 돌본 곳');
  assert.equal(g.careMult(a, t + TEND_WALK_MS + 1000 + TEND_MIN * 60_000 + 1), 1, 'TEND_MIN 분 뒤 끝남');
});

test('🐄🐔 한 번도 안 돌본 곳이 많으면 지은 순서가 아니라 고루 (한 구역에 몰리지 않게)', () => {
  const g = newGame();
  g.state.decor = g.state.decor.filter((d) => d.id !== 'cow-pen' && d.id !== 'chicken-coop');
  for (let k = 0; k < 40; k++) g.state.decor.push({ uid: 8000 + k, id: 'chicken-coop', i: 40 + (k % 8) * 3, j: 40 + Math.floor(k / 8) * 3 });
  g.state.res = { sun: 0, water: 0, fert: 0 };
  const first = new Set();
  for (let r = 0; r < 12; r++) { const h = newGame(); h.state.decor = g.state.decor; h.state.res = g.state.res; h.farmWork(W, Date.now()); first.add(h.view().jobs[0].uid); }
  assert.ok(first.size > 3, `처음 고르는 곳이 매번 같지 않음 (${[...first]})`);
});

test('🐄🐔 밭일이 있으면 밭일 먼저, 돌보기는 TEND_GAP_MS 마다', () => {
  const g = newGame();
  g.state.decor.push({ uid: 7001, id: 'cow-pen', i: 40, j: 40 });
  for (let i = 0; i < 16; i++) ripe(g, i);
  const t = Date.now();
  g.farmWork(W, t);
  assert.equal(g.view().jobs[0].kind, 'harvest', '처음엔 밭일');
  g.farmWork(W, t + 6000);
  assert.notEqual(g.view().jobs[0].kind, 'tend');
  g.farmWork(W, t + TEND_GAP_MS + 12_000);
  g.farmWork(W, t + TEND_GAP_MS + 12_000 + TEND_WALK_MS + 6000);
  assert.ok(g.careMult(7001, t + TEND_GAP_MS + 12_000 + TEND_WALK_MS + 7000) > 1 || g.view().jobs[0].kind === 'tend', 'TEND_GAP_MS 가 지나면 돌보러 감');
});

test('일꾼 여럿은 서로 다른 칸을 맡는다', () => {
  const g = newGame();
  ripe(g, 0); ripe(g, 1);
  g.farmWork([{ id: 'a' }, { id: 'b' }], Date.now());
  const plots = g.view().jobs.map((j) => j.plot);
  assert.equal(new Set(plots).size, 2);
});

test('새참 중인 일꾼은 새 일을 받지 않고, 끝나면 다시 받는다', () => {
  const g = newGame();
  ripe(g, 0);
  g.onSnack = () => true;
  g.farmWork(W, Date.now());
  assert.equal(g.view().jobs.length, 0);
  g.onSnack = () => false;
  g.farmWork(W, Date.now());
  assert.equal(g.view().jobs.length, 1);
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

test('🤖 일꾼이 나와 있어도 아무도 안 맡은 채 30초 넘게 기다린 칸은 장비가 거들고, 일꾼이 맡은 칸은 그대로', () => {
  const g = newGame();
  g.state.upgrades.autoHarvest = 1;
  g.state.upgrades.autoPlant = 1;
  g.state.plots.forEach((_, i) => ripe(g, i));
  const t = Date.now();
  g.crewOut = true; // tick 이 정하는 '일꾼이 나와 있음'
  g.farmWork(W, t); // 일꾼이 한 칸을 맡음
  const mine = g.view().jobs[0].plot, n = g.state.plots.length;
  const ripeN = () => g.state.plots.filter((p) => p.crop && p.progress >= carrot.grow).length;
  g.advance(0, true, true, t);
  g.advance(0, true, true, t + MACHINE_HELP_MS - 1000);
  assert.equal(ripeN(), n, '30초 전엔 일꾼에게 맡겨 둠');
  g.advance(0, true, true, t + MACHINE_HELP_MS);
  assert.equal(ripeN(), 1, '안 맡은 칸은 장비가 거둠');
  assert.ok(g.state.plots[mine].crop && g.state.plots[mine].progress >= carrot.grow, '일꾼이 가는 칸은 남김');
  assert.equal(g.state.plots.filter((p) => !p.crop).length, n - 1, '거둔 칸 파종도 일꾼에게 먼저 맡김');
  g.advance(0, true, true, t + 2 * MACHINE_HELP_MS);
  assert.equal(g.state.plots.filter((p) => !p.crop).length, 0, '30초 더 비어 있으면 장비가 심음');
  g.farmWork(W, t + 2 * MACHINE_HELP_MS);
  assert.equal(g.state.plots[mine].crop, carrot.id);
  assert.ok(g.state.log.some((l) => l.text.startsWith('🧑‍🌾') && l.text.includes('수확')), '일꾼도 자기 칸을 거둠');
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
  const base = 10; // 스프링클러 없음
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

test('모든 장식은 꾸미기 분류(cat) 하나에 속하고, 효과 있는 장식은 건축물 탭, 동물을 입양하는 집은 반려동물 탭에 있다', () => {
  const FX_ELSEWHERE = { 'sunflower-bed': 'nature', sprinkler: 'farm' };
  const cats = new Set(DECOR_CATS.map((c) => c.id));
  for (const d of DECOR) {
    assert.ok(cats.has(d.cat), `${d.id} 의 cat '${d.cat}' 이 DECOR_CATS 에 없음`);
    // 동물(pet)을 입양하는 집은 반려동물 탭에만, 반려동물 탭엔 집만
    if (d.pet) assert.equal(d.cat, 'pets', `${d.id} 는 반려동물 집이니 pets`);
    // 상인 전용 희귀품은 효과가 있어도 생김새대로의 탭에 (살 수 없고 가지고 있을 때만 보이므로)
    // 랜드마크는 perk 에 보이는 모습(움직임)만 적고 효과는 없음 → 랜드마크 탭. 종류마다 하나, 중간 레벨(Lv.14) 이상에 열림
    else if (d.cat === 'landmark') assert.ok(d.max === 1 && d.level >= 14 && d.cost >= 1e6, `${d.id} 랜드마크는 하나만 · Lv.14 이상 · 100만🪙 이상`);
    // 예외: 꽃인 해바라기는 🌳 자연(같은 ☀️ 효과의 수정 정원과 함께), 밭 장비인 스프링클러는 🪵 농장 소품(물뿌리개·물 펌프 옆). 보는 재미(look)는 생김새대로의 탭
    else if (FX_ELSEWHERE[d.id]) assert.equal(d.cat, FX_ELSEWHERE[d.id], `${d.id} 탭`);
    else if ((d.perk || d.id === 'solar') && !d.merchant && !d.look) assert.equal(d.cat, 'fx', `${d.id} 는 효과가 있으니 fx`);
    if (d.cat === 'pets') assert.ok(d.pet, `${d.id} 는 입양할 동물(pet)이 없음`);
    // 효과 있음(초록 칸 · 짧은 요약) ↔ 보는 재미(look) 중 하나로 정해 둠: 설명(perk)이 있으면 요약(short)이 있거나 look
    if (d.perk) assert.ok(d.short || d.look, `${d.id}: 효과면 short, 보는 재미면 look: true`);
    if (d.look) assert.ok(d.cat !== 'fx' && !d.pet, `${d.id}: 보는 재미 장식은 건축물·반려동물 탭에 두지 않음`);
    if (d.cat === 'landmark' && !d.look) assert.ok(['world-tree', 'observatory', 'dig-site'].includes(d.id), `${d.id}: 랜드마크는 보는 재미 (세계수 카드·관측소 별자리·발굴지 유물만 효과)`);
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

test('💗 하트마다 필요한 애정이 늘고(20·45·75·110·150), 애정은 펫마다 하루에 PET_LOVE_PER_DAY 까지만 오른다', () => {
  assert.deepEqual([0, 19, 20, 44, 45, 109, 110, 149, 150].map(petHearts), [0, 0, 1, 1, 2, 3, 4, 4, 5]);
  const g = newGame(), r = g.petRecord(1), day1 = new Date(2026, 11, 17, 10).getTime(), day2 = new Date(2026, 11, 18, 10).getTime();
  let got = 0;
  for (let k = 0; k < PET_LOVE_PER_DAY / 4 + 3; k++) got += g.addLove(r, 4, day1 + k * 20_000); // 한도보다 3번 더
  assert.equal(got, PET_LOVE_PER_DAY, '하루 한도');
  assert.equal(g.loveRoom(r, day1), 0);
  assert.equal(g.addLove(r, 12, day1), 0);
  assert.equal(g.addLove(r, 12, day2), 12, '다음 날 다시 오름');
  r.love = PET_LOVE_MAX - 2;
  assert.equal(g.addLove(r, 4, day2), 2, '최대를 넘지 않음');
});

test('🎁 선물 모두 받기: 선물을 든 펫 모두에게서 한 번에 받고 합계를 돌려줌 (없으면 실패)', () => {
  const g = newGame();
  g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
  g.state.decor.push({ id: 'doghouse', i: 40, j: 40, flip: false, uid: 9011 }, { id: 'cat-tower', i: 43, j: 40, flip: false, uid: 9012 }, { id: 'doghouse', i: 46, j: 40, flip: false, uid: 9013 });
  g.petRecord(9011).gift = { coins: 160 };
  g.petRecord(9012).gift = { fert: 20, why: 'night' };
  g.petRecord(9013);
  const coins = g.state.coins, fert = g.state.res.fert;
  const r = g.act({ type: 'collectAllGifts' });
  assert.equal(r.ok, true);
  assert.deepEqual([r.n, r.coins, r.fert], [2, 160, 20]);
  assert.equal(g.state.coins, coins + 160);
  assert.equal(g.state.res.fert, fert + 20);
  assert.ok([9011, 9012].every((u) => g.state.pets[u].gift === null));
  assert.equal(g.act({ type: 'collectAllGifts' }).ok, false);
});

test('💗 오늘 애정을 다 채운 펫에겐 간식을 사지 않는다 (코인 그대로)', () => {
  const g = newGame();
  g.state.decor.push({ id: 'doghouse', i: 40, j: 40, flip: false, uid: 9002 });
  g.state.coins = 1000;
  const r = g.petRecord(9002);
  g.addLove(r, PET_LOVE_PER_DAY);
  const res = g.treatAnimal(9002);
  assert.equal(res.ok, false);
  assert.equal(g.state.coins, 1000);
});

test('하트가 있으면 시간이 지나 선물: 강아지는 코인, 고양이는 비료. 받으면 비워짐', () => {
  for (const [id, key, each] of [['doghouse', 'coins', PET_GIFT_COINS], ['cat-tower', 'fert', PET_GIFT_FERT]]) {
    const g = petGame(id);
    g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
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

test('🥚 황금 닭장: GOLDEN_EGG_EVERY_S 마다 황금알 하나, 주울 때까지 다음 알은 쉼 · 값은 레벨 구간의 GOLDEN_EGG_SHARE', () => {
  const g = petGame('golden-coop');
  g.advance(GOLDEN_EGG_EVERY_S - 10, true);
  assert.equal(g.act({ type: 'collectGoldenEgg', uid: 9001 }).ok, false, '아직 알이 없음');
  g.advance(20, true);
  assert.equal(g.state.goldenEggs[9001].egg, true);
  assert.equal(g.view().goldenEggs[9001].egg, true);
  const at = g.state.goldenEggs[9001].at;
  assert.ok(at && Math.hypot(at.di, at.dj) <= GOLDEN_EGG_RANGE, '숨긴 자리는 닭장에서 GOLDEN_EGG_RANGE 칸 안');
  assert.deepEqual(g.view().goldenEggs[9001].at, at);
  g.advance(GOLDEN_EGG_EVERY_S * 3, true);
  assert.equal(g.state.goldenEggs[9001].acc, 0, '알이 있으면 다음 알은 쌓이지 않음');
  const lv = g.level, want = Math.max(100, Math.round((levelNeed(lv + 1) - levelNeed(lv)) * GOLDEN_EGG_SHARE));
  const c0 = g.state.coins, r = g.collectGoldenEgg(9001, () => 0);
  assert.equal(r.kind, 'coins');
  assert.equal(r.n, want);
  assert.ok(g.state.coins - c0 >= want, '알값 (레벨이 오르면 레벨 선물이 더해질 수 있음)');
  assert.equal(g.state.goldenEggs[9001].egg, false);
  assert.equal(g.state.goldenEggs[9001].at, undefined, '주우면 자리도 지움');
  assert.equal(g.act({ type: 'collectGoldenEgg', uid: 9001 }).ok, false, '한 번만');
  assert.equal(g.act({ type: 'collectGoldenEgg', uid: 1 }).ok, false, '황금 닭장이 아닌 곳');
  // 가끔 같은 값의 아침햇볕·진짜이슬 (주문 보상과 같은 환산)
  const per = Object.fromEntries(REWARD_KINDS.map((k) => [k.id, k.per]));
  const coinsW = GOLDEN_EGG_KINDS.find((k) => k.id === 'coins').w, sunW = GOLDEN_EGG_KINDS.find((k) => k.id === 'sun').w;
  for (const [roll, kind] of [[coinsW + sunW / 2, 'sun'], [0.999, 'water']]) {
    g.state.goldenEggs[9001].egg = true;
    const v = g.goldenEggCoins, r0 = g.state.res[kind], got = g.collectGoldenEgg(9001, () => roll);
    assert.equal(got.kind, kind);
    assert.equal(got.n, Math.floor(v / per[kind]));
    assert.equal(g.state.res[kind] - r0, got.n);
  }
  // 닭장이 둘이면 처음 놓은 닭장만 제값, 나중 닭장은 GOLDEN_EGG_EXTRA 배
  g.state.decor.push({ id: 'golden-coop', i: 36, j: 36, flip: false, uid: 9002 });
  g.advance(GOLDEN_EGG_EVERY_S + 1, true);
  const full = g.goldenEggCoins, half = Math.max(100, Math.round(full * GOLDEN_EGG_EXTRA));
  assert.equal(g.goldenEggValue(9001), full);
  assert.equal(g.goldenEggValue(9002), half);
  assert.equal(g.collectGoldenEgg(9002, () => 0).n, half);
  g.act({ type: 'storeDecor', uid: 9001 });
  g.advance(1, true);
  assert.equal(g.state.goldenEggs[9001], undefined, '치우면 기록도 지움');
  assert.equal(g.goldenEggValue(9002), g.goldenEggCoins, '처음 닭장을 치우면 남은 닭장이 제값');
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

test('제철 작물은 그 계절에 팔 때 SEASON_MULT 배 (소원 우물 계절도)', () => {
  const g = newGame();
  delete g.inSeason; // 제철 보너스 켬
  delete g.state.buildings.barn;
  const until = Date.now() + 3600_000;
  assert.ok(SEASON_CROPS.winter.includes('carrot') && !SEASON_CROPS.summer.includes('carrot'));
  g.state.seasonWish = { season: 'winter', until };
  let c0 = g.state.coins;
  ripe(g, 0); g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.state.coins - c0, Math.round(carrot.sell * SEASON_MULT));
  const v = g.view().crops.find((c) => c.id === 'carrot');
  assert.ok(v.season); assert.equal(v.base, carrot.sell); assert.equal(v.sell, Math.round(carrot.sell * SEASON_MULT));
  g.state.seasonWish = { season: 'summer', until };
  c0 = g.state.coins;
  ripe(g, 0); g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.state.coins - c0, carrot.sell);
  // 창고에 둔 것도 팔 때 계절대로
  const b = barnGame();
  delete b.inSeason;
  b.state.seasonWish = { season: 'winter', until };
  b.state.stock = { carrot: 4 };
  const b0 = b.state.coins;
  b.act({ type: 'sellStock', crop: 'carrot' });
  assert.equal(b.state.coins - b0, Math.round(carrot.sell * SEASON_MULT) * 4);
});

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

test('⭐ 작물 숙련: 작물마다 거둔 횟수로 별이 오르고, 별만큼 수확 덤 · 덤도 레벨(누적 코인)에 셈', () => {
  assert.deepEqual([0, 999, 1000, 4999, 5000, 20000, 60000, 150000, 1e9].map(masteryStar), [0, 0, 1, 1, 2, 3, 4, 5, 5]);
  assert.equal(masteryBonus(150000), 2, '⭐5 = 수확 ×3');
  const b = barnGame();
  b.fieldYield = () => b.state.fields.map(() => 0); // 스프링클러·창고 덤은 빼고 숙련 덤만
  b.state.mastery = { carrot: MASTERY_STEPS[0] - 1 };
  ripe(b, 0); b.act({ type: 'harvest', plot: 0 }); // 1000번째: ⭐1
  assert.equal(b.state.mastery.carrot, MASTERY_STEPS[0]);
  assert.match(b.state.log[0].text, /당근 숙련 1등급/);
  assert.equal(b.view().crops[0].mastery.star, 1);
  assert.equal(b.view().crops[0].mastery.next, MASTERY_STEPS[1]);
  const l0 = b.state.lifetime.coins, s0 = b.state.stock.carrot;
  for (let k = 0; k < 10; k++) { ripe(b, 0); b.act({ type: 'harvest', plot: 0 }); }
  assert.equal(b.state.stock.carrot - s0, 10 + 2, '+25% → 10번에 덤 2개');
  assert.equal(b.state.lifetime.coins - l0, 12 * carrot.sell, '숙련 덤도 레벨에 셈');
  assert.equal(b.state.mastery.tomato, undefined, '다른 작물은 따로');
});

test('👑 숙련 5등급: 명인 칭호·명인 전용 꾸미기(보관함) · 🌟 황금열매가 열리고, 거두면 ☀️·💧·🧪 중 하나 (레벨엔 안 셈)', () => {
  const b = barnGame();
  b.fieldYield = () => b.state.fields.map(() => 0);
  b.state.res.water = 1e6; b.state.res.sun = 1e6;
  assert.equal(b.view().crops.some((c) => c.golden), false, '명인이 없으면 씨앗 칸에 없음');
  assert.equal(b.act({ type: 'plant', plot: 1, crop: 'golden' }).ok, false, '명인이 없으면 못 심음');
  b.state.mastery = { carrot: MASTERY_STEPS.at(-1) - 1 };
  ripe(b, 0); b.act({ type: 'harvest', plot: 0 });
  assert.equal(b.state.inventory['carrot-rocket'], 1, '명인 전용 꾸미기는 보관함에');
  assert.ok(b.state.log.some((l) => /당근 명인이 되었어요/.test(l.text)));
  assert.ok(b.state.log.some((l) => /황금열매 씨앗이 열렸어요/.test(l.text)));
  const v = b.view();
  assert.equal(v.crops.find((c) => c.id === 'carrot').mastery.master, true);
  const g = v.crops.find((c) => c.golden);
  assert.equal(g.value, GOLDEN_VALUE);
  assert.deepEqual(g.gives, { sun: GOLDEN_VALUE / 4, water: GOLDEN_VALUE / 2, fert: Math.floor(GOLDEN_VALUE / 250) });
  // 한 번 더 5등급이 되는 일은 없지만, 이미 있으면 또 넣지 않음
  b.becomeMaster(carrot);
  assert.equal(b.state.inventory['carrot-rocket'], 1);
  // 씨앗값: 더 넉넉한 자원 한 가지로 (가진 양 ÷ 그 자원 씨앗값으로 비교)
  b.state.res.water = 10_000; b.state.res.sun = 10_000;
  assert.deepEqual(b.plantCost('golden'), { sun: GOLDEN_COST.sun }, '☀️ 로 18번 > 💧 로 9번 → ☀️');
  b.state.res.water = 30_000;
  assert.deepEqual(b.plantCost('golden'), { water: GOLDEN_COST.water });
  assert.ok(b.act({ type: 'plant', plot: 1, crop: 'golden' }).ok);
  assert.equal(b.state.res.water, 30_000 - GOLDEN_COST.water);
  assert.equal(b.state.res.sun, 10_000, '☀️ 는 안 씀');
  b.state.res.water = 1e6; b.state.res.sun = 1e6;
  b.state.res.fert = 100;
  assert.equal(b.act({ type: 'fertilize', plot: 1 }).ok, false, '🧪 비료가 안 들어감');
  assert.equal(b.autoFeed(1), false, '물비료도 안 들어감');
  assert.equal(b.state.plots[1].progress, 0);
  assert.equal(b.state.res.fert, 100);
  b.state.plots[1].progress = GOLDEN_CROP.grow;
  const res0 = { ...b.state.res }, l0 = b.state.lifetime.coins, c0 = b.state.coins, st0 = { ...b.state.stock };
  const r = b.harvestGolden(1, false, () => 0.5); // 가운데 → 💧
  assert.equal(r.kind, 'water');
  assert.equal(b.state.res.water - res0.water, GOLDEN_VALUE / 2);
  assert.equal(b.state.lifetime.coins, l0, '농장 레벨엔 안 셈');
  assert.equal(b.state.coins, c0);
  assert.deepEqual(b.state.stock, st0, '창고에 안 들어감');
  assert.equal(b.state.mastery.golden, 1, '황금열매도 숙련을 셈');
  b.state.mastery.golden = MASTERY_STEPS[0] - 1;
  b.state.plots[1] = { crop: 'golden', progress: GOLDEN_CROP.grow, last: 'golden' };
  const w1 = b.state.res.water;
  b.harvestGolden(1, false, () => 0.5);
  assert.equal(b.state.res.water - w1, Math.floor(GOLDEN_VALUE * 1.25 / 2), '⭐1 → +25%');
  // 명인이 늘면 +25%씩
  b.state.mastery.tomato = MASTERY_STEPS.at(-1);
  assert.equal(b.goldenValue(), GOLDEN_VALUE * 1.25);
});

test('🧬 종자 연구소: 지어야 연구 · 씨앗 절약은 씨앗값 곱하기(햄스터와 곱해도 절반 아래로는 안 감) · 품종 개량은 숙련과 곱한 덤', () => {
  const b = barnGame();
  b.fieldYield = () => b.state.fields.map(() => 0);
  b.state.coins = 1e12;
  assert.equal(b.act({ type: 'upgrade', id: 'seedSave' }).ok, false, '연구소가 없으면 못 함');
  b.state.decor.push({ id: 'seed-lab', i: 2, j: 2, flip: false, uid: b.state.nextUid++ });
  assert.equal(b.act({ type: 'upgrade', id: 'seedSave' }).ok, true);
  const bb = CROPS.find((c) => c.id === 'blueberry');
  assert.equal(b.plantCost('blueberry', 0).water, Math.ceil(bb.cost.water * SEED_SAVE_STEP));
  for (let k = 1; k < SEED_SAVE_MAX + 3; k++) b.act({ type: 'upgrade', id: 'seedSave' });
  assert.equal(b.state.upgrades.seedSave, SEED_SAVE_MAX, '한도까지만');
  assert.equal(b.plantCost('blueberry', 0).water, Math.ceil(bb.cost.water * SEED_SAVE_STEP ** SEED_SAVE_MAX));
  b.hasSkilledPet = () => true; b.petSkillNear = () => true; // 🐹 둘레 밭
  assert.equal(b.plantCost('blueberry', 0).water, Math.ceil(bb.cost.water * Math.max(SEED_COST_FLOOR, 0.8 * SEED_SAVE_STEP ** SEED_SAVE_MAX)), '햄스터와 곱함 (하한 아래로는 안 감)');
  b.state.upgrades.seedSave = SEED_SAVE_MAXES.at(-1);
  assert.equal(b.plantCost('blueberry', 0).water, Math.ceil(bb.cost.water * SEED_COST_FLOOR), '하한까지');
  b.state.upgrades.seedSave = SEED_SAVE_MAX;
  assert.equal(b.view().seedLab.placed, true);
  // 품종 개량 Lv.4 (+20%) × 숙련 ⭐1 (+25%) = +50% → 25번에 덤 12개
  for (let k = 0; k < 4; k++) assert.equal(b.act({ type: 'upgrade', id: 'seedYield' }).ok, true);
  b.state.mastery = { carrot: MASTERY_STEPS[0] };
  const s0 = b.state.stock.carrot || 0;
  for (let k = 0; k < 25; k++) { ripe(b, 0); b.act({ type: 'harvest', plot: 0 }); }
  assert.equal(b.state.stock.carrot - s0, 25 + 12);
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

test('🧪 주문의 비료 덤: 창고가 아무리 커도 본 보상의 ORDER_FERT_SHARE 값어치까지 (특급도)', () => {
  assert.equal(orderFert(500, 20, 8, 2), 2); assert.equal(orderFert(1e6, 40, 8, 2), 5, '예전보다 늘지는 않음'); assert.equal(orderFert(264180, 128472, 8, 2), 211); assert.equal(orderFert(0, 1e6, 6, 4), 4);
  const g = barnGame(18), per = REWARD_KINDS.find((k) => k.id === 'fert').per; g.state.regulars = { '카페 주인': 97 }; let n = 0;
  for (let k = 0; k < 300; k++) { const o = g.makeOrder(); if (o.fert) { n++; assert.ok(o.fert === 2 || o.fert * per <= o.coins * ORDER_FERT_SHARE + per, `${o.coins} ${o.fert}`); } }
  assert.ok(n > 40, '덤은 여전히 가끔 붙음'); const sp = g.makeSpecial(); assert.ok(sp.fert === 4 || sp.fert * per <= sp.coins * ORDER_FERT_SHARE + per);
});

test('주문 보상 종류: 무작위로 코인·아침햇볕·진짜이슬·비타600, 모자란 자원이 더 잘 나옴', () => {
  const g = barnGame();
  const per = Object.fromEntries(REWARD_KINDS.map((k) => [k.id, k.per]));
  // 햇빛만 모자람 → 햇빛이 ORDER_LACK_WEIGHT 배로 잘 나옴 (rand 를 고르게 돌려 셈)
  g.state.res = { sun: 0, water: 1e9, fert: 1e9 }; g.state.coins = 1e9;
  const cnt = {}, N = 500;
  let calls = 0; g.makeOrder(() => (calls++, 0.5)); // 보상 종류는 마지막 rand
  for (let k = 0; k < N; k++) {
    let i = 0;
    const o = g.makeOrder(() => (++i === calls ? (k + 0.5) / N : 0.5));
    cnt[o.kind] = (cnt[o.kind] || 0) + 1;
    if (o.kind === 'coins') assert.equal(o.amount, undefined);
    else assert.equal(o.amount, Math.floor((o.coins + o.fert * per.fert) / per[o.kind]));
  }
  assert.deepEqual(Object.keys(cnt).sort(), ['coins', 'fert', 'sun', 'water']);
  assert.ok(Math.abs(cnt.sun / N - ORDER_LACK_WEIGHT / (ORDER_LACK_WEIGHT + 3)) < 0.02);
  // 진짜이슬 주문 납품: 코인 대신 물
  g.state.orders = [{ id: 8, from: '지나가던 손님', items: { carrot: 2 }, coins: 100, fert: 0, kind: 'water', amount: 50, expires: Date.now() + 3600_000 }];
  g.state.stock = { carrot: 2 };
  const c0 = g.state.coins, w0 = g.state.res.water;
  const r = g.act({ type: 'deliverOrder', id: 8 });
  assert.ok(r.ok); assert.equal(r.kind, 'water');
  assert.equal(g.state.coins, c0);
  assert.equal(g.state.res.water - w0, 50);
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

test('씨앗을 들고 밭을 누르면(sow) 빈칸은 그 자리에서 심기고, 자라던 칸은 거둔 뒤에 바뀜', () => {
  const g = barnGame(1, false), P = g.state.plots, blank = () => { for (let i = 0; i < 4; i++) P[i] = { crop: null, progress: 0, last: 'carrot' }; };
  g.state.lifetime.coins = LEVELS[10]; g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  blank(); P[1] = { crop: 'tomato', progress: 5, last: 'tomato' }; P[2].hold = true;
  const r = g.act({ type: 'reservePlots', plots: [0, 1, 2, 3], crop: 'carrot', sow: true });
  assert.deepEqual([r.ok, r.sown, r.short], [true, 2, 0]); assert.deepEqual([0, 1, 2, 3].map((i) => P[i].crop), ['carrot', 'tomato', null, 'carrot'], '파종 멈춤 칸은 비워 둠');
  assert.equal(P[1].pin, 'carrot'); assert.equal(g.state.seed, 'carrot');
  // 이미 그 작물로 정해 둔 빈칸도 다시 누르면 심김 ("이미 키우고 있어요"라며 빈 채로 두지 않음)
  blank(); assert.equal(g.act({ type: 'reservePlots', plots: [0, 1], crop: 'corn' }).sown, 0, 'sow 가 없으면 정해 두기만'); assert.equal(P[0].crop, null);
  const again = g.act({ type: 'reservePlots', plots: [0, 1], crop: 'corn', sow: true }); assert.deepEqual([again.count, again.sown], [0, 2]);
  // 씨앗값이 모자라면 되는 데까지 심고 몇 칸이 모자랐는지 알려 줌 (자원은 0 아래로 안 감)
  blank(); const c = g.plantCost('corn', 0); g.state.res = { sun: c.sun * 2, water: c.water * 2, fert: 0 };
  const few = g.act({ type: 'reservePlots', plots: [0, 1, 2, 3], crop: 'corn', sow: true }); assert.deepEqual([few.sown, few.short], [2, 2]); assert.ok(g.state.res.sun >= 0 && g.state.res.water >= 0);
});

test('칸은 🔖 고정 작물과 🤖 알아서 둘 중 하나: 예약하면 알아서 심기가 꺼지고 계속 그 작물, 알아서 심기를 켜면 예약이 풀림', () => {
  const g = barnGame(1, false);
  g.state.lifetime.coins = LEVELS[10];
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  g.state.plots.forEach((p, i) => { g.state.plots[i] = { crop: 'carrot', progress: 0, last: 'carrot' }; });
  const ripe = (i) => { g.state.plots[i].progress = 1e9; g.harvest(i); };
  // 꺼진 칸에 예약 → 거둔 뒤부터 계속 그 작물
  assert.ok(g.act({ type: 'reservePlots', plots: [0, 1], crop: 'tomato' }).ok);
  ripe(0);
  assert.equal(g.seedFor(0), 'tomato');
  g.plant(0, g.seedFor(0), true, g.state.plots[0].last);
  ripe(0);
  assert.equal(g.seedFor(0), 'tomato', '한 번 심고 끝이 아니라 계속');
  // 알아서 심기를 켜면 예약은 풀리고 알아서
  g.act({ type: 'setPlotAuto', plots: [1, 2, 3], on: true });
  assert.equal(g.state.plots[1].pin, undefined, '알아서 심기를 켜면 예약이 풀림');
  [1, 2, 3].forEach(ripe);
  assert.deepEqual([1, 2, 3].map((i) => g.seedFor(i)), ['blueberry', 'blueberry', 'blueberry']);
  // 알아서 심기 칸에 예약 → 알아서 심기가 꺼지고 그 작물로 고정 (한 번만이 아님)
  assert.ok(g.act({ type: 'reservePlots', plots: [2], crop: 'corn' }).ok);
  assert.equal(g.state.plots[2].auto, undefined, '예약하면 알아서 심기가 꺼짐');
  assert.equal(g.seedFor(2), 'corn');
  g.plant(2, g.seedFor(2), true, g.state.plots[2].last);
  ripe(2);
  assert.equal(g.seedFor(2), 'corn', '계속 옥수수');
  // 지금 자라는 작물로 예약해도 그 작물로 고정 (알아서 심기 꺼짐)
  g.plant(3, 'carrot', true);
  assert.ok(g.act({ type: 'reservePlots', plots: [3], crop: 'carrot' }).ok);
  assert.equal(g.state.plots[3].auto, undefined, '지금 작물로 예약해도 알아서 심기가 꺼짐');
  ripe(3);
  assert.equal(g.seedFor(3), 'carrot');
  g.act({ type: 'setPlotAuto', plots: [3], on: true });
  // 취소 (crop: null): 자라는 칸은 지금 작물로 되돌림
  g.plant(1, 'carrot', true);
  g.act({ type: 'setPlotAuto', plots: [1], on: false });
  assert.ok(g.act({ type: 'reservePlots', plots: [1], crop: 'tomato' }).ok);
  assert.ok(g.act({ type: 'reservePlots', plots: [1], crop: null }).ok);
  ripe(1);
  assert.equal(g.seedFor(1), 'carrot');
  // 예약한 작물을 살 자원이 없으면 다른 걸 대신 심지 않고 기다림
  g.state.res = { sun: 12, water: 18, fert: 0 }; // 옥수수(💧30 ☀️22)는 못 사고 토마토까진 됨
  g.state.plots[2] = { crop: null, progress: 0, last: 'corn' };
  assert.equal(g.pickCrop(2), null);
  // 알아서 고른 작물(블루베리)도 자원이 모자라면 싼 작물로 대신 심지 않고 기다림
  assert.equal(g.seedFor(3), 'blueberry');
  assert.equal(g.pickCrop(3), null, '토마토로 대신 심지 않음');
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  assert.equal(g.pickCrop(3), 'blueberry', '자원이 모이면 고른 작물');
  assert.equal(g.state.plots[3].auto, true, '수확·심기를 거쳐도 칸의 알아서 표시는 남음');
  // 끄면 그 칸이 마지막에 기억한 작물
  g.act({ type: 'setPlotAuto', plots: [3], on: false });
  assert.equal(g.seedFor(5), 'carrot', '켜지 않은 칸은 처음부터 기억한 작물');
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

test('공방 재료 아껴 두기 (#25): 고른 재료만 창고에 쌓이고 나머지로 만듦 · 모두 아껴 두면 멈춘 것 · 다시 만들기는 모두 다시 씀', () => {
  const g = barnGame(1, false), jam = () => g.workshopView()['jam-workshop'], spare = (input, on) => g.act({ type: 'pauseWorkshop', id: 'jam-workshop', input, on });
  g.state.lifetime.coins = LEVELS[25]; g.state.orders = [];
  g.state.decor.push({ uid: 961, id: 'jam-workshop', i: 40, j: 40 }, { uid: 962, id: 'cheese-workshop', i: 42, j: 40 });
  g.state.stock = { blueberry: 10, strawberry: 10 };
  assert.ok(spare('blueberry', true).ok);
  g.advanceWorkshops(180, true);
  assert.deepEqual(g.state.stock, { blueberry: 10, strawberry: 7 }, '블루베리는 그대로, 딸기로만');
  assert.equal(jam().working, 'strawberry'); assert.equal(jam().paused, false);
  g.advanceWorkshops(3600, true); g.advanceWorkshops(1, true); // 재료가 없으면 다음 틱에 쌓인 시간을 비움
  assert.deepEqual(g.state.stock, { blueberry: 10 }, '딸기가 다 떨어져도 아껴 둔 건 안 씀'); assert.equal(jam().working, null);
  assert.ok(spare('strawberry', true).ok); assert.equal(jam().paused, true, '모두 아껴 두면 멈춘 것'); assert.equal(jam().stopped, false);
  assert.ok(g.act({ type: 'pauseWorkshop', id: 'jam-workshop', on: false }).ok);
  assert.equal(jam().paused, false); assert.ok(jam().inputs.every((x) => !x.spared), '다시 만들기는 모두 다시 씀');
  g.advanceWorkshops(60, true); assert.equal(g.state.stock.blueberry, 9);
  // 통째로 멈췄다 켜도 고른 것은 남음 · 재료가 하나뿐인 공방이나 엉뚱한 재료는 안 됨
  spare('blueberry', true); g.act({ type: 'pauseWorkshop', id: 'jam-workshop', on: true }); g.act({ type: 'pauseWorkshop', id: 'jam-workshop', on: false });
  assert.deepEqual(jam().inputs.filter((x) => x.spared).map((x) => x.id), ['blueberry']);
  assert.equal(g.act({ type: 'pauseWorkshop', id: 'cheese-workshop', input: 'milk', on: true }).ok, false);
  for (const x of ['corn', '__proto__', 7, {}]) assert.equal(spare(x, true).ok, false);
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
  // 증축한 건물도 보관함에 넣을 수 있고, 다시 놓으면 레벨이 돌아옴 (높은 것부터)
  assert.ok(g.act({ type: 'storeDecor', uid: 970 }).ok);
  assert.ok(g.act({ type: 'storeDecor', uid: 971 }).ok);
  assert.equal(g.state.inventory['cow-pen'], 2);
  assert.deepEqual(g.state.storedLv['cow-pen'], [4]);
  assert.ok(g.act({ type: 'placeDecor', id: 'cow-pen', i: 40, j: 40 }).ok);
  assert.equal(g.state.decor.at(-1).lv, 4, '보관해 둔 Lv.4 가 먼저');
  assert.ok(g.act({ type: 'placeDecor', id: 'cow-pen', i: 44, j: 40 }).ok);
  assert.equal(g.state.decor.at(-1).lv, undefined, '그다음은 Lv.0');
  assert.equal(g.state.storedLv['cow-pen'], undefined);
  assert.equal(g.act({ type: 'upgradeDecor', uid: 8001 }).ok, false, '증축 못 하는 장식');
});

test('🔨 모든 목장·닭장 한 단계: 레벨이 낮은 것부터, 코인이 되는 데까지 · 다른 종류·보관함은 그대로', () => {
  const g = newGame(), U = DECOR_UPGRADES['chicken-coop'];
  g.state.decor.push({ uid: 990, id: 'chicken-coop', i: 40, j: 40, lv: 3 }, { uid: 991, id: 'chicken-coop', i: 44, j: 40 }, { uid: 992, id: 'chicken-coop', i: 48, j: 40, lv: 1 }, { uid: 993, id: 'cow-pen', i: 40, j: 46 });
  g.state.inventory['chicken-coop'] = 1;
  g.state.coins = U.cost(0) + U.cost(1); // Lv.0·1 두 곳만 됨
  let r = g.act({ type: 'upgradeDecorAll', id: 'chicken-coop' });
  assert.deepEqual([r.ok, r.n, r.all, r.spent], [true, 2, false, U.cost(0) + U.cost(1)]);
  const lv = () => [990, 991, 992, 993].map((u) => g.state.decor.find((d) => d.uid === u).lv || 0);
  assert.deepEqual(lv(), [3, 1, 2, 0], '낮은 두 곳만, 소 목장은 그대로');
  g.state.coins = 1e9;
  r = g.act({ type: 'upgradeDecorAll', id: 'chicken-coop' });
  assert.deepEqual([r.n, r.all], [3, true]);
  assert.deepEqual(lv(), [4, 2, 3, 0]);
  assert.equal(g.state.inventory['chicken-coop'], 1, '보관함 것은 그대로');
  g.state.coins = 0;
  assert.equal(g.act({ type: 'upgradeDecorAll', id: 'chicken-coop' }).ok, false, '코인 부족');
  g.state.coins = 1e9;
  assert.equal(g.act({ type: 'upgradeDecorAll', id: 'bench' }).ok, false, '증축 못 하는 장식');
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
  assert.ok(m && m.trades.filter((x) => !x.ticket && !x.premium && !x.special).length === MERCHANT_TRADES); // 🎫 계절 티켓·✨ 특등급 귀한 물건·특상품은 가끔 한 자리 더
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
  g.specialReady = () => false; // ✨ 특상품 줄은 따로 시험 (theme-sets) — 여기선 보통 교환 자리만 셈
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  const now = Date.now();
  g.state.nextMerchantAt = now - 1;
  g.advanceMerchant(now);
  const tr = g.state.merchant.trades[0];
  assert.equal(g.act({ type: 'merchantTrade', k: tr.k }).ok, false, '작물이 없으면 못 바꿈');
  for (const [id, n] of Object.entries(tr.want)) g.state.stock[id] = n + 1;
  // 요정의 집은 아주 가끔(FAIRY_QUEEN_CHANCE) 여왕 요정의 집으로 와서, 받은 물건(r.item)으로 셈
  const coins = g.state.coins, before = { ...g.state.inventory };
  const r = g.act({ type: 'merchantTrade', k: tr.k });
  assert.ok(r.ok);
  assert.ok(r.item === tr.item || (tr.item === 'fairy-house' && r.item === 'fairy-house-queen'), r.item);
  assert.equal(g.state.inventory[r.item], (before[r.item] || 0) + 1);
  assert.equal(g.state.coins, coins, '코인은 안 씀');
  for (const id of Object.keys(tr.want)) assert.equal(g.state.stock[id], 1);
  assert.equal(g.act({ type: 'merchantTrade', k: tr.k }).ok, false, '한 번만');
  // 상인 전용 반려동물 1마리, 코인으로 살 수 있는 물건은 안 내놓음
  const items = g.state.merchant.trades.filter((x) => !x.ticket && !x.premium).map((x) => DECOR.find((d) => d.id === x.item)); // 🎫 티켓 자리는 빼고
  assert.equal(items.filter((d) => d.pet).length, 1);
  assert.ok(items.every((d) => d.merchant && d.cost == null));
  g.state.merchant.until = now - 1;
  assert.equal(g.act({ type: 'merchantTrade', k: 1 }).ok, false, '떠난 뒤엔 못 바꿈');
});

test('떠돌이 상인: 희귀품 2개 + 상인 전용 반려동물 1마리, 아직 없는 것부터 (가끔·다 모았으면 늘 가진 동물 한 마리 더), 코인으로는 못 삼', () => {
  const g = barnGame(5, true);
  g.specialReady = () => false; // ✨ 특상품 줄은 따로 시험 (theme-sets) — 여기선 보통 교환 자리만 셈
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  const rares = DECOR.filter((d) => d.merchant && !d.noTrade && !d.pet).map((d) => d.id);
  g.seasonAt = () => 'summer'; // 여름: 계절 한정 가운데 아기 수달만
  const pets = DECOR.filter((d) => d.merchant && !d.noTrade && d.pet && !d.soon && (!d.season || d.season === 'summer')).map((d) => d.id); // soon: 그림이 아직 없어 상인이 안 내놓음
  assert.ok(rares.length >= 6);
  assert.deepEqual(pets.sort(), ['alpaca-barn', 'fawn-nest', 'fox-den', 'hedgehog-burrow', 'otter-holt', 'panda-house', 'pony-stable', 'raccoon-log', 'red-panda-stump']);
  for (let k = 0; k < 30; k++) {
    const items = g.makeTrades().filter((x) => !x.ticket).map((x) => x.item);
    assert.equal(items.length, MERCHANT_TRADES);
    assert.equal(items.filter((id) => rares.includes(id)).length, MERCHANT_RARES);
    assert.equal(items.filter((id) => pets.includes(id)).length, 1);
  }
  // 아무것도 없으면 '가진 동물' 차례여도 새 동물
  for (let k = 0; k < 10; k++) assert.equal(g.makeTrades(Math.random, true).filter((x) => pets.includes(x.item)).length, 1);
  // 하나 빼고 다 가지고 있으면 그 하나는 꼭 나옴 (희귀품·반려동물 각각). 가진 동물 차례면 가진 것 가운데 하나
  for (const id of [...rares.slice(1), ...pets.slice(1)]) g.state.inventory[id] = 1;
  for (let k = 0; k < 20; k++) {
    const items = g.makeTrades(Math.random, false).map((x) => x.item);
    assert.ok(items.includes(rares[0]) && items.includes(pets[0]));
    const old = g.makeTrades(Math.random, true).map((x) => x.item).filter((id) => pets.includes(id));
    assert.ok(old.length === 1 && old[0] !== pets[0], '가진 동물 한 마리 더');
  }
  // 확률은 MERCHANT_OLD_PET 쯤
  let n = 0;
  for (let k = 0; k < 2000; k++) if (!g.makeTrades().some((x) => x.item === pets[0])) n++;
  assert.ok(Math.abs(n / 2000 - MERCHANT_OLD_PET) < 0.05, String(n));
  // 이번 계절 상인 전용 반려동물을 다 가졌으면 늘 가진 동물 한 마리 더 (가진 동물 차례가 아니어도)
  g.state.inventory[pets[0]] = 1;
  for (let k = 0; k < 20; k++) {
    for (const old of [false, true]) {
      const items = g.makeTrades(Math.random, old).map((x) => x.item);
      assert.equal(items.filter((id) => rares.includes(id)).length, MERCHANT_RARES);
      assert.equal(items.filter((id) => pets.includes(id)).length, 1);
    }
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

test('🎫 계절 티켓: 상인이 가끔 가져오고 (밭 1시간어치 작물) · 우물 없이 한 장에 1시간 · 같은 계절이면 1시간 늘림', async () => {
  const { MERCHANT_TICKET_CHANCE, SEASON_TICKET_GROW_MIN, SEASON_WISH_MS } = await import('../src/game.js');
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  let n = 0;
  const T = 2000;
  for (let k = 0; k < T; k++) {
    const ts = g.makeTrades(), tk = ts.filter((x) => x.ticket);
    assert.ok(tk.length <= 1);
    if (!tk.length) continue;
    n++;
    assert.equal(new Set(ts.map((x) => x.k)).size, ts.length, 'k 가 겹치지 않음');
    const want = Object.entries(tk[0].want), kinds = want.length;
    assert.ok(kinds >= 1 && kinds <= 2);
    for (const [id, m] of want) assert.equal(m, Math.max(5, Math.min(Math.round(g.stockCap * 0.3), g.growDemand(CROPS.find((c) => c.id === id), SEASON_TICKET_GROW_MIN, kinds))), id);
  }
  assert.ok(Math.abs(n / T - MERCHANT_TICKET_CHANCE) < 0.06, `티켓 ${n}/${T}`);
  // 교환하면 티켓 한 장
  const now = Date.now();
  g.state.merchant = { id: 1, arrived: now, seen: now, until: now + 60_000, trades: [{ k: 0, ticket: true, want: { carrot: 10 }, done: false }] };
  g.state.stock.carrot = 10;
  assert.ok(g.merchantTrade(0).ticket);
  assert.equal(g.state.seasonTickets, 1);
  assert.equal(g.state.stock.carrot || 0, 0);
  // 쓰기: 우물 없이도 · 날짜대로인 지금 계절은 못 고름 · 없으면 못 씀
  assert.ok(!g.state.decor.some((d) => d.id === 'wishing-well'));
  const t0 = Date.UTC(2026, 6, 1, 3); // 7월: 여름
  assert.equal(g.useSeasonTicket(g.seasonAt(t0), t0).ok, false);
  assert.equal(g.useSeasonTicket('winter', t0).ok, true);
  assert.equal(g.seasonAt(t0 + 1000), 'winter');
  assert.equal(g.state.seasonTickets, 0);
  assert.equal(g.useSeasonTicket('spring', t0).ok, false, '티켓이 없으면 못 씀');
  // 같은 계절을 또 쓰면 1시간 늘림, 다른 계절이면 지금부터 1시간
  g.state.seasonTickets = 2;
  g.useSeasonTicket('winter', t0 + 1000);
  assert.equal(g.state.seasonWish.until, t0 + 2 * SEASON_WISH_MS);
  g.useSeasonTicket('autumn', t0 + 2000);
  assert.deepEqual(g.state.seasonWish, { season: 'autumn', until: t0 + 2000 + SEASON_WISH_MS });
  assert.equal(g.seasonAt(t0 + 2000 + SEASON_WISH_MS + 1), 'summer', '끝나면 날짜대로');
  assert.equal(g.wishView(t0 + 3000).tickets, 0);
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

test('주문의 우유는 목장이 1시간(특급 3시간) 동안 만드는 양까지만 — 우유 주문이 다 겹쳐도 기한 안에 채움', () => {
  const g = barnGame(5, true);
  g.state.lifetime.coins = LEVELS[14];
  g.state.decor.push({ uid: 9902, id: 'cow-pen', i: 40, j: 40 }, { uid: 9903, id: 'cow-pen', i: 44, j: 40 });
  const perH = (g.decorSpeed('cow-pen') * 3600) / COW_EVERY_S;
  assert.equal(g.milkOrderCap(GOODS_ORDER_H), Math.floor(perH * GOODS_ORDER_H));
  let seen = 0;
  for (let k = 0; k < 400; k++) {
    const o = g.makeOrder(), n = o.items.milk;
    if (!n) continue;
    seen++;
    assert.ok(n <= Math.max(3, Math.floor(perH * GOODS_ORDER_H)), `우유 ${n}병 (1시간 ${perH.toFixed(0)}병)`);
  }
  assert.ok(seen > 0);
  // 주문 자리가 모두 우유여도 합이 가장 짧은 기한 동안 만드는 양보다 적음
  assert.ok(g.orderSlots * GOODS_ORDER_H < ORDER_LIFE_H[0] + 1.01, '자리 수 × 1시간 ≲ 가장 짧은 기한');
  assert.ok(g.stockCap * 0.3 > perH * ORDER_LIFE_H[1], '창고 크기로만 정하면 넘쳤을 상황');
  // 🎪 특급: 3시간어치까지
  let sp = 0;
  for (let k = 0; k < 400; k++) {
    const o = g.makeSpecial(Math.random, { from: '촌장 할아버지', life: 18 }); const n = o?.items.milk;
    if (!n) continue;
    sp++;
    assert.ok(n <= Math.max(3, Math.floor(perH * GOODS_SPECIAL_H)), `특급 우유 ${n}병 (3시간 ${(perH * 3).toFixed(0)}병)`);
  }
  assert.ok(sp > 0, '특급 주문에도 우유가 나옴');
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
function skillGame(id, love = PET_LOVE_MAX) {
  const g = barnGame(5, true);
  const t = plotTile(g.state.fields, 0);
  const uid = 7700 + Math.floor(Math.random() * 99);
  g.state.decor.push({ id, i: t.i - 1, j: t.j, flip: false, uid });
  g.petRecord(uid).love = love;
  return { g, uid };
}

test('펫 도감: 데려오면 오르고 집을 치워도 남음, 모은 하트는 가장 많았던 만큼, 업적 목표는 동물 수와 같음', () => {
  const g = newGame();
  g.state.decor = g.state.decor.filter((d) => !DECOR.find((c) => c.id === d.id)?.pet);
  g.state.petsSeen = {};
  g.state.decor.push({ id: 'panda-house', i: 30, j: 30, flip: false, uid: 9101 });
  g.advancePets(1, true);
  assert.ok(g.state.petsSeen.panda?.at);
  g.state.pets[9101].love = PET_LOVE_MAX; // 하트 5개
  g.advancePets(1, true);
  assert.equal(g.state.petsSeen.panda.hearts, 5);
  g.state.decor = g.state.decor.filter((d) => d.uid !== 9101); // 집을 치움
  g.advancePets(1, true);
  const p = g.diaryView().pets;
  assert.equal(p.length, DECOR.filter((d) => d.pet).length);
  const panda = p.find((x) => x.pet === 'panda');
  assert.ok(panda.at && panda.merchant); assert.equal(panda.hearts, 5);
  assert.equal(p.find((x) => x.pet === 'fox').at, 0);
  assert.equal(ACHIEVEMENTS.find((a) => a.id === 'pets-all').goal, DECOR.filter((d) => d.pet && !d.soon).length); // soon: 아직 데려올 수 없는 동물은 목표에 안 셈
});

test('하트 5개 알파카: 선물에 진짜이슬(물)도 함께 (하트 4개면 코인만)', () => {
  for (const [love, water] of [[PET_LOVE_MAX, true], [PET_LOVE_MAX - 1, false]]) {
    const { g, uid } = skillGame('alpaca-barn', love);
    const h = petHearts(love);
    g.state.pets[uid].giftAcc = 0.999;
    g.advancePets(PET_GIFT_EVERY_S, true);
    const gift = g.state.pets[uid].gift;
    assert.equal(gift.coins, PET_GIFT_COINS * h);
    assert.equal(gift.water || 0, water ? PET_GIFT_COINS * h * ALPACA_WATER : 0);
    const w0 = g.state.res.water;
    assert.equal(g.act({ type: 'collectGift', uid }).ok, true);
    assert.equal(g.state.res.water - w0, gift.water || 0);
  }
});

test('아기 펭귄: 떠돌이 상인이 겨울에만 데려옴, 하트 5개면 겨울 선물 2배', () => {
  {
    const g = barnGame(5, true);
    g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
    for (const id of DECOR.filter((d) => d.merchant && d.pet && d.id !== 'penguin-igloo').map((d) => d.id)) g.state.inventory[id] = 1; // 나머지 상인 동물은 다 있음
    for (const [season, want] of [['winter', true], ['summer', false]]) {
      g.seasonAt = () => season;
      for (let k = 0; k < 10; k++) assert.equal(g.makeTrades(Math.random, false).some((x) => x.item === 'penguin-igloo'), want, season);
    }
  }
  for (const [season, mult] of [['winter', PENGUIN_WINTER_MULT], ['spring', 1]]) {
    const { g, uid } = skillGame('penguin-igloo');
    g.seasonAt = () => season;
    g.state.pets[uid].giftAcc = 0.999;
    g.advancePets(PET_GIFT_EVERY_S, true);
    assert.equal(g.state.pets[uid].gift.coins, PET_GIFT_COINS * 5 * mult, season);
  }
});

test('🐻 아기 곰: 일반 상점에서 Lv.15부터 50만 코인 · 하트 5개면 산딸기를 따 와 선물 코인 2배 (하트 4개면 그대로)', () => {
  const d = DECOR.find((x) => x.id === 'bear-den');
  assert.equal(d.cost, 500_000); assert.equal(d.level, 15); assert.equal(d.pet, 'bear'); assert.ok(!d.merchant);
  for (const n of ['bear-den', 'pet-bear', 'pet-bear-face']) assert.ok(fs.existsSync(`public/assets/props/${n}.webp`), n);
  for (const [love, mult, why] of [[PET_LOVE_MAX, BEAR_BERRY_MULT, 'berry'], [PET_LOVE_MAX - 1, 1, undefined]]) {
    const { g, uid } = skillGame('bear-den', love);
    g.state.pets[uid].giftAcc = 0.999;
    g.advancePets(PET_GIFT_EVERY_S, true);
    const h = love === PET_LOVE_MAX ? 5 : 4, gift = g.state.pets[uid].gift;
    assert.equal(gift.coins, PET_GIFT_COINS * h * mult); assert.equal(gift.why, why);
  }
});

test('하트 5개 햄스터: 집 둘레 밭은 심을 때 ☀️·💧 20% 덜 듦 (먼 밭·하트 4개는 그대로)', () => {
  for (const [love, save] of [[PET_LOVE_MAX, true], [PET_LOVE_MAX - 1, false]]) {
    const { g } = skillGame('hamster-house', love);
    g.state.lifetime.coins = LEVELS[6];
    g.state.res.sun = g.state.res.water = 1e6;
    const near = 0;
    g.state.plots[near] = {};
    const c = CROPS.find((x) => x.id === 'strawberry').cost;
    let r = { ...g.state.res };
    assert.ok(g.plant(near, 'strawberry').ok);
    assert.equal(r.sun - g.state.res.sun, save ? Math.ceil(c.sun * (1 - HAMSTER_SEED_SAVE)) : c.sun);
    assert.equal(r.water - g.state.res.water, save ? Math.ceil(c.water * (1 - HAMSTER_SEED_SAVE)) : c.water);
    const home = g.state.decor.find((d) => d.id === 'hamster-house'); home.i += 40; home.j += 40; // 멀리 옮기면 그대로
    g.state.plots[near] = {};
    r = { ...g.state.res };
    assert.ok(g.plant(near, 'strawberry').ok);
    assert.equal(r.sun - g.state.res.sun, c.sun);
  }
});

test('계절 한정 상인 동물: 햄스터는 봄, 아기 펭귄은 겨울', () => {
  assert.equal(DECOR.find((d) => d.id === 'hamster-house').season, 'spring');
  assert.equal(DECOR.find((d) => d.id === 'penguin-igloo').season, 'winter');
});

test('아기 수달(여름): 하트 5개면 여름엔 💧 물 수집 +15%, 선물은 조개로 1.5배 · 다른 계절엔 그대로', () => {
  assert.equal(DECOR.find((d) => d.id === 'otter-holt').season, 'summer');
  for (const [season, on] of [['summer', true], ['autumn', false]]) {
    const { g, uid } = skillGame('otter-holt');
    g.seasonAt = () => season;
    const weak = skillGame('otter-holt', PET_HEART_LOVE[4]).g; weak.seasonAt = () => season;
    assert.ok(Math.abs(g.decorBonus.water - weak.decorBonus.water - (on ? OTTER_WATER : 0)) < 1e-9, season);
    g.state.pets[uid].giftAcc = 0.999;
    g.advancePets(PET_GIFT_EVERY_S, true);
    assert.equal(g.state.pets[uid].gift.coins, PET_GIFT_COINS * 5 * (on ? OTTER_SHELL_MULT : 1), season);
    assert.equal(g.state.pets[uid].gift.why, on ? 'shell' : undefined);
  }
});

test('아기 카피바라(가을): 하트 5개면 온천 둘레 다른 반려동물의 선물이 30% 빨리 · 먼 집·하트 4개는 그대로', () => {
  assert.equal(DECOR.find((d) => d.id === 'capybara-onsen').season, 'autumn');
  const run = (capyLove, dj) => {
    const { g, uid } = skillGame('fox-den');
    const fox = g.state.decor.find((d) => d.uid === uid);
    g.state.decor.push({ id: 'capybara-onsen', i: fox.i + 1, j: fox.j + dj, flip: false, uid: 9901 });
    g.petRecord(9901).love = capyLove;
    g.state.pets[uid].giftAcc = 0;
    g.advancePets(PET_GIFT_EVERY_S / 2, true);
    return g.state.pets[uid].giftAcc;
  };
  assert.ok(Math.abs(run(PET_LOVE_MAX, 0) - 0.5 * CAPY_GIFT_RATE) < 1e-9, '둘레');
  assert.ok(Math.abs(run(PET_LOVE_MAX, 9) - 0.5) < 1e-9, '먼 집');
  assert.ok(Math.abs(run(PET_HEART_LOVE[4], 0) - 0.5) < 1e-9, '하트 4개');
});

test('아기 카피바라: 온천 둘레 친구들의 하트 5개 능력이 1.3배 · 먼 집·하트 4개(카피바라든 친구든)는 그대로 · 온천이 둘이어도 한 번', () => {
  const beside = (id, love = PET_LOVE_MAX, capy = PET_LOVE_MAX, far = 0, n = 1) => { const { g, uid } = skillGame(id, love), d = g.state.decor.find((x) => x.uid === uid); for (let k = 0; k < n; k++) { g.state.decor.push({ id: 'capybara-onsen', i: d.i + 1, j: d.j + far, flip: false, uid: 9901 + k }); g.petRecord(9901 + k).love = capy; } return { g, uid }; };
  const sun = (...a) => { const { g } = beside('turtle-house', ...a), base = skillGame('turtle-house', PET_HEART_LOVE[4]).g; return Math.round((g.decorBonus.sun - base.decorBonus.sun) * 1000) / 1000; };
  assert.equal(sun(), 0.13); assert.equal(sun(PET_LOVE_MAX, PET_LOVE_MAX, 9), 0.1, '먼 집'); assert.equal(sun(PET_LOVE_MAX, PET_HEART_LOVE[4]), 0.1, '카피바라 하트 4개'); assert.equal(sun(PET_HEART_LOVE[4]), 0, '친구 하트 4개'); assert.equal(sun(PET_LOVE_MAX, PET_LOVE_MAX, 0, 2), 0.13, '온천 둘');
  const { g, uid } = beside('red-panda-stump'); assert.ok(Math.abs(g.orderPet - 0.13) < 1e-9); assert.equal(g.view().pets[uid].boost, true); assert.deepEqual(g.view().pets[9901].pals, [uid]); assert.equal(g.view().pets[9901].boost, undefined, '온기를 주는 쪽은 안 받음');
  const near = beside('rabbit-hutch').g; for (let n = 0; n < near.state.plots.length; n++) assert.ok([0, CAPY_BOOST].includes(near.petSkillNear('rabbit', n)));
  const gift = (far) => { const { g: q, uid: u } = beside('bear-den', PET_LOVE_MAX, PET_LOVE_MAX, far); q.state.pets[u].giftAcc = .999; q.advancePets(PET_GIFT_EVERY_S, true); return q.state.pets[u].gift; }; const [a, b] = [gift(9), gift(0)]; assert.equal(a.why, 'berry'); assert.ok(b.coins > a.coins && b.m > 1 && a.m === undefined, JSON.stringify([a, b]));
});

test('하트 5개 능력: 모든 종에 설명이 있음', () => {
  const species = new Set(DECOR.filter((d) => d.pet).map((d) => d.pet.split('-')[0]));
  species.delete('dragon'); // 눈꽃 아기 용의 농장 능력은 아직 안 정함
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
  g.petRecord(uid).love = PET_LOVE_MAX - 1;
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
  const a = skillGame('rabbit-hutch'), b = skillGame('rabbit-hutch', PET_LOVE_MAX - 1);
  for (const g of [a.g, b.g]) { g.state.plots[0] = { crop: 'tomato', progress: 0 }; g.advance(10, true); }
  assert.ok(Math.abs(a.g.state.plots[0].progress / b.g.state.plots[0].progress - (1 + RABBIT_GROW)) < 0.01);
  const h = skillGame('hedgehog-burrow'), n = skillGame('hedgehog-burrow', PET_LOVE_MAX - 1);
  for (const g of [h.g, n.g]) { g.state.plots[0] = { crop: 'pumpkin', progress: 0 }; g.state.res.fert = 100; assert.ok(g.act({ type: 'fertilize', plot: 0 }).ok); }
  assert.ok(Math.abs(h.g.state.plots[0].progress / n.g.state.plots[0].progress - (1 + HEDGEHOG_FERT)) < 1e-9);
});

test('하트 5개 레서판다: 주문 보상 코인 +10%', () => {
  const got = [];
  for (const love of [PET_LOVE_MAX, 0]) {
    const { g } = skillGame('red-panda-stump', love);
    g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
    g.state.stock = { carrot: 10 };
    g.state.orders = [{ id: 1, from: '빵집 할머니', items: { carrot: 10 }, coins: 1000, fert: 0, expires: Date.now() + 3600_000 }];
    const before = g.state.coins, r = g.deliverOrder(1);
    assert.ok(r.ok);
    got.push(g.state.coins - before);
    assert.equal(r.coins, got.at(-1));
  }
  assert.deepEqual(got, [1100, 1000]);
});

test('하트 5개 앵무새: 주문 보상 +10%, 레서판다와 함께면 +20% · 가게에서 Lv.10부터 20만 코인', () => {
  const pay = (homes) => {
    const { g } = skillGame(homes[0], PET_LOVE_MAX);
    g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
    for (const [k, id] of homes.slice(1).entries()) { const uid = 9500 + k; g.state.decor.push({ id, i: 40 + k * 3, j: 40, flip: false, uid }); g.state.pets[uid] = { love: PET_LOVE_MAX }; }
    g.state.stock = { carrot: 10 };
    g.state.orders = [{ id: 1, from: '빵집 할머니', items: { carrot: 10 }, coins: 1000, fert: 0, expires: Date.now() + 3600_000 }];
    const before = g.state.coins; assert.ok(g.deliverOrder(1).ok);
    return g.state.coins - before;
  };
  assert.equal(PARROT_ORDER, 0.1);
  assert.equal(pay(['parrot-stand']), 1100);
  assert.equal(pay(['parrot-stand', 'red-panda-stump']), 1200);
  const d = DECOR.find((x) => x.id === 'parrot-stand');
  assert.ok(d.pet === 'parrot' && d.cost === 200_000 && d.level === 10 && !d.merchant);
  const g = barnGame(5, true);
  g.state.coins = 1e6;
  assert.equal(g.act({ type: 'buyDecor', id: 'parrot-stand' }).ok, false, 'Lv.10 전엔 못 삼');
});

test('화면의 ×배율·남은 시간은 실제 수집·성장과 같음: 펫·개척지·풍요의 바람·벌통까지', () => {
  const { g } = skillGame('turtle-house'), s = g.state, use = { output: 2500, input: 0, cacheRead: 0, cacheWrite: 0, toolUses: 200, at: Date.now() };
  s.frontier = { ...s.frontier, meadow: { start: 0, done: 0, open: true }, lake: { start: 0, done: 0, open: true } }; s.buffs = { gain: Date.now() + 60_000 };
  const fx = g.view().gainFx, mul = fx.all.reduce((a, x) => a * x.mul, 1); assert.ok(fx.sun.some((x) => x.id === 'turtle') && fx.sun.some((x) => x.zone === 'meadow') && fx.water.some((x) => x.zone === 'lake') && fx.all.some((x) => x.id === 'bounty'));
  // 장식을 뺀 나머지(펫·개척지)를 걷어 내면 장식 몫만 남음 → 내역을 다 더하고 곱한 것이 실제 수집과 같음
  const deco = (k) => g.decorBonus[k] - fx[k].reduce((a, x) => a + x.add, 0), got = g.onUsage(use);
  assert.ok(Math.abs(got.sun - 100 * (1 + 0.2 * (s.upgrades.solar || 0) + deco('sun') + fx.sun.reduce((a, x) => a + x.add, 0)) * mul) < 1e-6); assert.ok(Math.abs(got.water - 100 * (1 + g.decorBonus.water) * mul) < 1e-6);
  // 남은 시간: 화면이 받는 칸 빠르기 × 시간 = 실제로 자란 만큼
  s.buffs.grow = Date.now() + 60_000; const at = plotTile(s.fields, 0); s.decor.push({ id: 'beehive', uid: 9901, i: at.i, j: at.j });
  s.plots.forEach((_, i) => { s.plots[i] = { crop: 'pumpkin', progress: 0, last: 'pumpkin' }; }); const rate = g.view().plotRate; assert.ok(rate[0] > g.growthSpeed, '벌통 옆 칸은 평균보다 빠름');
  g.advance(10, true); s.plots.forEach((p, i) => assert.ok(Math.abs(p.progress - 10 * rate[i]) < 0.02, `칸 ${i}`));
});

test('하트 5개 거북이: ☀️ 햇빛 수집 +10% · 가게에서 20만 코인 (하트 4개면 그대로)', () => {
  const { g, uid } = skillGame('turtle-house');
  assert.equal(DECOR.find((d) => d.id === 'turtle-house').cost, 200000);
  g.state.pets[uid].love = PET_HEART_LOVE[4]; // 하트 4개
  const base = g.decorBonus.sun;
  g.state.pets[uid].love = PET_LOVE_MAX;
  assert.ok(Math.abs(g.decorBonus.sun - base - 0.1) < 1e-9);
});

test('하트 5개 판다: 새 주문이 1.25배 빨리 들어옴', () => {
  const got = [];
  for (const love of [PET_LOVE_MAX, 0]) {
    const { g } = skillGame('panda-house', love);
    g.state.orders = []; g.state.orderAcc = 0;
    assert.ok(g.orderSlots > 0, "게시판"); g.advanceOrders(ORDER_EVERY_S * 0.5);
    got.push(g.state.orderAcc);
  }
  assert.ok(Math.abs(got[0] / got[1] - 1.25) < 1e-9, String(got));
});

test('하트 5개 여우: 떠돌이 상인이 더 빨리 다시 옴', () => {
  const gaps = [];
  for (const love of [PET_LOVE_MAX, 0]) {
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
  const { g, uid } = skillGame('doghouse', PET_HEART_LOVE[4] - 1);
  assert.equal(g.act({ type: 'namePet', uid, name: '바둑이' }).ok, false);
  g.petRecord(uid).love = PET_HEART_LOVE[4];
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

// ---------- 🌊 물길 (저수지 증축을 대신함) ----------
test('물길: 처음 물(예전 저수지)도 물길 칸 · 처음 물보다 늘린 칸마다 💧 +5% (어디에 칠해도) · 무료 칸부터 쓰고 없으면 코인 · 지우면 무료 칸으로', () => {
  const g = newGame();
  g.state.decor = [];
  g.state.coins = 1e6;
  assert.ok(START_WATER.length > 10 && START_WATER.every((k) => g.state.ground[k] === 'water'), '새 농장엔 처음 물이 물길로 깔려 있음');
  assert.equal(g.streamTiles, 0, '처음 물은 보너스 없음');
  const base = g.decorBonus.water;
  // (25,20) 은 처음 물(24,20) 바로 옆, (26,20) 은 그 옆, (30,20) 은 떨어진 칸
  assert.ok(g.state.ground['24,20'] === 'water' && !g.state.ground['25,20']);
  const c0 = g.waterTileCost();
  assert.ok(g.paintGround([[25, 20, 'water'], [26, 20, 'water'], [30, 20, 'water']]).ok);
  assert.equal(g.streamTiles, 3, '떨어진 (30,20) 도 보너스');
  assert.ok(Math.abs(g.decorBonus.water - base - 3 * WATER_TILE_BONUS) < 1e-9);
  assert.ok(g.state.coins < 1e6 && 1e6 - g.state.coins >= 3 * c0);
  // 처음 물을 지우면 무료 칸, 다른 곳에 칠하면 코인 대신 그걸 씀 (옮기기) — 보너스는 그대로
  g.paintGround([[24, 20, null]]);
  assert.equal(g.state.ground['24,20'], undefined, '처음 물도 지워짐');
  assert.equal(g.state.waterFree, 1);
  assert.equal(g.streamTiles, 2);
  const coins = g.state.coins;
  g.paintGround([[27, 20, 'water']]);
  assert.equal(g.state.waterFree, 0);
  assert.equal(g.state.coins, coins);
  assert.equal(g.streamTiles, 3);
  // 처음 물을 다 지워도 됨 — 보너스는 0 아래로 안 내려가고, 지운 칸은 모두 무료 칸으로
  const c1 = g.waterTileCost();
  g.paintGround(START_WATER.map((k) => [...k.split(',').map(Number), null]));
  assert.equal(g.state.waterFree, START_WATER.length - 1);
  assert.equal(g.streamTiles, 0);
  assert.equal(g.waterTileCost(), c1, '가진 칸 수(무료 칸 포함)가 같으니 값도 같음');
  // 코인이 모자라면 칠하지 않음
  g.state.waterFree = 0;
  g.state.coins = 0;
  const r = g.paintGround([[28, 20, 'water']]);
  assert.ok(r.poor);
  assert.equal(g.state.ground['28,20'], undefined);
  assert.equal(UPGRADES.some((u) => u.id === 'reservoir'), false, '상점에 저수지 없음');
});

test('🪨 땅 위 디딤돌 밑으로 물길을 내면 물레방아 물이 그 너머 밭까지 이어짐', () => {
  const g = newGame(), s = g.state; s.coins = 1e9; s.ground = {}; s.fields[0].i = 30; s.fields[0].j = 30;
  s.decor = [{ id: 'waterwheel', uid: 1, i: 20, j: 31, flip: false }, { id: 'stepping-stones', uid: 2, i: 25, j: 31, flip: true }, { id: 'bench', uid: 3, i: 26, j: 33 }];
  const row = []; for (let i = 22; i < 30; i++) row.push([i, 31, 'water']); g.paintGround([[22, 32, 'water'], ...row, [26, 33, 'water']]);
  assert.equal(s.ground['25,31'], 'water', '디딤돌 밑에도 물길'); assert.equal(s.ground['26,33'], undefined, '다른 장식 밑은 그대로 안 됨');
  assert.deepEqual(g.wheelReach().fields, [0]); assert.equal(s.decor.length, 3);
});

test('🏖️ 모래 둑: 2×2 로 뭉친 넓은 물 둘레에만 (한 칸 폭 물줄기 옆은 풀밭)', () => {
  const g = Object.fromEntries(START_WATER.map((k) => [k, 'water']));
  for (let i = 40; i < 46; i++) g[`${i},40`] = 'water'; // 한 칸 폭 물줄기
  const s = shoreTiles(g);
  assert.ok(s.size > 0 && [...s].every((k) => g[k] !== 'water'), '모래는 물 아닌 칸');
  assert.ok(s.has('20,20') || s.has('19,20'), '처음 물 둘레엔 모래');
  assert.ok(![...s].some((k) => k.endsWith(',39') || k.endsWith(',41')), '물줄기 옆엔 모래 없음');
});

test('저장 v40 → v41: 예전 저수지 자리를 물길로 깔아 둠 · 이어진 물길 보너스는 그대로', () => {
  const s = { ground: { '25,20': 'water', '26,20': 'water', '10,10': 'path' }, groundVer: 3 };
  MIGRATIONS[40](s);
  assert.ok(START_WATER.every((k) => s.ground[k] === 'water'));
  assert.equal(s.ground['10,10'], 'path');
  assert.equal(s.groundVer, 4);
  const g = newGame();
  g.state.ground = s.ground; g.state.groundVer = s.groundVer;
  assert.equal(g.streamTiles, 2, '저수지에 이어 칠했던 두 칸만 보너스 (예전과 같음)');
});

test('물길: 예전 저수지 단계는 물길 4칸씩 (깔기 전에도 보너스 그대로), 화면이 깔면 남은 칸은 무료 칸으로', () => {
  const s = { upgrades: { reservoir: 3, solar: 2 } };
  MIGRATIONS[24](s);
  assert.equal(s.upgrades.reservoir, undefined);
  assert.equal(s.waterPending, 3 * RESERVOIR_TILES);
  const g = newGame();
  g.state.decor = [];
  g.state.waterPending = 12;
  const base = g.decorBonus.water;
  assert.ok(Math.abs(base - 12 * WATER_TILE_BONUS) < 1e-9 && Math.abs(base - 0.6) < 1e-9, '예전 저수지 3단계(+60%) 그대로');
  const r = g.layWater([[25, 20], [26, 20], [24, 20], [26, 20]]);
  assert.equal(r.n, 2, '연못·같은 칸은 건너뜀');
  assert.equal(g.state.waterPending, 0);
  assert.equal(g.state.waterFree, 10);
  assert.equal(g.streamTiles, 2);
});

// ---------- 🚿 스프링클러 (밭 구획 가운데 한 대, 레벨) ----------
test('물비료: 스프링클러 Lv.10부터 켜고, 켠 밭에 새로 심은 씨앗마다 한 번 · 남겨 둘 수 아래로는 안 씀', () => {
  const g = newGame();
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  assert.equal(g.act({ type: 'setFieldFeed', field: 0, on: true }).ok, false, 'Lv.10 전엔 못 켬');
  g.state.fields[0].spr = 10;
  assert.ok(g.act({ type: 'setFieldFeed', field: 0, on: true }).ok);
  assert.equal(g.state.feedKeep, 100, '처음엔 100개 남겨 둠');
  // 비료가 남겨 둘 수 아래면 안 줌
  g.state.res.fert = 100;
  assert.ok(g.act({ type: 'plant', plot: 0, crop: carrot.id }).ok);
  assert.equal(g.state.plots[0].progress, 0);
  assert.equal(g.state.res.fert, 100);
  // 넉넉하면 심자마자 한 번 (손으로 줄 때와 같은 세기)
  g.state.res.fert = 200;
  assert.ok(g.act({ type: 'plant', plot: 1, crop: carrot.id }).ok);
  assert.equal(g.state.plots[1].progress, carrot.grow * g.fertPower);
  assert.equal(g.state.res.fert, 200 - carrot.fert);
  g.flushFedLog();
  assert.match(g.state.log.at(-1)?.text ?? JSON.stringify(g.state.log.at(-1)), /물비료/);
  // 남겨 둘 수 바꾸기 → 0 이면 마지막 한 개까지
  assert.ok(g.act({ type: 'setFeedKeep', n: 0 }).ok);
  assert.equal(g.act({ type: 'setFeedKeep', n: -1 }).ok, false);
  g.state.res.fert = carrot.fert;
  assert.ok(g.act({ type: 'plant', plot: 2, crop: carrot.id }).ok);
  assert.equal(g.state.res.fert, 0);
  // 끄면 안 줌, 다른 밭(구획)은 상관없음
  assert.ok(g.act({ type: 'setFieldFeed', field: 0, on: false }).ok);
  g.state.res.fert = 500;
  assert.ok(g.act({ type: 'plant', plot: 3, crop: carrot.id }).ok);
  assert.equal(g.state.plots[3].progress, 0);
  assert.equal(g.view().sprinklers[0].feed, false);
  // 다시 켜는 순간: 자라는 칸 중 아직 물비료를 안 받은 칸(0: 그땐 비료가 모자랐음, 3)만 한 번. 다 자란 칸·빈 칸·받은 칸(1)은 그대로
  g.state.plots[4] = { crop: carrot.id, progress: carrot.grow, last: carrot.id };
  const p1 = g.state.plots[1].progress;
  const r = g.act({ type: 'setFieldFeed', field: 0, on: true });
  assert.equal(r.fed, 2);
  assert.equal(g.state.plots[3].progress, carrot.grow * g.fertPower);
  assert.equal(g.state.plots[1].progress, p1, '이미 받은 칸은 다시 안 줌');
  assert.equal(g.state.res.fert, 500 - 2 * carrot.fert);
  // 껐다 켜도 두 번 안 줌, 거둔 뒤 새로 심으면 다시 받음
  g.act({ type: 'setFieldFeed', field: 0, on: false });
  assert.equal(g.act({ type: 'setFieldFeed', field: 0, on: true }).fed, 0);
  g.state.plots[3].progress = carrot.grow;
  assert.ok(g.act({ type: 'harvest', plot: 3 }).ok);
  assert.equal(g.state.plots[3].fed, undefined);
});

test('🏚️🧺 창고 수확 덤: 비료 100% 레벨(Lv.9) 다음부터 창고 레벨마다 모든 밭 +5% · 🛒📋 상인·주문 요구량은 밭이 20분에 길러 낼 양을 안 넘음', () => {
  const g = newGame();
  g.specialReady = () => false; // ✨ 특상품 줄은 따로 시험 (theme-sets) — 여기선 보통 교환 자리만 셈
  g.state.buildings.barn ||= { i: 14, j: 5.8 };
  g.state.fields[0].spr = 2;
  g.state.upgrades.barn = 9;
  assert.ok(Math.abs(g.fieldYield()[0] - SPRINKLER_YIELD * 2) < 1e-9, 'Lv.9 는 창고 덤 없음');
  g.state.upgrades.barn = 12;
  assert.ok(Math.abs(g.fieldYield()[0] - (SPRINKLER_YIELD * 2 + 0.15)) < 1e-9, 'Lv.12 = +15%');
  // 창고를 아주 키워도 요구량은 밭 생산(칸 × 성장 배율 × 20분 ÷ 자라는 시간)까지
  g.state.upgrades.barn = 20;
  const grown = g.state.plots.length * g.fieldGrow()[0];
  for (let k = 0; k < 30; k++) for (const tr of g.makeTrades().filter((x) => !x.ticket)) { // 🎫 계절 티켓은 따로 1시간 (아래 따로 시험)
    const kinds = Object.keys(tr.want).length;
    for (const [id, n] of Object.entries(tr.want)) assert.ok(n <= Math.max(5, Math.round((grown * 20 * 60) / CROPS.find((c) => c.id === id).grow / kinds)), `${id} ${n}`);
  }
  // 📋 주문도 같은 상한 (목장 물건은 따로)
  g.state.decor.push({ uid: 'ob', id: 'order-board', i: 30, j: 30 });
  for (let k = 0; k < 30; k++) {
    const o = g.makeOrder(), kinds = Object.keys(o.items).length;
    for (const [id, n] of Object.entries(o.items)) { const c = CROPS.find((x) => x.id === id); if (c) assert.ok(n <= Math.max(3, Math.round((grown * 20 * 60) / c.grow / kinds)), `주문 ${id} ${n}`); }
  }
});

test('🚿🧺 스프링클러 수확 덤: 비료가 100%가 되기 전엔 없고, 된 뒤엔 레벨마다 +2% (구획마다 쌓아 1개씩 · 덤도 농장 레벨에 셈)', () => {
  const g = newGame();
  g.state.fields[0].spr = 10;
  g.state.buildings.barn ||= { i: 14, j: 5.8 };
  const harvestN = (n) => { for (let k = 0; k < n; k++) { g.state.plots[0] = { crop: carrot.id, progress: carrot.grow, last: carrot.id, hold: true }; assert.ok(g.act({ type: 'harvest', plot: 0 }).ok); } };
  g.state.upgrades.barn = 8; // 비료 98% — 아직 성장이 의미 있음
  assert.deepEqual(g.fieldYield(), [0]);
  assert.equal(g.view().sprinklers[0].yieldOn, false);
  g.state.stock = {};
  harvestN(10);
  assert.equal(g.state.stock.carrot, 10, '덤 없음');
  g.state.upgrades.barn = 9; // 비료 100% — 한 번에 다 자람
  assert.ok(Math.abs(g.fieldYield()[0] - SPRINKLER_YIELD * 10) < 1e-9);
  const v = g.view().sprinklers[0];
  assert.equal(v.yieldOn, true);
  assert.ok(Math.abs(v.yieldNext - SPRINKLER_YIELD * 11) < 1e-9);
  g.state.stock = {};
  const lc = g.state.lifetime.coins, lh = g.state.lifetime.harvests;
  harvestN(10);
  assert.equal(g.state.stock.carrot, 12, '+20% × 10번 = 덤 2개');
  assert.equal(g.state.lifetime.harvests - lh, 10, '수확 횟수는 그대로');
  assert.equal(g.state.lifetime.coins - lc, 12 * g.cropSell('carrot'), '덤도 농장 레벨(거둔 값)에 셈');
  assert.ok(Math.abs(g.fieldGrow()[0] - 2.5) < 1e-9, '성장 보너스는 그대로 (물비료를 끈 밭)');
});

test('스프링클러: 밭 가운데 설치·증축, 레벨마다 그 구획만 +15% · 값은 예전 증축 값을 구획 수로 나눔', () => {
  const g = newGame();
  g.state.coins = 1e6;
  assert.deepEqual(g.fieldGrow(), [1]);
  assert.equal(g.act({ type: 'buyDecor', id: 'sprinkler' }).ok, false, '장식으로는 안 삼');
  const c0 = g.sprinklerCost(0);
  assert.equal(c0, 120);
  assert.ok(g.act({ type: 'upgradeSprinkler', field: 0 }).ok);
  assert.ok(g.act({ type: 'upgradeSprinkler', field: 0 }).ok);
  assert.equal(g.state.fields[0].spr, 2);
  assert.equal(g.state.coins, 1e6 - 120 - Math.round(120 * 1.9));
  assert.ok(Math.abs(g.fieldGrow()[0] - 1.3) < 1e-9);
  g.state.plots[0] = { crop: carrot.id, progress: 0, last: carrot.id };
  g.advance(10, false);
  assert.ok(Math.abs(g.state.plots[0].progress - 13) < 1e-9);
  assert.equal(g.act({ type: 'upgradeSprinkler', field: 5 }).ok, false);
  assert.ok(g.act({ type: 'moveField', index: 0, i: g.state.fields[0].i + 1, j: g.state.fields[0].j }).ok);
  assert.equal(g.state.fields[0].spr, 2, '밭을 옮겨도 따라감');
  assert.equal(UPGRADES.some((u) => u.id === 'sprinkler'), false, '상점에 스프링클러 없음');
  // 모든 밭 한 단계: 낮은 구획부터, 코인이 되는 데까지
  g.state.fields.push({ i: 30, j: 30 }, { i: 40, j: 30, spr: 5 });
  g.state.coins = g.sprinklerCost(0) + g.sprinklerCost(2);
  let r = g.act({ type: 'upgradeSprinklerAll' });
  assert.deepEqual([r.n, r.all], [2, false]);
  assert.deepEqual(g.state.fields.map((f) => f.spr || 0), [3, 1, 5]);
  g.state.coins = 1e9;
  r = g.act({ type: 'upgradeSprinklerAll' });
  assert.deepEqual([r.n, r.all], [3, true]);
  assert.deepEqual(g.state.fields.map((f) => f.spr), [4, 2, 6]);
  g.state.coins = 0;
  assert.equal(g.act({ type: 'upgradeSprinklerAll' }).ok, false);
});

test('스프링클러: 예전 증축 → 울타리 옆 여러 개 → 구획 가운데 한 대의 레벨 (빠르기 그대로)', () => {
  const s = { upgrades: { sprinkler: 4, reservoir: 0 } };
  MIGRATIONS[24](s);
  assert.equal(s.upgrades.sprinkler, undefined);
  assert.equal(s.sprinklerPending, 4);
  assert.deepEqual(s.convertNote, { reservoir: 0, tiles: 0, sprinkler: 4, fields: 1, shop: true }, '바뀐 점 안내 창');
  const g0 = newGame(); g0.state.convertNote = { sprinkler: 1 }; assert.ok(g0.act({ type: 'dismissConvertNote' }).ok); assert.equal(g0.state.convertNote, undefined);
  // v25: 구획 둘. 0번 옆에 2개 + 묻어 둔 1개, 1번 옆에 1개, 아무 데도 안 붙은 것 1개 + 안 놓은 것 1개
  const v = {
    fields: [{ i: 10, j: 10 }, { i: 30, j: 10 }],
    decor: [{ id: 'sprinkler', i: 9, j: 10 }, { id: 'sprinkler', i: 14, j: 12 }, { id: 'sprinkler', i: 29, j: 11 }, { id: 'sprinkler', i: 20, j: 30 }, { id: 'bench', i: 1, j: 1 }],
    inventory: { sprinkler: 1 }, sprinklerPending: 0, fieldSprinklers: [1, 0],
  };
  MIGRATIONS[25](v);
  assert.deepEqual(v.fields.map((f) => f.spr), [3, 3], '0번 2+1, 1번 1 + 남는 2개는 낮은 구획부터');
  assert.deepEqual(v.decor.map((d) => d.id), ['bench']);
  assert.equal(v.inventory.sprinkler, undefined);
  assert.equal(v.sprinklerPending, undefined);
  assert.equal(v.fieldSprinklers, undefined);
});

test('↩ 칠하기 되돌리기: 마지막 한 번을 통째로, 물길 코인·무료 칸도 그대로 돌려줌', () => {
  const g = newGame();
  g.state.decor = [];
  g.state.coins = 1e6;
  g.paintGround([[25, 20, 'water'], [26, 20, 'water']]);
  g.paintGround([[30, 30, 'path'], [26, 20, null]]); // 물길 한 칸 지움 → 무료 칸
  assert.equal(g.state.waterFree, 1);
  let r = g.undoPaint();
  assert.equal(r.n, 2);
  assert.equal(g.state.ground['30,30'], undefined);
  assert.equal(g.state.ground['26,20'], 'water');
  assert.equal(g.state.waterFree, 0);
  r = g.undoPaint();
  assert.equal(r.n, 2);
  assert.equal(g.state.coins, 1e6, '물길 코인 그대로 돌려받음');
  assert.equal(g.state.ground['25,20'], undefined);
  assert.equal(g.undoPaint().ok, false, '더 없음');
});

test('🪵 울타리: 칸의 아래 두 변 · 종류별 값(나무 20·흰 30·생울 40·돌담 60🪙) · 지우면 반값을 돌려받음 · 문은 무료 · 밭에 닿는 변은 안 됨 · 되돌리면 코인도', () => {
  const g = newGame();
  g.state.coins = 100;
  const f = g.state.fields[0];
  let r = g.act({ type: 'paintFence', edges: [[30, 30, 'L', 'wood'], [30, 30, 'R', 'picket'], [f.i, f.j, 'L', 'wood'], [f.i - 1, f.j, 'R', 'stone'], [30, 31, 'X', 'wood'], [31, 30, 'L', 'brick']] });
  assert.ok(r.ok);
  assert.deepEqual(g.state.fences, { '30,30,L': 'wood', '30,30,R': 'picket' }, '밭 안·밭 경계 변·잘못된 변은 건너뜀');
  assert.equal(g.state.coins, 50, '나무 20 + 흰 울타리 30');
  g.act({ type: 'paintFence', edges: [[30, 30, 'L', 'wood-gate']] });
  assert.equal(g.state.coins, 50, '문으로 바꾸기는 무료');
  g.act({ type: 'paintFence', edges: [[30, 30, 'R', null]] });
  assert.equal(g.state.fences['30,30,R'], undefined);
  assert.equal(g.state.coins, 65, '지우면 그 종류 값의 절반을 돌려받음 (흰 울타리 15)');
  assert.equal(g.undoPaint().n, 1);
  assert.equal(g.state.fences['30,30,R'], 'picket');
  g.undoPaint(); g.undoPaint();
  assert.deepEqual(g.state.fences, {});
  assert.equal(g.state.coins, 100, '되돌리면 코인도 돌려받음');
  g.state.coins = 50;
  assert.equal(g.act({ type: 'paintFence', edges: [[40, 40, 'L', 'stone']] }).poor, true, '돌담 60🪙');
  assert.equal(g.act({ type: 'paintFence', edges: [[40, 40, 'L', 'hedge']] }).poor, undefined, '생울타리 40🪙');
  assert.equal(g.state.coins, 10);
  const s = {}; MIGRATIONS[26](s); assert.deepEqual(s.fences, {});
});

test('🌉 다리: 물길 칸 위에만 · 종류별 한 칸 값(나무 40·돌 80·정원 120🪙) · 축만 바꾸기 무료 · 지우면 반값을 돌려받음 · 물길을 지우면 다리도 · 되돌리기', () => {
  const g = newGame();
  g.state.coins = 1000;
  g.state.ground['30,30'] = 'water'; g.state.ground['31,30'] = 'water';
  let r = g.act({ type: 'paintBridge', tiles: [[30, 30, 'wood:i'], [31, 30, 'wood:i'], [32, 30, 'wood:i'], [31, 30, 'brick:i']] });
  assert.ok(r.ok);
  assert.deepEqual(g.state.bridges, { '30,30': 'wood:i', '31,30': 'wood:i' }, '물길이 아닌 칸·잘못된 종류는 건너뜀');
  // 연못(기본 연못, 물길 칠이 없어도) 위에도 놓임 · 연못가 모래는 안 됨
  r = g.act({ type: 'paintBridge', tiles: [[22, 20, 'wood:i'], [21, 23, 'wood:i']] });
  assert.equal(g.state.bridges['22,20'], 'wood:i', '연못 칸');
  assert.equal(g.state.bridges['21,23'], undefined, '연못가 모래 칸');
  g.act({ type: 'paintBridge', tiles: [[22, 20, null]] }); g.state.coins = 920;
  assert.equal(g.state.coins, 920);
  g.act({ type: 'paintBridge', tiles: [[30, 30, 'wood:j']] });
  assert.equal(g.state.coins, 920, '축만 바꾸기는 무료');
  g.act({ type: 'paintBridge', tiles: [[30, 30, 'stone:j']] });
  assert.equal(g.state.coins, 840, '종류를 바꾸면 그 종류 한 칸 값 (돌 80)');
  g.act({ type: 'paintBridge', tiles: [[30, 30, 'garden:j']] });
  assert.equal(g.state.coins, 720, '정원 120');
  g.undoPaint();
  g.undoPaint(); g.undoPaint();
  assert.equal(g.state.bridges['30,30'], 'wood:i');
  assert.equal(g.state.coins, 920);
  // 물길을 지우면 그 위 다리도 없어지고 지우는 값을 뺀 만큼 돌려받음 (40 − 20) → 되돌리면 둘 다 돌아옴
  g.act({ type: 'paintGround', tiles: [[31, 30, null]] });
  assert.equal(g.state.bridges['31,30'], undefined);
  assert.equal(g.state.coins, 940);
  g.undoPaint();
  assert.equal(g.state.ground['31,30'], 'water');
  assert.equal(g.state.bridges['31,30'], 'wood:i');
  assert.equal(g.state.coins, 920);
  g.act({ type: 'paintBridge', tiles: [[30, 30, null], [31, 30, null]] });
  assert.deepEqual(g.state.bridges, {});
  assert.equal(g.state.coins, 960, '지우면 반값을 돌려받음 (나무 20 × 2)');
  g.undoPaint();
  assert.equal(g.state.coins, 920, '되돌리면 돌려받은 값을 다시 냄');
  g.state.coins = 0;
  assert.equal(g.act({ type: 'paintBridge', tiles: [[30, 30, null]] }).poor, undefined, '코인이 없어도 지움');
  assert.equal(g.state.bridges['30,30'], undefined);
  assert.equal(g.state.coins, 20, '지운 반값 20');
  const s = {}; MIGRATIONS[27](s); assert.deepEqual(s.bridges, {});
});

test('🏠 농가 증축: 농장 레벨이 되어야 · 값을 내면 다음 단계 · 끝 단계 다음은 없음 · 예전 저장은 1단계', () => {
  const g = newGame();
  const [h2, h3] = HOUSE_TIERS;
  assert.equal(g.state.houseTier, 1);
  g.state.coins = 1e12;
  Object.defineProperty(g, 'level', { get: () => h2.level - 1, configurable: true });
  assert.equal(g.act({ type: 'upgradeHouse' }).ok, false, '레벨이 모자라면 안 됨');
  Object.defineProperty(g, 'level', { get: () => h2.level, configurable: true });
  const before = g.state.coins;
  assert.equal(g.act({ type: 'upgradeHouse' }).tier, 2);
  assert.equal(g.state.coins, before - h2.cost);
  assert.equal(g.act({ type: 'upgradeHouse' }).ok, false, '3단계는 Lv.' + h3.level + ' 부터');
  Object.defineProperty(g, 'level', { get: () => h3.level, configurable: true });
  g.state.coins = h3.cost - 1;
  assert.equal(g.act({ type: 'upgradeHouse' }).ok, false, '코인이 모자라면 안 됨');
  g.state.coins = h3.cost;
  assert.equal(g.act({ type: 'upgradeHouse' }).tier, 3);
  assert.equal(g.state.coins, 0);
  assert.equal(g.act({ type: 'upgradeHouse' }).ok, false, '끝 단계');
  assert.ok(levelUnlocks(h2.level).some((m) => /농가 증축/.test(JSON.stringify(m))));
  const s = {}; MIGRATIONS[28](s); assert.equal(s.houseTier, 1);
});

test('⛲ 여신 조각상·🪧 이름팻말: 농가 2단계부터 · 보상 고르기 · 팻말 글씨', () => {
  const g = newGame();
  g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
  g.state.coins = 1e7;
  assert.equal(g.act({ type: 'buyDecor', id: 'goddess-statue' }).ok, false, '농가 1단계면 못 지음');
  g.state.houseTier = 2;
  assert.ok(g.act({ type: 'buyDecor', id: 'goddess-statue' }).ok);
  assert.equal(g.act({ type: 'buyDecor', id: 'goddess-statue' }).ok, false, '하나만');
  assert.ok(g.act({ type: 'buyDecor', id: 'name-sign' }).ok);
  // 조각상이 없으면 고른 보상은 무시 (원래 보상)
  const order = () => [{ id: 9, from: '지나가던 손님', items: { carrot: 2 }, coins: 100, fert: 0, kind: 'water', amount: 50, expires: Date.now() + 3600_000 }];
  g.state.orders = order(); g.state.stock = { carrot: 2 };
  let w0 = g.state.res.water;
  assert.equal(g.act({ type: 'deliverOrder', id: 9, pick: 'sun' }).kind, 'water');
  assert.equal(g.state.res.water - w0, 50);
  assert.equal(g.view().orders.length, 0);
  // 조각상을 놓으면: 같은 값(물 50 × 2 = 100🪙어치)으로 원하는 자원
  g.state.decor.push({ id: 'goddess-statue', i: 40, j: 40, flip: false, uid: 9001 });
  g.state.orders = order(); g.state.stock = { carrot: 2 };
  assert.ok(g.view().orders[0].picks.some((p) => p.id === 'sun' && p.amount === 25));
  const s0 = g.state.res.sun, c0 = g.state.coins;
  const r = g.act({ type: 'deliverOrder', id: 9, pick: 'sun' });
  assert.equal(r.kind, 'sun'); assert.equal(r.n, 25);
  assert.equal(g.state.res.sun - s0, 25);
  g.state.orders = order(); g.state.stock = { carrot: 2 };
  assert.equal(g.act({ type: 'deliverOrder', id: 9, pick: 'coins' }).coins, 100);
  assert.equal(g.state.coins - c0, 100);
  // 팻말 글씨: 제어 문자는 빼고 SIGN_TEXT_MAX 자까지, 빈 글씨면 지움
  g.state.decor.push({ id: 'name-sign', i: 42, j: 40, flip: false, uid: 9002 });
  assert.equal(g.act({ type: 'signText', uid: 9002, text: '  햇살\n농장  ' }).text, '햇살 농장');
  assert.equal(g.state.decor.at(-1).text, '햇살 농장');
  assert.equal([...g.act({ type: 'signText', uid: 9002, text: '가'.repeat(99) }).text].length, 40);
  g.act({ type: 'signText', uid: 9002, text: '   ' });
  assert.equal(g.state.decor.at(-1).text, undefined);
  assert.equal(g.act({ type: 'signText', uid: 9001, text: 'x' }).ok, false, '팻말이 아니면 안 됨');
});

test('🐻‍❄️🪵 울타리로 두른 눈굴: 눈사람은 울타리 안에만 (문은 지나감)', () => {
  const { g, uid } = skillGame('polar-bear-den');
  const home = g.state.decor.find((d) => d.uid === uid), F = (g.state.fences = {});
  // 눈굴(2×2) 둘레 한 칸을 띄우고 4×4 우리: 칸 (i0..i0+3, j0..j0+3)
  const i0 = home.i - 1, j0 = home.j - 1;
  for (let k = 0; k < 4; k++) {
    F[`${i0 - 1},${j0 + k},R`] = 'wood'; F[`${i0 + 3},${j0 + k},R`] = 'wood'; // 왼쪽·오른쪽 변
    F[`${i0 + k},${j0 - 1},L`] = 'wood'; F[`${i0 + k},${j0 + 3},L`] = 'wood'; // 위·아래 변
  }
  const inside = (i, j) => i >= i0 && i < i0 + 4 && j >= j0 && j < j0 + 4;
  const spots = g.snowSpots(home.i + 1, home.j + 1, home);
  assert.ok(spots.length > 0, '우리 안 빈 칸이 있음');
  assert.ok(spots.every(([i, j]) => inside(i, j)), JSON.stringify(spots));
  assert.ok(g.snowSpots(home.i + 1, home.j + 1).some(([i, j]) => !inside(i, j)), '울타리를 안 보면 밖도 고름');
  // 문을 달면 밖으로도 나감
  F[`${i0 + 1},${j0 + 3},L`] = 'wood-gate';
  assert.ok(g.snowSpots(home.i + 1, home.j + 1, home).some(([i, j]) => !inside(i, j)), '문으로 이어진 밖');
});

test('🐻‍❄️ 하트 5개 아기 북극곰: 겨울에 눈굴 둘레에 눈사람, 그 둘레 밭이 빨리 자람 (여름·하트 4개면 안 함)', () => {
  const { g, uid } = skillGame('polar-bear-den');
  const home = g.state.decor.find((d) => d.uid === uid);
  g.seasonAt = () => 'summer';
  g.advancePets(BEAR_SNOWMAN_S + 1, true);
  assert.equal(g.state.snowmen.length, 0, '여름엔 안 만듦');
  g.seasonAt = () => 'winter';
  g.advancePets(BEAR_SNOWMAN_S + 1, true, Date.now(), () => 0.3);
  const m = g.state.snowmen.filter((x) => x.by === 'bear');
  assert.equal(m.length, 1);
  assert.ok(Math.hypot(m[0].i + 0.5 - (home.i + 1), m[0].j + 0.5 - (home.j + 1)) <= 3.2, '눈굴 둘레');
  assert.ok(!g.state.ground?.[`${m[0].i},${m[0].j}`], '길·물 위가 아님');
  assert.ok(!g.snowSpots(22, 20).some(([i, j]) => shoreDist(i, j) < 1.9), '연못·모래 둘레엔 안 만듦');
  assert.equal(g.petFx.at(-1).kind, 'snowman');
  for (let k = 0; k < 5; k++) g.advancePets(BEAR_SNOWMAN_S + 1, true);
  assert.equal(g.state.snowmen.filter((x) => x.by === 'bear').length, BEAR_SNOWMAN_MAX, '북극곰 눈사람은 한도까지');
  // 그 둘레 밭은 겨울 동안 빨리
  const grow = g.bearGrow();
  assert.ok(grow.some((v) => v === BEAR_GROW));
  g.seasonAt = () => 'spring';
  assert.equal(g.bearGrow(), null, '겨울이 아니면 없음');
  // 하트 4개면 안 만듦
  const b = skillGame('polar-bear-den', 40);
  b.g.seasonAt = () => 'winter';
  b.g.advancePets(BEAR_SNOWMAN_S * 3, true);
  assert.equal(b.g.state.snowmen.length, 0);
});

test('🐦 하트 5개 흰머리오목눈이: 겨울 아침에만 ☀️ 수집 +20%', () => {
  const { g } = skillGame('tit-perch');
  const at = (h) => new Date(2026, 11, 10, h, 30).getTime();
  g.seasonAt = () => 'winter';
  assert.ok(g.titSinging(at(7)));
  assert.ok(!g.titSinging(at(11)), '아침이 지나면 안 함');
  const base = (() => { const x = skillGame('tit-perch', 40).g; x.seasonAt = () => 'winter'; return x.decorBonus.sun; })();
  g.titSinging = () => true;
  assert.ok(Math.abs(g.decorBonus.sun - base - TIT_SUN) < 1e-9);
  g.seasonAt = () => 'summer';
  assert.ok(!Object.getPrototypeOf(g).titSinging.call(g, at(7)), '겨울이 아니면 안 함');
  assert.ok(!DECOR.find((d) => d.id === 'tit-perch').soon, '동물 시트가 와서 상인이 내놓음');
});

test('🌳 세계수 카드: 세계수가 있어야 · 3시간마다 한 장 · 효과(수집·주문·성장·판매)·상인 소환·전설 동물·축복', async () => {
  const { TREE_CARDS, TREE_CARD_GAP_S, BUFF_S, BUFF_FX } = await import('../src/game.js');
  const g = newGame();
  const pickCard = (id) => { const pool = TREE_CARDS.filter((x) => x.id !== 'treasure'); /* 발굴지가 없으면 안 나옴 */ let acc = 0; const tot = pool.reduce((a, x) => a + x.w, 0); for (const x of pool) { if (x.id === id) return () => (acc + 0.5 * x.w) / tot; acc += x.w; } };
  assert.equal(g.drawTreeCard(pickCard('bounty')).ok, false, '세계수가 없으면 못 뽑음');
  g.state.decor.push({ id: 'world-tree', i: 40, j: 40, uid: 9001 });
  const t0 = Date.now();
  const r = g.drawTreeCard(pickCard('bounty'), t0);
  assert.ok(r.ok && r.card.id === 'bounty');
  assert.equal(g.drawTreeCard(pickCard('bounty'), t0 + 1000).ok, false, '3시간 안엔 다시 못 뽑음');
  assert.equal(g.state.treeCard.next, t0 + TREE_CARD_GAP_S * 1000);
  // 같은 효과를 또 뽑으면 시간이 이어 붙음
  g.drawTreeCard(pickCard('bounty'), t0 + TREE_CARD_GAP_S * 1000);
  assert.equal(g.state.buffs.gain, t0 + TREE_CARD_GAP_S * 1000 + 60 * 60 * 1000);
  // 🌾 수집 +30%
  g.state.buffs = { gain: Date.now() + 60000 };
  const u = { input: 2000, output: 2500, cacheRead: 40000, cacheWrite: 8000, toolUses: 0, at: Date.now() };
  const boosted = g.onUsage(u);
  g.state.buffs = {};
  const plain = g.onUsage(u);
  assert.ok(Math.abs(boosted.sun - plain.sun * (1 + BUFF_FX.gain)) < 1e-9 && Math.abs(boosted.water - plain.water * (1 + BUFF_FX.gain)) < 1e-9);
  // 일반 카드(풍요의 바람·주문 대목)는 1시간, 나머지는 30분
  assert.equal(TREE_CARDS.find((c) => c.id === 'bounty').dur, 60);
  assert.equal(TREE_CARDS.find((c) => c.id === 'orders').dur, 60);
  g.state.buffs = {}; g.state.treeCard.next = 0;
  g.drawTreeCard(pickCard('orders'), t0);
  assert.equal(g.state.buffs.order, t0 + 60 * 60 * 1000);
  // 📜 주문 보상 2배 · 💰 판매 +30%
  const pump = CROPS.find((c) => c.id === 'pumpkin');
  g.state.buffs = { sell: Date.now() + 60000 };
  assert.equal(g.orderBonus, 0);
  g.state.buffs.order = Date.now() + 60000;
  assert.equal(g.orderBonus, 1, '주문 대목: 보상 2배');
  assert.ok(g.view().orderCard);
  assert.equal(g.cropSell('carrot'), Math.round(Object.getPrototypeOf(g).cropSellRaw.call({ ...g, buffOn: () => false, inSeason: g.inSeason.bind(g) }, 'carrot') * (1 + BUFF_FX.sell)));
  // 🌿 성장 1.5배
  g.state.buffs = { grow: Date.now() + 60000 };
  g.state.plots[0] = { crop: 'pumpkin', progress: 0, last: 'pumpkin' };
  g.advance(10, false);
  assert.ok(Math.abs(g.state.plots[0].progress - 10 * (1 + BUFF_FX.grow) * g.fieldGrow()[0]) < 1e-6);
  // ✨ 전설: 처음 네 번은 전설 4종이 하나씩 (동물 둘은 세계수로, 꾸미기 둘은 보관함으로) → 다 모으면 2시간 동안 효과 넷이 한꺼번에
  g.state.buffs = {}; g.state.treeCard.next = 0;
  const got = [], inv0 = { ...g.state.inventory };
  for (let k = 0; k < 4; k++) { g.state.treeCard.next = 0; got.push(g.drawTreeCard(pickCard('blessing')).card.id); }
  assert.deepEqual(got.sort(), ['owl', 'sapling', 'spring', 'stag'], '4종이 한 번씩');
  assert.deepEqual([...g.state.treeCard.pets].sort(), ['owl', 'stag']);
  assert.deepEqual([...g.state.treeCard.items].sort(), ['dew-spring', 'world-sapling']);
  for (const id of ['dew-spring', 'world-sapling']) assert.equal(g.state.inventory[id], (inv0[id] || 0) + 1, `${id} 보관함에 하나`);
  assert.ok(ACHIEVEMENTS.find((r) => r.id === 'tree-guardians').value(g) >= 4, '세계수의 수호자 달성');
  const homes = g.petHomes().filter((h) => h.d.id.startsWith('tree-'));
  assert.equal(homes.length, 2, '세계수가 집');
  assert.ok(homes.every((h) => h.d.i === 40 && h.d.j === 40));
  assert.equal(g.view().treePets.length, 2);
  g.state.treeCard.next = 0;
  const t1 = Date.now(), b = g.drawTreeCard(pickCard('blessing'), t1);
  assert.equal(b.card.id, 'blessing');
  for (const k of ['gain', 'order', 'grow', 'sell']) assert.equal(g.state.buffs[k], t1 + 120 * 60 * 1000, `축복: ${k} 2시간`);
  // 전설 동물도 쓰다듬고 이름 지을 수 있음 (uid 'tree-stag')
  assert.ok(g.petHome('tree-stag'));
  // 🦌 하트 5개 수사슴: 카드가 2시간마다 · 🦉 하트 5개 부엉이: 밤 수집 +20%
  g.advancePets(1, true);
  g.state.pets['tree-stag'].love = PET_LOVE_MAX; g.state.pets['tree-owl'].love = PET_LOVE_MAX;
  assert.equal(g.view().tree.gapMs, 2 * 3600 * 1000);
  // 세계수를 치워도 애정은 남고, 다시 놓으면 그대로
  const tree = g.state.decor.find((d) => d.id === 'world-tree');
  g.state.decor = g.state.decor.filter((d) => d !== tree);
  g.advancePets(1, true);
  assert.equal(g.petHomes().filter((h) => h.d.id.startsWith('tree-')).length, 0);
  g.state.decor.push(tree);
  assert.equal(g.state.pets['tree-stag'].love, PET_LOVE_MAX);
  // 🛒 상인 소환 (상인 레벨이 되면): 바로 옴 · 이미 와 있으면 상인 카드는 안 나옴
  g.state.treeCard.next = 0;
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL + 1] ?? 1e9;
  g.state.stock = { carrot: 50, tomato: 50 };
  const m = g.drawTreeCard(pickCard('merchant'));
  assert.ok(['merchant', 'fertbag'].includes(m.card.id));
  if (m.card.id === 'merchant') {
    assert.ok(g.state.merchant, '상인이 바로 옴');
    g.state.treeCard.next = 0;
    assert.notEqual(g.drawTreeCard(pickCard('merchant')).card.id, 'merchant');
  }
});

test('🚝 모노레일: 레벨 잠금 · 열차 한 번 · 선로 한 칸 값 · 지우면 반값을 돌려받음 · 아래 칸 상관없음 · 되돌리기 · 구경 화면에도', async () => {
  const g = newGame();
  g.state.coins = 100_000_000;
  assert.equal(g.act({ type: 'buyTrain' }).ok, false, `Lv.${MONORAIL.level} 전엔 잠김`);
  assert.equal(g.act({ type: 'paintRail', tiles: [[30, 30, 1]] }).ok, false);
  g.state.lifetime.coins = levelNeed(MONORAIL.level);
  g.state.coins = 100_000_000;
  assert.ok(g.act({ type: 'buyTrain' }).ok);
  assert.equal(g.state.coins, 100_000_000 - MONORAIL.train);
  assert.equal(g.act({ type: 'buyTrain' }).ok, false, '열차는 한 번만');
  g.state.ground['31,30'] = 'water'; // 물길 위로도 지나감
  const before = g.state.coins;
  const r = g.act({ type: 'paintRail', tiles: [[30, 30, 1], [31, 30, 1], [32, 30, 1], [33, 30, 'x'], [1.5, 2, 1], [9999, 1, 1]] });
  assert.ok(r.ok);
  assert.deepEqual(g.state.rails, { '30,30': 1, '31,30': 1, '32,30': 1 }, '잘못된 값·칸은 건너뜀');
  assert.equal(g.state.coins, before - 3 * MONORAIL.tile);
  g.act({ type: 'paintRail', tiles: [[32, 30, null]] });
  assert.equal(g.state.coins, before - 3 * MONORAIL.tile + MONORAIL.tile / 2, '지우면 반값을 돌려받음');
  g.undoPaint(); g.undoPaint();
  assert.deepEqual(g.state.rails, {});
  assert.equal(g.state.coins, before, '되돌리면 코인도');
  g.state.coins = MONORAIL.tile + 1;
  assert.equal(g.act({ type: 'paintRail', tiles: [[1, 1, 1], [1, 2, 1]] }).poor, true);
  assert.deepEqual(g.state.rails, { '1,1': 1 });
  const v = g.view();
  assert.equal(v.train, true); assert.deepEqual(v.rails, { '1,1': 1 });
  const { visitView } = await import('../src/village.js');
  const vv = visitView(v);
  assert.equal(vv.train, true); assert.deepEqual(vv.rails, { '1,1': 1 }); assert.equal(vv.monorail.guest, true);
  const s = {}; MIGRATIONS[32](s); assert.deepEqual(s, { rails: {}, train: false, railTheme: 'spring', railThemes: [], goldenEggs: {}, stars: { acc: 0, need: 3600, fallen: [], next: 1, got: {}, dust: 0, caught: 0, lastCatch: 0 } });
});

test('🚝 모노레일 계절 테마: 열차와 함께 그때 계절 하나 · 나머지는 한 번 사면 언제든 바꿈 · 넷 다 모으면 계절 따라', () => {
  const g = newGame();
  g.state.lifetime.coins = levelNeed(MONORAIL.level);
  g.state.coins = 100_000_000;
  assert.equal(g.act({ type: 'buyRailTheme', id: 'summer' }).ok, false, '열차가 먼저');
  const r = g.act({ type: 'buyTrain' });
  const first = g.seasonAt();
  assert.equal(r.theme, first);
  assert.deepEqual(g.state.railThemes, [first]);
  assert.equal(g.view().railTheme, first);
  const other = MONORAIL.themes.find((t) => t !== first);
  assert.equal(g.act({ type: 'setRailTheme', id: other }).ok, false, '없는 테마로는 못 바꿈');
  assert.equal(g.act({ type: 'setRailTheme', id: 'auto' }).ok, false, '넷 다 모으기 전엔 계절 따라 못 함');
  const before = g.state.coins;
  assert.ok(g.act({ type: 'buyRailTheme', id: other }).ok);
  assert.equal(g.state.coins, before - MONORAIL.themeCost);
  assert.equal(g.state.railTheme, other, '사면 바로 씀');
  assert.equal(g.act({ type: 'buyRailTheme', id: other }).ok, false, '한 번만');
  assert.equal(g.act({ type: 'buyRailTheme', id: 'neon' }).ok, false);
  assert.ok(g.act({ type: 'setRailTheme', id: first }).ok);
  assert.equal(g.state.coins, before - MONORAIL.themeCost, '바꾸기는 무료');
  for (const t of MONORAIL.themes) if (!g.state.railThemes.includes(t)) g.act({ type: 'buyRailTheme', id: t });
  assert.ok(g.act({ type: 'setRailTheme', id: 'auto' }).ok);
  assert.equal(g.view().railTheme, 'auto');
});

test('🛒 상인: 희귀품을 다 가졌어도 더 있어도 소용없는 것(소원 우물 · 한도 찬 수정 정원)은 다시 내놓지 않음', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-merchant-')), 'save.json'));
  g.state.lifetime.coins = LEVELS[18]; // Lv.19
  let uid = 9000;
  for (const d of DECOR.filter((x) => x.merchant && !x.pet)) g.state.decor.push({ id: d.id, uid: uid++, i: 1, j: 1 });
  g.state.decor.push({ id: 'crystal-garden', uid: uid++, i: 1, j: 1 }, { id: 'crystal-garden', uid: uid++, i: 1, j: 1 }); // 수정 정원 3개 = Lv.19 한도
  let r = 7; // 파크-밀러 난수 (같은 결과가 나오게)
  for (let n = 0; n < 200; n++) {
    const ids = g.makeTrades(() => (r = (r * 16807) % 2147483647) / 2147483647).map((t) => t.item);
    assert.ok(!ids.includes('wishing-well'), '소원 우물은 하나면 충분');
    assert.ok(!ids.includes('crystal-garden'), '수정 정원은 한도를 채웠음');
  }
  g.state.decor = g.state.decor.filter((d) => d.id !== 'wishing-well');
  const seen = new Set();
  for (let n = 0; n < 200; n++) for (const t of g.makeTrades(() => (r = (r * 16807) % 2147483647) / 2147483647)) seen.add(t.item);
  assert.ok(seen.has('wishing-well'), '없으면 다시 내놓음');
});

test('🎄 눈꽃 트리: 상인이 겨울에만 가져오고, 하루 한 번 선물 상자 (레벨 구간의 TREE_GIFT_SHARE 코인 + 비료)', async () => {
  const { TREE_GIFT_SHARE, TREE_GIFT_FERT, rewardGap } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-snowtree-')), 'save.json'));
  g.state.lifetime.coins = LEVELS[18]; // Lv.19
  const offered = (season) => {
    g.state.seasonWish = { season, until: Date.now() + 3600_000 };
    const seen = new Set(); let r = 11;
    for (let n = 0; n < 300; n++) for (const t of g.makeTrades(() => (r = (r * 16807) % 2147483647) / 2147483647)) seen.add(t.item);
    return seen.has('snow-tree');
  };
  assert.equal(offered('summer'), false, '여름엔 안 가져옴');
  assert.equal(offered('winter'), true, '겨울엔 가져옴');
  assert.equal(g.openTreeGift().ok, false, '트리가 없으면 선물도 없음');
  g.state.decor.push({ id: 'snow-tree', uid: 9100, i: 3, j: 3 });
  assert.deepEqual(g.view().treeGift, [9100]);
  const c0 = g.state.coins, f0 = g.state.res.fert, day = new Date(2026, 11, 13, 10).getTime();
  const r = g.openTreeGift(9100, day);
  assert.equal(r.ok, true);
  assert.equal(g.state.coins - c0, Math.max(100, Math.round(rewardGap(g.level) * TREE_GIFT_SHARE)));
  assert.equal(g.state.res.fert - f0, TREE_GIFT_FERT);
  assert.equal(g.openTreeGift(9100, day + 3600_000).ok, false, '같은 날 또는 안 됨');
  assert.equal(g.treeGiftReady(day + 3600_000), false);
  assert.equal(g.openTreeGift(null, new Date(2026, 11, 14, 9).getTime()).ok, true, '다음 날엔 다시');
});

test('🎄 눈꽃 트리 여러 그루: 상자도 여러 개, 뒤에 여는 것일수록 몫이 로그로 줄고, 1% 로 보물지도', async () => {
  const { TREE_GIFT_FERT, TREE_GIFT_MAP_P, MAP_LV, treeGiftPart, levelNeed } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-snowtrees-')), 'save.json'));
  g.state.lifetime.coins = LEVELS[18]; const day = new Date(2026, 11, 13, 10).getTime(), no = () => 0.5, uids = [9101, 9102, 9103, 9104, 9105];
  for (const uid of uids) g.state.decor.push({ id: 'snow-tree', uid, i: uid - 9100, j: 3 });
  assert.deepEqual(g.treeGiftBoxes(day), uids);
  const open = (u, at = day, rand = no) => g.openTreeGift(u, at, rand), got = [9103, 9101, 9105, 9102, 9104].map((u) => open(u));
  assert.ok(got.every((r) => r.ok)); for (let k = 1; k < 5; k++) assert.ok(got[k].coins < got[k - 1].coins && got[k].fert <= got[k - 1].fert, '갈수록 조금씩 적게');
  assert.equal(got[0].fert, TREE_GIFT_FERT); const all = got.reduce((a, r) => a + r.coins, 0) / got[0].coins; assert.ok(Math.abs(all - (1 + Math.log(5))) < 0.02, `다 열면 1 + ln 5 배: ${all}`);
  assert.ok(Math.abs([1, 2, 3].reduce((a, k) => a + treeGiftPart(k), 0) - (1 + Math.log(3))) < 1e-9);
  assert.equal(open(9101).ok, false); g.state.decor.pop(); g.state.decor.push({ id: 'snow-tree', uid: 9200, i: 9, j: 9 });
  assert.equal(g.treeGiftReady(day), false, '치웠다 새로 놓아도 하루에 트리 수까지만'); g.state.decor.push({ id: 'snow-tree', uid: 9201, i: 10, j: 9 }); assert.equal(g.treeGiftBoxes(day).length, 1, '더 놓은 만큼은 열림');
  // 한 상자이던 때 오늘 이미 연 저장: 첫 트리를 연 것으로 치고 나머지가 열림
  delete g.state.treeGiftUids; assert.equal(g.treeGiftBoxes(day).length, g.snowTrees().length - 1); assert.equal(open(g.treeGiftBoxes(day)[0]).fert, Math.round(TREE_GIFT_FERT * Math.LN2));
  // 🗺️ 지도: 레벨 MAP_LV 부터, 상자마다 1%
  const next = day + 86400_000, luck = () => 0.001; assert.equal(TREE_GIFT_MAP_P, 0.01);
  assert.equal(open(9101, next, luck).star, undefined, '아직 지도가 안 나오는 레벨'); g.state.lifetime.coins = levelNeed(MAP_LV); const n0 = g.mapBag.length;
  assert.equal(open(9102, next, () => 0.011).star, undefined); assert.ok(open(9103, next, luck).star >= 1); assert.equal(g.mapBag.length, n0 + 1);
});

test('🔆 햇빛 프리즘: 낮에만, 물이 작물 비율보다 남는 만큼 조금씩 💧3 → ☀️1 (비율이 되면 멈춤)', async () => {
  const { PRISM_RATIO, PRISM_BAL, PRISM_RATE, PRISM_EVERY_S } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-prism-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime(), night = new Date(2026, 11, 13, 23).getTime();
  g.state.res.water = 58_000; g.state.res.sun = 300;
  assert.equal(g.runPrism(noon, PRISM_EVERY_S), null, '프리즘이 없으면 그대로');
  g.state.decor.push({ id: 'sun-prism', uid: 9200, i: 3, j: 3 });
  g.state.incomeAvg = { sun: 100, water: 300, at: noon }; // 물이 많이 들어오는 흐름
  assert.equal(g.runPrism(night, PRISM_EVERY_S), null, '밤엔 쉼');
  assert.equal(g.runPrism(noon, PRISM_EVERY_S / 2), null, '1분이 차야 한 번');
  const gap = (58_000 - PRISM_BAL * 300) / (1 + PRISM_BAL / PRISM_RATIO);
  const r = g.runPrism(noon, PRISM_EVERY_S / 2);
  assert.equal(r.sun, Math.floor(gap * PRISM_RATE / PRISM_RATIO));
  assert.equal(r.water, r.sun * PRISM_RATIO);
  assert.equal(g.state.res.water, 58_000 - r.water);
  assert.equal(g.state.res.sun, 300 + r.sun);
  assert.equal(g.view().prism.sun, r.sun);
  assert.equal(g.view().prism.water, r.water);
  for (let k = 0; k < 500; k++) g.runPrism(noon + k * 60_000, PRISM_EVERY_S);
  const { water, sun } = g.state.res;
  assert.ok(water >= PRISM_BAL * sun - PRISM_RATIO * 2, '물이 작물 비율 밑으로 내려가지 않음');
  assert.ok(water - PRISM_BAL * sun < 60, '거의 작물 비율까지 맞춰짐');
  assert.equal(g.runPrism(noon + 600 * 60_000, PRISM_EVERY_S), null, '비율이 되면 멈춤');
  g.state.res.water = 0; g.state.res.sun = 1000;
  assert.equal(g.runPrism(noon + 700 * 60_000, PRISM_EVERY_S), null, '햇빛이 남을 땐 바꾸지 않음');
  assert.ok(g.state.log.some((l) => /햇빛 프리즘/.test(JSON.stringify(l))), '한 시간이 지나면 일지에 한 줄');
});

test('☁️ 꼬마 구름 기계: 낮에만, 햇빛이 작물 비율보다 남는 만큼 조금씩 ☀️3 → 💧4 (프리즘과 함께 둬도 서로 주고받지 않음)', async () => {
  const { PRISM_BAL, PRISM_RATE, PRISM_EVERY_S, CLOUD_SUN, CLOUD_WATER, CLOUD_RAIN_DELAY_MS } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-cloud-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime(), night = new Date(2026, 11, 13, 23).getTime();
  g.state.res.water = 1000; g.state.res.sun = 20_000;
  g.state.decor.push({ id: 'cloud-machine', uid: 9300, i: 3, j: 3 }, { id: 'sun-prism', uid: 9301, i: 5, j: 3 });
  g.state.incomeAvg = { sun: 300, water: 100, at: noon }; // 햇빛이 많이 들어오는 흐름
  assert.equal(g.runCloud(night, PRISM_EVERY_S), null, '밤엔 쉼');
  const gap = (PRISM_BAL * 20_000 - 1000) / (PRISM_BAL + CLOUD_WATER / CLOUD_SUN);
  const r = g.runCloud(noon, PRISM_EVERY_S), n = Math.floor(gap * PRISM_RATE / CLOUD_SUN);
  assert.deepEqual(r, { sun: n * CLOUD_SUN, water: n * CLOUD_WATER });
  assert.equal(g.state.res.sun, 20_000 - n * CLOUD_SUN, '햇빛은 바로 빠짐');
  assert.equal(g.state.res.water, 1000, '물은 아직 (구름이 밭으로 가는 중)');
  assert.equal(g.applyCloudRain(noon + CLOUD_RAIN_DELAY_MS - 1), 0);
  assert.equal(g.applyCloudRain(noon + CLOUD_RAIN_DELAY_MS), n * CLOUD_WATER, '비가 시작되면 물이 들어옴');
  assert.equal(g.state.res.water, 1000 + n * CLOUD_WATER);
  assert.equal(g.view().cloud.rainAt, noon + CLOUD_RAIN_DELAY_MS);
  assert.equal(g.view().cloud.sun, n * CLOUD_SUN);
  assert.equal(g.view().cloud.water, n * CLOUD_WATER);
  assert.equal(g.runPrism(noon, PRISM_EVERY_S), null, '햇빛이 남는 동안 프리즘은 쉼');
  for (let k = 0; k < 500; k++) { g.runCloud(noon + k * 60_000, PRISM_EVERY_S); g.applyCloudRain(noon + k * 60_000 + CLOUD_RAIN_DELAY_MS); g.runPrism(noon + k * 60_000, PRISM_EVERY_S); }
  const { water, sun } = g.state.res;
  assert.ok(Math.abs(water - PRISM_BAL * sun) < 100, `작물 비율 가까이 맞춰짐 (💧${water} ☀️${sun})`);
  assert.ok(water < PRISM_BAL * sun + 100 && water > PRISM_BAL * sun - 100);
  assert.equal(g.runCloud(noon + 600 * 60_000, PRISM_EVERY_S), null);
  assert.equal(g.runPrism(noon + 600 * 60_000, PRISM_EVERY_S), null);
});

test('🔆☁️ 여러 개 놓으면 바꾸는 속도가 개수배 (PRISM_STACK 개까지), 맞춰지는 곳은 같음', async () => {
  const { PRISM_RATIO, PRISM_BAL, PRISM_RATE, PRISM_EVERY_S, PRISM_STACK } = await import('../src/game.js');
  const noon = new Date(2026, 11, 13, 12).getTime();
  const run = (count) => {
    const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-stack-')), 'save.json'));
    g.state.res.water = 58_000; g.state.res.sun = 300;
    for (let k = 0; k < count; k++) g.state.decor.push({ id: 'sun-prism', uid: 9400 + k, i: 3 + k, j: 3 });
    g.state.incomeAvg = { sun: 100, water: 300, at: noon };
    const first = g.runPrism(noon, PRISM_EVERY_S).sun;
    for (let k = 1; k < 800; k++) g.runPrism(noon + k * 60_000, PRISM_EVERY_S);
    return { first, end: g.state.res.water - PRISM_BAL * g.state.res.sun };
  };
  const { prismRatio } = await import('../src/game.js');
  const gap = (k) => (58_000 - PRISM_BAL * 300) / (1 + PRISM_BAL / prismRatio(k));
  const one = run(1), three = run(3), many = run(PRISM_STACK + 3);
  assert.equal(three.first, Math.floor(gap(3) * PRISM_RATE * 3 / prismRatio(3)), '세 개면 세 배 빨리 (비율도 좋아짐)');
  assert.equal(many.first, Math.floor(gap(PRISM_STACK) * PRISM_RATE * PRISM_STACK / prismRatio(PRISM_STACK)), `${PRISM_STACK}개까지만`);
  for (const r of [one, three, many]) assert.ok(r.end >= -PRISM_RATIO * 2 && r.end < 100, '어느 경우든 작물 비율에서 멈춤 (넘치지 않음)');
});

test('🔆☁️ 균형 근처에선 켜지지 않고, 확실히 쏠리면 켜져서 거의 맞춰질 때까지 일함', async () => {
  const { PRISM_EVERY_S, PRISM_BAL, PRISM_MIN_GAP } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-skew-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime();
  g.state.decor.push({ id: 'sun-prism', uid: 9500, i: 3, j: 3 }, { id: 'cloud-machine', uid: 9501, i: 5, j: 3 });
  g.state.incomeAvg = { sun: 100, water: 300, at: noon };
  g.state.res.sun = 10_000; g.state.res.water = 16_000 + 600; // 물이 조금(3% 남짓) 남음
  assert.equal(g.prismPlan(noon), 0, '조금 쏠린 건 그냥 둠');
  assert.equal(g.view().prismOn, false);
  assert.equal(g.runPrism(noon, PRISM_EVERY_S), null);
  g.state.res.water = 16_000 + 4000; // 확실히 쏠림
  assert.ok(g.prismPlan(noon) > 0);
  for (let k = 0; k < 300; k++) g.runPrism(noon + k * 60_000, PRISM_EVERY_S);
  assert.ok(g.state.res.water - PRISM_BAL * g.state.res.sun < 100, '켜진 뒤엔 거의 맞춰질 때까지');
  assert.equal(g.prismBusy, false, '맞춰지면 꺼짐');
  assert.equal(g.cloudPlan(noon), 0, '구름 기계는 내내 쉼');
  assert.ok(PRISM_MIN_GAP > 0);
});

test('🔆☁️ 프리즘·구름 기계 멈추기: 종류별로 (같은 종류는 전부 함께) 멈춤 (지금 맞추기는 됨), 다시 켜면 다시 바꿈', async () => {
  const { PRISM_EVERY_S } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-convpause-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime();
  assert.equal(g.pauseConverter('prism', true).ok, false, '없는 장치는 멈출 수 없음');
  g.state.decor.push({ id: 'sun-prism', uid: 9700, i: 3, j: 3 }, { id: 'sun-prism', uid: 9702, i: 3, j: 5 }, { id: 'cloud-machine', uid: 9701, i: 5, j: 3 });
  g.state.incomeAvg = { sun: 100, water: 300, at: noon };
  g.state.res.water = 58_000; g.state.res.sun = 300;
  assert.ok(g.prismPlan(noon) > 0);
  assert.equal(g.act({ type: 'pauseConverter', kind: 'prism', on: true }).ok, true);
  assert.equal(g.prismPlan(noon), 0, '멈추면 두 개 모두 안 바꿈');
  assert.equal(g.runPrism(noon, PRISM_EVERY_S), null);
  const v = g.converterView('prism', noon);
  assert.equal(v.paused, true); assert.equal(v.on, false); assert.equal(v.why, 'paused');
  assert.equal(g.converterView('cloud', noon).paused, false, '구름 기계는 따로');
  assert.equal(g.convertNow('prism', noon).ok, true, '지금 맞추기는 직접 누르면 됨');
  g.state.res.water = 58_000; g.state.res.sun = 300;
  assert.equal(g.act({ type: 'pauseConverter', kind: 'prism', on: false }).ok, true);
  assert.ok(g.prismPlan(noon) > 0, '다시 켜면 다시 바꿈');
  g.state.incomeAvg = { sun: 300, water: 100, at: noon }; g.state.res.water = 300; g.state.res.sun = 58_000; g.state.convLast = {}; // 방금 프리즘을 돌려서 생긴 반대쪽 쉬는 시간은 지움
  assert.ok(g.cloudPlan(noon) > 0);
  g.pauseConverter('cloud', true);
  assert.equal(g.cloudPlan(noon), 0, '구름 기계만 멈춤');
  assert.equal(g.state.paused['sun-prism'], undefined, '프리즘은 켜진 그대로');
});

test('🔆☁️ 창고가 쏠려도 수입 흐름이 같은 쪽으로 쏠리지 않으면 바꾸지 않음 (잠깐 쏠린 건 저절로 쓰임) · 자연 수입만 평균에 섞음', async () => {
  const { PRISM_EVERY_S, TREND_HALF_MIN } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-trend-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime();
  g.state.decor.push({ id: 'sun-prism', uid: 9600, i: 3, j: 3 }, { id: 'cloud-machine', uid: 9601, i: 5, j: 3 });
  g.state.res.water = 58_000; g.state.res.sun = 300;
  g.state.incomeAvg = { sun: 100, water: 140, at: noon }; // 수입은 햇빛 쪽 (작물 비율 1.6 보다 물이 적게 들어옴)
  assert.equal(g.prismPlan(noon), 0, '창고는 물이 남아도 곧 쓰일 물');
  assert.equal(g.runPrism(noon, PRISM_EVERY_S), null);
  g.state.incomeAvg = { sun: 100, water: 300, at: noon };
  assert.ok(g.prismPlan(noon) > 0, '수입도 물 쪽이면 바꿈');
  // 평균: 1분마다 그동안 들어온 자연 수입을 섞음 (변환은 안 섞음)
  g.state.incomeAvg = { sun: 0, water: 0, at: noon };
  g.noteIncome('sun', 600);
  g.trendStep(noon + 60_000);
  assert.ok(Math.abs(g.state.incomeAvg.sun - 600 * (1 - 0.5 ** (1 / TREND_HALF_MIN))) < 1e-6);
  assert.equal(g.state.incomeAvg.water, 0);
  const w0 = g.state.incomeAvg.water;
  g.state.incomeAvg = { sun: 100, water: 300, at: noon + 60_000 };
  g.runPrism(noon + 120_000, PRISM_EVERY_S);
  g.trendStep(noon + 180_000);
  assert.ok(g.state.incomeAvg.sun < 100, '프리즘이 만든 햇빛은 수입 평균에 안 들어감');
  assert.equal(w0, 0);
});

test('🔆☁️ 장치 카드: 쉬는 까닭 · 지금 맞추기는 창고를 작물 비율까지 한 번에 (수입 흐름·쉬는 시간·밤과 상관없이)', async () => {
  const { PRISM_RATIO, PRISM_BAL, CLOUD_SUN, CLOUD_WATER, CLOUD_RAIN_DELAY_MS } = await import('../src/game.js');
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-convnow-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime(), night = new Date(2026, 11, 13, 23).getTime();
  assert.equal(g.converterView('prism', noon), null, '없으면 카드도 없음');
  assert.equal(g.convertNow('prism', noon).ok, false);
  g.state.decor.push({ id: 'sun-prism', uid: 9700, i: 3, j: 3 }, { id: 'cloud-machine', uid: 9701, i: 5, j: 3 });
  g.state.res.water = 58_000; g.state.res.sun = 300;
  g.state.incomeAvg = { sun: 100, water: 140, at: noon }; // 수입은 햇빛 쪽 → 자동으론 안 바꿈
  const v = g.converterView('prism', noon);
  assert.equal(v.on, false); assert.equal(v.why, 'trend'); assert.ok(v.all.to > 0);
  assert.equal(g.converterView('prism', night).why, 'night', '밤엔 자동으로는 쉼');
  assert.equal(g.prismPlan(night), 0);
  const save = JSON.stringify(g.state.res);
  assert.equal(g.convertNow('prism', night).ok, true, '밤에도 직접 누르면 맞춤');
  g.state.res = JSON.parse(save); g.state.convLast = {};
  const r = g.convertNow('prism', noon);
  assert.equal(r.ok, true); assert.equal(r.from, r.to * PRISM_RATIO);
  assert.ok(Math.abs(g.state.res.water - PRISM_BAL * g.state.res.sun) < PRISM_RATIO * 3, '한 번에 작물 비율까지');
  assert.equal(g.converterView('prism', noon).why, 'balanced');
  assert.equal(g.convertNow('prism', noon).ok, false, '맞춰졌으면 더 바꿀 게 없음');
  assert.equal(g.converterView('cloud', noon + 60_000).why, 'balanced');
  g.state.res.sun = 40_000;
  assert.equal(g.converterView('cloud', noon + 60_000).why, 'cooldown', '프리즘이 방금 바꿔서 자동으론 쉼');
  const c = g.convertNow('cloud', noon + 60_000);
  assert.equal(c.ok, true, '지금 맞추기는 쉬는 시간과 상관없음'); assert.equal(c.to / CLOUD_WATER, c.from / CLOUD_SUN);
  const w0 = g.state.res.water;
  g.applyCloudRain(noon + 60_000 + CLOUD_RAIN_DELAY_MS);
  assert.equal(g.state.res.water, w0 + c.to, '물은 비가 시작될 때');
});

test('🔆☁️ 지금 맞추기: 조금 쏠린 건(창고 5%·최소 200 미만) 안 바꾸고, 수입 흐름상 곧 쓰일 자원이면 soon 으로 알려 줌', async () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-convsmall-')), 'save.json'));
  const noon = new Date(2026, 11, 13, 12).getTime();
  g.state.decor.push({ id: 'sun-prism', uid: 9800, i: 3, j: 3 });
  g.state.res.sun = 10_000; g.state.res.water = 16_000 + 600; // 물이 조금(맞출 양 ~390 < 5%) 남음
  g.state.incomeAvg = { sun: 100, water: 300, at: noon };
  const v = g.converterView('prism', noon);
  assert.equal(v.all, null); assert.equal(v.why, 'small');
  const r = g.convertNow('prism', noon);
  assert.equal(r.ok, false); assert.match(r.reason || r.error || JSON.stringify(r), /5%/);
  assert.equal(v.soon, false, '수입도 물 쪽이면 곧 쓰일 물이 아님');
  g.state.res.water = 40_000; g.state.incomeAvg = { sun: 100, water: 120, at: noon };
  const v2 = g.converterView('prism', noon);
  assert.ok(v2.all); assert.equal(v2.soon, true, '수입이 햇빛 쪽이면 남은 물은 곧 쓰임');
});

test('🔆☁️ 여러 개면 비율이 좋아짐: 프리즘 💧3→2 : ☀️1, 구름 ☀️3 : 💧4→6, 5개면 사라지는 것 없음 · 지금 맞추기도 같은 비율', async () => {
  const { prismRatio, cloudWater, convLoss, PRISM_STACK } = await import('../src/game.js');
  assert.deepEqual([1, 2, 3, 4, 5, 8].map(prismRatio), [3, 2.75, 2.5, 2.25, 2, 2]);
  assert.deepEqual([1, 2, 3, 4, 5, 8].map(cloudWater), [4, 4.5, 5, 5.5, 6, 6]);
  assert.ok(Math.abs(convLoss('prism', 1) - 1 / 3) < 1e-9); assert.equal(convLoss('prism', PRISM_STACK), 0); assert.equal(convLoss('cloud', PRISM_STACK), 0);
  const noon = new Date(2026, 11, 13, 12).getTime();
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-ratio-')), 'save.json'));
  for (let k = 0; k < 3; k++) g.state.decor.push({ id: 'sun-prism', uid: 9900 + k, i: 3 + k, j: 3 });
  g.state.res.water = 200_000; g.state.res.sun = 50_000;
  const v = g.converterView('prism', noon);
  assert.equal(v.rate.from, 2.5); assert.equal(v.next.rate.from, 2.25);
  const r = g.convertNow('prism', noon);
  assert.equal(r.from, Math.ceil(r.to * 2.5));
  assert.ok(Math.abs(g.state.res.water - 1.6 * g.state.res.sun) < 10, '좋아진 비율로도 작물 비율에 맞춰짐');
  for (let k = 0; k < 5; k++) g.state.decor.push({ id: 'cloud-machine', uid: 9950 + k, i: 3 + k, j: 5 });
  g.state.res.sun = 100_000;
  const c = g.convertNow('cloud', noon);
  assert.equal(c.to, (c.from / 3) * 6, '구름 5개: ☀️3 → 💧6');
  assert.equal(g.converterView('cloud', noon).next, null);
});

test('🫧 동물이 비눗방울을 잡으면 일지에 하루 한 줄만', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-bubble-')), 'save.json'));
  g.state.decor.push({ id: 'cat-tower', uid: 9990, i: 3, j: 3 });
  const noon = new Date(2026, 11, 13, 12).getTime(), n0 = g.state.log.length;
  assert.equal(g.petBubble(12345, noon).ok, false, '동물이 없는 집');
  assert.equal(g.petBubble(9990, noon).logged, true);
  assert.equal(g.petBubble(9990, noon + 60_000).logged, false, '같은 날 두 번째는 안 적음');
  assert.equal(g.petBubble(9990, noon + 86_400_000).logged, true, '다음 날엔 다시');
  assert.equal(g.state.log.length, n0 + 2);
});

test('🎣 얼음 낚시터: 겨울에 꽁꽁 언 처음 물(예전 저수지) 위에만 놓고(땅·둑에 걸치면 안 됨), 겨울이 끝나면 창고로', () => {
  const g = newGame();
  const s = g.state;
  s.inventory['ice-fishing'] = 3;
  let season = 'winter';
  g.seasonAt = () => season;
  assert.ok([[21, 19], [21, 20], [22, 19], [22, 20]].every(([i, j]) => s.ground[`${i},${j}`] === 'water'), '시험 자리는 처음 물(예전 저수지) 안');
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 20, j: 18 }).ok, false, '둑에 걸침');
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 34, j: 34 }).ok, false, '땅 위엔 못 놓음');
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 21, j: 19 }).ok, true, '겨울: 저수지 한가운데');
  const d = s.decor.find((x) => x.id === 'ice-fishing');
  assert.equal(g.moveDecor({ uid: d.uid, i: 34, j: 34 }).ok, false, '땅으로 옮기기도 안 됨');
  g.thawIce();
  assert.equal(s.decor.filter((x) => x.id === 'ice-fishing').length, 1, '겨울엔 그대로');
  season = 'spring';
  g.thawIce();
  assert.equal(s.decor.filter((x) => x.id === 'ice-fishing').length, 0, '얼음이 녹으면 창고로');
  assert.equal(s.inventory['ice-fishing'], 3);
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 21, j: 19 }).ok, false, '봄엔 저수지 위에 못 놓음');
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 34, j: 34 }).ok, false, '봄엔 땅 위에도 못 놓음');
});

test('🪨 땅 위 디딤돌엔 다른 장식을 얹고 밑에 깔 수 있음 · 물 위 디딤돌과 디딤돌끼리는 안 됨', () => {
  const g = newGame();
  const s = g.state;
  s.inventory = { 'stepping-stones': 4, bench: 2, fountain: 1 };
  assert.equal(g.placeDecor({ id: 'stepping-stones', i: 34, j: 34 }).ok, true);
  assert.equal(g.placeDecor({ id: 'stepping-stones', i: 34, j: 34 }).ok, false, '디딤돌끼리는 겹치지 않음');
  assert.equal(g.placeDecor({ id: 'bench', i: 34, j: 34 }).ok, true, '땅 위 디딤돌에 벤치');
  assert.equal(g.placeDecor({ id: 'bench', i: 34, j: 34 }).ok, false, '벤치끼리는 여전히 막힘');
  assert.equal(g.placeDecor({ id: 'fountain', i: 30, j: 30 }).ok, true);
  assert.equal(g.placeDecor({ id: 'stepping-stones', i: 31, j: 31 }).ok, true, '분수 밑에 디딤돌을 깔 수 있음');
  s.ground ||= {};
  s.ground['36,36'] = 'water';
  assert.equal(g.placeDecor({ id: 'stepping-stones', i: 36, j: 36 }).ok, true, '물길 위 디딤돌(다리)');
  assert.equal(g.placeDecor({ id: 'bench', i: 36, j: 36 }).ok, false, '물 위 디딤돌엔 못 얹음');
  const b = s.decor.find((d) => d.id === 'bench');
  assert.equal(g.moveDecor({ uid: b.uid, i: 36, j: 36 }).ok, false, '옮겨서도 못 얹음');
});

test('🎣 얼음 낚시터: 칠한 물길도 네 칸 모두 얼음이면 놓고(한 칸이라도 땅이면 안 됨), 녹으면 창고로', () => {
  const g = newGame();
  const s = g.state;
  s.inventory['ice-fishing'] = 2;
  let season = 'winter';
  g.seasonAt = () => season;
  s.ground ||= {};
  for (const [i, j] of [[34, 34], [35, 34], [34, 35]]) s.ground[`${i},${j}`] = 'water';
  assert.ok(![[34, 34], [35, 35]].some(([i, j]) => isLake(i, j)), '시험 자리는 저수지 밖');
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 34, j: 34 }).ok, false, '세 칸만 물길이면 못 놓음 (땅에 걸침)');
  s.ground['35,35'] = 'water';
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 34, j: 34 }).ok, true, '겨울: 네 칸 모두 언 물길');
  season = 'spring';
  g.thawIce();
  assert.equal(s.decor.filter((x) => x.id === 'ice-fishing').length, 0, '물길이 녹아도 창고로');
  assert.equal(s.inventory['ice-fishing'], 2);
});
test('🐟 물고기 도감: 겨울 · 얼음 낚시터가 있을 때만 적고, 새 종류만 일지 · 낚시터 수만큼만 받음 · 8칸 다 모으면 업적', async () => {
  const { FISH_KINDS, rollFish, fishWhen } = await import('../public/fish.js');
  assert.equal(new Set(FISH_KINDS.map((k) => k.id)).size, FISH_KINDS.length, '종류 id 겹치지 않음');
  assert.equal(rollFish(0).id, 'smelt');
  assert.equal(rollFish(0.9999).id, FISH_KINDS.filter((k) => !k.when).at(-1).id, '조건 없을 땐 조건 없는 것만');
  // 조건부: 낮·눈 안 올 땐 안 나오고, 그때가 되면 나옴
  const roll = (now) => new Set(Array.from({ length: 2000 }, (_, k) => rollFish(k / 2000, now).id));
  const day = roll(fishWhen(14, false)), night = roll(fishWhen(22, false)), morning = roll(fishWhen(6, false)), snow = roll(fishWhen(14, true));
  for (const id of ['mandarin', 'eel', 'chub', 'ayu']) assert.ok(!day.has(id), `${id} 낮엔 안 나옴`);
  assert.ok(night.has('mandarin') && night.has('eel') && !night.has('chub'));
  assert.ok(morning.has('chub') && !morning.has('eel'));
  assert.ok(snow.has('ayu') && !snow.has('mandarin'));
  const evening = roll(fishWhen(18, false));
  assert.ok(evening.has('aucha') && !day.has('aucha') && !evening.has('eel'));
  assert.ok(FISH_KINDS.filter((k) => k.steal).every((k) => ['common', 'uncommon'].includes(k.rarity)), '고양이는 흔함·보통만');
  const g = newGame(), s = g.state;
  g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
  let season = 'spring';
  g.seasonAt = () => season;
  assert.equal(g.fishCatch('smelt').ok, false, '봄');
  season = 'winter';
  assert.equal(g.fishCatch('smelt').ok, false, '낚시터 없음');
  s.inventory['ice-fishing'] = 1;
  assert.equal(g.placeDecor({ id: 'ice-fishing', i: 21, j: 19 }).ok, true);
  assert.equal(g.fishCatch('shark').ok, false, '없는 종류');
  const logs = () => s.log.filter((l) => l.k === '🐟 새 물고기: {name} (도감 {n}/{all})').length;
  const t0 = 1_800_000_000_000;
  let r = g.fishCatch('smelt', t0);
  assert.equal(r.ok && r.first, true);
  r = g.fishCatch('smelt', t0 + 15_000);
  assert.equal(r.first, false);
  assert.equal(s.fishCount.smelt, 2);
  assert.equal(logs(), 1, '같은 종류는 일지에 한 번');
  for (let k = 0; k < 3; k++) g.fishCatch('crucian', t0 + 16_000 + k);
  assert.equal(g.fishCatch('crucian', t0 + 20_000).ok, false, '낚시터 하나는 1분에 5마리까지');
  let t = t0 + 120_000;
  const coins0 = s.coins;
  for (const k of FISH_KINDS) { assert.equal(g.fishCatch(k.id, t).ok, true, k.id); t += 15_000; }
  assert.equal(s.coins - coins0, FISH_KINDS.reduce((a, k) => a + (k.coins || 0), 0), '🥫 깡통·보물 상자 속 동전');
  assert.equal(Object.keys(s.fishSeen).length, FISH_KINDS.length);
  for (const id of ['fish-all', 'fish-dex', 'fish-master']) { const ach = ACHIEVEMENTS.find((a) => a.id === id); assert.ok(ach.value(g) >= ach.goal, `업적 조건 ${id}`); }
  assert.equal(ACHIEVEMENTS.find((a) => a.id === 'fish-master').goal, FISH_KINDS.length);
  assert.equal(g.diaryView().fish.find((k) => k.id === 'smelt').n, 3);
});

test('👑 명인 전용 꾸미기: 맵에 놓아 두면 그 작물만 최종 수확 +20% (보관함에 있으면 없음)', () => {
  const run = (decor, crop = 'tomato', star5 = false) => {
    const g = newGame(), s = g.state;
    s.mastery = { [crop]: star5 ? MASTERY_STEPS.at(-1) : 0 }; s.decor = decor; s.inventory['tomato-catapult'] = decor.length ? 0 : 1;
    const c0 = g.day.crops[crop] || 0;
    for (let k = 0; k < 500; k++) { s.plots[0] = { ...s.plots[0], crop, progress: 1e9 }; g.harvest(0); }
    return (g.day.crops[crop] || 0) - c0;
  };
  const cat = [{ id: 'tomato-catapult', uid: 9001, i: 30, j: 30 }];
  assert.equal(run([]), 500, '보관함에만 있으면 덤 없음');
  assert.equal(run(cat), 600, '맵에 있으면 +20%');
  assert.equal(run(cat, 'tomato', true), 1800, '숙련 ×3 위에 다시 +20% (최종 수확에)');
  assert.equal(run(cat, 'carrot'), 500, '다른 작물엔 없음');
});

test('떠돌이 상인: 물건을 다 모으면 빈자리 절반은 웃돈 매입 · 여왕을 못 뽑았으면 요정의 집은 계속 내놓음', async () => {
  const { MERCHANT_BUY_MULT, MERCHANT_TRADES: TR } = await import('../src/game.js');
  const g = barnGame(5, true);
  g.specialReady = () => false; // ✨ 특상품 줄은 따로 시험 (theme-sets) — 여기선 보통 교환 자리만 셈
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  // 이번 계절에 상인이 내놓을 수 있는 건 전부 보관함에 (여왕 요정의 집은 없음)
  for (const d of DECOR.filter((x) => x.merchant && !x.noTrade)) g.state.inventory[d.id] = 1;
  const trades = g.makeTrades(() => 0.3).filter((x) => !x.ticket);
  const buys = trades.filter((x) => x.buy), items = trades.filter((x) => !x.buy);
  assert.equal(trades.length, TR);
  assert.equal(buys.length, Math.ceil(TR / 2));
  assert.equal(items[0].item, 'fairy-house', '여왕을 뽑으러 요정의 집은 늘 나옴');
  assert.equal(new Set(trades.map((x) => x.k)).size, TR, 'k 가 겹치지 않음');
  for (let r = 0; r < 20; r++) { // 매입 작물은 교환 작물과 안 겹침
    const ts = g.makeTrades(Math.random), want = new Set(ts.filter((x) => !x.buy).flatMap((x) => Object.keys(x.want)));
    assert.ok(ts.filter((x) => x.buy).every((x) => !want.has(Object.keys(x.want)[0])));
  }
  const b = buys[0], [id, n] = Object.entries(b.want)[0];
  assert.equal(b.coins, Math.round(n * g.cropSell(id) * MERCHANT_BUY_MULT));
  // 여왕을 이미 가졌으면 요정의 집도 다른 물건과 같은 대접
  g.state.inventory['fairy-house-queen'] = 1;
  assert.ok(g.makeTrades(() => 0.3).filter((x) => x.buy).length > 0);
  // 웃돈 매입: 작물을 넘기고 코인, 보관함은 그대로
  const now = Date.now();
  g.state.merchant = { id: 1, arrived: now, seen: now, until: now + 60_000, trades };
  g.state.stock[id] = n;
  const coins = g.state.coins, inv = { ...g.state.inventory };
  const r = g.act({ type: 'merchantTrade', k: b.k });
  assert.ok(r.ok && r.buy);
  assert.equal(g.state.coins, coins + b.coins);
  assert.equal(g.state.stock[id] || 0, 0);
  assert.deepEqual(g.state.inventory, inv);
  assert.equal(g.act({ type: 'merchantTrade', k: b.k }).ok, false, '한 번만');
  // 아직 안 모은 게 있으면 매입은 없음
  const g2 = barnGame(5, true);
  g2.state.lifetime.coins = LEVELS[MERCHANT_LEVEL - 1];
  assert.equal(g2.makeTrades(() => 0.3).filter((x) => x.buy).length, 0);
});

test('🎉 닫아 둔 사이 오른 레벨: from~to 에 열린 것을 모으고 선물은 하나로 · 지금 레벨까지만', () => {
  const g = newGame();
  g.state.lifetime.coins = levelNeed(10);
  const r = g.act({ type: 'levelOpened', from: 8, to: 99 });
  assert.ok(r.ok);
  assert.equal(r.to, g.level, '지금 레벨까지만');
  const gifts = r.list.filter((u) => u.kind === 'gift');
  assert.equal(gifts.length, 1, '선물은 하나로');
  assert.equal(gifts[0].fert, [8, 9, 10].filter((n) => n <= g.level).reduce((a, n) => a + 5 * n, 0));
  assert.ok(r.list.some((u) => u.kind === 'decor' && u.id === 'cow-pen'), 'Lv.8 소 목장');
  assert.ok(r.list.some((u) => u.kind === 'crop' && u.id === 'blueberry'), 'Lv.9 블루베리');
});

test('🪙 코인 수입: 처음 상태를 보낸 뒤부터 갈래별로 세고, 1시간 넘은 칸은 버림', () => {
  const g = newGame(), t0 = Date.UTC(2026, 0, 1, 12, 0, 0);
  g.earn('farm', 500, t0);
  assert.deepEqual(g.coinFlowView(t0), { mins: 0, by: {} }, '켜기 전(첫 상태 전) 수입은 안 셈');
  g.earn('farm', 300, t0 + 60_000); g.earn('order', 200, t0 + 60_000); g.earn('order', -50, t0 + 60_000);
  const a = g.coinFlowView(t0 + 10 * 60_000);
  assert.deepEqual(a.by, { farm: 300, order: 200 }); assert.equal(a.mins, 10);
  g.earn('ranch', 70, t0 + 90 * 60_000);
  const b = g.coinFlowView(t0 + 90 * 60_000);
  assert.equal(b.mins, 60, '최근 1시간만');
  assert.deepEqual(b.by, { ranch: 70 }, '1시간 넘은 칸은 버림');
});

test('🤝 단골 손님: 이웃마다 납품 횟수로 하트 · 하트가 오르면 선물, 그 이웃 주문 보상 덤 · 🎪 하트 3개면 특급 주문 (자리와 따로, 납품 두 번으로 셈)', async () => {
  const { regularHearts, REGULAR_STEPS, REGULAR_BONUS, REGULAR_GIFT, SPECIAL_HEARTS, SPECIAL_MULT, REGULAR_SPECIAL_COUNT } = await import('../src/game.js');
  assert.deepEqual([0, 1, 2, 3, 5, 8, 12, 16, 20, 21, 42, 51, 96, 97, 999].map(regularHearts), [0, 1, 1, 2, 3, 4, 5, 6, 6, 7, 10, 11, 14, 15, 15]);
  assert.equal(REGULAR_STEPS.length, 15); assert.equal(REGULAR_BONUS.length, 16); assert.equal(REGULAR_BONUS[1], 0.1); assert.equal(REGULAR_BONUS.at(-1), 1.5, '하트 15개면 +150%');
  const g = barnGame();
  g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
  const order = (id, from) => ({ id, from, items: { carrot: 2 }, coins: 1000, fert: 0, kind: 'coins', expires: Date.now() + 3600_000 });
  // 첫 납품: 보상은 하트가 오르기 전 배율 · 하트 1개 → 그 이웃 선물(잼 가게는 💧)
  g.state.orders = [order(50, '잼 가게')]; g.state.stock = { carrot: 2 };
  let c0 = g.state.coins; const w0 = g.state.res.water;
  const r = g.act({ type: 'deliverOrder', id: 50 });
  assert.ok(r.ok); assert.equal(g.state.coins - c0, 1000);
  assert.equal(r.heart.hearts, 1); assert.equal(r.heart.gift.kind, REGULAR_GIFT['잼 가게']);
  assert.equal(g.state.res.water - w0, r.heart.gift.n);
  assert.ok(g.state.log.slice(0, 3).some((l) => /단골 하트 1개/.test(l.text)));
  // 다음 주문부터 +10% (화면 배율도)
  g.state.orders = [order(51, '잼 가게'), order(52, '카페 주인')]; g.state.stock = { carrot: 4 };
  assert.equal(g.view().orders[0].mult, 1 + REGULAR_BONUS[1]);
  assert.equal(g.view().orders[1].mult, 1, '다른 이웃은 따로');
  c0 = g.state.coins; g.act({ type: 'deliverOrder', id: 51 });
  assert.equal(g.state.coins - c0, 1100);
  assert.equal(g.view().regulars[0].name, '잼 가게', '많이 납품한 이웃이 위');
  // 🎪 특급: 하트 3개 단골이 없으면 안 옴
  g.state.orders = []; g.state.nextSpecialAt = null;
  g.advanceSpecial(Date.now(), () => 0.5);
  assert.equal(g.state.nextSpecialAt, null);
  g.state.regulars['촌장 할아버지'] = REGULAR_STEPS[SPECIAL_HEARTS - 1];
  const now = Date.now();
  g.advanceSpecial(now, () => 0.5);
  assert.ok(g.state.nextSpecialAt > now, '시각을 먼저 정함');
  g.advanceSpecial(g.state.nextSpecialAt, () => 0.5);
  const sp = g.state.orders.find((o) => o.special);
  assert.ok(sp); assert.equal(sp.from, '촌장 할아버지');
  const top = CROPS.filter((c) => c.level <= g.level && !c.golden).at(-1);
  assert.ok(sp.items[top.id] > 0, '가장 늦게 열린 작물');
  const value = Object.entries(sp.items).reduce((a, [id, n]) => a + n * CROPS.find((c) => c.id === id).sell, 0);
  assert.ok(Math.abs(sp.coins - value * g.orderMult * SPECIAL_MULT) <= 10, '보상 ×SPECIAL_MULT');
  assert.ok(sp.expires - Date.now() >= 12 * 3600_000 - 1000, '기한 12시간 넘게');
  g.advanceSpecial(Date.now() + 99 * 3600_000, () => 0.5);
  assert.equal(g.state.orders.filter((o) => o.special).length, 1, '한 번에 한 장');
  assert.equal(g.normalOrders.length, 0, '주문 자리는 그대로 비어 있음');
  // 특급 납품은 단골 두 번으로 셈
  g.state.stock = { ...sp.items };
  const n0 = g.state.regulars['촌장 할아버지'];
  assert.ok(g.act({ type: 'deliverOrder', id: sp.id }).ok);
  assert.equal(g.state.regulars['촌장 할아버지'] - n0, REGULAR_SPECIAL_COUNT);
});

test('🖌️ 3×3 붓으로 길게 칠한 바닥도 한 번에 받고, 되돌리기 한 번에 모두 돌아간다', () => {
  const g = newGame();
  const stones = () => Object.values(g.state.ground).filter((k) => k === 'stone').length, before = stones(); // 처음 농장에 깔린 돌바닥은 그대로
  const tiles = [];
  for (let i = 0; i < 25; i++) for (let j = 0; j < 30; j++) tiles.push([i + 20, j + 20, 'stone']); // 750칸 (예전 한도 500 넘음)
  assert.ok(g.paintGround(tiles).ok);
  assert.ok(stones() - before > 500, `칠한 칸 ${stones() - before}`);
  g.act({ type: 'undoPaint' });
  assert.equal(stones(), before);
});

test('🐾 동물 집을 보관했다가 다시 놓아도 하트·이름이 그대로 돌아온다 (#29)', () => {
  const g = newGame(), s = g.state;
  const pet = DECOR.find((d) => d.pet && d.cat === 'pets');
  s.inventory[pet.id] = 1;
  const spot = () => { for (let i = 20; i < 60; i++) for (let j = 20; j < 60; j++) if (g.freeTile(i, j, 0, 2, pet.id)) return { i, j }; };
  let at = spot();
  assert.ok(g.placeDecor({ id: pet.id, ...at }).ok);
  const d = s.decor.at(-1);
  Object.assign(g.petRecord(d.uid), { love: 120, name: '콩이', careAt: Date.now() });
  assert.ok(g.storeDecor(d.uid).ok);
  g.advancePets(1, false);
  assert.equal(s.pets[d.uid], undefined, '보관한 집엔 동물이 없음');
  at = spot();
  assert.ok(g.placeDecor({ id: pet.id, ...at }).ok);
  const d2 = s.decor.at(-1);
  assert.equal(s.pets[d2.uid]?.love, 120);
  assert.equal(s.pets[d2.uid]?.name, '콩이');
  assert.equal(petHearts(s.pets[d2.uid].love), 4);
  assert.deepEqual(s.storedPets, {}, '맡아 둔 기록은 비워짐');
});

test('🪨 징검돌 길 붓으로 칠한 칸은 pebbles 로 남고, 지우면 풀밭으로 돌아간다', () => {
  const g = newGame();
  assert.ok(g.paintGround([[40, 40, 'pebbles'], [41, 40, 'pebbles']]).ok);
  assert.equal(g.state.ground['40,40'], 'pebbles');
  g.paintGround([[40, 40, null]]);
  assert.equal(g.state.ground['40,40'], undefined);
  assert.equal(g.state.ground['41,40'], 'pebbles');
});

test('🧱🛤️ 무늬 바닥·길은 그 레벨이 되어야 칠할 수 있고, 칠하기는 무료다', async () => {
  const { GROUND_STYLES } = await import('../public/grounds.js');
  const g = newGame(), lv10 = GROUND_STYLES.find((x) => x.level === 10), lv25 = GROUND_STYLES.find((x) => x.level === 25);
  g.state.lifetime.coins = 0;
  g.paintGround([[40, 40, lv10.id]]);
  assert.equal(g.state.ground['40,40'], undefined, '레벨이 모자라면 칠해지지 않음');
  Object.defineProperty(g, 'level', { get: () => 20, configurable: true });
  const coins = g.state.coins;
  g.paintGround([[40, 40, lv10.id], [41, 40, lv25.id]]);
  assert.equal(g.state.ground['40,40'], lv10.id);
  assert.equal(g.state.ground['41,40'], undefined, 'Lv.25 무늬는 아직');
  assert.equal(g.state.coins, coins, '무료');
});

test('🛏️ 다락 손님방: 농가 3단계부터 하트 받은 단골이 묵어 가며 손님 주문 한 장(특급과 따로) · 묵는 동안 그 이웃 하트 두 배 · 때가 되면 떠남', async () => {
  const { GUEST_TIER, GUEST_STAY_H, GUEST_HEART_MULT, REGULAR_STEPS, REGULAR_SPECIAL_COUNT, SPECIAL_HEARTS } = await import('../src/game.js');
  const g = barnGame();
  g.state.orders = []; g.state.regulars = { '잼 가게': REGULAR_STEPS[0] };
  const now = Date.now();
  g.advanceGuest(now, () => 0.5);
  assert.equal(g.state.nextGuestAt, null, '증축 전엔 손님이 안 옴');
  g.state.houseTier = GUEST_TIER;
  g.advanceGuest(now, () => 0.5);
  assert.ok(g.state.nextGuestAt > now, '시각을 먼저 정함');
  g.advanceGuest(g.state.nextGuestAt, () => 0.5);
  assert.equal(g.state.guest?.name, '잼 가게');
  const go = g.state.orders.find((o) => o.guest);
  assert.ok(go?.special, '손님 주문은 특급과 같은 크기·보상');
  assert.equal(go.expires, g.state.guest.until, '기한 = 떠나는 때');
  assert.equal(g.view().guest.name, '잼 가게');
  // 손님 주문이 있어도 하트 3개 단골의 특급 주문은 따로 붙음
  g.state.regulars['촌장 할아버지'] = REGULAR_STEPS[SPECIAL_HEARTS - 1];
  g.advanceSpecial(now, () => 0.5); g.advanceSpecial(g.state.nextSpecialAt, () => 0.5);
  assert.equal(g.state.orders.filter((o) => o.special).length, 2);
  // 묵는 동안 그 이웃 납품은 단골 횟수 ×GUEST_HEART_MULT
  g.state.stock = { ...go.items };
  const n0 = g.state.regulars['잼 가게'];
  assert.ok(g.act({ type: 'deliverOrder', id: go.id }).ok);
  assert.equal(g.state.regulars['잼 가게'] - n0, REGULAR_SPECIAL_COUNT * GUEST_HEART_MULT);
  // 떠나면 다음 손님 시각을 새로 정함
  const end = g.state.guest.until;
  assert.equal(end - now >= GUEST_STAY_H * 3600_000 - 1000, true);
  g.advanceGuest(end + 1, () => 0.5);
  assert.equal(g.state.guest, null);
  assert.ok(g.state.nextGuestAt > end, '다음 손님 차례');
});

test('🤝 단골 하트 대사: 이웃마다 하트 단계 수만큼 (하트가 오를 때마다 그 단계 말)', async () => {
  const { REGULAR_STEPS } = await import('../src/game.js');
  const { HEART_LINES } = await import('../public/villager-lines.js');
  for (const [name, tiers] of Object.entries(HEART_LINES)) {
    assert.equal(tiers.length, REGULAR_STEPS.length, `${name} 하트 대사 수`);
    for (const t of tiers) assert.ok(t.length >= 1 && t.every((x) => typeof x === 'string' && x.length > 0), name);
  }
});

test('🏗️ 연구소 증축: 연구소가 있고 농장 Lv.30 부터 · 공사 시간 뒤에 단계가 오름 · 단계마다 씨앗 절약·품종 개량 한도가 늘어남', () => {
  const b = barnGame();
  b.state.coins = 1e12;
  b.state.decor.push({ id: 'seed-lab', i: 2, j: 2, flip: false, uid: b.state.nextUid++ });
  for (let k = 0; k < SEED_YIELD_MAX + 3; k++) b.act({ type: 'upgrade', id: 'seedYield' });
  for (let k = 0; k < 25; k++) b.act({ type: 'upgrade', id: 'seedSave' });
  assert.equal(b.state.upgrades.seedYield, SEED_YIELD_MAX, '증축 전 한도');
  assert.equal(b.state.upgrades.seedSave, SEED_SAVE_MAXES[0]);
  b.state.lifetime.coins = levelNeed(SEED_LAB_LV - 1);
  assert.equal(b.act({ type: 'upgrade', id: 'seedLab' }).ok, false, `Lv.${SEED_LAB_LV} 전엔 못 함`);
  b.state.lifetime.coins = levelNeed(SEED_LAB_LV);
  const c0 = b.state.coins, t0 = Date.now();
  assert.equal(b.upgrade('seedLab', t0).ok, true);
  assert.equal(b.state.coins, c0 - SEED_LAB_COSTS[0]);
  assert.equal(b.state.upgrades.seedLab, 0, '공사 중엔 아직');
  assert.equal(b.maxLevel('seedYield'), SEED_YIELD_MAX);
  assert.ok(b.view().upgrades.find((u) => u.id === 'seedLab').build, '공사 중 표시');
  assert.equal(b.upgrade('seedLab', t0 + 1000).ok, false, '공사 중엔 또 못 함');
  b.advanceLabBuild(t0 + SEED_LAB_BUILD_H[0] * 3600_000 - 1000);
  assert.equal(b.state.upgrades.seedLab, 0);
  b.advanceLabBuild(t0 + SEED_LAB_BUILD_H[0] * 3600_000);
  assert.equal(b.state.upgrades.seedLab, 1, '공사가 끝나면 1단계');
  assert.equal(b.state.labBuild, undefined);
  assert.equal(b.maxLevel('seedYield'), SEED_YIELD_MAX + SEED_LAB_YIELD_UP);
  assert.equal(b.maxLevel('seedSave'), SEED_SAVE_MAXES[1]);
  const v = b.view().upgrades.find((u) => u.id === 'seedYield');
  assert.equal(v.max, SEED_YIELD_MAX + SEED_LAB_YIELD_UP); assert.ok(v.cost > 0);
  for (let k = 0; k < 10; k++) b.act({ type: 'upgrade', id: 'seedYield' });
  assert.equal(b.state.upgrades.seedYield, SEED_YIELD_MAX + SEED_LAB_YIELD_UP);
  assert.ok(b.view().upgrades.find((u) => u.id === 'seedYield').labMore, '증축하면 더');
  const t1 = t0 + 10 * 3600_000;
  assert.equal(b.upgrade('seedLab', t1).ok, true);
  b.advanceLabBuild(t1 + SEED_LAB_BUILD_H[1] * 3600_000);
  assert.equal(b.state.upgrades.seedLab, 2);
  assert.equal(b.act({ type: 'upgrade', id: 'seedLab' }).ok, false, '증축은 두 단계까지');
  assert.equal(b.maxLevel('seedYield'), SEED_YIELD_MAX + 2 * SEED_LAB_YIELD_UP);
  assert.equal(b.maxLevel('seedSave'), SEED_SAVE_MAXES[2]);
});

test('🧺 칸마다 거둔 횟수(hv): 거둘 때마다 +1 · 다시 심어도 이어감 (화면 수확 연출 신호)', () => {
  const b = barnGame();
  b.state.res.water = 1e9; b.state.res.sun = 1e9;
  assert.equal(b.act({ type: 'plant', plot: 0, crop: 'carrot' }).ok, true);
  ripe(b, 0); b.act({ type: 'harvest', plot: 0 });
  assert.equal(b.state.plots[0].hv, 1);
  assert.equal(b.act({ type: 'plant', plot: 0, crop: 'carrot' }).ok, true);
  assert.equal(b.state.plots[0].hv, 1, '다시 심어도 이어감');
  b.state.plots[0].progress = 1e9; b.act({ type: 'harvest', plot: 0 });
  assert.equal(b.state.plots[0].hv, 2);
});
