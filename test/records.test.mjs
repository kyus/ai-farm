import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Game, REWARD_KINDS, rewardValue } from '../src/game.js';
import { localDay, streak } from '../src/records.js';

const newGame = () => new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-rec-')), 'save.json'));
const usage = { at: Date.now(), project: 'farm', input: 10, output: 100, cacheRead: 0, cacheWrite: 0, toolUses: 0 };

test('그림일기: 오늘 대화·프로젝트·커밋이 쌓이고, 날이 바뀌면 어제로 넘어감', () => {
  const g = newGame();
  g.onUsage(usage); g.onUsage({ ...usage, project: 'web' });
  g.onWork({ kind: 'commit', project: 'farm' });
  let d = g.diaryView().today;
  assert.equal(d.messages, 2);
  assert.equal(d.commits, 1);
  assert.deepEqual(d.projects, { farm: 1, web: 1 });
  // 어제 날짜로 돌려 두면 다음 확인 때 days 로 넘어감
  g.state.today.day = '2000-01-01';
  d = g.diaryView();
  assert.equal(d.today.messages, 0);
  assert.equal(d.days[0].day, '2000-01-01');
  assert.equal(d.days[0].messages, 2);
});

test('업적: 목표에 닿으면 한 번만 해금되고 보상', () => {
  const g = newGame();
  const c0 = g.state.coins;
  g.onUsage(usage);
  const got = g.checkAchievements();
  assert.ok(got.some((a) => a.id === 'first-chat'));
  // 보상은 바로 주지 않고 받을 보상으로 두었다가 골라 받음
  assert.equal(g.state.coins, c0);
  assert.equal(g.state.achRewards['first-chat'], 100);
  assert.equal(g.checkAchievements().length, 0);
  assert.deepEqual(g.diaryView().today.ach, ['first-chat']);
  assert.ok(g.diaryView().achievements.find((a) => a.id === 'first-chat').pending);
  assert.equal(g.act({ type: 'claimAch', id: 'first-chat', kind: 'coins' }).ok, true);
  assert.equal(g.state.coins - c0, 100);
  assert.equal(g.act({ type: 'claimAch', id: 'first-chat', kind: 'coins' }).ok, false); // 한 번만
  assert.equal(g.state.achRewards['first-chat'], undefined);
});

test('업적 보상 고르기: 같은 값을 아침햇볕·진짜이슬·비타600·코인 중 하나로, 모자란 자원이 먼저', () => {
  const g = newGame();
  g.state.achRewards = { 'first-push': 500, 'test-50': rewardValue({ coins: 5000, fert: 10 }) };
  g.state.achievements = { 'first-push': 1, 'test-50': 2 };
  g.state.res = { sun: 0, water: 1e9, fert: 1e9 }; g.state.coins = 1e9; // 햇빛만 모자람
  const p = g.achPending;
  assert.deepEqual(p.map((a) => a.id), ['first-push', 'test-50']);
  assert.equal(p[0].opts[0].id, 'sun');
  assert.ok(p[0].opts[0].lack);
  assert.ok(!p[0].opts.find((o) => o.id === 'water').lack);
  const per = Object.fromEntries(REWARD_KINDS.map((k) => [k.id, k.per]));
  for (const o of p[0].opts) assert.equal(o.amount, Math.floor(500 / per[o.id]));
  const sun0 = g.state.res.sun;
  assert.equal(g.act({ type: 'claimAch', id: 'first-push', kind: 'sun' }).ok, true);
  assert.equal(g.state.res.sun - sun0, Math.floor(500 / per.sun));
  assert.equal(g.act({ type: 'claimAch', id: 'test-50', kind: 'gold' }).ok, false);
  assert.equal(g.achPending.length, 1);
});

test('⭐ 추천으로 받기: 하나는 그 보상만, 모두는 받을 때마다 추천을 다시 세어 받음', () => {
  const g = newGame();
  g.state.achRewards = { 'first-push': 500, 'test-50': 800, 'first-chat': 100 };
  g.state.achievements = { 'first-push': 1, 'test-50': 2, 'first-chat': 3 };
  g.state.res = { sun: 0, water: 1e9, fert: 1e9 }; g.state.coins = 1e9; // 햇빛만 모자람
  assert.equal(g.achPending[0].opts.filter((o) => o.best).length, 1, '추천은 하나');
  assert.equal(g.achPending[0].opts.find((o) => o.best).id, 'sun');
  const one = g.act({ type: 'claimAchBest', id: 'first-push' });
  assert.deepEqual(one.got.map((x) => [x.id, x.kind]), [['first-push', 'sun']]);
  assert.equal(g.achPending.length, 2);
  // 모자란 게 없어도 추천 하나 (필요량에 비해 가장 적은 것)
  g.state.res = { sun: 1e12, water: 1e12, fert: 1e12 }; g.state.coins = 2000;
  assert.ok(!g.achPending[0].opts.some((o) => o.lack), '모자란 것 없음');
  assert.equal(g.achPending[0].opts.find((o) => o.best).id, 'coins');
  const all = g.act({ type: 'claimAchBest' });
  assert.equal(all.got.length, 2);
  assert.equal(g.achPending.length, 0);
  assert.equal(g.act({ type: 'claimAchBest' }).ok, false, '받을 게 없으면 실패');
});

test('업적: 예전 저장에서 올라오면 이미 이룬 것은 보상 없이 해금', () => {
  const g = newGame();
  g.state.lifetime.harvests = 150; g.state.achSilent = true;
  const c0 = g.state.coins;
  assert.equal(g.checkAchievements().length, 0);
  assert.ok(g.state.achievements['harvest-100']);
  assert.equal(g.state.coins, c0);
});

test('연속 출근 일수', () => {
  const t = new Date(); const day = (k) => { const d = new Date(t); d.setDate(d.getDate() - k); return localDay(d.getTime()); };
  const days = [{ day: day(1), messages: 3 }, { day: day(2), messages: 1 }, { day: day(4), messages: 9 }];
  assert.equal(streak(days, day(0), 5), 3);
  assert.equal(streak(days, day(0), 0), 2); // 오늘 아직 안 했으면 어제까지
});

test('자정이 지나면 화면에 지난 하루를 알려 줌 (하루 결산 카드)', () => {
  const g = newGame();
  g.tick();
  assert.equal(g.view().lastDay, null, '아직 지난 하루가 없음');
  g.state.today.day = '2000-01-01';
  g.tick(); // 서버가 몇 초마다 돌리는 tick 이 날을 넘김
  assert.deepEqual(g.view().lastDay, { day: '2000-01-01' });
  assert.equal(g.state.today.day, localDay());
});
