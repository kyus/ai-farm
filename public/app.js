import { Scene, W, H } from './scene.js';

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
}

// ---------- 씬 ----------
const scene = new Scene($('farm'), {
  floatLayer: $('floats'),
  groundCanvas: $('ground'),
  onPlotClick(i) {
    if (!state) return;
    const p = state.plots[i];
    if (!p) return toast('잠긴 밭이에요 — 상점에서 밭 확장!');
    if (!p.crop) return act({ type: 'plant', plot: i, crop: selectedCrop });
    if (p.progress >= cropOf(p.crop).grow) return act({ type: 'harvest', plot: i });
    act({ type: 'fertilize', plot: i });
  },
  onHover(i, x, y) {
    hoverPlot = i;
    hoverPos = [x, y];
    renderTooltip();
  },
});
scene.start();

function fit() {
  const vp = $('viewport');
  const availW = vp.parentElement.clientWidth - 24;
  const availH = window.innerHeight - 280;
  const scale = Math.max(1, Math.floor(Math.min(availW / W, availH / H) * 2) / 2);
  const cv = $('farm');
  for (const c of [cv, $('ground')]) {
    c.style.width = `${W * scale}px`;
    c.style.height = `${H * scale}px`;
  }
  scene.setScale(scale);
}
window.addEventListener('resize', fit);
fit();

document.querySelectorAll('[data-icon]').forEach((img) => (img.src = `/assets/sprites/icon-${img.dataset.icon}.svg`));

// ---------- 렌더링 ----------
function update(s) {
  state = s;
  scene.setState(s);
  renderHud();
  renderSeeds();
  renderShop();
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
  const key = JSON.stringify([s.upgrades, Math.floor(s.coins)]);
  if (key === shopKey) return;
  shopKey = key;
  $('shop').innerHTML = iconize(s.upgrades
    .map(
      (u) => `<div class="shop-item">
        <span class="e">${u.emoji}</span>
        <div class="info">${u.name} ${u.max > 1 ? `<span class="muted">Lv.${u.level}/${u.max}</span>` : ''}<small>${u.desc}</small></div>
        ${u.cost === null
          ? '<button class="pbtn" disabled>완료</button>'
          : `<button class="pbtn" data-upgrade="${u.id}" ${s.coins < u.cost ? `disabled title="코인 ${fmt(u.cost - Math.floor(s.coins))} 부족"` : ''}>${fmt(u.cost)}🪙${s.coins < u.cost ? `<small>${fmt(u.cost - Math.floor(s.coins))} 부족</small>` : ''}</button>`}
      </div>`
    )
    .join(''));
}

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
  scene.usage(g);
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
