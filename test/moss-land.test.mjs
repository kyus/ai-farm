// 🍄 이끼 숲: 숲의 심장 1층을 이기면 열리는 땅 — 열리는 때 · 깔리는 바닥 · 땅에 딸린 물 · 여기 사는 펫의 힘
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, footOf } from '../src/game.js';
import { visitView } from '../src/village.js';
import { MOSS, MOSS_GLADES, MOSS_GIANTS, MOSS_GATE, FRONTIER, mossGround, inMossLand, mossOpenAt } from '../public/frontier.js';
import { HEART_GATE, HEART_STAR, SPIRIT_NEED, mossPower, petStats } from '../public/expedition.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-moss-')), 'save.json'));
const wide = (g) => { g.state.frontier = Object.fromEntries(FRONTIER.map((z) => [z.id, { open: true }])); return g; }; // 개척지를 모두 넓힌 농장
const shut = (f) => { HEART_GATE.open = false; try { return f(); } finally { HEART_GATE.open = true; } };
const ij = (k) => k.split(',').map(Number), near = (k) => { const [i, j] = ij(k); return [`${i + 1},${j}`, `${i - 1},${j}`, `${i},${j + 1}`, `${i},${j - 1}`]; };
const pieces = (set) => { const left = new Set(set); let n = 0; while (left.size) { n++; const q = [left.values().next().value]; left.delete(q[0]); while (q.length) for (const k of near(q.pop())) if (left.delete(k)) q.push(k); } return n; };

test('🍄 문을 닫으면 어디에도 없음: 팻말·열린 땅 목록·바닥', () => shut(() => {
  const g = newGame(); g.state.expHeart = 3; g.finishFrontier();
  assert.ok(!g.state.frontier?.moss, '문이 닫힌 농장은 층을 이겼어도 안 열림');
  assert.ok(!FRONTIER.some((z) => z.id === 'moss') && !g.view().frontier.some((z) => z.id === 'moss') && !g.view().frontierOpen.includes('moss'));
  assert.equal(g.startFrontier('moss').ok, false); assert.ok(!Object.keys(g.state.ground).some((k) => inMossLand(...ij(k))));
}));

test('🍄 땅 모양: 개울은 연못까지 하나로, 오솔길은 다리를 건너 심장 나무 앞까지 이어짐', () => {
  const G = mossGround(), T = MOSS.tree, foot = new Set(); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) foot.add(`${T.i + a},${T.j + b}`);
  assert.equal(pieces(G.water), 1); assert.equal(pieces(new Set([...G.trail, ...Object.keys(G.bridges)])), 1);
  for (const k of Object.keys(G.bridges)) assert.ok(G.water.has(k), '다리는 물 위에');
  for (const k of [...G.water, ...G.trail]) { assert.ok(inMossLand(...ij(k)), k); assert.ok(!foot.has(k), '나무 자리는 비움'); }
  assert.ok([...G.trail].some((k) => { const [i, j] = ij(k); return j === T.j + 4 && i >= T.i && i < T.i + 4; }), '왼쪽 앞을 보는 문 앞까지');
  for (const [i, j, r] of MOSS_GLADES) assert.ok(mossOpenAt(i, j) && r > 3);
});

test('🍄 1층을 처음 이기면 열림: 빈 칸에만 깔고, 이미 놓은 것은 그대로, 코인은 안 듦', () => {
  const g = wide(newGame()), s = g.state, G = mossGround(), [w0, w1] = G.water, [t0] = G.trail; s.coins = 777;
  s.ground[w0] = 'stone'; s.decor.push({ id: 'barrel', uid: 7001, i: ij(w1)[0], j: ij(w1)[1] }); const water = g.waterTiles, tiles = g.streamTiles, cost = g.waterTileCost(), ver = s.groundVer || 0;
  const won = g.heartPrize({ floor: 1 }); assert.equal(won.land, true); assert.equal(g.heartPrize({ floor: 2 }).land, undefined, '한 번만');
  assert.equal(s.ground[w0], 'stone'); assert.equal(s.ground[w1], undefined); assert.equal(s.ground[t0], 'mulch'); assert.equal(Object.values(s.ground).filter((v) => v === 'water').length, water + G.water.size - 2);
  assert.ok(s.groundVer > ver); assert.equal(s.coins, 777); for (const [k, v] of Object.entries(G.bridges)) assert.equal(s.bridges[k], v);
  assert.equal(g.streamTiles, tiles, '💧 보너스는 그대로'); assert.equal(g.waterTileCost(), cost, '물길 값도 그대로');
  const d = s.decor.filter((x) => x.id === 'heart-tree'); assert.equal(d.length, 1); assert.deepEqual([d[0].i, d[0].j], [MOSS.tree.i, MOSS.tree.j]); assert.equal(footOf('heart-tree'), 4);
  const v = g.view(); assert.ok(v.frontierOpen.includes('moss')); assert.ok(visitView(v).frontierOpen.includes('moss'), '구경 화면도'); assert.equal(v.frontier.length, FRONTIER.length);
});

test('🍄 심장 나무는 상점에 안 나옴', () => {
  const g = wide(newGame());
  const D = DECOR.find((d) => d.id === 'heart-tree'); assert.ok(D.cost === null && D.merchant && D.noTrade && D.max === 1); assert.equal(g.act({ type: 'buyDecor', id: 'heart-tree' }).ok, false);
});

test('🍄 숲에 원래 있던 물은 풍경, 메우면 보통 땅: 돌려받는 것 없음 · 새로 내면 농장 물길과 같은 값과 보너스 · 되돌리면 원래대로', () => {
  const g = wide(newGame()), s = g.state; s.coins = 0; s.waterFree = 0; g.heartPrize({ floor: 1 }); const [k] = [...mossGround().water].filter((q) => s.ground[q] === 'water' && !s.bridges[q]), [i, j] = ij(k), cost = g.waterTileCost(), base = g.streamTiles;
  assert.ok(g.paintGround([[i, j, null]]).ok); assert.equal(s.ground[k], undefined); assert.equal(s.waterFree, 0, '메워도 무료 칸은 없음'); assert.equal(g.waterTileCost(), cost); assert.equal(g.streamTiles, base); assert.ok(g.view().mossDry[k]);
  assert.equal(g.paintGround([[i, j, 'water']]).poor, true, '되살리려면 코인'); assert.equal(s.ground[k], undefined);
  s.coins = cost + 5; assert.ok(!g.paintGround([[i, j, 'water']]).poor); assert.equal(s.coins, 5); assert.equal(g.streamTiles, base + 1, '내가 낸 물길이라 보너스');
  g.paintGround([[i, j, 'stone']]); assert.equal(s.waterFree, 1, '내 물길은 덮으면 무료 칸으로'); assert.equal(g.streamTiles, base); g.undoPaint(); assert.equal(g.streamTiles, base + 1); assert.equal(s.waterFree, 0);
  g.undoPaint(); assert.equal(s.ground[k], undefined); assert.equal(s.coins, cost + 5); g.undoPaint(); assert.equal(s.ground[k], 'water'); assert.ok(!s.mossDry[k]); assert.equal(g.streamTiles, base); assert.equal(s.waterFree, 0);
  g.paintGround([[i, j, 'stone']]); assert.equal(s.waterFree, 0, '길로 덮어도 같음'); s.waterFree = 1; s.coins = 0; assert.ok(!g.paintGround([[i, j, 'water']]).poor, '무료 칸이 있으면 그것부터'); assert.equal(s.waterFree, 0);
});

test('🍄 이끼 숲의 백조 보트: 물이 안 어니 겨울에도 다님 (언 물길 쪽으로는 안 나감)', () => {
  const src = fs.readFileSync(new URL('../public/scene.js', import.meta.url), 'utf8'), part = src.slice(src.indexOf('  swanFx(d, draw) {'), src.indexOf('  drawSwanIce('));
  assert.ok(part.includes('const iced = this.dockIced(d);') && !part.includes("season === 'winter'"), '계절이 아니라 그 물이 얼었는지로');
  assert.match(src, /dockIced\(d\) \{[^\n]*this\.iceWet\(h\.a, h\.c\)/); assert.match(src, /swanGo\(a, c\) \{[^\n]*this\.iceWet\(a, c\)/); assert.ok(src.includes('swan?.iced'));
});

test('🍄 숲에 처음 손대기 전에 촌장님이 한마디: 나무는 베면 영영, 물은 메워도 같은 자리에 다시 냄', () => {
  const g = wide(newGame()), s = g.state; g.heartPrize({ floor: 1 }); const [i, j] = [35, -26]; assert.ok(inMossLand(i, j)); assert.ok(g.act({ type: 'clearTrees', tiles: [[i, j]] }).ok); assert.equal(s.cleared[`${i},${j}`], 1);
  g.undoPaint(); assert.equal(s.cleared[`${i},${j}`], 1, '되돌리기로도 안 돌아옴 (그래서 먼저 물어봄)');
  const app = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), paint = app.slice(app.indexOf('function onPaint(tile)'), app.indexOf('function paintTile('));
  assert.ok(paint.indexOf('askAxe(tile, tiles)') > 0 && paint.indexOf('askAxe(tile, tiles)') < paint.indexOf('state.cleared['), '베기 전에 물음'); assert.ok(paint.indexOf("askForest('brook'") > 0 && paint.indexOf("askForest('brook'") < paint.indexOf('paintTile('), '지우기 전에 물음');
});

test('🍄 여기 집을 둔 펫: 체력·힘 +3%, 이긴 층이 두 배가 될 때마다 +1%p (끝없이) · 재주는 그대로 · 밖에 살면 없음', () => {
  for (const [f, p] of [[0, 0], [1, 0.03], [2, 0.04], [4, 0.05], [8, 0.06], [16, 0.07], [32, 0.08], [1024, 0.13]]) assert.ok(Math.abs(mossPower(f) - p) < 1e-9, `${f}층`);
  const g = wide(newGame()), s = g.state, [i, j] = MOSS_GLADES[1].map(Math.round); s.decor.push({ id: 'bear-den', uid: 8800, i, j }, { id: 'doghouse-corgi', uid: 8801, i: 30, j: 30 }); s.pets[8800] = { love: 150 }; s.pets[8801] = { love: 150 };
  assert.equal(g.view().expedition.land, undefined, '땅이 없으면 집을 놓을 때 알릴 것도 없음');
  const get = () => Object.fromEntries(g.expRoster().map((p) => [p.uid, p])), before = get(); assert.equal(before[8800].land, 0);
  s.expHeart = 8; assert.ok(g.openMoss()); const now = get(), b = now[8800], base = petStats(b.pet, b.lv, b.plus, b.grow); assert.ok(Math.abs(b.land - 0.06) < 1e-9); assert.ok(Math.abs(g.view().expedition.land - 0.06) < 1e-9, '집을 놓기 전에도 얼마나 오르는지 보임');
  assert.ok(Math.abs(b.hp - base.hp * 1.06) <= 1 && Math.abs(b.atk - base.atk * 1.06) <= 1 && b.hp > base.hp); assert.equal(b.agi, base.agi); assert.ok(b.power > before[8800].power); assert.deepEqual(now[8801], before[8801]);
});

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

test('🌀 영로: 조각을 다 맞추면 나루의 부탁 → 재료를 하나씩 건네고 개척지를 넓히면 돌문을 받음 → 놓으면 숲의 심장으로', () => {
  const g = newGame(), s = g.state, V = () => g.view().expedition.spirit, X = () => g.view().expedition, got = () => V().list.filter((x) => x.ok).map((x) => x.k); s.dig = { ...s.dig, maps: [{ star: 1, seed: 1, theme: 'moss' }] };
  s.expPieces = 15; assert.equal(V(), undefined); assert.equal(g.act({ type: 'spiritAsk' }).ok, false); s.expPieces = 16; assert.equal(V().stage, 'call'); assert.equal(g.act({ type: 'spiritGive', k: 'stone' }).ok, false, '부탁을 듣기 전');
  assert.ok(g.act({ type: 'spiritAsk' }).ok); assert.equal(g.act({ type: 'spiritAsk' }).ok, false); assert.equal(V().stage, 'gather'); assert.equal(V().list.length, 6); assert.deepEqual(got(), []); assert.deepEqual(V().list.at(-1).left, FRONTIER.map((z) => z.name));
  for (const [k, n] of SPIRIT_NEED) {
    const put = (v) => { if (k === 'stone') g.expBag.stone = v; else s.stock[`prem-${k}`] = v; }; put(n - 1); assert.equal(g.act({ type: 'spiritGive', k }).ok, false, `${k} 모자람`); assert.equal(g.spiritHave(k), n - 1, '모자라면 안 가져감');
    put(n + 7); assert.ok(g.act({ type: 'spiritGive', k }).ok); assert.equal(g.spiritHave(k), 7); assert.equal(g.act({ type: 'spiritGive', k }).ok, false, '두 번 안 받음'); assert.equal(g.spiritHave(k), 7);
  }
  for (const k of ['land', 'x', undefined, '__proto__']) assert.equal(g.act({ type: 'spiritGive', k }).ok, false); assert.equal(g.act({ type: 'spiritDone' }).ok, false, '땅이 남음'); assert.equal(V().stage, 'gather');
  s.frontier = { lake: { open: true, done: 1 } }; assert.deepEqual(V().list.at(-1).left, ['햇살 들판']); s.frontier.meadow = { open: true, done: 1 }; assert.equal(V().stage, 'ready'); assert.ok(!s.inventory['spirit-gate']);
  assert.ok(g.act({ type: 'spiritDone' }).ok); assert.equal(s.inventory['spirit-gate'], 1); assert.equal(g.act({ type: 'spiritDone' }).ok, false, '하나만'); assert.equal(V().stage, 'place'); assert.equal(X().heart, undefined); const r = g.expOpen(HEART_STAR); assert.equal(r.ok, false); assert.match(r.error, /돌문/); assert.equal(s.dig.maps.length, 1, '지도는 그대로');
  let at; for (let i = -10; i < 30 && !at; i++) for (let j = -10; j < 30 && !at; j++) if (g.act({ type: 'placeDecor', id: 'spirit-gate', i, j }).ok) at = [i, j]; assert.ok(at); assert.deepEqual([V(), X().heart], [{ stage: 'open', told: false }, { floor: 1 }]);
  const gate = s.decor.find((d) => d.id === 'spirit-gate'); assert.ok(g.act({ type: 'storeDecor', uid: gate.uid }).ok); assert.equal(V().stage, 'place', '치우면 다시 놓을 차례'); assert.ok(g.act({ type: 'placeDecor', id: 'spirit-gate', i: at[0], j: at[1] }).ok); assert.ok(g.act({ type: 'spiritTold' }).ok); assert.equal(V().told, true);
  assert.ok(g.expOpen(HEART_STAR).ok); assert.ok(g.expClose().ok); assert.equal(s.dig.maps.length, 1);
  assert.equal(g.heartPrize({ floor: 1, party: [{ pet: 'cat', hp: 10 }, { pet: 'dog', hp: 0 }, { pet: 'panda', hp: 3 }] }).land, true); assert.equal(V(), undefined, '부탁은 끝'); assert.deepEqual(X().out, ['cat', 'panda'], '살아서 나온 펫만 걸어 나옴'); assert.ok(s.decor.some((d) => d.id === 'spirit-gate'), '돌문은 남음');
  const again = new Game(g.file); assert.equal(typeof again.state, 'object'); assert.ok(g.act({ type: 'mossSeen' }).ok); assert.equal(X().out, undefined, '끝까지 보면 다시 안 나옴'); assert.equal(g.heartPrize({ floor: 2 }).land, undefined); assert.equal(X().out, undefined); assert.deepEqual(X().heart, { floor: 3 });
});

test('🌳 첫 도전엔 층을 말하지 않음: 화면·기록 어디에도 1층이 없고, 이긴 뒤 2층부터 보임', () => {
  const g = wide(newGame()), s = g.state; s.expPieces = 16; s.decor.push({ id: 'spirit-gate', uid: 8100, i: 40, j: 40 }); s.dig = { ...s.dig, maps: [{ star: 1, seed: 1, theme: 'moss' }, { star: 1, seed: 2, theme: 'moss' }] };
  assert.ok(g.expOpen(HEART_STAR).ok); assert.ok(!s.log.some((x) => /층/.test(JSON.stringify(x)))); assert.ok(g.expClose().ok); s.expHeart = 1; assert.ok(g.expOpen(HEART_STAR).ok); assert.ok(s.log.some((x) => /\{n\}층|2층/.test(JSON.stringify(x))));
  for (const f of ['adventure', 'lobby', 'app', 'scene']) for (const l of fs.readFileSync(`public/${f}.js`, 'utf8').split('\n')) { assert.ok(!/'[^'\n]*1층[^'\n]*'/.test(l), f); if (/'\{n\}층'/.test(l)) assert.match(l, /floorShown|deep|f > 1/, `${f}: 첫 도전에도 층이 보임`); }
});
