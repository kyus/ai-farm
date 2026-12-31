// ⛏️ 고대 유적 발굴지 · 유물 도감: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, levelNeed, DIG_SEASON_FERT, DIG_GOLD_P, DIG_MAP_P, DIG_MAP_SURE, DIG_GILT_P, DIG_GILT_FX, relicStandId, relicGiltId } from '../src/game.js';
import { SITE } from '../src/dig-site.js';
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

test('⛏️ 발굴지를 세우면 흙판이 열리고 삽 12자루 · Claude 가 일하는 동안만 15분마다 한 자루 · 40자루까지', () => {
  const g = withDig(), D = g.state.dig;
  working(g, false); g.advanceDig(SITE.every * 3, true);
  assert.ok(D.site.first, '처음엔 배우는 작은 판'); assert.equal(D.shovel, SITE.start, '일 안 하면 안 모임');
  working(g, true); g.advanceDig(SITE.every - 1, true); assert.equal(D.shovel, SITE.start);
  g.advanceDig(1, true); assert.equal(D.shovel, SITE.start + 1);
  g.advanceDig(SITE.every * 100, true); assert.equal(D.shovel, SITE.max, '다 차면 쉼');
  const site = D.site; g.state.decor = g.state.decor.filter((x) => x.id !== 'dig-site'); D.shovel = 5; g.advanceDig(SITE.every * 3, true);
  assert.equal(D.shovel, 5); assert.equal(D.site, site, '치워도 흙판은 그대로');
});
test('⛏️ 옛 방식으로 모아 둔 것: 찾은 유물·금빛·골동품은 그대로 · 나와 있던 조각과 맞추다 만 조각은 삽으로', () => {
  const g = withDig(), D = g.state.dig; working(g, false); Object.assign(D, { shards: [{ id: 1, at: 0 }, { id: 2, at: 1 }], got: { 'snow-lantern': 5, 'seed-jar': 3 }, gold: { 'snow-lantern': 3 }, antique: 23, acc: 700 });
  g.advanceDig(1, true); assert.deepEqual(D.got, { 'snow-lantern': 5 }); assert.deepEqual(D.gold, { 'snow-lantern': 3 }); assert.equal(D.antique, 23); assert.equal(D.acc, 700); assert.deepEqual(D.shards, []); assert.equal(D.shovel, SITE.start + 5 * SITE.swap);
  g.advanceDig(1, true); assert.equal(D.shovel, SITE.start + 5 * SITE.swap, '한 번만');
});

test('⛏️ 조각 줍기 → 지금 계절의 덜 맞춘 유물 하나에 · 복원하면 효과 · 계절을 다 맞추면 비료, 그 뒤엔 골동품 코인', () => {
  const g = withDig(), list = RELICS.winter, sell0 = g.cropSell('pineapple', WINTER), order0 = g.orderBonus;
  let id = 1;
  const plain = () => 0.5; // 0.5: 금빛·지도 아님, 남은 유물 중 가운데
  const pick = (rand = () => 0.02 + DIG_GOLD_P) => { g.state.dig.shards.push({ id }); return g.collectShard(id++, WINTER, rand); }; // 첫 유물 · 금빛·지도 아님
  for (let k = 1; k < RELIC_PIECES; k++) { const r = pick(); assert.equal(r.relic, list[0].id); assert.equal(r.k, k); assert.equal(r.done, false); assert.equal(r.gold, false); }
  const done = pick();
  assert.ok(done.done); assert.equal(g.relicFx[list[0].fx], list[0].v);
  assert.equal(done.stand, relicStandId(list[0].id), '받침대 소품'); assert.equal(g.state.inventory[relicStandId(list[0].id)], 1);
  const mid = pick(plain); assert.equal(mid.relic, list[3].id, '남은 다섯 중 가운데 (맞춘 유물은 빠짐)');
  assert.equal(g.collectShard(999, WINTER).ok, false, '없는 조각');
  const fert = g.state.res.fert;
  let last;
  for (let n = 0; n < (list.length - 1) * RELIC_PIECES - 1; n++) last = pick();
  assert.equal(list.filter((r) => g.state.inventory[relicStandId(r.id)] === 1).length, list.length, '유물마다 받침대 하나');
  assert.ok(last.seasonDone); assert.equal(g.state.res.fert - fert, DIG_SEASON_FERT);
  assert.ok(g.cropSell('pineapple', WINTER) > sell0, '판매값 유물');
  assert.ok(g.orderBonus > order0, '주문 유물');
  // 골동품: 🪙·☀️·💧·🧪 중 고르게 하나, 같은 값어치 (금빛으로 다 칠한 뒤 — 그 전엔 DIG_GILT_P 로 금빛 조각)
  for (const r of list) g.state.dig.gold[r.id] = RELIC_PIECES;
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
  assert.equal(g.view().dig.fx.order, Math.round(0.06 * DIG_GILT_FX * 1000) / 1000, '금빛 유물은 효과 ×1.5');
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

test('⛏️ 금빛 조각은 두 조각어치 (5를 넘지 않음) · 보물지도는 낮은 확률로 모임', () => {
  const g = withDig(), list = RELICS.winter;
  let id = 1;
  const seq = (...xs) => { let k = 0; return () => xs[k++ % xs.length]; };
  // rand 순서: 지도 → 유물 고르기 → 금빛
  g.state.dig.shards.push({ id }); const a = g.collectShard(id++, WINTER, seq(0.9, 0, DIG_GOLD_P / 2));
  assert.ok(a.gold); assert.equal(a.k, 2); assert.equal(a.map, false);
  g.state.dig.got[list[0].id] = RELIC_PIECES - 1;
  g.state.dig.shards.push({ id }); const b = g.collectShard(id++, WINTER, seq(DIG_MAP_P / 2, 0, DIG_GOLD_P / 2));
  assert.equal(b.k, RELIC_PIECES); assert.ok(b.done && b.map); assert.equal(g.state.dig.maps.length, 1); assert.equal(b.mapStar, g.state.dig.maps[0].star);
  assert.equal(g.view().dig.maps.reduce((a, n) => a + n, 0), 1);
  // 확률: 지도 3%, 금빛 10% 언저리
  assert.ok(DIG_MAP_P > 0 && DIG_MAP_P <= 0.05); assert.ok(DIG_GOLD_P > 0 && DIG_GOLD_P <= 0.2);
});

test('⛏️ 받침대 유물: 24종 꾸미기(상인·교환 안 됨) · 그림 있음 · 예전에 복원한 것도 불러올 때 한 번만 받음', () => {
  for (const id of Object.keys(RELIC)) {
    const d = DECOR.find((x) => x.id === relicStandId(id));
    assert.ok(d && d.cost == null && d.noTrade && d.relic === id, id);
    assert.ok(fs.existsSync(`public/assets/props/${relicStandId(id)}.webp`), id);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), file = path.join(dir, 'save.json');
  const g = withDig(); g.file = file;
  g.state.dig.got = { 'seed-jar': RELIC_PIECES, 'rain-flute': 2 }; delete g.state.dig.stand; g.save();
  const g2 = new Game(file);
  assert.equal(g2.state.inventory['relic-seed-jar'], 1); assert.ok(!g2.state.inventory['relic-rain-flute']);
  g2.state.inventory['relic-seed-jar'] = 0; g2.save(); // 치워도(팔아도) 다시 주지 않음
  assert.equal(new Game(file).state.inventory['relic-seed-jar'], 0);
});

test('✨ 금빛 복원: 계절을 다 복원한 뒤 조각은 금빛 조각(확률) 아니면 골동품 · 5개면 금빛 유물(효과 ×1.5, 금빛 받침대)', () => {
  const g = withDig(), list = RELICS.winter;
  for (const r of list) g.state.dig.got[r.id] = RELIC_PIECES;
  g.grantRelicStands();
  let id = 1;
  const seq = (...xs) => { let k = 0; return () => xs[k++ % xs.length]; };
  const shard = (rand) => { g.state.dig.shards.push({ id }); return g.collectShard(id++, WINTER, rand); };
  // rand 순서: 지도 → 금빛 → 유물 고르기
  const miss = shard(seq(0.9, DIG_GILT_P + 0.01, 0.5)); assert.ok(miss.antique && !miss.gilt, '못 뽑히면 골동품');
  const fx0 = g.relicFx[list[0].fx];
  for (let k = 1; k < RELIC_PIECES; k++) { const a = shard(seq(0.9, DIG_GILT_P / 2, 0)); assert.ok(a.gilt && !a.antique); assert.equal(a.relic, list[0].id); assert.equal(a.gk, k); assert.equal(a.giltDone, false); }
  const done = shard(seq(0.9, DIG_GILT_P / 2, 0));
  assert.ok(done.giltDone); assert.equal(done.stand, relicGiltId(list[0].id)); assert.equal(g.state.inventory[relicGiltId(list[0].id)], 1);
  assert.equal(Math.round((g.relicFx[list[0].fx] - fx0) * 1000) / 1000, Math.round(list[0].v * (DIG_GILT_FX - 1) * 1000) / 1000, '그 유물만 ×1.5');
  const next = shard(seq(0.9, DIG_GILT_P / 2, 0)); assert.notEqual(next.relic, list[0].id, '다 칠한 유물은 빠짐');
  assert.equal(g.view().dig.gold[list[0].id], RELIC_PIECES);
  // 다 복원하기 전엔 금빛 조각이 없음
  const g2 = withDig(); g2.state.dig.shards.push({ id: 1 }); const b = g2.collectShard(1, WINTER, () => DIG_GILT_P / 2);
  assert.ok(!b.gilt && b.relic);
  for (const r of Object.values(RELIC)) { const d = DECOR.find((x) => x.id === relicGiltId(r.id)); assert.ok(d && d.gilt && d.noTrade && d.cost == null, r.id); assert.ok(fs.existsSync(`public/assets/props/${relicGiltId(r.id)}.webp`), r.id); }
});

test('🗺️ 유물 조각에서 지도: 안 나온 조각이 이어지면 정한 개수째엔 꼭 · 나오면 다시 처음부터', () => {
  const g = withDig(); let id = 1; const dig = (roll) => { g.state.dig.shards.push({ id }); return g.collectShard(id++, WINTER, () => roll); };
  for (let round = 0; round < 2; round++) { for (let k = 1; k < DIG_MAP_SURE; k++) assert.equal(dig(0.9).map, false, `${k}개째`); const r = dig(0.9); assert.equal(r.map, true); assert.ok(r.mapStar >= 1 && r.mapTheme && !('mapTrait' in r), '어떤 길인지는 떠나야 앎'); assert.equal(g.state.dig.mapMiss, undefined); }
  dig(0.9); dig(0.9); assert.equal(dig(DIG_MAP_P / 2).map, true); assert.equal(g.state.dig.mapMiss, undefined, '운 좋게 나와도 처음부터');
});
