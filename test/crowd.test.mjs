// 🐄🐔 같은 생산 건물이 너무 많을 때 덜 일하는 규칙 (crowdEff): `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, crowdFree, crowdEff, CROWD_DECAY, cowSpeedAt, PEN_STRESS, PEN_CALM, PEN_PLAIN, PEN_KINDS, WORKSHOPS, footOf } from '../src/game.js';
import { penSpreadPlan } from '../public/pens.js';

function newGame() {
  return new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-crowd-')), 'save.json'));
}
const pens = (g, n, lv = 0, from = 5000) => {
  for (let k = 0; k < n; k++) g.state.decor.push({ uid: from + k, id: 'cow-pen', i: 40 + 2 * (k % 10), j: 40 + 2 * Math.floor(k / 10), lv });
};

test('기준 개수까지는 다 일하고, 넘는 곳은 하나마다 ×0.93', () => {
  assert.equal(crowdFree(0), 6);
  assert.equal(crowdFree(19), 10);
  assert.equal(crowdFree(27), 12);
  assert.equal(crowdEff(9, 19), 1);
  assert.equal(crowdEff(10, 19), CROWD_DECAY);
  assert.equal(crowdEff(11, 19), CROWD_DECAY ** 2);
});

test('목장이 기준 개수 이하면 예전과 같이 일한다', () => {
  const g = newGame();
  pens(g, crowdFree(g.level));
  assert.equal(g.decorSpeed('cow-pen'), crowdFree(g.level));
});

test('목장을 아무리 많이 지어도 일하는 몫은 기준 + 약 13곳에서 멈춘다', () => {
  const g = newGame();
  pens(g, 200);
  const free = crowdFree(g.level), most = free + CROWD_DECAY / (1 - CROWD_DECAY);
  const sp = g.decorSpeed('cow-pen');
  assert.ok(sp > free && sp < most, `${sp} 는 ${free}~${most} 사이`);
});

test('증축한 목장부터 기준 안에 셈 — 증축하면 다 일한다', () => {
  const g = newGame();
  const free = crowdFree(g.level);
  pens(g, free + 5);
  const last = g.state.decor.filter((d) => d.id === 'cow-pen').at(-1);
  assert.ok(g.view().decorUp[last.uid].eff < 1, '나중에 놓은 것은 덜 일함');
  last.lv = 3;
  assert.equal(g.view().decorUp[last.uid].eff, 1, '증축하면 앞자리');
  assert.ok(Math.abs(g.decorSpeed('cow-pen') - (cowSpeedAt(3) + (free - 1) + [1, 2, 3, 4, 5].reduce((a, k) => a + CROWD_DECAY ** k, 0))) < 1e-9);
});

test('닭장도 같은 규칙', () => {
  const g = newGame();
  const free = crowdFree(g.level);
  for (let k = 0; k < free + 3; k++) g.state.decor.push({ uid: 7000 + k, id: 'chicken-coop', i: 40 + k, j: 60 });
  assert.ok(g.decorSpeed('chicken-coop') < free + 3);
  assert.equal(g.view().crowdFree, free);
});

// 😣·🌿 자리 (penMoods)
test('세 변 이상이 다른 목장·닭장에 붙은 목장은 답답 (생산 ×0.8)', () => {
  const g = newGame();
  g.state.decor.push({ uid: 8000, id: 'cow-pen', i: 40, j: 40 });
  // 2×2 목장의 네 변에 닭장 하나씩
  g.state.decor.push({ uid: 8001, id: 'chicken-coop', i: 39, j: 40 }, { uid: 8002, id: 'chicken-coop', i: 42, j: 41 }, { uid: 8003, id: 'chicken-coop', i: 40, j: 39 }, { uid: 8004, id: 'chicken-coop', i: 41, j: 42 });
  assert.equal(g.penMoods().get(8000), 'stress');
  assert.equal(g.view().decorUp[8000].mood, 'stress');
  assert.ok(Math.abs(g.decorSpeed('cow-pen') - PEN_STRESS) < 1e-9); // 닭장 4곳은 기준 개수 안이라 몫은 그대로
  // 한 변을 비워도 세 변이 막혀 그대로 답답, 두 변을 비우면 풀림
  g.state.decor = g.state.decor.filter((d) => d.uid !== 8004);
  assert.equal(g.penMoods().get(8000), 'stress');
  g.state.decor = g.state.decor.filter((d) => d.uid !== 8003);
  assert.notEqual(g.penMoods().get(8000), 'stress');
});

test('둘레 절반 이상을 꾸민 목장은 넉넉 (생산 ×1.15) — 빈 풀밭만으로는 보통', () => {
  const g = newGame();
  g.state.decor.push({ uid: 8100, id: 'cow-pen', i: 40, j: 40 });
  assert.equal(g.penMoods().get(8100), null);
  assert.equal(g.decorSpeed('cow-pen'), 1);
  // 둘레 8칸 중 4칸: 장식 둘 · 길 하나 · 울타리 하나
  g.state.decor.push({ uid: 8101, id: 'bench', i: 39, j: 40 }, { uid: 8102, id: 'bench', i: 39, j: 41 });
  g.state.ground = { '42,40': 'path' };
  g.state.fences = { '42,41,L': 'wood' };
  assert.equal(g.penMoods().get(8100), 'calm');
  assert.ok(Math.abs(g.decorSpeed('cow-pen') - PEN_CALM) < 1e-9);
});

test('공방·다른 목장은 꾸민 칸으로 치지 않는다', () => {
  const g = newGame();
  g.state.decor.push({ uid: 8200, id: 'cow-pen', i: 40, j: 40 }, { uid: 8201, id: 'cheese-workshop', i: 38, j: 40 }, { uid: 8202, id: 'cow-pen', i: 42, j: 40 });
  assert.equal(g.penMoods().get(8200), null);
});

test('꾸민 칸으로 치지 않는 것 = 목장·닭장 + 공방 전부 (화면과 서버가 같은 목록)', () => {
  assert.deepEqual([...PEN_PLAIN].sort(), [...PEN_KINDS, ...Object.keys(WORKSHOPS)].sort());
});

// 4×4 로 빽빽한 닭장 (가운데 4곳은 네 변, 모서리가 아닌 가장자리 8곳은 세 변이 막힘)
const packed = (g) => {
  let uid = 9000;
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) g.state.decor.push({ uid: uid++, id: 'chicken-coop', i: 40 + a, j: 40 + b });
};
// 서버 쪽 겹침 규칙으로 계획 (화면은 꾸미기 규칙 canPlace 를 씀)
const plan = (g, maxR) => penSpreadPlan(g.state.decor, {
  foot: footOf, ground: g.state.ground, fences: g.state.fences, maxR,
  canPlace: (d, i, j, list) => { const keep = g.state.decor; g.state.decor = list; try { return g.freeTile(i, j, d.uid, footOf(d.id), d.id); } finally { g.state.decor = keep; } },
});
const stressCount = (g) => [...g.penMoods().values()].filter((v) => v === 'stress').length;

test('🪄 한 번에 풀기: 빈자리가 있으면 보관하지 않고 가까이 옮겨 간격을 띄움 — 한꺼번에, 되돌리기 가능', () => {
  const g = newGame();
  packed(g);
  g.state.decor.find((d) => d.uid === 9005).lv = 3;
  assert.equal(stressCount(g), 12);
  const before = g.state.decor.map((d) => [d.uid, d.i, d.j]);
  const p = plan(g);
  assert.ok(p.moves.length > 0 && p.store.length === 0, '보관 없이 옮기기만');
  assert.ok(p.moves.every((m) => Math.max(Math.abs(m.i - g.decorByUid(m.uid).i), Math.abs(m.j - g.decorByUid(m.uid).j)) <= 10), '10칸 안');
  assert.deepEqual(g.state.decor.map((d) => [d.uid, d.i, d.j]), before, '계획만으론 안 바뀜');
  const dry = g.act({ type: 'penSpread', ...p, dry: true });
  assert.ok(dry.ok && dry.stressBefore === 12 && dry.stressAfter === 0 && dry.moved === p.moves.length);
  assert.deepEqual(g.state.decor.map((d) => [d.uid, d.i, d.j]), before, 'dry 는 안 바뀜');
  assert.ok(g.act({ type: 'penSpread', ...p }).ok);
  assert.equal(stressCount(g), 0, '모두 풀림');
  assert.equal(g.view().penUndo, true);
  // ↩ 되돌리기: 원래 자리 그대로
  assert.ok(g.act({ type: 'undoPenSpread' }).ok);
  assert.deepEqual(g.state.decor.map((d) => [d.uid, d.i, d.j]).sort((a, b) => a[0] - b[0]), [...before].sort((a, b) => a[0] - b[0]));
  assert.equal(g.act({ type: 'undoPenSpread' }).ok, false, '한 번만');
});

test('🪄 한 번에 풀기: 둘 데가 없으면 보관함에 넣고, 되돌리면 증축 레벨까지 원래대로', () => {
  const g = newGame();
  packed(g);
  g.state.decor.find((d) => d.uid === 9005).lv = 3;
  const p = plan(g, 0); // 옮길 수 있는 거리 0 → 모두 보관
  assert.equal(p.moves.length, 0);
  assert.ok(p.store.length > 0);
  assert.ok(g.act({ type: 'penSpread', ...p }).ok);
  assert.equal(stressCount(g), 0);
  assert.equal(g.state.inventory['chicken-coop'], p.store.length);
  const had5 = p.store.includes(9005);
  if (had5) assert.deepEqual(g.state.storedLv['chicken-coop'], [3]);
  assert.ok(g.act({ type: 'undoPenSpread' }).ok);
  assert.equal(g.state.inventory['chicken-coop'], 0);
  assert.equal(g.state.decor.filter((d) => d.id === 'chicken-coop').length, 16);
  assert.equal(g.decorByUid(9005).lv, 3);
  assert.equal(g.state.storedLv['chicken-coop'], undefined);
});

test('🪄 한 번에 풀기: 서버는 겹치는 계획·목장 아닌 것·그사이 바뀐 배치는 받지 않음', () => {
  const g = newGame();
  packed(g);
  g.state.decor.push({ uid: 9100, id: 'bench', i: 50, j: 50 });
  assert.equal(g.act({ type: 'penSpread', moves: [{ uid: 9000, i: 50, j: 50 }], store: [] }).ok, false, '벤치와 겹침');
  assert.equal(g.act({ type: 'penSpread', moves: [{ uid: 9000, i: 60, j: 60 }, { uid: 9001, i: 60, j: 60 }], store: [] }).ok, false, '서로 겹침');
  assert.equal(g.act({ type: 'penSpread', moves: [{ uid: 9100, i: 60, j: 60 }], store: [] }).ok, false, '목장·닭장만');
  assert.equal(g.act({ type: 'penSpread', moves: [], store: [] }).ok, false);
  // 예전부터 겹쳐 있던 장식(예전 저장)은 되돌리기를 막지 않음
  g.state.decor.push({ uid: 9101, id: 'barrel', i: 41, j: 41 }); // 9005 와 겹친 채로
  assert.ok(g.act({ type: 'penSpread', moves: [{ uid: 9005, i: 60, j: 60 }], store: [] }).ok);
  assert.ok(g.act({ type: 'undoPenSpread' }).ok);
  assert.deepEqual([g.decorByUid(9005).i, g.decorByUid(9005).j], [41, 41]);
  // 원래 자리에 새로 놓았으면 되돌리지 않음
  assert.ok(g.act({ type: 'penSpread', moves: [{ uid: 9005, i: 60, j: 60 }], store: [] }).ok);
  g.state.inventory.bench = 1;
  g.state.decor = g.state.decor.filter((d) => d.uid !== 9101);
  assert.ok(g.act({ type: 'placeDecor', id: 'bench', i: 41, j: 41 }).ok);
  assert.equal(g.act({ type: 'undoPenSpread' }).ok, false);
  // 옮긴 뒤 그 건물을 또 옮겼으면 되돌리지 않음
  assert.ok(g.act({ type: 'penSpread', moves: [{ uid: 9006, i: 64, j: 64 }], store: [] }).ok);
  assert.ok(g.act({ type: 'moveDecor', uid: 9006, i: 66, j: 66 }).ok);
  assert.equal(g.act({ type: 'undoPenSpread' }).ok, false);
});
