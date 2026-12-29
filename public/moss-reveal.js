// 🍄 숲의 심장 1층을 이기고 나온 장면: 안개에 덮인 심장 나무 문에서 클로드 일꾼과 함께 싸운 펫들이 걸어 나오고, 나무 둘레부터 둥글게 안개가 걷힘. scene.js 가 부름
export const REVEAL = { door: [-13.2, 14.1], walk: 0.75, gap: 0.42, step: 1.35, clear: 3.6, quick: 0.8, spread: 4.4, near: 2.3, far: 0.56, stay: 9.4, off: 2.6 }; // door: 나무 가운데에서 문 앞까지 px · 나오기 시작 · 다음 친구까지 · 걷는 시간 · 안개가 걷히기 시작(quick: 나올 친구가 없을 때) · 걷히는 동안 · 처음 배율 · 마지막 배율 · 떠나기 시작 · 떠나는 동안 (초)
const SPOTS = [[0.1, 2.5], [-1.25, 1.95], [1.35, 1.75], [-1.1, 3.35], [1.5, 3.1]]; // 문에서 본 설 자리 (칸): 일꾼, 펫 넷
const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (u) => u * u * (3 - 2 * u);
export const clearAt = (n) => (n ? REVEAL.clear : REVEAL.quick);
export const revealEnd = (n) => clearAt(n) + REVEAL.spread;
// k 번째로 나오는 친구가 h 초에 있는 곳 (문에서 본 칸). null: 아직 안 나왔거나 떠남
export function walkerAt(k, h) {
  const t0 = REVEAL.walk + k * REVEAL.gap, [a, b] = SPOTS[k]; if (h < t0 || h > REVEAL.stay + REVEAL.off) return null;
  if (h > REVEAL.stay) { const u = (h - REVEAL.stay) / REVEAL.off; return { a: a - u * 2.2, b: b + u * u * 5 + u * 2, walk: true, side: -1, alpha: clamp((1 - u) * 2.5) }; } // 오솔길로 총총
  const u = clamp((h - t0) / REVEAL.step), out = Math.min(1, u / 0.45), fan = ease(clamp((u - 0.3) / 0.7)); // 문 앞으로 곧장 나온 뒤 옆으로 퍼져 섬
  return { a: a * fan, b: b * (0.45 * out + 0.55 * ease(clamp((u - 0.3) / 0.7))), walk: u < 1, side: Math.sign(a - b * 0.6), alpha: clamp((h - t0) / 0.3), hop: u >= 1 ? h - t0 - REVEAL.step : 0 };
}
// 걷힌 둘레의 반지름 px (처음엔 나무 둘레만)
export const holeR = (n, h) => { const u = clamp((h - clearAt(n)) / REVEAL.spread); return 118 + Math.sin(h * 1.1) * 3 + 2500 * u ** 2.1; };
// 화면: 나무 앞에서 시작해 안개가 걷히는 만큼 물러남
export const camAt = (n, h) => ease(clamp((h - clearAt(n)) / (REVEAL.spread * 0.92)));
// 구름 한 장(img)에 구멍을 내어 work 에 그림. (cx, cy)·r: 구름 그림의 px. 둘레는 뭉게뭉게
export function punch(work, img, cx, cy, r, h) {
  if (work.width !== img.width || work.height !== img.height) { work.width = img.width; work.height = img.height; }
  const g = work.getContext('2d'), hole = (x, y, a, k = 0.82) => { g.save(); g.translate(x, y); g.scale(1, k); const q = g.createRadialGradient(0, 0, a * 0.55, 0, 0, a); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, a, 0, 7); g.fill(); g.restore(); };
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, work.width, work.height); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'destination-out'; hole(cx, cy, r);
  for (let k = 0; k < 18; k++) { const a = k * 0.3491 + Math.sin(k * 7.3) * 0.08 + h * 0.03, q = 0.31 + 0.08 * Math.sin(k * 3.7 + h * 0.5), d = r * (0.78 + 0.06 * Math.sin(k * 5.9)); hole(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.82, r * q, 0.9); }
  return work;
}

// ---- 촌장이 말하는 동안 나무에서 마을회관으로: 말 한마디마다 멈출 자리 (0 나무 앞 · 1 마을회관) ----
// 첫 말엔 나무가 보이게 거의 그대로, 둘째 말엔 숲과 농장이 반씩 보이는 경계, 마지막 말엔 마을회관까지
export const glideStops = (x0, x1, edge) => [0.04, Math.min(0.85, Math.max(0.15, (x0 - edge) / ((x0 - x1) || 1))), 1];
// 부드럽게 따라붙기: 말을 빨리 넘겨 자리가 바뀌어도 덜컥하지 않게 속도를 이어 감
export function glideStep({ k, v }, to, dt, soft = 1.1, top = 0.24) {
  const w = 2 / soft, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), far = top * soft, d = Math.max(-far, Math.min(far, k - to)), goal = k - d, q = (v + w * d) * dt, next = goal + (d + q) * e;
  return (to - k > 0) === (next > to) ? { k: to, v: 0 } : { k: next, v: (v - w * q) * e };
}
// 경계까지는 넓게 보다가 농장에 들어서며 다가감
export function glideZoom({ k, stops, z0, z1 }) { const q = Math.max(0, Math.min(1, (k - stops[1]) / (1 - stops[1]))); return z0 * (z1 / z0) ** (q * q * (3 - 2 * q)); }
