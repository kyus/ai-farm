// 🎩 별주부: 네 계절의 물의 주인을 모두 놓아주면 찾아오는 용왕의 심부름꾼. 낚시터로 헤엄쳐 와 기다리는 모습(Envoy) · 물길 헤엄 · 토끼와 마주치는 장면. 찾아왔는지는 서버(game.js advanceEnvoy)가 정함
import { WildFoal } from './wild.js';
import { t } from './i18n.js';
export const ENVOY = 'turtle-byeol', ENVOY_HOME = 'rabbit-notice';
const TAU = Math.PI * 2, clamp = (v) => Math.min(1, Math.max(0, v)), ease = (u) => u * u * (3 - 2 * u), mix = (a, b, u) => a + (b - a) * u, pick = (a) => a[Math.floor(Math.random() * a.length)];
const GUEST = { visit: 0, n: 0, need: 3, step: null, wait: true };
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]], BODY = [[0, 0], [-6, -2], [6, -2], [3, -9]];
// 평영 한 번: [시트 칸, 초, 끝날 때 빠르기(칸/초)]. 팔 뻗기 → 벌리기 → 당기며 차기 → 미끄러지기
const STROKE = [[20, 0.34, 0.26], [21, 0.26, 0.3], [22, 0.32, 0.88], [23, 0.72, 0.38]], BEAT = STROKE.reduce((a, [, s]) => a + s, 0);
const SINK = 3.6, LINE = 42; // 물은 땅보다 한 단 낮음(논리 px) · 시트에서 발끝보다 이만큼 위가 물에 닿는 줄(시트 px)
const INTO = 1.25, OUT = 1.5, AGAIN = [45, 60], FAR = 10; // 물에 들어가고 나오는 초 · 다시 헤엄칠 때까지 · 집에서 이 칸 안의 물가로
const ASK = [['귀가 길고…', '눈이 동그랗고…', '아무래도 닮았소', '간은 잘 계시오?'], ['거기 계신 분, 잠시만', '용궁 구경 안 하시겠소?', '간은 두고 오셔도 되오'], ['이 그림, 본 적 있으시오?', '…', '…본인이시오?']], SAY = 1.9, HELLO = 'ai-farm-byeol-hello';

export class Envoy extends WildFoal {
  constructor(sc, K) { super(sc, K); this.kind = ENVOY; this.called = false; this.rings = []; this.drops = []; }
  get b() { return this.sc.state?.byeol; }
  get w() { return this.b?.wait || (this.b?.news && this.g) ? GUEST : null; }
  get landed() { return this.mode === 'wait'; }
  call() { this.called = true; }
  host() {}
  here() { return null; }

  // ---- 물가 찾기 ----
  look() { this.sc.stoneAt = this.sc.stoneCrossings(); } // 디딤돌 자리를 지금 것으로 (그 사이로는 못 헤엄침)
  wet(i, j) { return this.sc.swanGo(Math.floor(i), Math.floor(j)); }
  // p 둘레 R 칸 안에서 물과 맞닿은 땅: 가까운 차례로 { at: 땅, a·c: 물 칸 }
  shores(p, R, ok) {
    const out = [];
    for (let i = Math.floor(p.i - R); i <= p.i + R; i++) for (let j = Math.floor(p.j - R); j <= p.j + R; j++) {
      const at = { i: i + 0.5, j: j + 0.5 }, d = Math.hypot(at.i - p.i, at.j - p.j); if (d > R || this.wet(i, j)) continue;
      const s = SIDES.find(([x, y]) => this.wet(i + x, j + y)); if (s && ok(at)) out.push({ at, a: i + s[0], c: j + s[1], d });
    }
    return out.sort((x, y) => x.d - y.d);
  }
  // 물 칸 (a,c) 에서 이어진 물 (n 칸까지): 칸 → 온 칸
  pool(a, c, n = 260) {
    const from = new Map([[`${a},${c}`, null]]), q = [[a, c]];
    for (let h = 0; h < q.length && q.length < n; h++) for (const [x, y] of SIDES) { const na = q[h][0] + x, nc = q[h][1] + y, k = `${na},${nc}`; if (!from.has(k) && this.wet(na, nc)) { from.set(k, q[h]); q.push([na, nc]); } }
    return { from, q };
  }
  way(from, to) { // 물 칸을 따라가는 길 (칸 한가운데). 바로 앞(화면 아래)이 땅이면 몸이 물가에 걸쳐 보이므로 되도록 돌아감
    const key = (x, y) => `${x},${y}`, best = new Map([[key(from[0], from[1]), 0]]), prev = new Map([[key(from[0], from[1]), null]]), open = [[0, from[0], from[1]]], done = new Set();
    while (open.length && done.size < 700) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k; const [d, x, y] = open.splice(m, 1)[0], k0 = key(x, y); if (done.has(k0)) continue; done.add(k0); if (x === to[0] && y === to[1]) break;
      for (const [a, c] of SIDES) { const nx = x + a, ny = y + c, k = key(nx, ny); if (done.has(k) || !this.wet(nx, ny)) continue; const v = d + 1 + (this.wet(nx + 1, ny) ? 0 : 1.2) + (this.wet(nx, ny + 1) ? 0 : 1.2); if (v < (best.get(k) ?? 1e9)) { best.set(k, v); prev.set(k, [x, y]); open.push([v, nx, ny]); } }
    }
    if (!prev.has(key(to[0], to[1]))) return null; const out = []; for (let q = to; q; q = prev.get(key(q[0], q[1]))) out.unshift([q[0] + 0.5, q[1] + 0.5]); return out;
  }
  // 몸이 땅에 걸치지 않고 곧게 갈 수 있는 곳은 곧게, 꺾이는 데는 둥글게 → 촘촘한 점들
  smooth(pts) {
    const open = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = -(b[1] - a[1]) / L * 0.3, uy = (b[0] - a[0]) / L * 0.3; for (let k = 0; k <= n; k++) { const x = mix(a[0], b[0], k / n), y = mix(a[1], b[1], k / n); if (!this.wet(x, y) || !this.wet(x + ux, y + uy) || !this.wet(x - ux, y - uy)) return false; } return true; };
    const P = [pts[0]]; for (let k = 0; k < pts.length - 1;) { let m = k + 1; while (m + 1 < pts.length && open(pts[k], pts[m + 1])) m++; P.push(pts[m]); k = m; }
    const S = [P[0]], to = (a, b, r) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = Math.min(r, L / 2) / L; return [mix(a[0], b[0], q), mix(a[1], b[1], q)]; };
    for (let k = 1; k < P.length - 1; k++) { const p = P[k], a = to(p, P[k - 1], 0.45), b = to(p, P[k + 1], 0.45); for (let n = 0; n <= 6; n++) { const u = n / 6; S.push([0, 1].map((x) => (1 - u) ** 2 * a[x] + 2 * u * (1 - u) * p[x] + u * u * b[x])); } }
    S.push(P.at(-1)); const len = [0]; for (let k = 1; k < S.length; k++) len.push(len[k - 1] + Math.hypot(S[k][0] - S[k - 1][0], S[k][1] - S[k - 1][1]));
    return { S, len, total: len.at(-1) };
  }
  at(R, d) { let k = 1; while (k < R.S.length - 1 && R.len[k] < d) k++; const u = clamp((d - R.len[k - 1]) / Math.max(1e-6, R.len[k] - R.len[k - 1])); return { i: mix(R.S[k - 1][0], R.S[k][0], u), j: mix(R.S[k - 1][1], R.S[k][1], u) }; }

  // ---- 헤엄 ----
  // 한 바퀴: 이어진 물에서 먼 쪽 두 곳을 들러 돌아옴
  tour(a, c) {
    const P = this.pool(a, c), far = P.q.filter(([x, y]) => Math.hypot(x - a, y - c) >= Math.min(4, Math.sqrt(P.q.length) * 0.6) && Math.hypot(x - a, y - c) <= 13); if (P.q.length < 5 || !far.length) return null;
    const A = pick(far), B = pick(far), legs = [this.way([a, c], A), this.way(A, B), this.way(B, [a, c])]; if (legs.some((l) => !l)) return null;
    const pts = [legs[0][0]]; for (const l of legs) for (const p of l.slice(1)) pts.push(p); return pts.length > 2 ? this.smooth(pts) : null;
  }
  start(g, S, R, way) { g.swim = { ph: 'in', t0: this.sc.t, S, R, d: 0, beat: 0, v: 0.3, way }; Object.assign(g, { tgt: null, run: false, lift: 0, frame: null, swimGo: null }); }
  goSwim(g, d, { pass, free }) {
    const sc = this.sc; if (sc.edit || (g.swimAgain || 0) > sc.t) return false; g.swimAgain = sc.t + 12; this.look();
    for (const S of this.shores(g, FAR, (p) => free(p.i, p.j)).slice(0, 8)) {
      const path = Math.hypot(S.at.i - g.i, S.at.j - g.j) < 0.05 ? [S.at] : sc.tilePath(g, S.at, pass, 24) || (Math.floor(S.at.i) === Math.floor(g.i) && Math.floor(S.at.j) === Math.floor(g.j) ? [S.at] : null); if (!path) continue;
      const R = this.tour(S.a, S.c); if (!R) continue;
      g.swimGo = { ...S, R, t: sc.t }; g.run = false; g.tgt = this.K.leg(path); return true;
    }
    return false;
  }
  // 걸어서 닿았을 때 (scene.updatePets): 물가면 물로, 토끼 앞이면 두루마리를 펼침
  arrive(g) {
    const sc = this.sc;
    if (g.swimGo) { const W = g.swimGo; g.swimGo = null; if (Math.hypot(g.i - W.at.i, g.j - W.at.j) > 0.4 || !this.wet(W.a, W.c)) return false; this.start(g, W, W.R); return true; }
    const M = g.meetGo; if (!M) return false; const r = M.r; if (this.can(r) && !M.again && Math.hypot(r.i - g.i, r.j - g.j) > 1.05) { M.again = true; const path = this.beside(g, r, M.ctx); if (path) { g.tgt = this.K.leg(path); return true; } } // 그새 토끼가 옮겨 갔으면 한 번 더 다가섬
    g.meetGo = null; if (!this.can(r) || Math.hypot(r.i - g.i, r.j - g.j) > 1.9) return false;
    g.meet = { r, t0: sc.t, lines: pick(ASK) }; g.tgt = null; g.dir = this.K.iso.x(r.i, r.j) >= this.K.iso.x(g.i, g.j) ? 1 : -1; r.react = null; return true;
  }
  // 펫마다 한 프레임 (true: 이 일을 하는 동안은 다른 일을 안 함)
  petStep(g, dt, { night, home, d, ctx }) {
    if (night || this.sc.edit) { g.swimGo = g.meetGo = null; if (g.meet) { g.meet = null; g.frame = null; } }
    if (g.swim) { this.swim(g, dt, night, home); return !!g.swim; }
    if (!night && !g.meet && !g.meetGo && !g.swimGo && (g.tgt || g.pose === 'sit' && g.wait < 1)) this.hello(g, d, ctx); // 산책 중이었어도 바로 (하던 동작은 마치고)
    if (g.meetGo) this.hold(g);
    if (g.meet) { this.meet(g); return !!g.meet; }
    return false;
  }
  swim(g, dt, night, home) {
    const sc = this.sc, W = g.swim, L = W.S.at, E = { i: W.S.a + 0.5, j: W.S.c + 0.5 }, u = sc.t - W.t0, face = (i0, j0) => { const x = this.K.iso.x(g.i, g.j) - this.K.iso.x(i0, j0); if (Math.abs(x) > 1e-4) W.turn = x > 0 ? 1 : -1; if (W.turn && W.turn !== g.dir && sc.t - (W.turned ?? -9) > 0.7) { g.dir = W.turn; W.turned = sc.t; } };
    g.walkT = sc.t;
    if (!this.wet(g.i, g.j) && W.ph === 'go') { Object.assign(g, home); return this.ashore(g); } // 헤엄치는 사이 물길을 메우거나 얼어붙음
    if (W.ph === 'in') {
      const q = clamp(u / INTO), k = ease(clamp((q - 0.12) / 0.88)), i0 = g.i, j0 = g.j; g.i = mix(L.i, E.i, k); g.j = mix(L.j, E.j, k); face(i0, j0); W.k = k;
      if (k >= 0.5 && !W.wet) { W.wet = true; this.splash(g, 1); }
      if (q >= 1) { W.ph = 'go'; W.beat = BEAT - 0.5; }
      return;
    }
    if (W.ph === 'go') {
      const calm = sc.hoverPet === g.uid && g.uid != null; W.beat += dt; if (W.beat >= BEAT) { W.beat -= BEAT; W.rung = false; }
      let b = W.beat, n = 0; while (n < 3 && b >= STROKE[n][1]) b -= STROKE[n++][1];
      const v0 = STROKE[(n + 3) % 4][2], v = calm ? 0.06 : mix(v0, STROKE[n][2], ease(b / STROKE[n][1])) * (night ? 1.25 : 1); W.n = n; W.d += v * dt; W.v = v;
      if (n === 2 && !W.rung && b > 0.08) { W.rung = true; this.ring(g, 1); }
      const p = this.at(W.R, W.d), i0 = g.i, j0 = g.j; g.i = p.i; g.j = p.j; face(i0, j0);
      if (night && !W.home) { const back = this.way([Math.floor(g.i), Math.floor(g.j)], [W.S.a, W.S.c]); W.home = true; if (back) { back[0] = [g.i, g.j]; if (back.length > 1) { W.R = this.smooth(back); W.d = 0; } } } // 해가 지면 곧장 돌아감
      if (W.d >= W.R.total) { W.ph = 'out'; W.t0 = sc.t; W.from = { i: g.i, j: g.j }; W.wet = false; }
      return;
    }
    const q = clamp(u / OUT), k = ease(clamp(q / 0.8)), i0 = g.i, j0 = g.j; g.i = mix(W.from.i, L.i, k); g.j = mix(W.from.j, L.j, k); face(i0, j0); W.k = 1 - k; W.q = q;
    if (k >= 0.5 && !W.wet) { W.wet = true; this.splash(g, 0.5); }
    if (q >= 1) this.ashore(g);
  }
  ashore(g) { const S = g.swim.S, way = g.swim.way; g.swim = null; g.swimAgain = this.sc.t + AGAIN[0] + Math.random() * AGAIN[1]; g.drip = this.sc.t; Object.assign(g, { tgt: null, pose: 'sit', wait: way ? 0 : 1.2, back: !way, shore: S.at, frame: null }); }
  // 헤엄을 마치면 집 앞으로 (멀면 길을 따라)
  homeward(g, door, pass) { if (!g.back) return false; g.back = false; const p = Math.hypot(door.i - g.i, door.j - g.j) > 2.5 && this.sc.tilePath(g, door, pass, 30); if (!p) return false; g.run = false; g.tgt = this.K.leg(p); return true; }

  // ---- 토끼와 마주치기 ----
  can(r) { return !!r && this.sc.pets && [...this.sc.pets.values()].includes(r) && !r.riding && !r.bathing && !r.inside && !r.roof && !r.mount && !r.feast && !r.fetch; }
  beside(g, r, { pass, free }) { // 토끼 옆 (화면에서 왼쪽·오른쪽, 가까운 쪽부터)
    const near = (p) => Math.hypot(p.i - g.i, p.j - g.j), list = [[[-0.46, 0.46], [0.46, -0.46]], [[-0.85, 0.3], [0.3, -0.85], [-0.3, 0.85], [0.85, -0.3]], [[-0.9, 0.9], [0.9, -0.9]]].flatMap((L) => L.map(([a, b]) => ({ i: r.i + a, j: r.j + b })).filter((p) => free(p.i, p.j)).sort((p, q) => near(p) - near(q)));
    for (const p of list) { const path = this.sc.tilePath(g, p, pass, 26) || (Math.hypot(p.i - g.i, p.j - g.j) < 1.5 ? [p] : null); if (path) return path; }
    return null;
  }
  goMeet(g, ctx) {
    const sc = this.sc; if ((g.meetAgain || 0) > sc.t) return false; g.meetAgain = sc.t + 25;
    const list = [...sc.pets.values()].filter((r) => r.kind.startsWith('rabbit') && this.can(r) && Math.hypot(r.i - g.i, r.j - g.j) < 12).sort((a, b) => Math.hypot(a.i - g.i, a.j - g.j) - Math.hypot(b.i - g.i, b.j - g.j));
    for (const r of list.slice(0, 3)) { const path = this.beside(g, r, ctx); if (path) { g.meetGo = { r, ctx, near: false }; g.run = false; g.tgt = this.K.leg(path); return true; } }
    return false;
  }
  // 벽보를 처음 놓거나 옮기면 그 자리에서 한 번은 꼭 (말을 마친 자리를 기억 · 가까이에 토끼가 없으면 생길 때까지 기다림)
  told() { if (this.toldAt == null) { try { this.toldAt = localStorage.getItem(HELLO) || ''; } catch { this.toldAt = ''; } } return this.toldAt; }
  hello(g, d, ctx) {
    g.at = `${d.i},${d.j}`; if (this.sc.edit || this.told() === g.at || (g.helloAt || 0) > this.sc.t) return false;
    g.helloAt = this.sc.t + 3; g.meetAgain = 0; if (!this.goMeet(g, ctx)) return false;
    const M = g.meetGo, r = M.r, near = [[0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7], [1, 0], [0, 1]].map(([a, c]) => ({ i: g.i + a, j: g.j + c })).filter((p) => ctx.free(p.i, p.j)).sort((p, q) => Math.hypot(p.i - r.i, p.j - r.j) - Math.hypot(q.i - r.i, q.j - r.j));
    for (const p of Math.hypot(r.i - g.i, r.j - g.j) > 2 ? near.slice(0, 3) : []) { const path = this.sc.tilePath(r, p, ctx.pass, 30); if (path) { M.come = true; Object.assign(r, { tgt: this.K.leg(path), pose: 'stand', wait: 0, run: true }); break; } } // 거북이 걸음은 느리니 이번엔 토끼도 마중 나옴
    return true;
  }
  said(g) { if (!g.at || this.told() === g.at) return; this.toldAt = g.at; try { localStorage.setItem(HELLO, g.at); } catch {} }
  hold(g) { // 가까이 가면 토끼가 멈춰 서서 쳐다봄
    const M = g.meetGo, r = M.r; if (!this.can(r)) { g.meetGo = null; return; }
    if (Math.hypot(r.i - g.i, r.j - g.j) > (M.come && r.tgt ? 1.5 : 3.2)) return;
    Object.assign(r, { tgt: null, wait: 1, pose: 'sit', run: false, dir: this.K.iso.x(g.i, g.j) >= this.K.iso.x(r.i, r.j) ? 1 : -1 });
    if (!M.near) { M.near = true; const path = this.beside(g, r, M.ctx); if (path) g.tgt = this.K.leg(path); }
  }
  meet(g) { // 두루마리를 펼쳐 견주어 보다가 → 한마디 → 꾸벅
    const M = g.meet, r = M.r, e = this.sc.t - M.t0, n = M.lines.length, talk = 0.9 + n * SAY, end = talk + 1.6; g.tgt = null; g.pose = 'sit'; g.wait = 0.5;
    if (!this.can(r)) { g.meet = null; g.frame = null; return; }
    if (e < talk + 0.5) Object.assign(r, { tgt: null, wait: 1, pose: 'sit', run: false, dir: -g.dir });
    g.frame = e < 0.3 ? 12 : e < talk - SAY ? (e % 2.3 > 2.15 ? 15 : 10) : e < talk ? 8 : e < talk + 0.25 ? 13 : e < end - 0.3 ? 14 : 12;
    if (e > talk + 0.5 && !M.left) { M.left = true; this.said(g); Object.assign(r, { wait: 0, pose: 'stand', run: true }); } // 토끼는 못 들은 척 제 갈 길
    if (e > end) { g.meet = null; g.frame = null; g.meetAgain = this.sc.t + 90 + Math.random() * 120; g.back = true; g.wait = 0.6; }
  }
  // 말: 머리 위에 한 줄씩
  words(g, x, y) {
    const M = g.meet, e = this.sc.t - M.t0 - 0.7, n = Math.floor(e / SAY); if (e < 0 || n >= M.lines.length) return;
    const c = this.sc.ctx, u = (e % SAY) / SAY, a = Math.min(1, u * 8, (1 - u) * 7), size = Math.max(3.6, 12.5 / this.sc.cam.z), text = t(M.lines[n]);
    c.save(); c.globalAlpha *= a; c.font = `400 ${size}px "Jua", "Apple SD Gothic Neo", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(text).width + size * 1.3, h = size * 1.75, cx = x + g.dir * 2, cy = y - 13.5 - h / 2 - (1 - a) * 1.2;
    c.fillStyle = '#fffaf0'; c.strokeStyle = '#5b3a20'; c.lineWidth = size * 0.11; c.beginPath(); c.roundRect(cx - w / 2, cy - h / 2, w, h, h * 0.42); c.moveTo(cx - size * 0.35, cy + h / 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(cx - size * 0.4, cy + h / 2 - size * 0.08); c.lineTo(cx, cy + h / 2 + size * 0.5); c.lineTo(cx + size * 0.4, cy + h / 2 - size * 0.08); c.fill(); c.beginPath(); c.moveTo(cx - size * 0.4, cy + h / 2); c.lineTo(cx, cy + h / 2 + size * 0.5); c.lineTo(cx + size * 0.4, cy + h / 2); c.stroke();
    c.fillStyle = '#4a2f1a'; c.fillText(text, cx, cy + size * 0.06); c.restore();
  }

  // ---- 낚시터로 찾아옴 ----
  pickSpots() {
    this.look(); const sc = this.sc, homes = (sc.state.decor || []).filter((d) => sc.petOf?.[d.id] && d.id !== ENVOY_HOME), hidden = (x, y) => [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]].some(([a, c]) => this.K.bridge(Math.floor(x) + a, Math.floor(y) + c)), piers = (sc.state.decor || []).filter((d) => d.id === 'fishing-pier' || d.id === 'ice-fishing'), C = piers.length ? this.K.centerOf(piers[0]) : sc.houseFront(), free = sc.groundFree(), look = sc.groundSeen(), ok = (p) => free(Math.floor(p.i), Math.floor(p.j)) && look(p.i, p.j, BODY);
    let top = null, score = -1; // 오는 길이 다리나 장식에 가리지 않는 물가로
    for (const S of this.shores(C, 9, ok).slice(0, 24)) {
      for (const to of this.pool(S.a, S.c, 90).q.filter(([x, y]) => { const d = Math.hypot(x - S.a, y - S.c); return d >= 3 && d <= 6; }).slice(0, 24)) {
        const path = this.way(to, [S.a, S.c]); if (!path || path.length > 9) continue;
        const seen = path.filter(([x, y]) => !hidden(x, y) && look(x, y, [[0, 4], [0, -5], [-6, 3], [6, 3]])).length / path.length, v = seen * 3 + (S.open ??= look(S.at.i, S.at.j, [[-8, 1], [8, 1], [0, 4], [6, -8]])) * 1.5 - (S.busy ??= homes.some((d) => Math.hypot(d.i + 0.5 - S.at.i, d.j + 0.5 - S.at.j) < 3.6)) * 1.2 - S.d * 0.12 + Math.min(path.length, 7) * 0.06; if (v > score) { score = v; top = { S, path }; }
      }
    }
    if (top) return { list: [top.S.at], trails: [[]], door: top.S.at, shore: top.S, path: top.path };
    let best = null, bd = 1e9; for (let i = Math.floor(C.i - 8); i <= C.i + 8; i++) for (let j = Math.floor(C.j - 8); j <= C.j + 8; j++) { const p = { i: i + 0.5, j: j + 0.5 }, d = Math.hypot(p.i - C.i, p.j - C.j); if (d > 1.6 && d < bd && ok(p)) { bd = d; best = p; } } // 물이 얼었거나 없으면 걸어서
    const H = sc.houseFront(), door = best || { i: H.i + 1, j: H.j + 1 }; return { list: [door], trails: [[]], door, shore: null, path: null };
  }
  spotsNow() { return (this.cache = { state: this.sc.state, sig: '', ...this.pickSpots() }); }
  spots() { return this.cache || this.spotsNow(); }
  step(dt) {
    const sc = this.sc, b = this.b; this.rings = this.rings.filter((r) => sc.t - r.t < r.life); this.drops = this.drops.filter((r) => sc.t - r.t < 0.7);
    if (!b || sc.edit || !(b.wait || b.news)) { if (!sc.edit) { this.g = null; this.mode = 'away'; this.called = false; } return; }
    if (this.mode === 'away') {
      if (b.news && !this.called) return; const S = this.spotsNow(); this.spawn(S.door); this.nest = S.door;
      if (!b.news) { this.set('wait'); return this.act(1); }
      if (S.path) { const R = this.smooth(S.path); Object.assign(this.g, { i: R.S[0][0], j: R.S[0][1] }); this.start(this.g, S.shore, R, true); Object.assign(this.g.swim, { ph: 'go', wet: true }); this.g.alpha = 0; } else this.g.alpha = 0;
      return this.set('come');
    }
    const g = this.g; if (!g) return;
    if (this.mode === 'come') {
      g.alpha = clamp((sc.t - this.t0) / 0.8); if (g.swim) { const d = g.dir; this.swim(g, dt, false, this.nest); if (g.swim) return; g.dir = d; } if (sc.t - this.t0 < 1) return;
      Object.assign(g, { alpha: 1, i: this.nest.i, j: this.nest.j }); this.set('wait'); return this.act(0); // 물에서 올라와 꾸벅
    }
    if (sc.t > this.until) { const h = sc.hourNow(); if (h >= 19 || h < 6) { g.pose = 'nap'; this.until = sc.t + 20; } else this.act(pick([0, 1, 1, 2])); }
  }
  pat() { if (this.g && this.mode === 'wait') { this.act(0); this.g.wagAt = this.sc.t - this.K.PETS[ENVOY].actRest; } }
  hit(e) { const g = this.g; if (!g || this.mode !== 'wait' || this.sc.edit) return null; const p = this.sc.toLocal(e), x = this.K.iso.x(g.i, g.j), y = this.sc.gy(g.i, g.j); return Math.abs(p.x - x) < 7.5 && p.y > y - 13 && p.y < y + 3 ? 'envoy' : null; }
  focus() { const p = this.g || this.spots().door; return { i: p.i, j: p.j }; }

  // ---- 그리기 ----
  ring(g, k) { this.rings.push({ x: this.K.iso.x(g.i, g.j) - g.dir * 1.5, y: this.K.iso.y(g.i, g.j) + SINK + 0.6, t: this.sc.t, k, life: 1.7 }); }
  splash(g, k) {
    const sc = this.sc, W = g.swim.S, E = { i: mix(g.i, W.a + 0.5, 0.75), j: mix(g.j, W.c + 0.5, 0.75) }, x = this.K.iso.x(E.i, E.j), y = this.K.iso.y(E.i, E.j) + SINK * 0.8; this.ring({ ...E, dir: 0 }, 0.9 * k); this.ring({ ...E, dir: 0 }, 0.55 * k);
    for (let n = 0; n < 16 * k; n++) { const a = Math.random() * TAU; this.drops.push({ x: x + Math.cos(a) * 2.5, y: y + Math.sin(a) * 0.9, vx: Math.cos(a) * (3 + Math.random() * 7), vy: 11 + Math.random() * 12 * k, t: sc.t, r: 0.3 + Math.random() * 0.45 }); }
    const v = sc.view(); if (x > v.x && x < v.x + v.w && y > v.y && y < v.y + v.h) sc.onDipSound?.('plunge', Math.min(0.5, Math.max(0.12, sc.cam.z / 5)) * k);
  }
  draw(draw, inView) {
    const sc = this.sc, c = sc.ctx, iso = this.K.iso;
    for (const r of this.rings) if (inView(r.x, r.y)) draw.push({ base: iso.y(0, 0) - 1e6 + r.y, f: () => { const u = (sc.t - r.t) / r.life, R = (3.4 + 8 * Math.sqrt(u)) * r.k; c.strokeStyle = `rgba(240,251,255,${0.5 * (1 - u) ** 1.4})`; c.lineWidth = 0.75 * (1 - u * 0.6); c.beginPath(); c.ellipse(r.x, r.y, R, R * 0.38, 0, 0, TAU); c.stroke(); } });
    for (const p of this.drops) if (inView(p.x, p.y)) draw.push({ base: p.y + 9, f: () => { const e = sc.t - p.t, a = 1 - e / 0.7; c.fillStyle = `rgba(232,248,255,${0.95 * a})`; c.strokeStyle = `rgba(86,150,196,${0.55 * a})`; c.lineWidth = 0.18; c.beginPath(); c.arc(p.x + p.vx * e, p.y - p.vy * e + 26 * e * e, p.r, 0, TAU); c.fill(); c.stroke(); } });
    const g = this.g; if (!g || !this.w || this.mode === 'away') return; const x = iso.x(g.i, g.j), y = sc.gy(g.i, g.j); if (!inView(x, y)) return;
    draw.push({ base: g.swim ? this.base(g) : sc.actorBase(g.i, g.j, y), f: () => { c.save(); c.globalAlpha *= g.alpha ?? 1; this.body(g, x, y); c.restore(); } });
    if (g.pose === 'nap' && !g.tgt) draw.push({ base: 1e9, f: () => sc.drawZzz(x, y, g) });
  }
  base(g) { return this.K.iso.y(g.i, g.j) + 0.3 + (g.swim.ph === 'go' ? 0 : 6); }
  // 몸 (헤엄치는 중이면 물에 잠긴 만큼 비쳐 보이게)
  body(g, x, y) {
    const sc = this.sc, c = sc.ctx, D = this.K.PETS[ENVOY], W = g.swim;
    if (!W) { sc.drawPet(x, y, g); if (g.drip != null && sc.t - g.drip < 2.2) this.drip(g, x, y); return; }
    const k = W.ph === 'go' ? 1 : W.k, wet = W.ph === 'go' || k > 0.5, yw = this.K.iso.y(g.i, g.j) + SINK, bob = Math.sin(sc.t * 2.1) * 0.25;
    if (!wet) { // 물가 땅 위: 배를 깔고 미끄러져 들어가거나 기어 나옴
      const q = W.ph === 'in' ? clamp(k / 0.5) : 0; c.save(); c.translate(x, y + q * 1.5); c.rotate(g.dir * 0.2 * ease(q)); sc.drawPet(0, 0, { ...g, tgt: null, pose: 'sit', wagAt: null, frame: W.ph === 'in' ? (k < 0.04 ? 8 : 16) : k > 0.2 ? 16 : 8, lift: 0 }); c.restore(); return;
    }
    const edge = W.ph === 'go' ? 0 : clamp((1 - k) / 0.5), up = edge * (W.ph === 'in' ? 1.2 : 1.8), tilt = W.ph === 'go' ? [-0.03, 0, 0.035, 0.01][W.n || 0] : (W.ph === 'in' ? 0.2 : -0.16) * edge, f = W.ph === 'go' ? STROKE[W.n || 0][0] : W.ph === 'in' ? 23 : 20, oy = yw + LINE * D.s + bob - up, me = { ...g, tgt: null, pose: 'sit', wagAt: null, frame: f, lift: 0, sky: true };
    const put = () => { c.save(); c.translate(x, oy - 6); c.rotate(g.dir * tilt); c.translate(0, 6); sc.drawPet(0, 0, me); c.restore(); }, half = (top) => { c.beginPath(); if (top) c.rect(x - 16, yw - 24, 32, 24.2); else c.rect(x - 16, yw, 32, 9); c.clip(); };
    const near = clamp(1 - edge * 2.2); c.fillStyle = `rgba(18,58,84,${0.2 * near})`; c.beginPath(); c.ellipse(x - g.dir * 0.6, yw + 1.1, 6.6, 1.9, 0, 0, TAU); c.fill();
    c.save(); half(false); c.globalAlpha *= 0.36; put(); c.restore();
    c.save(); half(true); put(); c.restore();
    c.lineCap = 'round'; c.strokeStyle = `rgba(238,251,255,${0.72 * near})`; c.lineWidth = 0.5; c.beginPath(); c.ellipse(x - g.dir * 0.9, yw - 0.15, 5.5, 1.25, 0, 0.12 * Math.PI, 0.88 * Math.PI); c.stroke(); // 몸에 찰랑이는 물 테
  }
  drip(g, x, y) { // 물에서 막 나와 뚝뚝
    const c = this.sc.ctx, e = this.sc.t - g.drip; c.save(); for (let n = 0; n < 6; n++) { const u = (e * 1.5 + n * 0.37) % 1, a = (1 - e / 2.2) * Math.sin(u * Math.PI); c.fillStyle = `rgba(214,240,252,${0.9 * a})`; c.beginPath(); c.arc(x + Math.sin(n * 2.3) * 4.6, y - 3.6 + u * 3.6, 0.34, 0, TAU); c.fill(); } c.restore();
  }
  glow() {}
}

// 🎩 토끼 찾는 벽보: 나무패 글씨 (뒤집어 놓아도 바로 읽히게)
export function drawNotice(c, k, A, m) { // k: 그림 배율 · A: 그림 기준점 · m: 뒤집으면 -1
  c.save(); c.translate(m * (128.6 - A.ax) * k, (266 - A.ay) * k); c.transform(1, m * 0.187, m * -0.15, 1, 0, 0); c.scale(k, k); c.font = '400 42px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const s = t('토끼 구함'), w = Math.min(1, 150 / c.measureText(s).width); c.scale(w, w); c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = '#4a2410'; c.strokeText(s, 0, 3); c.fillStyle = '#fff1cf'; c.fillText(s, 0, 3); c.restore();
}
