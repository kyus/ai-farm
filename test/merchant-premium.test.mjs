// ✨🛒 떠돌이 상인의 특등급 귀한 물건: 계절 한정 4종 · 특등급 작물을 받고만 · 못 바꾸면 다음 방문에 다시 · 가졌으면 특등급 웃돈 매입
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  Game, DECOR, LEVELS, MERCHANT_LEVEL, PREMIUM_MIN, PREMIUM_COST, PREMIUM_RARES, PREMIUM_PREFIX,
  TEAHOUSE_PREMIUM_COST, CELLAR_SHARE, ICE_TREAT, BUNGEO_PREMIUM_EXTRA, MERCHANT_BUY_MULT, MERCHANT_TRADES, SEASON_MAX, SEASON_WANT_GROW, seasonStack,
  PREMIUM_FERT, FERT_REPEAT, CROPS,
} from '../src/game.js';

const fresh = () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json'));
  g.state.lifetime.coins = LEVELS[MERCHANT_LEVEL + 5];
  return g;
};
const rareRows = (rows) => rows.filter((x) => x.premium);
const place = (g, id) => g.state.decor.push({ id, i: 40, j: 40, flip: false, uid: 9000 + g.state.decor.length });

test('✨ 귀한 물건은 계절마다 하나씩, 보통 교환 자리엔 안 나옴', () => {
  assert.deepEqual(Object.keys(PREMIUM_RARES).sort(), ['autumn', 'spring', 'summer', 'winter']);
  for (const [season, id] of Object.entries(PREMIUM_RARES)) {
    const d = DECOR.find((x) => x.id === id);
    assert.ok(d && d.premiumRare && d.merchant && d.season === season && d.foot >= 2, id);
  }
  const g = fresh();
  for (let k = 0; k < 50; k++) {
    const rows = g.makeTrades(Math.random).filter((x) => !x.premium);
    assert.ok(!rows.some((x) => DECOR.find((d) => d.id === x.item)?.premiumRare), '보통 자리에 섞이지 않음');
  }
});

test('✨ 특등급을 키울 수 없는 농장엔 안 나오고, 키울 수 있으면 확률로 그 계절 물건을 특등급 작물로', () => {
  const g = fresh(), season = g.seasonAt();
  assert.equal(rareRows(g.makeTrades(() => 0)).length, 0, '햇빛·물이 모자라고 특등급 밭도 없음');
  g.state.res.sun = PREMIUM_MIN + 1;
  assert.equal(rareRows(g.makeTrades(() => 0.99)).length, 0, '확률에 안 걸림');
  const [r] = rareRows(g.makeTrades(() => 0));
  assert.equal(r.item, PREMIUM_RARES[season]);
  assert.ok(!r.buy);
  const want = Object.entries(r.want);
  assert.ok(want.length >= 1 && want.length <= 2);
  for (const [id, n] of want) { assert.ok(id.startsWith(PREMIUM_PREFIX)); assert.ok(n >= 5); }
});

test('✨ 특등급을 넘기면 보관함으로 · 안 바꾸고 보내면 다음에 따로 챙겨 오지 않음', () => {
  const g = fresh(), s = g.state, now = Date.now(), item = PREMIUM_RARES[g.seasonAt()];
  s.res.sun = PREMIUM_MIN + 1;
  s.nextMerchantAt = now - 1;
  g.advanceMerchant(now, () => 0); // 늘 0 → 귀한 물건 자리가 생김
  assert.ok(s.merchant.trades.find((x) => x.premium));
  // 떠남 → 다음 방문에 확률에 안 걸리면 안 옴 (일부러 넘긴 걸 다시 들이밀지 않음)
  g.advanceMerchant(s.merchant.until);
  s.nextMerchantAt = now + 1;
  g.advanceMerchant(now + 2, () => 0.99);
  assert.equal(s.merchant.trades.find((x) => x.premium), undefined);
  g.advanceMerchant(s.merchant.until);
  s.nextMerchantAt = now + 3;
  g.advanceMerchant(now + 4, () => 0);
  const again = s.merchant.trades.find((x) => x.premium);
  assert.ok(again);
  // 모자라면 못 바꾸고, 채우면 보관함으로
  assert.equal(g.merchantTrade(again.k).ok, false);
  for (const [id, n] of Object.entries(again.want)) s.stock[id] = n;
  const res = g.merchantTrade(again.k);
  assert.equal(res.ok, true);
  assert.equal(s.inventory[item], 1);
  for (const id of Object.keys(again.want)) assert.ok(!s.stock[id]);
});

test('✨ 그 계절 물건은 다섯 채까지 — 가진 수만큼 달라는 특등급이 ×2 씩', () => {
  const g = fresh(), s = g.state, item = PREMIUM_RARES[g.seasonAt()];
  s.res.water = PREMIUM_MIN + 1;
  const total = (r) => Object.values(r.want).reduce((a, b) => a + b, 0);
  const [r0] = rareRows(g.makeTrades(() => 0));
  assert.equal(r0.item, item); assert.equal(r0.nth, 1);
  for (let n = 1; n < SEASON_MAX; n++) {
    s.inventory[item] = n;
    const [r] = rareRows(g.makeTrades(() => 0));
    assert.equal(r.item, item); assert.equal(r.nth, n + 1);
    assert.ok(Math.abs(total(r) - total(r0) * SEASON_WANT_GROW ** n) <= Object.keys(r.want).length, `${n}채 가졌을 때 ${total(r)} ≈ ${total(r0)} × ${SEASON_WANT_GROW ** n}`);
  }
});

test('✨ 효과는 채가 늘수록 1 + ln n 배 (다섯 채까지)', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => +seasonStack(n).toFixed(2)), [0, 1, 1.69, 2.1, 2.39, 2.61, 2.61]);
  const g = fresh(), s = g.state;
  s.buildings.barn ||= { i: 30, j: 30 };
  const cost = [], cellar = [], ice = [];
  for (let n = 1; n <= SEASON_MAX; n++) {
    for (const id of ['sakura-teahouse', 'wine-cellar', 'shaved-ice-stand']) place(g, id);
    cost.push(g.premiumCost); cellar.push(g.cellarCap); ice.push(g.iceMult);
  }
  assert.deepEqual(cost, [8, 6.6, 5.8, 5.2, 4.8]);
  assert.deepEqual(ice, [6, 9.5, 11.5, 12.9, 14]);
  assert.equal(cellar[0], Math.round(g.stockCap * CELLAR_SHARE));
  for (let k = 1; k < cellar.length; k++) assert.ok(cellar[k] > cellar[k - 1] && cellar[k] - cellar[k - 1] <= cellar[k - 1] - (cellar[k - 2] ?? 0), '늘지만 조금씩 덜');
});

test('✨ 다섯 채를 다 가졌으면 특등급 웃돈 매입', () => {
  const g = fresh(), s = g.state, item = PREMIUM_RARES[g.seasonAt()];
  s.res.water = PREMIUM_MIN + 1;
  s.inventory[item] = SEASON_MAX;
  const [r] = rareRows(g.makeTrades(() => 0));
  assert.ok(r.buy && !r.item);
  const [id, n] = Object.entries(r.want)[0];
  assert.equal(r.coins, Math.round(n * g.itemPay(id) * MERCHANT_BUY_MULT));
});

test('✨ 효과: 🌸 찻집 — 특등급으로 키우는 비용이 줄어듦', () => {
  const g = fresh();
  assert.equal(g.premiumCost, PREMIUM_COST);
  place(g, 'sakura-teahouse');
  assert.equal(g.premiumCost, TEAHOUSE_PREMIUM_COST);
  assert.equal(g.view().premium.cost, TEAHOUSE_PREMIUM_COST);
});

test('✨ 효과: 🍷 저장고 — 특등급 작물은 창고 한도와 따로, 창고의 30% 만큼', () => {
  const g = fresh(), s = g.state;
  s.buildings.barn ||= { i: 30, j: 30 };
  const cap = g.stockCap, P = PREMIUM_PREFIX + 'carrot';
  assert.ok(cap > 0);
  assert.equal(g.storeCrop('carrot', cap), cap);
  assert.equal(g.storeCrop(P), 0, '저장고가 없으면 특등급도 창고 자리를 같이 씀 (꽉 참)');
  assert.equal(g.cellarCap, 0);
  place(g, 'wine-cellar');
  assert.equal(g.cellarCap, Math.round(cap * CELLAR_SHARE));
  assert.equal(g.stockTotal, cap, '특등급은 창고 개수에서 빠짐');
  assert.equal(g.storeCrop(P, cap), g.cellarCap, '저장고 자리만큼만 들어감');
  assert.equal(g.storeCrop(P), 0, '저장고도 차면 더는 안 들어감');
  assert.equal(g.storeCrop('carrot'), 0, '보통 작물 자리는 그대로 꽉 참');
  assert.equal(g.view().cellarCap, g.cellarCap);
});

test('✨ 효과: 🐟 붕어빵 — 특등급 칸을 4번 거두면 특등급이 하나 더', () => {
  const g = fresh(), s = g.state;
  s.buildings.barn ||= { i: 30, j: 30 };
  const P = PREMIUM_PREFIX + 'carrot', grow = () => { s.plots[0] = { ...s.plots[0], crop: 'carrot', progress: 1e9, premium: true }; };
  const reap = (n) => { for (let k = 0; k < n; k++) { grow(); assert.equal(g.harvest(0).ok, true); } };
  reap(4);
  assert.equal(s.stock[P], 4, '가게가 없으면 거둔 만큼');
  place(g, 'bungeoppang-stall');
  reap(Math.round(1 / BUNGEO_PREMIUM_EXTRA));
  assert.equal(s.stock[P], 4 + Math.round(1 / BUNGEO_PREMIUM_EXTRA) + 1, '4번에 한 번꼴로 특등급 하나 더');
});

test('✨ 효과: 🍧 빙수 한턱 — 2시간에 한 번, 5분 동안 작물이 6배로', () => {
  const g = fresh(), s = g.state;
  assert.equal(g.iceTreat().ok, false, '노점이 없으면 못 냄');
  assert.equal(g.view().iceTreat, null);
  place(g, 'shaved-ice-stand');
  const base = g.growthSpeed, now = Date.now();
  const r = g.iceTreat(now);
  assert.equal(r.ok, true);
  assert.equal(r.leftMs, ICE_TREAT.min * 60_000);
  assert.ok(Math.abs(g.growthSpeed - base * ICE_TREAT.mult) < 1e-9, '효과 중엔 성장 ×6');
  assert.equal(g.iceTreat(now + 1000).ok, false, '식는 동안은 다시 못 냄');
  assert.ok(g.view().iceTreat.readyIn > 0);
  s.iceTreat.until = Date.now() - 1;
  assert.ok(Math.abs(g.growthSpeed - base) < 1e-9, '끝나면 원래대로');
  assert.equal(g.iceTreat(now + ICE_TREAT.gapH * 3600_000).ok, true, '2시간 뒤엔 다시');
});

test('✨ 귀한 물건은 따로 한 줄 더 붙지 않고 보통 교환 세 자리 중 하나를 차지', () => {
  const g = fresh();
  g.specialReady = () => false; // ✨ 특상품 줄은 따로 시험 (theme-sets) — 여기선 보통 교환 자리만 셈
  g.state.res.sun = PREMIUM_MIN;
  const count = (rows) => rows.filter((x) => !x.ticket).length;
  let seen = 0;
  for (let k = 0; k < 200; k++) {
    const rows = g.makeTrades(Math.random);
    assert.equal(count(rows), MERCHANT_TRADES, '귀한 물건이 나와도 줄 수 그대로');
    assert.deepEqual(rows.map((x) => x.k), rows.map((_, n) => n), '교환 번호는 줄 순서대로');
    if (rows.some((x) => x.premium)) seen++;
  }
  assert.ok(seen > 20 && seen < 120, `가끔만 나옴 (${seen}/200)`);
});

test('✨🧪 특등급 칸은 비료도 PREMIUM_FERT 배 — 손으로·밭 전체·물비료 모두', () => {
  const g = fresh(), s = g.state, pumpkin = CROPS.find((c) => c.id === 'pumpkin');
  s.res.fert = 10_000;
  s.plots[0] = { crop: 'pumpkin', progress: 0, last: 'pumpkin', premium: 'water' };
  s.plots[1] = { crop: 'pumpkin', progress: 0, last: 'pumpkin' };
  let r = g.fertilize(0); assert.ok(r.ok, r.error); assert.equal(r.spent, pumpkin.fert * PREMIUM_FERT);
  r = g.fertilize(0); assert.equal(r.spent, pumpkin.fert * FERT_REPEAT * PREMIUM_FERT, '두 번째도 ×3 × 특등급');
  r = g.fertilize(1); assert.equal(r.spent, pumpkin.fert, '보통 칸은 그대로');
  s.res.fert = pumpkin.fert * PREMIUM_FERT - 1;
  s.plots[2] = { crop: 'pumpkin', progress: 0, last: 'pumpkin', premium: 'water' };
  assert.ok(!g.fertilize(2).ok, '특등급 값만큼 없으면 못 줌');
});

test('✨🌱 특등급 웃돈에도 씨앗 절약이 들어감 (하한 아래로는 안 감)', () => {
  const g = fresh(), s = g.state, corn = CROPS.find((c) => c.id === 'corn');
  s.res.sun = 0; s.res.water = PREMIUM_MIN * 10;
  s.fields[0].premium = true;
  const spent = (lv) => {
    s.upgrades.seedSave = lv;
    s.plots[0] = { crop: 'corn', progress: 0, last: 'corn' };
    const w0 = s.res.water; g.autoPremium(0); return w0 - s.res.water;
  };
  assert.equal(spent(0), Math.ceil(corn.cost.water * g.premiumCost));
  assert.equal(spent(10), Math.ceil(corn.cost.water * g.premiumCost * 0.96 ** 10));
  assert.equal(spent(20), Math.ceil(corn.cost.water * g.premiumCost * 0.96 ** 20), 'Lv.20 (×0.44)은 하한 0.4 위');
});
