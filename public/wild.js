// 🌌 밤마다 찾아오는 밤하늘 망아지: 발자국·당근·하늘에서 내려오고 풀 뜯고 달아나는 모습. 며칠째인지는 서버(src/wild.js)가 정하고, 여기선 자리와 움직임만
const TAU = Math.PI * 2, clamp = (v) => Math.min(1, Math.max(0, v)), ease = (u) => u * u * (3 - 2 * u);
const BODY = [[0, 0], [-7, 0], [7, 1], [-5, -8], [5, -10], [0, 5]], CORE = [[0, 0], [0, -7], [4, 1]]; // 보여야 하는 점: 발자국 둘레 · 당근 · 망아지 몸
const FAR = [15, 21], ROAM = 1.5; // 첫 자리가 농가에서 떨어진 칸 수 · 풀 뜯으며 옮겨 다니는 폭
const DOWN = 3.1, UP = 2.5, START = 1.05, RISE = 150, RUN = 7; // 내려오는 초 · 올라가는 초 · 놀라서 히힝 하는 초 · 하늘 높이 px · 그동안 앞으로 나아가는 칸
const KIND = 'pony-night', PASS = 300; // 스쳐 가는 밤: 다시 들르기까지 초

export class WildFoal {
  constructor(sc, K) { this.sc = sc; this.K = K; this.g = null; this.mode = 'away'; this.t0 = 0; this.kind = KIND; this.tint = '120,150,255'; } // K: scene.js 의 iso · PETS · centerOf
  get w() { return this.sc.state?.wild || null; }
  get visit() { return this.w.visit + (this.w.pass ? 1 : 0); } // 스쳐 가는 밤에도 이튿날 발자국이 생길 바로 그 자리에
  // ---- 자리 ----
  // 농가 문 앞에서 농장 끝까지, 하루에 한 자리씩 가까워지는 빈 땅. 장식을 옮겼을 때만 다시 고름
  spots() {
    const s = this.sc.state, w = this.w;
    if (!w) return null;
    if (this.cache?.state === s) return this.cache;
    let sig = `${this.visit}:${w.need}:${Object.keys(s.cleared || {}).length}`, h = 7;
    for (const d of s.decor || []) h = (h * 31 + d.uid * 7 + d.i * 131 + d.j * 17) | 0;
    sig += `:${h}:${JSON.stringify(s.buildings || 0)}:${this.sc.bldArt('house')}:${(s.greenhouses || []).join()}`; // 건물을 옮기거나 증축하면 가리는 자리도 달라짐
    if (this.cache?.sig === sig) { this.cache.state = s; return this.cache; }
    return (this.cache = { state: s, sig, ...this.pickSpots(w) });
  }
  pickSpots(w) {
    const sc = this.sc, free = sc.groundFree(), look = sc.groundSeen(), H = sc.houseFront(), memo = new Map();
    const ok = (i, j) => { const k = i * 1000 + j; let v = memo.get(k); if (v == null) memo.set(k, v = free(i, j)); return v; };
    const room = (i, j) => { for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) if (!ok(i + a, j + c)) return false; return [[2, 2], [3, 3], [2, 1], [1, 2], [3, 2], [2, 3]].every(([a, c]) => ok(i + a, j + c)); }; // 앞(화면 아래)에 키 큰 나무가 서서 가리지 않게
    const seen = (i, j) => look(i, j, BODY), peek = (i, j) => look(i, j, CORE); // 건물·나무 뒤면 발자국도 망아지도 안 보이고 누를 수도 없음
    const near = (p, R, keep, wides = [true, false], see = seen) => { // p 에서 가까운 넓은 빈 땅
      let best = null, bd = Infinity;
      for (const wide of wides) {
        for (let i = Math.floor(p.i - R); i <= p.i + R; i++) for (let j = Math.floor(p.j - R); j <= p.j + R; j++) {
          const d = Math.hypot(i + 0.5 - p.i, j + 0.5 - p.j);
          if (d >= bd || d > R || !ok(i, j) || (wide && !room(i, j)) || (keep && !keep(i + 0.5, j + 0.5)) || !see(i + 0.5, j + 0.5)) continue;
          bd = d; best = { i: i + 0.5, j: j + 0.5 };
        }
        if (best) return best;
      }
      return null;
    };
    const door = near(H, 5, null, [false]) || near(H, 5, null, [false], peek) || { i: H.i, j: H.j }, dist = (p) => Math.hypot(p.i - door.i, p.j - door.j);
    let far = null, top = -1;
    for (let i = Math.floor(door.i - FAR[1]); i <= door.i + FAR[1]; i++) for (let j = Math.floor(door.j - FAR[1]); j <= door.j + FAR[1]; j++) {
      const d = Math.hypot(i + 0.5 - door.i, j + 0.5 - door.j);
      if (d < FAR[0] || d > FAR[1] || !room(i, j)) continue;
      let q = 0; for (let a = -3; a <= 4; a++) for (let c = -3; c <= 4; c++) if (ok(i + a, j + c)) q++; // 둘레가 트인 곳
      q += ((Math.imul(i * 73 + j * 151 + this.visit * 997, 2654435761) >>> 0) % 1000) / 90; // 손님마다 다른 쪽
      if (q > top && seen(i + 0.5, j + 0.5)) { top = q; far = { i: i + 0.5, j: j + 0.5 }; }
    }
    far ||= near({ i: door.i + 9, j: door.j + 9 }, 9) || door;
    const list = [far], n = Math.max(3, w.need), D = dist(far), obs = sc.state.decor?.find((d) => d.id === 'observatory'), oc = obs && this.K.centerOf(obs);
    for (let k = 1; k < n - 1; k++) {
      const r = 1 - k / (n - 1); let p = { i: door.i + (far.i - door.i) * r, j: door.j + (far.j - door.j) * r };
      if (oc && !list.obs && Math.abs(dist(oc) - r * D) < D * 0.22) { p = { i: oc.i + 2.6, j: oc.j + 2.6 }; list.obs = true; } // 🔭 가는 길에 관측소가 있으면 그 앞에
      const last = dist(list.at(-1)), closer = (i, j) => Math.hypot(i - door.i, j - door.j) < last - 1.2 && Math.hypot(i - door.i, j - door.j) > 1.5, mine = near(p, 7, closer) || near(p, 7, closer, [false], peek) || near(p, 14, closer) || near(p, 14, closer, [false], peek) || door; // 장식이 빽빽하면 몸통만 보여도 됨
      list.push(mine);
    }
    list.push(door);
    // 발자국: 자리에서 농가 쪽으로 몇 걸음 다가와 보다 만 흔적 (빈 땅에만)
    const trails = list.map((p, k) => {
      const to = k < list.length - 1 ? door : { i: door.i + 2.2, j: door.j + 1.4 }, L = Math.hypot(to.i - p.i, to.j - p.j) || 1, ui = (to.i - p.i) / L, uj = (to.j - p.j) / L, out = [];
      for (let m = 0; m < 15; m++) {
        const a = 0.75 + m * 0.36; if (a > L + 1.5) break;
        const bend = Math.sin(m * 0.42 + k) * 0.32, side = m % 2 ? 0.13 : -0.13, i = p.i + ui * a - uj * (bend + side), j = p.j + uj * a + ui * (bend + side);
        if (!ok(Math.floor(i), Math.floor(j))) break;
        if (look(i, j)) out.push({ i, j, m, a: Math.atan2(ui + uj, ui - uj) });
      }
      for (const [q, a, m] of [[0.42, 2.5, 20], [0.5, 4.4, 23], [0.62, 0.6, 26], [0.36, 5.6, 29]]) out.push({ i: p.i + Math.cos(a) * q, j: p.j + Math.sin(a) * q, m, a: a * 1.7 }); // 자리에서 서성인 자국
      return out;
    });
    return { list, trails, door };
  }
  here() { const S = this.spots(); return S && (this.w.step != null || this.w.pass) ? S.list[Math.min(this.w.step || 0, S.list.length - 1)] : null; }
  // 화면을 옮길 자리
  focus() { const p = this.g && this.mode !== 'gone' ? this.g : this.here() || this.spots()?.door; return p && { i: p.i, j: p.j }; }

  // ---- 움직임 ----
  set(mode) { this.mode = mode; this.t0 = this.sc.t; }
  act(seq) { const g = this.g; Object.assign(g, { pose: 'wag', seq, wagAt: null, tgt: null, run: false }); const D = this.K.PETS[this.kind]; this.until = this.sc.t + D.actRest + D.actSeqs[seq].reduce((a, [, s]) => a + s, 0); }
  gait(d) { const g = this.g, S = this.K.PETS[this.kind].stride; g.gaitU = ((g.gaitU || 0) + d / S[g.run ? 1 : 0]) % 1; g.gaitT = this.sc.t; }
  spawn(p) { this.acts = 0; this.g = { kind: this.kind, uid: null, hearts: 0, i: p.i, j: p.j, dir: 1, pose: 'stand', seq: 0, ph: 0, tgt: null, run: false, lift: 0 }; }
  step(dt) {
    const w = this.w, sc = this.sc;
    this.dust = (this.dust || []).filter((p) => sc.t - p.t < p.life);
    if (!w || sc.edit) { if (!w) { this.g = null; this.mode = 'away'; } this.host(null); return; }
    const p = this.here(), S = this.spots(), key = `${this.visit}:${w.step}`;
    if (w.wait) { // 눌러앉은 뒤: 마구간을 놓을 때까지 농가 문 앞에
      if (this.mode !== 'wait') { this.spawn(S.door); this.set('wait'); this.act(2); }
      if (sc.t > this.until) this.act(sc.hourNow() >= 19 || sc.hourNow() < 6 ? 3 : Math.random() < 0.5 ? 0 : 2);
      return void this.host(null);
    }
    if (this.mode === 'wait') { this.g = null; this.set('away'); }
    if (this.mode === 'away' && (w.here || (w.pass && sc.t >= (this.passAt || 0)))) {
      this.spawn(p); this.nest = p; this.night = key;
      const seen = sessionStorage.getItem('wild-came') === key && !this.fresh; this.fresh = false;
      if (seen) { this.set('stay'); this.act(0); } else { this.set('come'); }
    }
    if (this.mode === 'come' && sc.t - this.t0 > 1.4) this.set('down');
    if (this.mode === 'down') {
      const u = (sc.t - this.t0) / DOWN; this.fly(clamp(u), 1);
      if (u >= 1) { sessionStorage.setItem('wild-came', key); Object.assign(this.g, { lift: 0, i: this.nest.i, j: this.nest.j, tilt: 0 }); this.set('stay'); this.act(2); }
    } else if (this.mode === 'stay') this.stay(dt, p, w);
    else if (this.mode === 'scared' && sc.t - this.t0 > START) { this.nest = { i: this.g.i, j: this.g.j }; this.set('up'); }
    if (this.mode === 'up') { const u = (sc.t - this.t0) / UP; this.fly(clamp(u), -1); if (u >= 1) { this.wink(); this.set('gone'); } }
    if (this.mode === 'gone' && w.pass) this.passAt = sc.t + PASS + Math.random() * PASS; // 못 봤을 수도 있으니 밤사이 한참 뒤에 한 번씩 더
    if (this.mode === 'gone' && (!w.here || this.night !== key)) { this.g = null; if (!w.here) this.set('away'); }
    this.host(w.n && (this.mode === 'stay' || this.mode === 'down') ? this.nest : null);
  }
  stay(dt, p, w) {
    const g = this.g, sc = this.sc;
    if ((w.pass ? this.acts > 2 : !w.here) || Math.hypot(p.i - this.nest.i, p.j - this.nest.j) > 0.1) { this.nest = { i: g.i, j: g.j }; g.pose = 'stand'; return this.set('up'); } // 날이 밝아 조용히 돌아감
    if (g.tgt) {
      const di = g.tgt.i - g.i, dj = g.tgt.j - g.j, d = Math.hypot(di, dj), v = this.K.PETS[KIND].walkV * dt;
      if (d > v) { const x = this.K.iso.x(g.i, g.j), y = this.K.iso.y(g.i, g.j); g.i += (di / d) * v; g.j += (dj / d) * v; const nx = this.K.iso.x(g.i, g.j); if (Math.abs(nx - x) > 1e-4) g.dir = nx > x ? 1 : -1; this.gait(Math.hypot(nx - x, this.K.iso.y(g.i, g.j) - y)); return; }
      g.tgt = null; return this.act(0);
    }
    if (g.pose === 'nap') return;
    if (sc.t < this.until) return;
    this.acts = (this.acts || 0) + 1;
    if (w.last && this.acts > 2) { g.pose = 'nap'; g.napAt = null; return; } // 마지막 밤: 농가 문 앞에서 잠듦
    const r = Math.random(), calm = w.step / Math.max(1, w.need - 1); // 가까이 온 날일수록 느긋함
    if (r < 0.34 && !w.last) { const a = Math.random() * TAU, to = { i: this.nest.i + Math.cos(a) * ROAM * Math.random(), j: this.nest.j + Math.sin(a) * ROAM * Math.random() }; if (sc.groundFree()(Math.floor(to.i), Math.floor(to.j))) { g.tgt = to; g.pose = 'stand'; return; } }
    this.act(r < 0.34 + calm * 0.2 ? 3 : r < 0.8 ? 0 : 2);
  }
  // 하늘길: dir 1 내려옴 · -1 올라감. 땅에서는 늘 화면 앞쪽(↘)으로 달림
  fly(u, dir) {
    const g = this.g, N = this.nest, x0 = this.K.iso.x(g.i, g.j), y0 = this.K.iso.y(g.i, g.j) - (g.lift || 0);
    g.run = true; g.tgt = g.tgt || { i: N.i, j: N.j }; g.dir = 1; g.pose = 'stand';
    if (dir > 0) { const k = 1 - (1 - u) ** 1.7; g.i = N.i - RUN * (1 - k); g.lift = RISE * (1 - u) ** 2.1; g.alpha = clamp(u * 5); g.tilt = 0.3 * clamp((1 - u) * 1.6) * clamp(u * 6 + 0.4); if (u > 0.93) g.run = false; } // 하늘에서 비스듬히 내려와 사뿐
    else { const k = u ** 1.35; g.i = N.i + RUN * 1.1 * k; g.lift = RISE * 1.25 * clamp((u - 0.12) / 0.88) ** 1.75; g.alpha = clamp((1 - u) * 4); g.tilt = -0.5 * ease(clamp((u - 0.08) / 0.4)); }
    const x = this.K.iso.x(g.i, g.j), y = this.K.iso.y(g.i, g.j) - g.lift, d = Math.hypot(x - x0, y - y0);
    if (d < 40) this.gait(d);
    if (u >= 1) g.tgt = null;
    if (this.sc.t - (this.dustAt || 0) > 0.035 && g.lift > 3) { this.dustAt = this.sc.t; for (let k = 0; k < 2; k++) this.dust.push({ t: this.sc.t, life: 0.9 + Math.random() * 1.1, x: x - 6 + (Math.random() - 0.5) * 9, y: y - 1 - Math.random() * 11, r: 0.35 + Math.random() * 0.6, v: 2 + Math.random() * 4 }); }
  }
  wink() { const g = this.g; this.star = { t: this.sc.t, x: this.K.iso.x(g.i, g.j), y: this.K.iso.y(g.i, g.j) - g.lift - 7 }; } // 사라진 자리에 별 하나가 반짝
  // 눌렀을 때: 놀라서 히힝 하고 하늘로
  scare() { if (this.mode !== 'stay' || !this.g) return false; this.g.tgt = null; this.g.run = false; this.act(1); this.sc.neighAt = this.sc.t; this.sc.onDipSound?.('neigh', 0.6); this.set('scared'); return true; }
  // 농가 앞에 자리 잡은 뒤: 달아나지 않고 하트
  pat() { const g = this.g; if (!g) return; const x = this.K.iso.x(g.i, g.j), y = this.K.iso.y(g.i, g.j); for (let k = 0; k < 3; k++) this.sc.popCorn(x + (k - 1) * 3, y - 13, 'heart'); if (g.pose === 'nap') { this.act(4); this.acts = 2; } }
  // 먼저 와 살던 밤하늘 망아지가 마중 나와 곁에서 함께 풀을 뜯음
  host(at) {
    const sc = this.sc, was = this.hostG;
    if (!at) { if (was) { Object.assign(was, { host: null, tgt: null, run: false, wait: 1 }); this.hostG = null; } return; }
    if (was) { if (![...sc.pets.values()].includes(was)) this.hostG = null; return; }
    const g = [...(sc.pets?.values() || [])].find((o) => o.kind === KIND && o.uid && !o.mount && !o.riding && !o.bathing); if (!g) return;
    const free = sc.groundFree(), c = [[1.5, -0.6], [-0.6, 1.5], [1.3, 0.9], [-1.5, 0.6], [0.6, -1.5]].map(([a, b]) => ({ i: at.i + a, j: at.j + b })).find((q) => free(Math.floor(q.i), Math.floor(q.j))) || { i: at.i + 1.1, j: at.j };
    const x = this.K.iso.x(c.i, c.j) > this.K.iso.x(at.i, at.j);
    Object.assign(g, { host: c, tgt: null, run: false, inside: false, sill: false, shade: false, sip: false, drink: null, pose: 'stand', hostTo: 0, hostFace: x ? -1 : 1 });
    const path = Math.hypot(g.i - c.i, g.j - c.j) < 14 && sc.tilePath(g, c, (i, j) => free(i, j), 22); // 가까우면 걸어서, 멀면 벌써 와 있음
    if (path) g.hostWay = [...path, c]; else { Object.assign(g, { i: c.i, j: c.j, dir: g.hostFace }); g.hostWay = []; }
    this.hostG = g;
  }
  hostStep(g, dt) { // scene.updatePets 가 부름
    const sc = this.sc, D = this.K.PETS[KIND], to = g.hostWay?.[0];
    if (to) {
      const di = to.i - g.i, dj = to.j - g.j, d = Math.hypot(di, dj), run = g.hostWay.length > 3, v = (run ? D.runV : D.walkV * 1.4) * dt, x = this.K.iso.x(g.i, g.j); g.tgt = to; g.run = run; g.pose = 'stand';
      if (d <= v) { g.hostWay.shift(); if (!g.hostWay.length) { g.tgt = null; g.run = false; g.dir = g.hostFace; g.hostTo = 0; } }
      else { g.i += (di / d) * v; g.j += (dj / d) * v; const nx = this.K.iso.x(g.i, g.j); if (Math.abs(nx - x) > 1e-4) g.dir = nx > x ? 1 : -1; }
      return;
    }
    if (sc.t < g.hostTo) return;
    const seq = Math.random() < 0.7 ? 0 : 2; g.pose = 'wag'; g.seq = seq; g.wagAt = null; g.dir = g.hostFace; g.hostTo = sc.t + D.actRest + D.actSeqs[seq].reduce((a, [, s]) => a + s, 0);
  }

  // ---- 누르기 ----
  hit(e) {
    const w = this.w, sc = this.sc; if (!w || sc.edit) return null;
    const p = sc.toLocal(e), g = this.g, iso = this.K.iso;
    if (g && (this.mode === 'stay' || this.mode === 'wait')) { const x = iso.x(g.i, g.j), y = sc.gy(g.i, g.j); if (Math.abs(p.x - x) < 9 && p.y > y - 17 && p.y < y + 3) return 'foal'; }
    if (w.step == null || w.here || this.mode !== 'away') return null;
    const S = this.spots(), c = this.here(), r = Math.max(7, 15 / sc.cam.z), rp = Math.max(4, 10 / sc.cam.z);
    if (Math.hypot(p.x - iso.x(c.i, c.j), p.y - sc.gy(c.i, c.j)) < r) return 'trail';
    return S.trails[w.step]?.some((q) => Math.hypot(p.x - iso.x(q.i, q.j), p.y - sc.gy(q.i, q.j)) < rp) ? 'trail' : null;
  }

  // ---- 그리기 ----
  hoof(q, c, night) { // 초승달 같은 말굽 하나: 은빛 테두리에 은은한 빛
    const ctx = this.sc.ctx, x = this.K.iso.x(q.i, q.j), y = this.sc.gy(q.i, q.j), a = 0.5 + 0.5 * Math.sin(this.sc.t * 1.6 - q.m * 0.55);
    ctx.save(); ctx.translate(x, y); ctx.scale(0.84, 0.5); ctx.rotate(q.a); ctx.lineCap = 'round';
    const U = (w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-1.5, -1.15); ctx.quadraticCurveTo(-0.6, -1.75, 0.5, -1.55); ctx.arc(0.35, 0, 1.55, -1.45, 1.45); ctx.quadraticCurveTo(-0.6, 1.75, -1.5, 1.15); ctx.stroke(); }; // 편자처럼 앞이 둥글고 뒤가 트임
    if (!night) { ctx.strokeStyle = 'rgba(58,72,142,.74)'; U(1.6); }
    ctx.strokeStyle = night ? `rgba(196,214,255,${0.35 + a * 0.5})` : `rgba(${Math.round(226 + a * 29)},${Math.round(234 + a * 21)},255,${0.85 + a * 0.15})`;
    U(0.9); ctx.restore();
    if (a > 0.93) this.sc.drawTwinkle(x + 0.8, y - 0.8, 0.9 + (a - 0.93) * 8, (a - 0.93) * 12, '235,242,255');
  }
  carrot(x, y, bitten) {
    const c = this.sc.ctx; c.save(); c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(x, y + 0.7, bitten ? 2.6 : 4, 1.1, 0, 0, TAU); c.fill();
    c.translate(x, y); c.scale(0.8, 0.8); c.rotate(-0.2); c.lineJoin = 'round'; c.lineCap = 'round';
    for (const [a, l, col] of [[2.62, 3.3, '#3f9238'], [3.6, 3.3, '#4ca842'], [3.1, 4, '#63bf4e']]) { c.save(); c.translate(-3.1, -0.3); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(38,72,30,.7)'; c.lineWidth = 0.28; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.55, -1.15, l, 0); c.quadraticCurveTo(l * 0.55, 1.15, 0, 0); c.fill(); c.stroke(); c.restore(); } // 잎
    const G = c.createLinearGradient(0, -1.9, 0, 1.9); G.addColorStop(0, '#ffb257'); G.addColorStop(0.5, '#f58a2a'); G.addColorStop(1, '#d9661a'); c.fillStyle = G; c.strokeStyle = '#8f4210'; c.lineWidth = 0.42;
    c.beginPath(); c.moveTo(-3.2, -1.25); c.quadraticCurveTo(-2.4, -2.05, -0.6, -1.62);
    if (bitten) { c.lineTo(0.5, -1.35); c.quadraticCurveTo(-0.35, -0.9, 0.35, -0.42); c.quadraticCurveTo(-0.4, 0.1, 0.3, 0.55); c.quadraticCurveTo(-0.3, 0.95, 0.1, 1.45); c.lineTo(-0.6, 1.6); } // 한 입 두 입 베어 문 자리
    else { c.quadraticCurveTo(2.6, -0.95, 4.9, 0.25); c.quadraticCurveTo(2.4, 1.35, -0.6, 1.62); }
    c.quadraticCurveTo(-2.4, 2.05, -3.2, 1.25); c.quadraticCurveTo(-3.75, 0, -3.2, -1.25); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(150,66,14,.55)'; c.lineWidth = 0.3; c.beginPath(); for (const [a, l] of bitten ? [[-1.7, 0.9]] : [[-1.7, 0.9], [0.3, 0.8], [2.1, 0.5]]) { c.moveTo(a, -1.5 + (0.9 - l)); c.lineTo(a + 0.12, -1.5 + (0.9 - l) + l); } c.stroke();
    c.strokeStyle = 'rgba(255,236,200,.65)'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(-2.3, -1.05); c.lineTo(-0.7, -0.95); c.stroke(); c.restore();
  }
  // 눌러 보고 싶게: 발자국 자리에서 별가루가 하나씩 피어오름
  beckon(x, y) {
    const sc = this.sc, z = Math.max(1, 2 / sc.cam.z), h = sc.hourNow(), day = h >= 6 && h < 19, cols = day ? ['88,112,224', '240,166,28'] : ['226,236,255', '255,244,200']; // 낮엔 눈밭·풀밭에서도 보이게 진하게
    for (let k = 0; k < 4; k++) { const u = sc.t * 0.42 + k / 4, e = u % 1, m = Math.floor(u) * 4 + k, a = Math.sin(e * Math.PI) ** 1.4; sc.drawTwinkle(x + Math.sin(m * 2.4) * 8, y - e * 11 + Math.cos(m * 1.7) * 3, (0.9 + (m % 3) * 0.3) * z * (0.5 + a * 0.5), a * 0.95, cols[m % 2]); }
  }
  // 바닥 것(발자국·당근)과 망아지를 그리기 차례에 넣음
  draw(draw, inView) {
    const w = this.w, sc = this.sc, iso = this.K.iso; if (!w) return;
    const S = this.spots(), c = this.here();
    if (c && !w.here) {
      for (const q of S.trails[w.step] || []) { const y = sc.gy(q.i, q.j); if (inView(iso.x(q.i, q.j), y)) draw.push({ base: y - 7 + sc.liftAt(q.i, q.j), f: () => this.hoof(q, 0, false) }); }
    }
    if (c && w.hint && w.step != null) { const x = iso.x(c.i, c.j), y = sc.gy(c.i, c.j); if (inView(x, y)) draw.push({ base: 1e9, f: () => this.beckon(x, y) }); }
    if (c && w.carrot) { const x = iso.x(c.i, c.j) + 6.5, y = sc.gy(c.i, c.j) + 1.5; if (inView(x, y)) draw.push({ base: y - 1 + sc.liftAt(c.i, c.j), f: () => this.carrot(x, y, false) }); }
    if (c && w.step > 0) { const b = S.list[w.step - 1], x = iso.x(b.i, b.j) + 6.5, y = sc.gy(b.i, b.j) + 1.5; if (inView(x, y)) draw.push({ base: y - 1 + sc.liftAt(b.i, b.j), f: () => this.carrot(x, y, true) }); } // 어젯밤 먹다 남긴 당근
    const g = this.g; if (!g || this.mode === 'gone' || this.mode === 'come' || this.mode === 'away') return;
    const x = iso.x(g.i, g.j), y = sc.gy(g.i, g.j), up = g.lift || 0;
    if (!inView(x, y - up) && !inView(x, y)) return;
    draw.push({ base: up > 14 ? 1e9 + 1 : sc.actorBase(g.i, g.j, y), f: () => (up > 0.5 || (g.alpha ?? 1) < 1 ? this.sky(x, y, g) : sc.drawPet(x, y, g)) });
    if (g.pose === 'nap' && !g.tgt) draw.push({ base: 1e9, f: () => sc.drawZzz(x, y, g) });
  }
  sky(x, y, g, shade = true) { // 공중: 몸을 기울이고, 그림자는 땅에 옅게
    const c = this.sc.ctx, up = g.lift || 0, a = g.alpha ?? 1, k = clamp(1 - up / 70);
    if (shade && k > 0) { c.fillStyle = `rgba(0,0,0,${0.18 * k})`; c.beginPath(); c.ellipse(x, y, 4 + 3 * k, 1.4 + k * 0.7, 0, 0, TAU); c.fill(); }
    c.save(); c.globalAlpha *= a; c.translate(x, y - up - 7); c.rotate(g.tilt || 0); c.translate(0, 7); this.sc.drawPet(0, 0, { ...g, lift: 0, sky: true }); c.restore();
  }
  // 밤 막 위에 얹는 빛 (scene.js 의 불빛 단계, 'lighter')
  glow(night, covered) {
    const w = this.w, sc = this.sc, ctx = sc.ctx, iso = this.K.iso; if (!w) return;
    const halo = (x, y, r, a) => { const G = ctx.createRadialGradient(x, y, 1, x, y, r); G.addColorStop(0, `rgba(${this.tint},${a * night})`); G.addColorStop(1, `rgba(${this.tint},0)`); ctx.fillStyle = G; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
    const S = this.spots(), c = this.here();
    if (c && w.step != null && !w.here) { for (const q of S.trails[w.step] || []) this.hoof(q, 0, true); halo(iso.x(c.i, c.j), sc.gy(c.i, c.j), 16, 0.18); }
    const g = this.g;
    if (g && !['gone', 'come', 'away'].includes(this.mode)) {
      const x = iso.x(g.i, g.j), y = sc.gy(g.i, g.j) - (g.lift || 0) - 7; const a0 = g.alpha ?? 1;
      halo(x, y, 24, 0.2 * a0);
      if (!covered(x, y, y + 7 + (g.lift || 0))) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.72 * night; this.sky(iso.x(g.i, g.j), sc.gy(g.i, g.j), g, false); ctx.restore(); } // 어둠 위에 몸을 한 번 더: 별 무늬가 은은히 빛남
      for (let k = 0; k < 4; k++) { const ph = (sc.t * 0.35 + k / 4) % 1, a = Math.sin(ph * Math.PI) * (g.alpha ?? 1), m = Math.floor(sc.t * 0.35 + k / 4); sc.drawTwinkle(x + Math.sin(k * 2.4 + m * 1.7) * 10, y + 4 - ph * 9 - ((k * 0.37) % 1) * 6, 0.4 + a * 0.5, a * 0.8 * night, '214,226,255'); }
    }
    for (const p of this.dust || []) { const e = (sc.t - p.t) / p.life; sc.drawTwinkle(p.x - e * p.v, p.y + e * p.v * 1.6, p.r * (1.25 - e * 0.6), Math.sin(Math.min(1, e * 4 + 0.35) * Math.PI / 2) * (1 - e) * 0.95, '220,230,255'); }
    const T = this.star, e = T ? (sc.t - T.t) / 1.5 : 1;
    if (e < 1) { const a = Math.sin(e * Math.PI); halo(T.x, T.y, 10 + a * 16, 0.6 * a); sc.drawTwinkle(T.x, T.y, 1.4 + a * 3.4, a, '240,245,255'); }
  }
}
const DASH = 1.35, REACH = 13; // 🦄 은빛으로 쏜살같이 내려오는 초 · 그동안 달리는 칸
// 🦄 별을 다 이은 뒤 하늘에서 내려오는 유니콘: 농가 앞에 내려앉아 무지개 마구간을 놓을 때까지 기다림
const GUEST = { visit: 0, n: 0, need: 3, step: null, wait: true };
export class Unicorn extends WildFoal {
  constructor(sc, K) { super(sc, K); this.kind = 'pony-unicorn'; this.tint = '255,190,235'; this.called = false; }
  get u() { return this.sc.state?.unicorn; }
  get w() { return this.u?.wait || (this.u?.news && this.g) ? GUEST : null; }
  get landed() { return this.mode === 'wait'; }
  call() { this.called = true; } // 화면이 조용해지면 내려오라고 부름 (창에 가려 못 보고 지나가지 않게)
  pickSpots() { // 농가 앞 빈 땅. 밤하늘 망아지가 문 앞에 와 있으면 옆으로 비켜 섬
    const sc = this.sc, H = sc.houseFront(), free = sc.groundFree(), look = sc.groundSeen(), foal = sc.wild?.g; let best = null, bd = 1e9;
    for (const pts of [BODY, CORE]) { for (let i = Math.floor(H.i - 7); i <= H.i + 7; i++) for (let j = Math.floor(H.j - 7); j <= H.j + 7; j++) { const p = { i: i + 0.5, j: j + 0.5 }, d = Math.hypot(p.i - H.i, p.j - H.j); if (d < 1.2 || d >= bd || !free(i, j) || !free(i + 1, j) || !free(i, j + 1) || (foal && Math.hypot(p.i - foal.i, p.j - foal.j) < 2.4) || !look(p.i, p.j, pts)) continue; bd = d; best = p; } if (best) break; }
    const door = best || { i: H.i + 1.5, j: H.j + 1.5 }; return { list: [door], trails: [[]], door };
  }
  here() { return null; }
  step() {
    const sc = this.sc; this.dust = (this.dust || []).filter((p) => sc.t - p.t < p.life);
    if (!this.u || sc.edit || !(this.u.wait || this.u.news)) { if (!sc.edit) { this.g = null; this.mode = 'away'; this.called = false; } return; }
    if (this.mode === 'away') { if (this.u.news && !this.called) return; this.cache = null; const door = this.spotsNow().door; this.spawn(door); this.nest = door; if (this.u.news) return this.set('come'); this.set('wait'); return this.act(2); }
    if (this.mode === 'come') { if (sc.t - this.t0 > 1.2) this.set('down'); return; }
    if (this.mode === 'down') { const u = clamp((sc.t - this.t0) / DASH); this.fly(u); if (u >= 1) { Object.assign(this.g, { lift: 0, i: this.nest.i, j: this.nest.j, tilt: 0 }); this.set('wait'); this.act(1); } return; }
    if (sc.t > this.until) { const h = sc.hourNow(); this.act(h >= 19 || h < 6 ? 3 : Math.random() < 0.5 ? 0 : 2); }
  }
  // 먼 하늘에서 은빛 줄을 그으며 단숨에 내려와 농가 앞에 멈춰 섬
  fly(u) {
    const g = this.g, N = this.nest, iso = this.K.iso, x0 = iso.x(g.i, g.j), y0 = iso.y(g.i, g.j) - g.lift, k = 1 - (1 - u) ** 1.45; Object.assign(g, { run: u < 0.95, tgt: u < 1 ? { i: N.i, j: N.j } : null, dir: 1, pose: 'stand', i: N.i - REACH * (1 - k), lift: RISE * 1.15 * (1 - u) ** 2, alpha: clamp(u * 12), tilt: 0.36 * clamp((1 - u) * 1.7) });
    const x = iso.x(g.i, g.j), y = iso.y(g.i, g.j) - g.lift, d = Math.hypot(x - x0, y - y0); if (u > 0.02 && d < 60) this.gait(d); (this.path ||= []).push({ t: this.sc.t, x, y }); if (u <= 0.02) this.path = [];
    for (let n = 0; n < 2; n++) this.dust.push({ t: this.sc.t, life: 0.5 + Math.random() * 0.9, x: x - 5 + (Math.random() - 0.5) * 9, y: y - 1 - Math.random() * 12, r: 0.4 + Math.random() * 0.7, v: 2 + Math.random() * 4 });
  }
  draw(draw, inView) { super.draw(draw, inView); if (this.path?.length) draw.push({ base: 1e9, f: () => this.streak() }); }
  streak() { // 지나온 길에 남는 은빛 줄
    const c = this.sc.ctx, now = this.sc.t, P = (this.path = this.path.filter((p) => now - p.t < 0.45)); c.save(); c.lineCap = 'round';
    for (let n = 1; n < P.length; n++) { const a = P[n - 1], b = P[n], k = 1 - (now - b.t) / 0.45; for (let j = 0; j < 5; j++) { const h = 2 + j * 2.6; c.strokeStyle = ['#cfdcff', '#ffffff', '#b4c8ff', '#ffffff', '#ffd9f0'][j]; c.globalAlpha = k * k * (j % 2 ? 0.75 : 0.5); c.lineWidth = Math.max(0.2, (j % 2 ? 1.5 : 0.9) * k); c.beginPath(); c.moveTo(a.x - 5, a.y - h); c.lineTo(b.x - 5, b.y - h); c.stroke(); } }
    c.restore();
  }
  spotsNow() { return (this.cache = { state: this.sc.state, sig: '', ...this.pickSpots() }); }
  spots() { return this.cache || this.spotsNow(); }
  hit(e) { const g = this.g; if (!g || this.mode !== 'wait' || this.sc.edit) return null; const p = this.sc.toLocal(e), x = this.K.iso.x(g.i, g.j), y = this.sc.gy(g.i, g.j); return Math.abs(p.x - x) < 9 && p.y > y - 19 && p.y < y + 3 ? 'unicorn' : null; }
}
