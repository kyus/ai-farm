import { Scene, decorThumb, BRUSHES, DECOR_SIZES, SIZE_SCALES, SIZE_DEFAULT } from './scene.js';

const $ = (id) => document.getElementById(id);
let state = null;
let selectedCrop = localStorage.getItem('selectedCrop') || 'carrot';
let hoverPlot = null;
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
const iconize = (html) => html.replace(/🪙|☀\uFE0F?|💧|🧪/gu, (m) => `<img class="ic" src="/assets/sprites/icon-${ICON_OF[m[0] === '☀' ? '☀' : m]}.svg" alt="">`);

function toast(text) {
  const el = $('toast');
  el.innerHTML = iconize(text);
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2200);
}

async function act(action) {
  const r = await fetch('/api/action', { method: 'POST', body: JSON.stringify(action) }).then((r) => r.json());
  if (!r.ok) toast(r.error);
  update(r.state);
  return r.ok;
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
});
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
  renderDecor();
  renderLog();
  renderTooltip();
}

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
          ? `<button class="pbtn" disabled title="${u.need}">${fmt(u.cost)}🪙<small>${u.id === 'field' && state.inventory.field > 0 ? '놓기 대기' : '밭 16칸 필요'}</small></button>`
          : `<button class="pbtn" data-upgrade="${u.id}" ${s.coins < u.cost ? `disabled title="코인 ${fmt(u.cost - Math.floor(s.coins))} 부족"` : ''}>${fmt(u.cost)}🪙${s.coins < u.cost ? `<small>${fmt(u.cost - Math.floor(s.coins))} 부족</small>` : ''}</button>`}
      </div>`
    )
    .join(''));
}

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
  scene.setEdit(on);
  $('edit-toggle').classList.toggle('on', on);
  $('edit-toggle').textContent = on ? '🔨 꾸미는 중' : '🔨 꾸미기';
  $('decorbar').hidden = !on;
  $('seedbar').hidden = on;
  renderEditHelp();
  hoverPlot = null;
  renderTooltip();
  renderDecor(true);
}
const decorName = (id) => state.decorCatalog.find((d) => d.id === id)?.name ?? id;
const BUILDING_NAME = { house: '농가', barn: '창고', hall: '시계탑 집', stall: '판매대' };
const BUILDING_OBJ = { house: '농가를', barn: '창고를', hall: '시계탑 집을', stall: '판매대를' };
let decorKey = '';
function renderDecor(force) {
  if (!editing || !state) return;
  const g = scene.ghost;
  const key = JSON.stringify([state.inventory, Math.floor(state.coins), g?.id, g?.uid, g?.brush, g?.building, g?.field, g?.newField]);
  if (key === decorKey && !force) return;
  decorKey = key;
  const brushes = BRUSHES.map((b) => `<div class="dcell"><div class="slot brush ${g?.brush === b.id ? 'selected' : ''}" data-brush="${b.id}" title="${b.id === 'axe' ? '나무 베기 — 누른 채 끌면 3×3 칸씩 숲을 벱니다' : `${b.name} 붓 — 누른 채 끌어서 칠하기`}">
      ${b.tile ? `<img src="/assets/tiles/${b.tile}.svg" alt="${b.name}" />` : '<span class="axe">🪓</span>'}<span>${b.name}</span></div></div>`).join('');
  const items = state.decorCatalog.map((d) => {
    const n = state.inventory[d.id] || 0, t = decorThumb(d.id);
    const sel = g?.id === d.id && !g.uid;
    const tip = n ? `${n}개 보유 — 클릭해서 놓기` : d.cost == null ? (d.id === 'solar' ? '상점에서 태양광 패널 레벨을 올리면 생겨요' : '맵에 있는 것을 클릭해서 옮기세요') : '아래 버튼으로 사면 놓을 수 있어요';
    // 사기 버튼은 칸 밖(아래)에 따로 — 칸을 누르다 잘못 사지 않게
    const buy = d.cost == null
      ? `<span class="buy-none">${d.id === 'solar' ? '상점 Lv' : '1개뿐'}</span>`
      : `<button class="pbtn buy" data-buy="${d.id}" ${state.coins < d.cost ? 'disabled' : ''} title="${d.name} 사기">${d.cost}🪙 사기</button>`;
    return `<div class="dcell"><div class="slot ${sel ? 'selected' : ''} ${n ? '' : 'none'}" data-decor="${d.id}" title="${d.name}${d.perk ? ` (${d.perk})` : ''} · ${tip}">
        <span class="count">${n ? `×${n}` : ''}</span>
        <img src="${t.src}" style="filter:${t.filter}" alt="${d.name}" />
        <span>${d.name}</span></div>${buy}</div>`;
  }).join('');
  const nf = state.inventory.field || 0;
  const field = `<div class="dcell"><div class="slot ${g?.newField ? 'selected' : ''} ${nf ? '' : 'none'}" data-field="1" title="밭 구획 · ${nf ? '클릭해서 놓기' : '상점에서 새 밭 구획을 사면 생겨요. 놓인 밭은 맵에서 클릭해서 옮기세요'}">
      <span class="count">${nf ? `×${nf}` : ''}</span><img src="/assets/tiles/soil.svg" alt="밭" /><span>밭 구획</span></div><span class="buy-none">상점</span></div>`;
  $('decor-slots').innerHTML = iconize(brushes + '<div class="dsep"></div>' + field + items);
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
    const ok = await act({ type: 'moveBuilding', id: g.building, i, j, flip: g.flip });
    if (ok) toast(`${BUILDING_OBJ[g.building]} 옮겼어요 — 문 앞까지 길을 칠해 주세요`);
    setGhost(null);
    return ok;
  }
  if (!scene.canPlace(t.i, t.j, g.uid || 0)) return toast('여기엔 놓을 수 없어요');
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
  if (e.button !== 0 || e.target.closest('[data-buy]')) return;
  const slot = e.target.closest('[data-decor], [data-field]');
  if (!slot) return;
  const ghost = slot.dataset.field !== undefined
    ? state.inventory.field > 0 && { newField: true }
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
    setGhost(g && g.id === slotDrag.ghost.id && !g.uid ? g : slotDrag.ghost);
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
$('decor-slots').addEventListener('click', async (e) => {
  if (suppressSlotClick) return;
  const buy = e.target.closest('[data-buy]');
  if (buy) {
    await act({ type: 'buyDecor', id: buy.dataset.buy });
    return renderDecor(true);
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
  if (hoverPlot === null || !state) { tip.style.display = 'none'; return; }
  const p = state.plots[hoverPlot];
  let html;
  if (!p) html = '🔒 잠긴 밭<br><span class="muted">상점 › 밭 확장</span>';
  else if (!p.crop) {
    const c = cropOf(selectedCrop);
    html = `빈 밭<br><span class="muted">클릭: ${c.name} 심기 (💧${c.cost.water} ☀️${c.cost.sun})</span>`;
  } else {
    const c = cropOf(p.crop);
    if (p.progress >= c.grow) html = `${c.name} — 수확 가능!<br><span class="muted">클릭: +${c.sell}🪙</span>`;
    else {
      const pct = Math.floor((p.progress / c.grow) * 100);
      html = `${c.name} ${pct}%<br>남은 시간 ${fmtTime((c.grow - p.progress) / state.speed)}<br><span class="muted">클릭: 비료 🧪${c.fert} (+50%)</span>`;
    }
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

function connect() {
  const es = new EventSource('/events');
  es.addEventListener('state', (e) => update(JSON.parse(e.data)));
  es.addEventListener('usage', (e) => onUsage(JSON.parse(e.data)));
  es.onerror = () => ($('claude-text').textContent = '서버 연결 끊김…');
}

// ---------- 입력 ----------
function selectCrop(id) {
  const c = cropOf(id);
  if (!c || c.level > state.level) return;
  selectedCrop = id;
  localStorage.setItem('selectedCrop', id);
  renderSeeds();
}
$('seeds').addEventListener('click', (e) => {
  const b = e.target.closest('[data-crop]');
  if (b) selectCrop(b.dataset.crop);
});
window.addEventListener('keydown', (e) => {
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
