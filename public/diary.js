// 🏆 창: 그림일기(오늘·지난 날) + 업적
// 그림일기는 초등학생 일기장처럼: 날짜·날씨 칸, 그림 칸(오늘은 지금 농장 그림), 줄 공책에 쓴 일기, 잘한 날엔 '참 잘했어요' 도장
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => Math.floor(n).toLocaleString();
// 받침 있으면 a, 없으면 b (이/가, 을/를, 랑/이랑)
const jo = (w, a, b) => {
  const c = String(w).at(-1).charCodeAt(0);
  return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b);
};
const hm = (t) => {
  const d = new Date(t), h = d.getHours(), m = d.getMinutes();
  const part = h < 5 ? '새벽' : h < 12 ? '아침' : h < 18 ? '낮' : '밤';
  const h12 = h % 12 || 12;
  return `${part} ${h12}시${m ? ` ${m}분` : ''}`;
};
const dur = (sec) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}시간${m ? ` ${m}분` : ''}` : `${Math.max(1, m)}분`;
};
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

export function createDiary({ $, getState, toast, cropOf, snapshot, iconize = (h) => h }) {
  let data = null, page = 0, tab = 'diary', open = false;

  async function load() {
    try { data = await fetch('/api/diary').then((r) => r.json()); } catch { data = null; }
  }
  // 하루 → 일기 제목과 문장들
  function write(d, isToday) {
    const s = getState(), lines = [];
    const crops = Object.entries(d.crops || {}).sort((a, b) => b[1] - a[1]);
    const projects = Object.entries(d.projects || {}).sort((a, b) => b[1] - a[1]);
    const achs = (d.ach || []).map((id) => data.achievements.find((a) => a.id === id)).filter(Boolean);
    const worked = d.messages > 0;
    if (worked && d.first) {
      const end = isToday && Date.now() - d.last < 5 * 60_000 ? '지금까지' : `${hm(d.last)}까지`;
      lines.push(`오늘은 ${hm(d.first)}부터 ${end} Claude랑 일했다.`);
    }
    if (projects.length) {
      const names = projects.slice(0, 3).map(([p]) => p).join(', ');
      const where = projects.length > 3 ? `${names} 등 ${projects.length}곳의 프로젝트` : `${names} 프로젝트`;
      lines.push(`${where}에서 대화를 ${num(d.messages)}번 나눴다.`);
    } else if (worked) lines.push(`Claude랑 대화를 ${num(d.messages)}번 나눴다.`);
    if (d.commits || d.pushes) {
      const parts = [d.commits && `커밋을 ${d.commits}번`, d.pushes && `푸시를 ${d.pushes}번`].filter(Boolean);
      lines.push(`${parts.join(', ')} 했다. 하늘에 불꽃이 펑펑 터졌다!`);
    }
    if (d.testsPassed || d.testsFailed) {
      if (d.testsFailed && d.testsPassed) lines.push(`테스트는 ${d.testsPassed}번 통과하고 ${d.testsFailed}번 실패했다. 실패도 거름이 된다.`);
      else if (d.testsPassed) lines.push(`테스트가 ${d.testsPassed}번 모두 초록불이었다. 뿌듯했다.`);
      else lines.push(`테스트가 ${d.testsFailed}번 실패해서 비가 내렸다. 그래도 밭에 물은 줬다.`);
    }
    if (d.workSec >= 60) lines.push(`일꾼들이 ${dur(d.workSec)} 동안 밭에서 땀 흘렸다.`);
    if (crops.length) {
      const top = crops.slice(0, 2).map(([id, n]) => { const c = cropOf(id); return c ? `${c.name} ${n}개` : ''; }).filter(Boolean);
      const what = `${top.join(', ')}${crops.length > 2 ? ' 등' : ''}`;
      lines.push(`${jo(what, '을', '를')} 거둬서 모두 ${num(d.harvests)}번 수확했다.`);
    }
    if (d.coins >= 1) lines.push(`농장이 ${num(d.coins)} 코인어치 자랐다.`);
    if (d.orders) lines.push(`마을 사람들에게 주문을 ${d.orders}번 납품했다. 고맙다는 말을 들었다.`);
    if (d.pats) lines.push(`반려동물을 ${d.pats}번 쓰다듬어 줬다. 꼬리를 흔들었다.`);
    for (const a of achs) lines.push(`「${a.name}」 업적을 땄다! ${a.icon}`);
    if (!lines.length) lines.push(isToday ? '아직 조용한 하루다. 작물들이 쉬엄쉬엄 자라고 있다.' : '조용한 하루였다. 작물들이 쉬엄쉬엄 자랐다.');
    else if (isToday && data.streak >= 2) lines.push(`벌써 ${data.streak}일째 꼬박꼬박 일하고 있다. 내일도 힘내야지.`);
    else lines.push(isToday ? '내일도 재미있게 농사지어야지.' : '참 알찬 하루였다.');
    // 제목: 그날 가장 눈에 띄는 일
    const title = achs.length ? `${achs[0].name} 업적을 딴 날`
      : d.pushes ? '코드를 세상에 내보낸 날'
      : d.commits ? `커밋을 ${d.commits}번 한 날`
      : crops.length && d.harvests >= 20 ? `${cropOf(crops[0][0])?.name || '작물'} 풍년`
      : worked ? 'Claude랑 일한 날'
      : '느긋한 농장';
    const good = d.commits >= 3 || d.harvests >= 100 || achs.length > 0 || d.testsPassed >= 10;
    return { title, lines, good, weather: isToday ? s?.weather : null };
  }

  function dayLabel(day) {
    const d = new Date(`${day}T12:00:00`);
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
  }
  // 지난 날엔 저장된 그림이 없으니 그날의 것들로 크레파스 그림을 그려 줌
  function stampPicture(d) {
    const crops = Object.entries(d.crops || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => cropOf(id)?.emoji).filter(Boolean);
    const things = [...crops, d.commits ? '🎉' : '', d.pushes ? '🚀' : '', d.pats ? '🐶' : '', d.messages ? '🧑‍🌾' : '', d.testsFailed ? '🌧️' : '☀️'].filter(Boolean);
    return `<div class="stamp-pic">${(things.length ? things : ['🌱', '☀️']).map((e, k) => `<span style="--k:${k}">${e}</span>`).join('')}</div>`;
  }

  function renderDiary() {
    const days = [data.today, ...data.days], d = days[page], isToday = page === 0;
    const w = write(d, isToday);
    const weather = w.weather === 'rain' ? '🌧️ 비' : w.weather ? '☀️ 맑음' : '';
    return `
      <div class="diary-nav">
        <button class="pbtn alt" data-day="+1" ${page >= days.length - 1 ? 'disabled' : ''} title="전날">◀</button>
        <span>${isToday ? '오늘' : `${page}일 전`}</span>
        <button class="pbtn alt" data-day="-1" ${page === 0 ? 'disabled' : ''} title="다음 날">▶</button>
      </div>
      <article class="diary-page">
        <div class="d-head"><span class="d-date">${dayLabel(d.day)}</span>${weather ? `<span class="d-weather">날씨: ${weather}</span>` : ''}</div>
        <div class="d-pic">${isToday ? '<canvas class="farm-pic"></canvas>' : stampPicture(d)}${w.good ? '<div class="good-stamp">참 잘<br>했어요</div>' : ''}</div>
        <div class="d-title">제목: ${esc(w.title)}</div>
        <div class="d-body">${w.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
      </article>`;
  }

  function renderAch() {
    const list = data.achievements, done = list.filter((a) => a.at).length;
    const fmtVal = (a) => (a.unit === 'h' ? `${Math.floor(a.value / 3600)}/${a.goal / 3600}시간` : a.unit === 'once' ? (a.at ? '달성' : '아직') : `${num(a.value)}/${num(a.goal)}`);
    const cards = [...list].sort((a, b) => (!!b.at - !!a.at) || (b.value / b.goal - a.value / a.goal)).map((a) => `
      <div class="ach ${a.at ? 'done' : ''}" title="${esc(a.desc)}">
        <div class="a-ic">${a.at ? a.icon : '🔒'}</div>
        <div class="a-tx"><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>
          ${a.at ? `<span class="a-when">${new Date(a.at).toLocaleDateString('ko-KR')} 달성</span>` : `<div class="a-bar"><i style="width:${Math.round((a.value / a.goal) * 100)}%"></i></div><span class="a-prog">${fmtVal(a)}</span>`}
        </div>
        <div class="a-rw">${esc(a.reward)}</div>
      </div>`).join('');
    return `<div class="ach-head">🏆 ${done} / ${list.length} 달성${data.streak ? ` · 📅 ${data.streak}일 연속 출근` : ''}</div><div class="ach-grid">${cards}</div>`;
  }

  // 오늘 그림: 지금 농장 화면을 크레파스 느낌으로 옮겨 그림
  function paintFarm() {
    const c = $('diary').querySelector('.farm-pic');
    if (!c) return;
    const src = snapshot(), W = 560, H = 300;
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fffdf3'; g.fillRect(0, 0, W, H);
    if (src?.width) {
      const r = Math.max(W / src.width, H / src.height) * 1.15; // 살짝 가운데로 당겨서
      const sw = W / r, sh = H / r;
      g.filter = 'saturate(1.35) contrast(1.08) brightness(1.04)';
      g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H);
      g.filter = 'none';
      // 크레파스 결: 사선 줄무늬 + 종이 가장자리 번짐
      g.globalAlpha = 0.07; g.strokeStyle = '#fff'; g.lineWidth = 2;
      for (let x = -H; x < W; x += 6) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); }
      g.globalAlpha = 1;
      const v = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
      v.addColorStop(0, 'rgba(255,253,243,0)'); v.addColorStop(1, 'rgba(255,253,243,.85)');
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
  }

  function render() {
    if (!open) return;
    const box = $('diary');
    const done = data ? data.achievements.filter((a) => a.at).length : 0;
    box.innerHTML = `
      <div class="diary-card">
        <header>
          <div class="tabs">
            <button class="${tab === 'diary' ? 'on' : ''}" data-tab="diary">📔 그림일기</button>
            <button class="${tab === 'ach' ? 'on' : ''}" data-tab="ach">🏆 업적 <b>${data ? `${done}/${data.achievements.length}` : ''}</b></button>
          </div>
          <button class="close" title="닫기 (Esc)" aria-label="닫기">×</button>
        </header>
        <div class="diary-body">${!data ? '<p class="muted">불러오는 중…</p>' : tab === 'diary' ? renderDiary() : iconize(renderAch())}</div>
      </div>`;
    if (data && tab === 'diary' && page === 0) paintFarm();
  }

  async function show(which = 'diary') {
    open = true; tab = which; page = 0;
    $('diary').hidden = false;
    $('diary-btn').classList.remove('new');
    render();
    await load();
    render();
  }
  function hide() {
    open = false;
    $('diary').hidden = true;
  }
  $('diary').addEventListener('click', (e) => {
    const t = e.target;
    if (t === $('diary') || t.closest('.close')) return hide();
    const tb = t.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; return render(); }
    const dd = t.closest('[data-day]');
    if (dd && !dd.disabled) { page += Number(dd.dataset.day); render(); }
  });
  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') hide();
    else if (tab === 'diary' && data && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const n = page + (e.key === 'ArrowLeft' ? 1 : -1);
      if (n >= 0 && n <= data.days.length) { page = n; render(); }
    }
  });
  $('diary-btn').addEventListener('click', () => (open ? hide() : show()));

  // 업적 달성 알림 (서버 'achievement' 이벤트)
  function onAchievement(a) {
    toast(`🏆 업적 달성! 「${a.name}」 ${a.reward}`);
    $('diary-btn').classList.add('new');
    if (open) load().then(render);
  }
  return { show, hide, onAchievement, get open() { return open; } };
}
