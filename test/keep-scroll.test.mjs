// 🔁 다시 그려도 스크롤이 맨 위로 튀지 않게 (펫 목록·마을 창·🎁 다음 레벨 창·그림일기에서 있었던 버그)
// 상태는 약 1초마다 오고, 여러 창이 그때마다 다시 그려짐. 스크롤 칸(style.css 의 overflow: auto|scroll)을
// innerHTML 로 통째로 새로 만들면 보던 자리가 맨 위로 돌아감 → public/keep-scroll.js 의 setHtmlKeepScroll 을 씀.
// 정말 한 번만 그리는 창(안내 창 등)이면 바로 윗줄에 `// keep-scroll-ok: 이유` 를 적음
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../public/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const scrollClasses = new Set();
for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
  if (!/overflow(-[xy])?\s*:\s*(auto|scroll)/.test(m[2])) continue;
  for (const sel of m[1].split(',')) {
    const cls = [...sel.matchAll(/\.([\w-]+)/g)].map((x) => x[1]).pop(); // 스크롤되는 건 선택자의 마지막 클래스
    if (cls) scrollClasses.add(cls);
  }
}

test('스크롤 칸을 innerHTML 로 새로 만드는 곳은 setHtmlKeepScroll 을 쓰거나 keep-scroll-ok 로 이유를 적음', () => {
  assert.ok(scrollClasses.has('pl-rows') && scrollClasses.has('vl-body'), 'style.css 에서 스크롤 칸을 찾음');
  const bad = [];
  const dir = new URL('../public/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8'), lines = src.split('\n');
    for (const m of src.matchAll(/\.innerHTML\s*=(?!=)/g)) {
      const rest = src.slice(m.index, m.index + 8000), end = rest.search(/[`')]\s*\)?;/);
      const stmt = rest.slice(0, end < 0 ? 800 : end + 3);
      const hit = [...scrollClasses].filter((c) => new RegExp(`class=["'\`][^"'\`]*\\b${c}\\b`).test(stmt));
      if (!hit.length) continue;
      const ln = src.slice(0, m.index).split('\n').length;
      if (/keep-scroll-ok:/.test(lines[ln - 2] || '') || /keep-scroll-ok:/.test(lines[ln - 1])) continue;
      bad.push(`public/${f}:${ln} (${hit.join(', ')})`);
    }
  }
  assert.deepEqual(bad, [], '스크롤 칸을 새로 만듦 — setHtmlKeepScroll(el, html) 을 쓰거나, 한 번만 그리는 창이면 윗줄에 // keep-scroll-ok: 이유');
});
