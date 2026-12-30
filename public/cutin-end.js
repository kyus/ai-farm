// 🎬 큰 컷인의 마무리: 끝나는 순간의 띠를 한 장으로 찍어 두고(snap) 펫마다 다르게 사라지게 함
// dragon ❄️ 하얗게 얼었다가 와장창 · lure 🌸 분홍 안개가 되어 하트와 함께 풀림 · foxfire 🔥 보랏빛 불이 가장자리부터 태움 · stag 🍃 나뭇잎이 되어 바람에 흩날림
const TAU = Math.PI * 2, W = 980, H = 350, STEPS = 18; // W·H: 찍어 두는 칸 (화면 왼쪽 위) · STEPS: 사라지는 모양의 장 수
// pre: 베이던 때보다 얼마나 먼저 시작하는지 · len: 그 뒤로 얼마나 (싸움은 그동안 이미 다시 흐름) · sound: [ms, 소리, 세기]
export const END = {
  dragon: { pre: 170, len: 470, sound: [[-170, 'ice', 0.5], [0, 'split'], [20, 'ice']] },
  lure: { pre: 0, len: 520, sound: [[0, 'whoosh', 0.6]] },
  foxfire: { pre: 0, len: 470, sound: [[0, 'whoosh', 0.8]] },
  stag: { pre: 0, len: 560, sound: [[0, 'gale', 0.5]] },
};
const unit = (v) => Math.min(1, Math.max(0, v)), back = (v) => { const q = unit(v) - 1; return 1 + 2.4 * q ** 3 + 1.4 * q ** 2; }, hash = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const cell = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, soft = (v) => v * v * (3 - 2 * v);
function cloud(x, y) { let v = 0, a = 0.55; for (let k = 0; k < 3; k++) { const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), w = soft(y - j); v += a * ((cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - w) + (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * w); x = x * 2.1 + 7; y = y * 2.1 + 3; a *= 0.5; } return v; } // 뭉게뭉게한 무늬 0~1
const make = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
const stamps = {}; const stamp = (id, w, h, paint) => { if (!stamps[id]) { const cv = make(w, h); paint(cv.getContext('2d')); stamps[id] = cv; } return stamps[id]; };

// 사라지는 차례 0~1 (작을수록 먼저). x·y 는 띠의 자리
const ORDER = {
  dragon: (x, y) => 0.62 * Math.min(1, Math.min(x / 330, Math.abs(720 - x) / 330, y / 130, Math.abs(H - y) / 130)) + 0.38 * cloud(x / 34, y / 34), // 가장자리에서 가운데로
  lure: (x, y) => 0.3 * Math.min(1, Math.min(Math.abs(700 - x) / 420, y / 150, (H - y) / 150)) + 0.7 * cloud(x / 75, y / 58),
  foxfire: (x, y) => 0.6 * unit((900 - x) / 960) + 0.12 * Math.min(1, Math.min(y, H - y) / 120) + 0.28 * cloud(x / 42, y / 30), // 오른쪽 끝에서 왼쪽으로
  stag: (x, y) => 0.74 * unit((x + 20) / 900) + 0.26 * cloud(x / 20, y / 20), // 바람이 부는 왼쪽부터
};
const inBand = (x, y) => (y > 62 && y < 282 && x < 612 - (y - 44) * 0.27) || (y > 214 && y < 306 && x > 440 && x < 830) || (y > 6 && y < 70 && x > 170 && x < 420); // 띠와 이름과 머리가 있는 자리
const spans = {}; function order(who) { // 띠 안에서 가장 먼저 사라질 자리가 0, 마지막이 1
  if (!spans[who]) { let lo = 9, hi = -9; for (let y = 8; y < H; y += 9) for (let x = 5; x < W; x += 13) if (inBand(x, y)) { const v = ORDER[who](x, y); lo = Math.min(lo, v); hi = Math.max(hi, v); } spans[who] = (x, y) => (ORDER[who](x, y) - lo) / (hi - lo); } return spans[who];
}
const FADE = { dragon: 0.12, lure: 0.3, foxfire: 0.025, stag: 0.03 }; // 가장자리가 얼마나 부드러운지
// 그을음·잎 테: 사라지기 직전 자리에 입히는 빛깔 [차례의 거리, r, g, b, 진하기]
const RIM = { foxfire: [[0, 255, 250, 255, 1], [0.012, 236, 176, 255, 1], [0.03, 158, 58, 232, 0.95], [0.055, 38, 6, 66, 0.9], [0.12, 38, 6, 66, 0.45], [0.2, 38, 6, 66, 0]], stag: [[0, 250, 255, 214, 1], [0.03, 190, 240, 106, 0.9], [0.09, 93, 187, 99, 0]], lure: [[0, 255, 226, 246, 0.9], [0.16, 255, 176, 232, 0.55], [0.34, 255, 150, 220, 0]] };
const masks = {}; function mask(who) { // 장마다 [남길 곳, 입힐 빛깔]
  if (masks[who]) return masks[who]; const w = W / 2, h = H / 2, O = new Float32Array(w * h), f = order(who); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) O[y * w + x] = f(x * 2, y * 2); const F = FADE[who], R = RIM[who];
  return (masks[who] = Array.from({ length: STEPS }, (_, k) => { const p = -F + (1 + F * 1.2) * ((k + 0.5) / STEPS), pic = (paint) => { const cv = make(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), D = im.data; for (let i = 0; i < O.length; i++) paint(D, i * 4, O[i] - p); g.putImageData(im, 0, 0); return cv; };
    const keep = pic((D, i, d) => { D[i + 3] = 255 * unit(d / F); }), rim = R && pic((D, i, d) => { if (d < 0 || d > R.at(-1)[0]) { if (d < 0) { D[i] = R[0][1]; D[i + 1] = R[0][2]; D[i + 2] = R[0][3]; D[i + 3] = 255; } return; } let n = 1; while (d > R[n][0]) n++; const a = R[n - 1], b = R[n], q = (d - a[0]) / (b[0] - a[0]); D[i] = a[1] + (b[1] - a[1]) * q; D[i + 1] = a[2] + (b[2] - a[2]) * q; D[i + 2] = a[3] + (b[3] - a[3]) * q; D[i + 3] = 255 * (a[4] + (b[4] - a[4]) * q); }); return [keep, rim]; }));
}

// ── 찍어 둔 띠
const S = { who: '', z: 0, shot: 0, broken: 0, snap: null, ice: null, tmp: null }; // shot: 몇 번째로 찍은 것인지 · broken: 금을 그어 둔 것이 몇 번째 것인지
export const forget = (who) => { if (S.who === who) S.who = ''; };
function shoot(c, who, paint) { // paint(g): 띠와 이름을 g 에 그림
  const z = Math.max(1, Math.abs(c.getTransform().a)); if (S.who === who && S.z === z) return; if (S.z !== z || !S.snap) for (const k of ['snap', 'ice', 'tmp']) S[k] = make(Math.round(W * z), Math.round(H * z)); S.z = z; S.who = who; S.shot++;
  const g = S.snap.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, S.snap.width, S.snap.height); g.globalCompositeOperation = 'source-over'; g.setTransform(z, 0, 0, z, 0, 0); g.save(); paint(g); g.restore();
  if (who === 'dragon') { const i = S.ice.getContext('2d'); i.setTransform(1, 0, 0, 1, 0, 0); i.globalAlpha = 1; i.globalCompositeOperation = 'copy'; i.drawImage(S.snap, 0, 0); i.globalCompositeOperation = 'source-atop'; i.setTransform(z, 0, 0, z, 0, 0); const q = i.createLinearGradient(0, 30, 260, 330); q.addColorStop(0, 'rgba(236,250,255,.7)'); q.addColorStop(0.3, 'rgba(120,200,255,.42)'); q.addColorStop(0.55, 'rgba(214,242,255,.6)'); q.addColorStop(1, 'rgba(88,170,240,.5)'); i.fillStyle = q; i.fillRect(0, 0, W, H); }
}
function eaten(who, k) { // 찍어 둔 띠에서 k 장째만큼 사라진 모습
  const g = S.tmp.getContext('2d'), [keep, rim] = mask(who)[k], w = S.tmp.width, h = S.tmp.height; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(S.snap, 0, 0); if (rim) { g.globalCompositeOperation = 'source-atop'; g.drawImage(rim, 0, 0, w, h); } g.globalCompositeOperation = 'destination-in'; g.drawImage(keep, 0, 0, w, h); return S.tmp;
}

// ── ❄️ 얼음 조각
const SHARDS = (() => { const nx = 9, ny = 4, P = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([(i + (i && i < nx ? hash(i * 7 + j * 31) - 0.5 : 0) * 0.72) * (W / nx), (j + (j && j < ny ? hash(i * 13 + j * 17 + 5) - 0.5 : 0) * 0.72) * (H / ny)]); const L = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], d = P[(j + 1) * (nx + 1) + i], e = P[(j + 1) * (nx + 1) + i + 1]; L.push(...(hash(i + j * 9) < 0.5 ? [[a, b, e], [a, e, d]] : [[a, b, d], [b, e, d]])); }
  return L.map((q, n) => { const x = (q[0][0] + q[1][0] + q[2][0]) / 3, y = (q[0][1] + q[1][1] + q[2][1]) / 3, xs = q.map((v) => v[0]), ys = q.map((v) => v[1]), dx = x - 300, dy = y - 175, d = Math.hypot(dx, dy) + 60; return { q, x, y, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], vx: (dx / d) * (330 + 260 * hash(n + 3)), vy: (dy / d) * 260 - 170 * hash(n + 60) - 40, spin: (hash(n + 90) - 0.5) * 7, tip: 2 + 5 * hash(n + 120), wait: Math.min(60, d * 0.09) }; }); })();
const line = (g, q) => { g.beginPath(); q.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
function frost(c, ms, a) {
  const z = S.z; if (ms < 0) { // 얼어 들어옴: 가장자리부터 하얗게
    const k = Math.min(STEPS - 1, Math.floor(((ms + END.dragon.pre) / (END.dragon.pre - 25)) * STEPS)), g = S.tmp.getContext('2d'); c.drawImage(S.snap, 0, 0, W, H); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(S.ice, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(mask('dragon')[k][0], 0, 0, S.tmp.width, S.tmp.height); c.drawImage(S.tmp, 0, 0, W, H); return; }
  if (S.broken !== S.shot) { S.broken = S.shot; const g = S.tmp.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.drawImage(S.ice, 0, 0); g.globalCompositeOperation = 'source-atop'; g.setTransform(z, 0, 0, z, 0, 0); g.lineJoin = 'round'; SHARDS.forEach((s, n) => { line(g, s.q); g.fillStyle = n % 3 ? n % 3 === 1 ? 'rgba(255,255,255,.2)' : 'rgba(20,92,170,.2)' : 'rgba(255,255,255,0)'; g.fill(); }); for (const [w, col] of [[7, 'rgba(24,92,168,.75)'], [3, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = w; for (const s of SHARDS) { line(g, s.q); g.stroke(); } } } // 쩍 금이 감: 조각마다 테와 명암
  if (ms < 45) return void c.drawImage(S.tmp, 0, 0, W, H);
  const t0 = ms - 45, L = END.dragon.len - 45;
  for (const s of SHARDS) { const t = Math.max(0, t0 - s.wait) / 1000, [x0, y0, x1, y1] = s.box; c.save(); c.globalAlpha = a * (1 - unit((t0 / L - 0.55) / 0.45) ** 1.5); c.translate(s.x + s.vx * t, s.y + s.vy * t + 900 * t * t); c.rotate(s.spin * t); c.scale(Math.cos(s.tip * t), 1); c.translate(-s.x, -s.y); line(c, s.q); c.clip(); const bx = Math.max(0, x0), by = Math.max(0, y0), bw = Math.min(W, x1) - bx, bh = Math.min(H, y1) - by; c.drawImage(S.tmp, bx * z, by * z, bw * z, bh * z, bx, by, bw, bh); c.restore(); }
  const f = 1 - unit(t0 / 130); if (f > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * f * 0.55; const r = 190 + 200 * (1 - f); c.drawImage(glow('rgba(220,244,255,.95)', 'rgba(130,205,255,.35)'), 300 - r, 175 - r * 0.6, r * 2, r * 1.2); c.restore(); }
  for (let i = 0; i < 26; i++) { const t = t0 / 1000, an = hash(i + 200) * TAU, v = 160 + 420 * hash(i + 230), r = (4 + 9 * hash(i + 260)) * (1 - unit(t0 / L)); c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; const x = 300 + Math.cos(an) * (90 + v * t) * 1.5, y = 175 + Math.sin(an) * (40 + v * t * 0.7) + 260 * t * t; c.drawImage(glow('#ffffff', 'rgba(150,215,255,.5)'), x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); c.restore(); }
}
const glow = (in1, mid) => stamp(`glow:${in1}${mid}`, 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, in1); g.addColorStop(0.4, mid); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });

// ── 띠 위에 흩어 둔 자리 (잎·불씨가 나오는 곳): 그 자리가 사라지는 차례를 함께 앎
const spots = {}; const spot = (who, n, right) => (spots[`${who}${Math.round(right)}`] ||= (() => { const L = []; for (let i = 0; L.length < n && i < n * 6; i++) { const x = hash(i * 3 + 1) * 830, y = 8 + hash(i * 3 + 2) * 296; if (inBand(x, y) && x < right) L.push({ x, y, o: order(who)(x, y), s: hash(i * 3 + 400), r: hash(i * 3 + 700), v: hash(i * 3 + 900) }); } return L; })());

// ── 🌸 분홍 안개와 하트
const heart = (col, lit) => stamp(`heart:${col}`, 120, 120, (c) => { const path = () => { c.beginPath(); c.moveTo(60, 98); c.bezierCurveTo(6, 62, 14, 20, 40, 20); c.bezierCurveTo(52, 20, 60, 30, 60, 38); c.bezierCurveTo(60, 30, 68, 20, 80, 20); c.bezierCurveTo(106, 20, 114, 62, 60, 98); c.closePath(); }; c.lineJoin = 'round'; path(); c.strokeStyle = '#ffffff'; c.lineWidth = 20; c.stroke(); c.strokeStyle = '#3b1152'; c.lineWidth = 11; c.stroke(); c.fillStyle = col; c.fill(); c.fillStyle = lit; c.beginPath(); c.ellipse(41, 38, 9, 6, -0.7, 0, TAU); c.fill(); });
function mist(c, ms, a, right) {
  const p = ms / END.lure.len; if (p < 0.72) c.drawImage(eaten('lure', Math.min(STEPS - 1, Math.floor((p / 0.72) * STEPS))), 0, 0, W, H);
  c.save(); for (const [i, q] of spot('lure', 60, right).entries()) { if (i % 2) continue; const e = p - q.o * 0.5 + 0.06, k = e / 0.46; if (k <= 0 || k >= 1) continue; const r = 46 + 74 * k + 30 * q.s; c.globalAlpha = a * 0.74 * Math.sin(Math.PI * k ** 0.6); c.drawImage(glow('rgba(255,232,248,.95)', 'rgba(255,160,222,.5)'), q.x - r + (q.v - 0.3) * 60 * k, q.y - r - 46 * k, r * 2, r * 2); } c.restore();
  for (let i = 0; i < 15; i++) { const w = 0.02 + 0.40 * hash(i + 31), k = (p - w) / 0.56; if (k <= 0 || k >= 1) continue; const x = 50 + ((i * 0.618) % 1) * (right - 60), y = 90 + hash(i + 77) * 190, r = (15 + 17 * hash(i + 51)) * back(k * 4); c.save(); c.globalAlpha = a * unit((1 - k) * 3); c.translate(x + Math.sin(k * 5 + i) * 14, y - 95 * k); c.rotate(Math.sin(k * 4 + i * 2) * 0.28); c.drawImage(heart(...(i % 3 === 1 ? ['#c98bff', '#f3e2ff'] : ['#ff7dbf', '#ffe0f2'])), -r, -r, r * 2, r * 2); c.restore(); }
}

// ── 🔥 보랏빛 여우불
const flame = (n) => stamp(`flame:${n}`, 120, 180, (c) => { for (const [k, col] of [[1, '#5a1690'], [0.82, '#a94dee'], [0.58, '#e3a6ff'], [0.32, '#ffffff']]) { c.save(); c.translate(60, 164); c.scale(k, k); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-46, 0, -50, -46, -30, -74); c.bezierCurveTo(-20, -90, -26, -106, n ? -8 : -22, -124); c.bezierCurveTo(-6, -112, 2, -104, 4, -92); c.bezierCurveTo(12, -108, n ? 22 : 10, -132, n ? 14 : 22, -152); c.bezierCurveTo(44, -116, 32, -98, 38, -74); c.bezierCurveTo(52, -40, 42, 0, 0, 0); c.closePath(); c.fillStyle = col; c.fill(); c.restore(); } });
function burn(c, ms, a, right) {
  const p = ms / END.foxfire.len, f = p / 0.86; if (f < 1) c.drawImage(eaten('foxfire', Math.min(STEPS - 1, Math.floor(f * STEPS))), 0, 0, W, H);
  for (const [i, q] of spot('foxfire', 80, right).entries()) { const e = f - q.o, k = (e + 0.09) / 0.26; if (k <= 0 || k >= 1) continue; const h = (64 + 92 * q.s) * Math.sin(Math.PI * k ** 0.7), w = h * 0.78 * (1 + 0.18 * Math.sin(ms / 28 + i * 2)); c.save(); c.globalAlpha = a; c.translate(q.x, q.y + 12 - 40 * k * k); c.rotate(-0.12 + 0.12 * Math.sin(ms / 40 + i)); if (!(i % 3)) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.5; c.drawImage(glow('rgba(236,190,255,.9)', 'rgba(170,80,255,.4)'), -h * 0.9, -h * 1.3, h * 1.8, h * 1.8); c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; } c.drawImage(flame(i % 2), -w / 2, -h, w, h * 1.08); c.restore(); }
  c.save(); c.globalCompositeOperation = 'lighter'; for (const [i, q] of spot('foxfire', 80, right).entries()) { if (i % 2) continue; const k = (f - q.o) / 0.42; if (k <= 0 || k >= 1) continue; const r = 9 * (1 - k) + 2; c.globalAlpha = a * (1 - k); c.drawImage(glow('#ffffff', 'rgba(206,120,255,.75)'), q.x - r + Math.sin(k * 7 + i) * 12, q.y - r - 120 * k * (0.6 + q.v), r * 2, r * 2); } c.restore(); // 불씨
}

// ── 🍃 나뭇잎
const LEAF = [['#7fd35a', '#c6f28c'], ['#3fa457', '#86dc7c'], ['#d8ef7a', '#f8ffc4'], ['#f3c74a', '#ffeb9c']];
const leaf = (n) => stamp(`leaf:${n}`, 120, 72, (c) => { const [col, lit] = LEAF[n], path = () => { c.beginPath(); c.moveTo(10, 38); c.bezierCurveTo(30, 4, 78, 2, 110, 32); c.bezierCurveTo(82, 66, 34, 70, 10, 38); c.closePath(); }; c.lineJoin = c.lineCap = 'round'; path(); c.strokeStyle = '#0f3320'; c.lineWidth = 9; c.stroke(); c.fillStyle = col; c.fill(); c.save(); path(); c.clip(); c.fillStyle = lit; c.beginPath(); c.moveTo(0, 38); c.quadraticCurveTo(60, 24, 120, 32); c.lineTo(120, -10); c.lineTo(0, -10); c.fill(); c.restore(); c.strokeStyle = '#0f3320'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(6, 40); c.quadraticCurveTo(56, 28, 98, 32); for (const [x, y, u, v] of [[36, 34, 48, 18], [58, 31, 72, 16], [42, 34, 54, 50], [64, 31, 80, 46]]) { c.moveTo(x, y); c.lineTo(u, v); } c.stroke(); });
function scatter(c, ms, a, right) {
  const p = ms / END.stag.len, f = p / 0.6; if (f < 1) c.drawImage(eaten('stag', Math.min(STEPS - 1, Math.floor(f * STEPS))), 0, 0, W, H);
  for (const [i, q] of spot('stag', 96, right).entries()) { const e = (p - q.o * 0.6 + 0.03) * END.stag.len; if (e <= 0) continue; const t = e / 1000, r = (17 + 19 * q.s) * back(e / 70), x = q.x + (300 + 420 * q.v) * t + 500 * t * t, y = q.y + Math.sin(t * 9 + i) * 22 - (90 + 190 * q.r) * t + 200 * t * t; c.save(); c.globalAlpha = a * unit((1 - p) * 3.2); c.translate(x, y); c.rotate(q.r * TAU + t * (q.s > 0.5 ? 7 : -6)); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 9 + i * 1.7))); c.drawImage(leaf(i % 9 === 0 ? 3 : i % 3), -r, -r * 0.6, r * 2, r * 1.2); c.restore(); }
  c.save(); c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const k = (p - 0.05 * i) / 0.55; if (k <= 0 || k >= 1) continue; const x = -160 + 1150 * k, y = 70 + i * 36 + 12 * Math.sin(i * 2.4); c.globalAlpha = a * 0.75 * Math.sin(Math.PI * k); c.strokeStyle = '#f6ffd8'; c.lineWidth = 2 + (i % 3) * 1.6; c.beginPath(); for (let n = 0; n <= 10; n++) c.lineTo(x + n * 20, y + Math.sin(n / 2.6 + i + p * 7) * 9); c.stroke(); } c.restore(); // 바람 줄기
}
const DRAW = { dragon: frost, lure: mist, foxfire: burn, stag: scatter };
export function drawEnd(c, who, ms, paint, right, ghost = 1) { shoot(c, who, paint); c.save(); c.globalAlpha = ghost; DRAW[who](c, ms, ghost, right); c.restore(); } // right: 기술 이름이 끝나는 자리
export function warmEnd(who) { mask(who); } // 사라지는 모양을 싸움 전에 미리 만들어 둠
