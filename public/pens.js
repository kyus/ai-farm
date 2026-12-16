// 🐄🐔 목장·닭장 자리 판정 — 서버(src/game.js)와 화면(scene.js 옮기기 미리보기)이 함께 씀
// 네 변 중 PEN_STRESS_SIDES(3)변 이상이 다른 목장·닭장에 바싹 붙으면 😣 답답 (그 건물 생산 ×PEN_STRESS),
// 아니면서 둘레 칸의 절반 이상이 꾸민 칸(목장·닭장·공방이 아닌 장식 · 길·연못 같은 땅 칠 · 울타리)이면 🌿 넉넉 (×PEN_CALM)
export const PEN_KINDS = ['cow-pen', 'chicken-coop'];
export const PEN_STRESS = 0.8, PEN_CALM = 1.15, PEN_CALM_SHARE = 0.5, PEN_STRESS_SIDES = 3;
// 둘레에 있어도 꾸민 칸으로 치지 않는 것: 목장·닭장과 공방 (game.js WORKSHOPS 와 같아야 함 — test/crowd.test.mjs 가 확인)
export const PEN_PLAIN = [...PEN_KINDS, 'jam-workshop', 'cheese-workshop', 'bakery'];
export const penMoodMult = (mood) => (mood === 'stress' ? PEN_STRESS : mood === 'calm' ? PEN_CALM : 1);

// decor: [{ uid, id, i, j }] · foot(id) → 발자국 한 변 칸 수 · ground: { 'i,j': 칠 } · fences: { 'i,j,L|R': 종류 }
// → Map(목장·닭장 uid → 'stress' | 'calm' | null)
export function penMoods(decor, opts) {
  const at = occupancy(decor, opts.foot), out = new Map();
  for (const d of decor) {
    if (!PEN_KINDS.includes(d.id)) continue;
    const { sides, tiles } = ringOf(d, at, opts);
    out.set(d.uid, sides.filter((t) => t.some((x) => x.kind === 'pen')).length >= PEN_STRESS_SIDES ? 'stress' : tiles.filter((x) => x.kind === 'nice').length >= tiles.length * PEN_CALM_SHARE ? 'calm' : null);
  }
  return out;
}
// 한 목장·닭장(d)의 둘레 칸과 그 칸이 무엇인지 (꾸미기에서 들고 있을 때 미리보기): [{ i, j, kind: 'pen' | 'nice' | 'plain' }]
export function penRing(decor, d, opts) {
  return ringOf(d, occupancy(decor, opts.foot), opts).tiles;
}
function occupancy(decor, foot) {
  const at = new Map();
  for (const d of decor) {
    const m = foot(d.id);
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) at.set(`${d.i + a},${d.j + b}`, d);
  }
  return at;
}
const PLAIN = new Set(PEN_PLAIN);
// pen: 다른 목장·닭장 · nice: 꾸민 칸(장식·땅 칠·울타리) · plain: 빈 칸·공방
function ringOf(d, at, { foot, ground = {}, fences = {} }) {
  const n = foot(d.id), k = [...Array(n).keys()];
  const kind = ([i, j]) => {
    const o = at.get(`${i},${j}`);
    if (o) return o.uid !== d.uid && PEN_KINDS.includes(o.id) ? 'pen' : PLAIN.has(o.id) ? 'plain' : 'nice';
    return ground?.[`${i},${j}`] || fences?.[`${i},${j},L`] || fences?.[`${i},${j},R`] ? 'nice' : 'plain';
  };
  const sides = [k.map((x) => [d.i - 1, d.j + x]), k.map((x) => [d.i + n, d.j + x]), k.map((x) => [d.i + x, d.j - 1]), k.map((x) => [d.i + x, d.j + n])]
    .map((side) => side.map(([i, j]) => ({ i, j, kind: kind([i, j]) })));
  return { sides, tiles: sides.flat() };
}

// 🪄 답답함 한 번에 풀기: 답답한 곳 둘레의 목장·닭장을 가까운 빈자리로 옮겨 간격을 띄움 (둘 곳이 없으면 보관함에).
// 하나씩: 빼면 답답한 곳이 가장 많이 줄어드는 건물부터(같으면 증축 레벨 낮은 것, 나중에 놓은 것) PEN_SPREAD_TRY 개를 차례로 보며,
// PEN_SPREAD_R 칸 안에서 '그 자리에선 답답하지 않고 전체 답답한 수가 줄어드는' 자리 중 가장 좋은 곳(덜 답답 > 가까움 > 🌿 넉넉)으로.
// 어느 것도 옮길 데가 없으면 첫 후보를 보관함에. canPlace(d, i, j, list): list 배치에서 d 를 (i, j) 에 놓을 수 있나 (화면은 꾸미기 규칙 그대로)
// → { moves: [{ uid, i, j }], store: [uid] } (원래 자리로 돌아온 건 빠짐). 입력 decor 는 바꾸지 않음
export const PEN_SPREAD_R = 10, PEN_SPREAD_TRY = 8;
export function penSpreadPlan(decor, { foot, ground, fences, canPlace, maxR = PEN_SPREAD_R }) {
  const opts = { foot, ground, fences };
  const count = (moods) => { let n = 0; for (const v of moods.values()) if (v === 'stress') n++; return n; };
  const stressed = (l) => count(penMoods(l, opts));
  const touch = (a, b) => { const na = foot(a.id), nb = foot(b.id); return a.i <= b.i + nb && b.i <= a.i + na && a.j <= b.j + nb && b.j <= a.j + na; };
  let list = decor.map((d) => ({ ...d }));
  const moves = new Map(), store = [];
  let now = stressed(list), guard = 0;
  const bestSpot = (d) => {
    let best = null;
    for (let r = 1; r <= maxR && !(best && r > best.r + 1); r++) {
      for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; // 한 겹씩 바깥으로
        const i = d.i + di, j = d.j + dj;
        if (!canPlace(d, i, j, list)) continue;
        const moods = penMoods(list.map((x) => (x === d ? { ...x, i, j } : x)), opts);
        if (moods.get(d.uid) === 'stress') continue;
        const n = count(moods);
        if (n >= now) continue;
        const score = n * 10 + r - (moods.get(d.uid) === 'calm' ? 3 : 0);
        if (!best || score < best.score) best = { i, j, r, n, score };
      }
    }
    return best;
  };
  while (now > 0 && guard++ < 500) {
    const moods = penMoods(list, opts), hot = list.filter((d) => moods.get(d.uid) === 'stress');
    const cand = list.filter((d) => PEN_KINDS.includes(d.id) && hot.some((h) => touch(h, d)))
      .map((d) => ({ d, n: stressed(list.filter((x) => x !== d)) }))
      .sort((a, b) => a.n - b.n || (a.d.lv || 0) - (b.d.lv || 0) || b.d.uid - a.d.uid);
    if (!cand.length) break;
    let moved = false;
    for (const { d } of cand.slice(0, PEN_SPREAD_TRY)) {
      const spot = bestSpot(d);
      if (!spot) continue;
      d.i = spot.i; d.j = spot.j;
      moves.set(d.uid, { uid: d.uid, i: spot.i, j: spot.j });
      now = spot.n; moved = true;
      break;
    }
    if (moved) continue;
    const d = cand[0].d; // 옮길 데가 없으면 보관함에
    list = list.filter((x) => x !== d);
    moves.delete(d.uid); store.push(d.uid);
    now = stressed(list);
  }
  const was = new Map(decor.map((d) => [d.uid, d]));
  return { moves: [...moves.values()].filter((m) => was.get(m.uid).i !== m.i || was.get(m.uid).j !== m.j), store };
}
