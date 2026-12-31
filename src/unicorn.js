// 🦄 별지도에 없는 별들: 네 계절의 별자리를 모두 찾으면 밤하늘에 떠오름. 희미한 빛줄기 가운데 진짜만 이으면 유니콘자리가 드러남. 여섯 자세를 다 이으면 유니콘이 농장으로 내려옴 (농장에 한 번뿐)
//   하나를 이으면 별들이 움직여 다음 자세가 됨(잠듦 → 하품 → 풀 뜯음 → 걸음 → 앞발 듦 → 달림) → 별 자리도 이을 선도 다름. 놓치면 짝이 되는 자세가 먼저 나오고, 놓친 자세는 좌우가 뒤집혀 가짜 빛줄기도 새로 섞여 나옴 → 앞의 답을 외워도 그대로는 못 씀
//   규칙은 둘: 별에 적힌 숫자만큼 잇기 · 진짜 선끼리는 엇갈리지 않음. 답이 하나뿐이고 따져 보면 끝까지 풀리는 하늘만 냄 (운 없음)
//   기회는 하룻밤에 UNI.tries 번을 별자리 여섯이 나눠 씀. 다 쓰면 구름이 끼고, 다음 날 밤에 막힌 별자리부터 다시 (이은 것은 그대로) → 찍어서는 못 이음
//   저장: state.unicorn { at: 떠오른 때, met: 니콜라의 설명을 들음, step: 이은 별자리 수, miss: 이번 별자리를 놓친 횟수, order: 자세 차례 (놓쳐서 바뀌었을 때만), lost: { 자세: 놓친 횟수 }, sky: { pose, flip, ways, answer, on, gone, over: 놓침, night: 놓친 밤 } (막 이은 뒤엔 없음), left·day: 그 밤에 남은 기회, hintDay: 길잡이별을 띄운 밤, done: 다 이은 때, news: 아직 화면에 안 알림, home: 마구간을 놓음 }
//   화면에는 별·숫자·빛줄기만 보냄 — 어느 선이 진짜인지, 무슨 자세인지는 이은 뒤에
import { crossed, degrees, same, blocked } from '../public/star-lines.js';
import { skyDay } from './star-sky.js';

// poses: 차례로 나오는 자세 (둘씩 짝) · decoys: 차례마다 섞는 가짜 빛줄기 수
export const UNI = { tries: 3, stable: 'unicorn-stable', poses: ['sleep', 'yawn', 'graze', 'walk', 'rear', 'run'], decoys: [16, 18, 20, 21, 23, 24] };
// 자세마다 그림(assets/sky/unicorn-*.webp 첫 장, 칸 483×455)의 윤곽을 따라 놓은 별과 이을 선. k: 그림 1px 이 밤하늘에서 차지하는 크기
const POSES = {
  sleep: { k: 0.0033, pts: [[54, 404], [124, 444], [120, 354], [160, 316], [226, 311], [252, 287], [285, 284], [336, 282], [364, 322], [412, 294], [382, 352], [393, 398], [366, 429], [312, 416], [240, 412], [208, 437], [132, 424], [192, 374], [284, 372]], lines: [[0, 2], [0, 1], [1, 16], [2, 16], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [8, 10], [10, 11], [11, 12], [12, 13], [13, 18], [4, 18], [13, 14], [14, 15], [15, 16], [15, 17]] },
  yawn: { k: 0.0028, pts: [[54, 412], [124, 446], [119, 356], [158, 322], [214, 309], [234, 262], [227, 213], [276, 180], [318, 182], [336, 136], [352, 206], [390, 230], [343, 266], [366, 312], [326, 304], [332, 366], [355, 404], [312, 430], [240, 414], [208, 436], [132, 422], [190, 372]], lines: [[0, 2], [0, 1], [1, 20], [2, 20], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [8, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20], [19, 21], [4, 15]] },
  graze: { k: 0.0031, pts: [[82, 376], [150, 224], [134, 320], [150, 430], [258, 222], [324, 216], [408, 316], [459, 295], [420, 364], [404, 430], [350, 392], [296, 314], [324, 426], [246, 312], [280, 438], [186, 298], [208, 417]], lines: [[0, 2], [1, 2], [2, 3], [1, 4], [4, 5], [6, 7], [7, 8], [6, 8], [8, 9], [9, 10], [11, 12], [11, 13], [13, 14], [13, 15], [15, 16], [3, 15], [4, 11], [0, 1], [5, 6], [10, 11]] },
  walk: { k: 0.0027, pts: [[62, 336], [152, 230], [118, 340], [238, 226], [274, 172], [336, 113], [386, 142], [427, 108], [404, 182], [426, 236], [398, 254], [330, 308], [386, 430], [282, 318], [246, 420], [202, 302], [186, 432], [144, 346]], lines: [[0, 2], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [6, 8], [8, 9], [9, 10], [11, 13], [13, 14], [13, 15], [15, 16], [16, 17], [1, 17], [3, 11], [0, 1], [10, 11], [11, 12]] },
  rear: { k: 0.0021, pts: [[34, 354], [142, 262], [92, 374], [214, 220], [229, 64], [294, 62], [316, 16], [326, 86], [359, 114], [336, 157], [328, 218], [368, 206], [388, 294], [348, 256], [328, 340], [204, 308], [246, 424], [158, 438]], lines: [[0, 2], [1, 2], [1, 3], [4, 5], [5, 6], [6, 7], [5, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [10, 13], [13, 14], [15, 16], [15, 17], [3, 10], [0, 1], [3, 4], [13, 15], [1, 17]] },
  run: { k: 0.0027, pts: [[17, 151], [64, 206], [142, 171], [225, 167], [316, 95], [384, 119], [424, 77], [409, 157], [423, 212], [331, 224], [325, 280], [428, 367], [303, 345], [350, 411], [253, 274], [173, 265], [98, 265], [44, 310], [110, 333]], lines: [[0, 1], [1, 2], [0, 2], [2, 3], [4, 5], [5, 6], [6, 7], [5, 7], [7, 8], [9, 10], [10, 12], [12, 13], [12, 14], [14, 15], [15, 16], [16, 17], [2, 16], [3, 9], [3, 4], [8, 9], [10, 11], [15, 18]] },
};
const SHAPES = {}; // 자세마다 한 번만 계산: 별 자리 · 숫자 · 가짜로 쓸 수 있는 빛줄기(너무 길거나 다른 별을 스치지 않는 것)
function shapeOf(name) {
  if (SHAPES[name]) return SHAPES[name]; const { k, pts, lines } = POSES[name], X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2;
  const at = (flip) => pts.map(([x, y]) => [0.8 + (x - cx) * k * (flip ? -1 : 1), 0.5 + (y - cy) * k].map((v) => Math.round(v * 1e4) / 1e4)), P = at(false), pool = [];
  const away = ([a, b], q) => { const [x, y] = P[a], dx = P[b][0] - x, dy = P[b][1] - y, u = Math.max(0, Math.min(1, ((P[q][0] - x) * dx + (P[q][1] - y) * dy) / (dx * dx + dy * dy))); return Math.hypot(P[q][0] - x - u * dx, P[q][1] - y - u * dy); };
  for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const e = [a, b], far = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (!lines.some((l) => same(l, e)) && far < 0.46 && P.every((_, q) => e.includes(q) || away(e, q) > 0.036)) pool.push([far, e]); }
  return (SHAPES[name] = { P, mirror: at(true), lines, deg: degrees(P.length, lines), pool, art: { cx, cy, k } });
}
const angle = (P, e, f) => { const v = e.find((q) => f.includes(q)); if (v == null) return 9; const at = (g) => { const o = g[0] === v ? g[1] : g[0]; return Math.atan2(P[o][1] - P[v][1], P[o][0] - P[v][0]); }, t = Math.abs(at(e) - at(f)); return Math.min(t, Math.PI * 2 - t); };

const tableOf = ({ P, deg }, ways) => { const at = P.map(() => []); ways.forEach(([a, b], i) => { at[a].push(i); at[b].push(i); }); return { ways, at, deg, cross: ways.map((w, i) => ways.map((_, j) => j).filter((j) => j !== i && crossed(P, w, ways[j]))) }; };
// 빛줄기마다 지금 알 수 있는 것을 한 단계씩 채움: 1 진짜 · 0 가짜 · null 모름 → { K, n: 걸린 단계 } 또는 { bad, n } (n 단계 만에 말이 안 됨)
function follow(T, K) {
  for (let n = 0; ; n++) {
    const next = [...K]; let go = false; const set = (i, v) => { if (next[i] === v) return true; if (next[i] !== null) return false; next[i] = v; go = true; return true; };
    for (let v = 0; v < T.at.length; v++) { let on = 0; const free = []; for (const i of T.at[v]) { if (K[i] === 1) on++; else if (K[i] === null) free.push(i); } const need = T.deg[v] - on; if (need < 0 || need > free.length) return { bad: true, n }; if (free.length && (!need || need === free.length)) for (const i of free) if (!set(i, need ? 1 : 0)) return { bad: true, n: n + 1 }; }
    for (let i = 0; i < K.length; i++) if (K[i] === 1) for (const j of T.cross[i]) { if (K[j] === 1) return { bad: true, n }; if (!set(j, 0)) return { bad: true, n: n + 1 }; }
    if (!go) return { K, n }; K = next;
  }
}
const blank = (T) => T.ways.map(() => null), put = (K, i, v) => { const q = [...K]; q[i] = v; return q; };
export function answers(pose, ways, cap = 2) { const T = tableOf(shapeOf(pose), ways); let n = 0; const go = (K) => { if (n >= cap) return; const r = follow(T, K); if (r.bad) return; const i = r.K.indexOf(null); if (i < 0) return void n++; go(put(r.K, i, 1)); go(put(r.K, i, 0)); }; go(blank(T)); return n; }
// 사람이 푸는 차례대로: 세어서 알 수 있는 것을 다 한 뒤, 막히면 '이 선이 진짜라면?' 을 짧은 것부터 → { easy: 세기만으로 이어지는 선, hard: 따져야 하는 고비마다 몇 단계 } · 안 풀리면 null
export function solve(pose, ways) {
  const T = tableOf(shapeOf(pose), ways), hard = []; let K = follow(T, blank(T)).K; const easy = K.filter((x) => x === 1).length;
  while (K.includes(null)) { let best = null; for (let i = 0; i < K.length; i++) if (K[i] === null) for (const v of [1, 0]) { const r = follow(T, put(K, i, v)); if (r.bad && (!best || r.n < best.n)) best = { n: r.n, i, v: 1 - v }; } if (!best) return null; hard.push(best.n); K = follow(T, put(K, best.i, best.v)).K; }
  return { easy, hard };
}
// 세다가 막힐 때마다 짧은 빛줄기부터 누르면 몇 번 틀리는지 (진짜 선은 이웃한 별끼리라 짧은 편 → 그 버릇만으로는 못 풀게)
function lazy(pose, ways, n) {
  const S = shapeOf(pose), T = tableOf(S, ways), far = ways.map(([a, b]) => Math.hypot(S.P[a][0] - S.P[b][0], S.P[a][1] - S.P[b][1])); let K = follow(T, ways.map(() => null)).K, miss = 0;
  while (K.slice(0, n).some((x) => x !== 1)) { const i = K.map((x, q) => (x === null ? q : -1)).filter((q) => q >= 0).sort((a, b) => far[a] - far[b])[0]; if (i >= n) miss++; K[i] = i < n ? 1 : 0; K = follow(T, K).K; }
  return miss;
}
// 하늘 한 장: 처음 이을 선은 세기만 해도 보이고(니콜라와 함께 · 이으면 막힌 줄기가 끊어지는 것이 바로 보이게), 따져 봐야 하는 고비는 가짜가 많을수록 많되 두 단계 넘게 따라갈 일은 없는 것
export function drawLinks(pose, decoys, rand = Math.random) {
  const { P, lines, deg, pool } = shapeOf(pose), want = decoys < 18 ? [3, 9] : decoys < 22 ? [6, 12] : [10, 15]; let best = null;
  for (let go = 0; go < 40; go++) {
    const ways = lines.map((l) => [...l]); for (const [, e] of pool.map(([far, e]) => [(go % 2 ? 1 : far) * (0.45 + rand()), e]).sort((m, n) => m[0] - n[0])) { if (ways.length >= lines.length + decoys) break; if (ways.every((w) => angle(P, w, e) > 0.2) && answers(pose, [...ways, e]) === 1) ways.push(e); }
    const g = solve(pose, ways); if (!g) continue; const sum = P.map((_, v) => ways.filter((w) => w.includes(v)).length), first = sum.some((n, v) => n === deg[v] && ways.some((w) => w.includes(v) && ways.some((q) => crossed(P, q, w)))), bad = (first ? 0 : 9) + Math.max(0, Math.max(0, ...g.hard) - 2) * 12 + Math.max(0, want[0] - g.hard.length) + Math.max(0, g.hard.length - want[1]) + (decoys < 18 ? 0 : Math.max(0, UNI.tries + 2 - lazy(pose, ways, lines.length)) * 2); if (!best || bad < best.bad) best = { ways, bad }; if (!bad) break;
  }
  const order = best.ways.map((_, i) => [rand(), i]).sort((m, n) => m[0] - n[0]).map((x) => x[1]); return { ways: order.map((i) => best.ways[i]), answer: lines.map((_, i) => order.indexOf(i)) };
}

const shape = (k) => { const S = shapeOf(k.pose); return { pts: k.flip ? S.mirror : S.P, deg: S.deg, ways: k.ways }; }, spent = (k, now) => !!k?.over && skyDay(now) > k.night; // spent: 놓친 하늘인데 날이 바뀜
export const chances = (u, now) => (u.day === skyDay(now) ? u.left : UNI.tries); // 오늘 밤에 남은 기회 (밤마다 다시 참)
// 하늘을 엶: 처음이거나, 막 하나를 이었거나, 놓친 다음 날 밤이면 새 하늘로
export function openLinks(u, now, rand = Math.random) {
  if (!u || u.done || (u.sky && !spent(u.sky, now))) return false;
  const step = u.step || 0, pose = (u.order || UNI.poses)[step], flip = (UNI.poses.indexOf(pose) + (u.lost?.[pose] || 0)) % 2 < 1; // 놓칠 때마다 좌우가 뒤집힘
  u.sky = { pose, flip, ...drawLinks(pose, UNI.decoys[step], rand), on: [], gone: [] }; return true;
}
// 하늘 한 장을 다 이음 → 'done'(마지막 별자리) · 'step'(다음 별자리로)
function joined(u) {
  const k = u.sky; if (k.on.length < k.answer.length) return { did: 'on' }; u.step = (u.step || 0) + 1; u.miss = 0; delete u.sky;
  return { did: u.step >= UNI.poses.length ? 'done' : 'step', art: { pose: k.pose, flip: !!k.flip, ...shapeOf(k.pose).art } }; // art: 별 위에 떠오르는 그림
}
// 빛줄기 하나를 이음 → { did: 'on' · 'step' · 'done' · 'miss' · 'over'(기회를 다 씀) · 'block'(규칙에 어긋나 이을 수 없음 — 기회는 안 줄어듦) } · null
export function linkWay(u, w, now) {
  const k = u?.sky; if (!k || u.done || k.over || !k.ways[w] || k.on.includes(w) || k.gone.includes(w)) return null;
  if (blocked(shape(k), k.on, w)) return { did: 'block' };
  if (k.answer.includes(w)) { k.on.push(w); return joined(u); }
  k.gone.push(w); u.left = chances(u, now) - 1; u.day = skyDay(now); if (u.left > 0) return { did: 'miss' };
  k.over = true; k.night = u.day; u.miss = (u.miss || 0) + 1; (u.lost ||= {})[k.pose] = (u.lost[k.pose] || 0) + 1; const s = u.step || 0; if (s % 2 === 0) { u.order = [...(u.order || UNI.poses)]; [u.order[s], u.order[s + 1]] = [u.order[s + 1], u.order[s]]; } // 짝이 남아 있으면 짝부터
  return { did: 'over' };
}
// ⭐ 길잡이별: 하룻밤에 하나, 진짜 선 하나를 이어 줌 (세기만 해도 아는 선보다 헷갈리는 선 먼저) → { way, did } · 못 띄우면 null
export function guideLink(u, now, rand = Math.random) {
  const k = u?.sky; if (!k || u.done || k.over || u.hintDay === skyDay(now)) return null;
  const T = tableOf(shapeOf(k.pose), k.ways), known = follow(T, k.ways.map((_, i) => (k.on.includes(i) ? 1 : k.gone.includes(i) ? 0 : null))).K, left = k.answer.filter((i) => !k.on.includes(i)), hard = left.filter((i) => known?.[i] == null), from = hard.length ? hard : left, way = from[Math.min(from.length - 1, Math.floor(rand() * from.length))];
  u.hintDay = skyDay(now); k.on.push(way); return { way, ...joined(u) };
}
export function unicornView(s, now = Date.now()) {
  const u = s.unicorn; if (!u) return undefined;
  if (u.done) return u.news || !u.home ? { news: !!u.news, wait: !u.home } : undefined;
  const k = spent(u.sky, now) ? null : u.sky; // fresh: 새 하늘을 아직 안 엶
  return { open: true, met: !!u.met, step: u.step || 0, steps: UNI.poses.length, over: !!k?.over, fresh: !k, again: !!u.miss, hinted: u.hintDay === skyDay(now), ...(k && { sky: { ...shape(k), on: [...k.on], gone: [...k.gone], tries: k.over ? 0 : chances(u, now), total: k.answer.length } }) };
}
