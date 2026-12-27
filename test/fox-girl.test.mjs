import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { GIRL, girlAt, girlIn, girlSoak, girlSpan, girlStones } from '../public/fox-girl.js';

test('🦊♨️ 구미호 온천: 여우로 바위에 폴짝 → 변신 → 족욕 → 다시 여우로 내려옴', () => {
  assert.ok(existsSync(new URL('../public/assets/props/gumiho-bath.webp', import.meta.url)));
  assert.equal(girlStones(60, 300).length, 1, '바위 옆이면 돌 하나만'); assert.equal(girlStones(520, 360).length, 4, '앞쪽에서 오면 돌을 차례로'); assert.equal(girlStones(122, 368).length, 1, '되돌아가는 돌은 안 밟음'); assert.deepEqual(girlStones(300, 400).at(-1), GIRL.stones.at(-1));
  for (const [r, n] of [[0, 2], [0.5, 3], [0.999, 5]]) {
    const at = (u) => girlAt(u, dur, n), dur = girlSoak(r), end = girlSpan(dur, n), way = [], frames = new Set(); assert.ok(dur >= 60 && dur <= 130, `${dur}`);
    for (let u = 0; u < end; u += 0.05) { const s = at(u); assert.ok(s.f >= -1 && s.f < 12 && s.v >= -1e-9, `${u}`); if (s.q != null) assert.ok(s.q >= -1e-9 && s.q <= 1 + 1e-9); if (way.at(-1) !== s.at) way.push(s.at); frames.add(s.f); }
    assert.deepEqual(way, ['ground', 'leap', 'rock', 'down', 'seat', 'up', 'rock', 'back', 'ground']); assert.equal(frames.size, 13, '여우와 열두 칸이 모두 나옴');
    assert.equal(at(0).f, -1); assert.equal(at(end - 0.01).f, -1); assert.equal(at(girlIn(n) + dur - 0.01).f, 2, '졸다 말고 뛰어나가지 않음'); for (let u = 0; u < end; u += 0.02) { const s = at(u); if (s.at === 'leap' || s.at === 'back') assert.equal(s.f, -1, '뛰는 건 늘 여우'); }
    for (let u = 0.02, was = at(0); u < end; u += 0.02) { const s = at(u); if ((s.f < 0) !== (was.f < 0)) assert.ok(s.poof > 0.2 && s.poof < 0.4, '모습은 연기 속에서만 바뀜'); was = s; }
  }
});
