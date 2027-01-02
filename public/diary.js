// 🏆 창: 그림일기(오늘·지난 날) + 업적
// 그림일기는 초등학생 일기장처럼: 날짜·날씨 칸, 그림 칸(오늘은 지금 농장 그림), 줄 공책에 쓴 일기, 잘한 날엔 '참 잘했어요' 도장
import { t, tr, getLang } from './i18n.js';
import { skillWith } from './expedition.js';
import { petClip } from './scene.js';
import { drawPearl } from './fox-pearl.js';
import { drawSneeze } from './snow-sneeze.js';
import { drawBreath, breathPose, breathMouth, BREATH_PIVOT, BREATH_TAIL } from './frost-breath.js';
import { starBookBody, starBookTab } from './starbook.js';
import { relicBookAll, relicBookTab } from './relicbook.js';
import { currentSeason } from './season.js';
import { FISH_RARITY, FISH_WHEN } from './fish.js';
import { kindOf } from './fish-fight.js';
import { setHtmlKeepScroll } from './keep-scroll.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => Math.floor(n).toLocaleString();
const ko = () => getLang() === 'ko';
// 시각: 한국어는 '아침 9시 30분' 처럼, 영어는 '9:30 AM'
const hm = (at) => {
  const d = new Date(at), h = d.getHours(), m = d.getMinutes();
  if (!ko()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const part = h < 5 ? '새벽' : h < 12 ? '아침' : h < 18 ? '낮' : '밤';
  const h12 = h % 12 || 12;
  return `${part} ${h12}시${m ? ` ${m}분` : ''}`;
};
const dur = (sec) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? (m ? t('{h}시간 {m}분', { h, m }) : t('{h}시간', { h })) : t('{m}분', { m: Math.max(1, m) });
};
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

// 농장 화면(src 캔버스)을 크레파스 느낌의 560×300 그림으로 옮김. 그림일기 오늘 그림과 저장하는 그림이 같이 씀
// 계절 한정 펫: 도감 카드에 '언제 데려오나' (이미 데려옴 · 곧 와요)
const SEASON_HOW = { spring: '🌸 봄에만 떠돌이 상인이 데려와요', summer: '☀️ 여름에만 떠돌이 상인이 데려와요', autumn: '🍁 가을에만 떠돌이 상인이 데려와요', winter: '❄️ 겨울에만 떠돌이 상인이 데려와요' };
const SEASON_TAG = { spring: '🌸 봄 한정', summer: '☀️ 여름 한정', autumn: '🍁 가을 한정', winter: '❄️ 겨울 한정' }; // 카드 오른쪽 위 띠 (데려온 뒤에도 보임)
const SOON_HOW = { spring: '🌸 봄에 떠돌이 상인이 곧 데려와요', summer: '☀️ 여름에 떠돌이 상인이 곧 데려와요', autumn: '🍁 가을에 떠돌이 상인이 곧 데려와요', winter: '❄️ 겨울에 떠돌이 상인이 곧 데려와요' };
export function paintCrayon(src, c) {
  const W = 560, H = 300;
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fffdf3'; g.fillRect(0, 0, W, H);
  if (!src?.width) return false;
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
  return true;
}

// hideNames: '이름 숨기기'(화면 공유 모드)면 프로젝트 이름을 빼고 개수만
// onClaim(id): 업적 창에서 '보상 받기'를 누르면 (보상 고르기 창을 띄움)
export function createDiary({ $, getState, toast, cropOf, snapshot, iconize = (h) => h, fmtCost = (n) => String(n), hideNames = () => false, onClaim = () => {} }) {
  let data = null, page = 0, tab = 'diary', open = false, starSeason = null;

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
      lines.push(isToday && Date.now() - d.last < 5 * 60_000 ? t('오늘은 {from}부터 지금까지 Claude랑 일했다.', { from: hm(d.first) }) : t('오늘은 {from}부터 {to}까지 Claude랑 일했다.', { from: hm(d.first), to: hm(d.last) }));
    }
    if (projects.length && hideNames()) {
      lines.push(t('{n}곳의 프로젝트에서 대화를 {m}번 나눴다.', { n: projects.length, m: num(d.messages) }));
    } else if (projects.length) {
      const names = projects.slice(0, 3).map(([p]) => p).join(', ');
      lines.push(projects.length > 3 ? t('{names} 등 {n}곳의 프로젝트에서 대화를 {m}번 나눴다.', { names, n: projects.length, m: num(d.messages) }) : t('{names} 프로젝트에서 대화를 {m}번 나눴다.', { names, m: num(d.messages) }));
    } else if (worked) lines.push(t('Claude랑 대화를 {m}번 나눴다.', { m: num(d.messages) }));
    if (d.codexMessages) lines.push(d.codexMessages >= d.messages ? t('오늘은 Codex 가 {m}번 대답하며 일했다.', { m: num(d.codexMessages) })
      : t('그중 {m}번은 Codex 가 대답했다. 둘이 사이좋게 일했다.', { m: num(d.codexMessages) }));
    if (d.commits || d.pushes) {
      const parts = [d.commits && t('커밋을 {n}번', { n: d.commits }), d.pushes && t('푸시를 {n}번', { n: d.pushes })].filter(Boolean);
      lines.push(t('{what} 했다. 하늘에 불꽃이 펑펑 터졌다!', { what: parts.join(', ') }));
    }
    if (d.testsPassed || d.testsFailed) {
      if (d.testsFailed && d.testsPassed) lines.push(t('테스트는 {p}번 통과하고 {f}번 실패했다. 실패도 거름이 된다.', { p: d.testsPassed, f: d.testsFailed }));
      else if (d.testsPassed) lines.push(t('테스트가 {n}번 모두 초록불이었다. 뿌듯했다.', { n: d.testsPassed }));
      else lines.push(t('테스트가 {n}번 실패해서 비가 내렸다. 그래도 밭에 물은 줬다.', { n: d.testsFailed }));
    }
    if (d.browserChecks) lines.push(t('브라우저로 화면을 {n}번 들여다보며 꼼꼼히 확인했다.', { n: d.browserChecks }));
    if (d.workSec >= 60) lines.push(t('일꾼들이 {d} 동안 밭에서 땀 흘렸다.', { d: dur(d.workSec) }));
    if (crops.length) {
      const top = crops.slice(0, 2).map(([id, n]) => { const c = cropOf(id); return c ? t('{name} {n}개', { name: c.name, n }) : ''; }).filter(Boolean);
      const what = crops.length > 2 ? t('{list} 등', { list: top.join(', ') }) : top.join(', ');
      lines.push(t('{what|을} 거둬서 모두 {n}번 수확했다.', { what, n: num(d.harvests) }));
    }
    if (d.coins >= 1) lines.push(t('농장이 {n} 코인어치 자랐다.', { n: num(d.coins) }));
    if (d.orders) lines.push(t('마을 사람들에게 주문을 {n}번 납품했다. 고맙다는 말을 들었다.', { n: d.orders }));
    if (d.pats) lines.push(t('반려동물을 {n}번 쓰다듬어 줬다. 꼬리를 흔들었다.', { n: d.pats }));
    for (const a of achs) lines.push(t('「{name}」 업적을 땄다! {icon}', { name: a.name, icon: a.icon }));
    if (!lines.length) lines.push(t(isToday ? '아직 조용한 하루다. 작물들이 쉬엄쉬엄 자라고 있다.' : '조용한 하루였다. 작물들이 쉬엄쉬엄 자랐다.'));
    else if (isToday && data.streak >= 2) lines.push(t('벌써 {n}일째 꼬박꼬박 일하고 있다. 내일도 힘내야지.', { n: data.streak }));
    else lines.push(t(isToday ? '내일도 재미있게 농사지어야지.' : '참 알찬 하루였다.'));
    // 제목: 그날 가장 눈에 띄는 일
    const title = achs.length ? t('{name} 업적을 딴 날', { name: achs[0].name })
      : d.pushes ? t('코드를 세상에 내보낸 날')
      : d.commits ? t('커밋을 {n}번 한 날', { n: d.commits })
      : crops.length && d.harvests >= 20 ? t('{name} 풍년', { name: cropOf(crops[0][0])?.name || t('작물') })
      : worked ? t('Claude랑 일한 날')
      : t('느긋한 농장');
    const good = d.commits >= 3 || d.harvests >= 100 || achs.length > 0 || d.testsPassed >= 10;
    return { title, lines, good, weather: isToday ? s?.weather : null };
  }

  function dayLabel(day) {
    const d = new Date(`${day}T12:00:00`);
    if (!ko()) return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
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
    const weather = w.weather === 'rain' ? t('🌧️ 비') : w.weather ? t('☀️ 맑음') : '';
    return `
      <div class="diary-nav">
        <button class="pbtn alt" data-day="+1" ${page >= days.length - 1 ? 'disabled' : ''} title="${t('전날')}">◀</button>
        <span>${isToday ? t('오늘') : t('{n}일 전', { n: page })}</span>
        <button class="pbtn alt" data-day="-1" ${page === 0 ? 'disabled' : ''} title="${t('다음 날')}">▶</button>
      </div>
      <article class="diary-page">
        <div class="d-head"><span class="d-date">${dayLabel(d.day)}</span>${weather ? `<span class="d-weather">${t('날씨')}: ${weather}</span>` : ''}</div>
        <div class="d-pic">${isToday ? '<canvas class="farm-pic"></canvas>' : data.pics?.includes(d.day) ? `<img class="farm-pic" src="/api/diary/pic?day=${encodeURIComponent(d.day)}" alt="">` : stampPicture(d)}${w.good ? `<div class="good-stamp">${t('참 잘<br>했어요')}</div>` : ''}</div>
        <div class="d-title">${t('제목')}: ${esc(w.title)}</div>
        <div class="d-body">${w.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
      </article>`;
  }

  function renderAch() {
    const list = data.achievements, done = list.filter((a) => a.at).length;
    const fmtVal = (a) => (a.unit === 'h' ? t('{n}/{all}시간', { n: Math.floor(a.value / 3600), all: a.goal / 3600 }) : a.unit === 'once' ? t(a.at ? '달성' : '아직') : `${num(a.value)}/${num(a.goal)}`);
    const rank = (a) => (a.pending ? 0 : a.at ? 2 : 1); // 받을 보상 → 아직 못 딴 것 → 다 받은 것
    const cards = [...list].sort((a, b) => rank(a) - rank(b) || (a.at && b.at ? new Date(b.at) - new Date(a.at) : b.value / b.goal - a.value / a.goal)).map((a) => `
      <div class="ach ${a.at ? 'done' : ''}" title="${esc(tr(a.desc))}">
        <div class="a-ic">${a.at ? a.icon : '🔒'}</div>
        <div class="a-tx"><b>${esc(tr(a.name))}</b><span>${esc(tr(a.desc))}</span>
          ${a.at ? `<span class="a-when">${t('{date} 달성', { date: new Date(a.at).toLocaleDateString(ko() ? 'ko-KR' : 'en-US') })}</span>` : `<div class="a-bar"><i style="width:${Math.round((a.value / a.goal) * 100)}%"></i></div><span class="a-prog">${fmtVal(a)}</span>`}
        </div>
        ${a.pending ? `<button class="a-claim" data-claim="${esc(a.id)}">🎁 ${t('보상 받기')}</button>` : `<div class="a-rw">${esc(a.reward)}</div>`}
      </div>`).join('');
    return `<div class="ach-head">🏆 ${t('{done} / {all} 달성', { done, all: list.length })}${data.streak ? ` · 📅 ${t('{n}일 연속 출근', { n: data.streak })}` : ''}</div><div class="ach-grid">${cards}</div>`;
  }

  // 눈사람 도감: 겨울에 빈 눈밭을 더블클릭해 만든 눈사람 종류 (무작위). 못 만든 종류는 실루엣과 ???
  function renderSnow() {
    const list = data.snowmen, got = list.filter((k) => k.at).length;
    const cards = list.map((k) => `
      <div class="snow-card ${k.at ? 'got' : ''}">
        <img src="/assets/props/${k.art}.webp" alt="">
        <b>${k.at ? esc(tr(k.name)) : '???'}</b>
        <span>${k.at ? t('{date} 처음 만듦', { date: new Date(k.at).toLocaleDateString(ko() ? 'ko-KR' : 'en-US') }) : t('아직 못 만났어요')}</span>
      </div>`).join('');
    return `<div class="ach-head snow-head">⛄ ${t('{got} / {all} 종류 · 겨울에 빈 눈밭을 더블클릭하면 무작위로 하나가 만들어져요', { got, all: list.length })}</div><div class="snow-grid">${cards}</div>`;
  }

  // 물고기 도감 탭: 한 마리라도 낚았거나 얼음 낚시터가 있을 때만 (상인이 겨울에 가져오는 물건이라 처음엔 숨김)
  function fishTab() {
    if (!data?.fish) return false;
    const st = getState();
    return data.fish.some((k) => k.at) || !!st?.decor?.some((d) => d.id === 'ice-fishing' || d.id === 'fishing-pier') || (st?.inventory?.['ice-fishing'] || 0) > 0;
  }
  // 🐟 물고기 도감: 얼음 낚시터에서 낚아 양동이에 넣은 종류. 못 낚은 건 실루엣과 ??? (희귀도는 보여 줌 — 무엇을 노릴지 알게)
  function renderFish() {
    const order = Object.keys(FISH_RARITY); // 흔함 → 보통 → 귀함 → 전설 → 잡동사니 (같은 등급 안에선 원래 순서)
    const list = [...data.fish].sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity)), got = list.filter((k) => k.at).length;
    const cards = list.map((k) => `
      <div class="snow-card fish-card ${k.at ? 'got' : ''} r-${k.rarity}">
        <span class="fish-rare">${t(FISH_RARITY[k.rarity])}</span>
        <img src="/assets/props/${kindOf(k.id)?.pic || k.art}.webp" alt="">
        <b>${k.at ? esc(tr(k.name)) : '???'}</b>
        <span>${k.at ? t('{date} 처음 낚음 · {n}마리', { date: new Date(k.at).toLocaleDateString(ko() ? 'ko-KR' : 'en-US'), n: num(k.n) }) : t('아직 못 낚았어요')}</span>
        ${k.big ? `<span class="fish-size">${t('내 최고 기록 {cm}cm', { cm: k.big })}</span>` : ''}
        ${k.hand ? '' : `<span class="fish-only">${t('얼음 낚시터에서만')}</span>`}
        ${k.when ? `<span class="fish-when">${t(FISH_WHEN[k.when])}</span>` : ''}
      </div>`).join('');
    return `<div class="ach-head snow-head">🐟 ${t('{got} / {all} 종류 · 낚시터에서 직접 낚아요 (겨울엔 얼음 낚시터에서 일꾼도 낚아요)', { got, all: list.length })}</div><div class="snow-grid">${cards}</div>`;
  }
  // 펫 도감: 반려동물 15종. 데려온 적 있으면 색깔 얼굴·데려온 날·가장 많이 모은 하트·하트 5개 특기,
  // 아직이면 얼굴을 흑백으로 흐리게(모습은 보여 줌 — 갖고 싶어지게) + 얻는 법
  function renderPets() {
    const list = data.pets, got = list.filter((p) => p.at).length;
    const cards = list.map((p) => {
      // 그림이 아직 없는 동물: 이모지와 '곧 와요'
      if (p.soon) return `<div class="pb-card soon rare"><span class="p-rare">${t('곧 와요')}</span><div class="p-soon">${esc(p.skill.split(' ')[0])}</div>
        <b>${esc(tr(p.name))}</b><span class="p-how">${p.season ? t(SOON_HOW[p.season]) : t('🛒 떠돌이 상인이 곧 데려와요')}</span><span class="p-skill">${t('하트 5개')}: ${esc(tr(p.skill))}</span></div>`;
      const how = p.home === 'fox-bead' ? t('🔮 이끼 숲 ★2부터 보스가 구슬을 품고 있어요') : p.home === 'ice-egg' ? t('🥚 얼음 신전 ★2부터 보스가 알을 품고 있어요') : p.legend ? t('🃏 세계수 카드에서 전설이 나오면 세계수로 와요') : p.wild ? t('🌙 별이 밝은 밤, 어딘가에 은빛 발자국을 남긴대요') : p.sky ? t('🔭 네 계절 별자리를 모두 찾으면 별지도에 없는 별들이 뜬대요') : p.river ? t('👑 물의 주인을 모두 놓아주면 그 소문이 용궁까지 흘러간대요') : p.season ? t(SEASON_HOW[p.season]) : p.merchant ? t('🛒 떠돌이 상인이 가끔 데려와요') : t('🔨 꾸미기 › 반려동물 {c}🪙', { c: num(p.cost) });
      const hearts = '❤️'.repeat(p.hearts) + '🤍'.repeat(5 - p.hearts);
      return `<div class="pb-card ${p.at ? 'got' : ''}${p.merchant ? ' rare' : ''}${p.legend ? ' legend' : ''}" title="${esc(tr(p.skill))}">
        ${p.legend ? `<span class="p-rare legend">${t(['fox-bead', 'ice-egg'].includes(p.home) ? '🗺️ 보물지도 전설' : '🌳 세계수 전설')}</span>` : p.merchant ? `<span class="p-rare${p.season ? ` ${p.season}` : ''}">${p.wild ? t('밤손님') : p.sky ? t('별자리 손님') : p.river ? t('물길 손님') : p.season ? t(SEASON_TAG[p.season]) : t('상인 전용')}</span>` : ''}
        <canvas class="p-anim" data-pet="${esc(p.pet)}"></canvas>
        <b>${esc(tr(p.name))}</b>${p.nicks?.length ? `<span class="p-nick">“${p.nicks.map(esc).join('”, “')}”</span>` : ''}
        ${p.at ? `<span class="p-hearts">${hearts}</span><span>${t('{date} 처음 데려옴', { date: new Date(p.at).toLocaleDateString(ko() ? 'ko-KR' : 'en-US') })}</span>` : `<span class="p-how">${how}</span>`}
        ${p.skill ? `<span class="p-skill${p.hearts >= 5 ? ' on' : ''}">${p.hearts >= 5 ? '' : `${t('하트 5개')}: `}${esc(skillWith(p.pet, tr(p.skill), p.grow))}</span>` : ''}
      </div>`;
    }).join('');
    return `<div class="ach-head snow-head">📖 ${t('{got} / {all} 종류 · 한 번 데려온 동물은 집을 치워도 도감에 남아요', { got, all: list.length })}</div><div class="pet-grid">${cards}</div>`;
  }

  // 펫 도감 카드의 움직이는 그림: 게임의 동물 시트에서 petClip 의 동작을 한 바퀴씩 되풀이 (탭이 열려 있는 동안만)
  const sheets = {};
  let animId = 0;
  function animatePets() {
    const id = ++animId, t0 = performance.now();
    const cards = [...$('diary').querySelectorAll('canvas.p-anim')].map((cv, k) => {
      const C = petClip(cv.dataset.pet);
      if (!C) return null;
      const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth || 140, H = cv.clientHeight || 90;
      cv.width = W * dpr; cv.height = H * dpr;
      if (!sheets[C.src]) { sheets[C.src] = new Image(); sheets[C.src].src = C.src; }
      const total = C.seq.reduce((a, [, d]) => a + d, 0);
      return { cv, C, W, H, dpr, total, off: k * 0.7 }; // 카드마다 조금씩 어긋나게
    }).filter(Boolean);
    const tick = (now) => {
      if (id !== animId || !open || tab !== 'pets') return;
      for (const c of cards) {
        const img = sheets[c.C.src], ctx = c.cv.getContext('2d');
        if (!img.complete || !img.naturalWidth) continue;
        let u = ((now - t0) / 1000 + c.off) % c.total, f = c.C.seq[0][0]; const T = u;
        for (const [fr, d] of c.C.seq) { if (u < d) { f = fr; break; } u -= d; }
        const { cw, ch, ax, ay } = c.C, k = Math.min((c.W - 6) / cw, (c.H - 4) / c.C.fit);
        ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
        ctx.clearRect(0, 0, c.W, c.H);
        ctx.imageSmoothingQuality = 'high';
        const at = (side) => { if (!c.C.pearl) return; ctx.save(); ctx.translate(c.W / 2, c.H - 2); ctx.scale(k, k); drawPearl(ctx, T, side); ctx.restore(); }; // 🔮 구미호 도감은 구슬 놀이부터 시작
        f = c.C.wave(f, now / 1000); at('back');
        const A = c.C.achoo, x0 = c.W / 2 - (A ? c.W * 0.09 : 0), y0 = c.H - 2, e = A ? (T - A.from + c.total) % c.total : 0; // 재채기하는 용은 눈꽃이 날아갈 앞쪽을 비워 둠
        const B = c.C.breath, eb = B ? (T - B.at + c.total) % c.total : 0, P = B && eb < B.secs[1] + B.secs[2] ? breathPose(eb, B.secs[1], eb >= B.secs[1]) : null, h = BREATH_PIVOT * k;
        ctx.save(); if (P) { ctx.translate(x0 + P.dx * k, y0 - h); ctx.rotate(P.rot); ctx.translate(-x0, h - y0); }
        ctx.drawImage(img, (f % 4) * cw, Math.floor(f / 4) * ch, cw, ch, x0 - ax * k, y0 - (ay - (c.C.dy[f] || 0)) * k, cw * k, ch * k); ctx.restore(); at('front');
        if (A) { ctx.save(); ctx.translate(x0 + A.x * k, y0 + A.y * k); ctx.scale(k * A.px * 0.82, k * A.px * 0.82); drawSneeze(ctx, e); ctx.restore(); }
        if (B && eb < B.secs[1] + B.secs[2] + BREATH_TAIL) { ctx.save(); ctx.translate(x0, y0); ctx.scale(k, k); drawBreath(ctx, eb, { dur: B.secs[1] + B.secs[2], len: B.len * B.px * 0.5, from: (b) => breathMouth(b, B.secs[1], B.from), dense: 40, rim: 0.7, flake: 2 }); ctx.restore(); } // 🐉 서리 브레스 (카드 안에 들어오게 짧게)
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // 오늘 그림: 지금 농장 화면을 크레파스 느낌으로 옮겨 그림
  function paintFarm() {
    const c = $('diary').querySelector('.farm-pic');
    if (c) paintCrayon(snapshot(), c);
  }

  let shown = ''; // 지금 보이는 탭·쪽 — 같은 걸 다시 그릴 땐(업적 달성·불러오기 끝) 보던 스크롤 자리 그대로, 탭·쪽을 바꾸면 맨 위
  function render() {
    if (!open) return;
    const box = $('diary'), view = `${tab}:${page}:${starSeason}`, reset = view !== shown;
    shown = view;
    const done = data ? data.achievements.filter((a) => a.at).length : 0, sb = starBookTab(getState()), rb = relicBookTab(getState());
    if (tab === 'stars' && !sb) tab = 'ach';
    if (tab === 'relics' && !rb) tab = 'ach';
    setHtmlKeepScroll(box, `
      <div class="diary-card">
        <header>
          <div class="tabs">
            <button class="${tab === 'diary' ? 'on' : ''}" data-tab="diary">📔 ${t('그림일기')}</button>
            <button class="${tab === 'ach' ? 'on' : ''}" data-tab="ach">🏆 ${t('업적')} <b>${data ? `${done}/${data.achievements.length}` : ''}</b></button>
            ${data?.pets ? `<button class="${tab === 'pets' ? 'on' : ''}" data-tab="pets">📖 ${t('펫 도감')} <b>${data.pets.filter((p) => p.at).length}/${data.pets.length}</b></button>` : ''}
            ${fishTab() ? `<button class="${tab === 'fish' ? 'on' : ''}" data-tab="fish">🐟 ${t('물고기 도감')} <b>${data.fish.filter((k) => k.at).length}/${data.fish.length}</b></button>` : ''}
            ${data?.snowmen ? `<button class="${tab === 'snow' ? 'on' : ''}" data-tab="snow">⛄ ${t('눈사람 도감')} <b>${data.snowmen.filter((k) => k.at).length}/${data.snowmen.length}</b></button>` : ''}
            ${sb ? `<button class="${tab === 'stars' ? 'on' : ''}" data-tab="stars">🔭 ${t('별자리 도감')} <b>${sb.done}/${sb.all}</b></button>` : ''}
            ${rb ? `<button class="${tab === 'relics' ? 'on' : ''}" data-tab="relics">⛏️ ${t('유물 도감')} <b>${rb.done}/${rb.all}</b></button>` : ''}
          </div>
          <button class="close" title="${t('닫기 (Esc)')}" aria-label="${t('닫기')}">×</button>
        </header>
        <div class="diary-body">${!data ? `<p class="muted">${t('불러오는 중…')}</p>` : tab === 'diary' ? renderDiary() : tab === 'stars' ? `<div class="diary-stars">${starBookBody(getState(), starSeason ||= currentSeason(getState()?.season), iconize, fmtCost)}</div>` : tab === 'relics' ? `<div class="diary-stars diary-relics">${relicBookAll(getState(), iconize, fmtCost)}</div>` : tab === 'snow' && data.snowmen ? renderSnow() : tab === 'fish' && fishTab() ? renderFish() : tab === 'pets' && data.pets ? iconize(renderPets()) : iconize(renderAch())}</div>
      </div>`, { reset });
    if (data && tab === 'diary' && page === 0) paintFarm();
    if (data && tab === 'pets') animatePets();
  }

  async function show(which = 'diary', at = 0) {
    open = true; tab = which; page = at;
    $('diary').hidden = false;
    $('diary-btn').classList.remove('new');
    render();
    await load();
    render();
  }
  function hide() {
    open = false; shown = '';
    $('diary').hidden = true;
  }
  $('diary').addEventListener('click', (e) => {
    const t = e.target;
    if (t === $('diary') || t.closest('.close')) return hide();
    const tb = t.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; return render(); }
    const ss = t.closest('[data-sb-season]');
    if (ss) { starSeason = ss.dataset.sbSeason; return render(); }
    const cl = t.closest('[data-claim]');
    if (cl) { hide(); return onClaim(cl.dataset.claim); }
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

  // ---------- 하루 결산 카드 ----------
  // 자정이 지나 지난 하루가 그림일기로 넘어가면 한 번 띄움 (누를 때까지, 바깥·✕·Esc 로 닫힘)
  let recapOpen = false;
  const big = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : num(n));
  async function showRecap(day) {
    await load();
    const at = data?.days.findIndex((x) => x.day === day) ?? -1;
    if (at < 0) return false;
    const d = data.days[at], w = write(d, false);
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yesterday = day === `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    const crops = Object.entries(d.crops || {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const projects = Object.entries(d.projects || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const achs = (d.ach || []).map((id) => data.achievements.find((a) => a.id === id)).filter(Boolean);
    const tile = (icon, label, value) => `<div class="r-tile"><span class="r-ic">${icon}</span><b>${value}</b><small>${label}</small></div>`;
    const claude = [
      tile('💬', t('대화'), num(d.messages)),
      tile('🔤', t('토큰'), big(d.tokens || 0)),
      d.codexMessages && tile('>_', t('Codex 응답 · 토큰'), `${num(d.codexMessages)} · ${big(d.codexTokens || 0)}`),
      d.workSec >= 60 && tile('⏱️', t('일한 시간'), dur(d.workSec)),
      (d.commits || d.pushes) && tile('🎉', t('커밋 · 푸시'), `${d.commits} · ${d.pushes}`),
      (d.testsPassed || d.testsFailed) && tile('✅', t('테스트'), `${d.testsPassed}✔ ${d.testsFailed}✖`),
      d.browserChecks && tile('🖥️', t('화면 확인'), d.browserChecks),
    ].filter(Boolean).join('');
    const farm = [
      tile('🧺', t('수확'), num(d.harvests)),
      tile('🪙', t('번 코인'), iconize(`+${big(d.coins)}`)),
      d.orders && tile('📋', t('납품한 주문'), d.orders),
      d.pats && tile('🐾', t('쓰다듬기'), d.pats),
    ].filter(Boolean).join('');
    const pic = data.pics?.includes(d.day) ? `<img class="farm-pic" src="/api/diary/pic?day=${encodeURIComponent(d.day)}" alt="">` : stampPicture(d);
    // keep-scroll-ok: 하루 결산 카드는 한 번 띄움
    $('recap').innerHTML = `<div class="r-card">
      <button class="r-x" title="${t('닫기')}">✕</button>
      <div class="r-head"><span class="r-tag">📔 ${yesterday ? t('어제의 농장') : t('지난번 농장')}</span><span class="r-date">${dayLabel(d.day)}</span></div>
      <div class="r-title">${esc(w.title)}</div>
      <div class="r-body">
        <div class="r-pic">${pic}${w.good ? `<div class="good-stamp">${t('참 잘<br>했어요')}</div>` : ''}
          ${d.first && d.messages ? `<div class="r-time">🕘 ${hm(d.first)} ~ ${hm(d.last)}</div>` : ''}</div>
        <div class="r-stats">
          <div class="r-sec">🤖 ${t('Claude랑')}</div><div class="r-grid">${claude}</div>
          <div class="r-sec">🌾 ${t('농장에서')}</div><div class="r-grid">${farm}</div>
        </div>
      </div>
      ${projects.length && !hideNames() ? `<div class="r-row"><span class="r-k">📁</span>${projects.map(([p, n]) => `<span class="r-chip">${esc(p)} <small>${num(n)}</small></span>`).join('')}</div>` : ''}
      ${crops.length ? `<div class="r-row"><span class="r-k">🌱</span>${crops.map(([id, n]) => { const c = cropOf(id); return c ? `<span class="r-chip">${c.emoji} ${esc(c.name)} <small>${num(n)}</small></span>` : ''; }).join('')}</div>` : ''}
      ${achs.length ? `<div class="r-row"><span class="r-k">🏆</span>${achs.map((a) => `<span class="r-chip gold">${a.icon} ${esc(a.name)}</span>`).join('')}</div>` : ''}
      <div class="r-foot"><button class="pbtn r-diary">📔 ${t('그림일기 보기')}</button></div>
    </div>`;
    $('recap').dataset.at = String(at + 1);
    $('recap').hidden = false;
    recapOpen = true;
    return true;
  }
  function hideRecap() {
    recapOpen = false;
    $('recap').hidden = true;
  }
  $('recap').addEventListener('click', (e) => {
    if (e.target.closest('.r-diary')) { const at = Number($('recap').dataset.at) || 1; hideRecap(); return show('diary', at); }
    if (e.target === $('recap') || e.target.closest('.r-x')) hideRecap();
  });
  addEventListener('keydown', (e) => { if (recapOpen && e.key === 'Escape') hideRecap(); });

  // 업적 달성 알림 (서버 'achievement' 이벤트)
  function onAchievement(a) {
    toast(t('🏆 업적 달성! 「{name}」 — 보상을 골라 받아요', { name: tr(a.name) }));
    $('diary-btn').classList.add('new');
    if (open) load().then(render);
  }
  return { show, hide, onAchievement, showRecap, get open() { return open; }, get recapOpen() { return recapOpen; } };
}
