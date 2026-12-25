// 📉 시장 시세 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, CROPS, levelNeed, marketMul, MARKET_LEVEL, MARKET_SHARE, MARKET_FLOOR, MARKET_HALF_H, MARKET_BASE } from '../src/game.js';

function newGame(lv = MARKET_LEVEL) {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  g.state.lifetime.coins = levelNeed(lv);
  g.inSeason = () => false;
  g.onSnack = () => false;
  return g;
}
const H = 3600e3;
const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));

test('몫이 기준 아래면 제값, 넘으면 내려가고 바닥 아래로는 안 내려감', () => {
  assert.equal(marketMul(MARKET_SHARE), 1);
  assert.ok(marketMul(0.7) < 1 && marketMul(0.7) > marketMul(0.9));
  assert.equal(marketMul(1), Math.max(MARKET_FLOOR, MARKET_SHARE ** 0.7));
  assert.ok(marketMul(1e9) >= MARKET_FLOOR);
});

test('한 작물만 많이 거두면 그 작물 값만 내려가고 레벨 값도 같이', () => {
  const g = newGame(), now = Date.now();
  const base = (g.state.plots.length || 0) * MARKET_BASE;
  g.marketAdd('pineapple', Math.ceil((base * 20) / CROP.pineapple.sell), now);
  const m = g.marketFactor('pineapple', now);
  assert.ok(m < 0.7, `파인애플 시세 ${m}`);
  assert.equal(g.marketFactor('grape', now), 1);
  assert.equal(g.cropSell('pineapple', now), Math.round(CROP.pineapple.sell * m));
  assert.equal(g.cropSellRaw('pineapple', now), CROP.pineapple.sell);
  // 다른 작물을 섞어 거두면 몫이 줄어 값이 돌아옴
  g.marketAdd('grape', Math.ceil((base * 20) / CROP.grape.sell), now);
  assert.ok(g.marketFactor('pineapple', now) > m);
});

test('시간이 지나면 풀린 양이 줄어 값이 돌아옴', () => {
  const g = newGame(), now = Date.now();
  g.marketAdd('pineapple', 5000, now);
  const m0 = g.marketFactor('pineapple', now);
  assert.ok(Math.abs(g.marketNow(now + MARKET_HALF_H * H).total - 5000 * CROP.pineapple.sell / 2) < 1);
  assert.ok(g.marketFactor('pineapple', now + 30 * H) > m0);
  assert.equal(g.marketFactor('pineapple', now + 100 * H), 1);
});

test(`Lv.${MARKET_LEVEL} 아래에서는 시세가 늘 제값 (기록은 쌓아 둠)`, () => {
  const g = newGame(MARKET_LEVEL - 1), now = Date.now();
  g.marketAdd('grape', 100000, now);
  assert.equal(g.marketFactor('grape', now), 1);
  assert.ok(g.state.market.g.grape > 0);
});

test('수확하면 거둔 개수만큼 시장에 풀리고, 그때 시세로 레벨이 오름', () => {
  const g = newGame(), now = Date.now();
  g.marketAdd('pineapple', 2000, now); // 너무 많이 넣으면 몇 ms 사이 줄어드는 양이 한 개 값보다 커져 들쭉날쭉
  const price = g.cropSell('pineapple');
  assert.ok(price < CROP.pineapple.sell);
  g.state.plots[0] = { crop: 'pineapple', progress: CROP.pineapple.grow, last: 'pineapple' };
  const lc = g.state.lifetime.coins, before = g.marketNow().g.pineapple;
  assert.ok(g.harvest(0).ok);
  assert.equal(g.state.lifetime.coins - lc, price);
  const units = (g.marketNow().g.pineapple - before) / CROP.pineapple.sell; // 덤까지 거둔 개수
  assert.ok(units >= 0.9 && Math.abs(units - Math.round(units)) < 0.1, `시장에 풀린 개수 ${units}`);
});

test('알아서 심기: 밭이 한 작물로 가득하면 다른 비싼 작물을 섞어 심음', () => {
  const g = newGame(30);
  const n = 40;
  g.state.plots = Array.from({ length: n }, () => ({ crop: 'pineapple', progress: 0, last: 'pineapple', auto: true }));
  assert.equal(g.smartCrop(0), 'grape', '파인애플만 있으면 포도');
  // 셋에 둘이 포도면 다시 파인애플 (파인애플이 시장의 절반 아래)
  g.state.plots.forEach((p, k) => { if (k % 3) { p.crop = p.last = 'grape'; } });
  assert.equal(g.smartCrop(0), 'pineapple');
  // 시세가 안 도는 레벨에선 예전처럼 가장 비싼 작물
  const low = newGame(MARKET_LEVEL - 1);
  low.state.lifetime.coins = levelNeed(MARKET_LEVEL) - 1;
  low.state.plots = g.state.plots.map((p) => ({ ...p, crop: 'grape', last: 'grape' }));
  assert.equal(low.smartCrop(0), 'grape');
});

test('보기(view)에 작물마다 시세를 실음', () => {
  const g = newGame(), now = Date.now();
  g.marketAdd('pineapple', 100000, now);
  const v = g.view();
  const pa = v.crops.find((c) => c.id === 'pineapple'), gr = v.crops.find((c) => c.id === 'grape');
  assert.ok(pa.market < 1);
  assert.equal(gr.market, 1);
});

test('값이 내려가기 시작하면 일지에 한 번만 알림', () => {
  const g = newGame(), now = Date.now();
  const n = () => g.state.log.filter((l) => String(l.k ?? l.text ?? l.msg ?? JSON.stringify(l)).includes('시장에 넘쳐')).length;
  g.marketAdd('pineapple', 100000, now);
  assert.equal(n(), 1);
  g.marketAdd('pineapple', 100, now);
  assert.equal(n(), 1, '내려가 있는 동안엔 다시 알리지 않음');
  g.marketAdd('pineapple', 1, now + 200 * H); // 제값으로 돌아온 뒤
  g.marketAdd('pineapple', 1e7, now + 200 * H);
  assert.equal(n(), 2, '돌아왔다가 다시 내려가면 또 알림');
});
