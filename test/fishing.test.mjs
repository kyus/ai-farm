// 🎣 낚시 힘겨루기: 몸짓을 읽고 안내대로 하면 늘 잡히고, 생각 없이 누르면 못 잡는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Fight, KINDS, BAIT, pickKind, shadowLen, printId, printOf, printWide, isTrophy, LORD, LORDS, LordFight, lordOf, woodFishId, CAST, castFar, fightFrom } from '../public/fish-fight.js';
import { FISH_BY_ID, FISH_FOOD } from '../public/fish.js';
import { Game, DECOR, pierWaterNear } from '../src/game.js';
import { visitView } from '../src/village.js';

const DT = 1 / 60;
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
// 사람은 본 것보다 조금 늦게 손이 움직임 (lag 초)
function play(kind, q, seed, want, lag = 0.3, extra) {
  const rnd = dice(seed), f = new Fight(kind, q, 8 + 7 * rnd(), rnd, extra), late = [];
  while (!f.over && f.time < 150) { late.push(want(f)); f.step(DT, late.length > lag / DT ? late.shift() : false); }
  return f;
}
const follow = (f) => (f.act ? f.act.kind === 'dive' : true);
const tries = (kind, want, lag) => Array.from({ length: 60 }, (_, i) => play(kind, (i % 21) / 20, i + 1, want, lag).over === 'land').filter(Boolean).length;

test('안내대로 하면(잠잠할 땐 감고 · 달아나기와 튀어오르기엔 놓고 · 파고들기엔 당기기) 크기와 상관없이 늘 잡힘', () => {
  for (const kind of Object.keys(KINDS)) for (const lag of [0.1, 0.3, 0.38]) assert.equal(tries(kind, follow, lag), 60, `${kind} ${lag}초`);
});

test('계속 누르기만 하면 줄이 끊어지고, 계속 놓고 있으면 줄이 다 풀림', () => {
  for (const kind of Object.keys(KINDS)) { assert.equal(play(kind, 0.5, 7, () => true).over, 'snap', kind); assert.equal(play(kind, 0.5, 7, () => false).over, 'empty', kind); }
});

test('줄 색만 보고 몸짓을 안 읽으면 무지개송어와 메기는 거의 못 잡음', () => {
  let on = true; const gauge = (f) => { if (f.tension > 0.68) on = false; if (f.tension < 0.35) on = true; return on; };
  for (const kind of ['rainbow', 'catfish']) assert.ok(tries(kind, gauge, 0.28) < 20, kind);
});

test('연습에선 계속 눌러도 놓치지 않고, 몸짓 셋을 다 겪어야 끝남', () => {
  const extra = { plan: ['run', 'jump', 'dive'], last: [], gap: [1.5, 1.5], tell: 0.8, drill: 3 }, seen = new Set();
  const f = play('crucian', 0.5, 3, (x) => { if (x.act) seen.add(x.act.kind); return true; }, 0.3, extra);
  assert.equal(f.over, 'land'); assert.deepEqual([...seen].sort(), ['dive', 'jump', 'run']);
});

test('직접 낚을 수 있는 물고기는 도감에 있고 그림이 있음 · 작을수록 그림자도 짧음 · 밤·아침·저녁·함박눈 물고기는 그때만 나옴', () => {
  for (const k of Object.values(KINDS)) { assert.ok(FISH_BY_ID[k.id] && FISH_FOOD.has(k.id), k.id); assert.ok(fs.existsSync(new URL(`../public/assets/props/${k.art}.webp`, import.meta.url)), k.art); assert.ok(k.cm[0] < k.cm[1] && shadowLen(k.cm[0]) <= shadowLen(k.cm[1]), k.id); }
  for (const n of ['gauge', 'wheel', 'crank', 'float', 'rod', 'sign-run', 'sign-jump', 'sign-dive']) assert.ok(fs.existsSync(new URL(`../public/assets/props/fish-${n}.webp`, import.meta.url)), n); // 릴 눈금·바퀴·손잡이·찌·낚싯대·몸짓 쪽지
  for (const s of ['spring', 'summer', 'autumn', 'winter']) for (const n of ['', '-day']) assert.ok(fs.existsSync(new URL(`../public/assets/sky/${s}${n}.webp`, import.meta.url)), s + n);
  const seen = (now) => new Set(Array.from({ length: 4000 }, (_, i) => pickKind(i / 4000, now))), all = new Set();
  for (const now of [{}, { night: true }, { morning: true }, { evening: true }, { snow: true }]) for (const id of seen(now)) { all.add(id); if (KINDS[id].when) assert.ok(now[KINDS[id].when], id); }
  assert.equal(all.size, Object.keys(KINDS).length);
  const legends = (now) => Array.from({ length: 4000 }, (_, i) => KINDS[pickKind(i / 4000, now)].rarity).filter((r) => r === 'legend').length; assert.ok(legends({ lake: true }) > legends({}) * 1.5);
});

const farm = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'farm-fish-')), 'save.json')); // 임시 폴더의 새 농장
const pier = () => { const g = farm(); g.state.decor.push({ uid: 9001, id: 'fishing-pier', i: 30, j: 30 }); return g; };
test('미끼: 낚시터가 있고 Claude 가 일하는 동안만 모이고, 가득 차면 멈춤', () => {
  const none = farm(); none.advanceBait(1e6, true); assert.equal(none.state.fishing, null); assert.equal(none.fishingView().on, false);
  const g = pier(); let work = false; Object.defineProperty(g, 'boosted', { get: () => work });
  g.advanceBait(BAIT.every * 3, true); assert.equal(g.state.fishing.bait, BAIT.start, '쉬는 동안엔 안 모임');
  work = true; g.advanceBait(BAIT.every * 3, false); assert.equal(g.state.fishing.bait, BAIT.start, '서버가 꺼져 있던 시간은 안 셈');
  g.advanceBait(BAIT.every - 1, true); assert.equal(g.fishingView().left, 1); g.advanceBait(1, true); assert.equal(g.state.fishing.bait, BAIT.start + 1);
  g.advanceBait(BAIT.every * 100, true); assert.equal(g.state.fishing.bait, BAIT.max); assert.equal(g.fishingView().left, null);
});

test('낚으면 미끼 하나 · 도감 · 가장 큰 길이 · 펫 먹이통, 놓치면 미끼만', () => {
  const g = pier(), fish0 = g.expBag.fish || 0, a = g.fishLand('trout', 41.26); assert.ok(a.ok && a.first && a.record); assert.equal(a.big, 41.3); assert.equal(a.bait, BAIT.start - 1);
  const b = g.fishLand('trout', 33); assert.ok(b.ok && !b.first && !b.record); assert.equal(b.was, 41.3); assert.equal(g.state.fishBig.trout, 41.3); assert.equal(g.state.fishCount.trout, 2); assert.equal(g.expBag.fish, fish0 + 2);
  assert.ok(g.fishLose().ok); assert.equal(g.state.fishing.bait, BAIT.start - 3);
  for (const [k, cm] of [['trout', 400], ['trout', 'x'], ['trout', undefined], ['boot', 20], ['toString', 20], [undefined, 20]]) assert.ok(!g.fishLand(k, cm).ok, `${k} ${cm}`);
  assert.equal(g.state.fishing.bait, BAIT.start - 3, '잘못된 부름엔 미끼를 안 씀');
  g.fishLose(); g.fishLose(); assert.ok(!g.fishLose().ok); assert.ok(!g.fishLand('trout', 40).ok); assert.equal(g.state.fishing.bait, 0);
  assert.ok(!farm().fishLand('trout', 40).ok, '낚시터가 없으면 안 됨');
});

test('낚시터는 물과 맞닿은 땅에만', () => {
  assert.equal(pierWaterNear({}, 40, 40), false); for (const at of ['39,40', '42,41', '40,39', '41,42']) assert.ok(pierWaterNear({ [at]: 'water' }, 40, 40), at);
  assert.equal(pierWaterNear({ '39,39': 'water' }, 40, 40), false, '모서리만 닿으면 안 됨'); const d = DECOR.find((x) => x.id === 'fishing-pier'); assert.equal(d.foot, 2); assert.equal(d.max, 1); assert.equal(d.level, 12);
});

test('어탁: 직접 낚은 기록으로 종류마다 하나 · 더 큰 것을 낚으면 새로 뜨고 꾸미기는 늘지 않음 · 그림과 이름이 있음', () => {
  const g = pier(), id = printId('trout'); assert.ok(!g.fishPrint('trout').ok, '아직 못 낚음'); for (const k of ['boot', 'toString', '__proto__', undefined]) assert.ok(!g.fishPrint(k).ok, String(k));
  g.state.fishSeen.carp = 1; assert.ok(!g.fishPrint('carp').ok, '일꾼이 낚은 것만으로는 안 됨');
  g.fishLand('trout', 33); const a = g.fishPrint('trout'); assert.ok(a.ok && !a.hung); assert.equal(a.was, 0); assert.equal(a.cm, 33); assert.equal(g.state.inventory[id], 1); assert.equal(g.state.prints.trout.at, g.state.fishDay.trout);
  assert.ok(!g.fishPrint('trout').ok, '같은 기록으로 두 번은 안 됨'); g.fishLand('trout', 30); assert.ok(!g.fishPrint('trout').ok, '더 작은 것으로는 안 됨');
  g.fishLand('trout', 41); const b = g.fishPrint('trout'); assert.ok(b.ok && !b.hung); assert.equal(b.was, 33); assert.equal(g.state.inventory[id], 1, '보관함에 있으면 그대로 하나');
  g.state.inventory[id] = 0; g.state.decor.push({ uid: 9002, id, i: 34, j: 30 }); g.fishLand('trout', 44); const c = g.fishPrint('trout'); assert.ok(c.ok && c.hung); assert.equal(g.state.inventory[id], 0, '걸려 있으면 그 어탁이 바뀜'); assert.equal(g.state.prints.trout.cm, 44);
  for (const k of Object.values(KINDS)) {
    const d = DECOR.find((x) => x.id === printId(k.id)); assert.ok(d && d.max === 1 && d.cost === null && d.noTrade, k.id); assert.equal(printOf(d.id), k.id);
    for (const n of ['ink', 'print']) assert.ok(fs.existsSync(new URL(`../public/assets/props/fish-${n}-${k.id}.webp`, import.meta.url)), `${n} ${k.id}`);
    assert.ok(printWide(k.cm[0]) <= printWide(k.cm[1]), k.id); assert.ok(isTrophy(k.id, k.cm[1]) && !isTrophy(k.id, (k.cm[0] + k.cm[1]) / 2), k.id);
  }
  assert.ok(printWide(6) < printWide(40) && printWide(40) < printWide(120), '큰 물고기일수록 액자도 큼'); assert.equal(printOf('bench'), null); assert.equal(printOf(undefined), null); assert.ok(fs.existsSync(new URL('../public/assets/props/fish-ribbon.webp', import.meta.url)));
});

test('이웃이 구경할 때 어탁은 길이만 보이고 낚은 날은 안 나감', () => {
  const g = pier(); g.fishLand('trout', 33); g.fishPrint('trout'); assert.deepEqual(visitView(g.view()).prints, { trout: { cm: 33 } });
});

// 👑 물의 주인: 보여 준 차례를 외워 그대로 하면 늘 이기고, 아무렇게나 누르면 못 이김
const duel = (kind, seed, want, lag = 0.2) => { const d = dice(seed * 7919), f = new LordFight(kind, (seed % 11) / 10, d), late = []; while (!f.over && f.time < 300) { late.push(want(f)); f.step(DT, late.length > lag / DT ? late.shift() : false); } return f; };
const recall = (f) => (f.act ? f.act.kind === 'dive' : f.tension < 0.75);
test('물의 주인: 차례를 외워 하면 늘 이기고, 누르기만·놓기만·줄 색만 보고는 못 이김 · 고비가 갈수록 길고 빠름', () => {
  let on = true; const gauge = (f) => { if (f.tension > 0.68) on = false; if (f.tension < 0.35) on = true; return on; };
  for (const kind of Object.keys(LORDS)) { for (let n = 1; n <= 15; n++) { const f = duel(kind, n, recall); assert.equal(f.over, 'land', `${kind} ${n}`); assert.equal(f.stage, 2); assert.ok(f.time > 50, '쉽게 끝나지 않음'); } for (const w of [() => true, () => false, gauge, (f) => !f.act]) for (let n = 1; n <= 6; n++) assert.notEqual(duel(kind, n, w).over, 'land', kind); }
  // 쪽지에 적힌 대로만 하고 몸짓 사이에도 안 감는 사람도 줄이 다 풀려 지지 않음 · 셋부터는 꾹 당기기가 섞임
  const plain = (f) => { if (f.row?.length > 2) assert.ok(f.row.includes('dive')); return f.act ? f.act.kind === 'dive' : f.row ? false : f.tension < 0.75; }; for (const kind of Object.keys(LORDS)) for (let n = 1; n <= 40; n++) assert.equal(duel(kind, n, plain).over, 'land', `${kind} ${n}`);
  const lens = new Set(); duel('lord-winter', 3, (f) => { if (f.row) lens.add(f.row.length); return recall(f); }); assert.deepEqual([...lens], [2, 3, 4]);
});

test('물의 주인: 직접 20마리 낚으면 나타나 잡힐 때까지 기다리고, 잡으면 목어 하나 · 다음부턴 미끼 · 먹이통엔 안 들어감', () => {
  const g = pier(), now = Date.parse('2027-01-10T12:00:00'), kind = lordOf('winter').id, cm = 300; g.baitBox.bait = 99;
  assert.ok(!g.fishLand(kind, cm, now).ok, '아직 안 나타남'); for (let n = 0; n < LORD.need; n++) { const r = g.fishLand('trout', 33, now); assert.equal(r.lord, n === LORD.need - 1); }
  assert.ok(g.lordView(now).ready); g.fishLand('trout', 33, now); assert.ok(g.lordView(now).ready); assert.ok(!g.fishLand('lord-summer', 200, now).ok, '다른 계절 주인은 없음'); assert.ok(!g.fishLand(kind, 999, now).ok);
  const food = g.expBag.fish, bait = g.baitBox.bait, a = g.fishLand(kind, cm, now); assert.ok(a.ok && a.first && a.record); assert.equal(a.gift, woodFishId('winter')); assert.equal(g.state.inventory[a.gift], 1); assert.equal(g.expBag.fish, food); assert.equal(g.baitBox.bait, bait - 1); assert.ok(!g.lordView(now).ready);
  assert.ok(g.fishPrint(kind).ok); g.state.lord.n = LORD.need; const b = g.fishLand(kind, 250, now); assert.ok(b.ok && !b.first && !b.gift && !b.record); assert.equal(b.bait, bait - 2 + LORD.gift); assert.equal(g.state.inventory[a.gift], 1, '목어는 하나만');
  assert.equal(visitView(g.view()).lord, undefined);
});

test('물의 주인마다 그림·목어·어탁이 있고 꾸미기로 놓을 수 있음 · 보통 물고기로는 안 나옴', () => {
  for (const k of Object.values(LORDS)) { for (const n of [k.art, `fish-ink-${k.id}`, `fish-print-${k.id}`, woodFishId(k.season), `${woodFishId(k.season)}-body`]) assert.ok(fs.existsSync(new URL(`../public/assets/props/${n}.webp`, import.meta.url)), n); const d = DECOR.find((x) => x.id === woodFishId(k.season)); assert.ok(d && d.max === 1 && d.cost === null && d.noTrade, k.id); assert.ok(!KINDS[k.id] && isTrophy(k.id, k.cm[0])); }
});

test('🧙 태공도사: 놓친 까닭마다 할 말이 있고, 얼굴 그림이 모두 있다', async () => {
  const { DONE, EMPTY, HELLO, HUSH, MEET, TIPS } = await import('../public/taegong.js'), board = fs.readFileSync(new URL('../public/fish-board.js', import.meta.url), 'utf8');
  for (const k of ['run', 'jump', 'dive', 'mud', 'slack', 'late', 'early']) { assert.ok(TIPS[k]?.length > 1, k); assert.ok(board.includes(`'${k}'`) || board.includes(`${k}:`), `${k} 를 부르는 곳`); }
  for (const p of new Set([...MEET, ...HELLO].map(([pose]) => pose).concat('joy', 'miss', 'hush', 'needle'))) assert.ok(fs.existsSync(new URL(`../public/assets/portraits/taegong-${p}.webp`, import.meta.url)), p);
  assert.ok(DONE.length > 1 && EMPTY.length > 1 && HUSH.length > 2);
});

test('🧙 태공도사는 부두 둘레 여덟 칸 어디에 물이 있어도 물 쪽을 보고 앉는다 (뒤집은 부두도)', async () => {
  globalThis.Image ||= class {}; const { Taegong } = await import('../public/taegong.js');
  for (const flip of [false, true]) for (const k of [0, 1]) for (const [a, c] of [[-1, k], [2, k], [k, -1], [k, 2]]) {
    const s = new Taegong({ wetAt: (i, j) => i === 10 + a && j === 20 + c }).seat({ i: 10, j: 20, flip }), m = s.m * (flip ? -1 : 1);
    assert.equal(!!s.back, a < 0 || c < 0, `${a},${c} 물이 뒤면 뒷모습`); assert.equal(m, a < 0 || c > 1 ? 1 : -1, `${a},${c} ${flip} 물이 왼쪽이면 왼쪽을 봄`);
  }
});

test('🧙 하루 첫 한마디: 차례로 돌아가고, 밤·아침·겨울 말은 그때만 한다', async () => {
  const { DAILY, nextDaily } = await import('../public/taegong.js'), run = (now) => { const got = []; let n = -1; for (let k = 0; k < 20; k++) { const m = nextDaily(n, now); assert.notEqual(m, n, '같은 말을 잇달아 하지 않음'); n = m; got.push(DAILY[n]); } return got; };
  const day = run(['day', 'summer']); assert.ok(day.every((l) => !l[2])); assert.equal(new Set(day).size, DAILY.filter((l) => !l[2]).length);
  for (const k of ['night', 'morning', 'winter']) assert.ok(run([k]).some((l) => l[2] === k) && run([k]).every((l) => !l[2] || l[2] === k), k);
});

test('던지기: 누르고 있을수록 멀리, 끝까지 가면 되돌아옴', () => {
  const T = CAST.time; assert.equal(castFar(0), CAST.near); assert.ok(Math.abs(castFar(T) - CAST.far) < 1e-6); assert.ok(Math.abs(castFar(T * 2) - CAST.near) < 1e-6);
  for (let t = 0.05; t <= T; t += 0.05) assert.ok(castFar(t) > castFar(t - 0.05));
  for (let t = 0; t < 20; t += 0.01) { const D = castFar(t); assert.ok(D >= CAST.near - 1e-9 && D <= CAST.far + 1e-9); }
});
test('먼 물에서 걸려도 힘겨루기는 시험해 둔 거리(6~15m)에서 시작', () => {
  for (let D = 2.6; D <= 30; D += 0.1) { const d = fightFrom(D); if (D <= 27) assert.ok(d >= 6 && d <= 15.2, `${D} → ${d}`); assert.ok(fightFrom(D + 0.1) >= d); }
});

test('직접 낚는 물고기마다 카드에 쓸 큰 그림이 있고, 작은 그림과 비율이 같다', () => {
  const size = (n) => { const b = fs.readFileSync(new URL(`../public/assets/props/${n}.webp`, import.meta.url)); assert.equal(b.toString('latin1', 12, 16), 'VP8X', n); return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; };
  for (const k of Object.values(KINDS)) { const [w, h] = size(k.pic), [a, b] = size(k.art); assert.ok(w >= 700, `${k.pic} ${w}`); assert.ok(Math.abs(h / w - k.ratio) < 0.01, `${k.pic} 비율`); assert.ok(Math.abs(b / a - k.ratio) < 0.01 && a >= 200, `${k.art} ${a}×${b}`); }
});
