// 🧩 새 땅의 지도: 열여섯 조각으로 찢긴 이끼 숲 지도. 모은 만큼 제자리에 끼워지고, 못 모은 자리는 어두운 빈칸
import { TAU, INK, clamp } from './stage-kit.js';
import { EXP_PIECES, rng } from './expedition.js';

const w = 640, h = 360, NX = 4, NY = 4; // 지도 그림의 크기 · 가로 넷 세로 넷 (곱이 EXP_PIECES)
const ORDER = [9, 2, 12, 7, 0, 14, 5, 11, 3, 8, 6, 13, 1, 15, 4, 10]; // 얻는 차례대로 끼워질 자리
const r = rng(4242), jit = (k) => (r() - .5) * k;
const P = Array.from({ length: NY + 1 }, (_, j) => Array.from({ length: NX + 1 }, (_, i) => [i * w / NX + (i && i < NX ? jit(44) : 0), j * h / NY + (j && j < NY ? jit(26) : 0)]));
const torn = ([ax, ay], [bx, by], k) => Array.from({ length: 9 }, (_, i) => { const q = i / 8, d = i && i < 8 ? jit(k) : 0, L = Math.hypot(bx - ax, by - ay); return [ax + (bx - ax) * q - (by - ay) / L * d, ay + (by - ay) * q + (bx - ax) / L * d]; }); // 찢긴 가장자리
const HZ = P.map((row, j) => row.slice(1).map((b, i) => torn(row[i], b, j && j < NY ? 18 : 9))), VT = P.slice(1).map((row, j) => row.map((b, i) => torn(P[j][i], b, i && i < NX ? 18 : 9)));
const SHAPE = Array.from({ length: EXP_PIECES }, (_, n) => { const i = n % NX, j = Math.floor(n / NX), pts = [...HZ[j][i], ...VT[j][i + 1], ...[...HZ[j + 1][i]].reverse(), ...[...VT[j][i]].reverse()]; return { pts, x: pts.reduce((a, p) => a + p[0], 0) / pts.length, y: pts.reduce((a, p) => a + p[1], 0) / pts.length }; });

function paint() { // 다 맞춘 그림: 밤에 버섯이 빛나는 이끼 숲
  const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const c = cv.getContext('2d'), q = rng(77); c.scale(2, 2); c.lineJoin = c.lineCap = 'round';
  const g = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 400); g.addColorStop(0, '#f6e7b8'); g.addColorStop(1, '#d9b877'); c.fillStyle = g; c.fillRect(-9, -9, w + 18, h + 18);
  const blob = (x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i <= 96; i++) { const t = i / 96 * TAU, k = 1 + Math.sin(t * 5 + x) * .045 + Math.sin(t * 13 + y) * .018; c.lineTo(x + Math.cos(t) * a * k, y + Math.sin(t) * b * k); } c.closePath(); c.fill(); };
  for (const [k, a] of [[22, .16], [12, .26]]) { c.save(); c.globalAlpha = a; blob(320, 182, 296 + k, 150 + k * .7, '#3f8fb0'); c.restore(); } // 땅 둘레의 물결
  blob(320, 190, 298, 152, '#4a3416'); blob(320, 183, 294, 148, '#e2c98a'); blob(320, 178, 282, 138, '#6d9a4c'); blob(236, 150, 178, 92, '#5b8a45'); blob(452, 222, 134, 80, '#548343'); blob(414, 104, 120, 48, '#7aa853');
  for (let i = 0; i < 520; i++) { const t = q() * TAU, d = Math.sqrt(q()) * .95, x = 320 + Math.cos(t) * 280 * d, y = 178 + Math.sin(t) * 136 * d; c.save(); c.globalAlpha = .28 + q() * .3; c.fillStyle = ['#8fbf5c', '#3f6d38', '#a8d06a', '#4d8048'][Math.floor(q() * 4)]; c.beginPath(); c.ellipse(x, y, 3 + q() * 6, 2 + q() * 3, q() * TAU, 0, TAU); c.fill(); c.restore(); } // 이끼 결
  const line = (pts, wd, col, dash) => { c.strokeStyle = col; c.lineWidth = wd; c.setLineDash(dash || []); c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); c.lineTo(...pts.at(-1)); c.stroke(); c.setLineDash([]); };
  const river = [[206, 40], [196, 96], [256, 132], [238, 190], [300, 232], [286, 322]]; line(river, 27, '#4a3416'); line(river, 20, '#58b7d8'); line(river, 7, '#a9e4f2');
  for (const [x, y] of [[190, 70], [258, 176], [294, 262], [268, 116]]) { c.fillStyle = '#8f9a8c'; c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.ellipse(x, y, 9, 6, .2, 0, TAU); c.stroke(); c.fill(); }
  const pond = () => { blob(478, 262, 58, 28, '#4a3416'); blob(478, 260, 54, 24, '#58b7d8'); blob(468, 254, 26, 8, '#a9e4f2'); }; pond();
  const tree = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = 5; c.fillStyle = '#7a4c26'; c.beginPath(); c.roundRect(-4, -8, 8, 17, 2); c.stroke(); c.fill(); for (const [a, b, k, f] of [[0, -22, 19, '#4f8a3a'], [-10, -14, 12, '#5f9c42'], [11, -15, 12, '#447a33']]) { c.fillStyle = f; c.beginPath(); c.arc(a, b, k, 0, TAU); if (k > 15) c.stroke(); c.fill(); } c.fillStyle = 'rgba(214,240,140,.55)'; c.beginPath(); c.arc(-6, -29, 6, 0, TAU); c.fill(); c.restore(); };
  const shroom = (x, y, s, f = '#5fd6d0') => { c.save(); c.translate(x, y); c.scale(s, s); const gl = c.createRadialGradient(0, -16, 2, 0, -16, 46); gl.addColorStop(0, 'rgba(150,255,240,.75)'); gl.addColorStop(1, 'rgba(150,255,240,0)'); c.fillStyle = gl; c.fillRect(-48, -64, 96, 96); c.strokeStyle = INK; c.lineWidth = 5; c.fillStyle = '#f3ead2'; c.beginPath(); c.roundRect(-5, -14, 10, 24, 4); c.stroke(); c.fill(); c.fillStyle = f; c.beginPath(); c.moveTo(-24, -10); c.quadraticCurveTo(-22, -40, 0, -40); c.quadraticCurveTo(22, -40, 24, -10); c.closePath(); c.stroke(); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; for (const [a, b, k] of [[-10, -22, 4], [6, -29, 5], [13, -17, 3]]) { c.beginPath(); c.arc(a, b, k, 0, TAU); c.fill(); } c.restore(); };
  const wet = [...river, [226, 112], [250, 160], [268, 212], [294, 276]], path = [[52, 326], [140, 318], [214, 292], [270, 262], [344, 226], [396, 194], [432, 150], [476, 92]], big = [[204, 232, 1.35], [168, 262, .8], [236, 214, .7], [314, 142, 1.5], [350, 158, .85], [482, 182, 1.2], [522, 200, .75], [96, 208, .95, '#b99cf0'], [552, 268, 1, '#b99cf0'], [276, 64, .85], [384, 290, .9], [118, 268, .7], [446, 92, .7, '#b99cf0']], near = (x, y, xs, d) => xs.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < d), things = big.map(([x, y, s, f]) => [y, () => shroom(x, y, s, f)]), trees = [];
  for (let i = 0; i < 900 && trees.length < 46; i++) { const t = q() * TAU, d = Math.sqrt(q()) * .92, x = 320 + Math.cos(t) * 270 * d, y = 184 + Math.sin(t) * 126 * d; if (near(x, y, wet, 40) || near(x, y, big, 40) || near(x, y, path, 27) || near(x, y, trees, 27) || near(x, y, [[497, 78]], 48) || Math.hypot(x - 478, (y - 258) * 1.8) < 74) continue; trees.push([x, y]); const s = .62 + q() * .42; things.push([y, () => tree(x, y, s)]); }
  things.push([318, () => { c.save(); c.translate(424, 268); c.strokeStyle = INK; c.lineWidth = 5; c.fillStyle = '#8f9a8c'; for (const [a, b, u, v] of [[-19, -46, 11, 46], [8, -40, 11, 40], [-24, -58, 48, 14]]) { c.beginPath(); c.roundRect(a, b, u, v, 3); c.stroke(); c.fill(); } c.fillStyle = '#7fae45'; for (const [a, b, k] of [[-18, -58, 7], [-4, -60, 9], [14, -57, 7]]) { c.beginPath(); c.arc(a, b, k, 0, TAU); c.fill(); } c.restore(); }]); // 이끼 낀 돌문
  things.sort((a, b) => a[0] - b[0]).forEach((x) => x[1]()); line(path, 9, 'rgba(60,30,10,.4)', [11, 14]); line(path, 5.5, '#ff5a3c', [11, 14]);
  c.strokeStyle = INK; for (const [wd, col] of [[13, INK], [7, '#e0452e']]) { c.lineWidth = wd; c.strokeStyle = col; c.beginPath(); c.moveTo(486, 66); c.lineTo(508, 90); c.moveTo(508, 66); c.lineTo(486, 90); c.stroke(); } // 땅의 한가운데
  c.save(); c.translate(588, 52); c.strokeStyle = '#7a4a22'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillStyle = i % 2 ? '#7a4a22' : '#c8402c'; c.beginPath(); c.moveTo(0, -28); c.lineTo(6, 0); c.lineTo(-6, 0); c.closePath(); c.fill(); } c.restore();
  c.fillStyle = 'rgba(110,70,24,.14)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(q() * w, q() * h, q() * 3 + 1, 0, TAU); c.fill(); } return cv;
}
let ART = null;
const trace = (c, n) => { c.beginPath(); SHAPE[n].pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
function cut(c, n, glow = 0) { // 조각 하나를 제자리에
  ART ||= paint(); c.save(); c.lineJoin = 'round'; trace(c, n); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.save(); c.clip(); c.drawImage(ART, 0, 0, w, h); c.restore(); c.strokeStyle = glow ? `rgba(255,236,150,${.35 + glow * .65})` : 'rgba(255,248,214,.55)'; c.lineWidth = 2.5 + glow * 5; c.stroke(); c.restore();
}
export const LAND_RATIO = h / w;
export const slotOf = (nth) => { const s = SHAPE[ORDER[nth - 1]]; return [(s.x - w / 2) / w, (s.y - h / 2) / w]; }; // 지도 너비를 1 로 본 자리
export function landBoard(c, x, y, size, n, { glow = 0, t = 0 } = {}) { // 조각을 끼우는 판 (n: 모은 수 · glow: 방금 끼운 조각의 빛)
  const k = size / w; c.save(); c.translate(x, y); c.scale(k, k); c.translate(-w / 2, -h / 2); c.lineJoin = 'round'; c.fillStyle = 'rgba(8,6,2,.45)'; c.beginPath(); c.roundRect(-24, -14, w + 48, h + 48, 26); c.fill();
  const wd = c.createLinearGradient(0, -24, 0, h + 24); wd.addColorStop(0, '#b9773a'); wd.addColorStop(1, '#75451f'); c.fillStyle = wd; c.strokeStyle = INK; c.lineWidth = 11; c.beginPath(); c.roundRect(-26, -26, w + 52, h + 52, 26); c.stroke(); c.fill(); c.fillStyle = '#2b190b'; c.beginPath(); c.roundRect(-9, -9, w + 18, h + 18, 12); c.fill();
  const got = ORDER.slice(0, n); SHAPE.forEach((s, i) => { if (got.includes(i)) return; c.save(); trace(c, i); c.fillStyle = 'rgba(255,224,160,.055)'; c.fill(); c.strokeStyle = 'rgba(255,224,160,.3)'; c.lineWidth = 3; c.setLineDash([10, 11]); c.stroke(); c.setLineDash([]); c.fillStyle = `rgba(255,224,160,${.26 + Math.sin(t / 700 + i) * .07})`; c.font = "46px 'Jua'"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', s.x, s.y + 4); c.restore(); });
  got.forEach((i, m) => cut(c, i, m === n - 1 ? clamp(glow, 0, 1) : 0)); c.restore();
}
export function landPiece(c, nth, x, y, size, rot = 0, glow = 0) { // 떨어져 나온 조각 하나 (size: 온 지도의 너비로)
  const i = ORDER[nth - 1], s = SHAPE[i], k = size / w; c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.translate(-s.x, -s.y); cut(c, i, glow); c.restore();
}
