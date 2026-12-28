// 🥚 얼음 알: 눈구름 둥지에서 가끔 흔들 → 금이 가고 → 눈꽃 아기 용이 깨고 나옴 (좌표는 칸 단위, 알 밑 가운데가 0,0)
const load = (n) => (typeof Image === 'undefined' ? null : Object.assign(new Image(), { src: `/assets/props/${n}.webp` }));
const SHEET = load('egg-stages'), RIM = load('snow-nest-front'), CW = 212, CH = 280, AX = 106, AY = 272, U = 10.5 / 235; // 온전 0 · 실금 1 · 많이 금 감 2 · 빼꼼 3 · 빈 껍데기 4 · 뚜껑 5
export const EGG_AT = [293, 218]; // 둥지 그림에서 알 밑이 닿는 자리 (앞 테두리에 조금 파묻힘)
// 깨고 나오는 장면 (초): 크게 흔들 → 뚝, 조용 → 부르르 빛이 새어 나옴 → 펑! 빼꼼, 두리번 → 날아 나옴 → 빈 껍데기가 눈처럼 녹음
export const HATCH = { hush: 1.1, shake: 1.7, pop: 2.8, out: 6, melt: 15, end: 17 };
export const eggStage = (left, all) => { const u = 1 - left / all; return u < 1 / 3 ? 0 : u < 2 / 3 ? 1 : 2; }; // 깨어날 때까지 셋으로 나눠 금이 감
const rnd = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, clamp = (v) => Math.min(1, Math.max(0, v));
// 가만히 있을 때 기우는 각도: 금이 많이 갈수록 자주, 크게
export const eggTilt = (t, stage) => { const u = t % [6.5, 4.6, 2.9][stage]; return u < 1.3 ? [0.055, 0.085, 0.12][stage] * Math.sin(u * 15) * Math.exp(-u * 3) : 0; };
function cell(c, k, { x = 0, y = 0, r = 0, sx = 1, sy = 1, a = 1, mid = 0 } = {}) { // mid: 그만큼 위를 가운데로 돌림
  if (!SHEET?.complete || a <= 0) return; c.save(); c.globalAlpha *= a; c.translate(x, y - mid); c.rotate(r); c.scale(sx * U, sy * U); c.translate(0, mid / U); c.imageSmoothingQuality = 'high'; c.drawImage(SHEET, (k % 3) * CW, Math.floor(k / 3) * CH, CW, CH, -AX, -AY, CW, CH); c.restore();
}
function light(c, x, y, r, a, rgb = '190,232,255', mid = '255,255,255') { if (a <= 0 || r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${mid},${a.toFixed(3)})`); g.addColorStop(0.35, `rgba(${rgb},${(a * 0.6).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
// 껍데기 조각: 위로 튀었다가 떨어지며 사라짐
function shards(c, e, n, v, y0, r0) { // r0: 처음부터 그만큼 벌어져 나옴 (얼굴을 가리지 않게)
  for (let k = 0; k < n; k++) {
    const life = 0.55 + rnd(k, 1) * 0.5, a = clamp((life - e) / 0.25); if (e < 0 || a <= 0) continue; const w = -Math.PI * (0.08 + 0.84 * ((k + rnd(k, 2)) / n)), s = v * (0.6 + rnd(k, 3) * 0.7), r = 0.55 + rnd(k, 4) * 0.6;
    c.save(); c.globalAlpha = a; c.translate(Math.cos(w) * (r0 + s * e), y0 + Math.sin(w) * (r0 + s * e) * 0.8 + 26 * e * e); c.rotate(k + e * (rnd(k, 5) - 0.5) * 22); c.beginPath(); for (let q = 0; q < 3; q++) c.lineTo(Math.cos(q * 2.1 + rnd(k, 6 + q)) * r, Math.sin(q * 2.1 + rnd(k, 6 + q)) * r); c.closePath(); c.fillStyle = ['#fbf8ee', '#d5ebf8', '#dcd2f1'][k % 3]; c.strokeStyle = '#7f93b8'; c.lineWidth = 0.18; c.lineJoin = 'round'; c.fill(); c.stroke(); c.restore();
  }
}
// 둥지에 놓인 알. shook: 새로 금이 간 뒤 지난 시간 (없으면 Infinity)
export function drawEgg(c, t, stage, shook = Infinity) {
  const pu = 0.5 + 0.5 * Math.sin(t * 1.7), jolt = shook < 1.4 ? 0.17 * Math.sin(shook * 24) * Math.exp(-shook * 3.4) : 0, r = eggTilt(t, stage) + jolt; c.save(); light(c, 0, -5, 9.5, 0.2 + 0.14 * pu, '150,205,255'); cell(c, stage, { r });
  if (stage === 2) { c.save(); c.rotate(r); light(c, 1.3, -7.4, 1.5 + pu * 1.1, 0.35 + 0.5 * pu, '96,196,255', '225,248,255'); c.restore(); } // 제일 크게 깨진 틈에서 새는 빛
  if (shook < 1.2) shards(c, shook, 6, 9, -6, 3.4); c.restore();
}
export function drawHatch(c, e, t) { // 알·껍데기
  const H = HATCH; c.save();
  if (e < H.hush) { light(c, 0, -5, 9.5, 0.3, '150,205,255'); cell(c, 2, { r: 0.2 * Math.sin(e * 13) * Math.min(1, e * 4) * clamp((H.hush - e) * 3) }); }
  else if (e < H.pop) { const q = clamp((e - H.shake) / (H.pop - H.shake)); light(c, 0, -5, 9.5 + q * 5, 0.3 + q * 0.5, '150,205,255'); cell(c, 2, { x: Math.sin(e * 71) * 0.3 * q, r: Math.sin(e * 53) * 0.06 * q, sx: 1 + 0.05 * q * q, sy: 1 + 0.05 * q * q }); c.globalCompositeOperation = 'lighter'; light(c, 1.1, -7.3, 2.4 + q * 7, 0.4 + q * 0.6); }
  else if (e < H.out) { const s = e - H.pop, b = 0.2 * Math.exp(-s * 5) * Math.cos(s * 17), dn = clamp((s - (H.out - H.pop - 0.3)) / 0.3) * 0.13, look = s > 0.9 && s < 2.8 ? Math.sin((s - 0.9) / 1.9 * Math.PI * 2) * 0.11 : 0; light(c, 0, -6, 10, 0.35 * Math.exp(-s), '150,205,255'); cell(c, 3, { r: look, sx: 1 + b * 0.5 + dn * 0.6, sy: 1 - b - dn }); }
  else {
    const s = e - H.out, a = 1 - clamp((e - H.melt) / (H.end - H.melt)); cell(c, 4, { r: 0.13 * Math.sin(s * 14) * Math.exp(-s * 2.6), a });
    if (a < 1) for (let k = 0; k < 10; k++) { const u = clamp((e - H.melt) / (H.end - H.melt) * 1.3 - k * 0.03); if (u > 0 && u < 1) light(c, (rnd(k, 1) - 0.5) * 8, -rnd(k, 2) * 5 - u * 5, 0.7, Math.sin(u * Math.PI), '150,205,255'); }
  }
  c.restore();
}
export function drawHatchFx(c, e) { // 맨 앞: 펑 하는 빛·조각, 날아가는 뚜껑
  const s = e - HATCH.pop, o = e - HATCH.out; c.save();
  if (s >= 0 && s < 1.2) { if (s < 0.35) light(c, 0, -6, 5 + s * 34, 1 - s / 0.35); if (s < 0.5) { c.strokeStyle = `rgba(200,234,255,${(1 - s / 0.5).toFixed(3)})`; c.lineWidth = 0.9 * (1 - s / 0.5) + 0.1; c.beginPath(); c.arc(0, -6, 4 + s * 26, 0, Math.PI * 2); c.stroke(); } shards(c, s, 14, 20, -5.5, 4.4); }
  if (o >= 0 && o < 1.1) cell(c, 5, { x: -o * 9, y: -9 - o * 13 + o * o * 17, r: -o * 7, mid: 1.8, a: clamp((1.1 - o) / 0.35) }); c.restore();
}
export const drawRim = (c, w, ax, ay) => { if (RIM?.complete && RIM.width) c.drawImage(RIM, -ax, -ay, w, (w * RIM.height) / RIM.width); };
