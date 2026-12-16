// 창 내용을 새로 쓰되, 안에서 스크롤해 둔 자리는 그대로 둠.
// 상태가 올 때마다(약 1초) 다시 그리는 창은 innerHTML 을 통째로 바꾸면 안쪽 스크롤 칸이 새로 만들어져 맨 위로 튐
// (펫 목록·마을 창·🎁 다음 레벨 창·그림일기·별자리 도감). 내용이 그대로면 아예 다시 쓰지 않음.
// 스크롤 칸은 '태그.클래스 중 몇 번째' 로 찾아 새 내용의 같은 칸에 옮김 — 탭을 바꿀 때처럼 맨 위로 보내려면 reset: true

const pathOf = (root, el) => {
  const sel = el.tagName.toLowerCase() + [...el.classList].map((c) => `.${CSS.escape(c)}`).join('');
  return [sel, [...root.querySelectorAll(sel)].indexOf(el)];
};

export function setHtmlKeepScroll(el, html, { reset = false } = {}) {
  if (!reset && el.dataset.h === html && el.firstChild) return false;
  const keep = reset ? [] : [...el.querySelectorAll('*')].filter((x) => x.scrollTop || x.scrollLeft).map((x) => [pathOf(el, x), x.scrollTop, x.scrollLeft]);
  el.innerHTML = html;
  el.dataset.h = html;
  for (const [[sel, k], top, left] of keep) {
    const x = el.querySelectorAll(sel)[k];
    if (x) { x.scrollTop = top; x.scrollLeft = left; }
  }
  return true;
}
