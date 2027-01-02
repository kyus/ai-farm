// 🗺️ 보물지도 원정 (0.20.0 샘플): 발굴에서 모은 지도를 펼쳐 하트 5개 펫 넷과 갈림길 동굴을 내려감.
// 규칙만 (상태·보상은 game.js). 같은 seed 면 같은 지도·같은 전투 — 서버가 정하고 화면은 결과(사건 목록)를 재생만 함.

// 역할: 능력치 배율 (hp 체력 · atk 힘 · agi 재주)
export const ROLES = {
  guard:   { emoji: '🛡️', name: '수호', hp: 1.6, atk: 0.75, agi: 0.6 },
  striker: { emoji: '⚔️', name: '돌격', hp: 1.0, atk: 1.3, agi: 0.85 },
  nimble:  { emoji: '🐾', name: '날쌘', hp: 0.85, atk: 1.05, agi: 1.5 },
  scout:   { emoji: '🪶', name: '정찰', hp: 0.9, atk: 1.15, agi: 1.35 },
  healer:  { emoji: '💚', name: '치유', hp: 0.9, atk: 0.6, agi: 1.0 },
};
export const SPECIES_ROLE = {
  bear: 'guard', polarbear: 'guard', panda: 'guard', alpaca: 'guard', turtle: 'guard', capybara: 'guard', gumiho: 'guard',
  dragon: 'striker', dog: 'striker', fox: 'striker', redpanda: 'striker', otter: 'striker', penguin: 'striker',
  cat: 'nimble', raccoon: 'nimble', hedgehog: 'nimble',
  parrot: 'scout', tit: 'scout', owl: 'scout',
  rabbit: 'healer', deer: 'healer', hamster: 'healer', stag: 'healer',
};
// 🎁 고유 재주: 동물마다 하나 (역할이 하는 일에 덤으로 · 같은 동물이 둘이어도 겹치지 않는 건 '원정대' 몫)
export const GIFTS = {
  bear: { name: '울컥', say: '다치면 더 세게 쳐요' }, polarbear: { name: '얼음 발', say: '맞은 적이 가끔 얼어붙어요' }, panda: { name: '대나무 간식', say: '싸우면서 체력을 채워요' },
  alpaca: { name: '퉤!', say: '침 맞은 적은 힘이 빠져요' }, turtle: { name: '단단한 등딱지', say: '첫 공격을 거뜬히 막아요' }, capybara: { name: '느긋한 온기', say: '함께 간 친구마다 모두가 세져요' },
  dog: { name: '킁킁 코', say: '비밀 길을 냄새로 찾아요' }, fox: { name: '여우 눈치', say: '수상한 상자를 잘 골라요' }, redpanda: { name: '두 팔 번쩍', say: '놀란 적이 첫 차례를 놓쳐요' },
  otter: { name: '보물 건지기', say: '보물방에서 원석을 더 건져요' }, penguin: { name: '배 미끄럼', say: '쓰러뜨리면 한 번 더 쳐요' },
  cat: { name: '사냥 본능', say: '급소를 더 자주 노려요' }, raccoon: { name: '날랜 손', say: '덫을 다 풀고 원석을 챙겨요' }, hedgehog: { name: '따끔 가시', say: '앞에 서면 때린 적도 아파요' },
  parrot: { name: '응원 노래', say: '모두 조금 더 세져요' }, tit: { name: '쏙 피하기', say: '앞에 서도 잘 안 맞아요' }, owl: { name: '밤눈', say: '세 칸 앞 방까지 봐요' },
  rabbit: { name: '포근한 낮잠', say: '쉼터에서 더 많이 나아요' }, deer: { name: '풀잎 간호', say: '싸움이 끝나면 모두 나아요' }, hamster: { name: '볼주머니', say: '코인을 더 챙겨 와요' }, stag: { name: '숲의 숨결', say: '쓰러진 친구를 한 번 일으켜요' },
  gumiho: { name: '꼬리 방패', say: '쓰러질 친구를 지키고 적을 홀려요' }, dragon: { name: '서리 브레스', say: '적 모두를 공격하고 꽁꽁 얼려요' },
};
export const speciesOf = (pet) => pet.split('-')[0];
// 재주의 세기 (몫·확률)
export const GIFT = { bear: 1.8, bearAt: 0.6, polarbear: 0.2, polarbearBoss: 0.12, panda: 0.02, alpaca: 0.94, turtle: 0.1, penguin: 1.5, capybara: 0.07, fox: 0.85, cat: 0.36, hedgehog: 0.4, parrot: 1.05, tit: 0.15, rabbit: 0.6, deer: 0.05, hamster: 1.1, stag: 0.1, gumiho: 2 };
// 🐉 서리 브레스: 아기 용은 세 차례마다 한 번 (처음은 둘째 차례에) 덮치는 대신 적 모두에게 k 배로 뿜음 (막아서는 적도 못 막음) · solo: 적이 하나면 한곳에 모아 더 세게
export const BREATH = { every: 3, first: 2, k: 1.2, solo: 3, ice: 0.7, crack: 2 }; // ice: 맞은 적이 얼 확률 (한 차례 쉼 · 보스는 안 얼고 서리만 앉음) · crack: 언 적이나 서리 앉은 보스를 처음 때리면 얼음이 깨지며 더 아픔
// 🦊 혼몽: 세 번에 한 번, 가장 센 적을 홀림. 홀린 적은 다음 차례에 제 편을 때리고 (k: 제 힘의 몇 배), 혼자면 멍하니 차례를 놓침 · 보스는 안 홀림 · fire: 홀릴 적이 없으면 대신 보스에게 던지는 여우불의 힘
export const CHARM = { every: 3, first: 1, k: 2.4, fire: 2.5 };
// ♨️ 느긋한 온기: 카피바라와 함께 간 친구의 역할마다 원정대 모두가 받는 것 (같은 역할은 한 번 · 카피바라와 그 친구가 서 있는 동안)
// striker 힘 · nimble 급소를 노릴 확률 · scout 피할 확률 · healer 카피바라가 때릴 때마다 모두 회복 · guard 맞는 피해 줄임
export const WARM = { striker: 0.04, nimble: 0.06, scout: 0.03, healer: 0.01, guard: 0.04 };
export const WARM_SAY = { striker: '힘 +{p}%', nimble: '급소 +{p}%', scout: '회피 +{p}%', healer: '회복 +{p}%', guard: '피해 -{p}%' };
export const warmPct = (role) => ({ p: Math.round(WARM[role] * 100) });
export const warmRoles = (pets) => { const c = pets.find((p) => speciesOf(p.pet) === 'capybara'); return c ? Object.keys(WARM).filter((role) => pets.some((p) => p !== c && p.role === role)) : []; }; // 이 원정대가 받는 온기
// 🏅 등급: 얻기 어려운 만큼 능력치 배율 (일반 = 싼 집 · 고급 = 비싼 집 · 희귀 = 떠돌이 상인 · 영웅 = 상인의 계절 한정 · 전설 = 세계수 · 보스)
export const GRADES = { common: { name: '일반', k: 1 }, fine: { name: '고급', k: 1.015 }, rare: { name: '희귀', k: 1.03 }, epic: { name: '영웅', k: 1.045 }, legend: { name: '전설', k: 1.05 } };
export const SPECIES_GRADE = {
  dog: 'common', cat: 'common', rabbit: 'common', turtle: 'fine', parrot: 'fine', bear: 'fine',
  fox: 'rare', raccoon: 'rare', hedgehog: 'rare', deer: 'rare', redpanda: 'rare', panda: 'rare', alpaca: 'rare',
  penguin: 'epic', polarbear: 'epic', tit: 'epic', otter: 'epic', capybara: 'epic', hamster: 'epic', stag: 'legend', owl: 'legend', gumiho: 'legend', dragon: 'legend',
  'turtle-byeol': 'epic', // 종 이름보다 먼저 봄
};
export const gradeOf = (pet) => SPECIES_GRADE[pet] || SPECIES_GRADE[speciesOf(pet)] || 'common';
export const EXP_PARTY = 4;            // 원정대 (앞줄 2 · 뒷줄 2)
// 🪑 야영지의 네 자리(앞줄 0·1, 뒷줄 2·3). 비면 null 로 남아, 한 마리를 빼도 나머지는 제자리
// seatIn: uid 를 to 에 세움 — 이미 서 있던 펫이면 그 자리 펫과 맞바꾸고, 새로 온 펫이면 그 자리 펫이 나감(out)
export function seatIn(seats, uid, to) {
  const next = seats.slice(), at = next.indexOf(uid), there = next[to] ?? null;
  if (there === uid) return { seats: next, out: null };
  next[to] = uid; if (at >= 0) next[at] = there;
  return { seats: next, out: at < 0 ? there : null };
}
export const closeSeats = (seats) => { const on = seats.filter(Boolean); return seats.map((_, k) => on[k] ?? null); }; // 떠날 때: 빈자리를 앞에서부터 메움 (싸움은 앞의 둘이 앞줄)
export const EXP_HEARTS = 5;           // 하트 5개 펫만
export const EXP_START_LV = 5;         // 처음 원정 갈 때 레벨 (하트 5개까지 키운 몫)
export const EXP_MAX_LV = 30;           // 영단을 안 먹은 펫의 최대 레벨
// 🌟 영단: 최대 레벨에 도달한 펫이 먹으면 한계가 up 만큼 늘어남 (몇 번이고 · pets[uid].pill = 먹은 수). 다른 보상과 따로 나옴
//   p: 보스를 이겼을 때 나올 확률 (별마다 · 4 = 숲의 심장) · 안 나올 때마다 miss 만큼 쌓여 이번 몫까지 sure 가 되면 꼭 (★★ 열두 번째 · ★★★ 여섯 번째 · 숲의 심장 네 번째)
//   하루 두 장쯤 떠나면 4~5일에 하나: 넷을 다 먹이는 데 드는 날이 Lv.30 → 35 로 크는 날(훈련 190시간)과 비슷하게
export const PILL = { id: 'pill', name: '영단', up: 5, p: { 2: 0.06, 3: 0.15, 4: 0.25 }, miss: { 2: 1, 3: 2, 4: 3 }, sure: 12 };
export const lvCap = (n) => EXP_MAX_LV + PILL.up * (n || 0);
export const EXP_TRAIN_XP_H = 150;     // Claude 가 일하는 한 시간마다 하트 5개 펫 모두에게
export const EXP_GYM = 4, EXP_GYM_K = 3; // 🏋️ 야영지 훈련 자리 수 · 거기 선 펫이 받는 훈련 경험치 배수
export const EXP_MEAL = { day: 3 }; // 🍚 특훈 먹이: 훈련 자리의 펫마다 하루 끼니 수
// 동물마다 좋아하는 먹이 [창고 물건, 한 끼 개수, 없을 때 대신]. 등급이 높을수록 한 끼 값이 비쌈 (판매가로 일반 약 3천 · 고급 8천 · 희귀 3만 · 영웅 10만 · 전설 29만).
// fish = 얼음 낚시로 모은 먹이통(expBag.fish) — 겨울에만 낚이므로 대신 먹을 것이 있어야. 포도는 개에게 해로우니 강아지에게 주지 않음
const BERRY = ['blueberry', 40];
export const EXP_FOOD = {
  rabbit: ['carrot', 200], dog: ['carrot', 200], cat: ['milk', 20],
  turtle: ['tomato', 200], parrot: ['corn', 80], bear: ['strawberry', 35],
  fox: ['strawberry', 120], hedgehog: ['strawberry', 120], deer: ['pumpkin', 55], alpaca: ['pumpkin', 55], raccoon: ['watermelon', 25], panda: ['watermelon', 25], redpanda: ['blueberry', 12],
  polarbear: BERRY, tit: BERRY, capybara: ['watermelon', 80], hamster: ['grape', 18], otter: ['fish', 1, BERRY], penguin: ['fish', 1, BERRY],
  stag: ['grape', 50], owl: ['pineapple', 25], gumiho: ['blueberry', 120], dragon: ['watermelon', 240],
};
export const mealXp = (lv) => 100 + 25 * lv; // 하루 세 끼면 한 레벨쯤
export const EXP_REST_MS = 60 * 60_000; // 쓰러진 펫은 1시간 쉼 (원정만 못 감)
export const EXP_WIPE_KEEP = 1 / 3;    // 전멸하면 모은 보물의 몫
export const EXP_LAYERS = 12;          // 3층 × 4칸 (+ 마지막 보스)
// 별은 지도를 캐는 순간 정해짐: 지금까지 깬 가장 높은 별(expBest)이 높을수록 어려운 지도가 자주 나옴 · 어느 지도로 떠날지는 고름
export const EXP_STAR_P = { 0: [0.8, 0.16, 0.04], 1: [0.6, 0.32, 0.08], 2: [0.5, 0.35, 0.15], 3: [0.45, 0.35, 0.2] };
export const EXP_WARN = 0.9; // 원정대 힘이 추천의 이만큼도 안 되면 떠나기 전에 한 번 물어봄 (이쯤이면 열에 한 번도 깨기 어려움)
export const rollStar = (best, rand = Math.random) => { let x = rand(); const P = EXP_STAR_P[Math.min(3, best || 0)]; for (let k = 0; k < 3; k++) if ((x -= P[k]) < 0) return k + 1; return 3; };
// 👴 촌장의 낡은 지도 (별 0): 처음 한 번 해 보는 얕은 굴. 싸움 → 샘물/보물 → 덫/상자 → 싸움 → 꼬마 골렘. 어느 길로 가도 원석 다섯 개는 넘게 모여 강화제 하나를 만들어 볼 수 있음
// pay: 코인·경험치가 별 하나짜리의 이만큼 · pack: 촌장이 챙겨 준 도시락거리 (내 창고는 안 줄어듦) · lend: 데려갈 펫이 둘도 안 되면 빌려주는 길동무
export const EXP_GUIDE = { layers: 4, pay: 0.3, map: { star: 1, trait: 'dew', theme: 'moss' }, pack: { carrot: 3000 }, name: '이끼 숲 어귀', boss: '꼬마 이끼 골렘', small: 0.62, stone: { battle: 1, chest: 1, event: 1, boss: 3 }, foes: { 0: [['slime', 'slime'], 2, 0.24], 3: [['shroom', 'bat'], 2.4, 0.22], 4: [['boss'], 3, 0.26] },
  lend: [{ uid: 'chief-0', pet: 'dog-corgi', name: '촌장네 코기' }, { uid: 'chief-1', pet: 'rabbit-lop', name: '촌장네 토끼' }] };
// 🌳 숲의 심장 (★4): 지도 조각을 다 모으면 열리는 짧은 던전. 봄·여름·가을·겨울 방을 하나씩 지나 숲의 해치와 싸우고, 이길 때마다 한 층 더 깊이 (끝없음)
//   들어가는 값은 별과 상관없이 보물지도 한 장 (쉬운 것부터). 지면 층은 그대로
export const HEART_STAR = 4, HEART_ROOMS = [['battle', 'event'], ['battle', 'elite'], ['trap', 'elite'], ['spring', 'chest']]; // 계절마다 두 갈래: 편한 길 · 욕심내는 길
// 🌀 영로: 지도 조각을 다 맞추면 심부름꾼 나루가 이 재료(네 계절의 특등급 작물 + 강화 원석)와 넓힌 개척지를 받고 숲의 심장으로 가는 돌문을 엶
export const SPIRIT_NEED = [['tomato', 3000], ['watermelon', 500], ['pumpkin', 800], ['carrot', 5000], ['stone', 50]], SPIRIT_GATE = 'spirit-gate';
export const HEART_GATE = { open: true }; // 던전과 이끼 숲을 한꺼번에 여닫는 문
const deep = (floor) => Math.log2(Math.max(1, floor || 1)); // 깊어질수록 천천히 — 두 배 깊어질 때마다 한 걸음
// 몬스터와 해치의 체력·힘 배수: 평균은 층마다 5%. 보통 층은 2%씩만 오르다가 해치 석상이 걸린 층(4·8·16·32)에서 밀린 만큼 한꺼번에 뜀. 마지막 석상 뒤로는 5%씩 끝없이
export const HEART_UP = { all: 0.05, calm: 0.02 };
export const heartK = (floor) => { const f = Math.max(1, floor || 1), big = TROPHIES.flatMap((x) => x.floor || []), at = Math.max(1, ...big.filter((x) => x <= f)); return 1 + HEART_UP.all * (at - 1) + (big.some((x) => x > f) ? HEART_UP.calm : HEART_UP.all) * (f - at); };
export const mossPower = (floor) => (floor >= 1 ? 0.03 + 0.01 * deep(floor) : 0); // 🍄 이끼 숲에 집을 둔 펫의 체력·힘: 이긴 층 1 → +3% · 2 → 4 · 4 → 5 · 8 → 6 · 16 → 7 (끝없이, 천천히)
export const heartStone = (floor) => Math.round(60 + 15 * deep(floor)); // 해치가 주는 원석 (방에서는 편한 길 8 ~ 욕심내는 길 40)
export const floorShown = (floor) => floor > 1; // 첫 도전엔 층을 말하지 않음: 한 번 이기면 이끼 숲이 열리는 게 전부이고, 더 깊은 층은 이기고 나서야 아는 덤
export const heartGift = (floor) => (floor % 2 ? 'luck' : 'ward'); // 홀수 층 🍀 · 짝수 층 🛡️ 를 꼭
export const layersOf = (star) => (star === HEART_STAR ? HEART_ROOMS.length : star ? EXP_LAYERS : EXP_GUIDE.layers); // 보스가 있는 칸
export const EXP_TRAP = { 0: 0.1, 1: 0.12, 2: 0.24, 3: 0.3, 4: 0.3 }; // 덫: 최대 체력의 몫
// 보물 (레벨 구간 rewardGap 의 비율 · 별을 곱함). 코인은 덤: ★3 을 깨도 그 무렵 하루 벌이의 15% 안팎
export const EXP_LOOT = { battle: 0.001, elite: 0.0027, chest: 0.0033, hidden: 0.0067, boss: 0.02, event: 0.005 };
// 🗺️ 지도가 들어오는 길: 발굴(DIG_MAP_P) · 떠돌이 상인의 특상품 · 세계수 카드 · 보스 상자 · 심부름꾼의 소문(하루 한 장은 꼭) · 눈꽃 트리 선물(1%) · 스쳐 가는 별(STAR_MAP_P 5% — 하루 다섯 개 잡으면 0.25장). 다 합쳐 다섯 시간 일한 날 두 장, 여덟 시간 일한 날 세 장쯤 (하나를 올리면 다른 쪽을 내릴 것 · 상인과 세계수는 늘 ★3)
export const EXP_BOSS_MAP_P = 0.1;     // 보스를 깨면 이 확률로 지도 한 장 (촌장의 지도는 처음 깰 때 꼭 ★1 한 장 — EXP_GUIDE.map)
// 🧭 지도마다 하나인 특징: 좋은 점(good)과 곤란한 점(bad)이 하나씩 → 데려갈 펫이 달라짐. 지도를 얻을 때 정해짐 (촌장의 지도엔 없음)
//   rooms: 방이 나올 비중 배수 · stone·coins·xp: 받는 양 배수 · box: 보물 방·숨은 방·사건 상자의 코인과 원석 배수 · boss: 보스 체력·힘 배수 · prize: 지도 조각과 특별한 것이 나올 확률 배수 · dark: 한 칸 덜 보임
export const MAP_TRAITS = {
  gem: { name: '원석 길', good: '원석이 두 배로 나와요', bad: '코인은 없어요', stone: 2, coins: 0 },
  dew: { name: '이슬 길', good: '샘물이 많아요', bad: '원석과 코인이 적어요', rooms: { spring: 3, trap: 0.4 }, stone: 0.6, coins: 0.6 },
  trap: { name: '덫투성이 길', good: '보물 상자가 많아요', bad: '덫도 많아요', rooms: { chest: 2.2, trap: 2.6 } },
  crowd: { name: '북적이는 길', good: '경험치가 두 배예요', bad: '싸움이 많아요', rooms: { battle: 2.2, trap: 0.5, chest: 0.8 }, xp: 2 },
  dark: { name: '캄캄한 길', good: '상자 속 보물이 두 배예요', bad: '앞길이 잘 안 보여요', box: 2, dark: 1 },
  rage: { name: '성난 보스 길', good: '보스 상자에서 귀한 것이 잘 나와요', bad: '보스가 더 세요', boss: 1.07, prize: 2 },
};
export const traitOf = (id) => (Object.hasOwn(MAP_TRAITS, id ?? '') ? MAP_TRAITS[id] : {});
export const rollTrait = (rand = Math.random) => { const k = Object.keys(MAP_TRAITS); return k[Math.min(k.length - 1, Math.floor(rand() * k.length))]; };
// 💎 강화 원석 (별을 곱함) → 🧪 강화제 · 강화제 + 그 단계의 특등급 작물 → 펫 +1, +2 … (끝없이)
// 🧩 새 땅의 지도 조각: EXP_PIECES 개를 다 모으면 새 땅으로 가는 길. 촌장의 지도(별 0)를 처음 깨면 하나 · ★3 보스는 절반 · ★2 보스는 드물게 · ★1 은 안 줌
// 안 나올 때마다 EXP_PIECE_MISS 만큼 쌓여, 이번 몫까지 EXP_PIECE_PITY 가 되면 꼭 나옴 (★3 은 세 번째 · ★2 는 열 번째)
export const EXP_PIECES = 16, EXP_PIECE_P = { 0: 1, 2: 0.1, 3: 0.5 }, EXP_PIECE_MISS = { 0: 0, 2: 1, 3: 4 }, EXP_PIECE_PITY = 10;
export const EXP_STONE = { battle: 1, elite: 3, chest: 2, hidden: 4, event: 2, boss: 10 };
export const EXP_BREW = { stone: 5 };
export const EXP_PLUS_SAFE = 10, EXP_PLUS = 0.04; // 한 단계마다 능력치 +4% (끝이 없음) · +10 부터는 실패하면 내려갈 수 있음
// 한 번 시도할 때: 특등급 작물(null 이면 아홉 가지 모두) · 개수 · 강화제 · 첫 성공률. 실패하면 재료만 사라지고(단계는 그대로) 성공률이 첫 성공률만큼씩 올라 언젠가 100%
// 개수는 평균 소모가 당근 5,000 → 파인애플 200 으로 내려가게 (느리게 자라는 작물일수록 적게 · 두 구획 기본 속도로 2.6시간 → 15시간), 강화제는 평균 +n 에 n 개쯤 (다 합쳐 55)
export const EXP_PLUS_STEP = [['carrot', 5000, 1, 1], ['tomato', 3000, 2, 1], ['corn', 1800, 3, 1], ['strawberry', 830, 3, 0.8], ['pumpkin', 430, 4, 0.6], ['watermelon', 270, 4, 0.5], ['blueberry', 175, 4, 0.4], ['grape', 125, 4, 0.3], ['pineapple', 90, 4, 0.25], [null, 40, 4, 0.2]]
  .map(([crop, n, potion, p]) => ({ crop, n, potion, p }));
// +10 부터는 드는 것이 +10 때와 같고 성공률이 40% 에서 단계마다 3%p 씩 줄어(아래로 5%) 실패해도 오르지 않음. 실패하면 절반은 한 단계 내려감
// 평균 강화제: +11 까지 18개 · +13 까지 80 · +15 까지 217 · +17 까지 627 (오르는 확률이 내려가는 확률보다 낮아지는 +13 쯤부터 가팔라짐)
export const EXP_OVER = { p: 0.4, less: 0.03, min: 0.05, drop: 0.5 };
export const plusStep = (plus) => EXP_PLUS_STEP[Math.min(plus, EXP_PLUS_STEP.length - 1)];
const pct = (x) => Math.round(x * 100) / 100;
export const plusChance = (plus, fails = 0) => (plus >= EXP_PLUS_SAFE ? pct(Math.max(EXP_OVER.min, EXP_OVER.p - EXP_OVER.less * (plus - EXP_PLUS_SAFE))) : Math.min(1, pct(plusStep(plus).p * (fails + 1)))); // +plus → +plus+1
export const plusDrop = (plus, chance = plusChance(plus)) => (plus >= EXP_PLUS_SAFE ? (1 - chance) * EXP_OVER.drop : 0); // 한 번 시도할 때 내려갈 확률
// 🍀 행운의 네잎클로버: 곁들이면 그 한 번의 성공률이 하나에 5%p 씩 오름 (겹쳐 쓰고, 성공하든 실패하든 사라짐 · 이미 100% 면 못 씀). 
export const EXP_LUCK = 0.05;
// 🎁 보스 상자의 특별한 것: 별마다 이 확률로, 상자 하나에 셋 중 하나만 (전리품은 별마다 한 번 · 이미 얻었으면 그 몫은 네잎클로버로)
//   luck 🍀 네잎클로버 · ward 🛡️ 이끼 부적: +10 부터 강화에 실패해 단계가 내려갈 것을 한 번 막고 부서짐 (막지 않았으면 그대로) · trophy 🗿 보스 전리품: 농장에 놓는 꾸미기 · bell 🔔 깨우는 방울 (영웅 · ★1 에서만)
export const EXP_GIFT_P = { 1: { luck: 0.1, ward: 0.04, trophy: 0.1, bell: 0.12 }, 2: { luck: 0.15, ward: 0.08, trophy: 0.15 }, 3: { luck: 0.25, ward: 0.15, trophy: 0.2 } };
export const WAKE_FAST = 4; // ⚡ 깨어나는 시간은 농장이 켜져 있으면 늘 흐르고, Claude 가 일하는 동안엔 이만큼 빨라짐
// 남은 초 → [['{n}일', 3], ['{n}시간', 23], ['{n}분', 59]] (0 인 앞자리는 빼고, 마지막 1분까지 분으로)
export const wakeLeft = (s) => { const m = Math.max(1, Math.ceil(s / 60)), v = [['{n}일', Math.floor(m / 1440)], ['{n}시간', Math.floor(m / 60) % 24], ['{n}분', m % 60]]; return v.filter(([, n]) => n); };
// 🔮 여우구슬: 이끼 숲 보스가 품은 전설 펫의 구슬 (한 번뿐). 별마다 이 확률로, 이끼 숲 ★2 이상을 sure 번째 이기면 꼭 나옴 (★1 은 안 셈). 하루 8시간이면 평균 36일쯤. 농장에 놓고 wait 초가 지나면 방석에서 자던 주인(아기 구미호)이 깨어남 (Claude 가 일하면 WAKE_FAST 배 빨리)
export const EXP_BEAD = { id: 'fox-bead', key: 'foxBead', name: '여우구슬', theme: 'moss', p: { 2: 0.01, 3: 0.04 }, sure: 40, wait: 48 * 3600, say: '전설의 친구가 잠들어 있어요', grow: { id: 'fox-fire', name: '여우불', pet: 'gumiho', petName: '아기 구미호' } };
// 🥚 얼음 알: 얼음 신전 보스가 품은 전설 펫의 알 (한 번뿐 · 여우구슬처럼 ★2 부터. 겨울에만 지도가 나와 더 오래 걸림). 눈구름 둥지에 놓으면 wait 초 동안 세 번에 나눠 금이 가다가 눈꽃 아기 용이 태어남
export const EXP_EGG = { id: 'ice-egg', key: 'iceEgg', name: '얼음 알', theme: 'ice', p: { 2: 0.01, 3: 0.04 }, sure: 40, wait: 96 * 3600, say: '전설의 친구가 꼬물거려요', grow: { id: 'snow-scale', name: '눈꽃 비늘', pet: 'dragon', petName: '눈꽃 아기 용' } };
export const LEGENDS = [EXP_BEAD, EXP_EGG], legendOf = (theme) => LEGENDS.find((x) => x.theme === themeOf(theme)); // 스테이지마다 하나 (key: 저장에 적히는 이름)
// 🔥❄️ 여우불·눈꽃 비늘: 그 전설을 얻은 뒤엔 같은 보스의 상자에서 (다른 보상과 따로) 계속 나옴 — 끝이 없음. 하루 8시간이면 하나에 3~5일쯤
//   round 개가 한 바퀴. 하나마다 그 펫의 능력치가 step 만큼 오르고, 바퀴가 넘어갈 때마다 덜 오름 (맨 끝 값은 계속)
export const EXP_GROW = { p: { 2: 0.1, 3: 0.25 }, sure: 8, round: 9, step: [0.01, 0.005, 0.003, 0.002, 0.001] };
export const growGain = (n) => EXP_GROW.step[Math.min(EXP_GROW.step.length - 1, Math.floor((n - 1) / EXP_GROW.round))]; // n 번째 하나의 몫
export const growSum = (n) => { let sum = 0; for (let k = 1; k <= n; k += EXP_GROW.round) sum += growGain(k) * Math.min(EXP_GROW.round, n - k + 1); return Math.round(sum * 1e4) / 1e4; };
export const growPct = (x) => Math.round(x * 1000) / 10; // 0.105 → 10.5
export const GUMIHO_STONE_P = 0.15, gumihoStoneP = (n) => Math.min(1, GUMIHO_STONE_P + growSum(n) * 1.5); // 🌙 하트 5개 구미호: 발굴지에서 흙을 한 칸 팔 때 강화 원석이 함께 나올 확률 (여우불 하나에 +1.5%p)
export const skillWith = (pet, text, n) => (pet === 'gumiho' && n ? text.replace('15%', `${Math.round(gumihoStoneP(n) * 100)}%`) : text); // 능력 글의 확률도 지금 값으로
export const TROPHIES = [{ id: 'trophy-golem-1', boss: 'golem', star: 1, name: '혼쭐난 이끼 골렘' }, { id: 'trophy-golem-2', boss: 'golem', star: 2, name: '은빛 이끼 골렘' }, { id: 'trophy-golem-3', boss: 'golem', star: 3, name: '금빛 이끼 골렘' }, { id: 'trophy-mammoth-1', boss: 'mammoth', star: 1, name: '혼쭐난 서리 매머드' }, { id: 'trophy-mammoth-2', boss: 'mammoth', star: 2, name: '은빛 서리 매머드' }, { id: 'trophy-mammoth-3', boss: 'mammoth', star: 3, name: '금빛 서리 매머드' },
  ...[[4, '숲의 해치 석상'], [8, '은빛 해치 석상'], [16, '금빛 해치 석상'], [32, '사계절 해치 석상']].map(([floor, name], i) => ({ id: `trophy-haechi-${i + 1}`, boss: 'haechi', star: HEART_STAR, floor, name }))]; // 🌳 숲의 심장은 그 층을 이기면 꼭 (floor)
// 🔔 깨우는 방울: 챙겨 가면 싸우다 처음 쓰러진 펫을 최대 체력의 이만큼으로 한 번 일으키고 사라짐 (원정에 하나 · 안 울리면 그대로 남음). 쉬운 던전에서 얻어 어려운 던전에 쓰는 것
export const EXP_BELL = { hp: 0.2 }; // 추천 힘에서 승률 ★1 37→63 · ★2 27→55 · ★3 24→51%
export const luckChance = (chance, n) => Math.min(1, pct(chance + n * EXP_LUCK));
export const luckMax = (chance) => Math.max(0, Math.ceil(pct(1 - chance) / EXP_LUCK - 1e-9)); // 100% 까지 드는 개수

export const xpNeed = (lv) => Math.round(100 * 1.18 ** (lv - 1)); // lv → lv+1
export const roleOf = (pet) => SPECIES_ROLE[pet.split('-')[0]] || 'striker';

// 펫 능력치 (레벨·역할·등급·강화)
export function petStats(pet, lv, plus = 0, grow = 0, land = 0) { // grow: 모은 여우불·비늘 수 · land: 🍄 이끼 숲에 사는 펫이 얻는 힘 (mossPower)
  const R = ROLES[roleOf(pet)], k = GRADES[gradeOf(pet)].k * (1 + EXP_PLUS * plus) * (1 + growSum(grow));
  return { hp: Math.round((40 + lv * 9) * R.hp * k * (1 + land)), atk: Math.round((8 + lv * 2.2) * R.atk * k * (1 + land)), agi: Math.round((10 + lv * 1.6) * R.agi * k) };
}
export const powerOf = (st) => Math.round(st.hp / 4 + st.atk * 2 + st.agi);
export const EXP_REC = { 0: 100, 1: 900, 2: 1130, 3: 1620, 4: 1900 }; // 별마다 추천 전력 (원정대 넷의 합) — 이만하면 절반쯤 깸

// 🌸 이끼 숲 동굴 (샘플 테마 하나)
// 👾 몬스터의 재주 (skill): 하나씩. 화면이 name 을 그 몬스터 머리 위에 띄움 (fx.id 가 재주 이름)
export const TRICKS = {
  soft: { name: '말랑말랑' }, // 급소가 안 통함
  drain: { name: '쪽쪽', k: 0.6 }, // 문 만큼의 몫을 제 체력으로
  sneeze: { name: '에취!', p: 0.3, k: 0.6 }, // 홀씨를 마신 펫은 다음 한 대가 약해짐
  split: { name: '데굴데굴', n: 2, hp: 0.35, atk: 0.6, small: 0.66 }, // 쓰러지면 작은 둘로
  back: { name: '슈웅' }, // 앞줄을 넘어 뒷줄을 노림
  cover: { name: '내가 막을게!', p: 0.45, k: 0.8 }, // 옆 친구 대신 맞음 (날쌘 펫은 돌아서 감)
  crack: { name: '쨍그랑!' }, // 서리 브레스에 언 적이 깨지며 더 아픔 (우리 쪽 재주지만 언 적 위에 뜨는 글이라 여기에)
  riposte: { name: '되받아치기!' }, // 막아선 수호 펫의 반격 (✋ 지휘)
  freeze: { name: '꽁꽁!', p: 0.25 }, // 얼면 한 차례 쉼 · 치유 펫이 돌보면 녹음 · 추위에 사는 펫(COLDPROOF)은 안 얾
  gust: { name: '눈보라!', every: 3, k: 0.48 }, // every 번째 차례마다 모두를 때리고 하나를 얼림
  bud: { name: '새순' }, again: { name: '다시 봄' }, // 🌸 숲의 해치: 봄마다 돋는 새순 · 겨울을 넘기면 다시 봄 (HEART)
};
// 🌳 숲의 수호자 (seasons): 체력이 한 칸(4분의 1) 줄 때마다 계절이 바뀌고 싸우는 법도 바뀜. 제 차례에 한 계절씩만 넘어감
// 봄 0: 때리고 heal 만큼 회복 (buds 번까지) · 여름 1: blowEvery 번째마다 blow 배 · 가을 2: 낙엽에 숨어 날쌘·정찰이 아니면 veil 만큼 덜 아프고, gustAEvery 번째마다 모두를 침
// 겨울 3: gustWEvery 번째마다 모두를 치고 차례마다 하나를 얼림. winter 번을 버티면 again 만큼 회복하고 rage 배 세져서 다시 봄
export const HEART = { heal: 0.06, buds: 3, blow: 1.7, soft: 0.8, blowEvery: 2, veil: 0.55, gustA: 0.4, gustAEvery: 3, gustW: 0.42, gustWEvery: 2, winter: 5, again: 0.3, rage: 2 };
export const SEASONS4 = ['spring', 'summer', 'autumn', 'winter'];
export const COLDPROOF = ['polarbear', 'penguin', 'dragon'];
export const kidsIn = (events) => (events || []).flatMap((e) => blows(e).flatMap((b) => b.kids || [])); // 싸우다 갈라져 나온 적들
export const blows = (e) => [e, ...(e.fx || []), ...(e.gust || []).flatMap(blows)]; // 한 차례에 일어난 일을 납작하게 (t · dmg · heal)
// 스테이지: season 이 있으면 그 계절에 얻는 지도에만 (없으면 늘) — rollTheme
export const THEMES = {
  moss: {
    name: '이끼 숲 동굴', emoji: '🌿', cover: '이끼가 길을 덮었어요', // cover: 다녀온 길이 사라지는 까닭 (땅마다 — 눈·모래 …)
    foes: [
      { id: 'slime', name: '이끼 슬라임', emoji: '🟢', hp: 34, atk: 7, agi: 5, skill: 'soft' },
      { id: 'bat', name: '동굴 박쥐', emoji: '🦇', hp: 22, atk: 9, agi: 16, skill: 'drain' },
      { id: 'shroom', name: '버섯 도깨비', emoji: '🍄', hp: 48, atk: 10, agi: 7, skill: 'sneeze' },
      { id: 'rockturtle', name: '바위 거북', emoji: '🪨', hp: 80, atk: 8, agi: 3, armor: true }, // 단단함: 돌격이 아니면 피해 ×0.6
    ],
    boss: { id: 'golem', name: '이끼 골렘', angry: '성난 이끼 골렘', emoji: '🗿', hp: 180, atk: 32, agi: 6, armor: true, boss: true },
  },
  ice: {
    name: '얼음 신전', emoji: '❄️', season: 'winter', pay: 1.5, foe: 1.05, rec: 1.08, // 더 어려운 만큼 더 줌 — pay: 코인·원석·경험치·보스 상자에 곱함 · foe: 몬스터의 체력과 힘에 곱함 (이끼 숲을 절반쯤 깨는 팀이 다섯에 하나쯤 깸) · rec: 추천 전력에 곱함
    cover: '눈이 길을 덮었어요',
    foes: [
      { id: 'puff', name: '눈뭉치 요정', emoji: '⚪', hp: 36, atk: 7, agi: 6, skill: 'split' },
      { id: 'icebat', name: '고드름 박쥐', emoji: '🦇', hp: 24, atk: 9, agi: 16, skill: 'back' },
      { id: 'snowman', name: '눈사람 병정', emoji: '⛄', hp: 68, atk: 8, agi: 4, skill: 'cover' },
      { id: 'frostfox', name: '서리 여우불', emoji: '🦊', hp: 42, atk: 9, agi: 11, skill: 'freeze' },
    ],
    boss: { id: 'mammoth', name: '서리 매머드', angry: '성난 서리 매머드', emoji: '🦣', hp: 188, atk: 34, agi: 6, skill: 'gust', boss: true },
  },
};
// 🌳 숲의 심장: 지도로 나오는 스테이지가 아니라 THEMES 에 안 넣음 (stageOf 로 찾기). 몬스터는 봄·여름 방에 이끼 숲, 가을 방에 둘 다, 겨울 방에 얼음 신전 것 (heartFoes)
export const HEART_STAGE = { name: '숲의 심장', emoji: '🌳', cover: '이끼가 길을 덮었어요', foes: [], boss: { id: 'haechi', name: '숲의 해치', emoji: '🦁', hp: 4620, atk: 385, agi: 9, boss: true, seasons: true } };
const heartFoes = (L) => [...(L < 3 ? THEMES.moss.foes : []), ...(L > 1 ? THEMES.ice.foes : [])];
export const stageOf = (id) => (id === 'heart' ? HEART_STAGE : THEMES[themeOf(id)]);
// 지도 하나가 주는 것: 특징 × 스테이지 (what: coins · stone · xp · prize)
export const richOf = (theme, trait, what) => (traitOf(trait)[what] ?? 1) * (stageOf(theme).pay ?? 1);
export const giftOdds = (star, theme, trait) => { // 보스 상자의 특별한 것: 셋을 합쳐 100% 를 넘으면 고르게 줄임 (뒤쪽 것이 안 밀려나게)
  const P = EXP_GIFT_P[star] || {}, sum = Object.values(P).reduce((a, x) => a + x, 0), k = Math.min(richOf(theme, trait, 'prize'), sum ? 1 / sum : 0); return Object.fromEntries(Object.entries(P).map(([id, p]) => [id, p * k]));
};
export const pieceOdds = (star, theme, trait) => Math.min(1, (EXP_PIECE_P[star] || 0) * richOf(theme, trait, 'prize'));
export const beadOdds = (star, theme, trait) => Math.min(1, (legendOf(theme)?.p[star] || 0) * richOf(theme, trait, 'prize')); // 그 스테이지의 전설이 나올 확률
export const growOdds = (star, theme, trait) => Math.min(1, (EXP_GROW.p[star] || 0) * richOf(theme, trait, 'prize'));
export const pillOdds = (star, theme, trait) => Math.min(1, (PILL.p[star] || 0) * richOf(theme, trait, 'prize'));
// 가방에서 그 별을 누르면 갈 스테이지 (has: 그 별의 지도가 있는 스테이지들 · where: 지금 고른 곳) — 칸에 적는 추천 힘도 이걸로 (고른 뒤에 숫자가 바뀌지 않게)
export const stageFor = (star, where, has) => (star === HEART_STAR ? 'heart' : has.includes(where) ? where : has[0] || 'moss');
export const recOf = (star, theme, floor) => Math.round(EXP_REC[star] * (stageOf(theme).rec ?? 1) * heartK(floor) / 10) * 10; // floor: 숲의 심장만
export const themeOf = (id) => (Object.hasOwn(THEMES, id ?? '') ? id : 'moss'); // 예전 지도엔 스테이지가 안 적혀 있음 → 이끼 숲
export const rollTheme = (season, rand = Math.random) => { const k = Object.keys(THEMES).filter((x) => !THEMES[x].season || THEMES[x].season === season); return k[Math.min(k.length - 1, Math.floor(rand() * k.length))]; };

// 씨앗 있는 난수 (mulberry32)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickW = (r, table) => { let x = r() * table.reduce((a, [, w]) => a + w, 0); for (const [v, w] of table) { if ((x -= w) < 0) return v; } return table[table.length - 1][0]; };

// 갈림길 지도: 칸(L)마다 방 2~3개, 다음 칸의 가까운 방 1~2개로 이어짐 · 0칸은 전투 · 마지막은 보스 하나
export function makeDungeon(seed, star = 1, trait) {
  if (!star) { // 촌장의 낡은 지도: 늘 같은 굴
    const rooms = [[0, 0, 1, 'battle', [1, 2]], [1, 0, 2, 'spring', [3, 4]], [1, 1, 2, 'chest', [3, 4]], [2, 0, 2, 'trap', [5]], [2, 1, 2, 'event', [5]], [3, 0, 1, 'battle', [6]], [4, 0, 1, 'boss', []]];
    return { seed, star, nodes: rooms.map(([L, k, n, type, next], id) => ({ id, L, k, n, type, next, hidden: false })) };
  }
  if (star === HEART_STAR) { // 숲의 심장: 늘 같은 네 방, 방마다 두 갈래
    const nodes = HEART_ROOMS.flatMap((row, L) => row.map((type, k) => ({ id: L * 2 + k, L, k, n: 2, type, next: L < 3 ? [L * 2 + 2, L * 2 + 3] : [8], hidden: false })));
    return { seed, star, nodes: [...nodes, { id: 8, L: 4, k: 0, n: 1, type: 'boss', next: [], hidden: false }] };
  }
  const r = rng(seed), nodes = [], { rooms = {} } = traitOf(trait), many = (list) => list.map(([k, w]) => [k, w * (rooms[k] ?? 1)]);
  const layers = [];
  for (let L = 0; L < EXP_LAYERS; L++) {
    const n = L === 0 ? 2 : 2 + (r() < 0.55 ? 1 : 0), row = [];
    for (let k = 0; k < n; k++) {
      const type = L === 0 ? 'battle' : pickW(r, many([['battle', 44], ['elite', L >= 3 ? 11 : 0], ['trap', 12], ['spring', L % 4 === 3 ? 22 : 8], ['chest', 14], ['event', 10]]));
      const node = { id: nodes.length, L, k, n, type, next: [], hidden: false };
      nodes.push(node); row.push(node);
    }
    layers.push(row);
  }
  const boss = { id: nodes.length, L: EXP_LAYERS, k: 0, n: 1, type: 'boss', next: [], hidden: false };
  nodes.push(boss); layers.push([boss]);
  for (let L = 0; L < EXP_LAYERS; L++) {
    const a = layers[L], b = layers[L + 1];
    for (const node of a) {
      const at = (node.k + 0.5) / a.length * b.length - 0.5, near = Math.max(0, Math.min(b.length - 1, Math.round(at)));
      node.next.push(b[near].id);
      const other = near + (at > near ? 1 : -1);
      if (b.length > 1 && other >= 0 && other < b.length && r() < 0.6) node.next.push(b[other].id);
    }
    for (const m of b) if (!a.some((x) => x.next.includes(m.id))) a[Math.min(a.length - 1, Math.round((m.k + 0.5) / b.length * a.length - 0.5))].next.push(m.id); // 못 가는 방 없게
  }
  // 숨은 방: 앞 칸의 갈래 하나에 더 붙는 큰 보물방 (정찰·강아지가 있어야 보임) — 층마다 하나
  for (const f of [1, 5, 9]) {
    const from = layers[f][Math.floor(r() * layers[f].length)], to = layers[f + 1][Math.floor(r() * layers[f + 1].length)];
    const h = { id: nodes.length, L: f + 0.5, k: 0, n: 1, type: 'chest', next: [to.id], hidden: true };
    nodes.push(h); from.next.push(h.id);
  }
  for (const node of nodes) node.next = [...new Set(node.next)];
  return { seed, star, nodes };
}

// 적 무리: 칸이 깊을수록·별이 높을수록 셈 · 정예는 하나가 크고 셈
// 🔥 세기 (2026-12-27 다시 잡음): 처음 세 판은 거의 지고, 키우며 다니는 60판 전체로도 클리어율이 절반 아래. 바꾸면 '키우는 흐름'으로 다시 재기 — 한 레벨의 승률만 보면 실제보다 어렵게 보임
export const EXP_FOE_K = { 1: 17, 2: 21.5, 3: 32, 4: 22 }, EXP_FOE_DEPTH = 0.1; // ★4 의 방은 해치 앞에서 조금 지치게 하는 만큼만 (깊은 방이라고 더 세지지 않음)
export const EXP_BOSS_K = { 1: { hp: 8.6, atk: 7.4 }, 2: { hp: 9.4, atk: 10.2 }, 3: { hp: 13, atk: 17.6 }, 4: { hp: 1, atk: 1 } }; // 보스는 체력이 적고 힘이 셈: 길게 끌지 않고 40번 안팎에 끝남
export function makeFoes(theme, star, L, kind, r, trait, floor) { // floor: 숲의 심장의 층
  const heart = star === HEART_STAR, T = stageOf(theme), pool = heart ? heartFoes(L) : T.foes, hard = heart ? 1 : T.foe || 1, k = EXP_FOE_K[star] * (heart ? heartK(floor) : 1 + EXP_FOE_DEPTH * L);
  if (kind === 'boss') { const b = EXP_BOSS_K[star], rage = traitOf(trait).boss || 1, m = rage * hard * (heart ? heartK(floor) : 1), hp = Math.round(T.boss.hp * b.hp * m); return [{ ...T.boss, ...(rage > 1 && { name: T.boss.angry }), key: 'e0', hp, max: hp, atk: Math.round(T.boss.atk * b.atk * m) }]; }
  const n = kind === 'elite' ? 2 : 2 + (r() < 0.45 || star >= 3 ? 1 : 0), out = []; // ★3 부터는 늘 셋
  for (let i = 0; i < n; i++) {
    const f = pool[Math.floor(r() * pool.length)];
    out.push(scaleFoe({ ...f, hp: f.hp * hard, atk: f.atk * hard }, k * (kind === 'elite' && i === 0 ? 2.1 : 1), i));
  }
  return out;
}
// 촌장의 지도에 나오는 적: 데려온 원정대에 맞춰 세기를 정함 (누가 가도 몇 바퀴 안에 이기고, 조금은 다쳐서 샘물이 반가움). EXP_GUIDE.foes: 칸 → [적 번호들, 버티는 바퀴, 원정대 체력을 깎는 몫]
export function guideFoes(theme, L, party) {
  const T = THEMES[theme], [ids, rounds, share] = EXP_GUIDE.foes[L], up = party.filter((p) => p.hp > 0), sum = (k) => up.reduce((a, p) => a + p[k], 0), n = ids.length;
  return ids.map((id, i) => { const f = id === 'boss' ? { ...T.boss, name: EXP_GUIDE.boss, small: EXP_GUIDE.small } : T.foes.find((x) => x.id === id), hp = Math.max(8, Math.round(sum('atk') * rounds / n)); return { ...f, skill: undefined, key: `e${i}`, hp, max: hp, atk: Math.max(1, Math.round(sum('hp') * share / rounds / n)) }; }); // 처음 배우는 굴의 적은 재주를 안 부림
}
const scaleFoe = (f, k, i) => ({ ...f, key: `e${i}`, hp: Math.round(f.hp * k), max: Math.round(f.hp * k), atk: Math.round(f.atk * Math.sqrt(k) * 1.05), agi: f.agi });

// 🧺 도시락 바구니: 특등급 작물을 담아 떠나고, 싸울 때 펫이 제 차례마다 식량을 EXP_LUNCH_EAT[별] 만큼 먹음 (EXP_LUNCH: 작물 하나의 식량 — 비쌀수록 큼). 다 떨어지면 배고파서 차례를 쉼
export const EXP_LUNCH = { carrot: 1, tomato: 2, corn: 3, strawberry: 5, pumpkin: 8, watermelon: 12, blueberry: 16, grape: 20, pineapple: 25 };
export const EXP_LUNCH_EAT = { 0: 10, 1: 10, 2: 15, 3: 20, 4: 20 }; // 네 마리가 알아서 담기만큼 먹으면 5,600 · 9,600 · 16,800 — 별 하나짜리 한 번이 첫 강화 한 번(당근 5,000)과 비슷한 무게
export const EXP_LUNCH_LOW = 20, EXP_LUNCH_WARN = { 0: 20, 1: 80, 2: 100, 3: 130, 4: 130 }, EXP_LUNCH_FILL = { 0: 50, 1: 140, 2: 160, 3: 210, 4: 170 }; // 남은 턴: 이보다 적으면 빨갛게 · 별마다 떠나기 전에 한 번 물어봄 (네 마리로 끝까지 가면 보통 60~160턴) · FILL: 알아서 담을 때
// 🎉 승리 잔치: 보스를 이기면 남은 도시락을 모두 먹어 치움. turns 턴 치까지는 먹은 만큼 경험치가 더 오르고 (끝까지 xp 배), 그 위로는 그냥 먹기만 함 → 너무 많이 담으면 손해
export const EXP_FEAST = { turns: 50, xp: 0.3 };
export const feastBonus = (meals, pets, star) => (pets > 0 ? Math.min(1, meals / (EXP_FEAST.turns * pets * EXP_LUNCH_EAT[star])) * EXP_FEAST.xp : 0);
export const lunchMeals = (l) => (l ? Object.entries(l.items || {}).reduce((a, [id, n]) => a + n * (EXP_LUNCH[id] || 0), l.open || 0) : 0); // 바구니에 남은 식량
// 🐴 농부의 탈것: 펫 넷은 싸우고 농부는 탐 — 자리·힘·훈련과 상관없고, 짐을 실어 줘서 식량이 덜 듦(eat). 하트를 다 채운 적이 있으면 태워 줌
export const MOUNTS = { pony: { eat: 0.8 }, 'pony-night': { eat: 0.8 }, 'pony-unicorn': { eat: 0.8, heal: 0.05 } }; // 밤하늘 망아지도 조랑말과 같음 · heal: 🦄 싸움에서 이길 때마다 모두 최대 체력의 몇 배 회복
export const eatOf = (star, ride) => Math.round(EXP_LUNCH_EAT[star] * (MOUNTS[ride]?.eat || 1)); // 펫 하나가 한 차례에 먹는 식량
export const lunchTurns = (meals, pets, star, ride) => (pets > 0 ? Math.floor(meals / (pets * eatOf(star, ride))) : 0);
export function eatLunch(l, meals) { // 먹다 만 것부터, 그다음 싼 작물부터. open: 먹다 만 작물에 남은 식량
  let need = meals; const o = Math.min(l.open || 0, need); l.open = (l.open || 0) - o; need -= o;
  for (const [id, k] of Object.entries(EXP_LUNCH)) { if (need <= 0) break; const n = Math.min(l.items[id] || 0, Math.ceil(need / k)); if (!n) continue; l.items[id] -= n; if (!l.items[id]) delete l.items[id]; const over = n * k - need; need = Math.max(0, -over); if (over > 0) l.open += over; }
}

// ✋ 지휘 (훈련한 펫을 직접 조작): 여럿과 싸울 땐 누구부터 칠지, 보스와 싸울 땐 펫 차례마다 무엇을 할지 고름. 시간 제한은 없음
// wrap 감싸기: 돌보기만큼의 보호막을 미리 (치유 펫의 다음 차례까지) · block 막아서기: 다음 차례까지 보스의 공격을 대신 맞고 덜 아픔 · 재주는 자동일 때와 같은 간격으로 참
// chain 몰아치기: 같은 적을 쉬지 않고 때리면 한 대마다 step 씩 (max 대까지) · charge 힘 모으기: 한 차례 쉬고 다음 공격이 몇 배 · snipe 급소 노리기: [맞을 확률, 몇 배] · mark 약점 살피기: 다음 공격이 꼭 맞고 몇 배
// share 나눠 감싸기: 모두를 감싸기의 몇 배씩, 깨질 때까지 남음 · riposte 되받아치기: 막아서다 맞으면 제 힘의 몇 배로 · brace 웅크리기: 수호 펫의 다음 차례까지 모두가 맞는 피해 배율
// 🧑‍🌾 농부의 한 수 (보스전마다 셋 중 하나만 한 번, 펫 차례를 쓰지 않음): horn 호루라기 고른 펫이 바로 한 번 더 · snack 새참 던지기 모두 최대 체력의 몇 배 회복 · flag 깃발 흔들기 보스의 다음 공격이 빗나감
export const ORDER = { wrap: 1, block: 0.8, chain: { step: 0.06, max: 5 }, charge: 2.6, snipe: { p: 0.6, k: 2.5 }, mark: 2, share: 0.7, riposte: 0.5, brace: 0.7, snack: 0.15 }, FARM = ['horn', 'snack', 'flag'], COMMAND = { on: true }; // on: 다 만들 때까지는 닫아 둠
// 🚩 농부의 지휘: 싸울 때마다 경험치가 쌓이고 (직접 지휘하면 lead 배 · 지면 깎은 만큼), 레벨이 오를 때마다 야영지 작전판에서 스킬을 하나 찍음. 레벨에는 끝이 없음
export const CMD = { first: 60, step: 100, up: 1.15, xp: { battle: 10, elite: 20, boss: 50 }, star: [0, 1, 1.5, 2, 2.5], lead: 2 };
export const cmdNeed = (lv) => (lv < 2 ? CMD.first : Math.round((CMD.step * lv ** CMD.up) / 10) * 10); // 다음 레벨까지 · 첫 레벨은 알아서 싸운 첫 원정에서도 오르게 낮음
export const cmdXp = (type, star, led, done = 1) => Math.round((CMD.xp[type] || 0) * (CMD.star[star] || 0) * (led ? CMD.lead : 1) * done);
export const cmdAt = (xp = 0) => { let lv = 1, need = cmdNeed(1); while (xp >= need) { xp -= need; need = cmdNeed(++lv); } return { lv, xp, need }; };
// 갈래마다 위에서부터 차례로 (after 를 배워야 열림). gain 이 있으면 끝없이 찍는 능력치 (오르는 폭은 로그처럼 줄어듦) · own 이 있으면 그 펫이 있어야 보임 · need: 다른 스킬을 이만큼 배워야 열림
export const SKILLS = {
  aim: { line: 'hit' }, chain: { line: 'hit', after: 'aim' }, charge: { line: 'hit', after: 'aim' }, snipe: { line: 'hit', after: 'aim' }, mark: { line: 'hit', after: 'snipe' }, atk: { line: 'hit', after: 'chain', gain: 0.08 }, gift: { line: 'hit', after: 'charge', own: ['dragon', 'gumiho'] },
  heal: { line: 'care' }, wrap: { line: 'care', after: 'heal' }, share: { line: 'care', after: 'wrap' }, tend: { line: 'care', after: 'wrap', gain: 0.08 },
  block: { line: 'guard' }, riposte: { line: 'guard', after: 'block' }, brace: { line: 'guard', after: 'block' }, hide: { line: 'guard', after: 'block', gain: 0.05 },
  horn: { line: 'farm', need: 3 }, snack: { line: 'farm', after: 'horn' }, flag: { line: 'farm', after: 'snack' },
};
export const cmdGain = (id, n = 0) => SKILLS[id].gain * Math.log(1 + n / 2);
export const cmdSpent = (know = {}) => Object.values(know).reduce((a, n) => a + n, 0);
export const canLearn = (id, know = {}) => { const k = SKILLS[id]; return !!k && (!!k.gain || !know[id]) && (!k.after || !!know[k.after]) && (!k.need || cmdSpent(know) >= k.need); };
const bars = (id, know) => { // 이 스킬을 하나 취소하면 배울 수 없는 상태가 되는 스킬들 (그 위에 이어 배운 것 · 스킬 몇 개를 배워야 열리는 농부의 한 수)
  const left = { ...know, [id]: know[id] - 1 }, has = (k) => left[k] > 0, base = Object.keys(left).reduce((a, k) => a + (SKILLS[k] && SKILLS[k].line !== 'farm' ? left[k] : 0), 0);
  return Object.keys(left).filter((k) => has(k) && SKILLS[k] && (SKILLS[k].after && !has(SKILLS[k].after) || SKILLS[k].need && base < SKILLS[k].need));
};
export const canDrop = (id, know = {}) => Object.hasOwn(SKILLS, id) && Object.hasOwn(know, id) && know[id] > 0 && !bars(id, know).length; // 하나만 취소: 배운 순서를 거슬러 끝에서부터
export const dropFirst = (id, know = {}) => { let at = id; for (let i = 0; i < 9; i++) { const b = bars(at, know); if (!b.length) break; [at] = b; } return at === id ? '' : at; }; // 이 스킬을 취소하려면 먼저 취소할 것 (지금 바로 취소할 수 있는 끝 스킬)
export const canCommand = (know) => cmdSpent(know) > 0; // 무엇이든 하나 배워야 직접 지휘할 수 있음 (갈래마다 첫 스킬이 지휘 기능)
export const KNOW_ALL = { aim: 1, chain: 1, charge: 1, snipe: 1, mark: 1, heal: 1, wrap: 1, share: 1, block: 1, riposte: 1, brace: 1, gift: 1, horn: 1, snack: 1, flag: 1 };
export const orderOk = (w, o) => !!w && !!o && (o.auto === true || (w.kind === 'aim' ? w.foes.includes(o.t) : FARM.includes(o.do) ? !!w.farm?.[o.do] && (o.do !== 'horn' || w.farm.horn.to.includes(o.t)) : w.acts.includes(o.do) && (o.do === 'heal' || o.do === 'wrap' ? w[o.do].to.includes(o.t) : true)));
// 자동 전투: 재주 순서로 한 번씩, 어느 한쪽이 다 쓰러질 때까지. party: [{ key, pet, role, hp, max, atk, agi, front }] (쓰러짐 hp 0)
// 돌려줌 { win, events: [{ a, t, dmg?, heal?, miss?, crit?, ko?, skip?, fx? }], open } — party·foes 의 hp 를 그 자리에서 깎음
// 몬스터의 재주도 fx 에 실림 (id 는 TRICKS): kids 갈라져 나온 적들 · from 대신 맞아 준 친구 · gust 눈보라·서리 브레스에 함께 맞은 나머지 [{ a, t, dmg… }]
// 고유 재주: fx·open = [{ k: 펫 key, id: 동물, t: 받는 쪽 key, heal?, dmg?, ko? }] (화면이 재주 이름을 띄움) · skip: 'cold'|'scare'|'hungry' 차례를 놓침 · food: 그 펫이 먹고 남은 식량
export function fight(party, foes, r, { revive = true, bell = false, food, eat = 1, orders, know = KNOW_ALL } = {}) { // know: 농부가 배운 지휘 스킬 (직접 지휘하는 동안만) · orders: ✋ 그동안 고른 것들 (없으면 자동). 앞에서부터 쓰고 모자라면 거기서 멈춰 wait 에 무엇을 고를지 담아 돌려줌 — 같은 r 이면 앞부분은 늘 똑같이 흘러가서, 고를 때마다 처음부터 다시 돌려 이어 감
  // food: 바구니의 식량 · eat: 한 차례에 먹는 양 (모자라면 있는 만큼만 먹고 움직임 · food 가 없으면 먹지 않아도 됨 — 바구니가 생기기 전에 떠난 원정)
  // revive: 은빛 수사슴이 아직 아무도 안 일으켰음 (원정에 한 번) · bell: 챙겨 온 방울이 아직 안 울렸음
  const belled = bell;
  const events = [], open = [], alive = (xs) => xs.filter((x) => x.hp > 0);
  let saves = GIFT.gumiho; const is = (x, sp) => !!x.pet && speciesOf(x.pet) === sp, stun = new Map(), weak = new Set(), sneezy = new Set(), iced = new Set(), turns = new Map(), shell = new Set(alive(party).filter((p) => is(p, 'turtle')).map((p) => p.key));
  const warm = (role) => { const up = alive(party), c = up.find((p) => is(p, 'capybara')); return !!c && up.some((p) => p !== c && p.role === role); };
  for (const p of alive(party)) {
    if (is(p, 'capybara') && !open.some((o) => o.id === 'capybara')) { const pals = Object.keys(WARM).flatMap((role) => { const q = alive(party).find((x) => x !== p && x.role === role); return q ? [{ role, k: q.key }] : []; }); if (pals.length) open.push({ k: p.key, id: 'capybara', t: p.key, pals }); }
    if (is(p, 'parrot') && !open.some((o) => o.id === 'parrot')) open.push({ k: p.key, id: 'parrot', t: p.key });
    if (is(p, 'redpanda')) { const f = alive(foes).filter((x) => !stun.has(x.key)).sort((a, b) => b.atk - a.atk)[0]; if (f) { stun.set(f.key, 'scare'); open.push({ k: p.key, id: 'redpanda', t: f.key }); } }
  }
  const boon = (id) => (orders && !auto && know[id] ? cmdGain(id, know[id]) : 0); // 직접 지휘하는 동안의 능력치 덤
  const spell = (x) => (is(x, 'dragon') ? BREATH : is(x, 'gumiho') ? CHARM : null), full = (x) => { const s = spell(x); return !!s && (rests.get(x.key) ?? s.first - 1) === 0; }; // full: 용의 브레스·구미호의 여우불이 찼나 (rests: 찰 때까지 남은 차례. 직접 지휘하는 싸움에서만 — 막거나 힘을 모으는 동안에도 찬 채로 기다림)
  const due = (x) => { if (orders) return full(x); const n = (turns.get(x.key) || 0) + 1; turns.set(x.key, n); return n % spell(x).every === spell(x).first; };
  const HOLD = {}, wraps = new Map(), blocks = new Set(), braces = new Set(), charged = new Set(), rests = new Map(), lead = () => alive(foes).find((f) => f.boss), roll = () => [...alive(party), ...alive(foes)].map((x) => [x, x.agi * (0.8 + r() * 0.4)]).sort((a, b) => b[1] - a[1]).map(([x]) => x);
  let used = 0, auto = !orders, wait, aimed = null, combo = null, marked = null, fooled = false, lent = false, later = orders && roll(), plan = orders && [r(), r(), r()], line = []; // later: 다음 바퀴의 차례 · plan: 보스가 다음에 누구를 노릴지 (둘 다 미리 정해 두어야 보여 줄 수 있음)
  const ask = (w) => { const o = orders[used]; if (!o) { wait = { ...w, next: foresee(), queue: [...line, ...later].filter((x) => x.hp > 0).slice(0, 6).map((x) => x.key), on: { wrap: Object.fromEntries([...wraps].map(([k, v]) => [k, v.n])), rest: Object.fromEntries([...wraps].filter(([, v]) => v.rest).map(([k, v]) => [k, v.rest])), brace: [...braces], fooled, block: [...blocks], charge: [...charged], mark: marked, chain: combo && { ...combo }, cold: [...stun].filter(([, v]) => v === 'cold').map(([k]) => k) } }; throw HOLD; } used++; if (o.auto) { auto = true; aimed = null; } return auto ? null : o; };
  // 턴 제한 없음: 어느 한쪽이 다 쓰러질 때까지 (한 대에 적어도 1 은 깎여 늘 끝남 — 5000 은 서버가 멈추지 않게 하는 안전선. 치유 펫 혼자여도 700 턴쯤)
  try { for (let round = 0; round < 5000 && alive(party).length && alive(foes).length; round++) {
    let order; if (!orders) order = roll(); else { order = [...later, ...[...party, ...foes].filter((x) => !later.includes(x))].filter((x) => x.hp > 0); later = roll(); }
    for (const [i, x] of order.entries()) {
      if (x.hp <= 0 || !alive(party).length || !alive(foes).length) continue;
      const isPet = party.includes(x); line = order.slice(i + 1);
      if (isPet && orders) { blocks.delete(x.key); braces.delete(x.key); for (const [k, w] of wraps) if (w.by === x.key) { if (w.rest) w.n = w.rest; else wraps.delete(k); } }
      if (stun.get(x.key) === 'charm') { stun.delete(x.key); dazed(x); continue; }
      if (stun.has(x.key)) { events.push({ a: x.key, t: x.key, skip: stun.get(x.key) }); stun.delete(x.key); if (!x.boss) iced.delete(x.key); continue; }
      if (isPet && food !== undefined && food <= 0) { events.push({ a: x.key, t: x.key, skip: 'hungry' }); continue; }
      const o = isPet && !auto ? choose(x) : null; if (!alive(foes).length) continue; if (isPet && food !== undefined) food = Math.max(0, food - eat);
      const at = events.length; act(x, isPet, o); if (isPet) rest(x); if (isPet && food !== undefined) events[at].food = food;
      if (x.boss && orders) { plan = [r(), r(), r()]; fooled = false; }
    }
  } } catch (e) { if (e !== HOLD) throw e; }
  return { win: alive(party).length > 0 && !alive(foes).length, wait, events, open, revived: !revive, rung: belled && !bell, food };

  function rest(x) { const s = orders && spell(x); if (s) rests.set(x.key, Math.max(0, (rests.get(x.key) ?? s.first - 1) - 1)); } // 한 차례가 지남
  function choose(x) { // ✋ 이 펫이 할 일. 고를 게 없으면 묻지 않음
    const b = lead(); if (!b) { if (know.aim && alive(foes).length > 1 && !alive(foes).some((f) => f.key === aimed)) aimed = ask({ kind: 'aim', who: x.key, foes: alive(foes).map((f) => f.key) })?.t ?? null; return null; }
    const skill = full(x) ? (is(x, 'dragon') ? 'breath' : 'foxfire') : undefined, cast = skill && !know.gift ? true : undefined, strike = (o) => (cast && o?.do === 'hit' ? { do: 'skill' } : o); // cast: 재주 부르기를 배우기 전엔 찬 차례의 때리기가 곧 재주 (배우면 아껴 뒀다 원할 때)
    for (;;) { // 농부의 한 수는 펫 차례를 쓰지 않으니, 쓰고 나면 같은 펫에게 다시 물음
      const acts = ['hit'], up = alive(party), n = care(x), heal = x.role === 'healer' ? { n, to: up.filter((p) => p.hp < p.max || stun.get(p.key) === 'cold').map((p) => p.key) } : undefined, farm = moves(up, b); if (heal?.to.length && know.heal) acts.push('heal'); if (heal && know.wrap) acts.push('wrap'); if (heal && know.share) acts.push('share');
      if (x.role === 'guard' && know.block) acts.push('block'); if (x.role === 'guard' && know.brace) acts.push('brace'); if (x.role === 'striker' && know.charge && !charged.has(x.key)) acts.push('charge'); if (x.role === 'nimble' && know.snipe) acts.push('snipe'); if (x.role === 'scout' && know.mark && !marked) acts.push('mark'); if (skill && know.gift) acts.push('skill');
      const own = x.role === 'healer' && !know.heal; if (acts.length < 2 && (own || !farm)) return own ? null : strike({ do: 'hit' }); // 아직 못 배운 일은 펫이 알아서
      const o = ask({ kind: 'turn', who: x.key, acts, skill, cast, heal, wrap: heal && { n: Math.round(n * ORDER.wrap), to: up.map((p) => p.key) }, share: heal && know.share ? Math.round(n * ORDER.share) : undefined, farm }); if (!FARM.includes(o?.do)) return strike(o);
      lend(o, x); if (auto || !alive(foes).length) return null;
    }
  }
  function moves(up, b) { // 지금 쓸 수 있는 농부의 한 수
    if (lent) return; const f = {}, can = (k) => know[k]; if (can('horn')) { const to = up.filter((p) => !stun.has(p.key)).map((p) => p.key); if (to.length) f.horn = { to }; } if (can('snack') && up.some((p) => p.hp < p.max)) f.snack = Object.fromEntries(up.map((p) => [p.key, Math.min(p.max - p.hp, Math.round(p.max * ORDER.snack))])); if (can('flag') && !fooled && !stun.has(b.key)) f.flag = true; return Object.keys(f).length ? f : undefined;
  }
  function lend(o, x) { // 🧑‍🌾 농부의 한 수 (이벤트의 a 는 'farmer' · farm: 무엇을)
    lent = true;
    if (o.do === 'snack') { const [first, ...rest] = alive(party).map((p) => { const h = Math.min(p.max - p.hp, Math.round(p.max * ORDER.snack)); p.hp += h; return { a: 'farmer', t: p.key, heal: h }; }); events.push({ ...first, farm: 'snack', gust: rest }); return; }
    if (o.do === 'flag') { fooled = true; events.push({ a: 'farmer', t: lead().key, farm: 'flag' }); return; }
    const p = party.find((q) => q.key === o.t), was = line; events.push({ a: 'farmer', t: p.key, farm: 'horn' }); if (food !== undefined && food <= 0) { events.push({ a: p.key, t: p.key, skip: 'hungry', extra: true }); return; } // 바로 한 번 더 (extra: 막아선 것·감싼 것은 그대로)
    line = [x, ...was]; const act1 = choose(p); line = was; if (!alive(foes).length) return; if (food !== undefined) food = Math.max(0, food - eat); const at = events.length; act(p, true, act1); rest(p); if (food !== undefined) events[at].food = food; for (const e of events.slice(at)) e.extra = true;
  }
  function care(x) { return Math.round((x.atk * 2.2 + 6) * (1 + boon('tend'))); } // 치유 펫이 한 번에 돌보는 양
  function foresee() { // 보스의 다음 공격: 누구를(t, all 이면 모두) 얼마나(to: 펫마다 [적으면, 많으면] — 감싼 만큼 빼고) · skip: 얼었거나 놀라서 쉼
    const b = lead(); if (!b) return undefined; if (stun.has(b.key)) return { skip: stun.get(b.key) }; if (fooled) return { fooled, to: {} };
    const n = (turns.get(b.key) || 0) + 1, H = HEART; let all = false, k = 1;
    if (b.seasons) { const was = b.season || 0; let q = Math.min(was + 1, Math.max(was, Math.min(3, Math.floor((1 - b.hp / (b.base || b.max)) * 4 + 1e-9)))); const again = q === 3 && (b.cold || 0) + 1 > H.winter; if (again) q = 0; all = (q === 2 && n % H.gustAEvery === 0) || (q === 3 && n % H.gustWEvery === 0); k = all ? (q === 2 ? H.gustA : H.gustW) : q === 1 ? (n % H.blowEvery === 0 ? H.blow : H.soft) : again ? H.rage : 1; }
    else if (b.skill === 'gust' && n % TRICKS.gust.every === 0) { all = true; k = TRICKS.gust.k; }
    const hurt = (p) => { const d = b.atk * k * (p.role === 'guard' ? 0.7 : 1) * (blocks.has(p.key) ? ORDER.block : 1) * huddle() * (1 - boon('hide')) * (warm('guard') ? 1 - WARM.guard : 1) * (weak.has(b.key) ? GIFT.alpaca : 1) * (shell.has(p.key) ? GIFT.turtle : 1), w = wraps.get(p.key)?.n || 0; return [0.85, 1.15].map((m) => Math.max(0, Math.round(d * m) - w)); };
    const t = all ? undefined : prey(b); return { all: all || undefined, t: t?.key, to: Object.fromEntries((all ? alive(party) : [t]).map((p) => [p.key, hurt(p)])) };
  }
  function huddle() { return alive(party).some((p) => braces.has(p.key)) ? ORDER.brace : 1; } // 다 같이 웅크린 동안 덜 아픈 만큼
  function prey(x) { // 적이 노릴 펫: 막아선 펫 → 앞줄의 수호(65%) → 그 줄의 아무나
    const block = alive(party).find((p) => blocks.has(p.key) && !stun.has(p.key)); if (block) return block;
    let i = 0; const dice = x.boss && plan ? () => plan[i++] : r, row = alive(party).filter((p) => !!p.front === (x.skill !== 'back')), pool = row.length ? row : alive(party), guards = pool.filter((p) => p.role === 'guard');
    return guards.length && dice() < 0.65 ? guards[Math.floor(dice() * guards.length)] : pool[Math.floor(dice() * pool.length)];
  }
  function tend(x, to) { combo = null; const h = Math.min(to.max - to.hp, care(x)), thaw = stun.get(to.key) === 'cold' && stun.delete(to.key); to.hp += h; events.push({ a: x.key, t: to.key, heal: h, thaw: thaw || undefined }); } // 언 친구는 돌보면 녹음

  function act(x, isPet, o) { // 한 차례 (o: 직접 고른 일)
    if (o) {
      const b = lead(), to = party.find((p) => p.key === o.t); if (['wrap', 'share', 'block', 'brace', 'charge', 'mark'].includes(o.do)) combo = null; // 때리지 않으면 몰아치기가 끊김
      if (o.do === 'heal') tend(x, to); else if (o.do === 'wrap') { const n = Math.round(care(x) * ORDER.wrap); const w = wraps.get(to.key); wraps.set(to.key, { by: x.key, n: Math.max(n, w?.n || 0), rest: w?.rest }); events.push({ a: x.key, t: to.key, wrap: n }); }
      else if (o.do === 'share') { const n = Math.round(care(x) * ORDER.share); for (const p of alive(party)) { const w = wraps.get(p.key); wraps.set(p.key, { by: x.key, n: Math.max(n, w?.n || 0), rest: Math.max(n, w?.rest || 0) }); } events.push({ a: x.key, t: x.key, share: n }); }
      else if (o.do === 'block') { blocks.add(x.key); events.push({ a: x.key, t: x.key, block: true }); } else if (o.do === 'brace') { braces.add(x.key); events.push({ a: x.key, t: x.key, brace: true }); } else if (o.do === 'charge') { charged.add(x.key); events.push({ a: x.key, t: x.key, charge: true }); } else if (o.do === 'mark') { marked = b.key; events.push({ a: x.key, t: b.key, mark: true }); } else if (o.do === 'snipe') hit(x, b, true, ORDER.snipe.k, [], true); else if (o.do === 'skill') (is(x, 'dragon') ? breath(x) : foxfire(x, b)); else hit(x, b, true);
      return;
    }
    if (isPet && x.role === 'healer') {
      const low = alive(party).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
      const cold = low.hp / low.max < 0.6 ? null : alive(party).find((p) => stun.get(p.key) === 'cold'), to = cold || low;
      if (cold || low.hp / low.max < 0.6) return tend(x, to);
    }
    let t;
    if (isPet && is(x, 'dragon') && due(x)) return breath(x);
    if (isPet && is(x, 'gumiho') && due(x)) { const f = alive(foes).filter((q) => !q.boss && !stun.has(q.key)).sort((a, b) => b.atk - a.atk)[0], b = alive(foes).find((q) => q.boss); if (f) return lure(x, f); if (b) return foxfire(x, b); }
    if (isPet) {
      const fs = alive(foes);
      t = fs.find((f) => f.key === aimed) || (is(x, 'penguin') ? fs.sort((a, b) => a.hp - b.hp)[0] : x.role === 'striker' ? fs.sort((a, b) => b.hp - a.hp)[0] : fs[Math.floor(r() * fs.length)]);
      const man = x.role !== 'nimble' && fs.find((f) => f.skill === 'cover' && f !== t); if (man && r() < TRICKS.cover.p) { hit(x, man, true, TRICKS.cover.k, [{ k: man.key, id: 'cover', t: man.key, from: t.key }]); return; }
    } else if (x.seasons) return guardian(x);
    else if (x.skill === 'gust' && turns.set(x.key, (turns.get(x.key) || 0) + 1).get(x.key) % TRICKS.gust.every === 0) return gust(x);
    else t = prey(x);
    const ko = hit(x, t, isPet);
    if (ko && isPet && is(x, 'penguin') && alive(foes).length) { events.at(-1).fx = [{ k: x.key, id: 'penguin', t: x.key }]; hit(x, alive(foes).sort((a, b) => a.hp - b.hp)[0], true, GIFT.penguin); } // 한 차례에 한 번만 더
  }

  function breath(x) { // 서리 브레스: 눈보라처럼 한 차례의 일이라 이벤트 하나로 (breath: 화면이 뿜는 동작을 고름)
    rests.set(x.key, BREATH.every); const at = events.length, fs = alive(foes); for (const f of fs) hit(x, f, true, fs.length > 1 ? BREATH.k : BREATH.solo);
    for (const ev of events.slice(at)) { const f = fs.find((q) => q.key === ev.t); if (ev.miss || !(f?.hp > 0) || (!f.boss && (stun.has(f.key) || r() >= BREATH.ice))) continue; if (!f.boss) stun.set(f.key, 'cold'); iced.add(f.key); (ev.fx ||= []).push({ k: x.key, id: 'dragon', t: f.key }); }
    const [first, ...rest] = events.splice(at); events.push({ ...first, gust: rest, breath: true });
  }
  function lure(x, f) { rests.set(x.key, CHARM.every); stun.set(f.key, 'charm'); events.push({ a: x.key, t: f.key, lure: true }); } // 구미호가 여우구슬을 흔들어 홀림 (lure: 화면이 고르는 동작)
  function foxfire(x, b) { rests.set(x.key, CHARM.every); const at = events.length; hit(x, b, true, CHARM.fire); events[at].fire = true; } // 보스에겐 홀림이 안 통해 여우불을 던짐
  function dazed(x) { // 홀린 적의 차례: 곁의 제 편을 때림. 혼자면 멍하니 서 있음
    const pals = alive(foes).filter((f) => f !== x), t = pals[Math.floor(r() * pals.length)]; if (!t) { events.push({ a: x.key, t: x.key, skip: 'charm' }); return; }
    const dmg = Math.max(1, Math.round(x.atk * CHARM.k * (0.85 + r() * 0.3))), fx = []; t.hp = Math.max(0, t.hp - dmg); if (t.hp === 0) burst(t, fx);
    events.push({ a: x.key, t: t.key, dmg, charm: true, ko: t.hp === 0 || undefined, fx: fx.length ? fx : undefined });
  }
  function burst(t, fx) { // 쓰러지며 갈라지는 적 (눈뭉치)
    if (t.skill !== 'split') return; const S = TRICKS.split, kids = Array.from({ length: S.n }, (_, i) => { const hp = Math.max(1, Math.round(t.max * S.hp)); return { ...t, skill: undefined, elite: undefined, key: `${t.key}${'ab'[i]}`, from: t.key, hp, max: hp, atk: Math.max(1, Math.round(t.atk * S.atk)), small: (t.small || 1) * S.small }; }); foes.push(...kids); fx.push({ k: t.key, id: 'split', t: t.key, kids: kids.map((q) => ({ ...q })) });
  }
  function sweep(x, k) { const at = events.length; for (const p of alive(party)) hit(x, p, false, k); const [first, ...rest] = events.splice(at); events.push({ ...first, gust: rest }); } // 모두를 한 번에 (한 차례의 일이라 이벤트 하나로)
  function guardian(x) { // 🌳 숲의 해치. 이벤트에 season: 지금 계절 · turned: 막 바뀜 · blow: 천둥 발구르기
    const H = HEART, at = events.length, n = turns.set(x.key, (turns.get(x.key) || 0) + 1).get(x.key), was = x.season || 0, up = Math.min(3, Math.floor((1 - x.hp / (x.base || x.max)) * 4 + 1e-9)); let again = 0;
    let q = Math.min(was + 1, Math.max(was, up)); // 한 번에 크게 깎여도 계절은 하나씩
    if (q === 3 && (x.cold = (x.cold || 0) + 1) > H.winter) { q = x.cold = x.buds = 0; const hp = Math.min(x.max, x.hp + Math.round(x.max * H.again)); again = hp - x.hp; x.hp = x.base = hp; x.atk = Math.round(x.atk * H.rage); }
    x.season = q; const blow = q === 1 && n % H.blowEvery === 0;
    if (q === 2 && n % H.gustAEvery === 0) sweep(x, H.gustA); else if (q === 3 && n % H.gustWEvery === 0) sweep(x, H.gustW); else hit(x, prey(x), false, q === 1 ? (blow ? H.blow : H.soft) : 1);
    const ev = events[at], add = (id, t, more) => (ev.fx ||= []).push({ k: x.key, id, t, ...more }); ev.season = q; if (q !== was) ev.turned = true; if (blow) ev.blow = true; if (again) ev.again = again;
    if (q === 0 && !again && (x.buds = (x.buds || 0) + 1) <= H.buds && x.hp > 0) { const h = Math.min((x.base || x.max) - x.hp, Math.round(x.max * H.heal)); if (h > 0) { x.hp += h; add('bud', x.key, { heal: h }); } }
    if (q === 3 && !fooled) { const p = alive(party).filter((c) => canFreeze(c)); if (p.length) freeze(x, p[Math.floor(r() * p.length)], (ev.fx ||= [])); }
  }
  function gust(x) { // 눈보라: 모두를 한 번에 때리고 하나를 얼림
    sweep(x, TRICKS.gust.k);
    const p = alive(party).filter((q) => canFreeze(q)); if (p.length && !fooled) freeze(x, p[Math.floor(r() * p.length)], (events.at(-1).fx ||= []));
  }
  function canFreeze(p) { return !stun.has(p.key) && !COLDPROOF.includes(speciesOf(p.pet)); }
  function freeze(x, p, fx) { stun.set(p.key, 'cold'); fx.push({ k: x.key, id: 'freeze', t: p.key }); }
  function hit(x, t, isPet, k = 1, was = [], snipe = false) { // 한 대. 쓰러뜨렸으면 true · was: 맞기 전에 일어난 재주
    const sure = isPet && marked === t.key, lost = !isPet && fooled && !!x.boss, miss = lost || r() < (sure ? 0 : snipe ? 1 - ORDER.snipe.p : Math.max(0.03, Math.min(0.3, (t.agi - x.agi) / 120 + 0.06)) + (is(t, 'tit') ? GIFT.tit : 0) + (!isPet && warm('scout') ? WARM.scout : 0));
    if (miss) { events.push({ a: x.key, t: t.key, miss: true, fooled: lost || undefined, snipe: snipe || undefined, fx: was.length ? was : undefined }); return false; }
    const fx = [...was], trick = (id, f, to, more) => fx.push({ k: f.key, id, t: to.key, ...more }), gift = (p, to, more) => fx.push({ k: p.key, id: speciesOf(p.pet), t: to.key, ...more });
    const keen = isPet && warm('nimble') ? WARM.nimble : 0; let crit = isPet && (x.role === 'nimble' || keen > 0) && r() < (x.role !== 'nimble' ? 0 : is(x, 'cat') ? GIFT.cat : 0.28) + keen; if (crit && t.skill === 'soft') { crit = false; trick('soft', t, t); }
    let dmg = x.atk * (0.85 + r() * 0.3) * (crit && !snipe ? 1.8 : 1) * k; const burstUp = isPet && charged.delete(x.key), run = isPet && orders && !auto && know.chain ? (combo?.t === t.key ? combo.n : 0) : 0;
    if (sure) { dmg *= ORDER.mark; marked = null; } if (burstUp) dmg *= ORDER.charge; if (run) dmg *= 1 + ORDER.chain.step * Math.min(run, ORDER.chain.max); if (isPet && orders) combo = { t: t.key, n: run + 1 };
    if (!isPet && t.role === 'guard') dmg *= 0.7; if (blocks.has(t.key)) dmg *= ORDER.block; if (!isPet) dmg *= huddle(); if (orders) dmg *= isPet ? 1 + boon('atk') : 1 - boon('hide');
    if (isPet && t.armor && x.role !== 'striker') dmg *= 0.75;
    if (isPet && alive(party).some((p) => is(p, 'parrot'))) dmg *= GIFT.parrot;
    if (isPet && warm('striker')) dmg *= 1 + WARM.striker; if (!isPet && warm('guard')) dmg *= 1 - WARM.guard;
    if (is(x, 'bear') && x.hp < x.max * GIFT.bearAt) { dmg *= GIFT.bear; gift(x, x); }
    const veil = isPet && t.seasons && t.season === 2 && x.role !== 'nimble' && x.role !== 'scout'; if (veil) dmg *= 1 - HEART.veil; // 🍂 낙엽에 가려 빗맞음
    if (weak.has(x.key)) dmg *= GIFT.alpaca;
    if (isPet && sneezy.delete(x.key)) dmg *= TRICKS.sneeze.k;
    if (isPet && iced.delete(t.key)) { dmg *= BREATH.crack; trick('crack', t, t); }
    if (shell.delete(t.key)) { dmg *= GIFT.turtle; gift(t, t); }
    dmg = Math.max(1, Math.round(dmg)); const wrap = wraps.get(t.key), soak = wrap ? Math.min(wrap.n, dmg) : 0; if (soak) { dmg -= soak; wrap.n -= soak; if (wrap.rest) wrap.rest = Math.min(wrap.rest, wrap.n); if (!wrap.n) wraps.delete(t.key); } // 🫧 감싼 만큼 덜 아픔
    const tail = !isPet && saves > 0 && dmg >= t.hp && !is(t, 'gumiho') && alive(party).find((p) => is(p, 'gumiho') && !stun.has(p.key));
    if (tail) { saves--; gift(tail, tail); events.push({ a: x.key, t: tail.key, dmg: 0, save: t.key, fx }); return false; } // 구미호가 뛰어들어 꼬리로 다 막음
    t.hp = Math.max(0, t.hp - dmg);
    const ev = { a: x.key, t: t.key, dmg, crit: crit || snipe || undefined, ko: t.hp === 0 || undefined }; if (snipe) ev.snipe = true; if (sure) ev.sure = true; if (burstUp) ev.burst = true; if (run) ev.chain = run; if (soak) ev.soak = soak; if (veil) ev.veil = true; events.push(ev);
    if (x.skill === 'drain' && x.hp > 0 && x.hp < x.max) { const h = Math.min(x.max - x.hp, Math.max(1, Math.round(dmg * TRICKS.drain.k))); x.hp += h; trick('drain', x, x, { heal: h }); }
    if (x.skill === 'sneeze' && t.hp > 0 && !sneezy.has(t.key) && r() < TRICKS.sneeze.p) { sneezy.add(t.key); trick('sneeze', x, t); }
    if (x.skill === 'freeze' && t.hp > 0 && canFreeze(t) && r() < TRICKS.freeze.p) freeze(x, t, fx);
    if (t.hp === 0) burst(t, fx);
    if (is(x, 'polarbear') && t.hp > 0 && !stun.has(t.key) && r() < (t.boss ? GIFT.polarbearBoss : GIFT.polarbear)) { stun.set(t.key, 'cold'); gift(x, t); }
    if (is(x, 'alpaca') && t.hp > 0 && !weak.has(t.key)) { weak.add(t.key); gift(x, t); }
    if (is(x, 'panda') && x.hp < x.max) { const h = Math.min(x.max - x.hp, Math.round(x.max * GIFT.panda)); x.hp += h; gift(x, x, { heal: h }); }
    if (is(x, 'capybara') && warm('healer')) for (const p of alive(party)) if (p.hp < p.max) { const h = Math.min(p.max - p.hp, Math.max(1, Math.round(p.max * WARM.healer))); p.hp += h; gift(x, p, { heal: h }); } // 때릴 때마다 모두 조금씩
    if (!isPet && blocks.has(t.key) && know.riposte && t.hp > 0 && x.hp > 0) { const d = Math.max(1, Math.round(t.atk * ORDER.riposte * (0.85 + r() * 0.3) * (1 + boon('atk')))); x.hp = Math.max(0, x.hp - d); trick('riposte', t, x, { dmg: d, ko: x.hp === 0 || undefined }); } // 막아서다 맞으면 바로 되돌려줌
    if (is(t, 'hedgehog')) { const d = Math.max(1, Math.round(dmg * GIFT.hedgehog)); x.hp = Math.max(0, x.hp - d); gift(t, x, { dmg: d, ko: x.hp === 0 || undefined }); }
    const stag = !isPet && t.hp === 0 && revive && alive(party).find((p) => is(p, 'stag')); if (stag) { revive = false; t.hp = Math.round(t.max * GIFT.stag); gift(stag, t, { heal: t.hp, up: true }); }
    if (!isPet && t.hp === 0 && bell) { bell = false; t.hp = Math.max(1, Math.round(t.max * EXP_BELL.hp)); trick('bell', t, t, { heal: t.hp, up: true }); } // 수사슴이 먼저, 그다음이 방울
    if (fx.length) ev.fx = fx;
    return t.hp === 0;
  }
}
