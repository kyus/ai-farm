// Claude 작업(커밋·푸시·테스트) 감지 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { workKinds, workOutcome, isBrowserTool, UsageCollector, BROWSER_GROUP_MS } from '../src/collector.js';
import { Game, WORK_REWARD } from '../src/game.js';

test('명령에서 커밋·푸시·테스트를 찾는다', () => {
  const cases = {
    'git add -A && git commit -q -m "x" && git push -q origin main': ['commit', 'push'],
    'git -C foo commit -m x': ['commit'],
    'git commit -m "$(cat <<\'EOF\'\nfix: npm test 고침\nEOF\n)"': ['commit'],
    'npm test 2>&1 | grep pass': ['test'],
    'npm run test:unit': ['test'],
    'npx vitest run': ['test'],
    'python3 -m pytest -q': ['test'],
    'cd api && pytest tests/': ['test'],
    'cargo test --release': ['test'],
    './gradlew clean test': ['test'],
    'mvn -q verify': ['test'],
    'make test': ['test'],
    'dotnet test': ['test'],
    'node --test test/': ['test'],
    'git commit --dry-run': [],
    'git log --oneline': [],
    'git status': [],
    'echo "git commit"': [],
    "grep -r 'npm test' README.md": [],
    'npm install': [],
    'ls tests/': [],
  };
  for (const [cmd, want] of Object.entries(cases)) assert.deepEqual(workKinds(cmd), want, cmd);
});

test('결과로 성공·실패를 판단한다', () => {
  const r = (content, is_error = false) => ({ content, is_error });
  assert.equal(workOutcome('test', r('ℹ pass 36\nℹ fail 0')), 'test-pass');
  assert.equal(workOutcome('test', r('ℹ pass 35\nℹ fail 1')), 'test-fail', '파이프로 종료 코드가 0 이어도 출력에 실패가 보이면');
  assert.equal(workOutcome('test', r([{ type: 'text', text: '=== 2 failed, 10 passed in 1.2s ===' }])), 'test-fail');
  assert.equal(workOutcome('test', r('Tests: 0 failed, 12 passed')), 'test-pass');
  assert.equal(workOutcome('test', r('--- FAIL: TestX')), 'test-fail');
  assert.equal(workOutcome('test', r('boom', true)), 'test-fail');
  assert.equal(workOutcome('commit', r('[main abc123] x')), 'commit');
  assert.equal(workOutcome('commit', r('nothing to commit, working tree clean', true)), null);
  assert.equal(workOutcome('push', r('Everything up-to-date')), null);
  assert.equal(workOutcome('push', r('rejected', true)), null);
});

test('작업 보상이 들어가고 기록된다', () => {
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  const c0 = g.state.coins, s0 = g.state.res.sun;
  g.onWork({ kind: 'push', project: 'p' });
  g.onWork({ kind: 'test-pass', project: 'p' });
  assert.equal(g.state.coins - c0, WORK_REWARD.push.coins);
  assert.equal(g.state.res.sun - s0, WORK_REWARD['test-pass'].sun);
  assert.equal(g.state.lifetime.pushes, 1);
  assert.equal(g.onWork({ kind: 'nope', project: 'p' }).icon, '');
});

test('브라우저 도구: 머리 위 🖥️ 표시, 5분에 한 번만 화면 확인으로 셈', () => {
  for (const n of ['mcp__chrome-devtools__take_screenshot', 'mcp__claude-in-chrome__navigate', 'mcp__playwright__browser_click', 'mcp__Claude_Browser__read_page', 'mcp__remote-devices__Claude_Browser__click']) assert.ok(isBrowserTool(n), n);
  for (const n of ['Bash', 'WebFetch', 'mcp__github__create_issue', undefined]) assert.ok(!isBrowserTool(n), String(n));
  const c = new UsageCollector({ root: '/nonexistent' }), works = [];
  c.on('work', (w) => works.push(w));
  const sid = 'abcdef12-0000';
  const use = (name, id) => ({ cwd: '/x/proj', message: { content: [{ type: 'tool_use', id, name, input: {} }] } });
  c.touch(sid, 'proj');
  c.watchWork(use('mcp__chrome-devtools__click', 't1'), sid);
  c.watchWork(use('mcp__chrome-devtools__take_screenshot', 't2'), sid);
  assert.equal(works.length, 1);
  assert.deepEqual([works[0].kind, works[0].project, works[0].session], ['browser', 'proj', 'abcdef12']);
  assert.equal(c.activeSessions()[0].browser, true);
  c.browserAt.get(sid).counted -= BROWSER_GROUP_MS; // 5분 지남
  c.watchWork(use('mcp__chrome-devtools__click', 't3'), sid);
  assert.equal(works.length, 2);
  c.browserAt.get(sid).last -= 10 * 60_000; // 한참 안 씀 → 표시 꺼짐
  assert.equal(c.activeSessions()[0].browser, undefined);

  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-')), 'save.json'));
  g.onWork({ kind: 'browser', project: 'p' });
  assert.equal(g.state.lifetime.browserChecks, 1);
});
