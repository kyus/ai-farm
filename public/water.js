// 물 (서버 game.js 와 화면 scene.js 가 함께 씀)
// 물길: 꾸미기 '길 도구'의 🌊 물길 붓으로 칠하는 물 칸 (저장의 ground 'water'). 농장의 물은 모두 이것 —
// 처음 농장에 있던 저수지도 0.14.0(저장 v41)부터 같은 물길 칸이라 옮기고(지웠다 다시 칠하기) 지울 수 있음
// 처음 농장의 물 자리 (예전 지도에 고정돼 있던 저수지 타원). 새 농장·예전 저장을 올릴 때 이 칸들을 물길로 깔아 줌
const START_POND = { i: 22.2, j: 20.5, ri: 2.6, rj: 2.1 };
const dist = (p, i, j) => ((i + 0.5 - p.i) / p.ri) ** 2 + ((j + 0.5 - p.j) / p.rj) ** 2;
export const START_WATER = (() => {
  const out = [];
  for (let i = Math.floor(START_POND.i - START_POND.ri - 1); i <= START_POND.i + START_POND.ri + 1; i++)
    for (let j = Math.floor(START_POND.j - START_POND.rj - 1); j <= START_POND.j + START_POND.rj + 1; j++) if (dist(START_POND, i, j) < 1) out.push(`${i},${j}`);
  return out;
})();
// 예전 저수지 자리 중심에서의 거리 — 화면의 처음 숲(plantForest)이 같은 난수 순서로 나무를 심도록 그 둘레를 비워 두는 데만 씀
export const startPondDist = (i, j) => dist(START_POND, i, j);
// 처음 물 칸은 💧 보너스·물길 값에 넣지 않음 (예전 저수지는 보너스가 없었음) — 이보다 많이 가진 칸부터 셈
export const START_WATER_N = START_WATER.length;
// 🏞️ 개척지 '호숫가'(frontier.js)의 호수 — 지도에 고정된 하나뿐인 물. 공사가 끝나 열린 뒤에만 물로 침 (setLakeOpen)
// (얼음·낚시터·모래 둘레·다리 · 물길과 달리 칠하거나 지울 수 없음)
export const LAKE = { i: -17, j: 41, ri: 5.1, rj: 4.3 };
export const LAKE_CLEAR = 4; // 호수 둘레 빈터 (lakeDist 가 이 미만이면 숲 없음)
let lakeOpen = false;
export const setLakeOpen = (on) => { lakeOpen = !!on; };
export const isLakeOpen = () => lakeOpen;
export const lakeDist = (i, j) => dist(LAKE, i, j);
// 열린 호수 중심에서의 거리 (1 미만 = 물, 1.9 미만 = 모래 둘레). 닫혀 있으면 Infinity
export const shoreDist = (i, j) => (lakeOpen ? dist(LAKE, i, j) : Infinity);
export const isLake = (i, j) => shoreDist(i, j) < 1;
export const WATER_TILE_BONUS = 0.05; // 처음 물 칸보다 많이 가진 물길 한 칸마다 💧 수집 +5%
export const RESERVOIR_TILES = 4;     // 예전 저수지 1단계(+20%) = 물길 4칸

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// 물길 칸 수. ground: 저장의 바닥 칠하기 ('i,j' → 'path' | 'stone' | 'leaves' | 'water')
export const waterCount = (ground) => Object.values(ground || {}).filter((v) => v === 'water').length;
// 🏖️ 넓은 물 둘레의 모래 칸 ('i,j' 집합): 2×2 로 뭉친 물길 칸에 (대각선 포함) 맞닿은 물 아닌 칸. 한 칸 폭 물줄기 옆은 풀밭 그대로.
// 그림만 바뀜 (놓기·칠하기 규칙은 그대로) — 칠한 흙길·돌바닥·낙엽과 밭은 모래보다 먼저 보임 (화면 tileType)
export function shoreTiles(ground) {
  const wet = (i, j) => ground?.[`${i},${j}`] === 'water', out = new Set();
  for (const [k, v] of Object.entries(ground || {})) {
    if (v !== 'water') continue;
    const [i, j] = k.split(',').map(Number);
    if (!(wet(i + 1, j) && wet(i, j + 1) && wet(i + 1, j + 1))) continue; // (i, j) 가 왼쪽 위인 2×2 물
    for (let a = i - 1; a <= i + 2; a++) for (let c = j - 1; c <= j + 2; c++) if (!wet(a, c)) out.add(`${a},${c}`);
  }
  return out;
}
// 가장 큰 물 덩어리 (네 방향으로 이어진 물길 칸 [i, j] 목록) — 물 반짝임·비 오는 날 💧 표시·연못가 쉼터 자리. 물이 없으면 []
export function largestWater(ground) {
  const seen = new Set();
  let best = [];
  for (const [k, v] of Object.entries(ground || {})) {
    if (v !== 'water' || seen.has(k)) continue;
    seen.add(k);
    const q = [k.split(',').map(Number)];
    for (let h = 0; h < q.length; h++) {
      const [i, j] = q[h];
      for (const [a, b] of N4) {
        const n = `${i + a},${j + b}`;
        if (!seen.has(n) && ground[n] === 'water') { seen.add(n); q.push([i + a, j + b]); }
      }
    }
    if (q.length > best.length) best = q;
  }
  return best;
}
// 🌊 물레방아 (2×2): 바퀴가 달린 벽 앞의 두 칸 — 앞 오른쪽 벽(i 쪽), 뒤집으면 앞 왼쪽 벽(j 쪽)
export const wheelFront = (d) => (d.flip ? [[d.i, d.j + 2], [d.i + 1, d.j + 2]] : [[d.i + 2, d.j], [d.i + 2, d.j + 1]]);
// 물레방아에서 이어진 물길: 바퀴 앞 두 칸이 모두 물길이어야 바퀴가 돌고, 거기서부터 네 방향으로 이어진 물길 칸 (호수는 셈에서 뺌 — 칠한 물길만).
// 이 물길이 밭 구획(4×4) 울타리 바로 바깥 칸(모서리 대각선은 빼고)에 닿으면 그 밭에 물이 닿은 것.
// → { on: 바퀴 앞이 물인가, fields: 물이 닿은 밭 번호, dist: 'i,j' → 바퀴 앞에서 몇 칸 (화면의 물결 흐름) }
export function wheelReach(ground, wheel, fields, fn = 4) {
  const dist = new Map(), q = [];
  if (!wheel) return { on: false, fields: [], dist };
  const front = wheelFront(wheel);
  if (!front.every(([i, j]) => ground?.[`${i},${j}`] === 'water')) return { on: false, fields: [], dist };
  for (const [i, j] of front) { dist.set(`${i},${j}`, 0); q.push([i, j]); }
  for (let h = 0; h < q.length; h++) {
    const [i, j] = q[h], d = dist.get(`${i},${j}`);
    for (const [a, b] of N4) {
      const n = `${i + a},${j + b}`;
      if (!dist.has(n) && ground[n] === 'water') { dist.set(n, d + 1); q.push([i + a, j + b]); }
    }
  }
  const touch = (f) => {
    for (let c = 0; c < fn; c++) for (const k of [`${f.i - 1},${f.j + c}`, `${f.i + fn},${f.j + c}`, `${f.i + c},${f.j - 1}`, `${f.i + c},${f.j + fn}`]) if (dist.has(k)) return true;
    return false;
  };
  return { on: q.length > 0, fields: (fields || []).flatMap((f, k) => (q.length && touch(f) ? [k] : [])), dist };
}
