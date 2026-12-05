// 일꾼 농사·자동 장비 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, CROPS } from '../src/game.js';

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
  assert.equal(g.state.plots[0].crop, null, '도착하면 수확');
  assert.ok(g.state.coins >= carrot.sell);
  assert.equal(g.view().jobs[0].kind, 'plant', '이어서 빈 칸 파종을 맡음');
  g.farmWork(W, t + 12_000);
  assert.ok(g.state.plots.filter((p) => p.crop).length >= 1);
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
  assert.equal(g.state.plots[0].crop, null, '일꾼이 거둔 뒤 장비가 바로 심지 않음');
  assert.equal(g.view().jobs[0].kind, 'plant');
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
