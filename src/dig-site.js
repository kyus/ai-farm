// ⛏️ 골라 파기: 발굴지 흙판 한 층. 유물 셋이 다섯 칸짜리 저마다의 모양으로 묻혀 있고, 삽 하나로 흙 한 칸을 팜.
//   모양은 쪽지에 보이는 방향 그대로 묻힘 (돌려 묻지 않음) → 드러난 귀퉁이를 보고 다음 칸을 짐작. 잰 값: 막 파면 40삽 · 대충 짐작하면 22삽 · 꼼꼼히 따지면 18삽
//   한 층에서 digs 번까지만 팜 (등불 기름) → 다 쓰면 층이 닫히고, 못 찾은 유물은 나중 층에 다시 묻힘. 유물 15칸 + 실수 두 번
//   운은 없음: 줄마다 묻힌 칸 수(rows·cols)를 알려 주고, 그 숫자와 모양에 맞는 답이 하나뿐인 판만 냄 (single)
//   깊은 방: DEEP.every 층마다. 팻말 몇 개가 지워져 있고(방이 깊을수록 더, 로그로) 셋을 다 찾으면 보물지도 한 장. 그만큼 보통 때 지도가 나올 확률(mapP)은 낮춤 — 다섯 층에 4.4장쯤으로 전과 같음
//   고물: 보통 층의 셋은 거의 비슷하게 생긴 고물(relic.junk)이고 진짜는 없거나 하나, 가끔 둘이나 셋(REAL_ODDS). 깊은 방은 진짜가 더 잘 나오되 꽝도 있고(DEEP.real), 첫 판은 모두 진짜. 화면엔 첫 조각이 나온 뒤에만 알림
//   맨 첫 판(first)은 횟수 없이 작은 판에 유물 하나만: 쪽지를 대 보고 남은 칸을 짐작하는 법을 여기서 익힘
//   site = { depth, w, h, first?, relics: [{ id, sh: [[x, y] × 5], at: [x, y], hit }], finds: { 칸: 'antique' | 'stone' }, dug: { 칸: 0 빈 흙 | [유물 번호, 몇 번째 조각] | 찾은 것 } }
export const SITE = { w: 7, h: 6, cells: 5, every: 15 * 60, max: 40, digs: 17, antiques: 5, stones: 1, mapP: 0.026, mapSure: 40, start: 12, swap: 2 }; // start: 흙판이 처음 열릴 때 삽 · swap: 옛 방식으로 모아 둔 조각 하나를 바꿔 주는 삽
export const DEEP = { every: 5, hide: (n) => Math.min(9, Math.round(3 + 2 * Math.log2(n))), real: [0.1, 0.4, 0.4, 0.1] }; // n 번째 깊은 방에서 지워진 팻말 수: 3 · 5 · 6 · 7 · 8 … 9 · real: 진짜 유물이 0 · 1 · 2 · 3개일 확률
export const REAL_ODDS = [0.4, 0.45, 0.1, 0.05], JUNK_SELL = 0.2; // 보통 층에 진짜 유물이 0 · 1 · 2 · 3개일 확률 (나머지는 고물) · 또 나온 고물 값 = 골동품의 몇 배
export const realCount = (u, odds = REAL_ODDS) => { let n = 0; while (n < odds.length - 1 && u >= odds[n]) u -= odds[n++]; return n; };
export const deepOf = (site) => (site.first || site.depth % DEEP.every ? 0 : site.depth / DEEP.every); // 몇 번째 깊은 방 (0 = 보통 층)
export const FIRST = { w: 5, h: 4, antiques: 2, stones: 0, shapes: [1, 2, 4], first: true }; // shapes: 알아보기 쉬운 모양만 (SHAPES 번호)
const BASE = ['11111', '111/11', '1/1/111', '01/111/01', '1111/0001', '101/111', '11/01/011', '111/01/01', '11/011', '1111/01'].map((s) => s.split('/').flatMap((row, y) => [...row].flatMap((c, x) => (c === '1' ? [[x, y]] : []))));
const norm = (p) => { const a = Math.min(...p.map((q) => q[0])), b = Math.min(...p.map((q) => q[1])); return p.map(([x, y]) => [x - a, y - b]).sort((m, n) => m[1] - n[1] || m[0] - n[0]); };
export const SHAPES = BASE.filter((p) => p.length === SITE.cells).map((p) => { // 모양마다 돌리고 뒤집은 것들
  const seen = new Map(); let q = p;
  for (let f = 0; f < 2; f++) { for (let k = 0; k < 4; k++) { const n = norm(q); seen.set(JSON.stringify(n), n); q = q.map(([x, y]) => [y, -x]); } q = q.map(([x, y]) => [-x, y]); }
  return [...seen.values()];
});
// 줄마다 묻힌 유물 칸 수
export function lineCounts(site) {
  const rows = Array(site.h || SITE.h).fill(0), cols = Array(site.w || SITE.w).fill(0);
  for (const r of site.relics) for (const [a, b] of r.sh) { cols[r.at[0] + a]++; rows[r.at[1] + b]++; }
  return { rows, cols };
}
// 보이는 줄 숫자와 모양에 맞는 배치가 하나뿐인가 → 숫자가 다 맞으면 그게 답이라 찍을 일이 없음. hide: 가린 줄 (0~h-1 가로줄, 그다음 세로줄)
export function single(site) {
  const { w, h, hide = [] } = site, { rows, cols } = lineCounts(site), P = Array.from({ length: h + w }, (_, k) => (hide.includes(k) ? 0 : 16 ** k)); // 줄 합을 숫자 하나로 (한 줄에 16 미만)
  const want = [...rows, ...cols].reduce((s, n, k) => s + n * P[k], 0);
  const spots = site.relics.map((r) => { const L = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (r.sh.every(([a, b]) => x + a < w && y + b < h)) L.push({ cells: r.sh.map(([a, b]) => cellOf(x + a, y + b, w)), key: r.sh.reduce((s, [a, b]) => s + P[y + b] + P[h + x + a], 0) }); return L; });
  const last = new Map(); for (const p of spots.at(-1)) { if (!last.has(p.key)) last.set(p.key, []); last.get(p.key).push(p); }
  let found = 0; const clash = (used, p) => p.cells.some((c) => used.has(c));
  const lay = (k, used, left) => {
    for (const p of k === spots.length - 1 ? last.get(left) || [] : spots[k]) { if (found > 1) return; if (p.key > left || clash(used, p)) continue; if (k === spots.length - 1) found++; else lay(k + 1, new Set([...used, ...p.cells]), left - p.key); }
  };
  lay(0, new Set(), want); return found === 1;
}
const pickOf = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
export const cellOf = (x, y, w = SITE.w) => y * w + x;
const wide = (site) => site.w || SITE.w, tall = (site) => site.h || SITE.h; // 옛 판에는 크기가 안 적혀 있음
export const siteSize = (site) => wide(site) * tall(site);

export function newSite(ids, rand = Math.random, depth = 1, { w: BW, h: BH, digs, antiques, stones, shapes, first } = SITE) {
  const cellAt = (x, y) => cellOf(x, y, BW);
  for (;;) {
    const kinds = shapes ? [...shapes] : SHAPES.map((_, k) => k), used = new Set(), relics = [];
    for (const id of ids) {
      const sh = pickOf(SHAPES[kinds.splice(Math.min(kinds.length - 1, Math.floor(rand() * kinds.length)), 1)[0]], rand), w = Math.max(...sh.map((c) => c[0])) + 1, h = Math.max(...sh.map((c) => c[1])) + 1; // 한 층에 같은 모양은 없음
      const spots = [];
      for (let y = 0; y + h <= BH; y++) for (let x = 0; x + w <= BW; x++) if (sh.every(([a, b]) => !used.has(cellAt(x + a, y + b)))) spots.push([x, y]);
      if (!spots.length) break;
      const at = pickOf(spots, rand); sh.forEach(([a, b]) => used.add(cellAt(at[0] + a, at[1] + b)));
      relics.push({ id, sh, at, hit: 0 });
    }
    const room = deepOf({ first, depth }), lines = Array.from({ length: BH + BW }, (_, k) => k), hide = room ? Array.from({ length: DEEP.hide(room) }, () => lines.splice(Math.min(lines.length - 1, Math.floor(rand() * lines.length)), 1)[0]) : [];
    if (relics.length < ids.length || !single({ w: BW, h: BH, relics, hide })) continue; // 자리가 안 나거나 답이 둘 이상이면 처음부터
    const free = Array.from({ length: BW * BH }, (_, c) => c).filter((c) => !used.has(c)), finds = {};
    for (let k = 0; k < antiques + stones; k++) finds[free.splice(Math.min(free.length - 1, Math.floor(rand() * free.length)), 1)[0]] = k < antiques ? 'antique' : 'stone';
    return { depth, w: BW, h: BH, ...(first ? { first } : { digs }), ...(room ? { hide } : {}), relics, finds, dug: {} };
  }
}
export const siteClear = (site) => site.relics.every((r) => r.hit >= SITE.cells);
const capOf = (site) => (site.first ? null : site.digs || 20); // digs 가 안 적힌 옛 판은 스무 번
export const siteLeft = (site) => (site.first ? null : Math.max(0, capOf(site) - Object.keys(site.dug).length)); // 이 층에서 더 팔 수 있는 횟수 (첫 판은 끝없음)
export const siteOver = (site) => siteLeft(site) === 0;
export const SKIP = 3; // 남은 쪽지가 모두 고물로 밝혀졌으면 다 안 파고 삽 세 자루로 내려갈 수 있음. 깊은 방은 고물까지 다 찾아야 지도가 나오므로 해당 없음 (모르고 지도를 두고 가지 않게)
export const siteSkip = (site) => !deepOf(site) && !siteClear(site) && !siteOver(site) && site.relics.every((r) => r.hit >= SITE.cells || r.junk && r.hit > 0);
// 한 칸 파기 → { relic: 유물 번호 | null, k: 몇 번째 조각, whole: 다 드러남, find }
export function digAt(site, cell) {
  const i = site.relics.findIndex((r) => r.sh.some(([a, b]) => cellOf(r.at[0] + a, r.at[1] + b, wide(site)) === cell));
  if (i >= 0) { const r = site.relics[i]; site.dug[cell] = [i, r.hit++]; return { relic: i, k: r.hit, whole: r.hit >= SITE.cells, find: null }; }
  const find = site.finds[cell] || null; site.dug[cell] = find || 0; delete site.finds[cell];
  return { relic: null, k: 0, whole: false, find };
}
const shown = (site) => { const { rows, cols } = lineCounts(site), open = !site.hide || siteClear(site) || siteOver(site), veil = (n, k) => (open || !site.hide.includes(k) ? n : null); return { rows: rows.map(veil), cols: cols.map((n, i) => veil(n, rows.length + i)) }; }; // 지워진 팻말은 null (다 찾거나 등불이 꺼지면 드러남)
// 화면에 보낼 것: 줄 숫자와 모양뿐, 아직 못 찾은 자리는 절대 보내지 않음. 덤 자리(glint)는 유물을 다 찾은 뒤에만. 층이 닫힌 뒤에만 놓친 자리를 보여 줌
export const siteView = (site) => ({ w: wide(site), h: tall(site), depth: site.depth, first: !!site.first, dug: { ...site.dug }, left: Object.keys(site.finds).length, clear: siteClear(site), digs: siteLeft(site), cap: capOf(site), over: siteOver(site), skip: siteSkip(site) ? SKIP : 0, ...shown(site), deep: deepOf(site), every: DEEP.every, won: !!site.won, glint: siteClear(site) ? Object.keys(site.finds).map(Number) : [], relics: site.relics.map((r) => ({ id: r.id, sh: r.sh, hit: r.hit, ...(r.junk && r.hit ? { junk: true } : {}), ...(siteOver(site) && r.hit < SITE.cells ? { at: r.at } : {}) })) });
