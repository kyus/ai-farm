// 🐉 서리 브레스 그림: 김·눈꽃은 한 번만 만들어 두고 찍기만 하는지 (매 장면 번짐·흐림을 새로 만들면 화면이 끊김)
import { test } from 'node:test'; import assert from 'node:assert/strict';
const count = {}, ctx = (st = []) => new Proxy({ globalAlpha: 1 }, { get: (o, k) => (k === 'save' ? () => st.push(o.globalAlpha) : k === 'restore' ? () => { o.globalAlpha = st.pop(); } : k in o ? o[k] : (...a) => { count[k] = (count[k] || 0) + 1; return /Gradient/.test(k) ? { addColorStop() {} } : undefined; }), set: (o, k, v) => { if (k === 'filter') count.filter = (count.filter || 0) + 1; o[k] = v; return true; } });
globalThis.document = { createElement: () => { count.canvas = (count.canvas || 0) + 1; const c = ctx(); return { getContext: () => c }; } };
const { drawBreath, breathPose, breathMouth, BREATH_TAIL } = await import('../public/frost-breath.js');
test('한 번 만든 뒤로는 새 캔버스·번짐·흐림 없이 찍기만 하고, 끝나면 아무것도 안 그림', () => {
  const c = ctx(), o = { dur: 1.3, len: 27, from: (b) => [b, -4, 0.05] }, run = () => { let most = 0; for (let e = 0; e < o.dur + BREATH_TAIL; e += 1 / 60) { const n = count.drawImage || 0; drawBreath(c, e, o); most = Math.max(most, count.drawImage - n); assert.equal(c.globalAlpha, 1); } return most; };
  run(); const made = { ...count }, most = run(); for (const k of ['canvas', 'createRadialGradient', 'createLinearGradient', 'filter']) assert.equal(count[k], made[k], k); assert.ok(most > 20 && most < 140, `한 장면에 찍는 수 ${most}`);
  const n = count.drawImage; drawBreath(c, -0.1, o); drawBreath(c, o.dur + BREATH_TAIL + 0.01, o); assert.equal(count.drawImage, n);
});
test('엎드려 뿜다가 몸을 젖힐 때 입 자리·몸이 툭 튀지 않고 이어짐 · 끝에는 기울기가 풀림', () => {
  const t1 = 1.05, from = [[64, -56, 0.02], [36, -102, 0.06]], [x0, y0] = breathMouth(t1 - 1e-4, t1, from), [x1, y1] = breathMouth(t1, t1, from); assert.ok(Math.hypot(x1 - x0, y1 - y0) < 12, `${x0},${y0} → ${x1},${y1}`); // 이어 주지 않으면 54
  assert.ok(Math.abs(breathPose(t1 - 1e-4, t1).dx - from[0][0] * 0 + 11) < 0.1); assert.ok(Math.abs(breathPose(0.5, t1).rot) < 0.12); assert.ok(Math.abs(breathPose(2, t1).rot) < 1e-9);
  let p = breathMouth(0, t1, from); for (let b = 1 / 60; b < 2; b += 1 / 60) { const q = breathMouth(b, t1, from); assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < 14, `${b.toFixed(2)}초`); p = q; }
});
