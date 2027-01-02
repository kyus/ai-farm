// 🎣 손으로 하는 낚시: 물고기 성격과 힘겨루기 규칙 (서버 src/game.js 와 화면 fish-board.js 가 같이 씀, 화면 없이도 돌아감)
import { FISH_BY_ID, LAKE_RARE } from './fish.js';
// 🪱 미끼: Claude 가 일한 every 초마다 하나, max 개까지. 한 판에 round 개씩 들고 감 · start 처음 낚시터를 놓았을 때 주는 것
export const BAIT = { every: 12 * 60, max: 20, round: 5, start: 5 };
// 지는 길은 둘: 줄이 끊어짐(tension 1) · 줄이 다 풀림(SPOOL). 이기는 길은 하나: 물고기가 발밑(LAND)까지 옴.
// 던지기: 누르고 있는 동안 떨어질 자리가 가까운 물에서 먼 물로 나아감 (끝까지 가면 되돌아와 다시 겨눌 수 있음). 가까울수록 천천히 나아가 눈에는 고르게 보임
export const CAST = { near: 3, far: 26, time: 1.6 };
export const castFar = (held) => { const u = held / CAST.time % 2, v = u > 1 ? 2 - u : u; return CAST.near * (CAST.far / CAST.near) ** v; };
// 힘겨루기는 늘 15m 안에서 시작 (시험해 둔 거리). 더 멀리서 걸린 물고기는 화면에서만 그만큼 멀리 보였다가 감을수록 제자리로
export const fightFrom = (D) => Math.max(6, D > 12 ? 12 + (D - 12) * 0.21 : D);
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
const FAT = { stout: 0.36, slim: 0.2, cat: 0.24, eel: 0.12, long: 0.2 }, PULL = { common: 0.72, uncommon: 0.92, rare: 1.08, legend: 1.2 };
// [성격, 가장 작은 cm, 가장 큰 cm, 몸매]. 여기 없는 것(장화·가재·보물 상자…)은 얼음 낚시터 일꾼만 낚음
const HAND = {
  smelt: ['calm', 9, 16, 'slim'], crucian: ['calm', 17, 33, 'stout'], trout: ['leap', 28, 60, 'slim'], masu: ['leap', 18, 36, 'slim'], rainbow: ['leap', 30, 56, 'slim'],
  catfish: ['dig', 45, 92, 'cat'], 'golden-carp': ['legend', 50, 95, 'stout'], mandarin: ['wild', 25, 55, 'stout'], eel: ['dig', 45, 95, 'eel'], chub: ['calm', 8, 17, 'slim'],
  ayu: ['leap', 15, 28, 'slim'], sturgeon: ['legend', 90, 180, 'slim'], snakehead: ['wild', 45, 90, 'slim'], aucha: ['dig', 12, 26, 'stout'], minnow: ['calm', 7, 14, 'slim'],
  goby: ['dig', 12, 24, 'slim'], bitterling: ['calm', 6, 12, 'stout'], loach: ['dig', 11, 21, 'eel'], lenok: ['leap', 40, 75, 'slim'], 'golden-mandarin': ['legend', 30, 62, 'stout'],
  carp: ['wild', 40, 88, 'stout'], salmon: ['leap', 50, 92, 'slim'], bluegill: ['calm', 12, 26, 'stout'], bass: ['leap', 25, 56, 'stout'], ricefish: ['calm', 3, 6, 'slim'],
  sculpin: ['dig', 8, 17, 'stout'], 'crystal-smelt': ['legend', 11, 19, 'slim'],
};
// art: 농장·바구니에 쓰는 작은 그림 (200px) · pic: 카드처럼 크게 보일 때 쓰는 큰 그림 (720px)
export const KINDS = Object.fromEntries(Object.entries(HAND).map(([id, [temper, lo, hi, body]]) => { const f = FISH_BY_ID[id]; return [id, { id, name: f.name, rarity: f.rarity, art: f.art, pic: `fish-big-${id}`, ratio: f.size[1] / f.size[0], w: f.w, when: f.when || null, cm: [lo, hi], body, fat: FAT[body], pull: PULL[f.rarity], ...TEMPER[temper] }]; }));
export const shadowLen = (cm) => Math.max(0.72, Math.min(4.5, 0.163 * cm ** 0.696)); // 그림자 길이: 클수록 길게 (실제 크기 차례를 지킴)
// 👑 물의 주인: 계절마다 한 마리. 직접 need 마리 낚을 때마다 반드시 나타나 잡힐 때까지 기다림 (운 없음). 잡으면 돌려보내고, 처음엔 목어 꾸미기 · 그다음부턴 미끼 gift 개
export const LORD = { need: 20, gift: 5 };
const lord = (season, name, cm, body, ratio, lip) => // lip: 그림에서 입 자리 [왼쪽부터, 위부터] (낚싯줄이 걸리는 데)
  [`lord-${season}`, { id: `lord-${season}`, season, name, lord: true, rarity: 'lord', art: `fish-lord-${season}`, pic: `fish-lord-${season}`, ratio, lip, cm, body, fat: FAT[body], pull: 1, when: null, w: 0, plan: ['run', 'jump', 'dive'], last: [], gap: [1.6, 2.4], tell: 0.6, nibbles: [3, 5], bite: 1, swim: 0.75, slack: 0.45 }];
export const LORDS = Object.fromEntries([lord('spring', '용문 잉어', [140, 210], 'stout', 655 / 1079, [0.03, 0.59]), lord('summer', '천둥 메기', [180, 260], 'cat', 428 / 1063, [0.07, 0.61]), lord('autumn', '노을 연어', [150, 220], 'slim', 429 / 1057, [0.04, 0.53]), lord('winter', '서리 철갑상어', [220, 320], 'long', 345 / 1060, [0.15, 0.64])]);
export const LORD_LEN = 6.6, lordOf = (season) => LORDS[`lord-${season}`], kindOf = (id) => (Object.hasOwn(KINDS, id) ? KINDS[id] : Object.hasOwn(LORDS, id) ? LORDS[id] : null);
export const woodFishId = (season) => `wood-fish-${season}`; // 🐟 목어 꾸미기
// 🖌️ 어탁: 직접 낚은 물고기를 먹으로 찍은 꾸미기 (종류마다 하나, 더 큰 것을 낚으면 새로 뜸) · printWide 맵에서 액자 폭 · isTrophy 월척: 그 종류치고 유난히 큰 것
export const printId = (kind) => `fish-print-${kind}`, printOf = (id) => (id?.startsWith('fish-print-') ? id.slice(11) : null);
export const printWide = (cm, kind) => LORDS[kind] ? 46 : Math.round((25 + 14 * (shadowLen(cm) - 0.72) / 3.78) * 10) / 10;
export const isTrophy = (kind, cm) => { const k = kindOf(kind); return !!k?.lord || !!k && cm >= k.cm[0] + (k.cm[1] - k.cm[0]) * 0.85; };
// 지금 물에 나오는 물고기 하나. r: 0 이상 1 미만 · now: fish.js fishWhen + lake(🏞️ 호숫가는 귀함·전설 두 배)
export function pickKind(r, now = {}) {
  const pool = Object.values(KINDS).filter((k) => !k.when || now[k.when]), w = (k) => k.w * (now.lake && (k.rarity === 'rare' || k.rarity === 'legend') ? LAKE_RARE : 1); let x = r * pool.reduce((s, k) => s + w(k), 0);
  for (const k of pool) if ((x -= w(k)) < 0) return k.id;
  return pool[0].id;
}
const GO = { run: 1.7, jump: 0.95, dive: 1.5 };
export class Fight {
  constructor(kind, q, d, rnd = Math.random, extra = null) { // extra: 연습용으로 바꿀 값 (drill: 이만큼 몸짓을 겪기 전엔 안 끝남)
    Object.assign(this, { kind, q, d, rnd, k: { ...kindOf(kind), ...extra }, tension: 0.25, act: null, stun: 0, n: 0, queue: [], lastDone: false, over: null, time: 0, held: 0 });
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
      if (a.kind === 'run') { if (hold) { this.tension += 1.1 * p * dt; this.d += 0.5 * dt; } else { this.toward(0.3, 0.9, dt); this.d += 2.5 * p * (this.k.slack || 1) * dt; } }
      if (a.kind === 'jump') { if (hold) this.tension += 4.4 * dt; else this.toward(0.12, 0.8, dt); }
      if (a.kind === 'dive') { if (hold) { if (a.from > 0.82) this.tension += 0.3 * p * dt; else this.toward(0.96, 0.24 * p, dt); this.d += 0.2 * dt; } else { this.toward(0.2, 0.9, dt); this.d += 8.5 * p * dt; } }
    } else if (this.stun > 0) { this.stun -= dt; if (hold) { this.d -= 3.3 * dt; this.toward(0.28, 0.5, dt); } else this.toward(0.05, 0.9, dt); }
    else if (hold) { this.d -= 1.5 * dt / Math.sqrt(p); this.toward(0.68 * Math.sqrt(p), 0.34, dt); }
    else { this.d += 0.3 * dt; this.toward(0.05, 0.9, dt); }
    if (a) {
      a.t += dt;
      if (a.phase === 'tell' && a.t >= (a.tell || this.k.tell)) { Object.assign(a, { phase: 'go', t: 0, held: 0, from: this.tension }); ev = 'go'; }
      else if (a.phase === 'go' && a.t >= GO[a.kind]) {
        const good = a.kind === 'jump' ? a.held < 0.25 : a.kind === 'dive' ? a.held > GO.dive * 0.6 : a.held < GO.run * 0.5;
        this.act = null; ev = this.done(a.kind, good);
      }
    } else if ((this.wait -= dt) <= 0) ev = this.begin();
    ev = this.near(ev);
    this.d = Math.max(this.d, this.floor);
    return ev;
  }
  done(kind, good) { // 동작 하나가 끝남
    this.wait = this.queue.length ? 0.9 : this.gap(); if (!good) return kind === 'dive' ? 'dug' : null;
    this.stun = kind === 'run' ? 0.9 : 1.6; this.wait += this.stun; return 'stun';
  }
  begin() { const kind = this.queue.shift() || this.k.plan[this.n++ % this.k.plan.length]; this.act = { kind, phase: 'tell', t: 0, held: 0 }; return 'tell'; }
  get floor() { return this.lastDone && !this.act && !this.queue.length ? LAND - 0.1 : 2.2; }
  near(ev) {
    // 마지막 발버둥: 다 끌려왔을 때 한 번
    if (!this.lastDone && this.d < 4.2 && !this.act && this.n >= (this.k.drill || 0)) { this.lastDone = true; this.queue = [...this.k.last]; if (this.queue.length) { this.stun = 0; this.wait = 0.25; } else this.wait = 99; }
    if (this.k.drill) { this.tension = Math.min(this.tension, 0.93); this.d = Math.min(this.d, 15); } // 연습에선 놓치지 않음
    if (this.tension >= 1) ev = this.over = 'snap';
    else if (this.d >= SPOOL) ev = this.over = 'empty';
    else if (this.d <= LAND && !this.act && !this.queue.length && this.lastDone) ev = this.over = 'land';
    return ev;
  }
  get need() { return this.act ? (this.act.kind === 'dive' ? 'hold' : 'free') : null; }
}
// 👑 물의 주인과의 힘겨루기: 세 마당. 몸짓 n 개를 차례대로 미리 보여 주고(show) 그대로 이어서 함 — 움직일 때는 안내가 없어 외워야 하고, 마당이 갈수록 길고(n) 빨라짐(tell·rest).
// 차례를 하나도 안 틀려야 지쳐서 끌려오고, 하나라도 틀리면 그 자리에서 DRAG 만큼 더 달아나고 새 차례를 보여 줌. 마당 끝(floor)까지 오면 솟구쳐(rage) 다시 달아남. 보여 준 차례가 늘 그대로라 운은 없음
const STAGE = [{ n: 2, to: 12, need: 2, tell: 0.46, rest: 0.45 }, { n: 3, to: 7, need: 2, tell: 0.38, rest: 0.36 }, { n: 4, to: LAND, need: 2, tell: 0.3, rest: 0.28 }], KINDS3 = ['run', 'jump', 'dive'];
export const RAGE = 3, SHOW = 0.6, DRAG = 2.5;
export class LordFight extends Fight {
  constructor(kind, q, rnd = Math.random) { super(kind, q, 17, rnd); Object.assign(this, { stage: 0, read: 0, row: null, at: 0, marks: [], rage: 0 }); this.wait = 2; }
  get floor() { return this.row || this.act || this.read < STAGE[this.stage].need ? STAGE[this.stage].to + 0.5 : STAGE[this.stage].to - 0.1; }
  step(dt, hold) {
    if (this.over) return null;
    if (this.rage > 0) { this.time += dt; this.rage -= dt; this.toward(0.25, 0.8, dt); this.d += 4.5 * dt / RAGE; return this.rage <= 0 ? 'calm' : null; } // 솟구치는 동안엔 손을 놓고 구경
    return super.step(dt, hold);
  }
  begin() {
    if (this.row && this.at < this.row.length) { this.act = { kind: this.row[this.at], phase: 'tell', t: 0, held: 0, tell: STAGE[this.stage].tell }; return 'tell'; }
    const n = STAGE[this.stage].n; let row = []; while (row.length < n || n > 2 && !row.includes('dive')) { if (row.length >= n) row = []; // 셋부터는 꾹 당기기가 하나는 섞임 (모두 손 떼기면 외울 것이 없음)
      const left = KINDS3.filter((k) => k !== row.at(-1) && k !== (row.length ? null : this.was)); row.push(left[Math.floor(this.rnd() * left.length)]); }
    Object.assign(this, { row, at: 0, marks: [], was: row.at(-1), wait: n * SHOW + 0.35, n: this.n + 1 }); return 'show';
  }
  done(kind, good) {
    this.marks.push(good); this.at++; if (!good) { this.row = null; this.wait = this.gap(); this.d += DRAG; return 'again'; }
    if (this.at < this.row.length) { this.wait = STAGE[this.stage].rest; return 'good'; }
    this.row = null; this.wait = this.gap(); this.read++; this.stun = 1.7 + 0.45 * this.stage; this.wait += this.stun; return 'stun';
  }
  near(ev) {
    if (this.row && this.act?.kind !== 'dive') this.d = Math.min(this.d, SPOOL - DRAG - 0.5); // 쪽지대로 하는 동안엔 줄이 다 풀리지 않음 (하나 틀려도 바로 끝나지 않게 그만큼 남김). 파고들 때 놓으면 그대로 다 풀림
    if (this.tension >= 1) return this.over = 'snap'; if (this.d >= SPOOL) return this.over = 'empty';
    if (this.row || this.act || this.read < STAGE[this.stage].need || this.d > STAGE[this.stage].to) return ev;
    if (this.stage === STAGE.length - 1) return this.over = 'land';
    Object.assign(this, { stage: this.stage + 1, read: 0, stun: 0, wait: 1.2, rage: RAGE }); return 'rage';
  }
}
