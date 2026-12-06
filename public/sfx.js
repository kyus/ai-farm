// 🔔 효과음: 음원 파일 없이 Web Audio 로 합성. 작물마다 수확 소리가 다르고, 판매대(코인)·창고(상자)에 닿는 소리
// 한꺼번에 여러 칸을 거두면 뭉개지지 않게 간격을 두고, 짧은 시간에 너무 많으면 몇 개만 냄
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
    g.gain.setValueAtTime(0.0001, t);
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
    g.gain.setValueAtTime(0.0001, t);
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
  coin(delay) {
    const t = this.slot(delay);
    if (t == null) return;
    this.tone(t, { from: 1568, dur: 0.22, gain: 0.12 });
    this.tone(t, { from: 2637, dur: 0.16, gain: 0.06 });
    this.tone(t + 0.06, { from: 2093, dur: 0.28, gain: 0.11 });
    this.tone(t + 0.06, { from: 3136, dur: 0.18, gain: 0.05 });
  }
  // Claude 가 일을 끝냄: 따-다! (짧은 앞꾸밈음 + 길게 울리는 C 장조 화음, 끝에 반짝)
  tada() {
    const t = this.slot();
    if (t == null) return;
    const warm = { type: 'lowpass', freq: 3200 };
    for (const f of [392, 494, 587]) this.tone(t, { type: 'triangle', from: f, dur: 0.13, gain: 0.09, filter: warm }); // 따 (G 화음)
    const t2 = t + 0.15;
    for (const [f, g] of [[523, 0.11], [659, 0.09], [784, 0.08], [1047, 0.07]]) {
      this.tone(t2, { type: 'triangle', from: f, dur: 0.9, gain: g, attack: 0.01, filter: warm }); // 다~ (C 화음)
      this.tone(t2, { type: 'sine', from: f * 2, dur: 0.5, gain: g * 0.25 }); // 살짝 밝게
    }
    for (let k = 0; k < 3; k++) this.tone(t2 + 0.12 + k * 0.07, { from: 2093 * 1.26 ** k, dur: 0.18, gain: 0.04 }); // 반짝
  }
  // 창고 상자에 쏙: 톡
  crate(delay) {
    const t = this.slot(delay);
    if (t == null) return;
    this.tone(t, { type: 'triangle', from: 260, to: 180, dur: 0.09, gain: 0.25 });
    this.hiss(t, { dur: 0.05, gain: 0.12, type: 'lowpass', freq: 1200 });
  }
}
