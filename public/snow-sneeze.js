// 🐉 눈꽃 아기 용의 재채기: 입 앞에서 찬 김이 뭉게뭉게, 눈꽃이 부채꼴로 튀어 나가 빙글빙글 내려앉음
export const SNEEZE_S = 1.7; // 눈꽃이 다 녹을 때까지 (초)
const COLORS = ['#7cc6ff', '#a9dcff', '#c9b8ff', '#ffffff'];
const rnd = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
// 눈꽃 하나가 e 초 뒤에 있는 자리 (입이 0,0 · 앞이 +x · 아래가 +y, 칸 단위)
export function flakeAt(n, e) {
  const life = 0.85 + rnd(n, 1) * 0.8, a = -0.72 + rnd(n, 2) * 1.2, v = 14 + rnd(n, 3) * 52, far = (v / 3.4) * (1 - Math.exp(-3.4 * e));
  return { x: Math.cos(a) * far, y: Math.sin(a) * far * 0.8 + 1.6 * e * e + Math.sin(e * 5 + n) * 0.35 * Math.min(1, e * 2), r: (0.5 + rnd(n, 4) ** 2 * 1.05) * Math.min(1, e * 9), rot: n + e * (rnd(n, 5) - 0.5) * 7, a: Math.max(0, Math.min(1, (life - e) / 0.4)), color: COLORS[n % COLORS.length] };
}
export function drawSneeze(ctx, e) { // e: '에취!' 한 뒤 지난 시간
  if (e < 0 || e > SNEEZE_S) return; ctx.save(); ctx.lineCap = 'round';
  for (let k = 0; k < 7; k++) { // 찬 김
    const u = e / 0.6 - k * 0.05; if (u <= 0 || u >= 1) continue; const d = (1 - (1 - u) ** 2) * (5 + k * 1.6), y = (rnd(k, 7) - 0.5) * 3.4 * u, r = 0.9 + u * (1.7 + rnd(k, 8) * 1.1), g = ctx.createRadialGradient(d, y, 0, d, y, r);
    g.addColorStop(0, `rgba(236,247,255,${(0.85 * (1 - u)).toFixed(3)})`); g.addColorStop(0.6, `rgba(170,214,255,${(0.5 * (1 - u)).toFixed(3)})`); g.addColorStop(1, 'rgba(150,200,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let n = 0; n < 20; n++) {
    const F = flakeAt(n, e); if (F.a <= 0 || F.r <= 0) continue; ctx.save(); ctx.translate(F.x, F.y); ctx.rotate(F.rot); ctx.globalAlpha = F.a;
    for (const [w, c] of [[0.3, 'rgba(58,110,176,.6)'], [0.15, F.color]]) { // 진한 테두리를 먼저 (눈밭에서도 보이게)
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const q = (k * Math.PI) / 3, cx = Math.cos(q), sy = Math.sin(q); ctx.moveTo(0, 0); ctx.lineTo(cx * F.r, sy * F.r); for (const s of [-0.7, 0.7]) { ctx.moveTo(cx * F.r * 0.55, sy * F.r * 0.55); ctx.lineTo(cx * F.r * 0.55 + Math.cos(q + s) * F.r * 0.34, sy * F.r * 0.55 + Math.sin(q + s) * F.r * 0.34); } }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
