// 🗺️ 개척지 — 맵 가장자리 너머의 땅. 후반(Lv.23~)에 코인을 내고 몇 시간 공사하면 그쪽으로 맵이 넓어짐.
// 서버(src/game.js: 공사·효과)와 화면(scene.js: 맵 경계·숲·팻말)이 같이 씀.
// dir: 넓어지는 쪽 (화면 기준 west 왼쪽 · north 위) · grow: 넓어지는 화면 px (west/east 는 가로, north/south 는 세로)
// sign: 🚧 개척 팻말 칸 (FRONTIER_HINT_LV 부터 잠긴 구역에도 흐린 🔒 팻말 — 그 전엔 안개만) — 처음 맵 경계 바로 바깥(그 구역 첫 칸)이라 처음 맵 칸을 차지하지 않음. 잠긴 땅은 안개 아래 희미하게 보임 · perk: 열면 생기는 것 (한국어 원문, 화면이 번역)
export const FRONTIER = [
  { id: 'lake', name: '폭포 호숫가', emoji: '🏞️', dir: 'west', grow: 512, level: 23, cost: 30_000_000, hours: 3, sign: { i: -9, j: 34 },
    perk: '바위 능선에서 폭포가 떨어지는 두 번째 호수가 생겨요 · ⛰️ 능선 위 언덕에도 장식·선로를 놓을 수 있어요 · 💧 물 수집 +5% · 🎣 호수 위 얼음 낚시터에선 귀한 물고기가 두 배로 잘 낚여요' },
  { id: 'meadow', name: '햇살 들판', emoji: '🌻', dir: 'north', grow: 192, level: 27, cost: 220_000_000, hours: 4, sign: { i: -14, j: -15 },
    perk: '꽃이 가득한 넓은 들판이 생겨요 · ☀️ 햇빛 수집 +5% · 🌻 들판에 놓은 해바라기는 두 개로 쳐요' },
];
// 🔒 잠긴 개척지에도 흐린 팻말을 세우는 농장 레벨 (눌러서 무엇이 열리는지·몇 레벨부터인지 미리 봄)
export const FRONTIER_HINT_LV = 15;
export const FRONTIER_BY_ID = Object.fromEntries(FRONTIER.map((z) => [z.id, z]));
export const FRONTIER_BONUS = { lake: { water: 0.05 }, meadow: { sun: 0.05 } }; // 열린 구역마다 더하는 수집 보너스
// 🌻 햇살 들판: 숲 없이 꽃이 가득한 둥근 들판 (이 안에 놓은 해바라기는 효과를 두 배로 셈)
// 🏞️ 호숫가 뒤 바위 능선: i = CLIFF.i 선(호수 왼쪽 뒤)을 따라 j0~j1 로 선 절벽. 맵 서쪽 끝까지 이어져 '저 너머 높은 땅'처럼 보이고,
// fall 자리에서 폭포가 호수(물칸 i = CLIFF.i)로 떨어짐. 땅은 평지 좌표 그대로 — 절벽 뒤 칸은 화면에서 절벽 높이만큼 올려 그림(scene.js cliffH). 장식·선로는 놓을 수 있고 일꾼·동물은 못 감
export const CLIFF = { i: -22, j0: 27, j1: 54, fall: 41 };
export const behindCliff = (i, j) => i < CLIFF.i && j >= CLIFF.j0 && j < CLIFF.j1;
// 능선 위 물길: 맵 서쪽 끝에서 흘러와 폭포(j = fall, fall+1 두 칸 폭)로 떨어짐. 절벽 끝 3칸은 곧게, 그 뒤는 굽이침
export const cliffStreamJ = (i) => { const d = CLIFF.i - 1 - i; return CLIFF.fall + (d < 3 ? 0 : Math.round(Math.sin((d - 3) * 0.55) * 1.6)); };
export const inCliffStream = (i, j) => behindCliff(i, j) && (j === cliffStreamJ(i) || j === cliffStreamJ(i) + 1);
export const MEADOW = { i: -19, j: -19, r: 6.5 };
export const inMeadow = (i, j) => Math.hypot(i - MEADOW.i, j - MEADOW.j) < MEADOW.r;

// 🍄 이끼 숲 — 팻말로 공사하는 개척지가 아니라 🌳 숲의 심장 1층을 이기면 열리는 땅 (state.frontier.moss). 열리기 전엔 화면 어디에도 없음.
// 처음 맵의 동쪽 끝(화면 x 900)부터 지금까지의 맵 전체와 같은 크기. 늘 초록이라 눈이 안 쌓이고 물이 안 얾.
export const MOSS = { id: 'moss', name: '이끼 숲', emoji: '🍄', dir: 'east', grow: 1872, look: { i: 48.5, j: -18.5 }, tree: { i: 58, j: -79 } }; // look: 열릴 때 비추는 펫 마을 빈터 · tree: 숲의 심장 나무 자리
export const LANDS = [...FRONTIER, MOSS]; // 맵을 넓히는 땅 전부
export const inMossLand = (i, j) => i - j >= 43; // 칸이 이끼 숲 땅인지 (화면 x 900 너머)
// 숲 속 빈터 [i, j, 반지름(칸)]: 농장에서 들어오는 자리 · 펫 마을 · 큰 연못 · 버섯 뜰 · 심장 나무 앞 · 남쪽 빈터 · 심장 나무 뒤 (잎이 뒤쪽 숲과 섞여 보이지 않게)
export const MOSS_GLADES = [[41.3, -9, 4], [48.5, -18.7, 11.5], [70, -29, 11], [29.8, -52.5, 8.5], [61.6, -74.4, 9], [93.5, -40, 10], [53.4, -83.6, 5.6]];
export const MOSS_RIVER = [[65, -69], [64, -60], [71, -55], [71, -44], [72, -37], [70, -29], [70, -18], [63, -15], [63, -7], [54, -3], [54, 4], [49, 6]]; // 심장 나무 앞 → 연못 → 농장 쪽 끝
export const MOSS_TRAILS = [[[36, -7], [41, -13], [43, -24], [48, -30], [56, -33], [61, -41], [61, -50], [56, -66], [60, -71], [60, -75]], [[43, -24], [36, -36], [33, -47], [30, -52]], [[61, -50], [78, -50], [86, -45], [93, -40]]];
export const MOSS_BRIDGE = [71, -50]; // 셋째 오솔길이 개울을 건너는 칸 (개울은 j 쪽, 길은 i 쪽으로 곧게)
// 나무만큼 큰 버섯 [i, j, 무엇(teal 둥근 청록 · purple 길쭉한 보라 · family 한 무더기)] 과 오솔길에 걸친 돌문. 지도 그림(land-map.js)도 이 자리에 그림
export const MOSS_GIANTS = [[35, -26, 'teal'], [57, -9.5, 'purple'], [50, -37, 'family'], [21, -55, 'purple'], [26, -61, 'teal'], [38, -58, 'family'], [81, -35, 'teal'], [88, -15, 'purple'], [71, -1, 'purple'], [80, -66, 'teal'], [49, -72, 'purple'], [70, -84, 'family'], [103, -47, 'teal'], [97, -29, 'teal'], [84, -52, 'family']];
export const MOSS_GATE = [61, -46];
// 꺾은선을 따라 변으로 이어진 칸들 (곧은 구간은 그대로, 비스듬한 구간은 살짝 굽이침)
function walkTiles(line) {
  const out = []; let prev = null, L = 0;
  for (let n = 1; n < line.length; n++) {
    const [a, b] = line[n - 1], [c, d] = line[n], len = Math.hypot(c - a, d - b), wob = a === c || b === d ? 0 : 0.9;
    for (let k = 0; k <= len * 6; k++) {
      const u = k / (len * 6), w = Math.sin(L * 0.7) * wob * Math.sin(u * Math.PI); L += 1 / 6;
      const i = Math.round(a + (c - a) * u + w), j = Math.round(b + (d - b) * u - w);
      if (prev && prev[0] === i && prev[1] === j) continue;
      if (prev && prev[0] !== i && prev[1] !== j) out.push([prev[0], j]);
      out.push(prev = [i, j]);
    }
  }
  return out;
}
let mossMade = null;
// 땅이 열릴 때 깔리는 바닥: water 개울·연못 · trail 오솔길 (칸 "i,j" 모음) · bridges 다리. 칠한 바닥이라 나중에 고치거나 지울 수 있음
export function mossGround() {
  if (mossMade) return mossMade;
  const key = ([i, j]) => `${i},${j}`, water = new Set(walkTiles(MOSS_RIVER).map(key)), [ci, cj] = [70.5, -28.5];
  for (let i = 60; i < 81; i++) for (let j = -39; j < -18; j++) { // 큰 연못 (가운데에 작은 섬)
    const di = i + 0.5 - ci, dj = j + 0.5 - cj, a = Math.atan2(di + dj, di - dj);
    if (Math.hypot(di, dj) < 6.3 + 0.7 * Math.sin(3 * a + 0.6) + 0.4 * Math.sin(5 * a)) water.add(`${i},${j}`);
    if (Math.hypot(di + 0.3, dj - 1.2) < 1.6) water.delete(`${i},${j}`);
  }
  const trail = new Set(MOSS_TRAILS.flatMap(walkTiles).map(key)), bridge = key(MOSS_BRIDGE);
  for (const k of trail) if (water.has(k)) trail.delete(k);
  for (const set of [water, trail]) for (const k of set) if (!inMossLand(...k.split(',').map(Number))) set.delete(k);
  return (mossMade = { water, trail, bridges: { [bridge]: 'wood:i' } });
}
// 그 자리에서 가장 가까운 오솔길·개울까지의 거리(칸)
const nearLine = (i, j, lines) => { let best = Infinity; for (const line of lines) for (let n = 1; n < line.length; n++) { const [a, b] = line[n - 1], [c, d] = line[n], u = Math.max(0, Math.min(1, ((i - a) * (c - a) + (j - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); best = Math.min(best, Math.hypot(i - a - (c - a) * u, j - b - (d - b) * u)); } return best; };
export const mossTrailDist = (i, j) => nearLine(i, j, MOSS_TRAILS);
// 숲 나무가 없는 자리: 빈터 · 오솔길과 개울 둘레
export const mossOpenAt = (i, j) => inMossLand(i, j) && (MOSS_GLADES.some(([a, b, r]) => Math.hypot(i - a, j - b) < r) || nearLine(i, j, [...MOSS_TRAILS, MOSS_RIVER]) < 2.4);
