// 🥚 얼음 알: 남은 시간만큼 금이 가고, 깨고 나오는 장면이 순서대로 이어짐 · 그림
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs';
import { eggStage, eggTilt, HATCH } from '../public/snow-egg.js';

test('🥚 깨어날 때까지 셋으로 나눠 금이 간다', () => {
  assert.deepEqual([90, 61, 59, 31, 29, 0].map((left) => eggStage(left, 90)), [0, 0, 1, 1, 2, 2]);
  for (const n of [0, 1, 2]) for (let t = 0; t < 20; t += 0.05) assert.ok(Math.abs(eggTilt(t, n)) < 0.13, '둥지 밖으로 넘어지지 않음');
});
test('🐣 깨고 나오는 장면은 흔들 → 조용 → 빛 → 빼꼼 → 날아 나옴 → 껍데기 녹음 순서', () => { const v = ['hush', 'shake', 'pop', 'out', 'melt', 'end'].map((k) => HATCH[k]); assert.deepEqual(v, [...v].sort((a, b) => a - b)); assert.ok(HATCH.out - HATCH.pop > 2, '빼꼼 내다보는 시간'); });
test('🥚 알·둥지 그림이 있다', () => { for (const f of ['ice-egg', 'egg-stages', 'snow-nest', 'snow-nest-front']) assert.ok(existsSync(new URL(`../public/assets/props/${f}.webp`, import.meta.url)), f); });
