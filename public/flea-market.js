// 🧺 벼룩시장: 나루가 돗자리를 건네는 말, 물건을 올리는 판, 이웃이 두고 간 보따리를 푸는 장면. 무엇이 어디 있는지는 서버(state.flea)가 앎
import { t, tr } from './i18n.js';
import { talk } from './chief-map.js';
import { setHtmlKeepScroll } from './keep-scroll.js';
import { FLEA, TASTE } from './flea.js';
import { WAKE_FAST, wakeLeft } from './expedition.js';

const CALL = ['보스! 보관함 문이 안 닫혀요. 안 쓰시는 것 좀 보세요!', '이 돗자리에 내놔 보실래요? 이웃들이 자기 물건이랑 바꿔 갈 거예요!'];
const EMPTY = ['오늘은 뭘 내놓을까요?', '보스한텐 짐이어도 누구한텐 보물이래요!', '제가 손님인 척 서 있을까요? 그럼 줄이 생긴대요!'], WAIT = ['손님이 기웃거리고 있어요. 모르는 척하세요!', '깎아 달라고 하면 제가 막을게요!', '좋은 자리예요. 제가 새벽부터 맡아 놨거든요!'], BAG = ['보스, 보따리예요! 빨리 풀어 봐요!', '안 흔들어 봤어요. …한 번밖에요!'];
// 이웃마다 [물건을 보고, 보따리를 풀 때]
const SAY = {
  louis: ['이 물건… 제 식탁 옆자리를 비워 두길 잘했군요.', '빈손으로 갈 수는 없지요. 아끼던 것을 두고 갑니다.'], fire: ['이야, 이건 우리 가게에 딱이잖아!', '공짜는 싫어. 이거 받아 둬!'], yard: ['허, 이런 걸 내놨단 말인가? 내가 업어 가겠네!', '대신 우리 집 것도 하나 놓고 가네.'],
  dough: ['아이고, 이게 여기 있었네. 할미가 데려가마.', '할미가 아끼던 거란다. 잘 써 주렴.'], sweet: ['어머, 이거 너무 예뻐요! 진열대에 놓을래요.', '저도 예쁜 걸로 골라 왔어요. 마음에 드셨으면!'], lunch: ['아이들이 보면 소리부터 지르겠어요!', '아이들이랑 같이 골랐어요. 마음에 드세요?'],
  inn: ['하하! 손님방에 이게 빠져 있었소!', '답례요. 여행길에 얻은 것이지.'], market: ['오늘 첫 거래는 이거다! 내가 찜했어요.', '장사꾼은 셈이 정확하거든요. 자, 받아요!'], feast: ['와아! 이거 축제에 꼭 필요했어요!', '저희도 하나 남겨 둘게요. 짜잔!'],
  brew: ['창가 자리에 놓으면 손님들이 사진 찍겠는데요?', '커피값 대신이에요. 잘 어울릴 거예요.'], elder: ['허허, 이건 내 새 낮잠 자리에 놓으면 되겠구먼.', '늙은이 물건이라 냄새는 좀 나도 쓸 만하다네.'],
};
const GIFT = { stone: ['강화 원석', '<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="#3d2360" stroke-width="2.4" stroke-linejoin="round"><path fill="#a77bea" d="M20 4 34 15 28 34 H12 L6 15Z"/><path fill="#d9c0ff" d="M20 4 26 16 H14Z"/><path fill="#8655cf" d="M26 16 34 15 28 34 20 35Z"/><path fill="#c4a1f7" d="M14 16 H26 L20 35Z"/></g></svg>'],
  ticket: ['계절 티켓', '<svg viewBox="0 0 48 40" aria-hidden="true"><g stroke="#6b3f16" stroke-width="2.4" stroke-linejoin="round"><path fill="#ffe08a" d="M4 9 H44 V16 a4.500 4.500 0 0 0 0 9 V32 H4 V25 a4.500 4.500 0 0 0 0 -9Z"/><path d="M32 10 V31" stroke-dasharray="3 3" fill="none"/><circle cx="18" cy="20.500" r="6" fill="#f2894a"/></g></svg>'],
  map: ['고대 보물지도', '<svg viewBox="0 0 48 40" aria-hidden="true"><g stroke="#3a2210" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path fill="#f3e2b2" d="M4 9 16 5 32 9 44 5 V31 L32 35 16 31 4 35Z"/><path fill="none" stroke="#7a4a22" stroke-dasharray="3 4" d="M10 27 Q16 14 24 20 T36 16"/><path fill="none" stroke="#c8402c" stroke-width="3.4" d="M33 11 39 17 M39 11 33 17"/></g></svg>'] };

// thumb(id) → 물건 그림 <img> · name(id) → 물건 이름 · face(이웃 id) → [초상화 파일, 이름]
export function createFlea({ el, act, view, thumb, name, face, boosted, ai, sfx, close, hold, place, spot, sewn, coins, price, pay }) {
  let open = false, said = '', busy = false, page = 'mat'; const mine = () => !el().hidden && !el().classList.contains('out') && !!el().querySelector('.flea-sheet'); // 바깥을 눌러 닫혔거나 그새 다른 창이 떴으면 아님
  const any = (l) => l[Math.floor(Math.random() * l.length)];
  const mood = (v) => (v.slots.some((x) => x?.by) ? BAG : v.slots.some(Boolean) ? WAIT : EMPTY);
  const slot = (x, k) => (!x ? `<li class="fl-slot"><i>+</i></li>` : x.by ? `<li><button class="fl-slot bag" data-bag="${k}"><img src="/assets/props/flea-bag.webp" alt=""><img class="fl-face" src="/assets/portraits/${face(x.by)[0]}.webp" alt=""><b>${t('풀어 보기')}</b></button></li>`
    : `<li><button class="fl-slot full" data-back="${k}" title="${t('도로 넣기')}">${thumb(x.id)}<b>${name(x.id)}</b></button></li>`);
  const time = (v) => (v.left == null ? '' : `<p class="fl-time">🚶 ${t('다음 손님까지 {time}', { time: wakeLeft(v.left).map(([u, n]) => t(u, { n })).join(' ') })}${boosted() ? ` <em>⚡${ai()} ×${WAKE_FAST}</em>` : ''}</p>`);
  // 📖 손님 수첩: 이웃 11명 — 바꿔 가면서 알게 된 것만 적히고, 아직 모르는 이웃은 흐리게
  const book = (v) => `<ul class="fl-book">${Object.entries(TASTE).map(([k, x]) => { const l = [...x.love, ...x.like].filter((id) => v.known[k]?.includes(id)); return `<li${l.length ? '' : ' class="yet"'}><img class="fl-face" src="/assets/portraits/${face(k)[0]}.webp" alt=""><span><b>${face(k)[1]}</b><small>${l.length ? `♥ ${l.map(name).join(' · ')}` : '?'}</small></span></li>`; }).join('')}</ul>`;
  // 🧵 넓히기: 값과 넓히면 달라지는 것
  const gain = (a, b) => `${t('물건')} ${a.slots} → <b>${b.slots}</b> · ${t('한 번에 오는 손님')} ${a.come} → <b>${b.come}</b>`;
  const grow = (v) => { const to = FLEA.sizes[v.lv + 1]; return to ? `<div class="fl-grow">${thumb(to.id)}<span><b>${t('돗자리 넓히기')}</b><small>${gain(FLEA.sizes[v.lv], to)}</small></span><button data-grow${coins() >= to.cost ? '' : ' class="off"'}>${price(to.cost)}</button></div>` : ''; };
  const draw = (first, turned) => {
    const v = view(), box = el(); if (!v?.on) return shut(); const full = !v.slots.includes(null), can = Object.entries(v.can);
    const html = `<div class="card special chief-map spirit-sheet flea-sheet${first ? '' : ' on'}"><div class="person"><img src="/assets/portraits/errand.webp" alt=""></div><div class="body"><div class="who">${t('심부름꾼 나루')}</div><div class="say">${t(said)}</div>
      <section class="sq-paper"><button class="sq-x" data-x aria-label="${t('닫기')}">✕</button><div class="fl-tabs">${[['mat', '🧺', '벼룩시장'], ['book', '📖', '손님 수첩']].map(([k, i, n]) => `<button data-page="${k}"${k === page ? ' class="on"' : ''}>${i} ${t(n)}</button>`).join('')}</div><div class="fl-scroll">${page === 'book' ? book(v) : `<ul class="fl-mat s${v.lv}">${v.slots.map(slot).join('')}</ul>${time(v)}${grow(v)}
      <h4>${t('안 쓰는 물건')}</h4>${can.length ? `<div class="fl-shelf${full ? ' off' : ''}">${can.map(([id, n]) => `<button data-put="${id}"${full ? ' disabled' : ''}>${thumb(id)}<b>${name(id)}</b>${n > 1 ? `<i>${n}</i>` : ''}</button>`).join('')}</div>` : `<p class="fl-none">${t('보관함이 깨끗해요!')}</p>`}`}</div></section></div></div>`;
    if (!setHtmlKeepScroll(box, html, { reset: first || turned })) return; box.firstElementChild.onclick = press;
  };
  const press = async (e) => {
    e.stopPropagation(); const b = e.target.closest('button'); if (!b || busy) return; const { x, put, back, bag, page: to } = b.dataset; if (x != null) return shut(true); if (to) { if (to !== page) { page = to; sfx.plant?.(); draw(false, true); } return; } if (b.dataset.grow != null) { shut(true); return setTimeout(sew, 340); } if (bag != null) { shut(true); return setTimeout(() => unwrap(+bag), 340); }
    busy = true; const r = await act(put ? { type: 'fleaPut', id: put } : { type: 'fleaBack', k: +back }); busy = false; if (!r?.ok || !mine()) return; (put ? sfx.plant : sfx.tap || sfx.plant)?.(); said = any(mood(view())); draw();
  };
  const onKey = (e) => { if (!mine()) return shut(false); if (e.key === 'Escape') { e.stopPropagation(); shut(true); } };
  const shut = (go = true) => { if (!open) return; open = false; removeEventListener('keydown', onKey, true); delete el().dataset.h; if (go) close(); };
  const say = (lines, btns) => { hold(); delete el().dataset.h; talk(el(), { lines, btns, close, tap: () => sfx.plant?.(), pic: '' }); };
  const card = (pic, label, n = '') => `<div class="fl-gift"><span>${pic}</span><b>${label}</b>${n}</div>`;
  async function sew() { // 그 자리에서 넓어지거나, 좁으면 새 자리를 고르게
    const from = FLEA.sizes[view().lv], to = FLEA.sizes[view().lv + 1]; if (!(await pay(t('돗자리 넓히기'), gain(from, to), to.cost))) return ui.sheet(); // 그만두면 보던 창으로
    const r = await act({ type: 'fleaGrow', at: spot(to) }); if (!r?.ok) return;
    if (r.place) return say([{ by: 'naru', say: t('이렇게 넓은 걸 어디 펴죠? 보스가 골라 주세요!'), more: `<p class="fl-know">${gain(from, to)}</p>` }], [['go', t('자리 고르기'), () => place(to.id)]]);
    sfx.tada?.(); sewn(r.uid); setTimeout(() => say([{ by: 'naru', say: t('다 꿰맸어요! 제 소매까지 같이 꿰맨 것만 빼면요!'), more: `<p class="fl-know">${gain(from, to)}</p>` }], [['go', t('좋아요!'), () => setTimeout(() => ui.sheet(), 340)]]), 1900);
  }
  function unwrap(k) { // 이웃이 물건을 보고 한마디 → 보따리를 풂
    const x = view()?.slots[k]; if (!x?.by) return; const f = face(x.by);
    say([{ face: f, say: t(SAY[x.by][0]), more: card(thumb(x.id), name(x.id)) }], [['go', `🎁 ${t('보따리 풀기')}`, async () => { const r = await act({ type: 'fleaOpen', k }); if (r?.ok) setTimeout(() => reveal(r, f), 340); }]]);
  }
  function reveal({ gift: g, item, fresh, by }, f) {
    const [pic, label] = g.k === 'decor' ? [thumb(g.id), name(g.id)] : g.k === 'crop' ? [`<img src="/assets/sprites/crop-${g.id}-4.svg" alt="">`, tr(`특등급 ${g.crop}`)] : [GIFT[g.k][1], t(GIFT[g.k][0])]; sfx.tada?.();
    const more = `${card(pic, label, g.n > 1 ? `<i>×${g.n}</i>` : g.star ? `<i>${'★'.repeat(g.star)}</i>` : '').replace('fl-gift', 'fl-gift won')}${fresh ? `<p class="fl-know">📖 ${t('손님 수첩에 적었어요')} — ${f[1]} ♥ ${name(item)}</p>` : ''}`, left = view()?.slots.findIndex((x) => x?.by) ?? -1;
    say([{ face: f, say: t(SAY[by][1]), more }], [['go', t('고마워요!'), left >= 0 ? () => setTimeout(() => unwrap(left), 340) : null]]);
  }
  const ui = {
    call(later) { say(CALL.map((x) => ({ by: 'naru', say: t(x) })), [['go', t('자리 고르기'), async () => { const r = await act({ type: 'fleaAsk' }); if (r?.ok) place(FLEA.id); }], ['alt', t('조금 있다가'), later]]); },
    sheet() { const v = view(); if (!v?.on) return; hold(); open = true; page = 'mat'; said = any(mood(v)); addEventListener('keydown', onKey, true); const box = el(); box.classList.remove('out'); delete box.dataset.h; draw(true); box.hidden = false; },
    press() { const k = view()?.slots.findIndex((x) => x?.by) ?? -1; return k >= 0 ? unwrap(k) : this.sheet(); }, // 돗자리를 누르면: 보따리가 있으면 바로 풀고, 없으면 물건 올리는 판
    sync() { if (open && !busy) mine() ? draw() : shut(false); },
  };
  return ui;
}
