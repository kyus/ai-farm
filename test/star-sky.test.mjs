// 🔭 별자리 찾기: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, put, lay, fits } from '../public/sky.js';
import { CONSTELLATIONS, CONSTELLATION } from '../public/stars.js';
import { SKY, LEVELS, levelOf, skyDay, countSkies, workSkies, newSky, drawSky, pickSky, guideStar, skyView, MIX, MIX_RUN, mixOf, rollSky } from '../src/star-sky.js';

const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, at = (d, h) => new Date(2026, 11, d, h).getTime(), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const fresh = (n = 0) => ({ got: {}, skies: 99, solved: n, hint: 0 }), over = (s, i, j) => fits(lay(s.chart.pts, s.chart.marks, s.stars[i], s.stars[j], s.size), s.stars).filter(Boolean).length;

test('🔭 하늘 한 장: 지도의 별이 모두 하늘에 있고 · ①② 를 짚으면 딱 겹치고 · 크기도 같음 (별자리 서른둘 모두)', () => {
  const R = rng(7);
  for (const c of Object.values(CONSTELLATIONS).flat()) for (const n of [0, 3, 12]) {
    const s = drawSky(c.id, n, R), [a, b] = s.at; assert.equal(over(s, a, b), s.chart.pts.length, c.id); assert.ok(s.stars.every(([x, y]) => x > 0 && x < SKY.w && y > 0 && y < 1));
    const L = lay(s.chart.pts, s.chart.marks, s.stars[a], s.stars[b], s.size); L.forEach((p, i) => assert.equal(s.stars.find((q) => far(p, q) < 0.01)?.[2], s.chart.mag[i], `${c.id}: 별 크기`));
    for (const p of (SHAPES[c.id] || c).pts) assert.ok(s.stars.some((q) => far(put(p, s.spot), q) < 0.01), `${c.id}: 찢긴 쪽 별도 하늘엔 있음`);
  }
});

test('🔭 엉뚱한 자리에는 다 맞는 일이 없음 · 가짜 모양은 별이 하나 이상 비어 가려낼 수 있음', () => {
  const R = rng(3);
  for (const c of Object.values(CONSTELLATIONS).flat()) for (const n of [1, 9]) {
    const s = drawSky(c.id, n, R), V = s.chart.pts.length, P = (SHAPES[c.id] || c).pts.map((p) => put(p, s.spot)); let best = 0;
    s.stars.forEach((A, i) => s.stars.forEach((B, j) => { if (i === j) return; const L = lay(s.chart.pts, s.chart.marks, A, B, s.size), k = fits(L, s.stars).filter(Boolean).length; if (k === V) assert.ok(L.every((p) => P.some((q) => far(p, q) < 0.045)), `${c.id}: 다 맞는데 엉뚱한 자리`); else if (!fits(L, P).every(Boolean)) best = Math.max(best, k); }));
    assert.ok(best < V); if (s.twin) assert.ok(over(s, ...s.twin) < V, `${c.id} 가짜`);
  }
});

test('🔭 갈수록 별이 많아지고 더 돌아감 · 찍어서는 못 찾음 (세 번 다 써도 2% 아래)', () => {
  LEVELS.slice(2).forEach((l, i) => { assert.ok(l.stars >= LEVELS[i + 1].stars && l.turn >= LEVELS[i + 1].turn); }); assert.equal(levelOf(0), LEVELS[0]); assert.equal(levelOf(99), LEVELS.at(-1));
  const R = rng(9); for (const l of LEVELS.slice(1)) { const N = drawSky('mug', l.from, R).stars.length; assert.ok(SKY.tries / (N * (N - 1) / 2) < 0.02, `별 ${N}`); }
});

test('🔭 난이도 섞기: 열리기 전엔 차례대로 · 막 열린 난이도는 먼저 한 번 · 다 열리면 셋이 섞여 나오고 같은 난이도가 세 번 이어지지 않음', () => {
  const R = rng(21); for (let n = 0; n <= 6; n++) assert.equal(rollSky(n, null, R), levelOf(n).from); assert.equal(rollSky(12, null, R), 12);
  const roll = (solved, N = 3000) => { const c = [0, 0, 0]; let last = null, long = 0; for (let k = 0; k < N; k++) { const n = rollSky(solved, last, R), m = mixOf(n); assert.ok(n <= solved && MIX[m].from.includes(n)); last = { n, run: last && mixOf(last.n) === m ? last.run + 1 : 1 }; long = Math.max(long, last.run); c[m]++; } assert.equal(long, MIX_RUN); return c.map((x) => x / N); };
  const mid = roll(8), all = roll(40); assert.equal(mid[2], 0); assert.ok(mid[0] > 0.35 && mid[1] > 0.4); assert.ok(all.every((p) => p > 0.25 && p < 0.42), all.join());
  const st = fresh(40); for (let k = 0; k < 4; k++) { const s = newSky(st, 'winter', R); assert.equal(!!s.chart.cut, mixOf(s.n) === 2 && !!s.chart.cut); assert.equal(!!s.sats, mixOf(s.n) > 0); } const s = st.sky, o = s.stars.map((_, i) => i).filter((i) => !s.at.includes(i)); for (let k = 0; k < 6; k += 2) pickSky(st, o[k], o[k + 1], R); assert.equal(st.sky.n, s.n, '구름이 지나가도 난이도는 그대로'); assert.equal(st.sky.run, s.run);
});

test('🔭 해가 질 때마다 하늘 한 장 · 세 장까지 기다림 · 찾던 하늘은 그대로', () => {
  assert.equal(skyDay(at(12, 18)), skyDay(at(12, 5))); assert.equal(skyDay(at(12, 19)), skyDay(at(12, 18)) + 1);
  const st = { got: {} }; countSkies(st, at(12, 13)); assert.equal(st.skies, 1, '처음 지은 날에도 한 장'); countSkies(st, at(12, 18)); assert.equal(st.skies, 1); countSkies(st, at(12, 19)); assert.equal(st.skies, 2); countSkies(st, at(20, 19)); assert.equal(st.skies, SKY.max);
  countSkies(st, at(12, 19)); assert.equal(st.skies, SKY.max); countSkies(st, at(20, 20)); assert.equal(st.skies, SKY.max, '시계를 되돌려도 더 안 생김');
});

test('🔭 일한 두 시간마다 별지도 한 장 더 · 세 장이 기다리면 멈춤 · 한 장 쓰면 거기서부터 이어 셈', () => {
  const st = { skies: 0 }; workSkies(st, SKY.work - 60); assert.equal(st.skies, 0); assert.equal(skyView(st).skyLeft, 60); workSkies(st, 90); assert.equal(st.skies, 1); assert.equal(st.skyWork, 30); assert.equal(skyView(st).skyEarned, 1); workSkies(st, SKY.work * 9); assert.equal(st.skies, SKY.max); assert.equal(skyView(st).skyLeft, null);
  const w = st.skyWork; assert.ok(w < SKY.work); workSkies(st, 500); assert.equal(st.skyWork, w, '가득 차면 안 셈'); st.skies--; workSkies(st, SKY.work - w); assert.equal(st.skies, SKY.max);
});

test('🔭 짚기: 맞으면 끝(①② 를 바꿔 짚어도) · 틀리면 기회가 줄고, 다 쓰면 같은 별자리가 다른 자리에', () => {
  const R = rng(5), st = fresh(4), s = newSky(st, 'winter', R), miss = s.stars.map((_, i) => i).filter((i) => !s.at.includes(i)); assert.equal(pickSky(st, 0, 0, R), null); assert.equal(pickSky(st, 0, 999, R), null); assert.equal(s.tries, SKY.tries);
  assert.equal(pickSky(st, miss[0], miss[1], R).did, 'miss'); const r = pickSky(st, miss[2], miss[3], R); assert.equal(r.did, 'miss'); assert.ok(r.why.k); assert.equal(st.sky.tries, 1);
  assert.equal(pickSky(st, miss[4], miss[5], R).did, 'cloud'); assert.equal(st.sky.id, s.id); assert.equal(st.sky.tries, SKY.tries); assert.notDeepEqual(st.sky.stars, s.stars); assert.equal(st.skies, 98, '하늘을 더 쓰지 않음');
  const [a, b] = st.sky.at; assert.equal(pickSky(st, b, a, R).did, 'done'); assert.equal(pickSky(st, a, b, R), null, '찾은 뒤엔 못 짚음');
});

test('🔭 틀리면 왜 아닌지: 별 크기 → 두 별 사이 → 지도를 대 보니 빈 별 (그때만 지도를 겹침) · 꼭 닮은 가짜는 따로', () => {
  const seen = {}, R = rng(11);
  for (let k = 0; k < 12; k++) { const s = newSky(fresh(9), 'winter', R), [i, j] = s.chart.marks, d = far(s.chart.pts[i], s.chart.pts[j]) * s.size;
    s.stars.forEach((A, a) => s.stars.forEach((B, b) => { if (a === b) return; const st = { sky: { ...s, tries: 9 } }, r = pickSky(st, a, b, R); if (r.did === 'done') return assert.ok([a, b].every((i) => s.at.includes(i)), '①② 를 정확히 짚어야 찾은 것'); const w = r.why, gap = far(A, B) - d; seen[w.near ? 'near' : w.k] = true;
      if (A[2] !== 2) assert.deepEqual(w, { k: 'size', n: 0, big: A[2] > 2 }); else if (B[2] !== 2) assert.deepEqual(w, { k: 'size', n: 1, big: B[2] > 2 }); else if (w.k === 'gap') assert.equal(w.far, gap > 0); else { assert.ok(Math.abs(gap) < 0.03); assert.equal(w.n, r.fit.filter((x) => !x).length); assert.ok(w.n > 0); } assert.equal(!!r.fit, w.k === 'shape'); })); }
  assert.deepEqual(Object.keys(seen).sort(), ['gap', 'near', 'shape', 'size']);
});

test('🔭 맨 첫 하늘은 연습: 별이 적고 ① 별을 짚어 주며 틀려도 기회가 줄지 않음 · 둘째부터는 직접', () => {
  const R = rng(6), st = fresh(0), s = newSky(st, 'winter', R); assert.ok(s.first && s.help.star === s.at[0] && s.stars.length <= (SHAPES[s.id] || CONSTELLATION[s.id]).pts.length + 5); assert.equal(guideStar(s, R), null, '길잡이별을 쓰지 않음');
  const o = s.stars.map((_, i) => i).filter((i) => !s.at.includes(i)); for (const b of o) { const r = pickSky(st, s.at[0], b, R); if (r.did === 'done') return; assert.equal(r.did, 'miss'); assert.equal(st.sky.tries, SKY.tries); } assert.equal(st.sky, s);
  assert.equal(pickSky(st, ...s.at, R).did, 'done'); st.solved = 1; const n = newSky(st, 'winter', R); assert.ok(!n.first && !n.help);
});

test('⭐ 길잡이별: 처음엔 언저리(별자리가 다 들어옴), 다음엔 ① 별 · 그 뒤엔 안 씀', () => {
  for (let k = 1; k < 20; k++) { const R = rng(k * 13), s = newSky(fresh(9), 'winter', R), [x, y, r] = guideStar(s, R).ring; for (const i of s.at) assert.ok(far(s.stars[i], [x, y]) < r); assert.ok(far([s.spot.cx, s.spot.cy], [x, y]) < 0.12); assert.equal(guideStar(s, R).star, s.at[0]); assert.equal(guideStar(s, R), null); }
  const R = rng(4), st = fresh(4); newSky(st, 'winter', R); guideStar(st.sky, R); const o = st.sky.stars.map((_, i) => i).filter((i) => !st.sky.at.includes(i)); for (let k = 0; k < 6; k += 2) pickSky(st, o[k], o[k + 1], R); assert.equal(st.sky.tries, SKY.tries); assert.ok(st.sky.help.ring && st.sky.help.star == null, '구름이 지나가도 쓴 길잡이별은 그대로');
});

test('🔭 화면에는 무슨 별자리인지도 어디 있는지도 보내지 않음 (찾은 뒤에만) · 찾은 별자리는 또 나오지 않음', () => {
  const st = fresh(9); for (const c of CONSTELLATIONS.winter.slice(0, 6)) st.got[c.id] = c.pts.length;
  for (let k = 1; k < 20; k++) assert.ok(['owl', 'candle'].includes(newSky(st, 'winter', rng(k)).id));
  const v = skyView(st); assert.ok(!JSON.stringify(v).includes(st.sky.id)); for (const k of ['at', 'spot', 'twin', 'id']) assert.equal(v.sky[k], undefined, k); pickSky(st, ...st.sky.at); assert.equal(skyView(st).sky.id, st.sky.id); assert.ok(CONSTELLATION[st.sky.id]);
});

test('🔭 계절을 다 찾은 뒤 또 나온 별자리에는 전에 찾았다는 표시만 (무슨 별자리인지는 여전히 안 보냄)', () => {
  const st = fresh(9); newSky(st, 'winter', rng(3)); assert.equal(skyView(st).sky.known, false);
  for (const c of CONSTELLATIONS.winter) st.got[c.id] = c.pts.length; newSky(st, 'winter', rng(5)); const v = skyView(st); assert.equal(v.sky.known, true); assert.ok(!JSON.stringify(v).includes(st.sky.id));
  pickSky(st, ...st.sky.at); assert.equal(skyView(st).sky.known, false);
});
