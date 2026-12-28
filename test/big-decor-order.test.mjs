// 여러 칸 장식 옆의 그리기 순서: 가까운 장식만 보는 계산이 모든 장식을 훑는 것과 같은 값인지 · 장식이 바뀌면 다시 모으는지: `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, iso, footOf } from '../public/scene.js';
import { DECOR } from '../src/game.js';

// 장식 크기 표는 서버가 준 목록으로 채워짐 (setState 맨 앞) — 그 뒤 화면 일은 여기선 필요 없으니 멈춤
try { Scene.prototype.setState.call({}, { decorCatalog: DECOR, get upgrades() { throw new Error('여기까지'); } }); } catch (e) { if (e.message !== '여기까지') throw e; }
const KINDS = ['pond', 'panda-house', 'greenhouse', 'fairy-house', 'mushrooms', 'picnic', 'well', 'observatory', 'dig-site'].map((id) => ({ id, n: footOf(id) }));
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, at = () => Math.floor(rnd() * 90) - 30;
const decorOf = (count) => Array.from({ length: count }, (_, k) => ({ id: KINDS[Math.floor(rnd() * KINDS.length)].id, i: at(), j: at(), uid: k + 1 }));
const farm = (decor) => Object.assign(Object.create(Scene.prototype), { t: 1, sp: {}, state: { decor } });
// 예전 방식: 농장의 모든 장식을 하나씩
const scanAll = (s, i, j, base) => { const all = Object.create(s); all.bigDecorNear = () => s.state.decor.filter((d) => footOf(d.id) > 1 && d.id !== 'picnic'); return all.bigDecorBase(i, j, base); };
const same = (s) => { let raised = 0; for (let k = 0; k < 3000; k++) { const i = rnd() * 90 - 30, j = rnd() * 90 - 30, y = iso.y(i, j), a = s.bigDecorBase(i, j, y); assert.equal(a, scanAll(s, i, j, y)); raised += a > y; } return raised; };

test('가까운 큰 장식만 봐도 순서가 같음', () => {
  assert.ok(KINDS.some((k) => k.n > 1) && KINDS.some((k) => k.n === 1));
  const s = farm(decorOf(400)); assert.ok(same(s) > 100, '큰 장식 앞에 서는 자리가 있어야 함');
});
test('장식을 옮기거나 그림이 늦게 와도 다시 모음', () => {
  const s = farm(decorOf(120)); same(s);
  s.state = { decor: decorOf(120) }; same(s); // 새 배치
  s.t = 2; s.sp['pond'] = s.sp['panda-house'] = { w: 400 }; same(s); // 그림이 와서 폭이 넓어짐
});
