// 아이소메트릭 도트 농장 씬: 맵, 농부, 파티클, 낮/밤
import * as I from './iso.js';
import * as S from './sprites.js';

export const W = 440;
export const H = 270;
const OX = 214, OY = -88;

export const iso = {
  x: (i, j) => OX + (i - j) * 16,
  y: (i, j) => OY + (i + j) * 8,
  inv: (x, y) => { const a = (x - OX) / 16, b = (y - OY) / 8; return { i: (a + b) / 2, j: (b - a) / 2 }; },
};

// ---- 맵 배치 (월드 타일 좌표) ----
const FIELD = { i: 16, j: 12, n: 4 };
const HOUSE = { i: 8, j: 13, w: 4, d: 3 };
const BARN = { i: 11, j: 5, w: 4, d: 3 };
const PLAZA = { i0: 7, i1: 14, j0: 17, j1: 20 };
const POND = { i: 22.2, j: 20.5, ri: 2.6, rj: 2.1 };
const WELL = { i: 9.6, j: 18.4 };
const FIRE = { i: 12.4, j: 19.6 };
const STALL = { i: 14.2, j: 17.3 };
const SCARE = { i: 20.8, j: 12.2 };
const DOOR = { i: HOUSE.i + HOUSE.w * 0.5, j: HOUSE.j + HOUSE.d + 0.45 };

const inRect = (i, j, i0, j0, i1, j1) => i >= i0 && i < i1 && j >= j0 && j < j1;
function pathTile(ti, tj) {
  return (
    (tj === 17 && ti >= 13 && ti <= 17) || (ti === 17 && tj === 16) ||
    (ti === 13 && tj >= 8 && tj <= 16) || (tj === 11 && ti >= 0 && ti <= 13) ||
    (ti === 10 && tj >= 20)
  );
}
function terrain(i, j) {
  const pd = ((i - POND.i) / POND.ri) ** 2 + ((j - POND.j) / POND.rj) ** 2;
  if (pd < 1) return { type: 'water', d: Math.sqrt(pd) };
  const ti = Math.floor(i), tj = Math.floor(j);
  if (inRect(ti, tj, PLAZA.i0, PLAZA.j0, PLAZA.i1, PLAZA.j1) && !(ti >= 13 && tj >= 19)) return { type: 'cobble' };
  if (pathTile(ti, tj)) return { type: 'path' };
  if (forestArea(i, j)) return { type: 'forest' };
  return { type: 'grass' };
}
function forestArea(i, j) {
  return i + j < 15 + I.fbm(i * 0.3, j * 0.3, 21) * 4 || Math.abs(i - j) > 14.5 + I.fbm(i * 0.3, j * 0.3, 22) * 2;
}
function reserved(i, j) {
  return (
    inRect(i, j, FIELD.i - 1, FIELD.j - 1, FIELD.i + FIELD.n + 2, FIELD.j + FIELD.n + 2) ||
    inRect(i, j, HOUSE.i - 1, HOUSE.j - 1, HOUSE.i + HOUSE.w + 1, HOUSE.j + HOUSE.d + 1) ||
    inRect(i, j, BARN.i - 1, BARN.j - 1, BARN.i + BARN.w + 1, BARN.j + BARN.d + 1) ||
    inRect(i, j, PLAZA.i0 - 1, PLAZA.j0 - 1, PLAZA.i1 + 1, PLAZA.j1 + 1) ||
    ((i - POND.i) / (POND.ri + 1.2)) ** 2 + ((j - POND.j) / (POND.rj + 1.2)) ** 2 < 1 ||
    pathTile(i, j) || pathTile(i + 1, j) || pathTile(i, j + 1) || pathTile(i - 1, j) || pathTile(i, j - 1)
  );
}

export const plotIJ = (n) => ({ i: FIELD.i + (n % FIELD.n), j: FIELD.j + Math.floor(n / FIELD.n) });

const SAYINGS = {
  harvest: ['수확이다!', '잘 컸네~', '팔러 가자!', '대풍년!'],
  plant: ['쑥쑥 자라라', '심었다!', '물 많이 먹어~'],
  fert: ['비료 듬뿍!', '빨리 크자!'],
  usage: ['Claude가 일한다!', '토큰 비가 온다~', '오늘도 열일 중!', '햇빛 충전!'],
  idle: ['날씨 좋다~', '흠흠~♪', '다음엔 뭘 심지?', '…'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Scene {
  constructor(canvas, { onPlotClick, onHover, floatLayer }) {
    this.cv = canvas;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.onPlotClick = onPlotClick;
    this.onHover = onHover;
    this.floatLayer = floatLayer;
    this.state = null;
    this.particles = [];
    this.hover = -1;
    this.t = 0;
    this.lastSay = 0;

    this.sp = {
      crops: S.buildCrops(),
      farmer: S.buildFarmer(),
      scareOn: S.buildScarecrow(true),
      scareOff: S.buildScarecrow(false),
      soilDry: I.soil(false),
      soilWet: I.soil(true),
      well: I.well(),
      stall: I.stall(),
      fire: I.campfireBase(),
      crate: I.crate(),
      barrel: I.barrel(),
    };
    const houseOpt = { w: HOUSE.w, d: HOUSE.d, wallH: 30, roofH: 26, wall: '#e9dcbc', roof: '#d0623c', chimney: true, door: 0.5, leftWindows: [0.18, 0.82], rightWindows: [0.5] };
    const barnOpt = { w: BARN.w, d: BARN.d, wallH: 32, roofH: 24, wall: '#9a9690', roof: '#3f74b8', stone: true, door: 0.5, bigDoor: true, leftWindows: [0.15, 0.85], rightWindows: [0.3, 0.7] };
    this.houseDay = I.building(houseOpt);
    this.houseNight = I.building({ ...houseOpt, night: true });
    this.barnDay = I.building(barnOpt);
    this.barnNight = I.building({ ...barnOpt, night: true });

    this.ground = I.ground(W, H, iso, terrain);
    this.trees = this.plantForest();
    this.fence = this.buildFence();
    this.clouds = [0, 1, 2].map((k) => ({ x: k * 200 - 60, y: 40 + k * 90, r: 50 + k * 10, v: 4 + k }));
    this.critters = [0, 1, 2, 3].map((k) => ({ i: 6 + k * 4, j: 12 + (k % 2) * 6, ph: k * 2 }));
    this.farmer = { i: DOOR.i, j: DOOR.j + 0.3, tgt: null, queue: [], dir: 'down', frame: 0, wait: 1.5, inside: false, anim: 0 };

    canvas.addEventListener('mousemove', (e) => this.mouse(e));
    canvas.addEventListener('mouseleave', () => { this.hover = -1; this.onHover(null); });
    canvas.addEventListener('click', (e) => {
      const n = this.plotAt(e);
      if (n >= 0) this.onPlotClick(n);
    });
  }

  // ---------- 정적 오브젝트 ----------
  plantForest() {
    const R = I.rng(77);
    const kinds = [];
    for (let s = 0; s < 6; s++) kinds.push(I.treeRound(100 + s, 12 + (s % 3) * 2));
    for (let s = 0; s < 4; s++) kinds.push(I.treePine(200 + s, 34 + s * 3));
    kinds.push(I.treeRound(300, 13, I.TREE_PALS.orange), I.treeRound(301, 11, I.TREE_PALS.yellow), I.treeRound(302, 9, I.TREE_PALS.green));
    const trees = [];
    for (let i = -6; i < 40; i++) for (let j = -6; j < 40; j++) {
      const x = iso.x(i + 0.5, j + 0.5), y = iso.y(i + 0.5, j + 0.5);
      if (x < -40 || x > W + 40 || y < -10 || y > H + 70) continue;
      if (reserved(i, j)) continue;
      const forest = forestArea(i + 0.5, j + 0.5);
      if (R() > (forest ? 0.55 : 0.035)) continue;
      let k;
      const r = R();
      if (r < 0.04) k = kinds[10];
      else if (r < 0.07) k = kinds[11];
      else if (r < (forest ? 0.42 : 0.2)) k = kinds[6 + Math.floor(R() * 4)];
      else k = kinds[Math.floor(R() * 6)];
      trees.push({ t: k, x: Math.round(x + (R() - 0.5) * 10), y: Math.round(y + (R() - 0.5) * 6) });
    }
    // 덤불
    for (let n = 0; n < 14; n++) {
      const i = 4 + Math.floor(R() * 22), j = 4 + Math.floor(R() * 22);
      if (reserved(i, j) || forestArea(i, j)) continue;
      trees.push({ t: kinds[12], x: iso.x(i + 0.5, j + 0.5), y: iso.y(i + 0.5, j + 0.5) - 8, bush: true });
    }
    return trees;
  }

  buildFence() {
    const segs = [];
    const { i: fi, j: fj, n } = FIELD;
    const add = (a, b, gate = false) => { if (!gate) segs.push({ a, b, base: Math.max(iso.y(a.i, a.j), iso.y(b.i, b.j)) - 3 }); };
    for (let k = 0; k < n; k++) {
      add({ i: fi + k, j: fj }, { i: fi + k + 1, j: fj });
      add({ i: fi, j: fj + k }, { i: fi, j: fj + k + 1 });
      add({ i: fi + k, j: fj + n }, { i: fi + k + 1, j: fj + n }, k === 1);
      add({ i: fi + n, j: fj + k }, { i: fi + n, j: fj + k + 1 });
    }
    return segs;
  }

  drawFenceSeg(s) {
    const ctx = this.ctx;
    const ax = iso.x(s.a.i, s.a.j), ay = iso.y(s.a.i, s.a.j);
    const bx = iso.x(s.b.i, s.b.j), by = iso.y(s.b.i, s.b.j);
    const steps = Math.abs(bx - ax);
    for (const [h, col, col2] of [[9, '#b5834c', '#6b4424'], [4, '#b5834c', '#6b4424']]) {
      for (let k = 0; k <= steps; k++) {
        const x = Math.round(ax + ((bx - ax) * k) / steps), y = Math.round(ay + ((by - ay) * k) / steps);
        ctx.fillStyle = col; ctx.fillRect(x, y - h - 1, 1, 1);
        ctx.fillStyle = col2; ctx.fillRect(x, y - h, 1, 1);
      }
    }
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      ctx.fillStyle = '#6b4424'; ctx.fillRect(x - 1, y - 13, 3, 13);
      ctx.fillStyle = '#c99a62'; ctx.fillRect(x - 1, y - 13, 1, 12);
      ctx.fillStyle = '#3b2210'; ctx.fillRect(x - 1, y - 14, 3, 1);
    }
  }

  // ---------- 상태/이벤트 ----------
  setState(s) {
    const prev = this.state;
    this.state = s;
    if (!prev) return;
    s.plots.forEach((p, n) => {
      const q = prev.plots[n];
      if (!q) return;
      const crop = q.crop && s.crops.find((c) => c.id === q.crop);
      const harvested = crop && q.progress >= crop.grow && (!p.crop || p.progress < q.progress);
      if (harvested) this.harvestFx(n, crop);
      else if (p.crop && !q.crop) this.plantFx(n);
      else if (crop && p.crop === q.crop && p.progress - q.progress > crop.grow * 0.3) this.fertFx(n);
    });
  }

  plotCenter(n) {
    const { i, j } = plotIJ(n);
    return { x: iso.x(i + 0.5, j + 0.5), y: iso.y(i + 0.5, j + 0.5) };
  }

  usage(gain) {
    const drops = Math.min(50, Math.ceil(gain.water * 2));
    for (let k = 0; k < drops; k++) {
      const n = Math.floor(Math.random() * 16);
      const c = this.plotCenter(n);
      const gx = c.x + (Math.random() - 0.5) * 24, gy = c.y + (Math.random() - 0.5) * 10;
      this.particles.push({ k: 'rain', x: gx - 20, y: gy - 80 - Math.random() * 60, gx, gy, life: 3 });
    }
    for (let k = 0; k < Math.min(18, Math.ceil(gain.sun / 2)); k++) {
      const c = this.plotCenter(Math.floor(Math.random() * 16));
      this.particles.push({ k: 'spark', x: c.x + (Math.random() - 0.5) * 24, y: c.y - Math.random() * 14, life: 0.7 + Math.random() * 0.7, d: Math.random() * 0.8 });
    }
    const sx = iso.x(SCARE.i, SCARE.j), sy = iso.y(SCARE.i, SCARE.j);
    this.float(`+☀️${gain.sun.toFixed(0)}  +💧${gain.water.toFixed(0)}`, sx, sy - 34, '#fff6b0');
    if (this.t - this.lastSay > 8 && Math.random() < 0.4) this.say(pick(SAYINGS.usage));
  }

  sendFarmer(n) {
    if (this.farmer.inside) return;
    const { i, j } = plotIJ(n);
    // 밭 안쪽은 작물이 있으니 울타리 바깥 가까운 쪽으로
    const tgt = j - FIELD.j >= 2 ? { i: i + 0.5, j: FIELD.j + FIELD.n + 0.5 } : { i: FIELD.i + FIELD.n + 0.5, j: j + 0.5 };
    this.farmer.queue = [tgt];
    this.farmer.tgt = null;
    this.farmer.wait = 0;
  }

  harvestFx(n, crop) {
    const c = this.plotCenter(n);
    const ex = iso.x(STALL.i + 1, STALL.j + 0.5), ey = iso.y(STALL.i + 1, STALL.j + 0.5) - 14;
    this.particles.push({ k: 'fly', img: this.sp.crops[crop.id][4], sx: c.x, sy: c.y - 6, ex, ey, t: 0, dur: 1.1, life: 1.1 });
    this.float(`+${crop.sell}🪙`, c.x, c.y - 18, '#ffe066');
    this.sendFarmer(n);
    if (Math.random() < 0.5) this.say(pick(SAYINGS.harvest));
  }

  plantFx(n) {
    const c = this.plotCenter(n);
    for (let k = 0; k < 10; k++) this.particles.push({ k: 'dust', x: c.x, y: c.y, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 30, life: 0.5 });
    this.sendFarmer(n);
    if (Math.random() < 0.35) this.say(pick(SAYINGS.plant));
  }

  fertFx(n) {
    const c = this.plotCenter(n);
    for (let k = 0; k < 12; k++) this.particles.push({ k: 'bubble', x: c.x + (Math.random() - 0.5) * 20, y: c.y, vy: -12 - Math.random() * 16, life: 1 });
    this.sendFarmer(n);
    this.say(pick(SAYINGS.fert));
  }

  float(text, x, y, color) {
    const el = document.createElement('div');
    el.className = 'pfloat';
    el.textContent = text;
    el.style.left = `${(x / W) * 100}%`;
    el.style.top = `${(y / H) * 100}%`;
    el.style.color = color;
    this.floatLayer.append(el);
    setTimeout(() => el.remove(), 1600);
  }

  say(text) {
    const f = this.farmer;
    if (f.inside) return;
    this.lastSay = this.t;
    this.bubble?.remove();
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    this.floatLayer.append(el);
    this.bubble = el;
    setTimeout(() => { el.remove(); if (this.bubble === el) this.bubble = null; }, 2600);
  }

  // ---------- 입력 ----------
  toLocal(e) {
    const r = this.cv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  plotAt(e) {
    const p = this.toLocal(e);
    const { i, j } = iso.inv(p.x, p.y);
    const ti = Math.floor(i) - FIELD.i, tj = Math.floor(j) - FIELD.j;
    if (ti < 0 || tj < 0 || ti >= FIELD.n || tj >= FIELD.n) return -1;
    return tj * FIELD.n + ti;
  }
  mouse(e) {
    const n = this.plotAt(e);
    this.hover = n;
    this.cv.style.cursor = n >= 0 ? 'pointer' : 'default';
    this.onHover(n >= 0 ? n : null, e.clientX, e.clientY);
  }

  // ---------- 시간 ----------
  daylight() {
    const d = new Date();
    const h = d.getHours() + d.getMinutes() / 60;
    if (h >= 7 && h < 17.5) return { night: 0, dusk: 0 };
    if (h >= 17.5 && h < 20) { const k = (h - 17.5) / 2.5; return { night: k, dusk: Math.sin(k * Math.PI) }; }
    if (h >= 5 && h < 7) { const k = 1 - (h - 5) / 2; return { night: k, dusk: Math.sin(k * Math.PI) * 0.6 }; }
    return { night: 1, dusk: 0 };
  }

  updateFarmer(dt, isNight) {
    const f = this.farmer;
    const home = { i: DOOR.i, j: DOOR.j };
    if (isNight && !f.inside && !f.goingHome) { f.goingHome = true; f.queue = [home]; f.tgt = null; f.wait = 0; }
    if (!isNight && f.inside) { f.inside = false; f.goingHome = false; f.i = home.i; f.j = home.j + 0.2; f.dir = 'down'; f.wait = 1.5; }
    if (f.inside) return;
    if (!f.tgt) {
      if (f.queue.length) f.tgt = f.queue.shift();
      else if (f.wait > 0) { f.wait -= dt; f.frame = 0; return; }
      else if (f.goingHome) {
        if (Math.hypot(f.i - home.i, f.j - home.j) < 0.1) { f.inside = true; this.bubble?.remove(); return; }
        f.tgt = home;
      } else {
        f.wait = 2 + Math.random() * 4;
        f.tgt = this.randomSpot();
        if (Math.random() < 0.15 && this.t - this.lastSay > 10) this.say(pick(SAYINGS.idle));
      }
    }
    // 격자를 따라 i 먼저, 그다음 j 로 이동
    const sp = 1.6 * dt;
    const di = f.tgt.i - f.i, dj = f.tgt.j - f.j;
    if (Math.abs(di) > 0.01) { f.i += Math.sign(di) * Math.min(Math.abs(di), sp); f.dir = di > 0 ? 'right' : 'left'; }
    else if (Math.abs(dj) > 0.01) { f.j += Math.sign(dj) * Math.min(Math.abs(dj), sp); f.dir = dj > 0 ? 'down' : 'up'; }
    else { f.i = f.tgt.i; f.j = f.tgt.j; f.tgt = null; f.frame = 0; return; }
    f.anim += dt;
    f.frame = Math.floor(f.anim / 0.15) % 2;
  }

  randomSpot() {
    const s = this.state;
    const r = Math.random();
    const ready = s ? s.plots.map((p, n) => [p, n]).filter(([p]) => p.crop && p.progress >= s.crops.find((c) => c.id === p.crop).grow) : [];
    if (ready.length && r < 0.4) {
      const { i, j } = plotIJ(ready[Math.floor(Math.random() * ready.length)][1]);
      return { i: i + 0.5, j: FIELD.j + FIELD.n + 0.5 };
    }
    const spots = [
      { i: 17.5, j: 16.6 }, { i: 18.5, j: 16.6 }, { i: 20.5, j: 14.5 }, { i: 20.5, j: 13.2 },
      { i: STALL.i + 0.8, j: STALL.j + 1.4 }, { i: WELL.i + 1.2, j: WELL.j + 0.4 }, { i: FIRE.i - 0.3, j: FIRE.j + 0.9 },
      { i: POND.i - 3.2, j: POND.j - 0.5 }, { i: 13.5, j: 12.5 }, { i: DOOR.i + 0.6, j: DOOR.j + 0.8 },
    ];
    return spots[Math.floor(Math.random() * spots.length)];
  }

  // ---------- 그리기 ----------
  frame(dt) {
    this.t += dt;
    const ctx = this.ctx;
    const s = this.state;
    const light = this.daylight();
    const night = light.night > 0.4;
    this.updateFarmer(dt, light.night > 0.75);

    ctx.drawImage(this.ground, 0, 0);

    // 연못 반짝임
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (let k = 0; k < 6; k++) {
      const ph = (this.t * 0.5 + k * 1.3) % 3;
      if (ph > 1.6) continue;
      const pi = POND.i - 1.6 + (k % 3) * 1.4, pj = POND.j - 1 + Math.floor(k / 3) * 1.3;
      ctx.fillRect(Math.round(iso.x(pi, pj) + ph * 2), Math.round(iso.y(pi, pj)), ph < 0.8 ? 3 : 2, 1);
    }

    // 그림자 (빛은 왼쪽 위)
    ctx.fillStyle = 'rgba(10,30,10,.28)';
    for (const tr of this.trees) {
      ctx.beginPath();
      ctx.ellipse(tr.x + 5, tr.y - 1, tr.t.r * 0.95, tr.t.r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of [{ ...HOUSE }, { ...BARN }]) {
      const p = (i, j) => [iso.x(i, j), iso.y(i, j)];
      const [bx, by] = p(b.i + b.w, b.j), [cx, cy] = p(b.i + b.w, b.j + b.d);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(cx + 26, cy + 4); ctx.lineTo(bx + 30, by + 2); ctx.fill();
    }

    // 밭
    const plots = s?.plots.length || 0;
    const soil = s?.boosted ? this.sp.soilWet : this.sp.soilDry;
    for (let n = 0; n < FIELD.n * FIELD.n; n++) {
      const { i, j } = plotIJ(n);
      const x = iso.x(i, j), y = iso.y(i, j);
      if (n < plots) ctx.drawImage(soil, x - 16, y - 2);
      else {
        ctx.fillStyle = 'rgba(40,60,20,.25)';
        ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x + 12, y + 8); ctx.lineTo(x, y + 13); ctx.lineTo(x - 12, y + 8); ctx.fill();
      }
    }

    // 깊이 정렬
    const draw = [];
    const img = (im, x, y, base) => draw.push({ base, f: () => ctx.drawImage(im, Math.round(x), Math.round(y)) });
    if (s) {
      s.plots.forEach((p, n) => {
        if (!p.crop) return;
        const c = s.crops.find((c) => c.id === p.crop);
        const ratio = p.progress / c.grow;
        const stage = ratio >= 1 ? 4 : Math.min(3, Math.floor(ratio * 4));
        const im = this.sp.crops[p.crop][stage];
        const pc = this.plotCenter(n);
        const bob = stage === 4 ? Math.round(Math.sin(this.t * 3 + n) * 0.8) : 0;
        img(im, pc.x - Math.floor(im.width / 2), pc.y + 3 - im.height + bob, pc.y + 3);
        if (stage === 4 && Math.random() < dt * 0.6) this.particles.push({ k: 'spark', x: pc.x + (Math.random() - 0.5) * 14, y: pc.y - 4 - Math.random() * 8, life: 0.6, d: 0 });
      });
    }
    for (const seg of this.fence) draw.push({ base: seg.base, f: () => this.drawFenceSeg(seg) });
    for (const tr of this.trees) img(tr.t.canvas, tr.x - tr.t.bx, tr.y - tr.t.by, tr.y);
    const bld = (b, def) => {
      const x = iso.x(def.i, def.j) - b.ax, y = iso.y(def.i, def.j) - b.ay;
      img(b.canvas, x, y, iso.y(def.i + def.w, def.j + def.d) - 4);
      return { x, y };
    };
    const house = night ? this.houseNight : this.houseDay;
    const hPos = bld(house, HOUSE);
    const barn = night ? this.barnNight : this.barnDay;
    const bPos = bld(barn, BARN);
    const put = (sp, i, j, dy = 0) => img(sp.canvas, iso.x(i, j) - sp.bx, iso.y(i, j) - sp.by + dy, iso.y(i, j));
    put(this.sp.well, WELL.i, WELL.j);
    put(this.sp.stall, STALL.i, STALL.j);
    put(this.sp.fire, FIRE.i, FIRE.j);
    put(this.sp.crate, HOUSE.i + HOUSE.w + 0.4, HOUSE.j + 2.2);
    put(this.sp.crate, HOUSE.i + HOUSE.w + 0.9, HOUSE.j + 2.7);
    put(this.sp.barrel, HOUSE.i + HOUSE.w + 0.5, HOUSE.j + 0.8);
    put(this.sp.barrel, BARN.i + BARN.w + 0.5, BARN.j + 1.2);
    put(this.sp.crate, BARN.i + 0.6, BARN.j + BARN.d + 0.6);
    const scare = s?.boosted && Math.floor(this.t * 3) % 2 === 0 ? this.sp.scareOn : this.sp.scareOff;
    img(scare, iso.x(SCARE.i, SCARE.j) - 7, iso.y(SCARE.i, SCARE.j) - scare.height, iso.y(SCARE.i, SCARE.j));

    const f = this.farmer;
    if (!f.inside) {
      const fx = iso.x(f.i, f.j), fy = iso.y(f.i, f.j);
      const im = this.sp.farmer[f.dir][f.frame];
      draw.push({ base: fy, f: () => {
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        ctx.beginPath(); ctx.ellipse(fx + 1, fy, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(im, Math.round(fx - 6), Math.round(fy - 16));
      } });
      if (this.bubble) {
        this.bubble.style.left = `${(fx / W) * 100}%`;
        this.bubble.style.top = `${((fy - 20) / H) * 100}%`;
      }
    }
    draw.sort((a, b) => a.base - b.base);
    for (const d of draw) d.f();

    // 모닥불 불꽃 / 굴뚝 연기
    const fx0 = iso.x(FIRE.i, FIRE.j), fy0 = iso.y(FIRE.i, FIRE.j) - 5;
    if (Math.random() < dt * 14) this.particles.push({ k: 'flame', x: fx0 + (Math.random() - 0.5) * 6, y: fy0, life: 0.5 + Math.random() * 0.3, max: 0.8 });
    if (house.smoke && Math.random() < dt * 1.5) this.particles.push({ k: 'smoke', x: hPos.x + house.smoke.x + house.ax, y: hPos.y + house.smoke.y + house.ay, life: 2.8, max: 2.8 });

    this.drawParticles(dt);

    // 호버 커서
    if (this.hover >= 0) {
      const { i, j } = plotIJ(this.hover);
      ctx.strokeStyle = this.hover < plots ? '#fffbe0' : '#ffb0a0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(iso.x(i, j) + 0.5, iso.y(i, j) + 0.5); ctx.lineTo(iso.x(i + 1, j) + 0.5, iso.y(i + 1, j) + 0.5);
      ctx.lineTo(iso.x(i + 1, j + 1) + 0.5, iso.y(i + 1, j + 1) + 0.5); ctx.lineTo(iso.x(i, j + 1) + 0.5, iso.y(i, j + 1) + 0.5);
      ctx.closePath(); ctx.stroke();
    }

    // 구름 그림자
    ctx.fillStyle = 'rgba(10,30,20,.09)';
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x - c.r * 2 > W) c.x = -c.r * 2;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.4, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + c.r * 0.7, c.y + 6, c.r * 0.6, c.r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 나비 / 반딧불
    for (const b of this.critters) {
      b.ph += dt;
      const bx = iso.x(b.i, b.j) + Math.sin(b.ph * 0.7) * 40, by = iso.y(b.i, b.j) + Math.sin(b.ph * 1.3) * 12 - 10;
      if (light.night > 0.6) {
        ctx.fillStyle = `rgba(230,255,120,${0.5 + 0.5 * Math.sin(b.ph * 4)})`;
        ctx.fillRect(Math.round(bx), Math.round(by), 1, 1);
      } else if (light.night < 0.4) {
        ctx.fillStyle = b.i > 12 ? '#ffffff' : '#ffd84a';
        const wing = Math.floor(b.ph * 8) % 2;
        ctx.fillRect(Math.round(bx) - 1, Math.round(by), 1, wing ? 2 : 1);
        ctx.fillRect(Math.round(bx) + 1, Math.round(by), 1, wing ? 2 : 1);
      }
    }

    // 낮/밤
    if (light.dusk > 0) { ctx.fillStyle = `rgba(255,120,50,${0.16 * light.dusk})`; ctx.fillRect(0, 0, W, H); }
    if (light.night > 0) {
      ctx.fillStyle = `rgba(14,22,70,${0.55 * light.night})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const glow = (x, y, r, a) => {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, `rgba(255,190,90,${a * light.night})`); g.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const [b, p] of [[house, hPos], [barn, bPos]]) for (const g of b.glows) glow(p.x + b.ax + g.x, p.y + b.ay + g.y, 16, 0.35);
      glow(fx0, fy0 - 4, 40 + Math.sin(this.t * 9) * 2, 0.45);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  drawParticles(dt) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      switch (p.k) {
        case 'rain':
          if (p.y < p.gy) {
            p.y += 170 * dt; p.x += 42 * dt;
            ctx.fillStyle = 'rgba(170,220,255,.9)';
            ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 3);
          } else {
            if (!p.hit) { p.hit = true; p.life = 0.18; }
            ctx.fillStyle = 'rgba(200,235,255,.8)';
            ctx.fillRect(Math.round(p.gx) - 1, Math.round(p.gy), 3, 1);
          }
          break;
        case 'spark': {
          if (p.d > 0) { p.d -= dt; p.life += dt; break; }
          ctx.fillStyle = '#fff6a0';
          const x = Math.round(p.x), y = Math.round(p.y - (0.8 - p.life) * 6);
          ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1);
          break;
        }
        case 'dust':
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt;
          ctx.fillStyle = '#b38a55'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          break;
        case 'bubble':
          p.y += p.vy * dt;
          ctx.fillStyle = '#c4ec6e'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          break;
        case 'flame': {
          const k = 1 - p.life / p.max;
          ctx.fillStyle = k < 0.3 ? '#fff2a0' : k < 0.6 ? '#ffb030' : '#e0502a';
          const r = k < 0.5 ? 2 : 1;
          ctx.fillRect(Math.round(p.x + Math.sin(k * 9 + p.x) * 1.5), Math.round(p.y - k * 12), r, r);
          break;
        }
        case 'smoke': {
          const k = 1 - p.life / p.max;
          ctx.fillStyle = `rgba(225,225,230,${0.55 * (1 - k)})`;
          const r = 1 + Math.floor(k * 4);
          ctx.fillRect(Math.round(p.x + Math.sin(k * 6) * 3 + k * 10), Math.round(p.y - k * 28), r, r);
          break;
        }
        case 'fly': {
          p.t += dt;
          const k = Math.min(1, p.t / p.dur);
          const x = p.sx + (p.ex - p.sx) * k;
          const y = p.sy + (p.ey - p.sy) * k - Math.sin(k * Math.PI) * 34;
          ctx.drawImage(p.img, Math.round(x - p.img.width / 2), Math.round(y - p.img.height / 2));
          break;
        }
      }
    }
  }

  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
