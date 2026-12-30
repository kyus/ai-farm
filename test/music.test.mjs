import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TRACKS, Music } from '../public/music.js';
import { BITS } from '../public/sfx.js';

test('🎵 음원: 파일이 있고, 되풀이 자리가 앞뒤가 맞음', () => {
  for (const [name, k] of Object.entries(TRACKS)) {
    const f = new URL(`../public${k.src}`, import.meta.url);
    assert.ok(fs.existsSync(f), name); assert.ok(fs.statSync(f).size < 3e6, `${name}: 너무 큼`);
    for (const s of k.starts || []) assert.ok(s < k.loop[1], name); if (k.next) assert.ok(TRACKS[k.next], name);
    if (k.once) assert.ok(!k.loop && !k.keep, `${name}: 한 번만 흐르는 곡은 되풀이·이어 가기 없음`);
    if (k.loop) assert.ok(k.loop[0] >= 0 && k.loop[1] - k.loop[0] > 30, name);
  }
  assert.ok(fs.existsSync(new URL('../public/assets/music/hits.wav', import.meta.url)));
});

test('🎧 녹음한 소리: 자리가 파일 안에 있고 다른 조각과 겹치지 않음', () => {
  const b = fs.readFileSync(new URL('../public/assets/sounds/bits.wav', import.meta.url)), sec = (b.length - 44) / b.readUInt32LE(28), at = [...new Map(Object.values(BITS).flat().map((x) => [x[0], x])).values()].sort((x, y) => x[0] - y[0]);
  for (const [i, [from, len, gain]] of at.entries()) assert.ok(len > 0 && gain > 0 && gain <= 1 && from + len <= (at[i + 1]?.[0] ?? sec) + .001, String(from));
});

test('🎵 농장 음악: 낮과 저녁에 다른 곡 · 원정에선 원정 곡 · 못 불러오면 직접 연주', () => {
  const m = new Music(); let dusk = false; m.isDusk = () => dusk;
  assert.equal(m.tapeName, 'day'); dusk = true; assert.equal(m.tapeName, 'dusk'); assert.ok(m.taped); m.broken.add('dusk'); assert.equal(m.taped, false); m.theme = 'camp'; assert.equal(m.tapeName, 'camp'); m.theme = 'haechi'; assert.ok(m.taped && m.beat > 0, '숲의 해치 곡 (못 불러오면 보스 곡을 직접 연주)'); assert.ok(TRACKS.day && TRACKS.dusk);
  m.tapes = { day: 1, cave: 1 }; m.marks = { 'tape:day': 9, 'tape:cave': 3 }; m.dropTapes(); assert.deepEqual([m.tapes, m.marks], [{ day: 1 }, { 'tape:day': 9 }], '농장 곡은 이어 감');
});
