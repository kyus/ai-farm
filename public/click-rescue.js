// 누르는 사이 단추가 새것으로 바뀐 클릭 살리기.
// 창·칸들은 상태가 올 때(약 1초)나 타이머(0.2~1초)마다 innerHTML 로 다시 그려진다. 누르고(pointerdown) 떼기(pointerup) 사이에
// 그 단추가 새로 만들어지면 브라우저는 클릭을 내지 않는다 (누른 것과 뗀 것이 다른 요소). 그래서 '가끔 클릭이 씹힘'.
// 뗄 때 누른 단추가 이미 화면에서 빠졌으면, 그 자리에 있는 '같은 단추'(태그·id·data-* 가 같은 것)를 대신 눌러 준다.
// 표시(id·data-*)가 없는 단추는 그 창(id 가 있는 가장 가까운 칸)에 같은 모양이 하나뿐일 때만 — 여럿이면 엉뚱한 줄을 누를 수 있어 건드리지 않음.
// 브라우저가 대신 바깥 요소에 낸 클릭(누른 것·뗀 것의 공통 조상)은 막는다 — 창 바깥 누름으로 창이 닫히는 일 없게.

const MOVE = 5; // 이만큼(px) 넘게 끌었으면 클릭이 아님 (옆으로 밀기·끌어 놓기)
const SKIP = new Set(['data-h']); // keep-scroll 이 창 내용을 적어 두는 칸

// 누른 자리에서 위로 올라가며 '누르는 대상': 단추·링크·입력 또는 data-* 가 붙은 요소
function keyOf(el) {
  for (let x = el; x && x.nodeType === 1 && x !== document.body; x = x.parentElement) {
    if (/^(BUTTON|A|LABEL|SUMMARY|INPUT|SELECT)$/.test(x.tagName) || x.getAttribute('role') === 'button') return x;
    for (const a of x.attributes) if (a.name.startsWith('data-') && !SKIP.has(a.name)) return x;
  }
  return null;
}
// 같은 단추인지: 태그·id·data-* (글자·클래스는 남은 초나 켜짐 표시로 바뀔 수 있어 보지 않음)
function sig(el) {
  const data = [...el.attributes].filter((a) => a.name.startsWith('data-') && !SKIP.has(a.name)).map((a) => `${a.name}=${a.value}`).sort();
  if (!data.length && !el.id) return only(el);
  return `${el.tagName}#${el.id}|${data.join('&')}`;
}

const STATE = new Set(['on', 'off', 'selected', 'now', 'alt', 'new']); // 켜짐·고름 표시는 다시 그리며 바뀔 수 있음
const look = (el) => `${el.tagName}.${[...el.classList].filter((c) => !STATE.has(c)).sort().join('.')}`;
const words = (el) => el.textContent.replace(/[\d.,\s]+/g, ''); // 숫자(남은 초·값)만 빼고 글자까지 같아야 — 그 사이 다른 창으로 바뀌었으면 누르지 않음
function only(el) {
  const box = el.tagName === 'BUTTON' && el.closest('[id]'), me = look(el);
  return box && [...box.querySelectorAll('button')].filter((b) => !b.id && look(b) === me).length === 1 ? `${me}@${box.id}|${words(el)}` : null;
}

let down = null, swallow = 0;
addEventListener('pointerdown', (e) => {
  swallow = 0; // 앞 누름에서 브라우저가 클릭을 아예 안 냈으면, 막을 차례도 여기서 끝
  if (!e.isPrimary || e.button !== 0) { down = null; return; }
  const key = e.target instanceof Element ? keyOf(e.target) : null;
  down = key && sig(key) ? { key, sig: sig(key), x: e.clientX, y: e.clientY } : null;
}, true);
addEventListener('pointercancel', () => { down = null; }, true);
addEventListener('pointerup', (e) => {
  const d = down; down = null;
  if (!d || !e.isPrimary || d.key.isConnected) return; // 누른 단추가 그대로면 브라우저가 알아서 클릭
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > MOVE) return;
  const at = document.elementFromPoint(e.clientX, e.clientY), key = at && keyOf(at);
  if (!key || sig(key) !== d.sig || key.disabled) return;
  swallow = performance.now() + 400; // 이 누름에서 브라우저가 낼 진짜 클릭은 버림 (대신 아래에서 한 번만)
  key.click();
}, true);
addEventListener('click', (e) => {
  if (e.isTrusted && performance.now() < swallow) { swallow = 0; e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
