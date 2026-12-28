// 🐉 눈꽃 아기 용의 서리 브레스: 입에서 뭉게뭉게 뻗어 나가는 찬 김 + 빙글빙글 도는 눈꽃 (농장·도감·원정 전투가 함께 씀)
// 김·눈꽃·바람 줄기는 처음 한 번만 그려 두고 찍기만 함 — 매 장면 흐림(ctx.filter)이나 번짐(gradient)을 새로 만들지 않게
import { drawGrowOne } from './legend-glow.js';
const TAU = Math.PI * 2, rnd = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const LIFE = 0.66, FLAKE = 1.25; export const BREATH_TAIL = FLAKE + 0.35; // 다 뿜고 나서 눈꽃까지 사라지는 데 걸리는 초
const made = {};
function stamp(id, w, h, paint) { if (made[id]) return made[id]; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d')); return (made[id] = cv); }
// 몽글몽글한 김 한 덩이 (모양 셋): 푸른 테두리를 먼저 깔 것(edge)과 그 위의 흰 속(mist)
const LOBES = [[[0, 0, 34], [-24, 8, 24], [22, 12, 25], [10, -22, 24], [-14, -18, 21]], [[0, 4, 33], [26, -6, 22], [-25, -4, 25], [-4, -24, 22], [6, 24, 21]], [[-4, 0, 35], [20, 18, 21], [24, -12, 24], [-22, 18, 22], [-16, -20, 20]]];
const lump = (v, rim) => stamp(`${rim ? 'edge' : 'mist'}${v}`, 144, 144, (c) => {
  c.translate(72, 72); for (const [x, y, r] of LOBES[v]) { const R = r * (rim ? 1.42 : 1.36), g = c.createRadialGradient(x, y - (rim ? 0 : r * 0.25), 0, x, y, R); for (const [at, col] of rim ? [[0, 'rgba(120,186,242,.8)'], [0.5, 'rgba(120,186,242,.55)'], [1, 'rgba(120,186,242,0)']] : [[0, 'rgba(255,255,255,.95)'], [0.35, 'rgba(250,253,255,.72)'], [0.7, 'rgba(226,243,255,.28)'], [1, 'rgba(210,235,255,0)']]) g.addColorStop(at, col); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); }
});
// 입에서 곧게 뻗는 줄기: 왼쪽 끝이 입, 오른쪽으로 갈수록 넓고 옅어짐 (결이 보이게 가는 줄을 겹침)
const jet = () => stamp('jet', 512, 256, (c) => {
  for (const [w, col] of [[1, '#8fc8f6'], [0.74, '#c9e7ff'], [0.4, '#ffffff']]) { const g = c.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, 'rgba(230,245,255,0)'); g.addColorStop(0.035, col); g.addColorStop(0.4, col); g.addColorStop(1, 'rgba(200,230,255,0)'); c.globalAlpha = 0.55; c.fillStyle = g; c.beginPath(); c.moveTo(0, 128 - 9 * w); c.quadraticCurveTo(250, 128 - 46 * w, 512, 128 - 112 * w); c.lineTo(512, 128 + 112 * w); c.quadraticCurveTo(250, 128 + 46 * w, 0, 128 + 9 * w); c.closePath(); c.fill(); }
  for (let k = 0; k < 16; k++) { const v = (rnd(k, 11) - 0.5) * 1.7, x0 = rnd(k, 12) * 150, g = c.createLinearGradient(x0, 0, 480, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, k % 3 ? 'rgba(255,255,255,.85)' : 'rgba(110,180,240,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 0.8; c.strokeStyle = g; c.lineWidth = 1.5 + rnd(k, 13) * 3.5; c.beginPath(); c.moveTo(x0, 128 + v * (6 + x0 * 0.1)); c.quadraticCurveTo(260, 128 + v * 40, 500, 128 + v * 100); c.stroke(); }
});
const wind = () => stamp('wind', 128, 16, (c) => { const g = c.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, '#ffffff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(64, 8, 64, 5, 0, 0, TAU); c.fill(); });
// 미리 만들어 두기: 뿜는 첫 장면이 덜컥거리지 않게. k 를 주면 그 하나만 (숨을 들이마시는 동안 한 장면에 하나씩)
const MAKE = [0, 1, 2].flatMap((v) => [() => lump(v, true), () => lump(v, false)]).concat(jet, wind); export const BREATH_ART = MAKE.length;
export const warmBreath = (k) => { if (k == null) for (const f of MAKE) f(); else MAKE[k]?.(); };
// 뿜는 동안의 몸짓 (엎드려 뿜는 칸 → 몸을 젖힌 칸이 툭 바뀌지 않게 잇는 움직임). b: 뿜기 시작한 뒤 지난 초 · t1: 젖힌 칸으로 바뀌는 때 · second: 지금 젖힌 칸인지
// 몸을 내밀며 뿜기 시작 → 제 힘에 고개가 슬슬 들리다가 → 벌떡 젖혀지며 뒤로 밀림. rot 기울기 · dx 앞뒤 (시트 px), 도는 중심은 발에서 PIVOT 만큼 위
export const BREATH_PIVOT = 76;
const unit = (v) => Math.min(1, Math.max(0, v)), ease = (v) => { const q = unit(v); return q * q * (3 - 2 * q); };
export function breathPose(b, t1, second = b >= t1) {
  if (!second) { const s = (1 - unit(b / 0.2)) ** 2, f = unit((Math.min(b, t1) - t1 + 0.24) / 0.24) ** 2; return { rot: -0.3 * s - 0.1 * ease(b / t1) - 0.3 * f, dx: -12 * s - 11 * f }; }
  const q = unit((b - t1) / 0.36) - 1, r = -(2.4 * q ** 3 + 1.4 * q ** 2); return { rot: 0.42 * r, dx: 12 * r - 10 * ease((b - t1) / 0.4) };
}
// 그 몸짓일 때의 입 자리 [x, y, 기울기] (시트 px) · from: 두 칸의 입 자리
export function breathMouth(b, t1, from) { const [x, y, a] = from[b < t1 ? 0 : 1], { rot, dx } = breathPose(b, t1), Y = y + BREATH_PIVOT, c = Math.cos(rot), s = Math.sin(rot); return [x * c - Y * s + dx, x * s + Y * c - BREATH_PIVOT, a]; }
// e: 뿜기 시작한 뒤 지난 초 · dur: 뿜는 길이 · len: 뻗는 거리 · wide: 끝에서 벌어지는 몫 · from(b): b 초에 나온 것의 [입 x, 입 y, 기울기] (앞이 +x) · dense: 1초에 나오는 김 · rim: 푸른 테두리의 진하기 (밝은 눈밭에서는 진하게) · flake: 눈꽃 크기 배율
export function drawBreath(ctx, e, { dur, len, wide = 0.2, from = () => [0, 0, 0], dense = 50, rim = 0.36, flake = 1 }) {
  if (e < 0 || e > dur + BREATH_TAIL) return; const base = ctx.globalAlpha, puffs = []; ctx.save();
  for (let k = Math.max(0, Math.floor((e - LIFE) * dense)); k < Math.min(dur, e) * dense; k++) { // 지금 떠 있는 김만
    const b = k / dense, u = (e - b) / (LIFE * (0.75 + rnd(k, 3) * 0.25)); if (u <= 0 || u >= 1) continue; const [x, y, a] = from(b), d = len * (1 - (1 - u) ** 1.55) * (0.86 + rnd(k, 4) * 0.2), side = (Math.sin(b * 19) * 0.35 + (rnd(k, 1) - 0.5) * 1.5) * d * wide, r = len * (0.012 + (0.075 + rnd(k, 2) * 0.05) * u ** 0.85);
    puffs.push([x + Math.cos(a) * d - Math.sin(a) * side, y + Math.sin(a) * d + Math.cos(a) * side - u * u * len * 0.03, r, Math.min(1, u * 7, (1 - u) * 1.7), k + u * (rnd(k, 5) - 0.5) * 2.4, k % 3]);
  }
  const lay = (rim, al) => { for (const [x, y, r, fade, rot, v] of puffs) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = base * al * fade; ctx.drawImage(lump(v, rim), -r * 1.5, -r * 1.5, r * 3, r * 3); ctx.restore(); } };
  lay(true, rim);
  const on = Math.min(1, e / 0.16) * Math.min(1, Math.max(0, (dur + 0.12 - e) / 0.18)); // 줄기는 뿜는 동안만
  if (on > 0) { const [x, y, a] = from(Math.min(e, dur)); ctx.save(); ctx.translate(x, y); ctx.rotate(a); for (const [z, al, f] of [[1, 0.75, 31], [0.8, 0.6, 43]]) { const w = len * z * (0.35 + 0.65 * Math.min(1, e / 0.24)) * (1 + Math.sin(e * f) * 0.03), h = len * wide * 1.9 * z * (1 + Math.sin(e * f * 0.7 + 1) * 0.09); ctx.globalAlpha = base * al * on; ctx.drawImage(jet(), 0, -h / 2, w, h); } ctx.restore(); }
  lay(false, 0.8);
  for (let k = 0; k < dur * 11; k++) { // 바람 줄기
    const b = k / 11 + rnd(k, 5) * 0.08, u = (e - b) / 0.26; if (u <= 0 || u >= 1) continue; const [x, y, a] = from(b), t = a + (rnd(k, 6) - 0.5) * wide * 1.7, w = len * 0.34; ctx.save(); ctx.translate(x, y); ctx.rotate(t); ctx.globalAlpha = base * 0.9 * Math.sin(u * Math.PI); ctx.drawImage(wind(), len * (0.05 + u * 0.8), -len * 0.007, w, len * 0.014); ctx.restore();
  }
  ctx.imageSmoothingQuality = 'high'; // 작게 찍는 눈꽃만 (자글거리지 않게) — 큰 김에도 걸면 그것만으로 한 장면에 10ms
  for (let k = 0; k < dur * 15; k++) { // 눈꽃: 앞으로 밀려 갔다가 살랑살랑 내려앉음
    const b = k / 15, q = e - b, life = FLAKE * (0.7 + rnd(k, 3) * 0.3); if (q <= 0 || q >= life) continue; const [x, y, a] = from(b), d = len * (0.45 + rnd(k, 4) * 0.62) * (1 - Math.exp(-4.2 * q)), t = a + (rnd(k, 7) - 0.5) * wide * 2.3;
    ctx.globalAlpha = base * Math.min(1, (life - q) / 0.35); drawGrowOne(ctx, 'snow-scale', x + Math.cos(t) * d, y + Math.sin(t) * d + len * 0.1 * q * q, len * flake * (0.013 + rnd(k, 8) * 0.018) * Math.min(1, q * 9), { n: 1, rot: k + q * (rnd(k, 9) - 0.5) * 8 });
  }
  ctx.restore();
}
