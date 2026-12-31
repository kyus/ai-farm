// 🦄 유니콘: 한 계절의 별자리를 모두 찾으면 처음 보는 별들이 뜨고, 다 이으면 마구간과 함께 한 번만 찾아온다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game } from '../src/game.js';
import { CONSTELLATIONS } from '../public/stars.js';
import { mountFrame, rideArt } from '../public/mount.js';
import { blocked } from '../public/star-lines.js';
import { UNI, answers, solve, drawLinks, openLinks, linkWay, guideLink, unicornView } from '../src/unicorn.js';

const answer0 = (k) => [...k.answer], farm = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-unicorn-')), 'save.json'));
const fill = (g, list) => { for (const c of list) g.state.stars.got[c.id] = c.pts.length; };

const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, night = (d, h = 21) => new Date(2027, 0, d, h).getTime();

test('🦄 한 계절을 다 찾아야 처음 보는 별들이 뜨고, 별자리 셋을 이어야 온다 (농장에 한 번뿐)', () => {
  const g = farm(), [a, b] = Object.values(CONSTELLATIONS), T = night(5), R = rng(3), seen = [];
  fill(g, a.slice(1)); fill(g, b.slice(1)); g.advanceUnicorn(); assert.equal(g.state.unicorn, null); assert.equal(g.view().unicorn, undefined); assert.ok(!g.unicornOpen(false, T).ok);
  fill(g, a); g.advanceUnicorn(); assert.equal(g.state.inventory['unicorn-stable'], undefined, '그냥 주지 않음'); assert.deepEqual(g.view().unicorn, { open: true, met: false, step: 0, steps: 3, over: false, fresh: true, again: false, hinted: false });
  for (let n = 0; n < 3; n++) { // 하룻밤에 이어서
    assert.ok(g.unicornOpen(true, T, R).fresh); assert.ok(!g.unicornOpen(false, T, R).fresh, '이어 놓은 하늘은 그대로'); const k = g.state.unicorn.sky, v = unicornView(g.state, T); assert.equal(v.met, true); assert.equal(v.step, n);
    for (const x of ['answer', 'pose', 'art']) assert.ok(!(x in v.sky), `${x} 는 다 잇기 전에 안 보냄`); assert.equal(v.sky.total, k.answer.length); seen.push(k.pose);
    k.answer.slice(0, -1).forEach((w) => assert.equal(g.unicornLink(w, T).did, 'on')); const r = g.unicornLink(k.answer.at(-1), T); assert.equal(r.art.pose, k.pose); assert.equal(r.did, n < 2 ? 'step' : 'done');
    if (n < 2) { const w = unicornView(g.state, T); assert.ok(w.fresh && w.step === n + 1); assert.equal(g.unicornLink(0, T).ok, false); assert.equal(g.state.inventory['unicorn-stable'], undefined); }
  }
  assert.deepEqual(seen, ['sleep', 'graze', 'rear']); assert.equal(g.state.inventory['unicorn-stable'], 1); assert.deepEqual(g.view().unicorn, { news: true, wait: true });
  assert.ok(g.act({ type: 'unicornSeen' }).ok); assert.deepEqual(g.view().unicorn, { news: false, wait: true }); g.state.decor.push({ id: 'unicorn-stable', uid: 9001, i: 0, j: 0 }); g.advanceUnicorn(); assert.equal(g.view().unicorn, undefined, '마구간을 놓으면 그만 기다림');
  g.state.inventory = {}; fill(g, b); g.advanceUnicorn(); assert.equal(g.state.inventory['unicorn-stable'], undefined);
});

test('✨ 별 잇기: 자세마다 답은 하나 · 따져 보면 두 단계 안에 늘 풀림 · 갈수록 가짜가 많음', () => {
  const R = rng(11); let last = 0; for (const { poses, decoys } of UNI.steps) { assert.ok(decoys > last); last = decoys; for (const pose of poses) for (let n = 0; n < 3; n++) {
    const { ways, answer } = drawLinks(pose, decoys, R), s = solve(pose, ways); assert.equal(answers(pose, ways), 1); assert.ok(s && Math.max(0, ...s.hard) <= 2, `${pose} 고비 ${s?.hard}`); assert.ok(ways.length > answer.length + 14 && ways.length <= answer.length + decoys);
    assert.ok(fs.existsSync(new URL(`../public/assets/sky/unicorn-${pose}.webp`, import.meta.url)));
  } }
});

test('✨ 금빛 선에 막힌 줄기는 기회가 안 줄어듦', () => {
  const u = {}, T = night(5); openLinks(u, T, rng(11)); const k = u.sky, V = unicornView({ unicorn: u }, T).sky; for (const w of answer0(k)) { linkWay(u, w, T); const bad = k.ways.findIndex((_, i) => !k.on.includes(i) && blocked(V, k.on, i)); if (bad >= 0) { assert.equal(linkWay(u, bad, T).did, 'block'); assert.equal(unicornView({ unicorn: u }, T).sky.tries, UNI.tries); return; } } assert.fail('막힌 줄기가 없음');
});

test('✨ 하룻밤 기회 세 번을 별자리 셋이 나눠 씀 · 다 쓰면 다음 날 밤에 막힌 것만 다른 자세로 · 길잡이별은 하룻밤에 하나', () => {
  const R = rng(5), u = {}, T = night(5), see = (t) => unicornView({ unicorn: u }, t), wrong = () => { const k = u.sky, V = see(T).sky; return k.ways.findIndex((_, i) => !k.answer.includes(i) && !k.gone.includes(i) && !blocked(V, k.on, i)); };
  openLinks(u, T, R); assert.equal(linkWay(u, wrong(), T).did, 'miss'); assert.equal(see(T).sky.tries, 2); const h = guideLink(u, T, R); assert.ok(u.sky.answer.includes(h.way)); assert.equal(h.did, 'on'); assert.equal(guideLink(u, night(6, 2), R), null, '새벽 두 시도 같은 밤');
  assert.equal(see(night(6)).sky.tries, 3, '날이 바뀌면 기회가 다시 참'); assert.equal(see(night(6)).sky.on.length, 1, '이은 선은 그대로'); let last; for (const w of answer0(u.sky)) if (!u.sky.on.includes(w)) last = linkWay(u, w, T); assert.equal(last.did, 'step'); openLinks(u, T, R); assert.equal(see(T).sky.tries, 2, '다음 별자리로 넘어가도 기회는 이어짐'); assert.equal(guideLink(u, T, R), null);
  const k = u.sky; assert.equal(k.pose, 'graze'); assert.equal(linkWay(u, wrong(), T).did, 'miss'); assert.equal(linkWay(u, wrong(), T).did, 'over'); assert.equal(linkWay(u, k.answer[0], T), null); assert.ok(see(T).over); assert.equal(see(T).sky.tries, 0);
  assert.equal(openLinks(u, night(6, 3), R), false); const v = see(night(6)); assert.equal(v.over, false); assert.ok(v.again && v.fresh); assert.equal(openLinks(u, night(6), R), true); assert.equal(u.sky.pose, 'walk'); assert.equal(u.step, 1, '이은 별자리는 그대로'); assert.equal(see(night(6)).sky.tries, UNI.tries); assert.ok(guideLink(u, night(6), R));
});

test('✨ 생각 없이 눌러서는 못 이음', () => {
  const R = rng(9), T = night(5); for (const step of [0, 1, 2]) { let won = 0; for (let g = 0; g < 5; g++) { const u = { step }; openLinks(u, T, R); const k0 = u.sky, V = unicornView({ unicorn: u }, T).sky; for (let r = 0; r < 40; r++) { const v = { step, sky: { ...k0, on: [], gone: [] } }, k = v.sky; for (;;) { const open = k.ways.map((_, i) => i).filter((i) => !k.on.includes(i) && !k.gone.includes(i) && !blocked(V, k.on, i)), { did } = linkWay(v, open[Math.floor(R() * open.length)], T); if (did === 'done' || did === 'step') won++; if (did !== 'on' && did !== 'miss') break; } } } assert.ok(won <= 6, `${step + 1}번째 별자리 200번 가운데 ${won}번`); }
});

test('🦄 상인은 팔지 않고, 도감에는 치유까지 적힌다', () => {
  const g = farm(), p = g.diaryView().pets.find((x) => x.pet === 'pony-unicorn');
  assert.ok(p.sky && p.skill.startsWith('🦄')); assert.ok(g.view().decorCatalog.find((d) => d.id === 'unicorn-stable').sky);
});

test('🦄 안장 시트가 있고 칸 크기가 mount.js 와 scene.js 에서 같다', () => {
  const [, saddle] = rideArt([{ pet: 'pony-unicorn', ok: true }]); assert.ok(fs.existsSync(new URL(`../public${saddle}`, import.meta.url))); assert.equal(mountFrame('', 0), 8);
  const cell = fs.readFileSync(new URL('../public/mount.js', import.meta.url), 'utf8').match(/'pony-unicorn': \[([\d., ]+)\]/)[1].split(',').map(Number);
  const pets = fs.readFileSync(new URL('../public/scene.js', import.meta.url), 'utf8').match(/PETS\['pony-unicorn'\] = \{ \.\.\.PETS\.pony, cw: ([\d.]+), ch: ([\d.]+), ax: ([\d.]+), ay: ([\d.]+)/).slice(1).map(Number);
  assert.deepEqual(cell, pets);
});
