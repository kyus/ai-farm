// 아이소메트릭 농장 씬: SVG 에셋(assets/tiles, assets/sprites)을 화면 배율로 래스터화해 그린다.
export const W = 440;
export const H = 270;
const OX = 214, OY = -88;
const TILE_DIR = '/assets/tiles';
const GRID_TILES = true; // true: 칸마다 테두리·두께가 있는 타일(격자 보임), false: 이음매 없는 평평한 타일
const SPRITE_DIR = '/assets/sprites';

export const iso = {
  x: (i, j) => OX + (i - j) * 16,
  y: (i, j) => OY + (i + j) * 8,
  inv: (x, y) => { const a = (x - OX) / 16, b = (y - OY) / 8; return { i: (a + b) / 2, j: (b - a) / 2 }; },
};

// ---- 노이즈 ----
function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.6 + vnoise(x * 2.1, y * 2.1, s + 9) * 0.4;
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 맵 배치 (월드 타일 좌표) ----
const FIELD = { i: 16, j: 12, n: 4 };
const HOUSE = { i: 8, j: 14, w: 2.8, d: 2.8 }; // 문: 왼쪽(앞) 벽 40% 지점 → 광장
const HALL = { i: 23.6, j: 13.9, w: 2.4, d: 3.1 }; // 시계탑 마을회관. 문: 앞벽 42% 지점 → 아래 큰길 끝
const BARN = { i: 14, j: 5.8, w: 2.5, d: 2.2 }; // 문: 앞벽 49% 지점 → 세로 길 시작
const PLAZA = { i0: 7, i1: 14, j0: 17, j1: 20 };
const POND = { i: 22.2, j: 20.5, ri: 2.6, rj: 2.1 };
const WELL = { i: 7.9, j: 19.2 };
const FIRE = { i: 12.4, j: 19.6 };
// 태양광 패널 자리: 상점 레벨마다 한 대씩, 밭 위쪽 풀밭에 두 줄로 (앞줄부터)
const SOLAR_SPOTS = [0, 1].flatMap((r) => [0, 1, 2, 3, 4].map((c) => ({ i: 17.3 + c * 1.05, j: 9.9 - r * 1.25 })));
const STALL = { i: 12.4, j: 15.4, w: 2.6, d: 1.6 }; // 길가에서 광장을 바라봄
const SCARE = { i: 16.6, j: 11.1 };
const DOOR = { i: HOUSE.i + HOUSE.w * 0.4, j: HOUSE.j + HOUSE.d + 0.45 };

// 스프라이트 그리기 배율 (월드 크기에 맞춰 만든 건물·판매대·상자는 1)
const DRAW_SCALE = { farmer: 1.05, crop: 0.72 };
const scaleOf = (name) => DRAW_SCALE[name.split('-')[0]] ?? 1;

const inRect = (i, j, i0, j0, i1, j1) => i >= i0 && i < i1 && j >= j0 && j < j1;
function pathTile(ti, tj) {
  return (
    (tj === 17 && ti >= 14 && ti <= 24) || // 아래 큰길: 광장 → 밭 문 → 시계탑 집 문
    (ti === 17 && tj === 16) || // 밭 문
    (ti === 15 && tj >= 8 && tj <= 16) || // 창고 문 → 밭 옆 → 큰길
    (tj === 11 && ti >= 0 && ti <= 15) || // 숲 쪽 샛길
    (ti === 10 && tj >= 20) // 광장 → 남쪽
  );
}
const plazaTile = (i, j) => inRect(i, j, PLAZA.i0, PLAZA.j0, PLAZA.i1, PLAZA.j1) && !(i >= 13 && j >= 19);
function forestArea(i, j) {
  return i + j < 15 + fbm(i * 0.3, j * 0.3, 21) * 4 || Math.abs(i - j) > 14.5 + fbm(i * 0.3, j * 0.3, 22) * 2;
}
const pondDist = (i, j) => ((i + 0.5 - POND.i) / POND.ri) ** 2 + ((j + 0.5 - POND.j) / POND.rj) ** 2;
function reserved(i, j) {
  return (
    inRect(i, j, FIELD.i - 1, FIELD.j - 1, FIELD.i + FIELD.n + 2, FIELD.j + FIELD.n + 2) ||
    inRect(i, j, HOUSE.i - 1, HOUSE.j - 1, HOUSE.i + HOUSE.w + 1, HOUSE.j + HOUSE.d + 1) ||
    inRect(i, j, BARN.i - 1, BARN.j - 1, BARN.i + BARN.w + 1, BARN.j + BARN.d + 1) ||
    inRect(i, j, HALL.i - 1, HALL.j - 1, HALL.i + HALL.w + 1, HALL.j + HALL.d + 1) ||
    inRect(i, j, 16, 7, 23, 11) || // 태양광 패널
    inRect(i, j, PLAZA.i0 - 1, PLAZA.j0 - 1, PLAZA.i1 + 1, PLAZA.j1 + 1) ||
    pondDist(i, j) < 2.6 ||
    pathTile(i, j) || pathTile(i + 1, j) || pathTile(i, j + 1) || pathTile(i - 1, j) || pathTile(i, j - 1)
  );
}

export const plotIJ = (n) => ({ i: FIELD.i + (n % FIELD.n), j: FIELD.j + Math.floor(n / FIELD.n) });

const SAYINGS = {
  harvest: ['수확이다!', '잘 컸네~', '팔러 가자!', '대풍년!'],
  plant: ['쑥쑥 자라라', '심었다!', '물 많이 먹어~'],
  fert: ['비료 듬뿍!', '빨리 크자!'],
  usage: ['Claude가 일한다!', '토큰 비가 온다~', '오늘도 열일 중!', '햇빛 충전!'],
  idle: ['날씨 좋다~', '흠흠~♪', '다음엔 뭘 심지?', '…'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 일러스트 건물 이미지 (tools/extract-sprite.py 로 추출).
// 이미지 속 바닥 모서리 좌표(px): front = 앞(아래) 모서리, left = 왼쪽 모서리. 창문 불빛·굴뚝 연기도 이미지 px.
const IMG_BUILDINGS = {
  house: {
    src: '/assets/buildings/house-farm.webp', def: HOUSE, front: [392, 761], left: [70, 600],
    glows: [[125, 430], [235, 470], [118, 592], [345, 300], [440, 485], [570, 495], [660, 462], [268, 642]], smoke: [535, 70],
  },
  barn: {
    src: '/assets/buildings/barn.webp', def: BARN, front: [348, 640], left: [76, 504], glows: [[190, 300]],
  },
  stall: {
    src: '/assets/buildings/stall.webp', def: STALL, front: [295, 440], left: [47, 345],
    glows: [[272, 292]],
  },
  hall: {
    src: '/assets/buildings/house-clock.webp', def: HALL, front: [350, 840], left: [65, 697],
    glows: [[118, 462], [232, 512], [425, 722], [560, 718], [640, 690], [255, 272], [350, 268], [268, 665]], smoke: [580, 258],
  },
};

// 일러스트 나무: 이미지 + 밑동 앵커(px). 변형마다 폭(논리 px)·좌우반전·색조를 달리해 한 장으로 여러 그루를 만든다
const IMG_TREES = {
  round: { src: '/assets/nature/tree-round.webp', ax: 180, ay: 372, crown: 0.36 },
  pine: { src: '/assets/nature/tree-pine.webp', ax: 152, ay: 410, crown: 0.3 },
  bush: { src: '/assets/nature/bush.webp', ax: 100, ay: 188, crown: 0.45 },
  well: { src: '/assets/buildings/well.webp', ax: 150, ay: 341, crown: 0 },
  scarecrow: { src: '/assets/props/scarecrow.webp', ax: 127, ay: 300, crown: 0 },
  barrel: { src: '/assets/props/barrel.webp', ax: 60, ay: 145, crown: 0 },
  crate: { src: '/assets/props/crate.webp', ax: 80, ay: 129, crown: 0 },
  campfire: { src: '/assets/props/campfire.webp', ax: 110, ay: 88, crown: 0 },
  solar: { src: '/assets/props/solar.webp', ax: 117, ay: 187, crown: 0 },
  fence: { src: '/assets/props/fence.webp', ax: 0, ay: 0, crown: 0, raw: true },
};
const TREE_VARIANTS = {
  'tree-round-0': { img: 'round', w: 34 },
  'tree-round-1': { img: 'round', w: 40, flip: true },
  'tree-round-2': { img: 'round', w: 37, flip: true },
  'tree-round-3': { img: 'round', w: 43 },
  'tree-pine-0': { img: 'pine', w: 24 },
  'tree-pine-1': { img: 'pine', w: 27, flip: true },
  'tree-pine-2': { img: 'pine', w: 30 },
  bush: { img: 'bush', w: 20 },
  well: { img: 'well', w: 42 },
  'scarecrow-off': { img: 'scarecrow', w: 30 },
  'scarecrow-on': { img: 'scarecrow', w: 30, filter: 'drop-shadow(0 0 14px #ffd84a) brightness(1.12)' },
  barrel: { img: 'barrel', w: 10 },
  crate: { img: 'crate', w: 14 },
  campfire: { img: 'campfire', w: 30 },
  solar: { img: 'solar', w: 30 },
  'tree-orange': { img: 'round', w: 38, filter: 'hue-rotate(-62deg) saturate(1.35) brightness(1.05)' },
  'tree-yellow': { img: 'round', w: 34, flip: true, filter: 'hue-rotate(-38deg) saturate(1.3) brightness(1.1)' },
};

async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export class Scene {
  constructor(canvas, { onPlotClick, onHover, floatLayer, groundCanvas }) {
    this.cv = canvas;
    this.gcv = groundCanvas;
    this.ctx = canvas.getContext('2d');
    this.onPlotClick = onPlotClick;
    this.onHover = onHover;
    this.floatLayer = floatLayer;
    this.k = 2;
    this.state = null;
    this.particles = [];
    this.hover = -1;
    this.t = 0;
    this.lastSay = 0;
    this.ready = false;

    this.trees = this.plantForest();
    this.fence = this.buildFence();
    this.clouds = [0, 1, 2].map((n) => ({ x: n * 200 - 60, y: 40 + n * 90, r: 50 + n * 10, v: 4 + n }));
    this.critters = [0, 1, 2, 3].map((n) => ({ i: 6 + n * 4, j: 12 + (n % 2) * 6, ph: n * 2 }));
    this.farmer = { i: DOOR.i, j: DOOR.j + 0.3, tgt: null, queue: [], dir: 'down', frame: 0, wait: 1.5, inside: false, anim: 0 };

    canvas.addEventListener('mousemove', (e) => this.mouse(e));
    canvas.addEventListener('mouseleave', () => { this.hover = -1; this.onHover(null); });
    canvas.addEventListener('click', (e) => {
      const n = this.plotAt(e);
      if (n >= 0) this.onPlotClick(n);
    });
    this.load();
  }

  // ---------- 에셋 ----------
  async load() {
    const [tm, sm] = await Promise.all([
      fetch(`${TILE_DIR}/tiles.json`).then((r) => r.json()),
      fetch(`${SPRITE_DIR}/sprites.json`).then((r) => r.json()),
    ]);
    this.tileMeta = tm;
    this.spriteMeta = sm;
    this.tileImgs = {};
    this.spriteImgs = {};
    await Promise.all([
      ...tm.tiles.map(async (n) => (this.tileImgs[n] = await loadImage(`${TILE_DIR}/${n}.svg`))),
      ...Object.keys(sm.sprites).map(async (n) => (this.spriteImgs[n] = await loadImage(`${SPRITE_DIR}/${n}.svg`))),
      ...Object.entries(IMG_BUILDINGS).map(async ([n, b]) => (this.spriteImgs[`img-${n}`] = await loadImage(b.src))),
      ...Object.entries(IMG_TREES).map(async ([n, t]) => (this.spriteImgs[`img-tree-${n}`] = await loadImage(t.src))),
    ]);
    this.rasterize();
    this.ready = true;
  }

  setScale(cssScale) {
    this.k = cssScale * (window.devicePixelRatio || 1);
    this.cv.width = Math.round(W * this.k);
    this.cv.height = Math.round(H * this.k);
    if (this.ready) this.rasterize();
  }

  // 현재 배율로 SVG 를 한 번씩 비트맵으로 만들어 둔다
  rasterize() {
    const k = this.k;
    const S = this.spriteMeta.scale;
    this.sp = {};
    for (const [name, m] of Object.entries(this.spriteMeta.sprites)) {
      const ds = scaleOf(name);
      const lw = (m.w / S) * ds, lh = (m.h / S) * ds;
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(lw * k));
      c.height = Math.max(1, Math.ceil(lh * k));
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(this.spriteImgs[name], 0, 0, c.width, c.height);
      this.sp[name] = { c, w: lw, h: lh, ax: (m.ax / S) * ds, ay: (m.ay / S) * ds, ds, m };
    }
    // 일러스트 나무
    for (const [name, v] of Object.entries(TREE_VARIANTS)) {
      if (IMG_TREES[v.img].raw) continue;
      const t = IMG_TREES[v.img], img = this.spriteImgs[`img-tree-${v.img}`];
      const s = img.width / v.w;
      const lw = v.w, lh = img.height / s;
      const c = document.createElement('canvas');
      c.width = Math.ceil(lw * k); c.height = Math.ceil(lh * k);
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      if (v.filter) cx.filter = v.filter;
      if (v.flip) { cx.translate(c.width, 0); cx.scale(-1, 1); }
      cx.drawImage(img, 0, 0, c.width, c.height);
      const ax = (v.flip ? img.width - t.ax : t.ax) / s;
      this.sp[name] = { c, w: lw, h: lh, ax, ay: t.ay / s, ds: 1, m: { r: lw * t.crown * S } };
    }
    // 울타리 한 칸: 이미지 속 가운데 기둥(A) → 오른쪽 기둥(B) 구간을 잘라 쓴다
    {
      const img = this.spriteImgs['img-tree-fence'];
      const F = { x0: 262, y0: 100, x1: 488, y1: 382, ax: 303, ay: 333, bx: 525, by: 400, postH: 223, postX1: 342 };
      const sx = 16 / (F.bx - F.ax), sy = 15 / F.postH;
      const shear = (8 - (F.by - F.ay) * sy) / (F.bx - F.ax) / sx; // 이미지 기울기 → 아이소 2:1
      const cut = (x1) => {
        const c = document.createElement('canvas');
        c.width = Math.ceil((x1 - F.x0) * sx * k); c.height = Math.ceil((F.y1 - F.y0) * sy * k);
        const cx = c.getContext('2d');
        cx.imageSmoothingQuality = 'high';
        cx.drawImage(img, F.x0, F.y0, x1 - F.x0, F.y1 - F.y0, 0, 0, c.width, c.height);
        return { c, x: (F.x0 - F.ax) * sx, y: (F.y0 - F.ay) * sy, w: (x1 - F.x0) * sx, h: (F.y1 - F.y0) * sy };
      };
      this.fenceArt = { span: cut(F.x1), post: cut(F.postX1), shear };
    }
    // 일러스트 건물: 왼쪽 벽 밑변 길이 = 발자국 w 타일이 되도록 축소하고, 뒤쪽 모서리(i,j)를 앵커로
    for (const [name, b] of Object.entries(IMG_BUILDINGS)) {
      const img = this.spriteImgs[`img-${name}`];
      const { w, d } = b.def;
      const s = (b.front[0] - b.left[0]) / (w * 16); // 이미지 px / 논리 px
      const axp = b.front[0] - (w - d) * 16 * s, ayp = b.front[1] - (w + d) * 8 * s;
      const lw = img.width / s, lh = img.height / s;
      const c = document.createElement('canvas');
      c.width = Math.ceil(lw * k); c.height = Math.ceil(lh * k);
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, 0, 0, c.width, c.height);
      const rel = ([x, y]) => [((x - axp) / s) * S, ((y - ayp) / s) * S];
      const sp = { c, w: lw, h: lh, ax: axp / s, ay: ayp / s, ds: 1, m: { glows: b.glows.map(rel), smoke: b.smoke && rel(b.smoke) } };
      this.sp[name] = sp;
      this.sp[`${name}-night`] = sp;
    }
    // 왼쪽을 보는 농부 = 오른쪽 스프라이트 좌우 반전
    for (const fr of [0, 1]) {
      const src = this.sp[`farmer-right-${fr}`];
      const c = document.createElement('canvas');
      c.width = src.c.width; c.height = src.c.height;
      const cx = c.getContext('2d');
      cx.translate(c.width, 0); cx.scale(-1, 1); cx.drawImage(src.c, 0, 0);
      this.sp[`farmer-left-${fr}`] = { ...src, c, ax: src.w - src.ax };
    }
    this.renderGround();
  }

  drawSprite(name, x, y) {
    const s = this.sp[name];
    if (!s) return;
    this.ctx.drawImage(s.c, x - s.ax, y - s.ay, s.w, s.h);
  }

  // ---------- 바닥 ----------
  tileType(i, j) {
    const pd = pondDist(i, j);
    if (pd < 1) return 'water';
    if (pd < 1.9) return 'sand';
    const fi = i - FIELD.i, fj = j - FIELD.j;
    if (fi >= 0 && fj >= 0 && fi < FIELD.n && fj < FIELD.n) {
      const n = fj * FIELD.n + fi;
      if (n < (this.state?.plots.length || 0)) return this.state?.boosted ? 'soil-wet' : 'soil';
      return 'grass';
    }
    if (plazaTile(i, j)) return hash(i, j, 31) < 0.3 ? 'stone' : 'stone-quad';
    if (pathTile(i, j)) return 'path';
    return 'grass';
  }

  tileImage(t, i, j) {
    if (GRID_TILES) {
      if (t === 'grass' && !forestArea(i + 0.5, j + 0.5) && hash(i, j, 32) < 0.08) return 'grass-flowers';
      return t;
    }
    const fv = this.tileMeta.flatVariants || {};
    if (t === 'grass' && !forestArea(i + 0.5, j + 0.5) && hash(i, j, 32) < 0.08 && fv['grass-flowers']) return `grass-flowers-flat-${Math.floor(hash(i, j, 33) * fv['grass-flowers'])}`;
    if (fv[t]) return `${t}-flat-${Math.floor(hash(i, j, 34) * fv[t])}`;
    return t;
  }

  renderGround() {
    const k = this.k;
    const { tileWidth: TWs, tileHeight: THs, depth, pad } = this.tileMeta;
    const f = 32 / TWs;
    const cv = this.gcv;
    cv.width = Math.round(W * k);
    cv.height = Math.round(H * k);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const tw = (TWs + pad * 2) * f, th = (THs + depth + pad * 2) * f;
    const cache = {};
    const img = (name) => {
      if (!cache[name]) {
        const c = document.createElement('canvas');
        c.width = Math.ceil(tw * k); c.height = Math.ceil(th * k);
        c.getContext('2d').drawImage(this.tileImgs[name], 0, 0, c.width, c.height);
        cache[name] = c;
      }
      return cache[name];
    };
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = '#6db441';
    ctx.fillRect(0, 0, W, H);
    const cells = [];
    for (let sum = -12; sum < 80; sum++) for (let i = sum + 12; i >= -12; i--) {
      const j = sum - i;
      const x = iso.x(i, j), y = iso.y(i, j);
      if (x < -40 || x > W + 40 || y < -20 || y > H + 10) continue;
      cells.push([i, j, x, y]);
    }
    const kind = (t) => (t.startsWith('grass') ? 'grass' : t.startsWith('soil') ? 'soil' : t.startsWith('stone') ? 'stone' : t);
    for (const [i, j, x, y] of cells) {
      const name = this.tileImage(this.tileType(i, j), i, j);
      // 이음매 없는 타일은 살짝 크게 그려 안티앨리어싱 틈을 메운다
      const g = name.includes('-flat-') ? 0.35 : 0;
      const sink = GRID_TILES && name === 'water' ? 7 * f : 0; // 물은 한 단 낮게
      ctx.drawImage(img(name), x - (TWs / 2 + pad) * f - g, y - pad * f - g / 2 + sink, tw + g * 2, th + g);
    }
    // 숲 그늘
    ctx.fillStyle = 'rgba(15,50,15,.26)';
    ctx.beginPath();
    for (const [i, j, x, y] of cells) {
      if (!forestArea(i + 0.5, j + 0.5) || this.tileType(i, j) !== 'grass') continue;
      ctx.moveTo(x, y); ctx.lineTo(x + 16, y + 8); ctx.lineTo(x, y + 16); ctx.lineTo(x - 16, y + 8); ctx.closePath();
    }
    ctx.fill();
    // 지형이 바뀌는 경계에만 외곽선, 물가엔 안쪽 그림자
    ctx.lineCap = 'round';
    const P = (a, b) => [iso.x(a, b), iso.y(a, b)];
    for (const [i, j] of GRID_TILES ? [] : cells) {
      const t = kind(this.tileType(i, j));
      if (t === 'stone' || t === 'soil') continue; // 자체 외곽선 있음
      const edges = [
        [this.tileType(i, j - 1), P(i, j), P(i + 1, j), true],
        [this.tileType(i - 1, j), P(i, j), P(i, j + 1), true],
        [this.tileType(i + 1, j), P(i + 1, j), P(i + 1, j + 1), false],
        [this.tileType(i, j + 1), P(i, j + 1), P(i + 1, j + 1), false],
      ];
      for (const [nt, a, b, far] of edges) {
        if (kind(nt) === t) continue;
        if (t === 'water' && far) {
          ctx.strokeStyle = 'rgba(10,40,80,.45)'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(a[0], a[1] + 1.3); ctx.lineTo(b[0], b[1] + 1.3); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(29,26,23,.7)'; ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    this.groundKey = this.groundStateKey();
  }

  groundStateKey() {
    return `${this.state?.plots.length || 0}:${this.state?.boosted ? 1 : 0}`;
  }

  // ---------- 정적 오브젝트 ----------
  plantForest() {
    const R = rng(77);
    const round = ['tree-round-0', 'tree-round-1', 'tree-round-2', 'tree-round-3'];
    const pine = ['tree-pine-0', 'tree-pine-1', 'tree-pine-2'];
    const trees = [];
    for (let i = -6; i < 40; i++) for (let j = -6; j < 40; j++) {
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      if (x < -40 || x > W + 40 || y < -10 || y > H + 70) continue;
      if (reserved(i, j)) continue;
      const forest = forestArea(i + 0.5, j + 0.5);
      // 건물 바로 앞(아래쪽)엔 키 큰 나무를 두지 않아 건물을 가리지 않게
      if (!forest && [HOUSE, BARN, HALL, STALL].some((b) => inRect(i, j, b.i - 1, b.j - 1, b.i + b.w + 2.5, b.j + b.d + 2.5))) continue;
      if (R() > (forest ? 0.5 : 0.035)) continue;
      const r = R();
      let name;
      if (r < 0.04) name = 'tree-orange';
      else if (r < 0.07) name = 'tree-yellow';
      else if (r < (forest ? 0.42 : 0.2)) name = pine[Math.floor(R() * 3)];
      else name = round[Math.floor(R() * 4)];
      trees.push({ name, x: x + (R() - 0.5) * 10, y: y + (R() - 0.5) * 6 });
    }
    for (let n = 0; n < 14; n++) {
      const i = 4 + Math.floor(R() * 22), j = 4 + Math.floor(R() * 22);
      if (reserved(i, j) || forestArea(i, j)) continue;
      trees.push({ name: 'bush', x: iso.x(i + 0.5, j + 0.5), y: iso.y(i + 0.5, j + 0.5) });
    }
    return trees;
  }

  buildFence() {
    const segs = [];
    const { i: fi, j: fj, n } = FIELD;
    const add = (a, b, gate = false) => { if (!gate) segs.push({ a, b, base: Math.max(iso.y(a.i, a.j), iso.y(b.i, b.j)) - 3 }); };
    for (let k = 0; k < n; k++) {
      add({ i: fi + k, j: fj }, { i: fi + k + 1, j: fj });
      add({ i: fi, j: fj + k }, { i: fi, j: fj + k + 1 });
      add({ i: fi + k, j: fj + n }, { i: fi + k + 1, j: fj + n }, k === 1);
      add({ i: fi + n, j: fj + k }, { i: fi + n, j: fj + k + 1 });
    }
    // 어느 구간의 시작점도 아닌 끝점(모서리·문 옆)엔 기둥만
    const key = (p) => `${p.i},${p.j}`;
    const starts = new Set(segs.map((g) => key(g.a)));
    const ends = new Map(segs.map((g) => [key(g.b), g.b]));
    for (const [k2, p] of ends) if (!starts.has(k2)) segs.push({ a: p, post: true, base: iso.y(p.i, p.j) - 3 });
    return segs;
  }

  drawFenceSeg(s) {
    const ctx = this.ctx, F = this.fenceArt;
    if (!F) return;
    const part = s.post ? F.post : F.span;
    const dir = s.b && s.b.j > s.a.j ? -1 : 1; // j 방향(왼쪽 아래)은 좌우 반전
    ctx.save();
    ctx.translate(iso.x(s.a.i, s.a.j), iso.y(s.a.i, s.a.j));
    ctx.transform(dir, F.shear, 0, 1, 0, 0);
    ctx.drawImage(part.c, part.x, part.y, part.w, part.h);
    ctx.restore();
  }


  // ---------- 상태/이벤트 ----------
  setState(s) {
    const prev = this.state;
    this.state = s;
    if (this.ready && this.groundKey !== this.groundStateKey()) this.renderGround();
    if (!prev) return;
    s.plots.forEach((p, n) => {
      const q = prev.plots[n];
      if (!q) return;
      const crop = q.crop && s.crops.find((c) => c.id === q.crop);
      const harvested = crop && q.progress >= crop.grow && (!p.crop || p.progress < q.progress);
      if (harvested) this.harvestFx(n, crop);
      else if (p.crop && !q.crop) this.plantFx(n);
      else if (crop && p.crop === q.crop && p.progress - q.progress > crop.grow * 0.3) this.fertFx(n);
    });
  }

  plotCenter(n) {
    const { i, j } = plotIJ(n);
    return { x: iso.x(i + 0.5, j + 0.5), y: iso.y(i + 0.5, j + 0.5) };
  }

  usage(gain) {
    const drops = Math.min(50, Math.ceil(gain.water * 2));
    for (let n = 0; n < drops; n++) {
      const c = this.plotCenter(Math.floor(Math.random() * 16));
      const gx = c.x + (Math.random() - 0.5) * 24, gy = c.y + (Math.random() - 0.5) * 10;
      this.particles.push({ k: 'rain', x: gx - 20, y: gy - 80 - Math.random() * 60, gx, gy, life: 3 });
    }
    for (let n = 0; n < Math.min(18, Math.ceil(gain.sun / 2)); n++) {
      const c = this.plotCenter(Math.floor(Math.random() * 16));
      this.particles.push({ k: 'spark', x: c.x + (Math.random() - 0.5) * 24, y: c.y - Math.random() * 14, life: 0.7 + Math.random() * 0.7, d: Math.random() * 0.8 });
    }
    this.float(`+☀️${gain.sun.toFixed(0)}  +💧${gain.water.toFixed(0)}`, iso.x(SCARE.i, SCARE.j), iso.y(SCARE.i, SCARE.j) - 30, '#fff6b0');
    if (this.t - this.lastSay > 8 && Math.random() < 0.4) this.say(pick(SAYINGS.usage));
  }

  sendFarmer(n) {
    if (this.farmer.inside) return;
    const { i, j } = plotIJ(n);
    const tgt = j - FIELD.j >= 2 ? { i: i + 0.5, j: FIELD.j + FIELD.n + 0.5 } : { i: FIELD.i + FIELD.n + 0.5, j: j + 0.5 };
    this.farmer.queue = [tgt];
    this.farmer.tgt = null;
    this.farmer.wait = 0;
  }

  harvestFx(n, crop) {
    const c = this.plotCenter(n);
    const ex = iso.x(STALL.i + 1.2, STALL.j + STALL.d), ey = iso.y(STALL.i + 1.2, STALL.j + STALL.d) - 14;
    this.particles.push({ k: 'fly', name: `crop-${crop.id}-4`, sx: c.x, sy: c.y, ex, ey, t: 0, dur: 1.1, life: 1.1 });
    this.float(`+${crop.sell}🪙`, c.x, c.y - 18, '#ffe066');
    this.sendFarmer(n);
    if (Math.random() < 0.5) this.say(pick(SAYINGS.harvest));
  }

  plantFx(n) {
    const c = this.plotCenter(n);
    for (let k = 0; k < 10; k++) this.particles.push({ k: 'dust', x: c.x, y: c.y, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 30, life: 0.5 });
    this.sendFarmer(n);
    if (Math.random() < 0.35) this.say(pick(SAYINGS.plant));
  }

  fertFx(n) {
    const c = this.plotCenter(n);
    for (let k = 0; k < 12; k++) this.particles.push({ k: 'bubble', x: c.x + (Math.random() - 0.5) * 20, y: c.y, vy: -12 - Math.random() * 16, life: 1 });
    this.sendFarmer(n);
    this.say(pick(SAYINGS.fert));
  }

  float(text, x, y, color) {
    const el = document.createElement('div');
    el.className = 'pfloat';
    el.innerHTML = text.replace(/🪙|☀\uFE0F?|💧/gu, (m) => `<img class="ic" src="/assets/sprites/icon-${m === '🪙' ? 'coin' : m === '💧' ? 'water' : 'sun'}.svg" alt="">`);
    el.style.left = `${(x / W) * 100}%`;
    el.style.top = `${(y / H) * 100}%`;
    el.style.color = color;
    this.floatLayer.append(el);
    setTimeout(() => el.remove(), 1600);
  }

  say(text) {
    if (this.farmer.inside) return;
    this.lastSay = this.t;
    this.bubble?.remove();
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    this.floatLayer.append(el);
    this.bubble = el;
    setTimeout(() => { el.remove(); if (this.bubble === el) this.bubble = null; }, 2600);
  }

  // ---------- 입력 ----------
  toLocal(e) {
    const r = this.cv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  plotAt(e) {
    const p = this.toLocal(e);
    const { i, j } = iso.inv(p.x, p.y);
    const ti = Math.floor(i) - FIELD.i, tj = Math.floor(j) - FIELD.j;
    if (ti < 0 || tj < 0 || ti >= FIELD.n || tj >= FIELD.n) return -1;
    return tj * FIELD.n + ti;
  }
  mouse(e) {
    const n = this.plotAt(e);
    this.hover = n;
    this.cv.style.cursor = n >= 0 ? 'pointer' : 'default';
    this.onHover(n >= 0 ? n : null, e.clientX, e.clientY);
  }

  // ---------- 시간 ----------
  daylight() {
    const d = new Date();
    const h = d.getHours() + d.getMinutes() / 60;
    if (h >= 7 && h < 17.5) return { night: 0, dusk: 0 };
    if (h >= 17.5 && h < 20) { const k = (h - 17.5) / 2.5; return { night: k, dusk: Math.sin(k * Math.PI) }; }
    if (h >= 5 && h < 7) { const k = 1 - (h - 5) / 2; return { night: k, dusk: Math.sin(k * Math.PI) * 0.6 }; }
    return { night: 1, dusk: 0 };
  }

  updateFarmer(dt, isNight) {
    const f = this.farmer;
    const home = { i: DOOR.i, j: DOOR.j };
    if (isNight && !f.inside && !f.goingHome) { f.goingHome = true; f.queue = [home]; f.tgt = null; f.wait = 0; }
    if (!isNight && f.inside) { f.inside = false; f.goingHome = false; f.i = home.i; f.j = home.j + 0.2; f.dir = 'down'; f.wait = 1.5; }
    if (f.inside) return;
    if (!f.tgt) {
      if (f.queue.length) f.tgt = f.queue.shift();
      else if (f.wait > 0) { f.wait -= dt; f.frame = 0; return; }
      else if (f.goingHome) {
        if (Math.hypot(f.i - home.i, f.j - home.j) < 0.1) { f.inside = true; this.bubble?.remove(); return; }
        f.tgt = home;
      } else {
        f.wait = 2 + Math.random() * 4;
        f.tgt = this.randomSpot();
        if (Math.random() < 0.15 && this.t - this.lastSay > 10) this.say(pick(SAYINGS.idle));
      }
    }
    // 격자를 따라 i 먼저, 그다음 j. 화면 기준: +i 오른쪽 아래, -i 왼쪽 위, +j 왼쪽 아래(정면), -j 오른쪽 위(뒷모습)
    const sp = 1.6 * dt;
    const di = f.tgt.i - f.i, dj = f.tgt.j - f.j;
    if (Math.abs(di) > 0.01) { f.i += Math.sign(di) * Math.min(Math.abs(di), sp); f.dir = di > 0 ? 'right' : 'left'; }
    else if (Math.abs(dj) > 0.01) { f.j += Math.sign(dj) * Math.min(Math.abs(dj), sp); f.dir = dj > 0 ? 'down' : 'up'; }
    else { f.i = f.tgt.i; f.j = f.tgt.j; f.tgt = null; f.frame = 0; return; }
    f.anim += dt;
    f.frame = Math.floor(f.anim / 0.18) % 2;
  }

  randomSpot() {
    const s = this.state;
    const ready = s ? s.plots.map((p, n) => [p, n]).filter(([p]) => p.crop && p.progress >= s.crops.find((c) => c.id === p.crop).grow) : [];
    if (ready.length && Math.random() < 0.4) {
      const { i } = plotIJ(ready[Math.floor(Math.random() * ready.length)][1]);
      return { i: i + 0.5, j: FIELD.j + FIELD.n + 0.5 };
    }
    const spots = [
      { i: 17.5, j: 16.6 }, { i: 18.5, j: 16.6 }, { i: 20.5, j: 14.5 }, { i: 20.5, j: 13.2 },
      { i: STALL.i + 1.3, j: STALL.j + STALL.d + 0.6 }, { i: WELL.i + 1.2, j: WELL.j + 0.4 }, { i: FIRE.i - 0.3, j: FIRE.j + 0.9 },
      { i: POND.i - 3.2, j: POND.j - 0.5 }, { i: 13.5, j: 12.5 }, { i: DOOR.i + 0.6, j: DOOR.j + 0.8 },
    ];
    return spots[Math.floor(Math.random() * spots.length)];
  }

  // ---------- 그리기 ----------
  frame(dt) {
    this.t += dt;
    const ctx = this.ctx;
    ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!this.ready) return;
    const s = this.state;
    const light = this.daylight();
    const night = light.night > 0.4;
    const S = this.spriteMeta.scale;
    this.updateFarmer(dt, light.night > 0.75);
    // 날씨: 0 맑음 ~ 1 비. 목표값으로 천천히 바뀜
    this.rain = (this.rain ?? this.weatherTarget()) + (this.weatherTarget() - (this.rain ?? 0)) * Math.min(1, dt * 0.4);
    const rain = this.rain, fire = Math.max(0, 1 - rain * 1.6); // 비가 오면 불이 먼저 꺼진다

    // 연못 반짝임
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let n = 0; n < 6; n++) {
      const ph = (this.t * 0.5 + n * 1.3) % 3;
      if (ph > 1.6) continue;
      const pi = POND.i - 1.6 + (n % 3) * 1.4, pj = POND.j - 1 + Math.floor(n / 3) * 1.3;
      ctx.beginPath(); ctx.ellipse(iso.x(pi, pj) + ph * 2, iso.y(pi, pj), ph < 0.8 ? 2 : 1.2, 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 그림자 (빛은 왼쪽 위)
    ctx.fillStyle = 'rgba(10,40,10,.25)';
    for (const tr of this.trees) {
      const sp = this.sp[tr.name];
      const r = ((sp.m.r || 30) / S) * sp.ds;
      ctx.beginPath(); ctx.ellipse(tr.x + 4, tr.y, r * 0.95, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(10,30,10,.22)';
    for (const b of [HOUSE, BARN, HALL]) {
      const bx = iso.x(b.i + b.w, b.j), by = iso.y(b.i + b.w, b.j), cx = iso.x(b.i + b.w, b.j + b.d), cy = iso.y(b.i + b.w, b.j + b.d);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(cx + 24, cy + 3); ctx.lineTo(bx + 28, by + 2); ctx.fill();
    }

    // 잠긴 밭 표시
    const plots = s?.plots.length || 0;
    ctx.setLineDash([1.5, 1.5]);
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 0.6;
    for (let n = plots; n < FIELD.n * FIELD.n; n++) {
      const { i, j } = plotIJ(n);
      const x = iso.x(i, j), y = iso.y(i, j);
      ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + 10, y + 8); ctx.lineTo(x, y + 13); ctx.lineTo(x - 10, y + 8); ctx.closePath(); ctx.stroke();
    }
    ctx.setLineDash([]);

    // 깊이 정렬
    const draw = [];
    const put = (name, x, y, base = y) => draw.push({ base, f: () => this.drawSprite(name, x, y) });
    if (s) {
      s.plots.forEach((p, n) => {
        if (!p.crop) return;
        const c = s.crops.find((c) => c.id === p.crop);
        const ratio = p.progress / c.grow;
        const stage = ratio >= 1 ? 4 : Math.min(3, Math.floor(ratio * 4));
        const pc = this.plotCenter(n);
        const bob = stage === 4 ? Math.sin(this.t * 3 + n) * 0.6 : 0;
        put(`crop-${p.crop}-${stage}`, pc.x, pc.y + 3 + bob, pc.y + 3);
        if (stage === 4 && Math.random() < dt * 0.6) this.particles.push({ k: 'spark', x: pc.x + (Math.random() - 0.5) * 14, y: pc.y - 4 - Math.random() * 8, life: 0.6, d: 0 });
      });
    }
    for (const seg of this.fence) draw.push({ base: seg.base, f: () => this.drawFenceSeg(seg) });
    for (const tr of this.trees) put(tr.name, tr.x, tr.y);
    const bld = (name, def) => {
      const x = iso.x(def.i, def.j), y = iso.y(def.i, def.j);
      put(name, x, y, iso.y(def.i + def.w, def.j + def.d) - 4);
      return { x, y, sp: this.sp[name] };
    };
    const house = bld(night ? 'house-night' : 'house', HOUSE);
    const barn = bld(night ? 'barn-night' : 'barn', BARN);
    const hall = bld('hall', HALL);
    const stall = bld('stall', STALL);
    const at = (name, i, j) => put(name, iso.x(i, j), iso.y(i, j));
    at('well', WELL.i, WELL.j);
    at('campfire', FIRE.i, FIRE.j);
    {
      const fx = iso.x(FIRE.i, FIRE.j), fy = iso.y(FIRE.i, FIRE.j);
      if (fire > 0.03) draw.push({ base: fy + 0.01, f: () => this.drawFlame(fx, fy - 3, s?.boosted, fire) });
    }
    // 태양광 패널: 상점 레벨 수만큼. 새로 생기면 반짝
    const solarLv = Math.min(SOLAR_SPOTS.length, s?.upgrades?.find((u) => u.id === 'solar')?.level || 0);
    SOLAR_SPOTS.slice(0, solarLv).forEach((p) => at('solar', p.i, p.j));
    if (this.solarShown !== undefined && solarLv > this.solarShown) {
      for (let n = this.solarShown; n < solarLv; n++) {
        const p = SOLAR_SPOTS[n], x = iso.x(p.i, p.j), y = iso.y(p.i, p.j);
        for (let k = 0; k < 10; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 22, life: 0.8, d: k * 0.05 });
      }
    }
    if (s) this.solarShown = solarLv;
    at('crate', HOUSE.i + HOUSE.w + 1.1, HOUSE.j + 0.6);
    at(s?.boosted && Math.floor(this.t * 3) % 2 === 0 ? 'scarecrow-on' : 'scarecrow-off', SCARE.i, SCARE.j);

    const f = this.farmer;
    if (!f.inside) {
      const fx = iso.x(f.i, f.j), fy = iso.y(f.i, f.j);
      put(`farmer-${f.dir}-${f.frame}`, fx, fy);
      if (this.bubble) {
        this.bubble.style.left = `${(fx / W) * 100}%`;
        this.bubble.style.top = `${((fy - 20) / H) * 100}%`;
      }
    }
    draw.sort((a, b) => a.base - b.base);
    for (const d of draw) d.f();

    // 모닥불 / 굴뚝 연기
    const fx0 = iso.x(FIRE.i, FIRE.j), fy0 = iso.y(FIRE.i, FIRE.j) - 3;
    // 불똥 + 옅은 연기 (불꽃 자체는 drawFlame)
    if (Math.random() < dt * 5 * fire) this.particles.push({ k: 'flame', x: fx0 + (Math.random() - 0.5) * 6, y: fy0 - 8, life: 0.6 + Math.random() * 0.4, max: 1 });
    // 연기: 맑은 날엔 옅게, 비 오는 날(불 꺼짐)엔 진한 회색 연기가 자욱하게
    if (Math.random() < dt * (0.8 + rain * 5)) this.particles.push({ k: 'smoke', x: fx0 + (Math.random() - 0.5) * 4, y: fy0 - 14 + fire * 0, life: 2.4 + rain, max: 2.4 + rain, wet: rain > 0.5 });
    // 비로 모이는 물: 연못 위에 10초마다 +💧 표시
    if (s?.weather === 'rain' && this.t - (this.lastRainFloat ?? 0) > 10) {
      this.lastRainFloat = this.t;
      this.float(`+💧${(s.rainWater * 10).toFixed(1)}`, iso.x(POND.i, POND.j), iso.y(POND.i, POND.j) - 14, '#bfe6ff');
    }
    // 빗줄기
    for (let n = Math.floor(rain * dt * 220 + Math.random()); n > 0; n--) {
      const gx = Math.random() * (W + 40) - 20, gy = Math.random() * (H + 20);
      this.particles.push({ k: 'rain', x: gx - 20, y: gy - 80 - Math.random() * 60, gx, gy, life: 3 });
    }
    const hs = house.sp;
    if (hs.m.smoke && Math.random() < dt * 1.5) this.particles.push({ k: 'smoke', x: house.x + hs.m.smoke[0] / S, y: house.y + hs.m.smoke[1] / S, life: 2.8, max: 2.8 });

    this.drawParticles(dt);

    // 호버 커서
    if (this.hover >= 0) {
      const { i, j } = plotIJ(this.hover);
      ctx.strokeStyle = this.hover < plots ? '#fffbe0' : '#ffb0a0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(iso.x(i, j), iso.y(i, j)); ctx.lineTo(iso.x(i + 1, j), iso.y(i + 1, j));
      ctx.lineTo(iso.x(i + 1, j + 1), iso.y(i + 1, j + 1)); ctx.lineTo(iso.x(i, j + 1), iso.y(i, j + 1));
      ctx.closePath(); ctx.stroke();
    }

    // 비: 흐린 하늘
    if (rain > 0.01) { ctx.fillStyle = `rgba(55,65,90,${0.3 * rain})`; ctx.fillRect(0, 0, W, H); }
    // 구름 그림자
    ctx.fillStyle = `rgba(10,30,20,${0.08 + rain * 0.1})`;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x - c.r * 2 > W) c.x = -c.r * 2;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.4, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + c.r * 0.7, c.y + 6, c.r * 0.6, c.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 나비 / 반딧불
    for (const b of this.critters) {
      b.ph += dt;
      const bx = iso.x(b.i, b.j) + Math.sin(b.ph * 0.7) * 40, by = iso.y(b.i, b.j) + Math.sin(b.ph * 1.3) * 12 - 10;
      if (light.night > 0.6) {
        ctx.fillStyle = `rgba(230,255,120,${0.5 + 0.5 * Math.sin(b.ph * 4)})`;
        ctx.beginPath(); ctx.arc(bx, by, 0.8, 0, Math.PI * 2); ctx.fill();
      } else if (light.night < 0.4) {
        const wing = 0.5 + Math.abs(Math.sin(b.ph * 14)) * 1.3;
        ctx.fillStyle = b.i > 12 ? '#ffffff' : '#ffd84a';
        ctx.strokeStyle = 'rgba(29,26,23,.8)'; ctx.lineWidth = 0.3;
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + sx * wing * 0.7, by, wing * 0.7, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      }
    }

    // 낮/밤
    if (light.dusk > 0) { ctx.fillStyle = `rgba(255,120,50,${0.16 * light.dusk})`; ctx.fillRect(0, 0, W, H); }
    if (light.night > 0) {
      ctx.fillStyle = `rgba(14,22,70,${0.55 * light.night})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const glow = (x, y, r, a) => {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, `rgba(255,190,90,${a * light.night})`); g.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const b of [house, barn, hall, stall]) for (const [gx, gy] of b.sp.m.glows || []) glow(b.x + gx / S, b.y + gy / S, 14, 0.35);
      if (fire > 0.03) glow(fx0, fy0 - 4, (40 + Math.sin(this.t * 9) * 2 + Math.sin(this.t * 23) * 1.5) * (0.5 + fire * 0.5), (0.42 + Math.sin(this.t * 13) * 0.05) * fire);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      switch (p.k) {
        case 'rain':
          if (p.y < p.gy) {
            p.y += 170 * dt; p.x += 42 * dt;
            ctx.strokeStyle = 'rgba(200,230,255,.95)'; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 1.2, p.y + 5); ctx.stroke();
          } else {
            if (!p.hit) { p.hit = true; p.life = 0.2; }
            ctx.strokeStyle = 'rgba(200,235,255,.8)'; ctx.lineWidth = 0.5;
            ctx.beginPath(); ctx.ellipse(p.gx, p.gy, Math.max(0.2, 2 - p.life * 5), 0.8, 0, 0, Math.PI * 2); ctx.stroke();
          }
          break;
        case 'spark': {
          if (p.d > 0) { p.d -= dt; p.life += dt; break; }
          const x = p.x, y = p.y - (0.8 - p.life) * 6, r = 1.6 * Math.min(1, p.life * 2);
          ctx.fillStyle = '#fff6a0';
          ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.3, y - r * 0.3); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.3, y + r * 0.3);
          ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.3, y + r * 0.3); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.3, y - r * 0.3); ctx.fill();
          break;
        }
        case 'dust':
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt;
          ctx.fillStyle = '#b38a55'; ctx.beginPath(); ctx.arc(p.x, p.y, 0.7, 0, Math.PI * 2); ctx.fill();
          break;
        case 'bubble':
          p.y += p.vy * dt;
          ctx.strokeStyle = '#c4ec6e'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.arc(p.x, p.y, 0.9, 0, Math.PI * 2); ctx.stroke();
          break;
        case 'flame': {
          const k = 1 - p.life / p.max;
          ctx.fillStyle = k < 0.3 ? '#fff2a0' : k < 0.6 ? '#ffb030' : '#e0502a';
          ctx.beginPath(); ctx.arc(p.x + Math.sin(k * 9 + p.x) * 1.5, p.y - k * 12, Math.max(0.2, (1 - k) * 2.2), 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'smoke': {
          const k = 1 - p.life / p.max;
          ctx.fillStyle = p.wet ? `rgba(150,150,158,${0.7 * (1 - k)})` : `rgba(230,230,235,${0.55 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(p.x + Math.sin(k * 6 + p.x) * 3 + k * 10, p.y - k * 28, (1 + k * 3) * (p.wet ? 1.4 : 1), 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'fly': {
          p.t += dt;
          const k = Math.min(1, p.t / p.dur);
          this.drawSprite(p.name, p.sx + (p.ex - p.sx) * k, p.sy + (p.ey - p.sy) * k - Math.sin(k * Math.PI) * 34);
          break;
        }
      }
    }
  }

  // 일렁이는 카툰 불꽃: 혀 모양 불꽃 3겹(바깥 주황 → 노랑 → 흰 노랑), 높이·휘어짐이 계속 출렁인다
  // 날씨: 30분 단위로 약 20% 확률로 비 (서버와 같은 규칙, 비 오는 동안 💧 자동 수집) (같은 시간대엔 새로고침해도 같은 날씨). ?weather=rain|clear 로 고정 가능
  weatherTarget() {
    const q = new URLSearchParams(location.search).get('weather');
    if (q === 'rain') return 1;
    if (q === 'clear') return 0;
    if (this.state?.weather) return this.state.weather === 'rain' ? 1 : 0; // 서버 기준 (비 → 💧 수집)
    return hash(Math.floor(Date.now() / 1800000), 7, 99) < 0.2 ? 1 : 0;
  }

  drawFlame(x, y, boost, amt = 1) {
    const ctx = this.ctx, t = this.t, big = (boost ? 1.3 : 1) * amt;
    const tongues = [
      { dx: -3.4, w: 3.0, h: 8.5, p: 0.0 },
      { dx: 3.3, w: 3.0, h: 9.5, p: 2.1 },
      { dx: 0, w: 4.4, h: 14, p: 4.2 },
    ];
    const live = tongues.map((g) => ({
      ...g,
      h: g.h * big * (1 + 0.14 * Math.sin(t * 7.3 + g.p) + 0.08 * Math.sin(t * 13.7 + g.p * 1.7)),
      sway: 1.3 * Math.sin(t * 5.1 + g.p) + 0.6 * Math.sin(t * 11.3 + g.p * 2.3),
    }));
    const path = (g, k) => {
      const w = g.w * (0.35 + 0.65 * k) * big, h = g.h * k, cx = x + g.dx * k;
      const tx = cx + g.sway * k, ty = y - h;
      ctx.moveTo(cx - w, y);
      ctx.bezierCurveTo(cx - w * 1.15, y - h * 0.45, tx - w * 0.4, ty + h * 0.32, tx, ty);
      ctx.bezierCurveTo(tx + w * 0.4, ty + h * 0.32, cx + w * 1.15, y - h * 0.45, cx + w, y);
      ctx.quadraticCurveTo(cx, y + w * 0.6, cx - w, y);
    };
    ctx.save();
    ctx.lineJoin = 'round';
    // 바깥 불꽃: 진한 외곽선 → 채우기
    ctx.beginPath(); for (const g of live) path(g, 1);
    ctx.strokeStyle = '#5a1d0c'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = '#e8572a'; ctx.fill();
    for (const [k, col] of [[0.74, '#ff9a2e'], [0.5, '#ffd84d'], [0.26, '#fff6cf']]) {
      ctx.beginPath(); for (const g of live) path(g, k);
      ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
  }

  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
