// OpenAI Codex 기록 읽기 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { UsageCollector, restMs, shortSid } from '../src/collector.js';
import { codexCommand, codexResult, codexToolLine, isCodexBrowserTool } from '../src/codex.js';
import { summarize } from '../src/session.js';
import { Game } from '../src/game.js';

const ID = '01a22a7c-1b3e-7841-a54f-17be38bf7076';
const line = (type, payload) => JSON.stringify({ timestamp: new Date().toISOString(), type, payload }) + '\n';
const usage = (input, cached, output, total) => line('event_msg', { type: 'token_count', info: {
  last_token_usage: { input_tokens: input, cached_input_tokens: cached, cache_write_input_tokens: 0, output_tokens: output, reasoning_output_tokens: 0, total_tokens: input + output },
  total_token_usage: { total_tokens: total } } });

test('Codex 기록: 일꾼·토큰·커밋·브라우저', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-codex-'));
  const day = path.join(dir, '2026', '12', '07');
  fs.mkdirSync(day, { recursive: true });
  const c = new UsageCollector({ root: path.join(dir, 'no-claude'), codexRoot: dir });
  const usages = [], works = [];
  c.on('usage', (u) => usages.push(u));
  c.on('work', (w) => works.push(w));
  c.start(); clearInterval(c.timer);
  const file = path.join(day, `rollout-2026-12-07T10-00-00-${ID}.jsonl`);
  fs.writeFileSync(file, line('session_meta', { id: ID, cwd: '/home/me/my-app' }) + line('turn_context', { cwd: '/home/me/my-app', model: 'gpt-5-codex' })
    + line('event_msg', { type: 'task_started' })
    + line('response_item', { type: 'function_call', name: 'shell', call_id: 'c1', arguments: JSON.stringify({ command: ['bash', '-lc', 'git commit -m x'] }) })
    + line('response_item', { type: 'function_call_output', call_id: 'c1', output: JSON.stringify({ output: '[main 1234] x', metadata: { exit_code: 0 } }) })
    + line('response_item', { type: 'function_call', name: 'exec_command', call_id: 'c2', arguments: JSON.stringify({ cmd: 'npm test' }) })
    + line('response_item', { type: 'function_call_output', call_id: 'c2', output: 'Exit code: 1\n# fail 2' })
    + line('response_item', { type: 'function_call', namespace: 'mcp__playwright', name: 'browser_click', call_id: 'c3', arguments: '{}' })
    + usage(1000, 800, 50, 1050) + usage(1000, 800, 50, 1050)); // 같은 합계가 두 번 → 한 번만 셈
  c.poll();
  assert.equal(usages.length, 1);
  assert.deepEqual([usages[0].ai, usages[0].project, usages[0].model, usages[0].input, usages[0].cacheRead, usages[0].output, usages[0].toolUses], ['codex', 'my-app', 'gpt-5-codex', 200, 800, 50, 3]);
  assert.deepEqual(works.map((w) => w.kind).sort(), ['browser', 'commit', 'test-fail']);
  const w = c.activeSessions();
  assert.equal(w.length, 1);
  assert.deepEqual([w[0].id, w[0].ai, w[0].project, w[0].browser], [shortSid(ID), 'codex', 'my-app', true]);
  assert.equal(c.sessionFile(shortSid(ID)), file);
  fs.appendFileSync(file, line('event_msg', { type: 'task_complete' }) + usage(10, 0, 5, 1065));
  c.poll();
  assert.deepEqual(c.activeSessions().map((x) => x.rest), [true], '일이 끝나면 밖에서 잠깐 쉼');
  { // 🌙 퇴근까지 남은 시간 (왼쪽 일꾼 뱃지·요약 줄): 지금은 쉬는 시간 전부, 1분 뒤엔 1분 줄어듦
    const t0 = Date.now(), ms = restMs(t0), w0 = c.activeSessions(t0)[0], w1 = c.activeSessions(t0 + 60_000)[0];
    assert.ok(w0.leaveIn > ms - 5000 && w0.leaveIn <= ms, String(w0.leaveIn));
    if (restMs(t0 + 60_000) === ms) assert.ok(Math.abs(w0.leaveIn - w1.leaveIn - 60_000) < 5, '1분 뒤엔 1분 덜 남음');
  }
  assert.equal(c.activeSessions(Date.now() + 10 * 60_000 + 1000).length, 0, '쉬는 시간(낮 10분 · 밤 5분)이 지나면 들어감');
  assert.equal(usages.length, 2);

  const g = new Game(path.join(dir, 'save.json'));
  g.onUsage(usages[0]);
  assert.equal(g.state.lifetime.codexMessages, 1);
  assert.equal(g.state.lifetime.codexTokens, 1050);
  assert.equal(g.view().lastAi, 'codex');
});

test('Codex 데스크톱이 복사해 둔 Claude Code 대화는 일꾼·토큰으로 세지 않음 · 한꺼번에 생긴 기록끼리 일꾼 id 가 겹치지 않음', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-codex-mirror-'));
  const day = path.join(dir, '2026', '12', '05');
  fs.mkdirSync(day, { recursive: true });
  const c = new UsageCollector({ root: path.join(dir, 'no-claude'), codexRoot: dir });
  const usages = [];
  c.on('usage', (u) => usages.push(u));
  c.start(); clearInterval(c.timer);
  // 같은 순간에 가져온 기록 둘: id 앞 8자가 같음 (UUID v7 은 앞부분이 시각)
  const M = '01a244be-6ade-7950-883b-d5519d4fdafe', R = '01a244be-6d2c-7020-945d-325ed03b87d5';
  assert.notEqual(shortSid(M), shortSid(R));
  assert.equal(shortSid('aaaaaaaa-0000-4000-8000-000000000001'), 'aaaaaaaa', 'Claude(v4)는 그대로 앞 8자');
  const meta = (id) => line('session_meta', { id, cwd: '/home/me/idea', originator: 'Codex Desktop' });
  // 복사본: turn_context·도구 호출 없이 요청·답변·0 토큰만
  fs.writeFileSync(path.join(day, `rollout-2026-12-05T14-47-39-${M}.jsonl`), meta(M)
    + line('event_msg', { type: 'task_started' }) + line('event_msg', { type: 'user_message', message: '응 고쳐줘' })
    + line('response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '[external_agent_tool_result]\nok\n[/external_agent_tool_result]' }] })
    + usage(0, 0, 0, 246219));
  // 진짜 Codex 작업 (같은 앞 8자)
  fs.writeFileSync(path.join(day, `rollout-2026-12-05T14-47-40-${R}.jsonl`), meta(R)
    + line('event_msg', { type: 'task_started' }) + line('turn_context', { cwd: '/home/me/idea', model: 'gpt-5-codex' }) + usage(100, 0, 20, 120));
  c.poll();
  const w = c.activeSessions();
  assert.deepEqual(w.map((x) => [x.id, x.ai]), [[shortSid(R), 'codex']], '복사본은 일꾼이 아님');
  assert.equal(usages.length, 1); assert.equal(usages[0].session, shortSid(R));
  assert.equal(c.sessionFile(shortSid(R)), path.join(day, `rollout-2026-12-05T14-47-40-${R}.jsonl`));
});

test('Codex 도구 해석·일꾼 카드 요약', () => {
  assert.equal(codexCommand({ type: 'local_shell_call', action: { command: ['git', 'push'] } }), 'git push');
  assert.equal(codexResult({ output: 'Process exited with code 0\nok' }).is_error, false);
  assert.equal(codexResult({ output: JSON.stringify({ output: 'x', metadata: { exit_code: 2 } }) }).is_error, true);
  assert.ok(isCodexBrowserTool({ namespace: 'mcp__chrome-devtools', name: 'take_screenshot' }));
  assert.deepEqual(codexToolLine({ type: 'custom_tool_call', name: 'apply_patch', input: '*** Begin Patch\n*** Update File: src/app.js\n' }), ['✏️', '고치기 app.js']);
  const lines = [
    line('session_meta', { id: ID, cwd: '/p/my-app', git: { branch: 'main' } }),
    line('event_msg', { type: 'user_message', message: '버튼 고쳐줘' }),
    line('response_item', { type: 'function_call', name: 'shell', call_id: 'a', arguments: JSON.stringify({ command: ['bash', '-lc', 'npm test'] }) }),
    line('event_msg', { type: 'agent_message', message: '고쳤어요' }),
  ].map((l) => l.trim());
  const s = summarize(lines);
  assert.deepEqual([s.cwd, s.branch, s.prompt, s.steps.length, s.now?.icon], ['my-app', 'main', '버튼 고쳐줘', 2, '💻']);
});

test('Codex 데스크톱 앱: response_item message 로만 남은 요청·답변', () => {
  const lines = [
    line('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: '<environment_context>…</environment_context>' }] }),
    line('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: '표 만들어줘' }] }),
    line('response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '만들었어요' }] }),
    line('event_msg', { type: 'task_complete' }),
  ].map((l) => l.trim());
  const s = summarize(lines);
  assert.deepEqual([s.prompt, s.steps.length, s.steps[0].text, s.ended], ['표 만들어줘', 1, '만들었어요', true]);
});

test('세션 이름: 같은 폴더의 세션끼리 구분 (Claude 이름·제목·요청, Codex 대화 이름)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-names-'));
  const proj = path.join(dir, 'claude', '-home-me-app');
  const cdx = path.join(dir, 'codex', 'sessions', '2026', '12', '08');
  fs.mkdirSync(proj, { recursive: true }); fs.mkdirSync(cdx, { recursive: true });
  const index = path.join(dir, 'codex', 'session_index.jsonl');
  const c = new UsageCollector({ root: path.join(dir, 'claude'), codexRoot: path.join(dir, 'codex', 'sessions'), codexIndex: index });
  c.start(); clearInterval(c.timer);
  const J = (o) => JSON.stringify(o) + '\n';
  const u = (text) => J({ type: 'user', cwd: '/home/me/app', message: { content: text } });
  const A = 'aaaaaaaa-0000-0000-0000-000000000001', B = 'bbbbbbbb-0000-0000-0000-000000000002', C = 'cccccccc-0000-0000-0000-000000000003';
  fs.writeFileSync(path.join(proj, `${A}.jsonl`), u('첫 요청') + J({ type: 'ai-title', aiTitle: '버튼 색 바꾸기' }));
  fs.writeFileSync(path.join(proj, `${B}.jsonl`), u('다크 모드 넣어줘'));
  fs.writeFileSync(path.join(cdx, `rollout-2026-12-08T10-00-00-${ID}.jsonl`), line('session_meta', { id: ID, cwd: '/home/me/app' }) + line('event_msg', { type: 'task_started' }) + line('turn_context', { cwd: '/home/me/app', model: 'gpt-5-codex' }));
  fs.writeFileSync(index, J({ id: ID, thread_name: '테스트 정리', updated_at: 'x' }));
  c.poll();
  const by = () => Object.fromEntries(c.activeSessions().map((w) => [w.id, w.label]));
  assert.deepEqual(by(), { aaaaaaaa: '버튼 색 바꾸기', bbbbbbbb: '다크 모드 넣어줘', [shortSid(ID)]: '테스트 정리' });
  // /rename 은 자동 제목보다 먼저, 새 제목은 이어서 갱신
  fs.appendFileSync(path.join(proj, `${A}.jsonl`), J({ type: 'agent-name', agentName: '로그인 화면' }));
  fs.appendFileSync(path.join(proj, `${B}.jsonl`), J({ type: 'ai-title', aiTitle: '다크 모드' }));
  fs.writeFileSync(path.join(proj, `${C}.jsonl`), J({ type: 'progress', cwd: '/home/me/app' }));
  c.poll();
  const now = by();
  assert.equal(now.aaaaaaaa, '로그인 화면');
  assert.equal(now.bbbbbbbb, '다크 모드');
  assert.equal(now.cccccccc, undefined, '이름이 아직 없으면 label 없음 (화면은 #2 · #3)');
});

test('일 마친 일꾼은 낮엔 10분, 저녁·밤엔 5분 쉼터에서 쉬다 들어감', () => {
  const at = (h, m = 0) => new Date(2026, 11, 13, h, m).getTime();
  assert.equal(restMs(at(12)), 10 * 60_000, '한낮');
  assert.equal(restMs(at(7)), 10 * 60_000, '아침 7시부터 낮');
  assert.equal(restMs(at(17, 29)), 10 * 60_000);
  assert.equal(restMs(at(17, 30)), 5 * 60_000, '해 질 녘부터 밤');
  assert.equal(restMs(at(23)), 5 * 60_000);
  assert.equal(restMs(at(6, 59)), 5 * 60_000);
});
