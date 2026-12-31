// ✨ 별 잇기 규칙 (서버 src/unicorn.js 와 화면 new-stars.js 가 함께 씀): 별에 적힌 숫자만큼 잇기 · 진짜 선끼리는 엇갈리지 않음
const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), s = Math.sign;
export const same = (a, b) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
// 두 선이 엇갈리나 (끝이 닿는 것은 괜찮음)
export function crossed(P, [a, b], [c, d]) {
  if (a === c || a === d || b === c || b === d) return false;
  return s(cr(P[a], P[b], P[c])) !== s(cr(P[a], P[b], P[d])) && s(cr(P[c], P[d], P[a])) !== s(cr(P[c], P[d], P[b]));
}
export function degrees(n, lines) { const d = Array(n).fill(0); for (const [a, b] of lines) { d[a]++; d[b]++; } return d; }
export const linked = (ways, on, v) => on.filter((i) => ways[i].includes(v)).length;
// 이을 수 없는 까닭: { by: 엇갈리는 금빛 선 } · { full: 숫자를 다 채운 별 } · 이을 수 있으면 null
export function blocked({ pts, deg, ways }, on, w) {
  const by = on.find((i) => i !== w && crossed(pts, ways[i], ways[w])); if (by != null) return { by };
  const full = ways[w].find((v) => linked(ways, on, v) >= deg[v]); return full == null ? null : { full };
}
