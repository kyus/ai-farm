// 👴 촌장 할아버지가 농장에 찾아와 보물지도 이야기를 들려주고 자기 낡은 지도를 건네는 장면 (유물을 처음 주운 뒤 한 번 · 수락하면 별 0 원정으로)
import { t } from './i18n.js';

const LINES = ['허허, 유물 캐는 솜씨가 제법이구먼! 그런데 자네, 이런 이야기 들어 봤나?', '땅을 파다 보면 유물 사이에서 고대 보물지도가 나올 때가 있다네. 펫들과 함께 보물을 찾아 떠나는 지도지.', '마침 내게도 낡은 지도가 한 장 있는데… 어떤가, 펫들을 데리고 가서 한번 확인해 보겠나?'];
const MAP = `<svg class="cm-map" viewBox="0 0 150 110" aria-hidden="true"><g stroke="#3a2210" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path fill="#f3e2b2" d="M10 20 L46 8 L98 20 L140 8 L140 88 L98 101 L46 88 L10 101 Z"/><path stroke="rgba(70,40,14,.3)" stroke-width="3" d="M46 10 V87 M98 21 V99"/>
  <path stroke="#7a4a22" stroke-width="4.5" stroke-dasharray="6 8" d="M24 80 Q40 40 64 60 T104 48"/><path stroke="#c8402c" stroke-width="7" d="M108 34 L126 52 M126 34 L108 52"/><path fill="#8fb95a" stroke-width="3.5" d="M24 44 q8 -20 16 0 z M66 36 q7 -18 14 0 z"/></g></svg>`;

export function chiefInvite(el, { close, go, later, tap }) {
  let i = 0;
  const draw = () => { // keep-scroll-ok: 짧은 말풍선이라 스크롤이 없음
    const last = i === LINES.length - 1;
    el.innerHTML = `<div class="card special chief-map${i ? ' on' : ''}"><div class="person"><img src="/assets/portraits/chief.webp" alt="">${last ? MAP : ''}</div>
      <div class="body"><div class="who">${t('촌장 할아버지')}</div><div class="say">${t(LINES[i])}</div>
      ${last ? `<div class="btns"><button class="pbtn go" data-cm="go">🗺️ ${t('가 보겠습니다!')}</button><button class="pbtn alt" data-cm="later">${t('나중에 갈게요')}</button></div>` : `<button class="cm-next" data-cm="next" aria-label="${t('다음')}">▼</button>`}</div></div>`;
    el.firstElementChild.onclick = (e) => {
      e.stopPropagation(); const k = e.target.closest('[data-cm]')?.dataset.cm;
      if (!last) { i++; tap?.(); return draw(); } if (k) end(k === 'go' ? go : later);
    };
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(later); } else if ((e.key === 'Enter' || e.key === ' ') && i < LINES.length - 1) { e.preventDefault(); e.stopPropagation(); i++; tap?.(); draw(); } };
  const end = (f) => { removeEventListener('keydown', onKey, true); close(); f?.(); };
  addEventListener('keydown', onKey, true); el.classList.remove('out'); draw(); el.hidden = false;
}
