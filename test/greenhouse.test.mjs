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
const lv29 = () => { const g = newGame(); g.state.lifetime.coins = (levelNeed(29) + levelNeed(30)) / 2; g.state.coins = GREENHOUSE.cost * 2; return g; };

test('🏡 온실: Lv.29 한 채 · Lv.30 두 채 더 · 그림 있음 · 상점에선 안 삼', () => {
  const d = DECOR.find((x) => x.id === 'greenhouse');
  assert.equal(d.level, 29); assert.equal(d.max, 3);
  assert.deepEqual([28, 29, 30, 35].map(ghCap), [0, 1, 3, 3]);
  assert.ok(levelPreview(30).some((u) => u.kind === 'ghMore' && u.n === 2));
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
  const g = newGame(); g.state.lifetime.coins = levelNeed(30); g.state.coins = GREENHOUSE.cost * 4;
  for (let n = 0; n < 3; n++) g.state.fields.push({ i: 0, j: 6 * n });
  assert.ok(g.placeGreenhouse(0).ok); assert.ok(g.placeGreenhouse(1).ok); assert.ok(g.placeGreenhouse(2).ok);
  assert.equal(g.state.coins, GREENHOUSE.cost, '세 채 값');
  assert.equal(g.placeGreenhouse(3).ok, false, '네 번째는 안 됨');
  assert.equal(g.placeGreenhouse(1, 0).ok, false, '온실 있는 밭으로는 못 옮김');
  assert.ok(g.placeGreenhouse(3, 0).moved);
  assert.equal(g.state.coins, GREENHOUSE.cost);
  assert.deepEqual(g.state.fields.map((f) => !!f.gh), [false, true, true, true]);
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
