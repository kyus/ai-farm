// 🐟 얼음 낚시 물고기 도감 — 서버(src/game.js)와 화면(scene.js · diary.js)이 같이 씀.
// 낚시터에서 낚아 올리는 순간 화면이 rollFish 로 종류를 뽑고, 그 그림(ice-fish-<id>, 빙어는 ice-fish)으로 매달아 양동이로 던짐.
// 양동이에 들어간 것만 서버에 알려 도감에 적음 (고양이가 가로챈 건 빼고). w: 뽑힐 무게 (합 100 = %)
// size: 그림 px (왼쪽을 봄, 기준점은 가운데) · dw: 화면에 그리는 폭 (빙어 7)
// steal: 근처 고양이가 날아가는 물고기를 가로챌 수 있나 — 귀함·전설은 못 채 감 (애써 낚은 게 아깝지 않게), 장화는 고양이도 안 먹음
export const FISH_KINDS = [
  { id: 'smelt', name: '빙어', rarity: 'common', w: 34, steal: true, art: 'ice-fish', size: [200, 115], dw: 7 },
  { id: 'crucian', name: '붕어', rarity: 'common', w: 26, steal: true, size: [200, 135], dw: 7 },
  { id: 'trout', name: '송어', rarity: 'uncommon', w: 12, steal: true, size: [200, 84], dw: 8 },
  { id: 'masu', name: '산천어', rarity: 'uncommon', w: 10, steal: true, size: [200, 82], dw: 8 },
  { id: 'rainbow', name: '무지개송어', rarity: 'rare', w: 5, size: [200, 88], dw: 8.5 },
  { id: 'catfish', name: '메기', rarity: 'rare', w: 4, size: [200, 81], dw: 8.5 },
  { id: 'golden-carp', name: '황금 잉어', rarity: 'legend', w: 1, size: [200, 128], dw: 8.5 },
  { id: 'boot', name: '낡은 장화', rarity: 'junk', w: 8, size: [200, 122], dw: 7 },
  // 0.10.0 추가 종류 — when: 그때만 낚임 (night 밤 · morning 아침 · evening 저녁 · snow 함박눈). 조건 없는 건 늘 낚임
  { id: 'mandarin', name: '쏘가리', rarity: 'rare', w: 6, when: 'night', size: [200, 126], dw: 7.5 },
  { id: 'eel', name: '뱀장어', rarity: 'uncommon', w: 8, when: 'night', steal: true, size: [200, 87], dw: 9 },
  { id: 'chub', name: '피라미', rarity: 'common', w: 14, when: 'morning', steal: true, size: [200, 96], dw: 6.5 },
  { id: 'ayu', name: '은어', rarity: 'uncommon', w: 10, when: 'snow', steal: true, size: [200, 86], dw: 7.5 },
  { id: 'shrimp', name: '민물새우', rarity: 'common', w: 8, steal: true, size: [200, 152], dw: 5.5 },
  { id: 'snail', name: '다슬기', rarity: 'junk', w: 6, size: [200, 176], dw: 4.5 },
  { id: 'sturgeon', name: '철갑상어', rarity: 'legend', w: 1, size: [200, 67], dw: 10 },
  { id: 'tin-can', name: '동전 든 깡통', rarity: 'junk', w: 4, coins: 1000, size: [200, 157], dw: 6 },
  { id: 'snakehead', name: '가물치', rarity: 'rare', w: 5, when: 'night', size: [200, 77], dw: 9 },
  { id: 'aucha', name: '꺽지', rarity: 'uncommon', w: 8, when: 'evening', steal: true, size: [200, 131], dw: 7.5 },
  { id: 'minnow', name: '버들치', rarity: 'common', w: 12, when: 'morning', steal: true, size: [200, 86], dw: 6 },
  { id: 'goby', name: '모래무지', rarity: 'common', w: 10, steal: true, size: [200, 62], dw: 7 },
  { id: 'bitterling', name: '납자루', rarity: 'uncommon', w: 7, steal: true, size: [200, 125], dw: 6 },
  { id: 'loach', name: '미꾸라지', rarity: 'common', w: 10, steal: true, size: [200, 61], dw: 7 },
  { id: 'lenok', name: '열목어', rarity: 'rare', w: 5, when: 'snow', size: [200, 88], dw: 8 },
  { id: 'golden-mandarin', name: '황쏘가리', rarity: 'legend', w: 1, when: 'night', size: [200, 125], dw: 8 },
  { id: 'carp', name: '잉어', rarity: 'common', w: 10, steal: true, size: [200, 123], dw: 8 },
  { id: 'salmon', name: '연어', rarity: 'uncommon', w: 7, steal: true, size: [200, 83], dw: 9 },
  { id: 'bluegill', name: '블루길', rarity: 'common', w: 10, steal: true, size: [200, 143], dw: 6.5 },
  { id: 'bass', name: '배스', rarity: 'uncommon', w: 7, steal: true, size: [200, 107], dw: 8 },
  { id: 'ricefish', name: '송사리', rarity: 'common', w: 10, when: 'morning', steal: true, size: [200, 83], dw: 4.5 },
  { id: 'sculpin', name: '둑중개', rarity: 'rare', w: 5, when: 'snow', size: [200, 101], dw: 6.5 },
  { id: 'crystal-smelt', name: '수정 빙어', rarity: 'legend', w: 1, when: 'snow', size: [200, 99], dw: 7 },
  { id: 'softshell', name: '자라', rarity: 'rare', w: 4, size: [200, 110], dw: 7 },
  { id: 'crayfish', name: '가재', rarity: 'uncommon', w: 7, when: 'evening', size: [200, 159], dw: 6 },
  { id: 'crab', name: '참게', rarity: 'uncommon', w: 6, size: [200, 131], dw: 6 },
  { id: 'beetle', name: '물방개', rarity: 'common', w: 8, size: [200, 150], dw: 4.5 },
  { id: 'frog', name: '겨울잠 개구리', rarity: 'uncommon', w: 5, size: [200, 133], dw: 5.5 },
  { id: 'bottle', name: '병 속 편지', rarity: 'junk', w: 5, size: [200, 114], dw: 6.5 },
  { id: 'mitten', name: '잃어버린 벙어리장갑', rarity: 'junk', w: 6, size: [200, 146], dw: 5.5 },
  { id: 'umbrella', name: '낡은 우산', rarity: 'junk', w: 5, size: [200, 96], dw: 8 },
  { id: 'chest', name: '작은 보물 상자', rarity: 'legend', w: 1, coins: 10000, size: [200, 196], dw: 6.5 },
].map((k) => ({ ...k, art: k.art || `ice-fish-${k.id}` }));
// 🐟 펫 먹이통에 들어가는 것: 잡동사니와 물고기 아닌 것은 빼고 (수달·펭귄의 특훈 먹이 — expedition.js EXP_FOOD)
export const FISH_FOOD = new Set(FISH_KINDS.filter((k) => k.rarity !== 'junk' && !['chest', 'beetle', 'softshell', 'frog'].includes(k.id)).map((k) => k.id));
export const FISH_BY_ID = Object.fromEntries(FISH_KINDS.map((k) => [k.id, k]));
// 조건부 물고기 때 (화면 시계 기준): 밤 19시~5시 · 아침 5시~9시 · 저녁 17시~19시 · 함박눈은 겨울에 비 오는 날
export const FISH_WHEN = { night: '🌙 밤에만', morning: '🌅 아침에만', evening: '🌆 저녁에만', snow: '❄️ 함박눈 올 때만' };
export const fishWhen = (hour, snowing) => ({ night: hour >= 19 || hour < 5, morning: hour >= 5 && hour < 9, evening: hour >= 17 && hour < 19, snow: !!snowing });
// r: 0 이상 1 미만 (시험에서 고정) · now: fishWhen 결과 (지금 낚일 수 있는 조건부 물고기)
// now.lake: 🏞️ 개척지 호수 위 낚시터 — 귀함·전설이 두 배로 잘 낚임
export const LAKE_RARE = 2;
export function rollFish(r = Math.random(), now = {}) {
  const pool = FISH_KINDS.filter((k) => !k.when || now[k.when]);
  const w = (k) => k.w * (now.lake && (k.rarity === 'rare' || k.rarity === 'legend') ? LAKE_RARE : 1);
  let x = r * pool.reduce((a, k) => a + w(k), 0);
  for (const k of pool) if ((x -= w(k)) < 0) return k;
  return pool[0];
}
// 희귀도 이름표 (도감·알림)
export const FISH_RARITY = { common: '흔함', uncommon: '보통', rare: '귀함', legend: '전설', junk: '잡동사니' };
