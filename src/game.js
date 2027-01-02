// 농장 게임 로직 (서버 권한). 상태는 ~/.ai-farm/save.json 에 저장된다.
import fs from 'node:fs';
import path from 'node:path';
import { ACHIEVEMENTS, DAYS_KEPT, localDay, snapshot, dayDelta, streak, rewardText } from './records.js';
import { parseSave, writeSafe, keepBackups, newestBackup } from './save-file.js';
import { t, msg } from '../public/i18n.js';
import { SEASONS, seasonOfDate, SNOWMAN_KINDS, snowmanKind } from '../public/season.js';
import { FISH_KINDS, FISH_BY_ID, FISH_FOOD } from '../public/fish.js';
import { BAIT, KINDS as HAND_FISH, LORD, LORDS, lordOf, kindOf, woodFishId, printId } from '../public/fish-fight.js';
import { isLake, shoreDist, waterCount, wheelReach, START_WATER, START_WATER_N, WATER_TILE_BONUS, RESERVOIR_TILES, setLakeOpen } from '../public/water.js';
import { FRONTIER, FRONTIER_BY_ID, FRONTIER_BONUS, inMeadow, inCliffStream, MOSS, LANDS, inMossLand, mossGround } from '../public/frontier.js';
import { groundOpen, layGround } from '../public/grounds.js';
import { CONSTELLATIONS, CONSTELLATION, STAR_SEASONS } from '../public/stars.js';
import { countSkies, workSkies, newSky, pickSky, guideStar, skyView, mixOf } from './star-sky.js';
import { UNI, openLinks, linkWay, guideLink, unicornView } from './unicorn.js';
import { RELICS, RELIC, RELIC_SEASONS, RELIC_PIECES, RELIC_FX, JUNK } from '../public/relics.js';
import { WILD, freshWild, dawn, nextMorning, wildView } from './wild.js';
import { SITE, FIRST, DEEP, realCount, JUNK_SELL, SKIP, siteSkip, deepOf, newSite, digAt, siteClear, siteOver, siteSize, siteView } from './dig-site.js';
import { PILL, lvCap, pillOdds, THEMES, floorShown, HEART_STAR, HEART_GATE, SPIRIT_NEED, SPIRIT_GATE, mossPower, heartStone, heartGift, richOf, giftOdds, pieceOdds, beadOdds, recOf, EXP_BEAD, EXP_EGG, WAKE_FAST, EXP_GROW, growOdds, gumihoStoneP, LEGENDS, legendOf, TROPHIES, luckChance, luckMax, EXP_PIECES, EXP_PIECE_MISS, EXP_PIECE_PITY, EXP_PLUS_STEP, MAP_TRAITS, traitOf, rollTrait, rollTheme, themeOf, ROLES, GIFT, speciesOf, SPECIES_ROLE, roleOf, petStats, powerOf, xpNeed, makeDungeon, makeFoes, fight, COMMAND, cmdXp, cmdAt, cmdSpent, canLearn, canDrop, canCommand, orderOk, rng as expRng, EXP_GUIDE, guideFoes, layersOf, THEMES as EXP_THEMES, EXP_PARTY, EXP_HEARTS, EXP_START_LV, EXP_TRAIN_XP_H, EXP_GYM, EXP_GYM_K, EXP_MEAL, EXP_FOOD, mealXp, EXP_REST_MS, EXP_WIPE_KEEP, rollStar, EXP_LOOT, EXP_BOSS_MAP_P, EXP_REC, EXP_WARN, EXP_TRAP, EXP_STONE, EXP_BREW, EXP_LUNCH, lunchMeals, eatLunch, eatOf, MOUNTS, feastBonus, EXP_PLUS_SAFE, EXP_OVER, plusStep, plusChance } from '../public/expedition.js';
import { FLEA, fansOf } from '../public/flea.js';
import { FOUR_WAY } from '../public/turns.js';
const fleaNo = (d) => d.cat === 'fx' || !!DECOR_UPGRADES[d.id] || d.id === 'sprinkler'; // 🧺 돗자리에 안 오르는 가게 물건: 효과·레벨이 붙는 것
import { PEN_KINDS, PEN_STRESS, PEN_CALM, PEN_PLAIN, penMoodMult, penMoods } from '../public/pens.js';

// 화면에 보일 문장: 원문(한국어)이 키. 일지·오류는 { k, v } 도 함께 보내 화면이 고른 언어로 보여 준다 (public/i18n.js)
const ko = (k, v) => t(k, v, 'ko');
const fail = (k, v) => ({ ok: false, error: ko(k, v), msg: msg(k, v) });

// ---- 저장 버전 ----
// 저장 구조를 바꾸면: SAVE_VERSION 을 1 올리고, MIGRATIONS 에 "이전 버전 → 새 버전" 함수를 하나 추가한다.
// 예전 함수는 지우거나 고치지 않는다 (아주 오래된 저장도 차례로 올라와야 하므로).
// test/fixtures/ 에 새 버전 저장 샘플을 하나 남기고 `npm test` 로 확인한다.
export const SAVE_VERSION = 45;
// 🪧 구획 팻말 자리: 앞 모서리 · 입구 옆 · 꼭대기 꼭지점 (같은 작물만 심긴 구획에 그 작물 팻말)
export const FIELD_SIGN_SPOTS = ['front', 'gate', 'top'];
export const FIELD_SIGN_DEFAULT = 'top';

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
  // v23 → v24: 주문 보상 종류 (kind: coins·sun·water·fert, coins 가 아니면 amount 개). 붙어 있던 주문은 예전처럼 코인
  // 업적 보상은 해금 때 바로 주지 않고 받을 보상(값, 코인 기준)으로 두었다가 고르게 함 (achRewards: 업적 id → 값)
  23(s) {
    for (const o of s.orders || []) o.kind ??= 'coins';
    s.achRewards ??= {};
    // 펫 도감 (petsSeen: 동물 시트 이름 → { at: 처음 데려온 시각, hearts: 가장 많이 모은 하트 }). 지금 있는 동물로 채움
    s.petsSeen ??= {};
    for (const d of s.decor || []) {
      const pet = DECOR_BY_ID[d.id]?.pet;
      if (!pet) continue;
      const e = (s.petsSeen[pet] ??= { at: Date.now(), hearts: 0 });
      e.hearts = Math.max(e.hearts, Math.min(5, Math.floor((s.pets?.[d.uid]?.love || 0) / 20)));
    }
  },
  // 저수지 증축이 없어지고 🌊 물길(연못에 이어 칠하는 물 칸)로 바뀜. 올린 단계마다 물길 RESERVOIR_TILES 칸 (보너스 같음).
  // 그 칸은 화면을 처음 열 때 연못에서 이어지게 저절로 깔림 (waterPending). 깔리기 전에도 보너스는 그대로 셈
  24(s) {
    const lv = s.upgrades?.reservoir || 0;
    if (s.upgrades) delete s.upgrades.reservoir;
    s.waterFree ??= 0;
    s.waterPending = (s.waterPending || 0) + lv * RESERVOIR_TILES;
    // 스프링클러 증축도 밭 옆에 놓는 장식으로 바뀜: 올린 단계만큼 밭 구획마다 한 개씩 (sprinklerPending, 화면을 처음 열 때 울타리 옆에 깔림)
    const sp = s.upgrades?.sprinkler || 0;
    if (s.upgrades) delete s.upgrades.sprinkler;
    s.sprinklerPending = (s.sprinklerPending || 0) + sp;
    // 바뀐 점 안내 창 (화면이 한 번 보여 주고 닫으면 지움): 예전 단계와 바뀐 개수
    // 상점이 없어지는 것은 모두에게 알림 (저수지·스프링클러를 안 올렸어도)
    s.convertNote = { reservoir: lv, tiles: lv * RESERVOIR_TILES, sprinkler: sp, fields: (s.fields || []).length || 1, shop: true };
  },
  // 스프링클러가 밭 구획 가운데 한 대로 바뀜 (울타리 옆에 여러 개 → 구획마다 레벨). 레벨 = 그 구획에 붙어 있던 것 + 묻어 둔 것 + 아직 안 깐 예전 단계.
  // 어느 구획에도 안 붙은 것·사 두고 안 놓은 것은 레벨이 낮은 구획부터 하나씩 더해 줌 (빠르기는 그대로)
  25(s) {
    const fields = s.fields || [], F = fields.length;
    if (!F) return;
    const lv = fields.map((_, k) => (s.sprinklerPending || 0) + (s.fieldSprinklers?.[k] || 0));
    let spare = s.inventory?.sprinkler || 0;
    for (const d of s.decor || []) {
      if (d.id !== 'sprinkler') continue;
      let best = -1, bd = Infinity; // 울타리 바깥 2칸 안, 가장 가까운 구획 (예전 붙는 규칙)
      fields.forEach((f, k) => {
        const dist = Math.max(Math.max(f.i - (d.i + 0.5), 0, d.i + 0.5 - (f.i + 4)), Math.max(f.j - (d.j + 0.5), 0, d.j + 0.5 - (f.j + 4)));
        if (dist <= 2 && dist < bd) { bd = dist; best = k; }
      });
      if (best >= 0) lv[best]++; else spare++;
    }
    for (; spare > 0; spare--) { const k = lv.indexOf(Math.min(...lv)); lv[k]++; }
    fields.forEach((f, k) => { if (lv[k]) f.spr = lv[k]; });
    s.decor = (s.decor || []).filter((d) => d.id !== 'sprinkler');
    if (s.inventory) delete s.inventory.sprinkler;
    delete s.sprinklerPending; delete s.fieldSprinklers;
  },
  // 🪵 꾸미기 울타리: 칸의 아래 두 변 위에 ("i,j,L" = 왼쪽 아래 변, "i,j,R" = 오른쪽 아래 변 → 'wood' | 'picket' | 'stone' | 'hedge', 문은 '-gate')
  26(s) {
    s.fences ??= {};
  },
  // v27 → v28: 🌉 다리 (물길 칸 "i,j" → "종류:축")
  27(s) {
    s.bridges ??= {};
  },
  // v28 → v29: 🏠 농가 증축 단계 (1 = 처음 모습)
  28(s) {
    s.houseTier ??= 1;
  },
  // v29 → v30: 🌳 세계수 카드 뽑기 (다음에 뽑을 수 있는 때) · 카드가 건 30분 효과 (효과 → 끝나는 시각)
  29(s) {
    s.treeCard ??= { next: 0, draws: 0 };
    s.buffs ??= {};
  },
  // v30 → v31: 🚿🧪 물비료 — 밭 구획마다 켰는지(fields[k].feed, 처음엔 꺼짐) · 자동으로 줄 때 남겨 둘 비료 수
  30(s) {
    s.feedKeep ??= FEED_KEEP;
  },
  // v31 → v32: 🏘️ 마을 이웃 — 방명록 글을 받은 수 · 구경 간 이웃 농장(id → 처음 간 시각)
  31(s) {
    s.village ??= { guests: 0, visited: {} };
  },
  // v32 → v33 (0.9.0): 🚝 모노레일 (고가 선로 칸 "i,j" → 1, 열차를 들였는지, 계절 테마: 쓰는 것·가진 것)
  //   🥚 황금 닭장의 황금알 (닭장 uid → { acc: 다음 알까지 쌓인 비율 0~1, egg: 낳아 둔 알이 있는지,
  //   at: 숨긴 자리 — 닭장 가운데에서 노린 자리 {di, dj}. 없으면 화면이 닭장 앞에 놓음 })
  32(s) {
    s.rails ??= {};
    s.train ??= false;
    s.railTheme ??= 'spring';
    s.railThemes ??= [];
    s.goldenEggs ??= {};
    s.stars ??= freshStars(); // 🔭 별 관측소 (0.9.0 에 같이 들어가 저장 버전은 그대로)
    // 0.9.0 에서 Lv.22 다음 레벨 요구치가 늘어남: 예전 곡선으로 이미 오른 레벨은 그대로 둠
    if (s.lifetime && levelAt(s.lifetime.coins || 0, levelNeedBase) > LEVEL_KNEE) s.levelFloor ??= levelAt(s.lifetime.coins || 0, levelNeedBase);
  },
  // v33 → v34 (0.10.0): 🐟 물고기 도감 — 처음 낚은 시각(종류 id → 시각) · 낚은 수(종류 id → 마리)
  33(s) {
    s.fishSeen ??= {};
    s.fishCount ??= {};
  },
  // v34 → v35 (0.11.0): 🪧 구획 팻말 자리 (마을회관에서 고름: 'front' 앞 모서리 · 'gate' 입구 옆 · 'top' 꼭대기 꼭지점)
  34(s) {
    s.fieldSign ??= FIELD_SIGN_DEFAULT;
  },
  // v35 → v36 (0.12.0): 🗺️ 개척지 — 구역 id → { start, done: 공사가 끝나는 시각, open: 끝나서 열림 }
  35(s) {
    s.frontier ??= {};
  },
  // v36 → v37: 보관함에 넣은 증축 건물의 레벨 (종류 → 레벨 목록). 예전엔 증축한 건 보관할 수 없었으므로 빈 채로
  36(s) {
    s.storedLv ??= {};
  },
  // v37 → v38: 펫 애정 단위가 바뀜 — 하트마다 애정 20(최대 100)에서, 뒤 하트일수록 더 필요하게(누적 20·45·75·110·150).
  // 모은 하트 수는 그대로, 다음 하트까지 채운 비율도 그대로 옮김 (이 표는 이때의 값 그대로 둠)
  37(s) {
    const at = [0, 20, 45, 75, 110, 150];
    for (const r of Object.values(s.pets || {})) {
      const old = Math.max(0, Math.min(100, r.love || 0)), h = Math.min(5, Math.floor(old / 20));
      r.love = h >= 5 ? 150 : at[h] + ((old - h * 20) / 20) * (at[h + 1] - at[h]);
    }
  },
  // v38 → v39: ⭐ 작물 숙련 — 작물마다 거둔 횟수 (예전 농장은 0 부터)
  38(s) {
    s.mastery ??= {};
    s.upgrades ??= {};
    s.upgrades.seedSave ??= 0; // 🧬 종자 연구소 (Lv.22): 씨앗 절약 · 품종 개량 레벨
    s.upgrades.seedYield ??= 0;
  },
  // v40: 🛒 떠돌이 상인 교환에 웃돈 매입(trades[].buy·coins)이 생김 — 예전 교환은 그대로라 고칠 것 없음 (예전 서버가 새 저장을 열지 않게 버전만 올림)
  39() {},
  // v40 → v41: 🌊 지도에 고정돼 있던 저수지가 물길 칸이 됨 — 그 자리(START_WATER)를 물길로 깔아 둠. 예전엔 저수지 칸에 다른 바닥을 못 칠했으므로 그대로 덮음.
  // 처음 물 칸 수(START_WATER_N)만큼은 보너스·물길 값에서 빼고 세므로 💧 보너스와 다음 한 칸 값은 그대로
  // (예전엔 저수지에 이어진 칸만 보너스였는데 이제 모든 물길 칸이라, 끊겨 있던 물길이 있었으면 그만큼 늘어남)
  40(s) {
    s.ground ??= {};
    for (const k of START_WATER) s.ground[k] = 'water';
    s.groundVer = (s.groundVer || 0) + 1;
  },
  // v41 → v42: 🎫 떠돌이 상인에게 받은 계절 티켓 장수
  41(s) {
    s.seasonTickets ??= 0;
    s.nextGourmetAt ??= null; // 🍽️ 다음 미식가 주문이 붙는 시각
    // ⛏️ 발굴지가 3×3 → 4×4 로 커짐: 놓여 있던 발굴지는 보관함으로 (그 자리에 그대로 두면 옆 것과 겹칠 수 있음 — 다시 놓게).
    // 모은 유물·조각 기록(dig)은 그대로
    const digs = (s.decor || []).filter((d) => d.id === 'dig-site');
    if (digs.length) {
      s.decor = s.decor.filter((d) => d.id !== 'dig-site');
      (s.inventory ||= {})['dig-site'] = (s.inventory['dig-site'] || 0) + digs.length;
      const k = '⛏️ 고대 유적 발굴지가 4×4 로 커졌어요 — 보관함에 넣어 두었으니 꾸미기에서 다시 놓아 주세요 (모은 유물은 그대로예요)';
      (s.log ||= []).unshift({ at: Date.now(), text: k, k });
    }
  },
  // v42 → v43: 🛤️ 바닥 위에 깐 길 칸의 밑 바닥 (칸 → 바닥 종류). 예전 저장엔 없음
  42(s) {
    if (!s.groundUnder || typeof s.groundUnder !== 'object') s.groundUnder = {};
    // ⛏️ 발굴지가 4×4 → 5×5 로 커짐 (거대 석상 새 그림): 놓여 있던 발굴지는 보관함으로 — 다시 놓게. 모은 유물·조각(dig)은 그대로
    const digs = (s.decor || []).filter((d) => d.id === 'dig-site');
    if (digs.length) {
      s.decor = s.decor.filter((d) => d.id !== 'dig-site');
      (s.inventory ||= {})['dig-site'] = (s.inventory['dig-site'] || 0) + digs.length;
      const k = '⛏️ 고대 유적 발굴지가 거대 석상이 선 5×5 유적으로 커졌어요 — 보관함에 넣어 두었으니 꾸미기에서 다시 놓아 주세요 (모은 유물은 그대로예요)';
      (s.log ||= []).unshift({ at: Date.now(), text: k, k });
    }
    // 🌳 세계수가 3×3 → 4×4 로 커짐: 놓여 있던 세계수는 보관함으로 — 다시 놓게. 카드·전설 동물·애정은 그대로
    const trees = (s.decor || []).filter((d) => d.id === 'world-tree');
    if (trees.length) {
      s.decor = s.decor.filter((d) => d.id !== 'world-tree');
      (s.inventory ||= {})['world-tree'] = (s.inventory['world-tree'] || 0) + trees.length;
      const k = '🌳 세계수가 4×4 로 뿌리를 넓혔어요 — 보관함에 넣어 두었으니 꾸미기에서 다시 놓아 주세요 (카드와 전설 동물은 그대로예요)';
      (s.log ||= []).unshift({ at: Date.now(), text: k, k });
    }
  },
  // v43 → v44: 🏡 농장 연 날(startedAt). 예전 저장은 남아 있는 가장 이른 흔적(하루 기록·업적·소식)으로 한 번만 채움
  43(s) {
    s.startedAt ??= farmStartGuess(s);
    s.iceTreat ??= { next: 0, until: 0 }; // 🍧 빙수 한턱: 다시 낼 수 있는 때 · 효과가 끝나는 때
    s.market ??= { at: 0, g: {} }; // 📉 시장에 풀린 작물 (작물마다 코인어치, at 시각 기준)
    s.special ??= { got: {} }; // ✨ 특상품
    s.crewDays ??= { n: 0, last: null }; // 🍭 일꾼 여럿이 함께 일한 날
  },
  // v44 → v45: 🦄 별지도에 없는 별들. 이미 네 계절 별자리를 다 찾은 농장에는 advanceUnicorn 이 곧 띄움
  44(s) { s.unicorn ??= null; },
};
// 예전 저장의 연 날 추정: 하루 기록(days, 30일 보관)의 가장 이른 날 0시, 업적·소식 시각 중 가장 이른 것
// (아주 예전 업적엔 시각 대신 1 같은 값이 있어 2020년 앞은 버림)
const SANE_AT = Date.UTC(2020, 0, 1);
function farmStartGuess(s, now = Date.now()) {
  const at = [now], add = (t) => { if (typeof t === 'number' && t >= SANE_AT && t <= now) at.push(t); };
  for (const d of [...(s.days || []), s.today]) if (d?.day) add(new Date(`${d.day}T00:00:00`).getTime());
  for (const v of Object.values(s.achievements || {})) add(v);
  for (const l of s.log || []) add(l?.at);
  return Math.min(...at);
}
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
  // 후반 작물: 밭 한 칸이 1초에 버는 값(판매가 ÷ 자라는 시간)이 앞 작물의 약 1.3배 · 씨앗값 대비 판매가는 블루베리보다 조금 낮게
  { id: 'grape',      name: '포도',   emoji: '🍇', level: 18, cost: { water: 900, sun: 560 },  grow: 7200, sell: 5800, fert: 6 },
  { id: 'pineapple',  name: '파인애플', emoji: '🍍', level: 24, cost: { water: 1500, sun: 940 }, grow: 9000, sell: 11700, fert: 7 },
];
const CROP = Object.fromEntries(CROPS.map((c) => [c.id, c]));
// ⭐ 작물 숙련: 작물마다 거둔 횟수(덤은 빼고)가 MASTERY_STEPS 에 닿을 때마다 별 하나 → 그 작물 수확 덤 MASTERY_BONUS[별].
// 덤은 스프링클러·창고 덤처럼 쌓다가 1이 넘으면 한 개 더 (창고·코인·농장 레벨에 모두 셈). 일꾼·기계·직접 거둔 것 모두 셈
// 등급 사이 오르는 폭이 점점 커져서 5등급(명인)이면 ×3: +25% · +55% · +90% · +140% · +200%
export const MASTERY_STEPS = [1000, 5000, 20000, 60000, 150000];
export const MASTERY_BONUS = [0, 0.25, 0.55, 0.9, 1.4, 2];
// 👑 명인 전용 꾸미기를 농장(맵)에 놓아 두면 그 작물의 최종 수확(숙련·품종 개량·스프링클러 덤까지 다 더한 것)에 +20% (보관함에 있으면 없음)
export const MASTER_DECOR_BONUS = 0.2;
export const masteryStar = (n) => MASTERY_STEPS.filter((k) => (n || 0) >= k).length;
export const masteryBonus = (n) => MASTERY_BONUS[masteryStar(n)];
// 🧬 종자 연구소 (Lv.22 효과 건물, 하나만): 연구소를 누르고 코인으로 두 갈래를 연구
//   🌱 씨앗 절약: 레벨마다 씨앗값 ×SEED_SAVE_STEP (곱하기, SEED_SAVE_MAX 레벨까지 → 약 −39% · 연구소 증축으로 SEED_SAVE_MAXES 까지) — 같은 자원으로 더 심어 더 거둠 (정상 수확이라 레벨에도 셈)
//   🧺 품종 개량: 레벨마다 수확 덤 +SEED_YIELD_PER (⭐ 숙련과 곱해짐: (1+숙련)×(1+개량)) — 이 덤은 농장 레벨에도 셈
//   연구비: 두 갈래 모두 100만부터 레벨마다 ×1.2 (완만하게)
//   씨앗값은 🐹 햄스터 할인과도 곱해지되 원래 값의 SEED_COST_FLOOR 아래로는 안 내려감
export const SEED_LAB = 'seed-lab';
export const SEED_SAVE_STEP = 0.96, SEED_SAVE_MAX = 12, SEED_YIELD_PER = 0.05, SEED_YIELD_MAX = 20, SEED_COST_FLOOR = 0.4; // 하한 0.4: 증축 2단계 씨앗 절약 Lv.20(×0.44)까지 효과가 있게
// 🏗️ 연구소 증축 (농장 Lv.SEED_LAB_LV 부터): 단계마다 품종 개량 한도 +SEED_LAB_YIELD_UP · 증축비 SEED_LAB_COSTS
export const SEED_LAB_LV = 30, SEED_LAB_YIELD_UP = 5, SEED_LAB_COSTS = [300_000_000, 600_000_000];
// 증축은 돈을 내면 공사가 시작되고 이만큼(시간) 뒤에 끝남 — 끝나야 한도·그림이 바뀜 (s.labBuild = { to, at, doneAt })
export const SEED_LAB_BUILD_H = [5, 10];
export const seedYieldMax = (lab) => SEED_YIELD_MAX + SEED_LAB_YIELD_UP * Math.min(lab || 0, SEED_LAB_COSTS.length);
// 🌱 씨앗 절약 한도: 증축 단계마다 (0단계 SEED_SAVE_MAX · 1단계 15 · 2단계 20)
export const SEED_SAVE_MAXES = [SEED_SAVE_MAX, 15, 20];
export const seedSaveMax = (lab) => SEED_SAVE_MAXES[Math.min(lab || 0, SEED_SAVE_MAXES.length - 1)];
export const seedSaveMult = (lv) => SEED_SAVE_STEP ** Math.max(0, Math.min(SEED_SAVE_MAXES.at(-1), lv || 0));
// 제철 작물: 그 계절(소원 우물 계절 포함)엔 팔 때 SEASON_MULT 배 (수확해 바로 팔 때·창고에서 팔 때·판다 재롱 선물)
export const SEASON_CROPS = { spring: ['strawberry', 'tomato'], summer: ['watermelon', 'blueberry', 'pineapple'], autumn: ['pumpkin', 'corn', 'grape'], winter: ['carrot', 'strawberry'] };
export const SEASON_MULT = 1.5;
// 🏡 사계절 온실텃밭: 밭 구획 하나에 씌움 (fields[k].gh). 안은 늘 제철 — 제철 아닌 작물은 거둘 때 ×(1+yield) (덤으로), 이미 제철인 작물은 성장 +grow
export const GREENHOUSE = { cost: 700_000_000, yield: 0.5, grow: 0.3, more: [{ level: 30, n: 2 }, { level: 31, n: 1 }] };
// 🏡 지금 레벨에 씌울 수 있는 온실 수 (Lv.29 한 채 · Lv.30 두 채 더 · Lv.31 한 채 더) — 한 채마다 값을 냄
export const ghCap = (lv) => (lv < 29 ? 0 : 1 + GREENHOUSE.more.reduce((a, m) => a + (lv >= m.level ? m.n : 0), 0));
export const GH_MAX = ghCap(Infinity);
// 🌊 물레방아 (Lv.30, 하나만): 아무 데나 세움. 바퀴 앞 칸에 물길을 대면 바퀴가 돌고, 거기서 이어진 물길이 울타리 바로 바깥에 닿은 밭은
// 최종 수확(온실 덤까지 다 더한 것)의 +yield — 농장 레벨에도 셈. 겨울에도 그대로 (물길이 얼어도 바퀴 앞은 안 얼고 얼음 밑으로 흐름)
export const WATERWHEEL = { cost: 1_000_000_000, yield: 0.2 };
// 보상 종류: 주문은 붙을 때 보상 값(코인 기준)을 이 중 하나로 무작위로 정하고 (지금 모자란 자원은 ORDER_LACK_WEIGHT 배 잘 나옴),
// 업적은 이 중 하나를 골라 받음. per = 한 개의 코인 값
export const REWARD_KINDS = [{ id: 'sun', per: 4 }, { id: 'water', per: 2 }, { id: 'fert', per: 250 }, { id: 'coins', per: 1 }];
const REWARD_PER = Object.fromEntries(REWARD_KINDS.map((k) => [k.id, k.per]));
export const rewardValue = (r = {}) => (r.coins || 0) + (r.fert || 0) * REWARD_PER.fert;
export const ORDER_LACK_WEIGHT = 2;
// 🧪 주문에 붙는 비료 덤: 창고 크기(units)로 정하되 본 보상(코인)의 ORDER_FERT_SHARE 값어치까지만 — 창고가 커져도 덤이 본 보상을 넘지 않게
export const ORDER_FERT_SHARE = 0.2;
export const orderFert = (coins, units, per, least) => Math.max(least, Math.min(Math.ceil(units / per), Math.round((coins * ORDER_FERT_SHARE) / REWARD_PER.fert)));
// 창고에 쌓이는 작물 말고 다른 물건: 소 목장 우유 (창고가 있으면 쌓이고, 없거나 가득 차면 바로 팔림)
// 공방(잼·치즈·빵)은 창고의 이 물건들을 재료로 씀. 창고·주문·판매는 ITEM 으로 값과 이름을 찾는다
export const GOODS = [
  { id: 'milk', name: '우유', emoji: '🥛', sell: 150, from: 'cow-pen' },
];
// ✨ 특등급 작물: 특등급 칸을 거두면 보통 작물 대신 창고에 따로 쌓임 (id 'prem-<작물>'). 팔면 보통의 PREMIUM_MULT 배 ·
// 보통 주문·공방·상인엔 안 쓰이고 🍽️ 미식가 주문에만 (GOODS 와 따로 — 주문·특급 주문이 고르지 않게)
export const PREMIUM_PREFIX = 'prem-';
export const PREMIUM_MIN = 1_000_000, PREMIUM_COST = 10, PREMIUM_MULT = 3; // PREMIUM_GOODS 의 sell(× 3)과 맞출 것
// ✨🛒 특등급 귀한 물건: 특등급을 키울 수 있는 농장(gourmetOpen · 햇빛·물이 PREMIUM_MIN 넘음)이면 상인이 이 확률로
// 그 계절 한정 물건(PREMIUM_RARES) 한 자리를 더 가져옴 — 값은 특등급 작물 1~2가지
// 그 계절 물건을 이미 가졌으면 그 자리는 특등급 웃돈 매입 (특등급 판매값 × MERCHANT_BUY_MULT)
export const PREMIUM_RARE_CHANCE = 0.3;
export const PREMIUM_RARES = { spring: 'sakura-teahouse', summer: 'shaved-ice-stand', autumn: 'wine-cellar', winter: 'bungeoppang-stall' };
// ✨ 계절 귀한 물건은 종류마다 SEASON_MAX 채까지 · n 채면 효과가 한 채의 1 + ln n 배 (1 → 1.69 → 2.10 → 2.39 → 2.61) · 상인이 달라는 특등급은 가진 수만큼 ×SEASON_WANT_GROW 씩
export const SEASON_MAX = 5, SEASON_WANT_GROW = 2;
export const seasonStack = (n) => (n > 0 ? 1 + Math.log(Math.min(n, SEASON_MAX)) : 0);
export const TEAHOUSE_PREMIUM_COST = 8; // 🌸 벚꽃 찻집: 특등급으로 키울 때 더 드는 자원 씨앗값 ×PREMIUM_COST → ×이만큼
export const ICE_TREAT = { min: 5, gapH: 2, mult: 6 }; // 🍧 빙수 노점: 눌러서 한턱 → min 분 동안 작물이 mult 배로 자람 (5분에 30분어치) · gapH 시간에 한 번
export const CELLAR_SHARE = 0.3;        // 🍷 포도주 저장고: 특등급 작물은 창고 한도와 따로, 창고 한도의 30% 만큼 보관
export const BUNGEO_PREMIUM_EXTRA = 0.25; // 🐟 붕어빵 가게: 특등급 칸을 거둘 때마다 0.25 씩 쌓아 1이 넘으면 특등급 하나 더 (4번에 한 번꼴)
const isPremiumId = (id) => id.startsWith(PREMIUM_PREFIX);
export const PREMIUM_GOODS = CROPS.filter((c) => !c.golden).map((c) => ({ id: PREMIUM_PREFIX + c.id, name: `특등급 ${c.name}`, emoji: c.emoji, sell: c.sell * 3, premium: c.id }));
const ITEM = { ...CROP, ...Object.fromEntries([...GOODS, ...PREMIUM_GOODS].map((g) => [g.id, g])) };
// 🌟 황금열매: 작물 하나를 숙련 5등급(명인)까지 키우면 열리는 씨앗. 거두면 코인 대신 ☀️ 아침햇볕 · 💧 진짜이슬 · 🧪 비타600 중 하나
// 양 = 블루베리 1.5개 값을 주문 보상과 같은 환산(REWARD_PER)으로 · 명인 작물이 하나 늘 때마다 +25%
// 코인이 아니라 농장 레벨엔 안 셈 · 숙련·덤·창고·주문·공방·상인과 무관 (ITEM 뒤에 넣어 창고 물건이 아님)
// 씨앗값은 심을 때마다 더 넉넉한 자원 한 가지로 (블루베리 씨앗값을 그 자원 하나로 환산: 💧480+☀️300 = 💧1,080 = ☀️540)
// '넉넉함' = 그 자원으로 황금열매를 몇 번 심을 수 있나 (가진 양 ÷ 그 자원 씨앗값)
export const GOLDEN_COST = { water: 1080, sun: 540 };
export const GOLDEN_CROP = { id: 'golden', name: '황금열매', emoji: '🌟', level: 1, golden: true, cost: { water: 1080 }, grow: 5400, sell: 0, fert: 0 }; // 비료가 안 들어감 (늘 1시간 30분)
export const GOLDEN_VALUE = CROP.blueberry.sell * 1.5, GOLDEN_PER_MASTER = 0.25, GOLDEN_KINDS = ['sun', 'water', 'fert'];
CROP.golden = GOLDEN_CROP;
// 📉 시장 시세 (Lv.MARKET_LEVEL 부터): 거둔 작물은 시장에 풀림 — 작물마다 원래 판매값어치를 쌓고 MARKET_HALF_H 시간마다 절반으로 줄어듦
// (state.market = { at: 마지막으로 줄인 시각, g: { 작물: 코인 } }). 한 작물이 시장의 MARKET_SHARE 넘게 차지하면
// 그 작물 값이 (MARKET_SHARE ÷ 차지한 몫)^MARKET_K 배로 내려감 (바닥 MARKET_FLOOR) — 판매 코인·농장 레벨 모두.
// 시장엔 밭 칸마다 MARKET_BASE 코인어치가 늘 깔려 있음 (처음 몇 번 거둔 것으로 값이 출렁이지 않게)
// → 한 작물만 심으면 값이 크게 깎이고, 비싼 작물을 절반쯤 섞으면 거의 제값 (알아서 심기는 한계 수입으로 섞어 심음)
export const MARKET_LEVEL = 24, MARKET_HALF_H = 3, MARKET_SHARE = 0.5, MARKET_K = 0.7, MARKET_FLOOR = 0.5, MARKET_BASE = 5000;
export const marketMul = (share) => (share <= MARKET_SHARE ? 1 : Math.max(MARKET_FLOOR, (MARKET_SHARE / share) ** MARKET_K));

// 누적 판매 코인 기준 농장 레벨
// 창고: 비료 효율 = 50% + Lv × 6%p (100% 면 20분어치 성장을 다 당김 — 그 위로는 안 오름)
// 마을회관: 오프라인 성장 한도 = 12시간 + Lv × 6시간 (최대 72시간 — 며칠씩 꺼 둔 뒤 한꺼번에 쏟아지지 않게)
// 🧪 비료 한 번 = 효율(fertPower) × min(자라는 시간, FERT_SPAN_S) 만큼 앞당김. 효율 100% 면 20분어치를 다 당김.
// 한 작물에 여러 번 줄 수 있지만 줄 때마다 비료가 FERT_REPEAT 배씩 더 듦 (p.fed = 준 횟수: 1번째 ×1, 2번째 ×3, 3번째 ×9 …)
export const FERT_SPAN_S = 20 * 60, FERT_REPEAT = 3;
// ✨ 특등급 칸은 비료도 PREMIUM_FERT 배 (씨앗값처럼 — 비료로 금세 뽑아내지 못하게)
export const PREMIUM_FERT = 10;
export const fertCostAt = (c, fed, premium = false) => c.fert * FERT_REPEAT ** (fed | 0) * (premium ? PREMIUM_FERT : 1);
// ⚡ 밭 풀가동: 밭 구획 하나를 RUSH_MIN 분 동안 RUSH_MULT 배로 키움 (fields[k].rush = 끝나는 시각 ms). 끝나고 RUSH_REST_MIN 분 쉬어야 다시.
// 값은 물·햇빛: 열린 작물 중 가장 비싼 씨앗 값 × 16칸 × RUSH_SEEDS — 레벨이 오르면 같이 오름 (넘치는 자원을 속도로 바꾸는 곳)
export const RUSH_MIN = 30, RUSH_REST_MIN = 30, RUSH_MULT = 2, RUSH_SEEDS = 1;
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
// 🤝 단골 손님: 이웃마다 납품한 횟수(특급 주문은 REGULAR_SPECIAL_COUNT 번으로 셈)가 REGULAR_STEPS 에 닿을 때마다 하트 하나 → 그 이웃 주문 보상 +REGULAR_BONUS[하트]
// 하트가 오를 때마다 그 이웃의 선물(REGULAR_GIFT 종류 · 레벨 구간의 REGULAR_GIFT_SHARE × 하트 · 농장 레벨엔 안 셈)
// 하트 15개 (화면엔 5칸: ❤️ → 💜 → 💛 로 덧칠): 하트 사이 납품 횟수는 짧게(2~13번) 두어 선물이 자주 오고, 다 채우기까진 오래 (특급·손님방 없이 이웃마다 97번)
export const REGULAR_STEPS = [1, 3, 5, 8, 12, 16, 21, 27, 34, 42, 51, 61, 72, 84, 97];
export const REGULAR_BONUS = REGULAR_STEPS.map((_, k) => Math.round(k * 10) / 100).concat(1.5); // 하트마다 +10% (15개면 +150%)
export const REGULAR_GIFT_SHARE = 0.003, REGULAR_SPECIAL_COUNT = 2;
export const regularHearts = (n) => REGULAR_STEPS.filter((k) => (n || 0) >= k).length;
// 🎪 특급 주문: 하트 SPECIAL_HEARTS 개 넘은 단골이 가끔 냄 — 주문 자리와 따로 한 장만, 후반 작물·가공품을 크게, 기한이 길고 보상 ×SPECIAL_MULT
export const SPECIAL_HEARTS = 3, SPECIAL_MULT = 2, SPECIAL_LIFE_H = [12, 24], SPECIAL_GAP_H = [6, 12], SPECIAL_FIRST_H = [0.5, 2];
// 특급 주문 크기: 요즘 들어오는 ☀️+💧(incomeAvg, 분당)의 SPECIAL_RES_H 시간어치 씨앗값 — 기한 안에 넉넉히 채울 수 있게 (수입 기록이 없으면 창고 크기로)
export const SPECIAL_RES_H = 3, SPECIAL_COIN_PER_RES = 3;
// 🛏️ 다락 손님방 (농가 증축 GUEST_TIER 단계): 하트 GUEST_HEARTS 개 넘은 단골이 가끔 GUEST_STAY_H 시간 묵어 감 (하트가 덜 찬 이웃부터)
// 오자마자 🎪 손님 주문 한 장(특급과 같은 크기·보상, 특급 자리와 따로, 기한 = 떠나는 때) · 묵는 동안 그 이웃 납품은 단골 횟수 ×GUEST_HEART_MULT
// 🏠💰 농가 3단계: 작물을 팔아 받는 코인 +15% (농장 레벨이 오르는 값 lifetime.coins 는 그대로 — 레벨 속도는 안 바뀜)
export const HOUSE_SELL_TIER = 3, HOUSE_SELL_BONUS = 0.15;
export const GUEST_TIER = 3, GUEST_HEARTS = 1, GUEST_STAY_H = 12, GUEST_GAP_H = [6, 12], GUEST_FIRST_H = [0.05, 0.1], GUEST_HEART_MULT = 2;
// 마을회관 Lv 마다 늘어나는 주문 자리: 이 레벨들에서 +1 (기본 1, 최대 6)
export const ORDER_SLOT_AT = [1, 3, 5, 8, 12];
export const orderSlotsAt = (hall) => 1 + ORDER_SLOT_AT.filter((n) => hall >= n).length;
export const fertPowerAt = (barn) => Math.min(FERT_MAX, FERT_BASE + barn * BARN_FERT_PER_LV);
// 🏚️🧺 창고: 비료가 100% 가 된 레벨(Lv.9) 다음부터 레벨마다 모든 밭 수확 덤 +5% (창고만 키워도 생산이 조금씩 늘게)
export const BARN_FERT_MAX_LV = Math.ceil((FERT_MAX - FERT_BASE) / BARN_FERT_PER_LV - 1e-9), BARN_YIELD_PER_LV = 0.05;
export const barnYieldAt = (barn) => BARN_YIELD_PER_LV * Math.max(0, barn - BARN_FERT_MAX_LV);
export const offlineHoursAt = (hall) => Math.min(OFFLINE_MAX_H, 12 + hall * HALL_HOURS_PER_LV);
const fmtN = (n) => n.toLocaleString('en-US');
// 새 밭 구획: 처음에 3개(처음 밭 포함 4구획), 이 농장 레벨들에서 하나씩 더 → 처음 밭 포함 최대 10구획.
// 구획마다 밭 확장 값이 4배씩 비싸지므로(구획 7~10: 약 2,400만·9,600만·3.9억·15억) 레벨 문턱(Lv.20 3,500만 → Lv.32 45억)과 맞춤
export const FIELD_UNLOCK = [10, 16, 20, 24, 28, 32];
export const FIELD_START = 3;
// 새 밭 구획 값 (n = 이미 산 구획 수). 처음 셋은 초반 값, 그 뒤 Lv.10·16·20·24·28·32 에 열리는 구획은 그 레벨 수입(다음 레벨까지 버는 코인)의 약 30%
// (Lv.10 만 앞 구획 9.8만보다 싸지지 않게 12만)
// Lv.24·28·32 구획은 그 레벨 요구치가 늘어난 비율(levelNeed ÷ levelNeedBase)만큼 올림 (×1.29·×2.12·×3.5)
export const FIELD_COSTS = [8000, 28000, 98000, 120_000, 1_000_000, 5_200_000, 35_000_000, 290_000_000, 2_400_000_000];
// Lv.1~8 은 빨리, Lv.9 부터는 한 레벨에 약 1.5배 (많이 쓰는 날 하루 40~60만 코인 기준으로 Lv.20 까지 약 석 달)
// 레벨 끝은 없음: Lv.20 위로는 표 대신 1.5배씩, LEVEL_KNEE(Lv.22) 다음부터는 LEVEL_LATE(1.7)배씩 (유효숫자 3자리로 반올림)
//   후반은 Lv.26(별 관측소)까지 많이 쓰는 농장도 2주 넘게 걸리게 (수입은 1.5배 곡선을 따라 크니 레벨이 점점 느려짐)
export const LEVELS = [0, 80, 500, 2000, 7000, 20000, 60000, 150000, 350e3, 600e3, 900e3, 1.35e6, 2e6, 3e6, 4.5e6, 6.8e6, 10e6, 15e6, 23e6, 35e6];
export const LEVEL_KNEE = 22, LEVEL_LATE = 1.7;
const round3 = (x) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 2); return Math.round(x / k) * k; };
// 1.5배 곡선 (0.9.0 전 레벨 요구치): 보상·비용의 잣대 — 수입이 이 곡선을 따라 자라므로 요구치를 늘려도 보상이 덩달아 커지지 않게
export const levelNeedBase = (n) => (n <= LEVELS.length ? LEVELS[Math.max(1, n) - 1] : round3(LEVELS.at(-1) * 1.5 ** (n - LEVELS.length)));
// n 레벨이 되는 데 필요한 누적 코인
export const levelNeed = (n) => (n <= LEVEL_KNEE ? levelNeedBase(n) : round3(LEVELS.at(-1) * 1.5 ** (LEVEL_KNEE - LEVELS.length) * LEVEL_LATE ** (n - LEVEL_KNEE)));
// 레벨 구간 % 로 주는 보상(황금알·별·레벨 선물)의 잣대: 1.5배 곡선의 구간 × LEVEL_KNEE 위로는 로그로 천천히 줄어드는 비율
//   → 레벨이 오르면 보상도 늘지만 수입보다 천천히 (Lv.26 0.92배 · Lv.30 0.87배 · Lv.40 0.77배)
export const rewardDecay = (lv) => (lv <= LEVEL_KNEE ? 1 : 1 / (1 + 0.5 * Math.log(lv / LEVEL_KNEE)));
export const rewardGap = (lv) => (levelNeedBase(lv + 1) - levelNeedBase(lv)) * rewardDecay(lv);
// 누적 코인 c 로 오르는 레벨 (need: 요구치 곡선)
export const levelAt = (c, need = levelNeed) => { let lv = 1; while (c >= need(lv + 1)) lv++; return lv; };
// 업그레이드 값: 예전 한도(knee)까지는 원래 배율, 그 위로는 농장 레벨 곡선(1.5배)에 가까운 배율 — 레벨 하나 오를 때 하나쯤 올릴 수 있게
const costCurve = (base, r, knee, r2) => (n) => Math.round(base * r ** Math.min(n, knee) * r2 ** Math.max(0, n - knee));
const PAINT_UNDO_MAX = 20; // 되돌리기로 기억하는 칠하기 수
// 🪵 꾸미기 울타리: 종류와 한 토막 값 — 화려할수록 비쌈 (문으로 바꾸기·지우기는 무료)
export const FENCE_KINDS = ['wood', 'picket', 'stone', 'hedge'];
export const FENCE_COST = { wood: 20, picket: 30, hedge: 40, stone: 60 };
// 🌉 조립식 다리: 물길 칸마다 "종류:축" (축 i = ↘ 로 건넘, j = ↙). 이어진 칸 수로 화면이 모양을 고름
export const BRIDGE_KINDS = ['wood', 'stone', 'garden'];
export const BRIDGE_COST = { wood: 40, stone: 80, garden: 120 }; // 한 칸 값 — 화려할수록 비쌈
// 울타리·다리를 지울 때 드는 값: 그 종류 값의 절반
export const REMOVE_RATE = 0.5;
// 🚝 모노레일: 기둥 위 고가 선로를 칸마다 깔고(아래 칸의 장식·길은 그대로), 열차를 한 번 들이면 선로를 따라 돎.
// 선로 칸 값은 길게 깔수록 그대로, 지우기는 그 절반. guest: 구경 온 손님도 열차를 타 볼 수 있음 (visit.js GUEST_PLAY.monorail)
// themes: 계절 테마 (노선 전체가 한 테마). 열차를 들일 때 그때 계절 테마 하나가 따라오고, 나머지는 하나씩 themeCost 로 사서 언제든 바꿈.
// 넷을 다 모으면 'auto'(농장 계절 따라) 도 고를 수 있음
// 선로 한 칸이 곧은지 (한쪽 끝이거나 마주 보는 두 칸과만 이어짐) — 정류장은 곧은 칸에만
const railStraight = (R, i, j) => { const h = (a, b) => R[`${i + a},${j + b}`] != null, x = +h(1, 0) + +h(-1, 0), y = +h(0, 1) + +h(0, -1); return (x > 0) !== (y > 0); };
// station: 🚉 정류장 하나 값 (선로 칸 값이 2 인 칸). 정류장이 있는 노선마다 열차가 한 대씩 다니고, 처음 산 열차는 정류장 없는 노선 중 가장 긴 곳을 다님
export const MONORAIL = { level: 22, train: 20_000_000, tile: 50_000, max: 600, station: 5_000_000, stations: 10, guest: true, themes: SEASONS, themeCost: 8_000_000 }; // 🎈 열기구(Lv.21) 다음: 하늘에서 내려다본 뒤 내가 짠 길로 구경
const removeFee = (cost) => Math.round((cost || 0) * REMOVE_RATE);
const RESERVOIR_COST = costCurve(150, 1.9, 20, 1.5); // 예전 저수지 증축 값 (물길 4칸 값)
const SPRINKLER_COST = costCurve(120, 1.9, 20, 1.5); // 예전 스프링클러 증축 값 (밭 구획 수만큼 나눠 한 개 값)

export const UPGRADES = [
  // 밭 확장: 구획마다 6레벨(4칸 → 16칸). 새 구획의 확장은 앞 구획보다 4배씩 비쌈
  { id: 'plots',       name: '밭 확장',       emoji: '🟫', desc: '밭 +2칸',                      max: 6,  cost: (n) => Math.round(60 * 2.2 ** (n % 6) * 4 ** Math.floor(n / 6)) },
  // max: Infinity 는 끝없이 올릴 수 있는 것 (샌드박스). 값이 점점 비싸지는 것이 유일한 한도
  { id: 'field',       name: '새 밭 구획',    emoji: '🌾', desc: '4×4 밭 한 구획 — 🔨 꾸미기에서 놓기 (처음 밭 포함 최대 10구획)', max: FIELD_START + FIELD_UNLOCK.length, cost: (n) => FIELD_COSTS[Math.min(n, FIELD_COSTS.length - 1)] },
  { id: 'solar',       name: '햇빛 온실',     emoji: '🪴', desc: '☀️ 수집량 +20%',               max: Infinity, cost: costCurve(150, 1.9, 20, 1.5) },
  // 일꾼(일하는 Claude 세션)이 없을 때도 농장이 돌게 하는 장비. 일꾼이 있으면 일꾼이 직접 한다
  { id: 'seedSave',    name: '씨앗 절약',     emoji: '🌱', desc: (lv) => msg('🌱 씨앗값 −{a}% → −{b}%', { a: Math.round((1 - seedSaveMult(lv)) * 100), b: Math.round((1 - seedSaveMult(lv + 1)) * 100) }), max: SEED_SAVE_MAXES.at(-1), cost: costCurve(1_000_000, 1.2, 99, 1.2) }, // 지금 한도는 maxLevel (연구소 증축 단계)
  { id: 'seedYield',   name: '품종 개량',     emoji: '🧺', desc: (lv) => msg('🧺 모든 작물 수확 덤 +{a}% → +{b}%', { a: Math.round(lv * SEED_YIELD_PER * 100), b: Math.round((lv + 1) * SEED_YIELD_PER * 100) }), max: seedYieldMax(SEED_LAB_COSTS.length), cost: costCurve(1_000_000, 1.2, 99, 1.2) }, // 지금 한도는 maxLevel (연구소 증축 단계)
  { id: 'seedLab',     name: '연구소 증축',   emoji: '🏗️', desc: (lv) => msg('🌱 씨앗 절약 Lv.{c} → Lv.{d} · 🧺 품종 개량 Lv.{a} → Lv.{b}', { a: seedYieldMax(lv), b: seedYieldMax(lv + 1), c: seedSaveMax(lv), d: seedSaveMax(lv + 1) }), max: SEED_LAB_COSTS.length, cost: (n) => SEED_LAB_COSTS[Math.min(n, SEED_LAB_COSTS.length - 1)] },
  { id: 'autoHarvest', name: '자동 수확기',   emoji: '🤖', desc: '일꾼이 없어도 다 자란 작물을 바로 수확', max: 1,  cost: () => 600 },
  { id: 'autoPlant',   name: '자동 파종기',   emoji: '🌱', desc: '일꾼이 없어도 빈 밭에 바로 파종 (자원이 모이면 다시 시도)', max: 1,  cost: () => 1500 },
  // 효과 건물: 꾸미기에서 지으면 Lv.1, 상점에서 끝없이 (짓기 전엔 못 올림). 설명은 지금 → 다음 레벨 값만 (상점 줄이 넘치지 않게)
  { id: 'barn',        name: '창고',          emoji: '🏚️',
    desc: (lv) => {
      const f = (n) => Math.round(fertPowerAt(n) * 100);
      return f(lv) < f(lv + 1)
        ? msg('📦 보관 {a}→{b}개 · 🧪 비료 성장 {f}→{g}%', { a: fmtN(stockCapAt(lv)), b: fmtN(stockCapAt(lv + 1)), f: f(lv), g: f(lv + 1) })
        : msg('📦 보관 {a}→{b}개 · 🧺 모든 밭 수확 덤 +{y}→{z}%', { a: fmtN(stockCapAt(lv)), b: fmtN(stockCapAt(lv + 1)), y: Math.round(barnYieldAt(lv) * 100), z: Math.round(barnYieldAt(lv + 1) * 100) });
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
  { id: 'barn', name: '창고', cost: 2500, perk: msg('📦 수확물 보관 {n}개부터 (창고를 눌러 Lv↑) · 📋 주문 게시판을 놓으면 의뢰도 받아요 · 🧪 비료 효과 +{p}%p/Lv · Lv.{f} 다음부터는 🧺 모든 밭 수확 덤 +{y}%/Lv', { n: STOCK_PER_LV, p: BARN_FERT_PER_LV * 100, f: BARN_FERT_MAX_LV, y: BARN_YIELD_PER_LV * 100 }), short: '📦 보관' },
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
// 🥚 황금 닭장(상인 전용): 닭장마다 GOLDEN_EGG_EVERY_S 초에 황금알 하나 (낳아 둔 알은 하나뿐 — 눌러서 주워야 다음 알)
// 알 하나 = 지금 레벨 구간(다음 레벨까지 필요한 누적 코인 차이)의 GOLDEN_EGG_SHARE 만큼 코인 → 레벨이 올라도 가치가 그대로
//   (레벨 구간은 하루 수입 3일 치쯤 → 알 하나는 평균 수입 20~30분 치. 2시간마다 꼬박꼬박 주워도 하루 수입의 1/8 안팎)
// 닭장이 여럿이면 처음 놓은 닭장(uid 가 가장 작은 것)만 제값, 나머지는 GOLDEN_EGG_EXTRA 배 (닭장을 늘릴수록 그대로 곱절이 되지 않게)
export const GOLDEN_EGG_EVERY_S = 2 * 60 * 60;
export const GOLDEN_EGG_SHARE = 0.005;
export const GOLDEN_EGG_EXTRA = 0.5;
// 알을 숨기는 곳: 닭장 가운데에서 이 칸 수 안 (서버는 노린 자리만 정하고, 실제 칸은 화면이 그 둘레 빈 땅에서 고름 — 숲·나무·장식은 화면만 앎)
export const GOLDEN_EGG_RANGE = 12;
// 알을 깨 보면: 대개 코인, 가끔 같은 값의 ☀️ 아침햇볕 · 💧 진짜이슬 (주문 보상과 같은 환산 — REWARD_KINDS 의 per)
export const GOLDEN_EGG_KINDS = [{ id: 'coins', w: 0.6 }, { id: 'sun', w: 0.2 }, { id: 'water', w: 0.2 }];
// 🔭 별 관측소 (Lv.26 랜드마크): 밤(19~6시)에만 별똥별이 관측소 둘레에 떨어져 주울 때까지 기다림 (⭐1).
//   떨어지는 간격은 밤 시간으로 평균 STAR_FALL_S (0.5~1.5배 사이 무작위), 바닥에 STAR_FALL_MAX 개까지 쌓이면 쉼.
//   하늘을 스쳐 지나가는 별은 화면이 띄움 (볼 때만, 밤 평균 15분마다) — 잡으면 별자리 대신 ✨ 별가루 하나. 서버는 밤·관측소·STAR_CATCH_GAP_S 간격만 확인
// 별 하나 = 지금 계절 별자리의 빈 별 하나를 켬. 별자리를 다 켜면 별 수 × STAR_SHARE × 레벨 구간 코인 (황금알과 같은 잣대)
//   계절 별자리를 모두 켜면 STAR_SEASON_FERT 🧪 덤. 그 계절을 다 채운 뒤 주운 별은 ✨ 별가루가 되어 별 하나 몫의 STAR_DUST 배 코인 + STAR_DUST_SUN 배 값어치의 ☀️ 햇빛 (REWARD_KINDS 환산)
export const STAR_FALL_S = 60 * 60;
export const STAR_FALL_MAX = 3;
export const STAR_RANGE = 6; // 관측소 가운데에서 이 칸 수 안 (실제 칸은 화면이 그 둘레 빈 땅에서 고름 — 황금알과 같음)
export const STORM_EVERY_S = 15;      // 🌠 별폭풍 카드: 유성 간격
export const STORM_CATCH_GAP_S = 12;  // 별폭풍 중 서버가 받는 잡기 간격 (5분에 25개까지)
export const STORM_DUST_K = 0.3;      // 별폭풍 유성은 자주 오니 별가루 하나의 0.3배 (20개 다 잡아도 별가루 6개 몫)
export const STAR_CATCH_GAP_S = 60; // 지나가는 별은 화면이 띄우니 서버는 너무 잦은 잡기(1분 안에 또)만 막음 — 화면도 잡은 뒤 그동안은 새 별을 띄우지 않음
export const STAR_SHARE = 0.008;
// 🎄 눈꽃 트리 선물 상자 (트리마다 하루 한 번): 레벨 구간의 0.2% 코인 + 비료 — 황금알(2시간마다 0.5%)보다 훨씬 작은 덤
// 그날 k 번째로 여는 상자는 ln(k / (k−1)) 몫 (1 → 0.69 → 0.41 → 0.29 → 0.22 …) = n 그루를 다 열면 합쳐서 한 그루의 1 + ln n 배. 상자마다 TREE_GIFT_MAP_P 로 🗺️ 보물지도 (mapsOut 부터)
export const TREE_GIFT_SHARE = 0.002, TREE_GIFT_FERT = 20, TREE_GIFT_MAP_P = 0.01;
export const treeGiftPart = (k) => (k > 1 ? Math.log(k / (k - 1)) : 1);
// 🔆 햇빛 프리즘: 낮에 1분마다, 창고가 작물 비율(💧PRISM_BAL : ☀️1)보다 물 쪽으로 쏠린 만큼의 PRISM_RATE 를 💧PRISM_RATIO → ☀️1 로 바꿈 (그 비율이 되면 멈춤)
export const PRISM_RATIO = 3, PRISM_BAL = 1.6, PRISM_RATE = 0.1, PRISM_EVERY_S = 60;
// 여러 개 놓으면 (PRISM_STACK 개까지) 바꾸는 속도가 개수배 + 비율이 좋아짐(덜 사라짐): 프리즘 💧3 → 2.75 → 2.5 → 2.25 → 2 : ☀️1,
// 구름 ☀️3 : 💧4 → 4.5 → 5 → 5.5 → 6. 5개면 코인 가치(☀️1 = 💧2)로 손해 없음
export const PRISM_STACK = 5, PRISM_RATIO_STEP = 0.25, CLOUD_WATER_STEP = 0.5;
const stackK = (k) => Math.min(PRISM_STACK, Math.max(1, k));
export const prismRatio = (k) => PRISM_RATIO - PRISM_RATIO_STEP * (stackK(k) - 1);
export const cloudWater = (k) => CLOUD_WATER + CLOUD_WATER_STEP * (stackK(k) - 1);
// 바꿀 때 사라지는 몫 (코인 가치 ☀️1 = 💧2 로 셈): 프리즘 1개 33% … 5개 0%
export const convLoss = (kind, k) => Math.max(0, kind === 'prism' ? 1 - 2 / prismRatio(k) : 1 - cloudWater(k) / (2 * CLOUD_SUN));
// 창고가 확실히 쏠렸을 때 켜짐: 맞출 양이 창고 전체(💧 + ☀️×PRISM_BAL)의 PRISM_MIN_SHARE 이상, 최소 PRISM_MIN_GAP.
// 한번 켜지면 거의 맞춰질 때까지(한 번에 바꿀 몫이 1 밑) 계속 — 균형 근처에서 켰다 껐다 하지 않게
export const PRISM_MIN_SHARE = 0.05, PRISM_MIN_GAP = 200;
// 한쪽이 바꾼 뒤 이 시간 동안은 반대쪽이 쉼: 수입이 물 쪽 ↔ 햇빛 쪽으로 번갈아 쏠릴 때 둘이 번갈아 바꾸며 손해를 두 번 보지 않게
export const CONV_OPPOSITE_COOLDOWN_MS = 6 * 3600_000;
// 오래 쏠렸을 때만: 자연 수입(Claude 사용량·작업 보상·비)의 몇 시간 평균(반감기 TREND_HALF_MIN 분)도 같은 쪽으로 TREND_MARGIN 넘게 쏠려야 바꿈.
// 잠깐 쏠린 창고는 곧 반대쪽 수입으로 저절로 쓰이니 바꾸면 손해만 남음
export const TREND_HALF_MIN = 1440, TREND_MARGIN = 0.25; // 하루 반감기 · 25% (시뮬레이션: 6시간 간격으로 번갈아 쏠리는 수입엔 안 바꾸고, 늘 쏠린 수입엔 작물 +18%)
const prismSkew = (r, gap) => gap >= Math.max(PRISM_MIN_GAP, PRISM_MIN_SHARE * (r.water + PRISM_BAL * r.sun));
// ☁️ 꼬마 구름 기계: 프리즘의 반대 — 창고가 햇빛 쪽으로 쏠린 만큼의 PRISM_RATE 를 ☀️CLOUD_SUN → 💧CLOUD_WATER 로 (같은 손해 비율)
export const CLOUD_SUN = 3, CLOUD_WATER = 4; // 1개일 때 (개수별은 cloudWater)
export const CLOUD_RAIN_DELAY_MS = 9000; // 햇빛은 바꾸는 순간 빠지고, 물은 구름이 밭에 닿아 비가 시작될 때 들어옴 (화면 구름: 피어남 2초 + 흘러감 7초)
export const STAR_DUST = 0.25;     // 별가루 하나 = 별 하나 몫의 0.25배 코인
export const STAR_DUST_SUN = 0.1;  // + 별 하나 몫의 0.1배 값어치 ☀️ (REWARD_PER.sun 으로 환산 — 하룻밤 별가루 햇빛이 하루 햇빛 수입을 넘지 않게)
export const STAR_SEASON_FERT = 300;
export const SKY_MAP_P = [0.03, 0.05, 0.075]; // 🗺️ 이미 찾은 별자리를 또 찾았을 때 보물지도가 딸려 올 확률: 쉬운·중간·어려운 하늘 (star-sky.js MIX · 처음 찾은 별자리는 완성 보상이 따로 있어 뺌)
export const STAR_MAP_P = 0.05;     // 🗺️ 하늘을 스쳐 가는 별을 잡으면 보물지도가 딸려 올 확률 (바닥에 떨어진 별은 안 줌 · 별폭풍 유성은 5분에 20개라 뺌)
// ⛏️ 고대 유적 발굴지 (Lv.28 랜드마크): Claude 가 일하는 동안만(성장 ×2 와 같은 때) 삽이 모이고, 그 삽으로 흙판에서 유물을 찾아 팜 (규칙은 dig-site.js · pickCell)
//   찾은 유물은 진열대에 오르고 영구 효과 + 받침대에 올린 그 유물(꾸미기 'relic-<id>')이 보관함으로. 계절 유물을 모두 찾으면 DIG_SEASON_FERT 🧪, 골동품은 레벨 구간 × DIG_ANTIQUE_SHARE 값어치의 🪙·☀️·💧·🧪 중 하나
//   아래 DIG_GOLD_P · DIG_GILT_P · DIG_MAP_P 는 옛 조각 줍기(collectShard)의 확률
export const DIG_SEASON_FERT = 300;
export const DIG_ANTIQUE_SHARE = 0.004;
export const DIG_GOLD_P = 0.1;
// ✨ 금빛 복원: 계절 유물을 다 복원한 뒤 조각은 DIG_GILT_P 확률로 금빛 조각 → 복원한 유물 중 덜 칠한 것 하나에. RELIC_PIECES 개면 금빛 유물 (효과 ×DIG_GILT_FX, 금빛 받침대 소품)
//   못 뽑히면(또는 계절을 다 금빛으로 칠했으면) 지금처럼 골동품
export const DIG_GILT_P = 0.3;
export const DIG_GILT_FX = 1.5;
export const relicGiltId = (id) => `relic-gold-${id}`;
export const DIG_MAP_P = 0.05, DIG_MAP_SURE = 25; // 안 나온 조각이 이어지면 이 개수째엔 꼭 (여덟 시간쯤 일한 몫) · 센 수는 state.dig.mapMiss
export const relicStandId = (id) => `relic-${id}`;
export function relicFxOf(got = {}, gold = {}) {
  const out = { grow: 0, gain: 0, sell: 0, order: 0 };
  for (const [id, n] of Object.entries(got || {})) { const r = RELIC[id]; if (r && n >= RELIC_PIECES) out[r.fx] += r.v * ((gold?.[id] || 0) >= RELIC_PIECES ? DIG_GILT_FX : 1); } // ✨ 금빛 복원한 유물은 효과 ×1.5
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 1000) / 1000;
  return out;
}
export const freshDig = () => ({ acc: 0, shards: [], next: 1, got: {}, gold: {}, antique: 0, maps: [], stand: {}, standGold: {} }); // gold: 유물 id → 칠한 금빛 조각 수 · maps: 🗺️ 가진 보물지도 [{ star, seed }] · stand·standGold: 받침대 소품을 이미 준 유물 (치우거나 팔아도 다시 안 줌)
export const freshStars = () => ({ acc: 0, need: STAR_FALL_S, fallen: [], next: 1, got: {}, dust: 0, caught: 0, lastCatch: 0 });
// 밤(19~6시)에 든 초: t0~t1 (ms) 사이
export function nightSeconds(t0, t1) {
  let sec = 0, t = t0;
  while (t < t1) {
    const d = new Date(t), next = Math.min(t1, new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime());
    const h = d.getHours();
    if (h >= 19 || h < 6) sec += (next - t) / 1000;
    t = next;
  }
  return sec;
}
// 요정의 집(상인 전용 희귀품): 집마다 FAIRY_EVERY_S 초에 한 번 요정이 자라는 밭 하나를 돌봄.
// 물 주기와 비료 주기를 번갈아 하며 그 작물 성장 시간의 FAIRY_WATER / FAIRY_FERT 만큼 자라게 함 (비료는 들지 않음)
export const FAIRY_EVERY_S = 45;
export const FAIRY_WATER = 0.15;
export const FAIRY_FERT = 0.25;
// 여왕 요정: 요정의 집을 받을 때 이 확률로 여왕 요정의 집. 물은 일반 요정의 2배,
// 비료 차례엔 '여왕의 축복'으로 그 밭과 둘레(한 칸 안) 자라는 밭 모두에 FAIRY_FERT
export const FAIRY_QUEEN_CHANCE = 0.05;
const MOSS_TREE = 'heart-tree'; // 🌳 이끼 숲의 심장 나무 (누르면 숲의 심장 원정)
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
// 주문에 나오는 우유는 목장이 이 시간 동안 만드는 양까지 (일반 1시간 · 🎪 특급 3시간) — 기한과 상관없이.
// 작물 주문(밭 20분어치)처럼 금방 모이게. 주문 4자리에 다 우유가 걸려도 4시간어치라 기한(3~8시간) 안에 채울 수 있음
export const GOODS_ORDER_H = 1, GOODS_SPECIAL_H = 3;
export const COW_EVERY_S = 180, COW_COINS = GOODS.find((g) => g.id === 'milk').sell;
// 증축 (목장·닭장을 눌러 그 건물만): 레벨마다 그 건물의 속도 +25%. Lv.3·Lv.6 에 모습이 바뀜 (화면 scene.js DECOR_TIERS)
export const COW_SPEED_PER_LV = 0.25;
export const cowSpeedAt = (lv) => 1 + COW_SPEED_PER_LV * lv;
export const COOP_SPEED_PER_LV = 0.25;
export const coopSpeedAt = (lv) => 1 + COOP_SPEED_PER_LV * lv;
// 🐄🐔 같은 생산 건물이 너무 많으면: 기준 개수(6 + 농장 레벨/4)까지는 다 일하고, 넘는 곳은 하나마다 ×0.93 씩 덜 일함.
// 증축을 많이 한(빠른) 것부터 기준 안에 셈 — 늘리기보다 키우게. 많이 지어도 일하는 몫은 기준 + 약 13곳에서 멈춤
// (목장만 수십 곳 깔면 Claude 를 안 써도 레벨이 하루 만에 오르던 것을 막음)
export const CROWD_BASE = 6, CROWD_EVERY_LV = 4, CROWD_DECAY = 0.93;
export const crowdFree = (level) => CROWD_BASE + Math.floor(Math.max(0, level) / CROWD_EVERY_LV);
export const crowdEff = (rank, level) => (rank < crowdFree(level) ? 1 : CROWD_DECAY ** (rank - crowdFree(level) + 1));
// 🐄🐔 자리 (😣 답답 · 🌿 넉넉) 판정은 public/pens.js — 화면의 옮기기 미리보기와 같은 규칙
export { PEN_KINDS, PEN_STRESS, PEN_CALM, PEN_PLAIN, penMoodMult };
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
  { id: 'fx',      name: '🏗️ 건축물',    desc: '농사를 돕는 건물과 시설 — 사서 맵에 놓으면 효과가 생겨요' },
  { id: 'pets',    name: '🐾 반려동물',  desc: '집을 놓으면 그 집에 맞는 강아지·고양이를 한 마리 입양해요 — 집 근처에서 놀고 밤엔 집 앞에서 자요' },
  { id: 'nature',  name: '🌳 자연',      desc: '나무·덤불·꽃' },
  { id: 'farm',    name: '🪵 농장 소품', desc: '나무통·상자·건초·손수레 같은 농장 살림' },
  { id: 'village', name: '🪑 마을·쉼터', desc: '벤치·우물·모닥불·가로등 같은 마을 시설' },
  { id: 'sets',    name: '🎪 테마 소품', desc: '주제별로 모으는 꾸미기 — 묶음마다 떠돌이 상인이 아껴 둔 ✨ 특상품이 있어요' },
  { id: 'landmark', name: '🏛️ 랜드마크', desc: '높은 레벨에 열리는 커다란 명소 — 종류마다 하나씩, 농장의 얼굴이 돼요' },
  { id: 'gourmet', name: '🎁 이웃 꾸러미', desc: '이웃들이 특등급 답례로 건네는 살림' },
];
const UNICORN_STABLE = 'unicorn-stable'; // 🦄
const ENVOY = 'turtle-byeol', ENVOY_HOME = 'rabbit-notice'; // 🎩 별주부
export const ENVOY_BAIT = 0.2; // 별주부(하트 5개): 직접 낚을 때 미끼 다섯 개에 하나는 건져 옴 (차곡차곡 세므로 운 없음)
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
  { id: 'beehive', name: '벌통', cat: 'fx', cost: 200, perk: msg('주변 {n}칸 밭 성장 +{p}% (여러 개가 겹쳐도 최대 +{m}%)', { n: HIVE_RANGE, p: HIVE_BONUS * 100, m: HIVE_MAX * 100 }), short: `🌱 +${HIVE_BONUS * 100}%` },
  { id: 'chicken-coop', name: '닭장', cat: 'fx', cost: 600, perk: msg('🧪 비료 1 / {m}분', { m: COOP_FERT_EVERY_S / 60 }), short: msg('🧪 1/{m}분', { m: COOP_FERT_EVERY_S / 60 }) },
  { id: 'wheelbarrow', name: '손수레', cat: 'farm', cost: 60 },
  { id: 'mailbox', name: '우체통', cat: 'farm', look: true, cost: 50, perk: '💌 누르면 지난 소식과 방명록을 꺼내 봐요' },
  { id: 'hay-bales', name: '건초 더미', cat: 'farm', cost: 40 },
  { id: 'flower-bed', name: '꽃밭 상자', cat: 'nature', cost: 100 },
  { id: 'flower-pot', name: '화분', cat: 'nature', cost: 25 },
  { id: 'lamp-post', name: '가로등', cat: 'village', cost: 150 },
  // 3차: 풍차·소 목장·해바라기는 효과, 나머지는 꾸미기. foot: 차지하는 칸(n×n)
  // 스프링클러: 밭 구획 가운데에 한 대 (fields[k].spr = 레벨). 꾸미기에서 들고 밭을 누르면 설치, 맵에서 누르면 증축. 레벨마다 그 구획 +15%
  { id: 'windmill', name: '풍차', cat: 'fx', cost: 3000, foot: 2, perk: msg('💧 물 수집 +{p}% (처음 {n}대까지, 농장 Lv.{e}마다 1대 더)', { p: MILL_WATER * 100, n: MILL_MAX, e: FX_CAP_EVERY.windmill }), short: `💧 +${MILL_WATER * 100}%` },
  { id: 'cow-pen', name: '소 목장', cat: 'fx', cost: 2500, foot: 2, perk: msg('🥛 우유 1병 / {m}분 — 📦 창고에 쌓여요 (창고가 없거나 가득 차면 {c}🪙에 바로 판매)', { c: COW_COINS, m: COW_EVERY_S / 60 }), short: msg('🥛 1/{m}분', { c: COW_COINS, m: COW_EVERY_S / 60 }) },
  { id: 'jam-workshop', name: '잼 공방', cat: 'fx', cost: 30000, foot: 2, level: 13, perk: msg('🍓 창고의 딸기·블루베리 → 잼 ({x}배 값) / {m}분', { x: JAM_MULT, m: JAM_EVERY_S / 60 }), short: msg('🫙 ×{x} / {m}분', { x: JAM_MULT, m: JAM_EVERY_S / 60 }) },
  { id: 'cheese-workshop', name: '치즈 공방', cat: 'fx', cost: 12000, foot: 2, level: 11, perk: msg('🥛 창고의 우유 → 치즈 ({x}배 값) / {m}분', { x: 3, m: 1 }), short: msg('🧀 ×{x} / {m}분', { x: 3, m: 1 }) },
  { id: 'bakery', name: '빵집', cat: 'fx', cost: 60000, foot: 2, level: 15, perk: msg('🎃🌽 창고의 호박·옥수수 → 빵 ({x}배 값) / {s}초', { x: 2.5, s: 20 }), short: msg('🥖 ×{x} / {s}초', { x: 2.5, s: 20 }) },
  { id: 'order-board', name: '주문 게시판', cat: 'fx', cost: 800, max: 1, perk: '📋 마을 사람들의 의뢰를 받아요 — 창고 재고로 납품하면 웃돈 (창고 필요, 하나만)', short: '📋 의뢰' },
  // 🏠 농가 2단계에 열리는 건물 (house: 필요한 농가 증축 단계)
  { id: 'goddess-statue', name: '여신 조각상', cat: 'fx', cost: 3_000_000, foot: 2, max: 1, house: 2, perk: '🛒 떠돌이 상인이 더 자주 찾아와요 · 📋 의뢰 보상을 원하는 자원으로 골라 받아요 (하나만)', short: '🛒⏩ 📋🎁' },
  // 🏛️ 랜드마크: 높은 레벨에 열리는 큰 장식 (종류마다 하나). 돈을 벌어 주는 효과는 없고 모습·움직임이 보상
//   look: true → 효과(자원·코인·성장·선물) 없이 보는 재미만 — 꾸미기 칸이 초록(효과)이 아니고 perk 는 갈색 옅은 글씨로 (세계수·관측소는 카드·별자리가 있어 효과)
  //   guest: true → 🏘️ 구경 온 손님도 눌러서 해 볼 수 있음 (그 손님 화면에서만, 주인 농장은 그대로). 무엇을 할지는 public/visit.js 의 GUEST_PLAY[id]
  { id: 'onsen', name: '온천', cat: 'landmark', look: true, cost: 4_000_000, foot: 3, max: 1, perk: '♨️ 김이 모락모락 나는 온천 — 근처 동물들이 들어가 몸을 담그고 쉬어요', short: '♨️ 목욕' },
  { id: 'fireworks-hill', name: '불꽃놀이 언덕', cat: 'landmark', look: true, cost: 6_000_000, foot: 2, max: 1, guest: true, perk: '🎆 밤마다 불꽃이 펑펑 — 언덕을 눌러 언제든 쏘아 올려요', short: '🎆 불꽃' },
  { id: 'ferris-wheel', name: '관람차', cat: 'landmark', look: true, cost: 8_000_000, foot: 2, max: 1, perk: '🎡 커다란 바퀴가 천천히 돌고, 알록달록 곤돌라가 흔들흔들 매달려 있어요', short: '🎡 빙글빙글' },
  { id: 'lighthouse', name: '등대', cat: 'landmark', look: true, cost: 10_000_000, foot: 2, max: 1, perk: '🗼 밤이 되면 꼭대기 불빛이 빙글빙글 돌며 농장을 비춰요', short: '🗼 밤 불빛' },
  { id: 'balloon-port', name: '열기구 정류장', cat: 'landmark', look: true, cost: 15_000_000, foot: 2, max: 1, guest: true, perk: '🎈 4분마다 열기구가 떠올라 농장 위를 한 바퀴 날고 돌아와요 — 정류장을 눌러 바로 띄울 수도 있어요', short: '🎈 비행' },
  { id: 'world-tree', name: '세계수', cat: 'landmark', cost: 65_000_000, foot: 4, max: 1, perk: '🃏 3시간마다 세계수 카드 한 장 (상인 소환·수집·주문·성장·판매 효과·축복 · 🦌 은빛 수사슴 하트 5개면 2시간마다) · 일꾼과 동물이 그늘에서 쉬어요', short: '🃏 카드 뽑기' },
  { id: 'errand-center', name: '심부름센터', cat: 'fx', cost: 3_000_000, foot: 3, max: 1, perk: '📮 특등급 주문을 낼 이웃을 바로 불러오고, 🍖 동물들도 돌봐 주고, 🗺️ 보물지도 소문도 알아봐 줘요 (하나만)', short: '📮 바로 부르기' },
  { id: 'fishing-pier', name: '낚시터', cat: 'fx', cost: 400_000, foot: 2, max: 1, perk: '🎣 낚시터를 누르면 직접 낚시해요 — Claude 가 일하는 동안 미끼가 모여요 · 물길이나 호수와 맞닿은 땅에 놓아요', short: '🎣 직접 낚시' },
  { id: 'seed-lab', name: '종자 연구소', cat: 'fx', cost: 10_000_000, foot: 2, max: 1, perk: '🧬 연구소를 누르면 씨앗 절약(씨앗값 ↓)과 품종 개량(수확 ↑)을 연구해요', short: '🧬 씨앗 연구' },
  { id: 'observatory', name: '별 관측소', cat: 'landmark', cost: 165_000_000, foot: 2, max: 1, perk: '🌠 밤마다 별똥별이 떨어져요 — 주워서 계절 별자리를 채워요 (관측소를 누르면 별자리 도감)', short: '🌠 별자리' },
  { id: 'dig-site', name: '고대 유적 발굴지', cat: 'landmark', cost: 450_000_000, foot: 5, max: 1, perk: '⛏️ Claude 가 일하는 동안 삽이 모여요 — 쪽지를 보고 유물을 찾아 파내면 진열대에 올라 농장이 조금씩 강해져요', short: '⛏️ 유물' },
  { id: SPIRIT_GATE, name: '이끼 돌문', cat: 'nature', look: true, cost: null, merchant: true, noTrade: true, foot: 4, max: 1, perk: '🌀 나루의 영로가 이어진 문 — 누르면 숲의 심장으로 가요', short: '🌀 영로' }, // 조각을 다 맞추고 나루에게 재료를 건네면 하나
  ...['벼룩시장 돗자리', '넓은 벼룩시장 돗자리', '아주 넓은 벼룩시장 돗자리'].map((name, k) => ({ id: FLEA.sizes[k].id, name, cat: 'village', look: true, cost: null, merchant: true, noTrade: true, foot: FLEA.sizes[k].foot, max: 1, perk: '🧺 안 쓰는 물건을 올려 두면 이웃이 제 물건과 바꿔 가요', short: '🧺 벼룩시장' })), // 안 쓰는 물건이 쌓이면 나루가 하나 가져다줌. 코인을 내면 다음 크기로
  { id: MOSS_TREE, name: '심장 나무', cat: 'nature', look: true, cost: null, merchant: true, noTrade: true, foot: 4, max: 1, perk: '🌳 뿌리 사이 문으로 들어가면 숲의 심장이에요', short: '🌳 숲의 심장' }, // 🍄 이끼 숲이 열릴 때 숲 안쪽에 서 있음 (옮길 수 있음)
  { id: 'name-sign', name: '이름팻말', cat: 'village', look: true, cost: 300_000, house: 2, perk: '🪧 적은 글씨가 전광판처럼 흘러가요 — 놓은 뒤 팻말을 눌러 글씨를 바꿔요', short: '🪧 전광판' },
  { id: 'sunflower-bed', name: '해바라기', cat: 'nature', cost: 400, perk: msg('☀️ 햇빛 수집 증가 (몇 개든 모두 효과, 많을수록 하나가 보태는 몫은 줄어요 — 4개 +40%, 12개 +79%, 30개 +122%)'), short: '☀️ ↑' },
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
  { id: 'greenhouse', name: '사계절 온실텃밭', cat: 'fx', cost: GREENHOUSE.cost, max: GH_MAX, perk: msg('🏡 밭 구획 하나에 씌워요 · 안은 늘 제철: 제철이 아닌 작물은 수확 ×{y}, 제철 작물은 성장 +{g}%', { y: 1 + GREENHOUSE.yield, g: GREENHOUSE.grow * 100 }), short: '🏡 늘 제철' },
  { id: 'waterwheel', name: '물레방아', cat: 'fx', cost: WATERWHEEL.cost, foot: 2, max: 1, perk: msg('🌊 바퀴 앞 칸에 물길을 대면 바퀴가 돌아요 — 그 물길이 울타리에 닿은 밭은 모두 수확 +{p}% (하나만)', { p: WATERWHEEL.yield * 100 }), short: msg('🌊 수확 +{p}%', { p: WATERWHEEL.yield * 100 }) },
  { id: 'sprinkler', name: '스프링클러', cat: 'farm', cost: 0, perk: msg('🚿 밭 구획 가운데에 한 대 · 레벨마다 그 구획 16칸 성장 +{p}% · 비료 효율이 100%가 되면 수확 덤 +{y}%도', { p: 15, y: 2 }), short: '🌱 +15%' },
  { id: 'tool-rack', name: '공구 걸이', cat: 'farm', cost: 70 },
  { id: 'swing', name: '나무 그네', cat: 'village', cost: 180 },
  { id: 'parasol-table', name: '파라솔 테이블', cat: 'village', cost: 160 },
  { id: 'rose-arch', name: '장미 아치', cat: 'village', cost: 140, desc: '길 위에도 세울 수 있어요 — 일꾼이 밑으로 지나다녀요' },
  { id: 'lemonade-stand', name: '레모네이드 노점', cat: 'village', cost: 220 },
  { id: 'hammock', name: '해먹', cat: 'village', cost: 150 },
  { id: 'quilt-rack', name: '이불 빨래', cat: 'village', cost: 170 },
  { id: 'knitting-basket', name: '뜨개질 바구니', cat: 'village', cost: 90 },
  { id: 'old-suitcases', name: '낡은 여행가방', cat: 'village', cost: 110 },
  { id: 'newspaper-stand', name: '신문 가판대', cat: 'village', cost: 200 },
  { id: 'jangdokdae', name: '장독대', cat: 'village', cost: 240 },
  { id: 'picnic', name: '피크닉 매트', cat: 'village', cost: 120, foot: 2 },
  { id: 'fountain', name: '분수', cat: 'village', cost: 1200, foot: 2 },
  // 반려동물 집: 놓을 때마다 그 집의 동물(pet: 화면의 동물 시트 이름)이 한 마리씩 입양됨
  { id: 'doghouse', name: '갈색 강아지 집', cat: 'pets', cost: 350, pet: 'dog-brown', petName: '갈색 강아지', perk: '갈색 강아지 한 마리 입양', short: '🐶 입양' },
  { id: 'doghouse-corgi', name: '웰시코기 집', cat: 'pets', cost: 400, pet: 'dog-corgi', petName: '웰시코기', perk: '웰시코기 한 마리 입양', short: '🐶 입양' },
  { id: 'doghouse-poodle', name: '푸들 집', cat: 'pets', cost: 400, pet: 'dog-poodle', petName: '푸들', perk: '푸들 한 마리 입양', short: '🐶 입양' },
  { id: 'doghouse-bichon', name: '비숑 집', cat: 'pets', cost: 400, pet: 'dog-bichon', petName: '비숑', perk: '하얀 솜뭉치 비숑 한 마리 입양', short: '🐶 입양' },
  { id: 'cat-tower', name: '치즈 고양이 집', cat: 'pets', cost: 400, pet: 'cat-orange', petName: '치즈 고양이', perk: '치즈 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'cat-tower-calico', name: '삼색 고양이 집', cat: 'pets', cost: 400, pet: 'cat-calico', petName: '삼색 고양이', perk: '삼색 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'cat-tower-gray', name: '회색 고양이 집', cat: 'pets', cost: 400, pet: 'cat-gray', petName: '회색 고양이', perk: '회색 줄무늬 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'cat-tower-black', name: '검은 고양이 집', cat: 'pets', cost: 450, pet: 'cat-black', petName: '검은 고양이', perk: '검은 고양이 한 마리 입양', short: '🐱 입양' },
  { id: 'rabbit-hutch', name: '흰 토끼 집', cat: 'pets', cost: 400, pet: 'rabbit-white', petName: '흰 토끼', perk: '흰 토끼 한 마리 입양', short: '🐰 입양' },
  { id: 'turtle-house', name: '거북이 돌집', cat: 'pets', cost: 200000, pet: 'turtle', petName: '거북이', perk: '거북이 한 마리 입양', short: '🐢 입양' },
  { id: 'rabbit-hutch-lop', name: '롭이어 토끼 집', cat: 'pets', cost: 450, pet: 'rabbit-lop', petName: '롭이어 토끼', perk: '귀가 처진 롭이어 토끼 한 마리 입양', short: '🐰 입양' },
  { id: 'bear-den', name: '아기 곰 바위굴', cat: 'pets', cost: 500_000, level: 15, foot: 2, pet: 'bear', petName: '아기 곰', perk: '숲에서 온 아기 곰 한 마리 입양', short: '🐻 입양' },
  { id: 'parrot-stand', name: '앵무새 놀이터', cat: 'pets', cost: 200_000, level: 10, pet: 'parrot', petName: '초록 앵무새', perk: '수다쟁이 초록 앵무새 한 마리 입양', short: '🦜 입양' },
  // 떠돌이 상인 전용 희귀품 (merchant: true, 코인으로는 못 삼 — 상인에게 작물로 바꿔야 생김)
  { id: 'fox-den', name: '여우 굴', cat: 'pets', cost: null, merchant: true, pet: 'fox', petName: '여우', perk: '여우 한 마리 입양 (떠돌이 상인 전용)', short: '🦊 입양' },
  { id: 'raccoon-log', name: '너구리 통나무', cat: 'pets', cost: null, merchant: true, pet: 'raccoon', petName: '너구리', perk: '너구리 한 마리 입양 (떠돌이 상인 전용)', short: '🦝 입양' },
  { id: 'hedgehog-burrow', name: '고슴도치 굴', cat: 'pets', cost: null, merchant: true, pet: 'hedgehog', petName: '고슴도치', perk: '고슴도치 한 마리 입양 (떠돌이 상인 전용)', short: '🦔 입양' },
  { id: 'fawn-nest', name: '아기 사슴 쉼터', cat: 'pets', cost: null, merchant: true, pet: 'deer', petName: '아기 사슴', perk: '아기 사슴 한 마리 입양 (떠돌이 상인 전용)', short: '🦌 입양' },
  { id: 'red-panda-stump', name: '레서판다 그루터기', cat: 'pets', cost: null, merchant: true, pet: 'redpanda', petName: '레서판다', perk: '레서판다 한 마리 입양 (떠돌이 상인 전용)', short: '🐾 입양' },
  { id: 'panda-house', name: '판다 대나무 집', cat: 'pets', cost: null, merchant: true, foot: 2, pet: 'panda', petName: '판다', perk: '판다 한 마리 입양 (떠돌이 상인 전용)', short: '🐼 입양' },
  // soon: true 면 그림(동물 시트·집)이 아직 없다는 뜻 — 상인이 내놓지 않고, 도감엔 '곧 와요'로
  { id: 'alpaca-barn', name: '알파카 오두막', cat: 'pets', cost: null, merchant: true, foot: 2, pet: 'alpaca', petName: '알파카', perk: '알파카 한 마리 입양 (떠돌이 상인 전용)', short: '🦙 입양' },
  { id: 'pony-stable', name: '조랑말 마구간', cat: 'pets', cost: null, merchant: true, foot: 2, pet: 'pony', petName: '제주 조랑말', perk: '제주 조랑말 한 마리 입양 (떠돌이 상인 전용)', short: '🐴 입양' }, // 싸우지 않고 농부가 타는 탈것 (MOUNTS)
  { id: 'night-stable', name: '별빛 마구간', cat: 'pets', cost: null, merchant: true, noTrade: true, wild: true, foot: 2, pet: 'pony-night', petName: '밤하늘 망아지', perk: '밤하늘 망아지 한 마리 입양', short: '🐴 입양' }, // 🌌 상인이 팔지 않고, 밤마다 찾아오는 망아지를 길들이면 받음 (wild.js)
  { id: UNICORN_STABLE, name: '무지개 마구간', cat: 'pets', cost: null, merchant: true, noTrade: true, sky: true, foot: 2, pet: 'pony-unicorn', petName: '유니콘', perk: '유니콘 한 마리 입양', short: '🦄 입양' }, // 🦄 별지도에 없는 별들을 다 이으면 받음 (finishUnicorn)
  { id: ENVOY_HOME, name: '토끼 찾는 벽보', cat: 'pets', cost: null, merchant: true, noTrade: true, river: true, max: 1, pet: ENVOY, petName: '별주부', perk: '용왕님의 심부름꾼 별주부가 지내요', short: '🎩 별주부' }, // 네 계절의 물의 주인을 모두 놓아주면 받음 (advanceEnvoy)
  // season: 그 계절에만 상인이 데려옴 (아기 펭귄은 겨울 한정)
  { id: 'penguin-igloo', name: '아기 펭귄 이글루', cat: 'pets', cost: null, merchant: true, season: 'winter', foot: 2, pet: 'penguin', petName: '아기 펭귄', perk: '아기 펭귄 한 마리 입양 (떠돌이 상인 · 겨울 한정)', short: '🐧 입양' },
  { id: 'polar-bear-den', name: '아기 북극곰 눈굴', cat: 'pets', cost: null, merchant: true, season: 'winter', foot: 2, pet: 'polarbear', petName: '아기 북극곰', perk: '아기 북극곰 한 마리 입양 (떠돌이 상인 · 겨울 한정)', short: '🐻‍❄️ 입양' },
  { id: 'tit-perch', name: '오목눈이 횃대', cat: 'pets', cost: null, merchant: true, season: 'winter', pet: 'tit', petName: '흰머리오목눈이', perk: '흰머리오목눈이 무리 입양 (떠돌이 상인 · 겨울 한정)', short: '🐦 입양' },
  { id: 'otter-holt', name: '물가 수달 굴', cat: 'pets', cost: null, merchant: true, season: 'summer', foot: 2, pet: 'otter', petName: '아기 수달', perk: '아기 수달 한 마리 입양 (떠돌이 상인 · 여름 한정)', short: '🦦 입양' },
  { id: 'capybara-onsen', name: '카피바라 유자 온천', cat: 'pets', cost: null, merchant: true, season: 'autumn', foot: 2, pet: 'capybara', petName: '아기 카피바라', perk: '아기 카피바라 한 마리 입양 (떠돌이 상인 · 가을 한정)', short: '♨️ 입양' },
  { id: 'hamster-house', name: '햄스터 씨앗 집', cat: 'pets', cost: null, merchant: true, season: 'spring', pet: 'hamster', petName: '햄스터', perk: '햄스터 한 마리 입양 (떠돌이 상인 · 봄 한정)', short: '🐹 입양' },
  // 세계수 전설 동물의 '집' (보이지 않음 — 세계수 자리를 집으로 씀. merchant+noTrade 라 꾸미기 탭엔 안 보이고 상인도 안 팖)
  // 👑 명인 전용 꾸미기: 작물을 숙련 5등급까지 키우면 보관함에 하나 (코인·상인으로는 못 얻음) · master: 그 작물
  { id: 'carrot-rocket', name: '당근 로켓', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'carrot', max: 1, foot: 1, perk: '🥕 당근 명인만 가진 로켓 — 농장에 두면 당근 수확 +20% · 누르면 일꾼이 밧줄로 뽑아 발사해요', short: '👑 명인 전용' },
  { id: 'tomato-catapult', name: '토마토 축제 투석기', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'tomato', max: 1, foot: 2, perk: '🍅 토마토 명인만 가진 투석기 — 농장에 두면 토마토 수확 +20% · 누르면 일꾼이 과녁을 세워요', short: '👑 명인 전용' },
  { id: 'popcorn-cart', name: '팝콘 수레', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'corn', max: 1, foot: 1, perk: '🌽 옥수수 명인만 가진 수레 — 농장에 두면 옥수수 수확 +20% · 누르면 일꾼이 한 솥 가득 튀겨요', short: '👑 명인 전용' },
  { id: 'strawberry-milk-stand', name: '딸기 우유 가판대', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'strawberry', max: 1, foot: 2, perk: '🍓 딸기 명인만 가진 가판대 — 농장에 두면 딸기 수확 +20% · 누르면 일꾼들이 한 병씩 꿀꺽', short: '👑 명인 전용' },
  { id: 'pumpkin-carriage', name: '호박 마차', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'pumpkin', max: 1, foot: 2, perk: '🎃 호박 명인만 가진 마차 — 농장에 두면 호박 수확 +20% · 타면 파티룩으로 갈아입어요 · 지붕은 고양이 낮잠 자리', short: '👑 명인 전용' },
  { id: 'watermelon-slide', name: '수박 미끄럼틀', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'watermelon', max: 1, foot: 2, perk: '🍉 수박 명인만 가진 미끄럼틀 — 농장에 두면 수박 수확 +20% · 쉬는 일꾼이 타러 와요', short: '👑 명인 전용' },
  { id: 'blueberry-ufo', name: '블루베리 우주선', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'blueberry', max: 1, foot: 2, perk: '🫐 블루베리 명인만 가진 우주선 — 농장에 두면 블루베리 수확 +20% · 누르면 일꾼을 태워 하늘을 한 바퀴', short: '👑 명인 전용' },
  { id: 'grape-trampoline', name: '포도 젤리 트램펄린', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'grape', max: 1, foot: 2, perk: '🍇 포도 명인만 가진 트램펄린 — 농장에 두면 포도 수확 +20% · 누르면 일꾼들이 통통 튀어요', short: '👑 명인 전용' },
  { id: 'pineapple-stage', name: '파인애플 훌라 무대', cat: 'farm', cost: null, merchant: true, noTrade: true, master: 'pineapple', max: 1, foot: 2, perk: '🍍 파인애플 명인만 가진 무대 — 농장에 두면 파인애플 수확 +20% · 누르면 일꾼들이 훌라를 춰요', short: '👑 명인 전용' },
  { id: 'tree-stag', name: '은빛 수사슴', cat: 'pets', cost: null, merchant: true, legend: true, noTrade: true, foot: 4, pet: 'stag', petName: '은빛 수사슴', perk: '세계수에 사는 전설 동물 (세계수 카드 전설)', short: '🦌 전설' },
  { id: 'tree-owl', name: '세계수 부엉이', cat: 'pets', cost: null, merchant: true, legend: true, noTrade: true, foot: 4, pet: 'owl', petName: '세계수 부엉이', perk: '세계수에 사는 전설 동물 (세계수 카드 전설)', short: '🦉 전설' },
  // 💧 이슬 샘: 은빛 수사슴이 세계수로 올 때 함께 옴 (꾸미기 보관함). 놓으면 수사슴이 가끔 물을 마시러 감
  // 💧 이슬 샘 · 🌱 세계수 묘목: 세계수 카드 전설로만 얻는 꾸미기 (꾸미기 보관함). 샘을 세계수 10칸 안에 놓으면 은빛 수사슴이 가끔 물을 마시러 감
  { id: EXP_BEAD.id, name: EXP_BEAD.name, cat: 'pets', cost: null, merchant: true, legend: true, noTrade: true, bead: EXP_BEAD.key, max: 1, pet: 'gumiho', petName: '아기 구미호', perk: '🔮 새근새근 숨소리가 들려요', short: '🔮 누구의 구슬일까' }, // 이끼 숲 보스 상자에서만
  { id: EXP_EGG.id, name: EXP_EGG.name, cat: 'pets', cost: null, merchant: true, legend: true, noTrade: true, bead: EXP_EGG.key, max: 1, pet: 'dragon', petName: '눈꽃 아기 용', perk: '🥚 톡톡, 안에서 소리가 나요', short: '🥚 무엇이 태어날까' }, // 얼음 신전 보스 상자에서만
  { id: 'dew-spring', name: '이슬 샘', cat: 'nature', look: true, cost: null, merchant: true, noTrade: true, legend: true, perk: '🦌 세계수 가까이(10칸 안) 놓으면 은빛 수사슴이 가끔 물을 마시러 와요', short: '🦌 물 마시기' },
  { id: 'world-sapling', name: '세계수 묘목', cat: 'nature', look: true, cost: null, merchant: true, noTrade: true, legend: true, perk: '🌳 세계수가 틔운 작은 묘목 — 바람에 살랑이고 계절 따라 잎 색이 바뀌어요', short: '🌳 세계수 묘목' },
  { id: 'golden-coop', name: '황금 닭장', cat: 'fx', cost: null, merchant: true, perk: '🥚 황금 닭이 가끔 농장 어딘가에 반짝이는 걸 숨겨 둬요', short: '🥚 황금알' },
  { id: 'rainbow-mushrooms', name: '무지개 버섯', cat: 'nature', cost: null, merchant: true },
  { id: 'crystal-garden', name: '수정 정원', cat: 'nature', cost: null, merchant: true, perk: msg('☀️ 햇빛 수집 +{p}% (처음 {n}개까지, 농장 Lv.{e}마다 1개 더)', { p: CRYSTAL_SUN * 100, n: CRYSTAL_MAX, e: FX_CAP_EVERY['crystal-garden'] }), short: `☀️ +${CRYSTAL_SUN * 100}%` },
  { id: 'star-lamp', name: '별빛 가로등', cat: 'village', cost: null, merchant: true },
  { id: 'wishing-well', name: '소원 우물', cat: 'village', cost: null, merchant: true, once: true, perk: '🌦️ 우물을 눌러 코인을 내고 날씨(10분)나 계절(1시간)을 빌어요', short: '🌦️ 소원' }, // once: 하나면 충분 (소원은 우물 수와 상관없음) — 가지고 있으면 상인이 다시 내놓지 않음
  { id: 'fairy-house', name: '요정의 집', cat: 'village', cost: null, merchant: true, perk: msg('🧚 요정이 {s}초마다 자라는 밭 한 칸에 날아와 물(+{w}%)과 비료(+{f}%)를 번갈아 줘요 — 그만큼 바로 자라요 (비료는 안 들어요)', { s: FAIRY_EVERY_S, w: FAIRY_WATER * 100, f: FAIRY_FERT * 100 }), short: '🧚 밭 돌봄' },
  // ✨ 특등급 귀한 물건 (계절 한정 · 떠돌이 상인이 특등급 작물을 받고만 내줌 — PREMIUM_RARES). premiumRare: 보통 교환 자리엔 안 나옴
  { id: 'sakura-teahouse', name: '벚꽃 찻집', cat: 'village', cost: null, merchant: true, premiumRare: true, stack: SEASON_MAX, season: 'spring', foot: 3, perk: msg('🌸 특등급으로 키울 때 드는 햇빛·물이 씨앗값의 {a}배 → {b}배로 줄어요 (최대 {max}채 — 겹칠수록 세지지만 조금씩 덜)', { max: SEASON_MAX, a: PREMIUM_COST, b: TEAHOUSE_PREMIUM_COST }), short: msg('✨ ×{a}→×{b}', { a: PREMIUM_COST, b: TEAHOUSE_PREMIUM_COST }) },
  { id: 'shaved-ice-stand', name: '빙수 노점', cat: 'village', cost: null, merchant: true, premiumRare: true, stack: SEASON_MAX, season: 'summer', foot: 3, perk: msg('🍧 눌러서 빙수 한턱 — 근처 일꾼들이 한 그릇씩 먹고 힘내서 {m}분 동안 작물이 {x}배로 자라요 ({h}시간에 한 번) (최대 {max}채 — 겹칠수록 세지지만 조금씩 덜)', { max: SEASON_MAX, m: ICE_TREAT.min, x: ICE_TREAT.mult, h: ICE_TREAT.gapH }), short: '🍧 한턱' },
  { id: 'wine-cellar', name: '포도주 저장고', cat: 'village', cost: null, merchant: true, premiumRare: true, stack: SEASON_MAX, season: 'autumn', foot: 3, perk: msg('🍷 서늘한 돌 저장고에 특등급 작물을 따로 보관해요 — 창고 한도와 별개로 창고의 {p}%만큼 (최대 {max}채 — 겹칠수록 세지지만 조금씩 덜)', { max: SEASON_MAX, p: CELLAR_SHARE * 100 }), short: '🍷 따로 보관' },
  { id: 'bungeoppang-stall', name: '붕어빵 가게', cat: 'village', cost: null, merchant: true, premiumRare: true, stack: SEASON_MAX, season: 'winter', foot: 3, perk: msg('🐟 특등급 칸을 거둘 때 {n}번에 한 번꼴로 특등급 작물이 하나 더 나와요 · 쉬는 일꾼이 앞에서 하나씩 사 먹어요 (최대 {max}채 — 겹칠수록 세지지만 조금씩 덜)', { max: SEASON_MAX, n: Math.round(1 / BUNGEO_PREMIUM_EXTRA) }), short: '🐟 특등급 덤' },
  // 🏮 등불 정자 (2×2): 밤이면 처마 등불이 켜지고 풍등이 하나씩 하늘로 떠오름 (보는 재미)
  { id: 'lantern-pavilion', name: '등불 정자', cat: 'village', cost: null, merchant: true, foot: 2 },
  // 🫧 비눗방울 기계: 가끔 고리에서 비눗방울이 둥실둥실 — 눌러 톡 터뜨리는 손맛 (보상 없음)
  { id: 'bubble-machine', name: '비눗방울 기계', cat: 'village', look: true, cost: null, merchant: true, perk: msg('🫧 비눗방울을 눌러 톡 터뜨려 보세요 — 근처 고양이·강아지도 쫓아가 잡아요') },
  // 🎨 화가의 이젤: 캔버스에 어제의 그림일기 그림이 걸림 (그림이 없으면 연필 밑그림)
  // 🔆 햇빛 프리즘: 낮에 남는 물을 햇빛으로 (여러 개면 더 빨리, PRISM_STACK 개까지)
  { id: 'sun-prism', name: '햇빛 프리즘', cat: 'fx', cost: null, merchant: true, stack: PRISM_STACK, perk: msg('☀️ 낮에 작물에 쓰고도 남는 물을 햇빛으로 바꿔요 (💧{r} → ☀️1) · 여러 개 놓으면 더 빠르고 알뜰하게 바꿔요 ({n}개면 💧{r2} → ☀️1)', { r: PRISM_RATIO, r2: prismRatio(PRISM_STACK), n: PRISM_STACK }), short: '💧→☀️' },
  // ☁️ 꼬마 구름 기계: 낮에 남는 햇빛을 물로 (여러 개면 더 빨리, PRISM_STACK 개까지). 바꿀 때마다 꼬마 구름이 근처 밭에 비를 뿌림 (보기만)
  { id: 'cloud-machine', name: '꼬마 구름 기계', cat: 'fx', cost: null, merchant: true, stack: PRISM_STACK, perk: msg('💧 낮에 작물에 쓰고도 남는 햇빛을 물로 바꿔요 (☀️{s} → 💧{w}) · 여러 개 놓으면 더 빠르고 알뜰하게 바꿔요 ({n}개면 ☀️{s} → 💧{w2})', { s: CLOUD_SUN, w: CLOUD_WATER, w2: cloudWater(PRISM_STACK), n: PRISM_STACK }), short: '☀️→💧' },
  { id: 'easel', name: '화가의 이젤', cat: 'village', look: true, cost: null, merchant: true, perk: msg('🖼️ 캔버스에 어제의 그림일기 그림이 걸려요') },
  // 🎄 눈꽃 트리: 상인이 겨울에만 가져옴 (season). 밤엔 전구가 반짝이고, 하루 한 번 트리마다 밑에 선물 상자 (openTreeGift)
  { id: 'chestnut-brazier', name: '군밤 기계', cat: 'village', look: true, cost: null, merchant: true, season: 'winter', foot: 2, perk: msg('🌰 기계를 누르면 군밤이 톡 튀어요') },
  { id: 'ice-fishing', name: '얼음 낚시터', cat: 'village', look: true, cost: null, merchant: true, season: 'winter', foot: 2, perk: msg('🎣 겨울 전용 — 꽁꽁 언 물길·호수 위(네 칸 모두 얼음)에 놓아요. 의자에 앉아 쉬는 일꾼만 낚시하고 (누르면 가까운 일꾼이 하던 일을 멈추고 와서 낚아요), 낚은 물고기는 일기장 물고기 도감에 모여요') },
  { id: 'snow-tree', name: '눈꽃 트리', cat: 'village', cost: null, merchant: true, season: 'winter', perk: msg('🎁 하루 한 번 트리마다 선물 상자 — 열면 코인 · 🧪{f} · 많을수록 하나의 몫은 조금씩 줄어요', { f: 20 }), short: '🎁 선물' },
  // 여왕 요정의 집: 상인과 요정의 집을 바꿀 때 FAIRY_QUEEN_CHANCE 확률로 대신 받음 (상인이 따로 내놓지는 않음)
  { id: 'fairy-house-queen', name: '여왕 요정의 집', cat: 'village', cost: null, merchant: true, noTrade: true, perk: msg('👑 여왕 요정이 {s}초마다 날아와 물은 두 배(+{w}%), 비료 차례엔 그 밭과 둘레 한 칸의 자라는 밭 모두에 축복(+{f}%)을 내려요', { s: FAIRY_EVERY_S, w: FAIRY_WATER * 200, f: FAIRY_FERT * 100 }), short: '👑 여왕의 축복' },
  // 살 수 없는 것: 허수아비(하나뿐), 햇빛 온실(상점 레벨을 올리면 하나씩 생김)
  { id: 'scarecrow',   name: '허수아비', cat: 'farm',   cost: null },
  { id: 'solar',       name: '햇빛 온실', cat: 'fx', cost: null, perk: msg('☀️ 하나마다 햇빛 수집 +{p}% (산 개수만큼 — 보관함에 있어도 셈)', { p: 20 }), short: '☀️ +20%' },
];
// 레벨마다 열리는 장식: 처음엔 기본 소품만, 레벨이 오를 때마다 새 시설·동물·나무가 하나둘 열림 (적힌 레벨부터 살 수 있음).
// 이미 산 것은 그대로 두고 놓기·옮기기도 그대로 — 사는 것만 막는다
export const DECOR_LEVELS = {
  2: ['beehive', 'picnic', 'weathervane', 'cat-tower'],
  3: ['chicken-coop', 'well', 'lamp-post', 'swing', 'sunflower-bed', 'knitting-basket'],
  4: ['rose-arch', 'hammock', 'parasol-table', 'lemonade-stand', 'doghouse-corgi', 'cat-tower-calico', 'old-suitcases'],
  5: ['order-board', 'pond', 'water-pump', 'rabbit-hutch', 'cat-tower-gray', 'quilt-rack', 'newspaper-stand'],
  6: ['fountain', 'tree-apple', 'doghouse-poodle', 'doghouse-bichon', 'rabbit-hutch-lop', 'jangdokdae'],
  7: ['windmill', 'tree-cherry', 'cat-tower-black'],
  8: ['cow-pen'],
  12: ['fishing-pier'], // 🎣 손으로 하는 낚시
  14: ['onsen'], // 중간 명소 (랜드마크 탭): 온천 → 불꽃놀이 언덕 → 관람차
  16: ['fireworks-hill'],
  17: ['ferris-wheel'],
  18: ['errand-center'], // 📮 특등급 주문을 바로 불러오는 심부름센터
  20: ['lighthouse'],
  21: ['balloon-port'],
  22: ['seed-lab'], // 🧬 종자 연구소 (모노레일과 같은 레벨)
  24: ['world-tree'],
  29: ['greenhouse'], // 🏡 밭 구획에 씌우는 사계절 온실텃밭 (계절 밖 작물도 제철처럼)
  30: ['waterwheel'], // 🌊 물길로 이은 밭들의 수확을 한꺼번에 늘리는 물레방아
  28: ['dig-site'], // ⛏️ 낮에 일하며 모으는 유물 (밤의 별 관측소와 짝)
  26: ['observatory'], // 🔭 별자리 수집을 여는 마지막 명소 (세계수 다음)
};
for (const [lv, ids] of Object.entries(DECOR_LEVELS)) for (const id of ids) DECOR.find((d) => d.id === id).level = Number(lv);
// 🎪 테마 소품 묶음: 레벨마다 주제 하나 (🎪 테마 소품 탭). 기본 소품(items)은 코인으로 사고 — 값은 그 레벨까지 쌓는 코인의 THEME_PRICE × 크기 배율.
// ✨ 특상품(special)은 코인으로 못 삼: 묶음 소품을 다 모으고 조건(need)까지 채우면 떠돌이 상인이 특등급 작물을 받고 가져옴 (받은 뒤에도 가끔 또)
// items: [id, 이름, 값 배율, 발자국] · special: [id, 이름, 발자국]
export const THEME_PRICE = 0.005;
export const THEME_SETS = [
  { id: 'garden', name: '텃밭 가꾸기', emoji: '🌱', level: 7, items: [['herb-planter', '허브 화단', 1], ['pot-shelf', '모종 선반', 1], ['crop-stake', '작물 팻말', 0.6], ['seed-stand', '씨앗 진열대', 1], ['can-rack', '물뿌리개 걸이', 1]], special: [], prem: [['cold-frame', '유리 모종 상자', { tomato: 20 }], ['bug-hotel', '곤충 호텔', { strawberry: 20 }], ['compost-bin', '퇴비 상자', { carrot: 30 }], ['rain-barrel', '빗물 통', { pumpkin: 20 }], ['cucumber-trellis', '오이 넝쿨 지지대', { tomato: 30 }], ['pot-tower', '토분 탑', { strawberry: 30 }], ['bird-feeder', '새 모이통', { corn: 30 }], ['hoop-tunnel', '미니 비닐 터널', { carrot: 40 }]] },
  { id: 'cafe', name: '들판 카페', emoji: '☕', level: 9, items: [['cafe-table', '카페 테이블', 1], ['menu-board', '메뉴 칠판', 0.6], ['flower-pergola', '꽃 덩굴 그늘막', 1.8, 2]], special: [['coffee-cart', '장인 커피 수레']], prem: [['cake-case', '케이크 진열장', { strawberry: 30 }], ['garden-sofa', '야외 소파', { blueberry: 25 }], ['bike-planter', '꽃 자전거', { watermelon: 25 }], ['bean-sacks', '원두 자루', { corn: 30 }], ['egg-chair', '달걀 그네의자', { pumpkin: 30 }], ['lemon-tree', '레몬 나무 화분', { tomato: 35 }], ['planter-screen', '화분 칸막이', { carrot: 40 }], ['gramophone-table', '축음기 탁자', { blueberry: 30 }]] },
  { id: 'camp', name: '숲속 캠핑장', emoji: '🏕️', level: 11, items: [['log-stools', '통나무 의자', 0.6], ['string-lights', '꼬마 전구 줄', 1], ['camp-chair', '캠핑 의자', 1], ['clothesline', '빨랫줄', 1]], special: [['camp-tent', '별빛 텐트', 2]], prem: [['canoe-rack', '카누 거치대', { pumpkin: 40 }], ['lantern-post', '랜턴 기둥', { corn: 30 }], ['camp-kitchen', '야외 조리대', { tomato: 35 }], ['tripod-pot', '삼각대 솥', { carrot: 40 }], ['trail-board', '숲길 안내판', { corn: 35 }], ['sleeping-bags', '침낭과 배낭', { strawberry: 35 }], ['mushroom-stump', '버섯 채집 그루터기', { pumpkin: 35 }], ['firewood-jige', '장작 지게', { carrot: 45 }]] },
  { id: 'flower', name: '꽃집 골목', emoji: '💐', level: 13, items: [['flower-buckets', '양동이 꽃', 1], ['vine-trellis', '덩굴 격자', 1], ['flower-steps', '꽃 계단 진열대', 1.4]], special: [['flower-cart', '사계절 꽃 수레']], prem: [['flower-trike', '꽃 세발자전거', { strawberry: 35 }], ['wreath-stand', '화환 걸이', { pumpkin: 30 }], ['flower-cabinet', '유리 꽃장', { blueberry: 35 }], ['potting-bench', '분갈이 작업대', { carrot: 40 }], ['wrap-counter', '꽃다발 포장대', { corn: 40 }], ['hydrangea-urn', '수국 항아리', { blueberry: 35 }], ['basket-post', '행잉 바스켓 기둥', { strawberry: 40 }], ['flower-sign', '꽃집 간판', { tomato: 40 }]] },
  { id: 'water', name: '물가 쉼터', emoji: '🦆', level: 15, items: [['wood-deck', '나무 데크', 0.6], ['fishing-stool', '낚시 의자', 1], ['duck-family', '오리 가족', 1], ['lily-basin', '수련 돌확', 1]], special: [['swan-dock', '백조 보트 선착장']], prem: [['rowboat', '나룻배', { watermelon: 45 }], ['dock-lamp', '부두 등', { corn: 40 }], ['frog-fountain', '개구리 분수', { blueberry: 40 }], ['reed-pot', '갈대 화분', { tomato: 35 }], ['rod-rack', '낚싯대 거치대', { pumpkin: 40 }], ['life-ring', '구명 튜브 기둥', { tomato: 40 }], ['stone-cairn', '조약돌 돌탑', { corn: 45 }], ['kingfisher-house', '물총새 새집', { watermelon: 40 }]] },
  { id: 'festival', name: '여름 축제', emoji: '🎪', level: 18, items: [['balloon-bunch', '풍선 다발', 0.6], ['flag-garland', '삼각 깃발 줄', 1], ['ring-toss', '고리 던지기', 1]], special: [['cotton-candy-cart', '솜사탕 수레']], prem: [['mini-carousel', '작은 회전목마', { grape: 40, watermelon: 40 }, 2], ['shooting-booth', '사격 놀이', { corn: 45 }], ['mask-stand', '가면 걸이', { strawberry: 40 }], ['festival-drum', '축제 북', { pumpkin: 45 }], ['goldfish-tub', '금붕어 뜨기', { watermelon: 45 }], ['photo-board', '얼굴 구멍 사진판', { strawberry: 45 }], ['pinwheel-stand', '바람개비 가판', { tomato: 45 }], ['high-striker', '힘 겨루기 망치 탑', { grape: 40 }]] },
  { id: 'market', name: '장터 거리', emoji: '🧺', level: 21, items: [['fruit-stall', '과일 좌판', 1], ['market-booth', '천막 가게', 1.8, 2], ['basket-pile', '바구니 더미', 0.6], ['hanging-scale', '저울 걸이', 1]], special: [], prem: [['spice-stall', '향신료 좌판', { tomato: 50 }], ['cheese-stack', '치즈 더미', { pumpkin: 50 }], ['bread-rack', '빵 진열대', { corn: 50 }], ['pottery-stall', '도자기 좌판', { grape: 45 }], ['honey-stall', '꿀단지 좌판', { blueberry: 50 }], ['toy-stall', '나무 장난감 좌판', { watermelon: 50 }], ['yarn-stall', '털실 좌판', { strawberry: 50 }], ['chicken-crates', '닭 바구니 장', { corn: 55 }]] },
  { id: 'book', name: '책방 정원', emoji: '📚', level: 24, items: [['book-shelf', '책장 오두막', 1], ['reading-lantern', '책 읽는 등', 0.6], ['blanket-basket', '담요 바구니', 0.6]], special: [['rocking-chair', '흔들의자']], prem: [['globe-stand', '지구본', { blueberry: 50 }], ['typewriter-desk', '타자기 책상', { pineapple: 40 }], ['book-tower', '책 탑', { grape: 50 }], ['free-library', '나눔 책방', { corn: 60 }], ['book-cart', '책 손수레', { pumpkin: 55 }], ['postcard-spinner', '엽서 회전대', { strawberry: 55 }], ['owl-statue', '책 위 부엉이 석상', { grape: 50 }], ['cushion-bench', '쿠션 독서 벤치', { watermelon: 55 }]] },
  { id: 'night', name: '밤 정원', emoji: '🌙', level: 27, items: [['firefly-jars', '반딧불 병', 0.6], ['moon-lamp', '초승달 등', 1], ['star-pot', '별꽃 화분', 1]], special: [['star-daybed', '별보기 평상']], prem: [['glow-mushrooms', '빛나는 버섯', { blueberry: 60 }], ['moon-swing', '달 그네', { grape: 60 }], ['star-mobile', '별 모빌', { pineapple: 50 }], ['lantern-tree', '등불 나무', { watermelon: 70 }], ['small-telescope', '작은 망원경', { pineapple: 55 }], ['moonflower-bed', '달맞이꽃 화단', { blueberry: 65 }], ['star-chime', '별 풍경', { grape: 60 }], ['candle-steps', '촛불 계단', { watermelon: 65 }]] },
  { id: 'artisan', name: '정원 장인', emoji: '🏛️', level: 30, items: [['marble-urn', '대리석 화분', 1.5], ['gold-lamp', '금빛 가로등', 2]], special: [['topiary-rabbit', '동물 토피어리'], ['fountain-gazebo', '분수 정자', 2]], prem: [['sundial', '해시계', { pineapple: 80 }], ['bird-bath', '대리석 새 물그릇', { blueberry: 80 }], ['marble-bench', '대리석 벤치', { grape: 80 }], ['armillary', '혼천의', { pineapple: 60, grape: 60 }], ['column-ruin', '이끼 낀 기둥', { grape: 85 }], ['bronze-lion', '청동 사자상', { pineapple: 80 }], ['spiral-topiary', '나선 토피어리', { blueberry: 85 }], ['gilded-birdcage', '금빛 새장', { pineapple: 75 }]] },
];
const sig2 = (v) => { const e = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / e) * e; }; // 값은 앞 두 자리로
for (const st of THEME_SETS) {
  for (const [id, name, k, foot] of st.items) DECOR.push({ id, name, cat: 'sets', set: st.id, level: st.level, cost: sig2(levelNeed(st.level) * THEME_PRICE * k), ...(foot > 1 ? { foot } : {}) });
  // ✨ 특등급 작물로 사는 소품 (prem: 작물 → 개수, 창고의 특등급 작물로 냄)
  for (const [id, name, prem, foot] of st.prem || []) DECOR.push({ id, name, cat: 'sets', set: st.id, level: st.level, cost: null, prem, ...(foot > 1 ? { foot } : {}) });
  for (const [id, name, foot] of st.special) DECOR.push({ id, name, cat: 'sets', set: st.id, cost: null, merchant: true, noTrade: true, special: true, ...(foot > 1 ? { foot } : {}) });
}
// ✨ 특상품: 조건 없이 떠돌이 상인이 방문마다 SPECIAL_CHANCE 로 한 줄 더 가져옴 (늘 보이는 세 자리와 따로)
// · 무엇이 올지는 모두 같은 확률 (이미 받은 것도 · 여러 개 둘 수 있음) · 안 바꾸고 보내도 다음에 따로 챙겨 오지 않음.
// 값 = 특등급 작물만 (want: 특등급 작물 → 개수. masters: 명인 작물 중 그 수만큼 골라 각 개수)
export const SPECIAL_CHANCE = 0.35, SPECIAL_CREW = 3;
// 🦢 백조 보트 선착장: 네 옆 칸 중 하나가 물(물길·호수)이어야 놓임 — 화면(scene.canPlace)도 같은 규칙
export const PIER_NEEDS_WATER = '낚시터는 물길·호수와 맞닿은 땅에만 놓을 수 있어요';
// n×n 칸 장식의 네 변 가운데 물과 맞닿은 칸이 있나
export const pierWaterNear = (ground, i, j, n = 2) => { for (let k = 0; k < n; k++) for (const [a, c] of [[i - 1, j + k], [i + n, j + k], [i + k, j - 1], [i + k, j + n]]) if (isLake(a, c) || ground[`${a},${c}`] === 'water') return true; return false; };
export const DOCK_NEEDS_WATER = '백조 보트 선착장은 물길·호수와 맞닿은 땅에만 놓을 수 있어요';
export const dockWaterNear = (ground, i, j) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => isLake(i + a, j + c) || ground[`${i + a},${j + c}`] === 'water');
export const SPECIALS = {
  'coffee-cart': { want: { blueberry: 30, strawberry: 30 } },
  'camp-tent': { want: { corn: 40, pumpkin: 30 } },
  'flower-cart': { masters: [2, 30] },
  'cotton-candy-cart': { want: { strawberry: 40, grape: 30 } },
  'star-daybed': { want: { blueberry: 50, grape: 50 } },
  'rocking-chair': { want: { pumpkin: 40, carrot: 60 } },
  'swan-dock': { want: { watermelon: 40, corn: 40 } },
  'topiary-rabbit': { want: { carrot: 100, pumpkin: 50 } },
  'fountain-gazebo': { want: { pineapple: 60, watermelon: 60, grape: 60 } },
};
// 알아서 심기: 이 레벨부터 밭 칸마다 켤 수 있음 (우클릭 메뉴)
export const AUTO_PICK_LEVEL = 11;
// 떠돌이 상인: 농장 Lv.MERCHANT_LEVEL 부터 몇 시간마다 마차를 끌고 와서 MERCHANT_STAY_S 동안 머묾.
// 코인 대신 창고 작물을 받고 꾸미기·반려동물을 내줌. 상인만 파는 희귀품(DECOR 의 merchant: true)을 먼저 내놓음
export const MERCHANT_LEVEL = 12;
// 🌳 세계수 카드 뽑기: 세계수를 놓으면 TREE_CARD_GAP_S 마다 한 장. 효과 카드는 dur 분(없으면 BUFF_S) 동안 (같은 효과를 또 뽑으면 시간이 이어 붙음)
export const TREE_CARD_GAP_S = 3 * 3600;
export const BUFF_S = 30 * 60;
export const BUFF_FX = { gain: 0.3, order: 1, grow: 0.5, sell: 0.3 };
export const TREE_CARD_FERT = 100;
export const TREE_CARDS = [
  { id: 'bounty', emoji: '🌾', name: '풍요의 바람', desc: '1시간 동안 💧물·☀️햇빛·🧪비료 수집 +30%', rarity: 'common', w: 22, buff: 'gain', dur: 60 },
  { id: 'orders', emoji: '📜', name: '주문 대목', desc: '1시간 동안 주문 보상 2배', rarity: 'common', w: 22, buff: 'order', dur: 60 },
  { id: 'fertbag', emoji: '🧪', name: '비료 한 자루', desc: '🧪 비료 100개를 바로 받아요', rarity: 'common', w: 14 },
  { id: 'sprout', emoji: '🌿', name: '쑥쑥 자라라', desc: '30분 동안 작물이 1.5배 빨리 자라요', rarity: 'rare', w: 14, buff: 'grow' },
  { id: 'market', emoji: '💰', name: '장터 대목', desc: '30분 동안 작물 판매값 +30%', rarity: 'rare', w: 14, buff: 'sell' },
  { id: 'merchant', emoji: '🛒', name: '떠돌이 상인 소환', desc: '떠돌이 상인이 지금 바로 찾아와요', rarity: 'rare', w: 10 },
  // 🌠 별폭풍: 관측소·밤이 아니어도 5분 동안 STORM_EVERY_S 마다 유성이 하늘을 지나감 (화면이 띄움) — 잡으면 ✨ 별가루 (별 관측소 미리 맛보기)
  { id: 'starstorm', emoji: '🌠', name: '별폭풍', desc: '5분 동안 15초마다 하늘에 유성이 지나가요 — 눌러 잡으면 ✨ 별가루 조금(🪙·☀️)', rarity: 'rare', w: 10, buff: 'storm', dur: 5 },
  { id: 'treasure', emoji: '🗺️', name: '고대 보물지도', desc: '펫들과 원정을 떠날 지도 한 장', rarity: 'rare', w: 3 }, // 레벨 MAP_LV 부터 (또는 발굴지가 있으면)
  // 전설: 아직 안 모은 전설 4종(TREE_LEGENDS: 동물 둘은 세계수로 이사, 꾸미기 둘은 보관함으로) 중 하나, 다 모았으면 2시간 동안 효과 넷이 한꺼번에
  { id: 'blessing', emoji: '✨', name: '세계수의 축복', desc: '2시간 동안 수집·주문·성장·판매 효과가 한꺼번에 켜져요', rarity: 'legend', w: 4, all: true, dur: 120 },
  { id: 'stag', emoji: '🦌', name: '은빛 수사슴', desc: '은빛 수사슴이 세계수에 살러 왔어요', rarity: 'legend', w: 0, pet: 'stag' },
  { id: 'owl', emoji: '🦉', name: '세계수 부엉이', desc: '세계수 가지에 부엉이가 둥지를 틀었어요', rarity: 'legend', w: 0, pet: 'owl' },
  { id: 'spring', emoji: '💧', name: '이슬 샘', desc: '세계수 뿌리 곁에서 맑은 이슬 샘이 솟았어요', rarity: 'legend', w: 0, item: 'dew-spring' },
  { id: 'sapling', emoji: '🌱', name: '세계수 묘목', desc: '세계수가 작은 묘목 하나를 틔웠어요', rarity: 'legend', w: 0, item: 'world-sapling' },
];
// 세계수 카드로 모으는 전설 4종 (동물 둘 + 꾸미기 둘) — 다 모으면 업적 '세계수의 수호자'
export const TREE_LEGENDS = TREE_CARDS.filter((x) => x.pet || x.item);
// 세계수에 사는 전설 동물: 집 장식 대신 세계수가 집 (DECOR 의 tree-<동물>, 저장은 treeCard.pets). 세계수를 치우면 잠깐 안 보이고 다시 놓으면 돌아옴
export const TREE_PETS = ['stag', 'owl'];
export const STAG_CARD_GAP = 2 / 3;   // 은빛 수사슴(하트 5개): 세계수 카드가 3시간 → 2시간마다
export const OWL_NIGHT_GAIN = 0.2;    // 세계수 부엉이(하트 5개): 밤(19~6시) 수집 +20%
// 🏠 농가 증축: 농장 레벨이 되면 농가를 눌러 다음 단계로 (모습이 바뀜). unlocks: 그 단계에 열리는 추가 건물 id (꾸미기에서 짓기) — 그림이 오면 채움
export const HOUSE_TIERS = [
  // 값: 그 레벨에서 다음 레벨까지 모아야 하는 코인의 1/3쯤 (그 무렵 하루치 안팎 수입 — 모아서 이루는 목표)
  { tier: 2, level: 20, cost: 6_000_000, unlocks: ['goddess-statue', 'name-sign'] },
  { tier: 3, level: 25, cost: 60_000_000, unlocks: [], // unlocks 는 아래에서 Lv.HOUSE_LATE_LEVEL 부터의 건물로 채움 perk: '🛏️ 다락 손님방: 친해진 이웃이 가끔 묵으러 와요', // Lv.22 다음 요구치가 늘어난 만큼 (×1.45)
    // perks: 증축 창에 한 줄씩 자세히 (사기 전에 무엇이 생기는지 알게)
    perks: ['💰 작물을 팔면 코인을 15% 더 받아요 — 창고에서 팔 때 · 창고가 차서 바로 팔 때 · 떠돌이 상인에게 팔 때 (주문 보상·공방 물건은 그대로)', '🛏️ 하트 1개 이상인 단골이 6~12시간마다 묵으러 와 12시간 머물러요', '🎪 묵는 손님은 게시판에 손님 주문을 한 장 붙여요 — 특급 주문처럼 보상 2배, 주문 자리와 따로', '💕 묵는 동안 그 이웃에게 납품하면 하트가 두 배로 쌓여요'] },
];
export const MERCHANT_STAY_S = 40 * 60; // 농장 화면을 처음 본 뒤로 머무는 시간
export const MERCHANT_WAIT_S = 12 * 3600; // 아무도 안 보면 이만큼 기다리다 떠남 (방치형이라 볼 때까지 기다려 줌)
export const MERCHANT_GAP_S = [3 * 3600, 5 * 3600]; // 떠난 뒤 다음 방문까지 (사이 무작위)
export const GODDESS_MERCHANT_GAP = 0.7; // ⛲ 여신 조각상이 있으면 상인이 오는 간격 ×0.7
export const SIGN_TEXT_MAX = 40; // 🪧 이름팻말 글자 수
export const MERCHANT_FIRST_S = 60; // 처음 열렸을 땐 곧 찾아옴
export const MERCHANT_TRADES = 3;
export const DEMAND_GROW_MIN = 20; // 🛒📋 상인·주문 요구량 상한: 그 작물을 밭에 나눠 심어 이 분 동안 키우면 모이는 양 (상인이 머무는 40분 안에 넉넉히)
export const MERCHANT_RARES = 2; // 그중 희귀품 자리, 남은 자리는 상인 전용 반려동물
export const MERCHANT_BUY_MULT = 2.5; // 🧺 상인 물건을 다 모으면 빈자리 절반을 웃돈 매입으로: 지금 판매값의 이만큼 배
// 🎫 계절 티켓: 상인이 올 때 이 확률로 교환 자리 하나를 더 가져옴. 값은 밭 전체에서 SEASON_TICKET_GROW_MIN 분 동안 키울 수 있는 작물 (1~2가지)
export const MERCHANT_TICKET_CHANCE = 0.5, SEASON_TICKET_GROW_MIN = 60;
export const MERCHANT_OLD_PET = 0.2; // 반려동물 자리에 이미 데려온 적 있는 동물(한 마리 더)을 데려올 확률
// 레벨이 오를 때마다 선물: 그 레벨 문턱(1.5배 곡선 × rewardDecay)의 3% 코인 + 비료 (방치해도 레벨업이 반가운 일이 되게)
export const levelGift = (n) => ({ coins: Math.max(50, Math.round(levelNeedBase(n) * 0.03 * rewardDecay(n))), fert: 5 * n });
// n 레벨에 열리는 것 (기록·다음 레벨 미리보기에 씀)
export function levelUnlocks(n) {
  const out = [];
  for (const c of CROPS) if (c.level === n) out.push(msg('{emoji} 새 작물: {name}', { emoji: c.emoji, name: c.name }));
  if (FIELD_UNLOCK.includes(n)) out.push(msg('🌾 밭 구획 +1'));
  const ds = DECOR.filter((d) => d.level === n);
  if (ds.length) out.push(msg('🔨 새 꾸미기: {names}', { names: ds.map((d) => d.name).join(', ') }));
  if (n === AUTO_PICK_LEVEL) out.push(msg('🤖 알아서 심기 (밭 칸마다)'));
  if (n === MERCHANT_LEVEL) out.push(msg('🛒 떠돌이 상인 (가끔 찾아와요)'));
  if (n === MONORAIL.level) out.push(msg('🚝 모노레일 (꾸미기에서 선로를 깔아요)'));
  for (const m of GREENHOUSE.more) if (n === m.level) out.push(msg('🏡 사계절 온실텃밭 +{n}채', { n: m.n }));
  for (const h of HOUSE_TIERS) if (h.level === n) out.push(msg('🏠 농가 증축 {t}단계', { t: h.tier }));
  for (const z of FRONTIER) if (z.level === n) out.push(msg('🗺️ 개척지: {emoji} {name}', { emoji: z.emoji, name: z.name }));
  if (n > 1) { const g = levelGift(n); out.push(msg('🎁 선물 {c}🪙 · 🧪{f}', { c: g.coins.toLocaleString('en-US'), f: g.fert })); }
  return out;
}
// n 레벨에 열리는 것 — 화면 🎁 다음 레벨 창의 그림·설명 카드용 (글은 화면이 state 의 작물·꾸미기 목록으로 씀)
export function levelPreview(n) {
  const out = [];
  for (const c of CROPS) if (c.level === n) out.push({ kind: 'crop', id: c.id });
  for (const d of DECOR) if (d.level === n) out.push({ kind: 'decor', id: d.id });
  if (FIELD_UNLOCK.includes(n)) out.push({ kind: 'field' });
  if (n === AUTO_PICK_LEVEL) out.push({ kind: 'auto' });
  if (n === MERCHANT_LEVEL) out.push({ kind: 'merchant' });
  if (n === MONORAIL.level) out.push({ kind: 'monorail' });
  for (const m of GREENHOUSE.more) if (n === m.level) out.push({ kind: 'ghMore', n: m.n, cost: GREENHOUSE.cost });
  for (const h of HOUSE_TIERS) if (h.level === n) out.push({ kind: 'house', tier: h.tier, cost: h.cost, unlocks: h.unlocks, perk: h.perk });
  for (const z of FRONTIER) if (z.level === n) out.push({ kind: 'frontier', id: z.id, emoji: z.emoji, name: z.name, cost: z.cost, hours: z.hours });
  if (n > 1) out.push({ kind: 'gift', ...levelGift(n) });
  return out;
}
// 🏠 Lv.HOUSE_LATE_LEVEL 부터 여는 건물(별 관측소·발굴지·온실·물레방아…)은 농가 HOUSE_LATE_TIER 단계 증축이 돼야 지음 (증축 전엔 상점에 안 보임)
export const HOUSE_LATE_LEVEL = 26, HOUSE_LATE_TIER = 3;
for (const d of DECOR) if ((d.level || 0) >= HOUSE_LATE_LEVEL && !d.merchant && d.cat !== 'sets') d.house = Math.max(d.house || 0, HOUSE_LATE_TIER);
for (const h of HOUSE_TIERS) h.unlocks = [...new Set([...h.unlocks, ...DECOR.filter((d) => d.house === h.tier).map((d) => d.id)])];
// 🎁 이웃 꾸러미: 코인·상인으로는 못 얻고 특등급 주문을 납품할 때만. 주문을 낸 사람의 꾸러미가 GOURMET_GIFT 확률로 붙고,
// 납품하면 꾸러미 안 넷 중 하나 (모두 같은 확률 · 겹쳐도 또 나옴). 루이 말고는 하트 BOX_HEARTS 개(💛) 단골이 되어야 특등급 주문을 냄
export const BOX_HEARTS = 11;
export const KITCHEN_BOXES = [
  { id: 'louis', emoji: '🍽️', from: '미식가 루이', name: '미식가의 식탁', likes: 'strawberry', items: [['gourmet-table', '미식가의 야외 식탁'], ['tasting-cart', '시식 마차'], ['dessert-stand', '3단 디저트 탁자'], ['barrel-table', '오크통 시음대']] },
  { id: 'fire', emoji: '🔥', from: '식당 주인', name: '불 맛', likes: 'tomato', items: [['stone-oven', '돌 화덕'], ['bbq-grill', '바비큐 그릴'], ['spit-roast', '통구이 화로'], ['smokehouse', '훈연 상자']] },
  { id: 'yard', emoji: '🌾', from: '이웃 농부', name: '시골 마당', likes: 'corn', items: [['chopping-stump', '장작 패는 그루터기'], ['chili-mat', '고추 말리는 멍석'], ['gotgam-rack', '곶감 걸이'], ['kimchi-tub', '김장 대야']] },
  { id: 'dough', emoji: '🥖', from: '빵집 할머니', name: '반죽 살림', likes: 'pumpkin', items: [['bread-table', '빵 바구니 탁자'], ['tea-table', '찻잔 티테이블'], ['tteok-mortar', '떡메와 절구'], ['noodle-rack', '국수 건조대']] },
  { id: 'sweet', emoji: '🫙', from: '잼 가게', name: '달콤한 저장고', likes: 'blueberry', items: [['preserves-shelf', '병조림 선반'], ['herb-ladder', '허브 사다리 화단'], ['ice-cream-churn', '아이스크림 통'], ['gamasot', '가마솥 아궁이']] },
  { id: 'lunch', emoji: '🍱', from: '학교 급식실', name: '급식 시간', likes: 'carrot', items: [['serving-counter', '급식 배식대'], ['stock-pot', '대형 국솥'], ['tray-rack', '식판 선반'], ['milk-crate', '우유 상자']] },
  { id: 'inn', emoji: '🍲', from: '여관 주인', name: '여관 부엌', likes: 'grape', items: [['iron-stove', '무쇠 장작 스토브'], ['cider-barrels', '사과주스 통 거치대'], ['lunch-bench', '여행자 도시락 벤치'], ['soup-sign', '수프 그릇 간판']] },
  { id: 'market', emoji: '🐟', from: '시장 상인', name: '새벽 장터', likes: 'watermelon', items: [['fish-ice-stall', '생선 얼음 좌판'], ['dried-fish-rack', '건어물 걸이'], ['grain-stall', '잡곡 됫박 좌판'], ['egg-crates', '달걀 궤짝 더미']] },
  { id: 'feast', emoji: '🏮', from: '축제 준비위원회', name: '잔치 음식', likes: 'strawberry', items: [['skewer-cart', '꼬치구이 수레'], ['hwachae-table', '수박 화채 탁자'], ['festival-cake-cart', '축제 케이크 수레'], ['candy-jars', '사탕 단지 진열대']] },
  { id: 'brew', emoji: '☕', from: '카페 주인', name: '카페 주방', likes: 'blueberry', items: [['bean-roaster', '원두 로스터'], ['pour-over-cart', '핸드드립 수레'], ['waffle-table', '와플 탁자'], ['iced-drink-table', '아이스 음료 탁자']] },
  { id: 'elder', emoji: '🍵', from: '촌장 할아버지', name: '촌장댁 곳간', likes: 'pumpkin', items: [['sikhye-crock', '식혜 항아리'], ['snack-soban', '다과 소반'], ['rice-sacks', '쌀가마니 더미'], ['meju-rack', '메주 걸이']] },
];
export const BOX_BY_ID = Object.fromEntries(KITCHEN_BOXES.map((b) => [b.id, b]));
for (const r of Object.values(RELIC)) DECOR.push({ id: relicStandId(r.id), name: r.name, cat: 'village', cost: null, merchant: true, noTrade: true, look: true, relic: r.id }); // 🏺 복원한 유물을 받침대에 올린 소품 (발굴지에서만)
for (const r of Object.values(RELIC)) DECOR.push({ id: relicGiltId(r.id), name: `금빛 ${r.name}`, cat: 'village', cost: null, merchant: true, noTrade: true, look: true, relic: r.id, gilt: true }); // ✨ 금빛 복원한 유물
for (const x of TROPHIES) DECOR.push({ id: x.id, name: x.name, cat: 'village', cost: null, merchant: true, noTrade: true, look: true, trophy: x.star, ...(x.floor && { floor: x.floor }) }); // 🗿 보스 전리품 (보스 상자에서만)
for (const k of [...Object.values(HAND_FISH), ...Object.values(LORDS)]) DECOR.push({ id: printId(k.id), name: `${k.name} 어탁`, cat: 'village', cost: null, merchant: true, noTrade: true, look: true, max: 1, print: k.id }); // 🖌️ 어탁 (직접 낚은 물고기로만)
for (const k of Object.values(LORDS)) DECOR.push({ id: woodFishId(k.season), name: `${k.name} 목어`, cat: 'village', cost: null, merchant: true, noTrade: true, look: true, max: 1, lord: k.id }); // 🐟 물의 주인이 두고 간 목어
for (const b of KITCHEN_BOXES) for (const [id, name] of b.items) DECOR.push({ id, name, cat: 'gourmet', cost: null, merchant: true, noTrade: true, box: b.id, boxFrom: b.from });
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
// 하트 n개가 되는 누적 애정 — 뒤 하트일수록 더 필요 (하트 5개 = 150). 애정은 펫마다 하루에 PET_LOVE_PER_DAY 까지만 오름
// (몰아서 누르면 몇 분 만에 하트 5개 능력이 열렸음 → 매일 한도까지 돌보면 4일, 하루 몇 번만 쓰다듬으면 더 천천히)
export const PET_HEART_LOVE = [0, 20, 45, 75, 110, 150];
export const PET_LOVE_MAX = PET_HEART_LOVE[5];
export const PET_LOVE_PER_DAY = 40;
export const petHearts = (love) => { let h = 0; while (h < 5 && (love || 0) >= PET_HEART_LOVE[h + 1]) h++; return h; };
// 하트 단계마다 열리는 것: 2 기쁨 동작, 3 쉬는 일꾼 옆에 와서 앉기·낮잠, 4 이름 짓기, 5 종마다 다른 능력
export const PET_JOY_HEARTS = 2, PET_BUDDY_HEARTS = 3, PET_NAME_HEARTS = 4, PET_SKILL_HEARTS = 5;
export const PET_NAME_MAX = 10;
export const petSpecies = (pet) => pet.split('-')[0]; // dog-corgi → dog
const skillKey = (pet) => (pet === ENVOY ? pet : petSpecies(pet)); // 🎩 별주부는 거북이(햇빛 수집)와 특기가 아주 다름
// 하트 5개 능력
export const HAMSTER_SEED_SAVE = 0.2;    // 햄스터(하트 5개): 집 둘레 밭에 심을 때 ☀️·💧 20% 덜 듦
export const DOG_FETCH_S = 10 * 60;      // 강아지: 10분마다 밭에서 작물 하나를 더 물어 옴
export const CAT_NIGHT_MULT = 2;         // 고양이: 밤(19시~6시)에 창고를 지켜 그때 생긴 선물이 2배
export const RABBIT_GROW = 0.15, PET_SKILL_RANGE = 2.5; // 토끼: 집 둘레 밭 성장 +15% / 고슴도치: 둘레 밭 비료 +10%
export const HEDGEHOG_FERT = 0.1;
export const FOX_MERCHANT_GAP = 0.8;     // 여우: 떠돌이 상인이 다시 오기까지 시간 ×0.8
export const RACCOON_COIN_MULT = 3, RACCOON_RARE_CHANCE = 0.05; // 너구리: 선물이 3배, 가끔 상인 전용 희귀품
// 아기 북극곰(하트 5개): 겨울에 BEAR_SNOWMAN_S 마다 눈굴 둘레에 눈사람을 하나 (북극곰이 만든 것은 BEAR_SNOWMAN_MAX 개까지),
// 그 눈사람 둘레 PET_SKILL_RANGE 칸 안의 밭은 겨울 동안 BEAR_GROW 빨리 자람
export const BEAR_SNOWMAN_S = 20 * 60, BEAR_SNOWMAN_MAX = 2, BEAR_GROW = 0.15;
// 흰머리오목눈이(하트 5개): 겨울 아침 TIT_HOURS 시 동안 ☀️ 햇빛 수집 +TIT_SUN
export const TIT_SUN = 0.2, TIT_HOURS = [6, 10];
// 🐢 거북이(하트 5개): 느긋하게 일광욕 — ☀️ 햇빛 수집 +TURTLE_SUN
export const TURTLE_SUN = 0.1;
// 아기 수달(하트 5개): 여름엔 💧 물 수집 +OTTER_WATER, 선물은 반짝이는 조개로 OTTER_SHELL_MULT 배
export const OTTER_WATER = 0.15, OTTER_SHELL_MULT = 1.5;
// 아기 카피바라(하트 5개): 온천 둘레 PET_SKILL_RANGE 칸 안의 다른 반려동물이 선물을 CAPY_GIFT_RATE 배 자주
export const CAPY_GIFT_RATE = 1.3;
// 그렇게 사귄 친구(둘레의 다른 반려동물)는 하트 5개 능력이 CAPY_BOOST 배 — 덤으로 얹히는 몫에 곱함 (+10% → +13% · 2배 → 2.3배)
export const CAPY_BOOST = 1.3;
const NO_BOOST = ['capybara', 'deer']; // 온기를 주는 쪽 · 숫자가 없는 능력(들꽃)
const boosted = (mult, b) => 1 + (mult - 1) * b;
export const BEAR_BERRY_MULT = 2; // 아기 곰(하트 5개): 산딸기를 따 와 선물 코인 2배
export const PENGUIN_WINTER_MULT = 2; // 아기 펭귄(하트 5개): 겨울엔 선물 코인 2배
export const ALPACA_WATER = 1; // 알파카(하트 5개): 선물 코인만큼 💧 진짜이슬(물)도 함께 (물 1개 = 2코인 값이라 선물 값 3배 — 너구리와 같음)
export const REDPANDA_ORDER = 0.1;       // 레서판다: 손님을 두 팔 번쩍 반겨 주문 보상 코인 +10%
export const PARROT_ORDER = 0.1;         // 앵무새: 주문을 따라 외워 주문 보상 +10% (레서판다와 더해짐)
export const PONY_ORDER = 2;              // 조랑말: 하루 첫 주문을 말로 배달해 보상 2배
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
  parrot: '🦜 손님 주문을 따라 외워요 — 주문 보상 +10%',
  panda: '🐼 데굴데굴 재롱 구경에 손님이 몰려요 — 새 주문이 더 빨리 와요',
  alpaca: '🦙 복슬복슬 털에 아침 이슬을 모아 와요 — 선물에 💧 진짜이슬도 함께',
  penguin: '🐧 눈만 오면 신이 나요 — 겨울엔 선물 2배',
  hamster: '🐹 볼 가득 모은 씨앗을 나눠 줘요 — 집 둘레 밭은 심을 때 ☀️·💧 20% 덜 들어요',
  polarbear: '🐻‍❄️ 눈을 굴려 눈사람을 만들어요 — 겨울엔 그 눈사람 둘레 밭이 15% 빨리 자라요',
  tit: '🐦 겨울 아침(6~10시)엔 다 같이 노래해요 — ☀️ 햇빛 수집 +20%',
  bear: '🐻 숲에서 산딸기를 따 와요 — 선물 코인 2배',
  otter: '🦦 여름엔 물놀이에 신이 나요 — 💧 물 수집 +15%, 선물은 반짝이는 조개로 1.5배',
  turtle: '🐢 느긋하게 일광욕을 즐겨요 — ☀️ 햇빛 수집 +10%',
  'turtle-byeol': '🎩 물에 빠뜨린 미끼를 건져 와요 — 직접 낚을 때 미끼 다섯 개에 하나는 돌아와요',
  capybara: '♨️ 누구와도 금세 친구가 돼요 — 온천 둘레 펫들의 하트 5개 능력이 1.3배, 선물도 30% 더 자주 와요',
  stag: '🦌 세계수의 기운을 모아 줘요 — 세계수 카드가 3시간 → 2시간마다',
  owl: '🦉 밤새 농장을 지켜봐요 — 밤(19~6시)엔 수집 +20%',
  pony: '🐴 하루 첫 주문을 말로 배달해요 — 보상 2배, 원정 갈 땐 농부를 태워 줘요',
  'pony-unicorn': '🦄 하루 첫 주문을 말로 배달해요 — 보상 2배, 원정 갈 땐 농부를 태우고 싸움에서 이길 때마다 펫들을 치료해 줘요', // 조랑말 특기 + 치유 (종류 이름이 먼저, 없으면 종 이름)
  gumiho: '🌙 흙 속의 반짝임을 알아봐요 — 발굴지에서 흙을 팔 때 15% 로 강화 원석 하나',
};
export { GUMIHO_STONE_P } from '../public/expedition.js';
const nightHour = (now) => { const h = new Date(now).getHours(); return h >= 19 || h < 6; };
const isCat = (pet) => pet.startsWith('cat-');
// 주문하는 마을 사람들
// 주문하는 마을 사람 (납품하면 화면 가운데에 초상화와 한마디: app.js 의 VILLAGERS 와 이름을 맞출 것)
const ORDER_FROM = ['빵집 할머니', '식당 주인', '잼 가게', '학교 급식실', '이웃 농부', '여관 주인', '시장 상인', '축제 준비위원회', '카페 주인', '촌장 할아버지'];
export const ORDER_PEOPLE = ORDER_FROM;
// 🤝 하트가 오를 때 그 이웃이 주는 선물 (아침햇볕 ☀️ · 진짜이슬 💧 · 비타600 🧪)
export const REGULAR_GIFT = { '빵집 할머니': 'fert', '식당 주인': 'sun', '잼 가게': 'water', '학교 급식실': 'sun', '이웃 농부': 'fert', '여관 주인': 'water', '시장 상인': 'sun', '축제 준비위원회': 'water', '카페 주인': 'sun', '촌장 할아버지': 'fert' };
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
// 길·광장: "i,j" → 'path'(흙길) | 'stone'(돌바닥) | 'leaves'(낙엽) | 'pebbles'(징검돌 길). 예전에 코드로 그리던 길을 그대로 옮김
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
const MAP_MIN = -112, MAP_MAX = 124; // 월드 범위 (scene.js WORLD 보다 넉넉히 · 🗺️ 개척지와 🍄 이끼 숲으로 넓어진 곳까지)
const inMap = (n) => typeof n === 'number' && Number.isFinite(n) && n >= MAP_MIN && n <= MAP_MAX;

const BASE_PLOTS = 4;
const FIELD_PLOTS = 16; // 구획 하나 = 4×4
export const SPRINKLER_GROW = 0.15; // 스프링클러 레벨마다 그 밭 구획 성장 +15%
// 🚿🧺 비료 효율이 100%(fertPower = FERT_MAX)가 되면 스프링클러 레벨마다 그 구획 수확 덤 +2%도 (성장 보너스는 그대로)
// (구획마다 쌓다가 1이 넘으면 한 개 더 · 덤은 창고·코인·농장 레벨(거둔 값)에 모두 셈)
export const SPRINKLER_YIELD = 0.02;
// ✨ 특등급 재배: 밭 구획마다 켬 (fields[k].premium). 켠 구획에 심을 때 햇빛·물 중 더 많이 쌓인 쪽이 PREMIUM_MIN 을 넘으면
// 그 자원을 씨앗 값의 PREMIUM_COST 배 더 써서 특등급(p.premium)으로 키움 → 거둘 때 판매 코인의 (PREMIUM_MULT - 1) 배를 덤으로 (농장 레벨 값은 그대로).
// 넘치는 자원을 쓰는 곳 — PREMIUM_MIN 아래로는 안 씀 (넘친 몫만 녹임)
// (PREMIUM_MIN·COST·MULT 는 위 PREMIUM_PREFIX 옆에 — 꾸미기 설명(DECOR)에서도 씀)
// 🍽️ 미식가: 특등급만 찾는 이웃. 특등급 밭을 켰거나 창고에 특등급이 있으면 GOURMET_GAP_H 마다 게시판에 한 장 (주문 자리와 따로).
// 보상 = 특등급 판매 코인 × GOURMET_PAY · GOURMET_TICKET 확률로 🎫 계절 티켓 한 장 덤 · GOURMET_GIFT 확률로 낸 사람의 🎁 꾸러미 (KITCHEN_BOXES)
// 루이 혼자가 아니라 하트 BOX_HEARTS 개 단골(꾸러미가 있는 이웃)도 이 자리에서 돌아가며 냄
// 요구 개수: 예전 개수(한 종류 8~16) × GOURMET_QTY × √(GOURMET_REF_GROW / 그 작물 성장) — 파인애플 평균 100개, 짧게 자라는 작물일수록 더 많이 (당근 약 1,200)
// 창고 한도의 GOURMET_CAP_SHARE 를 넘게는 안 요구함 (창고가 작을 때 못 채우는 주문 방지 · 그래도 예전 개수보다 적게는 안 함)
export const GOURMET_QTY = 100 / 12, GOURMET_REF_GROW = 9000, GOURMET_CAP_SHARE = 0.5;
export const GOURMET_NAME = '미식가 루이', GOURMET_GAP_H = [3, 5], GOURMET_FIRST_H = [0.2, 0.5], GOURMET_LIFE_H = 10, GOURMET_PAY = 1.5, GOURMET_TICKET = 0.3, GOURMET_GIFT = 0.5;
// 📮 심부름센터: 코인을 내면 특등급 주문을 바로 한 장. 값 = 지금 레벨(ERRAND_LV 아래면 ERRAND_LV) 요구치 × ERRAND_PRICE · 그날 부른 횟수만큼 × ERRAND_DAY 거듭 · 사람을 골라 부르면 코인에 더해 그 이웃이 좋아하는 특등급 작물(likes) ERRAND_GIFT 개를 들려 보냄
export const ERRAND = 'errand-center', ERRAND_LV = 18, ERRAND_PRICE = 0.01, ERRAND_DAY = 2, ERRAND_GIFT = 5;
// 🍖 동물 돌봄 심부름: 손님 부르기 기본값의 PET_ERRAND_SHARE (그날 맡길수록 ERRAND_DAY 배 · 오늘 애정이 더 오를 동물이 없으면 못 맡김). 오늘 애정이 더 오를 수 있는 동물마다 간식 하나(애정 PET_TREAT_LOVE) · 모두 돌본 것으로 침(애정이 줄지 않게)
export const PET_ERRAND_SHARE = 0.2;
// 🗺️ 보물지도 소문: 하루 한 번, RUMOR_S 뒤에 지도 한 장(별·스테이지는 무작위)을 꼭 가져옴 — 발굴이 안 터진 날에도 원정 한 번은 떠나게. 소문만 내 두고 돌아오므로 그동안 다른 심부름은 그대로 맡김
export const MAP_LV = 24; // 세계수가 열리는 레벨 — 발굴지(28)를 짓기 전부터 지도를 모아 둘 수 있게 (소문 의뢰는 발굴지를 지은 뒤에)
export const RUMOR_PRICE = 0.02, RUMOR_S = 5 * 3600;
// 🥚 황금알 줍기 심부름: 미리 내는 보수 없이, 돌아올 때 나와 있는 알을 모두 찾아서 몇 개를 심부름꾼이 챙기고(어느 알인지는 무작위) 나머지를 까서 받음. 황금 닭장이 있을 때만 보임
//   챙기는 수 = 알의 EGG_ERRAND_CUT, 그날 맡길 때마다 EGG_ERRAND_UP 씩 더 (EGG_ERRAND_MAX 까지) — 10개면 3·4·5·6·7개. 적어도 하나는 남기고, 하나뿐이면 안 가져감 (맡겨서 손해 보지 않게). 맡길 때 나와 있던 수로 정하고 그대로 지킴 — 그사이 나온 알은 모두 보스 몫
// 🏠 나루네 살림 (이스터에그 — 화면·기록·소식 어디에도 수치나 조건을 적지 않음): 심부름값을 '그 레벨의 손님 부르기 첫 값 = 1' 로 셈해 몰래 쌓고 (state.naru.n), NARU_HOME 을 넘을 때마다 심부름센터가 한 단계씩 좋아짐.
// 하루 네다섯 번이면 2단계 일주일 · 3단계 한 달 · 4단계 석 달쯤. 한 번에 NARU_PAY_MAX 까지만 쳐서 하루에 몰아 맡겨도 껑충 뛰지 않음. NARU_ART = 그림이 있는 단계 수
export const NARU_HOME = [30, 140, 420], NARU_ART = 3, NARU_PAY_MAX = 2, NARU_EGG = 0.5, NARU_EGG_MAX = 1;
export const EGG_ERRAND_CUT = 0.3, EGG_ERRAND_UP = 0.1, EGG_ERRAND_MAX = 0.7;
export const eggTake = (n, nth) => (n < 2 ? 0 : Math.max(1, Math.min(n - 1, Math.round(n * Math.min(EGG_ERRAND_MAX, EGG_ERRAND_CUT + EGG_ERRAND_UP * (nth - 1))))));
export const ERRAND_TRIP_S = { guest: 60, pet: 120, eggs: 60 }; // 🏃 맡긴 뒤 다녀오는 시간
// 🚿🧪 물비료: 스프링클러 FEED_SPR_LV 부터 그 밭 구획에 켤 수 있음. 켠 밭에 새로 심은 씨앗마다 한 번 비료를 줌 (손으로 줄 때와 같은 세기).
// 비료가 feedKeep(남겨 둘 수, 메뉴에서 바꿈) 아래로 내려가게 되면 주지 않음
export const FEED_SPR_LV = 10, FEED_KEEP = 100, FEED_KEEP_MAX = 1_000_000;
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
    water: (u.cacheRead / 4000 + u.input / 200 + u.toolUses * 0.5) * (1 + (bonus.water || 0)),
    fert: u.cacheWrite / 8000,
  };
}

function freshState() {
  return {
    version: SAVE_VERSION,
    startedAt: Date.now(), // 🏡 농장 연 날
    coins: 0,
    res: { sun: 30, water: 20, fert: 2 },
    mastery: {},
    lifetime: { coins: 0, harvests: 0, messages: 0, tokens: 0, sun: 0, water: 0, fert: 0, commits: 0, pushes: 0, testsPassed: 0, testsFailed: 0, browserChecks: 0, codexMessages: 0, codexTokens: 0, orders: 0, pats: 0, workSec: 0, nightSec: 0, maxCrew: 0 },
    today: null, // 그림일기: { day, start(아침 누적), projects, crops, ach, first, last } — 처음 tick 때 채움
    days: [], // 지난 날 일기 (최근 30일)
    achievements: {}, // 업적 id → 해금 시각
    achRewards: {}, // 아직 안 받은 업적 보상: 업적 id → 값 (코인 기준). 보상 고르기 창에서 아침햇볕·진짜이슬·비타600·코인 중 골라 받음
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
    plots: Array.from({ length: BASE_PLOTS }, () => emptyPlot()),
    lastTick: Date.now(),
    lastActivity: 0,
    log: [],
    decor: START_DECOR.map((d, n) => ({ ...d, uid: n + 1, flip: false })),
    nextUid: START_DECOR.length + 1,
    inventory: {},
    storedLv: {}, // 보관함의 증축 건물 레벨 (종류 → 레벨 목록)
    storedPets: {}, // 🐾 보관함에 넣은 동물 집에 살던 동물 기록 (집 종류 → [기록…]) — 다시 놓으면 하트·이름이 그대로 돌아옴
    buildings: structuredClone(START_BUILDINGS),
    fields: structuredClone(START_FIELDS),
    ground: { ...startGround(), ...Object.fromEntries(START_WATER.map((k) => [k, 'water'])) }, // 🌊 처음 물 (예전 저수지 자리)
    waterFree: 0,    // 🌊 무료로 칠할 물길 칸 (지운 물길을 돌려받은 것)
    waterPending: 0, // 예전 저수지에서 바뀐, 화면이 아직 깔지 않은 물길 칸 (깔기 전에도 보너스)
    groundVer: 1,
    groundUnder: {}, // 🛤️ 바닥 위에 깐 길 칸 → 밑 바닥
    fences: {}, // 🪵 꾸미기 울타리 "i,j,L|R" → 종류 (문은 '-gate')
    bridges: {}, // 🌉 다리 "i,j" → "종류:축"
    rails: {}, // 🚝 모노레일 고가 선로 "i,j" → 1
    train: false, // 🚝 열차를 들였나
    railTheme: 'spring', // 🚝 쓰는 계절 테마 ('auto' = 농장 계절 따라)
    railThemes: [], // 🚝 가진 계절 테마
    goldenEggs: {}, // 🥚 황금 닭장 uid → { acc, egg, at: 숨긴 자리 {di, dj} }
    dig: freshDig(), // ⛏️ 발굴지 { acc: 다음 조각까지 일한 초, shards: 나와 있는 조각 [{id}], got: 유물 id → 맞춘 조각 수, antique: 골동품으로 판 조각 수 }
    stars: freshStars(), // 🔭 별똥별 { acc·need: 다음 별까지 밤 초, fallen: 바닥에 떨어진 별 [{id, di, dj}], got: 별자리 id → 켠 별 수(찾으면 다 켜짐), dust: 별가루가 된 별 수, caught: 잡은 지나가는 별 수, sky: 지금 찾는 하늘(star-sky.js), skies: 기다리는 별지도, solved: 찾은 횟수, hint: 길잡이별 }
    houseTier: 1, // 🏠 농가 증축 단계
    cleared: {}, // 벤 숲 칸 "i,j" → 1
    layoutVer: 2,
    pets: {}, // 반려동물 집 uid → { love, careAt, patAt, treatAt, giftAcc, gift }
    stock: {}, // 창고 재고: 작물 id → 개수
    orders: [], // 주문 게시판: { id, items: { 작물: 개수 }, coins, fert, expires, kind, amount } — kind 가 coins 가 아니면 코인·비료 대신 그 자원 amount 개
    orderAcc: 1, // 다음 주문까지 (1 이 되면 붙음)
    nextOrder: 1,
    regulars: {}, // 🤝 단골 손님: 이웃 이름 → 납품한 횟수 (특급은 REGULAR_SPECIAL_COUNT 번)
    nextGourmetAt: null, // 🍽️ 다음 미식가 주문이 붙는 시각 (특등급을 키우기 시작하면 정함)
    nextSpecialAt: null, // 🎪 다음 특급 주문이 붙는 시각 (하트 SPECIAL_HEARTS 개 단골이 생기면 정함)
    guest: null, nextGuestAt: null, // 🛏️ 다락 손님방에 묵는 단골 { name, until } · 다음 손님이 오는 시각
    treeCard: { next: 0, draws: 0 }, // 🌳 세계수 카드: next(다시 뽑을 수 있는 시각) · draws(뽑은 횟수)
    feedKeep: FEED_KEEP, // 🚿🧪 물비료로 쓰지 않고 남겨 둘 비료 수
    fieldSign: FIELD_SIGN_DEFAULT, // 🪧 구획 팻말 자리
    frontier: {}, // 🗺️ 개척지 구역 id → { start, done, open }
    village: { guests: 0, visited: {} }, // 🏘️ 방명록 글을 받은 수 · 구경 간 이웃 농장
    buffs: {}, // 카드가 건 효과: { gain|seed|grow|sell: 끝나는 시각(ms) }
    special: { got: {} }, // ✨ 특상품: 받은 것 { id: 시각 }
    crewDays: { n: 0, last: null }, // 🍭 일꾼 SPECIAL_CREW 명 넘게 함께 일한 날 수 · 마지막으로 센 날
    iceTreat: { next: 0, until: 0 }, // 🍧 빙수 한턱: 다시 낼 수 있는 때 · 효과가 끝나는 때 (ms)
    merchant: null, // 떠돌이 상인: { id, arrived, seen(처음 본 시각, 못 봤으면 null), until, trades: [{ k, item, want: { 작물: 개수 }, done }] } · 웃돈 매입은 item 대신 buy: true, coins (want 를 주면 coins)
    nextMerchantAt: 0, // 다음 방문 시각 (0: 아직 안 정함 → 열리면 곧 옴)
    wish: null, // 소원 우물: { weather: 'rain'|'clear', until: 끝나는 시각, next: 다시 빌 수 있는 시각 }
    seasonWish: null, // 소원 우물로 정한 계절: { season, until } (끝나면 날짜대로)
    seasonTickets: 0, // 🎫 계절 티켓 (떠돌이 상인과 교환) — 한 장에 SEASON_WISH_MS 동안 고른 계절
    lateNight: { night: '', sec: 0 }, // 밤샘: 그날 밤(nightOf) 일한 초
    paused: {}, // 멈춘 공방 (공방 id → true): 재료를 쓰지 않아 창고에 쌓임 · '공방 id:재료 id' 는 그 재료만 아껴 둠 · 🔆☁️ 'sun-prism'·'cloud-machine' 이면 그 종류 장치가 모두 자동으로 바꾸지 않음
    snowmenSeen: {}, // 눈사람 도감: { 종류 id: 처음 만든 시각 }
    fishSeen: {}, // 🐟 물고기 도감: { 종류 id: 처음 낚은 시각 }
    fishCount: {}, // 종류 id → 낚은 마리 수
    fishBig: {}, // 손으로 낚은 것 가운데 가장 큰 길이: { 종류 id: cm }
    fishDay: {}, // 그 길이를 낚은 때: { 종류 id: 시각 }
    prints: {}, // 🖌️ 뜬 어탁: { 종류 id: { cm, at 낚은 때 } } (꾸미기 fish-print-<종류> 는 종류마다 하나)
    lord: null, // 👑 물의 주인: { n 마지막으로 만난 뒤 직접 낚은 수, got: { 종류 id: 잡은 횟수 }, met: { 종류 id: 본 적 있음 } }
    fishing: null, // 🎣 낚시터: { bait 미끼, acc 다음 미끼까지 일한 초, got 지금까지 받은 미끼 } (낚시터를 처음 놓을 때 생김)
    unicorn: null, // 🦄 네 계절 별자리를 다 찾으면 떠오르는 별들과 유니콘 (unicorn.js · 한 번뿐)
    petsSeen: {}, // 펫 도감: { 동물 시트 이름: { at: 처음 데려온 시각, hearts: 가장 많이 모은 하트 } } — 집을 치워도 남음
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
// 🐄🐔 일꾼이 목장·닭장 돌보기: 밭일이 없거나 TEND_GAP_MS 마다 가장 오래 안 돌본 곳에 가서 여물·모이를 줌 →
// 그 건물은 TEND_MIN 분 동안 생산 ×TEND_BOOST (메모리에만 — 다시 켜면 사라짐)
export const TEND_BOOST = 1.2, TEND_MIN = 10, TEND_GAP_MS = 120_000;
// 돌보기는 밭보다 멀리 있는 일이 많아 걸어갈 시간을 넉넉히 (5초면 큰 농장에선 가는 도중에 다음 일로 바뀌어 도착하는 모습·하트가 안 보였음)
export const TEND_WALK_MS = 18_000;
// 🤖 일꾼이 나와 있어도 자동 수확기·파종기는 쉬지 않고 거듦: 아무 일꾼도 맡지 않은 채 이만큼 기다린 칸은 기계가 바로
// (일꾼은 한 칸에 5초씩 걸어가서 1분에 몇 칸밖에 못 해, 성장이 빠른 큰 농장에선 익은 밭이 쌓이기만 했음)
export const MACHINE_HELP_MS = 30_000;
// 🍙 새참: 일하는 일꾼은 SNACK_EVERY 마다 SNACK_MS 동안 밭일을 쉬고 앉아서 쉼 (일꾼마다 때가 다름 — id 로 엇갈림)
const SNACK_EVERY = 6 * 60_000, SNACK_MS = 45_000;
export const onSnack = (id, now = Date.now()) => {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (now + h) % SNACK_EVERY < SNACK_MS;
};

const fareIn = (f) => (f && [1, 2, 3].includes(f.star) && Object.hasOwn(THEMES, f.theme) ? { star: f.star, theme: f.theme } : null); // 화면이 고른 낼 지도
export class Game {
  constructor(file) {
    this.file = file;
    // 불러오기(load)가 꺼져 있던 동안의 수확·파종을 몰아서 처리하며 알아서 심기(smartCrop)가 일감을 보므로 먼저 만들어 둠
    this.jobs = new Map(); // 일꾼(세션 id) → { plot, kind: 'harvest'|'plant', crop, doneAt } | { uid, kind: 'tend', pen, doneAt }  (저장하지 않음)
    this.tended = new Map(); // 🐄🐔 돌본 목장·닭장 uid → 효과가 끝나는 시각 (저장하지 않음)
    this.lastTend = new Map(); // 일꾼 → 마지막으로 돌보러 간 시각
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
  // 🪙 최근 1시간 번 코인을 어디서 벌었는지: 레벨에 쌓이는 코인(lifetime.coins)이 늘 때마다 갈래(src)별로 1분 칸에 더함.
  // farm 농사 · ranch 목장 · workshop 공방 · order 주문 웃돈 · work Claude 작업 보상 · etc 그 밖에(낚시·강아지·황금알·별·선물). 저장하지 않음 —
  // 서버를 켜고 처음 상태를 보낸 뒤부터 셈 (꺼 둔 사이 몰아 처리한 수입은 '최근' 이 아니므로 뺌)
  earn(src, v, now = Date.now()) {
    if (!this.coinSince || !(v > 0)) return;
    const m = Math.floor(now / 60_000), f = (this.coinFlow ||= new Map());
    let b = f.get(m);
    if (!b) { f.set(m, (b = {})); for (const k of f.keys()) if (k <= m - FLOW_MIN) f.delete(k); }
    b[src] = (b[src] || 0) + v;
  }
  coinFlowView(now = Date.now()) {
    this.coinSince ||= now;
    const m = Math.floor(now / 60_000), by = {};
    for (const [k, b] of this.coinFlow || []) if (k > m - FLOW_MIN) for (const [src, v] of Object.entries(b)) by[src] = (by[src] || 0) + v;
    return { mins: Math.min(FLOW_MIN, (now - this.coinSince) / 60_000), by };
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
        if (!fs.existsSync(bak)) fs.copyFileSync(this.source, bak); // 원본 그대로 백업 (이미 있으면 첫 백업을 지킴)
        console.log(`🔧 저장을 v${from} → v${SAVE_VERSION} 로 올렸어요 (원본 백업: ${bak})`);
      }
      s = { ...s, ...saved, upgrades: { ...s.upgrades, ...saved.upgrades } };
    }
    if (this.lost) s.restored = this.lost; // 화면이 한 번 알리고 지움 (restoredSeen)
    // 서버가 꺼져 있던 동안의 성장 (부스트 없이, 최대 12시간)
    const offline = Math.min((Date.now() - s.lastTick) / 1000, offlineCapOf(s));
    this.state = s;
    if (!s.giftMakeup) { if (saved) this.makeUpGift(); s.giftMakeup = 1; } // 새로 연 농장은 놓친 게 없으니 표시만
    this.grantRelicStands(); // 🏺 0.20.0 전에 복원한 유물도 받침대 소품으로
    this.syncFrontier(); // 🏞️ 열린 호수를 물로 (오프라인 성장 전에 — 얼음 낚시터·다리 판정)
    // 시계가 거꾸로 가서 음수가 된 성장값 복구
    for (const p of s.plots) if (p.crop && !(p.progress >= 0)) p.progress = 0;
    if (offline > 0) this.advance(offline, false);
    if (offline > 60) {
      this.addLog('🌙 오프라인 {d} 동안 작물이 자랐어요', { d: fmtDuration(offline) });
    }
    s.lastTick = Date.now();
    return s;
  }

  // 저장 읽기. 깨졌거나 없어졌으면 가장 최근의 멀쩡한 백업으로 되살리고(깨진 파일은 옆에 남김), 백업도 없으면 null → 새 농장.
  // this.source: 실제로 읽은 파일 · this.lost: 되살린 일이 있으면 화면에 알릴 것 { at: 되돌아간 때 | null, kept: 남겨 둔 깨진 파일 }
  readSave() {
    this.source = this.file;
    this.lost = null;
    let text = null;
    try {
      text = fs.readFileSync(this.file, 'utf8');
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    const saved = text === null ? null : parseSave(text);
    if (saved) return saved;
    const back = newestBackup(this.file);
    if (text === null && !back) return null; // 처음 온 농부
    let kept = null;
    if (text !== null) {
      kept = this.file.replace(/\.json$/, '') + `.broken-${Date.now()}.json`;
      fs.copyFileSync(this.file, kept);
    }
    this.lost = { at: back ? back.at || null : null, kept: kept && path.basename(kept) };
    const why = kept ? `저장 파일이 깨져 있어요 (원래 파일은 남겨 뒀어요: ${kept})` : `저장 파일이 없어졌어요 (${this.file})`;
    if (!back) {
      console.log(`⚠️ ${why}\n   되살릴 백업이 없어 새 농장으로 시작해요.`);
      return null;
    }
    console.log(`⚠️ ${why}\n   가장 최근 백업으로 되살렸어요: ${back.file} (${new Date(back.at).toLocaleString('ko-KR')})\n   처음부터 다시 시작하려던 거라면: 농장을 끄고 ${path.dirname(this.file)} 의 ${path.basename(this.file, '.json')}*.json 을 모두 다른 폴더로 옮긴 뒤 켜세요.`);
    this.source = back.file;
    return back.state;
  }

  save(now = Date.now()) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    // 하루·한 시간 백업. 되돌리려면 서버를 끄고 그 파일을 save.json 으로 복사
    try { keepBackups(this.file, (this.backedUp ||= {}), now); } catch (e) { console.log(`⚠️ 백업을 만들지 못했어요: ${e.message}`); }
    writeSafe(this.file, JSON.stringify(this.state));
  }

  // 👑 숙련 5등급(명인) 작물 id 목록 · 🌟 황금열매는 명인이 하나라도 있으면 열림
  get masters() { return CROPS.filter((c) => masteryStar(this.state.mastery?.[c.id]) >= MASTERY_STEPS.length).map((c) => c.id); }
  cropLocked(c) { return c.golden ? !this.masters.length : c.level > this.level; }
  cropLockFail(c) { return c.golden ? fail('🌟 작물 하나를 숙련 5등급까지 키우면 열려요') : fail('레벨 {n} 필요', { n: c.level }); }
  goldenGives(kind, star = masteryStar(this.state.mastery?.golden)) { return Math.max(1, Math.floor((this.goldenValue() * (1 + MASTERY_BONUS[star])) / REWARD_PER[kind])); }
  goldenCost() { const r = this.state.res; return r.water / GOLDEN_COST.water >= r.sun / GOLDEN_COST.sun ? { water: GOLDEN_COST.water } : { sun: GOLDEN_COST.sun }; }
  goldenValue() { return Math.round(GOLDEN_VALUE * (1 + GOLDEN_PER_MASTER * Math.max(0, this.masters.length - 1))); }
  get level() {
    // levelFloor: 0.9.0 에서 후반 요구치가 늘기 전에 이미 오른 레벨 (마이그레이션이 남김) — 레벨이 내려가지 않게
    return Math.max(levelAt(this.state.lifetime.coins), this.state.levelFloor || 0);
  }

  get boosted() {
    return Date.now() - this.state.lastActivity < BOOST_WINDOW_MS;
  }

  get rainWater() {
    return RAIN_WATER_PER_S * (1 + this.decorBonus.water);
  }
  // 놓인 장식이 주는 수집 보너스
  get decorBonus() {
    const lv = this.level, count = (id) => this.state.decor.filter((d) => d.id === id).length, n = (id) => Math.min(fxCap(id, lv), count(id));
    const more = (k) => this.gainAdds(k).reduce((a, x) => a + x.add, 0);
    return {
      water: n('windmill') * MILL_WATER + this.streamTiles * WATER_TILE_BONUS + more('water'),
      sun: sunflowerSun(this.sunflowerCount) + n('crystal-garden') * CRYSTAL_SUN + more('sun'),
    };
  }
  // 장식 말고 햇빛·물 수집에 더해지는 몫: 펫 능력 · 열린 개척지 (화면의 ×배율 내역도 이 목록을 그대로 씀)
  gainAdds(kind) {
    const out = [], pet = (id, v) => out.push({ id, add: v * this.petBoost(id) });
    if (kind === 'water' && this.otterSplashing()) pet('otter', OTTER_WATER);
    if (kind === 'sun' && this.titSinging()) pet('tit', TIT_SUN);
    if (kind === 'sun' && this.hasSkilledPet('turtle')) pet('turtle', TURTLE_SUN);
    for (const z of FRONTIER) { const add = this.frontierOpen(z.id) && FRONTIER_BONUS[z.id]?.[kind]; if (add) out.push({ zone: z.id, add }); }
    return out;
  }
  // 모두 더한 뒤 수집 전체(☀️·💧·🧪)에 곱하는 것: 🌾 풍요의 바람 · 🏺 유물 · 🦉 밤 부엉이
  gainMuls(now = Date.now()) {
    const out = [];
    if (this.buffOn('gain')) out.push({ id: 'bounty', mul: 1 + BUFF_FX.gain });
    if (this.relicFx.gain) out.push({ id: 'relic', mul: 1 + this.relicFx.gain });
    if (nightHour(now) && this.hasSkilledPet('owl')) out.push({ id: 'owl', mul: 1 + OWL_NIGHT_GAIN * this.petBoost('owl') });
    return out;
  }
  // 칸마다 지금 자라는 빠르기 (1 = 저절로 자라는 빠르기). 자라는 계산과 화면의 '남은 시간'이 같은 값을 씀
  plotRates(live = true, now = Date.now()) {
    const s = this.state, all = (live && this.boosted ? 2 : 1) * (this.buffOn('grow') ? 1 + BUFF_FX.grow : 1) * (1 + this.relicFx.grow) * (live && this.iceOn ? this.iceMult : 1); // 🌿 쑥쑥 자라라 · 🏺 유물 · 🍧 빙수
    const rush = this.fieldRush(now), fg = this.fieldGrow().map((v, k) => v * rush[k]); // 스프링클러 × ⚡ 풀가동
    const hive = this.hiveBonus(), rabbit = this.hasSkilledPet('rabbit') ? s.plots.map((_, i) => this.petSkillNear('rabbit', i) * RABBIT_GROW) : null, bear = this.bearGrow();
    return s.plots.map((p, i) => all * (fg[Math.floor(i / FIELD_PLOTS)] ?? 1) * (p.crop ? this.ghGrow(i, p.crop, now) : 1) * (1 + hive[i] + (rabbit?.[i] || 0) + (bear?.[i] || 0)));
  }

  // 🌻 효과로 치는 해바라기 수: 🌻 햇살 들판(열렸을 때) 안에 놓은 것은 두 개로 셈
  get sunflowerCount() {
    const meadow = this.frontierOpen('meadow');
    return this.state.decor.reduce((a, d) => a + (d.id !== 'sunflower-bed' ? 0 : meadow && inMeadow(d.i + 0.5, d.j + 0.5) ? 2 : 1), 0);
  }

  // ---------- 🗺️ 개척지 ----------
  frontierOpen(id) { return !!this.state.frontier?.[id]?.open; }
  // 🎉 from~to 레벨에 열린 것을 모아서 (화면을 닫아 둔 사이 여러 레벨이 올랐을 때 레벨업 창용) — 선물은 하나로 합침. 지금 레벨까지만, 최대 30레벨
  levelOpenedRange(from, to) {
    to = Math.min(this.level, Math.floor(+to) || this.level);
    from = Math.max(2, Math.floor(+from) || to, to - 29);
    const list = [], gift = { kind: 'gift', coins: 0, fert: 0 };
    for (let n = from; n <= to; n++) for (const u of levelPreview(n)) if (u.kind === 'gift') { gift.coins += u.coins; gift.fert += u.fert; } else list.push(u);
    if (gift.coins) list.push(gift);
    return { ok: true, from, to, list };
  }
  // 공유 모듈(water.js)의 호수 스위치를 이 저장에 맞춤 — 불러올 때·구역이 열릴 때
  syncFrontier() { setLakeOpen(this.frontierOpen('lake')); }
  // 공사 시작: 레벨·코인이 되고, 다른 공사가 없을 때 (한 번에 한 구역)
  startFrontier(id, now = Date.now()) {
    const s = this.state, z = FRONTIER_BY_ID[typeof id === 'string' ? id : ''];
    if (!z) return fail('잘못된 요청');
    s.frontier ||= {};
    if (s.frontier[z.id]) return fail(s.frontier[z.id].open ? '이미 열린 개척지예요' : '이미 공사 중이에요');
    if (this.level < z.level) return fail('농장 레벨 {n}부터 개척할 수 있어요', { n: z.level });
    const busy = FRONTIER.find((x) => s.frontier[x.id] && !s.frontier[x.id].open);
    if (busy) return fail('{name} 공사가 끝난 뒤에 시작할 수 있어요', { name: busy.name });
    if (s.coins < z.cost) return fail('🪙 코인이 부족해요');
    s.coins -= z.cost;
    s.frontier[z.id] = { start: now, done: now + z.hours * 3600_000 };
    this.addLog('🚧 {emoji} {name} 개척 공사를 시작했어요 — {h}시간 뒤에 열려요', { emoji: z.emoji, name: z.name, h: z.hours });
    return { ok: true, done: s.frontier[z.id].done };
  }
  // 공사가 끝난 구역을 엶 (tick 마다 · 서버가 꺼져 있던 동안 끝났어도 다음 tick 에)
  finishFrontier(now = Date.now()) {
    const s = this.state;
    let n = 0;
    for (const z of FRONTIER) {
      const f = s.frontier?.[z.id];
      if (!f || f.open || now < f.done) continue;
      f.open = true; n++;
      this.addLog('🗺️ {emoji} {name} 개척 공사가 끝났어요 — 맵이 넓어졌어요!', { emoji: z.emoji, name: z.name });
    }
    if (n) { s.groundVer = (s.groundVer || 0) + 1; this.syncFrontier(); }
  }
  // 아직 안 넓힌 개척지 이름 (이끼 숲은 여기까지 다 넓힌 맵에 이어 붙는 땅이라, 하나라도 남으면 안개가 숲 옆에서 뚝 끊김)
  get landNeed() { return FRONTIER.filter((z) => !this.frontierOpen(z.id)).map((z) => z.name); }
  // 🍄 이끼 숲: 개척지를 모두 넓히고 숲의 심장 1층을 이기면 열리는 땅 (공사·코인 없음). 빈 칸에 개울·연못·오솔길·다리를 깔고 숲 안쪽에 심장 나무를 세움
  openMoss(now = Date.now()) {
    const s = this.state, g = s.ground;
    if (s.frontier?.moss || this.landNeed.length) return false;
    (s.frontier ||= {}).moss = { open: true, at: now };
    const G = mossGround(), empty = (k) => !g[k] && this.freeTile(...k.split(',').map(Number));
    for (const k of G.water) if (empty(k)) g[k] = 'water'; else (s.mossDry ||= {})[k] = 1;
    for (const k of G.trail) if (empty(k)) g[k] = 'mulch';
    for (const [k, v] of Object.entries(G.bridges)) if (g[k] === 'water') (s.bridges ||= {})[k] ??= v;
    if (!s.decor.some((d) => d.id === MOSS_TREE) && !s.inventory[MOSS_TREE]) {
      if (this.freeTile(MOSS.tree.i, MOSS.tree.j, 0, footOf(MOSS_TREE), MOSS_TREE)) s.decor.push({ id: MOSS_TREE, i: MOSS.tree.i, j: MOSS.tree.j, flip: false, uid: s.nextUid++ });
      else s.inventory[MOSS_TREE] = 1;
    }
    s.groundVer = (s.groundVer || 0) + 1;
    this.addLog('🍄 숲의 심장에서 나오는 길에 이끼 숲이 열렸어요 — 맵이 넓어졌어요!');
    return true;
  }
  // 🍄 그 집에 사는 펫이 이끼 숲에서 얻는 힘 (원정에서 체력·힘 +) — 숲의 심장을 깊이 이길수록 오름
  mossPowerOf(d) { return this.frontierOpen('moss') && inMossLand(d.i, d.j) ? mossPower(this.state.expHeart) : 0; }
  frontierView(now = Date.now()) {
    const s = this.state, lv = this.level, busy = FRONTIER.some((x) => s.frontier?.[x.id] && !s.frontier[x.id].open);
    return FRONTIER.map((z) => {
      const f = s.frontier?.[z.id];
      const st = f?.open ? 'open' : f ? 'building' : lv < z.level ? 'locked' : busy ? 'wait' : 'ready';
      return { id: z.id, name: z.name, emoji: z.emoji, dir: z.dir, level: z.level, cost: z.cost, hours: z.hours, perk: z.perk, sign: z.sign, st, ...(f && !f.open ? { start: f.start, done: f.done, left: Math.max(0, f.done - now) } : {}) };
    });
  }

  // 🐦 흰머리오목눈이(하트 5개)가 노래하는 때: 겨울 아침 TIT_HOURS
  titSinging(now = Date.now()) {
    const h = new Date(now).getHours();
    return h >= TIT_HOURS[0] && h < TIT_HOURS[1] && this.seasonAt(now) === 'winter' && this.hasSkilledPet('tit');
  }
  // 🦦 아기 수달(하트 5개)이 물놀이하는 때: 여름
  otterSplashing(now = Date.now()) {
    return this.seasonAt(now) === 'summer' && this.hasSkilledPet('otter');
  }
  // ♨️ 하트 5개 카피바라의 온천들
  skilledCapys(homes) { return homes.filter(({ d, pet }) => pet === 'capybara' && petHearts(this.state.pets?.[d.uid]?.love) >= PET_SKILL_HEARTS).map(({ d }) => d); }
  // 이 동물(species)의 하트 5개 능력에 곱할 값: 온천 둘레에 사는 아이가 하나라도 있으면 CAPY_BOOST, 아니면 1
  petBoost(species) {
    const homes = this.petHomes(), capys = this.skilledCapys(homes); if (!capys.length) return 1;
    return homes.some(({ d, pet }) => skillKey(pet) === species && petHearts(this.state.pets?.[d.uid]?.love) >= PET_SKILL_HEARTS && this.capyFriend(d, capys)) ? CAPY_BOOST : 1;
  }
  petWarm(d) { const capys = this.skilledCapys(this.petHomes()); return capys.length > 0 && this.capyFriend(d, capys); }
  // ♨️ 아기 카피바라(하트 5개) 온천 둘레의 다른 반려동물 집인지 (선물이 CAPY_GIFT_RATE 배 자주)
  capyFriend(d, capys) {
    return capys.some((c) => c.uid !== d.uid && Math.hypot(c.i + footOf(c.id) / 2 - (d.i + footOf(d.id) / 2), c.j + footOf(c.id) / 2 - (d.j + footOf(d.id) / 2)) <= PET_SKILL_RANGE + footOf(c.id) / 2);
  }
  // 🐻‍❄️ 북극곰이 만든 눈사람 둘레 밭: 겨울 동안 BEAR_GROW 빨리 (녹기 시작한 눈사람은 빼고)
  bearGrow(now = Date.now()) {
    const s = this.state, men = (s.snowmen || []).filter((m) => m.by === 'bear' && !m.melted);
    if (!men.length || this.seasonAt(now) !== 'winter') return null;
    const grow = men.length ? BEAR_GROW * this.petBoost('polarbear') : 0; return s.plots.map((_, n) => { const t = plotTile(s.fields, n); return men.some((m) => Math.hypot(m.i - t.i, m.j - t.j) <= PET_SKILL_RANGE) ? grow : 0; });
  }
  // 💧 보너스를 주는 물길 칸: 처음 물 칸(START_WATER_N)보다 많이 가진 칸 + 아직 화면이 깔지 않은 예전 저수지 증축 칸 (바닥이 바뀔 때만 다시 셈).
  // 어디에 칠했든·이어졌든 상관없음 — 처음 물을 지워 다른 곳에 칠해도(옮기기) 보너스는 그대로
  get waterTiles() {
    const s = this.state;
    if (this._waterVer !== s.groundVer || this._water == null) { this._water = waterCount(s.ground) - this.wildWater; this._waterVer = s.groundVer; }
    return this._water;
  }
  // 🍄 이끼 숲에 처음부터 흐르던 물은 풍경(호수처럼) — 물길 값·💧 보너스에서 빼고 세고, 메워도 무료 칸이 안 생김
  // 메운 자리(mossDry)는 그때부터 보통 땅 — 다시 낸 물은 농장 물길과 똑같이 값을 내고 보너스를 받음
  wildWaterAt(k) { return !!this.state.frontier?.moss && mossGround().water.has(k) && !this.state.mossDry?.[k]; }
  get wildWater() { let n = 0; if (this.state.frontier?.moss) for (const k of mossGround().water) if (this.state.ground[k] === 'water' && !this.state.mossDry?.[k]) n++; return n; }
  get streamTiles() {
    return Math.max(0, this.waterTiles - START_WATER_N) + (this.state.waterPending || 0);
  }
  // 물길 한 칸 값을 매기는 가진 칸 수 (칠한 칸 + 무료 칸 + 안 깐 칸, 처음 물 칸은 뺌)
  get waterOwned() {
    return Math.max(0, this.waterTiles + (this.state.waterFree || 0) + (this.state.waterPending || 0) - START_WATER_N);
  }

  // 비료 한 번에 앞당기는 성장 비율 (창고 Lv 마다 +6%p)
  get fertPower() {
    const s = this.state;
    return s.buildings.barn ? fertPowerAt(s.upgrades.barn || 0) : FERT_BASE;
  }

  // 화면에 보이는 성장 배율: Claude 가 일하면 ×2, 스프링클러는 밭 구획마다 달라서 칸 수로 고른 평균
  get growthSpeed() {
    const fg = this.fieldGrow(), n = this.state.plots.length || 1;
    const avg = this.state.plots.reduce((a, _, i) => a + (fg[Math.floor(i / FIELD_PLOTS)] ?? 1), 0) / n;
    return avg * (this.boosted ? 2 : 1) * (this.buffOn('grow') ? 1 + BUFF_FX.grow : 1) * (1 + this.relicFx.grow) * (this.iceOn ? this.iceMult : 1);
  }
  get iceMult() { return Math.round((1 + (ICE_TREAT.mult - 1) * seasonStack(this.decorCount('shaved-ice-stand'))) * 10) / 10; } // 🍧 n 채: ×6 → 9.5 → 11.5 → 12.9 → 14
  get iceOn() { return (this.state.iceTreat?.until || 0) > Date.now(); } // 🍧 빙수 한턱 효과 중
  // 🌊 물레방아 물이 닿은 밭들 (바닥·장식·밭 자리가 바뀔 때만 다시 셈)
  wheelReach() {
    const s = this.state, w = s.decor.find((d) => d.id === 'waterwheel');
    const key = `${s.groundVer}|${w ? `${w.i},${w.j},${w.flip ? 1 : 0}` : ''}|${s.fields.map((f) => `${f.i},${f.j}`).join(';')}`;
    if (this._wheelKey !== key) { this._wheel = wheelReach(s.ground, w, s.fields, FIELD_N); this._wheelKey = key; }
    return this._wheel;
  }
  // ⚡ 밭 구획마다 풀가동 배율 (켜져 있으면 RUSH_MULT, 아니면 1)
  fieldRush(now = Date.now()) {
    return this.state.fields.map((f) => (f.rush > now ? RUSH_MULT : 1));
  }
  // ⚡ 풀가동 한 번 값: 열린 작물 중 가장 비싼 씨앗 × 16칸 × RUSH_SEEDS (물·햇빛)
  get rushCost() {
    const top = CROPS.filter((c) => !c.golden && c.level <= this.level && c.cost).reduce((a, c) => (c.cost.water > (a?.cost.water || 0) ? c : a), null) || CROPS[0];
    return { water: top.cost.water * FIELD_PLOTS * RUSH_SEEDS, sun: top.cost.sun * FIELD_PLOTS * RUSH_SEEDS };
  }
  rushField(k, now = Date.now()) {
    const s = this.state, f = s.fields?.[k];
    if (!Number.isInteger(k) || !f) return fail('잘못된 요청');
    if (f.rush > now) return fail('⚡ 이미 풀가동 중이에요');
    const rest = (f.rush || 0) + RUSH_REST_MIN * 60_000;
    if (rest > now) return fail('⚡ 밭이 숨을 고르는 중이에요 — {m}분 뒤에 다시', { m: Math.ceil((rest - now) / 60_000) });
    const cost = this.rushCost;
    if (s.res.water < cost.water || s.res.sun < cost.sun) return fail('⚡ 풀가동엔 💧{w} · ☀️{s} 필요', { w: cost.water, s: cost.sun });
    for (const [r, v] of Object.entries(cost)) { s.res[r] -= v; this.flowAdd(r, 'Out', v); }
    f.rush = now + RUSH_MIN * 60_000;
    this.addLog('⚡ 밭 풀가동 — {m}분 동안 ×{x}로 자라요 (💧{w} · ☀️{s})', { m: RUSH_MIN, x: RUSH_MULT, w: cost.water, s: cost.sun });
    return { ok: true, until: f.rush };
  }
  // 밭 구획마다 성장 배율: 1 + 15% × 그 구획 가운데 스프링클러 레벨
  fieldGrow() {
    return this.state.fields.map((f) => 1 + SPRINKLER_GROW * (f.spr || 0));
  }
  // 밭 구획마다 수확 덤 비율: 비료가 100% 가 된 뒤에만 (그 전엔 성장이 의미 있음). 스프링클러 레벨 덤 + 창고 레벨 덤(모든 구획 같음)
  fieldYield() {
    const on = this.fertPower >= FERT_MAX, barn = this.state.buildings.barn ? barnYieldAt(this.state.upgrades.barn || 0) : 0;
    return this.state.fields.map((f) => (on ? SPRINKLER_YIELD * (f.spr || 0) + barn : 0));
  }
  // 스프링클러 다음 레벨 값: 예전 증축(모든 구획 한 단계) 값을 구획 수로 나눈 것 — 구획마다 같은 레벨로 올리면 예전과 같은 돈
  sprinklerCost(lv) {
    return Math.round(SPRINKLER_COST(lv) / Math.max(1, this.state.fields.length));
  }
  // 설치(Lv.0 → 1)·증축: 그 밭 구획 가운데 스프링클러 한 레벨
  upgradeSprinkler(k) {
    const s = this.state;
    if (!isIndex(k, s.fields)) return fail('없는 밭이에요');
    const f = s.fields[k], lv = f.spr || 0, cost = this.sprinklerCost(lv);
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    f.spr = lv + 1;
    this.addLog(lv ? '🚿 {n}번째 밭 스프링클러 증축 Lv.{lv}' : '🚿 {n}번째 밭 가운데에 스프링클러 설치', { n: k + 1, lv: lv + 1 });
    return { ok: true, lv: lv + 1 };
  }
  // 🏡 온실 씌우기: from(온실 있는 밭)을 주면 그 온실을 k 로 옮김(공짜) · 없으면 보관한 온실을 먼저(공짜), 없으면 새로 씌움
  // (씌운 것 + 보관한 것이 레벨마다 채 수 한도 안, 새 것은 한 채마다 값)
  placeGreenhouse(k, from) {
    const s = this.state;
    if (!isIndex(k, s.fields)) return fail('없는 밭이에요');
    const lv = DECOR_BY_ID.greenhouse.level;
    if (this.level < lv) return fail('농장 레벨 {n}부터 살 수 있어요', { n: lv });
    if (s.fields[k].gh) return fail('🏡 이 밭엔 벌써 온실이 있어요');
    const moving = from != null;
    if (moving) {
      if (!isIndex(from, s.fields) || !s.fields[from].gh) return fail('🏡 옮길 온실이 없어요');
      delete s.fields[from].gh;
    } else if (s.ghStored > 0) s.ghStored -= 1;
    else {
      if ((s.houseTier || 1) < HOUSE_LATE_TIER) return fail('🏠 농가 {n}단계부터 지을 수 있어요', { n: HOUSE_LATE_TIER });
      const n = s.fields.filter((f) => f.gh).length + (s.ghStored || 0), cap = ghCap(this.level);
      const next = GREENHOUSE.more.find((m) => this.level < m.level); // 다음에 더 열리는 단계
      if (n >= cap) return fail(next ? '🏡 농장 레벨 {n}부터 {k}채 더 씌울 수 있어요' : '🏡 온실은 {c}채까지예요', { n: next?.level, k: next?.n, c: cap });
      if (s.coins < GREENHOUSE.cost) return fail('🪙 코인이 부족해요');
      s.coins -= GREENHOUSE.cost;
    }
    s.fields[k].gh = true;
    this.addLog(moving ? '🏡 사계절 온실텃밭을 {n}번째 밭으로 옮겼어요' : '🏡 {n}번째 밭에 사계절 온실텃밭을 씌웠어요', { n: k + 1 });
    const first = !moving && !s.ghEver && s.fields.filter((f) => f.gh).length === 1; // 처음 씌운 한 번만 안내 (벗겼다 다시 씌울 땐 안 띄움)
    s.ghEver = true;
    return { ok: true, moved: moving, first };
  }
  // 🏡 온실 벗기기: 보관함으로 (값은 돌려주지 않음 · 다시 씌울 땐 공짜)
  storeGreenhouse(k) {
    const s = this.state;
    if (!isIndex(k, s.fields) || !s.fields[k].gh) return fail('🏡 옮길 온실이 없어요');
    delete s.fields[k].gh;
    s.ghStored = (s.ghStored || 0) + 1;
    s.ghEver = true; // 벗겼다 다시 씌울 땐 처음 안내를 다시 띄우지 않게
    this.addLog('🏡 {n}번째 밭의 사계절 온실텃밭을 벗겨 보관함에 넣었어요', { n: k + 1 });
    return { ok: true };
  }
  // 🏡 이 칸이 온실 안이면: 제철 작물 성장 배율 (아니면 1)
  ghGrow(i, id, now = Date.now()) {
    return this.state.fields[Math.floor(i / FIELD_PLOTS)]?.gh && this.inSeason(id, now) ? 1 + GREENHOUSE.grow : 1;
  }
  // 모든 밭 스프링클러 한 단계: 레벨이 낮은 구획부터, 코인이 되는 데까지만 (구획마다 한 번씩)
  upgradeSprinklerAll() {
    const s = this.state;
    const order = s.fields.map((f, k) => k).sort((a, b) => (s.fields[a].spr || 0) - (s.fields[b].spr || 0) || a - b);
    let n = 0, spent = 0;
    for (const k of order) {
      const f = s.fields[k], cost = this.sprinklerCost(f.spr || 0);
      if (s.coins < cost) break;
      s.coins -= cost; spent += cost;
      f.spr = (f.spr || 0) + 1; n++;
    }
    if (!n) return fail('🪙 코인이 부족해요');
    this.addLog('🚿 밭 {n}곳 스프링클러를 한 단계씩 올렸어요', { n });
    return { ok: true, n, all: n === s.fields.length, spent };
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
  // 🏘️ 마을 이웃: 방명록에 글을 받음 · 이웃 농장을 구경함 (업적만 세고 다른 보상은 없음)
  onGuest() {
    (this.state.village ??= { guests: 0, visited: {} }).guests++;
  }
  onVisit(id) {
    if (!/^[a-f0-9]{12}$/.test(id || '')) return false;
    const v = (this.state.village ??= { guests: 0, visited: {} });
    if (v.visited[id]) return false;
    if (Object.keys(v.visited).length >= 200) return false;
    v.visited[id] = Date.now();
    return true;
  }
  checkAchievements() {
    const s = this.state, got = [], silent = !!s.achSilent;
    for (const a of ACHIEVEMENTS) {
      if (s.achievements[a.id] || a.value(this) < a.goal) continue;
      s.achievements[a.id] = Date.now();
      if (silent) continue;
      (s.achRewards ||= {})[a.id] = rewardValue(a.reward); // 보상은 보상 고르기 창에서 골라 받음 (claimAchievement)
      this.day.ach.push(a.id);
      this.addLog('🏆 업적 「{name}」 달성! 보상을 골라 받아요', { name: a.name });
      got.push(a);
    }
    if (silent) {
      delete s.achSilent;
      const n = Object.keys(s.achievements).length;
      if (n) this.addLog('🏆 이미 이룬 업적 {n}개를 찾았어요 — 🏆 버튼에서 볼 수 있어요', { n });
    }
    return got;
  }
  // 보상 종류(주문·업적): 값(코인 기준)을 자원마다 몇 개로 받는지와, 지금 모자란 자원인지(lack). 모자란 것부터
  // 모자람: 가진 양이 지금 심을 수 있는 가장 비싼 작물로 밭을 한 번 다 채울 만큼이 안 되거나, 최근(10분 이상 잰) 쓰는 게 들어오는 것보다 많을 때
  rewardOptions(value) {
    const s = this.state, n = s.plots.length || 1, f = this.flowView();
    const top = CROPS.filter((c) => c.level <= this.level).at(-1) || CROPS[0];
    const need = { sun: top.cost.sun * n, water: top.cost.water * n, fert: n, coins: 1000 };
    const have = { sun: s.res.sun, water: s.res.water, fert: s.res.fert, coins: s.coins };
    const opts = REWARD_KINDS.map((k) => {
      const ratio = have[k.id] / need[k.id], drain = f.mins >= 10 && f[k.id] && f[k.id].out > f[k.id].in;
      return { id: k.id, amount: Math.max(1, Math.floor(value / k.per)), lack: ratio < 1 || !!drain, ratio };
    }).sort((a, b) => (b.lack - a.lack) || (a.lack ? a.ratio - b.ratio : 0));
    // ⭐ 추천(best): 가장 모자란 것. 모자란 게 없으면 가진 양이 필요량에 비해 가장 적은 것 ('추천으로 받기' 버튼이 받는 것)
    const best = opts[0].lack ? opts[0] : opts.reduce((m, o) => (o.ratio < m.ratio ? o : m));
    return opts.map(({ ratio, ...o }) => (o.id === best.id ? { ...o, best: true } : o));
  }
  // 받을 업적 보상 (화면의 보상 고르기 창): 해금한 차례대로
  get achPending() {
    const R = this.state.achRewards || {};
    return ACHIEVEMENTS.filter((a) => R[a.id] != null).sort((a, b) => (this.state.achievements[a.id] || 0) - (this.state.achievements[b.id] || 0))
      .map((a) => ({ id: a.id, icon: a.icon, name: a.name, value: R[a.id], opts: this.rewardOptions(R[a.id]) }));
  }
  claimAchievement(id, kind) {
    const s = this.state, v = s.achRewards?.[id], a = ACHIEVEMENTS.find((x) => x.id === id);
    if (v == null || !a) return fail('받을 보상이 없어요');
    if (!REWARD_PER[kind]) return fail('잘못된 요청');
    const n = Math.max(1, Math.floor(v / REWARD_PER[kind]));
    if (kind === 'coins') s.coins += n;
    else { s.res[kind] += n; if (kind === 'fert') s.lifetime.fert += n; }
    delete s.achRewards[id];
    this.addLog({ sun: '🏆 「{name}」 보상으로 아침햇볕을 받았어요 ☀️+{n}', water: '🏆 「{name}」 보상으로 진짜이슬을 받았어요 💧+{n}', fert: '🏆 「{name}」 보상으로 비타600을 받았어요 🧪+{n}', coins: '🏆 「{name}」 보상으로 코인을 받았어요 🪙+{n}' }[kind], { name: a.name, n: n.toLocaleString() });
    return { ok: true, kind, n };
  }
  // ⭐ 업적 보상을 추천(best)대로 받기: id 가 있으면 그 하나, 없으면 받을 보상 모두 (하나 받을 때마다 추천을 다시 셈)
  claimAchievementsBest(id) {
    const ids = id ? [id] : this.achPending.map((a) => a.id), got = [];
    for (const k of ids) {
      const v = this.state.achRewards?.[k];
      if (v == null) continue;
      const kind = this.rewardOptions(v).find((o) => o.best).id, r = this.claimAchievement(k, kind);
      if (r.ok) got.push({ id: k, kind, n: r.n });
    }
    return got.length ? { ok: true, got } : fail('받을 보상이 없어요');
  }
  diaryView() {
    const s = this.state, t = this.day;
    return {
      today: { day: t.day, ...dayDelta(s.lifetime, t.start), projects: t.projects, crops: t.crops, ach: t.ach, first: t.first, last: t.last },
      days: s.days,
      streak: this.streak,
      achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, icon: a.icon, name: a.name, desc: a.desc, goal: a.goal, unit: a.unit || '', value: Math.min(a.goal, a.value(this)), at: s.achievements[a.id] || 0, reward: rewardText(a.reward), pending: s.achRewards?.[a.id] != null })),
      snowmen: SNOWMAN_KINDS.map((k) => ({ ...k, at: s.snowmenSeen?.[k.id] || 0 })), // 눈사람 도감
      fish: FISH_KINDS.map((k) => ({ id: k.id, name: k.name, rarity: k.rarity, art: k.art, when: k.when || null, at: s.fishSeen?.[k.id] || 0, n: s.fishCount?.[k.id] || 0, big: s.fishBig?.[k.id] || 0, hand: !!HAND_FISH[k.id] })), // 🐟 물고기 도감 (big 손으로 낚은 가장 큰 cm · hand 직접 낚을 수 있는 종류)
      // 펫 도감: 집 장식 차례대로 (가게 → 떠돌이 상인 전용). 데려온 적 없으면 at 0 (화면은 흑백으로)
      pets: DECOR.filter((c) => c.pet).map((c) => {
        const e = s.petsSeen?.[c.pet];
        const nicks = this.petHomes().filter((h) => h.pet === c.pet).map((h) => s.pets?.[h.d.uid]?.name).filter(Boolean);
        return { pet: c.pet, home: c.id, name: c.petName, cost: c.cost, merchant: !!c.merchant, legend: !!c.legend, wild: !!c.wild, sky: !!c.sky, river: !!c.river, soon: !!c.soon, season: c.season || null, skill: PET_SKILLS[c.pet] || PET_SKILLS[petSpecies(c.pet)] || '', grow: this.growOf(c.pet) || undefined, at: e?.at || 0, hearts: e?.hearts || 0, nicks };
      }),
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
    for (const { mul } of this.gainMuls()) for (const k of Object.keys(gain)) gain[k] *= mul;
    for (const k of Object.keys(gain)) {
      s.res[k] += gain[k];
      s.lifetime[k] += gain[k];
      this.flowAdd(k, 'In', gain[k]); this.noteIncome(k, gain[k]);
    }
    const tokens = u.input + u.output + u.cacheRead + u.cacheWrite;
    s.lifetime.messages += 1;
    s.lifetime.tokens += tokens;
    // 어느 AI 가 일했는지: messages·tokens 는 모두 합친 값, Codex 몫은 따로 (Claude 몫 = 합계 − Codex)
    if (u.ai === 'codex') { s.lifetime.codexMessages = (s.lifetime.codexMessages || 0) + 1; s.lifetime.codexTokens = (s.lifetime.codexTokens || 0) + tokens; }
    this.lastAi = u.ai || 'claude';
    s.lastActivity = u.at;
    if (u.project) t.projects[u.project] = (Object.hasOwn(t.projects, u.project) ? t.projects[u.project] : 0) + 1; // 'constructor' 같은 폴더 이름도 숫자로
    t.first ||= u.at; t.last = u.at;
    return gain;
  }

  // Claude 작업(커밋·푸시·테스트) 보상. 반환: 화면용 { icon, text, coins?, sun?, water? }
  onWork(w) {
    const s = this.state, R = WORK_REWARD[w.kind], before = this.level;
    if (!R) return { icon: '', text: '' };
    this.day;
    if (R.coins) { s.coins += R.coins; s.lifetime.coins += R.coins; }
    this.earn('work', R.coins || 0);
    for (const k of ['sun', 'water']) if (R[k]) { s.res[k] += R[k]; s.lifetime[k] += R[k]; this.flowAdd(k, 'In', R[k]); this.noteIncome(k, R[k]); }
    s.lifetime[R.count] = (s.lifetime[R.count] || 0) + 1;
    const gain = R.coins ? `+🪙${R.coins}` : R.sun ? `+☀️${R.sun}` : `+💧${R.water}`;
    this.addLog('{icon} {project} {text} {gain}', { icon: R.icon, project: w.project, text: R.text, gain });
    this.noteLevel(before);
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
    workers = workers.filter((w) => !w.rest); // 일을 마치고 밖에서 쉬는 일꾼은 일하는 것으로 치지 않음
    // 시스템 시계가 뒤로 돌아가면 dt 가 음수 → 작물이 거꾸로 자라지 않게 0 으로
    const dt = Math.min(offlineCapOf(this.state), Math.max(0, (now - this.state.lastTick) / 1000));
    this.state.lastTick = now;
    this.meltSnowmen(now);
    this.thawIce(now);
    this.finishFrontier(now);
    this.crewOut = workers.length > 0;
    const L = this.state.lifetime;
    if (workers.length) {
      L.workSec = (L.workSec || 0) + dt;
      if (new Date(now).getHours() < 5) L.nightSec = (L.nightSec || 0) + dt;
      if (isLateHour(now)) this.addLateNight(now, dt);
      L.maxCrew = Math.max(L.maxCrew || 0, workers.length);
      const day = this.state.today?.day, cd = (this.state.crewDays ||= { n: 0, last: null }); // 🍭 일꾼 여럿이 함께 일한 날 (하루 한 번)
      if (workers.length >= SPECIAL_CREW && day && cd.last !== day) { cd.n += 1; cd.last = day; }
    }
    this.advance(dt, true, this.crewOut);
    this.farmWork(workers, now);
    this.flushFedLog();
    this.advanceMerchant(now);
    this.day; // 자정이 지났으면 어제 일기를 넘김
    // 이번에 해금한 업적: 서버가 화면에 알림으로 보냄
    this.unlocked = this.checkAchievements();
    if (this.rainingAt(now)) {
      const w = dt * this.rainWater;
      this.state.res.water += w;
      this.state.lifetime.water += w;
      this.flowAdd('water', 'In', w); this.noteIncome('water', w);
    }
    this.trendStep(now);
    this.runPrism(now, dt);
    this.runCloud(now, dt);
    this.applyCloudRain(now);
  }

  // ☁️ 구름이 밭에 닿아 비가 시작된 몫의 물을 창고에 넣음 (밤이 되거나 기계를 치워도 이미 생긴 구름의 비는 내림)
  applyCloudRain(now = Date.now()) {
    const s = this.state;
    if (!s.cloudRain?.length) return 0;
    let got = 0;
    s.cloudRain = s.cloudRain.filter((c) => { if (c.at > now) return true; got += c.water; return false; });
    if (got) { s.res.water += got; s.lifetime.water += got; this.flowAdd('water', 'In', got); }
    if (!s.cloudRain.length) delete s.cloudRain;
    return got;
  }
  // ☁️ 꼬마 구름 기계 한 걸음 (낮에만). 반환: 이번에 바꾼 { sun, water } 또는 null
  // 지금 구름 기계가 한 번에 바꿀 몫 (☀️CLOUD_SUN 묶음 수, 0 이면 쉬는 중)
  cloudPlan(now = Date.now()) {
    const s = this.state, k = Math.min(PRISM_STACK, s.decor.filter((d) => d.id === 'cloud-machine').length);
    if (nightHour(now) || !k || s.paused?.['cloud-machine'] || now - (s.convLast?.prism || 0) < CONV_OPPOSITE_COOLDOWN_MS || !this.trendSkew('sun')) return 0;
    const pending = (s.cloudRain || []).reduce((a, c) => a + c.water, 0); // 아직 비로 안 내린 물도 들어올 몫으로 침
    const r = s.res, gap = (PRISM_BAL * r.sun - r.water - pending) / (PRISM_BAL + cloudWater(k) / CLOUD_SUN); // 이만큼(☀️) 바꾸면 창고가 작물 비율이 됨
    return this.cloudBusy || prismSkew({ water: r.water + pending, sun: r.sun }, gap * PRISM_BAL) ? Math.max(0, Math.floor(gap * PRISM_RATE * k / CLOUD_SUN)) : 0; // 쏠림은 물 단위로 비교
  }
  runCloud(now = Date.now(), dt = PRISM_EVERY_S) {
    const s = this.state;
    if (nightHour(now) || !s.decor.some((d) => d.id === 'cloud-machine')) { this.cloudBusy = false; return null; }
    this.cloudT = (this.cloudT || 0) + dt;
    if (this.cloudT < PRISM_EVERY_S) return null;
    this.cloudT = 0;
    const r = s.res, n = this.cloudPlan(now);
    this.cloudBusy = n >= 1;
    if (n < 1) return null;
    const sun = n * CLOUD_SUN, water = Math.floor(n * cloudWater(this.convK('cloud')));
    r.sun -= sun;
    this.flowAdd('sun', 'Out', sun);
    (s.cloudRain ||= []).push({ water, at: now + CLOUD_RAIN_DELAY_MS }); // 물은 비가 시작될 때 (applyCloudRain)
    this.cloudLast = { at: now, water, sun, rainAt: now + CLOUD_RAIN_DELAY_MS };
    (s.convLast ||= {}).cloud = now;
    const acc = (s.cloudAcc ||= { water: 0, sun: 0, at: now }); // 일지는 한 시간에 한 줄
    acc.water += water; acc.sun += sun;
    if (now - acc.at >= 3600_000) { this.addLog('☁️ 꼬마 구름 기계가 햇빛 {s}을 물 {w}로 바꿨어요', { w: acc.water.toLocaleString(), s: acc.sun.toLocaleString() }); s.cloudAcc = { water: 0, sun: 0, at: now }; }
    return { sun, water };
  }

  // 🔆 햇빛 프리즘 한 걸음 (낮에만). 반환: 이번에 바꾼 { water, sun } 또는 null
  // 자연 수입 모으기 (변환으로 생긴 건 넣지 않음) → trendStep 이 1분마다 몇 시간 평균(분당)에 섞음
  noteIncome(k, v) {
    if (!(v > 0) || (k !== 'sun' && k !== 'water')) return;
    const b = (this.incomeBucket ||= { sun: 0, water: 0 });
    b[k] += v;
  }
  trendStep(now = Date.now()) {
    const s = this.state;
    if (!s.incomeAvg) { // 처음: 크기는 최근 1시간 수입, 비율은 지금까지 모은 햇빛·물 비율로 시작 (예전 저장도 바로 판단할 수 있게)
      const f = this.flowView(now), per = (f.sun.in + f.water.in) / Math.max(1, f.mins), L = s.lifetime, r = L.sun + L.water > 0 ? L.sun / (L.sun + L.water) : 1 / (1 + PRISM_BAL);
      s.incomeAvg = { sun: per * r, water: per * (1 - r), at: now };
    }
    const a = s.incomeAvg, min = (now - a.at) / 60_000;
    if (min < 1) return;
    const d = 0.5 ** (min / TREND_HALF_MIN), b = this.incomeBucket || { sun: 0, water: 0 };
    a.sun = a.sun * d + (b.sun / min) * (1 - d); a.water = a.water * d + (b.water / min) * (1 - d); a.at = now;
    this.incomeBucket = { sun: 0, water: 0 };
  }
  // 수입 흐름도 그쪽으로 쏠렸나: 'water' 면 물이 작물 비율보다 많이 들어오는 중
  trendSkew(side) {
    const a = this.state.incomeAvg;
    if (!a) return false;
    return side === 'water' ? a.water > PRISM_BAL * a.sun * (1 + TREND_MARGIN) : PRISM_BAL * a.sun > a.water * (1 + TREND_MARGIN);
  }
  // 🔆☁️ 장치 카드: 지금 일하는지, 쉬면 왜 쉬는지, 한 번에 얼마씩, '지금 맞추기'를 누르면 얼마를 바꾸는지
  converterView(kind, now = Date.now()) {
    const s = this.state, id = kind === 'prism' ? 'sun-prism' : 'cloud-machine', n = s.decor.filter((d) => d.id === id).length;
    if (!n) return null;
    const step = kind === 'prism' ? this.prismPlan(now) : this.cloudPlan(now), all = this.convertAll(kind);
    const other = kind === 'prism' ? s.convLast?.cloud : s.convLast?.prism, coolMs = Math.max(0, (other || 0) + CONV_OPPOSITE_COOLDOWN_MS - now);
    const soon = !this.trendSkew(kind === 'prism' ? 'water' : 'sun'); // 수입 흐름상 남는 자원이 곧 작물에 쓰일 상황 (지금 맞추기 전에 물어봄)
    const paused = !!s.paused?.[id];
    const why = step > 0 ? null : paused ? 'paused' : nightHour(now) ? 'night' : !this.convertAll(kind, true) ? 'balanced' : !all ? 'small' : coolMs > 0 ? 'cooldown' : soon ? 'trend' : 'small';
    const k = this.convK(kind), amt = (u) => (kind === 'prism' ? { from: Math.ceil(u * prismRatio(k)), to: u } : { from: u * CLOUD_SUN, to: Math.floor(u * cloudWater(k)) });
    const rate = (kk) => (kind === 'prism' ? { from: prismRatio(kk), to: 1 } : { from: CLOUD_SUN, to: cloudWater(kk) });
    return { n, k, paused, rate: rate(k), loss: convLoss(kind, k), next: k < PRISM_STACK ? { rate: rate(k + 1), loss: convLoss(kind, k + 1) } : null, on: step > 0, why, coolMin: Math.ceil(coolMs / 60_000), soon, step: step > 0 ? amt(step) : null, all: all && !nightHour(now) ? amt(all) : null };
  }
  // 지금 맞추기: 창고를 작물 비율까지 한 번에 바꿀 몫 (프리즘: 만들 ☀️, 구름: ☀️CLOUD_SUN 묶음 수). 수입 흐름·켜지는 기준·반대쪽 쉬는 시간·밤은 안 따짐 (사용자가 고름)
  // raw: 기준 없이 (1개만 어긋나도). 아니면 자동 작동과 같은 켜지는 기준(창고의 5%·최소 200)을 넘어야 함
  convertAll(kind, raw = false) {
    const s = this.state, r = s.res, k = this.convK(kind);
    if (kind === 'prism') {
      const q = prismRatio(k), gap = (r.water - PRISM_BAL * r.sun) / (1 + PRISM_BAL / q);
      return raw || prismSkew(r, gap) ? Math.max(0, Math.floor(gap / q)) : 0;
    }
    const pending = (s.cloudRain || []).reduce((a, c) => a + c.water, 0), gap = (PRISM_BAL * r.sun - r.water - pending) / (PRISM_BAL + cloudWater(k) / CLOUD_SUN);
    return raw || prismSkew({ water: r.water + pending, sun: r.sun }, gap * PRISM_BAL) ? Math.max(0, Math.floor(gap / CLOUD_SUN)) : 0;
  }
  convK(kind) { return Math.min(PRISM_STACK, this.state.decor.filter((d) => d.id === (kind === 'prism' ? 'sun-prism' : 'cloud-machine')).length); }
  convertNow(kind, now = Date.now()) {
    const s = this.state, r = s.res, id = kind === 'prism' ? 'sun-prism' : kind === 'cloud' ? 'cloud-machine' : null;
    if (!id || !s.decor.some((d) => d.id === id)) return fail(kind === 'prism' ? '햇빛 프리즘이 없어요' : '꼬마 구름 기계가 없어요');
    // 밤(19시~6시)엔 자동으로 바꾸지 않지만, 직접 누른 지금 맞추기는 언제든 (0.10.2)
    const u = this.convertAll(kind);
    if (u < 1) return fail(this.convertAll(kind, true) ? '조금 쏠린 건 바꾸지 않아요 — 창고의 5% 넘게 쏠리면 바꿀 수 있어요' : kind === 'prism' ? '바꿀 만큼 남는 물이 없어요' : '바꿀 만큼 남는 햇빛이 없어요');
    if (kind === 'prism') {
      const sun = u, water = Math.ceil(u * prismRatio(this.convK('prism')));
      r.water -= water; r.sun += sun; s.lifetime.sun += sun;
      this.flowAdd('water', 'Out', water); this.flowAdd('sun', 'In', sun);
      this.prismLast = { at: now, sun, water }; (s.convLast ||= {}).prism = now;
      this.addLog('🔆 햇빛 프리즘으로 물 {w}을 햇빛 {s}으로 바꿨어요', { w: water.toLocaleString(), s: sun.toLocaleString() });
      return { ok: true, from: water, to: sun };
    }
    const sun = u * CLOUD_SUN, water = Math.floor(u * cloudWater(this.convK('cloud')));
    r.sun -= sun; this.flowAdd('sun', 'Out', sun);
    (s.cloudRain ||= []).push({ water, at: now + CLOUD_RAIN_DELAY_MS });
    this.cloudLast = { at: now, water, sun, rainAt: now + CLOUD_RAIN_DELAY_MS }; (s.convLast ||= {}).cloud = now;
    this.addLog('☁️ 꼬마 구름 기계로 햇빛 {s}을 물 {w}로 바꿨어요', { w: water.toLocaleString(), s: sun.toLocaleString() });
    return { ok: true, from: sun, to: water };
  }
  // 지금 프리즘이 한 번에 만들 햇빛 (0 이면 쉬는 중: 밤 · 프리즘 없음 · 물이 남지 않음)
  prismPlan(now = Date.now()) {
    const s = this.state, k = Math.min(PRISM_STACK, s.decor.filter((d) => d.id === 'sun-prism').length);
    if (nightHour(now) || !k || s.paused?.['sun-prism'] || now - (s.convLast?.cloud || 0) < CONV_OPPOSITE_COOLDOWN_MS || !this.trendSkew('water')) return 0;
    const q = prismRatio(k), r = s.res, gap = (r.water - PRISM_BAL * r.sun) / (1 + PRISM_BAL / q); // 이만큼 바꾸면 창고가 작물 비율이 됨
    return this.prismBusy || prismSkew(r, gap) ? Math.max(0, Math.floor(gap * PRISM_RATE * k / q)) : 0;
  }
  runPrism(now = Date.now(), dt = PRISM_EVERY_S) {
    const s = this.state;
    if (nightHour(now) || !s.decor.some((d) => d.id === 'sun-prism')) { this.prismBusy = false; return null; }
    this.prismT = (this.prismT || 0) + dt;
    if (this.prismT < PRISM_EVERY_S) return null;
    this.prismT = 0;
    const r = s.res, sun = this.prismPlan(now);
    this.prismBusy = sun >= 1;
    if (sun < 1) return null;
    const water = Math.ceil(sun * prismRatio(this.convK('prism')));
    r.water -= water; r.sun += sun; s.lifetime.sun += sun;
    this.flowAdd('water', 'Out', water); this.flowAdd('sun', 'In', sun);
    this.prismLast = { at: now, sun, water };
    (s.convLast ||= {}).prism = now;
    const acc = (s.prismAcc ||= { water: 0, sun: 0, at: now }); // 일지는 한 시간에 한 줄
    acc.water += water; acc.sun += sun;
    if (now - acc.at >= 3600_000) { this.addLog('🔆 햇빛 프리즘이 물 {w}을 햇빛 {s}으로 바꿨어요', { w: acc.water.toLocaleString(), s: acc.sun.toLocaleString() }); s.prismAcc = { water: 0, sun: 0, at: now }; }
    return { water, sun };
  }

  // crewOut: 일꾼이 나와 있으면 밭일은 일꾼이 먼저 한다. 자동 장비는 일꾼이 맡지 않고 MACHINE_HELP_MS 넘게 기다린 칸만 거듦
  advance(dt, live, crewOut = false, now = Date.now()) {
    const s = this.state;
    const machines = !crewOut;
    // 칸마다 '할 일이 생긴 뒤 아무도 안 맡은 채 기다린 시각' (저장하지 않음 · 매번 새로 만들어 끝난 칸은 저절로 빠짐)
    const waitWas = this.machineWait || new Map(), wait = new Map();
    const taken = crewOut ? new Set([...this.jobs.values()].filter((j) => j.plot != null).map((j) => j.plot)) : null;
    const machineMay = (k, i) => {
      if (machines) return true;
      if (taken.has(i)) return false;
      const at = waitWas.get(k + i) ?? now;
      wait.set(k + i, at);
      return now - at >= MACHINE_HELP_MS;
    };
    const rate = this.plotRates(live, now);
    s.plots.forEach((p, i) => {
      if (!p.crop) return;
      p.progress = Math.min(CROP[p.crop].grow, p.progress + dt * rate[i]);
      if (p.progress >= CROP[p.crop].grow && s.upgrades.autoHarvest && machineMay('h', i)) {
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
        this.earn('ranch', n * COW_COINS);
        this.cowMilk = (this.cowMilk || 0) + n;
        this.cowStored = (this.cowStored || 0) + put;
        if (!live) this.addLog(put ? '🐄 소 목장에서 우유 {n}병 → 📦 창고' : '🐄 소 목장에서 우유 {n}번 → +{c}🪙', { n, c: n * COW_COINS });
        this.noteLevel(before);
      }
    }
    this.advanceGoldenEggs(dt, live);
    this.advanceStars(dt, live);
    this.advanceWild();
    this.advanceUnicorn();
    this.advanceEnvoy();
    this.advanceDig(dt, live);
    this.advanceBait(dt, live);
    this.advanceTraining(dt, live);
    this.advanceBead(dt, live);
    this.advanceFlea(dt, live);
    this.advanceWorkshops(dt, live);
    this.advancePets(dt, live);
    this.advanceOrders(dt, live);
    // 자동 파종기: 빈 밭을 매번 다시 시도 (수확 순간 자원이 모자라 비었던 칸도 나중에 채워짐)
    if (s.upgrades.autoPlant) s.plots.forEach((p, i) => { const c = !p.crop && this.pickCrop(i); if (c && machineMay('p', i)) this.plant(i, c, true, p.last); });
    this.machineWait = wait;
  }

  // 공방 (잼·치즈·빵): 창고에 재료가 있을 때만 일함 (재료가 없을 땐 시간을 쌓아 두지 않음).
  // 주문 게시판에 걸린 주문에 필요한 몫은 남기고 그보다 많은 것만 씀 (우유가 주문에 모이기 전에 치즈가 되지 않게)
  spared(wid, id) { return !!this.state.paused?.[`${wid}:${id}`]; } // 아껴 두기로 한 재료 (재료가 여럿인 공방에서 하나씩)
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
      const has = () => w.inputs.find((id) => !this.spared(wid, id) && (s.stock[id] || 0) > (need[id] || 0));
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
      this.earn('workshop', coins);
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
        coins: Math.round(ITEM[id].sell * w.mult), locked: !!(CROP[id] && CROP[id].level > lv), level: CROP[id]?.level || 1, spared: this.spared(wid, id),
      }));
      const paused = !!s.paused?.[wid] || inputs.every((x) => x.spared); // 재료를 모두 아껴 두면 공방이 멈춘 것
      const next = paused ? null : inputs.find((x) => !x.spared && x.have > x.keep); // advanceWorkshops 와 같은 규칙
      const c = this.crafted?.[wid];
      out[wid] = {
        shops, every: w.every, mult: w.mult, emoji: w.emoji, made: w.made, inputs, paused, stopped: !!s.paused?.[wid],
        working: next ? next.id : null, progress: next ? (this.craftAcc?.[wid] || 0) % 1 : 0,
        count: c?.made || 0, last: c?.last || 0,
      };
    }
    return out;
  }

  // 공방 잠깐 멈추기·다시 켜기: 멈춘 동안은 재료(우유 등)가 창고에 쌓임
  pauseWorkshop(id, on, input = null) {
    const s = this.state;
    if (!own(WORKSHOPS, id)) return fail('잘못된 요청');
    if (!s.decor.some((d) => d.id === id)) return fail('잘못된 요청');
    s.paused ||= {};
    const ins = WORKSHOPS[id].inputs, key = (x) => `${id}:${x}`;
    if (input != null) { // 재료 하나만 아껴 두기·다시 쓰기
      if (ins.length < 2 || !ins.includes(input)) return fail('잘못된 요청');
      if (on) s.paused[key(input)] = true; else delete s.paused[key(input)];
      return { ok: true };
    }
    if (on) s.paused[id] = true;
    else { delete s.paused[id]; if (ins.every((x) => s.paused[key(x)])) for (const x of ins) delete s.paused[key(x)]; } // 모두 아껴 둬서 멈췄던 공방은 모두 다시 씀
    return { ok: true };
  }

  // 🔆☁️ 햇빛 프리즘·꼬마 구름 기계 자동 바꾸기 멈추기·다시 켜기 (공방처럼, 종류별 — 여러 개 놓아도 그 종류 전부 함께).
  // 반대로 바꾸는 장치라 한쪽 자원을 모을 땐 그걸 써 버리는 쪽만 멈춤. 멈춘 동안에도 '지금 맞추기'는 직접 누르면 됨
  pauseConverter(kind, on) {
    const s = this.state, id = kind === 'prism' ? 'sun-prism' : kind === 'cloud' ? 'cloud-machine' : null;
    if (!id || !s.decor.some((d) => d.id === id)) return fail('잘못된 요청');
    s.paused ||= {};
    if (on) s.paused[id] = true; else delete s.paused[id];
    if (on) { if (kind === 'prism') this.prismBusy = false; else this.cloudBusy = false; }
    return { ok: true };
  }

  // 놓인 목장·닭장 모두의 속도 합 (건물마다 증축 레벨이 다름)
  // 같은 종류 모두 합친 속도 — 많으면 넘는 곳은 덜 일함 (crowdEff) · 자리에 따라 😣 답답 / 🌿 넉넉 (penMoods)
  decorSpeed(id, decor = this.state.decor) {
    const u = DECOR_UPGRADES[id], eff = this.crowdEffs(id, decor), mood = this.penMoods(decor);
    return decor.reduce((a, d) => a + (d.id === id ? u.speed(d.lv || 0) * eff.get(d.uid) * penMoodMult(mood.get(d.uid)) * this.careMult(d.uid) : 0), 0);
  }
  // 목장·닭장 uid → 'stress' | 'calm' | null (자리: 막힌 변 수 · 둘레 꾸민 칸). decor: 빼 보고 셀 때 다른 목록
  penMoods(decor = this.state.decor) {
    return penMoods(decor, { foot: footOf, ground: this.state.ground, fences: this.state.fences });
  }
  // uid → 일하는 몫 (0~1). 빠른 것(증축 레벨 높은 것)부터, 같으면 먼저 놓은 것부터 기준 안에
  // 🐄🐔 일꾼이 돌본 지 TEND_MIN 분 안이면 ×TEND_BOOST
  careMult(uid, now = Date.now()) { return (this.tended.get(uid) || 0) > now ? TEND_BOOST : 1; }
  crowdEffs(id, decor = this.state.decor) {
    const lv = this.level;
    const list = decor.filter((d) => d.id === id).sort((a, b) => (b.lv || 0) - (a.lv || 0) || a.uid - b.uid);
    return new Map(list.map((d, k) => [d.uid, crowdEff(k, lv)]));
  }
  // 🪄 답답함 한 번에 풀기 (간격 띄우기): 화면이 꾸미기 규칙으로 세운 계획(penSpreadPlan)을 받아 한꺼번에 — 옮길 것 moves [{ uid, i, j }], 보관함에 넣을 것 store [uid].
  // 서버는 모두 있는 목장·닭장인지, 다 옮긴 뒤 서로·다른 장식과 겹치지 않는지 다시 보고, 하나라도 안 되면 아무것도 바꾸지 않음.
  // dry: 바꾸지 않고 전후 시간당 🥛 우유·🧪 비료와 답답한 수만. 바꾸면 ↩ 한 번 되돌리기(penUndo, 메모리에만 — 다시 켜면 사라짐)
  penSpread({ moves, store, dry } = {}) {
    const s = this.state, mv = new Map(), st = new Set();
    if (!Array.isArray(moves) || !Array.isArray(store) || moves.length + store.length > 500) return fail('잘못된 요청');
    for (const m of moves) {
      const d = this.decorByUid(m?.uid);
      if (!d || !PEN_KINDS.includes(d.id) || mv.has(d.uid) || !Number.isInteger(m.i) || !Number.isInteger(m.j)) return fail('잘못된 요청');
      mv.set(d.uid, m);
    }
    for (const uid of store) {
      const d = this.decorByUid(uid);
      if (!d || !PEN_KINDS.includes(d.id) || mv.has(uid) || st.has(uid)) return fail('잘못된 요청');
      st.add(uid);
    }
    if (!mv.size && !st.size) return fail('답답한 목장·닭장이 없어요');
    const keep = s.decor, after = keep.filter((d) => !st.has(d.uid)).map((d) => (mv.has(d.uid) ? { ...d, i: mv.get(d.uid).i, j: mv.get(d.uid).j } : d));
    s.decor = after; // 다 옮긴 배치에서 하나씩 겹침 확인
    const bad = [...mv.values()].some((m) => { const d = after.find((x) => x.uid === m.uid), n = footOf(d.id); return !this.freeTile(m.i, m.j, d.uid, n, d.id) || this.spotProblem(d.id, m.i, m.j, n); });
    s.decor = keep;
    if (bad) return fail('그사이 배치가 바뀌었어요 — 다시 눌러 주세요');
    const rate = (decor) => ({ milk: Math.round((this.decorSpeed('cow-pen', decor) * 3600) / COW_EVERY_S), fert: Math.round((this.decorSpeed('chicken-coop', decor) * 3600) / COOP_FERT_EVERY_S) });
    const stressN = (decor) => [...this.penMoods(decor).values()].filter((v) => v === 'stress').length;
    const kinds = (set, id) => keep.filter((d) => set.has(d.uid) && d.id === id).length;
    const info = { moved: mv.size, stored: st.size, storedPens: kinds(st, 'cow-pen'), storedCoops: kinds(st, 'chicken-coop'),
      before: rate(keep), after: rate(after), stressBefore: stressN(keep), stressAfter: stressN(after) };
    if (dry) return { ok: true, dry: true, ...info };
    this.penUndo = { moves: [...mv.values()].map((m) => { const d = this.decorByUid(m.uid); return { uid: d.uid, i: d.i, j: d.j, ni: m.i, nj: m.j }; }),
      stored: keep.filter((d) => st.has(d.uid)).map((d) => ({ ...d })) };
    for (const m of mv.values()) Object.assign(this.decorByUid(m.uid), { i: m.i, j: m.j });
    for (const uid of st) this.storeDecor(uid);
    this.penUndo.layout = new Set(s.decor.map((d) => `${d.uid},${d.i},${d.j}`)); // 되돌릴 때: 이 뒤에 새로 놓거나 옮긴 것만 막는 것으로 침 (예전부터 겹쳐 있던 건 그대로)
    return { ok: true, ...info };
  }
  // ↩ 한 번에 풀기 되돌리기: 옮긴 건 원래 자리로, 보관함에 넣은 건 원래 자리에 (증축 레벨도 그대로). 그사이 그 자리가 바뀌었으면 못 함
  undoPenSpread() {
    const s = this.state, u = this.penUndo;
    if (!u) return fail('되돌릴 게 없어요');
    const moved = u.moves.map((m) => [this.decorByUid(m.uid), m]);
    const inv = {};
    for (const d of u.stored) inv[d.id] = (inv[d.id] || 0) + 1;
    if (moved.some(([d, m]) => !d || d.i !== m.ni || d.j !== m.nj) || Object.entries(inv).some(([id, n]) => (s.inventory[id] || 0) < n) || u.stored.some((d) => this.decorByUid(d.uid))) {
      this.penUndo = null;
      return fail('그사이 배치가 바뀌어 되돌릴 수 없어요');
    }
    // 원래 자리에 그 뒤로 새로 놓거나 옮겨 온 장식이 있으면 못 함 (한 번에 풀기 전부터 겹쳐 있던 건 그대로 둠 — 예전 저장)
    const fresh = s.decor.filter((d) => !u.layout.has(`${d.uid},${d.i},${d.j}`));
    const over = (a, b) => { const na = footOf(a.id), nb = footOf(b.id); return a.i < b.i + nb && b.i < a.i + na && a.j < b.j + nb && b.j < a.j + na; };
    if ([...u.moves.map((m) => ({ ...this.decorByUid(m.uid), i: m.i, j: m.j })), ...u.stored].some((r) => fresh.some((f) => f.uid !== r.uid && over(r, f)))) {
      this.penUndo = null;
      return fail('그사이 배치가 바뀌어 되돌릴 수 없어요');
    }
    for (const [d, m] of moved) Object.assign(d, { i: m.i, j: m.j });
    for (const d of u.stored) {
      s.decor.push({ ...d });
      s.inventory[d.id] -= 1;
      const lvs = s.storedLv?.[d.id];
      if (d.lv && lvs) { const k = lvs.indexOf(d.lv); if (k >= 0) lvs.splice(k, 1); if (!lvs.length) delete s.storedLv[d.id]; }
      this.returnPet(d, d.uid);
    }
    this.penUndo = null;
    return { ok: true, n: u.moves.length + u.stored.length };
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

  // 🔨 같은 종류(소 목장·닭장)를 맵에 놓인 것 모두 한 단계씩: 레벨이 낮은 것부터, 코인이 되는 데까지 (보관함 것은 그대로)
  upgradeDecorAll(id) {
    const s = this.state, u = DECOR_UPGRADES[id];
    if (!u) return fail('잘못된 요청');
    const list = s.decor.filter((d) => d.id === id).sort((a, b) => (a.lv || 0) - (b.lv || 0));
    if (!list.length) return fail('잘못된 요청');
    let n = 0, spent = 0;
    for (const d of list) {
      const lv = d.lv || 0, cost = u.cost(lv);
      if (s.coins < cost) break; // 낮은 레벨부터라 뒤로 갈수록 비쌈 → 여기서 멈춤
      s.coins -= cost; spent += cost;
      d.lv = lv + 1; n++;
    }
    if (!n) return fail('🪙 코인이 부족해요');
    this.addLog('🔨 {name} {n}곳을 한 단계씩 증축했어요', { name: DECOR_BY_ID[id].name, n });
    return { ok: true, n, all: n === list.length, spent };
  }

  // ---- 창고 재고 ----
  get stockCap() {
    const s = this.state;
    if (!s.buildings.barn) return 0;
    return stockCapAt(s.upgrades.barn || 0);
  }
  // 🍷 포도주 저장고: 특등급 작물을 창고 한도와 따로 보관하는 칸 수 (없으면 0 — 특등급도 창고에 같이)
  get cellarCap() { return this.stockCap ? Math.round(this.stockCap * CELLAR_SHARE * seasonStack(this.decorCount('wine-cellar'))) : 0; } // 🍷 n 채: 30% → 51% → 63% → 72% → 78%
  get stockTotal() { // 창고에 쌓인 개수 (저장고가 있으면 특등급은 빼고)
    const cel = this.cellarCap > 0;
    return Object.entries(this.state.stock).reduce((a, [id, n]) => a + (cel && isPremiumId(id) ? 0 : n), 0);
  }
  get cellarTotal() { return Object.entries(this.state.stock).reduce((a, [id, n]) => a + (isPremiumId(id) ? n : 0), 0); }
  // 작물·우유 n 개를 창고에 넣고 넣은 개수를 돌려줌 (자리가 없으면 0) — 🍷 저장고가 있으면 특등급은 저장고 자리에
  storeCrop(id, n = 1) {
    const cel = this.cellarCap > 0 && isPremiumId(id);
    const put = Math.max(0, Math.min(n, cel ? this.cellarCap - this.cellarTotal : this.stockCap - this.stockTotal));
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
      coins += this.itemPay(id) * k; sold += k;
      s.stock[id] = have - k;
      if (!s.stock[id]) delete s.stock[id];
    }
    if (!sold) return fail(keep ? '주문·공방 몫을 남기면 팔 게 없어요' : '팔 물건이 없어요');
    s.coins += coins;
    this.addLog(crop ? '📦 창고에서 {emoji} {name} {n}개 판매 +{coins}🪙' : '📦 창고에서 {n}개 판매 +{coins}🪙', { emoji: crop ? ITEM[crop].emoji : '', name: crop ? ITEM[crop].name : '', n: sold, coins });
    return { ok: true, coins, count: sold };
  }

  // ---- 주문 게시판 ----
  get hasGoddess() {
    return this.state.decor.some((d) => d.id === 'goddess-statue');
  }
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
  // 🤝 단골: 그 이웃의 하트·보상 덤
  regularOf(name) { const n = this.state.regulars?.[name] || 0, h = regularHearts(n); return { n, hearts: h, bonus: REGULAR_BONUS[h], next: REGULAR_STEPS[h] ?? null }; }
  // 이 주문의 보상 배율 (펫·대목 카드 × 단골)
  orderMultOf(o) { return (1 + this.orderBonus) * (1 + this.regularOf(o.from).bonus) * this.horseOf(o); }
  // 🐴 말 배달: 하트 5개 조랑말이 있으면 하루 첫 (보통) 주문의 보상 2배. 특급·특등급 주문은 원래 보상 그대로고 오늘 몫도 안 씀 (state.rideDay 마지막으로 배달한 날)
  horseOf(o) { return !o.special && !o.gourmet && this.state.rideDay !== localDay() && this.hasSkilledPet('pony') ? boosted(PONY_ORDER, this.petBoost('pony')) : 1; }
  get normalOrders() { return this.state.orders.filter((o) => !o.special && !o.gourmet); }
  // 🎪 특급 주문을 낼 수 있는 단골
  specialPeople() { return ORDER_FROM.filter((n) => this.regularOf(n).hearts >= SPECIAL_HEARTS); }
  // 🎪 특급 주문: 열린 작물 중 가장 늦게 열린 것 + 위쪽 작물 하나(+목장이 있으면 우유) · 양은 요즘 ☀️+💧 수입 SPECIAL_RES_H 시간어치(기록이 없으면 창고의 12~20%, 창고의 40%까지) · 기한 12~24시간 · 보상 ×SPECIAL_MULT
  // opts.from: 🛏️ 손님 주문 — 그 이웃이, opts.life 시간 기한으로
  makeSpecial(rand = Math.random, opts = {}) {
    const s = this.state, lv = this.level, who = opts.from ? [opts.from] : this.specialPeople();
    if (!who.length) return null;
    const open = CROPS.filter((c) => c.level <= lv && !c.golden), top = open.at(-1);
    const rest = open.slice(-4, -1), picked = [top];
    if (rest.length) picked.push(rest[Math.floor(rand() * rest.length)]);
    const milk = GOODS.filter((g) => s.decor.some((d) => d.id === g.from));
    if (milk.length && rand() < 0.5) picked.push(milk[0]);
    const kinds = picked.length, cap = this.stockCap || STOCK_PER_LV, life = opts.life || SPECIAL_LIFE_H[0] + rand() * (SPECIAL_LIFE_H[1] - SPECIAL_LIFE_H[0]);
    const inc = s.incomeAvg ? (s.incomeAvg.sun || 0) + (s.incomeAvg.water || 0) : 0;
    const budget = inc > 0 ? inc * 60 * SPECIAL_RES_H * (0.8 + rand() * 0.4) : 0; // 씨앗값으로 쓸 ☀️+💧
    const units = Math.max(10, Math.round(cap * (0.12 + rand() * 0.08)));
    const made = (c) => (c.from === 'cow-pen' ? this.milkOrderCap(GOODS_SPECIAL_H) : Infinity);
    const items = {};
    let value = 0;
    for (const c of picked) {
      const seed = c.cost ? c.cost.water + c.cost.sun : 0;
      const want = budget ? (seed ? budget / kinds / seed : (budget / kinds) * SPECIAL_COIN_PER_RES / c.sell) : (units / kinds) * Math.min(1, Math.sqrt(40 / c.sell));
      const n = Math.max(3, Math.min(Math.round(cap * 0.4), made(c), this.growDemand(c, life * 60 * 0.5, kinds), Math.round(want)));
      items[c.id] = n; value += n * c.sell;
    }
    const coins = Math.round((value * this.orderMult * SPECIAL_MULT) / 10) * 10, fert = orderFert(coins, units, 6, 4);
    return { id: s.nextOrder++, from: who[Math.floor(rand() * who.length)], items, coins, fert, expires: Date.now() + life * 3600_000, kind: 'coins', special: true };
  }
  // 새 주문: 지금 키울 수 있는 작물 1~3가지, 창고 한도의 8~20% 쯤 (밭에서 20분 동안 키울 수 있는 양까지). 싼 작물일수록 많이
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
    // 우유처럼 목장에서 천천히 나오는 물건은 목장 1시간 생산량까지만 (작물처럼 창고 크기로 정하면 못 채움 · 여러 주문에 겹쳐도 기한 안에)
    const madeCap = (c) => (c.from === 'cow-pen' ? this.milkOrderCap(GOODS_ORDER_H) : Infinity);
    const items = {};
    let value = 0;
    picked.forEach((c) => {
      const boost = this.orderBoost(c); // 🏡🌊 온실·물레방아로 늘어난 만큼 개수도(→ 보상도) 늘림 · 창고 30% 한도는 그대로
      const n = Math.max(3, Math.min(Math.round(this.stockCap * 0.3), madeCap(c), Math.round(this.growDemand(c, DEMAND_GROW_MIN, kinds) * boost), Math.round((units / kinds) * Math.min(1, Math.sqrt(40 / c.sell)) * boost)));
      items[c.id] = n;
      value += n * c.sell;
    });
    const coins = Math.round((value * this.orderMult) / 10) * 10;
    const fert = rand() < 0.3 ? orderFert(coins, units, 8, 2) : 0;
    const who = ORDER_FROM[Math.floor(rand() * ORDER_FROM.length)];
    // 보상 종류: 무작위 (모자란 자원은 더 잘 나옴). 코인이 아니면 코인·비료 값만큼 그 자원으로
    const opts = this.rewardOptions(coins + fert * REWARD_PER.fert), W = opts.map((o) => (o.lack ? ORDER_LACK_WEIGHT : 1));
    let u = rand() * W.reduce((a, b) => a + b, 0), k = 0;
    while (k < opts.length - 1 && (u -= W[k]) >= 0) k++;
    const kind = opts[k].id;
    return { id: s.nextOrder++, from: who, items, coins, fert, expires: Date.now() + life * 3600_000, kind, ...(kind === 'coins' ? {} : { amount: opts[k].amount }) };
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
    const next = levelNeedBase(this.level + 1); // 비용은 수입 잣대(1.5배 곡선)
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
  // 작물 판매값: 제철이면 SEASON_MULT 배
  inSeason(id, now = Date.now()) { return !!SEASON_CROPS[this.seasonAt(now)]?.includes(id); }
  // 📉 시세를 친 판매값 (농장 레벨·판매 코인 모두 이 값)
  cropSell(id, now = Date.now()) { const v = this.cropSellRaw(id, now), m = this.marketFactor(id, now); return m < 1 ? Math.max(1, Math.round(v * m)) : v; }
  cropSellRaw(id, now = Date.now()) { const c = CROP[id], v = this.inSeason(id, now) ? Math.round(c.sell * SEASON_MULT) : c.sell; const rs = relicFxOf(this.state?.dig?.got, this.state?.dig?.gold).sell, r = rs ? Math.round(v * (1 + rs)) : v; return this.buffOn('sell', now) ? Math.round(r * (1 + BUFF_FX.sell)) : r; } // 💰 장터 대목 · ⛏️ 유물
  // 📉 시장에 풀린 양을 지금 시각까지 줄인 것 — { g: { 작물: 코인 }, total }
  marketNow(now = Date.now()) {
    const m = this.state.market, d = m?.at ? 0.5 ** (Math.max(0, now - m.at) / (MARKET_HALF_H * 3600e3)) : 1;
    const g = {}; let total = 0;
    for (const [id, v] of Object.entries(m?.g || {})) { g[id] = v * d; total += g[id]; }
    return { g, total };
  }
  // 📉 그 작물 값 배수 (Lv.MARKET_LEVEL 아래·황금열매는 늘 1)
  marketFactor(id, now = Date.now()) {
    if (!CROP[id] || CROP[id].golden || this.level < MARKET_LEVEL) return 1;
    return marketMul(this.marketShare(id, now));
  }
  // 📉 그 작물이 시장에서 차지하는 몫 (0~1)
  marketShare(id, now = Date.now()) {
    const { g, total } = this.marketNow(now);
    return (g[id] || 0) / (total + (this.state.plots?.length || 0) * MARKET_BASE);
  }
  // 📉 거둔 작물 n 개를 시장에 (레벨과 상관없이 늘 셈 — Lv.MARKET_LEVEL 이 되는 순간부터 그동안의 몫으로)
  marketAdd(id, n = 1, now = Date.now()) {
    const c = CROP[id];
    if (!c || c.golden || !(n > 0)) return;
    const { g } = this.marketNow(now), low = new Set(this.state.market?.low || []);
    g[id] = (g[id] || 0) + c.sell * n;
    for (const k of Object.keys(g)) if (g[k] < 1) delete g[k];
    this.state.market = { at: now, g };
    // 📉 값이 처음 내려가기 시작하면 일지에 한 줄 (제값으로 돌아온 작물은 목록에서 빼 두어 다음에 또 알림)
    for (const k of [...low]) if (this.marketFactor(k, now) >= 1) low.delete(k);
    const f = this.marketFactor(id, now);
    if (f < 1 && !low.has(id)) {
      low.add(id);
      this.addLog('📉 {emoji} {name} — 시장에 넘쳐 제값의 {p}%에 팔려요 · 다른 작물을 섞어 심으면 몇 시간에 걸쳐 돌아와요', { emoji: c.emoji, name: c.name, p: Math.round(f * 100) });
    }
    if (low.size) this.state.market.low = [...low];
  }
  // 작물을 팔아 실제로 받는 코인 = cropSell × 🏠 농가 3단계 보너스. 레벨(lifetime.coins)은 cropSell 로 셈
  cropPay(id, now = Date.now()) {
    const v = this.cropSell(id, now);
    return (this.state?.houseTier || 1) >= HOUSE_SELL_TIER ? Math.round(v * (1 + HOUSE_SELL_BONUS)) : v;
  }
  // ✨ 특등급 작물을 팔아 받는 코인 (그 작물 판매 코인 × PREMIUM_MULT — 제철·대목·농가 3단계도 같이)
  premiumPay(cropId, now = Date.now()) { return this.cropPay(cropId, now) * PREMIUM_MULT; }
  hasDecor(id) { return this.state.decor.some((d) => d.id === id); }
  // 🌸 특등급으로 키울 때 더 드는 자원 배수 (벚꽃 찻집이 있으면 줄어듦)
  decorCount(id) { return this.state.decor.filter((d) => d.id === id).length; }
  get premiumCost() { const g = seasonStack(this.decorCount('sakura-teahouse')); return Math.round((PREMIUM_COST - (PREMIUM_COST - TEAHOUSE_PREMIUM_COST) * g) * 10) / 10; } // 🌸 찻집 n 채: 10 → 8 → 6.6 → 5.8 → 5.2 → 4.8
  // 창고 물건 하나 판매 코인
  itemPay(id, now = Date.now()) { const it = ITEM[id]; return it?.premium ? this.premiumPay(it.premium, now) : CROP[id] ? this.cropPay(id, now) : it?.sell || 0; }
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
  // 🎫 계절 티켓 한 장: 우물 없이도 SEASON_WISH_MS 동안 그 계절. 이미 그 계절을 빌어 둔 중이면 그만큼 늘림
  useSeasonTicket(season, now = Date.now()) {
    const s = this.state, w = s.seasonWish, on = w && now < w.until;
    if (!SEASONS.includes(season)) return fail('잘못된 계절');
    if (!(s.seasonTickets > 0)) return fail('🎫 계절 티켓이 없어요');
    if (!on && this.seasonAt(now) === season) return fail('지금이 그 계절이에요');
    s.seasonTickets -= 1;
    s.seasonWish = on && w.season === season ? { season, until: w.until + SEASON_WISH_MS } : { season, until: now + SEASON_WISH_MS };
    this.addLog({ spring: '🎫 계절 티켓을 썼더니 봄이 왔어요 (1시간)', summer: '🎫 계절 티켓을 썼더니 여름이 왔어요 (1시간)', autumn: '🎫 계절 티켓을 썼더니 가을이 왔어요 (1시간)', winter: '🎫 계절 티켓을 썼더니 겨울이 왔어요 (1시간)' }[season]);
    return { ok: true, left: s.seasonTickets, until: s.seasonWish.until };
  }
  // 눈사람 만들기 (화면이 밭·건물·길·물을 이미 걸러서 보냄 — 서버는 범위·장식·다른 눈사람과 겹침만 확인)
  // 🐟 얼음 낚시터에서 낚아 양동이에 넣은 물고기 (화면이 뽑아 알려 줌 — 고양이가 가로챈 건 안 옴).
  // 겨울 · 얼음 낚시터가 있을 때만, 낚시터 하나는 아무리 빨라도 14초에 한 번 낚으니 낚시터 수만큼만 받음 (1분 창)
  fishCatch(kind, now = Date.now()) {
    const s = this.state, k = FISH_BY_ID[kind], before = this.level;
    if (!k) return fail('없는 물고기예요');
    if (this.seasonAt(now) !== 'winter') return fail('얼음 낚시는 겨울에만 해요');
    const spots = s.decor.filter((d) => d.id === 'ice-fishing').length;
    if (!spots) return fail('얼음 낚시터가 없어요');
    this.fishTimes = (this.fishTimes || []).filter((t) => now - t < 60_000);
    if (this.fishTimes.length >= spots * 5) return fail('물고기가 너무 빨리 낚였어요');
    this.fishTimes.push(now);
    const { first, seen } = this.noteFish(k, now);
    if (k.coins) { s.coins += k.coins; s.lifetime.coins += k.coins; } // 🥫 깡통 속 동전
    this.earn('etc', k.coins || 0);
    this.noteLevel(before);
    return { ok: true, kind: k.id, first, seen, n: s.fishCount[k.id], coins: k.coins || 0 };
  }
  // 도감에 적고 펫 먹이통에 넣음 (일꾼이 낚은 것 · 손으로 낚은 것 모두)
  noteFish(k, now = Date.now()) {
    const s = this.state, first = !s.fishSeen[k.id];
    if (first) s.fishSeen[k.id] = now;
    s.fishCount[k.id] = (s.fishCount[k.id] || 0) + 1;
    if (FISH_FOOD.has(k.id)) this.expBag.fish = (this.expBag.fish || 0) + 1; // 🐟 펫 먹이통
    const seen = Object.keys(s.fishSeen).length;
    if (first) this.addLog('🐟 새 물고기: {name} (도감 {n}/{all})', { name: k.name, n: seen, all: FISH_KINDS.length });
    return { first, seen };
  }
  // 🎣 손으로 하는 낚시 (public/fish-board.js): 낚시터나 얼음 낚시터에서. 미끼는 Claude 가 일하는 동안(boosted) 모이고, 걸린 물고기를 낚거나 놓칠 때 하나씩 씀
  get baitBox() { return (this.state.fishing ||= { bait: BAIT.start, acc: 0, got: 0 }); }
  get fishSpot() { return this.state.decor.some((d) => d.id === 'fishing-pier' || d.id === 'ice-fishing'); }
  advanceBait(dt, live) {
    if (!this.fishSpot) return;
    const f = this.baitBox;
    if (f.bait >= BAIT.max) { f.acc = Math.min(f.acc, BAIT.every); return; }
    if (live && this.boosted) f.acc += dt;
    while (f.acc >= BAIT.every && f.bait < BAIT.max) { f.acc -= BAIT.every; f.bait++; f.got++; if (f.bait === BAIT.round) this.addLog('🎣 Claude 가 일하는 동안 미끼가 {n}개 모였어요', { n: f.bait }); }
  }
  fishingView() {
    const f = this.state.fishing, on = this.fishSpot;
    return { on, bait: f ? f.bait : on ? BAIT.start : 0, got: f?.got || 0, max: BAIT.max, round: BAIT.round, every: BAIT.every, left: on && f && f.bait < BAIT.max ? Math.max(0, Math.round(BAIT.every - f.acc)) : null, big: { ...this.state.fishBig }, lord: this.lordView() };
  }
  // 👑 물의 주인: LORD.need 마리를 직접 낚으면 지금 계절의 주인이 나타나 잡힐 때까지 기다림 (계절이 바뀌면 그 계절 주인이 대신 기다림)
  lordView(now = Date.now()) {
    const L = this.state.lord, n = Math.min(LORD.need, L?.n || 0);
    return { kind: lordOf(this.seasonAt(now)).id, n, need: LORD.need, ready: n >= LORD.need, got: { ...L?.got }, met: { ...L?.met } };
  }
  lordLand(k, cm, now) {
    const s = this.state, f = this.baitBox; if (!this.lordView(now).ready || this.seasonAt(now) !== k.season) return fail('없는 물고기예요');
    f.bait--; const L = s.lord, was = (s.fishBig ||= {})[k.id] || 0, big = Math.round(cm * 10) / 10, first = !L.got?.[k.id]; L.n = 0; (L.got ||= {})[k.id] = (L.got[k.id] || 0) + 1;
    if (big > was) { s.fishBig[k.id] = big; (s.fishDay ||= {})[k.id] = now; }
    const gift = first ? woodFishId(k.season) : null; if (gift) s.inventory[gift] = (s.inventory[gift] || 0) + 1; else f.bait += LORD.gift; // 미끼 상자가 꽉 차 있어도 버리지 않음
    this.addLog(gift ? '👑 {name|을} 낚았다 놓아줬어요 ({cm}cm) — {gift|을} 두고 갔어요' : '👑 {name|을} 낚았다 놓아줬어요 ({cm}cm) — 미끼 {n}개를 두고 갔어요', { name: k.name, cm: big, gift: `${k.name} 목어`, n: LORD.gift });
    const saved = this.saveBait(), envoy = this.advanceEnvoy(now) || undefined;
    return { ok: true, saved, envoy, kind: k.id, first, was, record: big > was, big: s.fishBig[k.id], n: L.got[k.id], bait: f.bait, gift, lords: Object.keys(L.got).length };
  }
  lordMet() { const v = this.lordView(); if (v.ready) (this.state.lord.met ||= {})[v.kind] = true; return { ok: true }; }
  fishLose() {
    if (!this.fishSpot) return fail('낚시터가 없어요');
    const f = this.baitBox;
    if (!(f.bait >= 1)) return fail('미끼를 다 썼어요');
    f.bait--; const saved = this.saveBait();
    return { ok: true, bait: f.bait, saved };
  }
  fishLand(kind, cm, now = Date.now()) {
    const s = this.state, k = kindOf(kind), before = this.level;
    if (!k || !(cm >= k.cm[0] && cm <= k.cm[1])) return fail('없는 물고기예요');
    if (!this.fishSpot) return fail('낚시터가 없어요');
    const f = this.baitBox;
    if (!(f.bait >= 1)) return fail('미끼를 다 썼어요');
    if (k.lord) return this.lordLand(k, cm, now);
    f.bait--; const L = (s.lord ||= { n: 0, got: {} }), wait = L.n < LORD.need; if (wait) L.n++;
    const { first, seen } = this.noteFish(FISH_BY_ID[kind], now), was = (s.fishBig ||= {})[kind] || 0, big = Math.round(cm * 10) / 10;
    if (big > was) { s.fishBig[kind] = big; (s.fishDay ||= {})[kind] = now; }
    this.noteLevel(before); const saved = this.saveBait();
    return { ok: true, saved, kind, first, seen, all: FISH_KINDS.length, was, record: big > was, big: s.fishBig[kind], n: s.fishCount[kind], bait: f.bait, lord: wait && L.n >= LORD.need };
  }
  // 🖌️ 어탁 뜨기: 그 종류에서 가장 큰 기록으로. 처음이면 꾸미기 하나, 이미 있으면 걸려 있는 어탁이 새 기록으로 바뀜
  fishPrint(kind, now = Date.now()) {
    const s = this.state, k = kindOf(kind), cm = k && s.fishBig?.[kind];
    if (!cm) return fail('직접 낚은 물고기만 어탁을 뜰 수 있어요');
    const P = (s.prints ||= {}), was = P[kind]?.cm || 0, id = printId(kind);
    if (cm <= was) return fail('이미 뜬 어탁이에요');
    P[kind] = { cm, at: s.fishDay?.[kind] || now };
    const hung = s.decor.some((d) => d.id === id);
    if (!hung && !(s.inventory[id] > 0)) s.inventory[id] = 1;
    this.addLog(was ? '🖌️ {name} 어탁을 새로 떴어요: {a}cm → {b}cm' : '🖌️ {name} 어탁을 떴어요: {b}cm', { name: k.name, a: was, b: cm });
    return { ok: true, kind, cm, was, at: P[kind].at, hung };
  }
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
  // 🎣 얼음 낚시터는 겨울엔 언 물(물길 · 열린 호수) 위에 놓을 수 있음. 겨울이 끝나면 물 위 낚시터는 꾸미기 창고로 (땅 위 낚시터는 그대로)
  iceTiles(i, j, n) {
    const g = this.state.ground || {};
    let k = 0;
    for (let a = i; a < i + n; a++) for (let c = j; c < j + n; c++) if (isLake(a, c) || g[`${a},${c}`] === 'water') k++;
    return k;
  }
  // 놓을 자리에 따로 정한 조건 (못 놓는 이유, 괜찮으면 '') — 다른 장식은 화면이 걸러 보냄 (예전 그대로)
  // · 🦢 백조 보트 선착장은 물길·호수와 맞닿은 칸에만 (보트를 띄울 물이 있어야 함)
  // · 🎣 얼음 낚시터는 겨울에 꽁꽁 언 물 위(네 칸 모두 물길·호수)에만
  spotProblem(id, i, j, n, now = Date.now()) {
    if (id === 'swan-dock') return dockWaterNear(this.state.ground || {}, i, j) ? '' : DOCK_NEEDS_WATER;
    if (id === 'fishing-pier') return pierWaterNear(this.state.ground || {}, i, j, n) ? '' : PIER_NEEDS_WATER;
    if (id !== 'ice-fishing') return '';
    if (this.seasonAt(now) !== 'winter') return '얼음 낚시터는 물이 꽁꽁 언 겨울에만 놓을 수 있어요';
    const k = this.iceTiles(i, j, n);
    if (k === n * n) return '';
    return k ? '물과 땅 경계엔 놓을 수 없어요 — 네 칸 모두 얼음 위로' : '얼음 낚시터는 꽁꽁 언 물길·호수 위에만 놓을 수 있어요';
  }
  thawIce(now = Date.now()) {
    const s = this.state;
    if (this.seasonAt(now) === 'winter') return;
    const thawed = s.decor.filter((d) => d.id === 'ice-fishing' && this.iceTiles(d.i, d.j, footOf(d.id)));
    if (!thawed.length) return;
    for (const d of thawed) { s.decor.splice(s.decor.indexOf(d), 1); s.inventory[d.id] = (s.inventory[d.id] || 0) + 1; }
    this.addLog('🎣 얼음이 녹아서 물 위 얼음 낚시터를 꾸미기 창고에 넣어 뒀어요');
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
      tickets: this.state.seasonTickets || 0,
      naturalSeason: seasonOfDate(new Date(now)),
      weather: w && now < w.until ? w.weather : null,
      leftMs: w ? Math.max(0, w.until - now) : 0,
      cost: this.wishCost,
      natural: isRaining(now) ? 'rain' : 'clear',
    };
  }

  // ---- 🌳 세계수 카드 ----
  buffOn(k, now = Date.now()) { return (this.state.buffs?.[k] || 0) > now; }
  // 🗺️ 보물지도가 나올 때: 발굴지를 지었거나 레벨 MAP_LV 부터 (세계수 카드·떠돌이 상인). 발굴지가 없으면 모아 두기만 하고, 별은 처음 하는 사람 몫(대개 ★1)으로
  get mapsOut() { return this.hasDigSite || this.level >= MAP_LV; }
  luckyStar(rand = Math.random) { return this.hasDigSite ? 3 : rollStar(this.state.expBest, rand); }
  get hasDigSite() { return this.state.decor.some((d) => d.id === 'dig-site'); }
  get hasWorldTree() { return this.state.decor.some((d) => d.id === 'world-tree'); }
  get treeCardGapS() { return TREE_CARD_GAP_S * (this.hasSkilledPet('stag') ? boosted(STAG_CARD_GAP, this.petBoost('stag')) : 1); }
  treeView(now = Date.now()) {
    const s = this.state, c = s.treeCard || { next: 0, draws: 0 };
    const buffs = Object.entries(s.buffs || {}).filter(([, until]) => until > now).map(([k, until]) => ({ k, card: TREE_CARDS.find((x) => x.buff === k)?.id, leftMs: until - now }));
    return { has: this.hasWorldTree, readyIn: Math.max(0, (c.next || 0) - now), draws: c.draws || 0, gapMs: this.treeCardGapS * 1000, pets: c.pets || [], items: c.items || [], buffs, cards: TREE_CARDS.map(({ w, ...x }) => x) };
  }
  drawTreeCard(rand = Math.random, now = Date.now()) {
    const s = this.state, c = (s.treeCard ||= { next: 0, draws: 0 });
    if (!this.hasWorldTree) return fail('세계수가 있어야 카드를 뽑을 수 있어요');
    if (now < (c.next || 0)) return fail('세계수가 아직 기운을 모으는 중이에요');
    const pool = TREE_CARDS.filter((x) => x.w > 0 && (x.id !== 'merchant' || (!s.merchant && this.level >= MERCHANT_LEVEL)) && (x.id !== 'treasure' || this.mapsOut));
    let r = rand() * pool.reduce((a, x) => a + x.w, 0), card = pool[pool.length - 1];
    for (const x of pool) { if ((r -= x.w) < 0) { card = x; break; } }
    if (card.id === 'merchant') {
      s.nextMerchantAt = now;
      this.advanceMerchant(now, rand);
      if (!s.merchant) card = TREE_CARDS.find((x) => x.id === 'fertbag'); // 상인이 바꿔 줄 물건이 없으면 비료로
    }
    // 전설: 아직 안 모은 전설 4종 중 하나 — 동물은 세계수로 이사 오고, 꾸미기는 보관함으로 (다 모았으면 효과 넷이 한꺼번에)
    if (card.id === 'blessing') {
      const miss = TREE_LEGENDS.filter((x) => !(x.pet ? (c.pets || []).includes(x.pet) : (c.items || []).includes(x.item)));
      if (miss.length) {
        card = miss[Math.floor(rand() * miss.length)];
        if (card.pet) (c.pets ||= []).push(card.pet);
        else { (c.items ||= []).push(card.item); s.inventory[card.item] = (s.inventory[card.item] || 0) + 1; }
      }
    }
    const out = { id: card.id };
    if (card.all) {
      s.buffs ||= {};
      for (const k of Object.keys(BUFF_FX)) s.buffs[k] = Math.max(now, s.buffs[k] || 0) + card.dur * 60 * 1000;
      out.leftMs = card.dur * 60 * 1000;
    }
    if (card.buff) { s.buffs ||= {}; s.buffs[card.buff] = Math.max(now, s.buffs[card.buff] || 0) + (card.dur ? card.dur * 60 : BUFF_S) * 1000; out.leftMs = s.buffs[card.buff] - now; }
    if (card.id === 'treasure') { const m = this.addMap(rand, this.luckyStar(rand)); out.star = m.star; out.theme = m.theme; }
    if (card.id === 'fertbag') { s.res.fert += TREE_CARD_FERT; s.lifetime.fert += TREE_CARD_FERT; }
    c.next = now + this.treeCardGapS * 1000; c.draws = (c.draws || 0) + 1;
    this.addLog('🌳 세계수 카드: {emoji} {name}', { emoji: card.emoji, name: card.name });
    return { ok: true, card: out };
  }

  advanceMerchant(now = Date.now(), rand = Math.random) {
    const s = this.state;
    if (this.level < MERCHANT_LEVEL) return;
    const gap = () => (MERCHANT_GAP_S[0] + rand() * (MERCHANT_GAP_S[1] - MERCHANT_GAP_S[0])) * 1000 * (this.hasSkilledPet('fox') ? boosted(FOX_MERCHANT_GAP, this.petBoost('fox')) : 1) * (this.hasGoddess ? GODDESS_MERCHANT_GAP : 1);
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
  // 상인이 내놓는 교환 MERCHANT_TRADES 개: 상인 전용 희귀품 MERCHANT_RARES 개 + 상인 전용 반려동물 1마리.
  // 반려동물은 아직 없는 것부터. 다만 MERCHANT_OLD_PET 확률(oldPet)로 이미 가진 동물을 한 마리 더 데려옴 (집을 하나 더 놓으면 한 마리 더)
  // (이번 계절에 데려올 수 있는 동물을 다 모았으면 늘 가진 동물 한 마리 더) · 데려올 동물이 아예 없으면 그 자리엔 희귀품을 하나 더 (그것도 다 가졌어도 다시 내놓음 — 여러 개 놓을 수 있음)
  // 값은 창고 작물 1~2가지 (지금 키울 수 있는 것), 개수는 창고 한도에 맞춤
  // 🛒📋 요구량 상한: 작물 c 를 밭의 1/kinds 에 심어 min 분 키우면 모이는 양 (칸마다 스프링클러 성장 배율의 합으로) —
  // 일하는 중 ×2·수확 덤은 빼서 그만큼은 남는 몫. 목장 물건처럼 밭에서 안 자라는 건 상한 없음
  // 🏡🌊 게시판 주문을 온실·물레방아로 늘어난 생산만큼 키우는 배율 (작물마다 · 밭 구획 평균)
  //   온실: 제철 작물은 성장 +30%(같은 시간에 더 자주 거둠), 제철이 아니면 수확 ×1.5 · 물레방아 물이 닿은 밭: 수확 ×1.2
  //   다른 수확 덤(숙련·품종·스프링클러·명인 장식)은 넣지 않음 — 그 덤으로 주문을 쉽게 채우는 이득은 그대로
  orderBoost(c, now = Date.now()) {
    if (!c.grow) return 1;
    const s = this.state, wet = this.wheelReach().fields, inS = this.inSeason(c.id, now);
    if (!s.plots.length || (!wet.length && !s.fields.some((f) => f.gh))) return 1;
    let sum = 0;
    for (let i = 0; i < s.plots.length; i++) {
      const fk = Math.floor(i / FIELD_PLOTS), gh = s.fields[fk]?.gh;
      sum += (gh ? (inS ? 1 + GREENHOUSE.grow : 1 + GREENHOUSE.yield) : 1) * (wet.includes(fk) ? 1 + WATERWHEEL.yield : 1);
    }
    return sum / s.plots.length;
  }
  growDemand(c, min, kinds = 1) {
    if (!c.grow) return Infinity;
    const fg = this.fieldGrow(), grown = this.state.plots.reduce((a, _, i) => a + (fg[Math.floor(i / FIELD_PLOTS)] ?? 1), 0);
    return Math.round((grown * min * 60) / c.grow / kinds);
  }
  makeTrades(rand = Math.random, oldPet = rand() < MERCHANT_OLD_PET) {
    const s = this.state, lv = this.level, cap = this.stockCap || STOCK_PER_LV;
    const owned = (id) => s.decor.some((d) => d.id === id) || s.inventory[id] > 0;
    const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const r = Math.floor(rand() * (k + 1)); [a[k], a[r]] = [a[r], a[k]]; } return a; };
    const ok = (d) => (!d.level || d.level <= lv) && !d.max && d.cat !== 'landmark'; // 랜드마크(하나뿐인 명소)는 상인이 안 팖 · 🏗️ 건축물 탭의 상인 전용(황금 닭장·프리즘·구름 기계)은 팖
    // 코인으로 살 수 있는 꾸미기·반려동물 집은 내놓지 않음 (상점에서 사는 게 훨씬 싸서)
    const have = (id) => s.decor.filter((d) => d.id === id).length + (s.inventory[id] || 0);
    // 다 가졌으면 가진 것도 다시 내놓되, 더 있어도 소용없는 것(once · 효과 한도를 채운 것)은 빼고
    const useless = (d) => (d.once ? owned(d.id) : d.stack ? have(d.id) >= d.stack : FX_CAP_BASE[d.id] != null && have(d.id) >= fxCap(d.id, lv)); // stack: 그 개수까지만 효과
    const fresh = (list) => [...shuffle(list.filter((d) => !owned(d.id))), ...shuffle(list.filter((d) => owned(d.id) && !useless(d)))];
    const season = this.seasonAt();
    const rare = fresh(DECOR.filter((d) => d.merchant && !d.noTrade && !d.premiumRare && !d.pet && (!d.season || d.season === season) && ok(d)));
    const pets = fresh(DECOR.filter((d) => d.merchant && !d.noTrade && !d.soon && d.pet && (!d.season || d.season === season) && ok(d)));
    const newPets = pets.filter((d) => !owned(d.id)), oldPets = pets.filter((d) => owned(d.id));
    const pet = ((oldPet || !newPets.length) && oldPets.length ? oldPets : newPets).slice(0, MERCHANT_TRADES - MERCHANT_RARES);
    // 🧺 새로 들일 물건이 하나도 없으면(희귀품·반려동물을 다 모음) 자리 절반은 작물을 웃돈 주고 사 감
    // 요정의 집은 가졌어도 여왕 요정의 집(교환할 때 FAIRY_QUEEN_CHANCE)을 아직 못 뽑았으면 남은 자리 맨 앞에 늘 내놓음
    const allOwned = !rare.some((d) => !owned(d.id)) && !newPets.length, buys = allOwned ? Math.ceil(MERCHANT_TRADES / 2) : 0;
    const queenHunt = allOwned && !owned('fairy-house-queen') ? rare.filter((d) => d.id === 'fairy-house') : [];
    // ✨ 특등급 귀한 물건(계절 하나)은 따로 한 줄 더 붙지 않고 희귀품 자리 하나를 차지 (늘 보이는 줄 수는 그대로)
    const pr = this.premiumRareRow(rand, season, have), slot = pr ? 1 : 0;
    const items = [...queenHunt, ...rare.slice(0, MERCHANT_RARES - slot), ...pet, ...rare.slice(MERCHANT_RARES - slot), ...pets].filter((d, k, a) => a.indexOf(d) === k).slice(0, Math.max(0, MERCHANT_TRADES - buys - slot));
    const crops = CROPS.filter((c) => c.level <= lv);
    const tradeRows = items.map((d, k) => {
      const kinds = Math.min(crops.length, 1 + Math.floor(rand() * 2));
      const pool = [...crops], want = {};
      // 희귀품은 창고의 15%, 그 밖은 6% 어치 (토마토 기준 개수 → 작물값에 맞춰) — 단, 밭이 그 시간 안에 길러 낼 수 있는 양을 넘지 않게
      const units = Math.max(10, Math.round(cap * (d.merchant ? 0.15 : 0.06))), min = d.merchant ? DEMAND_GROW_MIN : DEMAND_GROW_MIN * 0.4;
      for (let n = 0; n < kinds; n++) {
        const c = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        want[c.id] = Math.max(5, Math.min(Math.round((units / kinds) * Math.min(1, Math.sqrt(40 / c.sell))), this.growDemand(c, min, kinds)));
      }
      return { k, item: d.id, want, done: false };
    });
    // 🧺 매입 작물은 교환에 달라는 작물과 겹치지 않게 (같은 작물을 달라면서 사 가면 하나를 하면 다른 하나를 못 함)
    const used = new Set(tradeRows.flatMap((x) => Object.keys(x.want)));
    const free = crops.filter((c) => !used.has(c.id));
    const buyPool = shuffle(free.length >= buys ? free : [...crops]).slice(0, buys).map((c, b) => {
      const n = Math.max(10, Math.min(Math.round(cap * 0.15 * Math.min(1, Math.sqrt(40 / c.sell))), this.growDemand(c, DEMAND_GROW_MIN)));
      return { k: items.length + b, buy: true, want: { [c.id]: n }, coins: Math.round(n * this.cropPay(c.id) * MERCHANT_BUY_MULT), done: false };
    });
    const rows = [...tradeRows, ...buyPool];
    if (pr) rows.splice(Math.floor(rand() * (rows.length + 1)), 0, pr); // 자리는 섞어서
    const sp = this.specialRow(rand); // ✨ 특상품은 맨 위에 따로 한 줄 (늘 보이는 자리 수와 상관없이)
    if (sp) rows.unshift(sp);
    rows.forEach((x, k) => { x.k = k; });
    // 🎫 계절 티켓 (가끔): 소원 우물 없이도, 원할 때 한 장 써서 1시간 동안 고른 계절
    if (rand() < MERCHANT_TICKET_CHANCE) {
      const sold = new Set(buyPool.flatMap((x) => Object.keys(x.want))), left = crops.filter((c) => !sold.has(c.id)); // 웃돈 매입 작물과는 겹치지 않게
      const pool = left.length ? left : [...crops], kinds = Math.min(pool.length, 1 + Math.floor(rand() * 2)), want = {};
      for (let n = 0; n < kinds; n++) {
        const c = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        want[c.id] = Math.max(5, Math.min(Math.round(cap * 0.3), this.growDemand(c, SEASON_TICKET_GROW_MIN, kinds)));
      }
      rows.push({ k: rows.length, ticket: true, want, done: false });
    }
    return rows;
  }
  specialReady() { return true; } // ✨ 특상품은 조건·레벨 없이 떠돌이 상인이 가끔 가져옴
  specialOwned(id) { return !!this.state.special?.got?.[id] || this.state.decor.some((d) => d.id === id) || this.state.inventory[id] > 0; }
  // ✨ 상인이 가져올 특상품 줄: 방문마다 SPECIAL_CHANCE 로 모든 특상품(mapsOut 이면 🗺️ 보물지도까지) 중 하나 (같은 확률 · 이미 받은 것도 · 안 바꾼 것을 다시 챙겨 오지 않음)
  specialRow(rand = Math.random) {
    const able = Object.keys(SPECIALS).filter((id) => this.specialReady(id)); if (this.mapsOut) able.push('map');
    if (!able.length || rand() >= SPECIAL_CHANCE) return null;
    const item = able[Math.floor(rand() * able.length)], sp = SPECIALS[item];
    if (item === 'map') return this.mapRow(rand);
    let want = sp.want;
    if (sp.masters) { // 💐 명인 작물 중 골라서
      const pool = this.masters.filter((c) => !CROP[c]?.golden), [k, n] = sp.masters;
      want = {};
      while (pool.length && Object.keys(want).length < k) want[pool.splice(Math.floor(rand() * pool.length), 1)[0]] = n;
    }
    return { item, want: Object.fromEntries(Object.entries(want).map(([c, n]) => [PREMIUM_PREFIX + c, n])), special: true, done: false };
  }
  // 🗺️ 특상품으로 가져온 보물지도: 발굴지가 있으면 늘 ★3 (없으면 luckyStar, 값도 별만큼 ÷3) · 특징은 가져올 때 정해지고, 값은 강화 한 번 몫(EXP_PLUS_STEP)만큼 창고에 있거나 키우는 특등급 1~2가지 (없으면 지금 키울 수 있는 비싼 셋 중)
  mapRow(rand = Math.random) {
    const s = this.state, star = this.luckyStar(rand), trait = rollTrait(rand), price = Object.fromEntries(EXP_PLUS_STEP.filter((x) => x.crop).map((x) => [x.crop, x.n]));
    const near = Object.keys(price).filter((c) => s.stock?.[PREMIUM_PREFIX + c] > 0 || s.plots.some((p) => p?.premium && p.crop === c)), pool = near.length ? near : CROPS.filter((c) => price[c.id] && c.level <= this.level).slice(-3).map((c) => c.id);
    const kinds = Math.min(pool.length, 1 + Math.floor(rand() * 2)), want = {};
    for (let n = 0; n < kinds; n++) { const [c] = pool.splice(Math.floor(rand() * pool.length), 1); want[PREMIUM_PREFIX + c] = Math.round(price[c] * star / 3 / kinds); }
    return { map: star, trait, theme: rollTheme(this.seasonAt(Date.now()), rand), want, special: true, done: false };
  }
  // ✨ 특등급 귀한 물건 자리: 방문마다 PREMIUM_RARE_CHANCE 로 그 계절 물건
  premiumRareRow(rand, season, have) {
    const s = this.state, item = PREMIUM_RARES[season];
    const n = have(item); // 이미 가진 채 수 (맵 + 보관함) · 안 바꾸고 보내도 다음에 따로 챙겨 오지 않음 (방문마다 확률로만)
    if (!(this.gourmetOpen || Math.max(s.res.sun || 0, s.res.water || 0) >= PREMIUM_MIN) || rand() >= PREMIUM_RARE_CHANCE) return null;
    // 달라는 특등급: 창고에 있는 것·특등급 밭에서 자라는 것 (없으면 지금 키울 수 있는 비싼 작물 셋 중) 1~2가지
    const kinds = new Set();
    for (const g of PREMIUM_GOODS) if (s.stock?.[g.id] > 0) kinds.add(g.premium);
    for (const p of s.plots) if (p?.premium && p.crop && !CROP[p.crop]?.golden) kinds.add(p.crop);
    if (!kinds.size) for (const c of CROPS.filter((x) => !x.golden && x.level <= this.level).slice(-3)) kinds.add(c.id);
    const pool = [...kinds], picked = [];
    while (pool.length && picked.length < (rand() < 0.4 ? 2 : 1)) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    if (!picked.length) return null;
    const want = {};
    for (const id of picked) want[PREMIUM_PREFIX + id] = Math.round((16 + rand() * 12) / picked.length) + 2; // 특등급 밭 한 구획(16칸)어치 안팎
    if (n < SEASON_MAX) return { item, want: Object.fromEntries(Object.entries(want).map(([id, v]) => [id, Math.round(v * SEASON_WANT_GROW ** n)])), premium: true, done: false, nth: n + 1 }; // 두 번째부터 ×2 · ×4 · ×8 · ×16
    // 다섯 채를 다 가졌으면 특등급 웃돈 매입 (한 가지만)
    const [id, cnt] = Object.entries(want)[0];
    return { buy: true, premium: true, want: { [id]: cnt }, coins: Math.round(cnt * this.itemPay(id) * MERCHANT_BUY_MULT), done: false };
  }
  // 🍧 빙수 한턱: 빙수 노점이 있으면 ICE_TREAT.gapH 시간에 한 번, ICE_TREAT.min 분 동안 작물이 ICE_TREAT.mult 배로 자람
  iceTreat(now = Date.now()) {
    const s = this.state, T = (s.iceTreat ||= { next: 0, until: 0 });
    if (!this.hasDecor('shaved-ice-stand')) return fail('🍧 빙수 노점을 농장에 놓아야 한턱을 낼 수 있어요');
    if (now < T.next) return fail('🍧 빙수 기계가 아직 식는 중이에요');
    T.until = now + ICE_TREAT.min * 60_000;
    T.next = now + ICE_TREAT.gapH * 3600_000;
    this.addLog('🍧 빙수 한턱! {m}분 동안 작물이 {x}배로 자라요', { m: ICE_TREAT.min, x: this.iceMult });
    return { ok: true, leftMs: T.until - now };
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
    if (tr.ticket) {
      s.seasonTickets = (s.seasonTickets || 0) + 1;
      this.addLog('🎫 떠돌이 상인과 교환: 계절 티켓 (가진 티켓 {n}장) — 상단 계절을 눌러 써요', { n: s.seasonTickets });
      return { ok: true, ticket: true, n: s.seasonTickets };
    }
    if (tr.map) {
      this.addMap(rand, tr.map, tr.trait, themeOf(tr.theme)); this.addLog('🗺️ 떠돌이 상인이 고대 보물지도를 내주었어요 (★{n})', { n: tr.map });
      return { ok: true, map: tr.map };
    }
    if (tr.buy) { // 🧺 웃돈 매입: 작물을 넘기고 코인 (창고에서 파는 것과 같이 농장 레벨엔 안 쌓임 — 거둘 때 이미 셈)
      s.coins += tr.coins;
      const [id, n] = Object.entries(tr.want)[0];
      this.addLog('🧺 떠돌이 상인에게 {emoji} {name} {n}개를 웃돈 받고 넘겼어요 +{coins}🪙', { emoji: ITEM[id].emoji, name: ITEM[id].name, n, coins: tr.coins });
      return { ok: true, buy: true, coins: tr.coins };
    }
    // 요정의 집은 아주 가끔 여왕 요정의 집으로
    const queen = tr.item === 'fairy-house' && rand() < FAIRY_QUEEN_CHANCE;
    const item = queen ? 'fairy-house-queen' : tr.item;
    s.inventory[item] = (s.inventory[item] || 0) + 1;
    const d = DECOR_BY_ID[item];
    if (tr.special) {
      (s.special ||= { got: {} }).got[item] = Date.now();
      this.addLog('✨ 떠돌이 상인이 아껴 둔 특상품 {name|을} 내주었어요 → 🔨 꾸미기 보관함', { name: d.name });
      return { ok: true, item, special: true };
    }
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
    this.advanceGuest(now);
    this.advanceErrand(now); this.advanceRumor(now);
    this.advanceLabBuild(now);
    if (!slots) return;
    this.advanceSpecial(now);
    this.advanceGourmet(now);
    if (this.normalOrders.length >= slots) { s.orderAcc = Math.min(s.orderAcc, 1); return; }
    s.orderAcc += (dt / ORDER_EVERY_S) * this.orderRate;
    while (s.orderAcc >= 1 && this.normalOrders.length < slots) {
      s.orderAcc -= 1;
      const o = this.makeOrder();
      s.orders.push(o);
      this.addLog('📋 새 주문: {from} — {items}', { from: o.from, items: orderText(o.items) });
    }
  }
  // 🥛 주문 하나가 달라고 할 수 있는 우유: 목장들이 h 시간 동안 만드는 양
  milkOrderCap(h) { return Math.floor((this.decorSpeed('cow-pen') * h * 3600) / COW_EVERY_S); }
  orderReady(o) {
    return Object.entries(o.items).every(([id, n]) => (this.state.stock[id] || 0) >= n);
  }
  // 이 주문 보상의 값 (코인 기준, 보상 고르기에 씀)
  orderValue(o, b = this.orderMultOf(o)) {
    const k = o.kind && o.kind !== 'coins' && REWARD_PER[o.kind] ? o.kind : 'coins';
    return k === 'coins' ? Math.round(o.coins * b) + (o.fert || 0) * REWARD_PER.fert : Math.round(o.amount * b) * REWARD_PER[k];
  }
  // pick: ⛲ 여신 조각상이 있으면 보상을 같은 값의 원하는 자원(coins·sun·water·fert)으로
  deliverOrder(id, pick = null) { // 납품 값(웃돈)으로도 레벨이 오름 → 그 레벨 선물까지
    const before = this.level, r = this.payOrder(id, pick);
    this.noteLevel(before);
    return r;
  }
  payOrder(id, pick) {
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
    if (o.gourmet) { // 🍽️ 미식가: 정한 코인 그대로 (단골·대목 배율 없음) + 가끔 🎫 계절 티켓
      s.coins += o.coins;
      s.lifetime.coins += Math.max(0, o.coins - value);
      this.earn('order', o.coins - value);
      s.lifetime.orders = (s.lifetime.orders || 0) + 1;
      if (o.ticket) s.seasonTickets = (s.seasonTickets || 0) + 1;
      const bx = BOX_BY_ID[o.box], gift = bx ? bx.items[Math.floor(Math.random() * bx.items.length)][0] : null; // 🎁 꾸러미를 열어 보관함으로
      if (gift) s.inventory[gift] = (s.inventory[gift] || 0) + 1;
      this.addLog(o.ticket ? '🍽️ {from}에게 특등급 납품! +{coins}🪙 · 🎫 계절 티켓 한 장' : '🍽️ {from}에게 특등급 납품! +{coins}🪙', { from: o.from, coins: o.coins });
      if (gift) this.addLog('🎁 {from}의 꾸러미에서 {name|이} 나왔어요 → 🔨 꾸미기 보관함', { from: o.from, name: DECOR_BY_ID[gift].name });
      return { ok: true, kind: 'coins', coins: o.coins, fert: 0, ticket: !!o.ticket, gourmet: true, ...(gift ? { gift } : {}) };
    }
    const mult = this.orderMultOf(o), horse = this.horseOf(o) > 1 ? this.horseOf(o) : undefined; if (horse) { s.rideDay = localDay(); this.addLog('🐴 말을 타고 배달했어요 — 보상 {n}배', { n: horse }); }
    const heart = this.addRegular(o.from, (o.special ? REGULAR_SPECIAL_COUNT : 1) * (this.guestOf(o.from) ? GUEST_HEART_MULT : 1)); // 보상은 하트가 오르기 전 배율로 · 🛏️ 묵는 손님은 두 배
    const coins = Math.round(o.coins * mult); // 🐾 펫·📜 대목 카드 × 🤝 단골
    s.lifetime.coins += Math.max(0, coins - value); // 웃돈만큼 레벨에도 (보상 종류와 상관없이)
    this.earn('order', coins - value);
    s.lifetime.orders = (s.lifetime.orders || 0) + 1;
    if (pick && this.hasGoddess && REWARD_PER[pick]) {
      const n = Math.max(1, Math.floor(this.orderValue(o, mult) / REWARD_PER[pick]));
      if (pick === 'coins') s.coins += n;
      else { s.res[pick] += n; if (pick === 'fert') s.lifetime.fert += n; }
      this.addLog({ sun: '📋 {from}에게 납품 완료! 아침햇볕 ☀️+{n}', water: '📋 {from}에게 납품 완료! 진짜이슬 💧+{n}', fert: '📋 {from}에게 납품 완료! 비타600 🧪+{n}', coins: '📋 {from}에게 납품 완료! +{n}🪙' }[pick], { from: o.from, n: n.toLocaleString() });
      return pick === 'coins' ? { ok: true, kind: 'coins', coins: n, fert: 0, heart, horse } : { ok: true, kind: pick, n, heart, horse };
    }
    const kind = o.kind && o.kind !== 'coins' && REWARD_PER[o.kind] ? o.kind : 'coins';
    if (kind !== 'coins') {
      // 아침햇볕(햇빛)·진짜이슬(물)·비타600(비료)
      const n = Math.round(o.amount * mult);
      s.res[kind] += n;
      if (kind === 'fert') s.lifetime.fert += n;
      this.addLog({ sun: '📋 {from}에게 납품 완료! 아침햇볕 ☀️+{n}', water: '📋 {from}에게 납품 완료! 진짜이슬 💧+{n}', fert: '📋 {from}에게 납품 완료! 비타600 🧪+{n}' }[kind], { from: o.from, n: n.toLocaleString() });
      return { ok: true, kind, n, heart, horse };
    }
    s.coins += coins;
    if (o.fert) { s.res.fert += o.fert; s.lifetime.fert += o.fert; }
    this.addLog(o.fert ? '📋 {from}에게 납품 완료! +{coins}🪙 +{fert}🧪' : '📋 {from}에게 납품 완료! +{coins}🪙', { from: o.from, coins, fert: o.fert });
    return { ok: true, kind, coins, fert: o.fert, heart, horse };
  }
  // 🤝 단골 횟수 더하기: 하트가 오르면 그 이웃의 선물을 받고 { name, hearts, bonus, gift: { kind, n } } 를 돌려줌
  addRegular(name, k = 1) {
    if (!ORDER_FROM.includes(name)) return null;
    const s = this.state, r = (s.regulars ||= {}), was = regularHearts(r[name]);
    r[name] = (r[name] || 0) + k;
    const h = regularHearts(r[name]);
    if (h <= was) return null;
    const kind = REGULAR_GIFT[name] || 'sun', n = Math.max(1, Math.round((rewardGap(this.level) * REGULAR_GIFT_SHARE * h) / REWARD_PER[kind]));
    s.res[kind] += n;
    if (kind === 'fert') s.lifetime.fert += n;
    this.addLog(h >= SPECIAL_HEARTS && was < SPECIAL_HEARTS ? '🤝 {from} 단골 하트 {h}개 — 주문 보상 +{p}% · 이제 가끔 🎪 특급 주문을 내요 · 선물 {gift}' : '🤝 {from} 단골 하트 {h}개 — 주문 보상 +{p}% · 선물 {gift}',
      { from: name, h, p: Math.round(REGULAR_BONUS[h] * 100), gift: `${{ sun: '☀️', water: '💧', fert: '🧪' }[kind]}+${n.toLocaleString()}` });
    return { name, hearts: h, bonus: REGULAR_BONUS[h], gift: { kind, n }, special: h >= SPECIAL_HEARTS && was < SPECIAL_HEARTS };
  }
  // 주문 거절: 떼어 내면 다음 주문이 조금 빨리 붙음
  // 🍽️ 미식가가 올 수 있나: 특등급 밭을 켰거나 창고에 특등급이 있으면
  get gourmetOpen() {
    const s = this.state;
    return (s.fields || []).some((f) => f.premium) || PREMIUM_GOODS.some((g) => s.stock?.[g.id] > 0);
  }
  // 🍽️ 미식가 주문 차례: 게시판에 미식가 주문이 없으면 시각을 정해 두었다가 한 장 (주문 자리와 따로)
  advanceGourmet(now = Date.now(), rand = Math.random) {
    const s = this.state;
    if (s.orders.some((o) => o.gourmet) || !this.gourmetOpen || s.errandJob?.kind === 'guest') return; // 심부름꾼이 모시러 간 동안은 쉼
    const h = (r) => (r[0] + rand() * (r[1] - r[0])) * 3600_000;
    if (s.nextGourmetAt == null) { s.nextGourmetAt = now + h(s.gourmetSeen ? GOURMET_GAP_H : GOURMET_FIRST_H); return; }
    if (now < s.nextGourmetAt) return;
    const o = this.makeGourmet(rand, now);
    if (!o) return;
    s.orders.push(o); s.nextGourmetAt = null; s.gourmetSeen = true;
    this.addLog('🍽️ {from}의 주문: {items} — 특등급만 받아요', { from: o.from, items: orderText(o.items) });
  }
  // 미식가 주문: 특등급 1~2가지 — 창고에 있는 것·특등급 밭에서 자라는 것 중에서. 양은 특등급 밭 반 구획(8칸)어치 안팎
  makeGourmet(rand = Math.random, now = Date.now(), pick = null) {
    const s = this.state, lv = this.level, kinds = new Set();
    for (const g of PREMIUM_GOODS) if (s.stock?.[g.id] > 0) kinds.add(g.premium);
    for (const p of s.plots) if (p?.premium && p.crop) kinds.add(p.crop);
    if (!kinds.size) for (const c of CROPS.filter((x) => !x.golden && x.level <= lv).slice(-3)) kinds.add(c.id); // 켜만 두고 아직 안 심었으면 비싼 작물 셋 중
    const pool = [...kinds], picked = [];
    while (pool.length && picked.length < (rand() < 0.4 ? 2 : 1)) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    if (!picked.length) return null;
    const items = {};
    let coins = 0;
    for (const id of picked) {
      const b = Math.round((6 + rand() * 8) / picked.length) + 2, scaled = Math.round(b * GOURMET_QTY * Math.sqrt(GOURMET_REF_GROW / CROP[id].grow));
      const n = Math.max(b, Math.min(scaled, Math.floor((this.stockCap * GOURMET_CAP_SHARE) / picked.length)));
      items[PREMIUM_PREFIX + id] = n;
      coins += n * this.premiumPay(id, now) * GOURMET_PAY;
    }
    const who = this.premiumAskers(), r = rand(), box = (pick && who.find((b) => b.id === pick)) || who[Math.floor(r * who.length)];
    const o = { id: s.nextOrder++, from: box.from, items, coins: Math.round(coins / 10) * 10, fert: 0, ticket: rand() < GOURMET_TICKET, expires: now + GOURMET_LIFE_H * 3600_000, kind: 'coins', gourmet: true };
    if (rand() < GOURMET_GIFT) o.box = box.id; // 🎁 꾸러미 (주문서엔 꾸러미만 · 무엇이 들었는지는 납품할 때)
    return o;
  }
  // 📮 심부름센터 값: 오늘 부른 횟수 n 이면 기본값 × ERRAND_DAY^n
  errandCost(now = Date.now()) {
    const e = this.state.errand, n = e?.day === localDay(now) ? e.n : 0;
    return Math.round(sig2(levelNeed(Math.max(this.level, ERRAND_LV)) * ERRAND_PRICE) * ERRAND_DAY ** n);
  }
  // 맡기면 심부름꾼이 다녀옴(ERRAND_TRIP_S): 보수는 맡길 때 내고, 결과(손님·돌봄)는 돌아왔을 때 — advanceErrand
  callErrand(pick = null, now = Date.now()) {
    const s = this.state;
    if (!s.decor.some((d) => d.id === ERRAND)) return fail('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: '심부름센터' });
    if (s.errandJob) return fail('🏃 심부름꾼이 아직 다녀오는 중이에요');
    if (!this.orderSlots) return fail('📋 주문 게시판이 있어야 주문을 받아요');
    if (!this.gourmetOpen) return fail('✨ 특등급 밭을 켜거나 창고에 특등급 작물이 있어야 불러올 수 있어요');
    if (s.orders.some((o) => o.gourmet)) return fail('게시판에 특등급 주문이 이미 붙어 있어요');
    const bx = pick && this.premiumAskers().find((b) => b.id === pick);
    if (pick && !bx) return fail('아직 특등급 주문을 내지 않는 이웃이에요');
    const cost = this.errandCost(now), gift = bx && PREMIUM_PREFIX + bx.likes;
    if (s.coins < cost) return fail('코인 {n} 부족', { n: Math.ceil(cost - s.coins).toLocaleString() });
    if (gift && (s.stock[gift] || 0) < ERRAND_GIFT) return fail('{item} {n}개가 창고에 있어야 해요', { item: ITEM[gift].name, n: ERRAND_GIFT });
    s.coins -= cost;
    if (gift) { s.stock[gift] -= ERRAND_GIFT; if (!s.stock[gift]) delete s.stock[gift]; }
    const day = localDay(now);
    s.errand = { day, n: s.errand?.day === day ? s.errand.n + 1 : 1 };
    s.errandJob = { id: (s.errandBack?.id || 0) + 1, kind: 'guest', pick: bx ? bx.id : null, pay: Math.min(NARU_PAY_MAX, ERRAND_DAY ** (s.errand.n - 1)), cost, gift: gift || null, at: now, doneAt: now + ERRAND_TRIP_S.guest * 1000 };
    s.nextGourmetAt = null; // 다녀오는 동안 저절로 특등급 손님이 오지 않게 (돌아오면 다시 정함)
    return { ok: true, cost, pick: s.errandJob.pick, doneAt: s.errandJob.doneAt };
  }
  // 🏠 나루가 번 몫 { n 쌓인 값, home 단계, day 그 단계가 된 날 }. 이 기능 전부터 맡겨 온 농장은 다녀온 횟수로 어림
  naru() { const s = this.state, r = s.rumor; return (s.naru ||= { n: (s.errandBack?.id || 0) + 2 * Math.max(0, (r?.id || 0) - (r?.doneAt ? 1 : 0)), home: 0 }); }
  naruEarn(n, now = Date.now()) { const N = this.naru(); N.n = Math.round((N.n + n) * 100) / 100; if (N.home < NARU_ART && N.n >= NARU_HOME[N.home] && N.day !== localDay(now)) { N.home++; N.day = localDay(now); } }
  naruHome(now = Date.now()) { const N = this.state.naru; return !N?.home ? 0 : N.home - (N.day === localDay(now) ? 1 : 0); } // 집은 밤사이 바뀜 (알림 없이 — 다음 날 보면 달라져 있음)
  petErrandToday(now = Date.now()) { const e = this.state.petErrand; return e?.day === localDay(now) ? e.n || 1 : 0; } // 예전 저장 { day } 는 한 번으로 침
  petErrandCost(now = Date.now()) { return Math.round(sig2(levelNeed(Math.max(this.level, ERRAND_LV)) * ERRAND_PRICE * PET_ERRAND_SHARE) * ERRAND_DAY ** this.petErrandToday(now)); }
  // 오늘 애정이 더 오를 수 있는 동물 수 (기록을 새로 만들거나 고치지 않고 봄 — 1초마다 보내는 상태용)
  petHungry(now = Date.now()) {
    const day = localDay(now);
    return this.petHomes().filter((h) => { const r = this.state.pets[h.d.uid]; return !r || (r.love < PET_LOVE_MAX && (r.loveDay === day ? PET_LOVE_PER_DAY - (r.loveToday || 0) : PET_LOVE_PER_DAY) > 0); }).length;
  }
  petErrand(now = Date.now()) {
    const s = this.state;
    if (!s.decor.some((d) => d.id === ERRAND)) return fail('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: '심부름센터' });
    if (s.errandJob) return fail('🏃 심부름꾼이 아직 다녀오는 중이에요');
    if (!this.petHomes().length) return fail('돌볼 동물이 없어요');
    if (!this.petHungry(now)) return fail('동물들은 오늘 다 배불러요');
    const cost = this.petErrandCost(now);
    if (s.coins < cost) return fail('코인 {n} 부족', { n: Math.ceil(cost - s.coins).toLocaleString() });
    s.coins -= cost;
    s.petErrand = { day: localDay(now), n: this.petErrandToday(now) + 1 };
    s.errandJob = { id: (s.errandBack?.id || 0) + 1, kind: 'pet', pay: PET_ERRAND_SHARE * Math.min(NARU_PAY_MAX, ERRAND_DAY ** (s.petErrand.n - 1)), cost, at: now, doneAt: now + ERRAND_TRIP_S.pet * 1000 };
    return { ok: true, cost, doneAt: s.errandJob.doneAt };
  }
  eggErrandNth(now = Date.now()) { const e = this.state.eggErrand; return (e?.day === localDay(now) ? e.n : 0) + 1; } // 이번에 맡기면 오늘 몇 번째인지
  eggErrand(now = Date.now()) {
    const s = this.state;
    if (!s.decor.some((d) => d.id === ERRAND)) return fail('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: '심부름센터' });
    if (s.errandJob) return fail('🏃 심부름꾼이 아직 다녀오는 중이에요');
    if (!s.decor.some((d) => d.id === 'golden-coop')) return fail('황금 닭장이 없어요');
    const n = this.goldenEggsOut().length, nth = this.eggErrandNth(now); if (!n) return fail('아직 황금알이 없어요');
    s.eggErrand = { day: localDay(now), n: nth };
    s.errandJob = { id: (s.errandBack?.id || 0) + 1, kind: 'eggs', nth, take: eggTake(n, nth), at: now, doneAt: now + ERRAND_TRIP_S.eggs * 1000 };
    return { ok: true, doneAt: s.errandJob.doneAt };
  }
  // 🗺️ 보물지도 소문 (state.rumor = { id, day, at, doneAt } → 돌아오면 { id, day, back: { star, theme, at } })
  rumorCost() { return Math.round(sig2(levelNeed(Math.max(this.level, ERRAND_LV)) * RUMOR_PRICE)); }
  callRumor(now = Date.now()) {
    const s = this.state, r = s.rumor, cost = this.rumorCost();
    if (!s.decor.some((d) => d.id === ERRAND)) return fail('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: '심부름센터' });
    if (!this.hasDigSite) return fail('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: DECOR_BY_ID['dig-site'].name });
    if (r?.doneAt) return fail('🗺️ 보물지도 소문은 벌써 내 뒀어요');
    if (r?.day === localDay(now)) return fail('🗺️ 오늘은 벌써 한 장 구해 왔어요');
    if (s.errandJob) return fail('🏃 심부름꾼이 아직 다녀오는 중이에요');
    if (s.coins < cost) return fail('코인 {n} 부족', { n: Math.ceil(cost - s.coins).toLocaleString() });
    s.coins -= cost; s.rumor = { id: (r?.id || 0) + 1, day: localDay(now), at: now, doneAt: now + RUMOR_S * 1000 };
    return { ok: true, cost, doneAt: s.rumor.doneAt };
  }
  advanceRumor(now = Date.now(), rand = Math.random) {
    const s = this.state, r = s.rumor; if (!r?.doneAt || r.doneAt > now) return;
    this.naruEarn(Math.min(NARU_PAY_MAX, RUMOR_PRICE / ERRAND_PRICE), now); const m = this.addMap(rand); s.rumor = { id: r.id, day: r.day, back: { star: m.star, theme: m.theme, at: now } };
    this.addLog('🗺️ 심부름꾼이 소문을 따라가 고대 보물지도를 구해 왔어요 (★{n})', { n: m.star });
  }
  get rumorView() { // 발굴지가 있어야 보임
    const r = this.state.rumor; if (!this.hasDigSite && !r?.doneAt) return null;
    return { cost: this.rumorCost(), hours: RUMOR_S / 3600, at: r?.doneAt ? r.at : null, doneAt: r?.doneAt || null, today: !r?.doneAt && r?.day === localDay(), back: r?.back ? { id: r.id, ...r.back } : null };
  }
  // 🏃 다녀왔으면 결과를 내고 errandBack 에 남김 (화면이 한 번 보여 줌). 게시판에 이미 특등급이 붙었거나 손님이 없으면 보수를 돌려줌
  // 🏗️ 연구소 증축 공사가 끝났으면 단계를 올림 (끝난 뒤 처음 도는 때 — 꺼 둔 사이에 끝났어도)
  advanceLabBuild(now = Date.now()) {
    const s = this.state, b = s.labBuild;
    if (!b || b.doneAt > now) return;
    s.upgrades.seedLab = Math.max(s.upgrades.seedLab || 0, b.to);
    delete s.labBuild;
    this.addLog('🏗️ 종자 연구소 {n}단계 증축이 끝났어요 — 🌱 씨앗 절약 Lv.{s} · 🧺 품종 개량 Lv.{m}까지 연구할 수 있어요', { n: b.to, s: seedSaveMax(b.to), m: seedYieldMax(b.to) });
  }
  advanceErrand(now = Date.now(), rand = Math.random) {
    const s = this.state, j = s.errandJob;
    if (!j || j.doneAt > now) return;
    s.errandJob = null;
    const back = { id: j.id, kind: j.kind, pick: j.pick || null, at: now };
    if (j.kind === 'guest') {
      const o = this.orderSlots && !s.orders.some((x) => x.gourmet) && this.premiumAskers().length ? this.makeGourmet(rand, now, j.pick) : null;
      if (o) {
        s.orders.push(o); s.gourmetSeen = true;
        back.from = o.from; this.naruEarn(j.pay ?? 1, now);
        this.addLog('📮 심부름꾼이 {from}을 모셔 왔어요: {items} — 특등급만 받아요', { from: o.from, items: orderText(o.items) });
      } else {
        s.coins += j.cost;
        if (j.gift) s.stock[j.gift] = (s.stock[j.gift] || 0) + ERRAND_GIFT;
        back.refund = true;
        this.addLog('📮 심부름꾼이 빈손으로 돌아와 보수를 돌려줬어요');
      }
    } else if (j.kind === 'eggs') { // 다녀오는 사이 새로 나온 알까지 (그사이 손수 다 주웠으면 0개)
      const uids = this.goldenEggsOut(), got = { coins: 0, sun: 0, water: 0 }, before = this.level;
      const take = Math.min(j.take ?? eggTake(uids.length, j.nth || 1), Math.max(0, uids.length - 1)), kept = [...uids]; // 맡길 때 말한 만큼만 (그사이 손수 주워 모자라면 하나는 남김)
      for (let k = 0; k < take; k++) { const [uid] = kept.splice(Math.floor(rand() * kept.length), 1), r = s.goldenEggs[uid]; r.egg = false; r.acc = 0; delete r.at; } // 심부름꾼 몫은 안 깐 채로
      for (const uid of kept) { const r = this.crackGoldenEgg(uid, rand); got[r.kind] += r.n; }
      Object.assign(back, { n: uids.length, take, nth: j.nth || 1, got }); if (take) this.naruEarn(Math.min(NARU_EGG_MAX, take * NARU_EGG), now);
      if (uids.length) this.addLog('🥚 심부름꾼이 찾아온 황금알 {n}개 중 {m}개를 받았어요 → {got}', { n: uids.length, m: kept.length, got: Object.entries({ coins: '🪙', sun: '☀️', water: '💧' }).filter(([k]) => got[k]).map(([k, e]) => `${e}+${got[k].toLocaleString('en-US')}`).join(' ') });
      this.noteLevel(before);
    } else {
      const homes = this.petHomes(), fed = [];
      for (const h of homes) {
        const r = this.petRecord(h.d.uid), before = petHearts(r.love);
        const gained = r.love < PET_LOVE_MAX && this.loveRoom(r, now) ? this.addLove(r, PET_TREAT_LOVE, now) : 0;
        r.careAt = now;
        if (gained) { r.treatAt = now; fed.push(h.d.uid); }
        this.heartLog(h, before, r);
      }
      back.n = homes.length; back.fed = fed; this.naruEarn(j.pay ?? PET_ERRAND_SHARE, now);
      this.addLog('📮 심부름꾼이 동물 {n}마리를 돌봤어요', { n: homes.length });
    }
    s.errandBack = back;
  }
  // 🍽️ 특등급 주문을 낼 수 있는 사람의 꾸러미: 루이 + 하트 BOX_HEARTS 개 단골
  premiumAskers() {
    const r = this.state.regulars || {};
    return KITCHEN_BOXES.filter((b) => b.from === GOURMET_NAME || regularHearts(r[b.from]) >= BOX_HEARTS);
  }
  // 🎪 특급 주문 차례: 하트 SPECIAL_HEARTS 개 단골이 있고 게시판에 특급이 없으면 시각을 정해 두었다가 붙임
  advanceSpecial(now = Date.now(), rand = Math.random) {
    const s = this.state;
    if (s.orders.some((o) => o.special && !o.guest) || !this.specialPeople().length) return;
    const h = (r) => (r[0] + rand() * (r[1] - r[0])) * 3600_000;
    if (s.nextSpecialAt == null) { s.nextSpecialAt = now + h(s.specialSeen ? SPECIAL_GAP_H : SPECIAL_FIRST_H); return; }
    if (now < s.nextSpecialAt) return;
    const o = this.makeSpecial(rand);
    if (!o) return;
    s.orders.push(o); s.nextSpecialAt = null; s.specialSeen = true;
    this.addLog('🎪 특급 주문: {from} — {items}', { from: o.from, items: orderText(o.items) });
  }
  // 🛏️ 지금 다락 손님방에 묵는 이웃이면 true
  guestOf(name, now = Date.now()) { const g = this.state.guest; return !!g && g.name === name && now < g.until; }
  // 🛏️ 다락 손님방 차례: 묵던 손님은 때가 되면 떠나고, 빈 방이면 시각을 정해 두었다가 하트 GUEST_HEARTS 개 넘은 단골이 묵으러 옴
  advanceGuest(now = Date.now(), rand = Math.random) {
    const s = this.state;
    if ((s.houseTier || 1) < GUEST_TIER) return;
    if (s.guest) {
      if (now < s.guest.until) return;
      this.addLog('🛏️ {from|이} 다락 손님방에서 하룻밤 잘 쉬고 돌아갔어요', { from: s.guest.name });
      s.guest = null; s.nextGuestAt = null;
    }
    const who = ORDER_FROM.filter((n) => this.regularOf(n).hearts >= GUEST_HEARTS);
    if (!who.length || !this.hasBoard) return;
    const h = (r) => (r[0] + rand() * (r[1] - r[0])) * 3600_000;
    if (s.nextGuestAt == null) { s.nextGuestAt = now + h(s.guestSeen ? GUEST_GAP_H : GUEST_FIRST_H); return; }
    if (now < s.nextGuestAt) return;
    const grow = who.filter((n) => this.regularOf(n).next != null), pool = grow.length ? grow : who; // 하트가 덜 찬 이웃부터
    const name = pool[Math.floor(rand() * pool.length)];
    s.guest = { name, until: now + GUEST_STAY_H * 3600_000 }; s.nextGuestAt = null; s.guestSeen = true;
    const o = this.makeSpecial(rand, { from: name, life: GUEST_STAY_H });
    if (o) { o.guest = true; o.expires = s.guest.until; s.orders.push(o); }
    this.addLog('🛏️ {from|이} 다락 손님방에 묵으러 왔어요 — 게시판에 부탁을 하나 붙여 두었어요', { from: name, h: GUEST_STAY_H });
  }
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
    const s = this.state, out = s.decor.flatMap((d) => { const c = DECOR_BY_ID[d.id]; return c?.pet && !(c.bead && !s[c.bead]?.at) ? [{ d, pet: c.pet, name: c.petName }] : []; }); // 🔮 여우구슬·얼음 알은 주인이 깨어난 뒤부터 집
    return out.concat(this.treePetHomes());
  }
  // 세계수 전설 동물: 세계수 자리를 집으로 (uid 'tree-<동물>' — 세계수를 옮겨도 애정이 그대로)
  treePetHomes() {
    const s = this.state, tree = s.decor.find((d) => d.id === 'world-tree');
    if (!tree) return [];
    return (s.treeCard?.pets || []).filter((p) => TREE_PETS.includes(p)).map((p) => {
      const c = DECOR_BY_ID[`tree-${p}`];
      return { d: { uid: c.id, id: c.id, i: tree.i, j: tree.j, flip: tree.flip }, pet: p, name: c.petName };
    });
  }
  petRecord(uid) {
    return (this.state.pets[uid] ||= { love: 0, careAt: 0, patAt: 0, treatAt: 0, giftAcc: 0, gift: null, name: null, skillAcc: 0 });
  }
  // 오늘 이 펫에게 더 오를 수 있는 애정 (loveDay·loveToday: 그날 오른 애정 — 날이 바뀌면 0부터)
  loveRoom(r, now = Date.now()) {
    const day = localDay(now);
    if (r.loveDay !== day) { r.loveDay = day; r.loveToday = 0; }
    return Math.max(0, PET_LOVE_PER_DAY - r.loveToday);
  }
  addLove(r, amount, now = Date.now()) {
    const g = Math.max(0, Math.min(amount, this.loveRoom(r, now), PET_LOVE_MAX - r.love));
    r.love += g;
    r.loveToday += g;
    return g;
  }
  // 선물 쌓기·애정 줄이기. 치운 집의 기록은 지움 (다시 놓으면 새 동물)
  advancePets(dt, live, now = Date.now(), rand = Math.random) {
    const s = this.state;
    s.pets ||= {};
    const homes = this.petHomes();
    const alive = new Set(homes.map((h) => String(h.d.uid)));
    for (const k of Object.keys(s.pets)) if (!alive.has(k) && !k.startsWith('tree-')) delete s.pets[k]; // 세계수 동물은 세계수를 잠깐 치워도 애정이 남음
    const capys = this.skilledCapys(homes);
    for (const { d, pet, name: kind } of homes) {
      const r = this.petRecord(d.uid), name = r.name || kind, sp = petSpecies(pet);
      if (r.careAt && now - r.careAt > PET_DECAY_AFTER_MS) r.love = Math.max(0, r.love - (dt * PET_DECAY_PER_DAY) / 86400);
      const h = petHearts(r.love);
      // 펫 도감: 처음 데려오면 올리고, 모은 하트는 가장 많았던 만큼
      const seen = (s.petsSeen ||= {})[pet];
      if (!seen) { s.petsSeen[pet] = { at: now, hearts: h }; this.addLog('📖 펫 도감에 새 친구가 올라갔어요: {name}', { name: kind }); }
      else if (h > seen.hearts) seen.hearts = h;
      const warm = capys.length && this.capyFriend(d, capys), b = warm ? CAPY_BOOST : 1; // ♨️ 카피바라 친구
      if (h >= PET_SKILL_HEARTS && sp === 'dog') this.dogFetch(d, r, name, dt * b, live, rand);
      if (h >= PET_SKILL_HEARTS && sp === 'polarbear') this.bearSnowman(d, r, name, dt, live, now, rand);
      if (!h || r.gift) continue;
      r.giftAcc += dt / PET_GIFT_EVERY_S * (warm ? CAPY_GIFT_RATE : 1);
      if (r.giftAcc < 1) continue;
      r.giftAcc = 0;
      const skill = h >= PET_SKILL_HEARTS, tag = (mult) => (warm ? { m: Math.round(boosted(mult, b) * 100) / 100 } : {}), up = (mult) => ({ coins: Math.round(PET_GIFT_COINS * h * boosted(mult, b)), ...tag(mult) }); // m: ♨️ 친구라 몇 배로 받았는지 (일지에)
      // why: 하트 5개 능력으로 늘어난 선물 (받을 때 알림·일지에 이유를 적고, 머리 위 🎁 가 금빛으로 반짝임)
      if (isCat(pet)) r.gift = skill && nightHour(now) ? { fert: Math.round(PET_GIFT_FERT * h * boosted(CAT_NIGHT_MULT, b)), ...tag(CAT_NIGHT_MULT), why: 'night' } : { fert: PET_GIFT_FERT * h };
      else if (skill && sp === 'raccoon') {
        const rares = DECOR.filter((x) => x.merchant && !x.noTrade && !x.pet);
        r.gift = rand() < RACCOON_RARE_CHANCE * b ? { item: rares[Math.floor(rand() * rares.length)].id, why: 'shiny' } : { ...up(RACCOON_COIN_MULT), why: 'shiny' };
      } else if (skill && sp === 'penguin' && this.seasonAt(now) === 'winter') r.gift = { ...up(PENGUIN_WINTER_MULT), why: 'snow' };
      else if (skill && sp === 'otter' && this.seasonAt(now) === 'summer') r.gift = { ...up(OTTER_SHELL_MULT), why: 'shell' };
      else if (skill && sp === 'bear') r.gift = { ...up(BEAR_BERRY_MULT), why: 'berry' };
      else if (skill && sp === 'alpaca') r.gift = { coins: PET_GIFT_COINS * h, water: Math.round(PET_GIFT_COINS * h * ALPACA_WATER * b), why: 'dew' };
      else r.gift = { coins: PET_GIFT_COINS * h };
      if (!live) this.addLog(isCat(pet) ? '🎁 {name|이} 사냥한 선물을 물어다 놓았어요' : '🎁 {name|이} 선물을 물어다 놓았어요', { name });
    }
  }
  // 아기 북극곰 (하트 5개): 겨울에 BEAR_SNOWMAN_S 마다 눈굴 둘레 빈 땅에 눈사람 (by: 'bear'). 북극곰 눈사람이 다 있거나 눈사람 자리가 없으면 쉼
  bearSnowman(d, r, name, dt, live, now, rand) {
    const s = this.state;
    if (this.seasonAt(now) !== 'winter') return;
    r.skillAcc = (r.skillAcc || 0) + dt / BEAR_SNOWMAN_S;
    if (r.skillAcc < 1) return;
    r.skillAcc = 0;
    const up = (s.snowmen || []).filter((m) => !m.melted);
    if (up.filter((m) => m.by === 'bear').length >= BEAR_SNOWMAN_MAX || up.length >= SNOWMAN_MAX) return;
    const spot = this.snowSpots(d.i + 1, d.j + 1, d); // 🪵 울타리 너머 칸은 빼고 (눈굴에서 걸어서 닿는 곳만)
    if (!spot.length) return;
    const [i, j] = spot[Math.floor(rand() * spot.length)];
    const look = Math.floor(rand() * 1000), kind = snowmanKind(look);
    s.snowmen = s.snowmen.filter((m) => m.i !== i || m.j !== j);
    s.snowmen.push({ i, j, at: now, look, melted: 0, by: 'bear' });
    s.snowmenSeen[kind.id] ??= now;
    this.petFxSeq = (this.petFxSeq || 0) + 1;
    if (live) this.petFx = [...(this.petFx || []).slice(-4), { n: this.petFxSeq, uid: d.uid, kind: 'snowman', i, j }];
    this.addLog('🐻‍❄️ {name|이} 눈을 굴려 {snow|을} 만들었어요', { name, snow: kind.name });
  }
  // (ci, cj) 둘레 3칸 안의 빈 땅: 장식·눈사람·길·물(물길, 호수와 모래 둘레)·밭·건물 자리가 아닌 곳
  // den 을 주면 그 집 칸에서 울타리(문은 지나감)를 넘지 않고 걸어서 닿는 칸만 — 우리 안에 사는 동물이 밖으로 나가지 않게
  snowSpots(ci, cj, den = null) {
    const reach = den ? this.fenceReach(den, ci, cj, 4) : null;
    const s = this.state, plots = new Set(s.plots.map((_, n) => { const t = plotTile(s.fields, n); return `${t.i},${t.j}`; }));
    const blds = Object.values(s.buildings || {}).filter((b) => b && Number.isFinite(b.i));
    const out = [];
    for (let i = Math.floor(ci - 3); i <= ci + 3; i++) for (let j = Math.floor(cj - 3); j <= cj + 3; j++) {
      if (Math.hypot(i + 0.5 - ci, j + 0.5 - cj) > 3.2 || !this.freeTile(i, j) || s.ground?.[`${i},${j}`] || s.bridges?.[`${i},${j}`] || plots.has(`${i},${j}`) || shoreDist(i, j) < 1.9) continue;
      if (blds.some((b) => i >= Math.floor(b.i) - 1 && i < b.i + 3 && j >= Math.floor(b.j) - 1 && j < b.j + 3)) continue;
      if (reach && !reach.has(`${i},${j}`)) continue;
      out.push([i, j]);
    }
    return out;
  }
  // 🪵 집(den) 칸에서 울타리를 넘지 않고 닿는 칸 ("i,j" 모음) — (ci,cj) 둘레 r 칸 안에서만 셈. 칸 사이 변의 울타리는 scene.js fenceBlocks 와 같은 규칙
  fenceReach(den, ci, cj, r) {
    const F = this.state.fences || {}, n = DECOR_BY_ID[den.id]?.foot || 1, key = (i, j) => `${i},${j}`;
    const wall = (i, j, a, c) => { const v = a === i + 1 ? F[`${i},${j},R`] : a === i - 1 ? F[`${a},${c},R`] : c === j + 1 ? F[`${i},${j},L`] : F[`${a},${c},L`]; return !!v && !v.endsWith('-gate'); };
    const seen = new Set(), q = [];
    for (let i = den.i; i < den.i + n; i++) for (let j = den.j; j < den.j + n; j++) { seen.add(key(i, j)); q.push([i, j]); }
    for (let h = 0; h < q.length; h++) {
      const [i, j] = q[h];
      for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (seen.has(key(a, c)) || Math.abs(a + 0.5 - ci) > r || Math.abs(c + 0.5 - cj) > r || wall(i, j, a, c)) continue;
        seen.add(key(a, c)); q.push([a, c]);
      }
    }
    return seen;
  }
  // 강아지 (하트 5개): DOG_FETCH_S 마다 작물이 있는 밭에서 그 작물 하나를 더 물어 옴 (창고에, 자리가 없으면 판매)
  dogFetch(d, r, name, dt, live, rand) {
    const s = this.state;
    r.skillAcc = (r.skillAcc || 0) + dt / DOG_FETCH_S;
    if (r.skillAcc < 1) return;
    r.skillAcc = 0;
    const planted = s.plots.map((p, i) => (p.crop && !CROP[p.crop].golden ? i : -1)).filter((i) => i >= 0); // 🌟 황금열매는 물어 오지 않음
    if (!planted.length) return;
    const plot = planted[Math.floor(rand() * planted.length)], crop = s.plots[plot].crop;
    const before = this.level;
    const v = this.cropSell(crop);
    if (!this.storeCrop(crop, 1)) s.coins += this.cropPay(crop);
    s.lifetime.coins += v;
    this.earn('etc', v);
    this.marketAdd(crop, 1);
    this.noteLevel(before);
    this.petFxSeq = (this.petFxSeq || 0) + 1;
    if (live) this.petFx = [...(this.petFx || []).slice(-4), { n: this.petFxSeq, uid: d.uid, kind: 'fetch', plot, crop, emoji: CROP[crop].emoji }];
    this.addLog('🐶 {name|이} 밭에서 {crop}{emoji} 하나를 더 물어 왔어요', { name, crop: CROP[crop].name, emoji: CROP[crop].emoji });
  }
  // 하트 5개 토끼(성장)·고슴도치(비료) 집 둘레 PET_SKILL_RANGE 칸 안의 밭인지
  petSkillNear(species, n) {
    const s = this.state, t = plotTile(s.fields, n);
    const homes = this.petHomes(), mine = homes.filter(({ d, pet }) => petSpecies(pet) === species && petHearts(s.pets?.[d.uid]?.love) >= PET_SKILL_HEARTS && Math.hypot(d.i - t.i, d.j - t.j) <= PET_SKILL_RANGE);
    if (!mine.length) return 0; const capys = this.skilledCapys(homes); return capys.length && mine.some(({ d }) => this.capyFriend(d, capys)) ? CAPY_BOOST : 1;
  }
  get orderRate() { return this.hasSkilledPet('panda') ? 1 + (PANDA_ORDER_RATE - 1) * this.petBoost('panda') : 1; }
  get orderBonus() { return (1 + this.orderPet + this.relicFx.order) * (this.buffOn('order') ? 1 + BUFF_FX.order : 1) - 1; } // 📜 주문 대목 카드: 2배
  get orderPet() { return (this.hasSkilledPet('redpanda') ? REDPANDA_ORDER * this.petBoost('redpanda') : 0) + (this.hasSkilledPet('parrot') ? PARROT_ORDER * this.petBoost('parrot') : 0); } // 🐾 레서판다 + 🦜 앵무새
  hasSkilledPet(species) {
    return this.petHomes().some(({ d, pet }) => skillKey(pet) === species && petHearts(this.state.pets?.[d.uid]?.love) >= PET_SKILL_HEARTS);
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
    if (typeof uid === 'string') return this.treePetHomes().find((h) => h.d.uid === uid) || null;
    const d = this.decorByUid(uid), c = d && DECOR_BY_ID[d.id];
    return c?.pet ? { d, pet: c.pet, name: c.petName } : null;
  }
  // 쓰다듬기: 애정 +4 (같은 동물은 15초에 한 번). 반응은 화면이 늘 보여 줌
  // 🫧 동물이 비눗방울을 잡음 (화면이 알려 줌): 일지는 하루에 한 줄만
  petBubble(uid, now = Date.now()) {
    const home = this.petHome(uid), s = this.state;
    if (!home) return fail('여기엔 동물이 없어요');
    if (s.bubbleDay === localDay(now)) return { ok: true, logged: false };
    s.bubbleDay = localDay(now);
    this.addLog('🫧 {name|이} 비눗방울을 잡았어요!', { name: home.name });
    return { ok: true, logged: true };
  }
  petAnimal(uid) {
    const home = this.petHome(uid);
    if (!home) return fail('여기엔 동물이 없어요');
    const r = this.petRecord(uid), now = Date.now(), before = petHearts(r.love);
    let gained = 0;
    if (now - r.patAt >= PET_PAT_COOLDOWN_MS) {
      gained = this.addLove(r, PET_PAT_LOVE, now); // 오늘 한도를 채웠어도 쓰다듬기는 돌봄으로 셈 (애정이 줄지 않게)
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
    if (r.love < PET_LOVE_MAX && !this.loveRoom(r, now)) return fail('{name|은} 오늘 받을 애정을 다 채웠어요 — 내일 또 돌봐 주세요', { name: r.name || home.name });
    if (s.coins < PET_TREAT_COST) return fail('🪙 코인이 부족해요');
    s.coins -= PET_TREAT_COST;
    const gained = this.addLove(r, PET_TREAT_LOVE, now);
    r.treatAt = r.careAt = now;
    this.heartLog(home, before, r);
    return { ok: true, gained, hearts: petHearts(r.love) };
  }
  heartLog(home, before, r) {
    const h = petHearts(r.love);
    if (h > before) this.addLog('💕 {name|과} 더 친해졌어요 (하트 {h}개)', { name: r.name || home.name, h });
  }
  // 🥚 황금 닭장: 닭장마다 GOLDEN_EGG_EVERY_S 초에 알 하나 (주울 때까지 다음 알은 쉼). 치운 닭장의 기록은 지움
  advanceGoldenEggs(dt, live, rand = Math.random) {
    const s = this.state, eggs = (s.goldenEggs ||= {});
    const coops = s.decor.filter((d) => d.id === 'golden-coop'), alive = new Set(coops.map((d) => String(d.uid)));
    for (const k of Object.keys(eggs)) if (!alive.has(k)) delete eggs[k];
    let laid = 0;
    for (const d of coops) {
      const r = (eggs[d.uid] ||= { acc: 0, egg: false });
      if (r.egg) continue;
      r.acc += dt / GOLDEN_EGG_EVERY_S;
      if (r.acc < 1) continue;
      r.acc = 0;
      r.egg = true;
      // 숨길 자리: 닭장 가운데에서 GOLDEN_EGG_RANGE 칸 원 안 아무 데나 (넓이가 고르게 sqrt)
      const a = rand() * Math.PI * 2, k = Math.sqrt(rand()) * GOLDEN_EGG_RANGE;
      r.at = { di: Math.round(Math.cos(a) * k * 100) / 100, dj: Math.round(Math.sin(a) * k * 100) / 100 };
      laid++;
    }
    if (laid && !live) this.addLog('🥚 황금 닭이 농장 어딘가에 황금알을 숨겼어요');
  }
  get goldenEggCoins() {
    const lv = this.level;
    return Math.max(100, Math.round(rewardGap(lv) * GOLDEN_EGG_SHARE));
  }
  // 이 닭장의 알값: 처음 놓은 닭장은 제값, 두 번째부터는 GOLDEN_EGG_EXTRA 배
  goldenEggValue(uid) {
    const first = Math.min(...this.state.decor.filter((d) => d.id === 'golden-coop').map((d) => d.uid));
    return uid === first ? this.goldenEggCoins : Math.max(100, Math.round(this.goldenEggCoins * GOLDEN_EGG_EXTRA));
  }
  // 알 하나를 까서 나온 것을 받음 → { kind, n }
  crackGoldenEgg(uid, rand) {
    const s = this.state, r = s.goldenEggs[uid], value = this.goldenEggValue(uid);
    let roll = rand(), kind = GOLDEN_EGG_KINDS.at(-1).id;
    for (const q of GOLDEN_EGG_KINDS) { if (roll < q.w) { kind = q.id; break; } roll -= q.w; }
    const n = Math.max(1, Math.floor(value / REWARD_PER[kind]));
    r.egg = false;
    r.acc = 0;
    delete r.at;
    if (kind === 'coins') { s.coins += n; s.lifetime.coins += n; this.earn('etc', n); }
    else s.res[kind] += n;
    return { kind, n };
  }
  // 지금 나와 있는 황금알의 닭장 uid 들
  goldenEggsOut() { return this.state.decor.filter((d) => d.id === 'golden-coop' && this.state.goldenEggs?.[d.uid]?.egg).map((d) => d.uid); }
  collectGoldenEgg(uid, rand = Math.random) {
    const s = this.state, r = s.goldenEggs?.[uid];
    if (!s.decor.some((d) => d.id === 'golden-coop' && d.uid === uid)) return fail('황금 닭장이 없어요');
    if (!r?.egg) return fail('아직 황금알이 없어요');
    const before = this.level, { kind, n } = this.crackGoldenEgg(uid, rand);
    this.addLog({ coins: '🥚 황금알을 주웠어요 → +{n}🪙', sun: '🥚 황금알 속에서 아침햇볕이 나왔어요 → ☀️+{n}', water: '🥚 황금알 속에서 진짜이슬이 나왔어요 → 💧+{n}' }[kind], { n: n.toLocaleString() });
    this.noteLevel(before);
    return { ok: true, kind, n };
  }
  // 🔭 별똥별: 관측소가 있으면 밤 시간만 쌓아 별을 떨어뜨림 (바닥에 STAR_FALL_MAX 개까지). 관측소를 치우면 떨어진 별도 사라짐
  advanceStars(dt, live, now = Date.now(), rand = Math.random) {
    const st = (this.state.stars ||= freshStars());
    if (!this.state.decor.some((d) => d.id === 'observatory')) { st.fallen = []; return; }
    countSkies(st, now); // 🔭 별자리 찾기: 해가 질 때마다 별지도 한 장
    if (live && this.boosted && workSkies(st, dt)) this.addLog('🔭 Claude 가 2시간 일해서 별지도가 한 장 왔어요'); // + Claude 가 SKY.work 초 일할 때마다 한 장
    if (st.fallen.length >= STAR_FALL_MAX) { st.acc = Math.min(st.acc, st.need); return; }
    st.acc += nightSeconds(now - dt * 1000, now);
    let fell = 0;
    while (st.acc >= st.need && st.fallen.length < STAR_FALL_MAX) {
      st.acc -= st.need;
      st.need = Math.round(STAR_FALL_S * (0.5 + rand()));
      const a = rand() * Math.PI * 2, k = (0.35 + Math.sqrt(rand()) * 0.65) * STAR_RANGE; // 관측소 바로 밑은 비움
      st.fallen.push({ id: st.next++, di: Math.round(Math.cos(a) * k * 100) / 100, dj: Math.round(Math.sin(a) * k * 100) / 100 });
      fell++;
    }
    if (st.fallen.length >= STAR_FALL_MAX) st.acc = Math.min(st.acc, st.need);
    if (fell && !live) this.addLog('🌠 밤사이 별똥별 {n}개가 관측소 둘레에 떨어졌어요', { n: fell });
  }
  // 🌌 밤하늘 망아지: 관측소가 있고 별자리를 하나라도 다 켰으면 어느 아침 발자국이 생김 (규칙은 wild.js)
  get wildReady() {
    const s = this.state, got = s.stars?.got || {};
    return !DECOR_BY_ID[WILD.stable].soon && s.decor.some((d) => d.id === 'observatory') && Object.values(CONSTELLATIONS).flat().some((c) => (got[c.id] || 0) >= c.pts.length);
  }
  wildNight(now = Date.now()) { return nightHour(now); }
  get wildPass() { const w = this.state.wild; return !!w && w.step == null && !w.n && !w.wait && this.wildNight() && this.wildReady; } // 첫 발자국 전날 밤
  advanceWild(now = Date.now()) {
    const s = this.state;
    if (!s.wild) { if (this.wildReady) s.wild = freshWild(now); return; }
    if (s.wild.wait && !(s.inventory[WILD.stable] > 0)) s.wild.wait = false; // 마구간을 놓았음
    for (let k = 0; k < 60 && now >= s.wild.due; k++) { const at = s.wild.due; s.wild.due = nextMorning(at); this.wildDawn(at); }
    if (now >= s.wild.due) s.wild.due = nextMorning(now);
  }
  wildDawn(at = Date.now()) {
    const s = this.state, k = dawn(s.wild, at, this.wildReady);
    if (k === 'ate') this.addLog('🥕 밤사이 누가 당근을 먹고 갔어요');
    if (k !== 'home') return k;
    s.inventory[WILD.stable] = (s.inventory[WILD.stable] || 0) + 1;
    this.addLog('🌌 밤하늘 망아지가 별을 물고 와서 눌러앉았어요');
    this.pocketStar();
    return k;
  }
  wildCarrot() {
    const s = this.state, w = s.wild;
    if (w?.step == null) return fail('발자국이 사라졌어요');
    if (w.carrot) return fail('당근은 벌써 놔뒀어요');
    if (!(s.stock.carrot > 0)) return fail('창고에 당근이 없어요');
    s.stock.carrot -= 1; if (!s.stock.carrot) delete s.stock.carrot;
    w.carrot = true;
    return { ok: true };
  }
  wildScare(now = Date.now()) {
    const w = this.state.wild, v = wildView(w, this.wildNight(now));
    if (!v?.here) return fail('벌써 가 버렸어요');
    if (!v.last) w.scared = true; // 마지막 밤엔 눌러도 달아나지 않음
    return { ok: true, ran: w.scared };
  }
  // 🦄 네 계절의 별자리를 모두 찾으면 별지도에 없는 별들이 떠오름 (규칙은 unicorn.js · 농장에 한 번뿐)
  advanceUnicorn(now = Date.now()) {
    const s = this.state, got = s.stars?.got || {}, u = s.unicorn;
    if (u?.done && !u.home && s.decor.some((d) => d.id === UNICORN_STABLE)) u.home = true;
    if (u || !Object.values(CONSTELLATIONS).flat().every((c) => (got[c.id] || 0) >= c.pts.length)) return;
    s.unicorn = { at: now };
    this.addLog('✨ 별지도에 없는 별들이 밤하늘에 떠올랐어요');
  }
  unicornOpen(met = false, now = Date.now(), rand = Math.random) {
    const u = this.state.unicorn;
    if (!u || u.done) return fail('밤하늘에 새로운 별이 없어요');
    if (met) u.met = true;
    return { ok: true, fresh: openLinks(u, now, rand) };
  }
  unicornLink(w, now = Date.now()) {
    const r = linkWay(this.state.unicorn, w, now);
    if (!r) return fail('여기엔 빛줄기가 없어요');
    this.unicornStep(r.did, now);
    return { ok: true, ...r };
  }
  unicornHint(now = Date.now(), rand = Math.random) {
    const st = this.state.stars, u = this.state.unicorn;
    if (!(st?.hint > 0)) return fail('길잡이별이 없어요');
    const r = guideLink(u, now, rand); if (!r) return fail('길잡이별은 하룻밤에 하나만 띄울 수 있어요');
    st.hint -= 1; this.unicornStep(r.did, now);
    return { ok: true, ...r };
  }
  // 별자리 하나를 다 이음 (마지막이면 유니콘이 내려옴)
  unicornStep(did, now) {
    if (did === 'done') this.finishUnicorn(now);
    if (did === 'step') this.addLog('✨ 유니콘자리를 이었어요 ({n}/{m})', { n: this.state.unicorn.step, m: UNI.poses.length });
  }
  // 다 이음: 유니콘이 마구간과 함께 농장으로 내려옴
  finishUnicorn(now = Date.now()) {
    const s = this.state;
    Object.assign(s.unicorn, { done: now, news: true });
    s.inventory[UNICORN_STABLE] = (s.inventory[UNICORN_STABLE] || 0) + 1;
    this.addLog('🦄 유니콘이 은빛으로 달려 농장으로 내려왔어요');
  }
  // 🎩 네 계절의 물의 주인을 모두 잡았다 놓아주면 용왕의 심부름꾼이 찾아옴 (농장에 한 번뿐 · 벽보를 놓으면 거기서 지냄)
  advanceEnvoy(now = Date.now()) {
    const s = this.state; if (s.byeol || !Object.keys(LORDS).every((k) => s.lord?.got?.[k] > 0)) return false;
    s.byeol = { at: now, news: true }; s.inventory[ENVOY_HOME] = (s.inventory[ENVOY_HOME] || 0) + 1;
    this.addLog('🎩 용왕님의 심부름꾼 별주부가 물길을 따라왔어요 — 토끼 찾는 벽보를 놓아 주면 거기서 지내요'); return true;
  }
  byeolSeen() { if (this.state.byeol) delete this.state.byeol.news; return { ok: true }; }
  get byeolView() { const s = this.state; return s.byeol ? { news: !!s.byeol.news, wait: s.inventory[ENVOY_HOME] > 0 } : null; }
  // 하트 5개 별주부: 쓴 미끼를 차곡차곡 세어 다섯 개째마다 하나를 돌려줌
  saveBait() {
    if (!this.hasSkilledPet(ENVOY)) return undefined; const f = this.baitBox; f.keep = (f.keep || 0) + ENVOY_BAIT * this.petBoost(ENVOY);
    if (f.keep < 1 - 1e-9) return undefined; f.keep = Math.max(0, f.keep - 1); f.bait++; return true;
  }
  unicornSeen() { if (this.state.unicorn) delete this.state.unicorn.news; return { ok: true }; }
  wildSeen() { if (this.state.wild) this.state.wild.news = null; return { ok: true }; }
  // 별 하나 몫 코인 (지금 레벨 구간 × STAR_SHARE)
  get starCoins() {
    const lv = this.level;
    return Math.max(100, Math.round(rewardGap(lv) * STAR_SHARE));
  }
  get dustCoins() { return Math.max(100, Math.round(this.starCoins * STAR_DUST)); }
  get dustSun() { return Math.max(1, Math.floor(this.starCoins * STAR_DUST_SUN / REWARD_PER.sun)); }
  // 별가루 n개를 out 에 더함 (코인·☀️ 는 부르는 쪽에서 상태에 넣음)
  dustInto(out, n, k = 1) { // k: 별가루 하나 몫의 배수 (별폭풍 유성은 STORM_DUST_K)
    const v = Math.max(1, Math.round(this.dustCoins * k)), sun = Math.max(1, Math.floor(this.dustSun * k)), st = (this.state.stars ||= freshStars());
    st.dust = (st.dust || 0) + n; out.dust += n; out.coins += v * n; out.dustCoins += v * n; out.sun += sun * n;
    return out;
  }
  // 🗺️ 스쳐 가던 별이 흘린 보물지도 (mapsOut 부터 · 별 등급은 땅에서 나올 때와 같은 비율) → { map: { star, theme } } 또는 null
  starMap(rand) {
    if (!this.mapsOut || rand() >= STAR_MAP_P) return null;
    const m = this.addMap(rand);
    this.addLog('🗺️ 별똥별이 고대 보물지도를 떨어뜨리고 갔어요 (★{n})', { n: m.star });
    return { map: { star: m.star, theme: m.theme } };
  }
  collectStar(id, now = Date.now()) {
    const st = this.state.stars;
    const i = st?.fallen?.findIndex((f) => f.id === id) ?? -1;
    if (i < 0) return fail('여기엔 별이 없어요');
    st.fallen.splice(i, 1);
    return { ok: true, n: 1, season: this.seasonAt(now), hint: this.pocketStar() };
  }
  // ⭐ 길잡이별: 주운 별을 넣어 두었다가 별자리 찾기에서 하나씩 띄움
  pocketStar(n = 1) { const st = (this.state.stars ||= freshStars()); return (st.hint = (st.hint || 0) + n); }
  // 🔭 별자리 찾기 (규칙은 star-sky.js)
  skyOpen(now = Date.now(), rand = Math.random) {
    const st = (this.state.stars ||= freshStars());
    if (!this.state.decor.some((d) => d.id === 'observatory')) return fail('별 관측소가 없어요');
    countSkies(st, now);
    if ((!st.sky?.stars || st.sky.done) && st.skies > 0) { newSky(st, this.seasonAt(now), rand); return { ok: true, fresh: true }; }
    return { ok: true };
  }
  skyPick(a, b, rand = Math.random) {
    const st = this.state.stars, r = st?.sky && pickSky(st, a, b, rand);
    if (!r) return fail('여기엔 별이 없어요');
    return { ok: true, ...r, ...(r.did === 'done' && { prize: this.finishSky(rand) }) };
  }
  skyHint(rand = Math.random) {
    const st = this.state.stars;
    if (!st?.sky || st.sky.done) return fail('찾을 별자리가 없어요');
    if (!(st.hint > 0)) return fail('길잡이별이 없어요');
    const help = guideStar(st.sky, rand); if (!help) return fail('길잡이별은 다 알려 줬어요');
    st.hint -= 1;
    return { ok: true, help };
  }
  // 찾은 별자리 → 보상. 처음 찾은 것은 완성(별 하나에 starCoins), 이미 찾은 것은 별 수만큼 별가루 + SKY_MAP_P 로 🗺️ 보물지도 (mapsOut 부터)
  finishSky(rand = Math.random) {
    const s = this.state, st = s.stars, c = CONSTELLATION[st.sky.id], list = CONSTELLATIONS[c.season], before = this.level;
    const out = { id: c.id, fresh: (st.got[c.id] || 0) < c.pts.length, seasonDone: false, dust: 0, coins: 0, fert: 0, sun: 0, dustCoins: 0 };
    st.solved = (st.solved || 0) + 1;
    if (out.fresh) {
      st.got[c.id] = c.pts.length; out.coins = this.starCoins * c.pts.length;
      this.addLog('🌟 {emoji} {name} 완성! → +{c}🪙', { emoji: c.emoji, name: c.name, c: out.coins.toLocaleString() });
      if (list.every((x) => (st.got[x.id] || 0) >= x.pts.length)) { out.seasonDone = true; out.fert = STAR_SEASON_FERT; this.addLog('🔭 이번 계절 별자리를 모두 채웠어요! → 🧪+{f}', { f: STAR_SEASON_FERT }); this.advanceUnicorn(); }
    } else {
      this.dustInto(out, c.pts.length);
      this.addLog('✨ 별 {n}개가 별가루가 되어 흩어졌어요 → +{c}🪙 ☀️+{s}', { n: out.dust, c: out.dustCoins.toLocaleString(), s: out.sun.toLocaleString() });
      if (this.mapsOut && rand() < SKY_MAP_P[mixOf(st.sky.n)]) { const m = this.addMap(rand); out.map = { star: m.star, theme: m.theme }; this.addLog('🗺️ 다시 찾은 별자리가 고대 보물지도를 떨어뜨렸어요 (★{n})', { n: m.star }); }
    }
    s.coins += out.coins; s.lifetime.coins += out.coins; this.earn('etc', out.coins);
    s.res.fert += out.fert; s.lifetime.fert += out.fert; s.res.sun += out.sun;
    this.noteLevel(before);
    return (st.sky.prize = out);
  }
  // 하늘을 스쳐 가는 별 잡기 (화면이 볼 때만 띄움): 밤·관측소가 있을 때, STAR_CATCH_GAP_S 에 한 번까지
  catchStar(now = Date.now(), rand = Math.random) {
    const st = (this.state.stars ||= freshStars());
    const storm = this.buffOn('storm', now); // 🌠 별폭풍 카드: 관측소·밤 없이도
    if (!storm && !this.state.decor.some((d) => d.id === 'observatory')) return fail('별 관측소가 없어요');
    if (!storm && !nightHour(now)) return fail('별똥별은 밤에만 떨어져요');
    if (now - (st.lastCatch || 0) < (storm ? STORM_CATCH_GAP_S : STAR_CATCH_GAP_S) * 1000) return fail('별이 너무 빨리 지나갔어요');
    st.lastCatch = now;
    st.caught = (st.caught || 0) + 1;
    // 지나가는 별은 별자리를 켜지 않고 ✨ 별가루 하나 (기록은 남기지 않음 — 화면에서 바로 보임)
    const before = this.level, out = this.dustInto({ season: this.seasonAt(now), lit: [], done: [], seasonDone: false, dust: 0, coins: 0, fert: 0, sun: 0, dustCoins: 0, passing: true, storm }, 1, storm ? STORM_DUST_K : 1);
    this.state.coins += out.coins; this.state.lifetime.coins += out.coins; this.state.res.sun += out.sun;
    this.earn('etc', out.coins);
    this.noteLevel(before);
    return { ok: true, n: 1, ...out, ...(storm ? null : this.starMap(rand)) };
  }
  // ⛏️ 발굴: 발굴지가 있고 Claude 가 일하는 동안(boosted) 흐른 시간만 쌓아 삽을 모음 (SITE.max 자루까지). 발굴지를 치워도 삽과 흙판은 그대로
  advanceDig(dt, live) {
    const g = (this.state.dig ||= freshDig());
    if (!this.state.decor.some((d) => d.id === 'dig-site')) return;
    if (!g.site) this.startSite();
    if ((g.shovel || 0) >= SITE.max) { g.acc = Math.min(g.acc, SITE.every); return; }
    if (live && this.boosted) g.acc += dt;
    while (g.acc >= SITE.every && (g.shovel || 0) < SITE.max) { g.acc -= SITE.every; g.shovel = (g.shovel || 0) + 1; }
  }
  // 흙판을 처음 엶: 삽 SITE.start 자루. 옛 방식(~0.21)으로 구덩이에 나와 있던 조각과 맞추다 만 조각은 하나에 삽 SITE.swap 자루로 바꿔 줌
  startSite() {
    const g = this.state.dig, half = Object.entries(g.got).filter(([, n]) => n < RELIC_PIECES), loose = g.shards.length + half.reduce((s, [, n]) => s + n, 0);
    for (const [id] of half) delete g.got[id];
    g.shards = []; g.shovel = Math.min(SITE.max, (g.shovel || 0) + SITE.start + loose * SITE.swap); this.openSite();
    if (loose) this.addLog('⛏️ 발굴지에 흙판이 열렸어요 — 모아 둔 유물 조각 {n}개는 삽 {m}자루로 바꿨어요', { n: loose, m: loose * SITE.swap });
  }
  // 맞춘 유물들의 영구 효과 합 { grow, gain, sell, order }
  get relicFx() { return relicFxOf(this.state?.dig?.got, this.state?.dig?.gold); }
  get antiqueCoins() { return Math.max(100, Math.round(rewardGap(this.level) * DIG_ANTIQUE_SHARE)); }
  // 다 맞춘 유물 중 아직 받침대 소품을 안 준 것을 보관함에 넣음 → 넣은 소품 id 들
  grantRelicStands() {
    const s = this.state, g = s.dig;
    if (!g?.got) return [];
    g.stand ||= {}; g.standGold ||= {};
    const out = [], give = (d) => { (s.inventory ||= {})[d] = (s.inventory[d] || 0) + 1; out.push(d); };
    for (const [id, n] of Object.entries(g.got)) {
      if (!RELIC[id] || n < RELIC_PIECES) continue;
      if (!g.stand[id]) { g.stand[id] = 1; give(relicStandId(id)); }
      if ((g.gold?.[id] || 0) >= RELIC_PIECES && !g.standGold[id]) { g.standGold[id] = 1; give(relicGiltId(id)); }
    }
    return out;
  }
  // (옛 방식 ~0.21 · 이제 새 조각은 안 나옴) 조각 하나 줍기 → 지금 계절의 덜 맞춘 유물 하나에 무작위로. { relic, k: 맞춘 조각 수, gold, map, done, stand, seasonDone, fert, antique, coins }
  collectShard(id, now = Date.now(), rand = Math.random) {
    const s = this.state, g = (s.dig ||= freshDig()), i = g.shards.findIndex((x) => x.id === id);
    if (i < 0) return fail('여기엔 조각이 없어요');
    g.shards.splice(i, 1);
    const season = this.seasonAt(now), list = RELICS[season], before = this.level;
    const out = { ok: true, season, relic: null, k: 0, gold: false, gilt: false, gk: 0, giltDone: false, map: false, done: false, stand: null, seasonDone: false, fert: 0, antique: false, coins: 0 };
    if (this.hasSkilledPet('gumiho') && rand() < gumihoStoneP(this.growOf('gumiho')) * this.petBoost('gumiho')) { this.expBag.stone++; out.stone = 1; } // 🌙 구미호가 찾아 준 강화 원석
    g.mapMiss = (g.mapMiss || 0) + 1;
    if (rand() < DIG_MAP_P || g.mapMiss >= DIG_MAP_SURE) { delete g.mapMiss; const m = this.addMap(); out.map = true; out.mapStar = m.star; out.mapTheme = m.theme; this.addLog('🗺️ 흙 속에서 고대 보물지도가 나왔어요 (★{n})', { n: out.mapStar }); }
    const left = list.filter((x) => (g.got[x.id] || 0) < RELIC_PIECES);
    const dull = left.length ? [] : list.filter((x) => ((g.gold ||= {})[x.id] || 0) < RELIC_PIECES);
    if (dull.length && rand() < DIG_GILT_P) { // ✨ 다 복원한 계절: 금빛 조각
      const r = dull[Math.min(dull.length - 1, Math.floor(rand() * dull.length))];
      g.gold[r.id] = (g.gold[r.id] || 0) + 1;
      this.relicGilt(r, out);
      return out;
    }
    if (!left.length) {
      this.sellAntique(out, rand);
      this.noteLevel(before);
      return out;
    }
    const r = left[Math.min(left.length - 1, Math.floor(rand() * left.length))];
    out.gold = rand() < DIG_GOLD_P;
    g.got[r.id] = Math.min(RELIC_PIECES, (g.got[r.id] || 0) + (out.gold ? 2 : 1));
    Object.assign(out, { relic: r.id, k: g.got[r.id] });
    if (g.got[r.id] >= RELIC_PIECES) this.relicDone(r, out);
    return out;
  }
  // 조각을 다 맞춘 유물: 받침대에 올리고, 그 계절을 다 찾았으면 🧪 덤
  relicDone(r, out) {
    const s = this.state, g = s.dig, fx = RELIC_FX[r.fx];
    out.done = true;
    out.stand = this.grantRelicStands()[0] || null;
    this.addLog('🏺 {name} 복원! 진열대에 올렸어요 → {e} {fx} +{p}%', { name: r.name, e: fx.emoji, fx: fx.name, p: Math.round(r.v * 100) });
    if (RELICS[RELIC[r.id].season].every((x) => (g.got[x.id] || 0) >= RELIC_PIECES)) {
      out.seasonDone = true; out.fert = DIG_SEASON_FERT;
      s.res.fert += DIG_SEASON_FERT; s.lifetime.fert += DIG_SEASON_FERT;
      this.addLog('⛏️ 이번 계절 지층의 유물을 모두 찾았어요! → 🧪+{f}', { f: DIG_SEASON_FERT });
    }
  }
  // 금빛 조각을 칠한 뒤: 다 칠했으면 금빛 복원
  relicGilt(r, out) {
    const g = this.state.dig;
    Object.assign(out, { relic: r.id, k: RELIC_PIECES, gilt: true, gk: g.gold[r.id] });
    if (g.gold[r.id] < RELIC_PIECES) return;
    const fx = RELIC_FX[r.fx];
    out.giltDone = true;
    out.stand = this.grantRelicStands()[0] || null;
    this.addLog('✨ {name} 금빛 복원! → {e} {fx} +{p}%', { name: r.name, e: fx.emoji, fx: fx.name, p: Math.round(r.v * DIG_GILT_FX * 100) });
  }
  // 골동품으로 팔기: 🪙·☀️·💧·🧪 중 하나 (황금알과 같은 환산) · k 는 몇 개어치
  sellAntique(out, rand, k = 1) {
    const s = this.state, g = s.dig, kind = REWARD_KINDS[Math.min(REWARD_KINDS.length - 1, Math.floor(rand() * REWARD_KINDS.length))].id, n = Math.max(1, Math.floor(this.antiqueCoins * k / REWARD_PER[kind]));
    Object.assign(out, { antique: true, kind, n, coins: kind === 'coins' ? n : 0 });
    g.antique = (g.antique || 0) + 1;
    if (kind === 'coins') { s.coins += n; s.lifetime.coins += n; this.earn('etc', n); }
    else { s.res[kind] += n; if (kind === 'fert') s.lifetime.fert += n; }
  }
  // ⛏️ 골라 파기. 흙판 한 층의 규칙은 src/dig-site.js
  //   묻히는 유물 셋: 아직 못 찾은 것 먼저, 그다음 금빛을 덜 칠한 것. 처음 찾으면 복원, 다시 찾으면 금빛 두 겹, 금빛까지 다 됐으면 골동품 다섯 개어치
  siteRelics(season, rand, again = []) { // again: 바로 위층에서 놓친 것 — 같은 순위면 먼저
    const g = this.state.dig, rank = (r) => ((g.got[r.id] || 0) < RELIC_PIECES ? 0 : ((g.gold ||= {})[r.id] || 0) < RELIC_PIECES ? 1 : 2);
    return RELICS[season].map((r) => [rank(r), again.includes(r.id) ? -1 : rand(), r.id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 3).map((x) => x[2]);
  }
  openSite(now = Date.now(), rand = Math.random, season = null) {
    const g = (this.state.dig ||= freshDig()), depth = (g.site?.depth || 0) + 1, at = season || g.site?.season || null;
    const first = !g.site && !g.pickKnown, miss = (g.site?.relics || []).filter((r) => r.hit < SITE.cells && !(r.junk && r.hit)).map((r) => r.id), ids = this.siteRelics(at || this.seasonAt(now), rand, miss); // 첫 유물을 찾아 본 적이 없으면 작은 판에 하나만
    g.site = newSite(first ? ids.slice(0, 1) : ids, rand, depth, first ? FIRST : SITE); if (at) g.site.season = at;
    if (!first) { // 진짜는 없거나 하나, 가끔 둘이나 셋 (깊은 방은 하나나 둘, 가끔 셋이나 꽝) — 나머지는 고물
      const L = g.site.relics.map((r) => [rand(), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); for (const r of L.slice(realCount(rand(), deepOf(g.site) ? DEEP.real : undefined))) if (JUNK[r.id]) r.junk = true;
    }
    return g.site;
  }
  pickCell(cell, rand = Math.random) {
    const g = this.state.dig, S = g?.site, before = this.level;
    if (!S || !this.state.decor.some((d) => d.id === 'dig-site')) return fail('발굴지가 없어요');
    if (!Number.isInteger(cell) || cell < 0 || cell >= siteSize(S) || S.dug[cell] != null) return fail('이미 판 자리예요');
    if (siteOver(S)) return fail('등불이 꺼졌어요');
    if (!(g.shovel >= 1)) return fail('삽을 다 썼어요');
    g.shovel--;
    const hit = digAt(S, cell), out = { ok: true, cell, at: hit.relic, piece: hit.k, whole: hit.whole, find: hit.find, relic: null }, deep = 1 + 0.2 * Math.log2(S.depth); // 깊을수록 값지되 폭은 줄어듦
    if (this.hasSkilledPet('gumiho') && rand() < gumihoStoneP(this.growOf('gumiho')) * this.petBoost('gumiho')) { this.expBag.stone++; out.stone = 1; }
    g.mapMiss = (g.mapMiss || 0) + 1;
    if (rand() < SITE.mapP || g.mapMiss >= SITE.mapSure) { delete g.mapMiss; const m = this.addMap(); out.map = true; out.mapStar = m.star; out.mapTheme = m.theme; this.addLog('🗺️ 흙 속에서 고대 보물지도가 나왔어요 (★{n})', { n: out.mapStar }); }
    if (hit.find === 'antique') this.sellAntique(out, rand, 2 * deep);
    if (hit.find === 'stone') { out.stone = (out.stone || 0) + 2; this.expBag.stone += 2; }
    if (hit.whole && S.relics[hit.relic].junk) { // 유물인 줄 알았는데 고물: 처음이면 도감에, 또 나오면 푼돈
      const id = out.junk = S.relics[hit.relic].id, J = (g.junk ||= {}), s = this.state; out.junkNew = !J[id]; J[id] = (J[id] || 0) + 1; g.pickKnown = true;
      if (!out.junkNew) { out.kind = 'coins'; out.n = out.coins = Math.max(1, Math.round(this.antiqueCoins * JUNK_SELL)); s.coins += out.n; s.lifetime.coins += out.n; this.earn('etc', out.n); }
    } else if (hit.whole) {
      const r = RELIC[S.relics[hit.relic].id]; out.relic = r.id; g.pickKnown = true;
      if ((g.got[r.id] || 0) < RELIC_PIECES) { g.got[r.id] = RELIC_PIECES; this.relicDone(r, out); }
      else if (((g.gold ||= {})[r.id] || 0) < RELIC_PIECES) { g.gold[r.id] = Math.min(RELIC_PIECES, (g.gold[r.id] || 0) + 2); this.relicGilt(r, out); }
      else this.sellAntique(out, rand, 5 * deep);
    }
    out.clear = siteClear(S); out.over = siteOver(S);
    if (out.clear && deepOf(S) && !S.won) { // 깊은 방을 다 찾음: 보물지도 한 장은 꼭
      S.won = true; g.deepWon = (g.deepWon || 0) + 1; const m = this.addMap(); out.prize = { star: m.star, theme: m.theme };
      this.addLog('🗺️ 깊은 방을 열고 고대 보물지도를 찾았어요 (★{n})', { n: m.star });
    }
    this.noteLevel(before);
    return out;
  }
  // 유물 셋을 다 찾았거나 등불이 꺼졌거나, 남은 것이 모두 고물인 층(삽 SKIP 자루)에서 한 층 아래로 (덤이 남아 있어도 내려갈 수 있음 — 더 팔지 내려갈지 고르는 맛)
  pickDown(now = Date.now(), rand = Math.random) {
    const S = this.state.dig?.site;
    if (!S || !siteClear(S) && !siteOver(S) && !siteSkip(S)) return fail('아직 유물이 묻혀 있어요');
    if (siteSkip(S)) { if (!(this.state.dig.shovel >= SKIP)) return fail('삽이 모자라요'); this.state.dig.shovel -= SKIP; } // 남은 것이 모두 고물
    this.openSite(now, rand);
    return { ok: true, depth: this.state.dig.site.depth };
  }
  digView() {
    const g = this.state.dig || freshDig(), on = this.state.decor.some((d) => d.id === 'dig-site');
    return {
      shards: g.shards.map((x, k) => ({ id: x.id, at: x.at ?? k })), got: { ...g.got }, gold: { ...(g.gold || {}) }, ...(g.junk ? { junk: { ...g.junk } } : {}), antique: g.antique || 0, maps: this.mapStars, giltFx: DIG_GILT_FX,
      fx: this.relicFx, antiqueCoins: this.antiqueCoins, seasonFert: DIG_SEASON_FERT, pieces: RELIC_PIECES,
      left: on && (g.shovel || 0) < SITE.max ? Math.max(0, Math.round(SITE.every - g.acc)) : null, every: SITE.every, // 다음 삽까지 일할 초 · 삽 하나에 드는 초
      digging: on && this.boosted && (g.shovel || 0) < SITE.max,
      ...(g.site ? { site: { ...siteView(g.site), shovel: g.shovel || 0, max: SITE.max, wins: g.deepWon || 0 } } : {}),
    };
  }
  // ───────── 🗺️ 보물지도 원정 (0.20.0 샘플 — public/expedition.js 의 규칙) ─────────
  // state.exp: null | { phase: 'party'|'run'|'done', star, theme, seed, step, nodes, party: [{ uid, pet, name, role, lv, hp, max, atk, agi, front, key }],
  //   pos: 지금 방 id (출발 전 null), path: 지나온 방들, loot: { coins, maps, stone }, xp: 원정대가 받을 경험치, event: 고르는 중인 사건, result }
  // 0.20.0 (모두 없어도 되는 칸): state.expBag { stone 💎, potion 🧪, fish 🐟 먹이통, luck 🍀 네잎클로버, ward 🛡️ 이끼 부적, bell 🔔 깨우는 방울, pill 🌟 영단 } · pets[uid].pill 먹은 영단 수 · state.expPillDry 영단이 안 나온 만큼 · state.expTrophy 얻은 🗿 보스 전리품 (치우거나 팔아도 다시 안 줌) · state.expBest 깬 가장 높은 별 · pets[uid].plus 강화 단계 · pets[uid].fails 이번 단계에서 실패한 횟수
  //   state.expGuided 촌장의 낡은 지도(별 0)를 깼음 · state.expPieces 모은 🧩 새 땅 지도 조각 · state.expPieceMiss ★2 보스에게서 못 얻은 횟수 · state.expGuideGot 깨기 전에 물러나며 이미 받은 몫 { coins, stone, xp } · state.expGym 훈련 자리의 펫 uid 들 (EXP_GYM 까지) · pets[uid].meal { day, n } 오늘 먹은 특훈 먹이
  expLv(r) { return Math.min(lvCap(r?.pill), r?.lv || EXP_START_LV); }
  // 하트 5개를 한 번이라도 찍은 펫 (애정은 돌보지 않으면 조금씩 줄어서 지금 하트로만 보면 원정대가 들쭉날쭉) · 예전 저장은 펫 도감의 최고 하트로
  expOk(r, pet) {
    return !!r && !!SPECIES_ROLE[speciesOf(pet)] && this.fiveOnce(r, pet); // 원정 역할이 없는 동물(탈것)은 싸우러 못 감
  }
  fiveOnce(r, pet) {
    if (petHearts(r.love) >= EXP_HEARTS) r.five = 1;
    return !!r.five || (this.state.petsSeen?.[pet]?.hearts || 0) >= EXP_HEARTS;
  }
  // 🐴 탈것: 농부가 타고 가는 동물 (싸우지 않고 자리도 안 차지함 · state.expRide 타기로 한 말의 uid)
  mounts() { return this.petHomes().filter(({ pet }) => MOUNTS[pet]).map(({ d, pet, name }) => { const r = this.state.pets?.[d.uid]; return { uid: d.uid, pet, name: r?.name || name, hearts: petHearts(r?.love || 0), ok: !!r && this.fiveOnce(r, pet) }; }).sort((a, b) => b.ok - a.ok); }
  get ride() { return this.mounts().find((m) => m.ok && String(m.uid) === String(this.state.expRide)) || null; }
  expRide(uid) { // 타기 (uid 없이 부르면 내리기)
    const s = this.state; if (s.exp?.phase === 'run') return fail('야영지에서 타고 내릴 수 있어요');
    if (uid == null) { delete s.expRide; return { ok: true }; }
    const m = this.mounts().find((x) => String(x.uid) === String(uid)); if (!m) return fail('탈 수 있는 동물이 없어요'); if (!m.ok) return fail('하트를 다섯 개 채우면 태워 줘요');
    s.expRide = m.uid; return { ok: true, ride: m.pet };
  }
  // 아직 못 가는 펫: 하트가 다섯 개 안 찬 아이들 (야영지 목록 끝에 흐리게 · 하트 많은 순)
  expShy() {
    const s = this.state;
    return this.petHomes().flatMap(({ d, pet, name }) => { const r = s.pets?.[d.uid]; return this.expOk(r, pet) || !SPECIES_ROLE[speciesOf(pet)] ? [] : [{ uid: d.uid, pet, name: r?.name || name, hearts: petHearts(r?.love || 0) }]; }).sort((a, b) => b.hearts - a.hearts);
  }
  // 원정 갈 수 있는 펫: 하트 5개 · 쉬는 중이면 rest(남은 ms)
  expRoster(now = Date.now()) {
    const s = this.state;
    return this.petHomes().flatMap(({ d, pet, name }) => {
      const r = s.pets?.[d.uid];
      if (!this.expOk(r, pet)) return [];
      const lv = this.expLv(r), plus = r.plus || 0, grow = this.growOf(pet), land = this.mossPowerOf(d), st = petStats(pet, lv, plus, grow, land);
      return [{ uid: d.uid, pet, name: r.name || name, role: roleOf(pet), lv, plus, grow, land, chance: plusChance(plus, r.fails), xp: Math.floor(r.xp || 0), need: lv >= lvCap(r.pill) ? 0 : xpNeed(lv), ...st, power: powerOf(st), rest: Math.max(0, (r.restUntil || 0) - now), gym: this.gym.includes(String(d.uid)), meals: this.mealsLeft(r, now), food: this.foodOf(pet) }];
    });
  }
  // 🏋️ 훈련 자리: 치운 집·없는 펫은 빼고 셈
  get gym() { const home = new Set(this.petHomes().map(({ d }) => String(d.uid))); return (this.state.expGym || []).map(String).filter((u) => home.has(u)); }
  expTrain(uid) { // 세우기 ↔ 내려오기
    const id = String(uid), now = this.gym, home = this.petHomes().find(({ d }) => String(d.uid) === id);
    if (now.includes(id)) { this.state.expGym = now.filter((u) => u !== id); return { ok: true, on: false }; }
    if (!home || !this.expOk(this.state.pets?.[home.d.uid], home.pet)) return fail('하트 5개 펫만 훈련할 수 있어요');
    if (now.length >= EXP_GYM) return fail('훈련 자리가 꽉 찼어요');
    this.state.expGym = [...now, id];
    return { ok: true, on: true };
  }
  // 🍚 특훈 먹이: 훈련 자리의 펫에게 그 동물이 좋아하는 먹이(EXP_FOOD)를 먹여 바로 경험치 (펫마다 하루 EXP_MEAL.day 끼)
  mealsLeft(r, now = Date.now()) { return Math.max(0, EXP_MEAL.day - (r.meal?.day === localDay(now) ? r.meal.n : 0)); }
  // 그 동물이 한 끼에 먹는 것 { id, n, have } — 물고기가 없으면 대신 먹을 것
  foodOf(pet) {
    const have = (id) => (id === 'fish' ? this.state.expBag?.fish || 0 : this.state.stock[id] || 0), [id, n, alt] = EXP_FOOD[speciesOf(pet)] || EXP_FOOD.dog;
    return alt && have(id) < n ? { id: alt[0], n: alt[1], have: have(alt[0]) } : { id, n, have: have(id) };
  }
  expMeal(uid, now = Date.now()) {
    const id = String(uid), home = this.gym.includes(id) && this.petHomes().find(({ d }) => String(d.uid) === id), r = home && this.state.pets?.[home.d.uid], st = this.state.stock;
    if (!r) return fail('훈련 자리의 펫만 먹일 수 있어요');
    if (this.expLv(r) >= lvCap(r.pill)) return fail('최대 레벨이에요. 영단으로 한계를 풀어 주세요');
    if (!this.mealsLeft(r, now)) return fail('오늘은 배불러요');
    const food = this.foodOf(home.pet);
    if (food.have < food.n) return fail('먹이가 모자라요');
    if (food.id === 'fish') this.expBag.fish -= food.n; else if (!(st[food.id] -= food.n)) delete st[food.id];
    const day = localDay(now), xp = mealXp(this.expLv(r)); r.meal = { day, n: (r.meal?.day === day ? r.meal.n : 0) + 1 };
    return { ok: true, xp, food: food.id, up: this.expGainXp(r, xp, home.name), lv: r.lv };
  }
  // 훈련: Claude 가 일하는 동안 하트 5개 펫 모두 경험치 (훈련 자리에 서 있으면 EXP_GYM_K 배)
  advanceTraining(dt, live) {
    if (!live || !this.boosted) return;
    const s = this.state, gym = this.gym;
    for (const { d, pet, name } of this.petHomes()) { const r = s.pets?.[d.uid]; if (this.expOk(r, pet)) this.expGainXp(r, (dt / 3600) * EXP_TRAIN_XP_H * (gym.includes(String(d.uid)) ? EXP_GYM_K : 1), name); }
  }
  // 🔮🥚 농장에 놓인 여우구슬·얼음 알: wait 초가 지나면 주인이 깨어남 (Claude 가 일하면 WAKE_FAST 배 빨리). work 는 예전 저장 그대로 '빠른 속도로 센 초'
  advanceBead(dt, live, now = Date.now()) {
    const s = this.state; if (!live) return;
    for (const L of LEGENDS) {
      const b = s[L.key]; if (!b?.got || b.at || !s.decor.some((d) => d.id === L.id)) continue;
      b.work = (b.work || 0) + (this.boosted ? dt : dt / WAKE_FAST); if (b.work * WAKE_FAST < L.wait) continue;
      b.at = now; delete b.work; this.addLog({ foxBead: '🌙 긴 잠에서 깨어났어요: {name}', iceEgg: '🐣 알을 깨고 나왔어요: {name}' }[L.key], { name: DECOR_BY_ID[L.id].petName });
    }
  }
  // 화면용: 깨어난 때 · 아직이면 남은 초 (Claude 가 일하면 1초에 WAKE_FAST 초씩 줄어듦) · 안 놓았으면 null
  legendView(L) { const s = this.state, b = s[L.key]; return b?.at ? { at: b.at } : b?.got && s.decor.some((d) => d.id === L.id) ? { left: Math.ceil(L.wait - (b.work || 0) * WAKE_FAST) } : null; }
  expGainXp(r, xp, name) {
    r.lv = this.expLv(r); r.xp = (r.xp || 0) + xp;
    let up = 0; const cap = lvCap(r.pill);
    while (r.lv < cap && r.xp >= xpNeed(r.lv)) { r.xp -= xpNeed(r.lv); r.lv++; up++; }
    if (r.lv >= cap) { r.xp = 0; if (up) this.addLog('🌟 {name|이} 최대 레벨 {n}에 도달했어요. 영단으로 한계를 풀 수 있어요', { name: r.name || name, n: cap }); }
    return up;
  }
  // 🌟 영단 먹이기: 최대 레벨에 도달한 펫만 (아직 클 수 있는 펫에게 헛되이 쓰지 않게)
  expPill(uid) {
    const b = this.expBag, home = this.petHomes().find(({ d }) => String(d.uid) === String(uid)), r = home && this.state.pets?.[home.d.uid];
    if (!r || !this.expOk(r, home.pet)) return fail('하트 5개 펫만 먹일 수 있어요');
    if (!b.pill) return fail('영단이 없어요');
    if (this.expLv(r) < lvCap(r.pill)) return fail('아직 최대 레벨이 아니에요');
    if (!--b.pill) delete b.pill; r.pill = (r.pill || 0) + 1; const cap = lvCap(r.pill);
    this.addLog('🌟 {name|이} 영단을 먹고 한계를 넘었어요 → 최대 레벨 {n}', { name: r.name || home.name, n: cap });
    return { ok: true, cap };
  }
  // 보스의 상자에서 영단이 나왔나 (촌장의 지도와 ★1 은 안 줌)
  expPillDrop(e) {
    const s = this.state, p = pillOdds(e.star, e.theme, e.trait), dry = (s.expPillDry || 0) + (PILL.miss[e.star] || 0); if (!p) return undefined;
    if (dry < PILL.sure && expRng(e.seed + 86028121)() >= p) { s.expPillDry = dry; return undefined; }
    delete s.expPillDry; this.expBag.pill = (this.expBag.pill || 0) + 1; this.addLog('🌟 보스의 상자에서 영단이 나왔어요'); return 1;
  }
  get expLootGap() { return Math.max(1000, rewardGap(this.level)); }
  // 🗺️ 가진 지도 [{ star, seed }]: 캐는 순간 별과 길이 정해짐 (접었다 펴도 그대로). 예전엔 장수만 셌으므로(0.20.0 만드는 동안) 그때 지도는 지금 별을 정해 줌
  get mapBag() {
    const g = (this.state.dig ||= freshDig());
    if (!Array.isArray(g.maps)) { const n = Math.max(0, Math.floor(g.maps || 0)); g.maps = n && g.rolled ? [g.rolled] : []; while (g.maps.length < n) this.addMap(); }
    delete g.rolled;
    return g.maps;
  }
  get mapStars() { const n = [0, 0, 0]; if (this.state.dig) for (const m of this.mapBag) n[m.star - 1]++; return n; } // [★1, ★2, ★3 장수]
  // [{ star, theme, n }] 별·스테이지마다 몇 장인지 (가방에서 고르는 단위 · 특징은 떠나기 전엔 안 알려 줌)
  get mapKinds() { const by = {}; if (this.state.dig) for (const { star, theme } of this.mapBag) (by[`${star}:${themeOf(theme)}`] ||= { star, theme: themeOf(theme), n: 0 }).n++; return Object.values(by); }
  addMap(rand = Math.random, star = rollStar(this.state.expBest, rand), trait = rollTrait(rand), theme = null) { const m = { star, seed: Math.floor(rand() * 2 ** 31), trait, theme: theme || rollTheme(this.seasonAt(Date.now()), rand) }; this.mapBag.push(m); return m; }
  // 펼쳐 두고 아직 안 떠난 지도를 가방에 도로 넣음
  expUnroll() { const e = this.state.exp; if (e?.phase === 'party' && e.star) this.mapBag.unshift(e.fare || { star: e.star, seed: e.seed, ...(e.trait && { trait: e.trait }), theme: e.theme }); }
  // 지도 펼치기: 고른 별(pick)·스테이지(theme, 없으면 아무거나)의 지도로 원정대를 고르는 단계로. 아직 안 떠났으면 다른 지도로 바꿔 펼 수 있음
  expOpen(pick = null, theme = null, want = null) { // want: 숲의 심장에 낼 지도
    const s = this.state;
    if (s.exp?.phase === 'run') return fail('이미 원정 중이에요');
    if (pick === 0) { // 👴 촌장의 낡은 지도: 처음 한 번 해 보는 얕은 굴 (깰 때까지는 몇 번이고 다시)
      if (!this.expGuide) return fail('촌장 할아버지의 지도는 이미 다 봤어요');
      this.expUnroll();
      s.exp = this.freshExp(0, 1); this.addLog('🗺️ 촌장 할아버지의 낡은 지도를 펼쳤어요');
      return { ok: true, star: 0 };
    }
    if (pick === HEART_STAR) return this.heartOpen(want);
    const bag = this.mapBag, fits = (m, n) => m.star === n && (theme == null || themeOf(m.theme) === theme), own = (n) => bag.some((m) => fits(m, n));
    if (pick != null ? !own(pick) : !bag.length) return fail('보물지도가 없어요');
    let at = bag.findIndex((x) => fits(x, pick));
    if (pick == null) { // 안 골랐으면: 가장 센 넷으로 해 볼 만한 가장 어려운 지도, 없으면 가장 쉬운 지도
      const power = this.expRoster().map((p) => (p.rest ? 0 : p.power)).sort((a, b) => b - a).slice(0, EXP_PARTY).reduce((a, x) => a + x, 0), all = bag.filter((m) => fits(m, m.star)).map((m) => [recOf(m.star, m.theme), bag.indexOf(m)]).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
      if (!all.length) return fail('보물지도가 없어요');
      at = (all.filter(([need]) => power >= need * EXP_WARN).at(-1) ?? all.find(([need]) => need === all[0][0]))[1];
    }
    const [m] = bag.splice(at, 1), { star, seed } = m, T = EXP_THEMES[themeOf(m.theme)];
    this.expUnroll();
    s.exp = this.freshExp(star, seed, m.trait, themeOf(m.theme));
    this.addLog('🗺️ 보물지도를 펼쳤어요 → {e} {name} ★{n}', { e: T.emoji, name: T.name, n: star });
    return { ok: true, star };
  }
  // 🧺 벼룩시장 돗자리. state.flea: { slots: [null | { id, by? }], work: 흐른 시간(초, 빠른 속도로 셈), last: 지난 손님, known: { 이웃: [알게 된 취향] }, lv: 크기(FLEA.sizes) } · by 가 있으면 그 이웃이 물건을 가져가고 보따리를 둔 자리
  get fleaSize() { return FLEA.sizes[this.state.flea?.lv || 0]; }
  get fleaMat() { const { id } = this.fleaSize; return this.state.decor.find((d) => d.id === id); }
  get fleaOn() { return !!this.fleaMat; }
  fleaCan(id) { // 보관함의 이 물건을 몇 개까지 내놓을 수 있나. 꾸러미·특상품은 하나는 남기고 두 개째부터 · 하나뿐인 것(유물·석상·전설)과 자원을 만드는 건물은 안 됨
    const s = this.state, d = DECOR_BY_ID[id], n = (s.inventory[id] || 0) - (s.storedLv?.[id]?.length || 0) /* 증축해 둔 것은 빼고 */; if (!d || n <= 0 || d.pet || d.max || d.relic || d.trophy || d.bead || d.legend) return 0;
    if (!d.merchant) return d.cost == null || fleaNo(d) ? 0 : n; if (!d.noTrade) return n;
    return d.box || d.special ? Math.min(n, n + s.decor.filter((x) => x.id === id).length - 1) : 0;
  }
  fleaList() { return Object.fromEntries(Object.keys(this.state.inventory).map((id) => [id, this.fleaCan(id)]).filter(([, n]) => n > 0)); }
  fleaView() {
    const f = this.state.flea, can = this.fleaList(); if (!f) return Object.values(can).reduce((a, n) => a + n, 0) >= FLEA.call ? { call: true } : null;
    const on = this.fleaOn, open = f.slots.some((x) => x && !x.by); return { on, slots: f.slots.map((x) => x && { id: x.id, by: x.by }), left: on && open ? Math.ceil(FLEA.wait - (f.work || 0) * WAKE_FAST) : null, known: f.known || {}, can, lv: f.lv || 0 };
  }
  fleaAsk() { const s = this.state; if (!this.fleaView()?.call) return fail('잘못된 요청'); s.flea = { slots: Array(FLEA.sizes[0].slots).fill(null), known: {} }; s.inventory[FLEA.id] = 1; this.addLog('🧺 나루가 벼룩시장 돗자리를 두고 갔어요 → 🔨 꾸미기 보관함'); return { ok: true }; }
  fleaPut(id) {
    const s = this.state, f = s.flea; if (!f || !this.fleaOn) return fail('돗자리부터 펴야 해요'); const k = f.slots.indexOf(null); if (k < 0) return fail('돗자리가 꽉 찼어요');
    if (!(this.fleaCan(id) > 0)) return fail('내놓을 수 없는 물건이에요'); s.inventory[id] -= 1; f.slots[k] = { id }; return { ok: true, k };
  }
  fleaBack(k) { const s = this.state, x = s.flea?.slots[k]; if (!x || x.by) return fail('이미 바꿔 갔어요'); s.inventory[x.id] = (s.inventory[x.id] || 0) + 1; s.flea.slots[k] = null; return { ok: true }; }
  advanceFlea(dt, live, rand = Math.random) {
    const f = this.state.flea; if (!live || !f || !this.fleaOn) return; const open = f.slots.filter((x) => x && !x.by); if (!open.length) { f.work = 0; return; }
    f.work = (f.work || 0) + (this.boosted ? dt : dt / WAKE_FAST); if (f.work * WAKE_FAST < FLEA.wait) return; f.work = 0;
    const pick = (l) => l[Math.floor(rand() * l.length)], came = new Set([f.last]);
    for (let n = Math.min(this.fleaSize.come, open.length); n > 0; n--) { // 넓은 돗자리엔 여럿이 함께 옴
      const x = open.splice(Math.floor(rand() * open.length), 1)[0], fans = fansOf(x.id), all = fans.length ? fans : KITCHEN_BOXES.map((b) => b.id), who = all.filter((b) => !came.has(b)); // 같은 이웃이 잇따라 오지 않게 (좋아하는 이가 하나뿐이면 그대로)
      x.by = f.last = pick(who.length ? who : all); came.add(x.by); this.addLog('🧺 {from|이} 돗자리에서 {name|을} 가져가고 보따리를 두고 갔어요', { from: BOX_BY_ID[x.by].from, name: DECOR_BY_ID[x.id].name });
    }
  }
  // 🧵 코인을 내고 한 단계 넓힘. at: 화면이 찾은 새 자리(지금 자리를 품는 곳 — 밭·건물과 겹치는지는 화면이 앎). 없으면 보관함으로 → 새 자리를 고름
  fleaGrow(at) {
    const s = this.state, f = s.flea, d = f && this.fleaMat, to = FLEA.sizes[(f?.lv || 0) + 1]; if (!d || !to) return fail('잘못된 요청'); if (s.coins < to.cost) return fail('🪙 코인이 부족해요');
    const n = to.foot, ok = at && at.i <= d.i && at.j <= d.j && at.i + n >= d.i + footOf(d.id) && at.j + n >= d.j + footOf(d.id) && this.freeTile(at.i, at.j, d.uid, n, to.id) && !this.spotProblem(to.id, at.i, at.j, n);
    if (ok) Object.assign(d, { id: to.id, i: at.i, j: at.j }); else { s.decor.splice(s.decor.indexOf(d), 1); s.inventory[to.id] = 1; }
    s.coins -= to.cost; f.lv = (f.lv || 0) + 1; while (f.slots.length < to.slots) f.slots.push(null); this.addLog('🔨 {name} 증축 Lv.{lv}', { name: DECOR_BY_ID[FLEA.id].name, lv: f.lv + 1 }); return { ok: true, place: !ok, uid: ok ? d.uid : 0 };
  }
  fleaGift(id, by, rand = Math.random) { // 보따리에 든 것. 이미 가진 물건은 안 나옴 (쌓인 걸 치우려는 자리라)
    const s = this.state, d = DECOR_BY_ID[id], lv = this.level, season = this.seasonAt(), box = BOX_BY_ID[by], crop = CROP[box.likes], pick = (l) => l[Math.floor(rand() * l.length)];
    const have = new Set([...s.decor.map((x) => x.id), ...Object.keys(s.inventory).filter((x) => s.inventory[x] > 0), ...s.flea.slots.map((x) => x?.id), id]), fresh = (l) => l.filter((x) => !have.has(x.id) && !x.pet && !x.max && !(x.level > lv) && !(x.house > (s.houseTier || 1))).map((x) => x.id);
    const pool = {
      box: box.items.map(([x]) => x).filter((x) => !have.has(x)), rare: fresh(DECOR.filter((x) => x.merchant && !x.noTrade && !x.premiumRare && x.cat !== 'landmark' && (!x.season || x.season === season))),
      shop: d.cost ? fresh(DECOR.filter((x) => x.cost != null && !x.merchant && !x.look && !fleaNo(x) && x.cat !== 'landmark' && x.cost >= d.cost * FLEA.near[0] && x.cost <= d.cost * FLEA.near[1])) : [],
      stone: this.hasDigSite ? [1] : [], ticket: [1], map: this.mapsOut ? [1] : [], crop: [1],
    };
    const list = (d.merchant ? FLEA.rare : FLEA.shop).filter(([k]) => pool[k].length); let r = rand() * list.reduce((a, [, w]) => a + w, 0); const [k] = list.find(([, w]) => (r -= w) < 0) || list.at(-1);
    if (k === 'crop') return { k, id: crop.id, crop: crop.name, n: Math.max(FLEA.crop[0], Math.min(FLEA.crop[1], Math.round((d.cost || 0) / this.premiumPay(crop.id)))) }; if (k === 'stone') return { k, n: FLEA.stone };
    return k === 'ticket' || k === 'map' ? { k, n: 1 } : { k: 'decor', id: pick(pool[k]), n: 1 };
  }
  fleaOpen(k, rand = Math.random) {
    const s = this.state, f = s.flea, x = f?.slots[k]; if (!x?.by) return fail('잘못된 요청'); const gift = this.fleaGift(x.id, x.by, rand), known = ((f.known ||= {})[x.by] ||= []), fresh = fansOf(x.id).includes(x.by) && !known.includes(x.id);
    if (gift.k === 'decor') s.inventory[gift.id] = (s.inventory[gift.id] || 0) + 1; else if (gift.k === 'crop') s.stock[PREMIUM_PREFIX + gift.id] = (s.stock[PREMIUM_PREFIX + gift.id] || 0) + gift.n; else if (gift.k === 'stone') this.expBag.stone = (this.expBag.stone || 0) + gift.n; else if (gift.k === 'ticket') s.seasonTickets = (s.seasonTickets || 0) + 1; else { const m = this.addMap(rand); gift.star = m.star; }
    if (fresh) known.push(x.id); f.slots[k] = null; return { ok: true, by: x.by, item: x.id, gift, fresh };
  }
  // 🌳 숲의 심장: 지도 조각을 다 모으면 보물지도 한 장(쉬운 것부터)으로 들어감. state.expHeart: 지금까지 이긴 층 · exp.floor: 이번 층 · exp.fare: 낸 지도 (안 떠나면 돌려줌)
  get heartReady() { return HEART_GATE.open && (this.state.expPieces || 0) >= EXP_PIECES && !!(this.state.frontier?.moss || this.gateSet); }
  // 🌀 영로: 조각을 다 맞춤 → call(촌장과 나루가 찾아옴) → gather(재료를 하나씩 건넴) → ready(다 모음) → place(받은 돌문을 놓을 차례) → open(돌문이 섬) → 이끼 숲이 열리면 끝
  // state.spirit { at 부탁받은 때, got { 재료: 1 }, done 돌문을 받음, told 문이 열린 뒤 나루의 말을 들음, out [이기고 나온 펫 종류] — 이끼 숲이 드러나는 장면을 끝까지 볼 때까지 }
  get gateSet() { return this.state.decor.some((d) => d.id === SPIRIT_GATE); }
  spiritView() {
    const s = this.state, q = s.spirit; if (!HEART_GATE.open || (s.expPieces || 0) < EXP_PIECES || s.frontier?.moss) return undefined;
    if (this.gateSet) return { stage: 'open', told: !!q?.told }; if (q?.done) return { stage: 'place' }; if (!q) return { stage: 'call', need: SPIRIT_NEED };
    const list = SPIRIT_NEED.map(([k, n]) => ({ k, n, have: this.spiritHave(k), ok: !!q.got?.[k] })), left = this.landNeed; list.push({ k: 'land', ok: !left.length, left });
    return { stage: list.every((x) => x.ok) ? 'ready' : 'gather', list };
  }
  spiritHave(k) { return Math.floor(k === 'stone' ? this.state.expBag?.stone || 0 : this.state.stock[PREMIUM_PREFIX + k] || 0); }
  spiritAsk() { if (this.spiritView()?.stage !== 'call') return fail('잘못된 요청'); this.state.spirit = { at: Date.now(), got: {} }; this.addLog('🌀 나루가 영로를 열 재료를 부탁했어요'); return { ok: true }; }
  spiritGive(k) {
    const s = this.state, v = this.spiritView(), x = v?.stage === 'gather' && v.list.find((q) => q.k === k && q.k !== 'land' && !q.ok); if (!x) return fail('잘못된 요청'); if (x.have < x.n) return fail('아직 모자라요');
    if (k === 'stone') this.expBag.stone -= x.n; else { const id = PREMIUM_PREFIX + k; s.stock[id] -= x.n; if (!(s.stock[id] > 0)) delete s.stock[id]; }
    s.spirit.got[k] = 1; this.addLog('🌀 나루에게 {name|을} 건넸어요 · {n}개', { name: k === 'stone' ? '강화 원석' : ITEM[PREMIUM_PREFIX + k].name, n: x.n }); return { ok: true, ready: this.spiritView().stage === 'ready' };
  }
  spiritDone() { const s = this.state; if (this.spiritView()?.stage !== 'ready') return fail('잘못된 요청'); s.spirit.done = 1; s.inventory[SPIRIT_GATE] = 1; this.addLog('🌀 나루가 이끼 돌문을 가져왔어요 → 🔨 꾸미기 보관함'); return { ok: true }; }
  spiritTold() { const s = this.state; if (this.gateSet) (s.spirit ||= { at: Date.now(), done: 1 }).told = 1; return { ok: true }; }
  mossSeen() { if (this.state.spirit) delete this.state.spirit.out; return { ok: true }; }
  heartOpen(want = null) { // want: 낼 지도 { star, theme } — 안 고르면 가장 쉬운 것
    const s = this.state, out = s.exp?.phase === 'party' && s.exp.star ? s.exp.fare || s.exp : null, kept = s.exp?.phase === 'party' && s.exp.star === HEART_STAR ? s.exp.seed : null, fits = (m) => !want || m.star === want.star && themeOf(m.theme) === want.theme; if (!this.heartReady) return fail((s.expPieces || 0) < EXP_PIECES ? '지도 조각을 다 모아야 갈 수 있어요' : '이끼 돌문을 세워야 갈 수 있어요');
    if (!this.mapBag.length && !(s.exp?.phase === 'party' && s.exp.star)) return fail('보물지도가 없어요');
    if (![...this.mapBag, out].some((m) => m && fits(m))) return fail('보물지도가 없어요');
    this.expUnroll(); s.exp = null; const bag = this.mapBag, need = (m) => recOf(m.star, m.theme), at = bag.reduce((a, m, i) => (fits(m) && (a < 0 || need(m) < need(bag[a])) ? i : a), -1), [fare] = bag.splice(at, 1);
    s.exp = { ...this.freshExp(HEART_STAR, kept ?? Math.floor(Math.random() * 2 ** 31), undefined, 'heart'), floor: (s.expHeart || 0) + 1, fare };
    if (kept != null) return { ok: true, star: HEART_STAR }; // 낼 지도만 바꿔 듦
    if (floorShown(s.exp.floor)) this.addLog('🌳 보물지도 한 장으로 숲의 심장에 들어서요 ({n}층)', { n: s.exp.floor }); else this.addLog('🌳 보물지도 한 장으로 숲의 심장에 들어서요');
    return { ok: true, star: HEART_STAR };
  }
  // 이긴 층의 보상: 홀수 층 🍀 · 짝수 층 🛡️ 를 꼭, 정해진 층에선 해치 석상도
  heartPrize(e) {
    const s = this.state, gift = heartGift(e.floor), x = TROPHIES.find((q) => q.floor === e.floor); s.expHeart = Math.max(s.expHeart || 0, e.floor); this.expBag[gift] = (this.expBag[gift] || 0) + 1;
    const land = this.openMoss() || undefined; if (land) (s.spirit ||= {}).out = (e.party || []).filter((p) => p.hp > 0 && p.pet).slice(0, 4).map((p) => p.pet); // 🍄 처음 이기면 이끼 숲이 열림 (드러나는 장면은 끝까지 볼 때까지 기억)
    if (!x || s.expTrophy?.[x.id]) return { gift, land };
    (s.expTrophy ||= {})[x.id] = 1; (s.inventory ||= {})[x.id] = (s.inventory[x.id] || 0) + 1; this.addLog('🗿 보스 전리품 {name|을} 얻었어요 → 🔨 꾸미기 보관함', { name: x.name });
    return { gift, statue: x.id, land };
  }
  freshExp(star, seed, trait, theme = 'moss') { return { phase: 'party', star, trait, theme, seed, step: 0, nodes: makeDungeon(seed, star, trait).nodes, party: [], pos: null, path: [], loot: { coins: 0, maps: 0, stone: 0 }, xp: 0, event: null, result: null }; }
  get expGuide() { return !this.state.expGuided && this.state.decor.some((d) => d.id === 'dig-site'); } // 촌장의 지도를 아직 안 깼음
  // 촌장이 빌려주는 길동무: 데려갈 펫이 둘도 안 될 때만
  expLent(roster) { return roster.filter((p) => !p.rest).length > 1 ? [] : EXP_GUIDE.lend.map(({ uid, pet, name }) => { const lv = EXP_START_LV, st = petStats(pet, lv); return { uid, pet, name, role: roleOf(pet), lv, plus: 0, chance: 1, xp: 0, need: xpNeed(lv), ...st, power: powerOf(st), rest: 0, gym: false, meals: 0, food: this.foodOf(pet), lent: true }; }); }
  expStart(uids, lunch, now = Date.now(), bell = false) { // lunch: 도시락 바구니에 담을 특등급 작물 { carrot: 300, … } · bell: 🔔 깨우는 방울도 챙김
    const s = this.state, e = s.exp;
    if (!e || e.phase !== 'party') return fail('펼친 지도가 없어요');
    const own = this.expRoster(now), roster = e.star ? own : [...own, ...this.expLent(own)], have = (id) => (e.star ? s.stock[PREMIUM_PREFIX + id] : EXP_GUIDE.pack[id]) || 0, list = [...new Set(Array.isArray(uids) ? uids : [])].slice(0, EXP_PARTY).map((u) => roster.find((p) => String(p.uid) === String(u)));
    if (!list.length || list.some((p) => !p)) return fail('하트 5개 펫만 데려갈 수 있어요');
    if (list.some((p) => p.rest > 0)) return fail('쉬는 펫이 있어요');
    const items = {};
    for (const id of Object.keys(EXP_LUNCH)) { const n = Math.floor(Number(lunch?.[id]) || 0); if (n <= 0) continue; if (n > have(id)) return fail('특등급 작물이 모자라요'); items[id] = n; }
    if (!Object.keys(items).length) return fail('도시락 바구니가 비었어요');
    if (e.star) for (const id in items) s.stock[PREMIUM_PREFIX + id] -= items[id];
    e.lunch = { items, open: 0 }; const mount = this.ride; if (mount) e.ride = mount.pet; else delete e.ride;
    if (bell && e.star && this.expBag.bell > 0) e.bell = true; // 울릴 때 가방에서 빠짐 (안 울리면 그대로)
    e.party = list.map((p, k) => ({ key: `p${k}`, uid: p.uid, pet: p.pet, name: p.name, role: p.role, lv: p.lv, plus: p.plus || undefined, grow: p.grow || undefined, hp: p.hp, max: p.hp, atk: p.atk, agi: p.agi, front: k < 2 }));
    e.phase = 'run';
    return { ok: true };
  }
  expSees(e) { // 정찰(살아 있는): 앞 두 칸까지 방 종류가 보임 · 정찰이나 강아지: 숨은 방이 보임
    const alive = e.party.filter((p) => p.hp > 0), dim = traitOf(e.trait).dark || 0;
    return { scout: alive.some((p) => p.role === 'scout'), far: alive.some((p) => p.role === 'scout') ? (this.expGift(e, 'owl') ? 3 : 2 - dim) : 1 - dim, nose: alive.some((p) => p.role === 'scout' || p.pet.startsWith('dog-')) };
  }
  expGift(e, sp) { return e.party.find((p) => p.hp > 0 && speciesOf(p.pet) === sp); } // 🎁 그 재주를 가진 (살아 있는) 펫
  // 방을 나설 때의 재주 (room.gifts 에 적어 화면이 보여 줌): 사슴 = 이긴 뒤 모두 회복 · 카피바라 = 방마다 조금 회복 · 유니콘(탈것) = 이긴 뒤 모두 회복
  expAfter(e, room) {
    const mend = (k) => e.party.filter((q) => q.hp > 0 && q.hp < q.max).map((q) => { const h = Math.min(q.max - q.hp, Math.round(q.max * k)); q.hp += h; return { key: q.key, heal: h }; });
    const heal = (sp, k) => { const p = this.expGift(e, sp); if (!p) return; const list = mend(k); if (list.length) this.expNote(room, p, { heal: list }); };
    if (room.events) heal('deer', GIFT.deer);
    const horn = room.events && MOUNTS[e.ride]?.heal; if (horn) { const list = mend(horn); if (list.length) (room.gifts ||= []).push({ ride: e.ride, heal: list }); } // 🦄 타고 있는 유니콘
    heal('capybara', GIFT.capybara);
  }
  expNote(room, p, more = {}) { (room.gifts ||= []).push({ k: p.key, id: speciesOf(p.pet), ...more }); }
  expCoins(e, room, k) { // 방의 코인 (햄스터는 볼주머니에 더 담음)
    const ham = this.expGift(e, 'hamster'), c = Math.round(this.expLootGap * EXP_LOOT[k] * (e.star || EXP_GUIDE.pay) * (ham ? GIFT.hamster : 1) * this.expRich(e, k, 'coins'));
    e.loot.coins += c; room.coins = c; if (c && ham && !room.events) this.expNote(room, ham); // 싸움마다 알리면 시끄러워 상자에서만
  }
  expRich(e, k, what) { return richOf(e.theme, e.trait, what) * (['chest', 'hidden', 'event'].includes(k) ? traitOf(e.trait).box || 1 : 1); } // 지도의 특징과 스테이지가 보물에 곱하는 값
  expNext(e) {
    const { nose } = this.expSees(e), from = e.pos == null ? e.nodes.filter((n) => n.L === 0) : e.nodes[e.pos].next.map((id) => e.nodes[id]);
    return from.filter((n) => nose || !n.hidden).map((n) => n.id);
  }
  expMove(id, command = false) { // command: ✋ 이 싸움을 직접 지휘함
    const s = this.state, e = s.exp;
    if (!e || e.phase !== 'run') return fail('원정 중이 아니에요');
    if (e.event) return fail('먼저 고르세요');
    if (e.fight) return fail('아직 싸우는 중이에요');
    if (!this.expNext(e).includes(id)) return fail('그 방으로는 못 가요');
    const node = e.nodes[id], r = expRng(e.seed + ++e.step * 7919), room = { id, type: node.type };
    e.pos = id; e.path.push(id);
    const alive = () => e.party.filter((p) => p.hp > 0);
    const addLoot = (k) => { this.expCoins(e, room, k); this.expStone(e, room, k); }, extra = (sp) => { const p = this.expGift(e, sp); if (p) { e.loot.stone = (e.loot.stone || 0) + e.star; this.expNote(room, p, { stone: e.star }); } };
    if (['battle', 'elite', 'boss'].includes(node.type)) {
      if (command && COMMAND.on && e.star && canCommand(this.lead.know)) e.fight = { orders: [], know: { ...this.lead.know } }; // 배운 스킬은 싸움을 시작할 때 것으로
      return this.expBattle(e, node, r, room);
    } else if (node.type === 'trap') {
      const nimble = alive().some((p) => p.role === 'nimble');
      if (nimble && (r() < 0.8 || this.expGift(e, 'raccoon'))) { room.disarm = true; extra('raccoon'); }
      else { room.hurt = alive().map((p) => { const h = Math.min(p.hp - 1, Math.round(p.max * EXP_TRAP[e.star])); p.hp -= h; return { key: p.key, dmg: h }; }); }
    } else if (node.type === 'spring') {
      const rab = this.expGift(e, 'rabbit'); if (rab) this.expNote(room, rab);
      room.heal = alive().map((p) => { const h = Math.min(p.max - p.hp, Math.round(p.max * (rab ? GIFT.rabbit : 0.4))); p.hp += h; return { key: p.key, heal: h }; });
    } else if (node.type === 'chest') { addLoot(node.hidden ? 'hidden' : 'chest'); extra('otter'); }
    else if (node.type === 'event') { e.event = { kind: 'box' }; room.event = e.event; return { ok: true, room }; }
    this.expAfter(e, room);
    return { ok: true, room };
  }
  expBattle(e, node, r, room, resume = false) {
    const foes = e.star ? makeFoes(e.theme, e.star, node.L, node.type, r, e.trait, e.floor) : guideFoes(e.theme, node.L, e.party), food = e.lunch ? lunchMeals(e.lunch) : undefined, opt = { revive: !e.revived, bell: !!e.bell, food, eat: eatOf(e.star, e.ride) };
    room.foes = foes.map((f) => ({ ...f }));
    room.start = e.party.map((p) => ({ key: p.key, hp: p.hp }));
    // ✋ 지휘하는 싸움: 고를 때마다 같은 주사위로 처음부터 다시 돌려 다음 고를 곳까지 이어 감. 원정대에는 다 끝난 뒤에만 적용
    const crew = e.fight ? e.party.map((p) => ({ ...p })) : e.party, out = fight(crew, foes, r, { ...opt, orders: e.fight?.orders, know: e.fight?.know }), led = !!e.fight && !e.fight.orders[0]?.auto; // led: 처음부터 알아서 싸우게 두지 않았음
    if (out.wait) return { ok: true, room: Object.assign(room, { events: out.events, open: out.open, food, wait: out.wait, n: e.fight.orders.length, now: resume ? { party: crew.map((p) => ({ key: p.key, hp: p.hp })), foes: foes.filter((f) => f.hp > 0).map((f) => ({ ...f })), food: out.food } : undefined }) };
    if (e.fight) { crew.forEach((p, i) => { e.party[i].hp = p.hp; }); delete e.fight; }
    if (out.revived) e.revived = true; if (out.rung) { delete e.bell; this.expBag.bell = Math.max(0, (this.expBag.bell || 0) - 1); } if (e.lunch) { eatLunch(e.lunch, food - out.food); room.food = food; }
    room.events = out.events; room.open = out.open; room.win = out.win;
    if (!out.win) { e.near = { hungry: out.food === 0 || undefined, boss: node.type === 'boss', steps: layersOf(e.star) - node.L, left: Math.max(1, Math.round(foes.reduce((a, f) => a + f.hp, 0) / room.foes.reduce((a, f) => a + f.hp, 0) * 100)) }; this.expCommand(e, room, led, 1 - e.near.left / 100); return { ...this.expFinish('wipe'), room }; }
    e.xp += (node.type === 'boss' ? 150 : node.type === 'elite' ? 60 : 30) * (e.star || EXP_GUIDE.pay) * richOf(e.theme, e.trait, 'xp');
    this.expCoins(e, room, node.type); this.expStone(e, room, node.type); this.expCommand(e, room, led);
    if (node.type === 'boss') {
      if (e.star && e.star !== HEART_STAR && r() < EXP_BOSS_MAP_P) { e.loot.maps += 1; room.map = true; }
      return { ...this.expFinish('clear'), room };
    }
    this.expAfter(e, room);
    return { ok: true, room };
  }
  // 🚩 농부의 지휘: 싸움이 끝날 때마다 경험치 (done: 지면 깎은 만큼) · 레벨이 오를 때마다 스킬 하나 (state.lead = { xp, know: { 스킬: 찍은 수 } })
  get lead() { const L = (this.state.lead ||= {}); L.xp ||= 0; L.know ||= {}; return L; }
  get leadPts() { return cmdAt(this.lead.xp).lv - 1 - cmdSpent(this.lead.know); } // 아직 안 찍은 스킬
  expCommand(e, room, led, done = 1) {
    const gain = COMMAND.on ? cmdXp(e.nodes[e.pos].type, e.star, led, done) : 0; if (!gain) return; const L = this.lead;
    room.cmd = { from: L.xp, gain, led: led || undefined }; e.cmd = { from: e.cmd?.from ?? L.xp, gain: (e.cmd?.gain || 0) + gain }; L.xp += gain;
  }
  expLearn(id) {
    if (!COMMAND.on) return fail('아직 배울 수 없어요'); if (this.state.exp?.phase === 'run') return fail('스킬은 야영지에서 찍을 수 있어요');
    if (!canLearn(id, this.lead.know)) return fail('지금은 배울 수 없어요'); if (this.leadPts < 1) return fail('지휘 레벨이 오르면 찍을 수 있어요');
    this.lead.know[id] = (this.lead.know[id] || 0) + 1; return { ok: true, id, n: this.lead.know[id] };
  }
  expDrop(id) { // 스킬 하나만 취소 (공짜 · 이어 배운 것이 있으면 그것부터)
    if (this.state.exp?.phase === 'run') return fail('스킬은 야영지에서 찍을 수 있어요'); const know = this.lead.know; if (!canDrop(id, know)) return fail('이어 배운 스킬부터 취소해요');
    if (know[id] > 1) know[id] -= 1; else delete know[id]; return { ok: true, id, n: know[id] || 0 };
  }
  expForget() { if (this.state.exp?.phase === 'run') return fail('스킬은 야영지에서 찍을 수 있어요'); this.lead.know = {}; return { ok: true }; } // 다시 찍기 (공짜)
  // ✋ 고른 것 하나를 받아 이어 감 (n: 몇 번째 고르는 것인지 — 두 번 눌리거나 다른 창에서 먼저 골랐으면 지금 모습만 돌려줌 · order 없이 부르면 돌아와서 이어 하기)
  expOrder(n, order) {
    const e = this.state.exp;
    if (!e || e.phase !== 'run' || !e.fight) return fail('지금은 싸우는 중이 아니에요');
    const node = e.nodes[e.pos], go = (resume) => this.expBattle(e, node, expRng(e.seed + e.step * 7919), { id: node.id, type: node.type }, resume);
    if (order == null) return go(true);
    if (n !== e.fight.orders.length) return go(false);
    const w = go(false).room.wait; if (!orderOk(w, order)) return fail('지금은 고를 수 없어요');
    e.fight.orders.push(order.auto === true ? { auto: true } : w.kind === 'aim' ? { t: order.t } : ['heal', 'wrap', 'horn'].includes(order.do) ? { do: order.do, t: order.t } : { do: order.do });
    return go(false);
  }
  expStone(e, room, k) { const n = e.star === HEART_STAR && k === 'boss' ? heartStone(e.floor) : e.star ? Math.round(EXP_STONE[k] * e.star * this.expRich(e, k, 'stone')) : EXP_GUIDE.stone[k] || 0; e.loot.stone = (e.loot.stone || 0) + n; room.stone = n; }
  // ❓ 사건: 이끼에 덮인 상자 — 열면 반반 (보물 / 가시 덫), 지나치면 아무 일 없음
  expEvent(choice) {
    const e = this.state.exp;
    if (!e?.event) return fail('고를 사건이 없어요');
    const r = expRng(e.seed + ++e.step * 7919), room = { type: 'event', choice };
    e.event = null;
    if (choice === 'open') {
      const x = r(), fox = this.expGift(e, 'fox');
      if (x < (fox ? GIFT.fox : 0.55)) { if (fox) this.expNote(room, fox); this.expCoins(e, room, 'event'); this.expStone(e, room, 'event'); }
      else room.hurt = e.party.filter((p) => p.hp > 0).map((p) => { const h = Math.min(p.hp - 1, Math.round(p.max * 0.15)); p.hp -= h; return { key: p.key, dmg: h }; });
    }
    this.expAfter(e, room);
    return { ok: true, room };
  }
  expRetreat() {
    const e = this.state.exp;
    if (!e || e.phase !== 'run') return fail('원정 중이 아니에요');
    if (e.fight) return fail('아직 싸우는 중이에요');
    if (e.event) e.event = null;
    return this.expFinish('retreat');
  }
  // 끝: 보물 받기 (전멸이면 EXP_WIPE_KEEP 만) · 경험치 · 쓰러진 펫은 쉼
  expFinish(how, now = Date.now()) {
    const s = this.state, e = s.exp, before = this.level, keep = how === 'wipe' && e.star ? EXP_WIPE_KEEP : 1; // 촌장의 지도(별 0)는 쓰러져도 잃는 게 없음: 다 챙겨 오고 쉬지도 않음
    const loot = e.star ? { ...e.loot, xp: e.xp } : this.expGuideLoot(e, how); // 별 0 은 여러 번 가도 한 번 깬 만큼까지만
    let maps = how === 'wipe' ? 0 : loot.maps; const coins = Math.round(loot.coins * keep), stone = Math.floor((loot.stone || 0) * keep);
    s.coins += coins; s.lifetime.coins += coins; if (coins) this.earn('etc', coins);
    if (stone) this.expBag.stone += stone;
    if (how === 'clear') { if (e.star) s.expBest = Math.max(s.expBest || 0, Math.min(3, e.star)); else s.expGuided = 1; }
    if (how === 'clear' && !e.star) maps = 1; // 촌장의 지도를 깨면(한 번뿐) 다음에 떠날 지도 한 장
    const got = Array.from({ length: maps }, () => (e.star ? this.addMap() : this.addMap(Math.random, EXP_GUIDE.map.star, EXP_GUIDE.map.trait, EXP_GUIDE.map.theme))), mapThemes = got.map((m) => m.theme), mapStars = got.map((m) => m.star); // 보스가 떨군 지도: 이번에 깬 별까지 쳐서 정함
    const piece = how === 'clear' ? this.expPiece(e) : undefined, grow = how === 'clear' ? this.expGrow(e) : undefined, pill = how === 'clear' ? this.expPillDrop(e) : undefined, won = how !== 'clear' ? {} : e.star === HEART_STAR ? this.heartPrize(e) : { gift: this.expPrize(e) };
    // 남은 도시락: 이기면 잔치로 다 먹고 (경험치 덤), 물러나면 창고로, 쓰러지면 두고 옴
    const lunch = how === 'retreat' && e.star && e.lunch && Object.keys(e.lunch.items).length ? { ...e.lunch.items } : undefined, meals = how === 'clear' ? lunchMeals(e.lunch) : 0;
    const bonus = feastBonus(meals, e.party.length, e.star), feast = meals ? { items: { ...e.lunch.items }, xp: Math.round(bonus * 100) } : undefined, xp = Math.round(loot.xp * (1 + bonus));
    const ups = [];
    for (const p of e.party) {
      const r = s.pets?.[p.uid];
      if (!r) continue;
      const up = this.expGainXp(r, xp, p.name);
      if (up) ups.push({ uid: p.uid, name: p.name, lv: r.lv });
      if (p.hp <= 0 && e.star) r.restUntil = now + EXP_REST_MS;
    }
    for (const id in lunch) s.stock[PREMIUM_PREFIX + id] = (s.stock[PREMIUM_PREFIX + id] || 0) + lunch[id];
    e.phase = 'done';
    e.result = { how, lunch, feast, near: how === 'wipe' ? e.near : undefined, coins, maps, mapStars, mapThemes, stone, piece, ...won, floor: e.floor, grow, pill, xp, ups, down: e.star ? e.party.filter((p) => p.hp <= 0).map((p) => p.name) : [] };
    this.addLog(how === 'clear' ? '🗺️ 원정 성공! 보스를 물리쳤어요 → +{c}🪙' : how === 'retreat' ? '🗺️ 원정에서 물러났어요 → +{c}🪙' : '🗺️ 원정대가 쓰러졌어요… 챙긴 보물 일부 → +{c}🪙', { c: coins.toLocaleString('en-US') });
    this.noteLevel(before);
    return { ok: true, result: e.result };
  }
  // 🧩 보스 상자의 지도 조각: 얻었으면 모은 수를 돌려줌 (다 모았으면 더 안 나옴)
  expPiece(e) {
    const s = this.state, p = pieceOdds(e.star, e.theme, e.trait), miss = (s.expPieceMiss || 0) + EXP_PIECE_MISS[e.star]; if (!p || (s.expPieces || 0) >= EXP_PIECES) return undefined;
    if (miss < EXP_PIECE_PITY && expRng(e.seed + 104729)() >= p) { s.expPieceMiss = miss; return undefined; }
    s.expPieces = (s.expPieces || 0) + 1; delete s.expPieceMiss; this.addLog('🧩 보스의 상자에서 지도 조각이 나왔어요 ({n}/{m})', { n: s.expPieces, m: EXP_PIECES });
    return s.expPieces;
  }
  // 🔮🥚 그 스테이지의 전설(여우구슬·얼음 알)이 나왔나 (한 번뿐)
  expBead(e) {
    const s = this.state, L = e.star ? legendOf(e.theme) : null; if (!L || s[L.key]?.got) return false;
    if (!L.p[e.star]) return false; // 안 나오는 별은 보장 횟수에도 안 셈 (쉬운 지도만 돌아 채우지 못하게)
    const b = (s[L.key] ||= {}); b.wins = (b.wins || 0) + 1;
    if (b.wins < L.sure && expRng(e.seed + 32452843)() >= beadOdds(e.star, e.theme, e.trait)) return false;
    b.got = 1; (s.inventory ||= {})[L.id] = 1; this.addLog({ foxBead: '🔮 보스의 상자에서 여우구슬이 나왔어요 → 🔨 꾸미기 보관함', iceEgg: '🥚 보스의 상자에서 얼음 알이 나왔어요 → 🔨 꾸미기 보관함' }[L.key]); return true;
  }
  // 🔥❄️ 이미 얻은 전설을 키우는 여우불·눈꽃 비늘 (expPrize 보다 먼저 셈: 전설이 막 나온 상자엔 없음). 나오면 { id, n: 모은 수 }
  expGrow(e) {
    const s = this.state, L = e.star ? legendOf(e.theme) : null, b = L && s[L.key]; if (!b?.got || !EXP_GROW.p[e.star]) return undefined;
    b.dry = (b.dry || 0) + 1; if (b.dry < EXP_GROW.sure && expRng(e.seed + 49979687)() >= growOdds(e.star, e.theme, e.trait)) return undefined;
    delete b.dry; b.grow = (b.grow || 0) + 1; this.addLog({ foxBead: '🔥 보스의 상자에서 여우불이 나왔어요 (모두 {n}개)', iceEgg: '❄️ 보스의 상자에서 눈꽃 비늘이 나왔어요 (모두 {n}개)' }[L.key], { n: b.grow });
    return { id: L.grow.id, n: b.grow };
  }
  growOf(pet) { const L = LEGENDS.find((x) => x.grow.pet === pet); return (L && this.state[L.key]?.grow) || 0; } // 그 펫이 모은 수
  // 🎁 보스 상자의 특별한 것 하나: 'luck' · 'ward' · 'bell' · 전리품 id · 여우구슬 id (없으면 undefined)
  expPrize(e) {
    if (this.expBead(e)) return legendOf(e.theme).id;
    let r = expRng(e.seed + 15485863)(), kind; for (const [k, p] of Object.entries(giftOdds(e.star, e.theme, e.trait))) if (!kind && (r -= p) < 0) kind = k;
    if (kind === 'trophy') {
      const s = this.state, x = TROPHIES.find((q) => q.boss === EXP_THEMES[e.theme].boss.id && q.star === e.star); if (!x || s.expTrophy?.[x.id]) kind = 'luck'; // 이미 얻은 전리품의 몫은 네잎클로버로
      else { (s.expTrophy ||= {})[x.id] = 1; (s.inventory ||= {})[x.id] = (s.inventory[x.id] || 0) + 1; this.addLog('🗿 보스 전리품 {name|을} 얻었어요 → 🔨 꾸미기 보관함', { name: x.name }); return x.id; }
    }
    if (kind) { this.expBag[kind] = (this.expBag[kind] || 0) + 1; this.addLog({ luck: '🍀 보스의 상자에서 행운의 네잎클로버가 나왔어요', ward: '🛡️ 보스의 상자에서 이끼 부적이 나왔어요', bell: '🔔 보스의 상자에서 깨우는 방울이 나왔어요' }[kind]); }
    return kind;
  }
  // 촌장의 지도에서 물러났다 다시 가도 앞서 받은 만큼은 빼고 줌 (깨면 기록을 지움)
  expGuideLoot(e, how) {
    const s = this.state, got = s.expGuideGot || {}, now = { coins: e.loot.coins, stone: e.loot.stone || 0, xp: e.xp }, out = { maps: 0 };
    for (const k in now) { out[k] = Math.max(0, now[k] - (got[k] || 0)); now[k] = Math.max(now[k], got[k] || 0); }
    if (how === 'clear') delete s.expGuideGot; else s.expGuideGot = now;
    return out;
  }
  expClose() {
    const e = this.state.exp;
    if (e && e.phase === 'run') return fail('원정 중이에요');
    this.expUnroll(); // 원정대를 안 고르고 닫으면 지도를 돌려줌
    this.state.exp = null;
    return { ok: true };
  }
  // ───────── 💎 강화: 원석 → 🧪 강화제 · 강화제 + 단계마다 정해진 특등급 작물 → 펫 +n (실패할 수 있음) ─────────
  get expBag() { const b = (this.state.expBag ||= {}); b.stone ||= 0; b.potion ||= 0; return b; }
  get premiumCount() { return PREMIUM_GOODS.reduce((a, g) => a + (this.state.stock[g.id] || 0), 0); }
  expBrew() {
    const b = this.expBag;
    if (b.stone < EXP_BREW.stone) return fail('강화 원석이 모자라요');
    b.stone -= EXP_BREW.stone; b.potion += 1;
    return { ok: true, potion: b.potion };
  }
  // 이번 단계에 드는 특등급 작물 [창고 id, 개수]
  plusCrops(plus) { const k = plusStep(plus); return PREMIUM_GOODS.filter((g) => !k.crop || g.premium === k.crop).map((g) => [g.id, k.n]); }
  expEnhance(uid, rand = Math.random, luck = 0, ward = false) { // luck: 곁들일 🍀 개수 · ward: 🛡️ 이끼 부적을 걸고
    const b = this.expBag, st = this.state.stock, home = this.petHomes().find(({ d }) => String(d.uid) === String(uid)), r = home && this.state.pets?.[home.d.uid];
    if (!r || !this.expOk(r, home.pet)) return fail('하트 5개 펫만 강화할 수 있어요');
    const plus = r.plus || 0, k = plusStep(plus), crops = this.plusCrops(plus), base = plusChance(plus, r.fails), n = Math.min(luck, luckMax(base));
    if (b.potion < k.potion) return fail('강화제가 모자라요');
    if (crops.some(([id, n]) => (st[id] || 0) < n)) return fail('특등급 작물이 모자라요');
    if (luck && base >= 1) return fail('이미 100%라 네잎클로버를 쓸 수 없어요');
    if (n > (b.luck || 0)) return fail('네잎클로버가 모자라요');
    if (ward && plus < EXP_PLUS_SAFE) return fail('이끼 부적은 +10부터 쓸 수 있어요');
    if (ward && !b.ward) return fail('이끼 부적이 없어요');
    if (n) b.luck -= n;
    b.potion -= k.potion; for (const [id, n] of crops) { st[id] -= n; if (!st[id]) delete st[id]; }
    if (rand() >= luckChance(base, n)) {
      if (plus >= EXP_PLUS_SAFE) { delete r.fails; const fall = rand() < EXP_OVER.drop, saved = fall && ward, drop = fall && !ward; if (saved) b.ward -= 1; if (drop) r.plus = plus - 1; return { ok: true, win: false, drop, saved, plus: r.plus, chance: plusChance(r.plus) }; } // +10 부터: 내려갈 수 있고 성공률은 쌓이지 않음
      r.fails = (r.fails || 0) + 1; return { ok: true, win: false, plus, chance: plusChance(plus, r.fails) };
    }
    r.plus = plus + 1; delete r.fails;
    this.addLog('🧪 {name|이} 강화제를 먹고 더 강해졌어요 (+{n})', { name: r.name || home.name, n: r.plus });
    return { ok: true, win: true, plus: r.plus };
  }
  // 화면용: 정찰이 없으면 두 칸 너머 방은 '?' · 숨은 방은 정찰·강아지가 있어야
  expView(now = Date.now()) {
    const s = this.state, e = s.exp, base = { maps: this.mapStars.reduce((a, n) => a + n, 0), mapStars: this.mapStars, mapKinds: this.mapKinds, pieces: s.expPieces || 0, guide: this.expGuide, early: !s.expGuided && !this.hasDigSite, roster: this.expRoster(now), shy: this.expShy(), mounts: this.mounts(), ride: this.ride?.uid, heart: this.heartReady ? { floor: (s.expHeart || 0) + 1 } : undefined, land: this.frontierOpen('moss') ? mossPower(s.expHeart) : undefined, spirit: this.spiritView(), command: COMMAND.on ? { ...cmdAt(s.lead?.xp), total: s.lead?.xp || 0, pts: this.leadPts, know: this.lead.know } : undefined, out: s.frontier?.moss && s.spirit?.out || undefined, trophy: Object.keys(s.expTrophy || {}), bead: LEGENDS.filter((L) => s[L.key]?.got).map((L) => L.id), grow: Object.fromEntries(LEGENDS.map((L) => [L.grow.id, s[L.key]?.grow || 0])), gym: this.gym, bag: { fish: s.expBag?.fish || 0, stone: s.expBag?.stone || 0, potion: s.expBag?.potion || 0, luck: s.expBag?.luck || 0, ward: s.expBag?.ward || 0, bell: s.expBag?.bell || 0, pill: s.expBag?.pill || 0, crop: this.premiumCount, prem: Object.fromEntries(PREMIUM_GOODS.map((g) => [g.premium, s.stock[g.id] || 0])), cropId: PREMIUM_GOODS.reduce((a, g) => ((s.stock[g.id] || 0) > (s.stock[a.id] || 0) ? g : a)).premium } };
    if (!e) return base;
    if (e.phase === 'party' && !e.star) base.roster = [...this.expLent(base.roster), ...base.roster];
    const { scout, far, nose } = this.expSees(e), at = e.pos == null ? -1 : e.nodes[e.pos].L, next = e.phase === 'run' ? this.expNext(e) : [];
    const nodes = e.nodes.filter((n) => nose || !n.hidden || e.path.includes(n.id)).map((n) => ({ id: n.id, L: n.L, k: n.k, n: n.n, next: n.next, hidden: n.hidden,
      type: n.L <= at + far || n.type === 'boss' || e.phase === 'done' || e.star === HEART_STAR ? n.type : '?' }));
    return { ...base, run: { phase: e.phase, ride: e.ride, star: e.star, floor: e.floor || null, fare: e.fare ? { star: e.fare.star, theme: themeOf(e.fare.theme) } : null, trait: (e.phase !== 'party' && e.trait) || null, pack: e.star ? undefined : EXP_GUIDE.pack, theme: e.theme, party: e.party, bell: !!e.bell, pos: e.pos, path: e.path, loot: e.loot, xp: e.xp, event: e.event, fight: !!e.fight || undefined, cmd: e.cmd, result: e.result, lunch: e.lunch && { items: e.lunch.items, meals: lunchMeals(e.lunch) }, nodes, next, scout, nose } };
  }
  // 🎄 눈꽃 트리 선물: 트리마다 하루(로컬 날짜) 한 번 — 레벨 구간(rewardGap)의 TREE_GIFT_SHARE 코인 + 🧪 TREE_GIFT_FERT, 그날 연 순서대로 treeGiftPart 만큼.
  // 오늘 연 트리는 state.treeGiftUids (없으면 농장에 한 상자이던 때 연 것 → 첫 트리로 침). 치웠다 다시 놓아도 하루에 여는 수는 트리 수까지
  treeGiftGot(now = Date.now()) { const s = this.state; return s.treeGiftDay !== localDay(now) ? [] : s.treeGiftUids || this.snowTrees().slice(0, 1); }
  snowTrees() { return this.state.decor.filter((d) => d.id === 'snow-tree').map((d) => d.uid).sort((a, b) => a - b); }
  treeGiftBoxes(now = Date.now()) { const all = this.snowTrees(), got = this.treeGiftGot(now); return all.filter((u) => !got.includes(u)).slice(0, Math.max(0, all.length - got.length)); }
  treeGiftReady(now = Date.now()) { return this.treeGiftBoxes(now).length > 0; }
  openTreeGift(uid = null, now = Date.now(), rand = Math.random) {
    const s = this.state, boxes = this.treeGiftBoxes(now), at = uid ?? boxes[0];
    if (!boxes.includes(at)) return fail(s.decor.some((d) => d.id === 'snow-tree') ? '오늘 선물은 벌써 열었어요' : '눈꽃 트리가 없어요');
    const got = [...this.treeGiftGot(now), at], part = treeGiftPart(got.length), before = this.level;
    const coins = Math.round(Math.max(100, Math.round(rewardGap(this.level) * TREE_GIFT_SHARE)) * part), fert = Math.max(1, Math.round(TREE_GIFT_FERT * part));
    s.treeGiftDay = localDay(now); s.treeGiftUids = got;
    s.coins += coins; s.lifetime.coins += coins; s.res.fert += fert; s.lifetime.fert += fert;
    this.earn('etc', coins);
    this.addLog('🎁 눈꽃 트리 밑 선물 상자 → +{c}🪙 · 🧪 +{f}', { c: coins.toLocaleString('en-US'), f: fert });
    const map = this.mapsOut && rand() < TREE_GIFT_MAP_P ? this.addMap(rand, this.luckyStar(rand)) : null;
    if (map) this.addLog('🗺️ 눈꽃 트리 밑 선물 상자에서 고대 보물지도가 나왔어요 (★{n})', { n: map.star });
    this.noteLevel(before);
    return { ok: true, coins, fert, ...(map && { star: map.star, theme: map.theme }) };
  }
  // 화면용: 떨어진 별 · 별자리 진행 (관측소가 없어도 도감 진행은 보냄)
  starsView(now = Date.now()) {
    const st = this.state.stars || freshStars();
    const done = (season) => CONSTELLATIONS[season].filter((c) => (st.got[c.id] || 0) >= c.pts.length).length;
    return {
      fallen: st.fallen.map((f) => ({ id: f.id, di: f.di, dj: f.dj })),
      got: { ...st.got }, dust: st.dust || 0, caught: st.caught || 0,
      done: Object.fromEntries(STAR_SEASONS.map((x) => [x, done(x)])),
      catchIn: Math.max(0, Math.round(((st.lastCatch || 0) + STAR_CATCH_GAP_S * 1000 - now) / 1000)),
      star: this.starCoins, dustK: STAR_DUST, seasonFert: STAR_SEASON_FERT,
      dustCoins: this.dustCoins, dustSun: this.dustSun, // 별가루 하나
      ...skyView(st), skyBusy: this.boosted, // 🔭 별자리 찾기: 지금 하늘 · 기다리는 하늘 수 · 길잡이별
    };
  }
  // 화면용: 닭장 uid → { egg: 알이 있는지, left: 다음 알까지 남은 ms }
  goldenEggView() {
    const out = {};
    for (const [uid, r] of Object.entries(this.state.goldenEggs || {})) out[uid] = { egg: !!r.egg, at: r.egg ? r.at || null : null, left: r.egg ? 0 : Math.round((1 - r.acc) * GOLDEN_EGG_EVERY_S * 1000) };
    return out;
  }
  // 물어 온 선물 받기
  collectGift(uid) {
    const home = this.petHome(uid);
    const r = home && this.state.pets[uid];
    if (!r?.gift) return fail('받을 선물이 없어요');
    const s = this.state, g = r.gift, before = this.level;
    r.gift = null;
    if (g.coins) { s.coins += g.coins; s.lifetime.coins += g.coins; }
    this.earn('etc', g.coins || 0);
    if (g.fert) { s.res.fert += g.fert; s.lifetime.fert += g.fert; }
    if (g.water) s.res.water += g.water;
    if (g.item) s.inventory[g.item] = (s.inventory[g.item] || 0) + 1;
    const name = r.name || home.name;
    if (g.item) this.addLog('✨ {name|이} 반짝이는 {item}을 주워 왔어요! (🔨 꾸미기 보관함)', { name, item: DECOR_BY_ID[g.item].name });
    else if (g.why === 'night') this.addLog('🎁 {name|이} 밤새 창고를 지키며 사냥한 {gift}을 가져왔어요 (🌙 ×{m})', { name, gift: `🧪${g.fert}`, m: g.m || CAT_NIGHT_MULT });
    else if (g.why === 'snow') this.addLog('🎁 {name|이} 눈밭에서 신나게 놀다 {gift}을 가져왔어요 (❄️ ×{m})', { name, gift: `🪙${g.coins}`, m: g.m || PENGUIN_WINTER_MULT });
    else if (g.why === 'shell') this.addLog('🎁 {name|이} 물놀이하다 주운 반짝이는 조개로 {gift}을 가져왔어요 (🐚 ×{m})', { name, gift: `🪙${g.coins}`, m: g.m || OTTER_SHELL_MULT });
    else if (g.why === 'berry') this.addLog('🎁 {name|이} 숲에서 딴 산딸기와 {gift}을 가져왔어요 (🍓 ×{m})', { name, gift: `🪙${g.coins}`, m: g.m || BEAR_BERRY_MULT });
    else if (g.why === 'dew') this.addLog('🎁 {name|이} 털에 모은 이슬과 {gift}을 가져왔어요 (💧 진짜이슬 +{w})', { name, gift: `🪙${g.coins}`, w: g.water });
    else if (g.why === 'shiny') this.addLog('🎁 {name|이} 반짝이는 것들을 주워 {gift}을 가져왔어요 (✨ ×{m})', { name, gift: `🪙${g.coins}`, m: g.m || RACCOON_COIN_MULT });
    else this.addLog(isCat(home.pet) ? '🎁 {name|이} 사냥해서 {gift}을 가져왔어요' : '🎁 {name|이} {gift}을 가져왔어요', { name, gift: g.coins ? `🪙${g.coins}` : `🧪${g.fert}` });
    this.noteLevel(before);
    return { ok: true, gift: g };
  }
  // 🎁 펫 목록의 '선물 모두 받기': 선물을 든 펫 모두에게서 한 번에 (받은 개수·합계를 돌려줌)
  collectAllGifts() {
    const got = { n: 0, coins: 0, fert: 0, water: 0, items: [], each: [] }; // each: 펫마다 받은 것 (화면이 그 줄·그 펫에서 날려 보냄)
    for (const { d } of this.petHomes()) {
      if (!this.state.pets[d.uid]?.gift) continue;
      const r = this.collectGift(d.uid);
      if (!r.ok) continue;
      got.n++;
      got.coins += r.gift.coins || 0;
      got.fert += r.gift.fert || 0;
      got.water += r.gift.water || 0;
      if (r.gift.item) got.items.push(r.gift.item);
      got.each.push({ uid: d.uid, coins: r.gift.coins || 0, fert: r.gift.fert || 0, water: r.gift.water || 0, item: r.gift.item || null });
    }
    if (!got.n) return fail('받을 선물이 없어요');
    return { ok: true, ...got };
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
    if (p?.auto && this.level >= AUTO_PICK_LEVEL) return p.pin && CROP[p.pin] && !this.cropLocked(CROP[p.pin]) ? p.pin : this.smartCrop(i);
    const last = s.plots[i]?.last;
    return last && CROP[last] && !this.cropLocked(CROP[last]) ? last : s.seed && CROP[s.seed] && !this.cropLocked(CROP[s.seed]) ? s.seed : CROPS[0].id;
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
    const speed = this.growthSpeed / (this.boosted ? 2 : 1);
    const mult = {};
    const bump = (id, m) => { mult[id] = Math.max(mult[id] || 1, m); };
    for (const [wid, w] of Object.entries(WORKSHOPS)) {
      const shops = s.paused?.[wid] ? 0 : s.decor.filter((d) => d.id === wid).length; // 멈춘 공방은 재료를 기다리지 않음
      const ins = w.inputs.filter((id) => CROP[id] && CROP[id].level <= lv && !this.spared(wid, id));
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
    // 1초에 버는 값. 📉 시세가 도는 레벨이면 '이 칸을 더 심으면 농장 전체가 1초에 버는 값이 얼마나 느나'(한계 수입) —
    // 앞으로 시장에 풀릴 몫은 지금 밭 칸 구성(자라는 칸 + 심으러 가는 칸, 이 칸 빼고)으로 어림 → 비싼 작물만 몰리지 않고 섞임
    let value = (c) => (this.cropSell(c.id) * (mult[c.id] || 1)) / c.grow;
    if (lv >= MARKET_LEVEL) {
      const flow = {};
      const put = (id) => { const k = CROP[id]; if (k && !k.golden) flow[id] = (flow[id] || 0) + k.sell / k.grow; };
      s.plots.forEach((p, k) => { if (k !== i && p.crop) put(p.crop); });
      for (const j of this.jobs.values()) if (j.kind === 'plant' && j.plot !== i) put(j.crop);
      const w = Object.fromEntries(crops.map((c) => [c.id, this.cropSellRaw(c.id) / c.sell])); // 제철·대목·유물 배수
      const earn = (fl) => { const T = Object.values(fl).reduce((a, b) => a + b, 0); return Object.entries(fl).reduce((a, [id, r]) => a + r * (w[id] ?? 1) * marketMul(r / T), 0); };
      const now0 = earn(flow);
      value = (c) => (earn({ ...flow, [c.id]: (flow[c.id] || 0) + c.sell / c.grow }) - now0) * (mult[c.id] || 1);
    }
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
      if (on) { p.auto = true; delete p.pin; } else delete p.auto; // 알아서 심기를 켜면 고정 작물(예약)은 풀림
      n++;
    }
    if (n) this.addLog(on ? '🤖 밭 {n}칸: 알아서 심기 켬' : '🤖 밭 {n}칸: 알아서 심기 끔', { n });
    return { ok: true, count: n };
  }
  // 실제로 심을 작물: 원래 심던 작물(seedFor)을 살 수 있으면 그것, 모자라면 지금 자원으로 살 수 있는 것 중 가장 비싸게 팔리는 것.
  // reserved: 다른 일꾼이 이미 맡아 둔 씨앗값. 아무것도 못 사면 null
  // 다음 작물 예약 = 이 칸 작물 고정: 칸이 기억하는 작물(last)을 바꿔 둠. 지금 자라는 건 그대로, 거둔 뒤부터 일꾼·파종기가 계속 이걸 심음
  // 칸은 '🔖 고정 작물'과 '🤖 알아서' 둘 중 하나 — 예약하면 알아서 심기를 끄고, 알아서 심기를 켜면 예약이 풀림 (같은 버튼이 늘 같은 일)
  // cropId 가 null 이면 예약 취소 (기억은 지금 자라는 작물로, 알아서 심기면 다시 알아서)
  // sow: 씨앗을 들고 누른 것 → 빈칸은 일꾼·파종기를 기다리지 않고 지금 심음 (씨앗값이 되는 데까지 · ✋ 파종 멈춤 칸은 비워 둠). sown 심은 칸 · short 씨앗값이 모자라 못 심은 칸
  reservePlots(plots, cropId, sow = false) {
    const s = this.state, c = cropId == null ? null : own(CROP, cropId);
    if ((cropId != null && !c) || !Array.isArray(plots)) return fail('잘못된 요청');
    if (c && this.cropLocked(c)) return this.cropLockFail(c);
    const ids = [...new Set(plots)].filter((i) => isIndex(i, s.plots) && s.plots[i]);
    if (!ids.length) return fail('예약할 밭이 없어요');
    let n = 0;
    for (const i of ids) {
      const p = s.plots[i];
      if (!c || c.id === p.crop) { // 취소 (또는 지금 작물로 되돌림). 지금 자라는 작물로 예약하면 그 작물로 고정 → 알아서 심기는 끔
        const fix = c && p.auto;
        if (p.pin || (p.crop && p.last !== p.crop) || fix) { delete p.pin; if (p.crop) p.last = p.crop; if (fix) delete p.auto; n++; }
        continue;
      }
      // 예약 = 이 칸 작물 고정 ('앞으로 계속'). 🤖 알아서 심기와는 둘 중 하나라 켜져 있으면 끔
      if (p.last !== c.id || p.pin !== c.id || p.auto) { p.last = c.id; p.pin = c.id; delete p.auto; n++; }
    }
    let sown = 0, short = 0;
    if (c && sow) for (const i of ids) { const p = s.plots[i]; if (!p.crop && !p.hold) this.plant(i, c.id, true).ok ? sown++ : short++; }
    if (sown) { s.seed = c.id; this.addLog('{emoji} {name} {n}칸 심음', { n: sown, emoji: c.emoji, name: c.name }); }
    if (n > sown && c) this.addLog('🔖 밭 {n}칸: 다음엔 {emoji} {name}', { n, emoji: c.emoji, name: c.name });
    return { ok: true, count: n, sown, short };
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
    if (this.cropLocked(c)) return this.cropLockFail(c);
    if (!this.canAfford(cropId)) return fail('자원이 모자라서 새로 심을 수 없어요');
    const old = CROP[p.crop];
    s.plots[i] = emptyPlot(cropId, null, p.auto, p.hold);
    if (p.hv) s.plots[i].hv = p.hv;
    this.plant(i, cropId, true);
    this.addLog('⛏️ {e1} {n1} 갈아엎고 {e2} {n2} 심음', { e1: old.emoji, n1: old.name, e2: c.emoji, n2: c.name });
    return { ok: true };
  }
  // ⛏️ 밭 구획 통째로 갈아엎기 (농기구): 정해 둔 작물과 다른 게 자라는 칸만 — 다 자란 칸은 거두면 바뀌니 그대로, 씨앗값이 모자란 칸은 남겨 둠
  replowField(k) {
    const s = this.state;
    if (!isIndex(k, s.fields)) return fail('없는 밭이에요');
    const autoOn = this.level >= AUTO_PICK_LEVEL, todo = [];
    for (let i = k * FIELD_PLOTS; i < (k + 1) * FIELD_PLOTS && i < s.plots.length; i++) {
      const p = s.plots[i], c = CROP[p?.crop], want = own(CROP, p?.pin || (p?.auto && autoOn ? null : p?.last));
      if (c && want && want.id !== c.id && p.progress < c.grow && !this.cropLocked(want)) todo.push([i, want.id]);
    }
    if (!todo.length) return fail('⛏️ 먼저 씨앗을 들고 이 밭을 눌러 새로 키울 작물을 정해요');
    let n = 0;
    for (const [i, id] of todo) {
      if (!this.canAfford(id)) continue;
      const p = s.plots[i];
      s.plots[i] = emptyPlot(id, null, p.auto, p.hold);
      if (p.hv) s.plots[i].hv = p.hv;
      this.plant(i, id, true); n++;
    }
    if (!n) return fail('자원이 모자라서 새로 심을 수 없어요');
    this.addLog('⛏️ {k}번째 밭 {n}칸을 갈아엎고 새로 심었어요', { k: k + 1, n });
    return { ok: true, n, skipped: todo.length - n };
  }
  pickCrop(i, reserved = {}) {
    if (this.state.plots[i]?.hold) return null; // 이 칸은 자동 파종 멈춤
    const ok = (c) => !this.cropLocked(c) && Object.entries(this.plantCost(c.id, i)).every(([k, v]) => this.state.res[k] - (reserved[k] || 0) >= v);
    const want = CROP[this.seedFor(i)];
    // 자원이 모자라면 다른 작물로 대신 심지 않고 자원이 모일 때까지 비워 둠 (예약·알아서·기억한 작물 모두)
    // (대신 심으면 자원이 빠듯할 때마다 싼 작물이 섞여 심기고, 고른 작물을 심을 자원이 영영 안 모임)
    return ok(want) ? want.id : null;
  }
  // 손으로 심어야 할 빈 칸: 일꾼(Claude 작업 중)·자동 파종기가 곧 다시 심을 칸은 뺌.
  // 둘 다 쉬면 빈 칸 모두 (✋ 멈춘 칸·알아서 심기 칸 빼고). 일꾼·파종기가 있는데도 빈 칸은 자원이 모자란 칸 → '쉬는 중' 안내가 맡음
  handPlots() {
    const s = this.state;
    if (this.crewOut || s.upgrades.autoPlant) return [];
    const out = [];
    s.plots.forEach((p, i) => { if (p && !p.crop && !p.auto && !p.hold) out.push(i); });
    return out;
  }
  // 자원이 모자라 쉬는 빈 칸: 칸 수 + 무엇이 모자란지 (✋ 멈춘 칸은 빼고)
  waitingPlots() {
    const s = this.state, lack = new Set();
    let n = 0;
    s.plots.forEach((p, i) => {
      if (!p || p.crop || p.hold) return;
      const c = CROP[this.seedFor(i)];
      const short = Object.entries(this.plantCost(c.id, i)).filter(([k, v]) => s.res[k] < v).map(([k]) => k);
      if (short.length) { n++; short.forEach((k) => lack.add(k)); }
    });
    return { n, lack: [...lack] };
  }
  canAfford(cropId) {
    return Object.entries(this.plantCost(cropId)).every(([k, v]) => this.state.res[k] >= v);
  }

  // 일꾼 농사: 밖에 있는 일꾼마다 한 번에 일 하나.
  // - 수확: 다 자란 칸에 들어가 거두고, 자원이 되면 그 자리에 바로 다시 심고 나온다
  // - 파종: 빈 칸에 심는다
  // 다 자란 칸이 끊이지 않으면 파종이 영영 밀리므로, 심을 수 있는 빈 칸이 있으면 수확과 파종을 번갈아 맡는다.
  // 일감을 받으면 JOB_WALK_MS 동안 걸어가고(화면에서 그 일꾼이 그 칸으로 감), 도착하면 실제로 한다.
  // 새참 때인지 (시험에선 시각과 상관없게 바꿔 끼움)
  onSnack(id, now) { return onSnack(id, now); }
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
      if (job.kind === 'tend') { if (this.decorByUid(job.uid)) this.tended.set(job.uid, now + TEND_MIN * 60_000); continue; } // 🐄🐔 여물·모이를 줌
      const p = s.plots[job.plot];
      if (!p) continue;
      if (job.kind === 'harvest' && p.crop && p.progress >= CROP[p.crop].grow) {
        this.harvest(job.plot, 'crew');
        if (!s.plots[job.plot].crop) crewPlant(job.plot, this.pickCrop(job.plot)); // 거둔 자리에 바로 다시
      } else if (job.kind === 'plant' && !p.crop) crewPlant(job.plot, job.crop);
    }
    // 쉬는 일꾼에게 새 일. 밭 칸은 일꾼이 가장 적은 구획부터, 같으면 가장 오래전에 일한 구획부터 (번호 순이면 모두 첫 구획에 몰림)
    this.fieldAt ||= new Map(); // 구획 → 마지막으로 일감을 준 시각
    const taken = new Set([...this.jobs.values()].map((j) => j.plot).filter((p) => p != null));
    const tending = new Set([...this.jobs.values()].map((j) => j.uid).filter((u) => u != null));
    const pickPlot = (ok) => {
      const load = new Map();
      for (const j of this.jobs.values()) if (j.plot != null) { const f = Math.floor(j.plot / FIELD_PLOTS); load.set(f, (load.get(f) || 0) + 1); }
      let best = -1, bl = Infinity, ba = Infinity;
      s.plots.forEach((p, i) => {
        if (taken.has(i) || !ok(p, i)) return;
        const f = Math.floor(i / FIELD_PLOTS), l = load.get(f) || 0, at = this.fieldAt.get(f) || 0;
        if (l < bl || (l === bl && at < ba)) { bl = l; ba = at; best = i; }
      });
      return best;
    };
    // 🐄🐔 돌볼 곳: 효과가 끝났거나 곧 끝나는 목장·닭장 중 가장 오래 안 돌본 곳 (다른 일꾼이 가는 곳은 빼고)
    // 가장 오래 안 돌본 곳 — 똑같이 오래된 곳(아직 한 번도 안 돌본 곳 등)끼리는 아무 데나 (지은 순서로 고르면 한꺼번에 지은 옆 건물만 돌봐 한 구역에 몰림)
    const pickPen = () => {
      const can = s.decor.filter((d) => PEN_KINDS.includes(d.id) && !tending.has(d.uid) && (this.tended.get(d.uid) || 0) < now + 60_000);
      if (!can.length) return null;
      const old = Math.min(...can.map((d) => this.tended.get(d.uid) || 0)), pool = can.filter((d) => (this.tended.get(d.uid) || 0) === old);
      return pool[Math.floor(Math.random() * pool.length)];
    };
    for (const w of workers) {
      if (this.jobs.has(w.id) || this.onSnack(w.id, now)) continue; // 새참 중이면 새 일을 받지 않음 (하던 일은 마침)
      const ripe = pickPlot((p) => p.crop && p.progress >= CROP[p.crop].grow);
      // 파종: 이미 다른 일꾼이 맡은 씨앗값까지 빼고 살 수 있을 때만
      const reserved = { sun: 0, water: 0 };
      for (const j of this.jobs.values()) if (j.kind === 'plant') for (const [k, v] of Object.entries(this.plantCost(j.crop, j.plot))) reserved[k] += v;
      const empty = pickPlot((p, i) => !p.crop && this.pickCrop(i, reserved));
      const plantJob = empty >= 0 ? { plot: empty, kind: 'plant', crop: this.pickCrop(empty, reserved) } : null;
      const harvestJob = ripe >= 0 ? { plot: ripe, kind: 'harvest' } : null;
      // 방금 수확했으면 이번엔 파종 먼저 (번갈아)
      let job = this.lastKind.get(w.id) === 'harvest' ? plantJob || harvestJob : harvestJob || plantJob;
      // 밭일이 없거나, 돌본 지 TEND_GAP_MS 가 지났으면 목장·닭장 돌보기
      if (!this.lastTend.has(w.id)) this.lastTend.set(w.id, now); // 처음 나온 일꾼은 밭일부터 (돌보기는 TEND_GAP_MS 뒤 — 밭일이 없으면 바로)
      if (!job || now - this.lastTend.get(w.id) >= TEND_GAP_MS) {
        const pen = pickPen();
        if (pen) { job = { uid: pen.uid, kind: 'tend', pen: pen.id }; this.lastTend.set(w.id, now); }
      }
      if (!job) continue; // 이 일꾼은 할 일이 없음
      if (job.kind !== 'tend') this.lastKind.set(w.id, job.kind);
      job.doneAt = now + (job.kind === 'tend' ? TEND_WALK_MS : JOB_WALK_MS);
      this.jobs.set(w.id, job);
      if (job.plot != null) { taken.add(job.plot); this.fieldAt.set(Math.floor(job.plot / FIELD_PLOTS), now); }
      if (job.uid != null) tending.add(job.uid);
    }
  }

  // ---- 플레이어 행동 ----
  act(action) {
    switch (action.type) {
      case 'plant': return this.plant(action.plot, action.crop);
      case 'harvest': return this.harvest(action.plot);
      case 'harvestAll': return this.harvestAll();
      case 'fertilize': return this.fertilize(action.plot);
      case 'fertilizeField': return this.fertilizeField(action.field);
      case 'rushField': return this.rushField(action.field);
      case 'upgrade': return this.upgrade(action.id);
      case 'buyDecor': return this.buyDecor(action.id);
      case 'placeDecor': return this.placeDecor(action);
      case 'buyPlaceDecor': return this.buyPlaceDecor(action);
      case 'moveDecor': return this.moveDecor(action);
      case 'storeDecor': return this.storeDecor(action.uid);
      case 'moveGroup': return this.moveGroup(action);
      case 'undoMoveGroup': return this.undoMoveGroup();
      case 'storeGroup': return this.storeGroup(action.uids);
      case 'penSpread': return this.penSpread(action);
      case 'undoPenSpread': return this.undoPenSpread();
      case 'moveBuilding': return this.moveBuilding(action);
      case 'buyBuilding': return this.buyBuilding(action.id);
      case 'placeBuilding': return this.placeBuilding(action);
      case 'paintGround': return this.paintGround(action.tiles);
      case 'paintBridge': return this.paintBridge(action.tiles);
      case 'paintRail': return this.paintRail(action.tiles);
      case 'moveStation': return this.moveStation(action.from, action.to);
      case 'buyTrain': return this.buyTrain();
      case 'buyRailTheme': return this.buyRailTheme(action.id);
      case 'setRailTheme': return this.setRailTheme(action.id);
      case 'upgradeHouse': return this.upgradeHouse();
      case 'layWater': return this.layWater(action.tiles);
      case 'undoPaint': return this.undoPaint();
      case 'paintFence': return this.paintFence(action.edges);
      case 'dismissConvertNote': delete this.state.convertNote; return { ok: true };
      case 'levelOpened': return this.levelOpenedRange(action.from, action.to);
      case 'upgradeSprinkler': return this.upgradeSprinkler(action.field);
      case 'setFieldFeed': return this.setFieldFeed(action.field, !!action.on);
      case 'setFieldPremium': return this.setFieldPremium(action.field, !!action.on);
      case 'setFeedKeep': return this.setFeedKeep(action.n);
      case 'setFieldSign': return this.setFieldSign(action.spot);
      case 'upgradeSprinklerAll': return this.upgradeSprinklerAll();
      case 'placeGreenhouse': return this.placeGreenhouse(action.field, action.from);
      case 'storeGreenhouse': return this.storeGreenhouse(action.field);
      case 'placeField': return this.placeField(action);
      case 'clearTrees': return this.clearTrees(action.tiles);
      case 'moveField': return this.moveField(action);
      case 'petAnimal': return this.petAnimal(action.uid);
      case 'petBubble': return this.petBubble(action.uid);
      case 'sellStock': return this.sellStock(action.crop ?? null, action.n ?? null, !!action.keep);
      case 'reservePlots': return this.reservePlots(action.plots, action.crop, action.sow === true);
      case 'setPlotHold': return this.setPlotHold(action.plots, !!action.on);
      case 'setPlotAuto': return this.setPlotAuto(action.plots, action.on);
      case 'pauseWorkshop': return this.pauseWorkshop(action.id, action.on, action.input);
      case 'pauseConverter': return this.pauseConverter(action.kind, action.on);
      case 'upgradeDecor': return this.upgradeDecor(action.uid);
      case 'upgradeDecorAll': return this.upgradeDecorAll(action.id);
      case 'replow': return this.replow(action.plot, action.crop);
      case 'replowField': return this.replowField(action.field);
      case 'deliverOrder': return this.deliverOrder(action.id, action.pick);
      case 'callErrand': return this.callErrand(action.pick || null);
      case 'petErrand': return this.petErrand();
      case 'eggErrand': return this.eggErrand();
      case 'callRumor': return this.callRumor();
      case 'signText': return this.signText(action.uid, action.text);
      case 'merchantTrade': return this.merchantTrade(action.k);
      case 'iceTreat': return this.iceTreat();
      case 'merchantSeen': return this.merchantSeen();
      case 'treeDraw': return this.drawTreeCard();
      case 'makeWish': return this.makeWish(action.weather);
      case 'seasonWish': return this.makeSeasonWish(action.season);
      case 'seasonTicket': return this.useSeasonTicket(action.season);
      case 'claimAch': return this.claimAchievement(action.id, action.kind);
      case 'startFrontier': return this.startFrontier(action.id);
      case 'claimAchBest': return this.claimAchievementsBest(typeof action.id === 'string' ? action.id : null);
      case 'buildSnowman': return this.buildSnowman(action.i, action.j);
      case 'fishCatch': return this.fishCatch(action.kind);
      case 'fishLand': return this.fishLand(action.kind, action.cm);
      case 'fishLose': return this.fishLose();
      case 'lordMet': return this.lordMet();
      case 'fishPrint': return this.fishPrint(action.kind);
      case 'removeSnowman': return this.removeSnowman(action.i, action.j);
      case 'declineOrder': return this.declineOrder(action.id);
      case 'treatAnimal': return this.treatAnimal(action.uid);
      case 'collectGift': return this.collectGift(action.uid);
      case 'collectAllGifts': return this.collectAllGifts();
      case 'collectGoldenEgg': return this.collectGoldenEgg(action.uid);
      case 'collectStar': return this.collectStar(action.id);
      case 'skyOpen': return this.skyOpen();
      case 'skyPick': return this.skyPick(action.a, action.b);
      case 'skyHint': return this.skyHint();
      case 'wildCarrot': return this.wildCarrot();
      case 'wildScare': return this.wildScare();
      case 'restoredSeen': delete this.state.restored; return { ok: true };
      case 'wildSeen': return this.wildSeen();
      case 'unicornOpen': return this.unicornOpen(!!action.met);
      case 'unicornLink': return this.unicornLink(action.w);
      case 'unicornHint': return this.unicornHint();
      case 'unicornSeen': return this.unicornSeen();
      case 'byeolSeen': return this.byeolSeen();
      case 'collectShard': return this.collectShard(action.id);
      case 'pickCell': return this.pickCell(action.cell);
      case 'pickDown': return this.pickDown();
      case 'expOpen': return this.expOpen([0, 1, 2, 3, HEART_STAR].includes(action.star) ? action.star : null, typeof action.theme === 'string' ? action.theme : null, fareIn(action.fare));
      case 'fleaAsk': return this.fleaAsk();
      case 'fleaPut': return this.fleaPut(action.id);
      case 'fleaBack': return this.fleaBack(action.k);
      case 'fleaOpen': return this.fleaOpen(action.k);
      case 'fleaGrow': return this.fleaGrow(action.at);
      case 'spiritAsk': return this.spiritAsk();
      case 'spiritGive': return this.spiritGive(action.k);
      case 'spiritDone': return this.spiritDone();
      case 'spiritTold': return this.spiritTold();
      case 'mossSeen': return this.mossSeen();
      case 'expStart': return this.expStart(action.party, action.lunch, undefined, !!action.bell);
      case 'expMove': return this.expMove(action.id, action.command === true);
      case 'expOrder': return this.expOrder(action.n, action.order && typeof action.order === 'object' ? action.order : null);
      case 'expEvent': return this.expEvent(action.choice);
      case 'expRetreat': return this.expRetreat();
      case 'expLearn': return this.expLearn(action.id);
      case 'expDrop': return this.expDrop(action.id);
      case 'expForget': return this.expForget();
      case 'expClose': return this.expClose();
      case 'expBrew': return this.expBrew();
      case 'expTrain': return this.expTrain(action.uid);
      case 'expRide': return this.expRide(action.uid ?? null);
      case 'expMeal': return this.expMeal(action.uid);
      case 'expPill': return this.expPill(action.uid);
      case 'expEnhance': return this.expEnhance(action.uid, undefined, Number.isInteger(action.luck) && action.luck > 0 ? action.luck : 0, action.ward === true);
      case 'catchStar': return this.catchStar();
      case 'openTreeGift': return this.openTreeGift(action.uid);
      case 'convertNow': return this.convertNow(action.kind);
      case 'namePet': return this.namePet(action.uid, action.name);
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
    if (this.cropLocked(c)) return this.cropLockFail(c);
    const cost = this.plantCost(cropId, i);
    for (const [k, v] of Object.entries(cost)) {
      if (s.res[k] < v) return fail(k === 'sun' ? '☀️ 햇빛이 부족해요 — Claude 를 더 써보세요!' : '💧 물이 부족해요 — Claude 를 더 써보세요!');
    }
    for (const [k, v] of Object.entries(cost)) { s.res[k] -= v; this.flowAdd(k, 'Out', v); }
    s.plots[i] = { crop: cropId, progress: 0, last: keepLast || cropId };
    if (p.hv) s.plots[i].hv = p.hv; // 거둔 횟수는 다시 심어도 이어감
    if (p.pin && p.pin !== cropId) s.plots[i].pin = p.pin; // 예약한 작물을 심을 때까지 예약은 남김
    if (p.auto) s.plots[i].auto = true;
    if (p.hold) s.plots[i].hold = true;
    if (!silent) { s.seed = cropId; this.addLog('{emoji} {name} 심음', { emoji: c.emoji, name: c.name }); } // 직접 심은 씨앗 = 일꾼이 새 칸에 심을 씨앗
    this.autoPremium(i); // 특등급이 먼저 정해져야 물비료가 특등급 비료값으로 들어감
    this.autoFeed(i);
    return { ok: true };
  }
  // ✨ 특등급: 켠 구획이고 더 많이 쌓인 자원(햇빛·물)이 넘쳐 있으면, 그 자원을 씨앗 값의 PREMIUM_COST 배 더 써서 특등급으로
  autoPremium(i) {
    const s = this.state, f = s.fields?.[Math.floor(i / FIELD_PLOTS)], p = s.plots[i], c = CROP[p?.crop];
    if (!c || c.golden || p.premium || !f?.premium) return false;
    const k = (s.res.sun || 0) >= (s.res.water || 0) ? 'sun' : 'water', need = Math.ceil((c.cost[k] || 0) * this.premiumCost * Math.min(1, this.seedMult(i))); // 웃돈도 씨앗 절약·햄스터만큼 (하한 그대로)
    if (!need || s.res[k] - need < PREMIUM_MIN) return false;
    s.res[k] -= need; this.flowAdd(k, 'Out', need);
    p.premium = k;
    return true;
  }
  // ✨ 특등급 켜기·끄기 (밭 구획 하나). 켤 때는 햇빛이나 물이 PREMIUM_MIN 넘게 쌓여 있어야 (끄는 건 언제나)
  setFieldPremium(k, on) {
    const s = this.state;
    if (!isIndex(k, s.fields)) return fail('없는 밭이에요');
    if (on && Math.max(s.res.sun || 0, s.res.water || 0) < PREMIUM_MIN) return fail('✨ 햇빛이나 물이 {n}개 넘게 쌓이면 특등급을 키울 수 있어요', { n: PREMIUM_MIN.toLocaleString('en-US') });
    if (on) s.fields[k].premium = true; else delete s.fields[k].premium;
    this.addLog(on ? '✨ {n}번째 밭 특등급 재배 켬 — 넘치는 햇빛·물을 듬뿍 써서 키워요' : '✨ {n}번째 밭 특등급 재배 끔', { n: k + 1 });
    return { ok: true };
  }

  // 심는 값: 하트 5개 햄스터 집 둘레 밭이면 HAMSTER_SEED_SAVE 만큼 덜 듦 (올림 — 당근도 최소 1씩은 듦)
  // 🧬 종자 연구소 씨앗 절약과 곱하고, 원래 값의 SEED_COST_FLOOR 아래로는 안 내려감 (i 를 모르면 햄스터는 빼고)
  // 씨앗값 배율: 🧬 씨앗 절약 × 🐹 햄스터 (원래 값의 SEED_COST_FLOOR 아래로는 안 감) — 보통 씨앗값과 ✨ 특등급 웃돈에 같이 씀
  seedMult(i) {
    const ham = i != null && this.hasSkilledPet('hamster') && this.petSkillNear('hamster', i) ? 1 - HAMSTER_SEED_SAVE * this.petSkillNear('hamster', i) : 1;
    return Math.max(SEED_COST_FLOOR, ham * seedSaveMult(this.state.upgrades.seedSave));
  }
  plantCost(cropId, i) {
    const cost = CROP[cropId].golden ? this.goldenCost() : CROP[cropId].cost;
    const m = this.seedMult(i);
    if (m >= 1) return cost;
    return Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.max(1, Math.ceil(v * m))]));
  }

  harvest(i, auto = false) {
    const s = this.state;
    if (!isIndex(i, s.plots)) return fail('잘못된 요청');
    const p = s.plots[i];
    if (!p || !p.crop) return fail('빈 밭이에요');
    const c = CROP[p.crop];
    if (p.progress < c.grow) return fail('아직 자라는 중이에요');
    if (c.golden) return this.harvestGolden(i, auto);
    // 농장 레벨은 거둔 작물의 값으로 오름 (창고에 쌓아 둬도). 창고에 자리가 있으면 쌓고, 없으면 바로 판매
    const t = this.day; // 세기 전에 오늘 기록부터
    const before = this.level; // 코인을 더하기 전 레벨
    const price = this.cropSell(c.id);
    s.lifetime.coins += price;
    this.earn('farm', price);
    s.lifetime.harvests += 1;
    t.crops[c.id] = (t.crops[c.id] || 0) + 1;
    // ✨ 특등급 칸은 특등급 작물로 창고에 (가득 차면 특등급 값으로 바로 팔림 — 웃돈은 레벨 값 lifetime.coins 엔 안 셈)
    const sid = p.premium ? PREMIUM_PREFIX + c.id : c.id;
    const stored = this.storeCrop(sid) > 0;
    if (!stored) { const pay = p.premium ? this.premiumPay(c.id) : this.cropPay(c.id); s.coins += pay; if (p.premium) this.earn('farm', pay - price); }
    if (p.premium) (this.premLog ||= { n: 0 }).n++;
    // 🐟 붕어빵 가게: 특등급 칸을 거둘 때마다 BUNGEO_PREMIUM_EXTRA 씩 쌓다가 1이 넘으면 특등급 하나 더 (덤처럼 농장 레벨에도 셈)
    const bungeo = p.premium ? seasonStack(this.decorCount('bungeoppang-stall')) : 0; // 🐟 n 채: 25% → 42% → 53% → 60% → 65%
    let bn = 0; // 붕어빵 덤 개수 (📉 시장에 셈)
    if (bungeo) {
      const ba = (this.yieldAcc ||= {}), bk = `b:${c.id}`;
      ba[bk] = (ba[bk] || 0) + BUNGEO_PREMIUM_EXTRA * bungeo;
      while (ba[bk] >= 1 - 1e-9) {
        ba[bk] -= 1;
        s.lifetime.coins += price; this.earn('farm', price); t.crops[c.id] += 1; bn++;
        if (!(this.storeCrop(sid) > 0)) { const pay = this.premiumPay(c.id); s.coins += pay; this.earn('farm', pay - price); }
        this.premLog.n++;
      }
    }
    // 🚿🧺 스프링클러·창고 수확 덤 (비료 100% 뒤): 구획마다 쌓다가 1이 넘으면 한 개 더 — 덤도 농장 레벨(lifetime.coins)에 셈
    const fk = Math.floor(i / FIELD_PLOTS), yb = this.fieldYield()[fk] || 0, acc = (this.yieldAcc ||= {});
    let extra = 0;
    if (yb > 0) { acc[fk] = (acc[fk] || 0) + yb; while (acc[fk] >= 1) { acc[fk] -= 1; extra++; } }
    if (extra) { s.lifetime.coins += price * extra; this.earn('farm', price * extra); }
    // ⭐ 작물 숙련: 이 작물을 거둔 횟수 +1, 별이 오르면 일지에. 별만큼 덤 (작물마다 따로 쌓음)
    const m = (s.mastery ||= {}), was = masteryStar(m[c.id]);
    m[c.id] = (m[c.id] || 0) + 1;
    const star = masteryStar(m[c.id]), mk = `m:${c.id}`;
    const mb = (1 + MASTERY_BONUS[star]) * (1 + SEED_YIELD_PER * (s.upgrades.seedYield || 0)) - 1; // ⭐ 숙련 × 🧬 품종 개량
    // ⭐🧬 숙련·품종 개량 덤도 농장 레벨(lifetime.coins)에 셈 (스프링클러·창고 덤처럼)
    let mExtra = 0;
    if (mb > 0) { acc[mk] = (acc[mk] || 0) + mb; while (acc[mk] >= 1 - 1e-9) { acc[mk] -= 1; mExtra++; } } // 소수를 계속 더하면 1 바로 아래에 걸리는 오차
    s.lifetime.coins += price * mExtra;
    this.earn('farm', price * mExtra);
    extra += mExtra;
    // 👑 그 작물의 명인 전용 꾸미기가 맵에 있으면: 최종 수확(1 + 스프링클러 덤 + 숙련·품종 개량 덤)의 +20% — 숙련처럼 농장 레벨에도 셈
    const db = this.masterDecorBonus(c.id);
    if (db > 0) {
      const dk = `d:${c.id}`; let dExtra = 0;
      acc[dk] = (acc[dk] || 0) + db * (1 + yb + mb);
      while (acc[dk] >= 1 - 1e-9) { acc[dk] -= 1; dExtra++; }
      s.lifetime.coins += price * dExtra;
      this.earn('farm', price * dExtra);
      extra += dExtra;
    }
    // 🏡 온실 안 제철 아닌 작물: 최종 수확의 +50% (제철에 비싸게 파는 몫을 수확으로) — 농장 레벨에도 셈
    if (s.fields[fk]?.gh && !this.inSeason(c.id)) {
      const gk = `g:${c.id}`; let gExtra = 0;
      acc[gk] = (acc[gk] || 0) + GREENHOUSE.yield * (1 + extra);
      while (acc[gk] >= 1 - 1e-9) { acc[gk] -= 1; gExtra++; }
      s.lifetime.coins += price * gExtra;
      this.earn('farm', price * gExtra);
      extra += gExtra;
    }
    // 🌊 물레방아 물이 닿은 밭: 최종 수확(온실 덤까지)의 +20% — 농장 레벨에도 셈
    if (this.wheelReach().fields.includes(fk)) {
      const wk = `w:${c.id}`; let wExtra = 0;
      acc[wk] = (acc[wk] || 0) + WATERWHEEL.yield * (1 + extra);
      while (acc[wk] >= 1 - 1e-9) { acc[wk] -= 1; wExtra++; }
      s.lifetime.coins += price * wExtra;
      this.earn('farm', price * wExtra);
      extra += wExtra;
    }
    let soldExtra = 0; // 창고가 차서 바로 팔린 덤 (일지의 코인에 더함)
    for (let n = 0; n < extra; n++) { t.crops[c.id] += 1; if (!(this.storeCrop(c.id) > 0)) { s.coins += price; soldExtra++; } }
    this.marketAdd(c.id, 1 + bn + extra); // 📉 거둔 만큼 시장에 풀림
    s.plots[i] = emptyPlot(p.last || c.id, p.pin, p.auto, p.hold); // 대신 심었던 작물이어도 그 칸의 원래 작물·예약·알아서·파종 멈춤을 기억
    s.plots[i].hv = ((p.hv | 0) + 1) % 1e6; // 🧺 이 칸을 거둔 횟수: 화면이 수확 연출을 띄우는 신호 (거두자마자 다시 심고 물비료로 다 자라 같은 모습이 돼도 알 수 있게)
    this.addLog(extra ? (stored ? '{who}{emoji} {name} 수확 → 📦 창고 · 🧺 덤 +{n}' : '{who}{emoji} {name} 수확 +{coins}🪙 · 🧺 덤 +{n}') : stored ? '{who}{emoji} {name} 수확 → 📦 창고' : '{who}{emoji} {name} 수확 +{coins}🪙', { who: auto === 'crew' ? '🧑‍🌾 ' : auto ? '🤖 ' : '', emoji: c.emoji, name: c.name, coins: price * (1 + soldExtra), n: extra });
    if (star > was && star >= MASTERY_STEPS.length) this.becomeMaster(c);
    if (star > was) this.addLog(star >= MASTERY_STEPS.length ? '⭐ {emoji} {name} 숙련 {n}등급 — 최고! 수확 ×3' : '⭐ {emoji} {name} 숙련 {n}등급 — 수확 +{p}%', { emoji: c.emoji, name: c.name, n: star, p: Math.round(MASTERY_BONUS[star] * 100) });
    this.noteLevel(before);
    if (s.upgrades.autoPlant && !this.crewOut) { // 일꾼이 나와 있으면 파종도 일꾼에게 먼저 (아무도 안 맡고 30초가 지나면 advance 의 장비가)
      const next = this.pickCrop(i);
      if (next) this.plant(i, next, true, s.plots[i].last);
    }
    return { ok: true };
  }

  // 🌟 황금열매 수확: ☀️·💧·🧪 중 하나가 자원으로 바로 (코인·농장 레벨·숙련·창고와 무관)
  harvestGolden(i, auto = false, rand = Math.random) {
    const s = this.state, p = s.plots[i], kind = GOLDEN_KINDS[Math.floor(rand() * GOLDEN_KINDS.length)];
    // ⭐ 황금열매도 숙련: 등급만큼 한 번에 들어오는 양이 늘어남 (명인 전용 꾸미기·황금열매 +25% 에는 안 셈)
    const m = (s.mastery ||= {}), was = masteryStar(m.golden);
    m.golden = (m.golden || 0) + 1;
    const star = masteryStar(m.golden);
    const n = this.goldenGives(kind, star);
    s.res[kind] += n;
    s.lifetime.harvests += 1;
    s.plots[i] = emptyPlot(p.last || p.crop, p.pin, p.auto, p.hold);
    s.plots[i].hv = ((p.hv | 0) + 1) % 1e6;
    this.goldenPops = [...(this.goldenPops || []).slice(-7), { n: (this.goldenSeq = (this.goldenSeq || 0) + 1), plot: i, kind, amount: n }]; // 화면: 밭 위로 떠오르는 병 (scene)
    if (star > was) this.addLog(star >= MASTERY_STEPS.length ? '⭐ {emoji} {name} 숙련 {n}등급 — 최고! 수확 ×3' : '⭐ {emoji} {name} 숙련 {n}등급 — 수확 +{p}%', { emoji: GOLDEN_CROP.emoji, name: GOLDEN_CROP.name, n: star, p: Math.round(MASTERY_BONUS[star] * 100) });
    this.addLog({ sun: '{who}🌟 황금열매 수확 → 아침햇볕 ☀️+{n}', water: '{who}🌟 황금열매 수확 → 진짜이슬 💧+{n}', fert: '{who}🌟 황금열매 수확 → 비타600 🧪+{n}' }[kind], { who: auto === 'crew' ? '🧑‍🌾 ' : auto ? '🤖 ' : '', n: n.toLocaleString() });
    if (s.upgrades.autoPlant && !this.crewOut) {
      const next = this.pickCrop(i);
      if (next) this.plant(i, next, true, s.plots[i].last);
    }
    return { ok: true, kind, n };
  }
  // 👑 숙련 5등급: 명인 칭호 + 🎁 명인 전용 꾸미기(보관함) · 첫 명인이면 🌟 황금열매 씨앗이 열림
  // 👑 이 작물의 명인 전용 꾸미기가 맵에 놓여 있으면 MASTER_DECOR_BONUS, 아니면 0
  masterDecorBonus(cropId) { return this.state.decor.some((d) => DECOR_BY_ID[d.id]?.master === cropId) ? MASTER_DECOR_BONUS : 0; }
  becomeMaster(c) {
    const s = this.state, item = DECOR.find((d) => d.master === c.id), n = this.masters.length;
    if (item && !s.decor.some((d) => d.id === item.id) && !(s.inventory[item.id] > 0)) s.inventory[item.id] = 1;
    this.addLog('👑 {emoji} {name} 명인이 되었어요 — 🎁 {item|을} 꾸미기 보관함에 넣어 뒀어요', { emoji: c.emoji, name: c.name, item: item?.name || '' });
    if (n === 1) this.addLog('🌟 황금열매 씨앗이 열렸어요 — 거두면 아침햇볕·진짜이슬·비타600 중 하나가 들어와요');
    else this.addLog('🌟 명인 작물 {n}종 — 황금열매 한 번에 +{p}%', { n, p: Math.round(GOLDEN_PER_MASTER * (n - 1) * 100) });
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
    if (c.golden) return fail('🌟 황금열매엔 비료가 안 들어요');
    const need = fertCostAt(c, p.fed, !!p.premium);
    if (s.res.fert < need) return fail(p.fed ? '🧪 {k}번째 비료는 {n}개 필요 (줄 때마다 {m}배)' : '🧪 비료 {n}개 필요', { n: need, k: (p.fed | 0) + 1, m: FERT_REPEAT });
    const r = this.applyFert(i);
    this.addLog(p.fed > 1 ? '🧪 {name}에 {k}번째 비료 (성장 +{p}% · 비료 {n}개)' : '🧪 {name}에 비료 (성장 +{p}%)', { name: c.name, p: Math.round(r * 100), k: p.fed, n: need });
    return { ok: true, fed: p.fed, spent: need };
  }
  // 🧪 밭 구획(16칸)의 자라는 칸마다 비료 한 번씩 — 칸 순서대로, 모자라면 줄 수 있는 칸까지만 (비싼 칸은 건너뛰고 싼 칸은 줌)
  fertilizeField(k) {
    const s = this.state;
    if (!isIndex(k, s.fields)) return fail('없는 밭이에요');
    const grow = [];
    for (let i = k * FIELD_PLOTS; i < (k + 1) * FIELD_PLOTS && i < s.plots.length; i++) {
      const p = s.plots[i], c = CROP[p?.crop];
      if (c && !c.golden && p.progress < c.grow) grow.push(i);
    }
    if (!grow.length) return fail('🧪 이 밭엔 비료를 줄 자라는 작물이 없어요');
    let n = 0, spent = 0, ripe = 0, grew = 0; // ripe: 그 자리에서 다 큰 칸 · grew: 나머지 칸이 더 자란 비율의 합
    for (const i of grow) {
      const p = s.plots[i], need = fertCostAt(CROP[p.crop], p.fed, !!p.premium);
      if (s.res.fert < need) continue;
      const up = this.applyFert(i); n++; spent += need;
      if (p.progress >= CROP[p.crop].grow) ripe++; else grew += up;
    }
    if (!n) return fail('🧪 비료가 모자라요');
    this.addLog('🧪 {k}번째 밭 {n}칸에 비료 (비료 {c}개)', { k: k + 1, n, c: spent });
    return { ok: true, n, spent, ripe, grew, skipped: grow.length - n };
  }
  // 비료 한 번: 작물의 비료 수 × FERT_REPEAT^(이미 준 횟수)만큼 쓰고, 효율 fertPower(고슴도치 둘레면 더) × min(자라는 시간, 20분)만큼 앞당김 ·
  // 준 횟수는 fed (예전 저장의 true 는 1번으로 셈 · 거두면 새 칸). 앞당긴 비율(전체 성장 대비)을 돌려줌
  applyFert(i) {
    const s = this.state, p = s.plots[i], c = CROP[p.crop];
    if (c.golden) return 0; // 🌟 황금열매는 비료로 앞당기지 않음 (비료 즉시 수확 → 자원 무한 증식 방지)
    s.res.fert -= fertCostAt(c, p.fed, !!p.premium);
    const add = this.fertSkip(c, i);
    p.progress = Math.min(c.grow, p.progress + add);
    p.fed = (p.fed | 0) + 1;
    return add / c.grow;
  }
  // 이 칸에 비료를 주면 앞당기는 성장(초)
  fertSkip(c, i = -1) { return this.fertPower * (i >= 0 ? 1 + HEDGEHOG_FERT * this.petSkillNear('hedgehog', i) : 1) * Math.min(c.grow, FERT_SPAN_S); }
  // 🚿🧪 물비료: 물비료를 켠 밭의 자라는 칸에 한 번 줌 (막 심었을 때 · 켜는 순간 이미 자라던 칸). 준 칸은 fed 로 표시해 다시 안 줌 —
  // 거두거나 갈아엎으면 새 칸이라 표시도 사라짐. 남겨 둘 수 아래로는 안 씀. 일지는 tick 에서 밭마다 묶어서. 줬으면 true
  autoFeed(i) {
    const s = this.state, k = Math.floor(i / FIELD_PLOTS), f = s.fields?.[k], p = s.plots[i], c = CROP[p?.crop];
    if (!c || c.golden || p.fed || p.progress >= c.grow || !f?.feed || (f.spr || 0) < FEED_SPR_LV || s.res.fert - fertCostAt(c, 0, !!p.premium) < (s.feedKeep ?? FEED_KEEP)) return false;
    this.applyFert(i); // 준 칸은 fed — 손으로도 다시 못 줌
    (this.fedLog ||= {})[k] = (this.fedLog[k] || 0) + 1;
    return true;
  }
  // 물비료 켜기·끄기 (밭 구획 하나, 스프링클러 Lv.FEED_SPR_LV 부터)
  setFieldFeed(k, on) {
    const s = this.state;
    if (!isIndex(k, s.fields)) return fail('없는 밭이에요');
    const f = s.fields[k];
    if (on && (f.spr || 0) < FEED_SPR_LV) return fail('🚿 스프링클러 Lv.{n}부터 물비료를 켤 수 있어요', { n: FEED_SPR_LV });
    if (on) f.feed = true; else delete f.feed;
    this.addLog(on ? '🚿🧪 {n}번째 밭 물비료 켬 — 새로 심는 씨앗마다 비료를 한 번' : '🚿 {n}번째 밭 물비료 끔', { n: k + 1 });
    // 켜는 순간: 이 밭에서 이미 자라고 있는 칸에도 한 번씩 (전에 물비료를 받은 칸은 빼고)
    let fed = 0, ripe = 0, grew = 0;
    if (on) for (let i = k * FIELD_PLOTS; i < Math.min(s.plots.length, (k + 1) * FIELD_PLOTS); i++) {
      const p = s.plots[i], was = p?.progress;
      if (!this.autoFeed(i)) continue;
      fed++;
      if (p.progress >= CROP[p.crop].grow) ripe++; else grew += (p.progress - was) / CROP[p.crop].grow;
    }
    this.flushFedLog();
    return { ok: true, fed, ripe, grew };
  }
  // 물비료 일지: 밭마다 몇 칸에 줬는지 한 줄씩 (칸마다 쓰면 일지가 넘침)
  flushFedLog() {
    for (const [k, n] of Object.entries(this.fedLog || {})) this.addLog('🚿🧪 {f}번째 밭 물비료 {n}칸', { f: Number(k) + 1, n });
    this.fedLog = {};
    if (this.premLog?.n) this.addLog('✨ 특등급 {n}개 거둠', { n: this.premLog.n });
    this.premLog = null;
  }
  // 🪧 구획 팻말 자리 (마을회관 카드)
  setFieldSign(spot) {
    if (!FIELD_SIGN_SPOTS.includes(spot)) return fail('잘못된 요청');
    this.state.fieldSign = spot;
    return { ok: true };
  }
  // 물비료로 쓰지 않고 남겨 둘 비료 수
  setFeedKeep(n) {
    const v = Math.floor(Number(n));
    if (!Number.isFinite(v) || v < 0 || v > FEED_KEEP_MAX) return fail('잘못된 요청');
    this.state.feedKeep = v;
    return { ok: true, keep: v };
  }

  upgrade(id, now = Date.now()) {
    const s = this.state;
    const u = own(UPGRADE, id);
    if (!u) return fail('잘못된 업그레이드');
    const lv = s.upgrades[id];
    if (lv >= this.maxLevel(id)) return fail(id === 'plots' ? '이 구획은 다 넓혔어요 — 🔨 꾸미기에서 새 밭 구획을 사세요' : '최대 레벨이에요');
    const need = this.upgradeNeed(id);
    if (need) return fail(need.k, need.v);
    if (id === 'seedLab' && s.labBuild) return fail('🏗️ 연구소를 증축하는 중이에요');
    const cost = u.cost(lv);
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    if (id === 'seedLab') { // 🏗️ 공사 시작 — 끝나면 advanceLabBuild 가 단계를 올림
      const h = SEED_LAB_BUILD_H[Math.min(lv, SEED_LAB_BUILD_H.length - 1)];
      s.labBuild = { to: lv + 1, at: now, doneAt: now + h * 3600_000 };
      this.addLog('🏗️ 종자 연구소 {n}단계 증축을 시작했어요 — {h}시간 뒤에 끝나요', { n: lv + 1, h });
      return { ok: true, build: s.labBuild };
    }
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
    if (d?.prem) return this.buyPremDecor(d);
    if (!d || d.cost == null) return fail('살 수 없는 장식이에요');
    if (id === 'sprinkler') return fail('🚿 스프링클러는 들고 밭을 눌러 설치해요');
    if (id === 'greenhouse') return fail('🏡 온실은 들고 밭을 눌러 씌워요');
    if (d.level && this.level < d.level) return fail('농장 레벨 {n}부터 살 수 있어요', { n: d.level });
    if (d.house && (s.houseTier || 1) < d.house) return fail('🏠 농가 {n}단계부터 지을 수 있어요', { n: d.house });
    if (d.max && s.decor.filter((x) => x.id === id).length + (s.inventory[id] || 0) >= d.max) return fail('{name|은} {n}개만 있으면 돼요', { name: d.name, n: d.max });
    const cost = d.cost;
    if (s.coins < cost) return fail('🪙 코인이 부족해요');
    s.coins -= cost;
    s.inventory[id] = (s.inventory[id] || 0) + 1;
    this.addLog('🛒 {name} 구매', { name: d.name });
    return { ok: true };
  }

  // ✨ 테마 소품 중 특등급 작물로 사는 것: 창고의 특등급 작물을 내고 하나
  buyPremDecor(d) {
    const s = this.state;
    if (d.level && this.level < d.level) return fail('농장 레벨 {n}부터 살 수 있어요', { n: d.level });
    const want = Object.entries(d.prem).map(([c, n]) => [PREMIUM_PREFIX + c, n]);
    for (const [id, n] of want) if ((s.stock[id] || 0) < n) return fail('📦 창고에 {name|이} 모자라요', { name: ITEM[id].name });
    for (const [id, n] of want) { s.stock[id] -= n; if (!s.stock[id]) delete s.stock[id]; }
    s.inventory[d.id] = (s.inventory[d.id] || 0) + 1;
    this.addLog('🛒 {name} 구매', { name: d.name });
    return { ok: true };
  }

  // 화면 쪽에서 건물·길·밭을 이미 걸러서 보낸다. 서버는 범위와 겹침만 확인
  // n: 놓을 장식의 발자국 (n×n 칸, 뒤쪽 모서리 i,j 부터) · id: 놓을 장식 (땅 위 디딤돌과는 겹쳐 놓을 수 있음 — stackOnStones)
  freeTile(i, j, exceptUid = 0, n = 1, id = null) {
    if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j) || !inMap(i + n - 1) || !inMap(j + n - 1)) return false;
    if ((this.state.snowmen || []).some((m) => !m.melted && i <= m.i && m.i < i + n && j <= m.j && m.j < j + n)) return false;
    return !this.state.decor.some((d) => {
      if (d.uid === exceptUid) return false;
      const m = footOf(d.id);
      return i < d.i + m && d.i < i + n && j < d.j + m && d.j < j + n && !this.stackOnStones(id, i, j, d);
    });
  }
  // 🪨 땅 위 디딤돌은 바닥처럼: 그 칸에 다른 장식을 얹거나, 다른 장식 밑에 디딤돌을 깔 수 있음 (한쪽만 디딤돌일 때).
  // 물 위 디딤돌(다리 구실)·호수 칸은 그대로 막음
  stackOnStones(id, i, j, d) {
    if (!id || (id === 'stepping-stones') === (d.id === 'stepping-stones')) return false;
    const [a, c] = id === 'stepping-stones' ? [i, j] : [d.i, d.j];
    return this.state.ground?.[`${a},${c}`] !== 'water' && !isLake(a, c);
  }
  decorByUid(uid) {
    return Number.isInteger(uid) ? this.state.decor.find((d) => d.uid === uid) : undefined;
  }

  placeDecor({ id, i, j, flip, back, size }) {
    const s = this.state;
    if (!own(DECOR_BY_ID, id)) return fail('잘못된 장식');
    if (!(s.inventory[id] > 0)) return fail('가지고 있지 않아요 — 먼저 구매하세요');
    if (!this.freeTile(i, j, 0, footOf(id), id)) return fail('여기엔 놓을 수 없어요');
    const ice = this.spotProblem(id, i, j, footOf(id));
    if (ice) return fail(ice);
    s.inventory[id] -= 1;
    const d = { id, i, j, flip: !!flip, uid: s.nextUid++ };
    if (back && FOUR_WAY.has(id)) d.back = true; // 🔄 네 방향으로 돌아가는 장식 (turns.js)
    const kept = s.storedLv?.[id];
    if (kept?.length) { kept.sort((a, b) => a - b); d.lv = kept.pop(); if (!kept.length) delete s.storedLv[id]; } // 보관해 둔 증축 레벨 (높은 것부터)
    if (Number.isInteger(size) && size >= 0 && size < TREE_SIZE_STEPS) d.size = size; // 나무 크기 단계 (그림 고르기는 화면 쪽)
    s.decor.push(d);
    this.returnPet(d); // 🐾 보관해 둔 동물이 있으면 그 동물이 돌아옴
    return { ok: true };
  }

  // 연속 놓기: 칸이 비었는지 먼저 보고, 하나 사서 바로 그 자리에 놓음 (못 놓을 자리면 코인을 쓰지 않음)
  buyPlaceDecor(action) {
    if (!own(DECOR_BY_ID, action.id)) return fail('잘못된 장식');
    if (!this.freeTile(action.i, action.j, 0, footOf(action.id), action.id)) return fail('여기엔 놓을 수 없어요');
    const ice = this.spotProblem(action.id, action.i, action.j, footOf(action.id));
    if (ice) return fail(ice);
    const r = this.buyDecor(action.id);
    if (!r.ok) return r;
    return this.placeDecor(action);
  }

  moveDecor({ uid, i, j, flip, back, size }) {
    const d = this.decorByUid(uid);
    if (!d) return fail('없는 장식이에요');
    if (!this.freeTile(i, j, uid, footOf(d.id), d.id)) return fail('여기엔 놓을 수 없어요');
    const ice = this.spotProblem(d.id, i, j, footOf(d.id));
    if (ice) return fail(ice);
    Object.assign(d, { i, j, flip: !!flip });
    if (back && FOUR_WAY.has(d.id)) d.back = true; else delete d.back;
    if (Number.isInteger(size) && size >= 0 && size < TREE_SIZE_STEPS) d.size = size;
    return { ok: true };
  }

  // 🔲 여러 개 한꺼번에 옮기기: 고른 장식(uids)과 울타리 변(fences "i,j,L|R")을 같은 칸 수(di, dj)만큼 — 서로 간격 그대로.
  // 밭 구획(fields: 번호)도 함께 — 작물·스프링클러는 밭 번호에 붙어 있어 그대로 따라감.
  // 다 놓을 수 있을 때만 옮김(하나라도 막히면 아무것도 안 옮김). 밭끼리·건물과의 겹침은 화면이 걸러서 보냄 (moveField 와 같음) · 울타리는 공짜로 옮겨짐
  moveGroup({ di, dj, uids, fences, fields = [] } = {}, undo = false) {
    const s = this.state, F = (s.fences ||= {});
    if (!Number.isInteger(di) || !Number.isInteger(dj) || (!di && !dj) || !Array.isArray(uids) || !Array.isArray(fences) || !Array.isArray(fields) || uids.length > 500 || fences.length > 2000) return fail('잘못된 요청');
    if (new Set(fields).size !== fields.length || fields.some((k) => !isIndex(k, s.fields))) return fail('잘못된 요청');
    if (fields.some((k) => !inMap(s.fields[k].i + di) || !inMap(s.fields[k].j + dj) || !inMap(s.fields[k].i + di + FIELD_N - 1) || !inMap(s.fields[k].j + dj + FIELD_N - 1))) return fail('여기엔 놓을 수 없어요');
    const fieldsAt = s.fields.map((f, k) => (fields.includes(k) ? { ...f, i: f.i + di, j: f.j + dj } : f)); // 옮긴 뒤의 밭 자리
    const ds = [], seen = new Set();
    for (const uid of uids) { const d = this.decorByUid(uid); if (!d || seen.has(uid)) return fail('잘못된 요청'); seen.add(uid); ds.push(d); }
    const fs = [], fk = new Set(fences);
    if (fk.size !== fences.length) return fail('잘못된 요청');
    const inField = (i, j) => fieldsAt.some((f) => i >= f.i && i < f.i + FIELD_N && j >= f.j && j < f.j + FIELD_N);
    for (const key of fences) {
      const m = typeof key === 'string' && /^(-?\d+),(-?\d+),([LR])$/.exec(key), v = F[key];
      if (!m || !v) return fail('잘못된 요청');
      const i = +m[1] + di, j = +m[2] + dj, side = m[3], [a, c] = side === 'L' ? [i, j + 1] : [i + 1, j], nk = `${i},${j},${side}`;
      if (!inMap(i) || !inMap(j) || !inMap(a) || !inMap(c) || inField(i, j) || inField(a, c) || (F[nk] && !fk.has(nk))) return fail('여기엔 놓을 수 없어요');
      fs.push([key, nk, v]);
    }
    if (!ds.length && !fs.length && !fields.length) return fail('고른 게 없어요');
    const keep = s.decor, moved = new Map(ds.map((d) => [d.uid, { ...d, i: d.i + di, j: d.j + dj }]));
    s.decor = keep.map((d) => moved.get(d.uid) || d); // 다 옮긴 배치에서 하나씩 겹침 확인
    const bad = [...moved.values()].find((d) => { const n = footOf(d.id); return !this.freeTile(d.i, d.j, d.uid, n, d.id) || this.spotProblem(d.id, d.i, d.j, n); });
    s.decor = keep;
    if (bad) return fail(undo ? '그사이 배치가 바뀌어 되돌릴 수 없어요' : '여기엔 놓을 수 없어요');
    for (const d of ds) Object.assign(d, { i: d.i + di, j: d.j + dj });
    for (const [k] of fs) delete F[k];
    for (const [, nk, v] of fs) F[nk] = v;
    for (const k of fields) Object.assign(s.fields[k], { i: s.fields[k].i + di, j: s.fields[k].j + dj });
    this.groupUndo = undo ? null : { di, dj, uids: [...uids], fences: fs.map(([, nk]) => nk), fields: [...fields] };
    return { ok: true, moved: ds.length, fences: fs.length, fields: fields.length };
  }
  // ↩ 방금 한꺼번에 옮긴 것을 원래 자리로 (그사이 옮긴 자리나 원래 자리가 바뀌었으면 못 함)
  undoMoveGroup() {
    const u = this.groupUndo;
    if (!u) return fail('되돌릴 게 없어요');
    this.groupUndo = null;
    if (u.fences.some((k) => !this.state.fences?.[k])) return fail('그사이 배치가 바뀌어 되돌릴 수 없어요');
    return this.moveGroup({ di: -u.di, dj: -u.dj, uids: u.uids, fences: u.fences, fields: u.fields }, true);
  }
  // 📦 고른 장식을 한꺼번에 보관함에 (증축 레벨도 기억 — storeDecor)
  storeGroup(uids) {
    if (!Array.isArray(uids) || !uids.length || uids.length > 500 || new Set(uids).size !== uids.length || uids.some((u) => !this.decorByUid(u))) return fail('잘못된 요청');
    for (const uid of uids) this.storeDecor(uid);
    this.groupUndo = null;
    return { ok: true, n: uids.length };
  }
  // 🪧 이름팻말 글씨 (빈 글씨면 지움)
  signText(uid, text) {
    const d = this.decorByUid(uid);
    if (!d || d.id !== 'name-sign') return fail('없는 장식이에요');
    if (typeof text !== 'string') return fail('잘못된 요청');
    const t = [...text.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()].slice(0, SIGN_TEXT_MAX).join('');
    if (t) d.text = t; else delete d.text;
    return { ok: true, text: t };
  }

  storeDecor(uid) {
    const s = this.state;
    const d = this.decorByUid(uid);
    if (!d) return fail('없는 장식이에요');
    s.decor.splice(s.decor.indexOf(d), 1);
    s.inventory[d.id] = (s.inventory[d.id] || 0) + 1;
    if (d.lv) ((s.storedLv ||= {})[d.id] ||= []).push(d.lv); // 증축 레벨은 보관함에 기억 — 다시 놓으면 높은 것부터 돌아옴
    this.keepPet(d);
    return { ok: true };
  }
  // 🐾 동물 집을 보관하면 그 동물(하트·이름·선물)을 집 종류별로 맡아 둠 — 다시 놓을 때 돌아옴 (보관한 동안은 애정이 줄지 않음)
  keepPet(d) {
    const s = this.state, rec = DECOR_BY_ID[d.id]?.pet && s.pets?.[d.uid];
    if (!rec) return;
    ((s.storedPets ||= {})[d.id] ||= []).push({ ...rec, uid: d.uid, storedAt: Date.now() });
    delete s.pets[d.uid];
  }
  // 맡아 둔 동물을 새로 놓은 집(d)에 들임. uid 를 주면 그 집에 살던 동물을(되돌리기), 아니면 하트가 가장 많은 동물부터
  returnPet(d, uid = null) {
    const s = this.state, list = s.storedPets?.[d.id];
    if (!list?.length) return;
    let k = uid != null ? list.findIndex((r) => r.uid === uid) : list.reduce((b, r, i) => ((r.love || 0) > (list[b].love || 0) ? i : b), 0);
    if (k < 0) return;
    const { uid: _u, storedAt, ...rec } = list.splice(k, 1)[0];
    if (!list.length) delete s.storedPets[d.id];
    if (rec.careAt && storedAt) rec.careAt += Math.max(0, Date.now() - storedAt); // 보관한 시간은 '안 돌본 시간'에 넣지 않음
    (s.pets ||= {})[d.uid] = rec;
  }

  // 밭 확장 한도는 놓인 구획 수에 따라 늘어남
  // 지금 올릴 수 있는 레벨 한도 (Infinity = 끝없음). 밭 확장은 놓은 구획 수, 새 밭 구획은 농장 레벨에 달림
  maxLevel(id) {
    if (id === 'plots') return 6 * this.state.fields.length;
    if (id === 'field') return FIELD_START + FIELD_UNLOCK.filter((n) => this.level >= n).length;
    if (id === 'seedYield') return seedYieldMax(this.state.upgrades.seedLab);
    if (id === 'seedSave') return seedSaveMax(this.state.upgrades.seedLab);
    return UPGRADE[id].max;
  }
  // 🏠 농가 증축: 다음 단계 (없으면 null)
  houseNext() {
    return HOUSE_TIERS.find((h) => h.tier === (this.state.houseTier || 1) + 1) || null;
  }
  upgradeHouse() {
    const s = this.state, h = this.houseNext();
    if (!h) return fail('농가를 끝까지 증축했어요');
    if (this.level < h.level) return fail('농장 레벨 {n}부터 증축할 수 있어요', { n: h.level });
    if (s.coins < h.cost) return fail('코인이 부족해요');
    s.coins -= h.cost;
    s.houseTier = h.tier;
    this.addLog('🏠 농가 증축 {t}단계 완료!', { t: h.tier });
    return { ok: true, tier: h.tier };
  }
  // 🎁 0.21.0 전에는 납품·커밋·낚시·펫 선물로 레벨이 오르면 레벨 선물이 빠졌음. 누가 몇 개를 놓쳤는지는 저장에 안 남아서, 예전 농장마다 지금 레벨 선물을 딱 한 번 (state.giftMakeup)
  makeUpGift() {
    const n = this.level, g = levelGift(n), s = this.state;
    if (n < 2) return;
    s.coins += g.coins; s.res.fert += g.fert;
    this.addLog('🎁 빠뜨린 레벨 선물을 챙겨 왔어요: +{c}🪙 · 🧪 +{f}', { c: g.coins.toLocaleString('en-US'), f: g.fert });
  }
  // 레벨이 올랐으면 기록에 남기고, 그 레벨에 열린 것도 함께 알림
  noteLevel(before) {
    for (let n = before + 1; n <= this.level; n++) {
      this.addLog('🎉 농장 레벨 {n} 달성!', { n });
      for (const c of CROPS) if (c.level === n) this.addLog('{emoji} 새 작물: {name|을} 심을 수 있어요', { emoji: c.emoji, name: c.name });
      if (FIELD_UNLOCK.includes(n)) this.addLog('🌾 밭 구획을 하나 더 살 수 있어요 (🔨 꾸미기)');
      const ds = DECOR.filter((d) => d.level === n);
      if (ds.length) this.addLog('🔨 꾸미기에 새로 열렸어요: {names}', { names: ds.map((d) => d.name).join(', ') });
      for (const z of FRONTIER) if (z.level === n) this.addLog('🗺️ 개척지 {emoji} {name|을} 열 수 있어요 — 맵 가장자리의 🚧 개척 팻말을 눌러 보세요', { emoji: z.emoji, name: z.name });
      if (n === AUTO_PICK_LEVEL) this.addLog('🤖 알아서 심기가 열렸어요 — 알아서 심기 농기구를 들고 밭을 누르면 켜져요');
      if (n === MERCHANT_LEVEL) this.addLog('🛒 이제 떠돌이 상인이 가끔 찾아와요 — 창고 작물로 귀한 꾸미기·반려동물을 바꿔 줘요');
      for (const h of HOUSE_TIERS) if (h.level === n) this.addLog('🏠 농가를 {t}단계로 증축할 수 있어요 — 농가를 눌러 보세요', { t: h.tier });
      // 선물: 판매가 아니라 누적 수익(레벨)에는 안 셈
      const g = levelGift(n);
      if (n > 1) { this.state.coins += g.coins; this.state.res.fert += g.fert; this.addLog('🎁 레벨 {n} 선물: +{c}🪙 · 🧪 +{f}', { n, c: g.coins.toLocaleString('en-US'), f: g.fert }); }
    }
  }
  // 살 수 없는 이유 (없으면 null)
  upgradeNeed(id) {
    const s = this.state;
    if (BUILDING_BY_ID[id] && !s.buildings[id]) return msg('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: BUILDING_BY_ID[id].name });
    if ((id === 'seedSave' || id === 'seedYield' || id === 'seedLab') && !s.decor.some((d) => d.id === SEED_LAB)) return msg('🔨 꾸미기에서 {name|을} 먼저 지어 주세요', { name: '종자 연구소' });
    if (id === 'seedLab' && this.level < SEED_LAB_LV) return msg('🔒 농장 Lv.{n}부터 증축할 수 있어요', { n: SEED_LAB_LV });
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
    this.addLog('🏗️ {name} 완공! {perk} — 건물을 눌러 Lv 를 올릴 수 있어요', { name: b.name, perk: b.perk });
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

  // 길 칠하기: tiles = [[i, j, 'path' | 'stone' | 'leaves' | 'pebbles' | null], ...]
  // 🌊 물길: 무료 칸(waterFree, 지운 물길·예전 저수지)부터 쓰고, 없으면 코인. 값은 가진 물길 칸 수에 따라 오름 (예전 저수지 값을 4칸에 나눈 것)
  waterTileCost(n = this.waterOwned) {
    return Math.round(RESERVOIR_COST(Math.floor(n / RESERVOIR_TILES)) / RESERVOIR_TILES);
  }
  // 화면에서 길·밭·건물을 걸러서 보냄. 서버는 범위·호수·장식 겹침만 확인. 물길을 지우거나 덮으면 무료 칸으로 돌려받음
  paintGround(tiles) {
    if (!Array.isArray(tiles) || tiles.length > 3000) return fail('잘못된 요청'); // 🖌️ 3×3 붓으로 길게 끌어도 한 번에 (되돌리기도 한 번)
    const s = this.state, g = s.ground, U = (s.groundUnder ||= {});
    let poor = false, spent = 0;
    const rec = []; // 되돌리기: 칸마다 전·후 바닥과 쓴 코인·무료 칸
    for (const t of tiles) {
      if (!Array.isArray(t)) continue;
      const [i, j, kind] = t, k = `${i},${j}`;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) continue;
      if (!groundOpen(kind, this.level)) continue; // 흙길·돌바닥·낙엽·징검돌·물길 + 레벨로 열린 🧱🛤️ 무늬 바닥·길 (public/grounds.js)
      const under = U[k] ?? null, lay = layGround(g[k], under, kind);
      if ((g[k] ?? null) === lay.top && under === lay.under) continue;
      const r = { k, prev: g[k] ?? null, next: kind, coin: 0, used: 0, got: 0 };
      if (kind === 'water') {
        if (isLake(i, j) || !this.freeTile(i, j, 0, 1, '__water')) continue; // 땅 위 디딤돌 밑으로는 물길을 냄 (화면 canPaint 와 같게)
        if (s.waterFree > 0) { s.waterFree--; r.used = 1; }
        else {
          const c = this.waterTileCost();
          if (s.coins < c) { poor = true; continue; }
          s.coins -= c; spent += c; r.coin = c;
        }
      }
      if (g[k] === 'water' && this.wildWaterAt(k)) { (s.mossDry ||= {})[k] = 1; r.wild = 1; } // 🍄 숲에 원래 있던 물: 메우면 끝 (바로 되돌리기만 원래대로)
      else if (g[k] === 'water') { s.waterFree = (s.waterFree || 0) + 1; r.got = 1; }
      // 🛤️ 길과 바닥은 겹침: 바닥 위에 길을 깔거나 길 칸에 바닥을 칠하면 바닥은 길 밑에 (public/grounds.js layGround)
      const next = lay.top, nextUnder = lay.under;
      if (next) g[k] = next;
      else delete g[k];
      if (nextUnder) U[k] = nextUnder;
      else delete U[k];
      r.next = next; r.under = under; r.nextUnder = nextUnder;
      rec.push(r);
      // 물길이 없어지면 그 위 다리도 (코인은 돌려주고, 되돌리면 다시 놓임)
      const br = s.bridges?.[k];
      if (br && kind !== 'water') { const b = BRIDGE_COST[br.split(':')[0]] || 0, c = b - removeFee(b); delete s.bridges[k]; s.coins += c; rec.push({ b: k, prev: br, next: null, coin: -c }); }
    }
    if (rec.length) { (this.paintUndo ||= []).push(rec); if (this.paintUndo.length > PAINT_UNDO_MAX) this.paintUndo.shift(); }
    s.groundVer = (s.groundVer || 0) + 1;
    return poor ? { ok: true, poor: true, spent } : { ok: true, spent };
  }
  // 🪵 울타리 칠하기: edges = [[i, j, 'L' | 'R', 'wood' | 'wood-gate' | … | null], ...]. 칸의 아래 두 변 위에 섬
  // 밭에 닿는 변(밭 울타리 자리·밭 안)은 안 됨. 새로 세우거나 종류를 바꾸면 한 토막 FENCE_COST, 지우면 그 반값을 돌려받음, 문으로 바꾸기는 무료
  paintFence(edges) {
    if (!Array.isArray(edges) || edges.length > 500) return fail('잘못된 요청');
    const s = this.state, F = (s.fences ||= {});
    const inField = (i, j) => s.fields.some((f) => i >= f.i && i < f.i + FIELD_N && j >= f.j && j < f.j + FIELD_N);
    let poor = false, spent = 0;
    const rec = [];
    for (const e of edges) {
      if (!Array.isArray(e)) continue;
      const [i, j, side, v] = e, key = `${i},${j},${side}`;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j) || (side !== 'L' && side !== 'R')) continue;
      if (v !== null && !FENCE_KINDS.some((k) => v === k || v === `${k}-gate`)) continue;
      const [a, c] = side === 'L' ? [i, j + 1] : [i + 1, j]; // 변 건너편 칸
      if (v && (inField(i, j) || inField(a, c))) continue;
      const prev = F[key] ?? null;
      if (prev === v) continue;
      const kind = (x) => x?.replace('-gate', '');
      const coin = v ? (kind(v) !== kind(prev) ? FENCE_COST[kind(v)] : 0) : -removeFee(FENCE_COST[kind(prev)]); // 지우면 반값을 돌려받음 (음수)
      if (coin && s.coins < coin) { poor = true; continue; }
      s.coins -= coin; spent += coin;
      if (v) F[key] = v; else delete F[key];
      rec.push({ f: key, prev, next: v, coin });
    }
    if (rec.length) { (this.paintUndo ||= []).push(rec); if (this.paintUndo.length > PAINT_UNDO_MAX) this.paintUndo.shift(); }
    return poor ? { ok: true, poor: true, spent } : { ok: true, spent };
  }
  // 🌉 다리 칠하기: tiles = [[i, j, "wood:i" | … | null], ...]. 물길 칸 위에만. 새로 놓거나 종류를 바꾸면 한 칸 BRIDGE_COST
  // (축만 바꾸는 건 무료), 지우면 그 반값을 돌려받음 (물길을 지워 같이 없어질 때와 같음)
  paintBridge(tiles) {
    if (!Array.isArray(tiles) || tiles.length > 500) return fail('잘못된 요청');
    const s = this.state, B = (s.bridges ||= {});
    let poor = false, spent = 0;
    const rec = [];
    for (const t of tiles) {
      if (!Array.isArray(t)) continue;
      const [i, j, v] = t, key = `${i},${j}`;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) continue;
      if (v !== null && !(typeof v === 'string' && BRIDGE_KINDS.some((k) => v === `${k}:i` || v === `${k}:j`))) continue;
      if (v && s.ground?.[key] !== 'water' && !isLake(i, j) && !(this.frontierOpen('lake') && inCliffStream(i, j))) continue; // 물길·호수(🏞️ 능선 위 물길 포함) 위에만
      if (v && s.decor.some((d) => d.i === i && d.j === j)) continue; // 디딤돌 자리
      const prev = B[key] ?? null;
      if (prev === v) continue;
      const kind = (x) => x?.split(':')[0];
      const coin = v ? (kind(v) !== kind(prev) ? BRIDGE_COST[kind(v)] : 0) : -removeFee(BRIDGE_COST[kind(prev)]); // 지우면 반값을 돌려받음 (음수)
      if (coin && s.coins < coin) { poor = true; continue; }
      s.coins -= coin; spent += coin;
      if (v) B[key] = v; else delete B[key];
      rec.push({ b: key, prev, next: v, coin });
    }
    if (rec.length) { (this.paintUndo ||= []).push(rec); if (this.paintUndo.length > PAINT_UNDO_MAX) this.paintUndo.shift(); }
    return poor ? { ok: true, poor: true, spent } : { ok: true, spent };
  }
  // 🚝 모노레일 선로 칠하기: tiles = [[i, j, 1 | 2 | null], ...] (2 = 🚉 이미 깔린 곧은 선로에 정류장 세우기). 고가라 아래 칸(장식·길·밭·물길)은 상관없음.
  // 새로 놓으면 한 칸 MONORAIL.tile, 지우면 그 절반을 돌려받음. 농장 레벨 MONORAIL.level 부터
  paintRail(tiles) {
    if (!Array.isArray(tiles) || tiles.length > 500) return fail('잘못된 요청');
    if (this.level < MONORAIL.level) return fail('농장 레벨 {n}부터 쓸 수 있어요', { n: MONORAIL.level });
    const s = this.state, R = (s.rails ||= {});
    let poor = false, full = false, spent = 0;
    const rec = [];
    for (const t of tiles) {
      if (!Array.isArray(t)) continue;
      const [i, j, v] = t, key = `${i},${j}`;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j)) continue;
      if (v !== null && v !== 1 && v !== 2) continue;
      const prev = R[key] ?? null;
      if (prev === v || (v === 1 && prev)) continue; // 정류장이 선 칸을 선로 붓이 지나가도 그대로
      if (v === 2) {
        if (!s.train) return fail('열차를 먼저 들여요');
        if (!prev || !railStraight(R, i, j)) return fail('곧은 선로 위에만 세울 수 있어요');
        if (Object.values(R).filter((x) => x === 2).length >= MONORAIL.stations) return fail('정류장은 {n}개까지예요', { n: MONORAIL.stations });
        if (s.coins < MONORAIL.station) return fail('코인이 부족해요');
      }
      if (v === 1 && Object.keys(R).length >= MONORAIL.max) { full = true; continue; }
      const coin = v === 2 ? MONORAIL.station : v ? MONORAIL.tile : -(removeFee(MONORAIL.tile) + (prev === 2 ? removeFee(MONORAIL.station) : 0)); // 지우면 반값을 돌려받음 (음수)
      if (coin > 0 && s.coins < coin) { poor = true; continue; }
      s.coins -= coin; spent += coin;
      if (v) R[key] = v; else delete R[key];
      rec.push({ r: key, prev, next: v, coin });
    }
    if (rec.length) { (this.paintUndo ||= []).push(rec); if (this.paintUndo.length > PAINT_UNDO_MAX) this.paintUndo.shift(); }
    return { ok: true, spent, ...(poor && { poor: true }), ...(full && { full: true }) };
  }
  // 🚉 정류장 옮기기(공짜) · to 가 없으면 치우기(반값을 돌려받고 선로는 그대로). 둘 다 ↩ 되돌리기 됨
  moveStation(from, to) {
    const s = this.state, R = s.rails || {}, a = String(from), b = to == null ? null : String(to);
    if (R[a] !== 2) return fail('잘못된 요청');
    let rec;
    if (b == null) {
      const coin = -removeFee(MONORAIL.station);
      s.coins -= coin;
      rec = [{ r: a, prev: 2, next: 1, coin }];
    } else {
      if (R[b] !== 1 || !railStraight(R, ...b.split(',').map(Number))) return fail('곧은 선로 위에만 세울 수 있어요');
      R[b] = 2;
      rec = [{ r: a, prev: 2, next: 1, coin: 0 }, { r: b, prev: 1, next: 2, coin: 0 }];
    }
    R[a] = 1;
    (this.paintUndo ||= []).push(rec); if (this.paintUndo.length > PAINT_UNDO_MAX) this.paintUndo.shift();
    return { ok: true };
  }
  // 🚝 열차 들이기 (한 번만)
  buyTrain() {
    const s = this.state;
    if (s.train) return fail('이미 열차가 있어요');
    if (this.level < MONORAIL.level) return fail('농장 레벨 {n}부터 쓸 수 있어요', { n: MONORAIL.level });
    if (s.coins < MONORAIL.train) return fail('코인이 부족해요');
    s.coins -= MONORAIL.train;
    s.train = true;
    const season = this.seasonAt(); // 그때 계절 테마가 따라옴
    s.railThemes = [...new Set([...(s.railThemes || []), season])];
    s.railTheme = season;
    return { ok: true, theme: season };
  }
  // 🚝 계절 테마 사기 (사면 바로 씀)
  buyRailTheme(id) {
    const s = this.state, own = (s.railThemes ||= []);
    if (!s.train) return fail('열차를 먼저 들여요');
    if (!MONORAIL.themes.includes(id)) return fail('잘못된 요청');
    if (own.includes(id)) return fail('이미 가진 테마예요');
    if (s.coins < MONORAIL.themeCost) return fail('코인이 부족해요');
    s.coins -= MONORAIL.themeCost;
    own.push(id);
    s.railTheme = id;
    return { ok: true };
  }
  // 🚝 테마 바꾸기 (가진 것만 · 'auto' 는 넷 다 모았을 때)
  setRailTheme(id) {
    const s = this.state, own = s.railThemes || [];
    if (id === 'auto' ? !MONORAIL.themes.every((t) => own.includes(t)) : !own.includes(id)) return fail('아직 없는 테마예요');
    s.railTheme = id;
    return { ok: true };
  }
  // ↩ 되돌리기: 마지막으로 칠한 한 번(끌어 칠한 한 획)을 통째로 되돌림. 물길에 쓴 코인·무료 칸도 그대로 돌려줌.
  // 그 뒤 다른 방법으로 바뀐 칸은 건드리지 않음. 서버를 다시 켜면 기록은 사라짐
  undoPaint() {
    const s = this.state, g = s.ground, rec = this.paintUndo?.pop();
    if (!rec) return fail('되돌릴 칠하기가 없어요');
    let n = 0, coins = 0;
    const F = (s.fences ||= {}), B = (s.bridges ||= {});
    for (const r of [...rec].reverse()) {
      if (r.b) { // 다리 칸 (물길을 지워 같이 없어진 것도: coin 이 음수 → 되돌리면 다시 냄)
        if ((B[r.b] ?? null) !== r.next) continue;
        if (r.prev) B[r.b] = r.prev; else delete B[r.b];
        s.coins += r.coin; coins += Math.max(0, r.coin); n++;
        continue;
      }
      if (r.r) { // 🚝 선로 칸 (지운 것은 coin 이 음수 → 되돌리면 돌려받은 값을 다시 냄)
        const R = (s.rails ||= {});
        if ((R[r.r] ?? null) !== r.next) continue;
        if (r.prev) R[r.r] = r.prev; else delete R[r.r];
        s.coins += r.coin; coins += Math.max(0, r.coin); n++;
        continue;
      }
      if (r.f) { // 울타리 토막 (지운 것은 coin 이 음수 → 되돌리면 돌려받은 값을 다시 냄)
        if ((F[r.f] ?? null) !== r.next) continue;
        if (r.prev) F[r.f] = r.prev; else delete F[r.f];
        s.coins += r.coin; coins += Math.max(0, r.coin); n++;
        continue;
      }
      if ((g[r.k] ?? null) !== r.next) continue;
      if (r.prev) g[r.k] = r.prev;
      else delete g[r.k];
      if (r.wild) delete s.mossDry?.[r.k];
      if ('under' in r) { const U = (s.groundUnder ||= {}); if (r.under) U[r.k] = r.under; else delete U[r.k]; } // 🛤️ 길 밑 바닥도 되돌림
      s.coins += r.coin; coins += r.coin;
      s.waterFree = Math.max(0, (s.waterFree || 0) + r.used - r.got);
      n++;
    }
    s.groundVer = (s.groundVer || 0) + 1;
    return { ok: true, n, coins };
  }
  // 예전 저수지 칸을 화면이 연못에서 이어지게 골라 보냄 (waterPending 만큼). 못 깐 칸은 무료 칸으로
  layWater(tiles) {
    const s = this.state, g = s.ground;
    if (!Array.isArray(tiles) || tiles.length > 2000) return fail('잘못된 요청');
    let n = 0;
    for (const t of tiles) {
      if (!(s.waterPending > 0)) break;
      if (!Array.isArray(t)) continue;
      const [i, j] = t, k = `${i},${j}`;
      if (!Number.isInteger(i) || !Number.isInteger(j) || !inMap(i) || !inMap(j) || g[k] || isLake(i, j) || !this.freeTile(i, j)) continue;
      g[k] = 'water'; s.waterPending--; n++;
    }
    s.waterFree = (s.waterFree || 0) + (s.waterPending || 0);
    s.waterPending = 0;
    s.groundVer = (s.groundVer || 0) + 1;
    if (n) this.addLog('🌊 저수지가 물길 {n}칸으로 바뀌어 연못에서 흘러나가요', { n });
    if (s.convertNote) s.convertNote.laid = n;
    return { ok: true, n };
  }

  // 클라이언트로 보낼 스냅샷
  view() {
    const s = this.state, lv = this.level;
    return {
      coins: s.coins,
      res: s.res,
      lifetime: s.lifetime,
      startedAt: s.startedAt,
      achDone: Object.keys(s.achievements || {}).length,
      achTotal: ACHIEVEMENTS.length,
      level: this.level,
      nextLevel: levelNeed(this.level + 1),
      autoPickLevel: AUTO_PICK_LEVEL,
      smartPick: this.level >= AUTO_PICK_LEVEL && s.plots.some((p) => p.auto) ? this.smartCrop() : null, // 알아서 칸이 지금 비면 심을 작물
      nextUnlocks: levelUnlocks(this.level + 1),
      nextPreview: levelPreview(this.level + 1), // 🎁 다음 레벨 창: 그림·설명 카드
      levelOpened: levelPreview(this.level), // 🎉 레벨이 오른 순간: 방금 열린 것 카드
      levelFrom: levelNeed(this.level),
      boosted: this.boosted,
      lastAi: this.lastAi || 'claude', // 마지막으로 응답한 AI (상단 '… 작업 중' 표시)
      speed: this.growthSpeed,
      weather: this.rainingAt() ? 'rain' : 'clear',
      season: this.seasonAt(),
      achPending: this.achPending, // 받을 업적 보상 (보상 고르기 창)
      wish: this.wishView(),
      goldenEggs: this.goldenEggView(),
      stars: this.starsView(),
      restored: s.restored || null, // 💾 백업으로 되살아났으면 촌장이 한 번 알림
      byeol: this.byeolView, // 🎩 물길로 찾아온 별주부
      unicorn: unicornView(s), // 🦄 별지도에 없는 별들 · 막 내려온 유니콘
      wild: wildView(s.wild, this.wildNight(), this.wildPass),
      dig: this.digView(),
      fishing: this.fishingView(),
      prints: s.prints || {},
      expedition: this.expView(),
      flea: this.fleaView(),
      foxBead: this.legendView(EXP_BEAD), iceEgg: this.legendView(EXP_EGG), // 🌙 아기 구미호 · 🥚 눈꽃 아기 용
      treeGift: this.treeGiftReady() ? this.treeGiftBoxes() : null, // 아직 안 연 상자가 있는 트리 uid 들
      prismOn: this.prismPlan() > 0, cloudOn: this.cloudPlan() > 0, conv: { prism: this.converterView('prism'), cloud: this.converterView('cloud') }, // 지금 일하는 중인지 (화면: 프리즘이 떠오름 · 굴뚝 김)
      cloud: this.cloudLast || null, // ☁️ 마지막으로 바꾼 때 · 물 (화면이 구름을 띄워 근처 밭에 비)
      prism: this.prismLast || null, // 🔆 마지막으로 바꾼 때 · 햇빛 (화면이 번쩍 + ☀️ 띄움)
      rainWater: this.rainWater,
      plots: s.plots,
      // 일꾼이 맡은 일: 화면에서 그 일꾼을 그 칸으로 걸어가게 함
      jobs: [...this.jobs].map(([worker, j]) => (j.kind === 'tend' ? { worker, uid: j.uid, kind: j.kind, pen: j.pen } : { worker, plot: j.plot, kind: j.kind })),
      upgrades: UPGRADES.map((u) => {
        const max = this.maxLevel(u.id), lv = s.upgrades[u.id];
        return {
          id: u.id, name: u.name, emoji: u.emoji, desc: typeof u.desc === 'function' ? u.desc(lv) : u.desc, level: lv,
          max: Number.isFinite(UPGRADE[u.id].max) ? (['plots', 'seedYield', 'seedSave'].includes(u.id) ? max : UPGRADE[u.id].max) : null, // 끝까지의 한도 (null = 끝없음)
          build: u.id === 'seedLab' && s.labBuild ? s.labBuild : undefined, // 🏗️ 증축 공사 중 { to, at, doneAt }
          labMore: (u.id === 'seedYield' || u.id === 'seedSave') && lv >= max && max < UPGRADE[u.id].max || undefined, // 🏗️ 연구소를 증축하면 더 연구
          cost: lv < max ? u.cost(lv) : null,
          need: this.upgradeNeed(u.id),
          // 밭 확장이 이 구획에서 끝났지만 구획을 더 살 수 있으면 '새 구획' 안내
          more: u.id === 'plots' && lv >= max && s.upgrades.field < UPGRADE.field.max,
          // 새 밭 구획: 지금 한도를 다 샀으면 다음 구획이 열리는 농장 레벨
          nextAt: u.id === 'field' && lv >= max ? FIELD_UNLOCK.find((n) => n > this.level) ?? null : null,
        };
      }),
      fields: s.fields,
      // sell: 지금 판매값 (제철이면 올림), base: 원래 값, season: 제철인지
      crops: [...CROPS.map((c) => {
        const n = s.mastery?.[c.id] || 0, star = masteryStar(n);
        return { ...c, sell: this.cropPay(c.id), base: c.sell, season: this.inSeason(c.id), market: this.marketFactor(c.id), share: this.marketShare(c.id),
          mastery: { n, star, bonus: MASTERY_BONUS[star], from: MASTERY_STEPS[star - 1] || 0, next: MASTERY_STEPS[star] ?? null, nextBonus: MASTERY_BONUS[star + 1] ?? null, master: star >= MASTERY_STEPS.length, decor: (() => { const it = DECOR.find((x) => x.master === c.id); return it && { name: it.name, on: this.masterDecorBonus(c.id) > 0, bonus: MASTER_DECOR_BONUS }; })() } };
      }), // 🌟 황금열매: 명인 작물이 생기면 씨앗 칸 끝에 (value: 한 번에 들어오는 양의 코인 값, gives: 자원마다 양)
      ...(this.masters.length ? [(() => {
        const n = s.mastery?.golden || 0, star = masteryStar(n);
        return { ...GOLDEN_CROP, cost: this.goldenCost(), base: 0, season: false, value: this.goldenValue(), masters: this.masters.length, perMaster: GOLDEN_PER_MASTER, gives: Object.fromEntries(GOLDEN_KINDS.map((k) => [k, this.goldenGives(k, star)])),
          mastery: { n, star, bonus: MASTERY_BONUS[star], from: MASTERY_STEPS[star - 1] || 0, next: MASTERY_STEPS[star] ?? null, nextBonus: MASTERY_BONUS[star + 1] ?? null, master: false } };
      })()] : [])],
      tree: this.treeView(),
      seasonMult: SEASON_MULT,
      specials: Object.fromEntries(Object.keys(SPECIALS).map((id) => [id, { ready: this.specialReady(id), got: this.specialOwned(id) }])), // ✨ 특상품
      themeSets: THEME_SETS.map((x) => ({ id: x.id, name: x.name, emoji: x.emoji, level: x.level, items: x.items.map(([iid]) => iid), special: x.special.map(([iid]) => iid), prem: (x.prem || []).map(([iid]) => iid) })),
      market: this.level >= MARKET_LEVEL ? { share: MARKET_SHARE, floor: MARKET_FLOOR, halfH: MARKET_HALF_H } : null, // 📉 시장 시세 (시세표 설명)
      // 🌊 물길: 보너스 칸(tiles, 처음 물 칸 뺌), 아직 안 깐 예전 저수지 칸(pending), 무료로 칠할 칸(free), 다음 한 칸 값, 한 칸 보너스
      stream: { tiles: this.streamTiles - (s.waterPending || 0), pending: s.waterPending || 0, free: s.waterFree || 0, cost: this.waterTileCost(), each: WATER_TILE_BONUS },
      // 하트 5개 햄스터 집 둘레 밭 (심는 값 할인) — 씨앗 칸·밭 툴팁이 그 밭에선 할인 값을 보여 줌
      // 🧬 종자 연구소: 씨앗값 배율(모든 밭) · 품종 개량 덤 · 하한 — 화면 씨앗 칸이 같은 값을 보여 줌
      masteryTable: MASTERY_STEPS.map((n, k) => ({ n, bonus: MASTERY_BONUS[k + 1] })), // ⭐ 숙련 등급 표 (별 줄 카드)
      merchantBuyMult: MERCHANT_BUY_MULT,
      seedLab: { placed: s.decor.some((d) => d.id === SEED_LAB), mult: seedSaveMult(s.upgrades.seedSave), yield: SEED_YIELD_PER * (s.upgrades.seedYield || 0), floor: SEED_COST_FLOOR },
      seedSave: this.hasSkilledPet('hamster') ? { rate: HAMSTER_SEED_SAVE, plots: s.plots.map((_, i) => i).filter((i) => this.petSkillNear('hamster', i)), warm: s.plots.map((_, i) => i).filter((i) => this.petSkillNear('hamster', i) > 1), warmRate: HAMSTER_SEED_SAVE * CAPY_BOOST } : null, // warm: ♨️ 카피바라 친구 햄스터가 돌보는 밭
      decor: s.decor,
      snowmen: s.snowmen,
      lateNight: this.lateNightSec(), // 오늘 밤 일한 초 (화면: 일꾼 랜턴·집 창문 불)
      inventory: s.inventory,
      storedLv: s.storedLv || {}, // 보관함에 든 증축 건물 레벨 (꾸미기 칸에 표시)
      penUndo: !!this.penUndo, // 🪄 한 번에 풀기를 ↩ 되돌릴 수 있나
      buildings: s.buildings,
      ground: s.ground,
      groundUnder: s.groundUnder || {}, // 🛤️ 바닥 위에 깐 길 칸의 밑 바닥
      groundVer: s.groundVer,
      fences: s.fences || {},
      bridges: s.bridges || {},
      rails: s.rails || {}, train: !!s.train, monorail: MONORAIL, railTheme: s.railTheme || 'spring', railThemes: s.railThemes || [], // 🚝
      paintCost: { fence: FENCE_COST, bridge: BRIDGE_COST, remove: REMOVE_RATE },
      houseTier: s.houseTier || 1, houseNext: this.houseNext(), houseTiers: HOUSE_TIERS, // 🏠 농가 증축 // 울타리 한 토막·다리 한 칸 값 (종류별)
      cleared: s.cleared, mossDry: s.mossDry || {},
      decorCatalog: DECOR,
      kitchenBoxes: KITCHEN_BOXES.map((b) => ({ id: b.id, emoji: b.emoji, from: b.from, likes: b.likes, items: b.items.map(([id]) => id), open: this.premiumAskers().includes(b) })), boxHearts: BOX_HEARTS, // 🎁 이웃 꾸러미 탭: 사람별로 나눠 봄
      naruHome: this.naruHome(), // 🏠 나루네 집 단계 (손님도 봄)
      errand: { rumor: this.rumorView, eggs: s.decor.some((d) => d.id === 'golden-coop') ? (() => { const n = this.goldenEggsOut().length, nth = this.eggErrandNth(); return { n, nth, take: eggTake(n, nth) }; })() : null, pet: (() => { const hungry = this.petHungry(); return { cost: this.petErrandCost(), today: this.petErrandToday(), n: this.petHomes().length, hungry, done: !hungry }; })(), job: s.errandJob ? { kind: s.errandJob.kind, pick: s.errandJob.pick || null, at: s.errandJob.at, doneAt: s.errandJob.doneAt } : null, back: s.errandBack || null, cost: this.errandCost(), gift: ERRAND_GIFT, today: s.errand?.day === localDay() ? s.errand.n : 0, busy: s.orders.some((o) => o.gourmet), open: this.gourmetOpen, seen: !!s.gourmetSeen }, // 📮 심부름센터 (seen: 특등급 주문을 받아 본 적 있음 — 짓기 안내 때)
      greenhouses: s.fields.flatMap((f, k) => (f.gh ? [k] : [])), ghCap: ghCap(this.level), ghStored: s.ghStored || 0, ghFx: GREENHOUSE, wheel: { on: this.wheelReach().on, fields: this.wheelReach().fields }, wheelFx: WATERWHEEL, // 🌊 물레방아 바퀴가 도나 · 물이 닿은 밭 번호 / 🏡 온실 씌운 밭 번호들 · 지금 레벨에 씌울 수 있는 채 수
      plotRate: this.plotRates().map((v) => Math.round(v * 1000) / 1000), // 칸마다 지금 자라는 빠르기 — 남은 시간 계산
      gainFx: { sun: this.gainAdds('sun'), water: this.gainAdds('water'), all: this.gainMuls() }, // 장식 말고 수집에 붙는 것 — ×배율 내역
      // 밭 구획마다 스프링클러: 레벨 · 지금/다음 배율 · 다음 레벨 값
      feedLv: FEED_SPR_LV, feedKeep: s.feedKeep ?? FEED_KEEP,
      fieldSign: FIELD_SIGN_SPOTS.includes(s.fieldSign) ? s.fieldSign : FIELD_SIGN_DEFAULT, // 🪧 구획 팻말 자리
      frontier: this.frontierView(), // 🗺️ 개척지 (주인 화면: 공사 상태·비용)
      frontierOpen: LANDS.filter((z) => this.frontierOpen(z.id)).map((z) => z.id), // 열린 구역 (구경 화면도 맵을 넓혀 그림)
      premium: { min: PREMIUM_MIN, cost: this.premiumCost, mult: PREMIUM_MULT, fields: s.fields.map((f) => !!f.premium) }, // ✨ 특등급 재배
      sprinklers: s.fields.map((f) => ({ lv: f.spr || 0, feed: !!f.feed, grow: 1 + SPRINKLER_GROW * (f.spr || 0), next: 1 + SPRINKLER_GROW * ((f.spr || 0) + 1), yieldOn: this.fertPower >= FERT_MAX, yield: SPRINKLER_YIELD * (f.spr || 0), yieldNext: SPRINKLER_YIELD * ((f.spr || 0) + 1), cost: this.sprinklerCost(f.spr || 0) })),
      paintUndo: this.paintUndo?.length || 0, // ↩ 되돌릴 수 있는 칠하기 수
      convertNote: s.convertNote || null, // 저수지·스프링클러가 바뀐 안내 (한 번)
      decorCats: DECOR_CATS,
      buildingCatalog: BUILDINGS,
      fertPower: this.fertPower, fertSpanS: FERT_SPAN_S, fertRepeat: FERT_REPEAT, premiumFert: PREMIUM_FERT,
      rush: { until: s.fields.map((f) => f.rush || 0), rest: RUSH_REST_MIN * 60_000, min: RUSH_MIN, mult: RUSH_MULT, cost: this.rushCost }, // ⚡ 밭 풀가동
      fairy: this.fairyLog || [],
      lastDay: s.days[0] ? { day: s.days[0].day } : null, // 지난 하루 (자정이 지나면 화면이 하루 결산 카드를 한 번 띄움)
      goldenPops: this.goldenPops || [], // 🌟 황금열매를 거둔 밭과 나온 자원 (화면이 밭 위로 병을 띄움)
      petFx: this.petFx || [], // 하트 5개 강아지가 작물을 물어 온 밭 (화면이 강아지를 그 밭에 다녀오게 함)
      offlineCapH: offlineCapOf(s) / 3600,
      hive: this.hiveBonus(), // 칸마다 벌통 성장 보너스 (화면에서 벌이 날아갈 칸)
      hiveRange: HIVE_RANGE, hiveStep: HIVE_BONUS, hiveMax: HIVE_MAX, // 화면이 벌통 미리보기에서 '실제로 빨라질 칸' 을 셈
      petSkillRange: PET_SKILL_RANGE, capyGiftRate: CAPY_GIFT_RATE, capyBoost: { x: CAPY_BOOST, not: NO_BOOST }, rabbitGrow: RABBIT_GROW, hedgehogFert: HEDGEHOG_FERT, hamsterSeedSave: HAMSTER_SEED_SAVE, // 토끼·고슴도치·햄스터 집 미리보기
      // 효과가 이 개수까지만 (더 놓으면 장식으로만) · 농장 레벨에 따라 늘고, fxCapNext 레벨에 하나 더
      sunflowerCurve: { k: SUNFLOWER_K, s: SUNFLOWER_S },
      fxCaps: Object.fromEntries(Object.keys(FX_CAP_BASE).map((id) => [id, fxCap(id, lv)])),
      fxCapNext: Object.fromEntries(Object.keys(FX_CAP_BASE).map((id) => [id, fxCapNextAt(id, lv)])),
      cowMilk: this.cowMilk || 0,
      cowStored: this.cowStored || 0,
      goods: [...GOODS, ...PREMIUM_GOODS.map((g) => ({ ...g, sell: this.premiumPay(g.premium) }))],
      cowCoins: COW_COINS,
      // 공방마다 만든 개수·마지막 판매 코인 (개수가 늘면 화면에서 공방 위에 +🪙)
      crafted: this.crafted || {},
      jamMade: this.crafted?.['jam-workshop']?.made || 0,
      workshops: this.workshopView(),
      cowPens: s.decor.filter((d) => d.id === 'cow-pen').length, cowEvery: COW_EVERY_S,
      coopEvery: COOP_FERT_EVERY_S,
      waiting: this.waitingPlots(), // 심을 작물의 자원이 모자라 비어 있는 칸 (대신 심지 않으므로 화면에 알림)
      handPlots: this.handPlots(), // 손으로 심어야 할 빈 칸 번호 (다음 할 일 안내)
      // 증축: 목장·닭장마다 레벨·속도 배율·다음 레벨 값 (uid → …)
      decorUp: (() => {
        const effs = Object.fromEntries(Object.keys(DECOR_UPGRADES).map((id) => [id, this.crowdEffs(id)])), moods = this.penMoods();
        return Object.fromEntries(s.decor.filter((d) => DECOR_UPGRADES[d.id]).map((d) => {
          const u = DECOR_UPGRADES[d.id], lv = d.lv || 0, mood = moods.get(d.uid) || null;
          return [d.uid, { lv, speed: u.speed(lv), next: u.speed(lv + 1), cost: u.cost(lv), eff: effs[d.id].get(d.uid), mood, place: penMoodMult(mood), care: this.careMult(d.uid), careMin: Math.max(0, Math.ceil(((this.tended.get(d.uid) || 0) - Date.now()) / 60_000)) }];
        }));
      })(),
      crowdFree: crowdFree(this.level), // 🐄🐔 다 일하는 개수 (넘으면 덜 일함)
      penMood: { stress: PEN_STRESS, calm: PEN_CALM, care: TEND_BOOST, careMin: TEND_MIN }, // 😣·🌿 배율 (안내 창·카드)
      decorBonus: this.decorBonus,
      orderBonus: this.orderBonus, // 하트 5개 레서판다 +10% · 📜 주문 대목 카드 2배 (주문 카드에 표시)
      orderPet: this.orderPet,
      orderPets: ['redpanda', 'parrot'].filter((p) => this.hasSkilledPet(p)), // 주문 카드 표시 (🐾·🦜)
      treePets: this.treePetHomes().map(({ d }) => d), // 세계수 전설 동물 (화면이 세계수 자리를 집으로 그림)
      orderCard: this.buffOn('order'),
      flow: this.flowView(), // 최근 1시간 ☀️·💧 들어옴·씀
      coinFlow: this.coinFlowView(), // 🪙 최근 1시간(켠 지 얼마 안 됐으면 그만큼) 번 코인
      coopEggs: this.coopEggs || 0, // 닭장이 비료를 낳은 횟수 (늘면 화면에서 +🧪 표시)
      // 반려동물: 집 uid → 애정·하트·물어 온 선물·간식까지 남은 시간
      pets: Object.fromEntries(this.petHomes().map(({ d, pet }) => {
        const r = this.petRecord(d.uid);
        const h = petHearts(r.love);
        // heartFrom·heartTo: 지금 하트와 다음 하트의 누적 애정 (카드의 막대) · loveRoom: 오늘 더 오를 수 있는 애정
        return [d.uid, { love: Math.round(r.love), hearts: h, heartFrom: PET_HEART_LOVE[h], heartTo: PET_HEART_LOVE[Math.min(5, h + 1)], loveRoom: this.loveRoom(r),
          boost: h >= PET_SKILL_HEARTS && !NO_BOOST.includes(petSpecies(pet)) && this.petWarm(d) || undefined, // ♨️ 카피바라 친구라 능력이 CAPY_BOOST 배
          pals: pet === 'capybara' && h >= PET_SKILL_HEARTS ? this.petHomes().filter((q) => !NO_BOOST.includes(petSpecies(q.pet)) && petHearts(this.state.pets?.[q.d.uid]?.love) >= PET_SKILL_HEARTS && this.capyFriend(q.d, [d])).map((q) => q.d.uid) : undefined, // 이 온천 덕에 세진 친구들
          grow: this.growOf(pet) || undefined, // 🔥❄️ 모은 여우불·눈꽃 비늘
          land: this.expOk(r, pet) ? this.mossPowerOf(d) || undefined : undefined, // 🍄 이끼 숲에 사는 펫이 원정에서 얻는 힘
          trip: this.expOk(r, pet), // 🗺️ 원정에 함께 갈 수 있음 (하트 5개를 한 번이라도 채움)
          gift: r.gift, name: r.name || null, treatIn: Math.max(0, PET_TREAT_COOLDOWN_MS - (Date.now() - r.treatAt)) }];
      })),
      petTreatCost: PET_TREAT_COST, petTreatLove: PET_TREAT_LOVE, petPatLove: PET_PAT_LOVE, petLovePerDay: PET_LOVE_PER_DAY, // 카드의 '다음 하트까지' 막대·풀이
      petSkills: PET_SKILLS,
      petHeartsAt: { joy: PET_JOY_HEARTS, buddy: PET_BUDDY_HEARTS, name: PET_NAME_HEARTS, skill: PET_SKILL_HEARTS },
      // 창고·주문 게시판
      stock: s.stock,
      stockKeep: this.stockKeep(), // 팔 때 남겨 둘 주문·공방 몫
      stockCap: this.stockCap,
      cellarCap: this.cellarCap, // 🍷 특등급 따로 보관 한도 (저장고가 없으면 0)
      orderSlots: this.orderSlots,
      moreOrderSlots: this.orderSlots < orderSlotsAt(Infinity),
      hasBoard: this.hasBoard,
      orders: s.orders.map((o) => ({ ...o, expiresIn: Math.max(0, o.expires - Date.now()), ready: this.orderReady(o), picks: this.hasGoddess && !o.gourmet ? this.rewardOptions(this.orderValue(o)) : null, mult: o.gourmet ? 1 : this.orderMultOf(o), horse: this.horseOf(o) > 1 ? this.horseOf(o) : undefined, regular: o.gourmet ? null : this.regularOf(o.from) })), // 🍽️ 미식가는 정한 값 그대로
      sunflowerCount: this.sunflowerCount, // 🌻 햇살 들판 안의 해바라기는 두 개로 셈
      regulars: ORDER_FROM.map((name) => ({ name, ...this.regularOf(name), gift: REGULAR_GIFT[name] })).sort((a, b) => b.n - a.n),
      regularSteps: REGULAR_STEPS, regularBonus: REGULAR_BONUS, specialHearts: SPECIAL_HEARTS,
      nextSpecialIn: s.nextSpecialAt != null && !s.orders.some((o) => o.special && !o.guest) ? Math.max(0, s.nextSpecialAt - Date.now()) : null,
      guest: s.guest && Date.now() < s.guest.until ? { name: s.guest.name, leftIn: s.guest.until - Date.now() } : null, guestTier: GUEST_TIER, guestStayH: GUEST_STAY_H, guestHeartMult: GUEST_HEART_MULT, // 🛏️ 다락 손님방
      goddess: this.hasGoddess, signTextMax: SIGN_TEXT_MAX,
      iceTreat: this.hasDecor('shaved-ice-stand') ? { readyIn: Math.max(0, (s.iceTreat?.next || 0) - Date.now()), leftMs: Math.max(0, (s.iceTreat?.until || 0) - Date.now()), min: ICE_TREAT.min, mult: this.iceMult, gapH: ICE_TREAT.gapH } : null,
      merchant: s.merchant && Date.now() < s.merchant.until ? { ...s.merchant, leavesIn: s.merchant.until - Date.now(), stayMs: MERCHANT_STAY_S * 1000 } : null,
      merchantLevel: MERCHANT_LEVEL,
      nextOrderIn: this.orderSlots > this.normalOrders.length ? Math.max(0, ((1 - s.orderAcc) * ORDER_EVERY_S) / this.orderRate) : null,
      log: s.log,
    };
  }
}

function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h ? msg('{h}시간 {m}분', { h, m }) : msg('{m}분', { m });
}
