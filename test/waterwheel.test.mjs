// 🌊 물레방아: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, WATERWHEEL, CROPS, levelPreview } from '../src/game.js';
import { wheelReach, wheelFront } from '../public/water.js';

const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));
const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-ww-')), 'save.json'));
const water = (...ks) => Object.fromEntries(ks.map((k) => [k, 'water']));

test('🌊 물레방아: Lv.30 · 하나만 · 2×2 · 그림 있음', () => {
  const d = DECOR.find((x) => x.id === 'waterwheel');
  assert.equal(d.level, 30); assert.equal(d.max, 1); assert.equal(d.foot, 2); assert.equal(d.cost, WATERWHEEL.cost);
  assert.ok(levelPreview(30).some((u) => u.kind === 'decor' && u.id === 'waterwheel'));
  for (const n of ['waterwheel', 'waterwheel-spin', 'waterwheel-icon']) assert.ok(fs.existsSync(`public/assets/props/${n}.webp`), n);
});

test('🌊 바퀴 앞: 앞 오른쪽 벽 두 칸 · 뒤집으면 앞 왼쪽 벽 두 칸', () => {
  assert.deepEqual(wheelFront({ i: 3, j: 5 }), [[5, 5], [5, 6]]);
  assert.deepEqual(wheelFront({ i: 3, j: 5, flip: true }), [[3, 7], [4, 7]]);
});

test('🌊 물이 닿는 밭: 바퀴 앞 두 칸이 모두 물이어야 돌고, 바퀴 앞에서 이어진 물길이 울타리 바로 바깥에 닿은 밭만 (모서리 대각선·끊긴 물길은 안 셈)', () => {
  const W = { i: 0, j: 0 }, fields = [{ i: 5, j: 0 }, { i: 5, j: 10 }, { i: 20, j: 20 }];
  assert.deepEqual(wheelReach(water('3,0', '4,0'), W, fields), { on: false, fields: [], dist: new Map() }, '바퀴 앞이 물이 아님');
  assert.equal(wheelReach(water('2,0', '3,0', '4,0'), W, fields).on, false, '바퀴 앞 두 칸 중 하나만 물');
  const r = wheelReach(water('2,0', '2,1', '3,0', '4,0'), W, fields);
  assert.equal(r.on, true); assert.deepEqual(r.fields, [0]); assert.equal(r.dist.get('4,0'), 2);
  assert.deepEqual(wheelReach(water('2,0', '2,1', '3,1', '4,1', '4,2', '4,3', '4,4', '4,5', '4,6', '4,7', '4,8', '4,9'), W, fields).fields, [0], '(4,9) 는 둘째 밭 울타리 모서리 대각선');
  assert.deepEqual(wheelReach(water('2,0', '2,1', '3,1', '4,1', '4,2', '4,3', '4,4', '4,5', '4,6', '4,7', '4,8', '4,9', '4,10'), W, fields).fields, [0, 1], '갈래 없이 길게 이어도 됨');
  assert.deepEqual(wheelReach(water('2,0', '2,1', '3,0'), W, fields).fields, [], '울타리까지 못 감');
  assert.deepEqual(wheelReach(water('2,0', '2,1', '4,0'), W, fields).fields, [], '끊긴 물길');
});

test('🌊 효과: 물이 닿은 밭은 수확 +20% (온실처럼 최종 수확에 곱함) · 물길을 지우면 꺼짐', () => {
  const g = newGame(), s = g.state;
  const f = s.fields[0];
  s.decor.push({ id: 'waterwheel', i: f.i - 4, j: f.j, flip: false, uid: 9001 });
  s.ground[`${f.i - 2},${f.j}`] = 'water'; s.ground[`${f.i - 2},${f.j + 1}`] = 'water'; s.ground[`${f.i - 1},${f.j}`] = 'water'; s.groundVer++;
  assert.deepEqual(g.wheelReach().fields, [0]);
  assert.deepEqual(g.view().wheel, { on: true, fields: [0] });
  const harvestN = () => {
    const t = g.day, was = t.crops.corn || 0;
    for (let n = 0; n < 50; n++) { s.plots[0] = { ...s.plots[0], crop: 'corn', progress: CROP.corn.grow }; g.harvest(0); }
    return (t.crops.corn || 0) - was;
  };
  s.mastery = { corn: 0 }; g.inSeason = () => true;
  const on = harvestN();
  assert.ok(on >= 59 && on <= 61, `옥수수 50번 → ${on}`);
  delete s.ground[`${f.i - 2},${f.j}`]; s.groundVer++;
  assert.equal(g.wheelReach().on, false);
  s.mastery = { corn: 0 };
  assert.equal(harvestN(), 50, '바퀴가 멈추면 덤 없음');
});

test('📋 게시판 주문: 온실·물레방아로 늘어난 생산만큼 개수와 보상이 커짐 (다른 덤은 안 셈)', () => {
  const g = newGame(), s = g.state, f = s.fields[0];
  const plots = s.plots.length, inField0 = Math.min(plots, 16) / plots; // 밭 0 이 차지하는 구획 비율
  const corn = CROP.corn;
  g.inSeason = () => true;
  assert.equal(g.orderBoost(corn), 1, '아무것도 없으면 그대로');
  s.decor.push({ id: 'waterwheel', i: f.i - 4, j: f.j, flip: false, uid: 9001 });
  for (const k of [`${f.i - 2},${f.j}`, `${f.i - 2},${f.j + 1}`, `${f.i - 1},${f.j}`]) s.ground[k] = 'water';
  s.groundVer++;
  assert.ok(Math.abs(g.orderBoost(corn) - (1 + 0.2 * inField0)) < 1e-9, '물이 닿은 밭 몫만큼 +20%');
  f.gh = true;
  assert.ok(Math.abs(g.orderBoost(corn) - (1 + (1.3 * 1.2 - 1) * inField0)) < 1e-9, '온실 제철: 성장 +30% × 물 +20%');
  g.inSeason = () => false;
  assert.ok(Math.abs(g.orderBoost(corn) - (1 + (1.5 * 1.2 - 1) * inField0)) < 1e-9, '온실 제철 아님: 수확 ×1.5 × 물 +20%');
  // 같은 무작위 값으로 만든 주문: 개수·보상이 배율만큼 (창고 30% 한도 안에서)
  const seq = (k = 0) => () => [0.5, 0.1, 0.3, 0.7, 0.2, 0.9, 0.4][k++ % 7];
  const big = g.makeOrder(seq());
  f.gh = false; s.decor.pop(); s.groundVer++;
  const base = g.makeOrder(seq());
  assert.deepEqual(Object.keys(big.items), Object.keys(base.items));
  for (const id of Object.keys(base.items)) assert.ok(big.items[id] >= base.items[id], `${id} ${base.items[id]} → ${big.items[id]}`);
  assert.ok(big.coins >= base.coins);
});
