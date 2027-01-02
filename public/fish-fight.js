// 🎣 손으로 하는 낚시: 물고기 성격과 힘겨루기 규칙 (서버 src/game.js 와 화면 fish-board.js 가 같이 씀, 화면 없이도 돌아감)
import { FISH_BY_ID, LAKE_RARE } from './fish.js';
// 🪱 미끼: Claude 가 일한 every 초마다 하나, max 개까지. 한 판에 round 개씩 들고 감 · start 처음 낚시터를 놓았을 때 주는 것
export const BAIT = { every: 12 * 60, max: 20, round: 5, start: 5 };
// 지는 길은 둘: 줄이 끊어짐(tension 1) · 줄이 다 풀림(SPOOL). 이기는 길은 하나: 물고기가 발밑(LAND)까지 옴.
export const LAND = 1.6, SPOOL = 24;
// 성격: 물고기는 큰 동작 전에 꼭 몸짓(tell 초)을 보임 — run 달아나기: 놓기 · jump 튀어오르기: 놓기(잡고 있으면 확 당겨짐) · dive 파고들기: 꾹 당기기
// plan 되풀이하는 순서 · last 발밑까지 왔을 때의 마지막 발버둥 · gap 동작 사이 초 · nibbles 톡톡 횟수 · bite 찌가 들어가 있는 초 · swim 헤엄 빠르기
const TEMPER = {
  calm: { plan: ['run'], last: ['run'], gap: [2, 3], tell: 0.8, nibbles: [2, 3], bite: 0.95, swim: 0.55 },
  leap: { plan: ['jump', 'run', 'jump'], last: ['jump', 'jump'], gap: [1.3, 2.2], tell: 0.62, nibbles: [0, 2], bite: 0.7, swim: 1.15 },
  dig: { plan: ['dive', 'run', 'dive'], last: ['dive', 'run'], gap: [1.5, 2.4], tell: 0.72, nibbles: [2, 5], bite: 0.95, swim: 0.38 },
  wild: { plan: ['run', 'jump', 'dive'], last: ['jump', 'dive'], gap: [1.3, 2.1], tell: 0.64, nibbles: [1, 4], bite: 0.75, swim: 0.8 },
  legend: { plan: ['jump', 'dive', 'run', 'dive', 'jump'], last: ['jump', 'dive', 'jump'], gap: [1.1, 1.8], tell: 0.6, nibbles: [1, 4], bite: 0.7, swim: 0.7 },
};
const FAT = { stout: 0.36, slim: 0.2, cat: 0.24, eel: 0.12 }, PULL = { common: 0.72, uncommon: 0.92, rare: 1.08, legend: 1.2 };
// [성격, 가장 작은 cm, 가장 큰 cm, 몸매]. 여기 없는 것(장화·가재·보물 상자…)은 얼음 낚시터 일꾼만 낚음
const HAND = {
  smelt: ['calm', 9, 16, 'slim'], crucian: ['calm', 17, 33, 'stout'], trout: ['leap', 28, 60, 'slim'], masu: ['leap', 18, 36, 'slim'], rainbow: ['leap', 30, 56, 'slim'],
  catfish: ['dig', 45, 92, 'cat'], 'golden-carp': ['legend', 50, 95, 'stout'], mandarin: ['wild', 25, 55, 'stout'], eel: ['dig', 45, 95, 'eel'], chub: ['calm', 8, 17, 'slim'],
  ayu: ['leap', 15, 28, 'slim'], sturgeon: ['legend', 90, 180, 'slim'], snakehead: ['wild', 45, 90, 'slim'], aucha: ['dig', 12, 26, 'stout'], minnow: ['calm', 7, 14, 'slim'],
  goby: ['dig', 12, 24, 'slim'], bitterling: ['calm', 6, 12, 'stout'], loach: ['dig', 11, 21, 'eel'], lenok: ['leap', 40, 75, 'slim'], 'golden-mandarin': ['legend', 30, 62, 'stout'],
  carp: ['wild', 40, 88, 'stout'], salmon: ['leap', 50, 92, 'slim'], bluegill: ['calm', 12, 26, 'stout'], bass: ['leap', 25, 56, 'stout'], ricefish: ['calm', 3, 6, 'slim'],
  sculpin: ['dig', 8, 17, 'stout'], 'crystal-smelt': ['legend', 11, 19, 'slim'],
};
export const KINDS = Object.fromEntries(Object.entries(HAND).map(([id, [temper, lo, hi, body]]) => { const f = FISH_BY_ID[id]; return [id, { id, name: f.name, rarity: f.rarity, art: f.art, ratio: f.size[1] / f.size[0], w: f.w, when: f.when || null, cm: [lo, hi], body, fat: FAT[body], pull: PULL[f.rarity], ...TEMPER[temper] }]; }));
export const shadowLen = (cm) => Math.max(0.72, Math.min(4.5, 0.163 * cm ** 0.696)); // 그림자 길이: 클수록 길게 (실제 크기 차례를 지킴)
// 🖌️ 어탁: 직접 낚은 물고기를 먹으로 찍은 꾸미기 (종류마다 하나, 더 큰 것을 낚으면 새로 뜸) · printWide 맵에서 액자 폭 · isTrophy 월척: 그 종류치고 유난히 큰 것
export const printId = (kind) => `fish-print-${kind}`, printOf = (id) => (id?.startsWith('fish-print-') ? id.slice(11) : null);
export const printWide = (cm) => Math.round((25 + 14 * (shadowLen(cm) - 0.72) / 3.78) * 10) / 10;
export const isTrophy = (kind, cm) => { const k = KINDS[kind]; return !!k && cm >= k.cm[0] + (k.cm[1] - k.cm[0]) * 0.85; };
// 지금 물에 나오는 물고기 하나. r: 0 이상 1 미만 · now: fish.js fishWhen + lake(🏞️ 호숫가는 귀함·전설 두 배)
export function pickKind(r, now = {}) {
  const pool = Object.values(KINDS).filter((k) => !k.when || now[k.when]), w = (k) => k.w * (now.lake && (k.rarity === 'rare' || k.rarity === 'legend') ? LAKE_RARE : 1); let x = r * pool.reduce((s, k) => s + w(k), 0);
  for (const k of pool) if ((x -= w(k)) < 0) return k.id;
  return pool[0].id;
}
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
