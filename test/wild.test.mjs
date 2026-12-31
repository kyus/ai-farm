// 🌌 밤하늘 망아지 길들이기: 첫 발자국 · 당근 · 놀란 밤 · 며칠 비운 농장 · 눌러앉기 · 다음 손님
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';
import { WILD, nextMorning, gapDays, needOf } from '../src/wild.js';
import { CONSTELLATIONS } from '../public/stars.js';
import { visitView } from '../src/village.js';

const at = (day, h) => new Date(2026, 9, day, h, 0, 0).getTime();
const farm = (ready = true) => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-wild-')), 'save.json')), c = Object.values(CONSTELLATIONS)[0][0];
  g.state.stock.carrot = 20;
  if (ready) { g.state.decor.push({ uid: 9001, id: 'observatory', i: 40, j: 40 }); g.state.stars.got[c.id] = c.pts.length; }
  return g;
};
const night = (g, day) => { g.advanceWild(at(day, 22)); return at(day, 22); };

test('🌌 별자리를 하나 다 켜고 관측소가 있어야, 그다음 아침에 발자국이 생긴다', () => {
  const no = farm(false); no.advanceWild(at(1, 12)); no.advanceWild(at(3, 12)); assert.equal(no.state.wild, undefined);
  const g = farm(); g.advanceWild(at(1, 12)); assert.equal(g.state.wild.step, null); g.advanceWild(at(1, 23)); assert.equal(g.state.wild.step, null);
  g.advanceWild(at(2, 6)); assert.equal(g.state.wild.step, 0); assert.equal(g.state.wild.news, 'came');
  assert.equal(nextMorning(at(2, 6)), at(3, 6)); assert.equal(nextMorning(at(2, 5)), at(2, 6));
});

test('🥕 당근 하나를 놓은 밤에만 다가오고, 며칠 비워도 그 자리에서 기다린다', () => {
  const g = farm(); g.advanceWild(at(1, 12)); g.advanceWild(at(9, 12)); assert.equal(g.state.wild.step, 0);
  assert.ok(g.wildCarrot().ok); assert.equal(g.state.stock.carrot, 19); assert.equal(g.wildCarrot().ok, false); assert.equal(g.state.stock.carrot, 19);
  g.advanceWild(at(20, 12)); assert.equal(g.state.wild.step, 1); assert.equal(g.state.wild.carrot, false); assert.equal(g.state.wild.news, 'ate');
  g.state.stock = {}; assert.equal(g.wildCarrot().ok, false);
});

test('🐴 놀라게 하면 그 밤만 날아가고 당근과 가까워진 만큼은 그대로', () => {
  const g = farm(); g.advanceWild(at(1, 12)); g.advanceWild(at(2, 7)); g.wildCarrot();
  assert.equal(g.wildScare(at(2, 12)).ok, false); // 낮엔 아직 안 옴
  assert.equal(g.wildScare(night(g, 2)).ran, true); assert.equal(g.wildScare(at(2, 23)).ok, false);
  g.advanceWild(at(3, 7)); assert.deepEqual([g.state.wild.step, g.state.wild.carrot, g.state.wild.news], [0, true, 'left']);
  g.advanceWild(at(4, 7)); assert.equal(g.state.wild.step, 1);
});

test('🌠 첫째는 다섯 밤, 마지막 밤엔 달아나지 않고 다음 날 마구간과 함께 눌러앉는다', () => {
  const g = farm(); g.advanceWild(at(1, 12)); g.advanceWild(at(2, 7)); assert.equal(needOf(g.state.wild), 5);
  for (let d = 2; d < 7; d++) { assert.equal(g.state.wild.step, d - 2); g.wildCarrot(); if (d === 6) assert.equal(g.wildScare(night(g, d)).ran, false); g.advanceWild(at(d + 1, 7)); }
  assert.deepEqual([g.state.wild.n, g.state.wild.step, g.state.wild.wait, g.state.wild.news], [1, null, true, 'home']); assert.equal(g.state.inventory[WILD.stable], 1);
  g.advanceWild(at(30, 12)); assert.equal(g.state.wild.step, null); // 마구간을 놓기 전엔 다음 손님이 안 옴
  g.state.inventory[WILD.stable] = 0; g.advanceWild(at(30, 13)); assert.equal(g.state.wild.wait, false);
});

test('🌌 다음 손님은 두 주 뒤 사흘 밤이고, 몇 마리든 끝없이 — 사이는 조금씩만 길어진다', () => {
  const g = farm(); g.advanceWild(at(1, 12)); Object.assign(g.state.wild, { step: 4, carrot: true, visit: 1 }); g.advanceWild(at(2, 7)); g.state.inventory[WILD.stable] = 0;
  g.advanceWild(at(15, 12)); assert.equal(g.state.wild.step, null); g.advanceWild(at(16, 7)); assert.equal(g.state.wild.step, 0); assert.equal(needOf(g.state.wild), 3);
  assert.deepEqual([1, 2, 4, 16].map(gapDays), [14, 22, 30, 46]);
});

test('🌠 첫 발자국 전날 밤엔 스쳐 가기만 하고, 낮이나 다음 손님 때는 없다', () => {
  const g = farm(); g.advanceWild(at(1, 12)); let dark = false; g.wildNight = () => dark; assert.equal(g.view().wild, null);
  dark = true; const v = g.view().wild; assert.deepEqual([v.pass, v.here, v.step, v.need], [true, false, null, 5]); assert.equal(g.wildCarrot().ok, false);
  g.advanceWild(at(2, 6)); assert.deepEqual([g.view().wild.pass, g.view().wild.hint], [false, false]);
  Object.assign(g.state.wild, { n: 1, step: null, news: null }); assert.equal(g.view().wild, null);
});

test('🗣️ 당근이 없으면 이튿날 나루의 소문, 사흘째부터는 한 주에 한 번 — 못 들은 말은 건너뛰지 않는다', () => {
  const g = farm(), w = () => g.state.wild, day = (d) => { g.advanceWild(at(d, 7)); return w().news; }; g.advanceWild(at(1, 12));
  assert.equal(day(2), 'came'); assert.equal(day(8), 'came'); g.wildSeen(); // 며칠 비웠어도 첫 발견부터
  assert.equal(day(9), 'rumor'); assert.equal(day(12), 'rumor'); g.wildSeen(); assert.equal(g.view().wild.hint, true);
  assert.equal(day(13), null); assert.equal(day(14), 'idle'); g.wildSeen(); assert.equal(day(20), null); assert.equal(day(21), 'idle'); g.wildSeen();
  g.wildCarrot(); assert.equal(g.view().wild.hint, false); assert.equal(day(22), 'ate'); assert.equal(w().idle, 0);
  const h = farm(); h.advanceWild(at(1, 12)); h.advanceWild(at(2, 7)); h.wildSeen(); h.wildCarrot(); h.advanceWild(at(3, 7)); h.wildSeen(); h.advanceWild(at(4, 7)); assert.equal(h.state.wild.news, null); // 스스로 알아냈으면 소문은 없음
});

test('🚪 이웃에게는 보내지 않는다', () => {
  const g = farm(); g.advanceWild(at(1, 12)); g.state.wild.step = 0; assert.ok(g.view().wild); assert.equal(visitView(g.view(), { name: 'x', id: 'y', version: '0' }).wild, undefined);
});
