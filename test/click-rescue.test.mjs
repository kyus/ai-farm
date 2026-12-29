// 누르는 사이 단추가 다시 그려져도 클릭이 씹히지 않게 (펫 카드의 간식 단추에서 있었던 버그)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const on = {};
class Element {
  constructor(tagName, { id = '', cls = '', text = '', data = {} } = {}) {
    Object.assign(this, { tagName, id, nodeType: 1, classList: cls.split(' ').filter(Boolean), textContent: text, kids: [], parentElement: null, isConnected: true, disabled: false, clicks: 0 });
    this.attributes = Object.entries(data).map(([k, value]) => ({ name: `data-${k}`, value }));
  }
  getAttribute() { return null; }
  put(...kids) {
    for (const k of this.kids) k.isConnected = false;
    this.kids = kids;
    for (const k of kids) k.parentElement = this;
    return this;
  }
  closest() { let x = this; while (x && !x.id) x = x.parentElement; return x; }
  querySelectorAll() { return this.kids.filter((k) => k.tagName === 'BUTTON'); }
  click() { this.clicks++; }
}
let under = null;
Object.assign(globalThis, { Element, document: { body: new Element('BODY'), elementFromPoint: () => under }, addEventListener: (n, f) => { on[n] = f; } });
await import('../public/click-rescue.js');

const btn = (cls, text, data) => new Element('BUTTON', { cls, text, data });
// 누름 → (다시 그림) → 뗌. 새 단추가 눌린 횟수
function press(before, after, hit = 0) {
  const card = new Element('DIV', { id: 'pet-card' }).put(...before);
  on.pointerdown({ isPrimary: true, button: 0, target: before[hit], clientX: 5, clientY: 5 });
  card.put(...after);
  under = after[hit];
  on.pointerup({ isPrimary: true, clientX: 5, clientY: 5 });
  return after[hit].clicks;
}

test('표시가 없어도 그 창에 하나뿐인 단추면, 다시 그려진 새 단추를 눌러 줌', () => {
  assert.equal(press([btn('pbtn treat', '간식 30'), btn('close', '×')], [btn('pbtn treat', '간식 30'), btn('close', '×')]), 1);
  assert.equal(press([btn('pbtn go', '3초 뒤')], [btn('pbtn go on', '2초 뒤')]), 1, '숫자·켜짐 표시만 바뀐 건 같은 단추');
});
test('엉뚱한 단추는 누르지 않음: 같은 모양이 여럿 · 글자가 다름 · 꺼진 단추', () => {
  assert.equal(press([btn('row', '가'), btn('row', '나')], [btn('row', '나'), btn('row', '가')]), 0);
  assert.equal(press([btn('pbtn', '받기')], [btn('pbtn', '팔기')]), 0);
  const off = btn('pbtn treat', '간식 30'); off.disabled = true;
  assert.equal(press([btn('pbtn treat', '간식 30')], [off]), 0);
});
test('data-* 가 있는 단추는 그 값이 같을 때만', () => {
  assert.equal(press([btn('row', '가', { uid: '1' })], [btn('row', '가', { uid: '1' })]), 1);
  assert.equal(press([btn('row', '가', { uid: '1' })], [btn('row', '가', { uid: '2' })]), 0);
});
test('펫 카드는 내용이 바뀔 때만 다시 그림', () => {
  const src = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function renderPetCard('), src.indexOf('function closePetCard('));
  assert.ok(/paint\(card,/.test(body) && !/card\.innerHTML\s*=/.test(body));
});
test('특훈 먹이는 날아가는 연출을 기다리지 않고 이어서 줄 수 있음 (서버 답을 기다리는 동안만 막음)', () => {
  const src = fs.readFileSync(new URL('../public/lobby.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('async function meal('), src.indexOf('async function meal(') + 1600).split('\n  }')[0];
  assert.ok(/await api\.meal\(uid\)\.finally\(\(\) => \{ busy = false; \}\)/.test(body));
  assert.equal(body.match(/busy = false/g).length, 1);
});
