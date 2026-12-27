// 🗺️ 원정 곡 (직접 지은 곡 · 악기는 music.js): 한 가락(레-라-솔-파)을 야영지·동굴·싸움·보스가 저마다 다르게 연주함.
// 0.20.0 부터 원정 음악은 음원 파일(music.js TRACKS)이고, 여기 곡들은 음원을 못 불러올 때만 연주
// 곡마다 { beats 한 마디 박 수, bars, bpm(m), play(m, t0, 마디, 바퀴), gain 농장 곡과 크기 맞춤 }. m.depth 0~1 얼마나 깊이 왔나 · m.heat 0~1 싸움이 얼마나 무르익었나 → 악기가 쌓임
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const midi = (s) => 12 * (Number(s.at(-1)) + 1) + STEP[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' && s.length === 3 ? -1 : 0);
// '코드 음:박 음:박 …' 을 | 로 나눈 악보 → [[코드, [[박, midi, 길이], …]], …]
export const score = (text) => text.trim().split('|').map((bar) => { const [chord, ...ns] = bar.trim().split(/\s+/); let x = 0; const out = []; for (const n of ns) { const [p, len] = n.split(':'); if (p !== '-') out.push([x, midi(p), Number(len)]); x += Number(len); } return [chord, out]; });
// 코드: [베이스, 화음 넷, 3도 (3 단조 · 4 장조)]
export const CH = { Dm: [38, [62, 65, 69, 74], 3], C: [36, [60, 64, 67, 72], 4], G: [43, [59, 62, 67, 71], 4], F: [41, [60, 65, 69, 72], 4], A: [45, [61, 64, 69, 73], 4], Bb: [46, [58, 62, 65, 70], 4], Eb: [39, [58, 63, 67, 70], 4], Gm: [43, [58, 62, 67, 70], 3], Am: [45, [60, 64, 69, 72], 3] };

export const CAMP = score(`Dm d5:1.5 a5:.5 g5:1 | F f5:2 c5:1 | C e5:1.5 g5:.5 e5:1 | G d5:3 | Bb d5:1 f5:1 bb5:1 | F a5:2 f5:1 | Gm g5:1 f5:1 d5:1 | A e5:2 c#5:1
 | F a5:1.5 bb5:.5 c6:1 | C g5:2 e5:1 | Dm f5:1.5 g5:.5 a5:1 | Bb f5:2 d5:1 | Gm bb5:1 a5:1 g5:1 | Dm a5:1 f5:1 d5:1 | A c#5:1 e5:1 a5:1 | Dm d5:3`);
export const CAVE = score(`Dm d5:1.5 a5:.5 g5:.5 f5:.5 e5:.5 f5:.5 | Dm d5:2 -:1 c5:.5 d5:.5 | G b4:1.5 g5:.5 f5:.5 e5:.5 d5:1 | G d5:3 -:1 | Bb f5:1.5 bb5:.5 a5:.5 g5:.5 f5:1 | C e5:1.5 g5:.5 c6:2 | Dm a5:1 g5:.5 f5:.5 e5:1 d5:1 | A a4:1 c#5:1 e5:2
 | F a5:.5 c6:.5 a5:.5 f5:.5 g5:1 a5:1 | C g5:.5 e5:.5 c5:1 -:2 | Gm bb5:.5 d6:.5 bb5:.5 g5:.5 a5:1 bb5:1 | Dm a5:1 f5:1 -:2 | Eb g5:1 bb5:1 eb6:1.5 d6:.5 | Bb d6:1 bb5:1 f5:2 | Gm g5:.5 a5:.5 bb5:1 a5:.5 g5:.5 d5:1 | A e5:1 c#5:1 a4:2`);
export const BATTLE = score(`Dm d5:.75 a5:.75 g5:.5 f5:.5 e5:.5 f5:.5 g5:.5 | Dm a5:1.5 f5:.5 d5:1 c5:.5 d5:.5 | Bb d5:.75 bb5:.75 a5:.5 g5:.5 f5:.5 g5:.5 a5:.5 | C g5:1.5 e5:.5 c5:1 e5:1 | Dm d5:.75 a5:.75 g5:.5 a5:.5 c6:.5 d6:1 | F c6:1 a5:.5 f5:.5 a5:1 c6:1 | Gm bb5:.5 a5:.5 g5:.5 f5:.5 g5:1 bb5:1 | A a5:1 e5:.5 a5:.5 c#6:2
 | Bb d6:1.5 c6:.5 bb5:1 f5:1 | C e6:1.5 d6:.5 c6:1 g5:1 | Am c6:1 a5:.5 e5:.5 a5:1 c6:1 | Dm d6:2 a5:1 f5:1 | Gm bb5:.75 bb5:.75 a5:.5 g5:1 d6:1 | Eb eb6:1.5 d6:.5 bb5:1 g5:1 | A c#6:.5 a5:.5 e5:.5 a5:.5 c#6:.5 e6:.5 a5:1 | A a5:.5 a5:.5 b5:.5 b5:.5 c#6:.5 c#6:.5 e6:1`);
export const BOSS = score(`Dm d4:1.5 a4:1.5 g#4:.5 f4:.5 | Dm a4:1.5 f4:1.5 d4:1 | Eb eb4:1.5 bb4:1.5 a4:.5 g4:.5 | Eb g4:1 bb4:1 eb5:2 | Dm d5:1.5 c5:.5 a4:1 f4:1 | Bb bb4:1.5 a4:.5 f4:1 d4:1 | Gm g4:.5 a4:.5 bb4:1 d5:1 g5:1 | A a4:1 c#5:1 e5:.5 g5:.5 a5:1
 | Bb d5:2 f5:2 | C e5:2 g5:2 | Dm a5:3 g5:.5 f5:.5 | F a5:1 c6:3 | Eb bb5:2 g5:2 | Gm d6:2 bb5:2 | A c#6:2 a5:1 e5:1 | A a5:1 bb5:.5 a5:.5 c#6:1 e6:1`);

const up = (v, k) => v.map((x) => x + k), soft = () => .88 + Math.random() * .24;

// 🏕️ 모닥불 곁: 통기타 손가락 뜯기 왈츠 + 오카리나, 두 바퀴째엔 피들이 아래에서 받쳐 줌. 풀벌레
function camp(m, t0, n, loop) {
  const b = m.beat, at = (x) => t0 + x * b, [name, mel] = CAMP[n], [root, v] = CH[name];
  m.pluck(root + 12, at(0), b * 2.6, .34); [[.5, 1], [1, 2], [1.5, 3], [2, 2], [2.5, 1]].forEach(([x, k]) => m.pluck(v[k], at(x) + Math.random() * .012, b * 1.3, .19 * soft()));
  if (loop || n >= 8) { m.pad(v, at(0), 3 * b, .022); m.shaker(at(1), .5); m.shaker(at(2), .7); }
  if (loop % 2) { for (const [x, p, len] of mel) m.fiddle(p - 12, at(x), len * b, .5); if (n % 2) m.kalimba(v[3] + 12, at(1.5), .05, true); }
  for (const [x, p, len] of mel) if (!(loop % 2) || n >= 8) m.flute(p, at(x), len * b, .085);
  if (n % 3 === 0) m.cricket(at(Math.random() * 2), .012);
}

// 🌿 동굴 길: 메아리치는 칼림바와 물방울. 얕은 층은 가볍게 → 가운데 층은 손북 → 깊은 층은 낮은 합창
function cave(m, t0, n, loop) {
  const b = m.beat, at = (x) => t0 + x * b, [name, mel] = CAVE[n], [root, v] = CH[name], fl = m.depth < .34 ? 0 : m.depth < .67 ? 1 : 2, B = n >= 8, odd = loop % 2;
  const arp = [[0, 2, 1, 3, 2, 1, 3, 2], [3, 1, 2, 0, 3, 2, 1, 2]][n % 2]; arp.forEach((k, i) => { if (!(B && i % 2 && !fl)) m.kalimba(v[k] + 12, at(i * .5), (i % 4 ? .055 : .09) * soft(), true); });
  if (fl) for (let i = 0; i < 4; i++) m.pluck(v[(i + n) % 4] + (fl > 1 ? 0 : 12), at(i + .25), b * .5, .09 * soft(), .994);
  for (const [x, k, g] of [[0, 12, .3], [1.5, 12, .22], [2.5, 19, .2], [3.5, 24, .14]]) m.bass(root + k, at(x), b * (x ? .45 : 1.1), g);
  for (const [x, f, g] of [[0, 78, .32], [.75, 118, .09], [1.5, 104, .17], [2.5, 88, .24], [3, 132, .1], [3.5, 118, .13]]) if (fl || x === 0 || x === 2.5) m.tom(at(x), f, g * (fl > 1 ? 1.25 : 1));
  for (let i = 0; i < 8; i++) if (fl || i % 2) m.shaker(at(i * .5), (i % 2 ? .75 : .4) * soft()); if (fl && n % 4 === 3) [3, 3.25, 3.5, 3.75].forEach((x, i) => m.tom(at(x), 100 + i * 22, .13 + i * .03));
  if (fl > 1) m.choir(v.slice(0, 3).map((x) => x - 12), at(0), 4 * b, .03); else if (B || odd) m.pad(v, at(0), 4 * b, .03);
  for (const [x, p, len] of mel) { if (B) { m.kalimba(p, at(x), .13, true); if (odd) m.flute(p - 12, at(x), len * b, .05); } else if (odd && n < 4) m.fiddle(p - 12, at(x), len * b, .55); else m.flute(p, at(x), len * b, .095); }
  if (Math.random() < .55) m.drip(at(Math.random() * 4), .05);
}

// ⚔️ 싸움: 달리는 베이스 리프 위로 가락. 바퀴(=싸움)마다 편곡이 돎: 0 피들 · 1 금관과 손뼉(한 음 위) · 2 살금살금 뜯다가 터짐. 무르익을수록 겹침
function battle(m, t0, n, loop) {
  const b = m.beat, at = (x) => t0 + x * b, [name, mel] = BATTLE[n], sty = loop % 3, key = sty === 1 ? 2 : 0, [r0, v0, third] = CH[name], root = r0 + key, v = up(v0, key), h = m.heat, fresh = m.count === 0, sneak = sty === 2 && n < 4 && h < .5, last = n % 8 === 7;
  if (fresh || n === 8) m.crash(at(0), fresh ? .8 : .55);
  [0, 0, 12, 0, third, 0, 5, 7].forEach((k, i) => (sneak ? i % 2 === 0 && m.pluck(root + 12 + k, at(i * .5), b * .3, .3, .99) : m.growl(root + k, at(i * .5), b * .4, i % 2 ? .1 : .16)));
  if (sneak) { m.snap(at(1), .8); m.snap(at(3), .8); m.kick(at(0)); if (n === 3) for (let i = 0; i < 8; i++) m.snare(at(2 + i * .25), .2 + i * .1); }
  else {
    for (const x of h > .6 ? [0, .75, 1.5, 2, 2.75, 3.5] : [0, 1.5, 2, 2.75]) m.kick(at(x)); for (const x of [1, 3]) { m.snare(at(x)); if (sty === 1) m.snap(at(x), 1); }
    for (let i = 0; i < (h > .35 ? 16 : 8); i++) m.hat(at(h > .35 ? i * .25 : i * .5), (i % 4 === 2 ? .8 : .42) * soft()); if (n % 4 === 3) for (const x of last ? [2, 2.25, 2.5, 2.75, 3.25, 3.5, 3.75] : [3.5, 3.75]) { m.snare(at(x), .6); m.tom(at(x), 190 - x * 24, .24); }
    for (const x of [.5, 1.25, 2.5, 3.25]) m.stab(v, at(x), b * .22, .05);
  }
  for (const [x, p, len] of mel) { const q = p + key; if (sneak) { m.kalimba(q, at(x), .15); m.pluck(q - 12, at(x), len * b * .7, .22, .994); } else if (sty === 1) { m.brass(q - 12, at(x), len * b, .1); if (n >= 8 || h > .3) m.fiddle(q, at(x), len * b, .7); } else m.fiddle(q, at(x), len * b, 1.15); if (!sneak && h > .55) m.flute(q + (q > 82 ? 0 : 12), at(x), len * b, .035); }
  if (h > .3 && !sneak) { const c = [v[2], v[1], v[2], v[3]]; c.forEach((p, i) => m.brass(p - 12, at(i + .5), b * .42, .05)); } // 엇박으로 받아치는 낮은 금관
}

// 🗿 보스: 3+3+2 로 찍는 저음과 큰북. 앞 여덟 마디는 묵직한 금관, 뒤 여덟은 합창이 솟음. 반을 넘기면 한 음 올라가고 발이 두 배로
function boss(m, t0, n, loop) {
  const b = m.beat, at = (x) => t0 + x * b, h = m.heat, key = h > .5 ? 2 : 0, [name, mel] = BOSS[n], [r0, v0] = CH[name], root = r0 + key, v = up(v0, key), B = n >= 8, last = n % 4 === 3;
  if (m.count === 0 || n % 8 === 0) { m.crash(at(0), 1); m.boom(at(0), .5); } if (m.count === 0) m.bell(root + 24, at(0), .12);
  for (let i = 0; i < 8; i++) m.growl(root + (i === 3 || i === 6 ? 12 : i === 7 ? 1 : 0), at(i * .5), b * .4, [0, 3, 6].includes(i) ? .2 : .1);
  for (const [x, g] of [[0, .55], [1.5, .46], [3, .5], ...(last ? [[2, .3], [2.5, .34], [3.5, .44], [3.75, .4]] : [[2.5, .2]])]) m.tom(at(x), x >= 3.5 ? 84 : 62, g);
  for (const x of h > .5 ? [0, .5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 1.5, 3]) m.kick(at(x)); m.snare(at(B ? 2 : 1), 1.1); if (!B) m.snare(at(3), 1.1); for (let i = 0; i < 8; i++) m.hat(at(i * .5), i % 2 ? .6 : .3);
  for (const x of [0, 1.5, 3]) m.stab(v, at(x), b * .3, .055); if (n % 2 && !B) [2, 2.25, 2.5, 2.75].forEach((x, i) => m.fiddle(v[i % 4] + 12, at(x), b * .22, .6));
  for (const [x, p, len] of mel) { const q = p + key; if (B) { m.choir([q - 12, q], at(x), len * b, .05); if (h > .3) m.brass(q - 12, at(x), len * b, .07); } else { m.brass(q, at(x), len * b, .11); m.brass(q - 12, at(x), len * b, .07); if (loop % 2 || h > .3) m.fiddle(q + 12, at(x), len * b, .6); } }
  if (!B) m.choir(v.slice(0, 3).map((x) => x - 12), at(0), 4 * b, .022); else for (let i = 0; i < 16; i++) if (i % 4) m.pluck(v[i % 4] + 12, at(i * .25), b * .2, .1, .99);
}

export const TRIP = {
  camp: { beats: 3, bars: CAMP.length, bpm: () => 104, play: camp, keep: 4, gain: 1.45 },
  cave: { beats: 4, bars: CAVE.length, bpm: (m) => 94 + m.depth * 12, play: cave, keep: 4 }, // keep: 돌아오면 끊긴 데서 (네 마디 단위로) 이어 감
  battle: { beats: 4, bars: BATTLE.length, bpm: (m) => 152 + m.heat * 8, play: battle, turn: true, gain: 1.35 }, // turn: 새로 시작할 때마다 다음 편곡
  boss: { beats: 4, bars: BOSS.length, bpm: (m) => 140 + m.heat * 10, play: boss },
};
