// OpenAI Codex (CLI·데스크톱 앱) 대화 기록 읽기: ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl
// 한 줄 = { timestamp, type, payload }. 농장에 쓰는 것:
//   session_meta / turn_context  → 프로젝트 폴더(cwd)·모델
//   event_msg task_started / task_complete → 일꾼이 나오고 들어감
//   event_msg token_count (info.last_token_usage) → 토큰 (input_tokens 에 캐시 읽기 포함, total = input + output)
//   response_item function_call · custom_tool_call · local_shell_call (+ *_output) → 커밋·푸시·테스트·브라우저 확인
// 기록은 내 컴퓨터 안에서만 읽는다 (Claude Code 기록과 같음)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const CODEX_ROOT = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');

const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

// 파일 이름의 세션 id: rollout-2026-11-30T12-25-06-<uuid>.jsonl
export function codexSessionId(file) {
  const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i.exec(file);
  return m ? m[1] : path.basename(file, '.jsonl');
}

// 파일 첫머리의 session_meta (이미 있던 파일을 끝부터 읽을 때 프로젝트 폴더를 알려고)
export function codexMeta(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(256 * 1024), n = fs.readSync(fd, buf, 0, buf.length, 0);
    for (const line of buf.toString('utf8', 0, n).split('\n').slice(0, 20)) {
      const r = parse(line);
      if (r?.type === 'session_meta' && r.payload) return { id: r.payload.id, cwd: r.payload.cwd, branch: r.payload.git?.branch };
    }
  } catch {} finally { if (fd !== undefined) fs.closeSync(fd); }
  return null;
}

// Codex 가 대화마다 붙이는 이름(앱 목록에 보이는 것). 세션 기록 안에는 없고 ~/.codex/session_index.jsonl 에 따로 있음:
// 한 줄 = { id, thread_name, updated_at } (id 는 session_meta 의 id). 파일이 바뀔 때만 다시 읽음 (확인은 3초에 한 번)
const names = new Map(); // 파일 → { checked, mtime, map }
export function codexThreadNames(file, now = Date.now()) {
  let c = names.get(file);
  if (!c) names.set(file, (c = { checked: 0, mtime: -1, map: new Map() }));
  if (now - c.checked < 3000) return c.map;
  c.checked = now;
  let mtime = 0;
  try { mtime = fs.statSync(file).mtimeMs; } catch { c.map = new Map(); c.mtime = 0; return c.map; }
  if (mtime === c.mtime) return c.map;
  const map = new Map();
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const r = parse(line);
      if (r?.id && r.thread_name) map.set(String(r.id), String(r.thread_name)); // 같은 id 가 또 나오면 나중 것(새 이름)
    }
  } catch {}
  c.mtime = mtime; c.map = map;
  return map;
}

const TOOL_CALLS = new Set(['function_call', 'custom_tool_call', 'local_shell_call']);
const TOOL_OUTPUTS = new Set(['function_call_output', 'custom_tool_call_output', 'local_shell_call_output']);
export const isCodexToolCall = (p) => TOOL_CALLS.has(p?.type);
export const isCodexToolOutput = (p) => TOOL_OUTPUTS.has(p?.type);
export const codexToolName = (p) => [p.namespace, p.name].filter(Boolean).join('__') || p.type;
export const isCodexBrowserTool = (p) => /chrome|browser|playwright|puppeteer/i.test(codexToolName(p));

// 도구 호출 → 실행한 셸 명령 (없으면 null). shell: { command: [...] } · exec_command: { cmd } · local_shell_call: action.command · exec: 원문
export function codexCommand(p) {
  const a = p.type === 'local_shell_call' ? p.action : typeof p.arguments === 'string' ? parse(p.arguments) : p.arguments;
  const c = a?.cmd ?? a?.command;
  if (Array.isArray(c)) return c.join(' ');
  if (typeof c === 'string') return c;
  if (typeof p.input === 'string') return p.input; // custom_tool_call (exec 등): 입력 원문
  return null;
}

// 도구 결과 → { content, is_error } (Claude 의 tool_result 모양으로 맞춰 workOutcome 에 넘김)
export function codexResult(p) {
  const o = p.output;
  let text = Array.isArray(o) ? o.map((x) => x?.text || '').join('\n') : String(o ?? '');
  let code = null;
  const j = typeof o === 'string' && o.startsWith('{') ? parse(o) : null;
  if (j) { if (typeof j.output === 'string') text = j.output; code = j.metadata?.exit_code ?? j.exit_code ?? null; }
  if (code === null) { const m = /(?:Exit code|exited with code)[:\s]+(-?\d+)/i.exec(text); if (m) code = +m[1]; }
  return { content: text, is_error: code !== null && code !== 0 };
}

// 일꾼 카드용 한 줄 요약: [아이콘, 설명]
const cut = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
export function codexToolLine(p) {
  const name = p.name || '';
  if (name === 'apply_patch') {
    const f = /\*\*\* (?:Update|Add|Delete) File: (.+)/.exec(p.input || codexCommand(p) || '');
    return ['✏️', f ? `고치기 ${path.basename(f[1].trim())}` : '고치기'];
  }
  if (isCodexBrowserTool(p)) return ['🔌', cut(codexToolName(p).replace(/__/g, ' · ').replace(/[-_]/g, ' '), 60)];
  const cmd = codexCommand(p);
  if (cmd && (p.type === 'local_shell_call' || /^(?:shell|exec_command|exec|local_shell|container\.exec)$/.test(name))) return ['💻', cut(cmd, 90)];
  return ['🛠️', cut(codexToolName(p).replace(/__/g, ' · '), 50)];
}
