// ⛏️ 골라 파기 (시제품): 발굴지를 누르면 열리는 흙판. 쪽지에 그려진 모양 그대로 유물 셋이 묻혀 있고, 어디를 팔지 골라 삽 하나로 한 칸씩 팜
//   규칙·묻힌 자리는 서버(src/dig-site.js)만 앎. 여기서는 판 자리(state.dig.site.dug)만 받아 그림
import { t } from './i18n.js';
import { RELIC, RELIC_PIECES, relicImg, JUNK, junkImg } from './relics.js';
import { fxText, relicPips } from './relicbook.js';

const C = 84, M = 42, TAU = Math.PI * 2; // 한 칸 · 나무틀 두께 (css px)
const TINT = ['#ffcb45', '#63dcc4', '#ff8fae']; // 쪽지와 조각의 색: 어느 유물의 조각인지
const SOIL = [ // 층마다 흙빛: [윗흙 밝은 쪽, 어두운 쪽, 파낸 바닥 밝은 쪽, 어두운 쪽]
  ['#b3814f', '#80552f', '#523419', '#31200f'], ['#bb6f45', '#883f28', '#512314', '#2e130a'], ['#ab9b78', '#776849', '#4a3f2b', '#2b2418'], ['#7f8794', '#50586a', '#30353f', '#1b1e26'], ['#7a628c', '#4b3a5e', '#2f2440', '#1a1325'],
];
const SAY = {
  helloFirst: ['팻말 숫자는 그 줄에 묻힌 칸 수래요. 제일 큰 숫자가 만나는 곳부터 파 볼까요?'],
  number: ['팻말 숫자는 그 줄에 묻힌 칸 수래요. 쪽지를 대 보면서 맞춰 볼까요?'],
  nudge: ['이 쪽지랑 색이 같네요. 쪽지를 눌러서 대 볼까요?'],
  lift: ['조각 위에 올려서 맞는 자리를 찾아볼까요?'],
  liftBlind: ['어느 줄 숫자랑 맞을까요? 이리저리 대 볼까요?'],
  laid: ['딱 들어맞네요! 남은 칸을 파 볼까요?', '오, 그럴듯한데요? 파 볼까요?', '여기 같죠? 저도 그래요. 파 볼까요?'],
  laidBlind: ['여기도 숫자랑 맞네요. 다른 쪽지도 대 볼까요?'],
  laidOver: ['빨간 팻말은 숫자를 넘었대요. 조금 옮겨 볼까요?'],
  laidAll: ['숫자가 다 맞아떨어졌어요! 이대로 파 볼까요?'],
  deep: ['깊은 방이에요! 지워진 팻말이 있네요. 남은 숫자로 풀어 볼까요?'],
  near: ['바로 아래가 깊은 방이래요. 여기부터 잘 파 볼까요?', '바로 아래 깊은 방엔 진짜 유물이 더 잘 나온대요. 얼른 가 볼까요?'],
  noMap: ['보물지도는 다섯 층마다 있는 깊은 방에서 나와요. 찾으면 원정을 떠나 볼까요?'],
  won: ['깊은 방을 열었어요! 더 깊은 방엔 뭐가 있을까요?', '이걸 다 풀다니! 다음 깊은 방도 가 볼까요?'],
  maybe: ['유물일까요, 고물일까요? 더 파 볼까요?', '흙이 잔뜩 묻었네요. 이번엔 진짜일까요?'],
  real: ['오, 이건 진짜 같은데요? 마저 파 볼까요?', '이 느낌은… 진짜예요! 더 파 볼까요?'],
  allJunk: ['몽땅 고물이네요! 진짜는 더 아래에 있을까요?', '셋 다 고물이라니! 한 층 더 내려가 볼까요?'],
  allJunkGlint: ['몽땅 고물이네요! 그래도 흙 속에 반짝이는 게 있어요. 파 볼까요?'],
  junk: ['잠깐, 색이 좀 이상한데요? 더 파 볼까요?', '옛날 사람들도 이런 걸 썼을까요?', '음… 아무리 봐도 옛날 물건 같지가 않은데요?', '설마 아니겠죠? 조금만 더 파 볼까요?'],
  junk4: ['에이, 설마… 하나만 더 파 볼까요?'],
  skip: ['남은 건 다 고물이네요. 그냥 내려가 볼까요?', '더 파도 고물이에요. 삽을 아껴서 내려가 볼까요?'],
  poor: ['삽이 세 자루는 있어야 내려가요. 조금 더 모아 볼까요?'],
  junkEnd: ['진짜는 더 아래에 있나 봐요. 또 찾아볼까요?', '깜빡 속았네요! 진짜는 어디 있을까요?'],
  cross: ['쪽지끼리 겹치네요. 옆으로 옮겨 볼까요?'],
  misfit: ['여긴 안 맞네요. 옆으로 옮겨 볼까요?', '어긋나는 칸이 있어요. 조금 옮겨 볼까요?'],
  off: ['어라, 여긴 아니었네요. 쪽지를 다시 대 볼까요?'],
  lamp: ['등불이 꺼지기 전에 셋 다 찾아볼까요?', '어디가 제일 그럴듯할까요? 등불이 꺼지기 전에 찾아봐요'],
  miss1: ['지렁이네 집이었어요, 미안! 한 번은 더 틀려도 괜찮아요', '그냥 흙이네요. 한 번은 더 틀려도 괜찮아요'],
  miss0: ['돌멩이예요. 이제부턴 확실한 칸만 파 볼까요?'],
  missOut: ['아이고, 셋 다 찾긴 어렵겠어요. 하나라도 더 건져 볼까요?'],
  empty: ['여긴 그냥 흙이네요', '지렁이네 집이었어요. 미안!', '돌멩이예요. 그냥 돌멩이', '흙 냄새만 나요', '음… 옆을 파 볼까요?', '삽 끝이 허전해요'],
  first: ['어, 뭔가 걸렸어요!', '반짝! 유물 조각이에요!'],
  more: ['맞아요, 이쪽이에요!', '계속 이어지네요!', '감이 좋으신데요?'],
  last: ['하나만 더 파면 돼요!', '거의 다 나왔어요!'],
  find: ['오, 이런 게 묻혀 있었네요!', '누가 여기 숨겨 놨을까요?'],
};
// 쪽지 모양을 판의 (px, py) 칸에 대 봤을 때 → cells 덮는 칸 · bad 어긋나는 칸(빈 구덩이나 다른 유물) · miss 모양이 덮지 못한 제 조각. 화면에 드러난 것만 봄
export function tryFit(view, i, [px, py], taken = []) { // taken: 다른 쪽지를 대 둔 칸
  const cells = view.relics[i].sh.map(([a, b]) => (py + b) * view.w + px + a), mine = (v) => Array.isArray(v) && v[0] === i;
  const bad = cells.filter((c) => view.dug[c] != null && !mine(view.dug[c])), cross = cells.filter((c) => taken.includes(c)), miss = Object.keys(view.dug).map(Number).filter((c) => mine(view.dug[c]) && !cells.includes(c));
  return { cells, bad: [...bad, ...cross], cross: cross.length > 0, miss, ok: !bad.length && !miss.length && !cross.length };
}
// 줄마다: got 파낸 조각 수 · plan 거기에 대 둔 쪽지(put)까지 더한 수 → 팻말 숫자와 견줌
export function tally(view, put = []) {
  const got = Object.keys(view.dug).filter((c) => Array.isArray(view.dug[c])).map(Number), plan = [...new Set([...got, ...put])], sum = (L, f, n) => { const a = Array(n).fill(0); for (const c of L) a[f(c)]++; return a; }, row = (c) => Math.floor(c / view.w), col = (c) => c % view.w;
  return { rows: { got: sum(got, row, view.h), plan: sum(plan, row, view.h) }, cols: { got: sum(got, col, view.w), plan: sum(plan, col, view.w) } };
}
const flag = (key) => [() => { try { return !!localStorage.getItem(key); } catch { return false; } }, () => { try { localStorage.setItem(key, '1'); } catch { /* 저장을 막아 둔 브라우저 */ } }], [learned, learn] = flag('ai-farm-dig-lay'), [tripped, tripOnce] = flag('ai-farm-dig-trip'), [solved, solve] = flag('ai-farm-dig-solved'); // 쪽지를 한 번이라도 대 봤는지 · 세 유물짜리 판을 한 번이라도 다 찾았는지
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// 흙 바탕 한 장: 큰 얼룩 → 알갱이 → 돌멩이 순으로 겹쳐 칠함
function soil(w, h, dpr, [lit, dark], seed, deep) {
  const cv = canvas(w * dpr, h * dpr), c = cv.getContext('2d'), R = rng(seed); c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, w * 0.4, h); g.addColorStop(0, lit); g.addColorStop(1, dark); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 70; k++) { const x = R() * w, y = R() * h, r = 24 + R() * 74, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, R() < 0.5 ? 'rgba(255,222,170,.10)' : 'rgba(30,14,4,.13)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let k = 0; k < w * h / 60; k++) { const r = 0.5 + R() * 1.7; c.fillStyle = R() < 0.55 ? `rgba(34,16,5,${0.12 + R() * 0.24})` : `rgba(255,226,180,${0.08 + R() * 0.2})`; c.beginPath(); c.ellipse(R() * w, R() * h, r * 1.3, r, R() * 3, 0, TAU); c.fill(); }
  for (let k = 0; k < (deep ? 90 : 46); k++) { // 돌멩이: 그늘 · 몸 · 윗빛
    const x = R() * w, y = R() * h, r = 2 + R() * (deep ? 4 : 6.5), a = R() * 3;
    c.fillStyle = 'rgba(20,9,2,.38)'; c.beginPath(); c.ellipse(x + 1, y + r * 0.5, r * 1.15, r * 0.8, a, 0, TAU); c.fill();
    c.fillStyle = deep ? '#6d5d4b' : ['#a99a86', '#8f8271', '#bdae97'][Math.floor(R() * 3)]; c.beginPath(); c.ellipse(x, y, r, r * 0.72, a, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.28, r * 0.45, r * 0.22, a, 0, TAU); c.fill();
  }
  if (!deep) for (let k = 0; k < 9; k++) { let x = R() * w, y = R() * h, a = R() * TAU; c.strokeStyle = 'rgba(40,20,8,.30)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 6; q++) { a += (R() - 0.5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; c.lineTo(x, y); } c.stroke(); } // 실금
  return cv;
}
// 판 자리의 가장자리: 네모에 가까운 울퉁불퉁한 동그라미 (이웃 구덩이와 저절로 이어짐)
function hole(c, x, y, seed, grow = 1) {
  const R = rng(seed * 7919 + 13), n = 16, cx = x + C / 2, cy = y + C / 2, P = [];
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU, q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.62, r = C * 0.5 * grow / q * (0.96 + R() * 0.1); P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  c.moveTo((P[0][0] + P[n - 1][0]) / 2, (P[0][1] + P[n - 1][1]) / 2);
  for (let k = 0; k < n; k++) { const q = P[(k + 1) % n]; c.quadraticCurveTo(P[k][0], P[k][1], (P[k][0] + q[0]) / 2, (P[k][1] + q[1]) / 2); }
}
const DUST = 0.8, MUCK = [0.5, 0.18], CLEAN = 3; // 조각에 덮인 흙먼지 · 덕지덕지 묻은 흙이 가리는 넓이(처음 · CLEAN 조각째부터) → 눈여겨보면 가려낼 수 있을 만큼만
// 조각에 군데군데 묻은 흙: 조각 넓이의 part 만큼을 가림 (가장자리는 조금 삐져나옴)
function muck(src, N, part, seed) {
  const o = canvas(N, N), c = o.getContext('2d'), R = rng(seed), G = Array.from({ length: 400 }, R); c.drawImage(src, 0, 0); const I = c.getImageData(0, 0, N, N), d = I.data, A = new Uint8Array(N * N), on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && A[y * N + x];
  const noise = (x, y, z) => { x /= z; y /= z; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, g = (a, b) => G[(a % 20) + (b % 20) * 20]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }, H = new Float32Array(N * N), L = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = y * N + x; H[p] = noise(x, y, 11) + noise(x + 40, y + 23, 5) * 0.34; if (d[p * 4 + 3] > 40) { A[p] = 1; L.push(H[p]); } }
  const cut = L.sort((a, b) => b - a)[Math.floor(L.length * part)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = y * N + x, h = H[p] - cut; if (h < 0 || !(A[p] || on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 2, y) || on(x + 2, y) || on(x, y + 2) || on(x, y - 2))) continue;
    const lit = Math.max(0, Math.min(1, 0.5 + (H[p] - (H[Math.max(0, p - N - 1)] || 0)) * 2.6 + (R() - 0.5) * 0.3)), k = h < 0.035 ? 0.62 : 1, q = p * 4; d[q] = (92 + lit * 74) * k; d[q + 1] = (65 + lit * 60) * k; d[q + 2] = (41 + lit * 45) * k; d[q + 3] = 255;
  }
  c.putImageData(I, 0, 0); return o;
}
// 그림의 밝고 어두운 결만 남기고 흙빛으로 덮음 (그림마다 밝기를 고르게 맞춤)
function dusty(d) {
  const lum = (p) => d[p] * 0.3 + d[p + 1] * 0.59 + d[p + 2] * 0.11, o = new Uint8ClampedArray(d), R = rng(7); let n = 0, m = 0, q = 0;
  for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 40) { const l = lum(p); n++; m += l; q += l * l; } m /= n; const sd = Math.sqrt(q / n - m * m) || 1;
  for (let p = 0; p < d.length; p += 4) { if (!d[p + 3]) continue; const l = Math.max(0, Math.min(1, 0.52 + (lum(p) - m) / sd * 0.2 + (R() - 0.5) * 0.1)); [58 + l * 150, 38 + l * 122, 22 + l * 84].forEach((e, z) => { o[p + z] = d[p + z] * (1 - DUST) + e * DUST; }); }
  return o;
}
// 유물 그림을 무게가 같은 다섯 조각으로 쪼갬 (긴 쪽을 따라 들쭉날쭉 끊음) → [{ cv, soil 흙 조금 · mire 흙 많이 묻은 모습, x, y, w, h }] 원래 그림 안의 자리
function shatter(img, seed = 1) {
  const N = img.naturalWidth, cv = canvas(N, N), c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, N, N);
  const D = c.getImageData(0, 0, N, N), E = dusty(D.data), px = []; let mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (D.data[(y * N + x) * 4 + 3] > 40) { px.push([x, y]); mx += x; my += y; }
  mx /= px.length; my /= px.length; for (const [x, y] of px) { xx += (x - mx) ** 2; yy += (y - my) ** 2; xy += (x - mx) * (y - my); }
  const a = 0.5 * Math.atan2(2 * xy, xx - yy), ux = Math.cos(a), uy = Math.sin(a), along = (x, y) => (x - mx) * ux + (y - my) * uy + 2.6 * Math.sin(((y - my) * ux - (x - mx) * uy) * 0.2) + 0.9 * Math.sin(((y - my) * ux - (x - mx) * uy) * 0.63);
  const v = px.map(([x, y]) => along(x, y)).sort((m, n) => m - n), cut = [1, 2, 3, 4].map((k) => v[Math.floor(v.length * k / RELIC_PIECES)]);
  return Array.from({ length: RELIC_PIECES }, (_, k) => {
    const o = canvas(N, N), q = o.getContext('2d'), I = q.createImageData(N, N), o2 = canvas(N, N), q2 = o2.getContext('2d'), I2 = q2.createImageData(N, N); let x0 = N, y0 = N, x1 = 0, y1 = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = along(x, y); if ((k && s < cut[k - 1]) || (k < 4 && s >= cut[k])) continue; const p = (y * N + x) * 4; if (!D.data[p + 3]) continue; for (let z = 0; z < 4; z++) { I.data[p + z] = D.data[p + z]; I2.data[p + z] = E[p + z]; } if (D.data[p + 3] > 40) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    q.putImageData(I, 0, 0); q2.putImageData(I2, 0, 0); return { cv: o, soil: muck(o2, N, MUCK[1], seed + k), mire: muck(o2, N, MUCK[0], seed + k), x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, N };
  });
}
const SHOVEL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 64 64"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M57,6 L27,41" stroke="#1d1a17" stroke-width="8.4"/><path d="M57,6 L27,41" stroke="#c98f52" stroke-width="4"/><path d="M52,2 L62,11" stroke="#1d1a17" stroke-width="8"/><path d="M52,2 L62,11" stroke="#a86f38" stroke-width="3.8"/><path d="M34,43 L23,33 Q10,38 4,60 Q26,56 34,43 Z" fill="#c3ced8" stroke="#1d1a17" stroke-width="3.2"/><path d="M22,39 Q14,44 11,52" stroke="#f4f9ff" stroke-width="2.6"/></g></svg>')}`;

export function createDigBoard({ act, getState, sfx, iconize, fmtCost, openBook, mapArt, stages, trip, onClose = () => {} }) {
  const el = Object.assign(document.createElement('div'), { id: 'dig-board', hidden: true }); document.body.appendChild(el);
  const shovel = Object.assign(new Image(), { src: SHOVEL }), pics = new Map(), shards = new Map();
  let cv, ctx, dpr = 1, W = 0, H = 0, view = null, top = null, deep = null, layer = null, raf = 0, hover = null, mouse = null, busy = false, turn = 0, card = null, lastSay = '';
  let air = 0, mapSrc = ''; const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches; // 뭉치로 날아가는 중인 지도 수 · 지도 그림
  let held = null, beckon = null, drag = null, glide = null, shakeAt = 0, putAt = 0, laidFor = '', dim = 0, overAt = 0; const laid = new Map(); // 손에 든 쪽지 · 눌러 보라고 까딱이는 쪽지 · 판에 대 둔 쪽지(번호 → 칸)
  const clods = [], swings = [], pops = new Map(), flying = []; // 튀는 흙 · 삽질 · 막 드러난 칸 · 모여드는 조각
  const site = () => getState()?.dig?.site, $q = (s) => el.querySelector(s);
  const faceOf = (r) => (r.junk ? `junk-${r.id}` : r.id), ready = (r) => { pic(r.id); if (JUNK[r.id]) pic(`junk-${r.id}`); }; // 고물 그림은 늘 함께 받아 둠 (받는 것만 보고 알아채지 못하게)
  const pic = (id) => { if (!pics.has(id)) { const im = new Image(); im.onload = () => { try { shards.set(id, shatter(im, [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7))); } catch { /* 그림이 없으면 조각 대신 빛만 */ } layer = null; draw(); }; im.src = id.startsWith('junk-') ? junkImg(id.slice(5)) : relicImg(id); pics.set(id, im); } return pics.get(id); };
  const say = (kind) => { const L = Array.isArray(kind) ? kind : SAY[kind], rest = L.filter((x) => x !== lastSay), s = rest[Math.floor(Math.random() * rest.length)] || L[0]; lastSay = s; const b = $q('.db-say p'); if (!b) return; b.textContent = t(s); b.parentNode.classList.remove('pop'); void b.offsetWidth; b.parentNode.classList.add('pop'); };

  function open() {
    if (!site()) return; view = structuredClone(site()); el.hidden = false; busy = false; held = beckon = drag = glide = null; air = 0; sfx.sync?.();
    const key = view.depth + view.relics.map((r) => r.id).join(); if (laidFor !== key) { laid.clear(); laidFor = key; } sweep();
    const near = view.relics.map((r, k) => [r.hit, k]).filter(([n, k]) => n && n < RELIC_PIECES && !laid.has(k)).sort((a, b) => b[0] - a[0])[0], hint = near && view.shovel && (view.first || !learned()); if (hint) beckon = near[1];
    build(); say(view.clear ? doneSay() : !view.shovel ? ['삽을 다 썼어요. 일하는 동안 또 모아 둘게요'] : hint ? 'nudge' : view.first ? 'helloFirst' : enter()); if (view.over && !view.clear) say(overSay());
    dim = dusk(); overAt = 0; sfx.paper?.(); loop();
  }
  function close() { if (el.hidden) return; el.hidden = true; el.innerHTML = ''; cancelAnimationFrame(raf); raf = 0; turn++; card = null; clods.length = swings.length = flying.length = 0; pops.clear(); held = beckon = drag = null; onClose(); }
  // 등불이 줄수록 어두워지는 만큼 (열 번 남을 때부터)
  const dusk = () => (view.cap == null || view.clear ? 0 : view.over ? 0.66 : 0.4 * Math.max(0, 1 - view.digs / 9));
  const sure = (r) => r.junk && (r.hit >= 3 || view.skip); // 고물인 게 티가 나는 때: 세 조각째부터 (남은 게 다 고물이면 바로). 그 전에는 말도 숫자도 유물과 똑같이
  const caked = (r) => !view.first && r.hit < CLEAN && !sure(r); // 아직 흙이 많이 묻은 유물(이나 고물)
  const spare = () => view.digs - view.relics.reduce((s, r) => s + (sure(r) ? 0 : RELIC_PIECES - r.hit), 0); // 더 틀려도 되는 횟수
  const taken = (but) => [...laid].filter(([k]) => k !== but).flatMap(([k, p]) => tryFit(view, k, p).cells);
  const enter = () => (view.deep ? 'deep' : !solved() ? 'number' : view.depth % view.every === view.every - 1 ? 'near' : 'lamp'); // 새 층에 들어설 때
  const overSay = () => { if (view.deep) return ['아깝다! 깊은 방은 다섯 층 아래에 또 있대요. 다시 가 볼까요?']; const near = Math.max(...view.relics.filter((r) => r.hit < RELIC_PIECES).map((r) => r.hit)); return [near === RELIC_PIECES - 1 ? '으아, 한 칸만 더 팠으면! 아래층에서 다시 찾아볼까요?' : near ? '아깝다, 거의 다 왔는데! 아래층에서 다시 찾아볼까요?' : '바로 저기 있었네요! 아래층에서 다시 찾아볼까요?']; };
  const doneSay = () => (view.won && !view.left ? 'won' : view.clear && view.relics.every((r) => r.junk) ? view.left && !view.over ? 'allJunkGlint' : 'allJunk' : view.over ? ['셋 다 찾고 불빛까지 알뜰히 썼네요! 한 층 더 내려가 볼까요?'] : view.first ? ['찾았다! 아래층엔 셋이 묻혀 있대요. 내려가 볼까요?'] : view.left ? ['셋 다 찾았어요! 흙 속에 반짝이는 게 보여요. 남은 불빛으로 파 볼까요?'] : ['이 층은 다 팠어요. 한 층 더 내려가 볼까요?']);
  const note = (r, k) => { // 쪽지: 묻힌 모양 그대로
    const w = Math.max(...r.sh.map((c) => c[0])) + 1, h = Math.max(...r.sh.map((c) => c[1])) + 1, got = r.hit >= RELIC_PIECES, known = got || (getState().dig.got?.[r.id] || 0) >= RELIC_PIECES;
    return `<div class="db-note${got && r.junk ? ' got junk' : got ? ' got' : held === k ? ' held' : laid.has(k) ? ' laid' : beckon === k ? ' beckon' : ''}" ${got || view.over ? '' : `data-db-note="${k}" title="${t('흙판에 대 보기')}"`} style="--c:${TINT[k]};--r:${[-1.6, 1.2, -0.7][k]}deg"><b>${got && r.junk ? t(JUNK[r.id].name) : known ? t(RELIC[r.id].name) : '？？？'}</b>
      <div class="db-shape" style="grid-template-columns:repeat(${w},17px);grid-template-rows:repeat(${h},17px)">${r.sh.map(([x, y]) => `<i style="grid-area:${y + 1}/${x + 1}"></i>`).join('')}</div>
      <img src="${got && r.junk ? junkImg(r.id) : relicImg(r.id)}" alt="" class="${known ? '' : 'dim'}"><span class="db-pips">${Array.from({ length: RELIC_PIECES }, (_, q) => `<i class="${q < r.hit ? 'on' : ''}"></i>`).join('')}</span>${got ? `<em>${t(r.junk ? '고물!' : '찾음!')}</em>` : ''}</div>`;
  };
  function build() { // keep-scroll-ok: 스크롤 없는 화면
    W = view.w * C + M * 2; H = view.h * C + M * 2; dpr = Math.min(2, devicePixelRatio || 1);
    el.innerHTML = `<div class="db-stage" role="dialog" aria-modal="true" style="--bw:${W};--bh:${H};--max:${view.w * 123}px">
      <div class="db-top"><div class="db-lamp" title="${t('이 층에서 더 팔 수 있는 횟수')}" hidden><img src="/assets/props/dig-lantern.webp" alt=""><b></b><small>${t('번 남음')}</small><em></em></div><span class="db-floor"><b></b><i class="db-way"></i></span><div class="db-prize" hidden><img src="/assets/sprites/treasure-map.svg" alt=""><span></span></div><button class="db-x" data-db-close title="${t('닫기 (Esc)')}">×</button></div>
      <div class="db-mid"><div class="db-notes"></div><div class="db-pit"><canvas width="${W * dpr}" height="${H * dpr}"></canvas><div class="db-fx"></div></div></div>
      <div class="db-bottom"><div class="db-say"><img src="/assets/portraits/farmer.webp" alt=""><p></p></div><div class="db-shovel"><img src="${SHOVEL}" alt=""><b></b><small></small></div><button class="db-maps" data-db-trip hidden><span class="db-pile"></span><span><b></b><small></small></span></button><div class="db-btns"><button class="pbtn alt" data-db-book>${t('유물 도감')}</button><button class="pbtn db-down" data-db-down hidden>⛏️ ${t('한 층 더 내려가기')}</button></div></div></div><div class="db-hold" hidden></div>`;
    cv = $q('canvas'); ctx = cv.getContext('2d'); view.relics.forEach(ready);
    cv.addEventListener('pointermove', (e) => { if (held != null) return; mouse = at(e); hover = cellAt(mouse); if (view.over) hover = null; cv.style.cursor = hover != null && view.shovel ? 'none' : 'default'; draw(); });
    cv.addEventListener('pointerleave', () => { if (held != null) return; mouse = hover = null; draw(); });
    cv.addEventListener('pointerdown', (e) => { mouse = at(e); const c = cellAt(mouse); if (card) return card.close(); if (held != null) return lay(); if (c != null) dig(c); });
    paintSoil(); refresh();
  }
  function paintSoil() { const p = SOIL[(view.depth - 1) % SOIL.length], w = view.w * C, h = view.h * C; top = soil(w, h, dpr, [p[0], p[1]], view.depth * 101 + 7, false); deep = soil(w, h, dpr, [p[2], p[3]], view.depth * 131 + 3, true); layer = null; }
  function maps() { // 오른쪽 아래 지도 뭉치: 몇 장인지 · 누르면 야영지로
    const w = trip.of(), n = Math.max(0, w.n - air), bag = $q('.db-maps'), ok = w.going || w.chief || n > 0, pile = Math.min(3, Math.max(1, n)); bag.hidden = !!view.first && !ok; bag.classList.toggle('none', !ok); bag.classList.toggle('beckon', ok && !w.going && !tripped());
    if (bag.dataset.n !== String(pile)) { bag.dataset.n = pile; bag.querySelector('.db-pile').innerHTML = `<img src="${mapSrc ||= mapArt()}" alt="">`.repeat(pile); } // keep-scroll-ok: 스크롤 없는 그림
    bag.querySelector('b').textContent = w.chief && !n ? t('촌장의 낡은 지도') : `${t('보물지도')} ×${n}`; bag.querySelector('small').textContent = w.going ? t('원정 이어 가기') : ok ? t('원정 떠나기') : t('깊은 방에서 찾아요');
  }
  function refresh() { // 삽 수·쪽지·단추 (판은 삽이 꽂힐 때 따로)
    if (el.hidden || !view) return; const s = site(); if (!s) return close();
    if (!swings.length && !busy && s.depth === view.depth) { view.shovel = s.shovel; }
    $q('.db-floor b').textContent = view.deep ? t('깊은 방 · 지하 {n}층', { n: view.depth }) : t('지하 {n}층', { n: view.depth }); el.classList.toggle('deep', !!view.deep);
    const way = $q('.db-way'), step = (view.depth - 1) % (view.every || 5), dots = view.deep || view.first ? '' : `${Array.from({ length: (view.every || 5) - 1 }, (_, k) => `<u class="${k <= step ? 'on' : ''}"></u>`).join('')}<img src="/assets/sprites/treasure-map.svg" alt="">`; if (way.dataset.h !== dots) { way.dataset.h = dots; way.innerHTML = dots; way.title = dots ? t('깊은 방까지 {n}층', { n: view.every - 1 - step }) : ''; }
    const prize = $q('.db-prize'), wins = getState().dig.site?.wins || 0; prize.hidden = !(view.deep || wins); prize.className = `db-prize${view.deep ? view.won ? ' won' : view.over ? ' lost' : ' open' : ''}`; prize.querySelector('span').textContent = view.deep ? view.won ? t('보물지도를 찾았어요!') : view.over ? t('다음 깊은 방에서 만나요') : t('셋 다 찾으면 보물지도') : t('깊은 방 {n}번 열었어요', { n: wins }); $q('.db-shovel b').textContent = view.shovel;
    const left = getState().dig.left; $q('.db-shovel small').textContent = left == null ? '' : t('일하면 {m}분 뒤 하나 더', { m: Math.max(1, Math.ceil(left / 60)) });
    const html = view.relics.map(note).join(''), box = $q('.db-notes'); if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; } // keep-scroll-ok: 스크롤 없는 쪽지
    const go = $q('[data-db-down]'), lb = view.skip ? `<img class="db-sh" src="${SHOVEL}" alt=""> ${t('삽 {n}자루로 내려가기', { n: view.skip })}` : `⛏️ ${t('한 층 더 내려가기')}`; go.hidden = !(view.clear || view.over || view.skip) || busy; go.classList.toggle('poor', view.skip > view.shovel); if (go.dataset.h !== lb) { go.dataset.h = lb; go.innerHTML = lb; }
    if (!swings.some((s) => !s.hit)) maps();
    const lamp = $q('.db-lamp'), num = lamp.querySelector('b'); lamp.hidden = view.cap == null; const room = spare(); lamp.classList.toggle('low', room <= 0 && !view.over && !view.clear); lamp.querySelector('em').textContent = view.over || view.clear || view.skip || view.cap == null || room < 0 ? '' : room ? t('{n}번은 틀려도 괜찮아요', { n: room }) : t('이제 틀리면 안 돼요'); lamp.classList.toggle('out', !!view.over);
    if (num.textContent !== String(view.digs)) { const tick = num.textContent !== ''; num.textContent = view.digs; if (tick) { lamp.classList.remove('tick'); void lamp.offsetWidth; lamp.classList.add('tick'); } }
  }
  const at = (e) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
  const cellAt = ([x, y]) => { const i = Math.floor((x - M) / C), j = Math.floor((y - M) / C); return i < 0 || j < 0 || i >= view.w || j >= view.h || view.dug[j * view.w + i] != null ? null : j * view.w + i; };
  const mid = (c) => [M + (c % view.w + 0.5) * C, M + (Math.floor(c / view.w) + 0.5) * C];

  // 쪽지를 집어 흙판에 대 보기: 끌어다 놓아도 되고, 눌러 집은 뒤 판을 눌러도 됨. 맞으면 그 자리에 옅게 남아 어디를 팔지 보여 줌
  const board = ([x, y]) => x > 0 && y > 0 && x < W && y < H;
  const snap = (k) => { const { sh } = view.relics[k], w = Math.max(...sh.map((c) => c[0])) + 1, h = Math.max(...sh.map((c) => c[1])) + 1, put = (v, n, N) => Math.max(0, Math.min(N - n, Math.round((v - M) / C - n / 2))); return [put(mouse[0], w, view.w), put(mouse[1], h, view.h)]; };
  function carry(e) { // 판 밖에서는 모양이 손끝을 따라다님
    const d = $q('.db-hold'); if (!d) return; const on = held != null && !(mouse && board(mouse)); d.hidden = !on; if (!on) return;
    if (d.dataset.k !== String(held)) { const { sh } = view.relics[held], w = Math.max(...sh.map((c) => c[0])) + 1, h = Math.max(...sh.map((c) => c[1])) + 1, z = cv.getBoundingClientRect().width / W * C; d.dataset.k = held; d.style.cssText = `--c:${TINT[held]};grid-template-columns:repeat(${w},${z * 0.84}px);grid-template-rows:repeat(${h},${z * 0.84}px);gap:${z * 0.16}px`; d.innerHTML = sh.map(([x, y]) => `<i style="grid-area:${y + 1}/${x + 1}"></i>`).join(''); }
    d.style.left = `${e.clientX}px`; d.style.top = `${e.clientY}px`;
  }
  function lift(k, e) { if (held === k) return drop(); laid.delete(k); held = k; beckon = null; glide = null; hover = null; drag = [e.clientX, e.clientY, false]; mouse = at(e); cv.style.cursor = 'grabbing'; sfx.paper?.(); say(view.relics[k].hit ? 'lift' : 'liftBlind'); refresh(); carry(e); draw(); }
  function drop() { held = drag = glide = null; putAt = performance.now(); cv.style.cursor = 'default'; carry(); refresh(); draw(); }
  function lay() {
    const k = held, p = snap(k), f = tryFit(view, k, p, taken(k)); drag = null; if (!f.ok) { shakeAt = performance.now(); sfx.tok?.(); say(f.cross ? 'cross' : 'misfit'); return loop(); }
    laid.set(k, p); learn(); sfx.tap?.(); const T = tally(view, taken()), over = T.rows.plan.some((n, j) => view.rows[j] != null && n > view.rows[j]) || T.cols.plan.some((n, i) => view.cols[i] != null && n > view.cols[i]), meet = (n, want) => want == null || n === want, all = !over && view.relics.length > 1 && view.relics.every((r, i) => laid.has(i) || r.hit >= RELIC_PIECES) && T.rows.plan.every((n, j) => meet(n, view.rows[j])) && T.cols.plan.every((n, i) => meet(n, view.cols[i]));
    say(over ? 'laidOver' : all ? 'laidAll' : view.relics[k].hit ? 'laid' : 'laidBlind'); drop();
  }
  function sweep() { let off = false; for (const [k, p] of laid) if (view.relics[k].hit >= RELIC_PIECES) laid.delete(k); else if (!tryFit(view, k, p).ok) { laid.delete(k); off = true; } return off; } // 파 보니 어긋난 쪽지는 거둠
  function link(c, i) { // 드러난 조각에서 제 쪽지로 빛 한 톨: 어느 쪽지의 조각인지
    const pip = $q('.db-notes')?.children[i]?.querySelector('.db-pips').children[view.relics[i].hit - 1]; if (!pip) return;
    const a = cv.getBoundingClientRect(), b = pip.getBoundingClientRect(), [x, y] = mid(c), p = [a.left + x / W * a.width, a.top + y / H * a.height], q = [b.left + b.width / 2, b.top + b.height / 2], to = (u, up, z) => `translate(${p[0] + (q[0] - p[0]) * u}px, ${p[1] + (q[1] - p[1]) * u - up}px) scale(${z})`;
    const d = document.createElement('i'); d.className = 'db-mote'; d.style.setProperty('--c', TINT[i]); el.appendChild(d);
    d.animate([{ transform: to(0, 0, 0.4) }, { transform: to(0.12, 34, 1.5), offset: 0.25 }, { transform: to(0.6, 40, 1.2), offset: 0.7 }, { transform: to(1, 0, 0.7) }], { duration: 560, easing: 'ease-in' }).onfinish = () => { d.remove(); const n = $q('.db-notes')?.children[i]; if (!n || held === i) return; n.classList.remove('hop'); void n.offsetWidth; n.classList.add('hop'); };
  }

  async function dig(c) {
    if (busy || swings.some((s) => s.c === c)) return;
    if (view.over) return say(view.clear ? doneSay() : overSay());
    if (view.digs != null && view.digs - swings.filter((s) => !s.hit).length < 1) return;
    if (view.shovel - swings.filter((s) => !s.hit).length < 1) { say(['삽을 다 썼어요. 일하는 동안 또 모아 둘게요']); const b = $q('.db-shovel'); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx.tok?.(); return; }
    const me = turn, sw = { c, t0: performance.now(), hit: false }; swings.push(sw); loop();
    const [r] = await Promise.all([act({ type: 'pickCell', cell: c }), wait(150)]);
    if (me !== turn) return;
    sw.hit = true; sw.t1 = performance.now(); setTimeout(() => { swings.splice(swings.indexOf(sw), 1); }, 190);
    if (!r?.ok) return;
    const now = r.state.dig.site, was = view.relics.map(caked); view = { ...structuredClone(now), relics: now.relics }; layer = null; pops.set(c, performance.now()); hover = mouse && cellAt(mouse);
    const off = sweep(), show = r.at != null && !r.whole && !laid.has(r.at) && (view.first || !learned()); if (show) beckon = r.at; if (beckon != null && view.relics[beckon].hit >= RELIC_PIECES) beckon = null;
    sfx.dig?.(); burst(c); air += (r.map ? 1 : 0) + (r.prize ? 1 : 0); refresh();
    view.relics.forEach((q, i) => { if (!was[i] || caked(q)) return; for (const [cell, v] of Object.entries(view.dug)) if (Array.isArray(v) && v[0] === i) { pops.set(+cell, performance.now()); crumbs(...mid(+cell), 46, 40, 9); } }); // 묻은 흙이 부스러져 떨어짐
    if (r.at != null) { sfx.glint?.(); link(c, r.at); const n = r.piece, doubt = !view.first && getState().dig.junk; if (!r.whole) say(off ? 'off' : sure(view.relics[r.at]) ? n === 1 ? 'skip' : n === RELIC_PIECES - 1 ? 'junk4' : 'junk' : show ? 'nudge' : n === 1 ? doubt ? 'maybe' : 'first' : n === 3 && doubt ? 'real' : n === RELIC_PIECES - 1 ? 'last' : 'more'); }
    else if (off) say('off');
    else if (!r.find && !r.map && !r.stone && (view.first || view.clear)) say('empty');
    if (r.find === 'antique') { float(c, iconize(`🏺 ${gainOf(r)}`)); sfx.coins?.(4); say('find'); }
    if (r.stone) { float(c, `💎 ${t('강화 원석')} +${r.stone}`); sfx.glint?.(); if (r.at == null) say('find'); }
    if (r.map) { setTimeout(() => { if (me === turn) { float(c, `🗺️ ${t('보물지도')} ${'★'.repeat(r.mapStar)}`, 'big'); sfx.paper?.(); say(['세상에, 보물지도예요! 이걸로 원정을 떠날 수 있겠어요']); setTimeout(() => { if (me !== turn) return; const b = cv.getBoundingClientRect(), [x, y] = mid(c); tuck(b.left + x / W * b.width, b.top + y / H * b.height, 58); }, 900); } }, r.whole ? 0 : 260); }
    if (r.at == null && !view.first && !view.clear && !view.over && !r.map) { const n = spare(); say(n === 1 ? 'miss1' : n === 0 ? 'miss0' : n === -1 ? 'missOut' : off ? 'off' : 'empty'); }
    if (r.clear && !view.first) solve();
    if (r.whole) await assemble(r, me);
    if (me === turn && r.prize) await reward(r.prize, me);
    if (me === turn && r.over && !r.clear) return lightsOut(me);
    if (me === turn && r.clear && !busy) { refresh(); if (!r.prize && (r.whole || !view.left || r.over)) say(doneSay()); }
  }
  // 찾은 지도가 오른쪽 아래 지도 뭉치로 날아가 쌓임 (닿을 때 수가 오름)
  async function tuck(x, y, size) {
    const me = turn, b = $q('.db-pile').getBoundingClientRect(), d = Object.assign(new Image(), { src: mapSrc ||= mapArt(), className: 'db-tuck' }), X = b.left + b.width / 2, Y = b.top + b.height / 2, k = b.width / size, up = Math.min(y, Y) - 90; d.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`; el.appendChild(d);
    await d.animate([{ transform: 'none' }, { transform: `translate(${(X - x) * 0.45}px, ${up - y}px) rotate(-14deg) scale(${(1 + k) / 2 + 0.1})`, offset: 0.5 }, { transform: `translate(${X - x}px, ${Y - y}px) rotate(6deg) scale(${k})` }], { duration: calm() ? 1 : 780, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).finished.catch(() => null);
    d.remove(); if (me !== turn) return; air = Math.max(0, air - 1); refresh(); const bag = $q('.db-maps'); bag.classList.remove('got'); void bag.offsetWidth; bag.classList.add('got');
  }
  function depart(map) { tripOnce(); close(); trip.go(map); } // 야영지로 (map 이 있으면 바로 그 지도를 펼쳐서)
  // 깊은 방을 연 상: 보물지도 카드 — 이 지도로 떠나거나 더 파거나
  async function reward({ star, theme }, me) {
    busy = true; refresh(); await wait(260); if (me !== turn) return; const E = stages[theme], w = trip.of(), d = document.createElement('div'); let go = false; d.className = 'db-card prize';
    d.innerHTML = `<i class="db-rays"></i><img src="${mapSrc ||= mapArt()}" alt=""><span class="db-tag">✨ ${t('깊은 방을 열었어요!')}</span><b>${t('고대 보물지도')} ${'★'.repeat(star)}</b>${E ? `<span class="db-gain">${E.emoji} ${t(E.name)}</span>` : ''}<div class="db-acts">${w.going ? '' : `<button class="pbtn" data-db-go>${t(w.guide ? '원정 떠나기' : '이 지도로 떠나기')}</button>`}<button class="pbtn alt">${t('더 파기')}</button></div>`;
    $q('.db-fx').appendChild(d); sfx.paper?.(); setTimeout(() => me === turn && sfx.tada?.(), 380);
    await new Promise((ok) => { function done() { if (!card) return; card = null; const b = d.querySelector('img').getBoundingClientRect(); d.classList.add('out'); setTimeout(() => d.remove(), 320); if (!go) tuck(b.left + b.width / 2, b.top + b.height / 2, b.width); ok(); } card = { close: done }; d.addEventListener('click', (e) => { go = !!e.target.closest('[data-db-go]'); done(); }); });
    if (me !== turn) return; busy = false; if (go) return depart({ star, theme }); refresh(); say('won'); draw();
  }
  // 등불이 꺼짐: 어두워진 뒤 놓친 유물이 어디 있었는지 드러남
  async function lightsOut(me) {
    busy = true; if (held != null) drop(); laid.clear(); refresh(); await wait(420); if (me !== turn) return;
    sfx.whoosh?.(); loop(); await wait(620); if (me !== turn) return;
    overAt = performance.now(); sfx.glint?.(); say(overSay()); loop(); await wait(900); if (me !== turn) return; busy = false; hover = null; refresh(); draw();
  }
  const gainOf = (r) => `${{ coins: '🪙', sun: '☀️', water: '💧', fert: '🧪' }[r.kind]}+${fmtCost(r.n)}`;
  function float(c, html, cls = '') { const [x, y] = mid(c), d = document.createElement('div'); d.className = `db-float ${cls}`; d.innerHTML = html; d.style.left = `${x / W * 100}%`; d.style.top = `${y / H * 100}%`; $q('.db-fx')?.appendChild(d); setTimeout(() => d.remove(), 1700); }
  function burst(c) { // 파낸 흙이 튐
    const [x, y] = mid(c), p = SOIL[(view.depth - 1) % SOIL.length];
    for (let k = 0; k < 20; k++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, v = 120 + Math.random() * 230; clods.push({ x: x + (Math.random() - 0.5) * 34, y: y + (Math.random() - 0.5) * 24, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 5.5, f: p[k % 3], t0: performance.now(), life: 480 + Math.random() * 260, s: Math.random() * 9 }); }
  }
  function shed() { // 맞춘 조각에서 흙이 털려 떨어짐
    const now = performance.now(); for (const f of flying) { f.t1 = now; crumbs(f.tx, f.ty, f.s.w * f.tz, f.s.h * f.tz, 7); }
  }
  function crumbs(x, y, w, h, n) { // 부스러지는 흙
    const now = performance.now(); for (let k = 0; k < n; k++) clods.push({ x: x + (Math.random() - 0.5) * w, y: y + (Math.random() - 0.5) * h, vx: (Math.random() - 0.5) * 130, vy: -30 - Math.random() * 110, r: 1.6 + Math.random() * 3.4, f: ['#8a6238', '#a67c4c', '#6d4a28'][k % 3], t0: now + Math.random() * 120, life: 480 + Math.random() * 260, s: Math.random() * 9 });
  }
  // 다섯 조각이 구덩이에서 떠올라 하나로 맞춰지고, 흙이 털려 제 색이 드러난 뒤 카드가 뜸
  async function assemble(r, me) {
    busy = true; say(['다 나왔어요! 맞춰 볼게요']); const i = r.at, id = r.junk || r.relic, P = shards.get(r.junk ? `junk-${id}` : id), Z = 1.7, cx = W / 2, cy = H / 2, from = Object.entries(view.dug).filter(([, v]) => Array.isArray(v) && v[0] === i);
    await wait(260); if (me !== turn) return;
    if (P) for (const [c, [, k]] of from) { const s = P[k], [x, y] = mid(+c); flying.push({ s, x, y, tx: cx + (s.x + s.w / 2 - s.N / 2) * Z, ty: cy + (s.y + s.h / 2 - s.N / 2) * Z, z: Math.min(58 / s.w, 58 / s.h), tz: Z, t0: performance.now() + k * 70 }); }
    layer = null; sfx.whoosh?.(); loop(); await wait(860); if (me !== turn) return;
    if (P) { shed(); loop(); await wait(520); if (me !== turn) return; }
    const R = RELIC[id], old = r.gilt || r.antique, stand = r.stand ? `<small>🏛️ ${t('받침대에 올려 꾸미기 보관함에 넣었어요')}</small>` : '';
    const body = r.junk ? `<span class="db-tag">${t('유물인 줄 알았는데…')}</span><b>${t(JUNK[id].name)}</b>${r.junkNew ? '' : `<span class="db-gain">${iconize(gainOf(r))}</span>`}<small>${t(JUNK[id].story)}</small>`
      : r.done ? `<span class="db-tag">✨ ${t('복원!')}</span><b>${t(R.name)}</b><span class="db-gain">${iconize(fxText(R))}</span><small>${t(R.story)}</small>${stand}`
      : r.gilt ? `<span class="db-tag">✨ ${t(r.giltDone ? '금빛 복원!' : '금빛 조각')}</span><b>${t(R.name)}</b>${r.giltDone ? `<span class="db-gain">${iconize(fxText(R, getState().dig.giltFx || 1.5))}</span>${stand}` : relicPips(r.gk, 'gold')}`
        : `<span class="db-tag">🏺 ${t('골동품')}</span><b>${t(R.name)}</b><span class="db-gain">${iconize(gainOf(r))}</span>`;
    const d = document.createElement('div'); d.className = `db-card${r.junk ? ' plain junk' : old && !r.giltDone ? ' plain' : ''}`; d.innerHTML = `<i class="db-rays"></i><img src="${r.junk ? junkImg(id) : relicImg(id)}" alt="">${body}${r.seasonDone ? `<small>⛏️ ${t('이번 계절 지층의 유물을 모두 찾았어요!')} 🧪+${r.fert}</small>` : ''}`;
    $q('.db-fx').appendChild(d); flying.length = 0; if (r.junk) sfx.boing?.(); else sfx.tada?.(); refresh(); $q('.db-notes').children[i]?.classList.add('stamp');
    await new Promise((ok) => { const T = setTimeout(done, r.done || r.giltDone || r.junk ? 4200 : 2600); function done() { clearTimeout(T); card = null; d.classList.add('out'); setTimeout(() => d.remove(), 320); ok(); } card = { close: done }; d.addEventListener('click', done); });
    if (me !== turn) return; busy = false; layer = null; if (view.skip) say('skip'); else if (r.junk && !r.clear) say('junkEnd'); draw();
  }
  async function down() {
    if (busy) return; if (view.skip > view.shovel) { say('poor'); const b = $q('.db-shovel'); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx.tok?.(); return; }
    busy = true; const was = view.first, me = turn, box = $q('.db-pit'); $q('[data-db-down]').hidden = true; sfx.whoosh?.(); box.classList.add('sink');
    const [r] = await Promise.all([act({ type: 'pickDown' }), wait(460)]); if (me !== turn) return;
    if (r?.ok) { const old = [view.w, view.h].join(); view = structuredClone(r.state.dig.site); view.relics.forEach(ready); pops.clear(); laid.clear(); held = beckon = null; dim = overAt = 0; laidFor = view.depth + view.relics.map((q) => q.id).join(); if (old !== [view.w, view.h].join()) build(); else { paintSoil(); $q('.db-notes').dataset.h = ''; } }
    const pit = $q('.db-pit'); busy = false; refresh(); draw(); pit.classList.remove('sink'); pit.classList.add('rise'); sfx.thud?.(); setTimeout(() => pit.classList.remove('rise'), 520); if (r?.ok) { const k = enter(); say(k !== 'lamp' ? k : [was ? '이번엔 세 장이에요. 등불이 꺼지기 전에 다 찾아볼까요?' : '흙빛이 달라졌어요. 등불이 꺼지기 전에 셋 다 찾아볼까요?']); if (view.deep) sfx.glint?.(); }
  }

  // 흙판 한 장: 파낸 바닥 → 조각 → 구덩이 벽과 그늘 → 윗흙 → 실 (바뀔 때만 다시 그림)
  function compose() {
    const w = view.w * C, h = view.h * C, mk = () => { const o = canvas(w * dpr, h * dpr), c = o.getContext('2d'); c.scale(dpr, dpr); return [o, c]; }, [o, c] = mk(), [cut, q] = mk(), [wall, z] = mk(), dug = Object.entries(view.dug);
    c.drawImage(deep, 0, 0, w, h);
    for (const [cell, v] of dug) if (Array.isArray(v) && !pops.has(+cell)) piece(c, +cell, v, 1, -M);
    q.drawImage(top, 0, 0, w, h); q.globalCompositeOperation = 'destination-out'; q.beginPath(); for (const [cell] of dug) hole(q, (cell % view.w) * C, Math.floor(cell / view.w) * C, +cell + view.depth * 50); q.fill();
    z.drawImage(cut, 0, 0, w, h); z.globalCompositeOperation = 'source-atop'; z.fillStyle = 'rgba(28,12,3,.62)'; z.fillRect(0, 0, w, h);
    if (dug.length) { c.save(); c.shadowColor = 'rgba(10,3,0,.85)'; c.shadowBlur = 20 * dpr; c.shadowOffsetY = 9 * dpr; c.drawImage(wall, 0, 11, w, h); c.restore(); }
    z.globalCompositeOperation = 'source-atop'; z.fillStyle = 'rgba(255,224,170,.62)'; z.fillRect(0, 0, w, h); c.drawImage(wall, 0, -2, w, h);
    c.drawImage(cut, 0, 0, w, h);
    for (const [cell, v] of dug) if (Array.isArray(v)) { // 쪽지와 같은 색 테두리
      c.save(); c.globalAlpha = view.relics[v[0]].hit >= RELIC_PIECES && !busy ? 0.4 : 1; c.beginPath(); hole(c, (cell % view.w) * C, Math.floor(cell / view.w) * C, +cell + view.depth * 50, 0.9); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = 'rgba(38,17,5,.8)'; c.stroke(); c.lineWidth = 5; c.strokeStyle = TINT[v[0]]; c.stroke(); c.restore();
    }
    return o;
  }
  // 드러난 조각 하나 (oy: 판 안 좌표로 그릴 때 -M)
  function piece(c, cell, [i, k], pop, off = 0) {
    const r = view.relics[i], [x, y] = mid(cell).map((v) => v + off), P = shards.get(faceOf(r)), done = r.hit >= RELIC_PIECES;
    const g = c.createRadialGradient(x, y, 2, x, y, 38); g.addColorStop(0, `${TINT[i]}${done ? '55' : 'aa'}`); g.addColorStop(1, `${TINT[i]}00`); c.fillStyle = g; c.fillRect(x - 40, y - 40, 80, 80);
    if (!P || done && !flying.length && !busy) return; if (done && busy && flying.length) return;
    const s = P[k], f = Math.min(58 / s.w, 58 / s.h) * pop; c.save(); c.translate(x, y); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 6; c.shadowOffsetY = 4; c.imageSmoothingQuality = 'high'; c.drawImage(caked(r) ? s.mire : s.soil, s.x - 2, s.y - 2, s.w + 4, s.h + 4, -(s.w + 4) * f / 2, -(s.h + 4) * f / 2, (s.w + 4) * f, (s.h + 4) * f); c.restore();
  }
  function frame() { // 나무틀과 말뚝
    const R = rng(5), beam = (x, y, w, h, flat) => { const g = flat ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#b67d45'); g.addColorStop(0.5, '#96622f'); g.addColorStop(1, '#6b431d'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill(); ctx.strokeStyle = '#3c2410'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.strokeStyle = 'rgba(60,32,10,.35)'; ctx.lineWidth = 1; for (let k = 0; k < 7; k++) { ctx.beginPath(); if (flat) { const yy = y + 4 + R() * (h - 8), xx = x + R() * w * 0.7; ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 60, yy + 3, xx + 130, yy); } else { const xx = x + 4 + R() * (w - 8), yy = y + R() * h * 0.7; ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 3, yy + 60, xx, yy + 130); } ctx.stroke(); } };
    beam(2, 20, M - 6, H - 40, false); beam(W - M + 4, 20, M - 6, H - 40, false); beam(1, 2, W - 2, M - 4, true); beam(1, H - M + 2, W - 2, M - 4, true);
    for (const [x, y] of [[15, 15], [W - 15, 15], [15, H - 15], [W - 15, H - 15]]) { ctx.fillStyle = '#3a2512'; ctx.beginPath(); ctx.arc(x, y + 1, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#c9ced4'; ctx.beginPath(); ctx.arc(x, y, 3.8, 0, TAU); ctx.fill(); }
  }
  // 줄마다 묻힌 칸 수를 적은 팻말: 다 파낸 줄은 흐리게 · 대 둔 쪽지까지 딱 맞으면 초록 · 넘으면 빨강
  function tags() {
    if (!view.rows) return; const put = [...taken(held)]; if (held != null && mouse && board(mouse)) put.push(...tryFit(view, held, snap(held)).cells);
    const T = tally(view, view.over ? [] : put), hc = hover == null ? -1 : hover % view.w, hr = hover == null ? -1 : Math.floor(hover / view.w);
    const tag = (x, y, n, got, plan, hot) => {
      const lost = n == null, done = got === n, over = !lost && plan > n, fit = !done && plan === n, z = hot ? 1.16 : 1; ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.globalAlpha = done && !over ? 0.62 : 1;
      ctx.beginPath(); ctx.roundRect(-19, -16, 38, 32, 9); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3; ctx.fillStyle = over ? '#e4553d' : fit ? '#a5dc6a' : done ? '#a98a5e' : lost ? '#8d7f98' : '#fbeecb'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 2.6; ctx.strokeStyle = '#3c2410'; ctx.stroke();
      ctx.font = '400 23px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = over ? '#fff' : lost ? '#efe6f5' : '#3c2410'; ctx.fillText(lost ? '?' : n, 0, 1.5); ctx.restore();
    };
    for (let i = 0; i < view.w; i++) tag(M + (i + 0.5) * C, M / 2 + 1, view.cols[i], T.cols.got[i], T.cols.plan[i], i === hc);
    for (let j = 0; j < view.h; j++) tag(M / 2 + 1, M + (j + 0.5) * C, view.rows[j], T.rows.got[j], T.rows.plan[j], j === hr);
  }
  function shut() { // 다 파낸 줄에 남은 흙은 어둡게: 더 묻힌 게 없는 자리
    if (!view.rows || view.clear || view.over) return; const T = tally(view);
    ctx.fillStyle = 'rgba(24,10,2,.34)'; for (let c = 0; c < view.w * view.h; c++) { const i = c % view.w, j = Math.floor(c / view.w); if (view.dug[c] == null && (T.cols.got[i] === view.cols[i] || T.rows.got[j] === view.rows[j])) ctx.fillRect(M + i * C + 1, M + j * C + 1, C - 2, C - 2); }
  }
  function glints(now) { // 유물을 다 찾은 뒤: 덤이 묻힌 자리가 반짝임
    if (busy || view.over) return; for (const c of view.glint || []) { const [x, y] = mid(c), u = (now / 1500 + c * 0.37) % 1, z = Math.sin(u * Math.PI), r = 9 + 15 * z; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 0.35 + 0.65 * z; ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff6cf'; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? r * 0.24 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fill(); ctx.restore(); }
  }
  function strings() { // 칸을 나누는 실: 말뚝에서 말뚝까지
    const line = (a, b, c, d) => { for (const [o, col, w] of [[3, 'rgba(20,8,0,.35)', 2.2], [0, 'rgba(255,246,222,.72)', 1.5]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a, b + o); ctx.lineTo(c, d + o); ctx.stroke(); } }, peg = (x, y) => { ctx.fillStyle = '#2f1c0b'; ctx.beginPath(); ctx.arc(x, y + 1.5, 4.6, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8c58c'; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, TAU); ctx.fill(); };
    for (let i = 1; i < view.w; i++) { const x = M + i * C; line(x, M - 6, x, H - M + 9); peg(x, M - 8); peg(x, H - M + 11); }
    for (let j = 1; j < view.h; j++) { const y = M + j * C; line(M - 6, y, W - M + 9, y); peg(M - 8, y); peg(W - M + 11, y); }
  }
  function ghost(i, [px, py], fit, on, dx = 0) { // 판에 댄 쪽지 모양: 손에 든 동안은 진하게(어긋난 칸은 빨갛게), 놓은 뒤엔 아직 안 판 칸만 옅게
    const hot = on && fit.ok && view.relics[i].hit, box = (c, x, y) => { c.beginPath(); c.roundRect(x + 8, y + 8, C - 16, C - 16, 17); };
    ctx.save(); ctx.lineJoin = 'round';
    view.relics[i].sh.forEach(([a, b], n) => {
      const cell = fit.cells[n], x = M + (px + a) * C + dx, y = M + (py + b) * C, bad = on && fit.bad.includes(cell); if (!on && view.dug[cell] != null) return;
      box(ctx, x, y); ctx.fillStyle = bad ? 'rgba(214,48,36,.62)' : `${TINT[i]}${on ? '80' : '5c'}`; ctx.fill(); if (hot) { ctx.shadowColor = TINT[i]; ctx.shadowBlur = 20; }
      ctx.setLineDash(on ? [] : [9, 7]); ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(38,17,5,.6)'; ctx.stroke(); ctx.lineWidth = 3.6; ctx.strokeStyle = bad ? '#ff9a88' : hot ? '#fffdf2' : TINT[i]; ctx.stroke(); ctx.shadowBlur = 0;
      if (bad) { ctx.setLineDash([]); ctx.lineCap = 'round'; for (const [w, col] of [[11, 'rgba(60,8,4,.8)'], [6, '#fff3ea']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x + 30, y + 30); ctx.lineTo(x + C - 30, y + C - 30); ctx.moveTo(x + C - 30, y + 30); ctx.lineTo(x + 30, y + C - 30); ctx.stroke(); } }
    });
    if (on) for (const c of fit.miss) { const u = 0.5 + 0.5 * Math.sin(performance.now() / 130); ctx.setLineDash([]); box(ctx, M + (c % view.w) * C, M + Math.floor(c / view.w) * C); ctx.lineWidth = 6; ctx.strokeStyle = `rgba(255,92,72,${0.45 + 0.5 * u})`; ctx.stroke(); } // 덮지 못한 제 조각
    ctx.restore();
  }
  function lost(k, r) { // 놓친 유물이 묻혀 있던 자리
    for (const [a, b] of r.sh) { const i = r.at[0] + a, j = r.at[1] + b, x = M + i * C, y = M + j * C, got = view.dug[j * view.w + i] != null; ctx.beginPath(); ctx.roundRect(x + 8, y + 8, C - 16, C - 16, 17); if (!got) { ctx.fillStyle = `${TINT[k]}55`; ctx.fill(); } ctx.shadowColor = TINT[k]; ctx.shadowBlur = 16; ctx.lineWidth = 4; ctx.strokeStyle = TINT[k]; ctx.setLineDash(got ? [] : [9, 7]); ctx.stroke(); ctx.shadowBlur = 0; }
  }
  function draw() {
    if (el.hidden || !view || !ctx) return; const now = performance.now(); layer ||= compose();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.drawImage(layer, M, M, view.w * C, view.h * C);
    for (const [c, t0] of pops) { // 막 드러난 조각: 톡 튀어나옴
      const u = Math.min(1, (now - t0) / 260), v = view.dug[c]; if (Array.isArray(v)) piece(ctx, c, v, u < 1 ? 1 + 0.5 * Math.sin(u * Math.PI) * (1 - u) + (u - 1) * 0.6 : 1); if (u >= 1) { pops.delete(c); layer = null; }
    }
    frame(); strings(); tags();
    shut();
    { // 어둠: 가장자리부터 조여 옴
      const to = dusk(); dim += (to - dim) * 0.09; if (Math.abs(to - dim) < 0.004) dim = to;
      if (dim > 0.004) { const x = M + view.w * C / 2, y = M + view.h * C / 2, R = Math.hypot(view.w, view.h) * C / 2, g = ctx.createRadialGradient(x, y, R * (0.62 - dim * 0.62), x, y, R); g.addColorStop(0, `rgba(14,7,16,${view.over ? dim * 0.8 : 0})`); g.addColorStop(1, `rgba(14,7,16,${Math.min(0.86, dim * 1.45)})`); ctx.fillStyle = g; ctx.fillRect(M, M, view.w * C, view.h * C); }
      if (view.over) view.relics.forEach((r, k) => { if (!r.at) return; const u = overAt ? Math.min(1, (now - overAt) / 700) : busy ? 0 : 1; if (u <= 0) return; ctx.save(); ctx.globalAlpha = u; lost(k, r); ctx.restore(); });
    }
    glints(now);
    if (!busy) for (const [k, p] of laid) ghost(k, p, tryFit(view, k, p), false);
    if (held != null && mouse && board(mouse)) { const p = snap(held), g = (glide ||= [...p]); for (const q of [0, 1]) g[q] = Math.abs(p[q] - g[q]) < 0.02 ? p[q] : g[q] + (p[q] - g[q]) * 0.38; ghost(held, g, tryFit(view, held, p, taken(held)), true, 9 * Math.sin((now - shakeAt) / 26) * Math.max(0, 1 - (now - shakeAt) / 320)); } else glide = null;
    if (hover != null && !busy && view.shovel) { const [x, y] = [M + (hover % view.w) * C, M + Math.floor(hover / view.w) * C]; ctx.save(); ctx.beginPath(); hole(ctx, x, y, hover + view.depth * 50, 0.94); ctx.fillStyle = 'rgba(255,240,200,.22)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,248,226,.9)'; ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.stroke(); ctx.restore(); }
    for (const f of flying) { const u = Math.max(0, Math.min(1, (now - f.t0) / 560)), e = u * u * (3 - 2 * u), x = f.x + (f.tx - f.x) * e, y = f.y + (f.ty - f.y) * e - Math.sin(u * Math.PI) * 46, z = f.z + (f.tz - f.z) * e, w = f.t1 ? now - f.t1 : 0, put = (o) => ctx.drawImage(o, f.s.x, f.s.y, f.s.w, f.s.h, -f.s.w * z / 2, -f.s.h * z / 2, f.s.w * z, f.s.h * z); ctx.save(); ctx.translate(x + 4 * Math.sin(w / 17) * Math.max(0, 1 - w / 340), y); ctx.rotate((1 - e) * Math.sin(u * 7) * 0.4); ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 22; put(f.s.soil); if (w > 60) { ctx.globalAlpha = Math.min(1, (w - 60) / 280); put(f.s.cv); } ctx.restore(); }
    for (let k = clods.length; k--;) { const p = clods[k], s = Math.max(0, now - p.t0) / 1000, u = (now - p.t0) / p.life; if (u >= 1) { clods.splice(k, 1); continue; } ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 2.4); ctx.translate(p.x + p.vx * s, p.y + p.vy * s + 620 * s * s); ctx.rotate(p.s + s * 6); ctx.fillStyle = p.f; ctx.strokeStyle = 'rgba(40,18,5,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.3); ctx.lineTo(-p.r * 0.2, -p.r); ctx.lineTo(p.r, -p.r * 0.4); ctx.lineTo(p.r * 0.7, p.r * 0.8); ctx.lineTo(-p.r * 0.6, p.r * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    const spade = (x, y, a) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = 5; ctx.drawImage(shovel, -5, -86, 92, 92); ctx.restore(); }; // 날 끝이 (x, y)
    for (const s of swings) { const [x, y] = mid(s.c), u = Math.min(1, (now - s.t0) / 150); if (!s.hit) spade(x + 16 * (1 - u * u), y + 10 - 40 * Math.sin(Math.min(1, u * 1.1) * Math.PI) * (1 - u), 0.24 * (1 - u)); else { const v = Math.min(1, (now - s.t1) / 190); spade(x + 8 * v, y + 10 - 22 * v, 0.42 * Math.sin(v * Math.PI * 0.8)); } }
    if (mouse && hover != null && held == null && view.shovel && !swings.length && !busy) spade(mouse[0], mouse[1], 0);
  }
  function loop() { if (raf) return; const step = () => { raf = 0; if (el.hidden) return; draw(); if (swings.length || clods.length || pops.size || flying.length || held != null || Math.abs(dim - dusk()) > 0.004 || overAt && performance.now() - overAt < 800 || view.glint?.length && !view.over) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  el.addEventListener('pointerdown', (e) => { const n = e.target.closest('[data-db-note]'); if (!n || busy || card || e.button) return; e.preventDefault(); lift(+n.dataset.dbNote, e); loop(); });
  addEventListener('pointermove', (e) => { if (held == null || el.hidden) return; mouse = at(e); if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) > 24) drag[2] = true; carry(e); loop(); });
  addEventListener('pointerup', (e) => { if (held == null || !drag || el.hidden) return; const far = drag[2]; drag = null; if (!far) return; mouse = at(e); if (board(mouse)) lay(); else drop(); });
  el.addEventListener('click', (e) => { if (performance.now() - putAt < 80) return; if (held != null && e.target === el) return drop(); if (e.target.closest('[data-db-close]') || e.target === el) return close(); if (e.target.closest('[data-db-book]')) { close(); return openBook(RELIC[view?.relics[0]?.id]?.season); } if (e.target.closest('[data-db-trip]')) { if (busy) return; const w = trip.of(); if (w.going || w.chief || w.n > 0) return depart(); sfx.tok?.(); return say('noMap'); } if (e.target.closest('[data-db-down]')) down(); });
  addEventListener('keydown', (e) => { if (!el.hidden && e.key === 'Escape') { e.stopPropagation(); if (card) card.close(); else if (held != null) drop(); else close(); } });
  return { open, close, refresh, get on() { return !el.hidden; } };
}
