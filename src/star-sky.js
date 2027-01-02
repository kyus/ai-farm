// 🔭 별자리 찾기: 해가 질 때마다 하늘이 한 장 생기고(SKY.max 장까지 기다림), 별지도의 모양을 찾으면 그 별자리가 드러남. 찾던 하늘은 찾을 때까지 그대로
//   SKY.tries 번 틀리면 구름이 지나가며 같은 별자리가 다른 자리에 다시 뜸 → 찍어서는 못 찾음. 맨 첫 하늘은 연습: 별이 적고 ① 별을 짚어 주며 기회가 줄지 않음
//   화면에는 별과 지도만 보냄 — 무슨 별자리인지와 어디 있는지는 찾은 뒤에
import { SHAPES, put, lay, fits, TOL } from '../public/sky.js';
import { CONSTELLATIONS, CONSTELLATION } from '../public/stars.js';

export const SKY = { max: 5, dusk: 19, work: 2 * 3600, w: 1.6, tries: 3, gap: 0.052, size: 0.54 }; // work: Claude 가 이만큼(초) 일할 때마다 별지도 한 장 더 · w: 하늘 폭 (높이 1) · gap: 별 사이 가장 가까운 거리 · size: 별자리 크기
// 찾은 별자리 수에 따라 열림 (열린 뒤 섞는 법은 MIX): stars 별 수 (more: 별자리 말고 더 뜨는 별) · turn 돌아간 정도 · twin 별 몇 개만 어긋난 가짜 모양 · sats 인공위성 · torn 찢어진 지도
export const LEVELS = [
  { from: 0, more: 5, turn: 0.2 }, { from: 1, stars: 22, turn: 0.3 }, { from: 2, stars: 34, turn: 1.2 }, { from: 3, stars: 46, turn: Math.PI },
  { from: 6, stars: 54, turn: Math.PI, twin: 2, sats: 1 }, { from: 9, stars: 58, turn: Math.PI, twin: 1, sats: 1 }, { from: 12, stars: 58, turn: Math.PI, twin: 1, sats: 2, torn: true },
];
export const levelOf = (n) => LEVELS.findLast((l) => n >= l.from);
// 난이도 셋: 찾을수록 더 어려운 하늘이 열리고, 열린 뒤에는 w 몫으로 섞여 나옴 (같은 난이도는 이어서 MIX_RUN 번까지). from: 열리는 찾은 수, 나오는 LEVELS 의 from
export const MIX = [{ from: [2, 3], w: 3 }, { from: [6, 9], w: 4 }, { from: [12], w: 3 }], MIX_RUN = 2;
export const mixOf = (n) => Math.max(0, MIX.findLastIndex((m) => n >= m.from[0])); // 0 쉬움 · 1 중간 · 2 어려움
// 다음 하늘의 난이도(LEVELS 의 from). 둘째 난이도가 열리기 전에는 찾은 수대로, 막 열린 난이도는 먼저 한 번 보여 줌
export function rollSky(solved, last, rand = Math.random) {
  if (solved < MIX[1].from[0] || MIX.some((m) => m.from[0] === solved)) return levelOf(solved).from;
  const open = MIX.filter((m, k) => solved >= m.from[0] && !(last?.run >= MIX_RUN && mixOf(last.n) === k)); let r = rand() * open.reduce((a, m) => a + m.w, 0); const m = open.find((x) => (r -= x.w) < 0) || open.at(-1), L = m.from.filter((f) => solved >= f);
  return L[Math.floor(rand() * L.length)];
}
// 해 질 때(19시)를 하루의 시작으로 센 날짜
export function skyDay(now) { const d = new Date(now); d.setHours(d.getHours() - SKY.dusk); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
export function countSkies(st, now) {
  const d = skyDay(now); if (st.skyDay == null) { st.skyDay = d; st.skies ??= 1; return; }
  if (d > st.skyDay) { st.skies = Math.max(st.skies || 0, Math.min(SKY.max, (st.skies || 0) + d - st.skyDay)); st.skyDay = d; }
}
// 일한 시간으로 오는 별지도: SKY.max 장이 기다리는 동안은 세지 않고 멈춰 둠
export function workSkies(st, dt) {
  if ((st.skies || 0) >= SKY.max) return 0; let n = 0; st.skyWork = (st.skyWork || 0) + dt;
  while (st.skyWork >= SKY.work && st.skies < SKY.max) { st.skyWork -= SKY.work; st.skies = (st.skies || 0) + 1; n++; } if (st.skies >= SKY.max) st.skyWork = Math.min(st.skyWork, SKY.work - 1);
  if (n) st.skyEarned = (st.skyEarned || 0) + n; return n; // skyEarned: 일해서 받은 별지도 (화면이 못 본 것을 니콜라가 알려 줌)
}
const shapeOf = (id) => SHAPES[id] || CONSTELLATION[id], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), round = (p) => p.map((v) => Math.round(v * 1000) / 1000);
const inside = ([x, y]) => x > 0.04 && x < SKY.w - 0.04 && y > 0.05 && y < 0.95;
const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 별지도: 모양 + 별 크기(1~3) + 찾을 별 둘(크기는 늘 2 — 하늘에 흔해서 크기만 보고는 못 고름). torn 이면 한쪽이 찢겨 나가고 끊긴 선만 남음
function chartOf(id, lv, rand) {
  const s = shapeOf(id), P = s.pts; let vis = P.map((_, i) => i), cut = null;
  if (lv.torn && P.length >= 9) { const a = rand() * Math.PI * 2, d = P.map(([x, y]) => x * Math.cos(a) + y * Math.sin(a)), o = [...d].sort((x, y) => x - y), k = Math.ceil(P.length * 0.64), at = (o[k - 1] + o[k]) / 2; cut = { a, at }; vis = vis.filter((i) => d[i] < at); }
  const pairs = vis.flatMap((a) => vis.filter((b) => b !== a).map((b) => [a, b])), long = Math.max(...pairs.map(([a, b]) => far(P[a], P[b]))), wide = pairs.filter(([a, b]) => far(P[a], P[b]) > long * 0.62), marks = wide[Math.floor(rand() * wide.length)];
  const mag = P.map(() => (rand() < 0.42 ? 1 : rand() < 0.62 ? 2 : 3)); for (const m of marks) mag[m] = 2; if (!vis.some((i) => mag[i] === 3)) { const o = vis.filter((i) => !marks.includes(i)); mag[o[Math.floor(rand() * o.length)]] = 3; }
  const of = (i) => vis.indexOf(i), stubs = [], lines = []; for (const [a, b] of s.lines) { const u = of(a), v = of(b); if (u >= 0 && v >= 0) lines.push([u, v]); else if (cut && (u >= 0 || v >= 0)) { const [p, q] = u >= 0 ? [P[a], P[b]] : [P[b], P[a]], f = ([x, y]) => x * Math.cos(cut.a) + y * Math.sin(cut.a), k = (cut.at - f(p)) / (f(q) - f(p)); stubs.push([of(u >= 0 ? a : b), ...round([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k])]); } }
  return { all: P, mag, vis, chart: { pts: vis.map((i) => P[i]), mag: vis.map((i) => mag[i]), lines, marks: marks.map(of), ...(cut && { stubs, cut: { a: Math.round(cut.a * 1000) / 1000, at: Math.round(cut.at * 1000) / 1000 } }) } };
}
// 하늘 한 장: 진짜 하나 + (가짜 모양) + 흩어진 별. 엉뚱한 데 겹치면 별이 많이 비게
export function drawSky(id, n, rand = Math.random) {
  const lv = levelOf(n), size = n ? SKY.size : 0.6; let best = null;
  for (let go = 0; go < 60; go++) {
    const C = chartOf(id, lv, rand), spot = () => ({ cx: 0.3 + rand() * (SKY.w - 0.6), cy: 0.3 + rand() * 0.4, turn: (rand() * 2 - 1) * lv.turn, size }), at = spot(), P = C.all.map((p) => round(put(p, at))); if (!P.every(inside)) continue;
    const S = P.map((p, i) => [...p, C.mag[i]]), open = (p) => inside(p) && S.every((q) => far(q, p) > SKY.gap), m = C.chart.marks.map((k) => C.vis[k]); let twin = null;
    for (let k = 0; lv.twin && k < 150 && !twin; k++) { const t = spot(), Q = C.all.map((p) => put(p, t)), off = shuffle(C.vis.filter((i) => !m.includes(i)), rand).slice(0, lv.twin); for (const i of off) { const a = rand() * 7, d = 0.075 + rand() * 0.03; Q[i] = [Q[i][0] + Math.cos(a) * d, Q[i][1] + Math.sin(a) * d]; } if (Q.every((p, i) => open(p) && Q.every((q, j) => j === i || far(p, q) > SKY.gap * 0.9))) twin = Q.map(round); }
    if (lv.twin && !twin && go < 45) continue; if (twin) twin.forEach((p, i) => S.push([...p, C.mag[i]]));
    for (let k = 0; S.length < (lv.stars || P.length + lv.more) - Math.floor(go / 12) * 6 && k < 4000; k++) { const p = round([rand() * SKY.w, rand()]); if (open(p)) S.push([...p, rand() < 0.36 ? 1 : rand() < 0.74 ? 2 : 3]); }
    const V = C.chart.pts.length, spread = (i, j) => lay(C.chart.pts, C.chart.marks, S[i], S[j], size), T = C.all.length; if (twin && fits(spread(T + m[0], T + m[1]), S).every(Boolean)) continue; // 가짜의 빈자리를 다른 별이 메우면 안 됨
    let worst = 0; const lost = Math.floor(V * 0.42); for (let i = 0; i < S.length; i++) for (let j = 0; j < S.length; j++) { if (i === j) continue; const L = spread(i, j); let no = 0; for (const [x, y] of L) if (!S.some((q) => Math.abs(q[0] - x) < TOL && Math.hypot(q[0] - x, q[1] - y) < TOL) && ++no > lost) break; if (no > lost || (V - no) / V <= worst || fits(L, P).every(Boolean) || (no && twin && fits(L, twin).filter(Boolean).length >= V - lv.twin)) continue; worst = (V - no) / V; }
    const order = shuffle(S.map((_, i) => i), rand), sky = { id, n, stars: order.map((i) => round(S[i].slice(0, 2)).concat(S[i][2])), chart: C.chart, at: m.map((i) => order.indexOf(i)), spot: { cx: at.cx, cy: at.cy, turn: at.turn, size }, size, tries: SKY.tries, ...(twin && { twin: m.map((i) => order.indexOf(T + i)) }), ...(lv.sats && { sats: Array.from({ length: lv.sats }, () => { const a = rand() * 7; return round([rand() * SKY.w, 0.1 + rand() * 0.8, Math.cos(a) * 0.02, Math.sin(a) * 0.012]); }) }) };
    if (!best || worst < best.worst) best = { sky, worst }; if (worst < (V < 7 ? 0.75 : 0.67)) break;
  }
  return best.sky;
}
export function newSky(st, season, rand = Math.random) {
  const list = CONSTELLATIONS[season], left = list.filter((c) => (st.got[c.id] || 0) < c.pts.length), n = st.solved || 0, pool = left.length ? left : list.filter((c) => c.id !== st.sky?.id), c = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
  const old = st.sky, lv = rollSky(n, old, rand); st.sky = drawSky(c.id, lv, rand); st.sky.run = old?.n && mixOf(old.n) === mixOf(lv) ? (old.run || 1) + 1 : 1; if (!n) Object.assign(st.sky, { first: true, help: { star: st.sky.at[0] } }); st.skies = Math.max(0, (st.skies || 0) - 1); return st.sky;
}
// 왜 아닌지: 별 크기 → 두 별 사이 → 지도를 대 보니 빈 별 (지도와 하늘만 보면 알 수 있는 것만 말해 줌)
function whyNot(s, A, B, fit) {
  const { pts, mag, marks: [i, j] } = s.chart, off = [[A, i], [B, j]].findIndex(([p, k]) => p[2] !== mag[k]); if (off >= 0) return { k: 'size', n: off, big: [A, B][off][2] > mag[[i, j][off]] };
  const d = far(A, B) - far(pts[i], pts[j]) * s.size; if (Math.abs(d) >= TOL) return { k: 'gap', far: d > 0 };
  const n = fit.filter((x) => !x).length; return { k: 'shape', n, ...(s.twin && n <= 2 && { near: true }) };
}
// 하늘의 별 둘을 ①·② 라고 짚음 → { did: 'done' } · { did: 'miss', why } (모양까지 대 봤으면 fit: 지도 별마다 맞았는지) · 기회를 다 쓰면 { did: 'cloud', … } 와 함께 하늘이 바뀜
export function pickSky(st, a, b, rand = Math.random) {
  const s = st.sky, A = s?.stars?.[a], B = s?.stars?.[b]; if (!A || !B || a === b || s.done) return null;
  const fit = fits(lay(s.chart.pts, s.chart.marks, A, B, s.size), s.stars), why = whyNot(s, A, B, fit); if ((why.k === 'shape' && !why.n) || (a === s.at[1] && b === s.at[0])) { s.done = true; return { did: 'done' }; } // 두 별도 지도도 다 맞으면 찾은 것 (①② 를 바꿔 짚어도)
  const out = { why, ...(why.k === 'shape' && { fit }) }; if (!s.first) s.tries -= 1; if (s.tries > 0) return { did: 'miss', ...out };
  st.sky = Object.assign(drawSky(s.id, s.n, rand), { run: s.run }); if (s.help) guideStar(st.sky, rand); if (s.help?.star != null) guideStar(st.sky, rand); return { did: 'cloud', ...out }; // 쓴 길잡이별은 바뀐 하늘에서도 그대로
}
// ⭐ 길잡이별: 처음엔 별자리가 있는 언저리를, 그다음엔 ① 별을 알려 줌 (둘 다 썼으면 null)
export function guideStar(s, rand = Math.random) {
  if (!s || s.done || s.help?.star != null) return null;
  if (!s.help) { const a = rand() * 7, d = rand() * 0.1; s.help = { ring: [...round([s.spot.cx + Math.cos(a) * d, s.spot.cy + Math.sin(a) * d]), 0.4] }; } else s.help.star = s.at[0];
  return s.help;
}
export function skyView(st) {
  const s = st.sky, base = { skies: st.skies || 0, hint: st.hint || 0, solved: st.solved || 0, skyLeft: (st.skies || 0) < SKY.max ? Math.max(1, Math.round(SKY.work - (st.skyWork || 0))) : null, skyEvery: SKY.work, skyEarned: st.skyEarned || 0 }; if (!s?.stars) return base;
  return { ...base, sky: { stars: s.stars, chart: s.chart, size: s.size, tries: s.tries, sats: s.sats || [], help: s.help || null, first: !!s.first, known: !s.done && (st.got?.[s.id] || 0) >= CONSTELLATION[s.id].pts.length, ...(s.done && { done: true, id: s.id, spot: s.spot, prize: s.prize || null }) } };
}
