// ⚡ 밭 풀가동: 물·햇빛을 써서 한 구획을 30분 ×2 · 끝나고 30분 쉼 · 값은 가장 비싼 열린 씨앗 × 16칸 × 2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, CROPS, RUSH_MIN, RUSH_REST_MIN, RUSH_MULT, RUSH_SEEDS } from '../src/game.js';

const fresh = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));

test('⚡ 풀가동: 값·켜기·×2 성장·쉬는 시간', () => {
  const g = fresh(), s = g.state, now = Date.now();
  const top = CROPS.filter((c) => !c.golden && c.level <= g.level).reduce((a, c) => (c.cost.water > a.cost.water ? c : a));
  assert.deepEqual(g.rushCost, { water: top.cost.water * 16 * RUSH_SEEDS, sun: top.cost.sun * 16 * RUSH_SEEDS });
  // 모자라면 못 켬
  s.res.water = 0; s.res.sun = 0;
  assert.equal(g.rushField(0, now).ok, false);
  // 켜면 자원을 쓰고 30분 동안 그 구획만 ×2
  s.res.water = 1e6; s.res.sun = 1e6;
  const r = g.rushField(0, now);
  assert.equal(r.ok, true);
  assert.equal(s.res.water, 1e6 - g.rushCost.water);
  assert.equal(s.fields[0].rush, now + RUSH_MIN * 60_000);
  assert.deepEqual(g.fieldRush(now + 1000), s.fields.map((_, k) => (k === 0 ? RUSH_MULT : 1)));
  assert.equal(g.fieldRush(now + RUSH_MIN * 60_000 + 1)[0], 1);
  // 켜져 있는 동안·쉬는 동안엔 다시 못 켬, 쉬고 나면 다시
  assert.equal(g.rushField(0, now + 60_000).ok, false);
  assert.equal(g.rushField(0, now + (RUSH_MIN + RUSH_REST_MIN - 1) * 60_000).ok, false);
  assert.equal(g.rushField(0, now + (RUSH_MIN + RUSH_REST_MIN) * 60_000 + 1).ok, true);
  // 없는 구획은 잘못된 요청
  assert.equal(g.rushField(99, now).ok, false);
});

test('⚡ 풀가동 구획의 작물은 두 배로 자라고, 다른 구획은 그대로', () => {
  const g = fresh(), s = g.state;
  if (s.fields.length < 2) s.fields.push({ ...s.fields[0], rush: 0 });
  while (s.plots.length < 32) s.plots.push({ crop: null, progress: 0 });
  s.res.water = 1e6; s.res.sun = 1e6;
  const now = Date.now();
  s.plots[0] = { crop: 'grape', progress: 0 }; s.plots[16] = { crop: 'grape', progress: 0 };
  g.rushField(0, now);
  g.advance(100, false, false, now + 1000);
  assert.equal(s.plots[0].progress, 2 * s.plots[16].progress);
  assert.ok(s.plots[16].progress > 0);
});

test('🧪 이 밭에 비료 한 번씩 — 자라는 칸마다, 모자라면 줄 수 있는 칸까지만', () => {
  const g = fresh(), s = g.state, grape = CROPS.find((c) => c.id === 'grape');
  for (let i = 0; i < 16; i++) s.plots[i] = i < 3 ? { crop: grape.id, progress: 0 } : i === 3 ? { crop: grape.id, progress: 0, fed: 1 } : { crop: null, progress: 0 };
  s.res.fert = grape.fert * 3 + grape.fert * 3; // 처음 세 칸(1배씩) + 두 번째 비료 한 칸(3배)
  const r = g.fertilizeField(0);
  assert.ok(r.ok); assert.equal(r.n, 4); assert.equal(r.spent, grape.fert * 6); assert.equal(r.skipped, 0);
  assert.deepEqual([0, 1, 2, 3].map((i) => s.plots[i].fed), [1, 1, 1, 2]);
  s.res.fert = grape.fert * 3; // 두 번째 비료(3배) 한 칸 값만
  const q = g.fertilizeField(0);
  assert.equal(q.n, 1); assert.equal(q.skipped, 3);
  assert.equal(g.fertilizeField(1).ok, false, '자라는 칸이 없는 밭');
});
