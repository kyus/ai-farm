// 🧺 벼룩시장 돗자리: 안 쓰는 물건을 올려 두면 이웃이 제 물건과 바꿔 감. 서버(src/game.js)와 화면이 같이 씀
// 깜짝 요소: 누가 무엇을 좋아하는지 · 보따리에 무엇이 들었는지는 풀기 전엔 화면에 보내지 않음 (몰라도 손해는 없음)
export const FLEA = {
  id: 'flea-mat',
  // 🧵 크기. cost 코인을 내면 천 조각을 더 이어 붙여 다음 크기로. slots: 올릴 수 있는 물건 · come: 한 번에 오는 손님
  sizes: [{ id: 'flea-mat', foot: 2, slots: 3, come: 1, cost: 0 }, { id: 'flea-mat-2', foot: 3, slots: 6, come: 2, cost: 100_000_000 }, { id: 'flea-mat-3', foot: 4, slots: 9, come: 3, cost: 500_000_000 }],
  call: 5, // 내놓을 수 있는 물건이 이만큼 쌓이면 나루가 돗자리를 들고 옴
  wait: 18 * 3600, // 다음 손님이 오기까지 (초). 늘 흐르고 Claude 가 일하면 WAKE_FAST 배 빨리 → 하루 한두 번
  rare: [['box', 40], ['rare', 25], ['stone', 20], ['ticket', 12], ['map', 3]], // 상인 물건(과 두 개째 꾸러미·특상품)을 내놓았을 때 두고 가는 것 (%)
  shop: [['shop', 55], ['crop', 45]], // 가게 물건을 내놓았을 때: 코인으로 얼마든지 살 수 있어서 원석·티켓·지도는 없음
  near: [0.4, 1.6], // 가게 물건은 값이 비슷한 것끼리만 바뀜 (내놓은 값의 몇 배까지)
  stone: 2, crop: [3, 300],
};
// 이웃(KITCHEN_BOXES 의 id)마다 좋아하는 물건. love: 상인 물건 · like: 가게 물건
export const TASTE = {
  louis: { love: ['wine-cellar', 'crystal-garden'], like: ['picnic', 'parasol-table'] },
  fire: { love: ['golden-coop'], like: ['campfire', 'woodpile', 'jangdokdae'] },
  yard: { love: ['cloud-machine', 'sun-prism'], like: ['watering-can', 'wheelbarrow', 'hay-bales'] },
  dough: { love: ['chestnut-brazier', 'bungeoppang-stall'], like: ['flower-pot', 'knitting-basket'] },
  sweet: { love: ['shaved-ice-stand'], like: ['tree-apple', 'fruit-stall'] },
  lunch: { love: ['bubble-machine', 'fairy-house'], like: ['swing', 'ring-toss'] },
  inn: { love: ['star-lamp'], like: ['hammock', 'quilt-rack', 'signpost'] },
  market: { love: ['ice-fishing'], like: ['market-booth', 'hanging-scale'] },
  feast: { love: ['lantern-pavilion', 'snow-tree'], like: ['balloon-bunch', 'string-lights'] },
  brew: { love: ['easel', 'sakura-teahouse'], like: ['menu-board', 'cafe-table'] },
  elder: { love: ['rainbow-mushrooms', 'wishing-well'], like: ['stepping-stones', 'bench'] },
};
export const isMat = (id) => FLEA.sizes.some((x) => x.id === id);
export const fansOf = (id) => Object.keys(TASTE).filter((k) => TASTE[k].love.includes(id) || TASTE[k].like.includes(id));
