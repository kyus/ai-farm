// 🏘️ 이웃 농장 구경 화면 (방문용 창구 visit.html): 열어 둔 농장의 모습을 그림 코드(scene.js) 그대로 보여 주고, 방명록을 남김.
// 농장을 바꾸는 조작은 없음. 서버는 구경용 상태(코인·일지·일꾼 이름 없이, 일꾼 자리엔 데모 농부)만 보냄
import { t, tr, getLang, initLang, setLang } from './i18n.js';
initLang();
import { Scene } from './scene.js';
import { currentSeason } from './season.js';
import { openPrint } from './fish-print.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// index.html 과 같은 방식: 적힌 한국어를 고른 언어로
function translateStatic() {
  if (getLang() === 'ko') return;
  const has = (s) => /[가-힣]/.test(s);
  const walk = (el) => {
    for (const a of ['title', 'aria-label', 'alt']) { const v = el.getAttribute(a); if (v && has(v)) el.setAttribute(a, tr(v.trim())); }
    for (const n of el.childNodes) {
      if (n.nodeType === 1) walk(n);
      else if (n.nodeType === 3 && has(n.nodeValue)) { const k = n.nodeValue.trim(); n.nodeValue = n.nodeValue.replace(k, tr(k)); }
    }
  };
  walk(document.body);
  document.title = `AI Farm · ${t('이웃 농장 구경')}`;
}
translateStatic();
$('lang-btn').innerHTML = `🌐<span class="bt"> ${getLang() === 'ko' ? '한국어' : 'English'}</span>`;
$('lang-btn').addEventListener('click', () => { setLang(getLang() === 'ko' ? 'en' : 'ko'); location.reload(); });

function toast(text, ms = 2600) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), ms);
}

let state = null;
function onLoad(p, phase) {
  const pct = Math.max(2, Math.round(p * 100));
  $('ld-fill').style.width = `${pct}%`;
  $('ld-farmer').style.left = `${pct}%`;
  if (phase === 'done') requestAnimationFrame(() => setTimeout(() => {
    $('loading')?.classList.add('done');
    setTimeout(() => $('loading')?.remove(), 600);
  }, 250));
}
const noop = () => {};
const scene = new Scene($('farm'), {
  onLoad,
  floatLayer: $('floats'),
  onPlotClick: noop,
  onHover: noop,
  onPrintClick: (kind) => openPrint(kind, state?.prints?.[kind]), // 🖌️ 이웃이 걸어 둔 어탁
  // 우체통을 누르면 방명록
  onWorkshopClick: (id) => { if (id === 'mailbox') openGuestbook(); },
  // 손님도 해 볼 수 있는 장식 (game.js DECOR 의 guest: true → 아래 GUEST_PLAY)
  onBalloonClick: (d) => guestPlay(d),
  onFireworksClick: (d) => guestPlay(d),
  onTrainClick: () => guestPlay({ id: 'monorail' }),
  // 동물은 쓰다듬으면 꼬리를 흔듦 (하트는 주인 농장 것이라 그대로)
  onPetClick: (uid) => scene.petReact(uid, 'pat'),
});
// 🎮 손님이 눌러 볼 수 있는 장식: 이 화면에서만 움직이고 주인 농장(서버)엔 아무것도 보내지 않음.
// 새 구경거리(모노레일 등)는 game.js DECOR 에 guest: true 를 달고 여기에 같은 id 로 할 일을 넣는다 (둘이 맞는지 test/village.test.mjs 가 봄)
const GUEST_PLAY = {
  // 🎈 정류장을 누르면 바로 타고 한 바퀴 (막 돌아와 쉬는 중이면 남은 초)
  'balloon-port'(d) {
    const info = scene.balloonInfo(d);
    if (!info.flying && info.rest) return toast(t('🪢 막 돌아와서 쉬는 중이에요 ({s}초)', { s: info.next }));
    scene.launchBalloon(d);
    scene.followBalloon(d);
    toast(t('🎥 열기구를 타고 둘러봐요 — 화면을 끌면 내려요'));
  },
  'fireworks-hill'(d) {
    scene.launchFireworks(d);
    toast(t('🎆 불꽃을 쏘아 올려요!'));
  },
  // 🚝 열차를 누르면 타고 구경 (장식이 아니라 game.js MONORAIL.guest 로 켬)
  monorail() {
    if (scene.followTrain()) toast(t('🎥 열차를 타고 둘러봐요 — 화면을 끌면 내려요'));
  },
};
function guestPlay(d) {
  const flag = d.id === 'monorail' ? state?.monorail?.guest : state?.decorCatalog?.find((c) => c.id === d.id)?.guest;
  if (!flag) return;
  GUEST_PLAY[d.id]?.(d);
}
scene.start();
function fit() {
  const w = window.innerWidth, h = window.innerHeight;
  const scale = Math.max(1.5, Math.min(3, Math.round((h / 380) * 4) / 4));
  $('farm').style.width = `${w}px`;
  $('farm').style.height = `${h}px`;
  scene.setSize(w, h, scale);
}
window.addEventListener('resize', fit);
fit();
$('zoom-in').addEventListener('click', () => scene.zoomAt(1.25));
$('zoom-out').addEventListener('click', () => scene.zoomAt(0.8));
$('zoom-reset').addEventListener('click', () => scene.resetCam());

function update(s) {
  state = s;
  for (const d of s.decorCatalog || []) for (const k of ['name', 'petName']) if (d[k]) d[k] = tr(d[k]);
  scene.setState(s);
  scene.setSeason(currentSeason(s.season));
  const name = s.visit?.name || t('이웃 농장');
  $('vb-farm').textContent = name;
  $('vb-level').textContent = `Lv.${s.level}`;
  document.title = `${name} · AI Farm`;
}

// ---------- 연결: 주인이 열어 두기를 끄거나 농장을 끄면 '문이 닫혔어요', 다시 열리면 저절로 이어짐 ----------
let closedTimer = null;
// from: 손님 농장의 방문용 창구 포트 (AI Farm 의 🧭 이웃 농장에서 오면 붙어 옴) — 주인 농장이 손님 이름(농장 이름)을 알아내는 데 씀
const FROM = new URLSearchParams(location.search).get('from') || '';
function connect() {
  const es = new EventSource(`/visit/events${FROM ? `?from=${encodeURIComponent(FROM)}` : ''}`);
  es.addEventListener('state', (e) => update(JSON.parse(e.data)));
  es.addEventListener('open', () => { clearTimeout(closedTimer); closedTimer = null; $('closed').hidden = true; });
  es.addEventListener('error', () => { if (!closedTimer && $('closed').hidden) closedTimer = setTimeout(() => { $('closed').hidden = false; }, 4000); });
}
connect();

// ---------- 📮 방명록: 자기 농장을 열어 둔 이웃만, 그 농장 이름으로 (이름은 이 농장 서버가 손님 농장에 물어서 정함) ----------
// FROM(위): 없으면 서버가 이웃 목록·기본 포트로 찾음
let book = { entries: [], stamps: ['🌻'] }, stamp = null, sending = false;
let me = null; // null: 확인 중 · { ok, name } · { ok: false, self? }
const ago = (at) => {
  const m = Math.floor((Date.now() - at) / 60_000);
  if (m < 1) return t('방금');
  if (m < 60) return t('{n}분 전', { n: m });
  if (m < 60 * 24) return t('{n}시간 전', { n: Math.floor(m / 60) });
  return t('{n}일 전', { n: Math.floor(m / 1440) });
};
async function loadBook() {
  try { book = await fetch('/visit/guestbook').then((r) => r.json()); } catch {}
}
async function loadMe() {
  try { me = await fetch(`/visit/me?from=${encodeURIComponent(FROM)}`).then((r) => r.json()); } catch { me = { ok: false }; }
}
function formHtml() {
  if (!me) return `<div class="gb-empty">${esc(t('확인하는 중…'))}</div>`;
  if (me.self) return `<div class="vl-warn">🏡 ${esc(t('내 농장이에요 — 방명록은 구경 온 이웃이 남겨요'))}</div>`;
  if (!me.ok) return `<div class="vl-warn gb-lock"><b>🔒 ${esc(t('방명록은 내 농장을 열어 둔 이웃만 남길 수 있어요'))}</b>
      <span>${esc(t('AI Farm 의 🏘️ 마을 → 🏡 내 농장에서 열어 두기를 켜면, 내 농장 이름으로 남겨요'))}</span>
      <button type="button" class="pbtn alt" data-gb-recheck>🔄 ${esc(t('다시 확인'))}</button></div>`;
  return `<form class="gb-form" autocomplete="off">
      <div class="gb-line"><span class="gb-me">🏡 ${esc(t('{name|으로} 남겨요', { name: me.name }))}</span><span class="gb-stamps">${(book.stamps || []).map((s) => `<button type="button" class="gb-stamp${s === stamp ? ' on' : ''}" data-stamp="${esc(s)}">${esc(s)}</button>`).join('')}</span></div>
      <div class="gb-line"><input name="gtext" maxlength="100" placeholder="${esc(t('한마디 남기기 (100자)'))}"><button class="pbtn" type="submit">${esc(t('남기기'))}</button></div>
    </form>`;
}
function renderGuestbook() {
  const el = $('guestbook');
  stamp ??= book.stamps?.[0] || '🌻';
  const farm = state?.visit?.name || t('이웃 농장');
  // keep-scroll-ok: 방명록은 열 때·글을 남길 때만 다시 그림
  el.innerHTML = `<div class="cm-card gb-card" role="dialog" aria-label="${esc(t('방명록'))}">
    <div class="sc-head"><b>📮 ${esc(t('{name}의 방명록', { name: farm }))}</b><button class="close" data-gb-close title="${esc(t('닫기'))}">✕</button></div>
    ${formHtml()}
    <div class="gb-list">${book.entries?.length ? book.entries.map((e) => `<div class="gb-entry"><span class="gb-st">${esc(e.stamp)}</span><div><b>${esc(e.name)}</b> <small>${esc(ago(e.at))}</small><p>${esc(e.text)}</p></div></div>`).join('')
      : `<div class="gb-empty">${esc(t('아직 남긴 글이 없어요. 첫 손님이 되어 주세요!'))}</div>`}</div>
  </div>`;
  el.hidden = false;
}
async function openGuestbook() {
  me = null;
  await loadBook();
  renderGuestbook();
  await loadMe();
  if ($('guestbook').hidden) return;
  renderGuestbook();
  $('guestbook').querySelector('input[name=gtext]')?.focus();
}
const closeGuestbook = () => { $('guestbook').hidden = true; };
$('vb-guest').addEventListener('click', openGuestbook);
$('guestbook').addEventListener('click', (e) => {
  if (e.target === e.currentTarget || e.target.closest('[data-gb-close]')) return closeGuestbook();
  const s = e.target.closest('[data-stamp]');
  if (s) { stamp = s.dataset.stamp; for (const b of $('guestbook').querySelectorAll('[data-stamp]')) b.classList.toggle('on', b === s); }
  if (e.target.closest('[data-gb-recheck]')) openGuestbook();
});
$('guestbook').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sending) return;
  const f = e.target.elements, text = f.gtext.value.trim();
  if (!text) return void (toast(t('한마디를 적어 주세요')), f.gtext.focus());
  sending = true;
  let r, status = 0;
  try { r = await fetch('/visit/guestbook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, stamp, from: FROM }) }).then((x) => ((status = x.status), x.json())); } catch { r = { ok: false, error: '농장에 닿지 않았어요' }; }
  sending = false;
  if (status === 403) { await loadMe(); renderGuestbook(); } // 그사이 내 농장을 닫았으면 안내로
  if (!r.ok) return toast(r.wait ? t('{s}초 뒤에 다시 남겨 주세요', { s: Math.ceil(r.wait / 1000) }) : t(r.error || '남기지 못했어요'));
  toast(`${stamp} ${t('방명록에 남겼어요!')}`);
  await loadBook();
  renderGuestbook();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('guestbook').hidden) closeGuestbook(); });
