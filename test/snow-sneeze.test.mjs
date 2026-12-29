// 🐉 눈꽃 아기 용: 재채기 눈꽃이 입에서 나와 앞으로 날아가 사라짐 · 동작 시트
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs';
import { flakeAt, SNEEZE_S } from '../public/snow-sneeze.js';

test('🤧 눈꽃은 입에서 나와 앞으로만 날아가고, 끝나면 다 사라진다', () => {
  for (let n = 0; n < 20; n++) {
    const at = [0, 0.1, 0.3, 0.8, SNEEZE_S].map((e) => flakeAt(n, e)); assert.ok(Math.hypot(at[0].x, at[0].y) < 0.4, '입 앞에서 시작');
    for (let k = 1; k < at.length; k++) assert.ok(at[k].x > at[k - 1].x, '뒤로 가지 않음'); assert.ok(at.at(-1).x > 2 && at.at(-1).x < 22); assert.equal(at.at(-1).a, 0);
  }
});
test('🐉 동작 시트와 얼굴 그림이 있다', () => { for (const f of ['pet-dragon', 'pet-dragon-face']) assert.ok(existsSync(new URL(`../public/assets/props/${f}.webp`, import.meta.url)), f); });
