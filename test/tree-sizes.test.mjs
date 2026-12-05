// 나무 크기 단계: 서버(game.js)가 받아 주는 단계 수와 화면(scene.js)의 배율 목록 길이가 같아야 함
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TREE_SIZE_STEPS } from '../src/game.js';

test('나무 크기 단계 수가 서버와 화면에서 같음', () => {
  const src = fs.readFileSync(new URL('../public/scene.js', import.meta.url), 'utf8');
  const m = /export const SIZE_SCALES = \[([^\]]+)\]/.exec(src);
  assert.ok(m, 'SIZE_SCALES 를 찾을 수 있어야 함');
  const scales = m[1].split(',').map(Number);
  assert.equal(scales.length, TREE_SIZE_STEPS);
  assert.deepEqual(scales.slice(0, 8), [0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5], '예전 저장의 단계 번호(0~7)는 크기가 그대로여야 함');
  assert.equal(Math.max(...scales), 6);
});
