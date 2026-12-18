// 🔔 효과음: 음원 파일 없이 Web Audio 로 합성. 작물마다 수확 소리가 다르고, 판매대(코인)·창고(상자)에 닿는 소리
// 한꺼번에 여러 칸을 거두면 뭉개지지 않게 간격을 두고, 짧은 시간에 너무 많으면 몇 개만 냄
const TADA_GAIN = 1.5; // 일 끝 알림이라 수확·코인 소리보다 또렷하게 (가장 큰 곳 0.4 쯤, 아래 tada)
export class Sfx {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.volume = 0.6;
    this.lastAt = 0;
    this.recent = [];
  }
  ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.volume;
      this.out.connect(this.ctx.destination);
      const n = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, n, n);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx.state === 'running';
  }
  setVolume(v) {
    this.volume = v;
    if (this.out) this.out.gain.value = v;
  }
  // 소리 낼 시각: 바로 전 소리와 최소 70ms 떨어지게, 0.6초 안에 5개 넘으면 생략
  slot(delay = 0) {
    if (!this.on || !this.ensure()) return null;
    const now = this.ctx.currentTime;
    this.recent = this.recent.filter((t) => t > now - 0.6);
    if (this.recent.length >= 5) return null;
    const t = Math.max(now + delay, this.lastAt + 0.07);
    this.lastAt = t;
    this.recent.push(t);
    return t;
  }

  // ---- 재료 ----
  tone(t, { type = 'sine', from, to = from, dur, gain = 0.3, attack = 0.004, filter }) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); // 시작 전 기본값(1)이 소리 첫 샘플에 새어 딱 튀지 않게
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o.connect(g);
    if (filter) { const f = c.createBiquadFilter(); Object.assign(f, { type: filter.type }); f.frequency.value = filter.freq; f.Q.value = filter.q || 0.7; node = g.connect(f); }
    node.connect(this.out);
    o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(t, { dur, gain = 0.2, type = 'bandpass', freq = 2000, q = 1, attack = 0.003, wobble = 0 }) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); // 시작 전 기본값(1)이 소리 첫 샘플에 새어 딱 튀지 않게
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (wobble) { // 출렁임: 소리 크기를 흔듦
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = wobble; lg.gain.value = gain * 0.6;
      l.connect(lg).connect(g.gain); l.start(t); l.stop(t + dur);
    }
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  // ---- 작물별 수확 소리 ----
  harvest(cropId) {
    const t = this.slot();
    if (t == null) return;
    const v = 0.92 + Math.random() * 0.16; // 같은 작물도 조금씩 다르게
    switch (cropId) {
      case 'carrot': // 뽁: 흙에서 쏙 뽑힘
        this.hiss(t, { dur: 0.06, gain: 0.12, freq: 900, q: 0.8 });
        this.tone(t + 0.02, { from: 950 * v, to: 320 * v, dur: 0.12, gain: 0.32 });
        break;
      case 'tomato': // 퐁: 말랑한 열매
        this.tone(t, { from: 520 * v, to: 240 * v, dur: 0.16, gain: 0.3 });
        this.hiss(t + 0.01, { dur: 0.09, gain: 0.08, freq: 700, q: 2 });
        break;
      case 'corn': // 딱딱: 껍질 꺾기
        for (const [dt, f] of [[0, 1500], [0.07, 1150]]) {
          this.hiss(t + dt, { dur: 0.035, gain: 0.25, type: 'highpass', freq: 2500 });
          this.tone(t + dt, { type: 'square', from: f * v, to: f * 0.7 * v, dur: 0.04, gain: 0.06, filter: { type: 'lowpass', freq: 3000 } });
        }
        break;
      case 'strawberry': // 띠링: 반짝
        this.tone(t, { type: 'triangle', from: 1319 * v, dur: 0.18, gain: 0.28 });
        this.tone(t + 0.07, { type: 'triangle', from: 1976 * v, dur: 0.3, gain: 0.26 });
        this.tone(t + 0.07, { from: 3951 * v, dur: 0.22, gain: 0.05 });
        break;
      case 'pumpkin': // 통: 속이 빈 큰 열매
        this.tone(t, { from: 190 * v, to: 95 * v, dur: 0.28, gain: 0.5 });
        this.hiss(t, { dur: 0.08, gain: 0.15, type: 'lowpass', freq: 500 });
        this.tone(t + 0.005, { type: 'triangle', from: 420 * v, to: 300 * v, dur: 0.07, gain: 0.12 });
        break;
      case 'watermelon': // 둥 + 출렁
        this.tone(t, { from: 130 * v, to: 62 * v, dur: 0.4, gain: 0.55 });
        this.tone(t, { type: 'triangle', from: 260 * v, to: 140 * v, dur: 0.18, gain: 0.12 });
        this.hiss(t + 0.06, { dur: 0.35, gain: 0.07, type: 'lowpass', freq: 700, wobble: 9 });
        break;
      case 'blueberry': // 톡톡톡: 작은 열매가 송이째 떨어짐
        for (const [dt, f] of [[0, 1175], [0.05, 1397], [0.1, 1568]]) this.tone(t + dt, { type: 'triangle', from: f * v, to: f * 0.8 * v, dur: 0.07, gain: 0.2 });
        this.hiss(t, { dur: 0.05, gain: 0.06, type: 'bandpass', freq: 3000 });
        break;
      default:
        this.tone(t, { from: 700 * v, to: 350 * v, dur: 0.12, gain: 0.25 });
    }
  }
  // 수확물이 판매대에 닿음: 찰랑 (코인 두 개)
  // k: 음 높이 배수 (🎁 선물 모두 받기는 하나 받을 때마다 조금씩 높여 찰랑찰랑 올라감)
  coin(delay, k = 1) {
    const t = this.slot(delay);
    if (t == null) return;
    this.tone(t, { from: 1568 * k, dur: 0.22, gain: 0.12 });
    this.tone(t, { from: 2637 * k, dur: 0.16, gain: 0.06 });
    this.tone(t + 0.06, { from: 2093 * k, dur: 0.28, gain: 0.11 });
    this.tone(t + 0.06, { from: 3136 * k, dur: 0.18, gain: 0.05 });
  }
  // Claude 가 일을 끝냄: 8비트 승리 소리 — 네모파로 도미솔도미솔 빠르게 올라가 높은 화음에서 띠링~ 떨림 + 아래 낮은 도
  tada() {
    const t = this.slot(0.03); // 바로 지금(currentTime)에 걸면 첫 음 머리가 잘릴 수 있어 살짝 뒤에
    if (t == null) return;
    const c = this.ctx, bus = c.createGain();
    bus.gain.value = TADA_GAIN;
    bus.connect(this.out);
    const note = (type, f, at, dur, peak, vib = 0) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      if (vib) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = vib; vg.gain.value = f * 0.01; v.connect(vg).connect(o.frequency); v.start(at); v.stop(at + dur + 0.05); }
      o.connect(g).connect(bus); o.start(at); o.stop(at + dur + 0.05);
    };
    const run = [523, 659, 784, 1047, 1319, 1568]; // 도미솔 도미솔
    run.forEach((f, k) => note('square', f, t + k * 0.055, 0.12, 0.09));
    const t2 = t + run.length * 0.055;
    for (const f of [1047, 1319, 1568, 2093]) note('square', f, t2, 0.9, 0.06, 7);
    note('triangle', 131, t2, 0.9, 0.25);
  }
  // 🌟 레벨업: 8비트 tada 와 다르게 맑은 종소리 — 도미솔도 아르페지오가 올라가 높은 화음으로 반짝 울리고 길게 잦아듦
  levelUp() {
    const t = this.slot(0.03);
    if (t == null) return;
    [523, 659, 784, 1047].forEach((f, k) => {
      this.tone(t + k * 0.09, { type: 'triangle', from: f, dur: 0.5, gain: 0.11 });
      this.tone(t + k * 0.09, { from: f * 2, dur: 0.3, gain: 0.035 });
    });
    const t2 = t + 0.4;
    for (const f of [1047, 1319, 1568]) this.tone(t2, { type: 'triangle', from: f, dur: 1.4, gain: 0.07, attack: 0.01 });
    this.tone(t2, { from: 2093, to: 2093 * 1.01, dur: 1.1, gain: 0.03 });
    [3136, 2637, 3520].forEach((f, k) => this.tone(t2 + 0.12 + k * 0.08, { from: f, dur: 0.18, gain: 0.025 })); // 반짝
  }
  // 계속 울리는 소리 (모터 웅웅·바닥 덜덜): 천천히 커졌다가 끝에서 잦아듦
  hum(t, { type = 'sawtooth', from, to = from, dur, gain = 0.06, freq = 500, attack = 0.15, release = 0.25 }) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.linearRampToValueAtTime(to, t + dur);
    f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + dur - release); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  rumble(t, { dur, gain = 0.06, freq = 320, wobble = 9, attack = 0.15, release = 0.25 }) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    s.buffer = this.noise; s.loop = true;
    f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + dur - release); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    l.frequency.value = wobble; lg.gain.value = gain * 0.5; l.connect(lg).connect(g.gain); // 덜덜 떨림
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); l.start(t); l.stop(t + dur);
  }
  // 🌠 지나가는 별을 잡음: 반짝반짝 높이 올라가는 종소리 + 쉬익 반짝임
  starCatch() {
    const t = this.slot(0.01);
    if (t == null) return;
    [1568, 2093, 2637, 3136, 4186].forEach((f, k) => { this.tone(t + k * 0.045, { type: 'triangle', from: f, dur: 0.5 - k * 0.05, gain: 0.09 }); this.tone(t + k * 0.045, { from: f * 2, dur: 0.22, gain: 0.025 }); });
    this.hiss(t, { dur: 0.35, gain: 0.06, type: 'highpass', freq: 6000 });
  }
  // 🎁 선물 상자 열기: 종이가 펑 터지는 소리 + 반짝이며 올라가는 네 음
  giftOpen() {
    const t = this.slot(0.01);
    if (t == null) return;
    this.hiss(t, { dur: 0.12, gain: 0.12, type: 'bandpass', freq: 1800 });
    this.tone(t, { type: 'sine', from: 220, to: 90, dur: 0.12, gain: 0.12 });
    [1047, 1319, 1568, 2093].forEach((f, k) => this.tone(t + 0.16 + k * 0.07, { type: 'triangle', from: f, dur: 0.35, gain: 0.09 }));
    this.hiss(t + 0.16, { dur: 0.4, gain: 0.04, type: 'highpass', freq: 6000 });
  }
  // 🫧 비눗방울 톡: 아주 짧게 높은 음이 뚝 떨어지는 소리 (누를 때마다 높이가 조금씩 다름)
  bubblePop() {
    const t = this.slot(0.01);
    if (t == null) return;
    const f = 1300 + Math.random() * 700;
    this.tone(t, { type: 'sine', from: f, to: f * 0.35, dur: 0.06, gain: 0.12 });
    this.hiss(t, { dur: 0.03, gain: 0.05, type: 'highpass', freq: 4000 });
  }
  // ⭐ 떨어진 별을 주움: 맑은 두 음 띵-똥
  starPick() {
    const t = this.slot(0.01);
    if (t == null) return;
    this.tone(t, { type: 'triangle', from: 1319, dur: 0.25, gain: 0.1 });
    this.tone(t + 0.08, { type: 'triangle', from: 1976, dur: 0.4, gain: 0.09 });
    this.tone(t + 0.08, { from: 3951, dur: 0.18, gain: 0.02 });
  }
  // 🔭 관측소 돔이 돌아가는 소리: 모터 웅~ + 톱니 째깍째깍 + 끝에 덜컹 (dur 초)
  domeTurn(t, dur, up) {
    this.hum(t, { from: up ? 88 : 116, to: up ? 116 : 88, dur, gain: 0.05, freq: 700 }); // 노트북 스피커에서도 들리게 너무 낮지 않게
    this.hum(t, { type: 'square', from: up ? 176 : 232, to: up ? 232 : 176, dur, gain: 0.012, freq: 900 });
    this.rumble(t, { dur, gain: 0.05, freq: 500, wobble: 11 });
    for (let k = 0.12; k < dur - 0.1; k += 0.14) { // 톱니
      this.tone(t + k, { type: 'triangle', from: 1700 + (k * 37 % 1) * 300, to: 1100, dur: 0.03, gain: 0.028 });
      this.hiss(t + k, { dur: 0.02, gain: 0.03, type: 'highpass', freq: 3500 });
    }
    // 덜컹: 날개가 끝에 닿아 멈춤
    this.tone(t + dur, { type: 'triangle', from: 150, to: 62, dur: 0.22, gain: 0.26 });
    this.tone(t + dur, { type: 'square', from: 420, to: 260, dur: 0.05, gain: 0.04, filter: { type: 'lowpass', freq: 1200 } });
    this.hiss(t + dur, { dur: 0.1, gain: 0.16, type: 'lowpass', freq: 900 });
  }
  // 🔭 망원경이 오르내리는 소리: 위잉 (오를 땐 높아지고 내릴 땐 낮아짐) + 끝에 딸깍
  scopeSlide(t, dur, up) {
    this.hum(t, { from: up ? 170 : 340, to: up ? 340 : 170, dur, gain: 0.14, freq: 1400, attack: 0.08, release: 0.12 });
    this.hum(t, { type: 'triangle', from: up ? 340 : 680, to: up ? 680 : 340, dur, gain: 0.07, freq: 2400, attack: 0.08, release: 0.12 });
    this.tone(t + dur, { type: 'triangle', from: 950, to: 700, dur: 0.05, gain: 0.1 });
    this.hiss(t + dur, { dur: 0.03, gain: 0.05, type: 'highpass', freq: 2500 });
  }
  // 밤이 되어 열림: 돔 날개가 열리고(1.6초) → 망원경이 솟음(0.7초). 아침에 닫힘: 망원경이 내려가고(0.5초) → 날개가 닫힘(1.6초)
  // (화면의 움직임과 같은 시간 — scene.js obsStep)
  observatory(open) {
    const t = this.slot(0.03);
    if (t == null) return;
    if (open) { this.domeTurn(t, 1.6, true); this.scopeSlide(t + 1.62, 0.7, true); }
    else { this.scopeSlide(t, 0.5, false); this.domeTurn(t + 0.52, 1.6, false); }
  }
  // 🔨 개척 공사 망치: 0 = 뚝 (낮게) · 1 = 딱 (높게) — 나무 말뚝을 치는 짧은 소리
  knock(n) {
    const t = this.slot(0);
    if (t == null) return;
    const f = n ? 880 : 600;
    this.tone(t, { type: 'triangle', from: f, to: f * 0.55, dur: 0.08, gain: 0.12 });
    this.hiss(t, { dur: 0.04, gain: 0.06, type: 'bandpass', freq: n ? 3200 : 2200, q: 2 });
  }
  // 창고 상자에 쏙: 톡
  crate(delay) {
    const t = this.slot(delay);
    if (t == null) return;
    this.tone(t, { type: 'triangle', from: 260, to: 180, dur: 0.09, gain: 0.25 });
    this.hiss(t, { dur: 0.05, gain: 0.12, type: 'lowpass', freq: 1200 });
  }
}
