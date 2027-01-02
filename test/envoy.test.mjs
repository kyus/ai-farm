// 🎩 별주부: 네 물의 주인을 모두 놓아주면 한 번만 찾아옴 · 하트 5개면 미끼 다섯 개에 하나를 돌려줌
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, ENVOY_BAIT, PET_HEART_LOVE } from '../src/game.js';
import { LORDS, LORD } from '../public/fish-fight.js';
const HOME = 'rabbit-notice', farm = () => { const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-envoy-')), 'save.json')); g.state.decor.push({ id: 'fishing-pier', uid: 9001, i: 0, j: 0 }); g.baitBox.bait = 20; return g; };

test('네 주인을 모두 놓아준 농장에만, 한 번만 찾아옴', () => {
  const g = farm(), L = (g.state.lord = { n: 0, got: {} }), ids = Object.keys(LORDS);
  for (const k of ids.slice(0, 3)) L.got[k] = 1; g.advanceEnvoy(); assert.equal(g.state.byeol, undefined); assert.equal(g.view().byeol, null);
  L.got[ids[3]] = 2; assert.ok(g.advanceEnvoy()); assert.equal(g.state.inventory[HOME], 1); assert.deepEqual(g.view().byeol, { news: true, wait: true });
  assert.equal(g.advanceEnvoy(), false); assert.equal(g.state.inventory[HOME], 1); assert.ok(g.act({ type: 'byeolSeen' }).ok); assert.deepEqual(g.view().byeol, { news: false, wait: true });
  g.state.inventory[HOME] = 0; g.state.decor.push({ id: HOME, uid: 9002, i: 5, j: 5 }); assert.equal(g.view().byeol.wait, false); assert.equal(g.petHomes().find((h) => h.d.uid === 9002).pet, 'turtle-byeol');
});

test('마지막 주인을 놓아준 그 자리에서 찾아옴', () => {
  const g = farm(), now = Date.now(), season = g.seasonAt(now), k = Object.values(LORDS).find((x) => x.season === season); g.state.lord = { n: LORD.need, got: Object.fromEntries(Object.keys(LORDS).filter((id) => id !== k.id).map((id) => [id, 1])) };
  const r = g.fishLand(k.id, k.cm[0] + 1, now); assert.ok(r.ok && r.envoy); assert.equal(g.state.inventory[HOME], 1);
  g.state.lord.n = LORD.need; assert.equal(g.fishLand(k.id, k.cm[0] + 1, now).envoy, undefined);
});

test('하트 5개면 쓴 미끼 다섯 개째마다 하나를 돌려주고, 햇빛 수집 특기는 없음', () => {
  const g = farm(); assert.equal(ENVOY_BAIT, 0.2); g.state.decor.push({ id: HOME, uid: 9002, i: 5, j: 5 }); for (let n = 0; n < 6; n++) assert.equal(g.fishLose().saved, undefined, '아직 하트가 모자람');
  g.petRecord(9002).love = PET_HEART_LOVE[5]; assert.ok(g.hasSkilledPet('turtle-byeol') && !g.hasSkilledPet('turtle')); g.baitBox.bait = 20;
  const back = Array.from({ length: 10 }, (_, n) => !!(n % 2 ? g.fishLose() : g.fishLand('trout', 30)).saved); assert.deepEqual(back, [0, 0, 0, 0, 1, 0, 0, 0, 0, 1].map(Boolean)); assert.equal(g.baitBox.bait, 12);
});
