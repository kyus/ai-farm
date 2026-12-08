import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, toolLine } from '../src/session.js';

const L = (o) => JSON.stringify(o);
const ts = (s) => new Date(Date.UTC(2026, 0, 1, 0, 0, s)).toISOString();

test('세션 요약: 마지막 요청 이후 한 일만, 실행 중인 도구 표시', () => {
  const lines = [
    L({ type: 'ai-title', aiTitle: '버튼 고치기' }),
    L({ type: 'user', cwd: '/x/my-app', gitBranch: 'main', timestamp: ts(0), message: { content: '예전 요청' } }),
    L({ type: 'assistant', timestamp: ts(1), message: { stop_reason: 'end_turn', content: [{ type: 'text', text: '끝' }] } }),
    L({ type: 'user', timestamp: ts(2), message: { content: '<system-reminder>숨김</system-reminder>버튼 색 바꿔줘' } }),
    L({ type: 'assistant', timestamp: ts(3), message: { content: [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: '/x/my-app/app.js' } }] } }),
    L({ type: 'user', timestamp: ts(4), message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: '...' }] } }),
    L({ type: 'assistant', timestamp: ts(5), message: { content: [{ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'npm test', description: '테스트 실행' } }] } }),
  ];
  const s = summarize(lines);
  assert.equal(s.title, '버튼 고치기');
  assert.equal(s.cwd, 'my-app');
  assert.equal(s.prompt, '버튼 색 바꿔줘');
  assert.equal(s.steps.length, 2);
  assert.equal(s.steps[0].text, '읽기 app.js');
  assert.equal(s.steps[0].running, false);
  assert.deepEqual(s.now, { icon: '💻', text: '테스트 실행' });
  assert.equal(s.ended, false);
});

test('세션 요약: 도구 결과·서브에이전트 줄은 요청으로 치지 않고, 턴이 끝나면 실행 중 없음', () => {
  const lines = [
    L({ type: 'user', message: { content: '요청' } }),
    L({ type: 'user', isSidechain: true, message: { content: '도우미 요청' } }),
    L({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Edit', input: { file_path: 'b.js' } }] } }),
    L({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', is_error: true }] } }),
    L({ type: 'system', subtype: 'turn_duration' }),
  ];
  const s = summarize(lines);
  assert.equal(s.prompt, '요청');
  assert.equal(s.steps[0].failed, true);
  assert.equal(s.now, null);
  assert.equal(s.ended, true);
});

test('도구 한 줄 요약', () => {
  assert.deepEqual(toolLine('Grep', { pattern: 'foo' }), ['🔍', '찾기 "foo"']);
  assert.deepEqual(toolLine('mcp__chrome-devtools__take_screenshot', {}), ['🔌', 'chrome devtools · take screenshot']);
});

test('세션 요약: /rename 으로 붙인 이름', () => {
  const s = summarize([
    JSON.stringify({ type: 'ai-title', aiTitle: '자동 제목' }),
    JSON.stringify({ type: 'agent-name', agentName: '로그인 고치기' }),
  ]);
  assert.equal(s.title, '자동 제목');
  assert.equal(s.name, '로그인 고치기');
});
