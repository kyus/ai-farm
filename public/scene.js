// 아이소메트릭 농장 씬: SVG 에셋(assets/tiles, assets/sprites)을 화면 배율로 래스터화해 그린다.
// 화면(캔버스)의 논리 크기. 브라우저 창 크기에 따라 setSize 가 바꾼다
import { tr, t, msg } from './i18n.js';
import { drawSneeze, SNEEZE_S } from './snow-sneeze.js';
import { drawBreath, warmBreath, breathPose, breathMouth, BREATH_PIVOT, BREATH_ART, BREATH_TAIL } from './frost-breath.js';
import { drawEgg, drawHatch, drawHatchFx, drawRim, eggStage, EGG_AT, HATCH } from './snow-egg.js';
import { drawGrow, LAP_S } from './legend-glow.js';
import { FISH_KINDS, rollFish, fishWhen } from './fish.js';
import { LAKE, LAKE_CLEAR, shoreDist, startPondDist, isLake, largestWater, shoreTiles, setLakeOpen, isLakeOpen, lakeDist, wheelReach, wheelFront } from './water.js';
import { FRONTIER, FRONTIER_BY_ID, FRONTIER_HINT_LV, MEADOW, inMeadow, CLIFF, behindCliff, inCliffStream, MOSS, LANDS, MOSS_GLADES, MOSS_GIANTS, MOSS_GATE, mossOpenAt, mossTrailDist, inMossLand } from './frontier.js';
import { PEN_KINDS, PEN_STRESS, PEN_CALM, penMoods, penRing, penSpreadPlan } from './pens.js';
import { GROUND_STYLES, GROUND_BY_ID, BASE_STYLES, BASE_STYLE_OF } from './grounds.js';
import { RELICS, RELIC_PIECES } from './relics.js';
import { TROPHIES, EXP_EGG, WAKE_FAST, wakeLeft, growPct } from './expedition.js';
import { tintHat } from './hat-tint.js';
import { GIRL, girlAt, girlSoak, girlSpan, girlStones, sweatAt, drawFoxGirl } from './fox-girl.js';
import { sprGain } from './field-tools.js';
import { DIP, dipAt, dipLoops, dipSpan, drawDragonBath } from './dragon-bath.js';
import { PEARL_SEQ, PEARL_LEN, PEARL_FLY, PEARL_R, drawPearl, drawOrb, drawOrbGlow } from './fox-pearl.js';
import { SNOWMAN_KINDS, snowmanKind, currentSeason, treeFilter, seasonTreeArt, recolorBlossom, recolorLeaves, flowerRate, critterCount, grassFilter, winterImage, snowTile, seasonParticles, drawSeasonParticle, seasonTint } from './season.js';
export let W = 440;
export let H = 270;
const OX = 214, OY = -88;
// 월드 범위(논리 px). 화면(W×H)은 이 안을 카메라로 비춘다. 처음 보이는 화면 = (0,0)~(W,H)
const WORLD_BASE = Object.freeze({ x0: -460, y0: -300, x1: 900, y1: 540 });
const WORLD = { ...WORLD_BASE }; // 쓸 수 있는 땅 (놓기·걷기·베기 경계) — 🗺️ 개척지가 열리면 그쪽으로 넓어짐 (applyFrontier)
const ZONE_OPEN = new Set(); // 열린 개척지 id
const ZONE_SHOWN = new Set(FRONTIER.map((z) => z.id)); // 🗺️ 그리는 개척지: 잠긴 곳도 안개 아래 희미하게 늘 그림 (쓰임은 WORLD 경계가 막음)
// 열린 개척지만큼 넓힌 월드 경계
function frontierWorld(open) {
  const w = { ...WORLD_BASE };
  for (const z of LANDS) if (open.has(z.id)) {
    if (z.dir === 'west') w.x0 -= z.grow; else if (z.dir === 'east') w.x1 += z.grow;
    else if (z.dir === 'north') w.y0 -= z.grow; else if (z.dir === 'south') w.y1 += z.grow;
  }
  return w;
}
const VIEW = frontierWorld(ZONE_SHOWN); // 개척지까지 다 연 땅 — 잠긴 곳은 안개 아래 (🍄 이끼 숲은 열려야 넓어짐: applyFrontier)
const DRAW_PAD = 170; // 땅·숲·안개를 VIEW 너머로 더 그리는 px (상단 바·패널 너머로 화면을 밀어도 빈 곳이 안 보이게)
const DRAW = { x0: VIEW.x0 - DRAW_PAD, y0: VIEW.y0 - DRAW_PAD, x1: VIEW.x1 + DRAW_PAD, y1: VIEW.y1 + DRAW_PAD };
const drawBox = () => ({ x0: VIEW.x0 - DRAW_PAD, y0: VIEW.y0 - DRAW_PAD, x1: VIEW.x1 + DRAW_PAD, y1: VIEW.y1 + DRAW_PAD });
const MOSS_X = WORLD_BASE.x1, MOSS_LIFT = 3.4; // 🍄 이끼 숲이 시작되는 화면 x · 열릴 때 구름이 걷히는 초
// 늘 초록인 칸인지: 이끼 숲 땅 (눈밭과 만나는 가장자리는 들쭉날쭉)
const mossAt = (i, j) => ZONE_SHOWN.has('moss') && i - j > 38 && i - j >= 43 + (fbm(i * 0.22, j * 0.22, 71) - 0.5) * 9;
// 🍄 큰 버섯이 밤에 빛나는 자리 (밑점에서 논리 px · 작은 것은 그만큼 줄여서)
const TEAL_GLOW = '120,240,225', PURPLE_GLOW = '196,160,255';
const GIANT_LAMPS = { teal: [[0, -50, 44, TEAL_GLOW, 0.6]], purple: [[-1, -51, 42, PURPLE_GLOW, 0.62]], family: [[0, -55, 36, TEAL_GLOW, 0.58], [25, -33, 23, TEAL_GLOW, 0.5], [35, -12, 14, PURPLE_GLOW, 0.5]] };
const topY = (x) => (ZONE_OPEN.has('moss') && x > MOSS_X ? VIEW.y0 : WORLD.y0); // 쓸 수 있는 땅의 위쪽 끝 (🍄 이끼 숲은 북쪽 개척지와 상관없이 끝까지)
const mossXY = (x, y) => { const d = (x - OX) / 16, s = (y - OY) / 8; return mossAt((s + d) / 2, (s - d) / 2); };
const FOG_PEEK = 130; // 🌫️ 잠긴 개척지 쪽으로 카메라가 더 갈 수 있는 px (구름 속 숲 몇 줄까지만)
const FOG_LIFT = 1.6; // 🌫️ 개척지가 열릴 때 구름이 그쪽으로 슉 밀려나며 걷히는 초
// 카메라 범위: 쓸 수 있는 땅 + 잠긴 쪽으로 FOG_PEEK 만큼
function camWorld() {
  const w = { ...WORLD };
  if (ZONE_OPEN.has('moss')) w.y0 = VIEW.y0;
  for (const z of FRONTIER) if (!ZONE_OPEN.has(z.id)) {
    if (z.dir === 'west') w.x0 = Math.max(VIEW.x0, w.x0 - FOG_PEEK); else if (z.dir === 'east') w.x1 = Math.min(VIEW.x1, w.x1 + FOG_PEEK);
    else if (z.dir === 'north') w.y0 = Math.max(VIEW.y0, w.y0 - FOG_PEEK); /* 이끼 숲이 열렸으면 이미 끝까지 */ else if (z.dir === 'south') w.y1 = Math.min(VIEW.y1, w.y1 + FOG_PEEK);
  }
  return w;
}
// 남은 시간 'H:MM' (공사 팻말)
// 큰 값 줄여 쓰기 (app.js fmtCost 와 같이 버림 · '.0' 뺌): 1.5B · 700M · 12.3k
const fmtBig = (c) => (c >= 1e9 ? `${Math.floor(c / 1e8) / 10}B` : c >= 1e6 ? `${Math.floor(c / 1e5) / 10}M` : c >= 1e4 ? `${Math.floor(c / 1e2) / 10}k` : `${c}`);
const fmtLeft = (ms) => { const m = Math.ceil(ms / 60_000); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
const inBaseWorld = (x, y, m = 0) => x >= WORLD_BASE.x0 - m && x <= WORLD_BASE.x1 + m && y >= WORLD_BASE.y0 - m && y <= WORLD_BASE.y1 + m;
const HOME = { x: 220, y: 135 }; // 처음 화면 가운데 (마을 중심)
const zMin = () => { const v = camWorld(); return Math.max(0.5, W / (v.x1 - v.x0), H / (v.y1 - v.y0)); };
const Z_MAX = 2.4;
const GROUND_CHUNK = 128;
const TILE_DIR = '/assets/tiles';
const GRID_TILES = true; // true: 칸마다 테두리·두께가 있는 타일(격자 보임), false: 이음매 없는 평평한 타일
const SPRITE_DIR = '/assets/sprites';
const WORKER_DIR = '/assets/sprites3d'; // 🧱 일꾼 그림 (블렌더 렌더, AI_Farm_blender/make_sprites.sh)
const isWorkerSprite = (n) => /^(farmer|codex)-/.test(n);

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
const FIELD = { i: 16, j: 12, n: 4 }; // 첫 구획의 기본 자리 (처음 숲을 심을 때만 사용)
// 밭 구획들(각 4×4). 서버 state.fields → setState 에서 반영. 칸 번호 n → 구획 n/16 의 n%16 번째
const FN = 4, FP = FN * FN;
const FIELDS = [{ i: FIELD.i, j: FIELD.j }];
const inField = (i, j, f, pad = 0) => inRect(i, j, f.i - pad, f.j - pad, f.i + FN + pad, f.j + FN + pad);
const fieldIndexAt = (i, j, pad = 0) => FIELDS.findIndex((f) => inField(i, j, f, pad));
// 장식이 막히는 밭 칸: 밭 안쪽 + 울타리 문 바로 앞 한 칸 (울타리는 밭 테두리 선 위라 바깥 칸은 비어 있음)
const gateOf = (f) => ({ i: f.i + 1, j: f.j + FN });
// 밭이 실제로 차지하는 영역(울타리는 테두리 선 위)과 문 앞 칸이 사각형 [a0,a1)×[b0,b1) 과 겹치는지
const fieldHits = (f, a0, b0, a1, b1, g = 0) => {
  const gt = gateOf(f), over = (x0, y0, x1, y1) => a0 < x1 + g && a1 > x0 - g && b0 < y1 + g && b1 > y0 - g;
  return over(f.i, f.j, f.i + FN, f.j + FN) || over(gt.i, gt.j, gt.i + 1, gt.j + 1);
};
// 칸 (i,j) → (a,c) 로 한 걸음: 밭 경계(울타리)를 넘는다면 그 밭의 문을 지날 때만 됨
const crossOK = (i, j, a, c) => {
  if (fenceBlocks(i, j, a, c)) return false; // 🪵 꾸미기 울타리는 문으로만
  const f1 = fieldIndexAt(i, j), f2 = fieldIndexAt(a, c);
  if (f1 === f2) return true;
  if (f1 >= 0 && f2 >= 0) return false; // 붙어 있는 두 밭 사이 울타리
  const f = FIELDS[f1 >= 0 ? f1 : f2], g = gateOf(f);
  const [ii, ij, oi, oj] = f1 >= 0 ? [i, j, a, c] : [a, c, i, j]; // 밭 안 칸, 밭 밖 칸
  return oi === g.i && oj === g.j && ii === g.i && ij === g.j - 1;
};
const fieldBlocks = (i, j) => fieldIndexAt(i, j) >= 0 || FIELDS.some((f) => { const g = gateOf(f); return g.i === i && g.j === j; });
// 🧱 꾸미기 울타리 조각 기준점 (이미지 px). post: 밑면 가운데(ax, ay)·너비 w. 벽·문짝: 두께 가운데 밑선의 왼쪽 끝(xl, yl) → 오른쪽 끝(xr, yr)
// (앞 모서리가 아니라 두께 가운데라야 변 위에 섬 — 가장 낮은 앞 모서리에서 옆면 두께의 반만큼 뒤로 잰 값).
// 화면에선 꼭짓점마다 기둥 하나, 변마다 벽 하나 — 벽 양 끝을 변의 두 꼭짓점 쪽에 맞추고(더 낮은 끝이 더 낮은 꼭짓점으로, 필요하면 좌우 반전)
// 기울기는 아이소 2:1 로 맞춤 (가이드대로 그려 거의 그대로). 문짝은 경첩 쪽(hinge) 기둥을 축으로 열림
const FENCE_KIT = {
  // 나무: 가로대 두 줄이 땅에서 떠 있음(rails) → 벽엔 밑동 그늘·접지선 없이 땅 그림자만. 기준점은 가이드 좌표 그대로
  wood: { rails: true, post: { ax: 43, ay: 235, w: 72 }, a: { xl: 16, yl: 169, xr: 256, yr: 289 }, b: { xl: 21, yl: 289, xr: 261, yr: 170 }, gate: { xl: 16, yl: 183, xr: 256, yr: 302, hinge: 'l' } },
  picket: { post: { ax: 35, ay: 220, w: 59 }, a: { xl: 12, yl: 167, xr: 262, yr: 294 }, b: { xl: 13, yl: 293, xr: 261, yr: 166 }, gate: { xl: 10, yl: 168, xr: 257, yr: 293, hinge: 'l' } },
  stone: { post: { ax: 67, ay: 228, w: 122 }, a: { xl: 28, yl: 170, xr: 275, yr: 304 }, b: { xl: 28, yl: 304, xr: 275, yr: 170 }, gate: { xl: 8, yl: 171, xr: 263, yr: 300, hinge: 'l' } },
  hedge: { post: { ax: 90, ay: 217, w: 169 }, a: { xl: 40, yl: 155, xr: 288, yr: 284 }, b: { xl: 40, yl: 284, xr: 288, yr: 155 }, gate: { xl: 7, yl: 164, xr: 260, yr: 293, hinge: 'l' } },
};
// 가이드(fence-guide.png)대로 그린 그림: 벽 길이 = 기둥 가운데 → 다음 기둥 가운데 = 아이소 한 변
for (const K of Object.values(FENCE_KIT)) K.s = 16 / Math.abs(K.a.xr - K.a.xl);
// 꾸미기 울타리 변 (서버 state.fences): "i,j,L" = 칸 (i,j) 의 왼쪽 아래 변((i,j+1)~(i+1,j+1), 칸 (i,j+1) 과 사이),
// "i,j,R" = 오른쪽 아래 변((i+1,j)~(i+1,j+1), 칸 (i+1,j) 과 사이). 값 'wood' | 'picket' | … , 문은 '-gate'
let FENCES = {};
// 🌉 조립식 다리 조각 (가이드 bridge-kit-guide.png: 칸 한 변 16 논리 px = 가이드 256 px, 높이 1 논리 px = 16 px).
// 그림은 가이드를 상자(box: 왼쪽 위)로 잘라 1/2 로 줄인 것 → 그림 px (u, v) = 가이드 (box + 2·(u, v)).
// o: 그 조각을 칸에 놓을 때 칸 위 꼭짓점(땅 높이)이 되는 가이드 점. 모든 조각은 ↘ (축 i) 로 그려져 있고, 축 j 는 좌우로 뒤집음
const BRIDGE_PIECES = {
  deck: { o: [768, 384], box: [300, 180] },      // 한 칸 바닥판
  rail: { o: [1280, 384], box: [1160, 180] },    // 한 칸 난간 (칸 뒤쪽 변 위, 앞쪽은 칸 한 줄 앞으로)
  post: { o: [2304, 384], box: [2180, 140] },    // 난간 기둥 (칸 경계마다)
  'end-up': { o: [512, 1024], box: [60, 800] },  // 첫 칸: 바닥판 + 둑에서 올라오는 경사 (칸 밖으로 0.4칸)
  'end-low': { o: [1536, 1024], box: [1180, 800] }, // 끝 칸: 바닥판 + 둑으로 내려가는 계단
  pier: { o: [2560, 1024], box: [2160, 880] },   // 칸 경계 밑 교각
};
export const BRIDGE_KINDS = ['wood', 'stone', 'garden'];
const BRIDGE_DECK_FLIP = new Set(['garden']); // 정원다리 바닥판은 붉은 테가 칸 앞뒤로 그려져 있어 좌우로 뒤집어 양옆으로
const BRIDGE_DH = 3, BRIDGE_RAMP = 0.4; // 바닥 윗면 높이(논리 px) · 양 끝 경사가 둑으로 나온 길이(칸)
let BRIDGES = {};
// 🚝 모노레일: 기둥 위 고가 선로 (서버 state.rails "i,j" → 1). 이어진 칸을 따라 열차가 돎 — 고리면 계속 돌고,
// 막다른 끝에선 잠깐 섰다가 되돌아옴. 갈림길은 지날 때마다 다른 갈래로
// h: 선로 윗면 높이 · speed: 칸/초 · cars: 칸 수(선로가 짧으면 줄임) · gap: 칸 사이 · len·wide·tall: 한 칸 길이·폭(칸)·높이(px) · dwell: 끝에서 서는 초
const RAIL = { h: 26, speed: 1.15, cars: 3, gap: 1.12, len: 0.9, wide: 0.46, tall: 8, dwell: 2, ramp: 1.5 };
// 🚝 지붕 넘기: 선로 아래 장식(목장·공방…)이 선로보다 높으면 그 칸 선로를 지붕 위 clear px 까지 올리고, 앞뒤 칸은 한 칸에 slope px 씩 경사로로
const WT_DY = (1520.7 - 1428) * 230.6 / 1560; // 🌳 4×4 세계수: 줄기가 길어져 잎이 예전보다 위로 (화면 px)
const CAR_SHEAR = 0.45, CAR_SHEAR_MAX = 0.22; // 비탈에서 열차 그림을 세로로 비트는 정도 (기울기 대비 · 최대)
const RAIL_OVER = { clear: 8, slope: 8 }; // slope: 한 칸에 오르는 px (가파르면 열차가 툭 꺾여 보여 완만하게)
const RAIL_STOP = 2, RAIL_STAY = 3; // 🚉 정류장이 선 칸의 값 · 정류장에서 서 있는 초
const RAIL_SHADE = 0.42; // 🚝 선로 그림자: 높이 1px 마다 오른쪽으로 떨어지는 px
const RAIL_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
let RAILS = {};
// 🚝 계절 테마 색 (그림이 오기 전까지·그림이 없는 부분). 서버 state.railTheme: 'spring'…'winter' | 'auto'(농장 계절 따라)
// beam: 선로 윗면·옆면·홈 · pillar: 기둥 밝은 면·어두운 면·받침 · stop: 끝 멈춤 턱 · body·shade: 차체 밝은·어두운 면 · stripe·stripe2: 띠 · skirt: 아랫단 · roof·roof2: 지붕 · win·winHi: 창
export const RAIL_THEMES = {
  spring: { beam: ['#fbf3ea', '#c9b3a6', 'rgba(214,150,160,.6)'], pillar: ['#f3ece6', '#cdbfb6', '#e7c9cf'], stop: ['#ef8fa6', '#b25a72'], body: '#fbf6ef', shade: '#e8ddd2', stripe: '#f19bb0', stripe2: '#d97d95', skirt: '#8a6a58', roof: '#f8d7df', roof2: '#f1c2cf', win: '#5b6f8f', winHi: '#c9d9ee' },
  summer: { beam: ['#ffffff', '#9fb3c8', 'rgba(90,160,220,.6)'], pillar: ['#9fd0f0', '#6fa8d6', '#7fbce6'], stop: ['#ffcf3d', '#c99a17'], body: '#ffd84d', shade: '#e8b92e', stripe: '#4aa3e0', stripe2: '#2f86c4', skirt: '#2f3e66', roof: '#fffaf0', roof2: '#f3ead6', win: '#355a7a', winHi: '#a9d4f0' },
  autumn: { beam: ['#c98d55', '#7a4a2a', 'rgba(80,45,20,.6)'], pillar: ['#a8713f', '#7d5028', '#8e5c30'], stop: ['#c4452f', '#7e2a1c'], body: '#d49a5c', shade: '#b47a42', stripe: '#c4452f', stripe2: '#9e3322', skirt: '#3e3a36', roof: '#6b4428', roof2: '#7c5232', win: '#3f4f5f', winHi: '#e0b87a' },
  winter: { beam: ['#f4f7fb', '#9aa6b5', 'rgba(140,170,200,.6)'], pillar: ['#c9cfd8', '#9aa3af', '#ffffff'], stop: ['#8cc4f0', '#4f86b8'], body: '#eef2f7', shade: '#cfd8e3', stripe: '#7fb4e6', stripe2: '#5b93c8', skirt: '#4f5f78', roof: '#ffffff', roof2: '#f2f6fb', win: '#6f8fb0', winHi: '#e4f0fb' },
};
// 🚝 테마 그림 (tools/cut-monorail.py 가 Gemini 그림에서 자름: rail-<테마>-<부품>.webp, 칠해진 가장자리까지 딱 맞게 잘림)
// RAIL_PIECES: 선로 부품을 칸에 놓을 상자 (칸 가운데 기준 논리 px, 가이드 guide-3-track 에서 잰 값 — 그림 크기와 상관없이 이 상자 폭에 맞춰 그림).
// straight: ↘ 곧은 선로 (↙ 는 좌우 반전) · cap: ∩ 곡선(+i·+j) · cup: ∪ 곡선(-i·-j) · side: < 곡선(+i·-j, 반전하면 +j·-i)
// end: -i 쪽에서 들어와 칸 가운데서 멈춤(반전하면 -j) · pillar: 기둥 (땅~선로 밑)
// 그림 비율이 가이드와 달라도 이음매가 맞게, 선로 끝이 있는 쪽을 기준으로 놓음:
// cap 은 두 끝이 아래에 있어 밑변(y + hb) 기준, side 는 두 끝이 오른쪽 위·아래에 있어 높이(hb)에 맞추고 오른쪽 변 기준
const RAIL_PIECES = {
  straight: { x: -9.52, y: -30.74, w: 19.03 },
  cap: { x: -9.35, y: -25.1, w: 18.71, hb: 8.06, bottom: true },
  cup: { x: -9.35, y: -30.74, w: 18.71 },
  side: { x: 1.94, y: -30.74, w: 7.58, hb: 13.71, right: true },
  end: { x: -9.52, y: -31.55, w: 0 }, // 폭은 곧은 선로와 같은 배율로 (그림마다 선로 길이가 달라서): w = straight.w × 그림 폭 비율
  pillar: { x: -4.19, y: -24.13, w: 8.39, h: 22.58 },
  stairs: { w: 18 }, // 자리는 STAIRS (drawStairs)
  station: { x: -8.64, y: -59.43, w: 39.29, h: 39.29 }, // 🚉 승강장 + 차양 (네 테마 같은 상자 — cut-monorail.py --stations). 선로가 j 로 놓인 칸은 좌우 반전
};
const STAIRS = { w: 18, h: 33, ax: 9, foot: 29, turn: 13, reach: 28.5 }; // 🚉 나선 계단 그림: 크기 · 기둥 가운데 x · 위에서 바닥까지 · 한 바퀴 높이 · 그대로 쓰는 높이(더 높으면 한 바퀴씩 이어 붙임)
const STATION_NEAR = { x: -2.4, y: 4.6 }; // 승강장을 선로 쪽으로 당기고 내려, 바닥 앞 가장자리가 선로 윗면에 바로 맞닿게
const STATION_HULL = [[-7.4, -49.4], [3.6, -58.6], [29.8, -46.3], [28.7, -29.5], [17.2, -20.5], [-7.9, -35.7]]; // 그림의 둘레 (눌러서 들 때)
const STATION_CLOCK = { x: 11.18, y: -52.63, r: 2.88 }; // 정류장 그림 속 빈 시계판의 가운데·반지름 (바늘은 게임이 그림)
// 열차 칸 그림 (가이드 guide-2-train·guide-4-turn, 모두 위에서 내려다본 아이소메트릭): car-a ↘ (↙ 는 반전) ·
// car-b → (위에서 본 옆, 곡선 한가운데) · car-c ↓ (위에서 본 앞). b·c 가 없는 테마는 car-a 를 폭만 좁혀 곡선을 돎.
// 값: 미리 줄일 때 쓸 대략 폭(논리 px)
const RAIL_CARS = { 'car-a': 22, 'car-b': 21, 'car-c': 11 };
// 밤 창문: tools/cut-monorail.py 가 열차 그림마다 유리창만 불빛 색으로 칠해 둔 같은 크기 그림 (car-a-lit …)
const RAIL_PARTS = [...Object.keys(RAIL_PIECES), ...Object.keys(RAIL_CARS), ...Object.keys(RAIL_CARS).map((n) => `${n}-lit`)];
// 🍁 단풍잎 오른쪽 반 (가운데 위 → 아래, 왼쪽은 좌우로 뒤집어 이어 그림). 열차 뒤로 흩날리는 가을 잎
const MAPLE = [[0, -1.25], [0.2, -0.72], [0.48, -0.9], [0.4, -0.42], [1.05, -0.58], [0.8, -0.16], [1.0, 0.1], [0.44, 0.16], [0.52, 0.55], [0.1, 0.36], [0, 0.42]];
// 선로가 지나가면 그림이 뚫려 보이는 높은 장식
const RAIL_TALL = new Set(['windmill', 'ferris-wheel', 'lighthouse', 'world-tree', 'balloon-port', 'fireworks-hill', 'observatory']);
const railHas = (R, i, j) => R[`${i},${j}`] != null;
const railNb = (R, i, j) => RAIL_DIRS.map(([a, c], d) => (railHas(R, i + a, j + c) ? d : -1)).filter((d) => d >= 0);
// 🚝 선로 칸 위 점(i, j 실수)의 지붕 넘기 높이 (rise: 칸마다 높이 표)
// 꺾임·갈림 칸은 그 칸 높이 그대로 평평하게 그림 (railRiseT) → 맞닿은 곧은 칸 끝도 그 높이에 맞춰야 끊기지 않음 (#39)
//   곧은 칸: 양 끝 높이 ↔ 가운데(제 값)를 이어 오르내림. 끝 높이 = 이웃이 꺾임이면 그 값, 곧은 칸이면 두 칸의 가운데 값
const railBend = (R, i, j) => { const nb = railNb(R, i, j); return nb.length > 2 || (nb.length === 2 && (nb[0] + 2) % 4 !== nb[1]); }; // 꺾임·갈림(세·네 갈래)
export const railStraight = (R, i, j) => { const nb = railNb(R, i, j); return nb.length === 1 || (nb.length === 2 && (nb[0] + 2) % 4 === nb[1]); }; // 🚉 정류장을 세울 수 있는 곧은 칸
// 승강장이 선로를 따라 비켜 설 만큼(칸). 승강장은 한 칸보다 길어서, 뒤쪽 대각선 칸으로 선로가 굽으면 그 반대쪽으로 비킴. 양쪽 다 굽었으면 null (못 세움)
export function stationSlide(R, i, j) {
  const alongI = railHas(R, i + 1, j) || railHas(R, i - 1, j), near = railHas(R, i - 1, j - 1), far = alongI ? railHas(R, i + 1, j - 1) : railHas(R, i - 1, j + 1);
  const [a, b] = alongI ? [1, 0] : [0, 1], next = railHas(R, i + a, j + b), prev = railHas(R, i - a, j - b);
  return near && far ? null : far ? -0.3 : near ? 0.3 : next && !prev ? 0.3 : prev && !next ? -0.3 : 0; // 선로 끝에선 선로가 있는 쪽으로
}
// 꺾임 칸끼리 바로 붙어 있으면(좁은 U자 등) 둘 다 평평해 사이가 끊기므로, 이어진 꺾임 칸 무리는 그중 가장 높은 값으로 맞춤
export function flattenRailBends(rails, rise) {
  const done = new Set();
  for (const k of Object.keys(rails)) {
    const [i, j] = k.split(',').map(Number);
    if (done.has(k) || !railBend(rails, i, j)) continue;
    const group = [], todo = [[i, j]];
    done.add(k);
    while (todo.length) {
      const [a, b] = todo.pop();
      group.push(`${a},${b}`);
      for (const [p, q] of RAIL_DIRS) {
        const nk = `${a + p},${b + q}`;
        if (!done.has(nk) && railHas(rails, a + p, b + q) && railBend(rails, a + p, b + q)) { done.add(nk); todo.push([a + p, b + q]); }
      }
    }
    if (group.length < 2) continue;
    const top = Math.max(...group.map((g) => rise[g] || 0));
    if (top > 0) for (const g of group) rise[g] = top;
  }
  return rise;
}
export function railRiseOn(rails, rise, fi, fj) {
  const ti = Math.floor(fi), tj = Math.floor(fj), own = rise[`${ti},${tj}`] || 0, nb = railNb(rails, ti, tj);
  if (!nb.length || railBend(rails, ti, tj)) return own;
  const alongI = nb[0] % 2 === 0, u = alongI ? fi - ti : fj - tj;
  const edge = (a, b) => (!railHas(rails, a, b) ? own : railBend(rails, a, b) ? rise[`${a},${b}`] || 0 : (own + (rise[`${a},${b}`] || 0)) / 2);
  const e0 = alongI ? edge(ti - 1, tj) : edge(ti, tj - 1), e1 = alongI ? edge(ti + 1, tj) : edge(ti, tj + 1);
  return u < 0.5 ? e0 + (own - e0) * u * 2 : own + (e1 - own) * (u - 0.5) * 2;
}
// 선로망 → 열차가 다니는 노선들. 이어진 덩어리 하나가 한 노선이고 열차는 노선마다 한 대: 🚉 정류장이 있는 노선 모두 + 정류장 없는 노선 중 가장 긴 하나(처음 산 열차)
export function railLines(R) {
  const seen = new Set(), out = [];
  for (const k0 of Object.keys(R)) {
    if (seen.has(k0)) continue;
    const comp = [], q = [k0.split(',').map(Number)];
    seen.add(k0);
    while (q.length) {
      const [a, c] = q.pop();
      comp.push([a, c]);
      for (const d of railNb(R, a, c)) {
        const x = a + RAIL_DIRS[d][0], y = c + RAIL_DIRS[d][1], k = `${x},${y}`;
        if (!seen.has(k)) { seen.add(k); q.push([x, y]); }
      }
    }
    if (comp.length > 1) out.push(comp);
  }
  out.sort((a, b) => b.length - a.length);
  const stops = out.map((tiles) => tiles.some(([i, j]) => R[`${i},${j}`] === RAIL_STOP)), free = stops.indexOf(false);
  return out.map((tiles, n) => ({ tiles, runs: stops[n] || n === free }));
}
export const buildRailNets = (R) => railLines(R).filter((l) => l.runs).map((l) => railNetOf(R, l.tiles));
export const buildRailNet = (R) => buildRailNets(R)[0] || null; // 가장 긴 노선
// 노선 하나 → 열차가 도는 길.
// 걷기: 곧장 → 왼쪽 → 오른쪽 중 갈 수 있는 갈래로, 갈림길은 지날 때마다 다음 갈래. 막다른 끝에서만 되돌아감.
// 모든 칸을 한 번은 지나고 처음 칸에서 처음 방향으로 다시 나설 때 한 바퀴. 되돌아가는 곳이 없으면 고리(loop),
// 있으면 끝에서 끝까지를 한 구간(leg)으로 나눠 구간마다 섰다가 출발
function railNetOf(R, best) {
  best.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
  const start = best.find(([i, j]) => railNb(R, i, j).length === 1) || best[0], d0 = railNb(R, ...start)[0];
  const turns = new Map(), route = [], visited = new Set();
  let [i, j] = start, d = d0;
  for (let step = 0; step < best.length * 40 + 50; step++) {
    route.push([i, j]); visited.add(`${i},${j}`);
    i += RAIL_DIRS[d][0]; j += RAIL_DIRS[d][1];
    const opts = [d, (d + 1) % 4, (d + 3) % 4].filter((x) => railHas(R, i + RAIL_DIRS[x][0], j + RAIL_DIRS[x][1]));
    if (!opts.length) d = (d + 2) % 4;
    else if (opts.length === 1) d = opts[0];
    else { const k = `${i},${j},${d}`, n = turns.get(k) || 0; turns.set(k, n + 1); d = opts[n % opts.length]; }
    if (i === start[0] && j === start[1] && d === d0 && visited.size >= best.length) break;
  }
  const n = route.length, at = (k) => route[((k % n) + n) % n];
  const C = (t) => [t[0] + 0.5, t[1] + 0.5], M = (a, b) => [(a[0] + b[0]) / 2 + 0.5, (a[1] + b[1]) / 2 + 0.5];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const turnsAt = [];
  for (let k = 0; k < n; k++) if (same(at(k - 1), at(k + 1))) turnsAt.push(k);
  const stop = (t) => R[`${t[0]},${t[1]}`] === RAIL_STOP, slide = (t, a, b) => (stop(t) ? (stationSlide(R, ...t) || 0) * Math.sign(b[0] - a[0] + b[1] - a[1]) : null); // 정류장이 비켜 선 만큼 열차도 그 앞에 섬 (달리는 방향 기준)
  const mk = (segs) => { let s0 = 0; for (const g of segs) { g.s0 = s0; g.len = segLen(g); s0 += g.len; } return { segs, len: s0 }; };
  let paths;
  if (!turnsAt.length) paths = [mk(route.map((t, k) => ({ p0: M(at(k - 1), t), c: C(t), p2: M(t, at(k + 1)), stop: slide(t, at(k - 1), at(k + 1)) })))];
  else {
    paths = turnsAt.map((a, m) => {
      const b = m + 1 < turnsAt.length ? turnsAt[m + 1] : turnsAt[0] + n, ts = [];
      for (let k = a; k <= b; k++) ts.push(at(k));
      const segs = [];
      for (let k = 0; k < ts.length; k++) {
        const p0 = k === 0 ? C(ts[0]) : M(ts[k - 1], ts[k]), p2 = k === ts.length - 1 ? C(ts[k]) : M(ts[k], ts[k + 1]);
        if (k === 0 || k === ts.length - 1) segs.push({ p0, c: [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2], p2 });
        else segs.push({ p0, c: C(ts[k]), p2, stop: slide(ts[k], p0, p2) });
      }
      return Object.assign(mk(segs), { stop0: stop(ts[0]) });
    });
  }
  const shortest = Math.min(...paths.map((p) => p.len));
  const cars = Math.max(1, Math.min(RAIL.cars, Math.floor((shortest - (turnsAt.length ? 0.4 : 0)) / RAIL.gap) + (turnsAt.length ? 1 : 0)));
  const net = { loop: !turnsAt.length, paths, cars };
  net.runs = railRuns(net);
  net.cycle = net.runs?.reduce((s, r) => s + r.dwell + r.T, 0);
  return net;
}
// 섰다 가는 한 토막씩: [p 길, from 맨 앞 칸이 떠나는 자리, move 갈 거리, dwell 떠나기 전 서 있는 초, r 빨라지는 초, T 달리는 초].
// 서는 곳은 막다른 끝과 🚉 정류장(열차 가운데가 정류장 칸 가운데에 옴). 정류장 없는 고리는 안 서고 계속 도니 null
function railRuns(net) {
  const span = (net.cars - 1) * RAIL.gap, v = net.loop ? RAIL.speed : RAIL.speed * 1.3;
  const run = (p, from, to, dwell) => { const move = Math.max(0, to - from), r = Math.min(RAIL.ramp, move / v); return { p, from, move, dwell, v, r, T: move ? move / v + r : 0 }; }; // 짧은 구간은 오르내리기만
  const heads = (p) => p.segs.filter((g) => g.stop != null).map((g) => g.s0 + g.len / 2 + g.stop + span / 2);
  if (net.loop) {
    const p = net.paths[0], hs = heads(p);
    return hs.length ? hs.map((h, k) => run(p, h, k + 1 < hs.length ? hs[k + 1] : hs[0] + p.len, RAIL_STAY)) : null;
  }
  return net.paths.flatMap((p) => {
    const end = Math.max(span, p.len), hs = heads(p).filter((h) => h > span + 0.5 && h < end - 0.5); // 끝에 바짝 붙은 정류장은 끝에서 서는 걸로
    return [span, ...hs].map((h, k) => run(p, h, k < hs.length ? hs[k] : end, k || p.stop0 ? RAIL_STAY : RAIL.dwell));
  });
}
function segLen(g) {
  let L = 0, prev = g.p0;
  for (let k = 1; k <= 8; k++) { const p = quadAt(g, k / 8); L += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
  return L;
}
const quadAt = (g, u) => [0, 1].map((x) => (1 - u) ** 2 * g.p0[x] + 2 * u * (1 - u) * g.c[x] + u * u * g.p2[x]);
// 길 위 거리 s 의 자리와 나아가는 방향 (월드 칸 좌표)
function railPathAt(P, s) {
  const segs = P.segs;
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].s0 <= s) lo = m; else hi = m - 1; }
  const g = segs[lo], u = Math.max(0, Math.min(1, g.len ? (s - g.s0) / g.len : 0)), p = quadAt(g, u);
  let di = 2 * (1 - u) * (g.c[0] - g.p0[0]) + 2 * u * (g.p2[0] - g.c[0]), dj = 2 * (1 - u) * (g.c[1] - g.p0[1]) + 2 * u * (g.p2[1] - g.c[1]);
  const m = Math.hypot(di, dj) || 1;
  return { i: p[0], j: p[1], ui: di / m, uj: dj / m };
}
// 시각 t 의 열차 칸들 (앞 칸부터) + 가운데 자리. nose: 1 = 앞쪽(+u)에 운전석, -1 = 뒤쪽, 2 = 양쪽, 0 = 없음
export function trainCars(net, t) {
  if (!net) return null;
  const N = net.cars, span = (N - 1) * RAIL.gap;
  let P, head;
  if (!net.runs) {
    P = net.paths[0];
    head = (t * RAIL.speed) % P.len;
  } else {
    // 한 토막: dwell 초 섰다가, ramp 초 동안 부드럽게 빨라지고 → 같은 빠르기(v) → 끝 ramp 초 동안 부드럽게 서기
    let tau = t % net.cycle, L = net.runs[0];
    for (const l of net.runs) { L = l; if (tau < l.dwell + l.T) break; tau -= l.dwell + l.T; }
    const x = tau < L.dwell || !L.T ? 0 : Math.min(L.T, tau - L.dwell), { r, v } = L;
    // 빠르기가 (1 - cos)/2 로 0→v 오르는 동안 간 거리 (r 초 동안 v·r/2)
    const ramp = (q) => (r ? v * (q / 2 - (r / (2 * Math.PI)) * Math.sin((Math.PI * q) / r)) : 0);
    P = L.p;
    head = L.from + (x < r ? ramp(x) : x > L.T - r ? L.move - ramp(L.T - x) : (v * r) / 2 + v * (x - r)); // 천천히 출발해 천천히 섬
  }
  const pos = (s) => railPathAt(P, net.loop ? ((s % P.len) + P.len) % P.len : Math.max(0, Math.min(P.len, s)));
  const cars = [];
  for (let k = 0; k < N; k++) cars.push({ ...pos(head - k * RAIL.gap), nose: N === 1 ? 2 : k === 0 ? 1 : k === N - 1 ? -1 : 0 });
  return { cars, mid: pos(head - span / 2) };
}
// 이어진 칸 수로 모양: 1~2칸 바닥판만 · 3~4칸 난간·기둥 · 5칸부터 교각 + 가운데가 솟은 아치
const bridgeTier = (n) => (n >= 5 ? 'big' : n >= 3 ? 'mid' : 'small');
// 모양·아치는 줄 전체(L0~L0+LN) 기준: 다른 방향 다리를 가로질러 같은 종류로 이어진 조각들은 한 다리로 셈 (buildBridges)
const bridgeArch = (run, u) => { const L0 = run.L0 ?? run.u0, LN = run.LN ?? run.n; return bridgeTier(LN) === 'big' ? 4 * Math.sin((Math.PI * Math.max(0, Math.min(LN, run.u0 + u - L0))) / LN) : 0; };
// 바닥 높이 = 아치 + 양 끝을 맞닿은 다리 높이(h0·h1, buildBridges)에 맞춰 기울인 만큼 — 아치 다리를 가로지르는 다리가 한 단 낮게 끊겨 보이지 않게
const bridgeRise = (run, u) => { const f = Math.max(0, Math.min(1, u / run.n)); return bridgeArch(run, u) + (run.h0 || 0) * (1 - f) + (run.h1 || 0) * f; };
// 칸 (i,j) → 옆 칸 (a,c) 한 걸음이 꾸미기 울타리(문 아님)를 넘는지
// 🏞️ 바위 능선 높이 (화면 px, 연속 j). 동쪽 끝(j0 쪽 약 5칸)은 0 에서 서서히 올라가는 비탈 — 일꾼·동물이 언덕으로 오르는 길
function cliffHeight(j) {
  const u = Math.min(1, Math.max(0, (j - CLIFF.j0) / (CLIFF.j1 - CLIFF.j0))), s = Math.min(1, u / 0.2), k = s * s * (3 - 2 * s);
  const calm = Math.min(1, Math.max(0, (Math.abs(j - CLIFF.fall - 1) - 2) / 3)); // 폭포 둘레는 울퉁불퉁 없이 고르게
  return 64 * k + (fbm(j * 0.45, 1.7, 91) - 0.5) * 14 * k * calm; // 동쪽 끝은 땅에 묻히듯 낮게
}
// 칸 땅 높이 (능선 뒤 칸만 올라감) · 옆 칸과 이만큼 넘게 차이 나면 절벽이라 못 넘음 (비탈은 칸마다 18 안팎)
const tileHeight = (i, j) => (isLakeOpen() && behindCliff(i, j) ? cliffHeight(j + 0.5) : 0);
const CLIFF_STEP = 24;
const cliffBlocks = (i, j, a, c) => isLakeOpen() && Math.abs(tileHeight(i, j) - tileHeight(a, c)) > CLIFF_STEP;
const fenceBlocks = (i, j, a, c) => {
  if (cliffBlocks(i, j, a, c)) return true; // 🏞️ 절벽 벽은 못 넘음 (동쪽 비탈로 오르내림)
  const v = a === i + 1 ? FENCES[`${i},${j},R`] : a === i - 1 ? FENCES[`${a},${c},R`] : c === j + 1 ? FENCES[`${i},${j},L`] : c === j - 1 ? FENCES[`${a},${c},L`] : null;
  return !!v && !v.endsWith('-gate');
};
// 칸 안의 두 점 사이 (0.1칸 간격 걷기 등): 지나가는 칸 경계마다 울타리를 넘는지 (대각선이면 두 갈래 모두 막혀야 막힘)
const fenceCut = (i0, j0, i1, j1) => {
  if (i0 === i1 && j0 === j1) return false;
  if (i0 !== i1 && j0 !== j1) return (fenceBlocks(i0, j0, i1, j0) || fenceBlocks(i1, j0, i1, j1)) && (fenceBlocks(i0, j0, i0, j1) || fenceBlocks(i0, j1, i1, j1));
  return fenceBlocks(i0, j0, i1, j1);
};
// 두 점(칸 좌표) 사이 직선이 울타리를 넘는지 — 0.1칸 간격으로 지나가는 칸 경계마다 (동물이 직선으로 걸어가는 일에 씀)
const fenceLine = (a, b) => {
  const n = Math.max(1, Math.ceil(Math.hypot(b.i - a.i, b.j - a.j) / 0.1));
  for (let k = 1; k <= n; k++) {
    const pi = a.i + (b.i - a.i) * (k - 1) / n, pj = a.j + (b.j - a.j) * (k - 1) / n, qi = a.i + (b.i - a.i) * k / n, qj = a.j + (b.j - a.j) * k / n;
    if (fenceCut(Math.floor(pi), Math.floor(pj), Math.floor(qi), Math.floor(qj))) return true;
  }
  return false;
};
// 집(d, n×n 칸)에서 울타리(문은 지나감)를 넘지 않고 닿는 칸 ("i,j") — 둘레 r 칸 안. 울타리가 바뀌면(FENCES 가 새 객체) 다시 셈
let denReachFences = null;
const denReachCache = new Map();
const denReach = (d, n, r = 3) => {
  if (denReachFences !== FENCES) { denReachFences = FENCES; denReachCache.clear(); }
  const ck = `${d.uid}|${d.i},${d.j},${n}`;
  if (denReachCache.has(ck)) return denReachCache.get(ck);
  const key = (i, j) => `${i},${j}`, seen = new Set(), q = [];
  for (let i = d.i; i < d.i + n; i++) for (let j = d.j; j < d.j + n; j++) { seen.add(key(i, j)); q.push([i, j]); }
  for (let h = 0; h < q.length; h++) {
    const [i, j] = q[h];
    for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(key(a, c)) || a < d.i - r || a >= d.i + n + r || c < d.j - r || c >= d.j + n + r || fenceBlocks(i, j, a, c)) continue;
      seen.add(key(a, c)); q.push([a, c]);
    }
  }
  denReachCache.set(ck, seen);
  return seen;
};
const HOUSE_GEAR = new Set(['autoHarvest', 'autoPlant']); // 농가를 눌러 들이는 설비
const HOUSE = { i: 8, j: 14, w: 2.8, d: 2.8 }; // 문: 왼쪽(앞) 벽 40% 지점 → 광장
const HALL = { i: 23.6, j: 13.9, w: 2.4, d: 3.1 }; // 시계탑 마을회관. 문: 앞벽 42% 지점 → 아래 큰길 끝
const BARN = { i: 14, j: 5.8, w: 2.5, d: 2.2 }; // 문: 앞벽 49% 지점 → 세로 길 시작
const PLAZA = { i0: 7, i1: 14, j0: 17, j1: 20 };
// 햇빛 온실 자리: 상점 레벨마다 하나씩, 밭 위쪽 풀밭에 두 줄로 (앞줄부터)
const STALL = { i: 12.4, j: 15.4, w: 2.6, d: 1.6 }; // 길가에서 광장을 바라봄
// 건물은 꾸미기로 옮길 수 있다 (위치는 서버 state.buildings → setState 에서 반영)
const BLD = { house: HOUSE, barn: BARN, hall: HALL, stall: STALL };
// 좌우 반전: 아이소에서 거울상은 i·j 축이 바뀌므로 발자국 w×d → d×w, 문은 반대쪽 벽으로
const BLD_SIZE = Object.fromEntries(Object.entries(BLD).map(([n, b]) => [n, { w: b.w, d: b.d }]));
// 커진 만큼 실제 자리를 옮기는 양: 저장된 (i,j)는 1단계 집터의 뒤쪽 모서리 그대로 두고, 앞벽 선은 고정, 옆은 가운데 맞춤.
// 그림 그대로면 앞벽이 j 끝(옆 = i 축), 뒤집으면 앞벽이 i 끝(옆 = j 축)
const growShift = (name, flip) => {
  const g = growOf(name), b = BLD_SIZE[name];
  if (g === 1) return { di: 0, dj: 0 };
  return flip ? { di: -(b.d * g - b.d), dj: -(b.w * g - b.w) / 2 } : { di: -(b.w * g - b.w) / 2, dj: -(b.d * g - b.d) };
};
const sizeOf = (name, flip) => {
  const g = growOf(name), s = { w: BLD_SIZE[name].w * g, d: BLD_SIZE[name].d * g };
  return flip ? { w: s.d, d: s.w } : s;
};
// 건물 앞벽 위의 한 점: t = 벽을 따라 0~1, out = 벽에서 바깥쪽으로 떨어진 거리
const frontOf = (b, t, out = 0) => (b.flip ? { i: b.i + b.w + out, j: b.j + b.d * t } : { i: b.i + b.w * t, j: b.j + b.d + out });
const door = () => frontOf(HOUSE, 0.4, 0.45); // 농가 문 앞
// 옆벽(앞벽과 직각인 벽) 바깥 자리. 뒤집힌 건물은 앞·옆이 바뀜
const sideOf = (b, t, out = 0) => frontOf({ ...b, flip: !b.flip }, t, out);
// 창고 재고 상자 자리: 옆벽을 따라 3칸 × 2줄, 2층까지 (앞줄부터 채움)
const CRATE_SPOTS = [[0.85, 0.5], [0.55, 0.5], [0.25, 0.5], [0.85, 1.05], [0.55, 1.05], [0.25, 1.05]];
const CRATES_MAX = CRATE_SPOTS.length * 2;
// 주문 게시판 (꾸미기 장식): 그림 폭(논리 px)과 18px 기준 배율
const BOARD_W = 24, BK = BOARD_W / 18;
// 길 칠하기 붓
export const BRUSHES = [
  { id: 'path', name: '흙길', tile: 'path', texIcon: '/assets/tiles/ground/gravel-icon.webp' }, // 그림은 잔자갈 길 (grounds.js BASE_STYLES)
  { id: 'stone', name: '돌바닥', tile: 'stone', texIcon: '/assets/tiles/ground/hexstone-iso.webp' }, // 그림은 육각 돌바닥
  { id: 'leaves', name: '낙엽', tile: 'leaves' }, // 돌바닥처럼 장식을 위에 놓을 수 있음
  { id: 'pebbles', name: '징검돌 길', tile: 'pebbles' }, // 풀밭 위에 납작한 돌이 띄엄띄엄 (칸마다 돌 놓임이 다름)
  { id: 'water', name: '물길', tile: 'water' }, // 처음 물보다 늘린 칸마다 💧 수집 +5% (한 칸마다 코인 · 지우면 무료 칸으로 돌려받음). 위엔 디딤돌만
  // 🪵 울타리: 칸의 아래 두 변 위에 (끌면 끄는 방향을 따라 이어짐). 한 토막 10🪙. 문 붓은 칠해 둔 울타리를 문으로 (다시 누르면 울타리로)
  { id: 'fence-wood', name: '나무 울타리', fence: 'wood', icon: '/assets/props/fence-wood-wall-a.webp' },
  { id: 'fence-picket', name: '흰 울타리', fence: 'picket', icon: '/assets/props/fence-picket-wall-a.webp' },
  { id: 'fence-hedge', name: '생울타리', fence: 'hedge', icon: '/assets/props/fence-hedge-wall-a.webp' }, // 값이 오르는 순서로 (나무 → 흰 → 생울타리 → 돌담)
  { id: 'fence-stone', name: '돌담', fence: 'stone', icon: '/assets/props/fence-stone-wall-b.webp' },
  { id: 'gate', name: '문', gate: true, icon: '/assets/props/fence-picket-gate.webp' },
  { id: 'fence-erase', name: '울타리 지우기', fenceErase: true, erase: true, icon: '/assets/props/fence-picket-wall-a.webp' },
  // 🌉 다리: 물길 칸 위에 (건너는 방향으로 끌면 그 방향으로 이어짐). 한 칸 20🪙. 이어진 칸 수로 작은·넓은 다리
  { id: 'bridge-wood', name: '나무다리', bridge: 'wood', icon: '/assets/props/bridge-wood-end-low.webp' },
  { id: 'bridge-stone', name: '돌다리', bridge: 'stone', icon: '/assets/props/bridge-stone-end-low.webp' },
  { id: 'bridge-garden', name: '정원다리', bridge: 'garden', icon: '/assets/props/bridge-garden-end-low.webp' },
  { id: 'bridge-erase', name: '다리 지우기', bridgeErase: true, erase: true, icon: '/assets/props/bridge-wood-deck.webp' },
  // 🚝 모노레일 선로: 기둥 위로 지나가서 아래 칸은 그대로 (한 칸 값은 서버 MONORAIL.tile)
  { id: 'rail', name: '선로', rail: true },
  { id: 'rail-erase', name: '선로 지우기', railErase: true, erase: true },
  { id: 'erase', name: '지우기', tile: 'path', erase: true }, // 아이콘: 흐린 흙길 위에 지우개
  // 🧱🛤️ 무늬 바닥·길: 농장 레벨에 따라 열림 (public/grounds.js) — 붓 칸은 '바닥 무늬'·'길 무늬' 탭에
  ...GROUND_STYLES.map((g) => ({ id: g.id, name: g.name, tex: true, kind: g.kind, level: g.level })),
  { id: 'axe', name: '나무 베기', tile: null }, // 3×3 칸의 숲 나무를 벰
];

// 🖌️ 바닥 붓(흙길·돌바닥·낙엽·물길·지우기): 붓 크기 1×1 / 3×3 (Scene.brushSize, 꾸미기에서 S)
export const WIDE_BRUSH = new Set(['path', 'stone', 'leaves', 'pebbles', 'water', 'erase', ...GROUND_STYLES.map((g) => g.id)]);
export const BRUSH_SIZES = [1, 3];
// 🪨 징검돌 길 칸의 돌 놓임 [u, v, 크기] (칸 안 0~1) — 칸마다 섞어 써서 반복이 안 보이게
// 🛤️ 오솔길이 이어지는 이웃: 풀·징검돌·낙엽·물이 아닌 땅 (흙길·돌바닥·무늬 바닥·길)
// 땅 타일 그림(tiles/*.svg, 132×82)의 윗면 마름모 반너비 — 칸(64)보다 작아 둘레가 굵은 선으로 보이는 것을 덮을 때 씀 (밭 흙은 테두리가 밭 모양이라 그대로)
// 🧱 모든 땅 칸이 같은 구조로 그려지게 (그림만 다르고): 칸 밖으로 덮는 폭 · 칸 선 · 눈 덮는 범위
const TILE_OVER = 1.2 / 128; // 이웃과의 틈을 메우려고 칸 밖으로 덮는 폭 (칸 너비 비율, 한쪽)
function tileGridLine(g, P, k) { // 칸 선: 위쪽 두 변만 (경계마다 한 번 — 아래 두 변은 앞 칸이 그음)
  g.beginPath(); g.moveTo(...P(0, 1)); g.lineTo(...P(0, 0)); g.lineTo(...P(1, 0));
  g.strokeStyle = 'rgba(29,26,23,.42)'; g.lineWidth = 0.32 * k; g.stroke();
}
function tileSnowTop({ tileWidth: TWs, tileHeight: THs, pad }) { // 눈 덮는 마름모 (칸 밖으로 덮은 둘레 + 매끈한 가장자리 1px)
  const f = 32 / TWs;
  return { x: (TWs / 2 + pad) * f, y: (pad - THs * TILE_OVER) * f - 0.4, w: TWs * (1 + 2 * TILE_OVER) * f + 1.6, h: THs * (1 + 2 * TILE_OVER) * f + 0.8 };
}
const TOP_HALF_W = { grass: 57.6, leaves: 57.6, path: 57.6, pebbles: 57.6, sand: 57.6, water: 58.9, stone: 55 };
const TRAIL_LINK = (t) => !!t && !['grass', 'grass-flowers', 'pebbles', 'leaves', 'water', 'sand', 'soil', 'soil-wet'].includes(t);
// 무늬 길 칸 모양 (scene.trailKey): 변 A(i-1)·B(j-1)·C(i+1)·D(j+1)과 대각선 위(i-1,j-1)·오른쪽(i+1,j-1)·아래(i+1,j+1)·왼쪽(i-1,j+1)이 길인지로
//   꼭짓점 위·오른쪽·아래·왼쪽마다 N·U·V·I·F 한 글자 (u쪽 변 · v쪽 변 · 대각선)
function trailKeyOf(A, B, C, D, dt, dr, db, dl) {
  const st = (u, v, d) => (u && v ? (d ? 'F' : 'I') : u ? 'U' : v ? 'V' : 'N');
  return st(A, B, dt) + st(C, B, dr) + st(C, D, db) + st(A, D, dl);
}
// 통째로 붙이는 조각: 모양 → ['t' 오솔길 | 'w' 넓은 길, 조각 번호, 반 바퀴]. 반 바퀴 돌리면 위↔아래·오른쪽↔왼쪽 꼭짓점이 바뀜 (U·V 는 그대로)
//   빠진 것: 오솔길 6번(꺾임 ↖↙)·넓은 길 6번(왼쪽 바깥 모서리)은 그림이 틀과 많이 달라 쓰지 않고 네 조각으로 붙임
const TRAIL_PIECES = (() => {
  const out = {}, T = true, f = false;
  const add = (src, n, conn) => { const k = trailKeyOf(...conn); out[k] ||= [src, n, 0]; const r = k[2] + k[3] + k[0] + k[1]; out[r] ||= [src, n, 1]; };
  add('t', 1, [f, f, f, f, f, f, f, f]); // 외딴 칸
  add('t', 2, [T, f, T, f, f, f, f, f]); // 직선 ↘
  add('t', 3, [f, T, f, T, f, f, f, f]); // 직선 ↙
  add('t', 4, [T, T, f, f, f, f, f, f]); // 꺾임 ↖↗ (돌리면 ↘↙)
  add('t', 6, [T, T, T, f, f, f, f, f]); // T자 (왼쪽 아래만 막힘)
  add('t', 7, [T, T, T, T, f, f, f, f]); // 사거리
  add('w', 2, [f, T, T, T, f, T, T, f]); // 넓은 길 변: 왼쪽 위가 풀
  add('w', 3, [T, f, T, T, f, f, T, T]); // 오른쪽 위가 풀
  add('w', 4, [f, f, T, T, f, f, T, f]); // 바깥 모서리: 위
  add('w', 6, [T, T, T, T, f, T, T, T]); // 안쪽 모서리: 위
  add('w', 7, [T, T, T, T, T, T, T, f]); // 안쪽 모서리: 왼쪽
  return out;
})();
// 꼭짓점 한 조각을 어느 그림에서 가져올지 (네 조각으로 붙일 때)
const TRAIL_QUARTER = { N: ['t', 1, 0], U: ['t', 2, 0], V: ['t', 3, 0], I: ['t', 7, 0], F: ['w', 0, 0] };
const PEBBLE_SETS = [
  [[0.3, 0.32, 0.17], [0.7, 0.64, 0.15]],
  [[0.34, 0.68, 0.16], [0.66, 0.3, 0.15], [0.84, 0.82, 0.07]],
  [[0.5, 0.5, 0.19], [0.17, 0.2, 0.08]],
  [[0.28, 0.6, 0.14], [0.62, 0.4, 0.17]],
];
export const EDGE_BRUSH = new Set(['fence-wood', 'fence-picket', 'fence-stone', 'fence-hedge', 'gate', 'fence-erase']); // 변에 칠하는 붓
export const BRIDGE_BRUSH = new Set(['bridge-wood', 'bridge-stone', 'bridge-garden', 'bridge-erase']); // 물길 칸에 다리
export const RAIL_BRUSH = new Set(['rail', 'rail-erase']); // 🚝 모노레일 선로
// 스프라이트 그리기 배율 (월드 크기에 맞춰 만든 건물·판매대·상자는 1)
const DRAW_SCALE = { farmer: 1.05, codex: 1.05, crop: 0.72 };
const scaleOf = (name) => DRAW_SCALE[name.split('-')[0]] ?? 1;

const inRect = (i, j, i0, j0, i1, j1) => i >= i0 && i < i1 && j >= j0 && j < j1;
// 처음 숲을 심을 때 피해 갈 기본 길 (실제 길은 서버 state.ground)
function pathTile(ti, tj) {
  return (
    (tj === 17 && ti >= 14 && ti <= 24) || // 아래 큰길: 광장 → 밭 문 → 마을회관 문
    (ti === 17 && tj === 16) || // 밭 문
    (ti === 15 && tj >= 8 && tj <= 16) || // 창고 문 → 밭 옆 → 큰길
    (tj === 11 && ti >= 0 && ti <= 15) || // 숲 쪽 샛길
    (ti === 10 && tj >= 20) // 광장 → 남쪽
  );
}
// 🗺️ 개척지의 빈터: 🏞️ 호수와 둘레 · 🌻 햇살 들판 (숲 나무·그늘 없음)
function zoneClearing(i, j) {
  return (ZONE_SHOWN.has('moss') && mossOpenAt(i, j)) || (ZONE_SHOWN.has('lake') && lakeDist(i - 0.5, j - 0.5) < LAKE_CLEAR && !behindCliff(Math.floor(i), Math.floor(j))) || (ZONE_SHOWN.has('meadow') && inMeadow(i, j));
}
function forestArea(i, j) {
  return !zoneClearing(i, j) && forestRaw(i, j);
}
// 처음 맵의 숲 모양 (개척지 빈터와 상관없이 — plantForest 의 난수 순서를 지키려고 따로)
function forestRaw(i, j) {
  return (
    i + j < 15 + fbm(i * 0.3, j * 0.3, 21) * 4 ||
    Math.abs(i - j) > 14.5 + fbm(i * 0.3, j * 0.3, 22) * 2 ||
    i + j > 52 + fbm(i * 0.3, j * 0.3, 23) * 4 // 넓힌 남쪽 끝도 숲
  );
}
function reserved(i, j) {
  return (
    inRect(i, j, FIELD.i - 1, FIELD.j - 1, FIELD.i + FIELD.n + 2, FIELD.j + FIELD.n + 2) ||
    inRect(i, j, HOUSE.i - 1, HOUSE.j - 1, HOUSE.i + HOUSE.w + 1, HOUSE.j + HOUSE.d + 1) ||
    inRect(i, j, BARN.i - 1, BARN.j - 1, BARN.i + BARN.w + 1, BARN.j + BARN.d + 1) ||
    inRect(i, j, HALL.i - 1, HALL.j - 1, HALL.i + HALL.w + 1, HALL.j + HALL.d + 1) ||
    inRect(i, j, 16, 7, 23, 11) || // 햇빛 온실
    inRect(i, j, PLAZA.i0 - 1, PLAZA.j0 - 1, PLAZA.i1 + 1, PLAZA.j1 + 1) ||
    startPondDist(i, j) < 2.6 || shoreDist(i, j) < 2.6 || // 예전 저수지 둘레도 그대로 (숲 난수 순서가 바뀌면 나무가 다 옮겨짐)
    pathTile(i, j) || pathTile(i + 1, j) || pathTile(i, j + 1) || pathTile(i - 1, j) || pathTile(i, j - 1)
  );
}

// 구획 팻말 자리 → 화면 좌표 [x, y] (기둥 밑동): 'front' 앞 모서리 · 'gate' 문 왼쪽 · 'top' 꼭대기 꼭지점
const fieldSignXY = (f, spot = 'top') => {
  const g = gateOf(f), [a, b] = spot === 'front' ? [f.i + FN, f.j + FN] : spot === 'gate' ? [g.i + 0.14, g.j + 0.22] : [f.i, f.j];
  return [iso.x(a, b), iso.y(a, b)];
};
// 구획 k 에 가장 많이 심긴 작물 (미리보기용) · 없으면 null
// 칸이 키우는 작물: 🔖 예약·기억한 작물 (지금 자라는 게 달라도 거둔 뒤 이걸 심음 · 비어 있어도 다음에 심을 작물).
// 🤖 알아서 심는 칸(autoOn: 레벨이 열렸을 때)은 기억한 작물을 안 쓰므로 예약 → 지금 자라는 작물 → 비었으면 지금 고를 작물(smart)
const plotPlan = (p, autoOn, smart) => (!p ? null : autoOn && p.auto ? p.pin || p.crop || smart || null : p.last || p.crop || null);
// 구획 k 의 모든 칸이 앞으로 같은 작물을 키우면 그 작물 (심겼는지와 상관없이 예약·기억 기준), 하나라도 다르거나 정해지지 않았으면 null
export const fieldCrop = (plots, k, autoOn = false, smart = null) => {
  const plans = new Set(plots.slice(k * FP, (k + 1) * FP).map((p) => plotPlan(p, autoOn, smart)));
  return plans.size === 1 && !plans.has(null) ? [...plans][0] : null;
};
export const plotIJ = (n) => {
  const f = FIELDS[Math.floor(n / FP)] || FIELDS[0], m = n % FP;
  return { i: f.i + (m % FN), j: f.j + Math.floor(m / FN), f };
};
// 칸 (i, j) 의 밭 번호 (밭이 아니면 -1)
const plotIndexAt = (i, j) => {
  const k = fieldIndexAt(i, j);
  return k < 0 ? -1 : k * FP + (j - FIELDS[k].j) * FN + (i - FIELDS[k].i);
};

const SAYINGS = {
  harvest: ['수확이다!', '잘 컸네~', '팔러 가자!', '대풍년!'],
  plant: ['쑥쑥 자라라', '심었다!', '물 많이 먹어~'],
  fert: ['비료 듬뿍!', '빨리 크자!'],
  usage: ['Claude가 일한다!', '토큰 비가 온다~', '오늘도 열일 중!', '햇빛 충전!'],
  idle: ['날씨 좋다~', '흠흠~♪', '다음엔 뭘 심지?', '…'],
  // 🚶 구경 온 손님 (농장 열어 두기로 들어온 이웃): 들어올 때 · 누르거나 쉬다가 · 나갈 때
  guestHello: ['구경 왔어요~', '실례합니다~', '와, 예쁜 농장이다!', '놀러 왔어요!'],
  guestTalk: ['좋은 농장이네요~', '쉬었다 갈게요!', '여기 편하다~', '다음엔 우리 농장에도 놀러 와요!', '동물들이 귀여워요!'],
  guestBye: ['잘 놀다 가요~', '또 올게요!', '안녕히 계세요~'],
  // 🎣 얼음 낚시터에 앉은 일꾼: 입질 · 낚아 올림 · 고양이가 물고기를 훔쳐 감
  // 🧺 비가 오면 이불 걷으러 · 그치면 다시 널러
  quiltIn: ['어, 비 온다! 이불 걷어야지!', '이불 젖겠다~!', '빨래 빨래!'],
  quiltOut: ['해 났다, 이불 널자~', '뽀송뽀송하게 말려야지!', '다시 널어 볼까~'],
  quiltTaken: ['영차, 걷었다!', '휴~ 안 젖었다!', '이불 무사!'],
  quiltHung: ['영차, 다 널었다!', '햇볕 실컷 쬐렴~', '바람 좋다~'],
  swanBoard: ['백조야, 출발!', '노 저어 볼까~', '물놀이 가자!'], // 🦢 백조 보트에 올라탐
  swanDone: ['재밌었다!', '물바람 시원~', '또 타야지!'], // 🦢 한 바퀴 돌고 내림
  swanWinter: ['꽁꽁 얼었네…', '봄에 다시 타러 올게', '백조도 겨울잠 자나 봐'], // ❄️ 겨울에 선착장에 와 보니 보트가 얼음에 갇혀 있음 → 한마디 하고 돌아감
  fishCalled: ['낚시 한 판 해 볼까!', '오, 오늘 손맛 좀 볼까?', '얼음 낚시 좋지~'],
  slideCalled: ['미끄럼 타러 가요~!', '수박 미끄럼틀이다!', '딱 두 판만 타고 올게요!'],
  slideWhee: ['우와아아~!', '한 번 더!', '풍덩~!'],
  rocketCalled: ['당근 뽑기라면 자신 있어요!', '영차! 맡겨 주세요!', '제일 큰 당근이네…'],
  rocketPop: ['으앗!', '뽑혔다아!', '어어어?!'],
  rocketBack: ['돌아왔다!', '또 심어졌네…', '다녀왔구나~'],
  iceCalled: ['빙수 한턱이래요!', '시원한 빙수 먹으러 가요~', '팥 많이 주세요!'],
  iceFreeze: ['머리가 띵~!', '으으 시원해!', '힘이 솟아요!'],
  milkCalled: ['딸기우유 한 병씩 쏠게요!', '우유 마시러 가요~', '시원한 딸기우유!'],
  milkAh: ['캬~!', '달콤하다~', '한 병 더…!'],
  jellyCalled: ['통통 튀러 가요!', '젤리 위로 뛰어들자~', '포도 냄새 나는 트램펄린!'],
  jellyBoing: ['보잉~', '하늘까지 닿겠다!', '말랑말랑~'],
  hulaCalled: ['훌라 추러 가요!', '꽃목걸이 걸고 한 판!', '알로하~'],
  targetCalled: ['과녁 세우러 가요!', '이번엔 맞혀 보자!', '토마토 축제다!'],
  targetMiss: ['아깝다!', '조금만 더!', '바람 탓이에요…'],
  targetHit: ['명중!', '한가운데다!', '토마토 명인 솜씨!'],
  ufoCalled: ['우주선이다!', '저 태워 주는 거예요?!', '지구는 제가 지킬게요!'],
  ufoBack: ['우주는… 넓었어요…', '어질어질~', '별 따 올 뻔했어요!'],
  popCalled: ['팝콘 튀길 시간이다!', '한 솥 가득 튀겨 올게요!', '옥수수 냄새~'],
  popBoom: ['펑!', '으앗, 넘친다!', '와르르~!'],
  popYum: ['고소하다~', '동물들도 먹으러 왔네', '한 줌만 더…'],
  carriageCalled: ['파티룩으로 갈아입을래요!', '호박 마차 드레스룸이다!', '멋 좀 내 볼까~'],
  carriageDressed: ['짜잔~!', '오늘 좀 멋진데요?', '이대로 파티 가도 되겠다!'],
  fishShh: ['쉿… 물고기 도망가요!', '조용~ 지금 기다리는 중!'],
  fishBite: ['왔다 왔다!', '입질이다!', '쉿… 물었다!'],
  fishCatch: ['월척이다!', '손맛 봤다~!', '오늘 저녁은 생선구이!', '이 맛에 낚시하지!'],
  fishNew: ['처음 보는 녀석이다!', '이건 도감에 없던 거야!', '오, 새 친구다!'],
  fishNewJunk: ['이건… 물고기가 아닌데?', '그래도 도감엔 넣어 둬야지!'],
  fishLegend: ['저… 전설의 그 녀석?!', '이걸 내가 낚다니!!', '다들 이리 와 봐!!'],
  fishStolen: ['야 이눔시키!', '내 월척~!!', '거기 안 서?!', '도둑고양이다!', '그건 내 저녁이야!'],
  slip: ['꽈당!', '앗, 미끄러워!', '아야야…', '엉덩이 차가워!'], // ❄️ 얼음 위에서 미끄러져 넘어짐
  rest: ['일 끝! 좀 쉬었다 갈까', '휴~ 한숨 돌리자', '오늘도 잘했다!'], // 일을 마치고 밖에서 쉬러 갈 때
  snack: ['새참 먹고 하자!', '잠깐 쉬었다 하자~', '목 좀 축이고!'], // 일하다가 새참
  // 쉼터가 다 차서 서서 쉬게 된 일꾼의 투덜거림
  crowded: ['왜 이렇게 쉬는 놈들이 많은 거야!', '다들 일 안 하고 뭐 해?!', '자리 좀 미리 맡아 둘걸…', '나도 앉고 싶다고~', '서서 쉬는 게 쉬는 거냐…', '의자 좀 더 놔 주세요!'],
  // Claude 작업
  commit: ['커밋 완료!', '저장했다!', '한 걸음 전진!'],
  push: ['올라간다~!', '푸시 성공!', '배포 가자!'],
  'test-pass': ['초록불이다!', '테스트 통과~', '완벽해!'],
  browser: ['화면 좀 볼까?', '눈으로 확인!', '어디 보자~'],
  'test-fail': ['어라… 빨간불', '다시 해 보자', '버그 발견!'],
  // 세션 일이 끝나 집에 들어갈 때
  home: ['오늘 일 끝!', '수고했어요~', '퇴근합니다!', '다 했다~ 쉬러 가야지', '작업 완료!', '또 불러 주세요!'],
  homeNight: ['오늘 일 끝! 잘 자요~', '늦게까지 수고했어요', '이제 자러 가야지…'],
  // 🪑 쉼터에 가까이 앉은 둘의 수다: [먼저 말하는 쪽, 받는 쪽]. 계절·날씨·밤에 맞는 것이 섞여 나옴 (chatLines)
  chat: [
    ['오늘 수확 많이 했어?', '손이 모자랄 지경이야!'],
    ['여기 앉으니까 바람이 시원하다', '그러게, 조금만 더 쉬자'],
    ['요즘 Claude가 일을 많이 하네', '덕분에 우리도 바빠졌지 뭐'],
    ['저녁엔 뭐 먹을까?', '빵집 할머니 빵 어때?'],
    ['고양이가 또 낮잠 자더라', '부럽다… 나도 자고 싶어'],
    ['이번엔 뭐 심을 거야?', '제일 비싼 거! 하하'],
    ['허리가 뻐근하네', '여기서 좀 펴고 가자'],
    ['밭이 점점 넓어지는 것 같아', '그만큼 우리 일도 늘었지!'],
    ['방금 커밋 봤어?', '응, 초록불이더라!'],
    ['우리 농장 참 예쁘다', '다 우리가 가꾼 거지~'],
  ],
  chatWinter: [
    ['손이 꽁꽁 얼었어', '군밤 하나 먹고 싶다…'],
    ['물길이 꽁꽁 얼었더라', '얼음 위에서 미끄러질 뻔했어!'],
    ['눈사람 하나 만들까?', '코는 당근으로 하자!'],
  ],
  chatRain: [
    ['비가 오니까 물 걱정은 없겠다', '작물들이 좋아하겠어'],
    ['우산 가져왔어?', '아니… 그냥 맞고 가지 뭐'],
  ],
  chatNight: [
    ['벌써 밤이네', '오늘도 수고 많았어'],
    ['별이 참 많다', '내일도 날씨 좋겠다'],
  ],
  // 손님(이웃)과 함께 앉았을 때: [일꾼, 손님]
  chatGuest: [
    ['어서 와요! 우리 농장 어때요?', '정말 예뻐요! 오래 있고 싶어요'],
    ['멀리서 오셨어요?', '옆 마을에서 놀러 왔어요~'],
    ['같이 좀 쉬다 가요', '고마워요, 다리가 좀 아팠거든요'],
    ['우리 농장 자랑 좀 해도 돼요?', '얼마든지요! 다 듣고 갈게요'],
  ],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 일러스트 건물 이미지 (tools/extract-sprite.py 로 추출).
// 이미지 속 바닥 모서리 좌표(px): front = 앞(아래) 모서리, left = 왼쪽 모서리. 창문 불빛·굴뚝 연기도 이미지 px.
const IMG_BUILDINGS = {
  house: {
    src: '/assets/buildings/house-farm.webp', def: HOUSE, front: [392, 761], left: [70, 600],
    glows: [[125, 430], [235, 470], [118, 592], [345, 300], [440, 485], [570, 495], [660, 462], [268, 642]], smoke: [535, 70],
    lamps: [7], // 유리창이 아니라 등불인 불빛 (창문 칠하기에서 뺌)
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
  // 🏠 농가 증축 단계 그림 (houseTier). 처음 그림과 같은 캔버스·발자국이라 기준점이 같음
  'house-2': {
    src: '/assets/buildings/house-farm-2.webp', def: HOUSE, front: [392, 761], left: [70, 600],
    glows: [[125, 405], [235, 455], [178, 290], [345, 295], [440, 505], [568, 475], [655, 425], [437, 650], [622, 605], [268, 640], [597, 330]], smoke: [535, 40],
    lamps: [9, 10],
  },
  'house-3': {
    src: '/assets/buildings/house-farm-3.webp', def: HOUSE, front: [392, 761], left: [70, 600],
    glows: [[125, 405], [235, 455], [178, 290], [343, 265], [383, 268], [428, 262], [455, 352], [440, 505], [568, 475], [655, 425], [437, 650], [622, 605], [268, 640], [597, 330]], smoke: [535, 40],
    lamps: [12, 13],
    guest: [387, 6], tower: [3, 4, 5], // 🛏️ 다락 손님방: 손님 표시 자리(풍향계 위) · 다락방 창 (손님이 묵으면 밤새 켜 둠)
  },
  // 업그레이드 단계 그림 (BLD_TIERS). 모양이 달라 발자국 비율이 안 맞는 그림은 바닥 왼쪽·오른쪽 끝(left·right)으로
  // 크기를 맞추고, 두 점의 가운데를 발자국 가운데에 둔다
  'barn-2': {
    src: '/assets/buildings/barn-2.webp', def: BARN, front: [355, 645], left: [79, 507], glows: [[190, 300], [298, 490]],
  },
  'barn-3': {
    src: '/assets/buildings/barn-3.webp', def: BARN, front: [395, 665], left: [114, 524], glows: [[230, 300], [132, 425], [333, 515], [520, 300]],
  },
  'hall-2': {
    src: '/assets/buildings/hall-2.webp', def: HALL, left: [25, 752], right: [745, 888],
    glows: [[145, 505], [290, 250], [400, 630], [500, 620], [130, 615], [240, 650], [450, 870], [590, 860], [670, 820], [290, 845]], smoke: [607, 400],
  },
  'hall-3': {
    src: '/assets/buildings/hall-3.webp', def: HALL, left: [60, 681], right: [830, 784],
    glows: [[195, 465], [330, 225], [435, 230], [435, 595], [525, 575], [770, 460], [195, 560], [480, 795], [600, 790], [230, 735], [340, 330]], smoke: [628, 345],
  },
};
// 업그레이드 레벨 → 그림 단계: Lv.1 기본, Lv.2~3 1차, Lv.4~5 2차
export const BLD_TIERS = { barn: [2, 4], hall: [2, 4] };
// 건물 그림 주소: 지금 레벨의 단계 (꾸미기 칸 썸네일용)
export const buildingSrc = (name, lv) => { const t = tierOf(name, lv); return (IMG_BUILDINGS[t > 1 ? `${name}-${t}` : name] || IMG_BUILDINGS[name])?.src; }; // 단계 그림이 아직 없으면 처음 그림
// 농가(house)는 증축 단계(houseTier)가 곧 그림 단계. 다른 건물은 업그레이드 레벨 → BLD_TIERS
const tierOf = (name, lv) => (name === 'house' ? Math.max(1, lv || 1) : 1 + (BLD_TIERS[name] || []).filter((n) => (lv || 0) >= n).length);
// 업그레이드 단계 그림의 크기 배율: 높은 단계 그림은 한 장에 건물이 더 많이 들어 있어서 같은 발자국에 맞추면 문·창이 작아짐
// → 1단계와 문·창 크기가 비슷하도록 그림과 발자국을 함께 키움. 앞벽(문 쪽)은 제자리, 뒤와 양옆으로 커짐 (growShift)
const BLD_GROW = { 'hall-2': 1.2, 'hall-3': 1.4 };
const BLD_TIER = {}; // 지금 단계 (setState 에서 업그레이드 레벨로 정함)
const growOf = (name) => BLD_GROW[BLD_TIER[name] > 1 ? `${name}-${BLD_TIER[name]}` : name] || 1;

// 일러스트 나무: 이미지 + 밑동 앵커(px). 변형마다 폭(논리 px)·좌우반전·색조를 달리해 한 장으로 여러 그루를 만든다
// 🏮 등불 정자 그림(400px)을 2×2 칸에 얹는 값: 바닥 단 앞뒤·계단·화분이 모두 칸 안에 들게 (w: 세상 너비, ax·ay: 칸 가운데에 오는 그림 점)
const PAV = { w: 86, ax: 200, ay: 405 };
const IMG_TREES = {
  round: { src: '/assets/nature/tree-round.webp', ax: 540, ay: 1117, crown: 0.36 }, // 큰 나무(6배)도 선명하게 원본 3배 해상도
  pine: { src: '/assets/nature/tree-pine.webp', ax: 456, ay: 1231, crown: 0.3 },
  // 겨울 그림 (season.js 의 seasonTreeArt 가 겨울에 round·bush·사과·벚꽃나무 대신 고름)
  'tree-winter-bare': { src: '/assets/nature/tree-winter-bare.webp', ax: 510, ay: 1249, crown: 0.36 },
  'tree-winter-snow': { src: '/assets/nature/tree-winter-snow.webp', ax: 610, ay: 1291, crown: 0.36 },
  'bush-winter': { src: '/assets/nature/bush-winter.webp', ax: 301, ay: 480, crown: 0.45 },
  bush: { src: '/assets/nature/bush.webp', ax: 100, ay: 188, crown: 0.45 },
  well: { src: '/assets/buildings/well.webp', ax: 150, ay: 341, crown: 0 },
  scarecrow: { src: '/assets/props/scarecrow.webp', ax: 127, ay: 300, crown: 0 },
  barrel: { src: '/assets/props/barrel.webp', ax: 60, ay: 145, crown: 0, icon: '/assets/props/barrel-pile-icon.webp' }, // 메뉴 그림은 더미(PILES)
  crate: { src: '/assets/props/crate.webp', ax: 80, ay: 129, crown: 0, icon: '/assets/props/crate-pile-icon.webp' },
  campfire: { src: '/assets/props/campfire.webp', ax: 110, ay: 88, crown: 0 },
  // 햇빛 온실 (태양광 레벨마다 하나): 세 모습 — 기본·지붕 창 열림·담쟁이. 앵커 = 돌 바닥 직사각형 가운데 (3은 덩굴 때문에 그림이 9px 오른쪽으로)
  'greenhouse-1': { src: '/assets/props/greenhouse-1.webp', ax: 141, ay: 271, crown: 0 },
  'greenhouse-2': { src: '/assets/props/greenhouse-2.webp', ax: 141, ay: 271, crown: 0 },
  'greenhouse-3': { src: '/assets/props/greenhouse-3.webp', ax: 150, ay: 271, crown: 0 },
  fence: { src: '/assets/props/fence.webp', ax: 0, ay: 0, crown: 0, raw: true },
  // 🧱 꾸미기 울타리 조각: 기둥 · 벽(오른쪽 아래로 a / 왼쪽 아래로 b) · 문짝 — FENCE_KIT 기준점으로 변에 맞춰 그림
  'fence-wood-post': { src: '/assets/props/fence-wood-post.webp', ax: 0, ay: 0, crown: 0, raw: true },
  ...Object.fromEntries(BRIDGE_KINDS.flatMap((k) => Object.keys(BRIDGE_PIECES).map((p) => [`bridge-${k}-${p}`, { src: `/assets/props/bridge-${k}-${p}.webp`, ax: 0, ay: 0, crown: 0, raw: true }]))),
  ...Object.fromEntries(Object.keys(RAIL_THEMES).flatMap((t) => RAIL_PARTS.map((p) => [`rail-${t}-${p}`, { src: `/assets/props/rail-${t}-${p}.webp`, ax: 0, ay: 0, crown: 0, raw: true }]))), // 🚝
  'fence-wood-wall-a': { src: '/assets/props/fence-wood-wall-a.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-wood-wall-b': { src: '/assets/props/fence-wood-wall-b.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-wood-gate': { src: '/assets/props/fence-wood-gate.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-picket-post': { src: '/assets/props/fence-picket-post.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-picket-wall-a': { src: '/assets/props/fence-picket-wall-a.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-picket-wall-b': { src: '/assets/props/fence-picket-wall-b.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-picket-gate': { src: '/assets/props/fence-picket-gate.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-stone-post': { src: '/assets/props/fence-stone-post.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-stone-wall-a': { src: '/assets/props/fence-stone-wall-a.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-stone-wall-b': { src: '/assets/props/fence-stone-wall-b.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-stone-gate': { src: '/assets/props/fence-stone-gate.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-hedge-post': { src: '/assets/props/fence-hedge-post.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-hedge-wall-a': { src: '/assets/props/fence-hedge-wall-a.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-hedge-wall-b': { src: '/assets/props/fence-hedge-wall-b.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'fence-hedge-gate': { src: '/assets/props/fence-hedge-gate.webp', ax: 0, ay: 0, crown: 0, raw: true },
  // 꾸미기 소품 2차
  'bench': { src: '/assets/props/bench.webp', ax: 130, ay: 204, crown: 0 },
  'stepping-stones': { src: '/assets/props/stepping-stones.webp', ax: 120, ay: 100, crown: 0 },
  // 밭 구획 가운데 스프링클러: Lv.1~4 · Lv.5~9 (머리 둘) · Lv.10+ (큰 회전식). 물줄기는 drawSprinkler 가 그림
  'sprinkler': { src: '/assets/props/sprinkler.webp', ax: 203, ay: 289, crown: 0 }, // 기준점 = 관이 땅에 박힌 곳
  'sprinkler-2': { src: '/assets/props/sprinkler-2.webp', ax: 215, ay: 349, crown: 0 },
  'sprinkler-3': { src: '/assets/props/sprinkler-3.webp', ax: 195, ay: 378, crown: 0 },
  'sprinkler-tank': { src: '/assets/props/sprinkler-tank.webp', ax: 160, ay: 308, crown: 0 }, // 🧪 물비료 켠 스프링클러 옆 탱크 (기준점 = 받침돌 가운데)
  'signpost': { src: '/assets/props/signpost.webp', ax: 85, ay: 272, crown: 0 },
  'goddess-statue': { src: '/assets/props/goddess-statue.webp', ax: 180, ay: 466, crown: 0 }, // 받침 둥근 돌단 가운데
  'name-sign': { src: '/assets/props/name-sign.webp', ax: 232, ay: 500, crown: 0 }, // 기둥 밑동
  // 🏛️ 랜드마크: 받침판 마름모 가운데 (왼·오른 끝 높이)
  'lighthouse': { src: '/assets/props/lighthouse.webp', ax: 210, ay: 398, crown: 0 },
  'errand-center': { src: '/assets/props/errand-center.webp', ax: 236, ay: 356, crown: 0 }, // 📮 심부름센터: 3×3 칸 가운데 — 건물(2×2 크기)과 앞 자전거·상자·팻말을 함께 칸 안에 두려고 반 칸쯤 뒤로
  'seed-lab': { src: '/assets/props/seed-lab.webp', ax: 190, ay: 268, crown: 0 },
  'seed-lab-2': { src: '/assets/props/seed-lab-2.webp', ax: 200, ay: 280, crown: 0 }, // 🏗️ 증축 1단계: 1단계보다 1.05배 크게 그려진 그림 — 돌기둥 밑동(197,394)·온실 벽 끝(438,278)을 1단계와 같은 칸에
  'seed-lab-3': { src: '/assets/props/seed-lab-3.webp', ax: 198, ay: 362, crown: 0 }, // 🏗️ 증축 2단계 (탑·청록 지붕): 같은 1.05배 — 돌기둥 밑동(195,476)·온실 벽 끝(437,360) // 🧬 종자 연구소: 2×2 칸 가운데 (앞 돌기둥 밑 모서리 190,380 · 오른쪽 벽 끝 417,270)
  'onsen': { src: '/assets/props/onsen.webp', ax: 320, ay: 268, crown: 0 },
  'greenhouse': { src: '/assets/props/greenhouse.webp', ax: 385.2, ay: 775, crown: 0 }, // 🏡 3.6×3.6 칸 뼈대 전체 (꾸미기 칸·들고 있을 때). 기준점 = 받침 앞 아래 모서리
  'greenhouse-back': { src: '/assets/props/greenhouse-back.webp', ax: 385.2, ay: 775, crown: 0 }, // 🏡 뒷부분: 뒷벽·뒤 박공·뒤 받침 (안의 일꾼보다 뒤)
  'greenhouse-front': { src: '/assets/props/greenhouse-front.webp', ax: 385.2, ay: 775, crown: 0 }, // 🏡 앞부분: 앞벽·앞 박공(문간)·앞 지붕·앞 받침 (안의 일꾼보다 앞)
  'greenhouse-door': { src: '/assets/props/greenhouse-door.webp', ax: 0, ay: 0, crown: 0 }, // 🚪 온실 문짝 한 짝 (정면 그림 · 벽면에 비틀어 붙임)
  'dig-site': { src: '/assets/props/dig-site.webp', ax: 517, ay: 890.5, crown: 0 }, // ⛏️ 5×5 · 0.17.0 새 그림: 신전 단 위에 선 거대 석상 (바닥을 2:1 로 맞추려 세로 0.934배) · 기준점 = 돌 테두리 벽 밑선 왼·오른 끝 높이의 가운데 — 벽이 칸 선 밖으로 나오지 않게
  'fireworks-hill': { src: '/assets/props/fireworks-hill.webp', ax: 280, ay: 222, crown: 0 }, // 2×2, 언덕 왼·오른 끝 가운데
  'balloon-port': { src: '/assets/props/balloon-port.webp', ax: 210, ay: 178, crown: 0 },
  // 🔭 별 관측소: 정지 그림(몸통 + 닫힌 돔 — 꾸미기·누르기 판정) · 몸통(바닥 타원 가운데) · 돔 부품(날개 여는 10칸 시트) · 망원경 8칸 시트 (drawObservatory)
  'observatory': { src: '/assets/props/observatory.webp', ax: 254, ay: 648, crown: 0 },
  'observatory-base': { src: '/assets/props/observatory-base.webp', ax: 256, ay: 420, crown: 0 },
  'obs-dome-body': { src: '/assets/props/obs-dome-body.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'obs-dome-floor': { src: '/assets/props/obs-dome-floor.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'obs-dome-back': { src: '/assets/props/obs-dome-back.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'obs-dome-front': { src: '/assets/props/obs-dome-front.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'obs-scope': { src: '/assets/props/obs-scope.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'balloon': { src: '/assets/props/balloon.webp', ax: 111, ay: 352, crown: 0 }, // 바구니 밑 (코드로 띄움)
  'balloon-port-front': { src: '/assets/props/balloon-port-front.webp', ax: 210, ay: 178, crown: 0 }, // 정류장에서 앞 기둥·밧줄·깃발만 외곽선 따라 오린 것 (열기구 위에 다시)
  'heart-tree': { src: '/assets/props/heart-tree.webp', ax: 696.2, ay: 1300.1, crown: 0.42 }, // 🍄 4×4 심장 나무 (문은 왼쪽 앞을 봄)
  'moss-giant-teal': { src: '/assets/props/moss-giant-teal.webp', ax: 248, ay: 621, crown: 0.34 }, 'moss-giant-purple': { src: '/assets/props/moss-giant-purple.webp', ax: 197, ay: 685.8, crown: 0.38 }, 'moss-giant-family': { src: '/assets/props/moss-giant-family.webp', ax: 188.8, ay: 618.4, crown: 0.4 }, // 🍄 나무만큼 큰 버섯
  'moss-gate': { src: '/assets/props/moss-gate.webp', ax: 396, ay: 662.2, crown: 0 }, // 이끼 낀 돌문 (밑점: 두 기둥 가운데)
  'world-tree': { src: '/assets/props/world-tree.webp', ax: 791, ay: 1520.7, crown: 0 }, // 4×4: 잎은 예전 크기 그대로, 줄기 아래~받침만 4/3배로 넓힘 (잎이 받침보다 1.8배 — 위가 덜 무거워 보이게)
  'beehive': { src: '/assets/props/beehive.webp', ax: 100, ay: 221, crown: 0 },
  'chicken-coop': { src: '/assets/props/chicken-coop.webp', ax: 180, ay: 316, crown: 0 },
  'chicken-coop-2': { src: '/assets/props/chicken-coop-2.webp', ax: 182, ay: 332, crown: 0 },
  'chicken-coop-3': { src: '/assets/props/chicken-coop-3.webp', ax: 183, ay: 332, crown: 0 },
  'wheelbarrow': { src: '/assets/props/wheelbarrow.webp', ax: 120, ay: 135, crown: 0 },
  'mailbox': { src: '/assets/props/mailbox.webp', ax: 75, ay: 262, crown: 0 },
  // 👑 명인 전용 꾸미기 (작물 숙련 5등급 보상) — Gemini 그림을 extract-sprite.py 로 (모두 --holes --hole-rim — 바퀴살·난간 사이 흰 틈까지)
  'carrot-rocket': { src: '/assets/props/carrot-rocket.webp', ax: 172, ay: 395, crown: 0 },
  // 🥕 뽑아 발사할 때 따로 움직이는 두 장 (같은 캔버스에서 잘라 기준점이 같음): 구멍 난 흙더미 · 끝까지 그린 로켓
  'carrot-rocket-mound': { src: '/assets/props/carrot-rocket-mound.webp', ax: 172, ay: 395, crown: 0 },
  'carrot-rocket-body': { src: '/assets/props/carrot-rocket-body.webp', ax: 172, ay: 395, crown: 0 },
  'carrot-rocket-front': { src: '/assets/props/carrot-rocket-front.webp', ax: 172, ay: 395, crown: 0 }, // 로켓 끝을 덮는 앞쪽 흙 (꽂혀 있을 때 끝이 흙 속으로)
  'tomato-catapult': { src: '/assets/props/tomato-catapult.webp', ax: 210, ay: 299, crown: 0 },
  // 🍅 투석기 동작 4장 (Gemini 2×2 시트를 칸마다 맞춰 정렬 · 팔이 지나가는 곳 말고는 1번 몸체로 고정해 떨림 없음)
  //   1 장전(토마토 가득) · 2 휘두름 · 3 가로대에 걸림(빈 바가지) · 4 살짝 튕김. 보관함·상점 그림은 예전 한 장(tomato-catapult) 그대로
  'tomato-catapult-f1': { src: '/assets/props/tomato-catapult-f1.webp', ax: 211, ay: 318, crown: 0 },
  'tomato-catapult-f2': { src: '/assets/props/tomato-catapult-f2.webp', ax: 211, ay: 318, crown: 0 },
  'tomato-catapult-f3': { src: '/assets/props/tomato-catapult-f3.webp', ax: 211, ay: 318, crown: 0 },
  'tomato-catapult-f4': { src: '/assets/props/tomato-catapult-f4.webp', ax: 211, ay: 318, crown: 0 },
  'tomato-catapult-e1': { src: '/assets/props/tomato-catapult-e1.webp', ax: 211, ay: 318, crown: 0 }, // 빈 바가지 장전 자세 (여기서 토마토가 한 알씩 담김)
  'tomato-catapult-e2': { src: '/assets/props/tomato-catapult-e2.webp', ax: 211, ay: 318, crown: 0 }, // 빈 바가지로 내려오는 중
  'tomato-ball': { src: '/assets/props/tomato-ball.webp', ax: 20, ay: 20, crown: 0 }, // 던진 토마토 (투석기 그림 바닥 토마토를 오린 것)
  'popcorn-cart': { src: '/assets/props/popcorn-cart.webp', ax: 140, ay: 348, crown: 0 },
  'strawberry-milk-stand': { src: '/assets/props/strawberry-milk-stand.webp', ax: 210, ay: 399, crown: 0 },
  'pumpkin-carriage': { src: '/assets/props/pumpkin-carriage.webp', ax: 210, ay: 306, crown: 0 },
  'blueberry-ufo': { src: '/assets/props/blueberry-ufo.webp', ax: 200, ay: 346, crown: 0 },
  'watermelon-slide': { src: '/assets/props/watermelon-slide.webp', ax: 210, ay: 289, crown: 0 },
  'grape-trampoline': { src: '/assets/props/grape-trampoline.webp', ax: 210, ay: 312, crown: 0 },
  'pineapple-stage': { src: '/assets/props/pineapple-stage.webp', ax: 220, ay: 350, crown: 0 },
  'hay-bales': { src: '/assets/props/hay-bales.webp', ax: 120, ay: 173, crown: 0 },
  'flower-bed': { src: '/assets/props/flower-bed.webp', ax: 130, ay: 141, crown: 0 },
  'flower-pot': { src: '/assets/props/flower-pot.webp', ax: 65, ay: 150, crown: 0 },
  'lamp-post': { src: '/assets/props/lamp-post.webp', ax: 92, ay: 400, crown: 0 },
  // 꾸미기 3차 (앵커 = 바닥 중심. 2×2 장식은 발자국 가운데)
  // 풍차: 몸체 + 날개(같은 캔버스·같은 자르기 영역이라 앵커가 같다). 날개는 SAILS 로 돌린다. 칸 그림은 날개 달린 원본
  'windmill': { src: '/assets/props/windmill.webp', ax: 236, ay: 500, crown: 0, icon: '/assets/props/windmill-icon.webp' },
  // 날개: 정면에서 본 십자 그림(가운데 둥근 축 머리 포함, 축 중심이 이미지 정중앙). SAILS 가 눕혀서 돌림
  'windmill-rotor': { src: '/assets/props/windmill-rotor.webp', ax: 0, ay: 0, crown: 0, raw: true },
  'windmill-axle': { src: '/assets/props/windmill-axle.webp', ax: 236, ay: 500, crown: 0 }, // 날개 뒤 굴대 (고정)
  'windmill-still': { src: '/assets/props/windmill-icon.webp', ax: 236, ay: 500, crown: 0 }, // 날개 달린 정지 그림 (꾸미기 화면)
  // 관람차: 받침(다리·승강장·매표소) + 정면 바퀴 + 곤돌라. 받침·정지 그림은 같은 자르기 영역이라 앵커가 같다 (승강장 마름모 가운데). FERRIS 가 바퀴를 돌리고 곤돌라를 매닮
  'ferris-wheel': { src: '/assets/props/ferris-base.webp', ax: 350, ay: 847, crown: 0, icon: '/assets/props/ferris-still.webp' },
  'ferris-still': { src: '/assets/props/ferris-still.webp', ax: 350, ay: 847, crown: 0 }, // 곤돌라까지 달린 정지 그림 (꾸미기 화면)
  'ferris-ring': { src: '/assets/props/ferris-ring.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 정면 바퀴 (축이 이미지 정중앙)
  'ferris-gondola': { src: '/assets/props/ferris-gondola.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 곤돌라 하나 (거는 점 = 위 가운데)
  'cow-pen': { src: '/assets/props/cow-pen.webp', ax: 262, ay: 330, crown: 0 },
  // 상점 업그레이드 단계 (DECOR_TIERS): 1단계와 같은 배율·같은 발자국, 기준점은 지붕 위치로 맞춤
  'cow-pen-2': { src: '/assets/props/cow-pen-2.webp', ax: 265, ay: 341, crown: 0 },
  'cow-pen-3': { src: '/assets/props/cow-pen-3.webp', ax: 264, ay: 341, crown: 0 },
  'jam-workshop': { src: '/assets/props/jam-workshop.webp', ax: 260, ay: 423, crown: 0 }, // 앵커 = 2×2 바닥 마름모 가운데
  // 빵집·치즈 공방: 잼 공방과 같은 틀의 그림 (같은 520px 폭·같은 바닥 자리)
  'bakery': { src: '/assets/props/bakery.webp', ax: 260, ay: 418, crown: 0 },
  'cheese-workshop': { src: '/assets/props/cheese-workshop.webp', ax: 260, ay: 418, crown: 0 },
  'fountain': { src: '/assets/props/fountain.webp', ax: 210, ay: 330, crown: 0 },
  'pond': { src: '/assets/props/pond.webp', ax: 240, ay: 205, crown: 0 },
  'picnic': { src: '/assets/props/picnic.webp', ax: 240, ay: 160, crown: 0 },
  'tree-apple': { src: '/assets/props/tree-apple.webp', ax: 190, ay: 410, crown: 0.36 },
  // 자연 4차: 벚나무(큰 나무도 선명하게 2배 해상도)·버섯 군락·갈대. 앵커 = 밑동 가운데
  'tree-cherry': { src: '/assets/props/tree-cherry.webp', ax: 400, ay: 840, crown: 0.36 },
  'mushrooms': { src: '/assets/props/mushrooms.webp', ax: 128, ay: 222, crown: 0 },
  'reeds': { src: '/assets/props/reeds.webp', ax: 141, ay: 296, crown: 0 },
  'doghouse': { src: '/assets/props/doghouse.webp', ax: 150, ay: 249, crown: 0 }, // 기준점 = 바닥 마름모 가운데 (예전 296 은 앞 모서리라 집이 칸 뒤쪽으로 밀려 보였음)
  // 주문 게시판. 앵커 = 두 기둥 밑동의 가운데. 판자 면은 오른쪽 아래를 봄 (뒤집기 R 로 왼쪽 아래)
  'order-board': { src: '/assets/props/order-board.webp', ax: 198, ay: 424, crown: 0 },
  // 반려동물 집: 강아지 집은 개집, 캣타워는 처음 캣타워와 같은 구도라 기준점이 같음
  ...Object.fromEntries(['doghouse-corgi', 'doghouse-poodle', 'doghouse-bichon'].map((n) => [n, { src: `/assets/props/${n}.webp`, ax: 150, ay: 249, crown: 0 }])),
  ...Object.fromEntries(['cat-tower', 'cat-tower-calico', 'cat-tower-gray', 'cat-tower-black'].map((n) => [n, { src: `/assets/props/${n}.webp`, ax: 215, ay: 380, crown: 0 }])),
  'gumiho-bath': { src: '/assets/props/gumiho-bath.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 🦊♨️ 온천에서 변신한 구미호 (fox-girl.js)
  'dragon-bath': { src: '/assets/props/dragon-bath.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 🐉♨️ 온천에 간 눈꽃 아기 용 (dragon-bath.js)
  // 토끼장: 앵커 = 아래 우리 바닥 마름모 가운데 (흰 토끼·롭이어 같은 그림)
  ...Object.fromEntries(['rabbit-hutch', 'rabbit-hutch-lop'].map((n) => [n, { src: '/assets/props/rabbit-hutch.webp', ax: 222, ay: 352, crown: 0 }])),
  ...Object.fromEntries(['dog-brown', 'dog-corgi', 'dog-poodle', 'dog-bichon', 'cat-orange', 'cat-gray', 'cat-calico', 'cat-black', 'chicken', 'chick-yellow', 'chick-striped', 'rabbit-white', 'rabbit-lop', 'fox', 'bear', 'raccoon', 'hedgehog', 'deer', 'redpanda', 'panda', 'alpaca', 'penguin', 'hamster', 'polarbear', 'tit', 'parrot', 'otter', 'capybara', 'stag', 'owl', 'turtle', 'gumiho', 'dragon']
    .map((n) => [`pet-${n}`, { src: `/assets/props/pet-${n}.webp`, ax: 0, ay: 0, crown: 0, raw: true }])), // 동물 동작 시트 (PETS)
  // 해바라기 화단: 앵커 = 바닥 마름모 가운데 (왼쪽 끝 y≈206·오른쪽 끝 y≈193·앞 모서리 y≈291)
  'sunflower-bed': { src: '/assets/props/sunflower-bed.webp', ax: 160, ay: 200, crown: 0 },
  'woodpile': { src: '/assets/props/woodpile.webp', ax: 150, ay: 182, crown: 0 }, // 기준점 = 장작 더미 바닥 가운데 (그루터기 포함)
  'watering-can': { src: '/assets/props/watering-can.webp', ax: 112, ay: 186, crown: 0 },
  // 꾸미기 4차: 농장 소품·마을 쉼터 (앵커 = 왼쪽·오른쪽 끝 밑동의 가운데)
  'milk-cans': { src: '/assets/props/milk-cans.webp', ax: 150, ay: 248, crown: 0 },
  'veg-baskets': { src: '/assets/props/veg-baskets.webp', ax: 145, ay: 260, crown: 0 },
  'weathervane': { src: '/assets/props/weathervane.webp', ax: 82, ay: 312, crown: 0 },
  'water-pump': { src: '/assets/props/water-pump.webp', ax: 146, ay: 323, crown: 0 },
  'tool-rack': { src: '/assets/props/tool-rack.webp', ax: 150, ay: 270, crown: 0 },
  'swing': { src: '/assets/props/swing.webp', ax: 150, ay: 272, crown: 0 },
  'parasol-table': { src: '/assets/props/parasol-table.webp', ax: 150, ay: 312, crown: 0 },
  'rose-arch': { src: '/assets/props/rose-arch.webp', ax: 148, ay: 272, crown: 0 },
  'lemonade-stand': { src: '/assets/props/lemonade-stand.webp', ax: 168, ay: 238, crown: 0 },
  'hammock': { src: '/assets/props/hammock.webp', ax: 152, ay: 252, crown: 0 },
  // 🏘️ 마을 소품: 뜨개질 바구니 · 낡은 여행가방 · 신문 가판대 · 장독대 (기준점 = 바닥 발자국 가운데)
  'knitting-basket': { src: '/assets/props/knitting-basket.webp', ax: 120, ay: 207, crown: 0 },
  'old-suitcases': { src: '/assets/props/old-suitcases.webp', ax: 130, ay: 179, crown: 0 },
  'newspaper-stand': { src: '/assets/props/newspaper-stand.webp', ax: 153, ay: 280, crown: 0 },
  'jangdokdae': { src: '/assets/props/jangdokdae.webp', ax: 149, ay: 136, crown: 0 },
  // 🧺 이불 빨래: 이불 건 그림(꾸미기 칸·집기용) · 빈 건조대 · 이불만 · 이불 앞에 오는 틀(앞 다리·빨래집게) — 넷 다 같은 판(300×335), 앵커 = 네 발 가운데
  ...Object.fromEntries(['quilt-rack', 'quilt-rack-empty', 'quilt-rack-cloth', 'quilt-rack-over'].map((n) => [n, { src: `/assets/props/${n}.webp`, ax: 142, ay: 265, crown: 0 }])),
  'merchant-wagon': { src: '/assets/props/merchant-wagon.webp', ax: 200, ay: 318, crown: 0 },
  // 🦢 백조 보트 (선착장 특상품): 앞모습(머리 ↙ = +j 로 감) · 뒷모습(머리 ↗ = -j) — 뒤집으면 ↘ +i · ↖ -i. 기준점 = 배 바닥 가운데 (물에 잠기는 선)
  // 🦢 블렌더 3D 모델(tools/render-swan-boat.py)을 밑그림으로 칠한 그림 · 기준점 = 물에 닿는 배 한가운데 · -over = 탄 일꾼 앞을 가리는 뱃전·등받이·날개 (같은 3D 모델에서 뽑은 윤곽)
  'swan-boat-front': { src: '/assets/props/swan-boat-front.webp', ax: 174, ay: 242, crown: 0 },
  'swan-boat-back': { src: '/assets/props/swan-boat-back.webp', ax: 160, ay: 328, crown: 0 },
  'swan-boat-front-over': { src: '/assets/props/swan-boat-front-over.webp', ax: 174, ay: 242, crown: 0 },
  'swan-boat-back-over': { src: '/assets/props/swan-boat-back-over.webp', ax: 160, ay: 328, crown: 0 },
  // ❄️ 겨울 휴업: 조종석에 천 덮개를 씌운 보트 · 보트 대는 쪽에 밧줄과 눈송이 팻말을 건 선착장 (같은 캔버스·기준점 — 눈은 자동으로 얹힘)
  'swan-boat-front-winter': { src: '/assets/props/swan-boat-front-winter.webp', ax: 174, ay: 242, crown: 0 },
  'swan-boat-back-winter': { src: '/assets/props/swan-boat-back-winter.webp', ax: 160, ay: 328, crown: 0 },
  // 떠돌이 상인 전용 희귀품
  'fox-den': { src: '/assets/props/fox-den.webp', ax: 160, ay: 214, crown: 0 },
  'raccoon-log': { src: '/assets/props/raccoon-log.webp', ax: 150, ay: 250, crown: 0 },
  'hedgehog-burrow': { src: '/assets/props/hedgehog-burrow.webp', ax: 160, ay: 292, crown: 0 },
  'fawn-nest': { src: '/assets/props/fawn-nest.webp', ax: 165, ay: 262, crown: 0 },
  // 레서판다 그루터기: 앵커 = 그루터기 밑동 가운데. 위 단(ROOFS)에 올라가 잠
  'red-panda-stump': { src: '/assets/props/red-panda-stump.webp', ax: 163, ay: 244, crown: 0 }, // 밑동(원통) 바닥 가운데 — 예전 280 은 앞 뿌리 끝이라 그루터기가 칸 뒤쪽으로 밀려 보였음
  'panda-house': { src: '/assets/props/panda-house.webp', ax: 170, ay: 232, crown: 0 },
  'alpaca-barn': { src: '/assets/props/alpaca-barn.webp', ax: 176, ay: 214, crown: 0 },
  'penguin-igloo': { src: '/assets/props/penguin-igloo.webp', ax: 172, ay: 156, crown: 0 },
  'hamster-house': { src: '/assets/props/hamster-house.webp', ax: 160, ay: 238, crown: 0 },
  'turtle-house': { src: '/assets/props/turtle-house.webp', ax: 160, ay: 200, crown: 0 }, // 🐢 거북이 돌집: 앵커 = 돌집 앞 흙바닥 가운데
  'polar-bear-den': { src: '/assets/props/polar-bear-den.webp', ax: 170, ay: 152, crown: 0 }, // 2×2 칸 — 눈 바닥 판 가운데 (왼쪽·오른쪽 끝 높이 평균)
  // 물가 수달 굴 · 유자 온천: 2×2 칸 — 바닥 마름모 가운데 (왼쪽·오른쪽 끝 높이와 앞 모서리에서)
  'otter-holt': { src: '/assets/props/otter-holt.webp', ax: 170, ay: 139, crown: 0 },
  'bear-den': { src: '/assets/props/bear-den.webp', ax: 208, ay: 190, crown: 0 }, // 🐻 아기 곰 바위굴: 앵커 = 바닥이 가장 넓은 줄(좌우 끝 y≈190)의 가운데 = 2×2 발자국 가운데
  'capybara-onsen': { src: '/assets/props/capybara-onsen.webp', ax: 170, ay: 150, crown: 0 },
  'parrot-stand': { src: '/assets/props/parrot-stand.webp', ax: 160, ay: 385, crown: 0 }, // 1칸 — 둥근 나무 받침 가운데
  'tit-perch': { src: '/assets/props/tit-perch.webp', ax: 152, ay: 355, crown: 0 }, // 1칸 — 눈 바닥 판 가운데 // 1칸 — 흙 바닥 가운데 // 2×2 칸 — 눈 바닥 마름모 가운데 // 2×2 칸 — 오두막 바닥 마름모 가운데 // 2×2 칸 — 그 가운데가 ax·ay (바닥 풀밭 가운데)
  'golden-coop': { src: '/assets/props/golden-coop.webp', ax: 160, ay: 300, crown: 0 },
  'rainbow-mushrooms': { src: '/assets/props/rainbow-mushrooms.webp', ax: 160, ay: 262, crown: 0 },
  'crystal-garden': { src: '/assets/props/crystal-garden.webp', ax: 160, ay: 290, crown: 0 },
  'star-lamp': { src: '/assets/props/star-lamp.webp', ax: 228, ay: 700, crown: 0 },
  'wishing-well': { src: '/assets/props/wishing-well.webp', ax: 170, ay: 380, crown: 0 },
  'ice-egg': { src: '/assets/props/snow-nest.webp', icon: '/assets/props/ice-egg.webp', ax: 293, ay: 205, crown: 0 }, // 🥚 눈구름 둥지 (1칸): 알과 앞 테두리는 drawSnowEgg 가 따로 그림
  'fox-bead': { src: '/assets/props/fox-cushion.webp', icon: '/assets/props/fox-bead.webp', ax: 279.4, ay: 204.5, crown: 0 }, // 🪷 여우구슬 방석 (1칸): 구슬은 drawFoxBead 가 따로 그림 · icon 은 구슬까지 있는 그림
  'dew-spring': { src: '/assets/props/dew-spring.webp', ax: 170, ay: 203, crown: 0 }, // 1칸 — 바닥 마름모 가운데 (흙 받침은 지우고 풀만 흐리게 남김)
  'world-sapling': { src: '/assets/props/world-sapling.webp', ax: 149, ay: 368, crown: 0.28 }, // 1칸 세계수 묘목 (흙 받침 지움)
  'fairy-house': { src: '/assets/props/fairy-house.webp', ax: 165, ay: 335, crown: 0 },
  'snow-tree': { src: '/assets/props/snow-tree.webp', ax: 160, ay: 540, crown: 0 }, // 🎄 눈꽃 트리 (1칸 — 나무통 밑 가운데)
  'snow-tree-lit': { src: '/assets/props/snow-tree-lit.webp', ax: 160, ay: 540, crown: 0 }, // 밤: 전구가 켜진 같은 트리
  'tree-gift': { src: '/assets/props/tree-gift.webp', ax: 80, ay: 160, crown: 0 }, // 트리 밑 선물 상자
  // ✨ 특등급 귀한 물건 (2×2 · 임시 그림 400×360 — 바닥 가운데)
  'sakura-teahouse': { src: '/assets/props/sakura-teahouse.webp', ax: 321, ay: 387, crown: 0 }, // 🌸 3×3 정원 — 돌 테두리 마름모 가운데 · 받은 그림 바닥이 격자보다 조금 가팔라(0.525) 세로 ×0.95 로 2:1 에 맞춤
  'shaved-ice-stand': { src: '/assets/props/shaved-ice-stand.webp', ax: 320, ay: 421, crown: 0 }, // 🍧 3×3 정원 — 돌 테두리 마름모 가운데 · 받은 그림 바닥이 0.525 로 조금 가팔라 세로 ×0.95
  'wine-cellar': { src: '/assets/props/wine-cellar.webp', ax: 321, ay: 410, crown: 0 }, // 🍷 3×3 정원 — 돌 테두리 마름모 가운데 · 받은 그림 바닥이 0.525 로 조금 가팔라 세로 ×0.95
  'bungeoppang-stall': { src: '/assets/props/bungeoppang-stall.webp', ax: 319, ay: 404, crown: 0 }, // 🐟 3×3 정원 — 돌 테두리 마름모 가운데 · 마젠타 배경을 지움 · 받은 그림 바닥이 0.525 로 조금 가팔라 세로 ×0.95
  'lantern-pavilion': { src: '/assets/props/lantern-pavilion.webp', ax: PAV.ax, ay: PAV.ay, crown: 0 }, // 🏮 2×2 칸 — 계단·화분까지 칸 안에
  'lantern-pavilion-lit': { src: '/assets/props/lantern-pavilion-lit.webp', ax: PAV.ax, ay: PAV.ay, crown: 0 }, // 밤: 등불이 켜진 같은 정자
  'sky-lantern': { src: '/assets/props/sky-lantern.webp', ax: 50, ay: 120, crown: 0 }, // 떠오르는 풍등 (밑 가운데)
  'cloud-machine': { src: '/assets/props/cloud-machine.webp', ax: 125, ay: 280, crown: 0 }, // ☁️ 화덕 바닥 가운데. 굴뚝 입 (125, 40) · 거울 (220, 75)
  'rain-cloud': { src: '/assets/props/rain-cloud.webp', ax: 80, ay: 49, crown: 0 }, // 떠다니는 꼬마 구름 (가운데)
  'sun-prism': { src: '/assets/props/prism-base.webp', icon: '/assets/props/sun-prism.webp', ax: 149, ay: 224, crown: 0 }, // 🔆 받침(대야 가운데). 유리 프리즘은 따로 그 위에 둥실 (drawPrismGlass)
  'prism-glass': { src: '/assets/props/prism-glass.webp', ax: 147, ay: 108, crown: 0 }, // 떠 있는 유리 프리즘 (가운데)
  'easel': { src: '/assets/props/easel.webp', ax: 152, ay: 370, crown: 0 }, // 🎨 캔버스 자리는 뚫려 있고 그 뒤에 그림일기를 비틀어 그림 (EASEL_QUAD)
  'chestnut-brazier': { src: '/assets/props/chestnut-brazier.webp', ax: 256, ay: 372, crown: 0 }, // 🌰 군밤 기계 (2×2 — 불통 바닥 가운데). 자리는 BRAZIER
  'waterwheel': { src: '/assets/props/waterwheel.webp', ax: 224.75, ay: 342, crown: 0, icon: '/assets/props/waterwheel-icon.webp' }, // 🌊 물레방아 방앗간 (2×2, 바퀴 없이 — 앞 오른쪽 벽에 축 머리). 자리는 WHEEL
  'waterwheel-spin': { src: '/assets/props/waterwheel-spin.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 🌊 물레바퀴 도는 그림 48장 (블렌더 3D 렌더, 8×6 · 칸 192px · 가운데가 축) — 45° 돌면 처음 모양
  'chestnut-wheel': { src: '/assets/props/chestnut-wheel.webp', ax: 120, ay: 120, crown: 0 }, // 원통 끝 바퀴 (정면 원 · 가운데 축) — 아이소로 눕혀 돌림
  'chestnut-crank': { src: '/assets/props/chestnut-crank.webp', ax: 11, ay: 21, crown: 0 }, // 바퀴 손잡이 (핀 끝이 기준점 · 늘 축 방향 오른쪽 아래로 튀어나옴)
  'chestnut': { src: '/assets/props/chestnut.webp', ax: 32, ay: 28, crown: 0 }, // 톡 튀어 오르는 군밤 한 알
  'ice-fishing': { src: '/assets/props/ice-fishing.webp', ax: 224, ay: 118, crown: 0 }, // 🎣 얼음 낚시터 (2×2 — 얼음 판 가운데). 낚싯대(코드로 그림)·줄·물고기 자리는 FISHING
  'ice-fish': { src: '/assets/props/ice-fish.webp', ax: 40, ay: 23, crown: 0 }, // 펄떡 튀어 오르는 물고기 (왼쪽을 봄) = 🐟 도감의 빙어
  // 🐟 물고기 도감의 다른 종류 (public/fish.js): 왼쪽을 봄 · 기준점은 그림 가운데 · 화면 폭은 dw
  ...Object.fromEntries(FISH_KINDS.filter((k) => k.art !== 'ice-fish').map((k) => [k.art, { src: `/assets/props/${k.art}.webp`, ax: k.size[0] / 2, ay: k.size[1] / 2, crown: 0 }])),
  'bubble-machine': { src: '/assets/props/bubble-machine.webp', ax: 120, ay: 300, crown: 0 }, // 🫧 네 발 가운데. 고리 가운데는 (258, 110)
  fairy: { src: '/assets/props/fairy.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 요정 동작 시트 (FAIRY)
  'fairy-queen': { src: '/assets/props/fairy-queen.webp', ax: 0, ay: 0, crown: 0, raw: true }, // 여왕 요정 (FAIRY_QUEEN)
  // 겨울 눈사람 (SNOWMEN: 생김새 번호 → 그림). 녹은 모습은 하나를 좌우만 바꿔 씀
  'snowman-tophat': { src: '/assets/props/snowman-tophat.webp', ax: 135, ay: 351, crown: 0 },
  'snowman-beanie': { src: '/assets/props/snowman-beanie.webp', ax: 114, ay: 323, crown: 0 },
  'snowman-bucket': { src: '/assets/props/snowman-bucket.webp', ax: 122, ay: 340, crown: 0 },
  'snowman-plain': { src: '/assets/props/snowman-plain.webp', ax: 105, ay: 288, crown: 0 },
  'snowman-earmuffs': { src: '/assets/props/snowman-earmuffs.webp', ax: 119, ay: 286, crown: 0 },
  'snowman-bunny': { src: '/assets/props/snowman-bunny.webp', ax: 116, ay: 318, crown: 0 },
  'snowman-sprout': { src: '/assets/props/snowman-sprout.webp', ax: 100, ay: 285, crown: 0 },
  'snow-duck': { src: '/assets/props/snow-duck.webp', ax: 130, ay: 266, crown: 0 },
  'snowman-melted': { src: '/assets/props/snowman-melted.webp', ax: 140, ay: 127, crown: 0 },
};
// 🎪 테마 소품 (game.js THEME_SETS): [id, 논리 폭 w(칸 폭 32), 발자국 n, 그림 폭, 그림 높이] → 기준점 = 가로 가운데 · 바닥에서 발자국 반높이(n×8)의 3/4 위
const THEME_ART = [
  ['herb-planter', 26, 1, 286, 270], ['pot-shelf', 24, 1, 264, 306], ['crop-stake', 10, 1, 260, 404], ['seed-stand', 20, 1, 260, 344],
  ['can-rack', 22, 1, 260, 367], ['cafe-table', 38, 1, 418, 287], ['menu-board', 14, 1, 260, 328], ['flower-pergola', 54, 2, 594, 577],
  ['coffee-cart', 40, 1, 440, 528], ['log-stools', 18, 1, 260, 238], ['string-lights', 36, 1, 396, 500], ['camp-chair', 24, 1, 264, 235],
  ['clothesline', 36, 1, 396, 365], ['camp-tent', 54, 2, 594, 453], ['flower-buckets', 24, 1, 264, 217], ['vine-trellis', 32, 1, 352, 420],
  ['flower-steps', 36, 1, 396, 430], ['flower-cart', 44, 1, 484, 384], ['wood-deck', 32, 1, 352, 233], ['fishing-stool', 28, 1, 308, 290],
  ['duck-family', 28, 1, 308, 178], ['lily-basin', 26, 1, 286, 221], ['balloon-bunch', 20, 1, 260, 454], ['flag-garland', 36, 1, 396, 416],
  ['ring-toss', 30, 1, 330, 292], ['cotton-candy-cart', 40, 1, 440, 531], ['fruit-stall', 38, 1, 418, 385], ['market-booth', 50, 2, 550, 569],
  ['basket-pile', 26, 1, 286, 234], ['hanging-scale', 18, 1, 260, 410], ['book-shelf', 26, 1, 286, 435], ['rocking-chair', 22, 1, 260, 337],
  ['reading-lantern', 10, 1, 260, 546], ['blanket-basket', 16, 1, 260, 272], ['firefly-jars', 16, 1, 260, 311], ['moon-lamp', 12, 1, 260, 506],
  ['star-pot', 16, 1, 260, 324], ['star-daybed', 44, 1, 484, 389], ['marble-urn', 24, 1, 264, 330], ['gold-lamp', 12, 1, 260, 930],
  ['topiary-rabbit', 24, 1, 264, 418], ['fountain-gazebo', 56, 2, 616, 768],
  // ✨ 특등급 작물로 사는 테마 소품
  ['cold-frame', 30, 1, 330, 328], ['bug-hotel', 18, 1, 260, 357], ['compost-bin', 26, 1, 286, 284], ['rain-barrel', 20, 1, 260, 427],
  ['cake-case', 28, 1, 308, 346], ['garden-sofa', 30, 1, 374, 324], ['bike-planter', 27, 1, 352, 358], ['bean-sacks', 28, 1, 308, 238],
  ['canoe-rack', 31, 1, 440, 335], ['lantern-post', 16, 1, 260, 520], ['camp-kitchen', 30, 1, 330, 312], ['tripod-pot', 28, 1, 308, 373],
  ['flower-trike', 29, 1, 374, 285], ['wreath-stand', 20, 1, 260, 361], ['flower-cabinet', 22, 1, 260, 414], ['potting-bench', 30, 1, 330, 324],
  ['rowboat', 31, 1, 440, 310], ['dock-lamp', 18, 1, 260, 593], ['frog-fountain', 28, 1, 308, 284], ['reed-pot', 20, 1, 260, 446],
  ['mini-carousel', 54, 2, 594, 651], ['shooting-booth', 30, 1, 374, 409], ['mask-stand', 20, 1, 260, 378], ['festival-drum', 24, 1, 264, 357],
  ['spice-stall', 30, 1, 330, 369], ['cheese-stack', 30, 1, 330, 253], ['bread-rack', 24, 1, 264, 361], ['pottery-stall', 30, 1, 352, 281],
  ['globe-stand', 18, 1, 260, 399], ['typewriter-desk', 28, 1, 308, 347], ['book-tower', 18, 1, 260, 447], ['free-library', 18, 1, 260, 449],
  ['glow-mushrooms', 18, 1, 260, 285], ['moon-swing', 30, 1, 330, 366], ['star-mobile', 16, 1, 260, 522], ['lantern-tree', 30, 1, 330, 344],
  ['swan-dock', 28, 1, 308, 295, 27], ['sundial', 30, 1, 330, 360], ['bird-bath', 18, 1, 260, 379], ['marble-bench', 28, 1, 330, 334], ['armillary', 18, 1, 260, 563],
  ['cucumber-trellis', 30, 1, 330, 334, -2], ['pot-tower', 18, 1, 260, 504, -44, 2], ['bird-feeder', 18, 1, 260, 541, -14, -2], ['hoop-tunnel', 32, 1, 330, 258, -10, -14],
  ['egg-chair', 20, 1, 264, 459, -23, -10], ['lemon-tree', 20, 1, 260, 360, -40, -2], ['planter-screen', 24, 1, 330, 432, -5, 6], ['gramophone-table', 20, 1, 260, 493, -13],
  ['trail-board', 26, 1, 286, 312, -14], ['sleeping-bags', 24, 1, 264, 252, -19], ['mushroom-stump', 22, 1, 260, 237, -22], ['firewood-jige', 24, 1, 264, 304, -11, 10],
  ['wrap-counter', 28, 1, 308, 327, -6], ['hydrangea-urn', 20, 1, 260, 310, -45, -4], ['basket-post', 20, 1, 260, 386, -34, -2], ['flower-sign', 20, 1, 260, 372, -45, 73],
  ['rod-rack', 26, 1, 286, 403, -12], ['life-ring', 18, 1, 260, 417, -43, 4], ['stone-cairn', 20, 1, 260, 261, -21], ['kingfisher-house', 16, 1, 260, 519, -46],
  ['goldfish-tub', 30, 1, 330, 307, -13], ['photo-board', 26, 1, 286, 354, -6], ['pinwheel-stand', 26, 1, 286, 343, -5], ['high-striker', 22, 1, 260, 460, -15, -25],
  ['honey-stall', 30, 1, 330, 365, -2, -3], ['toy-stall', 30, 1, 330, 385, -9], ['yarn-stall', 28, 1, 308, 339, -4, -2], ['chicken-crates', 26, 1, 286, 340, -4],
  ['book-cart', 32, 1, 352, 268, -30, -6], ['postcard-spinner', 12, 1, 260, 677, -44], ['owl-statue', 18, 1, 260, 511, -22], ['cushion-bench', 30, 1, 330, 315, 4, -10],
  ['small-telescope', 24, 1, 264, 365, -44, -8], ['moonflower-bed', 28, 1, 308, 266, -10], ['star-chime', 18, 1, 260, 512, -12, -42], ['candle-steps', 28, 1, 308, 285, 2],
  ['column-ruin', 21, 1, 286, 390, -9], ['bronze-lion', 30, 1, 330, 343, -2, -5], ['spiral-topiary', 26, 1, 286, 399, -2, -4], ['gilded-birdcage', 16, 1, 260, 546, -40, 10],
  // 🎁 이웃 꾸러미 (특등급 주문의 답례)
  ['gourmet-table', 34, 1, 374, 313], ['tasting-cart', 34, 1, 374, 425], ['tea-table', 28, 1, 308, 266], ['dessert-stand', 18, 1, 260, 413],
  ['stone-oven', 32, 1, 352, 335], ['bbq-grill', 26, 1, 286, 349], ['spit-roast', 32, 1, 352, 298], ['smokehouse', 28, 1, 308, 367],
  ['gamasot', 32, 1, 352, 285], ['tteok-mortar', 30, 1, 330, 275], ['kimchi-tub', 30, 1, 330, 234], ['chili-mat', 32, 1, 352, 258],
  ['gotgam-rack', 28, 1, 308, 349], ['noodle-rack', 30, 1, 330, 306], ['preserves-shelf', 26, 1, 286, 337], ['herb-ladder', 24, 1, 264, 364],
  ['bread-table', 30, 1, 330, 342], ['ice-cream-churn', 22, 1, 260, 273], ['barrel-table', 26, 1, 286, 367], ['chopping-stump', 28, 1, 308, 278],
  ['serving-counter', 34, 1, 374, 295], ['stock-pot', 28, 1, 308, 343], ['tray-rack', 24, 1, 264, 359], ['milk-crate', 24, 1, 264, 213],
  ['iron-stove', 28, 1, 308, 345], ['cider-barrels', 32, 1, 352, 369], ['lunch-bench', 30, 1, 330, 253], ['soup-sign', 22, 1, 260, 372],
  ['fish-ice-stall', 30, 1, 330, 281], ['dried-fish-rack', 30, 1, 330, 387], ['grain-stall', 32, 1, 352, 259], ['egg-crates', 22, 1, 260, 273],
  ['skewer-cart', 32, 1, 352, 359], ['hwachae-table', 26, 1, 286, 347], ['festival-cake-cart', 30, 1, 330, 330], ['candy-jars', 26, 1, 286, 272],
  ['bean-roaster', 30, 1, 330, 362], ['pour-over-cart', 30, 1, 330, 373], ['waffle-table', 28, 1, 308, 308], ['iced-drink-table', 22, 1, 260, 313],
  ['sikhye-crock', 30, 1, 330, 280], ['snack-soban', 22, 1, 260, 252], ['rice-sacks', 30, 1, 330, 266], ['meju-rack', 32, 1, 352, 393],
];
// 기준점 = 바닥 발자국(마름모)의 가운데: 그림 폭 전체가 발자국이면 가운데는 맨 아래에서 폭의 1/4 위 (2:1). dy: 그림마다 더 맞출 칸 px
const themeAy = (W, H, dy = 0) => Math.round(H - W / 4 - dy); // dy(그림 px): 다리·말뚝이 발자국 밖으로 내려온 그림은 그만큼 기준점을 올려 그림을 내림
// 🏺 받침대에 올린 유물 (240×320, 바닥 마름모 가운데 120·262 — tools 의 relic_stand.py 로 돌 받침대 + 유물 그림을 합성)
for (const r of Object.values(RELICS).flat()) for (const id of [`relic-${r.id}`, `relic-gold-${r.id}`]) IMG_TREES[id] = { src: `/assets/props/${id}.webp`, ax: 120, ay: 262, crown: 0 }; // relic-gold-: ✨ 금빛 복원판
for (const { id } of TROPHIES) IMG_TREES[id] = { src: `/assets/props/${id}.webp`, ax: 120, ay: 312, crown: 0 }; // 🗿 보스 전리품 (240×370 · tools/trophy-stand.py)
for (const [id, w, n, W, H, dy, dx = 0] of THEME_ART) IMG_TREES[id] = { src: `/assets/props/${id}.webp`, ax: W / 2 + dx, ay: themeAy(W, H, dy), crown: 0 }; // dx(그림 px): 바닥 가운데가 그림 가운데에서 비낀 만큼
// 🎪 밤에 켜지는 테마 소품: 그림 픽셀 자리 [x, y] (그림 원본 크기 기준) · r 빛 반경 · a 세기 · col 빛깔 · pulse 반딧불처럼 깜빡
const THEME_DIM = Object.fromEntries(THEME_ART.map(([id, w, n, W, H, dy, dx = 0]) => [id, { K: w / W, ax: W / 2 + dx, ay: themeAy(W, H, dy) }]));
const THEME_LIGHTS = {
  'reading-lantern': { r: 15, a: 0.5, p: [[172, 275]] },
  'lantern-post': { r: 13, a: 0.5, p: [[45, 184], [216, 159]] },
  'dock-lamp': { r: 15, a: 0.5, p: [[56, 262]] },
  'typewriter-desk': { r: 12, a: 0.45, p: [[100, 42]] },
  'book-tower': { r: 13, a: 0.45, p: [[91, 62]] },
  'swan-dock': { r: 12, a: 0.45, p: [[57, 81]] },
  'glow-mushrooms': { r: 9, a: 0.4, col: '140,240,235', pulse: true, p: [[95, 57], [56, 127], [196, 85]] },
  'star-mobile': { r: 6, a: 0.4, col: '255,235,160', p: [[127, 295]] },
  'lantern-tree': { r: 6, a: 0.5, col: '255,210,170', p: [[190, 155], [113, 235], [89, 131], [237, 120], [62, 230], [237, 243], [278, 221]] },
  'gold-lamp': { r: 20, a: 0.55, p: [[130, 200]] },
  'moon-lamp': { r: 16, a: 0.5, col: '255,228,160', p: [[165, 240]] },
  'string-lights': { r: 5, a: 0.6, p: [[64, 100], [99, 132], [139, 161], [182, 184], [230, 202], [275, 210], [320, 212]] },
  'firefly-jars': { r: 8, a: 0.45, col: '200,255,120', pulse: true, p: [[80, 80], [131, 110], [181, 75]] },
  'star-pot': { r: 11, a: 0.3, col: '255,240,170', p: [[150, 140]] },
  'camp-tent': { r: 22, a: 0.55, p: [[150, 300]] }, // ⛺ 텐트 안 등불
  'fountain-gazebo': { r: 34, a: 0.5, col: '255,225,170', p: [[305, 340]] }, // ⛲ 돔 아래 은은한 불빛
};
// ✨ 특상품 움직임 (그림 픽셀 자리) — drawThemeFx 가 그림 앞에 그리고, 밤 빛(별·물빛)은 themeLights 의 fn 으로
const THEME_FX = {
  'coffee-cart': { steam: [[190, 226], [82, 190], [160, 212]] },
  'cotton-candy-cart': { bowl: [140, 262, 52, 15] },
  'camp-tent': {},
  'flower-cart': { bloom: [190, 105, 120, 60] },
  'star-daybed': { lens: [468, 122], sky: [[400, -40], [470, -95], [540, -55], [600, -120], [520, -170]] },
  'fountain-gazebo': { jet: [305, 392], basin: [[305, 448, 34, 9], [305, 516, 70, 18]] },
  'topiary-rabbit': { body: [[60, 140], [120, 110], [170, 190], [90, 230], [200, 250], [40, 200]] },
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
  barrel: { img: 'barrel', w: 11 },
  crate: { img: 'crate', w: 13 },
  campfire: { img: 'campfire', w: 30 },
  solar: { img: 'greenhouse-1', w: 31 }, // 꾸미기 칸·들고 있을 때
  'greenhouse-1': { img: 'greenhouse-1', w: 31 },
  'greenhouse-2': { img: 'greenhouse-2', w: 31 },
  'greenhouse-3': { img: 'greenhouse-3', w: 31 * 300 / 280 }, // 덩굴만큼 그림이 넓음 (같은 배율)
  // 꾸미기 소품 2차 (논리 폭 px, 칸 폭 = 32)
  'bench': { img: 'bench', w: 24 },
  'stepping-stones': { img: 'stepping-stones', w: 28 },
  'sprinkler': { img: 'sprinkler', w: 13.5 }, // 원본 한 장에서 잘라 같은 배율 (자른 폭 500·832·938px)
  'sprinkler-2': { img: 'sprinkler-2', w: 22.5 },
  'sprinkler-3': { img: 'sprinkler-3', w: 25.3 },
  'sprinkler-tank': { img: 'sprinkler-tank', w: 11.5 },
  'signpost': { img: 'signpost', w: 20 },
  'goddess-statue': { img: 'goddess-statue', w: 60 },
  'name-sign': { img: 'name-sign', w: 40 },
  'lighthouse': { img: 'lighthouse', w: 60 },
  'seed-lab': { img: 'seed-lab', w: 60 },
  'seed-lab-2': { img: 'seed-lab-2', w: 60 },
  'seed-lab-3': { img: 'seed-lab-3', w: 60 },
  'errand-center': { img: 'errand-center', w: 76 },
  'onsen': { img: 'onsen', w: 98 },
  'dig-site': { img: 'dig-site', w: 161.6 }, // 5×5 칸 — 돌 테두리 바깥선(그림 1024px)이 칸 경계 160 에 (DIG.w / DIG.bw)
  'greenhouse': { img: 'greenhouse', w: 132.5 },
  'waterwheel': { img: 'waterwheel', w: 72.46 },
  'greenhouse-back': { img: 'greenhouse-back', w: 132.5 },
  'greenhouse-front': { img: 'greenhouse-front', w: 132.5 },
  'greenhouse-door': { img: 'greenhouse-door', w: 12 },
  'fireworks-hill': { img: 'fireworks-hill', w: 66 },
  'balloon-port': { img: 'balloon-port', w: 60 },
  'observatory': { img: 'observatory', w: 55.6 }, // 몸통 폭 56 과 같은 배율 (정지 그림은 508px)
  'observatory-base': { img: 'observatory-base', w: 56 },
  'heart-tree': { img: 'heart-tree', w: 164.1 },
  'moss-giant-teal': { img: 'moss-giant-teal', w: 59.5 }, 'moss-giant-teal-s': { img: 'moss-giant-teal', w: 48.8 }, 'moss-giant-purple': { img: 'moss-giant-purple', w: 44.5 }, 'moss-giant-purple-s': { img: 'moss-giant-purple', w: 36.5 }, 'moss-giant-family': { img: 'moss-giant-family', w: 67.8 }, 'moss-gate': { img: 'moss-gate', w: 95.3 },
  'moss-shroom-0': { img: 'glow-mushrooms', w: 15 }, 'moss-shroom-1': { img: 'glow-mushrooms', w: 12, flip: true }, 'moss-shroom-2': { img: 'glow-mushrooms', w: 18, flip: true }, // 🍄 저절로 난 빛나는 버섯
  'world-tree': { img: 'world-tree', w: 230.6 }, // 잎 폭은 0.17.0 처음 그대로 · 받침판은 4×4
  'beehive': { img: 'beehive', w: 22 },
  'chicken-coop': { img: 'chicken-coop', w: 44 },
  'chicken-coop-2': { img: 'chicken-coop-2', w: 44 * 362 / 360 },
  'chicken-coop-3': { img: 'chicken-coop-3', w: 44 * 362 / 360 },
  'wheelbarrow': { img: 'wheelbarrow', w: 28 },
  'mailbox': { img: 'mailbox', w: 15 },
  'carrot-rocket': { img: 'carrot-rocket', w: 35 },
  'carrot-rocket-mound': { img: 'carrot-rocket-mound', w: 35 },
  'carrot-rocket-body': { img: 'carrot-rocket-body', w: 35 },
  'carrot-rocket-front': { img: 'carrot-rocket-front', w: 35 },
  'tomato-catapult': { img: 'tomato-catapult', w: 60 },
  'tomato-catapult-f1': { img: 'tomato-catapult-f1', w: 60.3 },
  'tomato-catapult-f2': { img: 'tomato-catapult-f2', w: 60.3 },
  'tomato-catapult-f3': { img: 'tomato-catapult-f3', w: 60.3 },
  'tomato-catapult-f4': { img: 'tomato-catapult-f4', w: 60.3 },
  'tomato-catapult-e1': { img: 'tomato-catapult-e1', w: 60.3 },
  'tomato-catapult-e2': { img: 'tomato-catapult-e2', w: 60.3 },
  'tomato-ball': { img: 'tomato-ball', w: 4 },
  'popcorn-cart': { img: 'popcorn-cart', w: 26 },
  'strawberry-milk-stand': { img: 'strawberry-milk-stand', w: 58 },
  'pumpkin-carriage': { img: 'pumpkin-carriage', w: 60 },
  'blueberry-ufo': { img: 'blueberry-ufo', w: 56 },
  'watermelon-slide': { img: 'watermelon-slide', w: 62 },
  'grape-trampoline': { img: 'grape-trampoline', w: 58 },
  'pineapple-stage': { img: 'pineapple-stage', w: 60 },
  'hay-bales': { img: 'hay-bales', w: 28 },
  'flower-bed': { img: 'flower-bed', w: 30 },
  'flower-pot': { img: 'flower-pot', w: 13 },
  'lamp-post': { img: 'lamp-post', w: 18 },
  'windmill': { img: 'windmill', w: 74 },
  'windmill-axle': { img: 'windmill-axle', w: 74 },
  'windmill-still': { img: 'windmill-still', w: 74 },
  'ferris-wheel': { img: 'ferris-wheel', w: 76 },
  'ferris-still': { img: 'ferris-still', w: 76 },
  'cow-pen': { img: 'cow-pen', w: 70 },
  'cow-pen-2': { img: 'cow-pen-2', w: 70 * 523 / 520 }, // 그림 폭이 원본보다 조금 넓어서 같은 배율이 되게
  'cow-pen-3': { img: 'cow-pen-3', w: 70 * 524 / 520 },
  'jam-workshop': { img: 'jam-workshop', w: 66 },
  'bakery': { img: 'bakery', w: 66 },
  'cheese-workshop': { img: 'cheese-workshop', w: 66 },
  'fountain': { img: 'fountain', w: 56 },
  'pond': { img: 'pond', w: 66 },
  'picnic': { img: 'picnic', w: 56 },
  'tree-apple': { img: 'tree-apple', w: 40 },
  'tree-cherry': { img: 'tree-cherry', w: 42 },
  'mushrooms': { img: 'mushrooms', w: 19 },
  'reeds': { img: 'reeds', w: 24 },
  'doghouse': { img: 'doghouse', w: 22 },
  'order-board': { img: 'order-board', w: BOARD_W },
  ...Object.fromEntries(['doghouse-corgi', 'doghouse-poodle', 'doghouse-bichon'].map((n) => [n, { img: n, w: 22 }])),
  ...Object.fromEntries(['cat-tower', 'cat-tower-calico', 'cat-tower-gray', 'cat-tower-black'].map((n) => [n, { img: n, w: 26 }])),
  ...Object.fromEntries(['rabbit-hutch', 'rabbit-hutch-lop'].map((n) => [n, { img: n, w: 32 }])),
  'sunflower-bed': { img: 'sunflower-bed', w: 28 },
  'woodpile': { img: 'woodpile', w: 23 },
  // 그림 12px = 화면 1 (일꾼 모델과 같은 크기 기준) → 원래 크기 일꾼이 좌석에 꼭 맞음
  'swan-boat-front': { img: 'swan-boat-front', w: 334 / 12 }, 'swan-boat-back': { img: 'swan-boat-back', w: 334 / 12 },
  'swan-boat-front-over': { img: 'swan-boat-front-over', w: 334 / 12 }, 'swan-boat-back-over': { img: 'swan-boat-back-over', w: 334 / 12 },
  'swan-boat-front-winter': { img: 'swan-boat-front-winter', w: 334 / 12 }, 'swan-boat-back-winter': { img: 'swan-boat-back-winter', w: 334 / 12 },
  'watering-can': { img: 'watering-can', w: 12 },
  'milk-cans': { img: 'milk-cans', w: 16 },
  'veg-baskets': { img: 'veg-baskets', w: 24 },
  'weathervane': { img: 'weathervane', w: 12 },
  'water-pump': { img: 'water-pump', w: 20 },
  'tool-rack': { img: 'tool-rack', w: 24 },
  'swing': { img: 'swing', w: 40 },
  'parasol-table': { img: 'parasol-table', w: 40 },
  'rose-arch': { img: 'rose-arch', w: 30 },
  'lemonade-stand': { img: 'lemonade-stand', w: 46 },
  'hammock': { img: 'hammock', w: 48 },
  'knitting-basket': { img: 'knitting-basket', w: 14 }, 'old-suitcases': { img: 'old-suitcases', w: 17 },
  'newspaper-stand': { img: 'newspaper-stand', w: 32 }, 'jangdokdae': { img: 'jangdokdae', w: 31 },
  ...Object.fromEntries(['quilt-rack', 'quilt-rack-empty', 'quilt-rack-cloth', 'quilt-rack-over'].map((n) => [n, { img: n, w: 25 }])), // 네 발이 한 칸 안에 (긴 쪽이 한 칸)
  'merchant-wagon': { img: 'merchant-wagon', w: 50 }, // 떠돌이 상인 마차 (장식 아님: 상인이 와 있을 때만)
  'fox-den': { img: 'fox-den', w: 32 },
  'raccoon-log': { img: 'raccoon-log', w: 32 },
  'hedgehog-burrow': { img: 'hedgehog-burrow', w: 28 },
  'fawn-nest': { img: 'fawn-nest', w: 32 },
  'red-panda-stump': { img: 'red-panda-stump', w: 32 },
  'panda-house': { img: 'panda-house', w: 48 },
  'alpaca-barn': { img: 'alpaca-barn', w: 48 },
  'penguin-igloo': { img: 'penguin-igloo', w: 48 },
  'hamster-house': { img: 'hamster-house', w: 28 },
  'turtle-house': { img: 'turtle-house', w: 30 },
  'polar-bear-den': { img: 'polar-bear-den', w: 56 },
  'tit-perch': { img: 'tit-perch', w: 30 },
  'parrot-stand': { img: 'parrot-stand', w: 30 },
  'otter-holt': { img: 'otter-holt', w: 56 },
  'bear-den': { img: 'bear-den', w: 62 },
  'capybara-onsen': { img: 'capybara-onsen', w: 56 },
  'golden-coop': { img: 'golden-coop', w: 30 },
  'rainbow-mushrooms': { img: 'rainbow-mushrooms', w: 24 },
  'crystal-garden': { img: 'crystal-garden', w: 26 },
  'star-lamp': { img: 'star-lamp', w: 19 },
  'wishing-well': { img: 'wishing-well', w: 38 },
  'fox-bead': { img: 'fox-bead', w: 28 },
  'ice-egg': { img: 'ice-egg', w: 28 },
  'dew-spring': { img: 'dew-spring', w: 31 },
  'world-sapling': { img: 'world-sapling', w: 33 },
  'fairy-house': { img: 'fairy-house', w: 38 },
  'snow-tree': { img: 'snow-tree', w: 40 },
  'snow-tree-lit': { img: 'snow-tree-lit', w: 40 },
  'tree-gift': { img: 'tree-gift', w: 14 },
  'sakura-teahouse': { img: 'sakura-teahouse', w: 97 }, // 돌 테두리 폭 635px = 3칸 96
  'shaved-ice-stand': { img: 'shaved-ice-stand', w: 97 }, // 돌 테두리 폭 635px = 3칸 96
  'wine-cellar': { img: 'wine-cellar', w: 97 }, // 돌 테두리 폭 635px = 3칸 96
  'bungeoppang-stall': { img: 'bungeoppang-stall', w: 97 }, // 돌 테두리 폭 637px = 3칸 96
  'lantern-pavilion': { img: 'lantern-pavilion', w: PAV.w },
  'lantern-pavilion-lit': { img: 'lantern-pavilion-lit', w: PAV.w },
  'sky-lantern': { img: 'sky-lantern', w: 9 },
  'chestnut-brazier': { img: 'chestnut-brazier', w: 45 },
  'chestnut-crank': { img: 'chestnut-crank', w: 3.4 },
  'chestnut': { img: 'chestnut', w: 5.6 },
  'ice-fishing': { img: 'ice-fishing', w: 46 },
  'ice-fish': { img: 'ice-fish', w: 7 },
  ...Object.fromEntries(FISH_KINDS.filter((k) => k.art !== 'ice-fish').map((k) => [k.art, { img: k.art, w: k.dw }])),
  'bubble-machine': { img: 'bubble-machine', w: 34 },
  'easel': { img: 'easel', w: 36 },
  'sun-prism': { img: 'sun-prism', w: 31 },
  'prism-glass': { img: 'prism-glass', w: 30.4 },
  'cloud-machine': { img: 'cloud-machine', w: 33 },
  'rain-cloud': { img: 'rain-cloud', w: 18 },
  'fairy-house-queen': { img: 'fairy-house', w: 38 }, // 여왕 요정의 집: 같은 그림 + 반짝이
  'tree-orange': { img: 'round', w: 38, filter: 'hue-rotate(-62deg) saturate(1.35) brightness(1.05)' },
  'tree-yellow': { img: 'round', w: 34, flip: true, filter: 'hue-rotate(-38deg) saturate(1.3) brightness(1.1)' },
  // 눈사람: 한 시트에서 뗀 그림이라 모두 같은 배율(그림 px × 0.075)로 → 서로 키 차이가 그대로 (실크해트 키 약 27). 눈오리는 따로 받은 그림이라 키 약 17
  'snowman-tophat': { img: 'snowman-tophat', w: 19.4 },
  'snowman-beanie': { img: 'snowman-beanie', w: 17.4 },
  'snowman-bucket': { img: 'snowman-bucket', w: 20.2 },
  'snowman-plain': { img: 'snowman-plain', w: 15.8 },
  'snowman-earmuffs': { img: 'snowman-earmuffs', w: 19.2 },
  'snowman-bunny': { img: 'snowman-bunny', w: 15.4 },
  'snowman-sprout': { img: 'snowman-sprout', w: 14.3 },
  'snow-duck': { img: 'snow-duck', w: 15.6 },
  'snowman-melted': { img: 'snowman-melted', w: 21.1 },
};
// 일꾼 랜턴: 농부 그림(80×124, 논리 1/4)의 보이는 손끝 (방향 → 걷기 프레임 0·1 → 발밑 기준 [dx, dy])
// 블렌더 모델의 팔 뼈 끝을 그 카메라로 찍은 자리 (AI_Farm_blender) · 왼쪽 그림은 오른쪽을 뒤집은 거울이라 손도 왼편
const LANTERN_HAND = {
  down: [[6.7, -3.8], [6.8, -3.6]], up: [[6.8, -3.7], [6.7, -4.9]],
  right: [[-4.1, -1.8], [-2.8, -2.2]], left: [[4.1, -1.8], [2.8, -2.2]], // 옆모습은 카메라 쪽(보이는) 팔 — 몸 앞 아래
};
// 등불 크기 · 고리를 주먹 속에 쥔 만큼 손끝보다 위에서 매닮 (팔이 낮아 그대로면 등불 밑이 발밑보다 내려감)
const LANTERN_K = 0.85, LANTERN_GRIP = 1.1; // 옆모습 손은 낮아도 그 손 밑 땅(발밑보다 1.4 아래)엔 닿지 않게
// 집 창문 불: 기본으로 켜 둘 개수와, 하나씩 켜지는 순서 (house 의 glows 번호)
const HOUSE_LIT_BASE = 3;
const HOUSE_WINDOW_ORDER = [7, 0, 4, 2, 5, 1, 6, 3];
// 눈사람 생김새 번호(look) → 그림 (look % 개수, season.js 의 SNOWMAN_KINDS 순서)
const SNOWMEN = SNOWMAN_KINDS.map((k) => k.art);

// 꾸미기 장식 → 그릴 스프라이트 (서버 DECOR 의 id 와 같다)
// 🎄 눈꽃 트리 전구 자리 (snow-tree-lit 그림 320px 기준 x, y, 빛깔)
const SNOW_TREE_BULBS = [[96, 192, 'Y'], [226, 192, 'G'], [212, 222, 'B'], [169, 228, 'R'], [232, 268, 'Y'], [178, 280, 'Y'], [202, 294, 'R'], [61, 308, 'B'], [160, 316, 'B'],
  [262, 318, 'Y'], [118, 324, 'Y'], [77, 319, 'R'], [237, 362, 'Y'], [87, 371, 'Y'], [202, 392, 'G'], [68, 410, 'Y'], [159, 411, 'B'], [114, 417, 'R']]
  .map(([x, y, c]) => [x, y, { Y: '255,214,110', R: '255,110,90', B: '120,190,255', G: '130,235,120' }[c]]);
const DECOR_ART = {
  bush: 'bush', barrel: 'barrel', crate: 'crate', 'order-board': 'order-board', 'goddess-statue': 'goddess-statue', 'name-sign': 'name-sign',
  'heart-tree': 'heart-tree', lighthouse: 'lighthouse', 'seed-lab': 'seed-lab', 'errand-center': 'errand-center', 'carrot-rocket': 'carrot-rocket', 'tomato-catapult': 'tomato-catapult', 'popcorn-cart': 'popcorn-cart', 'strawberry-milk-stand': 'strawberry-milk-stand', 'pumpkin-carriage': 'pumpkin-carriage', 'blueberry-ufo': 'blueberry-ufo', 'watermelon-slide': 'watermelon-slide', 'grape-trampoline': 'grape-trampoline', 'pineapple-stage': 'pineapple-stage', observatory: 'observatory', 'dig-site': 'dig-site', onsen: 'onsen', 'fireworks-hill': 'fireworks-hill', 'balloon-port': 'balloon-port', 'world-tree': 'world-tree', 'ferris-wheel': 'ferris-wheel',
  'tree-round': 'tree-round-3', 'tree-pine': 'tree-pine-2', 'tree-orange': 'tree-orange', 'tree-yellow': 'tree-yellow',
  campfire: 'campfire', well: 'well', scarecrow: 'scarecrow-off', solar: 'solar', greenhouse: 'greenhouse', waterwheel: 'waterwheel',
  'bench': 'bench', 'stepping-stones': 'stepping-stones', 'signpost': 'signpost', 'beehive': 'beehive', 'chicken-coop': 'chicken-coop', 'wheelbarrow': 'wheelbarrow', 'mailbox': 'mailbox', 'hay-bales': 'hay-bales', 'flower-bed': 'flower-bed', 'flower-pot': 'flower-pot', 'lamp-post': 'lamp-post',
  'windmill': 'windmill', 'cow-pen': 'cow-pen', 'jam-workshop': 'jam-workshop', 'bakery': 'bakery', 'cheese-workshop': 'cheese-workshop', 'fountain': 'fountain', 'sprinkler': 'sprinkler', 'pond': 'pond', 'picnic': 'picnic', 'tree-apple': 'tree-apple', 'tree-cherry': 'tree-cherry', 'mushrooms': 'mushrooms', 'reeds': 'reeds',
  'doghouse': 'doghouse', 'doghouse-corgi': 'doghouse-corgi', 'doghouse-poodle': 'doghouse-poodle', 'doghouse-bichon': 'doghouse-bichon',
  'cat-tower': 'cat-tower', 'cat-tower-calico': 'cat-tower-calico', 'cat-tower-gray': 'cat-tower-gray', 'cat-tower-black': 'cat-tower-black', 'rabbit-hutch': 'rabbit-hutch', 'rabbit-hutch-lop': 'rabbit-hutch-lop', 'sunflower-bed': 'sunflower-bed', 'woodpile': 'woodpile', 'watering-can': 'watering-can',
  'polar-bear-den': 'polar-bear-den', 'tit-perch': 'tit-perch', 'parrot-stand': 'parrot-stand', 'otter-holt': 'otter-holt', 'bear-den': 'bear-den', 'turtle-house': 'turtle-house', 'capybara-onsen': 'capybara-onsen', 'fox-den': 'fox-den', 'raccoon-log': 'raccoon-log', 'hedgehog-burrow': 'hedgehog-burrow', 'fawn-nest': 'fawn-nest', 'red-panda-stump': 'red-panda-stump', 'panda-house': 'panda-house', 'alpaca-barn': 'alpaca-barn', 'penguin-igloo': 'penguin-igloo', 'hamster-house': 'hamster-house', 'golden-coop': 'golden-coop', 'rainbow-mushrooms': 'rainbow-mushrooms', 'crystal-garden': 'crystal-garden', 'star-lamp': 'star-lamp', 'wishing-well': 'wishing-well', 'fox-bead': 'fox-bead', 'ice-egg': 'ice-egg', 'dew-spring': 'dew-spring', 'world-sapling': 'world-sapling', 'fairy-house': 'fairy-house', 'fairy-house-queen': 'fairy-house-queen', 'snow-tree': 'snow-tree', 'lantern-pavilion': 'lantern-pavilion', 'sakura-teahouse': 'sakura-teahouse', 'shaved-ice-stand': 'shaved-ice-stand', 'wine-cellar': 'wine-cellar', 'bungeoppang-stall': 'bungeoppang-stall', 'bubble-machine': 'bubble-machine', 'chestnut-brazier': 'chestnut-brazier', 'ice-fishing': 'ice-fishing', 'easel': 'easel', 'sun-prism': 'sun-prism', 'cloud-machine': 'cloud-machine',
  'milk-cans': 'milk-cans', 'veg-baskets': 'veg-baskets', 'weathervane': 'weathervane', 'water-pump': 'water-pump', 'tool-rack': 'tool-rack', 'knitting-basket': 'knitting-basket', 'old-suitcases': 'old-suitcases', 'newspaper-stand': 'newspaper-stand', 'jangdokdae': 'jangdokdae', 'swing': 'swing', 'parasol-table': 'parasol-table', 'rose-arch': 'rose-arch', 'lemonade-stand': 'lemonade-stand', 'hammock': 'hammock', 'quilt-rack': 'quilt-rack',
};
for (const [id, w] of THEME_ART) { TREE_VARIANTS[id] = { img: id, w }; DECOR_ART[id] = id; } // 🎪 테마 소품
for (const r of Object.values(RELICS).flat()) for (const id of [`relic-${r.id}`, `relic-gold-${r.id}`]) { TREE_VARIANTS[id] = { img: id, w: 25 }; DECOR_ART[id] = id; } // 🏺 받침대 유물 (받침 바닥 192px → 20, 칸 32)
for (const { id } of TROPHIES) { TREE_VARIANTS[id] = { img: id, w: 30 }; DECOR_ART[id] = id; } // 🗿 보스 전리품 (유물 받침대보다 조금 크게)
IMG_TREES['swan-dock-winter'] = { ...IMG_TREES['swan-dock'], src: '/assets/props/swan-dock-winter.webp' }; TREE_VARIANTS['swan-dock-winter'] = { ...TREE_VARIANTS['swan-dock'], img: 'swan-dock-winter' }; // ❄️ 겨울 휴업한 선착장 (밧줄·팻말)
// 크기를 고를 수 있는 나무: 기본 그림의 0.6배 ~ 6배(아름드리·고목), 15단계. d.size 가 없으면 1배(예전 저장과 같은 크기)
// 단계 번호(d.size)는 예전 저장과 그대로 맞음 (0~7 은 예전 그대로, 8~ 가 새로 늘어난 큰 나무). 서버 game.js 의 TREE_SIZE_STEPS 와 개수를 맞출 것
export const SIZE_SCALES = [0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.8, 2.2, 2.7, 3.3, 4, 5, 6];
export const SIZE_DEFAULT = SIZE_SCALES.indexOf(1);
export const DECOR_SIZES = {};
// 나무마다 고를 수 있는 단계 수: 숲 나무는 6배(아름드리·고목)까지, 사과나무는 1.5배까지
const SIZE_STEPS = { 'tree-round': SIZE_SCALES.length, 'tree-pine': SIZE_SCALES.length, 'tree-orange': SIZE_SCALES.length, 'tree-yellow': SIZE_SCALES.length, 'tree-apple': SIZE_SCALES.indexOf(1.5) + 1, 'tree-cherry': SIZE_SCALES.indexOf(2.7) + 1 };
for (const [id, steps] of Object.entries(SIZE_STEPS)) {
  const base = TREE_VARIANTS[DECOR_ART[id]];
  DECOR_SIZES[id] = SIZE_SCALES.slice(0, steps).map((k, n) => {
    const name = `${id}@${n}`;
    TREE_VARIANTS[name] = { ...base, w: Math.round(base.w * k) };
    return name;
  });
}
// 증축하면 그림이 바뀌는 장식 (눌러서 그 건물만 올림, 레벨은 decor[].lv): 장식 id → 2단계·3단계가 되는 레벨
const DECOR_TIERS = { 'cow-pen': [3, 6], 'chicken-coop': [3, 6] };
const UP_BADGE_Y = { 'cow-pen': 50, 'chicken-coop': 46 }; // ⬆ 증축 표시 높이 (지붕 위)
// 🐄🐔 같은 건물이 많아 이만큼보다 덜 일하는 곳 (game.js crowdEff, 화면엔 decorUp[uid].eff)
const TIRED_EFF = 0.7, LOW_EFF = 0.2; // 🔨 꾸미기에서 TIRED_EFF 보다 덜 일하는 목장·닭장 지붕 위에 일하는 몫(%) · LOW_EFF 미만은 빨간 알약
export const decorTier = (d) => 1 + (DECOR_TIERS[d.id] || []).filter((n) => (d.lv || 0) >= n).length;
// 🏗️ 종자 연구소 증축 단계 그림 (농장에 하나뿐이라 저장의 upgrades.seedLab 으로 고름 · 그림이 없는 단계는 가장 높은 그림)
const LAB_ART = ['seed-lab', 'seed-lab-2', 'seed-lab-3'];
let labStage = 0;
const artOf = (d) => {
  if (d.id === 'seed-lab') return LAB_ART[Math.min(labStage, LAB_ART.length - 1)];
  const v = DECOR_SIZES[d.id];
  if (v) return v[Number.isInteger(d.size) && d.size >= 0 && d.size < v.length ? d.size : SIZE_DEFAULT];
  if (d.id === 'solar' && d.uid) return `greenhouse-${1 + (d.uid % 3)}`; // 놓인 온실마다 세 모습 중 하나 (줄지어 놓아도 단조롭지 않게)
  const t = decorTier(d);
  return t > 1 ? `${DECOR_ART[d.id]}-${t}` : DECOR_ART[d.id];
};
// 인벤토리 칸에 쓸 그림: 원본 이미지 + 색조 필터
export function decorThumb(id) {
  const v = TREE_VARIANTS[DECOR_ART[id]], im = v && IMG_TREES[v.img];
  if (!im) return { src: '', filter: '' }; // 그림이 없는 칸(세계수 전설 동물 등) 하나 때문에 꾸미기 줄 전체가 멈추지 않게
  return { src: im.icon || im.src, filter: v.filter || '' };
}
// 동물 동작 시트: 4열, 칸 cw×ch px, 칸 안 발 기준점 (ax, ay), s: 논리 px / 시트 px. 그림은 오른쪽을 봄
// 1줄 걷기 0~3, 2줄 뛰기 4~7, 3줄 앉기 8 · 꼬리 흔들기 9·10 · 자기 11
// 고양이만 4줄 사냥: 뛰어오르기 12 · 날기 13 · 잡기 14 · 노리기(웅크림) 15
// 집 입구(그림 px): 안쪽 왼쪽 L·오른쪽 R, 꼭대기 T, 바닥(벽 따라 기울어짐) 왼쪽 BL·오른쪽 BR.
// 밤에 동물이 들어가 자는 모습을 이 입구 모양으로 잘라 그림 (뒤집은 집은 입구가 오른쪽 면).
// 개집 3종(300×325)·여우 굴(320×246, 둥근 굴 입구)·너구리 통나무(320×277, 왼쪽 끝 구멍)
const oval = (cx, cy, rx, ry) => ({ oval: [cx, cy, rx, ry], L: cx - rx, R: cx + rx, T: cy - ry, BL: cy + ry, BR: cy + ry });
// 동물이 제 집 위에 올라가 자는 집 (고양이 지붕 낮잠 후보에서 뺌)
const CLIMB_HOMES = new Set(['red-panda-stump', 'panda-house', 'capybara-onsen', 'otter-holt', 'parrot-stand', 'fox-bead', 'ice-egg']);
// 밤잠: 집 그림의 이 자리(발 위치, 그림 px)에 좌우 뒤집어(머리가 집 안쪽) 벌렁 기대 잠 — 판다가 굴 입구에 등을 기댐 (PETS.leanNight)
const LEANS = { 'panda-house': [140, 269] };
// 집에 오를 때 지나는 점 (그림 px, 아래→위): 레서판다 그루터기 오른쪽 밧줄 사다리 아래·위. 없으면 발치에서 잠자리로 곧게
const CLIMB_VIA = { 'red-panda-stump': [[236, 262], [205, 128]] };
const DEN_DOORS = {
  'doghouse': { L: 63, R: 114, T: 178, BL: 262, BR: 288 },
  'doghouse-corgi': { L: 70, R: 118, T: 178, BL: 262, BR: 282 },
  'doghouse-poodle': { L: 70, R: 117, T: 178, BL: 262, BR: 276 },
  'doghouse-bichon': { L: 70, R: 117, T: 178, BL: 262, BR: 276 }, // 푸들 집과 같은 틀
  // 굴·통나무 구멍은 둥글어서 타원 [가운데 x, y, 가로 반지름, 세로 반지름] 으로 자름 (L·R·T·BL·BR 은 그 둘레)
  'fox-den': oval(121, 140, 30, 35),
  'raccoon-log': oval(69, 177, 46, 50),
  'otter-holt': oval(171, 100, 32, 36),
  'bear-den': oval(152, 166, 40, 44), // 굴 입구
};
// 잠 그림(11번 칸)에서 코끝이 발 기준점보다 앞쪽으로 떨어진 거리(px): 코끝을 입구 바깥쪽 바로 안에 맞춤
const NAP_SNOUT = { fox: 55, raccoon: 55, otter: 62, bear: 66 }, NAP_SNOUT_DOG = 57;
// 굴 안에서 자는 칸 (머리가 오른쪽인 칸 — 그릴 때 뒤집어 머리를 입구 쪽으로). 없으면 11. 수달은 웅크린 11번이 머리가 왼쪽이라 벌러덩 잠 18번
const DEN_NAP = { otter: 18 };
// 입구에서 안쪽으로 더 들어가 자는 만큼 [오른쪽 px, 위로 px] (너구리는 통나무 속 깊이)
const NAP_IN = { raccoon: [16, 5] };
const rep = (n, a) => Array.from({ length: n }, () => a).flat();
// ✨ 전설 동물의 빛 번짐: 매 장면 ctx.filter 로 번지게 하면 GPU 가 그때마다 화면만 한 판을 여러 장 만들어 무거움
// → 칸마다 한 번만 만들어 두고 그림 밑에 얹음 (번지는 빛이라 절반 크기로 충분). 은빛, 구미호는 분홍빛, 용은 하늘빛
const auraCells = new Map();
function auraCell(kind, D, f, img) {
  const key = `${kind}:${f}`; let b = auraCells.get(key); if (b) return b;
  const Q = 0.5, u = 1 / D.s, pad = Math.ceil(6.8 * u), cv = document.createElement('canvas'), [A1, A2, A3] = D.aura === true ? ['185,205,245', '150,180,240', '200,215,250'] : D.aura;
  cv.width = Math.ceil((D.cw + pad * 2) * Q); cv.height = Math.ceil((D.ch + pad * 2) * Q); const c = cv.getContext('2d'), px = (n) => `${(n * u * Q).toFixed(1)}px`; c.imageSmoothingQuality = 'high';
  c.filter = `drop-shadow(0 0 ${px(0.7)} rgb(${A1})) drop-shadow(0 0 ${px(2)} rgba(${A2},.75)) drop-shadow(0 0 ${px(4)} rgba(${A3},.5))`;
  c.drawImage(img, (f % 4) * D.cw, Math.floor(f / 4) * D.ch, D.cw, D.ch, pad * Q, pad * Q, D.cw * Q, D.ch * Q); auraCells.set(key, b = { cv, pad }); return b;
}
const achooWord = () => t('에취!'); // drawPet 안에서는 t 가 시간
const bathWords = () => ({ hot: t('아뜨뜨!'), blow: t('호~'), bliss: t('헤에~') });
export const PETS = {
  'dog-brown': { cw: 135, ch: 119, ax: 74.1, ay: 115.5, s: 9 / 104.2 },
  'dog-corgi': { cw: 141, ch: 132, ax: 74.9, ay: 129.0, s: 9 / 117 },
  'dog-poodle': { cw: 137, ch: 120, ax: 73.2, ay: 116.5, s: 8.6 / 106.5 },
  'dog-bichon': { cw: 133, ch: 116, ax: 66.5, ay: 113, s: 8.6 / 106.5 }, // 푸들과 같은 키 · 연한 외곽선을 두껍게 덧그림 · 걷기·뛰기 줄은 머리 자리를 맞춤
  'cat-orange': { cw: 188, ch: 157, ax: 86.0, ay: 154.0, s: 8.6 / 118.2, hunt: true },
  'cat-gray': { cw: 190, ch: 153, ax: 84.0, ay: 150.0, s: 8.6 / 121.5, hunt: true }, // 칸 크기 = 시트 760×612 ÷ 4
  'cat-calico': { cw: 185, ch: 155, ax: 82.5, ay: 152.0, s: 8.6 / 121.2, hunt: true },
  'cat-black': { cw: 212, ch: 151, ax: 80.0, ay: 148.0, s: 8.6 / 118.5, hunt: true },
  // 토끼: 1줄 깡충(걷기) 0~3, 2줄 멀리뛰기 4~7, 3줄 일어서기 8 · 세수 9 · 오물오물 10 · 잠 11,
  // 4줄 세수 동작 12~15, 5줄 오물오물 동작 16~19 (흰 토끼는 원본 4번째 세수 칸이 뭉개져 15 = 13). hop: 움직일 때 통통 튐
  'rabbit-white': { cw: 113, ch: 126, ax: 56.5, ay: 123, s: 7 / 120, hop: true },
  'rabbit-lop': { cw: 130, ch: 126, ax: 65, ay: 123, s: 7 / 120, hop: true },
  // 여우 (떠돌이 상인 전용): 강아지와 같은 4열×3줄 (걷기·뛰기·앉기/꼬리/잠)
  fox: { cw: 127, ch: 120, ax: 63.5, ay: 117, s: 9 / 110 },
  // 아기 곰: 1줄 걷기 0~3 · 2줄 뛰기 4~7 · 3줄 앉기 8 (9 귀 긁기 · 10 산딸기는 안 씀) · 잠 11 ·
  //   4·5줄 뒹굴기 12~19 (뒤로 기대기 12 → 벌렁 13 → 왼쪽 14 → 가운데 눈 감고 활짝 15 → 오른쪽 16 → 뒷발 버둥 17 → 옆으로 굴러 일어나기 18 → 앉아 도리도리 19)
  //   멈춰 서면 그냥 앉아 있거나(1) 제자리에서 좌우로 두세 번 뒹굴뒹굴(0). napF: 잠은 11 한 장
  bear: { cw: 170, ch: 149, ax: 85, ay: 146, s: 12 / 110, act: true, actRest: 0.8, napF: 11, bookSeqs: [0], actW: [0.6, 0.4],
    actSeqs: [[[8, 0.4], [12, 0.35], [13, 0.45], [14, 0.4], [13, 0.3], [16, 0.4], [15, 0.7], [14, 0.4], [13, 0.3], [16, 0.4], [17, 0.6], [15, 0.5], [18, 0.45], [19, 0.7], [8, 0.3]],
      [[8, 3]]] },
  // 너구리·고슴도치·아기 사슴 (떠돌이 상인 전용): 강아지와 같은 3줄 + 4줄 특이 동작 12~15 + 5줄 잠 16~19 (눕기 16·17, 숨쉬기 18·19. 잠 칸 11 = 19)
  // act: 서성일 때 기본 자세(8)로 있다가 가끔 4줄 동작을 한 번 (강아지처럼 두 칸을 빠르게 오가지 않음)
  raccoon: { cw: 154, ch: 121, ax: 77, ay: 118, s: 8 / 110, act: true },   // 앉기 → 가끔 앞발로 조약돌 씻기
  hedgehog: { cw: 156, ch: 132, ax: 78, ay: 129, s: 6 / 110, act: true },  // 서 있기 → 가끔 코를 땅에 대고 킁킁
  deer: { cw: 129, ch: 127, ax: 64.5, ay: 124, s: 10.5 / 110, act: true }, // 서 있기 → 가끔 풀 뜯고 오물오물
  // 아래 둘은 5줄보다 긴 시트 (20~ 칸이 더 있음). actSeqs: 멈춰 설 때마다 하나를 골라 (칸, 초) 순서대로 한 번.
  // actMove: 그 칸들(f) 동안 보는 쪽으로 v 칸/초 움직임 (걸음 폭에 맞춰야 미끄러져 보이지 않음)
  // 레서판다 (떠돌이 상인 전용): 4줄 = 깜짝! 뒷발로 서서 두 앞발 번쩍, 6·7줄 = 화난 얼굴로 두 팔 든 채 뒤뚱뒤뚱 걷기 8칸
  // climb: 잘 때(낮잠·밤) 집 그루터기를 타고 올라가 위 단(ROOFS)에서 잠
  // climbFoot: 사다리 쪽 칸 · climbF: 사다리 오를 때 칸 (두 팔 들고 걷기)
  redpanda: { cw: 191, ch: 146, ax: 95.5, ay: 143, s: 8 / 110, act: true, climb: true, napLess: true, fitShadow: true, actRest: 0.5, climbFoot: [1, 0], climbF: [20, 21, 22, 23, 24, 25, 26, 27],
    actMove: { f: [20, 21, 22, 23, 24, 25, 26, 27], v: 0.14 }, // 한 칸 0.2초 걸음 폭에 맞춘 속도
    actSeqs: [[[12, 0.3], [13, 0.3], [14, 0.4], ...[20, 21, 22, 23, 24, 25, 26, 27, 20, 21, 22, 23, 24, 25, 26, 27].map((f) => [f, 0.2]), [15, 1]],
      [[12, 0.3], [13, 0.3], [14, 0.9], [15, 1.6]]] },
  // 판다 (떠돌이 상인 전용): 앞구르기 12칸 = 4줄 12~15 · 6줄 20~23 · 7줄 24~27 (서기 → 킁킁 → 굴러 벌렁 → 손 흔들기 → 일어나 앉았다 서기),
  // 8·9줄 28~35 대나무 냠냠 8칸 (들고 → 물고 → 오물오물), 10줄 36 바닥 대나무로 몸 낮추기 · 37 집어 들고 앉기 (먹기 앞뒤로 앉기·일어나기),
  // 11줄 38~41 벌렁 누워 대나무 냠냠, 12줄 42~45 벌렁 누워 자기 (손 얹기·숨 들이쉬기·팔 뻗기·콧방울). 잠(napMix) = 몸 말고 자기(16) 8초와 벌렁 누워 자기(12줄) 24초를 번갈아 (5줄 17~19 는 예전 벌렁 칸, 지금은 안 씀)
  // climb: 낮잠은 계단 쪽 칸(climbFoot)에서 올라가 높은 마루에서 (napLen 초, 실컷). leanNight: 밤엔 굴 입구에 등을 기대 벌렁 누워 잠 (LEANS)
  // 판다는 느긋하게: 뛰지 않고(noRun), 한 동작 뒤 70% 는 그 자리에서 다음 동작(lazy), 멈춰서 동작·앉기·잠 비율 poseW (잠은 마루에서 napLen 초),
  // 동작은 대나무 먹기 둘(앉아서·누워서)이 가장 자주, 다음이 뒹굴뒹굴(actW). fitShadow: 칸마다 몸 아랫부분 폭에 맞춘 그림자
  // 알파카 (떠돌이 상인 전용): 1줄 걷기 0~3 · 2줄 뛰기 4~7 · 3줄 서기 8 · 서기 9 · 엎드려 쉬기 10 · 잠 11 ·
  // 4줄 볼 부풀려 '퉤' 12~15 · 5줄 무릎 꿇기 16 · 엎드리기 17 · 잠 18·19 (잠 칸 11 = 19) ·
  // 6줄 퉤: 침방울이 입에서 나와(20) 날아가(21) 흩어짐(22) · 침방울 없이(23). 퉤 칸들은 엉덩이 자리를 맞춰 목·머리만 움직임
  // 동작 둘: 퉤 침 뱉기 · 엎드려 졸다가 일어나기. 도감은 둘을 이어서
  alpaca: { cw: 173, ch: 135, ax: 58.5, ay: 132, s: 12 / 128, act: true, actRest: 0.45, fitShadow: true, bookSeqs: [0, 1], // 멈춰 서서 '퉤' 까지 1초 (0.45 + 0.3 + 0.25)
    actSeqs: [[[12, 0.3], [13, 0.25], [20, 0.06], [21, 0.08], [22, 0.12], [23, 0.45], [15, 0.6]],
      [[16, 0.5], [17, 1.6], [10, 1.2], [11, 1.4], [10, 0.6], [17, 0.5], [16, 0.5]]] },
  // 아기 펭귄 (떠돌이 상인 · 겨울 한정): 1줄 아장아장 0~3 · 2줄 바쁜 걸음 4~7 · 3줄 서기 8 · 갸웃 9 · 파닥 10 · 잠 11 ·
  // 4줄 배 미끄럼 12~15 (웅크림 → 엎드림 → 미끄럼 → 벌떡) · 5줄 엉덩이 앉기 16 · 졸기 17 · 동그랗게 잠 18·19 · 6줄 박수 폴짝 20~23
  // 동작 둘: 배로 미끄러져 앞으로 쭉 (actMove) · 박수 치고 폴짝. 도감은 둘을 이어서
  penguin: { cw: 127, ch: 125, ax: 63.5, ay: 122, s: 7 / 118, act: true, actRest: 0.4, fitShadow: true, bookSeqs: [0, 1],
    actMove: { f: [13, 14], v: 0.9 },
    actSeqs: [[[12, 0.35], [13, 0.2], [14, 1.1], [15, 0.4], [8, 0.3]],
      [[20, 0.3], [21, 0.18], [20, 0.14], [21, 0.18], [20, 0.14], [22, 0.35], [23, 0.45], [10, 0.3], [8, 0.2]]] },
  // 햄스터 (떠돌이 상인 · 봄 한정): 1줄 종종걸음 0~3 · 2줄 뛰기 4~7 · 3줄 앉기 8 · 세수 9 · 씨앗 오물 10 · 동그랗게 잠 11 ·
  // 4줄 볼 빵빵 12~15 (씨앗 들기 → 넣기 → 빵빵 → 볼 토닥) · 5줄 졸기 16 · 엎드림 17 · 동그랗게 잠 18·19 · 6줄 폴짝 빙글 20~23
  // 🐢 거북이 (상점 일반 펫): 1줄 느릿 걷기 0~3 · 2줄 종종 뛰기 4~7 · 3줄 서기 8 · 고개 들기 9 · 상추 오물 10 · 반쯤 들어가 잠 11 ·
  // 4줄 등껍질 숨기 12~15 (쏙 → 껍질만 → 빼꼼 → 짠) · 5줄 졸기 16 · 턱 괴기 17 · 잠 18·19 · 6줄 일광욕 20~23 (목 쭉 · 납작 · 갸웃 · 흡족)
  // walkV·runV: 느릿느릿 (다른 동물 걷기 1.3 · 뛰기 3.2 칸/초) · walkFps·runFps: 다리도 천천히 (다른 동물 8·12). lazy: 한 동작 끝나도 대개 그 자리에서 다음 동작
  turtle: { cw: 186, ch: 126, ax: 87.5, ay: 123, s: 6.5 / 110, act: true, actRest: 0.5, fitShadow: true, bookSeqs: [0, 1], walkV: 0.25, runV: 0.55, walkFps: 3, runFps: 5, lazy: 0.35, munchF: 10,
    actSeqs: [[[12, 0.35], [13, 1.4], [14, 0.8], [13, 0.35], [14, 0.7], [15, 0.6], [8, 0.3]],
      [[20, 0.9], [21, 1.8], [22, 0.7], [23, 1], [8, 0.3]],
      [[9, 0.5], [10, 3.2], [8, 0.4]],
      // 4: 건드리면(patSeq) 쏙 숨었다가 껍질 속에서 눈만 껌뻑껌뻑 (빼꼼 14 ↔ 껍질만 13) → 짠
      [[12, 0.15], [13, 0.6], [14, 0.9], [13, 0.12], [14, 0.8], [13, 0.12], [14, 0.6], [13, 0.12], [14, 0.12], [13, 0.12], [14, 0.7], [15, 0.6], [8, 0.3]]],
    actW: [1, 1, 1, 0], patSeq: 3, noJoy: true }, // 3: 고개 들어 보다가 상추 오물오물 (munchF 칸에선 살짝 들썩) · 4번째(patSeq)는 건드릴 때만
  hamster: { cw: 135, ch: 119, ax: 59.5, ay: 116, s: 5.5 / 110, act: true, actRest: 0.45, fitShadow: true, bookSeqs: [0, 1],
    actSeqs: [[[12, 0.45], [13, 0.5], [14, 0.8], [15, 0.4], [14, 0.3], [15, 0.4], [10, 0.6], [8, 0.3]],
      [[20, 0.3], [21, 0.32], [22, 0.18], [21, 0.2], [23, 0.6], [8, 0.25]]] },
  // 아기 북극곰 (떠돌이 상인 · 겨울 한정): 1줄 걷기 0~3 · 2줄 뛰기 4~7 · 3줄 서기 8 · 앉기 9 · 킁킁 10 · 동그랗게 잠 11 ·
  // 4줄 눈 굴리기 12~15 (작은 → 큰 눈덩이 → 일어서서 토닥) · 5줄 졸기 16 · 턱 괴고 엎드림 17 · 잠 18·19 ·
  // 6줄 눈 놀이 20~23 (하늘 보기 · 혀로 눈송이 · 눈 천사 · 엎드려 ^^) · 7줄 귀 긁기 24 · 몸 털기 25~28 (서기 → 흔들며 눈가루 ×2 → 개운) ·
  // 8줄 뒹굴기 29~32 (엎드림 → 벌러덩 → 반대로 구르기 → 엎드려 웃기) · 뒷발 귀 긁기 33~35 (발 귀 높이 · 볼 옆 낮게 · 가운데 → 위아래로 긁적) · 36 눈 감고 시원. 24 는 예전 한 칸 귀 긁기(지금 안 씀)
  // 동작: 눈덩이를 밀며 앞으로 (actMove) · 눈 놀이 · 킁킁 귀 긁기 · 뒹굴뒹굴 (몸 털기 25~28 칸은 시트에 있지만 지금 안 씀). 도감: 눈 굴리기 → 귀 긁기 → 뒹굴기
  // 하트 5개면 서버가 만든 눈사람 자리로 가서 눈 굴리기(snowman petFx, 0번 동작)
  polarbear: { cw: 142, ch: 129, ax: 63.5, ay: 126, s: 9.5 / 110, act: true, actRest: 0.4, fitShadow: true, bookSeqs: [0, 2, 3],
    actMove: { f: [12, 13, 14], v: 0.45 },
    actSeqs: [[[12, 0.5], [13, 0.55], [14, 0.6], [15, 1.3], [8, 0.3]],
      [[20, 0.7], [21, 1.1], [22, 1.5], [23, 0.9], [9, 0.4]],
      [[10, 1.0], [9, 0.45], ...rep(3, [[33, 0.16], [34, 0.16], [35, 0.16], [34, 0.16]]), [33, 0.2], [36, 1.0], [9, 0.4]],
      [[29, 0.6], [30, 0.5], [31, 0.45], [30, 0.4], [31, 0.45], [30, 0.4], [32, 1.1], [8, 0.3]]] },
  // 흰머리오목눈이 (떠돌이 상인 · 겨울 한정): 1줄 깡총 0~3 · 2줄 날기 4~7 · 3줄 서기 8 · 두리번 9 · 짹짹 10 · 동그랗게 잠 11 ·
  // 4줄 털 부풀리기 12~15 (서기 → 부풀 → 동그란 털공 → 가라앉기) · 5줄 졸기 16 · 잠 17~19 · 6줄 노래 20~23 (하늘 보기 · 부르기 · 날개 펴고) · 7줄 깃 고르기 24
  // bounce: 걸을 땐 깡총깡총 · flyRun: 뛸 땐 날개 치며 낮게 날기 · flock: 함께 다니는 무리 수 (대장 + 뒤따르는 둘, 대장 자세를 조금 늦게 따라 함)
  // singMorning: 하트 5개면 겨울 아침(6~10시)엔 노래(0번 동작)를 자주
  tit: { cw: 161, ch: 122, ax: 82.5, ay: 119, s: 6 / 110, act: true, actRest: 0.35, fitShadow: true, bookSeqs: [0, 1], bounce: true, flyRun: true, flock: 3, singMorning: true,
    actSeqs: [[[20, 0.5], [21, 0.35], [22, 0.35], [21, 0.3], [22, 0.35], [23, 0.6], [10, 0.5], [8, 0.2]],
      [[12, 0.35], [13, 0.45], [14, 1.6], [15, 0.45], [8, 0.2]],
      [[9, 0.6], [8, 0.3], [24, 1.0], [8, 0.3], [9, 0.5], [10, 0.4]]] },
  // 아기 수달 (떠돌이 상인 · 여름 한정): 1줄 걷기 0~3 · 2줄 깡총 4~7 · 3줄 서기 8 · 뒷발로 서서 두리번 9 · 킁킁 10 · 동그랗게 잠 11 ·
  // 4줄 조약돌 놀이 12~15 (벌러덩 누워 배 위 조약돌 → 굴리기 → 톡 띄우기 → 받아 안기) · 5줄 졸기 16 · 벌러덩 17 · 잠 18·19 ·
  // 6줄 세수 20~23 (앞발 비비기 → 오른 볼 → 왼 볼 → 개운) · 7줄 조개 자랑 24~27 (들고 보기 → 번쩍 → 꼭 안기 → 뿌듯) ·
  // 8줄 조개 씻기 28~31 (들고 보기 → 물에 담금 → 비비기 → 반짝) · 9줄 먹기 32~35 (열기 → 냠 → 오물오물 → 배 토닥)
  // deckSeq 4 (씻어 먹기): 굴 그림 앞 웅덩이 가장자리(ROOFS)로 폴짝 올라가 웅덩이 쪽(deckFace)을 보고 한 번 하고 내려옴.
  // deckOnly: 잠은 그대로 굴 안에서 (climb 아님). skillActW: 하트 5개면 씻어 먹기를 더 자주
  otter: { cw: 188, ch: 166, ax: 92.5, ay: 163, s: 6.5 / 110, act: true, actRest: 0.4, fitShadow: true, bookSeqs: [4, 0, 2, 1],
    deckSeq: 4, deckOnly: true, deckFace: true, wash: { f: 29, x: 59, y: -21 }, // wash: 조개를 물에 담근 칸(f)에서 조개 자리(시트 px) — 물결 동그라미·물방울 actW: [1, 1, 1, 1, 1.2], skillActW: [1, 1, 1, 1, 3],
    actSeqs: [[[12, 0.6], [13, 0.4], [14, 0.35], [15, 0.6], [13, 0.4], [14, 0.35], [15, 0.9], [8, 0.3]],
      [[20, 0.4], [21, 0.3], [22, 0.3], [21, 0.3], [22, 0.3], [20, 0.3], [23, 0.9], [8, 0.2]],
      [[24, 0.7], [25, 1.0], [26, 0.8], [27, 1.1], [8, 0.2]],
      [[9, 1.2], [10, 0.9], [8, 0.3]],
      [[20, 0.4], [28, 0.7], [29, 0.7], [30, 0.22], [29, 0.5], [30, 0.22], [29, 0.5], [30, 0.25], [31, 0.9],
        [32, 0.6], [33, 0.5], [34, 0.3], [33, 0.3], [34, 0.3], [33, 0.3], [34, 0.3], [35, 1.2]]] },
  // 아기 카피바라 (떠돌이 상인 · 가을 한정): 1줄 걷기 0~3 · 2줄 뛰기 4~7 · 3줄 서기 8 · 앉기 9 · 킁킁 10 · 웅크려 잠 11 ·
  // 4줄 풀 오물오물 12~15 · 5줄 졸기 16 · 엎드림 17 · 잠 18·19 · 6줄 온천욕 20~23 (눈 뜸 · 지그시 · 김 모락 · 꾸벅) · 7줄 머리 위 유자 균형 24~27
  // climb + bath: 잘 때(낮잠·밤)는 제 집 온천(ROOFS 물 가운데)에 걸어 들어가 온천욕 칸으로 잠
  capybara: { cw: 140, ch: 134, ax: 71.8, ay: 131, s: 8.5 / 110, act: true, actRest: 0.5, fitShadow: true, bookSeqs: [0, 1],
    climb: true, bath: true, napLen: [25, 20],
    actSeqs: [[[10, 0.6], [12, 0.7], [13, 0.5], [14, 0.45], [13, 0.4], [14, 0.45], [15, 1.0], [8, 0.3]],
      [[24, 0.7], [25, 0.8], [24, 0.4], [25, 0.6], [26, 0.9], [27, 1.1], [8, 0.3]],
      [[9, 2.5], [16, 1.5], [9, 1.0], [8, 0.3]]] },
  // 아기 구미호 (이끼 숲 보스의 여우구슬 · 전설): 1줄 걷기 0~3 · 2줄 뛰기 4~7 · 3줄 앉기 8 · 갸웃 9 · 발 핥기 10 · 잠 11 ·
  // 4줄 입 가리고 웃기 12 · 꼬리 왼·오른 13·14 · 윙크 15 · 5줄 꼬리 방패 16 · 밀림 17 · 꼬리 이불 18 · 털기 19 · 6줄 구슬 놀이 20~23 ·
  // 7줄 앉아 꼬리 살랑 24~27 (왼쪽 끝 → 오른쪽 끝) · 8줄 자며 숨쉬기 28·29 · 웃기 사이 칸 30·31 · 걷기 이어서 32~43 · 구슬 놀이 꼬리 물결 44~71 (농장 시트에만). 원정은 2.5배 시트(pet-gumiho-l)
  gumiho: { glow: { id: 'fox-fire', R: 12.5, r: 2.1, x: -1.5, y: -8.5, nap: 0.72 }, cw: 232, ch: 220, ax: 138, ay: 217, frameDx: { 16: -34, 17: -34 }, /* 싸움에서 막기·밀림: 꼬리를 크게 펼치려고 몸을 왼쪽으로 옮겨 그린 만큼 */ s: 10.4 / 118, frameDy: { 4: 11, 5: 11, 6: 11, 7: 11, ...Object.fromEntries([0, 1, 2, 3, ...Array.from({ length: 12 }, (_, i) => 32 + i)].map((f) => [f, f % 2 ? 13.5 : 11])) }, /* 걷기는 비스듬히 본 그림이라 네 발 가운데가 기준점에 오게 · 홀수 칸은 그림 속 몸이 2.5 높아서 맞춤 */
    climb: true, hopUp: true, napLen: [20, 20], /* 잘 때는 방석으로 폴짝 올라가 구슬을 물고 잠 */ walkFps: 4.8, walkV: 0.9, tip: true, /* 사뿐사뿐: 천천히, 걸음마다 아주 조금만 떠오름 (튀거나 눌리면 촐랑대 보임) */ walkSeq: [0, 1, 2, 3, ...Array.from({ length: 12 }, (_, i) => 32 + i)], /* 다리는 네 칸마다, 꼬리는 16칸에 걸쳐 천천히 물결 */ runV: 5.2, romp: 0.3, /* 가끔 구슬 뒤에서 앞으로 질주 */ gallop: [0.06, 0.17, 0.06, 0.07], /* 박차기·도약·착지·모으기 (초): 도약을 길게 해야 날쌔 보임 */ aura: ['246,205,240', '208,176,246', '250,224,248'], act: true, actRest: 0.4, bookSeqs: [0, 1, 2],
    pearl: 0, /* 구슬 놀이 순서 번호 */ wave: { from: 20, n: 8, at: 44, fps: 4 }, /* 구슬 놀이 네 자세는 자세마다 꼬리 물결 8칸 */ sits: [8, 25, 24, 24, 25, 8, 26, 27, 27, 26], naps: [11, 28, 29, 28],
    actSeqs: [PEARL_SEQ, /* 🔮 여우구슬 놀이: 구슬은 fox-pearl.js 가 그림 */
      [[8, 0.3], [12, 0.25], [30, 0.16], [13, 0.22], [30, 0.16], [12, 0.16], [31, 0.16], [14, 0.22], [31, 0.16], [12, 0.25], [15, 1.1], [8, 0.3]],
      [[9, 1.0], [8, 0.3], [10, 0.45], [8, 0.18], [10, 0.45], [8, 0.18], [10, 0.45], [8, 0.4]],
      [[19, 0.8], [8, 0.2], [18, 1.6], [8, 0.3]]], actW: [3, 2, 2, 1] },
  // 눈꽃 아기 용 (얼음 신전 전설): 1줄 날갯짓 0~3 (위·옆·아래·접어 올리기, 얼굴 자리를 맞춤) · 2줄 재채기 4~7 (간질간질·들이마심·에취·깜짝, 간질간질은 꼬리 흔드는 칸마다 하나씩 4·13·14) · 3줄 앉아 꼬리 8~10 (낮게·중간·높이) · 4줄 눈웃음 12 · 꼬리를 안고 잠 11·15 (내쉼·들이쉼) · 꿈에서도 날기 16·17 (날개 위·반쯤) · 원정 18~21 (덤빔·덮침·아야·만세) · 서리 브레스 22~25. 원정은 2.5배 시트(pet-dragon-l, 농장에서만 쓰는 칸은 비움)
  // fly: 걷지 않고 늘 낮게 날아다님 [느긋할 때, 서두를 때 초당 칸] — 떠나면 솟고 멈추면 내려앉음 (flyAir)
  dragon: { glow: { id: 'snow-scale', R: 12, r: 2, x: 0, y: -9.5, nap: 0.85 }, cw: 258, ch: 236, ax: 126, ay: 192, fit: 205, /* 도감에서 크기를 맞출 높이 */ s: 1 / 11.5, tall: 12.2, /* 머리 끝 높이: 누르는 자리·선물 상자·하트 자리 (없으면 강아지 키) */ fly: [8.5, 13], walkV: 1.7, runV: 3.4, aura: ['190,225,255', '150,190,250', '225,215,255'],
    climb: true, napLen: [22, 20], /* 잘 때는 눈구름 둥지로 날아가 앉음 */ act: true, actRest: 0.3, bookSeqs: [1, 2], sits: [8, 9, 10, 9, 8, 9, 10, 9, 8, 9, 10, 12], zz: [6, 9.5], /* 'z' 가 피어오르는 자리 (앞으로, 위로) */ napSeq: [[11, 1.3], [15, 1.3], [11, 1.3], [15, 1.1], [17, 0.14], [16, 0.2], [17, 0.14], [16, 0.2], [17, 0.14], [16, 0.7], [17, 0.16], [16, 0.2], [17, 0.35], [11, 1.4], [15, 1.3]], achoo: { f: 6, x: 24, y: -40 }, /* 눈꽃이 나오는 칸과 입 자리 (시트 px) */ breath: { cells: [22, 23, 24, 25], secs: [0.95, 1.05, 0.95, 1.25], from: [[64, -56, 0.02], [36, -102, 0.06]], len: 27, up: 4.4 }, /* 서리 브레스: 들이마심·뿜기·온 힘·헤롱, 칸마다 초 · 입 자리와 기울기 · 뻗는 거리와 떠오르는 높이 (칸 단위) */ actW: [3, 2, 2],
    actSeqs: [[[9, 0.16], [10, 0.2], [9, 0.16], [8, 0.2], [9, 0.16], [10, 0.2], [12, 0.8], [9, 0.16], [10, 0.2], [12, 0.6], [8, 0.3]],
      [[4, 0.26], [13, 0.24], [14, 0.28], [13, 0.22], [8, 0.35], [9, 0.2], [13, 0.18], [14, 0.16], [13, 0.12], [4, 0.11], [13, 0.09], [14, 0.09], [13, 0.07], [4, 0.07], [13, 0.06], [14, 0.06], [5, 0.75], [6, 0.55], [7, 1.5], [8, 0.35], [12, 0.8], [8, 0.3]],
      [[8, 0.35], [9, 0.18], [10, 0.22], [22, 0.95], [23, 1.05], [24, 0.95], [25, 1.25], [8, 0.35], [12, 0.9], [8, 0.3]]] /* 나올 듯 말 듯(꼬리가 점점 빨리 떨림) → 에취 → 제 재채기에 깜짝 → 헤헤 */ },
  // 은빛 수사슴 (세계수 전설): 1줄 걷기 0~3 · 2줄 뛰기 4~7 · 3줄 서기 8 · 고개 돌려 보기 9·10 · 잠 11 ·
  // 4줄 풀 뜯기 12·13 · 물 마시기 14 · 오물오물 15 · 5줄 누워 경계 16 · 턱 괴고 17 · 잠 18·19 ·
  // 6줄 뒷발로 일어서기 20·21 · 고개 숙여 인사 22 · 하늘 보기 23 · 7줄 누워 몸단장 24 · 누워 머리 털기 25
  // 동작: 풀 뜯고 오물오물 · 앞발 들고 일어서기 · 인사 · 하늘 보기 · 누워 쉬며 몸단장. 세계수(집) 둘레를 거닒
  stag: { cw: 122, ch: 124, ax: 55, ay: 121, s: 18.75 / 110, /* 0.17.0: 커진 세계수에 맞춰 1.5배 */ aura: true, /* 은빛 빛을 두름 (눈밭에서도 또렷하게) */ act: true, actRest: 0.45, fitShadow: true, bookSeqs: [1, 0, 2],
    actSeqs: [[[12, 0.6], [13, 0.5], [12, 0.5], [13, 0.5], [14, 1.0], [15, 1.2], [8, 0.3]],
      [[8, 0.3], [20, 0.35], [21, 1.1], [20, 0.35], [8, 0.4]],
      [[22, 1.6], [8, 0.4]],
      [[23, 1.8], [9, 0.7], [10, 0.7], [8, 0.3]],
      [[16, 1.6], [24, 1.3], [16, 0.8], [25, 0.5], [16, 1.0], [8, 0.3]],
      [[14, 2.2], [15, 0.9], [14, 1.8], [15, 0.8], [8, 0.4]]], // 5: 이슬 샘 물 마시기 (drinkSeq — 서성일 땐 안 고름)
    drinkSeq: 5, actW: [1, 1, 1, 1, 1, 0] },
  // 세계수 부엉이 (세계수 전설): 1줄 깡총 0~3 · 2줄 날기 4~7 · 3줄 서기 8 · 졸기 9 · 고개 옆 10 · 잠 11 ·
  // 4줄 갸웃(왼·오른) 12·13 · 고개 뒤로 휙 14 · 옆모습 15 · 5줄 졸기 16 · 잠 17~19 ·
  // 6줄 부엉 20 · 부엉(눈 감고) 21 · 깃털 부풀리기 22 · 깃 고르기 23 · 7줄 한쪽 날개 24 · 두 날개 25 · 내려앉기 26 · 반딧불 물기 27
  // bounce: 걸을 땐 깡총깡총 · flyRun: 뛸 땐 날개 치며 낮게 날기 (오목눈이와 같음)
  // perch: 잘 때(낮잠·밤)는 세계수 가지(ROOFS['tree-owl'])로 날아올라 앉음. 밤엔 가지 위에서 깨어 있음 (갸웃·부엉·깃털·반딧불), 낮잠은 가지에서 꾸벅
  // hootSeq: 부엉 울 때(이 동작) 머리 위로 음표가 떠오름
  // 초록 앵무새 (가게 · Lv.10): 1줄 뒤뚱 걷기 0~3 · 2줄 날기 4~7 · 3줄 서기 8 · 갸웃 9 · 재잘 10 · 동그랗게 잠 11 ·
  // 4줄 까딱 춤 12~15 (숙이고 → 들고 → 날개 펴고 좌 → 우) · 5줄 졸기 16 · 꾸벅 17 · 잠 18·19 · 6줄 깃 고르기 20~23 (날개 들기 → 날개 밑 → 털 부풀려 털기 → 정돈)
  // perch: 잘 때(낮잠·밤)는 놀이터 횃대(ROOFS['parrot-stand'])로 날아올라 거기서 잠 (부엉이와 달리 밤엔 그대로 잠 — perchSeqs 없음). landF: 내려앉는 칸
  parrot: { cw: 137, ch: 121, ax: 73.5, ay: 118, s: 7 / 110, act: true, actRest: 0.4, fitShadow: true, bookSeqs: [1, 0], bounce: true, flyRun: true,
    climb: true, perch: true, napLen: [20, 20], landF: 7, actW: [0.4, 0.35, 0.25],
    actSeqs: [[[9, 0.6], [10, 0.35], [8, 0.15], [10, 0.35], [8, 0.15], [10, 0.45], [9, 0.5], [8, 0.2]],
      [[12, 0.3], [13, 0.3], [12, 0.3], [13, 0.3], [14, 0.35], [15, 0.35], [14, 0.35], [15, 0.35], [13, 0.3], [8, 0.2]],
      [[20, 0.5], [21, 0.7], [20, 0.3], [21, 0.6], [22, 1.1], [23, 0.7], [8, 0.2]]] },
  owl: { cw: 151, ch: 121, ax: 64, ay: 118, s: 11.25 / 110, /* 0.17.0: 커진 세계수에 맞춰 1.5배 */ act: true, actRest: 0.4, fitShadow: true, bookSeqs: [0, 1], bounce: true, flyRun: true,
    climb: true, perch: true, napLen: [25, 20], hootSeq: 1, perchSeqs: [0, 1, 1, 2, 4],
    actSeqs: [[[12, 0.6], [13, 0.6], [8, 0.3], [14, 1.1], [15, 0.5], [8, 0.3]],
      [[20, 0.5], [21, 0.6], [20, 0.4], [21, 0.7], [8, 0.3]],
      [[22, 1.0], [8, 0.2], [23, 1.3], [8, 0.3]],
      [[24, 0.8], [8, 0.2], [25, 0.9], [26, 0.3], [8, 0.3]],
      [[27, 1.6], [9, 0.3], [8, 0.3]]] },
  panda: { cw: 186, ch: 153, ax: 93, ay: 150, s: 10.5 / 118, act: true, napMix: true, actRest: 0.4, climb: true, climbFoot: [2, 1], napLen: [20, 20], leanNight: true, range: 1, deckSeq: 2, frameDy: { 38: 14, 39: 14, 40: 14, 41: 14 },
    noRun: true, lazy: 0.7, poseW: [0.6, 0.1], actW: [0.26, 0.37, 0.37], fitShadow: true, bookSeqs: [1, 0], // 도감: 대나무 오물오물 → 뒹굴뒹굴
    actMove: { f: [14, 15, 20, 21], v: 0.3 },
    // 판다는 느긋하게: 벌렁 누운 채 한참 뒹굴며 천천히 손 흔들고, 천천히 일어남. 대나무도 천천히 오물오물
    // 뒹굴뒹굴: 앞구르기로 벌렁 → 옆으로 굴렀다(24) 다시 등으로(21·20) 몇 번 → 손 흔들고 → 일어나기
    actSeqs: [[[12, 0.4], [13, 1.0], [14, 0.3], [15, 0.2], [20, 0.22], [21, 0.35], [22, 1.0], [23, 0.8], [24, 0.5], [21, 0.4], [20, 0.35], [21, 0.4], [22, 0.9],
      [24, 0.5], [21, 0.4], [20, 0.35], [21, 0.4], [23, 0.9], [22, 1.1], [24, 0.6], [25, 0.6], [26, 1.1], [27, 0.5]],
      [[36, 0.6], [37, 0.7], [28, 1.2], [29, 0.6], [30, 0.5], [31, 0.5], [30, 0.5], [31, 0.5], [32, 1.2], [33, 0.6], [34, 0.5], [31, 0.45], [34, 0.5], [35, 1.5], [37, 0.6], [36, 0.6]],
      [[36, 0.6], [37, 0.7], [38, 1.3], [39, 0.7], [40, 0.6], [41, 0.8], [40, 0.6], [39, 0.7], [40, 0.6], [41, 1.2], [38, 1.2], [37, 0.7], [36, 0.6]]] },
};
// 간식: 고양이·너구리 생선, 토끼·고슴도치·사슴 당근, 그 밖(강아지·여우) 뼈다귀
export const treatOf = (kind) => kind.startsWith('cat') || kind === 'raccoon' ? 'fish' : kind.startsWith('rabbit') || kind === 'hedgehog' || kind === 'deer' || kind === 'redpanda' || kind === 'panda' || kind === 'alpaca' || kind === 'hamster' || kind === 'capybara' || kind === 'turtle' ? 'carrot' : kind === 'penguin' || kind === 'polarbear' || kind === 'otter' || kind === 'bear' || kind === 'gumiho' ? 'fish' : kind === 'tit' || kind === 'owl' || kind === 'parrot' ? 'seed' : kind === 'stag' ? 'carrot' : 'bone';
// 닭 시트: 1줄 걷기 0~3, 2줄 서 있기 4 · 날개 퍼덕이며 뛰기 5~7, 3줄 모이 쪼기 8·9 · 앉기 10 · 졸기 11
const CHICKEN = { cw: 126, ch: 130, ax: 62.4, ay: 127.0, s: 6.4 / 121.1 };
// 병아리 시트 (노랑·줄무늬 같은 틀): 1줄 걷기 0~3, 2줄 뛰기 4 · 퍼덕이며 뛰기 5·7 · 서기 6, 3줄 만세 8 · 쪼기 9 · 앉기 10 · 잠 11
const CHICK = { cw: 83, ch: 93, ax: 40.6, ay: 89, s: 3.1 / 84 };
// 닭장 단계별 병아리 무리: [엄마 닭 번호, 병아리 종류 목록] (y = 노랑, s = 줄무늬)
const BROODS = { 2: [[0, ['y', 'y', 'y']]], 3: [[0, ['y', 'y', 's']], [2, ['s', 'y', 's', 'y']]] };
// 🌙 아기 구미호: 방석 위 구슬 (rest: 구슬 바닥 자리 그림 px, r: 반지름 논리 px) · 뛰어오르기 시간 · 긴 잠에서 깨는 차례 [칸, 초] (spit: 구슬을 뱉는 때)
const FOX_BED = { rest: { 'fox-bead': [279, 180] }, r: 2.9, up: 0.5, wake: [[11, 1.0], [28, 0.7], [18, 1.2], [8, 0.5], [9, 1.0], [8, 0.3], [23, 1.3]], spit: 4.85 };
// 고양이 사냥 단계: [동작 칸, 길이(초)]
// 고양이 지붕 낮잠: 올라가 눕는 자리(그림 px, 고양이 발 기준점) — 지붕 오른쪽 비탈 한가운데·캣타워 꼭대기 방석
const ROOFS = {
  'doghouse': [195, 100], 'doghouse-corgi': [195, 100], 'doghouse-poodle': [195, 100], 'doghouse-bichon': [195, 100],
  'rabbit-hutch': [310, 115], 'rabbit-hutch-lop': [310, 115], 'chicken-coop': [220, 95],
  'chicken-coop-2': [222, 111], 'chicken-coop-3': [223, 111], // 단계 그림: 1단계 지붕 점을 기준점 차이만큼 옮김
  'red-panda-stump': [168, 84], // 위 단 낙엽 침대 (레서판다 잠자리)
  'panda-house': [212, 204], // 높은 마루 (판다 낮잠 자리, 계단으로 올라감)
  'otter-holt': [140, 182], // 웅덩이 왼쪽 끝 물가 (수달 씻어 먹기 자리: 오른쪽 아래로 뻗은 앞발의 조개가 물 끝에 닿게)
  'capybara-onsen': [167, 172],
  'tree-owl': [1070, 967], // 세계수 오른쪽 아래 가지 위 (등불이 매달린 가지 — 그림은 world-tree, roofSpot 이 세계수 그림으로 봄) // 온천 물 가운데 (카피바라 온천욕 칸의 잔물결 가운데가 물 가운데에 오게 발 기준점을 아래로)
  'cat-tower': [222, 70], 'cat-tower-calico': [222, 70], 'cat-tower-gray': [222, 70], 'cat-tower-black': [222, 70],
  'pumpkin-carriage': [290, 92], // 🎃 호박 마차 지붕 오른쪽 비탈 (고양이 낮잠)
  'ice-egg': [293, 178], // 🥚 눈구름 둥지 가운데 (눈꽃 아기 용 잠자리)
  'fox-bead': [279, 210], // 🪷 연꽃 방석 가운데 (아기 구미호 잠자리)
  'parrot-stand': [118, 52], // 횃대 막대 위 (기둥 왼쪽, 그네와 기둥 사이) — 앵무새 잠자리
};
// 노리기 칸(15)에서 씰룩일 때 축: 앞어깨 (발 기준점에서 시트 px, 오른쪽을 보는 그림 기준)
const STALK_PIVOT = [28, -48];
const HUNT = { stalk: [15, 1.6], launch: [12, 0.14], leap: [13, 0.42], catch: [14, 1.3] };
// 분수 그림 속 물줄기 4개: 원본 px 의 2차 곡선 [시작, 조절점, 물이 떨어지는 곳] (위 그릇 → 가운데 그릇, 가운데 그릇 → 아래 연못)
const FOUNTAIN_JETS = [
  [[205, 50], [162, -55], [155, 130]], [[213, 50], [265, -59], [268, 118]],
  [[147, 148], [112, 189], [125, 255]], [[280, 148], [310, 192], [300, 258]],
];
// 도는 날개: 몸체 스프라이트를 그릴 때 날개 스프라이트를 축(hx, hy: 원본 px) 기준으로 돌려 얹는다.
// 날개 면은 비스듬히 보이므로 그림 속 두 팔의 방향(a, b: 축에서 팔 끝까지 평균 벡터)으로 면을 펴고 → 돌리고 → 다시 눕힌다
// 뒤쪽 굴대(back)는 고정, 그 앞에 날개(축 머리 포함)를 돌려 그린다
// 꾸미기 화면에서는 정지 그림(still) 한 장만 그린다 (테두리 필터가 무거워서 여러 장·회전을 피함)
// size: 날개 크기 배율 (1 = 정면 그림 그대로), shadow: 탑 벽에 지는 날개 그림자의 밀림(원본 px, 빛이 왼쪽 위에서)
// rotor: 정면 날개 그림, src: 몸체 원본 폭(px), (hx, hy): 원본 px 속 축 위치,
// m: 정면 → 화면 (아이소메트릭 2:1 에서 탑 왼쪽 벽 면: 정면 x → 타일 i 축 (0.707, 0.354), 정면 y → 수직 0.866, ×1.15 크기)
// 움직이는 장식: 그림 한 장을 조각내서 움직이는 부분만 돌리거나 흔듦 (좌표는 원본 그림 px)
// move: 움직이는 조각, over: 그 위를 다시 덮는 앞쪽 부분(그네 앞다리·덩굴), pivot: 도는 중심
// 한 칸에 여러 개를 쌓아 두는 소품: [i 오프셋, j 오프셋, 들어 올림(논리 px)] — 뒤에서 앞 순서로 그림
// 뒤집으면 i·j 가 바뀌어 좌우 거울상 배치
const PILES = {
  barrel: [[0.24, -0.22, 0], [-0.22, 0.24, 0], [0.22, 0.22, 0]],
  crate: [[0.2, -0.2, 0], [-0.2, 0.2, 0], [0, 0, 7.5]],
};
// 바람에 살랑이는 나무 (조각내지 않고 그림 전체를 밑동 기준으로 휘게 — 잘린 틈이 생기지 않음, drawShear). 값은 partValue
const SHEAR = { 'world-sapling': true };
// 🧺 이불 빨래 (그림 px · 300×335): 장대 위 한 점과 장대 방향 · 접고 펴는 초 · 일꾼이 건조대 앞에서 손보는 초
const QUILT = { W: 300, pole: [100, 46], axis: [0.889, 0.458], fold: 0.9, work: 2.2 };
const PARTS = {
  // 닭 풍향계: 위쪽 닭·화살표가 기둥 축(x=80)을 중심으로 돎 (가로 폭을 cos 로 줄여 세로축 회전처럼)
  // 🪑 흔들의자: 흔들판 바닥 가운데를 축으로 앞뒤로 까딱 (앉으면 더 크게)
  'rocking-chair': { kind: 'sway', pivot: [140, 318], move: [[0, 0], [260, 0], [260, 337], [0, 337]] },
  weathervane: { kind: 'spin', pivot: [80, 0], move: [[0, 0], [150, 0], [150, 122], [46, 122], [46, 145], [0, 145]] },
  // 그네: 의자·밧줄이 들보 아래 매듭에서 앞뒤로. keep: 정지층에 원래 의자를 남김 (흔들 때 뒤로 빈 틈 대신 나무색이 비침)
  swing: {
    kind: 'sway', pivot: [150, 66], keep: true,
    move: [[94, 66], [117, 66], [125, 146], [186, 176], [189, 104], [203, 104], [201, 140], [194, 190], [185, 228], [178, 246], [170, 272], [158, 272], [70, 226], [64, 192], [72, 186]],
    over: [[208, 95], [232, 95], [232, 300], [178, 300], [180, 250], [186, 228], [196, 190], [203, 140]],
  },
  // 해먹: 천을 통째로 기울이지 않고 휘게 함 (warp). 양쪽 고리·영역 테두리는 고정, 가운데 배가 가장 많이 흔들림
  // ends: 두 고리(이 선을 따라 가운데일수록 크게), dir: 흔들리는 방향(바닥의 다른 축), amp: 최대 이동(원본 px)
  hammock: {
    kind: 'warp', ends: [[42, 134], [262, 45]], dir: [0.89, 0.45], amp: 4.5, margin: 26,
    move: [[42, 138], [54, 126], [80, 148], [150, 122], [190, 86], [196, 70], [250, 38], [263, 38], [264, 52], [259, 95], [279, 110], [279, 124], [254, 132], [228, 162], [182, 196], [122, 210], [95, 203], [38, 166]],
  },
};

// 앉을 자리 (원본 그림 px): p = 엉덩이가 닿는 좌석 위 점, dir = 앉아서 보는 방향(그림 그대로일 때. 뒤집으면 down↔right)
// 일꾼은 앞 칸(그림 그대로면 +j 쪽, 뒤집으면 +i 쪽)까지 걸어와서 자리에 앉음. 그네는 흔들리는 의자를 따라 움직임
// over: 앉은 일꾼 위를 다시 덮는 앞쪽 부분 (그네는 PARTS 의 over 를 씀)
// 명인 꾸미기 앞 칸(장식 i+fi, j+fj)이 그림 px 로 어디인지 (2×2 장식: 가운데가 그림 ax·ay) — 걸어온 자리에서 첫 구간이 바로 이어지게
const MFX_LATE = { 'grape-trampoline': { W: 420, ax: 210, ay: 312, w: 58 }, 'pineapple-stage': { W: 420, ax: 220, ay: 350, w: 60 } };
const mfront = (id, fi, fj) => { const m = MFX_LATE[id], K = m.W / m.w; return [Math.round(m.ax + (fi - fj) * 16 * K), Math.round(m.ay + (fi + fj - 2) * 8 * K)]; };
// 🍧 빙수 한턱 자리 (그림 px · 기준점 320·421 · 640px → 폭 97). 계산대 셋 · 줄 다섯(앞부터) · 먹는 자리 여덟 (부른 자리 k 마다 하나)
const ICE_Q = {
  counter: [[392, 441], [445, 415], [498, 389]],
  line: [[338, 456], [290, 468], [242, 476], [196, 478], [152, 474]],
  spots: [[470, 462], [548, 402], [590, 392], [420, 488], [130, 412], [78, 398], [285, 480], [235, 490]],
  speed: 170, get: 1.6, eat: 3.2, freeze: 1.0, // 걷기 px/초 (일꾼 1.6칸/초쯤) · 얼음 갈아 받기 · 먹기 · 머리 띵 (초)
};
const ICE_K = 640 / 97;
const iceFront = ([x, y]) => { const u = (x - 320) / (16 * ICE_K), v = (y - 421) / (8 * ICE_K); return [1.5 + (u + v) / 2, 1.5 + (v - u) / 2]; }; // 그림 px → 장식 원점 기준 칸 (뒤집기 전)
const iceImg = (d, i, j) => { const a = (d.flip ? j - d.j : i - d.i) - 1.5, b = (d.flip ? i - d.i : j - d.j) - 1.5; return [320 + (a - b) * 16 * ICE_K, 421 + (a + b) * 8 * ICE_K]; }; // 맵 칸 → 그림 px (도착한 자리에서 걸어 들어가게)
const iceDir = (dx, dy) => { const u = dx / 16, v = dy / 8, di = (u + v) / 2, dj = (v - u) / 2; return Math.abs(di) > Math.abs(dj) ? (di > 0 ? 'right' : 'left') : (dj > 0 ? 'down' : 'up'); };
const SEATS = {
  bench: [{ p: [115, 150], dir: 'down' }],
  swing: [{ p: [130, 215], dir: 'down' }],
  'parasol-table': [{ p: [40, 265], dir: 'right' }, { p: [262, 265], dir: 'down' }],
  // 해먹: 누워서 잠 (lie: 몸 가운데 점, head: 머리 쪽 방향). 천과 함께 흔들리고, 천 앞자락이 몸 아래쪽을 덮음
  // 🌳 세계수: 뿌리에 걸터앉기 · 그늘 풀밭에서 낮잠. front: 걸어갈 칸 (장식 i, j 에서 — 그림 그대로일 때)
  // ⛺ 별빛 텐트: 입구로 들어가 발만 내놓고 잠 · 🔭 별보기 평상: 베개 쪽에 머리를 두고 누움
  'rocking-chair': [{ p: [100, 192], dir: 'down' }], // 🪑 방석 위에 앉아 까딱까딱
  'swan-dock': [{ p: [235, 205], dir: 'right' }], // 🦢 선착장 물가 쪽 끝에 앉아 보트를 기다림 → 보트가 대 있으면 올라타 한 바퀴 (swanFx · swanRidePose)
  'camp-tent': [{ p: [150, 335], dir: 'down', lie: true, head: [0.88, -0.475], front: [0.5, 2.5] }],
  'star-daybed': [{ p: [175, 205], dir: 'down', lie: true, head: [0.88, -0.475] }],
  'world-tree': [
    { p: [934, 1513], dir: 'down', front: [4.5, 1.3] },
    { p: [542, 1529], dir: 'right', front: [0.9, 4.5] },
    { p: [1019, 1566], dir: 'down', lie: true, head: [-0.88, -0.475], front: [4.5, 0.5] },
  ],
  // 🏮 등불 정자: 안쪽 벤치 오른쪽 끝에 앉음 (계단 쪽 칸에서 들어감). over: 앞 기둥 · 그 옆 처마 등불(타원)만 앉은 일꾼 앞을 가림 — 넓게 잡으면 뒤 난간까지 덮여 깨져 보임
  'lantern-pavilion': [{ p: [292, 350], dir: 'down', front: [2.5, 1.2], over: [[[233, 252], [256, 252], [256, 506], [233, 506]], [[289, 279], [288, 288], [283, 296], [277, 301], [270, 303], [263, 301], [257, 296], [252, 288], [251, 279], [252, 270], [257, 262], [263, 257], [270, 255], [277, 257], [283, 262], [288, 270]]] }],
  'ice-fishing': [{ p: [80, 86], dir: 'right', front: [0.5, 2.5] }], // 🎣 왼쪽 통나무 의자에 앉아 낚싯대를 들고 얼음 구멍을 들여다봄 (의자 앞 칸에서 들어감)
  'chestnut-brazier': [{ p: [57, 309], dir: 'right', front: [0.6, 2.5] }], // 🌰 왼쪽 통나무 의자에 앉아 불통 쪽으로 손을 쬠 (의자 왼쪽 앞 칸에서 들어감)
  // 🍉 수박 미끄럼틀: 사다리로 올라가 → 꼭대기 → 미끄럼 → 풀장에 풍덩 → 걸어 나와 사다리로 (ride: 그림 px 구간, 초, 동작)
  //   up: 등을 보이며 오름 · walk: 서서 걸음 · sit: 앉은 채 미끄러짐/물놀이 (ease 1: 점점 빨라짐)
  //   front 칸(장식 i+0.45, j+2.05)이 그림 px [37, 316] — 걸어온 자리에서 바로 이어지게 첫 구간이 거기서 시작하고 마지막 구간이 거기로 돌아옴
  // 🥕 당근 로켓: 불렀을 때만 (callOnly · 쉬는 일꾼은 안 옴) 한 판 (laps). 앞 칸에서 줄을 잡을 자리로 → 영차영차(pull) → 쑥 뽑혀 엉덩방아(fall) → 일어나 지켜봄 → 돌아감
  // 좌표는 로켓 그림 px (그림 밖 왼쪽 앞 땅). 길이는 ROCKET.T 와 맞춤 (grab = 첫 구간 끝, pop = 당기기 끝)
  // 매듭·땅에 감긴 밧줄이 오른쪽이고 로켓도 오른쪽으로 기울어서, 오른쪽 앞에 서서 왼쪽(로켓)을 보고 당김 → 기운 방향 그대로 쑥
  'carrot-rocket': [{ p: [410, 478], dir: 'left', front: [1.5, 0.5], callOnly: true, laps: 1, ride: [
    { a: [333, 475], b: [410, 478], s: 0.7, mode: 'walk', dir: 'right' },
    { a: [410, 478], b: [410, 478], s: 3.0, mode: 'pull', dir: 'left' },
    { a: [410, 478], b: [432, 486], s: 1.6, mode: 'fall', dir: 'left' },
    { a: [432, 486], b: [432, 486], s: 4.6, mode: 'stand', dir: 'left' },
    { a: [432, 486], b: [333, 475], s: 0.8, mode: 'walk', dir: 'left' },
  ] }],
  // 🍓 딸기우유 가판대: 일꾼 셋이 계산대 앞에 나란히 → 주문(가판대 쪽을 봄) → 받아서 돌아서 꿀꺽꿀꺽(drink) → 캬~ (분홍 우유 수염이 한동안 남음)
  // 🍧 빙수 한턱: 앞의 셋은 계산대로 바로, 나머지는 디딤돌을 따라 줄 섬 — 움직임은 iceStep (ICE_Q)
  'shaved-ice-stand': [...ICE_Q.counter, ...ICE_Q.line].map((p, k) => ({ p, dir: k < 3 ? 'left' : 'up', front: iceFront(k === 3 ? [306, 472] : p), callOnly: true, ice: k })), // 줄 맨 앞 칸은 정원 한가운데(사방이 막힘)라 한 칸 옆에 도착
  'strawberry-milk-stand': [[-16, 454, 0.5], [42, 483, 1.0], [100, 512, 1.5]].map(([x, y, fi], k) => ({ p: [x, y], dir: 'up', front: [fi, 2.45], callOnly: true, laps: 1, ride: [
    { a: [x, y], b: [x, y], s: 1.0 + k * 0.5, mode: 'stand', dir: 'up' },
    { a: [x, y], b: [x, y], s: 2.4, mode: 'drink', dir: 'down' },
    { a: [x, y], b: [x, y], s: 1.4, mode: 'stand', dir: 'down' },
  ] })),
  // 🍅 토마토 투석기: 과녁 자리 옆에 와서 과녁을 세움 → 비켜서서 세 번 던지는 걸 구경(셋째가 명중) → 과녁을 걷고 돌아감. 좌표는 투석기 그림 px (과녁은 TARGET.board)
  'tomato-catapult': [{ p: [-170, 575], dir: 'left', front: [1.75, 5.15], callOnly: true, laps: 1, ride: [
    { a: [-170, 575], b: [-170, 575], s: 1.0, mode: 'stand', dir: 'left' },
    { a: [-170, 575], b: [-122, 615], s: 0.6, mode: 'walk', dir: 'right' },
    { a: [-122, 615], b: [-122, 615], s: 16.8, mode: 'stand', dir: 'up' },
    { a: [-122, 615], b: [-170, 575], s: 0.6, mode: 'walk', dir: 'left' },
    { a: [-170, 575], b: [-170, 575], s: 0.9, mode: 'stand', dir: 'left' },
  ] }],
  // 🫐 블루베리 우주선: 우주선 앞에 서서 떠오르는 걸 올려다봄 → 빛줄기에 빨려 올라가 안에(in, 그림은 ufoFx 가) → 내려와 어질어질(dizzy)
  'blueberry-ufo': [{ p: [200, 483], dir: 'up', front: [2.2, 2.2], callOnly: true, laps: 1, ride: [
    { a: [200, 483], b: [200, 483], s: 2.8, mode: 'stand', dir: 'up' },
    { a: [200, 483], b: [200, 483], s: 11.8, mode: 'in', dir: 'up' },
    { a: [200, 483], b: [200, 483], s: 3.4, mode: 'dizzy', dir: 'down' },
  ] }],
  // 🍿 팝콘 수레: 손잡이 앞으로 → 점점 빨리 돌림(crank, 당기기 그림) → 펑! 넘치면 한 줌 먹으며 구경(stand) → 처음 자리로
  'popcorn-cart': [{ p: [-25, 372], dir: 'right', callOnly: true, laps: 1, ride: [
    { a: [-32, 434], b: [-25, 372], s: 0.6, mode: 'walk', dir: 'up' },
    { a: [-25, 372], b: [-25, 372], s: 4.0, mode: 'crank', dir: 'right' },
    { a: [-25, 372], b: [-40, 395], s: 0.5, mode: 'walk', dir: 'down' },
    { a: [-40, 395], b: [-40, 395], s: 5.0, mode: 'stand', dir: 'right' },
    { a: [-40, 395], b: [-32, 434], s: 0.5, mode: 'walk', dir: 'down' },
  ] }],
  // 🎃 호박 마차: 문 앞 발판으로 올라타 안에 숨음(in) → 마차가 들썩이다 펑! (CARRIAGE.T) → 파티룩으로 갈아입고 내려서 처음 자리로. 좌표는 마차 그림 px
  'pumpkin-carriage': [{ p: [67, 352], dir: 'up', front: [0.77, 2.05], callOnly: true, laps: 1, ride: [
    { a: [67, 352], b: [100, 322], s: 0.6, mode: 'walk', dir: 'up' },
    { a: [100, 322], b: [100, 322], s: 3.4, mode: 'in', dir: 'up' },
    { a: [100, 322], b: [67, 352], s: 0.7, mode: 'walk', dir: 'down' },
  ] }],
  'watermelon-slide': [{ p: [37, 316], dir: 'right', front: [0.45, 2.05], ride: [
    { a: [37, 316], b: [40, 288], s: 0.5, mode: 'walk', dir: 'up' },
    { a: [40, 288], b: [100, 96], s: 2.6, mode: 'up', dir: 'up' },
    { a: [100, 96], b: [166, 88], s: 0.8, mode: 'walk', dir: 'right' },
    // 미끄럼 바닥 가운데 줄 (그림 px): 위는 가파르고 끝으로 갈수록 눕는 굴곡을 따라 부드럽게 (path → 캣멀롬 곡선, 길이에 고르게)
    { a: [166, 88], b: [292, 248], s: 1.5, mode: 'sit', dir: 'right', ease: 1, path: [[166, 88], [178, 104], [190, 124], [202, 145], [215, 168], [228, 190], [243, 211], [260, 229], [276, 241], [292, 248]] },
    { a: [292, 248], b: [330, 310], s: 0.35, mode: 'sit', dir: 'right', splash: true, bend: [316, 250] }, // 끝 턱에서 앞으로 튀어 나가 풀장에 풍덩
    { a: [330, 310], b: [330, 310], s: 1.8, mode: 'sit', dir: 'down', bob: true, land: true }, // land: 떨어진 자리에서 물이 튀어 오르고 물결이 번짐
    { a: [330, 310], b: [200, 332], s: 1.5, mode: 'walk', dir: 'left' },
    { a: [200, 332], b: [37, 316], s: 1.6, mode: 'walk', dir: 'left' },
  ] }],
  // 🍇🍍 수박 미끄럼틀처럼 쉬는 일꾼도 가끔 스스로 와서 한 판 (누르면 근처 일꾼을 빈자리만큼 불러 모음)
  // 🍇 포도 젤리 트램펄린: 앞 칸 → 왼쪽 나무 계단 → 젤리 위로 → 통통 (hop: [튀는 횟수, 높이 px]) → 내려와 처음 자리로. 둘이 나란히
  'grape-trampoline': [[0.3, 2.3, [150, 215], 0], [0.9, 2.3, [255, 205], 0.35]].map(([fi, fj, top, late]) => { const a = mfront('grape-trampoline', fi, fj); return { p: a, dir: 'down', front: [fi, fj], laps: 1, ride: [
    { a, b: [55, 392], s: 0.5 + late, mode: 'walk', dir: 'right' },
    { a: [55, 392], b: [120, 335], s: 0.9, mode: 'up', dir: 'up' },
    { a: [120, 335], b: top, s: 0.9, mode: 'up', dir: 'up' },
    { a: top, b: top, s: 7.2, mode: 'hop', dir: 'down', hop: [9, 62] },
    { a: top, b: [120, 335], s: 0.8, mode: 'walk', dir: 'left' },
    { a: [120, 335], b: [55, 392], s: 0.8, mode: 'walk', dir: 'down' },
    { a: [55, 392], b: a, s: 0.5, mode: 'walk', dir: 'left' },
  ] }; }),
  // 🍍 파인애플 훌라 무대: 앞 칸 → 왼쪽 앞 계단 → 무대 위 제자리 → 꽃목걸이를 걸고 훌라 (hula) → 처음 자리로. 셋
  'pineapple-stage': [[0.2, 2.3, [215, 355], 0], [0.7, 2.3, [290, 380], 0.3], [1.2, 2.3, [345, 335], 0.6]].map(([fi, fj, spot, late]) => { const a = mfront('pineapple-stage', fi, fj); return { p: a, dir: 'down', front: [fi, fj], laps: 1, ride: [
    { a, b: [100, 455], s: 0.5 + late, mode: 'walk', dir: 'right' },
    { a: [100, 455], b: [150, 415], s: 0.6, mode: 'up', dir: 'up' },
    { a: [150, 415], b: spot, s: 1.0, mode: 'walk', dir: 'right' },
    { a: spot, b: spot, s: 8.5 - late, mode: 'hula', dir: 'down' },
    { a: spot, b: [150, 415], s: 1.0, mode: 'walk', dir: 'left' },
    { a: [150, 415], b: [100, 455], s: 0.6, mode: 'walk', dir: 'down' },
    { a: [100, 455], b: a, s: 0.5, mode: 'walk', dir: 'left' },
  ] }; }),
  hammock: [{ p: [158, 150], dir: 'down', lie: true, head: [0.88, -0.475], over: [[52, 150], [118, 186], [180, 184], [232, 152], [262, 108], [282, 118], [262, 168], [206, 208], [120, 222], [40, 190]] }],
};
// 🔥 모닥불 둘레 쉬는 자리: 불 가운데에서 [i, j] 만큼 · 그 자리에서 보는 방향 (+i 오른쪽 아래 · +j 왼쪽 아래).
// 화면 앞쪽은 비워 불이 가려지지 않게: 화면 왼쪽·오른쪽(불 옆) · 뒤 왼쪽·뒤 오른쪽. 모두 불 쪽을 보며 얼굴이 보이는 방향
const CAMPFIRE_RING = [[-0.69, 0.94, 'right'], [0.94, -0.69, 'down'], [-1.12, -0.25, 'right'], [-0.25, -1.12, 'down']];
// 🍉 점들을 지나는 매끄러운 곡선(캣멀롬)을 촘촘히 찍어 두고, 길이 비율 u(0~1)로 자리·경사(라디안, 오른쪽 아래로 내려가는 각)를 줌
function rideCurve(pts) {
  const P = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))], out = [{ x: pts[0][0], y: pts[0][1], L: 0 }];
  for (let k = 0; k < pts.length - 1; k++) for (let n = 1; n <= 12; n++) {
    const t = n / 12, [p0, p1, p2, p3] = [P(k - 1), P(k), P(k + 1), P(k + 2)], t2 = t * t, t3 = t2 * t;
    const f = (i) => 0.5 * (2 * p1[i] + (p2[i] - p0[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * t3);
    const q = { x: f(0), y: f(1) }, b = out.at(-1); q.L = b.L + Math.hypot(q.x - b.x, q.y - b.y); out.push(q);
  }
  const tot = out.at(-1).L;
  return { at(u) {
    const L = Math.max(0, Math.min(1, u)) * tot; let k = 1;
    while (k < out.length - 1 && out[k].L < L) k++;
    const a = out[k - 1], b = out[k], w = (L - a.L) / (b.L - a.L || 1);
    return { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, ang: Math.atan2(b.y - a.y, b.x - a.x) };
  } };
}
const SEAT_PIN = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('seat') : null; // 확인용 ?seat=<꾸미기 id>
const seatFront = (d) => (d.flip ? { i: d.i + 1.5, j: d.j + 0.5 } : { i: d.i + 0.5, j: d.j + 1.5 });

// 공방 굴뚝 구멍: 장식 기준점(바닥 가운데)에서 화면 단위 거리 (그림 520px → 폭 66)
const CHIMNEYS = {
  'jam-workshop': [115 * 66 / 520, -334 * 66 / 520], // 굴뚝은 치즈 공방 굴뚝을 옮겨 그림 (같은 틀, 14px 아래)
  'bakery': [110 * 66 / 520, -331 * 66 / 520],
  'cheese-workshop': [115 * 66 / 520, -343 * 66 / 520],
  'sakura-teahouse': [129 * 97 / 640, -306 * 97 / 640], // 🌸 찻집 굴뚝 (그림 640px → 폭 97, 기준점 321·387)
  'wine-cellar': [129 * 97 / 640, -305 * 97 / 640], // 🍷 저장고 굴뚝 (그림 640px → 폭 97, 기준점 321·410)
  'bungeoppang-stall': [-218 * 97 / 640, -71 * 97 / 640], // 🐟 마당 드럼통 난로 (그림 640px → 폭 97, 기준점 319·404)
};
// 공방이 물건을 팔면 공방 위에 뜨는 그림 (서버 WORKSHOPS 의 emoji 와 같게)
// 토끼 쉬는 동작 순서 (아틀라스 4·5줄): 세수는 입 → 눈 → 귀 → 눈 → 귀 → 내려놓기, 오물오물은 물기·씹기를 되풀이하다 삼킴
const RABBIT_GROOM = [12, 13, 14, 13, 14, 15];
const RABBIT_MUNCH = [16, 17, 16, 17, 18, 18, 19, 18, 19, 19];
// 펫 도감 카드에서 돌리는 '귀여운 동작' 한 바퀴 ([칸, 초]…). 동물 시트·칸 크기는 PETS 그대로
// 강아지·여우: 앉아 꼬리 살랑 → 총총 걷기 / 고양이: 꼬리 살랑 → 노리다 폴짝 잡기 / 토끼: 세수 → 오물오물
// 너구리·고슴도치·사슴: 4줄 특이 동작 / 레서판다: 두 팔 번쩍 걷기 / 판다: 앉아 대나무 먹기 → 뒹굴뒹굴 (bookSeqs)
export const waveCell = (D, f, t) => { const W = D.wave, p = W ? f - W.from : -1; if (p < 0 || p > 3) return f; const h = Math.floor(t * W.fps) % W.n; return h ? W.at + p * (W.n - 1) + h - 1 : f; }; // 꼬리가 살랑이는 칸으로 바꿈
export function petClip(kind) {
  const D = PETS[kind];
  if (!D) return null;
  let seq;
  if (D.actSeqs) seq = (D.bookSeqs || [0]).flatMap((i) => D.actSeqs[i]); // bookSeqs: 도감에서 이어 돌릴 동작들
  else if (D.hop) seq = [...rep(2, RABBIT_GROOM.map((f) => [f, 0.3])), ...rep(2, RABBIT_MUNCH.map((f) => [f, 0.18]))];
  else if (D.hunt) seq = [[8, 0.8], ...rep(4, [[9, 0.2], [10, 0.2]]), [HUNT.stalk[0], 1.2], [HUNT.launch[0], 0.16], [HUNT.leap[0], 0.4], [HUNT.catch[0], 1]];
  else if (D.act) seq = [[8, 1], ...rep(2, [[12, 0.35], [13, 0.35], [14, 0.35], [15, 0.35]]), [8, 0.6]];
  else seq = [[8, 0.7], ...rep(5, [[9, 0.15], [10, 0.15]]), ...rep(2, [0, 1, 2, 3].map((f) => [f, 0.13]))];
  const A = D.achoo, at = A ? seq.findIndex(([f]) => f === A.f) : -1; // 🤧 에취! 하는 때 (도감에서도 눈꽃이 튀어 나가게)
  const B = D.breath, when = (n) => seq.slice(0, n).reduce((a, [, d]) => a + d, 0), b0 = B ? seq.findIndex(([f]) => f === B.cells[1]) : -1;
  return { fit: D.fit || D.ch, breath: b0 < 0 ? null : { ...B, px: 1 / D.s, at: when(b0) }, achoo: at < 0 ? null : { x: A.x, y: A.y, px: 1 / D.s, from: when(at) }, src: `/assets/props/pet-${kind}.webp`, cw: D.cw, ch: D.ch, ax: D.ax, ay: D.ay, dy: D.frameDy || {}, seq, wave: (f, t) => waveCell(D, f, t), pearl: D.pearl != null };
}
// 칸의 다음 작물 예약: 알아서 심기가 켜져 있으면 플레이어가 예약한 것(pin)만, 꺼져 있으면 기억한 작물(last)이 지금과 다를 때
// (빈 칸은 꺼져 있으면 기억한 작물 그대로)
export const nextCropOf = (p, auto) => auto ? (p.pin && p.pin !== p.crop ? p.pin : null) : p.crop ? (p.last && p.last !== p.crop ? p.last : null) : p.last;
const CRAFT_EMOJI = { 'jam-workshop': '🫙', 'cheese-workshop': '🧀', 'bakery': '🥖' };
// 관람차: 바퀴는 화면을 정면으로 보므로 그림 한 장을 그대로 돌림. 곤돌라는 바퀴 둘레 8곳에 늘 똑바로 매달림 (색은 돌아가며 GONDOLA_HUES)
// hub: 앵커에서 바퀴 축까지(논리 px), d: 바퀴 지름, r: 곤돌라 거는 점의 반지름, gw·gh: 곤돌라 크기, period: 한 바퀴 초
// 🔭 별 관측소 그리기: 몸통 → 돔 안 바닥·뒤 고리 → 뒷날개 안쪽 띠 → 돔 몸체 → 망원경(바닥 가운데 기둥 위, 바닥 앞끝에서 잘림) → 앞 날개 → 돔 밖으로 나온 망원경 끝
// 좌표: 몸통 그림 512×508 (앵커 = 바닥 타원 가운데 256,420), 돔 그림 512×460 은 몸통 기준 (-5.1, -245.7) 에 1.02배.
// 밤(19~6시 어둠)이면 날개가 돔 곡면을 따라 열리고(10칸) 망원경이 올라와 별똥별을 따라 고개를 돌림 (8칸: 0~3 고개 40°→85° · 4,5 왼쪽 · 6,7 오른쪽)
const OBS = {
  baseW: 56, ax: 256, ay: 420, domeAt: [-5.1, -245.7], domeK: 1.02,
  frames: 10, fw: 512, fh: 460,
  floor: { cx: 256, cy: 307, a: 236, b: 118 }, pivot: [256, 215.4], toppad: 320,
  sheet: { fw: 170, fh: 370, ax: 85, ay: 260, k: 2 / 1.42 },
  next: { 0: [1], 1: [0, 2], 2: [1, 3, 5, 6], 3: [2], 4: [5], 5: [4, 2], 6: [2, 7], 7: [6] },
  idle: [1, 2, 3, 2, 6, 7, 6, 2, 5, 4, 5, 2],
  fade: 0.3, sway: 1.6, // 자세 바뀔 때 스며드는 초 · 천천히 흔들리는 폭(도)
  lamps: [[128, 346], [102, 223], [394, 223]], // 문 옆 등불 · 창 둘 (몸통 그림 px)
};
// 동작마다 망원경이 돔 껍질(반지름 ≈250)을 지나는 높이: 축이 바닥 위 106 에 있으니 껍질까지 거리 t, 화면 위로 t·sin(높이-30°)
OBS.exitUp = [40, 55, 70, 85, 62, 62, 62, 62].map((el) => { const a = (el * Math.PI) / 180, h = 106, t = -h * Math.sin(a) + Math.sqrt((h * Math.sin(a)) ** 2 - h * h + 250 * 250); return t * Math.sin(((el - 30) * Math.PI) / 180); });
const obsStepTo = (from, to) => { // 가장 짧은 길의 다음 칸 (한 칸씩 바꿔 끼워 부드럽게)
  const prev = { [from]: -1 }, q = [from];
  while (q.length) { const n = q.shift(); if (n === to) break; for (const m of OBS.next[n]) if (!(m in prev)) { prev[m] = n; q.push(m); } }
  let n = to; while (prev[n] !== from && prev[n] !== -1) n = prev[n];
  return n;
};
const OBS_CYCLE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('obs') === 'cycle'; // 개발용: 관측소가 5초마다 열렸다 닫힘 (소리 확인)
const STAR_FAST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('stars') === 'fast'; // 개발용: 지나가는 별을 자주
const nightHourNow = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };
const FERRIS = { 'ferris-wheel': { ring: 'ferris-ring', gondola: 'ferris-gondola', still: 'ferris-still', hub: [0, -55.1], d: 74.1, r: 34.3, gw: 13.7, gh: 15.8, n: 8, period: 60 } }; // 곤돌라는 그림 비율보다 1.5배 크게 — 펫이 안 의자에 앉게
// ♨️ 온천 그림(640×461) 기준 자리: 기준점(ax, ay) · 그림 1px = K 논리 px. seats: 펫이 담그는 물 위 자리(물에 닿는 높이) · lamp: 석등 창 · water: 물 표면 타원 [가운데 x, y, 반지름 x, y]
const ONSEN = { K: 98 / 640, ax: 320, ay: 268, seats: [[190, 250], [290, 300], [400, 300], [480, 240], [350, 228]], lamp: [535, 92], water: [330, 262, 205, 95], spout: [[240, 140], [252, 146], [258, 208]] }; // spout: 대나무 관 입구 → 굽는 점 → 물에 닿는 곳 (곡선)
const onsenPt = (x, y, m, [px, py]) => ({ x: x + m * (px - ONSEN.ax) * ONSEN.K, y: y + (py - ONSEN.ay) * ONSEN.K });
// near·path·max: 관람차와 같은 뜻 · p: 한 번 쉴 때 목욕하러 갈 확률 · hop: 뛰어들기(초) · soak: 담그는 시간(초, 이 사이 아무 값) · again: 나온 뒤 다시 가기까지(초) · sink: 앉은 키에서 물에 잠기는 비율
// 🦫 카피바라 업기 (보는 재미만): 쉬던 카피바라가 가끔 근처 작은 동물을 등에 태우고 거닐고, 큰 동물이면 거꾸로 그 등에 올라탐.
// 둘 다 다른 일(사냥·온천·관람차·잠·일꾼 옆…) 없이 쉬고 있을 때만 시작하고, 태운 쪽에 다른 일이 생기면(밤·꾸미기·물어 오기·눈사람) 먼저 내려 줌.
// 탄 동물은 그동안 제 움직임을 멈추고 태운 동물을 따라감. every: 쉬는 카피바라가 평균 몇 초에 한 번 둘러봄 (온천 낮잠이 길어 쉬는 틈이 짧음) · again: 한 번 업고 나서 쉬는 초 · near: 몇 칸 안 · ride: 타는 초 · hop: 오르내리는 초 · go: 다가가는 시간 한도
// seat: 태운 동물 서 있는 그림에서 등 자리 [몸 폭 대비 뒤로, 키 대비 위로] · sit: 탄 동물이 앉는 칸 (없으면 8)
// 탄 동물은 태운 동물 뒤에 그림 — 태운 쪽 머리·목이 앞을 가리고, 탄 쪽 엉덩이는 등털에 살짝 파묻힘.
// front: 등이 낮고 납작하거나(거북이 등딱지) 앞을 보고 서서 등이 안 보이는(판다) 동물은 뒤에 그리면 뒤에 숨은 것처럼 보여서, 탄 쪽을 엉덩이 쪽에 앞으로
const PIGGY = { every: 8, again: 30, near: 3.5, ride: [14, 26], hop: 0.5, go: 8,
  small: new Set(['tit', 'parrot', 'owl', 'hamster', 'hedgehog', 'rabbit-white', 'rabbit-lop', 'cat-orange', 'cat-gray', 'cat-calico', 'cat-black', 'redpanda', 'fox', 'raccoon', 'polarbear']), // 아기 북극곰은 카피바라와 덩치가 비슷해 거꾸로 업히는 쪽이 자연스러움
  big: new Set(['panda', 'alpaca', 'turtle', 'bear']), // 거북이는 작아도 등딱지에 카피바라가 올라타 느릿느릿 가는 게 귀여워서 이쪽 · 아기 곰은 카피바라보다 커서 등에 태움
  seat: { capybara: [0.08, 0.57], panda: [0.24, 0.6], alpaca: [0.12, 0.5], turtle: [0.05, 0.75], bear: [0.16, 0.74] }, sit: { capybara: 9 }, front: new Set(['turtle', 'panda']),
  stand: { bear: 0 } }; // stand: 등에 태우고 멈춰 설 때 칸 (앉기 8 이 똑바로 앉은 자세라 등이 없는 동물) — 등 자리도 이 칸으로 잼
const ONSEN_FAST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('onsen') === 'fast'; // 개발용: 구미호·아기 용이 쉴 때마다 온천으로
const BATH = { near: 12, path: 30, max: 4, p: 0.05, hop: 0.5, soak: [60, 120], again: 240, sink: 0.42 };
// 🎆 불꽃놀이 언덕 그림(560×348) 기준: tubes = 통 입구 4개(빨·파·노·초), lamps = 등롱 2개. show: 밤 쇼 시각 [시작, 끝) · every 초마다 len 초 동안 · 누르면 click 초 동안
const FIREWORKS = { K: 66 / 560, ax: 280, ay: 222, tubes: [[228, 40], [255, 30], [278, 20], [303, 10]], hues: [350, 210, 45, 135, 290, 20, 185, 320], lamps: [[120, 71], [452, 63]], show: [19, 24], every: 150, len: 16, click: 8 };
const fwPt = (x, y, m, [px, py]) => ({ x: x + m * (px - FIREWORKS.ax) * FIREWORKS.K, y: y + (py - FIREWORKS.ay) * FIREWORKS.K });

// 🎆 불꽃 모양: peony 국화(둥글게) · ring 고리 · willow 금빛 버드나무(길게 늘어짐) · double 두 겹(안·밖 다른 색) · crossette 가지 끝에서 다시 작게 펑 · glitter 반짝이 가루
const FW_KINDS = ['peony', 'peony', 'ring', 'willow', 'double', 'crossette', 'glitter'];
function fwBurst(F, sh, kind, k) {
  const add = (n, v0, v1, o = {}) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.12, v = (v0 + Math.random() * (v1 - v0)) * k;
      F.sparks.push({ x: sh.x, y: sh.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.88, life: (o.life || 1.8) + Math.random() * 0.8, max: (o.life || 1.8) + 0.8, hue: Math.random() < 0.12 ? null : (o.hue ?? sh.hue), ...o.p });
    }
  };
  if (kind === 'mini') return add(12, 14, 22, { life: 0.6, p: { r: 0.45, w: 0.4, tail: 0.05 } });
  if (kind === 'ring') { add(70, 84, 92); add(36, 30, 60, { hue: sh.hue2 }); return; }
  if (kind === 'willow') return add(90, 30, 78, { life: 3.2, p: { gold: true, drag: 0.94, g: 24, tail: 0.2, w: 0.45, r: 0.45 } });
  if (kind === 'double') { add(70, 60, 92); add(46, 22, 44, { hue: sh.hue2, life: 1.5 }); return; }
  if (kind === 'crossette') return add(24, 56, 76, { life: 1.3, p: { pop: 0.35, hue2: sh.hue2, w: 0.75, r: 0.8 } });
  if (kind === 'glitter') { add(80, 34, 84); add(60, 20, 70, { life: 2.6, p: { glit: true, gold: true, r: 0.45, w: 0.3, tail: 0.03, drag: 0.95, g: 18 } }); return; }
  add(100, 40, 92); // 국화
}
// 🎡 펫 관람차 타기: 근처(집이 RIDE.near 칸 안, 가는 길 RIDE.path 칸 안) 펫이 낮에 가끔(RIDE.p) 승강장 앞으로 와서 빈 곤돌라가 맨 아래 올 때 폴짝 올라타
// 한 바퀴(period 초) 돌고 내려옴. eve: 밤이 된 뒤에도 이 시각까지는 집 앞에서 자다가 가끔 깨서 타러 감 (밤 곤돌라엔 등불). max: 타러 가는·기다리는·타는 펫을 합쳐 이만큼까지 (꽉 차면 다른 데로 산책). 기다리는 자리는 한 마리씩. hop: 타고 내릴 때 뛰는 시간(초) · again: 내린 뒤 다시 타기까지(초)
// 곤돌라 그림(160×185) 기준 자리: 펫은 안쪽 나무 벽 앞 의자(bench y)에 발을 두고 앉고, 그 앞을 초록 앞판(윗선 rim: 옆 y 129, 가운데 문 위 y 135)이 가림.
// win: 펫이 보이는 창 [바깥 기둥 바깥 x0, x1, 지붕 아래 y0] (펫은 뒤 기둥보다 앞). 펫은 앉은 그림(8번 칸)에서 실제로 칠해진 폭의 가운데를 곤돌라 가운데에 맞춤.
// 크기는 줄이지 않음: 키가 의자~지붕 사이보다 큰 펫(판다·알파카·사슴 등)은 그만큼 더 깊이 앉아 하체가 앞판 뒤(곤돌라 바닥 아래는 잘림)로 더 숨음
// 🧭 끼임: 걷는 중인데 t 초 동안 d 칸도 못 벗어나면 낀 것 → 칸 길(최대 path 칸)을 다시 찾아 돌아가고, 두 번째로 끼거나 길이 없으면 집 앞으로
const STUCK = { t: 4, d: 0.4, path: 60 };
const RIDE = { near: 12, path: 30, max: 4, eve: [19, 21.5], p: 0.06, hop: 0.45, again: 180, bench: 150, rim: [129, 135], door: [80, 22, 30], win: [12, 150, 72] };
const GONDOLA_HUES = [0, 190, 260, 50]; // 민트(원본)·분홍·노랑·하늘 — 연두빛 지붕·몸통만 색을 돌림
const SAILS = { windmill: { rotor: 'windmill-rotor', back: 'windmill-axle', still: 'windmill-still', src: 480, hx: 143, hy: 239.6, m: [0.707 * 1.15, 0.354 * 1.15, 0, 0.866 * 1.15], size: 1, period: 10, shadow: [26, 14] } };
// 장식이 차지하는 칸 수(n×n): 서버 DECOR 의 foot (setState 에서 채움). 뒤쪽 모서리 (i, j) 부터
let FOOT = {};
export const footOf = (id) => FOOT[id] || 1;
// 꾸미기: 장식을 이만큼 꾹 누르고 있으면 집어 듦 (그보다 먼저 끌면 화면 이동)
const HOLD_PICK_MS = 350;
const TAG_GROUP = 3; // 🧑‍🌾 이름표가 이만큼 이상 겹치면 '누구 외 n명' 하나로
const TAG_KEEP = 8, TAG_HOLD = 0.8; // 묶인 무리는 이만큼(px) 떨어질 때까지 · 풀린 뒤에도 이만큼(초) 그대로
const HOLD_PAINT_MS = 200; // 붓: 이만큼 꾹 누른 뒤 끌어야 칠함 (바로 끌면 화면 이동, 그냥 클릭은 한 칸)
// 요정 동작 시트: 4열×3줄 (1줄 날기, 2줄 물뿌리개, 3줄 비료 주머니), 오른쪽을 봄. 그림 한가운데가 몸 중심
// spout: 물뿌리개 주둥이 / 주머니 손 위치(칸 안 px). alt: 땅 위로 떠 있는 높이, speed: 나는 속도(월드/초)
// c0: 시트의 첫 칸(0·4·8번)만 몸이 오른쪽으로 치우쳐 그려져 있어, 그릴 때 그만큼 왼쪽으로 당김 (날갯짓 때 움찔대지 않게)
const FAIRY = { cw: 104, ch: 120, c0: 6, s: 11 / 120, water: [100, 93], fert: [76, 88], alt: 12, speed: 34, work: 2.6 };
// 여왕 요정: 같은 배치 (3줄은 지팡이로 축복), 조금 더 큼. 날기 줄은 다리를 늘어뜨린 자세라 맴돌 때도 날갯짓을 보여 줌
const FAIRY_QUEEN = { cw: 113, ch: 120, c0: 6.4, s: 12.5 / 120, water: [103, 95], fert: [105, 55], bless: [105, 55], alt: 13, speed: 30, work: 3.4 };
const fairyDim = (F) => (F.queen ? FAIRY_QUEEN : FAIRY);
// 여왕 요정의 집 창문 자리 (fairy-house.webp 그림 px, 320 폭 그림을 38 폭으로)
const QUEEN_HOUSE = { img: 320, w: 38, ax: 165, ay: 335, windows: [[100, 110], [226, 110], [225, 232], [104, 244]] };
// 색상(0~360) → 'r,g,b' (밝은 파스텔: 채도 0.7, 명도 0.75)
function hslRgb(h) {
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (0.75 - 0.25 * 0.7 * 4 * Math.max(-1, Math.min(k - 3, 9 - k, 1)) / 4)); };
  return `${f(0)},${f(8)},${f(4)}`;
}
// 🎁 0.10.0 새것 구경 칸 (drawShowcase): 작은 꾸미기라 크게 · 정자는 해 질 녘 하늘
// 🌰 군밤 기계 그림(448px) 기준 자리: 기준점(ax, ay) · K 그림 1px = 논리 px · hub 그림 속 축 머리(받침 기둥 위 둥근 꼭지) — 바퀴가 이 점을 중심으로 돎
// ell 원통 축(몸통 윤곽 기울기 ≈ 0.44, 게임 아이소 0.5)에 수직인 원(반지름 1)의 모양: 가로축 → (ell[0], ell[1]), 세로축 → (0, ell[2]) 그림 px
//   (그림의 원판은 몸통보다 정면을 보게 그려져 있어 원판 모양이 아니라 몸통 축에 맞춤) · ws 바퀴 크기 · wr 바퀴 그림 반지름
// steam 원통 위 김 · fire 화구 불빛 · holes 불통 아래 공기구멍(밤에 숯불빛이 새어 나옴) · pop 군밤이 튀어 오르는 곳 · spin 바퀴가 도는 빠르기(라디안/초)
const BRAZIER = { K: 45 / 448, ax: 256, ay: 372, hub: [375, 206], ell: [61.9, -31, 75.8], ws: 0.86, wr: 114, crankTilt: 0.08, steam: [250, 50], fire: [145, 315], holes: [[192, 363], [210, 372], [230, 382], [250, 392], [269, 402], [319, 402], [338, 393], [356, 383], [375, 374], [392, 365], [411, 355]], pop: [240, 60], spin: 1.6 };
// 🎣 얼음 낚시터 (그림 448px → 폭 46, 2×2 — 바닥 판 없이 땅에 뚫은 얼음 구멍·통나무 의자·양동이·Y자 받침만): hole 물구멍 가운데 · holeR 구멍 반지름(물결이 이 안에서만) · waterY 줄이 물에 닿는 높이
// rod 받침에 걸친 낚싯대 [손잡이 끝(얼음 위), 끝(구멍 위)] — Y자 갈래(303, 148)에 걸침 · held 의자에 앉은 일꾼이 들 때 [손(좌석 점 + LANTERN_HAND 'right' 를 앉은 높이로), 끝]
// bucket 양동이 입구 (낚은 물고기가 떨어지는 곳). 낚싯대는 그림 없이 코드로 그림 (drawFishing)
const FISHING = { K: 46 / 448, ax: 224, ay: 118, hole: [224, 127], holeR: [50, 18], waterY: 128, rod: [[330, 177], [262, 104]], held: [[133, 62], [209, 76]], bucket: [353, 26] };
// 🌊 물레방아 (방앗간 그림 450px → 폭 72.46): hub 축 머리 끝(바퀴 가운데, 그림 px) · R 바퀴 반지름(세로 논리 px, 물받이 날개 끝까지)
// 바퀴는 블렌더로 만든 3D 바퀴를 게임 시점(위 30°, 앞 오른쪽 벽 쪽을 봄)으로 찍은 48장 (겨울에 천천히 돌아도 끊겨 보이지 않게 · tools 밖 스크립트 — 바퀴살 8개라 45° 한 바퀴분):
//   칸 cell px · 한 칸이 화면에서 size 논리 px (가운데가 축) · u 벽 방향(땅에 닿는 선 기울기) · h 축 머리가 땅에서 떠 있는 높이 (바퀴 앞이 물이 아니면 그 아래는 안 그림)
//   spin 도는 빠르기(라디안/초) · winter 겨울엔 이만큼 느리게
const WHEEL = { K: 72.46 / 450, ax: 224.75, ay: 342, hub: [369, 340.5], R: 16, cell: 192, frames: 48, cols: 8, size: 48.5, u: [1, -0.5], h: 12, spin: 0.7, winter: 0.35 };
const fishPt = (x, y, m, p) => ({ x: x + m * (p[0] - FISHING.ax) * FISHING.K, y: y + (p[1] - FISHING.ay) * FISHING.K });
// 일꾼이 들고 낚을 때: 휙 들어 올림(0~0.3초) → 줄 끝에 물고기가 대롱대롱(~FISH_HANG) → 양동이로 던져 넣고 대를 내림. env: 들어 올린 정도 0~1
const FISH_HANG = 1.2, FISH_LIFT = -0.85, FISH_LEAN = -0.15; // 대를 드는 각도 · 몸을 뒤로 젖히는 각도 (그림 그대로일 때, 라디안)
const fishEnv = (s) => (s < 0 ? 0 : s < 0.3 ? 1 - (1 - s / 0.3) ** 2 : s < FISH_HANG + 0.05 ? 1 : s < FISH_HANG + 0.5 ? 1 - (s - FISH_HANG - 0.05) / 0.45 : 0);
const FISH_CALL_SIT = 60; // 🎣 얼음 낚시터 의자에 앉은 일꾼이 낚시하는 시간(초) — 불러온 일꾼도, 쉬다가 스스로 앉은 일꾼도
const FISH_BITE = 2.4; // 입질 길이(초): 앞 55% 는 톡톡 건드림, 뒤는 쭉 당김 — 끝나면 낚임
const brazierPt = (x, y, m, p) => ({ x: x + m * (p[0] - BRAZIER.ax) * BRAZIER.K, y: y + (p[1] - BRAZIER.ay) * BRAZIER.K });
const MINI_SHOW = { 'sun-prism': { k: 7, fy: 0.8, sky: ['#bfe3ff', '#f1f9ff'] }, 'cloud-machine': { k: 6.4, fy: 0.84, sky: ['#cfe6ff', '#f4f9ff'] }, 'bubble-machine': { k: 6.2, fy: 0.8, sky: ['#c9ecff', '#f4fbff'] },
  'lantern-pavilion': { k: 4.3, fy: 0.84, sky: ['#ffcf9a', '#fff1dc'] }, 'turtle-house': { k: 6.4, fy: 0.56, sky: ['#d4f0d0', '#f6fff2'] }, easel: { k: 6.6, fy: 0.9, sky: ['#ffe2c4', '#fff6ec'] },
  // ❄️ 겨울 특선 (떠돌이 상인이 겨울에만)
  'snow-tree': { k: 4.2, fy: 0.93, sky: ['#cfdcec', '#f3f7fb'], winter: true }, 'chestnut-brazier': { k: 5.6, fy: 0.8, sky: ['#d6e0ec', '#f5f8fb'], winter: true }, 'ice-fishing': { k: 5.6, fy: 0.66, sky: ['#cfe0f0', '#f4f8fc'], winter: true } };
// 🎁 0.12.0 새 기능 구경: 꾸미기 하나가 아니라 기능 하나를 짧은 장면으로 (n: 땅 크기, c: 화면 가운데 칸, tile: 바닥 고르기, need: 먼저 불러와야 할 그림)
// 개척지 = 안개 속 팻말 공사 → 안개가 걷히며 호숫가·해바라기 / 목장 자리 = 꽉 낀 목장 💢 → 한 번에 풀기로 꽃밭 옆 🌿 / 돌보기 = 일꾼이 닭장·목장에 하트 💚 / 펫 = 목록 → 펫 보기로 따라감
const FEAT_SHOW = {
  'f-frontier': { n: 4, c: [1.6, 1.4], k: 3.2, fy: 0.6, sky: ['#cfe8ff', '#f3faff'], need: 'sunflower-bed', tile: (i, j) => (i + j < 2 && i - j < 0 ? 'water' : null) },
  'f-pens': { n: 5, c: [1.8, 3.2], k: 2.9, fy: 0.62, sky: ['#d9f0cf', '#f6fff0'], need: 'cow-pen' },
  'f-care': { n: 4, c: [1.8, 2.4], k: 3.5, fy: 0.7, sky: ['#ffe9c9', '#fff8ec'], need: 'chicken-coop' },
  'f-pets': { n: 3, c: [1.6, 2.4], k: 3.6, fy: 0.6, sky: ['#ffe1ea', '#fff6f8'], need: 'cat-tower', cam: true },
  'f-group': { n: 5, c: [2.4, 2.4], k: 3.3, fy: 0.68, sky: ['#dcefff', '#f6fbff'], need: 'bench' }, // 🔲 Shift+끌기 상자 → 함께 들기(빨강→초록) → 놓기 → Ctrl+Z
  'f-search': { n: 4, c: [2, 1.6], k: 3.1, fy: 0.46, sky: ['#f3e6ff', '#fcf8ff'], need: 'cat-tower-calico' }, // 🔍 돋보기 → '고양이' → 고양이 집만 → 맵으로 끌어다 놓기
  // 0.13.0
  'f-mastery': { n: 3, c: [1.5, 1.5], k: 3.6, fy: 0.66, sky: ['#fff1c6', '#fffaf0'], need: 'crop-corn-4', tile: (i, j) => (i >= 0 && j >= 0 && i < 3 && j < 3 ? 'soil' : null) }, // ⭐ 옥수수 아홉 칸을 차례로 거두며 횟수가 오르다 2만 번에 별 셋째 칸이 채워짐
  'f-seedlab': { n: 4, c: [2, 2], k: 3.9, fy: 0.72, sky: ['#dff3e4', '#f6fff8'], need: 'seed-lab' }, // 🧬 연구소 위로 씨앗 절약·품종 개량이 번갈아 한 단계씩
  'f-master': { n: 5, c: [2.4, 2.1], k: 2.9, fy: 0.64, sky: ['#ffe3ec', '#fff7fa'], need: 'tomato-catapult-f1' }, // 👑 명인 전용 꾸미기: 수박 미끄럼틀(일꾼이 타고 풍덩) · 투석기(던지고 다시 담기) · 당근 로켓(김)
  'f-golden': { n: 3, c: [1.5, 1.5], k: 4.6, fy: 0.62, sky: ['#fff4c2', '#fffbea'], need: 'crop-golden-4', tile: (i, j) => (i >= 0 && i < 3 && j === 1 ? 'soil' : null) }, // 🌟 황금열매 세 칸을 차례로 거두면 ☀️·💧·🧪 가 하나씩
};
const PRISM_FLOAT_Y = -12, PRISM_REST_Y = 10; // 🔆 프리즘 가운데 높이 (받침 그림 300px 기준): 일할 땐 요람 위에 떠 있고, 쉴 땐 요람에 내려앉음
const BIG_BAND = 64; // 여러 칸 장식을 모아 두는 세로 띠의 폭 (화면 px)
const centerOf = (d) => { const n = footOf(d.id); return { i: d.i + n / 2, j: d.j + n / 2 }; };
const footTiles = (d) => { const n = footOf(d.id), out = []; for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) out.push([d.i + a, d.j + c]); return out; };
const inFoot = (d, i, j) => { const n = footOf(d.id); return i >= d.i && i < d.i + n && j >= d.j && j < d.j + n; };
// pass: 통로 장식(아치)은 일꾼에겐 뚫린 칸(방향은 archAt 로 따로 검사), 동물에겐 막힌 칸
const decorBlockSet = (decor, pass = true) => new Set((decor || []).filter((d) => !WALKABLE_DECOR.has(d.id) && !(pass && (PASS_UNDER.has(d.id) || WALK_UNDER.has(d.id)))).flatMap((d) => footTiles(d).map(([a, c]) => `${a},${c}`)));
// 🧪 물비료 탱크: 스프링클러 기준점에서 (x, y) 만큼 오른쪽 앞
const SPR_TANK = [9.5, 3];
// 일꾼이 밟고 지나가도 되는 장식 (나머지 장식 칸은 돌아감)
// 바닥에 깔리는 납작한 장식: 일꾼이 밟고 지나가고, 서 있는 것(사람·나무·건물)보다 항상 아래에 그린다
const WALKABLE_DECOR = new Set(['stepping-stones', 'picnic', 'sprinkler']);
// 밑으로 지나다니는 장식: 길 위에도 세울 수 있고, 일꾼·동물이 통과함 (그림은 보통 깊이 정렬)
export const PASS_UNDER = new Set(['rose-arch']);
// 기둥만 선 열린 장식: 일꾼이 어느 쪽으로든 밑을 지나감 (아치와 달리 방향 제한·길 위 세우기 없음 · 동물은 돌아감)
const WALK_UNDER = new Set(['flower-pergola']);
// 쉬는 일꾼이 와서 쉬는 장식인가: 'lie' 누워 낮잠(해먹) · 'sit' 앉음 · null (🎁 다음 레벨 창 설명에 씀)
export const decorRest = (id) => (SEATS[id] ? (SEATS[id].some((q) => q.lie) ? 'lie' : 'sit') : null);
// 눌러서 상태 카드를 여는 생산 건물
// 🎈 열기구: seat 발판 가운데(정류장 그림 px) · period 한 주기(초) 중 마지막 trip 초 동안 비행 · h 높이 · r 도는 반지름(칸)
// 정류장 앞 기둥·깃발 줄은 balloon-port-front 그림으로 열기구 다음에 한 번 더 그려 기둥 사이에 들어간 듯이
// 나는 길: 정류장을 가운데로 좌우로 크게 8자를 그림 (r 칸만큼 옆으로, 그 절반만큼 앞뒤로)
// 초당 그리는 장수 (start 의 그리기 반복)
//   focus: 농장 창을 만지는 동안(마우스·키·휠, 그 뒤 idleMs 까지)과 화면이 움직이는 동안(끌기·확대·따라가기·꾸미기)
//   idle: 농장 창을 띄워 놓고 보기만 할 때 — 느린 움직임뿐이라 30장이면 충분. 한 장 그리는 일이 많아(그림 400여 장) 60장이면 팬이 돎
//   blur: 다른 창을 쓰는 동안
const FPS = { focus: 60, idle: 30, blur: 30, idleMs: 2500 };
// ❄️ 얼음 위: 미끄러지는 빠르기(칸/초, 걷기 1.6) · 미끄러지는 동안 1초에 넘어질 확률 · 넘어졌다 일어나는 시간(초) · 동물 빠르기 배율
const ICE_GLIDE = 2.4, SLIP_RATE = 0.06, SLIP_FALL_S = 1.35, ICE_PET = 1.4;
// 시험: 주소에 ?fps=30 처럼 붙이면 포커스와 상관없이 그 장수로 (두 창을 나란히 띄워 움직임 비교)
const FPS_TEST = ((n) => (n > 0 ? Math.min(240, n) : 0))(Number(new URLSearchParams(globalThis.location?.search || '').get('fps')) || 0);
const BALLOON = { seat: [214, 140], period: 240, trip: 200, h: 75, r: 21, rise: 11.4, stops: 10 }; // rise: 떠오르기·내려앉기(초), stops: 비행길에 들르는 곳 수
// 🎥 열기구 타고 구경하기 경치: 떠오르면 화면이 넓게 물러나 농장을 내려다보고, 이 장식들 위를 지날 때 이름이 위쪽에 잠깐 뜸 (한 번 비행에 하나씩 한 번)
// ⛏️ 발굴지 그림 위 자리 (그림 px · 돌 테두리 폭 bw 가 칸 폭 w): 앵커 · 진열대 받침 6개(유물 k 번째) · 조각이 나오는 구덩이 바닥 · 흙이 튀는 곳
// 🏡 온실: 가이드(2:1 격자)대로 그린 그림 — 바닥 3.6×3.6 칸, 처마 34·용마루 70(가이드 바닥 위), 받침이 그 아래로 5.8 내려옴
// 좌표는 화면 px(줌 1), 기준점 = 받침 앞 아래 모서리. 앞 왼쪽 벽 = 왼 모서리 → 앞 모서리. di: 문간이 울타리 문(앞 왼쪽 1~2칸) 앞에 오도록 i 쪽으로 당김
const GLASS = { strip: 4, fp: 3.6, di: -0.15,
  door: { a: 0.35, b: 0.52, h: 30.8 }, // 🚪 문간: 앞 왼쪽 벽의 비율 · 높이. 문짝(greenhouse-door)은 경첩을 축으로 안쪽으로 열림
  hull: [[-57.6, -28.8], [-57.6, -70], [-28.8, -92], [28.8, -121], [57.6, -70], [57.6, -28.8], [0, 0]],
  roof: [[-28.8, -90.2], [28.8, -119], [57.6, -68.6], [0, -39.8]],
  front: [[-63, -29], [0, 3], [63, -29], [63, -71], [30, -140], [-28.8, -110], [-63, -71]] }; // 앞겹: 앞벽 두 면 + 앞 박공 + 앞 지붕면 (받침·처마·꼭대기 장식 여유)
const DIG = { w: 160, bw: 1024, ax: 517, ay: 890.5, // bulbs: 석상 손에서 깃대로 늘어진 전구 줄 (밤에 불이 들어옴)
  tent: [[367, 888], [300, 873]], // 천막: 안쪽 입구 · 천 가운데 (밤에 등불이 비침)
  // 흙 바구니: 그림 속 목재 크레인 가로대에서 줄이 내려가는 점 · 바구니 그림(매단 점 기준) · 매단 점이 가는 바닥/들어 올린 자리/쏟는 자리 · 흙더미 · 구덩이 앞 테두리(이 선 아래는 가림) · 한 번 오가는 초
  pail: { rope: [576, 793], pailBox: [-40, -6.8, 80, 80], low: [556, 985], high: [556, 858], dump: [536, 860], pile: [498, 926], rim: [[380, 990], [543, 1043], [680, 985]], every: 8 },
  bulbs: [[513, 489], [529, 515], [548, 543], [567, 565], [585, 580], [610, 598], [636, 611], [663, 615], [688, 613], [708, 606], [706, 585], [682, 565], [662, 541], [644, 516]], relic: 26, shelf: [[702, 897], [740, 912], [702, 927], [740, 941], [702, 956], [740, 970]], spots: [[450, 915], [620, 1064], [840, 915]], hole: [525, 1008] };
const SIGHTS = { 'world-tree': '🌳', observatory: '🔭', 'dig-site': '⛏️', lighthouse: '🗼', 'ferris-wheel': '🎡', onsen: '♨️', 'fireworks-hill': '🎆', 'goddess-statue': '⛲', windmill: '🌾', fountain: '⛲', 'wishing-well': '🪣', 'fairy-house-queen': '🧚', 'crystal-garden': '💎', 'dew-spring': '💧', 'cow-pen': '🐄', bakery: '🥐', 'jam-workshop': '🍓', 'cheese-workshop': '🧀', pond: '🪷' };
const RIDE_Z = { near: 2.2, far: 1.15, train: 1.9 }; // 뜰 때·내릴 때 / 높이 떠서 둘러볼 때 / 🚝 열차
// 🌑 바닥 판이 있어 땅에서 떠 보이는 장식: 발자국 밑에 옅은 그림자를 깔아 앉힘 (값 = 가운데 짙기). 필터 대신 그라데이션 (가볍게)
const GROUND_SHADOW = { 'lantern-pavilion': 0.42, 'blueberry-ufo': 0.3 }; // 🫐 우주선: 둥실 떠도 그림자는 땅에
// 👑 명인 전용 꾸미기 움직임 자리 (그림 px · IMG 의 ax·ay 기준, 화면 배율 w / W)
// 🥕 로켓 꽁무니 김 · 🌽 팝콘이 톡톡 · 🍓 하트 간판에서 하트 · 🎃 마차 등불(밤) · 🫐 창문 보랏빛(밤)·가끔 둥실 · 🍉 미끄럼틀 끝 물보라
const MFX = {
  'carrot-rocket': { W: 352, ax: 172, ay: 395, w: 35, steam: [232, 168] }, // 김: 이파리 사이 분사구
  'popcorn-cart': { W: 280, ax: 140, ay: 348, w: 26, pop: [150, 72] },
  'strawberry-milk-stand': { W: 420, ax: 210, ay: 399, w: 58, heart: [248, 296] },
  'pumpkin-carriage': { W: 420, ax: 210, ay: 306, w: 60, lamp: [45, 182] },
  'blueberry-ufo': { W: 400, ax: 200, ay: 346, w: 56, wins: [[200, 270], [132, 261], [265, 261], [80, 245], [316, 245], [48, 209], [352, 210]] },
  'watermelon-slide': { W: 420, ax: 210, ay: 289, w: 62, splash: [300, 290] },
  ...MFX_LATE, // 🍇 트램펄린 · 🍍 훌라 무대 (SEATS 가 먼저 씀)
};
// 🦢 백조 보트 좌석 (보트 그림 px): p 엉덩이 자리 · over 탄 일꾼 위에 다시 그리는 앞쪽 몸통 (좌석 아래 뱃전)
// 🦢 탄 일꾼의 엉덩이 자리 (보트 그림 px · 3D 모델의 좌석 점)
const SWAN_SEAT = { 'swan-boat-front': [203, 177.1], 'swan-boat-back': [131, 292] }; // 3D 모델의 좌석 점 · 뒷모습은 등받이가 일꾼보다 앞 → -over 에 등받이·양 날개
// 🍅 투석기 (동작 그림 422px 기준): 던질 때 바가지 자리(3번 그림) · 한 바퀴 길이는 장식마다 11~15초
// crate: 옆 토마토 상자 위 · fill: 담긴 토마토가 놓이는 자리(그림 px) = 가득 찬 그림(f1)의 토마토 열 알 자리, 바닥부터 차례로 → 다 담기면 f1 로 그대로 이어짐
const CATAPULT = { cup: [183, 45], crate: [330, 300], fill: [[325, 93], [305, 88], [348, 85], [325, 73], [303, 72], [362, 68], [340, 57], [317, 50], [363, 52], [343, 40]], hop0: 3.0, hopGap: 0.16, hopDur: 0.42 };
// 🥕 당근 로켓 뽑아 발사 (그림 352px 기준): knot 이파리 밑동 밧줄 매듭 · soil 흙에 박힌 자리(흔들릴 때 축) · mid 몸 가운데(뒤집힐 때 축)
// leaf 이파리 쪽 끝(김이 나오는 곳) · hole 흙더미 구멍 · T 불려 온 일꾼이 자리에 선 때부터 초: 줄 잡기 → 뽑힘 → 하늘로 → 사라짐 → 떨어짐 → 꽂힘 → 끝
// hand 당기는 일꾼 그림의 주먹 자리 (발 기준 논리 px, 오른쪽을 볼 때 · 영차 두 장)
const ROCKET_REST_CHANCE = 0.1; // 쉬러 갈 곳을 고를 때 불러야 가는 자리(당근 로켓·호박 마차)가 후보에 드는 확률 (자주 떠나면 평소 모습을 보기 어려워서)
// 🎃 호박 마차 드레스룸 (일꾼이 문 앞 발판에 선 때부터 초): board 올라탐 · shake 안에서 갈아입느라 들썩이기 시작 · poof 반짝이 연기 펑!
// out 파티룩으로 내림(자리 in 이 끝나는 때 = board + 3.4) · settle 흔들림 끝 · PARTY_WORKER 내 일꾼이 파티룩을 입고 있는 시간(초, 손님은 돌아갈 때까지)
const CARRIAGE = { T: { board: 0.6, shake: 1.0, poof: 3.3, out: 4.0, settle: 4.8 } };
const PARTY_WORKER = 600;
// 🍿 팝콘 한 솥 (일꾼이 손잡이 앞에 선 때부터 초): crank 손잡이를 돌리기 시작 · boom 펑! 와르르 넘침 · end 끝 · feast 땅에 흩어진 팝콘이 남아 있는 시간
// pot 솥 자리(그림 px) · n 쏟아지는 알 수 · R 흩어지는 넓이(칸)
// 🍿 팝콘 먹을 때 고개를 숙이는 칸 (그 동물 시트에 있는 칸만): 고양이 잡기·노리기 · 사슴 풀 뜯기 · 고슴도치 킁킁 · 토끼 오물오물. 없으면 앉아서 콕콕 끄덕
const EAT_F = { cat: [14, 15], deer: [12, 13], hedgehog: [12, 13], rabbit: [16, 17] };
const POPCORN = { T: { crank: 0.6, boom: 4.6, end: 5.4 }, feast: 14, pot: [165, 190], n: 46, R: 1.6 };
// 🍅 과녁 맞히기 (일꾼이 과녁 자리에 선 때부터 초): up 과녁이 섬 · shots 첫 던지기, gap 간격(바가지가 다시 다 찰 만큼), 세 번 · down 과녁을 걷음
// board 과녁 발 자리 (투석기 기준점에서 논리 px, 오른쪽 보는 투석기 기준 — 평소 토마토가 떨어지는 자리 가운데) · disc 과녁판 가운데 높이
// miss 셋째 전까지 빗나가는 자리 (과녁 발 기준): 짧게 · 옆으로
const TARGET = { T: { up: [0.3, 0.8], shots: 2.0, gap: 5.2, down: [18.6, 19.1], end: 19.9 }, board: [-63, 35], disc: 9.5, miss: [[13, -6], [-9, 12]] };
// 🫐 우주선 태우기 (일꾼이 우주선 앞에 선 때부터 초): rise 떠오름 · glide 일꾼 위로 · beamOn 빛줄기 · up 빨려 올라감 · beamOff · loop 하늘 한 바퀴 끝
// beam2 다시 빛줄기 · down 내려놓음 · beamOff2 · back 제자리 위 · land 내려앉음 · L 떠 있는 높이(논리 px) · hover 일꾼 머리 위까지 앞으로 나오는 거리 · belly 배 밑 높이
const UFO_RIDE = { L: 54, hover: 19.2, belly: -1.6, T: { rise: 1.4, glide: 2.4, beamOn: 2.8, up: 4.3, beamOff: 4.7, loop: 12.7, beam2: 13.1, down: 14.6, beamOff2: 15.0, back: 16.0, land: 17.4 } };
const ROCKET = { W: 352, w: 35, ax: 172, ay: 395, knot: [245, 222], soil: [145, 390], mid: [175, 262], leaf: [222, 165], hole: [150, 372],
  T: { grab: 0.7, pop: 3.7, up: 4.3, gone: 5.6, back: 8.2, land: 8.9, end: 9.6 }, hand: [[9.19, -5.54], [8.82, -6.46]] }; // hand: 뽑기 그림 0·1 의 앞으로 뻗은 주먹 (블렌더 모델 팔 뼈 끝)
CATAPULT.full = CATAPULT.hop0 + CATAPULT.hopGap * (CATAPULT.fill.length - 1) + CATAPULT.hopDur + 0.1; // 마지막 알이 담기면 가득 찬 그림으로
const mfxPt = (F, x, y, m, [px, py]) => ({ x: x + m * (px - F.ax) * (F.w / F.W), y: y + (py - F.ay) * (F.w / F.W) });
const WORKSHOP_IDS = new Set(['dig-site', 'heart-tree', 'jam-workshop', 'cheese-workshop', 'bakery', 'cow-pen', 'chicken-coop', 'goddess-statue', 'name-sign', 'mailbox', 'golden-coop', 'observatory', 'seed-lab', 'errand-center']); // 누르면 카드·창 (우체통: 방명록, 황금 닭장: 황금알 줍기, 관측소: 별자리 도감)
// 🥚 황금알: 서버가 정한 노린 자리(닭장 가운데 + at)에서 가장 가까운 빈 땅 칸 (닭장에서 GOLDEN_EGG_RANGE 칸 안. 서버 game.js 와 같은 값)
const GOLDEN_EGG_RANGE = 12;
// 통로 장식은 한쪽 방향으로만 지나감: 그림 그대로면 i 축(오른쪽 아래 ↔ 왼쪽 위), 뒤집으면 j 축. 옆은 벽·기둥이라 못 지나감
const passAxis = (flip) => (flip ? 'j' : 'i');
const archMap = (decor) => new Map((decor || []).filter((d) => PASS_UNDER.has(d.id)).map((d) => [`${d.i},${d.j}`, passAxis(d.flip)]));
// 통로 장식 그림 나누기 (원본 px): far = 앞쪽 입구로 들여다보이는 안쪽 먼 벽. 나머지(가까운 벽·입구 틀·지붕)는 앞층
// depth = 칸 가운데에서 입구 면까지 거리(칸): 안에 들어온 일꾼은 먼 벽보다 앞, 가까운 벽·입구 틀보다 뒤
const ARCH_SPLIT = {
  'rose-arch': { far: [[161, 108], [178, 96], [210, 88], [249, 86], [250, 262], [161, 224]], depth: 0.37 },
  // 꽃 덩굴 그늘막: 뒤 기둥이 보이는 픽셀만 먼 층 (mask 그림의 알파 · 같은 캔버스) · 나머지는 앞 모서리 깊이 → 밑을 지나는 일꾼이 그 사이에
  // sides: 지붕 아래로 보이는 양옆 기둥(원본 px: y 아래 · x 가 l 왼쪽·r 오른쪽)은 제 꼭짓점 깊이 → 옆 칸 장식(분수 등)이 기둥 앞을 가림
  'flower-pergola': { mask: '/assets/props/flower-pergola-back.webp', depth: 1.9, sides: { y: 380, l: 150, r: 450 } },
};

// 일꾼 모자 색: [밀짚 바탕, 밝은 면, 어두운 면, 가장 어두운 면, 띠, 띠 그림자]. 0번 = 원래 밀짚모자
const HAT_SRC = ['#e9c46a', '#f8e0a0', '#c4973f', '#9c7330', '#d9473a', '#a83228'];
const HATS = [
  HAT_SRC,
  ['#6fa8dc', '#a9cdf0', '#4a7fb5', '#355e8a', '#f2d14b', '#c9a92a'], // 하늘
  ['#7cc47a', '#b5e3a8', '#4f9a52', '#3a7440', '#f08a8a', '#c45f5f'], // 풀잎
  ['#f2a0c0', '#f9cfe0', '#cf7398', '#a85676', '#ffffff', '#d8d0d8'], // 분홍
  ['#a68be0', '#cbb8f2', '#7c62b8', '#5d4890', '#f7d64a', '#c9a92a'], // 보라
  ['#f4f0e6', '#ffffff', '#cfc6b4', '#a89e8a', '#3f7fd0', '#2c5c9c'], // 흰색
  ['#4a4250', '#6e6478', '#2f2a35', '#1e1a22', '#e0412f', '#a83228'], // 검정
  ['#e0574a', '#f29a8e', '#b53b32', '#8a2a24', '#2f2a35', '#1e1a22'], // 빨강
  // 🚶 손님 모자 (WORKER_HATS 뒤 — 일꾼은 안 씀)
  ['#8a5a3c', '#b07e5a', '#6a4229', '#4d2f1d', '#e8c25a', '#b8952e'], // 갈색 펠트
  ['#3fa79a', '#7fd0c4', '#2c7f75', '#1f5e57', '#ffffff', '#cfd8d6'], // 청록
  ['#f09a3e', '#f7c27f', '#c9762a', '#9c5a1f', '#3a6fb0', '#2a5080'], // 주황
  ['#3c4f8a', '#6a7fbf', '#2a3a6a', '#1c284c', '#f2d14b', '#c9a92a'], // 남색
];
const WORKER_HATS = 8; // 일꾼 모자는 앞 8색, 그 뒤는 손님 모자
const GUEST_MAX = 4; // 화면에 한 번에 보이는 손님 수
const guestGate = () => frontOf(STALL, 0.5, 1.6); // 🚶 손님이 나타나고 사라지는 곳 (판매대 앞 길)

// 창문 유리를 불 켠 색으로 칠한 조각들: 불빛 자리(이미지 px, 창 아래 화분쯤) 위쪽 상자에서 어두운 푸른 회색 유리만 골라 노랗게.
// 반환 [{ c, x, y } | null] (x·y·크기는 건물 캔버스 px). 유리가 안 보이는 자리(문 등불)는 null
function windowPanes(src, glows, f, lamps = []) {
  const cx = src.getContext('2d', { willReadFrequently: true });
  return glows.map(([gx, gy], k) => {
    if (lamps.includes(k)) return null;
    const x0 = Math.max(0, Math.floor((gx - 26) * f)), y0 = Math.max(0, Math.floor((gy - 50) * f));
    const x1 = Math.min(src.width, Math.ceil((gx + 26) * f)), y1 = Math.min(src.height, Math.ceil((gy + 4) * f));
    if (x1 - x0 < 2 || y1 - y0 < 2) return null;
    const im = cx.getImageData(x0, y0, x1 - x0, y1 - y0), d = im.data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], l = r * 0.3 + g * 0.59 + b * 0.11;
      const glass = d[i + 3] > 200 && l > 26 && l < 105 && b >= r - 4 && b > g - 8 && Math.max(r, g, b) - Math.min(r, g, b) < 42;
      if (!glass) { d[i + 3] = 0; continue; }
      const v = Math.min(1, l / 90);
      d[i] = 255; d[i + 1] = 196 + 50 * v; d[i + 2] = 96 + 90 * v; d[i + 3] = 235; n++;
    }
    if (n < 8 * f * f) return null;
    const c = document.createElement('canvas');
    c.width = x1 - x0; c.height = y1 - y0;
    c.getContext('2d').putImageData(im, 0, 0);
    return { c, x: x0, y: y0 };
  });
}

async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// ☁️ 구름 그림자 모양: 가운데 큰 덩이 + 양옆으로 작아지는 덩이 + 위쪽 봉긋한 덩이 (구름마다 seed 로 조금씩 다름)
function cloudLobes(r, seed) {
  const rnd = (k) => { const v = Math.sin(seed * 9.13 + k * 41.7) * 43758.5; return v - Math.floor(v); };
  const out = [[0, 0, r * 0.62]];
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1, n = (k >> 1) + 1, dx = side * r * (0.38 + n * 0.3 + rnd(k) * 0.12);
    out.push([dx, r * (0.05 + rnd(k + 9) * 0.12) * (n === 3 ? 1.4 : 1), r * (0.56 - n * 0.11) * (0.85 + rnd(k + 3) * 0.3)]);
  }
  for (let k = 0; k < 3; k++) out.push([r * (-0.45 + k * 0.45 + (rnd(k + 20) - 0.5) * 0.2), -r * (0.16 + rnd(k + 30) * 0.08), r * (0.36 + rnd(k + 40) * 0.14)]);
  return out;
}

export class Scene {
  constructor(canvas, { onSleeperPoke, onFishCatch, onFishingClick, onSlideClick, onRocketClick, onCarriageClick, onPopcornClick, onMasterPlay, onUfoClick, onMilkClick, onIceClick, onTargetClick, onPlotClick, onTileClick, onDragPick, onDragDrop, onPaint, onPaintEnd, onHover, onCamera, floatLayer, onPetClick, onPetHover, onBoardClick, onBoardHover, onReserve, onPlotMenu, onPlantField, onWorkerClick, onHarvestSound, onMerchantClick, onWellClick, onBalloonClick, onFireworksClick, onTrainClick, onTreeClick, onWorkshopClick, onStarClick, onShardClick, onObsSound, onGiftClick, onBubblePop, onConvClick, onPetBubble, onBuildingClick, onSnowman, onLoad, onFrontierClick, onBuildSound, onSelChange, onSelNote, onPetHomeClick }) {
    this.onTileClick = onTileClick;
    this.onDragPick = onDragPick;
    this.onDragDrop = onDragDrop;
    this.onPaint = onPaint;
    this.brushSize = 1; // 🖌️ 바닥 붓 크기 (화면이 기억한 값으로 바꿈)
    this.onPaintEnd = onPaintEnd;
    this.onCamera = onCamera;
    this.cv = canvas;
    // 카메라: (x, y) = 화면 왼쪽 위의 월드 좌표, z = 확대 배율. rz = 스프라이트를 래스터화한 배율
    this.cam = { x: 0, y: 0, z: 1 };
    this.camHome();
    try {
      const c = JSON.parse(localStorage.getItem('farmCam2') || 'null'); // 화면 가운데 좌표로 저장
      if (c) Object.assign(this.cam, { z: c.z, x: c.cx - W / 2 / c.z, y: c.cy - H / 2 / c.z });
    } catch {}
    this.clampCam();
    this.rz = this.cam.z;
    this.ctx = canvas.getContext('2d');
    this.onPlotClick = onPlotClick;
    this.onPetClick = onPetClick;
    this.onPetHomeClick = onPetHomeClick; this.onSleeperPoke = onSleeperPoke;
    this.onSelChange = onSelChange; this.onSelNote = onSelNote; // 🔲 여러 개 고르기: 고른 것이 바뀜 · 고를 수 없는 탭에서 Shift+끌기
    this.onWorkerClick = onWorkerClick;
    this.onWorkshopClick = onWorkshopClick;
    this.onStarClick = onStarClick;
    this.onShardClick = onShardClick;
    this.onGiftClick = onGiftClick;
    this.onBubblePop = onBubblePop;
    this.onFishCatch = onFishCatch; // 🐟 양동이에 들어간 물고기 → 도감
    this.onFishingClick = onFishingClick; // 🎣 낚시터를 누름 → 설명 창
    this.onSlideClick = onSlideClick; // 🍉 수박 미끄럼틀을 누름 → 설명 창
    this.onRocketClick = onRocketClick; // 🥕 당근 로켓을 누름 → 설명 창
    this.onMilkClick = onMilkClick; // 🍓 딸기우유 가판대를 누름 → 설명 창
    this.onIceClick = onIceClick; // 🍧 빙수 노점을 누름 → 한턱 창
    this.onTargetClick = onTargetClick; // 🍅 투석기를 누름 → 설명 창
    this.onUfoClick = onUfoClick; // 🫐 블루베리 우주선을 누름 → 설명 창
    this.onPopcornClick = onPopcornClick;
    this.onMasterPlay = onMasterPlay; // 🍇 트램펄린 · 🍍 훌라 무대를 누름 → 설명 창 // 🍿 팝콘 수레를 누름 → 설명 창
    this.onCarriageClick = onCarriageClick; // 🎃 호박 마차를 누름 → 설명 창
    this.onConvClick = onConvClick;
    this.onFrontierClick = onFrontierClick; // 🗺️ 개척 팻말
    this.onBuildSound = onBuildSound; // 🔨 개척 공사 망치 소리 (0 뚝 · 1 딱)
    this.onPetBubble = onPetBubble;
    this.onObsSound = onObsSound; // 🔭 관측소가 열리고 닫힐 때 소리 (true 열림 · false 닫힘)
    this.onBuildingClick = onBuildingClick;
    this.onHarvestSound = onHarvestSound;
    this.onBoardClick = onBoardClick;
    this.onMerchantClick = onMerchantClick;
    this.onWellClick = onWellClick;
    this.onBalloonClick = onBalloonClick;
    this.onFireworksClick = onFireworksClick;
    this.onTrainClick = onTrainClick;
    this.onTreeClick = onTreeClick;
    this.onSnowman = onSnowman;
    this.onLoad = onLoad; // 처음 불러오기 진행: (0~1, 단계 'files'|'state'|'season'|'done')
    this.onReserve = onReserve;
    this.onPlotMenu = onPlotMenu;
    this.onPlantField = onPlantField;
    this.reserving = null; // Shift 를 누른 채 훑는 중인 밭 칸들
    // 🌱 심기 모드: 씨앗 칸을 누르면 켜짐 → 밭 구획을 누르면 그 4×4 전체가 앞으로 그 작물. 마우스가 올라간 구획(plantField)·'모든 밭' 버튼 위(plantAll)를 미리보기
    this.plantMode = null; this.plantField = -1; this.plantAll = false;
    this.oneCell = false; this.plantCell = -1; this.cellTip = null; // '한 칸' 을 골랐을 때: 마우스가 올라간 칸 · cellTip(n) 누르면 될 일 { on, no, tip }
    this.toolMarks = null; // 🧰 농기구를 든 동안: 밭마다 { on, no, tag, tip } (field-tools.js toolMark). 누르는 법은 심기 모드와 같음
    this.seed = null; // 씨앗 칸에서 고른 작물 (예약 미리보기용)
    this.onBoardHover = onBoardHover;
    this.onPetHover = onPetHover;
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
    this.treeTiles = new Map(); // "i,j" → 그 칸의 나무들 (나무 베기용)
    for (const tr of this.trees) if (!tr.gate) for (const [a, c] of tr.cells || [[tr.ti, tr.tj]]) {
      const k = `${a},${c}`;
      if (!this.treeTiles.has(k)) this.treeTiles.set(k, []);
      this.treeTiles.get(k).push(tr);
    }
    this.fence = this.buildFence();
    this.clouds = [0, 1, 2, 3, 4, 5].map((n) => ({ x: VIEW.x0 + n * 150, y: WORLD.y0 + 60 + ((n * 170) % 460), r: 50 + (n % 3) * 10, v: 4 + (n % 3) }));
    this.critters = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => (n < 4 ? { i: 6 + n * 4, j: 12 + (n % 2) * 6, ph: n * 2 } : { i: 8 + (n - 4) * 4, j: 16 + (n % 2) * 5, ph: n * 1.3 })); // 계절마다 앞에서부터 몇 마리 (critterCount)
    // 일꾼들: 일하는 Claude 세션마다 한 명 (key = 세션 id). 세션이 없으면 모두 농가 안에서 쉼
    this.crew = new Map();
    this.manualUntil = -1; // 직접 심기·수확할 때 아무도 없으면 잠깐 나오는 농부

    // 드래그: 화면 이동 (4px 넘게 움직이면 클릭으로 치지 않음)
    canvas.addEventListener('pointerdown', (e) => {
      // 휠 버튼(가운데)으로 끌기: 무엇을 들고 있든 언제나 화면 이동
      if (e.button === 1) {
        e.preventDefault();
        this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, pan: true };
        return;
      }
      if (e.button !== 0) return;
      // 누른 순간 아래에 있던 일꾼 (떼기 전에 걸어 나가도 그 일꾼을 연다)
      this.downWorker = this.edit ? null : this.workerAt(e);
      // 🌠 지나가는 별은 누른 순간의 자리로 판정 (떼는 사이 별이 지나가 버리지 않게)
      const ds = this.edit ? null : this.starAt(e);
      this.downStar = ds?.passing ? ds : null;
      // 🔲 꾸미기에서 빈손 Shift + 끌기: 누르는 순간 고르기 상자 (움직이지 않고 떼면 클릭 → Shift+클릭으로 하나씩 넣고 빼기)
      if (this.edit && !this.ghost && e.shiftKey) {
        const d = this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, shiftSel: true, p0: this.toLocal(e) };
        if (this.selMode) this.startSelBox(d, e);
        return;
      }
      // 길 칠하기: 꾹(HOLD_PAINT_MS) 누른 뒤 끌면 지나가는 칸을 칠함. 바로 끌면 화면 이동, 움직이지 않고 떼면 그 한 칸만
      if (this.edit && this.ghost?.brush) {
        const d = this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, brush: true };
        d.hold = setTimeout(() => {
          if (this.drag !== d || d.moved) return;
          this.drag = null;
          this.painting = true;
          this.lastPaint = null; this.lastPaintTile = null;
          canvas.setPointerCapture?.(e.pointerId);
          canvas.style.cursor = 'crosshair';
          this.paintAt(this.lastPtr || e);
        }, HOLD_PAINT_MS);
        return;
      }
      // Shift + 클릭/끌기: 지나간 밭 칸에 다음 작물 예약 (화면 이동 안 함)
      if (!this.edit && e.shiftKey && this.plotAt(e) >= 0) {
        this.reserving = new Set([this.plotAt(e)]);
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false };
      // 꾸미기에서 빈손으로 장식·건물·밭을 눌렀을 때: 끌면 화면 이동(장식 위에서도),
      // 움직이지 않고 HOLD_PICK_MS 동안 꾹 누르고 있으면 그걸 집어 들고, 그대로 끌어 옮김 (그냥 클릭해도 집힘)
      if (this.edit && !this.ghost) {
        const t = this.tileAt(e), g = this.grabAt(t);
        if (g) { // 🔲 선택한 묶음·장식·건물·밭·울타리 위에서 누름: 끌면 바로 들고 따라감 (빈 땅을 끌면 화면 이동) · 꾹 누르고 있어도 들림
          const d = this.drag;
          d.grab = { t, ...g };
          d.hold = setTimeout(() => {
            if (this.drag !== d || d.moved) return;
            this.startCarry(d, e);
            this.mouse(this.lastPtr || e);
          }, HOLD_PICK_MS);
        }
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.painting) { this.editTile = this.tileAt(e); this.paintAt(e); return; }
      if (this.reserving) { const n = this.plotAt(e); if (n >= 0 && this.state?.plots[n]) this.reserving.add(n); return; }
      const d = this.drag;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      const slop = e.pointerType === 'touch' ? 10 : 6; // 이만큼은 손떨림으로 보고 클릭으로 둠 (4px 는 살짝만 떨려도 끌기가 되어 클릭이 씹힘)
      if (d.carry) { this.mouse(e); return; } // 들고 끄는 중: 미리보기만 따라감
      if (d.box) { if (Math.hypot(dx, dy) >= slop) d.moved = true; const p = this.toLocal(e); Object.assign(this.selBox, { x1: p.x, y1: p.y }); this.mouse(e); return; } // 🔲 고르기 상자를 넓힘
      if (d.shiftSel) { if (Math.hypot(dx, dy) >= slop) this.startSelBox(d, e); return; } // Shift: 화면 이동 대신 고르기
      if (d.grab && !d.moved && Math.hypot(dx, dy) >= slop) { this.startCarry(d, e); this.mouse(e); return; } // 물건 위에서 끌기 시작: 바로 들고 따라감
      if (!d.moved && Math.hypot(dx, dy) < slop) return;
      if (!d.moved) { clearTimeout(d.hold); d.moved = true; this.follow = null; canvas.setPointerCapture?.(e.pointerId); }
      const r = canvas.getBoundingClientRect(), per = W / r.width / this.cam.z; // 화면 px → 월드 px
      this.cam.x = d.cx - dx * per;
      this.cam.y = d.cy - dy * per;
      canvas.style.cursor = 'grabbing';
      this.camChanged();
    });
    window.addEventListener('pointerup', (e) => {
      if (this.painting) { this.painting = false; canvas.style.cursor = ''; this.onPaintEnd?.(); }
      // 붓을 들고 움직이지 않고 짧게 눌렀다 뗌: 그 한 칸만 칠함
      if (this.drag?.brush && !this.drag.moved && e.button === 0) { this.lastPaint = null; this.lastPaintTile = null; this.paintAt(e); this.onPaintEnd?.(); }
      if (this.reserving) {
        const plots = [...this.reserving];
        this.reserving = null;
        this.justDragged = true; setTimeout(() => (this.justDragged = false), 0);
        this.onReserve?.(plots);
      }
      clearTimeout(this.drag?.hold);
      if (this.drag?.box) { const hits = this.drag.moved ? this.selHits(this.selBox) : null; this.selBox = null; this.cv.style.cursor = ''; if (hits) this.addSel(hits); else this.onSelChange?.(); }
      if (this.drag?.carry) this.onDragDrop?.(this.tileAt(e));
      if (this.drag?.moved) { this.justDragged = true; setTimeout(() => (this.justDragged = false), 0); canvas.style.cursor = ''; }
      this.drag = null;
    });
    // 휠: 마우스 위치를 중심으로 확대/축소
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.follow = null;
      const r = canvas.getBoundingClientRect();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      this.zoomAt(Math.exp(-dy * 0.0015), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    }, { passive: false });
    canvas.addEventListener('mousemove', (e) => { this.lastPtr = { clientX: e.clientX, clientY: e.clientY }; if (!this.drag?.moved) this.mouse(e); });
    // 휠 버튼을 누르면 브라우저가 자동 스크롤 모드로 들어가지 않게 (휠 끌기 = 화면 이동)
    canvas.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    canvas.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
    canvas.addEventListener('mouseleave', () => { this.lastPtr = null; this.hoverPet = null; this.plantField = this.plantCell = -1; this.hoverWorker = null; this.hoverUid = null; this.hover = -1; this.editTile = null; this.onHover(null); });
    // 우클릭: 밭 메뉴 (다음 작물 예약·갈아엎기)
    canvas.addEventListener('contextmenu', (e) => {
      if (this.edit) return;
      const n = this.plotAt(e);
      if (n < 0 || !this.state?.plots[n]) return;
      e.preventDefault();
      this.onPlotMenu?.(n, e.clientX, e.clientY);
    });
    canvas.addEventListener('click', (e) => {
      if (this.justDragged) return;
      if (this.edit) return this.onTileClick?.(this.tileAt(e), e);
      if (this.plantMode || this.toolMarks) { const n = this.plotAt(e); if (n >= 0) return this.onPlantField?.(Math.floor(n / FP), n); }
      const sk = (this.downStar && !this.downStar.passing.caught ? this.downStar : null) || this.starAt(e);
      this.downStar = null;
      if (sk) return this.onStarClick?.(sk); // 🔭 별똥별: 지나가는 별 잡기 · 떨어진 별 줍기 (무엇보다 먼저)
      const sh = this.shardAt(e);
      if (sh) return this.onShardClick?.(sh); // ⛏️ 발굴지에 나온 유물 조각 줍기
      const fz = this.frontierAt(e);
      if (fz) return this.onFrontierClick?.(fz.id); // 🗺️ 개척 팻말: 구역 설명 · 공사 시작 · 남은 시간
      const egg = this.eggAt(e);
      if (egg) return this.onWorkshopClick?.(egg.id, e.clientX, e.clientY, egg.uid, egg.at); // 🥚 황금알: 건물 뒤에 숨어 있어도
      const bub = this.bubbleAt(e);
      if (bub) return this.popBubble(bub, true); // 🫧 비눗방울: 눌러 톡
      const gift = this.giftAt(e);
      if (gift) return this.onGiftClick?.(gift);
      const nut = this.brazierAt(e);
      if (nut) return this.popNut(nut.gx, nut.gy, nut.m, true); // 🌰 군밤 화로: 누르면 한 알 톡
      const fish = this.fishingAt(e);
      if (fish) return this.onFishingClick ? this.onFishingClick(fish) : this.callFisher(fish); // 🎣 누르면 설명 창 (낚시하기 → 가까운 일꾼 한 명이 와서 앉음 · 도감 보기)
      const slide = this.slideAt(e);
      if (slide) return this.onSlideClick ? this.onSlideClick(slide) : this.callSlider(slide);
      const ice = this.decorHit(e, 'shaved-ice-stand'); if (ice && this.onIceClick) return this.onIceClick(ice); // 🍧 누르면 한턱 창 (내면 근처 일꾼 여덟까지 줄 서서 사각사각)
      const milk = this.milkAt(e); if (milk) return this.onMilkClick ? this.onMilkClick(milk) : this.callMilk(milk); // 🍓 누르면 설명 창 (한 병씩 → 근처 일꾼 셋이 와서 꿀꺽)
      const cat = this.catapultAt(e); if (cat) return this.onTargetClick ? this.onTargetClick(cat) : this.callTarget(cat); // 🍅 누르면 설명 창 (과녁 맞히기 → 근처 일꾼이 과녁을 세움)
      const ufo = this.ufoAt(e); if (ufo) return this.onUfoClick ? this.onUfoClick(ufo) : this.callUfo(ufo); // 🫐 누르면 설명 창 (태워 보내기 → 근처 일꾼이 빛줄기 타고 한 바퀴)
      const play = this.decorHit(e, 'grape-trampoline') || this.decorHit(e, 'pineapple-stage'); if (play) return this.onMasterPlay ? this.onMasterPlay(play) : this.callGroup(play); // 🍇🍍 누르면 설명 창 (근처 일꾼들이 와서 통통 · 훌라)
      const pop = this.popcornAt(e); if (pop) return this.onPopcornClick ? this.onPopcornClick(pop) : this.callPopcorn(pop); // 🍿 누르면 설명 창 (한 솥 튀기기 → 근처 일꾼이 와서 손잡이를 돌림)
      const carriage = this.carriageAt(e); if (carriage) return this.onCarriageClick ? this.onCarriageClick(carriage) : this.callCarriage(carriage); // 🎃 누르면 설명 창 (파티룩 갈아입기 → 근처 손님·일꾼이 타고 한 바퀴)
      const rocket = this.rocketAt(e); if (rocket) return this.onRocketClick ? this.onRocketClick(rocket) : this.callRocket(rocket); // 🥕 누르면 설명 창 (뽑아서 발사! → 근처 일꾼이 와서 밧줄을 당김) // 🍉 누르면 설명 창 (미끄럼 태우기 → 가까운 일꾼 한 명이 와서 두세 판)
      if (this.season === 'winter' && this.swanAt(e)) { const v = this.swanAt(e); return this.float(tr('겨울에는 운행 안 해요'), v.x, v.y - 26, '#e6f3ff'); } // ❄️ 얼어붙은 백조 보트·선착장
      const ww = this.decorHit(e, 'waterwheel'); if (ww) { this.wheelShow = { uid: ww.uid, t: this.t }; return; } // 🌊 누르면 몇 초 동안 물길과 물이 닿는 밭을 환하게
      const conv = this.convAt(e);
      if (conv) return this.onConvClick?.(conv, e.clientX, e.clientY); // 🔆☁️ 장치 카드: 지금 상태 · 지금 맞추기 // 🎁 눈꽃 트리 밑 선물 상자
      if (this.boardAt(e)) { this.boardPoke = this.t; return this.onBoardClick?.(); } // 누르면 게시판이 톡 눌렸다 튀어 오름
      if (this.trainHit(e)) { this.tapTrain = this.trainAt(e); return this.onTrainClick?.(e.clientX, e.clientY); } // 🚝 열차: 타고 구경하기
      const bp = this.balloonPortAt(e);
      if (bp) return this.onBalloonClick?.(bp, e.clientX, e.clientY); // 🎈 정류장: 카드의 '지금 띄우기'로 출발
      const fh = this.fireworksAt(e);
      if (fh) return this.onFireworksClick?.(fh, e.clientX, e.clientY); // 🎆 언덕: 카드의 '쏘기'로 쏘아 올림
      // 세계수 가지 위 부엉이·그늘에서 자는 수사슴처럼 나무 그림 안에 있는 동물은 나무보다 먼저 (판정 범위가 작아 나무 클릭을 거의 안 가림)
      const tp = this.petAt(e);
      if (tp) return this.onPetClick?.(tp.uid, e.clientX, e.clientY);
      const wt = this.worldTreeAt(e);
      if (wt) return this.onTreeClick?.(wt, e.clientX, e.clientY); // 🌳 세계수: 카드 뽑기
      if (this.merchantAt(e)) return this.onMerchantClick?.();
      if (this.wellAt(e)) return this.onWellClick?.(e.clientX, e.clientY);
      // Claude 세션 일꾼: 지금 무슨 일을 하는지 보기
      const wk = this.workerAt(e) || this.downWorker;
      this.downWorker = null;
      // 🔒 잠긴 밭: 일꾼 몸만 겹쳐 가렸으면(발이 다른 칸) 밭이 먼저 — 밭에서 일하는 일꾼에 가려 밭을 못 넓히지 않게
      if (wk) {
        const n = this.plotAt(e);
        if (n >= 0 && this.state && !this.state.plots[n]) {
          const p = this.toLocal(e), w = iso.inv(p.x, p.y);
          if (Math.floor(wk.i) !== Math.floor(w.i) || Math.floor(wk.j) !== Math.floor(w.j)) return this.onPlotClick(n);
        }
      }
      if (wk?.guest) return this.say(pick(SAYINGS.guestTalk), wk); // 🚶 손님: 누르면 한마디
      if (wk) return this.onWorkerClick?.(wk.key, wk.project);
      // 동물이 밭보다 먼저 (밭 위를 지나가는 고양이도 쓰다듬을 수 있게)
      const g = this.petAt(e);
      if (g) return this.onPetClick?.(g.uid, e.clientX, e.clientY);
      // 공방(잼·치즈·빵)·소 목장: 무엇으로 무엇을 만드는지, 지금 상태
      const ws = this.workshopAt(e);
      if (ws) return this.onWorkshopClick?.(ws.id, e.clientX, e.clientY, ws.uid, ws.egg ? ws.at : null); // 황금알: 누른 알 자리
      // 창고·마을회관: 눌러서 레벨 올리기
      if (this.guestBadgeAt(e)) return this.onGuestClick?.(); // 🛏️ 다락방 손님 표시
      const bd = this.upBuildingAt(e);
      if (bd) return this.onBuildingClick?.(bd, e.clientX, e.clientY);
      // 🐾 반려동물 집: 그 펫 카드 (🐾 펫 보기로 지금 있는 곳 찾기)
      const sl = this.sleeperAt(e);
      if (sl) return this.pokeSleeper(sl);
      const ph = this.petHomeAt(e);
      if (ph) return this.onPetHomeClick?.(ph.uid, e.clientX, e.clientY);
      // 눈사람: 누르면 흔들흔들
      const sm = this.snowmanAt(this.tileAt(e));
      if (sm) return void (this.snowPoke = { key: `${sm.i},${sm.j}`, t: this.t });
      const n = this.plotAt(e);
      if (n >= 0) this.onPlotClick(n);
    });
    // 겨울: 빈 눈밭(장식을 놓을 수 있는 칸)을 더블클릭하면 눈사람
    canvas.addEventListener('dblclick', (e) => {
      if (this.edit || this.season !== 'winter') return;
      const tl = this.tileAt(e);
      if (this.snowmanAt(tl) || !this.canPlace(tl.i, tl.j)) return;
      this.onSnowman?.(tl.i, tl.j);
    });
    this.load();
  }

  // ---------- 에셋 ----------
  async load() {
    const report = (p, phase) => this.onLoad?.(Math.min(1, p), phase);
    report(0.02, 'files');
    const [tm, sm] = await Promise.all([
      fetch(`${TILE_DIR}/tiles.json`).then((r) => r.json()),
      fetch(`${SPRITE_DIR}/sprites.json`).then((r) => r.json()),
    ]);
    this.tileMeta = tm;
    this.spriteMeta = sm;
    this.tileImgs = {};
    this.texImgs = {}; // 🧱🛤️ 무늬 바닥·길 그림
    this.spriteImgs = {};
    // 그림 파일: 하나 받을 때마다 진행 막대를 채움 (전체의 0.05~0.7)
    let got = 0, total = 0;
    const track = (list) => { total = list.length; return list.map((p) => p.then((v) => { report(0.05 + (0.65 * ++got) / total, 'files'); return v; })); };
    await Promise.all(track([
      ...tm.tiles.map(async (n) => (this.tileImgs[n] = await loadImage(`${TILE_DIR}/${n}.svg`))),
      ...[...GROUND_STYLES, ...BASE_STYLES].map(async (gs) => (this.texImgs[gs.id] = await loadImage(`${TILE_DIR}/ground/${gs.id}${gs.kind === 'floor' ? '-iso' : '-set'}.webp`))), // 바닥은 칸 모양 한 장, 길은 넓은 길 조각 8개
      ...[...GROUND_STYLES, ...BASE_STYLES].filter((gs) => gs.kind === 'path').map(async (gs) => ((this.trailImgs ||= {})[gs.id] = await loadImage(`${TILE_DIR}/ground/${gs.id}-trail.webp`))), // 오솔길 조각 8개
      ...Object.keys(sm.sprites).filter((n) => !isWorkerSprite(n)).map(async (n) => (this.spriteImgs[n] = await loadImage(`${SPRITE_DIR}/${n}.svg`))),
      ...Object.entries(IMG_BUILDINGS).map(async ([n, b]) => (this.spriteImgs[`img-${n}`] = await loadImage(b.src))),
      ...Object.entries(IMG_TREES).map(async ([n, t]) => (this.spriteImgs[`img-tree-${n}`] = await loadImage(t.src))),
      // 🧱 일꾼(클로드 farmer-·Codex codex-): 블렌더로 렌더한 그림 (assets/sprites3d). 모자 색 판(~번호)은 모자 층(.hat)의 색만 옮겨 만듦 (hat-tint.js)
      // 겨울엔 목도리·털모자 차림 판 (this.scarfImgs, 같은 키)
      ...Object.keys(sm.sprites).filter(isWorkerSprite).map(async (n) => {
        const [base, hat, scarf, scarfHat] = await Promise.all([n, `${n}.hat`, `${n}.winter`, `${n}.winter.hat`].map((f) => loadImage(`${WORKER_DIR}/${f}.webp`)));
        this.spriteImgs[n] = base;
        (this.scarfImgs ||= {})[n] = scarf;
        HATS.slice(1).forEach((to, k) => {
          this.spriteImgs[`${n}~${k + 1}`] = tintHat(base, hat, HAT_SRC, to);
          this.scarfImgs[`${n}~${k + 1}`] = tintHat(scarf, scarfHat, HAT_SRC, to);
          sm.sprites[`${n}~${k + 1}`] = sm.sprites[n];
        });
      }),
    ]));
    this.origImgs = { ...this.spriteImgs };
    // 첫 화면부터 지금 계절로: 서버 상태(계절)를 잠깐 기다리고, 그 계절 그림을 다 만든 뒤에 처음 그림
    // (기본 그림이 보였다가 계절로 바뀌는 깜빡임 없이)
    if (!this.state) report(0.72, 'state');
    for (let k = 0; k < 50 && !this.state; k++) await new Promise((r) => setTimeout(r, 100));
    const first = currentSeason(this.state?.season);
    report(0.75, 'season');
    await new Promise((r) => setTimeout(r, 0)); // 막대가 한 번 그려지게
    this.rasterize(); // 그림 크기(this.sp)를 먼저 잼 — 계절판 그림의 눈 두께가 이 크기를 기준으로 함 (아직 화면엔 안 그림)
    Object.assign(this.spriteImgs, await this.seasonImages(first, undefined, (f) => report(0.75 + 0.2 * f, 'season')));
    this.season = this.seasonWant = first;
    this.partCache = {};
    this.tileK = null; // 크기를 재느라 만든 계절 없는 바닥·조각 그림은 버리고 계절판으로 다시
    this.rasterize();
    this.ready = true;
    report(1, 'done');
    this.onSeason?.(first);
  }

  // ---------- 계절 ----------
  // 색조는 래스터화할 때 필터로. 겨울 눈·여름/가을 벚꽃나무 잎 색은 원본 그림마다 계절판을 한 번 만들어 두고(this.seasonImgs)
  // 원본 대신 씀 → 확대·축소로 다시 래스터화해도 다시 계산하지 않음. 만드는 동안은 눈 없는 그림 그대로
  async setSeason(next) {
    // 같은 계절을 만드는 중이면 다시 시작하지 않음 (화면 갱신마다 불림)
    if (!this.ready || next === (this.seasonWant ?? this.season)) return;
    this.seasonWant = next;
    const gen = (this.seasonGen = (this.seasonGen || 0) + 1);
    const imgs = await this.seasonImages(next, () => gen === this.seasonGen);
    if (!imgs || gen !== this.seasonGen) return;
    Object.assign(this.spriteImgs, this.origImgs, imgs);
    this.season = next;
    this.partCache = {};
    this.tileK = null; // 바닥 타일도 계절판으로 다시
    this.rasterize();
    this.onSeason?.(next);
  }
  // 그 계절에 원본 대신 쓸 그림 { 키: 그림 } (계절마다 한 번 만들어 둠): 겨울 눈·일꾼 겨울 차림, 여름·가을 벚꽃나무 잎 색.
  // 오래 걸리면(겨울 ~2초) 30ms 마다 쉬어 화면이 멈추지 않게. alive() 가 false 가 되면(그새 다른 계절로) 그만둠
  async seasonImages(next, alive = () => true, onStep) {
    const jobs = next === 'winter' ? this.winterTargets().map(([key, opt]) => [key, (img) => winterImage(key === 'img-tree-world-tree' || key === 'img-tree-world-sapling' ? recolorLeaves(img, 'winter', 1) : img, opt.k, { ...opt, name: key })])
      : next === 'summer' || next === 'autumn' ? [['img-tree-tree-cherry', (img) => recolorBlossom(img, next)]] : [];
    if (next === 'spring' || next === 'autumn') jobs.push(['img-tree-world-tree', (img) => recolorLeaves(img, next, 0.55)], ['img-tree-world-sapling', (img) => recolorLeaves(img, next, 0.5)]);
    const done = ((this.seasonImgs ||= {})[next] ||= {});
    let rest = performance.now(), n = 0;
    for (const [key, make] of jobs) {
      n++;
      if (done[key] || !this.origImgs[key]) continue;
      if (performance.now() - rest > 30) { onStep?.(n / jobs.length); await new Promise((r) => setTimeout(r, 0)); rest = performance.now(); }
      if (!alive()) return null;
      done[key] = make(this.origImgs[key]);
    }
    return { ...done, ...(next === 'winter' ? this.scarfImgs : {}) };
  }
  // 눈을 얹을 원본 그림: [키, { k: 원본 px / 논리 px, roof: 지붕 칠하기, mult: 눈 두께 배율 }]
  // 사람·동물·작물(svg)·움직이는 날개·요정은 빼고. 가게 차양·치즈 공방처럼 빨강·노랑이 지붕이 아닌 건물은 지붕 칠하기 없이
  winterTargets() {
    const out = [];
    const ROOF = /^(well|wishing-well|chicken-coop|golden-coop|windmill|windmill-still|cow-pen|jam-workshop|bakery|doghouse|cat-tower|rabbit-hutch|fairy-house)/;
    for (const n of Object.keys(IMG_BUILDINGS)) {
      const img = this.origImgs[`img-${n}`], sp = this.sp[n];
      if (img && sp) out.push([`img-${n}`, { k: img.width / sp.w, roof: n !== 'stall' && 'all' }]);
    }
    // 그림마다 흔히 쓰는 크기(크기 단계 @n 을 뺀 변형들의 가운데값)를 기준으로 눈 두께를 잡음
    const ws = {}, minW = {};
    for (const [name, v] of Object.entries(TREE_VARIANTS)) if (v.img && !v.raw && !name.includes('@')) (ws[v.img] ||= []).push(v.w);
    for (const [img, list] of Object.entries(ws)) { list.sort((a, b) => a - b); minW[img] = list[Math.floor(list.length / 2)]; }
    for (const n of Object.keys(IMG_TREES)) {
      if (/^(balloon|balloon-port-front|windmill-rotor|fairy|fairy-queen|round|bush|tree-apple|tree-cherry|tree-winter-.*|bush-winter|snowman-.*|snow-duck|chestnut-brazier|chestnut|chestnut-wheel|chestnut-crank|waterwheel-spin|ice-fishing|ice-fish|ice-fish-.*|quilt-rack.*|moss-giant-.*|moss-gate)$/.test(n)) continue; // 잎 나무·덤불·과일나무는 겨울 그림으로 바뀜 · 🌰 불 피운 화로엔 눈이 안 쌓임 · 🐟 막 낚은 물고기도
      const img = this.origImgs[`img-tree-${n}`];
      if (!img) continue;
      const k = n === 'fence' ? 14 : minW[n] ? img.width / minW[n] : 0;
      if (!k) continue;
      out.push([`img-tree-${n}`, { k, roof: ROOF.test(n), mult: n === 'round' || n === 'bush' || n === 'pine' ? 1.8 : 1 }]);
    }
    // 울타리 조각(밭 울타리 포함): 한 변 16 논리 px = 벽 그림 밑선 길이 → k 가 같음. 생울타리는 덤불처럼 눈을 두껍게.
    // 나무 가로대만 보통 눈(윗면 찾기), 나머지는 위가 다 하늘이라 맨 윗점부터 덮는 단순한 눈
    for (const [kind, K] of Object.entries(FENCE_KIT)) for (const q of ['post', 'wall-a', 'wall-b', 'gate']) {
      if (this.origImgs[`img-tree-fence-${kind}-${q}`]) out.push([`img-tree-fence-${kind}-${q}`, { k: 1 / K.s, mult: kind === 'hedge' ? 2.2 : 1, top: kind === 'picket' ? true : kind !== 'wood' && 'smooth' }]);
    }
    // 🌉 다리 조각: 그림 8px = 논리 1px
    for (const kind of BRIDGE_KINDS) for (const p of Object.keys(BRIDGE_PIECES)) if (this.origImgs[`img-tree-bridge-${kind}-${p}`]) out.push([`img-tree-bridge-${kind}-${p}`, { k: 8 }]);
    return out;
  }

  setScale(cssScale) {
    const k = cssScale * (window.devicePixelRatio || 1), changed = k !== this.k;
    this.k = k;
    this.cv.width = Math.round(W * this.k);
    this.cv.height = Math.round(H * this.k);
    if (this.ready && changed) this.rasterize();
  }

  // ---------- 카메라 ----------
  view() {
    const { x, y, z } = this.cam;
    return { x, y, w: W / z, h: H / z };
  }
  clampCam() {
    const c = this.cam;
    c.z = Math.min(Z_MAX, Math.max(zMin(), c.z || 1));
    // camPad: 화면 가장자리를 가리는 판(상단 바·꾸미기 줄·패널)의 CSS px — 그만큼 지도 끝 너머로 더 밀 수 있게 (가려진 끝 칸도 꾸밀 수 있게)
    const p = this.camPad, k = (this.cssScale || 1) * c.z;
    const v = camWorld(); // 🗺️ 잠긴 개척지는 구름 낀 가장자리까지만
    c.x = Math.min(v.x1 - W / c.z + (p?.r || 0) / k, Math.max(v.x0, c.x || 0));
    c.y = Math.min(v.y1 - H / c.z + (p?.b || 0) / k, Math.max(v.y0 - (p?.t || 0) / k, c.y || 0));
  }
  setCamPad(pad) {
    this.camPad = pad;
    this.camChanged();
  }
  camChanged() {
    this.activeAt = performance.now(); // 화면이 움직이는 동안은 부드럽게 (FPS.focus)
    this.clampCam();
    // 🚝🎈🐾 따라가는 동안은 매 프레임 불려 아래 220ms 기다림이 끝나지 않음 → 배율만 따로 봐서,
    // 배율이 0.3 초 넘게 거의 그대로면 (위치는 계속 움직여도) 그 배율로 다시 래스터화
    const z = this.cam.z, now = performance.now();
    if (!this.zMark || Math.abs(z / this.zMark - 1) > 0.003) { this.zMark = z; this.zAt = now; }
    if (this.ready && this.follow && now - (this.zAt || 0) > 300 && this.needRaster(z, 0.02)) { this.rz = z; this.rasterizeSoon(); }
    clearTimeout(this.camT);
    this.camT = setTimeout(() => {
      const c = this.cam;
      localStorage.setItem('farmCam2', JSON.stringify({ cx: c.x + W / 2 / c.z, cy: c.y + H / 2 / c.z, z: c.z }));
      // 확대 배율이 바뀌면 그 배율로 다시 래스터화해서 선명하게
      if (this.ready && this.needRaster(this.cam.z, 0.08)) { this.rz = this.cam.z; this.rasterizeSoon(); }
    }, 220);
    this.onCamera?.(this.cam);
  }
  // 다시 래스터화할 배율인가: 확대는 조금만 커져도(up) 선명하게, 축소는 지금 그림의 60% 아래로 내려갈 때만
  // (살짝 뺐다 다시 당길 때 작게 만들었다 또 크게 만드느라 흐릿해지지 않게 · 60% 까지는 큰 그림을 줄여 그려도 지글거림·부담이 적음)
  needRaster(z, up) { return z > this.rz * (1 + up) || z < this.rz * 0.6; }
  // 화면 비율 위치(fx, fy: 0~1)를 고정한 채 확대/축소
  zoomAt(factor, fx = 0.5, fy = 0.5) {
    const c = this.cam;
    const wx = c.x + (fx * W) / c.z, wy = c.y + (fy * H) / c.z;
    c.z = Math.min(Z_MAX, Math.max(zMin(), c.z * factor));
    c.x = wx - (fx * W) / c.z;
    c.y = wy - (fy * H) / c.z;
    this.camChanged();
  }
  // 일꾼 따라가기: 뱃지를 누르면 그 일꾼을 화면 가운데로 부드럽게 옮기고, 화면을 직접 움직이기 전까지 따라감
  focusWorker(key) {
    if (!this.crew.has(key)) return;
    this.follow = { key, t: 0, z0: this.cam.z };
    this.flash = { key, t: this.t };
  }
  // 🎥 열기구 타고 구경하기: 날고 있는 동안 화면이 열기구를 따라감 (내려앉으면 끝, 화면을 끌면 그만둠)
  followBalloon(d) {
    this.follow = { balloon: d.uid || 1, t: 0, z0: this.cam.z };
  }
  // 🎡 관람차 바퀴의 지금 각도 (뒤집으면 반대로 돎)
  ferrisAngle(F, m) { return ((this.t * Math.PI * 2) / F.period) * m; }
  // 비행 중엔 화면 가장자리를 살짝 어둡게 (하늘 높이 떠 있는 느낌)
  rideVignette(on) {
    if (!this.floatLayer || !!this.rideOn === on) return;
    this.rideOn = on;
    let v = this.floatLayer.querySelector('.ride-vignette');
    if (!v) { v = document.createElement('div'); v.className = 'ride-vignette'; this.floatLayer.prepend(v); }
    v.classList.toggle('on', on);
  }
  // 지나가는 명소 이름: 열기구 바로 아래(땅 위치) 가까이에 있으면 위쪽 가운데 띠로 잠깐 (앞 띠가 사라진 뒤에)
  rideSights(F, p) {
    if (!p.fly || (p.lift || 0) < 0.5 || !this.floatLayer) return;
    F.seen ||= new Set();
    if (this.t - (F.lastSight || -9) < 3.2) return;
    for (const d of this.state?.decor || []) {
      if (!SIGHTS[d.id] || F.seen.has(d.id)) continue;
      const c = centerOf(d), dx = iso.x(c.i, c.j) - p.gx, dy = (iso.y(c.i, c.j) - p.gy) * 2;
      if (Math.hypot(dx, dy) > 46) continue;
      F.seen.add(d.id); F.lastSight = this.t;
      const name = this.state?.decorCatalog?.find((x) => x.id === d.id)?.name;
      if (name) this.sightBanner(`${SIGHTS[d.id]} ${tr(name)}`);
      return;
    }
    const hx = iso.x(HOUSE.i + HOUSE.w / 2, HOUSE.j + HOUSE.d / 2), hy = iso.y(HOUSE.i + HOUSE.w / 2, HOUSE.j + HOUSE.d / 2);
    if (!F.seen.has('house') && Math.hypot(hx - p.gx, (hy - p.gy) * 2) < 46) { F.seen.add('house'); F.lastSight = this.t; this.sightBanner(`🏡 ${tr('농가')}`); }
  }
  sightBanner(text) {
    const el = document.createElement('div');
    el.className = 'sight-banner';
    el.textContent = text;
    this.floatLayer.append(el);
    setTimeout(() => el.remove(), 3100);
  }
  followCam(dt) {
    const F = this.follow;
    this.rideVignette(F?.balloon != null);
    if (F?.train) { // 🚝 열차 가운데를 따라감. 조금 당겨서 보고, 지나가는 명소 이름도
      const m = (this.trains?.[F.n] || this.trains?.[0])?.mid;
      if (!m) { this.follow = null; return; }
      F.t += dt;
      const c = this.cam, k = 1 - Math.exp(-dt * (F.t < 1.5 ? 2.5 : 6));
      c.z += (Math.max(zMin(), Math.min(Z_MAX, RIDE_Z.train)) - c.z) * (1 - Math.exp(-dt * 1.5));
      const x = iso.x(m.i, m.j), gy = iso.y(m.i, m.j) - this.liftAt(m.i, m.j), y = gy - RAIL.h - this.riseAt(m.i, m.j); // 🏞️ 언덕 위 선로면 그 높이로 · 지붕 넘기도
      this.rideSights(F, { fly: true, lift: 1, gx: x, gy });
      const cx = c.x + W / 2 / c.z, cy = c.y + H / 2 / c.z;
      c.x = cx + (x - cx) * k - W / 2 / c.z;
      c.y = cy + (y - cy) * k - H / 2 / c.z;
      this.camChanged();
      return;
    }
    if (F?.balloon != null) {
      const p = this.balloonAt?.[F.balloon];
      F.t += dt;
      if (!p || (!p.fly && F.t > 3)) { this.follow = null; return; }
      const c = this.cam, k = 1 - Math.exp(-dt * (F.t < 1.5 ? 2.5 : 5));
      // 높이 뜰수록 넓게 물러나 내려다봄 (p.lift: 0 = 땅, 1 = 가장 높이)
      const zt = Math.max(zMin(), Math.min(Z_MAX, RIDE_Z.near + (RIDE_Z.far - RIDE_Z.near) * (p.lift || 0)));
      c.z += (zt - c.z) * (1 - Math.exp(-dt * (F.t < 2 ? 1.5 : 0.9)));
      this.rideSights(F, p);
      const cx = c.x + W / 2 / c.z, cy = c.y + H / 2 / c.z;
      c.x = cx + (p.x - cx) * k - W / 2 / c.z;
      c.y = cy + (p.y - cy) * k - H / 2 / c.z;
      this.camChanged();
      return;
    }
    if (F?.pet != null) { // 🐾 펫 보기: 그 펫을 따라감 (화면을 끌면 그만둠)
      const g = [...(this.pets?.values() || [])].find((o) => o.uid === F.pet);
      F.t += dt;
      if (!g) { this.follow = null; return; }
      const { x: wx, y: wy } = this.petXY(g), c = this.cam;
      const k = 1 - Math.exp(-dt * (F.t < 1.2 ? 4 : 8));
      if (F.t < 1.5) c.z += (Math.max(F.z0, Math.min(Z_MAX, 2)) - c.z) * k;
      const cx = c.x + W / 2 / c.z, cy = c.y + H / 2 / c.z;
      c.x = cx + (wx - cx) * k - W / 2 / c.z;
      c.y = cy + (wy - 6 - cy) * k - H / 2 / c.z;
      this.camChanged();
      return;
    }
    const f = F && !F.pt && this.crew.get(F.key);
    if (!F) return;
    if (!f && !F.pt) { this.follow = null; return; }
    F.t += dt;
    if (F.pt && F.t > 2) { this.follow = null; return; } // 한 점으로 옮기기는 2초 뒤 끝 (그 뒤엔 자유롭게)
    const c = this.cam, seat = f && f.seat && !f.tgt ? this.seatPose(f) : null;
    const wx = F.pt ? F.pt.x : seat ? seat.x : iso.x(f.i, f.j), wy = F.pt ? F.pt.y : (seat ? seat.y : this.gy(f.i, f.j)) - 10;
    // 너무 멀리 빠져 있으면 조금 당겨서 봄 (처음 1초 동안)
    const zt = Math.max(F.z0, Math.min(Z_MAX, 1.6));
    const k = 1 - Math.exp(-dt * (F.t < 1.2 ? 4 : 8));
    if (F.t < 1.5) c.z += (zt - c.z) * k;
    const cx = c.x + W / 2 / c.z, cy = c.y + H / 2 / c.z;
    c.x = cx + (wx - cx) * k - W / 2 / c.z;
    c.y = cy + (wy - cy) * k - H / 2 / c.z;
    this.camChanged();
  }
  // 이름을 숨길 때 일꾼 이름: 'Claude 1' · 'Codex 2' (번호는 왼쪽 일꾼 카드 순서)
  maskName(f) {
    const n = [...this.crew.values()].filter((x) => x.key !== 'me' && !x.guest).indexOf(f) + 1;
    return `${f.ai === 'codex' ? 'Codex' : 'Claude'} ${n}`;
  }
  // 일꾼끼리 붙어 서면 이름표가 겹침. TAG_GROUP명 이상 겹치면 맨 앞(화면 아래)에 선 일꾼 이름 하나로 '누구 외 n명'(나머지는 숨김),
  // 그보다 적게 겹치면 위에 있는 것부터 놓고 겹친 만큼 아래로 내림. 마우스를 올린·따라가는 일꾼은 묶지 않고 제 이름표 그대로
  spreadTags() {
    const items = [...this.crew.values()].filter((f) => f.tag).map((f) => { // 말풍선 뜬 일꾼(이름표 잠깐 숨김)도 무리 수에는 셈
      const r = f.tag.getBoundingClientRect(), was = parseFloat(f.tag.style.marginTop) || 0;
      return { f, el: f.tag, l: r.left, r: r.right, t: r.top - was, h: r.height };
    });
    // 겹침: 처음 묶일 땐 딱 겹쳐야 하고, 이미 같은 무리였으면 TAG_KEEP px 떨어질 때까지 그대로 (걸으며 들썩여 묶였다 풀렸다 깜빡이지 않게 · 이슈 #32)
    const hit = (a, b) => {
      const k = a.f.tagGrp && a.f.tagGrp === b.f.tagGrp ? TAG_KEEP : 0;
      return a.l < b.r - 2 + k && b.l < a.r - 2 + k && a.t < b.t + b.h + 1 + k && b.t < a.t + a.h + 1 + k;
    };
    const own = (it) => it.f.key === this.hoverWorker || it.f.key === this.follow?.key;
    // 묶음 고르기: 지난번 대표부터(깜빡이지 않게), 그다음 앞에 선 일꾼부터
    const order = items.filter((it) => !own(it)).sort((a, b) => (b.f.tagMore ? 1 : 0) - (a.f.tagMore ? 1 : 0) || b.t - a.t);
    const used = new Set(), more = new Map(), grpOf = new Map(); // grpOf: 일꾼 → 그 무리 대표
    for (const s0 of order) {
      if (used.has(s0) || (s0.f.bubble && !s0.f.tagMore)) continue; // 대표는 이름표가 보이는 일꾼 (지난번 대표는 말풍선이 떠도 그대로 — 대표가 바뀌며 이름이 깜빡이지 않게)
      // 겹침이 사슬처럼 이어진 무리 전체 (한자리에 몰린 일꾼들이 이름표 하나로)
      const mem = [];
      for (let q = [s0], k = 0; k < q.length; k++) for (const o of order) if (o !== s0 && !used.has(o) && !mem.includes(o) && hit(q[k], o)) { mem.push(o); q.push(o); }
      if (mem.length + 1 < TAG_GROUP) continue;
      used.add(s0); for (const o of mem) { used.add(o); grpOf.set(o, s0); }
      more.set(s0, mem.length); grpOf.set(s0, s0);
    }
    // 무리가 풀려도 TAG_HOLD 초 동안은 지난 무리 그대로 (잠깐 스쳐 떨어졌다 다시 붙는 동안 이름표가 튀지 않게)
    const now = performance.now() / 1000, held = new Set();
    for (const r0 of items) {
      if (!r0.f.tagMore || more.has(r0) || used.has(r0) || own(r0) || now - (r0.f.tagGrpAt || 0) > TAG_HOLD) continue;
      const mem = items.filter((it) => it !== r0 && it.f.tagGrp === r0.f.key && !used.has(it) && !own(it));
      if (mem.length + 1 < TAG_GROUP) continue;
      more.set(r0, mem.length); used.add(r0); for (const o of mem) { used.add(o); grpOf.set(o, r0); }
      grpOf.set(r0, r0); held.add(r0);
    }
    for (const it of items) { const r0 = grpOf.get(it); it.f.tagGrp = r0 ? r0.f.key : null; if (r0 && !held.has(r0)) it.f.tagGrpAt = now; }
    for (const it of items) { it.f.tagMore = more.get(it) || 0; it.f.tagHide = used.has(it) && !more.has(it); }
    const tags = items.filter((it) => !it.f.tagHide && !it.f.bubble);
    for (const it of items) if (it.f.tagHide && it.el.style.marginTop) it.el.style.marginTop = '';
    if (tags.length < 2) { for (const it of tags) if (it.el.style.marginTop) it.el.style.marginTop = ''; return; }
    tags.sort((a, b) => a.t - b.t);
    const placed = [];
    for (const it of tags) {
      let top = it.t;
      for (let moved = true; moved;) {
        moved = false;
        for (const p of placed) {
          if (it.l < p.r - 2 && p.l < it.r - 2 && top < p.top + p.h + 1 && p.top < top + it.h) { top = p.top + p.h + 1; moved = true; }
        }
      }
      placed.push({ ...it, top });
      const m = `${Math.round(top - it.t)}px`;
      if (it.el.style.marginTop !== (m === '0px' ? '' : m)) it.el.style.marginTop = m === '0px' ? '' : m;
    }
  }
  // 왼쪽 뱃지 목록용: 밖에 나와 있는 Claude 일꾼과 지금 하는 일
  crewList() {
    const jobs = this.state?.jobs || [];
    return [...this.crew.values()].filter((f) => f.key !== 'me' && !f.guest).map((f) => {
      const job = jobs.find((j) => j.worker === f.key);
      const st = f.goingHome ? 'home' : job ? (job.kind === 'tend' ? (job.pen === 'cow-pen' ? 'tendCow' : 'tendCoop') : job.kind) : f.seat && this.state?.decor?.find((d) => d.uid === f.seat.uid)?.id === 'hammock' ? 'nap'
        : f.rest === 'snack' ? 'snack' : f.rest ? 'rest' : f.seat ? 'sit' : f.tgt ? 'walk' : 'idle';
      // done: Claude 쪽 일(턴)이 끝나 퇴근을 기다리는 일꾼 — 그 밖엔 Claude 가 일하는 중 (농장에 밭일이 없어 쉬어도)
      return { key: f.key, project: f.project, label: f.label || '', ai: f.ai || 'claude', hat: HATS[f.hat] || HATS[0], st, following: this.follow?.key === f.key, done: !!f.rest && f.rest !== 'snack', leaveAt: f.leaveAt || 0 };
    });
  }
  // 🚶 왼쪽 뱃지 목록용: 구경 온 손님 (들어온 순)
  guestList() {
    return [...this.crew.values()].filter((f) => f.guest).map((f) => ({
      key: f.key, name: f.guestName || '', hat: HATS[f.hat] || HATS[0],
      st: f.goingHome ? 'leave' : f.seat && this.state?.decor?.find((d) => d.uid === f.seat.uid)?.id === 'hammock' ? 'nap' : f.seat ? 'sit' : f.tgt ? 'walk' : 'idle', following: this.follow?.key === f.key,
    }));
  }
  camHome() {
    Object.assign(this.cam, { z: 1, x: HOME.x - W / 2, y: HOME.y - H / 2 });
  }
  resetCam() {
    this.follow = null;
    this.camHome();
    this.camChanged();
  }
  // 브라우저 창 크기(CSS px)와 배율(논리 px 1 = CSS px cssScale) → 캔버스 크기. 화면 가운데는 유지
  setSize(cssW, cssH, cssScale) {
    this.cssScale = cssScale;
    const c = this.cam, cx = c.x + W / 2 / c.z, cy = c.y + H / 2 / c.z;
    W = cssW / cssScale;
    H = cssH / cssScale;
    c.x = cx - W / 2 / c.z;
    c.y = cy - H / 2 / c.z;
    this.clampCam();
    this.setScale(cssScale);
  }
  // 월드 좌표 → 화면 비율(%) (말풍선·떠오르는 숫자용)
  screenPct(x, y) {
    return { l: ((x - this.cam.x) * this.cam.z / W) * 100, t: ((y - this.cam.y) * this.cam.z / H) * 100 };
  }

  // 현재 배율로 SVG 를 한 번씩 비트맵으로 만들어 둔다
  // 그림을 지금 배율로 다시 만듦. 처음·계절이 바뀔 때는 한 번에, 확대·축소 뒤엔 rasterizeSoon 으로 나눠서
  rasterize() {
    this.rasterJob = null;
    for (const _ of this.rasterSteps()); // eslint-disable-line no-unused-vars
  }
  // 🔍 확대·축소 뒤: 그림 수백 장을 한 번에 다시 만들면 0.1~0.3초 멈칫 → 장면마다 몇 ms 씩 나눠 바꿈 (그동안은 예전 그림을 늘려 그림)
  rasterizeSoon() { this.rasterJob = this.rasterSteps(true); }
  //   그림을 새로 만들면 그래픽카드가 따로 일을 더 해서(올려 보내기) 시간만 재면 모자람 → 장면마다 그림 3장까지
  pumpRaster(ms = 4, n = 3) {
    const end = performance.now() + ms;
    while (this.rasterJob && n-- > 0 && performance.now() < end) if (this.rasterJob.next().done) this.rasterJob = null;
  }
  // 일러스트 나무·장식 한 장을 지금 배율로. season 'moss': 🍄 이끼 숲 안의 것 — 눈·단풍 입히기 전 그림에 이끼 빛
  treeSprite(name, v, k, season = this.season, imgs = this.spriteImgs) {
    const S = this.spriteMeta.scale;
    // 겨울엔 잎 나무·덤불을 겨울 그림으로 (원래 그림과 같은 높이로 맞춤)
    const wk = seasonTreeArt(season, name, v);
    const key = wk || v.img, t = IMG_TREES[key], img = imgs[`img-tree-${key}`], ref = imgs[`img-tree-${v.img}`];
    const s = wk ? img.height / ((v.w * ref.height) / ref.width) : img.width / v.w;
    const lw = img.width / s, lh = img.height / s;
    const c = document.createElement('canvas');
    // 원본보다 크게 래스터화해 봐야 선명해지지 않으니 원본 크기까지만 (아주 큰 나무가 메모리를 많이 먹지 않게)
    const kk = Math.min(k, img.width / lw);
    c.width = Math.ceil(lw * kk); c.height = Math.ceil(lh * kk);
    const cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    const f = wk ? '' : [v.filter, treeFilter(season, name, v)].filter(Boolean).join(' ');
    if (f) cx.filter = f;
    if (v.flip) { cx.translate(c.width, 0); cx.scale(-1, 1); }
    cx.drawImage(img, 0, 0, c.width, c.height);
    const ax = (v.flip ? img.width - t.ax : t.ax) / s;
    return { c, w: lw, h: lh, ax, ay: t.ay / s, ds: 1, m: { r: lw * t.crown * S } };
  }
  // 🍄 이끼 숲 안의 그림 모음: 없는 것은 this.sp 그대로 비침 (Object.create). 배율이 바뀌면 한 장면에 하나씩 다시 만듦
  greenSp(name) {
    const G = (this.spGreen ||= Object.create(this.sp)), v = TREE_VARIANTS[name], k = this.k * this.rz;
    if (!v || IMG_TREES[v.img].raw || !this.origImgs?.[`img-tree-${v.img}`]) return G;
    const had = Object.hasOwn(G, name) ? G[name] : null;
    if (!had || (had.k !== k && this.greenAt !== this.t)) { if (had) this.greenAt = this.t; G[name] = { ...this.treeSprite(name, v, k, 'moss', this.origImgs), k }; }
    return G;
  }
  drawGateParts(draw, tr) {
    for (const [a, b, base] of [[-60, -6, -8], [-6, 6, 6], [6, 60, 16]]) draw.push({ base: tr.y + base, f: () => {
      const s = this.greenSp(tr.name)[tr.name]; if (!s) return;
      const k = s.c.width / s.w, x0 = Math.max(0, Math.round((s.ax + a) * k)), x1 = Math.min(s.c.width, Math.round((s.ax + b) * k) + (b < 60 ? 1 : 0)); // 이음새가 안 보이게 1px 겹침
      this.ctx.drawImage(s.c, x0, 0, x1 - x0, s.c.height, tr.x - s.ax + x0 / k, tr.y - s.ay, (x1 - x0) / k, s.h);
    } });
  }
  drawGreen(name, x, y) { const keep = this.sp; this.sp = this.greenSp(name); this.drawSprite(name, x, y); this.sp = keep; }
  // 그 안의 장식은 겨울·가을에도 눈과 단풍 없이: fn 이 도는 동안만 원본 그림·봄으로 바꿔 끼움
  inGreen(name, fn) {
    const keep = [this.sp, this.partCache, this.spriteImgs, this.season];
    this.sp = this.greenSp(name); this.partCache = (this.greenParts ||= {}); this.spriteImgs = this.origImgs; this.season = 'spring';
    try { return fn(); } finally { [this.sp, this.partCache, this.spriteImgs, this.season] = keep; }
  }
  fenceKitArts(kind, K, k, imgs) {
    const r = Math.min(1, K.s * k * 1.5), pre = (name, P, dark) => {
      const img = imgs[`img-tree-fence-${kind}-${name}`];
      if (!img?.width) return null;
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * r)); c.height = Math.max(1, Math.round(img.height * r));
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, 0, 0, c.width, c.height);
      cx.globalCompositeOperation = 'source-atop';
      cx.scale(r, r);
      const m = P.xr != null ? (P.yr - P.yl) / (P.xr - P.xl) : 0, y0 = P.xr != null ? P.yl - m * P.xl : P.ay, fade = img.height * 0.42;
      cx.transform(1, m, 0, 1, 0, 0); // 밑선 y = y0 + m·x 를 따라
      const gr = cx.createLinearGradient(0, y0 - fade, 0, y0 + img.height * 0.12);
      gr.addColorStop(0, 'rgba(20,32,14,0)'); gr.addColorStop(0.6, `rgba(20,32,14,${dark * 0.45})`); gr.addColorStop(1, `rgba(20,32,14,${dark})`);
      cx.fillStyle = gr; cx.fillRect(-img.width, y0 - fade, img.width * 3, fade + img.height);
      return c;
    };
    const wd = K.rails ? 0 : 0.55;
    return { kit: K, r, post: pre('post', K.post, 0.5), a: pre('wall-a', K.a, wd), b: pre('wall-b', K.b, wd), gate: pre('gate', K.gate, K.rails ? 0.15 : 0.35) };
  }
  bridgeKitArts(kind, rb, imgs) {
    const A = { r: rb };
    for (const p of Object.keys(BRIDGE_PIECES)) {
      const img = imgs[`img-tree-bridge-${kind}-${p}`];
      if (!img?.width) continue;
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * rb)); c.height = Math.max(1, Math.round(img.height * rb));
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, 0, 0, c.width, c.height);
      A[p] = c;
    }
    return A;
  }
  // 🍄 이끼 숲에 놓은 울타리·다리: 겨울에도 눈 없는 조각 (종류마다 배율이 바뀔 때만)
  greenArts(what, kind) {
    const k = this.k * this.rz, key = `${what}:${kind}`, C = (this.greenKit ||= {}), hit = C[key];
    if (hit?.k === k) return hit.A;
    C[key] = { k, A: what === 'fence' ? this.fenceKitArts(kind, FENCE_KIT[kind], k, this.origImgs) : this.bridgeKitArts(kind, Math.min(1, (k / 8) * 1.5), this.origImgs) };
    return C[key].A;
  }
  *rasterSteps(soft = false) {
    const k = this.k * this.rz;
    const S = this.spriteMeta.scale;
    this.sp ||= {}; // 비우지 않고 하나씩 바꿔 끼움 (나눠 만드는 동안에도 모든 그림이 있게)
    // 나눠 만들 때는 방금 화면에 그린 그림부터 (보이는 것이 먼저 선명해지게)
    if (soft) yield* this.groundSteps(true); // 화면 대부분인 바닥부터
    const seen = soft && this.spSeen, first = (list) => (seen ? [...list.filter(([n]) => seen.has(n)), ...list.filter(([n]) => !seen.has(n))] : list);
    for (const [name, m] of first(Object.entries(this.spriteMeta.sprites))) {
      const ds = scaleOf(name);
      const lw = (m.w / S) * ds, lh = (m.h / S) * ds;
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(lw * k));
      c.height = Math.max(1, Math.ceil(lh * k));
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(this.spriteImgs[name], 0, 0, c.width, c.height);
      this.sp[name] = { c, w: lw, h: lh, ax: (m.ax / S) * ds, ay: (m.ay / S) * ds, ds, m };
      yield;
    }
    // 일러스트 나무
    for (const [name, v] of first(Object.entries(TREE_VARIANTS))) {
      if (IMG_TREES[v.img].raw) continue;
      this.sp[name] = this.treeSprite(name, v, k);
      yield;
    }
    // 울타리 한 칸: 이미지 속 가운데 기둥(A) → 오른쪽 기둥(B) 구간을 잘라 쓴다
    {
      // 울타리 그림 한 장 → 한 칸 몸통(시작 기둥 포함)·기둥만. 기둥 밑동(ax,ay)→다음 기둥 밑동(bx,by) 이 아이소 한 변(16, 8)이 되게
      const make = (img, F) => {
        if (!img) return null;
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
        return { span: cut(F.x1), post: F.postX1 ? cut(F.postX1) : null, shear };
      };
      this.fenceArt = make(this.spriteImgs['img-tree-fence'], { x0: 262, y0: 100, x1: 488, y1: 382, ax: 303, ay: 333, bx: 525, by: 400, postH: 223, postX1: 342 });
      const fenceArts = {}; // 다 만든 뒤 한 번에 바꿔 끼움 (나눠 만드는 동안 빈 울타리가 보이지 않게)
      // 꾸미기 울타리 조각: 화면 배율에 맞춰 미리 줄여 둠 (r = 줄인 비율, 그릴 때 1/r 로 되돌림)
      for (const [kind, K] of Object.entries(FENCE_KIT)) {
        // 밑동 그늘: 땅에 가까울수록 어둡게 (벽은 비스듬한 밑선을 따라, 기둥은 밑면 위로) — 그림 위에만 (source-atop)
        yield;
        fenceArts[kind] = this.fenceKitArts(kind, K, k, this.spriteImgs);
      }
      this.fenceArts = fenceArts;
      // 🚝 모노레일 그림: 놓을 폭(논리 px)의 화면 배율 1.5배로 미리 줄여 둠. { c: 캔버스, a: 그림 가로세로 비율(세로/가로) }
      const railArts = {};
      for (const t of Object.keys(RAIL_THEMES)) {
        const A = {};
        for (const p of RAIL_PARTS) {
          const img = this.spriteImgs[`img-tree-rail-${t}-${p}`];
          if (!img?.width) continue;
          const w = RAIL_PIECES[p]?.w || RAIL_CARS[p.replace(/-lit$/, '')] || RAIL_PIECES.straight.w, r = Math.min(1, (w * k * 1.5) / img.width);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * r)); c.height = Math.max(1, Math.round(img.height * r));
          const cx = c.getContext('2d');
          cx.imageSmoothingQuality = 'high';
          cx.drawImage(img, 0, 0, c.width, c.height);
          A[p] = { c, a: img.height / img.width, iw: img.width };
          yield;
        }
        if (A.straight && A['car-a']) {
          // 맞춘 자리는 그림에만 달렸으니 한 번만 잼 (화면 배율이 바뀔 때마다 다시 만들지 않게)
          const fit = (this.railFitCache ||= {})[t] ||= this.railFit(t);
          for (const [p, at] of Object.entries(fit)) if (A[p]) A[p].at = at;
          railArts[t] = A;
        }
      }
      this.railArts = railArts;
      // 🌉 다리 조각: 그림 1px = 1/8 논리 px → 화면 배율에 맞춰 미리 줄여 둠
      const bridgeArts = {};
      const rb = Math.min(1, (k / 8) * 1.5);
      for (const kind of BRIDGE_KINDS) {
        bridgeArts[kind] = this.bridgeKitArts(kind, rb, this.spriteImgs);
        yield;
      }
      this.bridgeArts = bridgeArts;
    }
    // 일러스트 건물: 왼쪽 벽 밑변 길이 = 발자국 w 타일이 되도록 축소하고, 뒤쪽 모서리(i,j)를 앵커로
    for (const [name, b] of Object.entries(IMG_BUILDINGS)) {
      const img = this.spriteImgs[`img-${name}`];
      // 그림 크기는 뒤집기 전 원래 발자국 × 그 단계 배율 (지금 BLD 값은 뒤집기·단계에 따라 바뀌므로 쓰지 않음)
      const base = BLD_SIZE[name.replace(/-\d+$/, '')], gr = BLD_GROW[name] || 1, w = base.w * gr, d = base.d * gr;
      let s, axp, ayp; // 이미지 px / 논리 px, 뒤쪽 모서리(이미지 px)
      if (b.right) {
        s = (b.right[0] - b.left[0]) / ((w + d) * 16);
        axp = (b.left[0] + b.right[0]) / 2 - (w - d) * 8 * s;
        ayp = (b.left[1] + b.right[1]) / 2 - (w + d) * 4 * s;
      } else {
        s = (b.front[0] - b.left[0]) / (w * 16);
        axp = b.front[0] - (w - d) * 16 * s; ayp = b.front[1] - (w + d) * 8 * s;
      }
      const lw = img.width / s, lh = img.height / s;
      const c = document.createElement('canvas');
      c.width = Math.ceil(lw * k); c.height = Math.ceil(lh * k);
      const cx = c.getContext('2d', /^house(-\d+)?$/.test(name) ? { willReadFrequently: true } : undefined); // 🏠 창문 불빛을 픽셀로 읽음 → 처음부터 CPU 캔버스로 (GPU 에서 다시 읽느라 0.2초 멈칫하지 않게)
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, 0, 0, c.width, c.height);
      const rel = ([x, y]) => [((x - axp) / s) * S, ((y - ayp) / s) * S];
      const sp = { c, w: lw, h: lh, ax: axp / s, ay: ayp / s, ds: 1, m: { glows: b.glows.map(rel), smoke: b.smoke && rel(b.smoke), guest: b.guest && rel(b.guest), tower: b.tower } };
      if (/^house(-\d+)?$/.test(name)) sp.panes = windowPanes(c, b.glows, c.width / img.width, b.lamps);
      this.sp[name] = sp;
      this.sp[`${name}-night`] = sp;
      yield;
    }
    if (!soft) yield* this.groundSteps();
  }

  // 건물 그림 이름: 업그레이드 레벨에 맞는 단계 (barn → barn-2 …)
  // 그림 단계를 정하는 값: 농가는 증축 단계, 나머지는 업그레이드 레벨
  bldLevel(name, s = this.state) { return name === 'house' ? s?.houseTier || 1 : s?.upgrades?.find?.((u) => u.id === name)?.level; }
  bldArt(name) {
    const t = tierOf(name, this.bldLevel(name));
    return t > 1 && this.sp[`${name}-${t}`] ? `${name}-${t}` : name;
  }
  // 움직이는 장식 조각 만들기: 정지층(움직이는 부분을 뺀 것) · 움직이는 층 · 앞 덮개층 (처음 한 번)
  partsOf(name) {
    this.partCache ||= {};
    const s = this.sp[name], hit = this.partCache[name];
    // 확대·축소로 그림(s.c)을 새 해상도로 다시 만들었으면 조각도 다시 (예전 작은 조각을 늘려 그리면 흐려짐)
    if (hit && hit.src === s?.c) return hit;
    const img = this.spriteImgs[`img-tree-${name}`], P = PARTS[name] || (ARCH_SPLIT[name] && { kind: 'split', move: ARCH_SPLIT[name].far, mask: ARCH_SPLIT[name].mask });
    if (!s || !img || !P) return hit || null;
    if (P.mask) { // 먼 층을 마스크 그림으로 가름: 그림이 아직 안 왔으면 불러 두고 그동안은 통째로
      const mk = (this.maskImgs ||= {})[P.mask] ||= Object.assign(new Image(), { src: P.mask });
      if (!mk.complete || !mk.naturalWidth) return null;
      const cut = (op) => { const c = document.createElement('canvas'); c.width = s.c.width; c.height = s.c.height; const g = c.getContext('2d'); g.drawImage(s.c, 0, 0); g.globalCompositeOperation = op; g.drawImage(mk, 0, 0, c.width, c.height); return c; };
      const o = { far: cut('destination-in'), near: cut('destination-out') }, sd = ARCH_SPLIT[name]?.sides;
      if (sd) { // 양옆 기둥 아랫부분을 앞층에서 떼어 따로
        const r = s.c.width / img.width, side = document.createElement('canvas');
        side.width = s.c.width; side.height = s.c.height;
        const g = side.getContext('2d'), boxes = [[0, sd.y * r, sd.l * r, side.height], [sd.r * r, sd.y * r, side.width - sd.r * r, side.height]];
        for (const [bx, by, bw, bh] of boxes) g.drawImage(o.near, bx, by, bw, bh, bx, by, bw, bh);
        const ng = o.near.getContext('2d');
        for (const b of boxes) ng.clearRect(...b);
        o.side = side;
      }
      return ((o2) => ((o2.src = s.c), (this.partCache[name] = o2)))(o);
    }
    const r = s.c.width / img.width, keep = (o) => ((o.src = s.c), (this.partCache[name] = o));
    if (P.kind === 'warp') return keep(this.warpParts(s, P, r));
    const layer = (poly, minus) => {
      const c = document.createElement('canvas');
      c.width = s.c.width; c.height = s.c.height;
      const g = c.getContext('2d');
      const path = (pts) => { g.beginPath(); pts.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x * r, y * r)); g.closePath(); };
      if (poly) { path(poly); g.save(); g.clip(); g.drawImage(s.c, 0, 0); g.restore(); } else g.drawImage(s.c, 0, 0);
      for (const m of minus) { if (!m) continue; g.globalCompositeOperation = 'destination-out'; path(m); g.fill(); g.globalCompositeOperation = 'source-over'; }
      return c;
    };
    if (P.kind === 'split') return keep({ far: layer(P.move, []), near: layer(null, [P.move]) });
    return keep({
      base: layer(null, P.keep ? [] : [P.move]),
      move: layer(P.move, [P.over]),
      over: P.over && layer(P.over, []),
      px: (P.pivot[0] * r) / (s.c.width / s.w), py: (P.pivot[1] * r) / (s.c.height / s.h), // 논리 px (그림 왼쪽 위 기준)
    });
  }
  // 휘는 장식: 영역 안 픽셀을 '테두리에선 0, 안쪽일수록 크게' 밀어낸 프레임들을 미리 만들어 둠.
  // 밀려난 자리는 옆 픽셀을 끌어와 채우므로 빈틈·두 겹이 생기지 않고, 고리(테두리)에 묶인 밧줄도 끊기지 않음
  warpParts(s, P, r) {
    const W = s.c.width, H = s.c.height, N = 24;
    const src = s.c.getContext('2d').getImageData(0, 0, W, H).data;
    const poly = P.move.map(([x, y]) => [x * r, y * r]);
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    const mask = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = inside(x + 0.5, y + 0.5) ? 1 : 0;
    // 테두리까지 거리 (두 번 훑는 근사 거리)
    const D = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (!mask[i]) D[i] = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!mask[i]) continue;
      if (x > 0) D[i] = Math.min(D[i], D[i - 1] + 1);
      if (y > 0) D[i] = Math.min(D[i], D[i - W] + 1, x > 0 ? D[i - W - 1] + 1.414 : 1e9, x < W - 1 ? D[i - W + 1] + 1.414 : 1e9);
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x; if (!mask[i]) continue;
      if (x < W - 1) D[i] = Math.min(D[i], D[i + 1] + 1);
      if (y < H - 1) D[i] = Math.min(D[i], D[i + W] + 1, x < W - 1 ? D[i + W + 1] + 1.414 : 1e9, x > 0 ? D[i + W - 1] + 1.414 : 1e9);
    }
    // 휘는 정도: 테두리에서 0 → 안쪽 margin 만큼 들어가면 1, 그리고 두 고리 사이 가운데일수록 큼
    const [[lx, ly], [rx, ry]] = P.ends.map(([x, y]) => [x * r, y * r]);
    const ex = rx - lx, ey = ry - ly, el2 = ex * ex + ey * ey, M = P.margin * r;
    const wgt = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!mask[i]) continue;
      const e = Math.min(1, D[i] / M), edge = e * e * (3 - 2 * e);
      const u = Math.max(0, Math.min(1, ((x - lx) * ex + (y - ly) * ey) / el2));
      wgt[i] = edge * Math.sin(Math.PI * u);
    }
    const mk = (fill) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const im = g.createImageData(W, H); fill(im.data); g.putImageData(im, 0, 0); return c; };
    // 정지층: 영역 밖만
    const base = mk((o) => { for (let i = 0; i < W * H; i++) if (!mask[i]) for (let k = 0; k < 4; k++) o[i * 4 + k] = src[i * 4 + k]; });
    const at = (x, y, k) => { x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y)); return src[(y * W + x) * 4 + k]; };
    const frames = [];
    for (let f = 0; f < N; f++) {
      const sv = Math.sin((f / N) * Math.PI * 2), A = P.amp * r * sv;
      const dx = P.dir[0] * A, dy = P.dir[1] * A - Math.abs(sv) * P.amp * r * 0.25; // 끝으로 갈수록 살짝 들림
      frames.push(mk((o) => {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = y * W + x; if (!mask[i]) continue;
          // 거꾸로 따라가기: 이 자리에 올 픽셀은 (x - d, y - d) 에서 옴 (양선형 보간)
          const sx = x - dx * wgt[i], sy = y - dy * wgt[i], x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
          for (let k = 0; k < 4; k++) {
            const a = at(x0, y0, k) * (1 - fx) + at(x0 + 1, y0, k) * fx, b = at(x0, y0 + 1, k) * (1 - fx) + at(x0 + 1, y0 + 1, k) * fx;
            o[i * 4 + k] = a * (1 - fy) + b * fy;
          }
        }
      }));
    }
    return { base, frames };
  }
  // 소품 더미를 한자리에 통째로 그림 (꾸미기 미리보기·강조용. 실제 농장에선 조각마다 깊이를 따로 줌)
  // 🔲 여러 그림에 같은 필터: 그림마다 ctx.filter 를 켜고 그리면 그릴 때마다 화면만 한 임시 판을 만들어서
  // 닭장 쪽처럼 46개를 고르면 한 프레임이 200ms 넘게 걸렸음 → 필터 없이 따로 한 장(같은 변환)에 모아 그리고, 그 한 장에만 필터를 한 번 걸어 얹음.
  // (필터의 번짐 길이는 변환과 상관없이 장치 픽셀이라 따로 그려 얹어도 모양이 같음)
  drawFiltered(filter, alpha, draw) {
    const main = this.ctx, cv = main.canvas, L = (this.fxLayer ||= document.createElement('canvas'));
    if (L.width !== cv.width || L.height !== cv.height) Object.assign(L, { width: cv.width, height: cv.height });
    const g = (this.fxCtx ||= L.getContext('2d'));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, L.width, L.height);
    g.setTransform(main.getTransform());
    this.ctx = g;
    try { draw(); } finally { this.ctx = main; }
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.globalAlpha = alpha;
    main.filter = filter;
    main.drawImage(L, 0, 0);
    main.restore();
  }
  drawPile(id, art, x, y, flip) {
    for (const [oi, oj, up] of PILES[id]) {
      const [a, b] = flip ? [oj, oi] : [oi, oj];
      this.drawSprite(art, x + (a - b) * 16, y + (a + b) * 8 - up, flip);
    }
  }
  drawLayer(name, c, x, y, flip) {
    const s = this.sp[name], ctx = this.ctx;
    ctx.save(); ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(c, -s.ax, -s.ay, s.w, s.h);
    ctx.restore();
  }
  // value: spin 이면 각도(세로축 회전), sway·rock 이면 기울기(라디안), warp 면 0~1 박자
  drawParts(name, x, y, flip, value) {
    const s = this.sp[name], L = this.partsOf(name);
    if (!L) return this.drawSprite(name, x, y, flip);
    const ctx = this.ctx, kind = PARTS[name].kind;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.translate(-s.ax, -s.ay);
    if (kind === 'warp') {
      const f = L.frames[Math.floor((((value % 1) + 1) % 1) * L.frames.length)];
      ctx.drawImage(L.base, 0, 0, s.w, s.h);
      ctx.drawImage(f, 0, 0, s.w, s.h);
      ctx.restore();
      return;
    }
    ctx.drawImage(L.base, 0, 0, s.w, s.h);
    ctx.save();
    ctx.translate(L.px, L.py);
    if (kind === 'spin') { const c = Math.cos(value); ctx.scale(Math.sign(c || 1) * Math.max(0.12, Math.abs(c)), 1); } // 옆을 볼 때도 얇게 보이게
    else ctx.rotate(value);
    ctx.translate(-L.px, -L.py);
    ctx.drawImage(L.move, 0, 0, s.w, s.h);
    ctx.restore();
    if (L.over) ctx.drawImage(L.over, 0, 0, s.w, s.h);
    ctx.restore();
  }
  // 🧺 이불 빨래: 빈 건조대 → 이불(장대에 매달린 채 바람에 살랑) → 이불 앞에 오는 틀(앞 다리·빨래집게) 순서로 겹침
  //   이불을 걷고 널 때는 장대 쪽으로 접혀 올라가며 사라지고, 반대로 펼쳐 내려옴 (quiltOn: 0 걷음 ~ 1 널림)
  drawQuilt(d, x, y) {
    const on = this.edit ? 1 : this.quiltOn(d);
    this.drawSprite('quilt-rack-empty', x, y, d.flip);
    const s = this.sp['quilt-rack-cloth'];
    if (on > 0.01 && s) {
      const ctx = this.ctx, K = s.w / QUILT.W, [x0, y0] = QUILT.pole, [ux, uy] = QUILT.axis, nx = -uy, ny = ux;
      const ph = (d.uid % 13) * 0.7, k = this.edit ? 0 : 0.035 * Math.sin(this.t * 1.6 + ph) + 0.015 * Math.sin(this.t * 3.7 + ph * 2); // 바람: 장대에선 0, 밑단으로 갈수록 옆으로
      const q = 1 - on; // 접히는 정도: 장대 쪽으로 눌림
      ctx.save(); ctx.translate(x, y); if (d.flip) ctx.scale(-1, 1); ctx.scale(K, K); ctx.translate(-s.ax / K, -s.ay / K);
      ctx.globalAlpha *= Math.min(1, on * 1.6);
      ctx.translate(x0, y0);
      ctx.transform(1 - q * nx * nx, -q * nx * ny, -q * nx * ny, 1 - q * ny * ny, 0, 0); // 장대 축과 수직인 쪽으로 줄임
      ctx.transform(1 + k * ux * nx, k * uy * nx, k * ux * ny, 1 + k * uy * ny, 0, 0); // 장대에서 먼 만큼 장대 방향으로 밀림
      ctx.translate(-x0, -y0);
      ctx.drawImage(s.c, 0, 0, QUILT.W, (s.h / K));
      ctx.restore();
    }
    this.drawSprite('quilt-rack-over', x, y, d.flip);
  }
  // 이불이 널린 정도 0~1 (걷거나 널고 있으면 그 사이). 처음 보는 건조대는 지금 날씨대로 바로
  quiltOn(d) {
    const st = this.quiltSt?.[d.uid];
    if (!st) return this.weatherTarget() > 0.5 ? 0 : 1;
    if (!st.anim) return st.on ? 1 : 0;
    const u = Math.min(1, Math.max(0, (this.t - st.anim.t0) / QUILT.fold)), e = u * u * (3 - 2 * u);
    return st.anim.to ? e : 1 - e;
  }
  // 비(겨울엔 눈)가 오면 가까운 일꾼이 와서 이불을 걷고, 그치면 다시 넒. 일꾼이 없거나 못 오면 조금 뒤 저절로
  quiltTick() {
    const racks = (this.state?.decor || []).filter((d) => d.id === 'quilt-rack');
    if (!racks.length) return;
    const st = (this.quiltSt ||= {}), want = this.weatherTarget() <= 0.5;
    for (const d of racks) {
      const q = (st[d.uid] ||= { on: want });
      if (q.anim && this.t - q.anim.t0 >= QUILT.fold) { q.on = q.anim.to; q.anim = null; }
      if (q.anim || q.on === want || this.edit) { if (q.on === want) q.job = null; continue; }
      const late = q.job && this.t - q.job.t > 30;
      if (q.job && !late) continue; // 오는 중 (길이 막혀 못 왔으면 30초 뒤 저절로 — 다른 일꾼을 자꾸 부르지 않게)
      const to = seatFront(d);
      const out = this.workersOut(), f = late ? null : out.filter((w) => !w.fall && !w.quilt && !(w.angler && this.t < w.angler.until && w.angler.uid !== d.uid)).sort((a, b) => Math.hypot(a.i - to.i, a.j - to.j) - Math.hypot(b.i - to.i, b.j - to.j))[0];
      // 나와 있는 일꾼이 없으면 바로 · 다들 바쁘면(낚시·놀이) 20초까지 기다렸다가 저절로
      // 다른 이불을 걷는 일꾼이 있으면 그 일꾼이 끝내고 차례로 오게 더 기다림 (한 채를 걷는 사이 나머지가 저절로 접히지 않게)
      if (!f) { q.idle ??= this.t; const wait = out.some((w) => w.quilt) ? 90 : 20; if (late || !out.length || this.t - q.idle > wait) { q.anim = { t0: this.t, to: want }; q.job = null; q.idle = null; } continue; }
      q.idle = null;
      f.seat = null; f.seatGoal = null; f.queue = []; f.path = []; f.tgt = null; f.wait = QUILT.work;
      f.quilt = { uid: d.uid, i: to.i, j: to.j };
      f.angler = { uid: d.uid, until: this.t + 30 }; // 오는 길과 걷는 동안은 밭일을 받지 않음 (밭일은 서버가 그대로)
      q.job = { key: f.key, t: this.t };
      this.walkTo(f, to);
      this.say(pick(want ? SAYINGS.quiltOut : SAYINGS.quiltIn), f, true);
    }
  }
  // 장식별 움직임 값 (uid 로 박자를 조금씩 다르게)
  partValue(d) {
    const t = this.t, ph = (d.uid % 13) * 0.7;
    if (d.id === 'weathervane') {
      // 평소엔 바람 따라 이리저리, 비 오는 날엔 빙글빙글
      return this.state?.weather === 'rain' ? t * 2.4 + ph : 0.7 * Math.sin(t * 0.33 + ph) + 0.3 * Math.sin(t * 1.1 + ph * 2);
    }
    if (d.id === 'swing') {
      // 일꾼이 그네 앞에서 쉬고 있으면 크게 흔들림 (부드럽게 커지고 작아짐)
      const sit = [...this.crew.values()].some((f) => f.seat?.uid === d.uid || (!f.tgt && !f.queue?.length && Math.hypot(f.i - (d.i + 0.5), f.j - (d.j + 1.5)) < 0.9));
      this.swingAmp ||= {};
      const a = this.swingAmp[d.uid] ?? 0.022;
      this.swingAmp[d.uid] = a + ((sit ? 0.065 : 0.022) - a) * 0.02;
      return ((this.partLast ||= {})[d.uid] = this.swingAmp[d.uid] * Math.sin(t * 2.3 + ph)); // 앉은 일꾼이 같은 각도로 흔들리게 남김
    }
    if (d.id === 'rocking-chair') { // 🪑 늘 살짝 까딱, 일꾼이 앉으면 크게 (부드럽게 바뀜)
      const sit = [...this.crew.values()].some((f) => f.seat?.uid === d.uid);
      this.swingAmp ||= {};
      const a = this.swingAmp[d.uid] ?? 0.03;
      this.swingAmp[d.uid] = a + ((sit ? 0.11 : 0.03) - a) * 0.02;
      return ((this.partLast ||= {})[d.uid] = this.swingAmp[d.uid] * Math.sin(t * 1.9 + ph));
    }
    if (d.id === 'hammock') return t / 5.5 + ph / 7; // 5.5초에 한 번 왔다 갔다
    if (d.id === 'world-sapling') { const k = this.state?.weather === 'rain' ? 1.8 : 1; return k * (0.05 * Math.sin(t * 1.1 + ph) + 0.02 * Math.sin(t * 2.7 + ph * 2)); } // 바람에 살랑 (비 오면 더 크게) — drawShear 맨 위 휨
    return 0;
  }
  // 그림을 자르지 않고 휘게: 가로 띠 여러 줄로 나눠 밑동(앵커)은 제자리, 위로 갈수록 더 많이 옆으로 (높이² 비례 → 줄기가 휘어 보임)
  // 띠는 옆으로만 밀리고 위아래로 살짝 겹쳐서 잘린 선이 안 생김. 띠를 따로 만든 한 장(shearCv)에 먼저 모아 화면엔 한 번만 그림
  // (띠마다 화면에 그리면 테두리 빛·필터가 띠마다 붙어 줄무늬가 생김). k: 맨 위가 밀리는 정도(앵커 높이 대비)
  drawShear(name, x, y, flip, k) {
    const s = this.sp[name];
    if (!s) return;
    const c = s.c, N = 40, pad = Math.ceil(c.width * 0.12), ayS = (s.ay / s.h) * c.height; // ayS: 원본 px 앵커 높이
    // 그림 캔버스(s.c)는 확대·계절에 따라 새 크기로 바뀜 → 휜 그림 캔버스도 크기가 다르면 새로 (예전 크기에 그리면 잘리고 자리가 어긋남)
    let cv = (this.shearCv ||= {})[name];
    if (!cv || cv.width !== c.width + pad * 2 || cv.height !== c.height) cv = this.shearCv[name] = Object.assign(document.createElement('canvas'), { width: c.width + pad * 2, height: c.height });
    const o = cv.getContext('2d');
    o.clearRect(0, 0, cv.width, cv.height);
    for (let n = 0; n < N; n++) {
      const sy = (n * c.height) / N, sh = c.height / N, up = Math.max(0, (ayS - (sy + sh / 2)) / ayS);
      o.drawImage(c, 0, sy, c.width, sh + 1, pad + k * ayS * up * up, sy, c.width, sh + 1);
    }
    const q = s.w / c.width, ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(cv, -s.ax - pad * q, -s.ay, cv.width * q, s.h);
    ctx.restore();
  }
  // 🌑 n×n 발자국 밑 그림자: 마름모(가로 2:1)에 맞춘 납작한 원 그라데이션, 가운데 a 에서 가장자리 0
  //   매 프레임 그라데이션을 새로 만들지 않게, 처음 한 번 작은 캔버스에 그려 두고 붙이기만 함 (n·a 마다 하나)
  drawGroundShadow(x, y, n, a) {
    const r = 16 * n * 1.22, key = `${n}|${a}`, K = 4; // K: 논리 px 당 캔버스 px (확대해도 부드럽게)
    const c = ((this.shadowCache ||= new Map()).get(key)) || (() => {
      const cv = document.createElement('canvas'); cv.width = Math.ceil(r * 2 * K); cv.height = Math.ceil(r * K);
      const g2 = cv.getContext('2d'); g2.scale(K, K / 2);
      const g = g2.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0, `rgba(45, 32, 20, ${a})`); g.addColorStop(0.8, `rgba(45, 32, 20, ${a * 0.8})`); g.addColorStop(1, 'rgba(45, 32, 20, 0)');
      g2.fillStyle = g; g2.beginPath(); g2.arc(r, r, r, 0, Math.PI * 2); g2.fill();
      this.shadowCache.set(key, cv); return cv;
    })();
    this.ctx.drawImage(c, x - r, y + 1 - r / 2, r * 2, r);
  }
  drawSprite(name, x, y, flip = false) {
    this.spDrawn?.add(name);
    if (this.edit && SAILS[name]) name = SAILS[name].still;
    if (this.edit && FERRIS[name]) name = FERRIS[name].still;
    if (FERRIS[name]) return this.drawFerris(FERRIS[name], name, x, y, flip);
    if (name === 'observatory' && this.drawObservatory(x, y, flip)) return;
    if (name === 'easel') this.drawEaselCanvas(x, y, flip); // 그림이 먼저, 이젤(집게·틀)이 그 위에
    const s = this.sp[name];
    if (!s) return;
    const ctx = this.ctx;
    if (!flip) ctx.drawImage(s.c, x - s.ax, y - s.ay, s.w, s.h);
    else {
      ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
      ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h);
      ctx.restore();
    }
    if (SAILS[name]) this.drawSails(SAILS[name], x, y, flip, this.sp[name]);
    if (name === 'waterwheel') this.drawWaterWheel(x, y, flip ? -1 : 1, this.wheelSpin?.a || 0, this.wheelSpin?.on ?? true);
    if (name === 'sun-prism' && !this.edit) this.drawPrismGlass(x, y, flip); // 받침 위에 떠 있는 유리 프리즘
    else if (name === 'sun-prism') this.drawPrismGlass(x, y, flip, true);
  }
  // 관람차: 바퀴(뒤) → 받침(다리가 바퀴살 앞) → 곤돌라(늘 아래로 매달림)
  drawFerris(F, name, x, y, flip) {
    const s = this.sp[name], ring = this.spriteImgs[`img-tree-${F.ring}`];
    if (!s || !ring) return;
    const ctx = this.ctx, m = flip ? -1 : 1, hx = x + m * F.hub[0], hy = y + F.hub[1];
    const ang = this.ferrisAngle(F, m);
    // 순서: 받침 전체(뒤 A자 다리·바닥) → 바퀴 → 곤돌라 → 앞 A자 다리·축 머리·매표소 (바퀴가 두 받침 사이에서 돎)
    ctx.save(); ctx.translate(x, y); ctx.scale(m, 1);
    ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h);
    ctx.restore();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    ctx.drawImage(ring, -F.d / 2, -F.d / 2, F.d, F.d);
    ctx.restore();
    const hops = [];
    for (let k = 0; k < F.n; k++) {
      const a = ang + (k + 0.5) * (Math.PI * 2) / F.n, g = this.gondolaArt(F.gondola, k % GONDOLA_HUES.length);
      if (!g) continue;
      const gx = hx + Math.cos(a) * F.r, gy = hy + Math.sin(a) * F.r, sway = Math.sin(this.t * 1.3 + k) * 0.05;
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(sway);
      const P = this.ferrisRiders?.get(k), R = P?.riding?.k === k ? P.riding : null, u = R ? this.t - R.t0 : 0;
      // 🎡 탄 펫: 곤돌라 → 펫(안 의자에 앉아, 기둥 사이·지붕 아래만) → 초록 앞판·문을 한 번 더 (펫 아랫몸이 앞판 뒤로)
      const px = (x) => -F.gw / 2 + (x / g.width) * F.gw, py = (y) => (y / g.height) * F.gh, [wx0, wx1, wy0] = RIDE.win;
      ctx.drawImage(g, -F.gw / 2, 0, F.gw, F.gh);
      if (R) {
        const B = this.sitBox(P.kind), kk = Math.min(1, (px(wx1) - px(wx0)) / B.w), seat = Math.max(py(RIDE.bench), py(wy0) + B.h * kk), ox = (px(wx0) + px(wx1)) / 2 - (P.dir < 0 ? -B.cx : B.cx) * kk;
        if (u >= 0 && u <= F.period) {
          // 밤 등불 자리 (빛은 밤 빛 그리기에서): 곤돌라 안 가운데
          if (this.ferrisLitT !== this.t) { this.ferrisLit = []; this.ferrisLitT = this.t; }
          this.ferrisLit.push({ x: gx - Math.sin(sway) * F.gh * 0.55, y: gy + Math.cos(sway) * F.gh * 0.55, ph: k });
          ctx.save(); ctx.beginPath(); ctx.rect(px(wx0), py(wy0), px(wx1) - px(wx0), F.gh - py(wy0)); ctx.clip();
          this.drawRider(P, ox, seat, kk);
          ctx.restore();
          ctx.drawImage(this.gondolaFront(g), -F.gw / 2, 0, F.gw, F.gh);
        } else if (u > -RIDE.hop && u < F.period + RIDE.hop) hops.push({ P, R, kk, sx: gx - Math.sin(sway) * seat, sy: gy + Math.cos(sway) * seat, u });
      }
      ctx.restore();
    }
    // 타고 내릴 때: 승강장 앞 땅 ↔ 곤돌라 자리를 포물선으로 폴짝 (커졌다 작아짐)
    for (const { P, R, kk, sx, sy, u } of hops) {
      const p = u < 0 ? 1 + u / RIDE.hop : 1 - (u - F.period) / RIDE.hop, e = p * p * (3 - 2 * p);
      const x0 = iso.x(R.at.i, R.at.j), y0 = this.gy(R.at.i, R.at.j);
      this.drawRider(P, x0 + (sx - x0) * e, y0 + (sy - y0) * e - Math.sin(p * Math.PI) * 6, 1 + (kk - 1) * e, 5);
    }
    const front = this.ferrisFront(name, s);
    ctx.save(); ctx.translate(x, y); ctx.scale(m, 1);
    ctx.drawImage(front, -s.ax, -s.ay, s.w, s.h);
    ctx.restore();
  }
  // 🔭 돔·망원경 움직임 (장면 시간): 밤이면 날개가 열리고(o) 다 열린 뒤 망원경이 올라옴(ext). 낮이면 망원경이 먼저 내려가고 날개가 닫힘
  obsStep(dt, night, seen) {
    if (OBS_CYCLE) night = this.t % 10 < 5 ? 1 : 0;
    const o = (this.obs ||= { o: night > 0.5 ? 1 : 0, ext: night > 0.5 ? 1 : 0, pose: 2, pt: 0 });
    // 열리기 시작(다 닫혀 있다가) · 닫히기 시작(다 열려 있다가)할 때 한 번 소리. 관측소가 화면에 보일 때만
    if (seen && (night > 0.5 ? o.o === 0 : o.ext === 1 && o.o === 1)) this.onObsSound?.(night > 0.5);
    if (night > 0.5) {
      if (o.o < 1) o.o = Math.min(1, o.o + dt / 1.6);
      else o.ext = Math.min(1, o.ext + dt / 0.7);
    } else if (o.ext > 0) o.ext = Math.max(0, o.ext - dt / 0.5);
    else o.o = Math.max(0, o.o - dt / 1.6);
    o.pt += dt;
    o.mix = Math.min(1, (o.mix ?? 1) + dt / OBS.fade);
    const goal = this.obsGoal();
    if (o.pose !== goal && o.mix >= 1 && o.pt > 0.12) { o.from = o.pose; o.pose = obsStepTo(o.pose, goal); o.pt = 0; o.mix = 0; } // 다음 자세 그림이 fade 초 동안 스며듦
  }
  // 망원경이 볼 동작: 지나가는 별 > 가장 가까운 떨어진 별 > 천천히 둘러보기 (거리는 몸통 그림 px)
  obsGoal() {
    const T = this.obsTgt;
    // 떨어진 별은 주울 때까지 남아 있어서 늘 바라보면 밤새 한 자세로 굳음 → 12초에 3.5초만 들여다보고 나머진 하늘을 둘러봄 (지나가는 별은 끝까지 따라감)
    if (!T || (T.fallen && this.t % 12 > 3.5)) return OBS.idle[Math.floor(this.t / 1.5) % OBS.idle.length];
    const K = OBS.baseW / 512, dx = T.dx / K, up = T.up / K;
    if (dx < -1180) return 4; if (dx < -410) return 5; if (dx > 1180) return 7; if (dx > 410) return 6;
    return up > 1460 ? 3 : up > 960 ? 2 : up > 550 ? 1 : 0;
  }
  // 그림이 다 오면 true (아직이면 정지 그림으로 그리게 false)
  drawObservatory(x, y, flip) {
    const I = (n) => this.spriteImgs[`img-tree-${n}`], base = this.sp['observatory-base'];
    const floor = I('obs-dome-floor'), back = I('obs-dome-back'), body = I('obs-dome-body'), front = I('obs-dome-front');
    if (!base || !floor || !back || !body || !front || !I('obs-scope')) return false;
    const st = this.obs || { o: 0, ext: 0, pose: 2 }, ctx = this.ctx, m = flip ? -1 : 1, K = OBS.baseW / 512;
    const dk = OBS.domeK * K, ox = (OBS.domeAt[0] - OBS.ax) * K, oy = (OBS.domeAt[1] - OBS.ay) * K, W2 = OBS.fw * dk, H2 = OBS.fh * dk;
    const u = st.o, fi = Math.round(u * u * (3 - 2 * u) * (OBS.frames - 1));
    ctx.save(); ctx.translate(x, y); ctx.scale(m, 1);
    ctx.drawImage(base.c, -base.ax, -base.ay, base.w, base.h);
    ctx.drawImage(floor, ox, oy, W2, H2);
    ctx.drawImage(back, fi * OBS.fw, 0, OBS.fw, OBS.fh, ox, oy, W2, H2);
    ctx.drawImage(body, ox, oy, W2, H2);
    const sc = st.ext > 0 ? this.obsScope(st) : null, TP = OBS.toppad * dk;
    if (sc) ctx.drawImage(sc.inner, ox, oy - TP, W2, H2 + TP);
    ctx.drawImage(front, fi * OBS.fw, 0, OBS.fw, OBS.fh, ox, oy, W2, H2);
    if (sc) ctx.drawImage(sc.outer, ox, oy - TP, W2, H2 + TP);
    ctx.restore();
    return true;
  }
  // 망원경 (돔 그림 px 캔버스, 위로 toppad 여유): 동작·올라온 정도가 바뀔 때만 다시 그림
  obsScope(st) {
    const F = OBS.floor, S = OBS.sheet, Wc = OBS.fw, Hc = OBS.fh + OBS.toppad;
    const C = (this.obsCv ||= { inner: Object.assign(document.createElement('canvas'), { width: Wc, height: Hc }), outer: Object.assign(document.createElement('canvas'), { width: Wc, height: Hc }), key: '' });
    const slide = Math.round((1 - (1 - Math.pow(1 - st.ext, 3))) * 430), mix = st.from == null ? 1 : Math.round((st.mix ?? 1) * 8) / 8;
    const sway = Math.round(Math.sin(this.t * 0.8) * OBS.sway * 8) / 8 + Math.round(Math.sin(this.t * 2.3) * 0.4 * 8) / 8 * st.ext; // 축을 중심으로 천천히 흔들림 (도)
    const key = `${st.pose}|${st.from}|${mix}|${sway}|${slide}`;
    if (C.key === key) return C;
    C.key = key;
    const g = C.inner.getContext('2d'), px = OBS.pivot[0], py = OBS.pivot[1] + OBS.toppad + slide, FY = OBS.toppad + F.cy;
    g.clearRect(0, 0, Wc, Hc);
    // 놋쇠 받침 기둥: 돔 바닥 가운데 → 축
    { const r = 24, ry = 12, bot = FY + slide, gr = g.createLinearGradient(px - r, 0, px + r, 0);
      gr.addColorStop(0, '#4a2e18'); gr.addColorStop(0.35, '#b98a4c'); gr.addColorStop(0.6, '#8a5f30'); gr.addColorStop(1, '#3a2414');
      g.fillStyle = '#6b4626'; g.strokeStyle = '#2e1c10'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(px, bot, r * 1.9, ry * 1.9, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = gr; g.fillRect(px - r, py, r * 2, bot - py); g.beginPath(); g.ellipse(px, bot, r, ry, 0, 0, Math.PI); g.fill();
      g.beginPath(); g.moveTo(px - r, py); g.lineTo(px - r, bot); g.ellipse(px, bot, r, ry, 0, Math.PI, 0, true); g.lineTo(px + r, py); g.stroke();
      g.fillStyle = '#d0a463'; g.fillRect(px - r, py + (bot - py) * 0.45, r * 2, 6); }
    { const sheet = this.spriteImgs['img-tree-obs-scope'], frame = (k) => g.drawImage(sheet, k * S.fw, 0, S.fw, S.fh, -S.ax * S.k, -S.ay * S.k, S.fw * S.k, S.fh * S.k);
      g.save(); g.translate(px, py); g.rotate((sway * Math.PI) / 180);
      if (mix < 1) { frame(st.from); g.globalAlpha = mix * mix * (3 - 2 * mix); } // 앞 자세 위에 다음 자세를 덮어 감 (둘 다 반투명이면 비쳐 보여서)
      frame(st.pose); g.restore(); }
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(14,10,30,.12)'; g.fillRect(0, 0, Wc, Hc);
    // 돔 바닥 위쪽만 보임 → 올라올 때 바닥 앞끝(고리 뒤)에서 솟아오름
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000';
    g.beginPath(); g.rect(0, 0, Wc, FY); g.ellipse(F.cx, FY, F.a, F.b, 0, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    // 돔 밖으로 나온 부분 (앞 날개 위에 한 번 더): 동작마다 껍질을 지나는 높이 위쪽만, 10px 흐리게
    const o = C.outer.getContext('2d'), cut = py - OBS.exitUp[st.pose];
    o.clearRect(0, 0, Wc, Hc); o.drawImage(C.inner, 0, 0);
    const gr = o.createLinearGradient(0, cut - 10, 0, cut + 10); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    o.globalCompositeOperation = 'destination-in'; o.fillStyle = gr; o.fillRect(0, 0, Wc, Hc); o.globalCompositeOperation = 'source-over';
    return C;
  }
  // 받침 그림에서 앞쪽 A자 다리·축 머리·매표소만 오려 낸 그림 (받침과 같은 크기·계절 필터 그대로, 한 번 만들어 둠).
  // 좌표는 ferris-base.webp(700×1004) 기준: 앞 다리 가운데 선은 꼭대기(y 395)에서 발(y 860)까지 기울기 ∓0.44, 반폭 14px
  ferrisFront(name, s) {
    const cache = (this.ferrisFrontCache ||= {});
    if (cache[name]?.src === s.c) return cache[name].c;
    const c = Object.assign(document.createElement('canvas'), { width: s.c.width, height: s.c.height }), g = c.getContext('2d'), k = s.c.width / 700;
    g.scale(k, s.c.height / 1004);
    g.beginPath();
    g.rect(0, 0, 700, 395); // 축 머리·다리 꼭대기
    for (const [x0, x1] of [[322.2, 117.6], [376.8, 581.4]]) { g.moveTo(x0 - 14, 395); g.lineTo(x0 + 14, 395); g.lineTo(x1 + 14, 860); g.lineTo(x1 - 14, 860); g.closePath(); }
    g.rect(440, 795, 108, 125); // 매표소
    g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.drawImage(s.c, 0, 0);
    cache[name] = { src: s.c, c };
    return c;
  }
  // 곤돌라 앞판(초록 몸통·문)만 남긴 그림 (한 번 만들어 둠): 앞판 윗선(RIDE.rim) 아래만. 윗선은 옆이 낮고 가운데 문 위가 더 낮음
  gondolaFront(g) {
    const cache = (this.gondolaFrontCache ||= new Map());
    if (cache.has(g)) return cache.get(g);
    const c = Object.assign(document.createElement('canvas'), { width: g.width, height: g.height }), x = c.getContext('2d');
    const k = g.width / 160, [r0, r1] = RIDE.rim, [cx, d0, d1] = RIDE.door;
    const rimY = (X) => { const d = Math.abs(X - cx), u = Math.min(1, Math.max(0, (d1 - d) / (d1 - d0))); return r0 + (r1 - r0) * u * u * (3 - 2 * u); };
    x.beginPath(); x.moveTo(0, g.height);
    for (let X = 0; X <= 160; X += 2) x.lineTo(X * k, rimY(X) * (g.height / 185));
    x.lineTo(g.width, g.height); x.closePath(); x.clip();
    x.drawImage(g, 0, 0);
    cache.set(g, c);
    return c;
  }
  // 곤돌라 색 바꾼 그림 (한 번 만들어 둠): 연두·민트 픽셀만 색상을 돌림 (나무·쇠는 그대로)
  gondolaArt(name, n) {
    const key = `${name}~${n}`, cache = (this.gondolaCache ||= {});
    if (cache[key]) return cache[key];
    const img = this.spriteImgs[`img-tree-${name}`];
    if (!img) return null;
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    if (GONDOLA_HUES[n]) {
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data, rot = GONDOLA_HUES[n] / 360;
      for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const r = p[i] / 255, gr = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gr, b), mn = Math.min(r, gr, b), l = (mx + mn) / 2, dd = mx - mn;
        if (dd < 0.04) continue;
        let h = mx === r ? ((gr - b) / dd) % 6 : mx === gr ? (b - r) / dd + 2 : (r - gr) / dd + 4;
        h /= 6; if (h < 0) h += 1;
        if (h < 0.2 || h > 0.55) continue; // 연두~민트만
        const sat = dd / (1 - Math.abs(2 * l - 1)), nh = (h + rot) % 1;
        const q = (t) => { t = ((t % 1) + 1) % 1; const C = (1 - Math.abs(2 * l - 1)) * sat, X = C * (1 - Math.abs(((t * 6) % 2) - 1)), M = l - C / 2;
          const k6 = Math.floor(t * 6); const [a, b2, c2] = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][k6]; return [a + M, b2 + M, c2 + M]; };
        const [R, G, B] = q(nh);
        p[i] = R * 255; p[i + 1] = G * 255; p[i + 2] = B * 255;
      }
      g.putImageData(d, 0, 0);
    }
    return (cache[key] = c);
  }
  drawSails(S, x, y, flip, body) {
    const s = this.sp[S.back], img = this.spriteImgs[`img-tree-${S.rotor}`];
    if (!s || !img) return;
    const k = s.w / S.src, ang = (this.t * Math.PI * 2) / S.period;
    // 날개를 몸체 그림 좌표(왼쪽 위 = 0, 논리 px)에 그리는 변환. 뒤집은 풍차는 아래 drawImage 쪽에서 통째로 거울상
    const place = (c, dx = 0, dy = 0) => {
      c.translate(S.hx * k + dx, S.hy * k + dy);
      c.scale(k, k);
      c.transform(...S.m, 0, 0);
      c.scale(S.size, S.size);
      // 뒤집은 풍차는 거울상이라 화면에서 반대 방향으로 돈다 (날개 그림도 거울상이니 그게 맞는 방향)
      c.rotate(ang);
      c.drawImage(img, -img.width / 2, -img.height / 2);
    };
    const drawLocal = (canvas, w, h) => {
      const ctx = this.ctx;
      ctx.save(); ctx.translate(x, y);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(canvas, -s.ax, -s.ay, w, h);
      ctx.restore();
    };
    // 1) 날개 그림자: 왼쪽 위에서 오는 빛 → 오른쪽 아래로 밀린 날개 실루엣을 탑 그림 모양으로 잘라 얹음 (밤엔 없음)
    const night = this.daylight().night;
    if (body && night < 0.9) {
      const sc = body.c.width / body.w;
      const sh = (this.sailShadow ||= document.createElement('canvas'));
      if (sh.width !== body.c.width || sh.height !== body.c.height) { sh.width = body.c.width; sh.height = body.c.height; }
      const g = sh.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, sh.width, sh.height);
      g.setTransform(sc, 0, 0, sc, 0, 0);
      // 뒤집은 풍차도 빛은 같은 쪽(왼쪽 위)에서 오도록, 거울상이 되기 전 좌표에서 x 오프셋을 반대로
      place(g, (flip ? -1 : 1) * S.shadow[0] * k, S.shadow[1] * k);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#2a1a10';
      g.fillRect(0, 0, sh.width, sh.height);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(body.c, 0, 0);
      g.globalCompositeOperation = 'source-over';
      this.ctx.save();
      this.ctx.globalAlpha = 0.38 * (1 - night); // 카툰식 단색 음영 (그라데이션 없음)
      drawLocal(sh, body.w, body.h);
      this.ctx.restore();
    }
    // 2) 뒤쪽 굴대(고정) → 3) 날개
    this.drawSprite(S.back, x, y, flip);
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.translate(-s.ax, -s.ay);
    place(ctx);
    ctx.restore();
  }

  // ---------- 꾸미기 ----------
  // 장식을 놓을 수 있는 칸: 화면 안의 풀밭·광장. 밭(울타리 포함)·건물·길·물·허수아비·햇빛 온실·다른 장식은 막힘
  inWorld(i, j) {
    const up = isLakeOpen() && behindCliff(i, j);
    if (up && !this.onPlateau(i, j)) return false; // 🏞️ 능선 위: 절벽 끝 한 줄·물길·동쪽 비탈은 비움
    const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5) - (up ? this.cliffH(j + 0.5) : 0); // 언덕 위는 올려 그린 자리로 맵 안인지 봄
    return x > WORLD.x0 + 10 && x < WORLD.x1 - 10 && y > topY(x) + 16 && y < WORLD.y1 - 4;
  }
  // 🏞️ 바위 능선 위 높은 땅 중 물건을 올릴 수 있는 칸: 절벽 끝 한 줄(i = CLIFF.i-1)·폭포 물길·동쪽 끝 완만한 비탈은 뺌
  // 🏞️ 동쪽 끝 비탈 칸 (능선 뒤인데 아직 다 오르지 않은 곳) — 선로는 여기로 오르내림. 장식은 기울어 보여서 안 놓음
  onSlope(i, j) {
    if (!isLakeOpen() || !behindCliff(i, j) || inCliffStream(i, j) || j >= CLIFF.j0 + 6 || this.onPlateau(i, j)) return false;
    return this.highInView(i, j);
  }
  // 🏞️ 언덕 위 물길 칸 — 선로는 땅 위 물길처럼 기둥을 물에 세우고 건너감. 장식은 물 위라 안 놓음
  onRidgeStream(i, j) {
    if (!isLakeOpen() || !behindCliff(i, j) || !inCliffStream(i, j) || i >= CLIFF.i - 1 || Math.min(this.cliffH(j), this.cliffH(j + 1)) < 58) return false;
    return this.highInView(i, j);
  }
  // 능선 위 칸이 올려 그린 자리로 맵 안에 드는가
  highInView(i, j) {
    const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5) - this.cliffH(j + 0.5);
    return x > WORLD.x0 + 10 && x < WORLD.x1 - 10 && y > topY(x) + 16 && y < WORLD.y1 - 4;
  }
  onPlateau(i, j) {
    return isLakeOpen() && behindCliff(i, j) && i < CLIFF.i - 1 && !inCliffStream(i, j) && Math.min(this.cliffH(j), this.cliffH(j + 1)) >= 58;
  }
  // 칸 (i, j) 땅을 위로 올려 그린 높이 (화면 px, 언덕 위가 아니면 0). j 는 연속 좌표 — 그 자리 절벽 높이
  liftAt(i, j) { return isLakeOpen() && behindCliff(Math.floor(i), Math.floor(j)) ? this.cliffH(j) : 0; }
  gy(i, j) { return iso.y(i, j) - this.liftAt(i, j); } // 그 자리 땅 높이만큼 올린 화면 y (일꾼·동물·효과)
  // 언덕 위에 놓인 장식을 올려 그릴 높이 (발자국 가운데의 땅 높이)
  decorLift(d) { return this.liftAt(d.i, d.j) ? this.cliffH(d.j + footOf(d.id) / 2) : 0; }
  // 언덕 위에 못 두는 것 (일꾼·동물은 동쪽 끝 비탈로 오르내림). 되면 '', 안 되면 이유
  plateauProblem(i, j, n = 1, id = null) {
    let up = false;
    for (let a = i; a < i + n; a++) for (let c = j; c < j + n; c++) if (this.onPlateau(a, c)) up = true;
    return up && id === '__water' ? '언덕 위엔 물길을 낼 수 없어요' : '';
  }
  groundAt(i, j) {
    return this.state?.ground?.[`${i},${j}`];
  }
  // 🌊 농장에서 가장 큰 물 덩어리 { tiles: [[i, j]…], i, j: 가운데 } — 물 반짝임·비 💧 표시·물가 쉼터가 따라감. 물이 없으면 null (바닥이 바뀔 때만 다시 셈)
  pool() {
    const v = this.state?.groundVer ?? 0;
    if (this._poolVer !== v || this._poolGround !== this.state?.ground) {
      const t = largestWater(this.state?.ground);
      this._pool = t.length ? { tiles: t, i: t.reduce((a, [i]) => a + i, 0) / t.length + 0.5, j: t.reduce((a, [, j]) => a + j, 0) / t.length + 0.5 } : null;
      this._poolVer = v; this._poolGround = this.state?.ground;
    }
    return this._pool;
  }
  // 🎣 언 물(물길·호수) 위 얼음 낚시터는 한 단 낮은 얼음(물 높이)에 앉음
  decorDip(d) {
    const up = this.decorLift(d);
    if (up) return -up; // 🏞️ 언덕 위 장식은 그 땅 높이만큼 올려 그림 (음수 = 위로)
    if (d.id !== 'ice-fishing') return 0;
    const n = footOf(d.id);
    for (let a = d.i; a < d.i + n; a++) for (let c = d.j; c < d.j + n; c++) if (!this.iceWet(a, c)) return 0;
    return 7;
  }
  iceWet(a, c) { return this.wetAt(a, c) && !mossAt(a, c); } // 겨울에 어는 물 칸 (물길 · 열린 호수 — 🍄 이끼 숲의 물은 안 얾)
  wetAt(a, c) { return isLake(a, c) || this.groundAt(a, c) === 'water'; } // 물 칸 (칠한 물길 · 열린 호수)
  // ❄️ 지금 얼음 위인가 (겨울 · 다리 위가 아님 · 둑 가까이 내려가는 길목은 빼고 얼음 한가운데 쪽)
  onIce(i, j) { return this.season === 'winter' && !mossAt(Math.floor(i), Math.floor(j)) && this.bridgeLift(i, j) < -3; }
  // 미끄러지는 일꾼의 기울기(라디안, 화면 시계 방향 +): 가는 쪽으로 몸을 숙이고 살랑 · 넘어지면 옆으로 픽 쓰러졌다가 일어남
  skateAngle(f) {
    const sx = { right: 1, up: 1, left: -1, down: -1 }[f.dir] || 1; // 화면에서 가는 쪽 (+i 오른쪽 아래 · -j 오른쪽 위)
    if (f.fall) {
      const u = f.fall.t, ease = (q) => 1 - (1 - q) * (1 - q);
      const k = u < 0.2 ? ease(u / 0.2) : u < 0.95 ? 1 - Math.abs(Math.sin((u - 0.2) * 9)) * 0.06 * (1 - (u - 0.2) / 0.75) : Math.max(0, 1 - (u - 0.95) / (SLIP_FALL_S - 0.95));
      return sx * 1.45 * k;
    }
    return f.glide && f.tgt ? sx * (0.14 + Math.sin(this.t * 4 + f.key.length) * 0.04) : 0;
  }
  // ❄️ 겨울에 언 물길·호수 위를 걷는 일꾼·동물은 한 단 낮은 얼음 위에 (둑 가까이서 부드럽게 내려감).
  // 얼음이 녹은 뒤 물에 남은 일꾼도 물 높이로 (물 위에 떠 보이지 않게, 걸어 나올 때까지)
  iceDip(i, j) {
    const wet = (a, c) => isLake(a, c) || (this.groundAt(a, c) === 'water' && !this.stoneAt?.has(`${a},${c}`));
    const a = Math.floor(i), c = Math.floor(j);
    if (!wet(a, c)) return 0;
    const fi = i - a, fj = j - c, R = 0.3;
    let e = R;
    if (!wet(a - 1, c)) e = Math.min(e, fi);
    if (!wet(a + 1, c)) e = Math.min(e, 1 - fi);
    if (!wet(a, c - 1)) e = Math.min(e, fj);
    if (!wet(a, c + 1)) e = Math.min(e, 1 - fj);
    return 7 * Math.max(0, e) / R;
  }
  // 🎣 겨울 언 물 위: n×n 칸이 모두 물길·호수 (땅·둑에 걸치면 아님)
  // 얼음 낚시터를 못 놓는 이유 (한국어 원문, 서버 spotProblem 과 같게) — 놓을 수 있으면 ''
  iceFishingProblem(i, j, n) {
    if (this.season !== 'winter') return '얼음 낚시터는 물이 꽁꽁 언 겨울에만 놓을 수 있어요';
    let k = 0;
    for (let a = i; a < i + n; a++) for (let c = j; c < j + n; c++) if (this.iceWet(a, c)) k++;
    return k === n * n ? '' : k ? '물과 땅 경계엔 놓을 수 없어요 — 네 칸 모두 얼음 위로' : '얼음 낚시터는 꽁꽁 언 물길·호수 위에만 놓을 수 있어요';
  }
  // 🦢 백조 보트 선착장을 못 놓는 이유 (서버 spotProblem 과 같게) — 놓을 수 있으면 ''
  dockProblem(i, j) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => this.wetAt(i + a, j + c)) ? '' : '백조 보트 선착장은 물길·호수와 맞닿은 땅에만 놓을 수 있어요'; }
  iceOnWater(i, j, n) {
    if (this.season !== 'winter') return false;
    for (let a = i; a < i + n; a++) for (let c = j; c < j + n; c++) if (!this.iceWet(a, c)) return false;
    return true;
  }
  // 장식을 놓을 수 있는 칸: 풀밭·흙길·돌바닥·낙엽. 밭(울타리 포함)·건물·물·다른 장식은 막힘
  // n: 놓을 장식의 발자국 (n×n). 모든 칸이 비어 있어야 함
  canPlace(i, j, exceptUid = 0, n = 1, id = null, flip = false) {
    const dr = door(), arch = PASS_UNDER.has(id);
    // 통로 장식(아치)은 밭 문 앞·농가 문 앞에도 세울 수 있음 — 사람이 드나드는 방향과 통로 방향이 맞을 때만
    const gateTile = (a, c) => FIELDS.some((f) => { const g = gateOf(f); return g.i === a && g.j === c; });
    const iceOnWater = id === 'ice-fishing' && this.iceOnWater(i, j, n); // 겨울이 끝나면 서버가 창고로
    if (id === 'ice-fishing' && !iceOnWater) return false; // 🎣 얼음 낚시터는 꽁꽁 언 물길·호수 위에만 (일반 땅·둑에 걸친 자리는 안 됨)
    if (id === 'swan-dock' && this.dockProblem(i, j)) return false; // 🦢 선착장은 물길·호수와 맞닿은 땅에만
    const doorAxis = HOUSE.flip ? 'i' : 'j';
    if (this.plateauProblem(i, j, n, id)) return false; // 🏞️ 언덕 위엔 동물 집·놀이 시설·물길은 아직 안 됨
    const high = isLakeOpen() && behindCliff(i, j);
    for (let a = i; a < i + n; a++) for (let c = j; c < j + n; c++) {
      if (!this.inWorld(a, c)) return false;
      if (isLakeOpen() && behindCliff(a, c) !== high) return false; // 언덕 위아래에 걸치게는 못 놓음
      if (fieldBlocks(a, c) && !(arch && gateTile(a, c) && passAxis(flip) === 'j')) return false;
      const over = (b) => a + 1 > b.i - 0.2 && a < b.i + b.w + 0.2 && c + 1 > b.j - 0.2 && c < b.j + b.d + 0.2;
      if (Object.entries(BLD).some(([nm, b]) => this.ghost?.building !== nm && over(b))) return false;
      if (Math.floor(dr.i) === a && Math.floor(dr.j) === c && !(arch && passAxis(flip) === doorAxis)) return false;
      const wet = id === '__water';
      // 🏖️ 호숫가 모래 둑(호수 밖 1.9 칸 안)에도 장식을 놓을 수 있음 — 호수 물 위(1 안)만 막음 (밭·건물은 모래 둑에 못 놓음: canPlaceBuilding·밭 검사)
      const stoneOnWater = id === 'stepping-stones' && this.groundAt(a, c) === 'water';
      if (iceOnWater) { if (BRIDGES[`${a},${c}`]) return false; continue; } // 🎣 겨울 언 물 위 얼음 낚시터 (네 칸 모두 물길·호수)
      if (shoreDist(a, c) < 1) return false;
      if (!wet && this.groundAt(a, c) === 'water' && id !== 'stepping-stones') return false; // 물길 위엔 디딤돌만 (다리)
      if (!wet && BRIDGES[`${a},${c}`]) return false; // 🌉 다리 놓인 칸엔 안 됨
      if (stoneOnWater && this.stoneProblem(a, c, flip)) return false; // 디딤돌: 한 칸 폭 물길을 맞는 방향으로만
      if (wet && this.treeTiles?.has(`${a},${c}`) && !this.state?.cleared?.[`${a},${c}`]) return false; // 숲 나무 밑은 안 됨
    }
    if ((this.state?.snowmen || []).some((m) => !m.melted && i <= m.i && m.i < i + n && j <= m.j && m.j < j + n)) return false;
    return !(this.state?.decor || []).some((d) => {
      if (exceptUid instanceof Set ? exceptUid.has(d.uid) : d.uid === exceptUid) return false; // 🔲 여러 개 옮기기: 함께 옮기는 것들은 빼고 봄
      const m = footOf(d.id);
      return i < d.i + m && d.i < i + n && j < d.j + m && d.j < j + n && !this.stackOnStones(id, i, j, d);
    });
  }
  // 🪨 땅 위 디딤돌은 바닥처럼 다른 장식과 겹쳐 놓음 (서버 stackOnStones 와 같게) — 물 위 디딤돌·호수는 막음
  stackOnStones(id, i, j, d) {
    if (!id || (id === 'stepping-stones') === (d.id === 'stepping-stones')) return false;
    const [a, c] = id === 'stepping-stones' ? [i, j] : [d.i, d.j];
    return this.groundAt(a, c) !== 'water' && !isLake(a, c);
  }
  // 물길을 건너게 해 주는 디딤돌 칸 — 방향이 맞고 한 칸 폭 물길에 놓인 것만 (예전에 잘못 놓인 디딤돌은 장식으로만 남음)
  stoneCrossings() {
    return new Set((this.state?.decor || []).filter((d) => d.id === 'stepping-stones' && !this.stoneProblem(d.i, d.j, d.flip)).map((d) => `${d.i},${d.j}`));
  }
  // 물 위 디딤돌이 안 되는 이유 ('' = 됨). 그림은 ↗ 로 놓인 돌 → 그대로면 j 방향, 뒤집으면 i 방향으로 건넘.
  // 건너는 방향 양옆 칸이 둘 다 땅이어야 함 (한 칸 폭 물길만, 물길을 따라 놓는 방향은 안 됨)
  stoneProblem(i, j, flip) {
    if (this.groundAt(i, j) !== 'water') return '';
    const wet = (a, c) => this.groundAt(a, c) === 'water' || isLake(a, c);
    const bank = (ax) => (ax === 'i' ? !wet(i - 1, j) && !wet(i + 1, j) : !wet(i, j - 1) && !wet(i, j + 1));
    const ax = flip ? 'i' : 'j';
    if (bank(ax)) return '';
    if (bank(ax === 'i' ? 'j' : 'i')) return '디딤돌 방향이 물길과 맞지 않아요 — R 로 돌려 보세요';
    return '디딤돌은 한 칸 폭 물길에만 놓아요';
  }
  // 눈사람 (안 녹은 것): 그 칸이거나, 그 칸 위로 솟은 몸통을 누른 경우
  snowmanAt(tl) {
    return (this.state?.snowmen || []).find((m) => {
      if (m.melted) return false;
      const x = iso.x(m.i + 0.5, m.j + 0.5), y = this.gy(m.i + 0.5, m.j + 0.5); // 🏞️ 언덕 위면 올라간 자리
      return (m.i === tl.i && m.j === tl.j) || (Math.abs(tl.x - x) < 7 && tl.y < y + 2 && tl.y > y - 27);
    }) || null;
  }
  // 이 계절을 기준으로 눈사람 그리기. 만든 직후엔 뽕 하고 커지고, 누르면 흔들, 겨울이 끝나면 웅덩이와 당근 코만 남음
  drawSnowman(m, x, y) {
    const art = m.melted ? 'snowman-melted' : SNOWMEN[(m.look || 0) % SNOWMEN.length], flip = !!((m.look || 0) >> 3 & 1);
    if (this.sp[art]) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      if (!m.melted) {
        ctx.fillStyle = 'rgba(40,60,90,.18)'; ctx.beginPath(); ctx.ellipse(0, 0.4, 7, 2.6, 0, 0, Math.PI * 2); ctx.fill();
        const age = (Date.now() - m.at) / 600, k = age >= 1 ? 1 : Math.max(0.05, 1 + 2.7 * Math.pow(age - 1, 3) + 1.7 * Math.pow(age - 1, 2));
        const p = this.snowPoke?.key === `${m.i},${m.j}` ? this.t - this.snowPoke.t : 99;
        ctx.rotate(p < 2 ? Math.sin(p * 16) * 0.14 * Math.exp(-p * 2.6) : 0);
        ctx.scale(k, k);
      }
      this.drawSprite(art, 0, 0, flip);
      ctx.restore();
      return;
    }
    // 그림을 아직 못 불러왔으면 코드로 그린 눈사람
    this.drawSnowmanShape(m, x, y);
  }
  drawSnowmanShape(m, x, y) {
    const ctx = this.ctx, L = m.look || 0, O = '#2a1a12';
    const COLORS = ['#d9473a', '#3f7fbf', '#4f9a52', '#e0a82e', '#9b59b6'];
    const col = COLORS[(L >> 2) % COLORS.length], hat = L % 3, flip = L & 1 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (m.melted) {
      ctx.fillStyle = 'rgba(196,224,246,.8)'; ctx.strokeStyle = 'rgba(110,150,190,.55)'; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f4f8fc'; ctx.beginPath(); ctx.ellipse(-1.5 * flip, -0.4, 3.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6b4325'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-6 * flip, 0.6); ctx.lineTo(-1.5 * flip, 1.6); ctx.stroke();
      ctx.fillStyle = col; ctx.strokeStyle = O; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.ellipse(3.5 * flip, -0.6, 2.6, 0.9, 0.3 * flip, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f08a24'; ctx.beginPath(); ctx.moveTo(0.5, 0.4); ctx.lineTo(4 * flip, 1.4); ctx.lineTo(0.6, 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b2b33'; for (const [a, b] of [[-3.4, 1.4], [-2.4, 2.1], [1.6, -1.6]]) { ctx.beginPath(); ctx.arc(a * flip, b, 0.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      return;
    }
    // 그림자
    ctx.fillStyle = 'rgba(40,60,90,.18)'; ctx.beginPath(); ctx.ellipse(0, 0.4, 7.4, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    const age = (Date.now() - m.at) / 600, k = age >= 1 ? 1 : Math.max(0.05, 1 + 2.7 * Math.pow(age - 1, 3) + 1.7 * Math.pow(age - 1, 2));
    const p = this.snowPoke?.key === `${m.i},${m.j}` ? this.t - this.snowPoke.t : 99;
    ctx.rotate(p < 2 ? Math.sin(p * 16) * 0.14 * Math.exp(-p * 2.6) : 0);
    ctx.scale(k, k);
    const ball = (cx, cy, r) => {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#c9d8ea'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#f7fafd'; ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.22, r * 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = O; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    };
    // 나뭇가지 팔 (몸통 뒤)
    const wave = Math.sin(this.t * 1.6 + L) * 0.6;
    ctx.strokeStyle = '#6b4325'; ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.moveTo(-3.8, -15); ctx.lineTo(-9, -18.5 - (L % 5) * 0.3); ctx.moveTo(-7.4, -17.4); ctx.lineTo(-8.4, -19.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3.8, -15); ctx.lineTo(9, -19 + wave); ctx.moveTo(7.6, -17.8 + wave * 0.7); ctx.lineTo(9.4, -17 + wave); ctx.stroke();
    ball(0, -5.8, 6.2);
    ball(0, -14.6, 4.6);
    // 단추
    ctx.fillStyle = '#2b2b33';
    for (const b of [-16.4, -14.4, -12.4]) { ctx.beginPath(); ctx.arc(0, b, 0.5, 0, Math.PI * 2); ctx.fill(); }
    ball(0, -21.6, 3.7);
    // 목도리
    ctx.fillStyle = col; ctx.strokeStyle = O; ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.roundRect(-3.9, -18.9, 7.8, 1.9, 0.9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(1.4 * flip - (flip < 0 ? 1.8 : 0), -17.6, 1.8, 3.8, 0.5); ctx.fill(); ctx.stroke();
    // 얼굴: 숯 눈·입, 당근 코
    ctx.fillStyle = '#2b2b33';
    for (const [a, b] of [[-1.2, -22.4], [1.2, -22.4]]) { ctx.beginPath(); ctx.arc(a, b, 0.48, 0, Math.PI * 2); ctx.fill(); }
    for (const a of [-1.4, -0.5, 0.5, 1.4]) { ctx.beginPath(); ctx.arc(a, -19.9 - Math.abs(a) * 0.25, 0.28, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#f08a24'; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(0, -21.8); ctx.lineTo(3.6 * flip, -21.1); ctx.lineTo(0, -20.9); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 모자: 0 검은 실크해트 · 1 양동이 · 2 방울 털모자 (목도리 색)
    ctx.lineWidth = 0.5; ctx.strokeStyle = O;
    if (hat === 0) {
      ctx.fillStyle = '#2f2b33'; ctx.beginPath(); ctx.ellipse(0, -24.6, 4.4, 1.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-2.6, -29.6, 5.2, 5, 0.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(-2.6, -25.9, 5.2, 1);
    } else if (hat === 1) {
      ctx.fillStyle = '#8fa3b8'; ctx.beginPath(); ctx.moveTo(-3.4, -24.4); ctx.lineTo(-2.4, -28.6); ctx.lineTo(2.4, -28.6); ctx.lineTo(3.4, -24.4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(-1.6, -27.6); ctx.lineTo(-2.2, -25.2); ctx.stroke();
    } else {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -24.4, 3.4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff4dc'; ctx.beginPath(); ctx.roundRect(-3.7, -25, 7.4, 1.5, 0.7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -28.2, 1.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // 건물 발자국 [ci, ci+w) × [cj, cj+d) 이 밭·물·다른 건물·장식과 겹치지 않아야 함
  // (ci, cj): 저장 자리(1단계 집터의 뒤쪽 모서리). 커진 단계는 뒤·옆으로 옮겨진 실제 발자국으로 검사
  canPlaceBuilding(name, ci, cj, flip = BLD[name].flip) {
    const sh = growShift(name, flip);
    ci += sh.di; cj += sh.dj;
    const b = sizeOf(name, flip), i1 = ci + b.w, j1 = cj + b.d;
    for (const [a, c] of [[ci, cj], [i1, cj], [ci, j1], [i1, j1]]) {
      const x = iso.x(a, c), y = iso.y(a, c);
      if (x < WORLD.x0 + 10 || x > WORLD.x1 - 10 || y < topY(x) + 40 || y > WORLD.y1 - 4) return false;
    }
    const hit = (a0, b0, a1, b1, g = 0) => ci < a1 + g && i1 > a0 - g && cj < b1 + g && j1 > b0 - g;
    if (FIELDS.some((f) => fieldHits(f, ci, cj, i1, j1, 0.3))) return false;
    if (Object.entries(BLD).some(([n, o]) => n !== name && hit(o.i, o.j, o.i + o.w, o.j + o.d, 0.3))) return false;
    if ((this.state?.decor || []).some((d) => hit(d.i, d.j, d.i + footOf(d.id), d.j + footOf(d.id)))) return false;
    for (let a = Math.floor(ci); a < i1; a++) for (let c = Math.floor(cj); c < j1; c++) if (shoreDist(a, c) < 1.9 || this.groundAt(a, c) === 'water') return false;
    for (let a = Math.floor(ci); a < i1; a++) for (let c = Math.floor(cj); c < j1; c++) if (isLakeOpen() && behindCliff(a, c)) return false; // 🏞️ 농가·창고·회관은 능선 위에 못 지음 (일꾼이 드나드는 곳)
    return true;
  }
  // 길을 칠할 수 있는 칸: 밭 안쪽과 호수(물·모래)만 아니면 됨.
  // 🌊 물길은 호수 모래 둘레에도 칠할 수 있지만 장식·건물·숲 나무가 없어야 함. 모래 둘레의 물길은 다른 붓으로 덮거나 지울 수 있음
  canPaint(i, j, brush = null) {
    if (!this.inWorld(i, j)) return false;
    if (brush === 'water' && this.onPlateau(i, j)) return false; // 🏞️ 언덕 위 물길은 폭포 물길 하나뿐
    if (fieldIndexAt(i, j) >= 0) return false;
    if (brush === 'water') return this.canPlace(i, j, 0, 1, '__water');
    return shoreDist(i, j) >= 1.9 || (shoreDist(i, j) >= 1 && this.groundAt(i, j) === 'water');
  }
  // 🪵 울타리 변 (i, j, side) 에 brush 로 칠할 수 있나. 못 하면 이유(한국어 원문), 되면 ''
  // 밭에 닿는 변·건물 안·물 위(양쪽 칸 모두 물)는 안 됨. 문 붓은 울타리가 있는 변만. 새 울타리가 농가에서 밭 문·판매대·창고로 가는 길을 끊으면 안 됨
  edgeProblem(i, j, side, brush) {
    const [a, c] = side === 'L' ? [i, j + 1] : [i + 1, j];
    if (!this.inWorld(i, j) || !this.inWorld(a, c)) return '여기엔 놓을 수 없어요';
    if (fieldIndexAt(i, j) >= 0 || fieldIndexAt(a, c) >= 0) return '밭 울타리 자리예요';
    if (this.wetAt(i, j) && this.wetAt(a, c)) return '물 위예요';
    const inBld = (x, y) => Object.values(BLD).some((b) => x + 1 > b.i + 0.15 && x < b.i + b.w - 0.15 && y + 1 > b.j + 0.15 && y < b.j + b.d - 0.15);
    if (inBld(i, j) && inBld(a, c)) return '건물 안이에요';
    const key = `${i},${j},${side}`, cur = FENCES[key];
    if (brush === 'fence-erase') return cur ? '' : '지울 울타리가 없어요';
    if (brush === 'gate') return cur ? '' : '문은 울타리 위에 달아요';
    if (cur && !cur.endsWith('-gate')) return ''; // 이미 막힌 변: 종류만 바꿈
    const before = this.reachSpots();
    FENCES[key] = 'wood';
    const after = this.reachSpots();
    if (cur) FENCES[key] = cur; else delete FENCES[key];
    return after < before ? '일꾼이 밭·판매대로 가는 길을 막아요' : '';
  }
  // 농가 문 앞에서 걸어서 닿는 곳(밭 문·판매대 앞·창고 앞) 수 — 울타리가 길을 끊는지 볼 때
  reachSpots() {
    this.decorBlock = decorBlockSet(this.state?.decor);
    this.stoneAt = this.stoneCrossings();
    const fl = (p) => `${Math.floor(p.i)},${Math.floor(p.j)}`;
    const goals = new Set([...FIELDS.map((f) => fl(gateOf(f))), fl(frontOf(STALL, 0.5, 0.6)), ...(this.state?.buildings?.barn ? [fl(frontOf(BARN, 0.49, 0.45))] : [])]);
    const st = door(), si = Math.floor(st.i), sj = Math.floor(st.j);
    const seen = new Set([`${si},${sj}`]), q = [[si, sj]];
    let n = 0;
    for (let h = 0; h < q.length; h++) {
      const [i, j] = q[h];
      if (goals.has(`${i},${j}`)) n++;
      for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const k = `${a},${c}`;
        if (seen.has(k) || !this.inWorld(a, c) || !crossOK(i, j, a, c)) continue;
        if (!goals.has(k) && this.blockedTile(a, c)) continue;
        seen.add(k); q.push([a, c]);
      }
    }
    return n;
  }
  fencesChanged() { FENCES = { ...(this.state?.fences || {}) }; this.fence = this.buildFence(); }
  bridgesChanged(b = this.state?.bridges) { BRIDGES = { ...(b || {}) }; this.bridgeRuns = this.buildBridges(); }
  railsChanged(r = this.state?.rails) { RAILS = { ...(r || {}) }; this.railNets = buildRailNets(RAILS); this.trailHeads = []; this.railStops = Object.keys(RAILS).filter((k) => RAILS[k] === RAIL_STOP); }
  // 지금 쓰는 계절 테마 이름·색 ('auto' 면 농장 계절)
  railThemeId() { const t = this.state?.railTheme; return RAIL_THEMES[t] ? t : t === 'auto' && RAIL_THEMES[this.state?.season] ? this.state.season : 'spring'; }
  railPal() { return RAIL_THEMES[this.railThemeId()]; }
  // 🚝 선로 칸·열차를 그리기 목록에. 땅 그림자는 모든 것보다 먼저, 칸마다 기둥·선로는 그 칸 깊이로,
  // 열차 칸은 걸친 칸 중 가장 앞 칸보다 조금 뒤에 (자기가 올라탄 선로에 가리지 않게)
  railParts(draw, inView, night = 0) {
    const keys = Object.keys(RAILS);
    this.trains = []; // 지금 달리는 열차들 (노선 순서: 긴 것부터)
    if (!keys.length) return;
    draw.push({ base: -1e9, f: () => this.drawRailShadows(keys) });
    for (const k of keys) {
      const [i, j] = k.split(',').map(Number), x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      const up = this.railUp(i + 0.5, j + 0.5); // 🏞️ 언덕 위 선로는 그 땅 높이만큼 · 높은 장식 위는 지붕 위로 올려 그림
      // 여러 칸 장식 바로 앞(옆) 칸이면 그 장식보다 나중에 — 정자 같은 큰 장식의 앞모서리 기준 때문에 옆 선로·기둥이 가려지지 않게 (일꾼과 같은 규칙)
      if (!inView(x, y - up)) continue;
      const base = this.railTileBase(i, j);
      if (RAILS[k] === RAIL_STOP && !(this.ghost?.station && this.ghost.from === k)) {
        const back = this.railRiseMap().back[k];
        if (back != null) draw.push({ base: back, f: () => this.drawStationLegs(i, j) });
        // 승강장은 한 칸보다 길어 뒤쪽 이웃 칸까지 걸침: 걸친 쪽은 그 칸의 선로·열차보다 먼저, 나머지는 이 칸 깊이로 (선로가 끊겨 보이지 않게)
        const side = railNb(RAILS, i, j)[0] % 2 === 0 ? 1 : -1, [pi, pj] = side > 0 ? [i - 1, j] : [i, j - 1], cut = iso.x(i + 0.5, j + 0.5) - side * 6.4;
        const lap = (sd) => (sd === side ? 0 : 0.8), half = (sd) => () => { const c = this.ctx; c.save(); c.beginPath(); c.rect(sd > 0 ? cut - lap(sd) : cut - 80, y - up - 160, 80 + lap(sd), 260); c.clip(); this.drawStation(i, j); c.restore(); };
        if (railHas(RAILS, pi, pj)) { draw.push({ base: Math.min(base, this.railTileBase(pi, pj)) - 0.01, f: half(-side) }); draw.push({ base: base - 0.01, f: half(side) }); }
        else draw.push({ base: base - 0.01, f: () => this.drawStation(i, j) });
      } // 🚉 승강장은 선로 뒤쪽 — 열차가 그 앞을 지나감
      draw.push({ base, f: () => this.drawRailTileUp(i, j) });
    }
    if (this.edit && this.ghost?.station) draw.push({ base: 1e8, f: () => this.drawStationSpots() });
    if (!this.state?.train) return;
    this.trainGlow = night > 0 ? [] : null; // 밤: 그린 칸들의 창문 불빛 자리 (어둠을 덮은 뒤 drawTrainLights 가 그림)
    this.railNets.forEach((net, n) => {
      const T = trainCars(net, this.t + n * 7.3); // 노선마다 엇갈려 출발
      this.trains.push(T);
      this.trainTrail(T, night, n);
      for (const c of T.cars) {
        const x = iso.x(c.i, c.j), y = iso.y(c.i, c.j);
        if (!inView(x, y)) continue;
        const b0 = Math.max(...this.carCorners(c).map(([a, b]) => iso.y(a, b))) + 0.6;
        // 기준은 칸 가운데 — 몸 모서리(꺾이는 곳에선 비스듬히 튀어나옴)로 잡으면 선로를 가리는 나무보다도 앞으로 나와 잎 위로 지나감
        let base = y + 0.6;
        // 열차는 선로 위에 앉아 있으므로, 칸 몸이 걸친 선로 칸(앞뒤로 조금 넉넉히)보다는 늘 나중에 그림 — 앞 칸 선로가 코를 덮지 않게
        for (const s of [-0.7, -0.35, 0, 0.35, 0.7]) {
          const ti = Math.floor(c.i + c.ui * s), tj = Math.floor(c.j + c.uj * s);
          if (RAILS[`${ti},${tj}`]) base = Math.max(base, this.railTileBase(ti, tj) + 0.2); // 선로 칸이 받은 깊이(큰 장식 옆·지붕 위면 올라간 값)보다 늘 뒤
        }
        base = this.bigDecorBase(c.i, c.j, base) + 0.002; // 큰 장식 옆을 지날 땐 그 장식보다 앞 (선로보다도 살짝 뒤에 그려 코가 덮이지 않게)
        base += b0 * 1e-6; // 같은 칸에 걸친 칸끼리는 원래 앞뒤 순서대로
        draw.push({ base, f: () => this.drawCar(c, night) });
      }
    });
  }
  // 한 칸의 선로 모양 (월드 좌표 조각들): 꺾이는 칸은 곡선, 나머지는 가운데에서 이웃 쪽 변 가운데까지
  railPieces(i, j) {
    const nb = railNb(RAILS, i, j), c = [i + 0.5, j + 0.5], m = (d) => [c[0] + RAIL_DIRS[d][0] / 2, c[1] + RAIL_DIRS[d][1] / 2];
    if (nb.length === 2 && (nb[0] + 2) % 4 !== nb[1]) return { nb, pieces: [{ a: m(nb[0]), q: c, b: m(nb[1]) }] };
    // 막다른 끝: 화면 위쪽 끝(+i·+j 로만 이어짐)과 정류장이 선 끝은 칸 끝까지, 나머지는 가운데 멈춤 턱까지
    const full = nb.length === 1 && (nb[0] < 2 || RAILS[`${i},${j}`] === RAIL_STOP);
    return { nb, pieces: nb.map((d) => ({ a: full ? m((d + 2) % 4) : c, b: m(d), cap: nb.length === 1 && d >= 2 })) };
  }
  railStroke(pieces, lift, dy = 0, dx = 0) {
    const ctx = this.ctx, P = ([a, b]) => [iso.x(a, b) + dx, iso.y(a, b) - lift + dy];
    ctx.beginPath();
    for (const p of pieces) {
      ctx.moveTo(...P(p.a));
      if (p.q) ctx.quadraticCurveTo(...P(p.q), ...P(p.b)); else ctx.lineTo(...P(p.b));
    }
    ctx.stroke();
  }
  // 선로·장식·바닥·다리가 바뀔 때만 다시 셈하는 것들 (땅 그림자 모양 · 정류장 계단이 내려오는 곳)
  railMemo() {
    const key = [this.railRiseMap(), this.state?.ground, BRIDGES, isLakeOpen()], C = this.railMemoC;
    return C && key.every((v, n) => v === C.key[n]) ? C : (this.railMemoC = { key, rise: key[0].rise, stairs: {}, shadows: {} });
  }
  // 땅 그림자: 왼쪽 위에서 드는 빛 — 높이 h 인 곳은 오른쪽으로 h × RAIL_SHADE 만큼 떨어진 땅에. 기둥·계단은 발밑에서 뻗어 선로 그림자와 만나고, 열차 그림자도 같이 달림.
  // 모두 같은 방향으로 도는 다각형으로 한 경로에 모아 한 번만 칠함 (따로 칠하면 겹치는 자리가 두 배로 까매짐)
  drawRailShadows(keys) {
    const ctx = this.ctx, C = this.railMemo(), hold = (this.ghost?.station && this.ghost.from) || '', rise = (a, c) => railRiseOn(RAILS, C.rise, a, c), far = (h) => Math.min(h, 62) * RAIL_SHADE, G = (a, b, h = 0, dy = 0) => [iso.x(a, b) + far(h), iso.y(a, b) - this.liftAt(a, b) + dy], FOOT = -4; // 기둥 발 한가운데는 칸 가운데보다 조금 위
    const poly = (...P) => { let area = 0; P.forEach(([x, y], n) => { const [u, v] = P[(n + 1) % P.length]; area += x * v - u * y; }); if (area < 0) P.reverse(); P.forEach((q, n) => (n ? path.lineTo(...q) : path.moveTo(...q))); path.closePath(); };
    let path = new Path2D(); // 모아 칠할 경로
    const leg = (x, y, h, r) => poly([x, y - r], [x + far(h), y - r], [x + far(h), y + r], [x, y + r]); // 땅에서 h 까지 선 것
    if (!C.shadows[hold]) for (const k of keys) {
      const [i, j] = k.split(',').map(Number), c = [i + 0.5, j + 0.5], { nb, pieces } = this.railPieces(i, j), h = RAIL.h + rise(...c), over = this.railOverAt(i, j) != null;
      const at = (q) => { const m = [0, 1].map((n) => q[n] + (c[n] - q[n]) * 0.004); return [iso.x(...q) + far(RAIL.h + rise(...m)), iso.y(...q) - this.liftAt(...m) + FOOT]; };
      for (const q of pieces) { // 선로 띠 (굽은 칸은 여섯 토막)
        const n = q.q ? 6 : 1, pt = (t) => at(q.q ? [0, 1].map((x) => (1 - t) ** 2 * q.a[x] + 2 * t * (1 - t) * q.q[x] + t * t * q.b[x]) : t ? q.b : q.a);
        for (let m = 0; m < n; m++) { const [x0, y0] = pt(m / n), [x1, y1] = pt((m + 1) / n), L = Math.hypot(x1 - x0, y1 - y0) || 1, ex = (x1 - x0) / L / 3, ey = (y1 - y0) / L / 3, ox = -ey * 6, oy = ex * 6; poly([x0 + ox - ex, y0 + oy - ey], [x1 + ox + ex, y1 + oy + ey], [x1 - ox + ex, y1 - oy + ey], [x0 - ox - ex, y0 - oy - ey]); } // 양 끝을 1/3px 겹쳐 실금이 없게
        if (q.q) for (let m = 1; m < n; m++) { const [x, y] = pt(m / n); path.moveTo(x + 2, y); path.arc(x, y, 2, 0, Math.PI * 2); }
      }
      const stop = RAILS[k] === RAIL_STOP, straight = nb.length === 2 && (nb[0] + 2) % 4 === nb[1];
      if (!stop && !over && (!straight || (i + j) % 2 === 0)) leg(...G(...c, 0, FOOT), h, 2);
      if (!stop || hold === k) continue;
      // 🚉 승강장과 차양 · 나선 계단 · 기둥
      const { side, x, y } = this.stationSpot(i, j), sl = stationSlide(RAILS, i, j) || 0, gy = y + rise(...c), spot = (u, v) => (side > 0 ? [c[0] + sl + u, c[1] - v] : [c[0] - v, c[1] + sl + u]);
      for (const [H, u, v0, v1] of [[h, 0.78, 0.12, 0.85], [h + 20, 0.72, 0.2, 0.85]]) poly(...[[-u, v0], [u, v0], [u, v1], [-u, v1]].map((q) => G(...spot(...q), H)));
      if (!over) { const su = this.stationStairs(i, j).u; for (const u of [-0.42, 0.42]) leg(x + side * (u + 0.65) * 16, gy + (u - 0.65) * 8 - 4.6, h, u === su ? 4 : 2); }
    }
    path = new Path2D(C.shadows[hold] ||= path);
    for (const T of this.trains || []) for (const v of T.cars) { const h = RAIL.h + 6 + rise(v.i, v.j); poly(...this.carCorners(v).map(([a, b]) => G(a, b, h, FOOT))); }
    ctx.save();
    ctx.fillStyle = 'rgba(40,50,45,.15)';
    ctx.fill(path);
    ctx.restore();
  }
  // 🏞️ 언덕 위 선로 칸은 그 땅 높이만큼 올려 그림
  // 🚝 지붕 넘기 칸: 기둥은 땅에서 올라간 선로 밑까지 길게 (장식 위 칸은 기둥 없이 건너감)
  drawRailTileUp(i, j) {
    const r = this.riseAt(i + 0.5, j + 0.5);
    this.railNoPillar = r > 0.5;
    if (this.railNoPillar && !this.railOverAt(i, j) && RAILS[`${i},${j}`] !== RAIL_STOP) this.drawRisePillar(i, j, r);
    if (!this.railLiftT(i, j)) { this.drawRailTile(i, j); this.railNoPillar = false; return; }
    this.drawRailTile(i, j); this.ctx.restore(); this.railNoPillar = false;
  }
  // 선로 칸을 땅 높이에 맞춰 올림 (ctx.save 후 변환, 올렸으면 true — 부른 쪽이 restore).
  // 비탈(칸 앞뒤 높이가 다름)에서 j 방향으로 놓인 칸은 화면 x 에 따라 기울여 매끈하게 오르내림 — 기둥은 세로 그대로
  railLiftT(i, j, rise = true) {
    if (rise && this.riseNear(i, j)) return this.railRiseT(i, j);
    const h0 = this.liftAt(i, j + 0.001), h1 = this.liftAt(i, j + 0.999), d = h1 - h0;
    if (!h0 && !h1) return false;
    const ctx = this.ctx;
    ctx.save();
    const alongJ = railHas(RAILS, i, j - 1) || railHas(RAILS, i, j + 1) || !(railHas(RAILS, i - 1, j) || railHas(RAILS, i + 1, j));
    if (Math.abs(d) < 0.5 || !alongJ) { ctx.translate(0, -this.liftAt(i, j + 0.5)); return true; }
    // 칸 가운데 줄(i+0.5) 위 점의 j = i + 0.5 - (x - 214) / 16 → 그 j 의 높이만큼 위로 (높이는 칸 안에서 h0→h1 직선)
    ctx.transform(1, d / 16, 0, 1, 0, -h0 - d * (i + 0.5 - j) - (d * 214) / 16);
    return true;
  }
  // 🚝 지붕 넘기 ------------------------------------------------------------
  // 선로 칸마다 올릴 높이(지붕 위) 표: 선로 아래 장식의 높이(그림 기준점 위 높이 − 발자국 뒤쪽 깊이)가 선로보다 높으면
  // 그 칸을 지붕 위 RAIL_OVER.clear px 까지, 이어진 칸으로는 한 칸에 RAIL_OVER.slope px 씩 내려가는 경사로.
  // over: 장식 위 칸 → 그 장식 앞모서리 깊이 (그 장식보다 나중에 그림). 장식·선로·그림이 바뀔 때만 다시 셈
  railRiseMap() {
    const decor = this.state?.decor || [], nSp = this.spCount();
    const M = this.riseCache;
    if (M && M.decor === decor && M.rails === RAILS && M.nSp === nSp) return M;
    const rise = {}, over = {}, back = {}; // back: 그 칸을 덮은 장식의 뒷모서리 깊이 (지붕 위 정류장의 다리를 장식 뒤에)
    if (Object.keys(RAILS).length) for (const d of decor) {
      if (WALKABLE_DECOR.has(d.id) || RAIL_TALL.has(d.id)) continue;
      const n = footOf(d.id), sp = this.sp[artOf(d)];
      if (!sp) continue;
      const need = sp.ay - n * 8 + RAIL_OVER.clear - RAIL.h;
      if (need <= 0) continue;
      const front = iso.y(d.i + n, d.j + n) - 4 + 0.02;
      for (let a = d.i; a < d.i + n; a++) for (let b = d.j; b < d.j + n; b++) {
        const k = `${a},${b}`;
        if (!railHas(RAILS, a, b)) continue;
        rise[k] = Math.max(rise[k] || 0, need);
        over[k] = Math.max(over[k] ?? -Infinity, front);
        back[k] = Math.min(back[k] ?? Infinity, iso.y(d.i, d.j));
      }
    }
    // 장식 사이가 두 칸 이하면 내려갔다 오르지 않고 그 높이로 이어 건넘 (같은 줄로 곧게 이어진 선로만)
    for (const k of Object.keys(RAILS)) {
      const [i, j] = k.split(',').map(Number);
      for (const [a, b] of [[1, 0], [0, 1]]) {
        const side = (sg) => { let m = 0; for (let t = 1; t <= 3; t++) { const nk = `${i + a * t * sg},${j + b * t * sg}`; if (RAILS[nk] == null) break; if (over[nk] != null) { m = rise[nk]; break; } } return m; };
        const fill = Math.min(side(1), side(-1));
        if (fill > (rise[k] || 0)) rise[k] = fill;
      }
    }
    // 경사로: 이어진 칸으로 퍼뜨림 (한 칸 갈 때마다 slope 씩 낮아짐)
    let todo = Object.keys(rise);
    while (todo.length) {
      const next = [];
      for (const k of todo) {
        const [i, j] = k.split(',').map(Number), v = rise[k] - RAIL_OVER.slope;
        if (v <= 0) continue;
        for (const [a, b] of RAIL_DIRS) {
          const nk = `${i + a},${j + b}`;
          if (RAILS[nk] != null && (rise[nk] || 0) < v) { rise[nk] = v; next.push(nk); }
        }
      }
      todo = next;
    }
    flattenRailBends(RAILS, rise);
    return (this.riseCache = { decor, rails: RAILS, nSp, rise, over, back });
  }
  // 선로 위 아무 점(i, j 실수)의 지붕 넘기 높이: 칸 가운데 값들 사이를 이어 매끈하게 (선로가 없는 칸은 그 점이 놓인 칸 값으로)
  riseAt(fi, fj) {
    const R = this.railRiseMap().rise;
    const ti = Math.floor(fi), tj = Math.floor(fj), own = R[`${ti},${tj}`] || 0;
    if (railHas(RAILS, ti, tj)) return railRiseOn(RAILS, R, fi, fj);
    const i0 = Math.floor(fi - 0.5), j0 = Math.floor(fj - 0.5), u = fi - 0.5 - i0, v = fj - 0.5 - j0;
    const at = (a, b) => (railHas(RAILS, a, b) ? R[`${a},${b}`] || 0 : own);
    return (at(i0, j0) * (1 - u) + at(i0 + 1, j0) * u) * (1 - v) + (at(i0, j0 + 1) * (1 - u) + at(i0 + 1, j0 + 1) * u) * v;
  }
  riseNear(i, j) { const R = this.railRiseMap().rise; return [[0, 0], ...RAIL_DIRS].some(([a, b]) => R[`${i + a},${j + b}`] > 0); }
  railOverAt(i, j) { return this.railRiseMap().over[`${i},${j}`]; }
  // 선로가 달리는 높이 = 땅 높이(언덕) + 지붕 넘기
  railUp(i, j) { return this.liftAt(i, j) + this.riseAt(i, j); }
  // 선로 칸을 그릴 깊이: 큰 장식 옆이면 그 장식보다 뒤, 지붕 위 칸이면 그 장식보다 뒤 (지붕 위로 보이게)
  railTileBase(i, j) {
    const base = this.bigDecorBase(i + 0.5, j + 0.5, iso.y(i + 0.5, j + 0.5) + 0.5), o = this.railOverAt(i, j);
    return o != null ? Math.max(base, o) : base;
  }
  // 지붕 넘기 칸을 선로 방향으로 기울여 올림 (railLiftT 와 같은 약속: save 후 변환, 부른 쪽이 restore)
  railRiseT(i, j) {
    const ctx = this.ctx, U = (a, b) => this.railUp(a, b);
    const ni = railHas(RAILS, i - 1, j) || railHas(RAILS, i + 1, j), nj = railHas(RAILS, i, j - 1) || railHas(RAILS, i, j + 1);
    ctx.save();
    if (nj && !ni) { // j 로 놓인 칸: 화면 x 가 16 줄 때 j 가 1 늘어남
      const h0 = U(i + 0.5, j + 0.001), d = U(i + 0.5, j + 0.999) - h0, xs = iso.x(i + 0.5, j);
      ctx.transform(1, d / 16, 0, 1, 0, -h0 - (d * xs) / 16);
    } else if (ni && !nj) { // i 로 놓인 칸: 화면 x 가 16 늘 때 i 가 1 늘어남
      const h0 = U(i + 0.001, j + 0.5), d = U(i + 0.999, j + 0.5) - h0, xs = iso.x(i, j + 0.5);
      ctx.transform(1, -d / 16, 0, 1, 0, -h0 + (d * xs) / 16);
    } else ctx.translate(0, -U(i + 0.5, j + 0.5)); // 꺾임·갈림: 칸 가운데 높이로
    return true;
  }
  // 경사로 칸의 긴 기둥: 땅(언덕이면 그 높이)에서 올라간 선로 밑까지. 곧은 선로는 한 칸 걸러 (보통 기둥과 같은 규칙)
  drawRisePillar(i, j, r) {
    const nb = railNb(RAILS, i, j), straight = nb.length === 2 && (nb[0] + 2) % 4 === nb[1];
    if (straight && (i + j) % 2 !== 0) return;
    const ctx = this.ctx, x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5) - this.liftAt(i, j + 0.5), A = this.railArts?.[this.railThemeId()], S = A?.pillar;
    if (S) { const P = RAIL_PIECES.pillar; ctx.drawImage(S.c, x + P.x, y + P.y - r, P.w, P.h + r); return; }
    const C = this.railPal(), h = RAIL.h + r;
    ctx.fillStyle = 'rgba(40,40,30,.22)'; ctx.beginPath(); ctx.ellipse(x, y, 3.4, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.pillar[0]; ctx.fillRect(x - 1.9, y - h + 2, 1.9, h - 2);
    ctx.fillStyle = C.pillar[1]; ctx.fillRect(x, y - h + 2, 1.9, h - 2);
    ctx.fillStyle = C.pillar[2]; ctx.fillRect(x - 3, y - h + 1, 6, 2.2);
  }
  drawRailTile(i, j) {
    const ctx = this.ctx, h = RAIL.h, { nb, pieces } = this.railPieces(i, j), C = this.railPal();
    const straight = nb.length === 2 && (nb[0] + 2) % 4 === nb[1];
    const art = this.railArts?.[this.railThemeId()];
    if (art) return this.drawRailArt(i, j, nb, straight, art, C);
    // 기둥: 곧은 선로는 한 칸 걸러, 꺾임·갈림·끝 칸엔 꼭
    if ((!straight || (i + j) % 2 === 0) && !this.railNoPillar) {
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      ctx.fillStyle = 'rgba(40,40,30,.22)';
      ctx.beginPath(); ctx.ellipse(x, y, 3.4, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.pillar[0]; ctx.fillRect(x - 1.9, y - h + 2, 1.9, h - 2);
      ctx.fillStyle = C.pillar[1]; ctx.fillRect(x, y - h + 2, 1.9, h - 2);
      ctx.fillStyle = C.pillar[2]; ctx.fillRect(x - 3, y - h + 1, 6, 2.2); // 받침
    }
    ctx.save();
    ctx.lineCap = 'butt';
    if (!pieces.length) { // 혼자 있는 칸: 짧은 받침대만
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5) - h;
      ctx.fillStyle = C.beam[1]; ctx.fillRect(x - 4, y, 8, 3);
      ctx.fillStyle = C.beam[0]; ctx.fillRect(x - 4, y - 1, 8, 2);
      ctx.restore();
      return;
    }
    ctx.strokeStyle = C.beam[1]; ctx.lineWidth = 4.4; this.railStroke(pieces, h, 2.2); // 옆면
    ctx.lineCap = 'square'; // 윗면은 조금 넘치게 → 앞 칸 옆면과의 이음새가 깔끔
    ctx.strokeStyle = C.beam[0]; ctx.lineWidth = 3.6; this.railStroke(pieces, h); // 윗면
    ctx.lineCap = 'butt';
    ctx.strokeStyle = C.beam[2]; ctx.lineWidth = 0.6; this.railStroke(pieces, h + 0.2); // 가운데 홈
    // 막다른 끝: 멈춤 턱
    for (const p of pieces) {
      if (!p.cap) continue;
      const x = iso.x(...p.a), y = iso.y(...p.a) - h;
      ctx.fillStyle = C.stop[0]; ctx.fillRect(x - 2.2, y - 2.6, 4.4, 2.6);
      ctx.fillStyle = C.stop[1]; ctx.fillRect(x - 2.2, y - 0.4, 4.4, 1);
    }
    ctx.restore();
  }
  // 🚝 선로 그림 맞추기: 그림마다 선로 끝(가장 왼·오른쪽 열의 윗면)을 재서, 곡선·끝 부품의 양 끝이 곧은 선로의 끝과
  // 정확히 겹치는 자리·크기({부품: {x, y, w, h}}, 칸 가운데 기준 논리 px → A[부품].at)를 계산. Gemini 그림마다 굵기·여백이 달라도 이음매가 맞음.
  // 곧은 선로는 가이드 상자에 놓고 기준으로 삼음. 재기 어려우면(at 없음) 가이드 상자(RAIL_PIECES)대로
  railFit(t) {
    const fit = {};
    const alpha = (p) => {
      const img = this.spriteImgs[`img-tree-rail-${t}-${p}`];
      if (!img?.width) return null;
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
      const solid = (x, y) => d[(y * W + x) * 4 + 3] > 128;
      // 왼쪽(side=-1)·오른쪽(1) 가장자리 띠에서 위에서부터 칠해진 줄들 (끊긴 덩어리마다 첫 줄)
      const runs = (side) => {
        const band = Math.max(2, Math.round(W * 0.03)), x0 = side < 0 ? 0 : W - band, out = [];
        let inRun = false;
        for (let y = 0; y < H; y++) {
          let any = false;
          for (let x = x0; x < x0 + band && !any; x++) any = solid(x, y);
          if (any && !inRun) out.push(y);
          inRun = any;
        }
        return out;
      };
      return { W, H, runs };
    };
    const S = alpha('straight'), P0 = RAIL_PIECES.straight;
    if (!S) return fit;
    const k = P0.w / S.W, sl = S.runs(-1)[0], sr = S.runs(1)[0];
    if (sl == null || sr == null) return fit;
    const L = [P0.x, P0.y + k * sl], R = [P0.x + P0.w, P0.y + k * sr]; // -i 끝(왼 위) · +i 끝(오른 아래) 윗면 꼭짓점
    const put = (p, at) => { if (at.every(Number.isFinite) && at[2] > 0) fit[p] = { x: at[0], y: at[1], w: at[2], h: at[3] }; };
    const cap = alpha('cap'), cup = alpha('cup'), side = alpha('side'), end = alpha('end');
    if (cap) { // ∩: 왼 끝 = +j 쪽(곧은 선로 뒤집은 것의 오른 끝), 오른 끝 = +i 쪽
      const a = cap.runs(-1)[0], b = cap.runs(1)[0], s = (2 * R[0]) / cap.W;
      put('cap', [-R[0], R[1] - (s * (a + b)) / 2, s * cap.W, s * cap.H]);
    }
    if (cup) { // ∪: 왼 끝 = -i 쪽, 오른 끝 = -j 쪽
      const a = cup.runs(-1)[0], b = cup.runs(1)[0], s = (-2 * L[0]) / cup.W;
      put('cup', [L[0], L[1] - (s * (a + b)) / 2, s * cup.W, s * cup.H]);
    }
    if (side) { // <: 맨 윗줄 = -j 끝 윗면, 오른쪽 띠에서 아래 절반의 첫 덩어리 = +i 끝 윗면 (위 끝·받침이 오른쪽에 닿아도 건너뜀)
      const bot = side.runs(1).find((y) => y > side.H * 0.4);
      if (bot > 0) {
        const s = (R[1] - L[1]) / bot;
        put('side', [R[0] - s * side.W, L[1], s * side.W, s * side.H]);
      }
    }
    if (end) { // 멈춤 턱: 곧은 선로와 같은 배율, 왼 끝 = -i 쪽
      const a = end.runs(-1)[0];
      put('end', [L[0], L[1] - k * a, k * end.W, k * end.H]);
    }
    return fit;
  }
  // 🚝 그림으로 그리는 선로 한 칸: 기둥(곧은 선로는 한 칸 걸러) → 선로 부품. 갈림길·한쪽 끝은 곧은 선로의 반쪽씩을 잘라 이어 붙임
  drawRailArt(i, j, nb, straight, A, C) {
    const ctx = this.ctx, x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
    // 부품 하나: mirror 면 칸 가운데 세로선 기준 좌우 반전, half: 1 = 오른쪽 반만, -1 = 왼쪽 반만
    const put = (name, mirror = false, half = 0, edge = 0) => { // edge: 부품의 오른쪽 끝이 선로를 따라 이 자리(x)까지 오게 밀어 놓음
      const P = RAIL_PIECES[name], S = A[name];
      if (!S) return;
      ctx.save();
      ctx.translate(x, y);
      if (mirror) ctx.scale(-1, 1);
      if (half) { ctx.beginPath(); ctx.rect(half > 0 ? 0 : -30, -60, 30, 80); ctx.clip(); }
      let w = P.w || (RAIL_PIECES.straight.w * S.iw) / (A.straight?.iw || S.iw), h = P.h ?? w * S.a, px = P.x, py = P.y;
      if (S.at) ({ x: px, y: py, w, h } = S.at); // 그림에서 잰 자리 (railFit)
      else if (P.right) { h = P.hb; w = h / S.a; px = P.x + P.w - w; }
      else if (P.bottom) py = P.y + P.hb - h;
      const dx = edge ? edge - (px + w) : 0;
      ctx.drawImage(S.c, px + dx, py + dx / 2, w, h);
      ctx.restore();
    };
    if ((!straight || (i + j) % 2 === 0) && !this.railNoPillar && RAILS[`${i},${j}`] !== RAIL_STOP) put('pillar'); // 정류장 칸은 정류장 기둥이 받침 (앞을 막으면 나선 계단이 안 보임) · // 지붕 넘기 칸은 drawRisePillar 가 긴 기둥을
    const has = (d) => nb.includes(d), key = nb.slice().sort().join('');
    if (key === '02') put('straight');
    else if (key === '13') put('straight', true);
    else if (key === '01') put('cap');
    else if (key === '23') put('cup');
    else if (key === '03') put('side');
    else if (key === '12') put('side', true);
    else if (key === '0' || key === '1') put('straight', key === '1'); // 화면 위쪽 끝: 마감된 선로 끝이 그대로 보임
    else if (key === '2' || key === '3') {
      if (RAILS[`${i},${j}`] === RAIL_STOP) { put('straight', key === '3'); put('end', key === '3', 0, 11.5); } // 정류장 앞에선 승강장 끝까지 이어 놓고 멈춤 턱
      else put('end', key === '3');
    } else if (nb.length) { // 갈림길: 이웃 쪽 반쪽 곧은 선로들
      if (has(0)) put('straight', false, 1);
      if (has(2)) put('straight', false, -1);
      if (has(1)) put('straight', true, 1);
      if (has(3)) put('straight', true, -1);
    }
  }
  // 🚉 정류장: 선로 뒤쪽(화면 위쪽)에 붙은 승강장. 열차는 늘 그 앞을 지나감. 다리는 선로 기둥과 같은 그림으로 땅까지, 시곗바늘은 게임 시각
  drawStation(i, j, flat = false) {
    const A = this.railArts?.[this.railThemeId()], S = A?.station;
    if (!S) return;
    const ctx = this.ctx, { x, y, side } = this.stationSpot(i, j, flat);
    const P = RAIL_PIECES.station, K = STATION_CLOCK;
    if (flat || this.railOverAt(i, j) == null) this.drawStationLegs(i, j, flat);
    ctx.save();
    ctx.translate(x, y);
    if (side < 0) ctx.scale(-1, 1);
    ctx.drawImage(S.c, P.x, P.y, P.w, P.h);
    ctx.restore();
    this.drawStationClock(x + side * K.x, y + K.y, K.r, flat);
  }
  // 정류장 시계: 12·3·6·9시 눈금 · 굵고 짧은 시침 · 가늘고 긴 분침 · 1초마다 째깍 도는 빨간 초침 (still: 꾸미기 칸 그림은 10시 10분에 멈춤)
  drawStationClock(cx, cy, r, still = false) {
    const ctx = this.ctx, now = still ? 10 + 10 / 60 : this.hourNow(), ms = Date.now() % 60000, sec = Math.floor(ms / 1000), f = Math.min(1, (ms % 1000) / 140);
    const line = (turn, from, to, w, col) => { const a = turn * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), q = Math.sin(a); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(cx + c * from * r, cy + q * from * r); ctx.lineTo(cx + c * to * r, cy + q * to * r); ctx.stroke(); };
    ctx.save();
    ctx.lineCap = 'round';
    for (let n = 0; n < 4; n++) line(n / 4, 0.8, 0.94, n ? 0.42 : 0.62, '#7a5a3c');
    line(now / 12, 0, 0.46, 0.95, '#4a3322');
    line(now % 1, 0, 0.74, 0.5, '#4a3322');
    if (!still) line((sec - 1 + f + Math.sin(f * Math.PI) * 0.25) / 60, -0.22, 0.8, 0.3, '#d8452e'); // 넘어갈 때 살짝 튕김
    ctx.fillStyle = still ? '#4a3322' : '#d8452e'; ctx.beginPath(); ctx.arc(cx, cy, 0.46, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 승강장 밑 한가운데 줄: 앞쪽 끝은 기둥, 반대쪽 끝은 땅에서 올라오는 나선 계단. 지붕 위 정류장은 그 건물보다 먼저 따로 그려 지붕이 아래를 가림
  drawStationLegs(i, j, flat = false) {
    const A = this.railArts?.[this.railThemeId()], { x, y, side } = this.stationSpot(i, j, flat), rise = flat ? 0 : this.riseAt(i + 0.5, j + 0.5), Q = RAIL_PIECES.pillar;
    if (!A) return;
    const { u: su, deck } = flat ? { u: -0.42 } : this.stationStairs(i, j);
    if (deck) for (const [a, b] of deck.at) this.drawBridgePiece('wood', 'deck', iso.x(a, b), iso.y(a, b), 0, 0, deck.axis === 'j'); // 물 위: 계단 밑에서 땅까지 나무 발판
    for (const u of [-0.42, 0.42]) {
      const px = x + side * (u + 0.65) * 16, py = y + (u - 0.65) * 8;
      if (u === su && A.stairs) this.drawStairs(A.stairs.c, px, py + rise - 4.6, 21.8 + rise, side);
      else if (A.pillar) this.ctx.drawImage(A.pillar.c, px + Q.x, py + Q.y - 1, Q.w, Q.h + rise);
    }
  }
  // 정류장 계단이 내려오는 곳. u: 승강장의 어느 쪽 끝(±0.42, 반대쪽 끝은 기둥) — 땅에 닿는 쪽으로.
  // 양쪽 다 물이면 가까운 땅까지 놓을 나무 발판 deck { axis, at: [[i, j] 한 칸 크기 조각의 위 꼭짓점] }. 두 칸 안에 땅이 없으면 far
  stationStairs(i, j) { return this.railMemo().stairs[`${i},${j}`] ||= this.findStationStairs(i, j); }
  findStationStairs(i, j) {
    const { x, y, side } = this.stationSpot(i, j), gy = y + this.railUp(i + 0.5, j + 0.5) - iso.y(0, 0);
    const wet = (a, b) => this.wetAt(Math.floor(a), Math.floor(b)) && !BRIDGES[`${Math.floor(a)},${Math.floor(b)}`];
    let best = null;
    for (const u of [-0.42, 0.42]) {
      const X = (x + side * (u + 0.65) * 16 - iso.x(0, 0)) / 16, Y = (gy + (u - 0.65) * 8 - 4.6) / 8, a = (X + Y) / 2, b = (Y - X) / 2, R = 0.28;
      if (![[R, R], [R, -R], [-R, R], [-R, -R]].some(([c, d]) => wet(a + c, b + d))) return { u };
      for (const [c, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let n = 0;
        while (n <= 2.5 && [-R, R].some((e) => wet(a + c * n + (c ? 0 : e), b + d * n + (d ? 0 : e)))) n += 0.1;
        if (n <= 2.5 && (!best || n < best.n - 0.05)) best = { n, u, deck: { axis: c ? 'i' : 'j', at: Array.from({ length: Math.max(0, Math.ceil(n - 0.15)) + 1 }, (_, k) => [a - 0.5 + c * Math.min(k, n), b - 0.5 + d * Math.min(k, n)]).sort((p, q) => p[0] + p[1] - q[0] - q[1]) } };
      }
    }
    return best || { u: -0.42, far: true };
  }
  // 나선 계단을 바닥 (x, y) 에서 높이 h 만큼 (위 끝은 승강장 그림이 덮음). 그림보다 높으면 맨 위 한 바퀴를 되풀이해 이어 붙임
  drawStairs(img, x, y, h, side) {
    const ctx = this.ctx, S = STAIRS, k = img.width / S.w, low = Math.min(h, S.reach);
    ctx.save();
    ctx.translate(x, y);
    if (side < 0) ctx.scale(-1, 1);
    const band = (from, to, at) => ctx.drawImage(img, 0, (S.foot - to) * k, img.width, (to - from) * k, -S.ax, -at - (to - from), S.w, to - from); // 그림의 높이 from~to 를 바닥에서 at 위에
    for (let at = S.reach + S.turn * Math.max(0, Math.ceil((h - S.reach) / S.turn) - 1); at >= S.reach && h > S.reach; at -= S.turn) band(S.reach - S.turn - 0.1, S.reach - S.turn + Math.min(S.turn, h - at), at - 0.1);
    band(S.foot - S.h, low, S.foot - S.h);
    ctx.restore();
  }
  // 정류장 그림의 기준점(화면)과 방향. side: 1 = i 로 놓인 선로(↘), -1 = j(↙, 그림 반전). 그림 좌표 (px, py) → (x + side·px, y + py)
  stationSpot(i, j, flat = false) {
    const nb = railNb(RAILS, i, j), side = !nb.length || nb[0] % 2 === 0 ? 1 : -1, sl = flat ? 0 : stationSlide(RAILS, i, j) || 0;
    return { side, x: iso.x(i + 0.5, j + 0.5) + side * (STATION_NEAR.x + sl * 16), y: iso.y(i + 0.5, j + 0.5) + STATION_NEAR.y + sl * 8 - (flat ? 0 : this.railUp(i + 0.5, j + 0.5)) };
  }
  stationHull(i, j) { const { x, y, side } = this.stationSpot(i, j); return STATION_HULL.map(([a, b]) => [x + side * a, y + b]); }
  // 이 점(화면 논리 px)에 보이는 정류장 [i, j] — 겹치면 앞의 것
  stationAt(x, y) {
    let best = null;
    for (const k of this.railStops || []) {
      const [i, j] = k.split(',').map(Number), H = this.stationHull(i, j);
      const s = H.map(([ax, ay], n) => { const [bx, by] = H[(n + 1) % H.length]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax); });
      if ((s.every((v) => v >= 0) || s.every((v) => v <= 0)) && (!best || i + j > best[0] + best[1])) best = [i, j];
    }
    return best;
  }
  // 이 점에 보이는(떠 있는 높이의) 선로 칸. 없으면 null
  railSeenAt(x, y) {
    let best = null, bd = 1.2;
    for (const k of Object.keys(RAILS)) {
      const [i, j] = k.split(',').map(Number), dx = Math.abs(iso.x(i + 0.5, j + 0.5) - x);
      if (dx > 20) continue;
      const d = dx / 16 + Math.abs(iso.y(i + 0.5, j + 0.5) - RAIL.h + 1 - this.railUp(i + 0.5, j + 0.5) - y) / 8;
      if (d < bd) { bd = d; best = { i, j }; }
    }
    return best;
  }
  // 🚉 이 칸에 정류장을 세울 수 있나 (from: 옮기는 중인 정류장의 제자리). 못 하면 [이유, 값]
  stationProblem(i, j, from = null) {
    const k = `${i},${j}`, M = this.state?.monorail, ends = (a, b) => this.railUp(i + 0.5 + a, j + 0.5 + b), nb = railNb(RAILS, i, j);
    if (!railHas(RAILS, i, j)) return ['선로 위에 세워요'];
    if (k === from) return null;
    if (RAILS[k] === RAIL_STOP) return ['정류장이 있는 곳이에요'];
    if (!railStraight(RAILS, i, j)) return ['곧은 선로 위에만 세울 수 있어요'];
    if (stationSlide(RAILS, i, j) == null) return ['양옆 선로가 굽어 있어 자리가 좁아요'];
    if (Math.abs(nb[0] % 2 === 0 ? ends(0.49, 0) - ends(-0.49, 0) : ends(0, 0.49) - ends(0, -0.49)) > 1.5) return ['비탈진 선로에는 세울 수 없어요'];
    if (this.stationStairs(i, j).far) return ['물 한가운데라 계단을 내릴 땅이 없어요'];
    return from == null && this.railStops.length >= (M?.stations ?? 0) ? ['정류장은 {n}개까지예요', { n: M?.stations ?? 0 }] : null;
  }
  // 밤 정류장: 차양 밑 노란 등불 (어둠을 덮은 뒤)
  drawStationLights(night) {
    if (!this.railStops?.length) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const k of this.railStops) {
      const [i, j] = k.split(',').map(Number), q = this.stationSpot(i, j);
      if (this.ghost?.station && this.ghost.from === k) continue;
      const x = q.x + q.side * 10.5, y = q.y - 39, g = ctx.createRadialGradient(x, y, 1, x, y, 20);
      g.addColorStop(0, `rgba(255,205,120,${0.5 * night})`); g.addColorStop(0.45, `rgba(255,190,100,${0.2 * night})`); g.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 20, y - 20, 40, 40);
    }
    ctx.restore();
  }
  // 정류장을 들고 있는 동안: 세울 수 있는 곧은 칸을 금빛으로. 열차가 안 다니는 노선엔 말풍선도
  drawStationSpots() {
    const ctx = this.ctx, pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
    const lines = railLines(RAILS);
    for (const l of lines) {
      ctx.save();
      for (const [i, j] of l.tiles) {
        if (this.stationProblem(i, j, this.ghost.from)) continue;
        const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5) - RAIL.h - 1 - this.railUp(i + 0.5, j + 0.5);
        ctx.beginPath(); ctx.ellipse(x, y, 4.6, 2.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 206, 84, ${l.runs ? 0.45 : 0.7 + pulse * 0.3})`; ctx.fill();
        ctx.strokeStyle = 'rgba(150,95,25,.8)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      ctx.restore();
    }
    for (const l of lines) if (!l.runs) {
      const [i, j] = l.tiles.reduce((m, q) => (q[0] + q[1] < m[0] + m[1] ? q : m));
      this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - RAIL.h - 20 - this.railUp(i + 0.5, j + 0.5), tr(msg('열차가 없는 선로')), false, 12);
    }
  }
  // 이 칸의 노선에 열차가 다니는지
  railRunsAt(i, j) { return !!railLines(RAILS).find((l) => l.tiles.some(([a, b]) => a === i && b === j))?.runs; }
  railLinked(i, j) { return railNb(RAILS, i, j).length > 0; } // 옆 칸과 이어진 선로인지 (한 칸짜리는 노선이 아님)
  // 꾸미기 칸에 보일 정류장 그림 (지금 테마 색 · 테마마다 한 번만 그림)
  stationThumb() {
    const t = this.railThemeId(), M = (this.stationThumbs ||= {});
    if (M[t] || !this.railArts?.[t]?.station) return M[t] || '';
    const c = document.createElement('canvas'), keep = [this.ctx, RAILS];
    c.width = 132; c.height = 132;
    this.ctx = c.getContext('2d');
    this.ctx.setTransform(2.1, 0, 0, 2.1, 66 - 2.1 * (iso.x(0.5, 0.5) + 10), 128 - 2.1 * iso.y(0.5, 0.5));
    try { RAILS = { '0,0': RAIL_STOP, '1,0': 1, '-1,0': 1 }; this.drawStation(0, 0, true); this.drawRailTile(0, 0); M[t] = c.toDataURL(); } catch { return ''; } finally { [this.ctx, RAILS] = keep; }
    return M[t];
  }
  // 열차 한 칸의 바닥 네 꼭짓점 (월드): 앞오른·뒤오른·뒤왼·앞왼
  carCorners(c) {
    const L = RAIL.len / 2, w = RAIL.wide / 2, vi = -c.uj, vj = c.ui;
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [c.i + c.ui * L * a + vi * w * b, c.j + c.uj * L * a + vj * w * b]);
  }
  // 🏞️ 비탈을 오르내리는 칸: 그 자리 비탈 기울기 (화면 x 1px 당 y 변화). j 축으로 달릴 때만, 세로선은 그대로 두고 몸만 비스듬히
  // 🚝 지붕 넘기 경사로도: i 축으로 달릴 땐 i 로 한 칸 갈 때 오르는 만큼 (화면 x 가 16 늘 때 y 가 그만큼 위로 → 음수 기울기)
  carTilt(c) {
    const R = (a, b) => this.riseAt(a, b);
    if (Math.abs(c.uj) < Math.abs(c.ui)) return -(R(c.i + 0.5, c.j) - R(c.i - 0.5, c.j)) / 16;
    const rk = (R(c.i, c.j + 0.5) - R(c.i, c.j - 0.5)) / 16;
    if (!this.liftAt(c.i, c.j) && !this.liftAt(c.i, c.j + 0.6)) return rk;
    const h = (j) => (isLakeOpen() && behindCliff(Math.floor(c.i), Math.floor(j)) ? this.cliffH(j) : 0);
    return (h(c.j + 0.5) - h(c.j - 0.5)) / 16 + rk;
  }
  drawCar(c, night) {
    const art = this.railArts?.[this.railThemeId()];
    if (art) return this.drawCarArt(c, art);
    const up = this.railUp(c.i, c.j), k = Math.max(-CAR_SHEAR_MAX, Math.min(CAR_SHEAR_MAX, this.carTilt(c) * CAR_SHEAR));
    if (up || k) {
      const x0 = iso.x(c.i, c.j);
      this.ctx.save(); this.ctx.translate(x0, -up); this.ctx.transform(1, k, 0, 1, 0, 0); this.ctx.translate(-x0, 0);
      this.drawCarFlat(c, night); this.ctx.restore(); return;
    }
    this.drawCarFlat(c, night);
  }
  drawCarFlat(c, night) {
    const ctx = this.ctx, K = this.carCorners(c), z0 = RAIL.h + 1, z1 = z0 + RAIL.tall;
    const P = ([a, b], z) => [iso.x(a, b), iso.y(a, b) - z];
    const quad = (e0, e1, za, zb, t0 = 0, t1 = 1) => {
      const l = (t) => [e0[0] + (e1[0] - e0[0]) * t, e0[1] + (e1[1] - e0[1]) * t];
      const pts = [P(l(t0), za), P(l(t1), za), P(l(t1), zb), P(l(t0), zb)];
      ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath();
    };
    const vi = -c.uj, vj = c.ui;
    // 옆면 네 개: [두 꼭짓점, 바깥 방향, 긴 면인가, 운전석 면인가]
    const faces = [
      [K[0], K[1], [vi, vj], true, false],
      [K[1], K[2], [-c.ui, -c.uj], false, c.nose === -1 || c.nose === 2],
      [K[2], K[3], [-vi, -vj], true, false],
      [K[3], K[0], [c.ui, c.uj], false, c.nose === 1 || c.nose === 2],
    ];
    const C = this.railPal(), win = night > 0.45 ? '#ffd98a' : C.win, winHi = night > 0.45 ? '#fff1c4' : C.winHi;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const [e0, e1, n, long, cab] of faces) {
      if (n[0] + n[1] <= 0.02) continue; // 보는 쪽(앞)으로 향한 면만
      const right = n[0] > n[1]; // 오른쪽 아래를 보는 면은 조금 어둡게
      quad(e0, e1, z0, z1); ctx.fillStyle = right ? C.shade : C.body; ctx.fill();
      ctx.strokeStyle = 'rgba(70,60,50,.55)'; ctx.lineWidth = 0.5; ctx.stroke();
      quad(e0, e1, z0, z0 + 1.8); ctx.fillStyle = C.skirt; ctx.fill(); // 아랫단 (선로를 감싸는 치마)
      quad(e0, e1, z0 + 1.8, z0 + 2.9); ctx.fillStyle = right ? C.stripe2 : C.stripe; ctx.fill(); // 띠
      if (long) {
        for (const [t0, t1] of [[0.12, 0.34], [0.39, 0.61], [0.66, 0.88]]) {
          quad(e0, e1, z0 + 3.9, z1 - 1.3, t0, t1); ctx.fillStyle = win; ctx.fill();
          quad(e0, e1, z1 - 1.9, z1 - 1.3, t0, t1); ctx.fillStyle = winHi; ctx.fill();
        }
      } else if (cab) {
        quad(e0, e1, z0 + 3.6, z1 - 1, 0.14, 0.86); ctx.fillStyle = night > 0.45 ? '#3b4d5e' : '#2f4858'; ctx.fill(); // 앞유리
        quad(e0, e1, z1 - 1.8, z1 - 1, 0.2, 0.8); ctx.fillStyle = '#8fb6cc'; ctx.fill();
        for (const t of [0.22, 0.78]) { quad(e0, e1, z0 + 2.1, z0 + 2.8, t - 0.06, t + 0.06); ctx.fillStyle = night > 0.45 ? '#fff4c0' : '#fff8e6'; ctx.fill(); } // 전조등
      }
    }
    // 지붕: 둘레 한 단 + 가운데 볼록
    ctx.beginPath(); K.forEach((k, n) => ctx[n ? 'lineTo' : 'moveTo'](...P(k, z1))); ctx.closePath();
    ctx.fillStyle = C.roof; ctx.fill(); ctx.strokeStyle = 'rgba(70,60,50,.55)'; ctx.lineWidth = 0.5; ctx.stroke();
    const mid = K.map(([a, b]) => [c.i + (a - c.i) * 0.72, c.j + (b - c.j) * 0.6]);
    ctx.beginPath(); mid.forEach((k, n) => ctx[n ? 'lineTo' : 'moveTo'](...P(k, z1 + 1.1))); ctx.closePath();
    ctx.fillStyle = C.roof2; ctx.fill();
    ctx.restore();
  }
  // 🚝 그림 열차 한 칸. 나아가는 방향의 화면 상자(carCorners)에 맞춰 그림:
  // 그림은 가장 가까운 45° 방향 것(↘·↙=car-a 반전 / →·← = car-b / ↓·↑ = car-c)을 그 방향 상자에 맞춘 크기로, 자리(밑단 가운데)는 지금 방향 상자를 따라감.
  // b·c 그림이 없으면 car-a 를 폭만 좁혀 돎
  drawCarArt(c, A) {
    if (!A['car-a']) return;
    // 🏞️ 비탈·지붕 넘기 경사로: 달리는 방향 그대로의 그림을 쓰고, 선로처럼 화면에서 세로로 기울임 (tilt = 화면 x 1px 당 y 변화).
    // 기울어진 방향의 평지 그림을 고르면 가파른 곳에서 옆·앞모습 그림으로 바뀌어 차가 꺾이는 것처럼 보였음
    // 그림은 기울기의 CAR_SHEAR 만큼만, 최대 CAR_SHEAR_MAX 까지만 비틂 — 오르내리는 느낌은 칸마다 다른 높이(railUp)로 충분하고, 다 비틀면 차가 찌그러져 보임
    const tilt = Math.max(-CAR_SHEAR_MAX, Math.min(CAR_SHEAR_MAX, this.carTilt(c) * CAR_SHEAR));
    const z = RAIL.h - 2.5, box = (ui, uj) => {
      const K = this.carCorners({ i: c.i, j: c.j, ui, uj }), xs = K.map(([p, q]) => iso.x(p, q)), ys = K.map(([p, q]) => iso.y(p, q));
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      return { w: x1 - x0, h: Math.max(...ys) - Math.min(...ys) + 8, cx: (x0 + x1) / 2, bottom: Math.max(...ys) };
    };
    const now = box(c.ui, c.uj), k8 = ((Math.round(Math.atan2(c.uj, c.ui) / (Math.PI / 4)) % 8) + 8) % 8;
    const turn = A['car-b'] && A['car-c'];
    let S, name = 'car-a', mirror = false, sx = 1, sy = 1;
    if (turn) {
      name = k8 % 2 === 0 ? 'car-a' : k8 % 4 === 1 ? 'car-c' : 'car-b';
      mirror = k8 % 4 === 2;
      S = A[name];
      const a = (k8 * Math.PI) / 4, ref = box(Math.cos(a), Math.sin(a));
      const fit = Math.sqrt((ref.w / S.iw) * (ref.h / (S.iw * S.a))); // 그림 방향 상자에 넓이로 맞춤 (비율은 그림 그대로)
      sx = S.iw * fit; sy = S.iw * S.a * fit;
    } else {
      S = A['car-a'];
      const ai = Math.abs(c.ui), aj = Math.abs(c.uj), f = (ai - aj) / (ai + aj || 1); // 1 = i 축, -1 = j 축
      const ref = box(1, 0);
      mirror = f < 0; sx = ref.w * (0.4 + 0.6 * Math.abs(f)); sy = ref.w * S.a;
    }
    const ctx = this.ctx, up = this.railUp(c.i, c.j); // 🏞️ 언덕 위·지붕 넘기 선로를 달릴 땐 그 높이만큼 위로
    ctx.save();
    ctx.translate(now.cx, now.bottom - z - up);
    if (tilt) ctx.transform(1, tilt, 0, 1, 0, 0);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(S.c, -sx / 2, -sy, sx, sy);
    ctx.restore();
    this.trainGlow?.push({ lit: A[`${name}-lit`], x: now.cx, y: now.bottom - z - up, mirror, sx, sy, tilt });
  }
  // 🚝 낮에 달리는 열차 뒤로 테마 따라 흩날리는 것: 봄 벚꽃잎 · 여름 나뭇잎 · 가을 단풍잎 · 겨울 눈꽃 (멈춰 있을 땐 안 날림)
  trainTrail(T, night, n) {
    const h = T.cars[0], prev = this.trailHeads[n], dt = this.lastDt || 0;
    this.trailHeads[n] = [h.i, h.j];
    if (!prev || night >= 0.6 || !dt) return;
    const sp = Math.hypot(h.i - prev[0], h.j - prev[1]) / dt; // 칸/초
    if (sp < 0.15 || sp > 10) return; // 서 있거나 방향 바꾸며 앞 칸이 바뀐 순간
    const kind = this.railThemeId(), rate = 1.6 * Math.min(1, sp / RAIL.speed) * (1 - night); // 칸마다 초당 (은은하게)
    for (const c of T.cars) {
      if (Math.random() >= rate * dt) continue;
      const sx = (c.ui - c.uj) * 16, sy = (c.ui + c.uj) * 8, m = Math.hypot(sx, sy) || 1, back = 6 + Math.random() * 4;
      const along = (Math.random() - 0.5) * 0.7; // 칸 길이 어디쯤에서
      const x = iso.x(c.i + c.ui * along, c.j + c.uj * along), y = iso.y(c.i + c.ui * along, c.j + c.uj * along) - RAIL.h - 4 - Math.random() * 5 - this.railUp(c.i, c.j);
      this.particles.push({ k: 'trail', kind, x, y, vx: (-sx / m) * back + (Math.random() - 0.5) * 4, vy: (-sy / m) * back * 0.6 - 2 - Math.random() * 3,
        life: 2.0, max: 2.0, seed: Math.random() * 6, rot: Math.random() * 6, c: Math.floor(Math.random() * 3) });
    }
  }
  // 🚝 밤 열차 불빛 (어둠을 덮은 뒤): 창문에 은은한 불빛 + 앞 칸 진행 방향으로 전조등 빛줄기
  drawTrainLights(night) {
    const G = this.trainGlow;
    if (night <= 0) return;
    this.drawStationLights(night);
    if (!G?.length || !this.trains?.length) return;
    const ctx = this.ctx;
    ctx.save();
    for (const g of G) { // 창문: 불 켠 유리 그림을 어둠 위에 그대로 + 둘레에 옅은 번짐
      if (!g.lit) continue;
      ctx.save();
      ctx.globalAlpha = 0.26 * night;
      ctx.translate(g.x, g.y);
      if (g.tilt) ctx.transform(1, g.tilt, 0, 1, 0, 0);
      if (g.mirror) ctx.scale(-1, 1);
      ctx.drawImage(g.lit.c, -g.sx / 2, -g.sy, g.sx, g.sy);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const g of G) {
      const cy = g.y - g.sy * 0.5, r = Math.max(g.sx, g.sy) * 0.7, gr = ctx.createRadialGradient(g.x, cy, 1, g.x, cy, r);
      gr.addColorStop(0, `rgba(255,190,100,${0.03 * night})`); gr.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = gr; ctx.fillRect(g.x - r, cy - r, r * 2, r * 2);
    }
    for (const T of this.trains) {
      // 전조등: 맨 앞 칸 앞머리에서 나아가는 쪽으로 퍼지는 빛줄기 (멈춰 서 있을 땐 조금 약하게)
      const h = T.cars[0], z = RAIL.h + 3 + this.railUp(h.i, h.j), L = RAIL.len / 2;
      const at = (a, b) => [iso.x(a, b), iso.y(a, b) - z];
      const [lx, ly] = at(h.i + h.ui * L, h.j + h.uj * L), reach = 3.2, side = 1.1;
      const fi = h.i + h.ui * (L + reach), fj = h.j + h.uj * (L + reach), vi = -h.uj, vj = h.ui;
      const [ax, ay] = at(fi + vi * side, fj + vj * side), [bx, by] = at(fi - vi * side, fj - vj * side), [mx, my] = at(fi, fj);
      const lin = ctx.createLinearGradient(lx, ly, mx, my);
      lin.addColorStop(0, `rgba(255,240,200,${0.42 * night})`); lin.addColorStop(0.5, `rgba(255,235,185,${0.14 * night})`); lin.addColorStop(1, 'rgba(255,235,185,0)');
      ctx.fillStyle = lin;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ax, ay); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
      const spot = ctx.createRadialGradient(lx, ly, 0.3, lx, ly, 6);
      spot.addColorStop(0, `rgba(255,250,225,${0.9 * night})`); spot.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = spot; ctx.fillRect(lx - 6, ly - 6, 12, 12);
    }
    ctx.restore();
  }
  // 누른 곳에 있는 열차 (없으면 -1)
  trainAt(e) {
    if (this.edit || !this.trains?.length) return -1;
    const p = this.toLocal(e);
    return this.trains.findIndex((T) => T.cars.some((c) => Math.abs(p.x - iso.x(c.i, c.j)) < 15 && Math.abs(p.y - (iso.y(c.i, c.j) - RAIL.h - 5 - this.railUp(c.i, c.j))) < 10));
  }
  trainHit(e) { return this.trainAt(e) >= 0; }
  // 🎥 열차 타고 구경하기: 화면이 누른 열차의 가운데를 따라감 (화면을 끌면 내림)
  followTrain(n = this.tapTrain || 0) {
    if (!this.trains?.length) return false;
    this.follow = { train: true, n, t: 0, z0: this.cam.z };
    return true;
  }
  get riding() { return !!this.follow?.train; }
  // 🚝 선로 붓으로 이 칸에 칠할 수 있나. 못 하면 [이유(한국어 원문), 값], 되면 null
  railProblem(i, j, brush) {
    const M = this.state?.monorail;
    if (M && (this.state?.level ?? 0) < M.level) return ['농장 레벨 {n}부터 쓸 수 있어요', { n: M.level }];
    if (!this.inWorld(i, j) && !this.onSlope(i, j) && !this.onRidgeStream(i, j) && brush !== 'rail-erase') return ['여기엔 놓을 수 없어요']; // 지우기는 어디서든 (능선 위에 깔려 있던 선로도) · 🏞️ 비탈·언덕 위 물길엔 선로만
    const cur = railHas(RAILS, i, j);
    if (brush === 'rail-erase') return cur ? null : ['지울 선로가 없어요'];
    if (cur) return null;
    if (M && Object.keys(RAILS).length >= M.max) return ['선로는 {n}칸까지예요', { n: M.max }];
    const inBld = Object.values(BLD).some((b) => i + 1 > b.i + 0.15 && i < b.i + b.w - 0.15 && j + 1 > b.j + 0.15 && j < b.j + b.d - 0.15);
    if (inBld) return ['건물 위엔 깔 수 없어요'];
    if ((this.state?.decor || []).some((d) => RAIL_TALL.has(d.id) && inFoot(d, i, j))) return ['높은 명소 위엔 깔 수 없어요'];
    // 🚉 정류장 칸은 곧게만: 옆구리로 갈라지거나 꺾이게 잇지 않음
    const next = { ...RAILS, [`${i},${j}`]: 1 };
    if (RAIL_DIRS.some(([a, b]) => RAILS[`${i + a},${j + b}`] === RAIL_STOP && !railStraight(next, i + a, j + b)) || this.railStops.some((k) => { const q = k.split(',').map(Number); return stationSlide(RAILS, ...q) != null && stationSlide(next, ...q) == null; })) return ['정류장 옆으로는 선로를 이을 수 없어요'];
    // 🏞️ 절벽 벽을 넘어서는 못 잇고, 동쪽 끝 비탈로는 오르내리며 이을 수 있음 (일꾼 걸음과 같은 기준)
    if (RAIL_DIRS.some(([a, b]) => railHas(RAILS, i + a, j + b) && cliffBlocks(i, j, i + a, j + b))) return ['절벽을 넘어서는 선로를 이을 수 없어요 — 동쪽 끝 비탈로 올라가요'];
    return null;
  }
  // 예전 저수지 증축 칸을 깔 자리: 가장 큰 물 둘레에서 바깥쪽으로 구불구불 흘러가는 한 줄기 (막히면 다른 곳에서 한 줄기 더). n 칸까지
  streamPlan(n) {
    const g = this.state?.ground || {}, out = [], taken = new Set();
    const key = (i, j) => `${i},${j}`;
    const ok = (i, j) => !taken.has(key(i, j)) && !g[key(i, j)] && this.canPaint(i, j, 'water');
    const wetNb = (i, j, skip) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => key(i + a, j + b) !== skip && (taken.has(key(i + a, j + b)) || g[key(i + a, j + b)] === 'water')).length;
    const P = this.pool();
    if (!P) return [];
    const starts = [];
    for (const [pi, pj] of P.tiles) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[key(pi + a, pj + b)] !== 'water') starts.push([pi + a, pj + b]);
    const walk = (i, j, left, dry) => {
      const path = [[i, j]], seen = new Set([key(i, j)]);
      let di = i + 0.5 - P.i, dj = j + 0.5 - P.j;
      while (path.length < left) {
        const [ci, cj] = path[path.length - 1];
        let best = null, bs = -Infinity;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = ci + a, nj = cj + b, k = key(ni, nj);
          if (seen.has(k) || !ok(ni, nj) || isLake(ni, nj) || wetNb(ni, nj, key(ci, cj)) > 0) continue;
          if (path.some(([pi, pj]) => pi !== ci || pj !== cj ? Math.abs(pi - ni) + Math.abs(pj - nj) === 1 : false)) continue; // 한 줄 폭
          const sc = (a * di + b * dj) / Math.hypot(di, dj) + hash(ni, nj, path.length) * 0.9;
          if (sc > bs) { bs = sc; best = [ni, nj]; }
        }
        if (!best) break;
        path.push(best); seen.add(key(...best));
        di = di * 0.7 + (best[0] - ci) * 0.3; dj = dj * 0.7 + (best[1] - cj) * 0.3;
      }
      if (!dry) for (const [a, b] of path) taken.add(key(a, b));
      return path;
    };
    while (out.length < n) {
      let best = null;
      for (const [i, j] of starts) {
        if (!ok(i, j) || wetNb(i, j, '') > 0) continue;
        const p = walk(i, j, n - out.length, true);
        if (!best || p.length > best.length) best = p;
      }
      if (!best) break;
      out.push(...walk(best[0][0], best[0][1], n - out.length, false));
    }
    return out.slice(0, n);
  }
  // 밭 구획(울타리 포함 6×6)이 다른 구획·건물·장식·물과 겹치지 않아야 함. except = 옮기는 구획 번호
  canPlaceField(ci, cj, except = -1) {
    const i0 = ci - 1, j0 = cj - 1, i1 = ci + FN + 1, j1 = cj + FN + 1;
    for (const [a, c] of [[i0, j0], [i1, j0], [i0, j1], [i1, j1]]) {
      const x = iso.x(a, c), y = iso.y(a, c);
      if (x < WORLD.x0 + 10 || x > WORLD.x1 - 10 || y < topY(x) + 30 || y > WORLD.y1 - 4) return false;
    }
    const hit = (a0, b0, a1, b1, g = 0) => i0 < a1 + g && i1 > a0 - g && j0 < b1 + g && j1 > b0 - g;
    const me = { i: ci, j: cj };
    // 다른 밭과는 울타리 사이 한 칸 띄움, 건물은 밭 안쪽·문 앞만 피하면 됨 (울타리는 밭 테두리 선 위)
    if (FIELDS.some((f, k) => k !== except && fieldHits(me, f.i - 1, f.j - 1, f.i + FN + 1, f.j + FN + 1))) return false;
    if (Object.values(BLD).some((o) => fieldHits(me, o.i, o.j, o.i + o.w, o.j + o.d, 0.3))) return false;
    // 장식은 밭 안쪽·문 앞에만 없으면 됨 (울타리 바깥 칸의 허수아비 등은 그대로 둘 수 있게) · 문 앞 장미 아치처럼 밑으로 지나다니는 장식은 문 앞에 있어도 됨
    const g = { i: ci + 1, j: cj + FN };
    if ((this.state?.decor || []).some((d) => footTiles(d).some(([a, c]) => inRect(a, c, ci, cj, ci + FN, cj + FN) || (a === g.i && c === g.j && !PASS_UNDER.has(d.id))))) return false;
    if ((this.state?.snowmen || []).some((m) => !m.melted && inRect(m.i, m.j, ci, cj, ci + FN, cj + FN))) return false; // ⛄ 눈사람 위엔 밭을 못 놓음
    for (let a = i0; a < i1; a++) for (let c = j0; c < j1; c++) if (shoreDist(a, c) < 1.9 || this.groundAt(a, c) === 'water' || (isLakeOpen() && behindCliff(a, c))) return false; // 물길 위·🏞️ 능선 위엔 밭을 못 놓음
    return true;
  }
  fieldAt(i, j) {
    return fieldIndexAt(i, j);
  }
  tileAt(e) {
    const p = this.toLocal(e);
    // 🚝 정류장을 들었거나 선로를 지울 땐 발밑 땅이 아니라 눈에 보이는(떠 있는) 선로 칸을 고름
    if (this.edit && (this.ghost?.station || this.ghost?.brush === 'rail-erase')) {
      const r = this.railSeenAt(p.x, p.y) || (this.painting && this.lastPaintTile); // 끌어 지우다 선로에서 벗어나면 그 자리에 멈춤 (밑의 다른 선로를 지우지 않게)
      if (r) return { i: r.i, j: r.j, x: p.x, y: p.y };
    }
    if (this.edit && GRID_TILES) { // 꾸미기: 물·얼음 칸은 한 단 낮게 그려지므로(buildGround 의 sink) 눈에 보이는 그 칸을 고름
      const w = iso.inv(p.x, p.y - 7 * (32 / (this.tileMeta?.tileWidth || 32))), a = Math.floor(w.i), c = Math.floor(w.j);
      if (this.tileType(a, c) === 'water' && !BRIDGES[`${a},${c}`]) return { i: a, j: c, x: p.x, y: p.y };
    }
    const up = this.highTileAt(p.x, p.y);
    if (up) return { ...up, x: p.x, y: p.y };
    const { i, j } = iso.inv(p.x, p.y);
    return { i: Math.floor(i), j: Math.floor(j), x: p.x, y: p.y };
  }
  // 🏞️ 화면 (x, y) 가 올려 그린 능선 위 땅이면 그 칸. 절벽 벽면을 누르면 절벽 아래 칸 (뒤에 숨은 낮은 자리 칸은 안 고름)
  highTileAt(x, y) {
    if (!isLakeOpen()) return null;
    const low = iso.inv(x, y);
    let h = 64, w = null;
    for (let k = 0; k < 6; k++) { // 높이는 j 에 따라 조금씩 달라서 몇 번 맞춰 봄
      w = iso.inv(x, y + h);
      if (!behindCliff(Math.floor(w.i), Math.floor(w.j))) break;
      const nh = this.cliffH(w.j);
      if (Math.abs(nh - h) < 0.05) return { i: Math.floor(w.i), j: Math.floor(w.j) };
      h = nh;
    }
    if (w && behindCliff(Math.floor(w.i), Math.floor(w.j))) return { i: Math.floor(w.i), j: Math.floor(w.j) };
    if (!behindCliff(Math.floor(low.i), Math.floor(low.j))) return null;
    return { i: CLIFF.i, j: Math.floor(CLIFF.i - (x - iso.x(0, 0)) / 16) }; // 절벽 벽면: 같은 세로줄의 벽 바로 앞(아래) 칸
  }
  decorAt(i, j) {
    return (this.state?.decor || []).find((d) => inFoot(d, i, j));
  }
  // 그림이 (x, y) 를 덮는지: 그림 영역 안이고, 그 점이 투명하지 않을 때 (집 지붕 위 빈 하늘 등은 제외)
  spriteHit(name, ax, ay, flip, x, y) {
    const sp = this.sp[name];
    if (!sp) return false;
    // 그림 안 좌표. 좌우 반전 그림은 앵커를 기준으로 x 를 뒤집어 원본에서 찾음
    const lx = flip ? sp.ax - (x - ax) : x - ax + sp.ax, ly = y - ay + sp.ay;
    if (lx < 0 || ly < 0 || lx > sp.w || ly > sp.h) return false;
    if (!sp.alpha) {
      // 투명도 판정용으로 그림을 한 번 읽어 둠 (작은 크기)
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sp.w)); c.height = Math.max(1, Math.round(sp.h));
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(sp.c, 0, 0, c.width, c.height);
      sp.alpha = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
    }
    const A = sp.alpha;
    // 손가락이 조금 빗나가도 잡히게 주변 3px 안에 불투명 픽셀이 있으면 맞은 것으로
    for (let dy = -3; dy <= 3; dy += 1.5) for (let dx = -3; dx <= 3; dx += 1.5) {
      const px = Math.round(lx + dx), py = Math.round(ly + dy);
      if (px < 0 || py < 0 || px >= A.w || py >= A.h) continue;
      if (A.d[(py * A.w + px) * 4 + 3] > 40) return true;
    }
    return false;
  }
  // 꾸미기에서 (x, y)·칸 (i, j) 를 눌렀을 때 집을 대상: 앞에 그려진 것(바닥 y 가 큰 것) 우선
  // → { kind: 'decor', d } | { kind: 'building', name } | { kind: 'field', k } | null
  pickAt(x, y, i, j) {
    let best = null, bestBase = -Infinity;
    const take = (base, v) => { if (base > bestBase) { best = v; bestBase = base; } };
    for (const d of this.state?.decor || []) {
      const c = centerOf(d), cx = iso.x(c.i, c.j), cy = iso.y(c.i, c.j) + this.decorDip(d);
      const art = d.id === 'scarecrow' ? 'scarecrow-off' : artOf(d);
      // 🪨 디딤돌은 바닥처럼 맨 아래 — 위에 얹은 장식이 먼저 집힘 (디딤돌은 그 장식을 치운 뒤 집음)
      if (inFoot(d, i, j) || this.spriteHit(art, cx, cy, d.flip, x, y)) take(d.id === 'stepping-stones' ? cy - 1e6 : cy, { kind: 'decor', d });
    }
    for (const [name, b] of Object.entries(BLD)) {
      const inFoot = i + 0.5 > b.i && i + 0.5 < b.i + b.w && j + 0.5 > b.j && j + 0.5 < b.j + b.d;
      if (inFoot || this.spriteHit(name, iso.x(b.i, b.j), iso.y(b.i, b.j), b.flip, x, y)) take(iso.y(b.i + b.w, b.j + b.d) - 4, { kind: 'building', name });
    }
    const st = this.edit && this.stationAt(x, y); // 🚉 꾸미기에서만 집힘
    if (st) take(iso.y(st[0] + 0.5, st[1] + 0.5), { kind: 'station', i: st[0], j: st[1] });
    if (!best) {
      const k = fieldIndexAt(i, j);
      if (k >= 0) best = { kind: 'field', k };
    }
    return best;
  }
  // 놀이 중 누른 곳의 창고·마을회관 (지은 것만, 앞에 그려진 장식이 가리면 그 장식)
  // 🛏️ 다락방 손님 표시를 눌렀나
  guestBadgeAt(e) {
    const gb = this.guestBadge;
    if (!gb || this.edit) return false;
    const p = this.toLocal(e);
    return p.x > gb.x0 && p.x < gb.x1 && p.y > gb.y0 && p.y < gb.y1;
  }
  upBuildingAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e), t = iso.inv(p.x, p.y), k = this.pickAt(p.x, p.y, Math.floor(t.i), Math.floor(t.j));
    const hb = this.houseBadge;
    if (hb && p.x > hb.x0 && p.x < hb.x1 && p.y > hb.y0 && p.y < hb.y1) return 'house'; // 🏠 지붕 위 ⬆ 증축 표
    if (k?.kind === 'building' && k.name === 'house') return 'house'; // 🏠 농가: 농장 설비 (자동 수확기·파종기)
    return k?.kind === 'building' && (k.name === 'barn' || k.name === 'hall') && this.state?.buildings?.[k.name] ? k.name : null;
  }
  buildingAt(x, y) {
    const t = iso.inv(x, y), p = this.pickAt(x, y, Math.floor(t.i), Math.floor(t.j));
    return p?.kind === 'building' ? p.name : null;
  }
  // 🪵 울타리 변 고르기: 칸 안에서 마우스가 왼쪽 절반이면 왼쪽 아래 변(L), 오른쪽 절반이면 오른쪽 아래 변(R)
  edgeSide(t) { return t.x < iso.x(t.i + 0.5, t.j + 0.5) ? 'L' : 'R'; }
  // ---------- 🔲 여러 개 고르기·한꺼번에 옮기기 ----------
  // selMode(화면이 정함): 보고 있는 탭 — { pick(d): 상자로 고를 장식인지, fences: 울타리 탭, fields: 밭 구획도 } · 울타리 탭은 울타리만, 장식 탭은 장식·밭 전부 · Shift+클릭은 어느 탭에서든
  // sel: 고른 것 { decor: Set(uid), fences: Set("i,j,L|R"), fields: Set(밭 번호) } · selBox: 끄는 중인 상자 (월드 좌표)
  // 누른 것을 들기 시작 (울타리면 이어진 줄을 선택해 묶음째)
  startCarry(d, e) {
    clearTimeout(d.hold); d.moved = d.carry = true;
    this.cv.setPointerCapture?.(e.pointerId);
    if (d.grab.fence) this.selectFenceRun(d.grab.fence);
    this.onDragPick?.(d.grab.t);
  }
  // 누른 자리가 고른 것인지 (장식·밭·울타리 변)
  selectedAt(t) {
    const S = this.sel;
    if (!S) return false;
    // 선택한 울타리가 먼저: 울타리는 칸 경계에 있어 누른 칸이 옆 밭·장식으로 잡히기 쉬움
    if (S.fences.size) { const fk = this.fenceHit(t) || this.fenceNear(t); if (fk && S.fences.has(fk)) return true; }
    const pk = this.pickAt(t.x, t.y, t.i, t.j);
    if (pk?.kind === 'decor') return S.decor.has(pk.d.uid);
    if (pk?.kind === 'field') return S.fields.has(pk.k);
    if (pk) return false;
    const fk = this.fenceNear(t);
    return !!fk && S.fences.has(fk);
  }
  held(uid) { return this.ghost?.uid === uid || !!this.ghost?.group?.uids.has(uid); }
  startSelBox(d, e) {
    clearTimeout(d.hold);
    if (!this.selMode) { d.moved = true; if (!d.noted) this.onSelNote?.(); d.noted = true; return; } // 고를 수 없는 탭: 화면도 움직이지 않음
    d.box = true;
    const p = d.p0 || this.toLocal(e);
    this.selBox = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    this.cv.setPointerCapture?.(e.pointerId);
    this.cv.style.cursor = 'crosshair';
  }
  fenceMid(k) {
    const [i, j, side] = k.split(','), a = +i, c = +j, [mi, mj] = side === 'L' ? [a + 0.5, c + 1] : [a + 1, c + 0.5];
    return { x: iso.x(mi, mj), y: this.gy(mi, mj) - 4 };
  }
  // 상자 안: 장식은 발자국 가운데(또는 그림 가운데), 울타리는 변 가운데, 밭은 가운데가 들어오면
  selHits(b) {
    const M = this.selMode, out = { decor: [], fences: [], fields: [] };
    if (!b || !M) return out;
    const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1);
    const inBox = (p) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
    if (M.pick) for (const d of this.state?.decor || []) {
      if (!M.pick(d)) continue;
      // 바닥 가운데 또는 그림 가운데가 상자 안이면 (지붕만 상자에 들어와도 잡히게)
      const c = centerOf(d), x = iso.x(c.i, c.j), y = this.gy(c.i, c.j), sp = this.sp[d.id === 'scarecrow' ? 'scarecrow-off' : artOf(d)];
      const vx = sp ? x + (d.flip ? -1 : 1) * (sp.w / 2 - sp.ax) : x, vy = sp ? y - sp.ay + sp.h / 2 : y;
      if (inBox({ x, y }) || inBox({ x: vx, y: vy })) out.decor.push(d.uid);
    }
    if (M.fences) for (const k of Object.keys(FENCES)) if (inBox(this.fenceMid(k))) out.fences.push(k);
    if (M.fields) FIELDS.forEach((f, k) => { if (inBox({ x: iso.x(f.i + FN / 2, f.j + FN / 2), y: iso.y(f.i + FN / 2, f.j + FN / 2) })) out.fields.push(k); }); // 밭은 가운데가 상자 안이면
    return out;
  }
  addSel({ decor = [], fences = [], fields = [] }) {
    const S = (this.sel ||= { decor: new Set(), fences: new Set(), fields: new Set() });
    for (const u of decor) S.decor.add(u);
    for (const k of fences) S.fences.add(k);
    for (const k of fields) S.fields.add(k);
    if (!S.decor.size && !S.fences.size && !S.fields.size) this.sel = null;
    this.onSelChange?.();
  }
  toggleSel(kind, id) {
    const S = (this.sel ||= { decor: new Set(), fences: new Set(), fields: new Set() }), set = S[kind];
    if (set.has(id)) set.delete(id); else set.add(id);
    if (!S.decor.size && !S.fences.size && !S.fields.size) this.sel = null;
    this.onSelChange?.();
  }
  clearSel() { if (!this.sel && !this.selBox) return; this.sel = null; this.selBox = null; this.onSelChange?.(); }
  // 한꺼번에 옮긴 뒤: 고른 울타리 변 이름도 옮긴 자리로 (장식은 uid 그대로)
  shiftSel(di, dj) {
    if (!this.sel) return;
    this.sel.fences = new Set([...this.sel.fences].map((k) => { const [i, j, s] = k.split(','); return `${+i + di},${+j + dj},${s}`; }));
  }
  // Shift+클릭한 자리 가까이의 울타리 변 (둘레 칸의 변 가운데 가장 가까운 것, 너무 멀면 없음)
  fenceNear(t) {
    let best = null, bd = 9;
    for (let a = t.i - 1; a <= t.i + 1; a++) for (let c = t.j - 1; c <= t.j + 1; c++) for (const side of ['L', 'R']) {
      const k = `${a},${c},${side}`;
      if (!FENCES[k]) continue;
      const m = this.fenceMid(k), dd = Math.hypot(m.x - t.x, m.y - t.y);
      if (dd < bd) { bd = dd; best = k; }
    }
    return best;
  }
  // 누른 점이 꾸미기 울타리 그림(변을 따라 바닥~기둥 높이 띠) 위인지 — 가장 가까운 변
  fenceHit(t) {
    let best = null, bd = Infinity;
    for (let a = t.i - 1; a <= t.i + 1; a++) for (let c = t.j - 1; c <= t.j + 1; c++) for (const side of ['L', 'R']) {
      const k = `${a},${c},${side}`;
      if (!FENCES[k]) continue;
      const [p, q] = side === 'L' ? [[a, c + 1], [a + 1, c + 1]] : [[a + 1, c], [a + 1, c + 1]];
      const px = iso.x(...p), qx = iso.x(...q), s = (t.x - px) / (qx - px);
      if (s < -0.05 || s > 1.05) continue;
      const gy = this.gy(...p) + (this.gy(...q) - this.gy(...p)) * s, dy = t.y - gy;
      if (dy < -16 || dy > 3) continue;
      const dd = Math.abs(dy + 6);
      if (dd < bd) { bd = dd; best = k; }
    }
    return best;
  }
  // 그 변과 기둥으로 이어진 꾸미기 울타리 전부 (한 토막을 끌면 줄째 따라옴)
  fenceRun(k0) {
    const ends = (k) => { const [i, j, s] = k.split(','), a = +i, c = +j; return s === 'L' ? [`${a},${c + 1}`, `${a + 1},${c + 1}`] : [`${a + 1},${c}`, `${a + 1},${c + 1}`]; };
    const at = new Map();
    for (const k of Object.keys(FENCES)) for (const v of ends(k)) (at.get(v) || at.set(v, []).get(v)).push(k);
    const out = new Set([k0]), todo = [k0];
    while (todo.length) for (const v of ends(todo.pop())) for (const k of at.get(v) || []) if (!out.has(k)) { out.add(k); todo.push(k); }
    return [...out];
  }
  // 꾸미기에서 빈손으로 누른 자리를 끌면 들릴 것: 선택한 묶음 · 장식·건물·밭 · 울타리(이어진 줄째) · 없으면 화면 이동
  grabAt(t) {
    if (this.selectedAt(t)) return { sel: true };
    const pk = this.pickAt(t.x, t.y, t.i, t.j), fk = this.fenceHit(t);
    if (fk && (!pk || pk.kind === 'field' || this.fenceFront(fk, pk))) return { fence: fk }; // 밭보다 먼저 · 장식·건물과 겹치면 앞에 그려진 쪽
    return pk ? { pick: pk } : null;
  }
  // 울타리 변이 그 장식·건물보다 앞(아래)에 그려지는지 — 그리는 순서(base)와 같은 기준
  fenceFront(fk, pk) {
    const [i, j] = fk.split(','), fb = iso.y(+i + 1, +j + 1) - 3;
    if (pk.kind === 'decor') { const c = centerOf(pk.d); return fb > iso.y(c.i, c.j) + this.decorDip(pk.d); }
    if (pk.kind === 'station') return fb > iso.y(pk.i + 0.5, pk.j + 0.5);
    if (pk.kind === 'building') { const b = BLD[pk.name]; return fb > iso.y(b.i + b.w, b.j + b.d) - 4; }
    return true;
  }
  // 울타리 한 토막을 누름: 이어진 울타리를 통째로 선택
  selectFenceRun(fk) { this.sel = null; this.addSel({ fences: this.fenceRun(fk) }); }
  // 묶음을 들 때: 든 울타리는 맵에서 숨김 (길 막힘은 들기 전 기준과 비교)
  holdFences(keys, fields = 0) {
    this.groupReach0 = keys.size || fields ? this.reachSpots() : 0;
    for (const k of keys) delete FENCES[k];
    this.fence = this.buildFence();
  }
  // 🔲 묶음을 (di, dj) 칸 옮긴 배치를 잠깐 만들어 놓고 판정 — 함께 옮기는 밭·장식끼리는 서로 막지 않고, 남는 것들과만 봄 (자리마다 한 번만 셈)
  groupEval(di, dj) {
    const G = this.ghost?.group;
    if (!G) return null;
    const key = `${di},${dj}`, C = (G.eval ||= new Map());
    if (C.has(key)) return C.get(key);
    const s = this.state, keepDecor = s.decor, keepFields = G.fields.map((f) => ({ ...FIELDS[f.k] }));
    const moved = new Map(G.items.map((d) => [d.uid, { ...d, i: d.i + di, j: d.j + dj }]));
    s.decor = keepDecor.map((d) => moved.get(d.uid) || d);
    for (const f of G.fields) Object.assign(FIELDS[f.k], { i: f.i + di, j: f.j + dj });
    const add = G.fences.map((f) => [`${f.i + di},${f.j + dj},${f.side}`, f.v]).filter(([k]) => !FENCES[k]);
    let out;
    try {
      const items = G.items.map((d) => this.canPlace(d.i + di, d.j + dj, G.uids, footOf(d.id), d.id, d.flip));
      const fields = G.fields.map((f) => this.canPlaceField(f.i + di, f.j + dj, f.k));
      const fences = G.fences.map((f) => this.groupFenceProblem(f, di, dj));
      let reach = true;
      if (G.fences.length || G.fields.length) { for (const [k, v] of add) FENCES[k] = v; reach = this.reachSpots() >= this.groupReach0; }
      out = { items, fields, fences, reach };
    } finally {
      for (const [k] of add) delete FENCES[k];
      s.decor = keepDecor;
      G.fields.forEach((f, n) => Object.assign(FIELDS[f.k], keepFields[n]));
      if (G.fences.length || G.fields.length) this.reachSpots(); // 길 계산용 막힘 자리를 원래 배치로
    }
    C.set(key, out);
    return out;
  }
  groupFenceProblem(f, di, dj) {
    const i = f.i + di, j = f.j + dj, [a, c] = f.side === 'L' ? [i, j + 1] : [i + 1, j];
    if (!this.inWorld(i, j) || !this.inWorld(a, c)) return '여기엔 놓을 수 없어요';
    if (fieldIndexAt(i, j) >= 0 || fieldIndexAt(a, c) >= 0) return '밭 울타리 자리예요';
    if (this.wetAt(i, j) && this.wetAt(a, c)) return '물 위예요';
    const inBld = (x, y) => Object.values(BLD).some((b) => x + 1 > b.i + 0.15 && x < b.i + b.w - 0.15 && y + 1 > b.j + 0.15 && y < b.j + b.d - 0.15);
    if (inBld(i, j) && inBld(a, c)) return '건물 안이에요';
    if (FENCES[`${i},${j},${f.side}`]) return '다른 울타리와 겹쳐요';
    return '';
  }
  // 묶음을 (di, dj) 칸 옮긴 자리에 못 놓으면 그 이유 (되면 '')
  groupProblem(di, dj) {
    const E = this.groupEval(di, dj);
    if (!E) return '';
    if (E.items.some((ok) => !ok)) return '여기엔 놓을 수 없어요 — 빨간 것이 다른 것과 겹쳐요';
    if (E.fields.some((ok) => !ok)) return '여기엔 놓을 수 없어요 — 밭은 울타리까지 들어갈 빈 땅이 필요해요';
    const fp = E.fences.find(Boolean);
    if (fp) return fp;
    return E.reach ? '' : '일꾼이 밭·판매대로 가는 길을 막아요';
  }
  paintAt(e) {
    const t = this.tileAt(e), key = `${t.i},${t.j}`;
    if (key === this.lastPaint) return;
    this.lastPaint = key;
    const b = this.ghost?.brush, prev = this.lastPaintTile;
    this.lastPaintTile = t;
    if (!prev) { this.strokeSide = null; this.strokeFirst = { i: t.i, j: t.j, side: this.edgeSide(t) }; }
    if (BRIDGE_BRUSH.has(b)) {
      // 🌉 다리: 첫 칸은 물길 방향으로 축을 고르고, 끌기 시작하면 끄는 방향이 축 (첫 칸도 그 축으로 고쳐 칠함, refix)
      if (!prev) { this.strokeAxis = null; return this.onPaint?.({ ...t, axis: this.bridgeAxis(t.i, t.j) }); }
      const di = t.i - prev.i, dj = t.j - prev.j, axis = Math.abs(di) > Math.abs(dj) ? 'i' : Math.abs(dj) > Math.abs(di) ? 'j' : this.strokeAxis || 'i';
      if (!this.strokeAxis) this.onPaint?.({ i: this.strokeFirst.i, j: this.strokeFirst.j, axis, refix: true });
      this.strokeAxis = axis;
      const n = Math.max(Math.abs(di), Math.abs(dj));
      for (let k = 1; k <= n; k++) this.onPaint?.({ i: prev.i + Math.round((di * k) / n), j: prev.j + Math.round((dj * k) / n), axis });
      return;
    }
    if (WIDE_BRUSH.has(b) && prev) {
      // 바닥 붓으로 끌 때: 빠르게 끌어 건너뛴 칸도 메움 (넓은 붓이면 띠가 끊기지 않게)
      const di = t.i - prev.i, dj = t.j - prev.j, n = Math.max(Math.abs(di), Math.abs(dj));
      for (let k = 1; k <= n; k++) this.onPaint?.({ i: prev.i + Math.round((di * k) / n), j: prev.j + Math.round((dj * k) / n) });
      return;
    }
    if (!EDGE_BRUSH.has(b) || !prev) return this.onPaint?.({ ...t, side: this.edgeSide(t) });
    // 울타리·문 붓으로 끌 때: 끄는 방향이 변을 정함 (i 쪽 ↘ → L 변이 이어짐, j 쪽 ↙ → R). 대각선이면 하던 방향 그대로.
    // 첫 칸은 마우스 자리로 정했으니 방향이 다르면 고쳐 칠하고(fix), 빠르게 끌어 건너뛴 칸도 메움
    const di = t.i - prev.i, dj = t.j - prev.j;
    const side = Math.abs(di) > Math.abs(dj) ? 'L' : Math.abs(dj) > Math.abs(di) ? 'R' : this.strokeSide || this.edgeSide(t);
    if (!this.strokeSide && this.strokeFirst && this.strokeFirst.side !== side) this.onPaint?.({ ...this.strokeFirst, side, fix: this.strokeFirst.side });
    this.strokeSide = side;
    const n = Math.max(Math.abs(di), Math.abs(dj));
    for (let k = 1; k <= n; k++) this.onPaint?.({ i: prev.i + Math.round((di * k) / n), j: prev.j + Math.round((dj * k) / n), side });
  }
  // 🖌️ 바닥 붓이 (i, j) 에서 칠하는 칸들: 3×3 이면 (i, j) 를 가운데로 아홉 칸
  brushTiles(i, j, brush = this.ghost?.brush) {
    const r = WIDE_BRUSH.has(brush) && this.brushSize >= 3 ? 1 : 0, out = [];
    for (let a = i - r; a <= i + r; a++) for (let c = j - r; c <= j + r; c++) out.push([a, c]);
    return out;
  }
  // 나무 베기: (i, j) 를 가운데로 3×3 칸 중 아직 서 있는 숲 나무가 있는 칸들
  choppable(i, j) {
    const out = [];
    for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) {
      const k = `${a},${c}`;
      if (this.treeTiles.has(k) && !this.state?.cleared?.[k] && this.inWorld(a, c)) out.push([a, c]);
    }
    for (const [a, c] of [...out]) for (const tr of this.treeTiles.get(`${a},${c}`)) for (const q of tr.cells || []) if (!out.some(([x, y]) => x === q[0] && y === q[1])) out.push(q); // 🍄 버섯 한 무더기는 함께
    return out;
  }
  chopFx(i, j) {
    for (const tr of this.treeTiles.get(`${i},${j}`) || []) {
      for (let n = 0; n < 9; n++) this.particles.push({ k: 'leaf', x: tr.x + (Math.random() - 0.5) * 18, y: tr.y - 10 - Math.random() * 24, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 20, gy: tr.y, life: 1.2 + Math.random() * 0.5, c: Math.random() < 0.5 ? '#5fae3a' : '#86cc4e' });
      for (let n = 0; n < 5; n++) this.particles.push({ k: 'dust', x: tr.x + (Math.random() - 0.5) * 8, y: tr.y - 2, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 30, life: 0.6 });
    }
  }
  // 바닥이 바뀌었을 때(길 칠하기) 바로 다시 그림
  groundChanged() {
    this.railMemoC = null;
    if (this.ready) this.buildGround();
  }
  // 꾸미기 모드 켜기/끄기.
  // ghost: { id, flip } 새 장식 | { id, flip, uid } 장식 옮기는 중 | { building, di, dj } 건물 옮기는 중 | { brush } 길 칠하기
  setEdit(on) {
    this.edit = on;
    // 꾸미기를 켜면 떠 있던 글자·말풍선도 치움 (꾸미기 중엔 모든 움직임 정지)
    if (on) for (const el of this.floatLayer.querySelectorAll('.pfloat, .bubble')) el.remove();
    this.ghost = null;
    this.hover = -1;
    this.cv.style.cursor = on ? 'crosshair' : 'default';
  }

  // ---------- 바닥 ----------
  tileType(i, j) {
    if (isLakeOpen() && behindCliff(i, j)) { // 🏞️ 바위 능선 위 높은 땅: 폭포로 이어지는 물길 · 칠한 길·돌바닥·낙엽 (물길은 못 칠함)
      if (inCliffStream(i, j)) return 'water';
      const g = this.groundAt(i, j);
      return this.paintedTile(g, i, j) || 'grass';
    }
    if (this.groundAt(i, j) === 'water') return 'water'; // 🌊 칠한 물길
    const pd = shoreDist(i, j);
    if (pd < 1) return 'water';
    // 호숫가 모래 둑에도 길·돌바닥·낙엽을 칠할 수 있음 (서버는 받아 주는데 그림만 모래로 남던 것)
    if (pd < 1.9) return this.paintedTile(this.groundAt(i, j), i, j) || 'sand';
    const n = plotIndexAt(i, j);
    if (n >= 0) {
      if (n < (this.state?.plots.length || 0)) return this.state?.boosted ? 'soil-wet' : 'soil';
      return 'grass';
    }
    const g = this.groundAt(i, j);
    const pt = this.paintedTile(g, i, j);
    if (pt) return pt;
    return this.shore().has(`${i},${j}`) && !mossAt(i, j) ? 'sand' : 'grass'; // 🏖️ 넓은 물 둘레 모래 (🍄 이끼 숲은 물가까지 풀밭)
  }
  // 칠한 바닥 → 칸 그림 종류 (칠하지 않았거나 물길이면 null). 돌바닥은 두 무늬를 섞음
  paintedTile(g, i, j) {
    if (g === 'stone') return hash(i, j, 31) < 0.3 ? 'stone' : 'stone-quad';
    if (g === 'path' || g === 'leaves' || g === 'pebbles' || GROUND_BY_ID[g]) return g;
    return null;
  }
  // 🏖️ 넓은 물 둘레 모래 칸 (바닥이 바뀔 때만 다시 셈)
  shore() {
    const v = this.state?.groundVer ?? 0;
    if (this._shoreVer !== v || this._shoreGround !== this.state?.ground) { this._shore = shoreTiles(this.state?.ground); this._shoreVer = v; this._shoreGround = this.state?.ground; }
    return this._shore;
  }

  // 🌻 햇살 들판엔 꽃 칸이 네 배 (겨울엔 flowerRate 가 0 이라 그대로 눈밭)
  meadowFlowers(i, j) { return ZONE_SHOWN.has('meadow') && inMeadow(i + 0.5, j + 0.5) ? 4 : 1; }
  flowerAt(i, j) { return mossAt(i, j) ? 0.07 : flowerRate(this.season) * this.meadowFlowers(i, j); }
  tileImage(t, i, j) {
    if (t === 'pebbles') return `pebbles-${Math.floor(hash(i, j, 36) * PEBBLE_SETS.length)}`; // 🪨 징검돌 길: 돌 놓임 몇 가지를 섞음
    if (GRID_TILES) {
      if (t === 'leaves') { const v = Math.floor(hash(i, j, 35) * 3); return v ? `leaves-${v}` : 'leaves'; } // 낙엽 3가지를 섞어 반복이 안 보이게
      if (t === 'grass' && !forestArea(i + 0.5, j + 0.5) && hash(i, j, 32) < this.flowerAt(i, j)) return 'grass-flowers';
      return t;
    }
    const fv = this.tileMeta.flatVariants || {};
    if (t === 'grass' && !forestArea(i + 0.5, j + 0.5) && hash(i, j, 32) < this.flowerAt(i, j) && fv['grass-flowers']) return `grass-flowers-flat-${Math.floor(hash(i, j, 33) * fv['grass-flowers'])}`;
    if (fv[t]) return `${t}-flat-${Math.floor(hash(i, j, 34) * fv[t])}`;
    return t;
  }

  // 땅 타일 한 장 (계절 색·눈 입힌 것, tileK 배율로 한 번 만들어 둠) — 바닥과 새 랜드마크 구경 장면이 같이 씀
  // season: 다른 계절판 (겨울 특선 구경 장면은 늘 겨울 바닥) — 따로 모아 둠
  tileCanvas(name, season = this.season) {
    const cache = season === this.season ? (this.tileCache ||= {}) : ((this.tileCacheAlt ||= {})[season] ||= {});
    if (!cache[name] && name.startsWith('pebbles-')) cache[name] = this.pebbleTile(name, season);
    if (!cache[name] && name.includes('#')) cache[name] = this.pathTile(name, season); // 🛤️ 무늬 길 ('id#꼭짓점 네 상태#꽉 찬 칸 그림[#밑 바닥 'id@사분면']') — 밑 바닥 이름에 @ 가 있어 먼저
    if (!cache[name] && name.includes('@')) cache[name] = this.texTile(name, season); // 🧱🛤️ 무늬 바닥·길 ('id@사분면')
    if (!cache[name]) {
      if (!this.tileImgs?.[name]) return null;
      const k = this.tileK, { tileWidth: TWs, tileHeight: THs, depth, pad } = this.tileMeta, f = 32 / TWs;
      const c = document.createElement('canvas');
      c.width = Math.ceil((TWs + pad * 2) * f * k); c.height = Math.ceil((THs + depth + pad * 2) * f * k);
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      const gf = grassFilter(season, name);
      if (gf) cx.filter = gf;
      cx.drawImage(this.tileImgs[name], 0, 0, c.width, c.height);
      // 칸 격자를 계절마다 같게: 그림의 윗면은 칸보다 조금 작아 둘레 띠(풀 가장자리·옆면)가 굵은 선으로 보임 → 윗면을 눈 덮는 넓이(칸 + 1.2)까지 늘려 덮음 (겨울 눈과 같은 넓이)
      const inner = TOP_HALF_W[name.split('-')[0]];
      if (inner) {
        const s = (TWs / 2 + 1.2) / (inner - 1.2), ox = (TWs / 2 + pad) * f * k, oy = (THs / 2 + pad) * f * k, hw = (TWs / 2 + 1.2) * f * k, hh = hw / 2;
        cx.save();
        cx.beginPath(); cx.moveTo(ox, oy - hh); cx.lineTo(ox + hw, oy); cx.lineTo(ox, oy + hh); cx.lineTo(ox - hw, oy); cx.closePath(); cx.clip();
        cx.translate(ox, oy); cx.scale(s, s); cx.translate(-ox, -oy);
        cx.drawImage(this.tileImgs[name], 0, 0, c.width, c.height);
        cx.restore();
      }
      if (season === 'winter') snowTile(c, name, k, tileSnowTop(this.tileMeta));
      if (inner) tileGridLine(cx, this.tilePt(), k); // 밭 흙(테두리가 밭 모양)만 빼고 같은 칸 선
      cache[name] = c;
    }
    return cache[name];
  }
  // 칸 위 그림 좌표 도우미: 칸 안 (u: i 쪽, v: j 쪽, 0~1) → 타일 캔버스 px
  tilePt() {
    const k = this.tileK, { tileWidth: TWs, pad } = this.tileMeta, f = 32 / TWs;
    const T = { x: (16 + pad * f) * k, y: pad * f * k };
    return (u, v) => [T.x + (u - v) * 16 * k, T.y + (u + v) * 8 * k];
  }
  // 🧱 무늬 바닥 칸: 처음부터 칸 시점으로 그린 마름모 그림(512×256)을 돌바닥 칸 위에 그대로
  texTile(name, season) {
    const [id, lipBits] = name.split('@'), lip = Number(lipBits) || 0, tex = this.texImgs?.[id], under = this.tileCanvas('stone', season);
    if (!tex || !under) return null;
    const c = document.createElement('canvas');
    c.width = under.width; c.height = under.height;
    const g = c.getContext('2d'), k = this.tileK, P = this.tilePt();
    g.drawImage(under, 0, 0);
    // 이웃 칸과 맞닿는 틈이 비치지 않게 마름모보다 조금 크게 덮음 (모든 땅 칸 같은 폭) · 칸 선은 공통
    const [xl] = P(0, 1), [xr] = P(1, 0), [, yt] = P(0, 0), [, yb] = P(1, 1), e = (xr - xl) * TILE_OVER;
    g.imageSmoothingQuality = 'high';
    g.drawImage(tex, xl - e, yt - e / 2, xr - xl + 2 * e, yb - yt + e); // 틈 메우기용 (아래 깔림)
    g.drawImage(tex, xl, yt, xr - xl, yb - yt); // 무늬는 칸 크기 그대로 — 이웃 칸과 무늬가 어긋나지 않게
    // 칸 선은 모든 땅 칸 공통 (tileGridLine)
    // 얕은 턱: 앞쪽 변이 바닥이 아닌 칸(풀·길·물…)과 닿으면, 그 변을 따라 바닥 두께만큼 그늘 띠와 진한 끝선
    const edges = () => {
      tileGridLine(g, P, k);
      const t = 0.045;
      for (const [bit, a, b, c2, d2] of [[1, [1 - t, 0], [1, 0], [1, 1], [1 - t, 1]], [2, [0, 1 - t], [0, 1], [1, 1], [1, 1 - t]]]) {
        if (!(lip & bit)) continue;
        g.beginPath(); g.moveTo(...P(...a)); g.lineTo(...P(...b)); g.lineTo(...P(...c2)); g.lineTo(...P(...d2)); g.closePath();
        g.fillStyle = 'rgba(40,28,18,.22)'; g.fill();
        g.beginPath(); g.moveTo(...P(...b)); g.lineTo(...P(...c2));
        g.strokeStyle = 'rgba(29,26,23,.55)'; g.lineWidth = 0.4 * k; g.stroke();
      }
    };
    if (season === 'winter') snowTile(c, 'stone', k, tileSnowTop(this.tileMeta));
    edges(); // 칸 선·턱은 눈 위에
    return c;
  }
  // 🛤️ 무늬 길 칸의 모양: 꼭짓점(위·오른쪽·아래·왼쪽)마다 그 꼭짓점 쪽 네 조각이 어떤지 한 글자씩
  //   N 둘 다 풀 · U u쪽 변(왼쪽 위 i-1 / 오른쪽 아래 i+1)만 길 · V v쪽 변(오른쪽 위 j-1 / 왼쪽 아래 j+1)만 길
  //   I 두 변은 길인데 대각선은 풀 (꺾이는 안쪽) · F 두 변·대각선 모두 길 (꽉 참)
  //   이웃이 길이면 늘 이어짐. 무늬 바닥·돌바닥(광장)은 길이 그쪽으로 곧장 들어갈 때만 (맞은편 변이 길) 이어짐 —
  //   광장 옆을 나란히 지나는 길이 광장 쪽으로 칸을 꽉 채워 뭉툭해지지 않게 (#36). 대각선 바닥은 양옆 두 변이 이어졌을 때만
  groundUnderAt(i, j) { return this.state?.groundUnder?.[`${i},${j}`] || null; } // 🛤️ 바닥 위에 깐 길 칸의 밑 바닥
  trailKey(i, j) {
    // 바닥 위에 깐 길은 둘레가 다 바닥이라 광장 잇기 규칙이 모든 칸에 걸려 꺾이는 칸이 T자·꽉 찬 칸이 됨 → 길끼리만 이음 (풀밭 위 길과 같은 모양)
    const onFloor = !!this.groundUnderAt(i, j);
    const kind = (a, c) => { const t = this.tileType(a, c); return !TRAIL_LINK(t) ? 0 : t === 'path' || GROUND_BY_ID[t]?.kind === 'path' ? 2 : onFloor ? 0 : 1; };
    const nA = kind(i - 1, j), nB = kind(i, j - 1), nC = kind(i + 1, j), nD = kind(i, j + 1);
    const A = nA === 2 || (nA === 1 && nC === 2), C = nC === 2 || (nC === 1 && nA === 2);
    const B = nB === 2 || (nB === 1 && nD === 2), D = nD === 2 || (nD === 1 && nB === 2);
    const dg = (a, c, u, v) => { const n = kind(a, c); return n === 2 || (n === 1 && u && v); };
    return trailKeyOf(A, B, C, D, dg(i - 1, j - 1, A, B), dg(i + 1, j - 1, C, B), dg(i + 1, j + 1, C, D), dg(i - 1, j + 1, A, D));
  }
  // 그 칸 그림: 풀 칸 위에, 모양이 딱 맞는 조각이 있으면 한 장(반 바퀴 돌린 것 포함), 없으면 꼭짓점 네 조각을 따로 골라 붙임
  pathTile(name, season) {
    const [id, key, vs, under] = name.split('#'), wide = this.texImgs?.[id], trail = this.trailImgs?.[id], grass = this.tileCanvas(under || 'grass', season); // 밑에 깔 칸: 풀 · 바닥 위에 깐 길이면 그 바닥
    if (!wide || !trail || !grass) return null;
    const c = document.createElement('canvas');
    c.width = grass.width; c.height = grass.height;
    // 바닥 위에 깐 길: 길 조각만 따로 그려 눈을 덮고 그 바닥 위에 얹음 (바닥은 이미 눈이 덮인 그림이라 칸 전체에 또 덮으면 두 겹으로 하얘져 흐려 보임)
    const L = under ? Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }) : c;
    const g = L.getContext('2d'), k = this.tileK, P = this.tilePt();
    if (!under) g.drawImage(grass, 0, 0);
    const [xl] = P(0, 1), [xr] = P(1, 0), [, yt] = P(0, 0), [, yb] = P(1, 1), cx = (xl + xr) / 2, cy = (yt + yb) / 2;
    const o = TILE_OVER, dx = (xr - xl) * o, dy = (yb - yt) * o; // 칸 밖으로 살짝 덮어 이웃과의 틈을 가림 (모든 땅 칸 같은 폭)
    const quad = (u0, u1, v0, v1) => { g.beginPath(); g.moveTo(...P(u0, v0)); g.lineTo(...P(u1, v0)); g.lineTo(...P(u1, v1)); g.lineTo(...P(u0, v1)); g.closePath(); g.clip(); };
    const draw = ([sheet, n, rot]) => {
      const img = sheet === 'w' ? wide : trail, pw = img.width / 4, ph = img.height / 2;
      if (rot) { g.translate(cx, cy); g.scale(-1, -1); g.translate(-cx, -cy); }
      g.drawImage(img, (n % 4) * pw, Math.floor(n / 4) * ph, pw, ph, xl - dx, yt - dy, xr - xl + 2 * dx, yb - yt + 2 * dy);
    };
    g.imageSmoothingQuality = 'high';
    const whole = key === 'FFFF' ? ['w', Number(vs) || 0, 0] : TRAIL_PIECES[key];
    if (whole) { g.save(); quad(-o, 1 + o, -o, 1 + o); draw(whole); g.restore(); }
    else {
      // 꼭짓점 네 조각: 위 (u 0~½, v 0~½) · 오른쪽 · 아래 · 왼쪽 — 조금씩 겹쳐 붙여 이음매 틈이 안 보이게
      const e = 0.01, Q = [[-o, 0.5 + e, -o, 0.5 + e], [0.5 - e, 1 + o, -o, 0.5 + e], [0.5 - e, 1 + o, 0.5 - e, 1 + o], [-o, 0.5 + e, 0.5 - e, 1 + o]];
      [...key].forEach((st, q) => { g.save(); quad(...Q[q]); draw(TRAIL_QUARTER[st]); g.restore(); });
    }
    if (season === 'winter') {
      snowTile(L, 'path', k, tileSnowTop(this.tileMeta));
    }
    if (under) { const cg = c.getContext('2d'); cg.drawImage(grass, 0, 0); cg.drawImage(L, 0, 0); tileGridLine(cg, P, k); }
    else tileGridLine(g, P, k);
    return c;
  }
  // 🪨 징검돌 길 칸: 그 계절 풀 칸 위에 납작한 돌 몇 개 (그림자 · 윗면 밝게 · 겨울엔 눈 모자)
  pebbleTile(name, season) {
    const grass = this.tileCanvas('grass', season), set = PEBBLE_SETS[Number(name.split('-')[1])] || PEBBLE_SETS[0];
    if (!grass) return null;
    const c = document.createElement('canvas');
    c.width = grass.width; c.height = grass.height;
    const g = c.getContext('2d'), k = this.tileK, P = this.tilePt();
    g.drawImage(grass, 0, 0);
    // 돌 하나: 둘레가 조금씩 울퉁불퉁한 납작한 돌 (돌마다 모양이 다르게 u·v 로 흔듦)
    const blob = (x, y, rx, ry, seed) => {
      g.beginPath();
      for (let n = 0; n <= 10; n++) {
        const a = (n / 10) * Math.PI * 2, w = 1 + 0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2);
        const px = x + Math.cos(a) * rx * w, py = y + Math.sin(a) * ry * w;
        n ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
    };
    for (const [u, v, r] of set) {
      const [x, y] = P(u, v), rx = r * 24 * k, ry = r * 12 * k, seed = u * 7 + v * 13;
      g.fillStyle = 'rgba(30,45,20,.3)'; blob(x + 0.6 * k, y + 1.4 * k, rx, ry, seed); g.fill();
      g.fillStyle = '#a49c8e'; g.strokeStyle = '#655e53'; g.lineWidth = 0.8 * k;
      blob(x, y, rx, ry, seed); g.fill(); g.stroke();
      g.fillStyle = '#c9c1b2'; blob(x - rx * 0.1, y - ry * 0.18, rx * 0.7, ry * 0.6, seed + 1); g.fill(); // 윗면 밝게
      if (season === 'winter') { g.fillStyle = '#f3f7fa'; blob(x - rx * 0.2, y - ry * 0.3, rx * 0.45, ry * 0.38, seed + 2); g.fill(); } // 눈 조금
    }
    return c;
  }
  // 바닥: 월드 전체 칸 목록(타일 이름·위치)을 만들어 두고, 매 프레임 보이는 칸만 그린다
  buildGround() { for (const _ of this.groundSteps()); } // eslint-disable-line no-unused-vars
  // soft: 확대·축소로 배율만 바뀜 → 예전 조각을 남겨 두고 새 조각은 장면마다 몇 개씩 (drawGround)
  *groundSteps(soft = false) {
    const k = this.k * this.rz;
    const { tileWidth: TWs, tileHeight: THs, depth, pad } = this.tileMeta;
    const f = 32 / TWs;
    const tw = (TWs + pad * 2) * f, th = (THs + depth + pad * 2) * f;
    if (this.tileK !== k) {
      this.tileK = k;
      this.tileCache = {};
      this.tileCacheAlt = {};
    }
    const cells = [], east = Math.max(92, Math.ceil((DRAW.x1 + 20 - OX) / 16)); // 🍄 이끼 숲이 열리면 동쪽으로 더
    for (let sum = -80; sum < 112; sum++) { if (sum % 24 === 0) yield; for (let i = Math.floor((sum + east) / 2); i >= Math.ceil((sum - 92) / 2); i--) { // 🗺️ 개척지 너머까지 (DRAW 밖은 건너뜀)
      const j = sum - i;
      const x = iso.x(i, j), y = iso.y(i, j);
      if (x < DRAW.x0 - 20 || x > DRAW.x1 + 20 || y < DRAW.y0 - 20 || y > DRAW.y1 + 10) continue;
      let name = this.tileImage(this.tileType(i, j), i, j);
      if (name === 'path' || name === 'stone' || name === 'stone-quad') name = BASE_STYLE_OF[name.split('-')[0]]; // 흙길·돌바닥도 무늬 길·바닥 그림으로
      // 🧱 바닥인 칸: 무늬 바닥·돌바닥 + 바닥 위에 깐 길 칸 (밑에 바닥이 있으니 옆 바닥이 그쪽으로 턱을 긋지 않음)
      const fl = (a, c) => { const t = this.tileType(a, c); return (!!t && (t.startsWith('stone') || GROUND_BY_ID[t]?.kind === 'floor')) || !!this.groundUnderAt(a, c); };
      const floorName = (id) => `${id}@${(fl(i + 1, j) ? 0 : 1) + (fl(i, j + 1) ? 0 : 2)}`; // 앞쪽 두 변이 바닥인지
      if (GROUND_BY_ID[name]?.kind === 'path') { // 🛤️ 무늬 길: 이웃에 맞는 조각 · 꽉 찬 칸은 두 그림을 섞음 · 바닥 위에 깔았으면 그 바닥 위에
        const under = this.groundUnderAt(i, j);
        name = `${name}#${this.trailKey(i, j)}#${hash(i, j, 37) < 0.5 ? 0 : 1}${under ? `#${floorName(BASE_STYLE_OF[under] || under)}` : ''}`;
      } else if (GROUND_BY_ID[name]) name = floorName(name); // 🧱 무늬 바닥: 칸마다 그림 한 장이 아니면 얕은 턱 (1 = 오른쪽 아래 i+1, 2 = 왼쪽 아래 j+1)
      const g = name.includes('-flat-') ? 0.35 : 0; // 이음매 없는 타일은 살짝 크게 그려 틈을 메운다
      const sink = GRID_TILES && name === 'water' ? 7 * f : 0; // 물은 한 단 낮게
      const lift = isLakeOpen() && behindCliff(i, j) ? [this.cliffH(j), this.cliffH(j + 1)] : null; // 🏞️ 능선 위 높은 땅
      cells.push({
        x, y, c: mossAt(i, j) ? this.tileCanvas(name, 'moss') : this.tileCanvas(name), dx: x - (TWs / 2 + pad) * f - g, dy: y - pad * f - g / 2 + sink, w: tw + g * 2, h: th + g, lift, vy: lift ? y - Math.max(...lift) : y,
        shade: forestArea(i + 0.5, j + 0.5) && this.tileType(i, j) === 'grass' && !this.state?.cleared?.[`${i},${j}`],
      });
    } }
    this.oldChunks = soft ? this.chunks : null;
    this.ground = cells;
    this.chunks = new Map();
    this.groundKey = this.groundStateKey();
  }

  // 바닥은 CHUNK×CHUNK(논리 px) 조각으로 미리 그려 두고 보이는 조각만 붙인다 (축소해도 타일 수천 장을 매번 그리지 않게)
  groundChunk(cx, cy) {
    const key = `${cx},${cy}`;
    let c = this.chunks.get(key);
    if (c) return c;
    const k = this.tileK, C = GROUND_CHUNK, x0 = cx * C, y0 = cy * C;
    c = document.createElement('canvas');
    c.width = Math.ceil(C * k); c.height = Math.ceil(C * k);
    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    g.fillStyle = '#6db441';
    g.fillRect(x0, y0, C, C);
    const vis = this.ground.filter((t) => t.x > x0 - 40 && t.x < x0 + C + 40 && t.vy > y0 - 30 && t.vy < y0 + C + 10);
    for (const t of vis) {
      if (!t.lift) { g.drawImage(t.c, t.dx, t.dy, t.w, t.h); continue; }
      // 🏞️ 올린 칸: 위·오른쪽 꼭짓점은 ha, 아래·왼쪽은 hb 만큼 위로 (j 에 따라 고르게 → 기울인 변환)
      const [ha, hb] = t.lift, s = hb - ha;
      g.save();
      g.transform(1, s / 32, 0, 1 - s / 16, 0, -ha + s * (t.y / 16 - t.x / 32));
      g.drawImage(t.c, t.dx, t.dy, t.w, t.h);
      g.restore();
    }
    // 숲 그늘
    g.fillStyle = 'rgba(15,50,15,.26)';
    g.beginPath();
    for (const { x, y, shade, lift } of vis) {
      if (!shade) continue;
      const [ha, hb] = lift || [0, 0];
      g.moveTo(x, y - ha); g.lineTo(x + 16, y + 8 - ha); g.lineTo(x, y + 16 - hb); g.lineTo(x - 16, y + 8 - hb); g.closePath();
    }
    g.fill();
    this.chunks.set(key, c);
    return c;
  }

  drawGround(v) {
    const ctx = this.ctx, C = GROUND_CHUNK;
    const e = 0.5 / (this.k * this.cam.z); // 조각 사이 틈이 보이지 않게 반 픽셀씩 겹침
    let fresh = 0;
    for (let cy = Math.floor(v.y / C); cy * C < v.y + v.h; cy++)
      for (let cx = Math.floor(v.x / C); cx * C < v.x + v.w; cx++)
      {
        // 🔍 확대·축소 직후: 새 배율 조각은 장면마다 2개씩만 새로 만들고, 나머지는 예전 조각을 늘려 그림
        const old = this.oldChunks?.get(`${cx},${cy}`), c = this.chunks.get(`${cx},${cy}`) || (old && fresh >= 2 ? old : (fresh++, this.groundChunk(cx, cy)));
        ctx.drawImage(c, cx * C - e, cy * C - e, C + e * 2, C + e * 2);
      }
  }

  groundStateKey() {
    return `${this.season}:${this.state?.plots.length || 0}:${this.state?.boosted ? 1 : 0}:${this.state?.groundVer || 0}:${this.frontierKey || ''}:${JSON.stringify(FIELDS)}`;
  }

  // ---------- 정적 오브젝트 ----------
  plantForest() {
    const R = rng(77);
    const round = ['tree-round-0', 'tree-round-1', 'tree-round-2', 'tree-round-3'];
    const pine = ['tree-pine-0', 'tree-pine-1', 'tree-pine-2'];
    const trees = [];
    for (let i = -40; i < 66; i++) for (let j = -40; j < 66; j++) {
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      // 처음 맵의 숲은 개척지가 열려도 그대로 (같은 순서로 같은 난수를 써야 나무가 안 바뀜) — 개척지 숲은 zoneTrees
      if (x < WORLD_BASE.x0 - 40 || x > WORLD_BASE.x1 + 40 || y < WORLD_BASE.y0 - 10 || y > WORLD_BASE.y1 + 70) continue;
      if (reserved(i, j)) continue;
      const forest = forestRaw(i + 0.5, j + 0.5);
      // 건물 바로 앞(아래쪽)엔 키 큰 나무를 두지 않아 건물을 가리지 않게
      if (!forest && [HOUSE, BARN, HALL, STALL].some((b) => inRect(i, j, b.i - 1, b.j - 1, b.i + b.w + 2.5, b.j + b.d + 2.5))) continue;
      if (R() > (forest ? 0.5 : 0.035)) continue;
      const r = R();
      let name;
      if (r < 0.04) name = 'tree-orange';
      else if (r < 0.07) name = 'tree-yellow';
      else if (r < (forest ? 0.42 : 0.2)) name = pine[Math.floor(R() * 3)];
      else name = round[Math.floor(R() * 4)];
      const t = { name, x: x + (R() - 0.5) * 10, y: y + (R() - 0.5) * 6, ti: i, tj: j, forest };
      if (mossAt(i, j)) { t.green = true; if (name === 'tree-orange' || name === 'tree-yellow') t.name = round[(i + j) & 3]; } // 🍄 이끼 숲과 만나는 가장자리
      if (!zoneClearing(i + 0.5, j + 0.5)) trees.push(t); // 열린 호숫가 빈터(처음 맵에 걸친 둘레)는 비움 — 난수는 그대로 써서 다른 나무는 안 바뀜
    }
    for (let n = 0; n < 14; n++) {
      const i = 4 + Math.floor(R() * 22), j = 4 + Math.floor(R() * 22);
      if (reserved(i, j) || forestRaw(i, j)) continue;
      trees.push({ name: 'bush', x: iso.x(i + 0.5, j + 0.5), y: iso.y(i + 0.5, j + 0.5), ti: i, tj: j });
    }
    return trees;
  }

  // 🗺️ 개척지의 숲 (처음 맵 바깥 띠 — 잠긴 곳도 안개 아래 그림). 칸마다 hash 로 정해서 구역이 열려도 그대로
  zoneTrees() {
    const round = ['tree-round-0', 'tree-round-1', 'tree-round-2', 'tree-round-3'], pine = ['tree-pine-0', 'tree-pine-1', 'tree-pine-2'], trees = [];
    const wide = ZONE_SHOWN.has('moss') ? 34 : 0; // 🍄 동쪽으로 넓어진 만큼 (i 는 더 크게, j 는 더 작게)
    for (let i = -80; i < 110 + wide; i++) for (let j = wide ? -128 : -80; j < 110; j++) {
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      if (x < DRAW.x0 || x > DRAW.x1 || y < DRAW.y0 || y > DRAW.y1 + 60) continue;
      const high = ZONE_SHOWN.has('lake') && behindCliff(i, j); // 🏞️ 바위 능선 위 높은 땅 — 절벽 높이만큼 올려 심음
      const moss = mossAt(i, j);
      if (moss && this.mossCrowded(x, y)) continue;
      if (moss) { const s = !this.mossCrowded(x, y, 84) && this.mossShroom(i, j, x, y); if (s) { trees.push(s); continue; } }
      if (inBaseWorld(x, y, 40) || zoneClearing(i + 0.5, j + 0.5) || (!high && shoreDist(i, j) < 2.2)) continue;
      if (high && i === CLIFF.i - 1) continue; // 절벽 끝 한 줄은 비움 (끝에 걸친 나무는 밑동이 둔덕에 묻히거나 절벽 앞에 뜬 것처럼 보임)
      if (high && [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => inCliffStream(i + a, j + b)))) continue; // 물길과 그 둑
      if (hash(i, j, 61) > 0.5) continue;
      const r = hash(i, j, 62);
      const name = moss ? (r < 0.46 ? pine[Math.floor(hash(i, j, 63) * 3)] : round[Math.floor(hash(i, j, 64) * 4)]) : r < 0.04 ? 'tree-orange' : r < 0.07 ? 'tree-yellow' : r < 0.42 ? pine[Math.floor(hash(i, j, 63) * 3)] : round[Math.floor(hash(i, j, 64) * 4)];
      const up = high ? this.cliffH(j + 0.5) : 0; // y 는 올려 그린 자리, 정렬은 평지 자리(y + up)
      trees.push({ name, x: x + (hash(i, j, 65) - 0.5) * 10, y: y + (hash(i, j, 66) - 0.5) * 6 - up, up, ti: i, tj: j, forest: true, ...(moss && { green: true }) });
    }
    if (ZONE_SHOWN.has('moss')) trees.push(...this.mossGiants());
    return trees;
  }
  // 🍄 이끼 숲의 큰 버섯(숲 나무처럼 베거나, 그 칸에 무언가 놓으면 없어짐)과 오솔길의 돌문(못 벰 · 기둥 자리에 장식이나 선로를 두면 치울 때까지 안 보임)
  mossGiants() {
    const out = MOSS_GIANTS.map(([i, j, kind], n) => {
      const ti = Math.floor(i), tj = Math.floor(j), small = kind !== 'family' && n % 3 === 2, z = small ? 0.82 : 1;
      return { name: `moss-giant-${kind}${small ? '-s' : ''}`, x: iso.x(i, j), y: iso.y(i, j), ti, tj, green: true, ...(kind === 'family' && { cells: [[ti, tj], [ti + 1, tj - 1]] }), lamps: GIANT_LAMPS[kind].map(([a, b, r, col, q]) => [a * z, b * z, r * z, col, q]), ph: hash(ti, tj, 86) * 6 };
    });
    const [gi, gj] = MOSS_GATE; out.push({ name: 'moss-gate', x: iso.x(gi + 0.5, gj + 0.5), y: iso.y(gi + 0.5, gj + 0.5), ti: gi, tj: gj, green: true, gate: [gi - 2, gi - 1, gi + 1, gi + 2] });
    return out;
  }
  // 큰 버섯과 돌문을 가리거나 겹치는 자리 (숲 나무·작은 버섯을 비움). behind: 그 뒤에 가려지는 자리까지 (작은 버섯의 불빛이 뚫고 비치지 않게)
  mossCrowded(x, y, behind = 9) {
    const near = (this.mossRoom ||= MOSS_GIANTS.map(([i, j, k]) => [iso.x(i, j) + (k === 'family' ? 12 : 0), iso.y(i, j), k === 'family' ? 42 : 32]));
    if (near.some(([a, b, r]) => Math.abs(x - a) < r && y > b - behind && y < b + 27)) return true;
    const dx = x - iso.x(MOSS_GATE[0] + 0.5, MOSS_GATE[1] + 0.5), dy = y - iso.y(MOSS_GATE[0] + 0.5, MOSS_GATE[1] + 0.5) - dx / 2; return Math.abs(dx) < 62 && dy > -behind && dy < 42;
  }
  // 🍄 이끼 숲에 저절로 난 빛나는 버섯: 버섯 뜰에 빽빽하게, 오솔길 가와 빈터에 드문드문 (나무처럼 베거나, 그 칸에 무언가 놓으면 없어짐)
  mossShroom(i, j, x, y) {
    if ([0, 1, 2, 3].some((k) => !mossOpenAt(i + k + 0.5, j + k + 0.5))) return null; // 앞이 트인 자리만 (나무에 가려지지 않게)
    const T = MOSS.tree, tx = x - iso.x(T.i + 2, T.j + 2), ty = y - iso.y(T.i + 2, T.j + 2); if (Math.abs(tx) < 100 && ty < 30 && ty > -200) return null; // 심장 나무에 가리는 자리
    const [gi, gj, gr] = MOSS_GLADES[3], yard = Math.hypot(i + 0.5 - gi, j + 0.5 - gj) < gr - 0.6, trail = mossTrailDist(i + 0.5, j + 0.5);
    if (hash(i, j, 81) > (yard ? 0.42 : trail < 2.4 ? 0.12 : 0.03)) return null;
    return { name: `moss-shroom-${Math.floor(hash(i, j, 82) * 3)}`, x: x + (hash(i, j, 83) - 0.5) * 9, y: y + (hash(i, j, 84) - 0.5) * 5, ti: i, tj: j, green: true, glow: 1 + hash(i, j, 85) * 6 };
  }
  // 열린 개척지에 맞춰 월드 경계·호수·숲을 다시 (상태가 바뀔 때 — 주인 화면·구경 화면 모두)
  applyFrontier(open = []) {
    const key = [...open].sort().join(',');
    if (this.frontierKey === key) return;
    const first = this.frontierKey === undefined;
    this.frontierKey = key;
    ZONE_OPEN.clear();
    for (const id of open) if (FRONTIER_BY_ID[id] || id === 'moss') ZONE_OPEN.add(id);
    if (ZONE_SHOWN.has('moss') !== ZONE_OPEN.has('moss')) { // 🍄 이끼 숲: 열려야 그리는 땅도 넓어짐
      if (ZONE_OPEN.has('moss')) ZONE_SHOWN.add('moss'); else ZONE_SHOWN.delete('moss');
      Object.assign(VIEW, frontierWorld(ZONE_SHOWN)); Object.assign(DRAW, drawBox());
      this.fogKey = undefined; // 잠긴 개척지 구름도 새 크기로
      this.mossFog = !first && ZONE_OPEN.has('moss') ? { ...this.fogImage((x, y) => x - MOSS_X, { ...DRAW, x0: MOSS_X - 40 }), id: 'moss', dur: MOSS_LIFT } : null; // 막 열렸으면 보여 줄 때까지(liftMoss) 구름 아래
      for (let n = this.clouds.length; n < (ZONE_OPEN.has('moss') ? 11 : 6); n++) this.clouds.push({ x: MOSS_X + (n - 6) * 380, y: WORLD.y0 + 80 + ((n * 170) % 460), r: 50 + (n % 3) * 10, v: 4 + (n % 3) });
    }
    setLakeOpen(true); // 화면에선 잠긴 호숫가(호수·능선·폭포)도 늘 그림 — 놓기·걷기·베기는 WORLD 경계(inWorld)가 막음 (서버는 저장의 실제 상태로 따로 판단)
    Object.assign(WORLD, frontierWorld(ZONE_OPEN));
    this.trees = [...this.plantForest(), ...this.zoneTrees()];
    this.treeTiles = new Map();
    for (const tr of this.trees) if (!tr.gate) for (const [a, c] of tr.cells || [[tr.ti, tr.tj]]) {
      const k = `${a},${c}`;
      if (!this.treeTiles.has(k)) this.treeTiles.set(k, []);
      this.treeTiles.get(k).push(tr);
    }
    this.groundKey = null; // 바닥 다시 그림
    if (!first) this.clampCam();
  }

  buildFence() {
    const segs = [];
    const n = FN;
    // 꼭짓점마다 기둥 하나 + 변마다 벽(가로대)·문짝 — 밭 울타리도 꾸미기 나무 울타리와 같은 조각 (a = 위쪽 꼭짓점, b = 아래쪽)
    const kitPosts = new Map();
    // up: 🏞️ 능선 위 울타리는 그 땅 높이만큼 올려 그림 (기둥은 꼭짓점 j, 벽은 변 가운데 j 의 절벽 높이)
    const add = (a, b, key, kind, gate = false, hi = false) => {
      for (const v2 of [a, b]) { const kk = `${v2.i},${v2.j}`; if (!kitPosts.has(kk) || !gate) kitPosts.set(kk, { p: v2, kind, up: hi ? this.cliffH(v2.j) : 0 }); }
      const up = hi ? this.cliffH((a.j + b.j) / 2) : 0;
      segs.push({ a, b, kind, gate, kit: true, key, up, base: iso.y(b.i, b.j) - 3 });
    };
    for (const { i: fi, j: fj } of FIELDS) for (let k = 0; k < n; k++) {
      const fk = `field:${fi},${fj}`;
      add({ i: fi + k, j: fj }, { i: fi + k + 1, j: fj }, `${fk},t${k}`, 'wood');
      add({ i: fi, j: fj + k }, { i: fi, j: fj + k + 1 }, `${fk},l${k}`, 'wood');
      add({ i: fi + k, j: fj + n }, { i: fi + k + 1, j: fj + n }, k === 1 ? `${fk},gate` : `${fk},b${k}`, 'wood', k === 1); // 앞쪽 두 번째 칸 = 문 (지나가면 열림)
      add({ i: fi + n, j: fj + k }, { i: fi + n, j: fj + k + 1 }, `${fk},r${k}`, 'wood');
    }
    // 🪵 꾸미기 울타리: 칸의 아래 두 변. 꼭짓점마다 기둥 하나 + 사이 벽·문짝
    for (const [k2, v] of Object.entries(FENCES)) {
      const [i, j, side] = k2.split(','), a = +i, c = +j, gate = v.endsWith('-gate'), kind = v.replace('-gate', '');
      const [p, q] = side === 'L' ? [{ i: a, j: c + 1 }, { i: a + 1, j: c + 1 }] : [{ i: a + 1, j: c }, { i: a + 1, j: c + 1 }];
      add(p, q, k2, kind, gate, isLakeOpen() && behindCliff(a, c));
    }
    // 그리는 순서: 기둥은 거기서 끝나는(위에서 내려오는) 벽보다 나중 — 벽 끝이 기둥 뒷면으로 들어가니 기둥이 덮음.
    // 거기서 시작하는(아래로 나가는) 벽보다는 먼저 — 벽이 기둥 앞면에서 튀어나오니 벽이 앞 (그 벽은 길이를 줄여 기둥 앞면부터 시작)
    const kitSegs = [...kitPosts.values()].map(({ p, kind, up }) => ({ a: p, post: true, kind, up, base: iso.y(p.i, p.j) - 3 + 0.01 }));
    return [...segs, ...kitSegs];
  }

  // 꾸미기 울타리 벽·문짝 한 조각이 화면 어디에 놓이나: 이미지 왼쪽 끝 → L, 오른쪽 끝 → R (화면 좌표), 그리고 바닥 기준 높이(base)
  // 벽은 변 가운데에 (가로 길이만큼, 양 끝은 기둥 밑으로), 더 낮은 끝을 더 낮은 꼭짓점 쪽으로. 문짝은 기둥 사이를 꽉 채우고 열린 만큼 경첩을 축으로 돔
  fencePiece(s) {
    const K = FENCE_KIT[s.kind], side = s.b.j > s.a.j ? 'R' : 'L';
    const img = s.gate ? 'gate' : side === 'L' ? 'a' : 'b';
    const P = s.gate ? K.gate : side === 'L' ? K.a : K.b;
    const W = (i, j) => ({ x: iso.x(i, j), y: iso.y(i, j) });
    const span = s.gate ? 1 - (K.post.w * K.s * 0.7) / 16 : Math.abs(P.xr - P.xl) * K.s / 16; // 변 길이에 대한 비율
    // 벽은 자르지 않고 길이만 줄여 위 기둥 앞면 → 아래 기둥 가운데에 끼움: 위쪽 끝이 원래 모양대로 위 기둥 앞면에서 나오고,
    // 아래쪽 끝은 나중에 그리는 아래 기둥이 가림 (기둥 반 두께 = 그림 px 로 기둥 너비의 1/4, 벽 길이 = 한 칸). 높이는 그대로
    const push = s.gate ? 0 : (K.post.w / 4) / Math.abs(K.a.xr - K.a.xl);
    const e = { i: s.b.i - s.a.i, j: s.b.j - s.a.j }, t0 = (1 - span) / 2;
    const at = (t) => { const u = push + t * (1 - push); return { i: s.a.i + e.i * u, j: s.a.j + e.j * u }; };
    const lowLeft = P.yl > P.yr; // 이미지 왼쪽 끝이 더 낮음 → 왼쪽 끝을 b(더 낮은 꼭짓점) 쪽에
    let Lw = lowLeft ? at(1 - t0) : at(t0), Rw = lowLeft ? at(t0) : at(1 - t0);
    if (s.gate) {
      const op = this.gateOpen?.get(s.key);
      if (op && op.t > 0.001) { // 경첩 쪽 끝을 축으로, 다른 끝을 (op.q 쪽으로) 90° 까지 돌림
        const th = op.t * Math.PI / 2, hingeL = P.hinge === 'l';
        const piv = hingeL ? Lw : Rw, oth = hingeL ? Rw : Lw;
        const v = { i: oth.i - piv.i, j: oth.j - piv.j }, len = Math.hypot(v.i, v.j);
        const end = { i: piv.i + Math.cos(th) * v.i + Math.sin(th) * op.q.i * len, j: piv.j + Math.cos(th) * v.j + Math.sin(th) * op.q.j * len };
        if (hingeL) Rw = end; else Lw = end;
      }
    }
    const up = s.up || 0, L = W(Lw.i, Lw.j), R = W(Rw.i, Rw.j);
    L.y -= up; R.y -= up;
    return { img, P, L, R, base: Math.max(L.y + up, R.y + up, iso.y(s.b.i, s.b.j) - 0.5) - 3 };
  }
  // 🚪 꾸미기 울타리 문: 일꾼·닭·동물이 가까이 오면 그 반대쪽으로 90° 열리고, 지나가면 닫힘
  updateGates(dt) {
    const gates = this.fence?.filter((g) => g.kit && g.gate) || [];
    if (!gates.length) { this.gateOpen?.clear(); return; }
    this.gateOpen ||= new Map();
    const who = [...(this.crew?.values() || [])];
    for (const g of this.pets?.values() || []) if (g && g.i != null) who.push(g);
    for (const fl of this.chickens?.values() || []) for (const c of fl) who.push(c);
    for (const g of gates) {
      const mi = (g.a.i + g.b.i) / 2, mj = (g.a.j + g.b.j) / 2;
      // 변에 수직인 방향 (L 변: j 쪽, R 변: i 쪽)
      const p = g.b.j > g.a.j ? { i: 1, j: 0 } : { i: 0, j: 1 };
      let near = null, best = 1.15;
      for (const w of who) {
        const d = Math.hypot(w.i - mi, w.j - mj);
        if (d < best) { best = d; near = w; }
      }
      let op = this.gateOpen.get(g.key);
      if (!op) { op = { t: 0, q: p }; this.gateOpen.set(g.key, op); }
      if (near && op.t < 0.05) { const sd = (near.i - mi) * p.i + (near.j - mj) * p.j; op.q = sd > 0 ? { i: -p.i, j: -p.j } : p; } // 미는 쪽으로
      const goal = near ? 1 : 0;
      op.t += Math.sign(goal - op.t) * Math.min(Math.abs(goal - op.t), dt * (near ? 3.5 : 1.8));
    }
  }
  // 🌉 다리: 같은 값("종류:축")이 축 방향으로 이어진 칸들을 한 줄(run)로. u = 축 방향 칸 좌표, w = 가로 칸 좌표
  buildBridges(B = BRIDGES) {
    const runs = [], seen = new Set();
    for (const [key, v] of Object.entries(B)) {
      if (seen.has(key)) continue;
      const [kind, ax] = v.split(':'), [i, j] = key.split(',').map(Number);
      const w = ax === 'i' ? j : i, at = (u) => (ax === 'i' ? `${u},${w}` : `${w},${u}`);
      let u0 = ax === 'i' ? i : j;
      while (B[at(u0 - 1)] === v) u0--;
      let n = 0;
      while (B[at(u0 + n)] === v) { seen.add(at(u0 + n)); n++; }
      runs.push({ kind, ax, u0, w, n });
    }
    // 교차 칸을 사이에 두고 같은 방향·같은 줄·같은 종류로 이어진 조각들 = 한 줄 (교차 칸 포함 길이로 모양을 정함)
    const tileRun = (i, j) => runs.find((r) => { const u = r.ax === 'i' ? i : j, w = r.ax === 'i' ? j : i; return w === r.w && u >= r.u0 && u < r.u0 + r.n; });
    const nextOf = (r) => { // 끝 다음부터 다른 방향 다리 칸(넓은 다리면 여러 칸)을 건너 바로 이어지는 조각
      const t = (u) => (r.ax === 'i' ? [u, r.w] : [r.w, u]);
      let u = r.u0 + r.n, x;
      while ((x = tileRun(...t(u))) && x.ax !== r.ax) u++;
      return u > r.u0 + r.n && x && x !== r && x.w === r.w && x.kind === r.kind && x.u0 === u ? x : null;
    };
    const nexts = new Map(runs.map((r) => [r, nextOf(r)])), hasPrev = new Set([...nexts.values()].filter(Boolean));
    for (const r of runs) {
      if (hasPrev.has(r)) continue;
      const line = [r];
      for (let x = nexts.get(r); x && !line.includes(x); x = nexts.get(x)) line.push(x);
      const last = line[line.length - 1];
      for (const x of line) { x.L0 = r.u0; x.LN = last.u0 + last.n - r.u0; }
    }
    // 끝이 다른 방향 다리 칸(교차·T자)의 옆에 맞닿으면 그 칸 바닥 높이(아치)에서 시작.
    // 같은 방향으로 이어 붙은 다른 종류 다리는 맞닿는 곳이 그 다리 끝(아치 0)이라 그대로
    const archAt = (i, j, ax) => {
      for (const r of runs) {
        if (r.ax === ax) continue;
        const u = r.ax === 'i' ? i : j, w = r.ax === 'i' ? j : i;
        if (w === r.w && u >= r.u0 && u < r.u0 + r.n) return bridgeArch(r, u + 0.5 - r.u0);
      }
      return 0;
    };
    for (const r of runs) {
      const at = (u) => (r.ax === 'i' ? [u, r.w] : [r.w, u]);
      const c0 = tileRun(...at(r.u0 - 1)), c1 = tileRun(...at(r.u0 + r.n));
      r.h0 = c0 && c0.ax !== r.ax ? archAt(...at(r.u0 - 1), r.ax) - bridgeArch(r, 0) : 0; // 줄 아치에 더해 그 칸 높이에 닿도록
      r.h1 = c1 && c1.ax !== r.ax ? archAt(...at(r.u0 + r.n), r.ax) - bridgeArch(r, r.n) : 0;
    }
    return runs;
  }
  // 줄의 격자 꼭짓점 (u, 가로 0|1) 화면 좌표
  bridgeCorner(run, u, side) {
    const [i, j] = run.ax === 'i' ? [u, run.w + side] : [run.w + side, u];
    return { x: iso.x(i, j), y: iso.y(i, j) };
  }
  // 한 조각: 칸 위 꼭짓점(x, y)에 lift 만큼 올려, 다리 방향으로 s 만큼 오르며(아치). 축 j 는 좌우 반전.
  // flip: 칸 안에서 좌우로 뒤집기(정원다리 바닥판) — 그때 오르막은 그림의 다른 변을 따라
  // clip: 이 선(두 점) 위쪽만 보이게 — 교각이 앞쪽 둑 땅 밑으로 들어간 부분을 가림
  drawBridgePiece(kind, name, x, y, lift, s, mirror, flip = false, clip = null) {
    const A = this.season === 'winter' && mossXY(x, y) ? this.greenArts('bridge', kind) : this.bridgeArts?.[kind], img = A?.[name], P = BRIDGE_PIECES[name];
    if (!img) return;
    const ctx = this.ctx;
    ctx.save();
    if (clip) {
      const [a, b] = clip, dx = b.x - a.x, dy = b.y - a.y;
      ctx.beginPath();
      ctx.moveTo(a.x - dx * 4, a.y - dy * 4); ctx.lineTo(b.x + dx * 4, b.y + dy * 4);
      ctx.lineTo(b.x + dx * 4, b.y + dy * 4 - 400); ctx.lineTo(a.x - dx * 4, a.y - dy * 4 - 400);
      ctx.closePath(); ctx.clip();
    }
    ctx.translate(x, y - lift);
    if (mirror !== flip) ctx.scale(-1, 1);
    // 가이드 px → 논리 px (1/16). 다리 방향 칸 변(가이드 (256,128) 또는 뒤집으면 (-256,128))이 s 만큼 오르게, 세로는 세로 그대로
    ctx.transform(1 / 16, (flip ? 1 : -1) * s / 512, 0, (16 - s) / 256, 0, 0);
    ctx.translate(P.box[0] - P.o[0], P.box[1] - P.o[1]);
    ctx.scale(2 / A.r, 2 / A.r);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
  // 한 줄의 조각들을 그리기 목록에. 그리기 순서는 칸·꼭짓점마다 (i+j) 로 — 나란히 붙은 다리끼리도 앞뒤가 맞게.
  // 꼭짓점 (u0+k, 가로 side) 의 i+j = c(k, side). 칸 k 의 뒤 변 c(k,0)~c(k+1,0), 앞 변 c(k,1)~c(k+1,1). 화면 y = OY + 8·(i+j) (아래 base 는 8·(i+j) 로 적고 piece 가 OY 를 더함)
  // 교각(앞 칸 바닥보다 먼저) → 바닥판·끝 조각(칸 위 꼭짓점) → 뒤 난간(뒤 변 가운데)·기둥 → 그 위 일꾼 → 앞 난간(앞 변 가운데)·기둥
  bridgeParts(run, draw) {
    const { kind, n } = run, tier = bridgeTier(run.LN ?? n), mirror = run.ax === 'j';
    const C = (k, side) => this.bridgeCorner(run, run.u0 + k, side), b = (k) => bridgeRise(run, k);
    const c = (k, side) => run.u0 + k + run.w + side;
    const piece = (base, name, k, side, flip = false, clip = null) => {
      const p = C(k, side), s = name === 'post' || name === 'pier' ? 0 : b(k + 1) - b(k);
      draw.push({ base: OY + base, f: () => this.drawBridgePiece(kind, name, p.x, p.y, b(k), s, mirror, flip, clip) }); // 다른 그림(iso.y)과 같은 기준으로 — 빠지면 다리가 11줄 앞으로 정렬돼 위·뒤를 지나는 일꾼·동물을 덮음
    };
    // 교각은 땅보다 깊이 박힘 → 앞쪽 칸이 땅이면 그 둑 선(땅 높이)에서, 물이면 수면(7px 아래)에서 잘라 아랫부분을 가림
    const pierClip = (k) => {
      const u = run.u0 + k, [fi, fj] = run.ax === 'i' ? [u, run.w + 1] : [run.w + 1, u];
      const drop = this.groundAt(fi, fj) === 'water' || isLake(fi, fj) ? 7 : 0;
      const a = C(k, 1), e = C(k + 1, 1);
      return [{ x: a.x, y: a.y + drop }, { x: e.x, y: e.y + drop }];
    };
    if (tier === 'big') for (let k = 1; k < n; k++) piece(8 * (c(k, 0) - 1) - 0.3, 'pier', k, 0, false, pierClip(k));
    // 양 끝: 다음 칸이 땅(둑)이면 경사·계단으로 내려가고, 물이면 짓다 만 다리처럼 바닥판으로 끊김
    const up = !this.bridgeOpen(run, run.u0 - 1), low = !this.bridgeOpen(run, run.u0 + n);
    for (let k = 0; k < n; k++) {
      const e0 = k === 0 && up, e1 = k === n - 1 && low, base = 8 * c(k, 0) - 0.2;
      if (e0) piece(base, 'end-up', 0, 0);
      if (e1) piece(base + 0.005, 'end-low', k, 0);
      if (!e0 && !e1) piece(base, 'deck', k, 0, BRIDGE_DECK_FLIP.has(kind));
    }
    if (tier === 'small') return;
    // 그리기 순서: 앞 난간 −0.1, 뒤 난간 0 (같은 변이면 뒤 다리 것을 먼저). 기둥은 양옆 난간 끝을 덮게 난간보다 조금 나중
    // 옆 칸(가로로 뒤·앞)에 다른 다리가 붙어 있으면 맞닿은 변의 난간을 없앰 → 나란한 다리가 넓은 다리 하나처럼 이어짐.
    // 기둥은 그 변 양옆 난간 중 하나라도 남을 때만. 축 방향으로 이어 붙은 다리와 맞닿는 첫 꼭짓점 기둥은 앞 다리 것 하나만 남김
    const tileAt = (u, side) => (run.ax === 'i' ? [u, run.w + (side ? 1 : -1)] : [run.w + (side ? 1 : -1), u]);
    const joined = (u, side) => !!BRIDGES[tileAt(u, side).join(',')];
    const rail = (k, side) => k >= 0 && k < n && !joined(run.u0 + k, side);
    const startJoined = !!BRIDGES[(run.ax === 'i' ? [run.u0 - 1, run.w] : [run.w, run.u0 - 1]).join(',')];
    // 남은 앞쪽 기둥이 앞 다리 바닥판에 겹치면 그 바닥 높이의 둑 선에서 잘라 밑동을 가림
    const frontLift = (u) => {
      const [fi, fj] = tileAt(u, 1);
      return BRIDGES[`${fi},${fj}`] ? this.bridgeLift(fi + 0.5, fj + 0.5) : -1;
    };
    const frontClip = (k, L) => {
      if (L < 0) return null;
      const a = C(k, 1), e = C(k + 1, 1);
      return [{ x: a.x, y: a.y - L }, { x: e.x, y: e.y - L }];
    };
    for (let k = 0; k < n; k++) {
      if (rail(k, 0)) piece(8 * (c(k, 0) + 0.5), 'rail', k, 0);
      if (rail(k, 1)) piece(8 * (c(k, 1) + 0.5) - 0.1, 'rail', k, 1);
    }
    for (let k = 0; k <= n; k++) {
      if (k === 0 && startJoined) continue;
      if (rail(k - 1, 0) || rail(k, 0)) piece(8 * (c(k, 0) + 0.5) + 0.05, 'post', k, 0);
      if (rail(k - 1, 1) || rail(k, 1)) piece(8 * (c(k, 1) + 0.5) - 0.05, 'post', k, 1, false, frontClip(k, Math.max(frontLift(run.u0 + k - 1), frontLift(run.u0 + k))));
    }
  }
  // 다리 줄 바깥 칸 u 가 물(물길·호수)인가 → 그쪽 끝은 경사 없이 끊김.
  // 호수는 그림과 같은 isLake(i, j) 로 봄 (shoreDist 는 이미 칸 가운데를 재므로 +0.5 를 또 더하면 모래 둑을 물로 잘못 봄)
  bridgeOpen(run, u) {
    const [i, j] = run.ax === 'i' ? [u, run.w] : [run.w, u];
    return this.groundAt(i, j) === 'water' || isLake(i, j) || (isLakeOpen() && inCliffStream(i, j));
  }
  // 🏞️ 능선 위 물길의 다리는 그 땅 높이만큼 올려 그림 (정렬은 평지 자리 기준 그대로)
  bridgePartsUp(run, draw) {
    const [i, j] = run.ax === 'i' ? [run.u0, run.w] : [run.w, run.u0], up = this.liftAt(i + 0.5, j + 0.5);
    if (!up) return this.bridgeParts(run, draw);
    const parts = [];
    this.bridgeParts(run, parts);
    for (const p of parts) draw.push({ base: p.base, f: () => { this.ctx.save(); this.ctx.translate(0, -up); p.f(); this.ctx.restore(); } });
  }
  // 다리 위(양 끝 경사 포함)에 선 일꾼·동물을 얼마나 올려 그릴지 (논리 px)
  bridgeLift(i, j) {
    for (const run of this.bridgeRuns || []) {
      const u = run.ax === 'i' ? i : j, w = run.ax === 'i' ? j : i;
      if (Math.floor(w) !== run.w || u < run.u0 - BRIDGE_RAMP || u > run.u0 + run.n + BRIDGE_RAMP) continue;
      if (u < run.u0) return this.bridgeOpen(run, run.u0 - 1) ? BRIDGE_DH + (run.h0 || 0) : (BRIDGE_DH * (u - run.u0 + BRIDGE_RAMP)) / BRIDGE_RAMP;
      if (u > run.u0 + run.n) return this.bridgeOpen(run, run.u0 + run.n) ? BRIDGE_DH + (run.h1 || 0) : (BRIDGE_DH * (run.u0 + run.n + BRIDGE_RAMP - u)) / BRIDGE_RAMP;
      return BRIDGE_DH + bridgeRise(run, u - run.u0);
    }
    return -this.iceDip(i, j); // 다리가 아니면: 겨울 얼음 위는 한 단 아래
  }
  // 다리를 놓을 방향: 옆 칸에 이어 놓던 다리가 있으면 그 축, 아니면 물길이 흐르는 방향과 직각으로 (물이 j 로 이어지면 i 로 건넘). 호수도 물로 셈
  bridgeAxis(i, j) {
    if (/:i$/.test(BRIDGES[`${i - 1},${j}`] || BRIDGES[`${i + 1},${j}`] || '')) return 'i';
    if (/:j$/.test(BRIDGES[`${i},${j - 1}`] || BRIDGES[`${i},${j + 1}`] || '')) return 'j';
    const wet = (a, c) => (this.groundAt(a, c) === 'water' || isLake(a, c) ? 1 : 0);
    return wet(i, j - 1) + wet(i, j + 1) > wet(i - 1, j) + wet(i + 1, j) ? 'i' : wet(i - 1, j) + wet(i + 1, j) > wet(i, j - 1) + wet(i, j + 1) ? 'j' : 'i';
  }
  removeFee(cost) { return Math.round((cost || 0) * (this.state?.paintCost?.remove ?? 0.5)); }
  bridgeProblem(i, j, brush) {
    const cur = BRIDGES[`${i},${j}`];
    if (brush === 'bridge-erase') return cur ? '' : '지울 다리가 없어요';
    if (this.groundAt(i, j) !== 'water' && !isLake(i, j) && !(isLakeOpen() && inCliffStream(i, j))) return '다리는 물길·호수 위에만 놓아요'; // 🏞️ 능선 위 물길에도 (언덕 건너편으로 건너는 길)
    if ((this.state?.decor || []).some((d) => d.i === i && d.j === j)) return '디딤돌이 있는 칸이에요';
    return '';
  }

  drawFenceSeg(s) {
    const ctx = this.ctx, A = (s.kind && (this.season === 'winter' && mossAt(s.a.i, s.a.j) ? this.greenArts('fence', s.kind) : this.fenceArts?.[s.kind])) || this.fenceArt;
    if (!A) return;
    if (A.kit) { // 꾸미기 울타리: 기둥 / 벽 / 문짝
      const K = A.kit, sc = K.s, r = A.r;
      ctx.save();
      if (s.post) {
        const P = K.post;
        if (A.post) { ctx.translate(iso.x(s.a.i, s.a.j), iso.y(s.a.i, s.a.j) - (s.up || 0)); ctx.scale(sc / r, sc / r); ctx.drawImage(A.post, -P.ax * r, -P.ay * r); }
      } else {
        const g = this.fencePiece(s), img = s.gate ? A.gate : A[g.img];
        if (img) {
          const P = g.P, kx = (g.R.x - g.L.x) / (P.xr - P.xl), ky = (g.R.y - g.L.y) / (P.xr - P.xl), m = (P.yr - P.yl) / (P.xr - P.xl);
          ctx.transform(kx, ky - m * sc, 0, sc, g.L.x - P.xl * kx, g.L.y - P.xl * (ky - m * sc) - P.yl * sc);
          ctx.scale(1 / r, 1 / r);
          ctx.drawImage(img, 0, 0);
        }
      }
      ctx.restore();
      return;
    }
    const F = s.gate && A.gate ? A.gate : A;
    const part = s.post ? A.post : F.span;
    const dir = s.b && s.b.j > s.a.j ? -1 : 1; // j 방향(왼쪽 아래)은 좌우 반전
    ctx.save();
    ctx.translate(iso.x(s.a.i, s.a.j), iso.y(s.a.i, s.a.j));
    ctx.transform(dir, F.shear, 0, 1, 0, 0);
    ctx.drawImage(part.c, part.x, part.y, part.w, part.h);
    ctx.restore();
  }


  // ---------- 상태/이벤트 ----------
  setState(s) {
    if (s.decorCatalog) {
      FOOT = Object.fromEntries(s.decorCatalog.filter((d) => d.foot).map((d) => [d.id, d.foot]));
      // 반려동물 집 → 그 집에 사는 동물 (꾸미기 목록의 pet)
      this.petOf = Object.fromEntries(s.decorCatalog.filter((d) => d.pet && PETS[d.pet]).map((d) => [d.id, d.pet]));
    }
    labStage = s.upgrades?.find?.((u) => u.id === 'seedLab')?.level || 0;
    const prev = this.state;
    this.state = s;
    this.applyFrontier(s.frontierOpen || []); // 🗺️ 열린 개척지만큼 맵을 넓힘
    for (const n of Object.keys(BLD)) BLD_TIER[n] = tierOf(n, this.bldLevel(n, s));
    for (const [n, b] of Object.entries(s.buildings || {})) {
      if (!BLD[n]) continue;
      const sh = growShift(n, !!b.flip); // 저장 자리(1단계 집터) → 지금 단계의 실제 자리
      Object.assign(BLD[n], { i: b.i + sh.di, j: b.j + sh.dj, flip: !!b.flip, built: true }, sizeOf(n, b.flip));
    }
    // 아직 안 지은 건물(창고·마을회관)은 맵 밖으로 치워 둠 → 그리기·충돌·선택에서 모두 빠짐
    for (const n of Object.keys(BLD)) if (!s.buildings?.[n]) Object.assign(BLD[n], { i: -999, j: -999, built: false });
    // 🪵 꾸미기 울타리가 바뀌면 울타리 다시 짬
    if (s.fences && !this.ghost?.group && JSON.stringify(s.fences) !== JSON.stringify(FENCES)) { FENCES = { ...s.fences }; this.fence = this.buildFence(); } // 🔲 묶음을 든 동안은 든 울타리를 숨긴 채로
    if (s.bridges && JSON.stringify(s.bridges) !== JSON.stringify(BRIDGES)) this.bridgesChanged(s.bridges);
    if (JSON.stringify(s.rails || {}) !== JSON.stringify(RAILS)) this.railsChanged(s.rails);
    if (s.fields && JSON.stringify(s.fields) !== JSON.stringify(FIELDS)) {
      if (FIELDS.length !== s.fields.length || s.fields.some((f, k) => f.i !== FIELDS[k].i || f.j !== FIELDS[k].j)) this.mSpot = null; // 밭이 옮겨지면 🛒 마차 자리도 다시 고름
      FIELDS.splice(0, FIELDS.length, ...s.fields.map((f) => ({ i: f.i, j: f.j })));
      this.fence = this.buildFence();
    }
    // 새로 놓인 장식은 반짝
    if (prev?.decor) {
      const old = new Set(prev.decor.map((d) => d.uid));
      for (const d of s.decor || []) {
        if (old.has(d.uid)) continue;
        const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
        for (let k = 0; k < 10; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 22, life: 0.8, d: k * 0.05 });
      }
    }
    if (this.ready && this.groundKey !== this.groundStateKey()) this.buildGround();
    if (!prev) return;
    // 닭장이 비료를 낳으면 닭장 위에 +🧪
    if ((s.coopEggs || 0) > (prev.coopEggs || 0)) {
      const coops = (s.decor || []).filter((d) => d.id === 'chicken-coop');
      const d = coops[Math.floor(Math.random() * coops.length)];
      if (d) this.float(`🥚 +🧪${s.coopEggs - prev.coopEggs}`, iso.x(d.i + 0.5, d.j + 0.5), iso.y(d.i + 0.5, d.j + 0.5) - 34, '#d8f5c8');
    }
    // 소 목장이 우유를 팔면 목장 위에 +🪙
    if ((s.cowMilk || 0) > (prev.cowMilk || 0)) {
      const pens = (s.decor || []).filter((d) => d.id === 'cow-pen');
      const d = pens[Math.floor(Math.random() * pens.length)];
      const n = s.cowMilk - prev.cowMilk, kept = (s.cowStored || 0) - (prev.cowStored || 0);
      if (d) this.float(kept > 0 ? `🥛 +${kept} 📦` : `🥛 +${n * (s.cowCoins || 0)}🪙`, iso.x(d.i + 1, d.j + 1), iso.y(d.i + 1, d.j + 1) - 40, '#fff3c0');
    }
    // 공방(잼·치즈·빵)이 물건을 팔면 공방 위에 +🪙
    for (const [wid, c] of Object.entries(s.crafted || {})) {
      if (c.made <= (prev.crafted?.[wid]?.made || 0)) continue;
      const shops = (s.decor || []).filter((d) => d.id === wid);
      const d = shops[Math.floor(Math.random() * shops.length)];
      if (d) this.float(`${CRAFT_EMOJI[wid] || '✨'} +${c.last}🪙`, iso.x(d.i + 1, d.j + 1), iso.y(d.i + 1, d.j + 1) - 56, '#ffd0d8');
    }
    // 창고에 쌓였으면 수확물이 창고로 날아감 (아니면 판매대로)
    const total = (x) => Object.values(x?.stock || {}).reduce((a, b) => a + b, 0);
    const stored = total(s) > total(prev);
    // 일꾼이 맡아서 걸어간 칸은 이미 그 일꾼이 와 있으니 다른 사람을 또 보내지 않음
    const crewDid = new Set((prev.jobs || []).map((j) => j.plot));
    const seen = (this.hvSeen ||= []);
    s.plots.forEach((p, n) => {
      const q = prev.plots[n];
      if (!q) return;
      const hvUp = (p.hv | 0) > (seen[n] ?? (q.hv | 0)), cid = q.crop || (hvUp ? p.last || p.crop : null); // 이전 상태에 없던 작물(심고 바로 거둠)이면 그 칸의 원래 작물
      const crop = cid && s.crops.find((c) => c.id === cid);
      // 🧺 거둔 횟수(hv)가 처음 보는 값으로 늘었으면 수확 — 거두자마자 다시 심고 물비료로 다 자라 같은 모습이어도 (늦게 온 예전 상태로 두 번 뜨지 않게 본 최댓값을 기억)
      const hv = p.hv | 0, harvested = crop && hvUp;
      seen[n] = Math.max(seen[n] ?? 0, hv, q.hv | 0);
      if (harvested) this.harvestFx(n, crop, !crewDid.has(n), stored);
      else if (p.crop && !q.crop) this.plantFx(n, !crewDid.has(n));
      else if (crop && p.crop === q.crop && p.progress - q.progress > crop.grow * 0.3) this.fertFx(n);
    });
  }

  // 🌱 빈 밭 알려 주기: 화면을 그 칸들로 옮기고 몇 초 동안 칸 테두리가 반짝임
  pingPlots(list) {
    if (!list.length) return;
    this.plotPing = { list: list.slice(), at: this.t };
    const ps = list.map((n) => this.plotCenter(n)), c = ps.reduce((a, p) => ({ x: a.x + p.x / ps.length, y: a.y + p.y / ps.length }), { x: 0, y: 0 });
    const near = ps.reduce((b, p) => (Math.hypot(p.x - c.x, p.y - c.y) < Math.hypot(b.x - c.x, b.y - c.y) ? p : b), ps[0]); // 칸이 흩어져 있으면 가운데에 가장 가까운 칸으로
    this.focusPoint(near.x, near.y, Math.max(this.cam.z, 1.4));
  }
  // 🧰 농기구를 쓴 밭: 칸마다 그림(src)이 차례로 톡 튀어나왔다 떠오르며 사라짐
  fieldPop(ks, src) {
    if (this.edit || !this.state) return;
    this.popImg(src);
    this.fieldPops = [...(this.fieldPops || []).filter((o) => !ks.includes(o.k)), ...ks.map((k) => ({ k, src, t0: this.t }))];
  }
  popImg(src) { // 벡터 그림을 매번 다시 그리지 않게 한 번 판에 옮겨 둠
    const M = (this.popImgs ||= {});
    if (!(src in M)) { M[src] = null; loadImage(src).then((im) => { const c = document.createElement('canvas'), k = 96 / Math.max(im.width, im.height); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); M[src] = c; }, () => {}); }
    return M[src];
  }
  popParts(draw) {
    if (!this.fieldPops?.length) return;
    this.fieldPops = this.fieldPops.filter((o) => !this.edit && FIELDS[o.k] && this.t - o.t0 < 2);
    for (const o of this.fieldPops) {
      const im = this.popImg(o.src);
      if (im) for (let m = 0; m < FP; m++) {
        const n = o.k * FP + m, a = (this.t - o.t0 - m * 0.035) / 1.2;
        if (a <= 0 || a >= 1 || !this.state?.plots[n]) continue;
        const p = this.plotCenter(n), z = (a < 0.25 ? 1.25 * Math.sin((a / 0.25) * Math.PI * 0.5) : 1 + 0.25 * Math.max(0, 1 - (a - 0.25) * 6)) * 7.5;
        draw.push({ base: 1e9 + p.y, f: () => { const c = this.ctx, k = z / Math.max(im.width, im.height); c.save(); c.globalAlpha = Math.min(1, (1 - a) * 2.4); c.drawImage(im, p.x - (im.width * k) / 2, p.y - 6 - a * 9 - (im.height * k) / 2, im.width * k, im.height * k); c.restore(); } });
      }
    }
  }
  // 🪧 밭에 꽂아 둔 푯말 (특등급·물비료·알아서 심기·파종 멈춤): 뒤쪽 울타리를 따라 종류마다 제자리. 꽂으면 위에서 툭, 뽑으면 쑥 빠져 올라감.
  // fieldSigns: 밭마다 [{ id, slot, img, rest }] · signHold: 손에 든 푯말 — 마우스를 올린 밭에 꽂힐 자리를 흐리게, 이미 꽂혔으면 흔들어 보임
  signParts(draw, inView) {
    const M = (this.signSt ||= new Map()), first = !this.signReady && this.fieldSigns, seen = new Set(), H = this.edit ? null : this.signHold;
    if (!this.fieldSigns) return;
    this.signReady = true;
    this.fieldSigns.forEach((list, k) => list.forEach((o) => {
      const key = `${k}:${o.id}`, m = M.get(key); seen.add(key);
      if (!m || m.out != null) M.set(key, { k, o, t0: first ? -9 : this.t + k * 0.06 }); else m.o = o;
    }));
    for (const [key, m] of M) if (!seen.has(key)) { if (m.out == null) m.out = this.t + m.k * 0.06; else if (this.t - m.out > 0.55) M.delete(key); }
    const at = (k, slot) => { const f = FIELDS[k], i = f.i + 0.72 + slot * 0.92, j = f.j + 0.14; return { x: iso.x(i, j), y: iso.y(i, j) }; };
    for (const m of M.values()) {
      if (!FIELDS[m.k] || (this.edit && this.ghost?.field === m.k)) continue;
      const p = at(m.k, m.o.slot), im = this.popImg(m.o.img), hot = H?.id === m.o.id && !this.oneCell && (this.plantAll || this.plantField === m.k) && m.out == null;
      if (!inView(p.x, p.y)) continue;
      const u = (this.t - m.t0) / 0.26, v = m.out == null ? 0 : Math.max(0, (this.t - m.out) / 0.5);
      if (u < 0) continue;
      if (u >= 1 && !m.hit) { m.hit = true; if (m.t0 > 0) for (let n = 0; n < 6; n++) this.particles.push({ k: 'spark', x: p.x + (Math.random() - 0.5) * 9, y: p.y - Math.random() * 3, life: 0.5, d: 0 }); }
      const land = this.t - m.t0 - 0.26, wob = land > 0 && land < 0.6 ? Math.sin(land * 26) * 0.2 * (1 - land / 0.6) : 0;
      const up = u < 1 ? 20 * (1 - u * u) : v ? (v < 0.3 ? Math.sin(v * 60) * 0.6 : ((v - 0.3) / 0.7) ** 2 * 22) : 0;
      draw.push({ base: v || u < 1 ? 1e9 : p.y + 0.4, f: () => this.drawStake(p.x, p.y - up, im, { ang: wob + (v ? Math.sin(v * 24) * 0.12 : hot ? Math.sin(this.t * 9) * 0.09 : 0), a: v ? Math.min(1, (1 - v) * 2.2) : 1, rest: !!m.o.rest, glow: hot }) });
    }
    if (H) FIELDS.forEach((f, k) => { // 아직 안 꽂힌 밭: 꽂힐 자리
      if (this.oneCell || !(this.plantAll || this.plantField === k) || !this.fieldSigns[k] || this.toolMarks?.[k]?.no || this.fieldSigns[k].some((o) => o.id === H.id)) return;
      const p = at(k, H.slot), im = this.popImg(H.img);
      draw.push({ base: 1e9, f: () => this.drawStake(p.x, p.y - 2.5 - Math.sin(this.t * 5) * 1.5, im, { a: 0.62, glow: true }) });
    });
  }
  // 🧰 농기구를 들면 쓸 수 있는 밭마다 그 그림이 통통 튐 = '밭을 하나씩 눌러요'. 아직 한 번도 안 해 봤으면(teachField) 가운데 가까운 밭을 손가락이 콕콕
  targetParts(draw, inView) {
    if (this.edit || !this.toolMarks || !this.toolIcon) return;
    const im = this.popImg(this.toolIcon), v = this.view(), cx = v.x + v.w / 2, cy = v.y + v.h * 0.38, open = [];
    this.toolMarks.forEach((m, k) => {
      const f = FIELDS[k];
      if (!f || m.no || m.on || this.plantAll || this.plantField === k) return;
      const x = iso.x(f.i + FN / 2, f.j + FN / 2), y = iso.y(f.i + FN / 2, f.j + FN / 2);
      if (!inView(x, y)) return;
      open.push({ x, y });
      const u = (this.t * 1.5 + k * 0.17) % 1, up = Math.sin(u * Math.PI) * 5, sq = u < 0.12 || u > 0.9 ? 0.9 : 1;
      draw.push({ base: 1e9 - 1, f: () => {
        const c = this.ctx, q = 13 / Math.max(im?.width || 1, im?.height || 1);
        c.save(); c.translate(x, y - 10);
        const g = c.createRadialGradient(0, -7, 1, 0, -7, 13); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,225,120,0)'); c.fillStyle = g; c.fillRect(-13, -20, 26, 26);
        c.beginPath(); c.ellipse(0, 1.2, 6 - up * 0.4, 2.2 - up * 0.15, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(30,16,4,.3)'; c.fill();
        if (im) { c.scale(2 - sq, sq); c.drawImage(im, -im.width * q / 2, -up - im.height * q, im.width * q, im.height * q); }
        c.restore();
      } });
    });
    if (!this.teachField || this.plantField >= 0 || !open.length) return;
    const far = (o) => Math.hypot(o.x - cx, o.y - cy) + (o.y > v.y + v.h * 0.58 || o.y < v.y + v.h * 0.16 ? v.h : 0); // 위 막대·아래 띠에 가리는 밭은 나중
    const p = open.sort((a, b) => far(a) - far(b))[0], hand = this.popImg('/assets/sprites/hand-point.svg'), w = (this.t * 1.1) % 1, d = w < 0.55 ? 1 - Math.sin((w / 0.55) * Math.PI * 0.5) : (w - 0.55) / 0.45; // 다가와 콕 → 물러남
    if (!hand) return;
    draw.push({ base: 1e9 + 1e6, f: () => {
      const c = this.ctx, q = 19 / hand.height, ring = Math.max(0, (w - 0.5) / 0.5);
      c.save();
      if (ring > 0) { c.beginPath(); c.ellipse(p.x, p.y, 3 + ring * 15, 1.6 + ring * 8, 0, 0, Math.PI * 2); c.strokeStyle = `rgba(255,236,150,${0.95 * (1 - ring)})`; c.lineWidth = 1.6; c.stroke(); }
      c.drawImage(hand, p.x - hand.width * q * 0.43 + d * 4, p.y - 1 + d * 8, hand.width * q, hand.height * q); c.restore();
    } });
  }
  drawStake(x, y, im, { ang = 0, a = 1, rest = false, glow = false } = {}) {
    const c = this.ctx, w = 4.7, h = 8.6, top = -15.2;
    c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha *= a; c.lineJoin = 'round';
    if (glow) { c.beginPath(); c.roundRect(-w - 1, top - 1, w * 2 + 2, h + 2, 2.2); c.fillStyle = 'rgba(255,226,120,.85)'; c.fill(); }
    c.lineWidth = 0.45; c.strokeStyle = '#4a2a10';
    c.beginPath(); c.moveTo(-0.85, top + h - 1); c.lineTo(0.85, top + h - 1); c.lineTo(0.85, -0.8); c.lineTo(0, 0.5); c.lineTo(-0.85, -0.8); c.closePath(); c.fillStyle = '#7a4c24'; c.fill(); c.stroke(); // 말뚝
    c.beginPath(); c.roundRect(-w, top, w * 2, h, 1.4); c.fillStyle = rest ? '#b9a88f' : '#d99f5e'; c.fill(); c.stroke();
    c.beginPath(); c.roundRect(-w + 0.8, top + 0.8, w * 2 - 1.6, h - 1.6, 0.9); c.fillStyle = rest ? '#d8cfbf' : '#fff1cf'; c.fill(); // 종이 붙인 판
    if (im) { const k = 6.4 / Math.max(im.width, im.height); if (rest) c.globalAlpha *= 0.5; c.drawImage(im, -im.width * k / 2, top + h / 2 - im.height * k / 2, im.width * k, im.height * k); }
    c.restore();
  }
  // 밭 k 의 화면 자리 { x, y, r } (브라우저 좌표 · r 은 가로 반지름)
  fieldSpot(k) {
    const f = FIELDS[k], b = this.cv.getBoundingClientRect(), v = this.view(), q = b.width / v.w;
    if (!f) return null;
    return { x: b.left + (iso.x(f.i + FN / 2, f.j + FN / 2) - v.x) * q, y: b.top + (iso.y(f.i + FN / 2, f.j + FN / 2) - v.y) * q, r: (iso.x(f.i + FN, f.j) - iso.x(f.i, f.j + FN)) / 2 * q };
  }
  drawPlotPing() {
    const P = this.plotPing;
    if (!P) return;
    const age = this.t - P.at;
    if (age > 6 || !this.state) { this.plotPing = null; return; }
    const ctx = this.ctx, a = Math.min(1, (6 - age) / 1.2) * (0.55 + 0.45 * Math.sin(age * 6));
    ctx.save(); ctx.lineJoin = 'round';
    for (const n of P.list) {
      if (this.state.plots[n]?.crop) continue; // 그새 심었으면 끔
      const { i, j } = plotIJ(n), q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a2, b2]) => [iso.x(a2, b2), this.gy(a2, b2)]);
      ctx.beginPath(); q.forEach(([x, y], k) => ctx[k ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
      ctx.fillStyle = `rgba(255,236,150,${0.22 * a})`; ctx.fill();
      ctx.strokeStyle = `rgba(255,214,90,${a})`; ctx.lineWidth = 2.2 / Math.max(0.6, this.cam.z) + 0.6; ctx.stroke();
    }
    ctx.restore();
  }
  plotCenter(n) {
    const { i, j } = plotIJ(n);
    return { x: iso.x(i + 0.5, j + 0.5), y: iso.y(i + 0.5, j + 0.5) };
  }

  usage(gain, session) {
    const drops = Math.min(50, Math.ceil(gain.water * 2));
    for (let n = 0; n < drops; n++) {
      const c = this.plotCenter(Math.floor(Math.random() * FP * FIELDS.length));
      const gx = c.x + (Math.random() - 0.5) * 24, gy = c.y + (Math.random() - 0.5) * 10;
      this.particles.push({ k: 'rain', x: gx - 20, y: gy - 80 - Math.random() * 60, gx, gy, life: 3 });
    }
    for (let n = 0; n < Math.min(18, Math.ceil(gain.sun / 2)); n++) {
      const c = this.plotCenter(Math.floor(Math.random() * FP * FIELDS.length));
      this.particles.push({ k: 'spark', x: c.x + (Math.random() - 0.5) * 24, y: c.y - Math.random() * 14, life: 0.7 + Math.random() * 0.7, d: Math.random() * 0.8 });
    }
    const sc = this.state?.decor?.find((d) => d.id === 'scarecrow') || { i: FIELDS[0].i, j: FIELDS[0].j - 1 };
    this.float(`+☀️${gain.sun.toFixed(0)}  +💧${gain.water.toFixed(0)}`, iso.x(sc.i + 0.5, sc.j + 0.5), iso.y(sc.i + 0.5, sc.j + 0.5) - 30, '#fff6b0');
    // 그 세션의 일꾼이 신나서 한마디
    const w = session && this.crew.get(session);
    if (this.t - this.lastSay > 8 && Math.random() < 0.4) this.say(pick(SAYINGS.usage), w);
  }

  // Claude 작업 효과: 그 세션 일꾼 머리 위 (없으면 허수아비 위)
  // 커밋 폭죽 · 푸시 큰 폭죽 · 테스트 통과 반짝임 · 실패 먹구름
  work(w) {
    const who = w.session && this.crew.get(w.session);
    const sc = this.state?.decor?.find((d) => d.id === 'scarecrow') || { i: FIELDS[0].i, j: FIELDS[0].j - 1 };
    const at = () => (who && this.crew.has(who.key) ? { x: iso.x(who.i, who.j), y: iso.y(who.i, who.j) } : { x: iso.x(sc.i + 0.5, sc.j + 0.5), y: iso.y(sc.i + 0.5, sc.j + 0.5) });
    const { x, y } = at();
    const COLORS = ['#ff5d7a', '#ffd84a', '#6fd3ff', '#9cff7a', '#d38cff', '#ffa94a'];
    if (w.kind === 'commit' || w.kind === 'push') {
      const n = w.kind === 'push' ? 4 : 2;
      for (let k = 0; k < n; k++) {
        const c = COLORS[Math.floor(Math.random() * COLORS.length)];
        this.particles.push({ k: 'rocket', x: x + (k - (n - 1) / 2) * 9 + (Math.random() - 0.5) * 4, y: y - 14, ty: y - 46 - Math.random() * 16 - (w.kind === 'push' ? 8 : 0),
          c, big: w.kind === 'push', life: 9, d: k * 0.35 });
      }
    } else if (w.kind === 'test-pass') {
      for (let k = 0; k < 16; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 20, y: y - 6 - Math.random() * 20, life: 0.8, d: k * 0.06 });
      this.particles.push({ k: 'check', x, y: y - 26, life: 1.8, max: 1.8 });
    } else if (w.kind === 'test-fail') {
      this.particles.push({ k: 'cloud', at, life: 5, max: 5 });
    }
    if (w.reward?.gain) this.float(`${w.reward.icon} ${w.reward.gain}`, x, y - 30, w.kind === 'test-fail' ? '#cfe6ff' : '#fff6b0');
    if (SAYINGS[w.kind]) this.say(pick(SAYINGS[w.kind]), who || undefined);
  }

  // 밭 일: 밖에 있는 일꾼 중 가장 가까운 사람이 감. 아무도 없으면 집에서 한 명 잠깐 나옴
  // 밭 칸 n 을 돌보러 설 자리: 문으로 들어가 그 칸 위, 작물 바로 앞쪽
  // 🐄🐔 목장·닭장을 돌볼 때 설 자리: 앞(정면) → 옆 → 뒤 순으로 둘레에서 장식이 없는 칸 (모두 막혔으면 앞 칸)
  penStand(uid, w) {
    const d = this.state?.decor?.find((x) => x.uid === uid);
    if (!d) return null;
    const n = footOf(d.id), mid = Math.floor(n / 2);
    const tries = [[d.i + mid, d.j + n], [d.i + n, d.j + mid], [d.i - 1, d.j + mid], [d.i + mid, d.j - 1]];
    const free = ([i, j]) => !(this.state.decor || []).some((o) => { const m = footOf(o.id); return i >= o.i && i < o.i + m && j >= o.j && j < o.j + m; });
    const [i, j] = tries.find(free) || tries[0];
    return { i: i + 0.5, j: j + 0.5 };
  }
  plotStand(n) {
    const { i, j } = plotIJ(n);
    return { i: i + 0.5, j: j + 0.8 };
  }
  sendFarmer(n) {
    const tgt = this.plotStand(n);
    if (!this.workersOut().length) { this.manualUntil = this.t + 15; this.syncCrew(); }
    const w = this.workersOut().filter((o) => !(o.angler && this.t < o.angler.until)).sort((a, b) => Math.hypot(a.i - tgt.i, a.j - tgt.j) - Math.hypot(b.i - tgt.i, b.j - tgt.j))[0]; // 🎣 낚시 중인 일꾼은 1분을 마저 채움
    if (!w) return;
    if (w.key === 'me') this.manualUntil = this.t + 15;
    w.queue = [tgt];
    w.tgt = null;
    w.wait = 0;
  }
  workersOut() {
    return [...this.crew.values()].filter((w) => !w.goingHome && !w.guest);
  }
  // 서버가 알려 준 일하는 세션 수에 맞춰 일꾼을 내보내고 들여보냄
  syncCrew() {
    const ws = this.state?.workers || [];
    const want = new Map(ws.map((w) => [w.id, w.project]));
    const browsing = new Set(ws.filter((w) => w.browser).map((w) => w.id));
    const aiOf = new Map(ws.map((w) => [w.id, w.ai || 'claude']));
    const labelOf = new Map(ws.map((w) => [w.id, w.label || ''])); // 세션 이름 (같은 폴더 세션끼리 구분)
    const restOf = new Map(ws.map((w) => [w.id, w.rest ? 'rest' : w.snack ? 'snack' : ''])); // 일 마치고 쉼 · 새참
    const leaveOf = new Map(ws.map((w) => [w.id, w.rest && w.leaveIn != null ? Date.now() + w.leaveIn : 0])); // 퇴근할 시각 (이 컴퓨터 시계)
    if (!want.size && this.t < this.manualUntil) want.set('me', null);
    let k = 0;
    for (const [key, project] of want) {
      let w = this.crew.get(key);
      if (!w) {
        const d = door();
        // 모자: 지금 밖에 있는 일꾼이 안 쓰는 색 중 첫 번째 · 8색이 다 쓰이면 가장 적게 쓰인 색 (일꾼 수 한도 없음)
        const used = Array(WORKER_HATS).fill(0);
        for (const x of this.crew.values()) if (!x.guest && x.hat < WORKER_HATS) used[x.hat]++;
        const hat = used.indexOf(Math.min(...used));
        w = { key, hat, i: d.i, j: d.j + 0.2, tgt: null, queue: [], dir: 'down', frame: 0, wait: 0.8 + k * 0.6, anim: Math.random(), goingHome: false, bubble: null, tag: null };
        this.crew.set(key, w);
      }
      w.project = project;
      w.browser = browsing.has(key);
      w.label = labelOf.get(key) || '';
      w.ai = aiOf.get(key) || 'claude'; // 'codex' 면 Codex 농부 그림 (codex-*)
      // 쉬기 시작하면 한마디 하고 쉴 곳(벤치·해먹·모닥불…)으로. 다시 일하면 쉬던 자리에서 일어나 밭으로 (서버가 일을 줌)
      const r = restOf.get(key) || '';
      const fishing = w.angler && this.t < w.angler.until; // 🎣 낚시하러 불려 간 일꾼은 쉬기·일하기가 바뀌어도 하던 낚시를 마저 함
      if (r && r !== w.rest && !w.goingHome && !fishing) { w.wait = Math.min(w.wait, 0.3); if (this.t - this.lastSay > 4) this.say(pick(SAYINGS[r]), w); }
      if (!r && w.rest && !fishing) { w.seat = null; w.seatGoal = null; w.spotKey = null; w.face = null; w.wait = Math.min(w.wait, 0.3); w.tgt = null; w.path = []; }
      w.rest = r;
      w.leaveAt = leaveOf.get(key) || 0;
      if (w.goingHome) { w.goingHome = false; w.queue = []; w.tgt = null; w.wait = 0.5; }
      k++;
    }
    for (const w of this.crew.values()) {
      if (w.guest || want.has(w.key) || w.goingHome) continue;
      // 세션 일꾼은 한마디 하고 잠깐 섰다가 집으로
      if (w.key !== 'me') this.say(pick(this.daylight().night > 0.5 ? SAYINGS.homeNight : SAYINGS.home), w);
      w.goingHome = true; w.queue = []; w.tgt = null; w.path = []; w.spotKey = null; w.face = null; w.frame = 0; w.wait = w.key !== 'me' ? 1.2 : 0; // 잠깐 뒤 goingHome 이 집으로 데려감
    }
    this.syncGuests();
  }
  // 🚶 구경 온 손님: 서버가 알려 준 지금 구경 중인 손님(state.village.guests)마다 한 명씩 판매대 앞 길에서 뿅 나타나
  // 쉬는 일꾼처럼 쉼터(벤치·해먹·모닥불·군밤 기계·낚시터…)를 돌아다니며 앉아 쉬고, 구경 화면을 닫으면 길로 걸어 나가 뿅 사라짐.
  // 일꾼(crew)과 같은 움직임을 쓰되 guest 표시 — 일꾼 수·목록·일·퇴근엔 안 섞임
  syncGuests() {
    const gs = this.edit ? [] : (this.state?.village?.guests || []).slice(0, GUEST_MAX);
    const want = new Map(gs.map((g) => [`guest:${g.key}`, g]));
    for (const [key, g] of want) {
      let w = this.crew.get(key);
      if (!w) {
        const e = guestGate(), used = new Set([...this.crew.values()].filter((x) => x.guest).map((x) => x.hat));
        const hat = [...HATS.keys()].find((n) => n >= WORKER_HATS && !used.has(n)) ?? WORKER_HATS;
        w = { key, guest: true, hat, i: e.i, j: e.j, tgt: null, queue: [], dir: 'down', frame: 0, wait: 1, anim: Math.random(), goingHome: false, bubble: null, tag: null, rest: 'rest', project: '' };
        this.crew.set(key, w);
        this.guestPuff(w);
        setTimeout(() => { if (this.crew.get(key) === w && !w.goingHome) this.say(pick(SAYINGS.guestHello), w); }, 900);
      }
      w.guestName = g.name || '';
      if (w.goingHome) { w.goingHome = false; w.queue = []; w.tgt = null; w.wait = 0.5; }
    }
    for (const w of this.crew.values()) {
      if (!w.guest || want.has(w.key) || w.goingHome) continue;
      this.say(pick(SAYINGS.guestBye), w);
      w.goingHome = true; w.queue = []; w.tgt = null; w.path = []; w.seat = null; w.seatGoal = null; w.spotKey = null; w.face = null; w.frame = 0; w.wait = 1.2;
    }
  }
  guestPuff(w) { const x = iso.x(w.i, w.j), y = this.gy(w.i, w.j) - 6; for (let k = 0; k < 12; k++) this.particles.push({ k: 'dust', x, y, vx: (Math.random() - 0.5) * 36, vy: -Math.random() * 26, life: 0.55 }); }

  harvestFx(n, crop, send = true, stored = false) {
    const c = this.plotCenter(n);
    if (crop.golden) { // 🌟 황금열매: 코인 대신 ☀️·💧·🧪 중 하나 (서버 goldenPops 에 이 밭에서 나온 것)
      const g = (this.state?.goldenPops || []).filter((e) => e.plot === n).at(-1);
      this.float(`🌟 ${{ sun: '☀️', water: '💧', fert: '🧪' }[g?.kind] || ''} +${g ? g.amount.toLocaleString() : ''}`, c.x, c.y - 18, '#fff2a8');
      for (let k = 0; k < 10; k++) this.particles.push({ k: 'dust', x: c.x + (Math.random() - 0.5) * 16, y: c.y - 6, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30, life: 0.8 });
      this.onHarvestSound?.('blueberry', false, 1.1);
      if (send) this.sendFarmer(n);
      return;
    }
    const fp = stored ? sideOf(BARN, 0.55, 0.7) : frontOf(STALL, 0.46), ex = iso.x(fp.i, fp.j), ey = iso.y(fp.i, fp.j) - 14;
    this.particles.push({ k: 'fly', name: `crop-${crop.id}-4`, sx: c.x, sy: c.y, ex, ey, t: 0, dur: stored ? 1.4 : 1.1, life: stored ? 1.4 : 1.1 });
    this.float(stored ? `📦 +1 ${crop.emoji}` : `+${crop.sell}🪙`, c.x, c.y - 18, stored ? '#ffe9c4' : '#ffe066');
    this.onHarvestSound?.(crop.id, stored, stored ? 1.4 : 1.1); // 작물 소리 → 날아가 닿을 때 코인·상자 소리
    if (send) this.sendFarmer(n);
    if (Math.random() < 0.5) this.say(pick(SAYINGS.harvest));
  }

  plantFx(n, send = true) {
    const c = this.plotCenter(n);
    for (let k = 0; k < 10; k++) this.particles.push({ k: 'dust', x: c.x, y: c.y, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 30, life: 0.5 });
    if (send) this.sendFarmer(n);
    if (Math.random() < 0.35) this.say(pick(SAYINGS.plant));
  }

  fertFx(n) {
    const c = this.plotCenter(n);
    for (let k = 0; k < 12; k++) this.particles.push({ k: 'bubble', x: c.x + (Math.random() - 0.5) * 20, y: c.y, vy: -12 - Math.random() * 16, life: 1 });
    this.sendFarmer(n);
    this.say(pick(SAYINGS.fert));
  }

  // ---------- 벌 ----------
  // 벌통마다 벌 네 마리: 보너스를 받는 밭 칸(작물이 있는 곳)으로 날아가 잠깐 머물다 돌아옴. 갈 곳이 없으면 벌통 주위를 맴돎
  drawBees(dt, decor, inView) {
    this.bees ||= new Map();
    const s = this.state, ctx = this.ctx;
    const hives = decor.filter((d) => d.id === 'beehive' && !(this.edit && this.held(d.uid)));
    const live = new Set();
    for (const h of hives) {
      const key = `${h.uid}@${h.i},${h.j}`;
      live.add(key);
      const home = { x: iso.x(h.i + 0.5, h.j + 0.5), y: this.gy(h.i + 0.5, h.j + 0.5) - 10 }; // 🏞️ 언덕 위 벌통이면 그 높이에서
      // 이 벌통의 범위 안 + 작물이 있는 칸
      const range = s?.hiveRange || 3;
      const flowers = (s?.plots || []).map((p, n) => [p, n]).filter(([p, n]) => {
        if (!p.crop) return false;
        const t = plotIJ(n);
        return Math.hypot(h.i - t.i, h.j - t.j) <= range;
      }).map(([, n]) => this.plotCenter(n));
      let swarm = this.bees.get(key);
      if (!swarm) {
        swarm = [0, 1, 2, 3].map((k) => ({ x: home.x, y: home.y, from: { ...home }, to: { ...home }, t: 1, dur: 1, stay: k * 0.7, ph: k * 1.7 }));
        this.bees.set(key, swarm);
      }
      for (const b of swarm) {
        if (b.stay > 0) b.stay -= dt;
        else if (b.t >= 1) {
          // 다음 목적지: 벌통에 있으면 꽃(작물)으로, 꽃에 있으면 벌통으로
          const atHome = Math.hypot(b.x - home.x, b.y - home.y) < 4;
          const f = flowers.length ? flowers[Math.floor(Math.random() * flowers.length)] : null;
          const dest = atHome && f ? { x: f.x + (Math.random() - 0.5) * 10, y: f.y - 4 - Math.random() * 4 } : { x: home.x + (Math.random() - 0.5) * 6, y: home.y + (Math.random() - 0.5) * 4 };
          b.from = { x: b.x, y: b.y }; b.to = dest; b.t = 0;
          b.dur = Math.max(0.6, Math.hypot(dest.x - b.x, dest.y - b.y) / 28);
        } else {
          b.t = Math.min(1, b.t + dt / b.dur);
          const e = b.t < 0.5 ? 2 * b.t * b.t : 1 - (-2 * b.t + 2) ** 2 / 2;
          const arc = Math.sin(b.t * Math.PI) * 8; // 포물선으로 붕
          b.x = b.from.x + (b.to.x - b.from.x) * e;
          b.y = b.from.y + (b.to.y - b.from.y) * e - arc;
          if (b.t >= 1) b.stay = 0.6 + Math.random() * 1.6;
        }
        // 제자리에서도 윙윙 떨림
        const jx = Math.sin(this.t * 13 + b.ph) * 1.2, jy = Math.cos(this.t * 11 + b.ph) * 0.9;
        const x = b.x + jx, y = b.y + jy;
        if (!inView(x, y)) continue;
        ctx.fillStyle = 'rgba(255,255,255,.75)'; // 날개 (팔락)
        const wing = 1 + Math.abs(Math.sin(this.t * 40 + b.ph)) * 0.8;
        ctx.beginPath(); ctx.ellipse(x - 0.5, y - 1.4, 0.9, wing, -0.4, 0, Math.PI * 2); ctx.ellipse(x + 0.6, y - 1.4, 0.9, wing, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5c518';
        ctx.beginPath(); ctx.ellipse(x, y, 1.6, 1.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a2a10';
        ctx.fillRect(x - 0.3, y - 1.05, 0.55, 2.1);
      }
    }
    for (const k of [...this.bees.keys()]) if (!live.has(k)) this.bees.delete(k);
  }

  // ---------- 닭 ----------
  // 닭장(uid)마다 닭 세 마리. 닭장이 사라지거나 옮겨지면 다시 만듦
  updateChickens(dt, decor, night) {
    this.chickens ||= new Map();
    const coops = decor.filter((d) => (d.id === 'chicken-coop' || d.id === 'golden-coop') && !(this.edit && this.held(d.uid)));
    const live = new Set();
    this.decorBlock = decorBlockSet(this.state?.decor, false);
    // 닭이 갈 수 있는 칸: 막힌 칸·밭 안·물이 아니고, 닭장에서 2칸 안
    const free = (i, j) => { const ti = Math.floor(i), tj = Math.floor(j); return !this.blockedTile(ti, tj) && fieldIndexAt(ti, tj) < 0 && this.tileType(ti, tj) !== 'water'; };
    const ok = (d, i, j) => Math.hypot(i - (d.i + 0.5), j - (d.j + 0.5)) < 2.4 && free(i, j);
    // 가는 길(직선)도 장식·밭을 가로지르지 않아야 (반려동물과 같은 0.1칸 간격)
    const clear = (c, i, j) => {
      const n = Math.ceil(Math.hypot(i - c.i, j - c.j) / 0.1);
      for (let k = 1; k <= n; k++) {
        const pi = c.i + (i - c.i) * (k - 1) / n, pj = c.j + (j - c.j) * (k - 1) / n, qi = c.i + (i - c.i) * k / n, qj = c.j + (j - c.j) * k / n;
        if (k < n && !free(qi, qj)) return false;
        if (fenceCut(Math.floor(pi), Math.floor(pj), Math.floor(qi), Math.floor(qj))) return false; // 🪵 울타리를 넘지 않게
      }
      return true;
    };
    // c: 지금 닭 (있으면 그 자리에서 곧장 갈 수 있는 곳만). 못 찾으면 null → 잠깐 더 쉼
    // 곧장 못 가면 장식 사이로 돌아가는 길 (반려동물과 같은 칸 단위 길찾기)
    const pass = (a, c) => free(a + 0.5, c + 0.5);
    const spot = (d, c) => {
      let around = null;
      for (let k = 0; k < 12; k++) {
        const i = d.i + 0.5 + (Math.random() - 0.5) * 4.4, j = d.j + 0.5 + (Math.random() - 0.5) * 4.4;
        if (!ok(d, i, j)) continue;
        if (!c || clear(c, i, j)) return { i, j };
        if (!around) { const p = this.tilePath(c, { i, j }, pass, 10); if (p) around = Scene.leg(p); }
      }
      return c ? around : { i: d.i + 0.5, j: d.j + 1.4 }; // 처음 나올 땐 닭장 앞
    };
    const out = [];
    for (const d of coops) {
      const key = `${d.uid}@${d.i},${d.j}`;
      live.add(key);
      let flock = this.chickens.get(key);
      if (!flock) {
        // 황금 닭장: 황금 닭 한 마리 (병아리 없음)
        const gold = d.id === 'golden-coop';
        flock = (gold ? [0] : [0, 1, 2]).map((k) => ({ ...spot(d), tgt: null, wait: Math.random() * 2, act: 'peck', run: false, dir: k % 2 ? 1 : -1, hue: gold ? 1 : k, gold, ph: Math.random() }));
        this.chickens.set(key, flock);
      }
      for (const c of flock) {
        const PF = this.popFeast;
        if (!c.tgt && PF && this.t - PF.t < 8 && c.feastSeen !== PF.id && Math.hypot(PF.i - c.i, PF.j - c.j) < 10) { // 🍿 팝콘이 쏟아지면 종종걸음으로 가서 쪼아 먹음 (밤엔 졸다 깨서 · 병아리도 엄마를 따라옴)
          c.feastSeen = PF.id;
          const a = Math.random() * Math.PI * 2, to = { i: PF.i + Math.cos(a) * (0.9 + Math.random() * 0.7), j: PF.j + Math.sin(a) * (0.9 + Math.random() * 0.7) };
          const p = free(to.i, to.j) && this.tilePath(c, to, pass, 14);
          if (p) { c.tgt = Scene.leg(p); c.run = night <= 0.6; c.feast = true; c.wait = 0; c.trail = null; c.ateNight = night > 0.6; }
        }
        if (c.eatUntil > this.t && c.act === 'peck' && this.t >= (c.nib || 0)) { this.nibblePop(iso.x(c.i, c.j) + c.dir * 2, iso.y(c.i, c.j), 15); c.nib = this.t + 0.5 + Math.random() * 0.4; } // 쪼는 동안 앞의 팝콘이 한 알씩
        if (night > 0.6 && !c.feast && !(c.eatUntil > this.t)) {
          // 밤: 닭장 앞에 나란히 앉아 졺 (🍿 밤에 팝콘 먹으러 나갔던 닭은 걸어서 돌아와 앉음)
          const bed = { i: d.i + 0.5 + (c.hue - 1) * 0.45, j: d.j + 1.4 + (c.hue % 2) * 0.2 }, bi = bed.i - c.i, bj = bed.j - c.j, bd = Math.hypot(bi, bj);
          if (c.ateNight && bd > 0.08) { const st = Math.min(bd, 0.9 * dt); c.i += (bi / bd) * st; c.j += (bj / bd) * st; c.tgt = bed; c.run = false; /* 걷는 그림 (tgt 가 있으면 걸음) */ if (Math.abs(bi - bj) > 0.05) c.dir = bi - bj > 0 ? 1 : -1; }
          else { c.ateNight = false; Object.assign(c, { ...bed, tgt: null, act: 'sleep', wait: 1 + c.hue * 0.4 }); c.trail = null; }
        } else if (c.wait > 0) {
          c.wait -= dt;
        } else if (!c.tgt) {
          c.tgt = spot(d, c); c.run = Math.random() < 0.2; // 가끔 날개를 퍼덕이며 종종 뜀
          if (!c.tgt) { c.act = 'peck'; c.wait = 1 + Math.random() * 2; } // 곧장 갈 곳이 없으면 그 자리에서 조금 더 쪼다가 다시
        } else {
          const di = c.tgt.i - c.i, dj = c.tgt.j - c.j, dist = Math.hypot(di, dj), step = (c.run ? 2.2 : 0.9) * dt;
          if (Math.abs(iso.x(c.tgt.i, c.tgt.j) - iso.x(c.i, c.j)) > 0.5) c.dir = iso.x(c.tgt.i, c.tgt.j) > iso.x(c.i, c.j) ? 1 : -1;
          if (dist <= step && c.tgt.rest?.length) { c.i = c.tgt.i; c.j = c.tgt.j; c.tgt = Scene.nextLeg(c.tgt); }
          else if (dist <= step) {
            c.i = c.tgt.i; c.j = c.tgt.j; c.tgt = null;
            // 멈추면: 대개 모이 쪼기, 가끔 두리번 / 앉기 / 졸기
            const r = Math.random();
            c.act = c.feast ? 'peck' : r < 0.6 ? 'peck' : r < 0.8 ? 'stand' : r < 0.93 ? 'sit' : 'sleep';
            c.wait = c.feast ? 5 + Math.random() * 4 : c.act === 'sleep' ? 4 + Math.random() * 4 : 1 + Math.random() * 3; if (c.feast) c.eatUntil = this.t + c.wait; c.feast = false; // 🍿 팝콘 앞에선 한참 쪼아 먹음
          } else { c.i += (di / dist) * step; c.j += (dj / dist) * step; }
        }
        // 지나간 자리 (병아리가 이 길을 그대로 따라옴 → 엄마가 돌아간 길로 같이 돌아감)
        const tr = (c.trail ||= [{ i: c.i, j: c.j }]), last = tr[tr.length - 1];
        if (Math.hypot(c.i - last.i, c.j - last.j) > 0.04) { tr.push({ i: c.i, j: c.j }); if (tr.length > 80) tr.shift(); }
        out.push(c);
      }
      if (d.id === 'chicken-coop') out.push(...this.updateChicks(dt, d, key, flock, night));
    }
    for (const k of [...this.chickens.keys()]) if (!live.has(k)) this.chickens.delete(k);
    for (const k of [...(this.chicks?.keys() || [])]) if (!live.has(k)) this.chicks.delete(k);
    return out;
  }
  // 병아리: 닭장 단계(상점 Lv)에 따라 3~4마리씩 무리지어 엄마 닭이 지나간 자리를 줄지어 따라감.
  // 엄마가 멈추면 둘레에서 쪼고·앉고·만세, 엄마가 졸면 같이 졺. 밤엔 엄마 앞에 모여 잠
  updateChicks(dt, d, key, flock, night) {
    this.chicks ||= new Map();
    const tier = decorTier(d);
    let brood = this.chicks.get(key);
    if (!brood || brood.tier !== tier) {
      brood = { tier, list: [] };
      for (const [mom, kinds] of BROODS[tier] || []) {
        const m = flock[mom];
        kinds.forEach((kind, k) => brood.list.push({
          chick: true, mom, k, kind, i: m.i, j: m.j, dir: m.dir, ph: Math.random(),
          side: (k % 2 ? 1 : -1) * (0.1 + Math.random() * 0.12), act: 'stand', wait: Math.random() * 2, moving: false, fast: false,
        }));
      }
      this.chicks.set(key, brood);
    }
    // 엄마가 지나간 길에서 gap 만큼 뒤의 점 (+ 옆으로 조금 비켜서 겹치지 않게)
    const behind = (m, gap, side) => {
      const tr = m.trail || [];
      let pi = m.i, pj = m.j, left = gap, di = 0, dj = 0;
      for (let n = tr.length - 1; n >= 0 && left > 0; n--) {
        const q = tr[n], l = Math.hypot(pi - q.i, pj - q.j);
        if (l < 1e-6) continue;
        di = (pi - q.i) / l; dj = (pj - q.j) / l;
        if (l >= left) { pi -= di * left; pj -= dj * left; left = 0; break; }
        pi = q.i; pj = q.j; left -= l;
      }
      return { i: pi - dj * side, j: pj + di * side };
    };
    for (const c of brood.list) {
      const m = flock[c.mom];
      if (night > 0.6 && !m.feast && !(m.eatUntil > this.t)) { // 엄마가 팝콘 먹으러 가면 같이 깨서 따라감
        // 밤: 엄마 닭 바로 앞에 옹기종기 모여 잠
        Object.assign(c, { i: m.i + (c.k - 1.5) * 0.17, j: m.j + 0.3 + (c.k % 2) * 0.08, act: 'sleep', moving: false });
        continue;
      }
      const t = behind(m, 0.34 + 0.24 * c.k, c.side), di = t.i - c.i, dj = t.j - c.j, dist = Math.hypot(di, dj);
      if (dist > 0.07) {
        // 멀수록 빨리 (엄마가 뛰면 종종걸음으로 따라잡음)
        const sp = Math.min(3, 0.7 + dist * 3.2), step = Math.min(dist, sp * dt);
        c.i += (di / dist) * step; c.j += (dj / dist) * step;
        if (Math.abs(iso.x(t.i, t.j) - iso.x(c.i, c.j)) > 0.25) c.dir = iso.x(t.i, t.j) > iso.x(c.i, c.j) ? 1 : -1;
        c.moving = true; c.fast = sp > 1.9; c.wait = 0.2 + Math.random() * 0.6;
        continue;
      }
      c.moving = false;
      if (m.act === 'sleep' && !m.tgt) { c.act = 'sleep'; continue; }
      if (c.act === 'sleep') c.act = 'stand';
      if ((c.wait -= dt) > 0) continue;
      // 멈춰 있으면: 대개 모이 쪼기, 가끔 두리번·앉기·만세(날개 퍼덕)
      const r = Math.random();
      c.act = r < 0.5 ? 'peck' : r < 0.72 ? 'stand' : r < 0.87 ? 'sit' : 'cheer';
      c.wait = c.act === 'cheer' ? 0.7 : 0.8 + Math.random() * 2;
      if (Math.random() < 0.3) c.dir = -c.dir;
    }
    return brood.list;
  }
  // ⛲ 여신 조각상: 물병에서 흘러내리는 물빛·대야의 물결·튀는 물방울, 머리 위에서 내려오는 꽃잎
  // (그림 px: 물병 입 (214,182) → 대야 (224,250), 대야 가운데 (238,252) 반지름 30×9)
  // 🎈 열기구: 정류장 발판에 밧줄로 매인 채 둥실거리고, 가끔 버너가 '화르륵' 불꽃을 뿜으면 풍선이 살짝 부풂.
  // BALLOON.period 마다 (또는 정류장을 누르면 바로) 밧줄을 풀고 떠올라 농장 위를 크게 한 바퀴 돌고 내려옴.
  // 하늘에 있을 땐 모든 것 위에 그리고, 땅에 그림자를 떨굼 (높을수록 작고 옅게)
  balloonFlight(d) {
    const B = BALLOON, uid = d.uid || 1, L = this.balloonGo?.[uid];
    if (L != null && this.t - L < B.trip) return this.t - L; // 누른 비행
    if (L != null && this.t - L < B.trip + 20) return -1; // 막 돌아왔으면 잠깐 쉼
    return ((this.t + uid * 37) % B.period) - (B.period - B.trip);
  }
  // 카드에 보일 상태: 나는 중이면 돌아오기까지, 아니면 저절로 떠오르기까지 (초)
  balloonInfo(d) {
    const B = BALLOON, f = this.balloonFlight(d);
    if (f >= 0) return { flying: true, left: Math.ceil(B.trip - f) };
    const L = this.balloonGo?.[d.uid || 1];
    if (L != null && this.t - L < B.trip + 20) return { flying: false, next: Math.ceil(B.trip + 20 - (this.t - L)), rest: true };
    return { flying: false, next: Math.ceil(-f) };
  }
  launchBalloon(d) {
    if (this.balloonFlight(d) >= 0) return false; // 이미 나는 중
    (this.balloonGo ||= {})[d.uid || 1] = this.t;
    return true;
  }
  // 🌳 세계수: 줄기·잎 아무 데나 누르면 카드 뽑기 창
  worldTreeAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e);
    return (this.state?.decor || []).find((d) => {
      if (d.id !== 'world-tree') return false;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      return Math.abs(p.x - x) < 95 && p.y > y - 230 && p.y < y + 8; // 커진 잎까지
    }) || null;
  }
  balloonPortAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e);
    return (this.state?.decor || []).find((d) => {
      if (d.id !== 'balloon-port') return false;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      return Math.abs(p.x - x) < 28 && p.y > y - 58 && p.y < y + 14;
    }) || null;
  }
  // 🎈 비행길: 정류장에서 떠서 가까운 명소(SIGHTS 장식 + 농가) 최대 BALLOON.stops 곳 위를 시계 방향으로 한 바퀴 돌고 돌아옴.
  // 점들을 부드러운 곡선(Catmull-Rom)으로 잇고 길이 기준으로 고르게 나눠 둠. 비행 한 번마다 한 번 계산 (명소가 2곳 미만이면 8자 비행)
  balloonRoute(d, seat, fly) {
    const uid = d.uid || 1, start = this.t - fly, R = (this.balloonRoutes ||= {});
    if (R[uid] && Math.abs(R[uid].start - start) < 2) return R[uid].route; // 같은 비행 (출발 시각으로 구분)
    const pts = [];
    for (const v of this.state?.decor || []) if (SIGHTS[v.id]) { const c = centerOf(v); pts.push([iso.x(c.i, c.j), this.gy(c.i, c.j)]); }
    pts.push([iso.x(HOUSE.i + HOUSE.w / 2, HOUSE.j + HOUSE.d / 2), iso.y(HOUSE.i + HOUSE.w / 2, HOUSE.j + HOUSE.d / 2)]);
    const near = pts.map((p) => [p, Math.hypot(p[0] - seat.x, (p[1] - seat.y) * 2)]).filter(([, dd]) => dd > 30 && dd < 720).sort((a, b) => a[1] - b[1]).slice(0, BALLOON.stops).map(([p]) => p);
    let route = null;
    if (near.length >= 2) {
      const cx = (near.reduce((s, p) => s + p[0], seat.x)) / (near.length + 1), cy = (near.reduce((s, p) => s + p[1], seat.y)) / (near.length + 1);
      const ang = (p) => Math.atan2((p[1] - cy) * 2, p[0] - cx), a0 = ang([seat.x, seat.y]);
      near.sort((p, q) => ((ang(p) - a0 + 4 * Math.PI) % (2 * Math.PI)) - ((ang(q) - a0 + 4 * Math.PI) % (2 * Math.PI)));
      const loop = [[seat.x, seat.y], ...near], n = loop.length, P = (k) => loop[((k % n) + n) % n], samp = [];
      for (let k = 0; k < n; k++) for (let s = 0; s < 24; s++) {
        const t = s / 24, [p0, p1, p2, p3] = [P(k - 1), P(k), P(k + 1), P(k + 2)], t2 = t * t, t3 = t2 * t;
        const f = (i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
        samp.push([f(0), f(1)]);
      }
      samp.push([seat.x, seat.y]);
      const len = [0];
      for (let k = 1; k < samp.length; k++) len.push(len[k - 1] + Math.hypot(samp[k][0] - samp[k - 1][0], samp[k][1] - samp[k - 1][1]));
      route = { samp, len, total: len.at(-1) };
    }
    R[uid] = { start, route };
    return route;
  }
  routeAt(r, v) {
    const L = v * r.total, len = r.len;
    let lo = 0, hi = len.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (len[mid] < L) lo = mid; else hi = mid; }
    const f = (L - len[lo]) / Math.max(1e-6, len[hi] - len[lo]), a = r.samp[lo], b = r.samp[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  // 🦢 백조 보트: 선착장 앞 물 칸(그림 그대로면 오른쪽 아래 +i, 뒤집으면 +j 먼저)에서 쉬다가 이어진 물길·호수를 몇 칸 돌고 가장 짧은 길로 돌아옴.
  // 다리·디딤돌 칸은 안 지나감 · 겨울엔 물이 얼어 선착장에 묶여 있음 · 물 칸이 안 닿으면 보트 없이 선착장만
  swanWet(a, c) { const k = `${a},${c}`; return this.wetAt(a, c) && !BRIDGES[k] && !this.stoneAt?.has(k) && !this.swanBlock?.has(k); }
  swanHome(d) {
    const sides = d.flip ? [[0, 1], [1, 0], [0, -1], [-1, 0]] : [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (const [di, dj] of sides) if (this.swanWet(d.i + di, d.j + dj)) return { a: d.i + di, c: d.j + dj, di, dj };
    return null;
  }
  swanRoute(h) {
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], pts = [];
    let a = h.a, c = h.c, prev = null;
    for (let k = 0, n = 6 + Math.floor(Math.random() * 11); k < n; k++) {
      const opts = D.map(([x, y]) => [a + x, c + y]).filter(([x, y]) => this.swanWet(x, y) && !(prev && prev[0] === x && prev[1] === y));
      const nx = opts.length ? opts[Math.floor(Math.random() * opts.length)] : prev; // 막다른 곳이면 되돌아감
      if (!nx) break;
      prev = [a, c]; [a, c] = nx; pts.push([a + 0.5, c + 0.5]);
    }
    if (!pts.length) return [];
    // 돌아오는 길: 너비 우선으로 가장 짧게 (넓은 호수에서도 너무 멀리 찾지 않게 칸 수 제한)
    const key = (x, y) => `${x},${y}`, from = new Map([[key(a, c), null]]), q = [[a, c]];
    while (q.length && from.size < 3000) {
      const [x, y] = q.shift();
      if (x === h.a && y === h.c) break;
      for (const [dx, dy] of D) { const nx = x + dx, ny = y + dy, k = key(nx, ny); if (!from.has(k) && this.swanWet(nx, ny)) { from.set(k, [x, y]); q.push([nx, ny]); } }
    }
    const back = [];
    for (let s = from.get(key(h.a, h.c)) && [h.a, h.c]; s; s = from.get(key(s[0], s[1]))) back.unshift([s[0] + 0.5, s[1] + 0.5]);
    if (!back.length && (a !== h.a || c !== h.c)) return [...pts, ...pts.slice(0, -1).reverse(), [h.a + 0.5, h.c + 0.5]]; // 못 찾으면 왔던 길로
    return [...pts, ...back.slice(1)];
  }
  swanFx(d, draw) {
    // 물레방아 바퀴가 잠긴 앞 칸은 피함 (바퀴 뒤로 들어가 보이지 않게)
    this.swanBlock = new Set((this.state?.decor || []).filter((x) => x.id === 'waterwheel').flatMap((x) => wheelFront(x).map(([a, c]) => `${a},${c}`)));
    const h = this.swanHome(d);
    const st = (this.swanSt ||= {}), sitter = () => [...this.crew.values()].find((w) => w.seat?.uid === d.uid);
    const getOff = (f, line) => { if (!f) return; f.seat = null; f.wait = 0.3; f.angler = null; if (line) this.say(pick(SAYINGS.swanDone), f); }; // 내려서 다시 쉬거나 일하러
    if (!h) { if (st[d.uid]?.rider) getOff(sitter()); delete st[d.uid]; return; }
    const home = `${h.a},${h.c}`, hi = h.a + 0.5 - h.di * 0.2, hj = h.c + 0.5 - h.dj * 0.2; // 쉴 땐 선착장 쪽으로 붙음
    let b = st[d.uid];
    if (!b || b.home !== home) { if (b?.rider) getOff(sitter()); b = st[d.uid] = { i: hi, j: hj, path: [], until: this.t + 5 + (d.uid % 9), hd: [h.di, h.dj], home, last: this.t, rider: null }; }
    const dt = Math.min(0.1, Math.max(0, this.t - b.last));
    b.last = this.t;
    if (b.rider && sitter()?.key !== b.rider) b.rider = null; // 탄 일꾼이 집에 가는 등으로 사라짐 → 빈 배로 마저 돎
    const route = () => { const r = this.swanRoute(h); r.push([hi, hj]); return r.length >= 2 ? r : []; };
    if (this.season === 'winter') {
      if (b.rider) getOff(sitter());
      b.rider = null; b.path = []; b.i = hi; b.j = hj;
      const f = sitter(); // ❄️ 타러 왔다가 얼어붙은 보트를 보고 잠깐 서성이다 한마디 하고 돌아감
      if (f && this.t - (f.seatT ?? this.t) > 2.5) { this.say(pick(SAYINGS.swanWinter), f); f.seat = null; f.wait = 0.3; f.angler = null; }
    }
    else if (!b.path.length) {
      const f = sitter(); // 선착장에 앉아 기다리던 일꾼: 보트가 대 있으면 올라타 한 바퀴 (그동안 밭일은 안 받음 — 서버가 그대로)
      if (f && !b.rider) { b.path = route(); if (b.path.length) { b.rider = f.key; f.wait = 999; f.angler = { uid: d.uid, until: this.t + 900 }; this.say(pick(SAYINGS.swanBoard), f); } }
      else if (this.t >= b.until) { b.path = route(); if (!b.path.length) b.until = this.t + 30; }
    } else {
      const [ti, tj] = b.path[0], dx = ti - b.i, dy = tj - b.j, L = Math.hypot(dx, dy), v = 0.45 * dt;
      if (L > 0.02) b.hd = [dx / L, dy / L];
      if (L <= v) {
        b.i = ti; b.j = tj; b.path.shift();
        if (!b.path.length) { b.until = this.t + 25 + Math.random() * 35; if (b.rider) { getOff(sitter(), true); b.rider = null; } }
      } else { b.i += (dx / L) * v; b.j += (dy / L) * v; }
    }
    const [di, dj] = b.hd, side = Math.abs(di) > Math.abs(dj);
    const art = ((side ? di : dj) > 0 ? 'swan-boat-front' : 'swan-boat-back') + (this.season === 'winter' ? '-winter' : ''), flip = side; // ❄️ 겨울엔 덮개 씌운 보트
    const x = iso.x(b.i, b.j), y0 = iso.y(b.i, b.j), ph = d.uid % 7;
    const still = this.season === 'winter'; // ❄️ 겨울엔 물길이 얼어 선착장에 묶인 채 꼼짝 않음
    const y = y0 + 5 + (still ? 0 : Math.sin(this.t * 1.7 + ph) * 0.6), tilt = b.rider || still ? 0 : Math.sin(this.t * 1.3 + ph) * 0.03; // 물 높이로 내려 둥실 · 빈 배는 살짝 기우뚱 (탄 일꾼과 어긋나지 않게 탔을 땐 바로)
    b.view = { art, flip, x, y, base: y0 + 0.3, dir: side ? (di > 0 ? 'right' : 'up') : dj > 0 ? 'left' : 'up' }; // 탄 일꾼은 백조 머리 쪽을 봄 (뒷모습 배면 등을 보임)
    if (still) { // ❄️ 얼음에 갇힌 보트: 뒤엔 얼음판, 앞엔 뱃전 밑동을 덮는 얼음 테 (보트 바닥 타원 = 3D 모델 몸통 둘레)
      draw.push({ base: y0 + 0.29, f: () => this.drawSwanIce(x, y, flip, false, b.i, b.j) });
      draw.push({ base: y0 + 0.31, f: () => this.drawSwanIce(x, y, flip, true) });
    }
    draw.push({ base: y0 + 0.3, f: () => { const c = this.ctx; c.save(); c.translate(x, y); c.rotate(tilt); this.drawSprite(art, 0, 0, flip); c.restore(); } });
  }
  // ❄️ 보트 둘레 얼음: 배 좌표(앞 +X·왼쪽 +Y, 단위 = 3D 모델)의 타원을 아이소 화면으로 (앞·뒷모습 모두 같은 모양 · 뒤집으면 좌우 반전)
  drawSwanIce(x, y, flip, front, bi = 0, bj = 0) {
    const c = this.ctx, m = flip ? -1 : 1, K = [1.856, 0.929];
    const P = (X, Y, dy = 0) => [x + m * K[0] * (Y - X), y + dy + K[1] * (X + Y)];
    const jag = (th) => 1 + 0.07 * Math.sin(th * 5 + 1.3) + 0.05 * Math.sin(th * 9 + 0.4) + 0.04 * Math.sin(th * 14); // 깨진 얼음 가장자리
    const ring = (a, b, dy = 0, rough = false) => { for (let k = 0; k <= 72; k++) { const th = (k / 72) * Math.PI * 2, r = rough ? jag(th) : 1, [px, py] = P(a * r * Math.cos(th), b * r * Math.sin(th), dy); k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); };
    c.save(); c.lineJoin = 'round';
    if (!front) {
      c.beginPath(); // 물 칸 안에서만 (둑·땅으로 넘치지 않게)
      for (let a = Math.floor(bi) - 3; a <= Math.floor(bi) + 3; a++) for (let k = Math.floor(bj) - 3; k <= Math.floor(bj) + 3; k++) {
        if (!this.wetAt(a, k)) continue;
        c.moveTo(iso.x(a, k), iso.y(a, k)); c.lineTo(iso.x(a + 1, k), iso.y(a + 1, k)); c.lineTo(iso.x(a + 1, k + 1), iso.y(a + 1, k + 1)); c.lineTo(iso.x(a, k + 1), iso.y(a, k + 1)); c.closePath();
      }
      c.clip();
      c.beginPath(); ring(9.4, 6.8, 0, true); c.fillStyle = '#e9f5fc'; c.fill(); c.strokeStyle = '#5f8fb5'; c.lineWidth = 0.8; c.stroke();
      c.beginPath(); ring(8.2, 5.8, -0.4, true); c.fillStyle = '#f7fcff'; c.fill(); // 안쪽은 더 하얗게 (눈 덮인 얼음)
      c.strokeStyle = '#7fa8c8'; c.lineWidth = 0.45; c.beginPath(); // 금 간 자국: 보트에서 바깥으로
      for (const [th, bend] of [[0.35, 0.18], [1.5, -0.22], [2.45, 0.2], [3.4, -0.15], [4.4, 0.22], [5.5, -0.18]]) {
        const pt = (r, d) => P(r * 9.4 * jag(th) * Math.cos(th + d), r * 6.8 * jag(th) * Math.sin(th + d));
        const [ax, ay] = pt(0.74, 0), [bx, by] = pt(0.86, bend * 0.25), [ex, ey] = pt(0.99, bend * 0.1);
        c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(ex, ey);
      }
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 0.6; c.beginPath(); // 반짝이는 결
      for (const [X, Y, L] of [[-7.4, 2.2, 1.4], [5.6, -4.6, 1.2], [6.8, 3.4, 1.0]]) { const [ax, ay] = P(X, Y), [bx, by] = P(X + L, Y - L * 0.4); c.moveTo(ax, ay); c.lineTo(bx, by); }
      c.stroke();
    } else { // 앞쪽: 몸통 둘레 타원과 그걸 올린 타원 사이 = 뱃전 밑동을 덮는 얼음 테
      c.beginPath(); ring(7.0, 4.7); c.clip();
      c.beginPath(); ring(7.0, 4.7); ring(7.0, 4.7, -2.4); c.fillStyle = '#f2f9fd'; c.fill('evenodd');
      c.beginPath(); ring(7.0, 4.7, -2.4); c.strokeStyle = '#5f8fb5'; c.lineWidth = 0.6; c.stroke(); // 얼음이 뱃전에 닿는 선
    }
    c.restore();
  }

  // 🦢 누른 곳의 백조 보트(그림 픽셀) 또는 선착장 → 그 보트의 화면 자리
  swanAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e);
    for (const d of this.state?.decor || []) {
      if (d.id !== 'swan-dock') continue;
      const v = this.swanSt?.[d.uid]?.view;
      if (v && this.spriteHit(v.art, v.x, v.y, v.flip, p.x, p.y)) return v;
    }
    const d = this.decorHit(e, 'swan-dock'), v = d && this.swanSt?.[d.uid]?.view;
    return v || null;
  }
  // 🦢 보트에 탄 일꾼: 좌석 점(보트 그림 px)에 앉아 가는 쪽을 봄 · 보트 앞쪽 몸통(좌석 아래)을 일꾼 위에 다시 그려 배 안에 앉은 듯이
  swanRidePose(f, d) {
    const b = this.swanSt?.[d.uid], v = b?.view;
    if (!v || b.rider !== f.key) return null;
    const p = SWAN_SEAT[v.art], s = this.sp[v.art], img = this.spriteImgs[`img-tree-${v.art}`];
    if (!p || !s || !img) return null;
    const r = s.w / img.width, m = v.flip ? -1 : 1;
    return { x: v.x + m * (p[0] * r - s.ax), y: v.y + (p[1] * r - s.ay), a: 0, dir: v.dir, base: v.base + 0.001, over: () => this.drawSprite(`${v.art}-over`, v.x, v.y, v.flip), m, lie: null, ride: null };
  }
  balloonFx(d, x, y, draw, night) {
    const B = BALLOON, img = this.spriteImgs['img-tree-balloon'];
    if (!img) return;
    const uid = d.uid || 1, K = 60 / 420, m = d.flip ? -1 : 1, seat = { x: x + m * (B.seat[0] - 210) * K, y: y + (B.seat[1] - 178) * K };
    const fly = this.balloonFlight(d);
    let bx = seat.x, by = seat.y, h, burn, flick = 0; // burn: 불 세기(높이·부풂에 씀, 부드럽게), flick: 불꽃만 떨림
    const pulse = (per, len, off) => { const ph = (this.t + off) % per; return ph < len ? Math.sin((ph / len) * Math.PI) : 0; };
    if (fly >= 0) {
      const u = fly / B.trip, ease = (v) => v * v * (3 - 2 * v);
      const up = Math.min(1, fly / B.rise), down = Math.min(1, (B.trip - fly) / B.rise); // 오르내리기는 비행 길이와 상관없이 같은 시간
      h = B.h * ease(Math.min(up, down)); // 오르기·내리기
      const a = Math.max(0, Math.min(1, (u - 0.1) / 0.8)) * Math.PI * 2, R = B.r * Math.sin(Math.min(1, Math.max(0, (u - 0.06) / 0.88)) * Math.PI);
      const route = this.balloonRoute(d, seat, fly);
      if (route) { // 명소를 차례로 도는 비행길 (뜨고 내릴 땐 천천히, 가운데는 고르게)
        // 처음·끝 e 구간은 고르게 빨라지고 느려지며, 가운데는 같은 빠르기 (이음매에서 위치·속도가 끊기지 않게)
        const e = 0.08, k = 2 * e * (1 - e), v = Math.max(0, Math.min(1, (fly - B.rise * 0.83) / (B.trip - B.rise * 1.67)));
        const sv = v < e ? (v * v) / k : v > 1 - e ? 1 - ((1 - v) * (1 - v)) / k : (v - e / 2) / (1 - e);
        [bx, by] = this.routeAt(route, sv);
      } else {
        bx = seat.x + Math.sin(a) * R * 16 * m + Math.sin(a * 3) * R * 1.5; // 8자에 살짝 굽이
        by = seat.y + Math.sin(a * 2) * R * 8 * 0.55;
      }
      // 떠오를 땐 계속 뿜다가(다 뜬 뒤 몇 초에 걸쳐 천천히 넘어감) 나는 동안은 가끔. 떨림은 불꽃 그림에만 (열기구·화면이 덜그럭거리지 않게)
      const w = Math.max(0, Math.min(1, (fly - B.rise) / (B.rise * 0.5))), ws = w * w * (3 - 2 * w);
      burn = 0.9 * (1 - ws) + pulse(5, 1.6, uid) * ws;
      flick = 0.1 * Math.sin(this.t * 30) * (1 - ws);
    } else {
      h = 1.2 + Math.sin(this.t * 1.3 + uid) * 0.8; // 매인 채 둥실
      burn = pulse(7 + (uid % 3), 1.4, uid * 2.3); // 가끔 화르륵
    }
    const sway = Math.sin(this.t * 0.9 + uid) * 0.04, ground = by, top = by - h - burn * 1.2; // 불을 뿜으면 살짝 떠오름
    (this.balloonAt ||= {})[uid] = { x: bx, y: top - 26, fly: fly >= 0, gx: bx, gy: ground, lift: h / B.h, top, burn, at: this.t }; // 🎥 따라가기: 풍선 가운데쯤 · 바로 아래 땅 · 높이(0~1)
    if (fly >= 0 && h > 3) draw.push({ base: -1e6 + ground, f: () => {
      const ctx = this.ctx, s = Math.max(0.45, 1 - h / (B.h * 1.6));
      ctx.save(); ctx.fillStyle = `rgba(30,40,20,${0.22 * s})`; ctx.beginPath(); ctx.ellipse(bx, ground, 12 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } });
    const base = fly >= 0 && h > 4 ? 1e8 + top : iso.y(d.i + 2, d.j + 2) - 3.9 + 0.01;
    draw.push({ base, f: () => {
      const ctx = this.ctx, inf = burn * 0.035; // 풍선이 부푼 정도
      // 매인 밧줄: 바구니 양옆 → 발판 (날 땐 풀림)
      if (fly < 0) {
        ctx.save(); ctx.strokeStyle = 'rgba(92,60,30,.85)'; ctx.lineWidth = 0.28;
        for (const [sx, gx, gy] of [[-1, -9, 2.5], [1, 9, 2.5]]) {
          const ax = bx + sx * 3.6, ay = top - 2.4, ex = seat.x + gx, ey = seat.y + gy;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + ex) / 2, Math.max(ay, ey) + 1.2, ex, ey); ctx.stroke();
          ctx.fillStyle = '#6b4422'; ctx.fillRect(ex - 0.4, ey - 1.4, 0.8, 1.6); // 말뚝
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(bx, top); ctx.rotate(sway); if (d.flip) ctx.scale(-1, 1);
      const bw = img.width * K, bh = img.height * K;
      ctx.save(); ctx.scale(1 + inf * 0.5, 1 + inf); ctx.drawImage(img, -111 * K, -352 * K, bw, bh); ctx.restore();
      // 버너 불꽃 (바구니 위, 풍선 입구 아래)
      if (burn > 0.05) {
        const fx = 0, fy = (292 - 352) * K, L = 2 + (burn + flick) * 4.5 + Math.sin(this.t * 40) * 0.4 * burn, wd = 1.1 + burn * 0.9;
        const flame = (w, l, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(fx - w * 0.55, fy); ctx.quadraticCurveTo(fx - w, fy - l * 0.45, fx + Math.sin(this.t * 23) * 0.3, fy - l); ctx.quadraticCurveTo(fx + w, fy - l * 0.45, fx + w * 0.55, fy); ctx.closePath(); ctx.fill(); };
        flame(wd, L, `rgba(255,120,30,${Math.min(1, 1.2 * burn)})`); // 바깥 주황
        flame(wd * 0.62, L * 0.72, `rgba(255,205,80,${Math.min(1, 1.2 * burn)})`); // 노랑
        flame(wd * 0.3, L * 0.45, `rgba(255,250,215,${burn})`); // 하얀 속불
        if (night) { ctx.globalCompositeOperation = 'lighter'; const gg = ctx.createRadialGradient(fx, fy - 2, 0, fx, fy - 2, 9); gg.addColorStop(0, `rgba(255,170,70,${0.45 * burn})`); gg.addColorStop(1, 'rgba(255,170,70,0)'); ctx.fillStyle = gg; ctx.fillRect(fx - 9, fy - 11, 18, 18); }
      }
      ctx.restore();
    } });
    // 앞 기둥·깃발 줄을 열기구 위에 다시 (매여 있을 때 — 날 땐 이미 정류장보다 위)
    if (!(fly >= 0 && h > 4)) draw.push({ base: base + 0.001, f: () => {
      const ctx = this.ctx, fr = this.spriteImgs['img-tree-balloon-port-front'];
      if (!fr) return;
      ctx.save(); ctx.translate(x, y); if (d.flip) ctx.scale(-1, 1);
      ctx.drawImage(fr, -210 * K, -178 * K, fr.width * K, fr.height * K);
      ctx.restore();
    } });
  }
  // 🌳 세계수: 잎 사이에서 계절 따라 흩날림 (봄 연둣빛 새잎 · 여름 초록 잎 · 가을 단풍잎 · 겨울 반짝이는 눈송이)과
  // 낮엔 잎 사이로 천천히 떠오르는 빛 알갱이 (밤엔 반딧불이 대신)
  // ⛏️ 발굴지 위에 얹는 것: 진열대의 맞춘 유물(지금 계절) · 구덩이 바닥에 나온 조각(반짝, 누르면 줍기) · Claude 가 일하는 동안 흙이 튐
  digPt(d, x, y, px, py) { const K = DIG.w / DIG.bw, m = d.flip ? -1 : 1; return [x + m * (px - DIG.ax) * K, y + (py - DIG.ay) * K]; }
  relicImg(id) {
    const c = (this.relicImgs ||= {});
    if (!c[id]) { c[id] = new Image(); c[id].src = `/assets/relics/${id}.webp`; }
    return c[id].complete && c[id].naturalWidth ? c[id] : null;
  }
  drawDigFx(d, x, y) {
    const ctx = this.ctx, t = this.t, g = this.state?.dig, K = DIG.w / DIG.bw;
    if (!g) return;
    // 진열대: 지금 계절 유물 중 맞춘 것만 제자리 받침 위에 (k 번째 유물 = k 번째 받침)
    const season = currentSeason(this.state?.season);
    (RELICS[season] || []).forEach((r, k) => {
      if ((g.got?.[r.id] || 0) < RELIC_PIECES) return;
      const img = this.relicImg(r.id), [px, py] = DIG.shelf[k], [sx, sy] = this.digPt(d, x, y, px, py), s = DIG.relic * K;
      if (img) ctx.drawImage(img, sx - s / 2, sy - s * 0.9, s, s);
    });
    this.drawDigPail(d, x, y, g);
    // 일하는 중: 구덩이에서 흙덩이가 포물선으로 튐 (보이지 않는 일꾼이 삽질하는 듯)
    if (g.digging) {
      const [hx, hy] = this.digPt(d, x, y, ...DIG.hole);
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.7 + k / 3) % 1, dir = ((k * 7) % 3) - 1;
        if (ph > 0.6) continue;
        const u = ph / 0.6, px = hx + dir * 6 * u, py = hy - 9 * Math.sin(u * Math.PI);
        ctx.fillStyle = `rgba(122,78,40,${1 - u * 0.6})`;
        ctx.beginPath(); ctx.arc(px, py, 0.9 - u * 0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    // 처음 나온 조각: 구덩이 위 말풍선 (app.js 가 digHint 를 채움 — 한 번 주우면 끔)
    if (this.digHint && g.shards?.length) { const [hx, hy] = this.digPt(d, x, y, ...DIG.hole); this.drawHintLabel(hx, hy - 34, this.digHint); }
    // 나온 조각: 바닥에 반짝이는 토기 조각
    (g.shards || []).forEach((sh, k) => {
      const [sx, sy] = this.digPt(d, x, y, ...DIG.spots[(sh.at ?? k) % DIG.spots.length]);
      this.drawShard(sx, sy, t + k * 1.3);
    });
  }
  // ⛏️ 흙 바구니: 일하는 동안 구덩이 바닥에서 흙을 담아 끌어올려 옆 흙더미에 쏟음. 흙더미는 다음 조각이 나올 때까지 점점 높아짐
  // 세발 도르래·바구니 그림은 Blender 로 깎아 게임 시점으로 렌더 (2배 해상도 · 그림 px 좌표는 발굴지 그림 기준)
  propImg(name) {
    const c = (this.propImgs ||= {});
    if (!c[name]) { c[name] = new Image(); c[name].src = `/assets/props/${name}.webp`; }
    return c[name].complete && c[name].naturalWidth ? c[name] : null;
  }
  drawDigPail(d, x, y, g) {
    const ctx = this.ctx, t = this.t, K = DIG.w / DIG.bw, A = DIG.pail, P = (px, py) => this.digPt(d, x, y, px, py), m = d.flip ? -1 : 1;
    const full = this.propImg('dig-pail-full'), empty = this.propImg('dig-pail-empty');
    if (!full || !empty) return;
    const fill = g.left != null && g.every ? Math.min(1, Math.max(0, 1 - g.left / g.every)) : 0;
    // 흙더미 (일한 만큼 높아짐 · 조각이 나오면 다시 낮게)
    const [hx, hy] = P(...A.pile), pw = (11 + 9 * fill) * K, ph = (4 + 8 * fill) * K;
    ctx.fillStyle = 'rgba(60,36,18,.35)'; ctx.beginPath(); ctx.ellipse(hx + 2 * K, hy + 1 * K, pw * 1.15, pw * 0.5, 0, 0, Math.PI * 2); ctx.fill(); // 그림자
    const mound = ctx.createLinearGradient(hx - pw, hy - ph * 1.6, hx + pw * 0.6, hy);
    mound.addColorStop(0, '#c99a66'); mound.addColorStop(0.55, '#a5764a'); mound.addColorStop(1, '#7a5030');
    ctx.fillStyle = mound; ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 1.3 * K;
    ctx.beginPath(); ctx.moveTo(hx - pw, hy);
    ctx.bezierCurveTo(hx - pw * 0.8, hy - ph * 0.9, hx - pw * 0.45, hy - ph * 1.55, hx - pw * 0.05, hy - ph * 1.5);
    ctx.bezierCurveTo(hx + pw * 0.35, hy - ph * 1.45, hx + pw * 0.75, hy - ph * 0.8, hx + pw, hy);
    ctx.quadraticCurveTo(hx, hy + pw * 0.32, hx - pw, hy); ctx.fill(); ctx.stroke();
    // 흙덩이·자갈 (자리 고정)
    for (let k = 0; k < 7; k++) {
      const a = k * 2.39, rr = 0.25 + ((k * 37) % 10) / 14, cx = hx + Math.cos(a) * pw * 0.6 * rr, cy = hy - ph * (0.35 + 0.8 * (1 - rr)) + Math.sin(a) * pw * 0.12;
      ctx.fillStyle = k % 3 === 0 ? '#c3a07a' : k % 3 === 1 ? '#6d4628' : '#b08458';
      ctx.beginPath(); ctx.ellipse(cx, cy, (1.6 + (k % 2)) * K, (1.1 + (k % 2) * 0.6) * K, 0, 0, Math.PI * 2); ctx.fill();
    }
    // 바구니가 매달린 점: 바닥(담기) → 끌어올림 → 흙더미 위로 옮겨 기울여 쏟음 → 돌아와 내려감
    const ph0 = g.digging ? (t / A.every + (d.uid || 0) * 0.37) % 1 : 0, ease = (u) => u * u * (3 - 2 * u), mix = (a2, b2, u) => a2 + (b2 - a2) * u;
    const [lx, ly] = A.low, [ux, uy] = A.high, [dx, dy] = A.dump;
    let bx, by, tilt = 0, dump = 0;
    if (ph0 < 0.18) [bx, by] = A.low;
    else if (ph0 < 0.45) { const u = ease((ph0 - 0.18) / 0.27); bx = lx; by = mix(ly, uy, u); }
    else if (ph0 < 0.58) { const u = ease((ph0 - 0.45) / 0.13); bx = mix(ux, dx, u); by = mix(uy, dy, u); }
    else if (ph0 < 0.72) { bx = dx; by = dy; const u = (ph0 - 0.58) / 0.14; tilt = Math.sin(Math.min(1, u * 2) * Math.PI / 2) * (u < 0.75 ? 1 : (1 - u) * 4); dump = u; }
    else if (ph0 < 0.82) { const u = ease((ph0 - 0.72) / 0.1); bx = mix(dx, ux, u); by = mix(dy, uy, u); }
    else { const u = ease((ph0 - 0.82) / 0.18); bx = ux; by = mix(uy, ly, u); }
    const [qx, qy] = P(bx, by), [rx, ry] = P(...A.rope);
    // 쏟는 흙 알갱이 (기운 바구니 왼쪽 입에서 흙더미 꼭대기로)
    if (dump > 0.15 && dump < 0.85) for (let k = 0; k < 7; k++) {
      const u = ((dump - 0.15) / 0.7 * 2.4 + k / 7) % 1, sx = qx - m * (30 + (k % 3) * 3) * K, sy = qy + 34 * K, ex = hx + Math.sin(k * 3.1) * 4 * K, ey = hy - ph * 1.2;
      const fx = mix(sx, ex, u), fy = mix(sy, ey, u * u);
      ctx.fillStyle = `rgba(80,50,26,${1 - u * 0.4})`; ctx.beginPath(); ctx.arc(fx, fy, (2.8 - u) * K, 0, Math.PI * 2); ctx.fill();
    }
    // 밧줄·바구니 (구덩이 안에 있을 땐 앞 벽이 가림)
    ctx.save();
    const r = A.rim.map((p) => P(...p)); ctx.beginPath(); ctx.moveTo(r[0][0], r[0][1]); for (const p of r.slice(1)) ctx.lineTo(p[0], p[1]); ctx.lineTo(r[2][0], ry - 80); ctx.lineTo(r[0][0], ry - 80); ctx.closePath(); ctx.clip();
    ctx.strokeStyle = '#3a2514'; ctx.lineWidth = 2.6 * K; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(qx, qy); ctx.stroke();
    ctx.strokeStyle = '#b8966a'; ctx.lineWidth = 1.2 * K; ctx.stroke();
    ctx.translate(qx, qy); ctx.rotate(-tilt * 1.1 * m); ctx.scale(m, 1);
    const [ix, iy, iw, ih] = A.pailBox; ctx.drawImage(dump < 0.5 ? full : empty, ix * K, iy * K, iw * K, ih * K);
    ctx.restore();
  }
  // 땅 위 말풍선: 확대와 상관없이 화면에서 같은 글자 크기, 살짝 둥실
  drawHintLabel(x, y, text) {
    const ctx = this.ctx, z = this.cam.z, fs = 13 / z, pad = 7 / z, bob = Math.sin(this.t * 2.4) * 1.2 / z;
    ctx.save();
    ctx.font = `700 ${fs}px "Jua", "Pretendard", sans-serif`;
    const w = ctx.measureText(text).width + pad * 2, h = fs + pad * 1.4, bx = x - w / 2, by = y - h + bob;
    ctx.fillStyle = 'rgba(255,250,236,.96)'; ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6 / z;
    ctx.beginPath(); ctx.roundRect(bx, by, w, h, h / 2); ctx.moveTo(x - 4 / z, by + h); ctx.lineTo(x, by + h + 5 / z); ctx.lineTo(x + 4 / z, by + h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,250,236,.96)'; ctx.fillRect(x - 3.4 / z, by + h - 1.2 / z, 6.8 / z, 2 / z);
    ctx.fillStyle = '#5a3519'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, by + h / 2 + 0.5 / z);
    ctx.restore();
  }
  // ✨ 번쩍: fp(0~1 박자) 앞 28% 동안 십자 빛살이 확 터졌다 사그라듦 (발굴 조각·세계수 카드)
  drawFlash(cx, cy, S, fp) {
    if (fp >= 0.28) return;
    const ctx = this.ctx, u = fp / 0.28, k = Math.sin(u * Math.PI), L = (5 + 9 * k) * S;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const h = ctx.createRadialGradient(cx, cy, 0, cx, cy, L * 0.9);
    h.addColorStop(0, `rgba(255,240,190,${0.85 * k})`); h.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = h; ctx.fillRect(cx - L, cy - L, L * 2, L * 2);
    ctx.translate(cx, cy); ctx.rotate(u * 0.5);
    ctx.fillStyle = `rgba(255,250,225,${0.95 * k})`;
    for (const [len, w] of [[L, 0.9 * S], [L * 0.55, 0.6 * S]]) for (let q = 0; q < 4; q++) {
      ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(w, 0); ctx.lineTo(0, len); ctx.lineTo(-w, 0); ctx.closePath(); ctx.fill(); ctx.rotate(Math.PI / 2);
      if (q === 3) ctx.rotate(Math.PI / 4);
    }
    ctx.restore();
  }
  drawShard(x, y, t) {
    const ctx = this.ctx, S = Math.max(1, 1.5 / this.cam.z); // 멀리서 볼수록 번쩍임을 크게
    // 바닥 빛 고리: 퍼지며 옅어짐
    const rp = (t * 0.6) % 1;
    ctx.save(); ctx.strokeStyle = `rgba(255,226,150,${0.7 * (1 - rp)})`; ctx.lineWidth = 0.7 * S;
    ctx.beginPath(); ctx.ellipse(x, y + 0.6, (2 + rp * 9) * S, (1 + rp * 4.5) * S, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    // 번쩍: 2.2초마다 십자 빛살이 확 터졌다 사그라듦 (조각마다 박자 다름)
    this.drawFlash(x, y - 2, S, (t / 2.2) % 1);
    const glow = ctx.createRadialGradient(x, y - 1.5, 0.3, x, y - 1.5, 7);
    glow.addColorStop(0, `rgba(255,214,140,${0.55 + Math.sin(t * 3) * 0.15})`); glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow; ctx.fillRect(x - 7, y - 8.5, 14, 14); ctx.restore();
    ctx.save(); ctx.translate(x, y - 1.2 - Math.abs(Math.sin(t * 1.6)) * 0.6);
    ctx.fillStyle = '#c4703a'; ctx.strokeStyle = '#5a2c12'; ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.moveTo(-2.2, 0.6); ctx.lineTo(-0.6, -2.2); ctx.lineTo(1.4, -1.6); ctx.lineTo(2.3, 0.4); ctx.lineTo(0.3, 1.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f2c27a'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(-1.3, -0.1); ctx.lineTo(1.4, -0.5); ctx.stroke(); // 띠무늬
    ctx.restore();
    for (let k = 0; k < 3; k++) {
      const a = t * 1.2 + (k * Math.PI * 2) / 3, tw = (Math.sin(t * 4 + k * 2) + 1) / 2;
      this.drawTwinkle(x + Math.cos(a) * 3.6, y - 1.5 + Math.sin(a) * 2.2, 0.6 + tw * 0.7, 0.45 + tw * 0.5, '255,230,170');
    }
  }
  // 누른 곳의 조각 { id, x, y } (멀리서 봐도 누르기 쉽게 확대에 따라 넓게)
  shardAt(e) {
    if (this.edit) return null;
    const shards = this.state?.dig?.shards;
    if (!shards?.length) return null;
    const d = (this.state.decor || []).find((x) => x.id === 'dig-site');
    if (!d) return null;
    const p = this.toLocal(e), r = Math.max(5, 14 / this.cam.z), ce = centerOf(d), c = { x: iso.x(ce.i, ce.j), y: iso.y(ce.i, ce.j) + this.decorDip(d) };
    for (let k = 0; k < shards.length; k++) {
      const [sx, sy] = this.digPt(d, c.x, c.y, ...DIG.spots[(shards[k].at ?? k) % DIG.spots.length]);
      if (Math.hypot(p.x - sx, p.y - (sy - 1.5)) < r) return { id: shards[k].id, x: sx, y: sy - 2 };
    }
    return null;
  }
  drawWorldTreeFx(d, x, y, seed, night) {
    const ctx = this.ctx, t = this.t, season = this.season || 'summer', y0 = y;
    y -= WT_DY; // 4×4 받침에 맞춰 줄기가 길어진 만큼 잎·카드가 바닥 가운데보다 위
    const COLS = { spring: ['168,214,96', '146,198,78', '190,226,120'], summer: ['112,176,64', '86,150,52', '140,196,80'], autumn: ['232,122,42', '204,72,42', '240,182,62'], winter: ['255,255,255', '232,242,255', '255,255,255'] };
    const cols = COLS[season] || COLS.summer, rnd = (k, n) => { const v = Math.sin(seed * 12.9 + k * 78.2 + n * 37.7) * 43758.5; return v - Math.floor(v); };
    ctx.save();
    for (let k = 0; k < 24; k++) {
      const per = 6 + rnd(k, 1) * 4, u = ((t + rnd(k, 2) * per) / per) % 1, cyc = Math.floor((t + rnd(k, 2) * per) / per);
      const r1 = rnd(k, 3 + cyc * 0.37), r2 = rnd(k, 5 + cyc * 0.71);
      const sx = x + (r1 - 0.5) * 200, sy = y - 72 - r2 * 100; // 잎 덩어리 아래쪽 어딘가에서 (0.17.0 커진 잎에 맞춤)
      const drop = 52 + (y0 - y) + r2 * 70, px = sx + Math.sin(u * 6.3 + k) * 5 + u * (r1 - 0.5) * 18, py = sy + u * drop;
      const a = Math.min(1, u * 6, (1 - u) * 4) * 0.95;
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = `rgb(${cols[k % 3]})`;
      ctx.beginPath();
      if (season === 'winter') ctx.arc(px, py, 0.8 + (k % 2) * 0.35, 0, Math.PI * 2);
      else ctx.ellipse(px, py, 1.8, 0.7 + 0.6 * Math.abs(Math.sin(t * 4 + k)), Math.sin(t * 2.2 + k * 1.7) * 1.4, 0, Math.PI * 2); // 팔랑팔랑
      ctx.fill();
      ctx.globalAlpha = a * 0.35; ctx.strokeStyle = 'rgba(70,40,20,1)'; ctx.lineWidth = 0.25; if (season !== 'winter') ctx.stroke(); // 그림체처럼 옅은 외곽선
    }
    // 카드를 뽑을 수 있으면 잎 위에 반짝이는 카드 한 장이 둥실
    if (this.state?.tree?.has && this.state.tree.readyIn <= 0) {
      const cx = x + 6, cy = y - 80 + Math.sin(t * 2.2) * 2.5, a = Math.sin(t * 1.4) * 0.18;
      ctx.globalAlpha = 1;
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
      halo.addColorStop(0, 'rgba(255,236,150,.55)'); halo.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = halo; ctx.fillRect(cx - 14, cy - 14, 28, 28);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.scale(Math.abs(Math.cos(t * 1.1)) * 0.25 + 0.75, 1);
      ctx.fillStyle = '#2f6b45'; ctx.strokeStyle = '#f3cd6a'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(-5.5, -7.5, 11, 15, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(243,205,106,.7)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.roundRect(-3.8, -5.8, 7.6, 11.6, 1.2); ctx.stroke();
      ctx.fillStyle = '#f3cd6a'; ctx.fillRect(-0.5, 0, 1, 3.2); for (const [qx, qy, qr] of [[0, -2.4, 1.7], [-1.6, -0.6, 1.4], [1.6, -0.6, 1.4]]) { ctx.beginPath(); ctx.arc(qx, qy, qr, 0, Math.PI * 2); ctx.fill(); } // 작은 나무 문양
      ctx.restore();
      for (let k = 0; k < 4; k++) { const u = (t * 0.7 + k / 4) % 1, ang = k * 1.57 + t * 0.6; ctx.globalAlpha = Math.sin(u * Math.PI); ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * (8 + u * 4), cy + Math.sin(ang) * (8 + u * 4) * 0.8, 0.7, 0, Math.PI * 2); ctx.fill(); }
      // 번쩍: 퍼지는 빛 고리 + 2.4초마다 십자 빛살 (멀리서 볼수록 크게)
      const S = Math.max(1.3, 2.2 / this.cam.z), rp = (t * 0.5) % 1;
      ctx.globalAlpha = 1; ctx.strokeStyle = `rgba(255,232,150,${0.75 * (1 - rp)})`; ctx.lineWidth = 0.8 * S;
      ctx.beginPath(); ctx.ellipse(cx, cy, (8 + rp * 12) * S * 0.7, (8 + rp * 12) * S * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
      this.drawFlash(cx + 3, cy - 5, S, (t / 2.4) % 1);
    }
    // 낮: 잎 사이로 천천히 떠오르는 빛 알갱이
    if (!night) for (let k = 0; k < 10; k++) {
      const per = 7 + rnd(k, 9) * 4, u = ((t + rnd(k, 10) * per) / per) % 1;
      const px = x + (rnd(k, 11) - 0.5) * 90 + Math.sin(u * 5 + k) * 3, py = y - 45 - rnd(k, 12) * 40 - u * 26;
      const a = Math.sin(u * Math.PI) * (0.55 + 0.45 * Math.sin(t * 5 + k * 2));
      ctx.globalAlpha = Math.max(0, a) * 0.9;
      const g = ctx.createRadialGradient(px, py, 0, px, py, 3);
      g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.35, 'rgba(255,238,150,.8)'); g.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 3, py - 3, 6, 6);
    }
    ctx.restore();
  }
  drawGoddessFx(d, x, y, seed) {
    const ctx = this.ctx, t = this.t, A = IMG_TREES['goddess-statue'], k = 60 / 360, m = d.flip ? -1 : 1;
    const P = (px, py) => [x + m * (px - A.ax) * k, y + (py - A.ay) * k];
    ctx.save();
    // 물줄기: 아래로 흘러가는 밝은 띠 몇 줄
    const a = [214, 182], c = [228, 205], b = [224, 250];
    const at = (u) => P((1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]);
    ctx.lineCap = 'round';
    for (let n = 0; n < 3; n++) {
      const u0 = (t * 1.6 + n / 3 + seed) % 1, u1 = Math.min(1, u0 + 0.16);
      ctx.globalAlpha = 0.75 * Math.sin(Math.PI * u0);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let u = u0; u <= u1 + 1e-6; u += 0.04) { const [px, py] = at(u); const dx = (n - 1) * 0.35 * m; u === u0 ? ctx.moveTo(px + dx, py) : ctx.lineTo(px + dx, py); }
      ctx.stroke();
    }
    // 대야: 떨어지는 곳에서 퍼지는 물결
    const [bx, by] = P(236, 251);
    for (let n = 0; n < 2; n++) {
      const r = ((t * 0.7 + n / 2 + seed) % 1);
      ctx.globalAlpha = 0.6 * (1 - r);
      ctx.strokeStyle = '#eefaff'; ctx.lineWidth = 0.45;
      ctx.beginPath(); ctx.ellipse(bx, by, 1 + r * 4, (1 + r * 4) * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // 튀는 물방울
    for (let n = 0; n < 4; n++) {
      const ph = (t * 1.3 + n * 0.27 + seed) % 1, dir = (n % 2 ? 1 : -1) * (0.6 + 0.3 * n);
      const [sx, sy] = P(224, 249);
      ctx.globalAlpha = 0.8 * (1 - ph);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sx + dir * ph * 2.2, sy - 2.2 * Math.sin(Math.PI * ph), 0.3, 0, Math.PI * 2); ctx.fill();
    }
    // 꽃잎: 조각상 위에서 흔들리며 내려와 받침 둘레에서 사라짐 (잎마다 다른 길·속도)
    const COLORS = ['#ffb7c9', '#ffd1dc', '#fff3f6', '#ffc98f', '#f7a8c4'];
    for (let n = 0; n < 12; n++) {
      const h = Math.sin((n + 1) * 12.9898 + seed * 7) * 43758.5453, r1 = h - Math.floor(h);
      const dur = 5 + r1 * 3, ph = ((t + n * 1.37 + seed) / dur) % 1;
      const px = 180 + (r1 - 0.5) * 300 + Math.sin(t * 1.4 + n * 2) * 22, py = -10 + ph * 470;
      const [fx, fy] = P(px, py);
      ctx.globalAlpha = Math.min(1, ph * 6, (1 - ph) * 5) * 0.95;
      ctx.fillStyle = COLORS[n % COLORS.length];
      ctx.save();
      ctx.translate(fx, fy); ctx.rotate(t * (1 + r1) + n); ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(t * 2.3 + n))); // 빙글 돌며 뒤집힘
      ctx.beginPath(); ctx.ellipse(0, 0, 1.7, 1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha *= 0.5; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-0.4, -0.2, 0.6, 0.35, 0, 0, Math.PI * 2); ctx.fill(); // 윤기
      ctx.restore();
    }
    ctx.restore();
  }
  // 🪧 이름팻말: 리본 띠 안에서 글씨가 전광판처럼 오른쪽 → 왼쪽으로 흘러감.
  // 리본은 비스듬히 본 평면이라 세로획은 세운 채 기울임(skew). 그림 px 로 잰 몸통: x 100→280, 가운데 y 308→237
  drawSignText(d, x, y) {
    const text = d.text || '', A = IMG_TREES['name-sign'], img = this.spriteImgs['img-tree-name-sign'];
    if (!text || !img?.width) return;
    const ctx = this.ctx, k = 40 / img.width, m = d.flip ? -1 : 1, len = 180, slope = (237 - 308) / len;
    ctx.save();
    ctx.translate(x, y); ctx.scale(m * k, k); ctx.translate(-A.ax, -A.ay); // 그림 px 좌표로
    ctx.translate(100, 308); ctx.transform(1, slope, 0, 1, 0, 0); // 리본 몸통 좌표 (가로 0..len, 가운데 0)
    if (d.flip) ctx.scale(-1, 1), ctx.translate(-len, 0); // 뒤집어 놓아도 글씨는 바로
    ctx.beginPath(); ctx.rect(2, -40, len - 4, 80); ctx.clip();
    ctx.font = '400 44px "Jua", "Gaegu", sans-serif';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width, gap = 60, span = w + gap;
    const off = (this.t * 50 + (d.uid || 0) * 37) % span;
    ctx.fillStyle = '#5a3216';
    for (let sx = len - off - Math.ceil(len / span) * span; sx < len; sx += span) if (sx + w > 0) ctx.fillText(text, sx, 3);
    ctx.restore();
  }
  // ---------- 장식 움직임 (그림은 멈춰 있고 코드로 얹음) ----------
  // 분수 물방울·물결, 연못 물결·오리, 사과나무에서 떨어지는 사과, 소 목장 '음메~'
  decorFx(d, x, y, draw, night) {
    const t = this.t, ctx = this.ctx, seed = (d.uid || 1) * 1.7;
    if (d.id === 'goddess-statue') {
      draw.push({ base: iso.y(d.i + 2, d.j + 2) - 3.9, f: () => this.drawGoddessFx(d, x, y, seed) });
      return;
    }
    if (d.id === 'balloon-port') return; // 열기구는 컬링 전에 따로 (balloonFx)
    if (d.id === 'world-tree') { draw.push({ base: iso.y(d.i + footOf(d.id), d.j + footOf(d.id)) - 4 + 0.02, f: () => this.drawWorldTreeFx(d, x, y, seed, night) }); return; }
    if (d.id === 'dig-site') { draw.push({ base: iso.y(d.i + footOf(d.id), d.j + footOf(d.id)) - 4 + 0.02, f: () => this.drawDigFx(d, x, y) }); return; }
    if (d.id === 'dew-spring') { draw.push({ base: iso.y(d.i + 1, d.j + 1) - 4 + 0.02, f: () => this.drawDewFx(d, x, y, seed) }); return; }
    if (d.id === 'name-sign') {
      draw.push({ base: y + 0.01, f: () => this.drawSignText(d, x, y) });
      return;
    }
    if (d.id === 'order-board') {
      const orders = this.state?.orderSlots ? this.state.orders || [] : [];
      draw.push({ base: y + 0.01, f: () => this.poked(d, x, y, () => this.drawBoardNotes(x, y, orders, d.flip)) });
      return;
    }
    if (d.id === 'fountain') {
      // 그림 속 물줄기 4개(원본 px 의 2차 곡선: 시작·조절점·떨어지는 곳)를 따라 물이 흘러내리는 무늬,
      // 끝에서 끊어져 떨어지는 물방울, 떨어지는 곳의 튀는 물방울과 물결. 뒤집은 분수는 좌우 반전
      const K = 56 / 420, m = d.flip ? -1 : 1;
      const P = (pt) => [x + m * (pt[0] - 210) * K, y + (pt[1] - 330) * K];
      const bez = (a, c, b, u) => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]];
      draw.push({ base: iso.y(d.i + 2, d.j + 2) - 3.9, f: () => {
        ctx.save();
        ctx.lineCap = 'round';
        FOUNTAIN_JETS.forEach(([a0, c0, b0], n) => {
          const a = P(a0), c = P(c0), b = P(b0), ph = n * 0.37 + seed;
          const path = () => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]); };
          // 물줄기가 살짝 출렁이는 빛
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 7 + ph * 9);
          ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 0.9; path(); ctx.stroke();
          // 흘러내리는 물결무늬 (시작 → 끝으로 이동)
          ctx.setLineDash([1.6, 2.6]); ctx.lineDashOffset = -(t * 16 + ph * 10);
          ctx.globalAlpha = 0.85; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.45; path(); ctx.stroke();
          ctx.setLineDash([]);
          // 끝에서 끊어져 떨어지는 물방울
          ctx.fillStyle = '#e6f7ff';
          for (let k = 0; k < 2; k++) {
            const u = 0.72 + ((t * 1.3 + k * 0.5 + ph) % 1) * 0.28, [px, py] = bez(a, c, b, u);
            ctx.globalAlpha = 0.8;
            ctx.beginPath(); ctx.arc(px + m * (k ? 0.5 : -0.4), py, 0.38, 0, Math.PI * 2); ctx.fill();
          }
          // 떨어지는 곳: 튀어 오르는 물방울 3개 + 퍼지는 물결 2겹
          for (let k = 0; k < 3; k++) {
            const q = (t * 1.7 + k / 3 + ph) % 1;
            ctx.globalAlpha = 0.85 * (1 - q);
            ctx.beginPath(); ctx.arc(b[0] + (k - 1) * 1.6 * q, b[1] - Math.sin(q * Math.PI) * 2.2, 0.35, 0, Math.PI * 2); ctx.fill();
          }
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.4;
          for (let k = 0; k < 2; k++) {
            const r = (t * 0.9 + k * 0.5 + ph) % 1;
            ctx.globalAlpha = 0.7 * (1 - r);
            ctx.beginPath(); ctx.ellipse(b[0], b[1] + 0.3, 0.8 + r * 3.4, 0.35 + r * 1.4, 0, 0, Math.PI * 2); ctx.stroke();
          }
        });
        ctx.restore();
      } });
    } else if (d.id === 'pond') {
      draw.push({ base: iso.y(d.i + 2, d.j + 2) - 3.9, f: () => {
        ctx.save();
        // 물결 동심원 3개가 번갈아 퍼짐
        ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 0.5;
        for (let k = 0; k < 3; k++) {
          const cyc = t * 0.35 + k / 3 + seed, r = cyc % 1, n = Math.floor(cyc);
          const ox = (hash(n, k, d.uid) - 0.5) * 30, oy = (hash(n, k + 9, d.uid) - 0.5) * 9;
          ctx.globalAlpha = 0.7 * (1 - r);
          ctx.beginPath(); ctx.ellipse(x + ox, y + oy, 1 + r * 6, 0.5 + r * 2.6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        // 오리 두 마리가 연못을 빙 돔
        if (!night) for (let k = 0; k < 2; k++) {
          const a = t * 0.18 * (k ? -1 : 1) + k * 2.6 + seed, dx = Math.cos(a) * 15, dy = Math.sin(a) * 5.5;
          const face = (k ? 1 : -1) * Math.sign(Math.sin(a) || 1);
          this.drawDuck(x + dx, y + dy + Math.sin(t * 3 + k) * 0.3, face, k);
        }
        ctx.restore();
      } });
    } else if (d.id === 'tree-cherry' && this.season !== 'summer' && this.season !== 'autumn' && this.season !== 'winter') {
      // 벚꽃잎: 나무 크기만큼 넓은 곳에서 하나씩 떨어져 팔랑이며 바람 쪽으로 흩날림 (밤엔 드물게)
      const sc = SIZE_SCALES[Number.isInteger(d.size) && d.size < DECOR_SIZES[d.id].length ? d.size : SIZE_DEFAULT];
      if (Math.random() < this.lastDt * (night ? 0.5 : 1.6) * Math.sqrt(sc)) {
        const px = x + (Math.random() - 0.5) * 34 * sc, py = y - (16 + Math.random() * 20) * sc;
        this.particles.push({ k: 'petal', x: px, y: py, fall: (10 + Math.random() * 10) * sc, life: 3.4, max: 3.4, seed: Math.random() * 6, rot: Math.random() * 6 });
      }
    } else if (d.id === 'tree-apple' && this.season !== 'winter') {
      // 8~14초마다 사과 하나가 떨어져 통통 튀고 잠깐 놓여 있다 사라짐 (나무 크기만큼 높이·퍼짐도 커짐)
      const sc = DECOR_SIZES[d.id] ? SIZE_SCALES[Number.isInteger(d.size) && d.size < DECOR_SIZES[d.id].length ? d.size : SIZE_DEFAULT] : 1;
      this.apples ||= new Map();
      let a = this.apples.get(d.uid);
      if (!a || t > a.end) {
        const wait = 8 + hash(d.uid, Math.floor(t)) * 6;
        a = { t0: t + wait, end: t + wait + 3.6, dx: (hash(d.uid, Math.floor(t), 3) - 0.5) * 18 * sc, h: (22 + hash(d.uid, Math.floor(t), 5) * 10) * sc };
        this.apples.set(d.uid, a);
      }
      const e = t - a.t0;
      if (e > 0) draw.push({ base: y + 0.5, f: () => {
        const fall = 0.55;
        let py;
        if (e < fall) py = -a.h + a.h * (e / fall) ** 2;
        else { const b = e - fall; py = -Math.abs(Math.sin(b * 7)) * 3 * Math.max(0, 1 - b * 1.6); }
        const fade = Math.min(1, Math.max(0, (a.end - t) / 0.6));
        ctx.save(); ctx.globalAlpha = fade;
        const ax = x + a.dx + (e > fall ? Math.min(e - fall, 0.6) * 4 : 0), ay = y + 2 + py;
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x + a.dx, y + 2.6, 1.6, 0.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d8352a'; ctx.strokeStyle = '#5a1a10'; ctx.lineWidth = 0.35;
        ctx.beginPath(); ctx.arc(ax, ay - 1.3, 1.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffd0c8'; ctx.beginPath(); ctx.arc(ax - 0.5, ay - 1.8, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a8a2a'; ctx.fillRect(ax - 0.1, ay - 3.2, 0.6, 0.9);
        ctx.restore();
      } });
    } else if (d.id === 'cow-pen' && !night) {
      // 가끔 '음메~'
      const slot = Math.floor((t + seed * 7) / 22);
      this.moo ||= new Map();
      if (this.moo.get(d.uid) !== slot && t > 3) {
        this.moo.set(d.uid, slot);
        if (hash(slot, d.uid) < 0.6) this.float(tr('음메~'), x + (hash(slot, 2) - 0.5) * 16, y - 26, '#fffbe8');
      }
    }
  }
  drawDuck(x, y, face, k) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(30,80,120,.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 0.6, 3, 0.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k ? '#fffaf0' : '#f1e6cf'; ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.ellipse(x, y - 0.6, 2.6, 1.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + face * 2, y - 2.4, 1.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0a020';
    ctx.beginPath(); ctx.moveTo(x + face * 2.9, y - 2.6); ctx.lineTo(x + face * 4.1, y - 2.2); ctx.lineTo(x + face * 2.9, y - 1.9); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(x + face * 2.3 - 0.2, y - 2.8, 0.4, 0.4);
  }

  // ---------- 강아지 · 고양이 ----------
  // 개집·캣타워(uid)마다 한 마리. 근처 2칸 안을 걷고 뛰다가 앉아 꼬리를 흔들거나 낮잠, 고양이는 가끔 나비 사냥
  updatePets(dt, decor, night) {
    this.pets ||= new Map();
    const petOf = this.petOf || {};
    if (this.hatch && this.eggHold && this.t - this.hatch.at >= HATCH.out) { this.eggHold = false; this.eggOut = this.hatch.uid; }
    // 같은 집이 붙어 있으면 한 덩어리로 보고 한 마리만
    const homes = [], seen = [];
    for (const d of decor) {
      if (!petOf[d.id] || (this.edit && this.held(d.uid)) || this.homeEmpty(d)) continue;
      if (!seen.some((h) => h.id === d.id && Math.abs(h.i - d.i) <= 1 && Math.abs(h.j - d.j) <= 1)) homes.push(d);
      seen.push(d);
    }
    const live = new Set();
    this.decorBlock = decorBlockSet(this.state?.decor, false);
    const hearts = (uid) => this.state?.pets?.[uid]?.hearts || 0;
    const buddies = this.petBuddies(homes, hearts, night > 0.6);
    // 하트 5개 강아지가 작물을 물어 온 밭 (서버 petFx): 처음 그릴 땐 지난 일은 건너뜀
    const fx = this.state?.petFx || [];
    if (this.petFxSeen == null) this.petFxSeen = Math.max(0, ...fx.map((e) => e.n));
    const fetches = new Map();
    for (const e of fx) if (e.n > this.petFxSeen) { this.petFxSeen = e.n; fetches.set(e.uid, e); }
    // 갈 수 있는 곳: 발 둘레 0.35칸까지 막힌 칸·밭이 없어야 (모닥불 돌처럼 그림이 칸보다 큰 것 위로 올라가지 않게)
    const free = (i, j) => [[0, 0], [-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.35]].every(([a, b]) => {
      const ti = Math.floor(i + a), tj = Math.floor(j + b);
      return !this.blockedTile(ti, tj) && fieldIndexAt(ti, tj) < 0 && this.tileType(ti, tj) !== 'water';
    });
    // 집 둘레 (2×2 집이면 가운데에서 그만큼 더 멀리까지)
    // range: 집 둘레 그 칸 수 안에서만 (판다: 집에 붙은 한 칸 띠)
    const ok = (d, i, j) => {
      // 🌳 세계수 전설 동물: 나무 앞쪽에서만 (뒤로 가면 커다란 잎에 가려 안 보임)
      if (d.id.startsWith('tree-') && i + j < d.i + d.j + 5) return false;
      const R = PETS[petOf[d.id]]?.range, n = footOf(d.id);
      if (R != null) return i >= d.i - R && i < d.i + n + R && j >= d.j - R && j < d.j + n + R && free(i, j);
      const c = centerOf(d); return Math.hypot(i - c.i, j - c.j) < 2.6 + (n - 1) * 0.7 && free(i, j);
    };
    // 가는 길(직선)도 막힌 곳·물을 지나지 않아야. 0.1칸 간격으로 봄 (발 둘레 0.35칸이라 간격이 넓으면 막힌 칸 모서리를 놓침)
    const clear = (g, i, j) => {
      const n = Math.ceil(Math.hypot(i - g.i, j - g.j) / 0.1);
      for (let k = 1; k <= n; k++) {
        const pi = g.i + (i - g.i) * (k - 1) / n, pj = g.j + (j - g.j) * (k - 1) / n, qi = g.i + (i - g.i) * k / n, qj = g.j + (j - g.j) * k / n;
        if (k < n && !free(qi, qj)) return false;
        if (fenceCut(Math.floor(pi), Math.floor(pj), Math.floor(qi), Math.floor(qj))) return false; // 🪵 울타리를 넘지 않게
      }
      return true;
    };
    // 곧장 갈 수 있는 곳을 먼저 찾고, 없으면 장식 사이로 돌아가는 길(칸 단위)로 — 좁은 곳에서 한 줄만 오가지 않게
    const pass = (a, c) => free(a + 0.5, c + 0.5);
    const spot = (d, far, g) => {
      let around = null;
      for (let k = 0; k < 16; k++) {
        const r = far ? 5 : 3.4;
        const c = centerOf(d), rr = r + (footOf(d.id) - 1) * 1.4, i = c.i + (Math.random() - 0.5) * rr, j = c.j + (Math.random() - 0.5) * rr;
        if (!ok(d, i, j)) continue;
        if (clear(g, i, j)) return { i, j };
        if (!around) { const p = this.tilePath(g, { i, j }, pass); if (p) around = Scene.leg(p); }
      }
      return around; // 그래도 없으면 null → 그 자리에 머묾
    };
    // 🔮 신나서 질주: 그림이 화면 앞쪽(↘·↙)만 보므로 그 두 쪽으로만 곧게 — ↘ 로 쭉, 꺾어서 ↙ 로 쭉 (또는 거꾸로).
    // 위로 달리면 뒷걸음질로 보임. 앞이 짧으면 집 뒤쪽으로 걸어가 두었다가(dashNext) 다음에 달림
    const romp = (d, g) => {
      const c = centerOf(d), far = (at, i, j, max) => { let n = 0; while (n < max && Math.hypot(at.i + i * (n + 0.5) - c.i, at.j + j * (n + 0.5) - c.j) < 4.6 && clear(at, at.i + i * (n + 0.5), at.j + j * (n + 0.5))) n += 0.5; return n; };
      let best = null;
      for (const [i, j] of [[1, 0], [0, 1]]) {
        const n1 = far(g, i, j, 5.5), m = { i: g.i + i * n1, j: g.j + j * n1 }, n2 = n1 >= 2 ? far(m, j, i, 4.5) : 0;
        if (n1 >= 2 && (!best || n1 + n2 > best.n)) best = { n: n1 + n2, legs: n2 >= 2 ? [m, { i: m.i + j * n2, j: m.j + i * n2 }] : [m] };
      }
      if (best && best.n >= 4) { g.dashNext = false; g.run = true; g.dashAt = this.t; return Scene.leg(best.legs); }
      if (g.dashNext) { g.dashNext = false; return null; }
      for (let k = 0; k < 8; k++) {
        const to = { i: c.i - 1.2 - Math.random() * 0.8, j: c.j - 1.2 - Math.random() * 0.8 };
        if (ok(d, to.i, to.j) && clear(g, to.i, to.j)) { g.dashNext = true; g.run = false; return to; }
      }
      return null;
    };
    const face = (g, i, j) => { if (Math.abs(iso.x(i, j) - iso.x(g.i, g.j)) > 0.5) g.dir = iso.x(i, j) > iso.x(g.i, g.j) ? 1 : -1; };
    const worldTree = decor.find((x) => x.id === 'world-tree');
    const ferris = !this.edit && decor.find((x) => x.id === 'ferris-wheel');
    const onsen = !this.edit && decor.find((x) => x.id === 'onsen');
    const hr = this.hourNow(), eve = hr >= RIDE.eve[0] && hr < RIDE.eve[1];
    const owl = night > 0.6; // 밤: 강아지는 자고, 고양이는 반딧불을 쫓아다님
    const rest = (g) => {
      const r = Math.random() * (owl ? 0.92 : 1); // 밤 고양이는 낮잠을 덜 잠
      // 레서판다는 낮엔 거의 안 자고 돌아다니며 두 팔 번쩍(wag)을 자주
      const P = PETS[g.kind];
      g.pose = P.napLess && !owl ? (r < 0.7 ? 'wag' : r < 0.96 ? 'sit' : 'nap')
        : P.poseW ? (r < P.poseW[0] ? 'wag' : r < P.poseW[0] + P.poseW[1] ? 'sit' : 'nap') // 판다: 동작·앉기·잠 비율
        : r < 0.55 ? 'wag' : r < 0.85 ? 'sit' : 'nap';
      g.wait = g.pose === 'nap' ? 6 + Math.random() * 6 : 1.5 + Math.random() * 3.5;
      const A = PETS[g.kind].actSeqs;
      if (A && g.nextSeq != null) { g.pose = 'wag'; g.seq = g.nextSeq; g.nextSeq = null; g.wait = PETS[g.kind].actRest + A[g.seq].reduce((a, [, s]) => a + s, 0) + 0.6; }
      else if (A && g.pose === 'wag') { // 멈춰 서서 고른 동작을 끝까지 한 번
        // actW: 동작마다 고를 비율 (없으면 똑같이)
        const W = P.singMorning && g.hearts >= 5 && this.titMorning() ? [5, 1, 1] : P.skillActW && g.hearts >= 5 ? P.skillActW : P.actW;
        if (W) { let u = Math.random() * W.reduce((a, b) => a + b, 0); g.seq = W.findIndex((w) => (u -= w) < 0); } else g.seq = Math.floor(Math.random() * A.length);
        g.wait = PETS[g.kind].actRest + A[g.seq].reduce((a, [, s]) => a + s, 0) + 0.4 + Math.random();
        // deckSeq: 이 동작은 집 마루에 올라가서만 (판다 누워서 냠냠) — 마루로 가서 climbHome 이 이어서
        if (g.seq === PETS[g.kind].deckSeq) { g.pose = 'sit'; g.wantDeck = true; g.wait = 0; }
      }
      if (P.fly) g.wait += 0.75; // 내려앉는 동안
    };
    const out = [];
    for (const d of homes) {
      const key = `${d.uid}@${d.i},${d.j}`;
      live.add(key);
      let g = this.pets.get(key);
      // 집 앞(막혔으면 옆·뒤, 그래도 없으면 2칸 안 아무 데나)의 빈칸 가운데: 처음 나오는 곳이자 밤에 자는 곳
      // 개집·굴·통나무는 입구가 난 면 앞부터 (뒤집으면 오른쪽 면)
      const den = DEN_DOORS[d.id];
      // 2×2 집(n=2)이면 앞면이 두 칸 — 앞 왼쪽 면 [0, n], 앞 오른쪽 면 [n, 0] 부터
      const fn = footOf(d.id);
      // 🪵 집 앞 자리는 울타리 안쪽에서만 (앞이 다른 집에 막혀 뒤·옆으로 갈 때 울타리 너머 칸을 고르면 거기서 나와 거기로 돌아감)
      const pen = denReach(d, fn), inPen = (p) => pen.has(`${Math.floor(p.i)},${Math.floor(p.j)}`);
      let door = (den && d.flip ? [[fn, 0], [0, fn]] : [[0, fn], [fn, 0]]).concat([[fn - 1, fn], [fn, fn - 1], [-1, 0], [0, -1], [fn, fn], [-1, fn], [fn, -1], [-1, -1]])
        .map(([a, b]) => ({ i: d.i + a + 0.5, j: d.j + b + 0.5 })).find((p) => free(p.i, p.j) && inPen(p));
      for (let r = 2; !door && r <= 2; r++)
        for (let a = -r; a <= r && !door; a++) for (let b = -r; b <= r && !door; b++)
          if (free(d.i + a + 0.5, d.j + b + 0.5) && inPen({ i: d.i + a + 0.5, j: d.j + b + 0.5 })) door = { i: d.i + a + 0.5, j: d.j + b + 0.5 };
      door ||= { i: d.i + 0.5, j: d.j + 1.5 };
      // 🌳 세계수 전설 동물: 나무 앞 왼쪽(수사슴)·오른쪽(부엉이)에서 나오고 잠
      const TD = { 'tree-stag': [2.1, 5.2], 'tree-owl': [5.2, 2.1] }[d.id];
      if (TD) { const p = { i: d.i + (d.flip ? TD[1] : TD[0]), j: d.j + (d.flip ? TD[0] : TD[1]) }; if (free(p.i, p.j) && inPen(p)) door = p; }
      // 🦌 수사슴 밤잠: 나무 앞에서 몇 걸음 더 들어가 세계수 그늘(나무 칸 안 앞쪽) 아래에서 잠. 자는 동안은 나무보다 앞에 그림
      // 🦌 아기 사슴 밤잠: 쉼터 둥지(풀 바구니) 한가운데로 들어가 엎드려 잠. [i, j, 발자국 칸 수]
      const SH = { 'tree-stag': [2.4, 3.0, 4], 'fawn-nest': [0.12, 0.12, 1] }[d.id];
      const shade = SH && { i: d.i + (d.flip ? SH[1] : SH[0]), j: d.j + (d.flip ? SH[0] : SH[1]), base: iso.y(d.i + SH[2], d.j + SH[2]) + 0.01 };
      if (!g) {
        g = { ...door, uid: d.uid, kind: petOf[d.id], tgt: null, wait: 1.5, dir: 1, fi: 0, fj: 1, pose: 'sit', run: false, hunt: null, ph: Math.random() };
        this.pets.set(key, g);
      }
      g.hearts = hearts(d.uid);
      g.tree = d.id.startsWith('tree-');
      if (g.mount) { this.piggyStep(g, dt, free); out.push(g); continue; } // 🦫 남의 등에 탄 동안은 태운 동물을 따라감 (제 일은 쉼)
      // 🎡 관람차: 승강장 앞에서 기다리는 동안은 앉은 채 그 자리 그대로, 탄 동안은 땅에선 안 보임 (관람차가 그림)
      const ride = g.riding && this.rideStep(g, decor);
      if (ride) { if (ride === 'wait') out.push(g); continue; }
      if (g.bathing && this.bathStep(g, decor)) continue; // ♨️ 온천에 들어가 있는 동안은 온천이 그림
      const fe = fetches.get(d.uid);
      // 북극곰 눈사람: 눈사람 화면 왼쪽 1.2칸쯤으로 걸어가, 눈덩이를 오른쪽으로 밀며 굴리기 (actSeqs 0)
      // 🪵 울타리를 넘는 직선이면 울타리를 돌아가는 길로, 그런 길도 없으면 가지 않음 (눈사람만 생김)
      if (fe?.kind === 'snowman') {
        const to = { i: fe.i - 0.35, j: fe.j + 1.35 }, p = fenceLine(g, to) ? this.tilePath(g, to, pass, 24) : null;
        if (!fenceLine(g, to) || p) { Object.assign(g, { tgt: p ? Scene.leg(p) : to, run: false, wait: 0, nextSeq: 0 }); g.hunt = null; }
      }
      // 🐶 물어 오기: 밭까지 곧장 뛰어가는 길에 울타리가 있으면 안 감 (우리 안의 강아지가 울타리를 뚫고 나가지 않게)
      else if (fe) { const q = plotIJ(fe.plot), to = { i: q.i + 0.5, j: q.j + 0.5 }; if (!fenceLine(g, to) && !fenceLine(to, door)) { g.fetch = { to, back: door, emoji: fe.emoji, carry: false }; g.hunt = null; } }
      if (g.chase && !g.hunt && !g.jump && (owl || !this.bubbleLive(g.chase))) { g.chase = null; g.chaseTries = 0; if (g.tgt) { g.tgt = null; rest(g); } } // 🫧 쫓던 비눗방울이 터졌으면 그만
      const B = !g.fetch && !g.hunt && !g.roof && !g.chase && !g.jump ? buddies.get(d.uid) : null;
      if (g.passenger && (owl || this.edit || fe || B)) this.piggyOff(g, free); // 🦫 태운 쪽에 다른 일이 생기면 먼저 내려 줌
      if (g.kind === 'capybara' && !owl && !this.edit && !B && !fe && !g.tgt && g.wait > 0 && g.pose !== 'nap' && (g.piggyAgain || 0) < this.t && this.piggyFree(g) && Math.random() < dt / PIGGY.every) this.piggyStart(g, buddies, clear);
      // 막힌 곳에 있으면(집 주변에 뭘 새로 놓았을 때 등) 집 앞으로 (밭에 다녀오거나 일꾼 옆에 가 있을 땐 그대로)
      // 문턱 ↔ 문 앞을 오가는 중엔 집 그림 안쪽(막힌 칸)을 지나도 됨
      if (g.sill && !g.tgt && !g.inside && !owl) g.sill = false;
      // 걷다가 막힌 곳에 닿았으면 집 앞으로 순간이동하지 않고 바로 전 빈 자리로 한 발 물러나 잠깐 쉼
      // (집 앞으로 보내면 또 같은 길을 골라 그 칸을 못 벗어나고 움찔거림). 정말 갇혔을 때만 집 앞으로
      // 🦌 샘 가는 중·마시는 중엔 샘 칸에 바짝 붙어도 됨 (떠나서 빈 자리에 서면 풀림)
      if (g.sip && !g.drink && free(g.i, g.j)) g.sip = false;
      // 아침에 그늘에서 깨면 나무 앞으로 걸어 나옴 (빈 자리에 닿으면 풀림)
      if (g.shade && !owl) { if (free(g.i, g.j)) g.shade = false; else if (!g.tgt) { g.tgt = { i: door.i, j: door.j }; g.run = false; g.wait = 0; g.pose = 'stand'; } }
      if (!g.sill && !g.inside && !g.hunt && !g.fetch && !B && !g.drink && !g.sip && !g.shade) {
        if (free(g.i, g.j)) g.safe = { i: g.i, j: g.j };
        else {
          const back = g.safe && Math.hypot(g.safe.i - g.i, g.safe.j - g.j) < 0.6 && free(g.safe.i, g.safe.j) ? g.safe : door;
          Object.assign(g, back, { tgt: null, run: false });
          rest(g);
        }
      }
      if (this.eggOut === d.uid) { this.eggOut = null; Object.assign(g, { roof: { uid: d.uid, ph: 'down', t: 0, foot: { i: door.i, j: door.j }, climb: true, show: true, len: 0 }, tgt: null, react: null, pose: 'sit', wait: 0, awake: this.t + 40 }); } // 🥚 방금 알에서 날아 나옴
      if (this.foxHold && PETS[g.kind].hopUp && g.roof?.ph !== 'nap' && !this.edit) { Object.assign(g, { roof: { uid: d.uid, ph: 'nap', t: 0, foot: { i: door.i, j: door.j }, climb: true, len: 1e9 }, i: door.i, j: door.j, tgt: null, frame: null, pose: 'nap', wait: 0, dir: 1 }); } // 🌙 깨는 장면(wakeFox)을 볼 때까지 방석에서 잠
      g.home = { i: d.i + 0.5, j: d.j + 0.5 };
      if (den) { // 개집 그림 자리 (안에서 잘 때 문 모양으로 잘라 그림)
        const c = centerOf(d), n = footOf(d.id), y = this.gy(c.i, c.j);
        g.den = { id: d.id, art: artOf(d), flip: !!d.flip, x: iso.x(c.i, c.j), y, base: n > 1 ? iso.y(d.i + n, d.j + n) - 4 : iso.y(c.i, c.j) };
      }
      // 문턱: 문이 난 면 앞 칸(door)과 집 가운데 사이, 집 벽 바로 앞 (들어가고 나올 때 여기서 얼굴과 몸이 서로 겹쳐 바뀜).
      // 문 앞 칸이 막혀 다른 칸으로 나와 있으면 문턱 없이 그 자리에서
      const front = den && (d.flip ? door.i === d.i + 1.5 && door.j === d.j + 0.5 : door.i === d.i + 0.5 && door.j === d.j + 1.5);
      const fp = front && this.denFace(g), sill = fp ? iso.inv(fp.x, fp.y) : door;
      // 아침이 되었거나 물어 올 일이 생기면: 문턱에서 나와 문 앞까지 걸어 나감 (얼굴은 사라지고 몸이 나타남)
      if (g.inside && (!owl || g.fetch || g.feast)) { g.inside = false; g.outAt = this.t; Object.assign(g, sill, { tgt: g.fetch ? null : door, sill: true, run: false, wait: 0, pose: 'wag' }); }
      const walkTo = (p, speed) => {
        const di = p.i - g.i, dj = p.j - g.j, dist = Math.hypot(di, dj), step = speed * dt * (PETS[g.kind].walkV || 1.3) / 1.3 * (this.onIce(g.i, g.j) ? ICE_PET : 1); // 느린 동물(거북이)은 어디로 가든 느릿느릿 · ❄️ 얼음 위는 쭉 미끄러져 조금 빠르게
        if (this.hoverPet === g.uid && !g.stolen && !g.fetch) return false; // 마우스를 올린 동물은 그 자리에 멈춤 (일꾼처럼 — 누르려는 사이 판정 칸 밖으로 걸어 나가 클릭이 빗나가지 않게)
        face(g, p.i, p.j); g.walkT = this.t;
        if (dist <= step) { g.i = p.i; g.j = p.j; return true; }
        g.fi = di / dist; g.fj = dj / dist; g.i += g.fi * step; g.j += g.fj * step;
        return false;
      };
      if (g.stolen?.eat && this.t - g.stolen.eat > 3) g.stolen = null; // 다 먹음
      const PF = this.popFeast; // 🍿 팝콘이 쏟아진 지 6초 안: 근처(10칸) 동물이 먹으러 감 (밤엔 자다 깨서 · 이미 다른 일 중이면 그대로)
      if (PF && this.t - PF.t < 6 && g.feastSeen !== PF.id && !g.feast && !g.fetch && !g.stolen && !g.passenger && !g.roof && !g.ride && !g.riding && !g.bathGo && !g.bathing && !g.drink && !g.sip && !g.hunt && !PETS[g.kind].perch) this.startFeast(g, PF, clear, pass, free);
      if (g.passenger) this.carryStep(g, dt, d, spot, walkTo, free, clear); // 🦫 등에 태운 동안은 천천히 거닐기·멈춰 서기만
      else if (g.stolen && !g.stolen.eat) {
        // 🎣🐈 훔친 물고기를 입에 물고 집 앞으로 쏜살같이 도망 → 도착하면 앉아서 냠냠 (stolen.eat)
        // 곧장 달리면 물건에 막혀 맴돎 → 처음에 칸 길을 찾아 꺾이는 곳마다 따라감 (길이 없으면 그 자리에서 먹음)
        if (!g.stolen.leg) { const p = this.tilePath(g, door, pass, 40); g.stolen.leg = p ? Scene.leg(p) : clear(g, door.i, door.j) ? { i: door.i, j: door.j } : { i: g.i, j: g.j }; }
        g.tgt = g.stolen.leg; g.run = true; g.wait = 0; g.hunt = null; g.fishGo = null; g.chase = null;
        if (walkTo(g.tgt, 3.4)) {
          if (g.tgt.rest?.length) g.stolen.leg = Scene.nextLeg(g.tgt);
          else { g.tgt = null; g.stolen.eat = this.t; g.pose = 'sit'; g.wait = 3.2; }
        }
      } else if (g.feast) {
        // 🍿 팝콘 먹으러: 길 따라 가서(밤엔 느릿느릿) → 앉아 냠냠 (고개를 숙이는 칸이 있는 동물은 그 칸, 없으면 콕콕 끄덕) → 끝나면 하트 (밤이면 다시 자러)
        const E = g.feast;
        if (!E.eat) {
          g.tgt = E.leg; g.run = !owl; g.wait = 0; g.frame = null;
          if (walkTo(g.tgt, owl ? 1.0 : 3.0)) { if (g.tgt.rest?.length) E.leg = Scene.nextLeg(g.tgt); else { g.tgt = null; E.eat = this.t; face(g, E.i, E.j); } }
        } else {
          const h = this.t - E.eat, ef = Object.entries(EAT_F).find(([k]) => g.kind.startsWith(k))?.[1];
          g.pose = 'sit'; g.tgt = null; g.wait = 0;
          if (ef) g.frame = ef[Math.floor(h / 0.3) % ef.length]; else g.lift = Math.abs(Math.sin(h * 9)) * 0.5;
          if (this.t >= E.next) { this.nibblePop(iso.x(g.i, g.j) + (g.dir || 1) * 3, iso.y(g.i, g.j), 20); E.next = this.t + 0.45 + Math.random() * 0.3; }
          if (h > E.len) { g.feast = null; g.frame = null; g.lift = 0; g.pose = owl ? 'sit' : 'wag'; g.wait = owl ? 0.5 : 1.5 + Math.random(); this.popCorn(iso.x(g.i, g.j), iso.y(g.i, g.j) - 8, 'heart'); }
        }
      } else if (g.fetch) {
        // 하트 5개 강아지: 밭까지 뛰어가 작물을 물고 집 앞으로 돌아옴
        const F = g.fetch;
        g.tgt = F.carry ? F.back : F.to; g.run = true; g.wait = 0;
        if (walkTo(g.tgt, 3.2)) {
          if (!F.carry) F.carry = true;
          else { g.fetch = null; g.tgt = null; g.pose = 'wag'; g.wait = 2.5; g.react = { kind: 'gift', t: this.t }; }
        }
      } else if (B && !owl && (PETS[g.kind].hunt || g.kind.startsWith('dog')) && this.bubbles?.length && Math.random() < dt / 8 && this.chaseBubble(g, d, clear, pass, free)) { // 🫧 일꾼 옆에 있다가도 가끔(평균 5초에 한 번 살핌) 비눗방울 쫓기
      } else if (B) {
        // 하트 3개: 쉬는 일꾼 옆으로 걸어가 같이 앉거나(벤치) 낮잠(해먹)
        g.tgt = Math.hypot(B.i - g.i, B.j - g.j) > 0.05 ? B : null; g.run = false;
        if (!g.tgt || walkTo(B, 1.3)) { g.tgt = null; g.pose = B.nap ? 'nap' : 'sit'; g.wait = 1; face(g, B.wi, B.wj); }
      } else if (!g.roof && !g.tgt && (PETS[g.kind].climb ? (owl && !(g.awake > this.t)) || g.pose === 'nap' || g.bed || g.wantDeck : PETS[g.kind].deckOnly && !owl && (g.bed || g.wantDeck))) {
        // deckOnly(수달): 낮에 씻어 먹으러 웅덩이로만 (잠은 climb 이 아니라 굴 안에서)
        // 레서판다: 잘 때(낮잠·밤)는 집 앞까지 (막히면 돌아서) 걸어간 뒤 그루터기를 타고 위 단으로 (roofNap 이 이어서)
        // 판다: 계단 쪽 칸(climbFoot, 뒤집은 집은 반대 면)까지 걸어가 마루로 올라감
        // 판다 밤잠은 마루 대신 굴 입구에 기대서 (LEANS) — 집 앞(굴 쪽) 칸에서
        if (owl) g.wantDeck = false;
        const lean = owl && !!PETS[g.kind].leanNight && !!LEANS[d.id];
        const F = !lean && PETS[g.kind].climbFoot, fo = F && (d.flip ? [F[1], F[0]] : F);
        const foot = fo && free(d.i + fo[0] + 0.5, d.j + fo[1] + 0.5) ? { i: d.i + fo[0] + 0.5, j: d.j + fo[1] + 0.5 } : door;
        if (Math.hypot(foot.i - g.i, foot.j - g.j) > 0.05) {
          g.bed = true; g.wait = 0; g.run = false; g.pose = 'sit';
          const p = clear(g, foot.i, foot.j) ? null : this.tilePath(g, foot, pass);
          g.tgt = p ? Scene.leg(p) : { i: foot.i, j: foot.j };
        } else { g.bed = false; this.climbHome(g, d, foot, lean, g.wantDeck); g.wantDeck = false; }
      } else if (owl && !PETS[g.kind].hunt && !PETS[g.kind].climb && !g.roof && !g.drink && !g.ride && !g.bathGo && !(g.sipBase != null && g.wait > 0)) { // 🎡 밤 관람차 타러 가는 중이면 그대로 // 🦌 밤에 물 마시러 간 동안은 잠자리로 부르지 않음
        // 밤: 집 앞으로 걸어 돌아가 — 강아지는 개집 안 방석에서, 나머지는 집 앞에 엎드려 잠
        g.hunt = null; g.bed = false;
        if (g.inside) { g.tgt = null; g.pose = 'nap'; }
        else if (!g.sill && !g.shade && Math.hypot(door.i - g.i, door.j - g.j) > 0.05) { // 그늘로 들어가는 중이면 다시 나무 앞으로 부르지 않음
          // 곧장 못 가면(집 모서리 등) 돌아가는 길로 — 길은 처음 한 번만 찾고 꺾이는 곳마다 다음 구간으로
          g.run = false;
          if (!g.homeLeg || this.t - g.homeT > 0.5) {
            const p = clear(g, door.i, door.j) ? null : this.tilePath(g, door, pass);
            g.homeLeg = p ? Scene.leg(p) : { i: door.i, j: door.j };
          }
          g.homeT = this.t; g.tgt = g.homeLeg;
          if (walkTo(g.homeLeg, 1.3)) { g.homeLeg = Scene.nextLeg(g.homeLeg); g.tgt = g.homeLeg; }
        }
        else if (den && Math.hypot(sill.i - g.i, sill.j - g.j) > 0.05) { g.sill = true; g.tgt = sill; g.run = false; if (walkTo(sill, 1)) g.tgt = null; }
        else if (den) { g.tgt = null; g.sill = false; g.pose = 'sit'; g.inside = true; g.inAt = this.t; } // 문턱에서 몸이 사라지며 얼굴이 나타남
        else if (shade && Math.hypot(shade.i - g.i, shade.j - g.j) > 0.05) { g.shade = shade.base; g.tgt = shade; g.run = false; if (walkTo(shade, 1)) g.tgt = null; }
        // 🦌 밤에도 가끔(자는 동안 평균 2분에 한 번) 깨서 이슬 샘에 물 마시러 갔다가 다시 와서 잠 — 매 프레임 돌므로 dt 비례
        else if (PETS[g.kind].drinkSeq != null && g.pose === 'nap' && Math.random() < dt / 120 && this.goDrink(g, d, decor, pass)) g.shade = false;
        // 🎡 초저녁(RIDE.eve)엔 집 앞에서 자다가 가끔(평균 2분에 한 번) 깨서 불 켜진 관람차를 타러 감
        else if (ferris && eve && g.pose === 'nap' && Math.random() < dt / 120 && this.goRide(g, d, ferris, pass, free)) g.shade = false;
        else if (onsen && eve && g.pose === 'nap' && Math.random() < dt / 150 && this.goBath(g, d, onsen, pass, free)) g.shade = false; // ♨️ 초저녁 온천
        else { g.tgt = null; g.pose = 'nap'; g.wait = 2; }
      } else if (g.roof) {
        this.roofNap(g, dt, decor, owl, walkTo, face);
      } else if (g.hunt) {
        // 사냥: 웅크려 노리다 → 뛰어올라 → 날아서 → 앞발로 잡음
        const H = g.hunt;
        H.t += dt;
        if (H.ph === 'leap') {
          const u = Math.min(1, H.t / HUNT.leap[1]);
          g.i = H.from.i + (H.to.i - H.from.i) * u; g.j = H.from.j + (H.to.j - H.from.j) * u; g.lift = Math.sin(u * Math.PI) * (H.peak || 3.2);
          // 🫧 비눗방울: 가장 높이 뛴 순간 앞발로 톡
          if (H.bubble && !H.popped && u >= 0.5) { H.popped = true; if (this.bubbleReach(H.bubble, g)) { this.popBubble(H.bubble, false); this.onPetBubble?.(g.uid); } } // 앞발이 안 닿으면 그대로 날아감
        }
        if (H.t >= (H.quick && H.ph === 'stalk' ? 0.55 : HUNT[H.ph][1])) { // 비눗방울은 떠가니 오래 노리지 않음
          H.t = 0; g.lift = 0;
          const next = { stalk: 'launch', launch: 'leap', leap: 'catch', catch: null }[H.ph];
          if (next) H.ph = next; else { g.hunt = null; g.chase = null; g.pose = Math.random() < 0.5 ? 'wag' : 'sit'; g.wait = 1.5 + Math.random() * 2; }
        }
      } else if (g.jump) {
        // 🫧 강아지: 비눗방울 아래서 폴짝 뛰어 코로 톡
        const J = g.jump, u = Math.min(1, (J.t += dt) / 0.6);
        g.frame = 5; g.lift = Math.sin(u * Math.PI) * J.peak;
        if (!J.popped && u >= 0.5) { J.popped = true; if (this.bubbleReach(J.b, g)) { this.popBubble(J.b, false); this.onPetBubble?.(g.uid); } }
        if (u >= 1) { g.jump = null; g.frame = null; g.lift = 0; g.chase = null; g.pose = 'wag'; g.wait = 1.5 + Math.random() * 1.5; }
      } else if (this.fishCall && this.t - this.fishCall.t < 5 && PETS[g.kind].hunt && g.fishSeen !== this.fishCall.id && !g.chase && !g.ride && !g.bathGo && !g.drink && !g.fishGo && g.watch == null && this.goFish(g, this.fishCall, clear, pass, free)) { // 🎣 물고기 낚이면 구경하러
      } else if (g.wait > 0) {
        if (g.watch != null) { // 🎣 구경 중인 고양이: 그 낚시터에 일꾼이 앉아 있거나 오는 중이면 계속 지켜봄 · 낚시가 끝나면 조금 있다 일어남
          if (this.fishingAt$(g.watch)) g.wait = Math.max(g.wait, 1);
          else { g.watch = null; g.wait = Math.min(g.wait, 1 + Math.random() * 2); }
        }
        g.wait -= dt;
        // 레서판다 두 팔 든 채 걷기 · 판다 앞구르기: 그 칸들 동안 보는 쪽으로 나아감 (막히면 제자리)
        const M = PETS[g.kind].actMove;
        if (M && g.pose === 'wag' && !g.tgt && g.wagAt != null) {
          const f = this.actIdle(this.t - g.wagAt, PETS[g.kind], g);
          const v = M.v * dt * 0.7071 * (g.dir || 1), ni = g.i + v, nj = g.j - v;
          if (M.f.includes(f) && (PETS[g.kind].range != null ? ok(d, ni, nj) : free(ni, nj))) { g.i = ni; g.j = nj; }
        }
      } else if (!g.tgt && PETS[g.kind].hunt && !owl && this.state?.weather !== 'rain' && Math.random() < 0.12 && this.pickRoof(g, d, decor, free, clear)) {} // 고양이: 가끔 근처 지붕에 올라가 낮잠
      // 느긋한 동물(lazy, 판다)은 한 동작이 끝나도 대개 그 자리에서 다음 동작 — 걷는 건 가끔. noRun: 뛰지 않음
      else if (!g.tgt && PETS[g.kind].lazy && Math.random() < PETS[g.kind].lazy) rest(g);
      else if (!g.tgt && PETS[g.kind].drinkSeq != null && !owl && Math.random() < 0.18 && this.goDrink(g, d, decor, pass)) {} // 🦌 이슬 샘에 물 마시러
      else if (!g.tgt && ferris && !owl && Math.random() < RIDE.p && this.goRide(g, d, ferris, pass, free)) {} // 🎡 가끔 관람차 타러
      else if (!g.tgt && onsen && !owl && Math.random() < (g.kind !== 'gumiho' && g.kind !== 'dragon' ? BATH.p : ONSEN_FAST ? 1 : g.kind === 'dragon' ? DIP.p : GIRL.p) && this.goBath(g, d, onsen, pass, free)) {} // ♨️ 가끔 온천에 몸 담그러
      else if (!g.tgt && worldTree && !owl && Math.random() < 0.1) { // 🌳 가끔 세계수 그늘로 놀러 감
        const W = worldTree, side = Math.random() < 0.5, u = 0.4 + Math.random() * 3.2, v = 4.3 + Math.random() * 0.6;
        const p = this.tilePath(g, side ? { i: W.i + u, j: W.j + v } : { i: W.i + v, j: W.j + u }, pass);
        g.run = false; g.tgt = p ? Scene.leg(p) : spot(d, false, g); if (!g.tgt) rest(g);
      }
      else if (!g.tgt && !owl && (PETS[g.kind].hunt || g.kind.startsWith('dog')) && this.bubbles?.length && Math.random() < 0.5 && this.chaseBubble(g, d, clear, pass, free)) {} // 🫧 근처 비눗방울 쫓기
      else if (!g.tgt && PETS[g.kind].romp && (!owl || g.awake > this.t) && (g.dashNext || g.awake > this.t || Math.random() < PETS[g.kind].romp) && (g.tgt = romp(d, g))) {} // 🔮 가끔 질주
      else if (!g.tgt) { g.run = !PETS[g.kind].noRun && !PETS[g.kind].romp && Math.random() < 0.3; g.tgt = spot(d, g.run, g); if (!g.tgt) rest(g); }
      else {
        const di = g.tgt.i - g.i, dj = g.tgt.j - g.j, dist = Math.hypot(di, dj), step = (g.run ? (PETS[g.kind].runV || 3.2) * (PETS[g.kind].gallop ? this.dashV(g) : 1) : (PETS[g.kind].walkV || 1.3) * (PETS[g.kind].tip ? 0.92 + 0.16 * this.tipAir(g) : 1)) * dt; // 사뿐 걸음: 거의 고르게 미끄러지듯
        face(g, g.tgt.i, g.tgt.j);
        if (dist > 1e-6) { g.fi = di / dist; g.fj = dj / dist; }
        g.walkT = this.t;
        if (dist <= step && g.tgt.rest?.length) { g.i = g.tgt.i; g.j = g.tgt.j; g.tgt = Scene.nextLeg(g.tgt); } // 돌아가는 길의 꺾이는 곳
        else if (dist <= step) {
          g.i = g.tgt.i; g.j = g.tgt.j; g.tgt = null;
          // 도착하면: 고양이는 가끔 앞쪽 나비를 노림, 아니면 꼬리 흔들기 / 그냥 앉기 / 가끔 낮잠
          const to = { i: g.i + g.fi * 1.1, j: g.j + g.fj * 1.1 };
          if (g.chase && this.leapBubble(g, clear, pass, free)) {} // 🫧 비눗방울 밑에 닿으면 뛰어올라 톡
          else if (g.ride && this.boardFerris(g, decor)) {} // 🎡 승강장 앞에 닿으면 곤돌라를 기다림
          else if (g.bathGo && this.enterBath(g, decor)) {} // ♨️ 온천 앞에 닿으면 풍덩
          else if (g.fishGo) { face(g, g.fishGo.i, g.fishGo.j); g.watch = g.fishGo.uid; g.fishGo = null; g.pose = PETS[g.kind].actSeqs || Math.random() < 0.5 ? 'sit' : 'wag'; g.wait = 3 + Math.random() * 3; } // 🎣 낚시터 쪽 — 일꾼이 낚시를 마칠 때까지 끝까지 눌러앉아 지켜봄 (watch · 그래야 가끔 가로챔)을 보고 앉아 구경
          else if (PETS[g.kind].hunt && Math.random() < (owl ? 0.65 : 0.4) && ok(d, to.i, to.j) && clear(g, to.i, to.j)) {
            g.hunt = { ph: 'stalk', t: 0, from: { i: g.i, j: g.j }, to, bug: Math.random() < 0.5 ? '#ffffff' : '#ffd84a', fly: owl, miss: owl && Math.random() < 0.3 };
            face(g, to.i, to.j);
          } else if (g.drink && !decor.some((x) => x.id === 'dew-spring' && x.uid === g.drink.uid)) { g.drink = null; rest(g); // 가는 사이 샘을 치웠으면 그냥 쉼
          } else if (g.drink) { // 🦌 샘 앞에 닿으면 샘 쪽을 보고 물 마시기 동작을 한 번
            const D = PETS[g.kind]; g.i = g.drink.at.i; g.j = g.drink.at.j; g.sipBase = iso.y(g.drink.i + 0.5, g.drink.j + 0.5) + 0.01; face(g, g.drink.i, g.drink.j); g.drink = null;
            g.pose = 'wag'; g.seq = D.drinkSeq; g.wagAt = null; g.wait = D.actRest + D.actSeqs[D.drinkSeq].reduce((a, [, s]) => a + s, 0) + 0.3;
          } else rest(g);
        } else { g.i += (di / dist) * step; g.j += (dj / dist) * step; }
      }
      // 🧭 끼임 감지 (STUCK): 걸으려 하는데(walkT) 그 자리를 맴돌면 — 지붕·집 안·사냥처럼 제자리에서 하는 일은 빼고
      const S = (g.stuck ||= { t: this.t, i: g.i, j: g.j, n: 0 });
      const trying = g.tgt && this.t - (g.walkT || 0) < 0.3 && !g.roof && !g.scr && !g.inside && !g.hunt && !g.jump;
      if (!trying) { S.t = this.t; S.i = g.i; S.j = g.j; }
      else if (this.t - S.t > STUCK.t) {
        if (Math.hypot(g.i - S.i, g.j - S.j) < STUCK.d) {
          const p = !S.n++ && this.tilePath(g, door, pass, STUCK.path);
          if (p) g.tgt = Scene.leg(p);
          else { if (g.passenger) this.piggyOff(g, free); Object.assign(g, door, { tgt: null, run: false, homeLeg: null, stolen: null, feast: null, fetch: null, chase: null, fishGo: null, drink: null, sip: false, bathGo: null, ride: null }); rest(g); S.n = 0; }
        } else S.n = 0;
        S.t = this.t; S.i = g.i; S.j = g.j;
      }
      // 🪵 울타리 너머에 나가 있으면(예전에 뚫고 나갔거나 울타리를 새로 둘렀을 때) 집 앞으로 — 걸어서 돌아올 길이 없으면 밖에서 계속 맴돌기만 함
      if (!g.tgt && !g.mount && !g.passenger && !g.inside && !g.roof && !g.riding && !g.bathing && !B && this.t - (g.fenceChk || 0) > 5) {
        g.fenceChk = this.t;
        if (fenceLine(g, door) && !this.tilePath(g, door, pass, 40)) { Object.assign(g, door, { tgt: null, run: false }); rest(g); }
      }
      if (g.kind === 'deer' && g.hearts >= 5 && g.tgt) {
        g.flowerAcc = (g.flowerAcc || 0) + dt;
        if (g.flowerAcc > 0.8) { g.flowerAcc = 0; this.dropFlower(g.i, g.j); }
      }
      out.push(g);
    }
    for (const k of [...this.pets.keys()]) if (!live.has(k)) { const o = this.pets.get(k); if (o.riding) this.ferrisRiders?.delete(o.riding.k); if (o.bathing) this.bathers?.delete(o.bathing.k); if (o.passenger) this.piggyOff(o); if (o.mount?.c.passenger === o) o.mount.c.passenger = null; this.pets.delete(k); }
    return out;
  }
  // 🎡 관람차 타러 가기: 승강장 앞(관람차 발자국 앞쪽 둘레)의 빈칸 가운데 가까운 곳까지 돌아가는 길로
  // ♨️ 온천 목욕: 근처 펫이 가끔 온천 앞으로 와서 폴짝 뛰어들어 몸을 담그고(soak 초) 다시 나옴. 초저녁(RIDE.eve)엔 집 앞에서 자다가도 가끔
  goBath(g, d, W, pass, free) {
    if ((g.bathAgain || 0) > this.t || PETS[g.kind].flock || d.id.startsWith('tree-') || g.roof || g.hunt || g.fetch || g.inside || g.ride || g.riding) return false;
    const n = footOf(W.id), c = centerOf(W);
    if (Math.hypot(c.i - (d.i + 0.5), c.j - (d.j + 0.5)) > BATH.near) return false;
    g.bathAgain = this.t + 20;
    const others = [...this.pets.values()].filter((o) => o !== g && (o.bathing || (o.bathGo && this.t - o.bathGo.t < 60))).map((o) => (o.bathing || o.bathGo).at);
    if (others.length >= BATH.max) return false;
    const spots = (g.kind === 'dragon' ? [0.45, 1.15] : [0.45]).flatMap((e) => [0.5, 1.5, 2.5].flatMap((k) => [[n + e, k, e], [k, n + e, e]]))
      .map(([a, b, e]) => ({ i: W.i + a, j: W.j + b, e })).filter((p) => free(p.i, p.j) && !others.some((o) => Math.hypot(o.i - p.i, o.j - p.j) < 0.5))
      .sort((a, b) => Math.hypot(a.i - g.i, a.j - g.j) - Math.hypot(b.i - g.i, b.j - g.j));
    if (g.kind === 'gumiho' || g.kind === 'dragon') { // 🦊 뛰어오를 바위에서 가까운 자리부터 · 🐉 나올 때 딛는 앞 바위에서 가까운 자리부터
      const q = onsenPt(iso.x(c.i, c.j), this.gy(c.i, c.j), W.flip ? -1 : 1, g.kind === 'dragon' ? DIP.edge : GIRL.rock), far = (p) => Math.hypot(iso.x(p.i, p.j) - q.x, this.gy(p.i, p.j) - q.y) + (g.kind === 'dragon' && p.e < 1 ? 1e3 : 0); /* 아기 용은 엎어질 자리라 바위에서 한 걸음 떨어진 땅부터 */ spots.sort((a, b) => far(a) - far(b));
    }
    for (const at of spots) {
      const p = this.tilePath(g, at, pass, BATH.path);
      if (!p && Math.hypot(at.i - g.i, at.j - g.j) > 0.5) continue;
      g.bathGo = { uid: W.uid, at, t: this.t }; g.run = false; g.wait = 0; g.pose = 'sit';
      g.tgt = p ? Scene.leg(p) : { i: at.i, j: at.j };
      return true;
    }
    return false;
  }
  // 온천 앞에 닿으면: 빈자리(ONSEN.seats) 중 가까운 곳으로 뛰어듦
  enterBath(g, decor) {
    const R = g.bathGo; g.bathGo = null;
    const W = decor.find((x) => x.uid === R.uid);
    if (!W || this.edit || Math.hypot(R.at.i - g.i, R.at.j - g.j) > 0.3) return false;
    const bathers = (this.bathers ||= new Map()), m = W.flip ? -1 : 1, c = centerOf(W), cx = iso.x(c.i, c.j), cy = this.gy(c.i, c.j);
    const gx = iso.x(R.at.i, R.at.j), gy = this.gy(R.at.i, R.at.j);
    if (g.kind === 'gumiho' && this.spriteImgs['img-tree-gumiho-bath'] && !bathers.has('girl')) { // 🦊 구미호는 여자아이로 변신해 바위에 앉아 족욕
      const way = girlStones(ONSEN.ax + (iso.x(R.at.i, R.at.j) - cx) * m / ONSEN.K, ONSEN.ay + (this.gy(R.at.i, R.at.j) - cy) / ONSEN.K);
      g.bathing = { uid: W.uid, k: 'girl', girl: true, t0: this.t, dur: girlSoak(), at: R.at, way, hops: way.length + 1 }; g.bathing.span = girlSpan(g.bathing.dur, g.bathing.hops); bathers.set('girl', g); g.tgt = null; g.pose = 'sit'; g.wait = 0; g.dir = m; return true;
    }
    const taken = (k) => bathers.get(k)?.bathing?.k === k;
    if (g.kind === 'dragon') { // 🐉 아기 용은 혼자 돌진했다가 간보고 들어감 (dragon-bath.js). 누가 그 자리에 있으면 다음에
      if (!this.spriteImgs['img-tree-dragon-bath'] || taken('dragon') || taken(DIP.seat)) return false;
      const n = dipLoops(); g.bathing = { uid: W.uid, k: 'dragon', dragon: true, t0: this.t, n, span: dipSpan(n), at: R.at, dir: -m }; bathers.set('dragon', g); g.tgt = null; g.pose = 'sit'; g.wait = 0; g.dir = m; return true;
    }
    const free = ONSEN.seats.map((p, k) => ({ k, p: onsenPt(cx, cy, m, p) })).filter(({ k }) => !taken(k) && !(k === DIP.seat && taken('dragon')))
      .sort((a, b) => Math.hypot(a.p.x - gx, a.p.y - gy) - Math.hypot(b.p.x - gx, b.p.y - gy));
    if (!free.length) return false;
    const k = free[0].k;
    g.bathing = { uid: W.uid, k, t0: this.t, dur: BATH.soak[0] + Math.random() * (BATH.soak[1] - BATH.soak[0]), at: R.at };
    bathers.set(k, g);
    g.tgt = null; g.pose = 'sit'; g.wait = 0; g.dir = Math.random() < 0.5 ? 1 : -1;
    return true;
  }
  // 목욕 중: 뛰어들기(hop) → 담그기(dur) → 뛰어나오기(hop). 그동안 땅에선 안 보이고 온천이 그림. 온천을 치우거나 꾸미기를 켜면 바로 나옴
  bathStep(g, decor) {
    const B = g.bathing, u = this.t - B.t0, gone = this.edit || !decor.some((x) => x.uid === B.uid);
    if (!gone && u < (B.span ?? B.dur + BATH.hop * 2)) { g.i = B.at.i; g.j = B.at.j; return 'bath'; }
    this.bathers?.delete(B.k);
    g.bathing = null; g.bathAgain = this.t + (ONSEN_FAST ? 6 : BATH.again);
    Object.assign(g, B.at, { tgt: null, hunt: null, lift: 0, run: false, pose: 'wag', wait: 2.5 });
    if (B.dir) g.dir = B.dir;
    if (!gone) g.react = { kind: 'pat', t: this.t }; // 개운해서 하트 퐁퐁
    return false;
  }
  // ♨️ 온천: 담근 펫(물 위로 위쪽만, 둘레에 물결) · 뛰어들고 나오는 펫 · 모락모락 김 (겨울·밤엔 더 짙게)
  drawOnsen(d, x, y) {
    const ctx = this.ctx, t = this.t, m = d.flip ? -1 : 1;
    const fg = this.bathers?.get('girl'), FB = fg?.bathing?.uid === d.uid && fg.bathing, FS = FB && girlAt(t - FB.t0, FB.dur, FB.hops); // 🦊 바위 위면 물속 펫들보다 먼저, 땅·공중이면 맨 나중에
    const girl = () => drawFoxGirl(ctx, this.spriteImgs['img-tree-gumiho-bath'], FS, { gx: iso.x(FB.at.i, FB.at.j), gy: this.gy(FB.at.i, FB.at.j), P: onsenPt(x, y, m, GIRL.seat), R: onsenPt(x, y, m, GIRL.rock), way: FB.way.map((p) => onsenPt(x, y, m, p)), m, t, drops: sweatAt(t - FB.t0, FB.dur, FB.hops), fox: (a, b, f, dir) => this.drawRider({ kind: fg.kind, dir }, a, b, 1, f) });
    const onRock = FS && ['rock', 'down', 'seat', 'up'].includes(FS.at); if (onRock) girl();
    const dg = this.bathers?.get('dragon'), DB = dg?.bathing?.uid === d.uid && dg.bathing, DS = DB && dipAt(t - DB.t0, DB.n); // 🐉 물가에 있는 동안은 구미호 바로 앞, 땅·공중이면 맨 나중에
    const dragon = () => drawDragonBath(ctx, this.spriteImgs['img-tree-dragon-bath'], DS, { u: t - DB.t0, gx: iso.x(DB.at.i, DB.at.j), gy: this.gy(DB.at.i, DB.at.j), pt: (p) => onsenPt(x, y, m, p), m, t, say: bathWords(), dragon: (a, b, f, dir, rot = 0) => { ctx.save(); ctx.translate(a, b); ctx.rotate(rot * dir); this.drawRider({ kind: dg.kind, dir }, 0, 0, 1, f % 100); ctx.restore(); } });
    const inPond = DS && ['under', 'hot', 'blow', 'toe', 'slide', 'soak'].includes(DS.at); if (inPond) dragon();
    for (const [k, g] of this.bathers || []) {
      const B = g.bathing;
      if (!B || B.girl || B.dragon || B.k !== k || B.uid !== d.uid) continue;
      const u = t - B.t0, sp = onsenPt(x, y, m, ONSEN.seats[k]), box = this.sitBox(g.kind), dip = box.h * BATH.sink;
      const ox = sp.x - (g.dir < 0 ? -box.cx : box.cx);
      const hop = u < BATH.hop ? u / BATH.hop : u > B.dur + BATH.hop ? 1 - (u - B.dur - BATH.hop) / BATH.hop : null;
      if (hop != null) { // 땅 ↔ 물: 포물선으로 폴짝 (끝에선 물에 잠긴 깊이까지)
        const gx = iso.x(B.at.i, B.at.j), gy = this.gy(B.at.i, B.at.j), e = hop * hop * (3 - 2 * hop);
        const hx = gx + (ox - gx) * e, hy = gy + (sp.y + dip * e - gy) * e - Math.sin(hop * Math.PI) * 8;
        ctx.save(); if (hop > 0.7) { ctx.beginPath(); ctx.rect(hx - 30, hy - 60, 60, sp.y - (hy - 60)); ctx.clip(); }
        this.drawRider(g, hx, hy, 1, 5); ctx.restore();
        continue;
      }
      const bob = Math.sin(t * 1.6 + k) * 0.35;
      ctx.save(); ctx.beginPath(); ctx.rect(sp.x - 30, sp.y - 60, 60, 60); ctx.clip();
      this.drawRider(g, ox, sp.y + dip + bob, 1, 8); ctx.restore();
      // 물결: 몸 둘레 고리 + 천천히 퍼지는 고리
      const rw = box.w * 0.5;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 0.45;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, rw, rw * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      const q = (t * 0.45 + k * 0.37) % 1;
      ctx.globalAlpha = 0.5 * (1 - q); ctx.beginPath(); ctx.ellipse(sp.x, sp.y, rw + q * 6, (rw + q * 6) * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // 대나무 관 물줄기: 그림 위로 반짝이는 물살이 흘러내리고, 떨어진 곳에서 물방울이 튀고 동그란 물결이 퍼짐
    {
      const [a, b, e] = ONSEN.spout.map((p) => onsenPt(x, y, m, p));
      const at = (u) => ({ x: (1 - u) ** 2 * a.x + 2 * u * (1 - u) * b.x + u * u * e.x, y: (1 - u) ** 2 * a.y + 2 * u * (1 - u) * b.y + u * u * e.y });
      ctx.save(); ctx.lineCap = 'round';
      for (let n = 0; n < 4; n++) { // 흘러내리는 물살 (아래로 갈수록 빨라짐)
        const u0 = ((t * 1.6 + n / 4) % 1) ** 1.4, u1 = Math.min(1, u0 + 0.12), p0 = at(u0), p1 = at(u1);
        ctx.strokeStyle = `rgba(255,255,255,${0.75 - u0 * 0.3})`; ctx.lineWidth = 0.55;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      for (let n = 0; n < 6; n++) { // 튀는 물방울: 떨어진 곳에서 작은 포물선
        const u = (t * 1.3 + n / 6) % 1, ang = hash(n, Math.floor(t * 1.3 + n / 6), 11) * Math.PI * 2, r = 1.2 + u * 3.2;
        ctx.globalAlpha = 0.85 * (1 - u); ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(e.x + Math.cos(ang) * r, e.y + Math.sin(ang) * r * 0.4 - Math.sin(u * Math.PI) * 2.5, 0.35, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.4;
      for (let n = 0; n < 3; n++) { // 퍼지는 물결 고리
        const q = (t * 0.7 + n / 3) % 1, r = 1 + q * 7;
        ctx.globalAlpha = 0.6 * (1 - q); ctx.beginPath(); ctx.ellipse(e.x, e.y + 0.5, r, r * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (FS && !onRock) girl(); if (DS && !inPond) dragon();
    // 김: 물 위 아무 데서나 피어올라 커지며 흩어짐
    const [wx, wy, rx, ry] = ONSEN.water, c = onsenPt(x, y, m, [wx, wy]), K = ONSEN.K, winter = this.season === 'winter';
    const N = winter ? 16 : 10;
    ctx.save();
    for (let n = 0; n < N; n++) {
      const cyc = t * 0.16 + n / N, z = Math.floor(cyc), u = cyc - z;
      const ang = hash(z, n, 3) * Math.PI * 2, r = Math.sqrt(hash(n, z, 7)) * 0.85;
      const px = c.x + Math.cos(ang) * rx * K * r + Math.sin(u * 3 + n) * 2.5, py = c.y + Math.sin(ang) * ry * K * r - u * 18;
      ctx.globalAlpha = Math.sin(u * Math.PI) * (winter ? 0.3 : 0.2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, py, 2 + u * 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // 🏛️ 새 랜드마크 구경(마을 소식 → 모달): 실제 그리기 코드(drawOnsen·drawFireworks·drawFerris)를 작은 캔버스에 그대로 돌림.
  // 농장에 없어도 되게 가짜 장식(uid -9)·가짜 펫을 쓰고, 그리는 동안만 ctx·불꽃·목욕·관람차 탑승 상태를 구경용으로 바꿔 끼움
  drawShowcase(cv, id, dt) {
    const SHOW = { onsen: { k: 3.3, fy: 0.62, zoom: 1.25, sky: ['#bfe3ff', '#eef8ff'] }, 'fireworks-hill': { k: 2.85, fy: 0.93, sky: ['#0b1030', '#2b2f60'], night: true }, 'ferris-wheel': { k: 2.55, fy: 0.9, zoom: 1.2, sky: ['#ffd7a3', '#fff3df'] }, observatory: { k: 2.6, fy: 0.86, sky: ['#070b26', '#252c62'], night: true }, ...MINI_SHOW, ...FEAT_SHOW }[id];
    const F = FEAT_SHOW[id];
    if (!SHOW || !this.sp?.[F?.need || id]) return; // 그림을 아직 못 불러왔으면 (화면이 막 열릴 때) 다음 프레임에
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, dpr = W / (cv.clientWidth || W);
    const S = (this.showcase ||= { fw: { shells: [], sparks: [], flash: [] }, fwShow: { [-9]: Infinity }, bathers: new Map(), riders: new Map() });
    const keep = { ctx: this.ctx, edit: this.edit, fw: this.fw, fwShow: this.fwShow, bathers: this.bathers, ferrisRiders: this.ferrisRiders, ferrisLit: this.ferrisLit, ferrisLitT: this.ferrisLitT, obs: this.obs, obsTgt: this.obsTgt, obsCv: this.obsCv,
      prismLift: this.prismLift, prismFlashT: this.prismFlashT, bubbles: this.bubbles, bubbleNext: this.bubbleNext, bubblePops: this.bubblePops, rainClouds: this.rainClouds, skyLanterns: this.skyLanterns, lanternNext: this.lanternNext, nutPops: this.nutPops, fishPops: this.fishPops }; // 구경 칸이 쓰는 동안 화면 농장 것을 맡아 둠
    const d = { id, i: 0, j: 0, uid: -9, flip: false }, n = F ? F.n : footOf(id), c = F ? { i: F.c[0], j: F.c[1] } : centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j), t = this.t;
    Object.assign(this, { ctx, edit: false, fw: S.fw, fwShow: S.fwShow, bathers: S.bathers, ferrisRiders: S.riders });
    if (MINI_SHOW[id]?.winter && this.season !== 'winter') { keep.sp = this.sp; this.sp = this.winterWorkerSp(); } // ❄️ 겨울 특선 구경은 일꾼도 털모자·목도리 차림
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, SHOW.sky[0]); sky.addColorStop(1, SHOW.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      const k = SHOW.k * dpr * Math.min(1, (cv.clientWidth || 600) / 600 * 1.3, (cv.clientHeight || 320) / 320) * (SHOW.zoom || 1); // 600×320 기준 배율 (작은 칸이면 줄임), zoom: 나란히 놓인 작은 칸에서 더 크게
      // 🐾 펫 구경: 카메라가 펫을 따라 다가감 (지난 그림의 펫 자리 M.cam 쪽으로 z배 확대)
      const cam = F?.cam && S.feat?.[id]?.cam, kz = k * (cam?.z || 1), cx = cam ? x + (cam.x - x) * cam.p : x, cy = cam ? y + (cam.y - y) * cam.p : y;
      ctx.setTransform(kz, 0, 0, kz, W / 2 - cx * kz, H * SHOW.fy - cy * kz);
      // 땅: 농장과 같은 타일로 둘레 E칸까지 작은 섬. 온천은 둘레에 돌바닥, 관람차는 둘레에 흙길, 불꽃 언덕은 풀밭 (꽃이 섞임)
      const E = 3, { tileWidth: TWs, pad } = this.tileMeta || {}, f = 32 / (TWs || 32);
      const rim = { onsen: 'stone', 'ferris-wheel': 'path', observatory: 'stone' }[id];
      const ts = MINI_SHOW[id]?.winter ? 'winter' : this.season; // ❄️ 겨울 특선은 지금 계절과 상관없이 겨울 바닥 (눈밭·얼음)
      const ice = id === 'ice-fishing'; // 🎣 얼음 낚시터는 꽁꽁 언 물 위 — 가운데는 얼음(한 단 낮음), 바깥 한 줄만 눈 덮인 둑
      for (let sum = -2 * E; sum <= 2 * (n + E); sum++) for (let i = -E; i < n + E; i++) {
        const j = sum - i;
        if (j < -E || j >= n + E) continue;
        const inFoot = i >= 0 && j >= 0 && i < n && j < n, near = i >= -1 && j >= -1 && i <= n && j <= n;
        const pond = ice && i >= 1 - E && j >= 1 - E && i < n + E - 1 && j < n + E - 1;
        const type = F ? F.tile?.(i, j) || 'grass' : pond ? 'water' : rim && near && !inFoot ? (rim === 'stone' ? (hash(i, j, 31) < 0.3 ? 'stone' : 'stone-quad') : 'path') : 'grass';
        let name = this.tileImage(type, i + 37, j + 37); // 숲 그늘 밖 자리로 옮겨 꽃 무늬도 고름
        let c = this.tileCanvas(name, ts);
        if (!c) { name = type; c = this.tileCanvas(name, ts); }
        if (!c) continue;
        const g = name.includes('-flat-') ? 0.35 : 0, tw = c.width / this.tileK, th = c.height / this.tileK, sink = GRID_TILES && name === 'water' ? 7 * f : 0;
        ctx.drawImage(c, iso.x(i, j) - (TWs / 2 + pad) * f - g, iso.y(i, j) - pad * f - g / 2 + sink, tw + g * 2, th + g);
      }
      if (id === 'onsen') {
        // 둘은 느긋하게 담그고 있고, 고양이는 10초마다 폴짝 들어갔다 나옴
        const cyc = 10, c0 = Math.floor(t / cyc) * cyc, at = { i: 1.5, j: n + 0.45 };
        S.bathers.clear();
        const mk = (kind, k, dir, B) => { const g = { kind, dir, bathing: { uid: -9, k, at, ...B } }; S.bathers.set(k, g); return g; };
        mk('capybara', 1, 1, { t0: -1e9, dur: 2e9 }); mk('otter', 3, -1, { t0: -1e9, dur: 2e9 });
        const cat = mk('cat-orange', 0, 1, { t0: c0, dur: cyc - 2 * BATH.hop - 2.5 });
        if (t - c0 >= cyc - 2.5) S.bathers.delete(0); // 다 나왔으면 온천에선 빼고 땅에 앉은 모습만 (겹쳐 두 마리로 보이지 않게)
        this.drawSprite('onsen', x, y);
        this.drawOnsen(d, x, y);
        if (t - c0 >= cyc - 2.5) this.drawRider(cat, iso.x(at.i, at.j), iso.y(at.i, at.j), 1, 8);
      } else if (id === 'fireworks-hill') {
        this.drawSprite('fireworks-hill', x, y);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(10,14,44,.42)'; ctx.fillRect(0, 0, W, H); ctx.restore(); // 밤
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const lp of FIREWORKS.lamps) {
          const q = fwPt(x, y, 1, lp), g = ctx.createRadialGradient(q.x, q.y, 0.5, q.x, q.y, 9);
          g.addColorStop(0, 'rgba(255,200,110,.7)'); g.addColorStop(1, 'rgba(255,160,60,0)');
          ctx.fillStyle = g; ctx.fillRect(q.x - 9, q.y - 9, 18, 18);
        }
        ctx.restore();
        this.drawFireworks(dt, [{ d, x, y }], 1);
      } else if (id === 'observatory') this.drawObservatoryShow(S, d, x, y, dt, W, H);
      else if (F) this.drawFeatShow(id, (S.feat ||= {}), dt, W, H, dpr);
      else if (MINI_SHOW[id]) this.drawMiniShow(id, (S.mini ||= {}), x, y + (id === 'ice-fishing' ? 7 : 0), dt, W, H); // 🎣 한 단 낮은 얼음 위 (decorDip 과 같음)
      else {
        // 세 마리가 곤돌라에 타고 빙글 (탄 지 30초째로 고정 → 내리지 않음)
        S.riders.clear();
        for (const [kind, k] of [['panda', 0], ['fox', 3], ['rabbit-white', 5]]) S.riders.set(k, { kind, dir: 1, riding: { k, t0: t - 30 } });
        this.drawSprite('ferris-wheel', x, y);
      }
    } finally {
      Object.assign(this, keep);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
  // 🎁 0.12.0 새 기능 구경 (FEAT_SHOW): 기능 하나를 되풀이하는 짧은 장면. 그림은 화면 농장과 같은 그리기 함수(drawSprite·drawStressBadge·drawCareBadge·drawFrontierSign·drawPet)
  drawFeatShow(id, S, dt, W, H, dpr) {
    const ctx = this.ctx, now = this.t, M = (S[id] ||= {}), P = (i, j) => ({ x: iso.x(i, j), y: iso.y(i, j) });
    const ease = (q) => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q); };
    const items = [], put = (i, j, f) => items.push({ b: iso.y(i, j), f }), flush = () => { items.sort((a, b) => a.b - b.b); for (const o of items) o.f(); items.length = 0; };
    const sprite = (name, i, j, n = 1) => { const c = P(i + n / 2, j + n / 2); put(i + n / 2, j + n / 2, () => this.drawSprite(name, c.x, c.y)); };
    const walker = (from, to, q) => ({ i: from[0] + (to[0] - from[0]) * q, j: from[1] + (to[1] - from[1]) * q });
    const faceOf = (from, to) => { const dx = (to[0] - from[0]) - (to[1] - from[1]), dy = (to[0] - from[0]) + (to[1] - from[1]); return Math.abs(dx) * 2 > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); };
    const hearts = (x, y, q) => { for (let k = 0; k < 5; k++) this.drawHeart(x + (k - 2) * 3 + Math.sin((q + k) * 9) * 0.8, y - q * 14 - (k % 2) * 3, 1.3 + q * 0.5, 1 - q * q); };
    if (id === 'f-frontier') { // 🗺️ 안개 속 🚧 팻말 → 공사(뚝딱뚝딱, 남은 시간이 빠르게 줄어듦) → 안개가 뒤로 밀려 걷히며 호숫가·해바라기 들판이 드러남 (12초)
      const u = now % 12, lake = FRONTIER_BY_ID.lake, meadow = FRONTIER_BY_ID.meadow;
      for (const [i, j] of [[1, -1], [2, -1], [2, -2], [3, -2], [1, -2], [3, -3], [0, -1]]) sprite('sunflower-bed', i, j);
      sprite('hay-bales', 4, 2); sprite('flower-bed', 0, 3); sprite('flower-bed', 3, 4);
      flush();
      if (u >= 6 && u < 11.4) { // 드러난 뒤: 물결 반짝 · 들판 이름표
        const a = Math.min(1, (u - 6) / 0.6, (11.4 - u) / 0.4);
        for (let k = 0; k < 4; k++) { const ph = (now * 0.7 + k * 0.27) % 1, q = P(-1.6 + k * 0.5, 1.2 - k * 0.9 + ph * 0.6); this.drawTwinkle(q.x, q.y, 2 * Math.sin(ph * Math.PI), 0.9 * a); }
        ctx.save(); ctx.globalAlpha = a;
        const l = P(-1.2, 0.6), m = P(0.9, -1.6);
        this.drawPill(l.x, l.y - 4, `${lake.emoji} ${tr(lake.name)} 💧 +5%`, 'good', 10);
        this.drawPill(m.x, m.y - 26, `${meadow.emoji} ${tr(meadow.name)} ☀️ +5%`, 'good', 10);
        ctx.restore();
      }
      // 🌫️ 안개: 경계(i+j<2) 너머를 뭉게구름으로 덮음. 걷힐 땐 뒤(화면 위)로 밀리며 옅어짐
      const fa = u < 4.5 ? 1 : u < 7 ? 1 - ((u - 4.5) / 2.5) ** 2 : u < 11 ? 0 : u - 11, lift = u < 4.5 ? 0 : u < 7 ? 1 - (1 - (u - 4.5) / 2.5) ** 3 : 1;
      if (fa > 0) {
        ctx.save();
        for (let i = -5; i <= 6; i++) for (let j = -5; j <= 6; j++) {
          if (i + j > 1 || i + j < -9) continue;
          const h = hash(i, j, 77), q = P(i + 0.5 + (h - 0.5) * 0.6, j + 0.5), r = 15 + h * 9 + (i + j === 1 ? -3 : 0);
          const x = q.x + (q.x - P(2, 2).x) * 0.25 * (u >= 11 ? 0 : lift), y = q.y - 46 * (u >= 11 ? 0 : lift) - 4 + Math.sin(now * 0.6 + h * 6) * 1.2;
          const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
          g.addColorStop(0, `rgba(250,251,253,${0.96 * fa})`); g.addColorStop(0.7, `rgba(242,245,250,${0.8 * fa})`); g.addColorStop(1, 'rgba(240,244,250,0)');
          ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        ctx.restore();
      }
      if (u < 4.5 || u >= 11) { // 🚧 팻말: 처음엔 '개척', 누르면 🔨 공사 (남은 시간이 빨리 감기)
        const s = P(1.25, 0.95), build = u >= 1.2 && u < 4.5;
        ctx.save(); ctx.globalAlpha = u >= 11 ? u - 11 : Math.min(1, (4.5 - u) / 0.3);
        this.drawFrontierSign({ ...lake, dir: 'north', st: build ? 'building' : 'open', done: Date.now() + lake.hours * 3600_000 * (1 - (u - 1.2) / 3.3) }, s.x, s.y);
        ctx.restore();
      }
      if (u >= 4.5 && u < 6.5) for (let k = 0; k < 7; k++) { const h = hash(k, 3, 19), q = P(-2 + h * 5, -1.5 + hash(k, 5, 23) * 2.5), v = (u - 4.5) / 2; this.drawTwinkle(q.x, q.y - v * 10, 2.4 * Math.sin(Math.min(1, v * 1.4) * Math.PI), 0.95); }
    } else if (id === 'f-pens') { // 😣 세 변이 닭장에 막힌 목장 💢 −20% → 🪄 한 번에 풀기 화살표 → 꽃밭 옆 빈자리로 슥 → 🌿 +15% (11초)
      const u = now % 11, A = [1, 1], B = [1, 4];
      for (const [i, j] of [[0, 1], [0, 2], [3, 1], [3, 2], [1, 0], [2, 0]]) sprite('chicken-coop', i, j);
      for (const [i, j] of [[0, 4], [0, 5], [3, 4], [3, 5]]) sprite('flower-bed', i, j);
      sprite('sunflower-bed', 1, 6); sprite('sunflower-bed', 2, 6);
      const mv = ease((u - 5) / 1.2), at = walker(A, B, mv), c = P(at.i + 1, at.j + 1);
      put(at.i + 1, at.j + 1, () => this.drawSprite('cow-pen', c.x, c.y));
      if (u >= 3.5 && u < 5) { const g = P(B[0] + 1, B[1] + 1); ctx.save(); ctx.globalAlpha = 0.35 * Math.min(1, (u - 3.5) / 0.4); this.drawSprite('cow-pen', g.x, g.y); ctx.restore(); }
      flush();
      const top = c.y - UP_BADGE_Y['cow-pen'] + 2;
      if (u < 5) { this.drawStressBadge(c.x, top, 1); this.drawPill(c.x, top - 12, '💢 −20%', true, 10); }
      if (u >= 3.5 && u < 5.2) { // 🪄 옮길 자리 화살표 (점선이 자라남)
        const a = P(A[0] + 1, A[1] + 1), b = P(B[0] + 1, B[1] + 1), q = ease((u - 3.5) / 0.8), ex = a.x + (b.x - a.x) * q, ey = a.y - 6 + (b.y - a.y) * q;
        ctx.save(); ctx.strokeStyle = '#f4b400'; ctx.fillStyle = '#f4b400'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 2]); ctx.lineDashOffset = -now * 12;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 6); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
        const ang = Math.atan2(b.y - a.y, b.x - a.x); ctx.translate(ex, ey); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-3, -3); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill(); ctx.restore();
        this.drawPill(a.x - 34, a.y - 6, `🪄 ${t('한 번에 풀기')}`, false, 10);
      }
      if (u >= 6.4) {
        const a = Math.min(1, (u - 6.4) / 0.4);
        ctx.save(); ctx.globalAlpha = a; this.drawPill(c.x, top - 2, '🌿 +15%', 'good', 11); ctx.restore();
        for (let k = 0; k < 3; k++) { const ph = (now * 0.8 + k / 3) % 1; this.drawTwinkle(c.x - 22 + k * 22, c.y - 30 - ph * 8, 2 * Math.sin(ph * Math.PI), 0.9 * a); }
      }
    } else if (id === 'f-mastery') { // ⭐ 아홉 칸 옥수수를 1초마다 한 칸씩 거둠 → 횟수 19,995 → 20,004, 20,000 번째에 3등급 (10초)
      const u = now % 10, done = Math.floor(u / 0.9), cnt = 19995 + Math.min(9, done), up = cnt >= 20000;
      for (let k = 0; k < 9; k++) {
        const i = k % 3, j = Math.floor(k / 3), c = P(i + 0.5, j + 0.5), cut = k < done, since = u - (k + 1) * 0.9;
        if (!cut) put(i + 0.5, j + 0.5, () => this.drawSprite('crop-corn-4', c.x, c.y + 3));
        else if (since < 0.6) { const q = since / 0.6; this.drawTwinkle(c.x, c.y - 6 - q * 10, 2.5, 1 - q); } // 거둔 자리: 반짝이며 위로
      }
      flush();
      const top = P(1.5, 1.5), y0 = top.y - 46, a = u > 9.5 ? (10 - u) / 0.5 : 1;
      ctx.save(); ctx.globalAlpha = a;
      this.drawPill(top.x, y0, `🌽 ${cnt.toLocaleString()}`, null, 10);
      for (let k = 0; k < 5; k++) { // 별 다섯 칸: 둘은 이미, 셋째는 2만 번에 톡 커지며 채워짐
        const on = k < 2 || (k === 2 && up), pop = k === 2 && up ? Math.max(0, 1 - (u - 4.5) / 0.5) : 0, R = 4.2 * (1 + pop * 0.6), x = top.x + (k - 2) * 10, y = y0 + 13;
        this.drawStarShape(x, y, R + 1.2, 0, on ? '#7a4a0c' : 'rgba(150,125,90,.35)');
        if (on) this.drawStarShape(x, y, R, 0, '#ffc72c');
      }
      if (up && u < 8.5) this.drawPill(top.x, y0 + 28, '⭐ 3 · +60%', 'good', 10);
      ctx.restore();
    } else if (id === 'f-seedlab') { // 🧬 종자 연구소: 🌱 씨앗 절약과 🧺 품종 개량이 번갈아 한 단계씩 오름 (8초)
      sprite('seed-lab', 1, 1, 2); sprite('flower-pot', 0.2, 3.1); sprite('flower-pot', 3.3, 0.4);
      flush();
      const u = now % 8, c = P(2, 2), y0 = c.y - 47, save = u < 4, q = (u % 4);
      for (let k = 0; k < 3; k++) { const ph = (now * 0.5 + k * 0.33) % 1; this.drawTwinkle(c.x - 14 + k * 14, c.y - 30 - ph * 16, 2.2, Math.sin(ph * Math.PI)); }
      ctx.save(); ctx.globalAlpha = Math.min(1, q / 0.4, (4 - q) / 0.4);
      this.drawPill(c.x, y0, save ? (q < 2 ? '🌱 −8%' : '🌱 −12%') : (q < 2 ? '🧺 +10%' : '🧺 +15%'), q < 2 ? null : 'good', 11);
      ctx.restore();
    } else if (id === 'f-master') { // 👑 명인 전용 꾸미기 셋이 화면 농장과 같은 그리기로 움직임 (미끄럼 한 바퀴 ≈ 11초)
      const it = [], push = (b, f) => it.push({ b, f });
      const slide = { id: 'watermelon-slide', uid: -71, i: 0, j: 2, flip: false }, cat = { id: 'tomato-catapult', uid: 3, i: 3, j: 0, flip: false }, rk = { id: 'carrot-rocket', uid: 5, i: 0.4, j: 0.2, flip: false }; // 로켓은 둘 사이 뒤쪽
      const at = (d) => { const c = centerOf(d), n = footOf(d.id); return { x: iso.x(c.i, c.j), y: iso.y(c.i, c.j), base: n > 1 ? iso.y(d.i + n, d.j + n) - 4 : iso.y(c.i, c.j) }; };
      // 🍉 미끄럼틀 + 타는 일꾼 (seatPose 가 장식을 state 에서 찾으므로 잠깐 이 장면의 미끄럼틀만 둠)
      const A = at(slide); push(A.base, () => this.drawSprite('watermelon-slide', A.x, A.y));
      const st = this.state, f = (M.rider ||= { key: 'show-slide', ai: 'claude', seat: { uid: -71, k: 0 }, seatT: 0 });
      this.state = { ...(st || {}), decor: [slide] };
      let seat; try { seat = this.seatPose(f); } finally { this.state = st; }
      if (seat) {
        if (seat.ride && seat.ride.mode !== 'sit') push(seat.base, () => this.drawSprite(`farmer-${seat.dir}-${seat.ride.step}`, seat.x, seat.y));
        else push(seat.base, () => this.drawSitting(f, seat));
        if (seat.ride?.land) { const L = seat.ride.land; push(seat.base - 0.0005, () => { this.drawRipples(L.x, L.y, L.h); this.drawLandSplash(L.x, L.y, L.h, L.seed, true); }); push(seat.base + 0.003, () => this.drawLandSplash(L.x, L.y, L.h, L.seed, false)); }
        if (seat.ride?.splash != null && seat.ride.splash !== false) push(seat.base + 0.002, () => this.drawSplash(seat.x, seat.y + 2, 0, 2.2));
      }
      const SP = MFX['watermelon-slide'], sp = mfxPt(SP, A.x, A.y, 1, SP.splash); push(A.base + 0.01, () => this.drawSplash(sp.x, sp.y, 1));
      // 🍅 투석기: 던지고 → 빈 바가지 → 토마토를 다시 담음
      const B = at(cat), fr = `tomato-catapult-${this.catapultPhase(cat).f}`;
      push(B.base, () => this.drawSprite(this.sp[fr] ? fr : 'tomato-catapult-f1', B.x, B.y));
      for (const q of this.catapultRefill(cat, B.x, B.y)) push(B.base + 0.02, () => this.drawTomato(q.x, q.y, q.a));
      const shot = this.catapultShot(cat, B.x, B.y);
      for (const q of shot.fly) push(q.base, () => this.drawTomato(q.x, q.y, q.a));
      for (const q of shot.splat) push(-1e6 + q.y, () => this.drawSplat(q.x, q.y, q.k));
      // 🥕 로켓: 9초마다 꽁무니에서 푸슉
      const C = at(rk), RF = MFX['carrot-rocket'], rp = mfxPt(RF, C.x, C.y, 1, RF.steam), ph = now % 9;
      push(C.base, () => this.drawSprite('carrot-rocket', C.x, C.y));
      push(C.base + 0.01, () => this.drawPuff(rp.x, rp.y, 5, ph < 1.8 ? 1 : 0.2));
      it.sort((a, b) => a.b - b.b); for (const o of it) o.f();
    } else if (id === 'f-golden') { // 🌟 황금열매 세 칸을 2.5초마다 하나씩 거둠 → 밭 위로 ☀️·💧·🧪 가 떠오름, 다 거두면 다시 열림 (9초)
      const u = now % 9, kinds = [['☀️', '아침햇볕'], ['💧', '진짜이슬'], ['🧪', '비타600']];
      for (let k = 0; k < 3; k++) {
        const i = k, j = 1, c = P(i + 0.5, j + 0.5), t0 = 1 + k * 2.5, since = u - t0;
        if (since < 0) {
          put(i + 0.5, j + 0.5, () => this.drawSprite('crop-golden-4', c.x, c.y + 3));
          const tw = Math.max(0, Math.sin(now * 2.2 + k * 2)); if (tw > 0.5) this.drawTwinkle(c.x + (k - 1) * 3, c.y - 12, 2.4 * (tw - 0.5) / 0.5, 0.9);
        } else if (since < 2.2) {
          const q = since / 2.2;
          if (q < 0.3) for (let s = 0; s < 4; s++) this.drawTwinkle(c.x + (s - 1.5) * 5, c.y - 6 - q * 30, 2.6 * (1 - q / 0.3), 1);
          ctx.save(); ctx.globalAlpha = Math.min(1, (1 - q) / 0.25); this.drawPill(c.x, c.y - 20 - q * 16, `${kinds[k][0]} ${t(kinds[k][1])}`, 'good', 10); ctx.restore();
        }
      }
      flush();
    } else if (id === 'f-care') { // 🧑‍🌾 일꾼이 닭장 앞에 가서 모이 → 하트 💚 → 목장으로 가서 여물 → 하트 💚 → 돌아감 (12초)
      const u = now % 12, S0 = [1.4, 4.4], A = [0.5, 2.4], B = [3.0, 2.5], coop = P(0.5, 1.5), pen = P(3, 1);
      sprite('chicken-coop', 0, 1); sprite('cow-pen', 2, 0, 2); sprite('flower-bed', -1, 3); sprite('hay-bales', 4, 3);
      const leg = u < 2.4 ? [S0, A, u / 2.4] : u < 4.6 ? [A, A, 1, 'up'] : u < 6.8 ? [A, B, (u - 4.6) / 2.2] : u < 9 ? [B, B, 1, 'up'] : u < 11.4 ? [B, S0, (u - 9) / 2.4] : [S0, S0, 1, 'down'];
      const w = walker(leg[0], leg[1], ease(leg[2])), wp = P(w.i, w.j), walking = !leg[3], dir = leg[3] || faceOf(leg[0], leg[1]);
      const frame = walking ? Math.floor(now / 0.18) % 2 : (u < 4.6 || (u >= 6.8 && u < 9)) ? Math.floor(now * 3) % 2 : 0;
      put(w.i, w.j, () => this.drawSprite(`farmer-${dir}-${frame}`, wp.x, wp.y));
      ctx.save(); ctx.globalAlpha = u > 11.4 ? (12 - u) / 0.6 : 1; flush(); ctx.restore();
      for (const [b, p, t0] of [['chicken-coop', coop, 2.6], ['cow-pen', pen, 7.0]]) {
        const y = p.y - UP_BADGE_Y[b];
        if (u >= t0 && u < t0 + 2) hearts(p.x, y + 6, (u - t0) / 2);
        if (u >= t0 + 0.8) { this.drawCareBadge(p.x, y + 2, b.length); if (u < t0 + 3) { ctx.save(); ctx.globalAlpha = Math.min(1, (t0 + 3 - u) / 0.4); this.drawPill(p.x, y - 10, '💚 +20%', 'good', 10); ctx.restore(); } }
      }
    } else if (id === 'f-pets') { // 🐾 펫 목록 → 그 펫집으로 → 🐾 펫 보기 → 카메라가 고양이를 따라가며 다가감 → 쓰다듬으면 하트 (12초)
      const u = now % 12, home = P(1.5, 1.5), stop = u >= 7.2 && u < 9.4;
      sprite('cat-tower', 1, 1); sprite('flower-bed', 3, 1); sprite('flower-bed', -1, 2); sprite('flower-pot', 3, 3);
      // 고양이: 펫집 둘레를 천천히 한 바퀴씩 (쓰다듬는 동안은 멈춤)
      const R = [[2.6, 2.3], [2.7, 3.6], [1.0, 3.8], [0.1, 2.6]];
      M.p ||= 0; // 쓰다듬는 중(stop)에 창이 열려도 자리가 있게
      if (!stop) M.p = (M.p + Math.max(0, dt || 0) * 0.55) % R.length; // dt 가 비거나 음수여도 길 칸이 어긋나지 않게
      const k0 = Math.floor(M.p), q = M.p - k0, a = R[k0], b = R[(k0 + 1) % R.length], ci = a[0] + (b[0] - a[0]) * q, cj = a[1] + (b[1] - a[1]) * q, cp = P(ci, cj);
      const g = (M.cat ||= { kind: 'cat-orange', dir: 1, ph: 0.4, pose: 'sit', i: -999, j: -999 });
      g.tgt = stop ? null : {}; g.pose = stop ? 'wag' : 'sit';
      if (!stop) g.dir = (b[0] - a[0]) - (b[1] - a[1]) >= 0 ? 1 : -1;
      const follow = u >= 5.4 && u < 10.5;
      if (follow) put(ci, cj - 0.01, () => this.drawPickRing(cp.x, cp.y));
      put(ci, cj, () => this.drawPet(cp.x, cp.y, g));
      flush();
      if (stop) hearts(cp.x, cp.y - 14, ((u - 7.2) % 1.1) / 1.1);
      if (u >= 4.2 && u < 5.6) { const pr = u >= 5 && u < 5.25 ? 0.9 : 1; ctx.save(); ctx.globalAlpha = Math.min(1, (u - 4.2) / 0.3, (5.6 - u) / 0.3); ctx.translate(home.x, home.y - 52); ctx.scale(pr, pr); this.drawPill(0, 0, `🐾 ${t('펫 보기')}`, 'good', 11); ctx.restore(); }
      // 카메라: 목록에서 고른 펫집으로 → 펫 보기 → 고양이를 따라 크게 → 다시 멀리
      const toHome = ease((u - 3.2) / 1.2), toCat = ease((u - 5.4) / 1), back = ease((u - 10.5) / 1.2);
      const fx = home.x + (cp.x - home.x) * toCat, fy = home.y - 14 + (cp.y - home.y + 6) * toCat;
      M.cam = { x: fx, y: fy, p: Math.max(0, toHome - back), z: 1 + (0.3 * toHome + 0.4 * toCat) * (1 - back) };
      if (u < 3.4) { // 🐾 내 펫 목록 (화면 위 작은 카드) — 첫 줄을 누름
        const al = Math.min(1, u / 0.3, (3.4 - u) / 0.3), cat = this.state?.decorCatalog || [], nm = (hid, f) => tr(cat.find((d) => d.id === hid)?.petName || f);
        const rows = [['🐱', nm('cat-tower', '치즈 고양이'), 5], ['🐶', nm('doghouse-corgi', '웰시코기'), 3], ['🐰', nm('rabbit-hutch', '흰 토끼'), 2]];
        ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = al;
        const x0 = 8, y0 = 8, w = 132, rh = 17;
        ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.roundRect(x0, y0, w, 22 + rows.length * rh, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4a2e14'; ctx.font = '700 10px sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillText(`🐾 ${t('내 펫 {n}마리', { n: rows.length })}`, x0 + 7, y0 + 11);
        rows.forEach(([e, n, h], r) => {
          const ry = y0 + 22 + r * rh;
          if (r === 0 && u >= 2.1) { ctx.fillStyle = u < 2.5 ? '#f6d48a' : '#fbe6b8'; ctx.beginPath(); ctx.roundRect(x0 + 3, ry, w - 6, rh - 1, 5); ctx.fill(); }
          ctx.fillStyle = '#4a2e14'; ctx.font = '600 9.5px sans-serif'; ctx.fillText(`${e} ${n}`, x0 + 7, ry + rh / 2);
          ctx.fillStyle = '#e0445a'; ctx.textAlign = 'right'; ctx.fillText('♥'.repeat(h), x0 + w - 7, ry + rh / 2); ctx.textAlign = 'left';
        });
        ctx.restore();
      }
    } else if (id === 'f-group') { // 🔲 Shift+끌기 상자로 넷 고름(노랗게) → 하나를 눌러 묶음째 들기 → 건초에 걸려 빨강 → 빈자리 초록 → 놓기 → Ctrl+Z 로 되돌림 (12초)
      const u = now % 12, T0 = ctx.getTransform(), sc = T0.a / dpr, px = 1.6 / sc;
      const G = [['flower-bed', 1, 1], ['flower-pot', 2, 1], ['lamp-post', 1, 2], ['bench', 2, 2]];
      const A = { x: P(1.5, 2.5).x - 14, y: P(1.5, 1.5).y - 30 }, B = { x: P(2.5, 1.5).x + 12, y: P(2.5, 2.5).y + 6 };
      const box = u >= 0.8 && u < 2.6 ? ease((u - 0.8) / 1.6) : -1, bx = { x: A.x + (B.x - A.x) * Math.max(0, box), y: A.y + (B.y - A.y) * Math.max(0, box) };
      const inBox = (i, j) => { const c = P(i + 0.5, j + 0.5); return box >= 0 && c.x >= Math.min(A.x, bx.x) && c.x <= Math.max(A.x, bx.x) && c.y >= Math.min(A.y, bx.y) && c.y <= Math.max(A.y, bx.y); };
      // 묶음 자리 (칸 수): 들면 (1,0) 건초에 걸려 빨강 → (1,2) 초록 → 놓음 → Ctrl+Z 로 (0,0)
      const held = u >= 3.6 && u < 6.9, m1 = ease((u - 3.8) / 1.1), m2 = ease((u - 5.6) / 1.1), back = ease((u - 9.4) / 0.8);
      const sx = u < 9.4 ? m1 * 1 : 1 - back, sy = u < 9.4 ? m2 * 2 : 2 * (1 - back), snap = { i: Math.round(sx), j: Math.round(sy) };
      const placedShift = held ? snap : { i: u >= 6.9 && u < 9.4 ? 1 : u >= 9.4 ? sx : 0, j: u >= 6.9 && u < 9.4 ? 2 : u >= 9.4 ? sy : 0 };
      const selected = u >= 2.6 && u < 11.2, fade = u >= 10.6 ? Math.max(0, (11.2 - u) / 0.6) : 1;
      const blocked = (i, j) => i === 3 && j === 1; // 건초 자리
      sprite('hay-bales', 3, 1); sprite('sunflower-bed', 0, 4); sprite('flower-bed', 4, 0);
      const glow = (name, x, y, f, a) => { ctx.save(); ctx.globalAlpha = a; ctx.filter = f; this.drawSprite(name, x, y); ctx.restore(); };
      const YEL = `brightness(1.6) sepia(1) saturate(3) drop-shadow(0 0 ${px}px #ffe14a) drop-shadow(0 0 ${px}px #ffe14a)`;
      const GRN = `drop-shadow(0 0 ${px}px #3f3) drop-shadow(0 0 ${px}px #3f3)`, RED = `grayscale(1) sepia(1) saturate(6) hue-rotate(-45deg) drop-shadow(0 0 ${px}px #f22)`;
      const floor = (i, j, ok) => { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; ctx.beginPath(); q.forEach((p, n) => ctx[n ? 'lineTo' : 'moveTo'](p.x, p.y)); ctx.closePath(); ctx.fillStyle = ok ? 'rgba(40,255,90,.45)' : 'rgba(255,40,30,.6)'; ctx.strokeStyle = ok ? '#eaffd8' : '#ffd8d0'; ctx.lineWidth = 1.1; ctx.fill(); ctx.stroke(); };
      if (held) for (const [, i, j] of G) floor(i + snap.i, j + snap.j, !blocked(i + snap.i, j + snap.j));
      for (const [name, i, j] of G) {
        if (held) continue;
        const ci = i + placedShift.i + 0.5, cj = j + placedShift.j + 0.5, c = P(ci, cj), hot = inBox(i, j);
        put(ci, cj, () => { this.drawSprite(name, c.x, c.y); if (hot || selected) glow(name, c.x, c.y, YEL, (hot ? 0.6 : 0.5) * (hot ? 1 : fade)); });
      }
      flush();
      if (held) for (const [name, i, j] of [...G].sort((a, b) => a[1] + a[2] - b[1] - b[2])) { // 든 그림: 마우스를 그대로 따라감, 칸마다 초록/빨강
        const c = P(i + sx + 0.5, j + sy + 0.5), ok = !blocked(i + snap.i, j + snap.j);
        glow(name, c.x, c.y - 3, ok ? GRN : RED, ok ? 0.85 : 0.55);
      }
      if (box >= 0) { // 고르기 상자 (흰 점선) + 잡힌 수
        ctx.save(); ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2 / sc * 1.5; ctx.strokeStyle = '#ffffff'; ctx.fillStyle = 'rgba(120,200,255,.14)';
        ctx.beginPath(); ctx.rect(Math.min(A.x, bx.x), Math.min(A.y, bx.y), Math.abs(bx.x - A.x), Math.abs(bx.y - A.y)); ctx.fill(); ctx.stroke(); ctx.restore();
        const n = G.filter(([, i, j]) => inBox(i, j)).length;
        if (n) this.drawPill(bx.x, bx.y - 8, `🔲 +${n}`, false, 10);
        this.drawPill(A.x - 2, A.y - 8, '⇧ Shift', false, 9);
      }
      if (u >= 6.9 && u < 8.6) { const c = P(3, 2.6); ctx.save(); ctx.globalAlpha = Math.min(1, (8.6 - u) / 0.4); this.drawPill(c.x, c.y - 34, t('🔲 {n}개를 함께 옮겼어요', { n: G.length }), 'good', 10); ctx.restore(); for (let k = 0; k < 4; k++) { const ph = ((u - 6.9) * 0.9 + k / 4) % 1, q = P(2.4 + (k % 2), 3.4 + (k >> 1)); this.drawTwinkle(q.x, q.y - 16 - ph * 8, 2 * Math.sin(ph * Math.PI), 0.9); } }
      if (u >= 8.8 && u < 10.4) { const c = P(3, 2.6); ctx.save(); ctx.globalAlpha = Math.min(1, (u - 8.8) / 0.3, (10.4 - u) / 0.3); this.drawPill(c.x, c.y - 34, '↩ Ctrl+Z', false, 10); ctx.restore(); }
      // 🖱️ 마우스: 상자 시작 → 끝 → 벤치를 누름 → 묶음을 끌고 다님 → 놓고 비켜남 → 처음 자리로
      const bench = (dx, dy) => { const c = P(2.5 + dx, 2.5 + dy); return { x: c.x + 2, y: c.y - 8 }; };
      const way = u < 0.8 ? A : u < 2.6 ? bx : u < 3.5 ? (() => { const q = ease((u - 2.6) / 0.9), e = bench(0, 0); return { x: B.x + (e.x - B.x) * q, y: B.y + (e.y - B.y) * q }; })()
        : u < 6.9 ? bench(sx, sy) : u < 7.6 ? (() => { const q = ease((u - 6.9) / 0.7), e = bench(1, 2); return { x: e.x + 14 * q, y: e.y + 10 * q }; })()
        : u < 11 ? (() => { const e = bench(1, 2); return { x: e.x + 14, y: e.y + 10 }; })() : (() => { const q = ease((u - 11) / 0.9), e = bench(1, 2); return { x: e.x + 14 + (A.x - e.x - 14) * q, y: e.y + 10 + (A.y - e.y - 10) * q }; })();
      this.drawShowCursor(way.x, way.y, 1 / sc, (u >= 3.5 && u < 3.8) || (u >= 6.8 && u < 7.1) ? 1 : u >= 0.8 && u < 2.6 ? 0.5 : 0);
    } else if (id === 'f-search') { // 🔍 돋보기 → '고양이' 입력 → 고양이 집만 남음 → 하나를 맵으로 끌어다 놓기 → 고양이가 나와 앉음 → Esc 로 지우고 닫기 (12초)
      const u = now % 12, T0 = ctx.getTransform(), sc = T0.a / dpr;
      const toCss = (x, y) => ({ x: (T0.a * x + T0.e) / dpr, y: (T0.d * y + T0.f) / dpr }), toWorld = (x, y) => ({ x: (x * dpr - T0.e) / T0.a, y: (y * dpr - T0.f) / T0.d });
      sprite('hay-bales', -1, 0); sprite('flower-bed', 3, 0); sprite('bench', -1, 2);
      const drop = P(1.5, 1.5), placed = u >= 5.6 && u < 11.4, pa = u >= 10.8 ? Math.max(0, (11.4 - u) / 0.6) : 1;
      if (placed) put(1.5, 1.5, () => { ctx.save(); ctx.globalAlpha = pa; const pop = u < 5.9 ? 1 + Math.sin((u - 5.6) / 0.3 * Math.PI) * 0.08 : 1; ctx.translate(drop.x, drop.y); ctx.scale(pop, pop); this.drawSprite('cat-tower-calico', 0, 0); ctx.restore(); });
      const catAt = [2.5, 1.7];
      if (u >= 6.4 && u < 10.8) { const cp = P(...catAt), g = (M.cat ||= { kind: 'cat-calico', dir: -1, ph: 0.2, pose: 'sit', i: -999, j: -999 }); g.tgt = null; g.pose = u < 8 ? 'sit' : 'wag'; put(catAt[0], catAt[1], () => { ctx.save(); ctx.globalAlpha = Math.min(1, (u - 6.4) / 0.4, (10.8 - u) / 0.4); this.drawPet(cp.x, cp.y, g); ctx.restore(); }); }
      flush();
      if (u >= 5.6 && u < 6.6) for (let k = 0; k < 5; k++) { const h = hash(k, 7, 3), q = (u - 5.6); this.drawTwinkle(drop.x - 14 + h * 28, drop.y - 30 - q * 12 + hash(k, 2, 9) * 10, 2.2 * Math.sin(Math.min(1, q) * Math.PI), 0.95); }
      if (u >= 7 && u < 8.4) hearts(P(...catAt).x, P(...catAt).y - 14, (u - 7) / 1.4);
      // 화면 아래 꾸미기 창 (CSS 픽셀로)
      const Wc = W / dpr, Hc = H / dpr, s0 = Math.min(1, Wc / 320, Hc / 170), pw = Math.min(Wc - 16, 250 * s0), ph = 60 * s0, x0 = (Wc - pw) / 2, y0 = Hc - ph - 6;
      const q = t('고양이'), open = u >= 1.1 && u < 10.6, typed = !open ? '' : u < 1.4 ? '' : u < 9.6 ? q.slice(0, Math.min(q.length, Math.floor((u - 1.4) / 0.32) + 1)) : q.slice(0, Math.max(0, q.length - Math.floor((u - 9.6) / 0.25) - 1));
      const found = typed.length > 0, cards = found ? ['cat-tower', 'cat-tower-calico', 'cat-tower-gray', 'cat-tower-black'] : ['bench', 'flower-bed', 'hay-bales', 'lamp-post'];
      const btn = { x: x0 + 7 * s0, y: y0 + 6 * s0, w: 19 * s0, h: 16 * s0 }, cw = (pw - 14 * s0 - 3 * 5 * s0) / 4, ch = ph - 32 * s0, card = (k) => ({ x: x0 + 7 * s0 + k * (cw + 5 * s0), y: y0 + 26 * s0, w: cw, h: ch });
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = '#5c3a1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x0, y0, pw, ph, 9 * s0); ctx.fill(); ctx.stroke();
      ctx.font = `${11 * s0}px sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      if (!open) { // 돋보기 + 탭 줄
        ctx.fillStyle = u >= 0.9 && u < 1.1 ? '#e8c98a' : '#f6e3bd'; ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 5 * s0); ctx.fill(); ctx.fillStyle = '#4a2e14'; ctx.fillText('🔍', btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
        ['🏗️', '🐾', '🌳', '🪵', '🪑'].forEach((e, k) => { const x = btn.x + btn.w + 5 * s0 + k * 23 * s0; ctx.fillStyle = k === 2 ? '#f6e3bd' : '#a8743f'; ctx.beginPath(); ctx.roundRect(x, btn.y, 20 * s0, btn.h, 5 * s0); ctx.fill(); ctx.fillStyle = '#2a1a0c'; ctx.fillText(e, x + 10 * s0, btn.y + btn.h / 2 + 0.5); });
      } else { // 글자 칸
        const fx = btn.x, fw = pw - 16 * s0;
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#f4b400'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(fx, btn.y, fw, btn.h, btn.h / 2); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillStyle = typed ? '#2a1a0c' : '#b59a74'; ctx.font = `600 ${10.5 * s0}px sans-serif`;
        const label = typed || t('이름으로 찾기'); ctx.fillText(`🔍 ${label}`, fx + 7 * s0, btn.y + btn.h / 2 + 0.5);
        if (typed && Math.floor(now * 2.4) % 2) { const w0 = ctx.measureText(`🔍 ${typed}`).width; ctx.fillRect(fx + 7 * s0 + w0 + 1.5, btn.y + 4 * s0, 1.2, btn.h - 8 * s0); }
        if (u >= 9.2 && u < 10.6) { ctx.textAlign = 'right'; ctx.fillStyle = '#8a6a3a'; ctx.font = `700 ${9 * s0}px sans-serif`; ctx.fillText('Esc', fx + fw - 7 * s0, btn.y + btn.h / 2 + 0.5); }
        ctx.textAlign = 'center';
      }
      const dragging = u >= 3.9 && u < 5.6;
      cards.forEach((name, k) => { // 칸: 찾으면 고양이 집 넷이 톡 튀어 나옴
        const c = card(k), pop = found && u < 2.1 ? 0.8 + 0.2 * ease((u - 1.7 - k * 0.06) / 0.3) : 1, sp = this.sp[name];
        ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.scale(pop, pop);
        ctx.fillStyle = found && k === 1 && u >= 3.4 && u < 5.6 ? '#fff1c4' : '#eaf6dc'; ctx.strokeStyle = '#7fb35a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, 6 * s0); ctx.fill(); ctx.stroke();
        if (sp && !(found && k === 1 && dragging)) { const f = Math.min((c.w - 6) / sp.w, (c.h - 5) / sp.h); ctx.drawImage(sp.c, -sp.w * f / 2, -sp.h * f / 2, sp.w * f, sp.h * f); }
        ctx.restore();
      });
      ctx.restore();
      // 🖱️ 마우스 (CSS 픽셀 자리 → 그릴 땐 월드로): 돋보기 → 칸 둘째 → 맵의 빈 칸으로 끌기 → 비켜남
      const dc = toCss(drop.x, drop.y - 10), c1 = card(1), cc = { x: c1.x + c1.w / 2, y: c1.y + c1.h / 2 }, rest = { x: Wc * 0.72, y: Hc * 0.3 };
      const lerp = (a, b, q) => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q });
      const bc = { x: btn.x + btn.w / 2, y: btn.y + btn.h / 2 };
      const cur = u < 0.9 ? lerp(rest, bc, ease(u / 0.9)) : u < 2.6 ? bc : u < 3.8 ? lerp(bc, cc, ease((u - 2.6) / 1.2)) : u < 5.6 ? lerp(cc, dc, ease((u - 3.9) / 1.6)) : u < 6.6 ? lerp(dc, rest, ease((u - 5.6) / 1)) : rest;
      if (dragging) { // 든 집: 마우스를 따라오고, 맵 위로 오면 바닥 칸이 초록
        const w = toWorld(cur.x, cur.y + 10), over = cur.y < y0 - 4;
        if (over) { const tt = iso.inv(w.x, w.y), ti = Math.floor(tt.i), tj = Math.floor(tt.j), qd = [P(ti, tj), P(ti + 1, tj), P(ti + 1, tj + 1), P(ti, tj + 1)]; ctx.beginPath(); qd.forEach((p, n) => ctx[n ? 'lineTo' : 'moveTo'](p.x, p.y)); ctx.closePath(); ctx.fillStyle = 'rgba(40,255,90,.45)'; ctx.strokeStyle = '#eaffd8'; ctx.lineWidth = 1.1; ctx.fill(); ctx.stroke(); }
        ctx.save(); ctx.globalAlpha = 0.85; ctx.filter = `drop-shadow(0 0 ${1.6 / sc}px #3f3)`; this.drawSprite('cat-tower-calico', w.x, w.y); ctx.restore();
      }
      const cw0 = toWorld(cur.x, cur.y);
      this.drawShowCursor(cw0.x, cw0.y, 1 / sc, (u >= 0.9 && u < 1.15) || (u >= 3.75 && u < 4) || (u >= 5.5 && u < 5.75) ? 1 : dragging ? 0.5 : 0);
    }
  }
  // 🖱️ 구경 장면용 마우스 화살표 (월드 좌표, k: 월드 1px 당 화면 배율의 역수 — 화면에서 늘 같은 크기) · press 1: 누르는 순간 동그라미, 0.5: 누른 채
  drawShowCursor(x, y, k, press = 0) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    if (press) { ctx.strokeStyle = `rgba(255,214,80,${press === 1 ? 0.95 : 0.6})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, press === 1 ? 9 : 7, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 15); ctx.lineTo(3.8, 11.2); ctx.lineTo(6.6, 17); ctx.lineTo(9, 16); ctx.lineTo(6.3, 10.3); ctx.lineTo(11, 10.3); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // 겨울이 아닐 때 겨울 특선 구경 장면용: 일꾼 그림만 겨울 차림(this.scarfImgs)으로 바꿔 보이는 그림 모음 (쓰는 것만 그때 래스터화해 둠)
  winterWorkerSp() {
    const base = this.sp;
    if (this.winterSp?.base === base) return this.winterSp.view;
    const made = {}, scarf = this.scarfImgs || {};
    const view = new Proxy(base, {
      get: (t, key) => {
        if (typeof key !== 'string' || !scarf[key] || !t[key]) return t[key];
        if (!made[key]) {
          const e = t[key], c = document.createElement('canvas');
          c.width = e.c.width; c.height = e.c.height;
          const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(scarf[key], 0, 0, c.width, c.height);
          made[key] = { ...e, c };
        }
        return made[key];
      },
    });
    this.winterSp = { base, view };
    return view;
  }
  // 🎁 0.10.0 새것 구경: 꾸미기 하나씩 핵심 동작을 되풀이 — 화면 농장과 같은 그리기 함수를 구경용 상태(M)로 돌림
  drawMiniShow(id, S, x, y, dt, W, H) {
    const ctx = this.ctx, t = this.t, M = (S[id] ||= {}), later = [];
    if (id === 'sun-prism') { // 🔆 떠올라 일하며 땅에 무지개 빛줄기, 3초마다 번쩍 (물 → 햇빛)
      const K = 31 / 300, gx = x + (150 - 149) * K, gy = y + (PRISM_FLOAT_Y - 224) * K;
      this.prismLift = 1; this.prismFlashT = Math.floor(t / 3) * 3;
      this.drawPrismRainbow(x, y, gx, gy, 1);
      this.drawSprite('sun-prism', x, y);
      const tw = Math.max(0, Math.sin(t * 1.3)); if (tw > 0.6) this.drawTwinkle(gx + 3, gy - 2, 2.2 * (tw - 0.6) / 0.4, 0.9);
      const fl = t - this.prismFlashT; if (fl < 0.7) this.drawPrismFlash(gx, gy, fl);
    } else if (id === 'cloud-machine') { // ☁️ 굴뚝 김 + 9초마다 꼬마 구름이 피어나 오른쪽 앞 땅으로 흘러가 비
      const K = 33 / 300, sx = x, sy = y + (40 - 280) * K, mx = x + (220 - 125) * K, my = y + (75 - 280) * K, cyc = Math.floor(t / 9);
      if (M.cyc !== cyc) { M.cyc = cyc; (M.clouds ||= []).push({ x0: sx, y0: sy, tx: x + 26, ty: y + 9, t0: t, move: 2.5, water: 0, ph: 0, said: true }); }
      this.drawSprite('cloud-machine', x, y);
      this.drawSteam(sx, sy, 1, 1);
      const tw = Math.max(0, Math.sin(t * 0.9 + 1)); if (tw > 0.75) this.drawTwinkle(mx - 1.5, my - 1.5, 2 * (tw - 0.75) / 0.25, 0.9);
      this.rainClouds = M.clouds; this.stepClouds(later); M.clouds = this.rainClouds;
    } else if (id === 'bubble-machine') { // 🫧 비눗방울이 둥실 + 강아지가 5초마다 낮은 방울 밑으로 달려가 폴짝 톡 (고양이는 앉아 구경)
      const K = 34 / 300;
      this.bubbles = M.b || []; this.bubbleNext = M.n || {}; this.bubblePops = M.p || [];
      this.drawSprite('bubble-machine', x, y);
      this.drawPet(x - 20, y + 9, (M.cat ||= { kind: 'cat-orange', dir: 1, ph: 0.3, pose: 'sit' }));
      const dog = (M.dog ||= { kind: 'dog-corgi', dir: -1, ph: 0.7, pose: 'sit', px: x + 24 }), u = t % 5, gy = y + 8;
      dog.frame = null; dog.lift = 0;
      if (u < 3.4) M.aim = null;
      else if (u < 4.2) { // 가장 낮게 뜬 방울 밑으로 종종
        M.aim ||= this.bubbles.filter((b) => b.cx != null && b.cx > x + 4 && b.cx < x + 46).sort((a, b) => b.cy - a.cy)[0] || { cx: x + 26 };
        const tx = Math.max(x + 10, Math.min(x + 44, M.aim.cx + 2)), v = 40 * dt;
        if (Math.abs(tx - dog.px) > 0.5) { dog.dir = tx > dog.px ? 1 : -1; dog.px += Math.sign(tx - dog.px) * Math.min(v, Math.abs(tx - dog.px)); dog.frame = 4 + (Math.floor(t * 12) % 4); }
        M.popped = false;
      } else if (u < 4.8) { // 폴짝: 꼭대기에서 앞발·코에 닿으면 톡
        const q = (u - 4.2) / 0.6; dog.frame = 5; dog.lift = Math.sin(Math.PI * q) * 9;
        if (q > 0.45 && !M.popped) {
          M.popped = true;
          const hx = dog.px + dog.dir * 3, hy = gy - dog.lift - 8, b = this.bubbles.find((b) => b.cx != null && Math.abs(b.cx - hx) < 9 + b.cr && Math.abs(b.cy - hy) < 9 + b.cr);
          if (b) this.popBubble(b, false);
        }
      }
      this.drawPet(dog.px, gy, dog);
      this.stepBubbles(dt, [{ x: x + (258 - 120) * K, y: y + (110 - 300) * K, gy: y, m: 1, uid: -9 }], later);
      M.b = this.bubbles; M.n = this.bubbleNext; M.p = this.bubblePops;
    } else if (id === 'lantern-pavilion') { // 🏮 일꾼이 벤치에 앉아 쉼 · 12초마다 해가 지면 등불이 켜지고 풍등이 떠오름
      const u = t % 12, nightK = u < 5 ? 0 : u < 6 ? u - 5 : u < 11 ? 1 : 12 - u, lit = nightK > 0.4, art = lit ? 'lantern-pavilion-lit' : 'lantern-pavilion';
      const s = this.sp[art], img = this.spriteImgs[`img-tree-${art}`], SE = SEATS['lantern-pavilion'][0], K = PAV.w / 400;
      if (!s || !img) return;
      const r = s.w / img.width, f = (M.f ||= { ai: 'claude' });
      this.drawSprite(art, x, y);
      this.drawSitting(f, { x: x + (SE.p[0] * r - s.ax), y: y + (SE.p[1] * r - s.ay), dir: SE.dir, a: 0 });
      this.drawSeatOver(art, SE.over, x, y, false, null);
      if (nightK > 0) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(14,18,52,${0.5 * nightK})`; ctx.fillRect(0, 0, W, H); ctx.restore();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [px, py] of [[45, 243], [130, 278], [270, 278], [354, 243]]) {
          const lx = x + (px - PAV.ax) * K, ly = y + (py - PAV.ay) * K, fl = 1 + Math.sin(t * 5 + lx) * 0.06, g = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, 9 * fl);
          g.addColorStop(0, `rgba(255,200,110,${0.75 * nightK})`); g.addColorStop(1, 'rgba(255,160,60,0)');
          ctx.fillStyle = g; ctx.fillRect(lx - 10, ly - 10, 20, 20);
        }
        ctx.restore();
      }
      this.skyLanterns = M.sl; this.lanternNext = M.ln;
      this.drawSkyLanterns(dt, nightK > 0.5 ? [{ x: x + (200 - PAV.ax) * K, y: y + (150 - PAV.ay) * K, uid: -9 }] : [], nightK);
      M.sl = this.skyLanterns; M.ln = this.lanternNext;
    } else if (id === 'snow-tree') { // 🎄 낮엔 트리 밑에 선물 상자 · 12초마다 해가 지면 전구가 제 빛깔로 깜빡이고 꼭대기 별이 반짝
      const u = t % 12, nightK = u < 5 ? 0 : u < 6 ? u - 5 : u < 11 ? 1 : 12 - u, K = 40 / 320;
      this.drawSprite(nightK > 0.4 ? 'snow-tree-lit' : 'snow-tree', x, y);
      this.drawTreeGift(x + 11, y + 5, 1);
      if (nightK > 0) {
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(14,18,52,${0.5 * nightK})`; ctx.fillRect(0, 0, W, H); ctx.restore();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        SNOW_TREE_BULBS.forEach(([px, py, c], k) => {
          const bx = x + (px - 160) * K, by = y + (py - 540) * K, on = 0.55 + 0.45 * Math.sin(t * (1.6 + (k % 5) * 0.35) + k * 2.1), g = ctx.createRadialGradient(bx, by, 0, bx, by, 3.2);
          g.addColorStop(0, `rgba(${c},${0.85 * on * nightK})`); g.addColorStop(1, `rgba(${c},0)`);
          ctx.fillStyle = g; ctx.fillRect(bx - 3.2, by - 3.2, 6.4, 6.4);
        });
        const sx = x + (166 - 160) * K, sy = y + (54 - 540) * K, tw = 0.85 + Math.sin(t * 3.1) * 0.15, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 12 * tw);
        g.addColorStop(0, `rgba(255,220,140,${0.5 * tw * nightK})`); g.addColorStop(1, 'rgba(255,200,110,0)');
        ctx.fillStyle = g; ctx.fillRect(sx - 12, sy - 12, 24, 24);
        ctx.restore();
        this.drawTwinkle(sx, sy, 1.6 * tw, 0.9 * nightK);
      }
    } else if (id === 'chestnut-brazier') { // 🌰 바퀴가 빙글빙글 · 김이 모락모락 · 일꾼이 의자에서 손을 쬠 · 3초마다 군밤이 톡
      const s = this.sp['chestnut-brazier'], img = this.spriteImgs['img-tree-chestnut-brazier'], SE = SEATS['chestnut-brazier'][0];
      if (!s || !img) return;
      const r = s.w / img.width, f = (M.f ||= { ai: 'claude' }), P = (p) => brazierPt(x, y, 1, p), hub = P(BRAZIER.hub), st = P(BRAZIER.steam), po = P(BRAZIER.pop), cyc = Math.floor(t / 3);
      this.nutPops = M.nuts || [];
      if (M.cyc !== cyc) { M.cyc = cyc; this.popNut(po.x, po.y, 1); }
      this.drawSprite('chestnut-brazier', x, y);
      this.drawSitting(f, { x: x + (SE.p[0] * r - s.ax), y: y + (SE.p[1] * r - s.ay), dir: SE.dir, a: 0 });
      this.drawSteam(st.x, st.y, 1, 0.8);
      this.drawBrazierWheel(hub.x, hub.y, 1, t * BRAZIER.spin);
      this.stepNuts(later);
      M.nuts = this.nutPops;
    } else if (id === 'ice-fishing') { // 🎣 일꾼이 낚싯대를 들고 기다리다 → 입질(톡톡 → 쭉) → 휙 낚아 올려 매달린 물고기를 양동이로 · 고양이가 옆에서 구경 (9초)
      const s = this.sp['ice-fishing'], img = this.spriteImgs['img-tree-ice-fishing'], SE = SEATS['ice-fishing'][0];
      if (!s || !img) return;
      const r = s.w / img.width, f = (M.f ||= { ai: 'claude' }), cyc = Math.floor(t / 9), u = t % 9;
      const st = (M.st ||= { bite: null, caught: null, ph: 0.7, held: true, hooked: false });
      this.fishPops = M.pops || [];
      if (M.cyc !== cyc) { M.cyc = cyc; Object.assign(st, { bite: null, caught: null, hooked: false, tossed: false, fishAt: null }); }
      if (u >= 3 && st.bite == null && st.caught == null) st.bite = t - (u - 3);
      if (st.bite != null && t - st.bite >= FISH_BITE) Object.assign(st, { bite: null, caught: t, hooked: true, tossed: false, fishAt: null });
      if (st.caught != null && !st.tossed && t - st.caught >= FISH_HANG && st.fishAt) { this.fishPops.push({ a: st.fishAt, b: fishPt(x, y, 1, FISHING.bucket), t0: t, m: 1, air: true }); st.tossed = true; }
      const lean = st.hooked ? FISH_LEAN * fishEnv(t - st.caught) : 0;
      this.drawSprite('ice-fishing', x, y);
      this.drawPet(x + 22, y + 12, (M.cat ||= { kind: 'cat-orange', dir: -1, ph: 0.4, pose: 'sit' }));
      this.drawSitting(f, { x: x + (SE.p[0] * r - s.ax), y: y + (SE.p[1] * r - s.ay), dir: SE.dir, a: lean });
      this.drawFishing(x, y, 1, st);
      this.stepFish(later);
      M.pops = this.fishPops;
    } else if (id === 'easel') { // 🎨 캔버스에 어제의 그림일기 그림 (구경 창은 주인 창구라 /api/diary 를 씀) · 가끔 캔버스에 반짝
      this.drawSprite('easel', x, y);
      const tw = Math.max(0, Math.sin(t * 1.1)); if (tw > 0.7) this.drawTwinkle(x - 6, y - 30, 2 * (tw - 0.7) / 0.3, 0.9);
    } else if (id === 'turtle-house') { // 🐢 느릿느릿 걸어 나와 → 상추 오물오물 → 등껍질에 쏙, 눈만 껌뻑 → 일광욕 → 느릿느릿 돌아감 (24초)
      const P = PETS.turtle, g = (M.g ||= { kind: 'turtle', dir: 1, ph: 0, pose: 'sit' }), A = [x - 26, y + 15], B = [x + 2, y + 17], u = t % 24;
      const seq = (list, v) => { for (const [f, d] of list) { if (v < d) return f; v -= d; } return 8; };
      let px = B[0], py = B[1];
      g.dir = 1;
      if (u < 5) { const q = u / 5; px = A[0] + (B[0] - A[0]) * q; py = A[1] + (B[1] - A[1]) * q; g.frame = Math.floor(t * P.walkFps) % 4; }
      else if (u < 9) g.frame = seq(P.actSeqs[2], u - 5);
      else if (u < 14.5) g.frame = seq(P.actSeqs[P.patSeq], u - 9);
      else if (u < 19) g.frame = seq(P.actSeqs[1], u - 14.5);
      else { const q = (u - 19) / 5; px = B[0] + (A[0] - B[0]) * q; py = B[1] + (A[1] - B[1]) * q; g.dir = -1; g.frame = Math.floor(t * P.walkFps) % 4; }
      this.drawSprite('turtle-house', x, y);
      this.drawPet(px, py, g);
    }
    for (const o of later) o.f();
  }
  // 🔭 관측소 구경 (14초 한 바퀴): 밤 → 돔이 열리고 망원경이 솟음 → 둘러보다 스쳐 가는 별을 따라봄 → 별 하나가 둘레에 톡 떨어짐
  // → 새벽이 되면 망원경이 내려가고 돔이 닫힘. 화면 농장과 같은 obsStep·drawObservatory 를 구경용 상태(S.obs)로 돌림
  drawObservatoryShow(S, d, x, y, dt, W, H) {
    const ctx = this.ctx, CY = 14, u = this.t % CY, K = OBS.baseW / 512;
    this.obs = (S.obs ||= { o: 0, ext: 0, pose: 2, pt: 0 }); this.obsCv = S.obsCv; this.obsTgt = null;
    // 스쳐 가는 별 (4~7초): 오른쪽 위 → 왼쪽 아래
    const pass = (k) => { const q = (k - 4) / 3; return { x: x + 46 - q * 92, y: y - 92 + q * 34 }; };
    const pp = u > 4 && u < 7 ? { ...pass(u), trail: Array.from({ length: 18 }, (_, n) => pass(Math.max(4, u - (18 - n) * 0.03))) } : null;
    // 떨어지는 별 (7.3~8.5초 떨어지고, 닫힐 때까지 바닥에서 반짝)
    const land = { x: x + 15, y: y + 9 }, fall = u - 7.3;
    if (pp) this.obsTgt = { dx: pp.x - x, up: y - pp.y };
    else if (fall > 0 && u < 11) this.obsTgt = { dx: land.x - x, up: y - land.y };
    this.obsStep(dt, u < 11 ? 1 : 0, false);
    S.obsCv = this.obsCv;
    if (!this.drawObservatory(x, y, false)) this.drawSprite('observatory', x, y);
    // 밤: 어둠을 한 겹 → 그 위에 등불·별 (농장 화면과 같은 순서)
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(10,14,50,.4)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [px, py] of OBS.lamps) {
      const lx = x + (px - OBS.ax) * K, ly = y + (py - OBS.ay) * K, g = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, 10);
      g.addColorStop(0, 'rgba(255,200,110,.6)'); g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g; ctx.fillRect(lx - 10, ly - 10, 20, 20);
    }
    for (let n = 0; n < 26; n++) { // 하늘의 잔별
      const sx = x + (hash(n, 3, 41) - 0.5) * 150, sy = y - 40 - hash(n, 5, 43) * 90;
      ctx.fillStyle = `rgba(255,250,230,${0.35 + 0.35 * Math.sin(this.t * (1 + hash(n, 1, 7) * 2) + n)})`; ctx.fillRect(sx, sy, 0.6, 0.6);
    }
    ctx.restore();
    if (pp) this.drawShootingStar(pp, 1);
    if (fall > 0 && u < 12.6) {
      if (fall < 1.2) { const e = (fall / 1.2) ** 2, sx = land.x + 50, sy = land.y - 110; this.drawShootingStar({ x: sx + (land.x - sx) * e, y: sy + (land.y - 3 - sy) * e, trail: Array.from({ length: 12 }, (_, n) => { const e2 = (Math.max(0, fall - (12 - n) * 0.03) / 1.2) ** 2; return { x: sx + (land.x - sx) * e2, y: sy + (land.y - 3 - sy) * e2 }; }) }, 1); }
      else this.drawFallenStar(land.x, land.y, this.t, 3, Math.min(1, (fall - 1.2) / 0.3));
    }
  }
  // 🎆 불꽃놀이 언덕: 밤(FIREWORKS.show 시각)엔 every 초마다 len 초 동안 쇼, 언덕을 누르면 언제든 click 초 동안. 통 입구에서 쏘아 올려 꼭대기에서 펑
  fireworksAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e);
    return (this.state?.decor || []).find((d) => {
      if (d.id !== 'fireworks-hill') return false;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      return Math.abs(p.x - x) < 30 && p.y > y - 34 && p.y < y + 16;
    }) || null;
  }
  // 카드에 보일 것: 지금 쏘는 중인지(on, 남은 초 left) · 밤 쇼 시각인지(night) · 다음 밤 쇼까지 초(next)
  fireworksInfo(d) {
    const t = this.t, hr = this.hourNow(), night = hr >= FIREWORKS.show[0] && hr < FIREWORKS.show[1];
    const ph = (t + d.uid * 7) % FIREWORKS.every, manual = Math.max(0, ((this.fwShow || {})[d.uid] || 0) - t), auto = night && ph < FIREWORKS.len ? FIREWORKS.len - ph : 0;
    return { on: manual > 0 || auto > 0, left: Math.ceil(Math.max(manual, auto)), night, next: Math.ceil(FIREWORKS.every - ph) };
  }
  launchFireworks(d) { (this.fwShow ||= {})[d.uid] = Math.max(this.fwShow[d.uid] || 0, this.t + FIREWORKS.click); }
  drawFireworks(dt, hills, night) {
    const F = (this.fw ||= { shells: [], sparks: [], flash: [] }), ctx = this.ctx, t = this.t, hr = this.hourNow();
    const showTime = hr >= FIREWORKS.show[0] && hr < FIREWORKS.show[1];
    if (this.edit) { F.shells = []; F.sparks = []; F.flash = []; return; }
    for (const h of hills) {
      const show = (this.fwShow ||= {}), on = (show[h.d.uid] || 0) > t || (showTime && (t + h.d.uid * 7) % FIREWORKS.every < FIREWORKS.len);
      if (!on) continue;
      if ((F.nextAt?.[h.d.uid] || 0) > t) continue;
      (F.nextAt ||= {})[h.d.uid] = t + 0.35 + Math.random() * 0.6;
      // 가끔 두세 발을 한꺼번에 (쇼 막바지 3초는 연발 피날레)
      const left = (show[h.d.uid] || 0) > t ? show[h.d.uid] - t : FIREWORKS.len - (t + h.d.uid * 7) % FIREWORKS.every;
      const volley = left < 3 ? 3 + Math.floor(Math.random() * 2) : Math.random() < 0.25 ? 2 : 1;
      if (left < 3) F.nextAt[h.d.uid] = t + 0.25 + Math.random() * 0.2;
      const m = h.d.flip ? -1 : 1;
      for (let v = 0; v < volley; v++) {
        const mouth = fwPt(h.x, h.y, m, FIREWORKS.tubes[Math.floor(Math.random() * FIREWORKS.tubes.length)]);
        const hue = FIREWORKS.hues[Math.floor(Math.random() * FIREWORKS.hues.length)];
        F.shells.push({ x: mouth.x, y: mouth.y, vx: (Math.random() - 0.5) * 14, vy: -108 - Math.random() * 20, top: mouth.y - 80 - Math.random() * 38,
          hue, hue2: FIREWORKS.hues[Math.floor(Math.random() * FIREWORKS.hues.length)], kind: FW_KINDS[Math.floor(Math.random() * FW_KINDS.length)], delay: v * 0.12 });
      }
    }
    // 올라가는 불씨 → 꼭대기에서 터짐 (모양: 국화·고리·버드나무·두 겹·작은 불꽃 여럿·반짝이)
    F.shells = F.shells.filter((sh) => {
      if (sh.delay > 0) { sh.delay -= dt; return true; }
      sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.vy += 50 * dt; // 올라갈수록 느려짐
      (sh.trail ||= []).push([sh.x, sh.y]); if (sh.trail.length > 7) sh.trail.shift();
      if (sh.y > sh.top && sh.vy < -30) return true; // 꼭대기에 닿거나 힘이 빠지면 펑
      if (F.sparks.length < 2600) fwBurst(F, sh, sh.kind, 1);
      F.flash.push({ x: sh.x, y: sh.y, t, hue: sh.hue, r: sh.kind === 'willow' ? 70 : 90 });
      return false;
    });
    F.sparks = F.sparks.filter((p) => {
      p.life -= dt; const drag = p.drag ?? 0.965; p.vx *= drag; p.vy = p.vy * drag + (p.g ?? 14) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      // 작은 불꽃 여럿: 가지가 사라지기 직전 다시 작게 펑
      if (p.pop && p.life < p.pop) { p.pop = 0; if (F.sparks.length < 2600) fwBurst(F, { x: p.x, y: p.y, hue: p.hue2 ?? p.hue }, 'mini', 1); }
      return p.life > 0;
    });
    F.flash = F.flash.filter((f) => t - f.t < 0.5);
    if (!F.shells.length && !F.sparks.length) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const f of F.flash) {
      // 터질 때 하늘이 그 색으로 환해짐 (밤일수록 크게)
      const u = (t - f.t) / 0.5, a = (1 - u) * (0.28 + 0.42 * night), r = f.r * (0.6 + 0.6 * u), g = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, r);
      g.addColorStop(0, `hsla(${f.hue},100%,70%,${a})`); g.addColorStop(0.35, `hsla(${f.hue},100%,55%,${a * 0.45})`); g.addColorStop(1, `hsla(${f.hue},100%,50%,0)`);
      ctx.fillStyle = g; ctx.fillRect(f.x - r, f.y - r, r * 2, r * 2);
    }
    for (const sh of F.shells) {
      if (sh.delay > 0 || !sh.trail) continue;
      // 올라가는 불씨: 반짝이는 꼬리
      for (let k = 1; k < sh.trail.length; k++) {
        const [x0, y0] = sh.trail[k - 1], [x1, y1] = sh.trail[k], a = k / sh.trail.length;
        ctx.strokeStyle = `rgba(255,${200 + 30 * a},${130 + 40 * a},${a * 0.9})`; ctx.lineWidth = 0.4 + a * 0.5;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.fillStyle = `hsla(${sh.hue},100%,88%,1)`; ctx.beginPath(); ctx.arc(sh.x, sh.y, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    for (const p of F.sparks) {
      // 색은 진하게(밝기 55~65%) — 빛을 더하는 방식이라 겹치면 저절로 밝아짐. 끝무렵엔 반짝반짝
      const fade = Math.min(1, p.life / 0.7), tw = p.glit || p.life < 0.7 ? 0.45 + 0.55 * Math.sin(t * (p.glit ? 70 : 45) + p.x * 3 + p.y) : 1;
      const a = fade * tw * 0.9, col = p.hue == null ? `rgba(255,236,190,${a})` : p.gold ? `hsla(42,100%,${55 + 15 * (p.life / p.max)}%,${a})` : `hsla(${p.hue},100%,${55 + 12 * (p.life / p.max)}%,${a})`;
      // 꼬리: 지나온 쪽으로 선 (빠를수록 길게, 버드나무는 길게 늘어짐) + 머리 점
      const tl = p.tail ?? 0.07;
      ctx.strokeStyle = col; ctx.lineWidth = p.w ?? 0.55; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * tl, p.y - p.vy * tl); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r ?? 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  goRide(g, d, W, pass, free) {
    if ((g.rideAgain || 0) > this.t || PETS[g.kind].flock || d.id.startsWith('tree-') || g.roof || g.hunt || g.fetch || g.inside) return false;
    const n = footOf(W.id), c = centerOf(W);
    if (Math.hypot(c.i - (d.i + 0.5), c.j - (d.j + 0.5)) > RIDE.near) return false;
    g.rideAgain = this.t + 20; // 못 가도 한동안은 다시 안 찾음
    // 이미 오는·기다리는·타는 펫: RIDE.max 마리면 안 감. 그 펫들이 맡은 자리(타고 나서 내려올 자리 포함)는 피함
    // 가다가 밤·쓰다듬기 등으로 딴 데로 샌 펫(1분 넘게 못 닿음)은 셈에서 뺌
    const others = [...this.pets.values()].filter((o) => o !== g && (o.riding || (o.ride && this.t - o.ride.t < 60))).map((o) => (o.riding || o.ride).at);
    if (others.length >= RIDE.max) return false;
    const spots = [[n + 0.45, n - 0.5], [n - 0.5, n + 0.45], [n + 0.45, n - 1.5], [n - 1.5, n + 0.45], [n + 0.45, n + 0.45]]
      .map(([a, b]) => ({ i: W.i + a, j: W.j + b })).filter((p) => free(p.i, p.j) && !others.some((o) => Math.hypot(o.i - p.i, o.j - p.j) < 0.5))
      .sort((a, b) => Math.hypot(a.i - g.i, a.j - g.j) - Math.hypot(b.i - g.i, b.j - g.j));
    for (const at of spots) {
      const p = this.tilePath(g, at, pass, RIDE.path);
      if (!p && Math.hypot(at.i - g.i, at.j - g.j) > 0.5) continue;
      g.ride = { uid: W.uid, at, t: this.t }; g.run = false; g.wait = 0; g.pose = 'sit';
      g.tgt = p ? Scene.leg(p) : { i: at.i, j: at.j };
      return true;
    }
    return false;
  }
  // 승강장 앞에 닿으면: 빈 곤돌라 가운데 맨 아래에 가장 먼저 오는 것을 맡아 둠 (그때까지 앉아서 기다림)
  boardFerris(g, decor) {
    const R = g.ride; g.ride = null;
    const W = decor.find((x) => x.uid === R.uid);
    if (!W || this.edit || Math.hypot(R.at.i - g.i, R.at.j - g.j) > 0.3) return false;
    const F = FERRIS['ferris-wheel'], m = W.flip ? -1 : 1, ang = this.ferrisAngle(F, m), w = (Math.PI * 2) / F.period, TAU = Math.PI * 2;
    const riders = (this.ferrisRiders ||= new Map());
    let best = null;
    for (let k = 0; k < F.n; k++) {
      if (riders.get(k)?.riding?.k === k) continue;
      const a = ang + (k + 0.5) * TAU / F.n, gap = (((m * (Math.PI / 2 - a)) % TAU) + TAU) % TAU;
      let dt = gap / w;
      if (dt < RIDE.hop + 0.8) dt += F.period; // 너무 가까우면 다음 바퀴
      if (!best || dt < best.dt) best = { k, dt };
    }
    if (!best) return false;
    g.riding = { uid: W.uid, k: best.k, t0: this.t + best.dt, at: R.at, m };
    riders.set(best.k, g);
    g.tgt = null; g.pose = 'sit'; g.wait = 0; g.dir = Math.random() < 0.5 ? 1 : -1;
    return true;
  }
  // 타는 중: 기다릴 땐 승강장 앞에 앉아 있고('wait'), 뛰어오른 뒤부터 내려올 때까진 관람차가 그림('ride'). 다 탔으면 false.
  // 관람차를 치우거나 꾸미기를 켜면 바로 내려옴
  rideStep(g, decor) {
    const R = g.riding, F = FERRIS['ferris-wheel'], u = this.t - R.t0;
    const gone = this.edit || !decor.some((x) => x.uid === R.uid);
    if (!gone && u < -RIDE.hop) { Object.assign(g, R.at, { tgt: null, hunt: null, pose: 'sit', wait: 1, run: false }); return 'wait'; }
    if (!gone && u < F.period + RIDE.hop) { g.i = R.at.i; g.j = R.at.j; return 'ride'; }
    this.ferrisRiders?.delete(R.k);
    g.riding = null; g.rideAgain = this.t + RIDE.again;
    Object.assign(g, R.at, { tgt: null, hunt: null, lift: 0, run: false, pose: 'wag', wait: 2.5 });
    if (!gone) g.react = { kind: 'pat', t: this.t }; // 다 타고 내리면 신나서 하트 퐁퐁
    return false;
  }
  // 앉은 그림(8번 칸)에서 실제로 칠해진 곳 (화면 px): h = 발(ay)에서 머리 끝까지, w = 폭, cx = 폭 가운데가 발(ax)에서 오른쪽으로 떨어진 거리. 처음 한 번 재어 둠
  sitBox(kind, f = 8) {
    const cache = (this.sitB ||= {}), D = PETS[kind], key = f === 8 ? kind : `${kind}#${f}`;
    if (cache[key]) return cache[key];
    const img = this.spriteImgs[`img-tree-pet-${kind}`];
    if (!img) return { h: D.ay * D.s, w: D.cw * D.s, cx: 0 };
    const c = Object.assign(document.createElement('canvas'), { width: D.cw, height: D.ch }), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, (f % 4) * D.cw, Math.floor(f / 4) * D.ch, D.cw, D.ch, 0, 0, D.cw, D.ch);
    const p = g.getImageData(0, 0, D.cw, D.ch).data;
    let top = D.ch, x0 = D.cw, x1 = 0;
    for (let y = 0; y < Math.min(D.ch, Math.ceil(D.ay)); y++) for (let x = 0; x < D.cw; x++) if (p[(y * D.cw + x) * 4 + 3] > 40) { top = Math.min(top, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    if (x1 < x0) return (cache[key] = { h: D.ay * D.s, w: D.cw * D.s, cx: 0 });
    return (cache[key] = { h: Math.max(1, D.ay - top) * D.s, w: (x1 - x0 + 1) * D.s, cx: ((x0 + x1) / 2 - D.ax) * D.s });
  }
  // 곤돌라 안·뛰어오르는 펫 (그림자·하트 없이). k: 크기 배율, f: 동작 칸
  drawRider(g, x, y, k, f = 8) {
    const img = this.spriteImgs[`img-tree-pet-${g.kind}`], D = PETS[g.kind];
    if (!img) return;
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.scale((g.dir < 0 ? -1 : 1) * k * D.s, k * D.s);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (f % 4) * D.cw, Math.floor(f / 4) * D.ch, D.cw, D.ch, -D.ax, -D.ay, D.cw, D.ch);
    ctx.restore();
  }
  // 지붕 자리 (화면 논리 좌표): 그 장식 그림의 ROOFS 점, base = 장식 바로 위 깊이
  roofSpot(d, PTS = ROOFS) {
    const art = d.id.startsWith('tree-') ? 'world-tree' : artOf(d), sp = this.sp[art], img = this.spriteImgs[`img-tree-${art}`], pt = PTS[art] || PTS[d.id];
    if (!sp || !img || !pt) return null;
    const c = centerOf(d), n = footOf(d.id), k = sp.w / img.width, m = d.flip ? -1 : 1, x = iso.x(c.i, c.j), y = this.gy(c.i, c.j);
    return { x: x + m * (pt[0] * k - sp.ax), y: y + pt[1] * k - sp.ay, base: (n > 1 ? iso.y(d.i + n, d.j + n) - 4 : iso.y(c.i, c.j)) + 0.002 };
  }
  // 레서판다: 제 집(그루터기) 앞에서 타고 올라가 위 단에서 잠. 밤이면 아침까지, 낮잠은 12~22초
  // eat: 낮잠 대신 마루에서 deckSeq 동작을 한 번 하고 내려옴
  climbHome(g, d, door, lean = false, eat = false) {
    if (!this.roofSpot(d, lean ? LEANS : ROOFS)) return false;
    const [a, b] = PETS[g.kind].napLen || [12, 10]; // 낮잠 길이 a~a+b 초
    const D = PETS[g.kind], len = eat ? D.actSeqs[D.deckSeq].reduce((s, [, t]) => s + t, 0) + 0.3 : a + Math.random() * b;
    g.roof = { uid: d.uid, ph: 'go', t: 0, foot: { i: door.i, j: door.j }, climb: true, lean, eat, len };
    g.tgt = { i: door.i, j: door.j }; g.run = false; g.wait = 0;
    return true;
  }
  // 고양이가 올라갈 지붕 고르기: 집에서 7칸 안, 다른 고양이가 없는 지붕. 발치(뛰어오를 곳)는 그 장식 둘레의 빈칸 가운데 고양이에게 가까운 곳
  pickRoof(g, d, decor, free, clear) {
    const taken = new Set([...this.pets.values()].map((o) => o !== g && o.roof?.uid).filter(Boolean));
    const near = decor.filter((r) => ROOFS[r.id] && !CLIMB_HOMES.has(r.id) && !taken.has(r.uid) && !(r.id === 'pumpkin-carriage' && this.carriageBusy(r)) && !this.decorLift(r) === !this.liftAt(d.i, d.j) && Math.hypot(r.i - d.i, r.j - d.j) < 7 && !(this.edit && this.ghost?.uid === r.uid));
    if (!near.length) return false;
    const r = near[Math.floor(Math.random() * near.length)], n = footOf(r.id), feet = [];
    for (let a = -1; a <= n; a++) for (let b = -1; b <= n; b++) {
      if (a >= 0 && a < n && b >= 0 && b < n) continue;
      const p = { i: r.i + a + 0.5, j: r.j + b + 0.5 };
      if (free(p.i, p.j) && clear(g, p.i, p.j)) feet.push({ ...p, front: a === n || b === n });
    }
    if (!feet.length) return false;
    // 앞쪽(화면에서 보이는 쪽) 칸 먼저 — 뒤에서 뛰면 집을 뚫고 나는 것처럼 보임. 그 가운데 지붕 자리 바로 아래에 가까운 곳 (짧게 뛰어오르게)
    const top = this.roofSpot(r);
    if (!top) return false;
    const reach = (p) => Math.abs(iso.x(p.i, p.j) - top.x) + Math.abs(iso.y(p.i, p.j) - top.y) * 0.3;
    feet.sort((p, q) => (q.front - p.front) || reach(p) - reach(q));
    g.roof = { uid: r.uid, ph: 'go', t: 0, foot: { i: feet[0].i, j: feet[0].j } };
    g.tgt = feet[0]; g.run = false;
    return true;
  }
  // 지붕 낮잠 한 번: 발치로 걸어감 → 웅크렸다 → 뛰어올라 → 볕 쬐며 낮잠(20~45초) → 뛰어내려 → 착지.
  // 밤·비가 오거나 지붕이 사라지면 바로 내려옴. 지붕 위에선 g.scr(화면 좌표)에 그림
  roofNap(g, dt, decor, owl, walkTo, face) {
    const R = g.roof, d = decor.find((x) => x.uid === R.uid), top = d && this.roofSpot(d, R.lean ? LEANS : ROOFS);
    const done = () => { if (R.show && PETS[g.kind].fly) { Object.assign(g, { roof: null, scr: null, frame: null, lift: 0, tgt: null, pose: 'wag', seq: 1, nextSeq: null, wagAt: null, wait: 9.5 }); return; } /* 🥚 태어나자마자 첫 재채기 */ if (R.show) { Object.assign(g, { roof: null, scr: null, frame: null, lift: 0, tgt: null, pose: 'wag', seq: PETS[g.kind].pearl, nextSeq: null, wagAt: null, wait: PETS[g.kind].actRest + PEARL_LEN + 0.2, awake: this.t + PEARL_LEN + 9 }); return; } /* 🌙 깨자마자 구슬 놀이 → 질주 */ g.roof = null; g.scr = null; g.frame = null; g.lift = 0; g.tgt = null; g.pose = 'sit'; g.wait = 1 + Math.random() * 2; };
    if (!top) { if (R.ph === 'go' || R.ph === 'crouch') return done(); Object.assign(g, R.foot); return done(); }
    const fx = iso.x(R.foot.i, R.foot.j), fy = this.gy(R.foot.i, R.foot.j);
    // 레서판다(R.climb)는 제 집 위라 비·밤에도 그대로 자고, 낮엔 실컷 잔 뒤 내려옴
    const leave = (d.id === 'pumpkin-carriage' && this.carriageBusy(d)) || (R.eat ? R.t > R.len : R.climb ? !owl && R.t > R.len : owl || this.state?.weather === 'rain'); // 🎃 마차가 떠나려 하면 깜짝 놀라 뛰어내림
    const walkF = () => Math.floor(this.t * 8) % 4;
    const arc = (a, b, u, h) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * h });
    R.t += dt;
    if (R.ph === 'go') {
      if (leave) return done();
      g.tgt = R.foot;
      if (walkTo(R.foot, 1.3)) { g.tgt = null; R.ph = 'crouch'; R.t = 0; face(g, iso.inv(top.x, top.y).i, iso.inv(top.x, top.y).j); g.dir = top.x > fx ? 1 : -1; }
      return;
    }
    if (R.ph === 'crouch') { g.frame = R.climb ? 8 : 15; if (R.t > (R.climb ? 0.3 : 0.45)) { R.ph = 'up'; R.t = 0; } g.scr = { x: fx, y: fy, base: fy }; return; }
    // 사다리가 있는 집: 발치 → 사다리 아래 → 위 → 잠자리 (사다리 위까지는 집 앞 깊이)
    const via = R.climb && !R.lean && CLIMB_VIA[d.id], path = via && [{ x: fx, y: fy }, ...via.map((p) => this.roofSpot(d, { [d.id]: p })), top];
    const along = (u) => {
      const L = path.slice(1).map((p, k) => Math.hypot(p.x - path[k].x, p.y - path[k].y)), tot = L.reduce((a, b) => a + b, 0);
      let r = u * tot, k = 0;
      while (k < L.length - 1 && r > L[k]) r -= L[k++];
      const a = path[k], b = path[k + 1], v = L[k] ? r / L[k] : 1;
      return { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v, last: k === L.length - 1, tot, dx: b.x - a.x };
    };
    if (R.climb && R.ph === 'up') {
      if (path) {
        // 사다리로: 두 팔 든 걸음(climbF)으로 천천히
        const D = PETS[g.kind], tot = along(0).tot, u = Math.min(1, R.t / (0.6 + tot / 7)), p = along(u);
        g.frame = D.climbF ? D.climbF[Math.floor(R.t / 0.2) % D.climbF.length] : walkF();
        if (Math.abs(p.dx) > 0.5) g.dir = p.dx > 0 ? 1 : -1;
        g.scr = { x: p.x, y: p.y, base: p.last ? top.base : Math.max(fy, top.base) };
        if (u >= 1) { R.ph = 'nap'; R.t = 0; g.pose = 'nap'; g.frame = null; g.wait = 0; }
        return;
      }
      if (PETS[g.kind].hopUp) { // 🌙 아기 구미호: 방석으로 폴짝
        const u = Math.min(1, R.t / FOX_BED.up), p = arc({ x: fx, y: fy }, top, u, 6); g.frame = u < 0.75 ? 5 : 6; g.dir = top.x >= fx ? 1 : -1; g.scr = { x: p.x, y: p.y, base: u < 0.45 ? Math.max(fy, top.base) : top.base };
        if (u >= 1) { R.ph = 'nap'; R.t = 0; g.pose = 'nap'; g.frame = null; g.wait = 0; g.dir = 1; }
        return;
      }
      if (PETS[g.kind].fly) { // 🐉 눈꽃 아기 용: 파닥파닥 둥지로 내려앉음
        const u = Math.min(1, R.t / 1.1), e = u * u * (3 - 2 * u), p = arc({ x: fx, y: fy }, top, e, 0); g.lift = Math.sin(e * Math.PI) * 8; g.frame = Math.floor(R.t * 11) % 4; g.dir = top.x >= fx ? 1 : -1; g.scr = { x: p.x, y: p.y, base: u < 0.4 ? Math.max(fy, top.base) : top.base };
        if (u >= 1) { R.ph = 'nap'; R.t = 0; g.pose = 'nap'; g.frame = null; g.wait = 0; g.lift = 0; }
        return;
      }
      if (PETS[g.kind].perch) { // 부엉이: 날갯짓하며 가지로 날아오름
        const far = Math.hypot(top.x - fx, top.y - fy), u = Math.min(1, R.t / (0.8 + far * 0.012)), p = arc({ x: fx, y: fy }, top, Math.sin(u * Math.PI / 2), 8);
        g.frame = u > 0.92 ? PETS[g.kind].landF ?? 26 : 4 + (Math.floor(this.t * 14) % 4); g.dir = top.x >= fx ? 1 : -1;
        g.scr = { x: p.x, y: p.y, base: u < 0.3 ? Math.max(fy, top.base) : top.base };
        if (u >= 1) { R.ph = 'nap'; R.t = 0; g.pose = 'sit'; g.frame = null; g.wait = 0.6; }
        return;
      }
      // 기어오르기: 곧게, 걷는 칸으로 천천히
      const far = Math.hypot(top.x - fx, top.y - fy), u = Math.min(1, R.t / (0.9 + far * 0.02));
      g.frame = PETS[g.kind].bath && u > 0.6 ? 20 : walkF(); g.dir = top.x >= fx ? 1 : -1; // 카피바라: 물에 닿으면 몸을 담근 칸으로
      g.scr = { x: fx + (top.x - fx) * u, y: fy + (top.y - fy) * u, base: u < 0.3 ? Math.max(fy, top.base) : top.base };
      if (u >= 1) { R.ph = 'nap'; R.t = 0; g.pose = 'nap'; g.frame = null; g.wait = 0; }
      return;
    }
    if (R.ph === 'up') {
      // 높은 지붕일수록 조금 더 오래·높이 뜀
      const far = Math.hypot(top.x - fx, top.y - fy), u = Math.min(1, R.t / (0.3 + far * 0.008)), p = arc({ x: fx, y: fy }, top, u, 4 + far * 0.15);
      g.frame = u < 0.15 ? 12 : 13; g.scr = { x: p.x, y: p.y, base: u < 0.5 ? Math.max(fy, top.base) : top.base };
      if (u >= 1) { R.ph = 'nap'; R.t = 0; R.len = 20 + Math.random() * 25; g.pose = 'nap'; g.frame = null; g.wait = 0; }
      return;
    }
    if (R.ph === 'nap') {
      g.scr = { x: top.x, y: top.y, base: top.base };
      if (R.lean) g.dir = d.flip ? 1 : -1; // 머리를 굴 쪽으로
      if (R.eat && PETS[g.kind].deckFace) g.dir = d.flip ? -1 : 1; // 수달: 웅덩이 쪽을 보고
      if (R.eat) { if (g.pose !== 'wag') { g.pose = 'wag'; g.seq = PETS[g.kind].deckSeq; g.wagAt = null; } } // 마루에서 냠냠
      else if (PETS[g.kind].perchSeqs && owl) { // 부엉이: 밤엔 가지 위에서 깨어 두리번·부엉 (가끔 꾸벅). 앵무새는 그대로 잠
        if ((g.wait -= dt) <= 0) {
          const D = PETS[g.kind], r = Math.random();
          if (r < 0.6) { g.pose = 'wag'; g.seq = D.perchSeqs[Math.floor(Math.random() * D.perchSeqs.length)]; g.wagAt = null; g.wait = D.actSeqs[g.seq].reduce((a, [, s]) => a + s, 0) + 0.3; }
          else if (r < 0.9) { g.pose = 'sit'; g.wait = 1.5 + Math.random() * 3; if (Math.random() < 0.4) g.dir = -g.dir; }
          else { g.pose = 'nap'; g.wait = 5 + Math.random() * 5; }
        }
      }
      else if (g.wait > 0) g.wait -= dt; else g.pose = 'nap'; // 쓰다듬으면 잠깐 깨어 꼬리를 흔들다 다시 잠
      if (R.climb ? leave : leave || R.t > R.len) { R.ph = 'down'; R.t = 0; g.dir = fx > top.x ? 1 : -1; }
      return;
    }
    if (R.climb && R.ph === 'down' && path) {
      // 사다리로 내려옴 (걷는 칸)
      const tot = along(0).tot, u = Math.min(1, R.t / (0.5 + tot / 9)), p = along(1 - u);
      g.frame = walkF(); if (Math.abs(p.dx) > 0.5) g.dir = p.dx > 0 ? -1 : 1;
      g.scr = { x: p.x, y: p.y, base: p.last ? top.base : Math.max(fy, top.base) };
      if (u >= 1) { R.ph = 'land'; R.t = 0; Object.assign(g, R.foot); }
      return;
    }
    if (R.ph === 'wake') { // 🌙 긴 잠에서 깸: 눈 뜨고 → 앉아 갸웃 → 퉤, 구슬을 뱉고 → 폴짝 내려옴
      let u = R.t; const S = FOX_BED.wake.find(([, s]) => (u < s ? true : (u -= s, false))); g.scr = { x: top.x, y: top.y, base: top.base }; g.pose = 'sit'; g.dir = 1; g.frame = S ? S[0] : 23;
      if (!S) { R.ph = 'down'; R.t = 0; R.show = true; g.dir = fx > top.x ? 1 : -1; }
      return;
    }
    if (R.climb && R.ph === 'down' && PETS[g.kind].hopUp) {
      const u = Math.min(1, R.t / FOX_BED.up), p = arc(top, { x: fx, y: fy }, u, 5); g.frame = u < 0.75 ? 5 : 6; g.dir = fx >= top.x ? 1 : -1; g.scr = { x: p.x, y: p.y, base: u < 0.55 ? top.base : Math.max(fy, top.base) };
      if (u >= 1) { R.ph = 'land'; R.t = 0; Object.assign(g, R.foot); }
      return;
    }
    if (R.climb && R.ph === 'down' && PETS[g.kind].fly) { // 🐉 둥지에서 날아 내려옴 (태어날 땐 더 높이)
      const u = Math.min(1, R.t / (R.show ? 1.8 : 1.1)), e = u * u * (3 - 2 * u), p = arc(top, { x: fx, y: fy }, e, 0); g.lift = R.show ? 3 * (1 - e) + Math.sin(e * Math.PI) * 15 : Math.sin(e * Math.PI) * 8; g.frame = Math.floor(R.t * 11) % 4; g.dir = fx >= top.x ? 1 : -1; g.scr = { x: p.x, y: p.y, base: R.show ? 1e8 : u < 0.6 ? top.base : Math.max(fy, top.base) };
      if (u >= 1) { R.ph = 'land'; R.t = 0; g.lift = 0; Object.assign(g, R.foot); }
      return;
    }
    if (R.climb && R.ph === 'down' && PETS[g.kind].perch) { // 부엉이: 가지에서 날아 내려옴
      const far = Math.hypot(top.x - fx, top.y - fy), u = Math.min(1, R.t / (0.7 + far * 0.01)), p = arc(top, { x: fx, y: fy }, u, 5);
      g.frame = u > 0.85 ? PETS[g.kind].landF ?? 26 : 4 + (Math.floor(this.t * 14) % 4); g.dir = fx >= top.x ? 1 : -1;
      g.scr = { x: p.x, y: p.y, base: u < 0.7 ? top.base : Math.max(fy, top.base) };
      if (u >= 1) { R.ph = 'land'; R.t = 0; Object.assign(g, R.foot); }
      return;
    }
    if (R.climb && R.ph === 'down') {
      const far = Math.hypot(top.x - fx, top.y - fy), u = Math.min(1, R.t / (0.8 + far * 0.018));
      g.frame = PETS[g.kind].bath && u < 0.4 ? 20 : walkF(); g.dir = fx >= top.x ? 1 : -1;
      g.scr = { x: top.x + (fx - top.x) * u, y: top.y + (fy - top.y) * u, base: u < 0.7 ? top.base : Math.max(fy, top.base) };
      if (u >= 1) { R.ph = 'land'; R.t = 0; Object.assign(g, R.foot); }
      return;
    }
    if (R.ph === 'down') {
      const far = Math.hypot(top.x - fx, top.y - fy), u = Math.min(1, R.t / (0.28 + far * 0.007)), p = arc(top, { x: fx, y: fy }, u, 3 + far * 0.08);
      g.frame = 13; g.scr = { x: p.x, y: p.y, base: u < 0.6 ? top.base : Math.max(fy, top.base) };
      if (u >= 1) { R.ph = 'land'; R.t = 0; Object.assign(g, R.foot); }
      return;
    }
    if (R.ph === 'land') { g.frame = R.climb ? 8 : 14; g.scr = { x: fx, y: fy, base: fy }; if (R.t > 0.3) done(); }
  }
  // 하트 3개 이상 동물: 쉬고 있는(앉거나 해먹에 누운) 일꾼마다 가까운 동물 둘까지 옆자리로 (집에서 9칸 안).
  // 밤에 자러 가는 강아지는 빼고. 돌려줌: 집 uid → { i, j: 갈 자리, wi, wj: 일꾼 자리, nap }
  petBuddies(homes, hearts, owl) {
    const out = new Map(), used = new Set();
    const rest = [...(this.crew?.values() || [])].filter((f) => f.seat && !f.tgt);
    const SIDE = [[0.55, 0.35], [-0.35, 0.55]];
    for (const f of rest) {
      const nap = this.state?.decor?.find((x) => x.uid === f.seat.uid)?.id === 'hammock';
      const piggy = new Set([...(this.pets?.values() || [])].filter((p) => p.mount || p.passenger).map((p) => p.uid)); // 🦫 업고 업힌 동안은 일꾼 옆으로 안 감
    // 🪵 일꾼 옆까지 곧장 가는 길에 울타리가 있으면 안 감 (우리 안에 사는 동물이 울타리를 뚫고 나가지 않게)
    const pet = (d) => [...(this.pets?.values() || [])].find((p) => p.uid === d.uid);
    const near = homes.filter((d) => !used.has(d.uid) && !piggy.has(d.uid) && hearts(d.uid) >= 3 && !(owl && !PETS[this.petOf[d.id]]?.hunt) && Math.hypot(d.i - f.i, d.j - f.j) < 9
        && !fenceLine(pet(d) || { i: d.i + 0.5, j: d.j + 0.5 }, { i: f.i + 0.5, j: f.j + 0.5 }))
        .sort((a, b) => Math.hypot(a.i - f.i, a.j - f.j) - Math.hypot(b.i - f.i, b.j - f.j)).slice(0, 2);
      near.forEach((d, k) => { used.add(d.uid); out.set(d.uid, { i: f.i + SIDE[k][0], j: f.j + SIDE[k][1], wi: f.i, wj: f.j, nap }); });
    }
    return out;
  }
  // 🦫 카피바라 업기 (PIGGY) — 둘 다 아무 일 없이 쉬는 중인지
  piggyFree(g) {
    return !(g.mount || g.passenger || g.tree || g.hunt || g.fetch || g.roof || g.feast || g.stolen || g.ride || g.riding || g.bathGo || g.bathing || g.drink || g.sip
      || g.chase || g.jump || g.watch != null || g.fishGo || g.inside || g.sill || g.shade || g.bed || g.wantDeck || g.scr || g.frame != null);
  }
  // 근처에서 쉬는 작은 동물(→ 카피바라 등에 탐)·큰 동물(→ 카피바라가 그 등에 탐) 하나를 골라, 탈 쪽이 태울 쪽으로 곧장 걸어감
  piggyStart(g, buddies, clear) {
    const near = [...this.pets.values()].filter((o) => o !== g && (PIGGY.small.has(o.kind) || PIGGY.big.has(o.kind)) && !o.tgt && o.pose !== 'nap'
      && (o.piggyAgain || 0) < this.t && this.piggyFree(o) && !buddies.get(o.uid) && Math.hypot(o.i - g.i, o.j - g.j) < PIGGY.near);
    if (!near.length) return;
    const o = near[Math.floor(Math.random() * near.length)], [rider, carrier] = PIGGY.big.has(o.kind) ? [g, o] : [o, g];
    if (!clear(rider, carrier.i, carrier.j)) return;
    rider.mount = { c: carrier, ph: 'go', t: 0, len: PIGGY.ride[0] + Math.random() * (PIGGY.ride[1] - PIGGY.ride[0]) };
    rider.tgt = null; rider.lift = 0; rider.seq = null;
    carrier.passenger = rider; carrier.tgt = null; carrier.pose = 'sit'; carrier.wait = 1;
  }
  // 탄 동물: 다가가기(go) → 폴짝 올라타기(up) → 타고 다니기(ride) → 옆으로 폴짝 내리기(down)
  piggyStep(g, dt, free) {
    const M = g.mount, c = M.c;
    if (![...this.pets.values()].includes(c) || (M.ph !== 'down' && c.passenger !== g)) { this.piggyDrop(g); return; } // 태운 동물이 사라졌거나 그만둠
    M.t += dt;
    if (M.ph === 'go') {
      const di = c.i - g.i, dj = c.j - g.j, dist = Math.hypot(di, dj), step = (PETS[g.kind].walkV || 1.3) * dt;
      if (Math.abs(iso.x(c.i, c.j) - iso.x(g.i, g.j)) > 0.5) g.dir = iso.x(c.i, c.j) > iso.x(g.i, g.j) ? 1 : -1;
      if (dist < 0.55) { M.ph = 'up'; M.t = 0; M.from = { i: g.i, j: g.j }; g.tgt = null; return; }
      if (M.t > PIGGY.go) { this.piggyOff(c, free); return; } // 못 닿으면 없던 일로
      g.tgt = { i: c.i, j: c.j }; g.run = false; g.i += (di / dist) * step; g.j += (dj / dist) * step;
      return;
    }
    if (M.ph === 'up' && M.t >= PIGGY.hop) { M.ph = 'ride'; M.t = 0; c.wait = 0.8; }
    else if (M.ph === 'ride' && M.t >= M.len) this.piggyOff(c, free);
    else if (M.ph === 'down' && M.t >= PIGGY.hop) { this.piggyDrop(g); return; }
    g.dir = c.dir; g.i = c.i; g.j = c.j; // 깊이·누르기는 태운 동물 자리로
  }
  // 태운 동물이 그만둘 때: 다가오던 중이면 그 자리에서 없던 일로, 타고 있었으면 옆 빈자리로 폴짝 내림
  piggyOff(c, free) {
    const g = c.passenger, M = g?.mount;
    c.passenger = null; c.wait = Math.min(c.wait || 0, 1);
    if (!M || M.c !== c) return;
    if (M.ph === 'go') { this.piggyDrop(g); return; }
    if (M.ph === 'down') return;
    const fi = c.fi || 0, fj = c.fj || 1;
    M.to = [[fj, -fi], [-fj, fi], [-fi, -fj]].map(([a, b]) => ({ i: c.i + a * 0.6, j: c.j + b * 0.6 })).find((p) => !free || free(p.i, p.j)) || { i: c.i, j: c.j };
    M.ph = 'down'; M.t = 0; M.back = this.piggyBack(c);
  }
  piggyDrop(g) {
    const M = g.mount;
    if (!M) return;
    if (M.to) Object.assign(g, M.to);
    g.mount = null; g.tgt = null; g.lift = 0; g.pose = 'wag'; g.wait = 1.5 + Math.random();
    if (M.c.passenger === g) { M.c.passenger = null; M.c.wait = Math.min(M.c.wait || 0, 1); }
    g.piggyAgain = M.c.piggyAgain = this.t + PIGGY.again;
  }
  // 태운 동물의 등 자리 (화면 논리 좌표) — 걸을 때 걸음마다 살짝 들썩
  piggyBack(c) {
    const box = this.sitBox(c.kind, PIGGY.stand[c.kind] ?? 8), S = PIGGY.seat[c.kind] || [0.08, 0.6], m = c.dir < 0 ? -1 : 1;
    const x = iso.x(c.i, c.j), y = this.gy(c.i, c.j) - this.bridgeLift(c.i, c.j), bob = c.tgt ? Math.abs(Math.sin((this.t + c.ph * 10) * 8)) * 0.35 : 0;
    return { x: x + m * (box.cx - box.w * S[0]), y: y - box.h * S[1] - bob, base: this.actorBase(c.i, c.j, y) + (PIGGY.front.has(c.kind) ? 0.002 : -0.002) };
  }
  // 탄 동물을 그릴 자리·칸: 오르내릴 땐 땅 ↔ 등 사이를 폴짝 (뛰는 칸)
  piggyPos(g) {
    const M = g.mount, c = M.c, back = this.piggyBack(c), sit = PIGGY.sit[g.kind] ?? 8;
    if (M.ph === 'ride') return { ...back, f: sit };
    const u = Math.min(1, M.t / PIGGY.hop), e = u * u * (3 - 2 * u), gp = (p) => ({ x: iso.x(p.i, p.j), y: this.gy(p.i, p.j) });
    const [A, B] = M.ph === 'up' ? [gp(M.from), back] : [back, gp(M.to)];
    return { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e - Math.sin(u * Math.PI) * 4, base: back.base, f: u < 0.9 ? 4 : sit };
  }
  // 🦫 등에 태운 동물: 다가오고 오르내리는 동안은 가만히 서 있고, 타는 동안은 집 둘레를 천천히 거닐다 멈춰 섬 (뛰거나 동작·잠 없이)
  carryStep(g, dt, d, spot, walkTo, free, clear) {
    const M = g.passenger.mount;
    g.run = false; g.seq = null; g.nextSeq = null;
    if (M.ph !== 'ride') { g.tgt = null; g.pose = 'sit'; return; }
    if (g.tgt) {
      if (walkTo(g.tgt, 1.3)) g.tgt = g.tgt.rest?.length ? Scene.nextLeg(g.tgt) : null;
      if (!g.tgt) { g.pose = 'sit'; g.wait = 1.5 + Math.random() * 2.5; }
      return;
    }
    g.pose = 'sit';
    if ((g.wait -= dt) > 0) return;
    // 집 둘레에서 갈 곳을 찾되(spot), 집 둘레가 좁아(판다 마루 띠 등) 못 찾으면 지금 자리 둘레 1~2칸 빈 곳으로 — 집에서 4칸 넘게는 안 감
    g.tgt = spot(d, false, g);
    for (let k = 0; k < 12 && !g.tgt; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 1.4, p = { i: g.i + Math.cos(a) * r, j: g.j + Math.sin(a) * r };
      if (Math.hypot(p.i - (g.home?.i ?? g.i), p.j - (g.home?.j ?? g.j)) < 4 && free(p.i, p.j) && clear(g, p.i, p.j)) g.tgt = p;
    }
    if (!g.tgt) g.wait = 2;
  }
  // 🦌 이슬 샘(집에서 10칸 안)의 앞쪽 빈칸으로 걸어감 (돌아가는 길). 갈 수 있으면 true
  goDrink(g, home, decor, pass) {
    const springs = decor.filter((x) => x.id === 'dew-spring' && Math.hypot(x.i - home.i, x.j - home.j) < 10);
    if (!springs.length) return false;
    const sp = springs[Math.floor(Math.random() * springs.length)];
    // 잎 반대쪽 옆에 바짝 붙어, 샘 가운데보다 반 칸쯤 뒤에 섬 → 고개를 숙이면 주둥이가 물에 닿고 앞쪽 돌테두리가 입을 가림
    // (화면 기준: 샘 가운데에서 옆으로 11px, 위로 5px. 잎은 그림 오른쪽 → 왼쪽에 섬, 뒤집힌 샘은 반대)
    const [a, b] = sp.flip ? [0.03, -0.66] : [-0.66, 0.03];
    const p = this.tilePath(g, { i: sp.i + 0.5 + a, j: sp.j + 0.5 + b }, pass);
    if (p) { g.tgt = Scene.leg(p); g.run = false; g.sip = true; g.drink = { uid: sp.uid, i: sp.i + 0.5, j: sp.j + 0.5, at: { i: sp.i + 0.5 + a, j: sp.j + 0.5 + b } }; return true; }
    return false;
  }
  // 💧 이슬 샘: 잎 끝에 물방울이 맺혀(커짐) → 똑 떨어져 → 샘물에 동그라미 물결 두 겹 (2.4초마다)
  drawDewFx(d, x, y, seed) {
    const ctx = this.ctx, K = 31 / 340, m = d.flip ? -1 : 1, P = (px, py) => [x + m * (px - 170) * K, y + (py - 203) * K];
    // 그림에 잎 끝 물방울이 이미 그려져 있음 → 그 아래(190,113)에서 작은 방울이 떨어짐
    const [tx, ty] = P(190, 113), [, wy] = P(190, 131), u = ((this.t + seed) / 2.4) % 1;
    ctx.save();
    ctx.fillStyle = 'rgba(225,248,255,0.95)'; ctx.strokeStyle = 'rgba(90,150,180,0.7)'; ctx.lineWidth = 0.12;
    if (u < 0.55) {}
    else if (u < 0.72) { const v = (u - 0.55) / 0.17, py = ty + (wy - ty) * v * v; ctx.beginPath(); ctx.ellipse(tx, py, 0.28, 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else {
      const v = (u - 0.72) / 0.28;
      for (const [k, a] of [[0, 1], [0.35, 0.7]]) {
        const w = v - k; if (w <= 0) continue;
        ctx.strokeStyle = `rgba(255,255,255,${(0.9 * a * (1 - w)).toFixed(3)})`; ctx.lineWidth = 0.35;
        ctx.beginPath(); ctx.ellipse(tx, wy, 0.6 + w * 3.4, (0.6 + w * 3.4) * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (v < 0.35) { ctx.fillStyle = 'rgba(235,250,255,0.9)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(tx + s * v * 2.4, wy - Math.sin(v / 0.35 * Math.PI) * 1.3, 0.22, 0, Math.PI * 2); ctx.fill(); } }
    }
    ctx.restore();
  }
  // 🦌 물 마시는 주둥이 둘레 물결 (1.1초마다 한 겹씩)
  drawSip(x, y) {
    const ctx = this.ctx;
    ctx.save(); ctx.lineWidth = 0.3;
    for (const k of [0, 0.5]) {
      const u = ((this.t / 1.1) + k) % 1, r = 0.6 + u * 3;
      ctx.strokeStyle = `rgba(235,250,255,${(0.85 * (1 - u)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  // 🦌 은빛 수사슴 발자취: 걸을 때 발굽 둘레에 은빛 반짝이가 피어올라 사라짐 (1.2초)
  drawStagTrail() {
    const ctx = this.ctx, T = (this.stagTrail ||= []);
    while (T.length && this.t - T[0].t > 1.2) T.shift();
    ctx.save();
    for (const p of T) {
      const u = (this.t - p.t) / 1.2, r = (1 - u) * (0.7 + p.r * 0.5), x = p.x, y = p.y - u * 3.2;
      ctx.globalAlpha = (1 - u) * (0.6 + 0.4 * Math.sin(this.t * 18 + p.r * 9) ** 2);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.6); ctx.quadraticCurveTo(x, y, x + r * 1.6, y); ctx.quadraticCurveTo(x, y, x, y + r * 1.6); ctx.quadraticCurveTo(x, y, x - r * 1.6, y); ctx.quadraticCurveTo(x, y, x, y - r * 1.6);
      ctx.fill();
    }
    ctx.restore();
  }
  // 🦌 앞발 들고 일어설 때: 발굽 아래에서 은빛 고리가 퍼지고 빛 조각이 튐 (1초)
  drawStagRear(x, y, e) {
    const ctx = this.ctx, u = Math.min(1, e / 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [k, a] of [[0, 1], [0.25, 0.6]]) {
      const w = u - k; if (w <= 0) continue;
      const r = 2 + w * 9;
      ctx.strokeStyle = `rgba(215,245,255,${(0.8 * a * (1 - w)).toFixed(3)})`; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = `rgba(240,255,250,${(1 - u).toFixed(3)})`;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, r = 2 + u * 7; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y - 6 * Math.sin(u * Math.PI) * (0.5 + (k % 3) * 0.3) + Math.sin(a) * r * 0.45, 0.35, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // 🦉 부엉이가 부엉 우는 중인지 (hootSeq 동작) — 우는 동안 음표
  hooting(g) {
    const D = PETS[g.kind];
    return D?.hootSeq != null && g.pose === 'wag' && g.seq === D.hootSeq && !g.tgt && g.frame == null;
  }
  // 부엉 음표: 머리 옆에서 ♪·♫ 가 번갈아 피어올라 흔들리며 사라짐 (0.55초마다 하나, 1.6초 동안)
  drawHoot(x, y, g) {
    const ctx = this.ctx, t0 = g.wagAt ?? this.t, e = this.t - t0, m = g.dir < 0 ? -1 : 1, top = y - 9.5;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = 0; k * 0.55 <= e; k++) {
      const u = (e - k * 0.55) / 1.6;
      if (u < 0 || u > 1) continue;
      const nx = x + m * (2.2 + u * 3.5) + Math.sin((u * 3 + k) * Math.PI) * 0.9, ny = top - u * 7;
      ctx.globalAlpha = Math.min(1, u * 5) * (1 - u) ** 0.7;
      ctx.font = `700 ${(2.6 + u * 0.8).toFixed(2)}px sans-serif`;
      ctx.lineWidth = 0.35; ctx.strokeStyle = 'rgba(90,60,30,0.55)'; ctx.fillStyle = ['#fff6d0', '#ffe0f0', '#e2f6ff'][k % 3];
      ctx.shadowColor = 'rgba(255,240,190,0.9)'; ctx.shadowBlur = 3; // 밤에도 또렷하게 은은히 빛남
      const s = k % 2 ? '♫' : '♪';
      ctx.strokeText(s, nx, ny); ctx.fillText(s, nx, ny);
    }
    ctx.restore();
  }
  // 하트 5개 아기 사슴이 지나간 자리의 들꽃: 피어났다가 40초쯤 뒤 시듦
  dropFlower(i, j) {
    const F = (this.wildflowers ||= []);
    const cols = ['#ffffff', '#ffd84a', '#ff9ec0', '#c7a6ff', '#9fd7ff'];
    F.push({ i: i + (Math.random() - 0.5) * 0.3, j: j + (Math.random() - 0.5) * 0.3, t: this.t, col: cols[Math.floor(Math.random() * cols.length)], n: 1 + Math.floor(Math.random() * 3) });
    if (F.length > 60) F.shift();
  }
  drawWildflower(w) {
    const ctx = this.ctx, age = this.t - w.t, life = 40;
    if (age > life) return;
    const grow = Math.min(1, age / 0.6), fade = Math.min(1, (life - age) / 6), x = iso.x(w.i, w.j), y = this.gy(w.i, w.j);
    ctx.save();
    ctx.globalAlpha = fade;
    for (let k = 0; k < w.n; k++) {
      const fx = x + (k - (w.n - 1) / 2) * 2, fy = y - (k % 2) * 0.7, h = 2 * grow, r = 0.75 * grow;
      ctx.strokeStyle = '#3f8a2c'; ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - h); ctx.stroke();
      ctx.fillStyle = w.col;
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * r * 0.9, fy - h + Math.sin(a) * r * 0.6, r * 0.6, r * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#e8a020'; ctx.beginPath(); ctx.arc(fx, fy - h, r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // 토끼가 쉴 때: 세수(앞발로 입·눈·귀를 차례로 문지름)와 오물오물(풀 물기 → 씹기 → 삼키기)을 번갈아 몇 초씩
  // 서성일 때 (act 동물): 7초 주기 중 2초만 4줄 동작(12~15, 초당 4칸 × 두 번), 나머지는 기본 자세 8.
  // t 에 동물마다 다른 g.ph 가 섞여 있어 셋이 한꺼번에 움직이지 않음
  actIdle(t, D = {}, g = {}) {
    if (D.actSeqs) {
      // 정해진 동작 순서 (칸, 초): 멈춰 선 지 actRest 초 뒤에 한 번만 (t = 멈춰 선 뒤 지난 시간). 순서는 멈춰 설 때 고름(g.seq)
      let u = t - D.actRest;
      if (u < 0) return 8;
      for (const [f, s] of D.actSeqs[g.seq ?? 0]) { if (u < s) return f; u -= s; }
      return 8;
    }
    const u = t % 7;
    return u < 5 ? 8 : 12 + (Math.floor((u - 5) * 4) % 4);
  }
  // 동물 시트 칸마다 그림자 자리: 몸 아래 절반의 가로 폭 (누운 몸도 머리~엉덩이까지) 가운데(cx, 기준점에서)·반폭(hw), 시트 px. 처음 한 번 잼
  petShadow(kind, img, D) {
    this.shadowFit ||= {};
    if (kind in this.shadowFit) return this.shadowFit[kind];
    const W = img.naturalWidth || img.width, Hh = img.naturalHeight || img.height;
    if (!W) return null;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const px = cx.getImageData(0, 0, W, Hh).data, out = [];
    for (let f = 0; f < Math.floor(Hh / D.ch) * 4; f++) {
      const x0 = (f % 4) * D.cw, y0 = Math.floor(f / 4) * D.ch, a = (x, y) => px[((y0 + y) * W + x0 + x) * 4 + 3] > 40;
      let top = -1, bot = -1;
      for (let y = 0; y < D.ch; y++) for (let x = 0; x < D.cw; x += 2) if (a(x, y)) { if (top < 0) top = y; bot = y; break; }
      if (bot < 0) { out.push(null); continue; }
      let lo = D.cw, hi = -1;
      for (let y = Math.round(bot - (bot - top) * 0.5); y <= bot; y++) for (let x = 0; x < D.cw; x++) if (a(x, y)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      out.push({ cx: (lo + hi) / 2 - D.ax, hw: ((hi - lo) / 2) * 0.85 });
    }
    return (this.shadowFit[kind] = out);
  }
  // 잠 (act 동물): 엎드리고(16) 몸을 말고(17) 나서 숨쉬기 18·19 를 천천히 오감
  napFrame(g, D = {}) {
    g.napAt ??= this.t; // 잠들기 시작한 때 (깨면 drawPet 에서 지움)
    const e = this.t - g.napAt;
    if (D.napSeq) { let v = e % (D.napSeq.len ??= D.napSeq.reduce((a, [, s]) => a + s, 0)); for (const [f, s] of D.napSeq) if ((v -= s) < 0) return f; } // 눈꽃 아기 용: 새근새근 자다가 꿈에서도 날개를 파닥
    if (D.naps) return D.naps[Math.floor(e / 0.75) % D.naps.length]; // 구미호: 꼬리를 덮고 새근새근
    if (D.napF != null) return D.napF; // 잠 칸이 한 장뿐인 동물 (아기 곰)
    // 판다 벌렁 잠: 숨쉬기 42·43 을 천천히 오가다 가끔 팔 뻗기(44)·콧방울(45)
    const back = (v) => (v > 9 && v < 11.5 ? 44 : v > 19 && v < 22 ? 45 : Math.floor(v / 1.6) % 2 ? 43 : 42);
    if (D.napMix && g.roof?.lean) return back(e % 24); // 굴에 기대: 벌렁 누워서만
    // 카피바라 온천욕: 눈 뜨고 담갔다 → 지그시 → 김 모락모락(볼 발그레)과 꾸벅을 천천히 오감
    if (D.bath && g.roof) return e < 1.6 ? 20 : e < 3.2 ? 21 : [22, 22, 21, 23, 23, 21][Math.floor((e - 3.2) / 1.8) % 6];
    if (D.napMix) {
      // 판다: 몸 말고 8초 → 뒤로 벌렁 누워 24초 를 번갈아
      const u = e % 32;
      return u < 8 ? 16 : back(u - 8);
    }
    return e < 0.4 ? 16 : e < 0.8 ? 17 : 18 + (Math.floor((e - 0.8) / 1.3) % 2);
  }

  // 수달 조개 씻기: 조개를 담근 자리에서 물결 동그라미가 번지고(0.7초마다 하나씩, 둘이 겹침) 작은 물방울이 튐
  drawWashRipple(x, y, t) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineWidth = 0.5;
    for (let q = 0; q < 2; q++) {
      const u = ((t / 0.7) + q * 0.5) % 1, r = 1 + u * 5;
      ctx.strokeStyle = `rgba(255,255,255,${(0.95 * (1 - u)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(x + 0.6, y + 0.3, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(225,245,255,0.9)';
    for (let q = 0; q < 3; q++) {
      const u = ((t * 2.4) + q / 3) % 1, a = (q - 1) * 0.9;
      ctx.globalAlpha = 1 - u;
      ctx.beginPath(); ctx.arc(x + Math.sin(a) * u * 2.2, y - Math.sin(u * Math.PI) * 1.6 - 0.2, 0.28, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  rabbitIdle(t) {
    const phase = t % 10;
    if (phase < 4) return RABBIT_GROOM[Math.floor(phase * 3) % RABBIT_GROOM.length]; // 세수 4초 (초당 3칸)
    return RABBIT_MUNCH[Math.floor(phase * 5) % RABBIT_MUNCH.length]; // 오물오물 6초 (초당 5칸)
  }
  // 사뿐 걸음(tip)의 떠 있는 정도 0~1: 두 칸이 한 걸음 — 딛는 칸 가운데서 0, 발이 모이는 칸 가운데서 1
  tipAir(g) {
    const u = ((this.t + g.ph * 10) * PETS[g.kind].walkFps % 2) / 2;
    return (1 + Math.cos((u - 0.75) * 2 * Math.PI)) / 2;
  }
  // 늘 나는 동물(fly): u 떠 있는 정도 0~1 · k 날갯짓 칸 · z 높이 (날개를 내리치면 몸이 들림) · sway 뒤뚱거림
  flyAir(g) {
    const [slow, fast] = PETS[g.kind].fly, A = (g.air ||= { u: g.tgt ? 1 : 0, p: g.ph * 4, at: this.t }), dt = Math.min(0.1, Math.max(0, this.t - A.at)), up = !!g.tgt && g.frame == null; A.at = this.t;
    A.u = Math.min(1, Math.max(0, A.u + dt * (up ? 2.2 : -1.4))); A.p = (A.p + dt * ((up && A.u < 1) || g.run ? fast : slow)) % 4;
    const e = A.u * A.u * (3 - 2 * A.u);
    g.airZ = e * 4.6; // 누르는 자리·선물 상자가 따라 올라갈 높이
    return { u: A.u, k: Math.floor(A.p), z: g.airZ - e * Math.cos((A.p - 0.5) * Math.PI / 2) * 0.6, sway: e * Math.sin((this.t + g.ph * 10) * 2.3) * 0.05 };
  }
  // 🐉 서리 브레스 한 번 (칸은 actSeqs 가 정함): up 떠오른 높이 · dx 밀린 만큼 · sx·sy 부푼 배. 뿜기 시작한 자리와 때는 g.breath.at 에 적어 drawBreath 가 이어 그림
  breathOf(g, D, f, x, y) {
    const B = D.breath, k = B.cells.indexOf(f), G = (g.breath ||= { k: -1 });
    if (k < 0) { if (G.k >= 0 && G.at) G.at.dur = Math.min(G.at.dur, this.t - G.at.t); G.k = -1; return null; } // 도중에 떠나면 거기서 뚝
    if (G.k < 0 || k < G.k) { G.t = this.t; G.at = null; } if (k !== G.k) { G.k = k; G.kt = this.t; }
    const ease = (u) => { const q = Math.min(1, Math.max(0, u)); return q * q * (3 - 2 * q); }, all = B.secs.reduce((a, b) => a + b, 0), e = this.t - G.t, q = this.t - G.kt, up = B.up * ease(e / 0.6) * (1 - ease((e - all + 0.5) / 0.5)) + Math.sin(this.t * 5) * 0.12, blow = k === 1 || k === 2, puff = k === 0 ? ease(q / B.secs[0]) : 0;
    if (k === 0 && (G.warm = (G.warm || 0) + 1) <= BREATH_ART + 3) { if (G.warm <= BREATH_ART) warmBreath(G.warm - 1); else auraCell(g.kind, D, B.cells[G.warm - BREATH_ART], this.spriteImgs[`img-tree-pet-${g.kind}`]); } // 들이마시는 동안 김 그림과 다음 칸의 빛을 한 장면에 하나씩
    g.airZ = (g.airZ || 0) + up * 1.75; // 선물 상자·하트가 일어선 머리 위로 올라가게
    if (blow && !G.at) G.at = { t: this.t, dur: B.secs[1] + B.secs[2], dir: g.dir < 0 ? -1 : 1, x, y: y - (g.lift || 0) - up };
    const pose = blow ? breathPose(this.t - G.at.t, B.secs[1], k === 2) : { rot: 0, dx: k === 3 ? -10 * (1 - ease(q / 0.4)) : 0 };
    return { on: true, up, rot: pose.rot, dx: pose.dx * D.s + (blow ? Math.sin(this.t * 52) * 0.1 : 0), sx: 1 + 0.07 * puff - (k === 3 ? 0.03 * Math.sin(q * 6) : 0), sy: 1 + 0.05 * puff + (k === 3 ? 0.03 * Math.sin(q * 6) : 0) };
  }
  // 날쌘 달리기(gallop): k 칸 · u 도약이 지나간 정도 0~1 · air 떠 있는 정도 0~1
  gallop(g) {
    const G = PETS[g.kind].gallop, p = (this.t + g.ph * 10) % G.reduce((a, b) => a + b, 0); let q = p, k = 0;
    while (k < 3 && q >= G[k]) q -= G[k++];
    const u = Math.min(1, Math.max(0, (p - G[0] * 0.5) / (G[0] * 0.5 + G[1])));
    return { k, u, air: Math.sin(u * Math.PI) };
  }
  // 잔상: 방금 지나온 자리에 보랏빛 그림자 셋 (갈수록 옅게)
  dashTrail(x, y, g, f, img, D) {
    const T = (g.trail ||= []), key = `dash-${g.kind}`, ctx = this.ctx; let tint = (this.dashTint ||= {})[key];
    if (!tint) { // 뛰는 줄(4~7)만 보랏빛으로 한 번 물들여 둠
      tint = this.dashTint[key] = document.createElement('canvas'); tint.width = D.cw * 4; tint.height = D.ch; const k = tint.getContext('2d');
      k.drawImage(img, 0, D.ch, D.cw * 4, D.ch, 0, 0, D.cw * 4, D.ch); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(206,158,246,.8)'; k.fillRect(0, 0, tint.width, tint.height);
    }
    while (T.length && this.t - T[0].t > 0.24) T.shift();
    for (const [age, al] of [[0.15, 0.07], [0.1, 0.13], [0.05, 0.2]]) {
      const o = T.findLast((q) => this.t - q.t >= age); if (!o) continue;
      ctx.save(); ctx.globalAlpha *= al; ctx.translate(o.x, o.y); if (o.dir < 0) ctx.scale(-1, 1);
      ctx.drawImage(tint, (o.f - 4) * D.cw, 0, D.cw, D.ch, -D.ax * D.s, -D.ay * D.s, D.cw * D.s, D.ch * D.s); ctx.restore();
    }
    T.push({ t: this.t, x, y, f, dir: g.dir });
  }
  // 달리는 빠르기: 출발하며 확 치고 나가고, 도약할 때 더 빠르게, 마지막엔 속도를 줄임
  dashV(g) {
    if (g.dashLeg !== g.tgt) { g.dashLeg = g.tgt; g.dashAt = this.t; } // 꺾으면 다시 박차고 나감
    const go = Math.min(1, 0.4 + (this.t - g.dashAt) * 2), end = Math.min(1, 0.35 + Math.hypot(g.tgt.i - g.i, g.tgt.j - g.j) * 0.9);
    return Math.min(go, end) * (0.85 + 0.3 * this.gallop(g).air);
  }
  // 동물 (발 위치 x, y): 시트에서 동작 칸을 골라 그림. dir: 1 오른쪽을 봄 (그림 그대로), -1 좌우 반전
  // 🔮 구슬 놀이를 시작한 지 몇 초 (안 하고 있으면 -1)
  pearlU(g) { const D = PETS[g.kind]; return g.pose === 'wag' && g.seq === D.pearl && g.wagAt != null && !g.tgt && !g.roof && g.frame == null && !g.hunt ? this.t - g.wagAt - D.actRest : -1; }
  // 방석 위 구슬 자리를 구미호 시트 좌표로 (방석이 없으면 null)
  pearlHome(g, x, y) { const F = this.foxRest?.[g.uid], s = PETS[g.kind].s; return F ? { x: (F.x - x) / s * (g.dir < 0 ? -1 : 1), y: (F.y - y) / s, k: F.r / (PEARL_R * s) } : null; }
  // 🌙 긴 잠에서 깨우기: 방석에서 자던 구미호가 일어나 구슬을 뱉고, 갖고 놀다 뛰어나감. 걸리는 초를 돌려줌 (없으면 0)
  wakeFox(uid) {
    for (const g of this.pets?.values() || []) if (g.uid === uid && PETS[g.kind].hopUp && g.roof) { this.foxHold = false; g.roof.ph = 'wake'; g.roof.t = 0; g.wait = 0; return FOX_BED.wake.reduce((a, [, s]) => a + s, 0); }
    return 0;
  }
  // 아직 주인이 없는 집: 여우구슬 방석(구미호가 자는 중) · 얼음 알(태어나기 전, 또는 깨고 나오는 장면을 볼 때까지)
  homeEmpty(d) { return d.id === 'fox-bead' ? !this.state?.pets?.[d.uid] : d.id === 'ice-egg' && (!this.state?.pets?.[d.uid] || !!this.eggHold); }
  // 🥚 얼음 알이 깨지는 장면을 시작. 걸리는 초를 돌려줌 (둥지가 없으면 0)
  hatchEgg(uid) { if (!this.state?.decor.some((d) => d.uid === uid && d.id === 'ice-egg')) return 0; this.eggHold = true; this.hatch = { uid, at: this.t }; return HATCH.out + 2; }
  // 깨어날 때까지 남은 시간 (Claude 가 일하는 동안엔 ⚡ 몇 배로 빨리 줄어드는지도)
  wakeText(icon, s) { return `${icon} ${wakeLeft(s).map(([u, n]) => t(u, { n })).join(' ')}${this.state?.boosted ? ` ⚡${this.aiName()} ×${WAKE_FAST}` : ''}`; }
  aiName() { return this.state?.lastAi === 'codex' ? 'Codex' : 'Claude'; }
  // 아직 자는 알·구미호를 누르면 뒤척이며 한마디: 일하면 빨리 깨어난다는 것
  sleeperAt(e) {
    if (this.edit || !this.petOf) return null; const p = this.toLocal(e);
    return (this.state?.decor || []).find((d) => { if ((d.id === 'ice-egg' ? this.state.iceEgg : d.id === 'fox-bead' ? this.state.foxBead : null)?.left == null) return false; const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d); return (Math.abs(p.x - x) < 8 && p.y < y && p.y > y - 17) || this.spriteHit(artOf(d), x, y, d.flip, p.x, p.y); }) || null;
  }
  pokeSleeper(d) { this.sleepPoke = { uid: d.uid, at: this.t }; this.onSleeperPoke?.(d.id); }
  pokeOf(d) { const e = this.sleepPoke?.uid === d.uid ? this.t - this.sleepPoke.at : 99; return { e, tilt: e < 1.3 ? 0.15 * Math.sin(e * 22) * Math.exp(-e * 3.2) : 0 }; }
  wakeSay(d, x, y) { const { e } = this.pokeOf(d); if (e > 4.5) return; this.ctx.save(); this.ctx.globalAlpha = Math.min(1, e * 8, (4.5 - e) * 3); this.ctx.translate(x, y - 13 / this.cam.z); this.ctx.scale(0.58, 0.58); this.drawHintLabel(0, 0, t('{who} 와 일하면 {n}배 빨리 깨어나요', { who: this.aiName(), n: WAKE_FAST })); this.ctx.restore(); }
  // 🥚 눈구름 둥지: 깨어나기 전엔 알(남은 시간만큼 금이 감), 태어난 뒤엔 용의 침대. 앞 테두리는 알·용보다 앞에
  drawSnowEgg(d, x, y, draw) {
    const at = this.roofSpot(d, { 'ice-egg': EGG_AT }), sp = this.sp['ice-egg'], E = this.state?.iceEgg, c = this.ctx, t = this.t; if (!at || !sp) return;
    const put = (base, X, Y, f, m = 1) => draw.push({ base, f: () => { c.save(); c.translate(X, Y); c.scale(m, 1); f(); c.restore(); } });
    put(at.base + 0.0008, x, y, () => drawRim(c, sp.w, sp.ax, sp.ay), d.flip ? -1 : 1);
    const H = this.hatch?.uid === d.uid ? t - this.hatch.at : -1; if (H > HATCH.end) this.hatch = null;
    if (H >= 0) { put(at.base + 0.0004, at.x, at.y, () => drawHatch(c, H, t)); put(1e9, at.x, at.y, () => drawHatchFx(c, H)); return; }
    if (E?.left == null && !this.homeEmpty(d)) return;
    const n = E?.left == null ? (this.eggHold ? 2 : 0) : eggStage(E.left, EXP_EGG.wait), S = (this.eggSeen ||= { n, at: -9 }); if (n !== S.n) { if (n > S.n) S.at = t; S.n = n; } // 새로 금이 간 순간
    put(at.base + 0.0004, at.x, at.y, () => { c.rotate(this.pokeOf(d).tilt); drawEgg(c, t, n, t - S.at); });
    if (E?.left != null && !this.edit) draw.push({ base: 1e9, f: () => { this.drawPill(x, y - 17, this.wakeText('🥚', E.left), false, 11); this.wakeSay(d, x, y - 17); } });
  }
  // 🪷 여우구슬 방석: 평소엔 구슬이 떠 있고, 구미호가 자는 동안은 구슬 자리에 구미호. 처음 놓았을 땐 깨어날 때까지 남은 시간
  drawFoxBead(d, x, y, base, draw) {
    const top = this.roofSpot(d), at = this.roofSpot(d, FOX_BED.rest); if (!top || !at) return;
    const g = [...(this.pets?.values() || [])].find((q) => q.uid === d.uid && PETS[q.kind].hopUp), left = this.state?.foxBead?.left, r = FOX_BED.r, bob = Math.sin(this.t * 1.6) * 0.35, rest = { x: at.x, y: at.y - r - 0.6 + bob, r }, t = this.t;
    (this.foxRest ||= {})[d.uid] = rest;
    const glow = (dir) => draw.push({ base: top.base + 0.0002, f: () => drawOrbGlow(this.ctx, top.x + dir * 0.6, top.y - 3.6, 6.5, t) });
    if (left != null && !g) { // 🌙 아직 긴 잠: 구슬을 문 채 꼬리를 말고
      const q = (this.foxSleeper ||= { kind: 'gumiho', ph: 0.3, pose: 'nap', dir: 1, hearts: 0, i: d.i, j: d.j });
      draw.push({ base: top.base, f: () => { const c = this.ctx, w = this.pokeOf(d).tilt; c.save(); c.translate(top.x, top.y); c.rotate(w * 0.35); c.scale(1 + w * 0.3, 1 - w * 0.3); this.drawPet(0, 0, q); c.restore(); } }); glow(1); draw.push({ base: 1e9, f: () => this.drawZzz(top.x, top.y, q) });
      if (!this.edit) draw.push({ base: 1e9, f: () => { this.drawPill(x, y - 21, this.wakeText('🌙', left), false, 11); this.wakeSay(d, x, y - 21); } });
      return;
    }
    const R = g?.roof?.uid === d.uid ? g.roof : null, mouth = g?.scr && { x: g.scr.x + g.dir * 3.4, y: g.scr.y - 7.5, r: 0.6 };
    let o = rest, a = 1, z = base + 0.012;
    const mix = (A, B, p, h) => ({ x: A.x + (B.x - A.x) * p, y: A.y + (B.y - A.y) * p - Math.sin(p * Math.PI) * h, r: A.r + (B.r - A.r) * p });
    if (R?.ph === 'up' && mouth) { const p = Math.min(1, R.t / FOX_BED.up); o = mix(rest, mouth, p * p, 2); a = p > 0.9 ? 0 : 1; z = 1e9; } // 뛰어오르며 구슬을 앙
    else if (R?.ph === 'nap') { o = null; if (g.pose === 'nap') glow(g.dir); }
    else if (R?.ph === 'wake') { const p = (R.t - FOX_BED.spit) / 0.75; if (p < 0) o = null; else { o = mix(mouth || rest, rest, Math.min(1, p), 11); o.y -= p > 1 ? Math.abs(Math.sin((p - 1) * 9)) * 1.6 * Math.exp(-(p - 1) * 3) : 0; z = 1e9; } } // 퉤
    else if (R?.ph === 'down' && !R.show && mouth) { const p = Math.min(1, R.t / FOX_BED.up); o = mix(mouth, rest, p, 5); z = 1e9; }
    const u = g ? this.pearlU(g) : -1;
    if (u >= PEARL_FLY[0] && u < PEARL_FLY[3] + 1) { // 구슬이 구미호에게 가 있는 동안
      if (u < PEARL_FLY[3]) o = null;
      if (u < PEARL_FLY[1] || u >= PEARL_FLY[2]) { const px = iso.x(g.i, g.j), py = this.gy(g.i, g.j) - this.bridgeLift(g.i, g.j), s = PETS[g.kind].s; draw.push({ base: 1e9, f: () => { const c = this.ctx, H = this.pearlHome(g, px, py); c.save(); c.translate(px, py); c.scale(g.dir < 0 ? -s : s, s); drawPearl(c, u, 'back', H); drawPearl(c, u, 'front', H); c.restore(); } }); }
    }
    if (o) draw.push({ base: z, f: () => { const c = this.ctx; if (o === rest) { c.fillStyle = 'rgba(110,60,140,.22)'; c.beginPath(); c.ellipse(at.x, at.y + 0.2, r * 0.72, r * 0.2, 0, 0, Math.PI * 2); c.fill(); } drawOrb(c, o.x, o.y, o.r, t, a); } });
  }
  // 🔥 여우불이 한 바퀴 돌기 시작한 지 몇 초 (안 도는 중이면 -1): 15~20초에 한 번, 쓰다듬거나 간식을 주면 바로. 자는 동안은 일렁이기만
  fireLap(g) {
    const F = (g.fire ||= { at: -99, next: this.t + 4 + Math.random() * 8, react: g.react?.t }), on = this.t - F.at < LAP_S, nap = g.pose === 'nap' && !g.tgt, R = g.react?.t;
    if (!on && !nap && (this.t >= F.next || (R != null && R !== F.react))) { F.at = this.t; F.next = this.t + LAP_S + 15 + Math.random() * 5; F.react = R; }
    return this.t - F.at < LAP_S ? this.t - F.at : -1;
  }
  drawPet(x, y, g) {
    const img = this.spriteImgs[`img-tree-pet-${g.kind}`];
    if (!img) return;
    const ctx = this.ctx, t = this.t + g.ph * 10, D = PETS[g.kind], H = g.hunt;
    if (g.pose !== 'nap' || g.tgt || H) g.napAt = null;
    if (g.pose !== 'wag' || g.tgt || H || g.frame != null) g.wagAt = null; // 두 팔 번쩍은 멈춰 선 때부터 셈
    const iceSlide = g.tgt && g.frame == null && !H && !g.ride && this.onIce(g.i, g.j); // ❄️ 얼음 위: 다리를 모으고 미끄러짐 (걷기 첫 칸에 멈춤)
    const dash = D.gallop && g.tgt && g.run && g.frame == null && !H && !iceSlide ? this.gallop(g) : null;
    const air = D.fly && !H ? this.flyAir(g) : null;
    const f0 = g.frame != null ? g.frame : H ? HUNT[H.ph][0] : dash ? 4 + dash.k : air?.u > 0 ? air.k
      : iceSlide ? (g.run ? 4 : 0)
      : g.tgt ? (g.run ? 4 + (Math.floor(t * (D.runFps || 12)) % 4) : D.walkSeq ? D.walkSeq[Math.floor(t * D.walkFps) % D.walkSeq.length] : Math.floor(t * (D.walkFps || 8)) % 4)
      : g.pose === 'wag' ? (D.hop ? this.rabbitIdle(t) : D.act ? this.actIdle(D.actSeqs ? this.t - (g.wagAt ??= this.t) : t, D, g) : 9 + (Math.floor(t * 6) % 2)) : g.pose === 'nap' ? (D.act ? this.napFrame(g, D) : 11) : g.passenger && PIGGY.stand[g.kind] != null ? PIGGY.stand[g.kind] : D.sits ? D.sits[Math.floor(t * 4) % D.sits.length] : 8; // 🦫 등에 태우고 멈춰 선 곰: 앉지 않고 서 있기
    const f = D.wave ? waveCell(D, f0, this.t) : f0, pearl = D.pearl != null ? this.pearlU(g) : -1, pearlH = pearl >= 0 ? this.pearlHome(g, x, y) : null, pearlU = pearlH && (pearl < PEARL_FLY[1] || pearl >= PEARL_FLY[2]) ? -1 : pearl; // 방석과 여우 사이를 나는 동안은 drawFoxBead 가 맨 위에 그림
    // 토끼: 한 동작 주기(4칸)마다 한 번 통통 뛰어오름. 오물거릴 땐 살짝 들썩
    const tip = D.tip && g.tgt && !g.run && g.frame == null && !H && !iceSlide ? this.tipAir(g) : null;
    const hop = tip != null ? tip * 0.5 : dash ? dash.air * 1.3 : (D.hop || D.bounce) && g.tgt && !iceSlide && !(D.flyRun && g.run) ? Math.sin(((t * (g.run ? 12 : 8)) % 4) / 4 * Math.PI) * (g.run ? 2 : 1.1)
      : D.hop && f >= 16 ? Math.abs(Math.sin(t * 9)) * 0.12 : D.munchF === f ? Math.abs(Math.sin(t * 6)) * 0.1 : 0;
    // 노릴 때 엉덩이를 씰룩씰룩: 앞어깨(STALK_PIVOT)를 축으로 몸을 살짝 기울여 머리는 그대로, 엉덩이·꼬리만 흔듦.
    // 0.35초 뒤부터 점점 크고 빠르게 (초당 3번 → 뛰어오르기 직전 8번), 마지막 0.12초는 멈칫 (뛰기 전 숨 고르기)
    let wiggle = 0;
    if (H?.ph === 'stalk' && H.t > 0.35 && H.t < HUNT.stalk[1] - 0.12) {
      const u = H.t - 0.35, span = HUNT.stalk[1] - 0.47, k = u / span;
      // 엉덩이는 들썩 올라갔다 바닥으로만 내려옴 (아래로 기울면 뒷발이 땅에 묻힘) — 뒷발로 자리 잡는 모습
      wiggle = (1 - Math.cos(2 * Math.PI * (3 * u + 2.5 * u * u / span))) / 2 * (0.03 + 0.05 * k);
    }
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    // 하트 2개 이상: 쓰다듬거나 간식을 주면 폴짝폴짝 두 번 뛰며 기뻐함
    const R0 = g.react, jt = R0 && g.hearts >= 2 ? this.t - R0.t : 9;
    const joy = jt < 1 && !D.noJoy ? Math.abs(Math.sin(jt * Math.PI * 2)) * 2 : 0;
    // flyRun: 뛸 때(날기) 땅에서 떠서 위아래로 살랑
    const fly = air ? air.z : D.flyRun && g.tgt && g.run ? 3 + Math.sin(t * 7) * 0.5 : 0;
    const br = D.breath ? this.breathOf(g, D, f, x, y) : null, lift = (g.lift || 0) + hop + joy + fly + (br?.up || 0), sh = D.hop ? 0.72 : 1;
    const SF = D.fitShadow && this.petShadow(g.kind, img, D)?.[f];
    if (D.wash && f === D.wash.f && g.roof?.eat) this.drawWashRipple(x + (g.dir < 0 ? -1 : 1) * D.wash.x * D.s, y + D.wash.y * D.s, t);
    if (D.bath && f >= 20 && f <= 23) {} // 온천욕: 물속이라 그림자 없음 (잔물결이 그 자리)
    else if (SF) {
      // 그림 아랫부분 폭에 맞춘 그림자 (누우면 몸 길이만큼 길게, 칸이 바뀌어도 몸 밑에)
      ctx.beginPath(); ctx.ellipse(x + SF.cx * D.s * (g.dir < 0 ? -1 : 1), y - 0.3, SF.hw * D.s * Math.max(0.35, 1 - lift * 0.08), Math.max(1.2, SF.hw * D.s * 0.3), 0, 0, Math.PI * 2); ctx.fill();
    } else if (D.fly) { ctx.beginPath(); ctx.ellipse(x, y, 5.6 * Math.max(0.5, 1 - lift * 0.07), 1.9 * Math.max(0.5, 1 - lift * 0.07), 0, 0, Math.PI * 2); ctx.fill();
    } else { ctx.beginPath(); ctx.ellipse(x, y, (f === 11 ? 4.6 : 3.8) * sh * Math.max(0.35, 1 - lift * 0.08), 1.3 * sh, 0, 0, Math.PI * 2); ctx.fill(); }
    if (dash) this.dashTrail(x, y - lift + (D.frameDy?.[f] || 0) * D.s, g, f, img, D); else g.trail = null;
    // frameDy: 칸마다 그림을 아래로 내리는 만큼 (시트 px) — 판다 누워서 냠냠은 앞으로 뻗은 발이 바닥이라 몸이 떠 보여서
    ctx.translate(x, y - lift + (D.frameDy?.[f] || 0) * D.s);
    if (g.dir < 0) ctx.scale(-1, 1);
    if (air?.sway) { ctx.translate(0, -6); ctx.rotate(air.sway); ctx.translate(0, 6); }
    if (D.achoo) { // 🤧 에취! 하는 순간의 자리를 적어 둠 (눈꽃은 거기서 날아감)
      if (f === D.achoo.f) g.achoo ??= { t: this.t, x, y: y - lift, dir: g.dir < 0 ? -1 : 1 }; else if (f === 4 || f === 5) g.achoo = null;
      if (f === D.achoo.f) { const k = Math.exp(-(this.t - g.achoo.t) * 8); ctx.scale(1 + 0.1 * k, 1 - 0.08 * k); }
    }
    if (br?.on) { const h = BREATH_PIVOT * D.s; ctx.translate(br.dx, -h); ctx.rotate(br.rot); ctx.translate(0, h); ctx.scale(br.sx, br.sy); } // 🐉 들이마시면 빵빵해지고, 뿜는 동안은 제 힘에 밀림
    if (dash) { ctx.translate(0, -6); ctx.rotate((dash.u - 0.5) * 0.16); ctx.scale(1 + 0.07 * dash.air, 1 - 0.05 * dash.air); ctx.translate(0, 6); } // 솟을 때 앞을 들고 내려올 때 숙임 · 몸을 앞으로 쭉
    if (wiggle) { const [px, py] = STALK_PIVOT.map((v) => v * D.s); ctx.translate(px, py); ctx.rotate(wiggle); ctx.translate(-px, -py); }
    ctx.imageSmoothingQuality = 'high';
    if (pearlU >= 0) { ctx.save(); ctx.scale(D.s, D.s); drawPearl(ctx, pearlU, 'back', pearlH); ctx.restore(); }
    const lit = D.glow && this.state?.pets?.[g.uid]?.grow, fires = lit ? (front) => { const G = D.glow, z = g.pose === 'nap' && !g.tgt ? G.nap : 1; drawGrow(ctx, G.id, lit, t, G.R * z, G.r * z ** 0.5, G.x, G.y * z, { lap: this.fireLap(g), front }); } : null; // 🔥❄️ 모은 여우불·눈꽃 비늘
    fires?.(false);
    if (D.aura) { // ✨ 전설 동물: 몸 둘레의 은은한 빛 (천천히 숨 쉬듯 밝아졌다 어두워짐. t 에 이미 동물마다 다른 g.ph 가 섞여 있음)
      const b = auraCell(g.kind, D, f, img); ctx.save(); ctx.globalAlpha *= 0.7 + 0.3 * Math.sin(t * 1.8); ctx.drawImage(b.cv, -(D.ax + b.pad) * D.s, -(D.ay + b.pad) * D.s, (D.cw + b.pad * 2) * D.s, (D.ch + b.pad * 2) * D.s); ctx.restore();
    }
    ctx.drawImage(img, (f % 4) * D.cw, Math.floor(f / 4) * D.ch, D.cw, D.ch, -D.ax * D.s, -D.ay * D.s, D.cw * D.s, D.ch * D.s);
    fires?.(true);
    if (pearlU >= 0) { ctx.scale(D.s, D.s); drawPearl(ctx, pearlU, 'front', pearlH); }
    ctx.restore();
    if (D.aura) {
      // 은빛 반짝이: 몸 둘레에서 하나씩 반짝 떠오름
      const H2 = D.ay * D.s; ctx.save();
      for (let k = 0; k < 5; k++) {
        const ph = (t * 0.45 + k / 5) % 1, a = Math.sin(ph * Math.PI);
        const sx = x + Math.sin(k * 2.4 + Math.floor(t * 0.45 + k / 5) * 1.7) * H2 * 0.45, sy = y - lift - H2 * (0.15 + 0.7 * ((k * 0.37) % 1)) - ph * 4, r = 0.3 + a * 0.45;
        ctx.fillStyle = `rgba(${D.aura === true ? '150,185,255' : D.aura[1]},${(a * 0.35).toFixed(2)})`; ctx.beginPath(); ctx.arc(sx, sy, r * 1.4, 0, Math.PI * 2); ctx.fill(); // 푸른 은빛 번짐 (눈밭에서도 보이게)
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.beginPath(); ctx.moveTo(sx, sy - r * 2.2); ctx.lineTo(sx + r * 0.5, sy - r * 0.5); ctx.lineTo(sx + r * 2.2, sy); ctx.lineTo(sx + r * 0.5, sy + r * 0.5);
        ctx.lineTo(sx, sy + r * 2.2); ctx.lineTo(sx - r * 0.5, sy + r * 0.5); ctx.lineTo(sx - r * 2.2, sy); ctx.lineTo(sx - r * 0.5, sy - r * 0.5); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    if (g.breath?.at) { // 🐉 서리 브레스 (자리를 떠나도 뿜은 김은 제자리에서 흩어짐)
      const A = g.breath.at, B = D.breath, e = this.t - A.t, d1 = B.secs[1]; if (e < A.dur + BREATH_TAIL) { ctx.save(); ctx.translate(A.x, A.y); ctx.scale(A.dir, 1); drawBreath(ctx, e, { dur: A.dur, len: B.len, from: (b) => { const [mx, my, a] = breathMouth(b, d1, B.from); return [mx * D.s, my * D.s, a]; }, dense: 40, rim: this.season === 'winter' ? 0.85 : 0.55, flake: 1.9 }); ctx.restore(); } else g.breath.at = null;
    }
    if (g.achoo && this.t - g.achoo.t < SNEEZE_S) {
      const A = g.achoo, e = this.t - A.t, u = e / 0.9; ctx.save(); ctx.translate(A.x + A.dir * D.achoo.x * D.s, A.y + D.achoo.y * D.s); ctx.scale(A.dir, 1); drawSneeze(ctx, e); ctx.restore();
      if (u < 1) { const z = Math.min(1, e * 12) * (1 + 0.25 * Math.exp(-e * 10)); ctx.save(); ctx.translate(A.x + A.dir * 7, A.y - 10.5 - u * 2); ctx.rotate(A.dir * -0.1); ctx.scale(z, z); ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.font = "4.6px 'Jua', sans-serif"; ctx.textAlign = A.dir > 0 ? 'left' : 'right'; ctx.lineJoin = 'round'; ctx.lineWidth = 1.3; ctx.strokeStyle = '#35619a'; ctx.fillStyle = '#f4fbff'; const w = achooWord(); ctx.strokeText(w, 0, 0); ctx.fillText(w, 0, 0); ctx.restore(); }
    }
    // 하트 5개 강아지: 밭에서 물고 오는 작물
    if (g.stolen) { // 🎣 훔친 물고기: 입에 물고 (달리면 파닥) · 앉아서 먹는 동안 점점 작아짐
      const e = g.stolen.eat ? Math.max(0, 1 - (this.t - g.stolen.eat) / 3) : 1;
      if (e > 0) { ctx.save(); ctx.translate(x + g.dir * 3.6, y - 3 - lift); ctx.scale(-g.dir * 0.75 * e, 0.75 * e); ctx.rotate(0.25 + (g.tgt ? Math.sin(this.t * 24) * 0.25 : 0)); this.drawSprite(g.stolen?.art && this.sp[g.stolen.art] ? g.stolen.art : 'ice-fish', 0, 0); ctx.restore(); }
    }
    if (g.fetch?.carry) { ctx.save(); ctx.font = '4px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g.fetch.emoji, x + g.dir * 3.6, y - 3 - lift); ctx.restore(); }
    if (H && !H.bubble && (H.ph !== 'catch' || H.fly)) this.drawButterfly(g);
    // 간식: 입 앞에 뼈다귀(강아지)·생선(고양이)이 잠깐 보였다가 사라짐
    const R = g.react, rt = R ? this.t - R.t : 9;
    if (R?.kind === 'treat' && rt < 1.6) this.drawTreat(x + g.dir * 4.2, y - 3.5 - lift, treatOf(g.kind), 1 - Math.max(0, rt - 1.1) / 0.5);
    // 하트: 여러 개가 흔들리며 떠오름 (간식은 더 많이)
    if (R && rt < 1.8) {
      const n = R.kind === 'pat' ? 3 : 5;
      for (let k = 0; k < n; k++) {
        const q = rt / 1.8 - k * 0.12;
        if (q <= 0 || q >= 1) continue;
        this.drawHeart(x + (k - (n - 1) / 2) * 2.2 + Math.sin((q + k) * 9) * 0.7, y - (D.tall || 11) + 1 - lift - q * 8, 1.1 + q * 0.4, 1 - q * q);
      }
    }
  }
  // 무리 (PETS.flock): 대장 둘레 정해진 자리로 뒤따라 깡총·날아 오고, 멈추면 대장 자세(동작·잠)를 조금 늦게 따라 함
  flockMates(g, dt) {
    const D = PETS[g.kind], SPOTS = [[-0.55, 0.35], [0.4, -0.5], [0.6, 0.45], [-0.4, -0.55]];
    g.mates ||= SPOTS.slice(0, D.flock - 1).map(([oi, oj], k) => ({ kind: g.kind, oi, oj, i: g.i + oi, j: g.j + oj, ph: g.ph + 0.37 * (k + 1), dir: g.dir, lag: 0.25 + k * 0.2 }));
    for (const m of g.mates) {
      const ti = g.i + m.oi, tj = g.j + m.oj, di = ti - m.i, dj = tj - m.j, d = Math.hypot(di, dj);
      if (d > 6) { m.i = ti; m.j = tj; } // 순간이동(집 옮김 등)은 바로 따라감
      else if (d > 0.04) {
        const v = Math.min(d, Math.max(g.run ? 2.4 : 1.1, d * 2) * dt);
        m.i += (di / d) * v; m.j += (dj / d) * v;
        const sx = iso.x(di, dj) - iso.x(0, 0);
        if (Math.abs(sx) > 0.01) m.dir = sx > 0 ? 1 : -1;
      }
      const moving = d > 0.08;
      m.tgt = moving ? true : null; m.run = moving && (g.run || d > 1.2);
      if (!moving) m.dir = g.dir;
      m.pose = g.pose; m.seq = g.seq; m.hearts = g.hearts;
      m.wagAt = g.wagAt != null ? g.wagAt + m.lag : null; m.napAt = g.napAt != null ? g.napAt + m.lag * 2 : null;
      m.lift = g.lift;
    }
    return g.mates;
  }
  // 흰머리오목눈이 노래 시각: 겨울 아침 6~10시 (?hour 로 고정 가능)
  titMorning() {
    const q = parseFloat(new URLSearchParams(location.search).get('hour')), d = new Date();
    const h = Number.isFinite(q) ? q : d.getHours() + d.getMinutes() / 60;
    return h >= 6 && h < 10 && this.season === 'winter';
  }
  drawHeart(x, y, r, alpha) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(x, y); ctx.scale(r, r);
    ctx.beginPath();
    ctx.moveTo(0, 0.9);
    ctx.bezierCurveTo(-1.6, -0.2, -0.9, -1.5, 0, -0.6);
    ctx.bezierCurveTo(0.9, -1.5, 1.6, -0.2, 0, 0.9);
    ctx.fillStyle = '#ff5d7a'; ctx.fill();
    ctx.lineWidth = 0.28; ctx.strokeStyle = '#7a1f2e'; ctx.stroke();
    ctx.restore();
  }
  drawTreat(x, y, kind, alpha) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.lineWidth = 0.3; ctx.strokeStyle = '#4a2c14';
    if (kind === 'carrot') {
      ctx.fillStyle = '#f08a24';
      ctx.beginPath(); ctx.moveTo(x - 1.6, y - 0.5); ctx.lineTo(x + 1.3, y); ctx.lineTo(x - 1.6, y + 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4caf3a';
      for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(x - 2.1, y + a * 0.6, 0.6, 0.22, a, 0, Math.PI * 2); ctx.fill(); }
    } else if (kind === 'bone') {
      ctx.fillStyle = '#fff6e0';
      ctx.fillRect(x - 1.2, y - 0.35, 2.4, 0.7); ctx.strokeRect(x - 1.2, y - 0.35, 2.4, 0.7);
      for (const [a, b] of [[-1.3, -0.45], [-1.3, 0.45], [1.3, -0.45], [1.3, 0.45]]) { ctx.beginPath(); ctx.arc(x + a, y + b, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    } else if (kind === 'seed') {
      // 해바라기씨 세 알
      for (const [a, b, r] of [[-0.9, 0.1, 0.5], [0, -0.25, -0.3], [0.9, 0.15, 0.2]]) {
        ctx.fillStyle = '#3b3128'; ctx.beginPath(); ctx.ellipse(x + a, y + b, 0.75, 0.42, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#efe6d2'; ctx.beginPath(); ctx.moveTo(x + a - 0.45, y + b); ctx.lineTo(x + a + 0.45, y + b); ctx.stroke(); ctx.strokeStyle = '#4a2c14';
      }
    } else {
      ctx.fillStyle = '#8ec5e8';
      ctx.beginPath(); ctx.ellipse(x, y, 1.4, 0.7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 1.2, y); ctx.lineTo(x - 2.1, y - 0.7); ctx.lineTo(x - 2.1, y + 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e1208'; ctx.beginPath(); ctx.arc(x + 0.8, y - 0.15, 0.18, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // 물어 온 선물: 머리 위에서 통통 튀는 선물 상자 (누르면 받음)
  // special: 하트 5개 능력으로 늘어난 선물 — 둘레에 금빛 빛무리와 반짝이
  // 🥚 황금알 (발 x, y): 바닥 그림자 · 금빛 알 · 하이라이트, 둘레에 반짝이 몇 개
  drawGoldenEgg(x, y, t) {
    const ctx = this.ctx, wob = Math.sin(t * 2.2) * 0.08; // 가끔 살짝 흔들 (곧 깨질 듯)
    const g = ctx.createRadialGradient(x, y - 2.4, 0.4, x, y - 2.4, 8);
    g.addColorStop(0, `rgba(255,222,100,${0.58 + Math.sin(t * 3) * 0.16})`); g.addColorStop(1, 'rgba(255,222,100,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 8, y - 10.4, 16, 16);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(40,25,5,.28)';
    ctx.beginPath(); ctx.ellipse(x, y, 2.1, 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y - 0.2); ctx.rotate(wob);
    const eg = ctx.createLinearGradient(-1.8, -4.4, 1.8, 0);
    eg.addColorStop(0, '#fff3b0'); eg.addColorStop(0.45, '#ffcf3a'); eg.addColorStop(1, '#c98a12');
    ctx.fillStyle = eg; ctx.strokeStyle = '#7a4a08'; ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.moveTo(0, -4.6);
    ctx.bezierCurveTo(1.6, -4.6, 2.1, -1.6, 2.0, -0.9);
    ctx.bezierCurveTo(1.9, 0.1, 1.0, 0.25, 0, 0.25);
    ctx.bezierCurveTo(-1.0, 0.25, -1.9, 0.1, -2.0, -0.9);
    ctx.bezierCurveTo(-2.1, -1.6, -1.6, -4.6, 0, -4.6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,240,.85)';
    ctx.beginPath(); ctx.ellipse(-0.75, -3.0, 0.38, 0.75, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (let k = 0; k < 4; k++) {
      const a = t * 1.3 + (k * Math.PI * 2) / 4, tw = (Math.sin(t * 4.5 + k * 2) + 1) / 2;
      this.drawTwinkle(x + Math.cos(a) * 4.2, y - 2.4 + Math.sin(a) * 2.8, 0.7 + tw * 0.8, 0.5 + tw * 0.5, '255,240,150');
    }
  }
  // 🥚 황금알이 숨은 자리 {i, j} (없으면 null). 서버가 정한 노린 자리에서 가장 가까운 빈 땅 칸:
  // 장식·건물·밭(울타리 둘레 포함)·물·선로 아래·숲(벌목 안 한 곳)·나무 칸이 아니고, 바로 앞 칸에 장식이 없고(통째로 가려지지 않게),
  // 닭장에서 GOLDEN_EGG_RANGE 칸 안, 월드 안.
  // 상태가 바뀔 때만 다시 고름 (모든 탭이 같은 상태·같은 규칙이라 같은 자리)
  goldenEggSpot(d) {
    const s = this.state, r = s?.goldenEggs?.[d.uid];
    if (!r?.egg) return null;
    const cache = (this.eggSpots ||= new Map()), hit = cache.get(d.uid);
    if (hit && hit.state === s && hit.i === d.i && hit.j === d.j) return hit.p;
    const p = this.groundSpot(d.i + 0.5, d.j + 0.5, r.at || { di: 0.45, dj: 0.7 }, GOLDEN_EGG_RANGE) || { i: d.i + 0.95, j: d.j + 1.2 };
    cache.set(d.uid, { state: s, i: d.i, j: d.j, p });
    return p;
  }
  // 바닥에 떨군 것(황금알·별똥별)을 둘 자리: (ci, cj) 에서 at 만큼 노린 자리에서 가장 가까운 빈 땅 칸 (R 칸 안). 없으면 null.
  // 칸 안에서도 살짝 비켜 놓음. skip: 이미 다른 것이 차지한 칸 "i,j"
  groundSpot(ci, cj, at, R, skip = null) {
    const s = this.state, ti = ci + at.di, tj = cj + at.dj;
    const taken = new Set((s.decor || []).flatMap((x) => footTiles(x).map(([a, c]) => `${a},${c}`)));
    const treeAt = new Set((this.trees || []).map((tr) => `${tr.ti},${tr.tj}`)), cleared = s.cleared || {};
    let best = null, bd = Infinity;
    for (let i = Math.floor(ci - R); i <= Math.ceil(ci + R); i++) for (let j = Math.floor(cj - R); j <= Math.ceil(cj + R); j++) {
      if (Math.hypot(i + 0.5 - ci, j + 0.5 - cj) > R) continue;
      const k = `${i},${j}`, x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      if (x < WORLD.x0 + 20 || x > WORLD.x1 - 20 || y < topY(x) + 20 || y > WORLD.y1 - 20) continue;
      if (taken.has(k) || RAILS[k] || fieldIndexAt(i, j, 1) >= 0 || this.tileType(i, j) === 'water' || this.blockedTile(i, j)) continue; // 밭 둘레 한 칸(울타리 뒤)도 뺌
      if (taken.has(`${i + 1},${j}`) || taken.has(`${i},${j + 1}`) || taken.has(`${i + 1},${j + 1}`)) continue; // 바로 앞(화면 아래) 칸에 장식이 있으면 통째로 가려짐
      if (!cleared[k] && (forestArea(i + 0.5, j + 0.5) || treeAt.has(k))) continue;
      if (skip?.has(k)) continue;
      const dist = Math.hypot(i + 0.5 - ti, j + 0.5 - tj) + hash(i, j, 77) * 1e-3;
      if (dist < bd) { bd = dist; best = { i, j }; }
    }
    // 칸 안에서도 살짝 비켜 놓아 바닥에 떨군 듯이
    return best ? { i: best.i + 0.5 + (hash(best.i, best.j, 78) - 0.5) * 0.3, j: best.j + 0.5 + (hash(best.i, best.j, 79) - 0.5) * 0.3, k: `${best.i},${best.j}` } : null;
  }
  // 🔭 떨어진 별똥별 자리들: 별 id → {i, j} (관측소 둘레 빈 땅, 별끼리 같은 칸은 피함). 상태가 바뀔 때만 다시 고름
  starSpots() {
    const s = this.state, d = (s?.decor || []).find((x) => x.id === 'observatory'), fallen = s?.stars?.fallen || [];
    if (!d || !fallen.length) return new Map();
    const c = this.starSpotCache;
    if (c && c.state === s && c.i === d.i && c.j === d.j) return c.map;
    const map = new Map(), used = new Set(), ce = centerOf(d);
    for (const f of fallen) {
      const p = this.groundSpot(ce.i, ce.j, f, 8, used) || { i: ce.i + 1.4, j: ce.j + 1.6 };
      if (p.k) used.add(p.k);
      map.set(f.id, p);
    }
    this.starSpotCache = { state: s, i: d.i, j: d.j, map };
    return map;
  }
  // 누른 곳의 별: 지나가는 별 { passing } · 떨어진 별 { id, at } (멀리서 봐도 누르기 쉽게 확대에 따라 넓게)
  starAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e), r = Math.max(6, 16 / this.cam.z);
    // 지나가는 별: 머리 둘레만이 아니라 꼬리 쪽(0.35초 뒤)부터 조금 앞(0.12초)까지 이어진 긴 띠 안이면 잡힘 (움직이는 걸 누르기 쉽게)
    const R = Math.max(10, 26 / this.cam.z);
    for (const ps of this.passStars || []) {
      if (ps.caught) continue;
      const ax = ps.x - ps.vx * 0.35, ay = ps.y - ps.vy * 0.35, bx = ps.x + ps.vx * 0.12, by = ps.y + ps.vy * 0.12;
      const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(p.x - (ax + dx * u), p.y - (ay + dy * u)) < R) return { passing: ps };
    }
    for (const [id, at] of this.starSpots()) {
      const x = iso.x(at.i, at.j), y = this.gy(at.i, at.j) - 3;
      if (Math.hypot(p.x - x, p.y - y) < r) return { id, at, x, y };
    }
    return null;
  }
  // 지나가는 별: 밤에 관측소가 있고 화면을 보고 있을 때만, 평균 15분에 하나 (?stars=fast 면 자주). 화면 위쪽에서 왼쪽 아래로 스쳐 감
  updatePassStars(dt, v, obs) {
    const list = (this.passStars ||= []);
    for (const p of list) { p.x += p.vx * dt; p.y += p.vy * dt; p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 20) p.trail.shift(); }
    this.passStars = list.filter((p) => !p.caught && this.t - p.t0 < 8 && p.x > v.x - 40 && p.y < v.y + v.h + 40);
    // 🌠 별폭풍 카드(stormUntil, 화면 시계 ms): 관측소·밤이 아니어도 STORM_EVERY_S(15초)마다 하나씩 — 첫 별은 카드를 닫을 즈음
    const storm = (this.stormUntil || 0) > Date.now();
    if (!storm) this.stormNextT = null;
    else if (this.stormNextT == null) this.stormNextT = this.t + 5;
    const quiet = !this.onStarClick || this.edit || dt <= 0 || (typeof document !== 'undefined' && document.hidden); // 구경 화면(이웃 농장)엔 띄우지 않음
    if (storm && this.t >= this.stormNextT) {
      this.stormNextT += 15;
      if (!quiet) { this.spawnPassStar(v); return; }
    }
    if (!obs || quiet || this.passStars.length) return;
    if (!STAR_FAST && !nightHourNow()) return;
    if (this.lastCatchT != null && this.t - this.lastCatchT < 65) return;
    if (Math.random() >= dt / (STAR_FAST ? 12 : 15 * 60)) return; // 밤 평균 15분마다
    this.spawnPassStar(v);
  }
  spawnPassStar(v) {
    const a = 2.5 + Math.random() * 0.25, sp = v.w * 0.24; // 3~4초에 휙 (누르는 판정은 누른 순간·꼬리까지 넉넉하게 — starAt)
    this.passStars.push({ x: v.x + v.w * (0.5 + Math.random() * 0.45), y: v.y + v.h * (0.03 + Math.random() * 0.1), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: this.t, trail: [] });
  }
  // 별을 주우면(잡으면): 금빛 반짝이가 흩어지고 받은 것이 떠오름
  // 지나가는 별을 잡은 순간 (서버 답을 기다리지 않고 바로): 하늘에서 번쩍 크게 터지고 '잡았다!'
  catchFx(x, y) {
    (this.starPops ||= []).push({ x, y, t0: this.t, big: true, seed: Math.random() * 100 });
    if (!((this.stormUntil || 0) > Date.now())) this.lastCatchT = this.t; // 서버는 STAR_CATCH_GAP_S(1분) 안에 또 잡는 걸 받지 않음 → 그동안은 새 별을 띄우지 않음
    this.float('✨ ' + (this.catchLabel || 'Caught!'), x, y - 14, '#fff2b0', true);
  }
  starFx(x, y, label) {
    (this.starPops ||= []).push({ x, y, t0: this.t }); // 금빛 고리 + 떠오르는 별 (밤엔 어둠 위에 그림)
    for (let k = 0; k < 18; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 12, y: y - 2 - Math.random() * 10, life: 0.9, d: k * 0.03 });
    this.float(label, x, y - 12, '#ffe58a');
  }
  // 별을 주운 순간: 금빛 고리가 퍼지고, 별이 통 튀어 올라 반짝 사라짐 (1초)
  drawStarPop(p, k = 1) {
    const ctx = this.ctx, u = (this.t - p.t0) / (p.big ? 1.2 : 1), e = 1 - (1 - u) ** 3;
    if (u < 0 || u >= 1) return;
    if (p.big) k *= 1.9;
    ctx.save();
    if (p.big) { // 번쩍: 처음 0.15초 하얀 섬광이 크게 → 사방으로 튀는 불꽃 18개 (중력으로 살짝 떨어짐)
      ctx.globalCompositeOperation = 'lighter';
      const fl = Math.max(0, 1 - u / 0.18), fg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34 * k * (0.6 + u));
      fg.addColorStop(0, `rgba(255,255,240,${0.95 * fl})`); fg.addColorStop(0.3, `rgba(255,236,170,${0.5 * fl})`); fg.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = fg; ctx.fillRect(p.x - 40 * k, p.y - 40 * k, 80 * k, 80 * k);
      for (let n = 0; n < 18; n++) {
        const a = (n / 18) * Math.PI * 2 + p.seed, sp = (14 + hash(n, 3, p.seed | 0) * 14) * k, d = sp * e, gy = 9 * k * u * u;
        const sx = p.x + Math.cos(a) * d, sy = p.y + Math.sin(a) * d * 0.8 + gy;
        this.drawTwinkle(sx, sy, (1.1 - u) * 1.3 * k / 1.9, 1 - u, n % 3 ? '255,235,160' : '200,220,255');
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, (8 + 22 * e) * k);
    g.addColorStop(0, `rgba(255,236,160,${0.55 * (1 - u)})`); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.fillRect(p.x - 30 * k, p.y - 30 * k, 60 * k, 60 * k);
    ctx.strokeStyle = `rgba(255,232,150,${0.9 * (1 - u)})`; ctx.lineWidth = (1.6 - u) * k;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, (4 + 20 * e) * k, (p.big ? 3.6 + 18 * e : 2 + 10 * e) * k, 0, 0, Math.PI * 2); ctx.stroke(); // 하늘에서 잡으면 둥근 고리, 바닥에서 주우면 납작한 고리
    for (let r = 0; r < 8; r++) { // 사방으로 튀는 빛살
      const a = (r / 8) * Math.PI * 2 + 0.3, d0 = (3 + 10 * e) * k, d1 = (6 + 18 * e) * k;
      ctx.strokeStyle = `rgba(255,246,210,${0.85 * (1 - u)})`; ctx.lineWidth = 1 * k;
      ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * d0, p.y - 6 * k + Math.sin(a) * d0 * 0.7); ctx.lineTo(p.x + Math.cos(a) * d1, p.y - 6 * k + Math.sin(a) * d1 * 0.7); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 - u * u;
    const sy = p.y - 3 * k - 18 * e * k, R = (3.2 + 2.2 * Math.sin(Math.min(1, u * 2) * Math.PI)) * k;
    this.drawStarShape(p.x, sy, R, u * 5, '#ffe27a');
    this.drawStarShape(p.x, sy, R * 0.5, u * 5, '#fffbe6');
    ctx.restore();
  }
  drawStarShape(x, y, R, rot, fill) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) { const a = rot - Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? R * 0.46 : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  // 바닥에서 기다리는 별똥별: 통통 떠 있고 얼굴이 꾸벅꾸벅, 2.4초마다 금빛 기둥 (멀리서도 보이게)
  drawFallenStar(x, y, t, seed, pop = 1) {
    const ctx = this.ctx, bob = Math.sin(t * 2.4 + seed) * 0.5, sy = y - 3.2 + bob, R = 3.1 * (pop < 1 ? 0.4 + pop * 0.6 + Math.sin(pop * Math.PI) * 0.25 : 1);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 0.3, 2.2 - bob * 0.2, 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(x, sy, 0, x, sy, 8.5); gl.addColorStop(0, 'rgba(255,214,90,.42)'); gl.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 9, sy - 9, 18, 18);
    const ph = (t + seed) % 2.4;
    if (ph < 0.7) {
      const k = Math.sin((ph / 0.7) * Math.PI), h = 14, g = ctx.createLinearGradient(0, sy, 0, sy - h);
      g.addColorStop(0, `rgba(255,220,120,${0.42 * k})`); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, sy - h / 2, 0.9, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    const rot = Math.sin(t * 1.6 + seed) * 0.18, g = ctx.createRadialGradient(x - 0.6, sy - 1, 0.3, x, sy, R * 1.1);
    g.addColorStop(0, '#fffef0'); g.addColorStop(0.45, '#ffe684'); g.addColorStop(1, '#f0ac1c');
    this.drawStarShape(x, sy, R, rot, g);
    ctx.lineWidth = 0.35; ctx.strokeStyle = 'rgba(150,95,10,.9)'; ctx.stroke();
    if (R > 2.4) { // 얼굴
      const k = R / 10, blink = (t + seed) % 3.2 < 0.12;
      ctx.fillStyle = '#5a3a08';
      if (blink) { ctx.fillRect(x - 3.4 * k, sy - 0.6 * k, 2 * k, 0.7 * k); ctx.fillRect(x + 1.4 * k, sy - 0.6 * k, 2 * k, 0.7 * k); }
      else { ctx.beginPath(); ctx.arc(x - 2.4 * k, sy - 0.4 * k, 0.95 * k, 0, Math.PI * 2); ctx.arc(x + 2.4 * k, sy - 0.4 * k, 0.95 * k, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#5a3a08'; ctx.lineWidth = 0.7 * k; ctx.beginPath(); ctx.arc(x, sy + k, 1.4 * k, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    for (let k = 0; k < 3; k++) { const a = t * 1.5 + k * 2.1 + seed, tw = (Math.sin(t * 5 + k * 2 + seed) + 1) / 2; this.drawTwinkle(x + Math.cos(a) * 4.6, sy + Math.sin(a) * 2.6, 0.25 + tw * 0.3, 0.4 + tw * 0.6, '255,240,160'); }
  }
  // 하늘을 가르는 별 (꼬리: 끝은 금빛, 뒤는 푸른빛)
  // 별똥별: 가는 꼬리(뒤는 푸르스름, 앞은 크림빛) + 은은한 머리 빛 + 반짝. k: 크기·밝기 (줌 아웃하면 키움)
  drawShootingStar(p, k = 1, day = false) {
    const ctx = this.ctx, tr = p.trail, n = tr.length;
    if (day) return this.drawDayStar(p, k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt'; // 겹치는 둥근 끝이 구슬처럼 밝아지지 않게
    for (let i = 1; i < n; i++) {
      const u = i / n;
      ctx.strokeStyle = u > 0.55 ? `rgba(255,240,205,${Math.pow(u, 1.4) * k})` : `rgba(165,195,255,${Math.pow(u, 1.6) * 0.9 * k})`;
      ctx.lineWidth = (0.15 + 1.3 * u) * k;
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7 * k); g.addColorStop(0, 'rgba(255,248,220,.95)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(p.x - 7 * k, p.y - 7 * k, 14 * k, 14 * k);
    this.drawTwinkle(p.x, p.y, (1.2 + Math.sin(this.t * 30) * 0.2) * k, 0.95, '255,255,245');
    ctx.restore();
  }
  // 낮의 유성(🌠 별폭풍): 밝은 땅 위에선 더하는 빛이 묻히므로 같은 가는 꼬리를 금빛으로 덧그림 (아래에 옅은 갈색 그림자 한 겹)
  drawDayStar(p, k = 1) {
    const ctx = this.ctx, tr = p.trail, n = tr.length;
    ctx.save(); ctx.lineCap = 'butt';
    for (const pass of [0, 1]) for (let i = 1; i < n; i++) {
      const u = i / n;
      ctx.strokeStyle = pass ? `rgba(255,${Math.round(160 + 80 * u)},${Math.round(40 + 120 * u)},${Math.pow(u, 1.2)})` : `rgba(110,60,10,${0.28 * Math.pow(u, 1.2)})`;
      ctx.lineWidth = (0.3 + 1.5 * u) * k + (pass ? 0 : 1.6 * k);
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7 * k); g.addColorStop(0, 'rgba(255,236,150,.95)'); g.addColorStop(0.5, 'rgba(255,190,60,.45)'); g.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = g; ctx.fillRect(p.x - 7 * k, p.y - 7 * k, 14 * k, 14 * k);
    this.drawTwinkle(p.x, p.y, (1.3 + Math.sin(this.t * 30) * 0.2) * k, 1, '255,252,235');
    ctx.restore();
  }
  // 황금알을 주우면: 알 자리에서 금빛 반짝이가 흩어짐 (무엇이 나왔는지는 알이 깨질 때 — app.js crackEgg)
  goldenEggFx(uid, at) {
    const d = this.state?.decor?.find((x) => x.uid === uid);
    const e = at || (d && this.goldenEggSpot(d));
    if (!e) return;
    const x = iso.x(e.i, e.j), y = this.gy(e.i, e.j);
    for (let k = 0; k < 14; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 10, y: y - 2 - Math.random() * 8, life: 0.9, d: k * 0.04 });
  }
  drawGift(x, y, t, special = false) {
    const ctx = this.ctx, b = Math.abs(Math.sin(t * 3)) * 1.2;
    if (special) {
      const g = ctx.createRadialGradient(x, y - b - 0.6, 0.5, x, y - b - 0.6, 5);
      g.addColorStop(0, `rgba(255,220,90,${0.55 + Math.sin(t * 4) * 0.15})`); g.addColorStop(1, 'rgba(255,220,90,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 5, y - b - 5.6, 10, 10); ctx.restore();
      for (let k = 0; k < 3; k++) {
        const a = t * 1.6 + (k * Math.PI * 2) / 3, tw = (Math.sin(t * 5 + k * 2) + 1) / 2;
        this.drawTwinkle(x + Math.cos(a) * 3.4, y - b - 0.6 + Math.sin(a) * 2.2, 0.5 + tw * 0.5, 0.4 + tw * 0.6, '255,236,140');
      }
    }
    ctx.save();
    ctx.translate(x, y - b);
    ctx.lineWidth = 0.35; ctx.strokeStyle = '#4a2410';
    ctx.fillStyle = '#e8443a'; ctx.fillRect(-1.7, -1.4, 3.4, 2.6); ctx.strokeRect(-1.7, -1.4, 3.4, 2.6);
    ctx.fillStyle = '#d33a31'; ctx.fillRect(-2, -2.1, 4, 0.9); ctx.strokeRect(-2, -2.1, 4, 0.9);
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(-0.35, -2.1, 0.7, 3.3);
    ctx.beginPath(); ctx.ellipse(-0.75, -2.5, 0.75, 0.45, -0.5, 0, Math.PI * 2); ctx.ellipse(0.75, -2.5, 0.75, 0.45, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // 고양이가 노리는 나비: 목표 지점 위에서 팔랑이다가, 고양이가 날아오면 앞발 쪽으로 끌려 들어감
  drawButterfly(g) {
    const H = g.hunt, ctx = this.ctx, t = this.t;
    if (H.fly && H.ph === 'catch') {
      const px = iso.x(g.i, g.j) + g.dir * 4, py = this.gy(g.i, g.j) - 3.5;
      if (!H.miss) {
        // 잡음: 앞발 아래서 반짝 흩어지며 꺼짐 (한 번만)
        if (!H.burst) {
          H.burst = true;
          for (let k = 0; k < 9; k++) {
            const a = (k / 9) * Math.PI * 2 + Math.random() * 0.4, v = 5 + Math.random() * 5;
            this.particles.push({ k: 'fbit', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 3, life: 0.7, max: 0.7 });
          }
        }
        return;
      }
      // 놓침: 앞발 앞에서 잠깐 멈칫(깜빡) → 휙 위로 달아남
      const u = H.t / HUNT.catch[1], go = Math.max(0, (u - 0.25) / 0.75), e = go * go;
      const blink = u < 0.25 ? (Math.floor(t * 18) % 2 ? 1 : 0.35) : 0.9;
      this.bugs.push({ x: px + g.dir * e * 10 + Math.sin(t * 9) * 0.6 * go, y: py - e * 24, a: blink });
      return;
    }
    let bx = iso.x(H.to.i, H.to.j) + g.dir * 1.2 + Math.sin(t * 2.3) * 1.2, by = iso.y(H.to.i, H.to.j) - 6.5 + Math.sin(t * 3.7) * 0.8;
    if (H.ph === 'leap') {
      const u = Math.min(1, H.t / HUNT.leap[1]), px = iso.x(g.i, g.j) + g.dir * 4, py = this.gy(g.i, g.j) - (g.lift || 0) - 6;
      bx += (px - bx) * u * u; by += (py - by) * u * u;
    }
    if (H.fly) { this.bugs.push({ x: bx, y: by, a: 1 }); return; } // 밤: 반딧불 (빛은 어둠 위에 따로 그림)
    // 농장을 날아다니는 다른 나비와 같은 모양 (날개 두 장)
    const wing = 0.5 + Math.abs(Math.sin(t * 14)) * 1.3;
    ctx.save();
    ctx.fillStyle = H.bug; ctx.strokeStyle = 'rgba(29,26,23,.8)'; ctx.lineWidth = 0.3;
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + sx * wing * 0.7, by, wing * 0.7, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // 잘 때: 머리 위로 'z' 세 개가 차례로 떠오르며 커지고 사라짐 (개집 등에 가리지 않게 맨 위에 그림)
  // 개집(여우 굴·너구리 통나무도)에서 자는 동물: 밖에서와 같은 크기로 입구 안쪽에 엎드려, 입구 안으로 얼굴(코끝·눈·앞발)이 보임.
  // 아치 밖(바깥쪽 문설주·문 위 벽·지붕)은 그대로 덮고, 몸통은 안쪽 문설주 뒤로 들어가 안 보임.
  // 머리는 문 쪽(집 그림에서 문 면은 왼쪽 아래를 봄 → 왼쪽, 뒤집은 집은 scale(m) 으로 오른쪽). 숨 쉬듯 살짝 오르내림
  withAlpha(a, f) { const ctx = this.ctx; ctx.save(); ctx.globalAlpha *= a; f(); ctx.restore(); }
  // 개집 문 자리 (화면 논리 좌표): x·y = 문턱 가운데, top = 아치 꼭대기 아래, m = 집 방향. 클릭·z z z·선물·하트·드나드는 문턱에 씀
  denFace(g) {
    const D = g.den, s = this.sp[D.art], img = this.spriteImgs[`img-tree-${D.art}`], door = DEN_DOORS[D.id];
    if (!s || !img || !door) return null;
    const k = s.w / img.width, m = D.flip ? -1 : 1, { L, R, T, BL, BR } = door;
    const at = (x, y) => ({ x: D.x + m * (x * k - s.ax), y: D.y + y * k - s.ay });
    const f = at((L + R) / 2, (BL + BR) / 2);
    return { x: f.x, y: f.y, top: at(0, T + 12).y, m };
  }
  drawDogInside(g, alpha = 1) {
    const D = g.den, s = this.sp[D.art], img = this.spriteImgs[`img-tree-${D.art}`], pimg = this.spriteImgs[`img-tree-pet-${g.kind}`];
    const P = PETS[g.kind], door = DEN_DOORS[D.id];
    if (!s || !img || !pimg || !door) return;
    const ctx = this.ctx, k = s.w / img.width, m = D.flip ? -1 : 1;
    const { L, R, T, BL, BR } = door, sl = (BR - BL) / (R - L);
    const sc = P.s / k, br = 1 + Math.sin(this.t * 2.2 + g.ph * 10) * 0.03;
    // 코끝을 바깥쪽 문설주 바로 안에, 턱·앞발은 문턱 높이에
    const [ix, iy] = NAP_IN[g.kind] || [0, 0];
    const ox = L + 3 + ix + (NAP_SNOUT[g.kind] ?? NAP_SNOUT_DOG) * sc, oy = (door.oval ? BL - 4 : BL + 4) - iy;
    g.inXY = this.denFace(g);
    ctx.save();
    ctx.translate(D.x, D.y); ctx.scale(m, 1); ctx.translate(-s.ax, -s.ay); ctx.scale(k, k);
    ctx.globalAlpha *= alpha;
    // 문 아치 안쪽만 (앞발이 문턱에 걸치게 바닥은 조금 더 아래까지)
    ctx.beginPath();
    if (door.oval) { const [cx, cy, rx, ry] = door.oval; ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); } // 굴·통나무: 둥근 구멍 안쪽만
    else {
      ctx.moveTo(L, BL + 6); ctx.lineTo(L, T + 24);
      ctx.bezierCurveTo(L, T - 7, R, T - 7 + sl * (R - L) * 0.5, R, T + 24 + sl * (R - L) * 0.45);
      ctx.lineTo(R, BR + 6); ctx.closePath();
    }
    ctx.clip();
    ctx.translate(ox, oy); ctx.scale(-sc, sc * br);
    ctx.imageSmoothingQuality = 'high';
    const nf = DEN_NAP[g.kind] ?? 11;
    ctx.drawImage(pimg, (nf % 4) * P.cw, Math.floor(nf / 4) * P.ch, P.cw, P.ch, -P.ax, -P.ay, P.cw, P.ch);
    ctx.restore();
    // 쓰다듬기·간식: 문 위로 하트
    const Rc = g.react, rt = Rc ? this.t - Rc.t : 9;
    if (Rc && rt < 1.8) {
      const n = Rc.kind === 'pat' ? 3 : 5;
      for (let q0 = 0; q0 < n; q0++) {
        const q = rt / 1.8 - q0 * 0.12;
        if (q <= 0 || q >= 1) continue;
        this.drawHeart(g.inXY.x + (q0 - (n - 1) / 2) * 2.2 + Math.sin((q + q0) * 9) * 0.7, g.inXY.top - 2 - q * 8, 1.1 + q * 0.4, 1 - q * q);
      }
    }
  }
  // 멈춘 공방 위 ⏸ 말풍선: 크림색 동그라미 + 갈색 테두리·막대 두 개, 천천히 둥실
  // 증축할 수 있음 ⬆: 초록 동그라미 + 흰 화살표, 통통 튐
  drawUpBadge(x, y, seed, lv, can) {
    const ctx = this.ctx, r = 4.2;
    // 레벨 표: 종이 알약 'Lv.n' (⬆ 가 있으면 그 오른쪽에 붙음)
    const label = lv ? `Lv.${lv}` : tr('증축');
    ctx.save();
    ctx.font = '600 5.2px ui-rounded, system-ui, sans-serif';
    const tw = ctx.measureText(label).width, pw = tw + 5, ph = 7.4;
    const px = can ? x + 1.2 : x - pw / 2, py = y - ph / 2;
    ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, ph / 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6a3d12'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, px + 2.5, y + 0.3);
    ctx.restore();
    if (!can) return;
    x -= r - 0.6;
    const by = y - Math.abs(Math.sin(this.t * 2.4 + seed)) * 1.6;
    ctx.save();
    ctx.fillStyle = '#5fae3c'; ctx.strokeStyle = '#2f6a1c'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(x, by - 2.6); ctx.lineTo(x + 2.3, by - 0.1); ctx.lineTo(x + 0.9, by - 0.1); ctx.lineTo(x + 0.9, by + 2.4);
    ctx.lineTo(x - 0.9, by + 2.4); ctx.lineTo(x - 0.9, by - 0.1); ctx.lineTo(x - 2.3, by - 0.1); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // 😣 답답한 목장·닭장 💢: 크림색 말풍선 안에 빨간 화난 표시(모서리 넷이 가운데를 향함), 콩콩 뛰는 듯 커졌다 작아짐
  drawStressBadge(x, y, seed) {
    const ctx = this.ctx, r = 4.8, by = y - Math.abs(Math.sin(this.t * 3.2 + seed)) * 1.2, k = 1 + Math.max(0, Math.sin(this.t * 6.4 + seed)) * 0.12;
    ctx.save();
    ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 1.2, by + r - 0.4); ctx.lineTo(x, by + r + 2); ctx.lineTo(x + 1.2, by + r - 0.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.2, by + r - 0.1); ctx.lineTo(x, by + r + 2); ctx.lineTo(x + 1.2, by + r - 0.1); ctx.stroke();
    ctx.translate(x, by); ctx.scale(k, k);
    ctx.strokeStyle = '#d6402e'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    for (let q = 0; q < 4; q++) {
      ctx.beginPath(); ctx.moveTo(0.7, -2.7); ctx.quadraticCurveTo(0.7, -0.7, 2.7, -0.7); ctx.stroke();
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }
  // 🪄 보관함에 넣을 목장·닭장 📦: 크림색 말풍선 안에 작은 갈색 상자, 통통 튐
  drawBoxBadge(x, y, seed) {
    const ctx = this.ctx, r = 5, by = y - Math.abs(Math.sin(this.t * 4 + seed)) * 1.6;
    ctx.save();
    ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 1.2, by + r - 0.4); ctx.lineTo(x, by + r + 2.2); ctx.lineTo(x + 1.2, by + r - 0.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.2, by + r - 0.1); ctx.lineTo(x, by + r + 2.2); ctx.lineTo(x + 1.2, by + r - 0.1); ctx.stroke();
    ctx.fillStyle = '#c98a4b'; ctx.strokeStyle = '#6a3d12'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.rect(x - 2.6, by - 1.6, 5.2, 3.8); ctx.fill(); ctx.stroke(); // 상자 몸
    ctx.fillStyle = '#e0a764';
    ctx.beginPath(); ctx.rect(x - 2.9, by - 2.6, 5.8, 1.2); ctx.fill(); ctx.stroke(); // 뚜껑
    ctx.beginPath(); ctx.moveTo(x, by - 2.6); ctx.lineTo(x, by + 2.2); ctx.stroke(); // 테이프
    ctx.restore();
  }
  // 🐄🐔 일꾼이 돌보는 순간: 지붕 위로 하트 다섯 개가 흔들리며 떠오름 (2초)
  drawCareFx() {
    this.careFx = this.careFx.filter((e) => this.t - e.t0 < 2);
    for (const e of this.careFx) {
      const d = this.state?.decor?.find((x) => x.uid === e.uid);
      if (!d) continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - (UP_BADGE_Y[d.id] || 40) + 6, q = (this.t - e.t0) / 2;
      for (let k = 0; k < 5; k++) this.drawHeart(x + (k - 2) * 3 + Math.sin((q + k) * 9) * 0.8, y - q * 14 - (k % 2) * 3, 1.3 + q * 0.5, 1 - q * q);
    }
  }
  // 💚 일꾼이 돌봐서 잠깐 더 만드는 목장·닭장: 크림색 말풍선 안에 초록 하트 (천천히 숨 쉬듯)
  drawCareBadge(x, y, seed) {
    const ctx = this.ctx, r = 4.4, k = 1 + Math.sin(this.t * 2.2 + seed) * 0.06;
    ctx.save();
    ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#3c8a2a'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 1.2, y + r - 0.4); ctx.lineTo(x, y + r + 2); ctx.lineTo(x + 1.2, y + r - 0.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.2, y + r - 0.1); ctx.lineTo(x, y + r + 2); ctx.lineTo(x + 1.2, y + r - 0.1); ctx.stroke();
    ctx.translate(x, y + 0.3); ctx.scale(k, k);
    ctx.fillStyle = '#4caf3a';
    ctx.beginPath(); ctx.moveTo(0, 2.2); ctx.bezierCurveTo(-3.4, -0.2, -2.2, -3.2, 0, -1.4); ctx.bezierCurveTo(2.2, -3.2, 3.4, -0.2, 0, 2.2); ctx.fill();
    ctx.restore();
  }
  // 🪄 답답함 한 번에 풀기 계획: 꾸미기와 같은 자리 규칙(canPlace)으로 가까운 빈자리 찾기. 숲 나무 칸은 피함(저절로 숲을 먹어 들어가지 않게)
  penSpreadPlan() {
    const st = this.state;
    if (!st?.decor) return null;
    const keep = st.decor;
    const canPlace = (d, i, j, list) => {
      const n = footOf(d.id);
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) if (this.treeTiles?.has(`${i + a},${j + c}`) && !st.cleared?.[`${i + a},${j + c}`]) return false;
      st.decor = list; // canPlace 는 state.decor 로 겹침을 봄 → 계획 중인 배치로 잠깐 바꿔서
      try { return this.canPlace(i, j, d.uid, n, d.id, !!d.flip); } finally { st.decor = keep; }
    };
    return penSpreadPlan(keep, { foot: footOf, ground: st.ground, fences: st.fences, canPlace });
  }
  // 한 번에 풀기 미리보기: 옮길 자리에 초록 바닥 + 반투명 건물, 원래 자리에서 그리로 점선 화살표 (보관할 것은 reliefMarks 📦)
  drawSpreadPreview() {
    const ctx = this.ctx, P = this.spreadPreview, list = [];
    for (const m of P.moves) {
      const d = this.state?.decor?.find((x) => x.uid === m.uid);
      if (!d) continue;
      const n = footOf(d.id);
      const a = { x: iso.x(d.i + n / 2, d.j + n / 2), y: iso.y(d.i + n / 2, d.j + n / 2) }, b = { x: iso.x(m.i + n / 2, m.j + n / 2), y: iso.y(m.i + n / 2, m.j + n / 2) };
      list.push({ a, b });
      ctx.save();
      ctx.beginPath(); [[m.i, m.j], [m.i + n, m.j], [m.i + n, m.j + n], [m.i, m.j + n]].forEach(([i, j], k) => ctx[k ? 'lineTo' : 'moveTo'](iso.x(i, j), iso.y(i, j))); ctx.closePath();
      ctx.fillStyle = 'rgba(70,210,100,.38)'; ctx.strokeStyle = 'rgba(30,120,50,.9)'; ctx.lineWidth = 0.8; ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 0.62;
      this.drawSprite(artOf(d), b.x, b.y, d.flip);
      ctx.restore();
    }
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
    for (const { a, b } of list) { // 화살표는 맨 위에
      const ax = a.x, ay = a.y - 6, bx = b.x, by = b.y - 6, ang = Math.atan2(by - ay, bx - ax);
      ctx.save();
      ctx.lineCap = 'round'; ctx.setLineDash([3, 2.2]); ctx.lineDashOffset = -this.t * 6;
      ctx.strokeStyle = 'rgba(255,250,235,.95)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#2f7d2a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#2f7d2a'; ctx.strokeStyle = 'rgba(255,250,235,.95)'; ctx.lineWidth = 0.9;
      const h = 4 + pulse;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - h * Math.cos(ang - 0.5), by - h * Math.sin(ang - 0.5)); ctx.lineTo(bx - h * Math.cos(ang + 0.5), by - h * Math.sin(ang + 0.5)); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  // 🐄🐔 목장·닭장을 (i, j) 에 놓으면: 그 자리 기분(😣/🌿/보통)과, 지금보다 새로 답답해지거나 풀리는 다른 건물 수 (서버 penMoods 와 같은 규칙)
  penPreview(id, i, j, uid = 0) {
    const s = this.state, opts = { foot: footOf, ground: s?.ground, fences: s?.fences };
    const base = (s?.decor || []).filter((d) => d.uid !== uid);
    const before = penMoods(s?.decor || [], opts), after = penMoods([...base, { uid: -1, id, i, j }], opts); // 지금 배치와 비교 — 옮기면 원래 자리 둘레가 풀리는 것도 셈
    let worse = 0, better = 0;
    for (const [k, v] of after) {
      if (k === -1) continue;
      const was = before.get(k);
      if (v === 'stress' && was !== 'stress') worse++;
      if (v !== 'stress' && was === 'stress') better++;
    }
    return { mood: after.get(-1), worse, better };
  }
  penLabel(P) {
    const up = Math.round((PEN_CALM - 1) * 100), down = Math.round((1 - PEN_STRESS) * 100);
    const me = P.mood === 'stress' ? `${tr('😣 답답해져요')} −${down}%` : P.mood === 'calm' ? t('🌿 넉넉해요 +{p}%', { p: up }) : t('보통 · 둘레를 꾸미면 🌿 +{p}%', { p: up });
    const side = [P.worse && t('옆 {n}곳이 답답해져요', { n: P.worse }), P.better && t('답답하던 {n}곳이 풀려요', { n: P.better })].filter(Boolean).join(' · ');
    return side ? `${me} · ${side}` : me;
  }
  drawPauseBadge(x, y, seed) {
    const ctx = this.ctx, by = y + Math.sin(this.t * 1.6 + seed) * 0.8, r = 5;
    ctx.save();
    ctx.fillStyle = 'rgba(60, 35, 15, .25)';
    ctx.beginPath(); ctx.ellipse(x, by + r + 1.2, r * 0.8, 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 말꼬리 (아래로 공방을 가리킴)
    ctx.beginPath(); ctx.moveTo(x - 1.3, by + r - 0.4); ctx.lineTo(x, by + r + 2.2); ctx.lineTo(x + 1.3, by + r - 0.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.3, by + r - 0.1); ctx.lineTo(x, by + r + 2.2); ctx.lineTo(x + 1.3, by + r - 0.1); ctx.stroke();
    ctx.fillStyle = '#7a4f2a';
    ctx.fillRect(x - 2.1, by - 2.4, 1.4, 4.8);
    ctx.fillRect(x + 0.7, by - 2.4, 1.4, 4.8);
    ctx.restore();
  }
  drawLetterBadge(x, y, seed) {
    const ctx = this.ctx, by = y + Math.sin(this.t * 2.2 + seed) * 1, r = 5.4;
    ctx.save();
    ctx.fillStyle = '#fff6e2'; ctx.strokeStyle = '#7a4f2a'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 1.3, by + r - 0.4); ctx.lineTo(x, by + r + 2.2); ctx.lineTo(x + 1.3, by + r - 0.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.3, by + r - 0.1); ctx.lineTo(x, by + r + 2.2); ctx.lineTo(x + 1.3, by + r - 0.1); ctx.stroke();
    // 편지 봉투
    ctx.fillStyle = '#e0503a'; ctx.strokeStyle = '#8a2a1a'; ctx.lineWidth = 0.6;
    ctx.fillRect(x - 3.2, by - 2.2, 6.4, 4.4); ctx.strokeRect(x - 3.2, by - 2.2, 6.4, 4.4);
    ctx.strokeStyle = '#fff6e2'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(x - 3, by - 2); ctx.lineTo(x, by + 0.4); ctx.lineTo(x + 3, by - 2); ctx.stroke();
    ctx.restore();
  }
  drawZzz(x, y, g) {
    const ctx = this.ctx, t = this.t + g.ph * 10;
    {
      const [fx, up] = PETS[g.kind]?.zz || [3, 6], hx = x + g.dir * fx, hy = y - up;
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (let k = 0; k < 3; k++) {
        const q = (t * 0.45 + k / 3) % 1;
        const size = 2.2 + q * 2.2;
        ctx.font = `${size.toFixed(2)}px Jua, 'Farm Sans', sans-serif`;
        ctx.globalAlpha = q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85;
        const zx = hx + g.dir * (q * 4 + Math.sin(q * Math.PI * 2) * 0.8), zy = hy - q * 7;
        ctx.lineWidth = 0.7; ctx.strokeStyle = '#ffffff'; ctx.strokeText('z', zx, zy);
        ctx.fillStyle = '#4a6fa5'; ctx.fillText('z', zx, zy);
      }
      ctx.restore();
    }
  }

  // ✨ 특상품 움직임 (그림 앞): 커피 김 · 솜사탕 실 · 꽃 수레 나비·꽃잎 · 분수 물방울 · 토피어리 잎 (밤 빛은 drawThemeNight)
  drawThemeFx(d, x, y) {
    const F = THEME_FX[d.id], D = THEME_DIM[d.id]; if (!F || !D) return;
    const ctx = this.ctx, t = this.t, m = d.flip ? -1 : 1, seed = (d.uid || 1) * 1.37, K = D.K;
    const P = (px, py) => [x + m * (px - D.ax) * K, y + (py - D.ay) * K];
    const season = currentSeason(this.state?.season), hr = this.hourNow();
    ctx.save();
    if (F.steam) { // ☕ 김이 모락모락 (아침 5~11시엔 더 진하게)
      const morning = hr >= 5 && hr < 11 ? 1 : 0.55;
      F.steam.forEach(([sx, sy], k) => {
        const [bx, by] = P(sx, sy);
        for (let n = 0; n < 4; n++) {
          const q = (t * 0.32 + n / 4 + k * 0.37 + seed) % 1;
          ctx.globalAlpha = 0.5 * morning * Math.sin(q * Math.PI) * (k === 2 ? 0.6 : 1);
          ctx.fillStyle = '#fffaf2';
          ctx.beginPath(); ctx.arc(bx + Math.sin(q * 7 + n + k) * 0.8, by - q * 3.6, 0.45 + q * 0.9, 0, Math.PI * 2); ctx.fill(); // 차양 아래에서 흩어짐
        }
      });
      if (morning === 1) { // 아침엔 커피 향이 음표처럼 살랑
        const q = (t * 0.18 + seed) % 1, [bx, by] = P(250, 235);
        ctx.globalAlpha = 0.75 * Math.sin(q * Math.PI); ctx.fillStyle = '#8a5a3c'; ctx.font = "4px Jua, 'Farm Sans', sans-serif"; ctx.textAlign = 'center';
        ctx.fillText('♪', bx + Math.sin(q * 6) * 1.5, by - q * 3);
      }
    }
    if (F.bowl) { // 🍭 솜사탕 기계: 그릇 위로 분홍 설탕 실이 빙글빙글, 솜털이 살짝 피어오름
      const [cx, cy, rx, ry] = F.bowl, [bx, by] = P(cx, cy), RX = rx * K, RY = ry * K;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a0 = t * (3.2 + k * 0.6) + k * 2.1;
        ctx.globalAlpha = 0.55 - k * 0.12; ctx.strokeStyle = ['#ffd0e6', '#ffb3d6', '#fff0f7'][k]; ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.ellipse(bx, by - 1 - k * 0.8, RX * (0.55 + k * 0.15), RY * (0.55 + k * 0.15), 0, a0, a0 + 2.2); ctx.stroke();
      }
      for (let n = 0; n < 5; n++) {
        const q = (t * 0.45 + n / 5 + seed) % 1;
        ctx.globalAlpha = 0.8 * Math.sin(q * Math.PI); ctx.fillStyle = '#ffc4e1';
        ctx.beginPath(); ctx.arc(bx + Math.cos(n * 2.4 + t) * RX * 0.45, by - 1 - q * 2.6, 0.3 + q * 0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (F.bloom && season !== 'winter') { // 💐 꽃 수레: 나비 두 마리가 꽃 위를 맴돌고, 꽃잎이 바람에 날림 (가을엔 단풍잎)
      const [cx, cy, rx, ry] = F.bloom, [bx, by] = P(cx, cy);
      for (let k = 0; k < 2; k++) {
        const a = t * (0.7 + k * 0.25) + k * 3 + seed, fx = bx + Math.cos(a) * rx * K * 0.45, fy = by - 4 + Math.sin(a * 1.7) * ry * K * 0.35 - 3, flap = Math.abs(Math.sin(t * 14 + k));
        ctx.globalAlpha = 0.95; ctx.fillStyle = k ? '#ffe27a' : '#9fd3ff';
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(fx + sx * 0.9 * flap, fy, 0.9 * flap + 0.25, 1.1, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#4a3a2a'; ctx.fillRect(fx - 0.15, fy - 0.8, 0.3, 1.6);
      }
      const col = season === 'autumn' ? ['#d9772b', '#e8a23a', '#b9542a'] : ['#ffb7c9', '#fff1a8', '#ffffff'];
      for (let n = 0; n < 4; n++) {
        const q = (t * 0.12 + n / 4 + seed) % 1, [px, py] = P(cx - rx * 0.6 + ((n * 53) % 120), cy);
        ctx.globalAlpha = Math.sin(q * Math.PI) * 0.9; ctx.fillStyle = col[n % 3];
        ctx.beginPath(); ctx.ellipse(px + Math.sin(q * 8 + n) * 3 + q * 6 * m, py + q * 16, 0.7, 0.4, q * 6 + n, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (F.jet) { // ⛲ 분수: 물방울이 솟았다 떨어지고, 물그릇에 동그란 물결 · 가끔 동전이 반짝
      const [jx, jy] = P(...F.jet);
      for (let n = 0; n < 8; n++) {
        const q = (t * 0.9 + n / 8 + seed) % 1, side = n % 2 ? 1 : -1, sp = 2.2 + (n % 3) * 0.8;
        ctx.globalAlpha = 0.85 * (1 - q); ctx.fillStyle = '#e6f8ff';
        ctx.beginPath(); ctx.arc(jx + side * sp * q, jy - 4 * Math.sin(q * Math.PI) + q * 5, 0.45, 0, Math.PI * 2); ctx.fill();
      }
      F.basin.forEach(([px, py, rx, ry], k) => {
        const [bx, by] = P(px, py);
        for (let n = 0; n < 2; n++) {
          const q = (t * 0.5 + n / 2 + k * 0.3) % 1;
          ctx.globalAlpha = 0.5 * (1 - q); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.35;
          ctx.beginPath(); ctx.ellipse(bx, by, rx * K * (0.3 + 0.6 * q), ry * K * (0.3 + 0.6 * q), 0, 0, Math.PI * 2); ctx.stroke();
        }
      });
      const c = (t * 0.11 + seed) % 1; // 동전 반짝 (9초쯤에 한 번)
      if (c < 0.08) { const [bx, by] = P(330, 520), k = Math.sin((c / 0.08) * Math.PI); ctx.globalAlpha = k; ctx.fillStyle = '#ffe27a'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.4 : 1.6 * k + 0.3, a = (i * Math.PI) / 4; ctx[i ? 'lineTo' : 'moveTo'](bx + Math.cos(a) * r, by + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
    }
    if (F.body) { // 🐰 토피어리: 봄·여름엔 몸 곳곳에 작은 꽃이 피었다 지고, 가을엔 잎이 하나씩 떨어짐
      if (season === 'spring' || season === 'summer') F.body.forEach(([px, py], k) => {
        const q = (t * 0.15 + k / F.body.length + seed) % 1, [bx, by] = P(px, py), a = Math.sin(q * Math.PI);
        ctx.globalAlpha = a; ctx.fillStyle = season === 'spring' ? '#ffc0d6' : '#fff3a0';
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(bx + Math.cos(i * 1.57) * 0.7 * a, by + Math.sin(i * 1.57) * 0.7 * a, 0.5 * a, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(bx, by, 0.35 * a, 0, Math.PI * 2); ctx.fill();
      });
      if (season === 'autumn') for (let n = 0; n < 2; n++) {
        const q = (t * 0.1 + n / 2 + seed) % 1, [bx, by] = P(80 + n * 90, 150);
        ctx.globalAlpha = Math.sin(q * Math.PI); ctx.fillStyle = n ? '#c9a33a' : '#7fa83a';
        ctx.beginPath(); ctx.ellipse(bx + Math.sin(q * 7) * 2.5, by + q * 18, 0.9, 0.45, q * 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // ✨ 특상품 밤 빛 (어둠 위에 'lighter'): 평상 위 별자리·별똥별 · 분수 물빛
  drawThemeNight(d, x, y) {
    const F = THEME_FX[d.id], D = THEME_DIM[d.id], n = this.daylight().night; if (!F || !D || n <= 0) return;
    const ctx = this.ctx, t = this.t, m = d.flip ? -1 : 1, seed = (d.uid || 1) * 1.37, K = D.K;
    const P = (px, py) => [x + m * (px - D.ax) * K, y + (py - D.ay) * K];
    ctx.save();
    if (F.sky) { // 🔭 망원경 끝 위로 옅은 별자리, 그 사이로 이따금 별똥별
      const pts = F.sky.map(([px, py]) => P(px, py));
      ctx.globalAlpha = 0.22 * n; ctx.strokeStyle = '#bcd6ff'; ctx.lineWidth = 0.25;
      ctx.beginPath(); pts.forEach(([px, py], k) => ctx[k ? 'lineTo' : 'moveTo'](px, py)); ctx.stroke();
      pts.forEach(([px, py], k) => {
        const tw = 0.55 + 0.45 * Math.sin(t * (1.3 + k * 0.4) + k * 2 + seed);
        const g = ctx.createRadialGradient(px, py, 0, px, py, 2.2); g.addColorStop(0, `rgba(235,242,255,${0.9 * tw * n})`); g.addColorStop(1, 'rgba(235,242,255,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(px - 2.2, py - 2.2, 4.4, 4.4);
      });
      const c = (t / 14 + seed) % 1; // 14초에 한 번쯤, 망원경이 보는 쪽 하늘을 가로지름
      if (c < 0.12) {
        const u = c / 0.12, [lx, ly] = P(...F.lens), sx = lx + m * (30 - 46 * u), sy = ly - 34 + 18 * u;
        const g = ctx.createLinearGradient(sx, sy, sx + m * 8, sy - 3); g.addColorStop(0, `rgba(255,250,225,${n * Math.sin(u * Math.PI)})`); g.addColorStop(1, 'rgba(255,250,225,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + m * 8, sy - 3); ctx.stroke();
      }
    }
    if (F.basin) for (const [px, py, rx, ry] of F.basin) { // ⛲ 물그릇이 푸르스름하게
      const [bx, by] = P(px, py), r = rx * K;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, `rgba(140,210,255,${0.28 * n})`); g.addColorStop(1, 'rgba(140,210,255,0)');
      ctx.fillStyle = g; ctx.fillRect(bx - r, by - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // 닭 한 마리 (발 위치 x, y): 시트에서 동작 칸을 골라 그림. dir: 1 오른쪽을 봄 (그림 그대로), -1 좌우 반전. hue 1 은 갈색 닭
  drawChick(x, y, c) {
    const img = this.spriteImgs[`img-tree-pet-chick-${c.kind === 's' ? 'striped' : 'yellow'}`];
    if (!img) return;
    const ctx = this.ctx, t = this.t + c.ph * 10, D = CHICK;
    const f = c.moving ? (c.fast ? [4, 5, 4, 7][Math.floor(t * 12) % 4] : Math.floor(t * 10) % 4)
      : c.act === 'peck' ? [6, 9][Math.floor(t * 4) % 2] : c.act === 'cheer' ? [8, 6][Math.floor(t * 6) % 2]
      : c.act === 'sit' ? 10 : c.act === 'sleep' ? 11 : 6;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.beginPath(); ctx.ellipse(x, y, 1.4, 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y);
    if (c.dir < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (f % 4) * D.cw, Math.floor(f / 4) * D.ch, D.cw, D.ch, -D.ax * D.s, -D.ay * D.s, D.cw * D.s, D.ch * D.s);
    ctx.restore();
  }
  drawChicken(x, y, c) {
    let img = this.spriteImgs['img-tree-pet-chicken'];
    if (!img) return;
    // 갈색 닭·황금 닭: 색 바꾼 시트를 한 번만 만들어 둠 (매 장면 ctx.filter 로 칠하면 GPU 가 닭마다 따로 그려 무거움)
    const tint = c.gold ? 'gold' : c.hue === 1 ? 'brown' : null;
    if (tint) {
      const T = (this.chickenTint ||= {});
      if (T[tint]?.src !== img) {
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
        const g = cv.getContext('2d');
        g.filter = tint === 'gold' ? 'sepia(1) saturate(3.2) hue-rotate(-8deg) brightness(1.08)' : 'sepia(.55) saturate(1.8) hue-rotate(-12deg) brightness(.86)';
        g.drawImage(img, 0, 0);
        T[tint] = { src: img, cv };
      }
      img = T[tint].cv;
    }
    const ctx = this.ctx, t = this.t + c.ph * 10, D = CHICKEN;
    const f = c.tgt ? (c.run ? 5 + (Math.floor(t * 12) % 3) : Math.floor(t * 8) % 4)
      : c.act === 'peck' ? 8 + (Math.floor(t * 4) % 2) : c.act === 'stand' ? 4 : c.act === 'sit' ? 10 : 11;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(x, y, 2.8, 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, y);
    if (c.dir < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (f % 4) * D.cw, Math.floor(f / 4) * D.ch, D.cw, D.ch, -D.ax * D.s, -D.ay * D.s, D.cw * D.s, D.ch * D.s);
    ctx.restore();
  }


  float(text, x, y, color, big = false) {
    if (this.edit) return; // 꾸미기 중엔 떠오르는 글자 없음
    const el = document.createElement('div');
    el.className = big ? 'pfloat big' : 'pfloat';
    el.innerHTML = text.replace(/🪙|☀\uFE0F?|💧/gu, (m) => `<img class="ic" src="/assets/sprites/icon-${m === '🪙' ? 'coin' : m === '💧' ? 'water' : 'sun'}.svg" alt="">`);
    const p = this.screenPct(x, y);
    el.style.left = `${p.l}%`;
    el.style.top = `${p.t}%`;
    el.style.color = color;
    this.floatLayer.append(el);
    setTimeout(() => el.remove(), 1600);
  }

  // 말풍선: who 를 주면 그 일꾼이, 아니면 밖에 있는 일꾼 중 아무나
  // keep: 이 말은 다 보일 때까지 밭일 한마디(심었다!·잘 컸네~)가 덮지 않음 — 이불 걷기처럼 그 순간을 알리는 말
  say(text, who, keep) {
    if (this.edit) return; // 꾸미기 중엔 말풍선 없음
    text = tr(text); // 말풍선 문장은 원문(한국어)이 키
    const out = this.workersOut();
    const w = who && !who.goingHome ? who : out[Math.floor(Math.random() * out.length)];
    if (!w || (!keep && w.sayKeep > this.t)) return;
    w.sayKeep = keep ? this.t + 2.4 : 0;
    this.lastSay = this.t;
    w.bubble?.remove();
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    this.floatLayer.append(el);
    w.bubble = el;
    setTimeout(() => { el.remove(); if (w.bubble === el) w.bubble = null; }, 2600);
  }

  // ---------- 입력 ----------
  toLocal(e) {
    const r = this.cv.getBoundingClientRect();
    const v = this.view();
    return { x: v.x + ((e.clientX - r.left) / r.width) * v.w, y: v.y + ((e.clientY - r.top) / r.height) * v.h };
  }
  // 이 칸에 고른 씨앗을 미리 보여 줄지: Shift 로 훑는 중 · 심기 모드에서 마우스가 올라간 구획(또는 '모든 밭')
  previewing(n) {
    if (this.reserving) return !!this.seed && this.reserving.has(n);
    return !!this.plantMode && (this.plantAll || (this.oneCell ? n === this.plantCell : Math.floor(n / FP) === this.plantField));
  }
  plotAt(e) {
    const p = this.toLocal(e);
    const { i, j } = iso.inv(p.x, p.y);
    return plotIndexAt(Math.floor(i), Math.floor(j));
  }
  mouse(e) {
    this.hoverPet = null; // 아래에서 동물 위일 때만 다시 정함 (일찍 끝나는 갈래에서도 멈춘 채 남지 않게)
    if ((this.plantMode || this.toolMarks) && !this.edit) {
      const n = this.plotAt(e);
      this.plantField = n >= 0 ? Math.floor(n / FP) : -1; this.plantCell = n;
      this.cv.style.cursor = n >= 0 ? (this.toolMarks ? 'pointer' : 'copy') : '';
      if (n >= 0) { this.hover = -1; this.hoverWorker = null; return void this.onHover(null); } // 칸 설명 말풍선은 숨김 (구획이 빛나는 것으로 충분)
    }
    if (this.edit) {
      const t = (this.editTile = this.tileAt(e));
      const grab = this.ghost ? null : this.grabAt(t);
      this.cv.style.cursor = this.ghost ? (this.ghost.brush ? 'cell' : 'none') : grab ? 'grab' : 'crosshair';
      return;
    }
    const board = this.boardAt(e);
    const wk = board ? null : this.workerAt(e);
    // 이름표는 18자에서 잘리므로 일꾼 위에 올리면 전체 이름·프로젝트 (이름 숨기기 중엔 번호만)
    const tip = !wk || wk.key === 'me' ? '' : wk.guest ? (this.hideNames || !wk.guestName ? tr('손님') : wk.guestName) : this.hideNames ? this.maskName(wk) : [wk.label && tr(wk.label), wk.project].filter(Boolean).join('\n');
    if (this.cv.title !== tip) this.cv.title = tip;
    if (wk) {
      this.onBoardHover?.(false); this.onPetHover?.(null); this.onHover(null);
      this.hover = -1; this.cv.style.cursor = 'pointer'; this.hoverUid = null;
      return;
    }
    const g = board ? null : this.petAt(e);
    this.hoverPet = g?.uid ?? null;
    const ws = !g && !board ? this.workshopAt(e) : null;
    this.hoverUid = ws?.uid ?? null; // 마우스를 올린 목장·닭장에만 ⬆ 증축 표시
    if ((!g && !board && (this.wellAt(e) || ws || this.upBuildingAt(e))) || this.guestBadgeAt(e) || this.starAt(e) || this.shardAt(e) || this.frontierAt(e) || this.eggAt(e) || this.sleeperAt(e) || this.giftAt(e) || this.bubbleAt(e) || this.convAt(e) || this.brazierAt(e) || this.fishingAt(e) || this.slideAt(e) || this.rocketAt(e) || this.carriageAt(e) || this.popcornAt(e) || this.ufoAt(e) || this.milkAt(e) || this.catapultAt(e) || this.decorHit(e, 'grape-trampoline') || this.decorHit(e, 'pineapple-stage')) { // 🍉🥕 누르면 일꾼을 부를 수 있는 명인 꾸미기도 손가락
      this.onBoardHover?.(false); this.onPetHover?.(null); this.onHover(null);
      this.hover = -1; this.cv.style.cursor = 'pointer';
      return;
    }
    this.onBoardHover?.(board, e.clientX, e.clientY);
    this.onPetHover?.(g ? g.uid : null, e.clientX, e.clientY);
    const n = g || board ? -1 : this.plotAt(e);
    this.hover = n;
    this.cv.style.cursor = g || board || n >= 0 || this.balloonPortAt(e) || this.worldTreeAt(e) || this.trainHit(e) ? 'pointer' : 'default'; // 🎈 정류장도 누를 수 있음
    this.onHover(n >= 0 ? n : null, e.clientX, e.clientY);
  }
  // 마우스 아래 주문 게시판 장식 (꾸미기 중이 아닐 때)
  // 떠돌이 상인 마차 자리: 판매대 앞쪽에서 가까운, 막히지 않은 4×4 빈 땅 가운데 (상인이 올 때마다 한 번 정함)
  merchantSpot() {
    const m = this.state?.merchant;
    if (!m) return (this.mSpot = null);
    if (this.mSpot?.id === m.id) return this.mSpot;
    const block = decorBlockSet(this.state.decor, false), cleared = this.state.cleared || {};
    const free = (i, j) => !block.has(`${i},${j}`) && !this.blockedTile(i, j) && fieldIndexAt(i, j, 1) < 0
      && this.tileType(i, j) !== 'water' && !(this.treeTiles?.has(`${i},${j}`) && !cleared[`${i},${j}`]);
    const ci = Math.floor(STALL.i + STALL.w / 2), cj = Math.floor(STALL.j + STALL.d + 2);
    let at = null;
    for (let r = 0; r < 24 && !at; r++) {
      for (let di = -r; di <= r && !at; di++) for (let dj = -r; dj <= r && !at; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        // 그림이 2칸보다 넓어서 둘레까지 4×4 가 비어 있는 곳 (옆 장식과 겹쳐 보이지 않게), 마차는 가운데
        let ok = true;
        for (let a = 0; a < 4 && ok; a++) for (let b = 0; b < 4 && ok; b++) ok = free(i + a, j + b);
        if (ok) at = { i: i + 2, j: j + 2 };
      }
    }
    if (!at) at = { i: ci, j: cj };
    return (this.mSpot = { id: m.id, ...at, x: iso.x(at.i, at.j), y: iso.y(at.i, at.j) });
  }
  merchantAt(e) {
    if (this.edit) return false;
    const w = this.mSpot, s = w && this.sp['merchant-wagon'];
    if (!w || !s || !this.state?.merchant) return false;
    const p = this.toLocal(e);
    return p.x > w.x - s.ax && p.x < w.x - s.ax + s.w && p.y > w.y - s.ay && p.y < w.y - s.ay + s.h;
  }
  // 마우스 아래 소원 우물 (꾸미기 중이 아닐 때): 그림 사각형 안
  wellAt(e) {
    if (this.edit) return null;
    const s = this.sp['wishing-well'];
    if (!s) return null;
    const p = this.toLocal(e);
    return (this.state?.decor || []).find((d) => {
      if (d.id !== 'wishing-well') return false;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      const x0 = d.flip ? x - (s.w - s.ax) : x - s.ax;
      return p.x > x0 && p.x < x0 + s.w && p.y > y - s.ay && p.y < y - s.ay + s.h;
    }) || null;
  }
  // 마우스 아래 공방·소 목장 (그림의 불투명한 곳만. 꾸미기 중엔 없음)
  workshopAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e);
    let best = null, base = -Infinity;
    for (const d of this.state?.decor || []) {
      if (!WORKSHOP_IDS.has(d.id)) continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      if (y > base && this.spriteHit(artOf(d), x, y, d.flip, p.x, p.y)) { best = d; base = y; }
      // 🥚 황금알 자체도 누를 수 있게 (닭장 그림 밖 바닥에 있음)
    }
    return this.eggAt(e) || best;
  }
  // 🥚 누른 곳의 황금알 (농장 어딘가 바닥): 알을 누름 → 줍기 (닭장을 누르면 설명 카드).
  // 공방·건물 뒤에 숨어 반짝임만 보여도 주울 수 있게, 클릭에서 별똥별 다음으로 먼저 봄 (앞의 그림이 가려도). 멀리서 봐도 누르기 쉽게 확대에 따라 넓게
  // 🎄 선물 상자 자리: 오늘 아직 안 연 눈꽃 트리마다 앞 오른쪽 (뒤집으면 앞 왼쪽)
  treeGiftSpot(d) { const c = centerOf(d), m = d.flip ? -1 : 1; return { x: iso.x(c.i, c.j) + m * 11, y: this.gy(c.i, c.j) + 5 }; }
  hasGift(d) { const g = this.state?.treeGift; return !!g && d.id === 'snow-tree' && (g === true || g.includes(d.uid)); }
  giftAt(e) {
    if (this.edit || !this.state?.treeGift) return null;
    const p = this.toLocal(e); let best = null, near = Math.max(8, 16 / this.cam.z); // 트리가 붙어 있으면 가장 가까운 상자
    for (const d of this.state.decor || []) { if (!this.hasGift(d)) continue; const g = this.treeGiftSpot(d), far = Math.hypot(p.x - g.x, p.y - (g.y - 7)); if (far < near) { near = far; best = { uid: d.uid, x: g.x, y: g.y - 8 }; } }
    return best;
  }
  // 불빛 (x, y) 가 그보다 앞(깊이 base 보다 큼)에 그린 장식 그림의 불투명한 곳에 덮였나 — 그림 알파를 한 번 읽어 둠
  coveredAt(fronts, x, y, base) {
    for (const f of fronts) {
      if (f.base <= base) continue;
      const s = this.sp[f.art];
      if (!s) continue;
      let lx = x - f.x; if (f.flip) lx = -lx; lx += s.ax;
      const ly = y - f.y + s.ay;
      if (lx < 0 || ly < 0 || lx >= s.w || ly >= s.h) continue;
      const M = (this.alphaMasks ||= new Map());
      let a = M.get(f.art);
      if (!a) {
        try {
          const c = document.createElement('canvas'); c.width = s.c.width; c.height = s.c.height;
          const g = c.getContext('2d'); g.drawImage(s.c, 0, 0);
          a = { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
        } catch { a = { d: null }; }
        M.set(f.art, a);
      }
      if (a.d && a.d[(Math.floor(ly * a.h / s.h) * a.w + Math.floor(lx * a.w / s.w)) * 4 + 3] > 140) return true;
    }
    return false;
  }
  // 김: 굴뚝 입에서 옅은 흰 김 몇 덩이가 올라가며 퍼지다 사라짐 (k: 진하기)
  drawSteam(x, y, seed, k) {
    const ctx = this.ctx;
    ctx.save();
    for (let q = 0; q < 5; q++) { // 뭉게뭉게 김 다섯 덩이가 차례로 올라가며 커지고 옅어짐 (흰 눈밭에서도 보이게 옅은 회청색 테)
      const u = (this.t * 0.45 + q / 5 + seed * 0.13) % 1, r = 1.6 + u * 4.2, a = (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85) * k;
      const px = x + Math.sin(u * 4 + q * 1.7 + seed) * (1 + u * 2.5), py = y - 1 - u * 20;
      ctx.fillStyle = `rgba(250,252,255,${0.9 * a})`; ctx.strokeStyle = `rgba(120,135,160,${0.45 * a})`; ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // ☁️ 떠다니는 꼬마 구름: 굴뚝에서 피어나 → 근처 밭으로 흘러가 → 비를 뿌리고 → 옅어지며 사라짐 (보기만)
  // ago: 서버가 바꾼 지 몇 초 지났나(음수), rain: 바꾼 뒤 비가 시작될 때까지 초 — 서버가 그때 물을 넣으니 화면도 그때 비 + 💧
  spawnCloud(water, ago = 0, rain = 9) {
    const sp = this.cloudSpot;
    if (!sp) return;
    const near = (this.state?.plots || []).map((_, n) => plotIJ(n)).filter((p) => Math.hypot(p.i + 0.5 - sp.i, p.j + 0.5 - sp.j) < 7);
    let ti, tj;
    if (near.length) { const p = near[Math.floor(Math.random() * near.length)]; ti = p.i + 0.5; tj = p.j + 0.5; }
    else { const a = Math.random() * Math.PI * 2; ti = sp.i + Math.cos(a) * 2.5; tj = sp.j + Math.sin(a) * 2.5; } // 근처에 밭이 없으면 기계 둘레
    // ago 는 서버 시각 - 내 시각: 내 컴퓨터 시계가 서버보다 늦으면 양수가 되어 '아직 안 생긴' 구름이 됨 → 0 으로 (음수 나이면 크기 식이 폭발해 화면만 한 구름이 됐음)
    (this.rainClouds ||= []).push({ x0: sp.x, y0: sp.y, tx: iso.x(ti, tj), ty: iso.y(ti, tj), t0: this.t + Math.min(0, ago), move: Math.max(1, rain - 2), water, ph: Math.random() * 6, said: false });
  }
  stepClouds(draw) {
    if (!this.rainClouds?.length) return; // (하늘 구름 그림자 this.clouds 와 따로 — 같이 쓰면 그림자가 첫 프레임에 지워짐)
    const H = 26, GROW = 2, RAIN = 12, FADE = 3;
    this.rainClouds = this.rainClouds.filter((c) => this.t - c.t0 < GROW + c.move + RAIN + FADE);
    for (const c of this.rainClouds) {
      const MOVE = c.move;
      const u = Math.max(0, this.t - c.t0), ease = (v) => v * v * (3 - 2 * v); // (혹시 아직 안 생긴 구름이어도 크기·투명도 식이 0~1 밖으로 나가지 않게)
      let x, y, s = 1, a = 1, raining = false;
      if (u < GROW) { const v = u / GROW; s = 0.25 + 0.75 * ease(v); x = c.x0; y = c.y0 - 4 - v * 6; a = Math.min(1, v * 2); }
      else if (u < GROW + MOVE) { const v = ease((u - GROW) / MOVE); x = c.x0 + (c.tx - c.x0) * v; y = (c.y0 - 10) + (c.ty - H - (c.y0 - 10)) * v; }
      else { x = c.tx; y = c.ty - H; raining = u < GROW + MOVE + RAIN; if (!raining) { const v = (u - GROW - MOVE - RAIN) / FADE; a = 1 - v; s = 1 + v * 0.25; } }
      x += Math.sin(this.t * 0.7 + c.ph) * 1.5; y += Math.sin(this.t * 1.1 + c.ph) * 0.8;
      if (raining && !c.said) { c.said = true; this.float(`💧+${c.water.toLocaleString()}`, c.tx, c.ty - 6, '#9fd8ff', false); }
      const gx = c.tx + (x - c.tx) * 0, gy = c.ty; // 그림자·빗방울은 구름 바로 밑 땅
      draw.push({ base: 1e9 - 1, f: () => this.drawRainCloud(x, y, s, a, raining, x, raining || u >= GROW + MOVE ? gy : y + H, c) });
    }
  }
  drawRainCloud(x, y, s, a, raining, gx, gy, c) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = a * 0.14; ctx.fillStyle = '#20304a'; ctx.beginPath(); ctx.ellipse(gx, gy, 8 * s, 3.2 * s, 0, 0, Math.PI * 2); ctx.fill(); // 땅 위 그림자
    if (raining) { // 빗줄기: 구름 밑에서 땅까지 짧은 줄이 떨어지고, 땅에 작은 물방울 고리
      ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(150,200,255,0.75)'; ctx.lineWidth = 0.45; ctx.lineCap = 'round';
      for (let k = 0; k < 14; k++) {
        const v = (this.t * 1.6 + k * 0.137 + c.ph) % 1, rx = x - 6.5 + ((k * 37) % 13), ry = y + 3 + v * (gy - y - 3);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 0.4, ry + 2.4); ctx.stroke();
        if (v > 0.85) { const w = (v - 0.85) / 0.15; ctx.strokeStyle = `rgba(190,225,255,${0.7 * (1 - w)})`; ctx.beginPath(); ctx.ellipse(rx, gy - (k % 3) * 0.8, 0.6 + w * 1.6, (0.6 + w * 1.6) * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = 'rgba(150,200,255,0.75)'; }
      }
    }
    ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); this.drawSprite('rain-cloud', 0, 0);
    ctx.restore();
  }
  // 🔆☁️ 누른 곳이 프리즘·구름 기계 그림이면 'prism' · 'cloud' (프리즘은 떠 있는 유리까지)
  convAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e);
    for (const d of this.state?.decor || []) {
      const kind = d.id === 'sun-prism' ? 'prism' : d.id === 'cloud-machine' ? 'cloud' : null, s = kind && this.sp[d.id];
      if (!s) continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d), x0 = d.flip ? x - (s.w - s.ax) : x - s.ax, top = y - s.ay - (kind === 'prism' ? 16 : 0);
      if (p.x > x0 && p.x < x0 + s.w && p.y > top && p.y < y - s.ay + s.h) return kind;
    }
    return null;
  }
  // 🔆 떠 있는 유리 프리즘: 빈 요람 위에서 천천히 오르내리며 살짝 기울고, 가까이 내려올수록 밑의 해 판이 밝게 빛남.
  // 물을 바꾼 순간(prismFlashT)엔 톡 떠올랐다 내려앉음. still: 꾸미기 중엔 가만히
  drawPrismGlass(x, y, flip, still = false) {
    const ctx = this.ctx, m = flip ? -1 : 1, K = 31 / 300;
    const L = still ? 0 : this.prismLift || 0; // 0: 요람에 내려앉아 쉼, 1: 떠올라 일함 (스르륵 바뀜)
    const bob = Math.sin(this.t * 1.3) * 7 * L, fl = this.t - (this.prismFlashT ?? -9), hop = !still && fl < 0.8 ? -Math.sin(Math.PI * fl / 0.8) * 12 : 0;
    const px = x + m * (150 - 149) * K, plateY = y + (97 - 224) * K, near = ((1 - (bob / (7 * L || 1) + 1) / 2) * 0.5 + 0.5) * L; // 해 판 (150, 97)
    if (L > 0.02) {
      const g = ctx.createRadialGradient(px, plateY, 0, px, plateY, 6);
      g.addColorStop(0, `rgba(255,220,120,${0.55 * near})`); g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(px - 6, plateY - 6, 12, 12); ctx.restore();
    }
    const rest = PRISM_REST_Y + (PRISM_FLOAT_Y - PRISM_REST_Y) * L;
    ctx.save(); ctx.translate(px, y + (rest + bob + hop - 224) * K); ctx.rotate(Math.sin(this.t * 0.8) * 0.03 * m * L);
    this.drawSprite('prism-glass', 0, 0, flip);
    ctx.restore();
  }
  // 🔆 프리즘 빛줄기: 프리즘 가운데에서 앞(뒤집으면 반대쪽) 땅으로 퍼지는 일곱 빛깔 띠 (살짝 일렁임)
  drawPrismRainbow(x, y, gx, gy, m) {
    const ctx = this.ctx, cols = ['255,80,80', '255,160,60', '255,230,80', '110,220,110', '90,190,255', '120,120,255', '190,110,255'];
    const a = 0.2 + Math.sin(this.t * 0.8) * 0.04, ex = x + m * 30, ey = y + 10, spread = 9;
    ctx.save();
    cols.forEach((c, k) => {
      const o0 = (k - 3) * 0.5, o1 = (k - 3) * spread / 7, o2 = (k - 2) * spread / 7;
      ctx.fillStyle = `rgba(${c},${a})`;
      ctx.beginPath(); ctx.moveTo(gx + m * 2, gy + o0 + 2); ctx.lineTo(ex - o1 * 0.5 * m, ey + o1); ctx.lineTo(ex - o2 * 0.5 * m, ey + o2); ctx.lineTo(gx + m * 2, gy + o0 + 2.5); ctx.closePath(); ctx.fill();
    });
    ctx.restore();
  }
  // 물을 햇빛으로 바꾼 순간: 프리즘이 금빛으로 번쩍 (fl: 지난 초)
  drawPrismFlash(gx, gy, fl) {
    const ctx = this.ctx, u = fl / 0.7, a = (1 - u) * 0.85, R = 6 + u * 14;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
    g.addColorStop(0, `rgba(255,245,200,${a})`); g.addColorStop(0.5, `rgba(255,210,90,${a * 0.5})`); g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(gx - R, gy - R, R * 2, R * 2); ctx.restore();
    this.drawTwinkle(gx, gy, 3.5 * (1 - u), 1 - u);
  }
  // 서버가 프리즘으로 물을 바꿨으면(state.prism.at 이 바뀜) 번쩍 + ☀️ 띄움. 처음 받은 값은 지난 일이라 건너뜀. 구름 기계도 같은 식으로 구름을 띄움
  notePrism(dt = 0) {
    if (!this.state) return;
    const goal = this.state.prismOn ? 1 : 0;
    this.prismLift = this.prismLift == null ? goal : this.prismLift + (goal - this.prismLift) * Math.min(1, dt * 1.5); // 떠오름·내려앉음 ~1.5초 (처음 연 화면은 바로 그 상태)
    const cl = this.state.cloud;
    if (this.cloudSeen === undefined) this.cloudSeen = cl?.at ?? null; // 화면을 연 때 이미 있던 기록은 지난 일
    if (this.prismSeen === undefined) this.prismSeen = this.state.prism?.at ?? null;
    if (cl && cl.at !== this.cloudSeen) {
      this.cloudSeen = cl.at;
      if (Date.now() - cl.at < 30_000) {
        this.spawnCloud(cl.water, (cl.at - Date.now()) / 1000, ((cl.rainAt || cl.at + 9000) - cl.at) / 1000);
        if (cl.sun && this.cloudSpot) this.float(`☀️-${cl.sun.toLocaleString()}`, this.cloudSpot.x, this.cloudSpot.y - 6, '#ffb38a', false); // 햇빛은 바꾸는 순간 빠지고, 💧+ 는 비가 시작될 때
      }
    }
    const p = this.state.prism;
    if (!p || p.at === this.prismSeen) return;
    this.prismSeen = p.at;
    if (!this.prismSpot || Date.now() - p.at > 30_000) return;
    this.prismFlashT = this.t;
    const { x, y } = this.prismSpot;
    if (p.water) this.float(`💧-${p.water.toLocaleString()}`, x, y + 4, '#8fb8d8', false); // 빠진 물 먼저, 곧이어 생긴 햇빛
    setTimeout(() => this.float(`☀️+${p.sun.toLocaleString()}`, x, y - 10, '#ffe08a', false), p.water ? 350 : 0);
  }
  // 🎨 이젤 캔버스: 그림(300px 기준)의 뚫린 평행사변형 — 왼쪽 위·오른쪽 위·왼쪽 아래 (틈이 안 보이게 1px 넉넉히)
  drawEaselCanvas(x, y, flip) {
    const E = IMG_TREES.easel, K = TREE_VARIANTS.easel.w / 320, m = flip ? -1 : 1, Q = { tl: [44, 69], tr: [229, 161], bl: [44, 194] }; // 그림 320px 안의 캔버스 구멍 모서리
    const P = ([px, py]) => ({ x: x + m * (px - E.ax) * K, y: y + (py - E.ay) * K });
    const A = P(Q.tl), B = P(Q.tr), C = P(Q.bl), D = { x: B.x + C.x - A.x, y: B.y + C.y - A.y };
    const L = m > 0 ? A : B, R = m > 0 ? B : A, LB = m > 0 ? C : D; // 뒤집어도 그림은 거울상이 아니게: 화면 왼쪽이 그림 왼쪽
    const ctx = this.ctx, pic = this.easelPicture(), W = 560, H = 300;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(D.x, D.y); ctx.lineTo(C.x, C.y); ctx.closePath();
    ctx.fillStyle = '#f7f0e2'; ctx.fill(); ctx.clip();
    ctx.transform((R.x - L.x) / W, (R.y - L.y) / W, (LB.x - L.x) / H, (LB.y - L.y) / H, L.x, L.y);
    if (pic) ctx.drawImage(pic, 0, 0, W, H);
    else { // 그림일기 그림이 아직 없으면: 연필 밑그림 (언덕·해·나무)
      ctx.strokeStyle = 'rgba(80,80,90,0.45)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(30, 230); ctx.quadraticCurveTo(170, 120, 300, 210); ctx.quadraticCurveTo(420, 150, 530, 200); ctx.stroke();
      ctx.beginPath(); ctx.arc(430, 80, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(160, 200); ctx.lineTo(160, 120); ctx.stroke(); ctx.beginPath(); ctx.arc(160, 105, 30, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  // 어제(오늘보다 앞선 가장 최근) 그림일기 그림: 30분마다 다시 확인. 방문용 창구엔 /api 가 없으니 그땐 밑그림
  easelPicture() {
    const now = Date.now();
    if (!this.easelReq || now - this.easelReq > 30 * 60 * 1000) {
      this.easelReq = now;
      const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      fetch('/api/diary').then((r) => (r.ok ? r.json() : null)).then((j) => {
        const day = (j?.pics || []).filter((p) => p < today).at(-1);
        if (!day || day === this.easelDay) return;
        const img = new Image();
        img.onload = () => { this.easelPic = img; this.easelDay = day; };
        img.src = `/api/diary/pic?day=${encodeURIComponent(day)}`;
      }).catch(() => {});
    }
    return this.easelPic || null;
  }
  // 🌰 군밤 톡: 석쇠(gx, gy)에서 한 알이 빙글 돌며 튀어 올랐다 옆으로 떨어져 사라짐
  // 🫐 우주선 둥실: 24초에 한 번 2초 동안 떠올라 3초 머물며 살랑, 2초 동안 내려앉음 (화면 px)
  ufoLift(uid) {
    const ph = (this.t + uid * 7.3) % 24, ease = (u) => u * u * (3 - 2 * u);
    if (ph < 2) return 6 * ease(ph / 2);
    if (ph < 5) return 6 + Math.sin((ph - 2) * 3) * 0.8;
    if (ph < 7) return 6 * (1 - ease((ph - 5) / 2));
    return 0;
  }
  // 🌽 팝콘 한 알 · 🍓 하트 하나 (stepCorn 이 그림)
  popCorn(x, y, k = 'corn') { (this.cornPops ||= []).push({ k, x, y, t0: this.t, vx: (Math.random() - 0.5) * 12, up: 7 + Math.random() * 6, T: k === 'heart' || k === 'note' || k === 'snow' ? 1.8 : k === 'petal' ? 2.2 : 0.8 }); }
  stepCorn(draw) {
    if (!this.cornPops?.length) return;
    this.cornPops = this.cornPops.filter((p) => this.t - p.t0 < p.T);
    for (const p of this.cornPops) {
      const u = (this.t - p.t0) / p.T, a = u < 0.7 ? 1 : (1 - u) / 0.3;
      if (p.k === 'heart') { const x = p.x + Math.sin(u * 6 + p.vx) * 1.5, y = p.y - 12 * u; draw.push({ base: 1e9, f: () => this.drawHeart(x, y, 1.6 + u * 0.6, a) }); continue; }
      if (p.k === 'note') { const x = p.x + Math.sin(u * 5 + p.vx) * 2.5, y = p.y - 14 * u; draw.push({ base: 1e9, f: () => this.drawNote(x, y, a, p.vx) }); continue; } // 🍍 ♪ 둥실
      if (p.k === 'petal') { const x = p.x + p.vx * 0.6 * u + Math.sin(u * 8 + p.vx) * 2, y = p.y + 4 + 10 * u; draw.push({ base: 1e9, f: () => this.drawPetal(x, y, a, u * 6 + p.vx) }); continue; } // 🌺 하늘하늘 떨어짐
      if (p.k === 'snow') { const x = p.x + Math.sin(u * 7 + p.vx) * 1.8, y = p.y - 9 * u; draw.push({ base: 1e9, f: () => this.drawFlake(x, y, a * 0.9) }); continue; } // 🍧 차가운 김
      if (p.k === 'grape') { const x = p.x + p.vx * 0.5 * u, y = p.y - p.up * 3 * u * (1 - u) + u * u * 3; draw.push({ base: 1e9, f: () => this.drawGrapeBall(x, y, a) }); continue; } // 🍇 톡
      const x = p.x + p.vx * u, y = p.y - p.up * 4 * u * (1 - u) + u * u * 6;
      draw.push({ base: 1e9, f: () => this.drawKernel(x, y, a) });
    }
  }
  drawNote(x, y, a, seed) {
    const c = this.ctx; c.save(); c.globalAlpha = a; c.font = 'bold 5px sans-serif'; c.textAlign = 'center'; c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.fillStyle = seed > 0 ? '#c2410c' : '#7c3aed';
    const ch = seed > 0 ? '♪' : '♫'; c.strokeText(ch, x, y); c.fillText(ch, x, y); c.restore();
  }
  drawPetal(x, y, a, ang) {
    const c = this.ctx; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(ang); c.fillStyle = ['#f472b6', '#fb7185', '#fde047'][Math.floor(Math.abs(ang * 3)) % 3];
    c.beginPath(); c.ellipse(0, 0, 1.3, 0.6, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }
  drawFlake(x, y, a) {
    const c = this.ctx; c.save(); c.globalAlpha = a; c.strokeStyle = '#e8f6ff'; c.lineWidth = 0.4;
    for (let k = 0; k < 3; k++) { const g = (k * Math.PI) / 3; c.beginPath(); c.moveTo(x - Math.cos(g) * 1.2, y - Math.sin(g) * 1.2); c.lineTo(x + Math.cos(g) * 1.2, y + Math.sin(g) * 1.2); c.stroke(); }
    c.restore();
  }
  drawGrapeBall(x, y, a) {
    const c = this.ctx; c.save(); c.globalAlpha = a; c.fillStyle = '#7b3fa0'; c.strokeStyle = 'rgba(40,20,60,.8)'; c.lineWidth = 0.3;
    c.beginPath(); c.arc(x, y, 1.1, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = 'rgba(230,200,255,.85)'; c.beginPath(); c.arc(x - 0.35, y - 0.35, 0.35, 0, Math.PI * 2); c.fill(); c.restore();
  }
  // 🍍 훌라: 발은 제자리, 엉덩이가 좌우로 크게 살랑(ph 한 바퀴 = 왼쪽·오른쪽 한 번) · 윗몸은 반대로 살짝 기울어 머리는 덜 움직임 · 흔들 때마다 살짝 무릎을 굽힘
  //   풀치마 술은 엉덩이보다 한 박자 늦게 따라 흔들림
  drawHula(nm, x, y, ph) {
    const c = this.ctx, sw = Math.sin(ph), dip = Math.abs(Math.sin(ph)) * 0.7, hip = sw * 1.9, tilt = -sw * 0.16;
    c.save(); c.translate(x + hip, y + dip);
    c.translate(0, -7); c.rotate(tilt); c.translate(0, 7); // 허리를 축으로 윗몸 기울기
    this.drawSprite(nm, 0, 0);
    this.drawLei(0, 0, /-(left|right)-/.test(nm));
    c.restore();
    this.drawGrassSkirt(x + hip, y + dip, Math.sin(ph - 0.9), /-(left|right)-/.test(nm));
  }
  // 풀치마: 몸통 아래쪽을 앞에서 감싼 모양 — 허리선이 몸 앞면을 따라 가운데가 살짝 내려온 곡선(위에서 본 원통 앞쪽)이고,
  //   술은 그 곡선에서 시작해 다리를 덮을 만큼만. 양 끝 술은 짧고 바깥으로 퍼짐 (몸 옆으로 돌아 들어가 보이게). side: 옆모습이면 폭이 좁음
  drawGrassSkirt(x, y, lag, side) {
    const c = this.ctx, hw = side ? 5.0 : 6.3, top = y - 2.9, sag = 0.6, n = side ? 10 : 13; // 허리선은 몸 아랫단 바로 위
    const at = (u) => top + sag * (1 - u * u); // u: -1(왼쪽 끝) ~ 1(오른쪽 끝) · 가운데가 가장 아래
    c.save(); c.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      const u = (k / (n - 1)) * 2 - 1, x0 = x + u * hw, y0 = at(u), len = 3.4 - Math.abs(u) * 1.1, out = u * 0.9;
      c.strokeStyle = k % 3 === 0 ? '#4f7f25' : k % 3 === 1 ? '#7fb244' : '#a2c95f'; c.lineWidth = 1.15;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + lag * 0.7 + out * 0.4, y0 + len * 0.55, x0 + lag * 1.8 + out, y0 + len); c.stroke();
    }
    // 허리끈: 같은 곡선을 따라 두른 띠 (위에 진한 선 하나 — 몸에 붙어 보이게)
    c.beginPath(); for (let k = 0; k <= 16; k++) { const u = k / 8 - 1; c[k ? 'lineTo' : 'moveTo'](x + u * hw, at(u)); }
    c.strokeStyle = 'rgba(60,35,15,.85)'; c.lineWidth = 1.9; c.stroke();
    c.strokeStyle = '#c98e46'; c.lineWidth = 1.1; c.stroke();
    c.restore();
  }
  // 🍍 훌라 꽃목걸이: 어깨(겨울 목도리 자리 · 블렌더 일꾼은 발밑 6.4 높이, 팔이 그 바로 밑)에 걸어 가슴 앞으로 늘어진 꽃줄 (발 x·y 기준 · side: 옆모습이면 폭이 좁음)
  drawLei(x, y, side) {
    const c = this.ctx, cols = ['#f472b6', '#fde047', '#fff', '#fb7185', '#fde047', '#fff', '#f472b6'], hw = side ? 4.2 : 5.4, n = cols.length;
    c.save(); c.lineWidth = 0.3; c.strokeStyle = 'rgba(80,30,40,.6)';
    cols.forEach((col, k) => { const u = (k / (n - 1)) * 2 - 1; c.fillStyle = col; c.beginPath(); c.arc(x + u * hw, y - 6.4 + 1.0 * (1 - u * u), 1.0, 0, Math.PI * 2); c.fill(); c.stroke(); });
    c.restore();
  }
  // 🍇 젤리에 닿은 자리에서 퍼지는 물결 (보랏빛 고리 두 겹)
  stepJelly(draw) {
    if (!this.jellyRings?.length) return;
    this.jellyRings = this.jellyRings.filter((r) => this.t - r.t0 < 0.6);
    for (const r of this.jellyRings) {
      const u = (this.t - r.t0) / 0.6;
      draw.push({ base: 1e9 - 2, f: () => { const c = this.ctx; c.save(); c.globalAlpha = (1 - u) * 0.8; c.strokeStyle = '#f3d9ff'; c.lineWidth = 0.6;
        for (const k of [1, 0.6]) { c.beginPath(); c.ellipse(r.x, r.y + 0.5, (2 + 9 * u) * k, (1 + 4 * u) * k, 0, 0, Math.PI * 2); c.stroke(); } c.restore(); } });
    }
  }
  drawKernel(x, y, a) {
    const ctx = this.ctx;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#fff6dc'; ctx.strokeStyle = 'rgba(140,100,40,.7)'; ctx.lineWidth = 0.3;
    for (const [dx, dy] of [[-0.7, 0.2], [0.7, 0.2], [0, -0.6]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 0.95, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#f2c84b'; ctx.beginPath(); ctx.arc(x, y + 0.5, 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 🍅 투석기 한 바퀴 (h: 이번 바퀴에서 지난 초): f2(휘두름) → f3(탁 걸림) → f4·f3 튕김 → f3에서 잠깐
  //   → 빈 바가지로 f4 → e2 → e1 로 내려옴 → 옆 상자에서 토마토가 한 알씩 통통 바가지로 → 다 담기면 f1(가득) → 쉼
  catapultPhase(d) {
    const run = this.targetRun?.[d.uid], rh = run ? this.t - run.t0 : -1;
    if (rh >= 0 && rh < TARGET.T.shots) return { h: 99, f: 'f1' }; // 🍅 과녁 맞히기: 과녁이 설 때까지 가득 담고 기다림
    const TS = this.targetShot(d);
    if (TS) { const h = TS.h, f = h < 0.09 ? 'f2' : h < 0.5 ? 'f3' : h < 0.62 ? 'f4' : h < 2.2 ? 'f3' : h < 2.5 ? 'f4' : h < 2.8 ? 'e2' : h < CATAPULT.full ? 'e1' : 'f1'; return { h, f }; }
    const P = 11 + ((d.uid || 1) % 5), h = (this.t + (d.uid || 1) * 2.3) % P;
    const f = h < 0.09 ? 'f2' : h < 0.5 ? 'f3' : h < 0.62 ? 'f4' : h < 2.2 ? 'f3' : h < 2.5 ? 'f4' : h < 2.8 ? 'e2' : h < CATAPULT.full ? 'e1' : 'f1';
    return { h, f };
  }
  // 다시 담기: 상자에서 튀어 올라 바가지로 들어가는 토마토(fly)와 이미 담긴 토마토(sit) — 그림 px 를 화면 좌표로
  catapultRefill(d, x, y) {
    const s = this.sp['tomato-catapult-e1'], { h } = this.catapultPhase(d);
    if (!s || h < CATAPULT.hop0 || h >= CATAPULT.full) return [];
    const m = d.flip ? -1 : 1, r = s.w / 422, at = ([px, py]) => ({ x: x + m * (px * r - s.ax), y: y + (py * r - s.ay) }), out = [];
    CATAPULT.fill.forEach(([ox, oy], q) => {
      const t0 = CATAPULT.hop0 + q * CATAPULT.hopGap, u = (h - t0) / CATAPULT.hopDur;
      if (u < 0) return;
      const a = at([CATAPULT.crate[0] + ((q * 7) % 5 - 2) * 8, CATAPULT.crate[1]]), b = at([ox, oy]);
      if (u >= 1) out.push({ x: b.x, y: b.y, a: q * 0.7 });
      else out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - 9 * 4 * u * (1 - u), a: u * 5 * m });
    });
    return out;
  }
  // 던진 토마토: 바가지에 든 7알이 한꺼번에 흩어져 날아감 — 알마다 출발점·높이·날아가는 시간·떨어질 자리가 조금씩 다름
  //   (던질 때마다 흩어지는 모양도 바뀜). 떨어진 자리마다 납작하게 철퍽(2.5초 동안 옅어짐)
  catapultShot(d, x, y) {
    const s = this.sp['tomato-catapult-f3'];
    if (!s) return { fly: [], splat: [] };
    const uid = d.uid || 1, P = 11 + (uid % 5), { h } = this.catapultPhase(d), m = d.flip ? -1 : 1, r = s.w / 422, T0 = 0.09;
    const lap = Math.floor((this.t + uid * 2.3) / P), rnd = (k) => { const v = Math.sin(uid * 12.9898 + lap * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
    const cx = x + m * (CATAPULT.cup[0] * r - s.ax), cy = y + (CATAPULT.cup[1] * r - s.ay), out = { fly: [], splat: [] };
    const TS = this.targetShot(d), run = this.targetRun?.[d.uid];
    if (run && this.t - run.t0 < TARGET.T.shots) return out; // 🍅 과녁이 설 때까지는 안 던짐
    for (let q = 0; q < 7; q++) {
      if (TS && q >= 3) break; // 🍅 과녁 맞히기: 한 번에 세 알만, 과녁 쪽으로 모아서 (셋째 던지기는 과녁판 한가운데)
      const t0 = T0 + rnd(q) * 0.06, F = TS ? 1.1 : 0.95 + rnd(q + 10) * 0.35, H = TS ? 46 : 38 + rnd(q + 20) * 26;
      const s0 = { x: cx + (rnd(q + 30) - 0.5) * 5, y: cy + (rnd(q + 40) - 0.5) * 3 };
      const B = { x: x + TARGET.board[0] * m, y: y + TARGET.board[1] }, mo = TS && TS.k < 2 ? TARGET.miss[TS.k] : null;
      const land = !TS ? { x: x - m * (46 + rnd(q + 50) * 34), y: y + 26 + rnd(q + 60) * 18 + (rnd(q + 70) - 0.5) * 10 }
        : mo ? { x: B.x + mo[0] * m + (q - 1) * 2.2, y: B.y + mo[1] + (q % 2) * 1.5 } : { x: B.x + (q - 1) * 1.2, y: B.y - TARGET.disc + (q % 2) * 0.8, stick: true };
      if (h >= t0 && h < t0 + F) { const u = (h - t0) / F; out.fly.push({ x: s0.x + (land.x - s0.x) * u, y: s0.y + (land.y - s0.y) * u - H * 4 * u * (1 - u), a: (h - t0) * (6 + rnd(q + 80) * 6) * m, base: land.y + 30 }); }
      else if (h >= t0 + F && h < t0 + F + 2.5 && !land.stick) out.splat.push({ x: land.x, y: land.y, k: (h - t0 - F) / 2.5 }); // 과녁에 붙은 건 과녁이 그림
    }
    return out;
  }
  drawTomato(x, y, a, sx = 1, sy = 1, alpha = 1) {
    const s = this.sp['tomato-ball'];
    if (!s) return;
    const ctx = this.ctx;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(a); ctx.scale(sx, sy);
    ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h);
    ctx.restore();
  }
  // 철퍽: 땅에 닿는 순간 납작하게 퍼졌다가(0.15초) 그대로 옅어짐
  drawSplat(x, y, k) {
    const g = Math.min(1, k / 0.06), sx = 1 + 0.6 * g, sy = 1 - 0.55 * g;
    this.drawTomato(x, y + 1.1 * g, 0, sx, sy, k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
  }
  // 🥕 로켓 꽁무니 김: 받침 위에서 양옆으로 낮게 퍼지며 커지고 옅어짐 (몸통을 덮지 않게 위로는 조금만)
  drawPuff(x, y, seed, k) {
    const ctx = this.ctx;
    ctx.save();
    for (let q = 0; q < 6; q++) {
      const u = (this.t * 0.7 + q / 6 + seed * 0.11) % 1, dir = q % 2 ? 1 : -1, r = 1.4 + u * 2.6 * (0.6 + k * 0.6), a = (u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8) * (0.25 + 0.75 * k);
      const px = x + dir * (1 + u * (5 + 6 * k)) + Math.sin(q * 2.3) * 1.2, py = y + 0.5 - u * 2.5;
      ctx.fillStyle = `rgba(250,252,255,${0.9 * a})`; ctx.strokeStyle = `rgba(120,135,160,${0.4 * a})`; ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // 🍉 미끄럼틀 끝 물보라: 물방울이 차례로 튀어 올랐다 떨어짐
  drawSplash(x, y, seed, k = 1) {
    const ctx = this.ctx;
    ctx.save();
    for (let q = 0; q < 7 * Math.ceil(k); q++) {
      const u = (this.t * 1.2 * k + q / (7 * Math.ceil(k)) + seed * 0.37) % 1, dir = q % 2 ? 1 : -1, px = x + dir * (1 + (q % 4)) * u * 2.2 * k, py = y - 9 * k * 4 * u * (1 - u) * (0.6 + (q % 3) * 0.2);
      ctx.fillStyle = `rgba(225,245,255,${0.85 * (1 - u)})`; ctx.strokeStyle = `rgba(90,160,210,${0.5 * (1 - u)})`; ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.arc(px, py, 0.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // 🍉 풀장에 떨어진 순간 (h: 떨어진 지 초, seed: 판마다 물방울 모양을 다르게): 몸 둘레에서 물보라가 위로 솟아 왕관처럼 흩어짐
  // back: 일꾼 뒤쪽 물방울만(true)·앞쪽만(false) — 몸 뒤는 일꾼보다 먼저, 앞은 나중에 그려 얼굴을 가리지 않게
  drawLandSplash(x, y, h, seed, back) {
    const ctx = this.ctx, rnd = (k) => hash(seed, k, 71);
    ctx.save();
    for (let k = 0; k < 22; k++) {
      const ang = (k / 22) * Math.PI * 2 + rnd(k + 20) * 0.3, sy = Math.sin(ang);
      if ((sy < 0) !== back) continue;
      if (!back && Math.abs(Math.cos(ang)) < 0.55) continue; // 앞쪽은 옆으로 튀는 것만 (얼굴 앞을 가리지 않게)
      const T = 0.55 + rnd(k) * 0.4, q = (h - rnd(k + 40) * 0.1) / T;
      if (q < 0 || q > 1) continue;
      const cx = Math.cos(ang), R0 = 6.5, R = 7 + rnd(k + 60) * 10, up = 10 + rnd(k + 80) * 12 * (0.6 + 0.4 * Math.abs(cx)); // 옆으로 튀는 건 더 높이
      const px = x + cx * (R0 + R * q), py = y + sy * (R0 + R * q) * 0.42 - up * 4 * q * (1 - q), r = 0.6 + rnd(k + 100) * 0.8;
      ctx.fillStyle = `rgba(232,247,255,${0.95 * (1 - q * q)})`; ctx.strokeStyle = `rgba(80,150,210,${0.6 * (1 - q)})`; ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // 물 위 물결: 떨어진 자리에서 둥근 고리 둘이 차례로 번지며 옅어짐 (아이소라 납작한 타원)
  drawRipples(x, y, h) {
    const ctx = this.ctx;
    ctx.save();
    for (const [d, R] of [[0, 9], [0.3, 7]]) { // 풀장 물(반지름 약 12) 안에서만
      const q = (h - d) / 1.0;
      if (q < 0 || q > 1) continue;
      const rx = 3 + R * Math.sqrt(q);
      ctx.strokeStyle = `rgba(245,252,255,${0.8 * (1 - q)})`; ctx.lineWidth = 1.1 * (1 - q * 0.5);
      ctx.beginPath(); ctx.ellipse(x, y + 1, rx, rx * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  popNut(gx, gy, m = 1, byHand = false) {
    (this.nutPops ||= []).push({ x: gx + (Math.random() - 0.5) * 6, y: gy, t0: this.t, vx: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 7), up: 11 + Math.random() * 6, spin: (Math.random() - 0.5) * 14 });
    if (byHand) this.onBubblePop?.();
  }
  stepNuts(draw) {
    if (!this.nutPops?.length) return;
    const T = 0.95;
    this.nutPops = this.nutPops.filter((p) => this.t - p.t0 < T);
    for (const p of this.nutPops) {
      const u = (this.t - p.t0) / T, x = p.x + p.vx * u, y = p.y - p.up * 4 * u * (1 - u) + u * u * 7, a = u < 0.8 ? 1 : (1 - u) / 0.2;
      draw.push({ base: 1e9, f: () => { const ctx = this.ctx; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(p.spin * u); this.drawSprite('chestnut', 0, 0); ctx.restore(); } });
    }
  }
  // 🌊 물레방아에서 이어진 물길·물이 닿은 밭 (서버 wheelReach 와 같은 규칙 · 바닥·자리가 바뀔 때만 다시 셈)
  wheelReachOf(d) {
    const s = this.state, fields = s?.fields || FIELDS, key = `${s?.groundVer}|${d.i},${d.j},${d.flip ? 1 : 0}|${fields.map((f) => `${f.i},${f.j}`).join(';')}`;
    if (this._wheelKey !== key || this._wheelGround !== s?.ground) { this._wheelR = wheelReach(s?.ground || {}, d, fields, FN); this._wheelKey = key; this._wheelGround = s?.ground; }
    return this._wheelR;
  }
  // 🌊 물레방아: 바퀴 앞 칸이 물길이면 바퀴가 돌고(겨울엔 천천히) 밑에 물보라 · 이어진 물길로 물결이 흘러가고 물이 닿은 밭은 흙이 촉촉
  // 바퀴 앞이 물이 아니면 바퀴는 멈춰 있고 '바퀴 앞에 물길' 말풍선
  waterwheelFx(d, x, y, base, draw) {
    const R = this.wheelReachOf(d), winter = this.season === 'winter', m = d.flip ? -1 : 1, W = WHEEL;
    const now = this.t, dt = Math.min(0.1, Math.max(0, now - (this._wheelT ?? now)));
    this._wheelT = now;
    const a = (this.wheelSpin?.a || 0) + (R.on ? dt * W.spin * (winter ? W.winter : 1) : 0);
    this.wheelSpin = { a, on: R.on };
    if (!R.on) { if (!this.edit) draw.push({ base: 1e9 - 2, f: () => this.drawHintLabel(x, y - 52, tr(msg('💧 바퀴 앞에 물길을 이어 주세요'))) }); return; }
    const hx = x + m * (W.hub[0] - W.ax) * W.K, hy = y + (W.hub[1] - W.ay) * W.K;
    draw.push({ base: base - 0.01, f: () => this.drawWheelWater(hx, hy, m, winter, true) }); // 바퀴 뒤(방앗간·바퀴보다 먼저): 물 위 거품 (겨울엔 얼음 구멍)
    draw.push({ base: base + 0.03, f: () => this.drawWheelWater(hx, hy, m, winter, false) }); // 바퀴 앞: 떨어지는 물방울 · 고드름
    draw.push({ base: -2e6, f: () => this.drawWheelFlow(R, winter) });
    // 물이 닿은 밭마다 '🌊 +20%' 표 (꾸미기 중에도 — 물길을 칠하는 대로 바로 보임)
    const fields = this.state?.fields || FIELDS, p = Math.round((this.state?.wheelFx?.yield ?? 0.2) * 100);
    const show = this.wheelShowAlpha(d);
    if (show > 0) draw.push({ base: 1e9 - 6, f: () => this.drawWheelHighlight(R, show) });
    for (const k of R.fields) {
      const f = fields[k];
      if (!f) continue;
      if (this.edit || show > 0) draw.push({ base: 1e9 - 3, f: () => this.drawPill(iso.x(f.i + FN / 2, f.j + FN / 2), iso.y(f.i + FN / 2, f.j + FN / 2) - 44, tr(msg('🌊 물레방아 +{p}%', { p })), 'water', 15) }); // 글씨는 꾸미기 중에만 · 평소엔 물방울 표시로
      // 물길이 이 밭 울타리에 닿는 칸: 파란 물방울 고리가 맥박처럼 (어디서 물이 들어가는지)
      for (let c = 0; c < FN; c++) for (const [a, b] of [[f.i - 1, f.j + c], [f.i + FN, f.j + c], [f.i + c, f.j - 1], [f.i + c, f.j + FN]]) {
        if (!R.dist.has(`${a},${b}`)) continue;
        const x = iso.x(a + 0.5, b + 0.5), y = iso.y(a + 0.5, b + 0.5) + 6, cx = iso.x(f.i + FN / 2, f.j + FN / 2), cy = iso.y(f.i + FN / 2, f.j + FN / 2), L = Math.hypot(cx - x, cy - y) || 1;
        draw.push({ base: 1e9 - 4, f: () => this.drawWaterMark(x, y, (cx - x) / L, (cy - y) / L, winter, a * 7 + b * 3) });
      }
    }
  }
  // 물레바퀴: 돈 각도 a 에 맞는 렌더 한 장 (뒤집은 방앗간은 거울상). 바퀴 앞이 물이 아니면 땅(벽과 나란한 선) 밑은 안 그림
  drawWaterWheel(x, y, m, a, on) {
    const img = this.spriteImgs['img-tree-waterwheel-spin'];
    if (!img || !(img.naturalWidth || img.width)) return;
    // 큰 시트에서 매 프레임 잘라 그리지 않고, 처음 한 번 칸마다 작은 캔버스로 나눠 둠 (GPU 가 큰 그림을 다시 올리느라 멈칫하지 않게)
    const fr = (this._wheelFrames ||= Array.from({ length: WHEEL.frames }, (_, k) => {
      const cv = document.createElement('canvas'), c = WHEEL.cell; cv.width = cv.height = c;
      cv.getContext('2d').drawImage(img, (k % WHEEL.cols) * c, Math.floor(k / WHEEL.cols) * c, c, c, 0, 0, c, c);
      return cv;
    }));
    const W = WHEEL, ctx = this.ctx, hx = x + m * (W.hub[0] - W.ax) * W.K, hy = y + (W.hub[1] - W.ay) * W.K, P = Math.PI / 4;
    const f = Math.floor(((((a % P) + P) % P) / P) * W.frames) % W.frames, c = W.cell, sz = W.size;
    ctx.save();
    if (!on) {
      const gy = (dx) => hy + W.h + dx * (W.u[1] / W.u[0]) * m, L = -sz, Rr = sz;
      ctx.beginPath(); ctx.moveTo(hx + L, gy(L)); ctx.lineTo(hx + Rr, gy(Rr)); ctx.lineTo(hx + Rr, hy - sz); ctx.lineTo(hx + L, hy - sz); ctx.closePath(); ctx.clip();
    }
    ctx.translate(hx, hy); ctx.scale(m, 1);
    ctx.drawImage(fr[f], -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }
  // 바퀴 밑 물: back — 물 위 거품(겨울엔 언 물길 위에 동그랗게 녹은 물), 아니면 바퀴 날개에서 떨어지는 물방울 · 겨울 고드름
  drawWheelWater(hx, hy, m, winter, back) {
    const W = WHEEL, ctx = this.ctx, t = this.t, wy = hy + W.h + 7, ux = m * 0.8, uy = -0.4; // 물 높이 (물 칸은 한 단 낮음)
    ctx.save();
    if (back) {
      if (winter) this.drawIceHole(hx, hy + W.R - 1, m); // 바퀴 아래 날개가 잠기는 자리 (바퀴 앞쪽 물은 앞 겹에서 다시 덮음) // 바퀴가 얼음을 깨며 돌아 그 자리만 물이 출렁
      for (let k = 0; k < 5; k++) { // 흰 거품이 바퀴 양옆으로 번졌다 사라짐
        const q = (t * 0.9 + k / 5) % 1, side = k % 2 ? 1 : -1, r = 1.4 + q * 2.6;
        ctx.fillStyle = `rgba(245,252,255,${0.75 * (1 - q)})`;
        ctx.beginPath(); ctx.ellipse(hx + side * (3 + q * 8) * ux * 1.2, wy + side * (3 + q * 8) * uy * 1.2, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      if (winter) this.drawIceHole(hx, hy + W.R - 1, m, true); // 바퀴 앞쪽 물: 잠긴 날개를 덮음
      for (let k = 0; k < 6; k++) { // 날개에서 떨어지는 물방울
        const q = (t * 1.6 + k / 6) % 1, off = ((k * 37) % 11) / 11 - 0.5, px = hx + off * 9 * ux * 1.4, py = hy + W.R * 0.55 + off * 9 * uy * 1.4 + q * (W.h + 7 - W.R * 0.55);
        ctx.fillStyle = `rgba(225,243,255,${0.85 * (1 - q * 0.6)})`;
        ctx.beginPath(); ctx.ellipse(px, py, 0.5, 0.9, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (winter) { // 축 머리 밑 고드름
        ctx.fillStyle = 'rgba(225,242,255,.95)'; ctx.strokeStyle = 'rgba(120,170,210,.8)'; ctx.lineWidth = 0.25;
        for (const [dx, len] of [[-1.2, 2.6], [0, 3.6], [1.2, 2.2]]) { ctx.beginPath(); ctx.moveTo(hx + dx - 0.5, hy + 1.6); ctx.lineTo(hx + dx + 0.5, hy + 1.6); ctx.lineTo(hx + dx, hy + 1.6 + len); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
    }
    ctx.restore();
  }
  // ❄️ 물레바퀴 밑 얼음 구멍: 들쭉날쭉 깨진 얼음 가장자리 · 안쪽에 비치는 얼음 두께 · 어두운 물 · 바퀴 쪽에서 퍼지는 물결 · 떠다니는 얼음 조각
  //   땅(아이소) 위 좌표 (a 벽을 따라, b 벽에서 바깥으로 · 칸 단위) → 화면: (m·16(a+b), 8(b−a))
  // front: 바퀴를 그린 뒤 — 바퀴 면(b = 0)보다 앞쪽 물만 반투명하게 다시 덮고 앞 가장자리 얼음 테를 그려, 바퀴 아래 날개가 물에 잠겨 보이게
  drawIceHole(cx, cy, m, front = false) {
    const ctx = this.ctx, t = this.t, P = (a, b) => [cx + m * 16 * (a + b), cy + 8 * (b - a)];
    const edge = (this._iceEdge ||= Array.from({ length: 22 }, (_, k) => { const th = (k / 22) * Math.PI * 2, n = Math.sin(k * 7.3) * 0.5 + Math.sin(k * 3.1 + 1) * 0.5; return [Math.cos(th) * 0.6 * (1 + 0.13 * n), Math.sin(th) * 0.34 * (1 + 0.16 * n)]; }));
    const path = (dy = 0, s = 1) => { ctx.beginPath(); edge.forEach(([a, b], k) => { const [x, y] = P(a * s, b * s); ctx[k ? 'lineTo' : 'moveTo'](x, y + dy); }); ctx.closePath(); };
    if (front) {
      const [ax, ay] = P(-2, 0), [bx, by] = P(2, 0), [fx, fy] = P(2, 2), [gx2, gy2] = P(-2, 2);
      ctx.save();
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(fx, fy); ctx.lineTo(gx2, gy2); ctx.closePath(); ctx.clip(); // 바퀴 면 앞쪽만
      path(2.2); ctx.save(); ctx.clip(); path(); ctx.clip();
      ctx.fillStyle = 'rgba(35,85,125,.62)'; ctx.fillRect(cx - 30, cy - 20, 60, 40);
      const q = (t * 0.9) % 1; ctx.strokeStyle = `rgba(225,245,255,${0.6 * (1 - q)})`; ctx.lineWidth = 0.6; // 바퀴에 부딪혀 이는 잔물결
      const [r0x, r0y] = P(-0.3, 0.06 + q * 0.1), [r1x, r1y] = P(0.3, 0.06 + q * 0.1);
      ctx.beginPath(); ctx.moveTo(r0x, r0y + 2.2); ctx.lineTo(r1x, r1y + 2.2); ctx.stroke();
      ctx.restore();
      ctx.beginPath(); // 앞쪽 얼음 테 (뒤 겹에서 그린 것과 같은 모양)
      edge.forEach(([a, b], k) => { const [x, y] = P(a * 1.14, b * 1.14); ctx[k ? 'lineTo' : 'moveTo'](x, y); }); ctx.closePath();
      edge.slice().reverse().forEach(([a, b], k) => { const [x, y] = P(a, b); ctx[k ? 'lineTo' : 'moveTo'](x, y); }); ctx.closePath();
      ctx.fillStyle = 'rgba(236,246,252,.95)'; ctx.fill('evenodd');
      path(); ctx.strokeStyle = 'rgba(40,90,130,.55)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.save();
    // 얼음 둘레: 깨진 자리가 살짝 솟은 흰 얼음 테
    path(0, 1.14); ctx.fillStyle = 'rgba(236,246,252,.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,165,200,.55)'; ctx.lineWidth = 0.5; ctx.stroke();
    // 구멍 안: 먼저 얼음 두께(옅은 청록 벽), 그 위에 한 단 아래로 내려앉은 물 → 먼 쪽 안벽만 띠로 보임
    path(); ctx.save(); ctx.clip();
    ctx.fillStyle = '#9fd0e6'; ctx.fill();
    const [gx, gy] = P(0, 0.05), g = ctx.createRadialGradient(gx, gy + 2, 1, gx, gy + 2, 13);
    g.addColorStop(0, '#1d4a6e'); g.addColorStop(0.7, '#2f6c97'); g.addColorStop(1, '#4d8fbd');
    path(2.2); ctx.fillStyle = g; ctx.fill();
    // 바퀴 날개가 물을 치는 줄(벽과 나란한 b=0)에서 퍼지는 물결
    for (let k = 0; k < 3; k++) {
      const q = (t * 0.7 + k / 3) % 1, w = 0.15 + q * 0.42;
      const [x0, y0] = P(-w, 0.04 + q * 0.18), [x1, y1] = P(w, 0.04 + q * 0.18);
      ctx.strokeStyle = `rgba(215,240,255,${0.55 * (1 - q)})`; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(x0, y0 + 2.2); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 3.4, x1, y1 + 2.2); ctx.stroke();
    }
    // 떠다니는 얼음 조각 셋 (천천히 흔들리며 맴돎)
    for (const [a0, b0, r, ph] of [[-0.38, 0.12, 0.09, 0], [0.33, -0.1, 0.07, 2.1], [0.18, 0.2, 0.05, 4.2]]) {
      const [x, y] = P(a0 + Math.sin(t * 0.4 + ph) * 0.05, b0 + Math.cos(t * 0.33 + ph) * 0.04), bob = Math.sin(t * 1.7 + ph) * 0.35;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) { const th = (k / 5) * Math.PI * 2 + ph, rr = r * (0.8 + 0.35 * Math.sin(k * 2.7 + ph)); const [px, py] = P(a0 + Math.cos(th) * rr, b0 + Math.sin(th) * rr * 0.8); ctx[k ? 'lineTo' : 'moveTo'](px - P(a0, b0)[0] + x, py - P(a0, b0)[1] + y + 1.6 + bob); }
      ctx.closePath(); ctx.fillStyle = 'rgba(232,245,252,.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(110,160,200,.6)'; ctx.lineWidth = 0.35; ctx.stroke();
    }
    ctx.restore();
    // 가장자리 안쪽 그늘선 + 바깥 반짝임
    path(); ctx.strokeStyle = 'rgba(40,90,130,.55)'; ctx.lineWidth = 0.6; ctx.stroke();
    const tw = Math.max(0, Math.sin(t * 1.3)); if (tw > 0.7) { const [x, y] = P(-0.55, -0.2); this.drawTwinkle(x, y, 1.6 * (tw - 0.7) / 0.3, 0.9); }
    ctx.restore();
  }
  // 🌊 물레방아를 누른 뒤 5초: 처음엔 또렷하게, 끝에 스르르 사라짐
  wheelShowAlpha(d) {
    const s = this.wheelShow; if (!s || s.uid !== d.uid) return 0;
    const age = this.t - s.t, L = 5;
    if (age < 0 || age > L) return 0;
    return Math.min(1, age / 0.25, (L - age) / 0.8);
  }
  // 물길 칸마다 밝은 마름모 + 물이 닿는 밭 둘레를 굵게 (건물·온실보다 위에 그려 가려도 보이게)
  drawWheelHighlight(R, A) {
    const ctx = this.ctx, t = this.t, fields = this.state?.fields || FIELDS, dia = (i0, j0, i1, j1, dy = 0) => {
      ctx.beginPath(); [[i0, j0], [i1, j0], [i1, j1], [i0, j1]].forEach(([i, j], k) => ctx[k ? 'lineTo' : 'moveTo'](iso.x(i, j), iso.y(i, j) + dy)); ctx.closePath();
    };
    ctx.save();
    const max = Math.max(1, ...R.dist.values());
    for (const [key, dd] of R.dist) { // 바퀴에서 밭 쪽으로 차례로 밝아지는 물길
      const [i, j] = key.split(',').map(Number), wave = 0.55 + 0.45 * Math.max(0, Math.cos((t * 3 - dd * 0.6))), a = A * (0.35 + 0.35 * wave) * (1 - 0.3 * dd / max);
      dia(i, j, i + 1, j + 1, 7); ctx.fillStyle = `rgba(80,180,255,${a})`; ctx.fill();
      ctx.strokeStyle = `rgba(235,248,255,${A * 0.9})`; ctx.lineWidth = 1; ctx.stroke();
    }
    const pulse = 0.75 + 0.25 * Math.sin(t * 5);
    for (const k of R.fields) {
      const f = fields[k]; if (!f) continue;
      dia(f.i, f.j, f.i + FN, f.j + FN); ctx.fillStyle = `rgba(70,160,255,${0.22 * A})`; ctx.fill();
      ctx.setLineDash([6, 4]); ctx.lineDashOffset = -t * 14;
      ctx.strokeStyle = `rgba(255,255,255,${A * pulse})`; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.strokeStyle = `rgba(40,130,230,${A})`; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  // 물길이 밭 울타리에 닿는 자리: 물이 밭 쪽으로 퐁퐁 튀어 들어가는 작은 물보라 (겨울엔 얼음 밑 은은한 빛 + 반짝임)
  drawWaterMark(x, y, ux, uy, winter, seed = 0) {
    const ctx = this.ctx, t = this.t + seed * 0.37;
    ctx.save();
    if (winter) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9), a = 0.35 + 0.2 * Math.sin(t * 2);
      g.addColorStop(0, `rgba(150,215,255,${a})`); g.addColorStop(1, 'rgba(150,215,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      const q = (t * 0.7) % 1; if (q < 0.5) this.drawTwinkle(x + ux * 4 * q, y + uy * 4 * q - 1, 1.8 * Math.sin(q * 2 * Math.PI), 0.9);
      ctx.restore(); return;
    }
    // 수면의 잔물결 (밭 쪽으로 살짝 치우친 납작한 호)
    const r0 = (t * 0.9) % 1;
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - r0)})`; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(x, y, 2.5 + r0 * 5, (2.5 + r0 * 5) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    // 물방울 셋이 차례로 포물선을 그리며 울타리 쪽으로
    for (let k = 0; k < 3; k++) {
      const q = (t * 1.1 + k / 3) % 1, side = (k - 1) * 0.45, d = 3 + q * 9;
      const px = x + (ux - uy * side) * d, py = y + (uy + ux * side * 0.5) * d - Math.sin(q * Math.PI) * 6, r = 1.1 * (1 - q * 0.4), al = q < 0.85 ? 1 : (1 - q) / 0.15;
      ctx.globalAlpha = al;
      ctx.fillStyle = '#8fd3ff'; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(px - r * 0.3, py - r * 0.35, r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 물이 솟는 자리: 작은 흰 물마루
    const h = 1.5 + Math.sin(t * 6) * 0.6;
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(x + ux * 2, y + uy * 2 - h * 0.4, 2.2, h * 0.7, 0, Math.PI, 0); ctx.fill();
    ctx.restore();
  }

  // 이어진 물길 위로 물레방아에서 멀어지는 물결(겨울엔 얼음 밑 반짝임) · 물이 닿은 밭은 흙을 조금 짙게
  drawWheelFlow(R, winter) {
    const ctx = this.ctx, t = this.t, P = 6, speed = 2.4, fields = this.state?.fields || FIELDS;
    ctx.save();
    const glow = 0.55 + 0.25 * Math.sin(t * 2);
    for (const k of R.fields) { const f = fields[k]; if (!f) continue; ctx.fillStyle = 'rgba(60,140,220,.14)'; ctx.strokeStyle = `rgba(90,175,255,${glow})`; ctx.lineWidth = 1.4; ctx.beginPath(); [[f.i, f.j], [f.i + FN, f.j], [f.i + FN, f.j + FN], [f.i, f.j + FN]].forEach(([a, c], n) => ctx[n ? 'lineTo' : 'moveTo'](iso.x(a, c), iso.y(a, c))); ctx.closePath(); ctx.fill(); ctx.stroke(); } // 물이 닿은 밭: 촉촉한 흙 + 파랗게 일렁이는 테두리
    for (const [key, d] of R.dist) {
      const q = (((t * speed - d) % P) + P) % P;
      if (q >= 1.6) continue;
      const [i, j] = key.split(',').map(Number), x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5) + 7, e = Math.sin((q / 1.6) * Math.PI);
      if (winter) { // 얼음 밑으로 흐르는 물: 밝은 물줄기 + 반짝임
        ctx.strokeStyle = `rgba(120,200,255,${0.75 * e})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(x, y, 5 + q * 2, (5 + q * 2) * 0.45, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        this.drawTwinkle(x, y, 1.8 * e, 0.9 * e);
      } else {
        ctx.strokeStyle = `rgba(240,250,255,${0.8 * e})`; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(x, y, 4 + q * 3, (4 + q * 3) * 0.45, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      }
    }
    ctx.restore();
  }
  // 🌰 군밤 기계 바퀴: 정면 원 그림을 원통 끝 원판과 같은 타원(BRAZIER.ell)으로 눕혀 a 만큼 돌려 그리고,
  // 손잡이는 바퀴 살 끝(반지름 0.8)을 따라 돌며 늘 축 방향으로 튀어나오게 그대로 얹음
  drawBrazierWheel(hx, hy, m, a) {
    const img = this.spriteImgs['img-tree-chestnut-wheel'];
    if (!img) return;
    const B = BRAZIER, ctx = this.ctx, k = (B.K * B.ws) / B.wr, ux = B.ell[0] * m * k, uy = B.ell[1] * k, vy = B.ell[2] * k; // 바퀴 그림 1px → 화면: 가로축 (ux, uy), 세로축 (0, vy) — 원판과 같은 모양으로 눕힘
    ctx.save();
    ctx.transform(ux, uy, 0, vy, hx, hy);
    ctx.rotate(a);
    ctx.drawImage(img, -120, -120, 240, 240);
    ctx.restore();
    // 손잡이: 바퀴 테두리 가까이(0.85)에 붙어, 바퀴 면에서 수직으로(원통 축 방향 = 보는 사람 쪽) 짧게 튀어나옴.
    // 손잡이 그림은 기울기 0.41 로 그려져 있어 crankTilt 만큼 더 돌려 원통 축 방향(기울기 약 0.5)에 맞춤
    const px = Math.cos(a) * B.wr * 0.85, py = Math.sin(a) * B.wr * 0.85;
    const cx = hx + ux * px, cy = hy + uy * px + vy * py;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(m, 1); ctx.rotate(B.crankTilt); this.drawSprite('chestnut-crank', 0, 0); ctx.restore();
  }
  // 🎣 얼음 낚시터 하나의 입질 상태 (다음 입질 시각 · 입질 시작 · 방금 낚은 시각)
  // 🐟 이 종류의 그림 이름 (그림이 아직 안 왔거나 못 불러왔으면 빙어 그림)
  fishArt(kind) { return kind && this.sp[kind.art] ? kind.art : 'ice-fish'; }
  fishState(d) {
    const F = (this.fishSt ||= {}), uid = d.uid || 1;
    return (F[uid] ||= { next: this.t + 4 + Math.random() * 8, bite: null, caught: null, ph: Math.random() * 6 });
  }
  // 낚싯대(받침 갈래를 축으로 기울기 ang — 입질 땐 끝이 구멍 쪽으로 끌려 내려가고, 낚은 뒤엔 튕겨 올랐다 가라앉음) · 줄 · 구멍 물결
  drawFishing(x, y, m, st) {
    const F = FISHING, ctx = this.ctx, t = this.t, K = F.K;
    const L = (p) => [(p[0] - F.ax) * K, (p[1] - F.ay) * K];
    const b = st.bite != null ? (t - st.bite) / FISH_BITE : -1, since = st.caught != null ? t - st.caught : 99;
    // 낚싯대 끝이 아래로 끌리는 정도(그림 px): 평소 살랑 · 톡톡 건드림 · 쭉 당김 · 낚은 뒤 튕겨 올랐다 가라앉음
    let dip = Math.sin(t * 1.3 + st.ph) * 1.2;
    if (b >= 0.55) dip += 16 + 3 * Math.sin(t * 31);
    else if (b >= 0) dip += Math.sin(t * 9 + st.ph) > 0.55 ? 6 * Math.sin(t * 40) ** 2 : 0;
    else if (since < 1.4 && !st.hooked) dip -= 12 * Math.exp(-since * 3.5) * Math.cos(since * 14);
    const hang = st.hooked && since < FISH_HANG, env = st.hooked ? fishEnv(since) : 0;
    if (hang && since > 0.3) dip += 3 + Math.sin(t * 21) * 2.5; // 매달린 물고기 무게에 대 끝이 출렁
    const R = st.held ? F.held : F.rod, [hx, hy] = L(F.hole), W = L([R[1][0], F.waterY]);
    const rotAt = (p, o, a) => { const c = Math.cos(a), sn = Math.sin(a); return [o[0] + (p[0] - o[0]) * c - (p[1] - o[1]) * sn, o[1] + (p[0] - o[0]) * sn + (p[1] - o[1]) * c]; };
    // 들어 올릴 땐 일꾼이 몸을 젖히는 만큼(FISH_LEAN, 엉덩이 축) 손도 따라가고, 대는 손을 축으로 위로 휙 (FISH_LIFT)
    const H = st.held ? rotAt(L(R[0]), L(SEATS['ice-fishing'][0].p), FISH_LEAN * env) : L(R[0]);
    const T0 = rotAt(L(R[1]), L(R[0]), FISH_LIFT * env).map((v, k) => v + H[k] - L(R[0])[k]);
    const T = [T0[0], T0[1] + dip * K], C = [(H[0] + T0[0]) / 2, (H[1] + T0[1]) / 2];
    ctx.save(); ctx.translate(x, y); ctx.scale(m, 1);
    // 물결: 줄이 물에 닿은 곳에서 동그랗게 퍼짐 (평소엔 가끔 옅게, 입질 땐 자주 진하게, 낚은 직후엔 크게 한 번). 구멍 안으로만
    ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy, F.holeR[0] * K, F.holeR[1] * K, 0, 0, Math.PI * 2); ctx.clip();
    const per = b >= 0.55 ? 0.45 : b >= 0 ? 0.9 : 3.2;
    for (let k = 0; k < 3; k++) {
      const u = ((t + st.ph + (k * per) / 3) % per) / per, r = (5 + u * (b >= 0 ? 36 : 26)) * K;
      ctx.strokeStyle = `rgba(235,248,255,${(1 - u) * (b >= 0 ? 0.75 : 0.35)})`; ctx.lineWidth = 0.3;
      ctx.beginPath(); ctx.ellipse(W[0], W[1], r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (since < 0.8) { const u = since / 0.8, r = (8 + u * 40) * K; ctx.strokeStyle = `rgba(255,255,255,${(1 - u) * 0.9})`; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.ellipse(W[0], W[1], r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    // 줄: 평소엔 살짝 처져 늘어지고, 당길 땐 팽팽하게 떨림 · 낚아 올리면 줄 끝에 물고기가 매달려 흔들리며 펄떡
    ctx.strokeStyle = 'rgba(60,52,46,0.75)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(T[0], T[1]);
    let fish = null;
    if (hang) {
      const u = Math.min(1, since / 0.3), hangTo = [T[0] + Math.sin(since * 7) * 3.5 * K * u, T[1] + 24 * K]; // 물 위 → 대 끝 아래 24px 로 끌려 올라와 흔들흔들
      const mouth = [W[0] + (hangTo[0] - W[0]) * u, W[1] + (hangTo[1] - W[1]) * u];
      ctx.lineTo(mouth[0], mouth[1]); fish = mouth;
    } else {
      const wx = W[0] + (b >= 0.55 ? Math.sin(t * 23) * 0.4 : 0);
      if (b >= 0.55) ctx.lineTo(wx, W[1]); else ctx.quadraticCurveTo((T[0] + wx) / 2 + 0.5, (T[1] + W[1]) / 2 + 0.6, wx, W[1]);
    }
    ctx.stroke();
    if (fish) { // 입이 줄 끝에 걸려 머리가 위로 — 몸을 파닥파닥
      const art = this.fishArt(st.kind), fs = this.sp[art], half = fs ? (fs.ax / fs.w) * fs.w : 3.5, wig = Math.sin(t * 26) * 0.35;
      st.fishAt = { x: x + m * fish[0], y: y + fish[1] + half };
      ctx.save(); ctx.translate(fish[0], fish[1]); ctx.rotate(wig); ctx.translate(0, half); ctx.rotate(Math.PI / 2); this.drawSprite(art, 0, 0); ctx.restore();
    }
    // 낚싯대: 짧은 얼음 낚싯대 — 굵은 코르크 손잡이 + 끝으로 갈수록 가늘어지는 대 (진한 갈색 외곽선). 끝이 끌리면 대가 휨 (H → C → T 곡선)
    const P = (u) => [(1 - u) * (1 - u) * H[0] + 2 * u * (1 - u) * C[0] + u * u * T[0], (1 - u) * (1 - u) * H[1] + 2 * u * (1 - u) * C[1] + u * u * T[1]];
    const seg = (u0, u1, w, col) => { const a = P(u0), c = P(u1); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); };
    ctx.lineCap = 'round';
    const N = 10, HU = 0.3; // 손잡이 = 앞 30%
    for (let k = 0; k < N; k++) { const u0 = HU + ((1 - HU) * k) / N, u1 = HU + ((1 - HU) * (k + 1)) / N; seg(u0, u1, 0.75 - 0.45 * (k / N) + 0.35, '#3a2416'); }
    seg(0, HU, 1.45, '#3a2416');
    for (let k = 0; k < N; k++) { const u0 = HU + ((1 - HU) * k) / N, u1 = HU + ((1 - HU) * (k + 1)) / N; seg(u0, u1, 0.75 - 0.45 * (k / N), '#9a6236'); }
    seg(0.02, HU - 0.02, 1.05, '#d9a86a'); // 코르크 손잡이
    seg(HU - 0.03, HU, 1.2, '#6b4426'); // 손잡이 끝 고리
    ctx.restore();
  }
  // 낚임: 줄 끝에서 물고기가 펄떡이며 튀어 올라 양동이로 쏙 · 물방울 · 근처 고양이들을 부름 (updatePets 의 goFish)
  catchFish(d, x, y, m, byHand = false) {
    const st = this.fishState(d), c = centerOf(d);
    if (st.who) this.say(pick(SAYINGS.fishCatch), st.who); // 🎣 월척이다!
    st.kind = rollFish(Math.random(), { ...fishWhen(this.hourNow(), this.state?.weather === 'rain'), lake: isLakeOpen() && lakeDist(c.i - 0.5, c.j - 0.5) < 1 }); // 🏞️ 개척지 호수 위면 귀한 물고기 ×2 // 🐟 이번에 낚인 종류 (도감) — 그 그림으로 매달고 던짐 · 밤·아침·함박눈에만 나오는 것도
    Object.assign(st, { bite: null, caught: this.t, next: this.t + 14 + Math.random() * 16, tossed: !!st.held ? false : true, fishAt: null, hooked: !!st.held });
    const R = st.held ? FISHING.held : FISHING.rod;
    if (!st.held) (this.fishPops ||= []).push({ a: fishPt(x, y, m, [R[1][0], FISHING.waterY]), b: fishPt(x, y, m, FISHING.bucket), t0: this.t, m, kind: st.kind, thief: st.kind.steal ? this.fishThief(d) : null });
    this.fishCall = { id: (this.fishCall?.id || 0) + 1, i: c.i, j: c.j, t: this.t, uid: d.uid };
    if (byHand) this.onBubblePop?.();
  }
  // 🐈 구경하러 와 있던 고양이(낚시터 가운데서 3.2칸 안, 한가함) 중 하나가 가끔(40%) 날아가는 물고기를 가로챔
  fishThief(d) {
    const c = centerOf(d), cand = [...(this.pets?.values() || [])].filter((g) => PETS[g.kind]?.hunt && Math.hypot(g.i - c.i, g.j - c.j) < 3.2 && !g.tgt && !g.hunt && !g.roof && !g.fetch && !g.riding && !g.bathing && !g.inside && !g.stolen && !g.chase && !g.jump);
    if (!cand.length || Math.random() > 0.4) return null;
    const g = cand[Math.floor(Math.random() * cand.length)];
    Object.assign(g, { pose: 'sit', wait: 3, fishGo: null, react: null, watch: null }); // 물고 도망가면 구경은 끝
    if (Math.abs(iso.x(c.i, c.j) - iso.x(g.i, g.j)) > 0.5) g.dir = iso.x(c.i, c.j) > iso.x(g.i, g.j) ? 1 : -1; // 낚시터 쪽을 보고 노림
    return g;
  }
  // 고양이 입 자리 (화면) — 훔친 물고기를 무는 곳
  catMouth(g) { return { x: iso.x(g.i, g.j) + g.dir * 3.6, y: this.gy(g.i, g.j) - 3 }; }
  stepFish(draw) {
    if (!this.fishPops?.length) return;
    const T = 1.15;
    for (const p of this.fishPops) if (this.t - p.t0 >= T && !p.thief && p.kind) this.onFishCatch?.(p.kind.id, { x: p.b.x, y: p.b.y, who: p.who }); // 🐟 양동이에 쏙 → 도감 (구경 창 물고기는 kind 없음) · 새 종류면 그 자리에서 축하 (fishCelebrate)
    for (const p of this.fishPops) if (this.t - p.t0 >= T && p.thief) { p.thief.stolen = { t: this.t, art: this.fishArt(p.kind) }; if (p.who && !p.who.tgt) this.say(pick(SAYINGS.fishStolen), p.who); } // 🐈 덥석 — 물고 도망 · 일꾼: 야 이눔시키!
    this.fishPops = this.fishPops.filter((p) => this.t - p.t0 < T);
    for (const p of this.fishPops) {
      if (p.thief) p.b = this.catMouth(p.thief); // 가로채는 고양이 입으로 날아감
      const u = (this.t - p.t0) / T, x = p.a.x + (p.b.x - p.a.x) * u, y = p.a.y + (p.b.y - p.a.y) * u - 16 * 4 * u * (1 - u);
      const a = (u - 0.45) * 2.2 + Math.sin(this.t * 34) * 0.25 * (1 - u), sc = p.thief || u < 0.85 ? 1 : 1 - (u - 0.85) / 0.15 * 0.6, al = p.thief || u < 0.85 ? 1 : (1 - u) / 0.15; // 양동이로 쏙 (고양이에게 가면 그대로 물림)
      draw.push({ base: 1e9, f: () => {
        const ctx = this.ctx;
        if (u < 0.45 && !p.air) for (let k = 0; k < 6; k++) { // 물방울: 구멍에서 사방으로 튀었다 떨어짐
          const v = u / 0.45, dx = Math.cos(k * 1.05 + 0.3) * 3.2 * v, dy = -Math.abs(Math.sin(k * 1.05 + 0.3)) * 4.5 * v * (1 - v) * 2;
          ctx.fillStyle = `rgba(225,243,255,${1 - v})`; ctx.beginPath(); ctx.arc(p.a.x + dx, p.a.y + dy, 0.35, 0, Math.PI * 2); ctx.fill();
        }
        ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.scale(-p.m * sc, sc); ctx.rotate(-a); this.drawSprite(this.fishArt(p.kind), 0, 0); ctx.restore();
      } });
    }
  }
  // 🎣 그 낚시터(uid)에 지금 일꾼이 앉아 있거나 앉으러 가는 중인지 — 구경하는 고양이가 끝까지 지켜볼지
  fishingAt$(uid) { for (const f of this.crew?.values() || []) if (f.seat?.uid === uid || (f.seatGoal?.uid === uid && f.tgt)) return true; return false; }
  // 🎣 낚시터를 누르면: 이미 누가 앉아 있으면 '쉿' · 아니면 밖에 있는 일꾼 중 가장 가까운 한 명이 하던 일을 멈추고 걸어와 의자에 앉음
  callFisher(d) {
    const crew = [...(this.crew?.values() || [])];
    const sitter = crew.find((f) => f.seat?.uid === d.uid);
    if (sitter) { this.say(pick(SAYINGS.fishShh), sitter); return 'fishing'; }
    if (crew.some((f) => f.seatGoal?.uid === d.uid && f.tgt)) return 'coming'; // 벌써 오는 중
    const S = SEATS['ice-fishing'][0], to = { i: d.i + S.front[+!!d.flip], j: d.j + S.front[+!d.flip] };
    const f = this.workersOut().filter((w) => !w.fall).sort((a, b) => Math.hypot(a.i - to.i, a.j - to.j) - Math.hypot(b.i - to.i, b.j - to.j))[0];
    if (!f) return 'none';
    // 하던 일(밭일·쉬러 가던 길)을 멈추고 옴. 오는 길과 앉아 있는 동안(angler)은 새 밭일을 받지 않음 — 밭일 자체는 서버가 그대로 함
    f.seat = null; f.queue = []; f.path = []; f.tgt = null; f.wait = 8 + Math.random() * 6; f.seatGoal = { uid: d.uid, k: 0, i: to.i, j: to.j };
    f.angler = { uid: d.uid, until: this.t + 25 };
    this.walkTo(f, to);
    this.say(pick(SAYINGS.fishCalled), f);
    return 'called';
  }
  // 🍉 수박 미끄럼틀을 누르면: 누가 타고 있으면 신난 한마디 · 아니면 밖에 있는 일꾼 중 가장 가까운 한 명이 하던 일을 멈추고 와서 탐
  //   (오는 길과 타는 동안은 angler 로 밭일을 받지 않음 — 낚시터와 같은 표시. 앉으면 탈 바퀴 수만큼 늘림)
  callSlider(d) {
    const crew = [...(this.crew?.values() || [])];
    const rider = crew.find((f) => f.seat?.uid === d.uid);
    if (rider) { this.say(pick(SAYINGS.slideWhee), rider); return 'riding'; }
    if (crew.some((f) => f.seatGoal?.uid === d.uid && f.tgt)) return 'coming';
    const S = SEATS['watermelon-slide'][0], to = { i: d.i + S.front[+!!d.flip], j: d.j + S.front[+!d.flip] };
    const f = this.workersOut().filter((w) => !w.fall && !(w.angler && this.t < w.angler.until)).sort((a, b) => Math.hypot(a.i - to.i, a.j - to.j) - Math.hypot(b.i - to.i, b.j - to.j))[0];
    if (!f) return 'none';
    f.seat = null; f.queue = []; f.path = []; f.tgt = null; f.wait = 8; f.seatGoal = { uid: d.uid, k: 0, i: to.i, j: to.j };
    f.angler = { uid: d.uid, until: this.t + 25 };
    this.walkTo(f, to);
    this.say(pick(SAYINGS.slideCalled), f);
    return 'called';
  }
  // 🥕 당근 로켓 부르기: 근처 일꾼이 와서 밧줄을 당겨 뽑아 발사 · 'called'·'coming'(오는 중)·'busy'(발사 중)·'none'
  callRocket(d) { return this.callRide(d, this.rocketBusy(d), SAYINGS.rocketCalled); }
  // 🍓 근처 일꾼 셋까지 불러 계산대 앞에 나란히 (빈자리만) · 'called'·'coming'·'busy'·'none'
  callMilk(d) { return this.callGroup(d); }
  // 🍓🍇🍍 근처 일꾼을 빈자리 수만큼 불러 모음 (딸기우유 가판대 · 젤리 트램펄린 · 훌라 무대) · 'called'·'coming'·'busy'·'none'
  callGroup(d) {
    const crew = [...(this.crew?.values() || [])], S = SEATS[d.id];
    const said = { 'shaved-ice-stand': SAYINGS.iceCalled, 'strawberry-milk-stand': SAYINGS.milkCalled, 'grape-trampoline': SAYINGS.jellyCalled, 'pineapple-stage': SAYINGS.hulaCalled }[d.id];
    const used = new Set(crew.filter((f) => f.seat?.uid === d.uid || f.seatGoal?.uid === d.uid).map((f) => (f.seat || f.seatGoal).k));
    if (used.size >= S.length) return crew.some((f) => f.seatGoal?.uid === d.uid && f.tgt) ? 'coming' : 'busy';
    const pool = this.workersOut().filter((w) => !w.fall && !(w.angler && this.t < w.angler.until) && w.seat?.uid !== d.uid && w.seatGoal?.uid !== d.uid);
    let n = 0;
    for (let k = 0; k < S.length; k++) {
      if (used.has(k)) continue;
      const to = { i: d.i + S[k].front[+!!d.flip], j: d.j + S[k].front[+!d.flip] };
      pool.sort((a, b) => Math.hypot(a.i - to.i, a.j - to.j) - Math.hypot(b.i - to.i, b.j - to.j));
      const f = pool.shift();
      if (!f) break;
      f.seat = null; f.queue = []; f.path = []; f.tgt = null; f.wait = 8; f.seatGoal = { uid: d.uid, k, i: to.i, j: to.j };
      f.angler = { uid: d.uid, until: this.t + 25 };
      this.walkTo(f, to);
      if (!n++) this.say(pick(said), f);
    }
    return n ? 'called' : 'none';
  }
  // 🍓 꿀꺽: 손에 든 분홍 우유병이 입으로 올라가 기울어짐 (h: 마시기 시작한 지 초, x·y 일꾼 발, m 보는 쪽)
  drawMilkSip(x, y, h) {
    const c = this.ctx, u = Math.min(1, h / 0.45), back = Math.max(0, (h - 2.0) / 0.4), e = Math.max(0, u - back);
    const hx = x + 6.7 + (1.6 - 6.7) * e, hy = y - 3.8 + (-6.7 + 3.8) * e, a = -2.3 * e; // 오른손(LANTERN_HAND.down) → 입(발밑 5.5) 옆
    c.save(); c.translate(hx, hy); c.rotate(a);
    c.fillStyle = '#fff'; c.strokeStyle = '#7a4a52'; c.lineWidth = 0.35;
    c.beginPath(); c.roundRect(-1.2, -2.6, 2.4, 4.4, 0.7); c.fill(); c.stroke();
    c.fillStyle = '#f7a8c0'; c.beginPath(); c.roundRect(-1.0, -1.0 + Math.min(1.4, Math.max(0, h - 0.6) * 0.9), 2.0, 2.6 - Math.min(1.4, Math.max(0, h - 0.6) * 0.9), 0.5); c.fill(); // 줄어드는 우유
    c.fillStyle = '#e2566f'; c.fillRect(-0.9, -3.3, 1.8, 0.8); // 뚜껑
    c.restore();
  }
  // 🍧 빙수 한턱 한 사람의 지금 단계와 자리 (그림 px). 줄(queue) → 빈 계산대로(go) → 받기(get) → 먹을 자리로(carry) → 먹기(eat) → 머리 띵(freeze) → 일어남
  // 줄에선 앞사람이 계산대로 가면 한 칸씩 당김. 계산대는 한 칸에 한 사람 (run.at). 시간으로만 정해서 한 프레임에 여러 번 불러도 같음
  iceStep(f, d) {
    const I = f.ice, now = this.t, run = ((this.iceRun ||= {})[d.uid] ||= { at: [null, null, null] });
    const pos = () => { const u = Math.min(1, (now - I.m0) / I.mT); return [I.a[0] + (I.b[0] - I.a[0]) * u, I.a[1] + (I.b[1] - I.a[1]) * u, u >= 1]; };
    const moveTo = (b) => { if (I.b[0] === b[0] && I.b[1] === b[1]) return; const [x, y] = pos(); I.a = [x, y]; I.b = b; I.m0 = now; I.mT = Math.max(0.05, Math.hypot(b[0] - x, b[1] - y) / ICE_Q.speed); };
    const mine = (o) => o?.ice?.uid === d.uid && o.seat?.uid === d.uid && !o.tgt;
    run.at = run.at.map((key) => { const o = key && this.crew?.get(key); return mine(o) && (o.ice.ph === 'go' || o.ice.ph === 'get') ? key : null; }); // 자리를 비운 사람의 계산대는 풂
    const go = (t) => { I.ph = t; I.t0 = now; };
    if (I.ph === 'queue') {
      const line = [...this.crew.values()].filter((o) => mine(o) && o.ice.ph === 'queue').sort((x, y) => x.ice.at - y.ice.at || (x.key < y.key ? -1 : 1));
      const rank = line.indexOf(f);
      const free = I.k < 3 && run.at[I.k] == null ? I.k : run.at.findIndex((x) => x == null);
      if (free >= 0 && (rank === 0 || (I.k < 3 && free === I.k))) { run.at[free] = f.key; I.c = free; go('go'); moveTo(ICE_Q.counter[free]); }
      else moveTo(ICE_Q.line[Math.min(Math.max(0, rank), ICE_Q.line.length - 1)]); // 줄에서 내 차례 자리 (앞사람이 빠지면 한 칸씩 당김)
    }
    if (I.ph === 'go' && pos()[2]) go('get');
    if (I.ph === 'get' && now - I.t0 >= ICE_Q.get) { if (run.at[I.c] === f.key) run.at[I.c] = null; go('carry'); moveTo(ICE_Q.spots[I.k]); }
    if (I.ph === 'carry' && pos()[2]) go('eat');
    if (I.ph === 'eat' && now - I.t0 >= ICE_Q.eat) go('freeze');
    if (I.ph === 'freeze' && now - I.t0 >= ICE_Q.freeze) { // 다 먹음: 먹은 자리에서 일어나 돌아감
      I.ph = 'done'; f.wait = 0;
      const [fi, fj] = iceFront(ICE_Q.spots[I.k]); f.i = d.i + (d.flip ? fj : fi); f.j = d.j + (d.flip ? fi : fj);
    }
    const [x, y, there] = pos(), step = Math.floor(now * 7) & 1, h = now - I.t0;
    const walk = !there ? { mode: 'walk', dir: iceDir(I.b[0] - I.a[0], I.b[1] - I.a[1]), step, h: 0 } : null;
    const ride = I.ph === 'carry' ? { ...(walk || { mode: 'stand', dir: 'down', step, h: 0 }), bowl: true }
      : walk || (I.ph === 'eat' ? { mode: 'ice', dir: 'down', step, h } : I.ph === 'freeze' || I.ph === 'done' ? { mode: 'brainfreeze', dir: 'down', step, h }
        : { mode: 'stand', dir: I.ph === 'queue' ? 'up' : 'left', step, h, bowl: I.ph === 'get' && h > ICE_Q.get * 0.55 });
    return { x, y, ride };
  }
  // 🍧 사각사각: 손에 든 빙수 그릇 (산이 조금씩 줄고, 숟가락이 입으로 오르내림) — h: 먹기 시작한 지 초
  drawIceBowl(x, y, h) {
    const c = this.ctx, left = Math.max(0.25, 1 - h / 3.4), sp = Math.abs(Math.sin(h * 5.5));
    const bx = x + 0.2, by = y - 3.3; // 손 높이 배 앞 (입보다 2.2 아래)
    c.save(); c.lineWidth = 0.35; c.strokeStyle = '#5a6b80';
    c.fillStyle = '#f4f8ff'; c.beginPath(); c.ellipse(bx, by - 0.9, 2.6 * (0.6 + 0.4 * left), 2.6 * left, 0, Math.PI, 0); c.fill(); // 눈 산
    c.fillStyle = '#e04a62'; c.beginPath(); c.ellipse(bx - 0.6, by - 1.2 - 1.4 * left, 1.0 * left, 0.6 * left, 0, 0, Math.PI * 2); c.fill(); // 딸기 시럽
    c.fillStyle = '#8a4b38'; c.beginPath(); c.arc(bx + 0.9, by - 1.0 - 0.9 * left, 0.55 * left, 0, Math.PI * 2); c.fill(); // 팥
    c.fillStyle = '#bfe3f5'; c.beginPath(); c.moveTo(bx - 2.8, by - 0.9); c.lineTo(bx + 2.8, by - 0.9); c.lineTo(bx + 1.8, by + 1.1); c.lineTo(bx - 1.8, by + 1.1); c.closePath(); c.fill(); c.stroke(); // 그릇
    c.strokeStyle = '#b8bec6'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(bx + 1.4, by - 1.6); c.lineTo(bx + 0.8 - 0.4 * sp, by - 1.8 - 3.4 * sp); c.stroke(); // 숟가락
    c.restore();
  }
  // 🍓 분홍 우유 수염 (입 자리 · 옆모습이면 앞쪽으로)
  drawMilkMoustache(x, y, dir, a = 1) {
    if (dir === 'up') return;
    const c = this.ctx, mx = x + (dir === 'right' ? 3.7 : dir === 'left' ? -3.7 : 0), my = y - (dir === 'down' ? 5.9 : 6.4), w = dir === 'down' ? 1 : 0.7; // 입 자리: 블렌더 일꾼 얼굴(눈 밑)을 그 카메라로 찍은 곳
    c.save(); c.globalAlpha = a; c.fillStyle = '#f9b6c9'; c.strokeStyle = 'rgba(190,90,120,.7)'; c.lineWidth = 0.25;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(mx + s * 1.25 * w, my, 1.35 * w, 0.62, s * 0.25, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.restore();
  }
  targetBusy(d) { const r = this.targetRun?.[d.uid]; return !!r && this.t - r.t0 < TARGET.T.end; }
  callTarget(d) { return this.callRide(d, this.targetBusy(d), SAYINGS.targetCalled); } // 🍅 근처 일꾼이 와서 과녁을 세움
  // 🍅 과녁 맞히기 중이면 이번 던지기 {k 몇 번째, h 그 던지기에서 지난 초} (던지기 사이엔 null)
  targetShot(d) {
    const run = this.targetRun?.[d.uid];
    if (!run) return null;
    const T = TARGET.T, h = this.t - run.t0 - T.shots;
    if (h < 0 || h >= T.gap * 3) return null;
    return { k: Math.floor(h / T.gap), h: h % T.gap };
  }
  // 과녁: 나무 기둥에 빨강·하양 과녁판 (k 세워진 정도 0~1, hit 철퍽 붙은 토마토)
  drawTarget(x, y, k, hit) {
    if (k <= 0) return;
    const c = this.ctx, D = TARGET.disc;
    c.save(); c.translate(x, y); c.scale(1, k);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 0, 4, 1.4, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#4a2f18'; c.lineWidth = 0.4; c.fillStyle = '#a9773f';
    c.fillRect(-0.7, -D, 1.4, D); c.strokeRect(-0.7, -D, 1.4, D); // 기둥
    c.beginPath(); c.moveTo(-0.6, -2); c.lineTo(-3, 0.4); c.moveTo(0.6, -2); c.lineTo(3, 0.4); c.lineWidth = 0.8; c.strokeStyle = '#8a5d30'; c.stroke(); // 받침 다리
    for (const [r, col] of [[5.2, '#fff6ea'], [4.1, '#e0483c'], [2.9, '#fff6ea'], [1.7, '#e0483c']]) { c.fillStyle = col; c.beginPath(); c.ellipse(0, -D, r, r * 0.92, 0, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = '#4a2f18'; c.lineWidth = 0.4; c.beginPath(); c.ellipse(0, -D, 5.2, 5.2 * 0.92, 0, 0, Math.PI * 2); c.stroke();
    c.restore();
    if (hit) this.drawSplat(x, y - D * k + 0.6, 0.3);
  }
  targetFx(d, x, y, base, draw) {
    const run = this.targetRun?.[d.uid];
    if (!run) return;
    const T = TARGET.T, h = this.t - run.t0, m = d.flip ? -1 : 1;
    if (h >= T.end) return;
    const bx = x + TARGET.board[0] * m, by = y + TARGET.board[1], k = h < T.up[0] ? 0 : h < T.up[1] ? (h - T.up[0]) / (T.up[1] - T.up[0]) : h < T.down[0] ? 1 : Math.max(0, 1 - (h - T.down[0]) / (T.down[1] - T.down[0]));
    const hitAt = T.shots + T.gap * 2 + 0.09 + 1.1, hit = h >= hitAt;
    draw.push({ base: by, f: () => this.drawTarget(bx, by, k, hit && k > 0.5) });
    const f = [...(this.crew?.values() || [])].find((w) => w.seat?.uid === d.uid);
    for (const [k2, at] of [[0, T.shots + 0.09 + 1.1], [1, T.shots + T.gap + 0.09 + 1.1]]) if (h >= at && !run[`m${k2}`]) { run[`m${k2}`] = true; if (f) this.say(pick(SAYINGS.targetMiss), f); }
    if (hit && !run.hit) { run.hit = true; if (f) this.say(pick(SAYINGS.targetHit), f); for (let q = 0; q < 3; q++) this.popCorn(bx + (q - 1) * 4, by - TARGET.disc - 4, 'heart'); }
  }
  callUfo(d) { return this.callRide(d, this.ufoBusy(d), SAYINGS.ufoCalled); } // 🫐 근처 일꾼이 와서 빛줄기 타고 한 바퀴
  ufoBusy(d) { const r = this.ufoRun?.[d.uid]; return !!r && this.t - r.t0 < UFO_RIDE.T.land; }
  // 🫐 태우기 중 우주선 자리: dx 옆으로 · gy 땅 위 자리(일꾼 쪽으로 미끄러진 만큼) · up 떠 있는 높이 · a 기울기 (화면 px)
  ufoPose(h, m) {
    const U = UFO_RIDE, T = U.T, sm = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }, wob = Math.sin(this.t * 3) * 0.8;
    if (h < T.rise) return { dx: 0, gy: 0, up: U.L * sm(h / T.rise), a: 0 };
    if (h < T.glide) return { dx: 0, gy: U.hover * sm((h - T.rise) / (T.glide - T.rise)), up: U.L + wob, a: 0.05 * Math.sin(Math.PI * (h - T.rise) / (T.glide - T.rise)) };
    if (h < T.beamOff) return { dx: 0, gy: U.hover, up: U.L + wob, a: 0 };
    if (h < T.loop) { // 농장 위를 크게 한 바퀴 (높이 올라 오른쪽으로 → 뒤로 → 왼쪽 → 제자리), 도는 쪽으로 살짝 기울임
      const u = sm((h - T.beamOff) / (T.loop - T.beamOff)), w = u * Math.PI * 2;
      return { dx: 150 * Math.sin(w) * m, gy: U.hover - 55 * (1 - Math.cos(w)) / 2, up: U.L + 40 * Math.sin(u * Math.PI) + wob, a: 0.14 * Math.cos(w) * m };
    }
    if (h < T.beamOff2) return { dx: 0, gy: U.hover, up: U.L + wob, a: 0 };
    if (h < T.back) return { dx: 0, gy: U.hover * (1 - sm((h - T.beamOff2) / (T.back - T.beamOff2))), up: U.L + wob, a: 0 };
    return { dx: 0, gy: 0, up: U.L * (1 - sm((h - T.back) / (T.land - T.back))), a: 0 };
  }
  ufoFx(d, x, y, base, draw) {
    const run = this.ufoRun?.[d.uid];
    if (!run) return;
    const U = UFO_RIDE, T = U.T, h = this.t - run.t0, m = d.flip ? -1 : 1;
    const f = [...(this.crew?.values() || [])].find((w) => w.seat?.uid === d.uid);
    if (h >= T.down && !run.said) { run.said = true; if (f) this.say(pick(SAYINGS.ufoBack), f); }
    if (h < T.land) {
      const it = draw.at(-1), f0 = it.f, P = this.ufoPose(h, m), sx = x + P.dx, sy = y + P.gy - P.up;
      const sp = this.sp['blueberry-ufo'], piv = sp ? sp.h * 0.4 : 0;
      it.base = h > T.rise && h < T.back ? 1e9 : it.base; // 떠서 움직이는 동안은 모든 것 위
      it.f = () => { const c = this.ctx; c.save(); c.translate(sx, sy - piv); c.rotate(P.a); c.translate(-x, -y + piv); f0(); c.restore(); };
      const gx = x + P.dx, gy = y + P.gy, k = Math.max(0.25, 1 - P.up / 110); // 땅 그림자: 높이 뜰수록 작고 옅게
      draw.push({ base: -1e6 + gy, f: () => this.drawGroundShadow(gx, gy, 2, 0.3 * k) });
      const beam = h >= T.glide && h < T.beamOff ? Math.min(1, (h - T.glide) / 0.4, (T.beamOff - h) / 0.4) : h >= T.loop && h < T.beamOff2 ? Math.min(1, (h - T.loop) / 0.4, (T.beamOff2 - h) / 0.4) : 0;
      if (beam > 0) draw.push({ base: 1e9 - 1, f: () => this.drawUfoBeam(sx, sy + U.belly, gx, gy, beam) });
      const lift = h >= T.beamOn && h < T.up ? (h - T.beamOn) / (T.up - T.beamOn) : h >= T.beam2 && h < T.down ? 1 - (h - T.beam2) / (T.down - T.beam2) : null;
      if (lift != null) { // 빙글빙글 돌며 빨려 올라가거나 내려옴 (배 밑에 가까울수록 작게)
        const e = lift * lift * (3 - 2 * lift), wy = gy + (sy + U.belly + 4 - gy) * e, dir = ['down', 'right', 'up', 'left'][Math.floor(h / 0.13) % 4], nm = `${run.who}-${dir}-0${run.hat ? `~${run.hat}` : ''}`, sc = 1 - 0.35 * e;
        draw.push({ base: 1e9 - 0.5, f: () => { const c = this.ctx; c.save(); c.translate(gx, wy); c.scale(sc, sc); this.drawSprite(nm, 0, 0); c.restore(); } });
      }
    }
    if (h >= T.down && h < T.down + 3.4 && f) { const sp = this.seatPose(f); if (sp) draw.push({ base: 1e9 - 2, f: () => this.drawDizzy(sp.x, sp.y - 21, h - T.down) }); } // 어질어질: 머리 위로 별이 뱅뱅
  }
  drawUfoBeam(tx, ty, bx, by, k) {
    const c = this.ctx, fl = 0.85 + 0.15 * Math.sin(this.t * 22);
    c.save();
    const g = c.createLinearGradient(0, ty, 0, by);
    g.addColorStop(0, `rgba(215,190,255,${0.9 * k * fl})`); g.addColorStop(1, `rgba(180,235,255,${0.55 * k * fl})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(tx - 5, ty); c.lineTo(tx + 5, ty); c.lineTo(bx + 14, by); c.lineTo(bx - 14, by); c.closePath(); c.fill();
    c.fillStyle = `rgba(200,235,255,${0.45 * k})`; c.beginPath(); c.ellipse(bx, by, 15, 5.5, 0, 0, Math.PI * 2); c.fill(); // 땅에 닿은 빛 동그라미
    for (let q = 0; q < 6; q++) { const u = (this.t * 0.9 + q / 6) % 1, px = bx + Math.sin(q * 2.7 + this.t * 2) * (9 - 6 * u), py = by - (by - ty) * u; c.fillStyle = `rgba(255,255,255,${0.8 * k * (1 - u)})`; c.beginPath(); c.arc(px, py, 0.7, 0, Math.PI * 2); c.fill(); } // 빛 알갱이가 위로
    c.restore();
  }
  drawDizzy(x, y, h) {
    const c = this.ctx, a = Math.min(1, (3.4 - h) / 0.5);
    c.save(); c.globalAlpha = a; c.fillStyle = '#ffe066'; c.strokeStyle = 'rgba(150,110,20,.8)'; c.lineWidth = 0.3;
    for (let q = 0; q < 3; q++) { const w = this.t * 5 + q * (Math.PI * 2 / 3), px = x + Math.cos(w) * 6, py = y + Math.sin(w) * 2, r = 1.3;
      c.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, aa = -Math.PI / 2 + k * Math.PI / 5; c.lineTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr); } c.closePath(); c.fill(); c.stroke(); }
    c.restore();
  }
  callPopcorn(d) { return this.callRide(d, this.popBusy(d), SAYINGS.popCalled); } // 🍿 근처 일꾼이 와서 한 솥 튀김
  popBusy(d) { const r = this.popRun?.[d.uid]; return !!r && this.t - r.t0 < POPCORN.T.end; }
  // 🍿 한 솥: 손잡이를 돌릴수록 톡톡이 잦아지다 펑! → 수레 둘레 땅에 와르르 (동물들이 주워 먹으러 옴 — popFeast)
  popcornFx(d, x, y, base, draw) {
    const run = this.popRun?.[d.uid];
    if (!run) return;
    const T = POPCORN.T, h = this.t - run.t0, m = d.flip ? -1 : 1, K = 26 / 280, pot = { x: x + m * (POPCORN.pot[0] - 140) * K, y: y + (POPCORN.pot[1] - 348) * K };
    if (h >= T.crank && h < T.boom) { // 점점 빨리 톡톡 · 펑 직전엔 수레가 들썩
      const u = (h - T.crank) / (T.boom - T.crank), gap = 0.5 - 0.44 * u;
      if (this.t >= (run.next || 0)) { this.popCorn(pot.x + (Math.random() - 0.5) * 9, pot.y); run.next = this.t + gap * (0.6 + Math.random() * 0.8); }
      if (u > 0.7) { const it = draw.at(-1), f0 = it.f, j = Math.sin(this.t * 40) * 0.5 * (u - 0.7) / 0.3, k = Math.abs(Math.sin(this.t * 23)) * 0.6 * (u - 0.7) / 0.3; it.f = () => { this.ctx.save(); this.ctx.translate(j, -k); f0(); this.ctx.restore(); }; }
    }
    if (h >= T.boom && !run.boom) { // 펑! 수레 둘레 땅으로 와르르
      run.boom = true;
      const c = centerOf(d), list = (this.popPiles ||= []), f = [...(this.crew?.values() || [])].find((w) => w.seat?.uid === d.uid);
      for (let k = 0; k < POPCORN.n; k++) {
        const a = Math.random() * Math.PI * 2, r = 0.7 + Math.sqrt(Math.random()) * (POPCORN.R - 0.4), i = c.i + Math.cos(a) * r, j = c.j + Math.sin(a) * r;
        list.push({ x0: pot.x + (Math.random() - 0.5) * 8, y0: pot.y - 2, x1: iso.x(i, j), y1: iso.y(i, j) - 0.6, up: 10 + Math.random() * 14, t0: this.t + k * 0.012, T: 0.55 + Math.random() * 0.4, end: this.t + POPCORN.feast + Math.random() * 3 });
      }
      for (let k = 0; k < 10; k++) this.popCorn(pot.x + (Math.random() - 0.5) * 10, pot.y - 2);
      this.popFeast = { id: (this.popFeast?.id || 0) + 1, i: c.i, j: c.j, uid: d.uid, t: this.t };
      if (f) this.say(pick(SAYINGS.popBoom), f);
    }
    if (h >= T.boom + 2.2 && !run.yum) { run.yum = true; const f = [...(this.crew?.values() || [])].find((w) => w.seat?.uid === d.uid); if (f) this.say(pick(SAYINGS.popYum), f); }
  }
  // 와르르 쏟아져 땅에 흩어진 팝콘: 날아가 떨어진 뒤 땅에 남았다가 하나씩 사라짐 (먹힌 것처럼)
  stepPopPiles(draw) {
    if (!this.popPiles?.length) return;
    this.popPiles = this.popPiles.filter((q) => this.t < q.end);
    for (const q of this.popPiles) {
      const u = (this.t - q.t0) / q.T;
      if (u < 0) continue;
      if (u < 1) { const px = q.x0 + (q.x1 - q.x0) * u, py = q.y0 + (q.y1 - q.y0) * u - q.up * 4 * u * (1 - u); draw.push({ base: 1e9, f: () => this.drawKernel(px, py, 1) }); }
      else { const a = Math.min(1, (q.end - this.t) / 0.6); draw.push({ base: -1e6 + q.y1, f: () => this.drawKernel(q.x1, q.y1, a) }); }
    }
  }
  // 🐾 동물: 팝콘이 쏟아지면 가까이 있던 녀석이 달려와 먹음 (goFish 처럼 둘레 빈칸으로) · 밤에 자던 녀석도 냄새에 깨서 비몽사몽 걸어옴
  startFeast(g, F, clear, pass, free) {
    g.feastSeen = F.id;
    if (Math.hypot(F.i - g.i, F.j - g.j) > 10) return false;
    const a0 = Math.atan2(g.j - F.j, g.i - F.i);
    let to = null;
    for (const r of [1.0, 1.4, 1.8]) for (let k = 0; k < 12 && !to; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6), p = { i: F.i + Math.cos(a) * r, j: F.j + Math.sin(a) * r };
      if (free(p.i, p.j)) to = p;
    }
    if (!to) return false;
    const path = clear(g, to.i, to.j) ? null : this.tilePath(g, to, pass), tgt = path ? Scene.leg(path) : clear(g, to.i, to.j) ? to : null;
    if (!tgt) return false;
    g.feast = { i: F.i, j: F.j, leg: tgt, eat: null, len: 4 + Math.random() * 3, next: 0 };
    g.hunt = null; g.chase = null; g.fishGo = null; g.watch = null; g.wait = 0;
    return true;
  }
  // 🍿 먹는 동물 바로 앞(화면 px r 안)의 땅에 떨어진 팝콘 한 알을 먹어 치움 (금방 사라짐) · 먹었으면 true
  nibblePop(x, y, r = 11) {
    let best = null, bd = r;
    for (const q of this.popPiles || []) { if (this.t < q.t0 + q.T || q.eaten) continue; const dd = Math.hypot(q.x1 - x, (q.y1 - y) * 1.6); if (dd < bd) { bd = dd; best = q; } }
    if (!best) return false;
    best.eaten = true; best.end = Math.min(best.end, this.t + 0.25);
    return true;
  }
  // 🎃 아직 파티룩이 아닌 손님을 먼저, 손님이 없으면 일꾼을 불러 갈아입힘 · 'called'·'coming'·'busy'·'none'·'dressed'(모두 이미 파티룩)
  callCarriage(d) {
    const crew = [...(this.crew?.values() || [])];
    if (this.carriageBusy(d) || crew.some((f) => f.seat?.uid === d.uid)) return 'busy';
    if (crew.some((f) => f.seatGoal?.uid === d.uid && f.tgt)) return 'coming';
    const ok = (w) => !w.fall && !w.goingHome && !(w.angler && this.t < w.angler.until);
    const guests = crew.filter((w) => w.guest && ok(w)), pool = guests.length ? guests : this.workersOut().filter(ok);
    if (!pool.length) return 'none';
    const fresh = pool.filter((w) => !(w.party && this.t < w.party.until));
    if (!fresh.length) return 'dressed';
    return this.callRide(d, false, SAYINGS.carriageCalled, fresh);
  }
  // 불러야 가는 탈것(로켓·마차): 근처 일꾼 한 명을 그 앞 칸으로 · 'called'·'coming'·'busy'·'none'
  callRide(d, busy, lines, pool = null) {
    const crew = [...(this.crew?.values() || [])];
    if (busy || crew.some((f) => f.seat?.uid === d.uid)) return 'busy';
    if (crew.some((f) => f.seatGoal?.uid === d.uid && f.tgt)) return 'coming';
    const S = SEATS[d.id][0], to = S.front ? { i: d.i + S.front[+!!d.flip], j: d.j + S.front[+!d.flip] } : seatFront(d);
    const f = (pool || this.workersOut().filter((w) => !w.fall && !(w.angler && this.t < w.angler.until))).sort((a, b) => Math.hypot(a.i - to.i, a.j - to.j) - Math.hypot(b.i - to.i, b.j - to.j))[0];
    if (!f) return 'none';
    f.seat = null; f.queue = []; f.path = []; f.tgt = null; f.wait = 8; f.seatGoal = { uid: d.uid, k: 0, i: to.i, j: to.j };
    f.angler = { uid: d.uid, until: this.t + 25 };
    this.walkTo(f, to);
    this.say(pick(lines), f);
    return 'called';
  }
  // 🎃 쉬다가 혼자 마차에 갈 만한지: 아직 파티룩이 아니고, 일꾼이면 구경 온 손님이 없을 때만 (손님 먼저)
  wantsParty(w) {
    if (!w || (w.party && this.t < w.party.until)) return false;
    return w.guest || ![...this.crew.values()].some((g) => g.guest && !g.goingHome);
  }
  carriageBusy(d) { const r = this.carriageRun?.[d.uid]; return !!r && this.t - r.t0 < CARRIAGE.T.settle; }
  // 🎃 갈아입는 동안 마차의 흔들림: dy 논리 px, a 기울기, k 보이는 정도(늘 1), sq 펑 할 때 옆으로 퍼지는 정도
  carriagePose(d) {
    const run = this.carriageRun?.[d.uid], T = CARRIAGE.T, h = run ? this.t - run.t0 : -1;
    if (h < 0 || h >= T.settle) return { dx: 0, dy: 0, a: 0, k: 1 };
    if (h < T.shake) { const q = Math.max(0, 1 - Math.abs(h - T.board) / 0.25); return { dx: 0, dy: q * 0.8, a: Math.sin(this.t * 17) * 0.025 * q, k: 1 }; } // 올라탈 때 출렁
    if (h < T.poof) { // 점점 세게 들썩들썩 (안에서 옷 갈아입는 중)
      const u = (h - T.shake) / (T.poof - T.shake), hop = Math.max(0, Math.sin(h * 11)) ** 3;
      return { dx: 0, dy: -hop * (0.6 + 1.8 * u), a: Math.sin(h * 13) * (0.02 + 0.05 * u), k: 1 };
    }
    const q = 1 - (h - T.poof) / (T.settle - T.poof), p = h - T.poof; // 펑 → 덜컹덜컹 멈춤
    return { dx: 0, dy: 0, a: Math.sin(q * Math.PI * 4) * 0.04 * q, k: 1, sq: p < 0.25 ? Math.sin((p / 0.25) * Math.PI) : 0 };
  }
  carriageFx(d, x, y, base, draw) {
    const run = this.carriageRun?.[d.uid];
    if (!run) return;
    const T = CARRIAGE.T, h = this.t - run.t0, f = [...(this.crew?.values() || [])].find((w) => w.seat?.uid === d.uid);
    if (h >= T.out - 0.05 && !run.dressed) { run.dressed = true; if (f) f.party = { until: f.guest ? Infinity : this.t + PARTY_WORKER }; } // 내리기 직전에 갈아입음
    if (h >= T.settle) { if (!run.said) { run.said = true; if (f) this.say(pick(SAYINGS.carriageDressed), f); } return; }
    const it = draw.at(-1), f0 = it.f, P = this.carriagePose(d), m = d.flip ? -1 : 1;
    if (P.dy || P.a || P.sq) {
      const sp = this.sp['pumpkin-carriage'], piv = sp ? sp.h * 0.15 : 0, sq = P.sq || 0; // 바퀴 밑을 축으로 흔들림 · 펑 하면 잠깐 옆으로 퍼짐
      it.f = () => { const c = this.ctx; c.save(); c.translate(x, y + P.dy - piv); c.rotate(P.a * m); c.scale(1 + 0.08 * sq, 1 - 0.07 * sq); c.translate(-x, -y + piv); f0(); c.restore(); };
    }
    const glow = h < T.shake ? 0 : h < T.poof ? (h - T.shake) / (T.poof - T.shake) : Math.max(0, 1 - (h - T.poof) / 1.2);
    if (glow > 0) draw.push({ base: it.base + 0.01, f: () => this.drawCarriageSparkle(x, y - 22, glow, run.t0) });
    if (h >= T.poof && h < T.poof + 1.4) draw.push({ base: it.base + 0.012, f: () => this.drawPartyPoof(x, y - 18, (h - T.poof) / 1.4, run.t0) });
  }
  // 🎃 펑! 분홍·금빛 연기 뭉게가 퍼지며 옅어짐 (k 0~1)
  drawPartyPoof(x, y, k, seed) {
    const c = this.ctx, e = 1 - (1 - k) ** 3; c.save();
    for (let q = 0; q < 14; q++) {
      const ang = (q / 14) * Math.PI * 2 + hash(seed | 0, q, 81), R = (6 + hash(seed | 0, q, 82) * 14) * e, r = (5 + hash(seed | 0, q, 83) * 5) * (0.6 + 0.7 * e);
      const px = x + Math.cos(ang) * R, py = y + Math.sin(ang) * R * 0.55 - e * 4, col = q % 3 === 0 ? '255,226,160' : q % 3 === 1 ? '255,196,222' : '255,246,250';
      const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${col},${0.8 * (1 - k)})`); g.addColorStop(0.6, `rgba(${col},${0.45 * (1 - k)})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  // 🎃 파티룩 그림 이름: 입고 있으면 그 그림의 파티룩 판(모자 색과 상관없이 실크햇), 아직 만드는 중이거나 안 입었으면 그대로
  // 🍍 훌라 추는 동안: 겨울이면 목도리를 벗고 털모자만 (꽃목걸이를 목에 걸게). 처음 한 번 그림을 만들고, 만들어지는 동안은 원래 그림
  hulaName(f, name) {
    if (this.season !== 'winter' || name.includes('~party')) return name;
    const [base, hat] = name.split('~'), key = `${base}~hula${hat ? `~${hat}` : ''}`, imgs = (this.hulaImgs ||= {});
    if (!(key in imgs)) {
      if (!isWorkerSprite(base)) return name;
      imgs[key] = 'loading'; // 🍍 겨울 훌라: 목도리 없이 털모자만 쓴 판
      Promise.all([loadImage(`${WORKER_DIR}/${base}.beanie.webp`), loadImage(`${WORKER_DIR}/${base}.beanie.hat.webp`)])
        .then(([b, h]) => { imgs[key] = hat ? tintHat(b, h, HAT_SRC, HATS[+hat]) : b; }, () => { imgs[key] = null; });
      return name;
    }
    if (!imgs[key] || imgs[key] === 'loading') return name;
    if (!this.sp[key] && this.sp[base]) { const e = this.sp[base], c = document.createElement('canvas'); c.width = e.c.width; c.height = e.c.height; const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(imgs[key], 0, 0, c.width, c.height); this.sp[key] = { ...e, c }; }
    return this.sp[key] ? key : name;
  }
  partyName(f, name) {
    if (!(f?.party && this.t < f.party.until)) return name;
    const base = name.split('~')[0], key = `${base}~party`, imgs = (this.partyImgs ||= {});
    if (!(key in imgs)) {
      if (!isWorkerSprite(base)) return name;
      imgs[key] = 'loading'; // 🎃 실크햇 + 나비넥타이 판 (모자 색과 상관없이 한 벌)
      loadImage(`${WORKER_DIR}/${base}.party.webp`).then((img) => { imgs[key] = img; }, () => { imgs[key] = null; });
      return name;
    }
    if (!imgs[key] || imgs[key] === 'loading') return name;
    if (!this.sp[key] && this.sp[base]) { // 확대·축소로 다시 래스터화하면 this.sp 가 새로 생기므로 그때마다 같은 크기로 다시 그려 둠
      const e = this.sp[base], c = document.createElement('canvas');
      c.width = e.c.width; c.height = e.c.height;
      const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(imgs[key], 0, 0, c.width, c.height);
      this.sp[key] = { ...e, c };
    }
    return this.sp[key] ? key : name;
  }
  // 🎃 파티룩 발밑 반짝이: 걷는 동안 작은 별이 잠깐씩 반짝
  drawPartyTwinkle(x, y, seed) {
    const c = this.ctx; c.save();
    for (let q = 0; q < 3; q++) {
      const v = this.t * 1.4 + q / 3 + seed, u = v % 1, n = Math.floor(v), px = x + (hash(n, q, 91) - 0.5) * 9, py = y - 1 - hash(n, q, 92) * 4 - u * 3, r = 1.1 * Math.sin(u * Math.PI);
      c.globalAlpha = Math.sin(u * Math.PI); c.fillStyle = q === 1 ? '#ffd36b' : '#fff4b8';
      c.beginPath(); c.moveTo(px, py - r * 2); c.quadraticCurveTo(px, py, px + r * 2, py); c.quadraticCurveTo(px, py, px, py + r * 2); c.quadraticCurveTo(px, py, px - r * 2, py); c.quadraticCurveTo(px, py, px, py - r * 2); c.fill();
    }
    c.restore();
  }
  drawCarriageSparkle(x, y, k, seed) { // 동화 같은 반짝이: 마차 둘레를 돌며 깜빡이는 별
    const c = this.ctx; c.save();
    for (let q = 0; q < 12; q++) {
      const ang = q * 2.4 + this.t * 1.3 + seed, R = 14 + hash(seed | 0, q, 71) * 18, px = x + Math.cos(ang) * R, py = y + Math.sin(ang) * R * 0.6 - hash(seed | 0, q, 72) * 8;
      const tw = 0.5 + 0.5 * Math.sin(this.t * 9 + q * 1.7), r = (0.8 + hash(seed | 0, q, 73) * 1.4) * (0.6 + tw * 0.6);
      c.globalAlpha = k * (0.4 + 0.6 * tw); c.fillStyle = q % 3 ? '#fff4b8' : '#ffd36b';
      c.beginPath(); c.moveTo(px, py - r * 2); c.quadraticCurveTo(px, py, px + r * 2, py); c.quadraticCurveTo(px, py, px, py + r * 2); c.quadraticCurveTo(px, py, px - r * 2, py); c.quadraticCurveTo(px, py, px, py - r * 2); c.fill();
    }
    c.restore();
  }
  rocketBusy(d) { const r = this.rocketRun?.[d.uid]; return !!r && this.t - r.t0 < ROCKET.T.end; }
  // 🥕 발사 중 로켓의 자리: dx·dy 논리 px, a 돌린 각(라디안, 그림 그대로일 때) · pv 도는 축(그림 px) · null = 하늘 밖
  rocketPose(h) {
    const T = ROCKET.T, cl = (q) => Math.max(0, Math.min(1, q)), sm = (q) => q * q * (3 - 2 * q);
    if (h < T.pop) { // 영차영차: 힘줄 때마다 들썩, 뽑히기 직전엔 부르르
      const fr = Math.floor((h - T.grab) / 0.38) % 2, late = cl((h - (T.pop - 0.9)) / 0.9);
      return { dx: 0, dy: -(fr * 0.7 + late * (1.2 + Math.abs(Math.sin(h * 38)) * 0.9)), a: -(fr * 0.035 + late * 0.05 * Math.sin(h * 31)), pv: ROCKET.soil, fr, rope: true };
    }
    if (h < T.up) { const q = cl((h - T.pop) / (T.up - T.pop)), e = 1 - (1 - q) ** 2; return { dx: 8 * e, dy: -30 * e, a: Math.PI * sm(q), pv: ROCKET.mid, air: true }; } // 쑥 뽑혀 당긴 쪽(오른쪽)으로 튀어 오르며 뒤집힘 (뾰족한 끝이 위로)
    if (h < T.gone) { const q = (h - T.up) / (T.gone - T.up); return { dx: 8 + 100 * q * q, dy: -30 - 340 * q * q, a: Math.PI, pv: ROCKET.mid, air: true, thrust: q }; } // 이파리에서 김을 뿜으며 하늘로
    if (h < T.back) return null;
    if (h < T.land) { const q = (h - T.back) / (T.land - T.back), r = 1 - q * q; return { dx: 110 * r, dy: -330 * r, a: 0, pv: ROCKET.soil, air: r > 0.06, fall: q }; } // 뾰족한 끝부터 휘익 떨어짐
    const q = cl((h - T.land) / (T.end - T.land));
    return { dx: 0, dy: 1.4 * Math.sin(Math.PI * q) * (1 - q), a: 0.07 * Math.sin(q * Math.PI * 4) * (1 - q), pv: ROCKET.soil }; // 푹 꽂혀 부르르
  }
  // 로켓 그림 px 한 점이 지금 화면 어디인지 (위 자리대로 옮기고 돌린 뒤)
  rocketPt(x, y, m, P, [px, py]) {
    const K = ROCKET.w / ROCKET.W, vx = (P.pv[0] - ROCKET.ax) * K * m, vy = (P.pv[1] - ROCKET.ay) * K, a = P.a * m;
    const ux = (px - ROCKET.ax) * K * m - vx, uy = (py - ROCKET.ay) * K - vy;
    return { x: x + P.dx * m + vx + ux * Math.cos(a) - uy * Math.sin(a), y: y + P.dy + vy + ux * Math.sin(a) + uy * Math.cos(a) };
  }
  rocketFx(d, x, y, base, draw) {
    const run = this.rocketRun?.[d.uid], h = run ? this.t - run.t0 : -1, T = ROCKET.T;
    if (h < T.grab || h >= T.end) return;
    const it = draw.at(-1), m = d.flip ? -1 : 1, K = ROCKET.w / ROCKET.W, P = this.rocketPose(h);
    if (this.sp['carrot-rocket-mound']) it.f = () => this.poked(d, x, y, () => this.drawSprite('carrot-rocket-mound', x, y, d.flip)); // 평소 그림 대신 구멍 난 흙더미
    const rider = [...(this.crew?.values() || [])].find((f) => f.seat?.uid === d.uid);
    if (P) {
      const body = () => { const c = this.ctx, vx = (P.pv[0] - ROCKET.ax) * K * m, vy = (P.pv[1] - ROCKET.ay) * K; c.save(); c.translate(x + P.dx * m + vx, y + P.dy + vy); c.rotate(P.a * m); this.drawSprite('carrot-rocket-body', -vx, -vy, d.flip); c.restore(); };
      draw.push({ base: P.air ? 1e9 : base + 0.01, f: body });
      if (!P.air && this.sp['carrot-rocket-front']) draw.push({ base: base + 0.011, f: () => this.drawSprite('carrot-rocket-front', x, y, d.flip) }); // 땅에 박혀 있는 동안: 앞쪽 흙이 끝을 덮음
      const fade = (h - (T.end - 0.5)) / 0.5; // 끝 무렵엔 평소 그림이 천천히 겹쳐 와서 (땅에 감긴 밧줄 등) 툭 바뀌지 않게
      if (fade > 0) draw.push({ base: base + 0.012, f: () => { this.ctx.save(); this.ctx.globalAlpha = Math.min(1, fade); this.drawSprite('carrot-rocket', x, y, d.flip); this.ctx.restore(); } });
      if (P.rope && rider) { // 매듭에서 일꾼 주먹까지 밧줄: 힘줄 때(영차 2)는 팽팽, 아니면 살짝 처짐
        const sp = this.seatPose(rider);
        if (sp?.ride?.mode === 'pull') {
          const k = ROCKET.hand[P.fr], hx = sp.x + k[0] * ((sp.ride.dir === 'left') !== (sp.m < 0) ? -1 : 1), hy = sp.y + k[1], kn = this.rocketPt(x, y, m, P, ROCKET.knot);
          draw.push({ base: Math.max(sp.base, base) + 0.003, f: () => this.drawRope(hx, hy, kn.x, kn.y, P.fr ? 0 : 2.2) });
        }
      }
      if (P.thrust != null || (P.air && h < T.up)) { // 하늘로: 이파리 쪽에서 김이 꼬리처럼
        const trail = [];
        for (let k = 0; k < 8; k++) { const hh = h - k * 0.05; if (hh < T.pop) break; const Q = this.rocketPose(hh); if (Q) trail.push({ ...this.rocketPt(x, y, m, Q, ROCKET.leaf), k }); }
        draw.push({ base: 1e9 - 1, f: () => this.drawTrail(trail) });
      }
      if (P.fall != null) { const lf = this.rocketPt(x, y, m, P, ROCKET.leaf); draw.push({ base: 1e9 - 1, f: () => this.drawSpeedLines(lf.x, lf.y, m) }); } // 휘익
    }
    const hole = this.rocketPt(x, y, m, { dx: 0, dy: 0, a: 0, pv: ROCKET.soil }, ROCKET.hole);
    for (const [t0, seed] of [[T.pop, 1], [T.land, 2]]) if (h >= t0 && h < t0 + 1) draw.push({ base: base + 0.005, f: () => this.drawSoilBurst(hole.x, hole.y, h - t0, d.uid * 7 + seed + Math.floor(run.t0)) });
    if (rider) { // 한마디: 뽑히는 순간 · 돌아와 꽂힐 때
      if (h >= T.pop && !run.popSaid) { run.popSaid = true; this.say(pick(SAYINGS.rocketPop), rider); }
      if (h >= T.land && !run.landSaid) { run.landSaid = true; this.say(pick(SAYINGS.rocketBack), rider); }
    }
  }
  // 밧줄: 두 점 사이를 sag 만큼 처지게 (진한 테두리 + 밝은 속)
  drawRope(ax, ay, bx, by, sag) {
    const c = this.ctx, mx = (ax + bx) / 2, my = (ay + by) / 2 + sag;
    c.save(); c.lineCap = 'round';
    for (const [w, col] of [[1.5, '#5a3d1e'], [0.8, '#c9a066']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(mx, my, bx, by); c.stroke(); }
    c.restore();
  }
  // 김 꼬리: 가까운 것(k 작음)이 작고 진함, 먼 것이 크고 옅음
  drawTrail(pts) {
    const c = this.ctx; c.save();
    for (const p of [...pts].reverse()) { const a = 0.85 * (1 - p.k / 8), r = 1.6 + p.k * 0.75; c.fillStyle = `rgba(250,252,255,${a})`; c.strokeStyle = `rgba(120,135,160,${0.45 * a})`; c.lineWidth = 0.4; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.restore();
  }
  // 휘익: 떨어지는 로켓 뒤(오른쪽 위)로 짧은 바람 줄 셋
  drawSpeedLines(x, y, m) {
    const c = this.ctx; c.save(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineCap = 'round'; c.lineWidth = 0.9;
    for (const [o, L] of [[-3, 9], [0, 13], [3, 8]]) { const sx = x + o * m * 0.94 + 2 * m, sy = y + o * 0.32 - 3; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 0.32 * L * m, sy - 0.94 * L); c.stroke(); }
    c.restore();
  }
  // 흙덩이: 구멍에서 둘레로 튀어 오르다 떨어짐 + 흙먼지 (hh: 지난 초)
  drawSoilBurst(x, y, hh, seed) {
    const c = this.ctx, rnd = (k) => hash(seed, k, 53);
    c.save();
    if (hh < 0.5) { const q = hh / 0.5; c.fillStyle = `rgba(150,110,70,${0.35 * (1 - q)})`; c.beginPath(); c.ellipse(x, y - 2 - q * 4, 5 + q * 9, 3 + q * 5, 0, 0, Math.PI * 2); c.fill(); }
    for (let k = 0; k < 14; k++) {
      const T = 0.55 + rnd(k) * 0.35, q = hh / T;
      if (q > 1) continue;
      const ang = (k / 14) * Math.PI * 2 + rnd(k + 20) * 0.5, R = 5 + rnd(k + 40) * 10, up = 7 + rnd(k + 60) * 10, r = 0.35 + rnd(k + 80) * 0.5;
      const px = x + Math.cos(ang) * R * q, py = y + Math.sin(ang) * R * 0.45 * q - up * 4 * q * (1 - q);
      c.globalAlpha = q < 0.8 ? 1 : (1 - q) / 0.2;
      c.fillStyle = k % 3 ? '#6b4a2b' : '#8a6038'; c.strokeStyle = '#3e2a17'; c.lineWidth = 0.3;
      c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.restore();
  }
  rocketAt(e) { return this.decorHit(e, 'carrot-rocket'); }
  carriageAt(e) { return this.decorHit(e, 'pumpkin-carriage'); }
  popcornAt(e) { return this.decorHit(e, 'popcorn-cart'); }
  ufoAt(e) { return this.decorHit(e, 'blueberry-ufo'); }
  milkAt(e) { return this.decorHit(e, 'strawberry-milk-stand'); }
  catapultAt(e) { return this.decorHit(e, 'tomato-catapult'); }
  slideAt(e) { return this.decorHit(e, 'watermelon-slide'); }
  // 그 꾸미기 그림을 눌렀나 (그림 상자 안)
  decorHit(e, id) {
    if (this.edit) return null;
    const p = this.toLocal(e), s = this.sp[id];
    if (!s) return null;
    for (const d of this.state?.decor || []) {
      if (d.id !== id) continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) + this.decorDip(d), x0 = d.flip ? x - (s.w - s.ax) : x - s.ax;
      if (p.x > x0 && p.x < x0 + s.w && p.y > y - s.ay && p.y < y - s.ay + s.h) return d;
    }
    return null;
  }
  // 🐟 도감에 처음 들어간 종류: 낚은 일꾼이 한마디 (카드는 화면 위쪽 — app.js fishCard) · fireworks: 도감 8칸·16칸·전부 채운 순간이면 낚시터 위로 폭죽
  fishCelebrate(kind, at, { fireworks = false } = {}) {
    if (!kind || !at) return;
    if (at.who) this.say(pick(kind.rarity === 'legend' ? SAYINGS.fishLegend : kind.rarity === 'junk' ? SAYINGS.fishNewJunk : SAYINGS.fishNew), at.who);
    if (fireworks) for (let k = 0; k < 7; k++) (this.fishFw ||= []).push({ at: this.t + 0.3 + k * 0.38, x: at.x + (k % 3 - 1) * 9, y: at.y - 4 });
  }
  stepFishFx() {
    if (!this.fishFw?.length) return;
    const F = (this.fw ||= { shells: [], sparks: [], flash: [] }), t = this.t; // 🎆 축하 폭죽: 낚시터 위로 차례차례 (불꽃놀이 언덕 폭죽과 같은 모양 — drawFireworks 가 터뜨리고 그림)
    for (const q of this.fishFw) if (q.at <= t) F.shells.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 8, vy: -110 - Math.random() * 14, top: q.y - 38 - Math.random() * 18, hue: FIREWORKS.hues[Math.floor(Math.random() * FIREWORKS.hues.length)] });
    this.fishFw = this.fishFw.filter((q) => q.at > t);
  }
  // 누른 곳이 얼음 낚시터 그림이면 그 낚시터
  // 🗺️ 아직 안 열린 개척지의 팻말 자리 (주인 화면만 — 구경 화면엔 state.frontier 가 없음)
  // 레벨이 모자라 잠긴 구역: FRONTIER_HINT_LV 부터 흐린 🔒 팻말 (눌러서 미리 보기), 그 전엔 안개만. 열 수 있게 되는 레벨엔 화면이 한 번 데려감
  frontierSigns() {
    const lv = this.state?.level || 0;
    return (this.state?.frontier || []).filter((z) => z.st !== 'open' && z.sign && (z.st !== 'locked' || lv >= FRONTIER_HINT_LV)).map((z) => ({ z, x: iso.x(z.sign.i + 0.5, z.sign.j + 0.5), y: iso.y(z.sign.i + 0.5, z.sign.j + 0.5) }));
  }
  frontierAt(e) {
    if (this.edit || !this.onFrontierClick) return null;
    const p = this.toLocal(e);
    for (const { z, x, y } of this.frontierSigns()) {
      if (Math.abs(p.x - x) < 12 && p.y > y - 27 && p.y < y + 2) return z; // 팻말·차단 막대
      const b = this.pillBox(x, y - 31, this.frontierLabel(z), 12); // 위의 글씨 알약 (그린 크기 그대로)
      if (Math.abs(p.x - b.x) < b.w / 2 + 1 && Math.abs(p.y - b.y) < b.h / 2 + 1) return z;
    }
    return null;
  }
  // 🗺️ 개척 팻말의 화면(CSS px) 자리 — 화면 밖 개척지 알림용
  signClient(id) {
    const s = this.frontierSigns().find((q) => q.z.id === id);
    if (!s) return null;
    const r = this.cv.getBoundingClientRect(), v = this.view();
    return { x: r.left + ((s.x - v.x) / v.w) * r.width, y: r.top + ((s.y - v.y) / v.h) * r.height };
  }
  frontierLabel(z) {
    const left = z.st === 'building' ? Math.max(0, (z.done || 0) - Date.now()) : 0;
    return z.st === 'building' ? `🔨 ${tr(z.name)} · ${fmtLeft(left)}` : z.st === 'locked' ? `🔒 ${tr(z.name)} · Lv.${z.level}` : `🚧 ${t('{name} 개척', { name: tr(z.name) })}`;
  }
  // 🚧 개척 팻말: 줄무늬 차단 막대 + 나무 팻말, 위에 알약 글씨 (잠김: 🔒 Lv · 열 수 있음: 🚧 개척 · 공사 중: 🔨 남은 시간과 톡톡 튀는 나뭇조각)
  drawFrontierSign(z, x, y) {
    const ctx = this.ctx, dim = z.st === 'locked'; // 🔒 잠김: 팻말만 흐리게
    if (dim) { ctx.save(); ctx.globalAlpha = 0.7; }
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineWidth = 0.5; ctx.strokeStyle = '#3a2410';
    for (const dx of [-9, 9]) { ctx.fillStyle = '#6b4424'; ctx.fillRect(x + dx - 0.9, y - 9, 1.8, 9); ctx.strokeRect(x + dx - 0.9, y - 9, 1.8, 9); } // 다리
    ctx.save(); ctx.beginPath(); ctx.rect(x - 11, y - 8.5, 22, 3.6); ctx.clip(); // 차단 막대 (노랑·검정 줄무늬)
    ctx.fillStyle = '#f2c230'; ctx.fillRect(x - 11, y - 8.5, 22, 3.6);
    ctx.fillStyle = '#2a2016'; for (let k = -14; k < 14; k += 4) { ctx.beginPath(); ctx.moveTo(x + k, y - 4.9); ctx.lineTo(x + k + 2, y - 4.9); ctx.lineTo(x + k + 4.4, y - 8.5); ctx.lineTo(x + k + 2.4, y - 8.5); ctx.fill(); }
    ctx.restore(); ctx.strokeRect(x - 11, y - 8.5, 22, 3.6);
    ctx.fillStyle = '#7a4c24'; ctx.fillRect(x - 0.8, y - 20, 1.6, 12); ctx.strokeRect(x - 0.8, y - 20, 1.6, 12); // 팻말 기둥
    ctx.beginPath(); ctx.roundRect(x - 8, y - 26, 16, 8, 1.4); ctx.fillStyle = '#d29a5a'; ctx.fill(); ctx.stroke();
    ctx.font = '6px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(z.emoji, x, y - 21.8);
    ctx.restore();
    if (z.st === 'building') this.drawBuildWork(z, x, y); // 🔨 공사 중: 뚝딱뚝딱
    if (dim) ctx.restore(); // 글씨 알약은 또렷하게 (🔒 Lv 로 잠긴 걸 알림)
    this.drawPill(x, y - 31, this.frontierLabel(z), false, 12);
  }
  // 🏞️ 호숫가 뒤 바위 능선 (코드로 그린 임시 모양 — 그림 에셋이 오면 바꿈). 땅은 평지 그대로, i = CLIFF.i 선을 따라 선 절벽이
  // 앞(호수 쪽) 면만 보임 → 뒤 칸의 숲이 절벽 위 높은 땅처럼 보임. 동쪽(오른쪽 위) 끝은 낮아지며 숲으로, 서쪽은 맵 끝까지 높게
  cliffH(j) { return cliffHeight(j); }
  cliffColors() {
    const winter = this.season === 'winter';
    return {
      winter,
      rock: winter ? ['#c3cad3', '#8e98a4'] : ['#ad9a82', '#7a6857'],
      lip: { spring: ['#8cc152', '#6a9e3a'], summer: ['#7ab746', '#5a8f30'], autumn: ['#c9a548', '#9c7b2e'], winter: ['#f7fafd', '#d9e3ee'] }[this.season] || ['#8cc152', '#6a9e3a'],
      line: '#4b3a2e',
    };
  }
  // 🏞️ 능선 그림 (Gemini, 봄·겨울 두 장). 가이드 템플릿과 같은 캔버스: 논리 1px = 그림 4px, 그림 (32, 24) = 월드 (-1002, -72)
  // → 그림 전체가 월드 (-1010, -78) 에서 448×252. CLIFF (i -22, j 27~54) 와 cliffH 모양에 맞춰 그린 것이라 이 둘을 바꾸면 그림도 다시 받아야 함
  cliffArt() {
    const key = this.season === 'winter' ? 'cliff-ridge-winter' : 'cliff-ridge';
    const a = (this.cliffImgs ||= {});
    if (!(key in a)) { a[key] = null; loadImage(`/assets/nature/${key}.webp`).then((im) => { a[key] = im; }).catch(() => {}); }
    return a[key];
  }
  // 능선 한 칸 (j ~ j+1) — 칸마다 따로 그려야 앞의 나무·장식과 앞뒤가 맞음
  // 그림은 윗선(땅 높이)을 경계로 둘로: part 'lip' = 윗선 위 풀 둔덕(절벽 끝 나무보다 먼저 → 나무 밑동이 둔덕 위에 섬), 'face' = 바위 면
  drawCliffSeg(j, part = 'face') {
    const ctx = this.ctx, CI = CLIFF.i, c = this.cliffColors();
    const art = this.cliffArt();
    if (art) { // 그림에서 이 칸 몫의 세로 띠만 (이웃 띠와 살짝 겹쳐 틈 없게)
      const x0 = iso.x(CI, j + 1) - 0.3, w = 16.6, S = art.width / 448;
      const yl = iso.y(CI, j + 1) - this.cliffH(j + 1) + 2, yr = iso.y(CI, j) - this.cliffH(j) + 2; // 왼쪽(j+1)·오른쪽(j) 윗선
      ctx.save();
      ctx.beginPath();
      if (part === 'lip') { ctx.moveTo(x0, -80); ctx.lineTo(x0 + w, -80); ctx.lineTo(x0 + w, yr); ctx.lineTo(x0, yl); }
      else { ctx.moveTo(x0, yl); ctx.lineTo(x0 + w, yr); ctx.lineTo(x0 + w, 180); ctx.lineTo(x0, 180); }
      ctx.closePath(); ctx.clip();
      ctx.drawImage(art, (x0 + 1010) * S, 0, w * S, art.height, x0, -78, w, art.height / S);
      ctx.restore();
      return;
    }
    if (part === 'lip') return;
    const P = (jj, z = 0) => [iso.x(CI, jj), iso.y(CI, jj) - z];
    const ja = j - 0.02, jb = j + 1.02, jm = j + 0.5;
    const ha = this.cliffH(ja), hm = this.cliffH(jm), hb = this.cliffH(jb);
    const sink = isLake(CI, j) || this.groundAt(CI, j) === 'water' ? 7 : 0; // 앞 칸이 물이면 물(한 단 낮게 그림)까지 바위를 내림
    const T = [P(ja, ha), P(jm, hm), P(jb, hb)], B = [P(ja, -sink), P(jb, -sink)];
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // 바위 면 (위는 밝고 아래로 갈수록 어둡게)
    const g = ctx.createLinearGradient(0, Math.min(T[0][1], T[2][1]), 0, Math.max(B[0][1], B[1][1]));
    g.addColorStop(0, c.rock[0]); g.addColorStop(1, c.rock[1]);
    ctx.beginPath(); ctx.moveTo(...B[0]); ctx.lineTo(...T[0]); ctx.lineTo(...T[1]); ctx.lineTo(...T[2]); ctx.lineTo(...B[1]); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // 칸마다 조금씩 다른 밝기 (바위 기둥처럼) · 윗부분 이끼
    const lit = hash(j, 0, 80) - 0.5;
    ctx.fillStyle = lit > 0 ? `rgba(255,248,235,${lit * 0.22})` : `rgba(40,28,20,${-lit * 0.22})`; ctx.fill();
    if (!c.winter) for (let n = 0; n < 2; n++) {
      if (hash(j, n, 79) < 0.5) continue;
      const u = 0.2 + hash(j, n, 78) * 0.6, [x, y] = P(j + u), h = this.cliffH(j + u);
      ctx.fillStyle = c.lip[1]; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(x, y - h + 6 + hash(j, n, 77) * 6, 4 + hash(j, n, 76) * 3, 2.2, 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 바위 결 (가로 층) · 금 (세로)
    ctx.strokeStyle = 'rgba(70,52,40,.38)'; ctx.lineWidth = 0.6;
    for (const f of [0.33, 0.62, 0.85]) {
      const w = (n) => (hash(j, n, Math.round(f * 100)) - 0.5) * 2.4;
      ctx.beginPath(); ctx.moveTo(B[0][0], B[0][1] - ha * f + w(1)); ctx.lineTo((B[0][0] + B[1][0]) / 2, (B[0][1] + B[1][1]) / 2 - hm * f + w(2)); ctx.lineTo(B[1][0], B[1][1] - hb * f + w(3)); ctx.stroke();
    }
    for (let n = 0; n < 2; n++) {
      if (hash(j, n, 81) < 0.45) continue;
      const u = hash(j, n, 82), [x, y] = P(j + u), h = this.cliffH(j + u), y0 = y - h * (0.15 + hash(j, n, 83) * 0.4);
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + 1.2, y0 + 4); ctx.lineTo(x - 0.4, y0 + 8); ctx.stroke();
    }
    ctx.restore();
    // 윤곽: 바닥선 · 윗선
    ctx.strokeStyle = c.line; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(...B[0]); ctx.lineTo(...B[1]); ctx.stroke();
    // 윗가장자리 풀(겨울엔 눈) — 위로 살짝 덮고, 아래로 풀포기가 늘어짐
    ctx.beginPath(); ctx.moveTo(T[0][0], T[0][1] + 2.5); ctx.lineTo(T[0][0], T[0][1] - 2); ctx.lineTo(T[1][0], T[1][1] - 2.4); ctx.lineTo(T[2][0], T[2][1] - 2); ctx.lineTo(T[2][0], T[2][1] + 2.5);
    for (let k = 4; k >= 0; k--) { const u = k / 4, x = T[0][0] + (T[2][0] - T[0][0]) * u, y = T[0][1] + (T[2][1] - T[0][1]) * u + (k % 2 ? 4.2 : 2.2) + hash(j, k, 84) * 1.5; ctx.lineTo(x, y); }
    ctx.closePath(); ctx.fillStyle = c.lip[0]; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = 0.8; ctx.stroke();
    if (c.winter) { // 고드름
      ctx.fillStyle = '#eaf7ff'; ctx.strokeStyle = '#94c1dc'; ctx.lineWidth = 0.45;
      for (let k = 0; k < 3; k++) { if (hash(j, k, 85) < 0.4) continue; const u = 0.15 + k * 0.33, x = T[0][0] + (T[2][0] - T[0][0]) * u, y = T[0][1] + (T[2][1] - T[0][1]) * u + 3, l = 3 + hash(j, k, 86) * 5; ctx.beginPath(); ctx.moveTo(x - 0.9, y); ctx.lineTo(x + 0.9, y); ctx.lineTo(x, y + l); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    // 발치의 바위 덩이 (폭포 떨어지는 자리는 비움)
    if (Math.abs(jm - (CLIFF.fall + 0.5)) > 1.4 && hash(j, 0, 87) < 0.55) {
      const [x, y] = [iso.x(CI + 0.3, jm + (hash(j, 1, 87) - 0.5) * 0.6), iso.y(CI + 0.3, jm)], r = 3 + hash(j, 2, 87) * 3;
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.45, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = c.winter ? '#dfe5ec' : '#9c8a76'; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.fillStyle = c.lip[1]; ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.95, r * 0.55, r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // 폭포: 능선 위 높은 땅에서 물이 절벽 끝을 넘어 호수로 떨어짐. 아래엔 물거품·물보라·퍼지는 물결. 겨울엔 꽁꽁
  drawCliffFall() {
    const ctx = this.ctx, t = this.t, CI = CLIFF.i, c = this.cliffColors(), j0 = CLIFF.fall + 0.12, j1 = CLIFF.fall + 1.88; // 물길 두 칸 폭 그대로
    const P = (i, jj, z = 0) => [iso.x(i, jj), iso.y(i, jj) - z];
    const h0 = this.cliffH(j0), h1 = this.cliffH(j1), art = this.cliffArt();
    if (art && c.winter) return; // 겨울 그림엔 언 폭포가 이미 있음
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // 떨어지는 물줄기 (절벽 면에 붙어 세로로)
    const TL = P(CI, j0, h0 + 1), TR = P(CI, j1, h1 + 1), BR = P(CI + 0.15, j1 + 0.1), BL = P(CI + 0.15, j0 - 0.1);
    ctx.beginPath(); ctx.moveTo(...TL); ctx.lineTo(...TR); ctx.lineTo(...BR); ctx.lineTo(...BL); ctx.closePath();
    if (art) { // 그림 위엔 흘러내리는 흰 줄만 얹어 물이 움직이게
      const xa = Math.min(TL[0], TR[0]), xb = Math.max(TL[0], TR[0]), top = Math.min(TL[1], TR[1]) + 3, bot = Math.max(BL[1], BR[1]);
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.7;
      for (let n = 0; n <= 7; n++) {
        const x = xa + 1.5 + ((xb - xa - 3) * n) / 7;
        ctx.setLineDash([3 + hash(n, 1, 88) * 4, 6 + hash(n, 2, 88) * 8]); ctx.lineDashOffset = -(t * (44 + hash(n, 3, 88) * 16) + n * 9);
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
      }
      ctx.restore();
    } else {
      const xa = Math.min(TL[0], TR[0]), xb = Math.max(TL[0], TR[0]), g = ctx.createLinearGradient(xa, 0, xb, 0);
      if (c.winter) { g.addColorStop(0, '#a9d3ec'); g.addColorStop(0.5, '#f0f9ff'); g.addColorStop(1, '#bfe0f2'); }
      else { g.addColorStop(0, '#3d8fc8'); g.addColorStop(0.5, '#a6e0ff'); g.addColorStop(1, '#4fa3db'); }
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = c.winter ? '#7fb3d4' : '#2f6f9e'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.save(); ctx.clip();
      const top = Math.min(TL[1], TR[1]) - 2, bot = Math.max(BL[1], BR[1]) + 2;
      if (c.winter) {
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.6;
        for (let n = 0; n <= 6; n++) { const x = xa + ((xb - xa) * n) / 6; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 0.6, bot); ctx.stroke(); }
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 0.75;
        for (let n = 0; n <= 7; n++) {
          const x = xa + ((xb - xa) * n) / 7;
          ctx.setLineDash([4 + hash(n, 1, 88) * 5, 4 + hash(n, 2, 88) * 6]); ctx.lineDashOffset = -(t * (44 + hash(n, 3, 88) * 16) + n * 9);
          ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      ctx.restore();
      // 절벽 끝에서 넘치는 물 (둥근 턱)
      ctx.beginPath(); ctx.moveTo(...TL); ctx.quadraticCurveTo((TL[0] + TR[0]) / 2, (TL[1] + TR[1]) / 2 - 3, ...TR);
      ctx.strokeStyle = c.winter ? '#ffffff' : '#d9f3ff'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    const fx = (BL[0] + BR[0]) / 2, fy = (BL[1] + BR[1]) / 2 + 1, w = Math.abs(BR[0] - BL[0]);
    if (!c.winter) {
      ctx.fillStyle = '#ffffff';
      for (let n = 0; n < 10; n++) { // 물거품
        const q = (t * 1.5 + n / 10) % 1, dx = (hash(n, 4, 89) - 0.5) * (w + 10);
        ctx.globalAlpha = 0.95 * (1 - q * 0.6);
        ctx.beginPath(); ctx.arc(fx + dx * (0.7 + q * 0.5), fy - Math.sin(q * Math.PI) * 5, 2.3 * (1 - q * 0.4), 0, Math.PI * 2); ctx.fill();
      }
      for (let n = 0; n < 7; n++) { // 물보라 안개
        const q = (t * 0.4 + n / 7) % 1;
        ctx.globalAlpha = 0.3 * Math.sin(q * Math.PI);
        ctx.beginPath(); ctx.arc(fx + (hash(n, 5, 89) - 0.5) * (w + 16) + q * 8, fy - 3 - q * 20, 4 + q * 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.7; // 호수 쪽으로 퍼지는 물결
      for (let n = 0; n < 3; n++) {
        const r = (t * 0.55 + n / 3) % 1, [cx, cy] = P(CI + 0.6 + r * 1.6, CLIFF.fall + 1);
        ctx.globalAlpha = 0.75 * (1 - r);
        ctx.beginPath(); ctx.ellipse(cx, cy, 8 + r * 18, 3 + r * 8, 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else { // 언 물줄기 끝의 얼음 덩이
      ctx.fillStyle = '#eef8ff'; ctx.strokeStyle = '#94c1dc'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.ellipse(fx, fy, w / 2 + 4, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // 🔨 개척 공사 중: 팻말 막대와 경계를 따라 박은 말뚝 두 개를 망치가 번갈아 내리침 — 칠 때마다 먼지·나뭇조각·'뚝!' '딱!' 글씨
  // 팻말이 화면에 보일 때만 소리 (onBuildSound(0|1): 0 = 뚝 · 1 = 딱)
  drawBuildWork(z, x, y) {
    const ctx = this.ctx, T = 1.2, side = z.dir === 'west' || z.dir === 'east';
    const spots = [[x + 9, y - 8.5, 0], side ? [x + 2, y - 40, 0.35] : [x - 50, y + 2, 0.35], side ? [x + 2, y + 40, 0.68] : [x + 50, y + 2, 0.68]];
    spots.forEach(([px, py, off], n) => {
      if (n) { // 말뚝 (팻말 막대 자리는 막대 그대로)
        ctx.save(); ctx.lineWidth = 0.5; ctx.strokeStyle = '#3a2410'; ctx.fillStyle = '#8a5a2c';
        ctx.beginPath(); ctx.moveTo(px - 1.3, py - 7); ctx.lineTo(px + 1.3, py - 7); ctx.lineTo(px + 1.3, py - 1); ctx.lineTo(px, py + 0.6); ctx.lineTo(px - 1.3, py - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c98f52'; ctx.fillRect(px - 1.3, py - 7, 2.6, 1); ctx.restore();
        py -= 7; // 말뚝 머리를 침
      }
      const k = (this.t - off * T) / T, hit = Math.floor(k), u = k - hit; // u = 0 이 내려친 순간
      // 망치: 천천히 들었다가(0~0.75) 빠르게 내려침(0.75~1)
      const a = u < 0.75 ? -1.25 * Math.sin((u / 0.75) * Math.PI / 2) : -1.25 * (1 - ((u - 0.75) / 0.25) ** 2);
      ctx.save(); ctx.translate(px + 7.5, py - 2.5); ctx.rotate(a);
      ctx.lineWidth = 0.45; ctx.strokeStyle = '#3a2410';
      ctx.fillStyle = '#9a6a3a'; ctx.fillRect(-7.2, -0.55, 7.2, 1.1); ctx.strokeRect(-7.2, -0.55, 7.2, 1.1); // 자루
      ctx.fillStyle = '#7d8590'; ctx.fillRect(-9.2, -2, 3.2, 4); ctx.strokeRect(-9.2, -2, 3.2, 4); // 쇠머리
      ctx.fillStyle = '#b8c0ca'; ctx.fillRect(-9.2, -2, 3.2, 0.9);
      ctx.restore();
      if (u < 0.4) { // 내려친 뒤: 먼지·나뭇조각·글씨
        const v = u / 0.4;
        ctx.save();
        ctx.globalAlpha = 0.55 * (1 - v); ctx.fillStyle = '#efe4d2';
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(px + s * (2 + v * 5), py + 0.5 - v * 1.5, 1.6 + v * 2, 1 + v * 1.2, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1 - v;
        for (let m = 0; m < 3; m++) {
          const ang = (0.25 + hash(n, hit, 71 + m) * 0.5) * Math.PI;
          ctx.fillStyle = m % 2 ? '#c98f52' : '#8a5a2c';
          ctx.fillRect(px + Math.cos(ang) * 8 * v - 0.5, py - 1 - Math.sin(ang) * 7 * v + v * v * 6, 1, 1);
        }
        if (n < 2) {
          ctx.font = '700 5px ui-rounded, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.fillStyle = '#7a4a1c';
          const word = n ? t('딱!') : t('뚝!'), tx = px - 4, ty = py - 7 - v * 6;
          ctx.strokeText(word, tx, ty); ctx.fillText(word, tx, ty);
        }
        ctx.restore();
      }
      if (n < 2) { // 소리: 새로 내려친 순간에 한 번
        const key = `${z.id}:${n}`, seen = (this.buildHits ||= {})[key];
        if (seen !== undefined && hit > seen && u < 0.2) this.onBuildSound?.(n);
        this.buildHits[key] = hit;
      }
    });
  }
  // 🌫️ 안 열린 개척지를 덮는 안개 — 그 너머 땅(호수·능선·들판)이 희미하게 비침 (공사 중엔 옅어지며 일렁임)
  drawFrontierMist() {
    const ctx = this.ctx, fog = this.fogLayers();
    if (!fog.length && !this.fogGone?.length && !this.mossFog) return;
    const by = Object.fromEntries((this.state?.frontier || []).map((z) => [z.id, z]));
    ctx.save();
    if (this.mossFog) ctx.drawImage(this.mossFog.img, ...this.mossFog.box);
    for (const { id, img, box } of fog) {
      ctx.globalAlpha = by[id]?.st === 'building' ? 0.86 + Math.sin(this.t * 1.5) * 0.07 : 1; // 🔨 공사 중엔 살짝 옅어지며 일렁임
      ctx.drawImage(img, ...box);
    }
    // 방금 열린 구역: 구름이 그쪽(바깥)으로 슉 밀려나며 옅어짐
    this.fogGone = (this.fogGone || []).filter((g) => this.t - g.t0 < (g.dur || FOG_LIFT));
    for (const g of this.fogGone) {
      const u = Math.max(0, this.t - g.t0) / (g.dur || FOG_LIFT), e = g.id === 'moss' ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 3, z = g.id === 'moss' ? MOSS : FRONTIER_BY_ID[g.id], far = (z?.grow || 200) * 1.1 * e;
      const dx = z?.dir === 'west' ? -far : z?.dir === 'east' ? far : 0, dy = z?.dir === 'north' ? -far : z?.dir === 'south' ? far : 0;
      ctx.globalAlpha = 1 - u * u;
      ctx.drawImage(g.img, g.box[0] + dx, g.box[1] + dy, g.box[2], g.box[3]);
    }
    ctx.restore();
  }
  // 🌫️ 잠긴 개척지마다 구름 한 장 — 경계 너머 숲 몇 줄만 비치고 그 뒤는 구름 속 (경계선은 뭉게뭉게 굽이침). 잠긴 구역·경계가 바뀔 때만 다시 만듦
  fogLayers() {
    const lock = FRONTIER.filter((z) => !ZONE_OPEN.has(z.id));
    const key = `${lock.map((z) => z.id).join(',')}|${WORLD.x0},${WORLD.y0},${WORLD.x1},${WORLD.y1}`;
    if (this.fogKey === key) return this.fogImgs;
    const prev = this.fogImgs || [];
    if (this.fogKey !== undefined) for (const g of prev) if (!lock.some((z) => z.id === g.id)) (this.fogGone ||= []).push({ id: g.id, img: g.img, box: g.box, t0: this.t });
    this.fogKey = key;
    const out = (z) => (x, y) => (z.dir === 'west' ? WORLD.x0 - x : z.dir === 'east' ? x - WORLD.x1 : z.dir === 'north' ? Math.min(WORLD.y0 - y, ZONE_OPEN.has('moss') ? MOSS_X + 46 - x : 1e9) : y - WORLD.y1); // 북쪽 구름은 이끼 숲 앞에서 멈춤
    const fns = lock.map(out);
    // 구름마다 제 자리만: 서쪽은 옛 경계 언저리까지 (맵이 넓어져도 그림이 커지지 않게)
    this.fogImgs = lock.map((z, n) => ({ id: z.id, ...this.fogImage(fns[n], { ...DRAW, x1: z.dir === 'west' ? Math.min(DRAW.x1, WORLD.x0 + 60) : DRAW.x1, y1: z.dir === 'north' ? Math.min(DRAW.y1, WORLD.y0 + 60) : DRAW.y1 }, (x, y, d) => fns.some((f, m) => m !== n && f(x, y) > d)) })); // 두 구역이 겹치는 모서리는 더 깊이 들어간 쪽 몫 (안개가 겹쳐 짙어지지 않게)
    return this.fogImgs;
  }
  // 구름 그림 한 장: depth(x, y) = 경계에서 안쪽으로 들어간 px · B 그릴 범위 → { img, box: [x, y, w, h] }
  fogImage(depth, B, skip = null) {
    const S = 4, w = Math.ceil((B.x1 - B.x0) / S), h = Math.ceil((B.y1 - B.y0) / S), c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const x = B.x0 + (px + 0.5) * S, y = B.y0 + (py + 0.5) * S, d = depth(x, y);
      if (d < -30 || skip?.(x, y, d)) continue;
      const dd = d + (fbm(x / 80, y / 44, 91) - 0.5) * 44; // 구름 가장자리 굽이
      const r = Math.min(1, Math.max(0, (dd + 6) / 96)), ramp = r * r * (3 - 2 * r);
      const a = ramp * (0.93 + 0.06 * fbm(x / 60, y / 34, 83)); // 깊은 곳은 거의 안 비침
      const sh = 0.86 + 0.14 * fbm(x / 110, y / 60, 95); // 뭉게구름 명암
      const o = (py * w + px) * 4;
      im.data[o] = 248 * sh; im.data[o + 1] = 250 * sh; im.data[o + 2] = 253 * sh; im.data[o + 3] = Math.round(a * 255);
    }
    g.putImageData(im, 0, 0);
    return { img: c, box: [B.x0, B.y0, w * S, h * S] };
  }
  // 🍄 막 열린 이끼 숲을 덮어 둔 구름을 걷음 (app 이 화면을 그리로 옮길 때)
  liftMoss() { if (!this.mossFog) return; (this.fogGone ||= []).push({ ...this.mossFog, t0: this.t + 0.9 }); this.mossFog = null; } // 화면이 다 옮겨 간 뒤부터
  fishingAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e), s = this.sp['ice-fishing'];
    if (!s) return null;
    for (const d of this.state?.decor || []) {
      if (d.id !== 'ice-fishing') continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) + this.decorDip(d), x0 = d.flip ? x - (s.w - s.ax) : x - s.ax;
      if (p.x > x0 && p.x < x0 + s.w && p.y > y - s.ay - 8 && p.y < y - s.ay + s.h) return d; // 낚싯대가 얼음 판 위로 조금 솟음
    }
    return null;
  }
  // 🎣 물고기를 낚으면 근처(9칸 안) 고양이가 낚시터 둘레 빈 자리로 쪼르르 달려와 구경
  goFish(g, call, clear, pass, free) {
    g.fishSeen = call.id;
    if (Math.hypot(call.i - g.i, call.j - g.j) > 9) return false;
    const a0 = Math.atan2(g.j - call.j, g.i - call.i);
    let to = null;
    for (const r of [1.6, 2.0, 2.4]) for (let k = 0; k < 12 && !to; k++) { // 2×2 낚시터 둘레
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6), p = { i: call.i + Math.cos(a) * r, j: call.j + Math.sin(a) * r };
      if (free(p.i, p.j)) to = p;
    }
    if (!to) return false;
    const path = clear(g, to.i, to.j) ? null : this.tilePath(g, to, pass), tgt = path ? Scene.leg(path) : clear(g, to.i, to.j) ? to : null;
    if (!tgt) return false;
    Object.assign(g, { tgt, run: true, wait: 0, hunt: null, fishGo: { i: call.i, j: call.j, uid: call.uid } });
    return true;
  }
  // 누른 곳이 군밤 기계 그림이면 그 기계의 원통 위 자리
  brazierAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e), s = this.sp['chestnut-brazier'];
    if (!s) return null;
    for (const d of this.state?.decor || []) {
      if (d.id !== 'chestnut-brazier') continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d), m = d.flip ? -1 : 1, x0 = d.flip ? x - (s.w - s.ax) : x - s.ax;
      if (p.x > x0 && p.x < x0 + s.w && p.y > y - s.ay && p.y < y - s.ay + s.h) { const q = brazierPt(x, y, m, BRAZIER.pop); return { gx: q.x, gy: q.y, m }; }
    }
    return null;
  }
  // 🫧 비눗방울: 기계마다 몇 초에 한 번 고리에서 한 무더기가 차례로 불려 나와 앞으로 둥실 떠오르며 흔들리다 저절로 톡 터짐
  stepBubbles(dt, bubblers, draw) {
    const list = (this.bubbles ||= []), next = (this.bubbleNext ||= {});
    const busy = this.edit || (typeof document !== 'undefined' && document.hidden);
    if (!busy) for (const b of bubblers) {
      const k = `b${b.uid}`;
      if (next[k] == null) next[k] = this.t + 1 + Math.random() * 2;
      if (this.t < next[k]) continue;
      const n = 3 + Math.floor(Math.random() * 5);
      for (let q = 0; q < n && list.length < 40; q++) {
        // 셋에 하나는 무거운 방울: 낮게 떠가다 천천히 내려앉음 (고양이·강아지가 뛰어 닿는 높이), 땅에 닿으면 톡
        const low = Math.random() < 0.35;
        list.push({ x: b.x, y: b.y, gy: b.gy, t0: this.t + q * (0.12 + Math.random() * 0.12), vx: b.m * (4 + Math.random() * 8), vy: low ? -(0.5 + Math.random() * 1.5) : -(3 + Math.random() * 6),
          sink: low ? 0.9 + Math.random() * 0.6 : 0, r: 1.6 + Math.random() * 2.2, ph: Math.random() * 6, hue: Math.random() * 360, life: 4.5 + Math.random() * 4 });
      }
      next[k] = this.t + 3 + Math.random() * 4;
    }
    const keep = [];
    for (const p of list) {
      const u = this.t - p.t0;
      if (u < 0) { keep.push(p); continue; }
      if (u > p.life) { this.popBubble(p, false); continue; }
      p.cx = p.x + p.vx * u * (1 - u / (p.life * 2.4)) + Math.sin(this.t * 1.7 + p.ph) * 1.6;
      p.cy = p.y + p.vy * u + (p.sink ? p.sink * u * u * 0.5 : -u * u * 0.25) + Math.sin(this.t * 2.3 + p.ph * 1.3) * 0.9;
      if (p.sink && p.gy != null && p.cy > p.gy - 4) { this.popBubble(p, false); continue; } // 내려앉아 풀밭에 닿음
      p.cr = p.r * Math.min(1, 0.35 + u * 2.2); // 고리에서 부풀며 떨어져 나옴
      keep.push(p);
      draw.push({ base: 1e9, f: () => this.drawBubble(p) });
    }
    this.bubbles = keep;
    this.bubblePops = (this.bubblePops || []).filter((p) => this.t - p.t0 < 0.4);
    for (const p of this.bubblePops) draw.push({ base: 1e9, f: () => this.drawBubblePop(p) });
  }
  // 🫧 동물이 비눗방울 쫓기: 고양이·강아지가 쉬다가 근처(집에서 7칸 안, 6칸 거리) 낮게 뜬 비눗방울 밑으로 달려감
  bubbleLive(b) { return !!b && (this.bubbles || []).includes(b); }
  // 뛰어오른 앞발·코(땅에서 lift + 9 쯤)에 닿을 만큼 낮고 가까운가
  bubbleReach(b, g) {
    if (!this.bubbleLive(b)) return false;
    const x = iso.x(g.i, g.j) + (g.dir || 1) * 3, y = this.gy(g.i, g.j) - (g.lift || 0) - 8;
    return Math.abs(b.cy - y) < 5 + b.cr && Math.abs(b.cx - x) < 7 + b.cr;
  }
  bubbleGround(b) { return iso.inv(b.cx, b.gy); } // 비눗방울 바로 아래 땅 (화면 x 는 그대로, 기계 바닥 높이)
  chaseBubble(g, d, clear, pass, free) {
    if ((g.chaseAgain || 0) > this.t) return false; // 한 번 쫓고 나면 10~20초 쉼
    const c = centerOf(d);
    let best = null, bd = 6;
    for (const b of this.bubbles) {
      if (b.cx == null || b.gy == null || this.t < b.t0 || b.chaser || this.t - b.t0 > b.life - 2.5 || b.gy - b.cy > 24) continue;
      const q = this.bubbleGround(b), dd = Math.hypot(q.i - g.i, q.j - g.j);
      if (dd < bd && Math.hypot(q.i - c.i, q.j - c.j) < 7) { best = b; bd = dd; }
    }
    if (!best || !this.chaseTo(g, best, clear, pass, free)) return false;
    best.chaser = g; g.chase = best; g.chaseTries = 0; g.wait = 0; g.chaseAgain = this.t + 10 + Math.random() * 10;
    return true;
  }
  // 비눗방울 아래 둘레(0.9~1.7칸)의 빈 자리 — 쫓아오는 쪽부터 돌아가며. 곧장 못 가면 돌아서
  chaseTo(g, b, clear, pass, free) {
    const q = this.bubbleGround(b), a0 = Math.atan2(g.j - q.j, g.i - q.i);
    let to = null;
    for (const r of [0.9, 1.3, 1.7]) for (let k = 0; k < 12 && !to; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6), p = { i: q.i + Math.cos(a) * r, j: q.j + Math.sin(a) * r };
      if (free(p.i, p.j)) to = p;
    }
    if (!to) return false;
    const p = clear(g, to.i, to.j) ? null : this.tilePath(g, to, pass);
    const tgt = clear(g, to.i, to.j) ? to : p && Scene.leg(p);
    if (!tgt) return false;
    g.tgt = tgt; g.run = true;
    return true;
  }
  // 닿았을 때: 떠가서 멀어졌으면 두 번까지 다시 쫓고, 가까우면 고양이는 짧게 노리다 뛰어오르고 강아지는 폴짝
  leapBubble(g, clear, pass, free) {
    const b = g.chase;
    if (!this.bubbleLive(b)) { g.chase = null; return false; }
    const q = this.bubbleGround(b), dd = Math.hypot(q.i - g.i, q.j - g.j);
    if (dd > 2.2 && (g.chaseTries = (g.chaseTries || 0) + 1) < 3 && this.chaseTo(g, b, clear, pass, free)) return true;
    if (dd > 2.6) { g.chase = null; return false; }
    if (Math.abs(iso.x(q.i, q.j) - iso.x(g.i, g.j)) > 0.5) g.dir = iso.x(q.i, q.j) > iso.x(g.i, g.j) ? 1 : -1;
    const h = b.gy - b.cy, mid = { i: (g.i + q.i) / 2, j: (g.j + q.j) / 2 }, to = clear(g, q.i, q.j) ? q : clear(g, mid.i, mid.j) ? mid : { i: g.i, j: g.j }; // 막힌 칸 위면 반만 뛰거나 제자리에서
    if (PETS[g.kind].hunt) g.hunt = { ph: 'stalk', t: 0, from: { i: g.i, j: g.j }, to, bubble: b, quick: true, peak: Math.max(3.2, Math.min(14, h - 7)) };
    else g.jump = { t: 0, b, peak: Math.max(2.5, Math.min(10, h - 9)) };
    return true;
  }
  bubbleAt(e) {
    if (this.edit || !this.bubbles?.length) return null;
    const p = this.toLocal(e), pad = Math.max(2, 6 / this.cam.z);
    let best = null, bd = Infinity;
    for (const b of this.bubbles) {
      if (b.cx == null || this.t < b.t0) continue;
      const dd = Math.hypot(p.x - b.cx, p.y - b.cy);
      if (dd < b.cr + pad && dd < bd) { best = b; bd = dd; }
    }
    return best;
  }
  popBubble(b, byHand) {
    this.bubbles = (this.bubbles || []).filter((x) => x !== b);
    (this.bubblePops ||= []).push({ x: b.cx ?? b.x, y: b.cy ?? b.y, r: b.cr || b.r, hue: b.hue, t0: this.t, big: byHand });
    if (byHand) this.onBubblePop?.();
  }
  // 진짜 비눗방울처럼: 속은 투명, 가장자리만 하얗게 비치고(얇은 막) 그 막에 무지갯빛이 흘러 돎 + 창문 반사광. 말랑하게 살짝 일렁임
  drawBubble(p) {
    const ctx = this.ctx, { cx: x, cy: y, cr: r } = p, sp = this.t * 0.6 + p.ph;
    const wx = 1 + Math.sin(this.t * 3.1 + p.ph) * 0.045, wy = 2 - wx;
    ctx.save(); ctx.translate(x, y); ctx.scale(wx, wy);
    const rim = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(0.75, 'rgba(255,255,255,0.06)'); rim.addColorStop(1, 'rgba(255,255,255,0.42)');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    if (ctx.createConicGradient) { // 얇은 막의 무지갯빛 (분홍·금빛·청록·보라가 띠처럼 돌아감)
      const cg = ctx.createConicGradient(sp, 0, 0);
      [[0, '255,120,200,0.55'], [0.2, '255,215,120,0.35'], [0.4, '120,230,255,0.5'], [0.6, '170,140,255,0.3'], [0.8, '120,255,200,0.4'], [1, '255,120,200,0.55']].forEach(([o, c]) => cg.addColorStop(o, `rgba(${c})`));
      const band = (r0, r1, al) => { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r1, 0, Math.PI * 2); ctx.arc(0, 0, r0, 0, Math.PI * 2, true); ctx.clip('evenodd'); ctx.globalAlpha = al; ctx.fillStyle = cg; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore(); };
      band(0, r, 0.1); band(r * 0.8, r, 0.35); band(r * 0.9, r, 0.6); // 가장자리로 갈수록 진하게 (막이 비스듬히 보이는 곳)
    }
    ctx.lineWidth = Math.max(0.18, r * 0.05); ctx.strokeStyle = 'rgba(70,100,140,0.28)'; // 흰 눈밭에서도 윤곽이 보이게 아주 옅은 테
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(0.22, r * 0.08); // 창문 반사광 (왼쪽 위, 휘어진 띠)
    ctx.beginPath(); ctx.arc(0, 0, r * 0.68, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.6, r * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(0.18, r * 0.06); // 오른쪽 아래 작은 반사
    ctx.beginPath(); ctx.arc(0, 0, r * 0.74, Math.PI * 0.18, Math.PI * 0.36); ctx.stroke();
    ctx.restore();
  }
  // 톡: 테두리가 퍼지며 사라지고 작은 물방울이 튐 (눌러 터뜨리면 조금 더 크게)
  drawBubblePop(p) {
    const ctx = this.ctx, u = (this.t - p.t0) / 0.4, a = 1 - u, R = p.r * (1 + u * (p.big ? 0.9 : 0.5));
    ctx.save();
    ctx.lineWidth = Math.max(0.25, p.r * 0.12); ctx.strokeStyle = `hsla(${p.hue},95%,82%,${0.7 * a})`;
    ctx.setLineDash([R * 0.5, R * 0.45]); ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(235,248,255,${0.9 * a})`;
    for (let k = 0; k < (p.big ? 8 : 5); k++) {
      const an = k * 2.4 + p.hue, d = R + u * p.r * (p.big ? 2.2 : 1.3);
      ctx.beginPath(); ctx.arc(p.x + Math.cos(an) * d, p.y + Math.sin(an) * d + u * u * 2, Math.max(0.2, p.r * 0.12), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // 🏮 풍등: 밤에 정자마다 몇 초에 하나씩 처마 위에서 생겨 살랑살랑 흔들리며 떠오르다 하늘에서 사라짐 (어둠 위에 그림)
  drawSkyLanterns(dt, pavilions, nightK) {
    const list = (this.skyLanterns ||= []);
    for (const p of pavilions) {
      const k = `pav${p.uid}`, next = (this.lanternNext ||= {});
      if (next[k] == null) next[k] = this.t + Math.random() * 3;
      if (this.t >= next[k] && list.length < 12) { list.push({ x0: p.x + (Math.random() - 0.5) * 14, y0: p.y, t0: this.t, sway: 1.5 + Math.random() * 2, ph: Math.random() * 6, drift: (Math.random() - 0.3) * 6, life: 9 + Math.random() * 4 }); next[k] = this.t + 4 + Math.random() * 5; }
    }
    this.skyLanterns = list.filter((l) => this.t - l.t0 < l.life);
    if (!this.skyLanterns.length || nightK <= 0) return;
    const ctx = this.ctx;
    for (const l of this.skyLanterns) {
      const u = (this.t - l.t0) / l.life, a = Math.min(1, u * 6) * Math.min(1, (1 - u) * 3) * nightK, s = 1 - u * 0.45; // 멀어질수록 작게
      const x = l.x0 + Math.sin(this.t * 0.9 + l.ph) * l.sway + l.drift * u * 6, y = l.y0 - u * 120;
      const fl = 0.85 + Math.sin(this.t * 7 + l.ph) * 0.1, g = ctx.createRadialGradient(x, y - 5 * s, 0, x, y - 5 * s, 12 * s * fl);
      g.addColorStop(0, `rgba(255,190,90,${0.5 * a})`); g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 14, y - 19, 28, 28); ctx.restore();
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(this.t * 0.9 + l.ph) * 0.06); this.drawSprite('sky-lantern', 0, 0); ctx.restore();
    }
  }
  // 선물 상자를 연 순간: 상자가 움찔 → 통 튀어 오르며 펑! (섬광 · 사방으로 튀는 색종이 · 금빛 반짝이) + 큰 글씨
  // map { star, place }: 🗺️ 보물지도가 든 상자 — 금빛이 새며 덜컹거리다 열리고, 말린 지도가 떠올라 펼쳐짐. 돌려주는 값: 상자가 열리는 때(초)
  giftFx(x, y, label, map = null) {
    const pop = map ? 0.95 : 0.26;
    (this.giftPops ||= []).push({ x, y, t0: this.t, seed: Math.random() * 100, map, pop, life: map ? pop + 4.4 : 1.8 });
    setTimeout(() => this.float(label, x, map ? y + 12 : y - 16, '#ffe9a8', true), pop * 1000);
    return pop;
  }
  drawGiftPop(p, day = false) { // day: 밝은 땅·눈밭에선 더하기 빛이 안 보여 지도 상자의 금빛을 그대로 칠함
    const ctx = this.ctx, t = this.t - p.t0, POP = p.pop;
    if (p.map && t < POP) { // 덜컹덜컹 점점 세게, 뚜껑 틈으로 새는 금빛
      const u = t / POP, hop = Math.abs(Math.sin(u * Math.PI * 4)) * (1 + u * 2.5), D = day ? '255,184,40' : '255,205,90', g = ctx.createRadialGradient(p.x, p.y - 9, 0, p.x, p.y - 9, 10 + 16 * u);
      g.addColorStop(0, `rgba(${day ? '255,214,80' : '255,240,170'},${0.85 * u})`); g.addColorStop(0.5, `rgba(${D},${0.4 * u})`); g.addColorStop(1, `rgba(${D},0)`);
      ctx.save(); if (!day) ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(p.x - 28, p.y - 37, 56, 56); ctx.restore();
      ctx.save(); ctx.translate(p.x, p.y - hop); ctx.rotate(Math.sin(u * Math.PI * 9) * 0.16 * (0.3 + u)); this.drawSprite('tree-gift', 0, 0); ctx.restore();
      return;
    }
    if (p.map) this.drawGiftMap(p, t - POP, day);
    if (t < POP) { // 움찔 (납작 → 길쭉) 하며 들썩
      const u = t / POP, sx = 1 + Math.sin(u * Math.PI * 2) * 0.18, sy = 1 - Math.sin(u * Math.PI * 2) * 0.2, hop = Math.sin(u * Math.PI) * 3;
      ctx.save(); ctx.translate(p.x, p.y - hop); ctx.scale(sx, sy); this.drawSprite('tree-gift', 0, 0); ctx.restore();
      return;
    }
    const u = (t - POP) / 1.54, e = 1 - (1 - Math.min(1, u * 2.2)) ** 3;
    if (u >= 1) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const fl = Math.max(0, 1 - u / 0.14), fg = ctx.createRadialGradient(p.x, p.y - 8, 0, p.x, p.y - 8, 26);
    fg.addColorStop(0, `rgba(255,255,235,${0.95 * fl})`); fg.addColorStop(0.35, `rgba(255,220,140,${0.5 * fl})`); fg.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = fg; ctx.fillRect(p.x - 30, p.y - 38, 60, 60);
    ctx.strokeStyle = `rgba(255,230,160,${0.8 * (1 - Math.min(1, u * 2))})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 7, 4 + 18 * e, 2.4 + 10 * e, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // 색종이: 위로 부채꼴로 솟았다가 중력으로 떨어지며 팔랑팔랑 (마지막에 흐려짐)
    const cols = ['232,72,72', '255,200,70', '90,190,110', '90,160,240', '255,255,255', '240,120,200'], a = Math.min(1, (1 - u) * 2.5);
    for (let n = 0; n < 26; n++) {
      const h1 = hash(n, 5, p.seed | 0), h2 = hash(n, 9, p.seed | 0), ang = -Math.PI / 2 + (h1 - 0.5) * 2.2, sp = 26 + h2 * 22, tt = t - POP;
      const x = p.x + Math.cos(ang) * sp * tt * 1.4, y = p.y - 10 + Math.sin(ang) * sp * tt * 1.4 + 34 * tt * tt;
      ctx.save(); ctx.translate(x, y); ctx.rotate(tt * (6 + h2 * 8) + n); ctx.scale(1, Math.abs(Math.sin(tt * 9 + n)) + 0.2);
      ctx.fillStyle = `rgba(${cols[n % cols.length]},${a})`; ctx.fillRect(-1.1, -0.6, 2.2, 1.2); ctx.restore();
    }
    for (let n = 0; n < 8; n++) { const ang = (n / 8) * Math.PI * 2 + p.seed, d = 6 + 14 * e; this.drawTwinkle(p.x + Math.cos(ang) * d, p.y - 8 + Math.sin(ang) * d * 0.7, 1.3 * (1 - u), 1 - u, '255,240,190'); }
  }
  // 🗺️ 상자에서 나온 지도 (s: 열린 뒤 초): 말린 채 빙글 떠오름 → 양옆으로 펼쳐짐 → 별이 하나씩 · 가는 곳 → 위로 사라짐
  drawGiftMap(p, s, day = false) {
    const ctx = this.ctx, cl = (v) => Math.max(0, Math.min(1, v)), k = Math.max(1, 1.9 / this.cam.z), HW = 17, HH = 12;
    const up = 1 - (1 - cl(s / 0.75)) ** 3, op = cl((s - 0.7) / 0.6), o = op * op * (3 - 2 * op), out = cl((s - 3.8) / 0.55), a = cl(s / 0.15) * (1 - out);
    const room = p.y - this.toLocal({ clientX: 0, clientY: 96 }).y - (HH + 14) * k; // 화면 위 바에 가리지 않는 만큼만 떠오름
    const X = p.x, Y = p.y - 8 - Math.max(20, Math.min(48 * k, room)) * up - out * 8 + (s > 0.75 ? Math.sin((s - 0.75) * 2.4) * 0.9 : 0);
    ctx.save();
    ctx.globalAlpha = a;
    // 상자에서 지도까지 빛기둥 · 지도 뒤에서 천천히 도는 빛살
    if (!day) ctx.globalCompositeOperation = 'lighter';
    const G = day ? '255,190,45' : '255,215,110', bm = ctx.createLinearGradient(0, p.y - 6, 0, Y), ba = 0.55 * (1 - cl((s - 1.2) / 1.4) * 0.75), bw = 9 * k;
    bm.addColorStop(0, `rgba(${G},${ba * (day ? 1.3 : 1)})`); bm.addColorStop(1, `rgba(${G},${ba * 0.25})`);
    ctx.fillStyle = bm; ctx.beginPath(); ctx.moveTo(p.x - 4, p.y - 6); ctx.lineTo(X - bw, Y); ctx.lineTo(X + bw, Y); ctx.lineTo(p.x + 4, p.y - 6); ctx.fill();
    const R = (14 + 20 * o) * k, rg = ctx.createRadialGradient(X, Y, 0, X, Y, R);
    rg.addColorStop(0, `rgba(${G},.75)`); rg.addColorStop(0.45, `rgba(${G},.5)`); rg.addColorStop(1, `rgba(${G},0)`);
    ctx.fillStyle = rg; ctx.beginPath();
    for (let n = 0; n < 12; n++) { const b = s * 0.45 + (n / 12) * Math.PI * 2; ctx.moveTo(X, Y); ctx.arc(X, Y, R, b, b + 0.24); ctx.lineTo(X, Y); }
    ctx.fill(); ctx.beginPath(); ctx.arc(X, Y, R * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // 지도: 가운데에서 두 두루마리 끝이 벌어지며 드러남
    ctx.save();
    ctx.translate(X, Y); ctx.scale(k, k); ctx.rotate((1 - up) * -5.5 + (1 - o) * 0.5 * up);
    const w = HW * o, rod = 2.3;
    if (o > 0.01) { ctx.save(); ctx.beginPath(); ctx.rect(-w, -HH - 2, w * 2, HH * 2 + 4); ctx.clip(); ctx.drawImage(this.giftMapArt(), -HW, -HH, HW * 2, HH * 2); ctx.restore(); }
    ctx.lineWidth = 0.9; ctx.strokeStyle = '#2b1a0c';
    for (const sd of [-1, 1]) {
      ctx.fillStyle = sd < 0 ? '#fbf0cb' : '#e6cf95'; ctx.beginPath(); ctx.roundRect(sd * (w + rod * 0.75 * cl(o * 6)) - rod, -HH - 1.6, rod * 2, HH * 2 + 3.2, 1.6); ctx.fill(); ctx.stroke();
    }
    if (o < 0.12) { ctx.fillStyle = '#d8452e'; ctx.beginPath(); ctx.roundRect(-4.6, -1.8, 9.2, 3.6, 1); ctx.fill(); ctx.stroke(); } // 묶은 빨간 끈
    ctx.restore();
    // 별 하나씩 · 가는 곳
    for (let n = 0; n < p.map.star; n++) {
      const v = cl((s - 1.4 - n * 0.2) / 0.28); if (!v) continue;
      const z = (1 + Math.sin(v * Math.PI) * 0.7) * v * 4.4 * k, sx = X + (n - (p.map.star - 1) / 2) * 10 * k, sy = Y - (HH + 7.5) * k;
      ctx.beginPath(); for (let q = 0; q < 10; q++) { const b = -Math.PI / 2 + (q * Math.PI) / 5, rr = q % 2 ? z * 0.48 : z; ctx.lineTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr); } ctx.closePath();
      ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#6b3f0c'; ctx.lineWidth = 0.9 * k; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill();
      if (v < 1) this.drawTwinkle(sx, sy, 5 * k * (1 - v), 1 - v);
    }
    if (s > 1.3) { ctx.globalAlpha = a * cl((s - 1.3) / 0.25); this.drawPill(X, Y + (HH + 8) * k, p.map.place, false, 13); ctx.globalAlpha = a; }
    if (s > 0.6) for (let n = 0; n < 6; n++) { const ph = (s * 0.7 + n / 6) % 1, b = n * 2.4 + p.seed; this.drawTwinkle(X + Math.cos(b) * (HW + 5) * k, Y + Math.sin(b) * (HH + 3) * k - ph * 6 * k, 1.5 * k, Math.sin(ph * Math.PI) * a, day ? '255,176,30' : '255,240,180'); }
    ctx.restore();
  }
  // 펼친 지도 그림 (한 번만 그려 둠): 양피지 · 숲과 산 · 점선 길 · 빨간 X
  giftMapArt() {
    if (this.giftMapCv) return this.giftMapCv;
    const c = document.createElement('canvas'), z = 10; c.width = 34 * z; c.height = 24 * z;
    const g = c.getContext('2d'); g.scale(z, z); g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, 0.8); for (let n = 1; n <= 17; n++) g.lineTo(n * 2, n % 2 ? 0.5 : 1.1); for (let n = 17; n >= 0; n--) g.lineTo(n * 2, n % 2 ? 23.5 : 22.9); g.closePath();
    g.fillStyle = '#f3e2b2'; g.fill(); g.strokeStyle = '#2b1a0c'; g.lineWidth = 1; g.stroke();
    g.fillStyle = 'rgba(190,140,70,.22)'; for (const [x, y, r] of [[6, 18, 3.6], [27, 5, 3.2], [18, 20, 2.4]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = '#7fa650'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(9, 8); g.quadraticCurveTo(11.6, 4.2, 14.2, 8); g.moveTo(13, 6.8); g.quadraticCurveTo(15.4, 3.6, 18, 7.6); g.stroke();
    g.strokeStyle = '#a97c45'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(19, 18.5); g.lineTo(21.6, 14.4); g.lineTo(24.2, 18.5); g.moveTo(23, 16.6); g.lineTo(24.8, 14); g.lineTo(27.4, 18.5); g.stroke();
    g.strokeStyle = '#7a4a22'; g.lineWidth = 1.2; g.setLineDash([1.7, 2]); g.beginPath(); g.moveTo(6.5, 17.5); g.bezierCurveTo(9, 10, 15, 11.5, 17, 13.4); g.bezierCurveTo(19, 15, 23, 13, 25.6, 9.6); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#d8452e'; g.beginPath(); g.arc(6.5, 17.5, 1.3, 0, 7); g.fill();
    for (const [col, lw] of [['#2b1a0c', 2.7], ['#d8452e', 1.5]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(25.2, 6); g.lineTo(28.4, 9.2); g.moveTo(28.4, 6); g.lineTo(25.2, 9.2); g.stroke(); }
    return (this.giftMapCv = c);
  }
  // 선물 상자: 가끔 통 튀어 오르며 반짝 (열어 달라는 듯) — 바닥 그림자 + 은은한 금빛
  drawTreeGift(x, y, seed) {
    const ctx = this.ctx, ph = (this.t * 0.5 + seed * 0.37) % 3, hop = ph < 0.5 ? Math.sin((ph / 0.5) * Math.PI) * 2.2 : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(40,25,5,.25)'; ctx.beginPath(); ctx.ellipse(x, y, 6.2, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    this.drawSprite('tree-gift', x, y - hop);
    if (ph < 0.6) this.drawTwinkle(x + 4.5, y - 13 - hop, 1.1, Math.sin((ph / 0.6) * Math.PI), '255,240,180');
  }
  eggAt(e) {
    if (this.edit) return null;
    const p = this.toLocal(e), r = Math.max(5, 14 / this.cam.z);
    for (const d of this.state?.decor || []) {
      const at = d.id === 'golden-coop' && this.goldenEggSpot(d);
      if (at && Math.hypot(p.x - iso.x(at.i, at.j), p.y - (this.gy(at.i, at.j) - 3)) < r) return { ...d, egg: true, at };
    }
    return null;
  }
  // 화면을 한 점(월드 좌표)으로 부드럽게 옮김 (상인 마차 등)
  // 🪧 화면 가운데에서 가장 가까운 구획의 팻말 자리로 카메라 이동 (마을회관에서 자리를 골랐을 때)
  focusFieldSign(spot) {
    const cx = this.cam.x + W / 2 / this.cam.z, cy = this.cam.y + H / 2 / this.cam.z;
    const open = FIELDS.filter((_, k) => this.state?.plots.slice(k * FP, (k + 1) * FP).some(Boolean));
    const pts = (open.length ? open : FIELDS).map((f) => fieldSignXY(f, spot)).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    if (pts[0]) this.focusPoint(pts[0][0], pts[0][1] - 8);
  }
  // 🗺️ 개척지로 화면을 옮김: 안 열렸으면 🚧 팻말, 열렸으면 그 구역 한가운데 (호수 · 들판)
  // lift: 팻말을 화면 위쪽에 두기 (가운데에 뜨는 안내 창에 가리지 않게)
  focusFrontier(id, { lift = false } = {}) {
    const z = id === 'moss' ? MOSS : (this.state?.frontier || []).find((x) => x.id === id) || FRONTIER_BY_ID[id];
    if (!z) return;
    const open = id === 'moss' || (this.state?.frontierOpen || []).includes(id);
    if (id === 'moss') this.liftMoss();
    const c = open ? { lake: LAKE, meadow: MEADOW, moss: MOSS.look }[id] : { i: z.sign.i + 0.5, j: z.sign.j + 0.5 };
    if (c) this.focusPoint(iso.x(c.i, c.j), iso.y(c.i, c.j) - (open ? 0 : 14) + (lift && !open ? (H / 1.8) * 0.27 : 0), open ? 1.2 : 1.8);
  }
  // 🏠 농가로 화면 이동 (증축 잔치를 '나중에'로 닫았을 때 어디 있는지 보여 줌)
  focusHouse() {
    const sp = this.sp[this.bldArt('house')], x = iso.x(HOUSE.i, HOUSE.j), y = iso.y(HOUSE.i, HOUSE.j);
    this.focusPoint(x - (sp ? sp.ax - sp.w / 2 : 0), y - (sp ? sp.ay * 0.45 : 30), 1.6);
  }
  // 장식 하나로 화면 이동 (😣 답답한 목장·닭장 '보러 가기')
  focusDecor(uid) {
    const d = this.state?.decor?.find((x) => x.uid === uid);
    if (!d) return;
    const c = centerOf(d);
    this.focusPoint(iso.x(c.i, c.j), iso.y(c.i, c.j) - 20, 1.8);
  }
  // 🐾 펫 목록에서 고른 펫의 집으로 (🌳 세계수 전설 동물은 세계수)
  focusPetHome(uid) {
    const decor = this.state?.decor || [];
    const d = decor.find((x) => x.uid === uid) || (String(uid).startsWith('tree-') ? decor.find((x) => x.id === 'world-tree') : null);
    if (d) this.focusDecor(d.uid);
  }
  // 🐾 펫 보기: 지금 그 펫이 있는 곳으로 가서 따라감 + 하트 퐁퐁 (어디 있는지 보이게)
  focusPet(uid) {
    if (![...(this.pets?.values() || [])].some((o) => o.uid === uid)) return false;
    this.follow = { pet: uid, t: 0, z0: this.cam.z };
    this.petReact(uid, 'pat');
    return true;
  }
  // 🟫 지금 코인으로 넓힐 수 있는 두 칸: 바닥에 금빛 칸과 ＋ / 위(top)에 값 (app.js 가 growSpot 을 채움)
  drawGrowSpot(top) {
    const ctx = this.ctx, g = this.growSpot, cs = [g.at, g.at + 1].filter((n) => n < FP * FIELDS.length).map((n) => plotIJ(n));
    if (!cs.length) return;
    if (top) { const a = cs[0], b = cs.at(-1); return this.drawCoinPill(iso.x((a.i + b.i + 1) / 2, (a.j + b.j + 1) / 2), iso.y((a.i + b.i + 1) / 2, (a.j + b.j + 1) / 2) - 13 + Math.sin(this.t * 2.4) * 0.6, g.text, 13); }
    const pulse = 0.5 + Math.sin(this.t * 3) * 0.5;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const { i, j } of cs) {
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      ctx.beginPath(); ctx.moveTo(x, y - 5.6); ctx.lineTo(x + 11.2, y); ctx.lineTo(x, y + 5.6); ctx.lineTo(x - 11.2, y); ctx.closePath();
      ctx.fillStyle = `rgba(255, 206, 84, ${0.42 + pulse * 0.22})`; ctx.fill();
      ctx.strokeStyle = `rgba(178, 116, 30, ${0.6 + pulse * 0.35})`; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3.2, y); ctx.lineTo(x + 3.2, y); ctx.moveTo(x, y - 3.2); ctx.lineTo(x, y + 3.2);
      ctx.strokeStyle = '#7a4a1c'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }
  // 🌱 심기 모드 구획 표시: 바닥(under) — 마우스가 올라간 구획(또는 '모든 밭')을 밝게 채움 /
  // 위(top) — 모든 구획 테두리를 깜빡이는 점선으로, 올라간 구획은 굵은 실선 (울타리·작물에 가리지 않게 맨 나중에)
  drawPlantFields(top) {
    const ctx = this.ctx, nf = Math.min(FIELDS.length, Math.ceil((this.state?.plots.length || 0) / FP)), pulse = 0.5 + Math.sin(this.t * 4) * 0.5;
    ctx.save();
    for (let k = 0; k < nf; k++) {
      const f = FIELDS[k], on = this.plantAll || (!this.oneCell && k === this.plantField), m = this.toolMarks?.[k];
      if (!top && !on && !m?.on) continue;
      const c = [[f.i, f.j], [f.i + FN, f.j], [f.i + FN, f.j + FN], [f.i, f.j + FN]].map(([a, b]) => [iso.x(a, b), iso.y(a, b)]);
      ctx.beginPath(); ctx.moveTo(...c[0]); for (const q of c.slice(1)) ctx.lineTo(...q); ctx.closePath();
      if (!top) { ctx.fillStyle = m?.no && !m.on ? 'rgba(70, 60, 50, .34)' : m && !m.on ? `rgba(255, 255, 255, ${0.24 + pulse * 0.12})` : `rgba(255, 230, 120, ${0.3 + pulse * 0.15})`; ctx.fill(); continue; } // 농기구: 켜진 밭은 금빛 · 못 쓰는 밭은 어둡게
      ctx.setLineDash(on ? [] : [3, 2]);
      ctx.lineJoin = 'round';
      if (m?.on) ctx.setLineDash([]);
      ctx.strokeStyle = m?.no && !m.on ? `rgba(150, 140, 125, ${on ? 0.95 : 0.6})` : on || m?.on ? 'rgba(255, 238, 150, .95)' : `rgba(255, 244, 200, ${0.45 + pulse * 0.35})`;
      ctx.lineWidth = on || m?.on ? 1.6 : 0.9;
      ctx.stroke();
    }
    const n = this.oneCell && !this.plantAll ? this.plantCell : -1;
    if (n >= 0 && this.state?.plots[n]) { // '한 칸': 올라간 그 칸만
      const { i, j } = plotIJ(n), no = this.toolMarks && this.cellTip?.(n)?.no;
      ctx.beginPath(); [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].forEach(([a, b], q) => ctx[q ? 'lineTo' : 'moveTo'](iso.x(a, b), iso.y(a, b))); ctx.closePath();
      if (top) { ctx.setLineDash([]); ctx.lineJoin = 'round'; ctx.lineWidth = 1.4; ctx.strokeStyle = no ? 'rgba(150, 140, 125, .95)' : 'rgba(255, 238, 150, .98)'; ctx.stroke(); }
      else { ctx.fillStyle = no ? 'rgba(70, 60, 50, .4)' : `rgba(255, 230, 120, ${0.4 + pulse * 0.2})`; ctx.fill(); }
    }
    ctx.restore();
  }
  // 든 농기구로 본 이 밭: 늘 보이는 말 · 올리면 누르면 될 일. 눈·노을빛에 바래지 않게 맨 나중에 그림
  drawFieldLabels(v) {
    if (!this.toolMarks || this.edit) return;
    const nf = Math.min(FIELDS.length, Math.ceil((this.state?.plots.length || 0) / FP)), z = (this.cssScale || 2.5) * this.cam.z;
    for (let k = 0; k < nf; k++) {
      const f = FIELDS[k], m = this.toolMarks[k], label = m && (this.plantAll || (!this.oneCell && k === this.plantField) ? m.tip : m.tag), x = iso.x(f.i + FN / 2, f.j + FN / 2);
      if (!label) continue;
      let y = iso.y(f.i + FN / 2, f.j + FN / 2) - 4;
      if (label.includes('\n')) { const h = this.pillBox(x, y, label, 14).h; y = Math.max(iso.y(f.i, f.j) - h * 0.35, v.y + 100 / z + h / 2); } // 여러 줄은 손에 든 농기구에 안 가리게 밭 위쪽 모서리에 (위 메뉴 아래로)
      this.drawPill(x, y, label, m.no && !m.on ? true : m.on && !m.rest ? 'good' : false, 14);
    }
    const c = this.oneCell && !this.plantAll && this.plantCell >= 0 && this.state?.plots[this.plantCell] ? this.cellTip?.(this.plantCell) : null, q = c && this.plotCenter(this.plantCell);
    if (c) this.drawPill(q.x, q.y + 8 + 13 / z, c.tip, c.no ? true : c.on ? 'good' : false, 14);
  }
  // 밭 칸 하나로 화면 이동 (🟫 '밭부터 넓히기': 덜 넓힌 구획으로)
  focusPlot(n) {
    const c = this.plotCenter(n);
    this.focusPoint(c.x, c.y, 1.6);
  }
  focusPoint(x, y, z = 1.8) {
    this.follow = { pt: { x, y }, t: 0, z0: Math.max(this.cam.z, z) };
  }
  boardAt(e) {
    if (this.edit) return false;
    const p = this.toLocal(e);
    return (this.state?.decor || []).some((d) => {
      if (d.id !== 'order-board') return false;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      return Math.abs(p.x - x) < 9.5 * BK && p.y > y - 24 * BK && p.y < y + 1.5;
    });
  }
  // 창고 옆 재고 상자를 그리기 목록에 넣음
  pushBarnYard(draw, inView) {
    const s = this.state, cap = s.stockCap;
    const stock = Object.entries(s.stock || {}).filter(([id, n]) => n > 0 && !(s.cellarCap && id.startsWith('prem-'))).sort((a, b) => b[1] - a[1]); // 🍷 저장고가 있으면 특등급은 저장고 몫이라 상자에서 뺌
    const total = stock.reduce((a, [, n]) => a + n, 0);
    // 상자 수: 채운 만큼 (조금이라도 있으면 1개). 작물마다 개수 비율로 나눔 (많은 작물부터)
    const crates = total ? Math.max(1, Math.min(CRATES_MAX, Math.ceil((total / cap) * CRATES_MAX))) : 0;
    const kinds = [];
    let left = crates;
    stock.forEach(([id, n], k) => {
      const want = k === stock.length - 1 ? left : Math.max(1, Math.round((n / total) * crates));
      for (let m = 0; m < Math.min(want, left); m++) kinds.push(id);
      left -= Math.min(want, left);
    });
    kinds.forEach((id, k) => {
      const [t, out] = CRATE_SPOTS[k % CRATE_SPOTS.length], up = k >= CRATE_SPOTS.length;
      const p = sideOf(BARN, t, out), x = iso.x(p.i, p.j), y = iso.y(p.i, p.j);
      if (inView(x, y)) draw.push({ base: y + (up ? 0.01 : 0), f: () => this.drawCrate(x, y - (up ? 5.2 : 0), id) });
    });
  }
  // 예약 팻말: 작은 말뚝에 작물 그림이 든 동그란 표
  // 알아서 심기 칸 표시: 땅에 놓인 작은 노란 동그라미 + 🤖
  // (자동 파종 멈춘 칸도 같은 모양에 ✋)
  // ✨ 특등급 작물 반짝이: 칸마다 위상이 달라 밭 전체가 한꺼번에 깜빡이지 않음
  // ⚡ 풀가동 칸: 금빛 불꽃 셋이 엇박으로 짧은 꼬리를 끌며 빠르게 솟음 + 칸 바닥이 따뜻하게 숨 쉬듯
  // (물비료의 연두 거품과 헷갈리지 않게 금빛 · 눈·유리 같은 밝은 바탕에서도 보이게 보통 겹치기)
  drawRush(x, y, n) {
    const ctx = this.ctx, t = this.t;
    ctx.save();
    const br = 0.12 + 0.06 * Math.sin(t * 4 + n);
    const g0 = ctx.createRadialGradient(x, y, 0, x, y, 12);
    g0.addColorStop(0, `rgba(255,196,60,${br})`); g0.addColorStop(1, 'rgba(255,196,60,0)');
    ctx.fillStyle = g0; ctx.beginPath(); ctx.ellipse(x, y, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const u = (t * 1.3 + k / 3 + n * 0.137) % 1, ox = Math.sin(n * 7.3 + k * 2.1) * 8, a = Math.sin(u * Math.PI);
      const px = x + ox, py = y + 1 - u * 20, len = 3.2;
      ctx.globalAlpha = a;
      ctx.strokeStyle = 'rgba(214,140,20,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px, py + len); ctx.lineTo(px, py); ctx.stroke();
      ctx.strokeStyle = '#ffe58a'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(px, py + len * 0.8); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(px, py, 0.75, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  drawPremium(x, y, n) {
    const ctx = this.ctx, ph = n * 1.7;
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const a = this.t * 1.6 + ph + k * 2.1, tw = Math.max(0, Math.sin(this.t * 3 + ph + k * 2.4));
      if (tw < 0.05) continue;
      const sx = x + Math.cos(a) * 6.5, sy = y - 6 + Math.sin(a) * 2.6 - k * 2.5, r = 0.9 + tw * 1.5;
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); // 4갈래 별
      ctx.moveTo(sx, sy - r * 2); ctx.lineTo(sx + r * 0.45, sy - r * 0.45); ctx.lineTo(sx + r * 2, sy); ctx.lineTo(sx + r * 0.45, sy + r * 0.45);
      ctx.lineTo(sx, sy + r * 2); ctx.lineTo(sx - r * 0.45, sy + r * 0.45); ctx.lineTo(sx - r * 2, sy); ctx.lineTo(sx - r * 0.45, sy - r * 0.45); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd34d'; ctx.globalAlpha = tw * 0.5;
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  drawAutoMark(x, y, icon = '🤖', fill = '#ffd36a', edge = '#8a5a12', alpha = 1) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y + 0.6, 2.6, 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fill; ctx.strokeStyle = edge; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.arc(x, y - 1.4, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '3px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icon, x, y - 1.25);
    ctx.restore();
  }
  // ghost: 예약은 아니고 기억한 작물(반투명·작게), lack: 모자란 자원 표시 (깜빡이는 작은 표)
  drawReserve(x, y, crop, preview, { ghost = false, lack = '' } = {}) {
    const ctx = this.ctx;
    ctx.save();
    if (ghost) { ctx.translate(x, y); ctx.scale(0.8, 0.8); ctx.translate(-x, -y); ctx.globalAlpha = 0.55; }
    if (preview) ctx.globalAlpha = 0.75 + Math.sin(this.t * 8) * 0.2;
    ctx.fillStyle = '#7a4c24'; ctx.fillRect(x - 0.35, y - 6, 0.7, 6);
    ctx.beginPath(); ctx.arc(x, y - 7.5, 3, 0, Math.PI * 2);
    ctx.fillStyle = preview ? '#fff2b8' : '#fffaf0'; ctx.fill();
    ctx.lineWidth = 0.45; ctx.strokeStyle = '#6a3d12'; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 7.5, 3, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y - 5.6); ctx.scale(0.3, 0.3);
    this.drawSprite(`crop-${crop}-4`, 0, 0);
    ctx.restore();
    if (lack) {
      ctx.save();
      ctx.globalAlpha = 0.65 + Math.sin(this.t * 4) * 0.35;
      const bx = x + (ghost ? 2.6 : 3.1), by = y - (ghost ? 8.2 : 9.6);
      ctx.fillStyle = '#fff4d6'; ctx.strokeStyle = '#b5522c'; ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.arc(bx, by, 1.55 + (lack.length > 2 ? 0.5 : 0), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = `${lack.length > 2 ? 1.5 : 2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lack, bx, by + 0.1);
      ctx.restore();
    }
  }
  // 🪧 구획 팻말: 기둥 하나에 나무판, 판 위에 다 자란 작물 그림
  drawFieldSign(x, y, crop, tall = false, preview = false) {
    const ctx = this.ctx, w = 5.2, lift = tall ? 7.2 : 0, top = y - 12.2 - lift, bot = y - 5.4 - lift;
    ctx.save();
    if (preview) ctx.globalAlpha = 0.7 + Math.sin(this.t * 5) * 0.3; // 미리보기: 깜빡임
    ctx.lineWidth = 0.4; ctx.strokeStyle = '#4a2a10'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#7a4c24'; ctx.fillRect(x - 0.6, bot - 0.5, 1.2, y - bot + 0.5); ctx.strokeRect(x - 0.6, bot - 0.5, 1.2, y - bot + 0.5); // 기둥
    ctx.beginPath(); ctx.roundRect(x - w, top, w * 2, bot - top, 1.1);
    ctx.fillStyle = '#c98f52'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,52,20,.45)'; ctx.lineWidth = 0.25; // 판자 이음매
    ctx.beginPath(); ctx.moveTo(x - w + 0.6, (top + bot) / 2); ctx.lineTo(x + w - 0.6, (top + bot) / 2); ctx.stroke();
    ctx.fillStyle = '#5a3414'; // 못
    for (const dx of [-w + 0.9, w - 0.9]) { ctx.beginPath(); ctx.arc(x + dx, top + 0.9, 0.28, 0, Math.PI * 2); ctx.fill(); }
    if (crop) { // 섞인 구획 = 빈 팻말
      ctx.beginPath(); ctx.roundRect(x - w + 0.4, top + 0.3, w * 2 - 0.8, bot - top - 0.6, 0.8); ctx.clip();
      ctx.translate(x, bot - 0.4); ctx.scale(0.42, 0.42);
      this.drawSprite(`crop-${crop}-4`, 0, 0);
    }
    ctx.restore();
  }
  // 나무 상자 (위에 그 작물이 소복이)
  drawCrate(x, y, crop) {
    const ctx = this.ctx, w = 5.2, h = 2.6, H = 5;
    ctx.save();
    ctx.lineWidth = 0.35; ctx.strokeStyle = '#4a2c14'; ctx.lineJoin = 'round';
    const face = (pts, c) => { ctx.beginPath(); pts.forEach(([a, b], k) => (k ? ctx.lineTo(x + a, y + b) : ctx.moveTo(x + a, y + b))); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
    face([[-w, -h], [0, 0], [0, -H], [-w, -h - H]], '#a8703c');
    face([[0, 0], [w, -h], [w, -h - H], [0, -H]], '#8a5a2c');
    face([[0, -H], [w, -h - H], [0, -2 * h - H], [-w, -h - H]], '#6b4422');
    // 판자 줄
    ctx.strokeStyle = 'rgba(74,44,20,.6)'; ctx.lineWidth = 0.25;
    ctx.beginPath(); ctx.moveTo(x - w, y - h - H / 2); ctx.lineTo(x, y - H / 2); ctx.lineTo(x + w, y - h - H / 2); ctx.stroke();
    // 작물: 상자 위에 작게
    ctx.translate(x, y - H - h + 1.6); ctx.scale(0.36, 0.36);
    this.drawSprite(`crop-${crop}-4`, -4, 0);
    this.drawSprite(`crop-${crop}-4`, 4, 0.5);
    ctx.restore();
  }
  // 주문 게시판 덧그림: 판자 면에 주문마다 종이 한 장. 납품할 수 있는 주문이 있으면 지붕 위에 통통 튀는 '!'
  // 누른 게시판: 0.5초 동안 밑동을 기준으로 납작해졌다 늘어나며 통통 (그 위 종이도 같이)
  boardPokeAmt() { const k = this.boardPoke == null ? 1 : (this.t - this.boardPoke) / 0.5; return k >= 1 ? 0 : 1 - k; }
  poked(d, x, y, draw) {
    const a = d.id === 'order-board' ? this.boardPokeAmt() : 0;
    if (!a) return draw();
    const w = Math.sin((1 - a) * Math.PI * 3) * a; // 줄어드는 출렁임
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y); ctx.scale(1 + 0.07 * w, 1 - 0.1 * w); ctx.translate(-x, -y);
    draw();
    ctx.restore();
  }
  drawBoardNotes(x, y, orders, flip) {
    const ctx = this.ctx, m = flip ? -1 : 1, flap = this.boardPokeAmt(); // 누르면 종이 끝이 펄럭
    // 판자 면 (그림 기준 논리 px, 앵커에서): 왼쪽 위·오른쪽 위·왼쪽 아래
    const TL = [-4.05 * BK, -10.95 * BK], TR = [4.85 * BK, -15.2 * BK], BL = [-4.05 * BK, -3.35 * BK];
    const at = (u, v) => [x + m * (TL[0] + u * (TR[0] - TL[0]) + v * (BL[0] - TL[0])), y + TL[1] + u * (TR[1] - TL[1]) + v * (BL[1] - TL[1])];
    const SPOTS = [[0.1, 0.14], [0.55, 0.1], [0.32, 0.5], [0.72, 0.46]];
    orders.slice(0, 4).forEach((o, k) => {
      const [u, v] = SPOTS[k], pw = 0.24, ph = 0.4, tw = (k % 2 ? -0.025 : 0.02);
      const fl = flap * Math.sin(this.t * 38 + k * 1.7) * 0.05; // 아래 두 모서리만 들썩
      const p = [at(u, v + tw), at(u + pw, v - tw), at(u + pw + fl, v + ph - tw - Math.abs(fl)), at(u + fl, v + ph + tw - Math.abs(fl))];
      ctx.save();
      ctx.beginPath(); p.forEach(([a, b], n) => (n ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath();
      ctx.fillStyle = o.ready ? '#fff3b0' : '#fbf3e2'; ctx.fill();
      ctx.lineWidth = 0.22; ctx.strokeStyle = '#8a6a44'; ctx.stroke();
      // 글줄
      ctx.strokeStyle = 'rgba(80,60,40,.55)'; ctx.lineWidth = 0.18;
      for (const lv of [0.35, 0.55, 0.75]) {
        const [a1, b1] = at(u + pw * 0.18, v + ph * lv), [a2, b2] = at(u + pw * 0.82, v + ph * lv);
        ctx.beginPath(); ctx.moveTo(a1, b1); ctx.lineTo(a2, b2); ctx.stroke();
      }
      // 압정
      const [qx, qy] = at(u + pw / 2, v + ph * 0.12);
      ctx.fillStyle = o.ready ? '#3fae4a' : '#d33a31';
      ctx.beginPath(); ctx.arc(qx, qy, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    if (orders.some((o) => o.ready)) {
      const b = Math.abs(Math.sin(this.t * 3.2)) * 1.6;
      ctx.save();
      ctx.translate(x, y - 24 * BK - b);
      ctx.fillStyle = '#ffd84a'; ctx.strokeStyle = '#6a3d12'; ctx.lineWidth = 0.5;
      ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6a3d12'; ctx.fillRect(-0.4, -1.8, 0.8, 2.3); ctx.beginPath(); ctx.arc(0, 1.3, 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // 마우스 아래 동물 (발 위치 기준 그림이 차지하는 대략의 상자). 여럿이면 앞(아래)에 있는 것
  // 마우스 아래 Claude 세션 일꾼 (직접 일하러 나온 'me' 는 세션이 없어서 제외). 여럿 겹치면 앞(아래)쪽
  drawPickRing(x, y) {
    const ctx = this.ctx, a = 0.65 + Math.sin(this.t * 6) * 0.25;
    ctx.save();
    ctx.strokeStyle = `rgba(255,236,140,${a})`; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(x, y, 6.2, 2.6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  workerAt(e) {
    const p = this.toLocal(e);
    let best = null;
    for (const f of this.crew.values()) {
      if (f.key === 'me') continue;
      const x = iso.x(f.i, f.j), y = this.gy(f.i, f.j), dx = p.x - x, dy = p.y - y;
      if (Math.abs(dx) < 7.5 && dy > -22 && dy < 3 && (!best || y > best.y)) best = { f, y };
    }
    return best?.f || null;
  }
  // 펫이 그려진 자리 (개집 안에서 자면 문 자리)
  petXY(g) {
    return { x: g.scr ? g.scr.x : g.inside && g.inXY ? g.inXY.x : iso.x(g.i, g.j), y: g.scr ? g.scr.y : g.inside && g.inXY ? g.inXY.y + 1 : this.gy(g.i, g.j) - (g.lift || 0) - (g.airZ || 0) };
  }
  // 🐾 누른 곳이 반려동물 집 그림이면 그 집 (꾸미기 중엔 없음)
  petHomeAt(e) {
    if (this.edit || !this.petOf) return null;
    const p = this.toLocal(e);
    let best = null, base = -Infinity;
    for (const d of this.state?.decor || []) {
      if (!this.petOf[d.id] || this.homeEmpty(d)) continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      if (y > base && this.spriteHit(artOf(d), x, y, d.flip, p.x, p.y)) { best = d; base = y; }
    }
    return best;
  }
  petAt(e) {
    if (!this.pets) return null;
    const p = this.toLocal(e);
    let best = null;
    for (const g of this.pets.values()) {
      if (!g.uid || g.riding || g.bathing) continue;
      const { x, y } = this.petXY(g);
      const dx = p.x - x, dy = p.y - y;
      const tall = PETS[g.kind].tall || 11;
      if (Math.abs(dx) < tall / 2 && dy > -tall && dy < 2 && (!best || y > best.y)) best = { g, y };
    }
    return best?.g || null;
  }
  // 쓰다듬기·간식·선물 받기 반응: 하던 일을 멈추고 꼬리를 흔들며 하트가 퐁퐁
  // 🎁 선물 모두 받기: 화면에 있는 그 펫이 기뻐하고, 머리 위로 반짝이와 받은 것이 떠오름 (없으면 false)
  petGiftFx(uid, label) {
    for (const g of this.pets?.values() || []) {
      if (g.uid !== uid) continue;
      this.petReact(uid, 'gift');
      const x = iso.x(g.i, g.j), y = this.gy(g.i, g.j);
      for (let k = 0; k < 10; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 14, y: y - 12 - Math.random() * 10, life: 0.9, d: k * 0.03 });
      this.float(label, x, y - 26, '#ffe58a');
      return true;
    }
    return false;
  }
  petReact(uid, kind) {
    for (const g of this.pets?.values() || []) {
      if (g.uid !== uid) continue;
      Object.assign(g, { tgt: null, hunt: null, lift: 0, pose: 'wag', wait: kind === 'treat' ? 3.5 : 2.5, react: { kind, t: this.t } });
      if (PETS[g.kind].hopUp) { if (g.roof?.ph === 'wake' || this.foxHold) return Object.assign(g, { pose: 'nap', react: null }); if (g.roof) g.seq = 2; } // 🌙 긴 잠에서 깨는 중이면 그대로 · 방석에서 자다 깨면 발을 핥음
      const D = PETS[g.kind]; // 🐢 거북이: 건드리면 껍질 속에 쏙 (기다림 없이 바로)
      if (kind === 'pat' && D.patSeq != null) Object.assign(g, { seq: D.patSeq, nextSeq: null, wagAt: this.t - D.actRest, wait: D.actSeqs[D.patSeq].reduce((a, [, s]) => a + s, 0) + 0.3 });
    }
  }

  // 집 창문 몇 개 켤지: 기본 HOUSE_LIT_BASE + 오늘 밤 일한 15분마다 하나. 바뀌면 초당 0.5개씩 서서히 (새 창이 깜빡이며 켜짐)
  houseLit(dt, lateSec, max) {
    const want = Math.min(max, HOUSE_LIT_BASE + Math.floor(lateSec / (15 * 60)));
    if (this.litN == null) this.litN = want;
    this.litN += Math.max(-dt * 0.5, Math.min(dt * 0.5, want - this.litN));
    return this.litN;
  }
  // 일꾼 손에 든 랜턴 (손 위치 x, y 에 매달려 ang 만큼 흔들림)
  drawLantern(x, y, ang, a) {
    const ctx = this.ctx;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(ang); ctx.scale(LANTERN_K, LANTERN_K);
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.moveTo(0, -0.2); ctx.lineTo(0, 0.9); ctx.stroke(); // 고리
    ctx.fillStyle = '#4a3122';
    ctx.beginPath(); ctx.moveTo(-0.65, 0.8); ctx.lineTo(0.65, 0.8); ctx.lineTo(1.15, 1.6); ctx.lineTo(-1.15, 1.6); ctx.closePath(); ctx.fill(); ctx.stroke(); // 뚜껑
    const fl = 0.85 + Math.sin(this.t * 11 + x) * 0.08;
    ctx.fillStyle = `rgba(255,${Math.round(200 * fl)},90,1)`; ctx.fillRect(-0.95, 1.6, 1.9, 2.3); // 유리 속 불빛
    ctx.fillStyle = '#fff4c4'; ctx.beginPath(); ctx.ellipse(0, 2.85, 0.42, 0.72 * fl, 0, 0, Math.PI * 2); ctx.fill(); // 불꽃
    ctx.strokeRect(-0.95, 1.6, 1.9, 2.3);
    ctx.fillStyle = '#4a3122'; ctx.fillRect(-1.2, 3.9, 2.4, 0.6); ctx.strokeRect(-1.2, 3.9, 2.4, 0.6); // 받침
    ctx.restore();
  }

  // ---------- 시간 ----------
  // ?hour=18.5 로 시각 고정 가능 (해질녘·밤 화면 확인용)
  hourNow() {
    const d = new Date(), q = parseFloat(new URLSearchParams(location.search).get('hour'));
    return Number.isFinite(q) ? q : d.getHours() + d.getMinutes() / 60;
  }
  daylight() {
    const h = this.hourNow();
    if (h >= 7 && h < 17.5) return { night: 0, dusk: 0 };
    if (h >= 17.5 && h < 20) { const k = (h - 17.5) / 2.5; return { night: k, dusk: Math.sin(k * Math.PI) }; }
    if (h >= 5 && h < 7) { const k = 1 - (h - 5) / 2; return { night: k, dusk: Math.sin(k * Math.PI) * 0.6 }; }
    return { night: 1, dusk: 0 };
  }

  // 움직이는 것(일꾼)의 그리기 순서: 건물 영역의 앞쪽(i 나 j 가 건물 끝보다 큼)에 있으면
  // 화면 y 가 건물 앞모서리보다 조금 위여도 건물보다 나중에(앞에) 그림. 판매대 앞을 지나가다 가려지던 문제
  // 여러 칸 장식 옆(앞쪽: i 나 j 가 장식 끝 이상)에서 화면상 그림 폭 안이면 그 장식보다 나중에(앞에) 그릴 깊이
  bigDecorBase(i, j, base) {
    const x = iso.x(i, j);
    for (const d of this.bigDecorNear(x)) {
      const n = footOf(d.id);
      if (!(i >= d.i + n || j >= d.j + n)) continue;
      if (!this.liftAt(i, j) !== !this.decorLift(d)) continue; // 🏞️ 언덕 위와 아래는 서로 앞뒤를 따지지 않음 (높이가 달라 겹쳐 보이는 자리가 다름)
      const cx = iso.x(d.i + n / 2, d.j + n / 2), half = Math.max(iso.x(n, 0) - iso.x(0, 0), (this.sp[artOf(d)]?.w || 0) / 2);
      if (x < cx - half - 2 || x > cx + half + 2) continue;
      base = Math.max(base, iso.y(d.i + n, d.j + n) - 4 + 0.01);
    }
    return base;
  }
  // 화면 x 근처의 여러 칸 장식만 (세로 띠 BIG_BAND px 마다 모아 둠) — 그리는 장식·동물마다 농장의 모든 장식을 훑지 않게. 장식이나 그림이 바뀔 때만 다시 모음
  bigDecorNear(x) {
    const decor = this.state?.decor || [], nSp = this.spCount();
    let M = this.bigBands;
    if (!M || M.decor !== decor || M.nSp !== nSp) {
      M = this.bigBands = { decor, nSp, at: new Map() };
      for (const d of decor) {
        const n = footOf(d.id);
        if (n < 2 || WALKABLE_DECOR.has(d.id)) continue;
        const cx = iso.x(d.i + n / 2, d.j + n / 2), half = Math.max(iso.x(n, 0) - iso.x(0, 0), (this.sp[artOf(d)]?.w || 0) / 2) + 2; // bigDecorBase 가 보는 폭과 같게
        for (let b = Math.floor((cx - half) / BIG_BAND); b <= Math.floor((cx + half) / BIG_BAND); b++) {
          if (!M.at.has(b)) M.at.set(b, []);
          M.at.get(b).push(d);
        }
      }
    }
    return M.at.get(Math.floor(x / BIG_BAND)) || [];
  }
  // 불러온 그림 수 (한 장면에 한 번만 셈 — 선로 칸·장식마다 물어봄)
  spCount() {
    const C = this.spCounted;
    if (C && C.t === this.t && C.sp === this.sp) return C.n;
    const n = Object.keys(this.sp || {}).length;
    this.spCounted = { t: this.t, sp: this.sp, n };
    return n;
  }
  actorBase(i, j, y) {
    let base = y + this.liftAt(i, j); // 🏞️ 언덕 위에 올려 그린 y 를 받아도 정렬은 평지 자리 기준
    for (const b of Object.values(BLD)) {
      const front = i >= b.i + b.w || j >= b.j + b.d;
      if (!front) continue;
      // 화면에서 건물과 겹칠 만큼 가까울 때만 (멀리 있는 건물 때문에 순서가 꼬이지 않게)
      const bx0 = iso.x(b.i, b.j + b.d), bx1 = iso.x(b.i + b.w, b.j), x = iso.x(i, j);
      if (x < bx0 - 8 || x > bx1 + 8) continue;
      base = Math.max(base, iso.y(b.i + b.w, b.j + b.d) - 4 + 0.01);
    }
    // 여러 칸 장식(북극곰 눈굴·여신상 등)도 같은 규칙: 그림이 발자국보다 넓어 옆으로 삐져나오므로,
    // 앞쪽(i 나 j 가 장식 끝 이상)이면서 화면에서 그림 폭 안이면 장식보다 나중에(앞에) 그림. 옆을 지나는 동물이 그림 아래에 묻히던 문제
    base = this.bigDecorBase(i, j, base);
    // 🏡 온실 앞벽 바깥(문간 앞·울타리 쪽)에 선 일꾼·동물: 화면에서 온실과 겹치면 앞벽 전체보다 나중에 (옆 띠가 얼굴을 덮지 않게)
    for (const gf of (this.state?.greenhouses || []).map((k) => FIELDS[k]).filter(Boolean)) {
      const r = GLASS.fp / 2, fi = gf.i + FN / 2 + r + GLASS.di, fj = gf.j + FN / 2 + r;
      if ((i >= fi - 0.05 || j >= fj - 0.05) && i > fi - GLASS.fp - 0.6 && j > fj - GLASS.fp - 0.6 && i < fi + 1.2 && j < fj + 1.2) {
        // 앞벽 바로 앞(1.2칸 안)만, 몸 폭(±11)에 걸친 앞벽 띠보다 살짝 나중에 — 온실 전체 앞으로 끌어올리면 옆 아치·장식 위로 그려짐
        const dx = Math.abs(iso.x(i, j) - iso.x(fi, fj)), half = GLASS.fp * 16;
        if (dx < half + 10) base = Math.max(base, iso.y(fi, fj) - Math.max(0, dx - 11) / 2 + 0.01);
      } else if (i > fi - GLASS.fp - 0.3 && j > fj - GLASS.fp - 0.3 && i < fi && j < fj) {
        // 온실 안: 그림 폭(±9)에 걸친 뒷겹 띠(뒤 받침·뒷벽)보다 나중에 — 마름모 위쪽 두 변의 받침이 일꾼을 덮지 않게
        const dx = iso.x(i, j) - iso.x(fi, fj), far = Math.min(GLASS.fp * 16, Math.abs(dx) + 9);
        base = Math.max(base, iso.y(fi, fj) - GLASS.fp * 16 + far / 2 + 0.21);
      }
    }
    // 🌉 다리 바로 앞·뒤(겨울 얼음 위·둑)에 선 일꾼·동물: 칸 가운데 한 점으로 순서를 정하면 기둥 모서리 가까이서 섞임
    // → 앞이면 그 다리의 앞 난간·기둥보다 나중에(머리를 덮지 않게), 뒤면 교각·바닥판·뒤 난간보다 먼저(난간 위로 나오지 않게)
    for (const run of this.bridgeRuns || []) {
      const u = run.ax === 'i' ? i : j, p = run.ax === 'i' ? j : i;
      if (u < run.u0 - 0.6 || u > run.u0 + run.n + 0.6) continue;
      const k0 = Math.floor(u - run.u0);
      if (p >= run.w + 1 && p <= run.w + 2.5) base = Math.max(base, OY + 8 * (run.u0 + Math.max(0, Math.min(run.n, k0 + 1)) + run.w + 1.5) + 0.01); // 옆(큰 쪽) 모서리 기둥까지
      else if (p < run.w && p >= run.w - 1.5) base = Math.min(base, OY + 8 * (run.u0 + Math.max(0, Math.min(run.n, k0 - 1)) + run.w - 1) - 0.31); // 옆(작은 쪽) 칸 교각보다도 먼저
    }
    return base;
  }
  // ---------- 길찾기 ----------
  // 지나갈 수 없는 칸: 건물 바닥, 물(다리·디딤돌 칸 빼고), 장식 소품(디딤돌처럼 밟고 지나가는 것 빼고).
  // 밭 안은 걸을 수 있지만 울타리를 넘을 수는 없다 → crossOK 가 문으로만 드나들게 함
  blockedTile(i, j) {
    if (this.decorBlock?.has(`${i},${j}`)) return true;
    const frozen = this.season === 'winter' && !mossAt(i, j); // ❄️ 겨울엔 물길·호수가 얼어 그 위로 걸어 다님
    if (isLakeOpen() && inCliffStream(i, j) && !frozen && !BRIDGES[`${i},${j}`]) return true; // 🏞️ 능선 위 물길: 다리로만 건넘 (절벽 벽은 fenceBlocks 가 막음)
    if (!frozen && isLake(i, j) && !BRIDGES[`${i},${j}`]) return true; // 호수: 다리를 놓은 칸으로만 건넘
    if (!frozen && this.groundAt(i, j) === 'water' && !this.stoneAt?.has(`${i},${j}`) && !BRIDGES[`${i},${j}`]) return true; // 물길: 디딤돌·다리를 놓은 칸으로만 건넘
    return Object.values(BLD).some((b) => i + 1 > b.i + 0.15 && i < b.i + b.w - 0.15 && j + 1 > b.j + 0.15 && j < b.j + b.d - 0.15);
  }
  // 칸 중심을 따라 막힌 칸을 돌아가는 길 (BFS, 출발·도착 주변 상자 안에서만). 못 찾으면 null
  findPath(from, to) {
    const si = Math.floor(from.i), sj = Math.floor(from.j), gi = Math.floor(to.i), gj = Math.floor(to.j);
    if (si === gi && sj === gj) return [];
    this.decorBlock = decorBlockSet(this.state?.decor);
    this.archAt = archMap(this.state?.decor);
    this.stoneAt = this.stoneCrossings();
    const pad = 12, i0 = Math.min(si, gi) - pad, i1 = Math.max(si, gi) + pad;
    // 🏞️ 언덕 위아래를 오가면 동쪽 끝 비탈까지 돌아가야 하니 그쪽까지 넓게 찾음
    const updown = isLakeOpen() && behindCliff(si, sj) !== behindCliff(gi, gj);
    const j0 = Math.min(sj, gj, updown ? CLIFF.j0 - 3 : Infinity) - pad, j1 = Math.max(sj, gj) + pad;
    const W2 = i1 - i0 + 1, key = (i, j) => (j - j0) * W2 + (i - i0);
    const prev = new Map([[key(si, sj), -1]]);
    const q = [[si, sj]];
    // 막힌 칸에 서 있으면(겨울이 끝나 녹은 얼음 위 등) 막힌 칸끼리는 이어 걸어 가장 가까운 땅으로 나옴 — 한 번 땅에 오르면 다시 안 들어감
    const stranded = this.blockedTile(si, sj);
    for (let h = 0; h < q.length; h++) {
      const [i, j] = q[h];
      if (i === gi && j === gj) break;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, c = j + dj;
        if (a < i0 || a > i1 || c < j0 || c > j1 || prev.has(key(a, c))) continue;
        if (!(a === gi && c === gj) && this.blockedTile(a, c) && !(stranded && this.blockedTile(i, j))) continue; // 도착 칸은 막혀 있어도 들어감 (문 앞 등)
        if (!crossOK(i, j, a, c)) continue; // 울타리는 문으로만
        if (!this.archOK(i, j, a, c)) continue; // 아치는 입구로만
        prev.set(key(a, c), key(i, j));
        q.push([a, c]);
      }
    }
    if (!prev.has(key(gi, gj))) return null;
    const out = [];
    for (let k = key(gi, gj); k !== key(si, sj); k = prev.get(k)) out.push({ i: i0 + (k % W2) + 0.5, j: j0 + Math.floor(k / W2) + 0.5 });
    out.reverse();
    out.pop(); // 마지막 칸 중심 대신 실제 목표로 바로 감
    // 같은 줄로 이어지는 중간 점은 빼서 매끄럽게 (꺾이는 곳만 남김)
    return out.filter((p, n) => {
      const a = out[n - 1], c = out[n + 1];
      return !a || !c || !((a.i === p.i && p.i === c.i) || (a.j === p.j && p.j === c.j));
    });
  }
  // 동물용 길: 칸 중심을 4방향으로 잇는 BFS (pass(i,j): 지나갈 수 있는 칸). 곧장 못 가는 곳을 장식 사이로 돌아가게.
  // 지금 칸 중심 → … → 도착 칸 중심 대신 실제 목표. 꺾이는 곳만 남김. 못 찾거나 max 칸보다 멀면 null
  tilePath(from, to, pass, max = 14) {
    const si = Math.floor(from.i), sj = Math.floor(from.j), gi = Math.floor(to.i), gj = Math.floor(to.j);
    if (si === gi && sj === gj) return null;
    const k = (i, j) => `${i},${j}`, prev = new Map([[k(si, sj), null]]), q = [[si, sj, 0]];
    for (let h = 0; h < q.length; h++) {
      const [i, j, n] = q[h];
      if (i === gi && j === gj) break;
      if (n >= max) continue;
      for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (prev.has(k(a, c)) || !pass(a, c) || fenceBlocks(i, j, a, c)) continue;
        prev.set(k(a, c), [i, j]);
        q.push([a, c, n + 1]);
      }
    }
    if (!prev.has(k(gi, gj))) return null;
    const pts = [];
    for (let p = [gi, gj]; p; p = prev.get(k(p[0], p[1]))) pts.push({ i: p[0] + 0.5, j: p[1] + 0.5 });
    pts.reverse();
    pts[pts.length - 1] = { i: to.i, j: to.j };
    return pts.filter((p, n) => {
      const a = pts[n - 1], c = pts[n + 1];
      return !a || !c || !((a.i === p.i && p.i === c.i) || (a.j === p.j && p.j === c.j));
    });
  }
  // 길(tilePath)을 목표 하나로: 첫 점에 나머지(rest)를 달아 둠. 도착하면 nextLeg 로 다음 점
  static leg(path) { const [first, ...rest] = path; return { ...first, rest }; }
  static nextLeg(t) { return t?.rest?.length ? Scene.leg(t.rest) : null; }
  // 한 걸음이 아치 칸을 드나든다면 그 아치의 통로 방향이어야 함 (옆 벽·기둥으로는 못 지나감)
  archOK(i, j, a, c) {
    const ax = a !== i ? 'i' : 'j';
    for (const k of [`${i},${j}`, `${a},${c}`]) { const t = this.archAt?.get(k); if (t && t !== ax) return false; }
    return true;
  }
  // 아치 안이 목적지면 통로 한가운데 줄로 (벽 속에 서지 않게). 도착 판정도 이 자리로 해야 함 (집 문 앞 아치 등)
  passDest(dest) {
    const t = archMap(this.state?.decor).get(`${Math.floor(dest.i)},${Math.floor(dest.j)}`);
    if (t === 'i') return { ...dest, j: Math.floor(dest.j) + 0.5 };
    if (t === 'j') return { ...dest, i: Math.floor(dest.i) + 0.5 };
    return dest;
  }
  walkTo(f, dest) {
    const start = { i: f.i, j: f.j };
    dest = this.passDest(dest);
    // 지금 칸 중심으로 먼저 맞춘 뒤 칸 길을 따라감 (울타리 선을 비스듬히 가로지르지 않게)
    const path = this.findPath(start, dest);
    if (path === null) { f.tgt = null; f.path = []; f.wait = 1 + Math.random() * 2; return; } // 갈 수 없는 곳: 잠깐 쉬고 다른 데로
    const c0 = { i: Math.floor(f.i) + 0.5, j: Math.floor(f.j) + 0.5 };
    const pts = path.length ? [c0, ...path, dest] : [dest];
    f.tgt = pts.shift();
    f.path = pts;
  }
  updateCrew(dt) {
    this.syncCrew();
    // 마우스를 올려 둔 일꾼은 그 자리에 멈춰 기다림 (밭에서 바삐 오가는 일꾼도 누르기 쉽게). 커서가 가만히 있어도 매 프레임 다시 봄
    const hov = this.lastPtr && !this.edit && !this.drag?.moved ? this.workerAt(this.lastPtr) : null;
    this.hoverWorker = hov?.key ?? null;
    if (hov && this.cv.style.cursor !== 'pointer') this.cv.style.cursor = 'pointer';
    // 서버가 일꾼에게 준 일(수확·파종): 그 일꾼을 그 칸으로. 서버는 걸어갈 시간 뒤에 실제로 한다
    for (const job of this.state?.jobs || []) {
      const w = this.crew.get(job.worker);
      const key = `${job.kind}:${job.plot ?? job.uid}`;
      if (!w || w.goingHome || w.job === key) continue;
      // 🐄🐔 돌보러 가는 중·하트를 띄우는 중이면 다음 일은 기다림 (멀리 있는 목장도 끝까지 가서 돌보는 모습이 보이게 — 서버 일은 그대로 진행)
      if ((w.care != null && this.t - w.careSince < 60) || this.t < (w.caringUntil || 0)) continue;
      w.job = key;
      if (w.angler && this.t < w.angler.until) continue; // 🎣 낚시하러 불려 간 일꾼은 이번 밭일은 건너뜀 (서버는 그대로 수확·파종)
      // 🐄🐔 돌보기: 그 목장·닭장 둘레의 빈 칸 앞에 서서 조금 더 오래 (도착하면 하트) — 둘레가 꽉 막혔으면 가장 가까운 곳까지만
      const stand = job.kind === 'tend' ? this.penStand(job.uid, w) : this.plotStand(job.plot);
      if (!stand) continue;
      w.queue = [stand];
      w.tgt = null;
      w.path = [];
      w.wait = job.kind === 'tend' ? 2.6 : 0.8; // 도착하면 잠깐 서서 일함
      w.care = job.kind === 'tend' ? job.uid : null;
      w.careSince = this.t;
    }
    for (const f of [...this.crew.values()]) this.updateFarmer(f, dt);
    this.quiltTick();
    this.chatter();
  }
  // 🪑 쉼터에 가까이(3칸 안) 앉은 둘이 가끔 수다: 한쪽이 말하고 조금 뒤 다른 쪽이 받음. 낮잠(누운 자리) 중엔 안 함.
  // 4초마다 한 번 살피고, 다른 말풍선이 막 나왔으면 미룸. 한 번 수다 떤 둘은 40초 쉼
  chatter() {
    if (this.edit || this.t < (this.chatAt || 0)) return;
    this.chatAt = this.t + 4;
    if (this.t - (this.lastSay || -99) < 5 || Math.random() < 0.4) return;
    const lying = (f) => { const d = this.state?.decor?.find((x) => x.uid === f.seat.uid); return !!SEATS[d?.id]?.[f.seat.k]?.lie; };
    const sit = [...this.crew.values()].filter((f) => f.seat && !f.goingHome && !(f.chatT > this.t) && !lying(f));
    for (let x = 0; x < sit.length; x++) for (let y = x + 1; y < sit.length; y++) {
      let a = sit[x], b = sit[y];
      if (Math.hypot(a.i - b.i, a.j - b.j) > 3 || (a.guest && b.guest)) continue;
      if (a.guest || (!b.guest && Math.random() < 0.5)) [a, b] = [b, a]; // 손님과 함께면 일꾼(a)이 먼저 말을 걺 · 일꾼끼리는 아무나 먼저
      const [q, r] = pick(b.guest ? SAYINGS.chatGuest : this.chatLines());
      a.chatT = b.chatT = this.t + 40;
      this.say(q, a);
      setTimeout(() => { if (b.seat && !b.goingHome && this.crew.get(b.key) === b) this.say(r, b); }, 2400); // 그사이 일어났거나 집에 가면 대답 없음 (say 가 다른 일꾼을 고르지 않게)
      return;
    }
  }
  // 수다 거리: 늘 하는 이야기 + 지금 계절·날씨·밤에 맞는 이야기 (맞는 게 있으면 그쪽이 더 자주)
  chatLines() {
    const extra = [...(this.season === 'winter' ? SAYINGS.chatWinter : []), ...((this.rain || 0) > 0.5 && this.season !== 'winter' ? SAYINGS.chatRain : []), ...(this.daylight().night > 0.5 ? SAYINGS.chatNight : [])];
    return extra.length && Math.random() < 0.5 ? extra : SAYINGS.chat;
  }
  updateFarmer(f, dt) {
    if (f.key === this.hoverWorker && !f.seat && !f.goingHome) { f.frame = 0; return; }
    const home = this.passDest(f.guest ? guestGate() : door());
    if (!f.tgt) {
      if (f.queue.length) { f.spotKey = null; f.face = null; f.crowded = false; this.walkTo(f, f.queue.shift()); } // 일하러 가면 쉬던 자리를 내놓음
      else if (f.wait > 0) {
        if (f.face) { f.dir = f.face; f.face = null; } // 모닥불 둘레: 불을 바라봄
        if (f.care) { // 🐄🐔 돌보러 와서: 건물 쪽을 보고 하트가 몽글몽글
          const d = this.state?.decor?.find((x) => x.uid === f.care);
          if (d) { const c = centerOf(d); f.dir = Math.abs(c.i - f.i) > Math.abs(c.j - f.j) ? (c.i > f.i ? 'right' : 'left') : (c.j > f.j ? 'down' : 'up'); (this.careFx ||= []).push({ uid: d.uid, t0: this.t }); }
          f.care = null;
          f.caringUntil = this.t + 2.4; // 하트가 다 피어오를 동안 그 자리에
        }
        if (f.quilt) { // 🧺 이불 빨래 앞에 와서: 건조대를 보고 서서 이불을 걷거나 넒 (못 오고 멈췄으면 그냥 둠 — quiltTick 이 30초 뒤 저절로)
          const qd = this.state?.decor?.find((x) => x.uid === f.quilt.uid), q = this.quiltSt?.[f.quilt.uid];
          if (qd && q && !q.anim && Math.hypot(f.i - f.quilt.i, f.j - f.quilt.j) < 0.6) {
            f.dir = qd.flip ? 'left' : 'up';
            const want = this.weatherTarget() <= 0.5;
            if (q.on !== want) { q.anim = { t0: this.t + 0.5, to: want }; this.say(pick(want ? SAYINGS.quiltHung : SAYINGS.quiltTaken), f, true); } // 걷고 너는 그 자리에서 한마디
            q.job = null; f.angler.until = this.t + f.wait + 0.3;
          }
          f.quilt = null;
        }
        if (f.crowded) { f.crowded = false; if (!f.guest && !f.bubble && this.t - this.lastSay > 6 && Math.random() < 0.6) this.say(pick(SAYINGS.crowded), f); }
        // 쉬러 간 곳이 의자 앞이면 앉음 (다른 일꾼이 이미 앉아 있으면 서서 쉼). 앉으면 조금 더 오래 쉼
        const g = f.seatGoal;
        if (g) {
          f.seatGoal = null;
          const taken = [...this.crew.values()].some((o) => o !== f && o.seat?.uid === g.uid && o.seat.k === g.k);
          if (!taken && Math.hypot(f.i - g.i, f.j - g.j) < 0.1) {
            f.seat = { uid: g.uid, k: g.k }; f.seatT = this.t;
            const sd = this.state?.decor?.find((x) => x.uid === g.uid), sid = sd?.id;
            const ride = SEATS[sid]?.[g.k]?.ride; // 🍉 미끄럼틀: 딱 2~3바퀴 타고 처음 자리(걸어온 칸)에서 내림
            if (sid === 'shaved-ice-stand') { const p = iceImg(sd, f.i, f.j); f.ice = { uid: g.uid, k: g.k, at: this.t, ph: 'queue', a: p, b: p, m0: this.t, mT: 0.05, t0: this.t }; f.wait = 120; } // 🍧 줄 서기 → iceStep 이 차례를 봄 (다 먹으면 wait 를 0 으로)
            else if (ride) { const T = ride.reduce((t, q) => t + q.s, 0), laps = SEATS[sid][g.k].laps; f.wait = T * (laps || 2 + (Math.random() < 0.5)) - 0.05;
              if (sid === 'carrot-rocket') (this.rocketRun ||= {})[g.uid] = { t0: this.t }; if (sid === 'pumpkin-carriage') (this.carriageRun ||= {})[g.uid] = { t0: this.t }; if (sid === 'popcorn-cart') (this.popRun ||= {})[g.uid] = { t0: this.t }; if (sid === 'tomato-catapult') (this.targetRun ||= {})[g.uid] = { t0: this.t }; if (sid === 'strawberry-milk-stand') (this.milkRun ||= {})[g.uid] = { t0: this.t }; if (sid === 'blueberry-ufo') (this.ufoRun ||= {})[g.uid] = { t0: this.t, who: f.ai === 'codex' ? 'codex' : 'farmer', hat: f.hat }; /* 🥕 일꾼이 줄 잡을 자리에 서면 로켓도 같은 시계로 */ if (f.angler?.uid === g.uid) f.angler.until = this.t + f.wait + 0.5; } // 불려 온 일꾼은 다 탈 때까지 밭일 안 받음
            else
            f.wait = sid === 'ice-fishing' ? FISH_CALL_SIT : f.wait + (sid === 'hammock' ? 10 + Math.random() * 10 : 4 + Math.random() * 6); // 해먹에선 낮잠이라 더 오래 · 🎣 낚시는 딱 1분 (두세 마리)
            if (sid === 'ice-fishing') { const st = this.fishState(sd), c = centerOf(sd); if (st.bite == null) st.next = this.t + 3 + Math.random() * 5; f.angler = { uid: g.uid, until: this.t + f.wait + 0.5 }; this.fishCall = { id: (this.fishCall?.id || 0) + 1, i: c.i, j: c.j, t: this.t, uid: sd.uid }; } // 앉으면 곧 입질 · 낚시터에 앉은 일꾼은 (불려 왔든 스스로 앉았든) 세션이 다시 일을 시작해도 1분을 다 채우고 일어남 — 밭일은 서버가 그대로 함
          }
        }
        f.wait -= dt; f.frame = 0; return;
      }
      else if (f.goingHome) {
        // 집에 들어가면 사라짐
        if (Math.hypot(f.i - home.i, f.j - home.j) < 0.1) { if (f.guest) this.guestPuff(f); f.bubble?.remove(); f.tag?.remove(); f.screen?.remove(); this.crew.delete(f.key); return; }
        this.walkTo(f, home);
      } else {
        // 쉬는 중(일을 마침·새참)이면 쉴 곳으로만 가서 오래 쉼
        f.wait = f.rest ? 8 + Math.random() * 10 : 2 + Math.random() * 4;
        const spot = this.randomSpot(f.rest || '', f);
        f.seatGoal = spot.seat ? { ...spot.seat, i: spot.i, j: spot.j } : null;
        this.walkTo(f, spot);
        f.spotKey = f.tgt || (Math.hypot(f.i - spot.i, f.j - spot.j) < 0.1) ? spot.key : null; // 이 자리를 맡음 (다른 일꾼이 안 고르게) — 못 가면 안 맡음
        f.face = f.spotKey ? spot.face || null : null;
        f.crowded = !!(f.spotKey && spot.crowded && f.rest); // 쉴 자리가 없어 빈 땅에 서서 쉼 → 도착하면 투덜
        if (f.crowded && !f.guest) this.crowded = { at: Date.now(), decor: this.state?.decor?.length || 0 }; // 화면 '다음 할 일'이 쉼터를 더 놓으라고 (app.js nextGoal)
        if (Math.random() < 0.15 && this.t - this.lastSay > 10) this.say(pick(f.guest ? SAYINGS.guestTalk : SAYINGS.idle), f);
      }
    }
    if (!f.tgt) return; // 갈 길이 없음(울타리에 막힘 등): 잠깐 쉬었다 다시 고름
    f.seat = null; // 걷기 시작하면 일어남
    // ❄️ 언 물길·호수 위: 발을 멈추고 몸을 기울인 채 쭉 미끄러짐(조금 빠르게). 가끔 꽈당 넘어졌다가 일어나서 마저 감
    if (f.fall) { f.fall.t += dt; f.frame = 0; if (f.fall.t < SLIP_FALL_S) return; f.fall = null; }
    f.glide = this.onIce(f.i, f.j);
    if (f.glide && Math.random() < dt * SLIP_RATE) {
      f.fall = { t: 0 }; f.frame = 0;
      if (!f.goingHome && !f.bubble) this.say(pick(SAYINGS.slip), f); // 집에 가는 중엔 say 가 다른 일꾼을 고르므로 말 없이
      return;
    }
    // 격자를 따라 i 먼저, 그다음 j. 화면 기준: +i 오른쪽 아래, -i 왼쪽 위, +j 왼쪽 아래(정면), -j 오른쪽 위(뒷모습)
    const sp = (f.glide ? ICE_GLIDE : 1.6) * dt;
    const di = f.tgt.i - f.i, dj = f.tgt.j - f.j;
    if (Math.abs(di) > 0.01) { f.i += Math.sign(di) * Math.min(Math.abs(di), sp); f.dir = di > 0 ? 'right' : 'left'; }
    else if (Math.abs(dj) > 0.01) { f.j += Math.sign(dj) * Math.min(Math.abs(dj), sp); f.dir = dj > 0 ? 'down' : 'up'; }
    else { f.i = f.tgt.i; f.j = f.tgt.j; f.tgt = f.path?.shift() || null; if (!f.tgt) { f.frame = 0; f.glide = false; } return; }
    if (f.glide) { f.frame = 0; return; } // 미끄러질 땐 발을 안 놀림
    f.anim += dt;
    f.frame = Math.floor(f.anim / 0.18) % 2;
  }

  // 앉은 일꾼의 화면 위치: 좌석 점(원본 px)을 장식 그림 좌표로 옮김. 그네는 의자와 같은 각도로 흔들림
  seatPose(f) {
    const d = this.state?.decor?.find((x) => x.uid === f.seat.uid), S = d && SEATS[d.id]?.[f.seat.k];
    if (!S) { f.seat = null; f.seatGoal = null; f.wait = Math.min(f.wait, 0.5); return null; } // 앉은 장식이 없어짐(창고로·겨울이 끝나 낚시터가 들어감 등): 바로 일어나 다른 데로
    if (d.id === 'swan-dock') { const q = this.swanRidePose(f, d); if (q) return q; } // 🦢 보트에 탔으면 보트를 따라
    const art = d.id === 'lantern-pavilion' && this.daylight().night > 0.4 ? 'lantern-pavilion-lit' : artOf(d), s = this.sp[art], img = this.spriteImgs[`img-tree-${art}`]; // 밤엔 등불 켠 그림으로 덮음
    if (!s || !img) return null;
    const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) + this.decorDip(d), m = d.flip ? -1 : 1, r = s.w / img.width;
    let qx = S.p[0] * r, qy = S.p[1] * r, a = 0, ride = null;
    if (S.ice != null && f.ice?.uid === d.uid) { const q = this.iceStep(f, d); qx = q.x * r; qy = q.y * r; ride = q.ride; } // 🍧 줄 서기·받기·먹기
    if (S.ride) { // 🍉 미끄럼틀 한 바퀴 (일꾼마다 박자를 다르게)
      const T = S.ride.reduce((t, q) => t + q.s, 0);
      let h = (this.t - (f.seatT ?? this.t)) % T, q = S.ride[0]; // 앉은(도착한) 순간부터 첫 구간
      for (q of S.ride) { if (h < q.s) break; h -= q.s; }
      let u = Math.min(1, h / q.s); if (q.ease) u = u * u;
      const [ax, ay] = q.a, [bx, by] = q.b;
      let px = ax + (bx - ax) * u, py = ay + (by - ay) * u;
      if (q.bend) { const [cx, cy] = q.bend, v = 1 - u; px = v * v * ax + 2 * v * u * cx + u * u * bx; py = v * v * ay + 2 * v * u * cy + u * u * by; }
      let tilt = null;
      if (q.path) { const c = (q._curve ||= rideCurve(q.path)), p = c.at(u); px = p.x; py = p.y; tilt = p.ang; } // 굴곡을 따라 · 기울기도 그 자리 경사대로
      if (q.bob) py += Math.sin(this.t * 4 + f.key.length) * 2.5;
      let air = null;
      if (q.hop) { air = Math.abs(Math.sin(Math.PI * q.hop[0] * u)); py -= q.hop[1] * air * (0.75 + 0.25 * Math.sin(u * 9 + f.key.length)); } // 🍇 통통: 튈 때마다 높이가 조금씩 달라짐
      qx = px * r; qy = py * r;
      const slide = !!(q.ease || q.splash); // 미끄러지는 동안: 뒤로 비스듬히 눕고 눈은 > <
      if (slide) a = tilt == null ? -0.55 : -(0.3 + 0.32 * Math.min(1, tilt / 1.1)); // 가파른 데선 더 뒤로 눕고, 눕는 끝자락에선 덜
      ride = { mode: q.mode, dir: q.dir, air, hula: q.mode === 'hula' ? this.t * 3.1 + f.key.length * 0.9 : null, splash: q.splash && u, slide, step: Math.floor(this.t * (q.mode === 'up' ? 5 : 7)) & 1, h }; // h: 이 구간에서 지난 초 (🥕 영차·엉덩방아 그림 고르기)
      if (q.land && h < 1.3) ride.land = { h, x: x + m * (ax * r - s.ax), y: y + (ay * r - s.ay), seed: Math.floor((this.t - (f.seatT ?? 0)) / T) + f.key.length }; // 풍덩한 지 h초 (물이 튈 자리는 출렁임 없이)
    }
    const P = PARTS[art];
    if (P?.kind === 'sway') {
      a = this.partLast?.[d.uid] || 0;
      const px = P.pivot[0] * r, py = P.pivot[1] * r, dx = qx - px, dy = qy - py;
      qx = px + dx * Math.cos(a) - dy * Math.sin(a); qy = py + dx * Math.sin(a) + dy * Math.cos(a);
    }
    let frame = null;
    if (P?.kind === 'warp') {
      // 해먹 천이 휘는 만큼 같이 움직임 (warpParts 의 프레임과 같은 계산, 천 가운데라 휘는 정도 1)
      const L = this.partsOf(art), N = L?.frames.length || 24, v = this.partValue(d);
      const fi = Math.floor((((v % 1) + 1) % 1) * N), sv = Math.sin((fi / N) * Math.PI * 2), A = P.amp * r;
      qx += P.dir[0] * A * sv; qy += P.dir[1] * A * sv - Math.abs(sv) * A * 0.25;
      frame = L?.frames[fi];
    }
    const n = footOf(d.id), base = n > 1 ? iso.y(d.i + n, d.j + n) - 4 : y + this.decorLift(d); // 🏞️ 정렬은 평지 자리 기준 (언덕 위 의자는 그림만 올림)
    const dir = !d.flip ? S.dir : S.dir === 'down' ? 'right' : S.dir === 'right' ? 'down' : S.dir;
    const L = P?.over && this.partsOf(art);
    const over = S.over ? () => this.drawSeatOver(art, S.over, x, y, d.flip, frame) : L?.over ? () => this.drawLayer(art, L.over, x, y, d.flip) : null;
    const lean = d.id === 'ice-fishing' && this.fishSt?.[d.uid || 1]?.hooked ? FISH_LEAN * fishEnv(this.t - this.fishSt[d.uid || 1].caught) : 0; // 🎣 낚아 올릴 때 뒤로 젖힘
    const rdir = ride && (!d.flip ? ride.dir : ride.dir === 'down' ? 'right' : ride.dir === 'right' ? 'down' : ride.dir === 'left' ? 'up' : ride.dir === 'up' ? 'left' : ride.dir);
    return { x: x + m * (qx - s.ax), y: y + (qy - s.ay), a: (a + lean) * m, dir: rdir || dir, base: base + 0.001, over, lie: S.lie && { hx: S.head[0] * m, hy: S.head[1] }, m, ride };
  }
  // 앉은·누운 일꾼 위를 다시 덮는 장식 앞부분 (원본 px 다각형). 해먹은 지금 흔들림 프레임의 천을 그림
  drawSeatOver(art, poly, x, y, flip, frame) {
    const s = this.sp[art], img = this.spriteImgs[`img-tree-${art}`], ctx = this.ctx;
    if (!s || !img) return;
    const r = s.w / img.width, L = frame && this.partsOf(art);
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.translate(-s.ax, -s.ay);
    ctx.beginPath(); // 다각형 하나 또는 여럿 (정자: 앞 기둥 + 처마 등불)
    for (const P of Array.isArray(poly[0][0]) ? poly : [poly]) { P.forEach(([px, py], k) => ctx[k ? 'lineTo' : 'moveTo'](px * r, py * r)); ctx.closePath(); }
    ctx.clip();
    if (L) { ctx.drawImage(L.base, 0, 0, s.w, s.h); ctx.drawImage(frame, 0, 0, s.w, s.h); } else ctx.drawImage(s.c, 0, 0, s.w, s.h);
    ctx.restore();
  }
  // 앉은 모습: 걷는 그림의 다리 아래쪽을 잘라 몸통 밑이 좌석에 닿게 (발끝만 살짝 보임)
  drawSitting(f, P) {
    const s = this.sp[this.partyName(f, `${f.ai === 'codex' ? 'codex' : 'farmer'}-${P.dir}-0${f.hat ? `~${f.hat}` : ''}`)];
    if (!s) return;
    const u = s.h / 124, ctx = this.ctx; // 일꾼 그림 원본 기준: 몸통 밑 y=104, 발바닥 116, 124 높이
    const A = (116 - 104) * u; // 기준점(발)을 좌석보다 이만큼 아래에 → 몸통 밑이 좌석 높이
    if (P.lie) {
      // 누움: 머리가 해먹 베개 쪽을 향하게 눕히고(다리는 천 속), 눈은 감은 모양으로 덮어 그림
      ctx.save();
      ctx.translate(P.x, P.y);
      ctx.rotate(Math.atan2(P.lie.hx, -P.lie.hy));
      ctx.translate(-40 * u, -68 * u); // 몸 가운데(원본 40, 68)가 해먹 점에 오게
      ctx.beginPath(); ctx.rect(0, 0, s.w, 104 * u); ctx.clip();
      ctx.drawImage(s.c, 0, 0, s.w, s.h);
      if (f.ai === 'codex') {
        // Codex: 화면을 끄고 민트색 감은 눈 ︶ ︶
        ctx.fillStyle = '#1a2130'; ctx.beginPath(); ctx.roundRect(21 * u, 68 * u, 38 * u, 20 * u, 5 * u); ctx.fill();
        ctx.strokeStyle = '#7ef0c8'; ctx.lineWidth = 2.6 * u; ctx.lineCap = 'round';
        for (const ex of [31, 49]) { ctx.beginPath(); ctx.arc(ex * u, 76 * u, 4 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      } else {
        ctx.fillStyle = '#d97757'; ctx.strokeStyle = '#1f1310'; ctx.lineWidth = 2.2 * u; ctx.lineCap = 'round';
        for (const ex of [29, 51]) {
          ctx.beginPath(); ctx.ellipse(ex * u, 78 * u, 5.2 * u, 8.4 * u, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(ex * u, 77 * u, 3.6 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); // 감은 눈 ︶
        }
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(P.x, P.y);
    ctx.rotate(P.a);
    ctx.beginPath(); ctx.rect(-s.w, -s.h, s.w * 2, s.h + (109 - 104) * u); ctx.clip(); // 다리는 위쪽 5px 만 (발끝)
    ctx.drawImage(s.c, -s.ax, A - s.ay, s.w, s.h);
    if (P.ride?.slide) this.drawGlee(f, P.dir, -s.ax, A - s.ay, u);
    ctx.restore();
  }
  // 🍉 미끄럼 탈 때 신나서 꼭 감은 눈 > < (일꾼 그림 원본 px 위에 덮어 그림: 몸 가운데 40, 눈높이 78)
  drawGlee(f, dir, ox, oy, u) {
    const ctx = this.ctx, side = dir !== 'down' && dir !== 'up', P = (x, y) => [ox + x * u, oy + y * u];
    let eyes, col, d = side ? 2.8 : 4.2;
    if (f.ai === 'codex') {
      const w = side ? 30 : 40, x0 = dir === 'left' ? 80 - (side ? 31 : 20) - w : side ? 31 : 20;
      ctx.fillStyle = '#1a2130'; ctx.beginPath(); ctx.roundRect(...P(x0 + 2, 69), (w - 4) * u, 18 * u, 4 * u); ctx.fill();
      eyes = [x0 + w * 0.3, x0 + w * 0.7]; col = '#7ef0c8';
    } else {
      // 옆모습은 원래 눈(10px 간격)이 좁아 > < 가 x x 로 보임 → 원래 눈을 몸 색으로 덮고 조금 벌려 그림
      const old = side ? (dir === 'left' ? [31, 41] : [39, 49]) : [29, 51];
      eyes = side ? (dir === 'left' ? [27, 44] : [36, 53]) : [29, 51]; col = '#1f1310';
      ctx.fillStyle = '#d97757';
      for (const ex of old) { ctx.beginPath(); ctx.ellipse(...P(ex, 78), 5 * u, 8.6 * u, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.strokeStyle = col; ctx.lineWidth = 2.6 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    eyes.forEach((ex, n) => { const k = n ? -1 : 1; ctx.beginPath(); ctx.moveTo(...P(ex - k * d, 73)); ctx.lineTo(...P(ex + k * d, 78)); ctx.lineTo(...P(ex - k * d, 83)); ctx.stroke(); });
  }
  // rest: 쉬는 일꾼 — 밭가·판매대 대신 쉼터(의자·해먹·모닥불·우물·피크닉…)만. 쉼터가 없으면 아무 데나
  //   'snack'(새참)이면 먹을 곳(eat: 피크닉 매트·레모네이드 노점·파라솔 테이블·모닥불)만, 없으면 다른 쉼터
  randomSpot(rest = '', who = null) {
    const s = this.state;
    const ready = s ? s.plots.map((p, n) => [p, n]).filter(([p]) => p.crop && p.progress >= s.crops.find((c) => c.id === p.crop).grow) : [];
    if (!rest && ready.length && Math.random() < 0.4) {
      const { i, f } = plotIJ(ready[Math.floor(Math.random() * ready.length)][1]);
      return { i: i + 0.5, j: f.j + FN + 0.5 };
    }
    const f0 = FIELDS[0], dec = s?.decor || [];
    const spots = [
      { i: f0.i + 1.5, j: f0.j + FN + 0.6 }, { i: f0.i + 2.5, j: f0.j + FN + 0.6 }, { i: f0.i + FN + 0.5, j: f0.j + 2.5 }, { i: f0.i + FN + 0.5, j: f0.j + 1.2 },
      frontOf(STALL, 0.5, 0.6),
      // 우물 옆 · 모닥불 둘레 네 자리에서 쉬기 (꾸미기로 옮겨도 따라감). 모닥불 자리는 불을 바라봄 (face)
      ...dec.filter((d) => d.id === 'well').map((d) => ({ i: d.i + 1.3, j: d.j + 0.9 })),
      ...dec.filter((d) => d.id === 'campfire').flatMap((d) => CAMPFIRE_RING.map(([di, dj, face]) => ({ i: d.i + 0.5 + di, j: d.j + 0.5 + dj, eat: true, face }))),
      // 피크닉 매트 위, 분수·연못 앞에서도 쉼 (매트는 두 번 넣어 더 자주 감)
      ...dec.filter((d) => d.id === 'picnic').flatMap((d) => [{ i: d.i + 0.7, j: d.j + 1.2, eat: true }, { i: d.i + 1.3, j: d.j + 0.8, eat: true }]),
      ...dec.filter((d) => d.id === 'fountain' || d.id === 'pond').map((d) => ({ i: d.i + 1, j: d.j + 2.5 })),
      // ✨ 특등급 귀한 물건(찻집·빙수·저장고·붕어빵) 앞에서 하나씩 사 먹으며 쉼 (2×2 앞쪽)
      ...dec.filter((d) => ['sakura-teahouse', 'shaved-ice-stand', 'wine-cellar', 'bungeoppang-stall'].includes(d.id)).flatMap((d) => { const f = footOf(d.id); return [{ i: d.i + f * 0.3, j: d.j + f + 0.4, eat: true }, { i: d.i + f * 0.75, j: d.j + f + 0.4, eat: true }]; }),
      // 레모네이드 노점 앞에서도 쉼
      ...dec.filter((d) => d.id === 'lemonade-stand').map((d) => ({ i: d.i + 0.5, j: d.j + 1.5, eat: true })),
      // 벤치·그네·파라솔 테이블 의자에는 앉고, 해먹에는 누워 잠 (앞 칸까지 걸어가서)
      ...dec.filter((d) => SEATS[d.id] && (d.id !== 'swan-dock' || (this.swanHome(d) && (this.season !== 'winter' || Math.random() < 0.3)))) /* ❄️ 겨울엔 가끔만 와서 얼어붙은 보트를 보고 감 */.flatMap((d) => SEATS[d.id].map((S, k) => ({ ...(S.front ? { i: d.i + S.front[+!!d.flip], j: d.j + S.front[+!d.flip] } : seatFront(d)), seat: { uid: d.uid, k }, eat: d.id === 'parasol-table', callOnly: S.callOnly && SEAT_PIN !== d.id, dress: d.id === 'pumpkin-carriage' }))).filter((p) => !p.callOnly || (rest && Math.random() < ROCKET_REST_CHANCE)).filter((p) => !p.dress || this.wantsParty(who)), // 🥕 로켓은 주로 불렀을 때 · 쉬러 갈 때는 가끔만 후보에 (확인용 ?seat= 이면 늘 넣음)
      // 🌳 세계수 그늘은 마을 쉼터: 자리를 한 번 더 넣어 더 자주 감
      ...dec.filter((d) => d.id === 'world-tree').flatMap((d) => SEATS[d.id].map((S, k) => ({ i: d.i + S.front[+!!d.flip], j: d.j + S.front[+!d.flip], seat: { uid: d.uid, k } }))),
      ...this.poolRest(), { i: 13.5, j: 12.5 }, { i: door().i + 0.6, j: door().j + 0.8 },
    ];
    // 자리마다 이름(key): 의자는 그 장식 자리, 나머지는 칸 좌표. 다른 일꾼이 앉아 있거나 가는 중인 자리는 빼서 한자리에 겹치지 않게
    for (const p of spots) p.key = p.seat ? `seat:${p.seat.uid}:${p.seat.k}` : `${p.i.toFixed(2)},${p.j.toFixed(2)}`;
    const busy = this.busySpots(who), free = spots.filter((p) => !busy.has(p.key));
    // 확인용: ?seat=<꾸미기 id> 면 쉬는 일꾼이 그 장식 자리로만 감 (예: ?seat=watermelon-slide — 미끄럼틀 타는 모습 보기)
    const pinSeat = rest && SEAT_PIN && free.filter((p) => p.seat && this.state?.decor?.find((d) => d.uid === p.seat.uid)?.id === SEAT_PIN);
    if (pinSeat?.length) return pinSeat[Math.floor(Math.random() * pinSeat.length)];
    if (rest) {
      // 쉴 곳: 장식 쉼터들 (앉을 자리는 두 번 넣어 더 자주)
      const lounge = free.filter((p) => spots.indexOf(p) >= 5 && spots.indexOf(p) < spots.length - 3).flatMap((p) => (p.seat ? [p, p] : [p]));
      const eat = rest === 'snack' ? lounge.filter((p) => p.eat) : [];
      const pool = eat.length ? eat : lounge;
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    }
    if (free.length) { const p = free[Math.floor(Math.random() * free.length)]; return rest ? { ...p, crowded: true } : p; } // 쉬러 왔는데 쉼터가 다 참
    // 자리가 모두 찼으면: 쉼터(없으면 아무 자리) 하나 옆의 빈 땅에 섬 — 그래도 없으면 아무 자리
    const near = spots.slice(5, -3);
    return this.besideSpot(near.length ? near : spots, who) || spots[Math.floor(Math.random() * spots.length)];
  }

  // 자리가 다 찼을 때 쓸 곳: 고른 자리 둘레(0.9·1.3칸, 8방향)에서 설 수 있고 다른 일꾼(지금 선 곳·가는 곳)과 0.85칸 넘게 떨어진 빈 땅 (일꾼 그림 폭만큼 — 몸이 겹쳐 보이지 않게)
  besideSpot(base, who = null) {
    const taken = [];
    for (const o of this.crew.values()) {
      if (o === who) continue;
      taken.push([o.i, o.j]);
      const m = /^(-?[\d.]+),(-?[\d.]+)$/.exec(o.spotKey || '');
      if (m) taken.push([+m[1], +m[2]]);
    }
    const stand = (i, j) => [[0, 0], [-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]].every(([a, b]) => {
      const ti = Math.floor(i + a), tj = Math.floor(j + b);
      return !this.blockedTile(ti, tj) && fieldIndexAt(ti, tj) < 0 && this.tileType(ti, tj) !== 'water';
    });
    const ring = [0.9, 1.3].flatMap((r) => [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]);
    for (const b of [...base].sort(() => Math.random() - 0.5)) {
      for (const [a, c] of ring) {
        const i = b.i + a, j = b.j + c;
        if (stand(i, j) && taken.every(([x, y]) => Math.hypot(x - i, y - j) > 0.85)) return { i, j, eat: b.eat, key: `${i.toFixed(2)},${j.toFixed(2)}`, crowded: true };
      }
    }
    return null;
  }
  // 다른 일꾼이 앉아 있거나 쉬러 가는 중인 자리 (randomSpot 의 key)
  // 물가 쉼터: 가장 큰 물 둘레의 마른 칸 중 물 왼쪽(예전 저수지 앞 자리와 같은 쪽) — 물이 없으면 없음
  poolRest() {
    const P = this.pool();
    if (!P) return [];
    let best = null, bd = Infinity;
    for (const [i, j] of P.tiles) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nj = j + b;
      if (this.groundAt(ni, nj) === 'water' || this.blockedTile(ni, nj)) continue;
      const d = Math.hypot(ni + 0.5 - (P.i - 3.2), nj + 0.5 - (P.j - 0.5));
      if (d < bd) { bd = d; best = { i: ni + 0.5, j: nj + 0.5 }; }
    }
    return best ? [best] : [];
  }
  busySpots(who = null) {
    const out = new Set();
    for (const o of this.crew.values()) {
      if (o === who) continue;
      if (o.seat) out.add(`seat:${o.seat.uid}:${o.seat.k}`);
      if (o.spotKey) out.add(o.spotKey);
    }
    return out;
  }

  // ---------- 그리기 ----------
  frame(dt) {
    // 꾸미기 중에도 일꾼·동물·풍차·물결은 움직임 (반짝이·떠오르는 글자·말풍선·새 사건만 없음)
    const camDt = dt;
    if (this.rasterJob) this.pumpRaster(); // 🔍 확대·축소 뒤 그림을 조금씩 선명하게
    this.spSeen = this.spDrawn; this.spDrawn = new Set(); // 지난 장면에 그린 그림 이름 (다시 만들 때 먼저)
    this.t += dt;
    this.lastDt = dt;
    const ctx = this.ctx;
    ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!this.ready) return;
    this.followCam(camDt);
    this.updateGates(dt);
    this.updateGhDoor(dt);
    const v = this.view(), z = this.cam.z;
    ctx.setTransform(this.k * z, 0, 0, this.k * z, -v.x * this.k * z, -v.y * this.k * z);
    this.drawGround(v);
    // 화면 밖은 그리지 않음 (넓은 숲)
    const inView = (x, y) => x > v.x - 70 && x < v.x + v.w + 70 && y > v.y - 10 && y < v.y + v.h + 130;
    const s = this.state;
    const light = this.daylight();
    const night = light.night > 0.4;
    const S = this.spriteMeta.scale;
    this.updateCrew(dt);
    // 날씨: 0 맑음 ~ 1 비. 목표값으로 천천히 바뀜
    this.rain = (this.rain ?? this.weatherTarget()) + (this.weatherTarget() - (this.rain ?? 0)) * Math.min(1, dt * 0.4);
    const rain = this.rain, fire = Math.max(0, 1 - rain * 1.6); // 비가 오면 불이 먼저 꺼진다
    const decor = s?.decor || [];
    // 장식·칠한 길 칸, 건물 자리(앞쪽 포함)의 숲 나무는 비운다 → 건물을 숲으로 옮겨도 나무가 가리지 않음
    // 여러 칸 장식은 그림이 발자국보다 넓어서 둘레 한 칸까지 숲 나무를 비움
    const taken = new Set(decor.flatMap((d) => {
      const n = footOf(d.id), m = n > 1 ? 1 : 0, out = [];
      for (let a = d.i - m; a < d.i + n + m; a++) for (let c = d.j - m; c < d.j + n + m; c++) out.push(`${a},${c}`);
      return out;
    }));
    for (const k in s?.ground || {}) taken.add(k);
    for (const k in s?.cleared || {}) taken.add(k);
    // 🚝 선로 칸과 그 바로 앞(i+1·j+1) 칸의 나무도 비움 — 높이 달리는 선로·열차를 앞 나무가 반쯤 가리지 않게 (뒤쪽 나무는 그대로 배경)
    for (const k in RAILS) { const [a, c] = k.split(',').map(Number); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) taken.add(`${a + x},${c + y}`); }
    const blds = Object.values(BLD);
    const clear = (tr) =>
      taken.has(`${tr.ti},${tr.tj}`) ||
      fieldIndexAt(tr.ti, tr.tj, 1) >= 0 ||
      blds.some((b) => (tr.forest
        ? inRect(tr.ti, tr.tj, b.i - 0.5, b.j - 0.5, b.i + b.w + 1.5, b.j + b.d + 1.5)
        : inRect(tr.ti, tr.tj, b.i - 1, b.j - 1, b.i + b.w + 2.5, b.j + b.d + 2.5)));

    // 물 반짝임 (가장 큰 물 덩어리 위에 고루)
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    const PT = this.pool()?.tiles || [];
    for (let n = 0; n < Math.min(6, PT.length); n++) {
      const ph = (this.t * 0.5 + n * 1.3) % 3;
      if (ph > 1.6) continue;
      const [ti, tj] = PT[Math.floor(((n + 0.5) * PT.length) / Math.min(6, PT.length))], pi = ti + 0.3 + hash(ti, tj, 36) * 0.4, pj = tj + 0.3 + hash(ti, tj, 37) * 0.4;
      ctx.beginPath(); ctx.ellipse(iso.x(pi, pj) + ph * 2, iso.y(pi, pj), ph < 0.8 ? 2 : 1.2, 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 그림자 (빛은 왼쪽 위)
    // 보이는 나무를 한 번만 골라 두고(그림자·나무 그리기에 같이 씀), 그림자는 한 경로로 모아 한 번에 칠함
    const gateHid = (tr) => tr.gate.some((a) => RAILS[`${a},${tr.tj}`]) || !!RAILS[`${tr.ti},${tr.tj}`] || decor.some((d) => { const n = footOf(d.id); return tr.tj >= d.j && tr.tj < d.j + n && tr.gate.some((a) => a >= d.i && a < d.i + n); });
    const trees = this.trees.filter((tr) => inView(tr.x, tr.y) && !(tr.gate ? gateHid(tr) : clear(tr) || tr.cells?.some(([a, c]) => taken.has(`${a},${c}`))));
    ctx.fillStyle = 'rgba(10,40,10,.25)';
    ctx.beginPath();
    for (const tr of trees) {
      if (tr.glow) continue; // 버섯은 작아서 그림자 없이
      if (tr.gate) { for (const [a, b] of [[-24, -12], [24, 12]]) { ctx.moveTo(tr.x + a + 25, tr.y + b + 1); ctx.ellipse(tr.x + a + 6, tr.y + b + 1, 19, 8, 0, 0, Math.PI * 2); } continue; }
      const sp = tr.green ? this.greenSp(tr.name)[tr.name] : this.sp[tr.name];
      const r = ((sp.m.r || 30) / S) * sp.ds;
      ctx.moveTo(tr.x + 4 + r * 0.95, tr.y);
      ctx.ellipse(tr.x + 4, tr.y, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    }
    // 꾸미기로 심은 나무(크기 고르는 나무·사과나무)도 같은 그림자. 큰 나무는 그림자도 커서 화면 밖 밑동도 봄
    for (const d of s?.decor || []) {
      if ((!DECOR_SIZES[d.id] && d.id !== 'heart-tree') || (this.edit && this.held(d.uid))) continue;
      const sp = this.sp[artOf(d)];
      if (!sp) continue;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) - this.decorLift(d);
      const r = ((sp.m.r || 30) / S) * sp.ds;
      if (x < v.x - r * 2 || x > v.x + v.w + r * 2 || y < v.y - r || y > v.y + v.h + r) continue;
      ctx.moveTo(x + 4 + r * 0.95, y);
      ctx.ellipse(x + 4, y, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(10,30,10,.22)';
    for (const b of [HOUSE, BARN, HALL]) {
      const bx = iso.x(b.i + b.w, b.j), by = iso.y(b.i + b.w, b.j), cx = iso.x(b.i + b.w, b.j + b.d), cy = iso.y(b.i + b.w, b.j + b.d);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(cx + 24, cy + 3); ctx.lineTo(bx + 28, by + 2); ctx.fill();
    }
    // 울타리 그림자 (빛은 왼쪽 위): 변을 따라 오른쪽 아래로 밀린 띠 + 기둥 밑 동그란 그림자, 밑동엔 진한 접지선 — 땅에 박힌 느낌
    if (this.fence?.length) {
      const segs = this.fence.filter((g) => inView(iso.x(g.a.i, g.a.j), iso.y(g.a.i, g.a.j) - (g.up || 0)));
      ctx.fillStyle = 'rgba(10,30,10,.32)';
      ctx.beginPath();
      for (const g of segs) {
        if (g.post) { const x = iso.x(g.a.i, g.a.j), y = iso.y(g.a.i, g.a.j) - (g.up || 0); ctx.moveTo(x + 9.5, y + 1.2); ctx.ellipse(x + 4.5, y + 1.2, 5, 2.2, 0, 0, Math.PI * 2); continue; }
        const P = g.kit && g.gate ? this.fencePiece(g) : null;
        const up = g.up || 0, p = P ? P.L : { x: iso.x(g.a.i, g.a.j), y: iso.y(g.a.i, g.a.j) - up }, q = P ? P.R : { x: iso.x(g.b.i, g.b.j), y: iso.y(g.b.i, g.b.j) - up };
        // 모든 도형을 같은 방향(시계)으로 — 방향이 섞이면 겹친 곳이 서로 지워져 구멍이 뚫림 (nonzero 채우기)
        const pts = [[p.x - 0.6, p.y + 0.3], [q.x - 0.6, q.y + 0.3], [q.x + 9, q.y + 2.6], [p.x + 9, p.y + 2.6]];
        const area = pts.reduce((a2, [x1, y1], n) => { const [x2, y2] = pts[(n + 1) % 4]; return a2 + x1 * y2 - x2 * y1; }, 0);
        if (area < 0) pts.reverse();
        ctx.moveTo(...pts[0]); for (const pt of pts.slice(1)) ctx.lineTo(...pt); ctx.closePath();
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,25,8,.42)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      for (const g of segs) {
        if (g.post || !g.b || (g.kit && g.gate) || FENCE_KIT[g.kind]?.rails) continue; // 떠 있는 가로대엔 접지선 없음
        ctx.moveTo(iso.x(g.a.i, g.a.j), iso.y(g.a.i, g.a.j) + 0.2 - (g.up || 0)); ctx.lineTo(iso.x(g.b.i, g.b.j), iso.y(g.b.i, g.b.j) + 0.2 - (g.up || 0));
      }
      ctx.stroke();
    }

    // 잠긴 밭 표시
    const plots = s?.plots.length || 0;
    ctx.setLineDash([1.5, 1.5]);
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 0.6;
    for (let n = plots; n < FP * FIELDS.length; n++) {
      const { i, j } = plotIJ(n);
      const x = iso.x(i, j), y = iso.y(i, j);
      ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + 10, y + 8); ctx.lineTo(x, y + 13); ctx.lineTo(x - 10, y + 8); ctx.closePath(); ctx.stroke();
    }
    ctx.setLineDash([]);
    if (this.growSpot && !this.edit && !this.plantMode && !this.toolMarks) this.drawGrowSpot(false);
    if ((this.plantMode || this.toolMarks) && s) this.drawPlantFields(false); // 🌱 심기 모드: 누르면 바뀔 구획 바닥을 밝게 (테두리는 울타리 위로 맨 나중에)

    // 깊이 정렬
    const draw = [];
    this.bugs = []; // 이번 장면의 반딧불 (밤 어둠 위에 빛으로 그림)
    const put = (name, x, y, base = y) => inView(x, y) && draw.push({ base, f: () => this.drawSprite(name, x, y) });
    if (s) {
      s.plots.forEach((p, n) => {
        // 예약 표시: 거둔 뒤 심을 작물이 지금과 다르면 칸 앞 모서리에 작은 팻말 (훑는 중이면 고른 씨앗으로 미리보기)
        const auto = !!p.auto && s.level >= s.autoPickLevel;
        // 자라는 칸·알아서 칸: 예약이 있을 때만 팻말. 빈 칸은 아래에서 따로 (다음에 심을 작물)
        const pv = this.previewing(n), next = pv ? this.seed : p.crop ? nextCropOf(p, auto) : null;
        // 알아서 심기 칸: 칸 왼쪽 모서리에 작은 🤖 표
        if (auto) {
          const pc = this.plotCenter(n);
          // 자동 파종을 멈춘 칸이면 알아서 심기는 쉬는 중 → 흐리게
          if (inView(pc.x, pc.y)) draw.push({ base: pc.y + 5, f: () => this.drawAutoMark(pc.x - 9, pc.y + 2.5, '🤖', '#ffd36a', '#8a5a12', p.hold ? 0.35 : 1) });
        }
        // ✨ 특등급 칸: 작물 둘레에 금빛 반짝이가 돌아가며 깜빡임
        if (p.crop && p.premium) {
          const pc = this.plotCenter(n);
          const glass = (s.greenhouses || []).includes(Math.floor(n / FP)); // 🏡 온실 안이면 작물처럼 유리 뒤(맨 아래 겹)에
          if (inView(pc.x, pc.y)) draw.push({ base: glass ? -1e6 + pc.y : pc.y + 7, f: () => this.drawPremium(pc.x, pc.y, n) });
        }
        // ⚡ 풀가동 중인 밭: 자라는 칸마다 초록빛 알갱이가 솟아오름
        if (p.crop && s.rush?.until?.[Math.floor(n / FP)] > Date.now() && p.progress < (s.crops.find((c) => c.id === p.crop)?.grow ?? 0)) {
          const pc = this.plotCenter(n);
          if (inView(pc.x, pc.y)) draw.push({ base: pc.y + 7.5, f: () => this.drawRush(pc.x, pc.y, n) });
        }
        // 자동 파종 멈춘 칸: 칸 오른쪽 모서리에 작은 ✋ 표
        if (p.hold) {
          const pc = this.plotCenter(n);
          if (inView(pc.x, pc.y)) draw.push({ base: pc.y + 5, f: () => this.drawAutoMark(pc.x + 9, pc.y + 2.5, '✋', '#f3dcc4', '#8a4a22') });
        }
        if (next) {
          const pc = this.plotCenter(n);
          if (inView(pc.x, pc.y)) draw.push({ base: pc.y + 6, f: () => this.drawReserve(pc.x + 6, pc.y + 6, next, pv) });
        }
        // 빈 칸: 다음에 심을 작물 팻말. 직접 예약(pin)은 진하게, 기억한 작물·알아서 고를 작물은 반투명 작게.
        // 그 작물을 살 자원이 모자라면 모자란 것(☀️·💧)이 팻말 옆에서 깜빡임. ✋ 멈춘 칸은 안 심으니 팻말 없음
        if (!p.crop && !p.hold && !pv) {
          const id = p.pin || (auto ? s.smartPick : p.last) || s.crops[0].id, c = s.crops.find((x) => x.id === id);
          const pc = this.plotCenter(n);
          if (c && inView(pc.x, pc.y)) {
            const lack = Object.entries(c.cost).filter(([k, v]) => s.res[k] < v).map(([k]) => (k === 'sun' ? '☀️' : '💧')).join('');
            draw.push({ base: pc.y + 6, f: () => this.drawReserve(pc.x + 6, pc.y + 6, id, false, { ghost: !p.pin, lack }) });
          }
        }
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
    // 🪧 구획 팻말: 열린 구획마다 늘 세움. 모든 칸이 앞으로 같은 작물을 키우면 그 작물 그림, 섞였으면 빈 팻말 (섞인 걸 한눈에).
    // 자리는 마을회관에서 고름 (s.fieldSign): 앞 모서리 · 입구(문) 왼쪽 · 꼭대기(뒤) 꼭지점 — 꼭대기는 앞쪽 작물 위로 보이게 기둥을 높임
    // 마을회관 카드에서 자리를 고르는 동안(this.signPreview = 자리)은 팻말을 깜빡이며 미리보기
    const pv = this.signPreview;
    const autoOn = !!s && s.level >= s.autoPickLevel;
    FIELDS.forEach((f, k) => {
      if (!s || (this.edit && this.ghost?.field === k)) return;
      if (!s.plots.slice(k * FP, (k + 1) * FP).some(Boolean)) return; // 아직 안 연 구획
      const crop = fieldCrop(s.plots, k, autoOn, s.smartPick);
      const [x, y] = fieldSignXY(f, pv || s.fieldSign);
      // 미리보기 중엔 장식에 가려지지 않게 맨 앞에 (자리가 장식에 가려지는지는 고른 뒤 보통 화면에서)
      if (inView(x, y)) draw.push({ base: pv ? 1e9 + y : y + 0.5, f: () => this.drawFieldSign(x, y, crop, (pv || s.fieldSign || 'top') === 'top', !!pv) });
    });
    // 🏞️ 호숫가 뒤 바위 능선 + 폭포 (잠겨 있으면 안개 아래)
    if (isLakeOpen()) {
      for (let j = CLIFF.j0; j < CLIFF.j1; j++) {
        // 정렬 기준은 이 칸 띠의 위쪽 끝(j) — 띠와 겹치는 앞(호수 쪽) 칸의 나무·장식·일꾼은 모두 이보다 아래라 절벽 앞에 그려짐
        const x = iso.x(CLIFF.i, j + 0.5), y = iso.y(CLIFF.i, j);
        if (!inView(x, y - 30)) continue;
        draw.push({ base: y - 0.5, f: () => this.drawCliffSeg(j, 'face') });
        // 윗선 위 둔덕: 절벽 끝 줄(i = CLIFF.i-1) 나무보다 먼저 (나무 기준 = 윗선 - 8 안팎) · 그 뒤 줄 나무는 둔덕과 안 겹침
        draw.push({ base: iso.y(CLIFF.i, j + 0.5) - this.cliffH(j + 0.5) - 20, f: () => this.drawCliffSeg(j, 'lip') });
      }
      const fx = iso.x(CLIFF.i, CLIFF.fall + 1), fy = iso.y(CLIFF.i, CLIFF.fall + 2);
      if (inView(fx, fy - 30)) draw.push({ base: fy - 0.4, f: () => this.drawCliffFall() });
    }
    // 🗺️ 안 열린 개척지: 그 땅을 덮는 안개 (꾸미기 중에도) + 🚧 개척 팻말 (나무에 가려지지 않게 맨 앞)
    draw.push({ base: 9e8, f: () => this.drawFrontierMist() });
    if (!this.edit && this.state?.frontier) {
      for (const { z, x, y } of this.frontierSigns()) if (inView(x, y)) draw.push({ base: 9e8 + 1 + y, f: () => this.drawFrontierSign(z, x, y) });
    }
    // 🎆 여러 칸 꾸미기의 앞쪽 두 변에 선 울타리: 변 아래 꼭짓점 기준으로는 꾸미기(앞 모서리 기준)보다 먼저 그려져
    // 모서리 쪽 토막이 그림에 덮임 (불꽃놀이 언덕을 바싹 두른 울타리) → 그 꾸미기보다 나중에
    const frontOf = new Map(), putFront = (k, b) => frontOf.set(k, Math.max(frontOf.get(k) ?? -Infinity, b));
    for (const d of this.fence.length ? this.state?.decor || [] : []) {
      const n = footOf(d.id);
      if (n < 2 || WALKABLE_DECOR.has(d.id) || this.decorLift(d)) continue;
      const b = iso.y(d.i + n, d.j + n) - 4 + 0.02;
      for (let k = 0; k < n; k++) { putFront(`${d.i + k},${d.j + n - 1},L`, b); putFront(`${d.i + n - 1},${d.j + k},R`, b); }
      for (let k = 0; k <= n; k++) { putFront(`v${d.i + k},${d.j + n}`, b); putFront(`v${d.i + n},${d.j + k}`, b); }
    }
    for (const seg of this.fence) {
      const b0 = seg.kit && seg.gate ? this.fencePiece(seg).base : seg.base, up = frontOf.get(seg.post ? `v${seg.a.i},${seg.a.j}` : seg.key);
      draw.push({ base: up != null ? Math.max(b0, up + (seg.post ? 0.01 : 0)) : b0, f: () => this.drawFenceSeg(seg) }); // 기둥은 벽보다 살짝 나중 (원래 순서 그대로)
    }
    for (const run of this.bridgeRuns || []) this.bridgePartsUp(run, draw);
    this.railParts(draw, inView, light.night); // 🚝 모노레일 선로·열차
    this.popParts(draw); // 🧰 농기구를 쓴 밭
    this.signParts(draw, inView); // 🪧 꽂아 둔 푯말
    this.targetParts(draw, inView); // 🧰 든 농기구를 쓸 수 있는 밭
    // 🚿 밭 구획 가운데 스프링클러 (옮기는 중인 밭은 숨김)
    (s?.sprinklers || []).forEach((sp, k) => {
      const f = FIELDS[k];
      if (!sp.lv || !f || (this.edit && this.ghost?.field === k)) return;
      const x = iso.x(f.i + FN / 2, f.j + FN / 2), y = iso.y(f.i + FN / 2, f.j + FN / 2);
      if (inView(x, y)) draw.push({ base: y + 0.5, f: () => this.drawSprinkler(k, sp.lv, x, y, sp.feed) });
    });
    // 🏡 사계절 온실텃밭: 4×4 를 덮는 큰 그림이라 세로 띠로 잘라, 띠마다 그 자리 앞벽 깊이로 앞뒤를 가림
    // (앞벽 바깥에 선 장식은 앞에, 밭 안 작물·일꾼과 밭 뒤의 것은 유리 너머로)
    for (const gk of s?.greenhouses || []) {
      const gf = FIELDS[gk];
      if (!gf || (this.edit && (this.ghost?.field === gk || (this.ghost?.greenhouse && this.ghost.from === gk)))) continue; // 옮기려고 든 밭·온실은 빼고
      const { x, y } = this.ghAnchor(gf), half = GLASS.fp * 16, door = this.ghDoors?.[gk]?.t || 0;
      // 두 겹: 뒷겹(그림 전체)은 뒷벽 깊이 — 안의 작물·일꾼이 그 위에 / 앞겹(앞벽·앞 박공·앞 지붕만)은 앞벽 깊이 — 안의 것들 위에
      if (inView(x, y - 60)) for (let a = -half; a < half; a += GLASS.strip) {
        const b = a + GLASS.strip, mid = (a + b) / 2;
        const x0 = a <= -half ? -half - 8 : a, x1 = b >= half ? half + 8 : b; // 양 끝 띠는 그림 가장자리까지
        draw.push({ base: y - 2 * half / 2 + Math.abs(mid) / 2 + 0.2, f: () => this.drawGreenhouse(x, y, light.night, x0, x1, true, door) });
        draw.push({ base: y - Math.abs(mid) / 2 - 0.2, f: () => this.drawGreenhouse(x, y, light.night, x0, x1, false, door) });
      }
    }
    for (const tr of trees) if (tr.gate) this.drawGateParts(draw, tr); else draw.push({ base: tr.y + (tr.up || 0), f: () => (tr.green ? this.drawGreen(tr.name, tr.x, tr.y) : this.drawSprite(tr.name, tr.x, tr.y)) }); // 🏞️ 언덕 위 나무도 평지 자리 기준으로 앞뒤
    for (const m of s?.snowmen || []) {
      // 🏞️ 폭포 언덕(능선 뒤) 위 눈사람은 땅 높이만큼 올려 그림 · 앞뒤 순서는 언덕 위 나무처럼 평지 자리 기준
      const x = iso.x(m.i + 0.5, m.j + 0.5), y0 = iso.y(m.i + 0.5, m.j + 0.5), y = this.gy(m.i + 0.5, m.j + 0.5);
      if (inView(x, y)) draw.push({ base: m.melted ? -1e6 + y0 : y0, f: () => this.drawSnowman(m, x, y) });
    }
    // 누른 눈사람 머리 위에 이름표 (2.5초)
    {
      const P = this.snowPoke, m = P && this.t - P.t < 2.5 && (s?.snowmen || []).find((q) => `${q.i},${q.j}` === P.key && !q.melted);
      if (m && !this.snowTag) { this.snowTag = document.createElement('div'); this.snowTag.className = 'wtag snow-tag'; this.floatLayer.append(this.snowTag); }
      if (this.snowTag) {
        if (!m) { this.snowTag.remove(); this.snowTag = null; }
        else {
          const name = `⛄ ${tr(snowmanKind(m.look).name)}`;
          if (this.snowTag.textContent !== name) this.snowTag.textContent = name;
          const p = this.screenPct(iso.x(m.i + 0.5, m.j + 0.5), this.gy(m.i + 0.5, m.j + 0.5) - 31);
          this.snowTag.style.left = `${p.l}%`; this.snowTag.style.top = `${p.t}%`;
          this.snowTag.style.opacity = Math.min(1, (2.5 - (this.t - P.t)) * 3);
        }
      }
    }
    const bld = (name, def) => {
      const x = iso.x(def.i, def.j), y = iso.y(def.i, def.j);
      const hidden = this.edit && this.ghost?.building === name.replace(/-night$/, '').replace(/-\d+$/, ''); // 옮기는 중이면 원래 자리에서 숨김
      if (!hidden && inView(x, y + 40)) draw.push({ base: iso.y(def.i + def.w, def.j + def.d) - 4, f: () => this.drawSprite(name, x, y, def.flip) });
      return { x, y, sp: this.sp[name], hidden, m: def.flip ? -1 : 1 }; // m: 불빛·연기 위치 좌우 반전
    };
    const house = bld(`${this.bldArt('house')}${night ? '-night' : ''}`, HOUSE); // 🏠 증축 단계 그림 (house → house-2 → house-3)
    // 🏠 농가 증축이 열렸고 코인도 되면 지붕 위에 통통 튀는 ⬆ 증축 — 목장·닭장(마우스를 올릴 때만)과 달리 늘 보임: 단계마다 한 번뿐인 큰 목표라
    const hn = s?.houseNext;
    this.houseBadge = null; // 누르면 농가 창 (그림 투명한 곳이라 따로 판정)
    if (hn && !this.edit && !house.hidden && house.sp && s.level >= hn.level && s.coins >= hn.cost && inView(house.x, house.y + 40)) draw.push({ base: 1e9, f: () => {
      const sp = house.sp, bx = house.x - house.m * (sp.ax - sp.w / 2);
      let by = house.y - sp.ay + 6;
      const r = this.cv.getBoundingClientRect(), v = this.view();
      const hud = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-bottom')) || 0;
      if (r.top + ((by - 10 - v.y) / v.h) * r.height < hud + 4) by = house.y + 10; // 지붕이 상단 바에 가리면 집 앞에
      const ctx = this.ctx;
      this.houseBadge = { x0: bx - 14, x1: bx + 34, y0: by - 10, y1: by + 10 };
      ctx.save(); ctx.translate(bx, by); ctx.scale(1.6, 1.6);
      this.drawUpBadge(0, 0, 7, 0, true);
      ctx.restore();
    } });
    // 🛏️ 다락 손님방에 단골이 묵는 동안: 풍향계 위에 통통 뜨는 손님 표시 (누르면 손님 주문으로)
    this.guestBadge = null;
    const gp = house.sp?.m.guest;
    if (s?.guest && gp && !this.edit && !house.hidden && inView(house.x, house.y + 40)) draw.push({ base: 1e9, f: () => {
      const ctx = this.ctx, bx = house.x + (house.m * gp[0]) / S, by = house.y + gp[1] / S - 7 + Math.sin(this.t * 2.4) * 0.8;
      this.guestBadge = { x0: bx - 7, x1: bx + 7, y0: by - 6, y1: by + 8 };
      ctx.save(); ctx.translate(bx, by);
      ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#7a4fa0'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.roundRect(-6, -5, 12, 9, 3); ctx.moveTo(-1.6, 4); ctx.lineTo(0, 6.6); ctx.lineTo(1.6, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(-1.3, 3.3, 2.6, 1); // 꼬리와 몸 사이 선 지움
      ctx.font = '6px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🛏️', 0, -0.4);
      ctx.restore();
    } });
    const barn = bld(this.bldArt('barn'), BARN);
    const hall = bld(this.bldArt('hall'), HALL);
    if (s?.stockCap && !barn.hidden) this.pushBarnYard(draw, inView);
    const stall = bld('stall', STALL);
    // 떠돌이 상인 마차: 와 있는 동안만, 판매대 근처 빈 땅에
    const wagon = this.merchantSpot();
    if (wagon && inView(wagon.x, wagon.y)) draw.push({ base: wagon.y, f: () => this.drawSprite('merchant-wagon', wagon.x, wagon.y, false) });
    const at = (name, i, j) => put(name, iso.x(i, j), iso.y(i, j));
    // 장식 (옮기는 중인 것은 원래 자리에서 숨김)
    const fires = [], lamps = [], chimneys = [], shrooms = [], greens = [];
    const snowTrees = [], pavilions = [], fronts = [], bubblers = [];
    const themeLights = [], starLamps = [], queenHouses = [], crystals = [], beacons = [], treeLights = [], digBulbs = [], digTents = [], ferrisLights = [], warmLamps = [], fwHills = [], emberHoles = [], ufoWins = [];
    const blink = s?.boosted && Math.floor(this.t * 3) % 2 === 0;
    const bigN = decor.some((d) => footOf(d.id) > 1 && !WALKABLE_DECOR.has(d.id));
    const evergreen = ZONE_SHOWN.has('moss') && (this.season === 'winter' || this.season === 'autumn');
    const drawDecor = (d) => {
      if (this.edit && this.held(d.uid)) return;
      const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j) + this.decorDip(d);
      if (d.id === 'balloon-port') this.balloonFx(d, x, y, draw, night); // 🎈 정류장이 화면 밖이어도 나는 열기구는 보이게 (컬링 전에)
      if (d.id === 'swan-dock') this.swanFx(d, draw); // 🦢 선착장이 화면 밖이어도 떠다니는 보트는 보이게
      // 아주 큰 나무는 밑동이 화면 밖이어도 가지가 화면에 걸칠 수 있음 → 그림 크기만큼 넓게 봄
      const big = this.sp[artOf(d)];
      if (big && big.w > 80 ? !(x > v.x - big.w && x < v.x + v.w + big.w && y > v.y - 10 && y < v.y + v.h + big.h) : !inView(x, y)) return;
      const art = d.id === 'scarecrow' ? (blink ? 'scarecrow-on' : 'scarecrow-off') : d.id === 'snow-tree' && night ? 'snow-tree-lit' : d.id === 'lantern-pavilion' && night ? 'lantern-pavilion-lit' : d.id === 'swan-dock' && this.season === 'winter' ? 'swan-dock-winter' : artOf(d);
      // 납작한 장식은 깊이 정렬에서 맨 앞(=가장 먼저 그림) → 일꾼이 위를 걸어도 가려지지 않음
      // 여러 칸 장식은 건물처럼 앞 모서리 기준 (뒤쪽 칸 옆을 지나는 일꾼이 그림에 가려지게)
      const n = footOf(d.id);
      // 한 칸 장식도 여러 칸 장식 바로 옆(앞쪽)이면 그 장식보다 앞에 (이젤 캔버스가 옆 북극곰 눈굴에 가려지던 문제)
      // 🏞️ 언덕 위 장식은 올려 그리되 정렬 기준은 평지 자리 그대로 (gy 와 iso.y 의 차이 hi 만큼 되돌림) — 일꾼·동물도 같은 기준이라 언덕 위에서도 앞뒤가 맞음
      const hi = this.decorLift(d), gy0 = y + hi;
      const base = WALKABLE_DECOR.has(d.id) ? -1e6 + gy0 : n > 1 ? iso.y(d.i + n, d.j + n) - 4 : bigN ? this.bigDecorBase(c.i, c.j, gy0) : gy0;
      if (GROUND_SHADOW[d.id] && !this.edit && !(d.id === 'blueberry-ufo' && this.ufoBusy(d))) draw.push({ base: -1e6 + gy0 - 0.5, f: () => this.drawGroundShadow(x, y, n, GROUND_SHADOW[d.id]) }); // 바닥에 먼저 (지나가는 일꾼·동물보다 아래)
      if (ARCH_SPLIT[art] && this.partsOf(art)) {
        // 아치: 먼 벽은 입구 면 뒤쪽 깊이, 나머지는 입구 면 앞쪽 깊이 → 안을 지나는 일꾼이 그 사이에 그려짐
        const L = this.partsOf(art), k = ARCH_SPLIT[art].depth * 8;
        // 먼 벽도 아치 뒤에 있는 건물보다는 앞 (건물 앞 일꾼이 받는 깊이 actorBase 보다 살짝 먼저 → 안의 일꾼은 그 위)
        const lift = this.actorBase(c.i, c.j, y - k);
        draw.push({ base: lift > y - k ? lift - 0.005 : y - k, f: () => this.drawLayer(art, L.far, x, y, d.flip) });
        draw.push({ base: Math.max(y + k, this.actorBase(c.i, c.j, y + k)), f: () => this.drawLayer(art, L.near, x, y, d.flip) });
        if (L.side) draw.push({ base: y + 1, f: () => this.drawLayer(art, L.side, x, y, d.flip) }); // 양옆 기둥: 왼쪽·오른쪽 꼭짓점은 가운데와 같은 깊이
      } else if (PILES[d.id]) {
        // 소품 더미: 조각마다 제자리 깊이로 (그 사이로 지나가는 일꾼과도 맞게 겹침)
        for (const [oi, oj, up] of PILES[d.id]) {
          const [a, b] = d.flip ? [oj, oi] : [oi, oj], px = iso.x(c.i + a, c.j + b), py = iso.y(c.i + a, c.j + b);
          draw.push({ base: py + (up ? 0.01 : 0), f: () => this.drawSprite(art, px, py - hi - up, d.flip) });
        }
      } else draw.push({ base, f: () => this.poked(d, x, y, () => (art === 'quilt-rack' ? this.drawQuilt(d, x, y) : PARTS[art] ? this.drawParts(art, x, y, d.flip, this.partValue(d)) : SHEAR[art] ? this.drawShear(art, x, y, d.flip, this.partValue(d)) : this.drawSprite(art, x, y, d.flip))) });
      if (d.id === 'blueberry-ufo' && !this.edit) { // 🫐 가끔 둥실 떠올랐다 내려앉음 (그림만 올림, 그림자는 땅에)
        const it = draw.at(-1), f0 = it.f, dy = this.ufoBusy(d) ? 0 : this.ufoLift(d.uid || 1); // 태우는 동안은 ufoFx 가 움직임
        if (dy > 0.05) it.f = () => { this.ctx.save(); this.ctx.translate(0, -dy); f0(); this.ctx.restore(); };
      }
      if (d.id === 'carrot-rocket' && !this.edit) this.rocketFx(d, x, y, base, draw); // 🥕 뽑아 발사하는 동안: 흙더미 + 움직이는 로켓 + 밧줄 + 흙덩이·김
      if (d.id === 'pumpkin-carriage' && !this.edit) this.carriageFx(d, x, y, base, draw); // 🎃 갈아입는 동안: 들썩들썩 · 반짝이 · 펑!
      if (d.id === 'popcorn-cart' && !this.edit) this.popcornFx(d, x, y, base, draw);
      if (d.id === 'grape-trampoline' && !this.edit) { // 🍇 일꾼이 젤리에 닿으면 장식 전체가 살짝 눌렸다 출렁 (바닥 기준)
        const e = this.t - (this.jellyHit?.[d.uid] ?? -9);
        if (e < 0.5) { const it = draw.at(-1), f0 = it.f, k = Math.exp(-e * 7) * Math.cos(e * 26) * 0.035; it.f = () => { const c = this.ctx; c.save(); c.translate(x, y); c.scale(1 + k, 1 - k); c.translate(-x, -y); f0(); c.restore(); }; }
      }
      if (d.id === 'blueberry-ufo' && !this.edit) this.ufoFx(d, x, y, base, draw); // 🫐 태우는 동안: 떠올라 빛줄기 → 한 바퀴 → 내려놓음 // 🍿 한 솥 튀기는 동안: 톡톡 → 들썩 → 펑! 와르르
      if (d.id === 'tomato-catapult' && !this.edit) { // 🍅 팔을 휘둘러 토마토를 던짐 (동작 그림 4장을 바꿔 그림)
        const it = draw.at(-1);
        const fr = `tomato-catapult-${this.catapultPhase(d).f}`;
        for (const t of this.catapultRefill(d, x, y)) draw.push({ base: base + 0.02, f: () => this.drawTomato(t.x, t.y, t.a) });
        if (this.sp[fr]) it.f = () => this.poked(d, x, y, () => this.drawSprite(fr, x, y, d.flip));
        const fx = this.catapultShot(d, x, y);
        for (const t of fx.fly) draw.push({ base: t.base, f: () => this.drawTomato(t.x, t.y, t.a) });
        for (const t of fx.splat) draw.push({ base: -1e6 + t.y, f: () => this.drawSplat(t.x, t.y, t.k) });
        this.targetFx(d, x, y, base, draw); // 🍅 과녁 맞히기: 과녁 · 빗나감/명중 한마디
      }
      this.decorFx(d, x, y, draw, night);
      const MF = MFX[d.id];
      if (MF && !this.edit) { // 👑 명인 전용 꾸미기 움직임
        const m = d.flip ? -1 : 1, uid = d.uid || 1, P = (p) => mfxPt(MF, x, y, m, p), nx = (this.mfxNext ||= {});
        if (MF.steam && !this.rocketBusy(d)) { const p = P(MF.steam), ph = (this.t + uid * 3.1) % 9, k = ph < 1.8 ? 1 : 0.2; draw.push({ base: base + 0.01, f: () => this.drawPuff(p.x, p.y, uid, k) }); } // 9초마다 푸슉
        if ((MF.pop && !this.popBusy(d)) || MF.heart) { // 🍿 한 솥 튀기는 동안엔 평소 톡톡은 쉼
          if (nx[uid] == null) nx[uid] = this.t + Math.random() * 2;
          if (this.t >= nx[uid]) {
            const p = P(MF.pop || MF.heart);
            if (MF.pop) { this.popCorn(p.x + (Math.random() - 0.5) * 8, p.y); nx[uid] = this.t + 0.4 + Math.random() * 1.4; }
            else { this.popCorn(p.x, p.y, 'heart'); nx[uid] = this.t + 4 + Math.random() * 5; }
          }
        }
        const CP = d.id === 'pumpkin-carriage' ? this.carriagePose(d) : null; // 🎃 들썩이는 동안 등불도 같이
        if (MF.lamp && night && (!CP || CP.k > 0.5)) { const q = P(MF.lamp); warmLamps.push({ x: q.x + (CP?.dx || 0), y: q.y + (CP?.dy || 0), base }); }
        if (MF.wins && night) { const run = this.ufoBusy(d) && this.ufoRun[d.uid], U = run ? this.ufoPose(this.t - run.t0, d.flip ? -1 : 1) : null, ox = U ? U.dx : 0, dy = U ? U.up - U.gy : this.ufoLift(uid); for (const w of MF.wins) { const q = P(w); ufoWins.push({ x: q.x + ox, y: q.y - dy, ph: w[0] * 0.05 }); } } // 🛸 태우는 동안엔 날아가는 우주선을 따라감
        if (MF.splash) { const p = P(MF.splash); draw.push({ base: base + 0.01, f: () => this.drawSplash(p.x, p.y, uid) }); }
      }
      fronts.push({ art, x, y, flip: d.flip, base }); // 어둠 위 불빛이 앞에 놓인 장식에 가려지는지 볼 때 씀 (coveredAt)
      if (d.id === 'mushrooms') shrooms.push({ x, y, seed: (d.uid || 1) * 1.7 });
      if (d.id === 'crystal-garden') crystals.push({ x: x - (d.flip ? -1 : 1) * 0.8, y: y - 12, seed: (d.uid || 1) * 1.9 }); // 수정 한가운데
      if (d.id === 'fairy-house-queen') queenHouses.push({ x, y, flip: d.flip, seed: (d.uid || 1) * 1.3 });
      if (d.id === 'rainbow-mushrooms') { shrooms.push({ x, y: y - 4, seed: (d.uid || 1) * 1.7, rainbow: true }); }
      if (d.id === 'waterwheel') this.waterwheelFx(d, x, y, base, draw);
      if (d.id === 'cloud-machine') { // ☁️ 낮엔 굴뚝에서 김이 조금 + 거울이 가끔 반짝. 물을 바꾸면 구름이 생겨 근처 밭으로 (notePrism)
        const m = d.flip ? -1 : 1, K = 33 / 300, c = centerOf(d);
        this.cloudSpot = { x: x + m * (125 - 125) * K, y: y + (40 - 280) * K, i: c.i, j: c.j };
        if (!night && this.state?.cloudOn) {
          const sx = this.cloudSpot.x, sy = this.cloudSpot.y, mx = x + m * (220 - 125) * K, my = y + (75 - 280) * K, seed = d.uid || 1;
          draw.push({ base: base + 0.01, f: () => {
            this.drawSteam(sx, sy, seed, 1);
            const tw = Math.max(0, Math.sin(this.t * 0.9 + seed)); if (tw > 0.75) this.drawTwinkle(mx - m * 1.5, my - 1.5, 2 * (tw - 0.75) / 0.25, 0.9);
          } });
        }
      }
      if (d.id === 'sun-prism') { // 🔆 낮엔 프리즘 밑 땅에 무지개 빛줄기 + 반짝임, 물을 바꿀 때 번쩍
        const m = d.flip ? -1 : 1, K = 31 / 300, gx = x + m * (150 - 149) * K, gy = y + (PRISM_FLOAT_Y - 224) * K;
        this.prismSpot = { x: gx, y: gy };
        if (!night && this.state?.prismOn) {
          draw.push({ base: base - 0.5, f: () => this.drawPrismRainbow(x, y, gx, gy, m) });
          draw.push({ base: base + 0.01, f: () => { const tw = Math.max(0, Math.sin(this.t * 1.3 + (d.uid || 1))); if (tw > 0.6) this.drawTwinkle(gx + m * 3, gy - 2, 2.2 * (tw - 0.6) / 0.4, 0.9); } });
        }
        const fl = this.t - (this.prismFlashT ?? -9);
        if (fl < 0.7) draw.push({ base: base + 0.02, f: () => this.drawPrismFlash(gx, gy, fl) });
      }
      if (d.id === 'chestnut-brazier') { // 🌰 원통 끝 바퀴가 손잡이와 함께 빙글빙글 · 원통 위로 김 · 밤엔 화구가 따뜻하게 · 가끔(누르면 바로) 군밤이 톡
        const m = d.flip ? -1 : 1, uid = d.uid || 1, nx = (this.nutNext ||= {}), st = brazierPt(x, y, m, BRAZIER.steam), fi = brazierPt(x, y, m, BRAZIER.fire), po = brazierPt(x, y, m, BRAZIER.pop), hub = brazierPt(x, y, m, BRAZIER.hub);
        draw.push({ base: base + 0.02, f: () => this.drawBrazierWheel(hub.x, hub.y, m, this.t * BRAZIER.spin) });
        draw.push({ base: base + 0.01, f: () => this.drawSteam(st.x, st.y, uid, 0.8) });
        warmLamps.push({ x: fi.x, y: fi.y, base });
        for (const h of BRAZIER.holes) { const q = brazierPt(x, y, m, h); emberHoles.push({ x: q.x, y: q.y, base, ph: h[0] * 0.13 }); }
        if (nx[uid] == null) nx[uid] = this.t + 3 + Math.random() * 6;
        if (this.t >= nx[uid] && !this.edit) { this.popNut(po.x, po.y, m); nx[uid] = this.t + 7 + Math.random() * 9; }
      }
      if (d.id === 'ice-fishing') { // 🎣 Y자 받침에 걸친 낚싯대 · 끝에서 구멍으로 드리운 줄 · 앉아 쉬는 일꾼이 있을 때만 가끔 입질(톡톡 → 쭉 당김) 끝에 물고기가 펄떡 튀어 양동이로 (누르면 가까운 일꾼을 불러옴)
        const m = d.flip ? -1 : 1, st = this.fishState(d);
        st.who = [...(this.crew?.values() || [])].find((f) => f.seat?.uid === d.uid && !f.tgt) || null; st.held = !!st.who; // 의자에 앉은 일꾼이 받침에서 낚싯대를 들고 낚시
        if (!st.who && st.bite != null) st.bite = null; // 일꾼이 일어나면 입질도 끝 (빈 받침 낚싯대는 낚지 않음)
        if (st.bite == null && st.who && this.t >= st.next && !this.edit) { st.bite = this.t; if (Math.random() < 0.4) this.say(pick(SAYINGS.fishBite), st.who); } // 🎣 의자에 앉아 쉬는 일꾼이 있을 때만 입질
        if (st.bite != null && this.t - st.bite >= FISH_BITE) { this.catchFish(d, x, y, m, st.byHand); st.byHand = false; }
        if (st.caught != null && !st.tossed && this.t - st.caught >= FISH_HANG && st.fishAt) { // 🎣 줄 끝에 매달린 물고기를 양동이로 휙
          (this.fishPops ||= []).push({ a: st.fishAt, b: fishPt(x, y, m, FISHING.bucket), t0: this.t, m, air: true, kind: st.kind, thief: st.kind?.steal ? this.fishThief(d) : null, who: st.who }); st.tossed = true; // 귀함·전설·장화는 고양이가 못 채 감
        }
        draw.push({ base: base + 0.01, f: () => this.drawFishing(x, y, m, st) });
      }
      if (d.id === 'bubble-machine') { const m = d.flip ? -1 : 1, K = 34 / 300; bubblers.push({ x: x + m * (258 - 120) * K, y: y + (110 - 300) * K, gy: y, m, uid: d.uid || 1 }); }
      if (d.id === 'lantern-pavilion') { // 🏮 처마 등불 넷(그림 400px 기준)은 밤에 어둠 위에서 빛나고, 지붕 꼭대기 위로 풍등이 떠오름
        const m = d.flip ? -1 : 1, K = PAV.w / 400;
        for (const [px, py] of [[45, 243], [130, 278], [270, 278], [354, 243]]) warmLamps.push({ x: x + m * (px - PAV.ax) * K, y: y + (py - PAV.ay) * K, base });
        if (night) pavilions.push({ x: x + m * (200 - PAV.ax) * K, y: y + (150 - PAV.ay) * K, uid: d.uid || 1 });
      }
      if (d.id === 'snow-tree') { // 🎄 전구 자리(그림 기준)를 화면 좌표로 — 밤엔 어둠 위에서 반짝임. 선물 상자는 트리 앞 오른쪽에
        const m = d.flip ? -1 : 1, K = 40 / 320;
        snowTrees.push({ base, seed: (d.uid || 1) * 1.7, star: { x: x + m * (166 - 160) * K, y: y + (54 - 540) * K }, pts: SNOW_TREE_BULBS.map(([px, py, c]) => ({ x: x + m * (px - 160) * K, y: y + (py - 540) * K, c })) });
        if (!this.edit && this.hasGift(d)) { const g = this.treeGiftSpot(d); draw.push({ base: g.y, f: () => this.drawTreeGift(g.x, g.y, d.uid || 1) }); }
      }
      if (d.id === 'fox-bead') this.drawFoxBead(d, x, y, base, draw); // 🪷 여우구슬 방석
      if (d.id === 'ice-egg') this.drawSnowEgg(d, x, y, draw); // 🥚 눈구름 둥지
      if (d.id === 'star-lamp') starLamps.push({ x: x - (d.flip ? -1 : 1) * 6.1, y: y - 22.3, seed: (d.uid || 1) * 2.3 }); // 별빛 가로등 등불
      if (d.id === 'solar') greens.push({ x, y: y - 9, seed: (d.uid || 1) * 1.7 }); // 햇빛 온실: 밤엔 유리 안이 은은하게
      if (d.id === 'ferris-wheel') { const m = d.flip ? -1 : 1; ferrisLights.push({ x: x + m * FERRIS['ferris-wheel'].hub[0], y: y + FERRIS['ferris-wheel'].hub[1], m }); }
      if (d.id === 'onsen') { draw.push({ base: base + 0.01, f: () => this.drawOnsen(d, x, y) }); warmLamps.push(onsenPt(x, y, d.flip ? -1 : 1, ONSEN.lamp)); }
      if (d.id === 'fireworks-hill') { fwHills.push({ d, x, y }); for (const p of FIREWORKS.lamps) warmLamps.push(fwPt(x, y, d.flip ? -1 : 1, p)); }
      if (d.id === 'observatory') { const m = d.flip ? -1 : 1, K = OBS.baseW / 512; for (const [px, py] of OBS.lamps) warmLamps.push({ x: x + m * (px - OBS.ax) * K, y: y + (py - OBS.ay) * K }); } // 🔭 문 옆 등불·창
      if (d.id === 'lighthouse') beacons.push({ x: x + (d.flip ? -1 : 1) * 0, y: y + (102 - 398) * (60 / 420), seed: (d.uid || 1) * 1.1 }); // 등실 가운데
      if (d.id === 'world-tree') { const K = 230.6 / 1560, m = d.flip ? -1 : 1; treeLights.push({ x, y: y - 84 - WT_DY, seed: (d.uid || 1) * 1.3, pts: [[958, 490], [1205, 563], [577, 840], [526, 1010], [1046, 1057]].map(([px, py]) => [x + m * (px - 791) * K, y + (py - 1520.7) * K]) }); }
      if (d.id === 'dig-site') { const K = DIG.w / DIG.bw, m = d.flip ? -1 : 1; const at = ([px, py]) => [x + m * (px - DIG.ax) * K, y + (py - DIG.ay) * K]; for (const p of DIG.bulbs) digBulbs.push(at(p)); digTents.push(DIG.tent.map(at)); } // ⛏️ 전구 줄 · 천막 등불
      if (THEME_FX[d.id]) { draw.push({ base: base + 0.01, f: () => this.drawThemeFx(d, x, y) }); if (night) themeLights.push({ x, y, base: -1, fn: () => this.drawThemeNight(d, x, y) }); }
      if (THEME_LIGHTS[d.id] && night) { const L = THEME_LIGHTS[d.id], D = THEME_DIM[d.id], m = d.flip ? -1 : 1; L.p.forEach(([px, py], k) => themeLights.push({ x: x + m * (px - D.ax) * D.K, y: y + (py - D.ay) * D.K, base, L, k, seed: (d.uid || 1) * 1.9 })); } // 🎪 테마 등불
      if (d.id === 'lamp-post') lamps.push({ x: x - (d.flip ? -1 : 1) * 7.2, y: y - 27.4 }); // 등불 위치 (뒤집으면 반대쪽)
      const ch = CHIMNEYS[d.id];
      // 멈춘 공방: 굴뚝 연기를 끄고 지붕 위에 ⏸ 말풍선 (맵에서 바로 알아보게)
      if (this.state?.workshops?.[d.id]?.paused) draw.push({ base: 1e9, f: () => this.drawPauseBadge(x, y - 58, d.uid || 1) });
      if ((d.id === 'sun-prism' || d.id === 'cloud-machine') && this.state?.conv?.[d.id === 'sun-prism' ? 'prism' : 'cloud']?.paused) draw.push({ base: 1e9, f: () => this.drawPauseBadge(x, y - (this.sp[d.id]?.ay || 40) - 4, d.uid || 1) }); // 🔆☁️ 멈춘 장치도 ⏸
      // 📮 방명록에 안 읽은 글: 우체통 위에 편지 말풍선 (누르면 방명록)
      if (d.id === 'mailbox' && this.state?.village?.unread && !this.edit) draw.push({ base: 1e9, f: () => this.drawLetterBadge(x, y - 30, d.uid || 1) });
      // 목장·닭장에 마우스를 올렸을 때만 지붕 위에 레벨 표 (늘 떠 있으면 그림을 가림). 증축할 코인이 되면 앞에 통통 튀는 ⬆
      const up = UP_BADGE_Y[d.id] && !this.edit && this.hoverUid === d.uid && this.state?.decorUp?.[d.uid];
      // 아직 증축 전(Lv.0)이면 'Lv.0' 대신 살 수 있을 때만 '⬆ 증축'. 지붕 위가 상단 바에 가리면 건물 앞(아래)에
      const can = up && this.state.coins >= up.cost;
      if (up && (up.lv || can)) draw.push({ base: 1e9, f: () => {
        let by = y - UP_BADGE_Y[d.id];
        const r = this.cv.getBoundingClientRect(), v = this.view();
        const hud = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-bottom')) || 0;
        if (r.top + ((by - 6 - v.y) / v.h) * r.height < hud + 4) by = y + 7;
        this.drawUpBadge(x, by, d.uid || 1, up.lv, can);
      } });
      else if (ch) chimneys.push({ x: x + (d.flip ? -1 : 1) * ch[0], y: y + ch[1] });
      // 세 변 이상 막혀 답답한 곳 💢 (먼저) · 🔨 꾸미기에서만: 일하는 몫 '48%' (같은 건물이 많아 덜 일함 × 🌿 둘레 꾸밈) — 마우스를 올려 레벨 표가 뜨면 그쪽이 대신
      // 100% 넘으면(🌿 넉넉) 초록, LOW_EFF 미만은 빨강. 덜 일하지도 넉넉하지도 않은 곳(딱 100%)은 표시 없음
      // (평소엔 숫자를 띄우지 않음: 💤 같은 그림은 '일 안 함'으로 읽히고, 많이 지은 농장은 맵이 표로 덮임)
      const du = UP_BADGE_Y[d.id] && !(up && (up.lv || can)) && this.state?.decorUp?.[d.uid];
      if (this.reliefMarks?.has(d.uid)) draw.push({ base: 1e9, f: () => this.drawBoxBadge(x, y - UP_BADGE_Y[d.id] + 2, d.uid || 1) }); // 🪄 한 번에 풀기: 보관함에 넣을 것
      else if (du?.mood === 'stress') draw.push({ base: 1e9, f: () => this.drawStressBadge(x, y - UP_BADGE_Y[d.id] + 2, d.uid || 1) });
      else if (du && this.edit && ((du.eff ?? 1) < TIRED_EFF || du.mood === 'calm' || (du.care ?? 1) > 1)) {
        const w = (du.eff ?? 1) * (du.place ?? 1) * (du.care ?? 1), pc = Math.round(w * 100);
        draw.push({ base: 1e9, f: () => this.drawPill(x, y - UP_BADGE_Y[d.id] + 2, `${pc}%`, w > 1 ? 'good' : w < LOW_EFF, 10) });
      }
      else if (du && !this.edit && (du.care ?? 1) > 1) draw.push({ base: 1e9, f: () => this.drawCareBadge(x, y - UP_BADGE_Y[d.id] + 2, d.uid || 1) }); // 💚 일꾼이 돌봄
      if (d.id === 'seed-lab' && !this.edit) { // 🏗️ 증축 공사 중: 건물 위에 남은 시간 (h:mm:ss)
        const B = this.state?.upgrades?.find?.((u) => u.id === 'seedLab')?.build;
        if (B) draw.push({ base: 1e9, f: () => { const t = Math.max(0, Math.ceil((B.doneAt - Date.now()) / 1000)); this.drawPill(x, y - 70, `🏗️ ${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, false, 11); } });
      }
      if (d.id === 'errand-center' && this.state?.errand?.job && !this.edit) { // 🏃 심부름꾼이 다녀오는 동안 건물 위에 남은 시간
        const J = this.state.errand.job;
        draw.push({ base: 1e9, f: () => { const left = Math.max(0, J.doneAt - Date.now()); this.drawPill(x, y - 66, `🏃 ${Math.floor(Math.ceil(left / 1000) / 60)}:${String(Math.ceil(left / 1000) % 60).padStart(2, '0')}`, false, 11); } });
      }
      const rumorAt = d.id === 'errand-center' && !this.edit && !this.state?.errand?.job && this.state?.errand?.rumor?.doneAt; // 🗺️ 소문이 퍼지는 중
      if (rumorAt) draw.push({ base: 1e9, f: () => { const t = Math.max(0, Math.ceil((rumorAt - Date.now()) / 1000)); this.drawPill(x, y - 66, `🗺️ ${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, false, 11); } });
      if (d.id === 'campfire') {
        fires.push({ x, y });
        if (fire > 0.03) draw.push({ base: base + 0.01, f: () => this.drawFlame(x, y - 3, s?.boosted, fire) }); // 모닥불 그림 바로 위 (큰 장식 앞이라 앞으로 당겨 그린 모닥불이면 불꽃도 같이 — 아니면 돌에 가려 뒤로 숨음)
      }
    };
    decor.forEach((d) => { // 🍄 이끼 숲 안의 장식은 눈·단풍 없는 그림으로
      if (!evergreen || !mossAt(d.i, d.j)) return drawDecor(d);
      const n0 = draw.length, name = artOf(d); this.inGreen(name, () => drawDecor(d));
      for (let k = n0; k < draw.length; k++) { const it = draw[k], f = it.f; it.f = () => this.inGreen(name, f); }
    });
    // 닭: 닭장마다 세 마리가 근처를 돌아다니며 모이를 쪼고, 밤에는 닭장 앞에 나란히 앉아 졺
    for (const c of this.updateChickens(dt, decor, light.night)) {
      const x = iso.x(c.i, c.j), y = this.gy(c.i, c.j);
      if (!inView(x, y)) continue;
      const cb = y + this.liftAt(c.i, c.j); // 정렬은 평지 자리 기준
      if (c.chick) { draw.push({ base: cb, f: () => this.drawChick(x, y, c) }); continue; }
      { const ly = y - this.bridgeLift(c.i, c.j); draw.push({ base: cb, f: () => this.drawChicken(x, ly, c) }); }
      if (c.act === 'sleep' && !c.tgt && (c.hue === 0 || c.gold)) draw.push({ base: 1e9, f: () => this.drawZzz(x, y, c) });
    }
    // 🥚 황금알: 낳아 둔 알이 있으면 농장 어딘가 바닥에서 반짝임 (누르면 줍기).
    // 무엇에 가려도 찾을 수 있게 몇 초에 한 번 맨 위에 살짝 반짝 (base 1e9)
    this.eggLights = []; // 밤 불빛 단계에서 다시 빛나게 (어둠에 묻히지 않게)
    for (const d of decor) {
      if (d.id !== 'golden-coop' || this.edit) continue;
      const e = this.goldenEggSpot(d);
      if (!e) continue;
      const x = iso.x(e.i, e.j), y = this.gy(e.i, e.j), t = this.t + (d.uid % 7);
      if (!inView(x, y)) continue;
      this.eggLights.push({ x, y, t });
      draw.push({ base: y + this.liftAt(e.i, e.j), f: () => this.drawGoldenEgg(x, y, t) });
      // 맨 위층 반짝: 멀리서(줌 아웃) 봐도 화면에서 일정 크기 이상으로 보이게 키움 (알 자체 크기는 그대로)
      const ph = t % 2.2, zs = Math.max(1, 2.4 / this.cam.z);
      if (ph < 0.7) {
        const k = Math.sin((ph / 0.7) * Math.PI);
        draw.push({ base: 1e9, f: () => {
          this.drawEggBeam(x, y - 2, k * (1 - light.night), zs); // 밤 몫은 불빛 단계에서 (두 번 겹쳐 쨍해지지 않게)
          this.drawEggGlint(x + 1.2 * zs, y - 4.4 * zs, (1 + k * 2.4) * zs, k);
          this.drawEggGlint(x - 2.4 * zs, y - 1.4 * zs, (0.5 + k * 1.1) * zs, k * 0.85);
        } });
      }
    }
    // 🔭 별똥별: 떨어진 별은 관측소 둘레 바닥에서 반짝이며 기다림 (새로 떨어지면 하늘에서 비스듬히 내려와 톡), 지나가는 별은 화면 위쪽을 스쳐 감.
    // 망원경은 지나가는 별 > 가장 가까운 떨어진 별을 바라봄
    const obsD = decor.find((d) => d.id === 'observatory');
    this.updatePassStars(dt, v, obsD);
    this.obsTgt = null;
    this.skyStars = [...this.passStars]; // 하늘의 별(지나가는 별·떨어지는 중인 별): 밤엔 어둠 위 불빛 단계에서 그림 (어둠에 묻히지 않게)
    if (obsD) {
      const oc = centerOf(obsD), ox = iso.x(oc.i, oc.j), oy = iso.y(oc.i, oc.j), om = obsD.flip ? -1 : 1;
      const seen = (this.starSeen ||= new Set()), falls = (this.starFalls ||= new Map()), first = !this.starInit;
      this.starInit = true;
      let near = null;
      for (const [id, at] of this.starSpots()) {
        const x = iso.x(at.i, at.j), y = this.gy(at.i, at.j);
        if (!seen.has(id)) { seen.add(id); if (!first && !this.edit) falls.set(id, { t0: this.t, trail: [] }); }
        const F = falls.get(id), age = F ? this.t - F.t0 : 9;
        if (age < 1.2) { // 떨어지는 중
          const u = age / 1.2, e = u * u, sx = x + 70, sy = y - 150, p = { x: sx + (x - sx) * e, y: sy + (y - 3 - sy) * e, trail: F.trail };
          F.trail.push({ x: p.x, y: p.y }); if (F.trail.length > 16) F.trail.shift();
          this.skyStars.push(p);
          continue;
        }
        if (F && !F.landed) { F.landed = true; for (let k = 0; k < 14; k++) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * 12, y: y - 2 - Math.random() * 8, life: 0.8, d: k * 0.02 }); }
        const pop = F ? Math.min(1, (age - 1.2) / 0.3) : 1;
        if (inView(x, y)) { draw.push({ base: y + this.liftAt(at.i, at.j), f: () => this.drawFallenStar(x, y, this.t, id * 1.7, pop) }); warmLamps.push({ x, y: y - 3 }); }
        const dist = Math.hypot(x - ox, y - oy);
        if (!near || dist < near.dist) near = { dist, dx: (x - ox) * om, up: oy - y };
      }
      const ps = this.passStars[0];
      this.obsTgt = ps ? { dx: (ps.x - ox) * om, up: oy - ps.y } : near && { ...near, fallen: true };
      this.obsStep(dt, light.night, !this.edit && inView(ox, oy - 30) && !(typeof document !== 'undefined' && document.hidden));
    }
    this.starPops = (this.starPops || []).filter((p) => this.t - p.t0 < (p.big ? 1.2 : 1));
    this.giftPops = (this.giftPops || []).filter((p) => this.t - p.t0 < p.life);
    this.stepBubbles(dt, bubblers, draw);
    this.stepNuts(draw);
    this.stepCorn(draw);
    this.stepJelly(draw);
    this.stepPopPiles(draw); // 🍿 쏟아진 팝콘
    this.stepFish(draw);
    this.stepFishFx();
    this.notePrism(dt);
    this.stepClouds(draw);
    if (!light.night) for (const p of this.giftPops) draw.push({ base: 1e9 + 2, f: () => this.drawGiftPop(p, true) });
    if (!light.night) for (const p of this.starPops) draw.push({ base: 1e9 + 2, f: () => this.drawStarPop(p, Math.max(1, 2 / this.cam.z)) });
    if (!light.night) for (const ps of this.skyStars) draw.push({ base: 1e9 + 1, f: () => this.drawShootingStar(ps, Math.max(1, 2.2 / this.cam.z), true) });
    // 강아지·고양이: 개집·캣타워마다 한 마리가 근처를 걷고 뛰다가 앉아 꼬리를 흔들거나 낮잠 (밤엔 집 앞에서 잠)
    for (const w of this.wildflowers || []) {
      const y = this.gy(w.i, w.j);
      if (inView(iso.x(w.i, w.j), y) && this.t - w.t < 40) draw.push({ base: y - 0.5 + this.liftAt(w.i, w.j), f: () => this.drawWildflower(w) });
    }
    this.stagGlows = [];
    if (this.stagTrail?.length) draw.push({ base: 1e9 - 1, f: () => this.drawStagTrail() });
    for (const g of this.updatePets(dt, decor.concat(this.state?.treePets || []), light.night)) { // 🌳 세계수 전설 동물은 세계수 자리가 집
      // 들어갈 때(문턱에서 몸 → 얼굴)·나올 때(얼굴 → 몸) 0.5초 동안 서로 겹쳐 바뀜
      const FADE = 0.5, uin = g.inside ? Math.min(1, (this.t - (g.inAt || 0)) / FADE) : 1;
      const uout = !g.inside && g.den && g.outAt != null ? Math.min(1, (this.t - g.outAt) / FADE) : 1;
      if (g.den && (g.inside || uout < 1) && inView(g.den.x, g.den.y)) draw.push({ base: g.den.base + 0.001, f: () => this.drawDogInside(g, g.inside ? uin : 1 - uout) });
      if (g.inside && g.den) {
        // 개집 안에서 자는 강아지: 집 바로 다음에 문 안쪽으로, z z z 와 선물은 문 위에
        if (!inView(g.den.x, g.den.y)) continue;
        if (uin < 1) { const x = iso.x(g.i, g.j), y = this.gy(g.i, g.j); const sit = { ...g, pose: 'sit', tgt: null, hunt: null, react: null }; draw.push({ base: Math.max(y + this.liftAt(g.i, g.j), g.den.base + 0.0005), f: () => this.withAlpha(1 - uin, () => this.drawPet(x, y, sit)) }); } // 사라지는 몸은 앉은 모습으로
        draw.push({ base: 1e9, f: () => g.inXY && this.drawZzz(g.inXY.x + g.inXY.m * 3, g.inXY.top + 6, { dir: -g.inXY.m, ph: g.ph }) });
        const gift = this.state?.pets?.[g.uid]?.gift;
        if (gift) draw.push({ base: 1e9, f: () => g.inXY && this.drawGift(g.inXY.x, g.inXY.top - 3, this.t + g.ph * 5, !!gift.why) });
        continue;
      }
      if (uout >= 1) g.inXY = null;
      if (g.mount && g.mount.ph !== 'go') { // 🦫 남의 등에 탄 동물: 태운 동물 등 위에 (그림자 없이)
        const P = this.piggyPos(g);
        if (inView(P.x, P.y)) draw.push({ base: P.base, f: () => this.drawRider(g, P.x, P.y, 1, P.f) });
        continue;
      }
      if (g.scr) {
        // 지붕에 오르내리거나 지붕 위에서 낮잠 자는 고양이: 화면 좌표로, 그 장식 바로 위 깊이에
        const { x, y, base } = g.scr;
        if (!inView(x, y)) continue;
        draw.push({ base, f: () => this.drawPet(x, y, g) });
        if (g.roof?.ph === 'nap' && g.pose === 'nap') draw.push({ base: 1e9, f: () => this.drawZzz(x, y, g) });
        if (this.hooting(g)) draw.push({ base: 1e9, f: () => this.drawHoot(x, y, g) });
        const gift = this.state?.pets?.[g.uid]?.gift;
        if (gift) draw.push({ base: 1e9, f: () => this.drawGift(x, y - (PETS[g.kind].tall ? PETS[g.kind].tall + 1.5 + (g.lift || 0) : 11.5) - (g.airZ || 0), this.t + g.ph * 5, !!gift.why) });
        continue;
      }
      const x = iso.x(g.i, g.j), y = this.gy(g.i, g.j), yl = y - this.bridgeLift(g.i, g.j); // 다리 위면 바닥판 높이만큼 위에
      if (!inView(x, y)) continue;
      // 문턱을 오갈 땐 집 그림 위에 (문 안으로 걸어 들어가고 나오는 모습)
      // 🦌 샘에서 물 마실 땐 샘보다 앞에 그림 → 목이 돌테두리를 넘어 주둥이가 물에 닿음 (뒤에 그리면 샘 뒤에서 풀 뜯는 것처럼 보임)
      if (g.sipBase != null && g.tgt) g.sipBase = null;
      const front = g.sipBase ?? (g.shade || null);
      draw.push({ base: g.sill && g.den ? Math.max(y + this.liftAt(g.i, g.j), g.den.base + 0.0005) : front != null ? Math.max(this.actorBase(g.i, g.j, y), front) : this.actorBase(g.i, g.j, y), f: () => (uout < 1 ? this.withAlpha(uout, () => this.drawPet(x, yl, g)) : this.drawPet(x, yl, g)) });
      if (PETS[g.kind].flock) for (const m of this.flockMates(g, dt)) {
        const mx = iso.x(m.i, m.j), my = this.gy(m.i, m.j);
        if (inView(mx, my)) draw.push({ base: this.actorBase(m.i, m.j, my), f: () => this.drawPet(mx, my - this.bridgeLift(m.i, m.j), m) });
      }
      if (!g.tgt && !g.hunt && g.pose === 'nap') draw.push({ base: 1e9, f: () => this.drawZzz(x, yl, g) });
      if (this.hooting(g)) draw.push({ base: 1e9, f: () => this.drawHoot(x, yl, g) });
      if (g.kind === 'stag') {
        // 걸을 때 발자취 반짝이 (0.08초마다 하나, 발굽 둘레 조금씩 흩어짐)
        if (g.tgt && (g.trailAt == null || this.t - g.trailAt > (g.run ? 0.05 : 0.08))) {
          g.trailAt = this.t;
          (this.stagTrail ||= []).push({ x: x + (Math.random() - 0.5) * 5 - g.dir * 1.5, y: yl - Math.random() * 1.2, t: this.t, r: Math.random(), c: ['#f4fbff', '#dff7ee', '#fff6d6'][Math.floor(Math.random() * 3)] });
        }
        // 앞발 들고 일어서기(21번 칸)가 시작되면 은빛 고리
        const D = PETS.stag, f = g.pose === 'wag' && !g.tgt && g.frame == null && g.wagAt != null ? this.actIdle(this.t - g.wagAt, D, g) : -1;
        if (f === 21) g.rearAt ??= this.t; else if (f !== 20) g.rearAt = null;
        // 물 마시는 칸(14)에선 주둥이 닿은 수면에 물결이 동그랗게 퍼짐
        if (f === 14 && g.sipBase != null) { const mx = x + (g.dir || 1) * 4.7, my = yl - 1.6; draw.push({ base: 1e9, f: () => this.drawSip(mx, my) }); }
        if (g.rearAt != null && this.t - g.rearAt < 1) { const e = this.t - g.rearAt; draw.push({ base: 1e9, f: () => this.drawStagRear(x, yl, e) }); }
        (this.stagGlows ||= []).push({ x, y: yl });
      }
      const gift = this.state?.pets?.[g.uid]?.gift;
      if (gift) draw.push({ base: 1e9, f: () => this.drawGift(x, y - (PETS[g.kind].tall + 2.5 || 11.5) - (g.lift || 0) - (g.airZ || 0), this.t + g.ph * 5, !!gift.why) });
    }
    // 요정: 요정의 집 위를 맴돌다가 서버가 알려 준 밭으로 날아가 물·비료를 주고 돌아옴.
    // 날아다니니 어떤 그림 뒤에도 가려지지 않게 맨 위에 그림
    for (const F of this.updateFairies(dt, decor)) {
      if (!inView(F.x, F.y)) continue;
      draw.push({ base: 1e9 - 1 + F.y * 1e-6, f: () => this.drawFairy(F) });
    }
    // 일꾼마다: 그림 + 말풍선 + 이름표(어느 프로젝트 세션인지)
    const many = this.crew.size > 1;
    // 밤: 일꾼이 랜턴을 들고 나옴 (해 질 녘부터 서서히). 불빛은 아래 낮/밤에서
    const lanternA = Math.max(0, Math.min(1, (light.night - 0.3) * 3));
    const lanterns = [];
    for (const f of this.crew.values()) {
      const seat = f.seat && !f.tgt ? this.seatPose(f) : null;
      if (seat?.ride?.mode === 'in') continue; // 🎃 마차 안에 탄 동안은 안 보임 (이름표·말풍선도)
      const fx = seat ? seat.x : iso.x(f.i, f.j), fy = seat ? seat.y + 3.2 : this.gy(f.i, f.j);
      if (seat) {
        if (seat.ride && seat.ride.mode !== 'sit') { // 🍉 미끄럼틀: 오르고 걷는 동안은 서 있는 그림 (발이 그 자리) · 🥕 로켓: 영차(pull)·엉덩방아(fall)·지켜봄(stand)
          const R = seat.ride, who = f.ai === 'codex' ? 'codex' : 'farmer', side = (R.dir === 'left') !== (seat.m < 0) ? 'left' : 'right'; // 그림이 뒤집힌 자리면 보는 쪽도 반대
          const pose = R.mode === 'pull' ? `pull-${side}-${Math.floor(R.h / 0.38) % 2}` : R.mode === 'crank' ? `pull-${side}-${Math.floor(3 * R.h + 1.6 * R.h * R.h) % 2}` : R.mode === 'drink' || R.mode === 'ice' ? 'down-0' : R.mode === 'brainfreeze' ? `${['left', 'down', 'right', 'down'][Math.floor(R.h / 0.18) % 4]}-0` : R.mode === 'dizzy' ? `${['left', 'down', 'right', 'down'][Math.floor(R.h / 0.3) % 4]}-0` : R.mode === 'fall' ? `fall-${side}-${R.h < 0.45 ? 0 : 1}` : R.mode === 'hop' ? `${['down', 'right', 'down', 'left'][Math.floor(R.h / 1.6) % 4]}-${R.air > 0.25 ? 1 : 0}` : R.mode === 'hula' ? `${['down', 'down', 'left', 'down', 'down', 'right'][Math.floor((R.h + f.key.length * 0.3) / 1.3) % 6]}-${Math.floor(R.hula / Math.PI) & 1}` : `${seat.dir}-${R.mode === 'stand' ? 0 : R.step}`;
          const nm = this.partyName(f, `${who}-${pose}${f.hat ? `~${f.hat}` : ''}`);
          if (R.mode !== 'hula' && !f.hulaWarm && this.season === 'winter' && this.state?.decor?.find((x) => x.uid === f.seat?.uid)?.id === 'pineapple-stage') { f.hulaWarm = true; for (const dd of ['down', 'left', 'right']) for (const fr of [0, 1]) this.hulaName(f, `${who}-${dd}-${fr}${f.hat ? `~${f.hat}` : ''}`); } // 무대로 오르는 동안 목도리 벗은 그림을 미리 만들어 둠
          if (R.mode === 'hula') { const hn = this.hulaName(f, nm); if (inView(fx, fy)) draw.push({ base: seat.base, f: () => this.drawHula(hn, seat.x, seat.y, R.hula) }); } // 🍍 엉덩이 살랑 · 몸 기울기 · 풀치마 · 꽃목걸이
          else if (inView(fx, fy)) draw.push({ base: seat.base, f: () => this.drawSprite(nm, seat.x, seat.y) });
          if (R.mode === 'hula') { const lx = seat.x, ly = seat.y; if (Math.random() < dt * 0.9) this.popCorn(lx + (Math.random() - 0.5) * 8, ly - 30, Math.random() < 0.6 ? 'note' : 'petal'); } // 🍍 꽃목걸이 · 음표·꽃잎
          if (R.mode === 'hop') { // 🍇 젤리에 닿는 순간: 출렁 물결 + 가끔 포도알이 톡
            const down = R.air < 0.12, was = f.hopDown; f.hopDown = down;
            if (down && !was) { (this.jellyRings ||= []).push({ x: seat.x, y: seat.y, t0: this.t }); const sd = f.seat && this.state?.decor?.find((x) => x.uid === f.seat.uid); if (sd) (this.jellyHit ||= {})[sd.uid] = this.t; if (Math.random() < 0.45) this.popCorn(seat.x + (Math.random() - 0.5) * 6, seat.y - 1, 'grape'); if (Math.random() < 0.08) this.say(pick(SAYINGS.jellyBoing), f); }
          }
          if (R.mode === 'ice' || R.bowl) { const hh = R.mode === 'ice' ? R.h : 0; draw.push({ base: seat.base + 0.0004, f: () => this.drawIceBowl(seat.x, seat.y, hh) }); if (R.mode === 'ice' && Math.random() < dt * 1.2) this.popCorn(seat.x + 4, seat.y - 12, 'snow'); }
          if (R.mode === 'brainfreeze' && R.h < 0.4 && !(f.freezeAt > this.t - 2)) { f.freezeAt = this.t; this.say(pick(SAYINGS.iceFreeze), f); }
          if (R.mode === 'drink') { draw.push({ base: seat.base + 0.0004, f: () => this.drawMilkSip(seat.x, seat.y, R.h) }); if (R.h > 1.9 && !(f.milkUntil > this.t + 50)) { f.milkUntil = this.t + 60; this.popCorn(seat.x, seat.y - 22, 'heart'); if (Math.random() < 0.5) this.say(pick(SAYINGS.milkAh), f); } } // 🍓 꿀꺽꿀꺽 → 캬~ (분홍 수염 1분)
          if (f.milkUntil > this.t && f.ai !== 'codex' && R.mode !== 'drink' && R.mode !== 'in') { /* Codex 는 입이 없어 수염 없음 */ const dd = R.mode === 'stand' || R.mode === 'walk' ? seat.dir : 'down'; draw.push({ base: seat.base + 0.0003, f: () => this.drawMilkMoustache(seat.x, seat.y - (R.step && R.mode === 'walk' ? 0.5 : 0), dd, Math.min(1, (f.milkUntil - this.t) / 3)) }); }
        } else if (inView(fx, fy)) draw.push({ base: seat.base, f: () => this.drawSitting(f, seat) });
        if (seat.ride?.land) { const L = seat.ride.land; draw.push({ base: seat.base - 0.0005, f: () => { this.drawRipples(L.x, L.y, L.h); this.drawLandSplash(L.x, L.y, L.h, L.seed, true); } }, { base: seat.base + 0.003, f: () => this.drawLandSplash(L.x, L.y, L.h, L.seed, false) }); } // 🍉 풀장에 풍덩: 물결은 일꾼 밑, 물방울은 앞
        if (seat.ride?.splash != null && seat.ride.splash !== false) draw.push({ base: seat.base + 0.002, f: () => this.drawSplash(seat.x, seat.y + 2, 0, 2.2) }); // 풍덩
        if (seat.over) draw.push({ base: seat.base + 0.001, f: seat.over });
        // 해먹에서 낮잠: 머리 위로 z z z
        if (seat.lie) { const u = 32.55 / 124, hx = seat.x + seat.lie.hx * 26 * u, hy = seat.y + seat.lie.hy * 26 * u; draw.push({ base: 1e9, f: () => this.drawZzz(hx, hy + 2, { dir: seat.m, ph: 0.3 }) }); }
      } else {
        // 마우스를 올린 일꾼: 발밑에 반짝이는 고리
        if (f.key === this.hoverWorker || (this.flash?.key === f.key && this.t - this.flash.t < 2.5)) draw.push({ base: -1e6 + fy, f: () => this.drawPickRing(fx, fy) });
        const name = this.partyName(f, `${f.ai === 'codex' ? 'codex' : 'farmer'}-${f.dir}-${f.frame}${f.hat ? `~${f.hat}` : ''}`), ang = this.skateAngle(f), lift = this.bridgeLift(f.i, f.j);
        if (!ang) put(name, fx, fy - lift, this.actorBase(f.i, f.j, fy));
        if (f.party && this.t < f.party.until && f.tgt && !ang && inView(fx, fy)) draw.push({ base: this.actorBase(f.i, f.j, fy) - 0.0005, f: () => this.drawPartyTwinkle(fx, fy - lift, f.key.length * 0.37) }); // 🎃 파티룩 발밑 반짝이
        if (f.milkUntil > this.t && f.ai !== 'codex' && !ang && inView(fx, fy)) draw.push({ base: this.actorBase(f.i, f.j, fy) + 0.0003, f: () => this.drawMilkMoustache(fx, fy - lift - (f.frame & 1 ? 0.5 : 0), f.dir, Math.min(1, (f.milkUntil - this.t) / 3)) }); // 🍓 분홍 우유 수염
        else if (inView(fx, fy)) draw.push({ base: this.actorBase(f.i, f.j, fy), f: () => { const c = this.ctx; c.save(); c.translate(fx, fy - lift); c.rotate(ang); this.drawSprite(name, 0, 0); c.restore(); } }); // ❄️ 미끄러지기·꽈당: 발을 축으로 기울임
        if (lanternA > 0 && !f.fall && inView(fx, fy)) {
          const [hx, hy] = LANTERN_HAND[f.dir]?.[f.frame & 1] || LANTERN_HAND.down[0];
          const lx = fx + hx, ly = fy + hy - LANTERN_GRIP, ph = (f.key.length * 1.7) % 6.28;
          const ang = Math.sin(this.t * 5.5 + ph) * (f.tgt ? 0.32 : 0.07);
          lanterns.push({ x: lx - Math.sin(ang) * 2.75 * LANTERN_K, y: ly + 2.75 * LANTERN_K, ph }); // 빛: 유리 가운데
          draw.push({ base: this.actorBase(f.i, f.j, fy) + 0.001, f: () => this.drawLantern(lx, ly, ang, lanternA) });
        }
      }
      if (f.bubble) {
        const p = this.screenPct(fx, fy - 20);
        f.bubble.style.left = `${p.l}%`;
        f.bubble.style.top = `${p.t}%`;
      }
      // 브라우저로 화면을 확인하는 중: 머리 위에 🖥️ (말풍선이 뜨면 잠깐 숨김)
      const scr = f.browser && !f.goingHome && !this.edit;
      if (scr && !f.screen) { f.screen = document.createElement('div'); f.screen.className = 'wscreen'; f.screen.textContent = '🖥️'; f.screen.title = tr('브라우저로 화면 확인 중'); this.floatLayer.append(f.screen); }
      if (f.screen) {
        if (!scr) { f.screen.remove(); f.screen = null; }
        else {
          const p = this.screenPct(fx, fy - (seat ? 22 : 26));
          f.screen.style.left = `${p.l}%`;
          f.screen.style.top = `${p.t}%`;
          f.screen.style.opacity = f.bubble ? 0 : 1;
        }
      }
      // 머리 위 이름표: 위 줄은 세션 이름(짧게), 아래 줄은 작은 글씨로 프로젝트 폴더. 세션 이름이 없으면 폴더 한 줄
      // hideNames: '이름 숨기기'(화면 공유할 때) — 세션·프로젝트 이름 대신 'Claude 1' 처럼 (왼쪽 카드와 같은 번호)
      const nm = f.label && !this.hideNames ? tr(f.label) : '';
      const masked = this.hideNames && f.key !== 'me' ? this.maskName(f) : null;
      const gname = f.guest ? (this.hideNames || !f.guestName ? tr('손님') : `🏡 ${f.guestName.length > 14 ? `${f.guestName.slice(0, 13)}…` : f.guestName}`) : null;
      const top = f.key === 'me' ? null : gname || masked || (nm ? (nm.length > 18 ? `${nm.slice(0, 17)}…` : nm) : f.project || null);
      const sub = top && !f.guest && !masked && nm && f.project ? f.project : '';
      if (top && !f.tag) {
        f.tag = document.createElement('div'); f.tag.className = f.guest ? 'wtag guest' : f.ai === 'codex' ? 'wtag codex' : 'wtag';
        f.tag.append(document.createElement('b'), document.createElement('small'));
        this.floatLayer.append(f.tag);
      }
      if (f.tag) {
        if (!top) { f.tag.remove(); f.tag = null; continue; }
        const [tb, ts] = f.tag.children;
        const shown = f.tagMore ? t('{name} 외 {n}명', { name: top, n: f.tagMore }) : top; // 🧑‍🌾 몰려 선 일꾼들 (spreadTags)
        if (tb.textContent !== shown) tb.textContent = shown;
        if (ts.textContent !== sub) { ts.textContent = sub; ts.hidden = !sub; }
        const p = this.screenPct(fx, fy + 3);
        f.tag.style.left = `${p.l}%`;
        f.tag.style.top = `${p.t}%`;
        f.tag.style.opacity = f.bubble || f.tagHide ? 0 : many ? 1 : 0.85;
      }
    }
    this.spreadTags();
    draw.sort((a, b) => a.base - b.base);
    for (const d of draw) d.f();
    if ((this.plantMode || this.toolMarks) && s && !this.edit) this.drawPlantFields(true);
    if (!this.edit) this.drawPlotPing();
    // 벌: 날아다니므로 모든 것 위에 (밤엔 벌통에서 쉼)
    if (light.night < 0.6) this.drawBees(dt, decor, inView);
    // 🏠 농가 위 ✨: 아직 안 들인 농장 설비(자동 수확기·파종기)를 지금 코인으로 살 수 있으면 — 눌러 보라는 표시
    const hint = !this.edit && !house.hidden && s?.upgrades?.filter((u) => HOUSE_GEAR.has(u.id) && !u.level && u.cost != null && s.coins >= u.cost).sort((a, b) => a.cost - b.cost)[0];
    if (hint && house.sp && inView(house.x, house.y)) {
      // 그림 위쪽 여백을 빼고 지붕 꼭대기 바로 위에서 통통 튐 (확대와 상관없이 화면에서 늘 같은 크기)
      const z = (this.cssScale || 2.5) * this.cam.z, top = house.y - house.sp.ay * 0.8 - 18 / z + Math.abs(Math.sin(this.t * 3)) * -6 / z;
      this.drawPill(house.x, top, `✨ ${hint.emoji}`, false, 17);
    }

    // 모닥불 / 굴뚝 연기
    for (const { x: fx0, y } of fires) {
      const fy0 = y - 3;
      // 불똥 + 옅은 연기 (불꽃 자체는 drawFlame)
      if (Math.random() < dt * 5 * fire) this.particles.push({ k: 'flame', x: fx0 + (Math.random() - 0.5) * 6, y: fy0 - 8, life: 0.6 + Math.random() * 0.4, max: 1 });
      // 연기: 맑은 날엔 옅게, 비 오는 날(불 꺼짐)엔 진한 회색 연기가 자욱하게
      if (Math.random() < dt * (0.8 + rain * 5)) this.particles.push({ k: 'smoke', x: fx0 + (Math.random() - 0.5) * 4, y: fy0 - 14, life: 2.4 + rain, max: 2.4 + rain, wet: rain > 0.5 });
    }
    // 비로 모이는 물: 가장 큰 물 위에 10초마다 +💧 표시 (물이 하나도 없으면 농가 위)
    if (s?.weather === 'rain' && this.t - (this.lastRainFloat ?? 0) > 10) {
      this.lastRainFloat = this.t;
      const P = this.pool() || { i: door().i, j: door().j - 1 };
      this.float(`+💧${(s.rainWater * 10).toFixed(1)}`, iso.x(P.i, P.j), iso.y(P.i, P.j) - 14, '#bfe6ff');
    }
    // 계절에 날리는 것 (겨울엔 늘 눈, 비 오는 날은 함박눈)
    if (!this.edit) seasonParticles(this.season, this.particles, v, dt, rain, ZONE_SHOWN.has('moss') ? (x) => x > MOSS_X + 10 : null); // 🍄 이끼 숲엔 눈·낙엽이 안 내림
    // 빗줄기 (겨울엔 눈으로 대신)
    if (this.season !== 'winter') for (let n = Math.floor(rain * dt * 220 + Math.random()); n > 0; n--) {
      const gx = v.x + Math.random() * (v.w + 40) - 20, gy = v.y + Math.random() * (v.h + 20);
      this.particles.push({ k: 'rain', x: gx - 20, y: gy - 80 - Math.random() * 60, gx, gy, life: 3 });
    }
    // 잼 공방 굴뚝: 몽글몽글 피어올라 커지면서 바람에 밀려 흩어지는 연기 (비 오면 조금 진하게)
    for (const c of chimneys) {
      if (Math.random() < dt * 3.2) this.particles.push({ k: 'puff', x: c.x + (Math.random() - 0.5) * 2, y: c.y, life: 3.2 + Math.random(), max: 4.2, seed: Math.random() * 6, wet: rain > 0.5 });
    }
    const hs = house.sp;
    if (hs.m.smoke && !house.hidden && Math.random() < dt * 1.5) this.particles.push({ k: 'smoke', x: house.x + (house.m * hs.m.smoke[0]) / S, y: house.y + hs.m.smoke[1] / S, life: 2.8, max: 2.8 });

    this.drawParticles(dt);

    // 꾸미기 미리보기: 초록 = 놓을 수 있음, 빨강 = 막힘
    if (this.edit) this.drawHiveWarnings();
    if (this.edit && this.editTile) this.drawEditPreview();
    if (this.spreadPreview) this.drawSpreadPreview();
    if (this.careFx?.length) this.drawCareFx();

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

    // 비: 흐린 하늘 (겨울 눈 오는 날은 하얗게 흐림)
    if (rain > 0.01) { ctx.fillStyle = this.season === 'winter' ? `rgba(200,212,230,${0.22 * rain})` : `rgba(55,65,90,${0.3 * rain})`; ctx.fillRect(v.x - 1, v.y - 1, v.w + 2, v.h + 2); }
    // 계절 색감
    if (seasonTint[this.season]) { ctx.fillStyle = seasonTint[this.season]; ctx.fillRect(v.x - 1, v.y - 1, v.w + 2, v.h + 2); }
    // 구름 그림자: 크기가 다른 둥근 덩이를 이어 붙인 뭉게구름 (땅에 눕혀 납작) · 옅은 바깥 테두리로 가장자리를 부드럽게
    const shade = 0.08 + rain * 0.1;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x - c.r * 2 > VIEW.x1) c.x = VIEW.x0 - c.r * 2;
      c.lobes ||= cloudLobes(c.r, c.y);
      for (const [grow, a] of [[1.18, shade * 0.45], [1, shade]]) {
        ctx.fillStyle = `rgba(10,30,20,${a})`; ctx.beginPath(); // 한 경로로 채워 겹친 곳이 더 진해지지 않음
        for (const [dx, dy, r] of c.lobes) { ctx.moveTo(c.x + dx + r * grow, c.y + dy); ctx.ellipse(c.x + dx, c.y + dy, r * grow, r * grow * 0.45, 0, 0, Math.PI * 2); }
        ctx.fill();
      }
    }

    this.drawMossMotes(v, light.night);
    // 나비 / 반딧불
    for (const b of this.critters.slice(0, critterCount(this.season))) {
      b.ph += dt;
      const bx = iso.x(b.i, b.j) + Math.sin(b.ph * 0.7) * 40, by = this.gy(b.i, b.j) + Math.sin(b.ph * 1.3) * 12 - 10;
      if (light.night > 0.6) this.bugs.push({ x: bx, y: by, a: 0.5 + 0.5 * Math.sin(b.ph * 4) });
      else if (light.night < 0.4) {
        const wing = 0.5 + Math.abs(Math.sin(b.ph * 14)) * 1.3;
        ctx.fillStyle = b.i > 12 ? '#ffffff' : '#ffd84a';
        ctx.strokeStyle = 'rgba(29,26,23,.8)'; ctx.lineWidth = 0.3;
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(bx + sx * wing * 0.7, by, wing * 0.7, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      }
    }

    // 낮/밤
    // 해질녘·새벽: 반투명 색 막을 덮으면 그림자까지 밝아져 뿌옇게 보임 → 노을빛·저녁 어스름은 '곱하기'로 물들이고
    // (어두운 곳은 어두운 채로, 대비 유지), 남색 밤 막은 밤이 깊어질수록만(night²) 덮음. 한밤 화면은 예전과 같음
    if (light.dusk > 0 || (light.night > 0 && light.night < 1)) {
      const mix = (a, b, k) => Math.round(a + (b - a) * k), dim = light.night - light.night ** 2;
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      if (light.dusk > 0) { ctx.fillStyle = `rgb(255,${mix(255, 206, light.dusk)},${mix(255, 162, light.dusk)})`; ctx.fillRect(v.x - 1, v.y - 1, v.w + 2, v.h + 2); }
      if (dim > 0) { ctx.fillStyle = `rgb(${mix(255, 150, dim)},${mix(255, 155, dim)},${mix(255, 200, dim)})`; ctx.fillRect(v.x - 1, v.y - 1, v.w + 2, v.h + 2); }
      ctx.restore();
    }
    if (light.night > 0) {
      ctx.fillStyle = `rgba(14,22,70,${0.55 * light.night ** 2})`; ctx.fillRect(v.x - 1, v.y - 1, v.w + 2, v.h + 2);
      ctx.globalCompositeOperation = 'lighter';
      const glow = (x, y, r, a) => {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, `rgba(255,190,90,${a * light.night})`); g.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const b of [barn, hall, stall]) if (!b.hidden) for (const [gx, gy] of b.sp.m.glows || []) glow(b.x + (b.m * gx) / S, b.y + gy / S, 14, 0.35);
      // 집 창문: 기본 몇 개만 켜져 있고, 오늘 밤 Claude 와 일한 만큼 하나씩 더 켜짐 (새로 켜지는 창은 깜빡이며)
      if (!house.hidden) {
        const sp = house.sp, gl = sp.m.glows || [], lit = this.houseLit(dt, s?.lateNight || 0, gl.length), q = sp.w / sp.c.width;
        gl.forEach(([gx, gy], n) => {
          const r = HOUSE_WINDOW_ORDER.indexOf(n), a = s?.guest && sp.m.tower?.includes(n) ? 1 : Math.max(0, Math.min(1, lit - (r < 0 ? n : r))); // 🛏️ 손님이 묵으면 다락방 창은 밤새 켜짐
          if (a <= 0) return;
          const fl = a < 1 ? 0.75 + 0.25 * Math.sin(this.t * 37 + n) : 1; // 막 켜지는 창은 깜빡깜빡
          const p = sp.panes?.[n];
          if (p) { // 유리를 불 켠 색으로 (어둠 위에 그대로)
            ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a * fl * light.night;
            ctx.translate(house.x, house.y); ctx.scale(house.m, 1);
            ctx.drawImage(p.c, -sp.ax + p.x * q, -sp.ay + p.y * q, p.c.width * q, p.c.height * q);
            ctx.restore();
          }
          glow(house.x + (house.m * gx) / S, house.y + gy / S, 14, 0.35 * a * fl);
        });
      }
      this.drawTrainLights(light.night); // 🚝 열차 창문·전조등
      ctx.globalCompositeOperation = 'lighter';
      // 🥚 황금알: 밤엔 금빛이 어둠 위로 은은하게, 반짝이는 순간엔 별도 또렷하게
      for (const e of this.eggLights || []) {
        glow(e.x, e.y - 2.4, 11 + Math.sin(e.t * 3) * 1.2, 0.5 * light.night);
        const ph = e.t % 2.2, zs = Math.max(1, 2.4 / this.cam.z);
        if (ph < 0.7) {
          const k = Math.sin((ph / 0.7) * Math.PI) * light.night;
          this.drawEggBeam(e.x, e.y - 2, k, zs);
          this.drawEggGlint(e.x + 1.2 * zs, e.y - 4.4 * zs, (1 + k * 2.4) * zs, k);
        }
      }
      // 🌠 하늘의 별 (지나가는 별·떨어지는 중인 별)
      if (this.skyStars?.length) {
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, 0.4 + light.night);
        for (const ps of this.skyStars) this.drawShootingStar(ps, Math.max(1, 2.2 / this.cam.z));
        ctx.restore();
      }
      if (this.giftPops?.length) { ctx.save(); for (const p of this.giftPops) this.drawGiftPop(p); ctx.restore(); }
      this.drawSkyLanterns(dt, pavilions, light.night);
      if (this.starPops?.length) {
        ctx.save(); ctx.globalAlpha = Math.min(1, 0.4 + light.night);
        for (const p of this.starPops) this.drawStarPop(p, Math.max(1, 2 / this.cam.z));
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      // 일꾼 랜턴 불빛 (살짝 일렁임)
      for (const l of lanterns) glow(l.x, l.y, 17 + Math.sin(this.t * 9 + l.ph) * 0.8 + Math.sin(this.t * 23 + l.ph) * 0.5, 0.55 * lanternA);
      for (const l of lamps) glow(l.x, l.y, 22 + Math.sin(this.t * 3 + l.x) * 1.5, 0.5);
      // 햇빛 온실: 낮에 모은 햇빛이 유리 안에서 은은하게 (줄지어 있어도 너무 밝지 않게 옅게, 천천히 숨 쉬듯)
      for (const g of greens) glow(g.x, g.y, 15, 0.2 + Math.sin(this.t * 0.9 + g.seed) * 0.04);
      for (const d of decor) if (d.id === 'heart-tree') { const c = centerOf(d), x = iso.x(c.i, c.j), y = iso.y(c.i, c.j); if (inView(x, y)) { const m = d.flip ? -1 : 1, lamp = (col, a, dx, dy, r) => { ctx.globalAlpha = a * light.night; ctx.drawImage(this.softGlow(col), x + dx * m - r, y + dy - r, r * 2, r * 2); }; lamp('255,190,100', 0.5 + Math.sin(this.t * 1.1) * 0.08, -10.5, 4, 21); lamp('255,190,100', 0.42 + Math.sin(this.t * 2.3) * 0.05, -35.9, 2.5, 9); lamp('120,225,235', 0.34 + Math.sin(this.t * 0.9) * 0.06, 31.3, 7, 11); } } // 🌳 문 · 돌등 · 뿌리 옆 버섯에서 새어 나오는 빛
      // 🍄 이끼 숲에 저절로 난 버섯: 미리 그려 둔 빛 한 장을 숨 쉬듯
      if (ZONE_SHOWN.has('moss')) for (const tr of trees) if (tr.lamps) {
        const q = (0.86 + Math.sin(this.t * 0.9 + tr.ph) * 0.14) * light.night; let far = 0, col0 = '';
        for (const [a, b, r, col, al] of tr.lamps) { ctx.globalAlpha = al * q; ctx.drawImage(this.softGlow(col), tr.x + a - r, tr.y + b - r, r * 2, r * 2); if (r > far) { far = r; col0 = col; } }
        ctx.globalAlpha = 0.3 * q; ctx.drawImage(this.softGlow(col0), tr.x - far * 1.1, tr.y - far * 0.42, far * 2.2, far * 0.9); // 발치에 번지는 빛
      }
      if (ZONE_SHOWN.has('moss')) for (const tr of trees) if (tr.glow) { ctx.globalAlpha = (0.42 + Math.sin(this.t * 1.3 + tr.glow) * 0.18) * light.night; ctx.drawImage(this.softGlow('120,240,225'), tr.x - 15, tr.y - 21, 30, 30); }
      ctx.globalAlpha = 1;
      // 버섯 군락: 어둠 위에 분홍빛으로 숨 쉬듯 빛나고, 포자가 반짝이며 떠오름
      for (const m of shrooms) {
        const pulse = 0.7 + Math.sin(this.t * 1.6 + m.seed) * 0.3, cy = m.y - 5;
        const g = ctx.createRadialGradient(m.x, cy, 1, m.x, cy, 16);
        // 무지개 버섯은 빛깔이 천천히 바뀜
        const col = m.rainbow ? hslRgb((this.t * 25 + m.seed * 40) % 360) : '255,150,170';
        g.addColorStop(0, `rgba(${col},${0.45 * pulse * light.night})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.fillRect(m.x - 16, cy - 16, 32, 32);
        for (let k = 0; k < 5; k++) {
          const c = (this.t * 0.22 + k / 5 + m.seed) % 1;
          ctx.fillStyle = `rgba(255,225,200,${0.9 * Math.sin(c * Math.PI) * light.night})`;
          ctx.beginPath(); ctx.arc(m.x + Math.sin(c * 6 + k * 2) * 4 + (k - 2) * 2.2, m.y - 6 - c * 16, 0.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      // 🎄 눈꽃 트리: 전구마다 제 빛깔로 천천히 깜빡이고(서로 다른 박자), 꼭대기 별은 금빛으로 은은하게
      for (const tr of snowTrees) {
        tr.pts.forEach((p, k) => {
          if (this.coveredAt(fronts, p.x, p.y, tr.base)) return; // 앞에 놓인 장식(정자 지붕 등)에 가려진 전구는 빛도 안 보이게
          const on = 0.55 + 0.45 * Math.sin(this.t * (1.6 + (k % 5) * 0.35) + tr.seed + k * 2.1);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 3.2);
          g.addColorStop(0, `rgba(${p.c},${0.85 * on * light.night})`); g.addColorStop(1, `rgba(${p.c},0)`);
          ctx.fillStyle = g; ctx.fillRect(p.x - 3.2, p.y - 3.2, 6.4, 6.4);
        });
        const tw = 0.85 + Math.sin(this.t * 3.1 + tr.seed) * 0.15;
        if (!this.coveredAt(fronts, tr.star.x, tr.star.y, tr.base)) { glow(tr.star.x, tr.star.y, 12 * tw, 0.5 * tw); this.drawTwinkle(tr.star.x, tr.star.y, 1.6 * tw, 0.9 * light.night); }
      }
      // 별빛 가로등: 보통 가로등보다 밝고 크게 일렁이는 빛 + 둘레에서 반짝이는 작은 별
      for (const l of starLamps) {
        const tw = 0.85 + Math.sin(this.t * 5.3 + l.seed) * 0.1 + Math.sin(this.t * 13.1 + l.seed * 3) * 0.05;
        glow(l.x, l.y, 30 * tw, 0.6 * tw);
        glow(l.x, l.y, 9, 0.5);
        for (let k = 0; k < 4; k++) {
          const c = (this.t * 0.45 + k / 4 + l.seed) % 1, a = Math.sin(c * Math.PI) ** 2 * light.night;
          const ang = k * 1.9 + l.seed + Math.floor(this.t * 0.45 + k / 4 + l.seed) * 2.4, r = 6 + (k % 2) * 5;
          this.drawTwinkle(l.x + Math.cos(ang) * r, l.y + Math.sin(ang) * r * 0.8, 1.2 + (k % 2) * 0.6, a);
        }
      }
      // 🎈 열기구: 밤엔 풍선 안이 등불처럼 은은하고, 버너가 불을 뿜으면 확 밝아짐 + 바구니 작은 등
      for (const b of Object.values(this.balloonAt || {})) {
        if (Math.abs(b.at - this.t) > 0.25) continue; // 이번 프레임에 그린 것만
        const r = 17 + b.burn * 4, a = 0.16 + 0.5 * b.burn, gg = ctx.createRadialGradient(b.x, b.top - 26, 2, b.x, b.top - 26, r);
        gg.addColorStop(0, `rgba(255,170,80,${a * light.night})`); gg.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(b.x, b.top - 26, r * 0.85, r, 0, 0, Math.PI * 2); ctx.fill();
        glow(b.x, b.top - 1.5, 5, 0.55);
      }
      // 🎡 관람차: 테두리 전구 32개가 바퀴와 함께 돌며, 불빛이 차례로 밝아지는 물결이 바퀴를 따라 흐름 (그림 속 전구 자리 = 11.25° 마다, 반지름 0.957)
      for (const f of ferrisLights) {
        const F = FERRIS['ferris-wheel'], ang = this.ferrisAngle(F, f.m), R = (F.d / 2) * 0.957;
        for (let k = 0; k < 32; k++) {
          const a = ang + (k * Math.PI) / 16, wave = 0.5 + 0.5 * Math.sin(this.t * 3 - k * 0.79);
          const bx = f.x + Math.cos(a) * R, by = f.y + Math.sin(a) * R, gg = ctx.createRadialGradient(bx, by, 0, bx, by, 2.2);
          gg.addColorStop(0, `rgba(255,236,170,${(0.2 + 0.3 * wave) * light.night})`); gg.addColorStop(1, 'rgba(255,200,110,0)');
          ctx.fillStyle = gg; ctx.fillRect(bx - 2.2, by - 2.2, 4.4, 4.4);
        }
      }
      // 🎡 펫이 탄 곤돌라: 안에 켠 등불이 따뜻하게 새어 나옴 (살짝 일렁임)
      if (this.ferrisLitT === this.t) for (const l of this.ferrisLit) {
        const fl = 1 + Math.sin(this.t * 7 + l.ph) * 0.05 + Math.sin(this.t * 17 + l.ph * 3) * 0.03;
        glow(l.x, l.y, 8 * fl, 0.22 * light.night); glow(l.x, l.y - 1, 3, 0.18 * light.night);
      }
      // 🌰 군밤 기계 공기구멍: 숯불빛이 구멍마다 조금씩 다르게 일렁이며 새어 나옴
      for (const h of emberHoles) {
        if (this.coveredAt(fronts, h.x, h.y, h.base)) continue;
        const fl = 0.75 + 0.25 * Math.sin(this.t * 4.3 + h.ph) * Math.sin(this.t * 2.1 + h.ph * 2.7), gg = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 1.6);
        gg.addColorStop(0, `rgba(255,190,90,${0.75 * fl * light.night})`); gg.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = gg; ctx.fillRect(h.x - 1.6, h.y - 1.6, 3.2, 3.2);
      }
      // ♨️ 석등 · 🎆 등롱: 은은하게 일렁이는 등불
      for (const l of themeLights) { // 🎪 테마 소품 등불 (반딧불 병은 병마다 따로 깜빡)
        if (l.fn) { l.fn(); continue; }
        if (this.coveredAt(fronts, l.x, l.y, l.base)) continue;
        const L = l.L, col = L.col || '255,190,90', k = L.pulse ? 0.45 + 0.55 * Math.max(0, Math.sin(this.t * 1.7 + l.seed + l.k * 2.3)) : 1 + Math.sin(this.t * 3 + l.x) * 0.06, r = L.r * (L.pulse ? 1 : k);
        const g = ctx.createRadialGradient(l.x, l.y, 0.5, l.x, l.y, r);
        g.addColorStop(0, `rgba(${col},${L.a * (L.pulse ? k : 1) * light.night})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
      }
      for (const l of warmLamps) { if (l.base != null && this.coveredAt(fronts, l.x, l.y, l.base)) continue; const fl = 1 + Math.sin(this.t * 5 + l.x) * 0.06; glow(l.x, l.y, 9 * fl, 0.4); glow(l.x, l.y, 2.5, 0.5); }
      // 🫐 블루베리 우주선 창문: 보랏빛이 천천히 차례로 일렁임
      for (const u of ufoWins) {
        const fl = 0.7 + 0.3 * Math.sin(this.t * 2 + u.ph), gg = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, 4.5);
        gg.addColorStop(0, `rgba(215,170,255,${0.75 * fl * light.night})`); gg.addColorStop(1, 'rgba(150,90,255,0)');
        ctx.fillStyle = gg; ctx.fillRect(u.x - 4.5, u.y - 4.5, 9, 9);
      }
      // 🗼 등대: 등실 불빛과, 빙글빙글 돌며 땅을 훑는 빛줄기 (뒤쪽을 향할 땐 탑에 가려 옅게)
      for (const b of beacons) {
        glow(b.x, b.y, 16, 0.7);
        const a = this.t * 0.9 + b.seed, L = 95, half = 0.16;
        const back = Math.sin(a) < 0 ? 0.35 : 1;
        const P = (ang, r) => [b.x + Math.cos(ang) * r, b.y + Math.sin(ang) * r * 0.5 + r * 0.18];
        const [x1, y1] = P(a - half, L), [x2, y2] = P(a + half, L), [xm, ym] = P(a, L);
        const g = ctx.createLinearGradient(b.x, b.y, xm, ym);
        g.addColorStop(0, `rgba(255,235,160,${0.42 * back * light.night})`); g.addColorStop(1, 'rgba(255,235,160,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(x1, y1); ctx.quadraticCurveTo(xm + (xm - b.x) * 0.08, ym + (ym - b.y) * 0.08, x2, y2); ctx.closePath(); ctx.fill();
        const r = 14, gx = xm, gy = ym; // 빛이 닿은 땅
        const gg = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
        gg.addColorStop(0, `rgba(255,235,160,${0.22 * back * light.night})`); gg.addColorStop(1, 'rgba(255,235,160,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(gx, gy, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      // 🌳 세계수: 가지에 매단 등불이 켜지고, 잎 둘레를 반딧불이 맴돎
      // 🦌 은빛 수사슴: 밤엔 몸이 은은하게 빛남 · 💧 이슬 샘 물빛
      for (const p of this.stagGlows || []) {
        const r = 10 + Math.sin(this.t * 1.7) * 0.8, gg = ctx.createRadialGradient(p.x, p.y - 6, 0, p.x, p.y - 6, r);
        gg.addColorStop(0, `rgba(200,235,255,${0.32 * light.night})`); gg.addColorStop(1, 'rgba(200,235,255,0)');
        ctx.fillStyle = gg; ctx.fillRect(p.x - r, p.y - 6 - r, r * 2, r * 2);
      }
      for (const d of decor) if (d.id === 'dew-spring') {
        const K = 31 / 340, m = d.flip ? -1 : 1, c = centerOf(d), px = iso.x(c.i, c.j) + m * (170 - 170) * K, py = this.gy(c.i, c.j) + (134 - 203) * K;
        const r = 7 + Math.sin(this.t * 1.3 + d.i) * 0.6, gg = ctx.createRadialGradient(px, py, 0, px, py, r);
        gg.addColorStop(0, `rgba(140,230,240,${0.4 * light.night})`); gg.addColorStop(1, 'rgba(140,230,240,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      }
      // ⛏️ 발굴지 전구 줄: 알알이 작은 불빛 (하나씩 살짝 깜빡임)
      digTents.forEach(([[ix, iy], [cx, cy]], k) => { const f = 1 + Math.sin(this.t * 7.3 + k) * 0.05 + Math.sin(this.t * 2.9 + k * 2) * 0.05; glow(cx, cy, 12 * f, 0.34); glow(ix, iy, 4.5 * f, 0.4); glow(ix, iy, 1.6, 0.5); }); // 천막 안 등불: 천이 은은히 비침
      digBulbs.forEach(([px, py], k) => { const f = 1 + Math.sin(this.t * 3.1 + k * 1.9) * 0.1; glow(px, py, 3.2 * f, 0.28); glow(px, py, 1.1, 0.5); });
      for (const tr of treeLights) {
        tr.pts.forEach(([px, py], k) => glow(px, py, 9 + Math.sin(this.t * 2.1 + k * 1.7 + tr.seed) * 0.8, 0.5));
        if (this.season === 'winter') { // 겨울엔 반딧불 대신 반짝이는 눈 결정이 잎 사이로 천천히 내려앉음
          for (let k = 0; k < 20; k++) {
            const ph = tr.seed + k * 2.39, per = 9 + (k % 5) * 1.6, u = ((this.t + ph * 3) / per) % 1;
            const fx = tr.x + Math.sin(k * 7.13 + tr.seed) * 52 + Math.sin(u * 6.3 + k) * 4, fy = tr.y - 34 + ((k * 37) % 23) + u * 62;
            const tw = 0.5 + 0.5 * Math.sin(this.t * (2.6 + (k % 3)) + ph * 3), a = Math.min(1, u * 5, (1 - u) * 5) * (0.35 + 0.65 * tw) * light.night;
            const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 3.4);
            g.addColorStop(0, `rgba(235,246,255,${0.9 * a})`); g.addColorStop(1, 'rgba(200,225,255,0)');
            ctx.fillStyle = g; ctx.fillRect(fx - 3.4, fy - 3.4, 6.8, 6.8);
            const L = 1.4 + 2.2 * tw; // 반짝일 때 십자 빛살
            ctx.strokeStyle = `rgba(255,255,255,${0.85 * a})`; ctx.lineWidth = 0.45; ctx.beginPath();
            ctx.moveTo(fx - L, fy); ctx.lineTo(fx + L, fy); ctx.moveTo(fx, fy - L); ctx.lineTo(fx, fy + L);
            ctx.moveTo(fx - L * 0.5, fy - L * 0.5); ctx.lineTo(fx + L * 0.5, fy + L * 0.5); ctx.moveTo(fx - L * 0.5, fy + L * 0.5); ctx.lineTo(fx + L * 0.5, fy - L * 0.5); ctx.stroke();
          }
          continue;
        }
        for (let k = 0; k < 20; k++) {
          const ph = tr.seed + k * 2.39, u = this.t * (0.12 + (k % 4) * 0.03) + ph;
          const fx = tr.x + Math.cos(u) * (36 + (k % 3) * 12) + Math.sin(u * 2.3 + k) * 5;
          const fy = tr.y + Math.sin(u) * (18 + (k % 3) * 7) + Math.cos(u * 1.7 + k) * 8 + ((k % 5) - 2) * 8;
          const a = (0.5 + 0.5 * Math.sin(this.t * (2 + (k % 3)) + ph * 3)) * light.night;
          const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 3.2);
          g.addColorStop(0, `rgba(215,255,140,${0.95 * a})`); g.addColorStop(1, 'rgba(215,255,140,0)');
          ctx.fillStyle = g; ctx.fillRect(fx - 3.2, fy - 3.2, 6.4, 6.4);
        }
      }
      // 반딧불: 밤 어둠 위에 연두빛으로. 고양이 집 둘레에도 몇 마리씩 떠다님
      if (light.night > 0.6) {
        for (const g of this.pets?.values() || []) {
          if (!PETS[g.kind]?.hunt || !g.home) continue;
          const hx = iso.x(g.home.i, g.home.j), hy = iso.y(g.home.i, g.home.j);
          for (let k = 0; k < 4; k++) {
            const sp = 0.35 + k * 0.11, ph = g.ph * 20 + k * 1.7, tt = this.t * sp + ph;
            this.bugs.push({ x: hx + Math.cos(tt) * (14 + k * 4) + Math.sin(tt * 2.3) * 3, y: hy - 7 + Math.sin(tt * 1.4) * 6, a: 0.55 + 0.45 * Math.sin(this.t * 3 + k * 2) });
          }
        }
        for (const b of this.bugs) {
          const a = Math.max(0, b.a) * light.night, R = b.r || 4.5, gr = ctx.createRadialGradient(b.x, b.y, 0.2, b.x, b.y, R);
          gr.addColorStop(0, `rgba(220,255,130,${0.9 * a})`); gr.addColorStop(0.35, `rgba(190,255,90,${0.35 * a})`); gr.addColorStop(1, 'rgba(190,255,90,0)');
          ctx.fillStyle = gr; ctx.fillRect(b.x - R, b.y - R, R * 2, R * 2);
          ctx.fillStyle = `rgba(250,255,210,${a})`; ctx.beginPath(); ctx.arc(b.x, b.y, R * 0.12, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (fire > 0.03) for (const { x: fx0, y } of fires) glow(fx0, y - 7, (40 + Math.sin(this.t * 9) * 2 + Math.sin(this.t * 23) * 1.5) * (0.5 + fire * 0.5), (0.42 + Math.sin(this.t * 13) * 0.05) * fire);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.drawShroomSparkles(shrooms, light.night);
    this.drawQueenHouses(queenHouses, light.night);
    this.drawCrystals(crystals, light.night, rain);
    this.drawFireworks(dt, fwHills, light.night);
    this.drawFieldLabels(v);
    if (this.growSpot && !this.edit && !this.plantMode && !this.toolMarks) this.drawGrowSpot(true);
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    if (this.edit) this.particles = []; // 꾸미기 중엔 반짝이·흙먼지 같은 효과 없음
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      if (drawSeasonParticle(ctx, p, dt, this.t)) continue;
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
        case 'leaf':
          p.vy = Math.min(p.vy + 40 * dt, 14); p.x += (p.vx + Math.sin(p.life * 9) * 12) * dt; p.y += p.vy * dt;
          if (p.y > p.gy) p.y = p.gy;
          ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.3, 0.7, p.life * 4, 0, Math.PI * 2); ctx.fill();
          break;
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
        case 'puff': {
          const k = 1 - p.life / p.max, e = 1 - (1 - k) * (1 - k); // 처음엔 빨리, 위로 갈수록 느리게
          const a = Math.min(1, k * 8) * (1 - k) * (p.wet ? 0.75 : 0.6);
          const px = p.x + e * 12 + Math.sin(k * 5 + p.seed) * 1.6, py = p.y - e * 30, r = 1.6 + e * 4.2;
          ctx.fillStyle = p.wet ? `rgba(160,158,165,${a})` : `rgba(242,238,240,${a})`;
          ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255,255,255,${a * 0.5})`; // 위쪽 하이라이트로 몽글한 느낌
          ctx.beginPath(); ctx.arc(px - r * 0.3, py - r * 0.3, r * 0.5, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'petal': {
          const k = 1 - p.life / p.max;
          const px = p.x + k * 10 + Math.sin(k * 7 + p.seed) * 2.2, py = p.y + p.fall * k;
          ctx.save(); ctx.globalAlpha = Math.min(1, k * 6) * Math.min(1, p.life / 0.6);
          ctx.translate(px, py); ctx.rotate(p.rot + k * 5); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(k * 9 + p.seed))); // 뒤집히며 팔랑
          ctx.fillStyle = '#ffc3d6'; ctx.beginPath(); ctx.ellipse(0, 0, 0.9, 0.55, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ff9ebd'; ctx.beginPath(); ctx.ellipse(0.35, 0, 0.35, 0.25, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          break;
        }
        case 'trail': { // 🚝 열차가 흩날린 것: 처음엔 뒤로 밀려나다 느려지며 팔랑팔랑 떨어짐
          const k = 1 - p.life / p.max;
          p.vx *= 1 - 1.1 * dt; p.vy = Math.min(p.vy * (1 - 1.1 * dt) + 9 * dt, p.kind === 'winter' ? 5 : 8);
          p.x += (p.vx + Math.sin(k * 8 + p.seed) * (p.kind === 'winter' ? 2 : 4)) * dt; p.y += p.vy * dt;
          ctx.save(); ctx.globalAlpha = Math.min(1, k * 8) * Math.min(1, p.life / 0.7);
          ctx.translate(p.x, p.y); ctx.rotate(p.rot + k * 6); ctx.scale(1.25, 1.25); // 나무에서 지는 꽃잎보다 조금만 크게
          if (p.kind === 'winter') { // 눈꽃: 하얀 여섯 갈래
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.32; ctx.beginPath();
            for (let a = 0; a < 3; a++) { const c = Math.cos((a * Math.PI) / 3) * 1.05, s = Math.sin((a * Math.PI) / 3) * 1.05; ctx.moveTo(-c, -s); ctx.lineTo(c, s); }
            ctx.stroke(); ctx.fillStyle = '#eaf6ff'; ctx.beginPath(); ctx.arc(0, 0, 0.35, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(k * 9 + p.seed))); // 뒤집히며 팔랑
            if (p.kind === 'autumn') { // 단풍잎: 들쭉날쭉한 다섯 갈래 + 꼭지
              ctx.fillStyle = ['#d9472b', '#e8782a', '#f0a032'][p.c]; ctx.beginPath();
              for (const [x, y] of MAPLE) ctx.lineTo(x, y);
              for (let n = MAPLE.length - 2; n > 0; n--) ctx.lineTo(-MAPLE[n][0], MAPLE[n][1]);
              ctx.fill();
              ctx.strokeStyle = '#8a3a1c'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(0, 0.3); ctx.lineTo(0.05, 1.05); ctx.stroke();
            } else if (p.kind === 'summer') { // 나뭇잎: 잎맥 하나 있는 초록 잎
              ctx.fillStyle = ['#5fae3a', '#7cc24a', '#4c9a34'][p.c]; ctx.beginPath(); ctx.ellipse(0, 0, 1.2, 0.55, 0, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = 'rgba(40,90,30,.6)'; ctx.lineWidth = 0.15; ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(1, 0); ctx.stroke();
            } else { // 벚꽃잎
              ctx.fillStyle = '#ffc3d6'; ctx.beginPath(); ctx.ellipse(0, 0, 0.9, 0.55, 0, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#ff9ebd'; ctx.beginPath(); ctx.ellipse(0.35, 0, 0.35, 0.25, 0, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
          break;
        }
        case 'smoke': {
          const k = 1 - p.life / p.max;
          ctx.fillStyle = p.wet ? `rgba(150,150,158,${0.7 * (1 - k)})` : `rgba(230,230,235,${0.55 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(p.x + Math.sin(k * 6 + p.x) * 3 + k * 10, p.y - k * 28, (1 + k * 3) * (p.wet ? 1.4 : 1), 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'rocket': {
          if (p.d > 0) { p.d -= dt; break; }
          // 꼬리를 남기며 올라가다가 꼭대기에서 펑
          p.y -= (p.y - p.ty + 6) * 3.2 * dt;
          ctx.fillStyle = '#fff2c0';
          ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2); ctx.fill();
          if (Math.random() < 0.8) this.particles.push({ k: 'ember', x: p.x, y: p.y + 1, vx: (Math.random() - 0.5) * 3, vy: 6, c: '#ffcf70', r: 0.7, life: 0.4, max: 0.35 });
          if (p.y - p.ty < 1.5) {
            p.life = 0;
            const n = p.big ? 40 : 28, sp = p.big ? 40 : 30;
            for (let k = 0; k < n; k++) {
              const a = (k / n) * Math.PI * 2, v = sp * (0.75 + Math.random() * 0.35);
              this.particles.push({ k: 'ember', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: k % 5 ? p.c : '#fff6d0', r: p.big ? 1.6 : 1.35, life: 1.6, max: 1.6, tw: true });
            }
            this.particles.push({ k: 'flash', x: p.x, y: p.y, c: p.c, life: 0.25, max: 0.25 });
          }
          break;
        }
        case 'ember': {
          p.vx *= 1 - 2.2 * dt; p.vy = p.vy * (1 - 2.2 * dt) + 16 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          const a = p.life / p.max;
          if (p.tw && a < 0.35 && Math.random() < 0.4) break; // 꺼지기 전 반짝반짝
          ctx.globalAlpha = Math.min(1, a * 1.6);
          ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + a * 0.4), 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          break;
        }
        case 'fbit': {
          // 잡힌 반딧불 부스러기: 퍼지며 꺼짐 (빛은 어둠 위에 반딧불처럼)
          p.vx *= 1 - 3 * dt; p.vy = p.vy * (1 - 3 * dt) + 4 * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          this.bugs?.push({ x: p.x, y: p.y, a: p.life / p.max, r: 2.2 });
          break;
        }
        case 'flash': {
          const a = p.life / p.max;
          ctx.globalAlpha = a * 0.7; ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, 10 * (1 - a) + 3, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          break;
        }
        case 'check': {
          // 초록 동그라미 속 체크: 톡 튀어나왔다 사라짐
          const k = 1 - p.life / p.max, s = k < 0.15 ? k / 0.15 * 1.2 : k < 0.25 ? 1.2 - (k - 0.15) * 2 : 1;
          ctx.save();
          ctx.globalAlpha = Math.min(1, (p.life / p.max) * 3);
          ctx.translate(p.x, p.y - k * 6); ctx.scale(s, s);
          ctx.fillStyle = '#3fbf5a'; ctx.strokeStyle = '#1d5e2a'; ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(-1.8, 0.1); ctx.lineTo(-0.5, 1.4); ctx.lineTo(1.9, -1.3); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'cloud': {
          // 먹구름: 일꾼을 따라다니며 비를 뿌림
          const { x, y } = p.at(), k = 1 - p.life / p.max;
          const a = Math.min(1, k * 6, p.life * 1.5), cy = y - 33 + Math.sin(this.t * 2) * 0.6;
          ctx.globalAlpha = a;
          ctx.save(); ctx.translate(x, cy); ctx.scale(1.35, 1.35); ctx.translate(-x, -cy);
          for (const [dx, dy, r, c] of [[-4.5, 1, 3.2, '#6f7a88'], [4.5, 1, 3.2, '#6f7a88'], [0, -1.5, 4.2, '#7f8a98'], [-1.5, 1.5, 3.6, '#6a7482'], [2.5, 1.2, 3.4, '#6a7482']]) {
            ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#9aa5b2'; ctx.beginPath(); ctx.arc(x - 1, cy - 2.5, 2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          ctx.globalAlpha = 1;
          if (p.life > 0.4 && Math.random() < dt * 22) this.particles.push({ k: 'drip', x: x + (Math.random() - 0.5) * 14, y: cy + 4, gy: y - 2 + Math.random() * 2, life: 2 });
          break;
        }
        case 'drip':
          if (p.y < p.gy) {
            p.y += 60 * dt;
            ctx.strokeStyle = 'rgba(150,200,255,.95)'; ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + 2); ctx.stroke();
          } else {
            if (!p.hit) { p.hit = true; p.life = 0.2; }
            ctx.strokeStyle = 'rgba(170,215,255,.8)'; ctx.lineWidth = 0.4;
            ctx.beginPath(); ctx.ellipse(p.x, p.gy, Math.max(0.2, 1.5 - p.life * 4), 0.6, 0, 0, Math.PI * 2); ctx.stroke();
          }
          break;
        case 'fly': {
          p.t += dt;
          const k = Math.min(1, p.t / p.dur);
          this.drawSprite(p.name, p.sx + (p.ex - p.sx) * k, p.sy + (p.ey - p.sy) * k - Math.sin(k * Math.PI) * 34);
          break;
        }
      }
    }
  }

  // 🛒 아직 안 산 것을 들고 있을 때: 앞 모서리 아래에 값
  drawPrice(g, a, c, dy = 8) {
    if (g.price && !(this.state?.inventory?.[g.id] > 0)) this.drawCoinPill(iso.x(a, c), iso.y(a, c) + dy, g.price);
  }
  drawEditPreview() {
    const ctx = this.ctx, g = this.ghost, { i, j, x, y } = this.editTile;
    // 🏞️ 능선 위 칸(첫 꼭짓점이 있는 칸으로 봄)은 올려 그린 땅 높이에 맞춰 그림 — 바닥 칸처럼 꼭짓점마다 그 j 의 절벽 높이만큼
    const poly = (pts) => {
      const hi = isLakeOpen() && behindCliff(Math.floor(pts[0][0]), Math.floor(pts[0][1]));
      ctx.beginPath(); pts.forEach(([a, c], n) => ctx[n ? 'lineTo' : 'moveTo'](iso.x(a, c), iso.y(a, c) - (hi ? this.cliffH(c) : 0))); ctx.closePath();
    };
    const cell = (a, c) => poly([[a, c], [a + 1, c], [a + 1, c + 1], [a, c + 1]]);
    const paint = (ok, fillOk, fillBad) => {
      ctx.fillStyle = ok ? fillOk : fillBad;
      ctx.strokeStyle = ok ? '#eaffd8' : '#ffd8d0';
      ctx.lineWidth = 1.1;
      ctx.fill(); ctx.stroke();
    };
    // 그림이 칸을 가려도 알 수 있게 그림 자체에 초록/빨강 테두리 (막혔으면 그림도 붉게)
    const evergreen = ZONE_SHOWN.has('moss') && (this.season === 'winter' || this.season === 'autumn'), asPlaced = (name, a, c, f) => (evergreen && mossAt(a, c) ? this.inGreen(name, f) : f()); // 🍄 이끼 숲 위에서는 놓였을 때처럼 눈·단풍 없이
    const ghostDraw = (name, sx, sy, flip, id, dip = 0) => {
      // 그림은 칸에 맞추지 않고 마우스를 그대로 따라감 (어디에 놓일지는 바닥 칸 표시가 칸에 맞춰 보여 줌) · dip: 한 단 낮은 얼음 칸 기준
      sx += x - iso.x(i + 0.5, j + 0.5); sy += y - iso.y(i + 0.5, j + 0.5) - dip;
      asPlaced(name, i, j, () => (PILES[id] ? this.drawPile(id, name, sx, sy, flip) : this.drawSprite(name, sx, sy, flip)));
    };
    const ghostPx = (1 / this.k) * 3;
    const ghostLook = (ok) => ok ? [`drop-shadow(0 0 ${ghostPx}px #3f3) drop-shadow(0 0 ${ghostPx}px #3f3)`, 0.85] : [`grayscale(1) sepia(1) saturate(6) hue-rotate(-45deg) drop-shadow(0 0 ${ghostPx}px #f22)`, 0.55];
    // draws: 같은 색(놓을 수 있음/없음)끼리 모아 필터를 한 번만 (drawFiltered)
    const ghostBatch = (ok, draws) => { if (draws.length) this.drawFiltered(...ghostLook(ok), () => draws.forEach((f) => f())); };
    const ghostSprite = (name, sx, sy, ok, flip, id, dip = 0) => ghostBatch(ok, [() => ghostDraw(name, sx, sy, flip, id, dip)]);
    // 🔲 고른 것: 하늘색 바닥·울타리 줄 · 끄는 중인 상자 안 후보는 더 밝게 (묶음을 든 동안은 든 자리만 보임)
    const fenceLine = (k, di, dj, col, w) => {
      const [a0, c0, side] = k.split(','), a = +a0 + di, c = +c0 + dj, [p, q] = side === 'L' ? [[a, c + 1], [a + 1, c + 1]] : [[a + 1, c], [a + 1, c + 1]];
      ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(iso.x(...p), this.gy(...p) - 4); ctx.lineTo(iso.x(...q), this.gy(...q) - 4); ctx.stroke(); ctx.restore();
    };
    if (!g?.group) {
      const S = this.sel, B = this.selBox, cand = B ? this.selHits(B) : null;
      // 고른 것은 그림 자체를 노랗게 (마우스를 올렸을 때의 강조와 같은 빛) — 상자 안 후보는 조금 더 밝게
      // 고른 것들을 한 장에 모아 그린 뒤 노란 빛 필터는 한 번만 (drawFiltered)
      const px = (1 / this.k) * 3, glowF = `brightness(1.6) sepia(1) saturate(3) drop-shadow(0 0 ${px}px #ffe14a) drop-shadow(0 0 ${px}px #ffe14a)`;
      const byUid = (S?.decor.size || cand?.decor.length) ? new Map((this.state?.decor || []).map((d) => [d.uid, d])) : null;
      const markAll = (uids, hot) => {
        const ds = [...uids].map((u) => byUid.get(u)).filter(Boolean);
        if (!ds.length) return;
        this.drawFiltered(glowF, hot ? 0.6 : 0.5, () => {
          for (const d of ds) {
            const c = centerOf(d), name = d.id === 'scarecrow' ? 'scarecrow-off' : artOf(d), sx = iso.x(c.i, c.j), sy = iso.y(c.i, c.j) + this.decorDip(d);
            if (PILES[d.id]) this.drawPile(d.id, name, sx, sy, d.flip);
            else this.drawSprite(name, sx, sy, d.flip);
          }
        });
      };
      const YF = 'rgba(255,225,74,.95)', YH = 'rgba(255,240,150,1)';
      const beat = 0.5 + 0.5 * Math.sin(this.t * 5); // 선택한 선·바닥은 가늘어 잘 안 보이니 천천히 숨 쉬듯 밝아졌다 어두워짐
      const markField = (k, hot) => { // 밭은 그림이 없어 바닥을 노랗게 덮고 테두리
        const f = FIELDS[k];
        if (!f) return;
        poly([[f.i, f.j], [f.i + FN, f.j], [f.i + FN, f.j + FN], [f.i, f.j + FN]]);
        ctx.save(); ctx.fillStyle = `rgba(255,225,74,${hot ? 0.4 : 0.22 + 0.16 * beat})`; ctx.fill();
        ctx.strokeStyle = hot ? '#fff3a0' : '#ffe14a'; ctx.lineWidth = hot ? 3 : 2.6; ctx.lineJoin = 'round'; ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 8;
        ctx.stroke(); ctx.restore();
      };
      // 울타리: 변을 따라 바닥~기둥 높이 띠를 노랗게 덮고 위·아래 굵은 줄
      const markFence = (k, hot) => {
        const [a0, c0, side] = k.split(','), a = +a0, c = +c0, [p, q] = side === 'L' ? [[a, c + 1], [a + 1, c + 1]] : [[a + 1, c], [a + 1, c + 1]];
        const P = { x: iso.x(...p), y: this.gy(...p) }, Q = { x: iso.x(...q), y: this.gy(...q) }, H = 15;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = '#ffe14a'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(P.x, P.y + 1); ctx.lineTo(Q.x, Q.y + 1); ctx.lineTo(Q.x, Q.y - H); ctx.lineTo(P.x, P.y - H); ctx.closePath();
        ctx.fillStyle = `rgba(255,225,74,${hot ? 0.5 : 0.28 + 0.2 * beat})`; ctx.fill();
        ctx.strokeStyle = hot ? YH : YF; ctx.lineWidth = hot ? 3 : 2.6; ctx.stroke(); ctx.restore();
      };
      if (S) { for (const k of S.fields) markField(k, false); for (const k of S.fences) markFence(k, false); markAll(S.decor, false); }
      if (cand) { for (const k of cand.fields) markField(k, true); for (const k of cand.fences) markFence(k, true); markAll(cand.decor, true); }
      if (B) {
        ctx.save(); ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffffff'; ctx.fillStyle = 'rgba(120,200,255,.14)';
        ctx.beginPath(); ctx.rect(Math.min(B.x0, B.x1), Math.min(B.y0, B.y1), Math.abs(B.x1 - B.x0), Math.abs(B.y1 - B.y0)); ctx.fill(); ctx.stroke();
        ctx.restore();
        if (Math.abs(B.x1 - B.x0) + Math.abs(B.y1 - B.y0) < 3) { ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(B.x0, B.y0, 4 + Math.sin(this.t * 8), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); } // 꾹 눌러 상자가 막 시작된 자리
        if (cand) { const n = cand.decor.length + cand.fences.length + cand.fields.length; if (n) this.drawPill(B.x1, B.y1 - 10, `🔲 +${n}`, false, 11); }
        return; // 상자를 끄는 동안은 마우스 밑 노란 강조를 안 그림
      }
    }
    if (g?.group) {
      // 🔲 든 묶음: 칸마다 초록/빨강 바닥 + 울타리 줄 + 그림 (서로 간격 그대로, 마우스가 가리키는 칸을 집은 칸으로)
      const G = g.group, di = i - G.ai, dj = j - G.aj, E = this.groupEval(di, dj);
      G.fields.forEach((f, n) => { // 🌾 밭: 울타리 둘레까지 초록/빨강, 안쪽은 흙색 (밭 하나 옮길 때와 같음)
        const ci = f.i + di, cj = f.j + dj, ok = E.fields[n] && E.reach;
        poly([[ci - 1, cj - 1], [ci + FN + 1, cj - 1], [ci + FN + 1, cj + FN + 1], [ci - 1, cj + FN + 1]]); paint(ok, 'rgba(40,255,90,.25)', 'rgba(255,40,30,.35)');
        poly([[ci, cj], [ci + FN, cj], [ci + FN, cj + FN], [ci, cj + FN]]); paint(ok, 'rgba(120,75,40,.75)', 'rgba(160,50,30,.75)');
      });
      const items = G.items.map((d, n) => ({ d, n: footOf(d.id), ok: E.items[n] })).sort((a, b) => a.d.i + a.d.j - (b.d.i + b.d.j));
      for (const { d, n, ok } of items) { const a = d.i + di, c = d.j + dj; poly([[a, c], [a + n, c], [a + n, c + n], [a, c + n]]); paint(ok, 'rgba(40,255,90,.45)', 'rgba(255,40,30,.6)'); }
      G.fences.forEach((f, n) => fenceLine(f.key, di, dj, E.reach && !E.fences[n] ? 'rgba(80,255,110,.95)' : 'rgba(255,60,40,.95)', 2.8));
      const at = ({ d, n }) => () => ghostDraw(artOf(d), iso.x(d.i + di + n / 2, d.j + dj + n / 2), iso.y(d.i + di + n / 2, d.j + dj + n / 2), d.flip, d.id);
      ghostBatch(true, items.filter((t) => t.ok).map(at));
      ghostBatch(false, items.filter((t) => !t.ok).map(at));
      const home = items.find(({ d, ok }) => ok && this.mossGain(d.id, d.i + di, d.j + dj)); if (home) this.mossPill(home.d.id, home.d.i + di, home.d.j + dj);
      return;
    }
    if (!g) {
      // 아무것도 안 들었을 때: 집을 수 있는 것 전체(바닥 + 그림)를 노랗게 강조
      const pk = this.pickAt(x, y, i, j);
      const glowSprite = (name, sx, sy, flip, id) => {
        const px = (1 / this.k) * 3;
        ctx.globalAlpha = 0.45;
        ctx.filter = `brightness(1.6) sepia(1) saturate(3) drop-shadow(0 0 ${px}px #ffe14a) drop-shadow(0 0 ${px}px #ffe14a)`;
        asPlaced(name, i, j, () => (PILES[id] ? this.drawPile(id, name, sx, sy, flip) : this.drawSprite(name, sx, sy, flip)));
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
      };
      if (pk?.kind === 'field') { const f = FIELDS[pk.k]; poly([[f.i, f.j], [f.i + FN, f.j], [f.i + FN, f.j + FN], [f.i, f.j + FN]]); }
      else if (pk?.kind === 'building') { const o = BLD[pk.name]; poly([[o.i, o.j], [o.i + o.w, o.j], [o.i + o.w, o.j + o.d], [o.i, o.j + o.d]]); }
      else if (pk?.kind === 'decor') { const n = footOf(pk.d.id); poly([[pk.d.i, pk.d.j], [pk.d.i + n, pk.d.j], [pk.d.i + n, pk.d.j + n], [pk.d.i, pk.d.j + n]]); }
      else if (pk?.kind === 'station') { ctx.beginPath(); this.stationHull(pk.i, pk.j).forEach((q) => ctx.lineTo(...q)); ctx.closePath(); }
      else cell(i, j);
      const dip = pk?.kind === 'decor' ? Math.max(0, this.decorDip(pk.d)) : 0; // 🎣 물 위 얼음 낚시터: 한 단 낮은 얼음 칸에 맞춰 강조 (언덕 위 높이는 poly 가 맞춤)
      ctx.save(); ctx.translate(0, dip);
      ctx.fillStyle = pk ? 'rgba(255,230,90,.5)' : 'rgba(255,255,255,.15)';
      ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 1.1;
      ctx.fill(); ctx.stroke();
      ctx.restore();
      if (pk?.kind === 'building') { const o = BLD[pk.name]; glowSprite(this.bldArt(pk.name), iso.x(o.i, o.j), iso.y(o.i, o.j), o.flip); }
      if (pk?.kind === 'decor') {
        const d = pk.d, art = d.id === 'scarecrow' ? 'scarecrow-off' : artOf(d), c = centerOf(d);
        glowSprite(art, iso.x(c.i, c.j), iso.y(c.i, c.j) + this.decorDip(d), d.flip, d.id);
      }
    } else if (g.brush === 'axe') {
      const hit = new Set(this.choppable(i, j).map(([a, c]) => `${a},${c}`));
      for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) {
        cell(a, c);
        ctx.fillStyle = hit.has(`${a},${c}`) ? 'rgba(255,120,40,.55)' : 'rgba(255,255,255,.18)';
        ctx.strokeStyle = '#ffe0c0'; ctx.lineWidth = 0.8;
        ctx.fill(); ctx.stroke();
      }
    } else if (EDGE_BRUSH.has(g.brush)) {
      // 🪵 울타리·문 붓: 칠해질 변을 굵은 선으로 (초록 = 됨, 빨강 = 안 됨) + 무엇·값 또는 안 되는 이유
      const side = (this.painting && this.strokeSide) || this.edgeSide(this.editTile);
      const [p, q] = side === 'L' ? [[i, j + 1], [i + 1, j + 1]] : [[i + 1, j], [i + 1, j + 1]];
      const why = this.edgeProblem(i, j, side, g.brush), eu = this.liftAt(i, j + 0.5); // 🏞️ 능선 위면 올린 땅 높이에 선을 그림
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(iso.x(...p), iso.y(...p) - eu); ctx.lineTo(iso.x(...q), iso.y(...q) - eu); ctx.stroke();
      ctx.strokeStyle = why ? 'rgba(255,70,50,.95)' : 'rgba(110,255,120,.95)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(iso.x(...p), iso.y(...p) - eu); ctx.lineTo(iso.x(...q), iso.y(...q) - eu); ctx.stroke();
      ctx.restore();
      const B = BRUSHES.find((b) => b.id === g.brush), cur = FENCES[`${i},${j},${side}`];
      const label = why ? tr(msg(why)) : g.brush === 'fence-erase' ? tr(msg('🧹 울타리 지우기 · +{c}🪙', { c: this.removeFee(this.state?.paintCost?.fence?.[cur?.replace('-gate', '')]) })) : g.brush === 'gate' ? tr(msg(cur.endsWith('-gate') ? '🚪 누르면 다시 울타리로' : '🚪 누르면 문으로')) : tr(msg('🪵 {name} · 한 토막 {c}🪙', { name: tr(msg(B.name)), c: this.state?.paintCost?.fence?.[B.fence] ?? 20 }));
      this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - this.liftAt(i, j + 0.5) - 20, label, !!why);
    } else if (g.station) {
      // 🚉 든 정류장: 세울 수 있으면 그 자리에 선 모습(+ 새로 사는 거면 값), 아니면 이유
      const why = this.stationProblem(i, j, g.from), X = iso.x(i + 0.5, j + 0.5), Y = iso.y(i + 0.5, j + 0.5) - (railHas(RAILS, i, j) ? RAIL.h + this.railUp(i + 0.5, j + 0.5) : 0);
      if (why) { ctx.save(); ctx.translate(0, Y - iso.y(i + 0.5, j + 0.5)); cell(i, j); paint(false, '', 'rgba(255,40,30,.6)'); ctx.restore(); this.drawPill(X, Y - 20, tr(msg(why[0], why[1])), true); } else {
        ctx.save(); ctx.globalAlpha = 0.85; this.drawStation(i, j); ctx.restore(); this.drawRailTileUp(i, j);
        if (g.from == null) this.drawCoinPill(X, Y + 16, `${fmtBig(this.state?.monorail?.station ?? 0)}🪙`);
      }
    } else if (RAIL_BRUSH.has(g.brush)) {
      // 🚝 선로 붓: 칸을 초록(됨)·빨강(안 됨)으로 + 깔렸을 때 모습을 반투명하게 + 값 또는 안 되는 이유
      const why = this.railProblem(i, j, g.brush), k = `${i},${j}`, erase = g.brush === 'rail-erase';
      const seen = erase && RAILS[k] ? RAIL.h + this.railUp(i + 0.5, j + 0.5) : 0; // 지우기: 표시도 떠 있는 선로 위에
      ctx.save(); ctx.translate(0, -seen);
      cell(i, j);
      paint(!why, erase ? 'rgba(255,170,90,.6)' : 'rgba(110,230,120,.35)', 'rgba(255,40,30,.6)');
      ctx.restore();
      if (!why && !erase && !RAILS[k] && !this.painting) {
        const keep = RAILS;
        RAILS = { ...RAILS, [k]: 1 };
        ctx.save(); ctx.globalAlpha = 0.65;
        for (const [a, c] of [[i, j], ...RAIL_DIRS.map(([x, y]) => [i + x, j + y])]) if (RAILS[`${a},${c}`]) this.drawRailTileUp(a, c);
        ctx.restore();
        RAILS = keep;
      }
      const M = this.state?.monorail, cost = M?.tile ?? 0;
      const label = why ? tr(msg(why[0], why[1])) : erase ? tr(msg('🧹 선로 지우기 · +{c}🪙', { c: fmtBig(this.removeFee(cost) + (RAILS[k] === RAIL_STOP ? this.removeFee(M?.station) : 0)) })) : tr(msg('🚝 선로 · 한 칸 {c}🪙', { c: cost.toLocaleString() }));
      this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - this.liftAt(i, j + 0.5) - 20 - (why ? 0 : RAIL.h), label, !!why);
    } else if (BRIDGE_BRUSH.has(g.brush)) {
      // 🌉 다리 붓: 칸을 초록(됨)·빨강(안 됨)으로 + 무엇·값 또는 안 되는 이유
      const why = this.bridgeProblem(i, j, g.brush), B = BRUSHES.find((x) => x.id === g.brush);
      // 놓기 전 미리보기: 이 칸에 놓았을 때 이어질 다리 한 줄 전체를 반투명하게 (칸 수가 늘어 난간·아치가 생기는 것도 보임)
      let ghost = false;
      if (!why && B.bridge && !this.painting) {
        const v = `${B.bridge}:${this.bridgeAxis(i, j)}`, run = this.buildBridges({ ...BRIDGES, [`${i},${j}`]: v })
          .find((r) => (r.ax === 'i' ? r.w === j && i >= r.u0 && i < r.u0 + r.n : r.w === i && j >= r.u0 && j < r.u0 + r.n));
        if (run) {
          const parts = [];
          this.bridgePartsUp(run, parts);
          parts.sort((a, b) => a.base - b.base);
          ctx.save(); ctx.globalAlpha = 0.7;
          for (const p of parts) p.f();
          ctx.restore();
          ghost = true;
        }
      }
      cell(i, j);
      paint(!why, g.brush === 'bridge-erase' ? 'rgba(255,170,90,.6)' : ghost ? 'rgba(110,230,120,.18)' : 'rgba(110,230,120,.6)', 'rgba(255,40,30,.6)');
      const label = why ? tr(msg(why)) : g.brush === 'bridge-erase' ? tr(msg('🧹 다리 지우기 · +{c}🪙', { c: this.removeFee(this.state?.paintCost?.bridge?.[BRIDGES[`${i},${j}`]?.split(':')[0]]) })) : tr(msg('🌉 {name} · 한 칸 {c}🪙', { name: tr(msg(B.name)), c: this.state?.paintCost?.bridge?.[B.bridge] ?? 40 }));
      this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - this.liftAt(i, j + 0.5) - 20, label, !!why);
    } else if (g.brush) {
      if (g.brush === 'water') {
        // 보너스 칸 수(처음 물 칸은 뺌)와 보너스, 다음 한 칸 값 — 어디에 칠해도 똑같이 셈
        const S = this.state?.stream, n = (S?.tiles || 0) + (S?.pending || 0);
        const label = tr(msg('🌊 늘린 물길 {n}칸 · 💧 +{p}%', { n, p: Math.round(n * (S?.each || 0.05) * 100) }))
          + ` · ${S?.free ? tr(msg('무료 {f}칸', { f: S.free })) : tr(msg('한 칸 {c}🪙', { c: fmtBig(S?.cost ?? 0) }))}`
          + (this.brushSize >= 3 ? ` · ${tr(msg('3×3 붓: 새로 {k}칸', { k: this.brushTiles(i, j, 'water').filter(([a, c]) => this.state?.ground?.[`${a},${c}`] !== 'water' && this.canPaint(a, c, 'water')).length }))}` : '');
        this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - 22, label, false);
      }
      const col = { path: 'rgba(200,150,80,.7)', stone: 'rgba(150,150,160,.7)', leaves: 'rgba(200,120,50,.7)', pebbles: 'rgba(170,170,150,.7)', erase: 'rgba(120,220,90,.6)', water: 'rgba(80,160,235,.7)' }[g.brush] || 'rgba(235,205,140,.6)';
      for (const [a, c] of this.brushTiles(i, j, g.brush)) { cell(a, c); paint(this.canPaint(a, c, g.brush), col, 'rgba(255,40,30,.6)'); } // 3×3 붓이면 아홉 칸 (못 칠하는 칸은 빨갛게 — 그 칸만 건너뜀)
    } else if (g.sprinkler) {
      // 🚿 스프링클러를 들고 있으면: 누를 밭 구획을 파랗게 + 가운데에 서는 모습 + 달라지는 능력과 값
      const k = fieldIndexAt(i, j), sp = this.state?.sprinklers?.[k];
      if (k >= 0 && sp) {
        const f = FIELDS[k], cx = iso.x(f.i + FN / 2, f.j + FN / 2), cy = iso.y(f.i + FN / 2, f.j + FN / 2);
        poly([[f.i, f.j], [f.i + FN, f.j], [f.i + FN, f.j + FN], [f.i, f.j + FN]]);
        ctx.fillStyle = 'rgba(90,180,255,.32)'; ctx.strokeStyle = '#d6efff'; ctx.lineWidth = 1; ctx.fill(); ctx.stroke();
        if (!sp.lv) ghostSprite('sprinkler', cx, cy, true, false);
        const cost = fmtBig(sp.cost);
        this.drawPill(cx, cy - 30, [...(sp.lv ? [] : [t('🚿 가운데에 설치')]), ...sprGain([sp], this.state.feedLv), `${cost}🪙`].join('\n'), this.state.coins < sp.cost);
      } else this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - 16, tr(msg('🚿 밭 구획을 눌러 가운데에 설치해요')), true);
    } else if (g.greenhouse) {
      // 🏡 온실을 들고 있으면: 누를 밭 구획을 칠하고 그 위에 씌운 모습 + 값(처음)/옮기기
      // 온실 있는 밭: 아직 안 들었으면 '이 온실 들기' · 비어 있는 밭: 든 온실을 옮기거나(공짜) 새로 씌움(값)
      const k = fieldIndexAt(i, j), f = FIELDS[k], hasGh = (this.state?.greenhouses || []).includes(k);
      if (f) {
        const { x: fx, y: fy } = this.ghAnchor(f), pick = hasGh && g.from == null, bad = (hasGh && !pick) || (!hasGh && g.move && g.from == null);
        poly([[f.i, f.j], [f.i + FN, f.j], [f.i + FN, f.j + FN], [f.i, f.j + FN]]);
        ctx.fillStyle = bad ? 'rgba(255,60,40,.25)' : pick ? 'rgba(255,220,90,.3)' : 'rgba(150,230,170,.3)'; ctx.strokeStyle = '#e6ffe9'; ctx.lineWidth = 1; ctx.fill(); ctx.stroke();
        if (!hasGh && !bad) ghostBatch(true, [() => this.drawGreenhouse(fx, fy, 0, -80, 80, true), () => this.drawGreenhouse(fx, fy, 0)]);
        const cost = this.state?.ghFx?.cost || 0;
        this.drawPill(iso.x(f.i + FN / 2, f.j + FN / 2), fy - 92, tr(pick ? msg('🏡 이 온실 들기')
          : hasGh ? msg('🏡 이미 온실이 있는 밭이에요')
          : g.from != null ? msg('🏡 이 밭으로 옮기기')
          : g.move ? msg('🏡 옮길 온실이 있는 밭을 먼저 누르세요')
          : this.state?.ghStored > 0 ? msg('🏡 보관한 온실 씌우기')
          : msg('🏡 온실 씌우기 · {c}🪙', { c: fmtBig(cost) })), !bad);
      } else this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - 16, tr(msg('🏡 밭 구획을 눌러 온실을 씌워요')), true);
    } else if (g.field !== undefined || g.newField) {
      const ci = g.newField ? i - 1 : i + g.di, cj = g.newField ? j - 1 : j + g.dj;
      const ok = this.canPlaceField(ci, cj, g.newField ? -1 : g.field);
      poly([[ci - 1, cj - 1], [ci + FN + 1, cj - 1], [ci + FN + 1, cj + FN + 1], [ci - 1, cj + FN + 1]]);
      paint(ok, 'rgba(40,255,90,.25)', 'rgba(255,40,30,.35)');
      poly([[ci, cj], [ci + FN, cj], [ci + FN, cj + FN], [ci, cj + FN]]);
      paint(ok, 'rgba(120,75,40,.75)', 'rgba(160,50,30,.75)');
      this.drawPrice(g, ci + FN / 2, cj + FN / 2, 0);
    } else if (g.building) {
      const o = sizeOf(g.building, g.flip), sh = growShift(g.building, g.flip);
      const ok = this.canPlaceBuilding(g.building, i + g.di, j + g.dj, g.flip);
      const ci = i + g.di + sh.di, cj = j + g.dj + sh.dj; // 실제로 그려질 자리
      poly([[ci, cj], [ci + o.w, cj], [ci + o.w, cj + o.d], [ci, cj + o.d]]);
      paint(ok, 'rgba(40,255,90,.45)', 'rgba(255,40,30,.55)');
      ghostSprite(this.bldArt(g.building), iso.x(ci, cj), iso.y(ci, cj), ok, g.flip);
      this.drawPrice(g, ci + o.w, cj + o.d);
    } else {
      // 벌통을 들고 있으면 성장 보너스를 받을 밭 칸을 노랗게 (서버와 같은 거리 규칙) + 범위 테두리 (밭이 없어도 범위가 보이게)
      if (g.id === 'beehive') {
        const range = this.state?.hiveRange || 3, H = this.hiveInfo(i, j, g.uid);
        for (const n of H.plots) {
          const t = plotIJ(n);
          cell(t.i, t.j);
          // 노랑 = 더 빨라질 칸, 회색 = 다른 벌통들로 이미 최대라 그대로인 칸
          ctx.fillStyle = H.maxedSet.has(n) ? 'rgba(150,150,150,.4)' : 'rgba(255,215,40,.45)';
          ctx.strokeStyle = H.maxedSet.has(n) ? '#e4e4e4' : '#fff3b0'; ctx.lineWidth = 0.8;
          ctx.fill(); ctx.stroke();
        }
        const none = !H.gain;
        ctx.save();
        ctx.beginPath(); ctx.ellipse(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5), (range + 0.5) * 16 * Math.SQRT2, (range + 0.5) * 8 * Math.SQRT2, 0, 0, Math.PI * 2);
        ctx.setLineDash([3, 2]); ctx.lineWidth = 0.9; ctx.strokeStyle = none ? 'rgba(255,120,90,.95)' : 'rgba(255,235,120,.95)';
        ctx.fillStyle = none ? 'rgba(255,90,60,.08)' : 'rgba(255,215,40,.08)';
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      // 토끼·고슴도치·햄스터 집: 하트 5개가 되면 둘레 밭에 효과 — 범위와 닿는 밭을 초록으로 (다른 같은 동물로 이미 받는 칸은 회색)
      const PI = this.petInfo(g.id, i, j, g.uid);
      if (PI) {
        for (const n of PI.plots) {
          const t = plotIJ(n);
          cell(t.i, t.j);
          ctx.fillStyle = PI.maxedSet.has(n) ? 'rgba(150,150,150,.4)' : 'rgba(120,230,110,.42)';
          ctx.strokeStyle = PI.maxedSet.has(n) ? '#e4e4e4' : '#e2ffd6'; ctx.lineWidth = 0.8;
          ctx.fill(); ctx.stroke();
        }
        ctx.save();
        ctx.beginPath(); ctx.ellipse(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5), (PI.range + 0.5) * 16 * Math.SQRT2, (PI.range + 0.5) * 8 * Math.SQRT2, 0, 0, Math.PI * 2);
        ctx.setLineDash([3, 2]); ctx.lineWidth = 0.9; ctx.strokeStyle = PI.gain ? 'rgba(170,255,150,.95)' : 'rgba(255,120,90,.95)';
        ctx.stroke();
        ctx.restore();
      }
      // ♨️ 카피바라 온천: 하트 5개가 되면 둘레 반려동물 집의 선물이 잦아짐 — 닿는 집 발자국을 초록으로 (다른 카피바라가 이미 돌보는 집은 회색)
      const CI = this.capyInfo(g.id, i, j, g.uid);
      if (CI) {
        for (const d of CI.homes) {
          const m = footOf(d.id);
          poly([[d.i, d.j], [d.i + m, d.j], [d.i + m, d.j + m], [d.i, d.j + m]]);
          ctx.fillStyle = CI.maxedSet.has(d.uid) ? 'rgba(150,150,150,.4)' : 'rgba(120,230,110,.42)';
          ctx.strokeStyle = CI.maxedSet.has(d.uid) ? '#e4e4e4' : '#e2ffd6'; ctx.lineWidth = 0.8;
          ctx.fill(); ctx.stroke();
        }
        ctx.save();
        ctx.beginPath(); ctx.ellipse(iso.x(CI.cx, CI.cy), iso.y(CI.cx, CI.cy), (CI.reach + 0.5) * 16 * Math.SQRT2, (CI.reach + 0.5) * 8 * Math.SQRT2, 0, 0, Math.PI * 2);
        ctx.setLineDash([3, 2]); ctx.lineWidth = 0.9; ctx.strokeStyle = CI.gain ? 'rgba(170,255,150,.95)' : 'rgba(255,120,90,.95)';
        ctx.stroke();
        ctx.restore();
      }
      // 🐄🐔 목장·닭장: 둘레 칸 — 초록 = 꾸민 칸(절반 넘으면 🌿 넉넉) · 빨강 = 붙은 목장·닭장(세 변이면 😣 답답) · 흰 테 = 빈 칸
      if (PEN_KINDS.includes(g.id)) {
        const s = this.state, me = { uid: -1, id: g.id, i, j };
        const list = [...(s?.decor || []).filter((d) => d.uid !== (g.uid || 0)), me];
        for (const r of penRing(list, me, { foot: footOf, ground: s?.ground, fences: s?.fences })) {
          cell(r.i, r.j);
          ctx.fillStyle = r.kind === 'nice' ? 'rgba(120,230,110,.45)' : r.kind === 'pen' ? 'rgba(255,70,50,.45)' : 'rgba(255,255,255,.16)';
          ctx.strokeStyle = r.kind === 'nice' ? '#e2ffd6' : r.kind === 'pen' ? '#ffd0c8' : 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.8;
          ctx.fill(); ctx.stroke();
        }
      }
      const n = footOf(g.id);
      const dip = this.decorDip({ id: g.id, i, j }); // 🎣 물 위 얼음 낚시터는 한 단 낮은 얼음에 앉음 → 미리보기도 놓일 높이 그대로
      ctx.save(); ctx.translate(0, Math.max(0, dip)); // 언덕 위 높이는 poly 가 맞춤
      poly([[i, j], [i + n, j], [i + n, j + n], [i, j + n]]);
      const ok = this.canPlace(i, j, g.uid || 0, n, g.id, g.flip);
      paint(ok, 'rgba(40,255,90,.55)', 'rgba(255,40,30,.6)');
      ctx.restore();
      // 🌊 물레방아: 바퀴 앞 두 칸(물길이면 진하게) · 이 자리에서 물이 닿는 밭 수
      const WR = g.id === 'waterwheel' ? wheelReach(this.state?.ground || {}, { i, j, flip: g.flip }, this.state?.fields || FIELDS, FN) : null;
      if (WR) {
        this.wheelSpin = { a: this.wheelSpin?.a || 0, on: WR.on };
        for (const [a, c] of wheelFront({ i, j, flip: g.flip })) { cell(a, c); ctx.fillStyle = this.state?.ground?.[`${a},${c}`] === 'water' ? 'rgba(70,160,255,.6)' : 'rgba(70,160,255,.22)'; ctx.strokeStyle = '#d8efff'; ctx.lineWidth = 0.8; ctx.fill(); ctx.stroke(); }
      }
      ghostSprite(artOf(g), iso.x(i + n / 2, j + n / 2), iso.y(i + n / 2, j + n / 2) + dip, ok, g.flip, g.id, dip);
      this.drawPrice(g, i + n, j + n);
      if (WR) this.drawPill(iso.x(i + n / 2, j + n / 2), iso.y(i + n / 2, j + n / 2) - 60, tr(!WR.on ? msg('💧 파란 두 칸 모두 물길이어야 바퀴가 돌아요') : WR.fields.length ? msg('🌊 밭 {n}곳에 물이 닿아요', { n: WR.fields.length }) : msg('🌊 바퀴는 돌아요 — 물길을 밭 울타리까지 이어 주세요')), WR.on && WR.fields.length ? 'good' : false);
      // 벌통: 이 자리에서 효과 받을 밭 칸 수 (없으면 붉게 '효과 없음')
      if (ok && this.mossGain(g.id, i, j)) this.mossPill(g.id, i, j);
      if (PI) this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - 26, tr(this.petLabel(PI)), !PI.gain);
      if (CI) this.drawPill(iso.x(CI.cx, CI.cy), iso.y(CI.cx, CI.cy) - 34, tr(this.capyLabel(CI)), !CI.gain);
      if (g.id === 'beehive') { const H = this.hiveInfo(i, j, g.uid); this.drawPill(iso.x(i + 0.5, j + 0.5), iso.y(i + 0.5, j + 0.5) - 30, tr(this.hiveLabel(H)), !H.gain); }
      // 🐄🐔 목장·닭장: 이 자리에 놓으면 답답·넉넉·보통, 옆 건물이 새로 답답해지는지 (놓을 수 있는 자리일 때만)
      if (ok && PEN_KINDS.includes(g.id)) { const P = this.penPreview(g.id, i, j, g.uid || 0); this.drawPill(iso.x(i + n / 2, j + n / 2), iso.y(i + n / 2, j + n / 2) - UP_BADGE_Y[g.id] - 8, this.penLabel(P), P.mood === 'stress' || P.worse > 0); }
    }
  }
  // 🍄 펫 집을 이끼 숲 (i, j) 에 놓으면 원정에서 오르는 체력·힘 (펫 집이 아니거나 숲 밖이면 0)
  mossGain(id, i, j) { return this.petOf?.[id] && inMossLand(i, j) ? this.state?.expedition?.land || 0 : 0; }
  mossPill(id, i, j) { const m = footOf(id) / 2; this.drawPill(iso.x(i + m, j + m), iso.y(i + m, j + m) - 30 - m * 16, tr(msg('🍄 원정에서 체력·힘 +{n}%', { n: growPct(this.mossGain(id, i, j)) })), 'good'); }
  // 벌통 자리 (i, j) 의 범위 안 밭 칸 수 (서버 hiveBonus 와 같은 거리 규칙)
  hivePlots(i, j) { return this.hiveInfo(i, j).plots.length; }
  // 벌통을 (i, j) 에 놓으면: 범위 안 밭(plots), 그중 실제로 더 빨라질 칸 수(gain), 다른 벌통들로 이미 최대라 그대로인 칸(maxed).
  // skipUid: 옮기는 중인 그 벌통은 지금 자리에서 빼고 셈
  hiveInfo(i, j, skipUid = 0) {
    const s = this.state, range = s?.hiveRange || 3, step = s?.hiveStep || 0.2, max = s?.hiveMax || 0.4;
    const others = (s?.decor || []).filter((d) => d.id === 'beehive' && d.uid !== skipUid);
    const near = (a, b, t) => Math.hypot(a - t.i, b - t.j) <= range;
    const plots = [], maxedSet = new Set();
    for (let n = 0; n < (s?.plots.length || 0); n++) {
      const t = plotIJ(n);
      if (!near(i, j, t)) continue;
      plots.push(n);
      if (others.filter((h) => near(h.i, h.j, t)).length * step >= max - 1e-9) maxedSet.add(n);
    }
    return { plots, maxedSet, gain: plots.length - maxedSet.size, maxed: maxedSet.size, range, max };
  }
  // 토끼(성장)·고슴도치(비료) 집을 (i, j) 에 놓으면: 둘레 밭(plots), 새로 효과 받을 칸(gain), 하트 5개 같은 동물이 이미 주는 칸(maxed). 효과 없는 집이면 null
  // skipUid: 옮기는 중인 그 집 (그 동물의 하트도 그대로 따라감)
  petInfo(id, i, j, skipUid = 0) {
    const s = this.state, pet = this.petOf?.[id], sp = pet?.split('-')[0];
    if (sp !== 'rabbit' && sp !== 'hedgehog' && sp !== 'hamster') return null;
    const range = s?.petSkillRange || 2.5, need = s?.petHeartsAt?.skill || 5;
    const others = (s?.decor || []).filter((d) => d.uid !== skipUid && this.petOf?.[d.id]?.split('-')[0] === sp && (s.pets?.[d.uid]?.hearts || 0) >= need);
    const near = (a, b, t) => Math.hypot(a - t.i, b - t.j) <= range;
    const plots = [], maxedSet = new Set();
    for (let n = 0; n < (s?.plots.length || 0); n++) {
      const t = plotIJ(n);
      if (!near(i, j, t)) continue;
      plots.push(n);
      if (others.some((h) => near(h.i, h.j, t))) maxedSet.add(n);
    }
    const hearts = skipUid ? s?.pets?.[skipUid]?.hearts || 0 : 0;
    const mid = footOf(id) / 2, warm = (s?.decor || []).some((c) => this.petOf?.[c.id] === 'capybara' && (s.pets?.[c.uid]?.hearts || 0) >= need && Math.hypot(c.i + footOf(c.id) / 2 - i - mid, c.j + footOf(c.id) / 2 - j - mid) <= range + footOf(c.id) / 2); // ♨️ 카피바라 친구 자리
    return { sp, plots, maxedSet, gain: plots.length - maxedSet.size, maxed: maxedSet.size, range, hearts, need, warm };
  }
  // ♨️ 카피바라 온천을 (i, j) 에 놓으면: 서버 capyFriend 와 같은 거리 규칙(가운데끼리 PET_SKILL_RANGE + 온천 반 폭)으로 닿는 다른 반려동물 집(homes),
  // 하트 5개 다른 카피바라가 이미 돌보는 집(maxed) · strong: 하트 5개 능력이 capyBoost.x 배가 되는 친구들. 카피바라 집이 아니면 null · skipUid: 옮기는 중인 그 온천
  capyInfo(id, i, j, skipUid = 0) {
    const s = this.state;
    if (this.petOf?.[id]?.split('-')[0] !== 'capybara') return null;
    const range = s?.petSkillRange || 2.5, need = s?.petHeartsAt?.skill || 5, n = footOf(id);
    const sp = (d) => this.petOf?.[d.id]?.split('-')[0];
    const near = (c, d) => Math.hypot(c.i + footOf(c.id) / 2 - (d.i + footOf(d.id) / 2), c.j + footOf(c.id) / 2 - (d.j + footOf(d.id) / 2)) <= range + footOf(c.id) / 2;
    const capys = (s?.decor || []).filter((d) => d.uid !== skipUid && sp(d) === 'capybara' && (s.pets?.[d.uid]?.hearts || 0) >= need);
    const me = { id, i, j }, homes = [], maxedSet = new Set();
    for (const d of [...(s?.decor || []), ...(s?.treePets || [])]) { // 🌳 세계수 전설 동물도 친구
      if (d.uid === skipUid || !sp(d) || !near(me, d)) continue;
      homes.push(d);
      if (capys.some((c) => c.uid !== d.uid && near(c, d))) maxedSet.add(d.uid);
    }
    const hearts = skipUid ? s?.pets?.[skipUid]?.hearts || 0 : 0;
    const strong = homes.filter((d) => !maxedSet.has(d.uid) && (s.pets?.[d.uid]?.hearts || 0) >= need && !(s?.capyBoost?.not || ['capybara', 'deer']).includes(sp(d))); // 하트 5개라 능력이 세지는 친구
    return { homes, maxedSet, strong, gain: homes.length - maxedSet.size, maxed: maxedSet.size, reach: range + n / 2, range, hearts, need, cx: i + n / 2, cy: j + n / 2 };
  }
  capyLabel(C) {
    const S = this.state, x = S?.capyGiftRate || 1.3, name = (d) => S.pets?.[d.uid]?.name || tr(S.decorCatalog?.find((q) => q.id === d.id)?.petName || ''), all = [...new Set(C.strong.map(name))];
    const v = { r: C.range, n: C.gain, m: C.maxed, h: C.need, x, b: S?.capyBoost?.x || 1.3, who: all.slice(0, 3).join(' · '), k: all.length - 3 };
    if (!C.homes.length) return msg('♨️ {r}칸 안에 다른 반려동물 집이 없어요 · 효과 없음', v);
    if (!C.gain) return msg('♨️ 둘레 집은 이미 다른 카피바라가 돌봐요 · 효과 없음', v);
    if (all.length) { const more = all.length > 3; if (C.hearts < C.need) return msg(more ? '♨️ 하트 {h}개가 되면 {who} 외 {k} 능력 ×{b} · {n}곳 선물 ×{x}' : '♨️ 하트 {h}개가 되면 {who} 능력 ×{b} · {n}곳 선물 ×{x}', v); return msg(more ? '♨️ {who} 외 {k} 능력 ×{b} · {n}곳 선물 ×{x}' : '♨️ {who} 능력 ×{b} · {n}곳 선물 ×{x}', v); }
    if (C.hearts < C.need) return msg('♨️ 하트 {h}개가 되면 반려동물 집 {n}곳 선물 ×{x}', v);
    return msg(C.maxed ? '♨️ 반려동물 집 {n}곳 선물 ×{x} · {m}곳은 이미 받는 중' : '♨️ 반려동물 집 {n}곳 선물 ×{x}', v);
  }
  petLabel(P) {
    const S = this.state, v = { e: { rabbit: '🐰', hedgehog: '🦔', hamster: '🐹' }[P.sp], r: P.range, n: P.gain, m: P.maxed, h: P.need,
      p: Math.round(({ rabbit: S?.rabbitGrow || 0.15, hedgehog: S?.hedgehogFert || 0.1, hamster: S?.hamsterSeedSave || 0.2 })[P.sp] * (P.warm ? S?.capyBoost?.x || 1.3 : 1) * 1000) / 10 };
    if (!P.plots.length) return msg('{e} {r}칸 안에 밭이 없어요 · 효과 없음', v);
    if (P.sp === 'hamster') { // 햄스터: 둘레 밭 심는 값 할인
      if (!P.gain) return msg('{e} 둘레 밭은 이미 다른 햄스터가 돌봐요 · 효과 없음', v);
      return P.hearts >= P.need ? msg(P.maxed ? '{e} 밭 {n}칸 심는 값 -{p}% · {m}칸은 이미 받는 중' : '{e} 밭 {n}칸 심는 값 -{p}%', v)
        : msg('{e} 하트 {h}개가 되면 밭 {n}칸 심는 값 -{p}%', v);
    }
    if (!P.gain) return msg(P.sp === 'rabbit' ? '{e} 둘레 밭은 이미 다른 토끼가 돌봐요 · 효과 없음' : '{e} 둘레 밭은 이미 다른 고슴도치가 돌봐요 · 효과 없음', v);
    const base = P.sp === 'rabbit' ? (P.maxed ? '{e} 밭 {n}칸 성장 +{p}% · {m}칸은 이미 받는 중' : '{e} 밭 {n}칸 성장 +{p}%')
      : (P.maxed ? '{e} 밭 {n}칸 비료 +{p}% · {m}칸은 이미 받는 중' : '{e} 밭 {n}칸 비료 +{p}%');
    return P.hearts >= P.need ? msg(base, v) : msg(P.sp === 'rabbit' ? '{e} 하트 {h}개가 되면 밭 {n}칸 성장 +{p}%' : '{e} 하트 {h}개가 되면 밭 {n}칸 비료 +{p}%', v);
  }
  hiveLabel(H) {
    if (!H.plots.length) return msg('🐝 {r}칸 안에 밭이 없어요 · 효과 없음', { r: H.range });
    if (!H.gain) return msg('🐝 둘레 밭이 이미 최대(+{p}%)예요 · 효과 없음', { p: Math.round(H.max * 100) });
    if (H.maxed) return msg('🐝 밭 {n}칸 더 빨라져요 · {m}칸은 이미 최대', { n: H.gain, m: H.maxed });
    return msg('🐝 밭 {n}칸 성장 +20%', { n: H.gain });
  }
  // 꾸미는 동안: 범위 안에 밭이 없는 벌통 위에 '효과 없음' (들고 옮기는 중인 것은 빼고)
  drawHiveWarnings() {
    for (const d of this.state?.decor || []) {
      if (d.id !== 'beehive' || this.held(d.uid) || this.hivePlots(d.i, d.j)) continue;
      this.drawPill(iso.x(d.i + 0.5, d.j + 0.5), iso.y(d.i + 0.5, d.j + 0.5) - 28, tr('🐝 효과 없음 · 주변에 밭이 없어요'), true);
    }
  }
  // 🚿 밭 가운데 스프링클러: 레벨 단계 그림 + 빙 도는 물줄기 (단계가 높을수록 넓게·많이). 겨울엔 얼어서 쉼
  // feed(🧪 물비료 켬): 오른쪽 앞에 물비료 탱크(SPR_TANK 만큼 떨어져), 물방울이 연두빛이고 더 많음. 겨울엔 물 대신 연두 거품이 몽글몽글 올라옴 (켜짐을 알아볼 수 있게)
  sprinklerArt(lv) { return lv >= 10 ? 'sprinkler-3' : lv >= 5 ? 'sprinkler-2' : 'sprinkler'; }
  // 🏡 사계절 온실텃밭: 엷은 유리 → 밤엔 안쪽 불빛 → 뼈대 → 겨울엔 지붕에 눈
  // 🚪 온실 문: 일꾼·동물이 문간 가까이 오면 두 짝이 안쪽으로 열리고, 지나가면 닫힘
  updateGhDoor(dt) {
    const ks = this.state?.greenhouses || [], doors = (this.ghDoors ||= {});
    for (const k of Object.keys(doors)) if (!ks.includes(+k)) delete doors[k];
    for (const k of ks) if (FIELDS[k]) this.updateOneGhDoor(k, FIELDS[k], dt);
  }
  updateOneGhDoor(k, f, dt) {
    const r = GLASS.fp / 2, fi = f.i + FN / 2 + r + GLASS.di, fj = f.j + FN / 2 + r;
    const mi = fi - GLASS.fp + ((GLASS.door.a + GLASS.door.b) / 2) * GLASS.fp;
    let near = false;
    const close = (w) => w && w.i != null && Math.hypot(w.i - mi, w.j - fj) < 1.1;
    for (const w of this.crew?.values() || []) if (close(w)) near = true;
    for (const g of this.pets?.values() || []) if (close(g)) near = true;
    for (const fl of this.chickens?.values() || []) for (const c of fl) if (close(c)) near = true;
    const d = (this.ghDoors[k] ||= { t: 0 }), goal = near ? 1 : 0;
    d.t += Math.sign(goal - d.t) * Math.min(Math.abs(goal - d.t), dt * (near ? 3 : 1.6));
  }
  // 문짝 두 개: 정면 그림을 벽면에 비틀어 붙임 (경첩 = 그림 왼쪽). 벽을 따라 한 칸 = (16, 8), 안쪽으로 한 칸 = (16, -8)
  drawGhDoor(x, y, open = 0) {
    const sp = this.sp['greenhouse-door'];
    if (!sp) return;
    const ctx = this.ctx, D = GLASS.door, n = GLASS.fp, th = open * Math.PI * 0.42;
    const at = (t) => ({ x: x - n * 16 * (1 - t), y: y - n * 8 * (1 - t) });
    const w = ((D.b - D.a) * n) / 2, c = Math.cos(th), s2 = Math.sin(th), iw = sp.c.width, ih = sp.c.height;
    const leaf = (H, sgn) => { // sgn 1: 왼쪽 문기둥에 달린 짝 (오른쪽으로 닫힘), -1: 오른쪽 짝 (좌우 뒤집힘)
      const vx = (sgn * c + s2) * 16 * w, vy = (sgn * c - s2) * 8 * w;
      ctx.save(); ctx.translate(H.x, H.y - D.h); ctx.transform(vx / iw, vy / iw, 0, D.h / ih, 0, 0);
      ctx.drawImage(sp.c, 0, 0); ctx.restore();
    };
    leaf(at(D.a), 1); leaf(at(D.b), -1);
  }
  // 온실 기준점(받침 앞 모서리) — 밭 가운데에 놓고 di 만큼 옮긴 자리
  ghAnchor(f) {
    const r = GLASS.fp / 2, i = f.i + FN / 2 + r + GLASS.di, j = f.j + FN / 2 + r;
    return { x: iso.x(i, j), y: iso.y(i, j) };
  }
  // 🏡 사계절 온실텃밭: 엷은 유리 → 밤엔 안쪽 불빛 → 문짝 → 뼈대 → 겨울엔 지붕에 눈. x0~x1: 이 띠만 그림
  drawGreenhouse(x, y, night, x0 = -80, x1 = 80, back = false, door = 0) {
    const ctx = this.ctx, path = (pts) => { ctx.beginPath(); pts.forEach(([a, b], n) => ctx[n ? 'lineTo' : 'moveTo'](a, b)); ctx.closePath(); };
    ctx.save(); ctx.beginPath(); ctx.rect(x + x0, y - 145, x1 - x0, 155); ctx.clip();
    if (back) { this.drawSprite('greenhouse-back', x, y); ctx.restore(); return; } // 뒷겹: 뒷벽·뒤 박공·뒤 받침
    ctx.save(); ctx.translate(x, y); path(GLASS.front); ctx.clip(); // 앞 유리 (엷은 빛깔·밤 불빛은 앞벽 면 안에만)
    path(GLASS.hull);
    ctx.fillStyle = 'rgba(214,238,255,.16)'; ctx.fill();
    if (night > 0.05) {
      const g = ctx.createRadialGradient(0, -40, 4, 0, -40, 72);
      g.addColorStop(0, `rgba(255,214,130,${0.42 * night})`); g.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g; ctx.fill();
    }
    ctx.save(); ctx.clip(); // 유리에 비친 빛 두 줄기
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-40, -14); ctx.lineTo(-10, -66); ctx.moveTo(14, -6); ctx.lineTo(34, -42); ctx.stroke();
    ctx.restore();
    ctx.restore();
    this.drawSprite('greenhouse-front', x, y);
    if (!this.edit) {
      // 문짝은 뼈대 뒤(안쪽 뒤편 받침)보다 앞에, 문간 틀(기둥·상인방)보다는 뒤에: 문짝을 그린 뒤 틀 부분만 그림을 다시 얹음
      this.drawGhDoor(x, y, door);
      const D = GLASS.door, n = GLASS.fp, at = (t, h = 0) => [x - n * 16 * (1 - t), y - n * 8 * (1 - t) - h];
      ctx.save(); ctx.beginPath();
      [at(D.a - 0.06), at(D.b + 0.06), at(D.b + 0.06, D.h + 6), at(D.a - 0.06, D.h + 6)].forEach((q, k) => ctx[k ? 'lineTo' : 'moveTo'](...q)); ctx.closePath();
      [at(D.a), at(D.b), at(D.b, D.h), at(D.a, D.h)].forEach((q, k) => ctx[k ? 'lineTo' : 'moveTo'](...q)); ctx.closePath();
      ctx.clip('evenodd'); this.drawSprite('greenhouse-front', x, y); ctx.restore();
    }
    if (this.season === 'winter' && !this.edit) {
      ctx.save(); ctx.translate(x, y); path(GLASS.roof);
      ctx.fillStyle = 'rgba(250,253,255,.62)'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  drawSprinkler(k, lv, x, y, feed) {
    const art = this.sprinklerArt(lv);
    this.drawSprite(art, x, y);
    if (feed) this.drawSprite('sprinkler-tank', x + SPR_TANK[0], y + SPR_TANK[1]); // 관 꼭지가 왼쪽(스프링클러)을 봄
    const ctx = this.ctx, t = this.t, tier = art === 'sprinkler-3' ? 3 : art === 'sprinkler-2' ? 2 : 1;
    if (this.season === 'winter') {
      if (!feed) return;
      ctx.save();
      for (let m = 0; m < 5; m++) {
        const u = (t * 0.45 + m / 5 + k * 0.3) % 1, a = m * 2.4 + k;
        ctx.globalAlpha = 0.85 * Math.sin(u * Math.PI);
        ctx.fillStyle = m % 2 ? '#9be35a' : '#c8f27e';
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * (3 + u * 3), y - 4 - u * 12 + Math.sin(a) * 1.5, 0.7 + u * 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }
    // 그림 속 분사구 자리 (기준점에서, 세계 좌표). 그림에 물줄기가 그려져 있어 코드는 흩날리는 물방울만 얹음
    const heads = tier === 2 ? [[-4.1, -14.9], [3.8, -15.8]] : tier === 3 ? [[-5.4, -19.6], [3.5, -19]] : [[0, -6.4]];
    const reach = 12 + tier * 5, n = (3 + tier * 2) * (feed ? 2 : 1);
    ctx.save();
    for (const [hx, hy] of heads) for (let m = 0; m < n; m++) {
      const a = t * (tier === 3 ? 1.4 : 2.2) + k * 1.3 + (m / n) * Math.PI * 2 * (tier === 3 ? 0.25 : 1), u = (t * 1.3 + m * 0.37 + k) % 1;
      const r = 2 + u * reach, h = Math.sin(u * Math.PI) * (5 + tier * 2);
      ctx.globalAlpha = 0.75 * (1 - u * 0.7);
      ctx.fillStyle = feed ? (m % 3 ? '#a8eb62' : '#d6f7a0') : '#dff4ff';
      ctx.beginPath(); ctx.arc(x + hx + Math.cos(a) * r, y + hy * (1 - u) + Math.sin(a) * r * 0.5 - h, (0.6 + 0.3 * (1 - u)) * (feed ? 1.25 : 1), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  fieldAt(i, j) { return fieldIndexAt(i, j); }
  // 종이 알약 글씨 (가운데 x, y). warn = 붉은 경고. 확대·축소와 상관없이 화면에서 늘 13px 쯤으로
  // 알약 글씨가 그려질 자리·크기 (월드 px) — drawPill 과 같은 계산 (누르는 범위용)
  // 여러 줄(\n)이면 가장 긴 줄에 맞춤
  pillBox(x, y, label, px = 13) {
    const ctx = this.ctx, fs = Math.max(2.5, Math.min(px * 6 / 13, px / ((this.cssScale || 2.5) * this.cam.z)));
    ctx.save(); ctx.font = `600 ${fs}px ui-rounded, system-ui, sans-serif`;
    const lines = label.split('\n'), w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * (lines.length > 1 ? 1.5 : 1.15);
    ctx.restore();
    return { x, y, w, h: fs * (1.46 + (lines.length - 1) * 1.3), fs, lines };
  }
  // warn: true = 빨강(경고) · 'good' = 초록(좋음) · 그 밖 = 크림색
  drawPill(x, y, label, warn, px = 13) {
    const ctx = this.ctx, { w: pw, h: ph, fs, lines } = this.pillBox(x, y, label, px);
    const [bg, line, ink] = warn === 'water' ? ['#e0f1ff', '#2f78b8', '#164f80'] : warn === 'good' ? ['#e2f5d4', '#3c8a2a', '#245a16'] : warn ? ['#ffe3dc', '#b33a24', '#8f2412'] : ['#fff6d2', '#8a6a1a', '#5a4210'];
    ctx.save();
    ctx.font = `600 ${fs}px ui-rounded, system-ui, sans-serif`;
    ctx.fillStyle = bg; ctx.strokeStyle = line; ctx.lineWidth = fs * 0.13;
    ctx.beginPath(); ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, fs * 0.73); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, k) => ctx.fillText(l, x, y + 0.3 + (k - (lines.length - 1) / 2) * fs * 1.3));
    ctx.restore();
  }

  // 값 알약: 글 끝의 🪙 자리에 게임의 금화 그림
  drawCoinPill(x, y, label, px = 14) {
    const coin = label.endsWith('🪙') && this.popImg('/assets/sprites/icon-coin.svg');
    if (!coin) return this.drawPill(x, y, label, false, px);
    const text = label.slice(0, -'🪙'.length), b = this.pillBox(x, y, `${text}\u2003`, px), ctx = this.ctx, s = b.fs * 1.12;
    this.drawPill(x, y, `${text}\u2003`, false, px);
    ctx.drawImage(coin, x + b.w / 2 - b.fs * 0.5 - s, y - s / 2, s, s);
  }

  // 일렁이는 카툰 불꽃: 혀 모양 불꽃 3겹(바깥 주황 → 노랑 → 흰 노랑), 높이·휘어짐이 계속 출렁인다
  // 무지개 버섯: 둘레에서 무지갯빛 작은 별이 하나씩 반짝였다 사라짐 (낮에도, 밤엔 더 밝게)
  softGlow(col) { // 둥근 빛 한 장 (빛깔마다 한 번)
    return (this.softGlows ||= {})[col] ||= (() => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, `rgba(${col},1)`); r.addColorStop(0.45, `rgba(${col},.34)`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })();
  }
  // 🍄 이끼 숲에 떠다니는 홀씨: 땅에 고정한 격자마다 하나씩 피어올랐다 사라짐 (보이는 곳만, 멀리서 보면 성기게)
  drawMossMotes(v, night) {
    if (!ZONE_SHOWN.has('moss') || this.edit || this.mossFog || v.x + v.w < MOSS_X) return;
    const ctx = this.ctx, C = v.w > 1300 ? 170 : v.w > 700 ? 110 : 70, r = Math.max(0.55, v.w / 1500);
    ctx.fillStyle = night > 0.4 ? 'rgb(190,255,225)' : 'rgb(248,255,214)';
    for (let gx = Math.floor(Math.max(v.x, MOSS_X + 20) / C); gx * C < Math.min(v.x + v.w, VIEW.x1); gx++) for (let gy = Math.floor(v.y / C); gy * C < v.y + v.h; gy++) {
      const h = hash(gx, gy, 91), u = (this.t * (0.06 + h * 0.05) + h * 7) % 1, a = Math.sin(u * Math.PI) * (0.4 + night * 0.4);
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(gx * C + hash(gx, gy, 92) * C + Math.sin(this.t * 0.6 + h * 20) * 7, gy * C + hash(gx, gy, 93) * C + 20 - u * 44, r * (0.8 + h * 0.6), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  drawShroomSparkles(shrooms, night) {
    if (this.edit) return;
    const ctx = this.ctx, t = this.t;
    if (night > 0) ctx.globalCompositeOperation = 'lighter';
    for (const m of shrooms) {
      if (!m.rainbow) continue;
      for (let k = 0; k < 7; k++) {
        const sp = 0.55 + (k % 3) * 0.12, c = t * sp + k / 7 + m.seed, n = Math.floor(c);
        const a = Math.sin((c - n) * Math.PI) ** 3; // 짧게 반짝
        // 반짝일 때마다 자리를 바꿈 (버섯 둘레 타원 위·안)
        const ang = hash(n, k, Math.floor(m.seed * 10)) * Math.PI * 2, r = 7 + hash(k, n, 5) * 9;
        const x = m.x + Math.cos(ang) * r, y = m.y - 6 + Math.sin(ang) * r * 0.55 - hash(n, k, 9) * 6;
        this.drawTwinkle(x, y, 0.8 + (k % 2) * 0.5, a * (0.8 + 0.2 * night), hslRgb((k * 52 + n * 37) % 360));
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // 요정 상태 갱신. 집마다 한 명 (F.x, F.y: 땅 위 자리, 그림은 F.alt 만큼 위)
  updateFairies(dt, decor) {
    const M = (this.fairies ??= new Map()), log = this.state?.fairy || [];
    const houses = decor.filter((d) => d.id === 'fairy-house' || d.id === 'fairy-house-queen');
    for (const uid of M.keys()) if (!houses.some((d) => d.uid === uid)) M.delete(uid);
    // 처음 그릴 땐 지난 방문은 건너뜀 (새로고침해도 다시 날아가지 않게)
    if (this.fairySeen == null) this.fairySeen = Math.max(0, ...log.map((e) => e.n));
    for (const e of log) {
      if (e.n <= this.fairySeen) continue;
      this.fairySeen = e.n;
      M.get(e.uid)?.queue.push(e);
    }
    const t = this.t;
    for (const d of houses) {
      const c = centerOf(d), hx = iso.x(c.i, c.j), hy = this.gy(c.i, c.j);
      let F = M.get(d.uid);
      if (!F) M.set(d.uid, (F = { x: hx, y: hy + 1, alt: 18, dir: 1, ph: (d.uid % 7) * 0.9, queue: [], job: null, parts: [] }));
      F.home = { x: hx, y: hy + 1 };
      F.queen = d.id === 'fairy-house-queen';
      const FD = fairyDim(F);
      if (!F.job && F.queue.length) {
        const e = F.queue.shift(), { i, j } = plotIJ(e.plot), [sx] = FD[e.kind];
        const px = iso.x(i + 0.5, j + 0.5), py = iso.y(i + 0.5, j + 0.5);
        // 축복 받는 밭들 (여왕): 가루가 그 밭들 위로 내려앉음
        const spots = (e.plots || [e.plot]).map((k) => { const q = plotIJ(k); return { x: iso.x(q.i + 0.5, q.j + 0.5), y: iso.y(q.i + 0.5, q.j + 0.5) }; });
        // 주둥이(손)가 밭 한가운데 위에 오도록 몸을 왼쪽에 둠
        F.job = { ...e, px, py, spots, at: { x: px - (sx - FD.cw / 2) * FD.s, y: py }, ph: 'go', t: 0 };
      }
      const J = F.job;
      const fly = (to, alt) => {
        const dx = to.x - F.x, dy = to.y - F.y, dist = Math.hypot(dx, dy), step = FD.speed * dt;
        F.alt += (alt - F.alt) * Math.min(1, dt * 3);
        if (dist > 0.3) F.dir = dx >= 0 ? 1 : -1;
        if (dist <= step) { F.x = to.x; F.y = to.y; return true; }
        F.x += (dx / dist) * step; F.y += (dy / dist) * step;
        return false;
      };
      if (!J) {
        // 집 둘레를 천천히 맴돎
        const a = t * 0.6 + F.ph, to = { x: hx + Math.sin(a) * 7, y: hy + 1 + Math.cos(a) * 2.5 };
        const dx = to.x - F.x;
        F.x += dx * Math.min(1, dt * 2); F.y += (to.y - F.y) * Math.min(1, dt * 2);
        F.alt += (20 + Math.sin(t * 1.7 + F.ph) * 1.5 - F.alt) * Math.min(1, dt * 2);
        if (Math.abs(dx) > 0.05) F.dir = dx > 0 ? 1 : -1;
      } else if (J.ph === 'go') {
        if (fly(J.at, FD.alt)) { J.ph = 'work'; J.t = 0; F.dir = 1; }
      } else if (J.ph === 'work') {
        J.t += dt;
        F.alt = FD.alt + Math.sin(J.t * 4) * 0.4;
        // 물방울·비료 가루: 주둥이(손)에서 떨어져 밭에 닿으면 사라짐
        const [sx, sy] = FD[J.kind];
        const ox = F.x + (sx - FD.cw / 2) * FD.s, oy = F.y - F.alt + (sy - FD.ch / 2) * FD.s;
        if (dt > 0 && Math.random() < dt * (J.kind === 'water' ? 14 : 18)) {
          F.parts.push({ x: ox + (Math.random() - 0.5) * 0.8, y: oy, vx: J.kind === 'water' ? 3 + Math.random() * 3 : (Math.random() - 0.3) * 4, vy: J.kind === 'water' ? 2 : 1 + Math.random() * 2, gy: J.py + (Math.random() - 0.5) * 3, kind: J.kind === 'water' ? 'water' : 'fert', hue: Math.random() });
        }
        // 여왕의 축복: 둘레 밭마다 위에서 금빛·분홍 반짝이가 내려앉음
        if (J.kind === 'bless' && dt > 0) for (const p of J.spots) {
          if (Math.random() < dt * 5) F.parts.push({ x: p.x + (Math.random() - 0.5) * 12, y: p.y - 14 - Math.random() * 6, vx: 0, vy: 2, gy: p.y + (Math.random() - 0.5) * 4, kind: 'bless', hue: Math.random() });
        }
        if (J.t > FD.work) J.ph = 'back';
      } else if (fly(F.home, 20)) F.job = null;
      // 떨어지는 알갱이
      for (let k = F.parts.length - 1; k >= 0; k--) {
        const p = F.parts[k];
        p.vy += (p.kind === 'water' ? 60 : p.kind === 'bless' ? 6 : 14) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y >= p.gy) F.parts.splice(k, 1);
      }
    }
    return M.values();
  }
  drawFairy(F) {
    const img = this.spriteImgs[F.queen ? 'img-tree-fairy-queen' : 'img-tree-fairy'];
    if (!img) return;
    const ctx = this.ctx, t = this.t + F.ph, J = F.job, FD = fairyDim(F);
    const row = J?.ph === 'work' ? (J.kind === 'water' ? 1 : 2) : 0;
    // 날기 4칸은 날아갈 때만 오가며(0→1→2→3→2→1) 돌림 (마지막 칸에서 첫 칸으로 튀지 않게).
    // 집 둘레를 천천히 맴돌 땐 다리가 버둥거려 보이지 않게 한 칸에 멈추고 몸만 둥실거림
    const pp = [0, 1, 2, 3, 2, 1];
    const f = row ? row * 4 + pp[Math.floor(t * 6) % 6] : J ? pp[Math.floor(t * 8) % 6] : F.queen ? pp[Math.floor(t * 4) % 6] : 0;
    // 땅에 비친 작은 그림자 (높이 떠 있을수록 옅게)
    ctx.fillStyle = `rgba(0,0,0,${0.12 - F.alt * 0.003})`;
    ctx.beginPath(); ctx.ellipse(F.x, F.y, 2.6, 0.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(F.x, F.y - F.alt);
    if (F.dir < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingQuality = 'high';
    const w = FD.cw * FD.s, h = FD.ch * FD.s;
    const off = f % 4 === 0 ? -FD.c0 * FD.s : 0;
    ctx.drawImage(img, (f % 4) * FD.cw, Math.floor(f / 4) * FD.ch, FD.cw, FD.ch, -w / 2 + off, -h / 2, w, h);
    ctx.restore();
    // 날아다닐 때 뒤로 작은 반짝이가 남음
    if (!J || J.ph !== 'work') {
      for (let k = 0; k < 3; k++) {
        const c = (t * 1.3 + k / 3) % 1;
        this.drawTwinkle(F.x - F.dir * (3 + c * 6), F.y - F.alt + 1 + Math.sin(t * 3 + k) * 1.5, 0.55, (1 - c) * 0.8, F.queen ? (k % 2 ? '255,215,110' : '255,190,220') : hslRgb((k * 120 + t * 60) % 360));
      }
    }
    for (const p of F.parts) {
      if (p.kind === 'water') {
        ctx.fillStyle = 'rgba(120,190,255,.9)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.35, 0.6, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'bless') this.drawTwinkle(p.x, p.y, 0.55, 0.95 * Math.min(1, (p.gy - p.y) / 3), p.hue < 0.6 ? '255,215,110' : '255,180,220');
      else this.drawTwinkle(p.x, p.y, 0.4, 0.9, p.hue < 0.5 ? '255,220,90' : '190,240,120');
    }
  }

  // 수정 정원(햇빛 수집 +): 낮엔 둘레의 햇빛 알갱이가 수정으로 빨려 들어가며 반짝, 밤엔 보라·청록 빛이 은은하게
  drawCrystals(list, night, rain) {
    if (this.edit || !list.length) return;
    const ctx = this.ctx, t = this.t, day = (1 - night) * Math.max(0, 1 - rain);
    for (const c of list) {
      if (day > 0.02) {
        for (let k = 0; k < 7; k++) {
          const u = t * 0.45 + k / 7 + c.seed, n = Math.floor(u), p = u - n; // p: 0 → 1 (바깥 → 수정)
          const ang = hash(n, k, 41) * Math.PI * 2, r0 = 13 + hash(k, n, 42) * 8, r = r0 * (1 - p) ** 1.4;
          const x = c.x + Math.cos(ang) * r, y = c.y + Math.sin(ang) * r * 0.6 - (1 - p) * 4;
          const a = Math.sin(p * Math.PI) * day;
          ctx.fillStyle = `rgba(255,214,90,${0.85 * a})`;
          ctx.beginPath(); ctx.arc(x, y, 0.55 + (1 - p) * 0.35, 0, Math.PI * 2); ctx.fill();
          if (p > 0.85) this.drawTwinkle(c.x + (k - 3) * 1.2, c.y - 2 + (k % 2) * 2, 0.9, (1 - p) / 0.15 * 0.9 * day, '255,250,215');
        }
      }
      if (night > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const pulse = 0.75 + Math.sin(t * 1.3 + c.seed) * 0.25;
        for (const [dx, col] of [[-3, '190,140,255'], [3, '110,230,215']]) {
          const g = ctx.createRadialGradient(c.x + dx, c.y, 0.5, c.x + dx, c.y, 15);
          g.addColorStop(0, `rgba(${col},${0.45 * pulse * night})`); g.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = g; ctx.fillRect(c.x + dx - 15, c.y - 15, 30, 30);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  // 여왕 요정의 집: 지붕·벽 둘레에서 금빛·분홍 별이 번갈아 반짝이고, 밤엔 집 전체가 은은하게 빛남
  drawQueenHouses(list, night) {
    if (this.edit || !list.length) return;
    const ctx = this.ctx, t = this.t;
    ctx.globalCompositeOperation = night > 0 ? 'lighter' : 'source-over';
    for (const h of list) {
      if (night > 0) {
        const glow = (x, y, r, a, col) => {
          const g = ctx.createRadialGradient(x, y, 0.5, x, y, r);
          g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        };
        // 집 둘레 금빛 (숨 쉬듯)
        const pulse = 0.8 + Math.sin(t * 1.4 + h.seed) * 0.2, cy = h.y - 20;
        glow(h.x, cy, 46, 0.55 * pulse * night, '255,205,130');
        // 창문 불빛: 버섯 지붕 두 창 · 오른쪽 아래 창 · 문 창 (그림 px → 월드, 뒤집으면 좌우 반대)
        const k = QUEEN_HOUSE.w / QUEEN_HOUSE.img;
        QUEEN_HOUSE.windows.forEach(([px, py], n) => {
          const wx = h.x + (h.flip ? -1 : 1) * (px - QUEEN_HOUSE.ax) * k, wy = h.y + (py - QUEEN_HOUSE.ay) * k;
          const fl = 0.85 + Math.sin(t * 7 + n * 2.1 + h.seed) * 0.08 + Math.sin(t * 17 + n) * 0.05;
          glow(wx, wy, 8 * fl, 0.4 * night * fl, '255,200,110');
          glow(wx, wy, 2.4, 0.7 * night, '255,240,180');
        });
        // 요정 가루: 집 둘레를 천천히 떠다니는 금빛 점
        for (let n = 0; n < 8; n++) {
          const a = t * (0.18 + (n % 3) * 0.05) + n * 0.79 + h.seed;
          const x = h.x + Math.sin(a) * (16 + (n % 4) * 4), y = h.y - 14 - (n % 3) * 9 + Math.cos(a * 1.3 + n) * 6;
          const b = (0.55 + 0.45 * Math.sin(t * 3 + n * 1.7)) * night;
          glow(x, y, 4, 0.7 * b, '255,225,140');
          glow(x, y, 0.9, b, '255,250,220');
        }
      }
      for (let k = 0; k < 9; k++) {
        const c = t * (0.5 + (k % 3) * 0.13) + k / 9 + h.seed, n = Math.floor(c);
        const a = Math.sin((c - n) * Math.PI) ** 3 * (0.85 + 0.15 * night);
        const x = h.x + (hash(n, k, 21) - 0.5) * 40, y = h.y - 4 - hash(k, n, 22) * 42;
        this.drawTwinkle(x, y, 0.8 + (k % 3) * 0.35, a, k % 3 === 2 ? '255,185,220' : '255,220,120');
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 네 갈래로 빛나는 작은 별 (반짝임)
  // 🥚 황금알의 반짝: 눈밭·밝은 바닥에서도 보이게 금빛 둥근 빛 + 진한 금색 별 + 흰 속
  // 🥚 반짝일 때 알에서 위로 솟는 옅은 금빛 기둥 (나무·건물 너머로도 '저기 뭔가 있다'가 보이게)
  drawEggBeam(x, y, k, zs) {
    if (k <= 0.01) return;
    const ctx = this.ctx, h = 30 * zs, w = 2.2 * zs * (0.6 + k * 0.4);
    const g = ctx.createLinearGradient(0, y, 0, y - h); // 눈밭에서도 보이게 진한 금색, 위로 갈수록 옅게
    g.addColorStop(0, `rgba(255,196,60,${0.32 * k})`); g.addColorStop(0.5, `rgba(255,214,90,${0.14 * k})`); g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y - h / 2, w, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,235,${0.22 * k})`; // 가운데 흰 심 (옅게)
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.4, w * 0.3, h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  drawEggGlint(x, y, r, a) {
    if (a <= 0.01) return;
    const ctx = this.ctx, g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    g.addColorStop(0, `rgba(255,200,60,${0.55 * a})`); g.addColorStop(1, 'rgba(255,200,60,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
    this.drawTwinkle(x, y, r, a, '255,196,40');
    this.drawTwinkle(x, y, r * 0.55, a, '255,255,240');
  }
  drawTwinkle(x, y, r, a, col = '255,248,215') {
    if (a <= 0.01) return;
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(${col},${a})`;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2); ctx.quadraticCurveTo(x, y, x + r * 2, y); ctx.quadraticCurveTo(x, y, x, y + r * 2);
    ctx.quadraticCurveTo(x, y, x - r * 2, y); ctx.quadraticCurveTo(x, y, x, y - r * 2);
    ctx.fill();
  }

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
    let last = performance.now(), drawn = last; // last: 다음 그릴 차례를 맞추는 예정 시각 · drawn: 실제로 마지막에 그린 시각 (dt 는 이걸로)
    this.activeAt = last;
    const poke = () => { this.activeAt = performance.now(); };
    for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, poke, { passive: true, capture: true });
    // 다음 프레임을 먼저 예약: 한 프레임에서 오류가 나도 그리기가 멈추지 않게.
    // (예전엔 오류 한 번에 반복이 끊겨, 땅만 그린 채 물체가 사라지고 확대·이동도 안 됐음 — 새로고침해야 풀림)
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (this.paused) return; // 🗺️ 원정 떠난 동안은 화면을 다 가려서 안 그림
      // 초당 그리는 장수: 만지거나 화면이 움직이는 동안 FPS.focus, 띄워 놓고 보기만 하면 FPS.idle, 다른 창을 쓰는 동안 FPS.blur
      // (120Hz 화면에서 쉬지 않고 그려 팬이 돌지 않게)
      // 화면 주사율이 딱 나눠떨어지지 않아도 평균이 맞게, 그린 시각을 한 칸씩 밀어 감 (너무 밀리면 지금으로)
      const busy = this.follow || this.edit || now - this.activeAt < FPS.idleMs;
      const step = 1000 / (FPS_TEST || (!document.hasFocus() ? FPS.blur : busy ? FPS.focus : FPS.idle));
      if (now - last < step - 1) return;
      // dt 는 실제로 그린 간격으로 — 예정 시각(last)으로 재면 last 가 한 칸 뒤처진 채 굳을 때 매번 두 배가 돼 모든 움직임이 2배속이 됨
      const dt = Math.min(0.1, (now - drawn) / 1000);
      drawn = now;
      last = Math.max(last + step, now - step);
      try {
        this.frame(dt);
      } catch (e) {
        // 도중에 바꾼 투명도·필터·save 단계가 다음 프레임에 남지 않게 (reset 이 없는 예전 Safari 는 직접 되돌림)
        const c = this.ctx;
        if (c.reset) c.reset();
        else {
          for (let n = 0; n < 64; n++) c.restore(); // 쌓인 save 를 모두 풂 (빈 상태에서 restore 는 아무 일 없음)
          Object.assign(c, { globalAlpha: 1, globalCompositeOperation: 'source-over', filter: 'none', shadowBlur: 0, shadowColor: 'transparent' });
          c.setLineDash?.([]);
        }
        this.onError?.(e);
      }
    };
    requestAnimationFrame(loop);
  }
}
