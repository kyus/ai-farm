// 🧰 농기구 줄: 씨앗처럼 하나 들고 밭을 누르면 그 밭(4×4)을 통째로 돌봄 (우클릭 메뉴를 몰라도 되게).
// 여기선 무엇을 할 수 있는지만 셈 — 그리기·누르기는 app.js, 밭 위 표시는 scene.js drawPlantFields
import { t } from './i18n.js';

// all: '모든 밭' 단추가 있는 것 (갈아엎기는 버리는 일이라 밭마다만) · note: 들었을 때 띠에 한마디 · pop: 쓴 밭 칸마다 톡 튀어나오는 그림
// ask: 들었을 때 띠에 크게 (밭 하나를 누르는 게 기본임을 알게)
// one: 한 칸만도 돌볼 수 있는 것 — 띠에서 '한 칸' 을 골랐을 때 크게 적는 말
// sw: 밭에 꽂아 두는 푯말 — 누르면 꽂혀 계속 서 있고, 또 누르면 뽑힘 (한 번 쓰고 끝나는 농기구와 나눠 놓음)
export const TOOLS = [
  { id: 'fert', ask: '비료를 줄 밭을 눌러요', one: '비료를 줄 칸을 눌러요', name: '비료', img: '/assets/sprites/tool-fert.svg', pop: '/assets/sprites/icon-fert.svg', all: true, note: () => t('자라는 작물을 앞당겨요') },
  { id: 'spr', ask: '스프링클러를 올릴 밭을 눌러요', name: '스프링클러', img: '/assets/props/sprinkler.webp', pop: '/assets/sprites/icon-water.svg', all: true, note: (s) => t(s.sprinklers.some((x) => x.yieldOn) ? '누를 때마다 더 빨리 자라고 더 많이 거둬요' : '누를 때마다 더 빨리 자라요') },
  { id: 'rush', ask: '몰아 키울 밭을 눌러요', name: '풀가동', img: '/assets/sprites/tool-rush.svg', pop: '/assets/sprites/tool-rush.svg', all: true, note: (s, h) => `${t('{m}분 ×{x}', { m: s.rush.min, x: s.rush.mult })} · 💧${h.fmt(s.rush.cost.water)} ☀️${h.fmt(s.rush.cost.sun)}` },
  { id: 'replow', ask: '갈아엎을 밭을 눌러요', one: '갈아엎을 칸을 눌러요', name: '갈아엎기', img: '/assets/sprites/tool-replow.svg', pop: '/assets/sprites/tool-replow.svg', all: false, note: () => t('자라던 걸 버리고 새로 심어요') },
  { id: 'premium', sw: true, name: '특등급 재배', img: '/assets/sprites/tool-premium.svg', pop: '/assets/sprites/tool-premium.svg', all: true, note: () => t('꽂아 두면 특등급으로 키워요 · 또 누르면 뽑기') },
  { id: 'feed', sw: true, name: '물비료', img: '/assets/props/sprinkler-tank.webp', pop: '/assets/sprites/icon-fert.svg', all: true, note: () => t('꽂아 두면 심을 때마다 비료 한 번 · 또 누르면 뽑기') },
  { id: 'auto', sw: true, one: '알아서 심을 칸을 눌러요', name: '알아서 심기', img: '/assets/sprites/tool-auto.svg', pop: '/assets/sprites/tool-auto.svg', all: true, note: () => t('꽂아 두면 주문에 모자란 작물부터, 없으면 벌이 좋은 걸 심어요 · 또 누르면 뽑기') },
  { id: 'hold', sw: true, one: '비워 둘 칸을 눌러요', name: '파종 멈춤', img: '/assets/sprites/tool-hold.svg', pop: '/assets/sprites/tool-hold.svg', all: true, note: () => t('꽂아 두면 거둔 자리를 비워 둬요 · 또 누르면 뽑기') },
];
export const TOOL = Object.fromEntries(TOOLS.map((o) => [o.id, o]));

// 🚿 스프링클러를 한 레벨 올리면 달라지는 능력을 한 줄씩 (레벨 숫자 대신 이걸 보여 줌). 밭이 여럿이고 서로 다르면 낮은 곳~높은 곳
// to: 올린 뒤의 레벨 (없으면 지금보다 한 레벨 위) — 올리고 난 뒤 농부가 말할 때는 서버가 준 레벨
export function sprGain(xs, feedLv, to = (x) => x.lv + 1) {
  const at = (x, lv, a, b) => x[a] + (lv - x.lv) * (x[b] - x[a]), num = (v, k) => String(Math.round(v * k) / k);
  const span = (d, a, b, f) => { const v = xs.map((x) => at(x, to(x) + d, a, b)), lo = f(Math.min(...v)), hi = f(Math.max(...v)); return lo === hi ? lo : `${lo}~${hi}`; };
  const line = (key, a, b, f) => t(key, { a: span(-1, a, b, f), b: span(0, a, b, f) }), out = [line('성장 ×{a} → ×{b}', 'grow', 'next', (v) => num(v, 100))];
  if (xs.some((x) => x.yieldOn)) out.push(line('수확 덤 +{a}% → +{b}%', 'yield', 'yieldNext', (v) => num(v * 100, 1)));
  if (xs.some((x) => to(x) === feedLv)) out.push(t('물비료를 쓸 수 있어요'));
  return out;
}
const rich = (s) => Math.max(s.res?.sun || 0, s.res?.water || 0);
// 아직 못 쓰는 농기구: { tag: 칸에 적는 조건, why: 눌렀을 때 한마디 } · 쓸 수 있으면 null
export function toolLock(id, s, h) {
  if (id === 'auto' && s.level < s.autoPickLevel) return { tag: `Lv.${s.autoPickLevel}`, why: t('농장 레벨 {n}부터 쓸 수 있어요', { n: s.autoPickLevel }) };
  if (id === 'feed' && !s.sprinklers.some((x) => x.lv >= s.feedLv)) return { tag: `🚿 Lv.${s.feedLv}`, why: t('🚿 스프링클러 Lv.{n}부터 물비료를 켤 수 있어요', { n: s.feedLv }) };
  if (id === 'premium' && rich(s) < s.premium.min && !s.premium.fields.some(Boolean)) return { tag: `☀️💧 ${h.fmt(s.premium.min)}`, why: t('✨ 햇빛이나 물이 {n}개 넘게 쌓이면 특등급을 키울 수 있어요', { n: s.premium.min.toLocaleString('en-US') }) };
  return null;
}
export const fieldPlots = (s, k) => s.plots.map((_, i) => i).filter((i) => Math.floor(i / 16) === k);

// 이 농기구로 본 밭 하나: on 켜져 있음 · no 지금은 못 씀 · rest 켜졌지만 쉬는 까닭 · tag 늘 보이는 말 · tip 마우스를 올렸을 때 (누르면 무엇이 되는지)
export function toolMark(id, k, s, h) {
  const plots = fieldPlots(s, k).map((i) => s.plots[i]), sw = (on, no = false, tag = '', rest = '') => ({ on, no, rest: on ? rest : '', tag: on ? rest : tag, tip: no ? tag : on ? (rest ? `${rest} · ` : '') + t('누르면 뽑기') : t('누르면 꽂기') }); // rest: 켜 두었지만 조건이 안 돼 쉬는 까닭
  if (id === 'fert') {
    const xs = plots.map((p) => [p, h.cropOf(p.crop)]).filter(([p, c]) => c && !c.golden && p.progress < c.grow).map(([p, c]) => h.fertNeed(p, c)), have = s.res.fert || 0;
    if (!xs.length) return { on: false, no: true, tag: '', tip: t('자라는 작물이 없어요') };
    const need = xs.reduce((a, x) => a + x, 0);
    return { on: false, no: have < Math.min(...xs), need, tag: '', tip: `${t('{n}칸', { n: xs.length })} · 🧪${h.fmt(need)}` };
  }
  if (id === 'spr') {
    const x = s.sprinklers[k];
    return { on: false, no: s.coins < x.cost, tag: `Lv.${x.lv}`, tip: [...sprGain([x], s.feedLv), `${h.fmt(x.cost)}🪙`].join('\n') };
  }
  if (id === 'rush') {
    const until = s.rush.until[k] || 0, rest = until + s.rush.rest, C = s.rush.cost;
    if (until > h.now) { const m = t('{m} 남음', { m: h.mins(until - h.now) }); return { on: true, no: true, tag: m, tip: m }; }
    if (rest > h.now) { const m = t('{m} 뒤에 다시', { m: h.mins(rest - h.now) }); return { on: false, no: true, tag: m, tip: m }; }
    return { on: false, no: (s.res.water || 0) < C.water || (s.res.sun || 0) < C.sun, tag: '', tip: `💧${h.fmt(C.water)} ☀️${h.fmt(C.sun)}` };
  }
  if (id === 'premium') { const on = !!s.premium.fields[k], low = rich(s) < s.premium.min; return sw(on, !on && low, !on && low ? `☀️💧 ${h.fmt(s.premium.min)}` : '', low ? t('쉬는 중 · {x} 넘으면', { x: `☀️💧${h.fmt(s.premium.min)}` }) : ''); }
  if (id === 'feed') { const x = s.sprinklers[k], no = !x.feed && x.lv < s.feedLv; return sw(!!x.feed, no, no ? `🔒 🚿 Lv.${s.feedLv}` : '', (s.res.fert || 0) < s.feedKeep + 1 ? t('쉬는 중 · {x} 넘으면', { x: `🧪${h.fmt(s.feedKeep)}` }) : ''); }
  if (id === 'auto') return sw(plots.length > 0 && plots.every((p) => p.auto), false, '', plots.every((p) => p.hold) ? t('쉬는 중 · 파종 멈춤') : '');
  if (id === 'hold') return sw(plots.length > 0 && plots.every((p) => p.hold));
  // ⛏️ 정해 둔 작물과 다른 게 자라는 칸
  const autoOn = s.level >= s.autoPickLevel, todo = plots.map((p) => [p, h.cropOf(p.crop), h.cropOf(p.pin || (p.auto && autoOn ? null : p.last))]).filter(([p, c, w]) => c && w && w.id !== c.id && p.progress < c.grow);
  if (!todo.length) return { on: false, no: true, tag: '', tip: t('바꿀 작물이 없어요') };
  const to = [...new Set(todo.map(([, , w]) => w.emoji))].join('');
  return { on: false, no: false, tag: `→ ${to}`, tip: t('{n}칸 갈아엎고 {e}', { n: todo.length, e: to }) };
}
// '한 칸' 을 골랐을 때 이 농기구로 본 칸 하나: on 켜져 있음 · no 지금은 못 씀 · tip 누르면 될 일 · to 새로 심을 작물(⛏️)
export function cellMark(id, n, s, h) {
  const p = s.plots[n], c = p && h.cropOf(p.crop), sw = (on) => ({ on, no: false, tip: on ? t('누르면 끄기') : t('누르면 켜기') });
  if (!p) return { on: false, no: true, tip: t('잠긴 밭') };
  if (id === 'auto') return sw(!!p.auto);
  if (id === 'hold') return sw(!!p.hold);
  if (id === 'fert') {
    if (!c || p.progress >= c.grow) return { on: false, no: true, tip: t('자라는 작물이 없어요') };
    if (c.golden) return { on: false, no: true, tip: t('🧪 비료가 안 들어요') };
    const need = h.fertNeed(p, c), no = (s.res.fert || 0) < need;
    return { on: false, no, tip: `🧪${h.fmt(need)}` };
  }
  const want = h.cropOf(p.pin || (p.auto && s.level >= s.autoPickLevel ? null : p.last));
  if (!c || !want || want.id === c.id || p.progress >= c.grow) return { on: false, no: true, tip: t('바꿀 작물이 없어요') };
  return { on: false, no: false, tip: `→ ${want.emoji}`, to: want.id };
}
// 🧪 물비료가 남겨 둘 비료: 띠의 － ＋ 로 한 눈금씩
const KEEP = [0, 10, 50, 100, 300, 500, 1000, 3000, 5000, 10_000, 30_000, 50_000, 100_000, 300_000, 500_000, 1_000_000];
export const keepStep = (now, dir) => (dir > 0 ? KEEP.find((v) => v > now) : KEEP.findLast((v) => v < now)) ?? now;
// 🧪 이 밭들에 비료를 주면: of 자라는 칸 · n 줄 수 있는 칸 · cost 드는 비료 · left 남는 비료 · premium/again 더 드는 칸이 섞였는지 (서버 fertilizeField 처럼 앞 칸부터, 모자란 칸은 건너뜀)
export function fertPlan(ks, s, h) {
  const r = { of: 0, n: 0, cost: 0, left: s.res.fert || 0, premium: false, again: false };
  for (const k of ks) for (const i of fieldPlots(s, k)) {
    const p = s.plots[i], c = h.cropOf(p.crop);
    if (!c || c.golden || p.progress >= c.grow) continue;
    const need = h.fertNeed(p, c);
    r.of++; if (p.premium) r.premium = true; if (p.fed) r.again = true;
    if (r.left < need) continue;
    r.left -= need; r.cost += need; r.n++;
  }
  return r;
}
// '모든 밭' 에 드는 값 (단추에 같이 적음) · 없으면 ''
export function toolAllCost(id, s, marks, h) {
  const open = marks.filter((m) => !m.no).length;
  if (id === 'fert' && open) return `🧪${h.fmt(marks.reduce((a, m) => a + (m.no ? 0 : m.need), 0))}`; // 같은 작물에 또 주면 3배씩 뛰니 누르기 전에 보이게
  if (id === 'spr') return `${h.fmt(s.sprinklers.reduce((a, x) => a + x.cost, 0))}🪙`;
  if (id === 'rush' && open) return `💧${h.fmt(s.rush.cost.water * open)} ☀️${h.fmt(s.rush.cost.sun * open)}`;
  return '';
}
