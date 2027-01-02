// 🔭 별 관측소 · 별자리 도감: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, levelNeed, rewardGap, nightSeconds, STAR_FALL_MAX, STAR_SHARE, STAR_DUST, STAR_SEASON_FERT, STAR_CATCH_GAP_S, STAR_DUST_SUN, STORM_CATCH_GAP_S, STORM_DUST_K, STAR_MAP_P, SKY_MAP_P, MAP_LV, TREE_CARDS } from '../src/game.js';
import { CONSTELLATIONS, seasonStarTotal } from '../public/stars.js';
import { ACHIEVEMENTS } from '../src/records.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-stars-')), 'save.json'));
const at = (m, d, h) => new Date(2026, m - 1, d, h, 0, 0).getTime();
const NIGHT = at(12, 12, 23), DAY = at(12, 12, 13); // 겨울 밤 · 낮
// 관측소를 놓은 Lv.26 농장 (별 보상으로 레벨이 올라 선물이 섞이지 않게 레벨 구간 한가운데)
const withObs = () => { const g = newGame(); g.state.lifetime.coins = (levelNeed(26) + levelNeed(27)) / 2; g.state.decor.push({ id: 'observatory', uid: 9001, i: 20, j: 20 }); return g; };

test('🔭 별 관측소: Lv.26 랜드마크 · 1.65억 코인 · 하나만', () => {
  const d = DECOR.find((x) => x.id === 'observatory');
  assert.equal(d.cat, 'landmark');
  assert.equal(d.level, 26);
  assert.equal(d.cost, 165_000_000);
  assert.equal(d.max, 1);
  assert.ok(d.level > DECOR.find((x) => x.id === 'world-tree').level, '세계수보다 뒤');
});

test('🔭 별자리: 계절마다 8개 · 별 50~60개 · 선은 있는 별끼리 · 모든 별이 이어짐 · id 는 겹치지 않음', () => {
  const ids = new Set();
  for (const [season, list] of Object.entries(CONSTELLATIONS)) {
    assert.equal(list.length, 8, season);
    const n = seasonStarTotal(season);
    assert.ok(n >= 50 && n <= 60, `${season} ${n}`);
    for (const c of list) {
      assert.ok(!ids.has(c.id), c.id); ids.add(c.id);
      assert.ok(c.pts.every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1), c.id);
      assert.ok(c.lines.every(([a, b]) => a < c.pts.length && b < c.pts.length && a !== b), c.id);
      assert.equal(new Set(c.lines.flat()).size, c.pts.length, `${c.id}: 이어지지 않은 별`);
    }
  }
  assert.deepEqual(Object.keys(CONSTELLATIONS), ['spring', 'summer', 'autumn', 'winter']);
});

test('🔭 밤 시간(19~6시)만 셈', () => {
  assert.equal(nightSeconds(at(12, 12, 18), at(12, 12, 20)), 3600);
  assert.equal(nightSeconds(at(12, 12, 5), at(12, 12, 7)), 3600);
  assert.equal(nightSeconds(at(12, 12, 9), at(12, 12, 17)), 0);
  assert.equal(nightSeconds(at(12, 12, 19), at(12, 13, 6)), 11 * 3600);
});

test('🔭 별똥별: 관측소가 있어야 · 밤에만 · 바닥에 3개까지 · 관측소를 치우면 사라짐', () => {
  const none = newGame();
  none.advanceStars(5 * 3600, false, NIGHT);
  assert.equal(none.state.stars.fallen.length, 0, '관측소 없으면 안 떨어짐');
  const g = withObs();
  g.advanceStars(6 * 3600, false, DAY); // 7~13시
  assert.equal(g.state.stars.fallen.length, 0, '낮엔 안 떨어짐');
  g.advanceStars(12 * 3600, false, at(12, 13, 6)); // 하룻밤 통째로
  assert.equal(g.state.stars.fallen.length, STAR_FALL_MAX);
  g.advanceStars(5 * 3600, false, NIGHT);
  assert.equal(g.state.stars.fallen.length, STAR_FALL_MAX, '쌓이면 쉼');
  assert.ok(g.state.stars.acc <= g.state.stars.need, '쉬는 동안 시간을 쌓아 두지 않음');
  assert.ok(g.state.log.some((l) => /별똥별/.test(l.text ?? l.k ?? JSON.stringify(l))), '밤사이 떨어지면 기록');
  const ids = g.state.stars.fallen.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  g.state.decor = g.state.decor.filter((d) => d.id !== 'observatory');
  g.advanceStars(1, true, NIGHT);
  assert.equal(g.state.stars.fallen.length, 0);
});

const solve = (g) => g.skyPick(...g.state.stars.sky.at);
test('🔭 별 줍기: 주운 별은 길잡이별이 됨 (별자리는 저절로 켜지지 않음)', () => {
  const g = withObs();
  g.advanceStars(12 * 3600, false, at(12, 13, 6));
  const first = g.state.stars.fallen[0].id, r = g.collectStar(first, NIGHT);
  assert.equal(r.ok, true); assert.equal(r.hint, 1);
  assert.equal(g.collectStar(first, NIGHT).ok, false, '같은 별은 한 번만');
  assert.deepEqual(g.state.stars.got, {});
});

test('🔭 별자리를 찾으면 별 수 × 레벨 구간 몫 코인 · 계절을 다 채우면 🧪 덤 · 다시 찾은 별자리는 별 수만큼 별가루 · 업적', () => {
  const g = withObs(), f0 = g.state.res.fert; g.state.stars.skies = 9; g.state.stars.skyDay = 1e6; // 하늘 아홉 장
  const star = g.starCoins; assert.equal(star, Math.max(100, Math.round(rewardGap(g.level) * STAR_SHARE))); // 보상 잣대: 1.5배 곡선 구간 × 로그 감소
  g.state.stars.got.mug = 3; // 옛 방식으로 켜 둔 별이 있어도
  for (let k = 0; k < 8; k++) {
    assert.equal(g.skyOpen(NIGHT).fresh, true); const c0 = g.state.coins, v = g.starCoins, r = solve(g), id = g.state.stars.sky.id, n = CONSTELLATIONS.winter.find((c) => c.id === id).pts.length;
    assert.equal(r.did, 'done'); assert.equal(r.prize.fresh, true); assert.equal(g.state.coins - c0, v * n); assert.equal(g.state.stars.got[id], n); assert.equal(r.prize.seasonDone, k === 7);
  }
  assert.equal(g.state.res.fert - f0, STAR_SEASON_FERT); assert.equal(g.starsView(NIGHT).done.winter, 8);
  const got = g.checkAchievements().map((a) => a.id); assert.ok(got.includes('star-1') && got.includes('star-season') && !got.includes('star-all'));
  assert.equal(ACHIEVEMENTS.find((a) => a.id === 'star-all').goal, Object.values(CONSTELLATIONS).flat().length);
  const last = g.state.stars.sky.id; g.skyOpen(NIGHT); const c0 = g.state.coins, s0 = g.state.res.sun, v = g.dustCoins, u = g.dustSun, r = solve(g), n = CONSTELLATIONS.winter.find((c) => c.id === g.state.stars.sky.id).pts.length;
  assert.notEqual(g.state.stars.sky.id, last, '방금 찾은 별자리가 또 나오지 않음'); assert.equal(r.prize.fresh, false); assert.equal(r.prize.dust, n); assert.equal(g.state.coins - c0, v * n); assert.equal(g.state.res.sun - s0, u * n); assert.equal(g.starsView(NIGHT).dustSun, g.dustSun);
  assert.equal(u, Math.floor(star * STAR_DUST_SUN / 4)); // 별 하나 몫의 0.1배 값어치 · ☀️ 1 = 4🪙 (주문 보상 환산)
  assert.equal(g.skyOpen(NIGHT).fresh, undefined, '하늘을 다 쓰면 다음 해 질 때까지');
});

test('🔭 지나가는 별 잡기: 밤·관측소일 때만 ✨ 별가루 하나(별자리는 안 켬), 너무 잦으면 거절', () => {
  const none = newGame();
  assert.equal(none.catchStar(NIGHT).ok, false);
  const g = withObs();
  assert.equal(g.catchStar(DAY).ok, false, '낮엔 안 됨');
  const c0 = g.state.coins, s0 = g.state.res.sun, v = Math.max(100, Math.round(g.starCoins * STAR_DUST));
  const r = g.catchStar(NIGHT);
  assert.equal(r.ok, true);
  assert.equal(r.dust, 1);
  assert.equal(r.lit.length, 0);
  assert.deepEqual(g.state.stars.got, {}, '별자리는 그대로');
  assert.equal(g.state.coins - c0, v);
  assert.equal(g.state.res.sun - s0, Math.floor(g.starCoins * STAR_DUST_SUN / 4));
  assert.equal(g.catchStar(NIGHT + 1000).ok, false, '곧바로 또는 안 됨');
  assert.equal(g.catchStar(NIGHT + STAR_CATCH_GAP_S * 1000).ok, true);
  assert.equal(g.state.stars.caught, 2);
  assert.equal(g.act({ type: 'catchStar' }).ok !== undefined, true);
});

test('🗺️ 스쳐 가는 별을 잡으면 5%로 보물지도 (떨어진 별·별폭풍 유성은 빼고 · 레벨 24부터)', () => {
  assert.equal(STAR_MAP_P, 0.05);
  const g = withObs(), maps = () => g.mapBag.length, seq = (first) => { let n = 0; return () => (n++ ? 0.5 : first); }, later = (k) => NIGHT + k * STAR_CATCH_GAP_S * 1000;
  const no = g.catchStar(NIGHT, seq(0.05));
  assert.equal(no.ok, true); assert.equal(no.map, undefined); assert.equal(maps(), 0, '5% 를 넘으면 안 나옴');
  const yes = g.catchStar(later(1), seq(0.049));
  assert.equal(yes.dust, 1, '별가루는 그대로'); assert.equal(maps(), 1);
  assert.deepEqual(yes.map, { star: g.mapBag[0].star, theme: g.mapBag[0].theme }); assert.ok(yes.map.star >= 1 && yes.map.star <= 3);
  assert.equal(g.state.log.filter((l) => /별똥별이 고대 보물지도/.test(JSON.stringify(l))).length, 1, '어디서 나왔는지 기록');
  // 떨어진 별은 안 줌 (운이 가장 좋아도)
  const real = Math.random; Math.random = () => 0;
  try { g.state.stars.fallen = [{ id: 901, di: 1, dj: 1 }]; assert.equal(g.collectStar(901, NIGHT).map, undefined); } finally { Math.random = real; }
  assert.equal(maps(), 1);
  // 별폭풍 유성은 안 줌 · 레벨 24 전엔 안 줌
  g.buffOn = (k) => k === 'storm'; assert.equal(g.catchStar(later(9), seq(0)).map, undefined); assert.equal(maps(), 1);
  const low = withObs(); low.state.lifetime.coins = (levelNeed(MAP_LV - 1) + levelNeed(MAP_LV)) / 2;
  assert.equal(low.catchStar(NIGHT, seq(0)).map, undefined); assert.equal(low.mapBag.length, 0);
});

test('🗺️ 이미 찾은 별자리를 또 찾으면 가끔 보물지도: 쉬운 하늘 3% · 중간 5% · 어려운 하늘 7.5% (처음 찾은 별자리는 빼고 · 레벨 24부터 · 별가루는 그대로)', () => {
  assert.deepEqual(SKY_MAP_P, [0.03, 0.05, 0.075]);
  const seq = (first) => { let n = 0; return () => (n++ ? 0.5 : first); }, find = (g, first, n = 9) => { g.skyOpen(NIGHT); g.state.stars.sky.n = n; return g.skyPick(...g.state.stars.sky.at, seq(first)); };
  const ready = (known) => { const g = withObs(); g.state.stars.skies = 5; g.state.stars.skyDay = 1e6; if (known) for (const c of CONSTELLATIONS.winter) g.state.stars.got[c.id] = c.pts.length; return g; };
  const a = ready(false), first = find(a, 0); assert.equal(first.prize.fresh, true); assert.equal(first.prize.map, undefined); assert.equal(a.mapBag.length, 0);
  const g = ready(true), no = find(g, 0.05); assert.equal(no.prize.fresh, false); assert.equal(no.prize.map, undefined); assert.equal(g.mapBag.length, 0);
  const yes = find(g, 0.049); assert.ok(yes.prize.dust > 0); assert.equal(g.mapBag.length, 1); assert.deepEqual(yes.prize.map, { star: g.mapBag[0].star, theme: g.mapBag[0].theme });
  assert.equal(g.state.log.filter((l) => /별자리가 고대 보물지도/.test(JSON.stringify(l))).length, 1);
  for (const [n, p] of [[3, 0.03], [6, 0.05], [12, 0.075]]) { assert.equal(find(ready(true), p, n).prize.map, undefined); assert.ok(find(ready(true), p - 0.001, n).prize.map, `${n}`); }
  const low = ready(true); low.state.lifetime.coins = (levelNeed(MAP_LV - 1) + levelNeed(MAP_LV)) / 2; assert.equal(find(low, 0).prize.map, undefined);
});

test('🔭 화면용 starsView · 구경 화면엔 별 기록이 나가지 않음', async () => {
  const g = withObs();
  g.advanceStars(12 * 3600, false, at(12, 13, 6));
  const v = g.view();
  assert.equal(v.stars.fallen.length, STAR_FALL_MAX);
  assert.ok(v.stars.fallen.every((f) => typeof f.id === 'number' && typeof f.di === 'number'));
  assert.deepEqual(Object.keys(v.stars.done), ['spring', 'summer', 'autumn', 'winter']);
  const { visitView } = await import('../src/village.js');
  assert.equal(visitView(v).stars, undefined);
  assert.ok(visitView(v).decor.some((d) => d.id === 'observatory'), '관측소 모습은 보임');
});

test('🌠 세계수 희귀 카드 별폭풍: 5분 동안 관측소·밤 없이도 유성을 잡아 ✨ 별가루', () => {
  const card = TREE_CARDS.find((x) => x.id === 'starstorm');
  assert.equal(card.rarity, 'rare'); assert.ok(card.w > 0); assert.equal(card.buff, 'storm'); assert.equal(card.dur, 5);
  const g = newGame(); g.state.lifetime.coins = (levelNeed(18) + levelNeed(19)) / 2; // 관측소 없는 Lv.18 농장, 낮 (레벨업 선물이 섞이지 않게 구간 한가운데)
  g.state.decor.push({ id: 'world-tree', uid: 9002, i: 20, j: 20 });
  assert.equal(g.catchStar(DAY).ok, false, '별폭풍 없이 관측소가 없으면 안 됨');
  // Lv.18 · 상인 없음: 상인 카드도 뽑기 후보
  const pool = TREE_CARDS.filter((x) => x.w > 0 && x.id !== 'treasure'), i = pool.findIndex((x) => x.id === 'starstorm'), tot = pool.reduce((a, x) => a + x.w, 0), before = pool.slice(0, i).reduce((a, x) => a + x.w, 0);
  const r = g.drawTreeCard(() => (before + 0.5) / tot, DAY);
  assert.equal(r.card.id, 'starstorm');
  assert.equal(r.card.leftMs, 5 * 60 * 1000);
  assert.equal(g.treeView(DAY).buffs.find((b) => b.k === 'storm').card, 'starstorm');
  const c0 = g.state.coins, s0 = g.state.res.sun;
  const a = g.catchStar(DAY + 6000);
  assert.equal(a.ok, true); assert.equal(a.storm, true); assert.equal(a.dust, 1);
  assert.equal(g.state.coins - c0, Math.round(g.dustCoins * STORM_DUST_K), '별가루 하나보다 적게');
  assert.equal(g.state.res.sun - s0, Math.floor(g.dustSun * STORM_DUST_K));
  assert.ok(g.state.coins - c0 < g.dustCoins);
  assert.equal(g.catchStar(DAY + 9000).ok, false, '12초 안에 또는 안 됨');
  assert.equal(g.catchStar(DAY + 6000 + STORM_CATCH_GAP_S * 1000).ok, true);
  assert.equal(g.catchStar(DAY + 5 * 60 * 1000 + 60_000).ok, false, '끝나면 다시 관측소가 있어야 함');
  assert.deepEqual(g.state.stars.got, {}, '별자리는 켜지 않음');
});
