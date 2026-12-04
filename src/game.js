// 농장 게임 로직 (서버 권한). 상태는 data/save.json 에 저장된다.
import fs from 'node:fs';
import path from 'node:path';

export const CROPS = [
  { id: 'carrot',     name: '당근',   emoji: '🥕', level: 1, cost: { water: 4,   sun: 6 },   grow: 60,   sell: 12,   fert: 1 },
  { id: 'tomato',     name: '토마토', emoji: '🍅', level: 2, cost: { water: 10,  sun: 15 },  grow: 180,  sell: 40,   fert: 1 },
  { id: 'corn',       name: '옥수수', emoji: '🌽', level: 3, cost: { water: 22,  sun: 30 },  grow: 420,  sell: 100,  fert: 2 },
  { id: 'strawberry', name: '딸기',   emoji: '🍓', level: 4, cost: { water: 40,  sun: 60 },  grow: 900,  sell: 240,  fert: 2 },
  { id: 'pumpkin',    name: '호박',   emoji: '🎃', level: 5, cost: { water: 80,  sun: 120 }, grow: 1800, sell: 560,  fert: 3 },
  { id: 'watermelon', name: '수박',   emoji: '🍉', level: 6, cost: { water: 150, sun: 240 }, grow: 3600, sell: 1300, fert: 4 },
];
const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// 누적 판매 코인 기준 농장 레벨
export const LEVELS = [0, 80, 500, 2000, 7000, 20000, 60000, 150000];

export const UPGRADES = [
  { id: 'plots',       name: '밭 확장',       emoji: '🟫', desc: '밭 +2칸',                      max: 6,  cost: (n) => Math.round(60 * 2.2 ** n) },
  { id: 'sprinkler',   name: '스프링클러',    emoji: '🚿', desc: '성장 속도 +15%',               max: 10, cost: (n) => Math.round(120 * 1.9 ** n) },
  { id: 'solar',       name: '태양광 패널',   emoji: '🔆', desc: '☀️ 수집량 +20%',               max: 10, cost: (n) => Math.round(150 * 1.9 ** n) },
  { id: 'reservoir',   name: '저수지',        emoji: '🛢️', desc: '💧 수집량 +20%',               max: 10, cost: (n) => Math.round(150 * 1.9 ** n) },
  { id: 'autoHarvest', name: '자동 수확기',   emoji: '🤖', desc: '다 자란 작물을 자동 수확',     max: 1,  cost: () => 600 },
  { id: 'autoPlant',   name: '자동 파종기',   emoji: '🌱', desc: '수확한 자리에 같은 작물 재파종', max: 1,  cost: () => 1500 },
];
const UPGRADE = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

const BASE_PLOTS = 4;
const BOOST_WINDOW_MS = 60_000; // 마지막 Claude 활동 후 이 시간 동안 성장 x2
const OFFLINE_CAP_S = 12 * 3600;
const RAIN_WATER_PER_S = 0.15; // 비 오는 동안 초당 💧 (저수지 보너스 적용) → 30분 비 ≈ 270
const WEATHER_SLOT_MS = 30 * 60_000;
const RAIN_CHANCE = 0.2;

// 클라이언트(scene.js)와 같은 해시 → 같은 시간대엔 서버·화면 날씨가 일치
function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function isRaining(now = Date.now()) {
  return hash(Math.floor(now / WEATHER_SLOT_MS), 7, 99) < RAIN_CHANCE;
}

// Claude 토큰 → 자원 환산
export function usageToResources(u, upgrades) {
  return {
    sun: (u.output / 40) * (1 + 0.2 * upgrades.solar),
    water: (u.cacheRead / 4000 + u.input / 200 + u.toolUses * 0.5) * (1 + 0.2 * upgrades.reservoir),
    fert: u.cacheWrite / 8000,
  };
}

function freshState() {
  return {
    version: 1,
    coins: 0,
    res: { sun: 30, water: 20, fert: 2 },
    lifetime: { coins: 0, harvests: 0, messages: 0, tokens: 0, sun: 0, water: 0, fert: 0 },
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
    plots: Array.from({ length: BASE_PLOTS }, () => emptyPlot()),
    lastTick: Date.now(),
    lastActivity: 0,
    log: [],
  };
}

function emptyPlot(last = null) {
  return { crop: null, progress: 0, last };
}

export class Game {
  constructor(file) {
    this.file = file;
    this.state = this.load();
  }

  load() {
    let s = freshState();
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      s = { ...s, ...saved, upgrades: { ...s.upgrades, ...saved.upgrades } };
    } catch {}
    // 서버가 꺼져 있던 동안의 성장 (부스트 없이, 최대 12시간)
    const offline = Math.min((Date.now() - s.lastTick) / 1000, OFFLINE_CAP_S);
    this.state = s;
    // 시계가 거꾸로 가서 음수가 된 성장값 복구
    for (const p of s.plots) if (p.crop && !(p.progress >= 0)) p.progress = 0;
    if (offline > 0) this.advance(offline, false);
    if (offline > 60) {
      this.addLog(`🌙 오프라인 ${fmtDuration(offline)} 동안 작물이 자랐어요`);
    }
    s.lastTick = Date.now();
    return s;
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.state));
    fs.renameSync(tmp, this.file);
  }

  get level() {
    let lv = 1;
    LEVELS.forEach((need, i) => {
      if (this.state.lifetime.coins >= need) lv = i + 1;
    });
    return lv;
  }

  get boosted() {
    return Date.now() - this.state.lastActivity < BOOST_WINDOW_MS;
  }

  get rainWater() {
    return RAIN_WATER_PER_S * (1 + 0.2 * this.state.upgrades.reservoir);
  }

  get growthSpeed() {
    return (1 + 0.15 * this.state.upgrades.sprinkler) * (this.boosted ? 2 : 1);
  }

  addLog(text) {
    this.state.log.unshift({ at: Date.now(), text });
    this.state.log.length = Math.min(this.state.log.length, 40);
  }

  // ---- 실시간 수집 ----
  onUsage(u) {
    const s = this.state;
    const gain = usageToResources(u, s.upgrades);
    for (const k of Object.keys(gain)) {
      s.res[k] += gain[k];
      s.lifetime[k] += gain[k];
    }
    s.lifetime.messages += 1;
    s.lifetime.tokens += u.input + u.output + u.cacheRead + u.cacheWrite;
    s.lastActivity = u.at;
    return gain;
  }

  // ---- 시간 진행 ----
  tick() {
    const now = Date.now();
    // 시스템 시계가 뒤로 돌아가면 dt 가 음수 → 작물이 거꾸로 자라지 않게 0 으로
    const dt = Math.min(OFFLINE_CAP_S, Math.max(0, (now - this.state.lastTick) / 1000));
    this.state.lastTick = now;
    this.advance(dt, true);
    if (isRaining(now)) {
      const w = dt * this.rainWater;
      this.state.res.water += w;
      this.state.lifetime.water += w;
    }
  }

  advance(dt, live) {
    const s = this.state;
    const speed = live ? this.growthSpeed : 1 + 0.15 * s.upgrades.sprinkler;
    s.plots.forEach((p, i) => {
      if (!p.crop) return;
      p.progress = Math.min(CROP[p.crop].grow, p.progress + dt * speed);
      if (p.progress >= CROP[p.crop].grow && s.upgrades.autoHarvest) {
        this.harvest(i, true);
      }
    });
  }

  // ---- 플레이어 행동 ----
  act(action) {
    switch (action.type) {
      case 'plant': return this.plant(action.plot, action.crop);
      case 'harvest': return this.harvest(action.plot);
      case 'harvestAll': return this.harvestAll();
      case 'fertilize': return this.fertilize(action.plot);
      case 'upgrade': return this.upgrade(action.id);
      case 'reset':
        this.state = freshState();
        return { ok: true };
      default: return { ok: false, error: '알 수 없는 행동' };
    }
  }

  plant(i, cropId, silent = false) {
    const s = this.state;
    const p = s.plots[i];
    const c = CROP[cropId];
    if (!p || !c) return { ok: false, error: '잘못된 요청' };
    if (p.crop) return { ok: false, error: '이미 작물이 있어요' };
    if (c.level > this.level) return { ok: false, error: `레벨 ${c.level} 필요` };
    for (const [k, v] of Object.entries(c.cost)) {
      if (s.res[k] < v) return { ok: false, error: `${k === 'sun' ? '☀️ 햇빛' : '💧 물'}이 부족해요 — Claude 를 더 써보세요!` };
    }
    for (const [k, v] of Object.entries(c.cost)) s.res[k] -= v;
    s.plots[i] = { crop: cropId, progress: 0, last: cropId };
    if (!silent) this.addLog(`${c.emoji} ${c.name} 심음`);
    return { ok: true };
  }

  harvest(i, auto = false) {
    const s = this.state;
    const p = s.plots[i];
    if (!p || !p.crop) return { ok: false, error: '빈 밭이에요' };
    const c = CROP[p.crop];
    if (p.progress < c.grow) return { ok: false, error: '아직 자라는 중이에요' };
    s.coins += c.sell;
    s.lifetime.coins += c.sell;
    s.lifetime.harvests += 1;
    const before = this.level;
    s.plots[i] = emptyPlot(c.id);
    this.addLog(`${auto ? '🤖 ' : ''}${c.emoji} ${c.name} 수확 +${c.sell}🪙`);
    if (this.level > before) this.addLog(`🎉 농장 레벨 ${this.level} 달성!`);
    if (s.upgrades.autoPlant) this.plant(i, c.id, true);
    return { ok: true };
  }

  harvestAll() {
    let n = 0;
    this.state.plots.forEach((p, i) => {
      if (p.crop && p.progress >= CROP[p.crop].grow) {
        this.harvest(i);
        n++;
      }
    });
    return n ? { ok: true } : { ok: false, error: '수확할 작물이 없어요' };
  }

  fertilize(i) {
    const s = this.state;
    const p = s.plots[i];
    if (!p || !p.crop) return { ok: false, error: '빈 밭이에요' };
    const c = CROP[p.crop];
    if (p.progress >= c.grow) return { ok: false, error: '이미 다 자랐어요' };
    if (s.res.fert < c.fert) return { ok: false, error: `🧪 비료 ${c.fert}개 필요` };
    s.res.fert -= c.fert;
    p.progress = Math.min(c.grow, p.progress + c.grow * 0.5);
    this.addLog(`🧪 ${c.name}에 비료 (성장 +50%)`);
    return { ok: true };
  }

  upgrade(id) {
    const s = this.state;
    const u = UPGRADE[id];
    if (!u) return { ok: false, error: '잘못된 업그레이드' };
    const lv = s.upgrades[id];
    if (lv >= u.max) return { ok: false, error: '최대 레벨이에요' };
    const cost = u.cost(lv);
    if (s.coins < cost) return { ok: false, error: '🪙 코인이 부족해요' };
    s.coins -= cost;
    s.upgrades[id] = lv + 1;
    if (id === 'plots') s.plots.push(emptyPlot(), emptyPlot());
    this.addLog(`${u.emoji} ${u.name} Lv.${lv + 1}`);
    return { ok: true };
  }

  // 클라이언트로 보낼 스냅샷
  view() {
    const s = this.state;
    return {
      coins: s.coins,
      res: s.res,
      lifetime: s.lifetime,
      level: this.level,
      nextLevel: LEVELS[this.level] ?? null,
      boosted: this.boosted,
      speed: this.growthSpeed,
      weather: isRaining() ? 'rain' : 'clear',
      rainWater: this.rainWater,
      plots: s.plots,
      upgrades: UPGRADES.map((u) => ({
        id: u.id, name: u.name, emoji: u.emoji, desc: u.desc, max: u.max,
        level: s.upgrades[u.id],
        cost: s.upgrades[u.id] < u.max ? u.cost(s.upgrades[u.id]) : null,
      })),
      crops: CROPS,
      log: s.log,
    };
  }
}

function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? `${h}시간 ${m}분` : `${m}분`;
}
