#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { Game, SaveTooNewError, onSnack } from './game.js';
import { farmUsing, newestBackup } from './save-file.js';
import { UsageCollector, DemoCollector } from './collector.js';
import { sessionDetail } from './session.js';
import { rewardText } from './records.js';
import { changesBetween } from './changelog.js';
import { savePic, listPics, prunePics, picPath, PIC_MAX_BYTES } from './diary-pics.js';
import { fetchLatest, prefetch, relaunch, installVia, pinSpec, fallbackSpecs, isUpgrade, NPX_SPEC } from './updater.js';
import { ShareConfig, Guestbook, Neighbors, createVisitServer, guestIdentifier, visitView, lanAddresses, cleanText, FARM_NAME_MAX, LanCheck } from './village.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// --version: 버전만 찍고 끝 (업데이트 전에 새 버전을 받아 실행되는지 확인할 때 씀 · 저장은 건드리지 않음)
if (process.argv.includes('--version')) {
  console.log(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
  process.exit(0);
}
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
const RUN_FILE = path.join(SAVE_DIR, DEMO ? 'server-demo.json' : 'server.json');
const running = await farmUsing(SAVE_FILE, RUN_FILE, [PORT, 4317]);
if (running) {
  console.error(`⛔ 이 농장은 이미 켜져 있어요 → http://localhost:${running.port}  (v${running.version}, PID ${running.pid})\n   같은 저장으로 둘을 켜면 서로 덮어써서 농장이 예전으로 돌아갈 수 있어 켜지 않았어요.\n   다른 농장을 따로 켜려면 저장 폴더를 나누세요: AI_FARM_HOME=다른폴더`);
  process.exit(1);
}
// 예전 저장(레포 안 data/save.json)이 있고 새 위치엔 아직 없으면 한 번 복사해 옴 (원본은 그대로 둠)
const OLD_SAVE = path.join(ROOT, 'data', 'save.json');
// AI_FARM_HOME 을 따로 준 경우(테스트용 임시 폴더 등)엔 옮겨 오지 않음 — 빈 농장으로 시험할 수 있게
if (!DEMO && !process.env.AI_FARM_HOME && !fs.existsSync(SAVE_FILE) && fs.existsSync(OLD_SAVE) && !newestBackup(SAVE_FILE)) { // 백업이 있으면 그쪽이 더 최근
  fs.mkdirSync(SAVE_DIR, { recursive: true });
  fs.copyFileSync(OLD_SAVE, SAVE_FILE);
  console.log(`📦 예전 저장을 옮겨 왔어요: ${OLD_SAVE} → ${SAVE_FILE}`);
}
let game;
try {
  game = new Game(SAVE_FILE);
} catch (e) {
  if (!(e instanceof SaveTooNewError)) throw e;
  console.error(`⛔ ${e.message}\n   npx 로 쓰면: npx --yes ai-farm@latest  ·  클론했다면: git pull\n   저장(${SAVE_FILE})은 건드리지 않았어요.`);
  process.exit(1);
}
// 그림일기 그림 폴더 (데모는 따로)
const PIC_DIR = path.join(SAVE_DIR, DEMO ? 'diary-demo' : 'diary');
try { prunePics(PIC_DIR); } catch {}
const collector = DEMO ? new DemoCollector() : new UsageCollector();
const clients = new Set();
const clientErrors = new Set(); // 화면 그리기 오류 (로그에 한 번씩만)

// 게임 상태 + 지금 일하는 Claude 세션들(일꾼)
// rest: 일을 마치고 밖에서 쉬는 중 · snack: 일하다가 새참 중 (둘 다 화면에서 벤치·해먹·모닥불로 감)
const view = () => ({ ...game.view(), workers: collector.activeSessions().map((w) => (!w.rest && onSnack(w.id) ? { ...w, snack: true } : w)), village: villageBrief() });

// ---------- 🏘️ 마을 이웃: 농장 열어 두기(방문용 창구) · 방명록 · 근처 농장 찾기 (src/village.js) ----------
// 주인 창구(PORT)는 127.0.0.1 그대로. 열어 두기를 켰을 때만 방문용 창구(VISIT_PORT)를 같은 네트워크에 엶
const VISIT_PORT = Number(process.env.AI_FARM_VISIT_PORT) || PORT + 10;
const share = new ShareConfig(path.join(SAVE_DIR, DEMO ? 'share-demo.json' : 'share.json'));
const guestbook = new Guestbook(path.join(SAVE_DIR, DEMO ? 'guestbook-demo.json' : 'guestbook.json'));
const neighbors = new Neighbors({ selfId: share.id, info: () => ({ open: !!visitServer, name: share.name, level: game.level, port: VISIT_PORT }) });
let visitServer = null, visitError = null, visitTick = 0;
const visitState = () => visitView(game.view(), { name: share.name, id: share.id, version: PKG.version });
const villageBrief = () => ({ open: !!visitServer, lanBlocked: !!visitServer && !!lanCheck.blocked, unread: guestbook.unread, guests: visitServer?.guests?.() || [] }); // guests: 지금 구경 중인 손님 (주인 화면에서 쉼터를 돌아다님)
// 이 컴퓨터에서 이웃에게 나가는 연결이 막혔는지 (macOS '로컬 네트워크' 권한 · 방화벽). 막히면 손님을 못 알아봐서 주인 화면에 알림
const lanCheck = new LanCheck();
function lanChanged(was) {
  if (was === !!lanCheck.blocked) return;
  console.log(lanCheck.blocked ? `⚠️ 이 컴퓨터가 같은 네트워크의 이웃에게 연결하지 못해요 (${lanCheck.blocked.code}) — ${process.platform === 'darwin' ? "시스템 설정 → 개인정보 보호 및 보안 → 로컬 네트워크에서 농장을 띄운 앱을 켜 주세요" : '방화벽 설정을 확인해 주세요'}` : '🏘️ 이웃에게 다시 연결할 수 있어요');
  broadcast('state', view());
}
// 공유기 확인 (동시에 하나만 · 손님 되묻기가 막혀 의심될 땐 30초에 한 번까지). 답: 'blocked' | 'ok' | 'unknown'
let lanRun = null, lanSuspectAt = 0;
function runLanCheck() {
  return (lanRun ||= (async () => { const was = !!lanCheck.blocked; const r = await lanCheck.check().catch(() => 'unknown'); lanChanged(was); return r; })().finally(() => { lanRun = null; }));
}
setInterval(() => { if (visitServer) runLanCheck(); }, 10 * 60_000).unref();
// 막힌 걸 고칠 시스템 창: macOS 로컬 네트워크 권한 · Windows 방화벽. 그 밖은 없음
function openLanSettings() {
  const [cmd, args] = process.platform === 'darwin' ? ['open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_LocalNetwork']]
    : process.platform === 'win32' ? ['control', ['firewall.cpl']] : [null];
  if (!cmd) return Promise.resolve({ ok: false, error: '이 컴퓨터에선 설정 창을 열 수 없어요' });
  return new Promise((done) => execFile(cmd, args, { windowsHide: true, timeout: 10_000 }, (err) => done(err ? { ok: false, error: '설정 창을 열지 못했어요' } : { ok: true })));
}
// 방명록 손님: 글이 온 주소에 열어 둔 농장이 있는지 물어 그 이름으로 (손님 화면이 알려 준 포트 → 기본 4327 → 이웃 목록에서 본 그 주소의 다른 포트)
const identifyGuest = guestIdentifier({
  selfId: () => share.id, portsFor: (ip) => neighbors.portsFor(ip),
  note: (ip, code, ms) => {
    const was = !!lanCheck.blocked;
    if (lanCheck.note(ip, code, ms) === 'suspect' && Date.now() - lanSuspectAt > 30_000) { lanSuspectAt = Date.now(); runLanCheck(); }
    lanChanged(was);
  },
});
function openVisit() {
  return new Promise((done) => {
    if (visitServer) return done(true);
    const srv = createVisitServer({
      publicDir: PUBLIC, getState: visitState, guestbook, identify: identifyGuest,
      hello: () => ({ id: share.id, name: share.name, level: game.level, version: PKG.version }),
      onGuest(e) {
        game.onGuest();
        console.log(`  📮 방명록: ${e.stamp} ${e.name} — ${e.text}`);
        broadcast('guest', e);
      },
    });
    srv.once('error', (e) => {
      visitError = e.code === 'EADDRINUSE' ? `포트 ${VISIT_PORT} 가 이미 사용 중이에요` : String(e.message || e);
      console.error(`⚠️ 농장을 열지 못했어요: ${visitError}`);
      done(false);
    });
    // 같은 네트워크에서 들어올 수 있게 모든 주소에 (이 창구엔 구경·방명록만 있음)
    srv.listen(VISIT_PORT, '0.0.0.0', () => {
      visitServer = srv;
      visitError = null;
      neighbors.refresh();
      runLanCheck();
      const urls = lanAddresses().map((ip) => `http://${ip}:${VISIT_PORT}`);
      console.log(`🏡 농장 열어 두기: 같은 네트워크에서 ${urls.join(' · ') || `포트 ${VISIT_PORT}`} 로 구경 올 수 있어요`);
      done(true);
    });
  });
}
function closeVisit() {
  if (!visitServer) return;
  visitServer.endClients();
  visitServer.close();
  visitServer.closeAllConnections?.();
  visitServer = null;
  console.log('🏡 농장 열어 두기를 껐어요');
}
const villageView = () => ({
  open: !!visitServer, name: share.name, id: share.id, port: VISIT_PORT, error: visitError,
  urls: visitServer ? lanAddresses().map((ip) => `http://${ip}:${VISIT_PORT}/`) : [],
  guestbook: guestbook.entries, unread: guestbook.unread, seenAt: guestbook.seenAt,
  lanBlocked: !!visitServer && !!lanCheck.blocked, os: process.platform,
});
if (share.open) openVisit();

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
  if (visitServer && ++visitTick % 2 === 0) visitServer.broadcast(); // 구경하는 화면엔 2초마다
}, 1000);
setInterval(() => game.save(), 10_000);
setInterval(() => { try { prunePics(PIC_DIR); } catch {} }, 3600_000); // 오래된 그림일기 그림 정리 (한 시간마다)

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.txt': 'text/plain' };
const TEXT = new Set(['.html', '.js', '.css', '.svg', '.json']);

// 주인 창구는 이 컴퓨터의 우리 화면만 씀:
// - 주소창 이름이 localhost·127.0.0.1 이 아니면 아무것도 주지 않음 (다른 사이트가 DNS 를 바꿔치기해 개인 기록을 읽는 것 막기)
// - 바꾸는 요청(POST 등)은 우리 화면에서 온 것만: 브라우저가 붙이는 Origin 이 우리 주소여야 하고, Origin 이 없으면(스크립트) JSON·그림만
//   (다른 사이트의 폼·fetch 는 Origin 이 그 사이트라 여기서 걸림)
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const LOCAL_ORIGINS = new Set(LOCAL_HOSTS.map((h) => `http://${h}:${PORT}`));
function ownerOnly(req) {
  const host = String(req.headers.host || '').replace(/:\d+$/, '');
  if (!LOCAL_HOSTS.includes(host)) return false;
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.origin, ct = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  return origin ? LOCAL_ORIGINS.has(origin) : ct === 'application/json' || ct === 'image/webp';
}

const server = http.createServer((req, res) => {
  // 다른 사이트가 농장 화면을 안 보이게 겹쳐 띄워 누르게 하는 것(클릭재킹) 막기: 주인 화면은 어떤 페이지에도 들어가지 않음
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  if (!ownerOnly(req)) return res.writeHead(403, { 'Content-Type': 'application/json' }).end('{"ok":false,"error":"forbidden"}');
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return res.writeHead(400).end('bad request'); }

  // 이 포트에 떠 있는 게 AI Farm 인지 확인용 (스킬·스크립트가 씀)
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ...RUN_INFO, latest: latestView() }));
  }
  // 새 버전 받기 (npx 로 켠 경우만): 미리 받아 실행되는지 확인 → 저장하고 새 버전으로 다시 켬
  if (url.pathname === '/api/update' && req.method === 'POST') {
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host) || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end('forbidden');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (VIA !== 'npx' || !latest) return res.end(JSON.stringify({ ok: false, reason: VIA !== 'npx' ? 'git' : 'none' }));
    res.end(JSON.stringify({ ok: true }));
    selfUpdate();
    return;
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
  // 🏘️ 마을 창: 열어 두기 상태·방명록 (GET ?look=1 이면 근처 농장도 찾음) · POST { op } 로 바꿈
  if (url.pathname === '/api/village') {
    const host = String(req.headers.host || '').replace(/:\d+$/, '');
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) return res.writeHead(403).end('forbidden');
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify({ ...villageView(), neighbors: url.searchParams.get('look') ? neighbors.look() : [] }));
    }
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return res.writeHead(403).end('forbidden');
    let body = '';
    req.on('data', (c) => { if (body.length < 4000) body += c; });
    req.on('end', async () => {
      let r = { ok: true };
      try {
        const a = JSON.parse(body);
        if (a.op === 'open') {
          const name = cleanText(a.name, FARM_NAME_MAX);
          if (!name) r = { ok: false, error: '농장 이름을 적어 주세요' };
          else { share.set({ name, open: true }); r = { ok: await openVisit(), error: visitError }; if (!r.ok) share.set({ open: false }); else await runLanCheck(); } // 확인이 끝난 뒤 답해야 화면에 막힘이 바로 보임
        } else if (a.op === 'close') { share.set({ open: false }); closeVisit(); }
        else if (a.op === 'rename') { const name = cleanText(a.name, FARM_NAME_MAX); if (name) share.set({ name }); neighbors.refresh(); }
        else if (a.op === 'seen') guestbook.markSeen();
        else if (a.op === 'remove') r = { ok: guestbook.remove(String(a.id || '')) };
        else if (a.op === 'visit') r = { ok: true, first: game.onVisit(String(a.id || '')) };
        else if (a.op === 'lan-check') { const s = await runLanCheck(); r = { ok: s !== 'blocked', state: s }; }
        else if (a.op === 'lan-settings') r = await openLanSettings();
        else r = { ok: false, error: 'unknown op' };
      } catch (e) { r = { ok: false, error: String(e.message || e) }; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ...r, village: villageView() }));
      broadcast('state', view());
    });
    return;
  }
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`event: state\ndata: ${JSON.stringify(view())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  // 화면에서 난 그리기 오류를 로그에 남김 (화면은 계속 그림). 원인 찾기용, 같은 내용은 한 번만
  if (url.pathname === '/api/client-error' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { if (body.length < 4000) body += c; });
    req.on('end', () => {
      try {
        const { msg, stack } = JSON.parse(body);
        const key = String(msg).slice(0, 200);
        if (!clientErrors.has(key) && clientErrors.size < 50) {
          clientErrors.add(key);
          console.error(`⚠️ 화면 그리기 오류 (v${PKG.version}): ${key}\n${String(stack || '').slice(0, 1500)}`);
        }
      } catch {}
      res.writeHead(204).end();
    });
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
  // no-cache: 새로고침하면 늘 서버에 확인 (새 버전으로 다시 켠 뒤 예전 화면 코드를 캐시에서 쓰지 않게).
  // 확인할 때 ETag(크기·수정 시각)가 같으면 304 로 끝나서 그림 파일까지 매번 다시 받지는 않음
  const st = fs.statSync(file), etag = `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const head = { 'Cache-Control': 'no-cache', ETag: etag, 'Last-Modified': st.mtime.toUTCString() };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head).end(); return; }
  res.writeHead(200, { 'Content-Type': (MIME[ext] || 'application/octet-stream') + (TEXT.has(ext) ? '; charset=utf-8' : ''), ...head });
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
// 지난번에 켰던 버전 (server.json 을 덮어쓰기 전에): 업데이트 직후 처음 여는 화면이 '그 버전 이후 바뀐 점' 을 보여 줄 수 있게.
// 같은 버전으로 다시 켜면 그 버전을 그대로 이어받음 (업데이트 뒤 브라우저를 열기 전에 몇 번 재시작해도 잃지 않게)
const PREV_RUN = (() => { try { return JSON.parse(fs.readFileSync(RUN_FILE, 'utf8')); } catch { return null; } })();
const prevVersion = PREV_RUN?.version === PKG.version ? PREV_RUN.prevVersion ?? null : PREV_RUN?.version ?? null;
// 새 버전이 켜지지 않아 이 버전으로 되돌아온 경우: 되돌린 서버가 그 버전을 알려 줌 (화면이 다시 붙으면 알리고, 그 버전은 [지금 업데이트] 를 다시 권하지 않음).
// 이 프로세스만의 표시라 바로 지움 — 여기서 다시 업데이트해 켜지는 새 서버까지 물려받지 않게
const UPDATE_FAILED = /^\d+\.\d+\.\d+$/.test(process.env.AI_FARM_UPDATE_FAILED || '') ? process.env.AI_FARM_UPDATE_FAILED : null;
delete process.env.AI_FARM_UPDATE_FAILED;
const RUN_INFO = { app: 'ai-farm', version: PKG.version, prevVersion, ...(UPDATE_FAILED && { updateFailed: UPDATE_FAILED }), pid: process.pid, port: PORT, url: `http://localhost:${PORT}`, demo: DEMO, root: ROOT, save: SAVE_FILE, startedAt: new Date().toISOString() };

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
      ? `💡 다음에 켤 때: 아무 폴더의 Claude Code 에 "npx ai-farm@latest --open 을 백그라운드로 실행해서 AI Farm 띄워줘" (터미널이면 npx ai-farm@latest --open)`
      : `💡 다음에 켤 때: 이 폴더(${ROOT})에서 Claude Code 에 "농장 켜줘" (터미널이면 이 폴더에서 npm run open)`);
    console.log(`💡 플러그인을 설치하면 어느 폴더에서든 "농장 켜줘/꺼줘" 만으로 돼요: /plugin marketplace add kyus/ai-farm → /plugin install ai-farm@ai-farm`);
  }
});

// ---------- 새 버전 확인 ----------
const VIA = installVia(ROOT);
const UPDATE_CHECK = process.env.AI_FARM_NO_UPDATE_CHECK !== '1';
let latest = null, updating = false, updateStuck = false; // updateStuck: 이번에 켠 뒤 [지금 업데이트] 로 못 받은 적 있음 → 화면이 Claude Code 에 부탁할 문장을 보여 줌
const latestView = () => (latest ? { version: latest.version, changes: latest.changes, via: VIA, updating, failed: latest.version === UPDATE_FAILED, stuck: updateStuck } : null);
async function checkLatest() {
  try {
    const l = await fetchLatest(PKG.version);
    if (l && l.version !== latest?.version) console.log(`🆕 새 버전 v${l.version} 이 나왔어요 (지금 v${PKG.version}). ${VIA === 'npx' ? '화면의 [지금 업데이트] 로 받을 수 있어요' : `이 폴더(${ROOT})에서 git pull 후 다시 켜세요`}`);
    latest = l;
    broadcast('latest', latestView());
  } catch {} // 오프라인 등: 조용히 다음 확인 때
}
if (UPDATE_CHECK) {
  setTimeout(checkLatest, UPDATE_FAILED ? 1000 : 20_000); // 되돌아온 직후면 화면이 바로 알 수 있게 곧장
  setInterval(checkLatest, 30 * 60_000);
}
async function selfUpdate() {
  if (updating) return;
  updating = true;
  broadcast('latest', latestView());
  console.log('⬇️ 새 버전 받는 중…');
  let got, spec;
  try {
    // 고정한 주소로 먼저, 안 되면 다른 주소로 차례로 (npm 버전·캐시 문제로 한 주소만 막히는 경우)
    const first = await pinSpec(NPX_SPEC, { version: latest?.version }), tries = [first, ...fallbackSpecs(first)];
    let err;
    for (const [k, s] of tries.entries()) {
      try {
        const v = await prefetch(s);
        if (!isUpgrade(v, PKG.version)) throw new Error(`받은 버전 v${v} 이 지금 버전 v${PKG.version} 보다 새것이 아니에요`);
        spec = s; got = v; break;
      } catch (e) {
        err = e;
        if (tries[k + 1]) console.error(`⚠️ ${s} 로 받지 못해 ${tries[k + 1]} 로 다시 해 볼게요: ${e.message}`);
      }
    }
    if (!spec) throw err;
  } catch (e) {
    updating = false;
    updateStuck = true;
    console.error(`⚠️ 새 버전을 받지 못했어요. 지금 농장은 그대로 켜 둘게요: ${e.message}`);
    broadcast('update-failed', { error: e.message });
    broadcast('latest', latestView());
    return;
  }
  console.log(`🔄 v${got} 받음 → 저장하고 새 버전으로 다시 켤게요`);
  stopServing(async () => {
    // 같은 인자로 (단 --open 은 빼고: 화면은 열려 있고, 다시 붙으면 '마을 소식' 이 뜸). 미리 받은 그 커밋으로
    const args = process.argv.slice(2).filter((a) => a !== '--open');
    const child = relaunch(args, spec);
    console.log('💾 저장 완료. 새 버전으로 다시 켜요!');
    // 새 버전이 2분 안에 이 포트로 뜨는지 지켜보고, 안 뜨면 지금 버전으로 다시 켬 (농장이 꺼진 채로 남지 않게).
    // 새 버전이 뜨기도 전에 꺼져 버리면 2분을 기다리지 않고 바로
    let died = false;
    child.on('exit', () => { died = true; });
    child.on('error', () => { died = true; });
    for (let t = 0; t < 120 && !died; t++) {
      await new Promise((r) => setTimeout(r, 1000));
      try {
        const h = await (await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: AbortSignal.timeout(2000) })).json();
        if (h.app === 'ai-farm') process.exit(0);
      } catch {}
    }
    await new Promise((r) => setTimeout(r, 1500)); // 꺼진 새 버전이 포트를 다 놓도록
    console.error(`⚠️ 새 버전이 켜지지 않아 지금 버전 v${PKG.version} 으로 다시 켤게요`);
    spawn(process.execPath, [...process.execArgv, process.argv[1], ...args], { detached: true, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, AI_FARM_UPDATE_FAILED: got } }).unref();
    process.exit(0);
  });
}
// 저장 → 실행 정보에 멈춘 시각 → 연결을 끊고 포트를 놓음 (다음 서버가 같은 포트로 뜰 수 있게)
function stopServing(done) {
  game.save();
  try {
    if (JSON.parse(fs.readFileSync(RUN_FILE, 'utf8')).pid === process.pid)
      fs.writeFileSync(RUN_FILE, JSON.stringify({ ...RUN_INFO, stoppedAt: new Date().toISOString() }, null, 2));
  } catch {}
  for (const c of clients) c.end();
  clients.clear();
  closeVisit();
  server.close(done);
  server.closeAllConnections?.();
}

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
