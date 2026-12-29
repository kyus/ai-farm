// 🌀 심부름꾼 나루의 영로: 지도를 읽어 주고 재료를 부탁하는 말, 재료를 건네는 장부, 돌문을 받고 여는 말.
// 어디까지 했는지는 서버의 state.spirit 이 앎 (화면은 늘 지금 단계만 보여 주므로 새로고침해도 하던 데서)
import { t, tr } from './i18n.js';
import { talk } from './chief-map.js';

const NAMES = { tomato: '특등급 토마토', watermelon: '특등급 수박', pumpkin: '특등급 호박', carrot: '특등급 당근', stone: '강화 원석' };
const GEM = '<svg class="sq-pic" viewBox="0 0 40 40" aria-hidden="true"><g stroke="#3d2360" stroke-width="2.4" stroke-linejoin="round"><path fill="#a77bea" d="M20 4 34 15 28 34 H12 L6 15Z"/><path fill="#d9c0ff" d="M20 4 26 16 H14Z"/><path fill="#8655cf" d="M26 16 34 15 28 34 20 35Z"/><path fill="#c4a1f7" d="M14 16 H26 L20 35Z"/></g></svg>';
const LAND = '<svg class="sq-pic" viewBox="0 0 40 40" aria-hidden="true"><g stroke="#3a2210" stroke-width="2.4" stroke-linejoin="round"><path fill="#8a5a33" d="M4 22 20 14 36 22 V27 L20 35 4 27Z"/><path fill="#8fca55" d="M4 22 20 14 36 22 20 30Z"/><path fill="#f3e2b2" d="M18 22 V7 L31 11 18 15"/></g></svg>';
const CALL = [['chief', '허허, 지도가 다 맞춰졌구먼! 그런데 이 늙은이 눈엔 풀밖에 안 보이는구먼.'], ['chief', '이런 건 심부름꾼 나루가 귀신같이 읽는다네. 저기 뛰어오는구먼!'],
  ['naru', '보스, 이거… 1년 내내 얼지 않는다는 이끼 숲 지도예요!'], ['naru', '가는 길은 안 적혀 있네요. 그래도 저 큰 나무 앞까진 제가 영로를 이을 수 있어요.'], ['naru', '대신 신령님 다니시는 길이라 빈손으론 못 열어요. 이것들만 구해 주세요!']];
const WAIT = ['천천히 모으셔도 돼요. 숲이 어디 도망가진 않거든요!', '네 계절 맛을 다 보여 드려야 길을 내주신대요.', '저 숲은 한겨울에도 초록이래요. 저도 말로만 들었어요!'];
const THANKS = ['잘 챙겨 둘게요!', '와, 때깔이 다르네요!', '이거면 신령님도 못 참으실걸요?', '하나 먹어 보고 싶은데… 꾹 참을게요!'];

export function createSpirit({ el, act, view, fmt, sfx, close, hold, place, enter, land }) {
  let open = false, said = '', key = '', api;
  const pic = (k) => (k === 'stone' ? GEM : k === 'land' ? LAND : `<img class="sq-pic" src="/assets/sprites/crop-${k}-4.svg" alt="">`);
  const need = (list) => `<ul class="sq-need">${[...list.map(([k, n]) => `<li>${pic(k)}<b>${fmt(n)}</b><small>${t(NAMES[k])}</small></li>`), `<li>${LAND}<b>${t('개척지')}</b><small>${t('모두 넓히기')}</small></li>`].join('')}</ul>`;
  const say = (rows, btns, more) => { hold(); talk(el(), { close, tap: () => sfx.plant?.(), pic: '', lines: rows.map(([by, line], n) => ({ by, say: t(line), more: n === rows.length - 1 ? more : '' })), btns }); };
  const row = (x) => {
    if (x.k === 'land') return `<li class="${x.ok ? 'ok' : ''}">${LAND}<span class="sq-name">${x.ok ? t('개척지 모두 넓히기') : x.left.map((n) => tr(n)).join(' · ')}<small>${x.ok ? '' : t('넓혀야 길이 닿아요')}</small></span>${x.ok ? '<i class="sq-ok">✔</i>' : `<button class="pbtn alt" data-land="${x.left[0]}">${t('가 보기')}</button>`}</li>`;
    const can = !x.ok && x.have >= x.n; return `<li class="${x.ok ? 'ok' : can ? 'can' : ''}">${pic(x.k)}<span class="sq-name">${t(NAMES[x.k])}<small class="sq-bar"><i style="width:${x.ok ? 100 : Math.min(100, (x.have / x.n) * 100)}%"></i><b>${x.ok ? fmt(x.n) : `${fmt(Math.min(x.have, x.n))} / ${fmt(x.n)}`}</b></small></span>${x.ok ? '<i class="sq-ok">✔</i>' : `<button class="pbtn go" data-give="${x.k}"${can ? '' : ' disabled'}>${t('건네기')}</button>`}</li>`;
  };
  const draw = (first) => {
    const v = view(), box = el(); if (v?.stage !== 'gather') return shut(); const k = JSON.stringify(v.list) + said; if (!first && k === key) return; key = k;
    // keep-scroll-ok: 여섯 줄이라 스크롤이 없음
    box.innerHTML = `<div class="card special chief-map spirit-sheet${first ? '' : ' on'}"><div class="person"><img src="/assets/portraits/errand.webp" alt=""></div><div class="body"><div class="who">${t('심부름꾼 나루')}</div><div class="say">${t(said)}</div>
      <section class="sq-paper"><button class="sq-x" data-x aria-label="${t('닫기')}">✕</button><h3>🌀 ${t('영로를 여는 재료')}</h3><ul class="sq-list">${v.list.map(row).join('')}</ul></section></div></div>`;
    box.firstElementChild.onclick = async (e) => {
      e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) return shut(true); if (b.dataset.land) { shut(true); return land(b.dataset.land); }
      if (!b.dataset.give || b.disabled) return; b.disabled = true; const r = await act({ type: 'spiritGive', k: b.dataset.give }); if (!r?.ok) return draw(true); sfx.coin?.(); said = pick(THANKS); if (r.ready) { shut(); setTimeout(() => api.ready(), 350); } else draw();
    };
  };
  const pick = (a) => a.filter((x) => x !== said)[Math.floor(Math.random() * a.filter((x) => x !== said).length)];
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(true); } };
  const shut = (go = true) => { if (!open) return; open = false; removeEventListener('keydown', onKey, true); if (go) close(); };
  return (api = {
    later: false, // 돌문을 세우자는 말에 '조금 있다가'를 골랐으면 다시 묻지 않음 (위쪽 꼬리표로 언제든)
    call() { say(CALL, [['go', t('모아 올게요!'), async () => { await act({ type: 'spiritAsk' }); }]], need(view()?.need || [])); },
    sheet() { hold(); open = true; said = pick(WAIT); addEventListener('keydown', onKey, true); const box = el(); box.classList.remove('out'); draw(true); box.hidden = false; },
    ready() { api.later = false; say([['naru', '다 모였어요, 보스! 그럼 영로를 이을 돌문부터 세워야죠.'], ['naru', '어디가 좋을까요? 보스가 짚어 주시는 데 세울게요!']], [['go', t('자리 고르기'), async () => { if (view()?.stage === 'ready') await act({ type: 'spiritDone' }); place(); }], ['alt', t('조금 있다가'), () => { api.later = true; }]]); },
    open() { say([['naru', '됐다, 이어졌어요! 저 빛 너머가 숲의 심장이에요.'], ['naru', '저는 여기서 문을 지킬게요. 절대 무서워서 그러는 거 아니에요!']], [['go', t('들어가 볼게요'), async () => { await act({ type: 'spiritTold' }); enter(); }], ['alt', t('채비하고 올게요'), () => act({ type: 'spiritTold' })]]); },
    sync() { if (open) draw(); }, // 농장 소식이 올 때마다 모은 수를 새로
  });
}
