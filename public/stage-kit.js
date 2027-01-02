// 🗺️ 원정 화면의 그림 도구: 전투(battle.js)와 동굴 길(adventure.js)이 함께 씀. 화면은 1280×720 캔버스 하나, HTML 없음.
export const W = 1280, H = 720, TAU = Math.PI * 2;
export const INK = '#2a190d';
const TALL = /^(cat|otter|panda)/; // 시트 칸 위가 비어(꼬리 자리) 조금 크게 그려야 다른 펫과 키가 맞음
export const petH = (pet) => (pet === 'turtle-byeol' ? 184 : pet.startsWith('stag') ? 216 : pet.startsWith('gumiho') ? 196 : pet.startsWith('dragon') ? 160 : TALL.test(pet) ? 144 : 126); // 은빛 수사슴은 강아지의 1.6배 (농장에선 1.9배)
// 원정에서 크게 그리는 펫은 농장 시트와 칸 배치가 같은 큰 시트(pet-<동물>-l.webp, big 배)를 씀
const BIG = { stag: 3, gumiho: 2.5, dragon: 2.5 };
const ROOM = { gumiho: 220 / 184, dragon: 236 / 153 }; // 걷는 꼬리·펼친 날개 때문에 칸을 더 비운 시트: 그만큼 크게 그려야 몸 크기가 그대로
// 🐉 걷지 않고 날아다니는 펫: air 떠 있는 높이 · foot 발끝 아래로 비운 칸의 몫 · hurt·win 맞은 칸과 만세 칸 · ring 모은 비늘이 도는 고리 [반지름, 크기, x, y] (키의 몫). 날갯짓은 0~3칸, 멈추면 내려앉음(8)
const WING = { dragon: { air: 26, foot: 44 / 236, hurt: 20, win: 21, ring: [.8, .13, 0, -.62] } };
export const flap = (now, ph = 0, ms = 105) => Math.floor((now + ph * 60) / ms) % 4;
export const petSrc = (pet) => `/assets/props/pet-${pet}${BIG[pet] ? '-l' : ''}.webp`;
export const petCell = (pet, P) => { const b = BIG[pet] || 1; return { src: petSrc(pet), cw: P.cw * b, ch: P.ch * b, ax: P.ax * b, ax0: P.ax * b, dxs: P.frameDx, big: b, room: ROOM[pet] || 1, wing: WING[pet] || null }; };
export const ROLE_COLOR = { guard: '#7fc4ff', striker: '#ffb14a', nimble: '#c9a2ff', scout: '#8fe9e0', healer: '#8df07c' };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, p) => a + (b - a) * p, rnd = (a, b) => a + Math.random() * (b - a);
export const E = {
  lin: (p) => p, in: (p) => p * p * p, out: (p) => 1 - (1 - p) ** 3, io: (p) => (p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  back: (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, bounce: (p) => 1 - Math.abs(Math.cos(p * Math.PI * 2.5)) * (1 - p) ** 1.6,
};
const imgs = new Map();
export const stageSrc = (theme, star) => `/assets/stages/${theme}.webp${star >= 3 && theme !== 'heart' ? '#deep' : ''}`; // 🌳 숲의 심장은 계절 빛깔을 입히므로 보랏빛을 안 씌움
// 초당 그리는 장수를 농장(scene.js FPS)과 같게: 보는 동안 60, 다른 창을 쓰는 동안 30. 120Hz 화면에서 두 배로 그리지 않게
export function pacer() {
  let due = 0;
  return (ts) => { const step = 1000 / (document.hasFocus() ? 60 : 30); if (ts - due < step - 1) return false; due = Math.max(due + step, ts - step); return true; };
}
const HUGE = /haechi|cutin|-fx\.webp/; // 풀어 두면 큰 그림들 (모두 합쳐 240MB쯤)
// 원정에서 나갈 때: 큰 그림을 메모리에서 비움 (다음에 들어가면 다시 부름). art: 화면이 들고 있던 그림들
export function unload(art) {
  for (const [src, wait] of imgs) if (HUGE.test(src)) { imgs.delete(src); wait.then((i) => i?.close?.()); }
  for (const src in art) if (HUGE.test(src)) delete art[src];
}
const plain = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
// 큰 그림은 미리 풀어 둠 (그릴 때마다 풀면 느림). 받은 파일째로 넘겨야 화면 밖에서 풀림 — <img> 를 넘기면 한 장에 0.13초씩 화면이 멈춤
const huge = (src) => fetch(src).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => createImageBitmap(b)).catch(() => plain(src));
export function load(src) {
  if (src.endsWith('#deep')) { // ★3 부터: 같은 배경을 보랏빛 깊은 곳으로 물들임
    if (!imgs.has(src)) imgs.set(src, load(src.slice(0, -5)).then((i) => { if (!i) return i; const k = document.createElement('canvas'), g = k.getContext('2d'); k.width = i.width; k.height = i.height; g.drawImage(i, 0, 0); g.globalCompositeOperation = 'color'; g.globalAlpha = .55; g.fillStyle = '#7a4fd0'; g.fillRect(0, 0, k.width, k.height); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1; g.fillStyle = '#b9a6ea'; g.fillRect(0, 0, k.width, k.height); return k; }));
    return imgs.get(src);
  }
  if (!imgs.has(src)) imgs.set(src, HUGE.test(src) ? huge(src) : plain(src));
  return imgs.get(src);
}

export const cropSrc = (id) => `/assets/sprites/crop-${id}-4.svg`;
export function createKit(c, calm = false) {
  const glows = new Map();
  function glow(color) { // 번지는 빛 알갱이
    if (!glows.has(color)) { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, color); r.addColorStop(1, 'transparent'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); glows.set(color, k); }
    return glows.get(color);
  }
  function leafPath(g, s) { g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .85, s, 0); g.quadraticCurveTo(0, s * .85, -s, 0); }
  function feather(g, s, light, dark) { g.lineWidth = 3; g.strokeStyle = dark; g.fillStyle = light; g.beginPath(); g.moveTo(s, 0); g.quadraticCurveTo(s * .2, -s * .5, -s, -s * .12); g.lineTo(-s * .7, 0); g.lineTo(-s, s * .16); g.quadraticCurveTo(s * .2, s * .42, s, 0); g.fill(); g.stroke(); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 1.2, 0); g.stroke(); }
  function text(s, x, y, size, { fill = '#fff4d6', stroke = INK, lw = size * .26, align = 'center' } = {}) { c.font = `${size}px 'Jua', 'Apple SD Gothic Neo', sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = stroke; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y); }
  const grad = (y, s, a, b) => { const g = c.createLinearGradient(0, y - s / 2, 0, y + s / 2); g.addColorStop(.15, a); g.addColorStop(.9, b); return g; };
  function wood(x, y, r, rim) { // 나이테 원판
    c.fillStyle = 'rgba(12,8,3,.45)'; c.beginPath(); c.arc(x + 1, y + 5, r + 4, 0, TAU); c.fill();
    c.fillStyle = INK; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, d = r + 4 + Math.sin(i * 2.7) * 1.1; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill();
    const g = c.createRadialGradient(x - r * .3, y - r * .4, 2, x, y, r); g.addColorStop(0, '#d7a566'); g.addColorStop(.75, '#a06a35'); g.addColorStop(1, '#6d4321'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(82,47,19,.45)'; c.lineWidth = 1.6; for (const k of [.36, .58, .8]) { c.beginPath(); c.ellipse(x + 1, y, r * k, r * k * .94, .5, 0, TAU); c.stroke(); } if (rim) { c.strokeStyle = rim; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r - 1, 0, TAU); c.stroke(); }
  }
  function roleIcon(role, x, y, s) { // 역할 문양
    c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round'; c.fillStyle = INK; c.beginPath(); c.arc(0, 0, s * 1.22, 0, TAU); c.fill(); c.fillStyle = ROLE_COLOR[role]; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); c.fillStyle = c.strokeStyle = '#33200f'; c.lineWidth = s * .24; const k = s * .62;
    if (role === 'guard') { c.beginPath(); c.moveTo(-k * .8, -k * .8); c.lineTo(k * .8, -k * .8); c.quadraticCurveTo(k * .9, k * .4, 0, k); c.quadraticCurveTo(-k * .9, k * .4, -k * .8, -k * .8); c.fill(); }
    else if (role === 'striker') { c.beginPath(); c.moveTo(k * .9, -k * .9); c.lineTo(-k * .4, k * .4); c.moveTo(-k * .8, -k * .05); c.lineTo(k * .05, k * .8); c.moveTo(-k * .4, k * .4); c.lineTo(-k * .85, k * .85); c.stroke(); }
    else if (role === 'nimble') { c.beginPath(); for (const d of [-.6, 0, .6]) { c.moveTo(k * (d + .3), -k * .85); c.quadraticCurveTo(k * (d + .1), 0, k * (d - .3), k * .85); } c.stroke(); }
    else if (role === 'scout') { c.rotate(-.8); feather(c, k, '#33200f', '#33200f'); }
    else { c.beginPath(); c.moveTo(0, k * .9); c.lineTo(0, 0); c.stroke(); for (const d of [-1, 1]) { c.save(); c.translate(d * k * .45, -k * .3); c.rotate(d * -.6); leafPath(c, k * .55); c.fill(); c.restore(); } }
    c.restore();
  }
  function gauge(x, y, w, h, v, g, col) { // 둥근 나무 홈에 채운 체력
    const bar = (k, f) => { if (k <= 0) return; c.fillStyle = f; c.beginPath(); c.roundRect(x, y, Math.max(h, w * k), h, h / 2); c.fill(); };
    c.fillStyle = INK; c.beginPath(); c.roundRect(x - 4, y - 4, w + 8, h + 8, h / 2 + 4); c.fill(); c.fillStyle = '#4c3019'; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill();
    bar(g, '#fff0bd'); bar(v, grad(y + h / 2, h, col[0], col[1])); if (v > .04) { c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.roundRect(x + 4, y + h * .18, Math.max(2, w * v - 8), h * .24, h * .12); c.fill(); }
  }
  const hpCol = (v) => (v > .5 ? ['#d3f57f', '#55b03a'] : v > .25 ? ['#ffe27a', '#e8942c'] : ['#ff9a7a', '#d23a28']);
  function drawSprite(u, img, sx, sy, iw, ih) { // 휘었으면 가로로 8조각 내어 위로 갈수록 더 밀어 그림
    const h = u.h * (u.room || 1), w = (u.cw / u.ch) * h, x = -w * (u.ax ? u.ax / u.cw : .5), low = h * (u.wing?.foot || 0); if (Math.abs(u.bend) < .8) { c.drawImage(img, sx, sy, iw, ih, x, low - h, w, h); return; }
    for (let i = 0, n = 8; i < n; i++) { const q0 = i / n, q1 = (i + 1) / n, o0 = u.bend * q0 * q0, k = (u.bend * q1 * q1 - o0) * n, lap = i < n - 1 && !(img instanceof HTMLCanvasElement) ? .006 : 0; c.save(); c.transform(1, 0, -k / h, 1, o0 - k * q0, 0); c.drawImage(img, sx, sy + ih * (1 - q1 - lap), iw, ih * (1 / n + lap), x, low - h * (q1 + lap), w, h * (1 / n + lap)); c.restore(); }
  }
  function starPath(x, y, r, col) { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, d = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.stroke(); c.fill(); }
  function coin(x, y, r, k = 1) { const w = Math.max(2, r * k); c.lineWidth = 3; c.strokeStyle = INK; c.fillStyle = '#f0b93a'; c.beginPath(); c.ellipse(x, y, w, r, 0, 0, TAU); c.stroke(); c.fill(); c.fillStyle = '#ffe58a'; c.beginPath(); c.ellipse(x - w * .1, y - r * .1, w * .62, r * .62, 0, 0, TAU); c.fill(); }
  function stone(x, y, r) { // 💎 강화 원석
    c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.lineJoin = 'round'; const P = [[-9, -17], [9, -17], [17, -4], [0, 19], [-17, -4]], poly = (ps, f) => { c.fillStyle = f; c.beginPath(); ps.forEach(([a, b]) => c.lineTo(a, b)); c.closePath(); c.fill(); };
    c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); P.forEach(([a, b]) => c.lineTo(a, b)); c.closePath(); c.stroke(); poly(P, '#9a62e8'); poly([[-9, -17], [9, -17], [6, -4], [-6, -4]], '#e3c4ff'); poly([[-9, -17], [-6, -4], [-17, -4]], '#c08cff'); poly([[-6, -4], [6, -4], [0, 19]], '#b476ff'); poly([[17, -4], [6, -4], [0, 19]], '#6d3cc0'); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-4, -12, 3.4, 1.7, -.4, 0, TAU); c.fill(); c.restore();
  }
  function potion(x, y, r) { // 🧪 강화제
    c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.lineJoin = 'round'; const body = () => { c.beginPath(); c.moveTo(-5, -14); c.lineTo(-5, -6); c.bezierCurveTo(-21, 0, -18, 19, 0, 19); c.bezierCurveTo(18, 19, 21, 0, 5, -6); c.lineTo(5, -14); c.closePath(); };
    c.strokeStyle = INK; c.lineWidth = 7; body(); c.stroke(); c.fillStyle = '#e9f7ff'; body(); c.fill(); c.save(); body(); c.clip(); const g = c.createLinearGradient(0, -2, 0, 19); g.addColorStop(0, '#ff9ae0'); g.addColorStop(1, '#b13fd6'); c.fillStyle = g; c.fillRect(-20, 1, 40, 20); c.fillStyle = '#ffd0f2'; c.fillRect(-20, 1, 40, 2.5); for (const [a, b, d] of [[-6, 9, 2.4], [3, 13, 1.8], [7, 7, 1.5]]) { c.beginPath(); c.arc(a, b, d, 0, TAU); c.fill(); } c.restore();
    c.fillStyle = '#b07a42'; c.lineWidth = 3; c.beginPath(); c.roundRect(-7, -20, 14, 7, 2); c.stroke(); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-9, 5, 2, 5, .3, 0, TAU); c.fill(); c.restore();
  }
  function clover(x, y, r, rot = 0) { // 🍀 행운의 네잎클로버
    c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.rotate(rot); c.lineJoin = c.lineCap = 'round'; const lw = Math.min(7, 170 / r), stem = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(2, 13, 9, 19); c.stroke(); }, leaf = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-15, -5, -13, -20, -4, -18); c.quadraticCurveTo(-1, -17.5, 0, -14.5); c.quadraticCurveTo(1, -17.5, 4, -18); c.bezierCurveTo(13, -20, 15, -5, 0, 0); c.closePath(); }, each = (f) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(TAU / 8 + i * TAU / 4); f(i); c.restore(); } };
    stem(lw + 1.5, INK); each(() => { leaf(); c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); }); stem(3, '#4f9a34'); each((i) => { const g = c.createLinearGradient(0, -19, 0, 0); g.addColorStop(0, i % 2 ? '#86d64e' : '#9be35c'); g.addColorStop(1, '#3f9a3a'); leaf(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(240,255,200,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -3); c.lineTo(0, -11); c.stroke(); }); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-3, -14, 3, 1.7, -.6, 0, TAU); c.fill(); c.restore();
  }
  function ward(x, y, r, rot = 0) { // 🛡️ 이끼 부적: 골렘의 둥근 돌에 초록 보석을 박고 구슬 끈에 꿴 목걸이
    c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.rotate(rot); c.lineJoin = c.lineCap = 'round'; const lw = Math.min(7, 170 / r), disc = (k) => { c.beginPath(); c.arc(0, 5, k, 0, TAU); }, cord = () => { c.beginPath(); c.moveTo(-5, -9); c.bezierCurveTo(-24, -15, -15, -25, 0, -20); c.bezierCurveTo(15, -25, 24, -15, 5, -9); c.stroke(); };
    c.strokeStyle = INK; c.lineWidth = lw; cord(); c.strokeStyle = '#a8552c'; c.lineWidth = 2.4; cord(); for (const [a, b, col] of [[-15, -16, '#e0a23c'], [15, -16, '#e0a23c'], [-9, -21, '#6db84a'], [9, -21, '#6db84a']]) { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = lw * .5; c.beginPath(); c.arc(a, b, 2.9, 0, TAU); c.stroke(); c.fill(); }
    c.strokeStyle = INK; c.lineWidth = lw; disc(14.5); c.stroke(); const g = c.createLinearGradient(-10, -8, 10, 18); g.addColorStop(0, '#ddd7c4'); g.addColorStop(1, '#857d6c'); c.fillStyle = g; disc(14.5); c.fill(); c.strokeStyle = 'rgba(70,60,46,.5)'; c.lineWidth = 1.4; disc(10.6); c.stroke();
    c.fillStyle = '#6f9f3c'; for (const [a, b, k] of [[-10, -4, 4.2], [-5, -8, 4], [1, -9.4, 3.4], [-13, 1, 2.8], [10, 14, 3.4], [6, 17, 2.8]]) { c.beginPath(); c.arc(a, b, k, 0, TAU); c.fill(); } c.fillStyle = '#a8d06a'; for (const [a, b] of [[-10.5, -5.5], [-5, -9.6], [10, 13]]) { c.beginPath(); c.arc(a, b, 1.7, 0, TAU); c.fill(); }
    const gem = () => { c.beginPath(); c.moveTo(0, -3); c.lineTo(5.6, 4); c.lineTo(0, 13); c.lineTo(-5.6, 4); c.closePath(); }; c.strokeStyle = INK; c.lineWidth = 2.8; gem(); c.stroke(); c.fillStyle = '#3fcf6a'; gem(); c.fill(); c.fillStyle = '#c4ffca'; c.beginPath(); c.moveTo(0, -3); c.lineTo(0, 5); c.lineTo(-5.6, 4); c.closePath(); c.fill(); c.restore();
  }
  let pillArt = null, pillOne = null; load('/assets/props/spirit-pill.webp').then((im) => { pillArt = im; }); load('/assets/props/spirit-pill-one.webp').then((im) => { pillOne = im; });
  function pill(x, y, r, rot = 0, one = false) { // 🌟 영단: 칠기 그릇에 담긴 옥빛 환 (one: 먹일 때 날아가는 한 알만 · r: 반쯤 되는 크기)
    const im = one ? pillOne : pillArt; if (!im) return; const h = r * (one ? 2 : 2.15), w = h * im.width / im.height; c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(im, -w / 2, one ? -r : -r * .98, w, h); c.restore();
  }
  let bellArt = null; load('/assets/props/waking-bell.webp').then((im) => { bellArt = im; });
  function bell(x, y, r, rot = 0) { // 🔔 깨우는 방울 (r: 반쯤 되는 크기 · rot: 고리를 축으로 흔들림)
    if (!bellArt) return; const h = r * 2.45, w = h * bellArt.width / bellArt.height; c.save(); c.translate(x, y - h * .42); c.rotate(rot); c.drawImage(bellArt, -w / 2, -h * .08, w, h); c.restore();
  }
  function food(id, x, y, r) { // 손에 쥐고 먹을 만하게 거둔 작물 한 개 (밭에 심긴 그림 대신)
    c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 3;
    const shape = (f, d) => { c.fillStyle = f; c.beginPath(); d(); c.closePath(); c.stroke(); c.fill(); }, oval = (f, a, b, w, h, rot = 0) => shape(f, () => c.ellipse(a, b, w, h, rot, 0, TAU)), shine = (a, b, w = 3.4, h = 5) => { c.save(); c.globalAlpha = .55; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(a, b, w, h, .5, 0, TAU); c.fill(); c.restore(); };
    const tuft = (a, b, n, len, f = '#6dbb3f') => { for (let i = 0; i < n; i++) { c.save(); c.translate(a, b); c.rotate((i - (n - 1) / 2) * (n > 3 ? .42 : .6)); shape(f, () => { c.moveTo(0, 2); c.quadraticCurveTo(-5, -len * .5, 0, -len); c.quadraticCurveTo(5, -len * .5, 0, 2); }); c.restore(); } };
    const seam = (d, col = 'rgba(90,40,10,.4)', w = 2) => { c.save(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); d(); c.stroke(); c.restore(); };
    if (id === 'carrot') { tuft(0, -9, 3, 15); shape('#ff8f2e', () => { c.moveTo(-9, -8); c.quadraticCurveTo(0, -14, 9, -8); c.quadraticCurveTo(8, 8, 0, 21); c.quadraticCurveTo(-8, 8, -9, -8); }); seam(() => { c.moveTo(-6, -2); c.lineTo(0, -1); c.moveTo(6, 5); c.lineTo(1, 6); }); shine(-3, -6, 2, 3.4); }
    else if (id === 'tomato') { oval('#ec4a34', 0, 3, 17, 15.5); tuft(0, -9, 5, 9, '#5fae3a'); shine(-8, -1); }
    else if (id === 'corn') { oval('#ffd445', 0, -3, 9.5, 18); seam(() => { for (const X of [-4, 1, 6]) { c.moveTo(X, -17); c.lineTo(X, 12); } for (let Y = -14; Y < 12; Y += 5.5) { c.moveTo(-8, Y); c.lineTo(8, Y); } }, 'rgba(190,110,10,.5)', 1.6); for (const d of [-1, 1]) shape('#7cc244', () => { c.moveTo(0, 20); c.quadraticCurveTo(d * 17, 12, d * 13, -7); c.quadraticCurveTo(d * 4, 4, 0, 20); }); }
    else if (id === 'strawberry') { shape('#ee3f55', () => { c.moveTo(0, 19); c.bezierCurveTo(-13, 11, -20, -9, -8, -10); c.quadraticCurveTo(0, -12, 8, -10); c.bezierCurveTo(20, -9, 13, 11, 0, 19); }); c.fillStyle = '#ffe08a'; for (const [a, b] of [[-7, -2], [1, -3], [8, -1], [-3, 5], [5, 6], [0, 12]]) { c.beginPath(); c.ellipse(a, b, 1.3, 2, 0, 0, TAU); c.fill(); } tuft(0, -8, 5, 9, '#5fae3a'); }
    else if (id === 'pumpkin') { for (const [a, w] of [[-9, 9], [9, 9], [0, 9]]) oval('#f39329', a, 4, w, 14); shape('#7a9a3a', () => { c.moveTo(-3, -9); c.lineTo(-1, -18); c.lineTo(5, -17); c.lineTo(3, -9); }); shine(-11, -1, 2.4, 4.6); }
    else if (id === 'watermelon') { shape('#4a9a3a', () => { c.arc(0, -7, 21, 0, Math.PI); }); c.fillStyle = '#e8f5c0'; c.beginPath(); c.arc(0, -7, 17, 0, Math.PI); c.fill(); c.fillStyle = '#f4505e'; c.beginPath(); c.arc(0, -7, 14.5, 0, Math.PI); c.fill(); c.fillStyle = INK; for (const [a, b] of [[-7, -2], [0, 1], [7, -2]]) { c.beginPath(); c.ellipse(a, b, 1.4, 2.3, 0, 0, TAU); c.fill(); } }
    else if (id === 'blueberry') { for (const [a, b] of [[-8, 6], [8, 6], [0, -6]]) { oval('#5b78dc', a, b, 9.5, 9.5); shine(a - 3, b - 3, 2, 2.8); c.fillStyle = '#33479a'; c.beginPath(); c.arc(a + 2, b + 1, 2.4, 0, TAU); c.fill(); } }
    else if (id === 'grape') { for (const [a, b] of [[-10, -6], [0, -7], [10, -6], [-5, 2], [5, 2], [0, 11]]) { oval('#8f4fcf', a, b, 6.6, 6.6); shine(a - 2, b - 2, 1.5, 2); } tuft(0, -11, 3, 9, '#7cc244'); }
    else { tuft(0, -8, 5, 15); oval('#ffc53a', 0, 5, 12, 15.5); c.beginPath(); c.ellipse(0, 5, 11, 14.5, 0, 0, TAU); c.clip(); seam(() => { for (let i = -2; i <= 2; i++) { c.moveTo(i * 6 - 7, -8 + Math.abs(i)); c.lineTo(i * 6 + 5, 18 - Math.abs(i) * 3); c.moveTo(i * 6 + 7, -8 + Math.abs(i)); c.lineTo(i * 6 - 5, 18 - Math.abs(i) * 3); } }, 'rgba(170,90,10,.35)', 1.5); }
    c.restore();
  }
  function basket(x, y, r, ids = []) { // 🧺 도시락 바구니 (ids: 위로 고개를 내민 작물, 셋까지)
    c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.lineJoin = c.lineCap = 'round'; const handle = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-15, -3); c.bezierCurveTo(-15, -30, 15, -30, 15, -3); c.stroke(); }; handle(7.5, INK); handle(3.6, '#c98d4a');
    c.fillStyle = '#4a2b12'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.ellipse(0, -2, 19, 6, 0, 0, TAU); c.stroke(); c.fill();
    ids.slice(0, 3).forEach((id, i, a) => { const X = (i - (a.length - 1) / 2) * 10.5; c.save(); c.translate(X, -7 - (i % 2) * 2); c.rotate((i - (a.length - 1) / 2) * .22); food(id, 0, 0, 10.5); c.restore(); });
    const body = () => { c.beginPath(); c.moveTo(-19, -1); c.quadraticCurveTo(0, 7, 19, -1); c.lineTo(14.5, 16); c.quadraticCurveTo(0, 21, -14.5, 16); c.closePath(); }; c.strokeStyle = INK; c.lineWidth = 5; body(); c.stroke(); const g = c.createLinearGradient(0, 0, 0, 20); g.addColorStop(0, '#e0a85e'); g.addColorStop(1, '#a46a30'); c.fillStyle = g; body(); c.fill(); c.save(); body(); c.clip(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(82,45,15,.55)';
    for (const Y of [6, 11, 16]) { c.beginPath(); c.moveTo(-20, Y - 3); c.quadraticCurveTo(0, Y + 5, 20, Y - 3); c.stroke(); } for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 5.6, 0); c.lineTo(i * 4.4, 20); c.stroke(); } c.restore(); c.strokeStyle = '#f0c27c'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(0, 8, 18, 0); c.stroke(); c.restore();
  }
  function faceDisc(img, x, y, r) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); if (img) { const s = Math.max((r * 2) / img.width, (r * 2) / img.height) * .98; c.drawImage(img, x - img.width * s / 2, y - img.height * s / 2 + r * .06, img.width * s, img.height * s); } c.restore(); }
  function flex(u, dt) { // 탄력: 움직이면 머리가 뒤처져 휘고, 멈추면 앞으로 튕겨 출렁임 · 뛰고 떨어질 땐 길쭉해짐
    const s = dt / 1000; if (!s) return; if (calm || u.alpha <= 0 || (u.down && !u.isPet)) { u.bend = u.bv = u.str = 0; u.px = u.ox; u.pz = u.z; return; }
    const goal = clamp((u.ox - u.px) / s * -.016, -38, 38) * u.soft; u.str = lerp(u.str, clamp(Math.abs(u.z - u.pz) / s / 5200, 0, .2) * u.soft, 1 - Math.exp(-dt / 30)); u.px = u.ox; u.pz = u.z;
    for (let n = Math.ceil(dt / 8), h = s / n; n > 0; n--) { u.bv += ((goal - u.bend) * 480 - u.bv * 13) * h; u.bend = clamp(u.bend + u.bv * h, -52, 52); }
  }
  function medal(u, i, p, now, img) { // 원정대 얼굴패 (둘레가 체력)
        const x = 78 + i * 124, y = 664 + (1 - p) * 150 - u.lift * 12 + (u.hud > .5 ? Math.sin(now / 18) * 4 * u.hud : 0), r = 37, v = u.hpv / u.max; if (u.lift > .1) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = u.lift * .7; c.drawImage(glow('#ffd65a'), x - 85, y - 85, 170, 170); c.restore(); }
        wood(x, y, r + 9); c.lineCap = 'butt'; const arc = (k, col, w) => { if (k <= 0) return; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); }; arc(1, INK, 13); arc(1, '#4c3019', 8); arc(u.hpg / u.max, '#fff0bd', 8); arc(v, hpCol(v)[0], 8); arc(v, 'rgba(60,120,30,.18)', 3);
        c.fillStyle = u.down ? '#4a4640' : '#6f9a4c'; c.beginPath(); c.arc(x, y, r - 3, 0, TAU); c.fill(); c.save(); if (u.down) c.globalAlpha = .45; faceDisc(img, x, y, r - 3); c.restore(); roleIcon(u.role, x - 32, y + 27, 12); text(String(Math.ceil(u.hpv)), x + 26, y + 32, 23, { fill: v > .25 ? '#fff4d6' : '#ff9a7a' });
  }
  return { glow, leafPath, feather, text, grad, wood, roleIcon, gauge, hpCol, drawSprite, starPath, coin, stone, potion, clover, ward, bell, pill, food, basket, faceDisc, flex, medal };
}
