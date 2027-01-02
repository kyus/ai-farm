// 🎣 힘겨루기 규칙 (화면 없이도 돌아감). hold 를 누르면 감고, 놓으면 줄을 풀어 줌.
// 지는 길은 둘: 줄이 끊어짐(tension 1) · 줄이 다 풀림(SPOOL). 이기는 길은 하나: 물고기가 발밑(LAND)까지 옴.
// 물고기는 큰 동작 전에 꼭 몸짓(tell)을 보임 — run 달아나기: 놓기 · jump 튀어오르기: 놓기(잡고 있으면 확 당겨짐) · dive 파고들기: 꾹 당기기
export const LAND = 1.6, SPOOL = 24;
export const KINDS = {
  crucian: { name: '붕어', art: 'crucian', ratio: 135 / 200, cm: [17, 33], len: 1.5, fat: 0.36, swim: 0.55, pull: 0.72, plan: ['run'], last: ['run'], gap: [2.0, 3.0], tell: 0.8, nibbles: [2, 3], bite: 0.95 },
  rainbow: { name: '무지개송어', art: 'rainbow', ratio: 88 / 200, cm: [30, 56], len: 2.1, fat: 0.2, swim: 1.15, pull: 0.95, plan: ['jump', 'run', 'jump'], last: ['jump', 'jump'], gap: [1.3, 2.2], tell: 0.62, nibbles: [0, 2], bite: 0.7 },
  catfish: { name: '메기', art: 'catfish', ratio: 81 / 200, cm: [45, 92], len: 3.0, fat: 0.24, swim: 0.38, pull: 1.12, plan: ['dive', 'run', 'dive'], last: ['dive', 'run'], gap: [1.5, 2.4], tell: 0.72, nibbles: [2, 5], bite: 0.95 },
};
const GO = { run: 1.7, jump: 0.95, dive: 1.5 };
export class Fight {
  constructor(kind, q, d, rnd = Math.random, extra = null) { // extra: 연습용으로 바꿀 값 (drill: 이만큼 몸짓을 겪기 전엔 안 끝남)
    Object.assign(this, { kind, q, d, rnd, k: { ...KINDS[kind], ...extra }, tension: 0.25, act: null, stun: 0, n: 0, queue: [], lastDone: false, over: null, time: 0, held: 0 });
    this.pull = this.k.pull * (0.85 + 0.35 * q);
    this.wait = 1.2;
  }
  gap() { const [a, b] = this.k.gap; return a + (b - a) * this.rnd(); }
  toward(to, rate, dt) { const diff = to - this.tension; this.tension += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt); }
  // 한 걸음. 일어난 일 이름을 돌려줌: 'tell' · 'go' · 'stun'(지침) · 'dug'(파고들게 놔둠) · 'snap' · 'empty' · 'land'
  step(dt, hold) {
    if (this.over) return null;
    this.time += dt; let ev = null; const p = this.pull, a = this.act;
    if (a?.phase === 'go') {
      a.held += hold ? dt : 0;
      if (a.kind === 'run') { if (hold) { this.tension += 1.1 * p * dt; this.d += 0.5 * dt; } else { this.toward(0.3, 0.9, dt); this.d += 2.5 * p * dt; } }
      if (a.kind === 'jump') { if (hold) this.tension += 4.4 * dt; else this.toward(0.12, 0.8, dt); }
      if (a.kind === 'dive') { if (hold) { if (a.from > 0.82) this.tension += 0.3 * p * dt; else this.toward(0.96, 0.24 * p, dt); this.d += 0.2 * dt; } else { this.toward(0.2, 0.9, dt); this.d += 8.5 * p * dt; } }
    } else if (this.stun > 0) { this.stun -= dt; if (hold) { this.d -= 3.3 * dt; this.toward(0.28, 0.5, dt); } else this.toward(0.05, 0.9, dt); }
    else if (hold) { this.d -= 1.5 * dt / Math.sqrt(p); this.toward(0.68 * Math.sqrt(p), 0.34, dt); }
    else { this.d += 0.3 * dt; this.toward(0.05, 0.9, dt); }
    if (a) {
      a.t += dt;
      if (a.phase === 'tell' && a.t >= this.k.tell) { Object.assign(a, { phase: 'go', t: 0, held: 0, from: this.tension }); ev = 'go'; }
      else if (a.phase === 'go' && a.t >= GO[a.kind]) {
        const good = a.kind === 'jump' ? a.held < 0.25 : a.kind === 'dive' ? a.held > GO.dive * 0.6 : a.held < GO.run * 0.5;
        this.act = null; this.wait = this.queue.length ? 0.9 : this.gap();
        if (good) { this.stun = a.kind === 'run' ? 0.9 : 1.6; this.wait += this.stun; ev = 'stun'; } else ev = a.kind === 'dive' ? 'dug' : null;
      }
    } else if ((this.wait -= dt) <= 0) {
      const kind = this.queue.shift() || this.k.plan[this.n++ % this.k.plan.length];
      this.act = { kind, phase: 'tell', t: 0, held: 0 }; ev = 'tell';
    }
    // 마지막 발버둥: 다 끌려왔을 때 한 번
    if (!this.lastDone && this.d < 4.2 && !this.act && this.n >= (this.k.drill || 0)) { this.lastDone = true; this.queue = [...this.k.last]; if (this.queue.length) { this.stun = 0; this.wait = 0.25; } else this.wait = 99; }
    if (this.k.drill) { this.tension = Math.min(this.tension, 0.93); this.d = Math.min(this.d, 15); } // 연습에선 놓치지 않음
    if (this.tension >= 1) ev = this.over = 'snap';
    else if (this.d >= SPOOL) ev = this.over = 'empty';
    else if (this.d <= LAND && !this.act && !this.queue.length && this.lastDone) ev = this.over = 'land';
    this.d = Math.max(this.d, this.lastDone && !this.act && !this.queue.length ? LAND - 0.1 : 2.2);
    return ev;
  }
  get need() { return this.act ? (this.act.kind === 'dive' ? 'hold' : 'free') : null; }
}
