// 🧱🛤️ 무늬 바닥·길 붓 — 농장 레벨에 따라 열리고, 칠하는 건 무료.
// 서버(src/game.js: 칠할 수 있는지)와 화면(scene.js: 그림 · app.js: 붓 칸)이 같이 씀.
// kind: 'floor' 바닥 · 'path' 길 (가장자리에 풀이 덮임) · name 은 한국어 원문 (화면이 번역)
// 그림 (public/assets/tiles/ground/, 칸 모양 512×256 마름모 · 풀 자리는 투명):
//   바닥 <id>-iso.webp — 한 장
//   길 <id>-trail.webp — 오솔길 조각 8개 (4×2): 광장 · 외딴 칸 · 직선 ↘ · 직선 ↙ · 꺾임 ↖↗ · 꺾임 ↖↙ · T자 · 사거리
//      <id>-set.webp   — 넓은 길 조각 8개 (4×2): 꽉 참 2 · 변(왼쪽 위·오른쪽 위 풀) · 바깥 모서리(위·왼쪽) · 안쪽 모서리(위·왼쪽)
//      <id>-icon.webp  — 붓 칸 그림
//   길은 이웃에 맞는 조각을 골라 붙이고(반 바퀴 돌려 쓰기 포함), 맞는 조각이 없으면 칸을 네 조각으로 나눠 붙임 (scene.js pathTile)
export const GROUND_STYLES = [
  { id: 'herringbone', name: '벽돌 헤링본', kind: 'floor', level: 10 },
  { id: 'checker', name: '체크 타일', kind: 'floor', level: 10 },
  { id: 'mulch', name: '나무껍질 길', kind: 'path', level: 10 },
  { id: 'flagstone', name: '사암 판석', kind: 'floor', level: 15 },
  { id: 'parquet', name: '나무 쪽마루', kind: 'floor', level: 15 },
  { id: 'cobble', name: '강돌 길', kind: 'path', level: 15 },
  { id: 'petals', name: '꽃잎 흙길', kind: 'path', level: 15 },
  { id: 'mossy', name: '이끼 자갈 바닥', kind: 'floor', level: 20 },
  { id: 'straw', name: '지푸라기 바닥', kind: 'floor', level: 20 },
  { id: 'deck', name: '나무 데크', kind: 'path', level: 20 },
  { id: 'sandpath', name: '모래 길', kind: 'path', level: 20 },
  { id: 'mosaic', name: '모자이크 타일', kind: 'floor', level: 25 },
  { id: 'yellowbrick', name: '노란 벽돌 길', kind: 'path', level: 25 },
  { id: 'grasspave', name: '잔디 돌판 길', kind: 'path', level: 25 },
];
// 처음부터 쓰는 흙길·돌바닥의 그림 (붓 칸에 따로 없음, 레벨 제한 없음) — 저장은 그대로 'path'·'stone'
export const BASE_STYLES = [
  { id: 'gravel', name: '흙길', kind: 'path', base: 'path' },
  { id: 'hexstone', name: '돌바닥', kind: 'floor', base: 'stone' },
];
export const BASE_STYLE_OF = Object.fromEntries(BASE_STYLES.map((g) => [g.base, g.id]));
export const GROUND_BY_ID = Object.fromEntries([...GROUND_STYLES, ...BASE_STYLES].map((g) => [g.id, g]));
// 처음부터 쓰는 바닥 (흙길·돌바닥·낙엽·징검돌 길·물길)
export const BASE_GROUNDS = new Set(['path', 'stone', 'leaves', 'pebbles', 'water']);
// 이 레벨에서 칠할 수 있는 바닥인가 (null = 지우기)
// 🛤️ 길 칸 · 🧱 바닥 칸 (바닥 위에 길을 칠하면 밑의 바닥을 state.groundUnder 에 남겨 길 아래에 그대로 그림)
export const isPathGround = (t) => t === 'path' || GROUND_BY_ID[t]?.kind === 'path';
export const isFloorGround = (t) => t === 'stone' || GROUND_BY_ID[t]?.kind === 'floor';
// 🛤️🧱 한 칸에 칠하기: 지금 칸(cur)·그 밑 바닥(under)에 kind 를 칠한 뒤의 { top, under } (top null = 맨땅)
//   길을 바닥 위에 → 바닥은 밑으로 · 바닥을 길 칸에 → 길은 그대로 두고 밑 바닥만 바뀜 · 길을 다른 길로 → 밑 바닥 그대로
//   지우기 → 길·밑 바닥 모두 지움 (맨땅) · 그 밖(물길·낙엽·징검돌)도 칸을 통째로 바꿈
export function layGround(cur, under, kind) {
  cur ??= null; under ??= null;
  if (isPathGround(kind)) return { top: kind, under: isFloorGround(cur) ? cur : isPathGround(cur) ? under : null };
  if (isFloorGround(kind) && isPathGround(cur)) return { top: cur, under: kind };
  return { top: kind, under: null };
}
export const groundOpen = (kind, level) => kind === null || BASE_GROUNDS.has(kind) || (GROUND_BY_ID[kind]?.level != null && level >= GROUND_BY_ID[kind].level);
