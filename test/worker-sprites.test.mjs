import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hatColorMap } from '../public/hat-tint.js';

// 🧱 일꾼 그림은 블렌더 렌더 (AI_Farm_blender/make_sprites.sh → public/assets/sprites3d)
const meta = JSON.parse(fs.readFileSync(new URL('../public/assets/sprites/sprites.json', import.meta.url), 'utf8'));
const workers = Object.keys(meta.sprites).filter((n) => /^(farmer|codex)-/.test(n));
const dir = new URL('../public/assets/sprites3d/', import.meta.url);
// webp 머리글의 가로·세로 (무손실 VP8L · 확장 VP8X)
function webpSize(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  const kind = buf.toString('ascii', 8, 16);
  if (kind === 'WEBPVP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
  assert.equal(kind, 'WEBPVP8L');
  const b = buf.readUInt32LE(21);
  return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1];
}

test('일꾼 그림: 클로드·Codex 16장씩, 차림마다 본 그림과 모자 층이 있고 sprites.json 캔버스와 비율이 같음', () => {
  assert.equal(workers.length, 32);
  for (const n of workers) {
    const m = meta.sprites[n];
    for (const suf of ['', '.hat', '.winter', '.winter.hat', '.beanie', '.beanie.hat', '.party']) {
      const f = new URL(`${n}${suf}.webp`, dir);
      assert.ok(fs.existsSync(f), `${n}${suf}.webp`);
      const [w, h] = webpSize(fs.readFileSync(f));
      assert.ok(Math.abs(w / h - m.w / m.h) < 0.01, `${n}${suf} 비율 ${w}×${h} vs ${m.w}×${m.h}`);
    }
  }
  assert.ok(!fs.readdirSync(new URL('../public/assets/sprites/', import.meta.url)).some((f) => /^(farmer|codex)-.*\.svg$/.test(f)), '예전 SVG 일꾼 그림은 없음');
});

test('모자 색 바꾸기: 모자 색표 색과 그 사이·잉크와 섞인 경계 색을 같은 비율로 새 색에 옮기고, 잉크는 그대로', () => {
  const SRC = ['#e9c46a', '#f8e0a0', '#c4973f', '#9c7330', '#d9473a', '#a83228'];
  const SKY = ['#6fa8dc', '#a9cdf0', '#4a7fb5', '#355e8a', '#f2d14b', '#c9a92a'];
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = (h) => [1, 3, 5].map((k) => lin(parseInt(h.slice(k, k + 2), 16)));
  const f = hatColorMap(SRC, SKY);
  const near = (a, b) => a.every((v, k) => Math.abs(v - b[k]) < 1e-3);
  SRC.forEach((c, k) => assert.ok(near(f(L(c)), L(SKY[k])), `${c} → ${SKY[k]}`));
  const mid = L(SRC[0]).map((v, k) => (v + L(SRC[4])[k]) / 2);
  assert.ok(near(f(mid), L(SKY[0]).map((v, k) => (v + L(SKY[4])[k]) / 2)), '바탕·띠 경계는 반반');
  const ink = L('#2a1a12'), edge = L(SRC[2]).map((v, k) => v * 0.3 + ink[k] * 0.7);
  assert.ok(near(f(edge), L(SKY[2]).map((v, k) => v * 0.3 + ink[k] * 0.7)), '잉크와 섞인 테두리는 잉크 몫 그대로');
  assert.ok(near(f(ink), ink), '잉크는 그대로');
});
