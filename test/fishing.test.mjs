// 🎣 낚시 힘겨루기: 몸짓을 읽고 안내대로 하면 늘 잡히고, 생각 없이 누르면 못 잡는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Fight, KINDS } from '../public/fish-fight.js';

const DT = 1 / 60;
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
// 사람은 본 것보다 조금 늦게 손이 움직임 (lag 초)
function play(kind, q, seed, want, lag = 0.3, extra) {
  const rnd = dice(seed), f = new Fight(kind, q, 8 + 7 * rnd(), rnd, extra), late = [];
  while (!f.over && f.time < 150) { late.push(want(f)); f.step(DT, late.length > lag / DT ? late.shift() : false); }
  return f;
}
const follow = (f) => (f.act ? f.act.kind === 'dive' : true);
const tries = (kind, want, lag) => Array.from({ length: 200 }, (_, i) => play(kind, (i % 21) / 20, i + 1, want, lag).over === 'land').filter(Boolean).length;

test('안내대로 하면(잠잠할 땐 감고 · 달아나기와 튀어오르기엔 놓고 · 파고들기엔 당기기) 크기와 상관없이 늘 잡힘', () => {
  for (const kind of Object.keys(KINDS)) for (const lag of [0.1, 0.3, 0.38]) assert.equal(tries(kind, follow, lag), 200, `${kind} ${lag}초`);
});

test('계속 누르기만 하면 줄이 끊어지고, 계속 놓고 있으면 줄이 다 풀림', () => {
  for (const kind of Object.keys(KINDS)) { assert.equal(play(kind, 0.5, 7, () => true).over, 'snap', kind); assert.equal(play(kind, 0.5, 7, () => false).over, 'empty', kind); }
});

test('줄 색만 보고 몸짓을 안 읽으면 무지개송어와 메기는 거의 못 잡음', () => {
  let on = true; const gauge = (f) => { if (f.tension > 0.68) on = false; if (f.tension < 0.35) on = true; return on; };
  for (const kind of ['rainbow', 'catfish']) assert.ok(tries(kind, gauge, 0.28) < 60, kind);
});

test('연습에선 계속 눌러도 놓치지 않고, 몸짓 셋을 다 겪어야 끝남', () => {
  const extra = { plan: ['run', 'jump', 'dive'], last: [], gap: [1.5, 1.5], tell: 0.8, drill: 3 }, seen = new Set();
  const f = play('crucian', 0.5, 3, (x) => { if (x.act) seen.add(x.act.kind); return true; }, 0.3, extra);
  assert.equal(f.over, 'land'); assert.deepEqual([...seen].sort(), ['dive', 'jump', 'run']);
});

test('화면이 부르는 그림이 모두 있음', () => { for (const k of Object.values(KINDS)) assert.ok(fs.existsSync(new URL(`../public/assets/props/ice-fish-${k.art}.webp`, import.meta.url)), k.art); });
