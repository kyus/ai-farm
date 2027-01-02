import { t, tr, getLang, initLang, setLang, spoken } from './i18n.js';
initLang(); // 다른 모듈이 문장을 만들기 전에 언어부터 (저장한 선택 → 브라우저 언어)
import { createDiary, paintCrayon } from './diary.js';
import { FOUR_WAY, nextTurn } from './turns.js';
import { Music } from './music.js';
import { HEART_LINES, SPECIAL_LINES, GUEST_LINES } from './villager-lines.js';
import { SEASONS, SEASON_INFO, SNOWMAN_KINDS, currentSeason } from './season.js';
import { FISH_KINDS, FISH_BY_ID, FISH_RARITY, FISH_WHEN, fishWhen } from './fish.js';
import { CONSTELLATION, CONSTELLATIONS } from './stars.js';
import { RELIC } from './relics.js';
import { relicBookBody, relicFig, relicPips, fxText } from './relicbook.js';
import { createDigBoard } from './dig-board.js';
import { createSkyBoard } from './sky-board.js';
import { createFishBoard } from './fish-board.js';
import { openPrint, printOpen } from './fish-print.js';
import { kindOf, printId } from './fish-fight.js';
import { constellationSvg, starBookBody } from './starbook.js';
import { Sfx, TripSfx } from './sfx.js';
import { setHtmlKeepScroll } from './keep-scroll.js';
import { cellMark, keepStep, TOOLS, TOOL, toolLock, toolMark, toolAllCost, sprGain, fieldPlots as plotsOfField, fertPlan } from './field-tools.js';
import { createExpedition } from './exp-ui.js';
import { THEMES as EXP_STAGES, skillWith, growSum, growPct } from './expedition.js';
import { legendGrow } from './legend-glow.js';
import { chiefInvite, chiefKeep, chiefMoss, chiefForest } from './chief-map.js';
import './click-rescue.js'; // 누르는 사이 다시 그려져 바뀐 단추도 클릭되게
// 자주(약 1초) 다시 그리는 칸: 내용이 그대로면 새로 쓰지 않음 — 단추가 그대로 남아 마우스 올림 표시가 깜빡이지 않고 누르는 중에도 안 바뀜.
// 다른 곳이 그 칸을 직접 고쳐 썼으면(첫 자식이 바뀜) 같은 내용이어도 다시 씀
function paint(el, html) {
  if (el._h === html && el._f === el.firstChild) return false;
  el.innerHTML = html; // keep-scroll-ok: 스크롤 칸이 없는 줄·칩·창고 패널 (내용이 바뀔 때만 씀)
  el._h = html; el._f = el.firstChild;
  return true;
}
import { PEN_KINDS } from './pens.js';
import { layGround } from './grounds.js';
import { inMossLand, mossGround } from './frontier.js';
const sfx = new Sfx();
import { Scene, WIDE_BRUSH, BRUSH_SIZES, EDGE_BRUSH, BRIDGE_BRUSH, RAIL_BRUSH, RAIL_THEMES, decorThumb, decorTier, buildingSrc, BLD_TIERS, BRUSHES, DECOR_SIZES, SIZE_SCALES, SIZE_DEFAULT, footOf, PASS_UNDER, decorRest, nextCropOf, treatOf, PETS } from './scene.js';
import { landName } from './land-map.js';
import { createSpirit } from './spirit-quest.js';
import { createFlea } from './flea-market.js';
import { FLEA, isMat } from './flea.js';
import { rideOut } from './mount.js';

const $ = (id) => document.getElementById(id);
// index.html 에 적힌 글자(한국어 원문)를 고른 언어로: 글자 조각·title 등은 그대로 사전에서 찾고,
// 안에 <b> 같은 꾸밈이 섞인 문장은 data-i18n-html 로 표시해 통째로 바꿈
function translateStatic() {
  if (getLang() === 'ko') return;
  const has = (s) => /[가-힣]/.test(s);
  const walk = (el) => {
    for (const a of ['title', 'aria-label', 'alt', 'placeholder']) { const v = el.getAttribute(a); if (v && has(v)) el.setAttribute(a, tr(v.trim())); }
    if (el.hasAttribute('data-i18n-html')) { el.innerHTML = tr(el.innerHTML.trim()); return; }
    for (const n of el.childNodes) {
      if (n.nodeType === 1) walk(n);
      else if (n.nodeType === 3 && has(n.nodeValue)) { const k = n.nodeValue.trim(); n.nodeValue = n.nodeValue.replace(k, tr(k)); }
    }
  };
  walk(document.body);
}
translateStatic();
// 언어 바꾸기: 버튼에는 🌐 + 지금 언어(사이트 언어 선택의 흔한 모양), 마우스를 올리면 무엇으로 바뀌는지. 바꾸면 새로 불러 모든 글자를 다시 그림
for (const b of $('lang-pick').querySelectorAll('button')) { b.classList.toggle('on', b.dataset.lang === getLang()); b.addEventListener('click', () => { if (b.dataset.lang === getLang()) return; setLang(b.dataset.lang); location.reload(); }); }
let state = null;
let selectedCrop = localStorage.getItem('selectedCrop') || 'carrot';
let fieldTool = null; // 🧰 손에 든 농기구 (field-tools.js TOOLS 의 id) → 밭을 누르면 그 4×4 를 통째로 돌봄
let plantMode = null; // 🌱 심기 모드: 씨앗 칸을 누르면 그 작물 → 밭 구획을 누르면 그 4×4 가 앞으로 그 작물
let hoverPlot = null;
let hoverPet = null;
let hoverBoard = false;
let hoverPos = [0, 0];

// 큰 수 줄여 쓰기: 반올림하면 5,992,783 이 6.0M 으로 보여 6M 짜리를 살 수 있는 것처럼 보임 → 소수 첫째 자리에서 버림 (5.9M)
const fmt = (n) => {
  n = Math.floor(n);
  if (n >= 1e9) return (Math.floor(n / 1e8) / 10).toFixed(1) + 'B';
  if (n >= 1e6) return (Math.floor(n / 1e5) / 10).toFixed(1) + 'M';
  if (n >= 1e4) return (Math.floor(n / 1e2) / 10).toFixed(1) + 'k';
  return n.toLocaleString();
};
// 사기 버튼 값: 값은 딱 떨어지는 수라 '.0' 을 뺌 (200.0k → 200k — 좁은 버튼 밖으로 넘치지 않게)
const fmtCost = (n) => fmt(n).replace(/\.0(?=[kMB]$)/, '');
const fmtTime = (s) => {
  s = Math.ceil(s);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
};
const clock = (at) => new Date(at).toLocaleTimeString(getLang() === 'ko' ? 'ko-KR' : 'en-US', { hour12: false });
const cropOf = (id) => state.crops.find((c) => c.id === id);
// 🧪 이 칸에 다음 비료 한 번 값 (줄 때마다 fertRepeat 배 · ✨ 특등급 칸은 premiumFert 배) — 서버 fertCostAt 과 같음
const fertNeed = (p, c) => c.fert * (state.fertRepeat || 3) ** (p.fed | 0) * (p.premium ? state.premiumFert || 10 : 1);

// 이모지 대신 상단 바와 같은 아이콘 이미지로 (코인·햇빛·물·비료)
const ICON_OF = { '🪙': 'coin', '☀': 'sun', '💧': 'water', '🧪': 'fert' };
// 글자 속 자원 이모지 → 아이콘 그림. 태그 안(title 같은 속성)은 건드리지 않음 (속성 안에 <img> 가 들어가면 HTML 이 깨짐)
const iconize = (html) => html.replace(/(<[^>]*>)|🪙|☀\uFE0F?|💧|🧪/gu, (m, tag) => tag || `<img class="ic" src="/assets/sprites/icon-${ICON_OF[m[0] === '☀' ? '☀' : m]}.svg" alt="">`);

function toast(text, ms = 2200) {
  const el = $('toast');
  el.innerHTML = iconize(text);
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), ms);
}

async function act(action) {
  return (await actResult(action)).ok;
}
// act 와 같지만 서버 응답 전체를 돌려줌 (얻은 애정·선물 등)
async function actResult(action, onFail = toast) {
  const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) }).then((r) => r.json());
  if (!r.ok) onFail(r.msg ? tr(r.msg) : r.error);
  else guideMine.add(action.type);
  update(r.state);
  return r;
}

// 🎄 눈꽃 트리 밑 선물 상자: 열면 그 자리에서 반짝 + 받은 것이 떠오름
let giftBusy = false;
async function openTreeGift(g) {
  if (giftBusy) return;
  giftBusy = true;
  const r = await actResult({ type: 'openTreeGift', uid: g.uid }).finally(() => { giftBusy = false; });
  if (!r.ok) return;
  const E = r.star && EXP_STAGES[r.theme], pop = scene.giftFx(g.x, g.y + 8, `🎁 +${fmtCost(r.coins)}🪙 🧪+${r.fert}`, r.star ? { star: r.star, place: E ? `${E.emoji} ${t(E.name)}` : t('고대 보물지도') } : null);
  if (!r.star) return sfx.giftOpen?.();
  // 🗺️ 지도가 든 상자: 덜컹(두 번) → 펑 → 다 펼쳐질 때 짠 + 알림
  for (const [ms, f] of [[60, 'knock'], [420, 'knock'], [pop * 1000, 'giftOpen'], [pop * 1000 + 1200, 'tada']]) setTimeout(() => sfx[f]?.(), ms);
  setTimeout(() => toast(t(gotMap(), { n: '★'.repeat(r.star) + mapPlace(r.theme) })), pop * 1000 + 1500);
}

// ---------- 반려동물: 클릭하면 쓰다듬기(선물이 있으면 먼저 받기) + 작은 카드(하트·간식) ----------
// 집 uid → { name, pet(시트 이름), love, hearts, gift, treatIn }
function petInfo(uid) {
  const d = state?.decor.find((x) => x.uid === uid) || state?.treePets?.find((x) => x.uid === uid); // 🌳 세계수 전설 동물
  const c = d && state.decorCatalog.find((x) => x.id === d.id);
  const p = state?.pets?.[uid];
  return c?.pet && p ? { uid, kind: c.petName, pet: c.pet, ...p, name: p.name || c.petName } : null;
}
// 꾸미기 하나가 하는 일 한 줄: 효과 글, 효과가 없으면 일꾼이 그걸로 하는 일 (앉기·낮잠·지나다니기), 그것도 없으면 ''
function decorUse(d) {
  const rest = decorRest(d.id);
  return d.perk ? tr(d.perk) : rest === 'lie' ? t('😴 쉬는 일꾼이 와서 낮잠을 자요') : rest ? t('🪑 쉬는 일꾼이 와서 앉아 쉬어요')
    : PASS_UNDER.has(d.id) ? t('🚶 일꾼이 아치 밑으로 지나다녀요') : '';
}
const heartsHtml = (n) => `<span class="hearts">${'♥'.repeat(n)}<i>${'♥'.repeat(5 - n)}</i></span>`;
let petCardUid = null, petCardHome = false; // 펫집을 눌러 연 카드면 🐾 펫 보기 버튼
// 하트 단계마다 열리는 것 (잠긴 건 흐리게)
function petPerksHtml(p) {
  const at = state.petHeartsAt, sp = p.pet.split('-')[0];
  const rows = [
    [at.joy, t('쓰다듬으면 폴짝폴짝 기뻐해요')],
    [at.buddy, t('쉬는 일꾼 옆에 와서 같이 쉬어요')],
    [at.name, t('이름 지어 주기')],
    ...(state.petSkills[p.pet] || state.petSkills[sp] ? [[at.skill, skillWith(sp, tr(state.petSkills[p.pet] || state.petSkills[sp]), p.grow) + (p.boost ? ` <b>♨️ ×${state.capyBoost.x}</b>` : ''), false]] : []),
    ...(p.land ? [[at.skill, `🍄 ${t('집이 이끼 숲에 있어요')} · ${t('체력·힘')} +${growPct(p.land)}%`, true]] : []),
    ...(p.grow ? [[at.skill, `${{ 'fox-fire': '🔥', 'snow-scale': '❄️' }[legendGrow(p.pet).id]} ${t(legendGrow(p.pet).name)} ×${p.grow} · ${t('체력·힘·재주')} +${growPct(growSum(p.grow))}%`, true]] : []),
    ...(p.pals?.length ? [[at.skill, `♨️ ${t('지금 힘을 받는 친구: {who}', { who: p.pals.map((u) => esc(petInfo(u)?.name || '')).filter(Boolean).join(' · ') })}`]] : []),
    ...(state.decor.some((d) => d.id === 'dig-site') ? [[at.skill, `🗺️ ${t('보물지도 원정에 함께 가요')}`, p.trip]] : []), // 한 번 채우면 하트가 줄어도 그대로
  ];
  return `<ul class="perks">${rows.map(([h, text, open]) => `<li class="${open || p.hearts >= h ? 'on' : ''}"><span class="need">♥${h}</span>${text}</li>`).join('')}</ul>`;
}
function renderPetCard(x, y) {
  const card = $('pet-card'), p = petCardUid != null && petInfo(petCardUid);
  if (!p) { card.hidden = true; petCardUid = null; return; }
  if (x == null && card.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // 이름을 쓰는 중엔 다시 그리지 않음
  // 💗 다음 하트까지: 애정 막대(뒤 하트일수록 더 필요)와, 남은 만큼이면 간식·쓰다듬기 몇 번인지 ('애정'이 뭔지 막대로 보이게).
  // 애정은 하루에 petLovePerDay 까지만 오르므로, 오늘 남은 양으로 모자라면 며칠 걸리는지
  const tl = state.petTreatLove || 12, pl = state.petPatLove || 4, cap = state.petLovePerDay || 40;
  const span = p.heartTo - p.heartFrom, got = Math.min(span, Math.max(0, p.love - p.heartFrom)), need = span - got, room = p.loveRoom ?? cap;
  const treatIc = { fish: '🐟', carrot: '🥕', bone: '🦴', seed: '🌻' }[treatOf(p.pet)];
  const how = !room ? t('🌙 오늘 오를 애정은 다 채웠어요 — 내일 또 돌봐 주세요')
    : need > room ? t('애정은 하루에 {cap}까지 올라요 — 이 하트까지 {d}일쯤 더 돌봐 주세요', { cap, d: `<b>${1 + Math.ceil((need - room) / cap)}</b>` })
    : t('{treat} 간식 {a}번이나 ✋ 쓰다듬기 {b}번이면 하트가 하나 늘어요 (쓰다듬기는 15초에 한 번씩)', { treat: treatIc, a: `<b>${Math.ceil(need / tl)}</b>`, b: `<b>${Math.ceil(need / pl)}</b>` });
  const bond = p.hearts < 5
    ? `<div class="bond"><div class="bond-h"><span>${t('💗 다음 하트까지')}</span><span>${t('애정 {a} / {b}', { a: got, b: span })}</span></div>
      <div class="bond-bar"><i style="width:${(got / span) * 100}%"></i></div>
      <div class="bond-tip">${how}</div>
      <div class="bond-day">${t('{treat} 간식 +{a} · ✋ 쓰다듬기 +{b} · 오늘 더 오를 수 있는 애정 {n}', { treat: treatIc, a: tl, b: pl, n: room })}</div></div>`
    : `<div class="bond max"><div class="bond-h"><span>💗 ${t('최고로 친해요!')}</span></div><div class="bond-bar"><i style="width:100%"></i></div></div>`;
  const wait = p.treatIn > 0 ? t(' ({m}분 뒤)', { m: Math.ceil(p.treatIn / 60_000) }) : '';
  const canName = p.hearts >= state.petHeartsAt.name;
  if (x != null) card._h = null; // 새로 열 때는 늘 새로 그림
  // 상태가 올 때마다(약 1초) 불리므로 바뀐 때만 씀 — 누르는 사이 단추가 새것으로 바뀌면 클릭이 씹힘. data-uid: 이름·하트가 똑같은 두 마리도 다른 카드로
  const drawn = paint(card, iconize(`<img class="face" data-uid="${esc(String(p.uid))}" src="/assets/props/pet-${p.pet}-face.webp" alt="">
    <div class="info"><b>${esc(p.name)}</b>${p.name !== p.kind ? `<span class="pet-kind">${tr(p.kind)}</span>` : ''}${heartsHtml(p.hearts)}</div>
    <div class="acts"><button class="pbtn treat" ${p.treatIn > 0 || state.coins < state.petTreatCost ? 'disabled' : ''}>${treatIc} ${t('간식')} ${state.petTreatCost}🪙${wait}</button>
    ${petCardHome ? `<button class="pbtn alt see" title="${t('지금 이 펫이 있는 곳으로 가서 따라가요 (화면을 끌면 그만)')}">🐾 ${t('펫 보기')}</button>` : ''}</div>
    ${bond}
    <div class="pet-more">${petPerksHtml(p)}
      ${canName ? `<form class="pet-name"><input maxlength="10" placeholder="${t('이름 짓기')}" value="${p.name !== p.kind ? esc(p.name) : ''}" /><button class="pbtn alt">${t('저장')}</button></form>` : ''}</div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`));
  if (!drawn) return;
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closePetCard(); };
  const see = card.querySelector('.see');
  if (see) see.onclick = (e) => {
    e.stopPropagation();
    const uid = p.uid;
    closePetCard();
    if (!scene.focusPet(uid)) toast(t('🐾 {name}이(가) 지금 화면에 없어요 (집 안에서 쉬는 중일 수 있어요)', { name: esc(p.name) }));
  };
  const form = card.querySelector('.pet-name');
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const r = await actResult({ type: 'namePet', uid: p.uid, name: form.querySelector('input').value });
    if (r.ok) { form.querySelector('input').blur(); scene.petReact(p.uid, 'pat'); }
    renderPetCard();
  };
  card.querySelector('.treat').onclick = async (e) => {
    e.stopPropagation();
    const r = await actResult({ type: 'treatAnimal', uid: p.uid });
    if (r.ok) scene.petReact(p.uid, 'treat');
    renderPetCard();
  };
  if (x == null) return; // 상태가 바뀌어 내용만 다시 그림
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 260)}px`;
  card.style.top = `${Math.max(8, y - 90)}px`;
  hidePetCardLater(5000);
}
function closePetCard() {
  clearTimeout(hidePetCardLater.t);
  $('pet-card').hidden = true;
  petCardUid = null;
  petCardHome = false;
}

// ---------- 🐾 내 펫 목록 (상단 버튼): 누르면 그 펫집으로 이동 → 펫집을 누르면 카드의 🐾 펫 보기 ----------
const myPets = () => Object.keys(state?.pets || {}).map((uid) => petInfo(isNaN(uid) ? uid : Number(uid))).filter(Boolean)
  .sort((a, b) => b.hearts - a.hearts || b.love - a.love || a.name.localeCompare(b.name));
function renderPetsBtn() {
  const n = myPets().length, b = $('pets-btn');
  b.hidden = !n;
  const put = (el, v) => { if (el.textContent !== String(v)) el.textContent = v; }; // 1초마다 불리므로 바뀐 때만 씀
  put(b.querySelector('b'), n);
  // 🎁 선물을 들고 기다리는 펫 수 (점만으론 뜻을 몰라 개수로 · 목록에서 한 번에 받음)
  const gifts = myPets().filter((p) => p.gift).length;
  let g = b.querySelector('.gift');
  if (gifts && !g) { g = document.createElement('span'); g.className = 'gift'; b.append(g); }
  if (g) { g.hidden = !gifts; put(g, `🎁${gifts}`); }
  b.title = gifts ? t('선물을 들고 기다리는 펫 {n}마리 — 목록에서 한 번에 받을 수 있어요', { n: gifts }) : t('내 펫 목록 — 누르면 그 펫집으로 가요');
  if (!$('pet-list').hidden) renderPetList();
}
// 상태가 올 때마다(약 1초) 불리므로 setHtmlKeepScroll: 내용이 그대로면 다시 그리지 않고, 바뀌어도 보던 스크롤 자리는 그대로
function renderPetList() {
  const el = $('pet-list'), list = myPets(), gifts = list.filter((p) => p.gift).length;
  const html = iconize(`<div class="pl-head"><b>🐾 ${t('내 펫 {n}마리', { n: list.length })}</b><span class="muted">${t('누르면 그 펫집으로 가요')}</span><button class="close" title="${t('닫기 (Esc)')}">×</button></div>
    ${gifts ? `<button class="pbtn pl-all">${t('🎁 선물 {n}개 모두 받기', { n: gifts })}</button>` : ''}
    <div class="pl-rows">${list.map((p) => `<button class="pl-row" data-uid="${esc(String(p.uid))}"><img src="/assets/props/pet-${p.pet}-face.webp" alt="">
      <span class="pl-name"><b>${esc(p.name)}</b>${p.name !== p.kind ? ` <span class="muted">(${tr(p.kind)})</span>` : ''}</span>${heartsHtml(p.hearts)}${p.gift ? `<span class="pl-gift" title="${t('선물을 들고 기다려요')}">🎁</span>` : ''}</button>`).join('')}</div>`);
  if (!setHtmlKeepScroll(el, html)) return;
  el.querySelector('.close').onclick = closePetList;
  const all = el.querySelector('.pl-all');
  if (all) all.onclick = async () => {
    all.disabled = true;
    // 날아갈 출발점은 누르기 전의 🎁 자리 (받고 나면 이 버튼이 사라져 줄이 위로 올라감)
    const from = new Map([...el.querySelectorAll('.pl-row')].filter((row) => row.querySelector('.pl-gift'))
      .map((row) => [row.dataset.uid, row.querySelector('.pl-gift').getBoundingClientRect()]));
    hudShow = { coins: state.coins, fert: state.res.fert };
    const r = await actResult({ type: 'collectAllGifts' });
    if (!r.ok) { hudShow = null; renderHud(); all.disabled = false; return; }
    giftRain(r, from);
  };
  for (const r of el.querySelectorAll('.pl-row')) r.onclick = () => {
    const u = r.dataset.uid, uid = isNaN(u) ? u : Number(u);
    closePetList();
    scene.focusPetHome(uid);
  };
}
// 🎁 선물 모두 받기 효과: 펫마다 차례로 — 목록의 🎁 자리에서 🪙·🧪 가 톡 튀어 상단 칸으로 날아가 꽂히고(찰랑, 점점 높게),
// 그 칸이 통 튀며 숫자가 꽂힌 만큼 올라감. 화면에 있는 그 펫은 기뻐하고 머리 위로 받은 것이 떠오름. 끝나면 합계 알림
const GIFT_GAP_MS = 130, GIFT_FLY_MS = 650;
function giftRain(r, from) {
  r.each ||= []; // 예전 서버(펫별 내역 없음)여도 합계 알림까지는 그대로
  const dest = { coins: $('coins').closest('.res'), fert: $('fert').closest('.res') };
  r.each.forEach((e, i) => setTimeout(() => {
    const label = [e.coins && `+${fmt(e.coins)}🪙`, e.fert && `+${fmt(e.fert)}🧪`, e.water && `+${fmt(e.water)}💧`, e.item && '✨'].filter(Boolean).join(' ');
    scene.petGiftFx(e.uid, label);
    const kind = e.coins ? 'coins' : e.fert ? 'fert' : null, src = from.get(String(e.uid));
    const land = () => {
      if (hudShow) { hudShow.coins += e.coins; hudShow.fert += e.fert; }
      renderHud();
      sfx.coin?.(0, Math.min(1.5, 1 + i * 0.04));
      if (!kind) return;
      dest[kind].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      hudPop(dest[kind], `+${fmt(e[kind])}`); // 코인이 커서 줄여 쓴 숫자(465.7M)는 160 이 더해져도 안 바뀌어 보임 → 칸 아래로 받은 수가 떠오름
    };
    if (src && kind) flyIcon(src, dest[kind], kind === 'coins' ? 'coin' : 'fert', land);
    else setTimeout(land, GIFT_FLY_MS);
  }, i * GIFT_GAP_MS));
  setTimeout(() => {
    hudShow = null;
    renderHud();
    const items = r.items.map((id) => `✨ ${tr(state.decorCatalog.find((d) => d.id === id)?.name || id)}`);
    const parts = [r.coins && `+${fmt(r.coins)}🪙`, r.fert && `+${fmt(r.fert)}🧪`, r.water && `+${fmt(r.water)}💧`, ...items].filter(Boolean);
    toast(t('🎁 선물 {n}개를 받았어요: {list}', { n: r.n, list: parts.join(' · ') }) + (items.length ? t(' (✨ 장식은 🔨 꾸미기 보관함에)') : ''), 4000);
  }, Math.max(0, r.each.length - 1) * GIFT_GAP_MS + GIFT_FLY_MS + 150);
}
// 상단 자원 칸 바로 아래에 '+160' 이 톡 떠올랐다 사라짐
function hudPop(slot, text) {
  const r = slot.getBoundingClientRect(), el = document.createElement('div');
  el.className = 'hud-pop';
  el.textContent = text;
  Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.bottom - 4}px` });
  document.body.append(el);
  el.animate([
    { transform: 'translate(-50%, 6px) scale(.7)', opacity: 0 },
    { transform: 'translate(-50%, 0) scale(1.1)', opacity: 1, offset: 0.2 },
    { transform: 'translate(-50%, -6px) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'translate(-50%, -12px) scale(1)', opacity: 0 },
  ], { duration: 900, easing: 'ease-out' }).onfinish = () => el.remove();
}
// 아이콘 하나가 from(사각형)에서 톡 튀어 올랐다가 to(요소) 가운데로 휘어 날아가 꽂힘
function flyIcon(from, to, icon, done) {
  const t = to.getBoundingClientRect(), x0 = from.left + from.width / 2, y0 = from.top + from.height / 2;
  const dx = t.left + t.width / 2 - x0, dy = t.top + t.height / 2 - y0;
  const el = document.createElement('img');
  el.src = `/assets/sprites/icon-${icon}.svg`;
  el.className = 'fly-icon';
  Object.assign(el.style, { left: `${x0 - 11}px`, top: `${y0 - 11}px` });
  document.body.append(el);
  const a = el.animate([
    { transform: 'translate(0, 0) scale(.4)', opacity: 0 },
    { transform: 'translate(0, -22px) scale(1.5)', opacity: 1, offset: 0.22 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 40}px) scale(1.1)`, opacity: 1, offset: 0.65 },
    { transform: `translate(${dx}px, ${dy}px) scale(.7)`, opacity: 0.9 },
  ], { duration: GIFT_FLY_MS, easing: 'cubic-bezier(.4, 0, .7, 1)' });
  a.onfinish = () => { el.remove(); done(); };
}
function closePetList() { $('pet-list').hidden = true; $('pets-btn').classList.remove('on'); }
$('pets-btn').addEventListener('click', () => {
  const el = $('pet-list');
  if (!el.hidden) return closePetList();
  delete el.dataset.h; el.innerHTML = ''; // 새로 열면 맨 위부터
  renderPetList();
  const r = $('pets-btn').getBoundingClientRect();
  el.style.top = `${r.bottom + 6}px`;
  el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 300))}px`;
  el.hidden = false;
  $('pets-btn').classList.add('on');
});
addEventListener('pointerdown', (e) => { if (!$('pet-list').hidden && !$('pet-list').contains(e.target) && !$('pets-btn').contains(e.target)) closePetList(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pet-list').hidden) closePetList(); });
// 카드 바깥을 누르거나 Esc 면 바로 닫힘 (다른 동물을 누르면 그 동물 카드가 새로 뜸)
addEventListener('pointerdown', (e) => { if (petCardUid != null && !$('pet-card').contains(e.target)) closePetCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && petCardUid != null) closePetCard(); });
// 카드 위에 마우스가 있으면 기다렸다가 닫음
function hidePetCardLater(ms) {
  clearTimeout(hidePetCardLater.t);
  hidePetCardLater.t = setTimeout(() => {
    const card = $('pet-card');
    if (card.matches(':hover') || card.contains(document.activeElement)) return hidePetCardLater(1500);
    card.hidden = true;
    petCardUid = null;
  }, ms);
}
// ---------- 일꾼(Claude 세션)을 누르면: 지금 무슨 일을 하는지 오른쪽 서랍으로 ----------
// 서버가 그 세션의 대화 기록 끝부분을 요약해 줌 (제목·받은 요청·한 일). 열려 있는 동안 2초마다 새로 받음
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 일꾼 서랍의 한 일 (서버가 한국어로 요약: '읽기 app.js' …) → 영어면 앞말만 바꿈
const STEP_EN = [['파일 찾기 ', 'Find files '], ['읽기 ', 'Read '], ['고치기 ', 'Edit '], ['쓰기 ', 'Write '], ['찾기 ', 'Search '], ['도우미: ', 'Helper: '], ['검색 ', 'Web search '], ['웹 읽기 ', 'Fetch '], ['스킬 ', 'Skill ']];
const stepText = (s) => {
  if (getLang() === 'ko' || typeof s !== 'string') return s;
  for (const [ko, en] of STEP_EN) if (s.startsWith(ko)) return en + s.slice(ko.length);
  return tr(s);
};
const ago = (at) => {
  if (!at) return '';
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  return s < 10 ? t('방금') : s < 60 ? t('{n}초 전', { n: s }) : s < 3600 ? t('{n}분 전', { n: Math.floor(s / 60) }) : t('{n}시간 전', { n: Math.floor(s / 3600) });
};
let session = null; // { id, project, data, timer }
async function openSession(id, project) {
  closePetCard();
  if (session?.id === id) return closeSession(); // 같은 일꾼을 다시 누르면 닫힘
  closeSession();
  session = { id, project, data: null, error: null, hat: scene.crewList().find((w) => w.key === id)?.hat };
  $('session-drawer').hidden = false;
  placeDrawer();
  requestAnimationFrame(() => $('session-drawer').classList.add('open'));
  renderSession(true);
  await loadSession();
  session && (session.timer = setInterval(loadSession, 2000));
}
async function loadSession() {
  const s = session;
  if (!s) return;
  try {
    const r = await fetch(`/api/session?id=${encodeURIComponent(s.id)}`);
    const j = await r.json();
    if (session !== s) return;
    if (r.ok) { s.data = j; s.error = null; } else s.error = j.msg ? tr(j.msg) : j.error || t('기록을 읽지 못했어요');
  } catch { if (session === s) s.error = t('농장 서버에 연결하지 못했어요'); }
  renderSession();
}
// ---- 왼쪽 일꾼 뱃지: 누르면 화면이 그 일꾼을 따라감, 📜 는 하는 일 서랍 ----
const GUEST_ST = { nap: '💤 낮잠 중', sit: '🪑 쉬는 중', walk: '🚶 구경 중', idle: '👀 구경 중', leave: '👋 돌아가는 중' }; // 🚶 손님 뱃지
// Claude 는 일하는데 농장에 밭일이 없어 노는 때(walk·sit·nap·idle)는 '밭일 기다리는 중' — Claude 일이 끝나 쉬는 🌙 와 헷갈리지 않게
const CREW_ST = { harvest: '🌾 수확 중', plant: '🌱 심는 중', walk: '🚶 밭일 기다리는 중', sit: '🪑 밭일 기다리는 중', nap: '💤 밭일 기다리며 낮잠', idle: '☕ 밭일 기다리는 중', home: '🏠 퇴근 중', snack: '🍙 새참 중', rest: '🌙 일 마침', tendCow: '🐄 소 돌보는 중', tendCoop: '🐔 모이 주는 중' };
const HAT_DEFAULT = ['#e9c46a', '#f8e0a0', '#c4973f', '#9c7330', '#d9473a', '#a83228'];
// 일꾼 얼굴 뱃지: 그 일꾼의 모자 색 밀짚모자 + 몸 (Claude 주황 몸에 두 눈, Codex 남색 몸에 화면 얼굴 >_)
const aiSvg = (ai, h) => `<svg class="ai-face" viewBox="0 0 30 30">${ai === 'codex'
  ? `<rect x="5" y="11" width="20" height="17" rx="3.5" fill="#4a5a75" stroke="#2a1a12" stroke-width="1.6"/><rect x="8" y="15" width="14" height="9" rx="2" fill="#1a2130"/>
     <path d="M10.5 17 L13 19.5 L10.5 22" stroke="#7ef0c8" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 22 h4.5" stroke="#7ef0c8" stroke-width="1.5" stroke-linecap="round"/>`
  : `<rect x="5" y="11" width="20" height="17" rx="3.5" fill="#d97757" stroke="#2a1a12" stroke-width="1.6"/><rect x="10" y="16" width="2.6" height="5.4" rx="1.3" fill="#1f1310"/><rect x="17.4" y="16" width="2.6" height="5.4" rx="1.3" fill="#1f1310"/>
     <ellipse cx="8.6" cy="23.6" rx="1.8" ry="1" fill="#f4a3a0" opacity=".8"/><ellipse cx="21.4" cy="23.6" rx="1.8" ry="1" fill="#f4a3a0" opacity=".8"/>`}
  <ellipse cx="15" cy="11.5" rx="13.5" ry="3.6" fill="${h[2]}" stroke="#2a1a12" stroke-width="1.2"/><path d="M8 11.5 Q8 2.5 15 2.5 Q22 2.5 22 11.5 Z" fill="${h[0]}" stroke="#2a1a12" stroke-width="1.2"/>
  <path d="M8.2 9 Q15 11 21.8 9 L22 11 Q15 13 8 11 Z" fill="${h[4]}"/></svg>`;
// 상단 바 아래 끝을 CSS 변수 --hud-bottom 으로: 일꾼 뱃지·오른쪽 패널·꾸미기 안내가 모두 바 바로 아래에서 시작.
// 바 높이는 화면 폭·글자·언어에 따라 달라지므로 고정값 대신 잰 값을 씀
function syncHud() {
  const h = document.querySelector('header.hud'), v = `${h.offsetTop + h.offsetHeight}px`; // 접고 펴며 움직이는 중에도 멈출 자리로
  const root = document.documentElement.style;
  if (root.getPropertyValue('--hud-bottom') !== v) root.setProperty('--hud-bottom', v);
}
syncHud();
addEventListener('resize', syncHud);
// 상단 바가 넘치면(꼬리표 — 상인·카드 효과·보상 — 가 한꺼번에 뜨거나 창이 좁을 때) 덜 중요한 것부터 한 단계씩 접음.
// 화면 폭만 보는 @media 로는 꼬리표가 몇 개 떴는지 모르므로, 실제로 넘치는지 재서 접음 (style.css 의 .hud.fold-N)
const HUD_FOLD = ['fold-0', 'fold-1', 'fold-2', 'fold-3', 'fold-4'];
// 위쪽 'Claude 작업 중 · 성장 x2.00' 을 셋으로 나눠 씀: 좁아지면 앞에서부터 접고 (fold-0 · fold-2) 숫자는 끝까지 남김. 접힌 말은 마우스를 올리면
function setStatus(say) {
  const el = $('claude-text');
  if (el.dataset.t === say) return;
  const [, who = '', lbl = '', x = ''] = say.match(/^(.* · )?(.*?)(x[\d.]+)?$/) || [];
  el.dataset.t = say; el.innerHTML = `<span class="st-who">${esc(who)}</span><span class="st-lbl">${esc(lbl)}</span>${x}`;
  $('claude-status').title = say;
}
function fitHud() {
  const h = document.querySelector('header.hud');
  h.classList.remove(...HUD_FOLD);
  if (!h.classList.contains('tiny')) for (const c of HUD_FOLD) {
    if (h.scrollWidth <= h.clientWidth + 1) break;
    h.classList.add(c);
  }
  syncHud();
}
addEventListener('resize', fitHud);
new MutationObserver(fitHud).observe(document.querySelector('header.hud'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
document.fonts?.ready.then(fitHud);
// 🪵 위쪽 메뉴 접기: 나무판을 올리고 왼쪽 위에 코인·햇빛·물만 적힌 작은 팻말을 남김 (비료와 펫 선물도). 이 브라우저에 기억
const HUD_TINY = 'ai-farm-hud-tiny';
function setHud(tiny) {
  const h = document.querySelector('header.hud'), b = $('hud-fold');
  h.classList.toggle('tiny', tiny);
  document.body.classList.toggle('hud-tiny', tiny);
  b.textContent = tiny ? '▾' : '▴';
  h.title = tiny ? t('위쪽 메뉴 펼치기') : '';
  b.title = t(tiny ? '위쪽 메뉴 펼치기' : '위쪽 메뉴 접기');
  fitHud();
}
setHud(localStorage.getItem(HUD_TINY) === '1');
async function foldHud(tiny) {
  const h = document.querySelector('header.hud'), up = { transform: 'translateY(calc(-100% - 24px))' }, on = { transform: 'none' };
  if (foldHud.on) return;
  foldHud.on = true;
  if (tiny) localStorage.setItem(HUD_TINY, '1'); else localStorage.removeItem(HUD_TINY);
  bonusPop = null; renderBonusPop();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, away = calm ? null : h.animate([on, up], { duration: 170, easing: 'ease-in', fill: 'forwards' });
  await away?.finished;
  setHud(tiny); away?.cancel();
  if (!calm) await h.animate([up, on], { duration: 260, easing: 'cubic-bezier(.2, 1.25, .4, 1)' }).finished;
  foldHud.on = false;
  fitCamPad(); if (state) renderSfx(); placeDrawer();
}
// 접혀 있을 땐 팻말 어디를 눌러도 펼침 (안의 자원 칸이 받기 전에) — 🎁 는 펫 목록을, 버프는 무슨 효과인지를 바로 보여 줌
document.querySelector('header.hud').addEventListener('click', (e) => {
  const tiny = document.body.classList.contains('hud-tiny');
  if (tiny ? e.target.closest('#pets-btn, #buff-chip') : !e.target.closest('#hud-fold')) return;
  e.stopPropagation(); foldHud(!tiny);
}, true);
// 뱃지는 일꾼마다 한 번 만들고 그 뒤로는 글자·표시만 바꿈 (다시 만들면 등장 애니메이션이 매번 재생됨)
// 이름 숨기기(화면 공유 모드): 화면 공유·스크린샷 때 세션 제목·요청·프로젝트 이름을 가림.
// 일꾼은 'Claude 1' 처럼 번호로, 서랍·실시간 수집·농장 일지·하루 결산·그림일기에서도 이름을 뺌
let hideNames = localStorage.getItem('hideSessionNames') === '1';
function setHideNames(on) {
  hideNames = on; scene.hideNames = on;
  localStorage.setItem('hideSessionNames', on ? '1' : '0');
  logKey = null; if (state) renderLog();
  for (const li of $('feed').querySelectorAll('.proj')) li.hidden = on;
  if (session) renderSession();
  renderNamesSign();
  renderCrew();
}
let crewFold = localStorage.getItem('crewFold') === '1'; // 📋 일꾼 뱃지 접기 (#37 세션이 많으면 왼쪽 위를 다 가림) — 요약 줄을 누르면 접고 펼침
const maskWorker = (w, k) => `${w.ai === 'codex' ? 'Codex' : 'Claude'} ${k + 1}`;
// 🌙 Claude 일이 끝난 일꾼: 쉼터에서 놀다 퇴근하기까지 남은 시간
const leaveText = (at) => { const m = Math.ceil((at - Date.now()) / 60_000); return at && m >= 1 ? t('{n}분 뒤 퇴근', { n: m }) : t('곧 퇴근'); };
const crewSt = (w) => w.st === 'home' ? t(CREW_ST.home) : w.done ? `${t(CREW_ST.rest)} · ${leaveText(w.leaveAt)}` : t(CREW_ST[w.st]);
// 맨 위 요약 줄: 일꾼이 둘 이상일 때 — Claude 가 일하는 세션 · 일을 마치고 퇴근을 기다리는 세션 · 퇴근 중. 마우스를 올리면 자세히
function crewSummary(list) {
  const home = list.filter((w) => w.st === 'home'), done = list.filter((w) => w.done && w.st !== 'home'), on = list.filter((w) => !w.done && w.st !== 'home');
  const wait = on.filter((w) => ['walk', 'sit', 'nap', 'idle'].includes(w.st)).length;
  const nameOf = (w) => hideNames ? maskWorker(w, list.indexOf(w)) : tr(w.label) || w.project || '?';
  const html = `<span class="on"><i class="cs"></i>${t('일하는 중 {n}', { n: on.length })}</span>${done.length ? `<span>${t('🌙 일 마침 {n}', { n: done.length })}</span>` : ''}${home.length ? `<span>${t('🏠 퇴근 중 {n}', { n: home.length })}</span>` : ''}`;
  const tip = [t('● Claude 가 일하는 세션 {n}개', { n: on.length }) + (on.length ? ` — ${t('밭일 하는 중 {a} · 밭일 기다리는 중 {b}', { a: on.length - wait, b: wait })}` : ''),
    ...(done.length ? [t('🌙 Claude 일을 마친 세션 {n}개 — 쉼터에서 놀다 퇴근해요', { n: done.length }), ...[...done].sort((a, b) => a.leaveAt - b.leaveAt).map((w) => `  · ${nameOf(w)} — ${leaveText(w.leaveAt)}`)] : []),
    ...(home.length ? [t('🏠 퇴근하는 중 {n}명', { n: home.length })] : []),
    '', t(crewFold ? '누르면 일꾼 목록을 펼쳐요' : '누르면 일꾼 목록을 접어요')].join('\n');
  return { html: `<span class="fold">${crewFold ? '▸' : '▾'}</span>${html}`, tip };
}
function renderCrew() {
  scene.hideNames = hideNames; // 머리 위 이름표도 같이 (scene 은 이 함수가 처음 불릴 때 이미 있음)
  const box = $('crew-badges'), list = scene.crewList();
  syncHud();
  const names = list.map((w) => w.project || '?');
  const guests = scene.guestList?.() || [];
  const keep = new Set([...list, ...guests].map((w) => w.key));
  for (const el of [...box.children]) if (el.dataset.key && !keep.has(el.dataset.key)) el.remove();
  list.forEach((w, k) => {
    let el = box.querySelector(`[data-key="${CSS.escape(w.key)}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = `crew-badge ai-${w.ai}`; el.dataset.key = w.key;
      el.innerHTML = `<span class="hat" title="${w.ai === 'codex' ? 'Codex' : 'Claude'}">${aiSvg(w.ai, w.hat)}</span><span class="txt"><b></b><i class="nm" hidden></i><small></small></span>
        <button class="log" data-log="${esc(w.key)}" title="${t('지금 하는 일 보기')}">📜</button>`;
      box.append(el);
    }
    // 같은 폴더 세션이 여럿이면: 세션 이름이 있으면 그걸로 구분, 없을 때만 #2 · #3
    const dup = (!w.label || hideNames) && names.filter((n) => n === names[k]).length > 1 ? ` #${names.slice(0, k + 1).filter((n) => n === names[k]).length}` : '';
    const name = names[k] + dup, st = crewSt(w);
    const b = el.querySelector('b'), sm = el.querySelector('small'), nm = el.querySelector('.nm');
    // 굵은 줄: 세션 이름(없으면 폴더 이름), 그 아래 작은 줄: 프로젝트 폴더 (머리 위 이름표와 같은 순서)
    const label = hideNames ? '' : tr(w.label); // 실제 세션 이름은 그대로, 데모 이름만 번역됨
    const top = hideNames ? maskWorker(w, k) : label || name, sub = label ? names[k] : '';
    if (nm.textContent !== sub) { nm.textContent = sub; nm.hidden = !sub; }
    if (b.textContent !== top) { b.textContent = top; b.title = top; }
    if (sm.textContent !== st) {
      // ● 초록 점 = Claude 가 일하는 중 (밭일을 기다리며 놀아도) · 🌙 = Claude 일을 마침
      const on = !w.done && w.st !== 'home';
      sm.innerHTML = `${on ? '<i class="cs"></i>' : ''}${esc(st)}`;
      sm.title = on ? (['walk', 'sit', 'nap', 'idle'].includes(w.st) ? t('Claude 는 일하는 중이에요 — 농장에 할 밭일이 없어 기다려요') : t('Claude 가 일하는 중이에요')) : w.done ? t('Claude 가 일을 마쳤어요 — 쉼터에서 놀다 퇴근해요 (다시 일하면 바로 밭으로)') : '';
    }
    el.classList.toggle('following', w.following);
    el.classList.toggle('open', session?.id === w.key);
    el.classList.toggle('home', w.st === 'home');
    el.title = t(w.following ? '따라가는 중 — 다시 누르거나 Esc 로 멈춤' : '눌러서 이 일꾼에게 화면 이동');
  });
  // 맨 위 요약 줄 (일꾼이 둘 이상일 때)
  let sum = box.querySelector('.crew-sum');
  if (list.length >= 2) {
    if (!sum) { sum = document.createElement('div'); sum.className = 'crew-sum'; }
    const { html, tip } = crewSummary(list);
    if (sum.dataset.h !== html) { sum.innerHTML = html; sum.dataset.h = html; }
    if (sum.title !== tip) sum.title = tip;
    if (box.firstElementChild !== sum) box.prepend(sum);
  } else sum?.remove();
  box.classList.toggle('folded', crewFold && list.length >= 2); // 접으면 요약 줄·이름 숨기기 스위치만
  // 🚶 구경 온 손님: 일꾼 뱃지 아래 초록 뱃지 (누르면 그 손님에게 화면 이동·따라가기). 이름 숨기기 중엔 '손님 1'
  guests.forEach((g, k) => {
    let el = box.querySelector(`[data-key="${CSS.escape(g.key)}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = 'crew-badge guest'; el.dataset.key = g.key;
      el.innerHTML = `<span class="hat">${aiSvg('claude', g.hat)}</span><span class="txt"><b></b><small></small></span>`;
      box.append(el);
    }
    const top = hideNames || !g.name ? `${t('손님')}${guests.length > 1 ? ` ${k + 1}` : ''}` : `🏡 ${g.name}`, st = t(GUEST_ST[g.st]);
    const b = el.querySelector('b'), sm = el.querySelector('small');
    if (b.textContent !== top) { b.textContent = top; b.title = top; }
    if (sm.textContent !== st) sm.textContent = st;
    el.classList.toggle('following', g.following);
    el.classList.toggle('home', g.st === 'leave');
    el.title = t(g.following ? '따라가는 중 — 다시 누르거나 Esc 로 멈춤' : '눌러서 이 손님에게 화면 이동');
  });
  // 맨 아래 작은 스위치: 세션 이름이 있는 일꾼이 있을 때만 (숨긴 상태면 늘)
  let sw = box.querySelector('.names-toggle');
  const want = list.length > 0 || hideNames; // 숨긴 상태면 일꾼이 없어도 (다시 켤 수 있게)
  if (!want) { sw?.remove(); return; }
  if (!sw) { sw = document.createElement('button'); sw.className = 'names-toggle'; }
  const txt = t(hideNames ? '🏷️ 이름 보이기' : '🙈 이름 숨기기');
  if (sw.textContent !== txt) { sw.textContent = txt; sw.title = t('화면을 공유할 때 세션·프로젝트 이름을 가려요 (일꾼·서랍·실시간 수집·일지·결산·그림일기)'); }
  if (box.lastElementChild !== sw) box.append(sw);
}
setInterval(() => { renderCrew(); if (session) placeDrawer(); }, 300); // 뱃지가 늘고 줄면 서랍 자리·꼬리도 따라감
$('crew-badges').addEventListener('click', (e) => {
  if (e.target.closest('.crew-sum')) {
    crewFold = !crewFold;
    localStorage.setItem('crewFold', crewFold ? '1' : '0');
    renderCrew(); if (session) placeDrawer();
    return;
  }
  if (e.target.closest('.names-toggle')) {
    return setHideNames(!hideNames);
  }
  const log = e.target.closest('[data-log]');
  const b = e.target.closest('.crew-badge');
  if (!b) return;
  const w = scene.crewList().find((x) => x.key === b.dataset.key) || scene.guestList?.().find((x) => x.key === b.dataset.key);
  if (!w) return;
  if (log) return openSession(w.key, w.project);
  if (w.following) scene.follow = null; // 따라가는 중인 뱃지를 다시 누르면 멈춤
  else scene.focusWorker(w.key);
  renderCrew();
});

// 서랍 자리: 왼쪽 일꾼 뱃지 바로 오른쪽, 상단 바 아래 ~ 씨앗 바 위. 오른쪽 패널(창고·주문)은 그대로 쓸 수 있게
function placeDrawer() {
  const d = $('session-drawer');
  if (d.hidden) return;
  const hud = document.querySelector('header.hud').getBoundingClientRect();
  const badges = $('crew-badges').getBoundingClientRect(), bar = $('seedbar').getBoundingClientRect();
  const left = Math.max(12, Math.round((badges.width ? badges.right : 12) + 6));
  const top = Math.round(hud.bottom + 8);
  const bottom = Math.max(12, Math.round(innerHeight - bar.top + 8));
  // 좁은 화면에선 뱃지를 덮더라도 화면 안에
  const w = Math.min(380, innerWidth - 24);
  d.style.left = `${Math.min(left, innerWidth - w - 12)}px`;
  d.style.top = `${top}px`;
  d.style.bottom = `${innerHeight - bottom - top < 260 ? 12 : bottom}px`;
  // 꼬리는 열린 일꾼 뱃지 높이에
  const b = session && [...$('crew-badges').children].find((el) => el.dataset.key === session.id);
  const r = b?.offsetParent ? b.getBoundingClientRect() : null; // 목록을 접어 뱃지가 안 보이면 꼬리 없이
  d.style.setProperty('--tail', r ? `${Math.max(10, Math.round(r.top + r.height / 2 - top - 7))}px` : '18px');
  d.classList.toggle('no-tail', !r);
}
addEventListener('resize', placeDrawer);
function closeSession() {
  if (!session) return;
  clearInterval(session.timer);
  session = null;
  const d = $('session-drawer');
  d.classList.remove('open');
  setTimeout(() => { if (!session) d.hidden = true; }, 220);
}
function renderSession(first) {
  if (!session) return;
  const d = session.data, list = $('session-drawer').querySelector('.steps');
  // 맨 아래(최신)를 보고 있었으면 새 단계가 붙어도 계속 맨 아래로
  const stick = first || !list || list.scrollHeight - list.scrollTop - list.clientHeight < 30;
  const keep = list?.scrollTop || 0;
  const working = d && d.active && !d.ended;
  const status = !d ? '' : working ? `<span class="st on">● ${t('일하는 중')}</span>` : d.active ? `<span class="st">${t(CREW_ST.rest)} · ${leaveText(scene.crewList().find((w) => w.key === session.id)?.leaveAt || 0)}</span>` : `<span class="st off">${t('🏠 퇴근했어요')}</span>`;
  // 이름 숨기기: 제목·요청·브랜치·한 일 내용(파일 이름·명령)을 가리고 개수만
  if (hideNames) {
    const k = scene.crewList().findIndex((w) => w.key === session.id), w = scene.crewList()[k];
    $('session-drawer').innerHTML = `
    <header>
      <div class="who"><b>${aiSvg(d?.ai || 'claude', session.hat || HAT_DEFAULT)} ${esc(w ? maskWorker(w, k) : d?.ai === 'codex' ? 'Codex' : 'Claude')}</b>${status}</div>
      <button class="close" title="${t('닫기 (Esc)')}" aria-label="${t('닫기')}">×</button>
    </header>
    <div class="muted">${t('🙈 이름 숨기기 중이라 받은 요청과 한 일을 가렸어요')}${d ? ` · ${t('한 일 {n}개', { n: (d.steps || []).length + (d.hidden || 0) })}` : ''}</div>
    ${working ? `<div class="now"><span class="spin"></span>${d.now ? d.now.icon : '💭'} ${t('일하는 중')}</div>` : ''}`;
    return;
  }
  const steps = (d?.steps || []).map((x) => `<li class="${x.kind}${x.running && working ? ' running' : ''}${x.failed ? ' failed' : ''}">
      <span class="ic">${x.icon}</span><span class="tx">${esc(stepText(x.text))}</span><time>${ago(x.at)}</time></li>`).join('');
  // keep-scroll-ok: 아래에서 steps 스크롤을 직접 맞춤 (맨 아래 붙이기 · 보던 자리)
  $('session-drawer').innerHTML = `
    <header>
      <div class="who"><b>${aiSvg(d?.ai || 'claude', session.hat || HAT_DEFAULT)} ${esc(d?.cwd || session.project || 'Claude')}</b>${status}</div>
      <button class="close" title="${t('닫기 (Esc)')}" aria-label="${t('닫기')}">×</button>
    </header>
    ${d?.title ? `<h3>${esc(tr(d.title))}</h3>` : ''}
    <div class="meta">${d?.branch && d.branch !== 'HEAD' ? `🌿 ${esc(d.branch)}` : ''}${d?.promptAt ? ` · ${t('시작 {t}', { t: ago(d.promptAt) })}` : ''}${d?.lastAt ? ` · ${t('마지막 활동 {t}', { t: ago(d.lastAt) })}` : ''}</div>
    ${session.error ? `<div class="err">${esc(session.error)}</div>` : !d ? `<div class="muted">${t('불러오는 중…')}</div>` : `
    <section class="ask"><div class="lbl">${t('받은 요청')}</div><p>${d.prompt ? esc(tr(d.prompt)) : `<span class="muted">${t('요청이 기록 앞쪽에 있어서 찾지 못했어요')}</span>`}</p></section>
    ${working && d.now ? `<div class="now"><span class="spin"></span>${d.now.icon} ${esc(stepText(d.now.text))}</div>` : working ? `<div class="now"><span class="spin"></span>💭 ${t('생각하는 중')}</div>` : ''}
    <div class="lbl">${t('한 일')}${d.hidden ? ` <span class="muted">${t('(앞의 {n}개 생략)', { n: d.hidden })}</span>` : ''}</div>
    <ol class="steps">${steps || `<li class="muted">${t('아직 한 일이 없어요')}</li>`}</ol>`}
    <footer class="muted">${d?.ai === 'codex' ? t('내 컴퓨터의 Codex 기록을 읽어 보여 줘요 · 밖으로 보내지 않아요') : t('내 컴퓨터의 Claude Code 기록을 읽어 보여 줘요 · 밖으로 보내지 않아요')}</footer>`;
  const nl = $('session-drawer').querySelector('.steps');
  if (nl) nl.scrollTop = stick ? nl.scrollHeight : keep;
}
$('session-drawer').addEventListener('click', (e) => { if (e.target.closest('.close')) closeSession(); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (session) closeSession();
  else if (scene.follow) { scene.follow = null; renderCrew(); } // Esc: 따라가기 멈춤
});
// 서랍은 열어 둔 채로 농사·납품을 할 수 있게 바깥을 눌러도 닫지 않음 (✕ · Esc · 같은 일꾼을 다시 누르면 닫힘)

// 🥚 황금알 줍기 (알을 누름): 대개 코인, 가끔 아침햇볕·진짜이슬. 닭장을 누르면 설명 카드(workCardHtml 'golden-coop')
async function collectGoldenEgg(uid, at) {
  const e = state?.goldenEggs?.[uid];
  if (!e?.egg) return;
  closeWorkCard();
  // 누르자마자 화면에서 알을 치움 (두 번 눌러도 한 번만). 무엇이 들었는지는 알이 깨질 때까지 아무 데도 안 보이게, 받는 것도 깨지는 순간에 (crackEgg)
  e.egg = false;
  scene.goldenEggFx(uid, at); // 치운 뒤엔 자리를 다시 못 구하므로 누른 자리를 넘김
  showEggOpen(uid);
}

// 🔭 별똥별: 떨어진 별을 누르면 줍기(길잡이별 ⭐1 — 별자리 찾기에서 막혔을 때 띄움), 하늘을 스쳐 가는 별을 누르면 잡기(✨ 별가루 하나)
async function onStarClick(sk) {
  const at = sk.passing ? { x: sk.passing.x, y: sk.passing.y } : { x: sk.x, y: sk.y };
  if (sk.passing) { sk.passing.caught = true; scene.catchLabel = t('잡았다!'); scene.catchFx(at.x, at.y); sfx.starCatch?.(); } // 누르자마자 번쩍 + 소리 (두 번 눌러도 한 번만)
  else { sfx.starPick?.(); if (state?.stars) state.stars.fallen = state.stars.fallen.filter((f) => f.id !== sk.id); }
  scene.starSpotCache = null;
  const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sk.passing ? { type: 'catchStar' } : { type: 'collectStar', id: sk.id }) }).then((x) => x.json());
  if (r.map) mapShowUntil = performance.now() + 9000; // 지도 연출이 끝난 뒤에 촌장 할아버지가 옴
  update(r.state);
  if (!r.ok) { if (sk.passing) toast(r.msg ? tr(r.msg) : r.error); return; }
  if (!sk.passing) scene.starFx(at.x, at.y, '+1 ⭐');
  showStarPop(r);
  if (r.map) showStarMap(r.map, at);
  if (starBook) renderStarBook();
}
// 🗺️ 스쳐 가던 별이 흘린 보물지도: 하늘에서 내려와 펼쳐지는 연출 + 별가루 카드 다음에 이야기 한 줄이 적힌 지도 카드 (누르면 유물 도감)
let mapShowUntil = 0;
const STAR_MAP_TALES = ['별똥별을 잡았더니 낡은 지도가 함께 딸려 왔어요', '별똥별 꼬리에 낡은 지도 한 장이 걸려 있었어요', '오래전 누군가 별에 숨겨 둔 보물지도예요'];
const DIG_MAP_TALES = ['흙을 털어 보니 낡은 지도가 돌돌 말려 있었어요', '유물 조각 밑에 낡은 지도 한 장이 깔려 있었어요', '오래전 누군가 땅에 묻어 둔 보물지도예요'];
function showStarMap({ star, theme }, at, dug = false, tales = dug ? DIG_MAP_TALES : STAR_MAP_TALES) {
  const E = EXP_STAGES[theme], spot = { star, place: E ? `${E.emoji} ${t(E.name)}` : t('고대 보물지도') }, open = (dug ? scene.digMapFx(at.x, at.y, spot) : scene.starMapFx(at.x, at.y, spot)) * 1000;
  setTimeout(() => sfx.paper?.(), open); setTimeout(() => sfx.tada?.(), open + 600);
  setTimeout(() => popStarCard(`<div class="sp-card done map${dug ? ' dug' : ''}"><img class="sp-map" src="${scene.giftMapArt().toDataURL()}" alt=""><div class="sp-txt">
      <b>${t('고대 보물지도')} ${'★'.repeat(star)}</b>${E ? `<span class="sp-season">${E.emoji} ${t(E.name)}</span>` : ''}
      <small>${t(tales[Math.floor(Math.random() * tales.length)])}</small>${state.expedition?.early ? '' : `<small class="sp-where">${t('유물 도감에 넣어 두었어요')}</small>`}</div></div>`, 6000, true), open + 300);
}
// 별을 주우면 화면 위쪽에 별자리 카드: 방금 켠 별이 그 자리에서 반짝 켜짐. 완성하면 금빛 카드 + 보상, 계절을 다 채우면 그것도.
// 별자리를 다 채운 뒤의 별은 별가루 카드. 카드를 누르면 별자리 도감
function showStarPop(r) {
  if (r.hint) return popStarCard(`<div class="sp-card"><div class="sp-dust">⭐</div><div class="sp-txt"><b>${t('길잡이별')} ×${r.hint}</b><small>${t('별자리를 찾다 막히면 하나 띄워 볼까요?')}</small></div></div>`, 3200);
  const done = r.done[0], last = r.lit.at(-1);
  const id = done || last?.id, c = id && CONSTELLATION[id];
  let html;
  if (c) {
    const got = Math.min(c.pts.length, state?.stars?.got?.[id] ?? 0), fresh = new Set(r.lit.filter((x) => x.id === id).map((x) => x.k));
    const next = done && last && last.id !== done ? CONSTELLATION[last.id] : null;
    html = `<div class="sp-card${done ? ' done' : ''}">
      ${constellationSvg(c, got, fresh)}
      <div class="sp-txt">
        <b>${c.emoji} ${t(c.name)}</b>
        <span class="sp-cnt">${done ? `🌟 ${t('완성!')}` : `⭐ ${got}/${c.pts.length}`}</span>
        ${done ? `<span class="sp-gain">+${fmtCost(r.coins)}🪙</span>` : `<small>${t('별 {n}개 더 모으면 완성', { n: c.pts.length - got })}</small>`}
        ${r.seasonDone ? `<span class="sp-season">🔭 ${t('이번 계절 별자리를 모두 채웠어요!')} 🧪+${r.fert}</span>` : ''}
        ${next ? `<small>${t('다음 별자리: {emoji} {name}', { emoji: next.emoji, name: t(next.name) })}</small>` : ''}
      </div>
    </div>`;
  } else {
    html = `<div class="sp-card dust"><div class="sp-dust">✨</div><div class="sp-txt"><b>${t('별가루')}</b><span class="sp-gain">+${fmtCost(r.dustCoins)}🪙 ☀️+${fmtCost(r.sun)}</span><small>${r.storm ? t('별폭풍 유성이 별가루를 뿌리고 갔어요') : r.passing ? t('지나가던 별이 별가루를 뿌리고 갔어요') : t('이번 계절 별자리를 다 채워서 별이 별가루가 됐어요')}</small></div></div>`;
  }
  popStarCard(html, done || r.seasonDone ? 5200 : 3200);
}
function popStarCard(html, ms, map = false) {
  const el = $('star-pop');
  el.innerHTML = iconize(html); el.dataset.map = map ? '1' : '';
  el.hidden = false;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(showStarPop.t);
  showStarPop.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, ms);
}
$('star-pop').addEventListener('click', () => { const el = $('star-pop'); el.classList.remove('show'); el.hidden = true; if (!el.dataset.map) openSky(); else if (!state.expedition?.early) openRelicBook(); });
// ⛏️ 발굴지 조각 줍기: 누르면 바로 사라지고(두 번 눌러도 한 번), 위쪽에 유물 카드 — 흙덩이가 붙은 채 나와 저절로 갈라지고, 맞춘 만큼 색이 차오름. 다 맞추면 금빛 + 효과
async function onShardClick(sh) {
  localStorage.setItem(DIG_SHARD_SEEN, '1'); scene.digHint = '';
  if (state?.dig) state.dig.shards = state.dig.shards.filter((x) => x.id !== sh.id);
  const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'collectShard', id: sh.id }) }).then((x) => x.json()).catch(() => ({ ok: false }));
  if (r.map) mapShowUntil = performance.now() + (r.done || r.giltDone ? 12000 : 9500);
  if (r.state) update(r.state);
  if (!r.ok) return;
  sfx.crackle?.(); const turn = showDigPop(r); if (relicBook) renderRelicBook();
  await new Promise((ok) => setTimeout(ok, DIRT_MS)); // 흙덩이가 갈라지는 동안
  sfx.starPick?.();
  const gain = r.antique && `${{ coins: '🪙', sun: '☀️', water: '💧', fert: '🧪' }[r.kind]}+${fmtCost(r.n)}`;
  scene.starFx(sh.x, sh.y, r.antique ? gain : r.gilt ? '+1 ✨' : r.gold ? '+2 🏺' : '+1 🏺');
  if (r.done || r.giltDone) sfx.tada?.();
  if (r.stone) setTimeout(() => { scene.starFx(sh.x, sh.y - 10, `🌙 ${t('강화 원석')} +${r.stone}`); sfx.signUp?.(3); }, 520); // 구미호가 찾아 준 원석도 구덩이에서 떠오름
  if (!r.map) return;
  await new Promise((ok) => setTimeout(ok, (r.done || r.giltDone ? 3000 : 600) + (r.stone ? 700 : 0))); // 유물 카드를 먼저 보고
  showStarMap({ star: r.mapStar || 1, theme: r.mapTheme }, sh, true);
  setTimeout(() => { const el = $('dig-pop'); if (digTurn === turn) { clearTimeout(showDigPop.t); el.classList.remove('show'); setTimeout(() => { if (digTurn === turn) el.hidden = true; }, 400); } else el.classList.add('below'); }, 1000); // 지도 카드에 자리를 내줌 (그새 다른 조각을 주웠으면 그 카드는 아래로)
}
let digTurn = 0;
const DIRT_MS = 480; // 카드 그림을 덮은 흙덩이가 툭 갈라지는 때 (style.css .dirt)
// 흙덩이 그림 (한 번만 그려 --dirt 로): 겹친 둥근 덩어리 + 알갱이 + 돌멩이
let dirtUrl = '';
function dirtArt() {
  if (dirtUrl) return dirtUrl;
  const S = 200, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d'), R = Math.random, dot = (x, y, rx, ry, fill, rot = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); };
  const blobs = Array.from({ length: 18 }, (_, k) => { const a = k * 2.4 + R() * 0.6, d = k < 3 ? R() * 16 : 34 + R() * 32, r = (k < 3 ? 50 : 22) + R() * 12; return [S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * 0.9, r]; });
  for (const [x, y, r] of blobs) dot(x, y, r, r, '#86592f');
  c.globalCompositeOperation = 'source-atop';
  const lit = c.createRadialGradient(S * 0.38, S * 0.3, S * 0.05, S / 2, S / 2, S * 0.52); lit.addColorStop(0, '#a87b50'); lit.addColorStop(0.55, '#7d522b'); lit.addColorStop(1, '#4f3118'); c.fillStyle = lit; c.fillRect(0, 0, S, S);
  for (const [x, y, r] of blobs) dot(x - r * 0.25, y - r * 0.3, r * 0.6, r * 0.6, 'rgba(255,225,180,.08)');
  for (let k = 0; k < 260; k++) { const r = 0.8 + R() * 2.2; dot(R() * S, R() * S, r, r, R() < 0.55 ? 'rgba(50,28,10,.42)' : 'rgba(214,170,118,.34)'); }
  for (let k = 0; k < 7; k++) { const x = S * (0.24 + R() * 0.52), y = S * (0.24 + R() * 0.52), r = 4 + R() * 6; dot(x, y, r, r * 0.7, '#9a917f', R() * 3); dot(x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.2, 'rgba(255,255,255,.35)'); }
  return (dirtUrl = `url(${cv.toDataURL()})`);
}
const mapPlace = (theme) => (EXP_STAGES[theme] ? ` · ${t(EXP_STAGES[theme].name)}` : ''); // 🧭 지도의 스테이지 (길의 특징은 떠나야 앎)
function showDigPop(r) {
  const el = $('dig-pop'), c = r.relic && RELIC[r.relic], turn = ++digTurn; el.classList.toggle('below', !$('star-pop').hidden && $('star-pop').dataset.map === '1');
  const stone = r.stone ? `<span class="sp-season">🌙 ${t('구미호가 강화 원석을 찾아냈어요')} +${r.stone}</span>` : '';
  const stand = r.stand ? `<small class="dp-first">🏛️ ${t('받침대에 올려 꾸미기 보관함에 넣었어요')}</small>` : '';
  const html = c && r.gilt ? `<div class="sp-card${r.giltDone ? ' done' : ''}">
      <div class="dirt">${relicFig(c, r.k, 'new gilt')}</div>
      <div class="sp-txt">
        <b>✨ ${t(c.name)} <i class="dp-gold">${t('금빛 조각')}</i></b>
        ${r.giltDone ? `<span class="sp-cnt">✨ ${t('금빛 복원!')}</span><span class="sp-gain">${fxText(c, state?.dig?.giltFx || 1.5)}</span>${stand}` : `${relicPips(r.gk, 'gold')}<small>${t('금빛 조각 {n}개 더 찾으면 금빛 복원', { n: (state?.dig?.pieces || 5) - r.gk })}</small>`}${stone}
      </div></div>`
    : c ? `<div class="sp-card${r.done ? ' done' : ''}">
      <div class="dirt">${relicFig(c, r.k, 'new')}</div>
      <div class="sp-txt">
        <b>🏺 ${t(c.name)}${r.gold ? ` <i class="dp-gold">✨ ${t('한 번에 두 조각!')}</i>` : ''}</b>
        ${r.done ? `<span class="sp-cnt">✨ ${t('복원!')}</span><span class="sp-gain">${fxText(c)}</span><small>${t(c.story)}</small>${stand}` : `${relicPips(r.k)}<small>${t('조각 {n}개 더 찾으면 복원', { n: (state?.dig?.pieces || 5) - r.k })}</small>`}
        ${r.seasonDone ? `<span class="sp-season">⛏️ ${t('이번 계절 지층의 유물을 모두 찾았어요!')} 🧪+${r.fert}</span>` : ''}${stone}
      </div></div>`
    : `<div class="sp-card"><div class="dirt"><div class="sp-dust">🏺</div></div><div class="sp-txt"><b>${t('골동품')}</b><span class="sp-gain">${{ coins: '🪙', sun: '☀️', water: '💧', fert: '🧪' }[r.kind]}+${fmtCost(r.n)}</span><small>${t('이번 계절 유물을 다 맞춰서, 조각은 골동품 가게에 넘겼어요')}</small>${stone}</div></div>`;
  el.style.setProperty('--dirt', dirtArt());
  el.innerHTML = iconize(html); delete el.dataset.pet;
  el.hidden = false;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(showDigPop.t);
  showDigPop.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, r.done || r.giltDone ? 5200 : r.map ? 6000 : 3200);
  return turn;
}
// 🌙🥚 전설 펫이 깨어나는 순간 (이 브라우저에서 한 번): 집을 비추고 깨는 장면 뒤에 카드 하나. 볼 때까지는 계속 자는(알인) 채로 (scene 의 hold)
const WAKES = [
  { id: 'fox-bead', key: 'foxBead', hold: 'foxHold', face: 'gumiho', look: (uid) => scene.focusPet(uid), play: (uid) => scene.wakeFox(uid), gain: '긴 잠에서 깨어났어요', say: '하아암… 잘 잤다!' },
  { id: 'ice-egg', key: 'iceEgg', hold: 'eggHold', face: 'dragon', look: (uid) => scene.focusDecor(uid), play: hatchShow, gain: '알을 깨고 나왔어요', say: '에취! …안녕?' },
];
function hatchShow(uid) { // 톡톡 → 우지직 → 펑
  const s = scene.hatchEgg(uid); if (s) for (const [ms, f] of [[80, 'knock'], [620, 'knock'], [1700, 'crackle'], [2780, 'giftOpen']]) setTimeout(() => sfx[f]?.(), ms); return s;
}
const wakeOf = (W) => { const at = state?.[W.key]?.at, d = at && state.decor.find((x) => x.id === W.id), p = d && petInfo(d.uid), memo = `ai-farm-${W.id}`; return { at, d, p, memo, seen: localStorage.getItem(memo) === String(at) }; };
function holdLegend() { for (const W of WAKES) { const { p, seen } = wakeOf(W); if (maybeWake.on !== W.id) scene[W.hold] = !!p && !seen; } } // 깨어나는 걸 볼 때까지는 농장에 안 보임
function maybeWake() {
  for (const W of WAKES) {
    const { at, d, p, memo, seen } = wakeOf(W);
    if (!p || seen || maybeWake.on || document.hidden || editing || $('loading') || diary.open || diary.recapOpen || recapBusy || recapDue() || !$('thanks').hidden || showcase) continue; // 다른 창이 떠 있으면 닫힌 뒤에
    maybeWake.on = W.id; W.look(d.uid);
    setTimeout(() => {
      const s = !outing() && W.play(d.uid); if (!s) { maybeWake.on = null; return; } // 집을 막 치웠으면 다음에
      setTimeout(() => {
        maybeWake.on = null; if (outing()) return; // 그새 원정을 떠났으면 돌아와서 다시
        localStorage.setItem(memo, at); sfx.tada?.();
        const el = $('dig-pop'); el.dataset.pet = d.uid; el.hidden = false;
        el.innerHTML = `<div class="sp-card done"><img class="sp-pet" src="/assets/props/pet-${W.face}-face.webp" alt=""><div class="sp-txt"><b>${t(p.kind)}</b><span class="sp-gain">${t(W.gain)}</span><small>${t(W.say)}</small></div></div>`;
        el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(showDigPop.t);
        showDigPop.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, 7000);
      }, s * 1000 + 900);
    }, 1500); // 카메라가 집에 닿은 뒤에
  }
}
$('dig-pop').addEventListener('click', () => { const el = $('dig-pop'); el.classList.remove('show'); el.hidden = true; if (el.dataset.pet === 'wild') scene.lookAt(scene.wild.focus()); else if (el.dataset.pet === 'unicorn') scene.lookAt(scene.uni.focus()); else if (el.dataset.pet === 'envoy') scene.lookAt(scene.envoy.focus()); else if (el.dataset.pet) scene.focusPet(+el.dataset.pet); else openRelicBook(); });
// ⛏️ 유물 도감 (발굴지를 누름): 계절마다 6개, 맞춘 조각만큼 색이 차오름
let relicBook = null;
// 🗺️ 보물지도 원정 (유물 도감의 '지도 펼치기'로 들어감)
// 떠나면 농장은 쉬고(그리기·효과음) 모험 화면이 화면 전체를 차지함. 음악은 원정 곡으로: 켠 적도 끈 적도 없으면 모험 동안만 들려줌
const tripSfx = new TripSfx();
tripSfx.volume = 0.95; // 발소리·표지판처럼 작은 소리가 많아 농장보다 크게
const tripMusic = {
  get on() { return music.on; },
  enter(name) { music.setTheme(name, 0.5); if (!music.on && localStorage.getItem('bgm') !== '0') music.start(); },
  scene(name, fade) { music.setTheme(name, fade); },
  depth(v) { music.depth = v; }, // 깊이 내려갈수록 · 싸움이 무르익을수록 악기가 쌓임
  heat(v) { music.heat = v; },
  toggle() { setMusic(!music.on); },
  leave() { if (localStorage.getItem('bgm') !== '1') music.stop(); music.setTheme('farm', 0.6); music.dropTapes(); },
};
const expUi = createExpedition({ actResult, getState: () => state, fmtCost, sfx: tripSfx, toggleSfx: () => setSfx(!sfx.on), music: tripMusic, pets: PETS, onTrip: (away, to, crew) => { tripSfx.on = sfx.on; sfx.quiet = away; scene.paused = away; if (to === 'moss') showMoss(crew || []); else if (!away) setTimeout(showMoss, 700); } });
// ⛏️ 골라 파기: 발굴지를 누르면 흙판이 열림 (유물 도감은 흙판 아래 단추로)
const digSfx = new TripSfx(); digSfx.volume = 0.95; digSfx.sync = () => { digSfx.on = sfx.on; };
const mapTrip = { of: tripOf, go: (map) => { const w = tripOf(); return expUi.start(w.guide, false, w.guide ? null : map); } }; // 찾은 지도로 바로 떠나기 (흙판·밤하늘)
const digBoard = createDigBoard({ act: actResult, getState: () => state, sfx: digSfx, iconize, fmtCost, openBook: (sea) => openRelicBook(sea), mapArt: () => scene.giftMapArt().toDataURL(), stages: EXP_STAGES, trip: mapTrip });
// 흙판의 지도 뭉치: 가던 원정 · 가진 지도 수(펼쳐 둔 것도) · 아직 안 깬 촌장의 낡은 지도 (chief: 촌장이 이미 건네준 뒤)
function tripOf() { const X = state.expedition, run = X?.run, going = run?.phase === 'run'; return { going, n: (X?.maps || 0) + (run?.phase === 'party' && run.star ? 1 : 0), guide: !going && !!X?.guide, chief: !going && !!X?.guide && !!localStorage.getItem(MAP_INTRO_SEEN) }; }
// 🔭 별자리 찾기: 관측소를 누르면 밤하늘이 열림 (별자리 도감은 그 아래 단추로)
const SKY_SEEN = 'farm-sky-seen'; let skyEarned = null; // 일해서 받은 별지도 수 (늘면 한 줄 알림)
const skyBoard = createSkyBoard({ act: actResult, getState: () => state, sfx: digSfx, iconize, fmtCost, openBook: () => openStarBook(), obsArt: (tilt) => scene.obsPortrait(tilt), neigh: () => sfx.dip?.('neigh'), mapArt: () => scene.giftMapArt().toDataURL(), stages: EXP_STAGES, trip: mapTrip, onMap: (m) => { const v = scene.view(); mapShowUntil = performance.now() + 9000; showStarMap(m, { x: scene.cam.x + v.w / 2, y: scene.cam.y + v.h * 0.3 }, false, ['밤하늘을 보고 오는 길에 지도 한 장이 떨어졌어요']); }, onOpen: () => { scene.paused = true; }, onClose: () => { scene.paused = false; } }); // 밤하늘이 화면을 다 덮는 동안 농장은 안 그림
// 🎣 직접 낚시: 낚시터(또는 겨울 얼음 낚시터)를 누르면 물가로
let pierAt = null, baitHad = null; // 누른 낚시터 · 지난번 미끼 수 (한 판만큼 모이면 한 줄 알림)
const fishBoard = createFishBoard({ act: actResult, getState: () => state, sfx: digSfx, openDex: () => diary.show('fish'), onHang: (kind) => { setEditing(true); setGhost({ id: printId(kind), flip: false }); }, onPlace: (id) => { setEditing(true); setGhost({ id, flip: false }); }, hungry: () => !!state.expedition && !state.expedition.early, onOpen: () => { scene.paused = true; }, onClose: () => { scene.paused = false; scene.fishHint = ''; },
  look: () => ({ season: scene.season, when: { ...fishWhen(scene.hourNow(), state.weather === 'rain'), lake: scene.lakeSide(pierAt) } }) });
function openFishing(d) { pierAt = d; fishBoard.open(); }
function openSky() { if (!scene.isNight()) return skyBoard.rest(); localStorage.setItem(SKY_SEEN, '1'); scene.skyHint = ''; return state.stars?.sky || state.stars?.skies || state.unicorn?.open ? skyBoard.open() : openStarBook(); } // 하늘은 밤(19~6시)에만
// 🍄 숲의 심장 1층을 이기고 농장으로 돌아오면: 이끼 숲을 덮은 구름이 걷히고 그리로 화면을 옮겨 보여 줌
let mossNews = false, holdUntil = 0, popHeld = 0;
const inScene = () => document.body.classList.contains('scenic');
// 원정 중 · 장면(돌문이 열림, 이끼 숲이 드러남, 촌장이 말함)이 이어지는 동안 · 장면이 끝나고 잠깐
const outing = () => expUi.open || inScene() || performance.now() < holdUntil;
// 🚪 저절로 뜨는 창은 모두 이 줄에 세워 한 문으로만 내보냄 (먼저 선 것이 먼저). outing 동안은 통째로 기다렸다가 끝나면 차례로.
// 새로 만드는 창도 여기에만 — 다른 데서 따로 부르지 않음 (test/auto-pops.test.mjs 가 확인). 누른 결과로 뜨는 창(확인·납품 인사)은 바로 떠야 하니 해당 없음
const AUTO_POPS = [maybeRestored, maybeLevelUp, maybeHouseParty, maybeGoddessIntro, maybePremiumIntro, maybeGuestRoomIntro, maybeDigIntro, maybeMossOut, maybeMossIntro, maybeSpirit, maybeMapIntro, maybeMapKeep, maybeWheelIntro,
  maybeErrandIntro, maybeErrandBack, maybeRumorBack, maybeGuestHello, maybePenStress, maybeMerchantHello, maybeRecap, maybeReward, maybeBarnSay, maybeConvertNote, maybeWake, maybeWild, maybeUnicorn, maybeEnvoy, maybeFlea];
function autoPops() {
  if (outing()) { popHeld ||= Date.now(); return; }
  for (const f of AUTO_POPS) { if (popOpen() || outing()) break; f(); } // 앞의 것이 창을 열거나 장면을 시작했으면 거기서 멈춤
  popHeld = 0;
}
const popOpen = () => bigOpen() || printOpen() || diary.open || levelUpOpen || convertOpen || !$('confirm-pop').hidden || !$('showcase').hidden; // 한 번에 하나씩: 닫으면 다음 것
function showMoss(crew = null) { // crew: 심장의 빛을 따라 막 걸어 나온 펫들 — 안개 낀 심장 나무 앞에서 시작 (없으면 다른 창에서 열린 것)
  crew ||= state.expedition?.out || null; if (!(mossNews || crew) || expUi.open) return;
  mossNews = false; const s = scene.revealMoss?.(crew) || 0; if (!s) return;
  scenic(true); setTimeout(() => { maybeMossIntro(); if ($('thanks').hidden) scenic(false); }, (s + 0.7) * 1000); // 이어서 촌장이 말하면 그 말이 끝날 때 메뉴가 돌아옴
  setTimeout(() => { sfx.tada?.(); landTitle(t('이끼 숲')); }, (s - 2.6) * 1000);
}
// 장면이 이어지는 동안 메뉴를 거두고 글쇠도 안 받음 (촌장이 말할 때는 받음). 끝난 뒤 4초는 새 땅을 볼 틈: 밀린 창은 그 뒤에
function scenic(on) { const B = document.body.classList; if (on === B.contains('scenic')) return; B.toggle('scenic', on); if (!on) { holdUntil = performance.now() + 4000; B.add('scenic-back'); setTimeout(() => B.remove('scenic-back'), 700); } }
addEventListener('keydown', (e) => { if (inScene() && $('thanks').hidden) e.stopImmediatePropagation(); }, true);
// 새 땅에 들어섰을 때 화면 가운데 위로 떠오르는 땅 이름
function landTitle(name) { const el = document.createElement('div'); el.className = 'land-title'; el.textContent = name; document.body.appendChild(el); setTimeout(() => el.remove(), 3600); }
// 구름이 다 걷힌 뒤 촌장 할아버지가 땅의 힘을 일러 줌 (끝까지 들어야 봤음으로 적음: 그 전에 새로고침해도 다시 나옴)
// 이긴 뒤 문을 나서기 전이나 걸어 나오는 중에 새로고침했으면(농장이 아직 안개를 두르고 있음) 문에서 나오는 것부터 다시
function maybeMossOut() { if (state.expedition?.out && scene.mossFog && !scene.reveal && !expUi.open && document.visibilityState === 'visible' && introQuiet()) showMoss(state.expedition.out); }
function maybeMossIntro() {
  if (!state.expedition?.out || (scene.mossFog && !inScene()) || mossNews || expUi.open || document.visibilityState !== 'visible' || performance.now() < 5000 || !introQuiet(inScene())) return;
  const el = $('thanks'); clearTimeout(thanksTimer); scenic(true); scene.glideHome?.(); el.classList.add('low');
  chiefMoss(el, { close: () => { scene.glideOn?.(true); closeThanks(); scenic(false); setTimeout(() => el.classList.remove('low'), 290); }, tap: () => { sfx.plant?.(); scene.glideOn?.(); }, done: () => actResult({ type: 'mossSeen' }) });
}
// 🌀 영로: 조각을 다 맞추면 촌장과 나루가 찾아와 재료를 부탁 → 하나씩 건넴 → 돌문을 받아 놓을 자리를 고름 → 스르륵 열림. 어디까지 했는지는 농장에 저장돼 새로고침해도 이어짐
const spirit = () => state?.expedition?.spirit || null;
const spiritUi = createSpirit({ el: () => $('thanks'), act: (a) => actResult(a), view: spirit, fmt, sfx, close: () => { closeThanks(); scenic(false); setTimeout(() => $('thanks').classList.remove('low'), 290); }, hold: () => clearTimeout(thanksTimer), place: placeGate, enter: () => enterHeart(), land: (name) => { const z = state.frontier?.find((x) => x.name === name); if (z) goTo({ to: 'frontier', id: z.id }); } });
function maybeSpirit() {
  const v = spirit(); if (!v || expUi.open || relicBook || document.visibilityState !== 'visible' || performance.now() < 5000 || !introQuiet(inScene())) return;
  if (v.stage === 'call') spiritUi.call(); else if (v.stage === 'ready' && !spiritUi.later) spiritUi.ready(); else if (v.stage === 'open' && !v.told) { $('thanks').classList.toggle('low', inScene()); spiritUi.open(); } // 막 열린 문을 가리지 않게 아래에서
}
function renderSpirit() {
  const v = spirit(), chip = $('spirit-chip'); chip.hidden = !v || v.stage === 'call' || v.stage === 'open'; if (chip.hidden) return spiritUi.sync();
  const L = v.list || [], can = v.stage !== 'gather' || L.some((x) => !x.ok && x.have >= x.n);
  chip.classList.toggle('can', can); paint(chip, `🌀<span class="bt"> ${t('영로')}</span> <b>${v.stage === 'gather' ? `${L.filter((x) => x.ok).length}/${L.length}` : t('돌문 세우기')}</b>`); chip.title = t('나루에게 건넬 재료 보기'); spiritUi.sync();
}
$('spirit-chip').addEventListener('click', openSpirit);
function openSpirit() { const v = spirit(); if (v?.stage === 'place') return placeGate(); if (v?.stage === 'ready') return spiritUi.ready(); if (v?.stage === 'gather') return spiritUi.sheet(); }
// 돌문을 손에 듦: 자리를 누르면 놓이고(dropGhost), 처음이면 꾸미기를 닫고 열리는 장면으로
function placeGate() { if (!editing) setEditing(true); setGhost({ id: 'spirit-gate', flip: false }); }
function gatePlaced() {
  if (!spirit() || spirit().told || !scene.openGate?.()) return false; scenic(true); setGhost(null); setEditing(false); /* 장면부터: 꾸미기를 닫을 때 밀린 창이 끼어들지 않게 */ setTimeout(() => { maybeSpirit(); if ($('thanks').hidden) scenic(false); }, 4300); // 이어서 나루가 말하면 그 말이 끝날 때 메뉴가 돌아옴
  for (const [ms, f] of [[1200, 'quake'], [2300, 'unlock'], [3000, 'tada']]) setTimeout(() => sfx[f]?.(), ms); return true;
}
// 🧺 벼룩시장 돗자리: 안 쓰는 물건이 쌓이면 나루가 들고 옴 → 펴고 물건을 올림 → 이웃이 바꿔 간 보따리를 풂
const fleaUi = createFlea({ el: () => $('thanks'), act: (a) => actResult(a), view: () => state?.flea || null, sfx, close: () => closeThanks(), hold: () => clearTimeout(thanksTimer), place: (id) => { if (!editing) setEditing(true); setGhost({ id, flip: false, flea: true }); }, boosted: () => !!state?.boosted, ai: () => scene.aiName(),
  spot: (to) => { // 넓힌 돗자리가 지금 자리를 품고 놓일 곳 (없으면 null → 새 자리를 고름)
    const d = state.decor.find((x) => isMat(x.id)), n = d ? to.foot - FLEA.sizes[state.flea.lv].foot : -1; for (let s = 0; s <= 2 * n; s++) for (let a = 0; a <= n; a++) { const c = s - a; if (c >= 0 && c <= n && scene.canPlace(d.i - a, d.j - c, d.uid, to.foot, to.id)) return { i: d.i - a, j: d.j - c }; } return null;
  },
  coins: () => state.coins, price: (c) => iconize(`${fmtCost(c)}🪙`), pay: async (title, gain, cost) => { // 큰돈이라 늘 물어봄
    if (state.coins < cost) { toast(t('🪙 코인이 부족해요')); return false; }
    return (await confirmBox({ title: `🧵 ${title}`, body: `<p>${gain}</p><p>${t('{c}🪙 · 넓히고 나면 {n}🪙 남아요', { c: fmtCost(cost), n: fmt(Math.floor(state.coins - cost)) })}</p>`, buttons: [['go', t('넓히기'), 'go'], ['cancel', t('그냥 두기'), 'alt']] })) === 'go';
  },
  sewn: (uid) => { scene.focusDecor(uid); scene.fleaSew(uid); },
  thumb: (id) => { const th = decorThumb(id); return `<img src="${th.src}"${th.filter ? ` style="filter:${th.filter}"` : ''} alt="">`; }, name: (id) => tr(decorName(id)), face: (k) => { const from = state.kitchenBoxes.find((b) => b.id === k).from; return [VILLAGERS[from].img, tr(from)]; } });
function maybeFlea() {
  if (!state?.flea?.call || Date.now() < +(localStorage.getItem('fleaLater') || 0) || document.visibilityState !== 'visible' || performance.now() < 5000 || !introQuiet()) return;
  const wait = (h) => localStorage.setItem('fleaLater', Date.now() + h * 3600e3); wait(1); fleaUi.call(() => wait(24)); // 그냥 닫으면 한 시간 뒤, '조금 있다가'를 고르면 하루 뒤에 다시
}
// 🌌 밤하늘 망아지 길들이기: 아침에 무슨 일이 있었는지는 이웃 농부가 한마디로 알려 주고, 눌러앉은 날엔 카드 (움직임은 wild.js)
const HOOF = { img: '/assets/props/pet-pony-night-face.webp', name: '은빛 발자국' };
const wildSay = (lines, { no = false, by, ask } = {}) => fieldSay([], HOOF, [lines].flat().map((x) => t(x)).join('\n'), { off: true, no, by, ask });
// 며칠째인지는 말 대신 말발굽으로: 당근을 먹고 간 밤마다 하나씩 은빛 (fresh: 어젯밤에 찬 것)
const HOOF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="edge" d="M6.5 4.5C3 11 5 19.5 12 19.5S21 11 17.5 4.5"/><path class="shoe" d="M6.5 4.5C3 11 5 19.5 12 19.5S21 11 17.5 4.5"/><path class="nail" d="M5.7 9h.01M6.7 14.3h.01M12 19.4h.01M17.3 14.3h.01M18.3 9h.01"/></svg>';
const hooves = (n, need, fresh = false) => `<span class="wild-hooves" role="img" aria-label="${n}/${need}">${Array.from({ length: need }, (_, k) => `<i class="${k < n ? 'on' : ''}${fresh && k === n - 1 ? ' new' : ''}">${HOOF_SVG}</i>`).join('')}</span>`;
const wildAsk = (w, fresh = false) => ({ html: `${hooves(w.step || 0, w.need, fresh)}<button class="pbtn go">${t('🥕 당근 하나 놓기')}</button>`, go: wildPut });
// 답을 알려 주지 않고 다음에 해 볼 일 하나만 떠봄
const wildLine = (w) => (w.last ? ['문 앞까지 왔었네요! 우리 집이 마음에 드나 봐요', '하나만 더 놔둬 볼까요?'] : w.step > 1 ? ['어제보다 집 가까이 왔어요', '오늘은 조금 더 안쪽에 놔둬 볼까요?'] : w.step ? ['당근을 먹고 갔네요!', '오늘도 하나 놔둬 볼까요?'] : w.n ? ['은빛 발자국이 또 있어요!', '우리 당근 맛이 소문났나 봐요'] : ['배가 고팠던 걸까요?', '당근이라도 하나 놔둬 볼까요?']);
const WILD_HUSH = [['쉿, 모른 척하세요', '자꾸 보면 티 나요'], ['밤까지 기다려 봐요', '저도 아까부터 궁금해 죽겠어요']];
async function wildPut() {
  if (!(state.stock?.carrot > 0)) return wildSay(['당근이라도 놔두고 싶은데', '창고에 하나도 없네요'], { no: true });
  const at = scene.wild?.here(), r = await actResult({ type: 'wildCarrot' }); if (!r.ok) return;
  if (at) scene.lookAt(at);
  const h = scene.hourNow(); wildSay([h >= 19 || h < 6 ? '금방 오지 않을까요?' : '해가 지면 오지 않을까요?', '우린 멀찍이서 봐요']);
}
// 💾 저장 파일이 깨지거나 없어져 백업으로 되살아난 뒤 처음 여는 화면: 촌장이 언제 농장인지 알림. '고맙습니다' 를 눌러야 본 것으로 (그 전에 닫으면 다음에 다시)
function maybeRestored() {
  const L = state?.restored; if (!L || maybeRestored.on || document.visibilityState !== 'visible' || !versionChecked || !introQuiet(true)) return; // true: 어제의 농장·새 버전 소식보다 먼저
  maybeRestored.on = updateNotice = true; clearTimeout(thanksTimer);
  const when = L.at && new Date(L.at).toLocaleString(getLang() === 'ko' ? 'ko-KR' : 'en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const el = $('thanks'); el.classList.remove('out');
  // keep-scroll-ok: 한 번 띄움
  el.innerHTML = `<div class="card update">
    <div class="person"><img src="/assets/portraits/chief.webp" alt=""></div>
    <div class="body">
      <div class="who">${t('촌장 할아버지')}</div>
      <div class="say">${when ? t('농부 양반, 놀라지 말게. 농장 장부가 그만 못 쓰게 됐지 뭔가. 다행히 내가 따로 베껴 둔 게 있어 그대로 되살려 놓았네.') : t('농부 양반, 미안하네. 농장 장부가 그만 못 쓰게 됐는데 베껴 둔 것도 없지 뭔가. 새 장부를 펼쳐 놓았네.')}</div>
      <div class="notice"><b>📌 ${t('공고')}</b>${when ? t('{d}의 농장으로 되살렸어요', { d: `<b>${when}</b>` }) : t('새 농장으로 시작했어요')}</div>
      <div class="btns"><button class="pbtn go" data-update="later" data-restored>${t('고맙습니다')}</button></div>
      ${L.kept ? `<small class="upd-hint">${t('못 쓰게 된 저장 파일은 {f} 로 남겨 뒀어요', { f: esc(L.kept) })}</small>` : ''}
    </div></div>`;
  el.hidden = false;
}
async function maybeWild() {
  const w = state?.wild; if (!w?.news || maybeWild.on || $('loading') || document.visibilityState !== 'visible' || editing || performance.now() < 5000 || !introQuiet()) return;
  if (w.here && w.news !== 'home') return; // 밤손님이 와 있는 동안엔 조용히
  const foal = scene.wild; if (foal && foal.mode !== 'wait' && (foal.mode !== 'away' || scene.t - foal.t0 < 1.6)) return; // 날아가는 모습과 먹다 남긴 당근을 다 본 뒤에, 새 발자국으로
  const { news, n } = w, at = scene.wild?.focus(); maybeWild.on = true; setTimeout(() => { maybeWild.on = false; }, 4000);
  await actResult({ type: 'wildSeen' });
  if (at) scene.lookAt(at);
  const talk = (...a) => setTimeout(() => wildSay(...a), 900); // 발자국이 화면에 들어온 뒤에
  if (news === 'came') return n ? talk(wildLine(w), { ask: wildAsk(w) }) : talk(['어젯밤에 누가 다녀갔나 봐요', '배가 고팠던 걸까요?']);
  if (news === 'rumor') return talk(['말은 당근이라면 사족을 못 쓴다던데…', '여기 하나 놔두면 또 오지 않을까요?'], { by: 'naru', ask: wildAsk(w) });
  if (news === 'idle') return talk(['요즘은 통 안 오네요', '당근이 없어서 그럴까요?'], { ask: wildAsk(w) });
  if (news === 'left') return talk(['당근이 그대로예요', '오늘 밤엔 모른 척해 볼까요?']);
  if (news === 'ate') return talk(wildLine(w), { ask: wildAsk(w, true) });
  setTimeout(() => {
    sfx.tada?.(); const el = $('dig-pop'); el.dataset.pet = 'wild'; el.hidden = false;
    el.innerHTML = `<div class="sp-card done"><img class="sp-pet" src="/assets/props/pet-pony-night-face.webp" alt=""><div class="sp-txt"><b>${t('밤하늘 망아지')}</b><span class="sp-gain">${t(n > 1 ? '식구가 하나 더 늘었어요' : '우리 농장에 눌러앉았어요')}</span>${hooves(w.need, w.need, true)}<small>${t('별빛 마구간을 놓아 주면 거기서 살아요')}</small></div></div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(showDigPop.t);
    showDigPop.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, 9000);
  }, 1100);
}
// 🦄 별을 다 이은 뒤 농장으로 돌아오면: 하늘에서 내려오는 모습을 보여 주고, 내려앉으면 카드 한 번
async function maybeUnicorn() {
  if (!state?.unicorn?.news || maybeUnicorn.on || $('loading') || document.visibilityState !== 'visible' || editing || performance.now() < 5000 || !introQuiet() || !$('dig-pop').hidden || scene.paused) return;
  const uni = scene.uni; if (!uni) return; if (!uni.landed) { if (!uni.called) { uni.call(); scene.lookAt(uni.spotsNow().door); } return; } if (scene.t - uni.t0 < 0.9) return;
  maybeUnicorn.on = true; setTimeout(() => { maybeUnicorn.on = false; }, 4000);
  if (!(await actResult({ type: 'unicornSeen' })).ok) return;
  sfx.tada?.(); sfx.dip?.('neigh'); const el = $('dig-pop'); el.dataset.pet = 'unicorn'; el.hidden = false;
  el.innerHTML = `<div class="sp-card done"><img class="sp-pet" src="/assets/props/pet-pony-unicorn-face.webp" alt=""><div class="sp-txt"><b>${t('유니콘')}</b><span class="sp-gain">${t('별을 이어 준 농부를 찾아왔어요')}</span><small>${t('무지개 마구간을 놓아 주면 거기서 살아요')}</small></div></div>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(showDigPop.t);
  showDigPop.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, 9000);
}
// 🎩 네 물의 주인을 모두 놓아준 뒤 농장으로 돌아오면: 물길로 헤엄쳐 와 꾸벅 인사하고, 카드 한 번
async function maybeEnvoy() {
  if (!state?.byeol?.news || maybeEnvoy.on || $('loading') || document.visibilityState !== 'visible' || editing || performance.now() < 5000 || !introQuiet() || !$('dig-pop').hidden || scene.paused) return;
  const E = scene.envoy; if (!E) return; if (!E.landed) { if (!E.called) { E.call(); scene.lookAt(E.spotsNow().door, 2.6); } return; } if (scene.t - E.t0 < 2.4) return;
  maybeEnvoy.on = true; setTimeout(() => { maybeEnvoy.on = false; }, 4000);
  if (!(await actResult({ type: 'byeolSeen' })).ok) return;
  sfx.tada?.(); const el = $('dig-pop'); el.dataset.pet = 'envoy'; el.hidden = false;
  el.innerHTML = `<div class="sp-card done"><img class="sp-pet" src="/assets/props/pet-turtle-byeol-face.webp" alt=""><div class="sp-txt"><b>${t('별주부')}</b><span class="sp-gain">${t('용왕님의 심부름으로 물길을 따라왔어요')}</span><small>${t('토끼 찾는 벽보를 놓아 주면 거기서 지내요')}</small></div></div>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(showDigPop.t);
  showDigPop.t = setTimeout(() => { el.classList.remove('show'); setTimeout(() => { if (!el.classList.contains('show')) el.hidden = true; }, 400); }, 9000);
}
const ENVOY_SAY = ['실례하오. 벽보 붙일 자리 하나 내어 주시겠소?', '혹 귀가 긴 분을 보셨소?', '물이 맑아 오는 길이 즐거웠소'];
async function onWildClick(what) {
  if (what === 'envoy') { scene.envoy.pat(); const n = onWildClick.n = ((onWildClick.n ?? -1) + 1) % ENVOY_SAY.length; return fieldSay([], { img: '/assets/props/pet-turtle-byeol-face.webp', name: '별주부' }, t(ENVOY_SAY[n]), { off: true }); }
  if (what === 'unicorn') { scene.uni.pat(); return fieldSay([], { img: '/assets/props/pet-pony-unicorn-face.webp', name: '유니콘' }, t('무지개 마구간을 놓아 주면 거기서 살 거예요'), { off: true }); }
  const w = state?.wild; if (!w) return;
  if (what === 'foal') {
    if (w.wait) { scene.wild.pat(); return wildSay('별빛 마구간을 놓아 주면 거기서 살 거예요'); }
    if (w.last) return scene.wild.pat();
    if (!scene.wild.scare() || w.pass) return; // 스쳐 가는 밤엔 그냥 날아가기만
    await actResult({ type: 'wildScare' }, () => {});
    return setTimeout(() => wildSay(['너무 가까이 갔나 봐요', '다음엔 모른 척해 볼까요?'], { no: true }), 3300);
  }
  if (w.carrot) return wildSay(pickOf(WILD_HUSH));
  closeFarmer(); // 묻는 창에도 농부가 있으니 말풍선은 접음
  const pick = await confirmBox({ title: t('🌙 은빛 발자국'), body: `<div class="wild-ask"><img src="/assets/portraits/farmer.webp" alt=""><div><p>${wildLine(w).map((x) => t(x)).join('<br>')}</p>${hooves(w.step || 0, w.need)}</div></div>`, buttons: [['go', t('🥕 당근 하나 놓기'), 'go'], ['cancel', t('그냥 두기'), 'alt']] });
  if (pick === 'go') wildPut();
}
// 🌳 돌문이나 심장 나무로: 못 들어가는 까닭은 그 자리에서 이웃 농부가 말함
async function enterHeart() {
  const X = state?.expedition, run = X?.run; if (!X?.heart) return;
  if (run?.phase === 'run' && !run.floor) { const pick = await confirmBox({ title: t('🗺️ 원정대가 아직 동굴에 있어요'), body: `<p>${t('다녀온 뒤에 들어갈 수 있어요')}</p>`, buttons: [['go', t('원정 이어 가기'), 'go'], ['cancel', t('나중에'), 'alt']] }); if (pick === 'go') expUi.start(); return; }
  if (!run?.star && !X.maps) return fieldSay([], { img: '/assets/props/moss-gate.webp', name: '숲의 심장' }, t('들어가려면 보물지도가 한 장 있어야 해요'), { no: true });
  return expUi.start(false, true);
}
function openRelicBook(season = null) {
  relicBook = { season: season || currentSeason(state?.season) };
  renderRelicBook();
  $('relicbook').hidden = false;
}
function closeRelicBook() { relicBook = null; $('relicbook').hidden = true; $('relicbook').innerHTML = ''; }
function renderRelicBook() {
  if (!relicBook) return;
  const el = $('relicbook'), reset = el.dataset.season !== relicBook.season;
  el.dataset.season = relicBook.season;
  setHtmlKeepScroll(el, `<div class="sb-card" role="dialog" aria-modal="true">
    <div class="sb-head"><b>⛏️ ${t('유물 도감')}</b><button class="close" data-rb-close title="${t('닫기 (Esc)')}">×</button></div>
    ${relicBookBody(state, relicBook.season, iconize, fmtCost)}
  </div>`, { reset });
}
$('relicbook').addEventListener('click', (e) => {
  const xb = e.target.closest('[data-exp-open]'); if (xb) { closeRelicBook(); return expUi.start(xb.dataset.expOpen === 'guide'); }
  const b = e.target.closest('[data-rb-season]');
  if (b) { relicBook.season = b.dataset.rbSeason; return renderRelicBook(); }
  if (e.target.closest('[data-rb-close]') || e.target === e.currentTarget) closeRelicBook();
});
addEventListener('keydown', (e) => {
  if (relicBook && e.key === 'Escape') { e.stopPropagation(); closeRelicBook(); }
}, true);
// 🔭 별자리 도감 (관측소를 누름): 계절마다 8개, 켠 별은 밝게 · 아직인 별은 흐린 점선 밑그림
let starBook = null;
function openStarBook(season = null) {
  starBook = { season: season || currentSeason(state?.season) };
  renderStarBook();
  $('starbook').hidden = false;
}
function closeStarBook() { starBook = null; $('starbook').hidden = true; $('starbook').innerHTML = ''; }
function renderStarBook() {
  if (!starBook) return;
  const el = $('starbook'), reset = el.dataset.season !== starBook.season; // 별을 주워 다시 그릴 땐 보던 자리 그대로, 계절을 바꾸면 맨 위
  el.dataset.season = starBook.season;
  setHtmlKeepScroll(el, `<div class="sb-card" role="dialog" aria-modal="true">
    <div class="sb-head"><b>🔭 ${t('별자리 도감')}</b><button class="close" data-sb-close title="${t('닫기 (Esc)')}">×</button></div>
    ${starBookBody(state, starBook.season, iconize, fmtCost)}
  </div>`, { reset });
}
$('starbook').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sb-season]');
  if (b) { starBook.season = b.dataset.sbSeason; return renderStarBook(); }
  if (e.target.closest('[data-sb-close]') || e.target === e.currentTarget) closeStarBook();
});
addEventListener('keydown', (e) => {
  if (starBook && e.key === 'Escape') { e.stopPropagation(); closeStarBook(); }
}, true);

// 🥚 황금알 깨기 연출: 알이 흔들흔들 → (누르거나 잠깐 뒤) 쩍 갈라지며 빛이 터짐 → 안에서 나온 것
const EGG_PRIZE = {
  coins: { icon: '🪙', title: '코인이 쏟아졌어요!', line: '🐔 닭이 꼬불쳐 둔 비상금이래요' },
  sun: { icon: '☀️', title: '아침햇볕이 들어 있었어요!', line: '🐔 해 뜰 때 몰래 한 줌 담아 뒀대요' },
  water: { icon: '💧', title: '진짜이슬이 들어 있었어요!', line: '🐔 새벽마다 한 방울씩 모았대요' },
};
let eggOpen = null;
function showEggOpen(uid) {
  const el = $('egg-open');
  clearTimeout(eggOpen?.timer);
  eggOpen = { uid, cracked: false };
  el.className = 'egg-open';
  for (const k of ['.eo-icon', '.eo-amt', '.eo-title', '.eo-line']) el.querySelector(k).textContent = '';
  el.querySelector('.cd-hint').textContent = t('톡톡… 안에서 뭔가 움직여요');
  const ok = el.querySelector('.cd-ok');
  ok.hidden = true; ok.textContent = t('좋아요!');
  el.querySelector('.cd-burst').innerHTML = '';
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('in');
  for (const ms of [60, 380, 760, 900]) setTimeout(() => { if (eggOpen && !eggOpen.cracked) sfx.knock?.(1); }, ms); // 톡, 톡… 톡톡
  eggOpen.timer = setTimeout(crackEgg, 1300);
}
async function crackEgg() { // 이때 비로소 받음: 위쪽 코인·햇볕·이슬도 알이 깨지면서 함께 오름
  const el = $('egg-open'), E = eggOpen;
  if (!E || E.cracked) return;
  E.cracked = true;
  clearTimeout(E.timer);
  const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'collectGoldenEgg', uid: E.uid }) }).then((x) => x.json()).catch(() => ({}));
  E.got = true; if (r.state) update(r.state);
  if (eggOpen !== E) return;
  const p = r.ok && EGG_PRIZE[r.kind];
  if (!p) return closeEggOpen(); // 그사이 다른 탭에서 이미 주웠으면 알림 없이 조용히 닫힘
  el.querySelector('.eo-icon').innerHTML = iconize(p.icon);
  el.querySelector('.eo-amt').textContent = `+${fmtCost(r.n)}`;
  el.querySelector('.eo-title').textContent = t(p.title);
  el.querySelector('.eo-line').textContent = t(p.line);
  el.classList.add('cracked');
  el.querySelector('.cd-hint').textContent = '';
  el.querySelector('.cd-burst').innerHTML = Array.from({ length: 22 }, (_, k) => {
    const a = (k / 22) * 360 + Math.random() * 12, r = 150 + Math.random() * 160, s = 8 + Math.random() * 12;
    return `<i style="--a:${a}deg;--r:${r}px;--s:${s}px;--d:${(Math.random() * 0.15).toFixed(2)}s"></i>`;
  }).join('');
  el.classList.add('popped');
  sfx.tada?.();
  eggOpen.timer = setTimeout(() => { el.querySelector('.cd-ok').hidden = false; }, 700);
}
function closeEggOpen() {
  const el = $('egg-open');
  if (!eggOpen) return;
  clearTimeout(eggOpen.timer);
  eggOpen = null;
  el.classList.remove('in');
  setTimeout(() => { if (!eggOpen) { el.hidden = true; el.className = 'egg-open'; } }, 250);
}
$('egg-open').addEventListener('click', (e) => {
  if (!eggOpen) return;
  if (!eggOpen.cracked) return crackEgg(); // 아무 데나 눌러도 바로 깨짐
  if (e.target.closest('.cd-ok') || !e.target.closest('.eo-stage')) closeEggOpen();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && eggOpen) (eggOpen.cracked ? closeEggOpen() : crackEgg()); });

async function onPetClick(uid, x, y) {
  const p = petInfo(uid);
  if (!p) return;
  if (p.gift) {
    const r = await actResult({ type: 'collectGift', uid });
    if (r.ok) {
      scene.petReact(uid, 'gift');
      const item = r.gift.item && state.decorCatalog.find((d) => d.id === r.gift.item);
      // 하트 5개 능력으로 늘어난 선물은 이유를 덧붙임
      const why = r.gift.why === 'night' ? t(' (🌙 밤새 창고를 지켜서 ×2)') : r.gift.why === 'shiny' && !item ? t(' (✨ 반짝이 줍기 ×3)')
        : r.gift.why === 'snow' ? t(' (❄️ 겨울이라 신나서 ×2)') : r.gift.why === 'dew' ? t(' (💧 털에 모은 진짜이슬 +{n})', { n: r.gift.water }) : r.gift.why === 'shell' ? t(' (🐚 물놀이 조개 ×1.5)') : r.gift.why === 'berry' ? t(' (🍓 산딸기 따 오기 ×2)') : '';
      if (item) return showPetTreasure(p, item);
      toast(t('🎁 {name}의 선물: {gift}', { name: esc(p.name), gift: item ? `✨ ${tr(item.name)}` : r.gift.coins ? `+${r.gift.coins}🪙` : `+${r.gift.fert}🧪` }) + why);
    }
    return;
  }
  const r = await actResult({ type: 'petAnimal', uid });
  if (!r.ok) return;
  scene.petReact(uid, 'pat');
  if (!r.gained && r.hearts < 5 && petInfo(uid)?.loveRoom > 0) toast(t('💗 방금 쓰다듬었어요 — 조금 있다 또 쓰다듬으면 애정이 올라요'));
  petCardUid = uid;
  petCardHome = false;
  renderPetCard(x, y);
}

// ---------- 소원 우물: 누르면 날씨를 10분 동안 정함 ----------
let wishCardOpen = false;
// 🪙 소원은 값이 커서(다음 레벨 문턱의 0.5%, 계절은 3배) 빌기 전에 한 번 물음 · '다음부터 묻지 않기'를 고르면 이 브라우저에선 바로 빎
const WISH_NOASK = 'ai-farm-wish-noask';
async function confirmWish(what, cost, mins) {
  if (localStorage.getItem(WISH_NOASK)) return true;
  const pick = await confirmBox({
    title: t('{c}🪙을 내고 소원을 빌까요?', { c: fmt(cost) }),
    body: `<p>${t('{what} — {m}분 동안 이어져요', { what, m: mins })}</p>
      <p class="muted">${t('가진 코인 {a}🪙 → {b}🪙', { a: fmt(Math.floor(state.coins)), b: fmt(Math.max(0, Math.floor(state.coins - cost))) })}</p>
      <label class="cf-check"><input type="checkbox" data-noask> ${t('다음부터 묻지 않기')}</label>`,
    buttons: [['go', `🪙 ${t('빌기')}`, 'go'], ['cancel', t('취소'), 'alt']],
  });
  if (pick === 'go' && $('confirm-pop').querySelector('[data-noask]')?.checked) localStorage.setItem(WISH_NOASK, '1');
  return pick === 'go';
}
const minLeft = (ms) => Math.max(1, Math.ceil(ms / 60_000));
const hasWell = () => !!state?.decor?.some((d) => d.id === 'wishing-well');
// wishCardMode: 'well' = 소원 우물을 눌러 엶 (코인으로 빌기만) · 'ticket' = 상단 계절을 눌러 엶 (🎫 티켓으로 바꾸기만)
let wishCardMode = 'well';
function renderWishCard(x, y) {
  const card = $('wish-card'), w = state?.wish, tk = w?.tickets || 0, well = hasWell() && wishCardMode === 'well';
  if (!wishCardOpen || !w || (!well && !tk)) { card.hidden = true; wishCardOpen = false; return; }
  const snow = currentSeason(state.season) === 'winter'; // 겨울엔 비 대신 눈 (효과는 같음)
  const now = w.weather ? t(w.weather === 'rain' ? (snow ? '❄️ 소원대로 눈이 와요 ({m}분 남음)' : '🌧️ 소원대로 비가 와요 ({m}분 남음)') : '☀️ 소원대로 맑아요 ({m}분 남음)', { m: minLeft(w.leftMs) })
    : t(w.natural === 'rain' ? (snow ? '지금은 눈이 와요' : '지금은 비가 와요') : '지금은 맑아요');
  const rest = t('코인을 던져 날씨를 빌어 보세요 (10분 동안)');
  const seasons = w.seasonCost != null; // 서버가 계절 소원을 알 때만 (예전 서버면 날씨만)
  const sNow = !seasons ? '' : w.season ? t('{icon} 소원대로 {name}이에요 ({m}분 남음)', { icon: SEASON_INFO[w.season].icon, name: t(SEASON_INFO[w.season].name), m: minLeft(w.seasonLeftMs) })
    : t('지금은 {name}이에요 (날짜대로)', { name: t(SEASON_INFO[w.naturalSeason].name) });
  const sOff = state.coins < w.seasonCost ? 'disabled' : '';
  const off = state.coins < w.cost ? 'disabled' : '';
  const cur = w.season || w.naturalSeason;
  // 🎫 계절 티켓 줄: 한 장에 1시간 (지금 빌어 둔 계절을 고르면 1시간 늘림 · 날짜대로인 지금 계절은 못 고름)
  // 🎫 티켓 줄은 상단 계절로 열었을 때만 (우물 창엔 코인 소원만 — 둘이 함께 나오면 헷갈림)
  const tickets = !tk ? '' : `<span class="muted">🎫 ${t('계절 티켓 {n}장 — 한 장에 1시간', { n: tk })}</span>
      <div class="wish-btns">${SEASONS.map((k) => `<button class="pbtn" data-ticket="${k}" ${!w.season && k === cur ? 'disabled' : ''} title="${t(SEASON_INFO[k].name)}">${SEASON_INFO[k].icon} ${t(SEASON_INFO[k].name)}${w.season === k ? ` ${t('+1시간')}` : ''}</button>`).join('')}</div>`;
  if (!well) { // 우물 없이 티켓만
    card.innerHTML = iconize(`<div class="face tk">🎫</div><div class="info"><b>${t('계절 티켓')}</b><span>${sNow}</span>${tickets}</div><button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  } else card.innerHTML = iconize(`<img class="face well" src="/assets/props/wishing-well.webp" alt="">
    <div class="info"><b>${t('소원 우물')}</b><span>${now}</span><span class="muted">${rest}</span>
      <div class="wish-btns"><button class="pbtn" data-wish="clear" ${off}>☀️ ${t('맑게')} ${w.cost.toLocaleString()}🪙</button><button class="pbtn" data-wish="rain" ${off}>${snow ? `❄️ ${t('눈 내리게')}` : `🌧️ ${t('비 내리게')}`} ${w.cost.toLocaleString()}🪙</button></div>
      ${!seasons ? '' : `<span class="wish-sep">${sNow}</span><span class="muted">${t('계절을 빌면 1시간 동안 그 계절이에요 · {c}🪙', { c: w.seasonCost.toLocaleString() })}</span>
      <div class="wish-btns">${SEASONS.map((k) => `<button class="pbtn" data-season="${k}" ${sOff || (k === (w.season || w.naturalSeason) ? 'disabled' : '')} title="${t(SEASON_INFO[k].name)}">${SEASON_INFO[k].icon} ${t(SEASON_INFO[k].name)}</button>`).join('')}</div>`}</div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeWishCard(); };
  for (const b of card.querySelectorAll('[data-wish]')) b.onclick = async (e) => {
    e.stopPropagation();
    if (!(await confirmWish(b.dataset.wish === 'rain' ? (snow ? `❄️ ${t('눈 내리게')}` : `🌧️ ${t('비 내리게')}`) : `☀️ ${t('맑게')}`, w.cost, 10))) return;
    if (await act({ type: 'makeWish', weather: b.dataset.wish })) toast(t(b.dataset.wish === 'rain' ? (snow ? '❄️ 눈이 내리기 시작해요 (10분)' : '🌧️ 비가 내리기 시작해요 (10분)') : '☀️ 하늘이 맑아졌어요 (10분)'));
    renderWishCard();
  };
  for (const b of card.querySelectorAll('[data-season]')) b.onclick = async (e) => {
    e.stopPropagation();
    const info = SEASON_INFO[b.dataset.season];
    if (!(await confirmWish(`${info.icon} ${t(info.name)}`, w.seasonCost, 60))) return;
    if (await act({ type: 'seasonWish', season: b.dataset.season })) toast(t('{icon} {name}이 왔어요 (1시간)', { icon: info.icon, name: t(info.name) }));
    renderWishCard();
  };
  for (const b of card.querySelectorAll('[data-ticket]')) b.onclick = async (e) => {
    e.stopPropagation();
    const info = SEASON_INFO[b.dataset.ticket];
    const r = await actResult({ type: 'seasonTicket', season: b.dataset.ticket });
    if (r.ok) toast(t('🎫 {icon} {name}이 왔어요 (1시간) · 남은 티켓 {n}장', { icon: info.icon, name: t(info.name), n: r.left }));
    renderWishCard();
  };
  if (x == null) return;
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 300)}px`;
  card.style.top = `${Math.max(8, y - 110)}px`;
}
// ---------- 공방·소 목장: 누르면 무엇으로 무엇을 만드는지, 지금 일하는지, 재료가 창고에 얼마나 있는지 ----------
let errandPick = '', errandKind = null, errandUnfold = false, errandSayK = Math.floor(Math.random() * 60); // 📮 심부름센터: 연 봉투(할 일 · null = 봉투 고르기) · 고른 이웃('' = 🎲 아무나) · 막 열었는지
let workCardId = null, workCardUid = null; // 목장·닭장은 누른 그 건물(uid)
const perHour = (every, n) => Math.round((3600 / every) * n);
const fmtMin = (sec) => Math.round((sec / 60) * 10) / 10;
// 목장·닭장 하나가 실제로 일하는 빠르기: 증축 배율 × 많을 때 몫(eff) × 자리(😣·🌿 place)
const workRate = (u) => (u?.speed || 1) * (u?.eff ?? 1) * (u?.place ?? 1) * (u?.care ?? 1); // 증축 × 많으면 덜 일함 × 자리 × 💚 일꾼이 돌봄
const fmtX = (x) => String(Math.round(x * 100) / 100);
// 증축 줄: 지금 → 다음 레벨 배율, 값, 다음 모습이 바뀌는 레벨
function upgradeRow(d, u, what) {
  const nextTier = [3, 6].find((n) => n > u.lv);
  const short = state.coins < u.cost;
  return `<div class="up"><span><b>⬆ ${t('증축 Lv.{a} → {b}', { a: u.lv, b: u.lv + 1 })}</b> <span class="muted">${t('{what} ×{a} → ×{b}', { what, a: fmtX(u.speed), b: fmtX(u.next) })}</span>
    ${nextTier ? `<br><span class="muted">${t('🏡 Lv.{n}에 모습이 바뀌어요', { n: nextTier })}</span>` : ''}</span>
    <button class="pbtn" data-up="${d.uid}" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(u.cost - Math.floor(state.coins)) })}"` : ''}>${fmt(u.cost)}🪙${short ? `<small>${t('{n} 부족', { n: fmt(u.cost - Math.floor(state.coins)) })}</small>` : ''}</button></div>${upgradeAllRow(d.id)}`;
}
// 🔨 같은 종류 모두 한 단계: 맵에 놓인 그 종류가 둘 이상일 때. 레벨이 낮은 곳부터, 코인이 모자라면 되는 데까지 (값은 모두 올릴 때 합계)
function upgradeAllRow(id) {
  const ups = state.decor.filter((x) => x.id === id).map((x) => state.decorUp?.[x.uid]).filter(Boolean);
  if (ups.length < 2) return '';
  const total = ups.reduce((a, u) => a + u.cost, 0), cheapest = Math.min(...ups.map((u) => u.cost));
  const lo = Math.min(...ups.map((u) => u.lv)), hi = Math.max(...ups.map((u) => u.lv)), name = tr(state.decorCatalog.find((c) => c.id === id)?.name || '');
  const short = state.coins < cheapest;
  return `<div class="up"><span><b>🔨 ${t('모든 {name} 한 단계 올리기', { name })}</b><br><span class="muted">${t('{n}곳 · 지금 Lv.{lv} · 레벨이 낮은 곳부터, 코인이 되는 데까지', { n: ups.length, lv: lo === hi ? lo : `${lo}~${hi}` })}</span></span>
    <button class="pbtn" data-upall="${id}" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(cheapest - Math.floor(state.coins)) })}"` : ''}>${fmt(total)}🪙<small>${t('모두 올리면')}</small></button></div>`;
}
// 창고·마을회관 카드: 맵에서 건물을 누르면 지금 레벨과 다음 레벨 효과, 올리기 버튼 (예전엔 상점에 있었음)
// 🏠 농가: 맵에 모습이 없는 농장 설비 (자동 수확기·자동 파종기). 예전 상점 자리
// 농가 증축 단계가 모자라 아직 못 짓는 꾸미기 (여신 조각상·이름팻말 등)
const houseLocked = (d) => !!d.house && (state.houseTier || 1) < d.house;
// 🏠 이 단계 증축으로 생기는 것 (한 줄씩): 모습 · 바로 받는 혜택 · 새로 지을 수 있는 건물(값·효과)
function houseBenefits(h) {
  const ds = (h.unlocks || []).map((id) => state.decorCatalog.find((d) => d.id === id)).filter(Boolean);
  return [
    t('🏡 농가가 {n}단계 모습으로 커져요', { n: h.tier }),
    ...(h.perks || (h.perk ? [h.perk] : [])).map((x) => t(x)), // 증축하자마자 받는 혜택이 먼저
    ...ds.map((d) => `🔓 <b>${tr(d.name)}</b> ${t('짓기 ({c}🪙)', { c: fmt(d.cost) })} — ${tr(d.perk || '')}`),
  ];
}
const houseBenefitList = (h) => `<ul class="hup-list">${houseBenefits(h).map((x) => `<li>${x}</li>`).join('')}</ul>`;
// 🏠 농가 증축 줄: 다음 단계와 값. 농장 레벨이 모자라면 몇 레벨부터인지
function houseUpRow() {
  const h = state.houseNext;
  if (!h) return `<div class="up"><span><b>🏠 ${t('농가 증축')}</b><br><span class="muted">${t('끝까지 증축했어요')}</span></span><span class="pbtn done">✔</span></div>`;
  const lock = state.level < h.level, short = !lock && state.coins < h.cost;
  const btn = lock ? `<span class="pbtn done">🔒 ${t('농장 Lv.{n}', { n: h.level })}</span>`
    : `<button class="pbtn" data-hup="1" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(h.cost - Math.floor(state.coins)) })}"` : ''}>${fmt(h.cost)}🪙${short ? `<small>${t('{n} 부족', { n: fmt(h.cost - Math.floor(state.coins)) })}</small>` : `<small>${t('증축')}</small>`}</button>`;
  return `<div class="up hup"><span><b>🏠 ${t('농가 증축 {a} → {b}단계', { a: state.houseTier || 1, b: h.tier })}</b>${houseBenefitList(h)}</span>${btn}</div>`;
}
function houseCardHtml() {
  const s = state, rows = s.upgrades.filter((u) => !OFF_SHOP.has(u.id)).map((u) => {
    const short = u.cost != null && s.coins < u.cost;
    const btn = u.cost == null ? `<span class="pbtn done">✔ ${t('설치됨')}</span>`
      : `<button class="pbtn" data-bup="${u.id}" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(u.cost - Math.floor(s.coins)) })}"` : ''}>${fmt(u.cost)}🪙${short ? `<small>${t('{n} 부족', { n: fmt(u.cost - Math.floor(s.coins)) })}</small>` : `<small>${t('들이기')}</small>`}</button>`;
    return `<div class="up"><span><b>${u.emoji} ${tr(u.name)}</b><br><span class="muted">${tr(u.desc)}</span></span>${btn}</div>`;
  }).join('');
  return `<img class="face shop" src="${buildingSrc('house', s.houseTier)}" alt=""><div class="info"><b>🏠 ${t('농가')} <span class="muted">${t('{n}단계', { n: s.houseTier || 1 })} · ${t('농장 설비')}</span></b>${houseUpRow()}${plotsRow(t('잠긴 밭을 2칸씩 넓혀요 (밭 확장 Lv.{a}/{b})', { a: state.upgrades.find((x) => x.id === 'plots')?.level ?? 0, b: state.upgrades.find((x) => x.id === 'plots')?.max ?? 0 }))}${rows}
    <span class="muted">${t('🔒 잠긴 밭을 누르면 밭을 넓혀요 · 🔨 꾸미기에서 새 밭 구획·스프링클러·물길')}</span></div>`;
}
// 🪧 구획 팻말 자리 고르기 (마을회관 카드): 밭 하나를 위에서 본 작은 그림에 팻말 자리를 표시해 미리보기
const FIELD_SIGN_SPOTS = [['top', '꼭대기'], ['gate', '입구 옆'], ['front', '앞 모서리']];
function fieldSignPreview(spot) {
  // 마름모 밭(위 32,6 · 오른쪽 58,19 · 아래 32,32 · 왼쪽 6,19) · 입구는 왼쪽 아래 변 가운데쯤
  const at = { top: [32, 6], gate: [16.5, 26.5], front: [32, 32] }[spot], [x, y] = at, post = spot === 'top' ? 9 : 5;
  return `<svg viewBox="0 -14 64 50" width="88" height="69" aria-hidden="true">
    <path d="M32 6 L58 19 L32 32 L6 19 Z" fill="#7a5232" stroke="#e8dcc4" stroke-width="1.8"/>
    <path d="M32 9.5 L51 19 M25.5 12.8 L45 22.5 M19 16 L38.5 25.8" stroke="#5c3a20" stroke-width="1" fill="none"/>
    <path d="M13.2 22.6 L19.8 25.9" stroke="#7a5232" stroke-width="3"/>
    <path d="M${x} ${y} V${y - post}" stroke="#5a3414" stroke-width="1.8"/>
    <rect x="${x - 8}" y="${y - post - 11}" width="16" height="11.5" rx="2" fill="#c98f52" stroke="#4a2a10" stroke-width=".9"/>
    <image href="/assets/sprites/crop-pumpkin-4.svg" x="${x - 6}" y="${y - post - 11}" width="12" height="11" preserveAspectRatio="xMidYMax meet"/>
  </svg>`;
}
function fieldSignRow() {
  const cur = state.fieldSign || 'top';
  return `<div class="up fsign"><span><b>🪧 ${t('구획 팻말 자리')}</b><br><span class="muted">${t('구획 16칸이 모두 같은 작물이면 그 작물 · 섞였으면 빈 팻말')}</span></span>
    <div class="fsign-opts">${FIELD_SIGN_SPOTS.map(([k, name]) => `<button class="fsign-opt${k === cur ? ' on' : ''}" data-fsign="${k}">${fieldSignPreview(k)}<small>${t(name)}</small></button>`).join('')}</div></div>`;
}
function buildingCardHtml(id) {
  if (id === 'house') return houseCardHtml();
  const s = state, u = s.upgrades.find((x) => x.id === id);
  if (!u || !s.buildings[id]) return null;
  const short = u.cost != null && s.coins < u.cost, nextTier = BLD_TIERS[id].find((n) => n > u.level);
  return `<img class="face shop" src="${buildingSrc(id, u.level)}" alt=""><div class="info"><b>${u.emoji} ${tr(u.name)} <span class="muted">Lv.${u.level}</span></b>
    <div class="up"><span><b>⬆ ${t('Lv.{a} → {b}', { a: u.level, b: u.level + 1 })}</b><br><span class="muted">${u.desc}</span>
    ${nextTier ? `<br><span class="muted">${t('🏡 Lv.{n}에 모습이 바뀌어요', { n: nextTier })}</span>` : ''}</span>
    <button class="pbtn" data-bup="${id}" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(u.cost - Math.floor(s.coins)) })}"` : ''}>${fmt(u.cost)}🪙${short ? `<small>${t('{n} 부족', { n: fmt(u.cost - Math.floor(s.coins)) })}</small>` : ''}</button></div>${id === 'hall' ? fieldSignRow() : ''}</div>`;
}
// 🟫 아직 16칸까지 안 넓힌 밭: 넓힐 첫 칸 번호 · 그 구획에 있는 칸 수 · 모든 구획을 채우기까지 남은 칸 (다 넓혔으면 null)
// 밭 확장은 놓인 순서대로 2칸씩 채우므로 덜 넓힌 구획은 늘 마지막 하나
function fieldGap() {
  const total = 16 * state.fields.length, have = state.plots.length;
  return have < total ? { at: have, have: have % 16, left: total - have } : null;
}
const growCost = () => { const c = state.upgrades.find((u) => u.id === 'plots')?.cost; return c == null ? '' : ` · ${fmt(c)}🪙`; };
// 🟫 밭 +2칸 줄: 잠긴 밭 카드와 농가 카드에 같이. 사도 카드가 열려 있어서 연달아 넓힘
function plotsRow(note) {
  const s = state, u = s.upgrades.find((x) => x.id === 'plots');
  if (!u) return '';
  if (u.cost == null) return `<div class="up"><span><b>🟫 ${t('밭 +2칸')}</b><br><span class="muted">${t(u.more ? '이 구획은 다 넓혔어요 — 🔨 꾸미기에서 새 밭 구획을 사서 놓으면 더 넓힐 수 있어요' : '밭을 모두 넓혔어요')}</span></span><span class="pbtn done">✔</span></div>`;
  const short = s.coins < u.cost;
  return `<div class="up"><span><b>🟫 ${t('밭 +2칸')}</b><br><span class="muted">${note}</span></span>
    <button class="pbtn" data-bup="plots" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(u.cost - Math.floor(s.coins)) })}"` : ''}>${fmt(u.cost)}🪙${short ? `<small>${t('{n} 부족', { n: fmt(u.cost - Math.floor(s.coins)) })}</small>` : `<small>${t('넓히기')}</small>`}</button></div>`;
}
// 잠긴 밭을 눌렀을 때: 밭 확장 (+2칸) 카드
function plotsCardHtml() {
  const s = state, u = s.upgrades.find((x) => x.id === 'plots');
  if (!u) return null;
  return `<span class="face" style="font-size:34px;line-height:52px;text-align:center">🔒</span><div class="info"><b>${t('잠긴 밭')} <span class="muted">${t('밭 확장 Lv.{a}/{b}', { a: u.level, b: u.max })}</span></b>${plotsRow(t('누를 때마다 2칸씩 넓혀요 — 카드를 닫지 않고 연달아 넓힐 수 있어요'))}</div>`;
}
function workCardHtml(id) {
  if (id.startsWith('bld:')) return buildingCardHtml(id.slice(4));
  if (id === 'shop:plots') return plotsCardHtml();
  const s = state, name = tr(s.decorCatalog.find((c) => c.id === id)?.name || '');
  const d = workCardUid != null ? s.decor.find((x) => x.uid === workCardUid) : null, u = d && s.decorUp?.[d.uid];
  const tier = d ? decorTier(d) : 1, img = tier > 1 ? `${id}-${tier}` : id;
  const head = (extra = '') => `<img class="face shop" src="/assets/props/${img}.webp" alt=""><div class="info"><b>${name}${u?.lv ? ` <span class="muted">Lv.${u.lv}</span>` : ''}</b>${extra}`;
  // 같은 종류 모두 합친 속도 (건물마다 증축 레벨이 다름)
  const total = (kind) => s.decor.filter((x) => x.id === kind).reduce((a, x) => a + workRate(s.decorUp?.[x.uid]), 0);
  // 🐄🐔 많이 지었으면: 몇 곳까지 다 일하는지, 이 건물은 얼마나 일하는지 (증축한 것부터 다 일함)
  const crowdNote = (kind) => {
    const n = s.decor.filter((x) => x.id === kind).length, free = s.crowdFree;
    if (!free || n <= free) return '';
    const eff = u?.eff ?? 1;
    return `<span class="state${eff < 1 ? ' warn' : ''}">${eff < 1 ? t('😮‍💨 같은 건물이 많아 이곳은 {p}%만 일해요 — 증축하면 앞자리로 와서 다 일해요', { p: Math.round(eff * 100) }) : t('💪 이곳은 다 일해요')}</span>
      <span class="muted">${t('{n}곳 중 {f}곳까지 다 일하고, 넘는 곳은 하나마다 조금씩 덜 일해요 (농장 레벨 4마다 +1곳)', { n, f: free })}</span>`;
  };
  // 😣·🌿 자리: 세 변 이상이 목장·닭장이면 답답, 둘레 절반 이상을 꾸몄으면 넉넉
  const moodNote = () => careNote() + moodLine();
  // 💚 일꾼이 돌본 곳: 남은 분 · 아니면 일꾼이 가끔 돌보러 온다는 안내
  const careNote = () => {
    const m = s.penMood || {}, p = Math.round(((m.care || 1.2) - 1) * 100);
    return (u?.care ?? 1) > 1 ? `<span class="state">${t('💚 일꾼이 돌봐 줘서 {m}분 동안 생산 +{p}%', { m: u.careMin || 1, p })}</span>`
      : `<span class="muted">${t('💚 일꾼이 가끔 돌보러 와요 — 돌본 뒤 {m}분 동안 생산 +{p}%', { m: m.careMin || 10, p })}</span>`;
  };
  const moodLine = () => {
    const m = s.penMood || { stress: 0.8, calm: 1.15 }, down = Math.round((1 - m.stress) * 100), up = Math.round((m.calm - 1) * 100);
    if (u?.mood === 'stress') return `<span class="state warn">${t('😣 세 변 이상이 목장·닭장으로 막혀 동물들이 답답해해요 — 생산 −{p}%', { p: down })}</span>
      <span class="muted">${t('두 변 이상을 트고 둘레에 꽃·장식·길·울타리를 두면 🌿 +{p}%', { p: up })}</span>
      <button type="button" class="pbtn mini pr-btn" data-pen-relief>🪄 ${t('답답함 한 번에 풀기')}</button>`;
    if (u?.mood === 'calm') return `<span class="state">${t('🌿 둘레가 넉넉해 동물들이 편안해요 — 생산 +{p}%', { p: up })}</span>`;
    return `<span class="muted">${t('🌿 둘레 칸 절반 이상을 꽃·장식·길·울타리로 꾸미면 생산 +{p}%', { p: up })}</span>`;
  };
  // 🧬 종자 연구소: 두 갈래 연구 (씨앗 절약 · 품종 개량)
  if (id === 'seed-lab') {
    const L = s.seedLab || { mult: 1, yield: 0 };
    const row = (uid) => {
      const u = s.upgrades.find((x) => x.id === uid);
      if (!u) return '';
      if (u.build) { // 🏗️ 증축 공사 중
        const left = Math.max(0, Math.ceil((u.build.doneAt - Date.now()) / 1000)), pct = Math.min(100, 100 - (left * 1000 / Math.max(1, u.build.doneAt - u.build.at)) * 100);
        const hms = `${Math.floor(left / 3600)}:${String(Math.floor(left / 60) % 60).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
        return `<div class="up"><span><b>${u.emoji} ${t('{n}단계 증축 중', { n: u.build.to })} <span class="muted lab-clock">${hms}</span></b><br><span class="lab-bar"><i style="width:${pct.toFixed(1)}%"></i></span></span><span class="pbtn done">🏗️</span></div>`;
      }
      if (u.cost == null) return `<div class="up"><span><b>${u.emoji} ${tr(u.name)} <span class="muted">Lv.${u.level}</span></b><br><span class="muted">${u.labMore ? t('🏗️ 증축하면 더 연구할 수 있어요') : t(uid === 'seedLab' ? '증축을 모두 마쳤어요' : '연구를 모두 마쳤어요')}</span></span><span class="pbtn done">${u.labMore ? '🔒' : '✔'}</span></div>`;
      if (u.need) return `<div class="up"><span><b>${u.emoji} ${tr(u.name)} <span class="muted">Lv.${u.level}/${u.max}</span></b><br><span class="muted">${u.need}</span></span><span class="pbtn done">🔒</span></div>`;
      const short = s.coins < u.cost, lack = fmt(u.cost - Math.floor(s.coins));
      return `<div class="up"><span><b>${u.emoji} ${tr(u.name)} <span class="muted">Lv.${u.level}/${u.max}</span></b><br><span class="muted">${u.desc}</span></span>
        <button class="pbtn" data-bup="${uid}" ${short ? `disabled title="${t('코인 {n} 부족', { n: lack })}"` : ''}>${fmt(u.cost)}🪙${short ? `<small>${t('{n} 부족', { n: lack })}</small>` : `<small>${t(uid === 'seedLab' ? '증축' : '연구')}</small>`}</button></div>`;
    };
    return head(`<span class="recipe">${t('🌱 씨앗값 −{a}% · 🧺 수확 덤 +{b}%', { a: Math.round((1 - L.mult) * 100), b: Math.round(L.yield * 100) })}</span>
      <span class="muted">${t('씨앗값이 싸지면 같은 햇빛·물로 더 많이 심어요 · 수확 덤은 ⭐ 숙련과 곱해져요')}</span>
      ${row('seedSave')}${row('seedYield')}${row('seedLab')}</div>`);
  }
  // 📮 심부름센터: 의뢰서 한 장 — 할 일(특등급 손님 모셔 오기 · 동물 밥 주기) · 누구를 · 보수를 채우고 도장. 맡기면 심부름꾼이 자리를 비우고 다녀옴
  if (id === 'errand-center') {
    const E = s.errand || {}, P = E.pet, G = E.eggs, J = E.job, R = E.rumor, who = (s.kitchenBoxes || []).filter((b) => b.open), lack = (c) => s.coins < c;
    const face = (b) => (VILLAGERS[b.from]?.img ? `<img src="/assets/portraits/${VILLAGERS[b.from].img}.webp" alt="">` : `<i>${VILLAGERS[b.from]?.face || b.emoji}</i>`);
    const crop = (b) => s.crops.find((x) => x.id === b.likes);
    // 골라 부르기: 코인 + 그 이웃이 좋아하는 특등급 작물 E.gift 개
    const want = (b) => ({ emoji: crop(b)?.emoji || '✨', ok: (s.stock?.[`prem-${b.likes}`] || 0) >= E.gift });
    const top = (line, gone = false) => `<img class="face er-face${gone ? ' er-gone' : ''}" src="/assets/portraits/errand.webp" alt=""><div class="info"><b>${name}</b><p class="er-say${gone ? ' muted' : ''}">${line}</p>`;
    if (J) { // 🏃 다녀오는 중
      const left = Math.max(0, J.doneAt - Date.now()), pct = Math.min(100, 100 - (left / Math.max(1, J.doneAt - J.at)) * 100), bx = J.pick && (s.kitchenBoxes || []).find((b) => b.id === J.pick);
      const where = J.kind === 'pet' ? t('🍖 동물들 밥 주러 갔어요') : J.kind === 'eggs' ? t('🥚 황금알 찾으러 갔어요') : bx ? t('📮 {from}께 갔어요', { from: tr(bx.from) }) : t('📮 특등급 손님을 찾으러 갔어요');
      return `${top(where, true)}</div><div class="er-paper er-away"><div class="er-bar"><i style="width:${pct.toFixed(1)}%"></i></div><b class="er-clock">🏃 ${Math.floor(Math.ceil(left / 1000) / 60)}:${String(Math.ceil(left / 1000) % 60).padStart(2, '0')}</b></div>`;
    }
    const can = E.open && !E.busy, kind = errandKind === 'pet' && P ? 'pet' : errandKind === 'eggs' && G ? 'eggs' : errandKind === 'rumor' && R ? 'rumor' : errandKind === 'guest' ? 'guest' : null;
    if (!kind) { // ✉️ 먼저 봉투 고르기: 의뢰마다 편지 한 통
      const env = (k, seal, title, sub, off, lock) => `<button type="button" class="er-env${off ? ' off' : ''}${lock ? ' lock' : ''}" ${lock ? 'disabled' : `data-errand-kind="${k}"`}><span class="er-flap"></span><b class="er-seal">${seal}</b><span class="er-env-t">${title}</span><small>${sub}</small></button>`;
      const gSub = !E.open ? t('특등급 밭이 열리면') : E.busy ? t('게시판에 이미 있어요') : `${fmt(E.cost)}🪙${E.today ? ` ×${2 ** E.today}` : ''}`;
      return `${top(t('무슨 일을 맡기실래요?'))}</div><div class="er-envs">${env('guest', '📮', t('특등급 손님 모셔 오기'), gSub, !can)}${P ? env('pet', '🍖', t('동물 밥 주기'), P.done ? t('오늘은 배불러요') : `🐾${P.hungry} · ${fmt(P.cost)}🪙${P.today ? ` ×${2 ** P.today}` : ''}`, P.done || !P.n) : ''}${G ? env('eggs', '🥚', t('황금알 줍기'), G.n ? t('지금 {n}개', { n: G.n }) : t('아직 없어요'), !G.n) : ''}${R ? env('rumor', '🗺️', t('보물지도 소문 알아보기'), R.doneAt ? `⏳ ${hms(R.doneAt - Date.now())}` : R.today ? t('내일 또 가요') : `${fmt(R.cost)}🪙`, R.doneAt || R.today) : env('rumor', '🗺️', t('보물지도 소문 알아보기'), t('🔒 발굴지를 지으면'), true, true)}</div>${naruAside()}`; // 소문은 발굴지를 지어야 열림: 그 전엔 잠긴 봉투로
    }
    const pick = who.find((b) => b.id === errandPick && want(b).ok);
    if (!pick) errandPick = '';
    const line = kind === 'rumor' ? t(R.doneAt ? '여기저기 소문을 내 뒀어요. 누군가 들고 나타날 거예요!' : R.today ? '오늘은 한 장 구해 왔잖아요. 내일 또 알아볼게요!' : ERRAND_SAY.rumor[errandSayK % ERRAND_SAY.rumor.length])
      : kind === 'eggs' ? (G.n ? ((a) => t(a[errandSayK % a.length], { k: spoken(G.nth), n: spoken(G.take) }))(!G.take ? ERRAND_SAY.eggsOne : G.nth > 1 ? ERRAND_SAY.eggsAgain : ERRAND_SAY.eggs) : t('닭들이 아직 품고 있어요. 조금 있다 불러 주세요!'))
      : kind === 'pet' ? (P.done ? t('동물들은 오늘 벌써 배불러요. 내일 또 갈게요!') : P.today ? t('간식 바구니 다시 채워서 한 바퀴 더 돌고 올게요!') : t('간식 바구니 챙겨서 한 바퀴 돌고 올게요!'))
      : !E.open ? t('특등급 밭이 열리면 모셔 올 분이 생겨요.') : E.busy ? t('게시판에 특등급 주문이 벌써 붙어 있어요.')
      : pick ? t(ERRAND_SAY.pick[errandSayK % ERRAND_SAY.pick.length], { from: tr(pick.from), crop: tr(crop(pick)?.name || '') }) : t(ERRAND_SAY.any[errandSayK % ERRAND_SAY.any.length]);
    const tile = (k, inner, ok, title) => `<button type="button" data-errand-pick="${k}" class="${errandPick === k ? 'on' : ''}" title="${title}" ${ok ? '' : 'disabled'}>${inner}</button>`;
    const cost = kind === 'eggs' ? 0 : kind === 'rumor' ? R.cost : kind === 'pet' ? P.cost : E.cost, w = kind === 'guest' && pick && want(pick);
    const ok = kind === 'eggs' ? G.n > 0 : kind === 'rumor' ? !R.doneAt && !R.today && !lack(cost) : kind === 'pet' ? !P.done && P.n > 0 && !lack(cost) : can && !lack(cost);
    const times = kind === 'rumor' || kind === 'eggs' ? 0 : kind === 'pet' ? P.today : E.today, up = kind === 'eggs' && G.nth > 1 && G.take ? ` <em class="er-up">${t('오늘 {n}번째', { n: G.nth })}</em>` : times ? ` <em class="er-up">×${2 ** times}</em>` : '';
    const rows = [`<div class="er-head"><button type="button" class="er-back" data-errand-kind="">‹ ${t('다른 의뢰')}</button><b>${kind === 'eggs' ? `🥚 ${t('황금알 줍기')} <small>${t('지금 {n}개', { n: G.n })}</small>` : kind === 'rumor' ? `🗺️ ${t('보물지도 소문 알아보기')}` : kind === 'pet' ? `🍖 ${t('동물 밥 주기')} <small>🐾${P.hungry}</small>` : `📮 ${t('특등급 손님 모셔 오기')}`}</b></div>`];
    if (kind === 'guest') rows.push(`<div class="er-line er-tall"><span class="er-k">${t('누구를')}</span><div class="errand-who">${tile('', `<b class="bp-face"><i>🎲</i></b><span>${t('아무나')}</span>`, can, t('아무나'))}${who.map((b) => { const x = want(b); return tile(b.id, `<b class="bp-face">${face(b)}</b><span>${tr(b.from)}</span><small class="${x.ok ? '' : 'short'}">✨${x.emoji}×${E.gift}</small>`, can && x.ok, tr(b.from)); }).join('')}</div></div>`);
    if (kind === 'rumor' && !R.doneAt) rows.push(`<div class="er-line"><span class="er-k">${t('언제')}</span><b class="er-when">${t('{h}시간 뒤', { h: R.hours })}</b></div>`);
    if (kind === 'rumor' && R.doneAt) rows.push(`<div class="er-bar er-wait"><i style="width:${Math.min(100, 100 - ((R.doneAt - Date.now()) / Math.max(1, R.doneAt - R.at)) * 100).toFixed(1)}%"></i></div><b class="er-clock">⏳ ${hms(R.doneAt - Date.now())}</b>`);
    else rows.push(`<div class="er-line er-pay"><span class="er-k">${t('보수')}</span><b class="${lack(cost) ? 'short' : ''}">${kind === 'eggs' ? G.take ? t('황금알 {n}개', { n: G.take }) : t('하나뿐이라 공짜') : `${fmt(cost)}🪙`}${up}${w ? ` · ✨${w.emoji}×${E.gift}` : ''}</b><button type="button" class="er-stamp" data-errand-go ${ok ? '' : 'disabled'}>${t('맡기기')}</button></div>`);
    const unfold = errandUnfold; errandUnfold = false; // 봉투를 막 열었을 때만 펼쳐지는 움직임 (1초마다 다시 그려도 되풀이하지 않게)
    return `${top(line)}</div><div class="er-paper${unfold ? ' er-unfold' : ''}">${rows.join('')}</div>`;
  }
  if (id === 'goddess-statue') {
    return head(`<span class="recipe">${t('🛒 떠돌이 상인이 더 자주 찾아와요 (간격 ×{x})', { x: 0.7 })}</span>
      <span class="recipe">${t('📋 의뢰를 납품할 때 보상을 원하는 자원으로 골라 받아요')}</span>
      <span class="muted">${t('물병의 물이 마르지 않는 마을의 수호 여신이에요')}</span></div>`);
  }
  if (id === 'cow-pen') {
    if (!d || !u) return null;
    const n = s.cowPens, milk = s.stock?.milk || 0;
    const cheese = s.workshops?.['cheese-workshop'];
    return head(`<span class="recipe">${t('🐄 이 목장: {m}분마다 🥛 우유 한 병', { m: fmtMin(s.cowEvery / workRate(u)) })}</span>
      <span class="muted">${n > 1 ? t('목장 {n}곳 합쳐 시간당 {h}병', { n, h: perHour(s.cowEvery, total('cow-pen')) }) : t('시간당 {h}병', { h: perHour(s.cowEvery, workRate(u)) })}</span>
      ${crowdNote('cow-pen')}${moodNote()}
      <span class="state">${s.stockCap ? t('📦 창고에 우유 {n}병', { n: milk.toLocaleString() }) : t('창고가 없어서 짜자마자 {c}🪙에 팔려요', { c: s.goods.find((g) => g.id === 'milk').sell })}</span>
      <span class="muted">${cheese?.paused ? t('⏸ 치즈 공방이 멈춰 있어서 우유가 창고에 쌓여요') : cheese ? t('🧀 치즈 공방이 창고 우유를 치즈로 만들어요 (×{x} 값)', { x: cheese.mult }) : t('🧀 치즈 공방을 지으면 우유를 치즈로 비싸게 팔아요')}</span>
      ${upgradeRow(d, u, t('🥛 우유'))}</div>`);
  }
  // 🥚 황금 닭장: 무엇이 나오는지·언제인지는 말하지 않고 닭 이야기로 — 닭장 앞을 살펴보고 싶게
  if (id === 'golden-coop') {
    const e = d && s.goldenEggs?.[d.uid], min = (e?.left ?? Infinity) / 60_000;
    const mood = e?.egg ? t('✨ 방금 닭이 아주 뿌듯한 표정을 지었어요… 농장 어딘가를 잘 살펴보세요 👀')
      : min < 15 ? t('🐔 닭이 안절부절못해요. 곧 무슨 일이 생길 것 같은데…')
      : min < 40 ? t('🐔 닭이 자꾸 닭장 쪽을 힐끔거려요')
      : t('🐔 지금은 모이 쪼느라 바빠요. 방해하지 마세요');
    return head(`<span class="recipe keep">${t('🐔 이 동네에서 제일 비싼 닭이 살아요. 본인도 알아요')}</span>
      <span class="muted keep">${t('아무도 안 볼 때 농장 어딘가에 반짝이는 걸 몰래 숨겨 둬요. 보이면 망설이지 말고 주워요 — 닭은 쿨해요')}</span>
      <span class="muted keep">${t('안에 뭐가 들었는지는 깨 봐야 알아요 🤫')}</span>
      <span class="state keep">${mood}</span></div>`);
  }
  if (id === 'chicken-coop') {
    if (!d || !u) return null;
    const n = s.decor.filter((x) => x.id === id).length;
    return head(`<span class="recipe">${t('🐔 이 닭장: {m}분마다 🧪 비료 하나', { m: fmtMin(s.coopEvery / workRate(u)) })}</span>
      <span class="muted">${n > 1 ? t('닭장 {n}곳 합쳐 시간당 {h}개', { n, h: perHour(s.coopEvery, total(id)) }) : t('시간당 {h}개', { h: perHour(s.coopEvery, workRate(u)) })}</span>
      ${crowdNote(id)}${moodNote()}
      ${tier > 1 ? `<span class="state">${t('🐣 병아리들이 엄마 닭을 졸졸 따라다녀요')}</span>` : ''}
      ${upgradeRow(d, u, t('🧪 비료'))}</div>`);
  }
  const w = s.workshops?.[id];
  if (!w) return null;
  const made = `${w.emoji} ${tr(w.made)}`;
  const ins = w.inputs.map((x) => `${x.emoji} ${tr(x.name)}`).join(' · ');
  const speed = w.every < 60 ? t('{s}초마다 하나씩', { s: w.every }) : t('{m}분마다 하나씩', { m: w.every / 60 });
  const rate = w.shops > 1 ? t('{n}곳이라 시간당 {h}개', { n: w.shops, h: perHour(w.every, w.shops) }) : t('시간당 {h}개', { h: perHour(w.every, w.shops) });
  const cur = w.inputs.find((x) => x.id === w.working);
  const state1 = w.paused
    ? `<span class="state">${t('⏸ 멈춤 — 재료를 쓰지 않아 창고에 쌓여요')}</span>`
    : cur
    ? `<span class="state">${t('⚙️ {name|으로} {made|을} 만드는 중', { name: `${cur.emoji} ${tr(cur.name)}`, made: tr(w.made) })}</span><div class="bar"><i style="width:${Math.round(w.progress * 100)}%"></i></div>`
    : `<span class="state">${s.stockCap ? t('💤 재료를 기다려요 — 창고에 재료가 들어오면 다시 일해요') : t('📦 창고가 있어야 재료를 모아 일해요')}</span>`;
  const pick = !w.stopped && w.inputs.filter((x) => !x.locked).length > 1; // 재료가 여럿이면 하나씩 아껴 둘 수 있음
  const rows = w.inputs.map((x) => {
    const have = x.locked ? t('농장 Lv.{n}부터', { n: x.level }) : t('창고 {n}개', { n: x.have.toLocaleString() }), gain = x.spared ? t('아껴 두는 중') : t('하나에 +{c}🪙', { c: x.coins.toLocaleString() }), name = `<b>${x.emoji} ${tr(x.name)}</b>`;
    return `<li class="${x.locked ? 'off' : ''} ${x.id === w.working ? 'now' : ''} ${x.spared ? 'spared' : ''}">${pick && !x.locked ? `<span>${name}<br>${have} · ${gain}</span><button class="pbtn ${x.spared ? '' : 'alt'} spare" data-spare="${x.id}" data-on="${x.spared ? 0 : 1}">${x.spared ? `▶ ${t('다시 쓰기')}` : `🧺 ${t('아껴 두기')}`}</button>` : `<span>${name} ${have}</span><span>${gain}</span>`}${x.keep && !x.spared ? `<small class="keep-note">${t('📋 주문에 낼 {n}개는 쓰지 않고 남겨요', { n: x.keep.toLocaleString() })}</small>` : ''}</li>`;
  }).join('');
  const milkTip = id === 'cheese-workshop' && !s.cowPens ? `<span class="muted">${t('🐄 소 목장이 있어야 우유가 들어와요')}</span>` : '';
  return head(`<span class="recipe">${ins} → ${made} <span class="muted">(${t('재료 값 ×{x}', { x: w.mult })})</span></span>
    <span class="muted">${speed} · ${rate}</span>${state1}${milkTip}
    <ul class="ins">${rows}</ul>
    ${w.count ? `<span class="muted">${t('서버를 켠 뒤로 {n}개 만들었어요', { n: w.count.toLocaleString() })}</span>` : ''}
    <button class="pbtn ${w.paused ? '' : 'alt'} pause" data-pause="${w.paused ? 0 : 1}" title="${t(w.paused ? '다시 재료를 써서 만들어요' : '멈춘 동안은 재료가 창고에 쌓여요 (주문 납품용 등)')}">${w.paused ? `▶ ${t('다시 만들기')}` : `⏸ ${t('잠깐 멈추기')}`}</button></div>`);
}
let fsignHover = null; // 🪧 마을회관 카드에서 마우스를 올린 팻말 자리 (미리보기)
let errandSeal = null; // 🔴 의뢰서에 도장을 찍는 중: 맡기자마자 카드가 '다녀오는 중'으로 바뀌면 도장이 허공에 찍히므로, 다 찍을 때까지 그대로 둠
function renderWorkCard(x, y) {
  if (errandSeal && workCardId === 'errand-center' && x == null) return;
  dropSeal();
  const card = $('work-card'), html = workCardId && workCardHtml(workCardId);
  // 마을회관 카드가 열린 동안은 모든 구획에 팻말 미리보기 (올린 자리 → 고른 자리)
  scene.signPreview = html && workCardId === 'bld:hall' ? fsignHover || state.fieldSign || 'top' : null;
  if (!html) { card.hidden = true; workCardId = null; return; }
  card.innerHTML = iconize(`${html}<button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeWorkCard(); };
  if (x == null) return;
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 360)}px`;
  card.style.top = `${Math.max(8, Math.min(y - 110, innerHeight - card.offsetHeight - 8))}px`;
}
// 창고·마을회관 레벨 올리기 (작업 카드·창고 창 공용)
async function upgradeBuilding(id) {
  const before = buildingSrc(id, state.upgrades.find((x) => x.id === id)?.level);
  if (!(await act({ type: 'upgrade', id }))) return false;
  const lv = state.upgrades.find((x) => x.id === id)?.level;
  toast(buildingSrc(id, lv) !== before ? t('🏡 {name} Lv.{n} — 모습이 바뀌었어요!', { name: t(BUILDING_KO[id]), n: lv }) : t('⬆ {name} Lv.{n}', { name: t(BUILDING_KO[id]), n: lv }));
  return true;
}
// 주문 게시판을 누르면 (또는 다음 목표 '납품할 수 있는 주문'을 누르면) 창고·주문 칸으로
function boardClick(x, y) {
  // 패널을 접어 뒀으면: 패널은 그대로 두고 창고·주문 칸만 그 옆에 작은 창으로
  if (panelOff()) return openBarnPop(x, y, 'board');
  // 주문 칸이 스크롤로 밀려 있으면: 그 칸으로 옮기고 반짝여 어디인지 알려 줌
  // 이미 보이면: 패널 전체 대신 주문 카드만 들썩 (납품할 수 있는 주문은 납품 버튼이 통통)
  const el = $('barn-panel'), box = el.closest('aside').getBoundingClientRect(), o = $('orders').getBoundingClientRect();
  const seen = o.top >= box.top && o.top < box.bottom - 60;
  const replay = (x, cls) => { x.classList.remove(cls); void x.offsetWidth; x.classList.add(cls); };
  if (!seen) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    replay(el, 'flash');
    return;
  }
  nudgeOrders();
}
const panelOff = () => document.body.classList.contains('panel-off');
// 창고·주문 창: 패널을 접어 둔 채 창고나 주문 게시판을 누르면, 패널의 창고·주문 칸(#barn-panel)을
// 이 창으로 옮겨 누른 자리 옆에 띄움 (패널은 접힌 그대로). 닫거나 패널을 펼치면 제자리로 돌려 놓음
let barnPop = null; // { from: 'barn' | 'board' }
const barnHome = document.createComment('barn-panel');
function openBarnPop(x, y, from) {
  closeWorkCard();
  const pop = $('barn-pop'), el = $('barn-panel');
  if (!barnPop) { el.before(barnHome); pop.append(el); }
  barnPop = { from };
  renderBarnPop();
  pop.hidden = false;
  pop.scrollTop = 0;
  const w = pop.offsetWidth, h = pop.offsetHeight, top = parseFloat(getComputedStyle(document.body).getPropertyValue('--hud-bottom')) || 108;
  pop.style.left = `${Math.max(8, Math.min(x + 18, innerWidth - w - 8))}px`;
  pop.style.top = `${Math.max(top + 8, Math.min(y - 120, innerHeight - h - 150))}px`;
  if (from === 'board') requestAnimationFrame(() => { $('orders').scrollIntoView({ block: 'nearest' }); nudgeOrders(); });
}
function closeBarnPop() {
  if (!barnPop) return;
  barnPop = null;
  barnHome.replaceWith($('barn-panel'));
  $('barn-pop').hidden = true;
}
// 창고에서 열면 맨 위에 창고 레벨 올리기 줄
function renderBarnPop() {
  if (!barnPop) return;
  const up = $('barn-pop').querySelector('.bp-up'), html = barnPop.from === 'barn' && buildingCardHtml('barn');
  up.hidden = !html;
  if (html && up.dataset.html !== html) { up.dataset.html = html; up.innerHTML = iconize(html); }
}
$('barn-pop').addEventListener('click', async (e) => {
  if (e.target.closest('.close')) return closeBarnPop();
  const b = e.target.closest('[data-bup]');
  if (b && !b.disabled && (await upgradeBuilding(b.dataset.bup))) renderBarnPop();
});
addEventListener('pointerdown', (e) => {
  if (barnPop && !e.target.closest('#barn-pop, #sell-menu, #thanks, .toast')) closeBarnPop();
}, true);
function nudgeOrders() {
  const replay = (x, cls) => { x.classList.remove(cls); void x.offsetWidth; x.classList.add(cls); };
  $('orders').querySelectorAll('.order:not(.wait)').forEach((c, k) => { c.style.animationDelay = `${k * 60}ms`; replay(c, 'nudge'); });
  $('orders').querySelectorAll('.order.ready [data-deliver]').forEach((b) => replay(b, 'nudge'));
}
let lastDown = { x: 0, y: 0 }; // 마지막으로 누른 화면 자리 (맵 클릭으로 여는 카드 위치)
addEventListener('pointerdown', (e) => { lastDown = { x: e.clientX, y: e.clientY }; }, true);
function dropSeal() { errandSeal = null; document.querySelector('.er-stampmark')?.remove(); } // 의뢰서가 닫히거나 바뀌면 도장도 함께 사라짐
function closeWorkCard() { dropSeal(); errandKind = null; workCardId = null; workCardUid = null; $('work-card').hidden = true; scene.signPreview = null; }
// ⏸ 잠깐 멈추기 / ▶ 다시 만들기 (카드는 1초마다 다시 그려지므로 카드에 한 번만 걸어 둠)
$('work-card').addEventListener('pointerover', (e) => {
  const spot = e.target.closest('[data-fsign]')?.dataset.fsign || null;
  if (spot === fsignHover || workCardId !== 'bld:hall') return;
  fsignHover = spot;
  scene.signPreview = spot || state.fieldSign || 'top';
});
$('work-card').addEventListener('pointerleave', () => { fsignHover = null; if (workCardId === 'bld:hall') scene.signPreview = state.fieldSign || 'top'; });
$('work-card').addEventListener('click', async (e) => {
  if (errandSeal) return; // 도장을 찍는 동안엔 한 번 더 눌려도 그대로
  if (e.target.closest('[data-pen-relief]')) { e.stopPropagation(); closeWorkCard(); return void penReliefFlow(); }
  const hup = e.target.closest('[data-hup]');
  if (hup) {
    e.stopPropagation();
    if (hup.disabled) return;
    const h = state.houseNext; // 값이 커서 한 번 더 물음 — 무엇이 생기는지 다시 보여 주고
    if (h && await confirmBox({
      title: t('{c}🪙으로 농가를 {n}단계로 증축할까요?', { c: fmt(h.cost), n: h.tier }),
      body: `<p>${t('증축하면 생기는 것')}</p>${houseBenefitList(h)}<p class="muted">${t('가진 코인 {a}🪙 → {b}🪙', { a: fmt(Math.floor(state.coins)), b: fmt(Math.max(0, Math.floor(state.coins - h.cost))) })}</p>`,
      buttons: [['go', `🏠 ${t('증축')}`, 'go'], ['cancel', t('취소'), 'alt']],
    }) !== 'go') return;
    const r = await actResult({ type: 'upgradeHouse' });
    if (r?.ok) { closeWorkCard(); showVillageParty('done', r.tier, r.tier === state.guestTier ? guestRoomUnlock() : ''); } // 🛏️ 3단계: 다락 손님방 소식을 잔치 화면 안에 함께
    return;
  }
  const ep = e.target.closest('[data-errand-pick], [data-errand-kind]');
  if (ep) {
    e.stopPropagation();
    if (ep.disabled) return;
    if (ep.dataset.errandKind != null) { errandKind = ep.dataset.errandKind || null; errandUnfold = !!errandKind; } else errandPick = ep.dataset.errandPick;
    if (errandKind) errandSayK++; // 열 때마다 다음 말로 (같은 말이 잇달아 나오지 않게)
    renderWorkCard(); return;
  }
  const eg = e.target.closest('[data-errand-go]');
  if (eg) {
    e.stopPropagation();
    if (eg.disabled) return;
    const pet = errandKind === 'pet' && state.errand?.pet;
    if (pet && pet.hungry < pet.n && (await confirmBox({ // 🍖 오늘 배부른 동물이 섞여 있으면 한 번 물음
      title: t('🐾{n}마리는 오늘 배불러요', { n: pet.n - pet.hungry }),
      body: `<p>${t('🍖 {n}마리만 간식을 받아요', { n: pet.hungry })}</p>`,
      buttons: [['go', t('맡기기'), 'go'], ['cancel', t('취소'), 'alt']],
    })) !== 'go') return;
    const seal = errandSeal = {}, r = await actResult(errandKind === 'rumor' ? { type: 'callRumor' } : errandKind === 'eggs' ? { type: 'eggErrand' } : pet ? { type: 'petErrand' } : { type: 'callErrand', pick: errandPick || null }).catch(() => null);
    if (r?.ok && errandSeal === seal) await errandStamp($('work-card').querySelector('[data-errand-go]'));
    if (errandSeal !== seal) return; // 그사이 닫았거나 다른 카드를 엶
    dropSeal(); if (r?.ok) errandKind = null; renderWorkCard();
    return;
  }
  const bup = e.target.closest('[data-bup]');
  if (bup) {
    e.stopPropagation();
    if (bup.dataset.bup === 'plots') {
      if (await act({ type: 'upgrade', id: 'plots' })) { toast(t('🟫 밭이 2칸 넓어졌어요!')); renderWorkCard(); } // 카드는 열어 둠 — 연달아 넓히기
      return;
    }
    const id = bup.dataset.bup;
    if (id === 'seedSave' || id === 'seedYield' || id === 'seedLab') { // 🧬 종자 연구소: 카드를 열어 둔 채 연달아 연구 · 🏗️ 증축
      const u = state.upgrades.find((x) => x.id === id);
      if (await act({ type: 'upgrade', id })) { toast(id === 'seedLab' ? t('🏗️ 종자 연구소 {n}단계 증축을 시작했어요', { n: u.level + 1 }) : t('🧬 {name} Lv.{n} 연구 완료!', { name: tr(u.name), n: u.level + 1 })); sfx.tada?.(); renderWorkCard(); }
      return;
    }
    if (!BUILDING_KO[id]) { // 🏠 농가 설비 (자동 수확기·파종기)
      const u = state.upgrades.find((x) => x.id === id);
      if (await act({ type: 'upgrade', id })) { toast(t('{emoji} {name|을} 들였어요!', { emoji: u.emoji, name: tr(u.name) })); renderWorkCard(); }
      return;
    }
    if (await upgradeBuilding(id)) renderWorkCard();
    return;
  }
  // 🔨 같은 종류 모두 한 단계: 모습이 바뀐 곳이 있으면 함께 알림
  const upAll = e.target.closest('[data-upall]');
  if (upAll) {
    e.stopPropagation();
    const id = upAll.dataset.upall, name = tr(state.decorCatalog.find((c) => c.id === id)?.name || '');
    const tier0 = new Map(state.decor.filter((x) => x.id === id).map((x) => [x.uid, decorTier(x)]));
    if (!(await askSpend(`🔨 ${t('모든 {name} 한 단계 올리기', { name })}`, state.decor.filter((x) => x.id === id).map((x) => state.decorUp?.[x.uid]).filter(Boolean).map((u) => [u.lv, u.cost])))) return;
    const r = await actResult({ type: 'upgradeDecorAll', id });
    if (r.ok) {
      const grew = state.decor.filter((x) => x.id === id && tier0.has(x.uid) && decorTier(x) > tier0.get(x.uid)).length;
      toast(t(r.all ? '🔨 {name} {n}곳을 모두 한 단계씩 올렸어요 ({c}🪙)' : '🔨 {name} {n}곳을 올렸어요 — 나머지는 코인이 모자라요 ({c}🪙)', { name, n: r.n, c: fmt(r.spent) })
        + (grew ? ` · ${t('🏡 {n}곳 모습이 바뀌었어요', { n: grew })}` : ''), 3600);
      renderWorkCard();
    }
    return;
  }
  const up = e.target.closest('[data-up]');
  if (up && workCardUid != null) {
    e.stopPropagation();
    const d = state.decor.find((x) => x.uid === workCardUid), before = d ? decorTier(d) : 1;
    if (await act({ type: 'upgradeDecor', uid: workCardUid })) {
      const d2 = state.decor.find((x) => x.uid === workCardUid);
      toast(d2 && decorTier(d2) > before ? t('🏡 {name} 증축 완료 — 모습이 바뀌었어요!', { name: tr(state.decorCatalog.find((c) => c.id === workCardId)?.name || '') }) : t('⬆ {name} Lv.{n}', { name: tr(state.decorCatalog.find((c) => c.id === workCardId)?.name || ''), n: d2?.lv || 0 }));
      renderWorkCard();
    }
    return;
  }
  const fs = e.target.closest('[data-fsign]');
  if (fs) {
    e.stopPropagation();
    if (fs.classList.contains('on')) return void scene.focusFieldSign(fs.dataset.fsign);
    if (await act({ type: 'setFieldSign', spot: fs.dataset.fsign })) { toast(`🪧 ${t('구획 팻말을 {spot}에 세워요', { spot: t(FIELD_SIGN_SPOTS.find(([k]) => k === fs.dataset.fsign)[1]) })}`); renderWorkCard(); scene.focusFieldSign(fs.dataset.fsign); }
    return;
  }
  const sp = e.target.closest('[data-spare]');
  if (sp && workCardId) { // 🧺 재료 하나만 아껴 두기·다시 쓰기
    e.stopPropagation();
    const on = sp.dataset.on === '1', w = state.workshops?.[workCardId], x = w?.inputs.find((q) => q.id === sp.dataset.spare);
    if (x && await act({ type: 'pauseWorkshop', id: workCardId, input: x.id, on })) {
      const name = `${x.emoji} ${tr(x.name)}`;
      toast(on ? t('{name|은} 아껴 둘게요 — 창고에 쌓여요', { name }) : t('{name|으로} 다시 {made|을} 만들어요', { name, made: tr(w.made) }));
      renderWorkCard();
    }
    return;
  }
  const b = e.target.closest('[data-pause]');
  if (!b || !workCardId) return;
  e.stopPropagation();
  const on = b.dataset.pause === '1', id = workCardId;
  if (await act({ type: 'pauseWorkshop', id, on })) {
    toast(t(on ? '⏸ {name} 멈춤 — 재료가 창고에 쌓여요' : '▶ {name} 다시 만들어요', { name: tr(state.decorCatalog.find((c) => c.id === id)?.name || '') }));
    renderWorkCard();
  }
});
addEventListener('pointerdown', (e) => { if (workCardId && !$('work-card').contains(e.target) && !e.target.closest?.('#confirm-pop')) closeWorkCard(); }, true); // 카드에서 띄운 확인 창을 누르는 건 바깥을 누른 게 아님
addEventListener('keydown', (e) => { if (e.key === 'Escape' && workCardId) closeWorkCard(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && barnPop && !sellMenu) closeBarnPop(); }); // 팔기 메뉴가 떠 있으면 그것부터

// ---------- 🎈 열기구 정류장: 누르면 카드 — 언제 떠오르는지 보이고 '지금 띄우기' 버튼으로 출발 ----------
let balloonCard = null, balloonTick = 0; // 누른 정류장 장식
function renderBalloonCard(x, y) {
  const card = $('balloon-card'), d = balloonCard && state?.decor?.find((v) => v.uid === balloonCard.uid);
  if (!d) return closeBalloonCard();
  const info = scene.balloonInfo(d);
  const now = info.flying ? t('🎈 하늘을 날고 있어요 ({s}초 뒤 돌아와요)', { s: info.left })
    : info.rest ? t('🪢 막 돌아와서 쉬는 중이에요 ({s}초)', { s: info.next }) : t('⏱️ {s}초 뒤에 저절로 떠올라요', { s: info.next });
  card.innerHTML = iconize(`<img class="face" src="/assets/props/balloon.webp" alt="">
    <div class="info"><b>${t('열기구 정류장')}</b><span>${now}</span><span class="muted">${t('4분마다 농장 위를 한 바퀴 날아요')}</span>
      <div class="wish-btns"><button class="pbtn" data-go ${info.flying ? 'disabled' : ''}>🔥 ${t('지금 띄우기')}</button><button class="pbtn" data-ride ${!info.flying && info.rest ? 'disabled' : ''}>🎥 ${t('타고 구경하기')}</button></div></div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeBalloonCard(); };
  card.querySelector('[data-go]').onclick = (e) => {
    e.stopPropagation();
    if (scene.launchBalloon(d)) toast(t('🎈 열기구가 떠올라요!'));
    closeBalloonCard();
  };
  // 타고 구경하기: 앉아 있으면 띄우고, 나는 동안 화면이 따라감
  card.querySelector('[data-ride]').onclick = (e) => {
    e.stopPropagation();
    scene.launchBalloon(d);
    scene.followBalloon(d);
    toast(t('🎥 열기구를 타고 둘러봐요 — 화면을 끌면 내려요'));
    closeBalloonCard();
  };
  if (x == null) return;
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 300)}px`;
  card.style.top = `${Math.max(8, y - 110)}px`;
}
function openBalloonCard(d, x, y) {
  balloonCard = d;
  renderBalloonCard(x, y);
  clearInterval(balloonTick);
  balloonTick = setInterval(() => (balloonCard ? renderBalloonCard() : clearInterval(balloonTick)), 1000); // 남은 초가 줄어들게
}
function closeBalloonCard() { balloonCard = null; clearInterval(balloonTick); $('balloon-card').hidden = true; }
// ---------- 🎆 불꽃놀이 언덕: 누르면 카드 — 언제 저절로 쏘는지 보이고 '쏘기' 버튼으로 바로 쏘아 올림 ----------
let fwCard = null, fwTick = 0;
function renderFireworksCard(x, y) {
  const card = $('fireworks-card'), d = fwCard && state?.decor?.find((v) => v.uid === fwCard.uid);
  if (!d) return closeFireworksCard();
  const info = scene.fireworksInfo(d);
  const now = info.on ? t('🎆 불꽃이 터지는 중이에요 ({s}초)', { s: info.left })
    : info.night ? t('⏱️ {s}초 뒤에 저절로 불꽃놀이가 열려요', { s: info.next }) : t('🌙 밤 7시부터 자정까지 저절로 쏘아 올려요');
  card.innerHTML = iconize(`<img class="face" src="/assets/props/fireworks-hill.webp" alt="">
    <div class="info"><b>${t('불꽃놀이 언덕')}</b><span>${now}</span><span class="muted">${t('밤엔 몇 분마다 불꽃놀이가 열리고, 언제든 직접 쏠 수도 있어요')}</span>
      <div class="wish-btns"><button class="pbtn" data-go>🎆 ${t('쏘기')}</button></div></div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeFireworksCard(); };
  card.querySelector('[data-go]').onclick = (e) => {
    e.stopPropagation();
    scene.launchFireworks(d);
    toast(t('🎆 불꽃을 쏘아 올려요!'));
    closeFireworksCard();
  };
  if (x == null) return;
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 300)}px`;
  card.style.top = `${Math.max(8, y - 110)}px`;
}
function openFireworksCard(d, x, y) {
  fwCard = d;
  renderFireworksCard(x, y);
  clearInterval(fwTick);
  fwTick = setInterval(() => (fwCard ? renderFireworksCard() : clearInterval(fwTick)), 1000);
}
function closeFireworksCard() { fwCard = null; clearInterval(fwTick); $('fireworks-card').hidden = true; }
addEventListener('pointerdown', (e) => { if (fwCard && !$('fireworks-card').contains(e.target)) closeFireworksCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && fwCard) closeFireworksCard(); });
addEventListener('pointerdown', (e) => { if (balloonCard && !$('balloon-card').contains(e.target)) closeBalloonCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && balloonCard) closeBalloonCard(); });

// ---------- 🌳 세계수: 누르면 카드 — 몇 시간마다 한 장 뽑아 30분 효과 · 상인 소환 · 축복 ----------
let treeCard = null, treeTick = 0;
const RARITY = { common: '일반', rare: '희귀', legend: '전설' };
const cardOf = (id) => state?.tree?.cards?.find((c) => c.id === id);
// 남은 시간 — 좁은 칩: 2:59:30 · 4:05 / 글로: 2시간 59분 30초 (180:00 처럼 분만 커지지 않게)
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
const hmsText = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return [h && t('{h}시간', { h }), (h || m) && t('{m}분', { m }), t('{s}초', { s: x })].filter(Boolean).join(' '); };
let treeAt = 0; // state 를 받은 시각 (남은 시간을 초마다 줄여 보이게)
// 🃏 전설 4종 (동물 둘은 세계수로 이사, 꾸미기 둘은 보관함으로): 모은 것은 또렷하게, 아직이면 흐리게
const TREE_LEGEND_ART = { stag: 'pet-stag-face', owl: 'pet-owl-face', spring: 'dew-spring', sapling: 'world-sapling' };
function treeLegendRow(T) {
  const legends = (T.cards || []).filter((c) => c.pet || c.item);
  if (!legends.length) return '';
  const got = (c) => (c.pet ? (T.pets || []).includes(c.pet) : (T.items || []).includes(c.item));
  const n = legends.filter(got).length;
  const cells = legends.map((c) => {
    const on = got(c), tip = `${t(c.name)} — ${on ? t(c.desc) : t('아직 만나지 못했어요')}`;
    return `<span class="tc-leg ${on ? 'on' : ''}" title="${esc(tip)}"><img src="/assets/props/${TREE_LEGEND_ART[c.id] || 'world-tree'}.webp" alt=""><small>${on ? t(c.name) : '?'}</small></span>`;
  }).join('');
  return `<div class="tc-legends"><div class="tc-leg-head">✨ ${t('전설 카드')} <b>${n}/${legends.length}</b><span class="muted"> · ${t(n >= legends.length ? '다 모았어요 — 이제 전설은 세계수의 축복으로 나와요' : '전설을 뽑으면 아직 못 만난 것 중 하나가 와요')}</span></div><div class="tc-leg-row">${cells}</div></div>`;
}
function renderTreeCard(x, y) {
  const card = $('tree-card'), T = state?.tree, d = treeCard && state?.decor?.find((v) => v.uid === treeCard.uid);
  if (!d || !T) return closeTreeCard();
  const left = Math.max(0, T.readyIn - (Date.now() - treeAt)), ready = left <= 0;
  const buffs = T.buffs.map((b) => { const c = cardOf(b.card); return c ? `<span class="tc-buff">${c.emoji} ${t(c.name)} <b>${hmsText(b.leftMs - (Date.now() - treeAt))}</b></span>` : ''; }).join('');
  card.innerHTML = iconize(`<img class="face" src="/assets/props/world-tree.webp" alt="">
    <div class="info"><b>${t('세계수')}</b><span>${ready ? t('✨ 잎 사이에서 카드 한 장이 반짝여요') : t('🌱 {m} 뒤에 새 카드가 열려요', { m: hmsText(left) })}</span>
      <span class="muted">${t('{h}시간마다 한 장 · 지금까지 {n}장 뽑았어요', { h: Math.round(T.gapMs / 360_000) / 10, n: T.draws })}</span>
      ${buffs ? `<div class="tc-buffs">${buffs}</div>` : ''}
      ${treeLegendRow(T)}
      <div class="wish-btns"><button class="pbtn" data-draw ${ready ? '' : 'disabled'}>🃏 ${t('카드 뽑기')}</button></div></div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeTreeCard(); };
  card.querySelector('[data-draw]').onclick = async (e) => {
    e.stopPropagation();
    closeTreeCard();
    const r = await actResult({ type: 'treeDraw' });
    if (r.ok) showCardDraw(r.card);
  };
  if (x == null) return;
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 320)}px`;
  card.style.top = `${Math.max(8, y - 120)}px`;
}
function openTreeCard(d, x, y) {
  treeCard = d;
  renderTreeCard(x, y);
  clearInterval(treeTick);
  treeTick = setInterval(() => (treeCard ? renderTreeCard() : clearInterval(treeTick)), 1000);
}
function closeTreeCard() { treeCard = null; clearInterval(treeTick); $('tree-card').hidden = true; }
addEventListener('pointerdown', (e) => { if (treeCard && !$('tree-card').contains(e.target)) closeTreeCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && treeCard) closeTreeCard(); });

// 카드 뒤집기 연출: 뒷면이 떠오름 → 누르면 빙글 뒤집히며 빛이 터짐 → 앞면(등급 색·그림·효과)
const gotMap = () => (state.expedition?.early ? '🗺️ {n} 보물지도를 받았어요' : '🗺️ {n} 보물지도를 받았어요 — 유물 도감에서 펼쳐요'); // 발굴지가 없으면 아직 못 펼침
let drawing = null;
function showCardDraw(res) {
  const c = cardOf(res.id), el = $('card-draw');
  if (!c) return;
  drawing = { res, c, flipped: false };
  el.className = `card-draw r-${c.rarity}`;
  el.querySelector('.cd-back-title').textContent = t('세계수 카드');
  el.querySelector('.cd-rarity').textContent = t(RARITY[c.rarity]);
  el.querySelector('.cd-emoji').innerHTML = c.pet ? `<img class="cd-pet" src="/assets/props/pet-${c.pet}-face.webp" alt="${c.emoji}">`
    : c.item ? `<img class="cd-item" src="/assets/props/${c.item}.webp" alt="${c.emoji}">` : c.id === 'treasure' ? `<img class="cd-item" src="/assets/sprites/treasure-map.svg" alt="${c.emoji}">` : c.emoji;
  el.querySelector('.cd-name').textContent = t(c.name);
  el.querySelector('.cd-desc').innerHTML = iconize(t(c.desc));
  el.querySelector('.cd-time').innerHTML = iconize(res.leftMs ? t('⏳ 남은 시간 {m}', { m: hmsText(res.leftMs) })
    : c.item ? t('🔨 꾸미기 보관함에 넣었어요 · 세계수 가까이 놓아 보세요')
    : c.pet ? t('🌳 세계수 둘레에서 만날 수 있어요 · 📖 펫 도감에 올라가요')
    : res.star ? t(gotMap(), { n: '★'.repeat(res.star) + mapPlace(res.theme) })
    : res.id === 'merchant' ? t('🛒 마차가 마을로 들어오고 있어요') : t('🧪 창고에 넣었어요'));
  el.querySelector('.cd-hint').textContent = t('카드를 눌러 뒤집어요');
  const ok = el.querySelector('.cd-ok');
  ok.hidden = true;
  ok.textContent = res.id === 'merchant' ? t('🛒 상인 보러 가기') : t('좋아요!');
  el.querySelector('.cd-burst').innerHTML = '';
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('in');
  sfx.coin?.(0);
}
function flipDrawCard() {
  const el = $('card-draw');
  if (!drawing || drawing.flipped) return;
  drawing.flipped = true;
  el.classList.add('flipped');
  renderBuffChip();
  // 뒤집히는 순간 빛 조각이 사방으로 (등급이 높을수록 많이)
  const n = { common: 14, rare: 22, legend: 36 }[drawing.c.rarity] || 14, burst = el.querySelector('.cd-burst');
  setTimeout(() => {
    burst.innerHTML = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * 360 + Math.random() * 12, r = 170 + Math.random() * 170, s = 8 + Math.random() * 12;
      return `<i style="--a:${a}deg;--r:${r}px;--s:${s}px;--d:${(Math.random() * 0.15).toFixed(2)}s"></i>`;
    }).join('');
    el.classList.add('popped');
    sfx.tada?.();
  }, 1250); // cd-flip 이 앞면으로 내려앉는 순간 (1.5s 의 84%)
  el.querySelector('.cd-hint').textContent = '';
  setTimeout(() => { el.querySelector('.cd-ok').hidden = false; }, 1900);
}
function closeCardDraw(go) {
  const el = $('card-draw'), res = drawing?.res;
  if (!drawing) return;
  drawing = null;
  el.classList.remove('in');
  setTimeout(() => { el.hidden = true; el.className = 'card-draw'; }, 250);
  if (go && res?.id === 'merchant') goToMerchant();
}
$('card-draw').addEventListener('click', (e) => {
  if (e.target.closest('.cd-ok')) return closeCardDraw(true);
  if (e.target.closest('.cd-card')) return flipDrawCard();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawing?.flipped) closeCardDraw(false); });

// 상단 띠: 켜져 있는 카드 효과와 남은 시간 (누르면 무슨 효과인지)
const iceBuff = () => { const I = state?.iceTreat, left = I ? I.leftMs - (Date.now() - treeAt) : 0; return left > 0 ? { c: { emoji: '🍧', name: '빙수 한턱', desc: t('작물이 {x}배로 자라요', { x: I.mult }) }, left } : null; };
function renderBuffChip() {
  const chip = $('buff-chip'), list = (drawing && !drawing.flipped ? [] : state?.tree?.buffs || []) /* 뒤집기 전엔 결과를 감춤 */.map((b) => ({ c: cardOf(b.card), left: b.leftMs - (Date.now() - treeAt) })).filter((b) => b.c && b.left > 0);
  const ice = iceBuff(); if (ice) list.push(ice); // 🍧 빙수 한턱
  chip.hidden = !list.length;
  if (!list.length) return;
  chip.innerHTML = list.map((b) => `${b.c.emoji}<small>${mmss(b.left)}</small>`).join(' ');
  chip.title = list.map((b) => `${b.c.emoji} ${t(b.c.name)} — ${t(b.c.desc)}`).join('\n');
}
setInterval(() => { if (state) renderBuffChip(); }, 1000);
// 🔨 개척 공사 중이면 상단 띠에 남은 시간 (누르면 공사 중인 팻말로) — 공사는 화면을 안 봐도·서버가 꺼져 있어도 시간이 지나면 끝남
const hms = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function renderBuildChip() {
  const chip = $('build-chip'), z = state?.frontier?.find((x) => x.st === 'building');
  chip.hidden = !z;
  if (!z) return;
  chip.dataset.id = z.id;
  chip.innerHTML = `🔨 ${tr(z.name)}<small>${hms(z.done - Date.now())}</small>`;
  chip.title = t('{emoji} {name} 개척 공사 중 — 누르면 공사 현장으로 가요 (화면을 안 봐도, 서버가 꺼져 있어도 시간이 지나면 끝나요)', { emoji: z.emoji, name: tr(z.name) });
}
setInterval(() => { if (state) renderBuildChip(); }, 1000);
// 🗺️ 화면 밖 개척지 알림: 열 수 있거나 공사 중인 구역의 🚧 팻말이 화면 밖(상단 바·패널에 가려진 곳 포함)이면
// 그쪽 가장자리에 화살표 알약 — 누르면 그 팻말로. 잠긴 구역은 안 띄움 (해금되면 레벨 창 뒤에 한 번 보여 줌)
function renderFrontierHints() {
  const box = $('frontier-hints');
  const zs = scene.edit || !state?.frontier ? [] : state.frontier.filter((z) => z.sign && (z.st === 'ready' || z.st === 'wait' || z.st === 'building'));
  for (const el of [...box.children]) if (!zs.some((z) => z.id === el.dataset.id)) el.remove();
  if (!zs.length) return;
  const hud = document.querySelector('.hud').getBoundingClientRect(), bar = $('seedbar').getBoundingClientRect();
  const aside = panelOff() ? null : document.querySelector('aside:not(.session-drawer)')?.getBoundingClientRect();
  const R = { l: 12, t: hud.bottom + 10, r: (aside?.width ? aside.left : innerWidth) - 12, b: (bar.height ? bar.top : innerHeight) - 12 };
  for (const z of zs) {
    let el = box.querySelector(`[data-id="${z.id}"]`);
    if (!el) { el = document.createElement('button'); el.className = 'frontier-hint'; el.dataset.id = z.id; box.append(el); }
    const p = scene.signClient?.(z.id), py = p && p.y - 24; // 팻말 몸통 가운데쯤
    const inside = !p || (p.x > R.l + 20 && p.x < R.r - 20 && py > R.t && py < R.b);
    el.hidden = inside;
    if (inside) continue;
    const ar = py < R.t ? '↑' : py > R.b ? '↓' : p.x < R.l ? '←' : '→';
    const label = z.st === 'building' ? `🔨 ${tr(z.name)} <small>${hms(z.done - Date.now())}</small>` : `${z.emoji} ${t('{name} 개척', { name: tr(z.name) })}`;
    el.innerHTML = ar === '→' ? `${label} <b class="ar">→</b>` : `<b class="ar">${ar}</b> ${label}`;
    el.title = t('누르면 {name} 개척 팻말로 가요', { name: tr(z.name) });
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = `${Math.round(Math.min(R.r - w, Math.max(R.l, p.x - w / 2)))}px`;
    el.style.top = `${Math.round(Math.min(R.b - h, Math.max(R.t, py - h / 2)))}px`;
  }
}
setInterval(() => { if (state) renderFrontierHints(); }, 200);
$('frontier-hints').addEventListener('click', (e) => { const b = e.target.closest('.frontier-hint'); if (b) scene.focusFrontier?.(b.dataset.id); });
$('build-chip').addEventListener('click', (e) => scene.focusFrontier?.(e.currentTarget.dataset.id));
$('buff-chip').addEventListener('click', () => toast(([...(state?.tree?.buffs || []).map((b) => cardOf(b.card)), iceBuff()?.c].filter(Boolean).map((c) => `${c.emoji} <b>${t(c.name)}</b> ${t(c.desc)}`).join('<br>')), 5000));

// ---------- 🔆 햇빛 프리즘 · ☁️ 꼬마 구름 기계: 지금 일하는지(쉬면 왜), 창고 비율, 지금 맞추기 ----------
let convCard = null, petBubbleDay = null;
const CONV_INFO = {
  prism: { img: '/assets/props/sun-prism.webp', name: '햇빛 프리즘', from: '💧', to: '☀️', other: '꼬마 구름 기계', balanced: '물이 작물에 쓸 만큼보다 남지 않아요', trend: '요즘은 물이 많이 들어오지 않아서, 남은 물은 곧 작물에 쓰일 거예요' },
  cloud: { img: '/assets/props/cloud-machine.webp', name: '꼬마 구름 기계', from: '☀️', to: '💧', other: '햇빛 프리즘', balanced: '햇빛이 작물에 쓸 만큼보다 남지 않아요', trend: '요즘은 햇빛이 많이 들어오지 않아서, 남은 햇빛은 곧 작물에 쓰일 거예요' },
};
function renderConvCard(x, y) {
  const card = $('conv-card'), v = convCard && state?.conv?.[convCard], I = CONV_INFO[convCard];
  if (!v || !I) { card.hidden = true; convCard = null; return; }
  const n = (a) => fmtCost(a);
  const status = v.on ? `🟢 ${t('일하는 중 — 1분마다 {a} → {b}', { a: `${I.from}${n(v.step.from)}`, b: `${I.to}${n(v.step.to)}` })}`
    : v.paused ? `⏸ ${t('멈춤 — 다시 켤 때까지 자동으로 바꾸지 않아요')}`
    : `💤 ${t('쉬는 중')} — ${v.why === 'night' ? t('밤엔 자동으로 바꾸지 않아요 (지금 맞추기는 돼요)') : v.why === 'balanced' ? t(I.balanced) : v.why === 'cooldown' ? t('{name|이} 방금 일해서 {m}분 더 쉬어요', { name: t(I.other), m: v.coolMin }) : v.why === 'trend' ? t(I.trend) : t('조금 쏠린 건 그냥 둬요 (창고의 5% 넘게 쏠리면 바꿔요)')}`;
  const stock = t('창고 💧{w} · ☀️{s} (작물은 💧1.6 : ☀️1 로 써요)', { w: n(state.res.water), s: n(state.res.sun) });
  const pct = (x) => Math.round(x * 100), rt = (r) => ({ a: `${I.from}${+r.from.toFixed(2)}`, b: `${I.to}${+r.to.toFixed(2)}` });
  const rateLine = v.rate ? (v.loss > 0.005 ? t('지금 비율 {a} → {b} · 바꿀 때 {p}% 사라져요', { ...rt(v.rate), p: pct(v.loss) }) : t('지금 비율 {a} → {b} · 사라지는 것 없이 바꿔요', rt(v.rate))) : '';
  const nextLine = !v.next ? '' : v.next.loss > 0.005 ? t('하나 더 놓으면 {a} → {b} ({p}% 사라짐)', { ...rt(v.next.rate), p: pct(v.next.loss) }) : t('하나 더 놓으면 {a} → {b} (사라지는 것 없음)', rt(v.next.rate));
  const btn = v.all ? t('지금 맞추기 {a} → {b}', { a: `${I.from}${n(v.all.from)}`, b: `${I.to}${n(v.all.to)}` }) : t('지금 맞추기');
  card.innerHTML = iconize(`<img class="face well" src="${I.img}" alt="">
    <div class="info"><b>${t(I.name)}${v.n > 1 ? ` ×${v.n}` : ''}</b><span>${status}</span><span class="muted">${stock}</span>${rateLine ? `<span class="conv-rate">${rateLine}</span>` : ''}${nextLine ? `<span class="muted">${nextLine}</span>` : ''}
      <div class="wish-btns"><button class="pbtn" data-conv ${v.all ? '' : 'disabled'}>${btn}</button><button class="pbtn ${v.paused ? '' : 'alt'}" data-conv-pause="${v.paused ? 0 : 1}" title="${t(v.paused ? '창고가 쏠리면 다시 알아서 바꿔요' : '멈춘 동안은 자동으로 바꾸지 않아요 (지금 맞추기는 직접 누르면 돼요)')}">${v.paused ? `▶ ${t('다시 켜기')}` : `⏸ ${t('잠깐 멈추기')}`}</button></div>
      <span class="muted">${t('창고를 작물 비율까지 한 번에 바꿔요')}</span></div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closeConvCard(); };
  card.querySelector('[data-conv-pause]').onclick = async (e) => {
    e.stopPropagation();
    const kind = convCard, on = e.currentTarget.dataset.convPause === '1';
    if (await act({ type: 'pauseConverter', kind, on })) {
      toast(t(on ? '⏸ {name} 멈춤 — 자동으로 바꾸지 않아요' : '▶ {name} 다시 켜요 — 창고가 쏠리면 알아서 바꿔요', { name: t(I.name) }));
      convCard = kind; renderConvCard();
    }
  };
  card.querySelector('[data-conv]').onclick = async (e) => {
    e.stopPropagation();
    const kind = convCard;
    if (v.soon && v.loss > 0.005) { // 수입 흐름상 곧 쓰일 자원: 한 번 물어봄 (사라지는 게 없으면 안 물음)
      const pick = await confirmBox({ title: `${I.from}→${I.to} ${t('지금 맞추기')}`, body: `<p>${t(I.trend)}</p><p class="muted">${t('그래도 바꿀까요? 바꿀 때 {p}% 사라져요', { p: Math.round(v.loss * 100) })}</p>`,
        buttons: [['go', t('그래도 바꾸기'), 'go'], ['cancel', t('그냥 두기'), 'alt']] });
      if (pick !== 'go') return;
    }
    await act({ type: 'convertNow', kind });
    convCard = kind; renderConvCard();
  };
  if (x == null) return;
  card.hidden = false;
  card.style.left = `${Math.min(x + 14, innerWidth - 320)}px`;
  card.style.top = `${Math.max(8, Math.min(y - 110, innerHeight - card.offsetHeight - 8))}px`; // 화면 아래로 넘치지 않게
}
function closeConvCard() { convCard = null; $('conv-card').hidden = true; }
addEventListener('pointerdown', (e) => { if (convCard && !$('conv-card').contains(e.target)) closeConvCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && convCard) closeConvCard(); });
function closeWishCard() { wishCardOpen = false; $('wish-card').hidden = true; }
addEventListener('pointerdown', (e) => { if (wishCardOpen && !$('wish-card').contains(e.target)) closeWishCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && wishCardOpen) closeWishCard(); });

// ---------- 씬 ----------
// 처음 불러오기 화면: 진행 막대·단계 글자, 다 되면 걷어냄
const LOAD_TIPS = [
  'Claude 와 일하면 밭에 일꾼이 나와요',
  '씨앗을 누르고 밭을 누르면, 그 밭(4×4)이 통째로 그 작물을 키워요',
  '농기구를 들고 밭을 누르면, 그 밭(4×4)을 통째로 돌봐요',
  '씨앗이나 농기구를 들고 한 칸을 고르면, 누른 칸만 돌봐요',
  'E 를 누르면 꾸미기, D 를 누르면 일기장',
  '반려동물을 쓰다듬으면 하트가 차올라요',
  '소원 우물에 동전을 던지면 날씨나 계절이 바뀌어요',
  '겨울엔 빈 눈밭을 더블클릭해 눈사람을 만들어요',
];
$('ld-tip').textContent = `💡 ${t(LOAD_TIPS[Math.floor(Math.random() * LOAD_TIPS.length)])}`;
const LOAD_PHASES = { files: '그림을 꺼내는 중…', state: '농장 소식을 듣는 중…', season: '계절을 입히는 중…', done: '다 됐어요!' };
let loadPct = 0;
function onLoad(p, phase) {
  loadPct = Math.max(loadPct, Math.round(p * 100)); // 뒤로 가지 않게
  $('ld-fill').style.width = `${Math.max(2, loadPct)}%`;
  $('ld-farmer').style.left = `${Math.max(2, loadPct)}%`;
  $('loading').setAttribute('aria-valuenow', loadPct);
  const label = phase === 'season' && state?.season === 'winter' ? '눈을 쌓는 중…' : LOAD_PHASES[phase];
  if (label) $('ld-phase').textContent = t(label);
  if (phase === 'done') requestAnimationFrame(() => setTimeout(() => {
    $('loading').classList.add('done');
    setTimeout(() => $('loading').remove(), 600);
  }, 250));
}

const scene = new Scene($('farm'), {
  onLoad,
  floatLayer: $('floats'),
  onPlotClick(i) {
    if (!state) return;
    const p = state.plots[i];
    // 잠긴 밭: 누른 자리에 '밭 +2칸' 카드 (상점을 찾지 않아도 바로 넓히게)
    if (!p) { workCardId = 'shop:plots'; workCardUid = null; return renderWorkCard(lastDown.x, lastDown.y); }
    if (!p.crop) return act({ type: 'plant', plot: i, crop: plannedCrop(p) }); // 빈 칸: 그 칸에 서 있는 '다음 작물' 팻말대로 (바꾸는 건 🌱 심기 모드)
    if (p.progress >= cropOf(p.crop).grow) return act({ type: 'harvest', plot: i });
    act({ type: 'fertilize', plot: i });
  },
  onTileClick(t, e) {
    onDecorTile(t, e);
  },
  onSelChange: () => renderEditHelp(), // 🔲 고른 것이 바뀜
  onSelNote: () => toast(t('이 탭에선 상자로 고를 수 없어요 — 장식 탭(장식·밭)이나 🧱 울타리 탭에서 골라요 (Shift+클릭은 어느 탭에서든)'), 3200),
  // 맵에서 장식·건물·밭을 누른 채 끌기: 집고 → 놓은 곳에 내려놓음. 못 놓으면 원래 자리로
  onDragPick(t) {
    onDecorTile(t);
  },
  async onDragDrop(t) {
    if (!scene.ghost) return;
    if (!(await onDecorTile(t))) setGhost(null);
  },
  onPaint: (t) => onPaint(t),
  onPaintEnd: () => flushPaint(),
  onHover(i, x, y) {
    hoverPlot = i;
    hoverPos = [x, y];
    renderTooltip();
    renderSeeds();
  },
  onPetClick: (uid, x, y) => onPetClick(uid, x, y),
  onWildClick: (what) => onWildClick(what),
  onSleeperPoke: (id) => { if (id === 'ice-egg') for (const ms of [0, 140]) setTimeout(() => sfx.knock(1), ms); else sfx.bubblePop?.(); }, // 🥚 톡톡 · 🌙 뒤척
  onPetHomeClick: (uid, x, y) => { closePetList(); petCardHome = true; petCardUid = uid; renderPetCard(x, y); }, // 🐾 펫집: 카드 + 펫 보기
  // 겨울에 빈 눈밭 더블클릭
  async onSnowman(i, j) {
    const r = await actResult({ type: 'buildSnowman', i, j });
    if (!r.ok) return;
    const k = SNOWMAN_KINDS.find((x) => x.id === r.kind), name = k ? t(k.name) : '';
    if (r.first && r.seen === 1) toast(t('⛄ 첫 눈사람: {name}! 일기장 눈사람 도감에 모여요 (꾸미기 중에 누르면 치워요)', { name }));
    else if (r.first) toast(t('⛄ 새 눈사람: {name}! 눈사람 도감 {n}/{all}', { name, n: r.seen, all: SNOWMAN_KINDS.length }));
    else toast(t('⛄ {name} 완성!', { name }));
  },
  // 🐟 얼음 낚시터에서 낚아 양동이에 넣은 물고기 → 물고기 도감. 실패는 조용히 (겨울이 막 끝났을 때 등). 새 종류면 알림
  async onFishCatch(kind, at) {
    const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'fishCatch', kind }) }).then((x) => x.json()).catch(() => null);
    if (!r?.ok) return;
    update(r.state);
    if (r.first) { // 🎉 도감에 처음 들어간 종류: 화면 위로 도감 카드 한 장 (실루엣 → 그림) · 낚은 일꾼의 한마디 · 전설·8칸·16칸·전부 채운 순간엔 팡파르, 칸 채움은 폭죽도
      const k = FISH_BY_ID[r.kind], milestone = [8, 16, FISH_KINDS.length].includes(r.seen);
      scene.fishCelebrate(k, at, { fireworks: milestone });
      if (k.rarity === 'legend' || milestone) sfx.tada(); else sfx.starCatch();
      fishCard(k, { seen: r.seen, coins: r.coins, milestone });
    } else if (r.coins) toast(t('💰 {name}에서 동전이 쏟아졌어요 +{n}🪙', { name: t(FISH_BY_ID[r.kind].name), n: fmtCost(r.coins) }));
  },
  onPierClick: openFishing,
  onWoodFish: () => { sfx.knock(0); setTimeout(() => sfx.knock(0), 190); setTimeout(() => sfx.knock(1), 380); }, // 🐟 목어를 두드림
  onPrintClick: (kind) => openPrint(kind, state.prints?.[kind]), // 🖌️ 걸어 둔 어탁 크게 보기
  // 🎣 얼음 낚시터를 누르면: 직접 낚시하기 · 어떻게 낚는지 설명 + 낚시하기(가까운 일꾼을 불러 1분 낚시) · 도감 보기
  async onFishingClick(d) {
    const tok = (fishSpotTok = {}); // 그림: 새것 구경 창과 같은 장면(얼음판 위 낚시터 · 낚시하는 일꾼 · 구경하는 고양이)을 창이 열려 있는 동안 움직임
    let last = performance.now();
    const loop = (now) => {
      const cv = $('confirm-pop').querySelector('canvas.fish-spot-cv');
      if (fishSpotTok !== tok || !cv || $('confirm-pop').hidden) return;
      const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
      if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
      try { scene.drawShowcase(cv, 'ice-fishing', Math.min(0.1, (now - last) / 1000)); } catch (e) { console.error(e); }
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const pick = await confirmBox({ title: `🎣 ${t('얼음 낚시터')}`, body: `<canvas class="fish-spot-cv"></canvas>
      <p>${t('얼음을 깨고 직접 낚거나, 일꾼을 불러 1분 동안 낚게 해요 (보통 두세 마리)')}</p>
      <p>${t('낚은 물고기는 일기장 🐟 물고기 도감에 모여요 — 밤·아침·저녁·함박눈에만 나오는 물고기도 있어요')}</p>
      <p class="muted">${t('쉬는 일꾼이 스스로 와서 낚을 때도 있어요')}</p>`,
      buttons: [['hand', `🎣 ${t('직접 낚시하기')}${state.fishing?.bait ? ` · ${t('미끼')} ${state.fishing.bait}` : ''}`, 'go'], ['fish', `🧑‍🌾 ${t('일꾼 부르기')}`, 'alt'], ['dex', `🐟 ${t('도감 보기')}`, 'alt']] });
    if (pick === 'hand') return openFishing(d);
    if (pick === 'dex') return diary.show('fish');
    if (pick !== 'fish') return;
    const r = scene.callFisher(d);
    const any = (a) => t(a[Math.floor(Math.random() * a.length)]);
    topNote(r === 'called' ? any(['🎣 근처에 있는 일꾼을 불렀어요~ "월척 낚아 올게요!"', '🎣 근처에 있는 일꾼을 불렀어요! 호미 내던지고 달려가는 중 🏃', '🎣 근처에 있는 일꾼을 불렀어요 — "일은 잠깐만 미뤄 두고…"', '🎣 근처에 있는 일꾼을 불렀어요! 오늘 저녁은 생선구이다~'])
      : r === 'fishing' ? t('🎣 쉿! 지금 낚시 중이에요… 물고기 놀라요 🤫')
      : r === 'coming' ? t('🎣 일꾼이 낚시터로 헐레벌떡 가는 중이에요')
      : t('🎣 낚시할 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  // 🍉 수박 미끄럼틀을 누르면: 어떻게 노는지 설명 + 미끄럼 태우기(가까운 일꾼을 불러 두세 판)
  async onSlideClick(d) {
    const pick = await confirmBox({ title: `🍉 ${t('수박 미끄럼틀')}`, body: `<p>${t('👑 수박 농사를 끝까지 파고든 명인에게만 주어지는 미끄럼틀이에요')}</p>
      <p>${t('🍉 농장에 놓아 두는 동안 수박 수확이 20% 더 늘어요')}</p>
      <p>${t('땡볕 아래 수박밭을 돌보던 일꾼들이 쉬는 틈에 찾아와 한 판 타고 풀장에서 땀을 식혀요')}</p>
      <p class="muted">${t('일하는 일꾼을 불러 태울 수도 있어요 — 두세 판 타고 밭으로 돌아가요')}</p>`,
      buttons: [['ride', `🛝 ${t('미끄럼 태우기')}`, 'go']] });
    if (pick !== 'ride') return;
    const r = scene.callSlider(d);
    const any = (a) => t(a[Math.floor(Math.random() * a.length)]);
    topNote(r === 'called' ? any(['🍉 근처에 있는 일꾼을 불렀어요~ "딱 두 판만 타고 올게요!"', '🍉 근처에 있는 일꾼을 불렀어요! 호미 내던지고 사다리로 달려가는 중 🏃', '🍉 근처에 있는 일꾼을 불렀어요 — 풀장 물이 시원하대요'])
      : r === 'riding' ? t('🍉 지금 타는 중이에요~ 우와아아!')
      : r === 'coming' ? t('🍉 일꾼이 미끄럼틀로 신나게 달려가는 중이에요')
      : t('🍉 미끄럼 탈 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onRocketClick(d) { // 🥕 당근 로켓: 설명 + 근처 일꾼 불러 밧줄로 뽑아 발사
    const pick = await confirmBox({ title: `🥕 ${t('당근 로켓')}`, body: `<p>${t('👑 당근 명인이 쏘아 올렸다가 밭으로 도로 떨어진 로켓이에요. 하필 코부터 거꾸로 심어졌어요')}</p>
      <p>${t('🥕 농장에 놓아 두는 동안 당근 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('일꾼을 불러 밧줄로 뽑아 보세요 — 당근 뽑던 솜씨로 영차영차 당기면 어디론가 날아갔다가 꼭 제자리로 돌아와요')}</p>`,
      buttons: [['pull', `🥕 ${t('뽑아서 발사!')}`, 'go']] });
    if (pick !== 'pull') return;
    const r = scene.callRocket(d);
    topNote(r === 'called' ? t('🥕 근처에 있는 일꾼을 불렀어요 — 밧줄 잡으러 가는 중!')
      : r === 'coming' ? t('🥕 일꾼이 밧줄 잡으러 달려가는 중이에요')
      : r === 'busy' ? t('🚀 지금 날아갔다 오는 중이에요 — 조금만 기다려 주세요')
      : t('🥕 밧줄을 당길 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onMasterPlay(d) { // 🍇 포도 젤리 트램펄린 · 🍍 파인애플 훌라 무대: 설명 + 근처 일꾼들을 불러 통통 · 훌라
    const g = d.id === 'grape-trampoline';
    const pick = await confirmBox({ title: g ? `🍇 ${t('포도 젤리 트램펄린')}` : `🍍 ${t('파인애플 훌라 무대')}`,
      body: g ? `<p>${t('👑 포도 농사를 끝까지 파고든 명인에게만 주어지는 트램펄린이에요')}</p>
      <p>${t('🍇 농장에 놓아 두는 동안 포도 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('일꾼들을 불러 보세요 — 말랑한 포도 젤리 위에서 통통 튈 때마다 포도알이 톡 튀어나와요')}</p>`
        : `<p>${t('👑 파인애플 농사를 끝까지 파고든 명인에게만 주어지는 무대예요')}</p>
      <p>${t('🍍 농장에 놓아 두는 동안 파인애플 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('일꾼들을 불러 보세요 — 꽃목걸이를 걸고 무대에 올라 훌라를 춰요')}</p>`,
      buttons: [['go', g ? `🍇 ${t('통통 튀러 가기')}` : `🌺 ${t('훌라 한 판')}`, 'go']] });
    if (pick !== 'go') return;
    const r = scene.callGroup(d);
    topNote(r === 'called' ? (g ? t('🍇 근처 일꾼들을 불렀어요 — 트램펄린으로 가는 중!') : t('🍍 근처 일꾼들을 불렀어요 — 무대로 모이는 중!'))
      : r === 'coming' ? (g ? t('🍇 일꾼들이 트램펄린으로 달려가는 중이에요') : t('🍍 일꾼들이 무대로 달려가는 중이에요'))
      : r === 'busy' ? (g ? t('🍇 트램펄린이 꽉 찼어요 — 조금만 기다려 주세요') : t('🍍 무대가 꽉 찼어요 — 이번 춤이 끝날 때까지 기다려 주세요'))
      : g ? t('🍇 튀어 볼 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴') : t('🍍 춤출 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onIceClick(d) { // 🍧 빙수 노점: 빙수 한턱 (2시간에 한 번 · 5분 동안 작물이 6배로) + 근처 일꾼 여덟까지 우르르 줄 서서 한 그릇씩
    const I = state.iceTreat;
    if (!I) return;
    const left = I.leftMs - (Date.now() - treeAt), wait = I.readyIn - (Date.now() - treeAt);
    const pick = await confirmBox({ title: `🍧 ${t('빙수 노점')}`, body: `<p>${t('🍧 일꾼들에게 빙수를 한 그릇씩 돌리면 머리가 띵할 만큼 시원해져서, {m}분 동안 밭의 작물이 {x}배로 자라요', { m: I.min, x: I.mult })}</p>
      <p class="muted">${left > 0 ? t('🌱 지금 쑥쑥 자라는 중 — {t} 남았어요', { t: mmss(left) }) : wait > 0 ? t('🧊 빙수 기계가 식는 중이에요 — {t} 뒤에 다시 낼 수 있어요', { t: mmss(wait) }) : t('얼음을 갈고 나면 {h}시간 동안 기계를 식혀야 해요', { h: I.gapH })}</p>`,
      buttons: left > 0 || wait > 0 ? [] : [['go', `🍧 ${t('한턱 내기')}`, 'go']] });
    if (pick !== 'go') return;
    if (!(await act({ type: 'iceTreat' }))) return;
    const r = scene.callGroup(d);
    topNote(r === 'called' ? t('🍧 빙수 한턱! 근처 일꾼들이 노점으로 모이는 중 — {m}분 동안 작물이 {x}배로 자라요', { m: I.min, x: I.mult })
      : t('🍧 빙수 한턱! {m}분 동안 작물이 {x}배로 자라요', { m: I.min, x: I.mult }), 3600);
  },
  async onMilkClick(d) { // 🍓 딸기우유 가판대: 설명 + 근처 일꾼 셋까지 불러 한 병씩
    const pick = await confirmBox({ title: `🍓 ${t('딸기 우유 가판대')}`, body: `<p>${t('👑 딸기 농사를 끝까지 파고든 명인에게만 주어지는 가판대예요')}</p>
      <p>${t('🍓 농장에 놓아 두는 동안 딸기 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('근처 일꾼들을 불러 딸기우유를 한 병씩 돌려 보세요 — 다 마시고 나면 한동안 분홍 우유 수염을 달고 다녀요')}</p>`,
      buttons: [['go', `🥛 ${t('한 병씩 돌리기')}`, 'go']] });
    if (pick !== 'go') return;
    const r = scene.callMilk(d);
    topNote(r === 'called' ? t('🍓 근처 일꾼들을 불렀어요 — 가판대로 모이는 중!')
      : r === 'coming' ? t('🍓 일꾼들이 가판대로 달려가는 중이에요')
      : r === 'busy' ? t('🍓 계산대 앞이 꽉 찼어요 — 다 마실 때까지 조금만 기다려 주세요')
      : t('🍓 우유 마실 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onTargetClick(d) { // 🍅 투석기: 설명 + 근처 일꾼이 과녁을 세우고 세 번 던지기
    const pick = await confirmBox({ title: `🍅 ${t('토마토 축제 투석기')}`, body: `<p>${t('👑 토마토 농사를 끝까지 파고든 명인에게만 주어지는 투석기예요')}</p>
      <p>${t('🍅 농장에 놓아 두는 동안 토마토 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('일꾼을 불러 과녁을 세워 보세요 — 세 번 던져서 맞힐 때까지 옆에서 응원해요')}</p>`,
      buttons: [['go', `🎯 ${t('과녁 맞히기')}`, 'go']] });
    if (pick !== 'go') return;
    const r = scene.callTarget(d);
    topNote(r === 'called' ? t('🍅 근처에 있는 일꾼을 불렀어요 — 과녁 세우러 가는 중!')
      : r === 'coming' ? t('🍅 일꾼이 과녁을 들고 달려가는 중이에요')
      : r === 'busy' ? t('🎯 지금 과녁 맞히는 중이에요 — 조금만 기다려 주세요')
      : t('🍅 과녁 세울 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onUfoClick(d) { // 🫐 블루베리 우주선: 설명 + 근처 일꾼 태워 농장 위 한 바퀴
    const pick = await confirmBox({ title: `🫐 ${t('블루베리 우주선')}`, body: `<p>${t('👑 블루베리 농사를 끝까지 파고든 명인에게만 주어지는 우주선이에요')}</p>
      <p>${t('🫐 농장에 놓아 두는 동안 블루베리 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('일꾼을 태워 보내면 빛줄기로 데려가 농장 하늘을 한 바퀴 돌고 내려 줘요 — 내리고 나면 조금 어지러워해요')}</p>`,
      buttons: [['go', `🛸 ${t('태워 보내기')}`, 'go']] });
    if (pick !== 'go') return;
    const r = scene.callUfo(d);
    topNote(r === 'called' ? t('🫐 근처에 있는 일꾼을 불렀어요 — 우주선으로 가는 중!')
      : r === 'coming' ? t('🫐 일꾼이 우주선으로 달려가는 중이에요')
      : r === 'busy' ? t('🛸 지금 하늘을 한 바퀴 도는 중이에요 — 조금만 기다려 주세요')
      : t('🫐 우주선 탈 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onPopcornClick(d) { // 🍿 팝콘 수레: 설명 + 근처 일꾼 불러 한 솥 튀기기
    const pick = await confirmBox({ title: `🍿 ${t('팝콘 수레')}`, body: `<p>${t('👑 옥수수 농사를 끝까지 파고든 명인에게만 주어지는 팝콘 수레예요')}</p>
      <p>${t('🌽 농장에 놓아 두는 동안 옥수수 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('일꾼을 불러 한 솥 가득 튀겨 보세요 — 넘친 팝콘은 근처 동물들의 간식이 돼요')}</p>`,
      buttons: [['go', `🍿 ${t('한 솥 튀기기')}`, 'go']] });
    if (pick !== 'go') return;
    const r = scene.callPopcorn(d);
    topNote(r === 'called' ? t('🍿 근처에 있는 일꾼을 불렀어요 — 손잡이 돌리러 가는 중!')
      : r === 'coming' ? t('🍿 일꾼이 팝콘 수레로 달려가는 중이에요')
      : r === 'busy' ? t('🍿 지금 한 솥 튀기는 중이에요 — 조금만 기다려 주세요')
      : t('🍿 팝콘 튀길 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  async onCarriageClick(d) { // 🎃 호박 마차: 설명 + 구경 온 손님(없으면 일꾼)을 태워 파티룩으로
    const pick = await confirmBox({ title: `🎃 ${t('호박 마차')}`, body: `<p>${t('👑 호박 농사를 끝까지 파고든 명인에게만 주어지는 마차예요')}</p>
      <p>${t('🎃 농장에 놓아 두는 동안 호박 수확이 20% 더 늘어요')}</p>
      <p class="muted">${t('마차에 타면 실크햇에 나비넥타이를 한 파티룩으로 갈아입고 내려요 — 구경 온 손님이 먼저 타고, 손님이 없으면 일꾼이 타요')}</p>`,
      buttons: [['go', `🎩 ${t('파티룩 갈아입기')}`, 'go']] });
    if (pick !== 'go') return;
    const r = scene.callCarriage(d);
    topNote(r === 'called' ? t('🎃 마차로 부르는 중이에요 — 곧 갈아입으러 가요!')
      : r === 'coming' ? t('🎃 마차로 달려가는 중이에요')
      : r === 'busy' ? t('🎃 지금 안에서 갈아입는 중이에요 — 조금만 기다려 주세요')
      : r === 'dressed' ? t('🎩 모두 벌써 파티룩이에요!')
      : t('🎃 마차 탈 일꾼이 아무도 없어요… 다들 집에서 뒹굴뒹굴 😴'), 3200);
  },
  onWorkerClick: (id, project) => openSession(id, project),
  onHarvestSound(crop, stored, flyTime) {
    sfx.harvest(crop);
    stored ? sfx.crate(flyTime) : sfx.coin(flyTime);
  },
  // Shift + 클릭/끌기로 훑은 칸: 고른 씨앗으로 다음 작물 예약
  async onReserve(plots) {
    const c = cropOf(selectedCrop), wasAuto = autoIn(plots);
    const r = await actResult({ type: 'reservePlots', plots, crop: selectedCrop, sow: true });
    if (r.ok) plantSay(plots, c, r, wasAuto);
  },
  onPlotMenu: (n, x, y) => openPlotMenu(n, x, y),
  onPlantField: (k, n) => (careOne ? careCell(n) : fieldTool ? useTool(k) : plantFields([k])),
  onMerchantClick: () => openMerchantShop(),
  onWellClick: (x, y) => { wishCardOpen = true; wishCardMode = 'well'; renderWishCard(x, y); },
  onBalloonClick: (d, x, y) => openBalloonCard(d, x, y),
  onFireworksClick: (d, x, y) => openFireworksCard(d, x, y),
  onTrainClick: () => { if (scene.followTrain()) toast(t('🎥 열차를 타고 둘러봐요 — 화면을 끌면 내려요')); },
  onTreeClick: (d, x, y) => openTreeCard(d, x, y),
  onStarClick,
  onObsSound: (open) => sfx.observatory?.(open),
  onBuildSound: (n) => sfx.knock?.(n),
  onDipSound: (name, k) => sfx.dip?.(name, k),
  onGiftClick: openTreeGift,
  onConvClick: (kind, x, y) => { convCard = kind; renderConvCard(x, y); },
  onFrontierClick: (id) => openFrontier(id),
  // 🫧 동물이 비눗방울을 잡으면 일지에 (서버가 하루 한 줄만 적음 — 이 화면도 하루 한 번만 알림)
  onPetBubble: (uid) => { const day = new Date().toDateString(); if (petBubbleDay === day) return; petBubbleDay = day; actResult({ type: 'petBubble', uid }); },
  onBubblePop: () => sfx.bubblePop?.(),
  onShardClick,
  onWorkshopClick: (id, x, y, uid, egg) => { if (id === 'observatory') return void openSky(); if (id === 'dig-site') return void (state.dig?.site ? digBoard.open() : openRelicBook()); if (id === 'heart-tree') return void enterHeart(); if (isMat(id)) return void fleaUi.press(); if (id === 'spirit-gate') return void ((state.frontierOpen?.includes('moss') && scene.focusHeart?.()) || enterHeart()); /* 이끼 숲이 열린 뒤엔 심장 나무로 데려다주는 지름길 */ if (id === 'name-sign') return void editSign(uid); if (id === 'mailbox') return void openMailTip(x, y); if (egg) return void collectGoldenEgg(uid, egg); workCardId = id; workCardUid = uid ?? null; renderWorkCard(x, y); },
  onBuildingClick: (id, x, y) => {
    if (id === 'barn' && panelOff()) return openBarnPop(x, y, 'barn');
    workCardId = `bld:${id}`; workCardUid = null; renderWorkCard(x, y);
  },
  // 주문 게시판을 누르면 창고·주문 칸으로
  onBoardClick: () => boardClick(lastDown.x, lastDown.y),
  onGuestClick: () => boardClick(lastDown.x, lastDown.y), // 🛏️ 다락방 손님 표시 → 손님 주문
  onBoardHover(on, x, y) {
    if (on === hoverBoard && !on) return;
    hoverBoard = on;
    hoverPos = [x, y];
    renderTooltip();
  },
  onPetHover(uid, x, y) {
    hoverPet = uid;
    hoverPos = [x, y];
    renderTooltip();
  },
});
scene.brushSize = Number(localStorage.getItem('brushSize')) === 3 ? 3 : 1; // 🖌️ 바닥 붓 크기 기억
scene.seed = selectedCrop;
scene.start();

// 캔버스 = 브라우저 창 전체. 논리 px 1 = CSS px scale (창 높이에 맞춰 1.5 ~ 3)
function fit() {
  const w = window.innerWidth, h = window.innerHeight;
  const scale = Math.max(1.5, Math.min(3, Math.round((h / 380) * 4) / 4));
  const cv = $('farm');
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  scene.setSize(w, h, scale);
}
window.addEventListener('resize', fit);
// 그리기 도중 난 오류: 화면은 다음 프레임부터 계속 그리고, 원인을 찾을 수 있게 서버 로그(~/.ai-farm/server.log)에 남김 (같은 오류는 한 번만)
const reportedErrors = new Set();
scene.onError = (e) => {
  const msg = String(e?.message || e), key = msg + (e?.stack || '').split('\n')[1];
  if (reportedErrors.has(key) || reportedErrors.size > 20) return;
  reportedErrors.add(key);
  console.error('[AI Farm] draw error', e);
  fetch('/api/client-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg, stack: String(e?.stack || '').slice(0, 1500) }) }).catch(() => {});
};
// 상점·일지 패널 접기 (기억)
const setPanel = (on) => { if (on) closeBarnPop(); document.body.classList.toggle('panel-off', !on); localStorage.setItem('panel', on ? '1' : '0'); if (scene.edit) fitCamPad(); }; // editing 은 아래에서 선언돼 여기선 scene.edit
setPanel(localStorage.getItem('panel') !== '0');
// 🎵 배경음악: 직접 연주하는 컨트리풍 곡. 켜 둔 상태는 기억했다가, 브라우저 정책상 첫 클릭·키 입력 때 이어서 시작
const music = new Music();
music.isNight = () => scene.daylight().night > 0.6;
music.isDusk = () => scene.daylight().night > 0.15; // 저녁 6시 무렵부터 이튿날 아침 7시 조금 전까지
music.volume = Number(localStorage.getItem('bgmVol') ?? 0.5);
// ⚙️ 설정의 소리 크기: 이랑에 자란 작물 열 포기 가운데 몇 포기인지 (나머지는 새싹). 위에 얹은 투명한 막대를 누르거나 끎
for (const bed of document.querySelectorAll('#settings .bed')) bed.insertAdjacentHTML('afterbegin', Array.from({ length: 10 }, () => `<span><img src="/assets/sprites/crop-${bed.dataset.crop}-1.svg" alt="" /><img src="/assets/sprites/crop-${bed.dataset.crop}-4.svg" alt="" /></span>`).join(''));
function setVol(id, v, on) { const el = $(id), bed = el.parentElement, n = Math.round(v * 10); el.value = v; bed.classList.toggle('off', !on); bed.querySelectorAll('span').forEach((c, i) => c.classList.toggle('up', i < n)); }
function renderMusic() {
  $('music-btn').setAttribute('aria-checked', music.on);
  setVol('music-vol', music.volume, music.on);
}
function setMusic(on) {
  on ? music.start() : music.stop();
  localStorage.setItem('bgm', on ? '1' : '0');
  renderMusic();
}
$('music-btn').addEventListener('click', () => setMusic(!music.on));
$('music-vol').addEventListener('input', (e) => { music.setVolume(Number(e.target.value)); localStorage.setItem('bgmVol', e.target.value); if (!music.on && music.volume > 0) setMusic(true); else renderMusic(); });
if (localStorage.getItem('bgm') === '1') {
  const resume = (e) => {
    if (e.target?.closest?.('#music-btn, #music-vol')) return; // 음악 버튼을 누른 거면 그 버튼이 처리
    removeEventListener('pointerdown', resume, true); removeEventListener('keydown', resume, true);
    if (!music.on) setMusic(true);
  };
  addEventListener('pointerdown', resume, true); addEventListener('keydown', resume, true);
}
renderMusic();
// 🔔 효과음 (수확 소리): 기본 켜짐. 소리는 브라우저 정책상 한 번 클릭한 뒤부터 남
sfx.on = localStorage.getItem('sfx') !== '0';
sfx.volume = tripSfx.volume = Number(localStorage.getItem('sfxVol') ?? 0.6);
// 아직 이 탭에서 한 번도 누르지 않아 소리가 잠겨 있으면 안내 (일 끝 알림도 그때까진 안 남)
function renderSfx() {
  const b = $('settings-btn'), locked = sfx.on && sfx.ctx?.state !== 'running';
  $('sfx-btn').setAttribute('aria-checked', sfx.on);
  setVol('sfx-vol', sfx.volume, sfx.on);
  // 잠겨 있는 동안 ⚙️ 아래에 작은 말풍선 (불러오고 잠깐 뒤부터, 아무 데나 누르면 사라짐)
  const tip = $('sfx-tip');
  tip.hidden = !locked || !sfxTipReady || bigOpen();
  if (!tip.hidden) {
    const r = b.getBoundingClientRect(), hud = document.querySelector('header.hud').getBoundingClientRect();
    const x = r.width ? r.left + r.width / 2 : hud.right - 40; // 좁은 화면에서 ⚙️ 가 숨었으면 상단 바 오른쪽 끝 아래
    tip.style.top = `${Math.round(hud.bottom + 6)}px`;
    // 오른쪽 패널이 열려 있으면 패널 왼쪽 끝 안으로 (말풍선 꼬리는 그대로 ⚙️ 를 가리킴)
    const panel = document.body.classList.contains('panel-off') ? null : document.querySelector('aside:not(.session-drawer)').getBoundingClientRect();
    const edge = panel && panel.width ? panel.left - 8 : innerWidth - 12;
    const cx = Math.round(Math.max(12 + tip.offsetWidth / 2, Math.min(x, edge - tip.offsetWidth / 2)));
    tip.style.left = `${cx}px`;
    tip.style.setProperty('--tail', `${Math.round(x - cx)}px`);
  }
}
let sfxTipReady = false;
setTimeout(() => { sfxTipReady = true; renderSfx(); }, 2500);
addEventListener('resize', () => renderSfx());
function setSfx(on) {
  sfx.on = tripSfx.on = on;
  localStorage.setItem('sfx', on ? '1' : '0');
  if (on) { if (expUi.open) tripSfx.unlock(); else sfx.harvest('strawberry'); } // 켰다는 걸 들려줌
  renderSfx();
}
$('sfx-btn').addEventListener('click', () => setSfx(!sfx.on));
$('sfx-vol').addEventListener('input', (e) => { const v = Number(e.target.value); sfx.setVolume(v); tripSfx.setVolume(v); localStorage.setItem('sfxVol', e.target.value); renderSfx(); });
$('sfx-vol').addEventListener('change', () => { if (sfx.volume > 0) setSfx(true); }); // 놓으면 그 크기로 한 번 들려줌
function renderNamesSign() { $('names-btn').setAttribute('aria-checked', hideNames); $('names-btn').querySelector('.nm').textContent = hideNames ? '? ? ?' : t('이름'); }
renderNamesSign();
$('names-btn').addEventListener('click', () => setHideNames(!hideNames));
// 브라우저는 페이지를 누르거나 키를 친 뒤에만 소리를 허락함: 그때 소리를 깨워 둠 (그 뒤로는 탭이 뒤에 있어도 남)
const unlockSfx = () => { if (sfx.on && sfx.ctx?.state !== 'running') { sfx.ensure(); setTimeout(renderSfx, 50); } };
addEventListener('pointerdown', unlockSfx, true);
addEventListener('keydown', unlockSfx, true);
renderSfx();

// 🏆 그림일기·업적 창
const diary = createDiary({ $, getState: () => state, toast, cropOf, snapshot: () => scene.cv, iconize, fmtCost, hideNames: () => hideNames, onClaim: (id) => openReward(id) });

// 주문 보상 종류 (서버가 주문을 붙일 때 무작위로 정함): 코인이 아니면 그 자원을 병 그림과 함께
const GIFTS = { sun: { name: '아침햇볕', img: 'reward-sun', unit: '☀️' }, water: { name: '진짜이슬', img: 'reward-water', unit: '💧' }, fert: { name: '비타600', img: 'reward-fert', unit: '🧪' } };
// ---------- 업적 보상 고르기: 받을 보상(state.achPending)이 있으면 창을 띄워 아침햇볕·진짜이슬·비타600·코인 중 하나를 고름 ----------
// 같은 값(서버 rewardOptions)을 자원마다 몇 개로 받는지 보여 주고, 지금 모자란 자원(lack)이 앞에, 가장 모자란 것에 '추천'
const PICKS = { ...GIFTS, coins: { name: '코인', unit: '🪙' } };
let rewardFor = null;
const rewardLater = new Set(); // '나중에 받기' 한 업적 (이 화면에서는 다시 저절로 띄우지 않음 — 🏆 창에서 받기)
// 화면을 열 때 이미 쌓여 있던 보상은 창을 띄우지 않고 위쪽 '🏆 받을 보상' 꼬리표로만 알림 (켜자마자 창이 연달아 뜨지 않게).
// 농장을 보는 동안 그 자리에서 달성한 업적만 바로 창을 띄움
let rewardBoot = false;
function openReward(id) { rewardFor = id; rewardLater.delete(id); $('reward').dataset.key = ''; renderReward(); renderRewardChip(); }
function closeReward(later = true) {
  if (later && rewardFor) for (const a of state?.achPending || []) rewardLater.add(a.id); // 밀린 것도 함께 미룸 (닫자마자 다음 창이 뜨지 않게)
  rewardFor = null; $('reward').hidden = true;
}
// 다른 창이 떠 있지 않을 때 아직 안 고른 보상이 있으면 저절로 띄움
function maybeReward() {
  if (!rewardBoot && state) { rewardBoot = true; for (const a of state.achPending || []) rewardLater.add(a.id); }
  if (guideDone && performance.now() > guideQuiet && !rewardFor && !convertOpen && state?.achPending?.length && !diary.open && !diary.recapOpen && !editing && $('thanks').hidden && versionChecked && !pendingUpdate && !recapDue() && !merchantNotice && !updateNotice) {
    const a = state.achPending.find((x) => !rewardLater.has(x.id));
    if (a) openReward(a.id);
  }
}
function syncReward() { renderReward(); renderRewardChip(); }
// 위쪽 꼬리표: 아직 안 받은 보상이 있고 창이 닫혀 있으면 '🏆 받을 보상 N' — 누르면 보상 고르기 창
function renderRewardChip() {
  const el = $('reward-chip'), n = state?.achPending?.length || 0, show = n > 0 && !rewardFor;
  el.hidden = !show;
  if (!show) return;
  const txt = `🏆 ${t('받을 보상 {n}', { n })}`;
  // 상단 바가 좁으면(.fold-2) 글자 대신 숫자만: 🏆3
  if (el.dataset.t !== txt) { el.dataset.t = txt; el.innerHTML = `${iconize('🏆')}<span class="rc-t"> ${t('받을 보상 {n}', { n })}</span><span class="rc-n">${n}</span>`; el.title = t('업적 보상을 골라 받아요'); }
}
$('reward-chip').addEventListener('click', () => { const a = state?.achPending?.[0]; if (a) openReward(a.id); renderRewardChip(); });
function renderReward() {
  const el = $('reward'), a = rewardFor && state?.achPending?.find((x) => x.id === rewardFor);
  if (!a) { if (rewardFor) closeReward(false); return; }
  // 마을 소식·하루 결산이 떠 있으면 그동안 숨겨 둠 (닫히면 다시)
  el.hidden = !$('thanks').hidden || diary.recapOpen || recapBusy;
  if (el.hidden) return;
  const key = JSON.stringify([a.id, a.opts, getLang()]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const best = a.opts.find((o) => o.best)?.id, bo = a.opts.find((o) => o.best), more = state.achPending.length;
  // keep-scroll-ok: 받을 업적이 바뀔 때만 다시 그림 (dataset.key)
  el.innerHTML = iconize(`<div class="r-card rw-card">
    <button class="r-x" data-rw="later" title="${t('나중에 받기')}" aria-label="${t('닫기')}">×</button>
    <div class="r-head"><span class="r-tag">${t('🏆 업적 달성')}</span></div>
    <div class="r-title">${a.icon} ${esc(tr(a.name))}</div>
    <p class="rw-sub">${t('보상을 하나 골라 받아요 · 지금 모자란 것이 앞에 있어요')}</p>
    <div class="rw-grid">${a.opts.map((o) => {
      const G = PICKS[o.id];
      return `<button class="rw-opt${o.lack ? ' lack' : ''}${o.id === best ? ' best' : ''}" data-rw="${o.id}">
        ${o.id === best ? `<span class="rw-tag">${t('추천')}</span>` : o.lack ? `<span class="rw-tag lack">${t('부족')}</span>` : ''}
        ${G.img ? `<img src="/assets/props/${G.img}.webp" alt="">` : '<span class="rw-coin">🪙</span>'}
        <b>${t(G.name)}</b><span class="rw-n">${G.unit} +${fmt(o.amount)}</span>
      </button>`;
    }).join('')}</div>
    <div class="r-foot"><button class="pbtn alt" data-rw="later">${t('나중에 받기')}</button>
      ${bo ? `<button class="pbtn" data-rw-best="one">⭐ ${t('추천으로 받기')} <small>${PICKS[bo.id].unit}+${fmt(bo.amount)}</small></button>` : ''}
      ${more > 1 ? `<button class="pbtn" data-rw-best="all" title="${t('받을 보상을 하나씩 그때그때 가장 모자란 자원으로 받아요')}">⭐ ${t('추천으로 모두 받기 ({n})', { n: more })}</button>` : ''}</div>
  </div>`);
}
$('reward').addEventListener('click', async (e) => {
  // ⭐ 추천으로 받기 (이 보상 하나 · 또는 받을 보상 모두)
  const bb = e.target.closest('[data-rw-best]');
  if (bb && rewardFor && !bb.disabled) {
    bb.disabled = true;
    const r = await actResult({ type: 'claimAchBest', id: bb.dataset.rwBest === 'one' ? rewardFor : null });
    if (!r.ok) { bb.disabled = false; return; }
    const sum = {};
    for (const g of r.got) sum[g.kind] = (sum[g.kind] || 0) + g.n;
    toast(t('🎁 보상 {n}개를 받았어요 {gifts}', { n: r.got.length, gifts: Object.entries(sum).map(([k, n]) => `${PICKS[k].unit}+${fmt(n)}`).join(' ') }));
    closeReward(false);
    const next = state.achPending?.find((x) => !r.got.some((g) => g.id === x.id));
    if (next) openReward(next.id); else { maybeReward(); syncReward(); }
    return;
  }
  const b = e.target.closest('[data-rw]');
  if (e.target === $('reward') || b?.dataset.rw === 'later') return closeReward();
  if (!b || !rewardFor || b.disabled) return;
  b.disabled = true;
  const got = rewardFor, G = PICKS[b.dataset.rw], r = await actResult({ type: 'claimAch', id: got, kind: b.dataset.rw });
  if (!r.ok) { b.disabled = false; return; }
  toast(t('🎁 {gift} 받았어요 {unit}+{n}', { gift: t(G.name), unit: G.unit, n: fmt(r.n) }));
  closeReward(false);
  // 더 받을 보상이 있으면 이어서 (꼬리표로 미뤄 둔 것도 — 받는 흐름이니 이어서 고르게)
  const next = state.achPending?.find((x) => x.id !== got);
  if (next) openReward(next.id); else { maybeReward(); syncReward(); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && rewardFor) closeReward(); });
// 주문 보상 문장 (레서판다 +10% 반영). html: 병 그림 포함
// 🤝 주문 카드 이름 옆 단골 하트 (하트가 있을 때만) · 마우스를 올리면 보상 덤과 다음 하트까지
// 🤝 단골 하트 줄: 칸은 5개 — 하트 1~5 ❤️, 6~10 💜, 11~15 💛 를 앞에서부터 덧칠 (empty: 아직 안 찬 칸도 — 첫 바퀴는 🤍)
const HEART_COLORS = ['❤️', '💜', '💛'];
function heartRow(h, empty = false) {
  if (h <= 0) return empty ? '🤍'.repeat(5) : '';
  const r = Math.min(HEART_COLORS.length - 1, Math.ceil(h / 5) - 1), k = Math.min(5, h - r * 5);
  const under = r ? HEART_COLORS[r - 1] : empty ? '🤍' : '';
  return HEART_COLORS[r].repeat(k) + under.repeat(5 - k);
}
function regularHeartsHtml(r) {
  if (!r?.hearts) return '';
  const tip = r.next != null ? t('🤝 단골 하트 {h}개 · 이 이웃 주문 보상 +{p}% · 다음 하트까지 납품 {n}번', { h: r.hearts, p: Math.round(r.bonus * 100), n: r.next - r.n }) : t('🤝 단골 하트 {h}개 (최고) · 이 이웃 주문 보상 +{p}%', { h: r.hearts, p: Math.round(r.bonus * 100) });
  return ` <span class="o-heart" title="${tip}">${heartRow(r.hearts)}</span>`;
}
// 🤝 단골 손님 창: 이웃마다 하트·보상 덤·다음 하트까지·하트가 오를 때 주는 선물
function openRegulars() {
  const s = state, G = { sun: '☀️', water: '💧', fert: '🧪' };
  const rows = (s.regulars || []).map((r) => `<li class="reg-row"><b>${esc(r.name)}</b><span class="reg-hearts">${heartRow(r.hearts, true)}</span>
    <span class="reg-up">${r.hearts ? `+${Math.round(r.bonus * 100)}%` : ''}</span>
    <span class="muted">${r.next != null ? `${t('{n}번 더', { n: r.next - r.n })} → 🎁${G[r.gift] || ''}` : t('최고예요')}${r.hearts >= s.specialHearts ? ` <i title="${t('🎪 특급 주문을 내는 단골')}">🎪</i>` : ''}${s.guest?.name === r.name ? ` <i title="${t('🛏️ 다락 손님방에 묵는 중')}">🛏️</i>` : ''}</span></li>`).join('');
  confirmBox({
    title: t('🤝 단골 손님'),
    body: `<p class="reg-how">${t('납품할수록 친해져요. 하트가 오르면 🎁 선물, 그 이웃 주문은 하트마다 +10%')}</p>
      <ul class="reg-list">${rows}</ul>`,
    buttons: [['ok', t('닫기'), 'go']],
  });
}
function orderPrize(o, html = true) {
  const k = o.mult ?? 1 + (state.orderBonus || 0), G = GIFTS[o.kind];
  if (G) return `${html ? `<img class="o-gift" src="/assets/props/${G.img}.webp" alt="">` : ''}${t(G.name)} ${G.unit}+${fmt(Math.round(o.amount * k))}`;
  const bx = o.box && t('🎁 {from}의 꾸러미', { from: tr(o.from) }); // 🍽️ 특등급 주문의 꾸러미 (무엇이 들었는지는 납품할 때)
  return `${fmt(Math.round(o.coins * k))}🪙${o.fert ? ` +${o.fert}🧪` : ''}${o.ticket ? ' +🎫' : ''}${bx && !html ? ` +🎁` : ''}`; // 🎁 꾸러미는 카드에선 따로 큰 줄(.o-box)로
}

// ---------- 그림일기 그림 저장: 지금 농장 화면을 하루 한 장 서버에 남김 (같은 날은 덮어써서 그날의 마지막 낮 모습) ----------
// 꾸미기 중(들고 있는 장식·격자가 보임)이나 숨은 탭에선 찍지 않음. 밤에는 그날 그림이 아직 없을 때만
const PIC_EVERY_MS = 10 * 60_000;
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let picDay = null, picBusy = false;
async function saveDiaryPic(leaving = false) {
  if (picBusy || editing || !state || !scene.ready || (document.hidden && !leaving)) return;
  const today = todayStr();
  picBusy = true;
  try {
    if (scene.daylight().night > 0.4) {
      if (picDay === today) return;
      // 밤: 이미 낮 그림이 있으면 그대로 둠
      if ((await fetch(`/api/diary/pic?day=${today}`, { method: 'HEAD' })).ok) { picDay = today; return; }
    }
    const c = document.createElement('canvas');
    if (!paintCrayon(scene.cv, c)) return;
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.82));
    if (!blob || blob.type !== 'image/webp') return;
    const r = await fetch('/api/diary/pic', { method: 'POST', headers: { 'Content-Type': 'image/webp' }, body: blob, keepalive: true });
    if (r.ok) picDay = today;
  } catch {} finally { picBusy = false; }
}
setTimeout(() => saveDiaryPic(), 30_000); // 켜고 화면이 자리 잡은 뒤 한 번
setInterval(() => saveDiaryPic(), PIC_EVERY_MS);
// 탭을 떠날 때도 한 장 (마지막 화면은 아직 그려져 있음)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveDiaryPic(true); });
$('panel-toggle').addEventListener('click', () => setPanel(document.body.classList.contains('panel-off')));
$('zoom-in').addEventListener('click', () => scene.zoomAt(1.25));
$('zoom-out').addEventListener('click', () => scene.zoomAt(0.8));
$('zoom-reset').addEventListener('click', () => scene.resetCam());
fit();

document.querySelectorAll('[data-icon]').forEach((img) => (img.src = `/assets/sprites/icon-${img.dataset.icon}.svg`));

// ---------- 렌더링 ----------
// 서버가 보낸 이름·설명(원문 한국어 또는 { k, v })을 고른 언어의 문장으로 바꿔 둠 → 그리는 곳은 그대로 c.name 을 씀
function localize(s) {
  const L = (o, keys) => { for (const k of keys) if (o?.[k] != null) o[k] = tr(o[k]); };
  s.crops?.forEach((c) => L(c, ['name']));
  s.upgrades?.forEach((u) => L(u, ['name', 'desc', 'need']));
  s.decorCatalog?.forEach((d) => L(d, ['name', 'perk', 'short', 'desc', 'petName']));
  s.decorCats?.forEach((c) => L(c, ['name', 'desc']));
  s.buildingCatalog?.forEach((b) => L(b, ['name', 'perk', 'short']));
  s.orders?.forEach((o) => { o.fromKey = o.from; L(o, ['from']); }); // fromKey: 감사 창 초상화·말을 찾는 원래 이름
  s.regulars?.forEach((r) => L(r, ['name']));
}
let workerIds = null; // 바로 전 상태의 일하는 세션 id들 (처음 받은 상태에선 소리 없음)
function update(s) {
  localize(s);
  // 아직 서버에 안 보낸 칠하기는 유지
  if (eggOpen && !eggOpen.got && s.goldenEggs?.[eggOpen.uid]) s.goldenEggs[eggOpen.uid].egg = false; // 🥚 손에 든 알은 깨질 때까지 닭장에 다시 안 보이게
  for (const [k, [, , kind]] of pendingPaint) kind ? (s.ground[k] = kind) : delete s.ground[k];
  if (s.fences) for (const [k, [, , , v]] of pendingFence) v ? (s.fences[k] = v) : delete s.fences[k];
  if (s.bridges) for (const [k, [, , v]] of pendingBridge) v ? (s.bridges[k] = v) : delete s.bridges[k];
  if (s.rails) for (const [k, [, , v]] of pendingRail) v ? (s.rails[k] = v) : delete s.rails[k];
  for (const k of pendingChop.keys()) s.cleared[k] = 1;
  // 일 끝: 일하던 Claude 세션이 목록에서 빠지면 8비트 승리 소리. 화면 그리기(탭이 뒤에 있으면 멈춤)가 아니라
  // 서버가 보내는 상태로 판단해서, 농장 탭이 뒤에 있어도 바로 울림
  const ids = new Set((s.workers || []).filter((w) => !w.rest).map((w) => w.id)); // 일 마치고 밖에서 쉬는 일꾼은 끝난 것으로
  if (workerIds && [...workerIds].some((id) => !ids.has(id))) sfx.tada();
  workerIds = ids;
  // 🗺️ 개척 공사가 끝나 새로 열린 구역: 알림 + 그쪽으로 화면을 옮겨 보여 줌
  const opened = state?.frontierOpen ? (s.frontierOpen || []).filter((id) => !state.frontierOpen.includes(id)) : [];
  // 🌟 명인 작물이 늘어 황금열매가 더 넉넉해짐 (첫 명인은 황금열매가 열리는 것이라 따로 알리지 않음)
  const gOld = state?.crops?.find((c) => c.golden), gNew = s.crops?.find((c) => c.golden);
  if (gOld && gNew && gNew.masters > gOld.masters && gNew.masters > 1) toast(t('🌟 황금열매가 더 넉넉해졌어요 — 명인 작물 {n}종, 한 번에 +{p}%', { n: gNew.masters, p: Math.round((gNew.masters - 1) * (gNew.perMaster ?? 0.25) * 100) }));
  state = s;
  scene.setState(s);
  digBoard.refresh(); skyBoard.refresh(); fishBoard.refresh();
  for (const id of opened) {
    if (id === 'moss') { mossNews = true; showMoss(); continue; }
    const z = s.frontier?.find((x) => x.id === id);
    if (!z) continue;
    toast(t('🗺️ {emoji} {name} 개척 완료 — 맵이 넓어졌어요!', { emoji: z.emoji, name: tr(z.name) }));
    sfx.tada?.();
    scene.focusFrontier?.(id);
  }
  renderHud();
  renderBuildChip();
  renderSeeds();
  renderTools();
  renderBarn();
  renderMerchant();
  treeAt = Date.now(); renderBuffChip();
  { const b = state.tree?.buffs?.find((x) => x.k === 'storm'); scene.stormUntil = b ? treeAt + b.leftMs : 0; } // 🌠 별폭풍: 화면이 유성을 띄움
  renderDecor();
  renderEditButton();
  renderGoal();
  renderLog();
  renderTooltip();
  if (petCardUid != null) renderPetCard();
  if (wishCardOpen) renderWishCard();
  if (convCard) renderConvCard();
  if (workCardId) renderWorkCard();
  renderBarnPop();
  renderSeason();
  maybeLayWater();
  renderVillageBadge();
  renderPetsBtn();
  holdLegend(); syncConvertNote();
  renderSpirit(); fleaUi.sync();
  autoPops();
  syncReward();
  if (state.achPending?.length) $('diary-btn').classList.add('new'); // 받을 보상이 있으면 🏆 버튼에 표시
}
// 하루 결산: 자정이 지나 지난 하루가 생기면(켜 둔 채 넘겨도, 다음 날 처음 열어도) 한 번 띄움. 본 날은 브라우저에 기억
let recapBusy = false;
// 아직 안 본 하루 결산이 있음 (상인 인사는 그 뒤로)
const recapDue = () => !!state?.lastDay?.day && localStorage.getItem('ai-farm-recap-seen') !== state.lastDay.day && !diary.open;
function maybeRecap() {
  const day = state.lastDay?.day;
  if (!day || recapBusy || diary.recapOpen || diary.open || editing || !$('thanks').hidden || !versionChecked || pendingUpdate || noticeLoading || showcasePending || showcase) return;
  if (localStorage.getItem('ai-farm-recap-seen') === day) return;
  recapBusy = true;
  localStorage.setItem('ai-farm-recap-seen', day);
  diary.showRecap(day).finally(() => { recapBusy = false; });
}

// 꾸미기 버튼: 놓을 것이 있으면 개수 배지, 새로 지을 수 있는 효과 건물이 있으면 '!' + 은은한 빛
// ---------- 다음 목표 · 처음 온 농부 안내 (씨앗 바 위 한 줄) ----------
// 처음 농장: 촌장 할아버지가 심기 → 자라기 → 수확을 차례로 안내 (이미 키우던 농장은 건너뜀).
// 그 뒤엔 지금 하면 좋은 일 하나: 납품할 주문 → 수확 → 빈 밭 심기 → 처음 사 볼 만한 것 → 다음 레벨까지
const GUIDE_KEY = 'ai-farm-guide', GOAL_KEY = 'ai-farm-goal';
let guideDone = localStorage.getItem(GUIDE_KEY) === 'done', goalMin = localStorage.getItem(GOAL_KEY) === 'min', goalKey = '', goalKind = '';
const ripe = (s) => s.plots.filter((p) => p.crop && p.progress >= (cropOf(p.crop)?.grow ?? Infinity)).length;
// did: 심기·수확을 일꾼이 먼저 해 버렸을 때의 말 — 할 일 대신 무슨 일이 있었는지 알려 줌
const GUIDE = [
  { mine: ['plant', 'reservePlots'], done: (s) => s.plots.some((p) => p.crop) || s.lifetime.coins > 0,
    text: () => t('빈 밭을 눌러 🥕 당근을 심어 보게. 씨앗값은 ☀️ 햇빛과 💧 물이라네'),
    did: () => t('일꾼이 벌써 심었구먼! Claude 가 일하면 나와서 밭일을 거든다네. 씨앗값은 ☀️ 햇빛과 💧 물이지') },
  { done: (s) => ripe(s) > 0 || s.lifetime.coins > 0,
    text: (s) => s.boosted ? t('옳지! Claude 가 일하는 동안엔 작물이 훨씬 빨리 자란다네. 다 자랄 때까지 조금만 기다리게')
      : t('작물은 저절로도 자라지만, Claude·Codex 에게 일을 시키면 ☀️💧 가 들어오고 쑥쑥 자란다네') },
  { mine: ['harvest', 'harvestAll'], done: (s) => s.lifetime.coins > 0,
    text: () => t('다 자랐네! 작물을 눌러 수확하면 판매대에서 🪙 코인이 된다네. 번 만큼 농장 레벨이 오르고, 써도 내려가지 않지'),
    did: () => t('일꾼이 벌써 거뒀구먼! 거둔 작물은 판매대에서 🪙 코인이 된다네. 번 만큼 농장 레벨이 오르고, 써도 내려가지 않지') },
];
// 안내마다 GUIDE_MS 는 눈에 보이게: 로딩·다른 창에 가려진 동안은 세지 않음. 직접 해낸 단계는 바로 다음으로
const GUIDE_MS = 7500, guideMine = new Set();
let guideStep = -1, guideSeen = 0, guideTick = 0, guideSaid = '', guideQuiet = 0; // guideQuiet: 안내가 막 끝난 뒤 업적 창을 잠깐 참는 때
const guideClear = () => !$('loading') && !document.hidden && !bigOpen() && !levelUpOpen && !editing && $('confirm-pop').hidden;
function endGuide() { guideDone = true; localStorage.setItem(GUIDE_KEY, 'done'); }
function guideNow(s) {
  if (guideStep < 0) { if (s.level >= 2) { endGuide(); return -1; } guideStep = 0; } // 이미 키우던 농장(Lv.2 이상)은 안내 없이 목표부터
  const now = performance.now(), g = GUIDE[guideStep], done = g.done(s), mine = g.mine?.some((k) => guideMine.has(k)), said = `${guideStep}:${!!(done && !mine && g.did)}`;
  if (said !== guideSaid) { guideSaid = said; guideSeen = 0; } else if (guideClear()) guideSeen += Math.min(1500, now - guideTick);
  guideTick = now;
  if (!done || (!mine && guideSeen < GUIDE_MS)) return guideStep;
  if (++guideStep < GUIDE.length) return guideNow(s);
  endGuide(); guideQuiet = now + 9000;
  setTimeout(() => toast(t('🎉 첫 수확! 이제부터 씨앗 바 위에 다음 할 일을 알려 줄게요')), 4000); // 첫 수확 업적 알림 뒤에
  return -1;
}
const guideText = (s) => { const g = GUIDE[guideStep]; return guideSaid.endsWith('true') ? g.did(s) : g.text(s); };
// 자원이 모자라 쉬는 칸: 잠깐 바닥났다 바로 차는 경우는 빼고, 5초 넘게 이어질 때만 알림
let waitSince = 0;
let goalGo = null; // 다음 목표 줄을 눌렀을 때 갈 곳 (nextGoal 이 문장과 함께 정함)
function nextGoal(s) {
  goalGo = null;
  const w = s.waiting?.n ? s.waiting : null;
  waitSince = w ? waitSince || Date.now() : 0;
  // 🍄 이겨서 받을 이끼 숲이 개척지를 기다리는 중: 코인이 되면 맨 먼저, 모자라면 개척지 차례에
  const mz = mossNeed() && s.frontier?.find((z) => z.st === 'ready'), mossGoal = () => t('🌀 {name|을} 넓히면 나루가 영로를 이을 수 있어요 · 맵 끝 🚧 팻말을 눌러요', { name: landName(mossNeed()) });
  if (mz && s.coins >= mz.cost && (goalGo = { to: 'frontier', id: mz.id })) return mossGoal();
  const orders = (s.orders || []).filter((o) => o.ready).length;
  if (s.hasBoard && orders && (goalGo = { to: 'orders' })) return t('📋 납품할 수 있는 주문이 {n}개 있어요 · 주문 게시판을 눌러요', { n: orders });
  if (barnNew() === 'sell') { const v = stockValue(); if (v && (goalGo = { to: 'stock' })) return t('📦 창고에 작물 {n}개가 쌓였어요 · 팔면 +{c}🪙', { n: fmt(stockTotal()), c: fmt(v) }); }
  const r = ripe(s);
  if (r >= 2 && (goalGo = { to: 'harvest' })) return t('🧺 다 자란 작물 {n}칸 · 수확 전부를 눌러요', { n: r });
  // ⛏️ 조각 셋이 쌓이면 발굴이 멈춤 · 🗺️ 멈춰 둔 원정 · 떠날 수 있는 보물지도 (갈 펫이 있을 때)
  if (s.dig?.site?.shovel >= 20 && s.decor.some((d) => d.id === 'dig-site') && (goalGo = { to: 'dig' })) return t('⛏️ 삽이 {n}자루 모였어요 · 발굴지에서 유물을 찾아봐요', { n: s.dig.site.shovel });
  if (s.dig?.shards?.length >= 3 && s.decor.some((d) => d.id === 'dig-site') && (goalGo = { to: 'dig' })) return t('⛏️ 유물 조각 3개가 묻혀 있어요 · 주우면 발굴을 이어 가요');
  const X = s.expedition;
  if (X?.run?.phase === 'run' && (goalGo = { to: 'camp' })) return t('🗺️ 원정대가 기다리고 있어요 · 눌러서 이어 가요');
  const V = X?.spirit, gate = V?.stage === 'open' && s.decor.find((d) => d.id === 'spirit-gate');
  if ((V?.stage === 'ready' || V?.stage === 'place') && (goalGo = { to: 'spirit' })) return t('🌀 이끼 돌문을 세울 자리를 골라요');
  if (V?.stage === 'gather' && V.list.some((x) => !x.ok && x.have >= x.n) && (goalGo = { to: 'spirit' })) return t('🌀 나루에게 건넬 재료가 모였어요 · 눌러서 건네요');
  if (gate && X.maps && X.roster.some((p) => !p.rest) && (goalGo = { to: 'gate', uid: gate.uid })) return t('🌀 이끼 돌문이 숲의 심장으로 이어졌어요 · 눌러서 보러 가요');
  if (X?.maps && !X.guide && !X.early && X.roster.some((p) => !p.rest && !p.lent) && (goalGo = { to: 'camp' })) return t('🗺️ 보물지도 {n}장 · 눌러서 원정대 야영지로 가요', { n: X.maps });
  // 🏠 농가 증축이 열렸으면 (코인이 되면) 바로 권함 — 농가를 누를 일이 없으면 못 찾고 지나침
  const hn = s.houseNext, houseOpen = hn && s.level >= hn.level;
  if (houseOpen && s.coins >= hn.cost && (goalGo = { to: 'house' })) return t('🏠 농가를 {t}단계로 증축할 수 있어요 ({cost}🪙) · 농가를 눌러요', { t: hn.tier, cost: fmt(hn.cost) });
  if (w && Date.now() - waitSince > 5000) {
    const r = w.lack.map((k) => ({ sun: '☀️', water: '💧', fert: '🧪' })[k] || '').join('');
    // 물이 모자라면 🌊 물길을 더 칠해 보라고 (한 칸 값이 있을 때)
    if (w.lack.includes('water') && s.stream && (s.stream.free > 0 || s.coins >= s.stream.cost) && (goalGo = { to: 'tools' }))
      return t('{r} 모자라 밭 {n}칸이 쉬는 중 · 🔨 꾸미기 길 도구에서 🌊 물길을 칠하면 한 칸마다 💧 +{p}% ({cost})', { r, n: w.n, p: Math.round(s.stream.each * 100), cost: s.stream.free ? t('무료 {f}칸', { f: s.stream.free }) : `${fmt(s.stream.cost)}🪙` });
    // 모자란 자원을 늘리는 상점 설비를 지금 살 수 있으면 그걸 권함 (햇빛 → 햇빛 온실)
    const fix = w.lack.map((k) => ({ sun: 'solar' })[k]).map((id) => id && s.upgrades.find((u) => u.id === id))
      .find((u) => u && u.cost != null && !u.need && s.coins >= u.cost);
    if (fix) goalGo = { to: 'decor', id: 'solar' };
    if (fix) return t('{r} 모자라 밭 {n}칸이 쉬는 중 · 🔨 꾸미기에서 {emoji} {name|을} 하나 더 사면 {desc} ({cost}🪙)', { r, n: w.n, emoji: fix.emoji, name: tr(fix.name), desc: tr(fix.desc), cost: fmt(fix.cost) });
    // 온실·저수지를 못 사면 싼 장식으로: 햇빛 → 해바라기(한도 없음, 늘 조금은 는다), 물 → 풍차(한도가 남았을 때만)
    const placed = (id) => s.decor.filter((d) => d.id === id).length, cost = (id) => s.decorCatalog.find((d) => d.id === id)?.cost;
    const cheap = w.lack.map((k) => {
      if (k === 'sun' && s.coins >= cost('sunflower-bed')) return { id: 'sunflower-bed', emoji: '🌻', p: sunflowerPct(placed('sunflower-bed') + 1) - sunflowerPct(placed('sunflower-bed')) };
      if (k === 'water' && placed('windmill') < (s.fxCaps?.windmill ?? 0) && s.coins >= cost('windmill')) return { id: 'windmill', emoji: '🌀', p: 15 };
      return null;
    }).find(Boolean);
    if (cheap && (goalGo = { to: 'decor', id: cheap.id })) return t('{r} 모자라 밭 {n}칸이 쉬는 중 · 🔨 꾸미기에서 {emoji} {name|을} 하나 더 놓으면 수집 +{p}% ({cost}🪙)', { r, n: w.n, emoji: cheap.emoji, name: tr(decorName(cheap.id)), p: pctText(cheap.p), cost: fmt(cost(cheap.id)) });
    return t('{r} 모자라 밭 {n}칸이 쉬는 중 · Claude 와 일하면 모여요', { r, n: w.n });
  }
  // 증축: 아직 한 번도 안 한 목장·닭장이 있고 살 수 있으면 알려 줌 (상점에 없어서 모르고 지나치기 쉬움)
  const ups = Object.entries(s.decorUp || {});
  if (ups.length && ups.every(([, u]) => !u.lv)) {
    const [uid, u] = ups.sort((a, b) => a[1].cost - b[1].cost)[0];
    const d = s.decor.find((x) => x.uid === Number(uid));
    if (d && s.coins >= u.cost) return t('🔨 {name|을} 눌러 증축할 수 있어요 — Lv.3 이면 모습이 바뀌어요 ({cost}🪙)', { name: tr(s.decorCatalog.find((c) => c.id === d.id)?.name || ''), cost: fmt(u.cost) });
  }
  const seed = s.crops.filter((c) => c.level <= s.level && Object.entries(c.cost).every(([k, v]) => s.res[k] >= v));
  // 손으로 심어야 할 빈 칸만 (일꾼·파종기가 곧 다시 심을 칸은 빼서, 저절로 채워질 칸 때문에 안내가 안 사라지는 일이 없게)
  const hand = s.handPlots || [];
  if (hand.length && seed.length && (goalGo = { to: 'seeds', plots: hand })) return t('🌱 빈 밭 {n}칸 · 아래 씨앗을 고르고 빈 밭을 눌러 심어요', { n: hand.length });
  // 🟫 밭 넓히기: 지금 코인으로 되면 — 덜 넓힌 칸이 있으면 그 자리로, 다 넓혔으면 새 밭 구획으로
  const gap = fieldGap(), grow = s.upgrades.find((u) => u.id === 'plots'), more = s.upgrades.find((u) => u.id === 'field');
  if (gap && grow?.cost != null && s.coins >= grow.cost && (goalGo = { to: 'grow' })) return t('🟫 밭을 2칸 더 넓힐 수 있어요 ({cost}🪙) · 눌러서 넓혀요', { cost: fmt(grow.cost) });
  if (!gap && s.inventory?.field > 0 && (goalGo = { to: 'field' })) return t('🌾 새 밭이 기다리고 있어요 · 눌러서 놓을 곳을 골라요');
  if (!gap && more?.cost != null && !more.need && s.coins >= more.cost && (goalGo = { to: 'field' })) return t('🌾 새 밭을 하나 더 놓을 수 있어요 ({cost}🪙) · 눌러서 놓을 곳을 골라요', { cost: fmt(more.cost) });
  // 🗺️ 열 수 있는 개척지 (레벨·코인 됨 · 다른 공사 없음) → 누르면 그쪽 🚧 팻말로 화면을 옮김
  const fz = (s.frontier || []).find((z) => z.st === 'ready' && s.coins >= z.cost);
  if (mz && (goalGo = { to: 'frontier', id: mz.id })) return mossGoal();
  if (fz && (goalGo = { to: 'frontier', id: fz.id })) return t('🗺️ 개척지 {emoji} {name|을} 열 수 있어요 · 맵 끝 🚧 팻말을 눌러요', { emoji: fz.emoji, name: tr(fz.name) });
  // ⛲ 여신 조각상: 농가 2단계부터 지을 수 있는데 특전(의뢰 보상 골라 받기·상인 자주)을 모르고 지나치기 쉬움
  const gd = s.decorCatalog.find((d) => d.id === 'goddess-statue');
  if (gd && !s.goddess && !(s.inventory?.['goddess-statue'] > 0) && (s.houseTier || 1) >= (gd.house || 1) && s.coins >= gd.cost && (goalGo = { to: 'decor', id: gd.id }))
    return t('⛲ 여신 조각상을 놓으면 의뢰 보상을 원하는 자원으로 골라 받고, 상인이 더 자주 와요 ({cost}🪙)', { cost: fmt(gd.cost) });
  // 🪑 쉼터가 다 차서 서서 쉰 일꾼이 있었으면 (10분 안 · 그 뒤로 장식을 더 놓지 않았으면) 쉼터를 더 놓으라고
  const cr = scene.crowded;
  if (cr && Date.now() - cr.at < 10 * 60e3 && s.decor.length <= cr.decor && (goalGo = { to: 'decor', id: 'bench' })) return t('🪑 쉴 자리가 모자라 일꾼이 서서 쉬어요 · 🔨 꾸미기 › 🪑 마을·쉼터에서 벤치·피크닉 매트를 놓아 보세요');
  // 아직 한 번도 안 산 것 중 지금 살 수 있는 가장 싼 것 (기능을 처음 알려 주려고. 이미 산 건 다시 권하지 않음)
  const up = s.upgrades.filter((u) => !OFF_SHOP.has(u.id) && !u.level && u.cost != null && !u.need && s.coins >= u.cost).sort((a, b) => a.cost - b.cost)[0];
  if (up && (goalGo = { to: 'house' })) return t('🏠 농가를 눌러 {emoji} {name|을} 들일 수 있어요 ({cost}🪙)', { emoji: up.emoji, name: up.name, cost: fmt(up.cost) });
  // 🏠 증축은 열렸는데 코인이 모자라면 그게 다음 목표
  if (houseOpen && (goalGo = { to: 'house' })) return t('🏠 🪙 {n} 더 모으면 농가 {t}단계 증축', { n: fmt(hn.cost - s.coins), t: hn.tier });
  if (!s.nextLevel) return '';
  const what = s.nextUnlocks?.[0] ? ` → ${tr(s.nextUnlocks[0])}` : '';
  return t('🎯 🪙 {n} 더 벌면 Lv.{lv}', { n: fmt(Math.max(0, s.nextLevel - s.lifetime.coins)), lv: s.level + 1 }) + what;
}
function renderGoal() {
  const el = $('goal'), s = state;
  const step = guideDone ? -1 : guideNow(s);
  el.hidden = editing;
  let key, html;
  if (step >= 0) {
    const text = guideText(s);
    key = `g${step}:${text}`;
    html = `<img class="face" src="/assets/portraits/chief.webp" alt=""><span class="step">${step + 1}/${GUIDE.length}</span><span>${text}</span><button class="x" data-goal="skip">${t('건너뛰기')}</button>`;
  } else {
    const g = nextGoal(s);
    el.hidden ||= !g;
    key = `n:${goalMin}:${g}`;
    // '🎯 다음 할 일' 꼬리표 + 문장. 눌러서 갈 곳이 있으면 문장을 작은 버튼으로
    html = goalMin ? '🎯' : `<span class="tag">${t('🎯 다음 할 일')}</span><span ${goalGo ? `class="go" data-goal="go" title="${t('눌러서 바로 가기')}"` : 'class="txt"'}>${esc(g)}${goalGo ? ' <b>›</b>' : ''}</span><button class="x" data-goal="min" title="${t('접기')}">✕</button>`;
    el.title = goalMin ? g : '';
    key += `:${goalGo?.to || ''}`;
  }
  if (key === goalKey) return;
  goalKey = key;
  el.className = `goal${step >= 0 ? ' guide' : ''}${step < 0 && goalMin ? ' min' : ''}`;
  el.innerHTML = iconize(html);
  // 할 일이 바뀌면 한 번 살짝 반짝 (같은 할 일의 숫자만 바뀐 건 빼고)
  const kind = step >= 0 ? `g${step}` : `n:${goalGo?.to || el.textContent.slice(0, 6)}`;
  if (kind !== goalKind && !goalMin) { if (goalKind) { el.classList.add('fresh'); el.addEventListener('animationend', () => el.classList.remove('fresh'), { once: true }); } goalKind = kind; }
}
$('goal').addEventListener('click', (e) => {
  const b = e.target.closest('[data-goal]');
  if (b?.dataset.goal === 'skip') endGuide();
  else if (b?.dataset.goal === 'min') { goalMin = true; localStorage.setItem(GOAL_KEY, 'min'); }
  else if (goalMin) { goalMin = false; localStorage.removeItem(GOAL_KEY); } // 접힌 🎯 를 누르면 다시 펼침
  else if (b?.dataset.goal === 'go' && goalGo) { e.stopPropagation(); return goTo(goalGo, b.getBoundingClientRect()); }
  else return;
  e.stopPropagation();
  if (state) renderGoal();
});

// 다음 목표가 가리키는 곳을 열고 그 자리를 반짝여 줌
function pulse(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  el.classList.remove('hint-pulse'); void el.offsetWidth; el.classList.add('hint-pulse');
  el.addEventListener('animationend', () => el.classList.remove('hint-pulse'), { once: true });
}
// 🗺️ 개척 팻말: 구역 설명 · 비용 · 공사 시간 → 공사 시작 (공사 중이면 남은 시간)
// 🗺️ 개척지가 열린 레벨에 한 번: 무엇이고 어떻게 여는지 안내 창 (팻말이 위에 보이는 채로)
async function frontierIntro(id) {
  const z = state?.frontier?.find((x) => x.id === id);
  if (!z) return;
  const dir = { west: t('서쪽'), north: t('북쪽') }[z.dir] || '';
  const can = z.st === 'ready' && state.coins >= z.cost;
  const note = z.st === 'wait' ? t('🚧 다른 개척 공사가 끝난 뒤에 시작할 수 있어요') : z.st === 'ready' && !can ? t('🪙 코인을 모으면 팻말을 눌러 개척해요') : '';
  const items = [
    t('🗺️ 맵 {dir} 끝 안개 너머의 땅이에요 — 위에 보이는 🚧 팻말을 누르면 공사를 시작해요', { dir }),
    t('🪙 {cost} · ⏳ {h}시간 공사 — 농장을 꺼 둬도 시간이 지나면 끝나요', { cost: fmtCost(z.cost), h: z.hours }),
    t('🌫️ 다 지으면 안개가 걷히고 맵이 그쪽으로 넓어져요'),
    ...tr(z.perk).split(' · '),
  ];
  const pick = await confirmBox({
    title: t('{emoji} {name|을} 개척할 수 있어요!', { emoji: z.emoji, name: tr(z.name) }),
    body: `<ul class="fr-intro">${items.map((x) => `<li>${x}</li>`).join('')}</ul>${note ? `<p class="cf-warn">${note}</p>` : ''}`,
    buttons: can ? [['go', `🚧 ${t('지금 개척하기')}`, 'go'], ['later', t('나중에'), 'alt']] : [['later', t('좋아요'), 'go']],
  });
  if (pick === 'go') openFrontier(id);
}
// 🌀 나루의 부탁을 받았는데 개척지가 남았으면 그 이름들
function mossNeed() { const left = spirit()?.list?.find((x) => x.k === 'land')?.left; return left?.length ? left : null; }
async function openFrontier(id) {
  const z = state?.frontier?.find((x) => x.id === id);
  if (!z) return;
  const left = z.st === 'building' ? Math.max(0, z.done - Date.now()) : 0;
  const status = {
    locked: t('🔒 농장 레벨 {n}부터 개척할 수 있어요', { n: z.level }),
    wait: t('🚧 다른 개척 공사가 끝난 뒤에 시작할 수 있어요'),
    ready: state.coins < z.cost ? t('🪙 코인이 부족해요') : '',
    building: t('🔨 공사 중 — {left} 뒤에 열려요 (서버가 꺼져 있어도 시간이 지나면 끝나요)', { left: fmtTime(left / 1000) }),
  }[z.st] || '';
  const body = `<p>${tr(z.perk)}</p>
    ${mossNeed() ? `<p><b>${t('🌀 {name|을} 넓히면 나루가 영로를 이을 수 있어요', { name: landName(mossNeed()) })}</b></p>` : ''}
    <p class="muted">${t('🗺️ 공사가 끝나면 맵이 그쪽으로 넓어져요 · 한 번에 한 곳만 공사해요')}</p>
    <p><b>${fmtCost(z.cost)}🪙</b> · ⏳ ${t('{h}시간 공사', { h: z.hours })} · Lv.${z.level}</p>${status ? `<p class="cf-warn">${status}</p>` : ''}`;
  const can = z.st === 'ready' && state.coins >= z.cost;
  const pick = await confirmBox({
    title: `${z.emoji} ${t('{name} 개척', { name: tr(z.name) })}`,
    body,
    buttons: can ? [['go', `🚧 ${t('공사 시작')}`, 'go'], ['cancel', t('닫기'), 'alt']] : [['cancel', t('닫기'), 'alt']],
  });
  if (pick !== 'go') return;
  const r = await actResult({ type: 'startFrontier', id });
  if (!r.ok) return;
  toast(t('🚧 {name} 개척 공사를 시작했어요 — {h}시간 뒤에 열려요', { name: tr(z.name), h: z.hours }));
  scene.focusFrontier?.(id); // 🔨 공사하는 팻말 쪽으로
  renderBuildChip();
}
// 🟫 덜 넓힌 밭으로 화면을 옮기고 그 자리에서 '밭 +2칸' 카드 (연달아 넓힘)
function growField() {
  const gp = fieldGap();
  if (!gp) return void renderDecor(true);
  hideFxCard();
  if (editing) setEditing(false);
  scene.focusPlot(gp.at);
  workCardId = 'shop:plots'; workCardUid = null;
  renderWorkCard(innerWidth / 2 + 90, innerHeight / 2);
}
function goTo(go, at) {
  if (go.to === 'stock') { if (panelOff()) openBarnPop(at.left + at.width / 2, at.top, 'barn'); return pulse($('stock').querySelector('.sell-all')); }
  if (go.to === 'dig') return void scene.focusDecor?.(state.decor.find((d) => d.id === 'dig-site')?.uid);
  if (go.to === 'camp') return void expUi.start();
  if (go.to === 'spirit') return void openSpirit();
  if (go.to === 'gate') return void scene.focusDecor?.(go.uid);
  if (go.to === 'grow') return growField();
  if (go.to === 'field') { lvGo('field'); return void holdField(); } // 🌾 새 밭 구획: 꾸미기를 열고 손에 듦 (값은 놓을 때)
  if (go.to === 'frontier') { scene.focusFrontier?.(go.id, true); return; }
  if (go.to === 'orders') boardClick(at.left + at.width / 2, at.top);
  else if (go.to === 'harvest') pulse($('harvest-all'));
  else if (go.to === 'seeds') { pulse($('seeds')); scene.pingPlots?.(go.plots || []); } // 빈 밭으로 화면을 옮기고 반짝
  else if (go.to === 'house') { workCardId = 'bld:house'; workCardUid = null; renderWorkCard(at.left + at.width / 2, at.top - 8); }
  else if (go.to === 'tools') {
    if (!editing) setEditing(true);
    closeDecorSearch(false);
    decorTab = 'tools';
    renderDecor(true);
    requestAnimationFrame(() => pulse($('decor-slots').querySelector('[data-brush="water"]')?.closest('.dcell')));
  } else if (go.to === 'decor') {
    if (!editing) setEditing(true);
    closeDecorSearch(false);
    decorTab = state.decorCatalog.find((d) => d.id === go.id)?.cat || 'fx'; // 그 장식이 있는 탭
    decorNew = false; // '안 가진 것만' 이 켜져 있으면 이미 가진 그 장식이 안 보이므로 (저장된 설정은 그대로)
    renderDecor(true);
    requestAnimationFrame(() => {
      const cell = $('decor-slots').querySelector(`[data-decor="${go.id}"]`)?.closest('.dcell');
      cell?.scrollIntoView({ block: 'nearest', inline: 'center' }); // 칸이 줄 끝에 걸쳐 있으면 가운데로 (부드럽게 하면 코인이 바뀔 때 다시 그리며 끊김)
      pulse(cell);
    });
  }
}

// 1초마다 다시 그리는 곳의 글자·툴팁은 바뀔 때만 씀: 같은 값이라도 다시 쓰면 브라우저 툴팁이 뜨기 전에 사라짐
const setText = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const setTitle = (el, v) => { if (el.title !== v) el.title = v; };
function renderEditButton() {
  const btn = $('edit-toggle'), badge = btn.querySelector('.eb-badge');
  const toPlace = Object.entries(state.inventory).reduce((n, [, v]) => n + (v > 0 ? v : 0), 0);
  // '!': 꾸미기를 마지막으로 연 뒤 새로 지을 수 있게 된 효과 건물이 있을 때만 (상점 빨간 점과 같은 기준)
  const buildable = state.buildingCatalog.filter((b) => !state.buildings[b.id] && !(state.inventory[b.id] > 0) && state.coins >= b.cost).map((b) => b.id);
  if (editing) localStorage.setItem('buildSeenAff', JSON.stringify(buildable));
  const seenB = seenSet('buildSeenAff'), canBuild = buildable.some((id) => !seenB.has(id));
  const fresh = newDecorIds().size; // 🆕 새로 열린 장식
  const text = toPlace ? String(toPlace) : canBuild || fresh ? '!' : '';
  badge.hidden = !text || editing;
  setText(badge, text);
  setTitle(badge, toPlace ? t('놓을 것 {n}개', { n: toPlace }) : canBuild ? t('지을 수 있는 효과 건물이 있어요') : t('새로 살 수 있게 된 장식이 있어요'));
  btn.classList.toggle('nudge', !!text && !editing);
  // 처음 한 번은 말풍선으로 알려 줌 (닫거나 꾸미기를 열면 다시 안 뜸)
  $('edit-callout').hidden = editing || localStorage.getItem('editSeen') === '1';
  // 놓지 않은 물건 알림: 닫으면 그 개수까지는 다시 안 뜸 (더 생기면 다시)
  const pc = $('place-callout'), seen = Number(sessionStorage.getItem('placeSeen') || 0);
  if (toPlace < seen) sessionStorage.setItem('placeSeen', String(toPlace));
  if (bigOpen()) $('edit-callout').hidden = true;
  pc.hidden = editing || !toPlace || toPlace <= seen || !$('edit-callout').hidden || bigOpen();
  if (!pc.hidden) pc.querySelector('.msg').innerHTML = t('📦 아직 놓지 않은 물건이 <b>{n}개</b> 있어요 — 눌러서 놓으러 가기', { n: toPlace });
  fitCallout();
}
// 왼쪽 아래 말풍선이 씨앗 줄 뒤로 숨지 않게: 그 사이 폭에 맞춰 좁히고, 너무 좁으면 씨앗 줄 위로 올림
function fitCallout() {
  if ($('edit-callout').hidden && $('place-callout').hidden) return;
  const bar = $('seedbar').getBoundingClientRect(), room = bar.left - 14 - 10, up = bar.width && room < 150, goal = $('goal').getBoundingClientRect();
  const top = goal.width && goal.left < 290 ? Math.min(bar.top, goal.top) : bar.top; // '다음 할 일' 줄이 왼쪽까지 뻗어 있으면 그 위로
  for (const id of ['edit-callout', 'place-callout']) {
    const el = $(id); if (el.hidden) continue;
    el.style.maxWidth = !up && bar.width && room < 260 ? `${Math.floor(room)}px` : '';
    el.style.bottom = up ? `${Math.round(innerHeight - top + 14)}px` : '';
  }
}
addEventListener('resize', fitCallout);
$('place-callout').addEventListener('click', (e) => {
  if (e.target.closest('.x')) { sessionStorage.setItem('placeSeen', String(toPlaceCount())); $('place-callout').hidden = true; return; }
  setEditing(true);
});
$('edit-callout').querySelector('.x').addEventListener('click', () => {
  localStorage.setItem('editSeen', '1');
  $('edit-callout').hidden = true;
});

let seenLevel = 0;
const sunflowerPct = (n) => { const c = state.sunflowerCurve; return c && n > 0 ? c.k * Math.log(1 + n / c.s) * 100 : 0; };
const pctText = (p) => (p >= 10 ? Math.round(p) : Math.round(p * 10) / 10);
// ---------- 햇빛·물 수집 배율: 상단 칸에 ×배율, 마우스를 올리거나 누르면 무엇이 얼마나 보태는지 ----------
// 서버 usageToResources 와 같은 식: (1 + 0.2 × 온실/저수지 Lv + 장식 보너스). 장식은 농장 레벨 한도(fxCaps)까지만
function bonusBreakdown(kind) {
  const s = state, up = (id) => s.upgrades.find((u) => u.id === id), placed = (id) => s.decor.filter((d) => d.id === id).length;
  const fx = (id, each) => { const n = placed(id), cap = s.fxCaps?.[id] ?? n; return { id, n, cap, used: Math.min(n, cap), each, next: s.fxCapNext?.[id] }; };
  const S = s.stream || { tiles: 0, pending: 0, each: 0.05 }, u = up('solar');
  const rows = kind === 'sun' ? [{ label: `${u?.emoji || ''} ${u?.name || ''} Lv.${u?.level || 0}`, pct: 20 * (u?.level || 0) }]
    : [{ label: `🌊 ${t('늘린 물길')} <b>${S.tiles + S.pending}</b>${t('칸')}`, pct: Math.round((S.tiles + S.pending) * S.each * 100) }];
  if (kind === 'sun') {
    // 해바라기: 한도 없이 모두 효과, 많을수록 하나의 몫이 줄어듦 (서버 sunflowerSun 과 같은 식)
    const n = state.sunflowerCount ?? placed('sunflower-bed'); // 🌻 햇살 들판 안의 해바라기는 두 개로 (서버 sunflowerCount)
    rows.push({ id: 'sunflower-bed', curve: true, n, label: `🌻 ${decorName('sunflower-bed')} <b>${n}</b>`, pct: sunflowerPct(n), next1: sunflowerPct(n + 1) - sunflowerPct(n), next10: sunflowerPct(n + 10) - sunflowerPct(n) });
  }
  const items = kind === 'sun' ? [fx('crystal-garden', 25)] : [fx('windmill', 15)];
  const EMO = { 'crystal-garden': '💎', windmill: '🌀' };
  for (const f of items) if (f.n || f.id !== 'crystal-garden') rows.push({ ...f, label: `${EMO[f.id]} ${decorName(f.id)} <b>${f.n}/${f.cap}</b>`, pct: f.used * f.each, merchant: f.id === 'crystal-garden' });
  const sum = () => 1 + rows.reduce((a, r) => a + r.pct, 0) / 100, base = sum(); // base: 놓은 것·올린 것만 (펫·날씨·카드처럼 저절로 오르내리는 건 빼고)
  // 펫 능력·개척지는 더하고, 풍요의 바람·유물·밤 부엉이는 다 더한 뒤 곱함 (서버가 수집할 때 쓰는 목록 그대로)
  for (const x of s.gainFx?.[kind] || []) {
    const z = x.zone && s.frontier?.find((f) => f.id === x.zone);
    rows.push({ label: z ? `${z.emoji} ${tr(z.name)}` : `${PET_GAIN[x.id] || '🐾'} ${petNameOf(x.id)}`, pct: x.add * 100 });
  }
  const muls = (s.gainFx?.all || []).map((x) => ({ label: { bounty: `🌾 ${t('풍요의 바람')}`, relic: `🏺 ${t('진열대 효과')}` }[x.id] || `🦉 ${petNameOf(x.id)}`, mul: x.mul }));
  return { rows, muls, base, mult: muls.reduce((a, m) => a * m.mul, sum()) };
}
const PET_GAIN = { otter: '🦦', tit: '🐤', turtle: '🐢' };
const petNameOf = (sp) => tr([...(state.decorCatalog || []), ...(state.treePets || [])].find((d) => d.pet?.split('-')[0] === sp && d.petName)?.petName || '');
const multText = (m) => `×${m >= 10 ? m.toFixed(1).replace(/\.0$/, '') : m.toFixed(2).replace(/\.?0+$/, '')}`;
let bonusPop = null, lastMult = null; // bonusPop: 'sun' | 'water' (누르면 고정 pinned)
function renderBonusPop() {
  const el = $('bonus-pop');
  if (!bonusPop || !state) return void (el.hidden = true);
  const { kind, pinned } = bonusPop;
  el.classList.toggle('lv-pop', kind === 'level');
  if (kind === 'level') return placeBonusPop(el, kind, levelPopHtml());
  if (kind === 'fert') return placeBonusPop(el, kind, `${fertPopHtml()}${pinned || document.body.classList.contains('hud-tiny') ? '' : `<div class="muted">${t('누르면 고정돼요')}</div>`}`);
  if (kind === 'coin') return placeBonusPop(el, kind, `${coinPopHtml()}${pinned || document.body.classList.contains('hud-tiny') ? '' : `<div class="muted">${t('누르면 고정돼요')}</div>`}`);
  const B = bonusBreakdown(kind);
  const rows = B.rows.map((r) => {
    let note = '';
    if (r.curve) note = t('1개 더 놓으면 +{a}%, 10개 더 놓으면 +{b}%', { a: pctText(r.next1), b: pctText(r.next10) });
    else if (r.id) {
      if (r.n < r.cap) note = t(r.merchant ? '떠돌이 상인에게서 {n}개 더 얻으면 +{p}%' : '{n}개 더 놓으면 +{p}%', { n: r.cap - r.n, p: (r.cap - r.n) * r.each });
      else if (r.n > r.cap) note = t('{n}개는 장식으로만', { n: r.n - r.cap });
      else note = t('Lv.{lv}에 한도 +1', { lv: r.next });
    }
    return `<li><span class="bl">${r.label}</span><span class="bp">+${pctText(r.pct)}%</span>${note ? `<small>${note}</small>` : ''}</li>`;
  }).join('') + B.muls.map((m) => `<li><span class="bl">${m.label}</span><span class="bp">${multText(m.mul)}</span></li>`).join('');
  placeBonusPop(el, kind, `<div class="bh">${kind === 'sun' ? t('☀️ 햇빛 수집') : t('💧 물 수집')} <b>${multText(B.mult)}</b></div>
    <ul><li><span class="bl">${t('기본')}</span><span class="bp">×1</span><small>${kind === 'sun' ? t('출력 토큰 25개당 1') : t('입력·캐시 읽기 토큰·도구 사용')}</small></li>${rows}</ul>
    ${flowHtml(kind)}
    ${pinned || document.body.classList.contains('hud-tiny') ? '' : `<div class="muted">${t('누르면 고정돼요')}</div>`}`);
}
// 최근 1시간(서버를 켠 지 얼마 안 됐으면 그만큼) 들어온 양·심느라 쓴 양 → 모자라는 중인지 한눈에
function flowHtml(kind) {
  const f = state.flow, F = f?.[kind];
  if (!F || !f.mins) return '';
  const head = f.mins >= 60 ? t('최근 1시간') : t('최근 {n}분 (서버를 켠 뒤)', { n: f.mins });
  const verdict = !F.in && !F.out ? `<div class="flow-v">${t('아직 오간 게 없어요')}</div>`
    : F.in >= F.out ? `<div class="flow-v ok">${t('들어오는 게 더 많아요 — 넉넉해요')}</div>`
    : `<div class="flow-v short">${t('쓰는 게 더 많아요 — {n} 모자라는 중', { n: fmt(F.out - F.in) })}</div>`;
  return `<div class="sub">${head}</div><ul>
    <li><span class="bl">${t('들어옴')}</span><span class="bp">+${fmt(F.in)}</span></li>
    <li><span class="bl">${t('심느라 씀')}</span><span class="bp out">−${fmt(F.out)}</span></li></ul>${verdict}`;
}
// 🎁 다음 레벨: 열리는 것 목록과 남은 코인 (눌러서 열고, 바깥을 누르거나 Esc 로 닫기)
// 열리는 것마다 그림(없으면 큰 이모지) · 이름 · 갈래 · 설명 한 줄 (예전 서버라 nextPreview 가 없으면 글 목록)
// got: 레벨이 막 올라 이미 받은 것 (선물은 '받았어요')
function levelCard(u, got = false) {
  const s = state;
  const card = (pic, name, tag, desc) => `<li class="lv-card"><span class="lv-pic">${pic}</span>
    <span class="lv-body"><span class="lv-name">${name}<em>${tag}</em></span><span class="lv-desc">${desc}</span></span></li>`;
  const img = (src, filter = '') => `<img src="${src}" alt=""${filter ? ` style="filter:${filter}"` : ''}>`;
  const emo = (e) => `<span class="lv-emo">${e}</span>`;
  // 자라는 시간: 15분 · 1시간 30분 · 1분 30초 (상점 툴팁의 15m 0s 보다 읽기 쉽게)
  const grow = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.round(sec % 60);
    return [h && t('{h}시간', { h }), m && t('{m}분', { m }), x && !h && t('{s}초', { s: x })].filter(Boolean).join(' '); };
  if (u.kind === 'crop') {
    const c = cropOf(u.id);
    return c && card(img(`/assets/sprites/crop-${c.id}-4.svg`), `${c.emoji} ${tr(c.name)}`, t('새 작물'), t('{time} 만에 다 자라요 · 판매 {n}🪙', { time: grow(c.grow), n: fmt(c.sell) }));
  }
  if (u.kind === 'decor') {
    const d = s.decorCatalog.find((x) => x.id === u.id);
    if (!d) return '';
    const perk = decorUse(d) || t('🔨 꾸미기에서 골라 놓아요');
    const th = decorThumb(d.id);
    const hl = lvHouseLock(u);
    return card(img(th.src, th.filter), tr(d.name), t('새 꾸미기'), `${perk} <b class="lv-cost">${fmt(d.cost)}🪙</b>${hl ? lvLockNote(hl) : ''}`);
  }
  if (u.kind === 'field') return card(emo('🌾'), t('밭 구획 +1'), t('밭'), t('🔨 꾸미기에서 새 밭 구획(16칸)을 사서 놓을 수 있어요'));
  if (u.kind === 'auto') return card(emo('🤖'), t('알아서 심기'), t('밭'), t('농기구로 켜 둔 밭엔, 주문에 모자란 작물부터 심고 없으면 가장 벌이가 좋은 작물을 심어요'));
  if (u.kind === 'merchant') return card(img('/assets/props/merchant-wagon.webp'), t('떠돌이 상인'), t('손님'), t('몇 시간마다 마차를 끌고 와서, 창고 작물을 받고 희귀한 꾸미기·반려동물을 내줘요'));
  if (u.kind === 'ghMore') return card(img('/assets/props/greenhouse.webp'), t('사계절 온실텃밭 +{n}채', { n: u.n }), t('밭'), t('🔨 꾸미기에서 밭 구획에 온실을 더 씌울 수 있어요 · 한 채마다 {c}🪙', { c: fmt(u.cost) }));
  if (u.kind === 'monorail') return card(img('/assets/props/rail-spring-car-a.webp'), t('모노레일'), t('새 꾸미기'), t('🔨 꾸미기에서 기둥 위 선로를 깔면 열차가 그 위를 달리며 농장을 구경시켜 줘요'));
  if (u.kind === 'frontier') return card(emo(u.emoji), t(u.name), t('개척지'), t('맵 끝의 🚧 팻말을 눌러 {cost}🪙로 공사를 시작하면 {h}시간 뒤 맵이 넓어져요', { cost: fmt(u.cost), h: u.hours }));
  if (u.kind === 'house') {
    const ds = (u.unlocks || []).map((id) => s.decorCatalog.find((x) => x.id === id)).filter(Boolean);
    const more = ds.map((d) => tr(d.name)).join(', ');
    // 특전이 있는 새 건물(⛲ 여신 조각상)은 무엇을 해 주는지 한 줄씩 — 이름만으론 지나치기 쉬움
    const perks = ds.filter((d) => d.perk).map((d) => `<br><b class="lv-perk">${d.id === 'goddess-statue' ? '⛲ ' : ''}${tr(d.name)}</b> — ${tr(d.perk)}`).join('');
    // 🏠 증축 자체의 혜택(💰 판매가 · 🛏️ 손님방 …)도 증축 창과 같은 줄로
    const tierPerks = ((s.houseTiers || []).find((h) => h.tier === u.tier)?.perks || []).map((x) => `<br>${t(x)}`).join('');
    return card(img(`/assets/buildings/house-farm-${u.tier}.webp`), t('농가 증축 {t}단계', { t: u.tier }), t('농가'),
      t('농가를 눌러 {cost}🪙에 증축하면 모습이 바뀌어요', { cost: fmt(u.cost) }) + (more ? ` · ${t('새로 지을 수 있어요: {names}', { names: more })}` : '') + perks + tierPerks);
  }
  if (u.kind === 'gift') return card(emo('🎁'), t('레벨업 선물'), t('선물'), t(got ? '{c}🪙 · 🧪{f} 받았어요' : '{c}🪙 · 🧪{f} — 레벨이 오르면 바로 받아요', { c: fmt(u.coins), f: u.fert }));
  return '';
}
// ✨ 굵직한 해금: 효과 건물·명소, 밭 구획, 농가 증축, 모노레일, 개척지 — 레벨업 창 위쪽에 크게, 무엇을 해 주는지와 바로 가는 단추
function isMajorUnlock(u) {
  if (u.kind === 'decor') { const c = state.decorCatalog.find((x) => x.id === u.id)?.cat; return c === 'fx' || c === 'landmark'; }
  return ['field', 'house', 'monorail', 'frontier', 'ghMore'].includes(u.kind);
}
// 🏠 농가 증축이 모자란 건물이면 '지으러 가기' 대신 농가 증축 창으로
const lvHouseLock = (u) => { const id = u.kind === 'decor' ? u.id : u.kind === 'ghMore' ? 'greenhouse' : null, d = id && state.decorCatalog.find((x) => x.id === id); return d && houseLocked(d) ? d.house : 0; };
const lvLockNote = (n) => `<br><b class="lv-lock">🔒 ${t('🏠 농가 {n}단계로 증축하면 지을 수 있어요', { n })}</b>`;
const lvGoKey = (u) => (lvHouseLock(u) ? 'house' : u.kind === 'decor' ? `decor:${u.id}` : u.kind === 'ghMore' ? 'decor:greenhouse' : u.kind === 'frontier' ? `frontier:${u.id}` : u.kind);
function majorCard(u) {
  const s = state, go = (label) => `<button class="pbtn go lv-go" data-cf="go:${lvGoKey(u)}" data-lvgo="${lvGoKey(u)}">${label}</button>`;
  const card = (pic, name, tag, desc, cost, btn) => `<li class="lv-major"><span class="lv-pic">${pic}</span>
    <span class="lv-body"><span class="lv-name">${name}<em>${tag}</em></span><span class="lv-desc">${desc}</span>
    <span class="lv-foot">${cost ? `<b class="lv-cost">${cost}</b>` : '<span></span>'}${btn}</span></span></li>`;
  const img = (src, filter = '') => `<img src="${src}" alt=""${filter ? ` style="filter:${filter}"` : ''}>`;
  if (u.kind === 'decor') {
    const d = s.decorCatalog.find((x) => x.id === u.id);
    if (!d) return '';
    const th = decorThumb(d.id);
    const story = d.id === 'dig-site' ? `<b>${t('마을 뒤편 땅속에서 옛 마을의 흔적이 나왔대요!')}</b><br>${s.expedition?.early && s.expedition.maps ? `<b>🗺️ ${t('모아 둔 보물지도 {n}장', { n: s.expedition.maps })}</b><br>` : ''}` : ''; // ⛏️ 이야기로 먼저
    const hl = lvHouseLock(u);
    return card(img(th.src, th.filter), tr(d.name), t(d.cat === 'landmark' ? '명소' : '효과 건물'), story + (decorUse(d) || t('🔨 꾸미기에서 골라 놓아요')) + (hl ? lvLockNote(hl) : ''), `${fmt(d.cost)}🪙`, go(hl ? `🏠 ${t('증축하러 가기')}` : `🔨 ${t('지으러 가기')}`));
  }
  if (u.kind === 'field') return card('<span class="lv-emo">🌾</span>', t('밭 구획 +1'), t('밭'), t('새 밭 구획(16칸)을 사서 원하는 곳에 놓아요 — 심을 칸이 늘어나요'), '', go(`🌾 ${t('밭 사러 가기')}`));
  if (u.kind === 'ghMore') return card(img('/assets/props/greenhouse.webp'), t('사계절 온실텃밭 +{n}채', { n: u.n }), t('효과 건물'), t('밭 구획 {n}곳에 더 씌울 수 있어요 — 온실 안은 늘 제철이에요', { n: u.n }) + (lvHouseLock(u) ? lvLockNote(lvHouseLock(u)) : ''), `${fmt(u.cost)}🪙`, go(lvHouseLock(u) ? `🏠 ${t('증축하러 가기')}` : `🏡 ${t('씌우러 가기')}`));
  if (u.kind === 'monorail') return card(img('/assets/props/rail-spring-car-a.webp'), t('모노레일'), t('명소'), t('열차를 들이고 기둥 위 선로를 깔면, 열차가 그 위를 달리며 농장을 구경시켜 줘요'), `${fmt(s.monorail?.train ?? 0)}🪙`, go(`🚝 ${t('선로 깔러 가기')}`));
  if (u.kind === 'frontier') return card(`<span class="lv-emo">${u.emoji}</span>`, t(u.name), t('개척지'), t('맵 끝 안개 너머 땅을 {h}시간 공사해서 넓혀요', { h: u.hours }), `${fmt(u.cost)}🪙`, go(`🚧 ${t('팻말 보러 가기')}`));
  if (u.kind === 'house') {
    const ds = (u.unlocks || []).map((id) => s.decorCatalog.find((x) => x.id === id)).filter(Boolean);
    return card(img(`/assets/buildings/house-farm-${u.tier}.webp`), t('농가 증축 {t}단계', { t: u.tier }), t('농가'),
      t('농가가 새 모습으로 바뀌어요') + (ds.length ? ` · ${t('새로 지을 수 있어요: {names}', { names: ds.map((d) => tr(d.name)).join(', ') })}` : '') + (u.perk ? ` · ${t(u.perk)}` : ''), `${fmt(u.cost)}🪙`, go(`🏠 ${t('증축하러 가기')}`));
  }
  return '';
}
// 레벨업 창 본문: 굵직한 해금(크게, 바로 가기) + 그 밖에 열린 것(작은 카드)
function levelUpBody(list, party = false, multi = false) {
  const major = list.filter((u) => isMajorUnlock(u) && !(party && u.kind === 'house')).map(majorCard).filter(Boolean).join('');
  const rest = list.filter((u) => !isMajorUnlock(u)).map((u) => levelCard(u, true)).filter(Boolean).join('');
  return (major ? `<div class="lv-h">✨ ${t(multi ? '그동안 열린 큰 해금' : '이번 레벨의 큰 해금')}</div><ul class="lv-list lv-majors">${major}</ul>` : '')
    + (rest ? `${major ? `<div class="lv-h">${t('그 밖에 열린 것')}</div>` : `<p>${t('새로 열린 것들이에요')}</p>`}<ul class="lv-list">${rest}</ul>` : '');
}
// 큰 해금의 '바로 가기': 사거나 짓는 곳으로 데려감
async function lvGo(key) {
  const [kind, id] = key.split(':');
  if (kind === 'decor') return goTo({ to: 'decor', id }, {});
  if (kind === 'house') { workCardId = 'bld:house'; workCardUid = null; return renderWorkCard(innerWidth / 2 - 170, innerHeight / 2); }
  if (kind === 'frontier') { scene.focusFrontier?.(id, { lift: true }); await new Promise((r) => setTimeout(r, 1300)); return frontierIntro(id); }
  if (!editing) setEditing(true);
  closeDecorSearch(false);
  decorNew = false;
  if (kind === 'monorail') {
    decorTab = RAIL_TAB.id; renderDecor(true);
    return requestAnimationFrame(() => pulse($('decor-slots').querySelector('.dcell')));
  }
  if (kind === 'field') {
    decorTab = 'fx'; renderDecor(true);
    requestAnimationFrame(() => { const cell = $('decor-slots').querySelector('[data-field]')?.closest('.dcell'); cell?.scrollIntoView({ block: 'nearest', inline: 'center' }); pulse(cell); });
  }
}
function levelPopHtml() {
  const s = state;
  const list = s.nextPreview ? s.nextPreview.map((u) => levelCard(u)).filter(Boolean).join('') : (s.nextUnlocks || []).map((m) => `<li><span class="bl">${tr(m)}</span></li>`).join('');
  const left = Math.max(0, (s.nextLevel || 0) - s.lifetime.coins);
  return `<div class="bh">${t('🎁 Lv.{n}에 열려요', { n: s.level + 1 })}</div>
    <ul class="${s.nextPreview ? 'lv-list' : ''}">${list}</ul>
    <div class="flow-v">${t('누적 수익 {n}🪙 더 모으면 돼요', { n: fmt(left) })}</div>`;
}
// 🧪 비료: 배율은 없고, 어디서 얼마나 들어오는지와 한 번 주면 얼마나 앞당기는지
function fertPopHtml() {
  const s = state, coops = s.decor.filter((d) => d.id === 'chicken-coop');
  const speed = coops.reduce((a, d) => a + workRate(s.decorUp?.[d.uid]), 0);
  const coopCost = s.decorCatalog.find((d) => d.id === 'chicken-coop')?.cost;
  const barn = s.upgrades.find((u) => u.id === 'barn'), hedgehog = s.decor.some((d) => d.id === 'hedgehog-burrow');
  const li = (l, r, note) => `<li><span class="bl">${l}</span><span class="bp">${r}</span>${note ? `<small>${note}</small>` : ''}</li>`;
  return `<div class="bh">${t('🧪 비료')}</div>
    <div class="sub">${t('모이는 곳')}</div>
    <ul>${li(t('Claude 캐시 생성 토큰'), t('8,000개당 1'))}
      ${coops.length ? li(`🐔 ${t('닭장 {n}곳', { n: coops.length })}`, t('시간당 {h}개', { h: perHour(s.coopEvery, speed) }), t('증축하면 더 빨리 낳아요'))
        : li(`🐔 ${t('닭장')}`, '—', t('🔨 꾸미기에서 닭장({c}🪙)을 놓으면 {m}분마다 1개', { c: fmt(coopCost || 0), m: s.coopEvery / 60 }))}
      ${li(t('주문 보상 · 업적 · 레벨 선물'), t('가끔'))}</ul>
    <div class="sub">${t('한 번 주면')}</div>
    <ul>${li(t('자라는 시간을 앞당겨요 (20분어치까지 · 또 주면 {m}배씩 더 들어요)', { m: s.fertRepeat || 3 }), `${Math.round((s.fertPower || 0.5) * 100)}%`, s.buildings?.barn ? t('창고 Lv.{n} · 창고를 올리면 더 많이', { n: barn?.level || 0 }) : t('창고를 지으면 더 많이'))}
      ${hedgehog ? li(`🦔 ${t('고슴도치 집 둘레 밭')}`, `+${Math.round((s.hedgehogFert || 0.1) * 100)}%`, t('고슴도치 하트 5개부터')) : ''}</ul>`;
}
// 🪙 코인 수입: 최근 1시간(켠 지 얼마 안 됐으면 그만큼) 레벨에 쌓인 코인을 시간당으로 · 어디서 벌었는지 갈래별로 (켠 지 5분은 지나야 셈 — 처음엔 들쭉날쭉)
const COIN_RATE_MIN = 5;
const COIN_SRC = [['farm', '🌾', '농사'], ['ranch', '🐄', '목장'], ['workshop', '🏭', '공방'], ['order', '📋', '주문 웃돈'], ['work', '💻', 'Claude 작업 보상'], ['etc', '🍀', '그 밖에']];
const coinRates = () => {
  const f = state?.coinFlow;
  if (!f || f.mins < COIN_RATE_MIN || !f.by) return null;
  const by = Object.fromEntries(Object.entries(f.by).map(([k, v]) => [k, (v / f.mins) * 60]));
  return { by, total: Object.values(by).reduce((x, y) => x + y, 0) };
};
function coinPopHtml() {
  const f = state.coinFlow, R = coinRates();
  const head = !f ? '' : f.mins >= 59 ? t('최근 1시간 기준') : t('최근 {n}분 기준 (서버를 켠 뒤)', { n: Math.max(1, Math.floor(f.mins)) });
  if (!R) return `<div class="bh">${t('🪙 시간당 코인')}</div>${head ? `<div class="sub">${head}</div>` : ''}<div class="flow-v">${t('조금 더 지켜봐야 알 수 있어요')}</div>`;
  const rows = COIN_SRC.filter(([k]) => R.by[k] > 0).sort((a, b) => R.by[b[0]] - R.by[a[0]]).map(([k, icon, name]) => {
    const pct = Math.round((R.by[k] / R.total) * 100);
    return `<li><span class="bl">${icon} ${t(name)}</span><span class="bp">+${fmt(R.by[k])}</span><small>${pct}%${k === 'etc' ? ` · ${t('낚시·강아지·황금알·별똥별·선물')}` : ''}</small></li>`;
  }).join('');
  return `<div class="bh">${t('🪙 시간당 코인')} <b>+${fmt(R.total)}</b></div>${head ? `<div class="sub">${head}</div>` : ''}
    ${rows ? `<ul>${rows}</ul>` : `<div class="flow-v short">${t('요즘은 번 코인이 없어요')}</div>`}
    <div class="muted">${t('레벨에 쌓이는 코인이에요 (창고에 쌓아 둔 작물도 거둘 때 셈)')}</div>`;
}
function placeBonusPop(el, kind, html) {
  setHtmlKeepScroll(el, iconize(html), { reset: el.hidden }); // 고정해 둔 🎁 다음 레벨 목록이 상태가 올 때마다 맨 위로 튀지 않게 (새로 열 때만 맨 위)
  el.hidden = false;
  const r = document.querySelector(`[data-bonus="${kind}"]`).getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left))}px`;
  el.style.top = `${r.bottom + 8}px`;
}
for (const chip of document.querySelectorAll('[data-bonus]')) {
  const kind = chip.dataset.bonus;
  chip.addEventListener('mouseenter', () => { if (!bonusPop?.pinned) { bonusPop = { kind }; renderBonusPop(); } });
  chip.addEventListener('mouseleave', () => { if (!bonusPop?.pinned) { bonusPop = null; renderBonusPop(); } });
  chip.addEventListener('click', () => { bonusPop = bonusPop?.pinned && bonusPop.kind === kind ? null : { kind, pinned: true }; renderBonusPop(); });
}
addEventListener('pointerdown', (e) => { if (bonusPop?.pinned && !e.target.closest('#bonus-pop, [data-bonus]')) { bonusPop = null; renderBonusPop(); } }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && bonusPop) { bonusPop = null; renderBonusPop(); } });
// 상단 칸 ×배율. 장식을 놓거나 치우거나 온실·저수지를 올려 배율이 바뀌면 알림 + 칸이 톡
function renderMult() {
  const B = { sun: bonusBreakdown('sun'), water: bonusBreakdown('water') }, now = { sun: B.sun.mult, water: B.water.mult };
  for (const k of ['sun', 'water']) {
    // 최근 기록에서 쓰는 게 들어오는 것보다 5% 넘게 많으면 ▼ (켠 지 5분은 지나야 — 처음엔 들쭉날쭉)
    const F = state.flow?.[k], short = !!F && state.flow.mins >= 5 && F.out > F.in * 1.05;
    const mEl = $(`${k}-mult`);
    setText(mEl, `${multText(now[k])}${short ? ' ▼' : ''}`);
    mEl.classList.toggle('short', short);
    setTitle(mEl.closest('.res'), short ? t('최근 {n}분 동안 쓰는 게 들어오는 것보다 많아요 · 눌러서 자세히', { n: state.flow.mins }) : t('눌러서 수집 내역 보기'));
    if (lastMult && Math.abs(B[k].base - lastMult[k].base) > 1e-9) {
      toast(t(k === 'sun' ? '☀️ 햇빛 수집 {a} → {b}' : '💧 물 수집 {a} → {b}', { a: multText(lastMult[k].mult), b: multText(now[k]) }));
      const chip = document.querySelector(`[data-bonus="${k}"]`);
      chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
    }
  }
  lastMult = B;
  if (bonusPop) renderBonusPop();
}
// 🎁 선물이 날아와 꽂히는 동안엔 상단 코인·비료를 꽂힌 만큼씩만 올려 보여 줌 (null 이면 상태 그대로)
let hudShow = null;
const LV_SEEN = 'ai-farm-level-seen'; // 레벨업 창을 마지막으로 보여 준 레벨 (화면을 닫아 둔 사이 오른 레벨도 다음에 열 때 보여 주려고)
function renderHud() {
  const s = state;
  if (!seenLevel) { // 화면을 처음 그림: 닫아 둔 사이 레벨이 올랐으면 그 사이 열린 것을 모아서 (처음 연 화면이면 지금 레벨부터 셈)
    const was = +localStorage.getItem(LV_SEEN) || 0;
    if (!was) localStorage.setItem(LV_SEEN, s.level);
    else if (s.level > was) { levelUpShow = s.level; levelUpFrom = was + 1; }
  } else if (s.level > seenLevel) {
    if (s.levelOpened) { levelUpShow = s.level; levelUpFrom = Math.min(levelUpFrom || seenLevel + 1, seenLevel + 1); } // 🎉 방금 열린 것 카드 창 (다른 창이 떠 있으면 닫힌 뒤에)
    else toast(t('🎉 농장 레벨 {n} 달성! 선물이 도착했어요 🎁', { n: s.level })); // 예전 서버
  }
  seenLevel = s.level;
  maybeMasteryUp();
  const gp = fieldGap(), gu = gp && state.upgrades.find((u) => u.id === 'plots');
  scene.growSpot = gu?.cost != null && state.coins >= gu.cost ? { at: gp.at, text: `${t('밭 +2칸')} · ${fmt(gu.cost)}🪙` } : null; // 🟫 넓힐 수 있는 칸에 표시
  { const n = state.stars?.skyEarned; if (n != null) { if (skyEarned != null && n > skyEarned && !skyBoard.on) toast(t('🔭 Claude 가 2시간 일해서 별지도가 한 장 왔어요'), 4200); skyEarned = n; } }
  scene.skyHint = !localStorage.getItem(SKY_SEEN) && !state.stars?.solved ? t('밤하늘에 뭔가 보여요 — 눌러 보세요') : state.unicorn?.open && !state.unicorn.met ? t('처음 보는 별들이 떴어요 — 눌러 보세요') : '';
  { const f = state.fishing; if (f?.on) { if (baitHad != null && baitHad < f.round && f.bait >= f.round && !fishBoard.on) toast(t('🎣 Claude 가 일하는 동안 미끼가 {n}개 모였어요', { n: f.bait }), 4200); baitHad = f.bait; } }
  scene.fishHint = state.fishing?.on && state.fishing.bait && !localStorage.getItem('farm-fish-taught') ? t('물속에 뭔가 어른거려요 — 눌러 보세요') : '';
  const S0 = state.dig?.site; scene.digHint = S0 ? (S0.first && !Object.keys(S0.dug).length ? t('반짝! 뭔가 묻혀 있어요 — 눌러 보세요') : '') : state.dig?.shards?.length && !localStorage.getItem(DIG_SHARD_SEEN) ? t('반짝! 뭔가 묻혀 있어요 — 눌러 보세요') : state.dig?.shards?.length >= 3 ? t('조각이 가득 찼어요 — 주우면 다시 파요') : '';
  syncSpreadUndo();
  $('coins').textContent = fmt(hudShow?.coins ?? s.coins);
  { const r = coinRates()?.total; setText($('coin-rate'), r > 0 ? `+${fmt(r)}/h` : ''); } // 🪙 시간당 번 코인 (아주 작게, 눌러서 자세히)
  $('coins').title = `${Math.floor(s.coins).toLocaleString()}🪙`; // 줄여 쓴 값 대신 정확한 수
  $('sun').textContent = fmt(s.res.sun);
  $('water').textContent = fmt(s.res.water);
  $('fert').textContent = fmt(hudShow?.fert ?? s.res.fert);
  renderMult();
  $('level').textContent = `Lv.${s.level}`;
  if (s.nextLevel) {
    // 이번 레벨 시작점부터 다음 레벨까지 얼마나 왔는지
    const from = s.levelFrom || 0;
    $('level-bar').style.width = `${Math.max(0, Math.min(100, ((s.lifetime.coins - from) / (s.nextLevel - from)) * 100))}%`;
    $('level-text').textContent = `${fmt(s.lifetime.coins)}/${fmt(s.nextLevel)}`;
    // 다음 레벨에 열리는 것 미리보기: 작은 🎁 표를 누르면 목록 창 (bonus-pop 과 같은 창)
    const nx = $('level-next');
    nx.hidden = !s.nextUnlocks?.length;
    setText(nx, `🎁 Lv.${s.level + 1}`);
  } else {
    $('level-next').hidden = true;
    if (bonusPop?.kind === 'level') { bonusPop = null; renderBonusPop(); }
    $('level-bar').style.width = '100%';
    $('level-text').textContent = 'MAX';
  }
  $('claude-status').className = `status ${s.boosted ? 'active' : 'idle'}`;
  setStatus(s.boosted && s.lastAi === 'codex' ? t('Codex 작업 중 · 성장 x{x}', { x: s.speed.toFixed(2) })
    : t(s.boosted ? 'Claude 작업 중 · 성장 x{x}' : 'Claude 대기 · 성장 x{x}', { x: s.speed.toFixed(2) }));
  const nRipe = ripe(s);
  $('harvest-all').disabled = !nRipe;
  $('harvest-n').hidden = !nRipe;
  setText($('harvest-n'), nRipe > 999 ? '999+' : String(nRipe));
  updateTitle();
  const L = s.lifetime;
  // 🏡 농장 연 날 · 오늘이 며칠째 (달력 날짜로 셈 — 연 날이 1일째)
  const st = s.startedAt && new Date(s.startedAt), day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const nth = st && Math.round((day0(new Date()) - day0(st)) / 86_400_000) + 1;
  paint($('stats'), `${st ? `
    <div title="${st.toLocaleDateString()}">${t('농장 연 날')} <b>${st.getFullYear()}.${st.getMonth() + 1}.${st.getDate()} · ${t('{n}일째', { n: nth })}</b></div>` : ''}
    <div>${t('Claude 응답')} <b>${fmt(L.messages - (L.codexMessages || 0))}</b></div>
    <div>${t('누적 토큰')} <b>${fmt(L.tokens - (L.codexTokens || 0))}</b></div>${L.codexMessages ? `
    <div>${t('Codex 응답')} <b>${fmt(L.codexMessages)}</b></div>
    <div>${t('Codex 토큰')} <b>${fmt(L.codexTokens)}</b></div>` : ''}
    <div>${t('수확 횟수')} <b>${fmt(L.harvests)}</b></div>
    <div>${t('누적 수익')} <b>${fmt(L.coins)}</b></div>`);
}

// 그 밭에 심는 값: 하트 5개 햄스터 집 둘레 밭이면 할인 (서버 plantCost 와 같은 올림)
const saveAt = (n) => n != null && !!state?.seedSave?.plots.includes(n);
// 씨앗값: 🧬 종자 연구소 씨앗 절약(모든 밭) × 🐹 햄스터 둘레 할인, 원래 값의 하한(floor) 아래로는 안 감 — 서버 plantCost 와 같은 계산
const costAt = (c, n) => {
  const L = state?.seedLab, m = Math.max(L?.floor ?? 0, (saveAt(n) ? 1 - (state.seedSave.warm?.includes(n) ? state.seedSave.warmRate : state.seedSave.rate) : 1) * (L?.mult ?? 1));
  return m >= 1 ? c.cost : Object.fromEntries(Object.entries(c.cost).map(([k, v]) => [k, Math.max(1, Math.ceil(v * m))]));
};
let seedsKey = '';
// 씨앗 칸은 마우스를 올린 밭(또는 메뉴를 연 밭)이 햄스터 둘레면 할인 값을 보여 줌
const seedFocus = () => (plotMenu ? plotMenu.n : hoverPlot);
// ⭐ 작물 숙련: 씨앗 칸의 별·다음 별까지 막대, 툴팁 한 줄
const masteryPct = (c) => { const m = c.mastery; return !m || m.next == null ? 100 : Math.min(100, ((m.n - m.from) / (m.next - m.from)) * 100); };
const masteryLine = (m) => m.next == null
  ? t('⭐ 숙련 {s}등급 (최고) · 수확 ×3', { s: m.star })
  : m.star
    ? t('⭐ 숙련 {s}등급 · 수확 +{p}% · 다음 등급까지 {n}번', { s: m.star, p: Math.round(m.bonus * 100), n: fmt(m.next - m.n) })
    : t('⭐ 숙련: {n}번 더 거두면 1등급 (수확 +{p}%)', { n: fmt(m.next - m.n), p: Math.round(m.nextBonus * 100) });
// 별 다섯 칸 줄(딴 별은 금색, 남은 별은 흐리게) + 다음 별까지 막대
const masteryStars = (m) => `<span class="mastery-stars">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= m.star ? 'on' : ''}">★</i>`).join('')}</span>`;
const masteryTag = (m, c) => `<span class="mastery-bar${m.next == null ? ' max' : ''}"><i style="width:${masteryPct(c).toFixed(1)}%"></i></span>`;
// 🌟 황금열매 카드의 명인 작물 칸: 어느 작물이 명인인지 · 지금 덤과 하나 더 늘면 · 지금 한 번에 받는 양
const goldMastersHtml = (c) => {
  const list = (state.crops || []).filter((x) => !x.golden), n = list.filter((x) => x.mastery?.master).length, per = c.perMaster ?? 0.25;
  const p = (k) => Math.round(Math.max(0, k - 1) * per * 100);
  return `<div class="mp-masters"><div class="mp-mh">👑 ${t('명인 작물 {n}/{all}종', { n, all: list.length })}</div>
    <div class="mp-crops">${list.map((x) => `<img class="${x.mastery?.master ? 'on' : ''}" src="/assets/sprites/crop-${x.id}-4.svg" alt="" title="${esc(tr(x.name))}">`).join('')}</div>
    <div class="mp-now">${t('한 번에 받는 양 +{p}%', { p: p(n) })}${n < list.length ? ` → ${t('하나 더 늘면 +{q}%', { q: p(n + 1) })}` : ` · ${t('모두 모았어요')}`}</div>
    <div class="sub">${t('명인 작물이 하나 늘 때마다 +{p}% (모두 모으면 +{max}%) · 아래 황금열매 숙련 덤과 곱해져요', { p: Math.round(per * 100), max: p(list.length) })}</div>
    <div class="mp-gives">${t('지금 한 번에: ☀️{s} · 💧{w} · 🧪{f} 중 하나', { s: fmt(c.gives.sun), w: fmt(c.gives.water), f: fmt(c.gives.fert) })}</div></div>`;
};
// ⭐ 별 줄에 마우스를 올리면: 이 작물 숙련 등급 · 다음 등급까지 · 다섯 등급 표
let masteryPopCrop = null;
function renderMasteryPop() {
  const el = $('mastery-pop'), c = masteryPopCrop && state?.crops?.find((x) => x.id === masteryPopCrop), m = c?.mastery;
  const slot = c && document.querySelector(`#seeds .slot[data-crop="${c.id}"]`);
  if (!m || !slot) { el.hidden = true; return; }
  const pct = (b) => (b >= 1 ? `×${Math.round((1 + b) * 10) / 10}` : `+${Math.round(b * 100)}%`), L = state.seedLab; // ⭐4 ×2.4 · ⭐5 ×3
  const rows = (state.masteryTable || []).map((r, k) => `<li class="${k + 1 <= m.star ? 'on' : ''}${k + 1 === m.star ? ' now' : ''}"><span>${'★'.repeat(k + 1)}</span><span>${t('{n}번', { n: fmt(r.n) })}</span><b>${t('수확 {p}', { p: pct(r.bonus) })}</b></li>`).join('');
  const html = `<div class="bh">${c.emoji} ${t('{name} 숙련', { name: tr(c.name) })} <b>${m.star ? t('{s}등급', { s: m.star }) : t('아직 0등급')}</b></div>
    ${m.master ? `<div class="mp-title">👑 ${t('{name} 명인', { name: tr(c.name) })}</div>` : ''}
    ${c.golden ? goldMastersHtml(c) : `<div class="sub">${t('같은 작물을 거둘수록 등급이 올라 그 작물 수확이 늘어요 (일꾼·기계가 거둔 것도 셈)')}</div>`}
    <div class="mp-now">${m.star ? t('지금 이 작물 수확 {p}', { p: pct(m.bonus) }) : t('아직 덤 없음')} · ${m.next == null ? t('최고 등급이에요') : t('다음 등급까지 {n}번', { n: fmt(m.next - m.n) })}</div>
    <span class="mastery-bar mp-bar${m.next == null ? ' max' : ''}"><i style="width:${masteryPct(c).toFixed(1)}%"></i></span>
    <ul class="mp-table">${rows}</ul>
    ${c.golden ? '' : `<div class="mp-reward${m.master ? ' on' : ''}">${t('5등급 보상: 👑 명인 칭호 · 🎁 명인 전용 꾸미기 · 🌟 황금열매 씨앗')}</div>`}
    ${m.master && m.decor ? `<div class="mp-now">${m.decor.on ? t('👑 {item} 놓아 둠 · 수확 +{p}% 더', { item: tr(m.decor.name), p: Math.round(m.decor.bonus * 100) }) : t('👑 {item|을} 농장에 놓으면 수확 +{p}% 더', { item: tr(m.decor.name), p: Math.round(m.decor.bonus * 100) })}</div>` : ''}
    <div class="sub">${c.golden ? t('등급만큼 한 번에 들어오는 ☀️·💧·🧪 이 늘어요 (농장 레벨엔 안 쌓여요)') : t('늘어난 수확도 농장 레벨에 쌓여요')}${!c.golden && L?.yield > 0 ? ` · ${t('🧬 품종 개량 +{p}%와 곱해져요', { p: Math.round(L.yield * 100) })}` : ''}</div>`;
  if (el.hidden || el.dataset.key !== html) { el.innerHTML = iconize(html); el.dataset.key = html; } // keep-scroll-ok: 스크롤 없는 작은 카드
  el.hidden = false;
  const r = slot.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left + r.width / 2 - el.offsetWidth / 2))}px`;
  el.style.top = `${Math.max(8, r.top - el.offsetHeight - 8)}px`;
}
$('seeds').addEventListener('mouseover', (e) => {
  const id = e.target.closest('.mastery-stars, .mastery-bar')?.closest('.slot')?.dataset.crop || null;
  if (id !== masteryPopCrop) { masteryPopCrop = id; renderMasteryPop(); }
});
$('seeds').addEventListener('mouseleave', () => { masteryPopCrop = null; renderMasteryPop(); });
// 별이 오르면: 그 씨앗 칸이 반짝이고 알림·소리 (처음 받은 상태는 기준으로만)
let seenStars = null;
function maybeMasteryUp() {
  const now = Object.fromEntries((state.crops || []).filter((c) => c.mastery).map((c) => [c.id, c.mastery.star]));
  const ups = seenStars ? state.crops.filter((c) => c.mastery && now[c.id] > (seenStars[c.id] ?? now[c.id])) : [];
  seenStars = now;
  for (const c of ups) {
    const m = c.mastery;
    toast(m.master
      ? t('👑 {emoji} {name} 명인! 수확 ×3 · 🎁 명인 전용 꾸미기가 보관함에 · 🌟 황금열매를 심을 수 있어요', { emoji: c.emoji, name: tr(c.name) })
      : t('⭐ {emoji} {name} 숙련 {s}등급! 이제 수확 +{p}%', { emoji: c.emoji, name: tr(c.name), s: m.star, p: Math.round(m.bonus * 100) }), 4500);
    sfx.tada?.();
    seedsKey = null; renderSeeds();
    const el = document.querySelector(`#seeds .slot[data-crop="${c.id}"]`);
    if (el) { el.classList.remove('star-up'); void el.offsetWidth; el.classList.add('star-up'); }
  }
}
// 씨앗 줄: 열린 작물 + 바로 다음에 열릴 작물 하나(???) — 그 뒤 작물은 숨김. 🌟 황금열매는 맨 끝, 숫자키 0 고정
function seedBar() {
  const crops = state.crops.filter((c) => !c.golden), next = crops.find((c) => c.level > state.level);
  return [...crops.filter((c) => c.level <= state.level || c === next), ...state.crops.filter((c) => c.golden)];
}
const seedKey = (c) => (c.golden ? 0 : seedBar().filter((x) => !x.golden).indexOf(c) + 1);
function renderSeeds() {
  if (!state) return;
  const s = state, fp = seedFocus(), save = saveAt(fp);
  const key = JSON.stringify([plantMode, s.level, save, !!s.seedSave, s.seedLab?.mult, s.crops.map((c) => { const k = costAt(c, fp); return [c.id, JSON.stringify(k), s.res.water >= k.water, s.res.sun >= k.sun, c.season, c.mastery?.star, Math.floor(masteryPct(c) / 5), c.value, Math.round((c.market ?? 1) * 20)]; })]);
  if (masteryPopCrop) renderMasteryPop(); // 열린 숙련 카드만 새 숫자로 (내용이 같으면 안 그림)
  if (key === seedsKey) return; // 매초 다시 그리지 않도록
  seedsKey = key;
  paint($('seeds'), iconize(seedBar()
    .map((c) => {
      const locked = c.level > s.level;
      const k = costAt(c, fp), noW = s.res.water < k.water, noS = s.res.sun < k.sun, poor = noW || noS;
      // 모자란 자원만 빨갛게, 툴팁에 무엇이 모자란지 (숫자는 매초 바뀌므로 적지 않음 — 다시 그리면 툴팁이 사라짐)
      const lack = !locked && poor ? ` · ${[noS && t('☀️ 햇빛이 모자라요'), noW && t('💧 물이 모자라요')].filter(Boolean).join(' · ')}` : '';
      // 제철: 이 계절에 팔면 값이 올라요 (판매값은 이미 올린 값)
      const ripe = c.season ? ` · ${t('🌟 제철 — 판매 {x}배', { x: s.seasonMult })}` : '';
      const hk = s.seedSave && costAt(c, s.seedSave.plots[0]);
      const ham = hk ? ` · ${t('🐹 햄스터 집 둘레 밭은 💧{w} ☀️{s}', { w: hk.water, s: hk.sun })}` : '';
      const m = c.mastery, mt = '';
      // 🌟 황금열매: 코인 대신 ☀️·💧·🧪 중 하나 (gives: 자원마다 양)
      const what = c.golden ? t('{name} · {time} · 거두면 ☀️{s} · 💧{w} · 🧪{f} 중 하나', { name: tr(c.name), time: fmtTime(c.grow), s: fmt(c.gives.sun), w: fmt(c.gives.water), f: fmt(c.gives.fert) })
        : t('{name} · {time} · 판매 {n}코인', { name: c.name, time: fmtTime(c.grow), n: c.sell });
      return `<button class="slot ${c.id === plantMode ? 'selected' : ''} ${locked ? 'locked' : ''} ${poor ? 'poor' : ''} ${c.season ? 'in-season' : ''} ${c.golden ? 'golden' : ''} ${m?.master ? 'master' : ''}"
        data-crop="${c.id}" data-lock="Lv.${c.level}" title="${what}${c.golden ? ` · ${t('명인 작물 {n}종 — 하나 늘 때마다 더 넉넉해져요 (별에 마우스를 올리면 자세히)', { n: c.masters })}` : ''}${c.golden ? ` · ${t('씨앗값은 그때 더 넉넉한 자원(💧 또는 ☀️)으로 받아요')} · ${t('🧪 비료가 안 들어요')}` : ''}${ripe}${ham}${mt}${lack}">
        <span class="key">${seedKey(c)}</span>${c.season && !locked ? `<span class="season-tag">${t('제철')}</span>` : c.market < 1 && !locked ? `<span class="season-tag glut">📉${Math.round(c.market * 100)}%</span>` : ''}
        <img src="/assets/sprites/crop-${c.id}-4.svg" alt="${c.name}" />${m && !locked ? masteryStars(m) : ''}
        <span>${locked ? '???' : c.name}</span>${m?.master && !c.season && !c.golden ? '<span class="master-tag">👑</span>' : ''}${c.golden && c.masters ? `<span class="gold-masters">👑${c.masters}</span>` : ''}
        <span class="cost${save ? ' save' : ''}">${locked ? '&nbsp;' : [k.water != null && `<span class="${noW ? 'no' : ''}">💧${k.water}</span>`, k.sun != null && `<span class="${noS ? 'no' : ''}">☀️${k.sun}</span>`].filter(Boolean).join(' ')}</span>${save && !locked ? `<span class="save-tag">🐹 -${Math.round(s.seedSave.rate * 100)}%</span>` : ''}${m && !locked ? masteryTag(m, c) : ''}
      </button>`;
    })
    .join('')));
  fitSlotText($('seeds'));
}

const bldOf = (id) => state.buildingCatalog.find((b) => b.id === id);
const seenSet = (k) => new Set(JSON.parse(localStorage.getItem(k) || '[]'));
const OFF_SHOP = new Set(['field', 'solar', 'barn', 'hall', 'plots', 'seedSave', 'seedYield', 'seedLab']); // 농가 설비 카드에 안 나오는 것 (꾸미기·맵에서 삼)

// 받침에 맞는 조사: jo('딸기', '은', '는') → '딸기는'
// ---------- 밭 메뉴 (우클릭): 다음 작물 예약 · 갈아엎기 ----------
let plotMenu = null; // { n, x, y }
// 밭 메뉴에서 씨앗을 누르면 바꿀 곳: 'plot' 이 칸 · 'field' 이 밭(4×4) · 'all' 모든 밭 (마지막 선택 기억, 처음엔 이 밭)
let pmScope = localStorage.getItem('pmScope') || 'field';
const pmScopeNow = () => (pmScope === 'all' && state.plots.length <= 16 ? 'field' : pmScope);
function openPlotMenu(n, x, y) {
  plotMenu = { n, x, y };
  renderPlotMenu();
  renderSeeds();
}
function closePlotMenu() {
  const was = plotMenu;
  plotMenu = null;
  $('plot-menu').hidden = true;
  if (was && state) renderSeeds();
}
// 칸은 🔖 고정 작물(예약) 과 🤖 알아서 둘 중 하나. 예약하면 그 칸들의 알아서 심기가 꺼짐 → 그런 칸이 몇 개인지 (버튼·알림에 적음)
function autoIn(plots) {
  return state.level >= state.autoPickLevel ? plots.filter((k) => state.plots[k]?.auto).length : 0;
}
// 빈 칸에 다음에 심을 작물: 🔖 키울 작물 → (🤖 알아서면 지금 고를 작물) → 기억한 작물 (맵의 팻말·툴팁과 같은 순서)
const plannedCrop = (p) => p.pin || (p.auto && state.level >= state.autoPickLevel ? state.smartPick : p.last) || p.last || state.crops[0].id;
function renderPlotMenu() {
  const el = $('plot-menu');
  if (!plotMenu || !state) return closePlotMenu();
  const { n, x, y } = plotMenu, p = state.plots[n];
  if (!p) return closePlotMenu();
  const unlocked = state.level >= state.autoPickLevel, auto = unlocked && !!p.auto, nid = nextCropOf(p, auto);
  const cur = p.crop && cropOf(p.crop), next = nid && cropOf(nid);
  // 이 칸이 앞으로 키우는 작물 (씨앗 줄의 강조 = 고른 것이 아니라 실제 상태). 🤖 알아서 칸은 고정한 작물이 없으면 강조 없음
  const grows = p.pin || (auto ? null : p.last || p.crop), gc = grows && cropOf(grows);
  // 빈 칸 '지금 심기'는 그 칸의 다음 작물(팻말), 갈아엎기는 정해 둔 작물로
  const now = cropOf(cur ? grows : plannedCrop(p)), sc = now ? costAt(now, n) : {};
  const afford = now && Object.entries(sc).every(([k, v]) => state.res[k] >= v);
  const cost = now ? `💧${sc.water} ☀️${sc.sun}${saveAt(n) ? ' 🐹' : ''}` : '';
  const field = Math.floor(n / 16), fieldPlots = state.plots.map((_, k) => k).filter((k) => Math.floor(k / 16) === field);
  const fieldOn = fieldPlots.every((k) => state.plots[k].auto), allOn = state.plots.every((q) => q.auto);
  const pick = cropOf(state.smartPick);
  const fieldPinned = fieldPlots.some((k) => state.plots[k].pin), many = state.plots.length > 16;
  // 🔖 키울 작물 바꾸기: 바꿀 곳(이 칸·이 밭·모든 밭)을 먼저 고르고, 씨앗을 누르는 순간 그곳에 적용 (메뉴는 열어 둠 → 강조·'다음'이 바로 바뀜)
  const scope = pmScopeNow(), scopePlots = scope === 'plot' ? [n] : scope === 'field' ? fieldPlots : state.plots.map((_, k) => k);
  const seeds = state.crops.filter((c) => c.level <= state.level)
    .map((c) => `<button class="seed${c.id === grows ? ' on' : ''}" data-seed="${c.id}" title="${c.name}">${c.emoji}</button>`).join('');
  const scopes = [['plot', t('이 칸')], ['field', `${t('이 밭')} <small>4×4</small>`], ...(many ? [['all', `${t('모든 밭')} <small>${t('{n}칸', { n: state.plots.length })}</small>`]] : [])];
  let head, rows = `<div class="pm-apply-h">🔖 ${t('키울 작물 바꾸기')}</div>
    <div class="pm-scope"><span class="muted">${t('바꿀 곳')}</span>${scopes.map(([k, label]) => `<button data-scope="${k}" class="${k === scope ? 'on' : ''}">${label}</button>`).join('')}</div>
    <div class="pm-seeds">${seeds}</div>
    <div class="pm-note muted">${t('씨앗을 누르면 바로 바뀌어요 · 자라던 작물은 거둔 뒤부터')}${autoIn(scopePlots) ? ` · ${t('🤖 알아서 심던 칸은 고른 작물로 고정돼요')}` : ''}</div><div class="pm-sep"></div>`;
  if (!cur) {
    head = `${t('빈 밭')}${next ? ` <span class="muted">· ${t('다음 {emoji} {name}', { emoji: next.emoji, name: next.name })}</span>` : ''}`;
    if (now && !p.hold) rows += `<button data-m="plant" data-crop="${now.id}" ${afford ? '' : 'disabled'}>🌱 ${t('지금 {emoji} {name} 심기', { emoji: now.emoji, name: now.name })} <span class="muted">${cost}</span></button>`;
    if (auto && next) rows += `<button data-m="unreserve">↩️ ${t('이 칸 키울 작물 풀기')} <span class="muted">${t('(🤖 알아서)')}</span></button>`;
  } else {
    const pct = Math.min(100, Math.floor((p.progress / cur.grow) * 100));
    const reserved = !!next;
    head = `${cur.emoji} ${cur.name} ${pct}%${reserved ? ` <span class="muted">· ${t('다음 {emoji} {name}', { emoji: next.emoji, name: next.name })}</span>` : ''}`;
    // 갈아엎기: 정해 둔 작물이 지금 자라는 것과 다를 때만 (같으면 버리고 같은 걸 다시 심는 셈)
    if (gc && gc.id !== cur.id) rows += `<button data-m="replow" data-crop="${gc.id}" class="danger" ${afford ? '' : `disabled title="${t('자원이 모자라요')}"`}>⛏️ ${t('지금 갈아엎고 {emoji} {name} 심기', { emoji: gc.emoji, name: gc.name })} <span class="muted">${cost} · ${t('{name|은} 버려져요', { name: cur.name })}</span></button>`;
    if (reserved) rows += `<button data-m="unreserve">↩️ ${t('이 칸 키울 작물 풀기')} <span class="muted">${auto ? t('(🤖 알아서)') : t('(다음에도 {emoji})', { emoji: cur.emoji })}</span></button>`;
  }
  if (fieldPinned) rows += `<button data-m="unreserve-field">↩️ ${t('이 밭 키울 작물 모두 풀기')}</button>`;
  // ✨ 특등급 재배: 햇빛·물이 넘치게(PREMIUM_MIN) 쌓였거나 이미 켠 밭에서만 보임
  const PR = state.premium, prOn = !!PR?.fields?.[field], prRes = Math.max(state.res.sun || 0, state.res.water || 0);
  if (PR && (prOn || prRes >= PR.min)) {
    const tip = t('켠 밭에 심을 때, 햇빛·물 중 더 많이 쌓인 쪽을 씨앗 값의 {c}배 더 써서 특등급으로 키워요 — 거두면 ✨ 특등급 작물로 창고에 (팔면 ×{m} · 🍽️ 미식가가 더 쳐줘요) · 그 자원이 {min}개 아래로는 안 써요', { c: PR.cost, m: PR.mult, min: fmt(PR.min) });
    rows += `<div class="pm-sep"></div><button data-m="premium" data-on="${prOn ? 0 : 1}" title="${tip}">✨ ${t(prOn ? '이 밭 특등급 재배 끄기' : '이 밭 특등급 재배 켜기')} <span class="muted">${prOn ? t('(켜짐)') : t('넘치는 햇빛·물로 ✨ 특등급 작물')}</span></button>`;
  }
  // 🧪 이 밭 전체에 비료 한 번씩: 자라는 칸마다 다음 비료 값 (줄 때마다 FERT_REPEAT 배)
  const FG = fieldPlots.map((k) => [state.plots[k], cropOf(state.plots[k].crop)]).filter(([q, c]) => c && !c.golden && q.progress < c.grow);
  if (FG.length) {
    const need = FG.reduce((a, [q, c]) => a + fertNeed(q, c), 0), have = state.res.fert || 0;
    const cheap = Math.min(...FG.map(([q, c]) => fertNeed(q, c)));
    rows += `<div class="pm-sep"></div><button data-m="fert-field" ${have < cheap ? `disabled title="${t('자원이 모자라요')}"` : `title="${t('자라는 칸마다 비료를 한 번씩 줘요 — 모자라면 줄 수 있는 칸까지만')}"`}>🧪 ${t('이 밭에 비료 한 번씩')} <span class="muted">${t('{n}칸', { n: FG.length })} · 🧪${fmt(need)}</span></button>`;
  }
  // ⚡ 밭 풀가동: 넘치는 물·햇빛을 써서 이 밭을 잠깐 빨리 — 켜져 있으면 남은 시간, 쉬는 중이면 다시 켤 수 있는 때
  const RU = state.rush;
  if (RU) {
    const until = RU.until[field] || 0, nowMs = Date.now(), rest = until + RU.rest, cost = RU.cost;
    const short = (state.res.water || 0) < cost.water || (state.res.sun || 0) < cost.sun;
    const label = `⚡ ${t('이 밭 풀가동')}`;
    rows += `<div class="pm-sep"></div>` + (until > nowMs
      ? `<button disabled>${label} <span class="muted">${t('×{x}로 자라는 중 · {m} 남음', { x: RU.mult, m: mins(until - nowMs) })}</span></button>`
      : rest > nowMs
        ? `<button disabled>${label} <span class="muted">${t('숨 고르는 중 · {m} 뒤에 다시', { m: mins(rest - nowMs) })}</span></button>`
        : `<button data-m="rush" ${short ? `disabled title="${t('자원이 모자라요')}"` : ''} title="${t('{m}분 동안 이 밭 16칸이 ×{x}로 자라요 · 끝나면 {r}분 쉬어요', { m: RU.min, x: RU.mult, r: RU.rest / 60_000 })}">${label} <span class="muted">${t('{m}분 ×{x}', { m: RU.min, x: RU.mult })} · 💧${fmt(cost.water)} ☀️${fmt(cost.sun)}</span></button>`);
  }
  let more = '';
  // 자동 파종 멈춤: 이 칸 / 이 밭 구획(16칸) 전체. 멈춘 칸은 일꾼·파종기가 안 심음 (수확은 함)
  const hold = !!p.hold, fieldHold = fieldPlots.every((k) => state.plots[k].hold);
  more += `<div class="pm-sep"></div>
    <button data-m="hold" data-on="${hold ? 0 : 1}">${hold ? '🌱' : '✋'} ${t(hold ? '이 칸 자동 파종 다시' : '이 칸 자동 파종 멈추기')}</button>
    <button data-m="hold-field" data-on="${fieldHold ? 0 : 1}">${fieldHold ? '🌱' : '✋'} ${t(fieldHold ? '이 밭 전체 자동 파종 다시' : '이 밭 전체(4×4) 자동 파종 멈추기')}</button>`;
  // 🚿 이 밭 구획 가운데 스프링클러: 세우기 / 증축 (맵의 스프링클러는 눌리지 않아 심기를 막지 않음)
  const sp = state.sprinklers?.[field];
  if (sp) {
    const short = state.coins < sp.cost;
    more += `<div class="pm-sep"></div>
    <button data-m="spr" ${short ? `disabled title="${t('코인 {n} 부족', { n: fmt(sp.cost - Math.floor(state.coins)) })}"` : ''}>🚿 ${t(sp.lv ? '이 밭 스프링클러 올리기' : '이 밭 가운데에 스프링클러 세우기')} <span class="muted">${[...sprGain([sp], state.feedLv), `${fmt(sp.cost)}🪙`].join(' · ')}</span></button>`;
    // 밭이 둘 이상이면: 모든 밭 한 단계 (낮은 구획부터, 모자라면 되는 데까지)
    const all = state.sprinklers.length > 1 ? state.sprinklers.reduce((a, x) => a + x.cost, 0) : 0;
    const cheapest = Math.min(...state.sprinklers.map((x) => x.cost));
    // 🚿🧪 물비료: 스프링클러 Lv.feedLv 부터 이 밭에 켜기·끄기 + 남겨 둘 비료 수
    if (sp.lv >= state.feedLv) more += `<button data-m="feed" data-on="${sp.feed ? 0 : 1}" title="${t('켜면 자라는 칸에 바로 한 번, 그 뒤엔 새로 심는 씨앗마다 한 번 줘요')}">🧪 ${t(sp.feed ? '이 밭 물비료 끄기' : '이 밭 물비료 켜기')}${sp.feed ? ` <span class="muted">${t('(켜짐)')}</span>` : ''}</button>
      <label class="pm-keep">🧪 ${t('비료 {n}개는 남겨 두기', { n: `<input type="number" id="feed-keep" min="0" step="10" value="${state.feedKeep}">` })}</label>`;
    else more += `<button disabled>🔒 ${t('스프링클러 Lv.{n}: 🧪 물비료', { n: state.feedLv })}</button>`;
    if (all) more += `<button data-m="spr-all" ${state.coins < cheapest ? 'disabled' : ''} title="${t('레벨이 낮은 밭부터 올리고, 코인이 모자라면 되는 데까지만 올려요')}">🚿 ${t('모든 밭 스프링클러 올리기')} <span class="muted">${t('밭 {n}곳 · 합계 {c}🪙', { n: state.sprinklers.length, c: fmt(all) })}</span></button>`;
  }
  more += unlocked
    ? `<div class="pm-sep"></div>
      <button data-m="auto" data-on="${auto ? 0 : 1}">🤖 ${t(auto ? '이 칸 알아서 심기 그만' : '이 칸만 알아서 심기')}${auto && hold ? ` <span class="muted">${t('(✋ 멈춤 중)')}</span>` : auto && pick && !next ? ` <span class="muted">${t('(지금이면 {emoji})', { emoji: pick.emoji })}</span>` : ''}</button>
      <button data-m="auto-field" data-on="${fieldOn ? 0 : 1}">🤖 ${t(fieldOn ? '이 밭 전체 알아서 심기 그만' : '이 밭 전체(4×4) 알아서 심기')}</button>
      ${state.plots.length > 16 ? `<button data-m="auto-all" data-on="${allOn ? 0 : 1}">🤖 ${t(allOn ? '모든 밭 알아서 심기 그만' : '모든 밭 알아서 심기')} <span class="muted">${t('{n}칸', { n: state.plots.length })}</span></button>` : ''}`
    : `<div class="pm-sep"></div><button disabled>🔒 ${t('농장 레벨 {n}: 🤖 알아서 심기', { n: state.autoPickLevel })}</button>`;
  const moreOpen = localStorage.getItem('pmMore') === '1'; // ⚙️ 설비·자동 심기는 접어 둠 (펼친 상태는 기억)
  el.innerHTML = iconize(`<div class="pm-head">${head}${auto ? ` <span class="pm-auto">🤖</span>` : ''}${hold ? ` <span class="pm-auto" title="${t('자동 파종 멈춤')}">✋</span>` : ''}</div>${rows}
    <button class="pm-more" data-x="more">⚙️ ${t('설비·자동 심기')} <span class="muted">${moreOpen ? '▾' : '▸'}</span></button>
    ${moreOpen ? `<div class="pm-more-body">${more.replace(/^\s*<div class="pm-sep"><\/div>/, '')}</div>` : ''}
    <div class="pm-tip muted">${unlocked ? `${t('🔖 키울 작물 = 거둘 때마다 그 작물을 다시 심어요 · 🤖 알아서 = 그때그때 이득인 작물')}<br>` : ''}${t('Shift+클릭/끌기: 고른 씨앗을 여러 칸에')}</div>`);
  el.hidden = false;
  el.style.left = `${Math.min(x + 8, innerWidth - el.offsetWidth - 8)}px`;
  el.style.top = `${Math.min(y + 8, innerHeight - el.offsetHeight - 8)}px`;
}
$('plot-menu').addEventListener('click', async (e) => {
  const sc = e.target.closest('[data-scope]');
  if (sc) { pmScope = sc.dataset.scope; localStorage.setItem('pmScope', pmScope); return renderPlotMenu(); }
  // 씨앗: 고른 곳에 바로 적용하고 메뉴는 열어 둠 (강조·'다음'이 바뀐 것으로 적용된 걸 보여 줌)
  const seed = e.target.closest('[data-seed]');
  if (seed && plotMenu) {
    const id = seed.dataset.seed, c = cropOf(id), n = plotMenu.n, scope = pmScopeNow();
    const plots = scope === 'plot' ? [n] : state.plots.map((_, k) => k).filter((k) => scope === 'all' || Math.floor(k / 16) === Math.floor(n / 16));
    selectCrop(id); // Shift+끌기도 같은 씨앗으로
    const wasAuto = autoIn(plots), r = await actResult({ type: 'reservePlots', plots, crop: id, sow: true });
    if (r.ok) plantSay(plots, c, r, wasAuto);
    return renderPlotMenu();
  }
  if (e.target.closest('[data-x="more"]')) { localStorage.setItem('pmMore', localStorage.getItem('pmMore') === '1' ? '0' : '1'); return renderPlotMenu(); }
  const b = e.target.closest('[data-m]');
  if (!b || b.disabled || !plotMenu) return;
  const n = plotMenu.n;
  closePlotMenu();
  if (b.dataset.m === 'plant') act({ type: 'plant', plot: n, crop: b.dataset.crop });
  else if (b.dataset.m === 'unreserve') act({ type: 'reservePlots', plots: [n], crop: null });
  else if (b.dataset.m === 'unreserve-field') {
    const plots = state.plots.map((_, k) => k).filter((k) => Math.floor(k / 16) === Math.floor(n / 16));
    const r = await actResult({ type: 'reservePlots', plots, crop: null });
    if (r.ok) toast(t('↩️ 이 밭 {n}칸의 키울 작물을 풀었어요', { n: r.count }));
  }
  else if (b.dataset.m === 'auto') act({ type: 'setPlotAuto', plots: [n], on: b.dataset.on === '1' });
  else if (['auto-field', 'hold-field'].includes(b.dataset.m)) careField(b.dataset.m.split('-')[0], Math.floor(n / 16), b.dataset.on === '1');
  else if (b.dataset.m === 'auto-all') careAll('auto');
  else if (b.dataset.m === 'hold') {
    const on = b.dataset.on === '1';
    if (await act({ type: 'setPlotHold', plots: [n], on })) toast(t(on ? '✋ 자동 파종 멈춤 — 수확만 하고, 빈 칸은 직접 심을 때까지 비워 둬요' : '🌱 자동 파종 다시 — 일꾼이 빈 칸에 심어요'));
  }
  else if (b.dataset.m === 'replow') act({ type: 'replow', plot: n, crop: b.dataset.crop });
  else if (['premium', 'feed'].includes(b.dataset.m)) careField(b.dataset.m, Math.floor(n / 16), b.dataset.on === '1');
  else if (['fert-field', 'rush', 'spr'].includes(b.dataset.m)) careField(b.dataset.m.split('-')[0], Math.floor(n / 16));
  else if (b.dataset.m === 'spr-all') careAll('spr');
});
// 남겨 둘 비료 수: 입력을 마치면(Enter·포커스 이동) 저장. 메뉴는 열어 둠
$('plot-menu').addEventListener('change', async (e) => {
  if (e.target.id !== 'feed-keep') return;
  const n = Math.max(0, Math.floor(Number(e.target.value) || 0));
  const r = await actResult({ type: 'setFeedKeep', n });
  if (r.ok) toast(t('🧪 물비료는 비료 {n}개를 남겨 두고 줘요', { n: fmt(n) }));
});
addEventListener('pointerdown', (e) => { if (plotMenu && !$('plot-menu').contains(e.target)) closePlotMenu(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && plotMenu) closePlotMenu(); });

// ---------- 창고 · 주문 게시판 ----------
const isPrem = (id) => id.startsWith('prem-');
// 창고에 쌓인 개수 — 🍷 저장고가 있으면 특등급은 저장고 몫이라 뺌
const stockTotal = () => Object.entries(state.stock || {}).reduce((a, [id, n]) => a + (state.cellarCap && isPrem(id) ? 0 : n), 0);
// 다 자란 칸을 거두면: 창고(특등급은 저장고)에 자리가 있으면 쌓이고, 없으면 그 자리에서 팔림
const ripeGain = (p, c) => {
  const cel = p.premium && state.cellarCap, room = cel ? cellarTotal() < state.cellarCap : stockTotal() < (state.stockCap || 0);
  return room ? t('📦 창고에 넣기') : `+${fmt((p.premium && itemOf(`prem-${c.id}`)?.sell) || c.sell)}🪙`;
};
const stockValue = () => [...state.crops, ...(state.goods || [])].reduce((a, c) => a + c.sell * (state.stock?.[c.id] || 0), 0);
// 📦 창고를 막 지은 농장: 그때부터 거둔 작물이 바로 팔리지 않고 쌓임 → 'say' 꾸미기를 끝내면 농부가 한마디 → 'sell' 처음 팔 때까지 '다음 할 일'에
const BARN_NEW = 'ai-farm-barn-new', barnNew = () => localStorage.getItem(BARN_NEW);
function maybeBarnSay() {
  if (barnNew() !== 'say' || !state.stockCap || editing || bigOpen() || !$('confirm-pop').hidden) return;
  localStorage.setItem(BARN_NEW, 'sell');
  fieldSay([], { img: '/assets/buildings/barn.webp', name: '창고' }, `${t('이제 거둔 작물은 창고에 쌓여요!')}\n${t('팔아야 코인이 돼요')}`, { off: true });
}
const cellarTotal = () => Object.entries(state.stock || {}).reduce((a, [id, n]) => a + (isPrem(id) ? n : 0), 0);
const mins = (ms) => (ms >= 3600_000 ? t('{h}시간 {m}분', { h: Math.floor(ms / 3600_000), m: Math.floor((ms % 3600_000) / 60_000) }) : t('{m}분', { m: Math.max(1, Math.ceil(ms / 60_000)) }));
let barnKey = '';
function renderBarn() {
  const s = state;
  const key = JSON.stringify([s.hasBoard, s.stock, s.stockKeep, s.stockCap, s.cellarCap, s.orders.map((o) => [o.id, o.ready, Math.ceil(o.expiresIn / 60_000), o.mult]), s.orderSlots, s.regulars?.map((r) => r.n), Math.ceil((s.nextSpecialIn ?? -1) / 60_000), Math.ceil((s.nextOrderIn || 0) / 60), s.guest?.name, Math.ceil((s.guest?.leftIn ?? -1) / 60_000)]);
  if (key === barnKey) return;
  barnKey = key;
  if (!s.stockCap) {
    $('stock').innerHTML = `<p class="muted barn-empty">${t('🔨 꾸미기에서 <b>창고</b>를 지으면 수확물을 쌓아 둘 수 있어요. <b>주문 게시판</b>까지 놓으면 마을 사람들의 의뢰에 납품해 웃돈을 받아요.')}</p>`;
    $('orders').innerHTML = '';
    return;
  }
  const total = stockTotal(), pct = Math.min(100, (total / s.stockCap) * 100);
  const items = [...s.crops, ...(s.goods || [])].filter((c) => s.stock[c.id]);
  const value = items.reduce((a, c) => a + c.sell * s.stock[c.id], 0);
  // 주문·공방 몫을 남기고 팔면 받을 값 (남길 몫이 있을 때만 버튼)
  const keepOf = (c) => Math.min(s.stock[c.id], s.stockKeep?.[c.id] || 0);
  const keepValue = items.reduce((a, c) => a + c.sell * keepOf(c), 0);
  const sellable = value - keepValue;
  paint($('stock'), iconize(`<div class="stock-head"><span>${t('창고')} <b>${fmt(total)}</b> / ${fmt(s.stockCap)}</span>
      <div class="stock-bar${pct >= 100 ? ' full' : ''}"><i style="width:${pct}%"></i></div>
      ${s.cellarCap ? `<span class="cellar-line" title="${t('특등급 작물은 포도주 저장고에 따로 보관해요 — 창고 자리를 차지하지 않아요')}">🍷 ${t('저장고')} <b>${fmt(cellarTotal())}</b> / ${fmt(s.cellarCap)}</span>` : ''}
      <button class="stock-price" data-prices title="${t('작물마다 판매값과 밭 한 칸이 1시간에 버는 코인')}">📈 ${t('시세표')}</button></div>
      <div class="stock-sell"><button class="pbtn alt sell-all" ${total ? '' : 'disabled'} title="${t('창고의 작물을 전부 팔아요')}">${t('모두 팔기')}<small>+${fmt(value)}🪙</small></button>
      ${keepValue && sellable ? `<button class="pbtn alt sell-keep" title="${t('걸린 주문에 낼 것과 공방이 30분 동안 쓸 재료는 남기고 나머지를 팔아요')}">${t('몫 남기고 팔기')}<small>+${fmt(sellable)}🪙</small></button>` : ''}</div>
    ${pct >= 100 ? `<p class="muted stock-note">${t('창고가 가득 찼어요 — 새로 거둔 작물은 바로 팔려요')}</p>` : ''}
    <div class="stock-items">${items.length ? items.map((c) => `<button class="stock-chip${c.premium ? ' prem' : ''}" data-sell="${c.id}" title="${t('{name} {n}개 — 클릭: 몇 개 팔지 고르기 · Shift+클릭: 전부 팔기 +{coins}🪙', { name: c.name, n: s.stock[c.id], coins: fmt(c.sell * s.stock[c.id]) })}${keepOf(c) ? `\n${t('주문·공방 몫 {k}개', { k: keepOf(c) })}` : ''}">
      <span>${c.emoji}</span><b>${fmt(s.stock[c.id])}</b></button>`).join('') : `<span class="muted">${t('비어 있어요 — 수확하면 여기에 쌓여요')}</span>`}</div>`));
  if (!s.hasBoard && !s.orders.length) {
    $('orders').innerHTML = `<h3>📋 ${t('주문')}</h3><p class="muted barn-empty">${t('🔨 꾸미기 › 🏗️ 건축물에서 <b>주문 게시판</b>을 원하는 곳에 놓으면 마을 사람들의 의뢰가 붙기 시작해요.')}</p>`;
    return;
  }
  const normal = s.orders.filter((o) => !o.special).length;
  const orders = [...s.orders].sort((a, b) => !!(b.special || b.gourmet) - !!(a.special || a.gourmet)).map((o) => `<div class="order${o.ready ? ' ready' : ''}${o.special || o.gourmet ? ' special' : ''}${o.gourmet ? ' gourmet' : ''}">
      ${o.gourmet ? `<div class="o-special o-gourmet" title="${t('🍽️ 특등급 작물만 받아요 — 특등급 재배 농기구를 쓴 밭에서 거둬요')}"><span>🍽️ ${t(o.from === '미식가 루이' ? '미식가 주문' : '특등급 부탁')}</span><span>✨ ${t('특등급만')}</span></div>`
        : o.guest ? `<div class="o-special" title="${t('🛏️ 다락방에 묵는 손님의 부탁 — 손님이 떠나기 전까지 받아요')}"><span>🛏️ ${t('손님 부탁')}</span><span>✨ ${t('보상 두 배')}</span></div>`
        : o.special ? `<div class="o-special" title="${t('🎪 특급 주문: 단골이 가끔 내는 큰 주문 — 기한이 길고 보상이 커요 · 주문 자리와 따로 붙어요')}"><span>🎪 ${t('특급 주문')}</span><span>✨ ${t('보상 두 배')}</span></div>` : ''}<div class="o-head"><b>${o.from}</b>${regularHeartsHtml(o.regular)}<span class="${o.expiresIn < 10 * 60_000 && !o.ready ? 'o-soon' : 'muted'}"${o.expiresIn < 10 * 60_000 && !o.ready ? ` title="${t('곧 사라지는 주문이에요')}"` : ''}>⏳ ${mins(o.expiresIn)}</span><button class="o-x" data-decline="${o.id}" title="${t('주문 거절 (다음 주문이 조금 빨리 와요)')}">×</button></div>
      <div class="o-items">${Object.entries(o.items).map(([id, n]) => {
        const c = [...s.crops, ...(s.goods || [])].find((x) => x.id === id), have = s.stock[id] || 0;
        return `<span class="o-item${c.premium ? ' prem' : ''}${have >= n ? ' ok' : ' pick'}" ${have >= n ? '' : `data-pick="${id}"`} title="${t('{name}: 창고 {have} / 필요 {n}', { name: c.name, have, n })}${have >= n ? '' : ` · ${t(cropOf(id) ? '누르면 이 씨앗을 골라요' : '누르면 어디서 나오는지 알려 줘요')}`}">${c.emoji} ${Math.min(have, n)}/${n}</span>`;
      }).join('')}</div>${o.box ? `<div class="o-box"><span class="o-box-ic">🎁</span>${t('{from}의 꾸러미', { from: tr(o.from) })}</div>` : ''}
      <div class="o-foot"><span class="o-reward${GIFTS[o.kind] ? ` gift ${o.kind}` : ''}">${t('보상')} ${orderPrize(o)}${o.horse ? ` <small class="o-bonus" title="${t('🐴 조랑말: 하루 첫 주문은 말 배달')}">🐴×${o.horse}</small>` : ''}${s.orderCard ? ` <small class="o-bonus" title="${t('📜 주문 대목 카드')}">📜×2</small>` : ''}${o.picks?.length ? ` <small class="o-bonus" title="${t('⛲ 여신 조각상: 납품할 때 보상을 원하는 자원으로 골라 받아요')}">⛲</small>` : ''}${s.orderPet ? ` <small class="o-bonus" title="${(s.orderPets || ['redpanda']).map((p) => t(p === 'parrot' ? '하트 5개 앵무새가 주문을 따라 외워요' : '하트 5개 레서판다가 손님을 반겨요')).join(' · ')}">${(s.orderPets || ['redpanda']).map((p) => (p === 'parrot' ? '🦜' : '🐾')).join('')}+${Math.round(s.orderPet * 100)}%</small>` : ''}</span>
        <button class="pbtn" data-deliver="${o.id}" ${o.ready ? '' : `disabled title="${t('창고에 작물이 모자라요')}"`}>${t('납품')}</button></div>
    </div>`);
  for (let k = normal; k < s.orderSlots; k++)
    orders.push(`<div class="order wait muted">📋 ${t('빈자리 — 다음 주문까지 {t}', { t: s.nextOrderIn != null ? mins(s.nextOrderIn * 1000) : '…' })}</div>`);
  const more = s.hasBoard && s.moreOrderSlots ? `<p class="muted stock-note">${t(s.orderSlots === 1 ? '🏛️ 마을회관을 지으면 주문 자리가 늘고 보상이 커져요' : '🏛️ 마을회관 업그레이드로 주문 자리가 늘고 보상이 커져요')}</p>` : '';
  const gd = s.decorCatalog.find((d) => d.id === 'goddess-statue');
  // ⛲ 여신 조각상: 없으면 놓으라고, 있으면 특전이 켜져 있다고 (보상 옆 ⛲ 는 작게만)
  const more2 = `<a class="gd-more" data-goddess-intro>${t('자세히')} ›</a>`;
  const goddessNote = !s.hasBoard || !gd ? '' : s.goddess ? `<p class="muted stock-note">${t('⛲ 여신 조각상 덕분에 납품할 때 보상을 원하는 자원으로 골라 받아요')} ${more2}</p>`
    : (s.houseTier || 1) >= (gd.house || 1) ? `<p class="muted stock-note">${t('⛲ 여신 조각상을 놓으면 납품할 때 보상을 원하는 자원으로 골라 받아요')} ${more2}</p>` : '';
  if (s.nextSpecialIn != null) orders.push(`<div class="order wait muted special-wait">🎪 ${t('단골의 특급 주문까지 {t}', { t: mins(s.nextSpecialIn) })}</div>`);
  const best = s.regulars?.[0];
  // 🛏️ 다락 손님방에 묵는 단골
  const guestLine = s.guest ? `<p class="stock-note guest-note">🛏️ ${t('{name|이} 다락방에 묵고 있어요 ({t} 뒤 떠나요) — 머무는 동안엔 납품할 때마다 두 배로 가까워져요', { name: esc(s.guest.name), t: mins(s.guest.leftIn) })}</p>` : '';
  const regLine = s.hasBoard && s.regulars ? `<p class="muted stock-note"><a class="gd-more" data-regulars>🤝 ${t('단골 손님')} ›</a> ${best?.hearts ? t('가장 친한 이웃: {name} {h}', { name: esc(best.name), h: heartRow(best.hearts) }) : t('같은 이웃에게 납품할수록 하트가 쌓이고 그 이웃 주문 보상이 커져요')}</p>` : '';
  paint($('orders'), iconize(`<h3>📋 ${t('주문')} ${normal}/${s.orderSlots || '-'}</h3>${guestLine}${orders.join('')}${regLine}${more}${goddessNote}`));
}
// ---------- 📈 시세표: 위엔 📉 요즘 마을 시장(최근 거둔 작물값이 작물마다 얼마씩인지 한 줄 막대 · Lv.24 부터), 아래엔 열린 작물마다
// 자라는 시간 · 개당 판매값(제철·시세를 친 값) · ✨ 특등급 개당(키우거나 가진 농장만) · 밭 한 칸이 1시간에 버는 코인 ----------
// 1시간 값 = 개당 × (1 + ⭐ 숙련 덤) × 1시간에 거두는 횟수 — 가장 많이 버는 작물에 표시. 축산물은 값만
const CROP_HUE = { carrot: '#f08a3c', tomato: '#e0503c', corn: '#f2c94c', strawberry: '#e8577a', pumpkin: '#d9822b', watermelon: '#6bbf59', blueberry: '#5b7fd6', grape: '#9b5fc0', pineapple: '#e6b422' };
function showPrices() {
  const s = state;
  const crops = s.crops.filter((c) => !c.golden && c.level <= s.level).map((c) => ({ c, hour: (c.sell * (1 + (c.mastery?.bonus || 0)) * 3600) / c.grow }));
  const best = Math.max(...crops.map((x) => x.hour));
  const mk = s.market; // 📉 시장 시세 (Lv.24 부터)
  const prem = Object.fromEntries((s.goods || []).filter((g) => g.premium).map((g) => [g.premium, g.sell]));
  const premOn = (s.premium?.fields || []).some(Boolean) || Object.keys(s.stock || {}).some((id) => id.startsWith('prem-') && s.stock[id] > 0);
  // 📉 요즘 마을 시장: 작물마다 띠 하나 (넓은 띠에만 이름) · 가운데 금 = 절반 · 넘친 작물이 있으면 그 까닭을 한 줄로
  let market = '';
  if (mk) {
    const parts = crops.filter(({ c }) => c.share >= 0.005).sort((x, y) => y.c.share - x.c.share);
    const over = parts.filter(({ c }) => c.market < 1);
    const hue = (c) => CROP_HUE[c.id] || '#c9a46c';
    const bar = parts.map(({ c }) => `<i style="width:${Math.min(100, c.share * 100).toFixed(1)}%;background:${hue(c)}"></i>`).join('');
    const legend = parts.map(({ c }) => `<span${c.market < 1 ? ' class="over"' : ''}><i style="background:${hue(c)}"></i>${c.emoji} ${Math.max(1, Math.round(c.share * 100))}%</span>`).join('');
    const msg = over.length
      ? over.map(({ c }) => t('{e} {name} — 시장에 넘쳐 제값의 {p}%에 팔려요', { e: c.emoji, name: tr(c.name), p: Math.round(c.market * 100) })).join(' · ') + `<br><span class="muted">${t('다른 작물을 섞어 심으면 {h}시간마다 넘친 양이 반씩 빠지며 값이 돌아와요', { h: mk.halfH })}</span>`
      : `<span class="muted">${t('막대가 넘치는 선을 넘은 작물은 값이 내려가요 (제값의 {f}%까지)', { f: Math.round(mk.floor * 100) })}</span>`;
    market = `<div class="pr-mkt${over.length ? ' over' : ''}">
      <div class="pr-mkt-head">🏪 ${t('요즘 마을 시장')} <span class="muted">${t('최근 몇 시간 동안 거둔 작물값')}</span></div>
      <div class="pr-mkt-bar">${bar}<b class="half"></b><span class="half-lbl">${t('넘치는 선')}</span></div>
      ${legend ? `<div class="pr-mkt-legend">${legend}</div>` : ''}
      <div class="pr-mkt-msg">${msg}</div></div>`;
  }
  const rows = crops.map(({ c, hour }) => `<tr${hour === best ? ' class="best"' : ''}>
      <td>${c.emoji} ${tr(c.name)}${c.season ? ` <span class="pr-tag">${t('제철 ×{x}', { x: s.seasonMult })}</span>` : ''}${c.mastery?.star ? ` <span class="pr-star">⭐${c.mastery.star}</span>` : ''}</td>
      <td>${fmtTime(c.grow)}</td>
      <td${c.market < 1 ? ' class="down"' : ''}>${c.market < 1 ? `<small>▼${Math.round((1 - c.market) * 100)}%</small> ` : ''}${fmt(c.sell)}🪙</td>
      ${premOn ? `<td class="prem">${prem[c.id] ? fmt(prem[c.id]) : '-'}</td>` : ''}
      <td><b>${fmt(Math.round(hour))}🪙</b></td></tr>`).join('');
  const goods = (s.goods || []).filter((g) => !g.premium).map((g) => `${g.emoji} ${tr(g.name)} <b>${fmt(g.sell)}🪙</b>`).join(' · ');
  confirmBox({
    title: `📈 ${t('시세표')}`,
    body: `${market}<table class="price-table"><thead><tr><th>${t('작물')}</th><th>${t('자라는 시간')}</th><th>${t('개당')}</th>${premOn ? `<th class="prem">✨${t('특등급')}</th>` : ''}<th>${t('한 칸 1시간')}</th></tr></thead><tbody>${rows}</tbody></table>
      ${goods ? `<p class="pr-goods">${goods}</p>` : ''}<p class="muted pr-note">${t('한 칸 1시간엔 ⭐ 숙련 덤만 넣었어요 — 다른 덤이 붙은 밭은 더 벌어요')}</p>`,
    buttons: [['ok', t('닫기'), 'go']],
  });
}
// ---------- 창고 판매 창: 창고 칸을 누르면 몇 개 팔지 고름 (Shift+클릭은 바로 전부) ----------
let sellMenu = null; // { id, x, y, n }
const itemOf = (id) => [...state.crops, ...(state.goods || [])].find((x) => x.id === id);
function closeSellMenu() {
  sellMenu = null;
  $('sell-menu').hidden = true;
}
function renderSellMenu() {
  const el = $('sell-menu');
  if (!sellMenu || !state) return closeSellMenu();
  const c = itemOf(sellMenu.id), have = state.stock[sellMenu.id] || 0;
  if (!c || !have) return closeSellMenu();
  const keep = Math.min(have, state.stockKeep?.[c.id] || 0), extra = have - keep;
  const n = Math.max(1, Math.min(have, sellMenu.n ?? (extra || have)));
  sellMenu.n = n;
  const q = (k, label) => `<button data-q="${k}">${label}</button>`;
  el.innerHTML = iconize(`<div class="pm-head">${c.emoji} ${c.name} ${t('{n}개', { n: fmt(have) })} <span class="muted">${t('(개당 {c}🪙)', { c: fmt(c.sell) })}</span></div>
    <div class="sm-quick">${q(1, t('1개'))}${have >= 10 ? q(10, t('10개')) : ''}${have >= 2 ? q(Math.floor(have / 2), t('절반')) : ''}${q(have, t('전부'))}</div>
    ${keep ? `<div class="pm-sep"></div><button data-m="keep" ${extra ? '' : 'disabled'}>📋 ${extra
      ? t('주문·공방 몫 {k}개 남기고 {n}개 팔기', { k: fmt(keep), n: fmt(extra) }) + ` <span class="muted">+${fmt(extra * c.sell)}🪙</span>`
      : t('주문·공방에 {k}개가 필요해요 — 남길 몫뿐이에요', { k: fmt(keep) })}</button>` : ''}
    <div class="pm-sep"></div>
    <div class="sm-pick"><input type="range" min="1" max="${have}" value="${n}" data-range><input type="number" min="1" max="${have}" value="${n}" data-num></div>
    <button class="pbtn sm-go" data-go>${t('{n}개 팔기', { n: `<b data-n>${fmt(n)}</b>` })} <span data-coins>+${fmt(n * c.sell)}🪙</span></button>
    <div class="pm-tip muted">${t('Shift+클릭: 바로 전부 팔기')}</div>`);
  el.hidden = false;
  el.style.left = `${Math.max(8, Math.min(sellMenu.x - el.offsetWidth - 8, innerWidth - el.offsetWidth - 8))}px`;
  el.style.top = `${Math.min(sellMenu.y + 8, innerHeight - el.offsetHeight - 8)}px`;
}
async function sellNow(action) {
  const r = await actResult({ type: 'sellStock', ...action });
  if (r.ok) { localStorage.removeItem(BARN_NEW); toast(t('📦 판매 +{coins}🪙', { coins: fmt(r.coins) })); }
  return r;
}
$('sell-menu').addEventListener('input', (e) => {
  if (!sellMenu) return;
  const have = state.stock[sellMenu.id] || 0, c = itemOf(sellMenu.id);
  const v = Math.max(1, Math.min(have, Math.floor(+e.target.value || 1)));
  sellMenu.n = v;
  const el = $('sell-menu');
  if (e.target.matches('[data-range]')) el.querySelector('[data-num]').value = v; else el.querySelector('[data-range]').value = v;
  el.querySelector('[data-n]').textContent = fmt(v);
  el.querySelector('[data-coins]').textContent = `+${fmt(v * c.sell)}🪙`;
});
$('sell-menu').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-q],[data-m],[data-go]');
  if (!b || b.disabled || !sellMenu) return;
  const { id, n } = sellMenu;
  closeSellMenu();
  if (b.dataset.q) await sellNow({ crop: id, n: +b.dataset.q });
  else if (b.dataset.m === 'keep') await sellNow({ crop: id, keep: true });
  else await sellNow({ crop: id, n });
});
addEventListener('pointerdown', (e) => { if (sellMenu && !$('sell-menu').contains(e.target) && !e.target.closest('[data-sell]')) closeSellMenu(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sellMenu) closeSellMenu(); });

// ---------- 주문 납품 감사 인사: 주문한 사람 초상화 + 한마디 (game.js 의 ORDER_FROM 과 이름을 맞출 것) ----------
const VILLAGERS = {
  '빵집 할머니': { img: 'grandma-baker', lines: ['어머나, 딱 필요했던 거야! 고마워라~', '덕분에 오늘 빵이 아주 맛있게 구워지겠구나.', '갓 구운 빵 냄새 맡으러 또 놀러 오렴.'] },
  '식당 주인': { img: 'chef', lines: ['완벽해! 오늘의 특선 메뉴는 이걸로 정했어!', '신선함이 다르구먼. 단골 해야겠어!', '손님들이 줄을 서겠는걸! 고마워.'] },
  '잼 가게': { img: 'jam-shop', lines: ['와, 색이 너무 예뻐요! 잼이 반짝반짝하겠어요.', '고마워요! 첫 병은 꼭 맛보여 드릴게요.', '이 정도면 일주일 내내 잼을 끓이겠어요!'] },
  '학교 급식실': { img: 'cafeteria', lines: ['아이들이 오늘은 반찬을 남기지 않겠네요!', '덕분에 급식 시간이 즐거워지겠어요~', '건강한 점심 완성! 고마워요.'] },
  '이웃 농부': { img: 'farmer', lines: ['역시 자네 밭은 다르구먼! 한 수 배웠네.', '고맙네, 이웃! 다음엔 내가 도와줄게.', '이렇게 잘 키우는 비결 좀 알려 주게나!'] },
  '여관 주인': { img: 'innkeeper', lines: ['하하! 오늘 밤 손님들 배부르게 먹이겠군!', '고맙소! 언제든 따뜻한 수프 한 그릇 대접하지.', '이걸로 여관 창고가 든든해졌어!'] },
  '시장 상인': { img: 'merchant', lines: ['이거면 오늘 장사 끝났다! 금방 팔리겠는걸?', '물건 좋네요! 다음 주문도 부탁해요.', '손님들이 제일 먼저 찾는 게 당신네 작물이라니까요!'] },
  '축제 준비위원회': { img: 'festival', lines: ['와아! 이제 축제 준비 끝! 꼭 놀러 와요!', '덕분에 올해 축제는 최고가 될 거예요!', '깃발도 달고 음식도 준비됐어요. 고마워요!'] },
  '카페 주인': { img: 'cafe', lines: ['신선한 재료 덕분에 오늘 메뉴가 특별해졌어요.', '고마워요! 다음에 커피 한 잔 대접할게요.', '단골손님들이 좋아하겠어요~'] },
  '촌장 할아버지': { img: 'chief', lines: ['허허, 마을이 든든하구나. 고맙네.', '자네 같은 농부가 있어 마을이 산다네.', '이번에도 약속을 지켜 주었구먼. 고맙네.'] },
  // 🍽️ 특등급만 찾는 미식가
  '심부름꾼': { img: 'errand', face: '🏃' }, // 📮 심부름센터
  '미식가 루이': { img: 'gourmet', face: '🧐', lines: ['음… 이 향! 햇볕을 듬뿍 먹고 자란 맛이 나는군요. 훌륭합니다.', '특등급이 아니면 제 식탁에 오를 수 없지요. 역시 당신 농장이군요.', '한 입에 계절이 느껴집니다. 다음 만찬도 부탁드리겠어요.'] },
};
// 이웃 얼굴: 초상화가 있으면 그림, 없으면 큰 이모지
const villagerFace = (v, alt) => (v?.img ? `<img src="/assets/portraits/${v.img}.webp" alt="${alt}">` : `<div style="font-size:120px">${v?.face || '🧑‍🌾'}</div>`);
let thanksTimer = 0;
function closeThanks() {
  const el = $('thanks');
  if (el.hidden) return;
  clearTimeout(thanksTimer);
  el.classList.add('out');
  thanksTimer = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 300);
}
// gift: 보상이 아침햇볕·진짜이슬·비타600 이면 { name, img, unit, n } — 코인 대신 병 그림과 양
// opts.special: 🎪 특급 주문 납품 · opts.heart: 하트가 오름 ({ hearts, bonus, gift: { kind, n } }) — 그때의 말과 하트 줄
function showThanks(from, coins, fert, gift = null, opts = {}) {
  const v = VILLAGERS[from], el = $('thanks'), H = opts.heart, pickOf = (a) => a[Math.floor(Math.random() * a.length)];
  const pool = (H && HEART_LINES[from]?.[H.hearts - 1]) || (opts.special && SPECIAL_LINES[from]) || v?.lines; // 하트마다 그 단계 말
  const line = pool ? pickOf(pool) : '고마워요! 덕분에 살았어요.';
  const heartLine = H ? `<div class="t-heart"><span class="t-hearts">${heartRow(H.hearts, true)}</span> ${t('단골 하트 {h}개 · 주문 보상 +{p}%', { h: H.hearts, p: Math.round(H.bonus * 100) })}${H.special ? `<br><small>${t('이제 가끔 🎪 특급 주문을 내요')}</small>` : ''}</div>` : '';
  // 하트가 오르면 주문 보상과 💗 하트 선물을 나란히 같은 크기로 (선물이 더 클 때도 많음)
  const prize = (name, cls, G) => `<div class="t-prize ${cls}"><span class="tp-name">${name}</span>${G ? `<img src="/assets/props/${G.img}.webp" alt=""><b>${iconize(`${G.unit}+${fmt(G.n)}`)}</b><small>${t(G.name)}</small>`
    : `<span class="tp-coin">${iconize('🪙')}</span><b>+${fmt(coins)}</b><small>${fert ? iconize(`+${fmt(fert)}🧪`) : t('코인')}</small>`}</div>`;
  const prizes = H ? `<div class="t-prizes">${prize(t('주문 보상'), 'order', gift)}${prize(t('하트 선물'), 'heart', { ...GIFTS[H.gift.kind], n: H.gift.n })}</div>` : '';
  const sparks = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2, d = 110 + Math.random() * 50;
    return `<span class="spark" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * 0.7}px;animation-delay:${0.15 + Math.random() * 0.15}s">✨</span>`;
  }).join('');
  el.innerHTML = `<div class="card" title="${t('클릭해서 닫기')}">${sparks}
    <div class="person">${villagerFace(v, tr(from))}</div>
    <div class="body">
      <div class="who">${tr(from)} · ${opts.gourmet ? `🍽️ ${t('특등급 납품 완료!')}` : opts.special ? `🎪 ${t('특급 주문 납품 완료!')}` : opts.horse ? `🐴 ${t('말 배달 완료! 보상 {n}배', { n: opts.horse })}` : `✔ ${t('납품 완료!')}`}</div>
      <div class="say">${t(line)}</div>${heartLine}
      ${prizes || `<div class="reward">${gift ? `<img class="t-gift" src="/assets/props/${gift.img}.webp" alt="">${t(gift.name)} ${iconize(`${gift.unit}+${fmt(gift.n)}`)}` : `${iconize(`+${fmt(coins)}🪙`)}${fert ? `<small>${iconize(`+${fert}🧪`)}</small>` : ''}`}${opts.ticket ? ` <span class="t-ticket">🎫 ${t('계절 티켓 +1')}</span>` : ''}</div>`}${opts.boxItem ? `<div class="t-box"><span class="t-box-lid">🎁</span><span class="t-box-item"><img src="${decorThumb(opts.boxItem).src}" alt="">${tr(state.decorCatalog.find((d) => d.id === opts.boxItem)?.name || '')}</span></div>` : ''}
    </div></div>`;
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.hidden = false;
  el.querySelector('.card').classList.toggle('special', !!opts.special);
  thanksTimer = setTimeout(closeThanks, H ? 7000 : opts.special || opts.boxItem ? 6000 : 4200); // 🎁 꾸러미가 열리는 걸 볼 시간
}
// 📮 심부름꾼이 이웃을 데려왔을 때: 감사 카드 자리에 심부름꾼 얼굴과 한마디 (골라 보냈으면 그 이웃 이야기)
const ERRAND_LINES = {
  any: ['한 바퀴 돌았더니 마침 특등급을 찾는 분이 있었어요!', '헉헉… 바로 따라오신대요. 주문서는 게시판에 붙였어요!', '동네방네 물어봤더니 이분이 손을 번쩍 드셨어요.', '골목을 세 바퀴나 돌았지만 결국 찾았어요!', '특등급 얘기만 꺼냈는데 여기저기서 손이 올라가더라고요.', '소문이 벌써 났더라고요. 기다리던 분이 계셨어요.', '자전거 바구니에 주문서 싣고 쌩 돌아왔어요!'],
  louis: ['특등급 딸기를 보여 드렸더니 루이 씨가 모노클을 고쳐 쓰고 따라나섰어요.', '루이 씨가 딸기 향을 맡더니 "음, 이건 맛봐야겠군" 하고 바로 일어나셨어요.', '루이 씨는 냅킨부터 챙기시더라고요. 식탁에 앉을 준비는 끝났대요!'],
  fire: ['식당 주인께 특등급 토마토를 드렸더니 소스 끓일 생각에 앞치마도 안 벗고 오셨어요.', '토마토를 한 입 베어 무시더니 오늘 저녁 특선이 정해졌대요.', '불 앞에 계시던 사장님이 국자를 든 채로 따라 나오셨어요!'],
  yard: ['이웃 농부께 특등급 옥수수를 드렸더니 장작 패다 말고 오셨어요.', '옥수수 알을 들여다보시더니 "우리 밭 것보다 낫네" 하셨어요.', '트랙터 시동만 끄고 바로 오셨대요!'],
  dough: ['빵집 할머니께 특등급 호박을 드렸더니 반죽 묻은 손으로 오셨어요.', '할머니께서 호박을 쓰다듬으시며 파이 생각에 빙그레 웃으셨어요.', '오븐 타이머만 맞춰 두고 오셨대요. 천천히 걸어오고 계세요!'],
  sweet: ['잼 가게에 특등급 블루베리를 맡겼더니 냄비 불을 끄고 달려오셨어요.', '블루베리를 보시자마자 빈 병부터 세기 시작하셨어요.', '"올해 첫 특등급이네!" 하시고는 앞치마를 매셨어요.'],
  lunch: ['급식실에 특등급 당근을 갖다 드렸더니 내일 메뉴가 정해졌대요!', '당근 빛깔을 보시고는 아이들 줄 생각에 신나셨어요.', '점심 종 치기 전에 다녀가신대요. 주문서는 게시판에 붙였어요!'],
  inn: ['여관 주인께 특등급 포도를 드렸더니 손님방 열쇠를 쥔 채로 오셨어요.', '포도 한 송이로 오늘 손님상 디저트가 정해졌대요.', '방 청소하다 말고 오셨어요. 열쇠 꾸러미가 짤랑짤랑해요.'],
  market: ['시장에 특등급 수박을 들고 갔더니 좌판을 접고 따라오셨어요.', '수박을 통통 두드려 보시더니 "소리 좋다!" 하고 따라오셨어요.', '새벽 장을 정리하고 손수레까지 끌고 오셨어요!'],
  feast: ['축제 준비위원회에 특등급 딸기를 드렸더니 케이크 회의를 하다 말고 오셨어요.', '위원장님이 딸기를 보시고 축제 케이크 맨 위에 올리자고 하셨어요.', '깃발 달다 말고 우르르 오셨어요. 회의는 나중에 한대요!'],
  brew: ['카페 주인께 특등급 블루베리를 드렸더니 새 와플 메뉴가 떠올랐대요.', '블루베리 라테가 떠오르셨대요. 로스터를 끄고 바로 오셨어요.', '커피 한 잔 사 주신대요… 일단 주문서부터 붙였어요!'],
  elder: ['촌장 할아버지께 특등급 호박을 드렸더니 지팡이도 잊고 오셨어요.', '할아버지께서 호박을 보시고 "옛날 생각 나는구먼" 하셨어요.', '마실 가시던 길에 바로 방향을 트셨어요.'],
};
// 맡길 때 심부름꾼 한마디 (고를 때 하나 뽑아 둠 — 1초마다 다시 그려도 그대로)
const ERRAND_SAY = { eggs: ['싹 뒤져 올게요! 대신 {n}개는 제 거예요, 보스!', '반짝이는 건 제가 또 잘 찾거든요! {n}개만 챙겨 주세요.', '닭들 몰래 살금살금 다녀올게요. {n}개는 위험수당이에요!'],
  eggsAgain: ['오늘 {k}번째니까 {n}개는 주셔야 해요!', '또요? 좋아요! 대신 이번엔 {n}개예요, 보스.', '{k}번째라 닭들이 제 얼굴을 외웠어요. {n}개는 받아야 가요!'], eggsOne: ['하나뿐이네요? 이건 그냥 찾아다 드릴게요!', '딱 하나요? 그 정도는 공짜로 다녀올게요!'],
  rumor: ['보물지도 본 사람 없냐고 이 마을 저 마을 물어볼게요!', '장터마다 소문을 내 볼게요. 귀 밝은 사람이 꼭 있거든요!', '오래된 다락방 있는 집부터 두드려 볼게요!'], any: ['특등급 찾는 분을 아무나 모셔 올게요!', '동네 한 바퀴 돌면서 특등급 찾는 분을 수소문해 볼게요.', '누가 걸릴지는 가 봐야 알아요. 다녀올게요!'], pick: ['{from}께 특등급 {crop} 들고 다녀올게요!', '{from} 댁이요? 특등급 {crop} 챙겨서 금방 다녀올게요.', '특등급 {crop}만 보여 드리면 {from}께서 바로 따라오실 거예요!'] };
const pickOf = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);
const lastPick = {}; // 바로 앞에 한 말은 빼고 고름 (같은 말이 잇달아 나오지 않게)
const pickNew = (key, a) => (lastPick[key] = pickOf(a.filter((x) => x !== lastPick[key])));
// 🍖 동물 돌봄 심부름: 컷신 한 장 + 심부름꾼 한마디 → 닫히면 돌봄 받은 동물마다 하트 반응 (그림이 없으면 심부름꾼 카드로)
const PET_ERRAND_LINES = ['한 집도 빠짐없이 돌았어요. 다들 꼬리를 흔들어요!', '간식 바구니가 텅 비었어요. 다들 잘 먹더라고요!', '고양이가 제 모자를 물어 가려고 했어요… 그래도 다 먹였어요!', '오늘은 배부르게 먹고 푹 잘 거예요.'];
const PET_ERRAND_ART = '/assets/cutscenes/errand-pets.webp';
// 🔴 도장 쾅: 의뢰서 종이에 붙여 찍음 (화면에 따로 띄우면 종이가 바뀌거나 다른 창이 덮을 때 도장만 허공에 남음). 다 찍히면 끝나는 약속 (그때까지 의뢰서는 errandSeal 로 붙잡아 둠)
function errandStamp(btn) {
  const paper = btn?.closest('.er-paper'); if (!paper) return;
  const el = document.createElement('div');
  el.className = 'er-stampmark';
  el.textContent = t('맡김');
  el.style.left = `${btn.offsetLeft + btn.offsetWidth / 2}px`; el.style.top = `${btn.offsetTop + btn.offsetHeight / 2}px`;
  paper.appendChild(el);
  sfx.seal(.24); setTimeout(() => { if (el.isConnected) sfx.tada(); }, 420); // 도장이 닿는 순간 쿵 → 짜잔
  return new Promise((done) => setTimeout(done, 1150));
}
// 🏃 심부름꾼이 돌아오면 한 번: 손님(게시판) · 동물 돌봄(컷신 → 하트) · 헛걸음(보수 돌려줌)
const ERRAND_BACK_SEEN = 'ai-farm-errand-back';
function maybeErrandBack() {
  const b = state?.errand?.back;
  if (!b) return;
  const seen = +localStorage.getItem(ERRAND_BACK_SEEN) || 0;
  if (b.id <= seen) return;
  localStorage.setItem(ERRAND_BACK_SEEN, String(b.id));
  if ((popHeld || Date.now()) - b.at > 10 * 60_000) return; // 오래전에 돌아온 것 (화면을 닫아 둔 사이). 원정·장면 때문에 기다린 시간은 안 셈
  if (b.kind === 'pet') return showPetErrand(b);
  if (b.kind === 'eggs') return showEggErrand(b);
  sfx.tada?.();
  if (b.refund) return showErrand({ tag: '📮', line: '헛걸음했어요… 게시판에 벌써 특등급 주문이 있더라고요. 보수는 돌려드릴게요.' });
  showErrand(b); nudgeOrders();
}
// 🗺️ 소문을 따라가 구해 온 보물지도: 몇 시간 걸리니 화면을 닫아 둔 사이에 왔어도 다음에 볼 때 한 번 (이틀까지)
const RUMOR_BACK_SEEN = 'ai-farm-rumor-back';
const RUMOR_LINES = ['여관 다락방 낡은 궤짝에서 나왔대요!', '할머니가 빵 싸는 종이로 쓰시려던 걸 겨우 말렸어요!', '까마귀 둥지에 깔려 있었대요. 조금 구겨졌어요!', '나루터 뱃사공이 파전 한 장이랑 바꿔 줬어요!', '진짜 보물지도냐고 세 번 물어봤는데, 세 번 다 진짜래요!'];
function maybeRumorBack() {
  const b = state?.errand?.rumor?.back;
  if (!b || b.id <= (+localStorage.getItem(RUMOR_BACK_SEEN) || 0) || document.hidden || !introQuiet() || performance.now() < 5000) return; // 마을 소식·결산·상인 인사가 다 끝난 뒤에
  localStorage.setItem(RUMOR_BACK_SEEN, String(b.id));
  if (Date.now() - b.at > 48 * 3600_000) return;
  sfx.tada?.(); showErrand({ tag: `🗺️ ${t('고대 보물지도')} ${'★'.repeat(b.star)}${mapPlace(b.theme)}`, line: pickOf(RUMOR_LINES) });
}
// 🏠 나루네 살림 (이스터에그): 집은 밤사이 말없이 바뀌고, 의뢰서 구석에 작은 글씨로 한마디만 흘림 (날마다 다른 말 · 알림·연출·조건 안내 없음)
const NARU_ASIDE = [[], ['덕분에 요즘 살림이 좀 폈어요', '요즘은 고기반찬도 먹어요, 보스', '일 맡겨 주셔서 늘 고마워요', '앞으로도 잘 부탁드려요, 보스'],
  ['금색 아니에요, 그냥 노란 스쿠터예요', '지붕에 저거요? 장식이에요, 장식', '다 보스 덕분이죠 뭐', '옆자리요? 언젠가 보스 태워 드리려고요', '심부름은 계속 제가 뛸 거예요, 보스'],
  ['차요? 중고예요, 중고', '심부름은 뛰어서 가요. 차는 긁힐까 봐서요', '저 분수요? 손 씻는 데예요', '이사요? 보스 옆집이 제일 좋은걸요', '보스 덕분에 여기까지 왔어요. 앞으로도 잘 부탁드려요']];
const naruAside = () => { const L = NARU_ASIDE[Math.min(state?.naruHome || 0, NARU_ASIDE.length - 1)]; return L.length ? `<small class="er-aside">${t(L[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 864e5) % L.length])}</small>` : ''; };
// 🥚 황금알 줍기에서 돌아옴: 그림 한 장 + 제 몫 챙기는 한마디 + 받은 것 (그림이 없으면 심부름꾼 카드로)
const EGG_ERRAND_ART = '/assets/cutscenes/errand-eggs.webp';
const EGG_LINES = {
  first: ['보스, {n}개는 제가 챙겨갈게요!', '약속대로 {n}개는 제가 가져가요, 보스!', '닭한테 쪼이면서 찾았어요. {n}개는 제 몫이에요!', '{n}개는 벌써 제 가방에 넣었어요. 괜찮죠, 보스?', '나머지는 다 보스 거예요. {n}개만 제가 가져갈게요!', '닭이 {n}개는 저 가지래요. 진짜예요, 보스!'],
  again: ['보스, 오늘 {k}번째니까 {n}개는 제가 챙겨갈게요!', '벌써 {k}번째예요, 보스. 이번엔 {n}개 챙길게요!', '{k}번째라 다리가 후들거려요… {n}개는 받아야겠어요!', '닭들이 이제 저만 보면 도망가요. {k}번째니까 {n}개는 제 거예요!'],
  one: ['하나뿐이네요… 이번엔 그냥 드릴게요, 보스!', '딱 하나라서 제 몫은 뺐어요. 보스 가지세요!'],
  free: ['다녀오는 사이에 더 나왔더라고요. 약속대로 다 보스 거예요!', '하나인 줄 알았는데 더 있었어요. 그래도 다 보스 거예요!'], // 하나뿐이라 공짜로 갔는데 그사이 더 나옴
  none: ['알이 하나도 없던데요? 벌써 다 주우셨군요!', '한 바퀴 다 돌았는데 빈손이에요. 보스가 저보다 빠르시네요!'],
};
function showEggErrand(r) {
  if (!r.n) { sfx.tada?.(); return showErrand({ tag: `🥚 ${t('황금알 줍기')}`, line: pickNew('egg', EGG_LINES.none) }); }
  const got = [['coins', '🪙'], ['sun', '☀️'], ['water', '💧']].filter(([k]) => r.got[k]).map(([k, e]) => `${e}+${fmtCost(r.got[k])}`).join(' · '),
    line = t(pickNew('egg', !r.take ? (r.n > 1 ? EGG_LINES.free : EGG_LINES.one) : r.nth > 1 ? EGG_LINES.again : EGG_LINES.first), { k: spoken(r.nth), n: spoken(r.take) });
  sfx.tada?.(); showCutscene(EGG_ERRAND_ART, `${line}<small class="cs-got">${iconize(`${t('황금알 {n}개', { n: r.n - r.take })} → ${got}`)}</small>`, null, () => showErrand({ tag: `🥚 ${t('황금알 {n}개', { n: r.n - r.take })} → ${got}`, line }));
}
// 컷신 한 장: 누르거나 ms 뒤에 닫히고 after. 그림을 못 불러오면 miss
function showCutscene(src, caption, after, miss = after, ms = 4200) {
  const img = new Image();
  img.onerror = () => miss?.();
  img.onload = () => {
    const el = document.createElement('div');
    el.className = 'cutscene';
    el.innerHTML = `<figure><img src="${src}" alt=""><figcaption>${caption}</figcaption></figure>`;
    document.body.appendChild(el);
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); after?.(); }, 400); };
    el.addEventListener('click', close);
    setTimeout(close, ms);
  };
  img.src = src;
}
function showPetErrand(r) {
  const line = pickNew('pet', PET_ERRAND_LINES);
  const tag = `🍖 ${t('동물 {n}마리', { n: r.n })}`, hearts = () => (r.fed || []).forEach((uid, k) => setTimeout(() => scene.petReact(uid, 'treat'), 120 * k));
  sfx.tada?.(); showCutscene(PET_ERRAND_ART, `${t(line)}<small class="cs-got">${iconize(tag)}</small>`, hearts, () => { hearts(); showErrand({ tag, line }); }); // 말은 그림에서 한 번만: 닫으면 카드 없이 바로 동물들이 하트
}
function showErrand(r) {
  const el = $('thanks'), pool = ERRAND_LINES.any, line = r.line || (r.pick && pickOf(ERRAND_LINES[r.pick])) || pickOf(pool);
  el.innerHTML = `<div class="card" title="${t('클릭해서 닫기')}">
    <div class="person">${villagerFace(VILLAGERS['심부름꾼'], tr('심부름꾼'))}</div>
    <div class="body">
      <div class="who">${t('심부름꾼 나루')} · ${r.tag || `📮 ${tr(r.from)}`}</div>
      <div class="say">${t(line)}</div>
    </div></div>`;
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.hidden = false;
  thanksTimer = setTimeout(closeThanks, 5000);
}
// 여왕 요정의 집을 받았을 때: 감사 카드처럼 화면 가운데에 크게 (반짝이 더 많이, 누를 때까지)
function showQueen() {
  const el = $('thanks');
  const sparks = Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * Math.PI * 2, d = 120 + Math.random() * 70;
    return `<span class="spark" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * 0.7}px;animation-delay:${0.1 + Math.random() * 0.3}s">${k % 3 ? '✨' : '👑'}</span>`;
  }).join('');
  el.innerHTML = `<div class="card queen" title="${t('클릭해서 닫기')}">${sparks}
    <div class="person"><img src="/assets/portraits/fairy-queen.webp" alt=""></div>
    <div class="body">
      <div class="who">👑 ${t('여왕 요정의 집')}</div>
      <div class="say">${t('어머, 반가워요! 이 집엔 제가 살게요. 밭은 제가 듬뿍 돌봐 드릴게요 — 가끔은 둘레 밭까지 한꺼번에 축복해 드리죠!')}
        <small class="note">${t('아주 드물게 찾아오는 여왕 요정이에요 · 🔨 꾸미기 보관함에서 놓아 주세요')}</small></div>
    </div></div>`;
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.hidden = false;
}
// 하트 5개 너구리가 상인 전용 희귀품을 주워 왔을 때: 감사 카드처럼 화면 가운데에 그 물건을 크게 (누를 때까지)
function showPetTreasure(p, item) {
  const el = $('thanks');
  const sparks = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2, d = 115 + Math.random() * 60;
    return `<span class="spark" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * 0.7}px;animation-delay:${0.1 + Math.random() * 0.3}s">✨</span>`;
  }).join('');
  el.innerHTML = `<div class="card treasure" title="${t('클릭해서 닫기')}">${sparks}
    <div class="person"><img src="${decorThumb(item.id).src}" alt=""></div>
    <div class="body">
      <div class="who"><img class="who-face" src="/assets/props/pet-${p.pet}-face.webp" alt="">${esc(p.name)} · ✨ ${t('반짝이는 걸 주워 왔어요!')}</div>
      <div class="say"><b>${tr(item.name)}</b> — ${t('떠돌이 상인에게서만 구할 수 있는 귀한 물건이에요.')}
        <small class="note">${t('🔨 꾸미기 보관함에 넣어 뒀어요')}</small></div>
    </div></div>`;
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.hidden = false;
}
// 🎉 마을 잔치: 농장 레벨로 농가 증축이 열렸을 때(open)·증축을 마쳤을 때(done) 마을 사람들이 모두 나와서 축하
const CHEERS = {
  '빵집 할머니': '어머나, 경사 났네! 축하 케이크를 구워 올게~',
  '식당 주인': '오늘 저녁은 내가 한턱 쏘지!',
  '잼 가게': '축하해요! 축하 잼도 한 병 만들었어요!',
  '학교 급식실': '아이들도 다 같이 축하한대요~',
  '이웃 농부': '역시 자네야! 이웃으로서 자랑스럽네.',
  '여관 주인': '하하! 오늘 밤은 여관에서 잔치요!',
  '시장 상인': '이 소식이면 시장이 들썩이겠는걸요!',
  '축제 준비위원회': '깃발 올려라! 오늘은 축제다!',
  '카페 주인': '축하 커피는 오늘 무료예요~',
  '촌장 할아버지': '허허, 마을이 다 모였구먼!',
};
let partyNotice = null, partyTier = 0; // 'open' 은 버튼으로만 닫음
// unlocks: 레벨이 오른 순간이면 🎉 방금 열린 것 카드 (잔치 화면 안에 같이 — 버튼 하나로 함께 닫힘)
function showVillageParty(kind, tier, unlocks = '') {
  const el = $('thanks');
  partyNotice = kind; partyTier = tier;
  const names = Object.keys(VILLAGERS);
  const crowd = names.map((n, k) => `<div class="guest" style="--d:${(k * 0.09).toFixed(2)}s;--h:${(k % 2 ? 0.6 : 0) + (k % 3) * 0.25}s">
      <span class="cheer" style="--c:${(0.9 + k * 0.6).toFixed(2)}s">${t(CHEERS[n] || '축하해요!')}</span>
      <img src="/assets/portraits/${VILLAGERS[n].img}.webp" alt="${tr(n)}"></div>`).join('');
  const sparks = Array.from({ length: 22 }, (_, k) => {
    const a = (k / 22) * Math.PI * 2, d = 200 + Math.random() * 160;
    return `<span class="spark" style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * 0.6}px;animation-delay:${(Math.random() * 0.8).toFixed(2)}s">${['🎉', '🎊', '✨', '🌸'][k % 4]}</span>`;
  }).join('');
  const title = kind === 'open' ? t('🎉 농장 Lv.{n} 달성!', { n: state.level }) : t('🏠 농가 증축 {t}단계 완료!', { t: tier });
  const say = kind === 'open' ? t('허허, 농부 양반! 마을 사람들이 다 축하하러 나왔다네. 이제 농가를 {t}단계로 증축할 수 있게 되었구먼!', { t: tier })
    : tier === state.guestTier ? t('허허, 다락방까지 생겼구먼! 이제 이웃들이 종종 묵으러 오겠어.')
    : t('허허, 새 농가가 아주 근사하구먼! 마을 사람들이 다 구경하러 나왔다네.');
  el.innerHTML = `<div class="card party${unlocks ? ' has-unl' : ''}">${sparks}
    <div class="p-title">${title}</div>
    <div class="crowd">${crowd}</div>
    ${unlocks ? `<div class="p-unlocks"><div class="p-unl-h">${t('새로 열린 것들이에요')}</div>${iconize(unlocks)}</div>` : ''}
    <div class="p-say">${say}</div>
    ${kind === 'open' ? `<div class="btns"><button class="pbtn go" data-party="go">🏠 ${t('농가 증축하러 가기')}</button><button class="pbtn alt later" data-party="later">${t('나중에')}</button></div>`
      : `<small class="p-hint">${t('클릭해서 닫기')}</small>`}
  </div>`;
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.hidden = false;
}
// 🪧 이름팻말 글씨 쓰기 (팻말을 누르면). 비우고 저장하면 지워짐
async function editSign(uid) {
  const d = state.decor.find((x) => x.uid === uid), max = state.signTextMax || 40;
  if (!d) return;
  const pick = await confirmBox({
    title: t('🪧 이름팻말'),
    body: `<p>${t('팻말에 적을 글씨를 써 주세요. 리본 위로 전광판처럼 흘러가요.')}</p>
      <input id="sign-input" class="sign-input" maxlength="${max}" value="${esc(d.text || '')}" placeholder="${t('예: 햇살 가득 우리 농장')}">`,
    buttons: [['save', t('적기'), 'go'], ['cancel', t('취소'), 'alt']],
  });
  if (pick !== 'save') return;
  const text = $('sign-input')?.value || '';
  if (await act({ type: 'signText', uid, text })) toast(text.trim() ? t('🪧 팻말에 적었어요') : t('🪧 팻말 글씨를 지웠어요'));
}
// 증축을 마친 뒤: 이번 단계에 새로 지을 수 있게 된 건물 안내 → 꾸미기 🏗️ 건축물 탭의 그 건물로
// ⛲ 여신 조각상 안내 창: 놓인 모습 + 두 특전 (의뢰 보상 고르기 예시 · 상인이 오는 간격)
// 뜨는 때: 농가 2단계를 마쳤을 때 · 이미 2단계인데 안 놓은 채 농장을 열었을 때 한 번 · 주문 게시판 '자세히 ›'
const GODDESS_SEEN = 'goddessIntro';
let goddessBootTier = null; // 화면을 연 때의 농가 단계 (보는 중에 2단계가 되면 잔치 뒤 안내가 따로 뜸)
async function showGoddessIntro(others = []) {
  const d = state?.decorCatalog.find((x) => x.id === 'goddess-statue');
  if (!d) return;
  localStorage.setItem(GODDESS_SEEN, '1');
  const have = state.goddess || state.inventory?.['goddess-statue'] > 0;
  const chip = (id, rec) => `<span class="gd-pick${rec ? ' rec' : ''}">${PICKS[id].unit} ${t(PICKS[id].name)}${rec ? `<small>${t('추천')}</small>` : ''}</span>`;
  const body = `<div class="gd-intro">
    <div class="gd-look"><div class="gd-stage"><img src="/assets/props/goddess-statue.webp" alt=""></div>
      <div class="gd-meta"><b>${fmt(d.cost)}🪙</b><br>${t('농장에 하나만 · {a}×{b}칸', { a: d.foot || 2, b: d.foot || 2 })}</div></div>
    <div class="gd-perks">
      <div class="gd-perk"><b>📋 ${t('의뢰 보상을 골라 받아요')}</b>
        <span class="muted">${t('납품할 때 같은 값으로 받을 자원을 골라요 · 지금 모자란 자원이 앞에 오고 추천이 붙어요')}</span>
        <div class="gd-mock"><div class="gd-mock-h">${t('⛲ 보상을 골라 받아요')} <span class="muted">— ${t('예시')}</span></div>${chip('water', true)}${chip('sun')}${chip('fert')}${chip('coins')}</div></div>
      <div class="gd-perk"><b>🛒 ${t('떠돌이 상인이 더 자주 와요')}</b>
        <span class="muted">${t('{a}시간마다 → 약 {b}시간마다', { a: '3~5', b: '2~3.5' })}</span></div>
    </div></div>
    ${others.length ? `<p class="gd-also">${t('🏗️ 함께 지을 수 있어요: {names}', { names: others.map((x) => tr(x.name)).join(', ') })}</p>` : ''}`;
  const pick = await confirmBox({
    title: have ? `⛲ ${tr(d.name)}` : t('⛲ 여신 조각상을 지을 수 있어요!'),
    body, wide: true,
    buttons: have ? [['ok', t('좋아요'), 'go']] : [['go', `⛲ ${t('지으러 가기')}`, 'go'], ['later', t('나중에'), 'alt']],
  });
  if (pick === 'go') goTo({ to: 'decor', id: 'goddess-statue' }, {});
}
// 안내 창(⛲ 여신 조각상 · 😣 답답한 목장)을 띄워도 되는 때: 버전 확인이 끝났고, 마을 소식·결산·상인 인사·레벨업·잔치·다른 창이 없을 때
function syncSpreadUndo() { if (!state?.penUndo && !$('spread-undo').hidden) $('spread-undo').hidden = true; }
function introQuiet(scene = false) { // scene: 장면 안에서 하는 말은 기다리는 창보다 먼저 (이미 떠 있는 창만 봄)
  // showcasePending·pendingLatest: 마을 소식을 닫고 다음 차례(700ms 뒤)를 기다리는 구경 창·새 버전 공고 — 그 틈에 끼어들지 않게
  return (scene || (versionChecked && !pendingUpdate && !showcasePending && !pendingLatest && !recapDue() && !levelUpShow)) && !updateNotice && !merchantNotice && !levelUpOpen && !partyNotice && !editing
    && $('confirm-pop').hidden && $('thanks').hidden && $('showcase').hidden && !bigOpen();
}
// 😣 답답한 목장·닭장 안내: 화면을 열 때(새로고침마다) 종류마다 한 번씩 — 소 목장 창, 닭장 창을 따로 (닫으면 다음 것)
// '보러 가기'를 누르면 그 건물을 볼 시간을 두고 다음 창
const penStressShown = new Set();
let penStressHold = 0;
function maybePenStress() {
  if (!state?.decorUp) return;
  const now = performance.now();
  if (now < 4000 || now < penStressHold || !introQuiet()) return; // 켜자마자 뜨는 다른 알림(마을 소식·결산·상인 등)이 먼저
  for (const id of PEN_STRESS_KINDS) {
    if (penStressShown.has(id)) continue;
    penStressShown.add(id);
    const list = (state.decor || []).filter((d) => d.id === id && state.decorUp?.[d.uid]?.mood === 'stress');
    if (list.length) return void showPenStress(id, list);
  }
}
const PEN_STRESS_KINDS = ['cow-pen', 'chicken-coop'];
async function showPenStress(id, list) {
  const m = state.penMood || { stress: 0.8, calm: 1.15 }, down = Math.round((1 - m.stress) * 100), up = Math.round((m.calm - 1) * 100);
  const pen = id === 'cow-pen', key = pen ? 'pen' : 'coop';
  // 머리 그림: 화난 소 / 화난 닭 (/assets/guide/<pen|coop>-angry.webp)
  // 예시 칸 그림: 가운데가 그 건물 (목장 2×2 · 닭장 1×1), 둘레는 🐄🐔 목장·닭장 / 🌸🌳🪵🟫 꾸민 칸 / 빈칸 풀밭
  const cell = (c, me) => `<span class="${me ? 'me' : c ? '' : 'grass'}">${c}</span>`;
  const penGrid = (side, cls) => `<div class="ps-grid four ${cls}">${cell('')}${cell(side[0])}${cell(side[1])}${cell('')}${cell(side[2])}<span class="me big">🐄</span>${cell(side[3])}${cell(side[4])}${cell(side[5])}${cell('')}${cell(side[6])}${cell(side[7])}${cell('')}</div>`;
  const coopGrid = (side, cls) => `<div class="ps-grid ${cls}">${cell('')}${cell(side[0])}${cell('')}${cell(side[1])}${cell('🐔', true)}${cell(side[2])}${cell('')}${cell(side[3])}${cell('')}</div>`;
  const kase = (bad) => {
    const grid = pen ? penGrid(bad ? ['🐔', '🐄', '🐄', '🐔', '🐔', '🐄', '', ''] : ['🌸', '🌳', '', '🪵', '🟫', '', '🌸', ''], bad ? 'bad' : 'good')
      : coopGrid(bad ? ['🐔', '🐄', '🐔', ''] : ['🌸', '', '🪵', ''], bad ? 'bad' : 'good');
    return `<div class="ps-case">${grid}<b>${bad ? `😣 ${t('답답해요')}` : `🌿 ${t('편안해요')}`}</b><span class="muted">${bad ? t('세 변 이상 목장·닭장 · 생산 −{p}%', { p: down }) : t('둘레 절반 이상을 꾸밈 · 생산 +{p}%', { p: up })}</span></div>`;
  };
  const body = `<div class="ps-intro">
    <img class="ps-hero" src="/assets/guide/${key}-angry.webp" alt="">
    <p>${pen ? t('소 목장 {n}곳이 세 변 이상 목장·닭장으로 바싹 막혀 있어요. 소들이 답답해서 우유를 덜 만들어요.', { n: list.length }) : t('닭장 {n}곳이 세 변 이상 목장·닭장으로 바싹 막혀 있어요. 닭들이 답답해서 비료를 덜 만들어요.', { n: list.length })}</p>
    <div class="ps-ex">${kase(true)}${kase(false)}</div>
    <p class="muted">${t('두 변 이상 트여 있으면 답답하지 않아요. 둘레에 꽃·나무·장식·길·울타리를 두면 동물들이 더 신나게 일해요.')}</p>
  </div>`;
  const pick = await confirmBox({
    title: pen ? t('😣 소들이 답답해해요') : t('😣 닭들이 답답해해요'),
    body, wide: true,
    buttons: [['fix', `🪄 ${t('한 번에 풀기')}`, 'go'], ['go', `🔍 ${t('보러 가기')}`, 'alt'], ['later', t('나중에'), 'alt']],
  });
  if (pick === 'fix') { penStressShown.add('cow-pen').add('chicken-coop'); return void penReliefFlow(); } // 한 번에 풀면 다음 창은 필요 없음
  if (pick !== 'go') return;
  penStressHold = performance.now() + 8000; // 그 건물을 볼 시간
  scene.focusDecor?.(list[0].uid);
}
// 🪄 답답함 한 번에 풀기 (간격 띄우기): 화면이 꾸미기 규칙으로 가까운 빈자리를 찾아(scene.penSpreadPlan) 맵에 옮길 자리(반투명 건물 + 화살표)와
// 둘 데가 없어 보관함에 넣을 것(📦)을 미리 보여 주고, 전후 생산을 보여 준 뒤 확인하면 서버가 한꺼번에 옮김. 옮긴 뒤엔 ↩ 되돌리기 띠
async function penReliefFlow() {
  const plan = scene.penSpreadPlan?.();
  if (!plan || (!plan.moves.length && !plan.store.length)) return void toast(t('답답한 목장·닭장이 없어요'));
  const r = await actResult({ type: 'penSpread', ...plan, dry: true });
  if (!r?.ok) return;
  scene.spreadPreview = plan;
  scene.reliefMarks = new Set(plan.store);
  scene.focusDecor?.((plan.moves[0] || { uid: plan.store[0] }).uid);
  const stored = [r.storedPens && t('소 목장 {n}곳', { n: r.storedPens }), r.storedCoops && t('닭장 {n}곳', { n: r.storedCoops })].filter(Boolean).join(' · ');
  const row = (icon, name, a, b) => a || b ? `<li>${icon} ${name} <b>${fmt(a)}</b> → <b class="${b >= a ? 'up' : 'down'}">${fmt(b)}</b> <span class="muted">${t('시간당')}</span></li>` : '';
  const lead = r.moved ? t('목장·닭장 {n}곳을 가까운 빈자리로 옮겨 간격을 띄워요. 맵에 옮길 자리를 미리 보여 드렸어요.', { n: r.moved }) : t('둘 만한 빈자리가 없어요.');
  const pick = await confirmBox({
    title: t('🪄 답답함 한 번에 풀기'),
    body: `<div class="pr-intro">
      <p>${lead}</p>
      ${stored ? `<p>${t('둘 자리가 없는 {who}은 보관함에 넣어요 📦 — 증축 레벨은 그대로 남아요.', { who: stored })}</p>` : ''}
      <p>${r.stressAfter ? t('답답한 곳 {a}곳 → {b}곳', { a: r.stressBefore, b: r.stressAfter }) : t('답답한 곳 {a}곳이 모두 풀려요.', { a: r.stressBefore })}</p>
      <ul class="pr-rate">${row('🥛', t('우유'), r.before.milk, r.after.milk)}${row('🧪', t('비료'), r.before.fert, r.after.fert)}</ul>
      <p class="muted">${t('옮긴 뒤 마음에 안 들면 ↩ 되돌리기로 원래대로 돌릴 수 있어요.')}</p>
    </div>`,
    buttons: [['ok', `🪄 ${t('간격 띄워 옮기기')}`, 'go'], ['cancel', t('취소'), 'alt']],
  });
  scene.spreadPreview = null;
  scene.reliefMarks = null;
  if (pick !== 'ok') return;
  const done = await actResult({ type: 'penSpread', ...plan });
  if (done?.ok) showSpreadUndo(done);
}
// ↩ 되돌리기 띠: 옮긴 직후 화면 아래에 1분 동안 (서버가 다시 켜지면 되돌릴 기록이 사라지므로 그때도 숨김)
function showSpreadUndo(r) {
  const el = $('spread-undo');
  el.innerHTML = `<span>${r.stored ? t('🪄 {n}곳을 옮기고 {m}곳을 보관함에 넣었어요', { n: r.moved, m: r.stored }) : t('🪄 {n}곳을 옮겼어요', { n: r.moved })}</span>
    <button type="button" class="pbtn mini alt" data-su="undo">↩ ${t('되돌리기')}</button><button type="button" class="su-x" data-su="close" aria-label="${t('닫기')}">✕</button>`;
  el.hidden = false;
  clearTimeout(el.timer);
  el.timer = setTimeout(() => { el.hidden = true; }, 60_000);
}
$('spread-undo').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-su]'), el = $('spread-undo');
  if (!b) return;
  el.hidden = true;
  if (b.dataset.su !== 'undo') return;
  const r = await actResult({ type: 'undoPenSpread' });
  if (r?.ok) toast(t('↩ 원래 자리로 되돌렸어요'));
});
// ✨ 특등급 재배 안내: 햇빛이나 물이 처음 넘치게(premium.min) 쌓였을 때 한 번 — 안내를 본 적 없고 아직 아무 밭에도 안 켠 사람만
const PREMIUM_SEEN = 'premiumIntro';
function maybePremiumIntro() {
  const s = state, P = s?.premium;
  if (!P || localStorage.getItem(PREMIUM_SEEN)) return;
  if (P.fields?.some(Boolean)) return void localStorage.setItem(PREMIUM_SEEN, '1'); // 이미 알고 켠 사람
  if (Math.max(s.res.sun || 0, s.res.water || 0) < P.min) return;
  if (performance.now() < 5000 || !introQuiet()) return; // 켜자마자 뜨는 다른 알림이 먼저
  showPremiumIntro();
}
async function showPremiumIntro() {
  const s = state, P = s.premium;
  localStorage.setItem(PREMIUM_SEEN, '1');
  const k = (s.res.sun || 0) >= (s.res.water || 0) ? 'sun' : 'water', icon = k === 'sun' ? '☀️' : '💧', name = t(k === 'sun' ? '햇빛' : '물');
  const ex = (s.crops || []).filter((c) => !c.golden && c.cost?.[k] && (c.level || 1) <= s.level).at(-1); // 지금 심을 수 있는 가장 비싼 작물로 예를 듦
  const body = `<div class="pr-intro">
    <p>${t('{icon} {name}이 {n}개나 쌓였어요. 창고에 가만히 두기엔 아까운 양이에요 — 넘친 {name}을 듬뿍 먹여 ✨ 특등급 작물을 키워 볼까요?', { icon, name, n: fmt(s.res[k]) })}</p>
    <ul class="hup-list">
      <li>${t('🌾 <b>특등급 재배</b> 농기구를 들고 밭을 누르면, 그 밭에 새로 심는 씨앗마다 특등급으로 키워요')}</li>
      <li>${t('{icon} 햇빛·물 중 더 많이 쌓인 쪽을 씨앗 값의 {c}배 더 써요 — {min}개 아래로는 안 써서, 넘친 몫만 녹아요', { icon: '☀️💧', c: P.cost, min: fmt(P.min) })}</li>
      <li>${t('✨ 거두면 특등급 작물로 창고에 따로 쌓여요 · 밭에선 금빛으로 반짝여요')}</li>
      <li>${t('🪙 특등급은 팔면 보통의 ×{m} · 🍽️ 특등급만 찾는 미식가가 오면 그보다 더 쳐주고, 가끔 🎫 계절 티켓도 줘요', { m: P.mult })}</li>
      ${ex ? `<li>${t('예: {emoji} {crop} 한 칸에 {icon} {n}개를 더 쓰면 ✨ 특등급 {crop} 하나 — 팔면 🪙 {c}', { emoji: ex.emoji, crop: tr(ex.name), icon, n: fmt(ex.cost[k] * P.cost), c: fmt(ex.sell * P.mult) })}</li>` : ''}
    </ul></div>`;
  const pick = await confirmBox({
    title: t('✨ 특등급 재배에 도전해 볼까요?'),
    body, wide: true,
    buttons: [['go', `✨ ${t('첫 번째 밭에 켜 보기')}`, 'go'], ['later', t('나중에'), 'alt']],
  });
  if (pick === 'go') {
    const r = await actResult({ type: 'setFieldPremium', field: 0, on: true });
    if (r.ok) { const c = scene.plotCenter?.(5); if (c) scene.focusPoint(c.x, c.y); toast(t('✨ 첫 번째 밭 특등급 재배 켬 — 다른 밭은 특등급 재배 농기구로 켜요')); }
  } else toast(t('✨ 언제든 특등급 재배 농기구로 켤 수 있어요'), 5000);
}
function maybeGoddessIntro() {
  const s = state, d = s.decorCatalog.find((x) => x.id === 'goddess-statue');
  goddessBootTier ??= s.houseTier || 1;
  if (!d || goddessBootTier < (d.house || 1) || localStorage.getItem(GODDESS_SEEN) || s.goddess || s.inventory?.['goddess-statue'] > 0) return;
  if (performance.now() < 5000 || !introQuiet()) return; // 켜자마자 뜨는 다른 알림이 먼저
  showGoddessIntro();
}
async function showHouseUnlocks(tier) {
  const H = state.houseTiers?.find((h) => h.tier === tier), ids = H?.unlocks || [];
  const items = ids.map((id) => state.decorCatalog.find((c) => c.id === id)).filter(Boolean);
  if (!items.length) return;
  // ⛲ 여신 조각상이 열렸으면 그 안내 창으로 (특전을 그림·예시로 — 목록 한 줄로는 지나치기 쉬움)
  if (items.some((d) => d.id === 'goddess-statue')) return showGoddessIntro(items.filter((d) => d.id !== 'goddess-statue'));
  const pick = await confirmBox({
    title: t('🏗️ 새 건물을 지을 수 있어요!'),
    body: `<p>${t('농가를 {t}단계로 증축해서 마을 목수들이 새 건물을 지어 줄 수 있게 되었어요.', { t: tier })}</p>
      <ul class="hu-list">${items.map((d) => `<li><img src="${decorThumb(d.id).src}" alt=""><span><b>${tr(d.name)}</b> <small>${d.cost.toLocaleString()}🪙</small><br><span class="muted">${tr(d.perk || '')}</span></span></li>`).join('')}</ul>`,
    buttons: [['go', `🔨 ${t('지으러 가기')}`, 'go'], ['later', t('나중에'), 'alt']],
  });
  if (pick === 'go') goTo({ to: 'decor', id: items[0].id }, {});
}
// 🛏️ 단골이 다락 손님방에 묵으러 오면: 화면을 처음 볼 때 그 이웃이 인사 (손님마다 한 번)
const GUEST_HELLO = 'ai-farm-guest-hello';
function maybeGuestHello() {
  const g = state.guest;
  if (!g || document.visibilityState !== 'visible' || !localStorage.getItem(GUEST_ROOM_SEEN)) return; // 손님방 안내가 먼저
  const key = `${g.name}:${Math.round((Date.now() + g.leftIn) / 60_000)}`; // 이 손님이 떠나는 때(분)로 한 번만
  if (localStorage.getItem(GUEST_HELLO) === key) return;
  if (performance.now() < 5000 || !introQuiet()) return;
  localStorage.setItem(GUEST_HELLO, key);
  showGuestHello(g);
}
function showGuestHello(g) {
  const v = VILLAGERS[g.name], el = $('thanks'), pool = GUEST_LINES[g.name] || v?.lines;
  const line = pool ? pool[Math.floor(Math.random() * pool.length)] : '오늘은 다락 손님방에서 쉬어 갈게요.';
  el.innerHTML = `<div class="card special guest-hello" title="${t('클릭해서 닫기')}">
    <div class="person">${villagerFace(v, tr(g.name))}</div>
    <div class="body">
      <div class="who">${tr(g.name)} · 🛏️ ${t('다락 손님방에 묵으러 왔어요')}</div>
      <div class="say">${t(line)}</div>
      <div class="t-heart">${t('{t} 머물러요 · 게시판에 부탁을 하나 붙여 두었어요 · 머무는 동안엔 두 배로 가까워져요', { t: mins(g.leftIn) })}</div>
    </div></div>`;
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.hidden = false;
  thanksTimer = setTimeout(closeThanks, 9000);
}
// ⛏️ 발굴지 안내: 처음 놓았을 때(편집을 마친 뒤) 촌장 할아버지가 세 장면으로 · 첫 조각엔 구덩이 위 말풍선(scene.digHint) · 첫 복원엔 카드에 한 줄
const DIG_INTRO_SEEN = 'ai-farm-dig-intro-seen', DIG_SHARD_SEEN = 'ai-farm-dig-shard-seen';
function maybeDigIntro() {
  if (localStorage.getItem(DIG_INTRO_SEEN) || !state.decor?.some((d) => d.id === 'dig-site') || !introQuiet()) return;
  localStorage.setItem(DIG_INTRO_SEEN, '1');
  const step = (pic, head, line) => `<li><span class="di-pic">${pic}</span><span><b>${head}</b><br><span class="muted">${line}</span></span></li>`;
  const relic = (id) => `<img src="/assets/relics/${id}.webp" alt="">`;
  confirmBox({
    title: t('⛏️ 고대 유적 발굴을 시작했어요!'),
    body: `<div class="dig-intro"><img class="di-site" src="/assets/props/dig-site.webp" alt="">
      <p class="guest-intro">${t('허허, 이 땅 밑에 옛 마을이 잠들어 있었구먼! 천천히 파 보세나.')} <span class="muted">— ${t('촌장 할아버지')}</span></p>
      <ol class="di-steps">
        ${step('⛏️', t('Claude 가 일하는 동안 삽이 모여요'), t('일한 15분마다 한 자루씩, 40자루까지 모여요'))}
        ${step(relic('seed-jar'), t('쪽지를 보고 유물을 찾아요'), t('유물은 쪽지에 그려진 모양 그대로 묻혀 있어요'))}
        ${step(`${relic('sun-disc')}${relic('golden-sickle')}`, t('복원한 유물은 진열대에 올라요'), t('유물마다 농장을 조금씩 도와줘요 — 계절마다 새 유물이 묻혀 있어요'))}
      </ol></div>`,
    buttons: [['book', `📖 ${t('유물 도감 보기')}`, ''], ['ok', t('좋아요'), 'go']],
  }).then((v) => { if (v === 'book') openRelicBook(); });
}
// 🗺️ 발굴지를 짓기 전에 지도를 얻으면(레벨 24부터) 촌장 할아버지가 나와 잘 모아 두라고 한마디 — 얻을 때마다, 인사를 들은 장수까지는 다시 안 함
const MAP_KEEP_SEEN = 'ai-farm-map-keep';
function maybeMapKeep() {
  const X = state.expedition, n = X?.maps || 0, seen = +localStorage.getItem(MAP_KEEP_SEEN) || 0;
  if (!X?.early || n <= seen || performance.now() < mapShowUntil || document.visibilityState !== 'visible' || performance.now() < 5000 || !introQuiet() || !$('card-draw').hidden || !$('merchant-shop').hidden) return;
  const lv = decorOf('dig-site')?.level || 28; localStorage.setItem(MAP_KEEP_SEEN, String(n)); clearTimeout(thanksTimer); sfx.tada?.();
  chiefKeep($('thanks'), { n, first: !seen, lv, ready: state.level >= lv, close: closeThanks, tap: () => sfx.plant?.() });
}
// 🗺️ 보물지도 안내: 유물 조각을 하나라도 주웠거나 모아 둔 지도가 있으면, 촌장 할아버지가 찾아와 낡은 지도를 건넴 (미루면 유물 도감에서 언제든)
// 대답을 들어야 '봤음'으로 적음: 뒤에 있던 탭에서 떴거나 대답 전에 새로고침해도 다음에 다시 찾아옴
const MAP_INTRO_SEEN = 'ai-farm-chief-map-answered';
let mapIntroShown = false;
function maybeMapIntro() {
  if (mapIntroShown || document.visibilityState !== 'visible' || localStorage.getItem(MAP_INTRO_SEEN) || !state.expedition?.guide || state.expedition.run || expUi.open || relicBook || performance.now() < 5000 || !introQuiet()) return;
  mapIntroShown = true; clearTimeout(thanksTimer);
  const answered = (f) => () => { localStorage.setItem(MAP_INTRO_SEEN, '1'); f(); };
  chiefInvite($('thanks'), { maps: state.expedition.maps, close: closeThanks, tap: () => sfx.plant?.(), go: answered(() => expUi.start(true)), later: answered(() => toast(t('🗺️ 지도는 유물 도감에 끼워 두겠네. 마음이 내키면 펼쳐 보게!'), 5000)) });
}
// 🌊 물레방아를 처음 세웠을 때(편집을 마친 뒤): 바퀴 앞에 물길 → 밭 울타리까지. 물길 붓으로 바로
const WHEEL_INTRO_SEEN = 'ai-farm-wheel-intro-seen';
function maybeWheelIntro() {
  if (localStorage.getItem(WHEEL_INTRO_SEEN) || !state.decor?.some((d) => d.id === 'waterwheel') || !introQuiet()) return;
  localStorage.setItem(WHEEL_INTRO_SEEN, '1');
  const W = state.wheel || {}, n = W.fields?.length || 0, p = Math.round((state.wheelFx?.yield || 0.2) * 100);
  const step = (pic, head, line) => `<li><span class="di-pic">${pic}</span><span><b>${head}</b><br><span class="muted">${line}</span></span></li>`;
  confirmBox({
    title: t('🌊 물레방아를 세웠어요!'),
    body: `<div class="dig-intro"><img class="di-site" src="/assets/props/waterwheel-icon.webp" alt="">
      <p class="guest-intro">${t('물길만 이어 주면 바퀴가 밤낮없이 밭에 물을 대 줄 걸세.')} <span class="muted">— ${t('촌장 할아버지')}</span></p>
      <ol class="di-steps">
        ${step('💧', t('바퀴 앞 칸에 물길을 대요'), W.on ? t('바퀴가 돌고 있어요') : t('물길 붓으로 칠하면 바퀴가 돌기 시작해요'))}
        ${step('🌾', t('물길을 밭 울타리까지 이어요'), n ? t('지금 밭 {n}곳에 물이 닿아요 — 수확 +{p}%', { n, p }) : t('물이 닿은 밭은 모두 수확 +{p}% · 갈래를 나눠도 돼요', { p }))}
      </ol></div>`,
    buttons: [['brush', `🌊 ${t('물길 칠하러 가기')}`, ''], ['ok', t('좋아요'), 'go']],
  }).then((v) => { if (v === 'brush') { goTo({ to: 'tools' }, {}); setGhost({ brush: 'water' }); } });
}
// 📮 심부름센터 안내 (촌장 할아버지): ① 짓기 — Lv.18 이상이고 특등급 주문을 받아 본 적 있으며 지금 게시판에 특등급 주문이 없을 때
// (업데이트한 사람은 바로, 새로 하는 사람은 Lv.18 뒤 첫 특등급 주문을 납품하고 다음 손님을 기다릴 때) ② 쓰기 — 처음 지은 뒤(편집을 마친 뒤)
const ERRAND_BUILD_SEEN = 'ai-farm-errand-build-seen', ERRAND_USE_SEEN = 'ai-farm-errand-use-seen';
function maybeErrandIntro() {
  const s = state, E = s?.errand, d = s?.decorCatalog?.find((x) => x.id === 'errand-center');
  if (!E || !d || !introQuiet() || performance.now() < 5000) return;
  const built = s.decor.some((x) => x.id === 'errand-center');
  const step = (pic, head, line) => `<li><span class="di-pic">${pic}</span><span><b>${head}</b><br><span class="muted">${line}</span></span></li>`;
  const chief = (line) => `<p class="guest-intro">${t(line)} <span class="muted">— ${t('촌장 할아버지')}</span></p>`;
  if (built) {
    if (localStorage.getItem(ERRAND_USE_SEEN)) return;
    localStorage.setItem(ERRAND_USE_SEEN, '1'); localStorage.setItem(ERRAND_BUILD_SEEN, '1');
    const louis = VILLAGERS['미식가 루이']?.img;
    return void confirmBox({
      title: t('📮 심부름센터를 지었어요!'),
      body: `<div class="dig-intro"><img class="di-site er-pic" src="/assets/portraits/errand.webp" alt="">
        ${chief('저 녀석이 동네를 훤히 꿰고 있지. 누굴 데려올지만 정하게나.')}
        <ol class="di-steps">
          ${step('🎲', t('아무나 부르기'), t('코인을 내면 특등급 주문을 낼 이웃이 바로 와요'))}
          ${step(louis ? `<img src="/assets/portraits/${louis}.webp" alt="">` : '🧐', t('골라 부르기'), t('그 이웃이 좋아하는 특등급 작물 {n}개를 함께 보내요', { n: E.gift }))}
          ${step('🍖', t('동물 돌봄'), t('하루 한 번 동물들에게 간식을 돌려요'))}
        </ol></div>`,
      buttons: [['open', `📮 ${t('심부름센터 열기')}`, ''], ['ok', t('좋아요'), 'go']],
    }).then((v) => {
      const c = v === 'open' && state.decor.find((x) => x.id === 'errand-center');
      if (c) { workCardId = 'errand-center'; workCardUid = c.uid; renderWorkCard(innerWidth / 2 - 160, innerHeight / 2 - 100); }
    });
  }
  if (localStorage.getItem(ERRAND_BUILD_SEEN) || s.level < (d.level || 0) || !E.seen || E.busy) return;
  localStorage.setItem(ERRAND_BUILD_SEEN, '1');
  confirmBox({
    title: t('📮 마을에 심부름센터가 생겼어요!'),
    body: `<div class="dig-intro"><img class="di-site er-pic" src="/assets/props/errand-center.webp" alt="">
      ${chief('발 빠른 심부름꾼이 마을에 왔다네. 특등급 손님을 기다리기 지루하면 부탁해 보게.')}
      <ol class="di-steps">
        ${step('🔨', t('꾸미기 건축물 탭에서 지어요'), t('{c}🪙 · 3×3 칸', { c: fmt(d.cost) }))}
        ${step('📮', t('건물을 누르면 손님을 불러와요'), t('특등급 주문을 낼 이웃이 바로 게시판에 와요'))}
      </ol></div>`,
    buttons: [['go', `🔨 ${t('지으러 가기')}`, 'go'], ['later', t('나중에'), 'alt']],
  }).then((v) => { if (v === 'go') goTo({ to: 'decor', id: 'errand-center' }); });
}
// 🏡 사계절 온실텃밭을 처음 씌웠을 때: 무엇이 좋은지 지금 계절 작물로 보여 줌 (옮길 때는 토스트만)
const ghCount = () => (state.greenhouses || []).length;
function showGreenhouseIntro() {
  const fx = state.ghFx, open = state.crops.filter((c) => !c.golden && c.level <= state.level);
  const off = open.filter((c) => !c.season).slice(-2), on = open.filter((c) => c.season);
  const names = (list) => list.map((c) => `${c.emoji} ${tr(c.name)}`).join(' · ');
  const step = (pic, head, line) => `<li><span class="di-pic">${pic}</span><span><b>${head}</b><br><span class="muted">${line}</span></span></li>`;
  confirmBox({
    title: t('🏡 사계절 온실텃밭을 씌웠어요!'),
    body: `<div class="dig-intro"><img class="di-site gh-pic" src="/assets/props/greenhouse.webp" alt="">
      <p class="guest-intro">${t('유리 지붕 아래는 철을 모른다네. 계절 밖 작물도 여기선 제철처럼 여물지.')} <span class="muted">— ${t('촌장 할아버지')}</span></p>
      <ol class="di-steps">
        ${off.length ? step(off.at(-1).emoji, t('제철이 아닌 작물은 수확 ×{x}', { x: 1 + fx.yield }), t('지금 심기 좋은 작물: {list}', { list: names(off) })) : ''}
        ${on.length ? step('🌟', t('제철 작물은 {p}% 빨리 자라요', { p: Math.round(fx.grow * 100) }), t('지금 제철: {list}', { list: names(on) })) : ''}
        ${step('🔁', t('계절이 바뀌면 옮겨 보세요'), t('꾸미기에서 온실을 들고 씌운 밭을 누른 뒤, 다른 밭을 누르면 공짜로 옮겨요'))}
      </ol></div>`,
    buttons: [['ok', t('좋아요'), 'go']],
  });
}
// 🛏️ 농가 3단계로 증축한 순간: 다락 손님방 안내
const GUEST_ROOM_SEEN = 'ai-farm-guest-room-seen';
// 🛏️ 증축 잔치 화면 안의 다락 손님방 소식 (보여 주면 따로 안내 창은 안 띄움)
function guestRoomUnlock() {
  localStorage.setItem(GUEST_ROOM_SEEN, '1');
  const friends = (state.regulars || []).some((r) => r.hearts > 0);
  return `<div class="guest-unl"><div class="guest-house small"><img src="/assets/buildings/house-farm-3.webp" alt=""><span class="gh-pin">🛏️</span></div>
    <div><b>${t('이제 다락방에 손님이 가끔 찾아와요.')}</b><br><span class="muted">${t(friends ? '친해진 이웃이 하룻밤 묵어 가며 부탁을 하나 들고 와요.' : '주문을 납품해 이웃과 친해지면 찾아오기 시작해요.')}</span></div></div>`;
}
function showGuestRoomIntro() {
  const s = state, friends = (s.regulars || []).some((r) => r.hearts > 0);
  localStorage.setItem(GUEST_ROOM_SEEN, '1');
  confirmBox({
    title: t('🏠 농가를 3단계로 증축하셨군요!'),
    body: `<div class="guest-house"><img src="/assets/buildings/house-farm-3.webp" alt=""><span class="gh-pin">🛏️</span></div>
      <p class="guest-intro"><b>${t('이제 다락방에 손님이 가끔 찾아와요.')}</b></p>
      <p class="muted guest-intro">${t(friends ? '친해진 이웃이 하룻밤 묵어 가며 부탁을 하나 들고 와요.' : '주문을 납품해 이웃과 친해지면 찾아오기 시작해요.')}</p>`,
    buttons: [['ok', t('좋아요'), 'go']],
  });
}
// 🛏️ 증축 잔치를 그냥 닫았거나(Esc) 새로고침했어도: 농가가 손님방 단계면 한 번은 알려 줌 (손님 인사보다 먼저)
// 화면을 켤 때 이미 3단계였던 사람만 (이 화면에서 증축하면 잔치 화면 안에 소식이 함께 나옴)
let guestBootTier = null;
function maybeGuestRoomIntro() {
  guestBootTier ??= state.houseTier || 1;
  if (guestBootTier < (state.guestTier || 3) || localStorage.getItem(GUEST_ROOM_SEEN)) return;
  if (performance.now() < 5000 || !introQuiet()) return;
  showGuestRoomIntro();
}
// 🎉 레벨이 오른 순간: 이번 레벨에 열린 것을 카드로 (🎁 다음 레벨 창과 같은 카드). 여러 레벨을 한꺼번에 올랐으면 지금 레벨 것만.
// 다른 창(확인 창·알림·잔치)이 떠 있으면 닫힌 뒤에. 증축이 열리는 레벨은 이 창을 닫은 뒤 마을 잔치
// 🌟 레벨업 축하: 가운데에 금빛 배지(Lv.N)가 빛살·퍼지는 고리·금가루와 함께 톡 튀어나왔다가 위 레벨 글자로 날아가 꽂힘.
// 마을 잔치(주민·폭죽)와 다른, 짧은 혼자만의 축하 (약 1.5초 뒤 레벨업 창). 움직임 줄이기 설정이면 레벨 글자만 반짝
function levelUpFx(n) {
  return new Promise((done) => {
    const lv = $('level').offsetWidth ? $('level') : document.querySelector('header.hud'), r = lv.getBoundingClientRect(); // 위쪽 메뉴를 접었으면 작은 팻말로
    const glow = () => { lv.classList.remove('lv-glow'); void lv.offsetWidth; lv.classList.add('lv-glow'); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { glow(); return done(); }
    sfx.levelUp();
    const gl = Array.from({ length: 36 }, (_, k) => {
      const a = (k / 36) * Math.PI * 2 + Math.random() * 0.3, d = 120 + Math.random() * 170;
      return `<i class="gl${k % 3 ? '' : ' star'}" style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d * 0.8)}px;--s:${(5 + Math.random() * 7).toFixed(1)}px;--d:${(0.1 + Math.random() * 0.2).toFixed(2)}s"></i>`;
    }).join('');
    const el = document.createElement('div');
    el.className = 'lvfx';
    el.innerHTML = `<div class="rays"></div><div class="ring"></div>${gl}
      <div class="badge" style="--tx:${Math.round(r.left + r.width / 2 - innerWidth / 2)}px;--ty:${Math.round(r.top + r.height / 2 - innerHeight / 2)}px"><span><small>${t('레벨 업!')}</small>Lv.${n}</span></div>`;
    document.body.appendChild(el);
    setTimeout(glow, 1600);
    setTimeout(done, 1500);
    setTimeout(() => el.remove(), 1900);
  });
}
// 한 번에 여러 레벨이 올랐거나 닫아 둔 사이 올랐으면(levelUpFrom < n) 그 사이 열린 것을 서버에서 모아 옴
let levelUpShow = 0, levelUpFrom = 0, levelUpOpen = false;
async function maybeLevelUp() {
  if (!levelUpShow || levelUpOpen || !$('confirm-pop').hidden || !$('thanks').hidden || !$('showcase').hidden) return;
  const n = levelUpShow, from = levelUpFrom || n;
  levelUpShow = 0; levelUpFrom = 0;
  localStorage.setItem(LV_SEEN, n);
  let opened = state.level === n ? state.levelOpened || [] : [];
  if (from < n) {
    levelUpOpen = true; // 받아 오는 동안 다시 들어오지 않게
    const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'levelOpened', from, to: n }) }).then((x) => x.json()).catch(() => null);
    levelUpOpen = false;
    if (r?.ok && r.list) opened = r.list;
  }
  const away = from < n ? `<p class="lv-next">${t('Lv.{a}부터 Lv.{n}까지 오르는 동안 열린 것들이에요', { a: from, n })}</p>` : '';
  const cards = away + levelUpBody(opened, false, from < n);
  if (!cards) return void toast(t('🎉 농장 레벨 {n} 달성! 선물이 도착했어요 🎁', { n }));
  // 🗺️ 바로 다음 레벨에 개척지가 열리면 한 줄 예고 (맵엔 그 전까지 팻말이 없어 안개만 보임)
  const nf = state.level === n && (state.nextPreview || []).find((u) => u.kind === 'frontier');
  const nextFrontier = nf ? `<p class="lv-next">${t('🔭 다음 Lv.{n}: {emoji} {name} 개척지 — 맵 끝 안개 너머 땅을 넓힐 수 있어요', { n: n + 1, emoji: nf.emoji, name: tr(nf.name) })}</p>` : '';
  const fz = opened.find((u) => u.kind === 'frontier');
  levelUpOpen = true; await levelUpFx(n); levelUpOpen = false; // 🌟 축하 배지 먼저
  // 🏠 증축이 열리는 레벨(마을 잔치)이면 카드를 잔치 화면 안에 넣어 한 화면으로 (따로 뜨면 두 번 닫아야 함)
  const h = state.houseNext;
  if (state.level === n && !fz && h && n >= h.level && !localStorage.getItem(`houseParty:${h.tier}`)) {
    localStorage.setItem(`houseParty:${h.tier}`, '1');
    return showVillageParty('open', h.tier, `${levelUpBody(opened, true)}${nextFrontier}`); // 증축 카드는 잔치 화면 단추가 대신
  }
  levelUpOpen = true;
  const pick = await confirmBox({
    title: t('🎉 농장 Lv.{n} 달성!', { n }),
    body: `${cards}${nextFrontier}`,
    buttons: [['ok', opened.some(isMajorUnlock) ? t('나중에') : t('좋아요'), opened.some(isMajorUnlock) ? 'alt' : 'go']],
    wide: opened.some(isMajorUnlock),
  });
  levelUpOpen = false;
  if (pick?.startsWith('go:')) { await lvGo(pick.slice(3)); return void maybeHouseParty(); } // ✨ 큰 해금 바로 가기
  // 🗺️ 이 레벨에 개척지가 열렸으면 맵 끝 팻말로 한 번 데려가 보여 줌 (위·옆 끝은 평소 화면 밖이라 잘 모름)
  if (fz && state.level === n) {
    scene.focusFrontier?.(fz.id, { lift: true });
    await new Promise((r) => setTimeout(r, 1300)); // 화면이 팻말에 닿은 뒤
    await frontierIntro(fz.id);
  }
  maybeHouseParty();
}
// 농장 레벨이 증축 문턱을 넘으면 (단계마다 한 번만) 잔치. 다른 알림이 떠 있으면 다음에
function maybeHouseParty() {
  const h = state?.houseNext;
  if (levelUpShow || levelUpOpen) return; // 🎉 레벨 카드 창을 먼저
  if (!h || state.level < h.level || !$('thanks').hidden || localStorage.getItem(`houseParty:${h.tier}`)) return;
  localStorage.setItem(`houseParty:${h.tier}`, '1');
  showVillageParty('open', h.tier);
}
$('thanks').addEventListener('click', (e) => {
  // 어두워진 바깥을 누름: 뒤는 안 눌리고 말만 닫힘. 막 떠오르는 중이면 다른 것을 누르려던 것이라 그대로 둠 · 촌장 말은 다음 말로 (고를 단추가 나오면 그대로)
  const el = $('thanks'), card = el.firstElementChild, outside = e.target === el;
  if (outside && el.getAnimations().some((a) => a.animationName === 'thanks-dim' && a.playState === 'running')) return;
  if (outside && card?.matches('.chief-map:not(.flea-sheet)')) return void card.onclick?.(e);
  if (partyNotice) {
    if (partyNotice === 'open') {
      const lg = e.target.closest('[data-lvgo]');
      if (lg) { partyNotice = null; closeThanks(); lvGo(lg.dataset.lvgo); return; } // ✨ 잔치 화면의 큰 해금 바로 가기
      if (e.target.closest('[data-party="go"]')) { partyNotice = null; closeThanks(); workCardId = 'bld:house'; workCardUid = null; renderWorkCard(innerWidth / 2 - 170, innerHeight / 2); return; }
      if (!e.target.closest('[data-party="later"]')) return;
    }
    const done = partyNotice === 'done', later = partyNotice === 'open';
    partyNotice = null;
    closeThanks();
    // '나중에': 농가가 어디 있는지 한 번 보여 줌 (지붕 위 ⬆ 를 누르면 증축)
    if (later) { scene.focusHouse?.(); toast(t('🏠 농가는 여기 있어요 — 언제든 농가를 눌러 증축할 수 있어요'), 5000); }
    if (done) setTimeout(() => showHouseUnlocks(partyTier), 350); // 잔치가 끝나면 새로 지을 수 있는 건물 안내
    return;
  }
  // 새 버전 알림: 새로고침 버튼만 새로고침, 나머지(나중에·바깥)는 닫기
  if (updateNotice) {
    if (e.target.closest('[data-update="reload"]')) return location.reload();
    if (e.target.closest('[data-update="install"]')) { updateNotice = false; closeThanks(); return installUpdate(); }
    if (e.target.closest('[data-update="copy-help"]')) {
      const text = t(UPDATE_HELP);
      return void navigator.clipboard?.writeText(text).then(() => toast(`📋 ${t('복사했어요 — Claude Code 에 붙여 넣어 주세요')}`), () => toast(text, 8000));
    }
    const scb = e.target.closest('[data-showcase]');
    if (scb) { updateNotice = false; closeThanks(); return openShowcase(SHOWCASES.find((x) => x.ver === scb.dataset.showcase)); } // 🎬 공고의 링크: 닫고 바로 구경
    if (!e.target.closest('[data-update="later"]')) return; // 공고문은 버튼으로만 닫음
    if (e.target.closest('[data-restored]')) actResult({ type: 'restoredSeen' });
    updateNotice = false;
    if (updateShowcase && (updateShowcase.mode === 'always' || !showcaseSeen(updateShowcase.e))) showcasePending = updateShowcase.e; // 공고를 닫으면 이어서 새 랜드마크 구경
    return closeThanks();
  }
  // 상인 도착 알림: 누르면 닫고 마차 쪽으로 화면을 옮김
  if (merchantNotice) return retireMerchantNotice(!outside);
  closeThanks();
});

// ---------- 떠돌이 상인 ----------
// 도착하면: 서버는 화면을 볼 때까지 기다림(최대 12시간). 화면이 보이면 어둡게 하고 상인이 인사, 10초 뒤(또는 누르면) 위쪽 '🛒 떠돌이 상인' 띠로 물러남. 누르면 마차 쪽으로 화면 이동
// 마차를 누르면: 창고 작물 ↔ 꾸미기·반려동물 교환 창
let merchantNotice = null, merchantOpen = false, merchantKey = '';
const decorOf = (id) => state.decorCatalog.find((d) => d.id === id);
const leftMin = (ms) => mins(Math.max(0, ms));
// 방치형이라 상인은 '화면을 볼 때까지' 기다림: 화면이 보이는 상태에서 처음 보여 줄 때 서버에 merchantSeen → 그때부터 머묾
let merchantSeenSent = null, merchantNoticeTimer = null;
const BASE_TITLE = document.title;
// 탭 제목: 농장을 뒤쪽 탭에 열어 두고 일해도 할 일이 보이게 — 상인 · 🧺 다 자란 칸 · 📋 납품할 수 있는 주문
let titleMerchant = false;
function updateTitle() {
  if (!state) return;
  const r = ripe(state), o = state.hasBoard ? (state.orders || []).filter((x) => x.ready).length : 0;
  const tags = [titleMerchant && t('🛒 상인이 왔어요'), r && `🧺${r}`, o && `📋${o}`].filter(Boolean).join(' ');
  const title = tags ? `${tags} · ${BASE_TITLE}` : BASE_TITLE;
  if (document.title !== title) document.title = title;
}
const merchantAcked = (m) => localStorage.getItem('ai-farm-merchant-seen') === String(m.id);
// 도착 알림: 이 상인을 아직 못 봤으면 (새로고침해도 한 번만), 화면이 보일 때만, 꾸미기·다른 인사 중엔 미룸
function maybeMerchantHello() {
  const m = state.merchant;
  if (m && m.seen && document.visibilityState === 'visible' && !merchantNotice && !updateNotice && !merchantAcked(m) && !editing && !bigOpen() && versionChecked && !pendingUpdate && !recapDue()) showMerchantNotice(m);
}
function renderMerchant() {
  const m = state.merchant, visible = document.visibilityState === 'visible';
  if (m && visible && !m.seen && merchantSeenSent !== m.id) {
    merchantSeenSent = m.id;
    // 응답 state 로 다시 그려짐 (남은 시간이 40분으로). 서버가 재시작 중이라 못 보냈으면 다음 그리기 때 다시 보냄
    actResult({ type: 'merchantSeen' }).then((r) => { if (!r.ok) merchantSeenSent = null; }, () => { merchantSeenSent = null; });
  }
  if (!m && merchantNotice) { merchantNotice = null; closeThanks(); }
  // 구석 띠: 상인이 있는 동안 계속 (남은 시간, 10분 남으면 반짝)
  const chip = $('merchant-chip');
  chip.hidden = !m || !m.seen;
  if (!chip.hidden) {
    const soon = m.leavesIn < 10 * 60000;
    chip.classList.toggle('soon', soon);
    paint(chip, `🛒<span class="bt"> ${t('떠돌이 상인')}</span><small>${soon ? t('곧 떠나요!') : t('{m} 남음', { m: leftMin(m.leavesIn) })}</small>`);
    chip.title = t('떠돌이 상인이 와 있어요 · 눌러서 마차로 가기');
  }
  // 다른 탭을 보고 있어도 탭 줄에서 보이게
  titleMerchant = !!(m && !merchantAcked(m));
  chip.classList.toggle('hey', titleMerchant);
  updateTitle();
  if (merchantOpen) renderMerchantShop();
}
function goToMerchant() {
  const w = scene.merchantSpot();
  if (w) scene.focusPoint(w.x, w.y - 14);
}
// 알림을 닫음(누름·10초 지남·Esc): 다시 안 띄우고 구석 띠로
function retireMerchantNotice(go) {
  if (!merchantNotice) return;
  clearTimeout(merchantNoticeTimer);
  localStorage.setItem('ai-farm-merchant-seen', String(merchantNotice));
  merchantNotice = null;
  closeThanks();
  if (go) goToMerchant();
  if (state) renderMerchant();
}
$('merchant-chip').addEventListener('click', goToMerchant);
document.addEventListener('visibilitychange', () => { if (state) renderMerchant(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && merchantNotice) retireMerchantNotice(false); });
function showMerchantNotice(m) {
  merchantNotice = m.id;
  const el = $('thanks');
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.innerHTML = `<div class="card" title="${t('클릭해서 구경하러 가기')}">
    <div class="person"><img src="/assets/portraits/traveling-merchant.webp" alt=""></div>
    <div class="body">
      <div class="who">🛒 ${t('떠돌이 상인')}</div>
      <div class="say">${t('안녕하신가, 농부 양반! 먼 데서 귀한 물건을 좀 가져왔지. 좋은 걸 팔지도 모르니 한번 구경해 보게나!')}${state?.goddess ? ` ${t('⛲ 여신 조각상 덕분에 이 마을엔 발길이 자주 닿는구먼!')}` : ''}</div>
      <div class="done">${m.seen - m.arrived > 2 * 60000 ? t('농장을 볼 때까지 기다려 줬어요. 지금부터 {m} 머물러요', { m: leftMin(m.leavesIn) }) : t('{m} 동안 머물러요', { m: leftMin(m.leavesIn) })}</div>
      <button class="pbtn go">${t('구경하러 가기')} ▶</button>
    </div></div>`;
  el.hidden = false;
  clearTimeout(merchantNoticeTimer);
  merchantNoticeTimer = setTimeout(() => retireMerchantNotice(false), 10000); // 안 눌러도 10초 뒤 구석 띠로
}
function openMerchantShop() {
  if (!state?.merchant) return;
  merchantOpen = true;
  merchantKey = '';
  renderMerchantShop();
}
function closeMerchantShop() {
  merchantOpen = false;
  $('merchant-shop').hidden = true;
}
// 창 틀(물건 목록)은 상인·교환 완료·언어가 바뀔 때만 새로 그림. 재고 숫자·교환 버튼·남은 시간은 제자리에서 바꿈
// (재고는 수확할 때마다 바뀌는데, 그때마다 창을 새로 그리면 나타나는 애니메이션이 다시 돌아 깜빡임)
function renderMerchantShop() {
  const m = state.merchant, el = $('merchant-shop');
  if (!m) { closeMerchantShop(); return; }
  const key = JSON.stringify([m.id, m.trades.map((tr) => tr.done), getLang()]);
  if (key !== merchantKey || el.hidden) {
    merchantKey = key;
    const trName = tr; // 아래 map 의 tr(교환)이 번역 함수 tr 을 가림
    const rows = m.trades.map((tr) => {
      if (tr.buy) { // 🧺 웃돈 매입: 이 작물을 넘기면 코인
        const [id] = Object.keys(tr.want), c = itemOf(id), x = state.merchantBuyMult || 2.5;
        return `<div class="mtrade buy${tr.premium ? ' premium' : ''}${tr.done ? ' done' : ''}">
        <img class="thumb" src="/assets/sprites/crop-${c?.premium || id}-4.svg" alt="">
        <div class="info"><b>🧺 ${t('{name} 웃돈 매입', { name: c ? `${c.emoji} ${trName(c.name)}` : id })}</b><small>${t('시세의 {x}배를 쳐 줄게요 — 받는 코인 {coins}🪙', { x, coins: fmt(tr.coins) })}</small>${tr.done ? '' : `<div class="want" data-k="${tr.k}"><span data-want="${id}"></span></div>`}</div>
        ${tr.done ? `<span class="sold">${t('팔았어요')}</span>` : `<button class="pbtn" data-trade="${tr.k}">${t('팔기')}</button>`}
      </div>`;
      }
      if (tr.ticket) { // 🎫 계절 티켓: 받으면 상단 계절을 눌러 원할 때 씀
        const want = Object.keys(tr.want).map((id) => `<span data-want="${id}"></span>`).join(' ');
        return `<div class="mtrade ticket${tr.done ? ' done' : ''}">
        <span class="thumb tk">🎫</span>
        <div class="info"><b>✨ ${t('계절 티켓')}</b><small>${t('한 장 쓰면 1시간 동안 고른 계절이 와요 — 상단 계절을 눌러 원할 때 써요')}${state.wish?.tickets ? ` · ${t('가진 티켓 {n}장', { n: state.wish.tickets })}` : ''}</small>${tr.done ? '' : `<div class="want" data-k="${tr.k}">${want}</div>`}</div>
        ${tr.done ? `<span class="sold">${t('교환 완료')}</span>` : `<button class="pbtn" data-trade="${tr.k}">${t('교환')}</button>`}
      </div>`;
      }
      if (tr.map) { // 🗺️ 특상품으로 가져온 보물지도
        const want = Object.keys(tr.want).map((id) => `<span data-want="${id}"></span>`).join(' ');
        return `<div class="mtrade special${tr.done ? ' done' : ''}">
        <img class="thumb" src="/assets/sprites/treasure-map.svg" alt="">
        <div class="info"><span class="m-rare">${t('✨ 아무한테나 안 꺼내는 특상품 — 특등급 작물하고만 바꿔요')}</span><b>✨ ${t('고대 보물지도')} ${'★'.repeat(tr.map)}${mapPlace(tr.theme)}</b><small>${state.expedition?.early && state.level < (decorOf('dig-site')?.level || 28) ? t('레벨 {n}에 발굴지를 지으면 펫들과 떠날 수 있어요', { n: decorOf('dig-site')?.level || 28 }) : t('펫들과 원정을 떠날 지도 한 장')}</small>${tr.done ? '' : `<div class="want" data-k="${tr.k}">${want}</div>`}</div>
        ${tr.done ? `<span class="sold">${t('교환 완료')}</span>` : `<button class="pbtn" data-trade="${tr.k}">${t('교환')}</button>`}
      </div>`;
      }
      const d = decorOf(tr.item);
      if (!d) return '';
      const th = decorThumb(d.id);
      const want = Object.entries(tr.want).map(([id]) => `<span data-want="${id}"></span>`).join(' ');
      const set = tr.special && state.themeSets?.find((x) => x.id === d.set); // ✨ 특상품: 어느 묶음의 것인지
      return `<div class="mtrade${tr.premium ? ' premium' : ''}${tr.special ? ' special' : ''}${tr.done ? ' done' : ''}">
        <img class="thumb" src="${th.src}" style="filter:${th.filter}" alt="">
        <div class="info">${tr.special ? `<span class="m-rare">${t('✨ 아무한테나 안 꺼내는 특상품 — 특등급 작물하고만 바꿔요')}</span>` : ''}${tr.premium ? `<span class="m-rare">${t('✨ 특등급 작물하고만 바꾸는 귀한 물건')}${tr.nth > 1 ? ` · ${t('{n}채째 (최대 {max}채)', { n: tr.nth, max: 5 })}` : ''}</span>` : ''}<b>${d.merchant ? '✨ ' : ''}${d.name}${d.season ? ` <span class="m-season ${d.season}">${t({ winter: '❄️ 겨울 한정', spring: '🌸 봄 한정', summer: '☀️ 여름 한정', autumn: '🍁 가을 한정' }[d.season])}</span>` : ''}</b><small>${d.perk || (set ? `${set.emoji} ${trName(set.name)} · ${t('상인이 아껴 둔 물건')}` : '')}</small>${tr.done ? '' : `<div class="want" data-k="${tr.k}">${want}</div>`}</div>
        ${tr.done ? `<span class="sold">${t('교환 완료')}</span>` : `<button class="pbtn" data-trade="${tr.k}">${t('교환')}</button>`}
      </div>`;
    }).join('');
    const spNow = m.trades.some((x) => x.special && !x.done); // ✨ 특상품을 가져왔으면 대사도
    setHtmlKeepScroll(el, `<div class="ms-card">
      <button class="close" title="${t('닫기')}">✕</button>
      <div class="ms-head"><img src="/assets/portraits/traveling-merchant.webp" alt=""><div>
        <b>🛒 ${t('떠돌이 상인')}</b>
        <div class="say">${spNow ? t('이번엔 아껴 둔 물건을 하나 꺼내 왔네. 아무한테나 보여 주는 게 아니야 — 특등급 작물이면 넘겨 주지') : t('코인은 됐네, 자네 창고의 작물이면 충분하지. 마음에 드는 게 있나?')}</div>
        <small class="muted"><span class="ms-left"></span> · ${t('받은 물건은 🔨 꾸미기 보관함으로')}</small>
      </div></div>
      <div class="ms-list">${rows}</div></div>`, { reset: el.hidden }); // 교환해서 다시 그릴 땐 보던 자리 그대로
    el.hidden = false;
  }
  // 바뀌는 부분만
  const nameOf = tr; // 아래 for 의 tr(교환)이 번역 함수 tr 을 가림
  el.querySelector('.ms-left').textContent = t('{m} 뒤에 떠나요', { m: leftMin(m.leavesIn) });
  for (const tr of m.trades) {
    if (tr.done) continue;
    let ready = true;
    for (const [id, n] of Object.entries(tr.want)) {
      const sp = el.querySelector(`.want[data-k="${tr.k}"] [data-want="${id}"]`);
      const have = state.stock[id] || 0, c = itemOf(id);
      if (have < n) ready = false;
      if (!sp) continue;
      // ✨ 특등급 작물은 이름까지 적고 창고·주문과 같은 금빛 칸으로 (보통 작물과 헷갈리지 않게)
      const html = c?.premium ? `${c.emoji} ${nameOf(c.name)} ${fmt(Math.min(have, n))}/${fmt(n)}` : `${c ? c.emoji : ''}${fmt(Math.min(have, n))}/${fmt(n)}`;
      if (sp.innerHTML !== html) sp.innerHTML = html;
      sp.classList.toggle('ok', have >= n);
      sp.classList.toggle('prem', !!c?.premium);
    }
    const btn = el.querySelector(`[data-trade="${tr.k}"]`);
    if (btn) btn.disabled = !ready;
  }
}
$('merchant-shop').addEventListener('click', async (e) => {
  if (e.target === $('merchant-shop') || e.target.closest('.close')) return closeMerchantShop();
  const b = e.target.closest('[data-trade]');
  if (!b || b.disabled) return;
  const r = await actResult({ type: 'merchantTrade', k: +b.dataset.trade });
  if (r.ok && r.buy) toast(t('🧺 웃돈 받고 넘겼어요 +{coins}🪙', { coins: fmt(r.coins) }));
  else if (r.ok && r.ticket) toast(t('🎫 계절 티켓을 받았어요 (가진 티켓 {n}장) — 상단 계절을 눌러 써요', { n: r.n }));
  else if (r.ok && r.map) toast(t(gotMap(), { n: '★'.repeat(r.map) }));
  else if (r.ok && r.queen) { closeMerchantShop(); showQueen(); }
  else if (r.ok) toast(t('🛒 {name}! 🔨 꾸미기 보관함에 넣었어요', { name: decorOf(r.item)?.name || '' }));
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && merchantOpen) closeMerchantShop(); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (updateNotice) { const q = $('thanks').querySelector('[data-update="later"]'); if (q) return q.click(); updateNotice = false; } partyNotice = null; closeThanks(); }); // 마을 소식은 '고맙습니다'를 누른 것과 같게 (표시가 남으면 뒤 안내들이 영영 기다림)

$('barn-panel').addEventListener('click', async (e) => {
  if (e.target.closest('[data-goddess-intro]')) return void showGoddessIntro(); // ⛲ 주문 게시판 '자세히'
  if (e.target.closest('[data-regulars]')) return void openRegulars(); // 🤝 단골 손님 창
  if (e.target.closest('[data-prices]')) return void showPrices(); // 📈 시세표
  const b = e.target.closest('[data-sell],[data-deliver],[data-decline],.sell-all,.sell-keep');
  if (!b || b.disabled) return;
  if (b.dataset.deliver) {
    const o = state.orders.find((x) => x.id === +b.dataset.deliver);
    // ⛲ 여신 조각상: 같은 값으로 받을 자원을 고름 (모자란 자원이 앞, '추천')
    let pick = null;
    if (o?.picks?.length) {
      pick = await confirmBox({
        title: t('⛲ 보상을 골라 받아요'),
        body: `<p>${t('여신 조각상 덕분에 {from}의 보상을 원하는 자원으로 받을 수 있어요.', { from: esc(o.from) })}</p>`,
        buttons: [...o.picks.map((p, k) => [p.id, `${PICKS[p.id].unit} ${t(PICKS[p.id].name)} +${fmt(p.amount)}${p.lack && k === 0 ? `<small>${t('추천')}</small>` : ''}`, k === 0 ? 'go' : 'alt']), ['cancel', t('취소'), 'alt']],
      });
      if (!o.picks.some((p) => p.id === pick)) return;
    }
    const r = await actResult({ type: 'deliverOrder', id: +b.dataset.deliver, pick });
    if (r.ok && r.horse) await rideOut(t('보상 {n}배!', { n: r.horse }), $('seedbar').getBoundingClientRect().top - 14, () => sfx.dip('neigh'), horseUp()); // 🐴 하루 첫 주문은 말 배달
    if (r.ok) showThanks(o.fromKey || o.from, r.coins, r.fert, GIFTS[r.kind] && { ...GIFTS[r.kind], n: r.n }, { horse: r.horse, special: o.special, heart: r.heart, gourmet: r.gourmet, ticket: r.ticket, boxItem: r.gift });
  } else if (b.dataset.decline) {
    // 이미 모아 둔 재료가 있거나 납품할 수 있는 주문이면 한 번 묻기 (× 를 잘못 눌러 큰 주문을 날리지 않게)
    const o = state.orders.find((x) => x.id === +b.dataset.decline);
    const got = o && Object.entries(o.items).filter(([id]) => (state.stock[id] || 0) > 0);
    if (o && (o.ready || got.length)) {
      const pick = await confirmBox({
        title: t('주문을 거절할까요?'),
        body: `<p>${t(o.ready ? '{from}의 주문은 지금 바로 납품할 수 있어요. 거절하면 보상 {c}을 받지 못해요.' : '{from}의 주문에 낼 재료를 이미 모으고 있어요. 거절하면 보상 {c}을 받지 못해요.', { from: esc(o.from), c: orderPrize(o, false) })}</p>`,
        buttons: [['keep', t('그대로 두기'), 'go'], ['decline', t('거절하기'), 'alt danger']],
      });
      if (pick !== 'decline') return;
    }
    await act({ type: 'declineOrder', id: +b.dataset.decline });
  }
  else if (b.classList.contains('sell-keep')) await sellNow({ keep: true });
  else if (b.classList.contains('sell-all')) {
    // 열린 주문에 낼 작물까지 팔게 되면 한 번 묻기 (주문 몫 남기고 팔기 / 그래도 모두 / 그만)
    const need = {};
    for (const o of state.orders || []) for (const [id, n] of Object.entries(o.items)) need[id] = (need[id] || 0) + n;
    const hit = Object.entries(need).map(([id, n]) => [itemOf(id), Math.min(n, state.stock[id] || 0)]).filter(([c, n]) => c && n > 0);
    if (!hit.length) return void (await sellNow({}));
    const pick = await confirmBox({
      title: t('⚠️ 주문에 낼 작물도 팔려요'),
      body: `<p>${t('지금 모두 팔면 열린 주문에 낼 작물까지 팔려서, 그 주문은 다시 모아야 납품할 수 있어요.')}</p>
        <ul class="cf-items">${hit.map(([c, n]) => `<li>${c.emoji || ''} ${esc(c.name)} <b>${t('{n}개', { n: fmt(n) })}</b></li>`).join('')}</ul>`,
      buttons: [['keep', t('주문 몫은 남기고 팔기'), 'go'], ['all', t('그래도 모두 팔기'), 'alt danger'], ['cancel', t('취소'), 'alt']],
    });
    if (pick === 'keep') await sellNow({ keep: true });
    else if (pick === 'all') await sellNow({});
  }
  else if (b.dataset.sell && !e.shiftKey) {
    // 같은 칸을 다시 누르면 닫음
    if (sellMenu?.id === b.dataset.sell) return closeSellMenu();
    const r = b.getBoundingClientRect();
    sellMenu = { id: b.dataset.sell, x: r.left, y: r.top, n: null };
    renderSellMenu();
  } else await sellNow({ crop: b.dataset.sell });
});

// ---------- 꾸미기 ----------
let editing = false;
// 꾸미기 손 도구(크기·뒤집기·보관·되돌리기): 못 쓰는 버튼은 숨기고, 다 못 쓰면 줄째 숨김
function syncHeldTools() {
  const btns = [...$('held-tools').children];
  for (const b of btns) b.hidden = b.disabled;
  $('held-tools').hidden = btns.every((b) => b.disabled);
}
// 꾸미기 도움말: 지금 들고 있는 것에 따라 쓸 수 있는 키만 보여 줌
const K = (k) => `<kbd>${k}</kbd>`;
function editHelp() {
  const g = scene.ghost;
  const tree = !!(g && DECOR_SIZES[g.id]);
  const decor = !!(g && g.id && !g.brush);
  const canFlip = !!(g && !g.brush && !g.sprinkler && !g.greenhouse && !g.group && g.field === undefined && !g.newField && !g.station);
  const selN = !g && scene.sel ? scene.sel.decor.size + scene.sel.fences.size + scene.sel.fields.size : 0;
  // 손 도구: 지금 쓸 수 있는 것만 바 위에 띄움
  const four = FOUR_WAY.has(g?.id), flipWord = four ? '돌리기' : '좌우 뒤집기';
  $('decor-flip').disabled = !canFlip;
  $('decor-flip').querySelector('span').textContent = t(four ? '돌리기' : '뒤집기');
  const wide = !!(g?.brush && WIDE_BRUSH.has(g.brush));
  $('decor-size').disabled = !tree && !wide;
  // 🌳 나무를 들면 나무 크기, 🖌️ 바닥 붓을 들면 붓 크기 (같은 S 키·같은 버튼)
  const sb = $('decor-size'), sbHtml = wide ? `🖌️<span>${t('붓 {n}×{n}', { n: scene.brushSize })}</span><kbd>S</kbd>` : `🌳<span>${t('크기')}</span><kbd>S</kbd>`;
  if (sb.dataset.mode !== sbHtml) { sb.dataset.mode = sbHtml; sb.innerHTML = sbHtml; sb.title = wide ? t('바닥 붓 크기 — 누를 때마다 1×1 ↔ 3×3 (S)') : t('들고 있는 나무 크기 바꾸기 — S: 크게, Shift+S: 작게'); }
  $('decor-store').disabled = !(decor && g.uid) && !(selN && scene.sel.decor.size) && !((g?.greenhouse || g?.station) && g.from != null);
  const stb = $('decor-store'), stHtml = g?.station ? iconize(`🧹<span>${t('치우기')} +${fmt(removeFee(state.monorail.station))}🪙</span><kbd>Del</kbd>`) : `📦<span>${t('보관하기')}</span><kbd>Del</kbd>`;
  if (stb.dataset.mode !== stHtml) { stb.dataset.mode = stHtml; stb.innerHTML = stHtml; stb.title = t(g?.station ? '정류장만 치워요 — 선로는 그대로예요' : '들고 있는 장식을 인벤토리로'); }
  $('decor-undo').disabled = !(state.paintUndo > 0) && !groupUndoReady;
  syncHeldTools();
  if (g?.group) return `🔲 ${t('{n}개를 함께 들었어요 — 모두 초록이면 놓을 수 있어요', { n: g.group.items.length + g.group.fences.length + g.group.fields.length })} · ${K('Esc')}·${t('우클릭 취소')}`;
  if (selN) return `🔲 ${selSummary()} · ${t('고른 것을 끌거나 클릭해서 함께 옮기기')} · ${K('Shift')}+${t('클릭: 넣기·빼기')}${scene.sel.decor.size ? ` · ${K('Del')} ${t('보관')}` : ''}${groupUndoReady ? ` · ${K('Ctrl+Z')} ${t('되돌리기')}` : ''} · ${K('Esc')} ${t('고르기 풀기')}`;
  if (g?.price && !g.n && !(state.inventory[g.id] > 0)) return `🛒 ${t('{name}: 놓을 때 값을 내요', { name: heldName(g) })} · ${g.price} · ${t('되팔 수는 없어요')}${canFlip ? ` · ${K('R')} ${t(flipWord)}` : ''} · ${K('Esc')} ${t('안 사기')}`;
  if (g?.stamp && !(state.inventory[g.id] > 0)) {
    return `🖌️ ${t('{name} 연속 놓기: 클릭할 때마다 하나씩 사서 놓아요', { name: heldName(g) })} · ${t('하나 {price}', { price: g.price })}${canFlip ? ` · ${K('R')} ${t(flipWord)}` : ''} · ${K('Esc')} ${t('그만')}`;
  }
  if (g?.fresh) return `🆕 ${t('방금 산 {name}: 원하는 곳(초록 칸)을 클릭해서 놓으세요', { name: heldName(g) })}${canFlip ? ` · ${K('R')} ${t(flipWord)}` : ''} · ${K('Esc')} ${t('나중에 놓기 (📦 놓을 것 탭에 있어요)')}`;
  if (!g) return `${t('아래 장식을 맵으로 끌어다 놓기 · 맵의 장식·건물·밭·울타리: 끌어서 옮기기 · 빈 땅 끌기: 화면 이동')}${scene.selMode ? ` · ${K('Shift')}+${t('끌기: 여러 개 고르기')}` : ''} · ${K('Esc')} ${t('꾸미기 끝내기')}`;
  if (g.sprinkler) return `🚿 ${t('밭 구획을 누르면 가운데에 스프링클러를 세워요 · 이미 있으면 한 레벨 증축')} · ${K('Esc')} ${t('내려놓기')}`;
  if (g.greenhouse) return `🏡 ${t(g.from != null ? '온실을 옮길 밭 구획을 누르세요 · Del: 벗겨서 보관' : g.move ? '옮길 온실이 있는 밭 구획을 누르세요' : '온실을 씌울 밭 구획을 누르세요 · 이미 씌운 밭을 누르면 그 온실을 옮겨요')} · ${K('Esc')} ${t('내려놓기')}`;
  if (g.brush === 'axe') return `🪓 ${t('누른 채 끌면 주황색 칸의 나무를 벱니다')} · ${K('Esc')} ${t('내려놓기')}`;
  if (g.station) return g.from == null ? `🚉 ${t('정류장을 세울 선로를 눌러요')} · ${fmt(state.monorail.station)}🪙 · ${K('Esc')} ${t('안 사기')}` : `🚉 ${t('정류장을 옮길 선로를 눌러요')} · ${K('Del')} ${t('치우고 {c}🪙 돌려받기', { c: fmt(removeFee(state.monorail.station)) })} · ${K('Esc')} ${t('그대로 두기')}`;
  if (g.brush) return `${t(wide && scene.brushSize >= 3 ? '클릭: 3×3 칸 · 꾹 눌렀다 끌기: 칠하기 · 그냥 끌기: 화면 이동' : '클릭: 한 칸 · 꾹 눌렀다 끌기: 칠하기 · 그냥 끌기: 화면 이동')}${state.paintUndo ? ` · ${K('Ctrl+Z')} ${t('되돌리기')}` : ''} · ${K('Esc')} ${t('붓 내려놓기')}`;
  const parts = [t('초록 칸에 놓기')];
  if (canFlip) parts.push(`${K('R')} ${t(flipWord)}`);
  if (tree) parts.push(`${K('S')} ${t('크게')} · ${K('Shift')}+${K('S')} ${t('작게')}`);
  if (decor && g.uid) parts.push(`${K('Del')} ${t('보관')}`);
  parts.push(`${K('Esc')}·${t('우클릭 취소')}`);
  return parts.join(' · ');
}
// 들고 있는 것의 이름 (방금 산 물건 안내용)
function heldName(g) {
  if (g.newField) return t('밭 구획');
  if (g.building) return BUILDING_NAME[g.building];
  return g.id ? decorName(g.id) : '';
}
// 사자마자 손에 들기: 꾸미기를 켜고 📦 놓을 것 탭을 보여 주며 그 물건을 커서에 듦 (Esc 면 보관함에 그대로)
function holdNew(g) {
  if (!editing) setEditing(true);
  decorTab = PLACE_TAB.id;
  setGhost({ ...g, fresh: true });
}
// 꾸미는 동안 화면 위 가운데에 계속 떠 있는 안내. 내용이 바뀌면 잠깐 반짝여 눈에 띄게
function renderEditHelp() {
  const el = $('edit-help');
  el.hidden = !editing;
  $('hint').hidden = editing;
  if (!editing) return;
  const html = iconize(editHelp());
  if (el.dataset.html === html) return;
  el.dataset.html = html; el.innerHTML = html;
  el.classList.remove('pulse');
  void el.offsetWidth; // 애니메이션 다시 시작
  el.classList.add('pulse');
}
// 들고 있는 장식·건물 좌우 뒤집기 (R 키 또는 ↔ 버튼)
// 들고 있는 나무 크기 바꾸기: S 키·크기 버튼 = 한 단계 크게, Shift+S = 한 단계 작게 (끝에서 반대쪽으로 돌아감)
function sizeHeld(dir = 1) {
  const g = scene.ghost, v = g && DECOR_SIZES[g.id];
  if (g?.brush && WIDE_BRUSH.has(g.brush)) return setBrushSize(BRUSH_SIZES[(BRUSH_SIZES.indexOf(scene.brushSize) + 1) % BRUSH_SIZES.length]);
  if (!v) return toast(t('나무를 들고 있을 때 크기를 바꿀 수 있어요'));
  const cur = Number.isInteger(g.size) ? g.size : SIZE_DEFAULT;
  g.size = (cur + dir + v.length) % v.length;
  toast(t('크기 ×{x} ({n}/{all})', { x: SIZE_SCALES[g.size], n: g.size + 1, all: v.length }));
}
// 🖌️ 바닥 붓 크기 (1×1 / 3×3): 이 브라우저에 기억
function setBrushSize(n) {
  scene.brushSize = BRUSH_SIZES.includes(n) ? n : 1;
  localStorage.setItem('brushSize', String(scene.brushSize));
  toast(t('🖌️ 붓 크기 {n}×{n}', { n: scene.brushSize }));
  renderEditHelp();
  renderDecor(true);
}
function flipHeld() {
  const g = scene.ghost;
  if (!g || g.brush || g.field !== undefined || g.newField) return toast(t('장식이나 건물을 들고 있을 때 뒤집을 수 있어요'));
  if (FOUR_WAY.has(g.id)) return void Object.assign(g, nextTurn(g)); // 🔄 90도씩
  g.flip = !g.flip;
}
function setEditing(on) {
  if (!on && editing) { markDecorSeen(decorTab); closeDecorSearch(false); fxPop = null; $('fx-pop').hidden = true; } // 보고 있던 탭의 NEW 는 본 것으로 · 찾기·말풍선은 닫음
  if (on && !editing && toPlaceCount()) decorTab = PLACE_TAB.id; // 놓을 게 있으면 그 탭부터
  editing = on;
  if (!on) forestStop?.();
  syncSelMode();
  if (on) localStorage.setItem('editSeen', '1');
  if (on) { setPlantMode(null); setFieldTool(null); }
  scene.setEdit(on);
  $('edit-toggle').classList.toggle('on', on);
  $('edit-toggle').querySelector('.eb-main').innerHTML = on ? `🔨 ${t('꾸미는 중')}` : `🔨 <span class="eb-lbl">${t('꾸미기')}</span> <kbd>E</kbd>`;
  if (state) renderEditButton();
  $('decorbar').hidden = !on;
  $('seedbar').hidden = on;
  renderEditHelp();
  hoverPlot = null;
  renderTooltip();
  renderDecor(true);
  fitCamPad();
}
// 꾸미는 동안엔 화면 가장자리를 가리는 판(상단 바·아래 꾸미기 줄·오른쪽 패널) 너머까지 화면을 밀 수 있게 (맨 끝 칸도 꾸밀 수 있게).
// 평소엔 상단 바만큼 — 맵 맨 위(🌻 북쪽 개척지)가 상단 바 바로 아래까지 내려오게
function fitCamPad() {
  const hud = document.querySelector('.hud').getBoundingClientRect();
  if (!scene.edit) return scene.setCamPad({ t: hud.bottom + 6 });
  const bar = $('decorbar').getBoundingClientRect();
  const aside = document.querySelector('aside:not(#session-drawer)');
  const ar = aside && !document.body.classList.contains('panel-off') && aside.offsetParent ? aside.getBoundingClientRect() : null;
  // 판에 딱 맞추면 맨 끝 칸이 판 바로 위에 붙어 놓기 어려우니 여유를 더 줌 (아래는 넉넉히: 들고 있는 장식이 위로 솟아 보이므로)
  scene.setCamPad({ t: hud.bottom + 40, b: Math.max(0, innerHeight - bar.top) + 160, r: ar && ar.width ? Math.max(0, innerWidth - ar.left) + 40 : 40 });
}
window.addEventListener('resize', () => fitCamPad());
fitCamPad();
const decorName = (id) => state.decorCatalog.find((d) => d.id === id)?.name ?? id;
// 지금 하나 더 살 수 있는 장식이면 그 항목 (상점가·레벨·개수 제한·코인)
// ✨ 특등급 작물로 사는 테마 소품: 창고에 그만큼 있는지
const premEnough = (d) => Object.entries(d.prem).every(([c, n]) => (state.stock?.[`prem-${c}`] || 0) >= n);
const premPrice = (d) => Object.entries(d.prem).map(([c, n]) => `${state.crops.find((x) => x.id === c)?.emoji || ''}${n}`).join(' ');
// 🛒 아직 안 산 것: 먼저 들어 보고 놓는 순간에 값을 냄 (칸을 눌렀다고 사지지 않음). g.price 는 들고 있는 동안 보이는 값
// 장식은 놓을 때 서버가 사서 바로 놓고(buyPlaceDecor), 건물·밭 구획·햇빛 온실은 g.pay 로 먼저 산 뒤 놓음
const decorPrice = (d) => (d.prem ? `✨${premPrice(d)}` : `${fmt(d.cost)}🪙`);
const newHold = (id) => { const d = buyableDecor(id); return d && id !== 'sprinkler' && id !== 'greenhouse' ? { id, flip: false, buy: true, stamp: true, price: decorPrice(d) } : null; };
// 왜 못 사는지 (서버의 말과 같게)
function cantBuy(d) {
  if (d.level && state.level < d.level) return t('농장 레벨 {n}부터 살 수 있어요', { n: d.level });
  if (houseLocked(d)) return t('🏠 농가 {n}단계부터 지을 수 있어요', { n: d.house });
  if (d.prem) { const [c] = Object.entries(d.prem).find(([c, n]) => (state.stock?.[`prem-${c}`] || 0) < n) || []; return c ? t('📦 창고에 {name|이} 모자라요', { name: tr(itemOf(`prem-${c}`)?.name || '') }) : ''; }
  if (d.max && state.decor.filter((x) => x.id === d.id).length + (state.inventory[d.id] || 0) >= d.max) return t('{name|은} {n}개만 있으면 돼요', { name: tr(d.name), n: d.max });
  return d.cost != null && state.coins < d.cost ? t('🪙 코인이 부족해요') : t('살 수 없는 장식이에요');
}
function holdDecor(id) {
  if (scene.ghost?.id === id && !scene.ghost.uid) return setGhost(null); // 든 것을 다시 누르면 내려놓음
  const g = newHold(id);
  if (!g) toast(cantBuy(state.decorCatalog.find((x) => x.id === id)));
  return g ? setGhost(g) : renderDecor(true);
}
function holdBuilding(id) {
  const b = state.buildingCatalog.find((x) => x.id === id);
  if (scene.ghost?.building === id && scene.ghost.isNew) return setGhost(null);
  if (state.coins < b.cost) return toast(t('🪙 코인이 부족해요'));
  setGhost({ ...newBuildingGhost(id), pay: { type: 'buyBuilding', id }, cost: b.cost, price: `${fmt(b.cost)}🪙` });
}
// 상점 레벨로 생기는 것: 🌾 밭 구획 · ☀️ 햇빛 온실
function holdUpgrade(id) {
  const u = state.upgrades.find((x) => x.id === id), g = scene.ghost;
  if (id === 'field' ? g?.newField : g?.id === id && !g.uid) return setGhost(null);
  if (!u || u.cost == null) return toast(u?.nextAt ? t('농장 레벨 {n}에 구획이 하나 더 열려요', { n: u.nextAt }) : t('살 수 없는 장식이에요'));
  if (u.need) return toast(tr(u.need));
  if (state.coins < u.cost) return toast(t('🪙 코인이 부족해요'));
  setGhost({ ...(id === 'field' ? { newField: true } : { id, flip: false }), pay: { type: 'upgrade', id }, cost: u.cost, price: `${fmt(u.cost)}🪙` });
}
const holdField = () => (state.inventory.field > 0 ? setGhost({ newField: true }) : holdUpgrade('field'));
// 가진 코인의 절반이 넘게 나가면 먼저 물어봄. keep: 거두면 보관함에 남는 것(장식)인지, 옮길 수만 있는 것(건물·밭)인지, 놓는 게 아닌 것(null: 열차·테마)인지, 지우면 반값이 돌아오는 것('half': 정류장)인지
const bigSpend = (c) => c > state.coins * 0.5;
async function askBuy(name, cost, keep = true) {
  if (!(cost > 0)) return true;
  if (state.coins < cost) { toast(t('🪙 코인이 부족해요')); return false; }
  if (!bigSpend(cost)) return true;
  const pick = await confirmBox({ title: t('🛒 {name} 사기', { name }), body: `<p>${t('{c}🪙 · 사고 나면 {n}🪙 남아요', { c: fmt(cost), n: fmt(Math.floor(state.coins - cost)) })}</p><p class="muted">${t(keep == null ? '되팔 수는 없어요' : keep === 'half' ? '치우면 절반을 돌려받아요 · 자리는 언제든 옮길 수 있어요' : keep ? '되팔 수는 없어요 · 거두면 보관함에 남아요' : '되팔 수는 없어요 · 자리는 언제든 옮길 수 있어요').replace(/^./, (c) => c.toUpperCase())}</p>`,
    buttons: [['go', t('사기'), 'go'], ['cancel', t('그냥 두기'), 'alt']] });
  return pick === 'go';
}
// 들고만 있던 것(g.pay)의 값을 냄. 산 뒤엔 보관함에 있으니 놓기가 어긋나도 사라지지 않음
async function payHeld(g) {
  if (!g.pay) return true;
  if (!(await askBuy(heldName(g), g.cost, !!g.id)) || !(await act(g.pay))) return false;
  g.pay = g.price = null;
  return true;
}
function buyableDecor(id) {
  const d = state?.decorCatalog.find((x) => x.id === id);
  if (d?.prem) return (!d.level || state.level >= d.level) && premEnough(d) ? d : null;
  if (!d || d.cost == null || d.merchant || (d.level && state.level < d.level) || houseLocked(d) || state.coins < d.cost) return null;
  if (d.max && state.decor.filter((x) => x.id === id).length + (state.inventory[id] || 0) >= d.max) return null;
  return d;
}
// 🆕 새로 열린 장식: 코인으로 살 수 있게 된(레벨·농가 단계가 찬) 것 중 아직 그 탭에서 본 적 없는 것.
// 처음엔 지금 열려 있는 것을 모두 본 것으로 (이미 키우던 농장에 NEW 가 쏟아지지 않게). 탭을 떠나거나 꾸미기를 닫으면 그 탭의 NEW 는 사라짐
const SEEN_DECOR = 'decorUnlockSeen';
const openDecorIds = () => state.decorCatalog.filter((d) => d.cost != null && !d.merchant && !(d.level && state.level < d.level) && !houseLocked(d)).map((d) => d.id);
function newDecorIds() {
  const open = openDecorIds();
  if (localStorage.getItem(SEEN_DECOR) == null) localStorage.setItem(SEEN_DECOR, JSON.stringify(open));
  const seen = seenSet(SEEN_DECOR);
  return new Set(open.filter((id) => !seen.has(id)));
}
function markDecorSeen(tab) {
  if (!state) return;
  const fresh = newDecorIds(), ids = state.decorCatalog.filter((d) => d.cat === tab && fresh.has(d.id)).map((d) => d.id);
  if (ids.length) localStorage.setItem(SEEN_DECOR, JSON.stringify([...seenSet(SEEN_DECOR), ...ids]));
}
const BUILDING_KO = { house: '농가', barn: '창고', hall: '마을회관', stall: '판매대' };
const BUILDING_NAME = new Proxy(BUILDING_KO, { get: (o, k) => tr(o[k]) }); // 고른 언어로
// 새로 지을 건물을 들 때: 커서가 건물 발자국 가운데쯤 오게
const newBuildingGhost = (id) => ({ building: id, isNew: true, di: -1, dj: -1, flip: false });
let decorKey = '';
// 지우개 붓 아이콘: 지울 것(흐리게) 위에 비스듬한 분홍 지우개
const ERASER_SVG = '<svg class="eraser" viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(-38 20 20)"><rect x="5" y="13" width="30" height="14" rx="3" fill="#f39ab0" stroke="#7a3a48" stroke-width="2"/><rect x="5" y="13" width="11" height="14" rx="3" fill="#5b8fd6" stroke="#2f4f80" stroke-width="2"/><path d="M9 16h4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/></g></svg>';
// 꾸미기 줄의 탭: 길·도구(붓) + 서버의 장식 분류(state.decorCats). 마지막 탭·'안 가진 것만'을 기억
const TOOLS_TAB = { id: 'tools', get name() { return t('🧰 길·도구'); }, get desc() { return t('누른 채 끌어서 길·바닥을 칠하거나 숲을 벱니다'); } };
// 📦 놓을 것: 사 두고(받아 두고) 아직 맵에 안 놓은 것만 모아 보여 주는 탭. 놓을 게 있을 때만 맨 앞에 생김
const PLACE_TAB = { id: 'place', get name() { return t('📦 놓을 것'); }, get desc() { return t('사 두고 아직 놓지 않은 것 — 눌러서 들고 맵에 놓아요'); } };
const toPlaceCount = () => Object.values(state?.inventory || {}).reduce((n, v) => n + (v > 0 ? v : 0), 0);
// 🪵 울타리: 울타리 붓·문·울타리 지우개만 모은 탭 (칸이 아니라 변에 칠함)
const FENCE_TAB = { id: 'fences', get name() { return t('🧱 울타리'); }, get desc() { return t('칸의 아래 변을 따라 끌어서 울타리를 세워요'); } };
// 🌉 다리: 물길·호수를 건너는 것. 디딤돌은 원래 분류(마을)에도 그대로 있고 여기서도 보임 (조립식 다리는 그림이 오면 여기에)
const BRIDGE_TAB = { id: 'bridges', get name() { return t('🌉 다리'); }, get desc() { return t('물길·호수를 건너는 방향으로 끌어서 다리를 놓아요 — 이어진 칸 수에 따라 작은 다리·넓은 다리가 돼요'); } };
const BRIDGE_DECOR = new Set(['stepping-stones']);
// 🚝 모노레일: 열차 들이기 + 선로 붓 (기둥 위로 지나가서 아래 칸은 그대로)
const RAIL_TAB = { id: 'rails', get name() { return t('🚝 모노레일'); }, get desc() { return t('누른 채 끌어서 기둥 위 선로를 깔아요 — 열차가 그 위를 달리며 농장을 구경시켜 줘요'); } };
const railLocked = () => (state?.level ?? 0) < (state?.monorail?.level ?? 0);
// 🚝 계절 테마 이름 (색은 scene.js RAIL_THEMES)
const RAIL_THEME_NAME = { spring: '🌸 봄 벚꽃', summer: '☀️ 여름 해바라기', autumn: '🍂 가을 단풍', winter: '❄️ 겨울 눈꽃' };
const railSwatch = (id) => { const c = RAIL_THEMES[id]; return `<span class="rail-sw" style="background:linear-gradient(180deg, ${c.roof} 0 28%, ${c.body} 28% 60%, ${c.stripe} 60% 74%, ${c.skirt} 74%)"></span>`; };
// 🧱🛤️ 무늬 바닥·길: 레벨로 열리는 바닥 붓 (public/grounds.js) — 바닥(경계석)과 길(풀 가장자리)을 탭으로 나눔
const FLOOR_TAB = { id: 'floors', get name() { return t('🟧 바닥 무늬'); }, get desc() { return t('광장·마당에 까는 무늬 바닥 — 둘레에 경계석이 둘러져요 · 농장 레벨에 따라 열리고 칠하기는 무료'); } };
const PATH_TAB = { id: 'paths', get name() { return t('🛤️ 길 무늬'); }, get desc() { return t('풀밭 사이로 내는 무늬 길 — 가장자리에 풀이 덮여요 · 농장 레벨에 따라 열리고 칠하기는 무료'); } };
const texLocked = (id) => { const b = BRUSHES.find((x) => x.id === id); return !!(b?.tex && (state?.level ?? 0) < b.level); };
const BRUSH_TABS = new Set(['tools', 'floors', 'paths', 'fences', 'rails']); // 다리 탭은 붓 + 디딤돌 칸
const decorTabs = () => [...(toPlaceCount() ? [PLACE_TAB] : []), TOOLS_TAB, FLOOR_TAB, PATH_TAB, FENCE_TAB, BRIDGE_TAB, RAIL_TAB, ...(state?.decorCats ?? [])];
// 🧰 도구: 칠하는 붓 넷(길·도구·울타리·다리·모노레일)은 탭 줄에선 하나로 — 안에서 왼쪽 작은 단추로 고름. 장식 탭이 한 줄에 들어오게
const TOOL_VIEWS = [TOOLS_TAB, FLOOR_TAB, PATH_TAB, FENCE_TAB, BRIDGE_TAB, RAIL_TAB], TOOL_IDS = new Set(TOOL_VIEWS.map((v) => v.id));
const TOOLBOX_TAB = { id: 'toolbox', get name() { return t('🧰 도구'); }, get desc() { return t('길·물길 붓, 울타리, 다리, 모노레일 선로를 끌어서 칠해요'); } };
const barTabs = () => [...(toPlaceCount() ? [PLACE_TAB] : []), TOOLBOX_TAB, ...(state?.decorCats ?? [])];
let decorTab = localStorage.getItem('decorTab') || 'fx';
let decorSet = localStorage.getItem('decorSet') || '';
let decorBox = localStorage.getItem('decorBox') || ''; // 🎁 이웃 꾸러미 탭에서 보고 있는 사람의 꾸러미
let slotsHtml = ''; // 꾸미기 줄에 마지막으로 넣은 내용 (같으면 다시 안 넣음) // 🎪 테마 소품 탭에서 보고 있는 묶음
// 🔍 이름으로 찾기: 글자가 있으면 탭과 상관없이 이름(한국어·영어)에 맞는 것을 모두 보여 줌
let decorQuery = '';
// '안 가진 것만': 맵에 놓지도 보관함에 두지도 않은(지은 적 없는) 것만 — 새로 모을 것 찾기. 예전 '보유한 것만'(decorOwned)과 다른 기억 값
let decorNew = localStorage.getItem('decorNew') === '1';
const FAIRY_FACE = { 'fairy-house': 'fairy-face', 'fairy-house-queen': 'fairy-queen-face' };
// 효과 뱃지(카드 오른쪽 위): 효과 줄의 대표 기호 하나. 바꾸는 장치(💧→☀️)는 만들어 내는 쪽. 자원(☀️💧🧪🪙)은 iconize 가 상단 바 그림으로
const FX_PIC = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
const fxEmoji = (short) => { const m = typeof short === 'string' ? short.match(FX_PIC) : null; return m ? (short.includes('→') ? m[m.length - 1] : m[0]) : ''; };
const fxBadge = (short, off = false) => { const e = fxEmoji(short); return e ? `<span class="fx-badge${off ? ' off' : ''}">${e}</span>` : ''; };
function renderDecor(force) {
  if (!editing || !state) return;
  const g = scene.ghost;
  if (!decorTabs().some((tb) => tb.id === decorTab)) decorTab = 'fx'; // 예전에 기억한 탭이 없어졌으면
  syncSelMode();
  const key = JSON.stringify([decorTab, scene.brushSize, decorQuery, decorNew, state.train, state.railTheme, state.railThemes, state.inventory, Math.floor(state.coins), state.stream, state.expedition?.maps, g?.id, g?.uid, g?.brush, g?.station, g?.from, g?.sprinkler, g?.building, g?.field, g?.newField, state.sprinklers, Object.keys(state.buildings), state.level, state.houseTier, localStorage.getItem(SEEN_DECOR), state.upgrades.map((u) => [u.level, u.cost, u.need, u.nextAt])]);
  if (key === decorKey && !force) return;
  decorKey = key;
  const brushes = (tab) => BRUSHES.filter((b) => (b.tex ? (b.kind === 'floor' ? 'floors' : 'paths') : EDGE_BRUSH.has(b.id) ? 'fences' : BRIDGE_BRUSH.has(b.id) ? 'bridges' : RAIL_BRUSH.has(b.id) ? 'rails' : 'tools') === tab).map(brushCell).join('');
  function brushCell(b) { return `<div class="dcell"><div class="slot brush ${g?.brush === b.id ? 'selected' : ''} ${(RAIL_BRUSH.has(b.id) && railLocked()) || texLocked(b.id) ? 'none' : ''}" data-brush="${b.id}" title="${texLocked(b.id) ? t('농장 레벨 {n}부터 쓸 수 있어요', { n: b.level }) : b.id === 'axe' ? t('나무 베기 — 누른 채 끌면 3×3 칸씩 숲을 벱니다') : t('{name} 붓 — 누른 채 끌어서 칠하기', { name: b.name })}">
      ${b.erase ? '<span class="erase-ic">' : ''}${b.tex || b.texIcon ? `<span class="gtex-ic iso"><img src="${b.texIcon || `/assets/tiles/ground/${b.id}${b.kind === 'floor' ? '-iso' : '-icon'}.webp`}" alt="${tr(b.name)}" /></span>` : b.icon ? `<img class="fence-ic" src="${b.icon}" alt="${tr(b.name)}" />` : b.tile ? `<img src="/assets/tiles/${b.tile}.svg" alt="${tr(b.name)}" />` : `<span class="axe">${b.rail || b.railErase ? '🛤️' : '🪓'}</span>`}${b.erase ? `${ERASER_SVG}</span>` : ''}<span>${tr(b.name)}</span></div>
      <span class="buy-none"${b.bridgeErase || b.fenceErase || b.railErase ? ` title="${t(b.bridgeErase ? '지우면 다리 값의 절반을 돌려받아요' : b.railErase ? '지우면 선로 값의 절반을 돌려받아요' : '지우면 울타리 값의 절반을 돌려받아요')}"` : ''}>${RAIL_BRUSH.has(b.id) && railLocked() ? `🔒 Lv.${state.monorail.level}` : texLocked(b.id) ? `🔒 Lv.${b.level}` : b.id === 'water' ? waterBrushText() : b.fence ? t('한 토막 {c}🪙', { c: fenceCost(b.fence) }) : b.bridge ? t('한 칸 {c}🪙', { c: bridgeCost(b.bridge) }) : b.rail ? t('한 칸 {c}🪙', { c: fmt(state.monorail?.tile ?? 0) }) : b.bridgeErase || b.fenceErase || b.railErase ? `+🪙 ${t('절반 돌려받기')}` : b.gate ? t('울타리 위에 달기') : t(b.id === 'axe' ? '끌어서 베기' : '끌어서 칠하기')}</span></div>`; }
  // 🚝 열차 칸: 한 번 들이면 선로 위를 돎 (선로가 두 칸 이상 이어져야 달림)
  const M = state.monorail || {};
  const trainCell = () => `<div class="dcell"><div class="slot effect ${state.train ? '' : 'none'}" title="${t('모노레일 열차')} · ${t(state.train ? '선로를 따라 달려요 — 맵에서 열차를 누르면 타고 구경해요' : '들이면 깔아 둔 선로를 따라 달려요')}">
      <span class="axe">🚝</span><span>${t('모노레일 열차')}</span>${perkLine(t('🎥 눌러서 타고 구경'))}</div>${state.train ? `<span class="buy-none">${t('운행 중')}</span>`
      : railLocked() ? `<button class="pbtn buy" disabled title="${t('농장 레벨 {n}부터 쓸 수 있어요', { n: M.level })}">🔒 Lv.${M.level}</button>`
      : `<button class="pbtn buy" data-buytrain ${state.coins < M.train ? 'disabled' : ''} title="${t('모노레일 열차')} · ${(M.train ?? 0).toLocaleString()}🪙">${fmtCost(M.train ?? 0)}🪙 ${t('사기')}</button>`}</div>`;
  // 🚉 정류장 칸: 들고 곧은 선로를 누르면 세움. 열차가 없던 노선이면 한 대가 새로 다님
  const stationCell = () => { const sel = !!g?.station && g.from == null, ok = state.train && state.coins >= M.station, th = scene.stationThumb(); return !M.station ? '' : `<div class="dcell"><div class="slot effect ${sel ? 'selected' : ''} ${state.train ? '' : 'none'}" data-station="1" title="${t('정류장')} · ${M.station.toLocaleString()}🪙">
      ${th ? `<img class="station-ic" src="${th}" alt="${t('정류장')}" />` : '<span class="axe">🚉</span>'}<span>${t('정류장')}</span>${perkLine(t('노선마다 열차 한 대'))}</div>${railLocked() ? `<button class="pbtn buy" disabled>🔒 Lv.${M.level}</button>`
      : `<button class="pbtn buy" data-station="1" ${ok ? '' : 'disabled'} title="${t(!state.train ? '열차를 먼저 들여요' : ok ? '눌러서 들어 보세요 — 놓을 때 값을 내요' : '🪙 코인이 부족해요')}">${fmtCost(M.station)}🪙 ${t('사기')}</button>`}</div>`; };
  // 🚝 계절 테마 칸: 노선 전체가 한 테마. 가진 것은 눌러서 바꾸고(무료), 없는 것은 한 번 사면 됨. 넷 다 모으면 '계절 따라'
  const themeCells = () => {
    if (!state.train) return '';
    const own = state.railThemes || [], cur = state.railTheme;
    const cells = (M.themes || []).map((id) => {
      const has = own.includes(id), on = cur === id;
      const btn = on ? `<span class="buy-none">${t('쓰는 중')}</span>`
        : has ? `<button class="pbtn place" data-railtheme="${id}">${t('바꾸기')}</button>`
        : `<button class="pbtn buy" data-buyrailtheme="${id}" ${state.coins < M.themeCost ? 'disabled' : ''} title="${t(RAIL_THEME_NAME[id])} · ${(M.themeCost ?? 0).toLocaleString()}🪙">${fmtCost(M.themeCost ?? 0)}🪙 ${t('사기')}</button>`;
      return `<div class="dcell"><div class="slot effect ${on ? 'selected' : ''} ${has ? '' : 'none'}" ${has && !on ? `data-railtheme="${id}"` : ''} title="${t('모노레일 테마')} · ${t(RAIL_THEME_NAME[id])}">${railSwatch(id)}<span>${t(RAIL_THEME_NAME[id])}</span></div>${btn}</div>`;
    });
    const all = (M.themes || []).every((id) => own.includes(id));
    cells.push(`<div class="dcell"><div class="slot effect ${cur === 'auto' ? 'selected' : ''} ${all ? '' : 'none'}" ${all && cur !== 'auto' ? 'data-railtheme="auto"' : ''} title="${t('네 계절 테마를 모두 모으면 농장 계절 따라 저절로 바뀌어요')}"><span class="axe">🔄</span><span>${t('계절 따라')}</span></div>${cur === 'auto' ? `<span class="buy-none">${t('쓰는 중')}</span>` : all ? `<button class="pbtn place" data-railtheme="auto">${t('바꾸기')}</button>` : `<span class="buy-none">${t('네 계절을 모으면')}</span>`}</div>`);
    return cells.join('');
  };
  // 효과 있는 것(자원·코인·성장·선물 — 초록 칸) / 그냥 꾸미기 로 나눠서 보여 줌. look 장식은 무엇을 하는지만 갈색 글씨로
  const fresh = newDecorIds(); // 🆕 새로 열린 장식
  const perkLine = (text, look = false) => (text ? `<span class="perk${look ? ' look' : ''}">${text}</span>` : ''); // look: 보는 재미만 (갈색 옅은 글씨)
  const buildings = state.buildingCatalog.map((b) => {
    const built = !!state.buildings[b.id], n = state.inventory[b.id] || 0;
    const sel = g?.building === b.id && g.isNew;
    const tip = t(built ? '지었어요 — 맵에서 건물을 누르면 Lv 를 올릴 수 있어요 (꾸미기에선 클릭해서 옮기기)' : n ? '클릭해서 지을 곳에 놓기' : state.coins >= b.cost ? '눌러서 들어 보세요 — 놓을 때 값을 내요' : '아래 버튼으로 사면 지을 수 있어요');
    const buy = built ? `<span class="buy-none">${t('완공 Lv.{n}', { n: state.upgrades.find((u) => u.id === b.id)?.level ?? 1 })}</span>`
      : n ? `<button class="pbtn place" data-place-building="${b.id}" title="${t('눌러서 들고 맵에 지을 곳을 클릭')}">📍 ${t('놓기')}</button>`
      : `<button class="pbtn buy" data-buybuilding="${b.id}" ${state.coins < b.cost ? 'disabled' : ''} title="${t('{name} 사기', { name: b.name })} · ${b.cost.toLocaleString()}🪙">${fmtCost(b.cost)}🪙 ${t('사기')}</button>`;
    return `<div class="dcell"><div class="slot effect ${sel ? 'selected' : ''} ${n ? '' : 'none'}" data-building="${b.id}" data-tip="${tip}">
        ${fxBadge(b.short) || `<span class="count">${n ? '×1' : ''}</span>`}
        <img src="${buildingSrc(b.id, state.upgrades.find((u) => u.id === b.id)?.level)}" alt="${b.name}" />
        <span>${b.name}</span>${perkLine(b.short)}</div>${buy}</div>`;
  });
  // 상점 레벨로 생기는 것(밭 구획·햇빛 온실)의 사기 버튼: 값·레벨 잠금·밭 확장 먼저 같은 조건을 상점과 같게
  const ubuy = (id, plus = false) => {
    const u = state.upgrades.find((x) => x.id === id);
    if (!u) return '';
    if (u.cost == null) return plus ? '' : u.nextAt
      ? `<button class="pbtn buy" disabled title="${t('농장 레벨 {n}에 구획이 하나 더 열려요', { n: u.nextAt })}">🔒 Lv.${u.nextAt}</button>`
      : `<span class="buy-none">${t('완료')}</span>`;
    const short = state.coins < u.cost, why = u.need || (short ? t('코인 {n} 부족', { n: fmt(u.cost - Math.floor(state.coins)) }) : '');
    const tip = why || (plus ? t('하나 더 사 두기 ({cost}🪙)', { cost: fmt(u.cost) }) : t('눌러서 들어 보세요 — 놓을 때 값을 내요'));
    return `<button class="pbtn buy${plus ? ' more' : ''}" data-ubuy="${id}" ${why ? 'disabled' : ''} title="${tip}">${plus ? '+' : `${fmt(u.cost)}🪙 ${t('사기')}`}</button>`;
  };
  // ✨ 특상품 자격 한 줄 (조건 종류마다)
  const decorCell = (d) => {
    const n = state.inventory[d.id] || 0, th = decorThumb(d.id);
    const sp = d.special && state.specials?.[d.id], spDark = (sp && !sp.got) || ((d.box || d.trophy) && !n && !state.decor.some((x) => x.id === d.id)); // ✨ 아직 못 얻은 특상품·🎁 이웃 꾸러미 것은 실루엣으로
    const sel = (g?.id === d.id && !g.uid) || (d.id === 'sprinkler' && g?.sprinkler) || (d.id === 'greenhouse' && g?.greenhouse);
    const tip = n ? t('{n}개 보유 — 클릭해서 놓기', { n }) : d.box && spDark ? t('{name}: {from}의 꾸러미에서 나와요', { name: tr(d.name), from: tr(d.boxFrom) }) : d.floor && spDark ? t('{name}: 숲의 심장 {n}층을 이기면 받아요', { name: tr(d.name), n: d.floor }) : d.trophy && spDark ? t('{name}: ★{n} 지도의 보스가 품고 있어요', { name: tr(d.name), n: d.trophy }) : t(d.cost == null ? (d.id === 'solar' ? '아래 버튼으로 사면 놓을 수 있어요 — 하나마다 ☀️ 수집 +20%' : '맵에 있는 것을 클릭해서 옮기세요') : buyableDecor(d.id) ? '눌러서 들어 보세요 — 놓을 때 값을 내요' : '아래 버튼으로 사면 놓을 수 있어요');
    // 사기 버튼은 칸 밖(아래)에 따로 — 칸을 누르다 잘못 사지 않게
    const locked = (d.level && state.level < d.level) || houseLocked(d);
    const more = n && d.id === 'solar' ? ubuy('solar', true)
      : n && d.cost != null && !d.merchant && !locked
      ? `<button class="pbtn buy more" data-buy-more="${d.id}" ${buyableDecor(d.id) ? '' : 'disabled'} title="${t('하나 더 사 두기 ({cost}🪙)', { cost: d.cost })}">+</button>`
      : n && d.prem && !locked ? `<button class="pbtn buy more" data-buy-more="${d.id}" ${buyableDecor(d.id) ? '' : 'disabled'}>+</button>` : '';
    const buy = d.id === 'sprinkler' ? `<button class="pbtn buy" data-decor="sprinkler" title="${t('들고 밭 구획을 누르면 가운데에 서요 · 있으면 한 레벨 증축')}">🚿 ${t('밭에 설치')}</button>`
      : d.id === 'greenhouse' && !locked ? (state.ghStored > 0
        ? `<button class="pbtn place" data-decor="greenhouse" title="${t('보관한 온실 — 들고 밭 구획을 누르면 공짜로 씌워요')}">📍 ${t('놓기')}${state.ghStored > 1 ? ` ×${state.ghStored}` : ''}</button>`
        : ghCount() >= (state.ghCap || 1)
        ? `<button class="pbtn buy" data-decor="greenhouse" title="${t('씌운 온실을 누른 뒤 다른 밭 구획을 누르면 그리로 옮겨요 (공짜)')}">🏡 ${t('옮기기')}</button>`
        // 더 씌울 수 있으면 값 버튼은 늘 보이게 (돈이 모자라면 잠김 — 열렸다는 걸 알게) · 이미 씌운 게 있으면 옆에 옮기기(공짜)
        : `<div class="pbtns"><button class="pbtn buy" data-decor="greenhouse" ${state.coins < d.cost ? 'disabled' : ''} title="${state.coins < d.cost ? t('🪙 코인이 부족해요') + ' · ' : ''}${t('들고 밭 구획을 누르면 씌워요')} · ${d.cost.toLocaleString()}🪙${(state.ghCap || 1) > 1 ? ` · ${ghCount()}/${state.ghCap}` : ''}">${fmtCost(d.cost)}🪙${ghCount() ? '' : ` ${t('씌우기')}`}</button>${ghCount() ? `<button class="pbtn buy more" data-gh-move title="${t('씌운 온실을 누른 뒤 다른 밭 구획을 누르면 그리로 옮겨요 (공짜)')}">🏡</button>` : ''}</div>`)
      : n ? `<div class="pbtns"><button class="pbtn place" data-place-decor="${d.id}" title="${t('눌러서 들고 맵에 놓을 곳을 클릭')}">📍${more && n > 1 ? '' : ` ${t('놓기')}`}${n > 1 ? ` ×${n}` : ''}</button>${more}</div>`
      : d.box ? `<span class="buy-none sp-need">🎁 ${tr(d.boxFrom)}</span>`
      : d.relic ? `<span class="buy-none sp-need">⛏️ ${t('발굴')}</span>`
      : d.trophy ? `<span class="buy-none sp-need">🗿 ${d.floor ? t('숲의 심장 {n}층', { n: d.floor }) : t('★{n} 보스', { n: d.trophy })}</span>`
      : spDark ? `<span class="buy-none sp-need">${t('🛒 상인이 가끔 챙겨 와요')}</span>`
      : d.special ? `<span class="buy-none sp-need">${t('🛒 상인이 가끔 또 챙겨 와요')}</span>`
      : d.bead ? `<span class="buy-none sp-need">🗿 ${t(d.bead === 'iceEgg' ? '얼음 신전 ★2부터' : '이끼 숲 ★2부터')}</span>`
      : d.legend ? `<span class="buy-none">${t('🃏 세계수 카드')}</span>`
      : d.master ? `<span class="buy-none">${t('👑 숙련 5등급')}</span>`
      : d.wild ? `<span class="buy-none">🌙 ${t('밤손님')}</span>`
      : d.sky ? `<span class="buy-none">🔭 ${t('별자리 손님')}</span>`
      : d.river ? `<span class="buy-none">👑 ${t('물길 손님')}</span>`
      : d.merchant ? `<span class="buy-none">${t('🛒 상인 전용')}</span>`
      : d.id === 'solar' ? ubuy('solar')
      // 하나(max 개)만 둘 수 있는 것(랜드마크 등)을 이미 맵에 놓았으면 사기 대신 '놓았어요' (서버도 더 못 사게 막음)
      : d.max && state.decor.filter((x) => x.id === d.id).length >= d.max
      ? `<span class="buy-none" title="${t('{name|은} {n}개까지만 놓을 수 있어요', { name: tr(d.name), n: d.max })}">✅ ${t('놓았어요')}</span>`
      : d.prem ? (locked ? `<button class="pbtn buy" disabled>🔒 Lv.${d.level}</button>` : `<button class="pbtn buy prem" data-buy="${d.id}" ${premEnough(d) ? '' : 'disabled'}>✨${premPrice(d)}</button>`)
      : d.cost == null
      ? `<span class="buy-none">${t('1개뿐')}</span>`
      : houseLocked(d) ? `<button class="pbtn buy" disabled title="${t('🏠 농가 {n}단계부터 지을 수 있어요', { n: d.house })}">🔒 🏠${d.house}${t('단계')}</button>`
      : locked ? `<button class="pbtn buy" disabled title="${t('농장 레벨 {n}부터 살 수 있어요', { n: d.level })}">🔒 Lv.${d.level}</button>`
      : `<button class="pbtn buy" data-buy="${d.id}" ${state.coins < d.cost ? 'disabled' : ''} title="${t('{name} 사기', { name: d.name })} · ${d.cost.toLocaleString()}🪙">${fmtCost(d.cost)}🪙 ${t('사기')}</button>`;
    // 효과가 개수 한도까지만인 것(풍차·해바라기·수정 정원): 놓인 수/한도. 다 차면 회색 '최대' — 더 놓아도 장식으로만
    const cap = state.fxCaps?.[d.id], placed = cap ? state.decor.filter((x) => x.id === d.id).length : 0;
    const perk = d.id === 'waterwheel' && state.decor.some((x) => x.id === d.id) ? (state.wheel?.on ? `🌊 ${t('밭 {n}곳', { n: state.wheel.fields.length })}` : t('💧 물길을 이어요')) : d.id === 'greenhouse' && (state.ghCap || 1) > 1 ? `🏡 ${ghCount() + (state.ghStored || 0)}/${state.ghCap}` : d.id === 'solar' ? '☀️ +20%' : d.id === 'sunflower-bed' ? `☀️ +${pctText(sunflowerPct(state.sunflowerCount ?? state.decor.filter((x) => x.id === d.id).length))}%` : cap && placed >= cap ? `${t('효과 최대')} ${placed}/${cap}` : cap ? `${d.short} · ${placed}/${cap}` : d.short;
    // 누가 사는 집인지: 반려동물 집은 그 동물, 요정의 집은 요정 얼굴. 여왕 요정의 집은 금빛 테두리
    const face = d.pet ? `pet-${d.pet}-face` : FAIRY_FACE[d.id];
    // 효과 뱃지: 효과가 있는 것만 (반려동물 집은 얼굴 뱃지가 대신, 보는 재미뿐인 것은 없음). 개수는 아래 '📍 놓기 ×n' 에도 있어서 뱃지가 그 자리를 씀
    const badge = perk && !d.look && !face ? fxBadge(d.id === 'solar' ? '☀️' : d.short, cap && placed >= cap) : '';
    return `<div class="dcell${d.special ? ' special' : ''}"><div class="slot ${perk && !d.look ? 'effect' : ''} ${cap && placed >= cap ? 'capped' : ''} ${sel ? 'selected' : ''} ${n ? '' : 'none'} ${d.id === 'fairy-house-queen' ? 'queen' : ''}" data-decor="${d.id}" data-tip="${tip}">
        ${badge || `<span class="count">${n ? `×${n}` : ''}</span>`}${fresh.has(d.id) ? `<span class="new-tag">NEW</span>` : ''}${face ? `<img class="pet-badge" src="/assets/props/${face}.webp" alt="" />` : ''}${d.id === 'dig-site' && state.expedition?.early && state.expedition.maps ? `<span class="map-keep">🗺️ ${t('지도 {n}장', { n: state.expedition.maps })}</span>` : ''}
        <img src="${th.src}" style="filter:${spDark ? 'brightness(0) opacity(.35)' : th.filter}" alt="${d.name}" />
        <span>${d.special ? '✨ ' : ''}${d.name}</span>${perkLine(perk, d.look)}</div>${buy}</div>`;
  };
  const nf = state.inventory.field || 0;
  const gap = fieldGap();
  const field = `<div class="dcell"><div class="slot ${g?.newField ? 'selected' : ''} ${nf ? '' : 'none'}" data-field="1" data-tip="${t(nf ? '클릭해서 놓기' : '아래 버튼으로 사면 놓을 수 있어요. 놓인 밭은 맵에서 클릭해서 옮기세요')}">
      <span class="count">${nf ? `×${nf}` : ''}</span><img src="/assets/tiles/soil.svg" alt="" /><span>${t('밭 구획')}</span>${perkLine('🌾 4×4')}</div>${nf ? `<button class="pbtn place" data-place-field="1" title="${t('눌러서 들고 맵에 놓을 곳을 클릭')}">📍 ${t('놓기')}${nf > 1 ? ` ×${nf}` : ''}</button>`
      // 지금 밭을 다 안 넓혔으면 사기는 막혀 있으니, 그 대신 덜 넓힌 밭으로 데려가 '밭 +2칸' 카드를 여는 단추
      : gap ? `<button class="pbtn buy grow" data-growfield="1" title="${t('새 구획은 지금 밭을 모두 16칸까지 넓혀야 살 수 있어요')}">${t('넓히기')} <small>${gap.have}/16</small></button>` : ubuy('field')}</div>`;
  // 탭별 칸: [보유 개수, html, 가진 적 있음(놓았거나 보관함 · 지은 건물)]. 'fx' 탭엔 밭 구획·효과 건물이 앞에 옴
  const has = (id) => state.inventory[id] || 0;
  const got = (id) => has(id) > 0 || state.decor.some((x) => x.id === id) || (id === 'sprinkler' && (state.sprinklers || []).some((sp) => sp?.lv)) || (id === 'greenhouse' && (ghCount() > 0 || state.ghStored > 0));
  const cells = (cat, onlySet) => cat === PLACE_TAB.id
    ? decorTabs().filter((tb) => tb.id !== PLACE_TAB.id && tb.id !== BRIDGE_TAB.id && !BRUSH_TABS.has(tb.id)).flatMap((tb) => cells(tb.id)).filter(([n]) => n > 0) // 다리 탭은 다른 탭과 겹치니 빼고
    : cat === BRIDGE_TAB.id ? state.decorCatalog.filter((d) => BRIDGE_DECOR.has(d.id)).map((d) => [has(d.id), decorCell(d)])
    // 🎪 테마 소품: 묶음별 기본 소품 + ✨ 특상품 (특상품은 못 얻었어도 실루엣으로) · 탭 안에선 왼쪽에서 고른 묶음만
    // 🎁 이웃 꾸러미: 고른 사람의 꾸러미만
    : cat === 'gourmet' && onlySet ? (state.kitchenBoxes || []).filter((b) => b.id === onlySet).flatMap((b) => b.items.map((id) => state.decorCatalog.find((d) => d.id === id)).filter(Boolean).map((d) => [has(d.id), decorCell(d), got(d.id)]))
    : cat === 'sets' ? (state.themeSets || []).filter((st) => !onlySet || st.id === onlySet).flatMap((st) => [...st.items, ...(st.prem || []), ...st.special].map((id) => state.decorCatalog.find((d) => d.id === id)).filter(Boolean).map((d) => [has(d.id), decorCell(d), got(d.id)]))
    : [
    ...(cat === 'fx' ? [[nf, field, true], ...state.buildingCatalog.map((b, k) => [has(b.id), buildings[k], !!state.buildings[b.id] || has(b.id) > 0])] : []),
    // 상인 전용 희귀품은 가지고 있을 때만 (보관함에 있거나 놓여 있으면)
    // 🏠 농가 증축 전엔 그 단계 건물을 안 보여 줌 (증축 창에서 미리 알려 줌)
    ...state.decorCatalog.filter((d) => d.cat === cat && (!d.merchant || d.box || (d.trophy && state.expedition?.pieces && (!d.floor || state.expedition.heart?.floor > 1)) || has(d.id) || state.decor.some((x) => x.id === d.id)) && (!houseLocked(d) || got(d.id))).map((d) => [has(d.id), decorCell(d), got(d.id)]), // 🎁 이웃 꾸러미는 못 받았어도 실루엣으로 다 보임 · 🗿 보스 전리품은 첫 원정을 마친 뒤부터
  ];
  const counts = Object.fromEntries(decorTabs().map((tb) => [tb.id, BRUSH_TABS.has(tb.id) ? 0 : cells(tb.id).reduce((a, [n]) => a + n, 0)]));
  queueMicrotask(fitDecorTabs);
  paint($('decor-tabs'), barTabs().map((tb) => {
    const on = !decorQuery && (tb.id === decorTab || (tb === TOOLBOX_TAB && TOOL_IDS.has(decorTab))), n = tb === TOOLBOX_TAB ? counts[BRIDGE_TAB.id] : counts[tb.id];
    return `<button class="dtab ${tb.id === 'fx' ? 'fx' : ''} ${tb.id === PLACE_TAB.id ? 'place' : ''} ${on ? 'on' : ''} ${state.decorCatalog.some((d) => d.cat === tb.id && fresh.has(d.id)) ? 'has-new' : ''}" data-tab="${tb.id}" title="${tb.desc}">${tb.name}${n ? `<b class="n">${n}</b>` : ''}</button>`;
  }).join(''));
  $('decor-owned').classList.toggle('on', decorNew);
  $('decor-owned').hidden = !!decorQuery || TOOL_IDS.has(decorTab) || decorTab === PLACE_TAB.id;
  // 🧰 도구 탭 안: 왼쪽에 붓 묶음 고르는 작은 단추
  const toolSub = () => `<div class="tool-sub">${TOOL_VIEWS.map((v) => `<button class="${v.id === decorTab ? 'on' : ''}" data-subtab="${v.id}" title="${v.desc}">${v.name}${v === BRIDGE_TAB && counts[v.id] ? `<b class="n">${counts[v.id]}</b>` : ''}</button>`).join('')}</div>`;
  // 🎪 테마 소품 탭 안: 왼쪽 작은 칸 — 위엔 보고 있는 묶음 이름, 아래엔 열 묶음 그림 단추 (안 열린 묶음은 흐리게)
  const sets = state.themeSets || [];
  if (!sets.some((st) => st.id === decorSet)) decorSet = [...sets].reverse().find((st) => state.level >= st.level)?.id || sets[0]?.id;
  const setSub = () => {
    const cur = sets.find((st) => st.id === decorSet), lock = state.level < cur.level;
    return `<div class="set-pick"><div class="sp-cur"><b>${cur.emoji}</b><span>${tr(cur.name)}</span><small>${lock ? `🔒 Lv.${cur.level}` : `Lv.${cur.level}`}</small></div><div class="sp-grid">${sets.map((st) => {
      const own = [...st.items, ...(st.prem || []), ...st.special].some((id) => got(id));
      return `<button class="${st.id === decorSet ? 'on' : ''}${state.level < st.level ? ' locked' : ''}${own ? ' own' : ''}" data-setpick="${st.id}">${st.emoji}</button>`;
    }).join('')}</div></div>`;
  };
  // 🎁 이웃 꾸러미 탭 안: 왼쪽 작은 칸 — 위엔 보고 있는 사람과 모은 수, 아래엔 사람별 단추 (아직 특등급 주문을 안 내는 단골은 흐리게)
  const boxes = state.kitchenBoxes || [];
  if (!boxes.some((b) => b.id === decorBox)) decorBox = boxes[0]?.id;
  const boxSub = () => {
    const cur = boxes.find((b) => b.id === decorBox), n = cur.items.filter((id) => got(id)).length;
    const face = (b) => (VILLAGERS[b.from]?.img ? `<img src="/assets/portraits/${VILLAGERS[b.from].img}.webp" alt="">` : `<i>${VILLAGERS[b.from]?.face || b.emoji}</i>`); // 이웃 초상화의 얼굴 (없으면 이모지)
    return `<div class="set-pick box-pick"><div class="sp-cur"><b class="bp-face">${face(cur)}</b><span>${tr(cur.from)}</span><small>${cur.open ? `${n}/${cur.items.length}` : `🔒 💛${state.boxHearts}`}</small></div><div class="sp-grid">${boxes.map((b) => {
      const own = b.items.some((id) => got(id));
      return `<button class="${b.id === decorBox ? 'on' : ''}${b.open ? '' : ' locked'}${own ? ' own' : ''}" data-boxpick="${b.id}" title="${tr(b.from)}">${face(b)}</button>`;
    }).join('')}</div></div>`;
  };
  let body;
  if (decorQuery) {
    const norm = (x) => String(x ?? '').toLowerCase().replace(/\s+/g, ''), q = norm(decorQuery);
    const hit = (...names) => names.some((x) => norm(x).includes(q));
    const found = [
      ...state.decorCatalog.filter((d) => (!d.merchant || got(d.id)) && (!houseLocked(d) || got(d.id)) && hit(d.name, tr(d.name), d.id)).map(decorCell),
      ...state.buildingCatalog.flatMap((b, k) => (hit(b.name, tr(b.name), b.id) ? [buildings[k]] : [])),
      ...(hit('밭 구획', t('밭 구획')) ? [field] : []),
      ...BRUSHES.filter((b) => hit(b.name, tr(b.name), b.id)).map(brushCell),
      ...(hit('모노레일 열차', t('모노레일 열차'), 'monorail', 'train') ? [trainCell()] : []),
      ...(hit('정류장', t('정류장'), '모노레일', 'station', 'monorail') ? [stationCell()] : []),
    ];
    body = found.join('') || `<div class="decor-empty">${t('「{q}」에 맞는 꾸미기가 없어요', { q: esc(decorQuery) })}</div>`;
  } else if (decorTab === 'tools') {
    // 🖌️ 붓 크기 칸: 누를 때마다 1×1 ↔ 3×3 (흙길·돌바닥·낙엽·물길·지우기 붓에 씀)
    const n = scene.brushSize;
    const sizeCell = `<div class="dcell"><div class="slot brush brush-size ${n >= 3 ? 'selected' : ''}" data-brushsize title="${t('바닥 붓 크기 — 누를 때마다 1×1 ↔ 3×3 (S)')}"><span class="bs-grid n${n}">${'<i></i>'.repeat(n * n)}</span><span>${t('붓 {n}×{n}', { n })}</span></div><span class="buy-none">${t(n >= 3 ? '넓게 칠해요' : '한 칸씩 칠해요')}</span></div>`;
    body = toolSub() + sizeCell + brushes('tools');
  }
  else if (decorTab === 'fences') body = toolSub() + brushes('fences');
  else if (decorTab === 'floors' || decorTab === 'paths') body = toolSub() + brushes(decorTab);
  else if (decorTab === BRIDGE_TAB.id) body = toolSub() + brushes('bridges') + cells(BRIDGE_TAB.id).map(([, h]) => h).join('');
  else if (decorTab === RAIL_TAB.id) body = toolSub() + trainCell() + brushes('rails') + stationCell() + themeCells();
  else if (decorTab === 'gourmet' && boxes.length) {
    const list = cells('gourmet', decorBox).filter(([, , own]) => !decorNew || !own).map(([, h]) => h);
    const cur = boxes.find((b) => b.id === decorBox); // 🔒 아직 특등급 주문을 안 내는 이웃의 꾸러미: 흐리게 하고 그 위에 한마디 (하트 조건은 왼쪽 칸에)
    body = boxSub() + (cur && !cur.open ? `<div class="box-locked"><div class="box-dim">${list.join('')}</div><span class="box-lock-tag">🔒 ${t('단골이 되면 꺼내 줄게요')}</span></div>`
      : (list.join('') || `<div class="decor-empty">${t("이 꾸러미는 다 모았어요 — '안 가진 것만'을 끄면 모두 보여요")}</div>`) + `<div class="box-note">🎁 ${t('특등급 의뢰를 납품하면 가끔 나와요')}</div>`);
  }
  else if (decorTab === 'sets') {
    const list = cells('sets', decorSet).filter(([, , own]) => !decorNew || !own).map(([, h]) => h);
    body = setSub() + (list.join('') || `<div class="decor-empty">${t("이 묶음은 다 모았어요 — '안 가진 것만'을 끄면 모두 보여요")}</div>`);
  }
  else {
    const list = cells(decorTab).filter(([, , own]) => !decorNew || !own || decorTab === PLACE_TAB.id).map(([, h]) => h);
    body = list.join('') || `<div class="decor-empty">${t("이 분류는 다 모았어요 — '안 가진 것만'을 끄면 모두 보여요")}</div>`;
  }
  const slots = $('decor-slots');
  const view = decorQuery ? `?${decorQuery}` : decorTab, keep = slots.dataset.tab === view ? slots.scrollLeft : 0, html = iconize(body);
  // 내용이 그대로면 갈아 끼우지 않음 — 코인이 오를 때마다(약 1초) 단추를 새로 만들면, 누르는 사이 단추가 바뀐 클릭이 씹힘
  if (html !== slotsHtml || slots.dataset.tab !== view) {
    slotsHtml = html;
    slots.innerHTML = html; // keep-scroll-ok: 옆 스크롤은 바로 아래에서 keep 으로 되돌림
    fitSlotText(slots);
    slots.dataset.tab = view;
    slots.scrollLeft = keep;
    markSlotScroll();
  }
  refreshFxCard();
  $('decor-store').disabled = !g?.uid && !(!g && scene.sel?.decor.size) && !((g?.greenhouse || g?.station) && g.from != null);
  syncHeldTools();
  // 방금 산 것: 그 칸이 톡 튀며 초록으로 빛나고, 보이게 스크롤
  if (g?.fresh && !g.flashed) {
    g.flashed = true;
    const sel = g.newField ? '[data-field]' : g.building ? `[data-building="${g.building}"]` : `[data-decor="${g.id}"]`;
    const el = slots.querySelector(`.slot${sel}`);
    if (el) { el.classList.add('just-got'); el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }
  }
}
// 칸(80px)보다 긴 이름·효과 줄(특히 영어 'Polar bear cub snow den' 같은 것)은 칸에 꼭 맞게 글자만 줄임 (최소 9px)
function fitSlotText(root) {
  for (const sp of root.querySelectorAll('.slot > span:not(.count):not(.key):not(.cost):not(.axe)')) {
    sp.style.fontSize = sp.style.letterSpacing = '';
    // 글자 칸은 가운데 정렬이라 내용만큼 늘어남 → 칸(.slot)의 안쪽 너비와 견줌
    const cs = getComputedStyle(sp.parentElement), room = sp.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
    if (room <= 0 || sp.scrollWidth <= room || !sp.textContent.trim() || getComputedStyle(sp).position === 'absolute') continue; // 뱃지(제철 등)는 그대로
    const fs = parseFloat(getComputedStyle(sp).fontSize);
    sp.style.letterSpacing = '-.5px';
    sp.style.fontSize = `${Math.min(fs, Math.max(9, fs * room / sp.scrollWidth - 0.1)).toFixed(2)}px`;
  }
}
function setGhost(g) {
  const wasGroup = !!scene.ghost?.group;
  scene.ghost = g;
  if (wasGroup && !g?.group) scene.fencesChanged(); // 🔲 묶음을 내려놓음: 숨겨 둔 울타리를 다시 (옮겼으면 새 자리로)
  scene.cv.style.cursor = '';
  renderDecor(true);
  renderEditHelp();
}
// ---------- 🔲 여러 개 고르기·한꺼번에 옮기기 ----------
// 상자(Shift+끌기): 🧱 울타리 탭은 울타리만, 장식 탭(📦 놓을 것 포함)은 종류 상관없이 장식·밭 전부 (scene.selMode). 길·다리·모노레일 탭은 상자 없음.
// 울타리 ↔ 장식처럼 고르는 갈래가 바뀌면 고른 것은 풀림 (장식 탭끼리 옮겨 다니는 건 그대로)
let selKind = null, groupUndoReady = null; // groupUndoReady: 방금 한꺼번에 옮긴 칸 수 { di, dj } (↩ 되돌리기)
const catOf = (id) => state?.decorCatalog.find((x) => x.id === id)?.cat;
function syncSelMode() {
  const tab = editing ? decorTab : null;
  const kind = !tab ? null : tab === FENCE_TAB.id ? 'fences' : tab === PLACE_TAB.id || (state?.decorCats || []).some((c) => c.id === tab) ? 'decor' : null;
  if (kind !== selKind) { selKind = kind; groupUndoReady = null; scene.clearSel(); }
  const had = !!scene.selMode;
  scene.selMode = kind === 'fences' ? { fences: true } : kind === 'decor' ? { pick: () => true, fields: true } : null;
  if (had !== !!scene.selMode) renderEditHelp(); // 안내 줄의 'Shift+끌기' 도 탭 따라
}
function toggleSelAt(tile) {
  const pk = scene.pickAt(tile.x, tile.y, tile.i, tile.j);
  if (pk?.kind === 'decor') return scene.toggleSel('decor', pk.d.uid);
  if (pk?.kind === 'field') return scene.toggleSel('fields', pk.k);
  const fk = scene.fenceNear(tile);
  if (fk) return scene.toggleSel('fences', fk);
  if (pk) toast(t('건물은 함께 옮길 수 없어요'));
}
function selSummary() {
  const S = scene.sel, cnt = new Map();
  for (const uid of S.decor) { const c = catOf(state.decor.find((x) => x.uid === uid)?.id); if (c) cnt.set(c, (cnt.get(c) || 0) + 1); }
  const parts = [...cnt].map(([c, n]) => `${tr(state.decorCats.find((x) => x.id === c)?.name || c)} ${n}`);
  if (S.fields.size) parts.push(`${t('🌾 밭')} ${S.fields.size}`);
  if (S.fences.size) parts.push(`${t('🧱 울타리')} ${S.fences.size}`);
  return t('{list} 고름', { list: parts.join(' · ') });
}
// 고른 것을 묶음째 들기: 누른 칸이 손잡이 (놓을 칸 - 누른 칸 만큼 다 같이 옮김)
function pickGroup(tile) {
  const S = scene.sel, items = state.decor.filter((d) => S.decor.has(d.uid)).map((d) => ({ ...d }));
  const fences = [...S.fences].filter((k) => state.fences?.[k]).map((k) => { const [i, j, side] = k.split(','); return { key: k, i: +i, j: +j, side, v: state.fences[k] }; });
  const fields = [...S.fields].filter((k) => state.fields?.[k]).map((k) => ({ k, i: state.fields[k].i, j: state.fields[k].j }));
  if (!items.length && !fences.length && !fields.length) return scene.clearSel();
  setGhost({ group: { items, fences, fields, ai: tile.i, aj: tile.j, uids: new Set(items.map((d) => d.uid)) } });
  scene.holdFences(new Set(fences.map((f) => f.key)), fields.length);
}
async function placeGroup(tile) {
  const G = scene.ghost.group, di = tile.i - G.ai, dj = tile.j - G.aj;
  if (!di && !dj) { setGhost(null); return true; } // 제자리에 내려놓음
  const why = scene.groupProblem(di, dj);
  if (why) { toast(t(why)); return false; }
  const r = await actResult({ type: 'moveGroup', di, dj, uids: G.items.map((d) => d.uid), fences: G.fences.map((f) => f.key), fields: G.fields.map((f) => f.k) });
  setGhost(null);
  if (!r.ok) return false;
  scene.shiftSel(di, dj);
  groupUndoReady = { di, dj };
  toast(t('🔲 {n}개를 함께 옮겼어요', { n: r.moved + r.fences + (r.fields || 0) }));
  renderEditHelp();
  return true;
}
async function undoGroup() {
  const u = groupUndoReady;
  groupUndoReady = null;
  const r = await actResult({ type: 'undoMoveGroup' });
  if (r.ok) { scene.shiftSel(-u.di, -u.dj); scene.fencesChanged(); toast(t('↩ 함께 옮긴 것을 원래 자리로 돌려놨어요')); }
  renderEditHelp();
}
async function storeSel() {
  const uids = [...scene.sel.decor], fence = scene.sel.fences.size + scene.sel.fields.size;
  const r = await actResult({ type: 'storeGroup', uids });
  if (!r.ok) return;
  groupUndoReady = null;
  scene.sel.decor.clear();
  scene.addSel({});
  toast(fence ? t('📦 {n}개를 보관함에 넣었어요 (울타리·밭은 그대로)', { n: r.n }) : t('📦 {n}개를 보관함에 넣었어요', { n: r.n }));
}
async function onDecorTile(tile, e) {
  const g = scene.ghost;
  if (g?.brush) return; // 칠하기는 누르는 순간 처리됨
  if (g?.station) return placeStation(tile, g);
  if (g?.sprinkler) {
    // 🚿 누른 밭 구획 가운데에 설치 / 있으면 한 레벨 증축 (손에 그대로 들고 있어 다른 밭도 계속)
    const k = scene.fieldAt(tile.i, tile.j);
    if (k < 0) return toast(t('🚿 밭 구획을 눌러 가운데에 설치해요'));
    const lv = state.sprinklers?.[k]?.lv || 0;
    const r = await actResult({ type: 'upgradeSprinkler', field: k });
    if (r.ok) toast(`🚿 ${[...(lv ? [] : [t('스프링클러를 세웠어요!')]), ...sprGain([state.sprinklers[k]], state.feedLv, () => r.lv)].join(' · ')}`);
    return r.ok;
  }
  if (g?.greenhouse) {
    // 🏡 누른 밭 구획에 새로 씌우기 (한 채마다 값) · 온실 있는 밭을 누르면 그 온실을 들고, 다음에 누른 밭으로 옮김 (공짜)
    const k = scene.fieldAt(tile.i, tile.j);
    if (k < 0) return toast(t('🏡 밭 구획을 눌러 온실을 씌워요'));
    if ((state.greenhouses || []).includes(k)) {
      if (g.from === k) return;
      if (g.from != null) return toast(t('🏡 이 밭엔 벌써 온실이 있어요'));
      setGhost({ greenhouse: true, from: k });
      return toast(t('🏡 온실을 들었어요 — 옮길 밭 구획을 누르세요 (Esc: 취소)'));
    }
    if (g.move && g.from == null) return toast(t('🏡 옮길 온실이 있는 밭 구획을 먼저 누르세요'));
    if (g.from == null && !(state.ghStored > 0) && !(await askBuy(tr(decorName('greenhouse')), state.decorCatalog.find((d) => d.id === 'greenhouse')?.cost))) return false;
    const r = await actResult({ type: 'placeGreenhouse', field: k, ...(g.from != null ? { from: g.from } : {}) });
    if (!r.ok) return false;
    setGhost(null);
    if (r.moved) toast(t('🏡 온실을 옮겼어요'));
    else if (r.first) showGreenhouseIntro();
    else toast(t('🏡 온실을 씌웠어요 ({n}/{c})', { n: ghCount(), c: state.ghCap }));
    return true;
  }
  if (!g) {
    // 🔲 Shift+클릭: 하나씩 넣고 빼기 (어느 탭 것이든) · 고른 것을 누르면 묶음째 들기 · 다른 곳을 누르면 고른 것은 풀림
    if (e?.shiftKey) return toggleSelAt(tile);
    const grab = scene.grabAt(tile);
    if (grab?.sel) return pickGroup(tile);
    // 🧱 울타리를 누름: 이어진 울타리를 통째로 선택 (그대로 끌거나 한 번 더 누르면 묶음째 들기)
    if (grab?.fence) return scene.selectFenceRun(grab.fence);
    if (scene.sel) { scene.clearSel(); if (!grab) return; } // 빈 곳을 누르면 선택만 풂
    // 꾸미기 중 눈사람을 누르면 치움
    const sm = scene.snowmanAt(tile);
    if (sm) { if (await act({ type: 'removeSnowman', i: sm.i, j: sm.j })) toast(t('⛄ 눈사람을 치웠어요')); return; }
    const pk = scene.pickAt(tile.x, tile.y, tile.i, tile.j);
    if (pk?.kind === 'decor') return setGhost({ ...pk.d });
    if (pk?.kind === 'station') return setGhost({ station: true, from: `${pk.i},${pk.j}` }); // 🚉 옮기거나 치우기
    const b = pk?.kind === 'building' ? pk.name : null;
    const fk = pk?.kind === 'field' ? pk.k : -1;
    if (fk >= 0) {
      const f = state.fields[fk];
      toast(t('밭 옮기는 중 — 놓을 곳을 클릭 (작물도 같이 옮겨져요, Esc: 취소)'));
      return setGhost({ field: fk, di: f.i - tile.i, dj: f.j - tile.j });
    }
    if (b) {
      const o = state.buildings[b];
      toast(t('{name} 옮기는 중 — 놓을 곳을 클릭 (Esc: 취소)', { name: BUILDING_KO[b] }));
      return setGhost({ building: b, di: o.i - tile.i, dj: o.j - tile.j, flip: !!o.flip });
    }
    return;
  }
  if (g.group) return placeGroup(tile);
  if (g.field !== undefined || g.newField) {
    const i = g.newField ? tile.i - 1 : tile.i + g.di, j = g.newField ? tile.j - 1 : tile.j + g.dj;
    if (!scene.canPlaceField(i, j, g.newField ? -1 : g.field)) return toast(t('여기엔 놓을 수 없어요 — 울타리까지 들어갈 빈 땅이 필요해요'));
    if (!(await payHeld(g))) return false;
    const ok = await act(g.newField ? { type: 'placeField', i, j } : { type: 'moveField', index: g.field, i, j });
    if (ok && g.newField) toast(t('새 밭 구획! 잠긴 칸을 눌러 넓혀요 — 문 앞까지 길도 칠해 주세요'));
    setGhost(null);
    return ok;
  }
  if (g.building) {
    const i = tile.i + g.di, j = tile.j + g.dj;
    if (!scene.canPlaceBuilding(g.building, i, j, g.flip)) return toast(t('여기엔 놓을 수 없어요 — 밭·물길·다른 건물·장식과 겹쳐요'));
    if (!(await payHeld(g))) return false;
    const ok = await act({ type: g.isNew ? 'placeBuilding' : 'moveBuilding', id: g.building, i, j, flip: g.flip });
    if (ok && g.isNew && g.building === 'barn') localStorage.setItem(BARN_NEW, 'say');
    if (ok) toast(t(g.isNew ? '{name} 완공! 맵에서 건물을 누르면 Lv 를 올릴 수 있어요 — 문 앞까지 길도 칠해 주세요' : '{name|을} 옮겼어요 — 문 앞까지 길을 칠해 주세요', { name: BUILDING_KO[g.building] }));
    setGhost(null);
    return ok;
  }
  if (!scene.canPlace(tile.i, tile.j, g.uid || 0, footOf(g.id), g.id, g.flip)) {
    const why = scene.plateauProblem(tile.i, tile.j, footOf(g.id), g.id) || (g.id === 'stepping-stones' ? scene.stoneProblem(tile.i, tile.j, g.flip) : g.id === 'ice-fishing' ? scene.iceFishingProblem(tile.i, tile.j, footOf(g.id)) : g.id === 'swan-dock' ? scene.dockProblem(tile.i, tile.j) : g.id === 'fishing-pier' ? scene.pierProblem(tile.i, tile.j, footOf(g.id)) : ''); // 물 위 디딤돌·얼음 낚시터·물가 선착장은 왜 안 되는지
    return toast(t(why || (PASS_UNDER.has(g.id) ? '여기엔 놓을 수 없어요 — 문 앞이면 R 로 방향을 돌려 보세요' : '여기엔 놓을 수 없어요')));
  }
  if (g.uid) {
    const hv = g.id === 'beehive' && scene.hiveInfo(tile.i, tile.j, g.uid); // 놓기 전에 셈 (놓은 뒤엔 자기 자신이 겹쳐 셈)
    const ok = await act({ type: 'moveDecor', uid: g.uid, i: tile.i, j: tile.j, flip: g.flip, back: g.back, size: g.size });
    if (ok) hiveToast(hv);
    setGhost(null);
    return ok;
  }
  if (!(await payHeld(g))) return false;
  // 가진 게 없으면 누른 자리에 하나 사서 바로 놓음. 큰 것(코인의 절반 넘게)은 물어보고, 하나만 놓고 내려놓음
  const stamp = g.stamp && !(state.inventory[g.id] > 0), cost = (stamp && state.decorCatalog.find((d) => d.id === g.id)?.cost) || 0, big = bigSpend(cost);
  if (stamp && !(await askBuy(tr(decorName(g.id)), cost))) return false;
  const hv = g.id === 'beehive' && scene.hiveInfo(tile.i, tile.j);
  const cap = state.fxCaps?.[g.id], over = cap && state.decor.filter((x) => x.id === g.id).length >= cap;
  if (g.id === 'spirit-gate' && spirit()) holdUntil = performance.now() + 2500; // 🌀 놓였다는 답이 오는 틈에 밀린 창이 돌문이 열리는 장면보다 먼저 뜨지 않게
  const ok = await act({ type: stamp ? 'buyPlaceDecor' : 'placeDecor', id: g.id, i: tile.i, j: tile.j, flip: g.flip, back: g.back, size: g.size });
  if (ok && g.id === 'spirit-gate' && gatePlaced()) return ok;
  if (ok && isMat(g.id) && state.flea && (g.flea || !state.flea.slots.some(Boolean))) { setGhost(null); setEditing(false); setTimeout(() => fleaUi.sheet(), 450); return ok; } // 🧺 막 편 돗자리: 바로 물건을 올려 보게
  if (ok) hiveToast(hv);
  if (ok && over) toast(t('{name}의 효과는 {n}개까지라, 이건 장식으로만 놓였어요 (효과는 이미 최대)', { name: decorName(g.id), n: cap }), 4500);
  // 남은 게 있으면 계속 들고 있어서 연달아 놓을 수 있게 (끌어다 놓기로 놓았으면 내려놓음).
  // 사서 놓는 중이면 계속 들고, 누를 때마다 하나씩 사서 놓음 (Esc 로 그만)
  if (slotDrag?.carry) setGhost(null);
  else if ((state.inventory[g.id] || 0) > 0) setGhost(g);
  else if (g.buy && !(ok && big) && buyableDecor(g.id)) setGhost({ ...g, n: (g.n || 0) + (ok ? 1 : 0) });
  else {
    const cost = state.decorCatalog.find((d) => d.id === g.id)?.cost ?? 0;
    if (g.n && ok && !big) toast(t(state.coins < cost ? '🪙 코인이 모자라 연속 놓기를 마쳤어요' : '더 살 수 없어서 연속 놓기를 마쳤어요'));
    setGhost(null);
  }
  return ok;
}
// 벌통을 놓은 뒤: 실제로 더 빨라진 밭 칸 수를 알려 줌 (주변에 밭이 없거나, 다른 벌통들로 이미 최대면 효과가 없다고)
function hiveToast(H) {
  if (!H) return;
  if (!H.plots.length) return toast(t('⚠️ 벌통 둘레 {r}칸 안에 밭이 없어서 효과가 없어요 — 밭 가까이에 놓아 주세요', { r: H.range }), 5000);
  if (!H.gain) return toast(t('⚠️ 둘레 밭은 다른 벌통들로 이미 최대(+{p}%)라 효과가 없어요 — 벌통이 없는 밭 가까이에 놓아 주세요', { p: Math.round(H.max * 100) }), 5000);
  toast(H.maxed ? t('🐝 밭 {n}칸이 더 빨리 자라요 ({m}칸은 이미 최대)', { n: H.gain, m: H.maxed }) : t('🐝 벌통 둘레 밭 {n}칸이 20% 빨리 자라요', { n: H.gain }), 2600);
}
// 장식 줄의 칸을 눌러 맵으로 끌어다 놓기 (그냥 클릭하면 예전처럼 들기)
// 🔎 꾸미기 칸 효과 카드: 마우스를 올리면 바로(터치는 꾹 누르면) 칸 위에 — 무슨 효과인지 · 지금 몇 개가 효과를 내는지 · 들면 맵에 무엇이 보이는지
const fxCard = Object.assign(document.createElement('div'), { className: 'fx-card', hidden: true });
document.body.append(fxCard);
let fxCardKey = null, fxCardHold = null;
const RANGE_PETS = new Set(['rabbit', 'hedgehog', 'hamster', 'capybara']); // 둘레에 효과를 주는 반려동물 (하트 5개)
function fxCardBody(slot) {
  const bid = slot.dataset.building, foot = slot.dataset.tip ? `<div class="fx-foot">${slot.dataset.tip}</div>` : '';
  const head = (src, filter, name, tag = '') => `<div class="fx-head"><img class="th" src="${src}" style="filter:${filter || 'none'}" alt=""><b>${name}</b>${tag}</div>`;
  if (slot.dataset.field) {
    // 밭 구획: 무엇인지 + 지금 왜 못 사는지 (밭을 덜 넓힘 · 농장 레벨) — 막힌 이유를 숨은 툴팁에만 두지 않음
    const u = state.upgrades.find((x) => x.id === 'field'), gp = fieldGap(), nf = state.inventory.field || 0;
    const rows = [`<div class="fx-main">${t('🌾 밭 16칸(4×4)을 하나 더 놓아요 — 4칸부터 시작해 밭 확장으로 16칸까지 넓혀요')}</div>`];
    if (nf) rows.push(`<div class="fx-hint">${t('📍 산 구획 {n}개를 맵에 놓아 주세요', { n: nf })}</div>`);
    else if (gp) rows.push(`<div class="fx-hint">${t('🟫 새 구획은 지금 밭을 모두 16칸까지 넓혀야 살 수 있어요 — 남은 {n}칸 (넓히기 {k}번)', { n: gp.left, k: Math.ceil(gp.left / 2) })}</div>`);
    if (!nf && u?.cost == null && u?.nextAt) rows.push(`<div class="fx-sub">${t('🔒 농장 Lv.{n}이 되면 다음 구획이 열려요', { n: u.nextAt })}</div>`);
    else if (!nf && u?.cost == null) rows.push(`<div class="fx-sub">${t('밭 구획을 모두 샀어요')}</div>`);
    return head('/assets/tiles/soil.svg', '', t('밭 구획')) + rows.join('') + foot;
  }
  if (bid) {
    const b = state.buildingCatalog.find((x) => x.id === bid);
    return b ? head(buildingSrc(b.id, state.upgrades.find((u) => u.id === b.id)?.level), '', tr(b.name)) + `<div class="fx-main">${tr(b.perk)}</div>` + foot : '';
  }
  const d = state.decorCatalog.find((x) => x.id === slot.dataset.decor);
  if (!d) return '';
  const th = decorThumb(d.id), use = decorUse(d), sp = d.pet?.split('-')[0];
  const tag = d.season ? ` <span class="m-season ${d.season}">${t({ winter: '❄️ 겨울 한정', spring: '🌸 봄 한정', summer: '☀️ 여름 한정', autumn: '🍁 가을 한정' }[d.season])}</span>` : '';
  const rows = [use ? `<div class="fx-main${d.look ? ' look' : ''}">${use}</div>` : `<div class="fx-main look">${t('🎨 효과는 없고 맵을 꾸며 줘요')}</div>`];
  if (sp && (state.petSkills?.[d.pet] || state.petSkills?.[sp])) rows.push(`<div class="fx-sub">${t('🐾 하트 {h}개가 되면: {skill}', { h: state.petHeartsAt?.skill || 5, skill: tr(state.petSkills[d.pet] || state.petSkills[sp]) })}</div>`);
  const cap = state.fxCaps?.[d.id];
  if (cap) {
    const placed = state.decor.filter((x) => x.id === d.id).length, next = state.fxCapNext?.[d.id];
    rows.push(`<div class="fx-sub">${placed >= cap ? t('효과는 {n}개까지라 더 놓아도 장식으로만 놓여요', { n: cap }) : t('효과 {a}/{n}개 놓음', { a: placed, n: cap })}${next ? ` · ${t('농장 Lv.{lv}이 되면 {n}개까지 효과가 늘어요', { lv: next, n: cap + 1 })}` : ''}</div>`);
  }
  if (d.desc) rows.push(`<div class="fx-sub">${tr(d.desc)}</div>`);
  if (PEN_KINDS.includes(d.id)) rows.push(`<div class="fx-hint">${t('📍 들고 맵에 올리면 둘레 칸이 보여요 — 초록은 꾸민 칸, 빨강은 붙은 목장·닭장')}</div>`);
  else if (d.id === 'beehive' || RANGE_PETS.has(sp)) rows.push(`<div class="fx-hint">${t('📍 들고 맵에 올리면 효과가 닿는 곳이 보여요')}</div>`);
  return head(th.src, th.filter, tr(d.name), tag) + rows.join('') + foot;
}
function showFxCard(slot) {
  const html = fxCardBody(slot);
  if (!html) return hideFxCard();
  fxCardKey = fxKeyOf(slot);
  fxCard.innerHTML = iconize(html);
  fxCard.hidden = false;
  const r = slot.getBoundingClientRect(), w = fxCard.offsetWidth, h = fxCard.offsetHeight;
  fxCard.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  fxCard.style.top = `${r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8}px`;
}
const fxKeyOf = (slot) => (slot.dataset.field ? 'f:1' : slot.dataset.building ? `b:${slot.dataset.building}` : `d:${slot.dataset.decor}`);
function hideFxCard() {
  clearTimeout(fxCardHold);
  fxCard.hidden = true;
  fxCardKey = null;
}
// 장식 줄을 다시 그리면 칸이 새로 생기므로 같은 칸을 찾아 카드도 새로 (값·개수가 바뀌었을 수 있음)
function refreshFxCard() {
  if (fxCard.hidden || !fxCardKey) return;
  const id = CSS.escape(fxCardKey.slice(2)), slot = $('decor-slots').querySelector(fxCardKey[0] === 'f' ? '.slot[data-field]' : fxCardKey[0] === 'b' ? `.slot[data-building="${id}"]` : `.slot[data-decor="${id}"]`);
  if (slot && !$('decorbar').hidden) showFxCard(slot); else hideFxCard();
}
$('decor-slots').addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const slot = e.target.closest('.slot[data-decor], .slot[data-building], .slot[data-field]');
  if (!slot || slotPan?.on || slotDrag?.carry) return hideFxCard();
  if (fxCard.hidden || fxCardKey !== fxKeyOf(slot)) showFxCard(slot);
});
$('decor-slots').addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hideFxCard(); });
$('decor-slots').addEventListener('scroll', hideFxCard);
// 터치: 칸을 꾹 누르면 카드 (손을 떼도 그 칸을 집지 않음) · 다른 데를 누르면 닫힘
$('decor-slots').addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return hideFxCard();
  hideFxCard();
  const slot = e.target.closest('.slot[data-decor], .slot[data-building], .slot[data-field]');
  if (slot) fxCardHold = setTimeout(() => { if (!slotDrag?.carry && !slotPan?.on) { showFxCard(slot); suppressSlotClick = true; } }, 450);
});
window.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') { clearTimeout(fxCardHold); if (suppressSlotClick && !fxCard.hidden) setTimeout(() => (suppressSlotClick = false), 0); } });
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !fxCard.hidden && !$('decor-slots').contains(e.target)) hideFxCard(); }, true);

let slotDrag = null;
// 장식 줄을 옆으로 끌면 넘김 (칸 위에서 시작해도). 위로(맵 쪽으로) 끌면 예전처럼 그 장식을 들고 감
let slotPan = null;
$('decor-slots').addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.target.closest('[data-buy], [data-buybuilding], [data-buytrain], [data-buyrailtheme], [data-railtheme]')) return;
  const el = $('decor-slots');
  if (el.scrollWidth > el.clientWidth) slotPan = { x: e.clientX, y: e.clientY, left: el.scrollLeft, on: false };
  const slot = e.target.closest('[data-decor], [data-field], [data-building]');
  if (!slot) return;
  const bid = slot.dataset.building;
  const ghost = slot.dataset.field !== undefined
    ? state.inventory.field > 0 && { newField: true }
    : bid ? state.inventory[bid] > 0 && !state.buildings[bid] && newBuildingGhost(bid)
    : state.inventory[slot.dataset.decor] > 0 ? { id: slot.dataset.decor, flip: false } : newHold(slot.dataset.decor);
  if (!ghost) return;
  e.preventDefault(); // 그림이 브라우저 기본 드래그로 끌려가지 않게
  slotDrag = { x: e.clientX, y: e.clientY, ghost, carry: false };
});
window.addEventListener('pointermove', (e) => {
  if (slotPan) {
    const dx = e.clientX - slotPan.x, dy = e.clientY - slotPan.y;
    if (!slotPan.on && !slotDrag?.carry && Math.hypot(dx, dy) >= 6) {
      // 옆으로 더 많이 움직였으면 넘기기, 아니면(위아래) 들고 가기에 맡김
      if (Math.abs(dx) > Math.abs(dy)) { slotPan.on = true; slotDrag = null; $('decor-slots').classList.add('panning'); }
      else slotPan = null;
    }
    if (slotPan?.on) { $('decor-slots').scrollLeft = slotPan.left - dx; return; }
  }
  if (!slotDrag || slotDrag.dropped) return;
  if (!slotDrag.carry) {
    if (Math.hypot(e.clientX - slotDrag.x, e.clientY - slotDrag.y) < 6) return;
    slotDrag.carry = true;
    // 이미 크기·방향을 고른 같은 장식을 들고 있었으면 그대로 이어 씀
    const g = scene.ghost;
    setGhost(g && slotDrag.ghost.id && g.id === slotDrag.ghost.id && !g.uid ? g : slotDrag.ghost);
  }
  if (document.elementFromPoint(e.clientX, e.clientY) === scene.cv) scene.mouse(e);
  else scene.editTile = null; // 맵 밖(장식 줄 위)에선 미리보기 숨김
});
window.addEventListener('pointerup', async (e) => {
  if (slotPan) {
    const panned = slotPan.on;
    slotPan = null;
    if (panned) {
      $('decor-slots').classList.remove('panning');
      // 넘기고 손을 뗀 자리의 칸이 눌린 것으로 처리되지 않게
      suppressSlotClick = true;
      setTimeout(() => (suppressSlotClick = false), 0);
      return;
    }
  }
  const d = slotDrag;
  if (!d) return;
  if (!d.carry) { slotDrag = null; return; } // 그냥 클릭 → click 처리기가 들기
  d.dropped = true;
  const onMap = document.elementFromPoint(e.clientX, e.clientY) === scene.cv;
  if (!onMap || !(await onDecorTile(scene.tileAt(e)))) setGhost(null);
  slotDrag = null;
  suppressSlotClick = true;
  setTimeout(() => (suppressSlotClick = false), 0);
});
let suppressSlotClick = false;
async function storeHeld() {
  const g = scene.ghost;
  if (!g && scene.sel?.decor.size) return storeSel(); // 🔲 고른 장식 한꺼번에
  if (g?.greenhouse && g.from != null) { // 🏡 집어 든 온실을 벗겨 보관함으로 (다시 씌울 땐 공짜)
    if (await act({ type: 'storeGreenhouse', field: g.from })) toast(t('📦 온실을 벗겨 보관함에 넣었어요 — 다시 씌울 땐 공짜예요'));
    return setGhost(null);
  }
  if (g?.station) {
    if (g.from == null) return;
    if (await act({ type: 'moveStation', from: g.from })) toast(t('🧹 정류장을 치웠어요 · +{c}🪙', { c: fmt(removeFee(state.monorail.station)) }));
    return setGhost(null);
  }
  if (g?.building || g?.field !== undefined) return toast(t('건물·밭은 보관할 수 없어요'));
  if (!g?.uid) return;
  await act({ type: 'storeDecor', uid: g.uid });
  setGhost(null);
}
// 길 칠하기: 화면엔 바로 반영하고, 손을 떼면 서버로 한 번에 보냄
const pendingPaint = new Map();
const pendingFence = new Map(); // 🪵 울타리 변 "i,j,side" → [i, j, side, 값|null]
const pendingBridge = new Map(); // 🌉 다리 칸 "i,j" → [i, j, "종류:축"|null]
const pendingRail = new Map(); // 🚝 선로 칸 "i,j" → [i, j, 1|null]
const pendingChop = new Map();
let paintPoorToast = false;
// 🌊 물길 붓 칸 아래 글: 무료 칸이 있으면 그 수, 없으면 한 칸 값
const waterBrushText = () => (state.stream?.free ? t('무료 {f}칸', { f: state.stream.free }) : t('한 칸 {c}🪙', { c: fmt(state.stream?.cost ?? 0) }));
// 예전 저수지 칸(state.stream.pending): 화면을 처음 열 때 가장 큰 물에서 이어지게 한 번 깔아 둠 (서버는 깔 때까지 보너스를 그대로 셈)
let layingWater = false;
// 그 밭 칸의 성장 배율: Claude 작업 중 ×2 × 그 구획의 스프링클러
// 🏡 온실 안 제철 작물은 성장 +30%
const plotSpeed = (n) => state.plotRate?.[n] || state.speed || 1;
async function maybeLayWater() {
  if (layingWater || !(state?.stream?.pending > 0) || !scene.ready) return;
  layingWater = true;
  const tiles = scene.streamPlan(state.stream.pending);
  await actResult({ type: 'layWater', tiles });
  layingWater = false;
}
// 🍄 이끼 숲의 나무·버섯(베면 다시 안 남)과 개울에 처음 손대려는 순간: 멈추고 촌장 할아버지가 한마디. 그래도 하겠다고 한 뒤로는 안 물음
const FOREST_OK = { tree: 'ai-farm-forest-axe', brook: 'ai-farm-forest-brook' };
let forestStop = null; // 묻는 중이면 닫는 함수
function askForest(kind, tile, img) {
  if (localStorage.getItem(FOREST_OK[kind])) return false;
  scene.stopPaint(); clearTimeout(thanksTimer); const quiet = () => { forestStop = null; };
  forestStop = chiefForest($('thanks'), { kind, img, close: () => { quiet(); closeThanks(); }, keep: () => { if (kind !== 'brook') setGhost(null); }, go: () => { quiet(); localStorage.setItem(FOREST_OK[kind], '1'); onPaint(tile); flushPaint(); } });
  return true;
}
const mossOpen = () => !!state?.frontierOpen?.includes('moss');
function askAxe(tile, tiles) {
  if (!mossOpen()) return false; const hit = tiles.filter(([i, j]) => inMossLand(i, j)).flatMap(([i, j]) => scene.treeTiles.get(`${i},${j}`) || []); if (!hit.length) return false;
  const big = hit.map((tr) => /^moss-giant-([a-z]+)/.exec(tr.name)?.[1]).find(Boolean); return askForest('tree', tile, big && `/assets/props/moss-giant-${big}.webp`);
}
// 숲에 원래 있던 물 (메운 자리는 보통 땅)
const wildAt = (k) => state.ground[k] === 'water' && mossOpen() && mossGround().water.has(k) && !state.mossDry?.[k];
const onBrook = (tile, brush) => brush !== 'water' && scene.brushTiles(tile.i, tile.j, brush).some(([i, j]) => wildAt(`${i},${j}`) && scene.canPaint(i, j, brush));
function onPaint(tile) {
  if (forestStop) { if (!$('thanks').hidden && $('thanks').querySelector('.chief-map')) return; forestStop = null; }
  const brush = scene.ghost?.brush;
  if (brush === 'axe') {
    const tiles = scene.choppable(tile.i, tile.j);
    if (askAxe(tile, tiles)) return;
    for (const [i, j] of tiles) {
      state.cleared[`${i},${j}`] = 1;
      pendingChop.set(`${i},${j}`, [i, j]);
      scene.chopFx(i, j);
    }
    if (tiles.length) scene.groundChanged(); // 숲 그늘도 걷어냄
    return;
  }
  if (EDGE_BRUSH.has(brush)) return paintEdge(tile, brush);
  if (BRIDGE_BRUSH.has(brush)) return paintBridge(tile, brush);
  if (RAIL_BRUSH.has(brush)) return paintRail(tile, brush);
  if (!brush || !state) return;
  if (onBrook(tile, brush) && askForest('brook', tile)) return;
  for (const [i, j] of scene.brushTiles(tile.i, tile.j, brush)) paintTile(i, j, brush); // 🖌️ 3×3 붓이면 아홉 칸
}
function paintTile(ti, tj, brush) {
  if (!scene.canPaint(ti, tj, brush)) return;
  const tile = { i: ti, j: tj };
  const kind = brush === 'erase' ? null : brush, key = `${tile.i},${tile.j}`;
  const U = (state.groundUnder ||= {}), lay = layGround(state.ground[key], U[key], kind); // 🛤️🧱 길과 바닥은 겹침 (서버와 같은 규칙)
  if ((state.ground[key] ?? null) === lay.top && (U[key] ?? null) === lay.under) return;
  // 🌊 물길: 무료 칸부터, 없으면 코인 (서버가 다시 셈 — 여기선 미리 보여 주기만). 물길을 덮거나 지우면 무료 칸으로
  const S = state.stream;
  if (kind === 'water' && S) {
    if (S.free > 0) S.free--;
    else if (state.coins >= S.cost) state.coins -= S.cost;
    else { if (!paintPoorToast) toast(t('🪙 코인이 부족해요 — 물길 한 칸 {c}🪙', { c: fmt(S.cost) })); paintPoorToast = true; return; }
  }
  if (wildAt(key)) (state.mossDry ||= {})[key] = 1;
  else if (state.ground[key] === 'water' && S) S.free++;
  if (lay.top) state.ground[key] = lay.top;
  else delete state.ground[key];
  if (lay.under) U[key] = lay.under;
  else delete U[key];
  pendingPaint.set(key, [tile.i, tile.j, kind]);
  scene.groundChanged();
}
// ---------- 저수지·스프링클러가 바뀐 안내 (state.convertNote): 화면에 깔린 뒤 한 번, 다른 창이 없을 때 ----------
let convertOpen = false;
function syncConvertNote() { if (convertOpen && !state.convertNote) { $('convert-note').hidden = true; convertOpen = false; } } // 다른 창에서 이미 닫음
function maybeConvertNote() {
  const N = state?.convertNote, el = $('convert-note');
  if (!N || (N.tiles && state.stream?.pending)) return;
  if (convertOpen || rewardFor || diary.open || diary.recapOpen || !$('thanks').hidden || !versionChecked || pendingUpdate || recapDue() || merchantNotice || updateNotice) return;
  convertOpen = true;
  const K2 = (k) => `<kbd>${k}</kbd>`;
  const water = N.tiles ? `<section class="cv-sec">
      <div class="cv-head"><img src="/assets/tiles/water.svg" alt=""><b>${t('🛢️ 저수지 → 🌊 물길')}</b></div>
      <p>${t('상점의 저수지 증축이 없어지고, 연못에서 끌어오는 물길로 바뀌었어요. 올려 둔 저수지 {lv}단계는 물길 {n}칸이 되어 연못 둘레에 깔아 두었어요 — 💧 물 수집 보너스는 그대로예요.', { lv: N.reservoir, n: N.laid ?? N.tiles })}</p>
      <ul>
        <li>${t('처음 물보다 늘린 물길 한 칸마다 💧 +{p}% — 어디에 칠해도 돼요', { p: Math.round((state.stream?.each || 0.05) * 100) })}</li>
        <li>${t('🔨 꾸미기 → 길 도구 → 🌊 물길 붓으로 칠해요 · 한 칸마다 코인 (칸이 많을수록 조금씩 비싸져요)')}</li>
        <li>${t('칠하기: 꾹 눌렀다 끌기 · 한 칸: 클릭 · 그냥 끌기는 화면 이동 (휠 버튼으로 끌어도 돼요)')}</li>
        <li><b>${t('지우기')}</b>: ${t('길 도구의 🟩 지우기 붓으로 문지르면 물길이 풀밭으로 돌아가고, 그 칸은 무료 칸으로 돌려받아요 — 다른 곳에 다시 칠할 때 코인 대신 쓰여요. 흙길·돌바닥 붓으로 덮어도 같아요')}</li>
        <li>${t('잘못 칠했으면 {k} 로 방금 칠한 것을 되돌려요 (물길 코인도 돌려받아요)', { k: `${K2('⌘Z')} / ${K2('Ctrl+Z')}` })}</li>
        <li>${t('물길 위엔 디딤돌만 놓을 수 있어요 — 일꾼·동물은 디딤돌로 건너요')}</li>
      </ul></section>` : '';
  const spr = N.sprinkler ? `<section class="cv-sec">
      <div class="cv-head"><img src="/assets/props/sprinkler-2.webp" alt=""><b>${t('🚿 스프링클러 증축 → 밭 가운데 스프링클러')}</b></div>
      <p>${t('스프링클러가 밭 구획마다 가운데에 한 대씩 서요. 올려 둔 {lv}단계는 구획마다 스프링클러 Lv.{lv}이 되었어요 — 자라는 빠르기는 그대로예요.', { lv: N.sprinkler })}</p>
      <ul>
        <li>${t('레벨마다 그 밭 구획 16칸이 +15% 빨리 자라요 · Lv.5·Lv.10에 모습이 바뀌어요')}</li>
        <li>${t('농기구 줄의 스프링클러를 들고 밭을 누르면 그 밭 스프링클러가 좋아져요')}</li>
        <li>${t('스프링클러가 없는 밭은 🔨 꾸미기 → 🪵 농장 소품 탭의 스프링클러를 들고 그 밭을 눌러 세워요')}</li>
        <li>${t('밭을 옮기면 스프링클러도 같이 따라가요')}</li>
      </ul></section>` : '';
  const auto = state.upgrades.filter((u) => !OFF_SHOP.has(u.id)).map((u) => `${u.emoji} ${tr(u.name)}`).join(' · ');
  const shop = N.shop ? `<section class="cv-sec">
      <div class="cv-head"><span class="cv-emo">🛒</span><b>${t('상점이 없어지고 제자리로 옮겼어요')}</b></div>
      <p>${t('상점에 있던 것은 모두 맵이나 꾸미기에서 바로 해요. 사 둔 것·올려 둔 단계는 그대로예요.')}</p>
      <ul>
        <li><b>${t('🟫 밭 확장')}</b>: ${t('🔒 잠긴 밭 칸을 누르면 그 자리에서 2칸씩 넓혀요 — 가격은 상점 때와 같아요')}</li>
        <li>${t('한 구획(16칸)을 다 넓혔으면 🔨 꾸미기에서 새 밭 구획을 사서 놓아요')}</li>
        <li><b>${t('🏠 농가')}</b>: ${t('농가 건물을 누르면 {list}를 들일 수 있어요', { list: auto })}</li>
        <li>${t('창고·마을회관 레벨은 전처럼 그 건물을 눌러 올려요 · 단축키 B 는 없어졌어요')}</li>
      </ul></section>` : '';
  // keep-scroll-ok: 바뀐 점 안내 창은 한 번 띄움
  el.innerHTML = iconize(`<div class="r-card rw-card cv-card">
    <div class="r-head"><span class="r-tag">${t('🔔 바뀐 점')}</span></div>
    <div class="r-title">${t('상점이 없어지고 맵·꾸미기로 옮겨 왔어요')}</div>
    ${water}${spr}${shop}
    <div class="r-foot"><button class="pbtn alt" data-cv="go">🔨 ${t('꾸미러 가기')}</button><button class="pbtn" data-cv="ok">${t('알겠어요')}</button></div>
  </div>`);
  el.hidden = false;
}
$('convert-note').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cv]');
  if (!b) return;
  $('convert-note').hidden = true;
  await act({ type: 'dismissConvertNote' });
  convertOpen = false;
  if (b.dataset.cv === 'go') goTo({ to: 'tools' });
});
// ↩ 되돌리기: 칠하던 것을 먼저 보낸 뒤 마지막 한 번을 되돌림 (물길 코인·무료 칸도 서버가 돌려줌)
async function undoPaint() {
  if (groupUndoReady) return undoGroup(); // 🔲 방금 한꺼번에 옮긴 것부터
  await flushPaint();
  if (!(state?.paintUndo > 0)) return toast(t('되돌릴 칠하기가 없어요'));
  const r = await actResult({ type: 'undoPaint' });
  if (r.ok) { scene.groundChanged(); toast(r.coins ? t('↩ {n}칸 되돌렸어요 · 🪙 {c} 돌려받음', { n: r.n, c: fmt(r.coins) }) : t('↩ {n}칸 되돌렸어요', { n: r.n })); }
  renderEditHelp();
}
// 울타리 한 토막·다리 한 칸 값 (종류별, 서버가 state.paintCost 로 알려 줌)
const fenceCost = (v) => state?.paintCost?.fence?.[String(v).replace('-gate', '')] ?? 20;
const bridgeCost = (kind) => state?.paintCost?.bridge?.[kind] ?? 40;
const removeFee = (cost) => Math.round(cost * (state?.paintCost?.remove ?? 0.5)); // 울타리·다리·선로를 지우면 돌려받는 값
// 🪵 울타리 변 칠하기 (화면에 먼저 보여 주고 flushPaint 가 서버로). tile.fix: 끄는 방향이 정해져 첫 칸 변을 바꿔 칠함
let fenceToast = '';
const strokeNew = new Set(); // 이번 획에서 새로 세운 변 (첫 칸 고쳐 칠하기용)
function paintEdge(tile, brush) {
  if (!state) return;
  const F = (state.fences ||= {}), put = (i, j, side, v) => {
    const k = `${i},${j},${side}`;
    if (v) F[k] = v; else delete F[k];
    pendingFence.set(k, [i, j, side, v]);
  };
  if (tile.fix) { // 이번 획에서 새로 세운 것만 거둠
    const k = `${tile.i},${tile.j},${tile.fix}`;
    if (strokeNew.has(k)) { state.coins += fenceCost(F[k]); put(tile.i, tile.j, tile.fix, null); strokeNew.delete(k); }
  }
  const k = `${tile.i},${tile.j},${tile.side}`, cur = F[k] ?? null;
  if (brush === 'fence-erase') {
    if (!cur) return;
    state.coins += removeFee(fenceCost(cur)); // 지우면 반값을 돌려받음
    put(tile.i, tile.j, tile.side, null); scene.fencesChanged();
    return;
  }
  const why = scene.edgeProblem(tile.i, tile.j, tile.side, brush);
  if (why) { if (fenceToast !== why) toast(t(why)); fenceToast = why; scene.fencesChanged(); return; }
  const base = (v) => v?.replace('-gate', '');
  let v;
  if (brush === 'gate') v = cur.endsWith('-gate') ? base(cur) : `${base(cur)}-gate`;
  else v = BRUSHES.find((b) => b.id === brush).fence;
  if (v === cur) return;
  if (brush !== 'gate' && base(cur) !== v) {
    const c = fenceCost(v);
    if (state.coins < c) { if (!paintPoorToast) toast(t('🪙 코인이 부족해요 — 울타리 한 토막 {c}🪙', { c })); paintPoorToast = true; return; }
    state.coins -= c;
    if (!cur) strokeNew.add(k);
  }
  put(tile.i, tile.j, tile.side, v);
  scene.fencesChanged();
}
// 🌉 다리 칸 칠하기 (화면에 먼저, flushPaint 가 서버로). tile.axis: 건너는 방향. tile.refix: 이번 획 첫 칸의 축만 고침
const strokeBridge = new Set();
function paintBridge(tile, brush) {
  if (!state) return;
  const B = (state.bridges ||= {}), k = `${tile.i},${tile.j}`, cur = B[k] ?? null;
  const put = (v) => { if (v) B[k] = v; else delete B[k]; pendingBridge.set(k, [tile.i, tile.j, v]); scene.bridgesChanged(B); };
  if (brush === 'bridge-erase') {
    if (!cur) return;
    state.coins += removeFee(bridgeCost(cur.split(':')[0])); // 지우면 반값을 돌려받음
    put(null);
    return;
  }
  const kind = BRUSHES.find((b) => b.id === brush).bridge, v = `${kind}:${tile.axis}`;
  if (tile.refix) { if (strokeBridge.has(k) && cur && cur !== v && cur.split(':')[0] === kind) put(v); return; }
  const why = scene.bridgeProblem(tile.i, tile.j, brush);
  if (why) { if (fenceToast !== why) toast(t(why)); fenceToast = why; return; }
  if (cur === v) return;
  if (cur?.split(':')[0] !== kind) {
    const c = bridgeCost(kind);
    if (state.coins < c) { if (!paintPoorToast) toast(t('🪙 코인이 부족해요 — 다리 한 칸 {c}🪙', { c })); paintPoorToast = true; return; }
    state.coins -= c;
  }
  strokeBridge.add(k);
  put(v);
}
// 🚝 선로 칸 칠하기 (화면에 먼저, flushPaint 가 서버로)
function paintRail(tile, brush) {
  if (!state) return;
  const R = (state.rails ||= {}), k = `${tile.i},${tile.j}`, cur = R[k] ?? null, erase = brush === 'rail-erase';
  const why = scene.railProblem(tile.i, tile.j, brush);
  if (why) { const m = t(why[0], why[1]); if (fenceToast !== m) toast(m); fenceToast = m; return; }
  if (erase ? !cur : cur) return;
  if (erase) state.coins += removeFee(state.monorail.tile) + (cur === 2 ? removeFee(state.monorail.station) : 0); // 지우면 반값을 돌려받음
  else {
    const c = state.monorail.tile;
    if (state.coins < c) { if (!paintPoorToast) toast(t('🪙 코인이 부족해요 — 선로 한 칸 {c}🪙', { c: fmt(c) })); paintPoorToast = true; return; }
    state.coins -= c;
  }
  if (erase) delete R[k]; else R[k] = 1;
  pendingRail.set(k, [tile.i, tile.j, erase ? null : 1]);
  scene.railsChanged(R);
}
// 🚉 든 정류장을 누른 선로에: 새로 사서 세우기 · 집어 든 것(from)은 공짜로 옮기기. 놓았으면 true (끌어서 놓기도 같은 길)
let stationBusy = false;
async function placeStation({ i, j }, { from }) {
  if (stationBusy) return true;
  const k = `${i},${j}`;
  if (k === from) { setGhost(null); return true; } // 제자리에 내려놓음
  if (from == null && state.rails?.[k] === 2) { setGhost({ station: true, from: k }); return true; } // 새것을 든 채 있는 정류장을 누르면 그 정류장을 듦
  const why = scene.stationProblem(i, j, from);
  if (why) { toast(t(why[0], why[1])); return false; }
  stationBusy = true;
  try {
    if (from != null) {
      if (!(await act({ type: 'moveStation', from, to: k }))) return false;
      setGhost(null); toast(t('🚉 정류장을 옮겼어요'));
      return true;
    }
    const idle = !scene.railRunsAt(i, j);
    if (!(await askBuy(t('정류장'), state.monorail.station, 'half')) || !(await act({ type: 'paintRail', tiles: [[i, j, 2]] }))) return false;
    setGhost(null);
    toast(t(idle ? '🚝 정류장을 세웠어요! 이 노선에도 열차가 다녀요' : '🚉 정류장을 세웠어요! 열차가 여기에 섰다 가요'));
    return true;
  } finally { stationBusy = false; }
}
async function flushPaint() {
  fenceToast = '';
  strokeNew.clear();
  strokeBridge.clear();
  if (pendingRail.size) {
    const tiles = [...pendingRail.values()];
    const r = await actResult({ type: 'paintRail', tiles });
    if (r.poor) toast(t('🪙 코인이 모자라 선로를 다 깔지 못했어요'));
    if (r.full) toast(t('선로는 {n}칸까지예요', { n: state.monorail.max }));
    else if (!r.poor && state.train && state.monorail.station) { const e = tiles.findLast((e) => e[2]); if (e && !scene.railRunsAt(e[0], e[1]) && scene.railLinked(e[0], e[1])) toast(t('🚉 이 선로에 정류장을 세우면 열차가 와요')); }
    for (const e of tiles) { const k = `${e[0]},${e[1]}`; if (pendingRail.get(k)?.[2] === e[2]) pendingRail.delete(k); }
    renderEditHelp();
  }
  if (pendingBridge.size) {
    const tiles = [...pendingBridge.values()];
    const r = await actResult({ type: 'paintBridge', tiles });
    if (r.poor) toast(t('🪙 코인이 모자라 다리를 다 놓지 못했어요'));
    for (const e of tiles) { const k = `${e[0]},${e[1]}`; if (pendingBridge.get(k)?.[2] === e[2]) pendingBridge.delete(k); }
    renderEditHelp();
  }
  if (pendingFence.size) {
    const edges = [...pendingFence.values()];
    const r = await actResult({ type: 'paintFence', edges });
    if (r.poor) toast(t('🪙 코인이 모자라 울타리를 다 세우지 못했어요'));
    for (const e of edges) { const k = `${e[0]},${e[1]},${e[2]}`; if (pendingFence.get(k)?.[3] === e[3]) pendingFence.delete(k); }
    renderEditHelp();
  }
  if (pendingChop.size) {
    const tiles = [...pendingChop.values()];
    await act({ type: 'clearTrees', tiles });
    for (const [i, j] of tiles) pendingChop.delete(`${i},${j}`);
  }
  paintPoorToast = false;
  if (!pendingPaint.size) return;
  const tiles = [...pendingPaint.values()];
  const r = await actResult({ type: 'paintGround', tiles });
  if (r.poor) toast(t('🪙 코인이 모자라 물길을 다 칠하지 못했어요'));
  renderEditHelp(); // ↩ 되돌리기 버튼 켜기
  for (const [i, j, kind] of tiles) {
    const k = `${i},${j}`;
    if (pendingPaint.get(k)?.[2] === kind) pendingPaint.delete(k);
  }
}
$('edit-toggle').addEventListener('click', () => setEditing(!editing));
$('decor-done').addEventListener('click', () => setEditing(false));
$('decor-store').addEventListener('click', storeHeld);
$('decor-undo').addEventListener('click', () => undoPaint());
$('decor-flip').addEventListener('click', flipHeld);
$('decor-size').addEventListener('click', () => sizeHeld(1));
$('decor-owned').addEventListener('click', () => {
  decorNew = !decorNew;
  localStorage.setItem('decorNew', decorNew ? '1' : '0');
  localStorage.removeItem('decorOwned'); // 예전 '보유한 것만' 기억 값
  renderDecor(true);
});
// 꾸미기 탭 줄이 바보다 길면(좁은 창) 넘친 쪽 끝을 흐리게 해서 더 있다는 걸 보여 줌. 세로 휠로도 옆으로 넘김
function markTabScroll() {
  const el = $('decor-tabs'), max = el.scrollWidth - el.clientWidth;
  el.classList.toggle('more-l', el.scrollLeft > 2);
  el.classList.toggle('more-r', el.scrollLeft < max - 2);
  $('tabs-prev').hidden = !(el.scrollLeft > 2);
  $('tabs-next').hidden = !(el.scrollLeft < max - 2);
  // 🆕 화면 밖으로 넘친 탭에 새 장식이 있으면 그쪽 화살표에도 점
  const box = el.getBoundingClientRect(), off = [...el.querySelectorAll('.dtab.has-new')].map((b) => b.getBoundingClientRect());
  $('tabs-prev').classList.toggle('has-new', off.some((r) => r.left < box.left - 2));
  $('tabs-next').classList.toggle('has-new', off.some((r) => r.right > box.right + 2));
}
// 탭이 바에 다 안 들어가면(좁은 창·영어처럼 긴 이름) 탭 여백·글자를 한 단계 줄여 한 줄에 넣어 봄
function fitDecorTabs() {
  const el = $('decor-tabs'), bar = $('decorbar');
  bar.classList.remove('tabs-tight');
  if (!bar.hidden && el.scrollWidth > el.clientWidth + 1) bar.classList.add('tabs-tight');
  markTabScroll();
}
// 🟩 '효과 있음' 표시: 상단 칸 말풍선과 같은 종이 말풍선 — 마우스를 올리면 뜨고, 누르면 고정 (바깥을 누르거나 Esc 면 닫힘)
let fxPop = null; // null · 'hover' · 'pinned'
function renderFxPop() {
  const el = $('fx-pop');
  if (!fxPop || !editing) { el.hidden = true; return; }
  const li = (l, note) => `<li><span class="bl">${l}</span><small>${note}</small></li>`;
  el.innerHTML = `<div class="bh">${t('🟩 효과 있음')}</div><ul>
    ${li(`<i class="fx-sw"></i>${t('초록 칸 · 오른쪽 위 뱃지')}`, t('놓으면 자원·코인·성장·선물 같은 이득이 있어요 — 뱃지는 그 대표 효과예요'))}
    ${li(`<i class="fx-sw off"></i>${t('잿빛 뱃지')}`, t('효과 한도를 다 채웠어요 — 더 놓으면 장식으로만 놓여요'))}
    ${li(t('반려동물 집'), t('왼쪽 위 얼굴이 입양할 동물이에요'))}
    ${li(t('그 밖의 칸'), t('보는 재미예요'))}</ul>`;
  el.hidden = false;
  const r = $('fx-legend').getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left + r.width / 2 - el.offsetWidth / 2))}px`;
  el.style.top = `${Math.max(8, r.top - el.offsetHeight - 10)}px`; // 꾸미기 줄은 화면 아래라 위로 띄움
}
$('fx-legend').addEventListener('mouseenter', () => { if (fxPop !== 'pinned') { fxPop = 'hover'; renderFxPop(); } });
$('fx-legend').addEventListener('mouseleave', () => { if (fxPop === 'hover') { fxPop = null; renderFxPop(); } });
$('fx-legend').addEventListener('click', () => { fxPop = fxPop === 'pinned' ? null : 'pinned'; renderFxPop(); });
addEventListener('pointerdown', (e) => { if (fxPop === 'pinned' && !e.target.closest('#fx-pop, #fx-legend')) { fxPop = null; renderFxPop(); } }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && fxPop) { e.stopPropagation(); fxPop = null; renderFxPop(); } }, true); // 꾸미기는 그대로 두고 말풍선만
// 양 끝 ◀ ▶: 탭 줄을 반 너비씩 부드럽게 넘김
for (const [id, dir] of [['tabs-prev', -1], ['tabs-next', 1]]) {
  $(id).addEventListener('click', () => { const el = $('decor-tabs'); el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.6), behavior: 'smooth' }); });
}
$('decor-tabs').addEventListener('scroll', markTabScroll);
addEventListener('resize', fitDecorTabs);
$('decor-tabs').addEventListener('wheel', (e) => {
  const el = $('decor-tabs');
  if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  el.scrollLeft += e.deltaY; e.preventDefault();
}, { passive: false });
$('decor-tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]');
  if (!tab) return;
  if (tab.dataset.tab !== decorTab) markDecorSeen(decorTab); // 떠나는 탭의 NEW 는 본 것으로
  const tool = localStorage.getItem('decorTool');
  decorTab = tab.dataset.tab === TOOLBOX_TAB.id ? (TOOL_IDS.has(decorTab) ? decorTab : TOOL_IDS.has(tool) ? tool : TOOLS_TAB.id) : tab.dataset.tab; // 🧰 도구: 마지막에 쓴 붓 묶음으로
  localStorage.setItem('decorTab', decorTab);
  closeDecorSearch(false);
  renderDecor(true);
});
// 🔍 꾸미기 찾기: 돋보기를 누르면 탭 줄 자리에 글자 칸. Esc: 글자가 있으면 지우고, 없으면 닫음 (한 번 더 Esc 면 꾸미기 끝)
function closeDecorSearch(render = true) {
  const was = !!decorQuery || !$('decor-search-box').hidden;
  decorQuery = '';
  $('decor-search').value = '';
  $('decor-search-box').hidden = true;
  $('decor-search-btn').hidden = false;
  $('decorbar').classList.remove('searching');
  if (was && render) renderDecor(true);
}
$('decor-search-btn').addEventListener('click', () => {
  $('decor-search-box').hidden = false;
  $('decor-search-btn').hidden = true;
  $('decorbar').classList.add('searching');
  $('decor-search').focus();
});
$('decor-search-x').addEventListener('click', () => closeDecorSearch());
$('decor-search').addEventListener('input', (e) => { decorQuery = e.target.value.trim(); renderDecor(true); });
$('decor-search').addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.isComposing) return;
  e.preventDefault(); e.stopPropagation();
  if (e.target.value) { e.target.value = ''; decorQuery = ''; renderDecor(true); } else { closeDecorSearch(); e.target.blur(); }
});
// 카드 줄은 한 줄 가로 스크롤: 더 있는 쪽 끝을 흐리게, 휠을 가로로
function markSlotScroll() {
  const el = $('decor-slots');
  const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2, l = el.scrollLeft > 2;
  el.classList.toggle('more-r', r);
  el.classList.toggle('more-l', l);
  $('decor-next').hidden = !r;
  $('decor-prev').hidden = !l;
}
// 양 끝 ◀ ▶: 한 화면(조금 겹치게)씩 부드럽게 넘김
for (const [id, dir] of [['decor-prev', -1], ['decor-next', 1]]) {
  $(id).addEventListener('click', () => { const el = $('decor-slots'); el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' }); });
}
$('decor-slots').addEventListener('scroll', markSlotScroll);
addEventListener('resize', () => editing && markSlotScroll());
$('decor-slots').addEventListener('wheel', (e) => {
  const el = e.currentTarget;
  if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  el.scrollLeft += e.deltaY;
  e.preventDefault();
}, { passive: false });
$('decor-slots').addEventListener('click', async (e) => {
  if (suppressSlotClick) return;
  const bpick = e.target.closest('[data-boxpick]');
  if (bpick) {
    decorBox = bpick.dataset.boxpick;
    localStorage.setItem('decorBox', decorBox);
    $('decor-slots').scrollLeft = 0;
    return renderDecor(true);
  }
  const pick = e.target.closest('[data-setpick]');
  if (pick) {
    decorSet = pick.dataset.setpick;
    localStorage.setItem('decorSet', decorSet);
    $('decor-slots').scrollLeft = 0;
    return renderDecor(true);
  }
  const sub = e.target.closest('[data-subtab]');
  if (sub) {
    decorTab = sub.dataset.subtab;
    localStorage.setItem('decorTab', decorTab);
    localStorage.setItem('decorTool', decorTab);
    return renderDecor(true);
  }
  // 🟫 밭부터 넓히기: 꾸미기를 닫고 덜 넓힌 밭으로 화면을 옮긴 뒤 그 자리에서 '밭 +2칸' 카드 (연달아 넓힘)
  if (e.target.closest('[data-growfield]')) {
    return growField();
  }
  // 밭 구획·햇빛 온실
  const ub = e.target.closest('[data-ubuy]');
  if (ub) {
    const id = ub.dataset.ubuy, u = state.upgrades.find((x) => x.id === id);
    if (!(state.inventory[id] > 0)) return holdUpgrade(id);
    if (await askBuy(tr(u.name), u.cost, id !== 'field')) await act({ type: 'upgrade', id }); // ＋: 가진 것이 있으면 하나 더 사 두기
    return renderDecor(true);
  }
  const buy = e.target.closest('[data-buy]');
  if (buy) return holdDecor(buy.dataset.buy); // 먼저 들어 봄 → 맵의 초록 칸을 누르면 그때 사서 놓음
  // ＋ 버튼: 이미 가진 것을 하나 더 사서 📦 놓을 것에 쟁여 둠 (들고 있는 것은 그대로)
  const more = e.target.closest('[data-buy-more]');
  if (more) {
    const d = state.decorCatalog.find((x) => x.id === more.dataset.buyMore);
    if (d && (await askBuy(tr(d.name), d.cost)) && (await act({ type: 'buyDecor', id: d.id }))) toast(t('{name} 하나 더 샀어요 — {n}개 보유', { name: decorName(more.dataset.buyMore), n: state.inventory[more.dataset.buyMore] || 0 }));
    return renderDecor(true);
  }
  // 📍 놓기 버튼: 칸을 누른 것과 같음 (들기)
  const pd = e.target.closest('[data-place-decor]'), pb = e.target.closest('[data-place-building]'), pf = e.target.closest('[data-place-field]');
  if (pd) return setGhost({ id: pd.dataset.placeDecor, flip: false });
  if (pb) return setGhost(newBuildingGhost(pb.dataset.placeBuilding));
  if (pf) return setGhost({ newField: true });
  const rt = e.target.closest('[data-railtheme]'), brt = e.target.closest('[data-buyrailtheme]');
  if (rt) { await act({ type: 'setRailTheme', id: rt.dataset.railtheme }); return renderDecor(true); }
  if (brt) {
    if ((await askBuy(t(RAIL_THEME_NAME[brt.dataset.buyrailtheme]), state.monorail.themeCost, null)) && (await act({ type: 'buyRailTheme', id: brt.dataset.buyrailtheme }))) toast(t('🚝 {name} 테마로 바꿨어요', { name: t(RAIL_THEME_NAME[brt.dataset.buyrailtheme]) }));
    return renderDecor(true);
  }
  if (e.target.closest('[data-buytrain]')) {
    if ((await askBuy(t('모노레일 열차'), state.monorail.train, null)) && (await act({ type: 'buyTrain' }))) toast(t(Object.keys(state.rails || {}).length > 1 ? '🚝 열차가 들어왔어요! 맵에서 열차를 누르면 타고 구경해요' : '🚝 열차가 들어왔어요! 선로를 이어 깔면 그 위를 달려요'));
    return renderDecor(true);
  }
  const bb = e.target.closest('[data-buybuilding]');
  if (bb) return holdBuilding(bb.dataset.buybuilding);
  const bs = e.target.closest('[data-building]');
  if (bs) {
    const id = bs.dataset.building;
    if (state.buildings[id]) return toast(t('{name}: 맵에서 클릭해서 옮기세요. 꾸미기를 끄고 건물을 누르면 Lv 를 올릴 수 있어요', { name: BUILDING_KO[id] }));
    if (!(state.inventory[id] > 0)) return holdBuilding(id);
    return setGhost(scene.ghost?.building === id && scene.ghost.isNew ? null : newBuildingGhost(id));
  }
  if (e.target.closest('[data-field]')) {
    if (!(state.inventory.field > 0)) return fieldGap() ? growField() : holdUpgrade('field');
    return setGhost(scene.ghost?.newField ? null : { newField: true });
  }
  if (e.target.closest('[data-brushsize]')) return setBrushSize(scene.brushSize >= 3 ? 1 : 3);
  if (e.target.closest('[data-station]')) { // 🚉 정류장: 든 것을 다시 누르면 내려놓음
    if (scene.ghost?.station) return setGhost(null);
    if (railLocked()) return toast(t('농장 레벨 {n}부터 쓸 수 있어요', { n: state.monorail.level }));
    if (!state.train || state.coins < state.monorail.station) return toast(t(state.train ? '🪙 코인이 부족해요' : '열차를 먼저 들여요'));
    return setGhost({ station: true });
  }
  const br = e.target.closest('[data-brush]');
  if (br && RAIL_BRUSH.has(br.dataset.brush) && railLocked()) return toast(t('농장 레벨 {n}부터 쓸 수 있어요', { n: state.monorail.level }));
  if (br && texLocked(br.dataset.brush)) return toast(t('농장 레벨 {n}부터 쓸 수 있어요', { n: BRUSHES.find((x) => x.id === br.dataset.brush).level }));
  if (br) return setGhost(scene.ghost?.brush === br.dataset.brush ? null : { brush: br.dataset.brush });
  if (e.target.closest('[data-gh-move]')) return setGhost(scene.ghost?.greenhouse ? null : { greenhouse: true, move: true }); // 🏡 씌운 온실 옮기기 (공짜)
  const slot = e.target.closest('[data-decor]');
  if (!slot) return;
  const id = slot.dataset.decor;
  if (id === 'sprinkler') return setGhost(scene.ghost?.sprinkler ? null : { sprinkler: true });
  if (id === 'greenhouse') { const d = state.decorCatalog.find((x) => x.id === id), full = !state.ghStored && ghCount() >= (state.ghCap || 1); if (state.level < d.level || (!full && !state.ghStored && state.coins < d.cost)) return toast(cantBuy(d)); return setGhost(scene.ghost?.greenhouse ? null : { greenhouse: true, move: full }); }
  if (!(state.inventory[id] > 0)) {
    const d = state.decorCatalog.find((x) => x.id === id);
    // 보관함에 없는 칸을 누르면 '사기' 버튼처럼 먼저 들어 봄 (값은 놓을 때)
    if (id === 'solar') return holdUpgrade('solar');
    if (d.box) return toast(t('{name}: {from}의 꾸러미에서 나와요', { name: tr(d.name), from: tr(d.boxFrom) })); // 🎁 이웃 꾸러미
    if (d.cost == null && !d.prem) return toast(t('{name}: 떠돌이 상인이 가끔 챙겨 와요', { name: d.name }));
    return holdDecor(id);
  }
  setGhost(scene.ghost?.id === id && !scene.ghost.uid ? null : { id, flip: false });
});
$('farm').addEventListener('contextmenu', (e) => {
  if (!editing) return;
  e.preventDefault();
  setGhost(null);
});

let logKey = '';
function renderLog() {
  const key = state.log[0]?.at + ':' + state.log.length + (hideNames ? ':h' : '');
  if (key === logKey) return;
  logKey = key;
  // 이름 숨기기: 커밋·푸시 기록의 프로젝트 이름은 📁 로
  // 프로젝트 이름은 폴더 이름 그대로라 '<' 같은 글자가 있을 수 있음 → 이스케이프 (log 는 innerHTML)
  const vars = (v) => (v?.project == null ? v : { ...v, project: hideNames ? '📁' : esc(v.project) });
  paint($('log'), iconize(state.log.map((l) => `<li><span class="t">${clock(l.at)}</span>${l.k ? t(l.k, vars(l.v)) : esc(tr(l.text))}</li>`).join('')));
}

function renderTooltip() {
  const tip = $('tooltip');
  const pet = hoverPet != null && petInfo(hoverPet);
  if ((hoverPlot === null && !pet && !hoverBoard) || !state) { tip.style.display = 'none'; return; }
  const p = state.plots[hoverPlot];
  let html;
  if (hoverBoard) {
    const ready = state.orders.filter((o) => o.ready).length;
    html = state.stockCap
      ? `<b>📋 ${t('주문 게시판')}</b> — ${t('주문')} ${state.orders.length}/${state.orderSlots}${ready ? ` · <b>${t('납품 가능 {n}', { n: ready })}</b>` : ''}<br><span class="muted">${t('창고')} ${fmt(stockTotal())}/${fmt(state.stockCap)} · ${t('클릭: 주문 보기')}</span>`
      : `<b>📋 ${t('주문 게시판')}</b><br><span class="muted">${t('창고를 지어야 의뢰를 받을 수 있어요 (납품할 작물을 쌓아 둘 곳)')}</span>`;
  } else if (pet) html = `<b>${esc(pet.name)}</b> ${heartsHtml(pet.hearts)}<br><span class="muted">${pet.gift ? t('클릭: 🎁 선물 받기 ({gift})', { gift: pet.gift.coins ? `${pet.gift.coins}🪙` : `${pet.gift.fert}🧪` }) : t('클릭: 쓰다듬기')}</span>`;
  else if (!p) html = `🔒 ${t('잠긴 밭')}<br><span class="muted">${t('눌러서 밭 넓히기')}${growCost()}</span>`;
  else if (!p.crop) {
    // 다음에 심을 작물: 예약 → (🤖 알아서면 지금 고를 작물) → 기억한 작물
    const pa = p.auto && state.level >= state.autoPickLevel;
    const pin = cropOf(plannedCrop(p)), c = pin;
    // 예약하고 기다리는 빈 칸: 무엇이 모자라 아직 못 심었는지
    const lack = pin ? Object.entries(pin.cost).filter(([k, v]) => state.res[k] < v).map(([k]) => (k === 'sun' ? '☀️' : '💧')).join('') : '';
    html = `${t('빈 밭')}${p.hold ? ` ✋` : ''}`
      + (pin && !p.hold ? `<br>${p.pin ? '🔖' : pa ? '🤖' : '🌱'} ${t('다음: {emoji} {name}', { emoji: pin.emoji, name: pin.name })}${lack ? ` <span class="muted">· ${t('{r} 모이면 심어요', { r: lack })}</span>` : ''}` : '')
      + (p.hold ? `<br><span class="muted">${t('✋ 자동 파종 멈춤 — 직접 심을 때까지 비워 둬요')}</span>` : '')
      + (p.hold && pa ? `<br><span class="muted">${t('🤖 알아서 심기 — ✋ 멈춤 중이라 쉬어요')}</span>` : '')
      + `<br><span class="muted">${t('클릭: {name} 심기', { name: c.name })} (💧${costAt(c, hoverPlot).water} ☀️${costAt(c, hoverPlot).sun}${saveAt(hoverPlot) ? ` · ${t('🐹 햄스터 할인')}` : ''})</span>`;
  } else {
    const c = cropOf(p.crop);
    if (p.progress >= c.grow) html = `${t('{name} — 수확 가능!', { name: c.name })}<br><span class="muted">${t('클릭')}: ${c.golden ? t('☀️·💧·🧪 중 하나') : ripeGain(p, c)}</span>`;
    else {
      const pct = Math.floor((p.progress / c.grow) * 100);
      html = `${c.name} ${pct}%<br>${t('남은 시간 {t}', { t: fmtTime((c.grow - p.progress) / plotSpeed(hoverPlot)) })}<br>${c.golden ? `<span class="muted">${t('🧪 비료가 안 들어요')}</span>` : (p.fed ? `<span class="muted">${t('클릭: {k}번째 비료 🧪{n} (+{t} 앞당김 · 줄 때마다 {m}배)', { k: (p.fed | 0) + 1, n: fmt(fertNeed(p, c)), t: fmtTime((state.fertPower || 0.5) * Math.min(c.grow, state.fertSpanS || 1200)), m: state.fertRepeat || 3 })}</span>` : `<span class="muted">${t('클릭: 비료 🧪{n} (+{t} 앞당김)', { n: fertNeed(p, c), t: fmtTime((state.fertPower || 0.5) * Math.min(c.grow, state.fertSpanS || 1200)) })}</span>`)}`;
    }
    if (p.crop && p.premium) html += `<br>✨ ${t('특등급 — 거두면 ✨ 특등급 {name}', { name: c.name })}`;
    const pa = p.auto && state.level >= state.autoPickLevel, nid = nextCropOf(p, pa), nx = nid && cropOf(nid);
    html += `${nx ? `<br>🔖 ${t('다음: {emoji} {name}', { emoji: nx.emoji, name: nx.name })}` : ''}`
      + (p.hold ? `<br><span class="muted">${t(pa ? '🤖 알아서 심기 — ✋ 멈춤 중이라 쉬어요' : '✋ 자동 파종 멈춤 — 거둔 뒤엔 비워 둬요')}</span>` : '')
      + `<br><span class="muted">${t('우클릭: 밭 메뉴 (키울 작물·갈아엎기)')}</span>`;
  }
  tip.innerHTML = iconize(html);
  tip.style.display = 'block';
  tip.style.left = `${hoverPos[0] + 16}px`;
  tip.style.top = `${hoverPos[1] + 16}px`;
}

// ---------- 실시간 이벤트 ----------
function onUsage(u) {
  const feed = $('feed');
  if (feed.firstElementChild?.classList.contains('muted')) feed.innerHTML = '';
  const g = u.gain;
  const li = document.createElement('li');
  li.className = 'new';
  li.innerHTML = iconize(`<span class="t">${clock(u.at)}</span>+☀️${g.sun.toFixed(1)} +💧${g.water.toFixed(1)}${g.fert >= 0.05 ? ` +🧪${g.fert.toFixed(1)}` : ''} <span class="muted">· ${u.ai === 'codex' ? '<span class="ai-codex">Codex</span> · ' : ''}<span class="proj"${hideNames ? ' hidden' : ''}>${esc(u.project)}</span></span>`);
  feed.prepend(li);
  while (feed.children.length > 50) feed.lastChild.remove();
  for (const [id, v] of [['sun', g.sun], ['water', g.water], ['fert', g.fert]]) {
    if (v < 0.05) continue;
    const pill = $(id).parentElement;
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
  }
  scene.usage(g, u.session);
}

// Claude 가 커밋·푸시·테스트를 함: 그 일꾼 위에 효과 + 작업 피드에 한 줄
function onWork(w) {
  const r = w.reward || {};
  if (!r.icon) return;
  const feed = $('feed');
  if (feed.firstElementChild?.classList.contains('muted')) feed.innerHTML = '';
  const li = document.createElement('li');
  li.className = `new work ${w.kind}`;
  li.innerHTML = iconize(`<span class="t">${clock(w.at)}</span>${r.icon} ${tr(r.text)} ${r.gain} <span class="muted proj"${hideNames ? ' hidden' : ''}>· ${esc(w.project)}</span>`);
  feed.prepend(li);
  while (feed.children.length > 50) feed.lastChild.remove();
  scene.work(w);
  if (w.kind === 'push') toast(`${r.icon} ${hideNames ? '' : `${esc(w.project)} `}${tr(r.text)} ${r.gain}`); // 이름 숨기기 중엔 프로젝트 이름 없이
}

// ---------- 버전 표시: 제목 옆에 지금 화면의 버전. 서버가 새 버전으로 다시 켜지면 🆕 (누르면 새로고침) ----------
// ?asVersion=0.3.0: 이 화면을 그 버전으로 열린 것처럼 (새 버전 알림 시험용 — 서버를 다시 켜면 마을 소식이 뜸)
const asVersion = /^\d+\.\d+\.\d+$/.test(new URLSearchParams(location.search).get('asVersion') || '') ? new URLSearchParams(location.search).get('asVersion') : null;
let pageVersion = asVersion;
const SEEN_VER = 'ai-farm-seen-version'; // 이 브라우저가 마지막으로 소식을 본 버전
const FAILED_SEEN = 'ai-farm-failed-seen'; // 되돌아왔다는 알림을 띄운 서버 (켜진 시각)
let failedDue = false; // 되돌아왔다는 공고를 띄워야 함
const cmpVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
async function checkVersion() {
  let v, prev, lat, failed, started;
  try { ({ version: v, prevVersion: prev, latest: lat, updateFailed: failed, startedAt: started } = await fetch('/api/health').then((r) => r.json())); } catch { versionChecked = true; return; }
  versionChecked = true;
  if (!v) return;
  // 새 버전이 켜지지 않아 서버가 이 버전으로 되돌아왔으면 (되돌아온 그 서버에서 한 번만): 촌장 할아버지가 공고로 알림.
  // 서버가 새 버전 정보를 아직 못 받았으면 받는 대로 (setLatest), 끝내 못 받으면 작은 알림으로
  if (failed && !asVersion && localStorage.getItem(FAILED_SEEN) !== started) {
    localStorage.setItem(FAILED_SEEN, started);
    failedDue = true;
    setTimeout(() => { if (failedDue) { failedDue = false; toast(t('⚠️ 새 버전 v{v}이 켜지지 않아 지금 버전 v{old}로 되돌아왔어요. 농장은 그대로예요', { v: failed, old: v }), 7000); } }, 10_000);
  }
  const el = $('ver');
  const first = pageVersion == null;
  pageVersion ??= v;
  setLatest(lat); // 지금 버전(pageVersion)을 안 뒤에: 공고에 'v지금 → v새것'
  el.hidden = false;
  if (v === pageVersion || first && !el.textContent) {
    el.textContent = `v${pageVersion}`;
    el.title = t('AI Farm 버전 {v} · 누르면 이번 버전 소식', { v: pageVersion });
    el.onclick = () => showUpdateNotice(pageVersion, null);
    el.classList.add('clickable');
    if (v === pageVersion) {
      // 탭을 닫아 둔 사이에 업데이트됐으면: 이 브라우저가 마지막으로 본 버전 이후 소식을 한 번 (처음 쓰는 사람은 기억만)
      // 이 브라우저에 기억이 없으면(예: 소식 기능이 없던 0.4.0 에서 올라옴) 서버가 지난번에 켰던 버전을 씀
      const seen = localStorage.getItem(SEEN_VER) || prev;
      if (first && !asVersion && seen && cmpVer(seen, v) < 0) queueUpdate(v, seen, 'since');
      // 열린 화면에서 새 버전으로 바뀌었으면 공고는 예전 화면 코드가 띄움(구경 모달 모름) → 새로고침한 뒤 한 번 구경 모달
      else if (first && !asVersion && seen && showcaseFor(v, null) && !showcaseSeen(showcaseFor(v, null))) showcasePending = showcaseFor(v, null);
      if (!asVersion) localStorage.setItem(SEEN_VER, v);
      return;
    }
  }
  if (el.classList.contains('new')) return;
  el.classList.add('new');
  el.textContent = `v${v} 🆕`;
  el.title = t('서버가 v{v}로 바뀌었어요 — 누르면 새로고침해서 적용해요 (지금 화면 v{old})', { v, old: pageVersion });
  el.onclick = () => location.reload();
  if (!asVersion) localStorage.setItem(SEEN_VER, v); // 여기서 소식을 봤으니 새로고침한 화면에서 또 띄우지 않음
  queueUpdate(v, pageVersion);
  // asVersion 시험: 처음 확인에서 바로 (실제로는 서버가 다시 켜질 때)
}
// 새 버전 알림: 촌장 할아버지가 나와서 새로고침을 권함. '나중에' 를 누르면 제목 옆 🆕 버전을 눌러 언제든 새로고침
let updateNotice = false, pendingUpdate = null, versionChecked = false, pendingLatest = false;
const queueUpdate = (...a) => { pendingUpdate = a; pumpNotices(); };

// ---------- 큰 알림은 한 번에 하나씩 ----------
// 큰 알림(가운데 카드): 마을 소식 > 하루 결산 > 상인 인사 순. 납품 인사·선물처럼 누른 결과로 뜨는 건 바로.
// 큰 알림이 떠 있는 동안 작은 말풍선(놓을 것·꾸미기 첫 안내·효과음)은 숨김
let noticeLoading = false; // 마을 소식 공고를 준비하는 중(바뀐 점 불러오는 중): 그 틈에 하루 결산이 먼저 떠서 구경 창 순서가 밀리지 않게
const horseUp = () => { const L = (state.expedition?.mounts || []).filter((m) => m.ok); return L[Math.floor(Math.random() * L.length)]?.pet; }; // 배달 나갈 말: 여럿이면 아무나
function bigOpen() { return digBoard.on || skyBoard.on || fishBoard.on || noticeLoading || !$('thanks').hidden || recapBusy || diary.recapOpen || !!rewardFor || !!showcase; }
let wasBig = null;
function pumpNotices() {
  if (outing()) return;
  const big = bigOpen();
  if (!big && pendingUpdate) { const a = pendingUpdate; pendingUpdate = null; showUpdateNotice(...a); }
  else if (!big && showcasePending && state) { const e = showcasePending; showcasePending = false; openShowcase(e === true ? undefined : e); }
  else if (!big && pendingLatest && latest && !latest.updating) { pendingLatest = false; showLatestNotice(); }
  else if (!big && state && versionChecked) autoPops();
  const now = bigOpen();
  if (now !== wasBig) { wasBig = now; renderSfx(); if (state) renderEditButton(); }
}
setInterval(pumpNotices, 700);
// 바뀐 점 목록: 보고 있던 버전 뒤로 나온 버전들 (여러 버전을 건너뛰었으면 버전마다 묶어서, 너무 길면 줄임)
async function changesHtml(v, old) {
  let list = [];
  try { list = (await fetch(`/api/changes?to=${v}&lang=${getLang()}${old ? `&from=${old}` : ''}`).then((r) => r.json())).changes || []; } catch {}
  return changesListHtml(list);
}
// '그 밖에 n가지 더' 를 누르면 숨긴 줄을 모두 펼침 (마을 소식·공고 어디서든)
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-more-changes]');
  if (!b) return;
  const box = b.closest('.changes');
  for (const el of box.querySelectorAll('.extra')) el.hidden = false;
  b.remove();
});
// 노트 한 줄: `코드`·**굵게**
const changeItem = (x) => esc(x).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
// 📜 지난 소식 보기: 이 공고에 안 나온 더 예전 버전들을 버전마다 접어서 (누르면 펼침)
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-past-changes]');
  if (!b || b.disabled) return;
  b.disabled = true;
  const { to, shown } = b.dataset; // shown: 공고가 이 버전 뒤부터 보여 줌 (없으면 to 하나만) → 그보다 앞이 '지난 소식'
  let list = [];
  try { list = (await fetch(`/api/changes?to=${to}&from=0.0.0&lang=${getLang()}`).then((r) => r.json())).changes || []; } catch {}
  list = list.filter((s) => (shown ? cmpVer(s.version, shown) <= 0 : cmpVer(s.version, to) < 0) && s.items.length);
  const box = b.nextElementSibling;
  box.innerHTML = list.length ? list.map((s) => `<details><summary>v${esc(s.version)}${s.date ? ` <small>${esc(s.date)}</small>` : ''}</summary><ul>${s.items.map((x) => `<li>${changeItem(x)}</li>`).join('')}</ul>${SHOWCASES.some((e) => e.ver === s.version) ? `<button type="button" class="sc-link" data-showcase="${esc(s.version)}">🎬 ${showcaseBtn(SHOWCASES.find((e) => e.ver === s.version))}</button>` : ''}</details>`).join('')
    : `<p class="muted">${t('지난 소식이 없어요')}</p>`;
  box.hidden = false;
  b.remove();
});
function changesListHtml(list) {
  if (!list?.length) return '';
  // 가장 새 버전은 다 (최대 9줄), 그 전 버전들은 앞의 2줄씩 (중요한 것부터 적으니까), 나머지는 '그 밖에 n가지 더' 를 누르면 펼쳐짐
  let more = 0;
  const parts = list.map((s, k) => {
    const cap = k === 0 ? 9 : 2;
    more += Math.max(0, s.items.length - cap);
    if (!s.items.length) return '';
    const li = (x, i) => `<li${i >= cap ? ' class="extra" hidden' : ''}>${changeItem(x)}</li>`;
    return `${list.length > 1 ? `<div class="cv">v${esc(s.version)}</div>` : ''}<ul>${s.items.map(li).join('')}</ul>`;
  }).join('');
  return `<div class="changes">${parts}${more ? `<button type="button" class="more" data-more-changes>${t('그 밖에 {n}가지 더', { n: more })} ▾</button>` : ''}</div>`;
}
// mode: 기본 = 열린 화면에서 서버가 새 버전으로 다시 켜짐 (새로고침 권함)
//       'since' = 탭을 닫아 둔 사이 업데이트됨 (이미 새 화면이라 닫기만) · old 없음 = 버전 표시를 눌러 지금 버전 소식
let updateShowcase = false; // 이 공고를 닫으면 이어서 띄울 구경 창 { e: SHOWCASES 항목, mode: 'once' 새 버전 공고(한 번만) · 'always' 버전 표시를 눌러 연 이번 소식 }
async function showUpdateNotice(v, old, mode) {
  const reload = old && mode !== 'since';
  const sce = showcaseFor(v, old);
  updateShowcase = sce && { e: sce, mode: old && !asVersion ? 'once' : 'always' }; // ?asVersion 시험은 볼 때마다
  noticeLoading = true;
  const changes = await changesHtml(v, old).finally(() => { noticeLoading = false; });
  updateNotice = true;
  merchantNotice = null; // 상인 인사 중이었으면 그 자리를 넘겨받음 (상인은 다음에 다시 인사)
  clearTimeout(merchantNoticeTimer);
  const el = $('thanks');
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  // 컨셉: '마을 소식' — 촌장 할아버지가 공고문을 들고 와서 농장 새단장을 알림
  // keep-scroll-ok: 마을 소식은 한 번 띄움
  el.innerHTML = `<div class="card update">
    <div class="person"><img src="/assets/portraits/chief.webp" alt=""></div>
    <div class="body">
      <div class="who">📜 ${t('마을 소식')} · ${t('촌장 할아버지')}</div>
      <div class="say">${reload ? t('허허, 농부 양반! 밤사이 마을 목수들이 농장을 새로 손봤다네. 창문을 한 번 열었다 닫으면 새 모습이 보일 게야!')
        : old ? t('어서 오게, 농부 양반! 자네가 자리를 비운 사이 마을 목수들이 농장을 새로 손봤다네. 무엇이 바뀌었는지 보게나!')
        : t('허허, 이번 새단장 때 바뀐 것들이라네. 천천히 둘러보게나!')}</div>
      <div class="notice"><b>📌 ${t('공고')}</b>${old ? t('농장 새단장 완료') : t('이번 새단장 소식')} <span class="vv">${old ? `v${esc(old)} → ` : ''}<b>v${esc(v)}</b></span>${changes}${updateShowcase ? `<button type="button" class="sc-link" data-showcase="${esc(updateShowcase.e.ver)}">🎬 ${showcaseBtn(updateShowcase.e)}</button>` : ''}
        <button type="button" class="past-link" data-past-changes data-to="${esc(v)}" data-shown="${esc(old || '')}">📜 ${t('지난 소식 보기')}</button><div class="changes past" hidden></div></div>
      ${reload
        ? `<div class="btns"><button class="pbtn go" data-update="reload">🏡 ${t('새 농장 보러 가기')}</button><button class="pbtn alt later" data-update="later">${t('조금 있다가')}</button></div>
      <small class="upd-hint">${t('새로고침하면 적용돼요 · 나중에는 제목 옆 🆕 버전을 누르세요')}</small>`
        : `<div class="btns"><button class="pbtn go" data-update="later">${t('고맙습니다')}</button></div>`}
    </div></div>`;
  el.hidden = false;
}

// ---------- 💬 마을 게시판: 서브레딧(자랑·제안·구경)과 저장소 이슈(버그)로 연결 ----------
// 글쓰기 창을 제목·본문을 채운 채로 새 탭에 열어 줌. 자랑하기는 지금 농장 그림(캔버스)을 클립보드에 복사해 둬서 붙여 넣기만 하면 됨
// (복사가 안 되는 브라우저면 그림 파일로 내려받음). 서브레딧 이름이 바뀌면 SUBREDDIT 만 고치면 됨
const REPO_URL = 'https://github.com/kyus/ai-farm';
const SUBREDDIT = 'https://www.reddit.com/r/AIFarmGame';
const COMMUNITY_READY = true; // false 로 두면 게시판(서브레딧)이 열리기 전처럼: 창엔 '준비 중' 안내와 버그 알리기(GitHub)만
const COMMUNITY = [
  { k: 'show', icon: '📸', name: '내 농장 자랑하기', desc: '지금 농장 그림을 복사해 둬요 — 글쓰기 창에 붙여 넣기만 하면 돼요' },
  { k: 'idea', icon: '💡', name: '아이디어 제안', desc: '이런 게 있으면 좋겠어요' },
  { k: 'bug', icon: '🐞', name: '버그 알리기', desc: '이상한 게 보였어요' },
  { k: 'browse', icon: '📋', name: '게시판 구경하기', desc: '다른 농부들의 농장과 이야기' },
];
const farmTag = () => `AI Farm v${pageVersion || ''}${state ? ` · ${t('농장')} Lv.${state.level}` : ''}`;
function communityUrl(k) {
  const q = (o) => Object.entries(o).map(([a, b]) => `${a}=${encodeURIComponent(b)}`).join('&');
  if (k === 'show') return `${SUBREDDIT}/submit?${q({ type: 'IMAGE', title: `🌾 ${t('우리 농장 자랑')} (Lv.${state?.level ?? ''})` })}`;
  if (k === 'idea') return `${SUBREDDIT}/submit?${q({ type: 'TEXT', title: '💡 ', text: `\n\n— ${farmTag()}` })}`;
  if (k === 'bug') return `${REPO_URL}/issues/new?${q({ title: '🐞 ', body: `${t('어떤 일이 있었나요? (화면 그림이 있으면 붙여 넣어 주세요)')}\n\n\n— ${farmTag()} · ${navigator.userAgent.match(/(Chrome|Firefox|Safari|Edg)\/[\d.]+/)?.[0] || ''}` })}`;
  return SUBREDDIT;
}
// 게시판 탭: 서브레딧이 열리기 전엔 '준비 중' + 버그 알리기
const boardHtml = () => `${COMMUNITY_READY ? `<div class="cm-say">${t('다른 농부들과 농장을 자랑하고 이야기를 나눠요. 게시판(Reddit)이 새 탭으로 열려요 · 버그는 GitHub')}</div>`
  : `<div class="cm-soon">🚧 <b>${t('마을 게시판은 준비 중이에요')}</b><small>${t('농장 자랑·아이디어를 나눌 곳을 열심히 짓고 있어요. 조금만 기다려 주세요!')}</small></div>`}
  <div class="cm-list">${COMMUNITY.filter((c) => COMMUNITY_READY || c.k === 'bug').map((c) => `<button class="cm-row" data-cm="${c.k}"><span class="cm-ic">${c.icon}</span><span><b>${t(c.name)}</b><small>${t(c.desc)}</small></span></button>`).join('')}</div>`;

// ---------- 🏘️ 마을 창: 내 농장 열어 두기 · 이웃 농장 구경 · 방명록 · 게시판 (서버: /api/village, src/village.js) ----------
const VILLAGE_TABS = [['home', '🏡', '내 농장'], ['near', '🧭', '이웃 농장'], ['book', '📮', '방명록'], ['board', '💬', '게시판']];
let village = null, villageTab = 'home', villageLook = null, bookSeenAt = 0;
async function villageFetch(look) {
  try { village = await fetch(`/api/village${look ? '?look=1' : ''}`).then((r) => r.json()); } catch { village = null; }
}
async function villageOp(op, extra = {}) {
  let r;
  try { r = await fetch('/api/village', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...extra }) }).then((x) => x.json()); } catch { r = { ok: false, error: '서버에 닿지 않았어요' }; }
  if (r.village) village = { ...r.village, neighbors: village?.neighbors || [] };
  return r;
}
const agoText = (at) => {
  const m = Math.floor((Date.now() - at) / 60_000);
  return m < 1 ? t('방금') : m < 60 ? t('{n}분 전', { n: m }) : m < 1440 ? t('{n}시간 전', { n: Math.floor(m / 60) }) : t('{n}일 전', { n: Math.floor(m / 1440) });
};
// 이웃 농장에 갈 때 내 방문용 창구 포트를 붙여 감: 그 농장이 방명록 손님(나)의 농장 이름을 물어볼 곳
function withFrom(href) {
  try { const u = new URL(href); if (village?.port) u.searchParams.set('from', village.port); return u.href; } catch { return href; }
}
function villageBody() {
  const v = village;
  if (!v) return `<div class="vl-empty">${t('마을 소식을 불러오지 못했어요')}</div>`;
  if (villageTab === 'board') return boardHtml();
  if (villageTab === 'home') {
    if (!v.open) return `<div class="vl-box">
      <div class="vl-switch"><b>🏡 ${t('내 농장 열어 두기')}</b><small>${t('꺼져 있어요')}</small></div>
      <small>${t('같은 네트워크(와이파이)의 이웃이 내 농장을 구경하고 방명록을 남길 수 있어요')}</small>
      <div class="vl-row"><input id="vl-name" maxlength="20" placeholder="${t('농장 이름 (예: 보리네 농장)')}" value="${esc(v.name || '')}"><button class="pbtn" data-vl="open">${t('열어 두기')}</button></div>
      ${v.error ? `<div class="vl-err">⚠️ ${esc(tr(v.error))}</div>` : ''}
      <div class="vl-warn">🔒 ${t('구경하는 사람에겐 농장 모습만 보여요 — 코인·일지·일꾼 이름(프로젝트)은 보내지 않고, 일꾼 자리엔 데모 농부가 일해요')}<br>☕ ${t('카페·회사처럼 모르는 사람과 같은 와이파이에선 켜지 않는 게 좋아요')}</div>
    </div>`;
    return `${v.lanBlocked ? lanBlockedHtml(v.os) : ''}<div class="vl-box">
      <div class="vl-switch"><b>🏡 ${esc(v.name)}</b><button class="pbtn alt" data-vl="close">${t('닫기')}</button></div>
      <small>🟢 ${t('열려 있어요 — 같은 와이파이의 이웃이 이 주소로 구경 와요')}</small>
      ${v.urls.length ? v.urls.map((u) => `<div class="vl-row"><span class="vl-url">${esc(u)}</span><button class="pbtn alt" data-vl-copy="${esc(u)}">${t('복사')}</button></div>`).join('')
        : `<div class="vl-err">⚠️ ${t('네트워크 주소를 찾지 못했어요 — 와이파이에 연결돼 있는지 봐 주세요')}</div>`}
      <small>${t('AI Farm 이 없는 친구도 주소만 열면 돼요 · AI Farm 이웃에겐 🧭 이웃 농장 목록에 저절로 보여요')}</small>
      <div class="vl-row"><input id="vl-name" maxlength="20" value="${esc(v.name || '')}"><button class="pbtn alt" data-vl="rename">${t('이름 바꾸기')}</button></div>
    </div>
    <div class="vl-note">💡 ${t('처음 열 때 macOS 가 \'들어오는 연결을 허용할까요?\' 를 물으면 허용을 눌러 주세요')}</div>`;
  }
  if (villageTab === 'near') {
    const list = v.neighbors || [];
    return `${list.length ? `<div class="cm-list">${list.map((n) => `<button class="vl-nb" data-vl-go="${esc(n.url)}" data-vl-id="${esc(n.id)}"><span class="cm-ic">🏡</span><b>${esc(n.name || t('이웃 농장'))}</b><small>Lv.${n.level}</small></button>`).join('')}</div>`
      : `<div class="vl-empty">🔭 ${t('근처에 열린 농장을 찾는 중…')}<br>${t('같은 와이파이에서 \'농장 열어 두기\'를 켠 농장이 여기 보여요')}</div>`}
      <div class="vl-box"><small>${t('목록에 안 보이면 이웃에게 받은 주소로 가요')}</small>
        <div class="vl-row"><input id="vl-addr" placeholder="192.168.0.12:4327"><button class="pbtn" data-vl="addr">${t('구경 가기')}</button></div></div>`;
  }
  const list = v.guestbook || [];
  return list.length ? `<div class="gb-list">${list.map((e) => `<div class="gb-entry${e.at > bookSeenAt ? ' new' : ''}"><span class="gb-st">${esc(e.stamp)}</span><div><b>${esc(e.name)}</b> <small>${esc(agoText(e.at))}</small><p>${esc(e.text)}</p></div><button class="gb-del" data-vl-del="${esc(e.id)}" title="${t('지우기')}">✕</button></div>`).join('')}</div>`
    : `<div class="vl-empty">📮 ${t('아직 다녀간 손님이 없어요')}<br>${t('농장을 열어 두면 구경 온 이웃이 방명록을 남겨요')}</div>`;
}
// 이웃 농장 탭은 3초마다·방명록은 새 글마다 다시 그림 → 보던 스크롤 자리는 그대로 (탭을 바꿀 때만 맨 위: reset)
function renderVillage(reset = false) {
  const el = $('community');
  if (el.hidden) return;
  const unread = village?.unread || 0;
  setHtmlKeepScroll(el, `<div class="cm-card vl-card" role="dialog" aria-label="${t('마을')}">
    <div class="sc-head"><b>🏘️ ${t('마을')}</b><button class="close" data-cm-close title="${t('닫기')}">✕</button></div>
    <div class="vl-tabs">${VILLAGE_TABS.map(([k, ic, name]) => `<button class="vl-tab${k === villageTab ? ' on' : ''}" data-vl-tab="${k}">${ic} ${t(name)}${k === 'book' && unread && villageTab !== 'book' ? `<span class="dot">${unread}</span>` : ''}</button>`).join('')}</div>
    <div class="vl-body">${villageBody()}</div>
  </div>`, { reset });
}
async function setVillageTab(k) {
  villageTab = k;
  clearInterval(villageLook);
  villageLook = null;
  if (k === 'near') {
    await villageFetch(true);
    villageLook = setInterval(async () => { if ($('community').hidden || villageTab !== 'near') return; await villageFetch(true); if (!document.activeElement?.closest?.('#community input')) renderVillage(); }, 3000);
  }
  if (k === 'book') {
    bookSeenAt = village?.seenAt || 0; // 이번에 열 때 새 글로 보일 것 (읽음 표시는 바로 서버에)
    if (village?.unread) await villageOp('seen');
  }
  renderVillage(true);
}
async function openVillage(tab = villageTab) {
  $('community').hidden = false;
  await villageFetch(false);
  await setVillageTab(tab);
}
const closeCommunity = () => { $('community').hidden = true; clearInterval(villageLook); villageLook = null; };
$('community-btn').addEventListener('click', () => openVillage(state?.village?.unread ? 'book' : state?.village?.open ? 'home' : villageTab)); // 열어 둔 동안엔 '내 농장' 탭 (닫기·이름)
// 방명록에 새 글: 알림 + 열려 있으면 다시 그림
function onGuest(e) {
  toast(t('📮 {name}님이 방명록을 남겼어요: {text}', { name: esc(e.name), text: esc(e.text) }), 4500); // 손님 글: toast 는 innerHTML 이라 꼭 이스케이프
  sfx.coin?.(0);
  if (!$('community').hidden) villageFetch(villageTab === 'near').then(renderVillage);
}
// 이 컴퓨터가 이웃에게 연결하지 못할 때 (서버 LanCheck): 손님 이름·방명록이 안 되는 이유와 고칠 시스템 창
function lanBlockedHtml(os) {
  const how = os === 'darwin' ? t('시스템 설정 → 개인정보 보호 및 보안 → 로컬 네트워크에서 농장을 띄운 앱(터미널·iTerm·VS Code 등)을 켜 주세요. 켠 뒤에도 그대로면 그 앱을 다시 열고 농장을 다시 켜 주세요')
    : os === 'win32' ? t('Windows 방화벽에서 Node.js 가 개인 네트워크로 연결할 수 있게 허용해 주세요')
    : t('방화벽에서 같은 네트워크로 나가는 연결을 허용해 주세요');
  return `<div class="vl-block">
    <b>⚠️ ${t('이 컴퓨터가 이웃 농장에 연결하지 못해요')}</b>
    <small>${t('구경 온 이웃을 알아보지 못해서, 이웃이 이름 없는 손님으로 보이고 방명록을 남기지 못해요')}</small>
    <small>${how}</small>
    <div class="vl-row">${os === 'darwin' || os === 'win32' ? `<button class="pbtn" data-vl="lan-settings">⚙️ ${t(os === 'darwin' ? '로컬 네트워크 설정 열기' : '방화벽 설정 열기')}</button>` : ''}<button class="pbtn alt" data-vl="lan-check">🔄 ${t('다시 확인')}</button></div>
  </div>`;
}
let lanWarned = false, lanShown = null;
function renderVillageBadge() {
  const blocked = !!state?.village?.lanBlocked;
  if (blocked && !lanWarned) { lanWarned = true; toast(`⚠️ ${t('이 컴퓨터가 이웃 농장에 연결하지 못해요 — 🏘️ 마을 창에서 확인해 주세요')}`, 6000); }
  if (state?.village && !blocked) lanWarned = false;
  // 막힘이 생기거나 풀리면 열려 있는 마을 창도 다시 불러와 경고 상자를 넣고 뺌
  if (lanShown !== null && lanShown !== blocked && !$('community').hidden) villageFetch(villageTab === 'near').then(renderVillage);
  lanShown = blocked;
  const n = state?.village?.unread || 0, b = $('community-btn');
  // 🏡 내 농장을 열어 둔 동안: 단추를 초록으로 + '열림 · 👀 손님 수' (상단 바가 넘쳐 접히면 초록 점만)
  const open = !!state?.village?.open, guests = state?.village?.guests?.length || 0;
  b.classList.toggle('shared', open);
  let sh = b.querySelector('.sh');
  if (open) {
    if (!sh) { sh = document.createElement('span'); sh.className = 'sh'; const bt = b.querySelector('.bt'); if (bt) bt.after(sh); else b.append(sh); }
    const txt = `${t('열림')}${guests ? ` · 👀 ${guests}` : ''}`;
    if (sh.textContent !== txt) sh.textContent = txt;
  } else sh?.remove();
  const title = open ? t('내 농장이 열려 있어요 — 같은 와이파이의 이웃이 구경할 수 있어요{g} · 누르면 닫거나 이름을 바꿔요', { g: guests ? ` (${t('지금 {n}명 구경 중', { n: guests })})` : '' })
    : t('마을 — 농장 열어 두기 · 이웃 농장 구경 · 방명록 · 게시판');
  if (b.title !== title) b.title = title;
  let dot = b.querySelector('.dot');
  if (!n) return void dot?.remove();
  if (!dot) { dot = document.createElement('span'); dot.className = 'dot'; b.append(dot); }
  dot.textContent = n;
}
$('community').addEventListener('click', async (e) => {
  if (e.target === e.currentTarget || e.target.closest('[data-cm-close]')) return closeCommunity();
  const tab = e.target.closest('[data-vl-tab]');
  if (tab) return setVillageTab(tab.dataset.vlTab);
  const op = e.target.closest('[data-vl]')?.dataset.vl;
  if (op === 'open' || op === 'rename') {
    const name = $('vl-name')?.value.trim();
    if (!name) { toast(t('농장 이름을 적어 주세요')); return $('vl-name')?.focus(); }
    const r = await villageOp(op, { name });
    if (op === 'open') toast(r.ok ? `🏡 ${t('농장을 열어 두었어요 — 이웃이 구경 올 수 있어요')}` : `⚠️ ${tr(r.error || '열지 못했어요')}`, 3500);
    else toast(`🏡 ${t('이름을 바꿨어요')}`);
    return renderVillage();
  }
  if (op === 'lan-settings') {
    const r = await villageOp('lan-settings');
    return toast(r.ok ? `⚙️ ${t('설정 창을 열었어요 — 켠 뒤 다시 확인을 눌러 주세요')}` : `⚠️ ${tr(r.error || '설정 창을 열지 못했어요')}`, 4000);
  }
  if (op === 'lan-check') {
    const r = await villageOp('lan-check');
    toast(r.state === 'ok' ? `✅ ${t('이제 이웃에게 연결돼요')}`
      : r.state === 'blocked' ? `⚠️ ${t('아직 막혀 있어요 — 앱을 켰다면 그 앱을 다시 열고 농장을 다시 켜 주세요')}`
      : r.state === 'unknown' ? `🤔 ${t('같은 와이파이의 공유기를 찾지 못해 확인할 수 없어요')}`
      : `⚠️ ${tr(r.error || '서버에 닿지 않았어요')}`, 4500);
    return renderVillage();
  }
  if (op === 'close') { await villageOp('close'); toast(`🚪 ${t('농장 문을 닫았어요')}`); return renderVillage(); }
  if (op === 'addr') {
    let a = $('vl-addr')?.value.trim() || '';
    if (!a) return $('vl-addr')?.focus();
    if (!/^https?:\/\//i.test(a)) a = `http://${a}`;
    let u;
    try { u = new URL(a); } catch { return toast(t('주소를 다시 확인해 주세요')); }
    if (!u.port && u.protocol === 'http:') u.port = '4327';
    const known = village?.neighbors?.find((n) => new URL(n.url).host === u.host);
    if (known) villageOp('visit', { id: known.id });
    return void window.open(withFrom(u.href), '_blank', 'noopener');
  }
  const copy = e.target.closest('[data-vl-copy]');
  if (copy) return void navigator.clipboard?.writeText(copy.dataset.vlCopy).then(() => toast(`📋 ${t('주소를 복사했어요 — 이웃에게 보내 주세요')}`), () => toast(copy.dataset.vlCopy, 5000));
  const go = e.target.closest('[data-vl-go]');
  if (go) {
    window.open(withFrom(go.dataset.vlGo), '_blank', 'noopener');
    const r = await villageOp('visit', { id: go.dataset.vlId });
    return void (r.first && toast(`🧭 ${t('이웃 농장 구경 가요!')}`));
  }
  const del = e.target.closest('[data-vl-del]');
  if (del) { await villageOp('remove', { id: del.dataset.vlDel }); return renderVillage(); }
  const b = e.target.closest('[data-cm]');
  if (!b) return;
  const k = b.dataset.cm;
  if (k === 'show') {
    // 클릭 안에서 바로 클립보드에 (그림은 Promise 로 넘김 — 기다리다 클릭 권한이 사라지지 않게)
    const blob = new Promise((ok) => $('farm').toBlob(ok, 'image/png'));
    const save = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await blob); a.download = 'ai-farm.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    (navigator.clipboard?.write ? navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]) : Promise.reject())
      .then(() => toast(`📸 ${t('농장 그림을 복사했어요 — 글쓰기 창의 그림 칸에 붙여 넣어 주세요')}`, 4000))
      .catch(() => save().then(() => toast(`📸 ${t('농장 그림을 내려받았어요 — 글쓰기 창에 끌어다 놓아 주세요')}`, 4000)));
  }
  window.open(communityUrl(k), '_blank', 'noopener');
  closeCommunity();
});
$('community').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (e.target.id === 'vl-name') $('community').querySelector('[data-vl="open"], [data-vl="rename"]')?.click();
  if (e.target.id === 'vl-addr') $('community').querySelector('[data-vl="addr"]')?.click();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('community').hidden) { e.stopImmediatePropagation(); closeCommunity(); } }, true);

// ---------- 🏛️ 새 랜드마크 구경: 마을 소식의 버튼으로 열리는 모달. 게임 그리기 코드를 그대로 돌려 움직이는 모습을 보여 줌 ----------
// 🏛️ 버전마다 새 랜드마크 구경 창: 그 버전 공고를 닫으면 이어서 뜨고, '📜 지난 소식 보기'의 그 버전 칸에도 버튼.
// 여러 버전을 건너뛴 사람은 가장 새 버전 것. 본 기록(SHOWCASE_SEEN)은 마지막으로 본 구경 창의 버전
const SHOWCASES = [
  { ver: '0.8.4', ids: ['onsen', 'fireworks-hill', 'ferris-wheel'] },
  { ver: '0.9.0', ids: ['observatory'], stars: true }, // 🔭 별 관측소 · 별자리 수집 안내
  // 🎁 랜드마크가 아니라 작은 새것 여럿: 제목·아래 안내가 다르고 칸이 작음 (mini)
  { ver: '0.10.0', ids: ['sun-prism', 'cloud-machine', 'bubble-machine', 'lantern-pavilion', 'easel', 'snow-tree', 'chestnut-brazier', 'ice-fishing'], mini: true, title: '🎁 이번에 새로 들어온 것들', foot: '🛒 떠돌이 상인이 가끔 가져와요 (❄️ 겨울 특선은 겨울에만 가져와요)' },
  // 🎁 꾸미기가 아니라 새 기능: 칸마다 기능 장면(scene FEAT_SHOW)과 제목·설명(FEATURES)
  { ver: '0.12.0', ids: ['f-frontier', 'f-pens', 'f-care', 'f-pets', 'f-group', 'f-search'], feat: true, title: '🔨 목수들이 이번에 손본 여섯 가지', foot: '📜 바뀐 것 전체는 마을 소식에서 볼 수 있어요' },
  { ver: '0.13.0', ids: ['f-mastery', 'f-seedlab', 'f-master', 'f-golden'], feat: true, title: '🌾 이번 철 농사 이야기', foot: '📜 바뀐 것 전체는 마을 소식에서 볼 수 있어요' },
];
const SHOWCASE_SEEN = 'ai-farm-showcase-seen';
// 🎁 0.12.0 새 기능 칸: 제목·붙임말·설명 (우체통 그림은 img)
const FEATURES = {
  'f-mastery': { title: '⭐ 작물 숙련', img: 'hay-bales', lines: ['같은 작물을 거둘수록 숙련 등급이 올라요 (1천·5천·2만·6만·15만 번)', '등급마다 그 작물 수확이 늘어요 — 5등급이면 ×3', '씨앗 칸의 별 다섯 칸에 마우스를 올리면 등급표가 나와요'] },
  'f-seedlab': { title: '🧬 종자 연구소', meta: 'Lv.22부터', img: 'seed-lab', lines: ['🔨 꾸미기에서 연구소를 지으면 두 가지를 연구해요', '🌱 씨앗 절약: 씨앗값이 싸져 같은 햇빛·물로 더 심어요', '🧺 품종 개량: 모든 작물 수확이 늘고, ⭐ 숙련과 곱해져요'] },
  'f-master': { title: '👑 명인 전용 꾸미기', meta: '숙련 5등급', img: 'watermelon-slide', lines: ['작물을 숙련 5등급까지 키우면 그 작물의 명인 — 명인만 가진 꾸미기가 보관함에 들어와요', '🥕 로켓 · 🍅 투석기 · 🌽 팝콘 수레 · 🍓 딸기 우유 가판대 · 🎃 호박 마차 · 🍉 미끄럼틀 · 🫐 우주선 · 🍇 젤리 트램펄린 · 🍍 훌라 무대', '🎁 농장에 놓아 두면 그 작물 수확이 20% 더 늘어요'] },
  'f-golden': { title: '🌟 황금열매', meta: '명인 작물이 생기면', src: '/assets/sprites/crop-golden-4.svg', lines: ['명인 작물이 하나라도 생기면 씨앗 칸 끝에 열려요', '거두면 코인 대신 ☀️ 아침햇볕 · 💧 진짜이슬 · 🧪 비타600 중 하나', '씨앗값은 그때 더 넉넉한 💧 물이나 ☀️ 햇빛으로 · 명인 작물이 늘수록 더 많이'] },
  'f-frontier': { title: '🗺️ 개척지', meta: 'Lv.23부터', img: 'sunflower-bed', lines: ['맵 끝 안개 너머에 잠긴 땅이 있어요 — Lv.15부터 흐린 🔒 팻말로 미리 보이고, 열리는 레벨이 되면 🚧 팻말을 눌러 공사해요', '공사를 시작하면 몇 시간 뒤 안개가 걷히며 맵이 넓어져요', '🏞️ 폭포 호숫가(Lv.23) 💧 물 +5% · 🌻 햇살 들판(Lv.27) ☀️ 햇빛 +5%'] },
  'f-pens': { title: '😣🌿 목장·닭장 자리', img: 'cow-pen', lines: ['세 변 이상이 다른 목장·닭장에 바싹 붙으면 답답해서 생산 −20% (지붕 위 💢)', '둘레 절반 이상을 꽃·장식·길로 꾸미면 편안해서 +15%', '🪄 한 번에 풀기를 누르면 가까운 빈자리로 옮겨 간격을 띄워 줘요'] },
  'f-care': { title: '🧑‍🌾💚 일꾼이 돌봐요', img: 'chicken-coop', lines: ['일꾼이 밭일 틈틈이 목장·닭장에 가서 여물·모이를 줘요', '돌본 곳은 10분 동안 생산 +20% (지붕 위 💚)', '오래 안 돌본 곳부터 골고루 찾아가요'] },
  'f-pets': { title: '🐾 내 펫 목록', img: 'cat-tower', lines: ['상단 바 🐾 버튼으로 데려온 펫을 하트 순으로 모아 봐요', '누르면 화면이 그 펫집으로 가요', '펫집을 누르고 🐾 펫 보기 — 지금 그 펫이 있는 곳을 따라가요'] },
  'f-group': { title: '🔲 여럿을 한 번에 옮기기', meta: '꾸미기', img: 'bench', lines: ['Shift+끌기로 상자를 그리면 그 안의 장식·밭이 노랗게 골라져요 (🧱 울타리 탭에선 울타리만)', '고른 걸 끌면 간격 그대로 함께 따라와요 · Shift+클릭으로 하나씩 넣고 빼기', 'Ctrl+Z 로 한 번에 되돌리고, Del 로 고른 장식을 한꺼번에 보관함에'] },
  'f-search': { title: '🔍 꾸미기 찾기', meta: '꾸미기', img: 'cat-tower-calico', lines: ['꾸미기 탭 줄 왼쪽 🔍 를 누르고 이름을 쳐 보세요', '탭과 상관없이 이름이 맞는 걸 모두 모아 줘요 (한국어·영어 둘 다)', '찾은 칸을 그대로 맵에 끌어다 놓아요 · Esc 로 지우고 닫기'] },
};
const showcaseSeen = (e) => { const v = localStorage.getItem(SHOWCASE_SEEN); return !!v && /^\d+\.\d+\.\d+$/.test(v) && cmpVer(v, e.ver) >= 0; };
const SHOWCASE_ICON = { onsen: '♨️', 'fireworks-hill': '🎆', 'ferris-wheel': '🎡', observatory: '🔭', 'sun-prism': '🔆', 'cloud-machine': '☁️', 'bubble-machine': '🫧', 'lantern-pavilion': '🏮', 'turtle-house': '🐢', easel: '🎨', 'snow-tree': '🎄', 'chestnut-brazier': '🌰', 'ice-fishing': '🎣' };
const SHOWCASE_LINES = {
  onsen: ['근처 동물들이 가끔 찾아와 폴짝 뛰어들어 1~2분 몸을 담가요', '대나무 관에서 물이 졸졸 흐르고 김이 모락모락 (겨울엔 더 짙게)', '밤엔 석등이 따뜻하게 켜져요'],
  'fireworks-hill': ['밤 7시부터 자정까지 2분 반마다 불꽃놀이가 열려요', "언덕을 누르면 '쏘기' 버튼으로 언제든 쏘아 올려요", '밤엔 언덕의 등롱 두 개가 켜져요'],
  'ferris-wheel': ['근처 동물들이 가끔 줄을 서서 곤돌라에 타요', '1분에 한 바퀴 빙글 · 밤엔 바퀴 전구가 반짝여요', '탄 동물은 곤돌라 창 너머로 보여요'],
  'sun-prism': ['낮에 작물에 쓰고도 남는 💧 물을 ☀️ 햇빛으로 바꿔요', '일할 땐 유리 프리즘이 떠올라 땅에 무지개 빛을 비춰요', '누르면 지금 상태를 보고 바로 맞출 수 있어요 · 여러 개 놓으면 더 알뜰하게'],
  'cloud-machine': ['낮에 작물에 쓰고도 남는 ☀️ 햇빛을 💧 물로 바꿔요', '굴뚝에서 꼬마 구름이 피어나 근처 밭에 비를 뿌려요', '누르면 지금 상태를 보고 바로 맞출 수 있어요 · 여러 개 놓으면 더 알뜰하게'],
  'bubble-machine': ['몇 초마다 고리에서 비눗방울이 둥실 떠올라요', '비눗방울을 눌러 톡 터뜨려 보세요', '근처 고양이·강아지가 쫓아가 뛰어올라 잡아요'],
  'lantern-pavilion': ['쉬는 일꾼이 정자 벤치에 앉아 쉬어요', '밤엔 처마 등불이 켜지고 풍등이 하늘로 떠올라요'],
  easel: ['캔버스에 어제의 그림일기 그림이 걸려요', '날마다 새 그림으로 바뀌어요 (그림일기가 없는 날엔 연필 밑그림)'],
  'turtle-house': ['느릿느릿 걷고 상추를 오물오물 먹어요', '등껍질에 쏙 숨거나 볕을 쬐며 일광욕해요', '하트 5개면 ☀️ 햇빛 수집 +10%'],
  'snow-tree': ['밤엔 전구가 반짝반짝, 꼭대기 별이 빛나요', '하루 한 번 트리마다 밑에 선물 상자가 생겨요'],
  'chestnut-brazier': ['철망 통이 빙글빙글 돌며 김이 모락모락', '누르면 군밤이 톡 튀어요', '쉬는 일꾼이 옆 의자에서 손을 쬐어요'],
  'ice-fishing': ['겨울 전용 — 꽁꽁 언 물길·호수 위에 놓아요', '쉬는 일꾼이 앉아 얼음 구멍에 낚싯대를 드리워요', '입질이 오면 휙 낚아 올려 양동이에 쏙 (누르면 가까운 일꾼이 하던 일을 멈추고 와서 앉아요)', ['근처 고양이들이 우르르 구경 와요', '조심하세요! 고양이는 생선을 아주 좋아하거든요 🐟']],
};
let fishSpotTok = null; // 🎣 낚시터 설명 창의 움직이는 그림 (창을 다시 열면 앞의 반복은 멈춤)
// 화면 위쪽(상단 바 아래)에 잠깐 뜨는 알림 — 낚시터에 일꾼을 불렀을 때 등
function topNote(text, ms = 2600) {
  document.querySelector('.top-note')?.remove();
  const el = document.createElement('div');
  el.className = 'top-note';
  el.innerHTML = iconize(esc(text));
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}
// 🐟 물고기 도감 새 카드: 화면 위쪽에 도감 카드가 내려와 실루엣 → 그림으로 드러남 (일기장 도감 카드와 같은 모습). 누르면 물고기 도감이 열림 · 여러 장이면 차례로
const fishCardQ = [];
function fishCard(k, o) { fishCardQ.push([k, o]); if (fishCardQ.length === 1) showFishCard(); }
function showFishCard() {
  if (!fishCardQ.length) return;
  const [k, { seen, coins, milestone }] = fishCardQ[0];
  const all = FISH_KINDS.length, long = milestone || k.rarity === 'legend';
  const el = document.createElement('div');
  el.className = `fish-pop r-${k.rarity}${milestone ? ' milestone' : ''}`;
  el.innerHTML = `
    ${milestone ? `<div class="fish-pop-ribbon">${seen === all ? t('👑 물고기 도감 완성!') : t('🎉 도감 {n}칸 달성!', { n: seen })}</div>` : ''}
    <div class="fish-pop-head">${seen === 1 ? t('🐟 첫 물고기!') : t('🐟 새로 등록!')}</div>
    <div class="snow-card fish-card got r-${k.rarity}">
      <span class="fish-rare">${t(FISH_RARITY[k.rarity])}</span>
      <img src="/assets/props/${kindOf(k.id)?.pic || k.art}.webp" alt="">
      <b>${esc(t(k.name))}</b>
      <span>${t('물고기 도감 {n}/{all}', { n: seen, all })}</span>
      ${k.when ? `<span class="fish-when">${t(FISH_WHEN[k.when])}</span>` : ''}
      ${coins ? `<span class="fish-pop-coins">${t('💰 동전 +{c}🪙', { c: fmtCost(coins) })}</span>` : ''}
    </div>`;
  let gone = false;
  const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); fishCardQ.shift(); showFishCard(); }, 320); };
  el.addEventListener('click', () => { close(); diary.show('fish'); }); // 누르면 일기장 물고기 도감
  document.body.appendChild(el);
  setTimeout(close, long ? 6500 : 4800);
}
// 공고·지난 소식의 구경 버튼 글자: 랜드마크가 아닌 작은 새것 여럿(mini)이면 '새로 들어온 것들'
const showcaseBtn = (e) => t(e?.feat ? '목수들 솜씨 구경 가기' : e?.mini ? '새로 들어온 것들 움직이는 모습 보기' : '새 랜드마크 움직이는 모습 보기');
// 한 줄: 글자 하나 또는 [본문, 아랫줄에 작은 글씨로 덧붙임]
const scLine = (l) => (Array.isArray(l) ? `${t(l[0])} <small class="sc-aside">${t(l[1])}</small>` : t(l));
// 이 공고(v, 보던 버전 old)에 구경 버튼을 둘지: 이번 랜드마크가 들어온 버전을 처음 보는 공고, 또는 그 버전 소식 (old 없음 = 지금 버전 소식).
// 그 뒤 버전에선 '📜 지난 소식 보기'의 그 버전 칸에 버튼이 붙음
const showcaseFor = (v, old) => SHOWCASES.findLast((e) => old ? cmpVer(v, e.ver) >= 0 && cmpVer(old, e.ver) < 0 : cmpVer(v, e.ver) === 0) || null;
// ?fromVersion=0.8.3: 이 브라우저를 '그 버전을 쓰다가 탭을 닫아 둔 사이 업데이트된 사람'으로 되돌림 (시험용).
// 본 버전 기록을 그 버전으로, 새 랜드마크 구경 기록은 지운 뒤 주소에서 빼고 평소처럼 진행 → 새로고침하면 실제처럼 다시 안 뜸
{
  const q = new URLSearchParams(location.search), fv = q.get('fromVersion');
  if (/^\d+\.\d+\.\d+$/.test(fv || '')) {
    localStorage.setItem(SEEN_VER, fv);
    localStorage.removeItem(SHOWCASE_SEEN);
    q.delete('fromVersion');
    history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
  }
}
let showcase = null, showcasePending = false;
// 세 랜드마크를 한 화면에 나란히: 칸마다 캔버스 하나, 한 반복에서 셋을 모두 그림
function openShowcase(e = SHOWCASES.at(-1)) {
  if (!asVersion && !showcaseSeen(e)) localStorage.setItem(SHOWCASE_SEEN, e.ver); // 시험(?asVersion)은 기록하지 않음 · 예전 버전 것을 다시 봐도 기록은 그대로
  const tok = {};
  showcase = { tok, e, last: performance.now() };
  renderShowcase();
  $('showcase').hidden = false;
  const loop = (now) => {
    if (showcase?.tok !== tok) return;
    const dt = Math.min(0.1, (now - showcase.last) / 1000), dpr = Math.min(2, devicePixelRatio || 1);
    showcase.last = now;
    for (const cv of $('showcase').querySelectorAll('canvas[data-sc]')) {
      // 크기는 보이는 크기에 맞춤 (모달이 막 열렸거나 창 크기가 바뀌었을 때)
      const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
      if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
      try { scene.drawShowcase(cv, cv.dataset.sc, dt); } catch (e) { console.error(e); }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function renderShowcase() {
  if (showcase?.e?.stars) return renderStarShowcase();
  const cat = state?.decorCatalog || [];
  const col = (id) => {
    const F = FEATURES[id];
    if (F) return `<div class="sc-col">
      <canvas data-sc="${id}"></canvas>
      <div class="sc-name"><b>${t(F.title)}</b>${F.meta ? `<span class="sc-meta">${t(F.meta)}</span>` : ''}</div>
      <ul>${F.lines.map((l) => `<li>${scLine(l)}</li>`).join('')}</ul>
    </div>`;
    const d = cat.find((x) => x.id === id) || {}, lock = !d.merchant && d.level && state && state.level < d.level, n = d.foot || 1;
    const meta = d.box ? `🎁 ${tr(d.boxFrom)} · ${n}×${n}` : d.merchant ? `🛒 ${t('떠돌이 상인')}${d.season === 'winter' ? ` · <span class="sc-season">❄️ ${t('겨울 특선')}</span>` : ''} · ${n}×${n}` : `${d.level ? `Lv.${d.level} · ` : ''}${fmt(d.cost || 0)}🪙 · ${n}×${n}`;
    return `<div class="sc-col">
      <canvas data-sc="${id}"></canvas>
      <div class="sc-name"><b>${SHOWCASE_ICON[id]} ${tr(d.name || id)}</b><span class="sc-meta">${meta}</span></div>
      ${lock ? `<span class="sc-lock">🔒 ${t('농장 Lv.{n}부터 살 수 있어요', { n: d.level })}</span>` : ''}
      <ul>${SHOWCASE_LINES[id].map((l) => `<li>${scLine(l)}</li>`).join('')}</ul>
    </div>`;
  };
  // keep-scroll-ok: 구경 창은 쪽을 넘길 때만 다시 그림
  $('showcase').innerHTML = iconize(`<div class="sc-card" role="dialog" aria-modal="true">
    <div class="sc-head"><b>${showcase.e.title ? t(showcase.e.title) : `🏛️ ${t('새 랜드마크 구경하기')}`}</b><button class="close" data-sc-close title="${t('닫기 (Esc)')}">×</button></div>
    <div class="sc-grid${showcase.e.mini ? ' mini' : ''}${showcase.e.feat ? ' feat' : ''}${showcase.e.ids.length > 5 ? ' many' : ''}">${showcase.e.ids.map(col).join('')}</div>
    <div class="sc-foot"><small>${t(showcase.e.foot || "꾸미기 → '랜드마크' 탭에서 살 수 있어요")}</small><button class="pbtn go" data-sc-close>${t('좋아요')}</button></div>
  </div>`);
}
// 🔭 0.9.0 별 관측소 안내: 왼쪽 밤 장면(돔이 열리고 별을 따라보고 별이 떨어짐), 오른쪽 하는 법, 아래 이번 계절 별자리 8개
const STAR_SHOW_LINES = [
  ['🌙', '밤(19~6시)이 되면 돔이 열리고 망원경이 솟아 하늘을 살펴요'],
  ['🌠', '밤마다 별똥별이 관측소 둘레에 떨어져요 — 누르면 길잡이별 ⭐1'],
  ['💫', '하늘을 스쳐 가는 별을 재빨리 누르면 ✨ 별가루(코인·☀️ 햇빛)'],
  ['✨', '해가 질 때마다, 또 Claude 가 2시간 일할 때마다 별지도가 한 장 와요 — 밤에 관측소를 눌러 별자리를 찾아보세요'],
  ['🎁', '별자리를 완성하면 코인, 계절을 다 채우면 🧪 비료, 다시 찾은 별자리는 별가루가 돼요'],
  ['📖', '관측소를 누르거나 🏆 일기장의 🔭 별자리 도감 탭에서 모은 별자리를 봐요'],
];
function renderStarShowcase() {
  const d = (state?.decorCatalog || []).find((x) => x.id === 'observatory') || {}, lock = d.level && state && state.level < d.level;
  const sea = currentSeason(state?.season), list = CONSTELLATIONS[sea];
  const sky = list.map((c, n) => `<div class="ss-con" style="--d:${n * 0.35}s">${constellationSvg(c, c.pts.length)}<span>${c.emoji} ${t(c.name)}</span></div>`).join('');
  // keep-scroll-ok: 별 관측소 구경 창은 한 번 띄움
  $('showcase').innerHTML = `<div class="sc-card ss-card" role="dialog" aria-modal="true">
    <div class="sc-head"><b>🔭 ${t('새 랜드마크 · 별 관측소')}</b><button class="close" data-sc-close title="${t('닫기 (Esc)')}">×</button></div>
    <div class="ss-top">
      <canvas data-sc="observatory"></canvas>
      <div class="ss-info">
        <div class="sc-name"><b>🔭 ${tr(d.name || '별 관측소')}</b><span class="sc-meta">${iconize(`Lv.${d.level ?? 26} · ${fmtCost(d.cost || 0)}🪙 · ${d.foot ?? 2}×${d.foot ?? 2}`)}</span></div>
        ${lock ? `<span class="sc-lock">🔒 ${t('농장 Lv.{n}부터 살 수 있어요', { n: d.level })}</span>` : ''}
        <p class="ss-lead">${t('밤하늘에서 떨어지는 별을 주워 계절마다 바뀌는 농장 별자리를 채워 보세요!')}</p>
        <ul class="ss-how">${STAR_SHOW_LINES.map(([ic, l]) => `<li><i>${ic}</i><span>${iconize(t(l))}</span></li>`).join('')}</ul>
      </div>
    </div>
    <div class="ss-sky-head">${SEASON_INFO[sea].icon} ${t('이번 계절 밤하늘에 숨은 별자리')}</div>
    <div class="ss-sky">${sky}</div>
    <div class="sc-foot"><small>${t("꾸미기 → '랜드마크' 탭에서 살 수 있어요")}</small><button class="pbtn go" data-sc-close>${t('좋아요')}</button></div>
  </div>`;
}
function closeShowcase() { showcase = null; $('showcase').hidden = true; $('showcase').innerHTML = ''; }
$('showcase').addEventListener('click', (e) => {
  if (e.target.closest('[data-sc-close]') || e.target === e.currentTarget) closeShowcase();
});
addEventListener('keydown', (e) => {
  if (showcase && e.key === 'Escape') { e.stopPropagation(); closeShowcase(); }
}, true);

// ---------- 📮 우체통: 한 번 보고 지나간 안내를 언제든 다시 ----------
// 누를 때마다 다음 소식 (새 것부터: 구경 창의 새것·랜드마크 → 촌장 할아버지 첫 안내). 구경 창은 버튼으로 다시 열고, 방명록도 버튼으로
const MAIL_IDX = 'ai-farm-mail-tip';
let mailTipOpen = false, mailTipAt = null;
// 그림: 꾸미기 그림 그대로 (관람차는 부품 그림이라 멈춘 모습 ferris-still)
function mailTips() {
  const cat = state?.decorCatalog || [], name = (id) => tr(cat.find((d) => d.id === id)?.name || id), out = [];
  for (const e of [...SHOWCASES].reverse()) {
    const group = `v${e.ver} · ${e.title ? t(e.title) : e.stars ? `🔭 ${name('observatory')}` : `🏛️ ${t('새 랜드마크')}`}`; // 묶음: 버전마다 (목록에서 골라 바로 감)
    if (e.stars) out.push({ e, group, img: '/assets/props/observatory.webp', title: `🔭 ${name('observatory')}`, lines: STAR_SHOW_LINES.slice(0, 3).map(([ic, l]) => `${ic} ${t(l)}`) });
    else for (const id of e.ids) if (FEATURES[id]) out.push({ e, group, img: FEATURES[id].src || `/assets/props/${FEATURES[id].img}.webp`, title: t(FEATURES[id].title), lines: FEATURES[id].lines.map(scLine) });
    else out.push({ e, group, img: `/assets/props/${{ 'ferris-wheel': 'ferris-still' }[id] || id}.webp`, title: `${SHOWCASE_ICON[id]} ${name(id)}`, lines: SHOWCASE_LINES[id].map(scLine) });
  }
  GUIDE.forEach((g, k) => out.push({ group: `📜 ${t('촌장 할아버지의 첫 안내')}`, img: '/assets/portraits/chief.webp', chief: true, title: `📜 ${t('촌장 할아버지의 첫 안내 {n}/{m}', { n: k + 1, m: GUIDE.length })}`, lines: [g.text(state)] }));
  return out;
}
function openMailTip(x, y, step = 0) {
  const tips = mailTips(), n = tips.length;
  let k = Number(localStorage.getItem(MAIL_IDX)) || 0;
  k = (((k + step) % n) + n) % n;
  localStorage.setItem(MAIL_IDX, String((k + 1) % n)); // 우체통을 다시 누르면 지금 보던 것의 다음
  const T = tips[k], card = $('mail-tip'), unread = state?.village?.unread || 0;
  const groups = []; tips.forEach((x, i) => { if (!groups.some(([g]) => g === x.group)) groups.push([x.group, i]); }); // [묶음, 첫 소식 자리]
  card.innerHTML = iconize(`<img class="face${T.chief ? '' : ' well'}" src="${T.img}" alt="">
    <div class="info"><b>${esc(T.title)}</b><ul>${T.lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      <div class="wish-btns">${T.e ? `<button class="pbtn" data-mail="show">🎬 ${t('구경하기')}</button>` : ''}<button class="pbtn alt" data-mail="book">📮 ${t('방명록')}${unread ? ` <span class="mail-new">${unread}</span>` : ''}</button></div>
      <div class="mail-nav" title="${t('우체통을 다시 누르면 다음 소식')}"><button data-mail="prev" title="${t('이전 소식')}">‹</button><span>${k + 1} / ${n}</span><button data-mail="next" title="${t('다음 소식')}">›</button>
        <select data-mail-jump title="${t('묶음 처음으로 바로 가기')}">${groups.map(([g, at]) => `<option value="${at}"${g === T.group ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div></div>
    <button class="close" title="${t('닫기 (Esc)')}">×</button>`);
  card.onclick = (e) => {
    const b = e.target.closest('[data-mail], .close');
    if (!b) return;
    e.stopPropagation();
    if (b.classList.contains('close')) return closeMailTip();
    const a = b.dataset.mail;
    if (a === 'book') { closeMailTip(); return openVillage('book'); }
    if (a === 'show') { closeMailTip(); return openShowcase(T.e); }
    localStorage.setItem(MAIL_IDX, String(k)); openMailTip(mailTipAt.x, mailTipAt.y, a === 'next' ? 1 : -1);
  };
  card.querySelector('[data-mail-jump]').onchange = (e) => { localStorage.setItem(MAIL_IDX, e.target.value); openMailTip(mailTipAt.x, mailTipAt.y); };
  mailTipOpen = true; mailTipAt = { x, y };
  card.hidden = false;
  card.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - 350))}px`;
  card.style.top = `${Math.max(8, Math.min(y - 120, innerHeight - card.offsetHeight - 8))}px`;
}
function closeMailTip() { mailTipOpen = false; $('mail-tip').hidden = true; }
addEventListener('pointerdown', (e) => { if (mailTipOpen && !$('mail-tip').contains(e.target)) closeMailTip(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mailTipOpen) closeMailTip(); });

// ---------- 새 버전 받기 ----------
// 서버가 30분마다 GitHub main 을 확인 → 새것이 있으면 제목 옆 ⬆️ v새버전, 촌장 할아버지는 그 버전을 하루에 한 번 공고 (받을 때까지 날마다).
// npx 로 켰으면 [지금 업데이트] (서버가 받아서 다시 켬 → 다시 붙으면 '마을 소식'), 클론이면 git pull 안내
let latest = null;
const OFFERED_VER = 'ai-farm-offered-version'; // 이 브라우저에 공고를 띄운 새 버전과 날 ('0.12.1|2026-12-16' — 같은 날엔 다시 안 띄움)
const offerKey = (v) => `${v}|${new Date().toLocaleDateString('sv')}`; // 내 컴퓨터 날짜 기준 하루
function setLatest(l) {
  latest = l || null;
  const b = $('ver-up');
  b.hidden = !latest;
  if (!latest) return;
  // 받을 버전 숫자를 띄우면 지금 버전으로 오해해서, 숫자 대신 '새로 받을 게 있다'는 말로 (버전은 title·공고에)
  b.textContent = latest.updating ? t('⬇️ 받는 중…') : latest.failed ? t('⚠️ 업데이트 안 됨') : t('⬆️ 새 버전 받기');
  b.title = latest.failed ? t('새 버전 v{v}을 받았지만 켜지지 않아 지금 버전으로 돌아왔어요 · 누르면 바뀐 점', { v: latest.version })
    : latest.via === 'npx' ? t('새 버전 v{v}이 나왔어요 · 누르면 바뀐 점과 업데이트', { v: latest.version }) : t('새 버전 v{v}이 나왔어요 · 누르면 바뀐 점', { v: latest.version });
  b.onclick = () => { if (!latest.updating) showLatestNotice(); };
  if (latest.failed && failedDue) { failedDue = false; pendingLatest = true; pumpNotices(); }
  else maybeOfferLatest();
}
// 오늘 아직 이 버전을 공고하지 않았으면 할아버지가 공고 (켜 둔 채 날이 바뀌어도 — 10분마다 확인)
function maybeOfferLatest() {
  if (!latest || latest.updating || asVersion || localStorage.getItem(OFFERED_VER) === offerKey(latest.version)) return;
  localStorage.setItem(OFFERED_VER, offerKey(latest.version));
  pendingLatest = true;
  pumpNotices();
}
setInterval(maybeOfferLatest, 10 * 60_000);
function showLatestNotice() {
  if (!latest) return;
  const npx = latest.via === 'npx' && !latest.failed, el = $('thanks');
  updateNotice = true;
  merchantNotice = null;
  clearTimeout(merchantNoticeTimer);
  clearTimeout(thanksTimer);
  el.classList.remove('out');
  el.innerHTML = `<div class="card update">
    <div class="person"><img src="/assets/portraits/chief.webp" alt=""></div>
    <div class="body">
      <div class="who">📜 ${t('마을 소식')} · ${t('촌장 할아버지')}</div>
      <div class="say">${latest.failed ? t('허허, 이번 농기구는 우리 농장에 잘 맞지 않았나 보네. 쓰던 걸로 되돌려 놓았으니 걱정 말게. 다음 물건이 들어오면 다시 알려 주겠네.')
        : npx ? t('허허, 농부 양반! 읍내에 새 농기구가 들어왔다네. 받아 오면 농장 문을 잠깐 닫았다가 새 모습으로 다시 연다네.')
        : t('허허, 농부 양반! 읍내에 새 농기구가 들어왔다네. 농장 폴더에서 git pull 을 하고 다시 켜면 받을 수 있다네.')}</div>
      <div class="notice"><b>📌 ${t('공고')}</b>${latest.failed ? t('새 버전이 켜지지 않아 되돌아왔어요') : t('새 버전이 나왔어요')} <span class="vv">v${esc(pageVersion || '')} → <b>v${esc(latest.version)}</b></span>${changesListHtml(latest.changes?.[getLang() === 'en' ? 'en' : 'ko'])}</div>
      ${npx
        ? `<div class="btns"><button class="pbtn go" data-update="install">⬆️ ${t('지금 업데이트')}</button><button class="pbtn alt later" data-update="later">${t('조금 있다가')}</button></div>
      <small class="upd-hint">${t('1분쯤 걸려요 · 받는 동안에도 농장은 그대로고, 저장한 뒤 다시 켜져요 · 나중에는 제목 옆 ⬆️ 를 누르세요')}</small>`
        : `<div class="btns"><button class="pbtn go" data-update="later">${t('고맙습니다')}</button></div>
      <small class="upd-hint">${latest.failed ? t('왜 안 켜졌는지는 서버 로그(~/.ai-farm/server.log)에 있어요 · 더 새 버전이 나오면 다시 [지금 업데이트] 가 떠요') : t('농장 폴더에서 git pull 후 다시 켜 주세요')}</small>`}
      ${latest.via === 'npx' && (latest.stuck || latest.failed) ? updateHelpHtml() : ''}
    </div></div>`;
  el.hidden = false;
}
// 💬 [지금 업데이트] 로 못 받았거나 새 버전이 안 켜졌을 때: Claude Code 에 그대로 붙여 넣을 문장 (서버 로그를 보고 다시 켜 달라고)
const UPDATE_HELP = 'AI Farm 업데이트가 계속 실패해. ~/.ai-farm/server.log 를 보고 원인을 알려 주고, 농장을 끈 뒤 npx ai-farm@latest --open 을 백그라운드로 실행해서 다시 켜줘';
const updateHelpHtml = () => `<div class="upd-help"><span>💬 ${t('계속 안 되면 Claude Code 에 이렇게 말해 주세요')}</span>
  <code>${esc(t(UPDATE_HELP))}</code><button class="pbtn alt mini" data-update="copy-help">📋 ${t('복사')}</button></div>`;
async function installUpdate() {
  let r;
  try { r = await fetch('/api/update', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then((x) => x.json()); } catch { r = null; }
  if (r?.ok) toast(t('⬇️ 새 버전을 받는 중이에요. 다 받으면 농장이 잠깐 닫혔다가 다시 열려요'));
  else toast(t('⚠️ 지금은 업데이트할 수 없어요'));
}

function connect() {
  const es = new EventSource('/events');
  checkVersion();
  let lost = false;
  es.addEventListener('open', () => { if (lost) { lost = false; checkVersion(); } }); // 서버가 다시 켜졌으면 버전이 바뀌었는지
  es.addEventListener('error', () => { lost = true; });
  es.addEventListener('state', (e) => update(JSON.parse(e.data)));
  es.addEventListener('error', () => { workerIds = null; }); // 서버가 다시 켜지면 일꾼 목록이 비므로 그건 '일 끝'이 아님
  es.addEventListener('usage', (e) => onUsage(JSON.parse(e.data)));
  es.addEventListener('work', (e) => onWork(JSON.parse(e.data)));
  es.addEventListener('achievement', (e) => diary.onAchievement(JSON.parse(e.data)));
  es.addEventListener('latest', (e) => setLatest(JSON.parse(e.data)));
  es.addEventListener('guest', (e) => onGuest(JSON.parse(e.data)));
  es.addEventListener('update-failed', () => { // 못 받았으면 공고를 다시 띄워 Claude Code 에 부탁할 문장을 보여 줌
    toast(t('⚠️ 새 버전을 받지 못했어요. 지금 농장은 그대로예요 (자세한 건 서버 로그)'));
    if (latest) { latest.stuck = true; latest.updating = false; pendingLatest = true; pumpNotices(); }
  });
  es.onerror = () => setStatus(t('서버 연결 끊김…'));
}

// ---------- 입력 ----------
// 주문의 모자란 재료를 누르면: 작물은 그 씨앗을 고르고 씨앗 칸을 톡, 우유 같은 가공품은 어디서 나오는지
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-pick]');
  if (!el || !state) return;
  const id = el.dataset.pick, c = cropOf(id);
  if (c) {
    if (c.level > state.level) return void toast(t('{emoji} {name|은} 농장 Lv.{n}부터 심을 수 있어요', { emoji: c.emoji, name: tr(c.name), n: c.level }));
    if (plantMode !== id) toggleSeed(id);
    return void pulse($('seeds').querySelector(`[data-crop="${id}"]`) || $('seeds'));
  }
  const g = state.goods?.find((x) => x.id === id);
  if (g?.premium) { toast(t('✨ 특등급은 특등급 재배를 켠 밭에서 거둬요')); return void pulse($('tools').querySelector('[data-tool="premium"]')); }
  if (g) toast(t('{emoji} {name|은} {from}에서 나와요', { emoji: g.emoji, name: tr(g.name), from: tr(decorName(g.from)) }));
});
function selectCrop(id) {
  const c = cropOf(id);
  if (!c || c.level > state.level) return;
  selectedCrop = id;
  scene.seed = id;
  localStorage.setItem('selectedCrop', id);
  if (plantMode) setPlantMode(id); // 심기 모드 중 숫자 키·밭 메뉴로 바꾸면 그 작물로
  renderSeeds();
}
$('seeds').addEventListener('click', (e) => {
  const b = e.target.closest('[data-crop]');
  if (!b) return;
  toggleSeed(b.dataset.crop);
});
// 씨앗 칸·숫자 키: 그 씨앗으로 심기 모드 (같은 씨앗을 다시 누르면 끝)
function toggleSeed(id) {
  if (plantMode === id) return setPlantMode(null);
  selectCrop(id);
  if (selectedCrop === id) setPlantMode(id);
}
// ---------- 🌱 심기 모드 ----------
// 밭 하나(4×4)를 통째로 / 한 칸만: 씨앗과 한 칸도 되는 농기구(TOOLS 의 one)에서 띠로 고름. 다 내려놓으면 밭 하나로 돌아감
let careOne = false;
const canOne = () => !!plantMode || !!TOOL[fieldTool]?.one;
function setCareOne(on) {
  careOne = !!on && canOne();
  scene.oneCell = careOne; scene.plantCell = -1;
  scene.cellTip = careOne && fieldTool ? (n) => cellMark(fieldTool, n, state, toolHelp()) : null;
}
const scopeIcon = (one) => `<svg viewBox="0 0 32 17" width="30" height="16" aria-hidden="true"><path d="M16 1 31 8.5 16 16 1 8.5Z" fill="${one ? 'none' : '#f2c14e'}" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.2 2.9 27.2 10.4M8.5 4.8 23.5 12.3M4.8 6.6 19.8 14.1M19.8 2.9 4.8 10.4M23.5 4.8 8.5 12.3M27.2 6.6 12.2 14.1" stroke="currentColor" stroke-width=".8" opacity=".55"/>${one ? '<path d="M16 4.7 19.8 6.6 16 8.5 12.2 6.6Z" fill="#f2c14e" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' : ''}</svg>`;
const scopeHtml = () => (canOne() ? `<div class="pb-scope">${[['field', '밭 하나'], ['one', '한 칸']].map(([k, l]) => `<button data-pb="${k}" class="${(k === 'one') === careOne ? 'on' : ''}">${scopeIcon(k === 'one')}${t(l)}</button>`).join('')}</div>` : '');
function setPlantMode(id) {
  if (id && fieldTool) setFieldTool(null); // 손에는 씨앗이나 농기구 하나만
  plantMode = id || null;
  scene.plantMode = plantMode; scene.plantAll = false;
  if (!plantMode) { scene.plantField = -1; scene.cv.style.cursor = ''; }
  setCareOne(careOne);
  $('seedbar').classList.toggle('planting', !!plantMode);
  renderPlantBar();
  renderSeeds();
}
function renderPlantBar() {
  const el = $('plant-bar');
  if (fieldTool && state) return renderToolBar(el);
  if (!plantMode || !state) return void (el.hidden = true);
  const c = cropOf(plantMode), many = state.plots.length > 16, fine = matchMedia('(pointer: fine)').matches;
  el.innerHTML = iconize(`<img src="/assets/sprites/crop-${c.id}-4.svg" alt=""><span><b>${t(careOne ? '{emoji} {name|을} 키울 칸을 눌러요' : '{emoji} {name|을} 키울 밭을 눌러요', { emoji: c.emoji, name: c.name })}</b>
    <small>${t(careOne ? '누른 칸만 바뀌어요' : '밭 하나(4×4)가 통째로 바뀌어요')}</small></span>${scopeHtml()}
    ${many && !careOne ? `<button class="pb-all" data-pb="all">🌾 ${t('모든 밭')}</button>` : ''}<button class="pb-end" data-pb="end">${t('끝')}${fine ? ' <kbd>Esc</kbd>' : ''}</button>`);
  el.hidden = false;
}
// ---------- 🧰 농기구: 하나 들고 밭을 누르면 그 밭(4×4)을 통째로 (우클릭 메뉴와 같은 일) ----------
const toolHelp = () => ({ cropOf, fertNeed, fmt, mins, now: Date.now() });
const SWITCH = new Map(TOOLS.filter((o) => o.sw).map((o, slot) => [o.id, { id: o.id, slot, img: o.img }])); // 🪧 꽂아 두는 푯말
const toolMarks = () => state.fields.map((_, k) => toolMark(fieldTool, k, state, toolHelp()));
function setFieldTool(id) {
  if (id && plantMode) setPlantMode(null);
  fieldTool = id || null;
  scene.toolMarks = fieldTool && state ? toolMarks() : null; scene.plantAll = false;
  if (!fieldTool && !plantMode) { scene.plantField = -1; scene.cv.style.cursor = ''; }
  setCareOne(careOne);
  scene.signHold = SWITCH.get(fieldTool) || null;
  scene.toolIcon = fieldTool ? TOOL[fieldTool].img : null;
  scene.teachField = !!fieldTool && !localStorage.getItem('ai-farm-tool-field'); // 밭을 하나 눌러 볼 때까지 손가락이 알려 줌
  const hand = $('tool-hand');
  if (fieldTool) hand.src = TOOL[fieldTool].img; else hand.hidden = true;
  $('seedbar').classList.toggle('planting', !!(plantMode || fieldTool));
  renderPlantBar();
  renderTools();
}
function renderTools() {
  if (!state) return;
  const h = toolHelp(), marks = Object.fromEntries([...SWITCH.keys()].map((id) => [id, state.fields.map((_, k) => toolMark(id, k, state, h))])), all = state.fields.length;
  scene.fieldSigns = state.fields.map((_, k) => [...SWITCH.values()].filter((o) => marks[o.id][k].on).map((o) => ({ ...o, rest: marks[o.id][k].rest })));
  paint($('tools'), iconize(TOOLS.map((o, i) => {
    const lock = toolLock(o.id, state, h), n = o.sw ? marks[o.id].filter((m) => m.on).length : 0; // 푯말: 지금 몇 밭에 꽂혀 있는지
    return `${o.sw && !TOOLS[i - 1].sw ? '<i class="tool-gap"></i>' : ''}<button class="tool${o.sw ? ' sign' : ''}${n ? ' up' : ''}${o.id === fieldTool ? ' selected' : ''}${lock ? ' locked' : ''}" data-tool="${o.id}" title="${t(o.name)} · ${o.note(state, h)}"><img src="${o.img}" alt=""><span class="tx"><span>${t(o.name)}</span>${lock ? `<small>🔒 ${lock.tag}</small>` : o.sw ? `<small class="cnt"><i></i>${n}/${all}</small>` : ''}</span></button>`;
  }).join('')));
  if (fieldTool) { scene.toolMarks = toolMarks(); renderPlantBar(); }
  handEmpty();
}
// 이미 푯말이 꽂힌 밭 위에선 빈손 (누르면 뽑으니까)
function handEmpty() { $('tool-hand').classList.toggle('empty', SWITCH.has(fieldTool) && !!scene.toolMarks?.[scene.plantField]?.on); }
// 모든 밭 지렛대: 꽂을 수 있는 밭에 다 꽂혀 있으면 오른쪽(누르면 모두 뽑기), 아니면 왼쪽·가운데(누르면 모두 꽂기)
function leverHtml(id, h) {
  const open = state.fields.map((_, k) => toolMark(id, k, state, h)).filter((m) => !m.no), n = open.filter((m) => m.on).length, full = open.length > 0 && n === open.length;
  return `<button class="pb-all pb-lever${full ? ' on' : n ? ' half' : ''}" data-pb="tool-all"><i><b></b></i>${t(full ? '모든 밭에서 뽑기' : '모든 밭에 꽂기')}</button>`;
}
// 🧪 물비료가 남겨 둘 비료 (－ ＋)
const keepHtml = () => `<div class="pb-keep"><small>${t('남겨 둘 비료')}</small><button data-pb="keep-down" ${state.feedKeep > 0 ? '' : 'disabled'}>－</button><b>🧪${fmt(state.feedKeep)}</b><button data-pb="keep-up" ${keepStep(state.feedKeep, 1) > state.feedKeep ? '' : 'disabled'}>＋</button></div>`;
function renderToolBar(el) {
  const o = TOOL[fieldTool], h = toolHelp(), many = o.all && !careOne && state.fields.length > 1, cost = many ? toolAllCost(o.id, state, scene.toolMarks || toolMarks(), h) : '';
  const full = o.sw && state.fields.every((_, k) => { const m = toolMark(o.id, k, state, h); return m.on || m.no; }); // 꽂을 데가 더 없으면 뽑기만
  paint(el, iconize(`<img src="${o.img}" alt=""><span><b>${t(careOne ? o.one : o.ask || (full ? '푯말을 뽑을 밭을 눌러요' : '푯말을 꽂을 밭을 눌러요'))}</b><small>${careOne && o.sw ? t('켠 칸을 또 누르면 꺼요') : o.note(state, h)}</small></span>${scopeHtml()}${o.id === 'feed' ? keepHtml() : ''}
    ${many && o.sw ? leverHtml(o.id, h) : many ? `<button class="pb-all" data-pb="tool-all">🌾 ${t('모든 밭')}${cost ? ` <small>${cost}</small>` : ''}</button>` : ''}<button class="pb-end" data-pb="tool-end">${t('끝')}${matchMedia('(pointer: fine)').matches ? ' <kbd>Esc</kbd>' : ''}</button>`));
  el.hidden = false;
}
$('tools').addEventListener('click', (e) => {
  const id = e.target.closest('[data-tool]')?.dataset.tool;
  if (!id || !state) return;
  const lock = toolLock(id, state, toolHelp());
  if (lock) return void toast(lock.why);
  setFieldTool(fieldTool === id ? null : id); // 같은 농기구를 다시 누르면 내려놓음
});
// 손에 든 농기구 그림이 마우스를 따라다님 (손가락으로 누를 땐 없음)
$('farm').addEventListener('pointermove', (e) => {
  if (!fieldTool || e.pointerType === 'touch') return;
  const hand = $('tool-hand');
  hand.hidden = false; hand.style.translate = `${e.clientX + 6}px ${e.clientY - 44}px`;
  handEmpty();
});
$('farm').addEventListener('pointerleave', () => { $('tool-hand').hidden = true; });
function swingTool() {
  const hand = $('tool-hand');
  hand.classList.remove('swing'); void hand.offsetWidth; hand.classList.add('swing');
}
// 한 번에 큰 코인이 나가고 되돌릴 수 없는 일: 몇 곳이 올라가고 얼마인지 보여 주고 물어봄. list: [레벨, 값] — 서버처럼 레벨이 낮은 곳부터 코인이 되는 데까지
// gain: 올릴 곳(차례대로 몇 번째인지)을 받아 무엇이 좋아지는지 줄들로
async function askSpend(title, list, gain) {
  const order = list.map((_, i) => i).sort((a, b) => list[a][0] - list[b][0]), costs = order.map((i) => list[i][1]);
  let n = 0, sum = 0;
  for (const c of costs) { if (sum + c > state.coins) break; sum += c; n++; }
  if (!n) { toast(t('🪙 코인이 부족해요')); return false; }
  const part = n < costs.length;
  const pick = await confirmBox({ title, body: `${gain ? gain(order.slice(0, n)).map((x) => `<p><b>${x}</b></p>`).join('') : ''}<p>${t(part ? '{a}곳 중 {n}곳 · {c}🪙' : '{n}곳 · {c}🪙', { a: costs.length, n, c: fmt(sum) })}</p>${part ? `<p class="muted">${t('코인이 모자라 레벨이 낮은 곳부터 올려요')}</p>` : ''}`,
    buttons: [['go', t('올리기'), 'go'], ['cancel', t('그냥 두기'), 'alt']] });
  return pick === 'go';
}
// 🧪 비료: 모든 밭은 늘, 밭 하나는 가진 비료가 많이(30% 넘게) 나가거나 모자랄 때 먼저 물어봄
async function askFert(ks, always) {
  const f = fertPlan(ks, state, toolHelp());
  if (!f.n || (!always && f.n === f.of && f.cost <= (state.res.fert || 0) * 0.3)) return true; // 줄 게 없으면 그대로 보내 까닭을 듣게 함
  const why = f.premium ? t('특등급으로 키우는 칸은 비료가 {x}배 들어요', { x: state.premiumFert || 10 }) : f.again ? t('이미 비료를 준 칸은 {x}배씩 더 들어요', { x: state.fertRepeat || 3 }) : '';
  const pick = await confirmBox({ title: t(always ? '🧪 모든 밭에 비료' : '🧪 이 밭에 비료'),
    body: `<p>${t(f.n < f.of ? '{a}칸 중 {n}칸만 · 🧪{c}' : '{n}칸 · 🧪{c}', { a: f.of, n: f.n, c: fmt(f.cost) })}</p><p>${t('주고 나면 🧪{n} 남아요', { n: fmt(Math.floor(f.left)) })}</p>${why ? `<p class="muted">${why}</p>` : ''}`,
    buttons: [['go', t('비료 주기'), 'go'], ['cancel', t('그냥 두기'), 'alt']] });
  return pick === 'go';
}
// 🧑‍🌾 화면이 살짝 어두워지고 이웃 농부가 나와 무엇이 달라졌는지 말함. 어두운 동안 밭은 안 눌리고, 아무 데나 누르면 바로 비켜 줌 (휠은 그대로).
// off: 끈 것 — 칸마다 튀는 그림은 없이 · no: 못 한 까닭. 밭 하나면 그 밭은 밝게 남김
let farmerTimer = 0, farmerField = -1;
const SPEAKERS = { farmer: ['farmer', '이웃 농부'], naru: ['errand', '심부름꾼 나루'] };
function fieldSay(ks, id, line, { all = false, off = false, no = false, rest = '', by = 'farmer', ask = null } = {}) { // by: 말하는 사람 · ask: 말 아래에 붙는 것 { html, go(단추를 누르면) }
  const text = (all && !no ? t('밭 {n}곳, {line}', { n: ks.length, line }) : line) + (rest ? `\n${rest}` : ''), o = TOOL[id] || id, el = $('farmer-say');
  if (!off && !no) scene.fieldPop(ks, o.pop);
  const again = !el.hidden && !el.classList.contains('out') && el.dataset.by === by;
  clearTimeout(farmerTimer); el.dataset.by = by;
  farmerField = all || ks.length !== 1 ? -1 : ks[0];
  if (!again) {
    el.innerHTML = `<div class="card"><div class="person"><img src="/assets/portraits/${SPEAKERS[by][0]}.webp" alt=""></div><div class="body"><div class="who"></div><div class="say"></div><div class="talk-more" hidden></div></div></div>`;
    el.classList.remove('out'); el.hidden = false;
    const at = farmerField < 0 ? null : scene.fieldSpot(farmerField);
    el.classList.toggle('right', !!at && at.x < innerWidth * 0.42); // 누른 밭을 가리지 않는 쪽에 섬
    requestAnimationFrame(lightField);
  }
  el.querySelector('.who').innerHTML = `${t(SPEAKERS[by][1])} · <img src="${o.img}" alt=""> ${t(o.name)}`;
  const say = el.querySelector('.say');
  say.textContent = text; say.classList.toggle('no', no);
  const act = el.querySelector('.card'); act.classList.remove('nod', 'shake');
  if (again || no) { void act.offsetWidth; act.classList.add(no ? 'shake' : 'nod'); }
  sfx.bubblePop?.();
  const box = el.querySelector('.talk-more'); box.hidden = !ask;
  box.innerHTML = ask?.html || '';
  if (ask) box.querySelector('button').addEventListener('click', () => { closeFarmer(); ask.go(); });
  farmerTimer = setTimeout(closeFarmer, ask ? 14000 : 1900 + text.length * 45);
}
document.addEventListener('pointerdown', (e) => { if (!$('farmer-say').querySelector('.talk-more:not([hidden])') || e.target.closest?.('#farmer-say')) return; closeFarmer(); }); // 단추가 붙은 말은 메뉴를 눌러도 바로 비켜 줌
$('farmer-say').addEventListener('click', (e) => { if (!e.target.closest('.talk-more')) closeFarmer(); });
$('farmer-say').addEventListener('wheel', (e) => $('farm').dispatchEvent(new WheelEvent('wheel', e)), { passive: true });
function closeFarmer() {
  const el = $('farmer-say');
  if (el.hidden || el.classList.contains('out')) return;
  clearTimeout(farmerTimer); el.classList.add('out');
  farmerTimer = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 260);
}
// 누른 밭만 밝게: 화면을 움직여도 따라감
function lightField() {
  const el = $('farmer-say');
  if (el.hidden) return;
  const at = farmerField < 0 ? null : scene.fieldSpot(farmerField);
  el.classList.toggle('spot', !!at);
  if (at) { el.style.setProperty('--x', `${at.x}px`); el.style.setProperty('--y', `${at.y}px`); el.style.setProperty('--r', `${at.r * 1.35}px`); }
  requestAnimationFrame(lightField);
}
// 비료를 받은 칸이 어떻게 됐는지
const grewLine = (n, ripe, grew) => {
  const p = Math.max(1, Math.round((grew / Math.max(1, n - ripe)) * 100));
  return ripe >= n ? t('{n}칸이 바로 다 컸어요', { n }) : ripe ? t('{r}칸은 다 크고 {n}칸은 {p}% 더 자랐어요', { r: ripe, n: n - ripe, p }) : t('{n}칸이 {p}% 더 자랐어요', { n, p });
};
const toolLine = {
  fert: (r) => `${t('비료 줬어요!')} ${grewLine(r.n, r.ripe, r.grew)}`,
  rush: () => t('풀가동! {m}분 동안 {x}배로 자라요', { m: state.rush.min, x: state.rush.mult }),
  premium: (on) => (on ? `${t('특등급 재배 푯말을 꽂았어요!')}\n${t('새로 심는 것부터 특등급이에요')}` : `${t('특등급 재배 푯말을 뽑았어요')}\n${t('이제 보통으로 키울게요')}`),
  feed: (on, r) => (!on ? `${t('물비료 푯말을 뽑았어요')}\n${t('이제 비료는 안 줄게요')}` : `${t('물비료 푯말을 꽂았어요!')}\n${r.fed ? grewLine(r.fed, r.ripe, r.grew) : state.res.fert < state.feedKeep + 1 ? t('비료가 {n}개를 넘으면 줄게요', { n: fmt(state.feedKeep) }) : t('새로 심는 것부터 줄게요')}`),
  auto: (on, r, ks) => (!on ? `${t('알아서 심기 푯말을 뽑았어요')}\n${t('심던 작물을 다시 심을게요')}` : `${t('알아서 심기 푯말을 꽂았어요!')}\n${t(ks.every((k) => plotsOfField(state, k).every((i) => state.plots[i].hold)) ? '파종 멈춤 푯말을 뽑으면 심을게요' : '다음 작물은 제가 고를게요')}`),
  hold: (on) => (on ? `${t('파종 멈춤 푯말을 꽂았어요!')}\n${t('거둔 자리는 비워 둘게요')}` : `${t('파종 멈춤 푯말을 뽑았어요')}\n${t('빈자리에 다시 심을게요!')}`),
};
// 밭 하나를 돌봄 (농기구·밭 메뉴 공용). on: 켜고 끄는 것만
async function careField(id, k, on) {
  if (id === 'fert' && !(await askFert([k], false))) return;
  const plots = plotsOfField(state, k), r = await actResult({ fert: { type: 'fertilizeField', field: k }, spr: { type: 'upgradeSprinkler', field: k }, rush: { type: 'rushField', field: k }, premium: { type: 'setFieldPremium', field: k, on }, feed: { type: 'setFieldFeed', field: k, on },
    auto: { type: 'setPlotAuto', plots, on }, hold: { type: 'setPlotHold', plots, on }, replow: { type: 'replowField', field: k } }[id], (why) => fieldSay([k], id, why.replace(/^[^\p{L}\p{N}]+/u, ''), { no: true }));
  if (!r.ok) return;
  const line = id === 'spr' ? [t(r.lv === 1 ? '스프링클러를 세웠어요!' : [5, 10].includes(r.lv) ? '스프링클러가 새 모습이 됐어요!' : '스프링클러를 올렸어요!'), ...sprGain([state.sprinklers[k]], state.feedLv, () => r.lv)].join('\n')
    : id === 'replow' ? t('{n}칸 갈아엎고 새로 심었어요!', { n: r.n }) : id === 'fert' ? toolLine.fert(r) : toolLine[id](on, r, [k]);
  const rest = !r.skipped ? '' : id === 'fert' ? t('{n}칸은 비료가 모자라요', { n: r.skipped }) : id === 'replow' ? t('{n}칸은 자원이 모자라요', { n: r.skipped }) : '';
  fieldSay([k], id, line, { off: SWITCH.has(id) && !r.fed, rest }); // 푯말은 꽂히는 모습으로 충분 — 물비료가 바로 들어간 때만 칸마다 비료병
}
let lastSwitch = null; // 켜고 끄는 농기구를 연달아 누르면 켰다 껐다가 되므로, 농부가 손질하는 동안은 같은 밭을 다시 안 받음
async function useTool(k) {
  if (!state.fields[k]) return;
  const id = fieldTool, now = Date.now();
  if (scene.teachField) { scene.teachField = false; try { localStorage.setItem('ai-farm-tool-field', '1'); } catch {} }
  if (SWITCH.has(id)) { if (lastSwitch?.id === id && lastSwitch.k === k && now - lastSwitch.at < 1200) return; lastSwitch = { id, k, at: now }; }
  swingTool();
  await careField(id, k, !toolMark(id, k, state, toolHelp()).on);
}
// '한 칸' 을 골랐을 때: 누른 그 칸만 (씨앗이면 그 칸이 앞으로 키울 작물)
async function careCell(n) {
  const p = state.plots[n], k = Math.floor(n / 16), id = fieldTool;
  if (!p) return void toast(`🔒 ${t('잠긴 밭')}`);
  if (!id) {
    const c = cropOf(plantMode), wasAuto = autoIn([n]), r = await actResult({ type: 'reservePlots', plots: [n], crop: plantMode, sow: true });
    if (r.ok) plantSay([n], c, r, wasAuto);
    return;
  }
  const m = cellMark(id, n, state, toolHelp()), on = !m.on, now = Date.now();
  if (scene.teachField) { scene.teachField = false; try { localStorage.setItem('ai-farm-tool-field', '1'); } catch {} }
  if (SWITCH.has(id)) { if (lastSwitch?.id === id && lastSwitch.n === n && now - lastSwitch.at < 700) return; lastSwitch = { id, n, at: now }; }
  swingTool();
  const no = (why) => fieldSay([k], id, why.replace(/^[^\p{L}\p{N}]+/u, ''), { no: true });
  if (m.no) return no(id === 'fert' && m.tip.startsWith('🧪') && p.crop && !cropOf(p.crop).golden ? t('비료가 모자라요') : m.tip);
  const r = await actResult({ fert: { type: 'fertilize', plot: n }, replow: { type: 'replow', plot: n, crop: m.to }, auto: { type: 'setPlotAuto', plots: [n], on }, hold: { type: 'setPlotHold', plots: [n], on } }[id], no);
  if (r.ok) fieldSay([k], id, { fert: () => t('이 칸에 비료 줬어요!'), replow: () => t('{n}칸 갈아엎고 새로 심었어요!', { n: 1 }), auto: () => t(on ? '이 칸은 제가 골라 심을게요!' : '심던 작물을 다시 심을게요'), hold: () => t(on ? '이 칸은 거두고 나서 비워 둘게요!' : '빈자리에 다시 심을게요!') }[id](), { off: true });
}
let toolAllBusy = false;
async function useToolAll() {
  if (toolAllBusy || !TOOL[fieldTool]?.all) return;
  toolAllBusy = true;
  try { await careAll(fieldTool); } finally { toolAllBusy = false; }
}
async function careAll(id) {
  if (id === 'spr') {
    if (!(await askSpend(`🚿 ${t('모든 밭 스프링클러 올리기')}`, state.sprinklers.map((x) => [x.lv, x.cost]), (ks) => sprGain(ks.map((k) => state.sprinklers[k]), state.feedLv)))) return;
    const was = state.sprinklers.map((x) => x.lv), r = await actResult({ type: 'upgradeSprinklerAll' }), up = state.sprinklers.flatMap((x, k) => (x.lv > was[k] ? [k] : []));
    if (r.ok) fieldSay(up, id, [t('스프링클러를 올렸어요!'), ...sprGain(up.map((k) => state.sprinklers[k]), state.feedLv, (x) => x.lv)].join('\n'), { all: true, rest: up.length < was.length ? t('{n}곳은 코인이 모자라요', { n: was.length - up.length }) : '' });
    return;
  }
  const h = toolHelp(), every = state.fields.map((_, k) => k), marks = every.map((k) => toolMark(id, k, state, h)), open = every.filter((k) => !marks[k].no), on = open.some((k) => !marks[k].on);
  if (id === 'auto' || id === 'hold') {
    const r = await actResult({ type: id === 'auto' ? 'setPlotAuto' : 'setPlotHold', plots: state.plots.map((_, k) => k), on });
    if (r.ok) fieldSay(every, id, toolLine[id](on, r, every), { all: true, off: true });
    return;
  }
  const todo = SWITCH.has(id) ? open.filter((k) => marks[k].on !== on) : open;
  if (!todo.length) return void fieldSay(every, id, { fert: t(marks.some((m) => m.need) ? '비료가 모자라요' : '자라는 작물이 없어요'), rush: marks.every((m) => m.tag) ? t('밭이 모두 풀가동 중이거나 쉬는 중이에요') : t('햇빛이나 물이 모자라요'), feed: t('스프링클러 Lv.{n}부터 쓸 수 있어요', { n: state.feedLv }), premium: t('햇빛이나 물이 {n}개 넘게 쌓여야 해요', { n: fmt(state.premium.min) }) }[id], { no: true });
  const send = (k) => ({ fert: { type: 'fertilizeField', field: k }, rush: { type: 'rushField', field: k }, premium: { type: 'setFieldPremium', field: k, on }, feed: { type: 'setFieldFeed', field: k, on } })[id];
  if (id === 'fert' && !(await askFert(todo, true))) return;
  const done = [], sum = { n: 0, fed: 0, ripe: 0, grew: 0, skipped: 0 };
  let why = '';
  for (const k of todo) { // 모자라면 되는 데까지
    const r = await actResult(send(k), (m) => { why = m; });
    if (!r.ok) { if (id === 'fert') continue; break; } // 비료: 다음 밭에 값싼 칸이 있을 수 있음
    done.push(k); for (const x in sum) sum[x] += r[x] || 0;
  }
  if (!done.length) return void fieldSay(todo, id, why.replace(/^[^\p{L}\p{N}]+/u, ''), { no: true });
  // 빠진 밭이 있으면 까닭도: 눌렀는데 그 밭만 그대로인 게 고장처럼 보이지 않게
  const left = every.length - done.length, cool = marks.filter((m) => !m.on && m.no && m.tag).length;
  const rest = id === 'fert' ? (todo.length > done.length || sum.skipped ? t('나머지는 비료가 모자라요') : left ? t('{n}곳은 자라는 작물이 없어요', { n: left }) : '')
    : id === 'rush' ? (todo.length > done.length ? t('나머지는 햇빛이나 물이 모자라요') : cool ? t('{n}곳은 쉬는 중이에요', { n: cool }) : '')
    : id === 'feed' && on && every.length > open.length ? t('{n}곳은 스프링클러 Lv.{lv}부터예요', { n: every.length - open.length, lv: state.feedLv }) : '';
  fieldSay(done, id, toolLine[id](...(id === 'fert' ? [sum] : [on, sum, done])), { all: true, off: SWITCH.has(id) && !sum.fed, rest });
}
// 고른 씨앗을 밭 구획(들) 전체에: 앞으로 거둘 때마다 그 작물. 모드는 켜 둠 (다른 밭도 연달아)
async function plantFields(ks) {
  if (!plantMode) return;
  const c = cropOf(plantMode), all = ks === 'all';
  const plots = state.plots.map((_, k) => k).filter((k) => all || ks.includes(Math.floor(k / 16)));
  if (!plots.length) return;
  const wasAuto = autoIn(plots), r = await actResult({ type: 'reservePlots', plots, crop: plantMode, sow: true });
  if (r.ok) plantSay(plots, c, r, wasAuto);
}
// 빈칸은 그 자리에서 심기고(sown), 자라던 칸은 거둔 뒤에 바뀜 → 농부가 어느 쪽인지 말함. 밭 몇 칸만 고른 것도 같이
function plantSay(plots, c, { count: n, sown = 0, short = 0 }, wasAuto) {
  const ks = [...new Set(plots.map((i) => Math.floor(i / 16)))], P = plots.map((i) => state.plots[i]).filter(Boolean), some = P.length < 16, tool = { img: `/assets/sprites/crop-${c.id}-4.svg`, pop: `/assets/sprites/crop-${c.id}-4.svg`, name: c.name };
  if (!n && !sown) return fieldSay(ks, tool, short ? t('햇빛이나 물이 모자라요') : t('이미 {name|을} 키우고 있어요', { name: c.name }), { no: true });
  const when = P.every((p) => p.hold) ? '파종 멈춤 푯말을 뽑으면 심을게요' : P.some((p) => p.crop && p.crop !== c.id) ? '지금 자라는 건 거둔 뒤에 바꿀게요' : short && !sown ? '햇빛과 물이 모이면 심을게요' : P.some((p) => !p.crop && !p.hold) && !sown ? '빈자리부터 심을게요' : '거둘 때마다 다시 심을게요';
  const line = sown ? t(sown < P.length ? '{n}칸에 {name|을} 심었어요!' : '{name|을} 심었어요!', { n: sown, name: c.name }) : t(some ? '{n}칸에 {name|을} 심을게요!' : '{name|을} 심을게요!', { n: P.length, name: c.name });
  const rest = [sown && short ? t('나머지는 햇빛이나 물이 모자라요') : '', wasAuto ? t('알아서 심기는 껐어요') : ''].filter(Boolean).join('\n');
  fieldSay(ks, tool, `${line}\n${t(when)}`, { all: ks.length > 1 && !some && !(sown && sown < P.length), off: some, rest });
}
$('plant-bar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pb]');
  if (b?.dataset.pb === 'end') setPlantMode(null);
  else if (b?.dataset.pb === 'all') plantFields('all');
  else if (b?.dataset.pb === 'tool-end') setFieldTool(null);
  else if (b?.dataset.pb === 'tool-all') useToolAll();
  else if (['field', 'one'].includes(b?.dataset.pb)) { setCareOne(b.dataset.pb === 'one'); renderPlantBar(); }
  else if (b?.dataset.pb?.startsWith('keep-')) act({ type: 'setFeedKeep', n: keepStep(state.feedKeep, b.dataset.pb === 'keep-up' ? 1 : -1) });
});
$('plant-bar').addEventListener('pointerover', (e) => { scene.plantAll = !!e.target.closest('[data-pb="all"], [data-pb="tool-all"]'); });
$('plant-bar').addEventListener('pointerleave', () => { scene.plantAll = false; });
// Esc: 심기 모드 끝 (밭 메뉴가 열려 있으면 메뉴만 닫음 — 붙잡는 단계에서 먼저 봄)
addEventListener('keydown', (e) => { if (e.key === 'Escape' && (plantMode || fieldTool) && !plotMenu && !editing && $('confirm-pop').hidden) { setPlantMode(null); setFieldTool(null); } }, true);
window.addEventListener('keydown', (e) => {
  // 꾸미는 중 Ctrl+Z · ⌘Z: 방금 칠한 것 되돌리기 (한글 입력 상태여도 되게 글자 대신 키 자리 e.code 로 봄)
  if (editing && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyZ' && !e.target.closest?.('input, textarea, select, [contenteditable]')) {
    e.preventDefault();
    return undoPaint();
  }
  // 글자 입력 중이거나 Ctrl·Cmd 조합이면 단축키로 쓰지 않음
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  // E: 꾸미기 열기/닫기 (한글 입력 상태면 ㄷ), D: 그림일기 열기/닫기 (ㅇ)
  if (!e.repeat && (e.key === 'e' || e.key === 'E' || e.key === 'ㄷ')) {
    if (diary.open) diary.hide();
    if (editing && scene.ghost) setGhost(null);
    return setEditing(!editing);
  }
  if (!e.repeat && (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ')) return setMusic(!music.on);
  // ?: 단축키·조작 도움말
  if (!e.repeat && e.key === '?') return setKeysHelp($('keys-help').hidden);
  if (e.key === 'Escape' && !$('keys-help').hidden) return setKeysHelp(false);
  // H: 수확 전부 (ㅗ)
  if (!e.repeat && !editing && (e.key === 'h' || e.key === 'H' || e.key === 'ㅗ')) { pulse($('harvest-all')); return act({ type: 'harvestAll' }); }
  // B: 상점 열기/닫기 (ㅠ)
  // P: 오른쪽 패널 열기/닫기 (ㅔ)
  if (!e.repeat && !editing && (e.key === 'p' || e.key === 'P' || e.key === 'ㅔ')) return setPanel(document.body.classList.contains('panel-off'));
  if (!e.repeat && (e.key === 'd' || e.key === 'D' || e.key === 'ㅇ')) {
    if (editing) setEditing(false);
    return diary.open ? diary.hide() : diary.show();
  }
  if (editing) {
    if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') flipHeld();
    if (e.key === 's' || e.key === 'S' || e.key === 'ㄴ') sizeHeld(e.shiftKey ? -1 : 1);
    else if (e.key === 'Escape') scene.ghost ? setGhost(null) : scene.sel ? scene.clearSel() : setEditing(false);
    else if (e.key === 'Delete' || e.key === 'Backspace') storeHeld();
    return;
  }
  if (state && /^[0-9]$/.test(e.key)) { const c = seedBar().find((x) => seedKey(x) === Number(e.key)); if (c) toggleSeed(c.id); }
});
// ---------- 확인 창: 버튼 [값, 글자, 꾸밈 class] 중 누른 값을 돌려줌 (Esc·바깥 클릭은 'cancel') ----------
function confirmBox({ title, body, buttons, wide = false }) {
  const wrap = $('confirm-pop'), box = wrap.querySelector('.paper');
  box.classList.toggle('wide', wide); // 그림과 설명을 나란히 두는 안내 창
  box.innerHTML = iconize(`<h2>${title}</h2><div class="cf-body">${body}</div><div class="cf-btns">${buttons.map(([v, label, cls]) => `<button class="pbtn ${cls || ''}" data-cf="${v}">${label}</button>`).join('')}</div>`);
  wrap.hidden = false;
  // 글씨 칸이 있으면 거기에 (Enter = 첫 버튼), 없으면 첫 버튼에
  const input = box.querySelector('input');
  if (input) { input.focus(); input.select(); input.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) box.querySelector('[data-cf]')?.click(); }; }
  else box.querySelector('[data-cf]')?.focus();
  return new Promise((done) => {
    const end = (v) => { wrap.hidden = true; wrap.onclick = null; removeEventListener('keydown', key, true); done(v); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end('cancel'); } };
    addEventListener('keydown', key, true);
    wrap.onclick = (e) => { const b = e.target.closest('[data-cf]'); if (b) end(b.dataset.cf); else if (e.target === wrap) end('cancel'); };
  });
}
// ---------- ⚙️ 설정 ----------
function setSettings(on) { $('settings').hidden = !on; if (on) $('settings').querySelector('.close').focus({ focusVisible: false }); }
$('settings-btn').addEventListener('click', () => setSettings(true));
$('settings').addEventListener('click', (e) => { if (e.target === $('settings') || e.target.closest('.close')) setSettings(false); });
$('settings-keys').addEventListener('click', () => { setSettings(false); setKeysHelp(true); });
addEventListener('keydown', (e) => { // 막대를 만진 뒤에도 Esc 로 닫히게 먼저 받음 · 열려 있는 동안 농장 단축키는 쉼 (M 만)
  if ($('settings').hidden) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); return setSettings(false); }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!['m', 'M', 'ㅡ'].includes(e.key)) return e.stopImmediatePropagation();
  if (e.target.id === 'music-vol' || e.target.id === 'sfx-vol') { e.stopImmediatePropagation(); if (!e.repeat) setMusic(!music.on); }
}, true);
// ---------- ? 단축키·조작 도움말 ----------
function setKeysHelp(on) {
  $('keys-help').hidden = !on;
}
$('keys-help').addEventListener('click', (e) => { if (e.target === $('keys-help') || e.target.closest('.close')) setKeysHelp(false); });
$('keys-btn').addEventListener('click', () => setKeysHelp(true));
$('harvest-all').addEventListener('click', () => act({ type: 'harvestAll' }));
// 🌱 씨앗 줄 크기: 보통 → 작게(그림·번호만) → 접기(수확 버튼만) → 보통. 좁은 화면에서 밭을 더 넓게 보려고 · 이 브라우저에 기억 (숫자 키·H 는 접어도 그대로)
const SEEDBAR_KEY = 'ai-farm-seedbar', SEEDBAR_MODES = ['', 'mini', 'fold'];
function applySeedbar(mode) {
  const bar = $('seedbar'), btn = $('seedbar-fold');
  bar.classList.toggle('mini', mode === 'mini');
  bar.classList.toggle('fold', mode === 'fold');
  btn.textContent = mode === 'fold' ? `🌱 ${t('씨앗')}` : mode === 'mini' ? '▾' : '▾';
  btn.title = t(mode === 'fold' ? '씨앗 줄 다시 펼치기' : mode === 'mini' ? '씨앗 줄 접기 (수확 버튼만 남김)' : '씨앗 줄 작게 보기 (그림·번호만)');
}
applySeedbar(localStorage.getItem(SEEDBAR_KEY) || '');
$('seedbar-fold').addEventListener('click', (e) => {
  e.stopPropagation();
  const cur = localStorage.getItem(SEEDBAR_KEY) || '';
  const next = SEEDBAR_MODES[(SEEDBAR_MODES.indexOf(cur) + 1) % SEEDBAR_MODES.length];
  if (next) localStorage.setItem(SEEDBAR_KEY, next); else localStorage.removeItem(SEEDBAR_KEY);
  applySeedbar(next);
});

// 계절: 서버가 알려 줌 (날짜대로, 소원 우물에 빌면 1시간 동안 그 계절). 상단 표시는 지금 계절과 소원 남은 시간.
// 누르면 소원 우물 카드를 염 (우물이 있을 때)
function renderSeason() {
  const s = currentSeason(state?.season), info = SEASON_INFO[s], w = state?.wish;
  const wished = w?.season && w.season === s;
  $('season-btn').hidden = false;
  paint($('season-btn'), `${info.icon}<span class="bt"> ${t(info.name)}</span>${wished ? `<small>${t('소원 {m}분', { m: minLeft(w.seasonLeftMs) })}</small>` : ''}`);
  $('season-btn').title = wished ? t('계절: 소원으로 바꾼 계절이에요 (끝나면 날짜대로)') : w?.tickets ? t('계절: 눌러서 🎫 계절 티켓을 써요') : t('계절: 날짜대로 바뀌어요 · 소원 우물에서 다른 계절을 빌 수 있어요');
  $('season-btn').classList.toggle('clickable', hasWell() || !!w?.tickets);
  scene.setSeason(s);
  // 겨울이 오면 (겨울마다 한 번) 눈사람 만드는 법 알려 주기
  const winterKey = `ai-farm-snow-hint-${new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0)}`;
  if (s === 'winter' && state && !localStorage.getItem(winterKey)) {
    localStorage.setItem(winterKey, '1');
    toast(t('❄️ 겨울이에요! 빈 눈밭을 더블클릭하면 눈사람을 만들 수 있어요'));
  }
}
$('season-btn').addEventListener('click', (e) => {
  if (!hasWell() && !state?.wish?.tickets) return;
  e.stopPropagation();
  const r = $('season-btn').getBoundingClientRect();
  wishCardOpen = true;
  wishCardMode = state?.wish?.tickets ? 'ticket' : 'well'; // 🎫 티켓이 있으면 티켓으로 바꾸기, 없으면 소원 우물
  renderWishCard(r.left - 14, r.bottom + 120);
});
setInterval(() => renderSeason(), 60_000); // 자정에 달이 바뀌면 계절도

setInterval(() => {
  $('clock').textContent = new Date().toLocaleTimeString(getLang() === 'ko' ? 'ko-KR' : 'en-US', { hour: '2-digit', minute: '2-digit' });
}, 1000);

connect();
