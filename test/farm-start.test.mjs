// 🏡 농장 연 날(startedAt): 새 농장은 지금, 예전 저장은 남은 흔적 중 가장 이른 때로 한 번만 채움
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const tmpSave = (obj) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-')), 'save.json');
  if (obj) fs.writeFileSync(file, JSON.stringify(obj));
  return file;
};

test('🏡 새 농장은 연 날이 지금이고 화면 값에도 실림', () => {
  const before = Date.now();
  const g = quiet(() => new Game(tmpSave()));
  assert.ok(g.state.startedAt >= before && g.state.startedAt <= Date.now());
  assert.equal(g.view().startedAt, g.state.startedAt);
});

test('🏡 v43 저장: 하루 기록·업적·소식 중 가장 이른 때가 연 날 — 다시 불러도 그대로', () => {
  const old = JSON.parse(fs.readFileSync('test/fixtures/save-v43.json', 'utf8'));
  delete old.startedAt;
  old.days = [{ day: '2026-12-07', messages: 1 }, { day: '2026-12-05', messages: 3 }];
  old.today = { ...(old.today || {}), day: '2026-12-08' };
  old.achievements = { 'first-chat': new Date('2026-12-05T20:27:32').getTime(), 'first-harvest': 1 }; // 아주 예전 업적 값(1)은 무시
  old.log = [{ at: new Date('2026-12-06T10:00:00').getTime(), text: 'x' }];
  const file = tmpSave(old);
  const g = quiet(() => new Game(file));
  const want = new Date('2026-12-05T00:00:00').getTime();
  assert.equal(g.state.startedAt, want);
  g.save();
  const again = quiet(() => new Game(file));
  assert.equal(again.state.startedAt, want);
});
