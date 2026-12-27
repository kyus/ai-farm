// 줄 가운데에 넣은 // 주석이 같은 줄 뒤쪽의 코드를 막아 버리는 실수 찾기: `npm test`
// (한 줄에 문장이 여럿인 파일이 많아, 문법은 맞는데 뒤쪽 코드만 조용히 안 돌게 됨)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const DIRS = ['public', 'src'], CODE = /[;)}\]]\s*(?:\w[\w.$]*\(.*\);|(?:const|let|return|if|for)\b.*;)\s*$|\w\(\)\.\w+\(.*\);\s*\}*\s*$/;
export const swallowed = (line) => { const at = line.search(/[;,{}] \/\/ /); if (at < 0 || !line.slice(0, at).trim()) return false; return CODE.test(line.slice(at + 5)); };

test('주석이 같은 줄의 코드를 막지 않음', () => {
  assert.ok(swallowed("a(b); // 긴 이름은 두 줄로 spots().push({ k: key, x, y });")); assert.ok(!swallowed('a(b); // 눌러 보기 전에 무슨 일인지 (draw 가 그림)'));
  const bad = DIRS.flatMap((d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).flatMap((f) => fs.readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8').split('\n').flatMap((l, i) => (swallowed(l) ? [`${d}/${f}:${i + 1} ${l.slice(l.search(/[;,{}] \/\/ /) + 2).slice(0, 140)}`] : []))));
  assert.deepEqual(bad, []);
});
