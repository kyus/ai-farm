import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';

const fresh = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));

test('🌱 빈 밭 안내: 일꾼·파종기가 쉬면 빈 칸을 세고, 일꾼이 나와 있거나 파종기가 있으면 세지 않음', () => {
  const g = fresh(), s = g.state;
  const empty = s.plots.map((p, i) => (!p.crop && !p.auto && !p.hold ? i : -1)).filter((i) => i >= 0);
  assert.ok(empty.length > 0);
  assert.deepEqual(g.handPlots(), empty);
  s.plots[empty[0]].hold = true; // ✋ 멈춘 칸은 뺌
  assert.ok(!g.handPlots().includes(empty[0]));
  g.crewOut = true; // Claude 가 일하는 중 → 일꾼이 다시 심음
  assert.deepEqual(g.handPlots(), []);
  g.crewOut = false; s.upgrades.autoPlant = 1; // 자동 파종기
  assert.deepEqual(g.handPlots(), []);
});
