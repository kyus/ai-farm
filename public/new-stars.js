// ✨ 별지도에 없는 별들 (sky-board.js 의 밤하늘 안에서 열림): 희미한 빛줄기 가운데 진짜만 누르거나 별에서 별로 끌어 이음. 맞으면 금빛으로 남고 그 선에 막힌 빛줄기는 끊어져 사라짐, 아니면 제가 끊어지며 등불이 하나 꺼짐
//   별자리 하나를 이을 때마다 유니콘이 그 자세로 떠오르고, 별들이 움직여 다음 별자리가 됨. 여섯째를 이으면 히히힝 하고 은빛으로 마을까지 달려감. 등불(기회)은 하룻밤에 여섯이 나눠 씀. 규칙은 star-lines.js, 맞고 틀림은 서버(src/unicorn.js)가 봄
import { t } from './i18n.js';
import { blocked, crossed, linked } from './star-lines.js';

const CW = 483, CH = 455; // 유니콘 그림(assets/sky/unicorn-*.webp · 3칸씩) 한 칸. 첫 칸이 별에 딱 겹침 (자리와 크기는 서버의 POSES 와 함께 옴)
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760], MARKS = 'farm-star-marks', GOLD = '#ffe28a';
export const MEET_NEW = [
  ['found', '잠깐만요! 별지도 어디에도 없는 별들이 떠 있어요', '어디요?'],
  ['explain', '희미한 빛줄기 가운데 진짜만 이으면 무슨 별자리인지 보일 거예요. 별마다 적힌 숫자만큼 이어 봐요', '숫자만큼요?', true],
  ['explain', '금빛 선 위로는 다른 선이 못 지나가요. 그래서 하나 이을 때마다 가로막힌 빛줄기는 끊어져 사라져요', '오호!', true],
  ['explain', '하룻밤에 세 번 틀리면 구름이 몰려와요. 첫 별은 같이 이어 볼까요?', '해 볼게요!'],
];
export const ASK_NEW = [['explain', '별마다 적힌 숫자만큼 이어 봐요. 숫자가 3이면 선도 세 개예요', '음…', true], ['explain', '금빛 선 위로는 다른 선이 못 지나가요. 빛줄기에 손을 대면 이었을 때 끊어질 선이 붉게 보여요', '알겠어요!', true]];
const TALK = {
  hello: ['오늘은 어느 별부터 이어 볼까요?', '숫자와 빛줄기 수가 같은 별이 있을까요?', '맑은 밤이네요. 이어서 볼까요?'], first: ['이 별은 숫자가 {n}인데 빛줄기도 딱 {n}개네요. 이어 볼까요?'], next: ['바로 그거예요! 그럼 다음은 어느 별일까요?'], cut: ['봤어요? 금빛 선에 막힌 빛줄기가 끊어졌어요. 그 위로는 못 지나가거든요'],
  miss: ['앗, 그 선은 아니었네요', '툭! 가짜 빛줄기였어요', '아까워라, 끊어졌어요'], last: ['등불이 하나 남았어요. 천천히 볼까요?'], cross: ['거기로 이으면 금빛 선과 엇갈려요'], full: ['그 별은 숫자만큼 다 이었어요'], none: ['이 두 별 사이엔 빛줄기가 없어요'], gone: ['거긴 가짜였잖아요. 다른 데를 볼까요?'], tangle: ['빛줄기가 겹친 데예요. 별에서 별로 끌어 볼까요?'], tap: ['빛줄기를 누르거나 별에서 별로 끌면 이어져요'],
  over: ['구름이 몰려왔어요. 내일 밤에 다시 떠오르면 또 볼까요?'], kept: ['구름이 몰려왔어요. 이은 별자리는 그대로니까 내일 밤에 이어서 볼까요?'], cloudy: ['오늘은 구름이 안 걷히겠어요. 내일 밤에 다시 볼까요?'], hint: ['길잡이별이 하나 이어 줬어요. 그럼 다음은 어디일까요?'], hinted: ['길잡이별은 하룻밤에 하나만 띄울 수 있어요. 내일 또 띄울까요?'],
  mark: ['가짜 같은 선은 오른쪽 버튼으로 지워 둘 수 있어요'], what: ['빛줄기에 손을 대 볼까요? 이으면 끊어질 선이 붉게 보여요'], half: [['뭔가 보이기 시작하는데요?', '이거 혹시… 동물일까요?'], ['이번엔 모습이 다른데요?', '이번엔 뭘 하고 있는 걸까요?', '벌써 반이나 이었어요!']], most: [['저 뾰족한 건 설마…?', '거의 다 왔어요! 이제 알 것 같아요'], ['거의 다 왔어요! 오늘은 어떤 모습일까요?', '조금만 더 이으면 보이겠어요!']],
  again: ['다시 떠올랐어요! 그런데 별 자리가 또 바뀌었네요'], night: [null, ['또 떠올랐어요! 별 자리가 그새 바뀌었네요'], ['이번엔 깨어 있을까요? 이어 볼까요?'], ['또 떠올랐어요! 별 자리가 그새 바뀌었네요'], ['오늘은 별이 유난히 밝아요. 이어 볼까요?'], ['이렇게 가까이 뜬 건 처음이에요. 이어 볼까요?']],
  woke: { // 자세마다 [짝 가운데 먼저 나왔을 때, 나중에 나왔을 때]
    sleep: ['유니콘자리였네! 그런데… 쿨쿨 자고 있어요', '어라, 도로 잠들었네요. 쿨쿨…'], yawn: ['유니콘자리였네! 하암, 졸린가 봐요', '깼어요! 하암, 아직 졸린가 봐요'], graze: ['일어났어요! 배가 고팠나 봐요', '실컷 걷더니 배가 고파졌나 봐요'], walk: ['일어났어요! 이리저리 걸어 다니네요', '다 먹었나 봐요. 이리저리 걸어 다니네요'], rear: ['앞발을 번쩍 들었어요! 신이 났나 봐요', '우리를 봤어요! 어, 어디 가려는 걸까요?'], run: ['하늘을 신나게 달리네요! 기분이 좋은가 봐요', '우리를 봤어요! 어, 어디 가려는 걸까요?'] },
  move: [null, ['어, 별들이 움직여요! 깨어난 걸까요?'], ['별들이 또 움직여요! 이번엔 일어나려나 봐요'], ['별들이 또 움직여요! 어디로 가는 걸까요?'], ['점점 이쪽으로 와요! 두 개만 더 이어 볼까요?'], ['별들이 또 움직여요! 하나만 더 이으면 될 것 같아요']], ran: ['농장 쪽으로 달려갔어요! 얼른 따라가 볼까요?'],
};
const svgStar = (x, y, r, c = '#4a2c10') => `<polygon points="${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? r * 0.36 : r * 1.12; return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`; }).join(' ')}" fill="${c}"/>`;
const svgLine = (x, y, u, v, c, w, more = '') => `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
// 왼쪽 낡은 종이: 규칙 두 가지를 그림으로 늘 보여 줌
export const rulePaper = () => `<svg viewBox="0 0 240 240"><defs><linearGradient id="sk-paper2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8ebc6"/><stop offset="1" stop-color="#e2c88f"/></linearGradient></defs>
  <path d="M5 9 L60 5 L121 8 L184 4 L235 8 L238 66 L234 128 L237 190 L233 235 L172 232 L112 237 L52 233 L6 236 L3 172 L7 112 L3 58 Z" fill="url(#sk-paper2)" stroke="#8a6335" stroke-width="2.5"/><path d="M15 17 H225 V225 H15 Z" fill="none" stroke="#b08a52" stroke-width="1.4" opacity=".7"/>
  ${svgLine(120, 62, 52, 38, '#d08a1e', 5)}${svgLine(120, 62, 186, 40, '#d08a1e', 5)}${svgLine(120, 62, 176, 88, '#a98a5c', 2, 'stroke-dasharray="2 7"')}${svgStar(52, 38, 9)}${svgStar(186, 40, 9)}${svgStar(178, 89, 7, '#a98a5c')}${svgStar(120, 62, 14)}<circle cx="103" cy="80" r="12" fill="#2f3b78" stroke="#161d45" stroke-width="2"/><text x="103" y="85.5" text-anchor="middle" class="num">2</text>
  <text x="120" y="116" text-anchor="middle">${t('숫자만큼 이어요')}</text><path d="M34 128 H206" stroke="#b08a52" stroke-width="1.2" opacity=".6"/>
  ${svgLine(66, 188, 100, 174.8, '#a98a5c', 3)}${svgLine(174, 146, 140, 159.2, '#a98a5c', 3)}${svgLine(62, 146, 178, 190, '#d08a1e', 5)}${svgStar(62, 146, 9)}${svgStar(178, 190, 9)}${svgStar(66, 188, 8, '#a98a5c')}${svgStar(174, 146, 8, '#a98a5c')}<g stroke="#e2563a" stroke-width="3.6" stroke-linecap="round"><path d="M101 166 L109 183 M139 151 L131 168"/></g>
  <text x="120" y="217" text-anchor="middle">${t('금빛 선 위로는 못 지나가요')}</text></svg>`;

// 이은 별자리 수만큼 켜지는 별
export const gains = (n, all) => Array.from({ length: all || 6 }, (_, i) => `<svg viewBox="0 0 34 34" class="${i < n ? 'on' : ''}">${svgStar(17, 17, 13, i < n ? '#ffe28a' : '#161f4a').replace('/>', ` stroke="${i < n ? '#fff6d2' : '#7f92d8'}" stroke-width="1.8" stroke-linejoin="round"/>`)}</svg>`).join('');

export function createNewStars(K) { // K: sky-board.js 의 그리기·말하기 도구
  const { $q, act, getState, sfx, say, spark, beam, star, xy, ease, wait, reduce } = K, pics = {}, tints = {}, view = () => getState().unicorn;
  let sky = null, hover = null, drag = null, mouse = null, born = 0, fin = null, snap = null, bump = null, fresh = null, tip = null, marks = new Set(), dead = new Set(), cuts = new Map(), shown = false, sides = [], fog = 0, moved = 0, told = 0, puffAt = 0;
  const dying = (w) => { // 이 선을 이으면 사라질 빛줄기: 가로지르는 것 · 숫자가 다 차는 별에 남은 것
    const [a, b] = sky.ways[w], ends = [a, b].filter((v) => linked(sky.ways, sky.on, v) + 1 >= sky.deg[v]); return sky.ways.map((_, i) => i).filter((i) => i !== w && !sky.on.includes(i) && !sky.gone.includes(i) && !dead.has(i) && (crossed(sky.pts, sky.ways[i], sky.ways[w]) || sky.ways[i].some((v) => ends.includes(v)))); };
  const meetAt = (i, w) => { const [[a, b], [c, d]] = [sky.ways[i].map(P), sky.ways[w].map(P)], q = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]), u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / q; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const key = () => sky.ways.map((w) => w.join('-')).join(), keep = () => localStorage.setItem(MARKS, JSON.stringify({ key: key(), list: [...marks] })), P = (v) => xy(sky.pts[v]), rays = (v) => sky.ways.map((_, i) => i).filter((i) => sky.ways[i].includes(v));
  const off = (i) => dead.has(i), full = (v) => linked(sky.ways, sky.on, v) >= sky.deg[v], ready = () => sky && !fin && !fog && !K.busy;
  function load() {
    const u = view(); fin = hover = drag = snap = bump = fresh = tip = null; told = 0; setGains(u); fog = u?.over ? performance.now() - 9000 : 0; sky = u?.sky ? structuredClone(u.sky) : null; born = moved = performance.now(); if (!sky) return;
    try { const m = JSON.parse(localStorage.getItem(MARKS)); marks = new Set(m?.key === key() ? m.list : []); } catch { marks = new Set(); }
    dead = new Set(sky.ways.map((_, i) => i).filter((i) => !sky.on.includes(i) && blocked(sky, sky.on, i))); cuts.clear(); shown = sky.on.length > 0;
    sides = sky.pts.map((p, v) => { // 숫자를 놓을 쪽: 빛줄기와 이웃 별에서 가장 먼 쪽
      const at = rays(v).map((i) => { const [a, b] = sky.ways[i], o = sky.pts[a === v ? b : a]; return Math.atan2(o[1] - p[1], o[0] - p[0]); }); let best = [0, -9];
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, gap = Math.min(...at.map((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))))), x = p[0] + Math.cos(a) * 0.045, y = p[1] + Math.sin(a) * 0.045, near = Math.min(...sky.pts.map((q, i) => (i === v ? 9 : Math.hypot(q[0] - x, q[1] - y)))), s = gap - (near < 0.04 ? 2 : 0); if (s > best[1]) best = [a, s]; } return best[0]; });
    lamps(sky.tries, true); count();
  }
  function lamps(n, still) { [...$q('.sk-uni .sk-tries').children].forEach((b, i) => { const no = i >= n; b.classList.toggle('snuff', no && !still && !b.classList.contains('off')); b.classList.toggle('off', no); }); }
  function setGains(u) { $q('.sk-uni .sk-gains span').innerHTML = gains(u?.step || 0, u?.steps); } // keep-scroll-ok: 스크롤 없는 별 여섯 개
  function count() { $q('.sk-uni .sk-links b').textContent = `${sky.on.length}/${sky.total}`; }
  // 처음 이을 선은 니콜라와 함께: 숫자와 빛줄기 수가 같은 별을 비춤
  function lead() { const v = sky.deg.map((_, i) => i).filter((i) => !full(i) && rays(i).filter((w) => !sky.gone.includes(w) && !off(w)).length === sky.deg[i] - linked(sky.ways, sky.on, i)).map((i) => [rays(i).filter((w) => !sky.on.includes(w) && !dead.has(w)).reduce((n, w) => n + dying(w).filter((q) => crossed(sky.pts, sky.ways[q], sky.ways[w])).length, 0), i]).sort((a, b) => b[0] - a[0])[0]?.[1]; if (v == null || sky.on.length) return say(TALK.hello); tip = v; say(TALK.first, { n: sky.deg[v] }); }

  // ---------- 그리기
  function badge(v, now, k, alpha) {
    const c = K.ctx, [x, y] = P(v), r = Math.max(10, Math.min(13, K.U * 0.0155)), d = r + 13, a = sides[v], px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, done = full(v), j = bump?.v === v ? Math.max(0, 1 - (now - bump.at) / 420) : 0;
    c.globalAlpha = alpha; c.fillStyle = done ? '#f0b63c' : '#25316e'; c.strokeStyle = done ? '#fff1b8' : '#9db4f5'; c.lineWidth = 2; c.beginPath(); c.arc(px + Math.sin(j * 18) * 5 * j, py, r * k, 0, 7); c.fill(); c.stroke(); c.fillStyle = done ? '#4a2c10' : '#fff'; c.font = `${Math.round(r * 1.32)}px ${K.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (k > 0.5) c.fillText(sky.deg[v], px + Math.sin(j * 18) * 5 * j, py + r * 0.06); c.globalAlpha = 1;
  }
  function draw(now) {
    const c = K.ctx; if (sky) {
      const age = (now - born) / 1000, p = fin ? (now - fin.t0) / 1000 : 0, show = reduce.matches ? 1 : ease((age - 0.5) / 0.7), aimed = fin ? null : drag ? wayOf(drag.a, drag.to) : hover?.w, doomed = new Set(aimed != null && aimed >= 0 && !dead.has(aimed) ? dying(aimed) : []), near = drag ? drag.a : hover?.v, fade = fin ? 1 - ease(p / 0.7) : 1;
      if (fade > 0) sky.ways.forEach(([a, b], i) => {
        if (sky.on.includes(i) || sky.gone.includes(i)) return; const no = off(i), hot = aimed === i, tipped = tip != null && sky.ways[i].includes(tip), mine = near != null && sky.ways[i].includes(near), q = marks.has(i);
        if (no) { // 막혀서 끊어지는 빛줄기: 엇갈린 자리에서 두 동강 나 제 별로 빨려 들어감
          const k = cuts.get(i), u = k ? (now - k.at) / 800 : 1; if (u >= 1) return; if (u < 0) return beam(P(a), P(b), 2, '#b9caff', 0.36 * fade); const v = ease(u), m = k.pt; for (const e of [P(a), P(b)]) beam(e, [m[0] + (e[0] - m[0]) * v, m[1] + (e[1] - m[1]) * v], 2.6, '#ff9a80', (1 - u * 0.6) * fade, '#ff6a4a'); return; }
        if (doomed.has(i)) { c.setLineDash([5, 8]); beam(P(a), P(b), 2, '#ff9a80', 0.8 * fade); return c.setLineDash([]); }
        if (q && !hot) { c.setLineDash([2, 9]); beam(P(a), P(b), 1.4, '#a9bdf5', 0.22 * show * fade); return c.setLineDash([]); }
        beam(P(a), P(b), hot ? 4 : tipped ? 3 : 2, hot ? '#fff' : tipped ? '#ffe9a8' : '#b9caff', (hot ? 0.95 : tipped ? 0.62 + 0.28 * Math.sin(now / 260) : mine ? 0.7 : 0.36) * show * fade, hot ? '#9fbcff' : null);
      });
      const lit = fin ? 1 - ease((p - 1.5) / 1.5) : 1; for (const i of sky.on) { const [a, b] = sky.ways[i], k = fresh?.w === i ? ease((now - fresh.at) / 260) : 1, A = P(fresh?.w === i && fresh.from === b ? b : a), B = P(fresh?.w === i && fresh.from === b ? a : b), q = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k], hurt = bump?.by === i && now - bump.at < 600; if (k <= 0 || lit <= 0) continue; beam(A, q, 4.6, hurt ? '#ff9a80' : '#ffdf7e', 0.95 * lit, hurt ? '#ff6a4a' : '#ffb83e'); beam(A, q, 1.5, '#fffdf0', 0.9 * lit); }
      if (snap) { const k = (now - snap.at) / 900; if (k >= 1) snap = null; else { const [A, B] = sky.ways[snap.w].map(P), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], g = Math.max(0, k - 0.18) / 0.82; for (const [e, s] of [[A, 1], [B, -1]]) { const a = g * 1.1 * s * (A[0] < B[0] ? 1 : -1), dx = m[0] - e[0], dy = m[1] - e[1], tip = [e[0] + dx * Math.cos(a) - dy * Math.sin(a), e[1] + dx * Math.sin(a) + dy * Math.cos(a) + g * g * 60]; beam([e[0], e[1] + g * g * 46], tip, 3.4, '#ff8571', (1 - g) * 0.95, '#ff5a3c'); } } }
      if (drag && mouse) { const to = drag.to != null ? P(drag.to) : mouse; c.setLineDash([4, 8]); beam(P(drag.a), to, 2.4, '#fff', 0.8); c.setLineDash([]); }
      if (tip != null && !fin) { const [x, y] = P(tip); c.strokeStyle = '#ffe9a8'; c.lineWidth = 2.4; c.globalAlpha = 0.55 + 0.35 * Math.sin(now / 260); c.beginPath(); c.arc(x, y, 24 + Math.sin(now / 300) * 2, 0, 7); c.stroke(); c.globalAlpha = 1; }
      if (fin) wake(p, now);
      const calm = fin ? 1 - ease((p - 1.5) / 1.5) : 1; sky.pts.forEach((_, v) => { const k = reduce.matches ? 1 : ease((age - v * 0.03) / 0.3), [x, y] = P(v), hot = near === v || drag?.to === v; star(x, y, 3, k * (hot ? 1.2 : 0.92) * (1 + 0.05 * Math.sin(now / 430 + v * 1.7)), full(v), calm); if (fade > 0) badge(v, now, ease((age - 0.35 - v * 0.03) / 0.25), fade); });
    }
    K.sparks(now); if (fog) K.clouds(Math.min(0.5, (now - fog) / 2600) + 0.012 * Math.sin(now / 2600));
  }
  // ---------- 이은 뒤: 별 위에 그림이 떠올라 제 몸짓을 함. 마지막엔 히히힝 하고 은빛으로 물들어 쏜살같이 마을로
  const sheet = (n) => (pics[n] ||= Object.assign(new Image(), { src: `/assets/sky/unicorn-${n}.webp` })), CRY = 4.2, BOLT = CRY + 1.72, OUT = 0.44, BACK = 1.02, HOME = BOLT + OUT + BACK; // 히힝 · 뛰쳐나감 · 화면 밖까지 · 하늘을 가로질러 마을까지 (초)
  function silver(n) { // 같은 그림의 은빛판 (한 번만 만듦)
    if (tints[n]) return tints[n]; const im = sheet(n); if (!im.naturalWidth) return null; const cv = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight }), g = cv.getContext('2d');
    g.drawImage(im, 0, 0); for (const [how, col] of [['color', '#b4c8ff'], ['soft-light', '#dfe8ff'], ['screen', '#2c3c70']]) { g.globalCompositeOperation = how; g.fillStyle = col; g.fillRect(0, 0, cv.width, cv.height); } g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); return (tints[n] = cv);
  }
  function stamp(pic, n, x, y, s, f, turn, a) { // 칸 하나를 별 위의 제 자리에
    if (!pic || a <= 0) return; const c = K.ctx, { cx, cy } = fin.art; c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(turn); c.scale(f, 1); c.imageSmoothingQuality = 'high'; c.drawImage(pic, n % 3 * CW, Math.floor(n / 3) * CH, CW, CH, -cx * s, -cy * s, CW * s, CH * s); c.restore();
  }
  const halo = (x, y, r, col, a) => { const c = K.ctx, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.5, `rgba(${col},${a * 0.38})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const REAR = [[0, 0.4], [1, 0.17], [0, 0.15], [2, 0.17], [1, 0.17], [0, 0.18], [2, 0.17], [1, 0.17], [0, 0.22], [3, 0.13], [5, 9]]; // [칸, 몇 초]
  const MOVES = { // q: 다 떠오른 뒤 몇 초 · far: 화면 밖까지의 길이 → [칸, 앞으로 나간 길이(그림 px)]
    sleep: (q) => [[0, 1, 2, 1][Math.floor(Math.max(0, q) / 0.85) % 4], 0], yawn: (q) => { const e = Math.max(0, q) % 7; return [e < 2 ? 0 : e < 2.3 || e > 6.7 ? 1 : 2, 0]; }, graze: (q) => [q < 0 ? 0 : [0, 1, 2, 1, 0, 0][Math.floor(q / 0.36) % 6], 0],
    walk: (q) => (q < 0.5 ? [0, 0] : q < 1.14 ? [1 + Math.floor((q - 0.5) / 0.16), (q - 0.5) / 0.64 * 96] : [q % 4 < 0.16 ? 6 : 5, 96]),
    rear: (q) => { let r = q; for (const [i, d] of REAR) { if (r < d) return [i, 0]; r -= d; } return [5, 0]; },
    run: (q, far) => { const go = q < 0.3 ? 0 : q < 1 ? far * ((q - 0.3) / 0.7) ** 1.7 : q < 1.3 ? -far : -far * Math.max(0, 1 - (q - 1.3) / 1.3) ** 2; return [((Math.floor(go / 80) % 6) + 6) % 6, go]; }, // 옆으로 뛰쳐나갔다가 반대쪽에서 돌아와 제자리로
  };
  // 달리는 길: 옆으로 뛰쳐나갔다가, 멀리 작아진 채 왼쪽 끝에서 하늘을 가로질러 마을로 내리꽂힘 → { x, y, s: 배율, f: 보는 쪽, turn }
  function road(t) {
    const f = fin.art.flip ? -1 : 1, [x0, y0] = xy([0.8, 0.5]), U = K.U, half = fin.art.k * U * CW * 0.62, edge = f > 0 ? K.W + half : -half;
    if (t < OUT) { const u = Math.max(0, t / OUT), e = u ** 1.7; return { x: x0 + (edge - x0) * e, y: y0 - U * 0.05 * e, s: 1 + 0.16 * e, f, turn: -f * 0.07 * Math.sin(u * Math.PI) }; }
    const e = Math.min(1, (t - OUT) / BACK), i = 1 - e, [bx, by] = K.town, ax = -110, ay = K.H * 0.36, mx = bx * 0.8, my = -K.H * 0.06, dx = 2 * i * (mx - ax) + 2 * e * (bx - mx), dy = 2 * i * (my - ay) + 2 * e * (by - my);
    return { x: i * i * ax + 2 * i * e * mx + e * e * bx, y: i * i * ay + 2 * i * e * my + e * e * by, s: 0.36 - 0.29 * e, f: 1, turn: Math.max(-0.5, Math.min(1.05, Math.atan2(dy, dx))) };
  }
  function streak(t) { // 지나간 자리에 남는 은빛 갈기: 끝으로 갈수록 가늘어지는 띠 여러 가닥
    const c = K.ctx, n = 26, span = 0.36, H0 = CH * fin.art.k * K.U, lo = t > OUT ? OUT : 0, hi = t > OUT ? OUT + BACK : OUT; for (const [from, to] of t > OUT && t < OUT + span ? [[0, OUT], [lo, hi]] : [[lo, hi]]) {
      const P = []; for (let i = 0; i <= n; i++) { const z = t - i / n * span; if (z >= from && z <= to) P.push([road(to === OUT ? Math.min(z, OUT - 1e-4) : Math.max(z, from + 1e-4)), 1 - i / n]); } if (P.length < 2) continue;
      c.save(); c.globalCompositeOperation = 'lighter'; for (let j = 0; j < 15; j++) { // 가닥마다 높이·굵기·길이가 다르고, 앞뒤 끝이 모두 가늘게 빠짐
        const r = (m) => Math.abs(Math.sin(j * 12.9898 + m * 78.233) * 43758.5453) % 1, off = ((j + r(1) * 0.8) / 15 - 0.42) * 0.62 * H0, thick = H0 * (0.004 + 0.011 * r(2) ** 2), far = 0.5 + 0.5 * r(3), L = P.filter(([, k]) => 1 - k <= far); if (L.length < 3) continue; const up = [], down = [];
        L.forEach(([q, k], n) => { const u = n / (L.length - 1), nx = -Math.sin(q.turn * q.f) * q.f, ny = Math.cos(q.turn), w = thick * q.s * Math.min(1, u * 5 + 0.04) * (1 - u) ** 0.8, y = q.s * (off * (0.7 + 0.3 * k) + Math.sin(u * 5 + j * 2 + t * 15) * H0 * 0.007 * u); up.push([q.x + nx * (y - w), q.y + ny * (y - w)]); down.push([q.x + nx * (y + w), q.y + ny * (y + w)]); });
        const [A, B] = [L[0][0], L.at(-1)[0]], g = c.createLinearGradient(A.x, A.y, B.x, B.y), col = ['255,255,255', '207,220,255', '169,192,255', '255,217,240', '191,228,255'][j % 5], a = P[0][1] * (0.55 + 0.45 * r(4)); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.14, `rgba(${col},${a})`); g.addColorStop(0.5, `rgba(${col},${a * 0.5})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); up.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); down.reverse().forEach((q) => c.lineTo(...q)); c.closePath(); c.fill(); }
      c.restore(); }
  }
  function wake(p, now) {
    const { pose, flip, k } = fin.art, main = sheet(pose), at = p - 1; if (at < 0 || !main.complete || !main.naturalWidth) return; const U = K.U, f = flip ? -1 : 1, s = k * U, [x0, y0] = xy([0.8, 0.5]), show = ease(at / 1.3);
    if (!fin.last) { const [n, go] = MOVES[pose](p - 2.5, (K.W * 0.75 + CW * s) / s), x = x0 + f * go * s, a = show * (fin.bye ? 1 - ease((now - fin.bye) / 600) : 1); halo(x, y0, U * 0.62, '236,206,255', 0.24 * a); return stamp(main, n, x, y0, s, f, 0, a); }
    const still = reduce.matches; if (p < CRY || still) { const a = show * (still ? 1 - ease((p - CRY) / 0.8) : 1); halo(x0, y0, U * 0.62, '236,206,255', 0.24 * a); return stamp(main, 0, x0, y0, s, f, 0, a); }
    const t = p - BOLT, rear = sheet('rear'), glow = ease((p - CRY - 0.35) / 1); // glow: 은빛으로 물드는 정도
    if (t < 0) { // 히히힝: 앞발을 들고 허우적 → 내려딛고 움츠림
      const q = p - CRY, seq = pose === 'run' ? [[5, 0.13], [4, 0.12]] : [], list = [...seq, [0, 0.17], [1, 0.15], [0, 0.13], [2, 0.15], [1, 0.15], [0, 0.17], [3, 0.12], [5, 9]]; let r = q, n = 0; for (const [i, d] of list) { n = i; if (r < d) break; r -= d; }
      const low = ease((t + 0.34) / 0.3), x = x0 - f * U * 0.045 * low + (glow > 0.4 ? Math.sin(now / 17) * 1.6 : 0), y = y0 + U * 0.012 * low; halo(x, y, U * (0.62 + 0.1 * glow), glow > 0.5 ? '200,216,255' : '236,206,255', 0.24 + 0.36 * glow); stamp(rear, n, x, y, s, f, f * 0.05 * low, 1); stamp(silver('rear'), n, x, y, s, f, f * 0.05 * low, glow);
      if (glow > 0.1 && now - puffAt > 20) { puffAt = now; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, d = U * (0.16 + Math.random() * 0.26); K.bits.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.8, vx: -Math.cos(a) * d * 1.3, vy: -Math.sin(a) * d, g: 0, r: 1.4 + Math.random() * 2.4, c: ['#fff', '#cfdcff', '#e6ecff'][i], at: now, dur: 520 }); } } return; }
    streak(t); if (t >= OUT + BACK) { const q = (t - OUT - BACK) / 0.9, e = road(9); if (q < 1) { const c = K.ctx; c.save(); c.globalCompositeOperation = 'lighter'; halo(e.x, e.y, U * 0.2 * (0.4 + q), '214,226,255', 0.9 * (1 - q)); c.strokeStyle = '#e6ecff'; c.globalAlpha = (1 - q) * 0.8; c.lineWidth = 3 * (1 - q) + 0.5; c.beginPath(); c.ellipse(e.x, e.y, U * 0.17 * ease(q), U * 0.05 * ease(q), 0, 0, 7); c.stroke(); c.restore(); } return; }
    const run = silver('run'), leg = (z) => Math.floor(Math.max(0, z) / 0.05) % 6; K.ctx.save(); K.ctx.globalCompositeOperation = 'lighter'; { const e = road(t); halo(e.x, e.y, U * 0.62 * Math.max(0.24, e.s), '196,214,255', 0.6); } K.ctx.restore();
    for (let i = 4; i >= 0; i--) { const z = t - i * 0.024; if (z < 0 || (z > OUT) !== (t > OUT)) continue; const e = road(z); stamp(run, leg(z), e.x, e.y, s * e.s, e.f, e.turn, i ? 0.3 - i * 0.055 : 1); }
    if (now - puffAt > 12) { puffAt = now; const e = road(t); for (let i = 0; i < 5; i++) K.bits.push({ x: e.x - e.f * Math.random() * 0.4 * U * e.s, y: e.y + (Math.random() - 0.4) * 0.5 * U * e.s, vx: -e.f * 40 * Math.random(), vy: 10 + Math.random() * 34, g: 30, r: 1.2 + Math.random() * 2.8 * Math.max(0.4, e.s), c: ['#fff', '#cfdcff', '#e6ecff', '#ffd9f0', '#a9c0ff'][i], at: now, dur: 500 + Math.random() * 700 }); }
  }

  // ---------- 잇기
  const starAt = ([x, y], r = 20) => { let best = null, d = r; sky.pts.forEach((_, i) => { const [a, b] = P(i), q = Math.hypot(a - x, b - y); if (q < d) { d = q; best = i; } }); return best; };
  function wayAt([x, y]) { // 가까운 빛줄기 { w } · 두 줄기가 겹쳐 어느 쪽인지 모르면 { tangle }
    const L = []; sky.ways.forEach(([a, b], i) => { if (sky.on.includes(i) || sky.gone.includes(i) || off(i)) return; const [p, q] = [P(a), P(b)], dx = q[0] - p[0], dy = q[1] - p[1], u = ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy); if (u < 0.08 || u > 0.92) return; L.push([Math.hypot(x - p[0] - u * dx, y - p[1] - u * dy), i]); }); L.sort((m, n) => m[0] - n[0]);
    return !L.length || L[0][0] > 13 ? null : L[1] && L[1][0] - L[0][0] < 2.5 ? { tangle: true } : { w: L[0][1] };
  }
  function move(p) { mouse = p; if (!ready()) { hover = null; return ''; } if (drag) { const v = starAt(p, 34); drag.to = v === drag.a ? null : v; drag.far ||= Math.hypot(p[0] - drag.x, p[1] - drag.y) > 10; return 'grabbing'; } const v = starAt(p); hover = v != null ? { v } : wayAt(p); return v != null ? 'grab' : hover?.w != null ? 'pointer' : ''; }
  function press(p) { if (fin && !fin.last && performance.now() - fin.t0 > 3600) return void onward(); if (!ready()) return; moved = performance.now(); const v = starAt(p); if (v != null) { drag = { a: v, to: null, x: p[0], y: p[1] }; return; } const h = wayAt(p); if (h?.tangle) return say(TALK.tangle); if (h) void link(h.w); }
  const wayOf = (a, b) => (b == null ? null : sky.ways.findIndex((q) => q.includes(a) && q.includes(b)));
  function release() {
    if (!drag) return; const { a, to, far } = drag; drag = null; if (!ready()) return; if (to == null) return void (far || say(TALK.tap)); const w = wayOf(a, to); if (w < 0) return say(TALK.none); if (sky.on.includes(w)) return; if (sky.gone.includes(w)) return say(TALK.gone); void link(w, a);
  }
  function mark(p) { if (!ready()) return; const w = wayAt(p)?.w; if (w == null) return; marks.has(w) ? marks.delete(w) : marks.add(w); told = Math.max(told, 1); sfx.tok?.(); keep(); }
  const tone = (n, delay = 0) => sfx.play?.(delay, (q) => { sfx.tone(q, { type: 'triangle', from: NOTES[n % NOTES.length], dur: 0.45, gain: 0.11, attack: 0.003 }); });
  async function link(w, from) {
    const no = blocked(sky, sky.on, w), now = performance.now(); if (no) { bump = { at: now, ...(no.by != null ? { by: no.by } : { v: no.full }) }; sfx.tok?.(); return say(no.by != null ? TALK.cross : TALK.full); }
    const me = K.turn; K.hold(1); const r = await act({ type: 'unicornLink', w }).catch(() => null); if (me !== K.turn) return; K.hold(-1); if (!r?.ok) return; hover = null; marks.delete(w); keep(); if (r.did === 'miss' || r.did === 'over') return miss(w, r.did === 'over'); joined(w, from, r);
  }
  function joined(w, from, r, by) {
    const [a, b] = sky.ways[w], lost = dying(w), now = performance.now(); lost.forEach((i) => { const x = crossed(sky.pts, sky.ways[i], sky.ways[w]); dead.add(i); marks.delete(i); cuts.set(i, { at: now + (x ? 240 : 420), pt: x ? meetAt(i, w) : P(sky.ways[i].find((v) => v === a || v === b)), x }); }); const crossing = lost.filter((i) => cuts.get(i).x); crossing.forEach((i) => setTimeout(() => sky && spark(...cuts.get(i)?.pt || P(a), 6, ['#ffb59f', '#ffe0d5']), 240)); if (crossing.length) sfx.tok?.(1.4); fresh = { w, from: from ?? a, at: now }; sky.on.push(w); count(); tone(sky.on.length - 1); for (const v of [a, b]) spark(...P(v), full(v) ? 16 : 7); if (full(a) || full(b)) tone(sky.on.length + 1, 0.12); if (r.did !== 'on') return finish(r); const n = sky.on.length, late = view()?.step ? 1 : 0;
    const tell = !shown && crossing.length; if (tell) { shown = true; say(TALK.cut); } if (tip != null) { if (!full(tip)) return; tip = null; if (tell) { const me = K.turn; setTimeout(() => me === K.turn && sky.on.length === n && say(TALK.next), 4500); return; } return say(TALK.next); } if (tell) return; if (by) return say(TALK.hint); if (n === Math.round(sky.total * 0.5)) say(TALK.half[late]); else if (n === sky.total - 4) say(TALK.most[late]);
  }
  async function miss(w, over) {
    const me = K.turn, [A, B] = sky.ways[w].map(P); snap = { w, at: performance.now() }; sky.gone.push(w); sky.tries -= 1; sfx.tok?.(); sfx.snap?.(); spark((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 14, ['#ff9a80', '#ffd0c0']); lamps(sky.tries); if (!over) return say(sky.tries === 1 ? TALK.last : TALK.miss);
    K.hold(1); await wait(900); if (me !== K.turn) return; K.hold(-1); fog = performance.now(); sfx.gale?.(1.6); say(view()?.step ? TALK.kept : TALK.over); K.refresh();
  }
  async function hint(b) { // ⭐ 길잡이별
    if (!ready() || K.comets.length) return; const n = getState().stars?.hint || 0, no = (x) => { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx.tok?.(); say(x); }; moved = performance.now(); if (view()?.hinted) return no(TALK.hinted); if (!n) return no(['별똥별을 주우면 길잡이별이 돼요']);
    const me = K.turn; K.hold(1); const r = await act({ type: 'unicornHint' }).catch(() => null); if (me !== K.turn) return; if (!r?.ok) return K.hold(-1); const [A, B] = sky.ways[r.way].map(P), box = b.querySelector('i').getBoundingClientRect(), c = { a: [box.left + box.width / 2, box.top + box.height / 2], b: A, at: performance.now(), dur: reduce.matches ? 1 : 820 }; K.comets.push(c); sfx.whoosh?.(1.3); await wait(c.dur); if (me !== K.turn) return; K.comets.splice(K.comets.indexOf(c), 1); K.hold(-1);
    sfx.shine?.(); spark(...A, 20, ['#c9f3ff', '#fff', '#ffe9a8']); spark(...B, 12); tip = null; marks.delete(r.way); joined(r.way, sky.ways[r.way][0], r, true);
  }
  function finish(r) {
    const me = K.turn, on = (ms, f) => setTimeout(() => me === K.turn && f(), ms), last = r.did === 'done', N = view()?.steps || 6, step = last ? N : view()?.step || 1; fin = { t0: performance.now(), art: r.art, last, step }; tip = drag = hover = null; localStorage.removeItem(MARKS); sheet(r.art.pose); if (last) { sheet('rear'); sheet('run'); } K.refresh(); for (let i = 0; i < 10; i++) tone(i, 0.1 + i * 0.07); sky.pts.forEach((_, v) => on(v * 40, () => spark(...P(v), 6)));
    const box = $q('.sk-name'); on(1000, () => sfx.whoosh?.(0.7));
    on(2300, () => { box.hidden = false; box.innerHTML = `<b>${t('유니콘자리')}</b><span class="sk-gains">${gains(step, N)}</span>`; box.classList.add('pop', 'side'); (sfx.bless || sfx.tada)?.call(sfx); say([TALK.woke[r.art.pose][(step + 1) % 2]]); }); // keep-scroll-ok: 스크롤 없는 이름표
    if (!last) return on(6600, onward);
    on(CRY * 1000 - 300, () => { silver('rear'); silver('run'); }); on(CRY * 1000, () => K.neigh?.()); on(BOLT * 1000 - 60, () => { box.hidden = true; sfx.whoosh?.(1.2); }); on((BOLT + OUT) * 1000, () => sfx.whoosh?.(0.8)); on(HOME * 1000, () => { const e = road(9); spark(e.x, e.y, 34, ['#fff', '#cfdcff', '#e6ecff']); sfx.shine?.(); }); on(HOME * 1000 + 900, () => { fin.home = true; K.refresh(); say(TALK.ran); });
  }
  async function onward() { // 그림이 스러지고 별들이 다음 자리로 (그림을 다 봤으면 눌러서 먼저 넘어가도 됨)
    if (!fin || fin.last || fin.bye) return; const me = K.turn, n = fin.step; fin.bye = performance.now(); $q('.sk-name').hidden = true; sfx.whoosh?.(0.7); K.hold(1); await Promise.all([act({ type: 'unicornOpen' }).catch(() => null), wait(650)]); if (me !== K.turn) return; K.hold(-1); load(); K.refresh(); say(TALK.move[n]);
  }
  function idle(now) { if (!ready() || tip != null || told > 2 || now - moved < 45000) return; moved = now; told++; if (told === 1) return say(TALK.mark); if (told === 2 && getState().stars?.hint && !view()?.hinted) { $q('.sk-pocket').classList.add('beckon'); return say(['막혔으면 길잡이별을 하나 띄워 볼까요?']); } say(TALK.what); }
  const reset = () => { sky = fin = hover = drag = snap = bump = fresh = tip = null; fog = 0; };
  return { load, lead, draw, move, press, release, mark, hint, idle, reset, hello: (fresh) => { const u = view(), n = u?.step || 0; say(fog ? TALK.cloudy : fresh && u.again ? TALK.again : fresh && TALK.night[n] || TALK.hello); }, get aim() { return hover?.v != null ? P(hover.v) : null; }, get hot() { return !!(snap || drag || fin && !fin.home || fog && performance.now() - fog < 2600 || fresh && performance.now() - fresh.at < 1300 || bump && performance.now() - bump.at < 700); }, get fin() { return fin; }, get cloudy() { return !!fog; } };
}
