// ⛏️ 고대 유적 발굴지 · 유물 도감: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, levelNeed, DIG_EVERY_S, DIG_MAX, DIG_SEASON_FERT } from '../src/game.js';
import { RELICS, RELIC, RELIC_PIECES } from '../public/relics.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-dig-')), 'save.json'));
const WINTER = new Date(2026, 11, 20, 13).getTime();
const withDig = () => { const g = newGame(); g.state.lifetime.coins = (levelNeed(28) + levelNeed(29)) / 2; g.state.decor.push({ id: 'dig-site', uid: 9101, i: 20, j: 20 }); return g; };
const working = (g, on) => { g.state.lastActivity = on ? Date.now() : 0; };

test('⛏️ 발굴지: Lv.28 랜드마크 · 하나만 · 그림 있음', () => {
  const d = DECOR.find((x) => x.id === 'dig-site');
  assert.equal(d.level, 28); assert.equal(d.cat, 'landmark'); assert.equal(d.max, 1); assert.equal(d.foot, 5); // 0.16.0: 3×3 → 4×4 · 0.17.0: → 5×5
  assert.ok(fs.existsSync('public/assets/props/dig-site.webp'));
  for (const id of Object.keys(RELIC)) assert.ok(fs.existsSync(`public/assets/relics/${id}.webp`), id);
});

test('⛏️ 유물: 계절마다 6개 · id 겹치지 않음 · 효과 종류는 넷 중 하나', () => {
  for (const list of Object.values(RELICS)) assert.equal(list.length, 6);
  assert.equal(Object.keys(RELIC).length, 24);
  for (const r of Object.values(RELIC)) assert.ok(['grow', 'gain', 'sell', 'order'].includes(r.fx) && r.v > 0 && r.v <= 0.05, r.id);
});

test('⛏️ Claude 가 일하는 동안만 · 일한 20분마다 조각 하나 · 3개까지 쌓임', () => {
  const g = withDig();
  working(g, false); g.advanceDig(DIG_EVERY_S * 3, true);
  assert.equal(g.state.dig.shards.length, 0, '일 안 하면 안 팜');
  working(g, true); g.advanceDig(DIG_EVERY_S - 1, true);
  assert.equal(g.state.dig.shards.length, 0);
  g.advanceDig(1, true);
  assert.equal(g.state.dig.shards.length, 1);
  g.advanceDig(DIG_EVERY_S * 10, true);
  assert.equal(g.state.dig.shards.length, DIG_MAX, '다 차면 쉼');
  g.state.decor = g.state.decor.filter((x) => x.id !== 'dig-site'); g.advanceDig(1, true);
  assert.equal(g.state.dig.shards.length, 0, '발굴지를 치우면 조각도 묻힘');
});

test('⛏️ 조각 줍기 → 지금 계절 유물을 차례로 맞춤 · 복원하면 효과 · 계절을 다 맞추면 비료, 그 뒤엔 골동품 코인', () => {
  const g = withDig(), list = RELICS.winter, sell0 = g.cropSell('pineapple', WINTER), order0 = g.orderBonus;
  let id = 1;
  const pick = () => { g.state.dig.shards.push({ id }); return g.collectShard(id++, WINTER); };
  for (let k = 1; k < RELIC_PIECES; k++) { const r = pick(); assert.equal(r.relic, list[0].id); assert.equal(r.k, k); assert.equal(r.done, false); }
  const done = pick();
  assert.ok(done.done); assert.equal(g.relicFx[list[0].fx], list[0].v);
  assert.equal(g.collectShard(999, WINTER).ok, false, '없는 조각');
  const fert = g.state.res.fert;
  let last;
  for (let n = 0; n < (list.length - 1) * RELIC_PIECES; n++) last = pick();
  assert.ok(last.seasonDone); assert.equal(g.state.res.fert - fert, DIG_SEASON_FERT);
  assert.ok(g.cropSell('pineapple', WINTER) > sell0, '판매값 유물');
  assert.ok(g.orderBonus > order0, '주문 유물');
  // 골동품: 🪙·☀️·💧·🧪 중 고르게 하나, 같은 값어치
  const seen = new Set();
  for (const [k, roll] of [['coins', 0.99], ['sun', 0.01], ['water', 0.3], ['fert', 0.6]]) {
    const before = k === 'coins' ? g.state.coins : g.state.res[k];
    g.state.dig.shards.push({ id }); const a = g.collectShard(id++, WINTER, () => roll);
    assert.ok(a.antique && a.n > 0); seen.add(a.kind);
    assert.equal((k === 'coins' ? g.state.coins : g.state.res[k]) - before, a.n, a.kind);
  }
  assert.equal(seen.size, 4, '네 가지 다 나옴');
  g.state.dig.shards.push({ id }); const f = g.collectShard(id++, WINTER, () => 0.6), c = g.collectShard((g.state.dig.shards.push({ id }), id++), WINTER, () => 0.99);
  assert.equal(f.n, Math.floor(c.n / 250), '비료도 코인 값어치 그대로 환산'); assert.equal(g.state.dig.antique, 6);
  assert.equal(g.view().dig.fx.order, 0.06);
});

test('⛏️ 0.16.0 업데이트: 놓여 있던 발굴지(3×3)는 보관함으로 — 모은 유물은 그대로', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farm-'));
  const old = JSON.parse(fs.readFileSync('test/fixtures/save-v41.json', 'utf8'));
  old.decor = [...(old.decor || []).filter((d) => d.id !== 'dig-site'), { uid: 99999, id: 'dig-site', i: 30, j: 30 }];
  old.inventory = { ...(old.inventory || {}), 'dig-site': 0 };
  old.dig = { ...(old.dig || {}), got: { ...(old.dig?.got || {}), keep: true } };
  fs.writeFileSync(path.join(dir, 'save.json'), JSON.stringify(old));
  const g = new Game(path.join(dir, 'save.json'));
  assert.ok(!g.state.decor.some((d) => d.id === 'dig-site'));
  assert.equal(g.state.inventory['dig-site'], 1);
  assert.equal(g.state.dig.got.keep, true);
  assert.ok(g.state.log.some((l) => /발굴지가 4×4/.test(l.text)));
});

test('⛏️ 0.17.0 업데이트: 놓여 있던 발굴지(4×4)는 5×5 로 커져 보관함으로 — 모은 유물은 그대로', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farm-'));
  const old = JSON.parse(fs.readFileSync('test/fixtures/save-v42.json', 'utf8'));
  old.decor = [...(old.decor || []).filter((d) => d.id !== 'dig-site'), { uid: 99999, id: 'dig-site', i: 30, j: 30 }];
  old.inventory = { ...(old.inventory || {}), 'dig-site': 0 };
  old.dig = { ...(old.dig || {}), got: { ...(old.dig?.got || {}), keep: true } };
  fs.writeFileSync(path.join(dir, 'save.json'), JSON.stringify(old));
  const g = new Game(path.join(dir, 'save.json'));
  assert.ok(!g.state.decor.some((d) => d.id === 'dig-site'));
  assert.equal(g.state.inventory['dig-site'], 1);
  assert.equal(g.state.dig.got.keep, true);
  assert.ok(g.state.log.some((l) => /발굴지가 거대 석상이 선 5×5/.test(l.text)));
});

test('🌳 0.17.0 업데이트: 놓여 있던 세계수(3×3)는 4×4 로 커져 보관함으로 — 카드·전설 동물은 그대로', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farm-'));
  const old = JSON.parse(fs.readFileSync('test/fixtures/save-v42.json', 'utf8'));
  old.decor = [...(old.decor || []).filter((d) => d.id !== 'world-tree'), { uid: 99998, id: 'world-tree', i: 30, j: 30 }];
  old.inventory = { ...(old.inventory || {}), 'world-tree': 0 };
  old.treeCard = { ...(old.treeCard || {}), pets: ['stag'], draws: 7 };
  fs.writeFileSync(path.join(dir, 'save.json'), JSON.stringify(old));
  const g = new Game(path.join(dir, 'save.json'));
  assert.ok(!g.state.decor.some((d) => d.id === 'world-tree'));
  assert.equal(g.state.inventory['world-tree'], 1);
  assert.deepEqual(g.state.treeCard.pets, ['stag']); assert.equal(g.state.treeCard.draws, 7);
  assert.ok(g.state.log.some((l) => /세계수가 4×4/.test(l.text)));
});

test('🛤️🧱 길과 바닥은 겹침 — 바닥 위에 길, 길 칸에 바닥을 칠해도 둘 다 남음', async () => {
  const { layGround } = await import('../public/grounds.js');
  assert.deepEqual(layGround('checker', null, 'mulch'), { top: 'mulch', under: 'checker' }, '바닥 위에 길');
  assert.deepEqual(layGround('mulch', null, 'checker'), { top: 'mulch', under: 'checker' }, '길 칸에 바닥 → 길 밑으로');
  assert.deepEqual(layGround('mulch', 'checker', 'parquet'), { top: 'mulch', under: 'parquet' }, '밑 바닥만 바뀜');
  assert.deepEqual(layGround('mulch', 'checker', 'cobble'), { top: 'cobble', under: 'checker' }, '길을 다른 길로');
  assert.deepEqual(layGround('path', null, 'stone'), { top: 'path', under: 'stone' }, '흙길 칸에 돌바닥');
  assert.deepEqual(layGround('mulch', 'checker', null), { top: null, under: null }, '지우기는 길·밑 바닥 모두');
  assert.deepEqual(layGround('checker', null, null), { top: null, under: null });
  assert.deepEqual(layGround('mulch', 'checker', 'water'), { top: 'water', under: null }, '물길은 통째로');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), g = new Game(path.join(dir, 'save.json'));
  g.state.levelFloor = 30; // 무늬 바닥·길 붓이 열리게
  assert.ok(g.paintGround([[40, 40, 'mulch']]).ok);
  g.paintGround([[40, 40, 'checker']]);
  assert.equal(g.state.ground['40,40'], 'mulch'); assert.equal(g.state.groundUnder['40,40'], 'checker');
  g.paintGround([[40, 40, null]]);
  assert.ok(!g.state.ground['40,40']); assert.ok(!g.state.groundUnder['40,40']);
});
