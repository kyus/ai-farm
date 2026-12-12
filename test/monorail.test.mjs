// 🚝 모노레일 열차 길: 선로 모양마다 열차가 끊기지 않고 움직이는지 (화면 public/scene.js 의 계산)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRailNet, trainCars } from '../public/scene.js';

const R = (list) => Object.fromEntries(list.map(([i, j]) => [`${i},${j}`, 1]));
const ring = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
const SHAPES = {
  line: R([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]),
  ring: R(ring),
  lollipop: R([...ring, [-1, 0], [-2, 0], [-3, 0]]),
  tee: R([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2], [2, 3]]),
  two: R([[0, 0], [1, 0]]),
};

test('🚝 열차 길: 고리는 계속 돌고, 끝이 막히면 되돌아옴 · 어떤 모양에서도 순간이동 없음 · 모든 칸을 지남', () => {
  assert.equal(buildRailNet(R([[0, 0]])), null, '한 칸은 못 달림');
  assert.equal(buildRailNet({}), null);
  assert.equal(buildRailNet(SHAPES.ring).loop, true);
  assert.equal(buildRailNet(SHAPES.line).loop, false);
  assert.equal(buildRailNet(SHAPES.two).cars, 1, '짧으면 칸 수를 줄임');
  for (const [name, r] of Object.entries(SHAPES)) {
    const net = buildRailNet(r), seen = new Set();
    let prev = null;
    for (let t = 0; t < 300; t += 0.05) {
      const T = trainCars(net, t);
      for (const c of T.cars) {
        assert.ok(Number.isFinite(c.i) && Number.isFinite(c.j) && Math.abs(Math.hypot(c.ui, c.uj) - 1) < 1e-6, name);
        seen.add(`${Math.floor(c.i)},${Math.floor(c.j)}`);
      }
      if (prev) assert.ok(Math.hypot(T.mid.i - prev.i, T.mid.j - prev.j) < 0.15, `${name} t=${t.toFixed(2)}`);
      prev = T.mid;
    }
    for (const k of Object.keys(r)) assert.ok(seen.has(k), `${name}: ${k} 칸도 지나감`);
  }
});

test('🚝 열차 길: 떨어진 선로 덩어리 중 가장 큰 것만 · 큰 선로망도 빨리 계산', () => {
  const net = buildRailNet({ ...SHAPES.ring, '10,10': 1, '11,10': 1 });
  assert.equal(net.loop, true);
  const big = {};
  for (let i = 0; i < 40; i++) for (let j = 0; j < 15; j++) if (i % 4 === 0 || j === 0 || j === 14) big[`${i},${j}`] = 1; // 갈림길이 많은 격자
  const t0 = performance.now();
  const g = buildRailNet(big);
  assert.ok(g && performance.now() - t0 < 300, `${Math.round(performance.now() - t0)}ms`);
});
