// 🗺️ 개척지: 공사 시작 조건 · 시간이 지나면 열림 · 열린 구역의 효과 (호수 = 물, 들판 = 햇빛·해바라기 두 배)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';
import { FRONTIER, FRONTIER_BY_ID, FRONTIER_BONUS, MEADOW, inMeadow } from '../public/frontier.js';
import { LAKE, isLake, shoreDist, setLakeOpen } from '../public/water.js';
import { rollFish, FISH_KINDS } from '../public/fish.js';

function newGame() {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  g.inSeason = () => false;
  return g;
}
const HOUR = 3600_000;

test('🗺️ 개척 공사: 레벨·코인이 돼야 시작, 한 번에 한 곳, 시간이 지나야 열림', () => {
  const g = newGame(), s = g.state, lake = FRONTIER_BY_ID.lake, meadow = FRONTIER_BY_ID.meadow, t0 = Date.now();
  s.coins = 1e12;
  assert.equal(g.startFrontier('lake', t0).ok, false, '레벨이 모자라면 못 함');
  s.levelFloor = 30;
  assert.equal(g.act({ type: 'startFrontier', id: 'nope' }).ok, false);
  const c0 = s.coins;
  assert.equal(g.startFrontier('lake', t0).ok, true);
  assert.equal(c0 - s.coins, lake.cost);
  assert.equal(g.startFrontier('lake', t0).ok, false, '같은 곳 두 번');
  assert.equal(g.startFrontier('meadow', t0).ok, false, '공사는 한 번에 한 곳');
  assert.equal(g.frontierView(t0).find((z) => z.id === 'meadow').st, 'wait');
  assert.equal(g.frontierView(t0).find((z) => z.id === 'lake').st, 'building');
  g.finishFrontier(t0 + lake.hours * HOUR - 1000);
  assert.equal(g.frontierOpen('lake'), false, '시간 전엔 안 열림');
  const ver = s.groundVer || 0;
  g.finishFrontier(t0 + lake.hours * HOUR);
  assert.equal(g.frontierOpen('lake'), true);
  assert.equal(s.groundVer, ver + 1, '바닥을 다시 그리게');
  assert.deepEqual(g.view().frontierOpen, ['lake']);
  assert.equal(g.startFrontier('lake').ok, false, '이미 열림');
  s.coins = meadow.cost - 1;
  assert.equal(g.startFrontier('meadow').ok, false, '코인 부족');
  setLakeOpen(false);
});

test('🏞️ 호숫가가 열리면 호수가 물이 되고 💧 +5%, 🌻 들판은 ☀️ +5%에 들판 안 해바라기를 두 배로', () => {
  const g = newGame(), s = g.state;
  const li = Math.round(LAKE.i - 0.5), lj = Math.round(LAKE.j - 0.5);
  assert.equal(isLake(li, lj), false, '열기 전엔 호수 자리도 땅');
  const w0 = g.decorBonus.water, sun0 = g.decorBonus.sun;
  s.frontier = { lake: { start: 0, done: 0, open: true } };
  g.syncFrontier();
  assert.equal(isLake(li, lj), true, '열리면 물');
  assert.ok(shoreDist(li, lj) < 1);
  assert.ok(Math.abs(g.decorBonus.water - w0 - FRONTIER_BONUS.lake.water) < 1e-9);
  // 들판: 해바라기 하나를 들판 안에 놓으면 두 개로 셈
  const mi = Math.floor(MEADOW.i), mj = Math.floor(MEADOW.j);
  assert.ok(inMeadow(mi + 0.5, mj + 0.5));
  s.decor.push({ id: 'sunflower-bed', i: mi, j: mj, uid: 9001, flip: false });
  assert.equal(g.sunflowerCount, 1, '들판이 안 열렸으면 하나');
  s.frontier.meadow = { start: 0, done: 0, open: true };
  assert.equal(g.sunflowerCount, 2, '열린 들판 안이면 두 개');
  s.decor.push({ id: 'sunflower-bed', i: 30, j: 30, uid: 9002, flip: false });
  assert.equal(g.sunflowerCount, 3, '들판 밖은 하나');
  assert.ok(g.decorBonus.sun > sun0 + FRONTIER_BONUS.meadow.sun);
  s.frontier = {};
  g.syncFrontier();
  assert.equal(isLake(li, lj), false);
});

test('🗺️ 개척지 자리: 처음 맵 밖(호수는 서쪽, 들판은 북쪽)에 있고, 넓어진 곳에도 장식을 놓을 수 있음', () => {
  assert.ok(LAKE.i - LAKE.j < -42, '호수는 처음 맵 서쪽 끝 너머');
  assert.ok(MEADOW.i + MEADOW.j < -26, '들판은 처음 맵 북쪽 끝 너머');
  for (const z of FRONTIER) assert.ok(z.level >= 23 && z.cost > 0 && z.hours > 0 && z.sign, z.id);
  const g = newGame();
  g.state.inventory = { bench: 1 };
  assert.equal(g.placeDecor({ id: 'bench', i: Math.floor(MEADOW.i), j: Math.floor(MEADOW.j) }).ok, true, '서버 범위가 들판까지');
});

test('🎣 호수 위 낚시터: 귀함·전설 물고기가 두 배', () => {
  const pool = FISH_KINDS.filter((k) => !k.when), sum = (lake) => pool.reduce((a, k) => a + k.w * (lake && (k.rarity === 'rare' || k.rarity === 'legend') ? 2 : 1), 0);
  const rare = (lake) => { let n = 0; for (let k = 0; k < 2000; k++) { const f = rollFish(k / 2000, { lake }); if (f.rarity === 'rare' || f.rarity === 'legend') n++; } return n / 2000; };
  const w = (lake) => pool.filter((k) => k.rarity === 'rare' || k.rarity === 'legend').reduce((a, k) => a + k.w * (lake ? 2 : 1), 0) / sum(lake);
  assert.ok(Math.abs(rare(false) - w(false)) < 0.01);
  assert.ok(Math.abs(rare(true) - w(true)) < 0.01);
  assert.ok(rare(true) > rare(false) * 1.6);
});
