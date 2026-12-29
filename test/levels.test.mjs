// 농장 레벨·레벨 보상 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, CROPS, LEVELS, FIELD_UNLOCK, JAM_EVERY_S, JAM_MULT, WORKSHOPS, GOODS, DECOR, DECOR_LEVELS, FIELD_START, levelNeed, levelNeedBase, rewardGap, rewardDecay, levelAt, LEVEL_KNEE, LEVEL_LATE, MIGRATIONS, levelGift, levelUnlocks, stockCapAt, fertPowerAt, offlineHoursAt, orderSlotsAt } from '../src/game.js';
import { FISH_KINDS } from '../public/fish.js';

// 판매값이 날짜(계절)에 따라 바뀌지 않게 제철 보너스는 끔
const newGame = () => { const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json')); g.inSeason = () => false; return g; };
const blueberry = CROPS.find((c) => c.id === 'blueberry');

test('레벨은 끝이 없고, 필요한 누적 코인은 계속 늘어난다 (Lv.20 위로는 1.5배씩)', () => {
  assert.equal(LEVELS.length, 20);
  for (let n = 2; n <= 60; n++) assert.ok(levelNeed(n) > levelNeed(n - 1), `Lv.${n}`);
  assert.equal(levelNeed(20), LEVELS[19]);
  assert.equal(levelNeed(21), 52.5e6);
  const g = newGame();
  g.state.lifetime.coins = LEVELS[19];
  assert.equal(g.level, 20);
  assert.equal(g.view().nextLevel, levelNeed(21));
  g.state.lifetime.coins = levelNeed(25) + 1;
  assert.deepEqual([g.level, g.view().levelFrom, g.view().nextLevel], [25, levelNeed(25), levelNeed(26)]);
  assert.ok(g.view().nextUnlocks.length > 0, 'Lv.20 위로도 레벨업 선물');
  g.state.lifetime.coins = LEVELS[9] + 1;
  assert.deepEqual([g.level, g.view().levelFrom, g.view().nextLevel], [10, LEVELS[9], LEVELS[10]]);
});

test('블루베리는 Lv.9 부터 심을 수 있다', () => {
  const g = newGame();
  g.state.res = { sun: 1e6, water: 1e6, fert: 0 };
  g.state.lifetime.coins = LEVELS[7];
  assert.equal(g.act({ type: 'plant', plot: 0, crop: 'blueberry' }).ok, false);
  g.state.lifetime.coins = LEVELS[blueberry.level - 1];
  assert.equal(g.act({ type: 'plant', plot: 0, crop: 'blueberry' }).ok, true);
});

test('후반 작물: 포도 Lv.18 · 파인애플 Lv.24 — 레벨업 선물에 보이고, 밭 한 칸·자원 1당 버는 값은 앞 작물보다 큼', () => {
  const by = (id) => CROPS.find((c) => c.id === id);
  assert.deepEqual([by('grape').level, by('pineapple').level], [18, 24]);
  for (const [lv, c] of [[18, by('grape')], [24, by('pineapple')]]) assert.ok(levelUnlocks(lv).some((u) => u.v?.name === c.name), `Lv.${lv} ${c.name}`);
  const rate = (c) => c.sell / c.grow;
  for (let i = 1; i < CROPS.length; i++) assert.ok(rate(CROPS[i]) > rate(CROPS[i - 1]), CROPS[i].id);
  // 수입은 대개 물·햇빛에 묶이므로, 후반 작물은 자원 1당 코인도 앞 작물보다 커야 바꿔 심을 이유가 됨
  const perRes = (c) => c.sell / (c.cost.water + c.cost.sun);
  assert.ok(perRes(by('grape')) > perRes(by('blueberry')) && perRes(by('pineapple')) > perRes(by('grape')), '자원 1당 코인');
  assert.ok(CROPS.length <= 9, '일반 작물은 숫자키 1~9 안에 (🌟 황금열매는 0)');
  const g = newGame();
  g.state.res = { sun: 1e7, water: 1e7, fert: 0 };
  g.state.lifetime.coins = levelNeed(23);
  assert.equal(g.act({ type: 'plant', plot: 0, crop: 'pineapple' }).ok, false);
  assert.equal(g.act({ type: 'plant', plot: 0, crop: 'grape' }).ok, true);
  g.state.lifetime.coins = levelNeed(24);
  assert.equal(g.act({ type: 'plant', plot: 1, crop: 'pineapple' }).ok, true);
});

test('밭 구획은 농장 레벨로 하나씩 열려 처음 밭 포함 최대 10구획', () => {
  const g = newGame();
  const max = () => g.maxLevel('field');
  assert.deepEqual(FIELD_UNLOCK, [10, 16, 20, 24, 28, 32]);
  assert.equal(FIELD_START + FIELD_UNLOCK.length + 1, 10, '처음 밭 + 산 구획 = 10');
  g.state.lifetime.coins = LEVELS[8];
  assert.equal(max(), 3);
  g.state.lifetime.coins = LEVELS[9];
  assert.equal(max(), 4);
  g.state.lifetime.coins = levelNeed(32);
  assert.equal(max(), 9);
  g.state.lifetime.coins = levelNeed(99);
  assert.equal(max(), 9, '레벨이 더 올라도 10구획까지');
  assert.equal(g.view().upgrades.find((u) => u.id === 'field').max, 9, '상점엔 끝까지의 한도');
});

test('구획을 다 샀는데 다음 레벨에 더 열리면 그 레벨을 알려 준다', () => {
  const g = newGame();
  g.state.lifetime.coins = LEVELS[8]; // Lv.9: 한도 3
  g.state.upgrades.field = 3;
  assert.equal(g.view().upgrades.find((u) => u.id === 'field').nextAt, 10);
  g.state.lifetime.coins = levelNeed(32); // 한도 9 = 마지막
  g.state.upgrades.field = 9;
  assert.equal(g.view().upgrades.find((u) => u.id === 'field').nextAt, null);
});

test('수확으로 레벨이 오르면 열린 것까지 기록에 남는다', () => {
  const g = newGame();
  g.state.lifetime.coins = LEVELS[8] - 1; // 수확 한 번이면 Lv.9
  g.state.plots[0] = { crop: 'carrot', progress: CROPS[0].grow, last: 'carrot' };
  g.act({ type: 'harvest', plot: 0 });
  const texts = g.state.log.map((l) => l.k);
  assert.ok(texts.includes('🎉 농장 레벨 {n} 달성!'));
  assert.ok(texts.includes('{emoji} 새 작물: {name|을} 심을 수 있어요'));
});

test('잼 공방: Lv.13 부터 사고, 창고 딸기·블루베리를 2배 값 잼으로 판다', () => {
  const g = newGame();
  g.state.coins = 1e6;
  g.state.lifetime.coins = LEVELS[11]; // Lv.12
  assert.equal(g.act({ type: 'buyDecor', id: 'jam-workshop' }).ok, false);
  g.state.lifetime.coins = LEVELS[12]; // Lv.13
  assert.equal(g.act({ type: 'buyDecor', id: 'jam-workshop' }).ok, true);
  g.state.decor.push({ uid: 999, id: 'jam-workshop', i: 0, j: 0 });
  g.state.stock = { strawberry: 1, blueberry: 1, carrot: 5 };
  const coins = g.state.coins;
  g.advanceWorkshops(JAM_EVERY_S, true); // 블루베리 먼저
  assert.deepEqual(g.state.stock, { strawberry: 1, carrot: 5 });
  assert.equal(g.state.coins - coins, CROPS.find((c) => c.id === 'blueberry').sell * JAM_MULT);
  g.advanceWorkshops(JAM_EVERY_S * 5, true); // 남은 딸기 하나만, 당근은 그대로
  assert.deepEqual(g.state.stock, { carrot: 5 });
  assert.equal(g.view().jamMade, 2);
  // 공방을 누르면 보이는 상태: 무엇으로 무엇을, 지금 일하는지, 창고 재료
  g.state.stock = { blueberry: 3 };
  g.state.orders = [{ id: 1, from: '이웃', items: { blueberry: 1 }, coins: 1, fert: 0, expires: Date.now() + 3600e3 }];
  const w = g.view().workshops['jam-workshop'];
  assert.deepEqual([w.shops, w.made, w.every, w.count, w.working], [1, '잼', JAM_EVERY_S, 2, 'blueberry']);
  assert.deepEqual(w.inputs.map((x) => [x.id, x.have, x.keep, x.coins]), [['blueberry', 3, 1, CROPS.find((c) => c.id === 'blueberry').sell * JAM_MULT], ['strawberry', 0, 0, CROPS.find((c) => c.id === 'strawberry').sell * JAM_MULT]]);
  g.state.stock = { blueberry: 1 };
  assert.equal(g.view().workshops['jam-workshop'].working, null, '주문 몫뿐이면 재료를 기다림');
  assert.equal(g.view().workshops['bakery'], undefined, '안 지은 공방은 없음');
});

test('장식은 적힌 레벨부터 살 수 있고, 이미 산 것은 그대로 놓을 수 있다', () => {
  const g = newGame();
  g.state.coins = 1e6;
  for (const ids of Object.values(DECOR_LEVELS)) for (const id of ids) assert.ok(DECOR.find((d) => d.id === id), id);
  assert.equal(g.act({ type: 'buyDecor', id: 'windmill' }).ok, false, 'Lv.1 엔 풍차 못 삼');
  assert.ok(g.act({ type: 'buyDecor', id: 'bench' }).ok, '기본 소품은 Lv.1 부터');
  g.state.inventory.windmill = 1; // 예전에 산 풍차
  assert.ok(g.act({ type: 'placeDecor', id: 'windmill', i: 30, j: 30 }).ok);
  g.state.lifetime.coins = LEVELS[6]; // Lv.7
  assert.ok(g.act({ type: 'buyDecor', id: 'windmill' }).ok);
});

test('설비·창고·마을회관은 레벨 한도 없이 코인만 있으면 끝없이 올린다', () => {
  const g = newGame();
  const up = (id) => g.view().upgrades.find((u) => u.id === id);
  g.state.coins = 1e30;
  g.state.buildings = { barn: true, hall: true };
  for (const id of ['solar', 'barn', 'hall']) {
    g.state.upgrades[id] = 40;
    assert.equal(up(id).max, null, `${id} 끝없음`);
    assert.ok(up(id).cost > 0);
    assert.ok(g.act({ type: 'upgrade', id }).ok, id);
    assert.equal(g.state.upgrades[id], 41);
  }
  // 예전 한도 위로는 값이 레벨 곡선(1.5배) 근처로 오름
  const cost = (id, n) => { g.state.upgrades[id] = n; return up(id).cost; };
  assert.ok(Math.abs(cost('solar', 31) / cost('solar', 30) - 1.5) < 0.01);
  assert.ok(Math.abs(cost('barn', 11) / cost('barn', 10) - 1.6) < 0.01);
});

test('끝없는 효과는 터무니없어지지 않게 막힘: 비료 100%, 꺼 둔 성장 72시간, 주문 자리 6', () => {
  assert.equal(fertPowerAt(5), 0.8);
  assert.equal(fertPowerAt(9), 1);
  assert.equal(fertPowerAt(50), 1);
  assert.equal(offlineHoursAt(5), 42);
  assert.equal(offlineHoursAt(50), 72);
  assert.deepEqual([0, 1, 3, 5, 8, 12, 99].map(orderSlotsAt), [1, 2, 3, 4, 5, 6, 6]);
  assert.deepEqual([7, 8, 9].map(stockCapAt), [8000, 12000, 18000]);
});

test('레벨이 오르면 선물을 받고, 다음 레벨 미리보기가 있다', () => {
  const g = newGame();
  g.state.lifetime.coins = LEVELS[9] - 1; // 수확 한 번이면 Lv.10
  g.state.plots[0] = { crop: 'carrot', progress: CROPS[0].grow, last: 'carrot' };
  const coins = g.state.coins, fert = g.state.res.fert, life = g.state.lifetime.coins;
  g.act({ type: 'harvest', plot: 0 });
  assert.equal(g.level, 10);
  assert.equal(g.state.coins - coins, levelGift(10).coins + CROPS[0].sell);
  assert.equal(g.state.res.fert - fert, levelGift(10).fert);
  assert.equal(g.state.lifetime.coins - life, CROPS[0].sell, '선물은 누적 수익에 안 셈');
  for (let n = 2; n <= 40; n++) assert.ok(levelUnlocks(n).length > 0, `Lv.${n} 에 열리는 것이 있음`);
  assert.ok(g.view().nextUnlocks.length > 0);
});

test('치즈 공방은 창고 우유를, 빵집은 호박·옥수수를 비싸게 판다', () => {
  const g = newGame();
  g.state.coins = 1e6;
  g.state.lifetime.coins = LEVELS[9]; // Lv.10
  assert.equal(g.act({ type: 'buyDecor', id: 'cheese-workshop' }).ok, false, '치즈 공방은 Lv.11 부터');
  g.state.lifetime.coins = LEVELS[10];
  assert.ok(g.act({ type: 'buyDecor', id: 'cheese-workshop' }).ok);
  g.state.decor.push({ uid: 901, id: 'cheese-workshop', i: 0, j: 0 }, { uid: 902, id: 'bakery', i: 4, j: 0 });
  g.state.stock = { milk: 2, corn: 1, pumpkin: 1, carrot: 3 };
  const coins = g.state.coins, milk = GOODS.find((x) => x.id === 'milk').sell;
  g.advanceWorkshops(WORKSHOPS.bakery.every, true); // 빵: 호박 먼저 (치즈는 아직 1분 안 됨)
  assert.deepEqual(g.state.stock, { milk: 2, corn: 1, carrot: 3 });
  assert.equal(g.state.coins - coins, Math.round(CROPS.find((c) => c.id === 'pumpkin').sell * WORKSHOPS.bakery.mult));
  g.advanceWorkshops(60, true);
  assert.deepEqual(g.state.stock, { milk: 1, carrot: 3 }, '빵집은 옥수수, 치즈 공방은 우유 하나');
  assert.equal(g.view().crafted['cheese-workshop'].last, milk * WORKSHOPS['cheese-workshop'].mult);
});

test('📈 후반 레벨: Lv.22 다음부터 요구치 1.7배씩, 보상 잣대는 1.5배 곡선 × 로그 감소, 예전에 오른 레벨은 그대로', () => {
  for (let n = 1; n <= LEVEL_KNEE; n++) assert.equal(levelNeed(n), levelNeedBase(n), `Lv.${n} 까지는 그대로`);
  for (let n = LEVEL_KNEE + 1; n <= 30; n++) {
    const r = levelNeed(n) / levelNeed(n - 1);
    assert.ok(Math.abs(r - LEVEL_LATE) < 0.01, `Lv.${n}: ${r}`);
  }
  assert.ok(levelNeed(26) > 6e8, 'Lv.26 은 6억 넘게');
  // 보상 잣대: Lv.22 까지는 그 구간 그대로, 그 위로는 레벨마다 늘지만 비율은 천천히 줄어듦
  assert.equal(rewardGap(20), levelNeed(21) - levelNeed(20));
  for (let n = LEVEL_KNEE + 1; n <= 40; n++) {
    assert.ok(rewardGap(n) > rewardGap(n - 1), `Lv.${n} 보상은 늘어남`);
    assert.ok(rewardDecay(n) < rewardDecay(n - 1) && rewardDecay(n) > 0.7, `Lv.${n} 감소는 완만`);
    assert.ok(rewardGap(n) < levelNeed(n + 1) - levelNeed(n), '요구치보다는 작게');
  }
  // 예전 저장(Lv.26 = 예전 곡선 3.99억): 레벨이 내려가지 않음 · Lv.22 이하는 그대로 계산
  const old = { lifetime: { coins: levelNeedBase(26) + 1 } };
  MIGRATIONS[32](old);
  assert.equal(old.levelFloor, 26);
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-lv-')), 'save.json'));
  g.state.lifetime.coins = levelNeedBase(26) + 1; g.state.levelFloor = old.levelFloor;
  assert.equal(levelAt(g.state.lifetime.coins), 25, '새 곡선으로는 Lv.25');
  assert.equal(g.level, 26);
  g.state.lifetime.coins = levelNeed(27); assert.equal(g.level, 27, '새 곡선으로 따라잡으면 그대로 오름');
  const low = { lifetime: { coins: levelNeedBase(20) } }; MIGRATIONS[32](low);
  assert.equal(low.levelFloor, undefined, 'Lv.22 이하는 기록하지 않음');
});

// 레벨 직전까지 채워 놓고, 코인이 들어오는 일 하나로 레벨이 오르게 함 → 그 레벨 선물이 꼭 들어와야 함
const almost = (lv) => { const g = newGame(); g.state.lifetime.coins = levelNeed(lv) - 1; assert.equal(g.level, lv - 1); return g; };
const gifted = (g, lv, what, run) => {
  const fert = g.state.res.fert, r = run(g);
  assert.ok(!r || r.ok !== false, `${what}: ${JSON.stringify(r)}`); assert.equal(g.level, lv, `${what}: 레벨이 오름`);
  assert.equal(g.state.log.filter((x) => x.k === '🎁 레벨 {n} 선물: +{c}🪙 · 🧪 +{f}' && x.v.n === lv).length, 1, `${what}: 선물 기록 한 줄`);
  assert.ok(g.state.res.fert >= fert + levelGift(lv).fert, `${what}: 비료`); return g;
};
const order = (o) => (g) => { g.state.stock.carrot = 5; g.state.orders = [{ id: 1, from: '여관 주인', items: { carrot: 5 }, coins: 90_000, ...o }]; return g.deliverOrder(1, o.pick); };

test('주문을 납품하다 레벨이 올라도 레벨 선물이 들어온다 (코인·자원 보상·미식가)', () => {
  const g = gifted(almost(19), 19, '코인 주문', order({}));
  assert.ok(g.state.coins >= 90_000 + levelGift(19).coins, '납품 값과 선물이 모두');
  const again = g.state.coins; order({})(g); assert.ok(g.state.coins - again < levelGift(19).coins, '선물은 한 번만');
  gifted(almost(19), 19, '물 주문', order({ kind: 'water', amount: 300 }));
  gifted(almost(19), 19, '미식가', order({ gourmet: true }));
});
test('커밋 보상·깡통 속 동전·펫이 물어 온 선물로 레벨이 올라도 레벨 선물이 들어온다', () => {
  gifted(almost(12), 12, '커밋', (g) => { g.onWork({ kind: 'commit', project: 'x' }); });
  gifted(almost(12), 12, '깡통', (g) => { g.seasonAt = () => 'winter'; g.state.decor.push({ id: 'ice-fishing', i: 1, j: 1, uid: 9001 }); return g.fishCatch(FISH_KINDS.find((k) => k.coins).id); });
  gifted(almost(12), 12, '펫 선물', (g) => { g.state.decor.push({ id: 'doghouse', i: 1, j: 1, uid: 9001 }); (g.state.pets ||= {})[9001] = { love: 0, gift: { coins: 500 } }; return g.collectGift(9001); });
});
test('누적 수익(레벨)을 올리는 곳은 모두 레벨 선물까지 챙긴다', () => { // 새로 만든 보상이 빠뜨리지 않게 코드로 확인
  const src = fs.readFileSync(new URL('../src/game.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('\nexport class Game'));
  const M = [...body.matchAll(/^ {2}(?:async )?(?:get |set |static )?(#?\w+)\([^\n]*\{\s*(?:\/\/[^\n]*)?\n([\s\S]*?)^ {2}\}/gm)].map((m) => [m[1], m[2]]);
  const pays = M.filter(([, b]) => /lifetime\.coins \+=/.test(b)), notes = (b) => /this\.noteLevel\(/.test(b);
  assert.ok(pays.length >= 10, `찾은 곳 ${pays.length}`);
  const miss = pays.filter(([n, b]) => !notes(b) && !M.some(([, x]) => x.includes(`this.${n}(`) && notes(x))).map(([n]) => n);
  assert.deepEqual(miss, [], '레벨이 오를 수 있는데 noteLevel 을 부르지 않는 곳');
});
test('0.21.0 전 농장에는 놓친 레벨 선물 대신 지금 레벨 선물을 한 번만 준다 (새 농장·Lv.1 은 없음)', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'), g = new Game(file), KEY = '🎁 빠뜨린 레벨 선물을 챙겨 왔어요: +{c}🪙 · 🧪 +{f}';
  assert.equal(g.state.giftMakeup, 1); assert.ok(!g.state.log.some((x) => x.k === KEY), '새 농장');
  const old = (lv) => { const s = JSON.parse(JSON.stringify(g.state)); delete s.giftMakeup; s.lifetime.coins = levelNeed(lv); s.coins = 1000; s.res.fert = 10; fs.writeFileSync(file, JSON.stringify(s)); return new Game(file); };
  const a = old(19); assert.deepEqual([a.state.coins, a.state.res.fert], [1000 + levelGift(19).coins, 10 + levelGift(19).fert]); assert.equal(a.level, 19, '레벨은 그대로');
  assert.equal(a.state.log.filter((x) => x.k === KEY).length, 1); a.save(); const b = new Game(file); assert.equal(b.state.coins, a.state.coins, '다시 켜도 한 번만');
  assert.equal(old(1).state.coins, 1000, 'Lv.1 은 받을 선물이 없음');
});
