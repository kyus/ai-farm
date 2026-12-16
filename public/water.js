// 연못과 물길 (서버 game.js 와 화면 scene.js 가 함께 씀)
// 물길: 꾸미기 '길 도구'의 🌊 물길 붓으로 칠하는 물 칸. 연못에서 끊기지 않고 이어진 칸만 💧 수집 보너스를 줌
export const POND = { i: 22.2, j: 20.5, ri: 2.6, rj: 2.1 };
// 🏞️ 개척지 '호숫가'(frontier.js)의 두 번째 호수 — 공사가 끝나 열린 뒤에만 물로 침 (setLakeOpen). 열리면 저수지와 똑같이 다룸
// (얼음·낚시터·이어진 물길 보너스·모래 둘레·다리)
export const LAKE = { i: -17, j: 41, ri: 5.1, rj: 4.3 };
export const LAKE_CLEAR = 4; // 호수 둘레 빈터 (lakeDist 가 이 미만이면 숲 없음)
let lakeOpen = false;
export const setLakeOpen = (on) => { lakeOpen = !!on; };
export const isLakeOpen = () => lakeOpen;
const dist = (p, i, j) => ((i + 0.5 - p.i) / p.ri) ** 2 + ((j + 0.5 - p.j) / p.rj) ** 2;
export const lakeDist = (i, j) => dist(LAKE, i, j);
// 연못(열린 호수 포함) 중심에서의 거리 (1 미만 = 물, 1.9 미만 = 모래 둘레)
export const pondDist = (i, j) => { const a = dist(POND, i, j); if (!lakeOpen) return a; const b = dist(LAKE, i, j); return b < a ? b : a; };
export const isPond = (i, j) => pondDist(i, j) < 1;
export const WATER_TILE_BONUS = 0.05; // 이어진 물길 한 칸마다 💧 수집 +5%
export const RESERVOIR_TILES = 4;     // 예전 저수지 1단계(+20%) = 물길 4칸

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// 연못에 이어진 물길 칸 ('i,j' 집합). ground: 저장의 바닥 칠하기 ('i,j' → 'path' | 'stone' | 'leaves' | 'water')
export function waterReach(ground) {
  const seen = new Set(), q = [];
  for (const [k, v] of Object.entries(ground || {})) {
    if (v !== 'water') continue;
    const [i, j] = k.split(',').map(Number);
    if (N4.some(([a, b]) => isPond(i + a, j + b))) { seen.add(k); q.push([i, j]); }
  }
  for (let h = 0; h < q.length; h++) {
    const [i, j] = q[h];
    for (const [a, b] of N4) {
      const k = `${i + a},${j + b}`;
      if (!seen.has(k) && ground[k] === 'water') { seen.add(k); q.push([i + a, j + b]); }
    }
  }
  return seen;
}
