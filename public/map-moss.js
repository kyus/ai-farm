// 🌿 다녀온 지도를 이끼가 덮음 (얼음 신전은 눈이 덮음 — LOOK): 누가 다녀가면 동굴의 이끼가 다시 자라 길이 바뀜 → 같은 지도로는 다시 못 감 (지도가 한 장에 한 번인 까닭)
import { TAU, clamp, rnd, E } from './stage-kit.js';

const S = 176, BOX = { x0: 74, x1: 1206, y0: 118, y1: 602 }; // 덩어리 그림 한 변 · 지도 양피지
const LOOK = { moss: { base: '#1f3512', body: '#3f6a22', mid: '#5c8f2f', top: '#7fb23f', tips: ['#c6e67c', '#9ccb52'], fill: '#35591d', bloom: true }, ice: { base: '#4d7f9e', body: '#a5d2e8', mid: '#d2ecf8', top: '#f4fcff', tips: ['#ffffff', '#e4f5fd'], fill: '#b9deef' } };
function tuft(leafPath, kind, L) { // 이끼 한 덩어리 (어두운 밑 → 도톰한 결 → 밝은 잎끝)
  const k = document.createElement('canvas'); k.width = k.height = S; const g = k.getContext('2d'); g.translate(S / 2, S / 2);
  const lobes = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU + rnd(-.2, .2), d = i % 3 ? rnd(34, 46) : rnd(8, 22); return [Math.cos(a) * d, Math.sin(a) * d * .82, rnd(19, 29)]; }).sort((a, b) => a[1] - b[1]);
  const blob = (col, dx, dy, z) => { g.fillStyle = col; for (const [x, y, r] of lobes) { g.beginPath(); g.arc(x + dx, y + dy, r * z, 0, TAU); g.fill(); } };
  blob(L.base, 0, 6, 1.12); blob(L.body, 0, 0, 1);
  for (const [x, y, r] of lobes) { g.fillStyle = L.mid; g.beginPath(); g.arc(x - 2, y - 4, r * .76, 0, TAU); g.fill(); g.fillStyle = L.top; g.beginPath(); g.arc(x - 5, y - 8, r * .44, 0, TAU); g.fill(); }
  for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), d = rnd(6, 58); g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d * .82 - 4); g.rotate(rnd(-2.4, -.7)); leafPath(g, rnd(4, 7.5)); g.fillStyle = L.tips[i % 3 ? 1 : 0]; g.fill(); g.restore(); }
  if (kind === 1 && L.bloom) for (const [x, y] of [[-16, -10], [18, 6]]) { g.fillStyle = '#fff7e2'; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.beginPath(); g.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 0, TAU); g.fill(); } g.fillStyle = '#ffd256'; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); }
  return k;
}
export function createMapMoss(c, leafPath, shrooms, theme) { // shrooms: 다 덮인 뒤 돋는 버섯 그림들 (얼음 신전은 눈오리)
  const L = LOOK[theme] || LOOK.moss, art = [0, 0, 0, 1].map((k) => tuft(leafPath, k, L)), tufts = [];
  for (let y = BOX.y0; y <= BOX.y1; y += 48) for (let x = BOX.x0; x <= BOX.x1; x += 56) {
    const X = x + rnd(-13, 13), Y = y + rnd(-11, 11), dx = Math.min(X - BOX.x0, BOX.x1 - X) / 566, dy = Math.min(Y - BOX.y0, BOX.y1 - Y) / 242; // 가장자리에서 가운데로 번짐
    tufts.push({ x: X, y: Y, at: clamp(Math.min(dx * 1.7, dy), 0, 1) * .6 + rnd(0, .16), z: rnd(.66, .84), r: rnd(-.5, .5), k: art[Math.floor(rnd(0, 3.999))] });
  }
  tufts.sort((a, b) => a.y - b.y);
  const caps = [[196, 236], [1078, 214], [318, 548], [936, 556], [1130, 470], [146, 440], [640, 560]].map(([x, y], i) => ({ x, y, at: .8 + i * .02, im: shrooms[i % shrooms.length], h: rnd(54, 74) }));
  return { draw(q) { // q 0 → 1
    if (q > .72) { c.save(); c.globalAlpha = clamp((q - .72) / .12, 0, 1); c.fillStyle = L.fill; c.fillRect(BOX.x0, BOX.y0 + 10, BOX.x1 - BOX.x0, BOX.y1 - BOX.y0 - 20); c.restore(); } // 덩어리 틈으로 지도가 비치지 않게
    for (const t of tufts) { const p = (q - t.at) / .2; if (p <= 0) continue; const z = t.z * (p >= 1 ? 1 : E.back(p)); c.save(); c.translate(t.x, t.y); c.rotate(t.r); c.scale(z, z); c.drawImage(t.k, -S / 2, -S / 2); c.restore(); }
    for (const m of caps) { const p = clamp((q - m.at) / .08, 0, 1); if (!p || !m.im) continue; const h = m.h * E.back(p), w = (m.im.width / m.im.height) * m.h * (1.25 - .25 * p); c.drawImage(m.im, m.x - w / 2, m.y - h, w, h); }
  } };
}
