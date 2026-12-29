// 🧰 농기구 줄: 들고 밭을 누르면 그 밭(4×4)을 통째로 돌봄 — 못 쓰는 때·켜진 밭 표시·⛏️ 갈아엎기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, CROPS } from '../src/game.js';
import { TOOLS, toolLock, toolMark, toolAllCost, sprGain, fieldPlots, fertPlan, cellMark, keepStep } from '../public/field-tools.js';

const newGame = () => { const log = console.log; console.log = () => {}; try { return new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-tools-')), 'save.json')); } finally { console.log = log; } };
const H = (s) => ({ cropOf: (id) => s.crops.find((c) => c.id === id), fertNeed: (p, c) => c.fert * 3 ** (p.fed | 0), fmt: String, mins: (ms) => `${Math.ceil(ms / 60_000)}m`, now: Date.now() });
const [A, B] = CROPS;
const two = () => { const g = newGame(); g.state.fields.push({ i: 40, j: 40 }); while (g.state.plots.length < 32) g.state.plots.push({ crop: null, progress: 0, last: null }); g.state.res = { sun: 1e5, water: 1e5, fert: 1e4 }; g.state.coins = 1e6; return g; };

test('농기구마다 이름·그림이 있고, 그림 파일이 있다', () => {
  assert.equal(new Set(TOOLS.map((o) => o.id)).size, TOOLS.length);
  for (const o of TOOLS) assert.ok(o.name && fs.existsSync(new URL(`../public${o.img}`, import.meta.url)), o.id);
});
test('못 쓰는 농기구: 알아서 심기는 레벨 · 물비료는 스프링클러 Lv.10 · 특등급은 햇빛·물이 넘칠 때', () => {
  const g = two(); let s = g.view();
  assert.deepEqual(TOOLS.filter((o) => toolLock(o.id, s, H(s))).map((o) => o.id), ['premium', 'feed', 'auto']);
  g.state.fields[1].spr = 10; g.state.res.sun = 2e6; g.levelNow = 11; s = { ...g.view(), level: 11 };
  assert.deepEqual(TOOLS.filter((o) => toolLock(o.id, s, H(s))).map((o) => o.id), []);
  assert.equal(toolMark('feed', 0, s, H(s)).no, true, '스프링클러가 낮은 밭엔 못 씀'); assert.equal(toolMark('feed', 1, s, H(s)).no, false);
});
test('켜진 밭 표시: 켠 밭만 on, 다시 누르면 끄기', () => {
  const g = two(); g.state.fields[1].spr = 10;
  assert.ok(g.act({ type: 'setFieldFeed', field: 1, on: true }).ok); assert.ok(g.act({ type: 'setPlotHold', plots: fieldPlots(g.view(), 0), on: true }).ok);
  const s = g.view(), on = (id) => [0, 1].map((k) => toolMark(id, k, s, H(s)).on);
  assert.deepEqual(on('feed'), [false, true]); assert.deepEqual(on('hold'), [true, false]); assert.deepEqual(on('premium'), [false, false]);
});
test('🚿 스프링클러: 밭 하나는 그 밭만 한 레벨, 모든 밭 값은 밭마다 다음 레벨 값의 합', () => {
  const g = two(), s0 = g.view();
  assert.equal(toolAllCost('spr', s0, [], H(s0)), `${g.sprinklerCost(0) * 2}🪙`);
  assert.ok(g.act({ type: 'upgradeSprinkler', field: 1 }).ok);
  assert.deepEqual(g.view().sprinklers.map((x) => x.lv), [0, 1]);
});
test('🚿 스프링클러를 올리면: 레벨 대신 오르는 능력을 보여 줌 (성장은 늘 · 수확 덤은 비료 효율 100% 부터 · 물비료가 열리는 때)', () => {
  const g = two(), f = g.state.fields, gain = (ks, to) => { const s = g.view(); return sprGain(ks.map((k) => s.sprinklers[k]), s.feedLv, to); };
  assert.deepEqual(gain([0]), ['성장 ×1 → ×1.15']);
  f[0].spr = 9; f[1].spr = 4; assert.deepEqual(gain([0]), ['성장 ×2.35 → ×2.5', '물비료를 쓸 수 있어요']); assert.deepEqual(gain([0, 1]).slice(0, 1), ['성장 ×1.6~2.35 → ×1.75~2.5']);
  g.state.buildings.barn ||= { i: 0, j: 0 }; g.state.upgrades.barn = 30; f[0].spr = f[1].spr = 22;
  const up = ['성장 ×4.3 → ×4.45', '수확 덤 +44% → +46%']; assert.deepEqual(gain([0, 1]), up);
  const s = g.view(), m = toolMark('spr', 0, s, H(s)); assert.equal(m.tip, [...up, `${s.sprinklers[0].cost}🪙`].join('\n')); assert.doesNotMatch(m.tip, /Lv/);
  g.state.coins = 1e12; const r = g.act({ type: 'upgradeSprinkler', field: 0 }); assert.deepEqual(gain([0], () => r.lv), up, '올린 뒤 농부가 말하는 것도 누르기 전에 본 것과 같음');
  assert.ok(Math.abs(g.fieldGrow()[0] - 4.45) < 1e-9);
});
test('⛏️ 갈아엎기: 정해 둔 작물과 다른 게 자라는 칸만 — 다 자란 칸·다른 밭은 그대로, 모자라면 자라던 걸 남김', () => {
  const g = two(), P = g.state.plots; g.level; g.cropLocked = () => false;
  assert.equal(g.act({ type: 'replowField', field: 0 }).ok, false, '바꿀 작물이 없으면 안 됨'); assert.equal(g.act({ type: 'replowField', field: 9 }).ok, false);
  for (let i = 0; i < 32; i++) P[i] = { crop: A.id, progress: 1, last: B.id, pin: B.id };
  P[3].progress = A.grow; P[4] = { crop: B.id, progress: 5, last: B.id };
  let s = g.view(); assert.equal(toolMark('replow', 0, s, H(s)).no, false);
  const r = g.act({ type: 'replowField', field: 0 }); assert.deepEqual([r.ok, r.n, r.skipped], [true, 14, 0]);
  assert.equal(g.state.plots[0].crop, B.id); assert.equal(g.state.plots[3].crop, A.id, '다 자란 칸은 거둔 뒤에'); assert.equal(g.state.plots[4].progress, 5, '같은 작물은 그대로'); assert.equal(g.state.plots[16].crop, A.id, '다른 밭');
  g.state.res = { sun: 0, water: 0, fert: 0 };
  assert.equal(g.act({ type: 'replowField', field: 1 }).ok, false); assert.equal(g.state.plots[16].crop, A.id, '씨앗값이 없으면 자라던 걸 버리지 않음');
});
test('🧪 비료·물비료: 그 자리에서 다 큰 칸과 더 자란 비율을 돌려줌 (농부가 말함)', () => {
  const g = two(), P = g.state.plots, slow = CROPS.filter((c) => !c.golden).at(-1); g.state.fields[1].spr = 10;
  for (let i = 0; i < 32; i++) P[i] = { crop: (i % 16 < 6 ? A : slow).id, progress: i % 16 < 6 ? A.grow - 1 : 1, last: A.id };
  const r = g.act({ type: 'fertilizeField', field: 0 }); assert.deepEqual([r.ok, r.n, r.ripe], [true, 16, 6]); assert.ok(r.grew > 0 && r.grew < 10);
  const q = g.act({ type: 'setFieldFeed', field: 1, on: true }); assert.deepEqual([q.ok, q.fed, q.ripe], [true, 16, 6]); assert.ok(Math.abs(q.grew - r.grew) < 0.01);
});
test('켜 두었지만 쉬는 밭: 비료가 남겨 둘 수 아래 · 햇빛·물이 모자람 · 파종 멈춤', () => {
  const g = two(); g.state.fields[1].spr = 10; g.state.fields[1].feed = true; g.state.fields[1].premium = true; for (const i of fieldPlots(g.view(), 1)) Object.assign(g.state.plots[i], { auto: true });
  const rest = (id) => { const s = g.view(), m = toolMark(id, 1, s, H(s)); assert.equal(m.on, true, id); return !!m.rest; };
  g.state.res = { sun: 2e6, water: 0, fert: 1e4 }; assert.deepEqual(['feed', 'premium', 'auto'].map(rest), [false, false, false]);
  g.state.res = { sun: 5e5, water: 0, fert: g.state.feedKeep }; for (const i of fieldPlots(g.view(), 1)) g.state.plots[i].hold = true;
  assert.deepEqual(['feed', 'premium', 'auto'].map(rest), [true, true, true]);
});
test('🧪 비료를 주기 전에 보여 주는 칸·값·남는 비료가 실제와 같다 (특등급 10배 · 두 번째 3배 · 모자람)', () => {
  const g = two(), P = g.state.plots; for (let i = 0; i < 32; i++) P[i] = { crop: B.id, progress: 1, last: B.id, ...(i < 5 ? { premium: 'sun' } : i < 9 ? { fed: 1 } : {}) };
  for (const fert of [1e4, 40, 3, 0]) {
    const h = two(); h.state.plots = structuredClone(P); h.state.res.fert = fert;
    const s = h.view(), f = fertPlan([0, 1], s, { ...H(s), fertNeed: (p, c) => c.fert * 3 ** (p.fed | 0) * (p.premium ? s.premiumFert || 10 : 1) });
    let n = 0, spent = 0; for (const k of [0, 1]) { const r = h.act({ type: 'fertilizeField', field: k }); if (r.ok) { n += r.n; spent += r.spent; } }
    assert.deepEqual([f.of, f.n, f.cost, f.left], [32, n, spent, h.state.res.fert], `비료 ${fert}`); assert.ok(f.premium && f.again);
  }
});
test("'한 칸' 을 고르면: 그 칸만 켜고 끄고, 못 쓰는 칸은 까닭을 말함", () => {
  const g = two(), P = g.state.plots; g.cropLocked = () => false; g.levelNow = 11;
  P[0] = { crop: A.id, progress: 1, last: A.id }; P[1] = { crop: A.id, progress: 1, last: B.id, pin: B.id }; P[2] = { crop: A.id, progress: A.grow, last: B.id };
  const m = (id, n) => { const s = { ...g.view(), level: 11 }; return cellMark(id, n, s, H(s)); };
  assert.deepEqual(['fert', 'replow'].map((id) => [0, 1, 2, 3].map((n) => m(id, n).no)), [[false, false, true, true], [true, false, true, true]]);
  assert.equal(m('replow', 1).to, B.id); assert.equal(m('hold', 99).no, true, '잠긴 칸');
  assert.ok(g.act({ type: 'setPlotHold', plots: [5], on: true }).ok);
  assert.deepEqual([4, 5].map((n) => m('hold', n).on), [false, true]); assert.equal(toolMark('hold', 0, g.view(), H(g.view())).on, false, '한 칸만 켜면 밭 푯말은 안 섬');
  assert.deepEqual(TOOLS.filter((o) => o.one).map((o) => o.id), ['fert', 'replow', 'auto', 'hold']);
});
test('🧪 남겨 둘 비료: － ＋ 로 눈금을 오르내리고 끝에서 멈춤', () => {
  assert.deepEqual([[100, 1], [100, -1], [0, -1], [120, 1], [120, -1], [1e6, 1]].map(([v, d]) => keepStep(v, d)), [300, 50, 0, 300, 100, 1e6]);
  const g = two(); for (const v of [0, 300, 1e6]) assert.equal(g.act({ type: 'setFeedKeep', n: v }).ok, true);
});
