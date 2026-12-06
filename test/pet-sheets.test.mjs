// 동물 동작 시트: scene.js 의 칸 크기(cw·ch) × 4열이 실제 시트 크기와 맞아야 함.
// 어긋나면 칸을 엉뚱한 자리에서 잘라 가만히 있을 때도 동물이 움찔거림 (회색 고양이가 그랬음)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// webp 헤더에서 가로·세로 (VP8X·VP8L·VP8)
function webpSize(buf) {
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
  if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  throw new Error(`webp 아님: ${kind}`);
}

test('동물 시트의 칸 크기가 실제 그림과 맞음', () => {
  const src = fs.readFileSync(new URL('../public/scene.js', import.meta.url), 'utf8');
  const body = /const PETS = \{([\s\S]*?)\n\};/.exec(src)?.[1];
  assert.ok(body, 'PETS 를 찾을 수 있어야 함');
  const rows = [...body.matchAll(/^\s*'?([a-z-]+)'?: \{ cw: ([\d.]+), ch: ([\d.]+)/gm)];
  assert.ok(rows.length >= 13);
  for (const [, name, cw, ch] of rows) {
    const [w, h] = webpSize(fs.readFileSync(new URL(`../public/assets/props/pet-${name}.webp`, import.meta.url)));
    assert.equal(w, cw * 4, `${name}: 가로 ${w} ≠ ${cw}×4`);
    assert.equal(h % ch, 0, `${name}: 세로 ${h} 가 칸 높이 ${ch} 로 나눠떨어지지 않음`);
  }
});
