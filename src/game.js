// 농장 게임 로직 (서버 권한). 상태는 ~/.ai-farm/save.json 에 저장된다.
import fs from 'node:fs';
import path from 'node:path';
import { ACHIEVEMENTS, DAYS_KEPT, localDay, snapshot, dayDelta, streak, rewardText } from './records.js';
import { t, msg } from '../public/i18n.js';
import { SEASONS, seasonOfDate, SNOWMAN_KINDS, snowmanKind } from '../public/season.js';

// 화면에 보일 문장: 원문(한국어)이 키. 일지·오류는 { k, v } 도 함께 보내 화면이 고른 언어로 보여 준다 (public/i18n.js)
const ko = (k, v) => t(k, v, 'ko');
const fail = (k, v) => ({ ok: false, error: ko(k, v), msg: msg(k, v) });

// ---- 저장 버전 ----
// 저장 구조를 바꾸면: SAVE_VERSION 을 1 올리고, MIGRATIONS 에 "이전 버전 → 새 버전" 함수를 하나 추가한다.
// 예전 함수는 지우거나 고치지 않는다 (아주 오래된 저장도 차례로 올라와야 하므로).
// test/fixtures/ 에 새 버전 저장 샘플을 하나 남기고 `npm test` 로 확인한다.
export const SAVE_VERSION = 23;
export const BACKUP_DAYS = 7; // 하루 백업(save.day-날짜.json)을 며칠치 남길지

// MIGRATIONS[n]: 버전 n 저장 → 버전 n+1. 저장 객체를 그 자리에서 고친다.
// 이 함수들은 지금 코드의 상수(START_DECOR 등)가 아니라 그 시점의 값에 기대야 안전하지만,
// 아직은 배치가 바뀐 적이 없어 상수를 그대로 쓴다.
export const MIGRATIONS = {
  // v1 → v2: 흩어져 있던 기본값 채우기를 한곳으로. 꾸미기·건물·밭·땅·벌목 칸, 예전 배치(layoutVer<2) 옮기기
  1(s) {
    if (!Array.isArray(s.decor)) s.decor = START_DECOR.filter((d) => d.id !== 'scarecrow').map((d) => ({ ...d }));
    if (!s.inventory || typeof s.inventory !== 'object') s.inventory = {};
    s.nextUid ||= 1;
    for (const d of s.decor) {
      d.uid ||= s.nextUid++;
      d.flip = !!d.flip;
    }
    s.buildings = { ...structuredClone(V2_START_BUILDINGS), ...s.buildings }; // v2 까지는 네 건물이 처음부터 있었음
    if (!Array.isArray(s.fields) || !s.fields.length) s.fields = structuredClone(START_FIELDS);
    if (!s.ground) { s.ground = startGround(); s.groundVer = 1; }
    if (!s.cleared || typeof s.cleared !== 'object') s.cleared = {};
    if ((s.layoutVer || 0) < 2) {
      if (!s.decor.some((d) => d.id === 'scarecrow')) s.decor.push({ id: 'scarecrow', i: 16, j: 11, flip: false, uid: s.nextUid++ });
      // 이미 산 햇빛 온실(예전 태양광 패널): 예전 자리에 그대로
      for (const p of SOLAR_SPOTS.slice(0, s.upgrades?.solar || 0)) {
        if (s.decor.some((d) => d.i === p.i && d.j === p.j)) s.inventory.solar = (s.inventory.solar || 0) + 1;
        else s.decor.push({ id: 'solar', i: p.i, j: p.j, flip: false, uid: s.nextUid++ });
      }
      s.layoutVer = 2;
    }
  },
  // v2 → v3: 창고·마을회관이 '지어서 쓰는 효과 건물'이 됨. 이미 있던 건물은 그대로 두고 Lv.1 효과를 줌
  2(s) {
    s.upgrades ||= {};
    for (const id of ['barn', 'hall']) if (s.buildings?.[id] && !s.upgrades[id]) s.upgrades[id] = 1;
  },
  // v3 → v4: 반려동물 애정도·선물 (집 장식 uid → 기록)
  3(s) {
    if (!s.pets || typeof s.pets !== 'object' || Array.isArray(s.pets)) s.pets = {};
  },
  // v4 → v5: 창고 재고 + 주문 게시판 (첫 주문은 바로 붙음)
  4(s) {
    if (!s.stock || typeof s.stock !== 'object' || Array.isArray(s.stock)) s.stock = {};
    if (!Array.isArray(s.orders)) s.orders = [];
    if (typeof s.orderAcc !== 'number') s.orderAcc = 1;
    if (typeof s.nextOrder !== 'number') s.nextOrder = 1;
  },
  // v5 → v6: 주문 게시판이 꾸미기 장식이 됨 (놓아야 의뢰가 들어옴). 창고가 있던 농장엔 게시판 하나를 인벤토리에 넣어 줌
  5(s) {
    s.inventory ||= {};
    const has = (s.decor || []).some((d) => d.id === 'order-board') || s.inventory['order-board'] > 0;
    if (s.buildings?.barn && !has) {
      s.inventory['order-board'] = 1;
      (s.log ||= []).unshift({ at: Date.now(), text: '📋 주문 게시판이 꾸미기 › ✨ 효과에 들어왔어요 — 원하는 곳에 놓으면 마을 의뢰가 들어와요' });
    }
  },
  // v6 → v7: 그림일기(하루 기록)·업적. 이미 이룬 업적은 첫 확인 때 보상 없이 조용히 해금 (achSilent)
  6(s) {
    s.lifetime ||= {};
    for (const k of ['commits', 'pushes', 'testsPassed', 'testsFailed', 'orders', 'pats', 'workSec', 'nightSec', 'maxCrew']) if (typeof s.lifetime[k] !== 'number') s.lifetime[k] = 0;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const keys = ['messages', 'tokens', 'commits', 'pushes', 'testsPassed', 'testsFailed', 'workSec', 'harvests', 'coins', 'orders', 'pats'];
    s.today = { day, start: Object.fromEntries(keys.map((k) => [k, s.lifetime[k] || 0])), projects: {}, crops: {}, ach: [], first: 0, last: 0 };
    s.days = [];
    s.achievements = {};
    s.achSilent = true;
  },
  // v8: 일지 한 줄이 번역할 원문 키(k)·값(v)을 함께 가짐. 예전 줄은 한국어 text 만 있으니 그대로 둠 (화면이 원문으로 보여 줌)
  7(s) {
    s.log = Array.isArray(s.log) ? s.log.filter((l) => l && typeof l.text === 'string') : [];
  },
  // v9: 알아서 심기 모드 (처음엔 꺼짐 — 예전처럼 칸마다 기억한 작물을 심음) + 다음 작물 예약(pin)을 따로 기억.
  // 자라는 작물과 기억한 작물이 다른 칸 = 아직 심지 않은 예약 → pin 으로 옮겨 둠 (알아서 심기를 켜도 한 번은 예약대로)
  8(s) {
    s.autoPick = false;
    for (const p of s.plots || []) if (p && p.crop && p.last && p.last !== p.crop) p.pin = p.last;
  },
  // v10: 알아서 심기가 농장 전체 스위치에서 밭 칸마다(p.auto)로 바뀜. 전체를 켜 두었던 농장은 모든 칸을 켬
  9(s) {
    if (s.autoPick) for (const p of s.plots || []) if (p) p.auto = true;
    delete s.autoPick;
  },
  // v11: 떠돌이 상인 (지금 와 있는 상인, 다음에 올 시각)
  10(s) {
    s.merchant = null;
    s.nextMerchantAt = 0;
  },
  // v12: 소원 우물로 정한 날씨 ({ weather, until, next })
  11(s) {
    s.wish = null;
  },
  // v12 → v13: 반려동물 기록에 이름(하트 4개부터 지어 줌)과 하트 5개 능력의 쌓인 시간
  12(s) {
    for (const r of Object.values(s.pets || {})) {
      r.name ??= null;
      r.skillAcc ??= 0;
    }
  },
  // v13 → v14: 소원 우물로 정한 계절 ({ season, until })
  13(s) {
    s.seasonWish ??= null;
  },
  // v14 → v15: 겨울 눈사람 ({ i, j, at, look, melted })
  14(s) {
    s.snowmen ??= [];
  },
  // v15 → v16: 눈사람 도감 (만들어 본 종류 → 처음 만든 시각). 이미 만든 눈사람은 도감에 넣음
  15(s) {
    s.snowmenSeen ??= {};
    for (const m of s.snowmen || []) s.snowmenSeen[snowmanKind(m.look).id] ??= m.at || Date.now();
  },
  // v16 → v17: 밤샘 기록 (그날 밤 Claude 와 일한 초). 화면이 집 창문 불을 하나씩 켬
  16(s) {
    s.lateNight ??= { night: '', sec: 0 };
  },
  // v17 → v18: 칸마다 자동 파종 멈춤 표시 plots[].hold (없으면 예전처럼 자동 파종). 고칠 값은 없음
  17(s) {
    for (const p of s.plots || []) if (p && p.hold !== true) delete p.hold;
  },
  // v18 → v19: 브라우저로 화면 확인한 횟수 (lifetime.browserChecks, 하루 기록에도)
  18(s) {
    (s.lifetime ||= {}).browserChecks ??= 0;
    if (s.today?.start) s.today.start.browserChecks ??= s.lifetime.browserChecks;
  },
  // v19 → v20: OpenAI Codex 몫 응답·토큰 (lifetime.codexMessages·codexTokens, 하루 기록에도). 예전 사용량은 모두 Claude
  19(s) {
    (s.lifetime ||= {}).codexMessages ??= 0;
    s.lifetime.codexTokens ??= 0;
    if (s.today?.start) { s.today.start.codexMessages ??= s.lifetime.codexMessages; s.today.start.codexTokens ??= s.lifetime.codexTokens; }
  },
  // v20 → v21: 상인이 '볼 때까지' 기다림 (merchant.seen). 이미 와 있던 상인은 본 것으로 (남은 시간 그대로)
  20(s) {
    if (s.merchant && s.merchant.seen === undefined) s.merchant.seen = s.merchant.arrived || Date.now();
  },
  // v21 → v22: 공방 잠깐 멈춤 (공방 id → true). 멈춘 동안 재료가 창고에 쌓임. 예전 저장은 모두 일하는 중
  // 소 목장·닭장 업그레이드 upgrades.cowPen·coop (없으면 0 = 예전 속도)
  21(s) {
    s.paused ??= {};
    (s.upgrades ||= {}).cowPen ??= 0;
    s.upgrades.coop ??= 0;
  },
  // v22 → v23: 목장·닭장 레벨을 상점(모두 함께)에서 건물마다(decor[].lv)로. 올려 둔 레벨은 놓인 건물 모두에 그대로
  22(s) {
    const lv = { 'cow-pen': s.upgrades?.cowPen || 0, 'chicken-coop': s.upgrades?.coop || 0 };
    for (const d of s.decor || []) if (lv[d.id]) d.lv = lv[d.id];
    if (s.upgrades) { delete s.upgrades.cowPen; delete s.upgrades.coop; }
  },
};
// v2 까지의 시작 건물 (마이그레이션 1 전용 — 지금 시작 건물이 바뀌어도 이 값은 그대로)
const V2_START_BUILDINGS = { house: { i: 8, j: 14 }, barn: { i: 14, j: 5.8 }, hall: { i: 23.6, j: 13.9 }, stall: { i: 12.4, j: 15.4 } };

// 지금 코드보다 새 버전에서 만든 저장. 덮어쓰면 모르는 내용이 사라지므로 서버를 띄우지 않는다
export class SaveTooNewError extends Error {
  constructor(found) {
    super(`저장(${found})이 이 프로그램(v${SAVE_VERSION})보다 새 버전에서 만들어졌어요. 최신 버전으로 업데이트해 주세요.`);
    this.found = found;
  }
}

// 저장 객체를 지금 버전까지 올린다. 반환: 원래 버전
export function migrateSave(s) {
  const from = Number.isInteger(s.version) ? s.version : 1; // version 이 없던 아주 예전 저장 = 1
  if (from > SAVE_VERSION) throw new SaveTooNewError(`v${from}`);
  for (let v = from; v < SAVE_VERSION; v++) {
    if (!MIGRATIONS[v]) throw new Error(`v${v} → v${v + 1} 마이그레이션이 없어요`);
    MIGRATIONS[v](s);
    s.version = v + 1;
  }
  return from;
}

export const CROPS = [
  // 씨앗값: 물이 햇빛보다 훨씬 많이 들어오므로(캐시 읽기 토큰) 물을 더 쓰고 햇빛은 덜 쓴다
  { id: 'carrot',     name: '당근',   emoji: '🥕', level: 1, cost: { water: 6,   sun: 4 },   grow: 60,   sell: 12,   fert: 1 },
  { id: 'tomato',     name: '토마토', emoji: '🍅', level: 2, cost: { water: 15,  sun: 10 },  grow: 180,  sell: 40,   fert: 1 },
  { id: 'corn',       name: '옥수수', emoji: '🌽', level: 3, cost: { water: 30,  sun: 22 },  grow: 420,  sell: 100,  fert: 2 },
  { id: 'strawberry', name: '딸기',   emoji: '🍓', level: 4, cost: { water: 60,  sun: 40 },  grow: 900,  sell: 240,  fert: 2 },
  { id: 'pumpkin',    name: '호박',   emoji: '🎃', level: 5, cost: { water: 120, sun: 80 },  grow: 1800, sell: 560,  fert: 3 },
  { id: 'watermelon', name: '수박',   emoji: '🍉', level: 6, cost: { water: 240, sun: 150 }, grow: 3600, sell: 1300, fert: 4 },
  { id: 'blueberry',  name: '블루베리', emoji: '🫐', level: 9, cost: { water: 480, sun: 300 }, grow: 5400, sell: 2600, fert: 5 },
];
const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));
// 창고에 쌓이는 작물 말고 다른 물건: 소 목장 우유 (창고가 있으면 쌓이고, 없거나 가득 차면 바로 팔림)
// 공방(잼·치즈·빵)은 창고의 이 물건들을 재료로 씀. 창고·주문·판매는 ITEM 으로 값과 이름을 찾는다
export const GOODS = [
  { id: 'milk', name: '우유', emoji: '🥛', sell: 150, from: 'cow-pen' },
];
const ITEM = { ...CROP, ...Object.fromEntries(GOODS.map((g) => [g.id, g])) };

// 누적 판매 코인 기준 농장 레벨
// 창고: 비료 한 번에 앞당기는 성장 = 50% + Lv × 6%p (100% 면 비료 한 번에 다 자람 — 그 위로는 안 오름)
// 마을회관: 오프라인 성장 한도 = 12시간 + Lv × 6시간 (최대 72시간 — 며칠씩 꺼 둔 뒤 한꺼번에 쏟아지지 않게)
export const FERT_BASE = 0.5, BARN_FERT_PER_LV = 0.06, FERT_MAX = 1, HALL_HOURS_PER_LV = 6, OFFLINE_MAX_H = 72;
// 창고 재고: 창고가 있으면 수확물이 바로 팔리지 않고 쌓임. 넘치면 넘친 만큼 바로 판매
// 보관 한도는 레벨마다 크게 늘어남 (밭이 수십 칸으로 늘면 수확량도 커서). Lv.7 까지는 표, 그 위로는 레벨마다 1.5배
export const STOCK_CAPS = [200, 500, 1000, 2000, 3500, 5500, 8000];
export const stockCapAt = (lv) => {
  const n = Math.max(1, lv);
  return n <= STOCK_CAPS.length ? STOCK_CAPS[n - 1] : Math.round((STOCK_CAPS.at(-1) * 1.5 ** (n - STOCK_CAPS.length)) / 500) * 500;
};
export const STOCK_PER_LV = STOCK_CAPS[0]; // Lv.1 한도 (예전 이름 그대로)
// 주문 게시판: 빈자리가 있으면 15분마다 주문이 붙고 3~8시간 뒤 떨어짐. 납품하면 판매가 × (1.5 + 0.1 × 마을회관 Lv)
export const ORDER_EVERY_S = 15 * 60;
export const ORDER_LIFE_H = [3, 8];
export const ORDER_MULT = 1.5, ORDER_MULT_PER_HALL = 0.1;
// 마을회관 Lv 마다 늘어나는 주문 자리: 이 레벨들에서 +1 (기본 1, 최대 6)
export const ORDER_SLOT_AT = [1, 3, 5, 8, 12];
export const orderSlotsAt = (hall) => 1 + ORDER_SLOT_AT.filter((n) => hall >= n).length;
export const fertPowerAt = (barn) => Math.min(FERT_MAX, FERT_BASE + barn * BARN_FERT_PER_LV);
export const offlineHoursAt = (hall) => Math.min(OFFLINE_MAX_H, 12 + hall * HALL_HOURS_PER_LV);
const fmtN = (n) => n.toLocaleString('en-US');
// 새 밭 구획: 처음에 3개(처음 밭 포함 4구획), 이 농장 레벨들에서 하나씩 더 → 처음 밭 포함 최대 10구획.
// 구획마다 밭 확장 값이 4배씩 비싸지므로(구획 7~10: 약 2,400만·9,600만·3.9억·15억) 레벨 문턱(Lv.20 3,500만 → Lv.32 45억)과 맞춤
export const FIELD_UNLOCK = [10, 16, 20, 24, 28, 32];
export const FIELD_START = 3;
// Lv.1~8 은 빨리, Lv.9 부터는 한 레벨에 약 1.5배 (많이 쓰는 날 하루 40~60만 코인 기준으로 Lv.20 까지 약 석 달)
// 레벨 끝은 없음: Lv.20 위로는 표 대신 levelNeed 가 계속 1.5배씩 (유효숫자 3자리로 반올림)
export const LEVELS = [0, 80, 500, 2000, 7000, 20000, 60000, 150000, 400e3, 600e3, 900e3, 1.35e6, 2e6, 3e6, 4.5e6, 6.8e6, 10e6, 15e6, 23e6, 35e6];
const round3 = (x) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 2); return Math.round(x / k) * k; };
// n 레벨이 되는 데 필요한 누적 코인
export const levelNeed = (n) => (n <= LEVELS.length ? LEVELS[Math.max(1, n) - 1] : round3(LEVELS.at(-1) * 1.5 ** (n - LEVELS.length)));
// 업그레이드 값: 예전 한도(knee)까지는 원래 배율, 그 위로는 농장 레벨 곡선(1.5배)에 가까운 배율 — 레벨 하나 오를 때 하나쯤 올릴 수 있게
const costCurve = (base, r, knee, r2) => (n) => Math.round(base * r ** Math.min(n, knee) * r2 ** Math.max(0, n - knee));

export const UPGRADES = [
  // 밭 확장: 구획마다 6레벨(4칸 → 16칸). 새 구획의 확장은 앞 구획보다 4배씩 비쌈
  { id: 'plots',       name: '밭 확장',       emoji: '🟫', desc: '밭 +2칸',                      max: 6,  cost: (n) => Math.round(60 * 2.2 ** (n % 6) * 4 ** Math.floor(n / 6)) },
  // max: Infinity 는 끝없이 올릴 수 있는 것 (샌드박스). 값이 점점 비싸지는 것이 유일한 한도
  { id: 'field',       name: '새 밭 구획',    emoji: '🌾', desc: '4×4 밭 한 구획 — 🔨 꾸미기에서 놓기 (처음 밭 포함 최대 10구획)', max: FIELD_START + FIELD_UNLOCK.length, cost: costCurve(8000, 3.5, 5, 2) },
  { id: 'sprinkler',   name: '스프링클러',    emoji: '🚿', desc: '성장 속도 +15%',               max: Infinity, cost: costCurve(120, 1.9, 20, 1.5) },
  { id: 'solar',       name: '햇빛 온실',     emoji: '🪴', desc: '☀️ 수집량 +20%',               max: Infinity, cost: costCurve(150, 1.9, 20, 1.5) },
  { id: 'reservoir',   name: '저수지',        emoji: '🛢️', desc: '💧 수집량 +20%',               max: Infinity, cost: costCurve(150, 1.9, 20, 1.5) },
  // 일꾼(일하는 Claude 세션)이 없을 때도 농장이 돌게 하는 장비. 일꾼이 있으면 일꾼이 직접 한다
  { id: 'autoHarvest', name: '자동 수확기',   emoji: '🤖', desc: '일꾼이 없어도 다 자란 작물을 바로 수확', max: 1,  cost: () => 600 },
  { id: 'autoPlant',   name: '자동 파종기',   emoji: '🌱', desc: '일꾼이 없어도 빈 밭에 바로 파종 (자원이 모이면 다시 시도)', max: 1,  cost: () => 1500 },
  // 효과 건물: 꾸미기에서 지으면 Lv.1, 상점에서 끝없이 (짓기 전엔 못 올림). 설명은 지금 → 다음 레벨 값만 (상점 줄이 넘치지 않게)
  { id: 'barn',        name: '창고',          emoji: '🏚️',
    desc: (lv) => {
      const f = (n) => Math.round(fertPowerAt(n) * 100);
      return f(lv) < f(lv + 1)
        ? msg('📦 보관 {a}→{b}개 · 🧪 비료 성장 {f}→{g}%', { a: fmtN(stockCapAt(lv)), b: fmtN(stockCapAt(lv + 1)), f: f(lv), g: f(lv + 1) })
        : msg('📦 보관 {a}→{b}개 · 🧪 비료 한 번에 다 자람', { a: fmtN(stockCapAt(lv)), b: fmtN(stockCapAt(lv + 1)) });
    }, max: Infinity, cost: costCurve(1200, 2.2, 7, 1.6) },
  { id: 'hall',        name: '마을회관',     emoji: '🏛️',
    desc: (lv) => {
      const h = (n) => offlineHoursAt(n), m = (n) => (ORDER_MULT + ORDER_MULT_PER_HALL * n).toFixed(1), slots = orderSlotsAt(lv + 1) - orderSlotsAt(lv);
      const v = { a: h(lv), b: h(lv + 1), c: m(lv), d: m(lv + 1) };
      if (h(lv) < h(lv + 1)) return slots ? msg('🌙 꺼 둔 동안 성장 {a}→{b}시간 · 📋 주문 보상 ×{c}→×{d}, 자리 +1', v) : msg('🌙 꺼 둔 동안 성장 {a}→{b}시간 · 📋 주문 보상 ×{c}→×{d}', v);
      return slots ? msg('🌙 꺼 둔 동안 성장 {a}시간 · 📋 주문 보상 ×{c}→×{d}, 자리 +1', v) : msg('🌙 꺼 둔 동안 성장 {a}시간 · 📋 주문 보상 ×{c}→×{d}', v);
    }, max: Infinity, cost: costCurve(2000, 2.2, 7, 1.6) },
];
// 효과 건물 (꾸미기에서 사서 짓기). 지으면 같은 id 의 업그레이드가 Lv.1 이 된다
export const BUILDINGS = [
  { id: 'barn', name: '창고', cost: 2500, perk: msg('📦 수확물 보관 {n}개부터 (상점에서 Lv↑) + 주문 게시판 · 🧪 비료 효과 +{p}%p/Lv', { n: STOCK_PER_LV, p: BARN_FERT_PER_LV * 100 }), short: '📦 보관' },
  { id: 'hall', name: '마을회관', cost: 4000, perk: msg('🌙 오프라인 성장 +{h}시간/Lv', { h: HALL_HOURS_PER_LV }), short: `🌙 +${HALL_HOURS_PER_LV}h` },
];
const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
const UPGRADE = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
// 요청에서 온 id 로 표를 찾을 때: '__proto__' 같은 상속 키는 없는 것으로 친다
const own = (table, key) => (typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : undefined);
const isIndex = (n, arr) => Number.isInteger(n) && n >= 0 && n < arr.length;

// 꾸미기: 코인으로 사서 인벤토리에 두고, 꾸미기 모드에서 타일 한 칸에 하나씩 놓는다
// 닭장: 맵에 놓인 닭장 하나당 이 시간마다 비료 1 (서버를 꺼 둔 동안도 최대 12시간까지)
export const COOP_FERT_EVERY_S = 120;
// 요정의 집(상인 전용 희귀품): 집마다 FAIRY_EVERY_S 초에 한 번 요정이 자라는 밭 하나를 돌봄.
// 물 주기와 비료 주기를 번갈아 하며 그 작물 성장 시간의 FAIRY_WATER / FAIRY_FERT 만큼 자라게 함 (비료는 들지 않음)
export const FAIRY_EVERY_S = 45;
export const FAIRY_WATER = 0.15;
export const FAIRY_FERT = 0.25;
// 여왕 요정: 요정의 집을 받을 때 이 확률로 여왕 요정의 집. 물은 일반 요정의 2배,
// 비료 차례엔 '여왕의 축복'으로 그 밭과 둘레(한 칸 안) 자라는 밭 모두에 FAIRY_FERT
export const FAIRY_QUEEN_CHANCE = 0.05;
export const FAIRY_HOUSES = ['fairy-house', 'fairy-house-queen'];
// 벌통: 벌통 중심에서 HIVE_RANGE 칸 안의 밭 칸은 꽃가루받이로 성장 +HIVE_BONUS (벌통 여러 개면 겹쳐서 최대 HIVE_MAX)
export const HIVE_RANGE = 3, HIVE_BONUS = 0.2, HIVE_MAX = 0.4;
// 풍차: 💧 물 수집 +15% (처음 2대까지), 소 목장: 🥛 우유를 팔아 🪙 (목장마다 3분에 한 번)
export const MILL_WATER = 0.15, MILL_MAX = 2;
// 해바라기 화단: 개수 한도 없이 모두 효과를 내지만, 많을수록 하나가 보태는 몫이 로그처럼 줄어듦
//   ☀️ +SUNFLOWER_K × ln(1 + 개수 / SUNFLOWER_S) → 1개 +13%, 4개 +40%, 12개 +79%, 29개 +120%, 100개 +186%
//   (예전엔 +5% × 4개까지. 작물이 물의 ⅔쯤 햇빛을 써서 햇빛이 늘 먼저 바닥나 키움)
export const SUNFLOWER_K = 0.57, SUNFLOWER_S = 4;
// 상단 햇빛·물 내역의 '최근 n분 들어옴·씀' 창 길이(분)
export const FLOW_MIN = 60;
export const sunflowerSun = (n) => (n > 0 ? SUNFLOWER_K * Math.log(1 + n / SUNFLOWER_S) : 0);
// 수정 정원(상인 전용 희귀품): 햇빛 수집 +CRYSTAL_SUN, 처음 CRYSTAL_MAX 개까지 (해바라기와 더해짐)
export const CRYSTAL_SUN = 0.25, CRYSTAL_MAX = 2;
// 위 *_MAX 는 처음 한도. 농장 레벨이 FX_CAP_EVERY 만큼 오를 때마다 하나씩 더 효과를 냄 (풍차·수정 정원 Lv.10마다)
export const FX_CAP_BASE = { windmill: MILL_MAX, 'crystal-garden': CRYSTAL_MAX };
export const FX_CAP_EVERY = { windmill: 10, 'crystal-garden': 10 };
export const fxCap = (id, level) => FX_CAP_BASE[id] + Math.floor(Math.max(0, level) / FX_CAP_EVERY[id]);
// 다음으로 한도가 늘어나는 레벨
export const fxCapNextAt = (id, level) => (Math.floor(Math.max(0, level) / FX_CAP_EVERY[id]) + 1) * FX_CAP_EVERY[id];
// 주문에 나오는 우유는 기한 동안 목장이 만들 수 있는 양의 GOODS_ORDER_SHARE 까지
export const GOODS_ORDER_SHARE = 0.5;
export const COW_EVERY_S = 180, COW_COINS = GOODS.find((g) => g.id === 'milk').sell;
// 증축 (목장·닭장을 눌러 그 건물만): 레벨마다 그 건물의 속도 +25%. Lv.3·Lv.6 에 모습이 바뀜 (화면 scene.js DECOR_TIERS)
export const COW_SPEED_PER_LV = 0.25;
export const cowSpeedAt = (lv) => 1 + COW_SPEED_PER_LV * lv;
export const COOP_SPEED_PER_LV = 0.25;
export const coopSpeedAt = (lv) => 1 + COOP_SPEED_PER_LV * lv;
// 증축할 수 있는 장식: 레벨 → 속도 배율, 다음 레벨 값 (건물마다 따로)
export const DECOR_UPGRADES = {
  'cow-pen': { speed: cowSpeedAt, cost: costCurve(3000, 2, 10, 1.5) },
  'chicken-coop': { speed: coopSpeedAt, cost: costCurve(800, 2, 10, 1.5) },
};
// 잼 공방 (Lv.13): 공방마다 JAM_EVERY_S 초에 창고의 딸기·블루베리 하나를 잼으로 → 작물 값의 JAM_MULT 배 코인
export const JAM_EVERY_S = 60, JAM_MULT = 2, JAM_FRUITS = ['blueberry', 'strawberry'];
// 공방: 창고 재고를 재료로 every 초마다 하나씩 → 재료 값의 mult 배 코인. inputs 순서대로(비싼 것 먼저) 씀
// 치즈 공방 (Lv.11): 소 목장 우유 → 치즈, 빵집 (Lv.15): 호박·옥수수 → 빵·파이 (빨리 굽는 대신 배율은 낮게)
// 창고에서 '몫 남기고 팔기': 걸린 주문에 필요한 양 + 공방이 KEEP_WORK_MIN 분 동안 쓸 재료는 남김
export const KEEP_WORK_MIN = 30;
export const WORKSHOPS = {
  'jam-workshop': { every: JAM_EVERY_S, mult: JAM_MULT, inputs: JAM_FRUITS, emoji: '🫙', made: '잼' },
  'cheese-workshop': { every: 60, mult: 3, inputs: ['milk'], emoji: '🧀', made: '치즈' },
  'bakery': { every: 20, mult: 2.5, inputs: ['pumpkin', 'corn'], emoji: '🥖', made: '빵' },
};
const FIELD_N = 4; // 밭 구획 한 변 칸 수 (화면 scene.js 의 FN 과 같음)
// 칸 번호 → 그 칸의 타일 좌표 (화면의 plotIJ 와 같은 규칙)
export function plotTile(fields, n) {
  const f = fields[Math.floor(n / (FIELD_N * FIELD_N))] || fields[0], m = n % (FIELD_N * FIELD_N);
  return { i: f.i + (m % FIELD_N), j: f.j + Math.floor(m / FIELD_N) };
}

// 꾸미기 분류: 꾸미기 줄의 탭이 이 순서로 생긴다. 새 장식은 DECOR 에 cat 하나만 정하면 됨
// (길·도구 탭은 화면 쪽 붓이라 여기엔 없음. 'fx' 탭엔 밭 구획·효과 건물(BUILDINGS)도 함께 나옴)
export const DECOR_CATS = [
  { id: 'fx',      name: '✨ 효과',      desc: '농사를 돕는 건물과 시설 — 사서 맵에 놓으면 효과가 생겨요' },
  { id: 'pets',    name: '🐾 반려동물',  desc: '집을 놓으면 그 집에 맞는 강아지·고양이를 한 마리 입양해요 — 집 근처에서 놀고 밤엔 집 앞에서 자요' },
  { id: 'nature',  name: '🌳 자연',      desc: '나무·덤불·꽃' },
  { id: 'farm',    name: '🪵 농장 소품', desc: '나무통·상자·건초·손수레 같은 농장 살림' },
  { id: 'village', name: '🪑 마을·쉼터', desc: '벤치·우물·모닥불·가로등 같은 마을 시설' },
];
export const DECOR = [
  { id: 'bush',        name: '덤불', cat: 'nature',       cost: 20 },
  { id: 'barrel',      name: '나무통', cat: 'farm',     cost: 30 },
  { id: 'crate',       name: '나무 상자', cat: 'farm',  cost: 30 },
  { id: 'tree-round',  name: '둥근 나무', cat: 'nature',  cost: 60 },
  { id: 'tree-pine',   name: '소나무', cat: 'nature',     cost: 60 },
  { id: 'tree-orange', name: '단풍나무', cat: 'nature',   cost: 120 },
  { id: 'tree-yellow', name: '은행나무', cat: 'nature',   cost: 120 },
  { id: 'campfire',    name: '모닥불', cat: 'village',     cost: 250 },
  { id: 'well',        name: '우물', cat: 'village',       cost: 500 },
  { id: 'bench', name: '벤치', cat: 'village', cost: 80 },
  { id: 'stepping-stones', name: '디딤돌', cat: 'village', cost: 15 },
  { id: 'signpost', name: '이정표', cat: 'village', cost: 40 },
  { id: 'beehive', name: '벌통', cat: 'fx', cost: 200, perk: msg('주변 {n}칸 밭 성장 +{p}%', { n: HIVE_RANGE, p: HIVE_BONUS * 100 }), short: `🌱 +${HIVE_BONUS * 100}%` },
  { id: 'chicken-coop', name: '닭장', cat: 'fx', cost: 600, perk: msg('🧪 비료 1 / {m}분', { m: COOP_FERT_EVERY_S / 60 }), short: msg('🧪 1/{m}분', { m: COOP_FERT_EVERY_S / 60 }) },
  { id: 'wheelbarrow', name: '손수레', cat: 'farm', cost: 60 },
  { id: 'mailbox', name: '우체통', cat: 'farm', cost: 50 },
  { id: 'hay-bales', name: '건초 더미', cat: 'farm', cost: 40 },
  { id: 'flower-bed', name: '꽃밭 상자', cat: 'nature', cost: 100 },
  { id: 'flower-pot', name: '화분', cat: 'nature', cost: 25 },
  { id: 'lamp-post', name: '가로등', cat: 'village', cost: 150 },
  // 3차: 풍차·소 목장·해바라기는 효과, 나머지는 꾸미기. foot: 차지하는 칸(n×n)
  { id: 'windmill', name: '풍차', cat: 'fx', cost: 3000, foot: 2, perk: msg('💧 물 수집 +{p}% (처음 {n}대까지, 농장 Lv.{e}마다 1대 더)', { p: MILL_WATER * 100, n: MILL_MAX, e: FX_CAP_EVERY.windmill }), short: `💧 +${MILL_WATER * 100}%` },
  { id: 'cow-pen', name: '소 목장', cat: 'fx', cost: 2500, foot: 2, perk: msg('🥛 우유 1병 / {m}분 — 📦 창고에 쌓여요 (창고가 없거나 가득 차면 {c}🪙에 바로 판매)', { c: COW_COINS, m: COW_EVERY_S / 60 }), short: msg('🥛 1/{m}분', { c: COW_COINS, m: COW_EVERY_S / 60 }) },
  { id: 'jam-workshop', name: '잼 공방', cat: 'fx', cost: 30000, foot: 2, level: 13, perk: msg('🍓 창고의 딸기·블루베리 → 잼 ({x}배 값) / {m}분', { x: JAM_MULT, m: JAM_EVERY_S / 60 }), short: msg('🫙 ×{x} / {m}분', { x: JAM_MULT, m: JAM_EVERY_S / 60 }) },
  { id: 'cheese-workshop', name: '치즈 공방', cat: 'fx', cost: 12000, foot: 2, level: 11, perk: msg('🥛 창고의 우유 → 치즈 ({x}배 값) / {m}분', { x: 3, m: 1 }), short: msg('🧀 ×{x} / {m}분', { x: 3, m: 1 }) },
  { id: 'bakery', name: '빵집', cat: 'fx', cost: 60000, foot: 2, level: 15, perk: msg('🎃🌽 창고의 호박·옥수수 → 빵 ({x}배 값) / {s}초', { x: 2.5, s: 20 }), short: msg('🥖 ×{x} / {s}초', { x: 2.5, s: 20 }) },
  { id: 'order-board', name: '주문 게시판', cat: 'fx', cost: 800, max: 1, perk: '📋 마을 사람들의 의뢰를 받아요 — 창고 재고로 납품하면 웃돈 (창고 필요, 하나만)', short: '📋 의뢰' },
  { id: 'sunflower-bed', name: '해바라기', cat: 'fx', cost: 400, perk: msg('☀️ 햇빛 수집 증가 (몇 개든 모두 효과, 많을수록 하나가 보태는 몫은 줄어요 — 4개 +40%, 12개 +79%, 30개 +122%)'), short: '☀️ ↑' },
  { id: 'tree-apple', name: '사과나무', cat: 'nature', cost: 180 },
  { id: 'tree-cherry', name: '벚나무', cat: 'nature', cost: 220, desc: '꽃잎이 바람에 날려요' },
  { id: 'mushrooms', name: '버섯 군락', cat: 'nature', cost: 60, desc: '밤이면 은은하게 빛나요' },
  { id: 'reeds', name: '갈대', cat: 'nature', cost: 50, desc: '연못가에 두면 잘 어울려요' },
  { id: 'pond', name: '연못', cat: 'nature', cost: 600, foot: 2 },
  { id: 'woodpile', name: '장작더미', cat: 'farm', cost: 45 },
  { id: 'watering-can', name: '물뿌리개', cat: 'farm', cost: 25 },
  { id: 'milk-cans', name: '우유통', cat: 'farm', cost: 45 },
  { id: 'veg-baskets', name: '채소 바구니', cat: 'farm', cost: 60 },
  { id: 'weathervane', name: '닭 풍향계', cat: 'farm', cost: 80 },
  { id: 'water-pump', name: '물 펌프', cat: 'farm', cost: 90 },
  { id: 'tool-rack', name: '공구 걸이', cat: 'farm', cost: 70 },
  { id: 'swing', name: '나무 그네', cat: 'village', cost: 180 },
  { id: 'parasol-table', name: '파라솔 테이블', cat: 'village', cost: 160 },
  { id: 'rose-arch', name: '장미 아치', cat: 'village', cost: 140, desc: '길 위에도 세울 수 있어요 — 일꾼이 밑으로 지나다녀요' },
  { id: 'lemonade-stand', name: '레모네이드 노점', cat: 'village', cost: 220 },
  { id: 'hammock', name: '해먹', cat: 'village', cost: 150 },
  // 반려동물 집: 놓을 때마다 그 집의 동물(pet: 화면의 동물 시트 이름)이 한 마리씩 입양됨
  { id: 'doghouse', name: '갈색 강아지 집', cat: 'pets', cost: 350, pet: 'dog-brown', petName: '갈색 강아지', perk: '갈색 강아지 한 마리 입양', short: '🐶 입양' },
  { id: 'doghouse-corgi', name: '웰시코기 집', cat: 'pets', cost: 400, pet: 'dog-corgi', petName: '웰시코기', perk: '웰시코기 한 마리 입양', short: '🐶 입양' },
  { id: 'doghouse-poodle', name: '푸들 집', cat: 'pets', cost: 400, pet: 'dog-poodle', petName: '푸들', perk: '푸들 한 마리 입양', short: '🐶 입양' },
  { id: 'cat-tower', name: '치즈 고양이 집', cat: 'pets', cost: 400, pet: 'cat-orange', petName: '치즈 고양이', perk: '치즈 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'cat-tower-calico', name: '삼색 고양이 집', cat: 'pets', cost: 400, pet: 'cat-calico', petName: '삼색 고양이', perk: '삼색 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'cat-tower-gray', name: '회색 고양이 집', cat: 'pets', cost: 400, pet: 'cat-gray', petName: '회색 고양이', perk: '회색 줄무늬 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'cat-tower-black', name: '검은 고양이 집', cat: 'pets', cost: 450, pet: 'cat-black', petName: '검은 고양이', perk: '검은 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'rabbit-hutch', name: '흰 토끼 집', cat: 'pets', cost: 400, pet: 'rabbit-white', petName: '흰 토끼', perk: '흰 토끼 한 마리 입양', short: '🐰 입양' },
  { id: 'rabbit-hutch-lop', name: '롭이어 토끼 집', cat: 'pets', cost: 450, pet: 'rabbit-lop', petName: '롭이어 토끼', perk: '귀가 처진 롭이어 토끼 한 마리 입양', short: '🐰 입양' },
  // 떠돌이 상인 전용 희귀품 (merchant: true, 코인으로는 못 삼 — 상인에게 작물로 바꿔야 생김)
  { id: 'fox-den', name: '여우 굴', cat: 'pets', cost: null, merchant: true, pet: 'fox', petName: '여우', perk: '여우 한 마리 입양 (떠돌이 상인 전용)', short: '🦊 입양' },
  { id: 'raccoon-log', name: '너구리 통나무', cat: 'pets', cost: null, merchant: true, pet: 'raccoon', petName: '너구리', perk: '너구리 한 마리 입양 (떠돌이 상인 전용)', short: '🦝 입양' },
  { id: 'hedgehog-burrow', name: '고슴도치 굴', cat: 'pets', cost: null, merchant: true, pet: 'hedgehog', petName: '고슴도치', perk: '고슴도치 한 마리 입양 (떠돌이 상인 전용)', short: '🦔 입양' },
  { id: 'fawn-nest', name: '아기 사슴 쉼터', cat: 'pets', cost: null, merchant: true, pet: 'deer', petName: '아기 사슴', perk: '아기 사슴 한 마리 입양 (떠돌이 상인 전용)', short: '🦌 입양' },
  { id: 'red-panda-stump', name: '레서판다 그루터기', cat: 'pets', cost: null, merchant: true, pet: 'redpanda', petName: '레서판다', perk: '레서판다 한 마리 입양 (떠돌이 상인 전용)', short: '🐾 입양' },
  { id: 'panda-house', name: '판다 대나무 집', cat: 'pets', cost: null, merchant: true, foot: 2, pet: 'panda', petName: '판다', perk: '판다 한 마리 입양 (떠돌이 상인 전용)', short: '🐼 입양' },
  { id: 'golden-coop', name: '황금 닭장', cat: 'farm', cost: null, merchant: true },
  { id: 'rainbow-mushrooms', name: '무지개 버섯', cat: 'nature', cost: null, merchant: true },
  { id: 'crystal-garden', name: '수정 정원', cat: 'nature', cost: null, merchant: true, perk: msg('☀️ 햇빛 수집 +{p}% (처음 {n}개까지, 농장 Lv.{e}마다 1개 더)', { p: CRYSTAL_SUN * 100, n: CRYSTAL_MAX, e: FX_CAP_EVERY['crystal-garden'] }), short: `☀️ +${CRYSTAL_SUN * 100}%` },
  { id: 'star-lamp', name: '별빛 가로등', cat: 'village', cost: null, merchant: true },
  { id: 'wishing-well', name: '소원 우물', cat: 'village', cost: null, merchant: true },
  { id: 'fairy-house', name: '요정의 집', cat: 'village', cost: null, merchant: true },
  // 여왕 요정의 집: 상인과 요정의 집을 바꿀 때 FAIRY_QUEEN_CHANCE 확률로 대신 받음 (상인이 따로 내놓지는 않음)
  { id: 'fairy-house-queen', name: '여왕 요정의 집', cat: 'village', cost: null, merchant: true, noTrade: true },
  { id: 'fountain', name: '분수', cat: 'village', cost: 1200, foot: 2 },
  { id: 'picnic', name: '피크닉 매트', cat: 'village', cost: 120, foot: 2 },
  // 살 수 없는 것: 허수아비(하나뿐), 햇빛 온실(상점 레벨을 올리면 하나씩 생김)
  { id: 'scarecrow',   name: '허수아비', cat: 'farm',   cost: null },
  { id: 'solar',       name: '햇빛 온실', cat: 'fx', cost: null },
];
// 레벨마다 열리는 장식: 처음엔 기본 소품만, 레벨이 오를 때마다 새 시설·동물·나무가 하나둘 열림 (적힌 레벨부터 살 수 있음).
// 이미 산 것은 그대로 두고 놓기·옮기기도 그대로 — 사는 것만 막는다
export const DECOR_LEVELS = {
  2: ['beehive', 'picnic', 'weathervane', 'cat-tower'],
  3: ['chicken-coop', 'well', 'lamp-post', 'swing', 'sunflower-bed'],
  4: ['rose-arch', 'hammock', 'parasol-table', 'lemonade-stand', 'doghouse-corgi', 'cat-tower-calico'],
  5: ['order-board', 'pond', 'water-pump', 'rabbit-hutch', 'cat-tower-gray'],
  6: ['fountain', 'tree-apple', 'doghouse-poodle', 'rabbit-hutch-lop'],
  7: ['windmill', 'tree-cherry', 'cat-tower-black'],
  8: ['cow-pen'],
};
for (const [lv, ids] of Object.entries(DECOR_LEVELS)) for (const id of ids) DECOR.find((d) => d.id === id).level = Number(lv);
// 알아서 심기: 이 레벨부터 밭 칸마다 켤 수 있음 (우클릭 메뉴)
export const AUTO_PICK_LEVEL = 11;
// 떠돌이 상인: 농장 Lv.MERCHANT_LEVEL 부터 몇 시간마다 마차를 끌고 와서 MERCHANT_STAY_S 동안 머묾.
// 코인 대신 창고 작물을 받고 꾸미기·반려동물을 내줌. 상인만 파는 희귀품(DECOR 의 merchant: true)을 먼저 내놓음
export const MERCHANT_LEVEL = 12;
export const MERCHANT_STAY_S = 40 * 60; // 농장 화면을 처음 본 뒤로 머무는 시간
export const MERCHANT_WAIT_S = 12 * 3600; // 아무도 안 보면 이만큼 기다리다 떠남 (방치형이라 볼 때까지 기다려 줌)
export const MERCHANT_GAP_S = [3 * 3600, 5 * 3600]; // 떠난 뒤 다음 방문까지 (사이 무작위)
export const MERCHANT_FIRST_S = 60; // 처음 열렸을 땐 곧 찾아옴
export const MERCHANT_TRADES = 3;
export const MERCHANT_RARES = 2; // 그중 희귀품 자리, 남은 자리는 상인 전용 반려동물
// 레벨이 오를 때마다 선물: 그 레벨 문턱의 3% 코인 + 비료 (방치해도 레벨업이 반가운 일이 되게)
export const levelGift = (n) => ({ coins: Math.max(50, Math.round(levelNeed(n) * 0.03)), fert: 5 * n });
// n 레벨에 열리는 것 (기록·다음 레벨 미리보기에 씀)
export function levelUnlocks(n) {
  const out = [];
  for (const c of CROPS) if (c.level === n) out.push(msg('{emoji} 새 작물: {name}', { emoji: c.emoji, name: c.name }));
  if (FIELD_UNLOCK.includes(n)) out.push(msg('🌾 밭 구획 +1'));
  const ds = DECOR.filter((d) => d.level === n);
  if (ds.length) out.push(msg('🔨 새 꾸미기: {names}', { names: ds.map((d) => d.name).join(', ') }));
  if (n === AUTO_PICK_LEVEL) out.push(msg('🤖 알아서 심기 (밭 칸마다)'));
  if (n === MERCHANT_LEVEL) out.push(msg('🛒 떠돌이 상인 (가끔 찾아와요)'));
  if (n > 1) { const g = levelGift(n); out.push(msg('🎁 선물 {c}🪙 · 🧪{f}', { c: g.coins.toLocaleString('en-US'), f: g.fert })); }
  return out;
}
const DECOR_BY_ID = Object.fromEntries(DECOR.map((d) => [d.id, d]));

// ---- 반려동물: 쓰다듬기·간식으로 애정이 쌓이고, 하트가 있으면 가끔 선물을 물어 옴 ----
export const PET_PAT_LOVE = 4;               // 쓰다듬기 한 번
export const PET_PAT_COOLDOWN_MS = 15_000;   // 같은 동물은 15초에 한 번만 애정이 오름
export const PET_TREAT_COST = 30;            // 간식 🪙
export const PET_TREAT_LOVE = 12;
export const PET_TREAT_COOLDOWN_MS = 5 * 60_000;
export const PET_GIFT_EVERY_S = 20 * 60;     // 하트가 있으면 20분마다 선물 하나 (들고 있는 건 하나뿐)
export const PET_GIFT_COINS = 80;            // 강아지: 🪙 80 × 하트
export const PET_GIFT_FERT = 2;              // 고양이(사냥): 🧪 2 × 하트
const PET_DECAY_AFTER_MS = 24 * 3600_000;    // 하루 넘게 안 돌보면
const PET_DECAY_PER_DAY = 5;                 // 하루에 애정 5씩 줄어듦
export const petHearts = (love) => Math.min(5, Math.floor((love || 0) / 20));
// 하트 단계마다 열리는 것: 2 기쁨 동작, 3 쉬는 일꾼 옆에 와서 앉기·낮잠, 4 이름 짓기, 5 종마다 다른 능력
export const PET_JOY_HEARTS = 2, PET_BUDDY_HEARTS = 3, PET_NAME_HEARTS = 4, PET_SKILL_HEARTS = 5;
export const PET_NAME_MAX = 10;
export const petSpecies = (pet) => pet.split('-')[0]; // dog-corgi → dog
// 하트 5개 능력
export const DOG_FETCH_S = 10 * 60;      // 강아지: 10분마다 밭에서 작물 하나를 더 물어 옴
export const CAT_NIGHT_MULT = 2;         // 고양이: 밤(19시~6시)에 창고를 지켜 그때 생긴 선물이 2배
export const RABBIT_GROW = 0.15, PET_SKILL_RANGE = 2.5; // 토끼: 집 둘레 밭 성장 +15% / 고슴도치: 둘레 밭 비료 +10%
export const HEDGEHOG_FERT = 0.1;
export const FOX_MERCHANT_GAP = 0.8;     // 여우: 떠돌이 상인이 다시 오기까지 시간 ×0.8
export const RACCOON_COIN_MULT = 3, RACCOON_RARE_CHANCE = 0.05; // 너구리: 선물이 3배, 가끔 상인 전용 희귀품
export const REDPANDA_ORDER = 0.1;       // 레서판다: 손님을 두 팔 번쩍 반겨 주문 보상 코인 +10%
export const PANDA_ORDER_RATE = 1.25;    // 판다: 데굴데굴 재롱 구경 온 손님 — 새 주문이 1.25배 빨리 들어옴
export const PET_SKILLS = {
  dog: '🐶 10분마다 밭에서 작물 하나를 더 물어 와요',
  cat: '🐱 밤엔 창고를 지켜요 — 밤에 생긴 선물 2배',
  rabbit: '🐰 집 둘레 밭이 15% 빨리 자라요',
  fox: '🦊 떠돌이 상인이 더 자주 와요',
  raccoon: '🦝 반짝이는 물건을 주워 와요 — 선물 3배, 가끔 희귀품',
  hedgehog: '🦔 집 둘레 밭의 비료 효과 +10%',
  deer: '🦌 지나간 자리에 들꽃이 피어요',
  redpanda: '🐾 손님을 두 팔 번쩍 반겨요 — 주문 보상 코인 +10%',
  panda: '🐼 데굴데굴 재롱 구경에 손님이 몰려요 — 새 주문이 더 빨리 와요',
};
const nightHour = (now) => { const h = new Date(now).getHours(); return h >= 19 || h < 6; };
const isCat = (pet) => pet.startsWith('cat-');
// 주문하는 마을 사람들
// 주문하는 마을 사람 (납품하면 화면 가운데에 초상화와 한마디: app.js 의 VILLAGERS 와 이름을 맞출 것)
const ORDER_FROM = ['빵집 할머니', '식당 주인', '잼 가게', '학교 급식실', '이웃 농부', '여관 주인', '시장 상인', '축제 준비위원회', '카페 주인', '촌장 할아버지'];
const orderText = (items) => Object.entries(items).map(([id, n]) => `${ITEM[id].emoji}${n}`).join(' ');
// 장식이 차지하는 칸 (n×n). foot 이 없으면 1칸
// 나무 크기 단계 수 (화면 scene.js 의 SIZE_SCALES 개수와 같아야 함): 0.6배 ~ 6배
export const TREE_SIZE_STEPS = 15;
export const footOf = (id) => DECOR_BY_ID[id]?.foot || 1;
// 처음부터 마을에 있던 우물·모닥불·상자·허수아비 (예전 고정 위치)
const START_DECOR = [
  { id: 'well', i: 7, j: 19 },
  { id: 'campfire', i: 12, j: 19 },
  { id: 'crate', i: 11, j: 14 },
  { id: 'scarecrow', i: 16, j: 11 },
];
// 햇빛 온실(예전 태양광 패널) 기본 자리 (밭 위쪽 두 줄). 예전 세이브의 패널을 옮겨 놓을 때 사용
const SOLAR_SPOTS = [0, 1].flatMap((r) => [0, 1, 2, 3, 4].map((c) => ({ i: 17 + c, j: 9 - r })));
// 건물 위치(뒤쪽 모서리 i, j). 크기·모양은 화면(scene.js)이 안다
// 처음엔 농가와 판매대만. 창고·마을회관은 꾸미기에서 사서 짓는다 (BUILDINGS)
const START_BUILDINGS = { house: { i: 8, j: 14 }, stall: { i: 12.4, j: 15.4 } };
// 길·광장: "i,j" → 'path'(흙길) | 'stone'(돌바닥) | 'leaves'(낙엽). 예전에 코드로 그리던 길을 그대로 옮김
function startGround() {
  const g = {};
  for (let i = -5; i < 40; i++) for (let j = -5; j < 40; j++) {
    const plaza = i >= 7 && i < 14 && j >= 17 && j < 20 && !(i >= 13 && j >= 19);
    const path =
      (j === 17 && i >= 14 && i <= 24) || (i === 17 && j === 16) || (i === 15 && j >= 8 && j <= 16) ||
      (j === 11 && i >= 0 && i <= 15) || (i === 10 && j >= 20 && j < 34);
    if (plaza) g[`${i},${j}`] = 'stone';
    else if (path) g[`${i},${j}`] = 'path';
  }
  return g;
}
const MAP_MIN = -40, MAP_MAX = 80; // 월드 범위 (scene.js WORLD 보다 넉넉히)
const inMap = (n) => typeof n === 'number' && Number.isFinite(n) && n >= MAP_MIN && n <= MAP_MAX;

const BASE_PLOTS = 4;
const FIELD_PLOTS = 16; // 구획 하나 = 4×4
const START_FIELDS = [{ i: 16, j: 12 }];
const BOOST_WINDOW_MS = 60_000; // 마지막 Claude 활동 후 이 시간 동안 성장 x2
const OFFLINE_CAP_S = 12 * 3600; // 기본 오프라인 성장 한도. 마을회관이 늘려 줌 (offlineCap)
const offlineCapOf = (s) => (s.buildings?.hall ? offlineHoursAt(s.upgrades?.hall || 0) * 3600 : OFFLINE_CAP_S);
const RAIN_WATER_PER_S = 0.15; // 비 오는 동안 초당 💧 (저수지 보너스 적용) → 30분 비 ≈ 270
const WEATHER_SLOT_MS = 30 * 60_000;
const RAIN_CHANCE = 0.2;

// Claude 작업 보상: 커밋·푸시는 코인, 테스트 통과는 햇빛, 실패하면 먹구름이 비를 뿌려 물 조금
export const WORK_REWARD = {
  commit: { icon: '🎉', text: '커밋!', coins: 100, count: 'commits' },
  push: { icon: '🚀', text: '푸시 완료!', coins: 200, count: 'pushes' },
  'test-pass': { icon: '✅', text: '테스트 통과', sun: 20, count: 'testsPassed' },
  'test-fail': { icon: '🌧️', text: '테스트 실패… 그래도 비 덕분에', water: 10, count: 'testsFailed' },
  browser: { icon: '🖥️', text: '브라우저로 화면 확인', sun: 10, count: 'browserChecks' },
};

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
// 소원 우물(상인 전용 희귀품)을 누르면 코인을 내고 날씨를 WISH_MS 동안 정함 (기다림 없이 언제든 다시 빌 수 있음).
// 값은 다음 레벨까지 필요한 누적 코인의 WISH_COST_RATE (레벨이 오를수록 비싸짐, 최소 WISH_COST_MIN)
export const WISH_MS = 10 * 60_000;
export const WISH_COST_RATE = 0.005;
export const WISH_COST_MIN = 1000;
export const WISH_WEATHERS = ['clear', 'rain'];
// 계절 소원: SEASON_WISH_MS 동안 그 계절 (끝나면 날짜대로). 값은 날씨 소원의 SEASON_WISH_MULT 배
export const SEASON_WISH_MS = 60 * 60_000;
export const SEASON_WISH_MULT = 3;
// 눈사람: 겨울에 빈 땅(장식을 놓을 수 있는 칸)에 만듦. 한 번에 SNOWMAN_MAX 개까지.
// 겨울이 끝나면(계절 소원으로 바뀌어도) 녹기 시작해 웅덩이·당근 코만 남고, SNOWMAN_MELT_MS 뒤 사라짐
export const SNOWMAN_MAX = 6;
export const SNOWMAN_MELT_MS = 24 * 3600_000;
// 밤샘: 저녁 7시 ~ 새벽 5시에 일한 시간. 하룻밤은 저녁 7시에 시작해 다음 날 아침까지 (날짜 = 7시간 전의 날짜)
export const isLateHour = (t) => { const h = new Date(t).getHours(); return h >= 19 || h < 5; };
export const nightOf = (t) => localDay(t - 7 * 3600_000);
export const LATE_WINDOW_S = 15 * 60; // 이만큼 일할 때마다 집 창문 불 하나 더
export const LATE_ALL_S = 5 * LATE_WINDOW_S; // 이만큼이면 창문이 다 켜짐 (기본 3개 + 5개)

// Claude 토큰 → 자원 환산
// bonus: 장식 효과로 더해지는 비율 (풍차 water, 해바라기 sun)
export function usageToResources(u, upgrades, bonus = {}) {
  return {
    sun: (u.output / 25) * (1 + 0.2 * upgrades.solar + (bonus.sun || 0)),
    water: (u.cacheRead / 4000 + u.input / 200 + u.toolUses * 0.5) * (1 + 0.2 * upgrades.reservoir + (bonus.water || 0)),
    fert: u.cacheWrite / 8000,
  };
}

function freshState() {
  return {
    version: SAVE_VERSION,
    coins: 0,
    res: { sun: 30, water: 20, fert: 2 },
    lifetime: { coins: 0, harvests: 0, messages: 0, tokens: 0, sun: 0, water: 0, fert: 0, commits: 0, pushes: 0, testsPassed: 0, testsFailed: 0, browserChecks: 0, codexMessages: 0, codexTokens: 0, orders: 0, pats: 0, workSec: 0, nightSec: 0, maxCrew: 0 },
    today: null, // 그림일기: { day, start(아침 누적), projects, crops, ach, first, last } — 처음 tick 때 채움
    days: [], // 지난 날 일기 (최근 30일)
    achievements: {}, // 업적 id → 해금 시각
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
    plots: Array.from({ length: BASE_PLOTS }, () => emptyPlot()),
    lastTick: Date.now(),
    lastActivity: 0,
    log: [],
    decor: START_DECOR.map((d, n) => ({ ...d, uid: n + 1, flip: false })),
    nextUid: START_DECOR.length + 1,
    inventory: {},
    buildings: structuredClone(START_BUILDINGS),
    fields: structuredClone(START_FIELDS),
    ground: startGround(),
    groundVer: 1,
    cleared: {}, // 벤 숲 칸 "i,j" → 1
    layoutVer: 2,
    pets: {}, // 반려동물 집 uid → { love, careAt, patAt, treatAt, giftAcc, gift }
    stock: {}, // 창고 재고: 작물 id → 개수
    orders: [], // 주문 게시판: { id, items: { 작물: 개수 }, coins, fert, expires }
    orderAcc: 1, // 다음 주문까지 (1 이 되면 붙음)
    nextOrder: 1,
    merchant: null, // 떠돌이 상인: { id, arrived, seen(처음 본 시각, 못 봤으면 null), until, trades: [{ k, item, want: { 작물: 개수 }, done }] }
    nextMerchantAt: 0, // 다음 방문 시각 (0: 아직 안 정함 → 열리면 곧 옴)
    wish: null, // 소원 우물: { weather: 'rain'|'clear', until: 끝나는 시각, next: 다시 빌 수 있는 시각 }
    seasonWish: null, // 소원 우물로 정한 계절: { season, until } (끝나면 날짜대로)
    lateNight: { night: '', sec: 0 }, // 밤샘: 그날 밤(nightOf) 일한 초
    paused: {}, // 멈춘 공방 (공방 id → true): 재료를 쓰지 않아 창고에 쌓임
    snowmenSeen: {}, // 눈사람 도감: { 종류 id: 처음 만든 시각 }
    snowmen: [], // 겨울 눈사람: { i, j, at: 만든 시각, look: 생김새 번호, melted: 녹기 시작한 시각 (겨울이 아니면) }
  };
}

// last: 칸이 기억하는 작물 (일꾼·파종기가 다시 심음), pin: 플레이어가 예약한 다음 작물 (그 작물을 한 번 심으면 지움)
// auto: 이 칸은 알아서 심기 (Lv.AUTO_PICK_LEVEL 부터 동작)
// hold: 자동 파종 멈춤 (일꾼·파종기가 이 칸엔 안 심음, 수확은 함)
function emptyPlot(last = null, pin = null, auto = false, hold = false) {
  const p = { crop: null, progress: 0, last };
  if (pin) p.pin = pin;
  if (auto) p.auto = true;
  if (hold) p.hold = true;
  return p;
}

// 일꾼 농사: 일감을 받은 일꾼이 밭까지 걸어가는 시간. 그 뒤에 실제로 수확·파종된다
const JOB_WALK_MS = 5000;

export class Game {
  constructor(file) {
    this.file = file;
    // 불러오기(load)가 꺼져 있던 동안의 수확·파종을 몰아서 처리하며 알아서 심기(smartCrop)가 일감을 보므로 먼저 만들어 둠
    this.jobs = new Map(); // 일꾼(세션 id) → { plot, kind: 'harvest'|'plant', crop, doneAt }  (저장하지 않음)
    this.state = this.load();
    // 최근 1시간 ☀️·💧 흐름 (들어옴·씀, 1분 칸 60개). 저장하지 않음 — 켠 뒤부터 셈.
    // 불러오며 몰아서 처리한 오프라인 파종은 '지금 쓰는 양' 이 아니므로 load 뒤에 만듦
    this.flow = new Map();
    this.flowSince = Date.now();
  }
  flowAdd(k, dir, v, now = Date.now()) {
    if (!this.flow || !(v > 0) || (k !== 'sun' && k !== 'water')) return;
    const m = Math.floor(now / 60_000);
    let b = this.flow.get(m);
    if (!b) {
      this.flow.set(m, (b = { sunIn: 0, sunOut: 0, waterIn: 0, waterOut: 0 }));
      for (const key of this.flow.keys()) if (key <= m - FLOW_MIN) this.flow.delete(key);
    }
    b[k + dir] += v;
  }
  flowView(now = Date.now()) {
    const m = Math.floor(now / 60_000), r = { mins: Math.min(FLOW_MIN, Math.ceil((now - (this.flowSince || now)) / 60_000)), sun: { in: 0, out: 0 }, water: { in: 0, out: 0 } };
    for (const [key, b] of this.flow || []) if (key > m - FLOW_MIN) for (const k of ['sun', 'water']) { r[k].in += b[k + 'In']; r[k].out += b[k + 'Out']; }
    return r;
  }

  load() {
    let s = freshState();
    const saved = this.readSave();
    if (saved) {
      // 먼저 저장 자체를 지금 버전으로 올리고(새 필드는 마이그레이션이 채움), 그다음 빠진 칸만 기본값으로
      const from = migrateSave(saved);
      if (from < SAVE_VERSION) {
        const bak = this.file.replace(/\.json$/, '') + `.v${from}.bak.json`;
        if (!fs.existsSync(bak)) fs.copyFileSync(this.file, bak); // 원본 그대로 백업 (이미 있으면 첫 백업을 지킴)
        console.log(`🔧 저장을 v${from} → v${SAVE_VERSION} 로 올렸어요 (원본 백업: ${bak})`);
      }
      s = { ...s, ...saved, upgrades: { ...s.upgrades, ...saved.upgrades } };
    }
    // 서버가 꺼져 있던 동안의 성장 (부스트 없이, 최대 12시간)
    const offline = Math.min((Date.now() - s.lastTick) / 1000, offlineCapOf(s));
    this.state = s;
    // 시계가 거꾸로 가서 음수가 된 성장값 복구
    for (const p of s.plots) if (p.crop && !(p.progress >= 0)) p.progress = 0;
    if (offline > 0) this.advance(offline, false);
    if (offline > 60) {
      this.addLog('🌙 오프라인 {d} 동안 작물이 자랐어요', { d: fmtDuration(offline) });
    }
    s.lastTick = Date.now();
    return s;
  }

  // 저장 읽기. 없으면 null. 깨진 파일이면 옆에 남겨 두고 새 농장으로 (그냥 덮어쓰면 복구할 길이 없음)
  readSave() {
    let text;
    try {
      text = fs.readFileSync(this.file, 'utf8');
    } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
    try {
      const saved = JSON.parse(text);
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
    } catch {}
    const broken = this.file.replace(/\.json$/, '') + `.broken-${Date.now()}.json`;
    fs.copyFileSync(this.file, broken);
    console.log(`⚠️ 저장 파일을 읽을 수 없어 새 농장으로 시작해요. 원래 파일은 남겨 뒀어요: ${broken}`);
    return null;
  }

  save(now = Date.now()) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    this.dailyBackup(now);
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.state));
    fs.renameSync(tmp, this.file);
  }

  // 하루 한 번 백업: 그날 처음 저장하기 직전의 저장을 save.day-YYYY-MM-DD.json 으로 (실수로 팔거나 치운 걸 되돌릴 수 있게).
  // 최근 BACKUP_DAYS 개만 남김. 되돌리려면 서버를 끄고 그 파일을 save.json 으로 복사
  dailyBackup(now = Date.now()) {
    const day = localDay(now);
    if (this.backupDay === day) return;
    this.backupDay = day;
    try {
      if (!fs.existsSync(this.file)) return;
      const base = this.file.replace(/\.json$/, ''), out = `${base}.day-${day}.json`;
      if (!fs.existsSync(out)) fs.copyFileSync(this.file, out);
      const dir = path.dirname(this.file), prefix = `${path.basename(base)}.day-`;
      const old = fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && /\.day-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().slice(0, -BACKUP_DAYS);
      for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
    } catch (e) { console.log(`⚠️ 하루 백업을 만들지 못했어요: ${e.message}`); }
  }

  get level() {
    let lv = 1;
    while (this.state.lifetime.coins >= levelNeed(lv + 1)) lv++;
    return lv;
  }

  get boosted() {
    return Date.now() - this.state.lastActivity < BOOST_WINDOW_MS;
  }

  get rainWater() {
    return RAIN_WATER_PER_S * (1 + 0.2 * this.state.upgrades.reservoir + this.decorBonus.water);
  }
  // 놓인 장식이 주는 수집 보너스
  get decorBonus() {
    const lv = this.level, count = (id) => this.state.decor.filter((d) => d.id === id).length, n = (id) => Math.min(fxCap(id, lv), count(id));
    return {
      water: n('windmill') * MILL_WATER,
      sun: sunflowerSun(count('sunflower-bed')) + n('crystal-garden') * CRYSTAL_SUN,
    };
  }

  // 비료 한 번에 앞당기는 성장 비율 (창고 Lv 마다 +6%p)
  get fertPower() {
    const s = this.state;
    return s.buildings.barn ? fertPowerAt(s.upgrades.barn || 0) : FERT_BASE;
  }

  get growthSpeed() {
    return (1 + 0.15 * this.state.upgrades.sprinkler) * (this.boosted ? 2 : 1);
  }

  // ---- 그림일기 · 업적 ----
  // 오늘 기록 (날이 바뀌었으면 어제 것을 days 로 넘기고 새로 시작)
  get day() {
    const s = this.state, d = localDay();
    if (s.today?.day === d) return s.today;
    if (s.today) {
      const t = s.today;
      s.days.unshift({ day: t.day, ...dayDelta(s.lifetime, t.start), projects: t.projects, crops: t.crops, ach: t.ach, first: t.first, last: t.last });
      s.days.length = Math.min(s.days.length, DAYS_KEPT);
    }
    s.today = { day: d, start: snapshot(s.lifetime), projects: {}, crops: {}, ach: [], first: 0, last: 0 };
    return s.today;
  }
  get streak() {
    const t = this.day;
    return streak(this.state.days, t.day, (this.state.lifetime.messages || 0) - (t.start.messages || 0));
  }
  get bestHearts() {
    return Math.max(0, ...Object.values(this.state.pets || {}).map((p) => petHearts(p.love || 0)));
  }
  // 목표에 닿은 업적 해금. 반환: 이번에 해금한 것들
  checkAchievements() {
    const s = this.state, got = [], silent = !!s.achSilent;
    for (const a of ACHIEVEMENTS) {
      if (s.achievements[a.id] || a.value(this) < a.goal) continue;
      s.achievements[a.id] = Date.now();
      if (silent) continue;
      const r = a.reward || {};
      if (r.coins) { s.coins += r.coins; }
      if (r.fert) { s.res.fert += r.fert; s.lifetime.fert += r.fert; }
      this.day.ach.push(a.id);
      this.addLog('🏆 업적 「{name}」 달성! {reward}', { name: a.name, reward: rewardText(r) });
      got.push(a);
    }
    if (silent) {
      delete s.achSilent;
      const n = Object.keys(s.achievements).length;
      if (n) this.addLog('🏆 이미 이룬 업적 {n}개를 찾았어요 — 🏆 버튼에서 볼 수 있어요', { n });
    }
    return got;
  }
  diaryView() {
    const s = this.state, t = this.day;
    return {
      today: { day: t.day, ...dayDelta(s.lifetime, t.start), projects: t.projects, crops: t.crops, ach: t.ach, first: t.first, last: t.last },
      days: s.days,
      streak: this.streak,
      achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, icon: a.icon, name: a.name, desc: a.desc, goal: a.goal, unit: a.unit || '', value: Math.min(a.goal, a.value(this)), at: s.achievements[a.id] || 0, reward: rewardText(a.reward) })),
      snowmen: SNOWMAN_KINDS.map((k) => ({ ...k, at: s.snowmenSeen?.[k.id] || 0 })), // 눈사람 도감
    };
  }

  // 일지 한 줄: k = 원문(한국어) 키, v = 자리값 → 화면이 고른 언어로 보여 줌. text 는 한국어 문장 (예전 저장과 같은 모양)
  addLog(k, v) {
    this.state.log.unshift(v ? { at: Date.now(), text: ko(k, v), k, v } : { at: Date.now(), text: k, k });
    this.state.log.length = Math.min(this.state.log.length, 40);
  }

  // ---- 실시간 수집 ----
  onUsage(u) {
    const s = this.state, t = this.day; // 세기 전에 오늘 기록부터 (날이 바뀌었으면 아침 누적을 먼저 찍음)
    const gain = usageToResources(u, s.upgrades, this.decorBonus);
    for (const k of Object.keys(gain)) {
      s.res[k] += gain[k];
      s.lifetime[k] += gain[k];
      this.flowAdd(k, 'In', gain[k]);
    }
    const tokens = u.input + u.output + u.cacheRead + u.cacheWrite;
    s.lifetime.messages += 1;
    s.lifetime.tokens += tokens;
    // 어느 AI 가 일했는지: messages·tokens 는 모두 합친 값, Codex 몫은 따로 (Claude 몫 = 합계 − Codex)
    if (u.ai === 'codex') { s.lifetime.codexMessages = (s.lifetime.codexMessages || 0) + 1; s.lifetime.codexTokens = (s.lifetime.codexTokens || 0) + tokens; }
    this.lastAi = u.ai || 'claude';
    s.lastActivity = u.at;
    if (u.project) t.projects[u.project] = (t.projects[u.project] || 0) + 1;
    t.first ||= u.at; t.last = u.at;
    return gain;
  }

  // Claude 작업(커밋·푸시·테스트) 보상. 반환: 화면용 { icon, text, coins?, sun?, water? }
  onWork(w) {
    const s = this.state, R = WORK_REWARD[w.kind];
    if (!R) return { icon: '', text: '' };
    this.day;
    if (R.coins) { s.coins += R.coins; s.lifetime.coins += R.coins; }
    for (const k of ['sun', 'water']) if (R[k]) { s.res[k] += R[k]; s.lifetime[k] += R[k]; this.flowAdd(k, 'In', R[k]); }
    s.lifetime[R.count] = (s.lifetime[R.count] || 0) + 1;
    const gain = R.coins ? `+🪙${R.coins}` : R.sun ? `+☀️${R.sun}` : `+💧${R.water}`;
    this.addLog('{icon} {project} {text} {gain}', { icon: R.icon, project: w.project, text: R.text, gain });
    return { icon: R.icon, text: R.text, gain, coins: R.coins, sun: R.sun, water: R.water };
  }

  // 밤샘 시간 더하기 (새 밤이면 0 부터). 창문이 다 켜지는 순간 일지에 한 줄
  addLateNight(now, dt) {
    const L = (this.state.lateNight ||= { night: '', sec: 0 }), night = nightOf(now);
    if (L.night !== night) Object.assign(L, { night, sec: 0 });
    const before = L.sec;
    L.sec += dt;
    if (before < LATE_ALL_S && L.sec >= LATE_ALL_S) this.addLog('🏮 밤샘 중이에요: 집 창문에 불이 모두 켜졌어요');
  }
  lateNightSec(now = Date.now()) {
    const L = this.state.lateNight;
    return L && L.night === nightOf(now) ? Math.floor(L.sec) : 0;
  }

  // ---- 시간 진행 ----
  // workers: 지금 일하는 Claude 세션들 [{ id, project }] — 밖에 나와 있는 일꾼
  tick(workers = []) {
    const now = Date.now();
    // 시스템 시계가 뒤로 돌아가면 dt 가 음수 → 작물이 거꾸로 자라지 않게 0 으로
    const dt = Math.min(offlineCapOf(this.state), Math.max(0, (now - this.state.lastTick) / 1000));
    this.state.lastTick = now;
    this.meltSnowmen(now);
    this.crewOut = workers.length > 0;
    const L = this.state.lifetime;
    if (workers.length) {
      L.workSec = (L.workSec || 0) + dt;
      if (new Date(now).getHours() < 5) L.nightSec = (L.nightSec || 0) + dt;
      if (isLateHour(now)) this.addLateNight(now, dt);
      L.maxCrew = Math.max(L.maxCrew || 0, workers.length);
    }
    this.advance(dt, true, this.crewOut);
    this.farmWork(workers, now);
    this.advanceMerchant(now);
    this.day; // 자정이 지났으면 어제 일기를 넘김
    // 이번에 해금한 업적: 서버가 화면에 알림으로 보냄
    this.unlocked = this.checkAchievements();
    if (this.rainingAt(now)) {
      const w = dt * this.rainWater;
      this.state.res.water += w;
      this.state.lifetime.water += w;
      this.flowAdd('water', 'In', w);
    }
  }

  // crewOut: 일꾼이 나와 있으면 자동 장비는 쉬고 일꾼이 직접 한다
  advance(dt, live, crewOut = false) {
    const s = this.state;
    const machines = !crewOut;
    const speed = live ? this.growthSpeed : 1 + 0.15 * s.upgrades.sprinkler;
    const hive = this.hiveBonus();
    const rabbit = this.hasSkilledPet('rabbit') ? s.plots.map((_, i) => (this.petSkillNear('rabbit', i) ? RABBIT_GROW : 0)) : null;
    s.plots.forEach((p, i) => {
      if (!p.crop) return;
      p.progress = Math.min(CROP[p.crop].grow, p.progress + dt * speed * (1 + hive[i] + (rabbit?.[i] || 0)));
      if (p.progress >= CROP[p.crop].grow && s.upgrades.autoHarvest && machines) {
        this.harvest(i, true);
      }
    });
    // 닭장: 놓인 닭장 수만큼 비료. 1 단위로 쌓고, 화면이 알 수 있게 낳은 개수를 센다 (저장하지 않는 값)
    const coops = s.decor.filter((d) => d.id === 'chicken-coop').length;
    if (coops) {
      this.coopAcc = (this.coopAcc || 0) + (dt * this.decorSpeed('chicken-coop')) / COOP_FERT_EVERY_S;
      const n = Math.floor(this.coopAcc);
      if (n > 0) {
        this.coopAcc -= n;
        s.res.fert += n;
        s.lifetime.fert += n;
        this.coopEggs = (this.coopEggs || 0) + n;
        if (!live) this.addLog('🐔 닭장에서 비료 {n}개가 모였어요', { n });
      }
    }
    // 요정의 집: 쌓인 만큼 요정이 밭을 돌봄 (화면은 fairyLog 를 보고 요정을 그 밭으로 날려 보냄)
    const houses = s.decor.filter((d) => FAIRY_HOUSES.includes(d.id));
    if (houses.length) {
      this.fairyAcc = (this.fairyAcc || 0) + (dt * houses.length) / FAIRY_EVERY_S;
      let n = 0;
      while (this.fairyAcc >= 1) {
        this.fairyAcc -= 1;
        if (this.fairyVisit(houses, live)) n++;
      }
      if (!live && n) this.addLog('🧚 요정이 밭 {n}곳에 물과 비료를 줬어요', { n });
    }
    // 소 목장: 목장마다 COW_EVERY_S 초에 우유 한 번. 창고에 자리가 있으면 🥛 재고로, 아니면 바로 판매
    // (작물처럼 만든 순간 누적 수익에 셈. 화면용 카운터 cowMilk, 그중 창고로 간 것 cowStored)
    const pens = s.decor.filter((d) => d.id === 'cow-pen').length;
    if (pens) {
      this.cowAcc = (this.cowAcc || 0) + (dt * this.decorSpeed('cow-pen')) / COW_EVERY_S;
      const n = Math.floor(this.cowAcc);
      if (n > 0) {
        this.cowAcc -= n;
        const before = this.level;
        const put = this.storeCrop('milk', n), sold = n - put;
        s.coins += sold * COW_COINS;
        s.lifetime.coins += n * COW_COINS;
        this.cowMilk = (this.cowMilk || 0) + n;
        this.cowStored = (this.cowStored || 0) + put;
        if (!live) this.addLog(put ? '🐄 소 목장에서 우유 {n}병 → 📦 창고' : '🐄 소 목장에서 우유 {n}번 → +{c}🪙', { n, c: n * COW_COINS });
        this.noteLevel(before);
      }
    }
    this.advanceWorkshops(dt, live);
    this.advancePets(dt, live);
    this.advanceOrders(dt, live);
    // 자동 파종기: 빈 밭을 매번 다시 시도 (수확 순간 자원이 모자라 비었던 칸도 나중에 채워짐)
    if (s.upgrades.autoPlant && machines) s.plots.forEach((p, i) => { const c = !p.crop && this.pickCrop(i); if (c) this.plant(i, c, true, p.last); });
  }

  // 공방 (잼·치즈·빵): 창고에 재료가 있을 때만 일함 (재료가 없을 땐 시간을 쌓아 두지 않음).
  // 주문 게시판에 걸린 주문에 필요한 몫은 남기고 그보다 많은 것만 씀 (우유가 주문에 모이기 전에 치즈가 되지 않게)
  advanceWorkshops(dt, live) {
    const s = this.state;
    this.craftAcc ||= {};
    this.crafted ||= {};
    const need = {};
    for (const o of s.orders) for (const [id, n] of Object.entries(o.items)) need[id] = (need[id] || 0) + n;
    for (const [wid, w] of Object.entries(WORKSHOPS)) {
      const shops = s.decor.filter((d) => d.id === wid).length;
      if (!shops) continue;
      if (s.paused?.[wid]) { this.craftAcc[wid] = 0; continue; } // 멈춘 공방은 재료를 쓰지 않음
      const has = () => w.inputs.find((id) => (s.stock[id] || 0) > (need[id] || 0));
      if (!has()) { this.craftAcc[wid] = 0; continue; }
      this.craftAcc[wid] = (this.craftAcc[wid] || 0) + (dt * shops) / w.every;
      let n = 0, coins = 0, id;
      while (this.craftAcc[wid] >= 1 && (id = has())) {
        this.craftAcc[wid] -= 1;
        if (!--s.stock[id]) delete s.stock[id];
        n++; coins += Math.round(ITEM[id].sell * w.mult);
      }
      if (!n) continue;
      const before = this.level;
      s.coins += coins;
      s.lifetime.coins += coins;
      const c = (this.crafted[wid] ||= { made: 0, last: 0 });
      c.made += n; c.last = coins;
      if (!live) this.addLog('{emoji} {name}에서 {made} {n}개 → +{c}🪙', { emoji: w.emoji, name: DECOR_BY_ID[wid].name, made: w.made, n, c: coins });
      this.noteLevel(before);
    }
  }

  // 공방마다 지금 상태 (화면에서 공방을 누르면 보여 줌): 무엇으로 무엇을, 얼마나 빨리, 지금 일하는지, 재료가 창고에 몇 개
  workshopView() {
    const s = this.state, lv = this.level, need = {};
    for (const o of s.orders) for (const [id, n] of Object.entries(o.items)) need[id] = (need[id] || 0) + n;
    const out = {};
    for (const [wid, w] of Object.entries(WORKSHOPS)) {
      const shops = s.decor.filter((d) => d.id === wid).length;
      if (!shops) continue;
      const inputs = w.inputs.map((id) => ({
        id, emoji: ITEM[id].emoji, name: ITEM[id].name, have: s.stock[id] || 0, keep: need[id] || 0,
        coins: Math.round(ITEM[id].sell * w.mult), locked: !!(CROP[id] && CROP[id].level > lv), level: CROP[id]?.level || 1,
      }));
      const paused = !!s.paused?.[wid];
      const next = paused ? null : inputs.find((x) => x.have > x.keep); // advanceWorkshops 와 같은 규칙
      const c = this.crafted?.[wid];
      out[wid] = {
        shops, every: w.every, mult: w.mult, emoji: w.emoji, made: w.made, inputs, paused,
        working: next ? next.id : null, progress: next ? (this.craftAcc?.[wid] || 0) % 1 : 0,
        count: c?.made || 0, last: c?.last || 0,
      };
    }
    return out;
  }

  // 공방 잠깐 멈추기·다시 켜기: 멈춘 동안은 재료(우유 등)가 창고에 쌓임
  pauseWorkshop(id, on) {
    const s = this.state;
    if (!own(WORKSHOPS, id)) return fail('잘못된 요청');
    if (!s.decor.some((d) => d.id === id)) return fail('잘못된 요청');
    s.paused ||= {};
    if (on) s.paused[id] = true; else delete s.paused[id];
    return { ok: true };
  }

  // 놓인 목장·닭장 모두의 속도 합 (건물마다 증축 레벨이 다름)
  decorSpeed(id) {
    const u = DECOR_UPGRADES[id];
    return this.state.decor.reduce((a, d) => a + (d.id === id ? u.speed(d.lv || 0) : 0), 0);
  }
  // 증축: 누른 목장·닭장 하나만 한 레벨 올림
  upgradeDecor(uid) {
    const s = this.state, d = this.decorByUid(uid), u = d && DECOR_UPGRADES[d.id];
    if (!u) return fail('잘못된 요청');
    const lv = d.lv || 0, cost = u.cost(lv);
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    d.lv = lv + 1;
    this.addLog('🔨 {name} 증축 Lv.{lv}', { name: DECOR_BY_ID[d.id].name, lv: lv + 1 });
    return { ok: true };
  }

  // ---- 창고 재고 ----
  get stockCap() {
    const s = this.state;
    if (!s.buildings.barn) return 0;
    return stockCapAt(s.upgrades.barn || 0);
  }
  get stockTotal() {
    return Object.values(this.state.stock).reduce((a, b) => a + b, 0);
  }
  // 작물·우유 n 개를 창고에 넣고 넣은 개수를 돌려줌 (자리가 없으면 0)
  storeCrop(id, n = 1) {
    const put = Math.max(0, Math.min(n, this.stockCap - this.stockTotal));
    if (put) this.state.stock[id] = (this.state.stock[id] || 0) + put;
    return put;
  }
  // 남겨 둘 몫 (물건 id → 개수): 주문 게시판에 걸린 주문 품목 + 놓인 공방이 KEEP_WORK_MIN 분 동안 쓸 재료
  stockKeep() {
    const s = this.state, keep = {};
    const add = (id, n) => { keep[id] = (keep[id] || 0) + n; };
    for (const o of s.orders) for (const [id, n] of Object.entries(o.items)) add(id, n);
    for (const [wid, w] of Object.entries(WORKSHOPS)) {
      const shops = s.decor.filter((d) => d.id === wid).length;
      if (shops) for (const id of w.inputs) add(id, Math.ceil((shops * KEEP_WORK_MIN * 60) / w.every));
    }
    return keep;
  }
  // 재고 팔기: crop 을 주면 그 물건만, 없으면 전부. n: 그 물건을 몇 개만 (없으면 전부), keep: 주문·공방 몫은 남기고
  // (레벨용 누적은 수확할 때 이미 셈)
  sellStock(crop, n, keep = false) {
    const s = this.state;
    if (crop != null && !own(ITEM, crop)) return fail('잘못된 요청');
    if (n != null && !(Number.isInteger(n) && n > 0)) return fail('잘못된 요청');
    const ids = crop ? [crop] : Object.keys(s.stock);
    const save = keep ? this.stockKeep() : {};
    let coins = 0, sold = 0;
    for (const id of ids) {
      const c = own(ITEM, id), have = c ? s.stock[id] || 0 : 0;
      let k = Math.max(0, have - (save[id] || 0));
      if (n != null) k = Math.min(k, n);
      if (!c || !k) continue;
      coins += c.sell * k; sold += k;
      s.stock[id] = have - k;
      if (!s.stock[id]) delete s.stock[id];
    }
    if (!sold) return fail(keep ? '주문·공방 몫을 남기면 팔 게 없어요' : '팔 물건이 없어요');
    s.coins += coins;
    this.addLog(crop ? '📦 창고에서 {emoji} {name} {n}개 판매 +{coins}🪙' : '📦 창고에서 {n}개 판매 +{coins}🪙', { emoji: crop ? ITEM[crop].emoji : '', name: crop ? ITEM[crop].name : '', n: sold, coins });
    return { ok: true, coins, count: sold };
  }

  // ---- 주문 게시판 ----
  get hasBoard() {
    return this.state.decor.some((d) => d.id === 'order-board');
  }
  // 주문 자리: 창고(재고)와 주문 게시판이 둘 다 있어야 의뢰가 들어옴
  get orderSlots() {
    if (!this.stockCap || !this.hasBoard) return 0;
    return orderSlotsAt(this.state.buildings.hall ? this.state.upgrades.hall || 0 : 0);
  }
  get orderMult() {
    const s = this.state;
    return ORDER_MULT + ORDER_MULT_PER_HALL * (s.buildings.hall ? s.upgrades.hall || 0 : 0);
  }
  // 새 주문: 지금 키울 수 있는 작물 1~3가지, 창고 한도의 15~40% 쯤. 싼 작물일수록 많이
  makeOrder(rand = Math.random) {
    const s = this.state, lv = this.level;
    // 우유는 소 목장이 있을 때만 주문에 나옴
    const crops = [...CROPS.filter((c) => c.level <= lv), ...GOODS.filter((g) => s.decor.some((d) => d.id === g.from))];
    const kinds = Math.min(crops.length, 1 + Math.floor(rand() * Math.min(3, 1 + this.orderSlots)));
    const pool = [...crops], picked = [];
    while (picked.length < kinds) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    // 개수: 창고 한도의 8~20% 를 가짓수로 나눈 뒤, 토마토보다 비싼 작물일수록 적게 (√(40/판매가) 배, 싼 작물도 1배까지)
    // 주문 4개가 다 차도 창고의 대부분은 비어 있게
    const units = Math.max(6, Math.round(this.stockCap * (0.08 + rand() * 0.12)));
    const life = ORDER_LIFE_H[0] + rand() * (ORDER_LIFE_H[1] - ORDER_LIFE_H[0]);
    // 우유처럼 목장에서 천천히 나오는 물건은 기한 동안 만들 수 있는 양의 절반까지만 (작물처럼 창고 크기로 정하면 못 채움)
    const madeCap = (c) => (c.from === 'cow-pen' ? Math.floor((this.decorSpeed('cow-pen') * life * 3600 * GOODS_ORDER_SHARE) / COW_EVERY_S) : Infinity);
    const items = {};
    let value = 0;
    picked.forEach((c) => {
      const n = Math.max(3, Math.min(Math.round(this.stockCap * 0.3), madeCap(c), Math.round((units / kinds) * Math.min(1, Math.sqrt(40 / c.sell)))));
      items[c.id] = n;
      value += n * c.sell;
    });
    const coins = Math.round((value * this.orderMult) / 10) * 10;
    const fert = rand() < 0.3 ? Math.max(2, Math.ceil(units / 8)) : 0;
    const who = ORDER_FROM[Math.floor(rand() * ORDER_FROM.length)];
    return { id: s.nextOrder++, from: who, items, coins, fert, expires: Date.now() + life * 3600_000 };
  }
  // ---- 떠돌이 상인 ----
  // 서버가 켜져 있을 때만 옴 (꺼져 있던 동안 왔다 간 셈은 치지 않음). 떠날 시각이 지나면 떠나고 다음 방문을 정함
  // 요정 한 번: 아직 자라는 밭 하나를 골라 물(+FAIRY_WATER) 또는 비료(+FAIRY_FERT). 집은 돌아가며 보냄
  fairyVisit(houses, live, rand = Math.random) {
    const s = this.state;
    const growing = s.plots.map((p, i) => [p, i]).filter(([p]) => p?.crop && p.progress < CROP[p.crop].grow * 0.97);
    if (!growing.length) return false;
    const [, plot] = growing[Math.floor(rand() * growing.length)];
    const house = houses[(this.fairySeq = (this.fairySeq || 0) + 1) % houses.length];
    const queen = house.id === 'fairy-house-queen';
    // 집마다 물 → 비료(여왕은 축복) 차례를 따로 셈
    const turns = (this.fairyTurn ??= {});
    const water = (turns[house.uid] = !turns[house.uid]);
    const kind = water ? 'water' : queen ? 'bless' : 'fert';
    const grow = (k, r) => { const p = s.plots[k], g = CROP[p.crop].grow; p.progress = Math.min(g, p.progress + g * r); };
    let plots = [plot];
    if (kind === 'water') grow(plot, FAIRY_WATER * (queen ? 2 : 1));
    else if (kind === 'fert') grow(plot, FAIRY_FERT);
    else {
      const at = plotTile(s.fields, plot);
      plots = growing.map(([, k]) => k).filter((k) => { const t = plotTile(s.fields, k); return Math.abs(t.i - at.i) <= 1 && Math.abs(t.j - at.j) <= 1; });
      for (const k of plots) grow(k, FAIRY_FERT);
    }
    if (live) this.fairyLog = [...(this.fairyLog || []).slice(-4), { n: this.fairySeq, uid: house.uid, plot, kind, plots }];
    return true;
  }

  // 지금 비가 오나: 소원 우물로 정한 날씨가 있으면 그것, 아니면 30분 단위 날씨
  rainingAt(now = Date.now()) {
    const w = this.state.wish;
    if (w && now < w.until) return w.weather === 'rain';
    return isRaining(now);
  }
  get wishCost() {
    const next = levelNeed(this.level + 1);
    return Math.max(WISH_COST_MIN, Math.round((next * WISH_COST_RATE) / 100) * 100);
  }
  // 소원 우물에 소원 빌기: 우물이 놓여 있어야 하고 wishCost 코인을 냄. 비는 순간부터 WISH_MS 동안 그 날씨
  makeWish(weather, now = Date.now()) {
    const s = this.state;
    if (!WISH_WEATHERS.includes(weather)) return fail('잘못된 날씨');
    if (!s.decor.some((d) => d.id === 'wishing-well')) return fail('소원 우물이 없어요');
    const cost = this.wishCost;
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    s.wish = { weather, until: now + WISH_MS };
    const snow = this.seasonAt(now) === 'winter'; // 겨울엔 비 대신 눈 (효과는 같음)
    this.addLog(weather === 'rain' ? (snow ? '❄️ 소원 우물에 빌었더니 눈이 내려요 (10분)' : '🌧️ 소원 우물에 빌었더니 비가 내려요 (10분)') : '☀️ 소원 우물에 빌었더니 하늘이 맑아졌어요 (10분)');
    return { ok: true };
  }
  // 지금 계절: 소원 우물로 정한 계절이 있으면 그것, 아니면 날짜(이 컴퓨터 시간)대로
  seasonAt(now = Date.now()) {
    const w = this.state.seasonWish;
    return w && now < w.until ? w.season : seasonOfDate(new Date(now));
  }
  get seasonWishCost() {
    return this.wishCost * SEASON_WISH_MULT;
  }
  makeSeasonWish(season, now = Date.now()) {
    const s = this.state;
    if (!SEASONS.includes(season)) return fail('잘못된 계절');
    if (!s.decor.some((d) => d.id === 'wishing-well')) return fail('소원 우물이 없어요');
    const cost = this.seasonWishCost;
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    s.seasonWish = { season, until: now + SEASON_WISH_MS };
    this.addLog({ spring: '🌸 소원 우물에 빌었더니 봄이 왔어요 (1시간)', summer: '☀️ 소원 우물에 빌었더니 여름이 왔어요 (1시간)', autumn: '🍂 소원 우물에 빌었더니 가을이 왔어요 (1시간)', winter: '❄️ 소원 우물에 빌었더니 겨울이 왔어요 (1시간)' }[season]);
    return { ok: true };
  }
  // 눈사람 만들기 (화면이 밭·건물·길·물을 이미 걸러서 보냄 — 서버는 범위·장식·다른 눈사람과 겹침만 확인)
  buildSnowman(i, j, now = Date.now(), rand = Math.random) {
    const s = this.state;
    if (this.seasonAt(now) !== 'winter') return fail('눈사람은 겨울에만 만들 수 있어요');
    if (!this.freeTile(i, j)) return fail('여기엔 만들 수 없어요');
    if (s.snowmen.filter((m) => !m.melted).length >= SNOWMAN_MAX) return fail('눈사람은 {n}개까지 만들 수 있어요', { n: SNOWMAN_MAX });
    s.snowmen = s.snowmen.filter((m) => m.i !== i || m.j !== j); // 녹은 자리엔 다시 만들 수 있음
    const look = Math.floor(rand() * 1000), kind = snowmanKind(look), first = !s.snowmenSeen[kind.id];
    s.snowmen.push({ i, j, at: now, look, melted: 0 });
    if (first) s.snowmenSeen[kind.id] = now;
    this.addLog(first ? '⛄ 새 눈사람: {name} (도감 {n}/{all})' : '⛄ {name|을} 만들었어요', { name: kind.name, n: Object.keys(s.snowmenSeen).length, all: SNOWMAN_KINDS.length });
    return { ok: true, kind: kind.id, first, seen: Object.keys(s.snowmenSeen).length };
  }
  removeSnowman(i, j) {
    const s = this.state, n = s.snowmen.length;
    s.snowmen = s.snowmen.filter((m) => m.i !== i || m.j !== j);
    return n === s.snowmen.length ? fail('눈사람이 없어요') : { ok: true };
  }
  // 겨울이 아니면 녹기 시작, 다 녹은 지 오래면 치움
  meltSnowmen(now = Date.now()) {
    const s = this.state;
    if (!s.snowmen.length) return;
    const winter = this.seasonAt(now) === 'winter';
    for (const m of s.snowmen) if (!winter && !m.melted) m.melted = now;
    s.snowmen = s.snowmen.filter((m) => !m.melted || now - m.melted < SNOWMAN_MELT_MS);
  }
  wishView(now = Date.now()) {
    const w = this.state.wish, sw = this.state.seasonWish, swOn = sw && now < sw.until;
    return {
      season: swOn ? sw.season : null,
      seasonLeftMs: swOn ? sw.until - now : 0,
      seasonCost: this.seasonWishCost,
      naturalSeason: seasonOfDate(new Date(now)),
      weather: w && now < w.until ? w.weather : null,
      leftMs: w ? Math.max(0, w.until - now) : 0,
      cost: this.wishCost,
      natural: isRaining(now) ? 'rain' : 'clear',
    };
  }

  advanceMerchant(now = Date.now(), rand = Math.random) {
    const s = this.state;
    if (this.level < MERCHANT_LEVEL) return;
    const gap = () => (MERCHANT_GAP_S[0] + rand() * (MERCHANT_GAP_S[1] - MERCHANT_GAP_S[0])) * 1000 * (this.hasSkilledPet('fox') ? FOX_MERCHANT_GAP : 1);
    if (s.merchant && now >= s.merchant.until) {
      s.merchant = null;
      s.nextMerchantAt = now + gap();
      this.addLog('🛒 떠돌이 상인이 다음 마을로 떠났어요');
    }
    if (s.merchant) return;
    if (!s.nextMerchantAt) { s.nextMerchantAt = now + MERCHANT_FIRST_S * 1000; return; }
    if (now < s.nextMerchantAt) return;
    const trades = this.makeTrades(rand);
    if (!trades.length) { s.nextMerchantAt = now + gap(); return; }
    // 처음엔 '볼 때까지' 기다림 (최대 MERCHANT_WAIT_S). 화면에서 처음 보면(merchantSeen) 그때부터 MERCHANT_STAY_S
    s.merchant = { id: (s.merchantVisits = (s.merchantVisits || 0) + 1), arrived: now, seen: null, until: now + MERCHANT_WAIT_S * 1000, trades };
    this.addLog('🛒 떠돌이 상인이 왔어요! 귀한 물건을 작물과 바꿔 준대요');
  }
  // 화면이 상인을 처음 보여 줌: 그때부터 MERCHANT_STAY_S 머묾 (두 번째부터는 아무 일 없음)
  merchantSeen(now = Date.now()) {
    const m = this.state.merchant;
    if (!m || now >= m.until) return fail('상인이 없어요');
    if (!m.seen) { m.seen = now; m.until = now + MERCHANT_STAY_S * 1000; }
    return { ok: true };
  }
  // 상인이 내놓는 교환 MERCHANT_TRADES 개: 상인 전용 희귀품 MERCHANT_RARES 개 + 아직 없는 상인 전용 반려동물 1마리.
  // 상인 전용 반려동물을 다 가졌으면 그 자리엔 희귀품을 하나 더 (그것도 다 가졌어도 다시 내놓음 — 여러 개 놓을 수 있음)
  // 값은 창고 작물 1~2가지 (지금 키울 수 있는 것), 개수는 창고 한도에 맞춤
  makeTrades(rand = Math.random) {
    const s = this.state, lv = this.level, cap = this.stockCap || STOCK_PER_LV;
    const owned = (id) => s.decor.some((d) => d.id === id) || s.inventory[id] > 0;
    const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const r = Math.floor(rand() * (k + 1)); [a[k], a[r]] = [a[r], a[k]]; } return a; };
    const ok = (d) => (!d.level || d.level <= lv) && !d.max && ['pets', 'nature', 'village', 'farm'].includes(d.cat);
    // 코인으로 살 수 있는 꾸미기·반려동물 집은 내놓지 않음 (상점에서 사는 게 훨씬 싸서)
    const fresh = (list) => [...shuffle(list.filter((d) => !owned(d.id))), ...shuffle(list.filter((d) => owned(d.id)))];
    const rare = fresh(DECOR.filter((d) => d.merchant && !d.noTrade && !d.pet && ok(d)));
    const pets = fresh(DECOR.filter((d) => d.merchant && !d.noTrade && d.pet && ok(d)));
    const newPet = pets.filter((d) => !owned(d.id)).slice(0, MERCHANT_TRADES - MERCHANT_RARES);
    const items = [...rare.slice(0, MERCHANT_RARES), ...newPet, ...rare.slice(MERCHANT_RARES), ...pets].filter((d, k, a) => a.indexOf(d) === k).slice(0, MERCHANT_TRADES);
    const crops = CROPS.filter((c) => c.level <= lv);
    return items.map((d, k) => {
      const kinds = Math.min(crops.length, 1 + Math.floor(rand() * 2));
      const pool = [...crops], want = {};
      // 희귀품은 창고의 15%, 그 밖은 6% 어치 (토마토 기준 개수 → 작물값에 맞춰)
      const units = Math.max(10, Math.round(cap * (d.merchant ? 0.15 : 0.06)));
      for (let n = 0; n < kinds; n++) {
        const c = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        want[c.id] = Math.max(5, Math.round((units / kinds) * Math.min(1, Math.sqrt(40 / c.sell))));
      }
      return { k, item: d.id, want, done: false };
    });
  }
  merchantTrade(k, rand = Math.random) {
    const s = this.state, m = s.merchant;
    if (!m || Date.now() >= m.until) return fail('떠돌이 상인이 이미 떠났어요');
    const tr = m.trades.find((x) => x.k === k);
    if (!tr) return fail('잘못된 요청');
    if (tr.done) return fail('이미 바꾼 물건이에요');
    for (const [id, n] of Object.entries(tr.want)) if ((s.stock[id] || 0) < n) return fail('📦 창고에 {name|이} 모자라요', { name: ITEM[id].name });
    for (const [id, n] of Object.entries(tr.want)) { s.stock[id] -= n; if (!s.stock[id]) delete s.stock[id]; }
    tr.done = true;
    // 요정의 집은 아주 가끔 여왕 요정의 집으로
    const queen = tr.item === 'fairy-house' && rand() < FAIRY_QUEEN_CHANCE;
    const item = queen ? 'fairy-house-queen' : tr.item;
    s.inventory[item] = (s.inventory[item] || 0) + 1;
    const d = DECOR_BY_ID[item];
    this.addLog(queen ? '👑 떠돌이 상인과 교환: 아주 드문 {name}이 왔어요! → 🔨 꾸미기 보관함' : '🛒 떠돌이 상인과 교환: {name} → 🔨 꾸미기 보관함', { name: d.name });
    return { ok: true, item, queen };
  }

  advanceOrders(dt, live) {
    const s = this.state, now = Date.now();
    for (const o of s.orders.filter((o) => o.expires <= now)) this.addLog('📋 {from}의 주문이 기한이 지나 떨어졌어요', { from: o.from });
    s.orders = s.orders.filter((o) => o.expires > now);
    // 주문은 게시판에 붙는 종이: 게시판이 없으면 붙어 있던 주문도 떨어짐 (보관함에 넣어도)
    if (!this.hasBoard && s.orders.length) {
      s.orders = [];
      this.addLog('📋 게시판이 없어서 붙어 있던 주문이 떨어졌어요 — 꾸미기에서 게시판을 놓으면 다시 받아요');
    }
    const slots = this.orderSlots;
    if (!slots) return;
    if (s.orders.length >= slots) { s.orderAcc = Math.min(s.orderAcc, 1); return; }
    s.orderAcc += (dt / ORDER_EVERY_S) * this.orderRate;
    while (s.orderAcc >= 1 && s.orders.length < slots) {
      s.orderAcc -= 1;
      const o = this.makeOrder();
      s.orders.push(o);
      this.addLog('📋 새 주문: {from} — {items}', { from: o.from, items: orderText(o.items) });
    }
  }
  orderReady(o) {
    return Object.entries(o.items).every(([id, n]) => (this.state.stock[id] || 0) >= n);
  }
  deliverOrder(id) {
    const s = this.state, o = s.orders.find((x) => x.id === id);
    if (!o) return fail('없는 주문이에요');
    if (!this.orderReady(o)) return fail('창고에 작물이 모자라요');
    let value = 0;
    for (const [cid, n] of Object.entries(o.items)) {
      s.stock[cid] -= n;
      if (!s.stock[cid]) delete s.stock[cid];
      value += n * ITEM[cid].sell;
    }
    s.orders = s.orders.filter((x) => x !== o);
    const coins = Math.round(o.coins * (1 + this.orderBonus)); // 하트 5개 레서판다가 있으면 +10%
    s.coins += coins;
    s.lifetime.coins += Math.max(0, coins - value); // 웃돈만큼 레벨에도
    if (o.fert) { s.res.fert += o.fert; s.lifetime.fert += o.fert; }
    s.lifetime.orders = (s.lifetime.orders || 0) + 1;
    this.addLog(o.fert ? '📋 {from}에게 납품 완료! +{coins}🪙 +{fert}🧪' : '📋 {from}에게 납품 완료! +{coins}🪙', { from: o.from, coins, fert: o.fert });
    return { ok: true, coins, fert: o.fert };
  }
  // 주문 거절: 떼어 내면 다음 주문이 조금 빨리 붙음
  declineOrder(id) {
    const s = this.state, o = s.orders.find((x) => x.id === id);
    if (!o) return fail('없는 주문이에요');
    s.orders = s.orders.filter((x) => x !== o);
    s.orderAcc = Math.max(s.orderAcc, 0.5);
    return { ok: true };
  }

  // ---- 반려동물 ----
  // 놓인 집(uid) → { d: 집 장식, pet: 동물 시트 이름, name }
  petHomes() {
    return this.state.decor.flatMap((d) => { const c = DECOR_BY_ID[d.id]; return c?.pet ? [{ d, pet: c.pet, name: c.petName }] : []; });
  }
  petRecord(uid) {
    return (this.state.pets[uid] ||= { love: 0, careAt: 0, patAt: 0, treatAt: 0, giftAcc: 0, gift: null, name: null, skillAcc: 0 });
  }
  // 선물 쌓기·애정 줄이기. 치운 집의 기록은 지움 (다시 놓으면 새 동물)
  advancePets(dt, live, now = Date.now(), rand = Math.random) {
    const s = this.state;
    s.pets ||= {};
    const homes = this.petHomes();
    const alive = new Set(homes.map((h) => String(h.d.uid)));
    for (const k of Object.keys(s.pets)) if (!alive.has(k)) delete s.pets[k];
    for (const { d, pet, name: kind } of homes) {
      const r = this.petRecord(d.uid), name = r.name || kind, sp = petSpecies(pet);
      if (r.careAt && now - r.careAt > PET_DECAY_AFTER_MS) r.love = Math.max(0, r.love - (dt * PET_DECAY_PER_DAY) / 86400);
      const h = petHearts(r.love);
      if (h >= PET_SKILL_HEARTS && sp === 'dog') this.dogFetch(d, r, name, dt, live, rand);
      if (!h || r.gift) continue;
      r.giftAcc += dt / PET_GIFT_EVERY_S;
      if (r.giftAcc < 1) continue;
      r.giftAcc = 0;
      const skill = h >= PET_SKILL_HEARTS;
      // why: 하트 5개 능력으로 늘어난 선물 (받을 때 알림·일지에 이유를 적고, 머리 위 🎁 가 금빛으로 반짝임)
      if (isCat(pet)) r.gift = skill && nightHour(now) ? { fert: PET_GIFT_FERT * h * CAT_NIGHT_MULT, why: 'night' } : { fert: PET_GIFT_FERT * h };
      else if (skill && sp === 'raccoon') {
        const rares = DECOR.filter((x) => x.merchant && !x.noTrade && !x.pet);
        r.gift = rand() < RACCOON_RARE_CHANCE ? { item: rares[Math.floor(rand() * rares.length)].id, why: 'shiny' } : { coins: PET_GIFT_COINS * h * RACCOON_COIN_MULT, why: 'shiny' };
      } else r.gift = { coins: PET_GIFT_COINS * h };
      if (!live) this.addLog(isCat(pet) ? '🎁 {name|이} 사냥한 선물을 물어다 놓았어요' : '🎁 {name|이} 선물을 물어다 놓았어요', { name });
    }
  }
  // 강아지 (하트 5개): DOG_FETCH_S 마다 작물이 있는 밭에서 그 작물 하나를 더 물어 옴 (창고에, 자리가 없으면 판매)
  dogFetch(d, r, name, dt, live, rand) {
    const s = this.state;
    r.skillAcc = (r.skillAcc || 0) + dt / DOG_FETCH_S;
    if (r.skillAcc < 1) return;
    r.skillAcc = 0;
    const planted = s.plots.map((p, i) => (p.crop ? i : -1)).filter((i) => i >= 0);
    if (!planted.length) return;
    const plot = planted[Math.floor(rand() * planted.length)], crop = s.plots[plot].crop;
    const before = this.level;
    if (!this.storeCrop(crop, 1)) s.coins += CROP[crop].sell;
    s.lifetime.coins += CROP[crop].sell;
    this.noteLevel(before);
    this.petFxSeq = (this.petFxSeq || 0) + 1;
    if (live) this.petFx = [...(this.petFx || []).slice(-4), { n: this.petFxSeq, uid: d.uid, kind: 'fetch', plot, crop, emoji: CROP[crop].emoji }];
    this.addLog('🐶 {name|이} 밭에서 {crop}{emoji} 하나를 더 물어 왔어요', { name, crop: CROP[crop].name, emoji: CROP[crop].emoji });
  }
  // 하트 5개 토끼(성장)·고슴도치(비료) 집 둘레 PET_SKILL_RANGE 칸 안의 밭인지
  petSkillNear(species, n) {
    const s = this.state, t = plotTile(s.fields, n);
    return this.petHomes().some(({ d, pet }) => petSpecies(pet) === species && petHearts(s.pets?.[d.uid]?.love) >= PET_SKILL_HEARTS &&
      Math.hypot(d.i + 0.5 - (t.i + 0.5), d.j + 0.5 - (t.j + 0.5)) <= PET_SKILL_RANGE);
  }
  get orderRate() { return this.hasSkilledPet('panda') ? PANDA_ORDER_RATE : 1; }
  get orderBonus() { return this.hasSkilledPet('redpanda') ? REDPANDA_ORDER : 0; }
  hasSkilledPet(species) {
    return this.petHomes().some(({ d, pet }) => petSpecies(pet) === species && petHearts(this.state.pets?.[d.uid]?.love) >= PET_SKILL_HEARTS);
  }
  // 이름 짓기 (하트 4개부터). 빈 이름이면 원래 이름으로
  namePet(uid, raw) {
    const home = this.petHome(uid);
    if (!home) return fail('여기엔 동물이 없어요');
    const r = this.petRecord(uid);
    if (petHearts(r.love) < PET_NAME_HEARTS) return fail('하트 {n}개부터 이름을 지어 줄 수 있어요', { n: PET_NAME_HEARTS });
    if (raw != null && typeof raw !== 'string') return fail('잘못된 요청');
    const name = [...String(raw || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim()].slice(0, PET_NAME_MAX).join('');
    r.name = name || null;
    if (name) this.addLog('🏷️ {kind}에게 \'{name}\' 이름을 지어 줬어요', { kind: home.name, name });
    return { ok: true, name: r.name };
  }
  petHome(uid) {
    const d = this.decorByUid(uid), c = d && DECOR_BY_ID[d.id];
    return c?.pet ? { d, pet: c.pet, name: c.petName } : null;
  }
  // 쓰다듬기: 애정 +4 (같은 동물은 15초에 한 번). 반응은 화면이 늘 보여 줌
  petAnimal(uid) {
    const home = this.petHome(uid);
    if (!home) return fail('여기엔 동물이 없어요');
    const r = this.petRecord(uid), now = Date.now(), before = petHearts(r.love);
    let gained = 0;
    if (now - r.patAt >= PET_PAT_COOLDOWN_MS) {
      gained = Math.min(100, r.love + PET_PAT_LOVE) - r.love;
      r.love += gained;
      this.state.lifetime.pats = (this.state.lifetime.pats || 0) + 1;
      r.patAt = r.careAt = now;
    }
    this.heartLog(home, before, r);
    return { ok: true, gained, hearts: petHearts(r.love) };
  }
  // 간식: 🪙30, 애정 +12 (5분에 한 번)
  treatAnimal(uid) {
    const home = this.petHome(uid);
    if (!home) return fail('여기엔 동물이 없어요');
    const s = this.state, r = this.petRecord(uid), now = Date.now(), before = petHearts(r.love);
    const wait = PET_TREAT_COOLDOWN_MS - (now - r.treatAt);
    if (wait > 0) return fail('{name|은} 아직 배불러요 — {m}분 뒤에 다시', { name: home.name, m: Math.ceil(wait / 60_000) });
    if (s.coins < PET_TREAT_COST) return fail('🪙 코인이 부족해요');
    s.coins -= PET_TREAT_COST;
    const gained = Math.min(100, r.love + PET_TREAT_LOVE) - r.love;
    r.love += gained;
    r.treatAt = r.careAt = now;
    this.heartLog(home, before, r);
    return { ok: true, gained, hearts: petHearts(r.love) };
  }
  heartLog(home, before, r) {
    const h = petHearts(r.love);
    if (h > before) this.addLog('💕 {name|과} 더 친해졌어요 (하트 {h}개)', { name: r.name || home.name, h });
  }
  // 물어 온 선물 받기
  collectGift(uid) {
    const home = this.petHome(uid);
    const r = home && this.state.pets[uid];
    if (!r?.gift) return fail('받을 선물이 없어요');
    const s = this.state, g = r.gift;
    r.gift = null;
    if (g.coins) { s.coins += g.coins; s.lifetime.coins += g.coins; }
    if (g.fert) { s.res.fert += g.fert; s.lifetime.fert += g.fert; }
    if (g.item) s.inventory[g.item] = (s.inventory[g.item] || 0) + 1;
    const name = r.name || home.name;
    if (g.item) this.addLog('✨ {name|이} 반짝이는 {item}을 주워 왔어요! (🔨 꾸미기 보관함)', { name, item: DECOR_BY_ID[g.item].name });
    else if (g.why === 'night') this.addLog('🎁 {name|이} 밤새 창고를 지키며 사냥한 {gift}을 가져왔어요 (🌙 ×{m})', { name, gift: `🧪${g.fert}`, m: CAT_NIGHT_MULT });
    else if (g.why === 'shiny') this.addLog('🎁 {name|이} 반짝이는 것들을 주워 {gift}을 가져왔어요 (✨ ×{m})', { name, gift: `🪙${g.coins}`, m: RACCOON_COIN_MULT });
    else this.addLog(isCat(home.pet) ? '🎁 {name|이} 사냥해서 {gift}을 가져왔어요' : '🎁 {name|이} {gift}을 가져왔어요', { name, gift: g.coins ? `🪙${g.coins}` : `🧪${g.fert}` });
    return { ok: true, gift: g };
  }

  // 칸마다 벌통 성장 보너스 (0 ~ HIVE_MAX). 벌통 칸 중심과 밭 칸 중심 거리로 잼
  hiveBonus() {
    const s = this.state;
    const hives = s.decor.filter((d) => d.id === 'beehive');
    return s.plots.map((_, n) => {
      if (!hives.length) return 0;
      const t = plotTile(s.fields, n);
      const k = hives.filter((h) => Math.hypot(h.i - t.i, h.j - t.j) <= HIVE_RANGE).length;
      return Math.min(HIVE_MAX, k * HIVE_BONUS);
    });
  }

  // 빈 칸에 심을 작물: 그 칸에 마지막으로 심었던 것, 처음이면 플레이어가 마지막으로 심은 씨앗
  seedFor(i) {
    const s = this.state;
    // 알아서 심기: 예약한 칸은 예약한 작물을 한 번, 나머지는 그때그때 가장 이득인 작물
    const p = s.plots[i];
    if (p?.auto && this.level >= AUTO_PICK_LEVEL) return p.pin && CROP[p.pin] && CROP[p.pin].level <= this.level ? p.pin : this.smartCrop(i);
    const last = s.plots[i]?.last;
    return last && CROP[last] && CROP[last].level <= this.level ? last : s.seed && CROP[s.seed] ? s.seed : CROPS[0].id;
  }
  // 알아서 심기: 밭 한 칸이 1초에 버는 값(판매가 ÷ 자라는 시간)이 가장 큰 작물.
  // 주문 품목은 창고 + 자라는 밭(+ 일꾼이 심으러 가는 칸)으로 모자라면 먼저, 공방 재료는 모자랄 때만 공방 배율을 쳐 줌
  // → 평소엔 가장 비싼 작물, 주문이 있거나 공방이 재료를 기다리면 그만큼 섞어 심음. i: 고르는 칸 (그 칸은 세지 않음)
  smartCrop(i = -1) {
    const s = this.state, lv = this.level;
    const crops = CROPS.filter((c) => c.level <= lv);
    const have = { ...s.stock };
    s.plots.forEach((p, k) => { if (k !== i && p.crop) have[p.crop] = (have[p.crop] || 0) + 1; });
    for (const j of this.jobs.values()) if (j.kind === 'plant' && j.plot !== i) have[j.crop] = (have[j.crop] || 0) + 1;
    const speed = 1 + 0.15 * s.upgrades.sprinkler;
    const mult = {};
    const bump = (id, m) => { mult[id] = Math.max(mult[id] || 1, m); };
    for (const [wid, w] of Object.entries(WORKSHOPS)) {
      const shops = s.paused?.[wid] ? 0 : s.decor.filter((d) => d.id === wid).length; // 멈춘 공방은 재료를 기다리지 않음
      const ins = w.inputs.filter((id) => CROP[id] && CROP[id].level <= lv);
      if (!shops || !ins.length) continue;
      // 한 번 자라는 동안 공방이 쓰는 양만큼은 공방 값으로 (그보다 많이 있으면 그냥 판매가)
      const pipe = ins.reduce((a, id) => a + (have[id] || 0), 0);
      for (const id of ins) if (pipe < (shops * CROP[id].grow) / speed / w.every) bump(id, w.mult);
    }
    // 주문: 기한이 가까운 주문부터, 창고 + 자라는 밭으로 모자란 품목을 먼저 채움 (값이 싸도 — 웃돈·비료·레벨 보너스)
    if (this.stockCap) {
      for (const o of [...s.orders].sort((a, b) => a.expires - b.expires)) {
        const miss = Object.entries(o.items).find(([id, n]) => CROP[id] && CROP[id].level <= lv && (have[id] || 0) < n);
        if (miss) return miss[0];
      }
    }
    const value = (c) => (c.sell * (mult[c.id] || 1)) / c.grow;
    return crops.sort((a, b) => value(b) - value(a))[0].id;
  }
  // 칸마다 알아서 심기 켜기/끄기 (Lv.AUTO_PICK_LEVEL 부터)
  setPlotAuto(plots, on) {
    const s = this.state;
    if (this.level < AUTO_PICK_LEVEL) return fail('농장 레벨 {n}부터 쓸 수 있어요', { n: AUTO_PICK_LEVEL });
    if (!Array.isArray(plots)) return fail('잘못된 요청');
    const ids = [...new Set(plots)].filter((i) => isIndex(i, s.plots) && s.plots[i]);
    if (!ids.length) return fail('잘못된 요청');
    let n = 0;
    for (const i of ids) {
      const p = s.plots[i];
      if (!!p.auto === !!on) continue;
      if (on) p.auto = true; else delete p.auto;
      n++;
    }
    if (n) this.addLog(on ? '🤖 밭 {n}칸: 알아서 심기 켬' : '🤖 밭 {n}칸: 알아서 심기 끔', { n });
    return { ok: true, count: n };
  }
  // 실제로 심을 작물: 원래 심던 작물(seedFor)을 살 수 있으면 그것, 모자라면 지금 자원으로 살 수 있는 것 중 가장 비싸게 팔리는 것.
  // reserved: 다른 일꾼이 이미 맡아 둔 씨앗값. 아무것도 못 사면 null
  // 다음 작물 예약: 칸이 기억하는 작물(last)을 바꿔 둠. 지금 자라는 건 그대로, 거둔 뒤 일꾼·파종기가 이걸 심음
  // cropId 가 null 이면 예약 취소 (기억은 지금 자라는 작물로, 알아서 심기면 다시 알아서)
  reservePlots(plots, cropId) {
    const s = this.state, c = cropId == null ? null : own(CROP, cropId);
    if ((cropId != null && !c) || !Array.isArray(plots)) return fail('잘못된 요청');
    if (c && c.level > this.level) return fail('레벨 {n} 필요', { n: c.level });
    const ids = [...new Set(plots)].filter((i) => isIndex(i, s.plots) && s.plots[i]);
    if (!ids.length) return fail('예약할 밭이 없어요');
    let n = 0;
    for (const i of ids) {
      const p = s.plots[i];
      if (!c || c.id === p.crop) { // 취소 (또는 지금 작물로 되돌림)
        if (p.pin || (p.crop && p.last !== p.crop)) { delete p.pin; if (p.crop) p.last = p.crop; n++; }
        continue;
      }
      if (p.last !== c.id || p.pin !== c.id) { p.last = c.id; p.pin = c.id; n++; }
    }
    if (n && c) this.addLog('🔖 밭 {n}칸: 다음엔 {emoji} {name}', { n, emoji: c.emoji, name: c.name });
    return { ok: true, count: n };
  }
  // 칸마다 자동 파종 멈추기(on)·다시 하기. 멈춘 칸은 일꾼·파종기가 심지 않고(수확은 함), 직접 심기만
  setPlotHold(plots, on) {
    const s = this.state;
    if (!Array.isArray(plots)) return fail('잘못된 요청');
    const ids = [...new Set(plots)].filter((i) => isIndex(i, s.plots) && s.plots[i]);
    if (!ids.length) return fail('잘못된 요청');
    let n = 0;
    for (const i of ids) {
      const p = s.plots[i];
      if (!!p.hold === on) continue;
      if (on) p.hold = true; else delete p.hold;
      n++;
    }
    if (n) this.addLog(on ? '✋ 밭 {n}칸: 자동 파종 멈춤' : '🌱 밭 {n}칸: 자동 파종 다시', { n });
    return { ok: true, count: n };
  }
  // 갈아엎기: 자라는 작물을 버리고(씨앗값은 돌려받지 못함) 바로 새 작물을 심음
  replow(i, cropId) {
    const s = this.state, c = CROP[cropId];
    if (!isIndex(i, s.plots) || !s.plots[i] || !c) return fail('잘못된 요청');
    const p = s.plots[i];
    if (!p.crop) return this.plant(i, cropId);
    if (c.level > this.level) return fail('레벨 {n} 필요', { n: c.level });
    if (!this.canAfford(cropId)) return fail('자원이 모자라서 새로 심을 수 없어요');
    const old = CROP[p.crop];
    s.plots[i] = emptyPlot(cropId, null, p.auto, p.hold);
    this.plant(i, cropId, true);
    this.addLog('⛏️ {e1} {n1} 갈아엎고 {e2} {n2} 심음', { e1: old.emoji, n1: old.name, e2: c.emoji, n2: c.name });
    return { ok: true };
  }
  pickCrop(i, reserved = {}) {
    if (this.state.plots[i]?.hold) return null; // 이 칸은 자동 파종 멈춤
    const ok = (c) => c.level <= this.level && Object.entries(c.cost).every(([k, v]) => this.state.res[k] - (reserved[k] || 0) >= v);
    const want = CROP[this.seedFor(i)];
    // 자원이 모자라면 다른 작물로 대신 심지 않고 자원이 모일 때까지 비워 둠 (예약·알아서·기억한 작물 모두)
    // (대신 심으면 자원이 빠듯할 때마다 싼 작물이 섞여 심기고, 고른 작물을 심을 자원이 영영 안 모임)
    return ok(want) ? want.id : null;
  }
  // 자원이 모자라 쉬는 빈 칸: 칸 수 + 무엇이 모자란지 (✋ 멈춘 칸은 빼고)
  waitingPlots() {
    const s = this.state, lack = new Set();
    let n = 0;
    s.plots.forEach((p, i) => {
      if (!p || p.crop || p.hold) return;
      const c = CROP[this.seedFor(i)];
      const short = Object.entries(c.cost).filter(([k, v]) => s.res[k] < v).map(([k]) => k);
      if (short.length) { n++; short.forEach((k) => lack.add(k)); }
    });
    return { n, lack: [...lack] };
  }
  canAfford(cropId) {
    return Object.entries(CROP[cropId].cost).every(([k, v]) => this.state.res[k] >= v);
  }

  // 일꾼 농사: 밖에 있는 일꾼마다 한 번에 일 하나.
  // - 수확: 다 자란 칸에 들어가 거두고, 자원이 되면 그 자리에 바로 다시 심고 나온다
  // - 파종: 빈 칸에 심는다
  // 다 자란 칸이 끊이지 않으면 파종이 영영 밀리므로, 심을 수 있는 빈 칸이 있으면 수확과 파종을 번갈아 맡는다.
  // 일감을 받으면 JOB_WALK_MS 동안 걸어가고(화면에서 그 일꾼이 그 칸으로 감), 도착하면 실제로 한다.
  farmWork(workers, now) {
    const s = this.state;
    const ids = new Set(workers.map((w) => w.id));
    for (const id of [...this.jobs.keys()]) if (!ids.has(id)) this.jobs.delete(id); // 퇴근한 일꾼의 일은 취소
    this.lastKind ||= new Map();
    const crewPlant = (i, cropId) => {
      if (!cropId || !this.plant(i, cropId, true, s.plots[i].last).ok) return;
      const c = CROP[cropId];
      this.addLog('🧑‍🌾 {emoji} {name} 심음', { emoji: c.emoji, name: c.name }); // 일꾼이 심은 것도 일지에 (직접 심을 때처럼 씨앗 기억은 안 함)
    };
    // 끝난 일 처리 (그사이 상황이 바뀌었으면 그냥 넘어감)
    for (const [id, job] of this.jobs) {
      if (now < job.doneAt) continue;
      this.jobs.delete(id);
      const p = s.plots[job.plot];
      if (!p) continue;
      if (job.kind === 'harvest' && p.crop && p.progress >= CROP[p.crop].grow) {
        this.harvest(job.plot, 'crew');
        if (!s.plots[job.plot].crop) crewPlant(job.plot, this.pickCrop(job.plot)); // 거둔 자리에 바로 다시
      } else if (job.kind === 'plant' && !p.crop) crewPlant(job.plot, job.crop);
    }
    // 쉬는 일꾼에게 새 일
    const taken = new Set([...this.jobs.values()].map((j) => j.plot));
    for (const w of workers) {
      if (this.jobs.has(w.id)) continue;
      const ripe = s.plots.findIndex((p, i) => !taken.has(i) && p.crop && p.progress >= CROP[p.crop].grow);
      // 파종: 이미 다른 일꾼이 맡은 씨앗값까지 빼고 살 수 있을 때만
      const reserved = { sun: 0, water: 0 };
      for (const j of this.jobs.values()) if (j.kind === 'plant') for (const [k, v] of Object.entries(CROP[j.crop].cost)) reserved[k] += v;
      const empty = s.plots.findIndex((p, i) => !taken.has(i) && !p.crop && this.pickCrop(i, reserved));
      const plantJob = empty >= 0 ? { plot: empty, kind: 'plant', crop: this.pickCrop(empty, reserved) } : null;
      const harvestJob = ripe >= 0 ? { plot: ripe, kind: 'harvest' } : null;
      // 방금 수확했으면 이번엔 파종 먼저 (번갈아)
      const job = this.lastKind.get(w.id) === 'harvest' ? plantJob || harvestJob : harvestJob || plantJob;
      if (!job) continue; // 이 일꾼은 할 일이 없음
      this.lastKind.set(w.id, job.kind);
      job.doneAt = now + JOB_WALK_MS;
      this.jobs.set(w.id, job);
      taken.add(job.plot);
    }
  }

  // ---- 플레이어 행동 ----
  act(action) {
    switch (action.type) {
      case 'plant': return this.plant(action.plot, action.crop);
      case 'harvest': return this.harvest(action.plot);
      case 'harvestAll': return this.harvestAll();
      case 'fertilize': return this.fertilize(action.plot);
      case 'upgrade': return this.upgrade(action.id);
      case 'buyDecor': return this.buyDecor(action.id);
      case 'placeDecor': return this.placeDecor(action);
      case 'buyPlaceDecor': return this.buyPlaceDecor(action);
      case 'moveDecor': return this.moveDecor(action);
      case 'storeDecor': return this.storeDecor(action.uid);
      case 'moveBuilding': return this.moveBuilding(action);
      case 'buyBuilding': return this.buyBuilding(action.id);
      case 'placeBuilding': return this.placeBuilding(action);
      case 'paintGround': return this.paintGround(action.tiles);
      case 'placeField': return this.placeField(action);
      case 'clearTrees': return this.clearTrees(action.tiles);
      case 'moveField': return this.moveField(action);
      case 'petAnimal': return this.petAnimal(action.uid);
      case 'sellStock': return this.sellStock(action.crop ?? null, action.n ?? null, !!action.keep);
      case 'reservePlots': return this.reservePlots(action.plots, action.crop);
      case 'setPlotHold': return this.setPlotHold(action.plots, !!action.on);
      case 'setPlotAuto': return this.setPlotAuto(action.plots, action.on);
      case 'pauseWorkshop': return this.pauseWorkshop(action.id, action.on);
      case 'upgradeDecor': return this.upgradeDecor(action.uid);
      case 'replow': return this.replow(action.plot, action.crop);
      case 'deliverOrder': return this.deliverOrder(action.id);
      case 'merchantTrade': return this.merchantTrade(action.k);
      case 'merchantSeen': return this.merchantSeen();
      case 'makeWish': return this.makeWish(action.weather);
      case 'seasonWish': return this.makeSeasonWish(action.season);
      case 'buildSnowman': return this.buildSnowman(action.i, action.j);
      case 'removeSnowman': return this.removeSnowman(action.i, action.j);
      case 'declineOrder': return this.declineOrder(action.id);
      case 'treatAnimal': return this.treatAnimal(action.uid);
      case 'collectGift': return this.collectGift(action.uid);
      case 'namePet': return this.namePet(action.uid, action.name);
      case 'reset':
        this.state = freshState();
        return { ok: true };
      default: return fail('알 수 없는 행동');
    }
  }

  // 예전 세이브 → 건물·길·허수아비·태양광을 옮길 수 있는 구조로
  // keepLast: 대신 심을 때 그 칸의 원래 작물 기억(last)을 바꾸지 않음
  plant(i, cropId, silent = false, keepLast = null) {
    const s = this.state;
    if (!isIndex(i, s.plots)) return fail('잘못된 요청');
    const p = s.plots[i];
    const c = own(CROP, cropId);
    if (!p || !c) return fail('잘못된 요청');
    if (p.crop) return fail('이미 작물이 있어요');
    if (c.level > this.level) return fail('레벨 {n} 필요', { n: c.level });
    for (const [k, v] of Object.entries(c.cost)) {
      if (s.res[k] < v) return fail(k === 'sun' ? '☀️ 햇빛이 부족해요 — Claude 를 더 써보세요!' : '💧 물이 부족해요 — Claude 를 더 써보세요!');
    }
    for (const [k, v] of Object.entries(c.cost)) { s.res[k] -= v; this.flowAdd(k, 'Out', v); }
    s.plots[i] = { crop: cropId, progress: 0, last: keepLast || cropId };
    if (p.pin && p.pin !== cropId) s.plots[i].pin = p.pin; // 예약한 작물을 심을 때까지 예약은 남김
    if (p.auto) s.plots[i].auto = true;
    if (p.hold) s.plots[i].hold = true;
    if (!silent) { s.seed = cropId; this.addLog('{emoji} {name} 심음', { emoji: c.emoji, name: c.name }); } // 직접 심은 씨앗 = 일꾼이 새 칸에 심을 씨앗
    return { ok: true };
  }

  harvest(i, auto = false) {
    const s = this.state;
    if (!isIndex(i, s.plots)) return fail('잘못된 요청');
    const p = s.plots[i];
    if (!p || !p.crop) return fail('빈 밭이에요');
    const c = CROP[p.crop];
    if (p.progress < c.grow) return fail('아직 자라는 중이에요');
    // 농장 레벨은 거둔 작물의 값으로 오름 (창고에 쌓아 둬도). 창고에 자리가 있으면 쌓고, 없으면 바로 판매
    const t = this.day; // 세기 전에 오늘 기록부터
    const before = this.level; // 코인을 더하기 전 레벨
    s.lifetime.coins += c.sell;
    s.lifetime.harvests += 1;
    t.crops[c.id] = (t.crops[c.id] || 0) + 1;
    const stored = this.storeCrop(c.id) > 0;
    if (!stored) s.coins += c.sell;
    s.plots[i] = emptyPlot(p.last || c.id, p.pin, p.auto, p.hold); // 대신 심었던 작물이어도 그 칸의 원래 작물·예약·알아서·파종 멈춤을 기억
    this.addLog(stored ? '{who}{emoji} {name} 수확 → 📦 창고' : '{who}{emoji} {name} 수확 +{coins}🪙', { who: auto === 'crew' ? '🧑‍🌾 ' : auto ? '🤖 ' : '', emoji: c.emoji, name: c.name, coins: c.sell });
    this.noteLevel(before);
    if (s.upgrades.autoPlant && !this.crewOut) { // 일꾼이 나와 있으면 파종도 일꾼이
      const next = this.pickCrop(i);
      if (next) this.plant(i, next, true, s.plots[i].last);
    }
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
    return n ? { ok: true } : fail('수확할 작물이 없어요');
  }

  fertilize(i) {
    const s = this.state;
    if (!isIndex(i, s.plots)) return fail('잘못된 요청');
    const p = s.plots[i];
    if (!p || !p.crop) return fail('빈 밭이에요');
    const c = CROP[p.crop];
    if (p.progress >= c.grow) return fail('이미 다 자랐어요');
    if (s.res.fert < c.fert) return fail('🧪 비료 {n}개 필요', { n: c.fert });
    s.res.fert -= c.fert;
    const r = this.fertPower * (this.petSkillNear('hedgehog', i) ? 1 + HEDGEHOG_FERT : 1);
    p.progress = Math.min(c.grow, p.progress + c.grow * r);
    this.addLog('🧪 {name}에 비료 (성장 +{p}%)', { name: c.name, p: Math.round(r * 100) });
    return { ok: true };
  }

  upgrade(id) {
    const s = this.state;
    const u = own(UPGRADE, id);
    if (!u) return fail('잘못된 업그레이드');
    const lv = s.upgrades[id];
    if (lv >= this.maxLevel(id)) return fail(id === 'plots' ? '이 구획은 다 넓혔어요 — 상점에서 새 밭 구획을 사세요' : '최대 레벨이에요');
    const need = this.upgradeNeed(id);
    if (need) return fail(need.k, need.v);
    const cost = u.cost(lv);
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    s.upgrades[id] = lv + 1;
    if (id === 'plots') s.plots.push(emptyPlot(), emptyPlot());
    if (id === 'solar') s.inventory.solar = (s.inventory.solar || 0) + 1;
    if (id === 'field') s.inventory.field = (s.inventory.field || 0) + 1;
    this.addLog(id === 'solar' ? '{emoji} {name} Lv.{lv} — 🔨 꾸미기에서 원하는 곳에 놓아 주세요' : '{emoji} {name} Lv.{lv}', { emoji: u.emoji, name: u.name, lv: lv + 1 });
    return { ok: true };
  }

  // ---- 꾸미기 ----
  buyDecor(id) {
    const s = this.state;
    const d = own(DECOR_BY_ID, id);
    if (!d || d.cost == null) return fail('살 수 없는 장식이에요');
    if (d.level && this.level < d.level) return fail('농장 레벨 {n}부터 살 수 있어요', { n: d.level });
    if (d.max && s.decor.filter((x) => x.id === id).length + (s.inventory[id] || 0) >= d.max) return fail('{name|은} {n}개만 있으면 돼요', { name: d.name, n: d.max });
    if (s.coins < d.cost) return fail('🪙 코인이 부족해요');
    s.coins -= d.cost;
    s.inventory[id] = (s.inventory[id] || 0) + 1;
    this.addLog('🛒 {name} 구매', { name: d.name });
    return { ok: true };
  }

  // 화면 쪽에서 건물·길·밭을 이미 걸러서 보낸다. 서버는 범위와 겹침만 확인
  // n: 놓을 장식의 발자국 (n×n 칸, 뒤쪽 모서리 i,j 부터)
  freeTile(i, j, exceptUid = 0, n = 1) {
    if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j) || !inMap(i + n - 1) || !inMap(j + n - 1)) return false;
    if ((this.state.snowmen || []).some((m) => !m.melted && i <= m.i && m.i < i + n && j <= m.j && m.j < j + n)) return false;
    return !this.state.decor.some((d) => {
      if (d.uid === exceptUid) return false;
      const m = footOf(d.id);
      return i < d.i + m && d.i < i + n && j < d.j + m && d.j < j + n;
    });
  }
  decorByUid(uid) {
    return Number.isInteger(uid) ? this.state.decor.find((d) => d.uid === uid) : undefined;
  }

  placeDecor({ id, i, j, flip, size }) {
    const s = this.state;
    if (!own(DECOR_BY_ID, id)) return fail('잘못된 장식');
    if (!(s.inventory[id] > 0)) return fail('가지고 있지 않아요 — 먼저 구매하세요');
    if (!this.freeTile(i, j, 0, footOf(id))) return fail('여기엔 놓을 수 없어요');
    s.inventory[id] -= 1;
    const d = { id, i, j, flip: !!flip, uid: s.nextUid++ };
    if (Number.isInteger(size) && size >= 0 && size < TREE_SIZE_STEPS) d.size = size; // 나무 크기 단계 (그림 고르기는 화면 쪽)
    s.decor.push(d);
    return { ok: true };
  }

  // 연속 놓기: 칸이 비었는지 먼저 보고, 하나 사서 바로 그 자리에 놓음 (못 놓을 자리면 코인을 쓰지 않음)
  buyPlaceDecor(action) {
    if (!own(DECOR_BY_ID, action.id)) return fail('잘못된 장식');
    if (!this.freeTile(action.i, action.j, 0, footOf(action.id))) return fail('여기엔 놓을 수 없어요');
    const r = this.buyDecor(action.id);
    if (!r.ok) return r;
    return this.placeDecor(action);
  }

  moveDecor({ uid, i, j, flip, size }) {
    const d = this.decorByUid(uid);
    if (!d) return fail('없는 장식이에요');
    if (!this.freeTile(i, j, uid, footOf(d.id))) return fail('여기엔 놓을 수 없어요');
    Object.assign(d, { i, j, flip: !!flip });
    if (Number.isInteger(size) && size >= 0 && size < TREE_SIZE_STEPS) d.size = size;
    return { ok: true };
  }

  storeDecor(uid) {
    const s = this.state;
    const d = this.decorByUid(uid);
    if (!d) return fail('없는 장식이에요');
    if (d.lv) return fail('증축한 건물은 보관할 수 없어요 — 집어서 옮길 수는 있어요');
    s.decor.splice(s.decor.indexOf(d), 1);
    s.inventory[d.id] = (s.inventory[d.id] || 0) + 1;
    return { ok: true };
  }

  // 밭 확장 한도는 놓인 구획 수에 따라 늘어남
  // 지금 올릴 수 있는 레벨 한도 (Infinity = 끝없음). 밭 확장은 놓은 구획 수, 새 밭 구획은 농장 레벨에 달림
  maxLevel(id) {
    if (id === 'plots') return 6 * this.state.fields.length;
    if (id === 'field') return FIELD_START + FIELD_UNLOCK.filter((n) => this.level >= n).length;
    return UPGRADE[id].max;
  }
  // 레벨이 올랐으면 기록에 남기고, 그 레벨에 열린 것도 함께 알림
  noteLevel(before) {
    for (let n = before + 1; n <= this.level; n++) {
      this.addLog('🎉 농장 레벨 {n} 달성!', { n });
      for (const c of CROPS) if (c.level === n) this.addLog('{emoji} 새 작물: {name|을} 심을 수 있어요', { emoji: c.emoji, name: c.name });
      if (FIELD_UNLOCK.includes(n)) this.addLog('🌾 밭 구획을 하나 더 살 수 있어요 (상점)');
      const ds = DECOR.filter((d) => d.level === n);
      if (ds.length) this.addLog('🔨 꾸미기에 새로 열렸어요: {names}', { names: ds.map((d) => d.name).join(', ') });
      if (n === AUTO_PICK_LEVEL) this.addLog('🤖 알아서 심기가 열렸어요 — 밭을 우클릭해서 한 칸이나 밭 전체(4×4)에 켤 수 있어요');
      if (n === MERCHANT_LEVEL) this.addLog('🛒 이제 떠돌이 상인이 가끔 찾아와요 — 창고 작물로 귀한 꾸미기·반려동물을 바꿔 줘요');
      // 선물: 판매가 아니라 누적 수익(레벨)에는 안 셈
      const g = levelGift(n);
      if (n > 1) { this.state.coins += g.coins; this.state.res.fert += g.fert; this.addLog('🎁 레벨 {n} 선물: +{c}🪙 · 🧪 +{f}', { n, c: g.coins.toLocaleString('en-US'), f: g.fert }); }
    }
  }
  // 살 수 없는 이유 (없으면 null)
  upgradeNeed(id) {
    const s = this.state;
    if (BUILDING_BY_ID[id] && !s.buildings[id]) return msg('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: BUILDING_BY_ID[id].name });
    if (id !== 'field') return null;
    if (s.inventory.field > 0) return msg('먼저 가지고 있는 밭 구획을 🔨 꾸미기에서 놓아 주세요');
    if (s.plots.length < FIELD_PLOTS * s.fields.length) return msg('지금 밭을 16칸까지 다 넓혀야 해요 (밭 확장)');
    return null;
  }

  // 새 밭 구획 놓기 / 구획 옮기기 (겹침은 화면 쪽에서 확인)
  placeField({ i, j }) {
    const s = this.state;
    if (!(s.inventory.field > 0)) return fail('가지고 있는 밭 구획이 없어요');
    if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) return fail('여기엔 놓을 수 없어요');
    // 앞 구획이 다 찼을 때만 살 수 있으므로 plots 길이 = 16 × 구획 수 → 새 구획 칸은 그 뒤에 붙는다
    s.plots.length = FIELD_PLOTS * s.fields.length;
    s.inventory.field -= 1;
    s.fields.push({ i, j });
    for (let n = 0; n < BASE_PLOTS; n++) s.plots.push(emptyPlot());
    this.addLog('🌾 새 밭 구획 ({n}번째)', { n: s.fields.length });
    return { ok: true };
  }
  moveField({ index, i, j }) {
    const s = this.state;
    if (!isIndex(index, s.fields)) return fail('없는 밭이에요');
    if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) return fail('여기엔 놓을 수 없어요');
    Object.assign(s.fields[index], { i, j });
    return { ok: true };
  }

  // 효과 건물 사기 → 인벤토리에 1개. 짓는 건 placeBuilding
  buyBuilding(id) {
    const s = this.state;
    const b = own(BUILDING_BY_ID, id);
    if (!b) return fail('살 수 없는 건물이에요');
    if (s.buildings[id] || s.inventory[id] > 0) return fail('{name|은} 하나만 지을 수 있어요', { name: b.name });
    if (s.coins < b.cost) return fail('🪙 코인이 부족해요');
    s.coins -= b.cost;
    s.inventory[id] = 1;
    this.addLog('🛒 {name} 구매 — 🔨 꾸미기에서 지을 곳에 놓아 주세요', { name: b.name });
    return { ok: true };
  }
  // 산 건물 짓기 (겹침은 화면 쪽에서 확인. 서버는 범위만). 처음 지으면 효과 Lv.1
  placeBuilding({ id, i, j, flip }) {
    const s = this.state;
    const b = own(BUILDING_BY_ID, id);
    if (!b || !(s.inventory[id] > 0)) return fail('가지고 있는 건물이 없어요');
    if (s.buildings[id]) return fail('이미 지었어요');
    if (!Number.isFinite(i) || !Number.isFinite(j) || !inMap(i) || !inMap(j)) return fail('여기엔 놓을 수 없어요');
    s.inventory[id] -= 1;
    s.buildings[id] = { i, j, flip: !!flip };
    if (!s.upgrades[id]) s.upgrades[id] = 1;
    this.addLog('🏗️ {name} 완공! {perk} — 상점에서 Lv 를 올릴 수 있어요', { name: b.name, perk: b.perk });
    return { ok: true };
  }

  // 건물 옮기기 (겹침은 화면 쪽에서 확인. 서버는 범위만)
  moveBuilding({ id, i, j, flip }) {
    const b = own(this.state.buildings, id);
    if (!b) return fail('없는 건물이에요');
    if (!inMap(i) || !inMap(j)) return fail('여기엔 놓을 수 없어요');
    Object.assign(b, { i, j, flip: !!flip });
    return { ok: true };
  }

  // 나무 베기: tiles = [[i, j], ...] → 그 칸의 숲 나무를 영구히 없앰
  clearTrees(tiles) {
    if (!Array.isArray(tiles) || tiles.length > 2000) return fail('잘못된 요청');
    let n = 0;
    for (const t of tiles) {
      if (!Array.isArray(t)) continue;
      const [i, j] = t;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) continue;
      const k = `${i},${j}`;
      if (!this.state.cleared[k]) { this.state.cleared[k] = 1; n++; }
    }
    if (n) this.state.groundVer = (this.state.groundVer || 0) + 1;
    return { ok: true };
  }

  // 길 칠하기: tiles = [[i, j, 'path' | 'stone' | 'leaves' | null], ...]
  paintGround(tiles) {
    if (!Array.isArray(tiles) || tiles.length > 500) return fail('잘못된 요청');
    const g = this.state.ground;
    for (const t of tiles) {
      if (!Array.isArray(t)) continue;
      const [i, j, kind] = t;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) continue;
      if (kind === 'path' || kind === 'stone' || kind === 'leaves') g[`${i},${j}`] = kind;
      else if (kind === null) delete g[`${i},${j}`];
    }
    this.state.groundVer = (this.state.groundVer || 0) + 1;
    return { ok: true };
  }

  // 클라이언트로 보낼 스냅샷
  view() {
    const s = this.state, lv = this.level;
    return {
      coins: s.coins,
      res: s.res,
      lifetime: s.lifetime,
      achDone: Object.keys(s.achievements || {}).length,
      achTotal: ACHIEVEMENTS.length,
      level: this.level,
      nextLevel: levelNeed(this.level + 1),
      autoPickLevel: AUTO_PICK_LEVEL,
      smartPick: this.level >= AUTO_PICK_LEVEL && s.plots.some((p) => p.auto) ? this.smartCrop() : null, // 알아서 칸이 지금 비면 심을 작물
      nextUnlocks: levelUnlocks(this.level + 1),
      levelFrom: levelNeed(this.level),
      boosted: this.boosted,
      lastAi: this.lastAi || 'claude', // 마지막으로 응답한 AI (상단 '… 작업 중' 표시)
      speed: this.growthSpeed,
      weather: this.rainingAt() ? 'rain' : 'clear',
      season: this.seasonAt(),
      wish: this.wishView(),
      rainWater: this.rainWater,
      plots: s.plots,
      // 일꾼이 맡은 일: 화면에서 그 일꾼을 그 칸으로 걸어가게 함
      jobs: [...this.jobs].map(([worker, j]) => ({ worker, plot: j.plot, kind: j.kind })),
      upgrades: UPGRADES.map((u) => {
        const max = this.maxLevel(u.id), lv = s.upgrades[u.id];
        return {
          id: u.id, name: u.name, emoji: u.emoji, desc: typeof u.desc === 'function' ? u.desc(lv) : u.desc, level: lv,
          max: Number.isFinite(UPGRADE[u.id].max) ? (u.id === 'plots' ? max : UPGRADE[u.id].max) : null, // 끝까지의 한도 (null = 끝없음)
          cost: lv < max ? u.cost(lv) : null,
          need: this.upgradeNeed(u.id),
          // 밭 확장이 이 구획에서 끝났지만 구획을 더 살 수 있으면 '새 구획' 안내
          more: u.id === 'plots' && lv >= max && s.upgrades.field < UPGRADE.field.max,
          // 새 밭 구획: 지금 한도를 다 샀으면 다음 구획이 열리는 농장 레벨
          nextAt: u.id === 'field' && lv >= max ? FIELD_UNLOCK.find((n) => n > this.level) ?? null : null,
        };
      }),
      fields: s.fields,
      crops: CROPS,
      decor: s.decor,
      snowmen: s.snowmen,
      lateNight: this.lateNightSec(), // 오늘 밤 일한 초 (화면: 일꾼 랜턴·집 창문 불)
      inventory: s.inventory,
      buildings: s.buildings,
      ground: s.ground,
      groundVer: s.groundVer,
      cleared: s.cleared,
      decorCatalog: DECOR,
      decorCats: DECOR_CATS,
      buildingCatalog: BUILDINGS,
      fertPower: this.fertPower,
      fairy: this.fairyLog || [],
      lastDay: s.days[0] ? { day: s.days[0].day } : null, // 지난 하루 (자정이 지나면 화면이 하루 결산 카드를 한 번 띄움)
      petFx: this.petFx || [], // 하트 5개 강아지가 작물을 물어 온 밭 (화면이 강아지를 그 밭에 다녀오게 함)
      offlineCapH: offlineCapOf(s) / 3600,
      hive: this.hiveBonus(), // 칸마다 벌통 성장 보너스 (화면에서 벌이 날아갈 칸)
      hiveRange: HIVE_RANGE, hiveStep: HIVE_BONUS, hiveMax: HIVE_MAX, // 화면이 벌통 미리보기에서 '실제로 빨라질 칸' 을 셈
      petSkillRange: PET_SKILL_RANGE, rabbitGrow: RABBIT_GROW, hedgehogFert: HEDGEHOG_FERT, // 토끼·고슴도치 집 미리보기
      // 효과가 이 개수까지만 (더 놓으면 장식으로만) · 농장 레벨에 따라 늘고, fxCapNext 레벨에 하나 더
      sunflowerCurve: { k: SUNFLOWER_K, s: SUNFLOWER_S },
      fxCaps: Object.fromEntries(Object.keys(FX_CAP_BASE).map((id) => [id, fxCap(id, lv)])),
      fxCapNext: Object.fromEntries(Object.keys(FX_CAP_BASE).map((id) => [id, fxCapNextAt(id, lv)])),
      cowMilk: this.cowMilk || 0,
      cowStored: this.cowStored || 0,
      goods: GOODS,
      cowCoins: COW_COINS,
      // 공방마다 만든 개수·마지막 판매 코인 (개수가 늘면 화면에서 공방 위에 +🪙)
      crafted: this.crafted || {},
      jamMade: this.crafted?.['jam-workshop']?.made || 0,
      workshops: this.workshopView(),
      cowPens: s.decor.filter((d) => d.id === 'cow-pen').length, cowEvery: COW_EVERY_S,
      coopEvery: COOP_FERT_EVERY_S,
      waiting: this.waitingPlots(), // 심을 작물의 자원이 모자라 비어 있는 칸 (대신 심지 않으므로 화면에 알림)
      // 증축: 목장·닭장마다 레벨·속도 배율·다음 레벨 값 (uid → …)
      decorUp: Object.fromEntries(s.decor.filter((d) => DECOR_UPGRADES[d.id]).map((d) => {
        const u = DECOR_UPGRADES[d.id], lv = d.lv || 0;
        return [d.uid, { lv, speed: u.speed(lv), next: u.speed(lv + 1), cost: u.cost(lv) }];
      })),
      decorBonus: this.decorBonus,
      orderBonus: this.orderBonus, // 하트 5개 레서판다: 주문 보상 +10% (주문 카드에 표시)
      flow: this.flowView(), // 최근 1시간 ☀️·💧 들어옴·씀
      coopEggs: this.coopEggs || 0, // 닭장이 비료를 낳은 횟수 (늘면 화면에서 +🧪 표시)
      // 반려동물: 집 uid → 애정·하트·물어 온 선물·간식까지 남은 시간
      pets: Object.fromEntries(this.petHomes().map(({ d }) => {
        const r = this.petRecord(d.uid);
        return [d.uid, { love: Math.round(r.love), hearts: petHearts(r.love), gift: r.gift, name: r.name || null, treatIn: Math.max(0, PET_TREAT_COOLDOWN_MS - (Date.now() - r.treatAt)) }];
      })),
      petTreatCost: PET_TREAT_COST,
      petSkills: PET_SKILLS,
      petHeartsAt: { joy: PET_JOY_HEARTS, buddy: PET_BUDDY_HEARTS, name: PET_NAME_HEARTS, skill: PET_SKILL_HEARTS },
      // 창고·주문 게시판
      stock: s.stock,
      stockKeep: this.stockKeep(), // 팔 때 남겨 둘 주문·공방 몫
      stockCap: this.stockCap,
      orderSlots: this.orderSlots,
      moreOrderSlots: this.orderSlots < orderSlotsAt(Infinity),
      hasBoard: this.hasBoard,
      orders: s.orders.map((o) => ({ ...o, expiresIn: Math.max(0, o.expires - Date.now()), ready: this.orderReady(o) })),
      merchant: s.merchant && Date.now() < s.merchant.until ? { ...s.merchant, leavesIn: s.merchant.until - Date.now(), stayMs: MERCHANT_STAY_S * 1000 } : null,
      merchantLevel: MERCHANT_LEVEL,
      nextOrderIn: this.orderSlots > s.orders.length ? Math.max(0, ((1 - s.orderAcc) * ORDER_EVERY_S) / this.orderRate) : null,
      log: s.log,
    };
  }
}

function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? msg('{h}시간 {m}분', { h, m }) : msg('{m}분', { m });
}
