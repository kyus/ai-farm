// 🎁 이웃 꾸러미 (특등급 주문의 답례): `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, DECOR, DECOR_CATS, KITCHEN_BOXES, BOX_HEARTS, GOURMET_GIFT, GOURMET_NAME, REGULAR_STEPS } from '../src/game.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-box-')), 'save.json'));
const withPremium = (g) => { g.state.stock['prem-blueberry'] = 100; g.state.coins = 1e9; return g; };
// 특등급 주문을 만들되 마지막 세 굴림(누가, 꾸러미가 붙나)만 정함 — 앞 굴림은 0.5. 굴림 순서: … 누가 → 티켓 → 꾸러미
const ask = (g, who, roll) => {
  let calls = 0;
  g.makeGourmet(() => { calls++; return 0.5; });
  g.state.nextOrder--;
  let k = 0;
  return g.makeGourmet(() => { k++; return k === calls - 2 ? who : k === calls ? roll : 0.5; });
};

test('🎁 이웃 꾸러미: 사람마다 꾸러미 하나 · 넷씩 · 자기 탭 · 코인·상인으로는 못 얻음', () => {
  assert.ok(KITCHEN_BOXES.length >= 5);
  assert.ok(KITCHEN_BOXES.every((b) => b.items.length === 4));
  assert.equal(new Set(KITCHEN_BOXES.map((b) => b.from)).size, KITCHEN_BOXES.length, '한 사람에 꾸러미 하나');
  assert.equal(KITCHEN_BOXES[0].from, GOURMET_NAME);
  assert.ok(DECOR_CATS.some((c) => c.id === 'gourmet'));
  assert.equal(new Set(DECOR.map((d) => d.id)).size, DECOR.length, 'id 겹침 없음');
  for (const b of KITCHEN_BOXES) for (const [id] of b.items) {
    const d = DECOR.find((x) => x.id === id);
    assert.ok(d.box === b.id && d.boxFrom === b.from && d.cat === 'gourmet' && d.cost == null && d.noTrade, id);
    assert.ok(fs.existsSync(`public/assets/props/${id}.webp`), `${id} 그림`);
  }
  assert.equal(withPremium(newGame()).buyDecor('stone-oven').ok, false, '상점에선 안 삼');
});

test('🍽️ 특등급 주문: 처음엔 루이만 · 하트 💛(11개) 단골이 되면 그 이웃도 냄', () => {
  const g = withPremium(newGame());
  assert.deepEqual(g.premiumAskers().map((b) => b.from), [GOURMET_NAME]);
  g.state.regulars = { '식당 주인': REGULAR_STEPS[BOX_HEARTS - 2] }; // 하트 10개
  assert.deepEqual(g.premiumAskers().map((b) => b.from), [GOURMET_NAME], '보라 하트까진 아직');
  g.state.regulars['식당 주인'] = REGULAR_STEPS[BOX_HEARTS - 1]; // 하트 11개
  g.state.regulars['지나가던 손님'] = 999; // 꾸러미가 없는 사람은 안 냄
  assert.deepEqual(g.premiumAskers().map((b) => b.from), [GOURMET_NAME, '식당 주인']);
  const o = ask(g, 0.99, 0);
  assert.equal(o.from, '식당 주인'); assert.ok(o.gourmet); assert.equal(o.box, 'fire');
  assert.ok(Object.keys(o.items).every((id) => id.startsWith('prem-')), '특등급만');
});

test('🍽️ 꾸러미: 확률로 붙음 · 납품하면 그 꾸러미 넷 중 하나가 보관함으로 · 또 나와도 쌓임', () => {
  const g = withPremium(newGame());
  assert.equal(ask(g, 0, GOURMET_GIFT + 0.01).box, undefined, '확률을 못 넘으면 없음');
  const o = ask(g, 0, GOURMET_GIFT - 0.01);
  assert.equal(o.box, 'louis');
  const mine = KITCHEN_BOXES[0].items.map(([id]) => id), got = {};
  for (let n = 0; n < 12; n++) {
    g.state.orders.push({ ...o, id: 1000 + n, items: { 'prem-blueberry': 1 } });
    const r = g.deliverOrder(1000 + n);
    assert.ok(r.ok && r.gourmet); assert.ok(mine.includes(r.gift), r.gift);
    got[r.gift] = (got[r.gift] || 0) + 1;
  }
  assert.deepEqual(Object.fromEntries(mine.filter((id) => got[id]).map((id) => [id, g.state.inventory[id]])), Object.fromEntries(Object.entries(got).filter(([id]) => mine.includes(id))), '받은 만큼 쌓임');
});

test('🍽️ 꾸러미 없는 특등급 주문(예전 것 포함)도 그대로 납품', () => {
  const g = withPremium(newGame());
  g.state.orders.push({ id: 7, from: GOURMET_NAME, items: { 'prem-blueberry': 2 }, coins: 500, fert: 0, ticket: false, expires: Date.now() + 3600_000, kind: 'coins', gourmet: true });
  const r = g.deliverOrder(7);
  assert.ok(r.ok); assert.equal(r.gift, undefined);
});

test('🍽️ 특등급 주문 개수: 파인애플 평균 100개 · 짧게 자라는 작물일수록 더 많이 · 창고 한도의 절반까지', async () => {
  const { CROPS, GOURMET_QTY, GOURMET_REF_GROW, GOURMET_CAP_SHARE } = await import('../src/game.js');
  const want = (crop, barn = 20) => {
    const g = newGame(), s = g.state;
    s.buildings.barn ||= { i: 14, j: 6 }; s.upgrades.barn = barn;
    s.stock = { ['prem-' + crop]: 1 };
    let k = 0;
    const o = g.makeGourmet(() => (++k === 1 ? 0.9 : 0.5)); // 첫 굴림 0.9 → 한 종류 · 개수 굴림 0.5 → 예전 12개
    return [o.items['prem-' + crop], g.stockCap];
  };
  assert.equal(want('pineapple')[0], 100);
  const c = CROPS.find((x) => x.id === 'carrot');
  assert.equal(want('carrot')[0], Math.round(12 * GOURMET_QTY * Math.sqrt(GOURMET_REF_GROW / c.grow)));
  assert.ok(want('carrot')[0] > want('strawberry')[0] && want('strawberry')[0] > want('pineapple')[0]);
  const [n, cap] = want('carrot', 1);
  assert.equal(n, Math.floor(cap * GOURMET_CAP_SHARE), '작은 창고: 한도의 절반');
});
