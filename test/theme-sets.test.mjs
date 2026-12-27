// 🎪 테마 소품 묶음 · ✨ 특상품 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, THEME_SETS, SPECIALS, SPECIAL_CHANCE, SPECIAL_CREW, levelNeed, MASTERY_STEPS } from '../src/game.js';

function newGame(lv = 30) {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  g.state.lifetime.coins = levelNeed(lv);
  return g;
}
const byId = Object.fromEntries(DECOR.map((d) => [d.id, d]));
const place = (g, id, i = 30, j = 30) => g.state.decor.push({ id, i, j, flip: false, uid: g.state.nextUid++ });

test('묶음마다 소품이 DECOR 에 있고 그림이 있음 · 특상품은 코인으로 못 삼', () => {
  for (const st of THEME_SETS) {
    for (const [id] of st.items) {
      const d = byId[id];
      assert.ok(d && d.cat === 'sets' && d.set === st.id && d.level === st.level && d.cost > 0, id);
      assert.ok(fs.existsSync(`public/assets/props/${id}.webp`), id);
    }
    for (const [id] of st.special) {
      const d = byId[id];
      assert.ok(d && d.special && d.cost == null && d.noTrade && !d.max, id) // 여러 개 둘 수 있음;
      assert.ok(SPECIALS[id], `${id} 특상품 규칙`);
      assert.ok(fs.existsSync(`public/assets/props/${id}.webp`), id);
    }
  }
  // 값은 레벨이 오를수록 비쌈
  const first = THEME_SETS.map((st) => byId[st.items[0][0]].cost / (st.items[0][2] || 1));
  assert.ok(first.every((v, k) => !k || v > first[k - 1]));
});

test('특상품: 조건·레벨 없이 상인이 가져올 수 있음', () => {
  assert.equal(newGame().specialReady('camp-tent'), true);
  assert.equal(newGame(12).specialReady('fountain-gazebo'), true, '정원 장인 묶음(Lv.30) 전이라도');
});

test('상인: 특상품을 맨 위에 한 줄 (방문마다 같은 확률) → 안 바꾸면 다시 챙겨 오지 않음 → 교환하면 보관함', () => {
  const g = newGame();
  g.specialReady = (id) => id === 'camp-tent'; // 한 가지만 후보로 두고 흐름을 봄
  // 확률에 안 걸리면 몇 번이 지나도 안 옴 (꼭 오는 것 없음)
  for (let k = 0; k < 10; k++) assert.equal(g.specialRow(() => SPECIAL_CHANCE), null);
  const row = g.specialRow(() => SPECIAL_CHANCE - 0.01);
  assert.equal(row.item, 'camp-tent');
  assert.deepEqual(row.want, { 'prem-corn': 40, 'prem-pumpkin': 30 });
  // makeTrades 에서는 맨 위
  const rows = g.makeTrades(() => 0.1);
  assert.equal(rows[0].special, true);
  assert.equal(rows[0].k, 0);
  // 안 바꾸고 보내면 다음 방문에 따로 챙겨 오지 않음 (그때 확률로만)
  g.state.merchant = { trades: rows, until: Date.now() - 1, seen: Date.now() };
  g.advanceMerchant(Date.now());
  assert.equal(g.specialRow(() => SPECIAL_CHANCE), null, '일부러 넘긴 특상품이 다시 따라오지 않음');
  const again = g.specialRow(() => 0);
  assert.equal(again.item, 'camp-tent');
  // 교환
  g.state.merchant = { trades: [{ ...again, k: 0 }], until: Date.now() + 60_000, seen: Date.now() };
  assert.equal(g.merchantTrade(0).ok, false, '특등급이 모자람');
  g.state.stock['prem-corn'] = 40; g.state.stock['prem-pumpkin'] = 30;
  const r = g.merchantTrade(0);
  assert.ok(r.ok && r.special);
  assert.equal(g.state.inventory['camp-tent'], 1);
  assert.ok(g.state.special.got['camp-tent']);
  // 받은 뒤에도 같은 확률로 또 → 여러 개
  assert.equal(g.specialRow(() => SPECIAL_CHANCE), null);
  const more = g.specialRow(() => 0);
  assert.equal(more?.item, 'camp-tent');
  g.state.merchant = { trades: [{ ...more, k: 0 }], until: Date.now() + 60_000, seen: Date.now() };
  g.state.stock['prem-corn'] = 40; g.state.stock['prem-pumpkin'] = 30;
  assert.ok(g.merchantTrade(0).ok);
  assert.equal(g.state.inventory['camp-tent'], 2, '두 개째');
});

test('상인: 특상품은 받았든 안 받았든 모두 같은 확률로 고름', () => {
  const g = newGame(), ids = [...Object.keys(SPECIALS), ...(g.mapsOut ? ['map'] : [])]; // 레벨 24부터는 보물지도도
  g.state.inventory['camp-tent'] = 1; // 하나는 이미 가짐
  const seen = ids.map((_, k) => { let n = 0; const r = g.specialRow(() => (n++ ? (k + 0.5) / ids.length : 0)); return r.item || (r.map && 'map'); });
  assert.deepEqual(seen, ids, '받은 것(camp-tent)도 다른 것과 똑같이 뽑힘');
});

test('💐 꽃 수레는 명인 작물 중에서 달라고 함', () => {
  const g = newGame();
  const top = MASTERY_STEPS.at(-1);
  g.state.mastery = { carrot: top, tomato: top, corn: top };
  g.specialReady = (id) => id === 'flower-cart';
  const row = g.specialRow(() => 0);
  assert.equal(row.item, 'flower-cart');
  assert.equal(Object.keys(row.want).length, 2);
  assert.ok(Object.keys(row.want).every((id) => ['prem-carrot', 'prem-tomato', 'prem-corn'].includes(id)));
});

test(`🍭 일꾼 ${SPECIAL_CREW}명 넘게 함께 일한 날은 하루 한 번만 셈`, () => {
  const g = newGame();
  const crew = Array.from({ length: SPECIAL_CREW }, (_, k) => ({ id: `s${k}`, project: 'a' }));
  g.tick(crew);
  g.tick(crew);
  assert.equal(g.state.crewDays.n, 1, '같은 날 여러 번 일해도 하루');
  g.state.crewDays.last = '1999-01-01'; // 다른 날이었던 셈
  g.tick(crew.slice(0, SPECIAL_CREW - 1));
  assert.equal(g.state.crewDays.n, 1, `${SPECIAL_CREW}명이 안 되면 안 셈`);
  g.tick(crew);
  assert.equal(g.state.crewDays.n, 2);
});

test('보기에 묶음·특상품이 실림', () => {
  const g = newGame();
  const v = g.view();
  assert.equal(v.themeSets.length, THEME_SETS.length);
  assert.equal(v.specials['fountain-gazebo'].ready, true);
});

test('🦢 백조 보트 선착장은 물길·호수와 맞닿은 땅에만 놓고 옮김', () => {
  const g = newGame(), s = g.state;
  s.inventory['swan-dock'] = 2;
  const far = g.placeDecor({ id: 'swan-dock', i: 40, j: 40 });
  assert.equal(far.ok, false, '물이 없는 땅엔 못 놓음');
  assert.match(far.error || far.msg || '', /물길·호수와 맞닿은/);
  s.ground['41,40'] = 'water';
  assert.ok(g.placeDecor({ id: 'swan-dock', i: 40, j: 40 }).ok, '옆 칸이 물길이면 놓임');
  const d = s.decor.find((x) => x.id === 'swan-dock');
  assert.equal(g.moveDecor({ uid: d.uid, i: 44, j: 44 }).ok, false, '물에서 먼 곳으로는 못 옮김');
  s.ground['44,45'] = 'water';
  assert.ok(g.moveDecor({ uid: d.uid, i: 44, j: 44 }).ok, '다른 물가로는 옮김');
});
