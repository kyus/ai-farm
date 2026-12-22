import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-under-')), 'save.json'));

test('🛤️ 바닥 위에 길: 밑 바닥이 남고, 지우기는 길·바닥을 한꺼번에, 되돌리기도 함께', () => {
  const g = newGame(), s = g.state, k = '20,20', paint = (kind) => g.act({ type: 'paintGround', tiles: [[20, 20, kind]] });
  paint('stone');
  assert.equal(s.ground[k], 'stone');
  paint('path');
  assert.equal(s.ground[k], 'path');
  assert.equal(s.groundUnder[k], 'stone', '돌바닥 위에 흙길 → 밑에 돌바닥');
  paint(null);
  assert.equal(s.ground[k], undefined, '지우기는 길과 밑 바닥을 한꺼번에');
  assert.equal(s.groundUnder[k], undefined);
  g.act({ type: 'undoPaint' });
  assert.equal(s.ground[k], 'path', '지우기를 되돌리면 길이 돌아옴');
  assert.equal(s.groundUnder[k], 'stone', '밑 바닥도 함께');
  paint('leaves');
  assert.equal(s.groundUnder[k], undefined, '길이 아닌 걸 칠하면 밑 바닥도 없어짐');
  paint(null);
  assert.equal(s.ground[k], undefined);
});

test('🛤️ 풀밭 위 길은 밑 바닥 없이 지금처럼', () => {
  const g = newGame(), s = g.state;
  g.act({ type: 'paintGround', tiles: [[21, 20, 'path']] });
  assert.equal(s.ground['21,20'], 'path');
  assert.equal(s.groundUnder['21,20'], undefined);
  g.act({ type: 'paintGround', tiles: [[21, 20, null]] });
  assert.equal(s.ground['21,20'], undefined);
});
