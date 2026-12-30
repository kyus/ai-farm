// ✋ 지휘하는 싸움: 고를 때마다 멈추고, 같은 것을 고르면 같은 싸움이 됨
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Game } from '../src/game.js';
import { fight, makeFoes, petStats, roleOf, rng, ORDER, COMMAND, orderOk, THEMES, KNOW_ALL, SKILLS, CMD, cmdAt, cmdNeed, cmdXp, cmdGain, canLearn, canDrop, dropFirst, cmdSpent } from '../public/expedition.js';
const TEAM = ['bear', 'dog-corgi', 'cat-black', 'rabbit-lop'], crew = (pets = TEAM, lv = 20, plus = 5) => pets.map((pet, i) => { const s = petStats(pet, lv, plus); return { key: `p${i}`, uid: 900 + i, name: pet, pet, role: roleOf(pet), ...s, max: s.hp, front: i < 2 }; });
const run = (orders, { kind = 'boss', pets, seed = 5, theme = 'moss', tweak } = {}) => { const r = rng(seed), party = crew(pets), foes = makeFoes(theme, 1, kind === 'boss' ? 12 : 3, kind, r); tweak?.(party, foes); return { ...fight(party, foes, r, { orders }), party, foes }; };
const HIT = (w) => (w.kind === 'aim' ? { t: w.foes[0] } : { do: 'hit' });
const finish = (opt, pick = HIT) => { const orders = []; for (let k = 0; k < 900; k++) { const o = run(orders, opt); if (!o.wait) return { ...o, orders }; const x = pick(o.wait, o); assert.ok(orderOk(o.wait, x), JSON.stringify([o.wait, x])); orders.push(x); } assert.fail('안 끝남'); };

test('고를 것이 있으면 거기서 멈추고, 고른 만큼 이어진 앞부분은 그대로', () => {
  for (const kind of ['battle', 'boss']) { let was = [], orders = []; for (;;) { const o = run(orders, { kind }); assert.deepEqual(o.events.slice(0, was.length), was); was = o.events; if (!o.wait) break; assert.equal(o.win, false); orders.push(HIT(o.wait)); } assert.ok(orders.length > 0); }
  assert.deepEqual(finish({}).events, finish({}).events);
});
test('여럿과 싸울 때: 고른 적이 쓰러질 때까지 모두 그 적만 때리고, 하나 남으면 묻지 않음', () => {
  for (let seed = 1; seed <= 20; seed++) { const o = finish({ kind: 'battle', seed }, (w) => { assert.equal(w.kind, 'aim'); assert.ok(w.foes.length > 1); return { t: w.foes.at(-1) }; }); const down = new Set(); const live = o.foes.map((f) => f.key); for (const e of o.events) { if (!e.a.startsWith('p') || e.heal) continue; const left = live.filter((k) => !down.has(k)); if (!(e.fx || []).some((x) => x.id === 'cover')) assert.equal(e.t, left.length > 1 ? left.at(-1) : left[0], `씨앗 ${seed}`); if (e.ko) down.add(e.t); } assert.ok(o.orders.length <= o.foes.length - 1); }
});
test('보스와 싸울 때: 역할마다 할 수 있는 일이 다름', () => {
  finish({ pets: ['bear', 'dog-corgi', 'cat-black', 'rabbit-lop'] }, (w) => { for (const [a, k] of [['block', 'p0'], ['snipe', 'p2'], ['wrap', 'p3']]) assert.equal(w.acts.includes(a), w.who === k); assert.ok(!w.acts.includes('charge') || w.who === 'p1'); assert.ok(w.queue.length > 0 && w.next); return HIT(w); });
});
test('돌보기는 다친 펫만, 감싸기는 다치기 전에도. 감싼 만큼 덜 아프고 다음 차례엔 사라짐', () => {
  const first = (tweak) => { const orders = []; for (;;) { const o = run(orders, { tweak }); if (o.wait.who === 'p3') return { ...o, orders }; orders.push({ do: 'hit' }); } };
  const full = first((p) => { p.forEach((x) => { x.agi = x.key === 'p3' ? 999 : 1; }); }); assert.deepEqual(full.wait.acts, ['hit', 'wrap', 'share']); assert.equal(orderOk(full.wait, { do: 'heal', t: 'p0' }), false);
  const n = full.wait.wrap.n, wrapAll = finish({}, (w) => (w.acts.includes('wrap') && w.next.t && w.wrap.to.includes(w.next.t) ? { do: 'wrap', t: w.next.t } : { do: 'hit' })); assert.ok(n > 0); const soaked = wrapAll.events.filter((e) => e.soak); assert.ok(soaked.length > 0); for (const e of soaked) assert.ok(e.soak <= wrapAll.events.find((x) => x.wrap).wrap);
  let on = null; for (const e of wrapAll.events) { if (e.a === 'p3') on = e.wrap ? e.t : null; if (e.soak) assert.equal(e.t, on); }
});
test('막아서면 다음 차례까지 보스의 공격을 대신 맞음', () => {
  for (let seed = 1; seed <= 12; seed++) { const o = finish({ seed }, (w) => (w.acts.includes('block') ? { do: 'block' } : { do: 'hit' })); let on = false; for (const e of o.events) { if (e.a === 'p0') on = !!e.block; else if (e.a === 'e0' && on && !e.skip) { assert.equal(e.t, 'p0'); if (e.ko) on = false; } } }
  assert.ok(ORDER.block < 1);
});
test('보스의 다음 공격 예고가 맞음: 누구를, 얼마나', () => {
  for (const theme of Object.keys(THEMES)) for (let seed = 1; seed <= 10; seed++) { const orders = []; let said = null; for (;;) { const o = run(orders, { theme, seed }); const from = said?.at ?? 0, acts = o.events.slice(from), k = acts.findIndex((e) => e.a === 'e0'); if (said && k >= 0 && !acts.slice(0, k + 1).some((e) => e.fx || e.ko || e.wrap || e.block || e.heal)) { const e = acts[k]; if (said.next.skip) assert.ok(e.skip); else if (said.next.all) assert.ok(e.gust); else { assert.equal(e.t, said.next.t); if (!e.miss) { const [lo, hi] = said.next.to[e.t]; assert.ok(e.dmg >= lo - 1 && e.dmg <= hi + 1, `${e.dmg} ${lo}~${hi}`); } } } if (!o.wait) break; said = { next: o.wait.next, at: o.events.length }; orders.push({ do: 'hit' }); } }
});
test('용의 브레스와 구미호의 여우불은 찬 뒤에 내가 쏠 때 나가고, 다시 두 차례 뒤에 참', () => {
  const o = finish({ pets: ['dragon', 'gumiho', 'cat-black', 'rabbit-lop'] }, (w) => (w.acts.includes('skill') ? { do: 'skill' } : { do: 'hit' })); for (const [k, f] of [['p0', 'breath'], ['p1', 'fire']]) { const mine = o.events.filter((e) => e.a === k && !e.skip), at = mine.flatMap((e, i) => (e[f] ? [i] : [])); assert.ok(at.length > 1); assert.equal(at[0], k === 'p0' ? 1 : 0); at.slice(1).forEach((x, i) => assert.equal(x - at[i], 3)); }
});
test('재주 부르기를 배우기 전엔 찬 차례의 때리기가 곧 재주라, 막아서기·힘 모으기를 배워도 여우불과 브레스가 사라지지 않음', () => {
  const pets = ['gumiho', 'dragon', 'cat-black', 'rabbit-lop'], play = (know, pick) => { const orders = []; for (;;) { const r = rng(7), party = crew(pets, 30, 5), foes = makeFoes('moss', 3, 14, 'boss', r), o = fight(party, foes, r, { orders, know }); if (!o.wait) return o; if (o.wait.cast) assert.ok(o.wait.skill && !o.wait.acts.includes('skill')); orders.push(pick(o.wait)); } }, at = (o, k, f) => o.events.filter((e) => e.a === k && !e.skip).flatMap((e, i) => (e[f] ? [i] : []));
  for (const know of [{ aim: 1 }, { block: 1, aim: 1, charge: 1 }, { block: 1, horn: 1 }]) { const o = play(know, () => ({ do: 'hit' })); for (const [k, f, first] of [['p0', 'fire', 0], ['p1', 'breath', 1]]) { const xs = at(o, k, f); assert.ok(xs.length > 0, JSON.stringify([know, k])); xs.forEach((x, i) => assert.equal(x, first + i * 3)); } }
  let held = 0; const o = play({ block: 1 }, (w) => (w.who === 'p0' && held++ < 2 ? { do: 'block' } : { do: 'hit' })); assert.equal(at(o, 'p0', 'fire')[0], 2); // 막는 동안에도 찬 채로 기다림
  let asked = 0; play({ block: 1, gift: 1 }, (w) => { assert.equal(w.cast, undefined); asked += w.acts.includes('skill'); return { do: 'hit' }; }); assert.ok(asked > 0);
});
test('알아서: 그 뒤로는 묻지 않음', () => { const o = run([{ auto: true }]); assert.equal(o.wait, undefined); assert.ok(o.events.length > 0); });

// 서버
const farm = (kind) => { const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-cmd-')), 'save.json')); const e = { phase: 'run', star: 1, theme: 'moss', seed: 77, step: 0, pos: null, path: [], party: crew(TEAM, 26, 12), loot: { coins: 0, maps: 0, stone: 0 }, xp: 0, nodes: [{ id: 0, L: 0, k: 0, n: 1, type: kind, next: kind === 'boss' ? [] : [1] }, { id: 1, L: 1, k: 0, n: 1, type: 'boss', next: [] }] }; g.state.exp = e; return g; };
const led = (g, know = { aim: 1 }) => { g.state.lead = { xp: 0, know: { ...know } }; return g; }; // 스킬을 배운 농부
test('✋ 직접 지휘는 열려 있음', () => assert.equal(COMMAND.on, true));
const on = (f) => f(), off = (f) => { COMMAND.on = false; try { return f(); } finally { COMMAND.on = true; } };
test('훈련소가 열리기 전엔 지휘가 안 켜짐', () => { const g = farm('battle'), r = g.expMove(0, true); assert.ok(r.ok); assert.equal(r.room.wait, undefined); assert.equal(g.state.exp.fight, undefined); });
test('서버: 고르는 동안엔 원정대가 그대로고, 못 물러나고, 끝나야 적용됨', () => on(() => {
  const g = led(farm('battle')), hp = g.state.exp.party.map((p) => p.hp); let r = g.expMove(0, true); assert.equal(r.room.wait.kind, 'aim'); assert.equal(r.room.win, undefined); assert.equal(r.room.coins, undefined); assert.equal(g.expRetreat().ok, false); assert.equal(g.expMove(1).ok, false); assert.equal(g.view().expedition.run.fight, true);
  assert.equal(g.expOrder(0, { t: 'p0' }).ok, false); assert.equal(g.expOrder(0, { t: '__proto__' }).ok, false);
  const back = g.expOrder(0, null).room; assert.deepEqual(back.events, r.room.events); assert.ok(back.now.foes.length);
  for (let k = 0; r.room.wait; k++) { assert.deepEqual(g.state.exp.party.map((p) => p.hp), hp); const was = r.room; r = g.expOrder(was.n, { t: was.wait.foes[0] }); assert.ok(r.ok); assert.deepEqual(r.room.events.slice(0, was.events.length), was.events); if (r.room.wait) assert.equal(g.expOrder(was.n, { t: was.wait.foes[0] }).room.n, r.room.n, '두 번 눌러도 한 번만'); }
  assert.equal(r.room.win, true); assert.ok(r.room.coins > 0); assert.equal(g.state.exp.fight, undefined); assert.notDeepEqual(g.state.exp.party.map((p) => p.hp), hp); assert.equal(g.expOrder(0, null).ok, false);
}));
test('서버: 저장했다 다시 켜도 이어짐 · 보스까지 이기면 원정이 끝남', () => on(() => {
  const g = farm('boss'); g.state.lead = { xp: 9999, know: { ...KNOW_ALL } }; let r = g.expMove(0, true); r = g.expOrder(0, { do: 'hit' }); const g2 = new Game(path.join(path.dirname(g.file), 'again.json')); g2.state.exp = JSON.parse(JSON.stringify(g.state.exp)); const again = g2.expOrder(null, null); assert.deepEqual(again.room.wait, r.room.wait); assert.equal(again.room.n, 1);
  r = g2.expOrder(1, { auto: true }); assert.equal(r.room.wait, undefined); assert.equal(g2.state.exp.phase, 'done'); assert.equal(g2.state.exp.result.how, r.room.win ? 'clear' : 'wipe');
}));

// 🚩 농부의 지휘 레벨과 스킬
const play = (know, { kind = 'boss', pets, seed = 5 } = {}, pick = HIT) => { const orders = [], asks = []; for (let k = 0; k < 900; k++) { const r = rng(seed), party = crew(pets), foes = makeFoes('moss', 1, kind === 'boss' ? 12 : 3, kind, r), o = fight(party, foes, r, { orders, know }); if (!o.wait) return { ...o, asks, party, foes }; asks.push(o.wait); orders.push(pick(o.wait)); } };
test('배운 것만 물음: 집중 공격은 여럿과 싸울 때, 나머지는 보스전에서', () => {
  assert.equal(play({}).asks.length, 0); assert.equal(play({ heal: 1, block: 1 }, { kind: 'battle' }).asks.length, 0); const A = play({ aim: 1 }, { kind: 'battle' }).asks; assert.ok(A.length > 0 && A.every((w) => w.kind === 'aim'));
  const acts = (know, pets) => new Set(play(know, { pets }).asks.flatMap((w) => w.acts)); assert.deepEqual([...acts({ block: 1 })].sort(), ['block', 'hit']); assert.deepEqual([...acts({ heal: 1 })].sort(), ['heal', 'hit']); assert.deepEqual([...acts({ heal: 1, wrap: 1 })].sort(), ['heal', 'hit', 'wrap']);
  const L = ['dragon', 'gumiho', 'cat-black', 'rabbit-lop']; assert.equal(acts({}, L).size, 0); assert.ok(acts({ gift: 1 }, L).has('skill'));
});
test('아직 못 배운 일은 펫이 알아서: 치유 펫은 돌보고, 용은 브레스를 뿜음', () => {
  assert.ok(play({ block: 1 }).events.some((e) => e.a === 'p3' && e.heal)); const o = play({}, { pets: ['dragon', 'gumiho', 'cat-black', 'rabbit-lop'] }); assert.ok(o.events.some((e) => e.breath)); assert.ok(o.events.some((e) => e.fire));
});
test('능력치 덤: 힘·돌보는 양·덜 아픔은 직접 지휘할 때만', () => {
  const sum = (o, f) => o.events.reduce((a, e) => a + (f(e) || 0), 0), first = (o, f) => o.events.find(f), foe = (e) => e.a === 'e0' && e.dmg && !e.gust, pet = (e) => e.a[0] === 'p' && e.dmg && !e.gust;
  const a = play({}), b = play({ atk: 40, hide: 40 }); assert.ok(first(b, pet).dmg > first(a, pet).dmg * 1.15); assert.ok(first(b, foe).dmg < first(a, foe).dmg * .92); assert.ok(sum(a, (e) => foe(e) && e.dmg) > sum(b, (e) => foe(e) && e.dmg));
  const auto = (know) => { const r = rng(5), p = crew(), f = makeFoes('moss', 1, 12, 'boss', r); return fight(p, f, r, { know }).events; }; assert.deepEqual(auto({ atk: 40, hide: 40, tend: 40 }), auto({}));
  const n = (know) => play(know).asks.find((w) => w.wrap)?.wrap.n; assert.ok(n({ heal: 1, wrap: 1, tend: 5 }) > n({ heal: 1, wrap: 1 }));
});
test('보스의 다음 공격 예고는 단단한 몸까지 쳐서 맞음', () => {
  for (let seed = 1; seed <= 12; seed++) { const orders = [], know = { ...KNOW_ALL, hide: 20 }; let said = null; for (;;) { const r = rng(seed), p = crew(), f = makeFoes('moss', 1, 12, 'boss', r), o = fight(p, f, r, { orders, know }); if (said) { const e = o.events.slice(said.at).find((x) => x.a === 'e0'); if (e?.dmg && !e.save && said.next.t) { const [lo, hi] = said.next.to[e.t] || []; assert.equal(e.t, said.next.t); assert.ok(e.dmg >= lo - 1 && e.dmg <= hi + 1, `${e.dmg} ${lo}~${hi}`); } } if (!o.wait) break; said = null; const x = HIT(o.wait); if (o.wait.queue[0] === 'e0' && o.wait.next && !o.wait.next.skip) said = { at: o.events.length, next: o.wait.next }; orders.push(x); } }
});
test('끝없이 찍되 오르는 폭은 줄어듦 · 차례대로만 배움', () => {
  for (const id of ['atk', 'tend', 'hide']) { let was = 9; for (let n = 1; n < 200; n++) { const d = cmdGain(id, n) - cmdGain(id, n - 1); assert.ok(d > 0 && d < was); was = d; } } assert.ok(cmdGain('hide', 1000) < .4);
  assert.equal(canLearn('wrap', {}), false); assert.equal(canLearn('wrap', { heal: 1 }), true); assert.equal(canLearn('wrap', { heal: 1, wrap: 1 }), false); assert.equal(canLearn('tend', { heal: 1, wrap: 1, tend: 50 }), true); assert.equal(canLearn('atk', { aim: 1 }), false); assert.equal(canLearn('atk', { aim: 1, chain: 1 }), true); for (const id of ['chain', 'charge', 'snipe']) { assert.equal(canLearn(id, {}), false); assert.equal(canLearn(id, { aim: 1 }), true); assert.equal(canLearn(id, { aim: 1, [id]: 1 }), false); } assert.equal(canLearn('mark', { aim: 1 }), false); assert.equal(canLearn('mark', { aim: 1, snipe: 1 }), true); assert.equal(canLearn('horn', { aim: 1, atk: 1 }), false, '스킬 셋부터'); assert.equal(canLearn('horn', { aim: 1, heal: 1, block: 1 }), true); assert.equal(canLearn('snack', { aim: 1, heal: 1, block: 1 }), false); assert.equal(canLearn('aim', {}), true); assert.equal(canLearn('constructor', {}), false); assert.ok(Object.keys(SKILLS).length >= 8);
});
test('지휘 레벨: 다음까지 드는 경험치는 늘 늘어남 · 직접 지휘하면 두 배', () => {
  for (let n = 1; n < 60; n++) assert.ok(cmdNeed(n + 1) > cmdNeed(n)); assert.deepEqual(cmdAt(0), { lv: 1, xp: 0, need: CMD.first }); assert.equal(cmdAt(CMD.first).lv, 2); assert.equal(cmdAt(CMD.first - 1).lv, 1);
  for (const k of ['battle', 'elite', 'boss']) assert.equal(cmdXp(k, 2, true), cmdXp(k, 2, false) * 2); assert.equal(cmdXp('boss', 0, true), 0); assert.ok(5 * cmdXp('battle', 1, false) + cmdXp('elite', 1, false) >= cmdNeed(1), '알아서 싸운 첫 원정에서 보스 앞까지만 가도 첫 스킬');
});
test('서버: 싸움이 끝나야 경험치가 들고, 지면 깎은 만큼, 알아서 싸우면 절반', () => on(() => {
  const g = led(farm('battle')); let r = g.expMove(0, true); assert.equal(g.lead.xp, 0); while (r.room.wait) r = g.expOrder(r.room.n, { t: r.room.wait.foes[0] }); assert.equal(g.lead.xp, cmdXp('battle', 1, true)); assert.deepEqual(r.room.cmd, { from: 0, gain: g.lead.xp, led: true }); assert.equal(g.view().expedition.run.cmd.gain, g.lead.xp);
  const h = farm('battle'); h.expMove(0); assert.equal(h.lead.xp, cmdXp('battle', 1, false)); const q = led(farm('battle')); q.expMove(0, true); q.expOrder(0, { auto: true }); assert.equal(q.lead.xp, cmdXp('battle', 1, false), '처음부터 알아서면 자동과 같음');
  const w = farm('boss'); w.state.exp.party.forEach((p) => { p.hp = 1; }); r = w.expMove(0, true); assert.equal(r.room.win, false); assert.ok(w.lead.xp < cmdXp('boss', 1, true));
}));
test('서버: 스킬은 야영지에서만, 점수만큼, 차례대로 · 다시 찍으면 모두 돌아옴', () => on(() => {
  const g = farm('battle'); assert.equal(g.expLearn('heal').ok, false); assert.equal(g.expForget().ok, false); g.state.exp = null; assert.equal(g.expLearn('heal').ok, false, '점수가 없음');
  g.state.lead = { xp: cmdNeed(1) + cmdNeed(2), know: {} }; assert.equal(g.view().expedition.command.pts, 2); assert.equal(g.expLearn('wrap').ok, false); assert.equal(g.expLearn('__proto__').ok, false); assert.ok(g.expLearn('heal').ok); assert.equal(g.expLearn('heal').ok, false); assert.ok(g.expLearn('wrap').ok); assert.equal(g.expLearn('tend').ok, false); assert.deepEqual(g.view().expedition.command.know, { heal: 1, wrap: 1 });
  assert.ok(g.expForget().ok); assert.equal(g.leadPts, 2); assert.deepEqual(g.lead.know, {});
}));
test('지휘를 닫아 두면 경험치도 화면도 없음', () => off(() => { const g = farm('battle'); g.expMove(0, true); assert.equal(g.state.lead, undefined); assert.equal(g.view().expedition.command, undefined); assert.equal(g.expLearn('heal').ok, false); }));
test('서버: 배운 스킬이 없으면 직접 지휘도 없음', () => on(() => { const g = farm('battle'), r = g.expMove(0, true); assert.ok(r.ok); assert.equal(r.room.wait, undefined); assert.equal(g.lead.xp, cmdXp('battle', 1, false)); const h = led(farm('battle')); assert.equal(h.expMove(0, true).room.wait.kind, 'aim'); }));
test('갈라져 나온 적도 고를 수 있음 · 화면에서 쓰러진 채로 남지 않음 (체력 막대·과녁)', () => {
  let kids = 0; for (let seed = 1; seed <= 40; seed++) { const orders = []; for (let k = 0; k < 300; k++) { const r = rng(seed), p = crew(TEAM, 26, 12), f = makeFoes('ice', 2, 4, 'battle', r), o = fight(p, f, r, { orders }); if (!o.wait) break; const small = o.wait.foes.find((x) => /[ab]$/.test(x)); if (small) { kids++; assert.ok(orderOk(o.wait, { t: small })); } orders.push({ t: small || o.wait.foes[0] }); } } assert.ok(kids > 0);
  const src = fs.readFileSync(new URL('../public/battle.js', import.meta.url), 'utf8'), line = src.split('\n').find((l) => l.includes('list.map(async (q, i) =>') && l.includes('out: false')); assert.match(line, /down: false/);
});
const mean = (xs) => xs.reduce((a, x) => a + x, 0) / xs.length, many = (know, pick, pets, n = 40) => Array.from({ length: n }, (_, i) => play(know, { seed: i + 1, pets }, pick));
test('힘 모으기: 한 차례 쉬고 다음에 맞힌 한 대가 크게 · 빗나가면 모은 힘이 남음 · 모은 채로 또 모으지 않음', () => {
  const pick = (w) => { if (w.on.charge.includes(w.who)) assert.ok(!w.acts.includes('charge')); return w.acts.includes('charge') ? { do: 'charge' } : { do: 'hit' }; }, big = [], usual = [];
  for (const o of many({ charge: 1 }, pick)) { let up = false; for (const e of o.events) { if (e.a !== 'p1' || e.skip) continue; if (e.charge) { assert.equal(up, false); up = true; continue; } assert.equal(!!e.burst, up && !e.miss); if (e.burst) { up = false; big.push(e.dmg); } } usual.push(...play({}, { seed: usual.length + 1 }).events.filter((e) => e.a === 'p1' && e.dmg).map((e) => e.dmg)); }
  assert.ok(big.length > 20); assert.ok(Math.abs(mean(big) / mean(usual) - ORDER.charge) < .25, `${mean(big) / mean(usual)}`);
});
test('급소 노리기: 열 번에 여섯 번쯤 맞고 크게 아픔', () => {
  const E = many({ snipe: 1 }, (w) => (w.acts.includes('snipe') ? { do: 'snipe' } : { do: 'hit' })).flatMap((o) => o.events.filter((e) => e.a === 'p2' && e.snipe)), hit = E.filter((e) => !e.miss); assert.ok(E.length > 80); assert.ok(Math.abs(hit.length / E.length - ORDER.snipe.p) < .12, `${hit.length / E.length}`); assert.ok(hit.every((e) => e.crit));
});
test('약점 살피기: 다음 공격은 꼭 맞고 한 번만 더 아픔', () => {
  const pets = ['bear', 'cat-black', 'owl', 'rabbit-lop'], O = many({ mark: 1, snipe: 1 }, (w) => { if (w.on.mark) assert.ok(!w.acts.includes('mark')); return { do: w.acts.includes('mark') ? 'mark' : w.acts.includes('snipe') ? 'snipe' : 'hit' }; }, pets); let n = 0;
  for (const o of O) { let on = false; for (const e of o.events) { if (e.mark) { assert.equal(e.a, 'p2'); on = true; } else if (e.a[0] === 'p' && (e.dmg || e.miss)) { if (on) { assert.ok(!e.miss); assert.ok(e.sure); n++; } else assert.ok(!e.sure); on = false; } } } assert.ok(n > 30);
});
test('몰아치기: 같은 적을 이어 때리면 쌓이고, 때리지 않거나 다른 적을 치면 처음부터', () => {
  const o = play({ aim: 1, chain: 1, heal: 1 }, {}, (w) => (w.acts?.includes('heal') ? { do: 'heal', t: w.heal.to[0] } : HIT(w))); let n = 0, most = 0; for (const e of o.events) { if (e.a[0] !== 'p') continue; if (e.heal !== undefined) n = 0; else if (e.dmg) { assert.equal(e.chain || 0, n); n++; most = Math.max(most, n); } } assert.ok(most > 3);
  const q = play({ aim: 1, chain: 1 }, { kind: 'battle', seed: 3 }); let t = '', k = 0; for (const e of q.events) { if (e.a[0] !== 'p') continue; if (e.heal !== undefined) { k = 0; continue; } if (!e.dmg) continue; if (e.t !== t) k = 0; assert.equal(e.chain || 0, k); k++; t = e.t; }
  assert.ok(play({ aim: 1 }, { kind: 'battle', seed: 3 }).events.every((e) => !e.chain));
});
test('이어 할 때 쓸 지금 모습: 모은 힘 · 찾은 약점 · 이어 때린 횟수', () => {
  const seen = new Set(); play(KNOW_ALL, { pets: ['dog-corgi', 'cat-black', 'owl', 'rabbit-lop'] }, (w) => { if (w.on.charge.includes('p0')) seen.add('charge'); if (w.on.mark === 'e0') seen.add('mark'); if (w.on.chain?.t === 'e0') seen.add('chain'); return { do: ['charge', 'mark'].find((a) => w.acts.includes(a)) || 'hit' }; }); assert.deepEqual([...seen].sort(), ['chain', 'charge', 'mark']);
});
test('나눠 감싸기: 모두에게 조금씩, 깨질 때까지 남음 · 그냥 감싸기는 치유 펫의 다음 차례에 사라져도 나눠 감싼 만큼은 남음', () => {
  let once = false, n = 0; const o = play({ heal: 1, wrap: 1, share: 1 }, { seed: 7 }, (w) => { if (!w.acts.includes('share')) return HIT(w); if (!once) { once = true; n = w.share; return { do: 'share' }; } return HIT(w); });
  const ev = o.events.find((e) => e.share); assert.equal(ev.share, n); assert.ok(n < o.asks.find((w) => w.wrap).wrap.n); const sum = {}; for (const e of o.events.flatMap((x) => [x, ...(x.gust || [])])) if (e.soak) sum[e.t] = (sum[e.t] || 0) + e.soak; assert.ok(Object.keys(sum).length > 0); for (const v of Object.values(sum)) assert.ok(v <= n); assert.ok(o.events.filter((e) => e.a === 'p3').length > 2);
  let seen = 0; for (let seed = 1; seed <= 30; seed++) { let k = 0; const A = play({ heal: 1, wrap: 1, share: 1 }, { seed }, (w) => (w.acts.includes('share') ? [{ do: 'share' }, { do: 'wrap', t: 'p2' }][k++] || HIT(w) : HIT(w))).asks.filter((w) => w.who === 'p3'); if (A.length < 4) continue; const [, b, c] = A; if (b.on.wrap.p2 !== b.share || !c.on.rest.p2) continue; seen++; assert.ok(c.on.wrap.p2 <= c.share && c.on.wrap.p2 === c.on.rest.p2); } assert.ok(seen > 5, `${seen}`);
});
test('되받아치기: 막아서는 동안 맞았을 때만, 배웠을 때만 되돌려줌', () => {
  const B = (w) => (w.acts.includes('block') ? { do: 'block' } : HIT(w)), back = (e) => (e.fx || []).find((x) => x.id === 'riposte'); let n = 0; assert.ok(many({ block: 1 }, B).every((o) => !o.events.some(back)));
  for (const o of many({ block: 1, riposte: 1 }, B)) { let on = false; for (const e of o.events) { if (e.a === 'p0') on = !!e.block; const g = back(e); if (g) { assert.ok(on && e.a === 'e0' && e.t === 'p0' && !e.miss && !e.ko); assert.equal(g.t, 'e0'); assert.ok(g.dmg > 0); n++; } else if (on && e.a === 'e0' && e.t === 'p0' && e.dmg && !e.ko) assert.fail('안 되받아침'); } } assert.ok(n > 40);
});
test('웅크리기: 다음 차례까지 모두 덜 아프고, 예고도 그만큼 줄어듦', () => {
  const A = many({ brace: 1 }, HIT), C = many({ brace: 1 }, (w) => (w.acts.includes('brace') ? { do: 'brace' } : HIT(w))), hits = (O, f) => O.flatMap((o) => { let on = false; return o.events.filter((e) => { if (e.a === 'p0') on = !!e.brace; return e.a === 'e0' && e.dmg && e.t !== 'p0' && f(on); }).map((e) => e.dmg); }); const usual = mean(hits(A, () => true)), low = mean(hits(C, (on) => on)); assert.ok(Math.abs(low / usual - ORDER.brace) < .08, `${low / usual}`);
  for (const o of C) for (const w of o.asks) if (w.on.brace.length && w.next.t && !w.on.wrap[w.next.t]) assert.ok(w.next.to[w.next.t][1] > 0);
});
test('농부의 한 수: 보스전마다 셋 중 하나만 한 번, 펫 차례를 쓰지 않음 · 아무것도 안 고르면 그대로', () => {
  const F = { aim: 1, horn: 1, snack: 1, flag: 1 }, use = (k) => (w) => (w.farm?.[k] ? (k === 'horn' ? { do: k, t: 'p1' } : { do: k }) : HIT(w)); assert.ok(play(F, { kind: 'battle' }).asks.every((w) => !w.farm));
  for (const k of ['horn', 'snack', 'flag']) for (let seed = 1; seed <= 25; seed++) { const o = play(F, { seed }, use(k)), at = o.events.findIndex((e) => e.farm); if (at < 0) continue; assert.equal(o.events.filter((e) => e.farm).length, 1); const i = o.asks.findIndex((w) => w.farm?.[k]), was = o.asks[i], next = o.asks[i + 1]; if (k !== 'horn' && next) assert.equal(next.who, was.who, '같은 펫에게 다시 물음'); assert.ok(!next?.farm, '하나를 쓰면 나머지도 못 씀'); assert.ok(o.asks.slice(i + 1).every((w) => !w.farm));
    if (k === 'horn') { const e = o.events[at + 1]; assert.equal(e.a, 'p1'); assert.ok(e.extra); if (next) assert.equal(next.who, 'p1'); } if (k === 'flag') { const e = o.events.slice(at).find((x) => x.a === 'e0' && !x.skip); if (e) { assert.ok(e.miss && e.fooled); assert.equal(o.events.filter((x) => x.fooled).length, 1); } } }
  const s = play(F, { seed: 4 }, (w) => (w.farm?.snack && Object.values(w.farm.snack).every((n) => n > 0) ? { do: 'snack' } : HIT(w))), e = s.events.find((x) => x.farm === 'snack'); if (e) { const all = [e, ...e.gust]; assert.ok(all.length > 1 && all.every((x) => x.heal > 0 && x.heal <= Math.round(s.party.find((p) => p.key === x.t).max * ORDER.snack))); }
});
test('깃발에 한눈판 보스: 모두를 때리는 공격도 헛치고 아무도 안 얾', () => {
  let n = 0; for (let seed = 1; seed <= 30; seed++) { const orders = []; for (let k = 0; k < 400; k++) { const r = rng(seed), p = crew(TEAM, 26, 12), f = makeFoes('ice', 2, 12, 'boss', r), o = fight(p, f, r, { orders, know: { aim: 1, flag: 1 } }); if (!o.wait) { const at = o.events.findIndex((e) => e.farm === 'flag'), e = at >= 0 && o.events.slice(at).find((x) => x.a === 'e0' && !x.skip); if (e?.gust) { n++; assert.ok([e, ...e.gust].every((x) => x.miss)); assert.ok(!(e.fx || []).some((x) => x.id === 'freeze')); } break; } orders.push(o.wait.farm?.flag && o.wait.next?.all ? { do: 'flag' } : { do: 'hit' }); } } assert.ok(n > 10);
});
test('호루라기로 한 번 더 움직여도 막아선 것과 감싼 것은 그대로 · 모은 힘을 바로 터뜨릴 수 있음', () => {
  const o = play({ ...KNOW_ALL }, { seed: 3 }, (w) => (w.farm?.horn && w.on.charge.includes('p1') ? { do: 'horn', t: 'p1' } : w.acts.includes('charge') ? { do: 'charge' } : w.acts.includes('block') ? { do: 'block' } : { do: 'hit' })), at = o.events.findIndex((e) => e.farm === 'horn'); assert.ok(at > 0); const e = o.events[at + 1]; assert.equal(e.a, 'p1'); assert.ok(e.burst || e.miss);
});
test('서버: 농부의 한 수도 고른 대로 받고, 없는 것은 안 받음', () => on(() => {
  const g = farm('boss'); g.state.lead = { xp: 9999, know: { aim: 1, snipe: 1, horn: 1 } }; const r = g.expMove(0, true); assert.ok(r.room.wait.farm.horn.to.includes('p2')); for (const bad of [{ do: 'horn' }, { do: 'horn', t: 'e0' }, { do: 'flag' }, { do: 'snack' }, { do: 'constructor' }]) assert.equal(g.expOrder(0, bad).ok, false); const q = g.expOrder(0, { do: 'horn', t: 'p2' }); assert.ok(q.ok); assert.equal(q.room.events.at(-1).farm, 'horn'); assert.equal(q.room.wait.who, 'p2'); assert.ok(!q.room.wait.farm);
}));
test('스킬 하나만 취소: 이어 배운 것이 있으면 못 하고 끝에서부터 거꾸로 · 무엇부터 취소할지 알려 줌', () => {
  const K = { aim: 1, chain: 1, atk: 2, heal: 1 }; assert.ok(!canDrop('aim', K) && !canDrop('chain', K) && canDrop('atk', K) && canDrop('heal', K)); assert.equal(dropFirst('aim', K), 'atk'); assert.equal(dropFirst('atk', K), ''); assert.ok(canDrop('chain', { aim: 1, chain: 1 }));
  assert.ok(!canDrop('heal', { aim: 1, heal: 1, block: 1, horn: 1 }), '호루라기는 스킬 셋이 있어야 함'); assert.equal(dropFirst('heal', { aim: 1, heal: 1, block: 1, horn: 1, snack: 1 }), 'snack'); assert.ok(canDrop('heal', { aim: 1, heal: 1, block: 1, wrap: 0, snipe: 1, horn: 1 }));
  for (const bad of ['constructor', 'mark', undefined, '']) assert.equal(canDrop(bad, K), false);
  const r = rng(5), ids = Object.keys(SKILLS), sound = (k) => { const at = {}; for (let on = true; on;) { on = false; for (const id of ids) while ((at[id] || 0) < (k[id] || 0) && canLearn(id, at)) { at[id] = (at[id] || 0) + 1; on = true; } } return cmdSpent(at) === cmdSpent(k); }; let know = {}, drops = 0;
  for (let i = 0; i < 4000; i++) { const id = ids[Math.floor(r() * ids.length)]; if (r() < .5) { if (canLearn(id, know)) know[id] = (know[id] || 0) + 1; } else if (canDrop(id, know)) { drops++; if (!--know[id]) delete know[id]; } else if (know[id]) { const f = dropFirst(id, know); assert.ok(f && f !== id && canDrop(f, know), `${id} → ${f}`); } assert.ok(sound(know), JSON.stringify(know)); } assert.ok(drops > 300);
});
test('서버: 스킬 하나만 취소하면 찍을 것이 하나 돌아옴 · 원정 중이거나 이어 배운 것이 있으면 안 됨', () => on(() => {
  const g = farm('battle'); g.state.lead = { xp: 9999, know: { aim: 1, chain: 1, atk: 2 } }; assert.equal(g.expDrop('atk').ok, false, '원정 중'); g.state.exp = null; const p = g.leadPts; assert.equal(g.expDrop('aim').ok, false); assert.equal(g.expDrop('constructor').ok, false); assert.equal(g.leadPts, p);
  assert.deepEqual(g.expDrop('atk'), { ok: true, id: 'atk', n: 1 }); assert.equal(g.leadPts, p + 1); assert.ok(g.expDrop('atk').ok && g.expDrop('chain').ok && g.expDrop('aim').ok); assert.deepEqual(g.lead.know, {}); assert.equal(g.leadPts, p + 4); assert.equal(g.expDrop('aim').ok, false);
}));
