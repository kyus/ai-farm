// 새 버전 확인 테스트: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fetchLatest, installVia } from '../src/updater.js';

// GitHub main 흉내: package.json 과 업데이트 노트를 내주는 작은 서버
function fakeRemote(version) {
  const files = {
    '/package.json': JSON.stringify({ version }),
    '/CHANGELOG.md': `## ${version} — 2026-12-09\n\n- 새것\n\n## 0.6.0 — 2026-12-08\n\n- 예전 것\n`,
    '/CHANGELOG.en.md': `## ${version} — 2026-12-09\n\n- new\n`,
  };
  const srv = http.createServer((req, res) => (files[req.url] ? res.end(files[req.url]) : res.writeHead(404).end()));
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ srv, base: `http://127.0.0.1:${srv.address().port}/` })));
}

test('main 이 더 새 버전이면 버전과 그 사이 바뀐 점을 준다', async () => {
  const { srv, base } = await fakeRemote('0.7.0');
  try {
    const l = await fetchLatest('0.6.0', base);
    assert.equal(l.version, '0.7.0');
    assert.deepEqual(l.changes.ko.map((s) => s.version), ['0.7.0']); // 지금 버전(0.6.0) 것은 빼고
    assert.deepEqual(l.changes.en[0].items, ['new']);
  } finally { srv.close(); }
});

test('main 이 같거나 예전 버전이면 알리지 않는다', async () => {
  const { srv, base } = await fakeRemote('0.6.0');
  try {
    assert.equal(await fetchLatest('0.6.0', base), null);
    assert.equal(await fetchLatest('0.10.0', base), null);
  } finally { srv.close(); }
});

test('npx 캐시에서 돌면 npx, 아니면 클론으로 본다', () => {
  assert.equal(installVia('/Users/a/.npm/_npx/0123abcd/node_modules/project-ai-farm'), 'npx');
  assert.equal(installVia('C:\\Users\\a\\AppData\\npm-cache\\_npx\\0123\\node_modules\\project-ai-farm'), 'npx');
  assert.equal(installVia('/Users/a/code/ai-farm'), 'git');
});

test('--version 은 버전만 찍고 끝난다 (업데이트 전 확인용, 저장을 건드리지 않음)', () => {
  const out = execFileSync(process.execPath, ['src/server.js', '--version'], { env: { ...process.env, AI_FARM_HOME: '/nonexistent-ai-farm-home' } }).toString().trim();
  assert.equal(out, JSON.parse(fs.readFileSync('package.json', 'utf8')).version);
  assert.equal(fs.existsSync('/nonexistent-ai-farm-home'), false);
});
