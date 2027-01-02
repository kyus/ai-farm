// 다국어 테스트: `npm test`
// 코드와 index.html 에 적힌 한국어 문장이 모두 영어 사전(public/i18n-en.js)에 있는지, 그리고 t() 가 조사·자리표시를 바르게 채우는지 본다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EN } from '../public/i18n-en.js';
import { t, tr, josa } from '../public/i18n.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANGUL = /[가-힣]/;

// 사전에 없어도 되는 것: 한국어 화면에서만 쓰는 말(요일·시간대), 영어로 앞말만 바꾸는 일꾼 서랍 문장, 언어 버튼
const KO_ONLY = new Set([
  '새벽', '아침', '낮', '밤', '일', '월', '화', '수', '목', '금', '토', '🌐 한국어', '언어: 한국어 — 누르면 English 로', 'Language: English — click for 한국어',
  '파일 찾기 ', '읽기 ', '고치기 ', '쓰기 ', '찾기 ', '도우미: ', '검색 ', '웹 읽기 ', '스킬 ', '읽기 app.js', '고치기 style.css',
]);

// (src/server.js 는 콘솔 안내뿐이라 뺌. 화면용 404 문장은 사전에 있음)
// JS 에서 주석을 뺀 문자열 리터럴. 보간(${})이 든 템플릿은 서버 콘솔용이라 넘어감 (화면에 나가는 건 t() 로 바꿔 둠)
function literals(src) {
  const out = [];
  let i = 0, prev = '';
  const n = src.length;
  const code = (stop) => {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      if (src.startsWith('//', i) && prev !== ':') { const j = src.indexOf('\n', i); i = j < 0 ? n : j; continue; }
      if (src.startsWith('/*', i)) { i = src.indexOf('*/', i) + 2; continue; }
      if (c === "'" || c === '"') {
        let j = i + 1, buf = '';
        while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') { buf += src[j + 1]; j += 2; continue; } buf += src[j++]; }
        if (src[j] === c) { out.push(buf); i = j + 1; } else i++;
        prev = c; continue;
      }
      if (c === '`') { i++; tpl(); prev = '`'; continue; }
      if (c === '/' && '(,=:[!&|?{};'.includes(prev)) { // 정규식 리터럴
        let j = i + 1, cls = false;
        while (j < n && src[j] !== '\n') {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '/' && !cls) break;
          j++;
        }
        i = j + 1; prev = '/'; continue;
      }
      if (stop) { if (c === '{') depth++; else if (c === '}') { if (!depth) { i++; return; } depth--; } }
      if (!/\s/.test(c)) prev = c;
      i++;
    }
  };
  const tpl = () => {
    let buf = '', has = false;
    while (src[i] !== '`') {
      if (src[i] === '\\') { buf += src.slice(i, i + 2); i += 2; continue; }
      if (src.startsWith('${', i)) { has = true; i += 2; code(true); continue; }
      buf += src[i++];
    }
    i++;
    if (!has) out.push(buf);
  };
  code(false);
  return out;
}

function htmlTexts(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
  const out = [];
  // data-i18n-html 은 안의 꾸밈까지 통째로 한 문장
  html = html.replace(/<span data-i18n-html>([\s\S]*?)<\/span>\s*\n/g, (m, s) => { out.push(s.trim()); return ''; });
  for (const m of html.matchAll(/(?:title|aria-label|alt|placeholder)="([^"]*)"/g)) out.push(m[1].trim());
  for (const m of html.matchAll(/>([^<>]+)</g)) out.push(m[1].trim());
  return out;
}

test('화면에 나가는 한국어 문장이 모두 영어 사전에 있다', () => {
  const files = ['src/game.js', 'src/records.js', 'src/collector.js', 'src/session.js', 'src/village.js', 'public/app.js', 'public/field-tools.js', 'public/command.js', 'public/tactics.js', 'public/haechi.js', 'public/scene.js', 'public/diary.js', 'public/fish-board.js', 'public/taegong.js', 'public/fish-print.js', 'public/visit.js', 'public/stars.js', 'public/starbook.js', 'public/relics.js', 'public/relicbook.js', 'public/villager-lines.js', 'public/grounds.js', 'public/expedition.js', 'public/exp-ui.js', 'public/battle.js', 'public/adventure.js', 'public/exp-guide.js', 'public/land-map.js', 'public/chief-map.js', 'public/keeper.js', 'public/lobby.js', 'public/spirit-quest.js', 'public/flea-market.js'];
  const found = new Map();
  for (const f of files) for (const s of literals(fs.readFileSync(path.join(ROOT, f), 'utf8'))) if (HANGUL.test(s)) found.set(s, f);
  for (const h of ['index.html', 'visit.html']) for (const s of htmlTexts(fs.readFileSync(path.join(ROOT, 'public', h), 'utf8'))) if (HANGUL.test(s)) found.set(s, h);
  const missing = [...found].filter(([s]) => !(s in EN) && !KO_ONLY.has(s) && s !== 'Language / 언어');
  assert.deepEqual(missing, [], `영어 사전에 없는 문장:\n${missing.map(([s, f]) => `  ${f}: ${JSON.stringify(s)}`).join('\n')}`);
});

test('영어 문장은 원문과 같은 자리표시를 쓴다', () => {
  const names = (s) => [...s.matchAll(/\{(\w+)(?:\|[가-힣]+)?\}/g)].map((m) => m[1]).sort().join(',');
  const bad = Object.entries(EN).filter(([ko, en]) => names(ko) !== names(en) || /\{\w+\|/.test(en));
  assert.deepEqual(bad, []);
});

test('t(): 한국어 조사, 영어 번역, 값도 번역', () => {
  assert.equal(josa('당근', '을'), '당근을');
  assert.equal(josa('토마토', '을'), '토마토를');
  assert.equal(josa('딸기', '으로'), '딸기로');
  assert.equal(josa('옥수수', '이'), '옥수수가');
  assert.equal(josa('3', '이'), '3이');
  assert.equal(t('{name|은} 버려져요', { name: '호박' }, 'ko'), '호박은 버려져요');
  assert.equal(t('{name|은} 버려져요', { name: '호박' }, 'en'), 'Pumpkin will be lost');
  assert.equal(t('없는 키 {n}', { n: 2 }, 'en'), '없는 키 2'); // 사전에 없으면 원문
  assert.equal(tr({ k: '{m}분', v: { m: 5 } }, 'en'), '5m');
  assert.equal(t('🌙 오프라인 {d} 동안 작물이 자랐어요', { d: { k: '{h}시간 {m}분', v: { h: 1, m: 2 } } }, 'en'), '🌙 Crops grew for 1h 2m while you were offline');
});

test('tr 에는 채울 값이 있는 글을 넘기지 않음 (둘째 자리는 언어라 {n} 이 그대로 보임 — t 를 쓰거나 { k, v } 로)', () => {
  for (const f of fs.readdirSync('public').filter((x) => x.endsWith('.js'))) assert.ok(!/\btr\('[^'\n]*\{\w+[|}]/.test(fs.readFileSync(`public/${f}`, 'utf8')), f);
});
