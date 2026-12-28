import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { GIRL, girlAt, girlIn, girlSoak, girlSpan, girlStones, sweatAt, tailAt, TAIL_POP, TAIL_DONE } from '../public/fox-girl.js';

test('🦊♨️ 구미호 온천: 여우로 바위에 폴짝 → 변신 → 족욕 → 다시 여우로 내려옴', () => {
  assert.ok(existsSync(new URL('../public/assets/props/gumiho-bath.webp', import.meta.url)));
  assert.equal(girlStones(60, 300).length, 1, '바위 옆이면 돌 하나만'); assert.equal(girlStones(520, 360).length, 4, '앞쪽에서 오면 돌을 차례로'); assert.equal(girlStones(122, 368).length, 1, '되돌아가는 돌은 안 밟음'); assert.deepEqual(girlStones(300, 400).at(-1), GIRL.stones.at(-1));
  for (const [r, n] of [[0, 2], [0.5, 3], [0.999, 5]]) {
    const at = (u) => girlAt(u, dur, n), dur = girlSoak(r), end = girlSpan(dur, n), way = [], frames = new Set(); assert.ok(dur >= 60 && dur <= 140, `${dur}`);
    for (let u = 0; u < end; u += 0.05) { const s = at(u); assert.ok(s.f >= -1 && s.f < 25 && s.v >= -1e-9, `${u}`); if (s.q != null) assert.ok(s.q >= -1e-9 && s.q <= 1 + 1e-9); if (way.at(-1) !== s.at) way.push(s.at); frames.add(s.f); }
    assert.deepEqual(way, ['ground', 'leap', 'rock', 'down', 'seat', 'up', 'rock', 'back', 'ground']); assert.equal(frames.size, 26, '여우와 스물다섯 칸이 모두 나옴');
    assert.equal(at(0).f, -1); assert.equal(at(end - 0.01).f, -1); assert.equal(at(girlIn(n) + dur - 0.01).f, 16, '졸다 말고 뛰어나가지 않음'); for (let u = 0; u < end; u += 0.02) { const s = at(u); if (s.at === 'leap' || s.at === 'back') assert.equal(s.f, -1, '뛰는 건 늘 여우'); }
    for (let u = 0.02, was = at(0); u < end; u += 0.02) { const s = at(u); if ((s.f < 0) !== (was.f < 0)) assert.ok(s.poof > 0.2 && s.poof < 0.4, '모습은 연기 속에서만 바뀜'); was = s; }
  }
});

test('🦊💦 물장구: 두 발을 번갈아 차고, 발이 물을 칠 때마다 물이 한 번 튀었다 사라짐', () => {
  const n = 2, dur = girlSoak(0), t0 = girlIn(n), seq = []; let most = 0;
  for (let u = 0; u < dur / 3; u += 0.01) { const s = girlAt(t0 + u, dur, n); if (seq.at(-1) !== s.f) seq.push(s.f); most = Math.max(most, s.hits.length); for (const h of s.hits) assert.ok(h.v >= 0 && h.p > 0); if (s.f === 11 && s.v < 0.05) assert.ok(s.hits.some((h) => h.f === 11 && h.v < 0.06), '발을 내리는 순간에 튐'); if (s.f === 18 && s.v > 1.5) assert.equal(s.hits.length, 0, '졸 땐 잔잔함'); }
  assert.ok(seq.join().includes('8,9,10,11,12,13,10,11,12,13'), seq.join()); assert.ok(seq.join().includes('13,14,15'), '두 발 번쩍으로 끝남'); assert.ok(most >= 3 && most < 10, String(most));
  const show = []; for (let u = 0; u < t0; u += 0.02) { const s = girlAt(u, dur, n); if (s.at === 'rock' && show.at(-1) !== s.f) show.push(s.f); } assert.deepEqual(show, [-1, 0, 1, 2, 3, 4, 5, 6, 7], '변신은 차례대로');
});

test('🦊💤 졸 때 꼬리: 엉덩이 뒤에서 하나씩, 나왔다 물러났다 기어 나오다가 움츠렸다 한꺼번에 뿅', () => {
  const at = (v) => Array.from({ length: 7 }, (_, i) => tailAt(i, v)), lens = (v) => at(v).map((x) => x.len);
  assert.ok(lens(0.5).every((x) => x === 0), '처음엔 다 숨음'); assert.ok(lens(1.8).some((x) => x > 40) && lens(1.8).some((x) => x === 0), '하나씩 나옴');
  for (let i = 0; i < 7; i++) { let back = 0, was = 20; for (let v = 0; v < TAIL_POP - 0.4; v += 0.02) { const { len } = tailAt(i, v); if (!len) continue; assert.ok(Math.abs(len - was) < 5, '갑자기 나타나지 않음'); if (len < was - 1e-6) back++; was = len; } assert.ok(back > 5, '살짝 물러나기도 함'); assert.ok(was > 90, String(was)); }
  assert.ok(lens(TAIL_POP - 0.02).every((x, i) => x < lens(TAIL_POP - 0.4)[i] * 0.7), '터지기 직전에 움츠림');
  assert.ok(at(TAIL_POP + 0.2).every((x) => x.k > 0.95), '뿅'); assert.ok(at(TAIL_DONE).every((x) => Math.abs(x.k - 1) < 0.02), '다 편 그림으로 매끄럽게 바뀜');
});

test('🦊💦 땀: 두 귀를 붙잡고 당황할 때와 꼬리를 들켜 두리번거릴 때만 삐질삐질', () => {
  const n = 2, dur = girlSoak(0), t0 = girlIn(n), on = new Set(); let most = 0;
  for (let u = 0; u < girlSpan(dur, n); u += 0.02) {
    const s = girlAt(u, dur, n), list = sweatAt(u, dur, n); most = Math.max(most, list.length); for (const d of list) assert.ok(d.q >= 0 && d.q < 1);
    if (list.length) on.add(s.f); if (s.f === 6 && s.v > 0.2) assert.ok(list.length, '귀를 붙잡으면 땀'); if (s.tag === 'worry') assert.ok(list.some((d) => d.kind === 'bead'), '두리번거리는 내내 땀');
  }
  assert.ok([...on].every((f) => [6, 7, 16, 19, 21, 22, 23, 24].includes(f)), [...on].join()); assert.ok(most >= 3 && most < 12, String(most)); assert.equal(sweatAt(t0 + 1, dur, n).length, 0, '느긋할 땐 없음');
});
