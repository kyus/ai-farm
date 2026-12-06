import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seasonOfDate, currentSeason, treeFilter, addScarf, winterOutfit } from '../public/season.js';

test('계절은 날짜(월)로: 3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울', () => {
  const at = (m) => seasonOfDate(new Date(2026, m - 1, 15));
  assert.deepEqual([1, 2, 3, 5, 6, 8, 9, 11, 12].map(at), ['winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter']);
  // 서버가 알려 준 계절이 없으면 날짜대로
  assert.equal(currentSeason(null, new Date(2026, 9, 1)), 'autumn');
  assert.equal(currentSeason('spring', new Date(2026, 9, 1)), 'spring', '서버가 알려 준 계절(소원) 우선');
});

test('가을 단풍은 잎 나무만, 이미 색이 정해진 나무 장식은 그대로', () => {
  assert.match(treeFilter('autumn', 'tree-round-0', { img: 'round' }), /hue-rotate/);
  assert.equal(treeFilter('autumn', 'tree-pine-0', { img: 'pine' }), '');
  assert.equal(treeFilter('autumn', 'tree-orange', { img: 'round', filter: 'hue-rotate(-62deg)' }), '');
  assert.match(treeFilter('summer', 'tree-round-0', { img: 'round' }), /saturate/, '여름은 짙은 초록');
  assert.equal(treeFilter('summer', 'tree-pine-0', { img: 'pine' }), '');
  // 크기 단계(@n)가 달라도 같은 색
  assert.equal(treeFilter('autumn', 'tree-round@2', { img: 'round' }), treeFilter('autumn', 'tree-round@5', { img: 'round' }));
});

test('겨울 숲: 잎 나무·덤불만 겨울 그림으로, 숲 나무 네 가지는 앙상한 나무와 눈 덮인 나무가 섞임', async () => {
  const { winterTreeArt } = await import('../public/season.js');
  assert.equal(winterTreeArt('autumn', 'tree-round-0', { img: 'round' }), null);
  assert.equal(winterTreeArt('winter', 'tree-pine-0', { img: 'pine' }), null);
  assert.equal(winterTreeArt('winter', 'bush-0', { img: 'bush' }), 'bush-winter');
  const forest = ['tree-round-0', 'tree-round-1', 'tree-round-2', 'tree-round-3'].map((n) => winterTreeArt('winter', n, { img: 'round' }));
  assert.ok(forest.includes('tree-winter-bare') && forest.includes('tree-winter-snow'));
});

test('계절마다 바뀌는 나무: 겨울엔 사과·벚꽃나무가 앙상해지고, 봄엔 숲 나무 일부가 벚꽃나무', async () => {
  const { seasonTreeArt, flowerRate, critterCount } = await import('../public/season.js');
  assert.equal(seasonTreeArt('winter', 'tree-cherry@1', { img: 'tree-cherry' }), 'tree-winter-bare');
  assert.equal(seasonTreeArt('winter', 'tree-apple', { img: 'tree-apple' }), 'tree-winter-bare');
  assert.equal(seasonTreeArt('summer', 'tree-cherry', { img: 'tree-cherry' }), null, '여름 벚꽃나무는 그림 그대로(잎 색만 바꿈)');
  const spring = ['tree-round-0', 'tree-round-1', 'tree-round-2', 'tree-round-3'].map((n) => seasonTreeArt('spring', n, { img: 'round' }));
  assert.ok(spring.includes('tree-cherry') && spring.includes(null), '봄 숲은 벚꽃나무가 일부만');
  assert.equal(seasonTreeArt('spring', 'tree-round@3', { img: 'round' }), null, '직접 심은 나무는 그대로');
  assert.ok(flowerRate('spring') > flowerRate('summer'));
  assert.ok(critterCount('summer') > critterCount('spring') && critterCount('winter') === 0);
});

test('겨울 목도리: 일꾼 그림마다 모자 챙 앞에 목도리가 들어가고, 모자 띠 색을 써서 모자 색 바꾸기를 따라감', () => {
  for (const dir of ['down', 'up', 'left', 'right']) for (const k of [0, 1]) {
    const svg = fs.readFileSync(new URL(`../public/assets/sprites/farmer-${dir}-${k}.svg`, import.meta.url), 'utf8');
    const out = addScarf(svg, dir);
    assert.ok(out.length > svg.length, `${dir}-${k} 목도리 들어감`);
    const at = out.indexOf('fill="#d9473a" stroke="#2a1a12"'), brim = out.search(/<ellipse cx="40" cy="[\d.]+" rx="[\d.]+" ry="9" fill="#e9c46a"/);
    assert.ok(at > 0 && at < brim, '모자 챙보다 먼저(뒤에) 그림');
  }
  assert.equal(addScarf('<svg></svg>', 'down'), '<svg></svg>', '모양을 못 찾으면 그대로');
});

test('겨울 털모자: 밀짚모자(챙·리본 끈)를 빼고 털모자, 목도리는 남김', () => {
  for (const dir of ['down', 'up', 'left', 'right']) for (const k of [0, 1]) {
    const svg = fs.readFileSync(new URL(`../public/assets/sprites/farmer-${dir}-${k}.svg`, import.meta.url), 'utf8');
    const out = winterOutfit(svg, dir);
    assert.doesNotMatch(out, /fill="#e9c46a"/, `${dir}-${k} 밀짚 없음`);
    assert.doesNotMatch(out, /q3,6 0,12/, '리본 끈 없음');
    assert.match(out, /<circle cx="40"[^>]*r="6.5"/, '방울');
    assert.ok(out.endsWith('</svg>'));
    assert.ok(out.includes('height="16" rx="2.5"'), '목도리 끝자락');
  }
});
