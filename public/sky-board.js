// 🔭 별자리 찾기 화면 (관측소를 누름): 왼쪽 별지도에 그려진 모양을 하늘에서 찾아 ①·② 별을 누름. 아니면 왜 아닌지 한마디, 크기와 간격까지 맞으면 지도 종이가 날아가 겹쳐짐. 규칙은 sky.js, 맞고 틀림은 서버(star-sky.js)가 봄
import { t } from './i18n.js';
import { SHAPES, PICS, put, lay } from './sky.js';
import { CONSTELLATION, CONSTELLATIONS } from './stars.js';
import { currentSeason } from './season.js';
import { createNewStars, rulePaper, MEET_NEW, ASK_NEW } from './new-stars.js';

const SAY = {
  first: ['지도의 ① 별이 여기 있네요! 그럼 ② 별은 어느 별일까요?'], solo: ['이번엔 ① 별도 직접 찾아볼까요? 지도랑 똑같은 모양이 떠 있어요'], tilt: ['별자리가 옆으로 누웠나 봐요. 고개를 갸웃해 볼까요?'], hello: ['이번엔 어떤 별자리일까요? 지도랑 똑같은 모양을 찾아볼까요?', '맑은 밤이네요. 지도에서 눈에 띄는 데부터 찾아볼까요?', '유난히 큰 별부터 견주어 볼까요?'],
  mapFall: ['어, 저기 뭐가 떨어져요!'], mapGot: ['다시 찾아 주니 별들도 반가웠나 봐요', '별자리도 답가를 불러 준 걸까요?'],
  known: ['좋은 노래는 또 듣고 싶잖아요. 저한텐 이 별자리가 그래요'],
  torn: ['지도가 찢어졌네요. 남은 데만 보고도 찾을 수 있을까요?'], twin: ['비슷하게 생긴 가짜도 있어요. 꼼꼼히 견주어 볼까요?'], second: ['그럼 ② 별은 어디 있을까요?', '① 별은 골랐고, ② 별은 어느 별일까요?'],
  drop: ['그 별이 아닌 것 같아요? 그럼 ① 별은 어디 있을까요?', '다시 골라 볼까요? ① 별은 지도의 주황 동그라미예요', '천천히 봐도 돼요. ① 별은 어느 별일까요?'], given: ['① 별은 거기가 맞아요. ② 별만 찾으면 돼요'],
  big0: ['지도의 ① 별은 이것보다 작아요'], small0: ['지도의 ① 별은 이것보다 커요'], big1: ['지도의 ② 별은 이것보다 작아요'], small1: ['지도의 ② 별은 이것보다 커요'],
  far: ['두 별 사이가 너무 멀어요. 더 가까운 별일까요?'], close: ['두 별 사이가 너무 가까워요. 더 떨어진 별일까요?'], shape: ['지도를 대 보니 별이 {n}개 비었어요. 여긴 아니네요'], other: ['지도를 대 보니 별이 {n}개 비었어요. ② 는 다른 별인가 봐요'], near: ['아깝다, 꼭 닮은 가짜였어요!'], cloud: ['구름이 지나가면 하늘이 바뀌겠어요'], again: ['별들이 자리를 옮겼어요. 다시 찾아볼까요?'],
  ring: ['이 언저리에 있대요!'], star: ['① 별을 찾아 줬어요. 그럼 ② 별은 어디 있을까요?'], stuck: ['막혔으면 길잡이별을 하나 띄워 볼까요?'], sat: ['앗, 이건 인공위성이었네요!'], season: ['이 계절 하늘은 다 찾았어요! 네 계절을 다 찾으면 무슨 일이 생길까요?'], empty: ['하암… 별지도를 다 봤어요. 해가 지거나 Claude 가 {left} 더 일하면 새로 한 장 와요'], came: ['오, Claude 가 일한 덕분에 새 별지도가 왔어요! 이어서 볼까요?'],
  gift1: ['Claude 가 2시간 일할 때마다 별지도가 한 장씩 와요. 벌써 {n}장 왔네요!'], gift: ['일하는 동안 별지도가 {n}장 더 왔어요. 같이 볼까요?', 'Claude 가 열심히 일했나 봐요. 별지도가 {n}장 더 왔어요!'], more: ['별지도가 {n}장 남았어요. 이어서 볼까요?'],
};
// 별지기 니콜라: 말마다 어울리는 표정(없으면 explain) · 처음 만날 때 하는 말 (표정, 말, 단추, 별지도를 비출지)
const FACES = ['hello', 'explain', 'found', 'sleepy'], FACE = { empty: 'sleepy', gift1: 'hello', gift: 'hello', came: 'found', hello: 'hello', more: 'hello', solo: 'hello', known: 'hello' };
const MEET = [
  ['hello', '어서 와요! 저는 별지기 니콜라예요. 밤마다 여기서 별을 지켜요', '반가워요!'],
  ['explain', '이건 별지도예요. 여기 그려진 별자리가 저 하늘 어딘가에 숨어 있어요', '어디요?', true],
  ['explain', '지도의 ① 별과 ② 별을 하늘에서 찾아 누르면 돼요. 첫 장은 같이 볼까요?', '같이 봐요!', true],
];
const KNOWN = 'farm-sky-known', knownTurn = () => { const now = localStorage.getItem(KNOWN) !== '1'; localStorage.setItem(KNOWN, now ? '1' : '0'); return now; }; // 전에 찾은 별자리가 또 나오면 한 번 걸러 한 번 말함 (다른 말과 번갈아)
const MET = 'farm-sky-met', AGAIN = ['hello', '정말 와 줬네요! 기다리고 있었어요. 이제 별이 잘 보여요', '보여 주세요!']; // 이미 인사한 사이면(낮에 깨웠거나, 첫 별을 못 찾고 나갔거나) 이름 대신 반겨 줌
const ASK = [['explain', '지도에 그려진 별자리가 하늘 어딘가에 똑같은 모양으로 떠 있어요', '음…', true], ['explain', '지도의 ① 별과 ② 별을 하늘에서 찾아 눌러 봐요. 막히면 길잡이별을 띄워 볼까요?', '알겠어요!', true]]; // 니콜라를 누르면 다시 알려 줌
const EARNED = 'farm-sky-earned', NAP = ['하암… 별은 밤에만 보여요. 저녁 7시에 해가 지면 다시 와 줄래요?', '쿨… 앗, 안 잤어요! 저녁 7시에 해가 지면 같이 별 봐요', '하암… 낮엔 자고 밤엔 별을 봐요. 저녁 7시에 만날까요?'], NAP_FIRST = '하암… 저는 별지기 니콜라예요. 별은 밤에만 보여요. 저녁 7시에 해가 지면 다시 와 줄래요?'; // 낮에 관측소를 누르면
const FOUND = {
  snowman: '눈사람자리였네! 하늘에선 녹을 걱정이 없겠어요', mitten: '장갑자리였네! 나머지 한 짝은 어디 흘렸을까요?', sled: '썰매자리였네! 은하수를 타고 내려가면 신나겠어요', penguin: '펭귄자리였네! 하늘도 꽤나 추운가 봐요',
  sweetpotato: '군고구마자리였네! 갑자기 배가 고파요', mug: '머그컵자리였네! 코코아 한 잔 따라 두고 싶어요', owl: '부엉이자리였네! 밤새 저를 보고 있었군요', candle: '양초자리였네! 어쩐지 그쪽이 환하더라고요',
  carrot: '당근자리였네! 누가 하늘에 심어 뒀을까요?', sprout: '새싹자리였네! 내일이면 더 자라 있을 것 같아요', beehive: '벌집자리였네! 별똥별이 꿀처럼 떨어질지도 몰라요', can: '물뿌리개자리였네! 봄비가 여기서 나오나 봐요',
  butterfly: '나비자리였네! 살금살금 봐야 안 날아가요', tulip: '튤립자리였네! 밤인데도 활짝 피었어요', rabbit: '토끼자리였네! 당근자리를 노리고 있는 걸까요?', umbrella: '우산자리였네! 별비가 쏟아져도 끄떡없겠어요',
  watermelon: '수박자리였네! 씨까지 콕콕 박혀 있어요', sunflower: '해바라기자리였네! 밤엔 달을 보고 있나 봐요', hat: '밀짚모자자리였네! 해님이 벗어 두고 갔나 봐요', frog: '개구리자리였네! 어쩐지 개굴개굴 소리가 나더라고요',
  lemonade: '레모네이드자리였네! 보기만 해도 입안이 새콤해요', firefly: '반딧불자리였네! 저 병은 누가 두고 갔을까요?', boat: '돛단배자리였네! 은하수에 바람이 부나 봐요', icecream: '아이스크림자리였네! 저건 한입에 못 먹겠어요',
  hen: '암탉자리였네! 별을 알처럼 품고 있나 봐요', pumpkin: '호박자리였네! 웃고 있어서 하나도 안 무서워요', scarecrow: '허수아비자리였네! 덕분에 별을 쪼아 먹는 새가 없어요', acorn: '도토리자리였네! 다람쥐자리한테는 비밀이에요',
  apple: '사과자리였네! 똑 따서 베어 물고 싶어요', squirrel: '다람쥐자리였네! 볼에 별을 잔뜩 숨겼을 거예요', maple: '단풍잎자리였네! 저 잎이 지면 겨울이 오려나 봐요', mushroom: '버섯자리였네! 밤새 쑥 자랐나 봐요',
};
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136], MARK = ['#ff9f43', '#4cc3ff'], SIZE = [0, 0.0092, 0.0148, 0.0225];
const ROLL = '<svg viewBox="0 0 48 44"><g stroke="#6d4a22" stroke-width="2" stroke-linejoin="round"><path d="M12 5 L43 8 L40 38 L9 35 Z" fill="#cfae6f"/><path d="M6 9 L37 6 L40 36 L8 39 Z" fill="#f3e2b2"/></g><path d="M14 29 L19 17 L28 22 L33 13" fill="none" stroke="#9a7443" stroke-width="1.8"/><g fill="#4a2c10"><circle cx="14" cy="29" r="2.6"/><circle cx="19" cy="17" r="2.2"/><circle cx="28" cy="22" r="3"/><circle cx="33" cy="13" r="2.2"/></g></svg>'; // 별지도 두 장
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
const spark4 = (r) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? r * 0.36 : r * 1.12; return [Math.cos(a) * d, Math.sin(a) * d]; });

export function createSkyBoard({ act, getState, sfx, iconize, fmtCost, openBook, obsArt, neigh, mapArt, stages = {}, trip, onMap = () => {}, onOpen = () => {}, onClose = () => {} }) {
  const el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'sky-board', hidden: true })), $q = (q) => el.querySelector(q);
  let cv, ctx, W, H, dpr, U, X0, Y0, bg = null, fog = null, raf = 0, turn = 0, sky = null, hover = null, picks = [], over = null, fin = null, busy = 0, skip = false, born = 0, lastMove = 0, nudged = false, said = '', roll = 0, twinkles = [], paper = null, dome = null, gaze = null, tube = {}, had = null, met = false, talk = null, late = false, falling = null, mapCard = null, town = null; // town: 그림 속 마을 자리 (네 계절 모두 같은 곳) · late: 별지도에 없는 별들을 보는 중 · dome: 언덕 위 관측소 자리 · gaze: 마우스가 있는 하늘 · tube: 망원경 각도 · had: 기다리던 별지도 수 · met: 니콜라와 인사함 · talk: 니콜라의 다음 말로
  const puff = Object.assign(new Image(), { src: '/assets/props/rain-cloud.webp' }), jolt = new Map(), bits = [], comets = [], looks = new Map();
  const data = () => getState().stars || {}, reduce = matchMedia('(prefers-reduced-motion: reduce)'), shape = () => SHAPES[sky.id] || CONSTELLATION[sky.id];
  const xy = ([x, y]) => [X0 + x * U, Y0 + y * U], clock = () => (fin ? (performance.now() - fin.t0) / 1000 : 0), satAt = ([x, y, dx, dy], now) => { const k = (now - born) / 1000, m = (v, n) => ((v % n) + n) % n; return [m(x + dx * k, 1.6), 0.03 + m(y - 0.03 + dy * k, 0.94)]; };
  const drawn = () => shape().lines.length * 0.07 + 0.45, END = { cx: 0.8, cy: 0.45, size: 0.84 }; // 선을 다 긋는 때 · 다 찾은 뒤 똑바로 서는 자리
  function spot() { const e = ease((clock() - drawn()) / 1.2), s = sky.spot, a = Math.atan2(Math.sin(s.turn), Math.cos(s.turn)); return { cx: s.cx + (END.cx - s.cx) * e, cy: s.cy + (END.cy - s.cy) * e, size: s.size + (END.size - s.size) * e, turn: a * (1 - e) }; }

  // 일해서 받은 별지도 가운데 아직 못 알려 준 것 { n, first } (알려 주면 본 것으로)
  function gift() { const all = data().skyEarned || 0, was = Math.min(all, +localStorage.getItem(EARNED) || 0); if (all <= was) return null; localStorage.setItem(EARNED, all); return { n: all - was, first: !was }; }
  const untilNext = () => { const s = data().skyLeft ?? data().skyEvery ?? 7200, m = Math.max(1, Math.ceil(s / 60)), h = Math.floor(m / 60); return h && m % 60 ? t('{h}시간 {m}분', { h, m: m % 60 }) : h ? t('{h}시간', { h }) : t('{m}분', { m }); }; // 다음 별지도까지 더 일할 시간
  function say(key, vars) {
    if (key === 'empty') vars = { left: untilNext() };
    face(FACE[key] || (fin ? 'found' : 'explain')); const list = Array.isArray(key) ? key : SAY[key], pick = list.filter((x) => x !== said), k = pick[Math.floor(Math.random() * pick.length)] || list[0]; said = k; const box = $q('.sk-say'); if (!box) return;
    box.querySelector('p').textContent = t(k, vars); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
  }
  // 별지도에 없는 별들 (new-stars.js): 같은 밤하늘에 그리고 같은 니콜라가 말함
  const links = createNewStars({ $q, act, getState, sfx, say, neigh, reduce, bits, comets, ease, wait, xy, spark: (...a) => spark(...a), beam: (...a) => beam(...a), star: (...a) => star(...a), sparks: (now) => sparks(now), clouds: (k) => clouds(k), refresh: () => refresh(), hold: (n) => { busy += n; }, get ctx() { return ctx; }, get U() { return U; }, get W() { return W; }, get H() { return H; }, get font() { return font; }, get town() { return town; }, get turn() { return turn; }, get busy() { return busy > 0; } });
  function face(name) { const f = $q('.sk-face'); if (f) f.style.backgroundPositionX = `${FACES.indexOf(name) / 3 * 100}%`; }
  // 니콜라가 크게 나와 한마디씩 (아무 데나 누르면 다음 말). 끝까지 들었으면 true
  async function meet(list) {
    const me = turn, host = $q('.sk-host'), step = () => new Promise((done) => { talk = done; }); busy++; hover = null; el.classList.add('meeting'); host.hidden = false;
    for (const [pose, line, btn, map] of list) {
      const img = host.querySelector('img'), src = `/assets/portraits/nicola-${pose}.webp`; if (img.getAttribute('src') !== src) { img.src = src; await img.decode().catch(() => null); if (me !== turn) return false; }
      host.querySelector('p').textContent = t(line); host.querySelector('button').textContent = t(btn); el.classList.toggle('mapping', !!map); host.classList.remove('pop'); void host.offsetWidth; host.classList.add('pop'); await step(); if (me !== turn) return false;
    }
    talk = null; el.classList.remove('meeting', 'mapping'); host.hidden = true; busy--; lastMove = performance.now(); return true;
  }
  // ---------- 밤하늘 (크기가 바뀔 때만 다시 그림): 계절마다 그린 배경을 화면에 꽉 차게, 아직 안 왔으면 아래의 코드로 그린 하늘
  const views = {}, HILL = { spring: [0.11, 0.873], summer: [0.11, 0.873], autumn: [0.11, 0.873], winter: [0.142, 0.777] }, ZOOM = 1.08; // HILL: 그림마다 관측소를 세울 자리 (다른 계절은 나무 앞)
  function view() { const k = currentSeason(getState().season), v = (views[k] ||= Object.assign(new Image(), { src: `/assets/sky/${k}.webp`, onload: () => { if (cv && !el.hidden) paintSky(); } })); return v.complete && v.naturalWidth ? v : null; }
  function paintSky() {
    const art = view(), at = HILL[currentSeason(getState().season)]; if (art) { bg = Object.assign(document.createElement('canvas'), { width: W * dpr, height: H * dpr }); const g = bg.getContext('2d'), k = Math.max(W / art.naturalWidth, H * ZOOM / art.naturalHeight), w = art.naturalWidth * k, h = art.naturalHeight * k, x = Math.min(0, Math.max(W - w, X0 * 0.5 - w * at[0])), y = Math.min(0, H - h + H * (ZOOM - 1)); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high'; g.drawImage(art, x, y, w, h); const dusk = g.createLinearGradient(0, 0, 0, H), dim = currentSeason(getState().season) === 'winter' ? 1 : 0.4; [[0, 0.12], [0.45, 0.2], [0.72, 0.42], [0.8, 0.4], [1, 0.3]].forEach(([p, a]) => dusk.addColorStop(p, `rgba(18,18,58,${a * dim})`)); g.fillStyle = dusk; g.fillRect(0, 0, W, H); town = [Math.min(W - 60, x + w * 0.845), Math.min(H - 40, y + h * 0.862)]; hut(g, () => y + h * at[1], x + w * at[0]); return; } // 살짝 어둡게: 별이 또렷하게 (겨울 그림은 노을이 남아 더)
    town = [W * 0.84, H * 0.86]; bg = Object.assign(document.createElement('canvas'), { width: W * dpr, height: H * dpr }); const g = bg.getContext('2d'), R = rng(77), base = H - Math.min(150, H * 0.18); g.scale(dpr, dpr);
    const s = g.createLinearGradient(0, 0, 0, H); [[0, '#060a20'], [0.4, '#101b46'], [0.68, '#27316b'], [0.84, '#50508f'], [0.93, '#8a6f9f']].forEach(([k, c]) => s.addColorStop(k, c)); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const along = (k) => [W * (-0.08 + 1.16 * k), H * (0.8 - 0.86 * k) + Math.sin(k * 7) * 26]; // 은하수
    for (let i = 0; i < 230; i++) { const [x, y] = along(R()), r = 40 + R() * 100, px = x + (R() - 0.5) * 150, py = y + (R() - 0.5) * 150, c = R() < 0.6 ? '150,170,255' : R() < 0.6 ? '214,160,226' : '255,214,190', q = g.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, `rgba(${c},.045)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2); }
    for (let i = 0; i < 1500; i++) { const mw = i % 5 < 3, k = R(), [ax, ay] = along(k), x = mw ? ax + (R() + R() + R() - 1.5) * 170 : R() * W, y = mw ? ay + (R() + R() + R() - 1.5) * 170 : R() * H * 0.86, r = 0.35 + R() ** 5 * 1.25; g.globalAlpha = (0.16 + R() * 0.42) * Math.max(0.1, 1 - y / H); g.fillStyle = ['#fff', '#cfdcff', '#ffe9c9', '#e6d3ff'][Math.floor(R() * 4)]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    [[0, 34, '#2c3266', 0.0042, 1], [34, 26, '#1d2450', 0.0058, 4], [66, 18, '#121736', 0.0071, 2]].forEach(([dy, amp, c, f, ph]) => { const top = (x) => base + dy + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph * 2) * amp * 0.28; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, top(x)); g.lineTo(W, H); g.fill(); const lit = g.createLinearGradient(0, base + dy - amp, 0, base + dy + 60); lit.addColorStop(0, 'rgba(190,200,255,.16)'); lit.addColorStop(1, 'rgba(190,200,255,0)'); g.fillStyle = lit; g.fill(); if (dy === 34) hut(g, top); });
  }
  function hut(g, top, at) { // 돔을 연 관측소가 언덕 위에 (별지도 아래쪽)
    const room = H * 0.86 - (W >= 1000 ? 528 : 468), h = Math.min(230, H * 0.25, room); dome = null; if (h < 90) return; const w = h * 0.77, x = at ?? Math.max(w * 0.62, X0 * 0.5), y = top(x) + h * 0.1, q = g.createRadialGradient(x, y - h * 0.3, 0, x, y - h * 0.3, h); q.addColorStop(0, 'rgba(255,196,110,.26)'); q.addColorStop(1, 'rgba(255,196,110,0)'); g.fillStyle = q; g.fillRect(x - h, y - h * 1.3, h * 2, h * 2);
    dome = { x, y: y - h, h, px: x, py: y - h * 0.633, art: null, key: null };
  }
  // 망원경은 보고 있는 별을 따라감 (36도 넘게 누우면 돔에 걸려서 절반씩만 더 기욺): 짚은 별 → 고른 별 → 마우스가 있는 하늘. 답이 있는 쪽은 찾기 전엔 절대 가리키지 않음
  function scope(now) {
    if (!dome) return; const last = picks[picks.length - 1], to = late ? links.aim || gaze || [W * 0.6, H * 0.34] : fin ? xy([END.cx, END.cy]) : hover != null && sky?.stars[hover] ? xy(sky.stars[hover]) : last && sky?.stars[last.i] ? xy(sky.stars[last.i]) : gaze || [W * 0.6, H * 0.34];
    const deg = Math.atan2(to[0] - dome.px, Math.max(1, dome.py - to[1])) * 180 / Math.PI, goal = Math.max(8, deg < 36 ? deg : 36 + Math.min(52, deg - 36) * 0.5), dt = Math.min(0.1, (now - (tube.at || now)) / 1000); tube.at = now; tube.a = tube.a == null || reduce.matches ? goal : tube.a + (goal - tube.a) * (1 - Math.exp(-dt * 5));
    const key = Math.round(tube.a * 2) / 2; if (dome.key !== key || !dome.art) { const art = obsArt?.(key); if (!art) return; const c = (dome.art ||= canvas(art.width, art.height)), k = c.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, c.width, c.height); k.drawImage(art, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(22,26,74,.42)'; k.fillRect(0, 0, c.width, c.height); dome.key = key; }
    const w = dome.art.width / dome.art.height * dome.h; ctx.drawImage(dome.art, dome.x - w / 2, dome.y, w, dome.h);
  }
  function size() {
    W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; const side = W >= 1000 ? 292 : 232, w = W - side - 34, h = H - 84 - 122; U = Math.min(w / 1.6, h); X0 = side + (w - U * 1.6) / 2; Y0 = 84 + (h - U) / 2; el.style.setProperty('--side', `${side}px`); looks.clear(); fog = null; paintSky(); if (fin) fin.dots = null;
  }
  // ---------- 그리기
  function look(m, kind) { // 별 그림 한 장씩 만들어 두고 씀
    const key = m + kind; if (!looks.has(key)) { const r = SIZE[m] * U, R = r * 3.3, c = canvas(R * 2 * dpr, R * 2 * dpr), g = c.getContext('2d'), gold = kind === 'gold'; g.scale(dpr, dpr); g.translate(R, R); const q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, gold ? 'rgba(255,222,130,.7)' : 'rgba(176,202,255,.55)'); q.addColorStop(0.42, gold ? 'rgba(255,214,120,.2)' : 'rgba(160,190,255,.14)'); q.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.fillStyle = gold ? '#ffe28a' : '#f4f7ff'; g.beginPath(); spark4(r).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fill(); looks.set(key, [c, R]); }
    return looks.get(key);
  }
  function star(x, y, m, k, gold, alpha = 1) { if (k <= 0 || alpha <= 0) return; const [c, R] = look(m, gold ? 'gold' : ''); ctx.globalAlpha = alpha; ctx.drawImage(c, x - R * k, y - R * k, R * 2 * k, R * 2 * k); ctx.globalAlpha = 1; }
  function beam(a, b, w, c, alpha, glow) { ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); if (glow) { ctx.strokeStyle = glow; for (const [k, m] of [[17, 0.1], [12, 0.15], [8, 0.24]]) { ctx.globalAlpha = alpha * m; ctx.lineWidth = w + k; ctx.stroke(); } } ctx.globalAlpha = alpha; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = 1; }
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  function tag(x, y, k, now) { const p = ease((now - k.at) / 220), r = 13 * (p * (1 + Math.sin(p * Math.PI) * 0.4)); ctx.strokeStyle = MARK[k.n]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 21 + Math.sin(now / 300) * 1.5, 0, 7); ctx.stroke(); ctx.fillStyle = MARK[k.n]; ctx.beginPath(); ctx.arc(x + 19, y - 19, r, 0, 7); ctx.fill(); ctx.fillStyle = '#1a1f3d'; ctx.font = `17px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (p > 0.5) ctx.fillText(k.n + 1, x + 19, y - 18.4); }
  let font = 'sans-serif';
  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.drawImage(bg, 0, 0, W, H);
    for (const [x, y, r, s] of twinkles) { ctx.globalAlpha = 0.1 + 0.3 * Math.max(0, Math.sin(now / s + x)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x * W, y * H * 0.7, r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    scope(now); if (late) return links.draw(now); if (!sky) return; const age = (now - born) / 1000, p = clock(), mine = fin ? new Set(fin.map) : null, dim = fin ? 1 - 0.72 * ease((p - drawn() + 0.2) / 0.9) : 1;
    if (sky.help?.ring && !fin) { const [x, y, r] = sky.help.ring, [cx, cy] = xy([x, y]), k = ease((now - (sky.help.at || 0)) / 500), g = ctx.createRadialGradient(cx, cy, r * U * 0.55, cx, cy, r * U); g.addColorStop(0, 'rgba(255,226,140,.13)'); g.addColorStop(0.85, 'rgba(255,226,140,.08)'); g.addColorStop(1, 'rgba(255,226,140,0)'); ctx.globalAlpha = k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * U, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.setLineDash([3, 11]); ctx.lineDashOffset = -now / 90; ctx.globalAlpha = 0.6 * k; ctx.beginPath(); ctx.arc(cx, cy, r * U * (0.9 + 0.1 * k), 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    if (fin) picture(p, now);
    if (fin) { const P = shape().pts.map((q) => xy(put(q, spot()))); shape().lines.forEach(([a, b], i) => { const k = ease((p - i * 0.07) / 0.2); if (k <= 0) return; const q = mix(P[a], P[b], k); beam(P[a], q, 5, '#ffdf7e', 0.95, '#ffb83e'); beam(P[a], q, 1.6, '#fffdf0', 0.9); }); P.forEach(([x, y], i) => star(x, y, fin.mag[i], 1 + 0.35 * Math.max(0, 1 - Math.abs(p - 0.25) / 0.3), true)); }
    if (over?.pts) sheet(now);
    sky.stars.forEach(([x, y, m], i) => { if (mine?.has(i)) return; const k = reduce.matches ? 1 : Math.min(1, Math.max(0, (age - (x + y) * 0.28) / 0.25)), j = jolt.get(i), q = j ? (now - j) / 340 : 1, [a, b] = xy([x, y]); star(a, b, m, k * (1 + 0.045 * Math.sin(now / 430 + i * 1.7)) * (hover === i ? 1.28 : 1) * (q < 1 ? 1 + Math.sin(q * Math.PI) * 0.5 : 1), false, dim); });
    if (!fin) for (const s of sky.sats) { const [a, b] = xy(satAt(s, now)); star(a, b, 2, 1, false, Math.min(1, age)); }
    if (over) { const k = ease((now - over.at - (over.pts ? 620 : 0)) / 300), o = over.off ? 1 - ease((now - over.off) / 260) : 1, [A, B] = over.ab.map((i) => xy(sky.stars[i])), w = over.why; // 누른 두 별은 ①② 그대로. 사이가 안 맞으면 점선, 크기가 안 맞으면 그 별이 도리도리
      if (w.k === 'gap') { const d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, g = Math.min(0.45, 24 / d); ctx.setLineDash([7, 7]); beam(mix(A, B, g), mix(B, A, g), 3, '#ff8571', 0.95 * o * k); ctx.setLineDash([]); }
      ctx.globalAlpha = o; [A, B].forEach(([x, y], n) => { const q = (now - over.at) / 520, no = w.k === 'size' && w.n === n && q < 1 ? Math.sin(q * Math.PI * 5) * 9 * (1 - q) : 0; tag(x + no, y, { n, at: 0 }, now); }); ctx.globalAlpha = 1;
      if (over.pts) over.pts.map(xy).forEach(([x, y], i) => { if (over.fit[i]) return star(x, y, sky.chart.mag[i], k * 1.12, true, o * k); ctx.globalAlpha = 0.95 * o * k; ctx.lineCap = 'butt'; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.arc(x, y, 14 + sky.chart.mag[i] * 3.5, 0, 7); for (const [q, l] of [['#4a1410', 6], ['#ff7a5e', 3.4]]) { ctx.strokeStyle = q; ctx.lineWidth = l; ctx.stroke(); } ctx.setLineDash([]); ctx.globalAlpha = 1; }); if (over.off && now - over.off > (over.pts ? 520 : 260)) lift(); }
    if (!fin && !over) for (const k of picks) tag(...xy(sky.stars[k.i]), k, now);
    sparks(now); if (roll) clouds((now - roll) / 2600);
  }
  function sparks(now) { // 흩어지는 불꽃 · 날아가는 길잡이별
    for (let i = bits.length; i--;) { const b = bits[i], k = (now - b.at) / b.dur; if (k >= 1) { bits.splice(i, 1); continue; } if (k < 0) continue; ctx.globalAlpha = (1 - k) * 0.95; ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x + b.vx * k, b.y + b.vy * k + b.g * k * k, b.r * (1 - k * 0.6), 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    for (const c of comets) { const k = Math.min(1, (now - c.at) / c.dur), e = ease(k), x = c.a[0] + (c.b[0] - c.a[0]) * e, y = c.a[1] + (c.b[1] - c.a[1]) * e - Math.sin(e * Math.PI) * 130; star(x, y, 3, 1 + Math.sin(k * Math.PI) * 0.4, true); if (!reduce.matches) bits.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: 20 + Math.random() * 30, g: 20, r: 2.6, c: Math.random() < 0.5 ? '#ffe9a8' : '#bfe9ff', at: now, dur: 620 }); }
  }
  // 지도 종이: 왼쪽에서 날아가 누른 두 별에 맞춰 겹쳐졌다가 제자리로 (종이째 가야 '대 보는 중'으로 보임)
  function sheet(now) {
    if (!paper?.complete || !paper.naturalWidth) return; const e = ease((now - over.at) / 620) * (over.off ? 1 - ease((now - over.off) / 520) : 1), c = sky.chart, m = c.pts[c.marks[0]], f = over.from, [x, y] = xy(sky.stars[over.ab[0]]), z = (a, b) => a + (b - a) * e, s = z(f.s, sky.size * U / 176);
    ctx.save(); ctx.translate(z(f.x, x), z(f.y, y) - Math.sin(e * Math.PI) * 40); ctx.rotate(z(-0.035, over.turn)); ctx.scale(s, s); ctx.globalAlpha = z(1, 0.55); ctx.drawImage(paper, -(32 + m[0] * 176), -(30 + m[1] * 176), 240, 240); ctx.restore(); ctx.globalAlpha = 1;
  }
  function lift() { over = null; $q('.sk-chart')?.classList.remove('away'); if (sky && !fin) chart(); }
  function aim(a, b) { // 종이가 떠나는 자리와 돌 각도
    const c = sky.chart, [i, j] = c.marks, [A, B] = [sky.stars[a], sky.stars[b]], [p, q] = [c.pts[i], c.pts[j]], r = $q('.sk-chart').getBoundingClientRect(), s = $q('.sk-chart').offsetWidth / 240, d = Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]);
    return { pts: lay(c.pts, c.marks, A, B, sky.size), turn: Math.atan2(Math.sin(d), Math.cos(d)), from: { s, x: r.left + r.width / 2 + (32 + p[0] * 176 - 120) * s, y: r.top + r.height / 2 + (30 + p[1] * 176 - 120) * s } };
  }
  function clouds(k) { // 구름이 왼쪽에서 오른쪽으로 지나가며 하늘을 덮었다 걷힘
    if (k >= 1) return void (roll = 0); if (!fog && puff.complete && puff.naturalWidth) { fog = canvas(640, 392); const g = fog.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(puff, 0, 0, 640, 392); g.globalCompositeOperation = 'source-atop'; const q = g.createLinearGradient(0, 40, 0, 360); q.addColorStop(0, 'rgba(70,84,150,.42)'); q.addColorStop(1, 'rgba(34,42,96,.72)'); g.fillStyle = q; g.fillRect(0, 0, 640, 392); }
    const R = rng(29); for (let i = 0; fog && i < 62; i++) { const u = R(), v = R(), w = Math.max(W, 1100) * (0.2 + R() * 0.24), h = w * 0.6125; ctx.drawImage(fog, W * (-1.32 + u * 1.05 + 2.62 * k) - w / 2, H * (v * 1.06 - 0.03) - h / 2 + Math.sin(k * 5 + i) * 8, w, h); }
    const veil = Math.sin(Math.min(1, k) * Math.PI) ** 0.7; ctx.globalAlpha = 0.4 * veil; ctx.fillStyle = '#39457f'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
  // 찾은 별자리: 별가루가 모여들어 그림이 됨
  function picture(p, now) {
    if (!(fin.dots ||= dust())) return; const D = fin.dots, at = p - drawn() - 0.95; if (at < 0) return; if (D.soft) { ctx.globalAlpha = 0.34 * ease(at / 1.6); ctx.drawImage(D.soft, D.x, D.y, D.w, D.h); }
    for (const d of D.list) { const k = ease((at - d.wait) / 0.95); if (k <= 0) continue; const s = 1 - k, a = d.a + s * 1.9, x = d.x + Math.cos(a) * d.far * s, y = d.y + Math.sin(a) * d.far * s; ctx.globalAlpha = Math.min(1, k * 1.4) * (0.6 + 0.34 * Math.sin(now / d.tw + d.a * 9)); ctx.fillStyle = d.c; ctx.fillRect(x - d.r, y - d.r, d.r * 2, d.r * 2); } ctx.globalAlpha = 1;
  }
  const drawings = {}, drawing = (id) => (PICS[id] ? (drawings[id] ||= Object.assign(new Image(), { src: PICS[id] })) : null);
  function dust() { // 그림 파일을 아직 못 받았으면 null (다음 장면에 다시)
    const im = drawing(sky.id); if (im && !im.complete) return null; const N = 240, c = canvas(N, N), g = c.getContext('2d', { willReadFrequently: true }), R = rng(913); g.font = `${N * 0.8}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (im?.naturalWidth) { const z = N * 0.96 / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * z, h = im.naturalHeight * z; g.drawImage(im, (N - w) / 2, (N - h) / 2, w, h); } else g.fillText(CONSTELLATION[sky.id].emoji, N / 2, N / 2);
    const px = g.getImageData(0, 0, N, N).data; let x0 = N, x1 = 0, y0 = N, y1 = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (px[(y * N + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 <= x0) return { list: [] };
    const [cx, cy] = xy([END.cx, END.cy]), z = U * END.size / Math.max(x1 - x0, y1 - y0), ox = cx - (x0 + x1) / 2 * z, oy = cy - (y0 + y1) / 2 * z, step = Math.max(3, Math.sqrt((x1 - x0) * (y1 - y0) / 1500)), list = [];
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) { const u = Math.min(N - 1, Math.max(0, Math.round(x + (R() - 0.5) * step))), v = Math.min(N - 1, Math.max(0, Math.round(y + (R() - 0.5) * step))), i = (v * N + u) * 4; if (px[i + 3] < 120) continue; const l = [0, 1, 2].map((q) => Math.round(px[i + q] + (255 - px[i + q]) * 0.22)); list.push({ x: ox + u * z, y: oy + v * z, c: `rgb(${l})`, r: 0.9 + R() * 1.1, a: R() * 7, far: 160 + R() * 340, wait: R() * 0.7, tw: 380 + R() * 700 }); }
    return { list, soft: c, x: ox, y: oy, w: N * z, h: N * z };
  }
  const spark = (x, y, n = 12, c = ['#ffe9a8', '#fff', '#ffc95a']) => { if (reduce.matches) return; for (let i = 0; i < n; i++) { const a = Math.random() * 7, d = 26 + Math.random() * 46; bits.push({ x, y, vx: Math.cos(a) * d, vy: Math.sin(a) * d, g: 16, r: 1.4 + Math.random() * 2, c: c[i % c.length], at: performance.now(), dur: 420 + Math.random() * 380 }); } };
  function loop() { if (raf) return; let odd = 0; const step = (now) => { raf = 0; if (el.hidden) return; if ((odd ^= 1) || bits.length || comets.length || over || roll || fin && clock() < 6 || late && links.hot) draw(now); late ? links.idle(now) : idle(now); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  function idle(now) { if (fin || !sky || nudged || now - lastMove < 50000 || !data().hint || sky.help?.star != null) return; nudged = true; say('stuck'); $q('.sk-pocket').classList.add('beckon'); }

  // ---------- 별지도 (낡은 종이): 별 크기는 하늘과 같은 비율 · ①② 는 색 동그라미 · 찢어졌으면 한쪽이 뜯겨 나감
  function chart() {
    const c = sky.chart, V = 176, gap = over?.why.k === 'gap', wrong = over?.why.k === 'size' ? over.why.n : -1, q = ([x, y]) => [32 + x * V, 30 + y * V], R = (m) => SIZE[m] * V / sky.size * 1.5, P = c.pts.map(q), n = picks.length;
    let hole = ''; if (c.cut) { const { a, at } = c.cut, r = rng(17), d = [Math.cos(a), Math.sin(a)], e = [-d[1], d[0]], o = [d[0] * at, d[1] * at], pts = []; for (let k = -16; k <= 16; k++) { const u = (r() - 0.35) * 0.07; pts.push(q([o[0] + e[0] * k * 0.09 + d[0] * u, o[1] + e[1] * k * 0.09 + d[1] * u])); } const far = (k) => q([o[0] + e[0] * k + d[0] * 3, o[1] + e[1] * k + d[1] * 3]); hole = [...pts, far(1.5), far(-1.5)].map((p) => p.map((v) => v.toFixed(1)).join()).join(' '); }
    const line = (a, b) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
    $q('.sk-chart').innerHTML = `<svg viewBox="0 0 240 240"><defs><linearGradient id="sk-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8ebc6"/><stop offset="1" stop-color="#e2c88f"/></linearGradient><mask id="sk-tear"><rect width="240" height="240" fill="#fff"/>${hole ? `<polygon points="${hole}" fill="#000"/>` : ''}</mask></defs>
      <g mask="url(#sk-tear)"><path d="M5 9 L60 5 L121 8 L184 4 L235 8 L238 66 L234 128 L237 190 L233 235 L172 232 L112 237 L52 233 L6 236 L3 172 L7 112 L3 58 Z" fill="url(#sk-paper)" stroke="#8a6335" stroke-width="2.5"/><path d="M15 17 H225 V225 H15 Z" fill="none" stroke="#b08a52" stroke-width="1.4" opacity=".7"/>
      <g stroke="#9a7443" stroke-width="2" stroke-linecap="round">${c.lines.map(([a, b]) => line(P[a], P[b])).join('')}${(c.stubs || []).map(([a, x, y]) => line(P[a], q([x, y]))).join('')}</g>${P.map(([x, y], i) => `<polygon points="${spark4(R(c.mag[i])).map(([a, b]) => `${(x + a).toFixed(1)},${(y + b).toFixed(1)}`).join(' ')}" fill="#4a2c10"/>`).join('')}</g>
      ${gap ? `<g class="sk-gap">${line(...c.marks.map((m) => P[m]))}</g>` : ''}${c.marks.map((m, k) => { const [x, y] = P[m], left = x > 120 ? -1 : 1, up = y < 40 ? 1 : -1; return `<g class="sk-mark${(over ? wrong === k : n === k) && !sky.done ? ' on' : ''}" style="--m:${MARK[k]};transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="${MARK[k]}" stroke-width="3.4"/><circle cx="${x + 16 * -left}" cy="${y + 14 * up}" r="10.5" fill="${MARK[k]}" stroke="#4a2c10" stroke-width="1.6"/><text x="${x + 16 * -left}" y="${y + 14 * up + 5}" text-anchor="middle">${k + 1}</text></g>`; }).join('')}</svg>`; // keep-scroll-ok: 스크롤 없는 지도
  }
  // ---------- 찾기
  const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, ready = () => sky && !fin && !busy && !roll;
  const starAt = ([x, y]) => { let best = null, d = 26; sky.stars.forEach((p, i) => { const [a, b] = xy(p), q = Math.hypot(a - x, b - y); if (q < d) { d = q; best = i; } }); return best; }, sateAt = (p) => { const now = performance.now(); return sky.sats.some((s) => { const [a, b] = xy(satAt(s, now)); return Math.hypot(a - p[0], b - p[1]) < 22; }); };
  function press(p) {
    if (!ready()) return; const i = starAt(p), now = performance.now(); if (over) { if (i == null) { over.off ||= now; return; } lift(); } if (i == null) { if (sateAt(p)) { sfx.tok?.(); say('sat'); } return; }
    lastMove = now; nudged = false; $q('.sk-pocket').classList.remove('beckon'); const k = picks.findIndex((q) => q.i === i); if (k >= 0) { if (sky.help?.star === i) return say('given'); picks.splice(k, 1); sfx.tok?.(); chart(); return say('drop'); }
    picks.push({ i, n: picks.length, at: now }); jolt.set(i, now); spark(...xy(sky.stars[i]), 10); const f = picks.length > 1 ? 880 : 659; sfx.play?.(0, (q) => { sfx.tone(q, { type: 'triangle', from: f, dur: 0.4, gain: 0.11, attack: 0.003 }); }); chart(); if (picks.length < 2) return say('second'); void judge();
  }
  async function judge() {
    const me = turn, [a, b] = picks.map((q) => q.i); busy++; const [r] = await Promise.all([act({ type: 'skyPick', a, b }).catch(() => null), wait(260)]); busy--; if (me !== turn) return; if (!r?.ok) { picks.length = 0; return chart(); }
    if (r.did === 'done') return finish(r.prize);
    const w = r.why, fly = w.k === 'shape'; over = { at: performance.now(), why: w, ab: [a, b], ...(fly && { fit: r.fit, ...aim(a, b) }) }; picks = []; chart(); busy++; if (fly) { $q('.sk-chart').classList.add('away'); sfx.whoosh?.(1.1); await wait(700); if (me !== turn) return void busy--; } sfx.tok?.();
    say(fly ? (w.near ? 'near' : sky.help?.star === a ? 'other' : 'shape') : w.k === 'gap' ? (w.far ? 'far' : 'close') : (w.big ? 'big' : 'small') + w.n, { n: w.n }); if (!sky.first) lamps(r.did === 'cloud' ? 0 : r.state?.stars?.sky?.tries); const hold = over; picks = sky.help?.star != null ? [{ i: sky.help.star, n: 0, at: 0 }] : [];
    await wait(r.did === 'cloud' ? (fly ? 2300 : 1900) : 200); busy--; if (me !== turn) return; if (r.did !== 'cloud') { setTimeout(() => { if (me === turn && over === hold && !over.off) over.off = performance.now(); }, fly ? 3200 : 2000); return; }
    say('cloud'); over.off = performance.now(); roll = performance.now(); sfx.gale?.(1.6); await wait(1250); if (me !== turn) return; load(true); say('again');
  }
  const lamps = (n) => { const box = $q('.sk-tries'); [...box.children].forEach((b, i) => { const off = i >= n; if (off && !b.classList.contains('off')) b.classList.add('snuff'); b.classList.toggle('off', off); }); };
  async function launch() { // ⭐ 길잡이별 띄우기
    if (late) { $q('.sk-pocket').classList.remove('beckon'); return links.hint($q('.sk-pocket')); }
    if (!ready() || comets.length) return; const n = data().hint || 0, b = $q('.sk-pocket'); b.classList.remove('beckon'); lastMove = performance.now(); if (over) over.off ||= lastMove; const no = (x) => { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx.tok?.(); say(x); };
    if (sky.help?.star != null) return no(['길잡이별은 다 알려 줬어요. ② 별만 찾으면 돼요']); if (!n) return no(['별똥별을 주우면 길잡이별이 돼요']);
    const me = turn; busy++; const r = await act({ type: 'skyHint' }).catch(() => null); busy--; if (me !== turn || !r?.ok) return; const to = r.help.star != null ? xy(sky.stars[r.help.star]) : xy(r.help.ring);
    const box = b.querySelector('i').getBoundingClientRect(), c = { a: [box.left + box.width / 2, box.top + box.height / 2], b: to, at: performance.now(), dur: reduce.matches ? 1 : 820 }; comets.push(c); sfx.whoosh?.(1.3); busy++; await wait(c.dur); busy--; comets.splice(comets.indexOf(c), 1); if (me !== turn) return;
    const fresh = !sky.help; sky.help = { ...r.help, at: fresh ? performance.now() : sky.help.at }; spark(...to, 26, ['#c9f3ff', '#fff', '#ffe9a8']); sfx.shine?.(); if (r.help.star != null) { picks = [{ i: r.help.star, n: 0, at: performance.now() }]; jolt.set(r.help.star, performance.now()); chart(); } say(r.help.star != null ? 'star' : 'ring');
  }
  function finish(prize, still) { // 별자리가 드러남
    const s = data().sky; if (!s?.done || fin) return; hover = over = null; picks = []; Object.assign(sky, { id: s.id, spot: s.spot, done: true }); drawing(s.id); const P = shape().pts.map((p) => put(p, s.spot)), map = P.map(([x, y]) => sky.stars.findIndex((q) => Math.hypot(q[0] - x, q[1] - y) < 0.004)); fin = { t0: performance.now() - (still ? 60000 : 0), map, mag: map.map((i) => sky.stars[i]?.[2] || 2), dots: null }; const me = turn, c = CONSTELLATION[s.id], Z = prize || s.prize, L = shape().lines.length; chart();
    const card = () => { if (me !== turn) return; const box = $q('.sk-name'); box.hidden = false; box.innerHTML = `<b>${t(c.name)}</b>${Z ? `<span>${iconize(Z.fresh ? `+${fmtCost(Z.coins)}🪙` : `✨ ×${Z.dust} · +${fmtCost(Z.dustCoins)}🪙 ☀️+${fmtCost(Z.sun)}`)}</span>` : ''}${Z?.seasonDone ? `<em>${iconize(`🔭 ${t('이번 계절 별자리를 모두 채웠어요!')} 🧪+${Z.fert}`)}</em>` : Z?.map && still ? mapLine(Z.map) : ''}`; box.classList.toggle('pop', !still); refresh(); };
    if (still) { card(); return say(data().skies ? 'more' : 'empty', { n: data().skies }); }
    falling = Z?.map || null; say(['찾았다!']); for (let i = 0; i < L; i++) sfx.play?.(i * 0.07, (q) => { const f = NOTES[Math.min(NOTES.length - 1, i)]; sfx.tone(q, { type: 'triangle', from: f, dur: 0.5, gain: 0.1, attack: 0.003 }); }); map.forEach((i, k) => setTimeout(() => me === turn && spark(...xy(sky.stars[i] || P[k]), 7), k * 70)); const T = drawn() * 1000;
    setTimeout(() => me === turn && sfx.whoosh?.(0.7), T + 700); setTimeout(() => { if (me !== turn) return; card(); (sfx.bless || sfx.tada)?.call(sfx); if (Z?.fresh) sfx.coins?.(5); say([FOUND[s.id] || '{name}였네!'], { name: t(c.name) }); if (Z?.seasonDone && getState().unicorn?.open) setTimeout(() => me === turn && void lateNight(), 5200); else if (Z?.seasonDone && Object.values(CONSTELLATIONS).flat().some((q) => (data().got?.[q.id] || 0) < q.pts.length)) setTimeout(() => me === turn && say('season'), 4800); else if (falling) void mapFall(me); else if (!data().skies) setTimeout(() => me === turn && say('empty'), 4200); }, reduce.matches ? 300 : T + 2100);
  }
  // 🗺️ 이미 찾은 별자리를 또 찾으면 가끔: 그림을 잠깐 본 뒤 별 하나가 떨어져 보물지도로 펼쳐짐 (falling: 아직 안 보여 준 지도 — 그 전에 닫으면 농장에서 보여 줌)
  const mapLine = (m) => `<em>${iconize(`🗺️ ${t('고대 보물지도')} ${'★'.repeat(m.star)}`)}</em>`;
  async function mapFall(me) {
    await wait(2400); if (me !== turn) return; const top = fin.map.map((i) => sky.stars[i]).filter(Boolean).sort((a, b) => a[1] - b[1])[0], to = [xy([END.cx, END.cy])[0], H * 0.46], c = { a: top ? xy(top) : [to[0], H * 0.1], b: to, at: performance.now(), dur: reduce.matches ? 1 : 1100 };
    comets.push(c); sfx.whoosh?.(0.9); say('mapFall'); await wait(c.dur); if (me !== turn) return; comets.splice(comets.indexOf(c), 1); spark(...to, 46, ['#ffe9a8', '#fff', '#ffc95a', '#bfe9ff']);
    const m = falling, E = stages[m.theme], w = trip?.of() || { going: true }, d = document.createElement('div'), early = getState().expedition?.early; falling = null; d.className = 'db-card prize sk-prize'; d.style.left = `${to[0]}px`; d.style.top = `${to[1]}px`;
    d.innerHTML = `<i class="db-rays"></i><img src="${mapArt()}" alt=""><span class="db-tag">✨ ${t('별자리가 지도를 떨어뜨렸어요!')}</span><b>${t('고대 보물지도')} ${'★'.repeat(m.star)}</b>${E ? `<span class="db-gain">${E.emoji} ${t(E.name)}</span>` : ''}${early ? '' : `<small>${t('유물 도감에 넣어 두었어요')}</small>`}<div class="db-acts">${w.going || early ? '' : `<button class="pbtn" data-sk-go>${t(w.guide ? '원정 떠나기' : '이 지도로 떠나기')}</button>`}<button class="pbtn alt">${t('밤하늘 더 보기')}</button></div>`; // keep-scroll-ok: 새로 만든 카드
    const go = await new Promise((ok) => { mapCard = ok; d.addEventListener('click', (e) => { e.stopPropagation(); ok(!!e.target.closest('[data-sk-go]')); }); el.appendChild(d); sfx.paper?.(); setTimeout(() => me === turn && sfx.tada?.(), 380); });
    mapCard = null; if (me !== turn) return; if (go) { close(); return trip.go(w.guide ? null : m); }
    d.classList.add('out'); setTimeout(() => d.remove(), 320); $q('.sk-name').insertAdjacentHTML('beforeend', mapLine(m)); $q('.sk-name').classList.remove('pop'); refresh(); say('mapGot'); if (!data().skies) setTimeout(() => me === turn && say('empty'), 4200);
  }
  // ---------- 창
  function build() { // keep-scroll-ok: 스크롤 없는 화면
    el.innerHTML = `<canvas></canvas><div class="sk-top"><span class="sk-sign"><b></b><i></i></span></div><button class="sk-x" data-sk-close title="${t('닫기 (Esc)')}">×</button><div class="sk-map"><div class="sk-chart"></div><p>${t('이 별자리는 하늘 어디에?')}</p><div class="sk-kit"><span class="sk-plate sk-lamps"><span class="sk-tries">${'<img src="/assets/props/dig-lantern.webp" alt="">'.repeat(3)}</span><small>${t('남은 기회')}</small></span><span class="sk-plate sk-left"><span class="sk-roll">${ROLL}<b></b></span><small>${t('남은 별지도')}</small><em>${t('해가 지면 +1장')}</em></span></div><div class="sk-work"><i></i><span></span></div></div><div class="sk-map sk-uni gone"><div class="sk-chart">${rulePaper()}</div><div class="sk-kit"><span class="sk-plate sk-lamps"><span class="sk-tries">${'<img src="/assets/props/dig-lantern.webp" alt="">'.repeat(3)}</span><small>${t('남은 기회')}</small></span><span class="sk-plate sk-links"><b></b><small>${t('이은 선')}</small></span></div><div class="sk-plate sk-gains"><span></span><small>${t('이은 별자리')}</small></div></div><div class="sk-name" hidden></div>
      <div class="sk-bottom"><div class="sk-say"><button class="sk-face" data-sk-ask title="${t('니콜라에게 물어보기')}"></button><div class="sk-line"><small>${t('별지기 니콜라')}</small><p></p></div></div><button class="sk-pocket" data-sk-hint><i></i><span><b></b><small>${t('길잡이별')}</small></span></button><div class="sk-btns"><button class="pbtn alt" data-sk-book>${t('별자리 도감')}</button><button class="pbtn sk-next" data-sk-late hidden>${t('처음 보는 별 보기')}</button><button class="pbtn sk-next" data-sk-next hidden></button><button class="pbtn sk-next" data-sk-home hidden>${t('농장으로 가기')}</button></div></div>
      <div class="sk-host" hidden><img alt=""><div class="sk-talk"><b>${t('별지기 니콜라')}</b><p></p><button class="pbtn"></button></div></div>`;
    cv = $q('canvas'); ctx = cv.getContext('2d'); font = getComputedStyle(el).fontFamily; const R = rng(5); twinkles = Array.from({ length: 40 }, () => [R(), R(), 0.5 + R() * 0.7, 500 + R() * 1500]); size();
    cv.addEventListener('pointermove', (e) => { gaze = [e.clientX, e.clientY]; if (late) return void (cv.style.cursor = links.move(at(e))); hover = ready() ? starAt(at(e)) : null; cv.style.cursor = hover != null || ready() && !over && sateAt(at(e)) ? 'pointer' : ''; }); cv.addEventListener('pointerleave', () => { hover = null; }); cv.addEventListener('pointerdown', (e) => { if (e.button) return; if (!late) return press(at(e)); try { cv.setPointerCapture(e.pointerId); } catch {} links.move(at(e)); links.press(at(e)); }); cv.addEventListener('pointerup', (e) => { if (late) { links.move(at(e)); links.release(); } }); cv.addEventListener('contextmenu', (e) => { e.preventDefault(); if (late) links.mark(at(e)); });
  }
  function refresh() {
    if (el.hidden || !cv) return; const s = data(), sea = currentSeason(getState().season), list = CONSTELLATIONS[sea], got = list.map((c) => (s.got?.[c.id] || 0) >= c.pts.length).sort((a, b) => b - a), dots = got.map((g) => `<u class="${g ? 'on' : ''}"></u>`).join(''), way = $q('.sk-sign i');
    const hide = fin && clock() < drawn() + 2, un = getState().unicorn, N0 = (s.skies || 0) + (s.sky && !s.sky.done ? 1 : 0); way.hidden = late; $q('.sk-uni').classList.toggle('gone', !late || !!links.fin || links.cloudy); $q('[data-sk-late]').hidden = late || !un?.open || un.over || hide || busy > 0 && !fin; $q('[data-sk-home]').hidden = !(late && links.fin?.home); $q('[data-sk-book]').hidden = late;
    if (late) { $q('.sk-sign b').textContent = t(links.fin ? '유니콘자리' : '처음 보는 별들'); $q('.sk-map').classList.add('gone'); $q('.sk-pocket').hidden = !!links.fin || links.cloudy; $q('.sk-pocket b').textContent = `×${s.hint || 0}`; $q('.sk-pocket').classList.toggle('none', !s.hint || !!un?.hinted); const next = $q('[data-sk-next]'); next.hidden = !!links.fin || !N0; next.textContent = `${t('별지도 보기')} ×${N0}`; had = s.skies || 0; return; }
    $q('.sk-sign b').textContent = t({ spring: '봄 밤하늘', summer: '여름 밤하늘', autumn: '가을 밤하늘', winter: '겨울 밤하늘' }[sea]); if (!hide && way.dataset.h !== dots) { way.dataset.h = dots; way.innerHTML = dots; way.title = t('찾은 별자리 {n}/{m}', { n: got.filter(Boolean).length, m: list.length }); } // keep-scroll-ok: 스크롤 없는 점
    $q('.sk-pocket b').textContent = `×${s.hint || 0}`; $q('.sk-pocket').classList.toggle('none', !s.hint); $q('.sk-pocket').hidden = !!fin || !!sky?.first; $q('.sk-map').classList.toggle('gone', !!fin || !sky); const next = $q('[data-sk-next]'); next.hidden = !fin || hide || !s.skies || !!falling || !!mapCard; next.textContent = `${t('다음 별지도 보기')} ×${s.skies || 0}`; const N = (s.skies || 0) + (sky && !sky.done ? 1 : 0), left = $q('.sk-left b'); left.textContent = `×${N}`; $q('.sk-left em').hidden = $q('.sk-work').hidden = s.skyLeft == null; $q('.sk-work').classList.toggle('on', !!s.skyBusy); $q('.sk-work i').style.width = `${100 - (s.skyLeft ?? 0) / (s.skyEvery || 7200) * 100}%`; $q('.sk-work span').textContent = t('Claude 가 {left} 더 일하면 +1장', { left: untilNext() });
    if (had != null && (s.skies || 0) > had && !busy && !talk && (fin ? clock() > drawn() + 2.5 : !sky)) { gift(); say('came'); } had = s.skies || 0; // 남은 별지도 = 지금 것 + 기다리는 것 (농장 관측소의 🔭 ×n 과 같은 수)
  }
  function load(again) { const s = data().sky; if (!s) return; turn++; fin = over = hover = falling = null; $q('.sk-chart').classList.remove('away'); picks = []; jolt.clear(); bits.length = comets.length = 0; busy = 0; if (!again) roll = 0; sky = structuredClone(s); born = performance.now() + (again ? 500 : 150); lastMove = born; nudged = false; $q('.sk-name').hidden = true; if (sky.help) { sky.help.at = 0; if (sky.help.star != null && !(s.first && !s.done)) picks = [{ i: sky.help.star, n: 0, at: 0 }]; } chart(); keepPaper(); $q('.sk-lamps').hidden = !!s.first; if (s.first && !s.done) void (met ? lead() : meet(localStorage.getItem(MET) ? [AGAIN, ...MEET.slice(1)] : MEET).then((ok) => { if (ok) { met = true; localStorage.setItem(MET, '1'); return lead(300); } })); [...$q('.sk-tries').children].forEach((b, i) => { b.className = i >= s.tries ? 'off' : ''; }); if (s.done) finish(null, true); else if (!again && !s.first) { const won = data().solved, rise = won === 6 && s.sats.length ? 'twin' : won === 12 && s.chart.cut ? 'torn' : null, g = !rise && won > 2 ? gift() : null; /* rise: 가짜·찢어진 지도가 처음 나오는 하늘에선 그 말이 먼저 */ if (rise) say(rise); else if (g) say(g.first ? 'gift1' : 'gift', { n: g.n }); else say(data().solved === 1 ? 'solo' : data().solved === 2 ? 'tilt' : s.known && knownTurn() ? 'known' : s.chart.cut ? 'torn' : s.sats.length && Math.random() < 0.5 ? 'twin' : 'hello'); } refresh(); }
  // 별지도에 없는 별들이 뜬 하늘로 (처음이면 니콜라의 설명부터)
  async function lateNight() {
    turn++; const me = turn; late = true; $q('.sk-name').classList.remove('side'); fin = over = hover = sky = null; picks = []; jolt.clear(); bits.length = comets.length = busy = roll = 0; $q('.sk-name').hidden = true; $q('.sk-pocket').classList.remove('beckon');
    const u = getState().unicorn, fresh = !u?.sky; if (fresh) { busy++; await act({ type: 'unicornOpen' }).catch(() => null); if (me !== turn) return; busy--; }
    links.load(); refresh(); if (getState().unicorn?.met) return links.hello(fresh); sfx.shine?.(); say(['별지도에 없는 별들이에요!']); if (!(await meet(MEET_NEW))) return; await act({ type: 'unicornOpen', met: true }).catch(() => null); if (me === turn) links.lead();
  }
  async function charts() { late = false; links.reset(); if (!data().sky || data().sky.done) { busy++; await act({ type: 'skyOpen' }).catch(() => null); busy = 0; } load(); }
  function keepPaper() { // 날려 보낼 종이 그림 (①② 표시는 빼고)
    const s = $q('.sk-chart svg').cloneNode(true); s.querySelectorAll('.sk-mark, .sk-gap').forEach((x) => x.remove()); s.setAttribute('width', 960); s.setAttribute('height', 960); paper = Object.assign(new Image(), { src: `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(s))}` });
  }
  async function lead(rest = 1300) { // 첫 하늘(연습): 지도의 ① 에서 별이 날아가 하늘의 ① 을 짚어 줌
    const me = turn, i = sky.help.star; busy++; await wait(rest); if (me !== turn) return; const r = $q('.sk-mark circle').getBoundingClientRect(), c = { a: [r.left + r.width / 2, r.top + r.height / 2], b: xy(sky.stars[i]), at: performance.now(), dur: reduce.matches ? 1 : 1000 }; comets.push(c); sfx.whoosh?.(1.3); await wait(c.dur); if (me !== turn) return; comets.splice(comets.indexOf(c), 1); busy--;
    picks = [{ i, n: 0, at: performance.now() }]; jolt.set(i, performance.now()); spark(...c.b, 22); sfx.shine?.(); chart(); say('first');
  }
  async function open() { if (!el.hidden || skip) return; skip = true; const s = data(), un = getState().unicorn, fresh = un?.open && (!un.over || !(s.skies || s.sky && !s.sky.done)); if (!fresh && (!s.sky || s.sky.done) && s.skies) await act({ type: 'skyOpen' }).catch(() => null); view(); await Promise.race([views[currentSeason(getState().season)].decode().catch(() => null), wait(700)]); skip = false; el.hidden = false; sfx.sync?.(); build(); if (fresh) void lateNight(); else { if (!data().sky) say('empty'); load(); } refresh(); loop(); onOpen(); }
  async function next() { if (busy) return; busy++; const r = await act({ type: 'skyOpen' }).catch(() => null); busy--; if (r?.fresh) { sfx.whoosh?.(0.8); load(); } }
  function close() { if (el.hidden) return; const lost = falling; falling = mapCard = null; el.hidden = true; el.innerHTML = ''; cancelAnimationFrame(raf); raf = roll = busy = 0; turn++; sky = fin = over = bg = fog = cv = dome = gaze = null; tube = {}; late = false; links.reset(); talk = had = null; el.classList.remove('meeting', 'mapping'); onClose(); if (lost) onMap(lost); }
  el.addEventListener('click', (e) => { if (e.target.closest('[data-sk-close]')) return close(); if (talk) return talk(); if (e.target.closest('[data-sk-home]')) return close(); if (e.target.closest('[data-sk-late]')) return void lateNight(); if (e.target.closest('[data-sk-ask]')) { if (late) { if (!busy && !links.fin && !links.cloudy) void meet(ASK_NEW); return; } if (sky && !fin && !busy && !over) void meet(ASK); return; } if (e.target.closest('[data-sk-hint]')) return void launch(); if (e.target.closest('[data-sk-book]')) { close(); return openBook(); } if (e.target.closest('[data-sk-next]')) return void (late ? charts() : next()); });
  addEventListener('resize', () => { if (!el.hidden && cv) size(); });
  addEventListener('keydown', (e) => { if (!el.hidden && e.key === 'Escape') { e.stopPropagation(); mapCard ? mapCard(false) : close(); } }, true);
  // 낮: 하늘은 안 열리고 자다 깬 니콜라가 밤에 오라고 알려 줌 (모인 별지도 수 · 도감은 볼 수 있음)
  const nap = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'sky-nap', hidden: true })); let yawn = -1;
  function rest() {
    const s = data(), n = (s.skies || 0) + (s.sky && !s.sky.done ? 1 : 0), first = !s.solved && !met && !localStorage.getItem(MET); localStorage.setItem(MET, '1'); if (!first) yawn = (yawn + 1 + Math.floor(Math.random() * (NAP.length - 1))) % NAP.length; else yawn = 0;
    nap.innerHTML = `<div class="sk-host pop"><img src="/assets/portraits/nicola-sleepy.webp" alt=""><div class="sk-talk"><b>${t('별지기 니콜라')}</b><p>${t(first ? NAP_FIRST : NAP[yawn])}</p>${n ? `<small>${ROLL}${t('별지도 {n}장은 잘 챙겨 뒀어요', { n })}</small>` : ''}${s.skyLeft != null ? `<small>${t('Claude 가 {left} 더 일하면 한 장 더 와요', { left: untilNext() })}</small>` : ''}<div class="sk-acts"><button class="pbtn alt" data-nap-book>${t('별자리 도감')}</button><button class="pbtn">${t('밤에 올게요')}</button></div></div></div>`; nap.hidden = false; // keep-scroll-ok: 스크롤 없는 화면
  }
  const wake = () => { nap.hidden = true; nap.innerHTML = ''; }; // keep-scroll-ok: 스크롤 없는 화면
  nap.addEventListener('click', (e) => { const book = e.target.closest('[data-nap-book]'); wake(); if (book) openBook(); });
  addEventListener('keydown', (e) => { if (!nap.hidden && e.key === 'Escape') { e.stopPropagation(); wake(); } }, true);
  return { open, close, refresh, rest, get on() { return !el.hidden || !nap.hidden; } };
}
