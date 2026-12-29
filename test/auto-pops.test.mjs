// 🚪 저절로 뜨는 창은 모두 AUTO_POPS 한 줄로만: 원정 중이거나 장면이 이어지는 동안 한꺼번에 기다려야 함
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const list = src.match(/const AUTO_POPS = \[([^\]]+)\]/)[1].split(',').map((x) => x.trim()).filter(Boolean);
const body = (name) => { const i = src.search(new RegExp(`^(async )?function ${name}\\(`, 'm')); assert.ok(i >= 0, `${name} 가 없음`); return src.slice(i, src.indexOf('\n}', i)); };

test('🚪 저절로 뜨는 창은 문을 지나야 뜬다', () => {
  assert.match(body('autoPops'), /if \(outing\(\)\)[^\n]*return;/);
  assert.match(body('autoPops'), /if \(popOpen\(\) \|\| outing\(\)\) break;/); // 한 번에 하나씩
  assert.match(body('pumpNotices'), /if \(outing\(\)\) return;/);
});

test('🚪 스스로 때를 봐서 창을 여는 maybe… 는 빠짐없이 그 줄에 서 있다', () => {
  const opens = /\b(confirmBox|fieldSay|openReward|showcase|chief[A-Z]\w+|show(?!Dig)[A-Z]\w+)\(|\.hidden = false|openPortal/;
  const calm = ['maybeOfferLatest', 'maybeMasteryUp', 'maybeLayWater']; // 줄(pumpNotices)에 세우기만 함 · 작은 말풍선 · 창 없음
  const names = [...src.matchAll(/^(?:async )?function (maybe[A-Z]\w*)\(/gm)].map((m) => m[1]);
  const missing = names.filter((n) => !calm.includes(n) && !list.includes(n) && opens.test(body(n)));
  assert.deepEqual(missing, [], '저절로 뜨는 창을 AUTO_POPS 에 넣어 주세요');
  for (const n of list) assert.ok(names.includes(n), `${n} 가 없음`);
});

test('🚪 그 줄 밖에서 따로 부르는 곳은 정해 둔 것뿐이다', () => {
  // 장면 안의 촌장 말 · 돌문이 열린 뒤 나루의 말 · 레벨 창에 이어지는 잔치 · 보상 창을 닫고 다음 보상
  const ok = { maybeMossIntro: ['showMoss'], maybeSpirit: ['gatePlaced'], maybeHouseParty: ['maybeLevelUp'], maybeReward: 2 };
  for (const n of list) {
    const calls = [...src.matchAll(new RegExp(`(?<!function )\\b${n}\\(`, 'g'))].map((m) => src.slice(0, m.index).match(/^(?:async )?function (\w+)\((?![\s\S]*^(?:async )?function )/m)?.[1]);
    if (typeof ok[n] === 'number') { assert.equal(calls.length, ok[n], `${n} 를 부르는 곳`); continue; }
    assert.deepEqual([...new Set(calls)], ok[n] || [], `${n} 를 AUTO_POPS 밖에서 부름`);
  }
});
