// Claude Code 사용 기록(~/.claude/projects/**/*.jsonl)을 tail 하여
// 새 assistant 메시지의 토큰 사용량을 실시간으로 이벤트로 내보낸다.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { EventEmitter } from 'node:events';

const DEFAULT_ROOT = path.join(os.homedir(), '.claude', 'projects');
const SEEN_LIMIT = 20000;

export class UsageCollector extends EventEmitter {
  constructor({ root = DEFAULT_ROOT, intervalMs = 2000 } = {}) {
    super();
    this.root = root;
    this.intervalMs = intervalMs;
    this.files = new Map(); // file -> { offset, rest }
    this.seen = new Set(); // 이미 집계한 message.id (한 메시지가 여러 줄로 기록됨)
    this.timer = null;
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
    for (const line of lines) this.handleLine(line);
  }

  handleLine(line) {
    if (!line.includes('"usage"')) return;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      return;
    }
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
    });
  }
}

// 데모 모드: Claude 를 쓰지 않아도 가짜 사용량을 흘려보낸다.
export class DemoCollector extends EventEmitter {
  start() {
    this.emit('ready', { root: 'demo', files: 0 });
    this.timer = setInterval(() => {
      if (Math.random() < 0.5) return;
      this.emit('usage', {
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
