// 🎵 배경음악: 농장은 낮(day)과 해 질 녘부터 새벽까지(dusk) 두 음원을 시간에 맞춰 바꿔 틂 (tapeName)
// 음원을 못 불러오면 Web Audio 로 직접 연주하는 컨트리풍 곡 (G장조, 스윙):
// - 통기타: Karplus-Strong 으로 뜯는 소리를 합성해 붐-칙 리듬 (베이스가 1·3박, 기타가 2·4박 + 엇박)
// - 피들: 톱니파 + 비브라토 + 저역 통과로 멜로디 / 밴조: 높은 음 뜯기로 8분음 롤 (피들과 번갈아)
// - 브러시 스네어·부드러운 킥, 작은 공간 울림
// - 밤(isNight)엔 느리게, 기타·베이스만 조용히
// 🗺️ 원정에선 다른 곡 (setTheme): camp 야영지 · cave 동굴 길 · home 무사 귀환 · battle 싸움 · boss 보스 · haechi 숲의 해치 (모두 음원 파일, TRACKS) · null 조용히
//   음원을 못 불러오면 trip-songs.js 의 곡을 대신 연주
import { TRIP } from './trip-songs.js';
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

const TUNES = { farm: { beats: 4, bars: SONG.length }, ...TRIP, home: TRIP.camp, haechi: TRIP.boss };
// 음원으로 트는 곡. loop: [되돌아갈 자리, 돌아가는 자리](초) — 파일의 돌아가는 자리 앞뒤를 되돌아갈 자리와 겹쳐 이어 둬서 끊김이 없음. 없으면 통째로 되풀이
// keep: 싸우고 돌아오면 끊긴 데서 이어 감 · starts: 새로 시작할 때마다 돌아가며 쓰는 첫 자리 (짧은 싸움마다 같은 첫머리만 나오지 않게)
// hold: 원정 내내 들고 있음. 나머지는 곡이 바뀌면 비움 (푼 음원은 한 곡에 수십 MB) · next: 미리 불러 둘 곡 · once: 한 번만 흐르고 끝남
export const TRACKS = {
  day: { src: '/assets/music/farm-day.m4a', loop: [25.4962, 121.7172], gain: 1, keep: true },
  dusk: { src: '/assets/music/farm-dusk.m4a', loop: [21.4447, 147.5777], gain: 1, keep: true },
  camp: { src: '/assets/music/camp.m4a', loop: [3.339, 118.842], gain: 1.15 },
  cave: { src: '/assets/music/cave.m4a', loop: [22.345, 77.733], gain: 1.35, keep: true, hold: true, next: 'battle' },
  battle: { src: '/assets/music/battle.m4a', loop: [20.9216, 76.9216], gain: 1.05, starts: [0, 62.095], hold: true },
  boss: { src: '/assets/music/boss.m4a', loop: [41.3453, 132.8003], gain: 1.45 },
  haechi: { src: '/assets/music/haechi.m4a', loop: [26.6415, 76.4305], gain: 1.37 },
  home: { src: '/assets/music/home.m4a', gain: 0.95 },
  lose: { src: '/assets/music/lose.m4a', gain: 0.8, once: true }, // 원정대가 졌을 때
};

export class Music {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.volume = 0.5;
    this.isNight = () => false; this.isDusk = () => false; // 농장: 해가 기울었나 (dusk 곡)
    this.theme = 'farm';
    this.depth = 0; this.heat = 0; // 원정: 얼마나 깊이 왔나 · 싸움이 얼마나 무르익었나 (0~1)
    this.count = 0; this.marks = {}; // 이번에 연주한 마디 수 · 곡마다 멈춘 자리
    this.pluckCache = new Map();
    this.tapes = {}; this.broken = new Set(); this.reel = null; this.turns = {}; // 불러온 음원 · 못 불러온 곡 · 지금 도는 음원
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
    // 동굴 메아리: 점 8분쯤 뒤에 되돌아오며 잦아듦
    this.echo = ctx.createDelay(1); this.echo.delayTime.value = 0.46; const fb = ctx.createGain(), dark = ctx.createBiquadFilter(), eg = ctx.createGain();
    fb.gain.value = 0.42; dark.type = 'lowpass'; dark.frequency.value = 2200; eg.gain.value = 0.5; this.echo.connect(dark).connect(fb).connect(this.echo); dark.connect(eg).connect(this.master); eg.connect(this.verb);
    this.openBus();
    // 브러시 소리용 흰 소음
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  // 곡마다 제 출구(bus 울림 있음 · dry 울림 없음)를 써서, 곡을 바꾸면 미리 예약해 둔 앞 곡 음까지 함께 잦아듦
  openBus() {
    this.bus = this.ctx.createGain(); this.dry = this.ctx.createGain(); this.send = this.ctx.createGain();
    this.send.connect(this.bus); this.send.connect(this.echo); // 메아리까지 가는 길
    this.bus.gain.value = this.dry.gain.value = TUNES[this.theme]?.gain || 1;
    this.bus.connect(this.master); this.bus.connect(this.verb); this.dry.connect(this.master);
  }
  setTheme(name, fade = 0.35) {
    if (this.theme === name) return;
    const was = TUNES[this.theme], T = TUNES[name]; if (was?.keep || was?.turn) this.marks[this.theme] = was.keep ? { bar: this.bar || 0, loop: this.loop || 0 } : { bar: 0, loop: (this.loop || 0) + 1 };
    this.theme = name; this.heat = 0;
    if (!this.ctx) return;
    const t = this.ctx.currentTime, old = [this.bus, this.dry, this.send];
    for (const g of old) { g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); }
    setTimeout(() => old.forEach((g) => g.disconnect()), (fade + 3) * 1000);
    this.cutTape(fade); this.openBus();
    this.recall(T); this.next = t + fade * 0.8;
    if (this.on) { this.schedule(); this.playTape(fade * 0.8); }
  }

  // ---- 음원 ----
  get tapeName() { return this.theme === 'farm' ? (this.isDusk() ? 'dusk' : 'day') : this.theme; }
  get taped() { return !!TRACKS[this.tapeName] && !this.broken.has(this.tapeName); }
  turnOver() { // 농장: 해가 지거나 뜨면 앞 곡이 잦아들고 다음 곡이 들어옴
    const r = this.reel, name = this.tapeName; if (this.theme !== 'farm' || !r || r.name === name) return;
    const t = this.ctx.currentTime; r.g.gain.cancelScheduledValues(t); r.g.gain.setValueAtTime(TRACKS[r.name].gain, t); r.g.gain.linearRampToValueAtTime(0, t + 5);
    this.broken.delete(name); this.cutTape(5); delete this.marks[`tape:${name}`]; this.next = t + 4; this.playTape(4);
  }
  loadTape(name) {
    return (this.tapes[name] ||= fetch(TRACKS[name].src).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => this.ctx.decodeAudioData(b)).catch(() => { this.broken.add(name); delete this.tapes[name]; return null; }));
  }
  async playTape(delay = 0) {
    const name = this.tapeName, k = TRACKS[name]; if (!this.taped || this.reel) return;
    const at = this.ctx.currentTime + delay, buf = await this.loadTape(name);
    if (buf && this.on && !this.reel && this.theme === 'farm' && this.tapeName !== name && (name === 'day' || name === 'dusk')) return this.playTape(); // 불러오는 사이 해가 짐
    if (!buf || !this.on || this.tapeName !== name || this.reel) return; // 불러오는 사이 곡이 바뀜
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), t = Math.max(at, this.ctx.currentTime + 0.02), [a, b] = k.loop || [0, buf.duration], n = this.turns[name] = (this.turns[name] ?? -1) + 1, from = this.marks[`tape:${name}`] ?? k.starts?.[n % k.starts.length] ?? 0;
    src.buffer = buf; src.loop = !k.once; src.loopStart = a; src.loopEnd = b;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k.gain, t + (k.keep && from ? 0.6 : 0.03));
    src.connect(g).connect(this.dry); src.start(t, from); this.reel = { name, src, g, t, from, a, b }; if (k.next && !this.broken.has(k.next)) this.loadTape(k.next);
  }
  cutTape(fade) { // 잦아들게 하고, 이어 갈 곡이면 멈춘 자리를 적어 둠
    const r = this.reel; if (!r) return; this.reel = null;
    let p = r.from + Math.max(0, this.ctx.currentTime - r.t); if (p >= r.b) p = r.a + (p - r.a) % (r.b - r.a);
    if (TRACKS[r.name].keep) this.marks[`tape:${r.name}`] = p;
    r.src.stop(this.ctx.currentTime + fade + 0.05); if (!TRACKS[r.name].hold) delete this.tapes[r.name];
  }
  dropTapes() { const own = (n) => n === 'day' || n === 'dusk'; for (const n of Object.keys(this.tapes)) if (!own(n)) delete this.tapes[n]; for (const k of Object.keys(this.marks)) if (k.startsWith('tape:') && !own(k.slice(5))) delete this.marks[k]; } // 원정이 끝나면 비움 (푼 음원은 한 곡에 수십 MB) · 다음엔 처음부터

  recall(T) { // 멈춘 자리에서 이어 감 (네 마디 단위로 되돌려 자연스럽게)
    const k = this.marks[this.theme]; this.count = 0; this.loop = k?.loop || 0; this.bar = k && T?.keep ? Math.floor(k.bar / T.keep) * T.keep % T.bars : 0;
  }

  start() {
    this.ensure();
    if (this.on) return;
    this.on = true;
    this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.volume * 0.9, t, 0.4);
    this.recall(TUNES[this.theme]);
    this.next = t + 0.15;
    this.timer = setInterval(() => this.schedule(), 50);
    this.schedule(); this.playTape();
  }
  stop() {
    if (!this.on) return;
    this.on = false;
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, 0.25);
    this.cutTape(1.2);
  }
  setVolume(v) {
    this.volume = v;
    if (this.on && this.ctx) this.master.gain.setTargetAtTime(v * 0.9, this.ctx.currentTime, 0.1);
  }

  // 0.4초 앞까지 마디 단위로 미리 예약
  schedule() {
    this.turnOver();
    const T = TUNES[this.theme];
    if (!T || this.taped) return;
    if (this.next < this.ctx.currentTime - 1) this.next = this.ctx.currentTime + 0.05; // 오래 쉰 뒤 밀린 마디를 한꺼번에 쏟지 않게
    while (this.next < this.ctx.currentTime + 0.4) {
      const len = T.beats * this.beat; // 연주 중에 빠르기가 바뀌어도 이 마디는 그대로
      if (T.play) T.play(this, this.next, this.bar, this.loop); else this.playBar(this.next);
      this.next += len; this.count++;
      if (++this.bar >= T.bars) { this.bar = 0; this.loop++; }
    }
  }
  get night() { return this.isNight(); }
  get beat() { return 60 / (TUNES[this.theme]?.bpm?.(this) || (this.night ? 84 : 104)); }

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
  voice(type, f, t, dur, peak, { attack = 0.01, cut = 0, q = 0.7, out = this.bus, vib = 0, hold = true } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack);
    if (hold) { g.gain.setValueAtTime(peak * 0.85, t + Math.max(attack + 0.01, dur * 0.8)); g.gain.linearRampToValueAtTime(0.0001, t + dur); } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5; lg.gain.value = f * vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    let node = o;
    if (cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = q; o.connect(fl); node = fl; }
    node.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  kalimba(m, t, gain, echo = false) { const f = midiHz(m), out = echo ? this.send : this.bus; this.voice('sine', f, t, 0.9, gain, { attack: 0.003, hold: false, out }); this.voice('sine', f * 3.01, t, 0.18, gain * 0.35, { attack: 0.002, hold: false, out }); }
  flute(m, t, dur, gain) { const f = midiHz(m); this.voice('sine', f, t, dur + 0.08, gain, { attack: 0.07, vib: 0.006 }); this.voice('triangle', f * 2, t, dur + 0.05, gain * 0.16, { attack: 0.09, vib: 0.006 }); }
  pad(v, t, dur, gain = 0.035) { for (const m of v.slice(0, 3)) for (const d of [0.997, 1.004]) this.voice('sawtooth', midiHz(m - 12) * d, t, dur + 0.25, gain * 0.5, { attack: 0.5, cut: 620 }); }
  brass(m, t, dur, gain) { const f = midiHz(m); for (const d of [1, 1.006]) this.voice('sawtooth', f * d, t, dur, gain * 0.7, { attack: 0.05, cut: 1500, q: 1.2, vib: 0.003 }); }
  growl(m, t, dur, gain) { this.voice('sawtooth', midiHz(m), t, dur, gain, { attack: 0.008, cut: 480, q: 2, out: this.dry }); }
  stab(v, t, dur, gain) { for (const m of v) this.voice('sawtooth', midiHz(m), t, dur, gain * 0.7, { attack: 0.006, cut: 2100, q: 1 }); } // 현악 짧게 끊기
  choir(v, t, dur, gain) { // '아—' : 톱니파를 목소리 울림 자리(650·1100Hz)로 거름
    const c = this.ctx; for (const m of v) for (const [fq, k] of [[650, 1], [1100, 0.6]]) for (const d of [0.995, 1.006]) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.value = midiHz(m) * d; l.frequency.value = 4.6; lg.gain.value = midiHz(m) * 0.006; l.connect(lg).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = 4; const a = Math.min(0.22, dur * 0.3); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * k * 1.6, t + a); g.gain.setValueAtTime(gain * k * 1.6, t + Math.max(a, dur - 0.1)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.2); o.connect(f).connect(g).connect(this.bus); for (const x of [o, l]) { x.start(t); x.stop(t + dur + 0.25); } }
  }
  bell(m, t, gain) { [1, 2.76, 5.4].forEach((k, i) => this.voice('sine', midiHz(m) * k, t, 3 - i * 0.9, gain / (i + 1), { attack: 0.002, hold: false })); }
  boom(t, gain) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.5); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); o.connect(g).connect(this.dry); o.start(t); o.stop(t + 0.95); }
  grain(t, { dur, gain, type = 'highpass', freq, q = 0.7, attack = 0.002, out = this.dry }) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
  hat(t, gain = 1) { this.grain(t, { dur: 0.045, gain: 0.05 * gain, freq: 7500 }); }
  shaker(t, gain = 1) { this.grain(t, { dur: 0.09, gain: 0.045 * gain, freq: 5200, attack: 0.03 }); }
  crash(t, gain = 1) { this.grain(t, { dur: 1.5, gain: 0.11 * gain, freq: 4200, out: this.bus }); }
  snap(t, gain = 1) { for (const d of [0, 0.011, 0.024]) this.grain(t + d, { dur: 0.09, gain: 0.13 * gain, type: 'bandpass', freq: 1600, q: 1.4, out: this.bus }); } // 손뼉
  drip(t, gain) { const f = 900 + Math.random() * 900, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11); o.connect(g).connect(this.send); o.start(t); o.stop(t + 0.13); } // 똑
  cricket(t, gain) { for (let i = 0; i < 6; i++) this.voice('sine', 4300 + (i % 2) * 60, t + i * 0.055 + (i > 2 ? 0.16 : 0), 0.04, gain, { attack: 0.008, hold: false }); }
  tom(t, f, gain) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.36);
  }
  snare(t, gain = 1) { this.brush(t, 2.4 * gain); this.voice('triangle', 190, t, 0.09, 0.12 * gain, { attack: 0.002, hold: false, out: this.dry }); }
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
  bass(midi, t, dur, gain = 0.32) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = midiHz(midi);
    f.type = 'lowpass'; f.frequency.value = 600;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.setTargetAtTime(0, t + dur * 0.6, 0.08);
    o.connect(f).connect(g).connect(this.dry);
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
    o.connect(g).connect(this.dry);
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
