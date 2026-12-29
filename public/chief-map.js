// 👴 촌장 할아버지가 농장에 찾아와 보물지도 이야기를 들려주는 장면
//  chiefInvite: 자기 낡은 지도를 건넴 (발굴지를 짓자마자 한 번 · 수락하면 별 0 원정으로)
//  chiefMoss: 이끼 숲이 처음 열렸을 때 세 마디: 다음 층은 심장 나무 아래 · 숲 · 펫 집을 옮겨 보라고
//  chiefForest: 이끼 숲의 나무·버섯을 베거나 개울을 메우려는 순간, 손을 대기 전에 한마디
//  chiefKeep: 발굴지를 짓기 전에 지도를 얻을 때마다 잘 모아 두라고 한마디 (처음엔 세 마디)
import { t } from './i18n.js';

const LINES = ['드디어 발굴지를 세웠구먼! 그런데 자네, 이런 이야기 들어 봤나?', '땅을 파다 보면 유물 사이에서 고대 보물지도가 나올 때가 있다네. 펫들과 함께 보물을 찾아 떠나는 지도지.', '마침 내게도 낡은 지도가 한 장 있는데… 어떤가, 펫들을 데리고 가서 한번 확인해 보겠나?'];
const MAP = `<svg class="cm-map" viewBox="0 0 150 110" aria-hidden="true"><g stroke="#3a2210" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path fill="#f3e2b2" d="M10 20 L46 8 L98 20 L140 8 L140 88 L98 101 L46 88 L10 101 Z"/><path stroke="rgba(70,40,14,.3)" stroke-width="3" d="M46 10 V87 M98 21 V99"/>
  <path stroke="#7a4a22" stroke-width="4.5" stroke-dasharray="6 8" d="M24 80 Q40 40 64 60 T104 48"/><path stroke="#c8402c" stroke-width="7" d="M108 34 L126 52 M126 34 L108 52"/><path fill="#8fb95a" stroke-width="3.5" d="M24 44 q8 -20 16 0 z M66 36 q7 -18 14 0 z"/></g></svg>`;

// 그동안 모아 둔 지도가 있으면
const READY = ['드디어 발굴지를 세웠구먼! 그동안 모아 둔 보물지도가 {n}장이지?', '떠나기 전에 내 낡은 지도로 먼저 손을 풀어 보는 게 어떤가? 펫들을 데리고 다녀오게!'];
const KEEP = ['오호, 그건 고대 보물지도 아닌가! 펫들과 함께 보물을 찾아 떠나는 지도라네.', '아직은 때가 아닐세. 레벨 {lv}에 유적 발굴지를 세우면 떠날 수 있으니, 그때까지 잘 모아 두게!', '그동안 펫들과 정을 쌓아 두게나. 하트 다섯 개가 찬 녀석들만 따라나선다네.'];
const KEEP_NOW = '유적 발굴지를 세우면 떠날 수 있으니, 그때까지 잘 모아 두게!';
const MORE = ['또 한 장 구했구먼! 벌써 {n}장일세. 떠날 날이 기다려지는구먼.', '허허, 지도가 {n}장이라! 발굴지를 세우는 날엔 바빠지겠어.', '{n}장째로군! 펫들도 잘 돌봐 두게나. 하트를 가득 채운 녀석들이 따라나설 걸세.'];

export function chiefInvite(el, { maps = 0, go, later, ...on }) {
  talk(el, { ...on, lines: (maps ? READY : LINES).map((x) => t(x, { n: maps })), btns: [['go', `🗺️ ${t('가 보겠습니다!')}`, go], ['alt', t('나중에 갈게요'), later]] });
}
export function chiefKeep(el, { n, first, lv, ready, ...on }) {
  const lines = first ? [t(KEEP[0]), ready ? t(KEEP_NOW) : t(KEEP[1], { lv }), t(KEEP[2])] : [t(MORE[n % MORE.length], { n })];
  talk(el, { ...on, lines, btns: [['go', t('잘 모아 둘게요!'), null]] });
}
const MOSS = ['허허, 저 나무가 문이었구먼! 아래로도 한참 더 이어진다던데.', '여긴 이끼 숲이라네. 숲의 힘이 서린 땅이지.', '펫 집을 이끼 숲으로 옮겨 보게. 원정에서 체력과 힘이 세질 걸세!']; // 말하는 동안 화면이 심장 나무에서 농장의 마을회관까지 옮겨 감 (scene.glideHome)
export function chiefMoss(el, { done, ...on }) {
  talk(el, { ...on, lines: MOSS.map((x) => t(x)), btns: [['go', t('옮겨 볼게요!'), done]], pic: '<img class="cm-map" src="/assets/props/moss-land.webp" alt="">' });
}
// [말, 그대로 두기, 그래도 하기, 돌아서며 하는 말, 말 아래 한 줄 더]
const FOREST = {
  tree: ['그 그늘이 내 낮잠 자리였는데… 아닐세, 베게. 베어.', '그늘은 남겨 둘게요', '영영 벨래요', '백 년 뒤에나 다시 눕겠구먼.', '한번 베면 다시는 이렇게 못 만드는 거, 알지?'],
  brook: ['메우는 건 공짜지. 되살리는 건… 나는 소를 세 마리 팔았다네.', '소는 지킬래요', '그래도 메울래요', '자네 소한테는 내가 잘 말해 두겠네.'],
};
export function chiefForest(el, { kind, img, keep, go, ...on }) {
  const [say, stay, cut, bye, also] = FOREST[kind].map((x) => t(x));
  return talk(el, { ...on, lines: [also ? `${say}<br>${also}` : say], pic: img ? `<img class="cm-map cm-shroom" src="${img}" alt="">` : '', btns: [['go', stay, keep], ['alt', cut, go, bye]], esc: 0 });
}
// 한마디씩 넘기고 마지막에 그림과 버튼. Esc 는 esc 번째 버튼과 같음 (없으면 마지막). 버튼에 넷째 값이 있으면 누른 뒤 그 말을 남기고 감. 돌려주는 함수 = 아무것도 안 고르고 닫기
// 한마디는 글이거나 { by: 'naru', say, more } — by: 말하는 이 (안 적으면 촌장) · face: [초상화, 이름] 이면 그 이웃 · more: 말풍선 아래에 붙일 것
const FACES = { chief: ['chief', '촌장 할아버지'], naru: ['errand', '심부름꾼 나루'] };
export function talk(el, { lines, btns, close, tap, pic = MAP, esc = btns.length - 1 }) {
  let i = 0; const at = (n) => { const L = lines[n], [img, who] = L?.face || FACES[L?.by || 'chief']; return { img, who, say: L?.say ?? L, more: L?.more || '' }; };
  const draw = () => { // keep-scroll-ok: 짧은 말풍선이라 스크롤이 없음
    const last = i === lines.length - 1, L = at(i);
    el.innerHTML = `<div class="card special chief-map${i && at(i - 1).img === L.img ? ' on' : ''}"><div class="person"><img src="/assets/portraits/${L.img}.webp" alt="">${last ? pic : ''}</div>
      <div class="body"><div class="who">${t(L.who)}</div><div class="say">${L.say}</div>${L.more}
      ${last ? `<div class="btns">${btns.map(([k, label], n) => `<button class="pbtn ${k}" data-cm="${n}">${label}</button>`).join('')}</div>` : `<button class="cm-next" data-cm="next" aria-label="${t('다음')}">▼</button>`}</div></div>`;
    el.firstElementChild.onclick = (e) => {
      e.stopPropagation(); const k = e.target.closest('[data-cm]')?.dataset.cm;
      if (!last) { i++; tap?.(); return draw(); } if (k) end(btns[+k]);
    };
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(btns[esc]); } else if ((e.key === 'Enter' || e.key === ' ') && i < lines.length - 1) { e.preventDefault(); e.stopPropagation(); i++; tap?.(); draw(); } };
  const end = ([, , f, bye] = []) => {
    removeEventListener('keydown', onKey, true); if (!bye) { close(); return f?.(); }
    f?.(); el.querySelector('.say').textContent = bye; el.querySelector('.btns').remove(); el.querySelector('.cm-shroom')?.remove(); const card = el.firstElementChild; card.classList.add('on'); card.onclick = close; setTimeout(() => { if (el.firstElementChild === card) close(); }, 2200); // 그새 다른 창이 떴으면 그대로 둠
  };
  addEventListener('keydown', onKey, true); el.classList.remove('out'); draw(); el.hidden = false; return () => end();
}
