// Claude Code 사용 기록(~/.claude/projects/**/*.jsonl)을 tail 하여
// 새 assistant 메시지의 토큰 사용량을 실시간으로 이벤트로 내보낸다.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { sessionDetail } from './session.js';
import { CODEX_ROOT, codexThreadNames, codexMeta, codexSessionId, isCodexToolCall, isCodexToolOutput, isCodexBrowserTool, codexCommand, codexResult } from './codex.js';

const DEFAULT_ROOT = path.join(os.homedir(), '.claude', 'projects');
const SEEN_LIMIT = 20000;
// 일하는 세션: 대화 줄(사용자·Claude·도구)이 쓰이면 시작, 턴이 끝나면(end_turn / turn_duration) 바로 쉼.
// 종료 신호 없이 멈춘 세션(강제 종료 등)은 이 시간 동안 조용하면 쉼으로 침
const ACTIVE_MS = 10 * 60_000;
// 턴이 끝난 세션의 일꾼은 바로 들어가지 않고 이만큼 밖에서 쉬다가(벤치·해먹·모닥불 등 쉼터를 돌아다니며) 퇴근. 그사이 다시 일하면 그대로 일하러 감
// 낮(화면이 밝은 7시~17시 반, 컴퓨터 시각)엔 10분 동안 쉼터에서 놀다 들어가고, 저녁·밤엔 5분
export const REST_MS = 5 * 60_000;
export const REST_DAY_MS = 10 * 60_000;
export const restMs = (now = Date.now()) => { const d = new Date(now), h = d.getHours() + d.getMinutes() / 60; return h >= 7 && h < 17.5 ? REST_DAY_MS : REST_MS; };
const WORK_TYPES = new Set(['user', 'assistant', 'attachment', 'progress', 'api-request']);

// Claude 가 실행한 셸 명령 중 농장에 보여 줄 '작업': 커밋·푸시·테스트. 한 명령에 여럿이면(commit && push) 모두
// 결과(tool_result)가 오면 성공·실패를 보고 'work' 이벤트를 냄
// 옵션 갈래가 서로 겹치지 않게 (-C 경로 · -x · --xx 를 한 가지 방법으로만 읽음). 겹치면 'git --x --x … status' 같은 줄에서
// 되짚기가 2^n 번으로 불어나 서버 전체가 멈춤 (명령 글자는 Claude 가 웹에서 옮긴 글·heredoc 파일 내용일 수도 있음)
const GIT = String.raw`\bgit\s+(?:-[Cc]\s+\S+\s+|-(?![Cc]\s)\w[\w-]*(?:=\S+)?\s+|--\w[\w-]*(?:=\S+)?\s+)*`;
const WORK_CMDS = [
  ['commit', new RegExp(GIT + String.raw`commit\b(?![^|;&]*--dry-run)`)],
  ['push', new RegExp(GIT + String.raw`push\b(?![^|;&]*--dry-run)`)],
  ['test', new RegExp([
    String.raw`\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test(?::[\w:-]+)?\b`, // npm test, npm run test:unit
    String.raw`\b(?:npx|pnpm\s+exec|bunx)\s+(?:jest|vitest|mocha|playwright\s+test)\b`,
    String.raw`(?:^|[\s;&|(])(?:jest|vitest|mocha|pytest|rspec|phpunit|tox|ctest)\b`,
    String.raw`\b(?:node|deno|bun)\s+(?:--\S+\s+)*test\b`, String.raw`\bnode\s+--test\b`,
    String.raw`\bpython3?\s+-m\s+(?:pytest|unittest)\b`,
    String.raw`\b(?:go|cargo|dotnet|swift|mix|rake|flutter|dart)\s+test\b`,
    String.raw`(?:\bgradle|gradlew)\s+(?:\S+\s+)*?(?:test|check)\b`,
    String.raw`\bmvn\s+(?:\S+\s+)*?(?:test|verify)\b`,
    String.raw`\bmake\s+(?:test|check)\b`,
  ].join('|'))],
];
// 따옴표 안의 글자는 명령이 아님 (echo "git commit", 커밋 메시지 속 'npm test' 등)
const unquote = (cmd) => cmd.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, "''");
// 아주 긴 명령(heredoc 으로 파일을 통째로 쓰는 것 등)은 앞뒤만 봄: 커밋·푸시·테스트는 보통 앞이나 끝(&& git push)에 있고,
// 통째로 보면 gradle·mvn 갈래처럼 길이에 따라 느려지는 검사가 서버를 붙잡음
const WORK_SCAN = 4000;
export function workKinds(command) {
  if (typeof command !== 'string') return [];
  const c = unquote(command.length > WORK_SCAN * 2 ? `${command.slice(0, WORK_SCAN)}\n${command.slice(-WORK_SCAN)}` : command);
  return WORK_CMDS.filter(([, re]) => re.test(c)).map(([k]) => k);
}
// 출력에 실패가 보이면 실패 (`npm test | grep …` 처럼 파이프 끝의 종료 코드만 남는 경우).
// '0 failed' 는 실패가 아님
const TEST_FAILED = [
  /\b[1-9]\d*\s+(?:failed|failing|failures?|errors?)\b/i, // pytest·jest·mocha·rspec
  /^ℹ fail [1-9]/m, /^# fail [1-9]/m, // node --test
  /^(?:FAIL|--- FAIL)\b/m, // jest·go
  /test result: FAILED/, /BUILD FAILED/, /Tests run: \d+, Failures: (?:[1-9]|\d+, Errors: [1-9])/, // maven·gradle (.* 로 쓰면 'Tests run:' 이 많은 줄에서 느려짐)
];
// 도구 결과 → 이 작업이 잘 됐는지
export function workOutcome(kind, result) {
  const all = Array.isArray(result.content) ? result.content.map((c) => c.text || '').join('\n') : String(result.content || '');
  // 아주 긴 출력은 앞·끝만 (실패 요약은 보통 끝에): 통째로 검사하면 출력 길이에 따라 서버가 붙잡힐 수 있음
  const text = all.length > 40_000 ? `${all.slice(0, 4000)}\n${all.slice(-36_000)}` : all;
  if (kind === 'commit' && /nothing to commit|no changes added to commit/.test(text)) return null; // 커밋할 게 없었음: 아무 일도 아님
  if (kind === 'push' && /Everything up-to-date/.test(text)) return null;
  const ok = !result.is_error;
  if (kind === 'test') return ok && !TEST_FAILED.some((re) => re.test(text)) ? 'test-pass' : 'test-fail';
  return ok ? kind : null; // 커밋·푸시 실패는 조용히
}
const PENDING_LIMIT = 500;

// 브라우저로 화면을 보는 도구 (Chrome DevTools · Claude in Chrome · Playwright · 데스크톱 앱 브라우저 등의 MCP)
// 쓰는 동안 그 일꾼 머리 위에 🖥️, 한 세션에서 이어 쓴 건 BROWSER_GROUP_MS 에 한 번만 'browser' 작업으로 셈
export const isBrowserTool = (name) => /^mcp__.*(?:chrome|browser|playwright|puppeteer)/i.test(name || '');
export const BROWSER_SHOW_MS = 90_000; // 마지막 브라우저 도구 뒤로 이만큼 🖥️ 표시
export const BROWSER_GROUP_MS = 5 * 60_000;

function listJsonl(root) {
  if (!root || !fs.existsSync(root)) return [];
  try {
    return fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(root, f));
  } catch {
    return [];
  }
}

// 기록 파일 → 세션 id: <프로젝트>/<세션>.jsonl, 서브에이전트는 <프로젝트>/<세션>/.../*.jsonl
function sessionOf(root, file) {
  const parts = path.relative(root, file).split(path.sep);
  return parts.length === 2 ? { sid: path.basename(parts[1], '.jsonl'), main: true } : { sid: parts[1], main: false };
}
// 이 줄이 '턴이 끝났다'는 뜻인지 (메인 대화에서만 봄: 서브에이전트가 끝나도 부모는 계속 일함)
function endsTurn(rec) {
  if (rec.type === 'system' && rec.subtype === 'turn_duration') return true;
  const m = rec.message;
  if (rec.type === 'assistant' && m?.stop_reason === 'end_turn') return true;
  // 사용자가 중간에 멈춘 경우
  if (rec.type === 'user' && Array.isArray(m?.content) && m.content.some((c) => c.type === 'text' && /^\[Request interrupted by user/.test(c.text || ''))) return true;
  return false;
}

// 일꾼 id: 세션 id 8자. Claude(UUID v4)는 앞 8자, Codex(UUID v7)는 앞부분이 만든 시각이라 한꺼번에 생긴 기록끼리 겹치므로 끝 8자
export const shortSid = (sid) => (/^[0-9a-f]{8}-[0-9a-f]{4}-7/i.test(sid) ? sid.replace(/-/g, '').slice(-8) : sid.slice(0, 8));

export class UsageCollector extends EventEmitter {
  // codexRoot: OpenAI Codex 기록 폴더 (없으면 그냥 건너뜀, null 이면 Codex 를 읽지 않음)
  // codexIndex: Codex 대화 이름 목록 (기본: sessions 폴더 옆 session_index.jsonl)
  constructor({ root = DEFAULT_ROOT, codexRoot = CODEX_ROOT, codexIndex, intervalMs = 2000 } = {}) {
    super();
    this.root = root;
    this.codexRoot = codexRoot;
    this.codexIndex = codexIndex ?? (codexRoot ? path.join(path.dirname(codexRoot), 'session_index.jsonl') : null);
    this.labels = new Map(); // 세션 id → { name, title, ask, ok, tried } — 같은 폴더의 세션끼리 구분할 이름
    this.intervalMs = intervalMs;
    this.files = new Map(); // file -> { offset, rest }
    this.seen = new Set(); // 이미 집계한 message.id (한 메시지가 여러 줄로 기록됨)
    this.timer = null;
    this.sessions = new Map(); // 세션 id → { last, project, since }
    this.pendingWork = new Map(); // tool_use id → { kinds, project, session } (결과를 기다리는 커밋·푸시·테스트)
    this.mainFile = new Map(); // 세션 id → 그 세션의 대화 기록 파일 (일꾼을 클릭하면 요약해서 보여 줌)
    this.browserAt = new Map(); // 세션 id → { last: 마지막 브라우저 도구 시각, counted: 마지막으로 'browser' 작업을 센 시각 }
  }

  // 일꾼 id(세션 id 앞 8자) → 대화 기록 파일. 일을 마치고 들어간 세션도 찾을 수 있게 따로 기억
  sessionFile(shortId) {
    if (!/^[0-9a-f-]{8}$/i.test(shortId || '')) return null;
    for (const [sid, file] of this.mainFile) if (shortSid(sid) === shortId) return file;
    return null;
  }

  // 지금 일하는 세션들 (먼저 시작한 순). 일꾼 수 = 이 길이
  activeSessions(now = Date.now()) {
    const out = [];
    for (const [id, s] of this.sessions) {
      if (now - s.last > ACTIVE_MS || (s.restAt && now - s.restAt > restMs(now))) { this.sessions.delete(id); continue; }
      const b = this.browserAt.get(id);
      const label = this.labelOf(id, s.ai);
      out.push({ id: shortSid(id), project: s.project, since: s.since, ...(label ? { label } : {}), ...(s.ai !== 'claude' ? { ai: s.ai } : {}), ...(b && now - b.last < BROWSER_SHOW_MS ? { browser: true } : {}), ...(s.restAt ? { rest: true, leaveIn: Math.max(0, s.restAt + restMs(now) - now) } : {}) }); // leaveIn: 쉼터에서 놀다 퇴근하기까지 남은 ms
    }
    // 일하는 일꾼이 먼저, 그 안에서는 먼저 시작한 순 (인원 한도 없음 — 세션마다 한 명)
    return out.sort((a, b) => !!a.rest - !!b.rest || a.since - b.since);
  }
  // 턴이 끝남: 일꾼은 restMs(낮 10분 · 밤 5분) 동안 밖에서 쉬다가 들어감 (activeSessions 의 rest)
  rest(sid) {
    const s = this.sessions.get(sid);
    if (s) s.restAt ||= Date.now();
  }
  touch(sid, project, ai = 'claude') {
    const s = this.sessions.get(sid);
    if (s) { s.last = Date.now(); s.restAt = 0; if (project) s.project = project; }
    else this.sessions.set(sid, { last: Date.now(), since: Date.now(), project: project || '?', ai });
    if (!this.labels.get(sid)?.ok) this.loadLabel(sid);
  }
  // 세션 이름: 직접 붙인 이름(Claude /rename · Codex 대화 이름) → 자동 제목(Claude ai-title) → 받은 요청 앞부분.
  // 처음 볼 때 기록 파일 끝부분을 한 번 읽고(이름·제목은 세션 내내 다시 기록되므로 끝부분에 있음), 그 뒤로는 새 줄에서 갱신
  loadLabel(sid, now = Date.now()) {
    let L = this.labels.get(sid);
    if (!L) {
      this.labels.set(sid, (L = { name: '', title: '', ask: '', ok: false, tried: 0 }));
      if (this.labels.size > 300) this.labels.delete(this.labels.keys().next().value);
    }
    if (L.ok || now - L.tried < 30_000) return;
    L.tried = now;
    const file = this.mainFile.get(sid);
    if (!file) return; // 서브에이전트 기록만 먼저 왔으면 메인 기록을 찾은 뒤 다시
    try {
      const d = sessionDetail(file);
      L.name ||= d.name || ''; L.title ||= d.title || ''; L.ask ||= d.prompt || '';
      L.ok = true;
    } catch {}
  }
  setLabel(sid, key, value) {
    if (!value) return;
    if (!this.labels.has(sid)) this.loadLabel(sid);
    const L = this.labels.get(sid);
    if (L) L[key] = String(value);
  }
  labelOf(sid, ai) {
    const L = this.labels.get(sid);
    const thread = ai === 'codex' && this.codexIndex ? codexThreadNames(this.codexIndex).get(sid) : '';
    const v = String(L?.name || thread || L?.title || L?.ask || '').replace(/\s+/g, ' ').trim();
    return v.length > 48 ? `${v.slice(0, 47)}…` : v;
  }
  // 브라우저 도구를 씀: 머리 위 🖥️ 시각 갱신, 5분에 한 번 'browser' 작업
  noteBrowser(sid, project, session) {
    const now = Date.now(), b = this.browserAt.get(sid) || { last: 0, counted: 0 };
    b.last = now;
    this.browserAt.set(sid, b);
    if (this.browserAt.size > 200) this.browserAt.delete(this.browserAt.keys().next().value);
    if (now - b.counted >= BROWSER_GROUP_MS) { b.counted = now; this.emit('work', { kind: 'browser', project, session, at: now }); }
  }
  // 커밋·푸시·테스트 명령이면 결과를 기다림
  notePending(id, command, project, session) {
    const kinds = workKinds(command);
    if (!kinds.length || !id) return;
    this.pendingWork.set(id, { kinds, project, session });
    if (this.pendingWork.size > PENDING_LIMIT) this.pendingWork.delete(this.pendingWork.keys().next().value);
  }
  resolvePending(id, result) {
    const w = this.pendingWork.get(id);
    if (!w) return;
    this.pendingWork.delete(id);
    for (const k of w.kinds) {
      const kind = workOutcome(k, result);
      if (kind) this.emit('work', { kind, project: w.project, session: w.session, at: Date.now() });
    }
  }

  start() {
    // 활성화 시점 이전의 기록은 집계하지 않는다: 기존 파일은 끝에서부터 tail.
    for (const file of this.listFiles()) {
      try {
        this.files.set(file, { offset: fs.statSync(file).size, rest: '' });
      } catch {}
    }
    this.timer = setInterval(() => this.poll(), this.intervalMs);
    this.emit('ready', { root: this.root, files: this.files.size, codex: this.codexRoot && fs.existsSync(this.codexRoot) ? this.codexRoot : null });
  }

  stop() {
    clearInterval(this.timer);
  }

  listFiles() {
    return [...listJsonl(this.root), ...(this.codexRoot ? listJsonl(this.codexRoot) : [])];
  }
  isCodex(file) {
    return !!this.codexRoot && file.startsWith(this.codexRoot + path.sep);
  }

  poll() {
    for (const file of this.listFiles()) {
      let size;
      try {
        size = fs.statSync(file).size;
      } catch {
        continue;
      }
      let entry = this.files.get(file);
      if (!entry) {
        // 활성화 이후 새로 생긴 세션 파일은 처음부터 읽는다.
        entry = { offset: 0, rest: '' };
        this.files.set(file, entry);
      }
      if (size < entry.offset) entry.offset = 0; // 파일이 잘린 경우
      if (size === entry.offset) continue;
      this.readChunk(file, entry, size);
    }
  }

  readChunk(file, entry, size) {
    const len = size - entry.offset;
    const buf = Buffer.alloc(len);
    const fd = fs.openSync(file, 'r');
    try {
      fs.readSync(fd, buf, 0, len, entry.offset);
    } finally {
      fs.closeSync(fd);
    }
    entry.offset = size;
    const lines = (entry.rest + buf.toString('utf8')).split('\n');
    entry.rest = lines.pop(); // 아직 완성되지 않은 마지막 줄
    if (this.isCodex(file)) return this.readCodex(file, entry, lines);
    const { sid, main } = sessionOf(this.root, file);
    if (main && !this.mainFile.has(sid)) {
      this.mainFile.set(sid, file);
      if (this.mainFile.size > 200) this.mainFile.delete(this.mainFile.keys().next().value);
    }
    for (const line of lines) {
      let rec;
      try {
        rec = JSON.parse(line);
      } catch {
        continue;
      }
      // 대화 줄이면 일하는 중 (비용 기록·자리 비움 요약 같은 줄은 일로 치지 않음)
      if (WORK_TYPES.has(rec.type)) this.touch(sid, rec.cwd ? path.basename(rec.cwd) : null);
      if (main && rec.type === 'agent-name') this.setLabel(sid, 'name', rec.agentName);
      if (main && rec.type === 'ai-title') this.setLabel(sid, 'title', rec.aiTitle);
      this.handleRecord(rec, sid);
      if (main && endsTurn(rec)) this.rest(sid);
    }
  }

  handleRecord(rec, sid) {
    this.watchWork(rec, sid);
    const msg = rec.message;
    if (!msg || msg.role !== 'assistant' || !msg.usage) return;
    const id = msg.id || rec.uuid;
    if (this.seen.has(id)) return;
    this.seen.add(id);
    if (this.seen.size > SEEN_LIMIT) this.seen.delete(this.seen.values().next().value);

    const u = msg.usage;
    const toolUses = Array.isArray(msg.content)
      ? msg.content.filter((c) => c.type === 'tool_use').length
      : 0;
    this.emit('usage', {
      at: Date.now(),
      ai: 'claude',
      model: msg.model,
      project: rec.cwd ? path.basename(rec.cwd) : '?',
      input: u.input_tokens || 0,
      output: u.output_tokens || 0,
      cacheRead: u.cache_read_input_tokens || 0,
      cacheWrite: u.cache_creation_input_tokens || 0,
      toolUses,
      session: sid ? sid.slice(0, 8) : null,
    });
  }
}

// 커밋·푸시·테스트 명령을 기억했다가, 결과가 오면 'work' 이벤트
UsageCollector.prototype.watchWork = function (rec, sid) {
  const content = rec.message?.content;
  if (!Array.isArray(content)) return;
  const project = rec.cwd ? path.basename(rec.cwd) : '?', session = sid ? sid.slice(0, 8) : null;
  for (const c of content) {
    if (c.type === 'tool_use' && isBrowserTool(c.name) && sid) this.noteBrowser(sid, project, session);
    else if (c.type === 'tool_use' && c.name === 'Bash') this.notePending(c.id, c.input?.command, project, session);
    else if (c.type === 'tool_result') this.resolvePending(c.tool_use_id, c);
  }
};

// ---------- OpenAI Codex 기록 (src/codex.js) ----------
// 일꾼: task_started 에 나오고 task_complete 에 들어감 (그 사이 줄들이 '일하는 중'). 토큰: token_count 의 last_token_usage
// (같은 합계가 다시 오면 건너뜀). 프로젝트는 session_meta·turn_context 의 cwd.
// Codex 데스크톱이 Claude Code 대화를 가져와 복사해 둔 기록([external_agent_…])은 차례마다 남는 turn_context·도구 호출이 없음 → 그게 나온 기록만 일꾼·토큰으로 셈
UsageCollector.prototype.readCodex = function (file, entry, lines) {
  if (!entry.cx) {
    const meta = codexMeta(file), sid = meta?.id || codexSessionId(file);
    entry.cx = { sid, project: meta?.cwd ? path.basename(meta.cwd) : '?', model: null, lastTotal: null, working: false, tools: 0, real: false };
    this.mainFile.set(sid, file);
    if (this.mainFile.size > 200) this.mainFile.delete(this.mainFile.keys().next().value);
  }
  const cx = entry.cx, session = shortSid(cx.sid);
  for (const line of lines) {
    let r;
    try { r = JSON.parse(line); } catch { continue; }
    const p = r.payload && typeof r.payload === 'object' ? r.payload : {};
    if ((r.type === 'session_meta' || r.type === 'turn_context') && p.cwd) cx.project = path.basename(p.cwd);
    if (r.type === 'turn_context') { cx.real = true; if (p.model) cx.model = p.model; }
    if (r.type === 'event_msg' && p.type === 'task_started') cx.working = true;
    if (r.type === 'response_item' && isCodexToolCall(p)) {
      cx.working = cx.real = true; // 서버를 켜기 전에 시작한 일이면 task_started 를 못 봤을 수 있음
      cx.tools++;
      if (isCodexBrowserTool(p)) this.noteBrowser(cx.sid, cx.project, session);
      this.notePending(p.call_id || p.id, codexCommand(p), cx.project, session);
    }
    if (r.type === 'response_item' && isCodexToolOutput(p)) this.resolvePending(p.call_id || p.id, codexResult(p));
    if (cx.real && r.type === 'event_msg' && p.type === 'token_count' && p.info?.last_token_usage) {
      const u = p.info.last_token_usage, total = p.info.total_token_usage?.total_tokens ?? null;
      if (total === null || total !== cx.lastTotal) {
        cx.lastTotal = total;
        const cached = u.cached_input_tokens || 0;
        this.emit('usage', {
          at: Date.now(), ai: 'codex', model: cx.model || 'codex', project: cx.project,
          input: Math.max(0, (u.input_tokens || 0) - cached), output: u.output_tokens || 0,
          cacheRead: cached, cacheWrite: u.cache_write_input_tokens || 0,
          toolUses: cx.tools, session,
        });
        cx.tools = 0;
      }
    }
    if (r.type === 'event_msg' && (p.type === 'task_complete' || p.type === 'turn_aborted')) { cx.working = false; this.rest(cx.sid); continue; }
    if (cx.working && cx.real && (r.type === 'event_msg' || r.type === 'response_item' || r.type === 'turn_context')) this.touch(cx.sid, cx.project, 'codex');
  }
};

// 데모 모드: Claude 를 쓰지 않아도 가짜 사용량을 흘려보낸다.
export class DemoCollector extends EventEmitter {
  // 데모: 1~4개 세션이 번갈아 일함 (20초마다 수가 바뀜). 두 번째는 Codex 일꾼,
  // 네 번째는 세 번째와 같은 폴더: 같은 폴더의 세션이 이름으로 구분되는 모습
  activeSessions() {
    const n = 1 + (Math.floor(Date.now() / 20000) % 4);
    const demo = [['demo-api', '로그인 API 고치기'], ['demo-cli', '테스트 정리', 'codex'], ['demo-web', '버튼 색 바꾸기'], ['demo-web', '다크 모드 추가']];
    return demo.slice(0, n).map(([p, label, ai], k) => ({ id: `d${k}`, project: p, label, since: k, ...(ai ? { ai } : {}) }));
  }
  start() {
    this.emit('ready', { root: 'demo', files: 0 });
    this.timer = setInterval(() => {
      const ws = this.activeSessions();
      // 가끔 커밋·푸시·테스트도
      if (Math.random() < 0.06) {
        const w = ws[Math.floor(Math.random() * ws.length)];
        this.emit('work', { kind: ['commit', 'push', 'test-pass', 'test-fail'][Math.floor(Math.random() * 4)], project: w.project, session: w.id, at: Date.now() });
      }
      if (Math.random() < 0.5) return;
      const w = ws[Math.floor(Math.random() * ws.length)];
      this.emit('usage', {
        session: w.id,
        ai: w.ai || 'claude',
        at: Date.now(),
        model: 'demo',
        project: 'demo',
        input: Math.floor(Math.random() * 50),
        output: Math.floor(200 + Math.random() * 1500),
        cacheRead: Math.floor(10000 + Math.random() * 60000),
        cacheWrite: Math.floor(Math.random() * 15000),
        toolUses: Math.floor(Math.random() * 3),
      });
    }, 3000);
  }
  // 데모 일꾼을 클릭했을 때 보여 줄 가짜 진행 상황
  sessionInfo(id) {
    const w = this.activeSessions().find((x) => x.id === id);
    if (!w) return null;
    const now = Date.now();
    return {
      ai: w.ai || 'claude',
      title: { k: '{p} 화면 다듬기', v: { p: w.project } }, cwd: w.project, branch: 'main',
      prompt: w.ai === 'codex' ? '데모예요 — 실제 Codex 세션이면 여기에 받은 요청이 보여요' : '데모예요 — 실제 Claude 세션이면 여기에 받은 요청이 보여요', promptAt: now - 95_000, lastAt: now, ended: false,
      now: { icon: '💻', text: '테스트 실행' },
      steps: [
        { at: now - 80_000, icon: '📖', text: '읽기 app.js', kind: 'tool' },
        { at: now - 60_000, icon: '✏️', text: '고치기 style.css', kind: 'tool' },
        { at: now - 30_000, icon: '💬', text: '버튼 색을 바꿨어요. 테스트를 돌려 볼게요.', kind: 'say' },
        { at: now - 5_000, icon: '💻', text: '테스트 실행', kind: 'tool', running: true },
      ],
      hidden: 0,
    };
  }
  stop() {
    clearInterval(this.timer);
  }
}
