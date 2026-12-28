import test from 'node:test'; import assert from 'node:assert/strict';
import { growTones, growSpots, legendGrow, growOf, LAP_S } from '../public/legend-glow.js'; import { EXP_GROW, LEGENDS } from '../public/expedition.js'; import { visitView } from '../src/village.js';
test('🔥 빛깔: 아홉 개까지 하나씩 켜지고, 다음 바퀴부터 하나씩 더 높은 빛깔로 · 마지막은 무지개', () => {
  const N = EXP_GROW.round; assert.deepEqual(growTones(0), []); assert.deepEqual(growTones(undefined), []); assert.deepEqual(growTones(3), [0, 0, 0]); assert.deepEqual(growTones(N), Array(N).fill(0)); assert.deepEqual(growTones(N + 2), [1, 1, ...Array(N - 2).fill(0)]);
  for (let n = 1; n < 80; n++) { const T = growTones(n); assert.equal(T.length, Math.min(n, N)); assert.ok(T.every((q) => q >= 0 && q <= 4)); } assert.deepEqual(growTones(500), Array(N).fill(4));
});
test('🔥 자리: 모은 만큼 서로 겹치지 않게 · 여우불은 뒤쪽 위로', () => {
  for (const L of LEGENDS) for (const n of [1, 4, 9, 20]) { const S = growSpots(L.grow.id, n, 3.3); assert.equal(S.length, Math.min(9, n)); for (const a of S) { assert.ok(Math.hypot(a.x, a.y) < 1.2); for (const b of S) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.25); } }
  assert.ok(growSpots('fox-fire', 1, 0)[0].y < -0.8); assert.equal(growOf('gumiho'), 'fox-fire'); assert.equal(growOf('fox'), undefined); assert.equal(legendGrow('dragon').id, 'snow-scale');
});
test('🔥 한 바퀴: 제자리에서 떠나 제자리로 · 앞으로 나온 불은 얼굴 아래로 · 한데 뭉치지 않음 · 평소엔 모두 몸 뒤에', () => {
  for (const n of [1, 5, 9, 30]) {
    const at = (lap) => growSpots('fox-fire', n, 2, lap), near = (a, b) => a.every((s, k) => Math.hypot(s.x - b[k].x, s.y - b[k].y) < 1e-6); assert.ok(near(at(0), at(-1))); assert.ok(near(at(LAP_S), at(-1))); assert.ok(at(-1).every((s) => !s.front)); let front = 0;
    for (let u = 0; u < LAP_S; u += .03) { const S = at(u); for (const s of S) { assert.ok(Math.hypot(s.x, s.y) < 1.25); if (s.front) { front++; if (Math.abs(s.x) < .5) assert.ok(s.y > .4, `${s.y}`); } } if (S.length > 4) assert.ok(Math.max(...S.map((s) => s.x)) - Math.min(...S.map((s) => s.x)) > .7, `${n} ${u}`); } assert.ok(front > 0);
  }
});
test('❄️ 눈꽃 비늘: 앞뒤로 돌아도 서로 떨어져 있고 · 몸 앞을 지날 땐 발치로 · 뒤에선 더 작고 옅게', () => {
  for (const n of [2, 5, 9, 31]) for (let t = 0; t < 30; t += .25) { const S = growSpots('snow-scale', n, t); for (const a of S) { assert.ok(Math.hypot(a.x, a.y) < 1.2); if (a.front && Math.abs(a.x) < .45) assert.ok(a.y > .5, `${n} ${t} ${a.y}`); assert.ok(a.sq > .5 && a.al > .7); for (const b of S) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > .22, `${n} ${t}`); } if (S.length > 4) assert.ok(S.some((s) => s.front) && S.some((s) => !s.front)); }
});
test('🏘️ 구경 온 이웃에게도 모은 불빛이 보임', () => { assert.deepEqual(visitView({ pets: { 5: { hearts: 3, name: null, grow: 4, love: 99 } } }).pets[5], { hearts: 3, name: null, grow: 4 }); });
