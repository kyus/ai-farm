// 캐릭터·작물·아이콘 도트 스프라이트 (문자열 픽셀맵). 외부 이미지 없음.

export const PAL = {
  k: '#2b1d12', // 외곽선
  g: '#2f6b2a', G: '#4f9e36', l: '#8fd14a', L: '#c4ec6e',
  o: '#f08a24', O: '#b9561a', r: '#e0412f', R: '#9a2219',
  y: '#f7d64a', Y: '#c99a24', w: '#fffbe8', W: '#d9d2bf',
  b: '#7a4a22', B: '#4e2e14', m: '#2f6a2a', M: '#86c94c',
  s: '#3f7fcf', S: '#2b5a99', f: '#f2c29a', F: '#d39a72',
  h: '#ecc75c', H: '#b48b2c', a: '#5a3a1e', e: '#1a1410',
  p: '#6b4a2b', c: '#8fd3ff', x: '#9aa3ad', X: '#5f6873',
  n: '#ff6fa6', u: '#5ab0ff',
};

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  return [c, ctx];
}

// 문자열 픽셀 맵 → 캔버스. '.' 은 투명.
export function fromMap(rows, pal = PAL) {
  const w = Math.max(...rows.map((r) => r.length));
  const [c, ctx] = canvas(w, rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ' || !pal[ch]) return;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

const flip = (src) => {
  const [c, ctx] = canvas(src.width, src.height);
  ctx.translate(src.width, 0); ctx.scale(-1, 1); ctx.drawImage(src, 0, 0);
  return c;
};

// ---------------- 작물 ----------------
const STAGE_MAPS = [
  // 0: 씨앗 심음
  ['..e...e..', '.........', '....e....', '.........', '..e...e..'],
  // 1: 새싹
  ['.l...l.', '.Gl.lG.', '..GgG..', '...g...', '...g...'],
  // 2: 어린 줄기
  ['...l.l...', '..lGlGl..', '.lG.G.Gl.', '.G..g..G.', '....g....', '...gGg...', '....g....'],
  // 3: 거의 다 자람 (C = 작물 색 힌트)
  ['....G.G....', '...GlGlG...', '..GlGgGlG..', '.GlGCGCGlG.', '..GgGgGgG..', '.G.GCgCG.G.', '...GgGgG...', '....ggg....', '.....g.....'],
];

const READY_MAPS = {
  carrot: [
    '......G..G......', '.....GlG.GlG....', '......GlGlG.....', '.....G.GlG.G....',
    '.......GGg......', '......oooo......', '......ooOo......', '.......oOo......', '........o.......',
  ],
  tomato: [
    '.....g..g...', '....gGggGg..', '...gGrGGgGg.', '..gGrrRGgrGg', '..gGRrGGrrRg', '...gGGgGRrGg',
    '..gGgrGGgGg.', '..grrRgGgrrg', '..gRrRGgGrRg', '...gGgGGgGg.', '....gGgg.gg.', '......bb....',
  ],
  corn: [
    '.......G........', '......GlG.......', '......GlG..G....', '...G..GyG.Gl....', '...lG.yyYGl.....',
    '....GlyYyG......', '.....GyyYG......', '.....GyYyGG.....', '....GGyyYGlG....', '...Gl.GYyG..G...',
    '..G...GyYG......', '......GGGG......', '.....GlGGlG.....', '....Gl.GG.lG....', '...G...GG...G...',
    '.......GG.......', '.......gg.......',
  ],
  strawberry: [
    '.....g.gg.g.....', '....gGGgGGg.....', '...gGlGGGlGg....', '..gGGwGgrGGGg...', '..gGwywgrRgGg...',
    '..ggGwGgGgGgg...', '.rr.gGGgGgGrr...', 'rRrr.gggg..rRr..', '.rRr.......rr...', '..r.............',
  ],
  pumpkin: [
    '......bg......', '.....gbG......', '....gGb.......', '..ooOoOoOoo...', '.oyoOoyoOooo..',
    'ooyoOoyoOoooO.', 'ooooOooooOooO.', 'OoooOoooOooOO.', '.OOOOOOOOOOO..',
  ],
  watermelon: [
    '....g.G.......', '...gGgGg......', '..mmMmMmMm....', '.mMmMmMmMmMm..', 'mMmMmMmMmMmMm.',
    'mmMmMmMmMmMmm.', '.mmMmMmMmMmm..', '..mmmmmmmmm...',
  ],
};
const HINT = { carrot: 'o', tomato: 'r', corn: 'y', strawberry: 'w', pumpkin: 'o', watermelon: 'M' };

export function buildCrops() {
  const out = {};
  for (const id of Object.keys(READY_MAPS)) {
    const pal = { ...PAL, C: PAL[HINT[id]] };
    out[id] = [...STAGE_MAPS.map((m) => fromMap(m, pal)), fromMap(READY_MAPS[id])];
  }
  return out;
}

// ---------------- 농부 ----------------
const FARMER = {
  down: [
    '....hhhh....', '...hhhhhh...', '.hhhhhhhhhh.', '..HHHHHHHH..', '...affffa...', '...feffef...',
    '...ffFFff...', '....ffff....', '..ssssssss..', '.fssSssSssf.', '.fssssssssf.', '..SSSSSSSS..',
    '...pppppp...', '...pp..pp...', '...pp..pp...', '...BB..BB...',
  ],
  up: [
    '....hhhh....', '...hhhhhh...', '.hhhhhhhhhh.', '..HHHHHHHH..', '...aaaaaa...', '...aaaaaa...',
    '...aaaaaa...', '....ffff....', '..ssssssss..', '.fsssSSsssf.', '.fssssssssf.', '..SSSSSSSS..',
    '...pppppp...', '...pp..pp...', '...pp..pp...', '...BB..BB...',
  ],
  side: [
    '....hhhh....', '...hhhhhh...', '.hhhhhhhhhhh', '..HHHHHHHH..', '...aafffff..', '...aaffeff..',
    '...aafffFf..', '....fffff...', '...ssssss...', '...sssfss...', '...sssfss...', '...SSSSSS...',
    '....pppp....', '....pp.pp...', '....pp.pp...', '....BB.BB...',
  ],
};
// 걷기 2프레임: 다리만 바꿈
const legsB = { down: ['...pp..BB...', '...BB.......'], up: ['...BB..pp...', '.......BB...'], side: ['...pp...pp..', '...BB....BB.'] };

export function buildFarmer() {
  const res = {};
  for (const dir of ['down', 'up', 'side']) {
    const a = fromMap(FARMER[dir]);
    const bRows = [...FARMER[dir]];
    bRows[14] = legsB[dir][0]; bRows[15] = legsB[dir][1];
    const b = fromMap(bRows);
    res[dir] = [a, b];
  }
  res.right = res.side;
  res.left = res.side.map(flip);
  return res;
}

// ---------------- 오브젝트 ----------------
export function buildScarecrow(on) {
  return fromMap([
    `.......${on ? 'y' : 'R'}.......`, '.......k.......', '....kkkkkkk....', '...kWwwwwwWk...',
    `...kw${on ? 'u' : 'X'}www${on ? 'u' : 'X'}wk...`, '...kWwwwwwWk...', '...kWwkkkwWk...', '....kkkkkkk....',
    '.......b.......', '.ooooooooooooo.', '.O..ooOoOoo..O.', '.f...ooooo...f.', '.....oOoOo.....',
    '.....ooooo.....', '......bbb......', '.......b.......', '.......b.......', '.......b.......',
    '.......B.......', '......BBB......',
  ]);
}

// ---------------- 아이콘 ----------------
const ICONS = {
  sun: ['...y.y...', '.y.yyy.y.', '..yyyyy..', 'yyyYyYyyy', '..yyyyy..', '.y.yyy.y.', '...y.y...'],
  water: ['...u...', '..uuu..', '.uucuu.', 'uucuuuu', 'uuuuuuS', '.uuuuS.', '..SSS..'],
  fert: ['..WWW..', '..kWk..', '.kGGGk.', 'kGlGGGk', 'kGGlGGk', 'kGGGGgk', '.kkkkk.'],
  coin: ['..yyyy..', '.yYyyyy.', 'yYyYYyyy', 'yYyYyyyy', 'yYyYYyyy', 'yYyyyyyy', '.yYYYYy.', '..yyyy..'],
};
export function iconURL(name) {
  return fromMap(ICONS[name]).toDataURL();
}
