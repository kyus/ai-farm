// 일꾼(Claude 세션)을 클릭했을 때 보여 줄 '지금 무슨 일을 하는지' 요약.
// 세션 기록 파일(.jsonl)의 끝부분만 읽어서: 제목, 지금 받은 요청, 그 뒤로 한 일(도구 실행·답변)을 짧게 뽑는다.
// 기록은 내 컴퓨터 안에서만 읽고 화면에만 보여 준다 (저장하거나 밖으로 보내지 않음).
import fs from 'node:fs';
import path from 'node:path';
import { isCodexToolCall, isCodexToolOutput, codexToolLine, codexResult } from './codex.js';

const TAIL_BYTES = 768 * 1024; // 끝에서 이만큼만 읽음 (긴 세션도 빠르게)
const MAX_STEPS = 40;
const cut = (s, n) => {
  s = String(s ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};
const base = (p) => (p ? path.basename(String(p)) : '');

// 도구 실행 한 줄 요약: [아이콘, 설명]
export function toolLine(name, input = {}) {
  const i = input || {};
  switch (name) {
    case 'Bash': return ['💻', cut(i.description || i.command, 90)];
    case 'Read': return ['📖', `읽기 ${base(i.file_path)}`];
    case 'Edit': case 'MultiEdit': return ['✏️', `고치기 ${base(i.file_path)}`];
    case 'Write': return ['📝', `쓰기 ${base(i.file_path)}`];
    case 'NotebookEdit': return ['✏️', `고치기 ${base(i.notebook_path)}`];
    case 'Grep': return ['🔍', `찾기 "${cut(i.pattern, 40)}"`];
    case 'Glob': return ['🔍', `파일 찾기 ${cut(i.pattern, 40)}`];
    case 'Agent': case 'Task': return ['🤝', `도우미: ${cut(i.description || i.prompt, 70)}`];
    case 'WebSearch': return ['🌐', `검색 "${cut(i.query, 50)}"`];
    case 'WebFetch': { let h = ''; try { h = new URL(i.url).host; } catch {} return ['🌐', `웹 읽기 ${h}`]; }
    case 'TodoWrite': case 'TaskCreate': case 'TaskUpdate': return ['📋', '할 일 목록 정리'];
    case 'AskUserQuestion': return ['❓', '사용자에게 질문'];
    case 'Skill': return ['🧩', `스킬 ${cut(i.skill, 40)}`];
    case 'ToolSearch': return ['🧰', '도구 불러오기'];
    default: {
      const m = /^mcp__(.+?)__(.+)$/.exec(name || '');
      return m ? ['🔌', `${m[1].replace(/[-_]/g, ' ')} · ${m[2].replace(/_/g, ' ')}`] : ['🛠️', cut(name, 40)];
    }
  }
}

// 사용자가 직접 쓴 요청인지 (명령 출력·자동 알림 등은 제외)
// 여는 표시~닫는 표시 덩어리를 지움 (한 번 훑기). 정규식 [\s\S]*? 로 하면 닫는 표시 없이 여는 표시만 많은 글에서 느려짐
function stripBlocks(t, open, close) {
  let out = '', i = 0;
  for (;;) {
    const a = t.indexOf(open, i);
    if (a < 0) return out + t.slice(i);
    const b = t.indexOf(close, a + open.length);
    if (b < 0) return out + t.slice(i);
    out += t.slice(i, a);
    i = b + close.length;
  }
}
function promptText(rec) {
  if (rec.type !== 'user' || rec.isMeta || rec.isSidechain) return null;
  const c = rec.message?.content;
  let t = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : '';
  if (!t || Array.isArray(c) && c.some((x) => x.type === 'tool_result')) return null;
  t = stripBlocks(t, '<system-reminder>', '</system-reminder>').trim(); // 자동으로 붙는 안내는 빼고
  if (/^\s*<(local-command|command-|system-reminder|task-notification|bash-)/.test(t)) {
    const cmd = /<command-name>([^<]+)<\/command-name>/.exec(t);
    return cmd ? cmd[1].trim() : null; // 슬래시 명령은 이름만
  }
  if (/^\[Request interrupted/.test(t)) return null;
  return t || null;
}

// 기록 줄들 → 요약
export function summarize(lines) {
  let title = '', name = '', prompt = null, promptAt = null, steps = [], cwd = '', branch = '', lastAt = null, ended = false, ai = 'claude';
  const open = new Map(); // tool_use id → step (결과 기다리는 중)
  // Codex: CLI 는 요청·답변을 event_msg(user_message·agent_message)로도 남기고, 데스크톱 앱은 response_item message 로만 남김.
  // 둘 다 있으면 event_msg 만 써서 두 번 보이지 않게
  const codexEvents = lines.some((l) => l.includes('"user_message"') || l.includes('"agent_message"'));
  for (const line of lines) {
    let r;
    try { r = JSON.parse(line); } catch { continue; }
    // OpenAI Codex 기록 ({ type, payload }): 요청·답변·도구를 같은 모양의 단계로
    if (r.payload && typeof r.payload === 'object' && ['session_meta', 'turn_context', 'event_msg', 'response_item'].includes(r.type)) {
      const p = r.payload, at = r.timestamp ? Date.parse(r.timestamp) : null;
      ai = 'codex';
      if (p.cwd) cwd = p.cwd;
      if (r.type === 'session_meta' && p.git?.branch) branch = p.git.branch;
      if (r.type === 'event_msg' && p.type === 'user_message' && p.message?.trim()) {
        prompt = cut(p.message, 600); promptAt = at; steps = []; open.clear(); ended = false; lastAt = at;
      } else if (r.type === 'event_msg' && p.type === 'agent_message' && p.message?.trim()) {
        steps.push({ at, icon: '💬', text: cut(p.message, 220), kind: 'say' }); lastAt = at ?? lastAt;
      } else if (r.type === 'response_item' && p.type === 'message' && !codexEvents) {
        const text = (p.content || []).map((x) => x?.text || '').join('\n').trim();
        if (p.role === 'user' && text && !/^[<\[]/.test(text)) { prompt = cut(text, 600); promptAt = at; steps = []; open.clear(); ended = false; lastAt = at; } // <환경 정보>·[자동 알림] 은 요청이 아님
        else if (p.role === 'assistant' && text) { steps.push({ at, icon: '💬', text: cut(text, 220), kind: 'say' }); lastAt = at ?? lastAt; }
      } else if (r.type === 'event_msg' && p.type === 'task_started') ended = false;
      else if (r.type === 'event_msg' && (p.type === 'task_complete' || p.type === 'turn_aborted')) { ended = true; lastAt = at ?? lastAt; }
      else if (r.type === 'response_item' && isCodexToolCall(p)) {
        const [icon, text] = codexToolLine(p);
        const s = { at, icon, text, kind: 'tool', running: true };
        steps.push(s); open.set(p.call_id || p.id, s); lastAt = at ?? lastAt;
      } else if (r.type === 'response_item' && isCodexToolOutput(p)) {
        const s = open.get(p.call_id || p.id);
        if (s) { s.running = false; if (codexResult(p).is_error) s.failed = true; open.delete(p.call_id || p.id); }
      }
      continue;
    }
    if (r.type === 'ai-title' && r.aiTitle) title = r.aiTitle;
    if (r.type === 'agent-name' && r.agentName) name = r.agentName; // /rename 으로 직접 붙인 이름
    if (r.cwd) cwd = r.cwd;
    if (r.gitBranch) branch = r.gitBranch;
    if (r.isSidechain) continue;
    const at = r.timestamp ? Date.parse(r.timestamp) : null;
    const p = promptText(r);
    if (p) { prompt = cut(p, 600); promptAt = at; steps = []; open.clear(); ended = false; lastAt = at; continue; }
    const c = r.message?.content;
    if (r.type === 'assistant' && Array.isArray(c)) {
      lastAt = at ?? lastAt; ended = r.message.stop_reason === 'end_turn';
      for (const x of c) {
        if (x.type === 'text' && x.text?.trim()) steps.push({ at, icon: '💬', text: cut(x.text, 220), kind: 'say' });
        else if (x.type === 'tool_use') {
          const [icon, text] = toolLine(x.name, x.input);
          const s = { at, icon, text, kind: 'tool', running: true };
          steps.push(s); open.set(x.id, s);
        }
      }
    } else if (r.type === 'user' && Array.isArray(c)) {
      lastAt = at ?? lastAt;
      for (const x of c) {
        const s = x.type === 'tool_result' && open.get(x.tool_use_id);
        if (!s) continue;
        s.running = false; if (x.is_error) s.failed = true;
        open.delete(x.tool_use_id);
      }
    } else if (r.type === 'system' && r.subtype === 'turn_duration') ended = true;
  }
  if (ended) for (const s of steps) s.running = false;
  const now = steps.findLast((s) => s.running) || null;
  return {
    title, name, cwd: base(cwd), branch, prompt, promptAt, lastAt, ended, ai,
    now: now && { icon: now.icon, text: now.text },
    steps: steps.slice(-MAX_STEPS),
    hidden: Math.max(0, steps.length - MAX_STEPS),
  };
}

// 파일 끝부분을 읽어 요약 (앞쪽에 잘린 줄은 버림)
export function sessionDetail(file) {
  const size = fs.statSync(file).size, start = Math.max(0, size - TAIL_BYTES);
  const buf = Buffer.alloc(size - start), fd = fs.openSync(file, 'r');
  try { fs.readSync(fd, buf, 0, buf.length, start); } finally { fs.closeSync(fd); }
  const lines = buf.toString('utf8').split('\n');
  if (start > 0) lines.shift();
  // 요청이 잘려 나갔을 수 있음: 그래도 제목·최근 단계는 보여 줌
  return summarize(lines);
}
