// 🔔 효과음: 대부분 Web Audio 로 합성하고, 몇 가지는 녹음한 소리(BITS)를 씀. 작물마다 수확 소리가 다르고, 판매대(코인)·창고(상자)에 닿는 소리
// 한꺼번에 여러 칸을 거두면 뭉개지지 않게 간격을 두고, 짧은 시간에 너무 많으면 몇 개만 냄
const TADA_GAIN = 1.5; // 일 끝 알림이라 수확·코인 소리보다 또렷하게 (가장 큰 곳 0.4 쯤, 아래 tada)
// 🎧 녹음한 소리(bits.wav) 자리 [시작, 길이, 크기]: 여럿이면 번갈아 냄. 크기는 합성음과 비슷하게 들리도록 맞춘 값
export const BITS = {
  carrot: [[0, 0.1064, 0.48], [0.1364, 0.108, 0.47], [0.2744, 0.1355, 0.445]],
  corn: [[0.4399, 0.2035, 0.202]],
  crate: [[0.6734, 0.2915, 0.222]],
  knock: [[0.4399, 0.2035, 0.097]],
  gift: [[0.9949, 0.8552, 0.153]],
  seal: [[1.88, 0.1812, 0.49]],
  sign: [[2.0912, 0.1373, 0.207], [2.2585, 0.1192, 0.329], [2.4078, 0.1119, 0.293]],
  unlock: [[2.5497, 0.1404, 0.292]],
  chest: [[2.7201, 0.783, 0.117]],
  snap: [[3.5331, 0.1728, 0.671]],
  clang: [[3.7359, 0.52, 0.27], [4.2859, 0.4919, 0.454]],
  ice: [[4.8078, 0.4636, 0.584], [5.3014, 0.29, 0.5]],
  split: [[0.4399, 0.2035, 0.305], [5.6214, 0.3268, 0.244]],
  hit: [[5.9782, 0.1988, 0.555], [6.207, 0.1643, 0.513], [6.4013, 0.3239, 0.508], [6.7552, 0.0846, 0.803]],
  smack: [[6.8698, 0.6421, 0.94], [7.5419, 0.4318, 0.941]],
  thud: [[8.0037, 0.3142, 0.67], [8.3479, 0.2434, 0.928], [8.6213, 0.1009, 0.872]],
  whoosh: [[8.7522, 0.3526, 0.158], [9.1348, 0.3756, 0.205], [9.5404, 0.29, 0.243], [9.8604, 0.2537, 0.213]],
  foxfire: [[10.1441, 0.7139, 0.166]],
  gale: [[10.888, 0.7975, 0.183], [11.7155, 0.499, 0.13]],
  quake: [[12.2445, 0.4802, 0.952], [12.7547, 0.6052, 0.947]],
  stamp: [[13.3899, 0.2626, 0.474]],
  ko: [[13.6825, 0.6079, 0.286], [14.3204, 0.4412, 0.377]],
  koboss: [[14.7916, 0.8261, 0.945]],
  crit: [[15.6477, 0.4512, 0.609], [16.1289, 0.3251, 0.535]],
  starpick: [[16.484, 0.3296, 0.046]],
  tap: [[16.8436, 0.3547, 0.259]],
  encounter: [[16.484, 0.3296, 0.191]],
  puff: [[17.2283, 0.3478, 0.444]],
  heal: [[17.6061, 0.4927, 0.242]],
  boo: [[18.1288, 0.3599, 0.136]],
  plunge: [[18.5487, 1.0498, 0.5]],
  hothot: [[19.6287, 0.5998, 0.37]],
  disarm: [[20.2287, 0.21, 0.998]],
  neigh: [[20.4987, 2.1949, 0.4], [22.7237, 1.7549, 0.4], [24.5086, 1.6549, 0.4]],
};
let bits = null, bitsAsked = false; // 농장과 원정이 같이 씀
function loadBits(ctx) {
  if (bitsAsked) return; bitsAsked = true;
  fetch('/assets/sounds/bits.wav').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { bits = b; }).catch(() => {}); // 못 불러오면 합성음으로
}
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
      loadBits(this.ctx);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx.state === 'running';
  }
  setVolume(v) {
    this.volume = v;
    if (this.out) this.out.gain.value = v;
  }
  // 소리 낼 시각: 바로 전 소리와 최소 70ms 떨어지게, 0.6초 안에 5개 넘으면 생략
  // quiet: 원정 떠난 동안 농장 소리는 쉼 (일 끝 알림 tada 만 남김)
  slot(delay = 0, always = false) {
    if (!this.on || (this.quiet && !always) || !this.ensure()) return null;
    const now = this.ctx.currentTime;
    this.recent = this.recent.filter((t) => t > now - 0.6);
    if (this.recent.length >= 5) return null;
    const t = Math.max(now + delay, this.lastAt + 0.07);
    this.lastAt = t;
    this.recent.push(t);
    return t;
  }

  // ---- 재료 ----
  // 녹음한 소리 한 번. 아직 못 불러왔으면 false → 부른 쪽이 합성음을 냄
  bit(t, name, { gain = 1, rate = 1 } = {}) {
    if (!bits) return false;
    const list = BITS[name], was = (this.lastBit ||= {})[name]; let k = Math.floor(Math.random() * list.length); if (k === was && list.length > 1) k = (k + 1) % list.length; this.lastBit[name] = k;
    const [at, len, loud] = list[k], s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = bits; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); g.gain.value = loud * gain;
    s.connect(g).connect(this.out); s.start(t, at, len);
    return true;
  }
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
        if (this.bit(t, 'carrot')) break;
        this.hiss(t, { dur: 0.06, gain: 0.12, freq: 900, q: 0.8 });
        this.tone(t + 0.02, { from: 950 * v, to: 320 * v, dur: 0.12, gain: 0.32 });
        break;
      case 'tomato': // 퐁: 말랑한 열매
        this.tone(t, { from: 520 * v, to: 240 * v, dur: 0.16, gain: 0.3 });
        this.hiss(t + 0.01, { dur: 0.09, gain: 0.08, freq: 700, q: 2 });
        break;
      case 'corn': // 딱딱: 껍질 꺾기
        if (this.bit(t, 'corn')) break;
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
    const t = this.slot(0.03, true); // 바로 지금(currentTime)에 걸면 첫 음 머리가 잘릴 수 있어 살짝 뒤에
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
    if (!this.bit(t, 'gift')) {
      this.hiss(t, { dur: 0.12, gain: 0.12, type: 'bandpass', freq: 1800 });
      this.tone(t, { type: 'sine', from: 220, to: 90, dur: 0.12, gain: 0.12 });
      this.hiss(t + 0.16, { dur: 0.4, gain: 0.04, type: 'highpass', freq: 6000 });
    }
    [1047, 1319, 1568, 2093].forEach((f, k) => this.tone(t + 0.16 + k * 0.07, { type: 'triangle', from: f, dur: 0.35, gain: 0.09 }));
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
    this.bit(t, 'starpick');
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
  // 🐉♨️ 아기 용이 온천에 풍덩(plunge) · 튀어나오며 휘익 뽁(hothot). k: 멀리서 볼수록 작게
  dip(name, k = 1) { const t = this.slot(); if (t != null) this.bit(t, name, { gain: k }); }
  knock(n) {
    const t = this.slot(0);
    if (t == null || this.bit(t, 'knock', { rate: n ? 1 : 0.84 })) return;
    const f = n ? 880 : 600;
    this.tone(t, { type: 'triangle', from: f, to: f * 0.55, dur: 0.08, gain: 0.12 });
    this.hiss(t, { dur: 0.04, gain: 0.06, type: 'bandpass', freq: n ? 3200 : 2200, q: 2 });
  }
  // 📮 심부름 의뢰서에 도장이 쿵 닿음 (delay 초 뒤). 직접 누른 일이라 수확 소리가 몰려도 거르지 않음
  seal(delay) { if (this.on && this.ensure()) this.bit(this.ctx.currentTime + delay, 'seal'); }
  // 창고 상자에 쏙: 톡
  crate(delay) {
    const t = this.slot(delay);
    if (t == null || this.bit(t, 'crate')) return;
    this.tone(t, { type: 'triangle', from: 260, to: 180, dur: 0.09, gain: 0.25 });
    this.hiss(t, { dur: 0.05, gain: 0.12, type: 'lowpass', freq: 1200 });
  }
}

// 🗺️ 원정 소리: 싸움은 소리가 촘촘해서 농장보다 덜 거름. 농장 것과 따로 켜고 끔 (켜짐 여부는 농장 효과음을 따름)
// 타격 음원(hits.wav) 자리 [시작, 길이](초): 앞 여섯은 보통 타격, 마지막은 길게 남는 큰 한 방
const HITS = [[0, 0.225], [0.245, 0.175], [0.44, 0.175], [0.635, 0.18], [0.835, 0.175], [1.03, 0.13], [1.18, 1.05]];
export class TripSfx extends Sfx {
  ensure() {
    const ok = super.ensure();
    if (!this.hitsAsked) { this.hitsAsked = true; fetch('/assets/music/hits.wav').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => this.ctx.decodeAudioData(b)).then((b) => { this.hits = b; }).catch(() => {}); } // 못 불러오면 합성음만
    return ok;
  }
  strike(t, { gain = 0.4, rate = 1, big = false } = {}) { // 합성 타격음 위에 얹는 음원 한 방 (같은 소리가 잇달아 나지 않게)
    if (!this.hits) return;
    let k = HITS.length - 1; if (!big) { do k = Math.floor(Math.random() * (HITS.length - 1)); while (k === this.lastHit); this.lastHit = k; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.hits; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = gain;
    s.connect(g).connect(this.out); s.start(t, HITS[k][0], HITS[k][1]);
  }
  slot(delay = 0) {
    if (!this.on || !this.ensure()) return null;
    const now = this.ctx.currentTime;
    this.recent = this.recent.filter((t) => t > now - 0.4);
    if (this.recent.length >= 12) return null;
    const t = now + 0.005 + delay;
    this.recent.push(t);
    return t;
  }
  play(delay, f) { const t = this.slot(delay); if (t != null) f(t); }
  sweep(t, { dur, gain, from, to, q = 1.2 }) { // 휙: 지나가는 바람 소리
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * 2.6, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
  }
  horn(t, f, dur, gain = 0.1) { for (const d of [1, 1.005]) this.tone(t, { type: 'sawtooth', from: f * d, dur, gain, attack: 0.05, filter: { type: 'lowpass', freq: 1300 } }); this.tone(t, { type: 'triangle', from: f / 2, dur, gain: gain * 0.9, attack: 0.05 }); }

  // ---- 길 ----
  depart() { this.play(0, (t) => { [[0, 294, 0.28], [0.24, 392, 0.28], [0.48, 587, 1.1]].forEach(([d, f, l]) => this.horn(t + d, f, l)); this.horn(t + 0.48, 440, 1.1, 0.06); this.sweep(t + 0.35, { dur: 0.8, gain: 0.16, from: 300, to: 1800 }); }); } // 뿔피리
  comeHome() { this.play(0, (t) => { this.sweep(t, { dur: 0.7, gain: 0.14, from: 1600, to: 300 }); [784, 659, 523].forEach((f, k) => this.tone(t + 0.1 + k * 0.13, { type: 'triangle', from: f, dur: 0.4, gain: 0.1 })); }); }
  crackle() { this.play(0, (t) => { for (let i = 0; i < 3; i++) this.hiss(t + Math.random() * 0.12, { dur: 0.02, gain: 0.05 + Math.random() * 0.05, type: 'highpass', freq: 2200 }); }); } // 모닥불 타닥
  step() { this.play(0, (t) => { this.hiss(t, { dur: 0.05, gain: 0.07, type: 'lowpass', freq: 700 + Math.random() * 500 }); this.tone(t, { from: 130 + Math.random() * 30, to: 70, dur: 0.05, gain: 0.07 }); }); }
  dig() { this.play(0, (t) => { this.tone(t, { type: 'triangle', from: 150, to: 58, dur: 0.1, gain: 0.24 }); this.hiss(t, { dur: 0.08, gain: 0.24, type: 'bandpass', freq: 950 }); this.hiss(t + 0.09, { dur: 0.24, gain: 0.12, type: 'lowpass', freq: 1500 }); }); } // 삽이 흙에 꽂히고 흙이 흩어짐
  tap() { this.play(0, (t) => { if (this.bit(t, 'tap')) return; this.tone(t, { type: 'triangle', from: 620, to: 330, dur: 0.07, gain: 0.2 }); this.hiss(t, { dur: 0.03, gain: 0.08, freq: 2400, q: 2 }); }); }
  signUp(k = 0) { this.play(0, (t) => { if (this.bit(t, 'sign', { rate: 1 + (k - 1) * 0.05 })) return; this.tone(t, { type: 'triangle', from: 300 + k * 70, to: 190 + k * 50, dur: 0.09, gain: 0.16 }); this.hiss(t, { dur: 0.04, gain: 0.06, type: 'lowpass', freq: 1400 }); }); }
  moss() { this.play(0, (t) => { for (let k = 0; k < 11; k++) this.hiss(t + k * 0.14, { dur: 0.2, gain: 0.05 + k * 0.004, freq: 700 + Math.random() * 1100, q: 0.8, attack: 0.05 }); [147, 196, 247, 294].forEach((f, k) => this.tone(t + 0.15 + k * 0.32, { type: 'triangle', from: f, to: f * 1.03, dur: 0.7, gain: 0.08, attack: 0.08 })); [880, 1047, 1319].forEach((f, k) => this.tone(t + 1.38 + k * 0.09, { from: f * 0.7, to: f, dur: 0.14, gain: 0.09 })); }); } // 🌿 이끼가 스르륵 번지고 버섯이 뽁
  paper(open = true) { this.play(0, (t) => { this.sweep(t, { dur: 0.32, gain: 0.13, from: open ? 1500 : 4200, to: open ? 4200 : 1500, q: 0.7 }); this.hiss(t + 0.26, { dur: 0.05, gain: 0.08, type: 'highpass', freq: 3000 }); }); }
  encounter() { this.play(0, (t) => { if (this.bit(t, 'encounter')) return; for (const [d, f] of [[0, 311], [0.1, 370], [0.2, 440]]) for (const k of [1, 1.414]) this.tone(t + d, { type: 'square', from: f * k, dur: d === 0.2 ? 0.4 : 0.1, gain: 0.06, filter: { type: 'lowpass', freq: 2200 } }); this.tone(t + 0.2, { from: 120, to: 45, dur: 0.35, gain: 0.35 }); }); } // 적과 마주침
  chest() { this.play(0, (t) => { if (!this.bit(t, 'chest')) { this.hum(t, { from: 130, to: 230, dur: 0.32, gain: 0.07, freq: 900, attack: 0.04, release: 0.06 }); this.tone(t + 0.3, { type: 'triangle', from: 260, to: 150, dur: 0.1, gain: 0.2 }); this.hiss(t + 0.4, { dur: 0.5, gain: 0.04, type: 'highpass', freq: 6000 }); } [784, 988, 1175, 1568, 1976].forEach((f, k) => this.tone(t + 0.38 + k * 0.06, { type: 'triangle', from: f, dur: 0.4, gain: 0.1 })); }); }
  coins(n = 6) { for (let k = 0; k < n; k++) this.play(k * 0.07, (t) => { const f = 1700 + Math.random() * 900; this.tone(t, { from: f, dur: 0.14, gain: 0.07 }); this.tone(t, { from: f * 1.5, dur: 0.09, gain: 0.03 }); }); }
  snap() { this.play(0, (t) => { if (this.bit(t, 'snap')) return; this.tone(t, { type: 'square', from: 1100, to: 300, dur: 0.08, gain: 0.13, filter: { type: 'lowpass', freq: 3500 } }); this.hiss(t, { dur: 0.08, gain: 0.26, type: 'highpass', freq: 2500 }); this.tone(t + 0.02, { type: 'triangle', from: 1870, dur: 0.4, gain: 0.05 }); this.tone(t, { from: 170, to: 60, dur: 0.18, gain: 0.35 }); }); } // 덫 철컥
  unlock() { this.play(0, (t) => { if (this.bit(t, 'unlock')) return; for (const [d, f] of [[0, 1500], [0.09, 1900], [0.2, 2500]]) { this.tone(t + d, { type: 'triangle', from: f, to: f * 0.8, dur: 0.06, gain: 0.12 }); this.hiss(t + d, { dur: 0.02, gain: 0.08, type: 'highpass', freq: 4000 }); } }); }
  disarm() { this.play(0, (t) => { this.bit(t, 'unlock', { gain: 1.9 }); if (this.bit(t + 0.31, 'disarm')) return; for (const [d, f, g] of [[0, 1700, 0.1], [0.29, 1500, 0.1], [0.34, 900, 0.2]]) { this.tone(t + d, { type: 'square', from: f, to: f * 0.4, dur: 0.06, gain: g, filter: { type: 'lowpass', freq: 3500 } }); this.hiss(t + d, { dur: 0.05, gain: g * 1.4, type: 'highpass', freq: 2500 }); } }); } // 덫 풀기: 딸깍… 철컥 (0.34초에 걸림)
  spring() { this.play(0, (t) => { for (let k = 0; k < 6; k++) { const f = 420 + Math.random() * 500; this.tone(t + k * 0.09, { from: f, to: f * 1.9, dur: 0.09, gain: 0.1 }); } [659, 880, 1109, 1319].forEach((f, k) => this.tone(t + 0.2 + k * 0.12, { from: f, dur: 0.8, gain: 0.08, attack: 0.03 })); }); }
  win() { this.play(0, (t) => { [[0, 587], [0.13, 587], [0.26, 587], [0.39, 784]].forEach(([d, f]) => this.horn(t + d, f, d === 0.39 ? 0.9 : 0.12, 0.09)); for (const f of [988, 1175]) this.horn(t + 0.39, f, 0.9, 0.05); [1568, 1976, 2349, 3136].forEach((f, k) => this.tone(t + 0.5 + k * 0.07, { type: 'triangle', from: f, dur: 0.5, gain: 0.06 })); this.tone(t + 0.39, { from: 120, to: 60, dur: 0.4, gain: 0.3 }); }); }
  lose() { this.play(0, (t) => { [440, 415, 349, 294].forEach((f, k) => this.horn(t + k * 0.32, f, k === 3 ? 1.4 : 0.34, 0.08)); this.tone(t + 0.96, { from: 90, to: 45, dur: 1.2, gain: 0.3 }); }); }

  // ---- 싸움 ----
  gale(dur = 1.1) { this.play(0, (t) => { this.sweep(t, { dur, gain: 0.2, from: 260, to: 1500 }); for (let k = 0; k < dur * 6.5; k++) this.hiss(t + k * 0.13, { dur: 0.3, gain: 0.07, freq: 1500 + Math.random() * 1600, q: 0.7, attack: 0.08 }); }); } // 눈보라
  breath(dur) { this.gale(dur); for (let k = 0; k * 0.5 < dur - 0.3; k++) this.play(k * 0.5, (t) => this.bit(t, 'gale')); } // 🐉 서리 브레스: 눈보라에 얼음 조각이 섞임
  whoosh(k = 1) { this.play(0, (t) => { if (!this.bit(t, 'whoosh', { rate: k ** 0.4 })) this.sweep(t, { dur: 0.2, gain: 0.17, from: 500 * k, to: 2300 * k }); }); }
  hit() { this.play(0, (t) => { if (this.bit(t, 'hit')) return this.tone(t, { from: 260, to: 85, dur: 0.12, gain: 0.2 }); this.strike(t, { gain: 0.32, rate: 1.08 }); this.tone(t, { from: 260, to: 85, dur: 0.12, gain: 0.32 }); this.hiss(t, { dur: 0.07, gain: 0.2, freq: 1700, q: 0.7 }); }); }
  smack() { this.play(0, (t) => { if (this.bit(t, 'smack')) return this.tone(t, { from: 210, to: 52, dur: 0.2, gain: 0.3 }); this.strike(t, { gain: 0.42 }); this.tone(t, { from: 210, to: 52, dur: 0.2, gain: 0.42 }); this.tone(t, { type: 'square', from: 520, to: 130, dur: 0.06, gain: 0.08, filter: { type: 'lowpass', freq: 2000 } }); this.hiss(t, { dur: 0.12, gain: 0.26, type: 'lowpass', freq: 2600 }); }); }
  thud() { this.play(0, (t) => { if (this.bit(t, 'thud')) return this.tone(t, { from: 190, to: 46, dur: 0.24, gain: 0.32 }); this.strike(t, { gain: 0.42, rate: 0.8 }); this.tone(t, { from: 190, to: 46, dur: 0.24, gain: 0.46 }); this.tone(t, { type: 'triangle', from: 420, to: 140, dur: 0.07, gain: 0.18 }); this.hiss(t, { dur: 0.1, gain: 0.22, type: 'lowpass', freq: 900, q: 0.8 }); }); } // 몽둥이 퍽
  puff() { this.play(0, (t) => { this.bit(t, 'puff'); this.strike(t, { gain: 0.2, rate: 0.9 }); this.tone(t, { from: 340, to: 95, dur: 0.14, gain: 0.34 }); this.hiss(t + 0.02, { dur: 0.18, gain: 0.13, freq: 1100, q: 0.7 }); }); } // 말랑한 갓이 눌림
  crit() { if (bits) return this.play(0, (t) => this.bit(t, 'crit')); this.smack(); this.play(0, (t) => { this.strike(t, { gain: 0.4, big: true }); this.sweep(t, { dur: 0.22, gain: 0.2, from: 6000, to: 1500 }); for (const f of [1760, 2637]) this.tone(t + 0.03, { type: 'triangle', from: f, dur: 0.35, gain: 0.07 }); }); }
  foxfire() { this.play(0, (t) => { if (this.bit(t, 'foxfire')) return; this.sweep(t, { dur: 0.34, gain: 0.16, from: 420, to: 1900 }); this.tone(t, { type: 'triangle', from: 330, to: 660, dur: 0.26, gain: 0.1, attack: 0.02 }); this.hiss(t + 0.05, { dur: 0.3, gain: 0.06, freq: 2400, q: 0.8, attack: 0.04 }); }); } // 여우불이 화르르 켜짐
  charm() { this.play(0, (t) => { [523, 659, 784, 1047].forEach((f, k) => this.tone(t + k * 0.09, { type: 'sine', from: f, to: f * 1.02, dur: 0.3, gain: 0.09 })); for (let k = 0; k < 4; k++) this.tone(t + 0.62 + k * 0.38, { type: 'sine', from: k % 2 ? 740 : 622, to: k % 2 ? 622 : 740, dur: 0.36, gain: 0.12, attack: 0.05 }); this.sweep(t, { dur: 1.9, gain: 0.05, from: 900, to: 2600 }); }); } // 여우구슬이 흔들리는 소리
  taunt() { this.play(0, (t) => { [[0, 784], [0.13, 659], [0.26, 880], [0.42, 784], [0.55, 659]].forEach(([d, f]) => this.tone(t + d, { type: 'square', from: f, to: f * 0.985, dur: 0.13, gain: 0.15, attack: 0.008, filter: { type: 'lowpass', freq: 2400 } })); }); } // 메롱 가락
  rage() { this.play(0, (t) => { this.sweep(t, { dur: 0.7, gain: 0.2, from: 200, to: 1500 }); this.tone(t, { from: 150, to: 60, dur: 0.4, gain: 0.26 }); [0.3, 0.44, 0.58].forEach((d, k) => this.hum(t + d, { from: 210 - k * 25, to: 120, dur: 0.32, gain: 0.1, freq: 900, attack: 0.03, release: 0.15 })); }); } // 도발 파동 → 으르렁
  jeer(kind) { this.play(0, (t) => {
    if (kind === 'munch') for (const d of [0, 0.16, 0.32]) { this.hiss(t + d, { dur: 0.06, gain: 0.16, type: 'bandpass', freq: 1700 + Math.random() * 700 }); this.tone(t + d, { from: 240, to: 130, dur: 0.05, gain: 0.08 }); } // 아작아작
    else if (kind === 'splash') { this.hiss(t, { dur: 0.3, gain: 0.3, type: 'bandpass', freq: 1100 }); [420, 560, 700].forEach((f, k) => this.tone(t + 0.05 + k * 0.07, { from: f, to: f * 1.5, dur: 0.07, gain: 0.07 })); }
    else if (kind === 'spit') { this.hiss(t, { dur: 0.07, gain: 0.2, type: 'highpass', freq: 1800 }); this.tone(t, { from: 420, to: 150, dur: 0.09, gain: 0.12 }); }
    else [620, 740, 620, 740, 880].forEach((f, k) => this.tone(t + k * 0.085, { type: 'triangle', from: f, to: f * 1.12, dur: 0.07, gain: 0.2 })); // 키득
  }); }
  clang() { this.play(0, (t) => { this.bit(t, 'clang'); for (const [f, g] of [[620, 0.12], [1370, 0.09], [2210, 0.06], [3170, 0.04]]) this.tone(t, { type: 'triangle', from: f, dur: 0.45, gain: g, attack: 0.002 }); this.tone(t, { from: 180, to: 80, dur: 0.12, gain: 0.25 }); this.hiss(t, { dur: 0.04, gain: 0.16, type: 'highpass', freq: 3000 }); }); } // 방패 챙
  whistle() { this.play(0, (t) => { for (const [at, n] of [[0, 4], [0.17, 15]]) for (let i = 0; i < n; i++) for (const [f, g] of [[1, 0.1], [2, 0.022]]) this.tone(t + at + i * 0.027, { type: 'triangle', from: (i % 2 ? 2720 : 2360) * f, dur: 0.05, gain: g, attack: 0.006 }); this.sweep(t + 0.17, { dur: 0.4, gain: 0.03, from: 5200, to: 6400 }); }); } // 호루라기: 삑, 삐이익
  bell() { this.play(0, (t) => { for (const [d, g] of [[0, 1], [0.11, 0.7], [0.21, 0.85], [0.34, 0.5]]) for (const [f, k] of [[2093, 0.1], [3136, 0.06], [4699, 0.035]]) this.tone(t + d, { type: 'triangle', from: f, dur: 0.5, gain: k * g, attack: 0.003 }); }); } // 🔔 딸랑딸랑
  poof() { this.play(0, (t) => { this.tone(t, { from: 210, to: 70, dur: 0.2, gain: 0.34 }); this.hiss(t, { dur: 0.34, gain: 0.24, type: 'lowpass', freq: 1500 }); this.sweep(t + 0.03, { dur: 0.42, gain: 0.1, from: 900, to: 3600, q: 0.8 }); }); } // 펑: 연기와 함께 모습이 바뀜
  peep(v = 1) { this.play(0, (t) => { for (const [f, g] of [[880, 0.13], [1760, 0.035]]) this.tone(t, { type: 'triangle', from: f * v * 0.72, to: f * v * 1.3, dur: 0.12, gain: g, attack: 0.012 }); }); } // 뀨: 아기 해치
  freeze() { this.play(0, (t) => { this.tone(t, { from: 120, to: 38, dur: 0.42, gain: 0.34 }); this.sweep(t, { dur: 0.16, gain: 0.16, from: 3200, to: 500 }); }); } // 컷인: 싸움이 뚝 멈춤
  cutOpen() { this.play(0, (t) => { this.sweep(t, { dur: 0.2, gain: 0.24, from: 700, to: 4200 }); this.tone(t + 0.05, { from: 170, to: 48, dur: 0.24, gain: 0.32 }); this.hiss(t + 0.04, { dur: 0.16, gain: 0.16, type: 'lowpass', freq: 1800 }); }); } // 칸이 밀고 들어옴
  stamp(k = 1) { this.play(0, (t) => { this.bit(t, 'stamp'); this.tone(t, { from: 190 / k, to: 44, dur: 0.26 * k, gain: 0.4 }); this.tone(t, { type: 'square', from: 420, to: 90, dur: 0.07, gain: 0.09, filter: { type: 'lowpass', freq: 1600 } }); this.hiss(t, { dur: 0.13, gain: 0.24, type: 'lowpass', freq: 2300 }); }); } // 기술 이름이 쾅 찍힘
  glint() { this.play(0, (t) => { for (const [f, g] of [[3136, 0.09], [4186, 0.07], [6272, 0.03]]) this.tone(t, { type: 'triangle', from: f, dur: 0.42, gain: g, attack: 0.002 }); this.sweep(t, { dur: 0.14, gain: 0.06, from: 3000, to: 8000 }); }); } // 컷인에서 눈이 번쩍
  shine() { this.play(0, (t) => { [1568, 2093, 2637, 3136, 4186].forEach((f, k) => { this.tone(t + k * 0.055, { type: 'triangle', from: f, dur: 0.5, gain: 0.085, attack: 0.003 }); this.tone(t + k * 0.055, { type: 'sine', from: f * 2, dur: 0.22, gain: 0.02 }); }); }); } // 엄지 끝이 반짝
  heal() { this.play(0, (t) => { if (!this.bit(t, 'heal')) this.chime(t); }); } // 💚 체력이 참
  bless() { this.play(0, (t) => this.chime(t)); } // 좋은 일: 강화 성공, 레벨 오름
  chime(t) { [784, 988, 1175, 1568].forEach((f, k) => this.tone(t + k * 0.08, { from: f, dur: 0.6, gain: 0.09, attack: 0.02 })); this.hiss(t + 0.1, { dur: 0.5, gain: 0.03, type: 'highpass', freq: 6000 }); }
  boo() { this.play(0, (t) => { if (this.bit(t, 'boo')) return; this.tone(t, { type: 'sawtooth', from: 330, to: 760, dur: 0.16, gain: 0.13, filter: { type: 'lowpass', freq: 1800 } }); this.tone(t + 0.02, { type: 'square', from: 500, to: 980, dur: 0.13, gain: 0.06, filter: { type: 'lowpass', freq: 2200 } }); this.sweep(t + 0.05, { dur: 0.3, gain: 0.13, from: 700, to: 2600 }); }); } // 레서판다의 왁!
  boing() { this.play(0, (t) => this.tone(t, { from: 160, to: 520, dur: 0.2, gain: 0.2 })); }
  ko(boss) { this.play(0.05, (t) => { if (this.bit(t, boss ? 'koboss' : 'ko')) return void (boss && this.rumble(t, { dur: 1.4, gain: 0.3, freq: 420 })); if (boss) this.strike(t, { gain: 0.55, rate: 0.85, big: true }); this.tone(t, { type: 'triangle', from: 700, to: 90, dur: boss ? 1 : 0.4, gain: 0.2 }); if (boss) this.rumble(t, { dur: 1.4, gain: 0.35, freq: 420 }); }); }
  whirr(dur = 0.8) { this.play(0, (t) => { this.sweep(t, { dur, gain: 0.14, from: 500, to: 2600 }); for (let k = 0; k < dur * 26; k++) this.hiss(t + k / 26, { dur: 0.035, gain: 0.05 + 0.06 * (k / (dur * 26)), type: 'bandpass', freq: 1900 + (k % 2) * 900, q: 1.4 }); }); } // 단풍 톱날이 도는 소리
  grind() { this.play(0, (t) => { this.hiss(t, { dur: 0.07, gain: 0.2, type: 'highpass', freq: 3800 }); this.tone(t, { type: 'square', from: 1500 + Math.random() * 500, to: 900, dur: 0.06, gain: 0.05, filter: { type: 'lowpass', freq: 4200 } }); }); } // 방패에 갈림
  ice(k = 1) { this.play(0, (t) => { if (this.bit(t, 'ice', { gain: k })) return; this.hiss(t, { dur: 0.16, gain: 0.24 * k, type: 'highpass', freq: 4200 }); this.tone(t, { from: 170, to: 48, dur: 0.18, gain: 0.3 * k }); [2093, 3136, 2637, 3951, 3520].forEach((f, i) => this.tone(t + i * 0.022, { type: 'triangle', from: f, to: f * 0.96, dur: 0.26, gain: 0.06 * k, attack: 0.002 })); }); } // 얼음이 솟고 깨짐
  split(k = 1) { this.play(0, (t) => { this.bit(t, 'split', { gain: k }); this.hiss(t, { dur: 0.05, gain: 0.34 * k, type: 'highpass', freq: 2400 }); this.tone(t, { type: 'square', from: 420, to: 90, dur: 0.07, gain: 0.16 * k, filter: { type: 'lowpass', freq: 1600 } }); for (let i = 0; i < 6; i++) this.hiss(t + 0.05 + i * 0.026 + Math.random() * 0.02, { dur: 0.03, gain: (0.2 - i * 0.026) * k, type: 'bandpass', freq: 1300 + Math.random() * 1800, q: 1.6 }); this.tone(t + 0.02, { from: 120, to: 50, dur: 0.2, gain: 0.22 * k }); }); } // 나무껍질이 쩍 갈라짐
  tok(k = 1) { this.play(0, (t) => { this.tone(t, { type: 'triangle', from: 620, to: 380, dur: 0.09, gain: 0.24 * k, attack: 0.002 }); this.hiss(t, { dur: 0.03, gain: 0.1 * k, type: 'bandpass', freq: 1700, q: 1.2 }); }); } // 나무 조각이 톡
  quake() { this.play(0, (t) => { const k = this.bit(t, 'quake') ? 0.75 : 1; this.tone(t, { from: 130, to: 34, dur: 0.5, gain: 0.5 * k }); this.rumble(t, { dur: 0.7, gain: 0.3 * k, freq: 480, attack: 0.02, release: 0.4 }); }); }
  inhale() { this.play(0, (t) => { this.sweep(t + 0.12, { dur: 0.6, gain: 0.13, from: 240, to: 1100, q: 0.7 }); this.rumble(t + 0.1, { dur: 0.6, gain: 0.06, freq: 260, wobble: 14, attack: 0.4, release: 0.12 }); }); } // 포효 앞에 들이쉬는 숨
  bellow() { this.play(0, (t) => { // 한 호흡으로 길게 이어지는 포효: 하늘로 치솟았다가 원정대를 향해 깔림
    for (const [f, k] of [[92, 1], [97, 1], [139, 0.6], [61, 0.7]]) { this.hum(t, { from: f * 1.05, to: f * 1.5, dur: 0.86, gain: 0.12 * k, freq: 900, attack: 0.07, release: 0.2 }); this.hum(t + 0.7, { from: f * 1.42, to: f * 0.74, dur: 1.62, gain: 0.15 * k, freq: 780, attack: 0.12, release: 0.75 }); }
    this.rumble(t, { dur: 0.95, gain: 0.2, freq: 950, wobble: 24, attack: 0.05, release: 0.25 }); this.rumble(t + 0.72, { dur: 1.62, gain: 0.27, freq: 820, wobble: 21, attack: 0.1, release: 0.7 }); this.sweep(t + 0.75, { dur: 1.5, gain: 0.07, from: 1500, to: 380, q: 0.6 }); }); }
  snort() { this.play(0, (t) => { this.hiss(t, { dur: 0.32, gain: 0.13, type: 'lowpass', freq: 900 }); this.rumble(t, { dur: 0.3, gain: 0.09, freq: 300, wobble: 16, attack: 0.03, release: 0.2 }); }); } // 훅 내쉬는 숨
  grindRoar() { this.play(0, (t) => { // 🗿 그그그긍: 돌덩이가 서로 갈리며 점점 빨라지는 낮은 포효
    this.bit(t, 'quake', { gain: 0.45, rate: 0.55 }); for (let d = 0, k = 0; d < 0.92; k++) { const g = 0.1 + 0.14 * Math.sin((d / 0.92) * Math.PI); this.hiss(t + d, { dur: 0.075, gain: g * 2.2, type: 'bandpass', freq: 250 + Math.random() * 190 + d * 130, q: 1.1 }); this.tone(t + d, { type: 'triangle', from: 98 + Math.random() * 20, to: 50, dur: 0.08, gain: g * 1.3 }); if (k % 3 === 0) this.hiss(t + d, { dur: 0.03, gain: g * 0.6, type: 'bandpass', freq: 1500 + Math.random() * 900, q: 1.4 }); d += 0.105 - 0.05 * Math.min(1, d / 0.5); }
    this.hum(t, { from: 54, to: 41, dur: 1, gain: 0.17, freq: 260, attack: 0.1, release: 0.35 }); this.rumble(t, { dur: 1, gain: 0.26, freq: 430, wobble: 13, attack: 0.06, release: 0.35 }); }); }
  trumpet(k = 1) { this.play(0, (t) => { // 🦣 뿌우우: 코로 부는 나팔. 확 치솟았다가 떨리며 이어지고 끝에서 꺾임 (k: 길이)
    const c = this.ctx, L = 1.02 * k, lp = c.createBiquadFilter(), hp = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), shake = c.createOscillator(), deep = c.createGain(), rough = c.createOscillator(), rg = c.createGain();
    lp.type = 'lowpass'; lp.Q.value = 3.5; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(2700, t + 0.16 * L); lp.frequency.exponentialRampToValueAtTime(1900, t + 0.7 * L); lp.frequency.exponentialRampToValueAtTime(700, t + L); hp.type = 'highpass'; hp.frequency.value = 230;
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.27, t + 0.05); g.gain.setValueAtTime(0.27, t + 0.72 * L); g.gain.exponentialRampToValueAtTime(0.0001, t + L); shake.frequency.value = 17; deep.gain.value = 16; shake.connect(deep); rough.frequency.value = 41; rg.gain.value = 0.3; rough.connect(rg).connect(am.gain); am.gain.value = 0.7;
    for (const [m, v] of [[1, 0.5], [1.008, 0.5], [0.5, 0.42], [1.5, 0.14]]) { const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(270 * m, t); o.frequency.exponentialRampToValueAtTime(560 * m, t + 0.1); o.frequency.linearRampToValueAtTime(640 * m, t + 0.4 * L); o.frequency.linearRampToValueAtTime(590 * m, t + 0.74 * L); o.frequency.exponentialRampToValueAtTime(340 * m, t + L); deep.connect(o.frequency); og.gain.value = v; o.connect(og).connect(lp); o.start(t); o.stop(t + L + 0.02); }
    lp.connect(hp).connect(am).connect(g).connect(this.out); for (const l of [shake, rough]) { l.start(t); l.stop(t + L + 0.02); } this.sweep(t, { dur: L, gain: 0.07, from: 800, to: 2600, q: 0.7 }); this.rumble(t, { dur: L, gain: 0.1, freq: 380, wobble: 19, attack: 0.05, release: 0.3 }); }); }
  step3(k = 0) { this.play(0, (t) => { const v = 0.6 + k * 0.2; this.bit(t, 'quake', { gain: 0.5 * v, rate: 1.1 - k * 0.1 }); this.tone(t, { from: 120, to: 36, dur: 0.34, gain: 0.46 * v }); this.rumble(t, { dur: 0.35, gain: 0.2 * v, freq: 420, attack: 0.02, release: 0.25 }); }); } // 큰 발로 쿵: 가까워질수록 큼
  roar(v = 1) { this.play(0, (t) => { for (const [f, k] of [[92, 1], [97, 1], [139, 0.6]]) this.hum(t, { from: f * 1.35 * v, to: f * 0.8 * v, dur: 0.95, gain: 0.13 * k, freq: 820, attack: 0.08, release: 0.45 }); this.rumble(t, { dur: 0.95, gain: 0.22, freq: 900, wobble: 24, attack: 0.05, release: 0.4 }); }); }
}
