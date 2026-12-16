// 🗺️ 개척지 — 맵 가장자리 너머의 땅. 후반(Lv.23~)에 코인을 내고 몇 시간 공사하면 그쪽으로 맵이 넓어짐.
// 서버(src/game.js: 공사·효과)와 화면(scene.js: 맵 경계·숲·팻말)이 같이 씀.
// dir: 넓어지는 쪽 (화면 기준 west 왼쪽 · north 위) · grow: 넓어지는 화면 px (west/east 는 가로, north/south 는 세로)
// sign: 🚧 개척 팻말 칸 (FRONTIER_HINT_LV 부터 잠긴 구역에도 흐린 🔒 팻말 — 그 전엔 안개만) — 처음 맵 경계 바로 바깥(그 구역 첫 칸)이라 처음 맵 칸을 차지하지 않음. 잠긴 땅은 안개 아래 희미하게 보임 · perk: 열면 생기는 것 (한국어 원문, 화면이 번역)
export const FRONTIER = [
  { id: 'lake', name: '폭포 호숫가', emoji: '🏞️', dir: 'west', grow: 512, level: 23, cost: 30_000_000, hours: 3, sign: { i: -9, j: 34 },
    perk: '바위 능선에서 폭포가 떨어지는 두 번째 호수가 생겨요 · ⛰️ 능선 위 언덕에도 장식·선로를 놓을 수 있어요 · 💧 물 수집 +5% (호수에 이어 칠한 물길도 보너스) · 🎣 호수 위 얼음 낚시터에선 귀한 물고기가 두 배로 잘 낚여요' },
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
