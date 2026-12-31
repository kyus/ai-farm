// ⛏️ 고대 유적 발굴지 · 유물 도감 (서버 game.js 와 화면이 같이 씀)
// 계절마다 유물 6개, 하나에 조각 RELIC_PIECES 개. 조각을 주우면 지금 계절의 빈 유물부터 차례로 채우고, 다 맞추면 진열대에 올라 영구 효과.
// fx: 효과 종류 (grow 작물 성장 · gain 💧☀️🧪 수집 · sell 작물 판매값 · order 주문 보상), v: 더하는 비율
// 그림: /assets/relics/<id>.webp
export const RELIC_PIECES = 5;
export const RELIC_FX = {
  grow: { emoji: '🌱', name: '작물 성장' },
  gain: { emoji: '💧', name: '자원 수집' },
  sell: { emoji: '🪙', name: '작물 판매값' },
  order: { emoji: '📜', name: '주문 보상' },
};
export const RELICS = {
  spring: [
    { id: 'seed-jar', name: '옛 씨앗 항아리', fx: 'grow', v: 0.02, story: '뚜껑을 여니 아직도 싹을 틔울 것 같은 씨앗 냄새가 나요' },
    { id: 'rain-flute', name: '비 부르는 피리', fx: 'gain', v: 0.02, story: '불면 어디선가 빗방울 소리가 들려요' },
    { id: 'sprout-bowl', name: '새싹무늬 사발', fx: 'grow', v: 0.02, story: '옛 농부가 첫 수확을 담던 사발이래요' },
    { id: 'stone-plough', name: '돌 쟁기날', fx: 'gain', v: 0.02, story: '이 땅을 처음 일군 쟁기의 날이에요' },
    { id: 'market-coin', name: '옛 장터 엽전', fx: 'sell', v: 0.02, story: '이삭 도장이 찍힌, 이 마을 첫 장터의 돈이에요' },
    { id: 'swallow-seal', name: '제비 도장', fx: 'order', v: 0.03, story: '봄 편지에 찍던 도장이래요. 소식이 빨리 닿게' },
  ],
  summer: [
    { id: 'sun-disc', name: '해님 원반', fx: 'grow', v: 0.02, story: '한여름 해를 본떠 만든 원반이에요' },
    { id: 'bee-amulet', name: '호박 벌 목걸이', fx: 'gain', v: 0.02, story: '호박 속 꿀벌이 천 년째 잠들어 있어요' },
    { id: 'melon-cup', name: '수박 찻잔', fx: 'sell', v: 0.02, story: '여름 장터에서 시원한 물을 따르던 잔이래요' },
    { id: 'straw-doll', name: '짚 인형', fx: 'grow', v: 0.02, story: '밭을 지켜 달라고 빌던 작은 인형이에요' },
    { id: 'well-bucket', name: '옛 우물 두레박', fx: 'gain', v: 0.02, story: '마을 첫 우물에서 물을 긷던 두레박이에요' },
    { id: 'festival-mask', name: '축제 탈', fx: 'order', v: 0.03, story: '여름 축제 날 마을을 돌던 탈이래요' },
  ],
  autumn: [
    { id: 'golden-sickle', name: '황금 낫', fx: 'grow', v: 0.02, story: '풍년이 든 해에만 꺼내 쓰던 낫이에요' },
    { id: 'acorn-necklace', name: '도토리 목걸이', fx: 'gain', v: 0.02, story: '다람쥐와 나눠 먹던 시절의 목걸이래요' },
    { id: 'scale-weights', name: '옛 저울추', fx: 'sell', v: 0.02, story: '정직한 장사의 상징이었대요' },
    { id: 'scarecrow-bell', name: '허수아비 방울', fx: 'grow', v: 0.02, story: '바람이 불면 새들이 놀라 달아났대요' },
    { id: 'grain-tablet', name: '이삭 점토판', fx: 'sell', v: 0.02, story: '그해 거둔 곡식을 꾹꾹 눌러 적은 장부예요' },
    { id: 'maple-comb', name: '단풍 빗', fx: 'order', v: 0.03, story: '가을 잔치 날 곱게 머리를 빗던 빗이에요' },
  ],
  winter: [
    { id: 'snow-lantern', name: '눈 석등', fx: 'gain', v: 0.02, story: '긴 겨울밤 마을 길을 밝히던 등이에요' },
    { id: 'hearth-pot', name: '화롯가 무쇠솥', fx: 'grow', v: 0.02, story: '겨우내 씨앗을 따뜻하게 품던 솥이래요' },
    { id: 'star-compass', name: '별 나침반', fx: 'order', v: 0.03, story: '눈보라 속에서도 마을로 돌아오게 해 준 나침반이에요' },
    { id: 'frost-mirror', name: '서리 거울', fx: 'sell', v: 0.02, story: '서리꽃이 핀 날에만 맑게 비친대요' },
    { id: 'wool-spindle', name: '털실 물레가락', fx: 'gain', v: 0.02, story: '겨울마다 마을 사람들의 목도리를 지었대요' },
    { id: 'village-key', name: '첫 마을 열쇠', fx: 'order', v: 0.03, story: '이 마을 첫 집의 열쇠예요. 문은 아직 어딘가에…' },
  ],
};
export const RELIC_SEASONS = Object.keys(RELICS);
export const RELIC = Object.fromEntries(RELIC_SEASONS.flatMap((s) => RELICS[s].map((r, k) => [r.id, { ...r, season: s, k }])));
export const relicImg = (id) => `/assets/relics/${id}.webp`;
// 유물인 줄 알았던 고물: 짝이 되는 유물과 윤곽이 비슷함 (골라 파기에서만 나옴 · 유물마다 하나씩)
export const JUNK = {
  'seed-jar': { name: '찌그러진 냄비', story: '라면 세 개까지는 거뜬하겠는데요?' },
  'rain-flute': { name: '대걸레 자루', story: '불어 봤는데 소리는 안 나고 걸레 냄새만 나요' },
  'sprout-bowl': { name: '금 간 바가지', story: '테이프까지 붙여 쓴 걸 보니 누가 참 아꼈나 봐요' },
  'stone-plough': { name: '먹다 남은 피자', story: '한 입 베어 물고 왜 묻었을까요? 맛이 없었나…' },
  'market-coin': { name: '녹슨 병뚜껑', story: "뒤집어 봤는데 '한 병 더'는 없네요" },
  'swallow-seal': { name: '고무 오리', story: '눌러 보니 아직도 삑 소리가 나요!' },
  'snow-lantern': { name: '빈 우유갑', story: '흔들어 보니 한 방울도 안 남았어요. 참 알뜰하게 마셨네요' },
  'hearth-pot': { name: '멈춘 자명종', story: '종이 안 울려서 여태 땅속에서 자고 있었나 봐요' },
  'star-compass': { name: '빈 참치 캔', story: '가시만 남은 걸 보니 고양이가 먼저 다녀갔네요' },
  'frost-mirror': { name: '눌어붙은 프라이팬', story: '거울인 줄 알고 들여다봤는데 달걀이랑 눈이 마주쳤어요' },
  'wool-spindle': { name: '먼지 붙은 왕사탕', story: '세 번 털면 먹어도… 안 되겠죠?' },
  'village-key': { name: '개구리 칫솔', story: '문은 못 열어도 이는 닦을 수 있겠어요' },
  'sun-disc': { name: '타다 만 모기향', story: '보고 있으니까 눈이 뱅글뱅글 돌아요' },
  'bee-amulet': { name: '끊어진 전구', story: '좋은 생각이 떠오르려다 말았어요' },
  'melon-cup': { name: '금 간 고양이 머그컵', story: '고양이가 깰까 봐 살살 들었어요' },
  'straw-doll': { name: '빨간 내복', story: '무릎까지 기워 입은 걸 보니 참 따뜻했나 봐요' },
  'well-bucket': { name: '모래놀이 양동이', story: '모래성 짓다가 저녁밥 먹으러 갔나 봐요' },
  'festival-mask': { name: '쓰고 버린 마스크팩', story: '옛날 탈보다 피부가 좋은데요?' },
  'golden-sickle': { name: '까다 만 바나나', story: '황금빛에 깜빡 속았네요. 밟고 넘어지지 않은 게 다행이에요' },
  'acorn-necklace': { name: '줄줄이 소시지', story: '목에 걸면 동네 강아지가 다 따라오겠어요' },
  'scale-weights': { name: '먹다 남은 케이크', story: '누구 생일이었을까요? 늦었지만 축하해요!' },
  'scarecrow-bell': { name: '깃털 빠진 셔틀콕', story: '흔들어도 소리는 안 나고 깃털만 빠져요' },
  'grain-tablet': { name: '화면 깨진 태블릿', story: '옛날 판 대신 요즘 판이 나왔네요. 충전기도 묻혀 있을까요?' },
  'maple-comb': { name: '금니 박힌 틀니', story: '촌장 할아버지, 혹시 이거 찾으셨어요?' },
};
export const junkImg = (id) => `/assets/relics/junk-${id}.webp`;
