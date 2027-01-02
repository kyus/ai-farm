// 🔄 네 방향으로 돌아가는 장식: 앞뒤가 비슷해 좌우로 바꿔도 티가 안 나서, 90도씩 돌린 그림을 따로 씀
//   그림: 0 그대로 · 1 `<id>-turn` · 2 `<id>-back` · 3 `<id>-turn` 을 좌우로 바꿔서 (scene.js 의 artOf)
//   저장: flip 에 back 을 더해 적음. 0 (없음) · 1 flip · 2 flip + back · 3 back — flip 만 있던 예전 농장의 뒤집은 탁자는 1
export const FOUR_WAY = new Set(['parasol-table', 'cafe-table']);
export const turnOf = (d) => (d.back ? (d.flip ? 2 : 3) : d.flip ? 1 : 0);
export const nextTurn = (d) => { const n = (turnOf(d) + 1) % 4; return { flip: n === 1 || n === 2, back: n >= 2 }; };
