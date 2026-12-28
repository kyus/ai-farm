// 🍄 이끼 숲: 숲의 심장 1층을 이기면 열리는 땅 — 열리는 때 · 깔리는 바닥 · 땅에 딸린 물 · 여기 사는 펫의 힘
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, footOf } from '../src/game.js';
import { visitView } from '../src/village.js';
import { MOSS, MOSS_GLADES, MOSS_GIANTS, MOSS_GATE, FRONTIER, mossGround, inMossLand, mossOpenAt } from '../public/frontier.js';
import { HEART_GATE, mossPower, petStats } from '../public/expedition.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-moss-')), 'save.json'));
const wide = (g) => { g.state.frontier = Object.fromEntries(FRONTIER.map((z) => [z.id, { open: true }])); return g; }; // 개척지를 모두 넓힌 농장
const withGate = (f) => { HEART_GATE.open = true; try { return f(); } finally { HEART_GATE.open = false; } };
const ij = (k) => k.split(',').map(Number), near = (k) => { const [i, j] = ij(k); return [`${i + 1},${j}`, `${i - 1},${j}`, `${i},${j + 1}`, `${i},${j - 1}`]; };
const pieces = (set) => { const left = new Set(set); let n = 0; while (left.size) { n++; const q = [left.values().next().value]; left.delete(q[0]); while (q.length) for (const k of near(q.pop())) if (left.delete(k)) q.push(k); } return n; };

test('🍄 닫혀 있을 땐 어디에도 없음: 팻말·열린 땅 목록·바닥', () => {
  const g = newGame(); g.state.expHeart = 3; g.finishFrontier();
  assert.equal(HEART_GATE.open, false); assert.ok(!g.state.frontier?.moss, '문이 닫힌 농장은 층을 이겼어도 안 열림');
  assert.ok(!FRONTIER.some((z) => z.id === 'moss') && !g.view().frontier.some((z) => z.id === 'moss') && !g.view().frontierOpen.includes('moss'));
  assert.equal(g.startFrontier('moss').ok, false); assert.ok(!Object.keys(g.state.ground).some((k) => inMossLand(...ij(k))));
});

test('🍄 땅 모양: 개울은 연못까지 하나로, 오솔길은 다리를 건너 심장 나무 앞까지 이어짐', () => {
  const G = mossGround(), T = MOSS.tree, foot = new Set(); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) foot.add(`${T.i + a},${T.j + b}`);
  assert.equal(pieces(G.water), 1); assert.equal(pieces(new Set([...G.trail, ...Object.keys(G.bridges)])), 1);
  for (const k of Object.keys(G.bridges)) assert.ok(G.water.has(k), '다리는 물 위에');
  for (const k of [...G.water, ...G.trail]) { assert.ok(inMossLand(...ij(k)), k); assert.ok(!foot.has(k), '나무 자리는 비움'); }
  assert.ok([...G.trail].some((k) => { const [i, j] = ij(k); return j === T.j + 4 && i >= T.i && i < T.i + 4; }), '왼쪽 앞을 보는 문 앞까지');
  for (const [i, j, r] of MOSS_GLADES) assert.ok(mossOpenAt(i, j) && r > 3);
});

test('🍄 1층을 처음 이기면 열림: 빈 칸에만 깔고, 이미 놓은 것은 그대로, 코인은 안 듦', () => withGate(() => {
  const g = wide(newGame()), s = g.state, G = mossGround(), [w0, w1] = G.water, [t0] = G.trail; s.coins = 777;
  s.ground[w0] = 'stone'; s.decor.push({ id: 'barrel', uid: 7001, i: ij(w1)[0], j: ij(w1)[1] }); const water = g.waterTiles, tiles = g.streamTiles, cost = g.waterTileCost(), ver = s.groundVer || 0;
  const won = g.heartPrize({ floor: 1 }); assert.equal(won.land, true); assert.equal(g.heartPrize({ floor: 2 }).land, undefined, '한 번만');
  assert.equal(s.ground[w0], 'stone'); assert.equal(s.ground[w1], undefined); assert.equal(s.ground[t0], 'mulch'); assert.equal(Object.values(s.ground).filter((v) => v === 'water').length, water + G.water.size - 2);
  assert.ok(s.groundVer > ver); assert.equal(s.coins, 777); for (const [k, v] of Object.entries(G.bridges)) assert.equal(s.bridges[k], v);
  assert.equal(g.streamTiles, tiles, '💧 보너스는 그대로'); assert.equal(g.waterTileCost(), cost, '물길 값도 그대로');
  const d = s.decor.filter((x) => x.id === 'heart-tree'); assert.equal(d.length, 1); assert.deepEqual([d[0].i, d[0].j], [MOSS.tree.i, MOSS.tree.j]); assert.equal(footOf('heart-tree'), 4);
  const v = g.view(); assert.ok(v.frontierOpen.includes('moss')); assert.ok(visitView(v).frontierOpen.includes('moss'), '구경 화면도'); assert.equal(v.frontier.length, FRONTIER.length);
}));

test('🍄 땅이 생기기 전에 1층을 이긴 농장도 다음 때에 열림 · 심장 나무는 상점에 안 나옴', () => withGate(() => {
  const g = wide(newGame()); g.finishFrontier(); assert.ok(!g.state.frontier.moss); g.state.expHeart = 1; g.finishFrontier(); assert.ok(g.state.frontier.moss.open);
  const D = DECOR.find((d) => d.id === 'heart-tree'); assert.ok(D.cost === null && D.merchant && D.noTrade && D.max === 1); assert.equal(g.act({ type: 'buyDecor', id: 'heart-tree' }).ok, false);
}));

test('🍄 숲의 물은 땅에 딸린 것: 지워도 무료 칸이 안 생기고 다시 거저 냄 (딴 데로 옮겨 쓰지 못함)', () => withGate(() => {
  const g = wide(newGame()), s = g.state; s.coins = 0; s.waterFree = 0; g.heartPrize({ floor: 1 }); const [k] = [...mossGround().water].filter((q) => s.ground[q] === 'water' && !s.bridges[q]), [i, j] = ij(k), cost = g.waterTileCost();
  assert.ok(g.paintGround([[i, j, null]]).ok); assert.equal(s.ground[k], undefined); assert.equal(s.waterFree, 0); assert.equal(g.waterTileCost(), cost);
  assert.ok(!g.paintGround([[i, j, 'water']]).poor); assert.equal(s.ground[k], 'water'); assert.equal(s.coins, 0); g.undoPaint(); assert.equal(s.ground[k], undefined); g.undoPaint(); assert.equal(s.ground[k], 'water'); assert.equal(s.waterFree, 0);
  const own = [100, -100]; assert.equal(g.paintGround([[...own, 'water']]).poor, true, '딸린 물이 아닌 칸은 제값');
}));

test('🍄 여기 집을 둔 펫: 체력·힘 +3%, 이긴 층이 두 배가 될 때마다 +1%p (끝없이) · 재주는 그대로 · 밖에 살면 없음', () => withGate(() => {
  for (const [f, p] of [[0, 0], [1, 0.03], [2, 0.04], [4, 0.05], [8, 0.06], [16, 0.07], [32, 0.08], [1024, 0.13]]) assert.ok(Math.abs(mossPower(f) - p) < 1e-9, `${f}층`);
  const g = wide(newGame()), s = g.state, [i, j] = MOSS_GLADES[1].map(Math.round); s.decor.push({ id: 'bear-den', uid: 8800, i, j }, { id: 'doghouse-corgi', uid: 8801, i: 30, j: 30 }); s.pets[8800] = { love: 150 }; s.pets[8801] = { love: 150 };
  assert.equal(g.view().expedition.land, undefined, '땅이 없으면 집을 놓을 때 알릴 것도 없음');
  const get = () => Object.fromEntries(g.expRoster().map((p) => [p.uid, p])), before = get(); assert.equal(before[8800].land, 0);
  s.expHeart = 8; g.finishFrontier(); const now = get(), b = now[8800], base = petStats(b.pet, b.lv, b.plus, b.grow); assert.ok(Math.abs(b.land - 0.06) < 1e-9); assert.ok(Math.abs(g.view().expedition.land - 0.06) < 1e-9, '집을 놓기 전에도 얼마나 오르는지 보임');
  assert.ok(Math.abs(b.hp - base.hp * 1.06) <= 1 && Math.abs(b.atk - base.atk * 1.06) <= 1 && b.hp > base.hp); assert.equal(b.agi, base.agi); assert.ok(b.power > before[8800].power); assert.deepEqual(now[8801], before[8801]);
}));

test('🍄 지도에 그린 큰 버섯과 돌문: 버섯은 길·물·나무를 피해 땅 안에, 돌문은 오솔길 위에', () => {
  const G = mossGround(), far = (i, j, set) => Math.min(...[...set].map((k) => { const [a, b] = ij(k); return Math.hypot(a + .5 - i, b + .5 - j); }));
  for (const [i, j, kind] of MOSS_GIANTS) {
    const x = 214 + (i - j) * 16, y = -88 + (i + j) * 8;
    assert.ok(['teal', 'purple', 'family'].includes(kind) && x > 940 && x < 2740 && y > -440 && y < 520, `${i},${j} 땅 안`);
    assert.ok(far(i, j, G.trail) > 3 && far(i, j, G.water) > 3, `${i},${j} 길과 물에서 떨어짐`);
    assert.ok(Math.hypot(i - MOSS.tree.i - 2, j - MOSS.tree.j - 2) > 8, '심장 나무를 가리지 않음');
  }
  assert.ok(G.trail.has(MOSS_GATE.join(',')));
  for (const f of ['moss-giant-teal', 'moss-giant-purple', 'moss-giant-family', 'moss-gate']) assert.ok(fs.existsSync(`public/assets/props/${f}.webp`), f);
});

test('🍄 개척지를 모두 넓힌 농장에서만 열림: 먼저 이겼으면 기다렸다가, 마지막 안개가 걷힌 뒤에 열림', () => withGate(() => {
  const g = newGame(), s = g.state, need = () => g.view().expedition.landNeed; s.expPieces = 16; assert.deepEqual(need(), FRONTIER.map((z) => z.name));
  s.frontier = { lake: { open: true, done: 1 } }; assert.deepEqual(need(), ['햇살 들판']);
  assert.equal(g.heartPrize({ floor: 1 }).land, 'wait'); assert.ok(!s.frontier.moss); assert.ok(!s.decor.some((d) => d.id === 'heart-tree')); assert.equal(g.heartPrize({ floor: 2 }).land, 'wait'); g.finishFrontier(); assert.ok(!s.frontier.moss);
  const now = Date.now(); s.frontier.meadow = { start: now - 9, done: now }; g.finishFrontier(now); assert.ok(s.frontier.meadow.open && !s.frontier.moss, '들판의 안개가 걷히는 것부터'); g.finishFrontier(now + 5000); assert.ok(!s.frontier.moss);
  g.finishFrontier(now + 9000); assert.ok(s.frontier.moss.open); assert.equal(need(), undefined); assert.ok(s.decor.some((d) => d.id === 'heart-tree'));
}));
