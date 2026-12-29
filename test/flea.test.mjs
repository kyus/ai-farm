// 🧺 벼룩시장 돗자리: 내놓을 수 있는 것 · 손님이 오는 시간 · 두고 가는 것 · 이득만 보는 길이 없는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Game, DECOR, KITCHEN_BOXES } from '../src/game.js';
import { FLEA, TASTE, fansOf } from '../public/flea.js';
const D = Object.fromEntries(DECOR.map((d) => [d.id, d]));
const farm = (inv = {}) => { const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'flea-')), 'save.json')); g.save = () => {}; Object.assign(g.state.inventory, inv); return g; };
const open = (inv) => { const g = farm({ 'flower-pot': 5, ...inv }); assert.ok(g.fleaAsk().ok); g.state.inventory[FLEA.id] = 0; g.state.decor.push({ id: FLEA.id, i: 60, j: 60, uid: 9001 }); return g; };
const wide = (g, lv) => { const f = g.state.flea, z = FLEA.sizes[lv]; f.lv = lv; f.slots = Array(z.slots).fill(null); g.state.decor.find((d) => d.id === FLEA.id).id = z.id; return g; };
const come = (g, rand = Math.random) => { Object.defineProperty(g, 'boosted', { configurable: true, get: () => true }); g.advanceFlea(FLEA.wait, true, rand); };

test('🧺 취향표: 이웃 11명이 다 있고, 실제로 내놓을 수 있는 물건만 · 상인 물건은 빠짐없이 누군가 좋아함', () => {
  assert.deepEqual(Object.keys(TASTE).sort(), KITCHEN_BOXES.map((b) => b.id).sort());
  for (const [k, x] of Object.entries(TASTE)) { for (const id of x.love) assert.ok(D[id]?.merchant && !D[id].noTrade, `${k} love ${id}`); for (const id of x.like) assert.ok(D[id]?.cost > 0 && !D[id].merchant, `${k} like ${id}`); }
  const rare = DECOR.filter((d) => d.merchant && !d.noTrade && !d.pet && !d.max && !d.premiumRare && d.cat !== 'landmark').map((d) => d.id); assert.deepEqual(rare.filter((id) => !fansOf(id).length), []);
  for (const l of [FLEA.rare, FLEA.shop]) assert.equal(l.reduce((a, [, w]) => a + w, 0), 100);
});

test('🧺 나루는 안 쓰는 물건이 쌓였을 때만 오고, 돗자리는 한 번만 줌', () => {
  assert.equal(farm({ 'flower-pot': FLEA.call - 1 }).fleaView(), null); const g = farm({ 'flower-pot': FLEA.call }); assert.deepEqual(g.fleaView(), { call: true }); assert.ok(g.fleaAsk().ok); assert.equal(g.state.inventory[FLEA.id], 1); assert.ok(!g.fleaAsk().ok);
  assert.ok(!g.fleaPut('flower-pot').ok, '펴기 전엔 못 올림'); assert.equal(g.state.inventory['flower-pot'], FLEA.call);
});

test('🧺 하나뿐인 것은 못 내놓고, 꾸러미·특상품은 두 개째부터', () => {
  const box = KITCHEN_BOXES[0].items[0][0], sp = DECOR.find((d) => d.special).id, relic = DECOR.find((d) => d.relic).id, tro = DECOR.find((d) => d.trophy).id, g = open({ [box]: 1, [sp]: 2, [relic]: 3, [tro]: 1, 'spirit-gate': 1 });
  assert.equal(g.fleaCan(box), 0); g.state.decor.push({ id: box, i: 70, j: 70, uid: 9002 }); assert.equal(g.fleaCan(box), 1); assert.equal(g.fleaCan(sp), 1); for (const id of [relic, tro, 'spirit-gate', FLEA.id, 'cat-tower', 'sprinkler', '없는것']) { g.state.inventory[id] ??= 1; assert.equal(g.fleaCan(id), 0, id); assert.ok(!g.fleaPut(id).ok, id); }
});

test('🧺 증축해 둔 물건은 레벨이 사라지지 않게 못 내놓음', () => { const g = open({ 'sun-prism': 2 }); assert.equal(g.fleaCan('sun-prism'), 2); g.state.storedLv = { 'sun-prism': [3] }; assert.equal(g.fleaCan('sun-prism'), 1); });

test('🧺 올리고 도로 넣기: 보관함 수가 맞고, 세 자리까지만', () => {
  const g = open({ easel: 1 }), s = g.state; assert.ok(g.fleaPut('easel').ok); assert.equal(s.inventory.easel, 0); assert.ok(!g.fleaPut('easel').ok); assert.ok(g.fleaPut('flower-pot').ok && g.fleaPut('flower-pot').ok); assert.ok(!g.fleaPut('flower-pot').ok); assert.equal(s.inventory['flower-pot'], 3);
  assert.ok(g.fleaBack(0).ok); assert.equal(s.inventory.easel, 1); assert.ok(!g.fleaBack(0).ok); assert.ok(!g.fleaOpen(1).ok, '아직 아무도 안 바꿔 감');
});

test('🧺 손님: 늘 시간이 흐르고 Claude 가 일하면 4배 · 빈 돗자리엔 안 옴 · 좋아하는 이웃이 옴', () => {
  const g = open({ easel: 1 }), f = g.state.flea; let on = false; Object.defineProperty(g, 'boosted', { configurable: true, get: () => on });
  g.advanceFlea(FLEA.wait * 9, true); assert.equal(f.work, 0); g.fleaPut('easel'); g.advanceFlea(FLEA.wait / 2, true); assert.equal(g.fleaView().left, FLEA.wait / 2); g.advanceFlea(FLEA.wait, false); assert.equal(g.fleaView().left, FLEA.wait / 2, '꺼진 동안은 안 흐름');
  on = true; g.advanceFlea(FLEA.wait / 8 + 1, true); assert.equal(f.slots[0].by, 'brew'); assert.equal(g.fleaView().left, null); assert.ok(!g.fleaBack(0).ok); assert.ok(!JSON.stringify(g.fleaView()).includes('gift'), '풀기 전엔 무엇인지 화면도 모름');
});

test('🧺 보따리: 가진 물건은 안 나오고, 취향은 한 번만 적힘', () => {
  for (let i = 0; i < 300; i++) {
    const g = open({ easel: 1, 'flower-pot': 9 }), s = g.state; g.fleaPut(i % 2 ? 'easel' : 'flower-pot'); come(g); const had = new Set([...s.decor.map((d) => d.id), ...Object.keys(s.inventory).filter((k) => s.inventory[k] > 0)]), r = g.fleaOpen(0); assert.ok(r.ok); assert.equal(s.flea.slots[0], null);
    if (r.gift.k === 'decor') { assert.ok(!had.has(r.gift.id), r.gift.id); assert.equal(s.inventory[r.gift.id], 1); assert.ok(!D[r.gift.id].pet && !D[r.gift.id].special && !D[r.gift.id].relic && !D[r.gift.id].trophy); }
    if (!(i % 2)) assert.ok(['decor', 'crop'].includes(r.gift.k), '가게 물건으로 원석·티켓·지도는 안 나옴'); assert.equal(r.fresh, true); assert.deepEqual(s.flea.known[r.by], [r.item]);
  }
  const g = open(); for (const want of [true, false]) { g.fleaPut('flower-pot'); come(g); assert.equal(g.fleaOpen(0).fresh, want); }
});

test('🧺 싼 물건으로 비싼 물건을 얻는 길이 없음 (가게 물건은 비슷한 값끼리)', () => {
  const g = open(); g.state.lifetime = 1e15; for (const d of DECOR.filter((x) => x.cost > 0 && !x.merchant && !x.pet && !x.max && x.cat !== 'fx')) for (let i = 0; i < 12; i++) { const b = KITCHEN_BOXES[i % 11], x = g.fleaGift(d.id, b.id, Math.random); if (x.k === 'decor') assert.ok(D[x.id].cost <= d.cost * FLEA.near[1] && D[x.id].cost >= d.cost * FLEA.near[0], `${d.id} → ${x.id}`); else { assert.equal(x.k, 'crop'); assert.ok(x.n <= FLEA.crop[0] || x.n * g.premiumPay(x.id) <= d.cost * 1.5 + g.premiumPay(x.id), `${d.id} → ${x.n}`); } }
});

test('🧺 상인 물건을 내놓았을 때의 확률', () => {
  const g = open({ easel: 1 }), n = {}, N = 6000; for (let i = 0; i < N; i++) { const x = g.fleaGift('easel', 'brew'); const k = x.k === 'decor' ? (D[x.id].box ? 'box' : 'rare') : x.k; n[k] = (n[k] || 0) + 1; }
  assert.ok(!n.stone && !n.map, '발굴지를 짓기 전엔 원석·지도 없음'); assert.ok(Math.abs(n.box / N - 40 / 77) < .03); assert.ok(Math.abs(n.ticket / N - 12 / 77) < .03);
});

test('🧵 넓히기: 코인을 내면 그 자리에서 넓어지고 올려 둔 물건은 그대로', () => {
  const g = open({ easel: 1 }), s = g.state, f = s.flea, to = FLEA.sizes[1], uid = g.fleaMat.uid; g.fleaPut('easel'); s.coins = to.cost - 1; assert.ok(!g.fleaGrow({ i: 59, j: 60 }).ok, '모자라면 안 됨'); assert.deepEqual([f.lv || 0, s.coins], [0, to.cost - 1]);
  s.coins = to.cost + 7; const r = g.fleaGrow({ i: 59, j: 60 }); assert.deepEqual([r.ok, r.place, r.uid], [true, false, uid]); assert.deepEqual([f.lv, s.coins, f.slots.length, f.slots[0].id], [1, 7, to.slots, 'easel']); assert.deepEqual([g.fleaMat.id, g.fleaMat.i, g.fleaMat.j], [to.id, 59, 60]); assert.ok(g.fleaOn);
  assert.equal(s.decor.filter((d) => FLEA.sizes.some((x) => x.id === d.id)).length, 1);
});
test('🧵 넓힐 자리가 없거나 엉뚱한 자리를 보내면 보관함으로 — 새로 펴면 이어짐', () => {
  for (const at of [null, { i: 80, j: 80 }, { i: 61, j: 60 }]) { const g = open({ easel: 1 }), s = g.state; g.fleaPut('easel'); s.coins = 1e9; const r = g.fleaGrow(at); assert.ok(r.ok && r.place); assert.equal(s.coins, 1e9 - FLEA.sizes[1].cost); assert.ok(!g.fleaOn); assert.ok(!g.fleaGrow(null).ok, '펴기 전에 또 넓힐 수 없음'); assert.equal(s.inventory['flea-mat-2'], 1); assert.equal(s.flea.slots[0].id, 'easel'); assert.equal(g.fleaCan('flea-mat-2'), 0); assert.ok(g.placeDecor({ id: 'flea-mat-2', i: 60, j: 60 }).ok); assert.ok(g.fleaOn); assert.ok(g.fleaBack(0).ok); }
  const g = open(), s = g.state; s.coins = 1e9; s.decor.push({ id: 'flower-pot', i: 62, j: 60, uid: 9050 }); assert.ok(g.fleaGrow({ i: 60, j: 60 }).place, '옆 물건과 겹치면 그 자리에서는 못 넓힘');
});
test('🧵 넓은 돗자리: 손님이 여럿 옴 · 끝까지 넓히면 더 못 넓힘', () => {
  for (const lv of [1, 2]) for (let k = 0; k < 40; k++) { const g = wide(open({ 'flower-pot': 20 }), lv), z = FLEA.sizes[lv]; const s = g.state; s.inventory['stepping-stones'] = 9; s.inventory.easel = 9; for (const id of ['easel', 'stepping-stones', 'flower-pot', 'easel', 'stepping-stones', 'flower-pot', 'hammock', 'hammock', 'hammock'].slice(0, z.slots)) { s.inventory[id] ||= 1; assert.ok(g.fleaPut(id).ok); } assert.ok(!g.fleaPut('flower-pot').ok); come(g); assert.equal(s.flea.slots.filter((x) => x.by).length, z.come); }
  const g = wide(open(), 2); g.state.coins = 1e12; assert.ok(!g.fleaGrow({ i: 60, j: 60 }).ok); assert.equal(g.state.coins, 1e12);
  for (let k = 1; k < FLEA.sizes.length; k++) for (const key of ['foot', 'slots', 'come', 'cost']) assert.ok(FLEA.sizes[k][key] > FLEA.sizes[k - 1][key], key);
});
