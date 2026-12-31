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
  g.noteLevel = () => {}; // 보상 값만 잼 (레벨 선물은 levels.test)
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

// 컴퓨터가 바쁘면 한 번은 느릴 수 있어 세 번까지 재서 가장 빠른 것으로 봄 (정말 느린 코드면 세 번 다 느림)
const quick = async (ms, name, run) => {
  let best = Infinity;
  for (let k = 0; k < 3 && best >= ms; k++) { const t0 = performance.now(); await run(); best = Math.min(best, performance.now() - t0); }
  assert.ok(best < ms, `${name} ${Math.round(best)}ms`);
};

test('작업 찾기: 이상한 긴 명령에도 느려지지 않음 (서버가 멈추지 않게)', async () => {
  const slow = [
    'git ' + '--x '.repeat(60) + 'status', // 옵션 갈래가 겹치면 2^n 번 되짚음
    'git ' + '-C -C '.repeat(60) + 'status',
    'gradle '.repeat(100_000), // 700KB heredoc 같은 것
    'mvn '.repeat(100_000),
  ];
  for (const c of slow) await quick(200, `${c.slice(0, 30)}…`, () => workKinds(c));
  // 아주 긴 명령도 끝의 커밋·푸시는 셈
  assert.deepEqual(workKinds(`cat > f <<EOF\n${'x\n'.repeat(10_000)}EOF\ngit commit -m y && git push`), ['commit', 'push']);
  assert.deepEqual(workKinds('git -C -x push'), ['push']);
});

test('테스트 결과·대화 기록 읽기: 이상하게 긴 글에도 느려지지 않음', async () => {
  await quick(200, 'Tests run', () => assert.equal(workOutcome('test', { content: 'Tests run:'.repeat(50_000) }), 'test-pass'));
  assert.equal(workOutcome('test', { content: 'Tests run: 5, Failures: 0, Errors: 2' }), 'test-fail');
  assert.equal(workOutcome('test', { content: `${'x'.repeat(100_000)}\n2 failed` }), 'test-fail', '긴 출력 끝의 실패 요약');
  const { sessionDetail } = await import('../src/session.js');
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-redos-')), 's.jsonl');
  const at = new Date().toISOString();
  fs.writeFileSync(f, JSON.stringify({ type: 'user', timestamp: at, message: { role: 'user', content: `${'<system-reminder>'.repeat(50_000)}끝` } }));
  await quick(300, 'system-reminder', () => sessionDetail(f));
  fs.writeFileSync(f, JSON.stringify({ type: 'user', timestamp: at, message: { role: 'user', content: '앞 <system-reminder>숨김</system-reminder> 뒤' } }));
  assert.equal(sessionDetail(f).prompt, '앞 뒤');
});
