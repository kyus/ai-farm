// 📮 심부름센터: 코인을 내면 특등급 주문을 바로 한 장 — `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, DECOR_LEVELS, ERRAND, ERRAND_LV, ERRAND_PRICE, ERRAND_DAY, ERRAND_GIFT, GOURMET_NAME, BOX_HEARTS, REGULAR_STEPS, KITCHEN_BOXES, CROPS, levelNeed } from '../src/game.js';

const sig2 = (v) => { const e = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / e) * e; };
// 창고·게시판·특등급 작물·코인이 있는 농장. center: 심부름센터를 지어 둘지
const farm = (center = true) => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-errand-')), 'save.json'));
  const s = g.state;
  s.buildings.barn = s.buildings.barn || { i: 30, j: 30 };
  s.decor.push({ uid: 9001, id: 'order-board', i: 20, j: 20 });
  if (center) s.decor.push({ uid: 9002, id: ERRAND, i: 24, j: 20 });
  s.stock['prem-blueberry'] = 100; s.coins = 1e12;
  return g;
};

test('📮 심부름센터: 하나뿐인 3×3 건축물 · Lv.18', () => {
  const d = DECOR.find((x) => x.id === ERRAND);
  assert.ok(d && d.cat === 'fx' && d.max === 1 && d.foot === 3 && d.cost > 0);
  assert.ok(DECOR_LEVELS[ERRAND_LV].includes(ERRAND));
  for (const b of KITCHEN_BOXES) { const c = CROPS.find((x) => x.id === b.likes); assert.ok(c && !c.golden && c.level <= ERRAND_LV, `${b.id} 좋아하는 작물은 Lv.${ERRAND_LV} 안에`); }
});

test('📮 값: 레벨 요구치 × 비율 · 그날 부를수록 두 배 · 다음 날 처음 값', () => {
  const g = farm();
  assert.ok(g.orderSlots > 0, '게시판 자리');
  const base = sig2(levelNeed(Math.max(g.level, ERRAND_LV)) * ERRAND_PRICE), day = new Date(2026, 11, 26, 10).getTime();
  assert.equal(g.errandCost(day), base);
  const c0 = g.state.coins, r = g.callErrand(null, day);
  assert.ok(r.ok, r.error); assert.equal(r.from, GOURMET_NAME); assert.equal(g.state.coins, c0 - base);
  assert.ok(g.state.orders.some((o) => o.gourmet));
  assert.equal(g.errandCost(day + 1000), base * ERRAND_DAY, '두 번째는 두 배');
  assert.equal(g.errandCost(day + 86400_000), base, '다음 날엔 처음 값');
});

test('📮 부르기 조건: 건물 · 특등급 주문이 이미 있으면 안 됨 · 골라 부르면 코인 + 그 이웃이 좋아하는 특등급 작물', () => {
  assert.equal(farm(false).callErrand().ok, false, '건물 없으면 안 됨');
  const g = farm();
  assert.equal(g.callErrand('fire').ok, false, '하트 11개 전엔 못 고름');
  g.state.regulars = { '식당 주인': REGULAR_STEPS[BOX_HEARTS - 1] };
  assert.equal(g.callErrand('fire').ok, false, '좋아하는 특등급 작물(토마토)이 없으면 못 고름');
  g.state.stock['prem-tomato'] = ERRAND_GIFT + 2;
  const c0 = g.state.coins, cost = g.errandCost(), r = g.callErrand('fire');
  assert.ok(r.ok, r.error); assert.equal(r.from, '식당 주인'); assert.equal(r.pick, 'fire');
  assert.equal(g.state.coins, c0 - cost, '코인은 아무나 부르기와 같은 값');
  assert.equal(g.state.stock['prem-tomato'], 2, '특등급 토마토가 빠짐');
  assert.equal(g.callErrand().ok, false, '게시판에 특등급 주문이 있으면 못 부름');
  g.state.orders = g.state.orders.filter((o) => !o.gourmet);
  g.state.coins = 0;
  assert.equal(g.callErrand().ok, false, '코인이 모자라면 안 됨');
});
