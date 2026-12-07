#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { Game, SaveTooNewError } from './game.js';
import { UsageCollector, DemoCollector } from './collector.js';
import { sessionDetail } from './session.js';
import { rewardText } from './records.js';
import { changesBetween } from './changelog.js';
import { savePic, listPics, prunePics, picPath, PIC_MAX_BYTES } from './diary-pics.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT) || 4317;
const DEMO = process.argv.includes('--demo') || process.env.DEMO === '1';
const OPEN = process.argv.includes('--open') || process.env.OPEN === '1';

// 기본 브라우저로 주소 열기 (실패해도 서버는 그대로)
function openBrowser(url) {
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : ['xdg-open', [url]];
  execFile(cmd, args, (err) => err && console.log(`브라우저를 자동으로 열지 못했어요. 직접 여세요: ${url}`));
}

// 저장 위치: 코드 폴더가 아니라 사용자 홈(~/.ai-farm). npx 로 실행하면 코드는 캐시에 있어 지워질 수 있기 때문
const SAVE_DIR = process.env.AI_FARM_HOME || path.join(os.homedir(), '.ai-farm');
const SAVE_FILE = path.join(SAVE_DIR, DEMO ? 'save-demo.json' : 'save.json');
// 예전 저장(레포 안 data/save.json)이 있고 새 위치엔 아직 없으면 한 번 복사해 옴 (원본은 그대로 둠)
const OLD_SAVE = path.join(ROOT, 'data', 'save.json');
if (!DEMO && !fs.existsSync(SAVE_FILE) && fs.existsSync(OLD_SAVE)) {
  fs.mkdirSync(SAVE_DIR, { recursive: true });
  fs.copyFileSync(OLD_SAVE, SAVE_FILE);
  console.log(`📦 예전 저장을 옮겨 왔어요: ${OLD_SAVE} → ${SAVE_FILE}`);
}
let game;
try {
  game = new Game(SAVE_FILE);
} catch (e) {
  if (!(e instanceof SaveTooNewError)) throw e;
  console.error(`⛔ ${e.message}\n   npx 로 쓰면: npx --yes github:kyus/ai-farm  ·  클론했다면: git pull\n   저장(${SAVE_FILE})은 건드리지 않았어요.`);
  process.exit(1);
}
// 그림일기 그림 폴더 (데모는 따로)
const PIC_DIR = path.join(SAVE_DIR, DEMO ? 'diary-demo' : 'diary');
try { prunePics(PIC_DIR); } catch {}
const collector = DEMO ? new DemoCollector() : new UsageCollector();
const clients = new Set();

// 게임 상태 + 지금 일하는 Claude 세션들(일꾼)
const view = () => ({ ...game.view(), workers: collector.activeSessions() });

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}

collector.on('ready', (info) => {
  console.log(`📡 수집 시작: ${info.root}${info.codex ? ` + Codex ${info.codex}` : ''} (기존 기록 파일 ${info.files}개는 현재 시점부터 추적)`);
});
collector.on('usage', (u) => {
  const gain = game.onUsage(u);
  console.log(`  +☀️${gain.sun.toFixed(1)} +💧${gain.water.toFixed(1)} +🧪${gain.fert.toFixed(1)}  ← ${u.project} (${u.model})`);
  broadcast('usage', { ...u, gain });
});

// Claude 가 커밋·푸시·테스트를 하면: 보상 + 화면 효과(그 세션 일꾼 위)
collector.on('work', (w) => {
  const reward = game.onWork(w);
  console.log(`  ${reward.icon} ${w.kind} ← ${w.project}`);
  broadcast('work', { ...w, reward });
});

// 게임 루프: 1초마다 진행 + 상태 전송, 10초마다 저장
setInterval(() => {
  game.tick(collector.activeSessions());
  for (const a of game.unlocked || []) {
    console.log(`  🏆 업적: ${a.name}`);
    broadcast('achievement', { id: a.id, icon: a.icon, name: a.name, desc: a.desc, reward: rewardText(a.reward) });
  }
  broadcast('state', view());
}, 1000);
setInterval(() => game.save(), 10_000);
setInterval(() => { try { prunePics(PIC_DIR); } catch {} }, 3600_000); // 오래된 그림일기 그림 정리 (한 시간마다)

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const TEXT = new Set(['.html', '.js', '.css', '.svg', '.json']);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // 이 포트에 떠 있는 게 AI Farm 인지 확인용 (스킬·스크립트가 씀)
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(RUN_INFO));
  }
  // 업데이트 노트: ?from=화면이 보고 있던 버전 → 그 뒤로 지금 버전까지 바뀐 점 (새 버전 알림·버전 표시를 누르면 씀)
  if (url.pathname === '/api/changes') {
    const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'ko';
    const from = url.searchParams.get('from') || '';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ version: RUN_INFO.version, changes: changesBetween(ROOT, { from: /^\d+\.\d+\.\d+$/.test(from) ? from : '', to: RUN_INFO.version, lang }) }));
  }
  // 일꾼(세션)이 지금 무슨 일을 하는지: 대화 기록 끝부분 요약.
  // 대화 내용이 담겨 있어서, 다른 사이트가 주소를 바꿔치기해(DNS 리바인딩) 읽어 가지 못하게 Host 를 확인한다
  if (url.pathname === '/api/session') {
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return res.writeHead(403).end('forbidden');
    const id = url.searchParams.get('id') || '';
    let body;
    try {
      if (collector.sessionInfo) body = collector.sessionInfo(id);
      else { const file = collector.sessionFile(id); body = file && sessionDetail(file); }
    } catch (e) { body = null; }
    if (!body) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: '이 일꾼의 기록을 찾지 못했어요', msg: { k: '이 일꾼의 기록을 찾지 못했어요' } })); }
    const active = collector.activeSessions().some((w) => w.id === id);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ id, active, ...body }));
  }
  // 그림일기(오늘·지난 날)와 업적 진행도: 🏆 창을 열 때 받음. pics: 그림이 저장된 날들
  if (url.pathname === '/api/diary') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ...game.diaryView(), pics: listPics(PIC_DIR) }));
  }
  // 그림일기 그림: GET ?day=YYYY-MM-DD → 그날 그림, POST(image/webp) → 오늘 그림 저장(덮어씀)
  if (url.pathname === '/api/diary/pic') {
    if (req.method === 'POST') {
      // 다른 사이트가 보내지 못하게: 우리 주소로 온 요청 + image/webp (다른 출처면 브라우저가 사전 확인에서 막음)
      const host = String(req.headers.host || '').replace(/:\d+$/, '');
      if (!['localhost', '127.0.0.1', '[::1]'].includes(host) || req.headers['content-type'] !== 'image/webp') return res.writeHead(403).end('forbidden');
      const chunks = [];
      let size = 0;
      req.on('data', (c) => { size += c.length; if (size <= PIC_MAX_BYTES) chunks.push(c); });
      req.on('end', () => {
        let r;
        try { r = size > PIC_MAX_BYTES ? { ok: false, error: 'too big' } : savePic(PIC_DIR, game.day.day, Buffer.concat(chunks)); } catch (e) { r = { ok: false, error: String(e.message || e) }; }
        res.writeHead(r.ok ? 200 : 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(r));
      });
      return;
    }
    const file = picPath(PIC_DIR, url.searchParams.get('day'));
    if (!file || !fs.existsSync(file)) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-cache' });
    return fs.createReadStream(file).pipe(res);
  }
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`event: state\ndata: ${JSON.stringify(view())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (url.pathname === '/api/action' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let result;
      try {
        game.tick();
        result = game.act(JSON.parse(body));
      } catch (e) {
        result = { ok: false, error: String(e.message || e) };
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ...result, state: view() }));
      broadcast('state', view());
    });
    return;
  }

  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end('Not found');
    return;
  }
  const ext = path.extname(file);
  res.writeHead(200, { 'Content-Type': (MIME[ext] || 'application/octet-stream') + (TEXT.has(ext) ? '; charset=utf-8' : '') });
  fs.createReadStream(file).pipe(res);
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`❌ 포트 ${PORT} 가 이미 사용 중이에요. 이미 실행 중이거나, PORT=다른번호 npm start 로 실행하세요.`);
    process.exit(1);
  }
  throw e;
});

// 실행 정보: ~/.ai-farm/server.json (데모는 server-demo.json). 켤 때 쓰고, 정상 종료 때 stoppedAt 을 남긴다.
// "농장 켜줘" 를 받은 Claude 가 어디서(클론·npx) 켰는지 알고 다음에도 같은 곳에서 띄울 수 있게.
// 켜져 있는지는 이 파일이 아니라 /api/health 로 확인한다 (강제 종료되면 파일이 남으므로)
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const RUN_FILE = path.join(SAVE_DIR, DEMO ? 'server-demo.json' : 'server.json');
// 지난번에 켰던 버전 (server.json 을 덮어쓰기 전에): 업데이트 직후 처음 여는 화면이 '그 버전 이후 바뀐 점' 을 보여 줄 수 있게.
// 같은 버전으로 다시 켜면 그 버전을 그대로 이어받음 (업데이트 뒤 브라우저를 열기 전에 몇 번 재시작해도 잃지 않게)
const PREV_RUN = (() => { try { return JSON.parse(fs.readFileSync(RUN_FILE, 'utf8')); } catch { return null; } })();
const prevVersion = PREV_RUN?.version === PKG.version ? PREV_RUN.prevVersion ?? null : PREV_RUN?.version ?? null;
const RUN_INFO = { app: 'ai-farm', version: PKG.version, prevVersion, pid: process.pid, port: PORT, url: `http://localhost:${PORT}`, demo: DEMO, root: ROOT, save: SAVE_FILE, startedAt: new Date().toISOString() };

server.listen(PORT, '127.0.0.1', () => {
  collector.start();
  fs.mkdirSync(SAVE_DIR, { recursive: true });
  fs.writeFileSync(RUN_FILE, JSON.stringify(RUN_INFO, null, 2));
  console.log(`🌾 AI Farm${DEMO ? ' (데모 모드)' : ''} → http://localhost:${PORT}  (저장: ${SAVE_FILE})`);
  if (OPEN) openBrowser(`http://localhost:${PORT}`);
  // 다음에 켜는 방법: 설치를 도운 Claude 가 로그를 읽고 사용자에게 전할 수 있게 (플러그인이 없으면 새 세션은 '농장 켜줘' 를 모름)
  if (!DEMO) {
    const viaNpx = /[\\/]_npx[\\/]/.test(ROOT);
    console.log(viaNpx
      ? `💡 다음에 켤 때: 아무 폴더의 Claude Code 에 "npx github:kyus/ai-farm --open 을 백그라운드로 실행해서 AI Farm 띄워줘" (터미널이면 npx github:kyus/ai-farm --open)`
      : `💡 다음에 켤 때: 이 폴더(${ROOT})에서 Claude Code 에 "농장 켜줘" (터미널이면 이 폴더에서 npm run open)`);
    console.log(`💡 플러그인을 설치하면 어느 폴더에서든 "농장 켜줘/꺼줘" 만으로 돼요: /plugin marketplace add kyus/ai-farm → /plugin install ai-farm@ai-farm`);
  }
});

function shutdown() {
  game.save();
  try {
    if (JSON.parse(fs.readFileSync(RUN_FILE, 'utf8')).pid === process.pid)
      fs.writeFileSync(RUN_FILE, JSON.stringify({ ...RUN_INFO, stoppedAt: new Date().toISOString() }, null, 2));
  } catch {}
  console.log('\n💾 저장 완료. 다음에 또 만나요!');
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
