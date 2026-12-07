// 업데이트 노트(CHANGELOG.md · CHANGELOG.en.md) 읽기: 새 버전 알림(촌장 할아버지 '마을 소식')에 보여 줄 바뀐 점.
// 형식: '## 0.5.0 — 2026-12-07' 아래 '- ' 로 시작하는 줄들. 주석(<!-- -->)과 그 밖의 줄은 무시
import fs from 'node:fs';
import path from 'node:path';

// '0.10.2' > '0.9.9' 처럼 숫자로 비교
export function cmpVersion(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

export function parseChangelog(text) {
  const out = [];
  let cur = null;
  for (const line of String(text).replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const h = /^##\s+v?(\d+\.\d+\.\d+)\s*(?:[—–-]\s*(.+))?$/.exec(line.trim());
    if (h) { out.push((cur = { version: h[1], date: (h[2] || '').trim(), items: [] })); continue; }
    const it = /^\s*[-*]\s+(.+)$/.exec(line);
    if (cur && it) cur.items.push(it[1].trim());
  }
  return out;
}

// from 보다 새롭고 to 이하인 버전들 (새 것부터). from 이 없으면 to 하나만
export function changesBetween(root, { from, to, lang }) {
  const file = path.join(root, lang === 'en' ? 'CHANGELOG.en.md' : 'CHANGELOG.md');
  let all;
  try { all = parseChangelog(fs.readFileSync(file, 'utf8')); } catch { return []; }
  return all
    .filter((s) => cmpVersion(s.version, to) <= 0 && (from ? cmpVersion(s.version, from) > 0 : cmpVersion(s.version, to) === 0))
    .sort((a, b) => cmpVersion(b.version, a.version));
}
