// 🐉♨️ 눈꽃 아기 용의 온천: 돌진 → 아뜨뜨 → 호호 → 간보기 → 헤벌레 → 눈 뺑뺑 → 철푸덕 → 정신 차리기
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BITS } from '../public/sfx.js';
import { DIP, DIP_CUES, DIP_T, TOE, dipAt, dipIn, dipLoops, dipSoak, dipSpan, lollAt, reelAt, toeAt } from '../public/dragon-bath.js';

test('장면이 이야기 순서대로 이어지고 끝까지 빈틈이 없음', () => {
  assert.ok(existsSync(new URL('../public/assets/props/dragon-bath.webp', import.meta.url)));
  for (const r of [0, 0.5, 0.999]) {
    const n = dipLoops(r), end = dipSpan(n), way = []; assert.ok(n >= DIP.loops[0] && n <= DIP.loops[1]); assert.ok(dipSoak(n) >= 60 && dipSoak(n) <= 125, `물속에 있는 시간 ${dipSoak(n)}`);
    for (let u = 0; u < end; u += 0.02) { const s = dipAt(u, n); assert.ok(s.v >= 0 && s.q >= 0 && s.q <= 1 && s.heat >= 0 && s.heat <= 1, `${u}`); assert.ok(s.f === -1 || (s.f % 100 >= 0 && s.f < 128)); if (way.at(-1) !== s.at) way.push(s.at); }
    assert.deepEqual(way, ['look', 'charge', 'under', 'burst', 'hot', 'blow', 'toe', 'slide', 'soak', 'climb', 'edge', 'down', 'stagger', 'flop', 'wake', 'up']);
  }
});

test('🔔 물에 빠지는 순간 풍덩 · 튀어나오는 순간 아뜨뜨', () => {
  assert.deepEqual(DIP_CUES.map(([k]) => k), ['plunge', 'hothot']); for (const [k, at] of DIP_CUES) assert.ok(BITS[k]?.length, k);
  assert.deepEqual(DIP_CUES.map(([, at]) => dipAt(at + 0.001, 4).at), ['under', 'burst']); assert.deepEqual(DIP_CUES.map(([, at]) => dipAt(at - 0.001, 4).at), ['charge', 'under']);
});

test('물속: 꾹 참다가 → 어? → 녹아서 헤벌레 → 달아올라 눈이 돎', () => {
  const n = 4, seq = []; let last = -1; for (let u = dipIn; u < dipIn + dipSoak(n); u += 0.02) { const s = dipAt(u, n); if (seq.at(-1) !== s.f) seq.push(s.f); assert.ok(s.heat >= last - 1e-9, '얼굴은 점점 달아오르기만'); last = s.heat; assert.equal(s.dizzy != null, s.f === 11, '눈은 어질어질 칸에서만 돎'); }
  assert.deepEqual(seq.slice(0, 5), [6, 7, 8, 9, 8]); assert.equal(seq.at(-1), 11); assert.equal(dipAt(dipIn + 1, n).heat, 0, '들어가자마자 빨개지지 않음'); assert.equal(dipAt(dipIn + dipSoak(n) - 4, n).heat, 1);
  for (let u = dipIn + dipSoak(n); u < dipSpan(n) - 3.3; u += 0.1) assert.ok(dipAt(u, n).dizzy > 0, '엎어질 때까지 눈이 돎');
});

test('간보기: 한 번 닿고 화들짝 뺐다가 다시 닿은 채로 있음', () => {
  assert.ok(Math.abs(toeAt(0.3)) < 0.1); assert.ok(toeAt(TOE[0]) > 0.98); assert.ok(toeAt(TOE[0] + 0.3) < -0.2, '앗 뜨!'); assert.ok(toeAt(TOE[1]) > 0.98); assert.equal(toeAt(5.1), 1);
  let v = toeAt(0); for (let t = 0; t < 5.2; t += 1 / 60) { const q = toeAt(t); assert.ok(Math.abs(q - v) < 0.4, `${t.toFixed(2)} 초에 툭 튐`); v = q; }
  assert.ok(DIP_T.charge < DIP_T.under && DIP_T.under < DIP_T.burst && DIP_T.toe < DIP_T.slide);
});

test('앗 뜨: 화들짝 뺀 동안만 두 발을 끌어안고, 처음 뛰어들었을 땐 물에 닿자마자 튕겨 나옴', () => {
  const f = (u) => dipAt(u, 3).f, t = DIP_T.toe; assert.equal(f(t + 1), 2); assert.equal(f(t + TOE[0] + 0.2), 13); assert.equal(f(t + 2.4), 13); assert.equal(f(t + 2.8), 2); assert.equal(f(t + TOE[1]), 2);
  assert.ok(DIP_T.burst - DIP_T.under <= 0.25, '물속에 머무르지 않음'); for (let u = DIP_T.hot; u < DIP_T.blow - 1e-6; u += 0.05) assert.equal(f(u + 1e-6), 13, '바위에선 발을 바꿔 가며 뛰지 않음');
});

test('헤벌레: 고개가 앞뒤 표정과 같은 각도에서 이어지고, 넘어가는 동안 끊기지 않음', () => {
  for (const tag of ['drool', 'laugh']) {
    assert.ok(Math.abs(lollAt(tag, 0) + 0.19) < 1e-6); assert.ok(Math.abs(lollAt(tag, 6.4) + 0.19) < 1e-6); let v = lollAt(tag, 0), lo = 9, hi = -9;
    for (let t = 0; t <= 6.4; t += 1 / 60) { const a = lollAt(tag, t); assert.ok(Math.abs(a - v) < 0.01); v = a; lo = Math.min(lo, a); hi = Math.max(hi, a); } assert.ok(lo < -0.2 && hi > 0.1, `${tag}: 왼쪽 ${lo.toFixed(2)} · 오른쪽 ${hi.toFixed(2)}`);
  }
});

test('기우뚱: 나올 때 그림을 갈아 끼우지 않고 한 자세로 이어서 휘청이다가, 점점 크게 기울어 앞으로 풀썩', () => {
  const n = 3, w0 = dipIn + dipSoak(n), end = dipSpan(n), fs = new Set(); let A = reelAt(0), last = 0, big = [0, 0];
  for (let w = 0; dipAt(w0 + w, n).at !== 'flop'; w += 1 / 60) { const s = dipAt(w0 + w, n), R = reelAt(w); fs.add(s.f); assert.equal(s.tag, 'reel'); assert.ok(Math.abs(R.rot - A.rot) < 0.09 && Math.abs(R.head - A.head) < 0.05 && Math.abs(R.step - A.step) < 0.25, `${w.toFixed(2)}초에 튐`); if (!R.fall) big[w < 2.6 ? 0 : 1] = Math.max(big[w < 2.6 ? 0 : 1], Math.abs(R.rot)); A = R; last = w; }
  assert.deepEqual([...fs], [4]); assert.ok(big[1] > big[0]); assert.ok(A.rot > 1, '엎어지기 직전엔 앞으로 크게 기욺'); assert.ok(w0 + last < end);
});

test('자리: 아기 용이 있는 동안 그 자리는 비워 두고, 누가 있으면 다음에 감', () => {
  const s = readFileSync(new URL('../public/scene.js', import.meta.url), 'utf8');
  assert.match(s, /taken\('dragon'\) \|\| taken\(DIP\.seat\)\) return false/); assert.match(s, /!\(k === DIP\.seat && taken\('dragon'\)\)/); assert.match(s, /B\.girl \|\| B\.dragon \|\|/);
});
