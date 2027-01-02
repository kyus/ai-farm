// 🧙 태공도사: 낚시터에 앉아 곧은 바늘로 낚시하는(그래서 한 마리도 못 낚은) 도사. 농장에서는 낚시터와 한 몸이라 누르면 낚시 창이 열리고, 낚시 창에서는 처음 · 놓쳤을 때 · 물의 주인 앞에서만 말함
import { t as word } from './i18n.js';

// ---- 하는 말 (낚시 창). 놓친 까닭마다 첫 줄이 가장 쉬운 말이고, 되풀이되면 다음 줄로 ----
export const MEET = [['hello', '어서 오게. 나는 태공도사일세', '안녕하세요'], ['teach', '마침 붕어 한 마리가 놀러 왔군. 같이 낚아 보세', '좋아요']];
export const HELLO = [['hello', '반갑네, 태공도사일세. 여기 앉아서 구경 좀 하겠네', '편히 계세요']]; // 낚시를 이미 배운 사람에게 한 번
export const TIPS = {
  run: ['꼬리로 물을 차거든 손을 떼게. 실컷 달리면 제풀에 지치지', '달아날 땐 손을 떼게. 가겠다는 놈은 못 말린다네'],
  jump: ['거품이 올라오면 손을 떼게. 곧 뛴다는 신호일세', '뛰어오를 땐 손을 떼고 구경하게. 그것도 재미라네'],
  dive: ['줄이 빨개지기 전에 잠깐씩 손을 떼게', '팽팽한 줄은 오래 못 가네. 빨개지거든 한숨 놓게'],
  mud: ['흙탕물이 번지면 꾹 당기게. 놓으면 바닥까지 간다네', '파고들 땐 놓지 말고 버티게. 먼저 놓는 쪽이 진다네'],
  slack: ['물고기가 잠잠할 땐 꾹 감게. 가만있는 건 내가 하겠네', '잠잠할 때가 감을 때라네. 쉬는 건 낚고 나서 하게'],
  late: ['찌가 쑥 들어가면 바로 누르게. 녀석들은 식사가 빠르다네', '쑥 하면 바로 누르게. 한 박자면 미끼만 먹고 간다네'],
  early: ['톡톡은 맛만 보는 걸세. 쑥 들어갈 때까지 참게', '쑥 들어갈 때까지 참게. 참는 건 내가 좀 안다네'],
};
export const HUSH = ['쉿… 물의 주인일세. 몸짓 차례를 외워야 이긴다네', '쉿… 숨소리도 줄이게', '쉿… 저 그림자 좀 보게']; // 첫 줄은 주인을 처음 만난 날만
export const WHY_BACK = '물의 주인은 물로 돌려보내는 법일세. 그래야 물이 마르지 않는다네';
export const DONE = ['훌륭하네! 나는 육십 년째 한 마리도 못 낚았는데', '또 낚았구먼! 비결 좀 알려 주게'];
export const EMPTY = ['괜찮네. 내 바구니는 육십 년째 비어 있다네', '빈 바구니가 가벼워서 좋지 않은가'];

// 하루에 처음 낚시 창을 열 때 한마디. 셋째 칸은 그때만 하는 말 (night·morning·winter)
export const DAILY = [
  ['hello', '왔는가! 나는 세월을 낚는 중이라네. 이놈이 제일 크지'],
  ['hello', '이 밤에 왔는가! 물에 잠긴 별은 나도 한번 낚아 보고 싶구먼', 'night'],
  ['needle', '또 왔구먼! 바늘이 왜 곧냐고? 급한 물고기는 사양하려고 그러네'],
  ['hello', '추운데 왔는가! 물이 얼어도 나는 상관없네. 원래 안 물거든', 'winter'],
  ['needle', '어서 오게. 이건 빈 바구니가 아니라 비워 둔 바구니일세'],
  ['hello', '일찍 왔구먼! 나는 어제부터 앉아 있었다네', 'morning'],
  ['hello', '어서 오게. 물고기들이 나만 보면 인사하고 간다네'],
  ['needle', '왔는가! 못 낚는 게 아니라 안 낚는… 아닐세, 못 낚는 게 맞네'],
];
export const NO_BAIT = '미끼가 떨어졌다고? 나는 처음부터 없었다네';
// 지난번 다음 말부터 차례로, 지금에 안 맞는 말은 건너뜀
export const nextDaily = (last, now) => { for (let k = 1; k <= DAILY.length; k++) { const n = (last + k) % DAILY.length; if (!DAILY[n][2] || now.includes(DAILY[n][2])) return n; } return 0; };

// ---- 낚시 창에서 말하기. host 가운데에 크게 나와 한마디씩(누르면 다음) · side 왼쪽 아래에 잠깐 나왔다 들어감(누르기를 막지 않음) ----
const face = (pose) => `/assets/portraits/taegong-${pose}.webp`;
export const faceRow = (pose, line) => `<div class="fb-word"><img src="${face(pose)}" alt=""><p>${word(line)}</p></div>`;
export function createSage(host, side) {
  let step = null, turn = 0, timer = 0, since = 0, least = 0; const seen = {};
  host.innerHTML = `<img alt=""><div class="fb-talk"><b>${word('태공도사')}</b><p></p><button class="fb-sign"></button></div>`; side.innerHTML = '<p></p><img alt="">'; host.onclick = () => step?.(true);
  const hide = () => { clearTimeout(timer); timer = 0; if (side.hidden) return; side.classList.add('out'); timer = setTimeout(() => { side.hidden = true; }, 260); };
  const stand = (pose, line = '') => { clearTimeout(timer); const im = side.querySelector('img'), p = side.querySelector('p'); if (im.getAttribute('src') !== face(pose)) im.src = face(pose); p.hidden = !line; p.textContent = line && word(line); side.hidden = false; side.classList.remove('out', 'pop'); void side.offsetWidth; side.classList.add('pop'); since = performance.now(); };
  return {
    get talking() { return !host.hidden; }, next: () => step?.(true), stand, hide,
    async meet(list) { // 끝까지 들었으면 true
      const me = ++turn; side.hidden = true; for (const [pose] of list) new Image().src = face(pose); host.hidden = false;
      for (const [pose, line, btn] of list) { const im = host.querySelector('img'); im.src = face(pose); await im.decode().catch(() => null); if (me !== turn) return false; host.querySelector('p').textContent = word(line); host.querySelector('button').textContent = word(btn); host.classList.remove('pop'); void host.offsetWidth; host.classList.add('pop'); await new Promise((r) => { step = r; }); if (me !== turn) return false; }
      step = null; host.hidden = true; return true;
    },
    say(pose, line, hold = 900) { stand(pose, line); least = hold; timer = setTimeout(hide, 2200 + word(line).length * 70); },
    tip(key) { const all = TIPS[key]; if (all) this.say('miss', all[(seen[key] = (seen[key] ?? -1) + 1) % all.length]); },
    done: () => { if (timer && performance.now() - since > least) hide(); }, // 다시 던지면 물러남
    off() { turn++; step?.(false); step = null; clearTimeout(timer); timer = 0; host.hidden = side.hidden = true; },
  };
}

// ---- 농장: 부두 위에 앉은 모습. 그림 taegong-sit.webp = 칸 234×255, 멍석 아래 가운데가 (130,252) ----
const CW = 234, CH = 255, AX = 130, AY = 252, K = 0.09, ART = 64 / 704; // K: 그림 → 농장 (키 22)
const FISH = 0, BEARD = 1, NAP = 2, PULL = 3, WAVE = 4, BACK = 5, BACK_PULL = 6, BASKET = 7;
const TIP = [[-126, -174], [-125, -189], [-126, -119], [-101, -249], [-111, -231], [-107, -187], [-103, -249]]; // 낚싯대 끝 (멍석 아래 가운데에서)
// 앉을 자리 (뒤집지 않은 부두 그림의 점): 바로 앞 칸(wet)에 물이 있는 첫 자리, 없으면 같은 쪽 옆 칸(or)이라도 물인 자리. m 은 그림을 뒤집는지, line 은 줄 길이, front 는 그보다 앞에 놓인 부두 물건
const SEATS = [
  { wet: [2, 0], or: [2, 1], at: [572, 335], m: -1, line: 14, basket: [462, 246], front: ['pail'] },
  { wet: [0, 2], or: [1, 2], at: [123, 340], m: 1, line: 14, basket: [262, 222] },
  { wet: [1, -1], at: [519, 299], m: -1, back: true, line: 7, basket: [630, 318], front: ['stool', 'pail'] },
  { wet: [0, -1], at: [375, 236], m: -1, back: true, line: 7, basket: [478, 262] },
  { wet: [-1, 0], or: [-1, 1], at: [334, 232], m: 1, back: true, line: 7, basket: [438, 250] },
];
const THINGS = { // 부두 그림 속 물건의 테두리
  stool: [[289, 284], [300, 277], [322, 278], [358, 258], [361, 247], [372, 245], [440, 277], [452, 283], [453, 295], [440, 300], [410, 345], [330, 350], [300, 300]],
  pail: [[458, 318], [462, 308], [480, 302], [515, 301], [523, 299], [532, 308], [535, 320], [537, 350], [529, 392], [466, 392], [464, 335]],
};
const mix = (a, b, u) => a + (b - a) * u, ease = (u) => u * u * (3 - 2 * u), rnd = (a, b) => a + Math.random() * (b - a);
export class Taegong {
  constructor(sc) { this.sc = sc; this.img = Object.assign(new Image(), { src: '/assets/props/taegong-sit.webp' }); this.pose = this.was = null; this.u = 1; this.next = rnd(5, 9); }
  // 물이 있는 쪽 (뒤집은 부두는 i·j 가 바뀐 그림)
  seat(d) { const wet = (q) => q && this.sc.wetAt(d.i + q[d.flip ? 1 : 0], d.j + q[d.flip ? 0 : 1]); return SEATS.find((s) => wet(s.wet)) || SEATS.find((s) => wet(s.or)) || SEATS[0]; }
  turn(pose, left = 0) { if (pose !== this.pose) { this.was = this.pose ?? pose; this.pose = pose; this.u = 0; } this.left = left; }
  // 평소엔 낚시, 이따금 수염을 쓰다듬거나 빈 바늘을 들어 보거나 손을 흔듦. 밤에는 삿갓을 눌러쓰고 졺
  think(s, dt, night) {
    const home = night ? NAP : s.back ? BACK : FISH; if (this.pose == null) { this.pose = this.was = home; this.u = 1; } if (this.left > 0 && (this.left -= dt) <= 0 || !this.left && this.pose !== home) this.turn(home);
    if (this.left > 0 || night || (this.next -= dt) > 0) return; this.next = rnd(9, 18); const r = Math.random(); if (r < 0.35) this.turn(BEARD, rnd(3, 4.5)); else if (r < 0.55) this.turn(WAVE, 2.6); else this.turn(s.back ? BACK_PULL : PULL, 2.8);
  }
  // 부두 그림 위의 자리: 앉은 곳(x,y) · 바구니(bx,by)
  place(d, x, y) { const sp = this.sc.sp['fishing-pier']; if (!sp || !this.img.complete || !this.img.naturalWidth) return null; const s = this.seat(d), f = d.flip ? -1 : 1, X = (a) => x + f * (a * ART - sp.ax), Y = (b) => y - sp.ay + b * ART; return { s, f, sp, m: s.m * f, x: X(s.at[0]), y: Y(s.at[1]), bx: X(s.basket[0]), by: Y(s.basket[1]) }; }
  draw(d, x, y, draw, base, night) {
    const sc = this.sc, p = this.place(d, x, y); if (!p) return;
    const dt = Math.min(0.05, Math.max(0, sc.t - (this.last ?? sc.t))); this.last = sc.t;
    this.think(p.s, dt, night); this.u = Math.min(1, this.u + dt / 0.3); this.swing(p.s, p.m, p.x, p.y, dt);
    draw.push({ base: base + 0.011, f: () => this.paint(p, x, y) });
    if (this.pose === NAP && this.u === 1 && !sc.edit) draw.push({ base: 1e9, f: () => sc.drawZzz(p.x, p.y - 13, { dir: p.m, ph: 0.4, kind: 'taegong' }) });
  }
  paint(p, x, y) { this.body(p.m, p.x, p.y, p.bx, p.by); if (p.s.front) this.front(p.sp, p.s.front, x, y, p.f); this.line(); }
  // 꾸미기에서 들고 있거나 고른 부두 위에 (멈춘 모습)
  still(d, x, y) { const p = this.place(d, x, y); if (!p) return; if (this.pose == null) this.pose = this.was = p.s.back ? BACK : FISH; if (this.pose === FISH || this.pose === BACK) this.pose = this.was = p.s.back ? BACK : FISH; this.pin = null; this.swing(p.s, p.m, p.x, p.y, 0); this.paint(p, x, y); }
  on(d, x, y, px, py) { const p = this.place(d, x, y); return !!p && Math.abs(px - p.x) < 7 && py > p.y - 22 && py < p.y + 1; }
  cell(c, n, x, y, m, sq = 1, k = 1) { c.save(); c.translate(x, y); c.scale(m * K, K * sq * k); c.drawImage(this.img, (n % 4) * CW, (n >> 2) * CH, CW, CH, -AX, -AY, CW, CH); c.restore(); }
  body(m, x, y, bx, by) {
    const c = this.sc.ctx, t = this.sc.t, e = ease(this.u), a0 = c.globalAlpha, br = 1 + Math.sin(t * (this.pose === NAP ? 1.3 : 1.9)) * 0.008; c.fillStyle = 'rgba(60,34,14,.22)'; for (const [px, py, r] of [[x + 0.6, y - 2.4, 8], [bx + 0.5, by - 1, 3.4]]) { c.beginPath(); c.ellipse(px, py, r, r * 0.36, 0, 0, 7); c.fill(); }
    this.cell(c, BASKET, bx, by, m * 0.62, 1, 0.62); if (e < 1) this.cell(c, this.was, x, y, m, br); c.globalAlpha = a0 * e; this.cell(c, this.pose, x, y, m, br); c.globalAlpha = a0;
  }
  front(sp, names, x, y, f) { const c = this.sc.ctx; c.save(); c.translate(x, y); c.scale(f * ART, ART); c.translate(-sp.ax / ART, -sp.ay / ART); c.beginPath(); for (const n of names) { THINGS[n].forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); } c.clip(); c.scale(1 / ART, 1 / ART); c.translate(sp.ax, sp.ay); this.sc.drawSprite('fishing-pier', 0, 0, false); c.restore(); }
  // 낚싯줄: 대 끝에 매달려 바람에 흔들리는 추. 곧은 바늘은 물에 닿지 않고 물 위에 떠 있음
  swing(s, m, x, y, dt) {
    const e = ease(this.u), a = TIP[this.was], b = TIP[this.pose], tx = x + m * K * mix(a[0], b[0], e), ty = y + K * mix(a[1], b[1], e), up = this.pose === PULL || this.pose === BACK_PULL, L = this.pose === NAP ? Math.min(7, s.line) : up ? 9 : s.back && this.pose !== BACK ? 8 : s.line; this.len = this.len == null ? L : this.len + (L - this.len) * Math.min(1, dt * 4);
    const n = (this.pin ||= { x: tx, y: ty + this.len, px: tx, py: ty + this.len }); if (Math.hypot(n.x - tx, n.y - ty) > 60) Object.assign(n, { x: tx, px: tx, y: ty + this.len, py: ty + this.len });
    if (dt > 0) { const t = this.sc.t, w = Math.sin(t * 0.9) * 5 + Math.sin(t * 2.3 + 1) * 3, vx = (n.x - n.px) * 0.985, vy = (n.y - n.py) * 0.985; n.px = n.x; n.py = n.y; n.x += vx + w * dt * dt * 6; n.y += vy + 130 * dt * dt; const q = Math.hypot(n.x - tx, n.y - ty) || 1; n.x = tx + (n.x - tx) / q * this.len; n.y = ty + (n.y - ty) / q * this.len; }
    this.tip = { x: tx, y: ty };
  }
  line() {
    const c = this.sc.ctx, { x, y } = this.tip, n = this.pin, a = Math.atan2(n.x - x, n.y - y), nx = Math.sin(a), ny = Math.cos(a); c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(70,62,54,.75)'; c.lineWidth = 0.28; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + nx * this.len * 0.5 - (n.x - n.px) * 2, y + ny * this.len * 0.5, n.x, n.y); c.stroke();
    c.strokeStyle = '#4b4f58'; c.lineWidth = 0.66; c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(n.x + nx * 2.3, n.y + ny * 2.3); c.stroke(); c.strokeStyle = '#dfe6ec'; c.lineWidth = 0.32; c.stroke(); c.restore();
  }
}
