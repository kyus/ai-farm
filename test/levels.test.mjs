// 농장 레벨·레벨 보상 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, CROPS, LEVELS, FIELD_UNLOCK, JAM_EVERY_S, JAM_MULT } from '../src/game.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
const blueberry = CROPS.find((c) => c.id === 'blueberry');

test('레벨은 20 까지, 필요한 누적 코인은 계속 늘어난다', () => {
  assert.equal(LEVELS.length, 20);
  for (let i = 1; i < LEVELS.length; i++) assert.ok(LEVELS[i] > LEVELS[i - 1], `Lv.${i + 1}`);
  const g = newGame();
  g.state.lifetime.coins = LEVELS[19];
  assert.equal(g.level, 20);
  assert.equal(g.view().nextLevel, null);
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

test('밭 구획 한도는 Lv.10 에 4, Lv.16 에 5', () => {
  const g = newGame();
  const max = () => g.view().upgrades.find((u) => u.id === 'field').max;
  assert.deepEqual(FIELD_UNLOCK, [10, 16]);
  g.state.lifetime.coins = LEVELS[8];
  assert.equal(max(), 3);
  g.state.lifetime.coins = LEVELS[9];
  assert.equal(max(), 4);
  g.state.lifetime.coins = LEVELS[15];
  assert.equal(max(), 5);
});

test('구획을 다 샀는데 다음 레벨에 더 열리면 그 레벨을 알려 준다', () => {
  const g = newGame();
  g.state.lifetime.coins = LEVELS[8]; // Lv.9: 한도 3
  g.state.upgrades.field = 3;
  assert.equal(g.view().upgrades.find((u) => u.id === 'field').nextAt, 10);
  g.state.lifetime.coins = LEVELS[19]; // Lv.20: 한도 5
  g.state.upgrades.field = 5;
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
  g.advanceJam(JAM_EVERY_S, true); // 블루베리 먼저
  assert.deepEqual(g.state.stock, { strawberry: 1, carrot: 5 });
  assert.equal(g.state.coins - coins, CROPS.find((c) => c.id === 'blueberry').sell * JAM_MULT);
  g.advanceJam(JAM_EVERY_S * 5, true); // 남은 딸기 하나만, 당근은 그대로
  assert.deepEqual(g.state.stock, { carrot: 5 });
  assert.equal(g.view().jamMade, 2);
});
