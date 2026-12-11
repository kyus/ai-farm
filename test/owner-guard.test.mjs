// 주인 창구(PORT)는 이 컴퓨터의 우리 화면만: 다른 사이트가 농장을 조작하거나(CSRF) 주소를 바꿔치기해(DNS 리바인딩) 개인 기록을 읽지 못하게
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const freePort = () => new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
// Host 를 직접 정해 보내기 (fetch 는 Host 를 못 바꿈)
const req = (port, { method = 'GET', path: p = '/', headers = {}, body } = {}) => new Promise((resolve) => {
  const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { Host: `localhost:${port}`, ...headers } }, (res) => { res.resume(); res.destroy(); resolve(res.statusCode); });
  r.on('error', () => resolve(0));
  r.end(body);
});

test('주인 창구: 다른 사이트의 조작·주소 바꿔치기는 막고, 우리 화면은 그대로', async () => {
  const port = await freePort();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-guard-'));
  const child = spawn(process.execPath, ['src/server.js', '--demo'], { cwd: ROOT, env: { ...process.env, PORT: String(port), AI_FARM_HOME: home, AI_FARM_NO_UPDATE_CHECK: '1', AI_FARM_VISIT_PORT: String(await freePort()) }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 50 && (await req(port, { path: '/api/health' })) !== 200; i++) await new Promise((r) => setTimeout(r, 100));
    const act = '{"type":"harvestAll"}';
    // 다른 사이트에서 보낸 조작: Origin 이 그 사이트
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { Origin: 'http://evil.example', 'Content-Type': 'text/plain' }, body: act }), 403);
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { Origin: 'http://192.168.0.9:4327', 'Content-Type': 'application/json' }, body: act }), 403, '이웃 농장 구경 화면에서도');
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { Origin: 'null' }, body: act }), 403);
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { 'Content-Type': 'text/plain' }, body: act }), 403, 'Origin 없이 JSON 아닌 것');
    // 주소 바꿔치기: Host 가 다른 이름
    for (const p of ['/', '/api/diary', '/api/health', '/api/village']) assert.equal(await req(port, { path: p, headers: { Host: `evil.example:${port}` } }), 403, p);
    // 우리 화면·스크립트는 그대로
    assert.equal(await req(port, { path: '/' }), 200);
    const head = await fetch(`http://localhost:${port}/`);
    assert.equal(head.headers.get('x-frame-options'), 'DENY', '다른 사이트에 겹쳐 띄우지 못하게 (클릭재킹)');
    assert.match(head.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
    assert.equal(await req(port, { path: '/api/diary' }), 200);
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { Origin: `http://localhost:${port}`, 'Content-Type': 'application/json' }, body: act }), 200);
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { Origin: `http://localhost:${port}` }, body: act }), 200, '예전 화면(Content-Type 없음)도 우리 주소면');
    assert.equal(await req(port, { method: 'POST', path: '/api/action', headers: { 'Content-Type': 'application/json' }, body: act }), 200, 'curl 같은 스크립트');
  } finally {
    child.kill();
  }
});
