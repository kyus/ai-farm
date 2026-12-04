// Claude Code 사용 기록(~/.claude/projects/**/*.jsonl)을 tail 하여
// 새 assistant 메시지의 토큰 사용량을 실시간으로 이벤트로 내보낸다.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { EventEmitter } from 'node:events';

const DEFAULT_ROOT = path.join(os.homedir(), '.claude', 'projects');
const SEEN_LIMIT = 20000;
// 일하는 세션: 대화 줄(사용자·Claude·도구)이 쓰이면 시작, 턴이 끝나면(end_turn / turn_duration) 바로 쉼.
// 종료 신호 없이 멈춘 세션(강제 종료 등)은 이 시간 동안 조용하면 쉼으로 침
const ACTIVE_MS = 10 * 60_000;
const WORK_TYPES = new Set(['user', 'assistant', 'attachment', 'progress', 'api-request']);
const MAX_WORKERS = 8;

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

export class UsageCollector extends EventEmitter {
  constructor({ root = DEFAULT_ROOT, intervalMs = 2000 } = {}) {
    super();
    this.root = root;
    this.intervalMs = intervalMs;
    this.files = new Map(); // file -> { offset, rest }
    this.seen = new Set(); // 이미 집계한 message.id (한 메시지가 여러 줄로 기록됨)
    this.timer = null;
    this.sessions = new Map(); // 세션 id → { last, project, since }
  }

  // 지금 일하는 세션들 (먼저 시작한 순). 일꾼 수 = 이 길이
  activeSessions(now = Date.now()) {
    const out = [];
    for (const [id, s] of this.sessions) {
      if (now - s.last > ACTIVE_MS) { this.sessions.delete(id); continue; }
      out.push({ id: id.slice(0, 8), project: s.project, since: s.since });
    }
    return out.sort((a, b) => a.since - b.since).slice(0, MAX_WORKERS);
  }
  rest(sid) {
    this.sessions.delete(sid);
  }
  touch(sid, project) {
    const s = this.sessions.get(sid);
    if (s) { s.last = Date.now(); if (project) s.project = project; }
    else this.sessions.set(sid, { last: Date.now(), since: Date.now(), project: project || '?' });
  }

  start() {
    // 활성화 시점 이전의 기록은 집계하지 않는다: 기존 파일은 끝에서부터 tail.
    for (const file of this.listFiles()) {
      try {
        this.files.set(file, { offset: fs.statSync(file).size, rest: '' });
      } catch {}
    }
    this.timer = setInterval(() => this.poll(), this.intervalMs);
    this.emit('ready', { root: this.root, files: this.files.size });
  }

  stop() {
    clearInterval(this.timer);
  }

  listFiles() {
    if (!fs.existsSync(this.root)) return [];
    try {
      return fs
        .readdirSync(this.root, { recursive: true })
        .filter((f) => f.endsWith('.jsonl'))
        .map((f) => path.join(this.root, f));
    } catch {
      return [];
    }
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
    const { sid, main } = sessionOf(this.root, file);
    for (const line of lines) {
      let rec;
      try {
        rec = JSON.parse(line);
      } catch {
        continue;
      }
      // 대화 줄이면 일하는 중 (비용 기록·자리 비움 요약 같은 줄은 일로 치지 않음)
      if (WORK_TYPES.has(rec.type)) this.touch(sid, rec.cwd ? path.basename(rec.cwd) : null);
      this.handleRecord(rec, sid);
      if (main && endsTurn(rec)) this.rest(sid);
    }
  }

  handleRecord(rec, sid) {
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

// 데모 모드: Claude 를 쓰지 않아도 가짜 사용량을 흘려보낸다.
export class DemoCollector extends EventEmitter {
  // 데모: 1~3개 세션이 번갈아 일함 (20초마다 수가 바뀜)
  activeSessions() {
    const n = 1 + (Math.floor(Date.now() / 20000) % 3);
    return ['demo-api', 'demo-web', 'demo-docs'].slice(0, n).map((p, k) => ({ id: `d${k}`, project: p, since: k }));
  }
  start() {
    this.emit('ready', { root: 'demo', files: 0 });
    this.timer = setInterval(() => {
      if (Math.random() < 0.5) return;
      const ws = this.activeSessions();
      this.emit('usage', {
        session: ws[Math.floor(Math.random() * ws.length)].id,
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
  stop() {
    clearInterval(this.timer);
  }
}
