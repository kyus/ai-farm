// 오늘의 한 일 · 업적
// - 하루 기록: 날이 바뀔 때 누적값(lifetime)을 찍어 두고, 오늘 = 지금 누적 − 아침 누적. 지난 날은 days 에 30일까지
// - 업적: 누적값·농장 상태로 진행도를 재고, 목표에 닿으면 해금 + 보상
import { CONSTELLATIONS } from '../public/stars.js';
import { FISH_KINDS } from '../public/fish.js';

// 하루 기록에 쓰는 누적값 (lifetime 의 키)
export const DAY_KEYS = ['messages', 'tokens', 'commits', 'pushes', 'testsPassed', 'testsFailed', 'browserChecks', 'codexMessages', 'codexTokens', 'workSec', 'harvests', 'coins', 'orders', 'pats'];
export const DAYS_KEPT = 30;

// 이 컴퓨터 시간대 기준 날짜 'YYYY-MM-DD'
export function localDay(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const snapshot = (lifetime) => Object.fromEntries(DAY_KEYS.map((k) => [k, lifetime[k] || 0]));
export const dayDelta = (lifetime, start) => Object.fromEntries(DAY_KEYS.map((k) => [k, Math.max(0, (lifetime[k] || 0) - (start[k] || 0))]));

// 연속으로 Claude 와 일한 날 수 (오늘 포함, 오늘 아직 안 했으면 어제까지)
export function streak(days, todayDay, todayMessages) {
  const worked = new Set(days.filter((d) => d.messages > 0).map((d) => d.day));
  if (todayMessages > 0) worked.add(todayDay);
  let n = 0;
  const t = new Date(`${todayDay}T12:00:00`);
  if (!worked.has(todayDay)) t.setDate(t.getDate() - 1);
  while (worked.has(localDay(t.getTime()))) { n++; t.setDate(t.getDate() - 1); }
  return n;
}

// 업적: value(g) 가 goal 에 닿으면 해금. reward: { coins, fert }
const L = (k) => (g) => g.state.lifetime[k] || 0;
// 🔭 별자리: 다 켠 별자리 수 (계절 하나만 / 사계절 모두)
const starDone = (g, season) => (season ? CONSTELLATIONS[season] : Object.values(CONSTELLATIONS).flat()).filter((c) => (g.state.stars?.got?.[c.id] || 0) >= c.pts.length).length;
export const ACHIEVEMENTS = [
  // Claude 와 일하기
  { id: 'first-chat', icon: '💬', name: '첫 인사', desc: 'Claude 와 대화 1번', value: L('messages'), goal: 1, reward: { coins: 100 } },
  { id: 'chat-1k', icon: '🗨️', name: '수다쟁이 농부', desc: 'Claude 와 대화 1,000번', value: L('messages'), goal: 1000, reward: { coins: 20000 } },
  { id: 'token-1m', icon: '🔤', name: '백만 글자', desc: '토큰 100만 개', value: L('tokens'), goal: 1e6, reward: { coins: 2000 } },
  { id: 'token-100m', icon: '📚', name: '도서관 한 채', desc: '토큰 1억 개', value: L('tokens'), goal: 1e8, reward: { coins: 50000, fert: 50 } },
  { id: 'first-commit', icon: '🎉', name: '첫 커밋', desc: 'Claude 가 커밋 1번', value: L('commits'), goal: 1, reward: { coins: 300 } },
  { id: 'commit-100', icon: '🏗️', name: '꾸준한 일꾼', desc: '커밋 100번', value: L('commits'), goal: 100, reward: { coins: 30000 } },
  { id: 'first-push', icon: '🚀', name: '세상 밖으로', desc: '푸시 1번', value: L('pushes'), goal: 1, reward: { coins: 500 } },
  { id: 'push-50', icon: '🛰️', name: '배달의 달인', desc: '푸시 50번', value: L('pushes'), goal: 50, reward: { coins: 30000 } },
  { id: 'test-50', icon: '✅', name: '초록불 50개', desc: '테스트 통과 50번', value: L('testsPassed'), goal: 50, reward: { coins: 5000, fert: 10 } },
  { id: 'test-fail-10', icon: '🌧️', name: '실패는 거름', desc: '테스트 실패 10번 (괜찮아요, 다 거름이 돼요)', value: L('testsFailed'), goal: 10, reward: { fert: 20 } },
  { id: 'crew-3', icon: '👨‍🌾', name: '북적이는 농장', desc: '일꾼 3명이 동시에 일하기', value: L('maxCrew'), goal: 3, reward: { coins: 3000 } },
  { id: 'work-10h', icon: '⏱️', name: '열 시간 노동', desc: '일꾼이 일한 시간 모두 10시간', value: L('workSec'), goal: 36000, reward: { coins: 10000 }, unit: 'h' },
  { id: 'night-owl', icon: '🦉', name: '올빼미 농부', desc: '자정~새벽 5시에 Claude 와 일하기', value: L('nightSec'), goal: 60, reward: { coins: 1000 }, unit: 'once' },
  { id: 'streak-7', icon: '📅', name: '일주일 개근', desc: '7일 연속 Claude 와 일하기', value: (g) => g.streak, goal: 7, reward: { coins: 15000, fert: 20 } },
  // 농사
  { id: 'first-harvest', icon: '🌱', name: '첫 수확', desc: '작물 1번 수확', value: L('harvests'), goal: 1, reward: { coins: 50 } },
  { id: 'harvest-100', icon: '🧺', name: '바구니 가득', desc: '수확 100번', value: L('harvests'), goal: 100, reward: { coins: 2000 } },
  { id: 'harvest-1k', icon: '🌾', name: '들판의 주인', desc: '수확 1,000번', value: L('harvests'), goal: 1000, reward: { coins: 20000, fert: 20 } },
  { id: 'harvest-10k', icon: '🏆', name: '전설의 농부', desc: '수확 10,000번', value: L('harvests'), goal: 10000, reward: { coins: 200000, fert: 100 } },
  { id: 'coins-100k', icon: '🪙', name: '부농의 꿈', desc: '모두 10만 코인 벌기', value: L('coins'), goal: 1e5, reward: { fert: 10 } },
  { id: 'coins-1m', icon: '💰', name: '백만장자', desc: '모두 100만 코인 벌기', value: L('coins'), goal: 1e6, reward: { fert: 30 } },
  { id: 'coins-10m', icon: '👑', name: '농장 재벌', desc: '모두 1,000만 코인 벌기', value: L('coins'), goal: 1e7, reward: { fert: 100 } },
  { id: 'order-1', icon: '📋', name: '첫 납품', desc: '주문 1번 납품', value: L('orders'), goal: 1, reward: { coins: 500 } },
  { id: 'order-25', icon: '🤝', name: '마을의 단골집', desc: '주문 25번 납품', value: L('orders'), goal: 25, reward: { coins: 25000, fert: 20 } },
  // 농장 가꾸기
  { id: 'pat-50', icon: '🐾', name: '쓰담쓰담', desc: '반려동물 쓰다듬기 50번', value: L('pats'), goal: 50, reward: { coins: 2000 } },
  { id: 'pet-best', icon: '💕', name: '단짝', desc: '반려동물 하트 5개 채우기', value: (g) => g.bestHearts, goal: 5, reward: { coins: 5000 } },
  // 펫 도감: 한 번이라도 데려온 동물 종류 수 (petsSeen). 다 모으기는 가게 9종 + 떠돌이 상인 전용 11종 = 20종 (test 에서 DECOR 와 맞춤)
  { id: 'pets-5', icon: '🐾', name: '동물 친구들', desc: '반려동물 5종 데려오기 (펫 도감)', value: (g) => Object.keys(g.state.petsSeen || {}).length, goal: 5, reward: { coins: 8000 } },
  { id: 'pets-all', icon: '📖', name: '펫 도감 완성', desc: '반려동물 28종 모두 데려오기 (펫 도감)', value: (g) => Object.keys(g.state.petsSeen || {}).length, goal: 28, reward: { coins: 100000, fert: 50 } },
  { id: 'tree-guardians', icon: '🌳', name: '세계수의 수호자', desc: '세계수 카드로 전설 4종 모두 모으기 (은빛 수사슴·세계수 부엉이·이슬 샘·세계수 묘목)', value: (g) => (g.state.treeCard?.pets || []).length + (g.state.treeCard?.items || []).length, goal: 4, reward: { coins: 10_000_000, fert: 300 } },
  { id: 'landmarks-all', icon: '🏛️', name: '명소 수집가', desc: '랜드마크 3곳 모두 놓기 (등대·열기구 정류장·세계수)', value: (g) => new Set(g.state.decor.filter((d) => ['lighthouse', 'balloon-port', 'world-tree'].includes(d.id)).map((d) => d.id)).size, goal: 3, reward: { coins: 5_000_000, fert: 200 } },
  { id: 'decor-30', icon: '🏡', name: '꾸미기 장인', desc: '장식 30개 놓기', value: (g) => g.state.decor.length, goal: 30, reward: { coins: 5000 } },
  // 🏘️ 마을 이웃 (농장 열어 두기 · 구경 · 방명록)
  { id: 'guest-1', icon: '📮', name: '첫 손님', desc: '방명록에 첫 글 받기', value: (g) => g.state.village?.guests || 0, goal: 1, reward: { coins: 1000 } },
  { id: 'guest-10', icon: '🏡', name: '동네 사랑방', desc: '방명록 글 10개 받기', value: (g) => g.state.village?.guests || 0, goal: 10, reward: { coins: 10000, fert: 10 } },
  { id: 'visit-3', icon: '🧭', name: '마실 다니기', desc: '이웃 농장 3곳 구경하기', value: (g) => Object.keys(g.state.village?.visited || {}).length, goal: 3, reward: { coins: 5000 } },
  // 🔭 별 관측소 · 별자리 도감
  { id: 'star-1', icon: '🌟', name: '첫 별자리', desc: '별자리 하나 완성하기 (별 관측소)', value: (g) => starDone(g), goal: 1, reward: { coins: 1_000_000 } },
  { id: 'star-season', icon: '🔭', name: '계절의 밤하늘', desc: '한 계절의 별자리 8개 모두 완성하기', value: (g) => Math.max(...Object.keys(CONSTELLATIONS).map((x) => starDone(g, x))), goal: 8, reward: { coins: 20_000_000, fert: 200 } },
  { id: 'star-all', icon: '🌌', name: '별자리 박사', desc: '사계절 별자리 32개 모두 완성하기', value: (g) => starDone(g), goal: 32, reward: { coins: 100_000_000, fert: 500 } },
  // 겨울
  { id: 'snowman-1', icon: '⛄', name: '첫 눈사람', desc: '겨울에 눈사람 만들기', value: (g) => Object.keys(g.state.snowmenSeen || {}).length, goal: 1, reward: { coins: 500 } },
  { id: 'fish-all', icon: '🎣', name: '얼음 낚시 명인', desc: '물고기 도감 8칸 채우기 (낡은 장화 같은 잡동사니도 한 칸)', value: (g) => Object.keys(g.state.fishSeen || {}).length, goal: 8, reward: { coins: 20000, fert: 20 } },
  { id: 'fish-dex', icon: '🐟', name: '전설의 강태공', desc: '물고기 도감 16칸 채우기 (밤·아침·저녁·함박눈에만 나오는 것도)', value: (g) => Object.keys(g.state.fishSeen || {}).length, goal: 16, reward: { coins: 60000, fert: 40 } },
  { id: 'fish-master', icon: '👑', name: '얼음 낚시의 전설', desc: '물고기 도감 모두 채우기 (전설·잡동사니까지 한 칸도 빠짐없이)', value: (g) => FISH_KINDS.filter((k) => g.state.fishSeen?.[k.id]).length, goal: FISH_KINDS.length, reward: { coins: 150000, fert: 80 } },
  { id: 'snowman-all', icon: '☃️', name: '눈사람 수집가', desc: '눈사람 8종 모두 만들기 (눈사람 도감)', value: (g) => Object.keys(g.state.snowmenSeen || {}).length, goal: 8, reward: { coins: 20000, fert: 20 } },
];

export function rewardText(r = {}) {
  return [r.coins && `🪙${r.coins.toLocaleString()}`, r.fert && `🧪${r.fert}`].filter(Boolean).join(' ');
}
