// 🔲 여러 개 한꺼번에 옮기기 (moveGroup · undoMoveGroup · storeGroup): `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';

function newGame() {
  return new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-group-')), 'save.json'));
}
// 빈 땅(40~60)에 목장 하나·덤불 둘·울타리 두 토막
function setup() {
  const g = newGame(), s = g.state;
  s.decor.push({ uid: 7000, id: 'cow-pen', i: 40, j: 40 }, { uid: 7001, id: 'bush', i: 42, j: 40 }, { uid: 7002, id: 'bush', i: 40, j: 42 });
  s.fences = { '39,40,R': 'wood', '39,41,R': 'wood-gate' };
  return g;
}
const at = (g, uid) => { const d = g.decorByUid(uid); return [d.i, d.j]; };

test('고른 장식·울타리가 같은 칸 수만큼 간격 그대로 옮겨진다 (울타리는 공짜, 문도 그대로)', () => {
  const g = setup(), coins = g.state.coins;
  const r = g.act({ type: 'moveGroup', di: 5, dj: 3, uids: [7000, 7001], fences: ['39,40,R', '39,41,R'] });
  assert.ok(r.ok, r.error);
  assert.deepEqual(at(g, 7000), [45, 43]);
  assert.deepEqual(at(g, 7001), [47, 43]);
  assert.deepEqual(at(g, 7002), [40, 42], '고르지 않은 건 그대로');
  assert.deepEqual(g.state.fences, { '44,43,R': 'wood', '44,44,R': 'wood-gate' });
  assert.equal(g.state.coins, coins);
});

test('하나라도 못 놓는 자리면 아무것도 옮기지 않는다', () => {
  const g = setup();
  g.state.decor.push({ uid: 7100, id: 'barrel', i: 52, j: 40 });
  // 덤불(42,40) → (52,40) 은 나무통과 겹침 → 목장도 그대로
  assert.equal(g.act({ type: 'moveGroup', di: 10, dj: 0, uids: [7000, 7001], fences: [] }).ok, false);
  assert.deepEqual(at(g, 7000), [40, 40]);
  assert.deepEqual(at(g, 7001), [42, 40]);
  // 고르지 않은 울타리가 있는 변으로는 못 옮김
  g.state.fences['49,40,R'] = 'wood';
  assert.equal(g.act({ type: 'moveGroup', di: 10, dj: 0, uids: [], fences: ['39,40,R'] }).ok, false);
  assert.equal(g.state.fences['39,40,R'], 'wood');
});

test('묶음 안에서 서로 자리를 넘겨받는 건 된다 (한 칸 옆으로 밀기)', () => {
  const g = newGame();
  g.state.decor.push({ uid: 7200, id: 'bush', i: 40, j: 40 }, { uid: 7201, id: 'bush', i: 41, j: 40 });
  g.state.fences = { '40,40,R': 'wood', '41,40,R': 'wood' };
  assert.ok(g.act({ type: 'moveGroup', di: 1, dj: 0, uids: [7200, 7201], fences: ['40,40,R', '41,40,R'] }).ok);
  assert.deepEqual(at(g, 7200), [41, 40]);
  assert.deepEqual(at(g, 7201), [42, 40]);
  assert.deepEqual(g.state.fences, { '41,40,R': 'wood', '42,40,R': 'wood' });
});

test('잘못된 요청은 받지 않는다', () => {
  const g = setup();
  const bad = (a) => assert.equal(g.act({ type: 'moveGroup', ...a }).ok, false, JSON.stringify(a));
  bad({ di: 0, dj: 0, uids: [7000], fences: [] });
  bad({ di: 1.5, dj: 0, uids: [7000], fences: [] });
  bad({ di: 1, dj: 0, uids: [7000, 7000], fences: [] });
  bad({ di: 1, dj: 0, uids: [9999], fences: [] });
  bad({ di: 1, dj: 0, uids: [], fences: ['1,1,X'] });
  bad({ di: 1, dj: 0, uids: [], fences: ['10,10,L'] }); // 없는 울타리
  bad({ di: 1, dj: 0, uids: [], fences: [] });
  bad({ di: 1, dj: 0 });
});

test('↩ 되돌리기: 한 번에 원래 자리로 · 그사이 바뀌었으면 못 함', () => {
  const g = setup();
  assert.ok(g.act({ type: 'moveGroup', di: 5, dj: 3, uids: [7000, 7001], fences: ['39,40,R'] }).ok);
  assert.ok(g.act({ type: 'undoMoveGroup' }).ok);
  assert.deepEqual(at(g, 7000), [40, 40]);
  assert.deepEqual(at(g, 7001), [42, 40]);
  assert.equal(g.state.fences['39,40,R'], 'wood');
  assert.equal(g.act({ type: 'undoMoveGroup' }).ok, false, '두 번은 안 됨');
  // 옮긴 뒤 원래 자리에 다른 걸 놓으면 되돌리기는 막힘 (옮긴 건 그대로)
  assert.ok(g.act({ type: 'moveGroup', di: 5, dj: 3, uids: [7001], fences: [] }).ok);
  g.state.decor.push({ uid: 7300, id: 'barrel', i: 42, j: 40 });
  assert.equal(g.act({ type: 'undoMoveGroup' }).ok, false);
  assert.deepEqual(at(g, 7001), [47, 43]);
});

test('📦 고른 장식을 한꺼번에 보관함에 (증축 레벨 기억)', () => {
  const g = setup();
  g.decorByUid(7000).lv = 3;
  const inv = { ...g.state.inventory };
  assert.ok(g.act({ type: 'storeGroup', uids: [7000, 7001, 7002] }).ok);
  assert.equal(g.state.decor.filter((d) => [7000, 7001, 7002].includes(d.uid)).length, 0);
  assert.equal(g.state.inventory.bush, (inv.bush || 0) + 2);
  assert.equal(g.state.inventory['cow-pen'], (inv['cow-pen'] || 0) + 1);
  assert.deepEqual(g.state.storedLv['cow-pen'], [3]);
  assert.equal(g.act({ type: 'storeGroup', uids: [7000] }).ok, false, '이미 없음');
  assert.equal(g.act({ type: 'storeGroup', uids: [] }).ok, false);
});

test('밭 구획도 장식과 함께 옮겨지고 ↩ 되돌리기로 돌아온다 (작물은 밭 번호에 붙어 그대로)', () => {
  const g = setup(), s = g.state, f0 = { i: s.fields[0].i, j: s.fields[0].j }, plots = JSON.stringify(s.plots);
  const r = g.act({ type: 'moveGroup', di: 2, dj: -1, uids: [7001], fences: [], fields: [0] });
  assert.ok(r.ok, r.error);
  assert.equal(r.fields, 1);
  assert.deepEqual([s.fields[0].i, s.fields[0].j], [f0.i + 2, f0.j - 1]);
  assert.deepEqual(at(g, 7001), [44, 39]);
  assert.equal(JSON.stringify(s.plots), plots, '작물은 그대로');
  assert.ok(g.act({ type: 'undoMoveGroup' }).ok);
  assert.deepEqual([s.fields[0].i, s.fields[0].j], [f0.i, f0.j]);
  assert.deepEqual(at(g, 7001), [42, 40]);
  // 없는 밭 번호·같은 밭 두 번·맵 밖은 거절
  assert.equal(g.act({ type: 'moveGroup', di: 1, dj: 0, uids: [], fences: [], fields: [9] }).ok, false);
  assert.equal(g.act({ type: 'moveGroup', di: 1, dj: 0, uids: [], fences: [], fields: [0, 0] }).ok, false);
  assert.equal(g.act({ type: 'moveGroup', di: -999, dj: 0, uids: [], fences: [], fields: [0] }).ok, false);
  assert.deepEqual([s.fields[0].i, s.fields[0].j], [f0.i, f0.j]);
});
