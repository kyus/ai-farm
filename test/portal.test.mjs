// 🌀 이끼 돌문이 열리는 모양과 🍄 이끼 숲이 드러나는 장면의 시간표
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gateOn, swirlAt, inHole, GATE_Z, OPEN, SHEET, PORTAL_ART, PORTAL_OPEN } from '../public/portal.js';
import { REVEAL, walkerAt, holeR, camAt, clearAt, revealEnd } from '../public/moss-reveal.js';

test('🌀 돌문의 회오리: 열리는 그림에서 도는 그림으로 건너뛰는 장 없이 이어지고 끝없이 돎 · 그림이 있음', () => {
  assert.equal(gateOn(0), 0); assert.equal(gateOn(OPEN.wait), 0); assert.equal(gateOn(99), 1); assert.equal(SHEET.open * 2, SHEET.loop, '열리는 장면이 끝나는 결 = 도는 시트의 한가운데 장');
  let was = -1; for (let n = 0; n < 200; n++) { const [which, a, b] = swirlAt(OPEN.wait + (n + 0.5) / SHEET.fps), at = which === 'open' ? a : a + (n >= SHEET.open ? Math.floor(n / SHEET.loop) * SHEET.loop : 0); assert.equal(which, n < SHEET.open ? 'open' : 'loop'); assert.equal(at, was + 1); was = at; assert.ok(a < SHEET[which] && b < SHEET[which]); }
  for (const n of [...PORTAL_ART, PORTAL_OPEN, 'moss-gate', 'spirit-gate-icon']) assert.ok(fs.existsSync(`public/assets/props/${n}.webp`), n);
});

test('🌀 문 사이의 회오리도 눌림 (기둥 밖·회오리 위아래는 아님)', () => {
  for (const [x, y] of [[-2.8, -20], [-14, -30], [8, -10]]) assert.ok(inHole(x * GATE_Z, y * GATE_Z), `${x},${y}`);
  for (const [x, y] of [[-30, -30], [30, -5], [0, -45], [0, 10]]) assert.ok(!inHole(x * GATE_Z, y * GATE_Z), `${x},${y}`);
});

test('🍄 문에서 일꾼과 펫들이 차례로 나와 다 선 뒤에 안개가 걷힘 · 안개는 줄지 않고 넓어지기만 함', () => {
  const n = 5; for (let k = 0; k < n; k++) { const t0 = REVEAL.walk + k * REVEAL.gap; assert.equal(walkerAt(k, t0 - 0.01), null); assert.ok(walkerAt(k, t0 + 0.2).walk); assert.ok(t0 + REVEAL.step <= clearAt(n) + 0.8); assert.ok(!walkerAt(k, clearAt(n) + 1).walk); assert.equal(walkerAt(k, REVEAL.stay + REVEAL.off + 0.1), null); }
  const at = Array.from({ length: n }, (_, k) => walkerAt(k, 6)); for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) assert.ok(Math.hypot(at[a].a - at[b].a, at[a].b - at[b].b) > 0.9, '겹쳐 서지 않음');
  for (let k = 0; k < n; k++) for (let h = 0; h < REVEAL.stay; h += 0.02) { const p = walkerAt(k, h), q = walkerAt(k, h + 0.02); if (p && q) assert.ok(Math.hypot(p.a - q.a, p.b - q.b) < 0.16, '걸음이 튀지 않음'); }
  let r = 0; for (let h = clearAt(n); h <= revealEnd(n); h += 0.1) { const q = holeR(n, h); assert.ok(q > r - 0.5); r = q; } assert.ok(r > 2300); assert.equal(camAt(n, 0), 0); assert.equal(camAt(n, revealEnd(n)), 1); assert.ok(clearAt(0) < clearAt(n));
});

test('🍄 촌장이 말하는 동안 화면은 말을 넘길 때마다 나무 → 경계 → 마을회관으로, 뒤로 가거나 덜컥하지 않는다', async () => {
  const { glideStops, glideStep, glideZoom } = await import('../public/moss-reveal.js');
  const stops = glideStops(3000, 0, 1500); assert.deepEqual(stops, [0.04, 0.5, 1]);
  let G = { k: 0, v: 0, stops, z0: 0.56, z1: 1.15 }, was = 0, z = 0.56, vWas = 0;
  for (let f = 0; f < 60 * 14; f++) {
    const n = f < 90 ? 0 : f < 130 ? 1 : 2; // 둘째 말을 0.7초 만에 넘김
    Object.assign(G, glideStep(G, stops[n], 1 / 60)); assert.ok(G.k >= was && G.k <= stops[n] + 1e-9); assert.ok(Math.abs(G.v - vWas) < 0.02, `속도가 덜컥 ${vWas} → ${G.v}`);
    if (G.k <= stops[1]) assert.equal(glideZoom(G), 0.56); assert.ok(glideZoom(G) >= z - 1e-9); was = G.k; z = glideZoom(G); vWas = G.v;
  }
  assert.ok(G.k > 0.999 && Math.abs(z - 1.15) < 0.01);
});
