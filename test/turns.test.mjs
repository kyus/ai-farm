// 🔄 네 방향으로 돌아가는 장식 (public/turns.js): 돌리는 차례 · 저장 · 그림이 다 있는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FOUR_WAY, turnOf, nextTurn } from '../public/turns.js';
import { Game, DECOR } from '../src/game.js';

test('R 을 네 번 누르면 네 방향을 한 번씩 거쳐 처음으로', () => {
  let d = { flip: false }; const seen = [];
  for (let k = 0; k < 4; k++) { seen.push(turnOf(d)); d = { ...d, ...nextTurn(d) }; }
  assert.deepEqual(seen, [0, 1, 2, 3]); assert.equal(turnOf(d), 0);
  assert.equal(turnOf({ flip: true }), 1); // 예전 농장의 뒤집은 탁자
});

test('돌린 방향이 저장되고, 다시 처음으로 돌리면 지워짐 · 다른 장식엔 안 남음', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-turn-')), 'save.json')), s = g.state, spot = (id) => { for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) if (g.freeTile(i, j, 0, 1, id)) return { i, j }; };
  for (const id of ['parasol-table', 'bench']) {
    s.inventory[id] = 1; const at = spot(id);
    assert.equal(g.placeDecor({ id, ...at, flip: true, back: true }).ok, true);
    const d = s.decor.find((x) => x.id === id && x.i === at.i && x.j === at.j);
    assert.equal(d.flip, true); assert.equal(d.back, FOUR_WAY.has(id) ? true : undefined);
    assert.equal(g.moveDecor({ uid: d.uid, ...at, flip: false, back: true }).ok, true); assert.equal(turnOf(d), FOUR_WAY.has(id) ? 3 : 0);
    assert.equal(g.moveDecor({ uid: d.uid, ...at, flip: false, back: false }).ok, true); assert.equal('back' in d, false);
  }
});

test('네 방향 장식은 90도·180도 그림이 있고 화면에 등록돼 있음', () => {
  const scene = fs.readFileSync(new URL('../public/scene.js', import.meta.url), 'utf8');
  for (const id of FOUR_WAY) {
    assert.ok(DECOR.some((d) => d.id === id), id);
    for (const k of ['turn', 'back']) { assert.ok(fs.existsSync(new URL(`../public/assets/props/${id}-${k}.webp`, import.meta.url)), `${id}-${k}`); assert.equal(scene.split(`'${id}-${k}': {`).length, 3, `${id}-${k} 등록`); }
  }
});
