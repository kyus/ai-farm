import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChangelog, changesBetween, cmpVersion } from '../src/changelog.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

test('버전 비교는 숫자로', () => {
  assert.equal(cmpVersion('0.10.0', '0.9.9'), 1);
  assert.equal(cmpVersion('0.5.0', '0.5.0'), 0);
  assert.equal(cmpVersion('0.4.1', '0.5.0'), -1);
});

test('업데이트 노트: 버전 절과 - 줄만 읽고 주석은 무시', () => {
  const s = parseChangelog('# x\n<!-- ## 9.9.9\n- 숨김 -->\n## 0.2.0 — 2026-12-07\n- 가\n- 나\n\n## 0.1.0\n- 다\n');
  assert.deepEqual(s, [{ version: '0.2.0', date: '2026-12-07', items: ['가', '나'] }, { version: '0.1.0', date: '', items: ['다'] }]);
});

test('지금 버전(package.json)의 업데이트 노트가 한국어·영어 모두 있고 줄 수가 같다', () => {
  for (const lang of ['ko', 'en']) {
    const [s] = changesBetween(ROOT, { to: pkg.version, lang });
    assert.ok(s && s.version === pkg.version && s.items.length, `${lang}: CHANGELOG 에 ${pkg.version} 절이 있어야 해요`);
  }
  const ko = parseChangelog(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'));
  const en = parseChangelog(fs.readFileSync(path.join(ROOT, 'CHANGELOG.en.md'), 'utf8'));
  assert.deepEqual(en.map((s) => [s.version, s.items.length]), ko.map((s) => [s.version, s.items.length]), '두 언어의 버전·줄 수가 같아야 해요');
});

test('보고 있던 버전 이후만, 새 것부터', () => {
  const list = changesBetween(ROOT, { from: '0.2.0', to: '0.4.0', lang: 'ko' });
  assert.deepEqual(list.map((s) => s.version), ['0.4.0', '0.3.0']);
});
