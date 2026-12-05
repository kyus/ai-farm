#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { Game } from './game.js';
import { UsageCollector, DemoCollector } from './collector.js';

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
const game = new Game(SAVE_FILE);
const collector = DEMO ? new DemoCollector() : new UsageCollector();
const clients = new Set();

// 게임 상태 + 지금 일하는 Claude 세션들(일꾼)
const view = () => ({ ...game.view(), workers: collector.activeSessions() });

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}

collector.on('ready', (info) => {
  console.log(`📡 수집 시작: ${info.root} (기존 기록 파일 ${info.files}개는 현재 시점부터 추적)`);
});
collector.on('usage', (u) => {
  const gain = game.onUsage(u);
  console.log(`  +☀️${gain.sun.toFixed(1)} +💧${gain.water.toFixed(1)} +🧪${gain.fert.toFixed(1)}  ← ${u.project} (${u.model})`);
  broadcast('usage', { ...u, gain });
});

// 게임 루프: 1초마다 진행 + 상태 전송, 10초마다 저장
setInterval(() => {
  game.tick();
  broadcast('state', view());
}, 1000);
setInterval(() => game.save(), 10_000);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const TEXT = new Set(['.html', '.js', '.css', '.svg', '.json']);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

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

server.listen(PORT, '127.0.0.1', () => {
  collector.start();
  console.log(`🌾 AI Farm${DEMO ? ' (데모 모드)' : ''} → http://localhost:${PORT}  (저장: ${SAVE_FILE})`);
  if (OPEN) openBrowser(`http://localhost:${PORT}`);
});

function shutdown() {
  game.save();
  console.log('\n💾 저장 완료. 다음에 또 만나요!');
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
