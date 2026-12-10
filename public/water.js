// 연못과 물길 (서버 game.js 와 화면 scene.js 가 함께 씀)
// 물길: 꾸미기 '길 도구'의 🌊 물길 붓으로 칠하는 물 칸. 연못에서 끊기지 않고 이어진 칸만 💧 수집 보너스를 줌
export const POND = { i: 22.2, j: 20.5, ri: 2.6, rj: 2.1 };
// 연못 중심에서의 거리 (1 미만 = 물, 1.9 미만 = 모래 둘레)
export const pondDist = (i, j) => ((i + 0.5 - POND.i) / POND.ri) ** 2 + ((j + 0.5 - POND.j) / POND.rj) ** 2;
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
