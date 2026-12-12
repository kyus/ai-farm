// 🔭 별 관측소 · 별자리 도감: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, levelNeed, nightSeconds, STAR_FALL_MAX, STAR_SHARE, STAR_DUST, STAR_SEASON_FERT, STAR_CATCH_GAP_S } from '../src/game.js';
import { CONSTELLATIONS, seasonStarTotal } from '../public/stars.js';
import { ACHIEVEMENTS } from '../src/records.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-stars-')), 'save.json'));
const at = (m, d, h) => new Date(2026, m - 1, d, h, 0, 0).getTime();
const NIGHT = at(12, 12, 23), DAY = at(12, 12, 13); // 겨울 밤 · 낮
// 관측소를 놓은 Lv.26 농장 (별 보상으로 레벨이 올라 선물이 섞이지 않게 레벨 구간 한가운데)
const withObs = () => { const g = newGame(); g.state.lifetime.coins = (levelNeed(26) + levelNeed(27)) / 2; g.state.decor.push({ id: 'observatory', uid: 9001, i: 20, j: 20 }); return g; };

test('🔭 별 관측소: Lv.26 랜드마크 · 1억 코인 · 하나만', () => {
  const d = DECOR.find((x) => x.id === 'observatory');
  assert.equal(d.cat, 'landmark');
  assert.equal(d.level, 26);
  assert.equal(d.cost, 100_000_000);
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

test('🔭 별 줍기: 지금 계절 별자리를 차례로 켜고, 완성하면 별 수 × 레벨 구간 몫 코인', () => {
  const g = withObs();
  g.advanceStars(12 * 3600, false, at(12, 13, 6));
  const first = g.state.stars.fallen[0].id;
  const r = g.collectStar(first, NIGHT);
  assert.equal(r.ok, true);
  assert.equal(r.season, 'winter');
  assert.deepEqual(r.lit, [{ id: 'snowman', k: 0 }]);
  assert.equal(g.collectStar(first, NIGHT).ok, false, '같은 별은 한 번만');
  const snow = CONSTELLATIONS.winter[0], star = g.starCoins;
  assert.equal(star, Math.max(100, Math.round((levelNeed(g.level + 1) - levelNeed(g.level)) * STAR_SHARE)));
  const c0 = g.state.coins;
  const r2 = g.addStars(snow.pts.length - 1, NIGHT);
  assert.deepEqual(r2.done, ['snowman']);
  assert.equal(g.state.coins - c0, star * snow.pts.length);
  assert.equal(g.state.stars.got.snowman, snow.pts.length);
  assert.equal(g.addStars(1, NIGHT).lit[0].id, CONSTELLATIONS.winter[1].id, '다음 별자리로');
});

test('🔭 계절을 다 채우면 🧪 덤, 그 뒤 별은 별가루(별 하나 몫의 반) · 업적', () => {
  const g = withObs();
  const f0 = g.state.res.fert;
  const r = g.addStars(seasonStarTotal('winter'), NIGHT);
  assert.equal(r.done.length, 8);
  assert.equal(r.seasonDone, true);
  assert.equal(g.state.res.fert - f0, STAR_SEASON_FERT);
  const c0 = g.state.coins, star = g.starCoins;
  const d = g.addStars(2, NIGHT);
  assert.equal(d.dust, 2);
  assert.equal(g.state.coins - c0, 2 * Math.max(100, Math.round(star * STAR_DUST)));
  assert.equal(g.starsView(NIGHT).done.winter, 8);
  const got = g.checkAchievements().map((a) => a.id);
  assert.ok(got.includes('star-1') && got.includes('star-season') && !got.includes('star-all'));
  assert.equal(ACHIEVEMENTS.find((a) => a.id === 'star-all').goal, Object.values(CONSTELLATIONS).flat().length);
  // 다른 계절은 그 계절에 (소원 우물로 계절을 바꿔도 그 계절 별자리가 켜짐)
  assert.equal(g.addStars(1, at(4, 10, 22)).lit[0].id, CONSTELLATIONS.spring[0].id);
});

test('🔭 지나가는 별 잡기: 밤·관측소일 때만 ⭐2, 너무 잦으면 거절', () => {
  const none = newGame();
  assert.equal(none.catchStar(NIGHT).ok, false);
  const g = withObs();
  assert.equal(g.catchStar(DAY).ok, false, '낮엔 안 됨');
  const r = g.catchStar(NIGHT);
  assert.equal(r.ok, true);
  assert.equal(r.n, 2);
  assert.equal(r.lit.length, 2);
  assert.equal(g.catchStar(NIGHT + 1000).ok, false, '곧바로 또는 안 됨');
  assert.equal(g.catchStar(NIGHT + STAR_CATCH_GAP_S * 1000).ok, true);
  assert.equal(g.state.stars.caught, 2);
  assert.equal(g.act({ type: 'catchStar' }).ok !== undefined, true);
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
