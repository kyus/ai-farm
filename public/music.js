// 🎵 배경음악: 음원 파일 없이 Web Audio 로 직접 연주하는 컨트리풍 곡 (G장조, 스윙)
// - 통기타: Karplus-Strong 으로 뜯는 소리를 합성해 붐-칙 리듬 (베이스가 1·3박, 기타가 2·4박 + 엇박)
// - 피들: 톱니파 + 비브라토 + 저역 통과로 멜로디 / 밴조: 높은 음 뜯기로 8분음 롤 (피들과 번갈아)
// - 브러시 스네어·부드러운 킥, 작은 공간 울림
// - 밤(isNight)엔 느리게, 기타·베이스만 조용히
const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

// 코드: 이름 → [베이스 루트, 5도, 기타 보이싱(midi)]
const CHORDS = {
  G: { root: 43, fifth: 50, voicing: [55, 59, 62, 67, 71] },
  C: { root: 48, fifth: 43, voicing: [55, 60, 64, 67, 72] },
  D: { root: 50, fifth: 45, voicing: [57, 62, 66, 69, 74] },
};
// 16마디: 진행과 피들 멜로디 ([박, midi, 길이(박)])
const SONG = [
  ['G', [[0, 74, 1], [1, 71, 0.5], [1.5, 74, 0.5], [2, 76, 0.5], [2.5, 74, 0.5], [3, 71, 1]]],
  ['G', [[0, 67, 1], [1, 69, 0.5], [1.5, 71, 0.5], [2, 74, 2]]],
  ['C', [[0, 76, 1], [1, 76, 0.5], [1.5, 79, 0.5], [2, 76, 0.5], [2.5, 74, 0.5], [3, 72, 1]]],
  ['G', [[0, 71, 1.5], [1.5, 69, 0.5], [2, 67, 2]]],
  ['D', [[0, 66, 1], [1, 69, 1], [2, 74, 1], [3, 72, 1]]],
  ['C', [[0, 71, 0.5], [0.5, 72, 0.5], [1, 71, 0.5], [1.5, 69, 0.5], [2, 67, 1], [3, 64, 1]]],
  ['G', [[0, 67, 1], [1, 71, 1], [2, 74, 1], [3, 71, 0.5], [3.5, 69, 0.5]]],
  ['D', [[0, 69, 3], [3, 66, 1]]],
  ['G', [[0, 79, 1], [1, 78, 0.5], [1.5, 76, 0.5], [2, 74, 1], [3, 71, 1]]],
  ['G', [[0, 74, 1.5], [1.5, 76, 0.5], [2, 74, 1], [3, 71, 1]]],
  ['C', [[0, 72, 1], [1, 76, 1], [2, 79, 1.5], [3.5, 76, 0.5]]],
  ['C', [[0, 74, 1], [1, 72, 1], [2, 69, 2]]],
  ['G', [[0, 71, 1], [1, 74, 0.5], [1.5, 71, 0.5], [2, 67, 1], [3, 69, 1]]],
  ['D', [[0, 66, 1], [1, 69, 1], [2, 72, 1], [3, 69, 1]]],
  ['G', [[0, 71, 0.5], [0.5, 69, 0.5], [1, 67, 1], [2, 71, 1], [3, 74, 1]]],
  ['G', [[0, 79, 2], [2, 67, 2]]],
];
// 밴조 롤: 코드 음을 8분음으로 굴림 (보이싱의 몇 번째 음 + 옥타브)
const ROLL = [[2, 12], [3, 12], [4, 0], [2, 12], [3, 12], [4, 0], [2, 12], [4, 0]];

export class Music {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.volume = 0.5;
    this.isNight = () => false;
    this.pluckCache = new Map();
  }

  // 오디오는 사용자가 한 번 클릭·키 입력한 뒤에만 시작할 수 있음 (브라우저 자동 재생 정책)
  ensure() {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);
    // 작은 방 울림
    this.verb = ctx.createConvolver();
    const len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    this.verb.buffer = ir;
    this.wet = ctx.createGain(); this.wet.gain.value = 0.18;
    this.verb.connect(this.wet).connect(this.master);
    this.bus = ctx.createGain();
    this.bus.connect(this.master); this.bus.connect(this.verb);
    // 브러시 소리용 흰 소음
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  start() {
    this.ensure();
    if (this.on) return;
    this.on = true;
    this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.volume * 0.9, t, 0.4);
    this.bar = 0; this.loop = 0;
    this.next = t + 0.15;
    this.timer = setInterval(() => this.schedule(), 50);
    this.schedule();
  }
  stop() {
    if (!this.on) return;
    this.on = false;
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, 0.25);
  }
  setVolume(v) {
    this.volume = v;
    if (this.on && this.ctx) this.master.gain.setTargetAtTime(v * 0.9, this.ctx.currentTime, 0.1);
  }

  // 0.4초 앞까지 마디 단위로 미리 예약
  schedule() {
    while (this.next < this.ctx.currentTime + 0.4) {
      this.playBar(this.next);
      this.next += 4 * this.beat;
      if (++this.bar >= SONG.length) { this.bar = 0; this.loop++; }
    }
  }
  get night() { return this.isNight(); }
  get beat() { return 60 / (this.night ? 84 : 104); }

  playBar(t0) {
    const [chordName, melody] = SONG[this.bar], ch = CHORDS[chordName], b = this.beat, night = this.night;
    const swing = (x) => (x % 1 === 0.5 ? x + 0.08 : x); // 엇박을 살짝 늦게
    const at = (x) => t0 + swing(x) * b;
    // 베이스: 1박 루트, 3박 5도 (마지막 마디 4박엔 다음 코드로 걸어가는 음)
    this.bass(ch.root, at(0), b * 0.9);
    this.bass(ch.fifth, at(2), b * 0.9);
    if (!night && this.bar % 4 === 3) this.bass(ch.root + 2, at(3.5), b * 0.45);
    // 기타: 2·4박 다운 스트럼, 엇박 업 스트럼 (작게)
    for (const x of [1, 3]) this.strum(ch.voicing, at(x), 1, night ? 0.5 : 0.75);
    for (const x of [1.5, 3.5]) this.strum(ch.voicing.slice(2), at(x), -1, night ? 0.25 : 0.4);
    if (night) return;
    // 드럼: 1·3박 킥, 2·4박 브러시
    this.kick(at(0)); this.kick(at(2));
    this.brush(at(1)); this.brush(at(3));
    this.brush(at(3.5), 0.35);
    // 짝수 바퀴는 피들, 홀수 바퀴는 밴조 롤 (마지막 4마디는 둘이 같이)
    const fiddle = this.loop % 2 === 0 || this.bar >= 12, banjo = this.loop % 2 === 1;
    if (fiddle) for (const [x, m, len] of melody) this.fiddle(m, at(x), len * b, banjo ? 0.6 : 1);
    if (banjo) ROLL.forEach(([k, oct], n) => this.pluck(ch.voicing[k] + oct, at(n * 0.5), 0.5, 0.22, 0.996));
  }

  // ---- 악기 ----
  // Karplus-Strong: 짧은 소음을 음 길이만큼 되먹여 줄 뜯는 소리 (음높이별로 한 번 만들어 둠)
  pluckBuffer(midi, decay) {
    const key = `${midi}|${decay}`;
    let buf = this.pluckCache.get(key);
    if (buf) return buf;
    const sr = this.ctx.sampleRate, n = Math.floor(sr * 2), period = Math.round(sr / midiHz(midi));
    buf = this.ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0), ring = new Float32Array(period);
    for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
    for (let i = 0, p = 0; i < n; i++) {
      const nx = (p + 1) % period;
      d[i] = ring[p];
      ring[p] = (ring[p] + ring[nx]) * 0.5 * decay;
      p = nx;
    }
    this.pluckCache.set(key, buf);
    return buf;
  }
  pluck(midi, t, dur, gain, decay = 0.998) {
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = this.pluckBuffer(midi, decay);
    g.gain.setValueAtTime(gain, t);
    g.gain.setTargetAtTime(0, t + dur, 0.08);
    src.connect(g).connect(this.bus);
    src.start(t); src.stop(t + dur + 0.6);
  }
  // 스트럼: 줄을 몇 ms 차이로 차례로 뜯음 (dir 1: 아래로, -1: 위로)
  strum(voicing, t, dir, gain) {
    const notes = dir > 0 ? voicing : [...voicing].reverse();
    notes.forEach((m, k) => this.pluck(m, t + k * 0.012, this.beat * 0.45, gain * 0.16));
  }
  bass(midi, t, dur) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = midiHz(midi);
    f.type = 'lowpass'; f.frequency.value = 600;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.01);
    g.gain.setTargetAtTime(0, t + dur * 0.6, 0.08);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.5);
  }
  fiddle(midi, t, dur, gain) {
    const ctx = this.ctx, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = o2.type = 'sawtooth';
    o.frequency.value = midiHz(midi); o2.frequency.value = midiHz(midi) * 1.003; // 살짝 어긋난 두 줄
    lfo.frequency.value = 5.6; lg.gain.value = midiHz(midi) * 0.006;
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    f.type = 'lowpass'; f.frequency.value = 2400; f.Q.value = 1.5;
    const peak = 0.075 * gain;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.05);
    g.gain.setValueAtTime(peak * 0.85, t + Math.max(0.06, dur - 0.06));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f); o2.connect(f); f.connect(g).connect(this.bus);
    for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + dur + 0.05); }
  }
  kick(t) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.2);
  }
  brush(t, gain = 1) {
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    f.type = 'bandpass'; f.frequency.value = 3500; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09 * gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(f).connect(g).connect(this.bus);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.2);
  }
}
