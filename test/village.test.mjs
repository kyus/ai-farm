// 🏘️ 마을 이웃 테스트: `npm test`
// 구경용 상태에 개인 기록이 새지 않는지, 방명록 제한, 방문용 창구가 농장을 바꾸는 주소를 막는지, 업적 셈
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Game, DECOR, MONORAIL } from '../src/game.js';
import { ACHIEVEMENTS } from '../src/records.js';
import { visitView, demoJobs, Guestbook, ShareConfig, createVisitServer, guestIdentifier, fetchHello, cleanText, isPrivateIPv4, isLocalPeer, isVisitHost, Neighbors, DEMO_FARMERS, GUEST_EVERY_MS, GUEST_KEEP, STAMPS, LanCheck, tcpTry, sameSubnet } from '../src/village.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-village-'));
const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const newGame = () => quiet(() => new Game(path.join(tmp(), 'save.json')));

test('구경용 상태: 농장 모습은 담고 코인·자원·일지·세션·일꾼 이름은 뺀다', () => {
  const g = newGame();
  g.state.coins = 123456;
  g.addLog('비밀 프로젝트 secret-repo 에서 일했어요');
  const v = { ...g.view(), workers: [{ id: 'sess-1', project: 'secret-repo', label: '로그인 고치기' }] };
  const out = visitView(v, { name: '보리네 농장', id: 'abcdefabcdef', version: '0.9.0' });
  const text = JSON.stringify(out);
  assert.ok(!text.includes('secret-repo'), '프로젝트 이름이 새면 안 됨');
  assert.ok(!text.includes('sess-1'), '세션 id 가 새면 안 됨');
  assert.ok(!text.includes('로그인 고치기'));
  assert.equal(out.coins, 0);
  assert.equal(out.log, undefined);
  assert.equal(out.lifetime, undefined);
  assert.equal(out.flow, undefined);
  assert.equal(out.lateNight, 0);
  const vc = visitView({ ...v, crafted: { 'jam-workshop': { made: 7, last: 12345 } } });
  assert.deepEqual(vc.crafted, { 'jam-workshop': { made: 7 } }, '공방 마지막 판매 코인은 빼고');
  const vp = visitView({ ...v, workshops: { 'cheese-workshop': { paused: true, every: 60 } }, conv: { prism: { paused: true } } });
  assert.deepEqual(vp.workshops, { 'cheese-workshop': {} }, '공방 멈춤(⏸)은 주인만 보는 표시');
  assert.equal(vp.conv, undefined, '프리즘·구름 기계 상태(멈춤 포함)도 안 보냄');
  assert.deepEqual(out.workers.map((w) => w.project), DEMO_FARMERS);
  assert.deepEqual(out.decor, v.decor);
  assert.deepEqual(out.plots, v.plots);
  assert.equal(out.visit.name, '보리네 농장');
});

test('데모 농부: 서로 다른 밭으로, 다 자란 칸은 수확', () => {
  const crops = [{ id: 'carrot', grow: 10 }];
  const plots = [{ crop: 'carrot', progress: 10 }, { crop: 'carrot', progress: 10 }, { crop: 'carrot', progress: 10 }, { crop: 'carrot', progress: 10 }];
  for (const now of [0, 16_000, 77_777, 1e12]) {
    const jobs = demoJobs(plots, crops, now);
    assert.equal(jobs.length, 3);
    assert.equal(new Set(jobs.map((j) => j.plot)).size, 3);
    assert.ok(jobs.every((j) => j.kind === 'harvest'));
  }
  assert.equal(demoJobs([{ crop: null, progress: 0 }], crops, 0)[0].kind, 'plant');
  assert.equal(demoJobs([{}], crops, 0).length, 1, '밭이 한 칸이면 한 명만');
  assert.deepEqual(demoJobs([], crops, 0), []);
});

test('방명록: 글자 수·도장·한 기기에서 1분에 한 번·최근 것만', () => {
  const dir = tmp(), book = new Guestbook(path.join(dir, 'guestbook.json'));
  assert.equal(book.add({ name: '', text: 'hi' }).ok, false);
  assert.equal(book.add({ name: 'a', text: '   ' }).ok, false);
  const r = book.add({ name: '아주아주아주아주아주아주긴농장이름입니다요', text: 'x'.repeat(300), stamp: '<b>', farm: 'abcdefabcdef' }, '1.1.1.1', 1000);
  assert.ok(r.ok);
  assert.equal([...r.entry.name].length, 20, '이름은 농장 이름 길이까지');
  assert.equal(r.entry.farm, 'abcdefabcdef', '남긴 이웃 농장 id');
  assert.equal(book.add({ name: 'a', text: 'b', farm: '../x' }, '3.3.3.3', 1000).entry.farm, undefined);
  assert.equal(r.entry.text.length, 100);
  assert.equal(r.entry.stamp, STAMPS[0], '모르는 도장은 기본 도장으로');
  const again = book.add({ name: 'a', text: 'b' }, '1.1.1.1', 1000 + GUEST_EVERY_MS - 1);
  assert.equal(again.ok, false);
  assert.ok(again.wait > 0);
  assert.ok(book.add({ name: 'a', text: 'b' }, '2.2.2.2', 2000).ok, '다른 기기는 바로');
  assert.equal(book.unread, 3);
  book.markSeen(5000);
  assert.equal(book.unread, 0);
  // 다시 불러와도 그대로 · IP 는 남기지 않음
  const saved = fs.readFileSync(path.join(dir, 'guestbook.json'), 'utf8');
  assert.ok(!saved.includes('1.1.1.1'));
  const book2 = new Guestbook(path.join(dir, 'guestbook.json'));
  assert.equal(book2.entries.length, 3);
  assert.ok(book2.remove(book2.entries[0].id));
  assert.equal(book2.entries.length, 2);
  for (let k = 0; k < GUEST_KEEP + 5; k++) book2.add({ name: 'n', text: `t${k}` }, `ip${k}`, 10_000 + k);
  assert.equal(book2.entries.length, GUEST_KEEP);
  assert.equal(book2.entries[0].text, `t${GUEST_KEEP + 4}`, '새 글이 맨 앞');
});

test('글 다듬기: 줄바꿈·제어 문자·방향 바꾸는 문자를 지움', () => {
  assert.equal(cleanText('  안녕\n\t하세요‮  ', 20), '안녕 하세요');
  assert.equal(cleanText(42, 10), '');
  assert.equal(cleanText('🌻🌻🌻', 2), '🌻🌻', '이모지도 한 글자');
});

test('설정: 처음엔 닫힘 · id 는 한 번 정하면 그대로', () => {
  const file = path.join(tmp(), 'share.json');
  const a = new ShareConfig(file);
  assert.equal(a.open, false);
  a.set({ open: true, name: '  보리네\n농장  ' });
  const b = new ShareConfig(file);
  assert.equal(b.open, true);
  assert.equal(b.name, '보리네 농장');
  assert.equal(b.id, a.id);
  assert.match(b.id, /^[a-f0-9]{12}$/);
});

test('사설 주소만 이웃으로', () => {
  for (const ip of ['192.168.0.12', '10.1.2.3', '172.20.0.1']) assert.ok(isPrivateIPv4(ip), ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '127.0.0.1', 'evil.com', '']) assert.ok(!isPrivateIPv4(ip), ip);
});

test('이웃 소식: 보낸 곳 주소로만 · 엉뚱한 메시지는 버림 · 나는 빼고', () => {
  const nb = new Neighbors({ selfId: 'aaaaaaaaaaaa', info: () => ({ open: false }) });
  nb.ensure = () => {}; // 소켓 없이
  const msg = (o) => Buffer.from(JSON.stringify(o));
  nb.onMessage(msg({ app: 'ai-farm', t: 'here', id: 'bbbbbbbbbbbb', name: '이웃\n농장', level: 12, port: 4327 }), { address: '192.168.0.20' });
  nb.onMessage(msg({ app: 'ai-farm', t: 'here', id: 'aaaaaaaaaaaa', name: '나', level: 1, port: 4327 }), { address: '192.168.0.21' });
  nb.onMessage(msg({ app: 'ai-farm', t: 'here', id: 'cccccccccccc', name: 'x', level: 1, port: 99999 }), { address: '192.168.0.22' });
  nb.onMessage(msg({ app: 'ai-farm', t: 'here', id: 'dddddddddddd', name: 'x', level: 1, port: 4327 }), { address: '8.8.8.8' });
  nb.onMessage(msg({ app: 'other', t: 'here', id: 'eeeeeeeeeeee', port: 4327 }), { address: '192.168.0.23' });
  nb.onMessage(Buffer.from('not json'), { address: '192.168.0.24' });
  const list = nb.look();
  assert.deepEqual(list, [{ id: 'bbbbbbbbbbbb', name: '이웃 농장', level: 12, url: 'http://192.168.0.20:4327/' }]);
});

test('이웃 연결 막힘 알아채기: 와이파이 공유기에 모든 연결이 바로 막힐 때만 · 그 밖엔 풀림', async () => {
  let rs = {}, gw = '10.0.0.1';
  const fast = { code: 'EHOSTUNREACH', ms: 3 };
  const lc = new LanCheck({ gateway: async () => gw, tryConnect: async (ip, port) => rs[port] || fast, lan: () => [{ address: '10.0.0.9', netmask: '255.255.255.0' }] });
  assert.equal(await lc.check(), 'blocked', '공유기 모든 포트에 바로 EHOSTUNREACH = 막힘 (macOS 로컬 네트워크 권한)');
  assert.equal(lc.blocked.code, 'EHOSTUNREACH');
  rs = { 443: { code: 'timeout', ms: 2000 } };
  assert.equal(await lc.check(), 'ok', '공유기가 한 포트라도 조용히 버리면(시간 초과) 이 컴퓨터는 나갈 수 있는 것 → 다시 확인으로 풀림');
  assert.equal(lc.blocked, null);
  rs = {}; await lc.check();
  rs = { 53: { code: 'refused', ms: 900 } };
  assert.equal(await lc.check(), 'ok');
  rs = { 443: { code: 'EHOSTUNREACH', ms: 3000 }, 80: { code: 'EHOSTUNREACH', ms: 3000 }, 53: { code: 'EHOSTUNREACH', ms: 3000 } };
  assert.equal(await lc.check(), 'ok', '느린 EHOSTUNREACH 는 막힘이 아님');
  rs = {}; await lc.check();
  gw = '10.8.0.1';
  assert.equal(await lc.check(), 'unknown', 'VPN 처럼 와이파이 밖 공유기로는 판단하지 않음');
  assert.equal(lc.blocked, null, '판단할 수 없으면 경고를 남기지 않음');
  gw = null;
  assert.equal(await lc.check(), 'unknown');
  assert.equal(await new LanCheck({ lan: () => [], gateway: async () => { throw new Error('묻지 않아야 함'); } }).check(), 'unknown', '네트워크가 없으면 묻지 않음');
});

test('이웃 연결 막힘 알아채기: 손님 되묻기는 의심만 (손님 방화벽일 수 있음) · 손님에게 닿으면 풀림', async () => {
  const lc = new LanCheck({ gateway: async () => '10.0.0.1', tryConnect: async () => ({ code: 'EHOSTUNREACH', ms: 2 }), lan: () => [{ address: '10.0.0.9', netmask: '255.255.255.0' }] });
  assert.equal(lc.note('10.0.0.5', 'EHOSTUNREACH', 2), 'suspect');
  assert.equal(lc.blocked, null, '되묻기만으로는 막힘으로 정하지 않음');
  assert.equal(lc.note('8.8.8.8', 'EHOSTUNREACH', 2), null, '바깥 주소는 무시');
  await lc.check();
  assert.ok(lc.blocked);
  lc.note('10.0.0.5', 'ETIMEDOUT', 1500);
  assert.ok(lc.blocked, '시간 초과는 판단하지 않음');
  lc.note('10.0.0.5', 'ECONNREFUSED', 5);
  assert.equal(lc.blocked, null, '손님 컴퓨터에 닿았으면 (농장이 안 열렸어도) 풀림');
  assert.ok(sameSubnet('10.0.0.1', { address: '10.0.0.9', netmask: '255.255.255.0' }));
  assert.ok(!sameSubnet('10.0.1.1', { address: '10.0.0.9', netmask: '255.255.255.0' }));
  assert.ok(!sameSubnet('10.0.0.9', { address: '10.0.0.9', netmask: '255.255.255.0' }), '나 자신은 공유기가 아님');
});

test('이웃 연결 막힘 알아채기: 실제 연결 결과 (연결됨 · 거절됨)', async () => {
  const srv = http.createServer().listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const port = srv.address().port;
  assert.equal((await tcpTry('127.0.0.1', port)).code, 'ok');
  srv.close();
  await new Promise((r) => srv.once('close', r));
  assert.equal((await tcpTry('127.0.0.1', port)).code, 'refused');
  const seen = [];
  await fetchHello('127.0.0.1', port, 500, (code, ms) => seen.push(code));
  assert.deepEqual(seen, ['ECONNREFUSED'], '되묻기 결과를 한 번 알려 줌');
});

test('방문용 창구: 구경·방명록만, 농장을 바꾸는 주소는 없음', async () => {
  const g = newGame();
  const book = new Guestbook(path.join(tmp(), 'guestbook.json'));
  const got = [];
  // 손님 쪽 농장 (열어 둔 이웃): 방명록 이름을 여기에 물어봄
  const guestFarm = createVisitServer({ publicDir: path.join(ROOT, 'public'), guestbook: new Guestbook(path.join(tmp(), 'g2.json')), getState: () => ({}), hello: () => ({ id: 'bbbbbbbbbbbb', name: '보리네 농장', level: 3 }) });
  await new Promise((r) => guestFarm.listen(0, '127.0.0.1', r));
  const guestPort = guestFarm.address().port;
  const srv = createVisitServer({
    publicDir: path.join(ROOT, 'public'), guestbook: book, onGuest: (e) => got.push(e),
    getState: () => visitView(g.view(), { name: '시험 농장' }), hello: () => ({ id: 'abcdefabcdef', name: '시험 농장', level: g.level }),
    identify: guestIdentifier({ selfId: () => 'abcdefabcdef', defaultPort: 1 }), // 기본 포트엔 아무것도 없음
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.equal(home.headers.get('x-frame-options'), 'DENY', '다른 사이트에 겹쳐 띄우지 못하게');
    assert.match(await home.text(), /visit\.js/);
    assert.equal((await fetch(`${base}/visit/hello`).then((r) => r.json())).app, 'ai-farm');
    const st = await fetch(`${base}/visit/state`).then((r) => r.json());
    assert.equal(st.visit.name, '시험 농장');
    assert.equal(st.coins, 0);
    // 농장을 바꾸거나 개인 기록을 읽는 주소는 없음
    for (const p of ['/api/action', '/api/session?id=x', '/api/diary', '/api/village', '/events', '/api/update']) {
      const r = await fetch(base + p, { method: p === '/api/action' || p === '/api/update' ? 'POST' : 'GET', body: p === '/api/action' ? '{"type":"harvestAll"}' : undefined });
      assert.equal(r.status, 404, p);
    }
    assert.equal((await fetch(`${base}/../src/game.js`)).status, 404);
    // 방명록: JSON 이 아니면 막음 (다른 사이트가 몰래 쓰는 것) · JSON 이면 받음
    assert.equal((await fetch(`${base}/visit/guestbook`, { method: 'POST', body: 'name=a&text=b', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status, 403);
    const post = (body) => fetch(`${base}/visit/guestbook`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    // 열어 둔 농장이 없는 손님: 구경은 되지만 방명록은 못 씀
    assert.deepEqual(await fetch(`${base}/visit/me`).then((r) => r.json()), { ok: false });
    const closed = await post({ name: '사칭', text: '안녕', stamp: '🐾' });
    assert.equal(closed.status, 403);
    assert.equal(got.length, 0);
    // 자기 농장을 열어 둔 손님: 그 농장 이름으로 (적어 보낸 이름은 무시)
    assert.deepEqual(await fetch(`${base}/visit/me?from=${guestPort}`).then((r) => r.json()), { ok: true, name: '보리네 농장' });
    const ok = await post({ name: '사칭', text: '농장 예뻐요', stamp: '🐾', from: guestPort }).then((r) => r.json());
    assert.ok(ok.ok);
    assert.equal(ok.entry.name, '보리네 농장');
    assert.equal(ok.entry.farm, 'bbbbbbbbbbbb');
    assert.equal(got.length, 1);
    const list = await fetch(`${base}/visit/guestbook`).then((r) => r.json());
    assert.equal(list.entries[0].text, '농장 예뻐요');
    assert.equal(list.entries[0].name, '보리네 농장');
    assert.equal(list.entries[0].stamp, '🐾');
    // 내 농장을 내가 구경할 땐 안내만
    assert.deepEqual(await fetch(`${base}/visit/me?from=${srv.address().port}`).then((r) => r.json()), { ok: false, self: true });
    // 이상한 요청 줄 하나로 서버가 꺼지지 않음
    const raw = await new Promise((resolve) => {
      const sock = net.connect(srv.address().port, '127.0.0.1', () => sock.write('GET http://[ HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n'));
      let out = '';
      sock.on('data', (d) => { out += d; });
      sock.on('close', () => resolve(out));
      sock.on('error', () => resolve(out));
      setTimeout(() => sock.destroy(), 1000);
    });
    assert.match(raw, /^HTTP\/1\.1 400/);
    assert.equal((await fetch(`${base}/visit/hello`)).status, 200, '그 뒤에도 살아 있음');
    // 주소창 이름이 IP·localhost·.local 이 아니면 막음 (DNS 바꿔치기)
    const evil = await new Promise((resolve) => http.get({ host: '127.0.0.1', port: srv.address().port, path: '/visit/state', headers: { Host: 'evil.example.com' } }, (r) => { r.resume(); resolve(r.statusCode); }));
    assert.equal(evil, 403);
  } finally {
    for (const x of [srv, guestFarm]) { x.endClients(); x.close(); x.closeAllConnections?.(); }
  }
});

test('방문용 창구: 같은 네트워크·이 컴퓨터에서 온 요청만 받음', async () => {
  for (const ip of ['192.168.0.5', '10.1.2.3', '172.20.0.1', '127.0.0.1', '::ffff:192.168.45.10', '::1']) assert.ok(isLocalPeer(ip), ip);
  for (const ip of ['8.8.8.8', '::ffff:1.2.3.4', '100.64.0.1', '2001:db8::1', '', undefined]) assert.ok(!isLocalPeer(ip), String(ip));
  for (const h of ['192.168.45.103:4327', 'localhost:4327', 'my-mac.local:4327', '10.0.0.2']) assert.ok(isVisitHost(h), h);
  for (const h of ['evil.example.com', 'evil.example.com:4327', '', undefined, '192.168.0.1.evil.com']) assert.ok(!isVisitHost(h), String(h));
  const srv = createVisitServer({ publicDir: path.join(ROOT, 'public'), guestbook: new Guestbook(path.join(tmp(), 'g.json')), getState: () => ({}), hello: () => ({}), allowPeer: () => false });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    assert.equal((await fetch(`http://127.0.0.1:${srv.address().port}/visit/state`)).status, 403);
  } finally {
    srv.close();
    srv.closeAllConnections?.();
  }
});

test('주인 화면: 손님 글을 알림(innerHTML)에 넣을 때 이스케이프', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
  const fn = app.slice(app.indexOf('function onGuest('), app.indexOf('function renderVillageBadge('));
  assert.match(fn, /name: esc\(e\.name\)/);
  assert.match(fn, /text: esc\(e\.text\)/);
  // 일지: 프로젝트 이름(폴더 이름)·예전 글도 이스케이프 (폴더 이름에 '<' 가 들어갈 수 있음)
  const log = app.slice(app.indexOf('function renderLog('), app.indexOf('function renderTooltip('));
  assert.match(log, /project: hideNames \? '📁' : esc\(v\.project\)/);
  assert.match(log, /esc\(tr\(l\.text\)\)/);
});

test('손님이 눌러 볼 수 있는 장식: game.js 의 guest 플래그와 visit.js 의 GUEST_PLAY 가 맞음', () => {
  const visit = fs.readFileSync(path.join(ROOT, 'public', 'visit.js'), 'utf8');
  const block = visit.slice(visit.indexOf('const GUEST_PLAY = {'), visit.indexOf('function guestPlay('));
  const played = [...block.matchAll(/^ {2}'?([a-z0-9-]+)'?\(/gm)].map((m) => m[1]).sort();
  const flagged = [...DECOR.filter((d) => d.guest).map((d) => d.id), ...(MONORAIL.guest ? ['monorail'] : [])].sort(); // 🚝 열차는 장식이 아니라 MONORAIL.guest
  assert.ok(flagged.length > 0);
  assert.deepEqual(played, flagged, 'guest: true 를 단 장식마다 GUEST_PLAY 에 할 일이 있어야 하고, 그 반대도');
  // 구경용 상태에 플래그가 실려 가야 손님 화면이 앎
  const g = newGame();
  const out = visitView(g.view());
  assert.ok(out.decorCatalog.find((d) => d.id === 'balloon-port').guest);
  assert.equal(out.monorail.guest, true);
});

test('방명록 손님 확인: 조금씩 흘려 보내는 답도 정해진 시간에 끊음', async () => {
  const slow = http.createServer((q, r) => { r.writeHead(200); const iv = setInterval(() => r.write(' '), 100); r.on('close', () => clearInterval(iv)); });
  await new Promise((r) => slow.listen(0, '127.0.0.1', r));
  try {
    const t0 = Date.now();
    assert.equal(await fetchHello('127.0.0.1', slow.address().port, 400), null);
    assert.ok(Date.now() - t0 < 1500, '끝까지 기다리지 않음');
    assert.equal(await fetchHello('127.0.0.1', 0), null, '이상한 포트는 묻지 않음');
  } finally {
    slow.close();
    slow.closeAllConnections?.();
  }
});

test('이웃 찾기: \'누구 있어요?\' 를 마구 보내도 1초에 한 번만 답함', () => {
  const nb = new Neighbors({ selfId: 'aaaaaaaaaaaa', info: () => ({ open: true, name: '내 농장', level: 1, port: 4327 }) });
  let sent = 0;
  nb.send = () => { sent++; };
  const who = Buffer.from(JSON.stringify({ app: 'ai-farm', t: 'who', id: 'bbbbbbbbbbbb' }));
  for (let i = 0; i < 100; i++) nb.onMessage(who, { address: '192.168.0.20' });
  assert.equal(sent, 1);
});

test('업적: 방명록 글 · 이웃 농장 구경 (같은 농장은 한 번)', () => {
  const g = newGame();
  const val = (id) => ACHIEVEMENTS.find((a) => a.id === id).value(g);
  assert.equal(val('guest-1'), 0);
  g.onGuest();
  assert.equal(val('guest-1'), 1);
  assert.equal(g.onVisit('aaaaaaaaaaaa'), true);
  assert.equal(g.onVisit('aaaaaaaaaaaa'), false);
  assert.equal(g.onVisit('../etc'), false);
  g.onVisit('bbbbbbbbbbbb');
  g.onVisit('cccccccccccc');
  assert.equal(val('visit-3'), 3);
  quiet(() => g.tick());
  assert.ok(g.state.achievements['guest-1'] && g.state.achievements['visit-3']);
});

test('지금 구경 중인 손님: 실시간 연결을 주소별로 한 명씩, 이름은 손님 농장 이름 · 나가면 빠짐 · 주인 자신은 뺌', async () => {
  let who = { id: 'abcdefabcdef', name: '이웃 농장' };
  const srv = createVisitServer({ publicDir: path.join(ROOT, 'public'), guestbook: new Guestbook(path.join(tmp(), 'gg.json')), getState: () => ({}), hello: () => ({}), identify: async () => who });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const open = () => new Promise((done) => { const q = http.get(`http://127.0.0.1:${srv.address().port}/visit/events?from=4327`, (res) => { res.once('data', () => done(q)); }); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    assert.deepEqual(srv.guests(), []);
    const a = await open(), b = await open(); // 같은 손님이 탭 두 개
    await wait(30);
    const g = srv.guests();
    assert.equal(g.length, 1, '같은 주소는 한 명');
    assert.equal(g[0].name, '이웃 농장');
    assert.match(g[0].key, /^[a-f0-9]{8}$/);
    assert.ok(!JSON.stringify(g).includes('127.0.0.1'), '주소는 주인 화면에도 안 보냄');
    a.destroy(); await wait(30);
    assert.equal(srv.guests().length, 1, '탭 하나가 남아 있으면 그대로');
    b.destroy(); await wait(30);
    assert.deepEqual(srv.guests(), [], '다 닫으면 나감');
    who = { self: true };
    const c = await open(); await wait(30);
    assert.deepEqual(srv.guests(), [], '주인이 자기 구경 화면을 연 건 손님이 아님');
    c.destroy();
  } finally {
    srv.endClients();
    srv.close();
    srv.closeAllConnections?.();
  }
});
