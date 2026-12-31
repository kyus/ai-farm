// ⛏️ 골라 파기: 묻는 규칙 · 삽 · 보상 · 묻힌 자리가 새지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, freshDig } from '../src/game.js';
import { SITE, FIRST, SHAPES, DEEP, SKIP, REAL_ODDS, newSite, single, lineCounts, digAt, siteView, siteClear, cellOf } from '../src/dig-site.js';
import { RELICS, RELIC_PIECES, JUNK } from '../public/relics.js';
import { tryFit, tally } from '../public/dig-board.js';

const seeded = (a) => () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; // 비율을 잴 때 쓰는 고른 난수
const cellsOf = (r) => r.sh.map(([x, y]) => cellOf(r.at[0] + x, r.at[1] + y));
const withSite = (seed = 3, known = true) => { const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-pick-')), 'save.json')); g.state.decor.push({ uid: 9001, id: 'dig-site', i: 40, j: 40 }); g.state.dig = freshDig(); g.state.dig.shovel = SITE.max; g.state.dig.pickKnown = known; g.openSite(Date.now(), seeded(seed), 'spring'); for (const r of g.state.dig.site.relics) delete r.junk; return g; }; // 고물 없이 (고물 시험은 따로)

test('한 층에 유물 셋: 다섯 칸짜리 다른 모양 · 안 겹침 · 판 안 · 덤은 빈 흙에만', () => {
  assert.ok(SHAPES.length >= 8 && SHAPES.flat().every((p) => p.length === SITE.cells));
  for (let k = 1; k <= 200; k++) {
    const s = newSite(['a', 'b', 'c'], seeded(k)), all = s.relics.flatMap(cellsOf);
    assert.equal(new Set(all).size, 15); assert.ok(s.relics.every((r) => r.sh.every(([x, y]) => r.at[0] + x < SITE.w && r.at[1] + y < SITE.h)));
    const f = Object.keys(s.finds).map(Number); assert.equal(f.length, SITE.antiques + SITE.stones); assert.ok(f.every((c) => !all.includes(c) && c < SITE.w * SITE.h));
  }
});
test('화면에는 판 자리와 모양만 보내고 묻힌 자리는 안 보냄', () => {
  const s = newSite(['a', 'b', 'c'], seeded(5)), v = siteView(s); assert.ok(v.relics.every((r) => !('at' in r))); assert.ok(!('finds' in v)); assert.deepEqual(v.glint, []); assert.equal(v.left, SITE.antiques + SITE.stones);
  digAt(s, cellsOf(s.relics[1])[2]); assert.deepEqual(Object.values(siteView(s).dug), [[1, 0]]);
});
test('삽 하나로 한 칸 · 다 드러나면 복원 · 셋을 다 찾아야 내려감 · 판 자리와 빈 삽은 막음', () => {
  const g = withSite(), D = g.state.dig, S = D.site, [r] = S.relics, C = cellsOf(r);
  assert.equal(g.pickDown().ok, false);
  C.forEach((c, k) => { const x = g.pickCell(c, () => 0.99); assert.equal(x.ok, true); assert.equal(x.at, 0); assert.equal(x.piece, k + 1); assert.equal(x.whole, k === 4); assert.equal(!!x.done, k === 4); });
  assert.equal(D.shovel, SITE.max - 5); assert.equal(D.got[r.id], RELIC_PIECES); assert.equal(g.state.inventory[`relic-${r.id}`], 1);
  assert.equal(g.pickCell(C[0]).ok, false, '이미 판 자리'); assert.equal(D.shovel, SITE.max - 5); assert.equal(g.pickCell(99).ok, false); assert.equal(g.pickCell('1').ok, false);
  for (const q of S.relics.slice(1)) for (const c of cellsOf(q)) g.pickCell(c, () => 0.99);
  assert.ok(siteClear(S)); assert.equal(g.pickDown().depth, 2); assert.ok(D.site.relics.every((q) => !S.relics.some((o) => o.id === q.id)), '아직 못 찾은 유물 먼저');
  D.shovel = 0; assert.equal(g.pickCell(0).ok, false);
});
test('다시 찾으면 금빛 두 겹씩, 금빛까지 다 됐으면 골동품', () => {
  const g = withSite(), D = g.state.dig; for (const r of RELICS.spring) D.got[r.id] = RELIC_PIECES; g.grantRelicStands();
  const id = D.site.relics[0].id; let x; for (const c of cellsOf(D.site.relics[0])) x = g.pickCell(c, () => 0.99); assert.equal(x.gilt, true); assert.equal(D.gold[id], 2);
  const o = D.site.relics[1]; D.gold[o.id] = RELIC_PIECES; const n = D.antique || 0; for (const c of cellsOf(o)) x = g.pickCell(c, () => 0.99); assert.equal(x.antique, true); assert.equal(D.antique, n + 1);
});
test('삽은 Claude 가 일하는 동안에만 · 한도까지', () => {
  const g = withSite(), D = g.state.dig; D.shovel = 0; Object.defineProperty(g, 'boosted', { value: false, configurable: true }); g.advanceDig(SITE.every * 3, true); assert.equal(D.shovel, 0);
  Object.defineProperty(g, 'boosted', { value: true, configurable: true }); g.advanceDig(SITE.every * 3 + 1, true); assert.equal(D.shovel, 3); g.advanceDig(SITE.every * 99, true); assert.equal(D.shovel, SITE.max); assert.equal(D.shards.length, 0);
});
test('맨 첫 판은 작은 판에 유물 하나 · 찾고 내려가면 보통 판에 셋', () => {
  for (let k = 1; k <= 60; k++) { const s = newSite(['a'], seeded(k), 1, FIRST), r = s.relics[0]; assert.equal(s.w, FIRST.w); assert.ok(r.sh.every(([x, y]) => r.at[0] + x < FIRST.w && r.at[1] + y < FIRST.h)); assert.ok(Object.keys(s.finds).every((c) => +c < FIRST.w * FIRST.h)); }
  const g = withSite(4, false), D = g.state.dig, S = D.site, [r] = S.relics; assert.equal(S.relics.length, 1); assert.equal(siteView(S).first, true); assert.equal(g.pickCell(FIRST.w * FIRST.h, () => 0.99).ok, false, '판 밖');
  let x; for (const [a, b] of r.sh) x = g.pickCell(cellOf(r.at[0] + a, r.at[1] + b, S.w), () => 0.99);
  assert.equal(x.done, true); assert.equal(x.clear, true); g.pickDown(); assert.equal(D.site.relics.length, 3); assert.equal(D.site.w, SITE.w); assert.equal(siteView(D.site).first, false);
});
test('크기가 안 적힌 옛 판도 그대로 이어서 팜', () => {
  const g = withSite(), S = g.state.dig.site; delete S.w; delete S.h; const r = S.relics[2]; for (const c of cellsOf(r)) assert.equal(g.pickCell(c, () => 0.99).at, 2); assert.equal(siteView(S).w, SITE.w);
});
test('쪽지 대 보기: 진짜 자리는 늘 맞고 · 빈 구덩이나 다른 유물에 걸치거나 제 조각을 못 덮으면 어긋남', () => {
  for (let k = 1; k <= 40; k++) {
    const s = newSite(['a', 'b', 'c'], seeded(k)), rand = seeded(k + 99); for (let n = 0; n < 14; n++) { const c = Math.floor(rand() * 42); if (s.dug[c] == null) digAt(s, c); }
    const v = siteView(s); s.relics.forEach((r, i) => assert.deepEqual([tryFit(v, i, r.at).ok, tryFit(v, i, r.at).cells], [true, cellsOf(r)]));
  }
  const v = { w: 7, h: 6, dug: { 0: 0, 8: [0, 0], 9: [1, 0] }, relics: [{ sh: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] }, { sh: [[0, 0]] }] };
  assert.deepEqual(tryFit(v, 0, [0, 0]).bad, [0]); assert.deepEqual(tryFit(v, 0, [0, 0]).miss, [8]); assert.equal(tryFit(v, 0, [1, 1]).ok, true); assert.deepEqual(tryFit(v, 0, [2, 1]).bad, [9]);
});
test('한 층은 열일곱 번까지(유물 15칸 + 실수 두 번): 다 쓰면 닫히고 · 그때만 놓친 자리가 보이고 · 놓친 유물이 아래층에 다시 묻힘 · 첫 판은 끝없음', () => {
  const g = withSite(7), D = g.state.dig, S = D.site, all = S.relics.flatMap(cellsOf), dirt = Array.from({ length: 42 }, (_, c) => c).filter((c) => !all.includes(c)), miss = S.relics.map((r) => r.id);
  for (let k = 0; k < SITE.digs; k++) { assert.equal(g.pickDown().ok, false); const v = siteView(S); assert.equal(v.digs, SITE.digs - k); assert.ok(v.relics.every((r) => !('at' in r))); assert.equal(g.pickCell(dirt[k], () => 0.99).over, k === SITE.digs - 1); }
  assert.ok(siteView(S).over); assert.deepEqual(siteView(S).relics.map((r) => r.at), S.relics.map((r) => r.at)); const left = D.shovel; assert.equal(g.pickCell(dirt[SITE.digs], () => 0.99).ok, false); assert.equal(D.shovel, left, '닫힌 층에선 삽을 안 씀');
  assert.equal(g.pickDown().depth, 2); assert.deepEqual(D.site.relics.map((r) => r.id).sort(), miss.sort()); assert.equal(siteView(D.site).digs, SITE.digs);
  const f = withSite(4, false).state.dig.site; assert.equal(siteView(f).digs, null); assert.equal(siteView(f).over, false);
});
test('운 없이 풀리는 판만 나옴: 줄 숫자와 모양에 맞는 답이 하나뿐', () => {
  assert.equal(SITE.digs, 3 * SITE.cells + 2);
  for (let k = 1; k <= 150; k++) { const s = newSite(['a', 'b', 'c'], seeded(k)), { rows, cols } = lineCounts(s); assert.ok(single(s)); assert.equal(rows.reduce((a, b) => a + b), 15); assert.equal(cols.reduce((a, b) => a + b), 15); }
  for (let k = 1; k <= 60; k++) assert.ok(single(newSite(['a'], seeded(k), 1, FIRST)));
  assert.equal(single({ w: 4, h: 4, relics: [{ sh: [[0, 0]], at: [0, 0] }, { sh: [[0, 0]], at: [1, 1] }] }), false, '대각선으로 바꿔 놓아도 숫자가 같으면 찍어야 함');
});
test('셋을 다 찾으면 덤 자리가 보이고, 횟수가 안 적힌 옛 판은 스무 번', () => {
  const g = withSite(3), S = g.state.dig.site; for (const r of S.relics) for (const c of cellsOf(r)) g.pickCell(c, () => 0.99); const v = siteView(S); assert.ok(v.clear); assert.equal(v.digs, 2); assert.deepEqual(v.glint, Object.keys(S.finds).map(Number)); assert.ok(g.pickCell(v.glint[0], () => 0.99).find);
  const o = withSite(5).state.dig.site; delete o.digs; assert.equal(siteView(o).digs, 20);
});
test('팻말: 파낸 조각과 대 둔 쪽지를 줄마다 세고, 진짜 자리에 다 대면 모든 숫자가 맞음 · 겹치면 어긋남', () => {
  for (let k = 1; k <= 30; k++) { const s = newSite(['a', 'b', 'c'], seeded(k)); digAt(s, cellsOf(s.relics[0])[1]); const v = siteView(s), T = tally(v, s.relics.flatMap(cellsOf)); assert.deepEqual([T.rows.plan, T.cols.plan], [v.rows, v.cols]); assert.equal(T.rows.got.reduce((a, b) => a + b), 1); const f = tryFit(v, 1, s.relics[1].at, cellsOf(s.relics[1]).slice(0, 1)); assert.deepEqual([f.ok, f.cross], [false, true]); }
});
test('깊은 방: 다섯 층마다 · 깊을수록 팻말이 더 지워지고(끝은 아홉) · 지워진 숫자는 안 보내고 · 그래도 답은 하나뿐', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 50].map(DEEP.hide), [3, 5, 6, 7, 8, 9]);
  for (const d of [1, 4, 5, 6, 10, 15, 40, 500]) for (let k = 1; k <= 12; k++) { const s = newSite(['a', 'b', 'c'], seeded(k * 31 + d), d), v = siteView(s), n = d % 5 ? 0 : DEEP.hide(d / 5); assert.equal([...v.rows, ...v.cols].filter((x) => x === null).length, n); assert.equal(v.deep, d % 5 ? 0 : d / 5); assert.ok(single(s)); assert.ok(!('hide' in v)); }
});
test('깊은 방을 다 찾으면 보물지도 한 장 꼭 (한 번만) · 놓치면 없음 · 팻말이 드러남', () => {
  const room = (seed) => { const g = withSite(seed), D = g.state.dig; D.site.depth = 4; g.openSite(Date.now(), seeded(seed), 'spring'); D.shovel = 99; return [g, D, D.site]; };
  const [g, D, S] = room(3), n = g.mapBag.length; assert.equal(S.depth, 5); let x; for (const r of S.relics) for (const c of cellsOf(r)) { assert.ok(!x?.prize); x = g.pickCell(c, () => 0.99); }
  assert.ok(x.prize.star >= 1); assert.equal(g.mapBag.length, n + 1); assert.equal(D.deepWon, 1); assert.ok([...siteView(S).rows, ...siteView(S).cols].every((v) => v != null)); assert.equal(g.pickCell(siteView(S).glint[0], () => 0.99).prize, undefined); assert.equal(D.deepWon, 1);
  const [h, E, Q] = room(8), all = Q.relics.flatMap(cellsOf), m = h.mapBag.length; Array.from({ length: 42 }, (_, c) => c).filter((c) => !all.includes(c)).slice(0, SITE.digs).forEach((c) => h.pickCell(c, () => 0.99)); assert.ok(siteView(Q).over); assert.equal(h.mapBag.length, m); assert.ok(!E.deepWon); assert.ok(siteView(Q).rows.every((v) => v != null));
});
const known = (g) => { for (const r of RELICS.spring) g.state.dig.got[r.id] = RELIC_PIECES; };
test('고물: 보통 층의 진짜는 없음 40% · 하나 45% · 둘 10% · 셋 5% · 깊은 방은 없음 10% · 하나 40% · 둘 40% · 셋 10% · 첫 판은 모두 진짜', () => {
  const g = withSite(5), D = g.state.dig, rand = mulberry(11), n = [0, 0, 0, 0], m = [0, 0, 0, 0]; let all = 0, deep = 0; D.site = null; D.pickKnown = true;
  for (let k = 0; k < 5000; k++) { const S = g.openSite(0, rand, 'spring'), real = S.relics.filter((r) => !r.junk).length; if (S.depth % 5 === 0) { m[real]++; deep++; } else { n[real]++; all++; } }
  REAL_ODDS.forEach((p, k) => assert.ok(Math.abs(n[k] / all - p) < 0.04, `진짜 ${k}개 ${n[k] / all}`)); DEEP.real.forEach((p, k) => assert.ok(Math.abs(m[k] / deep - p) < 0.06, `깊은 방 진짜 ${k}개 ${m[k] / deep}`));
  D.site = null; delete D.pickKnown; assert.ok(!g.openSite(0, () => 0, 'spring').relics.some((r) => r.junk));
});
test('깊은 방: 남은 게 고물뿐이어도 삽 세 자루로 건너뛰지 않음 (지도를 모르고 두고 가지 않게) · 고물까지 다 찾으면 지도', () => {
  const g = withSite(3), D = g.state.dig; let S, k = 0; do { D.site.depth = 4; S = g.openSite(0, seeded(++k), 'spring'); } while (!S.relics.some((r) => r.junk)); D.shovel = 99; const bad = S.relics.filter((r) => r.junk);
  for (const r of S.relics) if (!r.junk) cellsOf(r).forEach((c) => g.pickCell(c, () => 0.99)); for (const r of bad) g.pickCell(cellsOf(r)[0], () => 0.99); assert.equal(siteView(S).skip, 0); assert.equal(g.pickDown().ok, false); let x; for (const r of bad) for (const c of cellsOf(r).slice(1)) x = g.pickCell(c, () => 0.99); assert.ok(x.prize.star >= 1); assert.equal(g.pickDown().ok, true);
});
test('고물은 첫 조각이 나온 뒤에만 알리고 · 다 파면 유물 대신 도감에, 또 나오면 푼돈', () => {
  const g = withSite(7), D = g.state.dig; known(g); D.gold = {}; let S; do S = g.openSite(0, seeded(D.site.depth * 7 + 1), 'spring'); while (!S.relics.some((r) => r.junk)); D.shovel = 99;
  const i = S.relics.findIndex((r) => r.junk), r = S.relics[i], C = cellsOf(r); assert.ok(!JSON.stringify(siteView(S)).includes('junk')); g.pickCell(C[0], () => 0.99); assert.equal(siteView(S).relics[i].junk, true); assert.equal(siteView(S).relics.filter((q) => q.junk).length, 1);
  const coins = g.state.coins; let x; for (const c of C.slice(1)) x = g.pickCell(c, () => 0.99); assert.equal(x.junk, r.id); assert.equal(x.junkNew, true); assert.equal(x.relic, null); assert.equal(D.gold[r.id], undefined); assert.equal(D.junk[r.id], 1); assert.equal(g.state.coins, coins); assert.equal(g.digView().junk[r.id], 1);
  r.hit = 4; S.dug = {}; x = g.pickCell(C[0], () => 0.99); assert.equal(x.junkNew, false); assert.equal(D.junk[r.id], 2); assert.ok(x.n >= 1 && x.n < g.antiqueCoins); assert.equal(g.state.coins, coins + x.n);
});
test('고물: 네 계절 유물마다 하나씩 짝이 있고 그림도 있음', () => { assert.deepEqual(Object.keys(JUNK).sort(), Object.values(RELICS).flat().map((r) => r.id).sort()); assert.equal(new Set(Object.values(JUNK).map((j) => j.name)).size, 24); for (const id of Object.keys(JUNK)) { assert.ok(Object.values(RELICS).flat().some((r) => r.id === id)); assert.ok(fs.existsSync(new URL(`../public/assets/relics/junk-${id}.webp`, import.meta.url))); } });
test('남은 것이 모두 고물로 밝혀지면 삽 세 자루로 내려감 · 모르는 쪽지나 진짜가 남았으면 못 내려감 · 모자라면 못 내려감', () => {
  const g = withSite(9), D = g.state.dig, S = D.site, [a, b, c] = S.relics; b.junk = c.junk = true; D.shovel = 20;
  g.pickCell(cellsOf(b)[0], () => 0.99); for (const x of cellsOf(a)) g.pickCell(x, () => 0.99); assert.equal(siteView(S).skip, 0); assert.equal(g.pickDown().ok, false); assert.equal(D.shovel, 14); // c 는 아직 모름
  g.pickCell(cellsOf(c)[0], () => 0.99); assert.equal(siteView(S).skip, SKIP); D.shovel = 2; assert.equal(g.pickDown().ok, false); assert.equal(D.shovel, 2); assert.equal(D.site, S);
  D.shovel = 5; const n = S.depth; assert.equal(g.pickDown().ok, true); assert.equal(D.shovel, 2); assert.equal(D.site.depth, n + 1); assert.equal(D.junk, undefined); // 안 판 고물은 도감에 안 들어감
  const h = withSite(9), Q = h.state.dig.site; Q.relics.forEach((r, k) => { r.junk = k > 0; }); h.state.dig.shovel = 40; for (const r of Q.relics.slice(1)) h.pickCell(cellsOf(r)[0], () => 0.99); h.pickCell(cellsOf(Q.relics[0])[0], () => 0.99); assert.equal(siteView(Q).skip, 0); // 진짜가 덜 나옴
  for (const r of Q.relics) for (const x of cellsOf(r)) h.pickCell(x, () => 0.99); const k = h.state.dig.shovel; assert.equal(h.pickDown().ok, true); assert.equal(h.state.dig.shovel, k); // 다 판 층은 공짜
});
