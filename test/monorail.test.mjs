// 🚝 모노레일 열차 길: 선로 모양마다 열차가 끊기지 않고 움직이는지 (화면 public/scene.js 의 계산)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRailNet, buildRailNets, railLines, railStraight, stationSlide, trainCars, railRiseOn, flattenRailBends } from '../public/scene.js';
import { Game, MONORAIL } from '../src/game.js';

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

test('🚝 지붕 넘기 경사로가 꺾이는 칸: 맞닿은 칸끼리 높이가 끊기지 않음 (#39)', () => {
  // 꺾임 칸은 평평하게(제 높이), 곧은 칸은 끝에서 이웃 높이에 맞춰 오르내림
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const uturn = R([[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1]]); // 좁은 U자: 꺾임 칸끼리 바로 붙음
  for (const [name, r] of Object.entries({ ...SHAPES, uturn })) {
    const keys = Object.keys(r), rise = {};
    keys.forEach((k, n) => { rise[k] = (n * 7) % 20; }); // 칸마다 다른 높이
    flattenRailBends(r, rise);
    for (const k of keys) {
      const [i, j] = k.split(',').map(Number);
      for (const [a, b] of D) {
        if (!r[`${i + a},${j + b}`]) continue;
        // 두 칸이 맞닿은 변 바로 안쪽에서 잰 높이가 양쪽에서 같아야 함
        const e = 0.001, mine = railRiseOn(r, rise, i + 0.5 + a * (0.5 - e), j + 0.5 + b * (0.5 - e)), theirs = railRiseOn(r, rise, i + a + 0.5 - a * (0.5 - e), j + b + 0.5 - b * (0.5 - e));
        assert.ok(Math.abs(mine - theirs) < 0.1, `${name} ${k}→${i + a},${j + b}: ${mine.toFixed(2)} vs ${theirs.toFixed(2)}`);
      }
    }
  }
  // 이슈 모양: 곧은 칸(11) → 꺾임(3): 곧은 칸 끝이 꺾임 높이로 내려와 만남
  const L = R([[0, 0], [1, 0], [1, 1]]), h = { '0,0': 11, '1,0': 3, '1,1': 0 };
  assert.equal(railRiseOn(L, h, 0.5, 0.5), 11, '곧은 칸 가운데는 제 높이');
  assert.ok(Math.abs(railRiseOn(L, h, 0.999, 0.5) - 3) < 0.1, '꺾임과 닿는 끝은 꺾임 높이');
  assert.equal(railRiseOn(L, h, 1.3, 0.6), 3, '꺾임 칸은 평평');
});

const at = (r, ...keys) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, 2])) }); // 🚉 정류장 = 2
const shift = (r, d) => Object.fromEntries(Object.keys(r).map((k) => { const [i, j] = k.split(',').map(Number); return [`${i + d},${j}`, r[k]]; }));

test('🚉 노선마다 열차 한 대: 정류장이 있는 노선 모두 + 정류장 없는 노선 중 가장 긴 하나', () => {
  const far = shift(SHAPES.line, 20), both = { ...SHAPES.ring, ...far };
  assert.equal(buildRailNets(both).length, 1);
  assert.deepEqual(railLines(both).map((l) => [l.tiles.length, l.runs]), [[8, true], [5, false]]);
  const nets = buildRailNets({ ...SHAPES.ring, ...at(far, '22,0') });
  assert.deepEqual(nets.map((n) => n.loop), [true, false]);
  const three = { ...both, ...shift(SHAPES.two, 40) }, runs = (r) => railLines(r).map((l) => l.runs);
  assert.deepEqual(runs(three), [true, false, false]);
  assert.deepEqual(runs(at(three, '1,0')), [true, true, false], '가장 긴 노선에 세워도 열차가 한 대 늘어남');
  assert.deepEqual(runs(at(three, '40,0')), [true, false, true]);
  assert.deepEqual(runs(at(three, '1,0', '22,0', '40,0')), [true, true, true]);
  assert.equal(buildRailNets({ ...both, '40,0': 1 }).length, 1, '한 칸짜리는 노선이 아님');
  for (let t = 0; t < 60; t += 0.5) assert.ok(trainCars(nets[1], t).cars.every((c) => c.i >= 20 && c.i <= 25), '두 번째 열차는 제 노선에서만');
});

test('🚉 열차는 정류장마다 가운데를 맞춰 섰다 가고, 순간이동하지 않음', () => {
  const long = R([...Array(12).keys()].map((i) => [i, 0]));
  for (const [name, r, stop] of [['고리', at(SHAPES.ring, '1,0'), [1.5, 0.5]], ['긴 줄', at(long, '6,0'), [6.5, 0.5]], ['사탕', at(SHAPES.lollipop, '1,2'), [1.5, 2.5]], ['끝 칸', at(long, '0,0'), null], ['두 곳', at(long, '4,0', '7,0'), [4.5, 0.5]]]) {
    const net = buildRailNets(r)[0];
    let prev = null, still = 0, best = 0;
    for (let t = 0; t < net.cycle * 2; t += 0.05) {
      const T = trainCars(net, t);
      if (prev) assert.ok(Math.hypot(T.mid.i - prev.i, T.mid.j - prev.j) < 0.15, `${name} t=${t.toFixed(2)}`);
      if (stop && Math.hypot(T.mid.i - stop[0], T.mid.j - stop[1]) < 0.02) { still += 0.05; best = Math.max(best, still); } else still = 0;
      prev = T.mid;
    }
    if (stop) assert.ok(best >= 2.8, `${name}: ${best.toFixed(2)}초 섬`);
  }
  assert.equal(buildRailNet(SHAPES.ring).runs, null, '정류장 없는 고리는 안 서고 돎');
});

test('🚉 정류장 세우기: 열차가 있어야 하고 곧은 선로에만 · 선로 붓이 지나가도 그대로 · 지우면 반값 · 되돌리기', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-rail-')), 'save.json')), s = g.state, put = (i, j, v) => g.act({ type: 'paintRail', tiles: [[i, j, v]] });
  Object.defineProperty(g, 'level', { get: () => MONORAIL.level });
  s.coins = 100e6;
  g.act({ type: 'paintRail', tiles: [[20, 20, 1], [21, 20, 1], [22, 20, 1], [22, 21, 1]] });
  assert.equal(put(21, 20, 2).ok, false, '열차부터');
  s.train = true;
  assert.equal(put(22, 20, 2).ok, false, '꺾인 칸'); assert.equal(put(30, 30, 2).ok, false, '선로가 없는 칸');
  const c0 = s.coins;
  assert.ok(put(21, 20, 2).ok); assert.equal(s.rails['21,20'], 2); assert.equal(c0 - s.coins, MONORAIL.station);
  put(21, 20, 1); assert.equal(s.rails['21,20'], 2, '선로 붓은 정류장을 안 지움'); assert.equal(c0 - s.coins, MONORAIL.station);
  put(21, 20, null); assert.equal(s.rails['21,20'], undefined); assert.equal(c0 - s.coins, MONORAIL.station / 2 - MONORAIL.tile / 2);
  g.act({ type: 'undoPaint' }); assert.equal(s.rails['21,20'], 2); g.act({ type: 'undoPaint' }); assert.equal(s.rails['21,20'], 1); assert.equal(s.coins, c0);
  s.coins = MONORAIL.station - 1; assert.equal(put(21, 20, 2).ok, false); s.coins = 1e9;
  for (let n = 0; n <= MONORAIL.stations; n++) g.act({ type: 'paintRail', tiles: [[2 + n * 3, 40, 1], [3 + n * 3, 40, 1]] });
  const done = [...Array(MONORAIL.stations + 1).keys()].map((n) => put(2 + n * 3, 40, 2).ok);
  assert.deepEqual([done.filter(Boolean).length, done.at(-1)], [MONORAIL.stations, false]);
  for (const r of Object.values(SHAPES)) for (const k of Object.keys(r)) { const [i, j] = k.split(',').map(Number); assert.equal(typeof railStraight(r, i, j), 'boolean'); }
});

test('🚉 정류장 옮기기는 공짜, 치우면 반값을 돌려받고 선로는 남음 · 둘 다 되돌리기', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-rail-')), 'save.json')), s = g.state;
  Object.defineProperty(g, 'level', { get: () => MONORAIL.level });
  s.coins = 100e6; s.train = true;
  g.act({ type: 'paintRail', tiles: [[20, 20, 1], [21, 20, 1], [22, 20, 1], [22, 21, 1]] }); g.act({ type: 'paintRail', tiles: [[20, 20, 2]] });
  const c0 = s.coins, move = (from, to) => g.act({ type: 'moveStation', from, to }).ok;
  assert.equal(move('20,20', '22,20'), false, '꺾인 칸'); assert.equal(move('20,20', '9,9'), false, '선로가 없는 칸'); assert.equal(move('21,20', '20,20'), false, '정류장이 아닌 칸'); assert.equal(move('9,9'), false);
  assert.ok(move('20,20', '21,20')); assert.deepEqual([s.rails['20,20'], s.rails['21,20'], s.coins], [1, 2, c0]);
  g.act({ type: 'undoPaint' }); assert.deepEqual([s.rails['20,20'], s.rails['21,20'], s.coins], [2, 1, c0]);
  assert.ok(move('20,20')); assert.deepEqual([s.rails['20,20'], s.coins], [1, c0 + MONORAIL.station / 2]);
  g.act({ type: 'undoPaint' }); assert.deepEqual([s.rails['20,20'], s.coins], [2, c0]);
});

test('🚉 승강장은 뒤쪽으로 굽은 선로를 비켜 서고, 열차도 그 앞에 섬', () => {
  const U = R([[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1]]); // (0,1) 에서 뒤(0,0)로 굽음
  assert.deepEqual([stationSlide(U, 1, 1), stationSlide(U, 2, 1)], [0.3, 0]);
  assert.equal(stationSlide(R([[0, 0], [0, 1], [1, 1], [2, 1], [2, 0]]), 1, 1), null, '양쪽 다 굽으면 자리가 없음');
  assert.deepEqual([stationSlide(SHAPES.line, 0, 0), stationSlide(SHAPES.line, 2, 0), stationSlide(SHAPES.line, 4, 0)], [0.3, 0, -0.3], '선로 끝에선 선로가 있는 쪽으로');
  const net = buildRailNets(at(U, '1,1'))[0], stop = [1.8, 1.5];
  let still = 0, best = 0;
  for (let t = 0; t < net.cycle * 2; t += 0.05) { const T = trainCars(net, t); if (Math.hypot(T.mid.i - stop[0], T.mid.j - stop[1]) < 0.02) best = Math.max(best, still += 0.05); else still = 0; }
  assert.ok(best >= 2.8, `${best.toFixed(2)}초 섬`);
});
