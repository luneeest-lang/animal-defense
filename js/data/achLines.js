// 업적 줄(§98): 갈래(전투·모으기·도전)와 단계(I→II→III). 단계마다 목표와 보상(도감 카드)이 있다.
// 보상은 판이 끝날 때 주지 않고, 업적 창에서 '받기'를 눌러 받는다. 받은 단계 하나마다 업적 점수 10점.
// 저장: save.achievements { 줄 id: 받은 단계 수 }. 예전 저장({ 옛 id: true })은 LEGACY로 바꾼다.
// 이 파일은 storage.js도 읽으므로 데이터만 둔다(무엇을 셀지는 core/achievements.js).
const c = (n) => ({ common: n });
const m = (n) => ({ mythic: n });
const t = (goal, reward) => ({ goal, reward });

export const ACH_CATS = ['battle', 'collect', 'challenge'];

export const ACH_LINES = [
  { id: 'kills', cat: 'battle', icon: '⚔️', tiers: [t(100, c(3)), t(1000, c(6)), t(10000, m(3))] },
  { id: 'bosses', cat: 'battle', icon: '👹', tiers: [t(5, c(3)), t(30, c(6)), t(100, m(3))] },
  { id: 'golden', cat: 'battle', icon: '🪙', tiers: [t(3, c(3)), t(10, m(1)), t(30, m(3))] },
  { id: 'waves', cat: 'battle', icon: '🌊', tiers: [t(100, c(3)), t(500, c(6)), t(2000, m(3))] },
  { id: 'awakens', cat: 'collect', icon: '👑', tiers: [t(1, c(2)), t(20, c(6)), t(100, m(3))] },
  { id: 'mythics', cat: 'collect', icon: '✨', tiers: [t(1, c(4)), t(20, c(6)), t(100, m(3))] },
  { id: 'allMythics', cat: 'collect', icon: '🔥', tiers: [t(5, m(3))] },
  { id: 'star3', cat: 'collect', icon: '🌟', tiers: [t(1, c(4)), t(5, m(2)), t(20, m(3))] },
  { id: 'dexMax', cat: 'collect', icon: '📖', tiers: [t(5, c(4)), t(15, m(1)), t(30, m(2))] },
  { id: 'monsters', cat: 'collect', icon: '📜', tiers: [t(5, c(3)), t(12, c(6)), t(20, m(3))] },
  { id: 'firstClear', cat: 'challenge', icon: '🚩', tiers: [t(1, c(4))] },
  { id: 'allMaps', cat: 'challenge', icon: '🏆', tiers: [t(4, m(2))] },
  { id: 'allStars', cat: 'challenge', icon: '⭐', tiers: [t(12, m(3))] },
  { id: 'snowClear', cat: 'challenge', icon: '❄️', tiers: [t(1, m(2))] },
  { id: 'endless', cat: 'challenge', icon: '♾️', tiers: [t(20, c(3)), t(40, c(6)), t(60, m(3))] },
  { id: 'perfect', cat: 'challenge', icon: '❤️', tiers: [t(1, c(6)), t(5, m(1)), t(20, m(3))] },
];

// 예전 업적(모두 한 번에 받았던 것) → 새 줄에서 이미 받은 단계 수
export const LEGACY = {
  firstClear: ['firstClear', 1], allMaps: ['allMaps', 1], perfect: ['perfect', 1], allStars: ['allStars', 1],
  firstAwaken: ['awakens', 1], firstMythic: ['mythics', 1], allMythics: ['allMythics', 1],
  endless40: ['endless', 2], endless60: ['endless', 3], kills1000: ['kills', 2], golden10: ['golden', 2],
  dexMax: ['dexMax', 3], snowClear: ['snowClear', 1],
};

export const ACH_POINTS = 10;
// 업적 점수 보물상자: 점수를 모으면 차례로 엽전을 받는다
export const ACH_CHESTS = [{ points: 100, coins: 50 }, { points: 200, coins: 100 }, { points: 300, coins: 200 }];

// 요괴 도감에 싣는 요괴 순서 (처치 수를 센다)
export const DEX_ENEMIES = ['soldier', 'runner', 'tank', 'shield', 'splitter', 'mini', 'bat', 'healer', 'golden', 'snowball', 'frost',
  'boss', 'slimeKing', 'lich', 'lavaGolem', 'shadowWolf', 'dragon', 'changgwi', 'jangsanbeom', 'snowClone'];
