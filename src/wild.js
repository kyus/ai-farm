// 🌌 밤하늘 망아지 길들이기: 아침마다 한 걸음. 당근을 놓은 밤에 망아지가 내려오고, 놀라지 않았으면 다음 자리(농가에 더 가까운 곳)로.
// 저장: state.wild { n: 눌러앉은 수, visit: 몇 번째 손님, step: 지금 자리 (없으면 null), carrot, scared, due: 다음 아침, next: 다음에 찾아올 때, wait: 마구간을 기다리는 중, news: 전할 말, idle: 당근 없이 지난 아침 수, told: 나루의 소문을 들었나 }
export const WILD = { stable: 'night-stable', first: 5, again: 3, gap: 14, more: 8 }; // 첫째는 닷새 밤, 그다음부터 사흘 밤 · 다음 손님까지 며칠 (오래 갈수록 조금씩만 뜸해짐)
const DAY = 86400_000;
export const freshWild = (now) => ({ n: 0, visit: 0, step: null, carrot: false, scared: false, due: nextMorning(now), next: 0, wait: false, news: null, idle: 0, told: false });
export const needOf = (w) => (w.n ? WILD.again : WILD.first);
export const gapDays = (n) => Math.round(WILD.gap + WILD.more * Math.log2(Math.max(1, n)));
export function nextMorning(t) { // 그다음 아침 6시
  const d = new Date(t); d.setHours(6, 0, 0, 0);
  if (d.getTime() <= t) d.setDate(d.getDate() + 1);
  return d.getTime();
}
// 아침이 밝음 → 'came' 새 발자국 · 'rumor' 첫 손님인데 당근이 없으면 이튿날 나루의 소문 · 'idle' 며칠째 당근이 없음 · 'ate' 당근을 먹고 더 가까이 · 'left' 놀라서 그냥 감 · 'home' 눌러앉음 · null 별일 없음
export function dawn(w, at, ready) {
  if (w.step == null) {
    if (!ready || w.wait || at < w.next) return null;
    Object.assign(w, { step: 0, carrot: false, scared: false, visit: w.visit + 1, news: 'came' });
    return 'came';
  }
  if (!w.carrot) { // 당근이 없으면 며칠이든 그 자리에서 기다림. 앞서 전할 말을 아직 못 들었으면 날을 세지 않음 (비운 동안 소문을 건너뛰지 않게)
    if (w.news) return null;
    w.idle = (w.idle || 0) + 1;
    if (!w.n && !w.step && !w.told) { w.told = true; w.news = 'rumor'; return 'rumor'; }
    if (w.idle % 7 === 3) { w.news = 'idle'; return 'idle'; } // 사흘째, 그 뒤로는 한 주에 한 번만
    return null;
  }
  w.idle = 0;
  if (w.scared) { w.scared = false; w.news = 'left'; return 'left'; } // 그날 밤만 날아감: 당근도 가까워진 만큼도 그대로
  const need = needOf(w);
  w.carrot = false; w.step++;
  if (w.step < need) { w.news = 'ate'; return 'ate'; }
  w.n++;
  Object.assign(w, { step: null, wait: true, news: 'home', next: at + gapDays(w.n) * DAY - DAY / 4 });
  return 'home';
}
// 화면에 보낼 것 (here: 지금 와 있음). 별일 없으면 null
// pass: 첫 발자국이 생기기 전날 밤 — 잠깐 내려왔다 그냥 감 · hint: 발자국이 눌러 보라고 반짝임
export function wildView(w, night, pass = false) {
  if (!w || (w.step == null && !w.wait && !w.news && !pass)) return null;
  const need = w.wait ? (w.n > 1 ? WILD.again : WILD.first) : needOf(w);
  return { visit: w.visit, n: w.n, step: w.step, need, last: w.step === need - 1, carrot: w.carrot, scared: w.scared, here: w.step != null && w.carrot && !w.scared && night, wait: w.wait, news: w.news, pass: !!pass, hint: !w.carrot && !!(w.told || w.n || w.step) };
}
