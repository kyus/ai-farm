import { createDiary } from './diary.js';
import { Music } from './music.js';
import { Sfx } from './sfx.js';
const sfx = new Sfx();
import { Scene, decorThumb, buildingSrc, BRUSHES, DECOR_SIZES, SIZE_SCALES, SIZE_DEFAULT, footOf, PASS_UNDER } from './scene.js';

const $ = (id) => document.getElementById(id);
let state = null;
let selectedCrop = localStorage.getItem('selectedCrop') || 'carrot';
let hoverPlot = null;
let hoverPet = null;
let hoverBoard = false;
let hoverPos = [0, 0];

const fmt = (n) => {
  n = Math.floor(n);
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
  return n.toLocaleString();
};
const fmtTime = (s) => {
  s = Math.ceil(s);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${s}s`;
};
const clock = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour12: false });
const cropOf = (id) => state.crops.find((c) => c.id === id);

// 이모지 대신 상단 바와 같은 아이콘 이미지로 (코인·햇빛·물·비료)
const ICON_OF = { '🪙': 'coin', '☀': 'sun', '💧': 'water', '🧪': 'fert' };
// 글자 속 자원 이모지 → 아이콘 그림. 태그 안(title 같은 속성)은 건드리지 않음 (속성 안에 <img> 가 들어가면 HTML 이 깨짐)
const iconize = (html) => html.replace(/(<[^>]*>)|🪙|☀\uFE0F?|💧|🧪/gu, (m, tag) => tag || `<img class="ic" src="/assets/sprites/icon-${ICON_OF[m[0] === '☀' ? '☀' : m]}.svg" alt="">`);

function toast(text) {
  const el = $('toast');
  el.innerHTML = iconize(text);
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2200);
}

async function act(action) {
  return (await actResult(action)).ok;
}
// act 와 같지만 서버 응답 전체를 돌려줌 (얻은 애정·선물 등)
async function actResult(action) {
  const r = await fetch('/api/action', { method: 'POST', body: JSON.stringify(action) }).then((r) => r.json());
  if (!r.ok) toast(r.error);
  update(r.state);
  return r;
}

// ---------- 반려동물: 클릭하면 쓰다듬기(선물이 있으면 먼저 받기) + 작은 카드(하트·간식) ----------
// 집 uid → { name, pet(시트 이름), love, hearts, gift, treatIn }
function petInfo(uid) {
  const d = state?.decor.find((x) => x.uid === uid);
  const c = d && state.decorCatalog.find((x) => x.id === d.id);
  const p = state?.pets?.[uid];
  return c?.pet && p ? { uid, name: c.petName, pet: c.pet, ...p } : null;
}
const heartsHtml = (n) => `<span class="hearts">${'♥'.repeat(n)}<i>${'♥'.repeat(5 - n)}</i></span>`;
let petCardUid = null;
function renderPetCard(x, y) {
  const card = $('pet-card'), p = petCardUid != null && petInfo(petCardUid);
  if (!p) { card.hidden = true; petCardUid = null; return; }
  const next = p.hearts < 5 ? `다음 하트까지 ${20 - (p.love % 20)}` : '최고로 친해요!';
  const wait = p.treatIn > 0 ? ` (${Math.ceil(p.treatIn / 60_000)}분 뒤)` : '';
  card.innerHTML = iconize(`<img class="face" src="/assets/props/pet-${p.pet}-face.webp" alt="">
    <div class="info"><b>${p.name}</b>${heartsHtml(p.hearts)}<span class="muted">${next}</span></div>
    <button class="pbtn treat" ${p.treatIn > 0 || state.coins < state.petTreatCost ? 'disabled' : ''}>${p.pet.startsWith('cat') ? '🐟' : '🦴'} 간식 ${state.petTreatCost}🪙${wait}</button>
    <button class="close" title="닫기 (Esc)">×</button>`);
  card.querySelector('.close').onclick = (e) => { e.stopPropagation(); closePetCard(); };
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
}
// 카드 바깥을 누르거나 Esc 면 바로 닫힘 (다른 동물을 누르면 그 동물 카드가 새로 뜸)
addEventListener('pointerdown', (e) => { if (petCardUid != null && !$('pet-card').contains(e.target)) closePetCard(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && petCardUid != null) closePetCard(); });
// 카드 위에 마우스가 있으면 기다렸다가 닫음
function hidePetCardLater(ms) {
  clearTimeout(hidePetCardLater.t);
  hidePetCardLater.t = setTimeout(() => {
    const card = $('pet-card');
    if (card.matches(':hover')) return hidePetCardLater(1500);
    card.hidden = true;
    petCardUid = null;
  }, ms);
}
// ---------- 일꾼(Claude 세션)을 누르면: 지금 무슨 일을 하는지 오른쪽 서랍으로 ----------
// 서버가 그 세션의 대화 기록 끝부분을 요약해 줌 (제목·받은 요청·한 일). 열려 있는 동안 2초마다 새로 받음
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ago = (t) => {
  if (!t) return '';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 10 ? '방금' : s < 60 ? `${s}초 전` : s < 3600 ? `${Math.floor(s / 60)}분 전` : `${Math.floor(s / 3600)}시간 전`;
};
let session = null; // { id, project, data, timer }
async function openSession(id, project) {
  closePetCard();
  if (session?.id === id) return closeSession(); // 같은 일꾼을 다시 누르면 닫힘
  closeSession();
  session = { id, project, data: null, error: null };
  $('session-drawer').hidden = false;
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
    if (r.ok) { s.data = j; s.error = null; } else s.error = j.error || '기록을 읽지 못했어요';
  } catch { if (session === s) s.error = '농장 서버에 연결하지 못했어요'; }
  renderSession();
}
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
  const status = !d ? '' : working ? '<span class="st on">● 일하는 중</span>' : d.active ? '<span class="st">잠깐 쉬는 중</span>' : '<span class="st off">일을 마쳤어요</span>';
  const steps = (d?.steps || []).map((x) => `<li class="${x.kind}${x.running && working ? ' running' : ''}${x.failed ? ' failed' : ''}">
      <span class="ic">${x.icon}</span><span class="tx">${esc(x.text)}</span><time>${ago(x.at)}</time></li>`).join('');
  $('session-drawer').innerHTML = `
    <header>
      <div class="who"><b>🧑‍🌾 ${esc(d?.cwd || session.project || 'Claude')}</b>${status}</div>
      <button class="close" title="닫기 (Esc)" aria-label="닫기">×</button>
    </header>
    ${d?.title ? `<h3>${esc(d.title)}</h3>` : ''}
    <div class="meta">${d?.branch && d.branch !== 'HEAD' ? `🌿 ${esc(d.branch)}` : ''}${d?.promptAt ? ` · 시작 ${ago(d.promptAt)}` : ''}${d?.lastAt ? ` · 마지막 활동 ${ago(d.lastAt)}` : ''}</div>
    ${session.error ? `<div class="err">${esc(session.error)}</div>` : !d ? '<div class="muted">불러오는 중…</div>' : `
    <section class="ask"><div class="lbl">받은 요청</div><p>${d.prompt ? esc(d.prompt) : '<span class="muted">요청이 기록 앞쪽에 있어서 찾지 못했어요</span>'}</p></section>
    ${working && d.now ? `<div class="now"><span class="spin"></span>${d.now.icon} ${esc(d.now.text)}</div>` : working ? '<div class="now"><span class="spin"></span>💭 생각하는 중</div>' : ''}
    <div class="lbl">한 일${d.hidden ? ` <span class="muted">(앞의 ${d.hidden}개 생략)</span>` : ''}</div>
    <ol class="steps">${steps || '<li class="muted">아직 한 일이 없어요</li>'}</ol>`}
    <footer class="muted">내 컴퓨터의 Claude Code 기록을 읽어 보여 줘요 · 밖으로 보내지 않아요</footer>`;
  const nl = $('session-drawer').querySelector('.steps');
  if (nl) nl.scrollTop = stick ? nl.scrollHeight : keep;
}
$('session-drawer').addEventListener('click', (e) => { if (e.target.closest('.close')) closeSession(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && session) closeSession(); });
// 서랍 바깥(맵 빈 곳 등)을 누르면 닫힘. 일꾼을 누른 거면 openSession 이 알아서 바꿔 줌
addEventListener('pointerdown', (e) => {
  if (!session || $('session-drawer').contains(e.target)) return;
  if (e.target === scene?.cv && scene.workerAt(e)) return;
  closeSession();
}, true);

async function onPetClick(uid, x, y) {
  const p = petInfo(uid);
  if (!p) return;
  if (p.gift) {
    const r = await actResult({ type: 'collectGift', uid });
    if (r.ok) {
      scene.petReact(uid, 'gift');
      toast(`🎁 ${p.name}의 선물: ${r.gift.coins ? `+${r.gift.coins}🪙` : `+${r.gift.fert}🧪`}`);
    }
    return;
  }
  const r = await actResult({ type: 'petAnimal', uid });
  if (!r.ok) return;
  scene.petReact(uid, 'pat');
  petCardUid = uid;
  renderPetCard(x, y);
}

// ---------- 씬 ----------
const scene = new Scene($('farm'), {
  floatLayer: $('floats'),
  onPlotClick(i) {
    if (!state) return;
    const p = state.plots[i];
    if (!p) return toast('잠긴 밭이에요 — 상점에서 밭 확장!');
    if (!p.crop) return act({ type: 'plant', plot: i, crop: selectedCrop });
    if (p.progress >= cropOf(p.crop).grow) return act({ type: 'harvest', plot: i });
    act({ type: 'fertilize', plot: i });
  },
  onTileClick(t) {
    onDecorTile(t);
  },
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
  },
  onPetClick: (uid, x, y) => onPetClick(uid, x, y),
  onWorkerClick: (id, project) => openSession(id, project),
  onHarvestSound(crop, stored, flyTime) {
    sfx.harvest(crop);
    stored ? sfx.crate(flyTime) : sfx.coin(flyTime);
  },
  // Shift + 클릭/끌기로 훑은 칸: 고른 씨앗으로 다음 작물 예약
  async onReserve(plots) {
    const c = cropOf(selectedCrop);
    const r = await actResult({ type: 'reservePlots', plots, crop: selectedCrop });
    if (r.ok) toast(r.count ? `🔖 밭 ${r.count}칸: 다음엔 ${c.emoji} ${c.name}` : `이미 ${c.name}(으)로 예약돼 있어요`);
  },
  onPlotMenu: (n, x, y) => openPlotMenu(n, x, y),
  // 주문 게시판을 누르면 패널을 열고 창고·주문 칸으로
  onBoardClick() {
    setPanel(true);
    const el = $('barn-panel');
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  },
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
// 상점·일지 패널 접기 (기억)
const setPanel = (on) => { document.body.classList.toggle('panel-off', !on); localStorage.setItem('panel', on ? '1' : '0'); };
setPanel(localStorage.getItem('panel') !== '0');
// 🎵 배경음악: 직접 연주하는 컨트리풍 곡. 켜 둔 상태는 기억했다가, 브라우저 정책상 첫 클릭·키 입력 때 이어서 시작
const music = new Music();
music.isNight = () => scene.daylight().night > 0.6;
music.volume = Number(localStorage.getItem('bgmVol') ?? 0.5);
$('music-vol').value = music.volume;
function renderMusic() {
  $('music-btn').textContent = music.on ? '🎵' : '🔇';
  $('music').classList.toggle('on', music.on);
}
function setMusic(on) {
  on ? music.start() : music.stop();
  localStorage.setItem('bgm', on ? '1' : '0');
  renderMusic();
}
$('music-btn').addEventListener('click', () => setMusic(!music.on));
$('music-vol').addEventListener('input', (e) => { music.setVolume(Number(e.target.value)); localStorage.setItem('bgmVol', e.target.value); });
if (localStorage.getItem('bgm') === '1') {
  const resume = (e) => {
    if (e.target?.closest?.('#music')) return; // 음악 버튼을 누른 거면 그 버튼이 처리
    removeEventListener('pointerdown', resume, true); removeEventListener('keydown', resume, true);
    if (!music.on) setMusic(true);
  };
  addEventListener('pointerdown', resume, true); addEventListener('keydown', resume, true);
}
renderMusic();
// 🔔 효과음 (수확 소리): 기본 켜짐. 소리는 브라우저 정책상 한 번 클릭한 뒤부터 남
sfx.on = localStorage.getItem('sfx') !== '0';
function renderSfx() { $('sfx-btn').textContent = sfx.on ? '🔔' : '🔕'; }
$('sfx-btn').addEventListener('click', () => {
  sfx.on = !sfx.on;
  localStorage.setItem('sfx', sfx.on ? '1' : '0');
  if (sfx.on) sfx.harvest('strawberry'); // 켰다는 걸 들려줌
  renderSfx();
});
addEventListener('pointerdown', () => sfx.on && sfx.ensure(), { capture: true, once: true });
renderSfx();

// 🏆 그림일기·업적 창
const diary = createDiary({ $, getState: () => state, toast, cropOf, snapshot: () => scene.cv, iconize });
$('panel-toggle').addEventListener('click', () => setPanel(document.body.classList.contains('panel-off')));
$('zoom-in').addEventListener('click', () => scene.zoomAt(1.25));
$('zoom-out').addEventListener('click', () => scene.zoomAt(0.8));
$('zoom-reset').addEventListener('click', () => scene.resetCam());
fit();

document.querySelectorAll('[data-icon]').forEach((img) => (img.src = `/assets/sprites/icon-${img.dataset.icon}.svg`));

// ---------- 렌더링 ----------
function update(s) {
  // 아직 서버에 안 보낸 칠하기는 유지
  for (const [k, [, , kind]] of pendingPaint) kind ? (s.ground[k] = kind) : delete s.ground[k];
  for (const k of pendingChop.keys()) s.cleared[k] = 1;
  state = s;
  scene.setState(s);
  renderHud();
  renderSeeds();
  renderShop();
  renderBarn();
  renderDecor();
  renderEditButton();
  renderLog();
  renderTooltip();
  if (petCardUid != null) renderPetCard();
}

// 꾸미기 버튼: 놓을 것이 있으면 개수 배지, 새로 지을 수 있는 효과 건물이 있으면 '!' + 은은한 빛
function renderEditButton() {
  const btn = $('edit-toggle'), badge = btn.querySelector('.eb-badge');
  const toPlace = Object.entries(state.inventory).reduce((n, [, v]) => n + (v > 0 ? v : 0), 0);
  const canBuild = state.buildingCatalog.some((b) => !state.buildings[b.id] && !(state.inventory[b.id] > 0) && state.coins >= b.cost);
  const text = toPlace ? String(toPlace) : canBuild ? '!' : '';
  badge.hidden = !text || editing;
  badge.textContent = text;
  badge.title = toPlace ? `놓을 것 ${toPlace}개` : '지을 수 있는 효과 건물이 있어요';
  btn.classList.toggle('nudge', !!text && !editing);
  // 처음 한 번은 말풍선으로 알려 줌 (닫거나 꾸미기를 열면 다시 안 뜸)
  $('edit-callout').hidden = editing || localStorage.getItem('editSeen') === '1';
}
$('edit-callout').querySelector('.x').addEventListener('click', () => {
  localStorage.setItem('editSeen', '1');
  $('edit-callout').hidden = true;
});

function renderHud() {
  const s = state;
  $('coins').textContent = fmt(s.coins);
  $('sun').textContent = fmt(s.res.sun);
  $('water').textContent = fmt(s.res.water);
  $('fert').textContent = fmt(s.res.fert);
  $('level').textContent = `Lv.${s.level}`;
  if (s.nextLevel) {
    $('level-bar').style.width = `${Math.min(100, (s.lifetime.coins / s.nextLevel) * 100)}%`;
    $('level-text').textContent = `${fmt(s.lifetime.coins)}/${fmt(s.nextLevel)}`;
  } else {
    $('level-bar').style.width = '100%';
    $('level-text').textContent = 'MAX';
  }
  $('claude-status').className = `status ${s.boosted ? 'active' : 'idle'}`;
  $('claude-text').textContent = s.boosted ? `Claude 작업 중 · 성장 x${s.speed.toFixed(2)}` : `Claude 대기 · 성장 x${s.speed.toFixed(2)}`;
  const anyReady = s.plots.some((p) => p.crop && p.progress >= cropOf(p.crop).grow);
  $('harvest-all').disabled = !anyReady;
  const L = s.lifetime;
  $('stats').innerHTML = `
    <div>Claude 응답 <b>${fmt(L.messages)}</b></div>
    <div>누적 토큰 <b>${fmt(L.tokens)}</b></div>
    <div>수확 횟수 <b>${fmt(L.harvests)}</b></div>
    <div>누적 수익 <b>${fmt(L.coins)}</b></div>`;
}

let seedsKey = '';
function renderSeeds() {
  const s = state;
  const key = JSON.stringify([selectedCrop, s.level, s.crops.map((c) => s.res.water >= c.cost.water && s.res.sun >= c.cost.sun)]);
  if (key === seedsKey) return; // 매초 다시 그리지 않도록
  seedsKey = key;
  $('seeds').innerHTML = iconize(s.crops
    .map((c, i) => {
      const locked = c.level > s.level;
      const poor = s.res.water < c.cost.water || s.res.sun < c.cost.sun;
      return `<button class="slot ${c.id === selectedCrop ? 'selected' : ''} ${locked ? 'locked' : ''} ${poor ? 'poor' : ''}"
        data-crop="${c.id}" data-lock="Lv.${c.level}" title="${c.name} · ${fmtTime(c.grow)} · 판매 ${c.sell}코인">
        <span class="key">${i + 1}</span>
        <img src="/assets/sprites/crop-${c.id}-4.svg" alt="${c.name}" />
        <span>${locked ? '???' : c.name}</span>
        <span class="cost">${locked ? '&nbsp;' : `💧${c.cost.water} ☀️${c.cost.sun}`}</span>
      </button>`;
    })
    .join(''));
}

let shopKey = '';
function renderShop() {
  const s = state;
  const key = JSON.stringify([s.upgrades, Math.floor(s.coins), s.inventory.field]);
  if (key === shopKey) return;
  shopKey = key;
  $('shop').innerHTML = iconize(s.upgrades
    .map(
      (u) => `<div class="shop-item">
        <span class="e">${u.emoji}</span>
        <div class="info">${u.name} ${u.max > 1 ? `<span class="muted">Lv.${u.level}/${u.max}</span>` : ''}<small>${u.desc}</small></div>
        ${u.cost === null
          ? `<button class="pbtn" disabled ${u.more ? 'title="상점에서 새 밭 구획을 사서 놓으면 더 넓힐 수 있어요"' : ''}>${u.more ? '새 구획<small>필요</small>' : '완료'}</button>`
          : u.need
          ? `<button class="pbtn" disabled title="${u.need}">${fmt(u.cost)}🪙<small>${u.id === 'field' ? (state.inventory.field > 0 ? '놓기 대기' : '밭 16칸 필요') : state.inventory[u.id] > 0 ? '짓기 대기' : '🔨 먼저 짓기'}</small></button>`
          : `<button class="pbtn" data-upgrade="${u.id}" ${s.coins < u.cost ? `disabled title="코인 ${fmt(u.cost - Math.floor(s.coins))} 부족"` : ''}>${fmt(u.cost)}🪙${s.coins < u.cost ? `<small>${fmt(u.cost - Math.floor(s.coins))} 부족</small>` : ''}</button>`}
      </div>`
    )
    .join(''));
}

// 받침에 맞는 조사: jo('딸기', '은', '는') → '딸기는'
const jo = (w, withB, noB) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? withB : noB); };
// ---------- 밭 메뉴 (우클릭): 다음 작물 예약 · 갈아엎기 ----------
let plotMenu = null; // { n, x, y }
function openPlotMenu(n, x, y) {
  plotMenu = { n, x, y };
  renderPlotMenu();
}
function closePlotMenu() {
  plotMenu = null;
  $('plot-menu').hidden = true;
}
function renderPlotMenu() {
  const el = $('plot-menu');
  if (!plotMenu || !state) return closePlotMenu();
  const { n, x, y } = plotMenu, p = state.plots[n];
  if (!p) return closePlotMenu();
  const sel = cropOf(selectedCrop), cur = p.crop && cropOf(p.crop), next = p.last && cropOf(p.last);
  const afford = Object.entries(sel.cost).every(([k, v]) => state.res[k] >= v);
  const cost = `💧${sel.cost.water} ☀️${sel.cost.sun}`;
  const seeds = state.crops.filter((c) => c.level <= state.level)
    .map((c) => `<button class="seed${c.id === selectedCrop ? ' on' : ''}" data-seed="${c.id}" title="${c.name}">${c.emoji}</button>`).join('');
  let head, rows = '';
  if (!cur) {
    head = `빈 밭${next ? ` <span class="muted">· 다음 ${next.emoji} ${next.name}</span>` : ''}`;
    rows = `<button data-m="plant" ${afford ? '' : 'disabled'}>🌱 ${sel.emoji} ${sel.name} 심기 <span class="muted">${cost}</span></button>
      <button data-m="reserve" ${p.last === selectedCrop ? 'disabled' : ''}>🔖 앞으로 이 칸엔 ${sel.emoji} ${sel.name}</button>`;
  } else {
    const pct = Math.min(100, Math.floor((p.progress / cur.grow) * 100));
    const reserved = p.last && p.last !== p.crop;
    head = `${cur.emoji} ${cur.name} ${pct}%${reserved ? ` <span class="muted">· 다음 ${next.emoji} ${next.name}</span>` : ''}`;
    rows = `<button data-m="reserve" ${p.last === selectedCrop ? 'disabled' : ''}>🔖 거둔 뒤엔 ${sel.emoji} ${sel.name} 심기</button>
      ${reserved ? `<button data-m="unreserve">↩️ 예약 취소 <span class="muted">(다음에도 ${cur.emoji})</span></button>` : ''}
      <button data-m="replow" class="danger" ${afford ? '' : 'disabled title="자원이 모자라요"'}>⛏️ 지금 갈아엎고 ${sel.emoji} ${sel.name} 심기 <span class="muted">${cost} · ${jo(cur.name, '은', '는')} 버려져요</span></button>`;
  }
  el.innerHTML = iconize(`<div class="pm-head">${head}</div><div class="pm-seeds">${seeds}</div>${rows}
    <div class="pm-tip muted">Shift+클릭/끌기: 고른 씨앗으로 여러 칸 예약</div>`);
  el.hidden = false;
  el.style.left = `${Math.min(x + 8, innerWidth - el.offsetWidth - 8)}px`;
  el.style.top = `${Math.min(y + 8, innerHeight - el.offsetHeight - 8)}px`;
}
$('plot-menu').addEventListener('click', async (e) => {
  const seed = e.target.closest('[data-seed]');
  if (seed) { selectCrop(seed.dataset.seed); return renderPlotMenu(); }
  const b = e.target.closest('[data-m]');
  if (!b || b.disabled || !plotMenu) return;
  const n = plotMenu.n, p = state.plots[n], sel = cropOf(selectedCrop);
  closePlotMenu();
  if (b.dataset.m === 'plant') act({ type: 'plant', plot: n, crop: selectedCrop });
  else if (b.dataset.m === 'reserve') { if (await act({ type: 'reservePlots', plots: [n], crop: selectedCrop })) toast(`🔖 다음엔 ${sel.emoji} ${sel.name}`); }
  else if (b.dataset.m === 'unreserve') act({ type: 'reservePlots', plots: [n], crop: p.crop });
  else if (b.dataset.m === 'replow') act({ type: 'replow', plot: n, crop: selectedCrop });
});
addEventListener('pointerdown', (e) => { if (plotMenu && !$('plot-menu').contains(e.target)) closePlotMenu(); }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && plotMenu) closePlotMenu(); });

// ---------- 창고 · 주문 게시판 ----------
const stockTotal = () => Object.values(state.stock || {}).reduce((a, b) => a + b, 0);
const mins = (ms) => (ms >= 3600_000 ? `${Math.floor(ms / 3600_000)}시간 ${Math.floor((ms % 3600_000) / 60_000)}분` : `${Math.max(1, Math.ceil(ms / 60_000))}분`);
let barnKey = '';
function renderBarn() {
  const s = state;
  const key = JSON.stringify([s.hasBoard, s.stock, s.stockCap, s.orders.map((o) => [o.id, o.ready, Math.ceil(o.expiresIn / 60_000)]), s.orderSlots, Math.ceil((s.nextOrderIn || 0) / 60)]);
  if (key === barnKey) return;
  barnKey = key;
  if (!s.stockCap) {
    $('stock').innerHTML = '<p class="muted barn-empty">🔨 꾸미기에서 <b>창고</b>를 지으면 수확물을 쌓아 둘 수 있어요. <b>주문 게시판</b>까지 놓으면 마을 사람들의 의뢰에 납품해 웃돈을 받아요.</p>';
    $('orders').innerHTML = '';
    return;
  }
  const total = stockTotal(), pct = Math.min(100, (total / s.stockCap) * 100);
  const items = s.crops.filter((c) => s.stock[c.id]);
  const value = items.reduce((a, c) => a + c.sell * s.stock[c.id], 0);
  $('stock').innerHTML = iconize(`<div class="stock-head"><span>창고 <b>${fmt(total)}</b> / ${fmt(s.stockCap)}</span>
      <div class="stock-bar${pct >= 100 ? ' full' : ''}"><i style="width:${pct}%"></i></div>
      <button class="pbtn alt sell-all" ${total ? '' : 'disabled'} title="창고의 작물을 전부 팔아요">모두 팔기<small>+${fmt(value)}🪙</small></button></div>
    ${pct >= 100 ? '<p class="muted stock-note">창고가 가득 찼어요 — 새로 거둔 작물은 바로 팔려요</p>' : ''}
    <div class="stock-items">${items.length ? items.map((c) => `<button class="stock-chip" data-sell="${c.id}" title="${c.name} ${s.stock[c.id]}개 — 클릭: 전부 팔기 +${fmt(c.sell * s.stock[c.id])}🪙">
      <span>${c.emoji}</span><b>${fmt(s.stock[c.id])}</b></button>`).join('') : '<span class="muted">비어 있어요 — 수확하면 여기에 쌓여요</span>'}</div>`);
  if (!s.hasBoard && !s.orders.length) {
    $('orders').innerHTML = '<h3>📋 주문</h3><p class="muted barn-empty">🔨 꾸미기 › ✨ 효과에서 <b>주문 게시판</b>을 원하는 곳에 놓으면 마을 사람들의 의뢰가 붙기 시작해요.</p>';
    return;
  }
  const orders = s.orders.map((o) => `<div class="order${o.ready ? ' ready' : ''}">
      <div class="o-head"><b>${o.from}</b><span class="muted">⏳ ${mins(o.expiresIn)}</span><button class="o-x" data-decline="${o.id}" title="주문 거절 (다음 주문이 조금 빨리 와요)">×</button></div>
      <div class="o-items">${Object.entries(o.items).map(([id, n]) => {
        const c = s.crops.find((x) => x.id === id), have = s.stock[id] || 0;
        return `<span class="o-item${have >= n ? ' ok' : ''}" title="${c.name}: 창고 ${have} / 필요 ${n}">${c.emoji} ${Math.min(have, n)}/${n}</span>`;
      }).join('')}</div>
      <div class="o-foot"><span class="o-reward">보상 ${fmt(o.coins)}🪙${o.fert ? ` +${o.fert}🧪` : ''}</span>
        <button class="pbtn" data-deliver="${o.id}" ${o.ready ? '' : 'disabled title="창고에 작물이 모자라요"'}>납품</button></div>
    </div>`);
  for (let k = s.orders.length; k < s.orderSlots; k++)
    orders.push(`<div class="order wait muted">📋 빈자리 — 다음 주문까지 ${s.nextOrderIn != null ? mins(s.nextOrderIn * 1000) : '…'}</div>`);
  const more = s.hasBoard && s.orderSlots < 4 ? `<p class="muted stock-note">🏛️ 마을회관${s.orderSlots === 1 ? '을 지으면' : ' 업그레이드로'} 주문 자리가 늘고 보상이 커져요</p>` : '';
  $('orders').innerHTML = iconize(`<h3>📋 주문 ${s.orders.length}/${s.orderSlots || '-'}</h3>${orders.join('')}${more}`);
}
$('barn-panel').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-sell],[data-deliver],[data-decline],.sell-all');
  if (!b || b.disabled) return;
  if (b.dataset.deliver) {
    const o = state.orders.find((x) => x.id === +b.dataset.deliver);
    const r = await actResult({ type: 'deliverOrder', id: +b.dataset.deliver });
    if (r.ok) toast(`📋 ${o.from}에게 납품! +${r.coins}🪙${r.fert ? ` +${r.fert}🧪` : ''}`);
  } else if (b.dataset.decline) await act({ type: 'declineOrder', id: +b.dataset.decline });
  else {
    const r = await actResult({ type: 'sellStock', crop: b.dataset.sell });
    if (r.ok) toast(`📦 판매 +${fmt(r.coins)}🪙`);
  }
});

// ---------- 꾸미기 ----------
let editing = false;
// 꾸미기 도움말: 지금 들고 있는 것에 따라 쓸 수 있는 키만 보여 줌
const K = (k) => `<kbd>${k}</kbd>`;
function editHelp() {
  const g = scene.ghost;
  const tree = !!(g && DECOR_SIZES[g.id]);
  const decor = !!(g && g.id && !g.brush);
  const canFlip = !!(g && !g.brush && g.field === undefined && !g.newField);
  // 버튼: 지금 못 쓰는 것은 흐리게
  $('decor-flip').disabled = !canFlip;
  $('decor-size').disabled = !tree;
  $('decor-store').disabled = !(decor && g.uid);
  if (!g) return `아래 장식을 맵으로 끌어다 놓기 · 맵의 장식·건물·밭을 끌어서 옮기기 · 빈 땅 끌기: 화면 이동 · ${K('Esc')} 꾸미기 끝내기`;
  if (g.brush === 'axe') return `🪓 누른 채 끌면 주황색 칸의 나무를 벱니다 · ${K('Esc')} 내려놓기`;
  if (g.brush) return `누른 채 끌어서 칠하기 · ${K('Esc')} 붓 내려놓기`;
  const parts = ['초록 칸에 놓기'];
  if (canFlip) parts.push(`${K('R')} 좌우 뒤집기`);
  if (tree) parts.push(`${K('S')} 크게 · ${K('Shift')}+${K('S')} 작게`);
  if (decor && g.uid) parts.push(`${K('Del')} 보관`);
  parts.push(`${K('Esc')}·우클릭 취소`);
  return parts.join(' · ');
}
// 꾸미는 동안 화면 위 가운데에 계속 떠 있는 안내. 내용이 바뀌면 잠깐 반짝여 눈에 띄게
function renderEditHelp() {
  const el = $('edit-help');
  el.hidden = !editing;
  $('hint').hidden = editing;
  if (!editing) return;
  const html = editHelp();
  if (el.innerHTML === html) return;
  el.innerHTML = html;
  el.classList.remove('pulse');
  void el.offsetWidth; // 애니메이션 다시 시작
  el.classList.add('pulse');
}
// 들고 있는 장식·건물 좌우 뒤집기 (R 키 또는 ↔ 버튼)
// 들고 있는 나무 크기 바꾸기: S 키·크기 버튼 = 한 단계 크게, Shift+S = 한 단계 작게 (끝에서 반대쪽으로 돌아감)
function sizeHeld(dir = 1) {
  const g = scene.ghost, v = g && DECOR_SIZES[g.id];
  if (!v) return toast('나무를 들고 있을 때 크기를 바꿀 수 있어요');
  const cur = Number.isInteger(g.size) ? g.size : SIZE_DEFAULT;
  g.size = (cur + dir + v.length) % v.length;
  toast(`크기 ×${SIZE_SCALES[g.size]} (${g.size + 1}/${v.length})`);
}
function flipHeld() {
  const g = scene.ghost;
  if (!g || g.brush || g.field !== undefined || g.newField) return toast('장식이나 건물을 들고 있을 때 뒤집을 수 있어요');
  g.flip = !g.flip;
}
function setEditing(on) {
  editing = on;
  if (on) localStorage.setItem('editSeen', '1');
  scene.setEdit(on);
  $('edit-toggle').classList.toggle('on', on);
  $('edit-toggle').querySelector('.eb-main').innerHTML = on ? '🔨 꾸미는 중' : '🔨 꾸미기 <kbd>E</kbd>';
  if (state) renderEditButton();
  $('decorbar').hidden = !on;
  $('seedbar').hidden = on;
  renderEditHelp();
  hoverPlot = null;
  renderTooltip();
  renderDecor(true);
}
const decorName = (id) => state.decorCatalog.find((d) => d.id === id)?.name ?? id;
const BUILDING_NAME = { house: '농가', barn: '창고', hall: '마을회관', stall: '판매대' };
const BUILDING_OBJ = { house: '농가를', barn: '창고를', hall: '마을회관을', stall: '판매대를' };
// 새로 지을 건물을 들 때: 커서가 건물 발자국 가운데쯤 오게
const newBuildingGhost = (id) => ({ building: id, isNew: true, di: -1, dj: -1, flip: false });
let decorKey = '';
// 꾸미기 줄의 탭: 길·도구(붓) + 서버의 장식 분류(state.decorCats). 마지막 탭·'보유한 것만'을 기억
const TOOLS_TAB = { id: 'tools', name: '🧰 길·도구', desc: '누른 채 끌어서 길·바닥을 칠하거나 숲을 벱니다' };
const decorTabs = () => [TOOLS_TAB, ...(state?.decorCats ?? [])];
let decorTab = localStorage.getItem('decorTab') || 'fx';
let decorOwned = localStorage.getItem('decorOwned') === '1';
function renderDecor(force) {
  if (!editing || !state) return;
  const g = scene.ghost;
  if (!decorTabs().some((t) => t.id === decorTab)) decorTab = 'fx'; // 예전에 기억한 탭이 없어졌으면
  const key = JSON.stringify([decorTab, decorOwned, state.inventory, Math.floor(state.coins), g?.id, g?.uid, g?.brush, g?.building, g?.field, g?.newField, Object.keys(state.buildings)]);
  if (key === decorKey && !force) return;
  decorKey = key;
  const brushes = BRUSHES.map((b) => `<div class="dcell"><div class="slot brush ${g?.brush === b.id ? 'selected' : ''}" data-brush="${b.id}" title="${b.id === 'axe' ? '나무 베기 — 누른 채 끌면 3×3 칸씩 숲을 벱니다' : `${b.name} 붓 — 누른 채 끌어서 칠하기`}">
      ${b.tile ? `<img src="/assets/tiles/${b.tile}.svg" alt="${b.name}" />` : '<span class="axe">🪓</span>'}<span>${b.name}</span></div>
      <span class="buy-none">${b.id === 'axe' ? '끌어서 베기' : '끌어서 칠하기'}</span></div>`).join('');
  // 효과 있는 것(건물·닭장·벌통·태양광·밭) / 그냥 꾸미기 로 나눠서 보여 줌
  const perkLine = (text) => (text ? `<span class="perk">${text}</span>` : '');
  const buildings = state.buildingCatalog.map((b) => {
    const built = !!state.buildings[b.id], n = state.inventory[b.id] || 0;
    const sel = g?.building === b.id && g.isNew;
    const tip = built ? '지었어요 — 맵에서 클릭해서 옮기세요. 상점에서 Lv 를 올릴 수 있어요' : n ? '클릭해서 지을 곳에 놓기' : '아래 버튼으로 사면 지을 수 있어요';
    const buy = built ? `<span class="buy-none">완공 Lv.${state.upgrades.find((u) => u.id === b.id)?.level ?? 1}</span>`
      : n ? '<span class="buy-none">짓기 대기</span>'
      : `<button class="pbtn buy" data-buybuilding="${b.id}" ${state.coins < b.cost ? 'disabled' : ''} title="${b.name} 사기">${b.cost}🪙 사기</button>`;
    return `<div class="dcell"><div class="slot effect ${sel ? 'selected' : ''} ${n ? '' : 'none'}" data-building="${b.id}" title="${b.name} (${b.perk}) · ${tip}">
        <span class="count">${n ? '×1' : ''}</span>
        <img src="${buildingSrc(b.id, state.upgrades.find((u) => u.id === b.id)?.level)}" alt="${b.name}" />
        <span>${b.name}</span>${perkLine(b.short)}</div>${buy}</div>`;
  });
  const decorCell = (d) => {
    const n = state.inventory[d.id] || 0, t = decorThumb(d.id);
    const sel = g?.id === d.id && !g.uid;
    const tip = n ? `${n}개 보유 — 클릭해서 놓기` : d.cost == null ? (d.id === 'solar' ? '상점에서 태양광 패널 레벨을 올리면 생겨요' : '맵에 있는 것을 클릭해서 옮기세요') : '아래 버튼으로 사면 놓을 수 있어요';
    // 사기 버튼은 칸 밖(아래)에 따로 — 칸을 누르다 잘못 사지 않게
    const buy = d.cost == null
      ? `<span class="buy-none">${d.id === 'solar' ? '상점 Lv' : '1개뿐'}</span>`
      : `<button class="pbtn buy" data-buy="${d.id}" ${state.coins < d.cost ? 'disabled' : ''} title="${d.name} 사기">${d.cost}🪙 사기</button>`;
    const perk = d.id === 'solar' ? '☀️ 상점 Lv' : d.short;
    return `<div class="dcell"><div class="slot ${perk ? 'effect' : ''} ${sel ? 'selected' : ''} ${n ? '' : 'none'}" data-decor="${d.id}" title="${d.name}${d.perk ? ` (${d.perk})` : ''}${d.desc ? ` — ${d.desc}` : ''} · ${tip}">
        <span class="count">${n ? `×${n}` : ''}</span>${d.pet ? `<img class="pet-badge" src="/assets/props/pet-${d.pet}-face.webp" alt="" />` : ''}
        <img src="${t.src}" style="filter:${t.filter}" alt="${d.name}" />
        <span>${d.name}</span>${perkLine(perk)}</div>${buy}</div>`;
  };
  const nf = state.inventory.field || 0;
  const field = `<div class="dcell"><div class="slot ${g?.newField ? 'selected' : ''} ${nf ? '' : 'none'}" data-field="1" title="밭 구획 · ${nf ? '클릭해서 놓기' : '상점에서 새 밭 구획을 사면 생겨요. 놓인 밭은 맵에서 클릭해서 옮기세요'}">
      <span class="count">${nf ? `×${nf}` : ''}</span><img src="/assets/tiles/soil.svg" alt="밭" /><span>밭 구획</span>${perkLine('🌾 4×4')}</div><span class="buy-none">상점</span></div>`;
  // 탭별 칸: [보유 개수, html]. 'fx' 탭엔 밭 구획·효과 건물이 앞에 옴
  const has = (id) => state.inventory[id] || 0;
  const cells = (cat) => [
    ...(cat === 'fx' ? [[nf, field], ...state.buildingCatalog.map((b, k) => [has(b.id), buildings[k]])] : []),
    ...state.decorCatalog.filter((d) => d.cat === cat).map((d) => [has(d.id), decorCell(d)]),
  ];
  const counts = Object.fromEntries(decorTabs().map((t) => [t.id, t.id === 'tools' ? 0 : cells(t.id).reduce((a, [n]) => a + n, 0)]));
  $('decor-tabs').innerHTML = decorTabs().map((t) => `<button class="dtab ${t.id === 'fx' ? 'fx' : ''} ${t.id === decorTab ? 'on' : ''}" data-tab="${t.id}" title="${t.desc}">${t.name}${counts[t.id] ? `<b class="n">${counts[t.id]}</b>` : ''}</button>`).join('');
  $('decor-owned').classList.toggle('on', decorOwned);
  $('decor-owned').hidden = decorTab === 'tools';
  let body;
  if (decorTab === 'tools') body = brushes;
  else {
    const list = cells(decorTab).filter(([n]) => !decorOwned || n > 0).map(([, h]) => h);
    body = list.join('') || `<div class="decor-empty">이 분류엔 보유한 것이 없어요 — '보유한 것만'을 끄면 살 수 있는 것이 보여요</div>`;
  }
  const slots = $('decor-slots');
  const keep = slots.dataset.tab === decorTab ? slots.scrollLeft : 0;
  slots.innerHTML = iconize(body);
  slots.dataset.tab = decorTab;
  slots.scrollLeft = keep;
  markSlotScroll();
  $('decor-store').disabled = !g?.uid;
}
function setGhost(g) {
  scene.ghost = g;
  scene.cv.style.cursor = '';
  renderDecor(true);
  renderEditHelp();
}
async function onDecorTile(t) {
  const g = scene.ghost;
  if (g?.brush) return; // 칠하기는 누르는 순간 처리됨
  if (!g) {
    const pk = scene.pickAt(t.x, t.y, t.i, t.j);
    if (pk?.kind === 'decor') return setGhost({ ...pk.d });
    const b = pk?.kind === 'building' ? pk.name : null;
    const fk = pk?.kind === 'field' ? pk.k : -1;
    if (fk >= 0) {
      const f = state.fields[fk];
      toast('밭 옮기는 중 — 놓을 곳을 클릭 (작물도 같이 옮겨져요, Esc: 취소)');
      return setGhost({ field: fk, di: f.i - t.i, dj: f.j - t.j });
    }
    if (b) {
      const o = state.buildings[b];
      toast(`${BUILDING_NAME[b]} 옮기는 중 — 놓을 곳을 클릭 (Esc: 취소)`);
      return setGhost({ building: b, di: o.i - t.i, dj: o.j - t.j, flip: !!o.flip });
    }
    return;
  }
  if (g.field !== undefined || g.newField) {
    const i = g.newField ? t.i - 1 : t.i + g.di, j = g.newField ? t.j - 1 : t.j + g.dj;
    if (!scene.canPlaceField(i, j, g.newField ? -1 : g.field)) return toast('여기엔 놓을 수 없어요 — 울타리까지 들어갈 빈 땅이 필요해요');
    const ok = await act(g.newField ? { type: 'placeField', i, j } : { type: 'moveField', index: g.field, i, j });
    if (ok && g.newField) toast('새 밭 구획! 상점의 밭 확장으로 칸을 넓혀요 — 문 앞까지 길도 칠해 주세요');
    setGhost(null);
    return ok;
  }
  if (g.building) {
    const i = t.i + g.di, j = t.j + g.dj;
    if (!scene.canPlaceBuilding(g.building, i, j, g.flip)) return toast('여기엔 놓을 수 없어요 — 밭·연못·다른 건물·장식과 겹쳐요');
    const ok = await act({ type: g.isNew ? 'placeBuilding' : 'moveBuilding', id: g.building, i, j, flip: g.flip });
    if (ok) toast(g.isNew ? `${BUILDING_NAME[g.building]} 완공! 상점에서 Lv 를 올릴 수 있어요 — 문 앞까지 길도 칠해 주세요` : `${BUILDING_OBJ[g.building]} 옮겼어요 — 문 앞까지 길을 칠해 주세요`);
    setGhost(null);
    return ok;
  }
  if (!scene.canPlace(t.i, t.j, g.uid || 0, footOf(g.id), g.id, g.flip)) return toast(PASS_UNDER.has(g.id) ? '여기엔 놓을 수 없어요 — 문 앞이면 R 로 방향을 돌려 보세요' : '여기엔 놓을 수 없어요');
  if (g.uid) {
    const ok = await act({ type: 'moveDecor', uid: g.uid, i: t.i, j: t.j, flip: g.flip, size: g.size });
    setGhost(null);
    return ok;
  }
  const ok = await act({ type: 'placeDecor', id: g.id, i: t.i, j: t.j, flip: g.flip, size: g.size });
  // 남은 게 있으면 계속 들고 있어서 연달아 놓을 수 있게 (끌어다 놓기로 놓았으면 내려놓음)
  setGhost(!slotDrag?.carry && (state.inventory[g.id] || 0) > 0 ? g : null);
  return ok;
}
// 장식 줄의 칸을 눌러 맵으로 끌어다 놓기 (그냥 클릭하면 예전처럼 들기)
let slotDrag = null;
$('decor-slots').addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.target.closest('[data-buy], [data-buybuilding]')) return;
  const slot = e.target.closest('[data-decor], [data-field], [data-building]');
  if (!slot) return;
  const bid = slot.dataset.building;
  const ghost = slot.dataset.field !== undefined
    ? state.inventory.field > 0 && { newField: true }
    : bid ? state.inventory[bid] > 0 && !state.buildings[bid] && newBuildingGhost(bid)
    : state.inventory[slot.dataset.decor] > 0 && { id: slot.dataset.decor, flip: false };
  if (!ghost) return;
  e.preventDefault(); // 그림이 브라우저 기본 드래그로 끌려가지 않게
  slotDrag = { x: e.clientX, y: e.clientY, ghost, carry: false };
});
window.addEventListener('pointermove', (e) => {
  if (!slotDrag) return;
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
  if (g?.building || g?.field !== undefined) return toast('건물·밭은 보관할 수 없어요');
  if (!g?.uid) return;
  await act({ type: 'storeDecor', uid: g.uid });
  setGhost(null);
}
// 길 칠하기: 화면엔 바로 반영하고, 손을 떼면 서버로 한 번에 보냄
const pendingPaint = new Map();
const pendingChop = new Map();
function onPaint(t) {
  const brush = scene.ghost?.brush;
  if (brush === 'axe') {
    const tiles = scene.choppable(t.i, t.j);
    for (const [i, j] of tiles) {
      state.cleared[`${i},${j}`] = 1;
      pendingChop.set(`${i},${j}`, [i, j]);
      scene.chopFx(i, j);
    }
    if (tiles.length) scene.groundChanged(); // 숲 그늘도 걷어냄
    return;
  }
  if (!brush || !state || !scene.canPaint(t.i, t.j)) return;
  const kind = brush === 'erase' ? null : brush, key = `${t.i},${t.j}`;
  if ((state.ground[key] ?? null) === kind) return;
  if (kind) state.ground[key] = kind;
  else delete state.ground[key];
  pendingPaint.set(key, [t.i, t.j, kind]);
  scene.groundChanged();
}
async function flushPaint() {
  if (pendingChop.size) {
    const tiles = [...pendingChop.values()];
    await act({ type: 'clearTrees', tiles });
    for (const [i, j] of tiles) pendingChop.delete(`${i},${j}`);
  }
  if (!pendingPaint.size) return;
  const tiles = [...pendingPaint.values()];
  await act({ type: 'paintGround', tiles });
  for (const [i, j, kind] of tiles) {
    const k = `${i},${j}`;
    if (pendingPaint.get(k)?.[2] === kind) pendingPaint.delete(k);
  }
}
$('edit-toggle').addEventListener('click', () => setEditing(!editing));
$('decor-done').addEventListener('click', () => setEditing(false));
$('decor-store').addEventListener('click', storeHeld);
$('decor-flip').addEventListener('click', flipHeld);
$('decor-size').addEventListener('click', () => sizeHeld(1));
$('decor-owned').addEventListener('click', () => {
  decorOwned = !decorOwned;
  localStorage.setItem('decorOwned', decorOwned ? '1' : '0');
  renderDecor(true);
});
$('decor-tabs').addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab]');
  if (!t) return;
  decorTab = t.dataset.tab;
  localStorage.setItem('decorTab', decorTab);
  renderDecor(true);
});
// 카드 줄은 한 줄 가로 스크롤: 더 있는 쪽 끝을 흐리게, 휠을 가로로
function markSlotScroll() {
  const el = $('decor-slots');
  el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  el.classList.toggle('more-l', el.scrollLeft > 2);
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
  const buy = e.target.closest('[data-buy]');
  if (buy) {
    await act({ type: 'buyDecor', id: buy.dataset.buy });
    return renderDecor(true);
  }
  const bb = e.target.closest('[data-buybuilding]');
  if (bb) {
    if (await act({ type: 'buyBuilding', id: bb.dataset.buybuilding })) {
      toast(`${BUILDING_NAME[bb.dataset.buybuilding]}: 칸을 눌러 들고 맵에 지을 곳을 클릭하세요`);
      setGhost(newBuildingGhost(bb.dataset.buybuilding));
    }
    return renderDecor(true);
  }
  const bs = e.target.closest('[data-building]');
  if (bs) {
    const id = bs.dataset.building;
    if (state.buildings[id]) return toast(`${BUILDING_NAME[id]}: 맵에서 클릭해서 옮기세요. 상점에서 Lv 를 올릴 수 있어요`);
    if (!(state.inventory[id] > 0)) return toast(`${BUILDING_NAME[id]}: 칸 아래 '사기' 버튼으로 먼저 사세요`);
    return setGhost(scene.ghost?.building === id && scene.ghost.isNew ? null : newBuildingGhost(id));
  }
  if (e.target.closest('[data-field]')) {
    if (!(state.inventory.field > 0)) return toast("밭 구획: 상점에서 '새 밭 구획'을 사면 생겨요. 놓인 밭은 맵에서 클릭해서 옮기세요");
    return setGhost(scene.ghost?.newField ? null : { newField: true });
  }
  const br = e.target.closest('[data-brush]');
  if (br) return setGhost(scene.ghost?.brush === br.dataset.brush ? null : { brush: br.dataset.brush });
  const slot = e.target.closest('[data-decor]');
  if (!slot) return;
  const id = slot.dataset.decor;
  if (!(state.inventory[id] > 0)) {
    const d = state.decorCatalog.find((x) => x.id === id);
    return toast(d.cost == null
      ? (id === 'solar' ? '태양광 패널: 상점에서 레벨을 올리면 하나씩 생겨요. 놓인 패널은 맵에서 클릭해서 옮기세요' : `${d.name}: 맵에서 클릭해서 옮기세요`)
      : `${d.name}: 칸 아래 '사기' 버튼으로 먼저 사세요`);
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
  const key = state.log[0]?.at + ':' + state.log.length;
  if (key === logKey) return;
  logKey = key;
  $('log').innerHTML = iconize(state.log.map((l) => `<li><span class="t">${clock(l.at)}</span>${l.text}</li>`).join(''));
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
      ? `<b>📋 주문 게시판</b> — 주문 ${state.orders.length}/${state.orderSlots}${ready ? ` · <b>납품 가능 ${ready}</b>` : ''}<br><span class="muted">창고 ${fmt(stockTotal())}/${fmt(state.stockCap)} · 클릭: 주문 보기</span>`
      : `<b>📋 주문 게시판</b><br><span class="muted">창고를 지어야 의뢰를 받을 수 있어요 (납품할 작물을 쌓아 둘 곳)</span>`;
  } else if (pet) html = `<b>${pet.name}</b> ${heartsHtml(pet.hearts)}<br><span class="muted">${pet.gift ? `클릭: 🎁 선물 받기 (${pet.gift.coins ? `${pet.gift.coins}🪙` : `${pet.gift.fert}🧪`})` : '클릭: 쓰다듬기'}</span>`;
  else if (!p) html = '🔒 잠긴 밭<br><span class="muted">상점 › 밭 확장</span>';
  else if (!p.crop) {
    const c = cropOf(selectedCrop);
    html = `빈 밭<br><span class="muted">클릭: ${c.name} 심기 (💧${c.cost.water} ☀️${c.cost.sun})</span>`;
  } else {
    const c = cropOf(p.crop);
    if (p.progress >= c.grow) html = `${c.name} — 수확 가능!<br><span class="muted">클릭: +${c.sell}🪙</span>`;
    else {
      const pct = Math.floor((p.progress / c.grow) * 100);
      html = `${c.name} ${pct}%<br>남은 시간 ${fmtTime((c.grow - p.progress) / state.speed)}<br><span class="muted">클릭: 비료 🧪${c.fert} (+${Math.round((state.fertPower || 0.5) * 100)}%)</span>`;
    }
    const nx = p.last && p.last !== p.crop && cropOf(p.last);
    html += `${nx ? `<br>🔖 다음: ${nx.emoji} ${nx.name}` : ''}<br><span class="muted">우클릭: 예약·갈아엎기</span>`;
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
  li.innerHTML = iconize(`<span class="t">${clock(u.at)}</span>+☀️${g.sun.toFixed(1)} +💧${g.water.toFixed(1)}${g.fert >= 0.05 ? ` +🧪${g.fert.toFixed(1)}` : ''} <span class="muted">· ${u.project}</span>`);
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
  li.innerHTML = iconize(`<span class="t">${clock(w.at)}</span>${r.icon} ${r.text} ${r.gain} <span class="muted">· ${w.project}</span>`);
  feed.prepend(li);
  while (feed.children.length > 50) feed.lastChild.remove();
  scene.work(w);
  if (w.kind === 'push') toast(`${r.icon} ${w.project} ${r.text} ${r.gain}`);
}

function connect() {
  const es = new EventSource('/events');
  es.addEventListener('state', (e) => update(JSON.parse(e.data)));
  es.addEventListener('usage', (e) => onUsage(JSON.parse(e.data)));
  es.addEventListener('work', (e) => onWork(JSON.parse(e.data)));
  es.addEventListener('achievement', (e) => diary.onAchievement(JSON.parse(e.data)));
  es.onerror = () => ($('claude-text').textContent = '서버 연결 끊김…');
}

// ---------- 입력 ----------
function selectCrop(id) {
  const c = cropOf(id);
  if (!c || c.level > state.level) return;
  selectedCrop = id;
  scene.seed = id;
  localStorage.setItem('selectedCrop', id);
  renderSeeds();
}
$('seeds').addEventListener('click', (e) => {
  const b = e.target.closest('[data-crop]');
  if (b) selectCrop(b.dataset.crop);
});
window.addEventListener('keydown', (e) => {
  // 글자 입력 중이거나 Ctrl·Cmd 조합이면 단축키로 쓰지 않음
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  // E: 꾸미기 열기/닫기 (한글 입력 상태면 ㄷ), D: 그림일기 열기/닫기 (ㅇ)
  if (!e.repeat && (e.key === 'e' || e.key === 'E' || e.key === 'ㄷ')) {
    if (diary.open) diary.hide();
    if (editing && scene.ghost) setGhost(null);
    return setEditing(!editing);
  }
  if (!e.repeat && (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ')) return setMusic(!music.on);
  if (!e.repeat && (e.key === 'd' || e.key === 'D' || e.key === 'ㅇ')) {
    if (editing) setEditing(false);
    return diary.open ? diary.hide() : diary.show();
  }
  if (editing) {
    if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') flipHeld();
    if (e.key === 's' || e.key === 'S' || e.key === 'ㄴ') sizeHeld(e.shiftKey ? -1 : 1);
    else if (e.key === 'Escape') scene.ghost ? setGhost(null) : setEditing(false);
    else if (e.key === 'Delete' || e.key === 'Backspace') storeHeld();
    return;
  }
  const n = Number(e.key);
  if (state && n >= 1 && n <= state.crops.length) selectCrop(state.crops[n - 1].id);
});
$('shop').addEventListener('click', (e) => {
  const b = e.target.closest('[data-upgrade]');
  if (b) act({ type: 'upgrade', id: b.dataset.upgrade });
});
$('harvest-all').addEventListener('click', () => act({ type: 'harvestAll' }));

setInterval(() => {
  $('clock').textContent = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}, 1000);

connect();
