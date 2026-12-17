// 새 버전 확인 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fetchLatest, installVia, pinSpec, fallbackSpecs, isUpgrade } from '../src/updater.js';

// npm 레지스트리(최신 버전)와 GitHub main(업데이트 노트) 흉내: 한 서버가 둘 다 내줌
// mainVersion: main 에만 먼저 올라간 버전 (npm 에 올리기 전)
function fakeRemote(version, mainVersion = version) {
  const files = {
    '/ai-farm/latest': JSON.stringify({ name: 'ai-farm', version }),
    '/package.json': JSON.stringify({ version: mainVersion }),
    '/CHANGELOG.md': `## ${version} — 2026-12-09\n\n- 새것\n\n## 0.6.0 — 2026-12-08\n\n- 예전 것\n`,
    '/CHANGELOG.en.md': `## ${version} — 2026-12-09\n\n- new\n`,
  };
  const srv = http.createServer((req, res) => (files[req.url] ? res.end(files[req.url]) : res.writeHead(404).end()));
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ srv, base: `http://127.0.0.1:${srv.address().port}/` })));
}

test('npm 에 더 새 버전이 있으면 버전과 그 사이 바뀐 점을 준다', async () => {
  const { srv, base } = await fakeRemote('0.7.0');
  try {
    const l = await fetchLatest('0.6.0', base, base);
    assert.equal(l.version, '0.7.0');
    assert.deepEqual(l.changes.ko.map((s) => s.version), ['0.7.0']); // 지금 버전(0.6.0) 것은 빼고
    assert.deepEqual(l.changes.en[0].items, ['new']);
  } finally { srv.close(); }
});

test('npm 이 같거나 예전 버전이면 알리지 않는다 (main 에만 먼저 올린 버전도)', async () => {
  const { srv, base } = await fakeRemote('0.6.0', '0.7.0');
  try {
    assert.equal(await fetchLatest('0.6.0', base, base), null);
    assert.equal(await fetchLatest('0.10.0', base, base), null);
  } finally { srv.close(); }
});

test('npx 캐시에서 돌면 npx, 아니면 클론으로 본다', () => {
  assert.equal(installVia('/Users/a/.npm/_npx/0123abcd/node_modules/ai-farm'), 'npx');
  assert.equal(installVia('C:\\Users\\a\\AppData\\npm-cache\\_npx\\0123\\node_modules\\ai-farm'), 'npx');
  assert.equal(installVia('/Users/a/code/ai-farm'), 'git');
});

test('--version 은 버전만 찍고 끝난다 (업데이트 전 확인용, 저장을 건드리지 않음)', () => {
  const out = execFileSync(process.execPath, ['src/server.js', '--version'], { env: { ...process.env, AI_FARM_HOME: '/nonexistent-ai-farm-home' } }).toString().trim();
  assert.equal(out, JSON.parse(fs.readFileSync('package.json', 'utf8')).version);
  assert.equal(fs.existsSync('/nonexistent-ai-farm-home'), false);
});

test('받은 버전이 지금보다 새것일 때만 업데이트로 본다', () => {
  assert.equal(isUpgrade('0.7.2', '0.7.1'), true);
  assert.equal(isUpgrade('0.10.0', '0.9.9'), true);
  assert.equal(isUpgrade('0.7.1', '0.7.1'), false); // 같은 버전
  assert.equal(isUpgrade('0.6.2', '0.7.1'), false); // 예전 것 (캐시·main 되돌림) → 저장이 더 새것이라 안 뜰 수 있음
  assert.equal(isUpgrade('', '0.7.1'), false);
});

test('github 주소는 main 의 커밋에 고정하고, 못 읽으면 그대로 둔다', async () => {
  const sha = 'a'.repeat(40);
  const srv = http.createServer((req, res) => (req.url === '/repos/kyus/ai-farm/commits/main' && req.headers.accept === 'application/vnd.github.sha' ? res.end(sha) : res.writeHead(404).end()));
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const api = `http://127.0.0.1:${srv.address().port}/`;
  try {
    assert.equal(await pinSpec('github:kyus/ai-farm', { api }), `github:kyus/ai-farm#${sha.slice(0, 12)}`); // 짧은 해시 (npm 10 npx 는 40자리를 못 받음)
    assert.equal(await pinSpec('github:kyus/other', { api }), 'github:kyus/other'); // 404
    assert.equal(await pinSpec('github:kyus/ai-farm#v1', { api }), 'github:kyus/ai-farm#v1'); // 이미 고정
    assert.equal(await pinSpec('/tmp/ai-farm-0.7.2.tgz', { api, version: '0.7.2' }), '/tmp/ai-farm-0.7.2.tgz'); // 시험용 tgz
  } finally { srv.close(); }
});

test('npm 이름은 알림에 뜬 버전에 고정하고, 버전을 모르면 그대로 둔다', async () => {
  assert.equal(await pinSpec('ai-farm', { version: '0.12.3' }), 'ai-farm@0.12.3');
  assert.equal(await pinSpec('ai-farm@latest', { version: '0.12.3' }), 'ai-farm@0.12.3');
  assert.equal(await pinSpec('ai-farm', {}), 'ai-farm');
  assert.equal(await pinSpec('ai-farm@0.12.2', { version: '0.12.3' }), 'ai-farm@0.12.2'); // 이미 고정
  assert.equal(await pinSpec('ai-farm-0.12.3.tgz', { version: '0.12.3' }), 'ai-farm-0.12.3.tgz'); // 시험용 tgz
});

test('못 받으면 다시 해 볼 주소: npm 버전 → latest · github 커밋 → main · 그 밖엔 없음', () => {
  assert.deepEqual(fallbackSpecs('ai-farm@0.13.0'), ['ai-farm@latest']);
  assert.deepEqual(fallbackSpecs('github:kyus/ai-farm#0123456789ab'), ['github:kyus/ai-farm']);
  assert.deepEqual(fallbackSpecs('github:kyus/ai-farm#' + 'a'.repeat(40)), ['github:kyus/ai-farm']);
  assert.deepEqual(fallbackSpecs('ai-farm'), []);
  assert.deepEqual(fallbackSpecs('ai-farm@latest'), []);
  assert.deepEqual(fallbackSpecs('github:kyus/ai-farm'), []);
  assert.deepEqual(fallbackSpecs('/tmp/ai-farm-0.7.2.tgz'), []);
});
