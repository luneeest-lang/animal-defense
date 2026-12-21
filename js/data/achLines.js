// 업적 줄(§98, §109에서 40줄·163단계): 갈래(전투·모으기·도전)와 단계(I~V). 단계마다 목표와 보상(카드·다이아·칭호)이 있다.
// 보상은 판이 끝날 때 주지 않고, 업적 창에서 '받기'를 눌러 받는다. 받은 단계 하나마다 업적 점수 10점.
// 저장: save.achievements { 줄 id: 받은 단계 수 }. 예전 저장({ 옛 id: true })은 LEGACY로 바꾼다.
// 이 파일은 storage.js도 읽으므로 데이터만 둔다(무엇을 셀지는 core/achievements.js).
const c = (n) => ({ common: n });
const m = (n) => ({ mythic: n });
const t = (goal, reward) => ({ goal, reward });
// §109: 단계 I~V 기본 보상. 마지막 단계에 칭호가 붙는 줄도 있다
const R = [c(3), c(6), m(2), { mythic: 3, dia: 5 }, { mythic: 5, dia: 10 }];
const line = (id, cat, icon, goals, title) => ({
  id, cat, icon,
  tiers: goals.map((g, i) => {
    const r = { ...R[goals.length === 1 ? 2 : Math.min(4, i + (5 - goals.length))] };
    if (title && i === goals.length - 1) r.title = title;
    return t(g, r);
  }),
});
const made = (id, icon, title) => line(`made_${id}`, 'collect', icon, [1, 10, 50, 150, 500], title);
const map = (id) => ({ id: `map_${id}`, cat: 'challenge', icon: '⭐', tiers: [t(1, c(3)), t(2, c(6)), t(3, m(2))] });

export const ACH_CATS = ['battle', 'collect', 'challenge'];

export const ACH_LINES = [
  line('kills', 'battle', '⚔️', [100, 1000, 5000, 20000, 50000], 'hunter'),
  line('bosses', 'battle', '👹', [5, 30, 100, 300, 1000], 'bossSlayer'),
  line('golden', 'battle', '🪙', [3, 10, 30, 100, 300], 'goldHand'),
  line('waves', 'battle', '🌊', [100, 500, 2000, 5000, 10000], 'waveGuard'),
  line('summons', 'battle', '🐿️', [100, 500, 2000, 5000, 20000], 'summoner'),
  line('merges', 'battle', '💥', [50, 300, 1000, 5000, 15000], 'merger'),
  line('gold', 'battle', '💰', [10000, 100000, 500000, 2000000, 10000000], 'rich'),
  line('upgrades', 'battle', '⚡', [10, 100, 500, 2000, 5000]),
  line('bossTypes', 'battle', '☠️', [3, 5, 7, 8]),
  line('luck', 'battle', '🎲', [1, 5, 20, 50, 100], 'lucky'),
  line('skips', 'battle', '⏭️', [10, 50, 200, 1000, 3000]),
  line('plays', 'battle', '🎯', [10, 50, 200, 500, 1000], 'veteran'),
  line('awakens', 'collect', '👑', [1, 20, 100, 300, 1000], 'awakener'),
  line('mythics', 'collect', '✨', [1, 20, 100, 300, 1000]),
  { id: 'allMythics', cat: 'collect', icon: '🔥', tiers: [t(5, { mythic: 3, title: 'mythicChief' })] },
  made('phoenix', '🔥', 'phoenixFriend'),
  made('gumiho', '🦊', 'gumihoFriend'),
  made('cheonma', '🐎', 'cheonmaFriend'),
  made('haetae', '🐯', 'haetaeFriend'),
  made('girin', '🦒', 'girinFriend'),
  line('star3', 'collect', '🌟', [1, 5, 20, 50, 100]),
  line('feeds', 'collect', '🌰', [1, 20, 100, 500, 2000], 'feeder'),
  { id: 'dexMax', cat: 'collect', icon: '📖', tiers: [t(5, c(4)), t(15, m(1)), t(30, m(2))] },
  line('dexTotal', 'collect', '📚', [20, 60, 120, 200, 300], 'dexDoctor'),
  { id: 'monsters', cat: 'collect', icon: '📜', tiers: [t(5, c(3)), t(12, c(6)), t(20, m(3))] },
  line('attendance', 'collect', '📅', [7, 30, 100, 200, 365], 'allPresent'),
  { id: 'firstClear', cat: 'challenge', icon: '🚩', tiers: [t(1, c(4))] },
  { id: 'allMaps', cat: 'challenge', icon: '🏆', tiers: [t(4, m(2))] },
  { id: 'allStars', cat: 'challenge', icon: '🌠', tiers: [t(12, m(3))] },
  { id: 'snowClear', cat: 'challenge', icon: '❄️', tiers: [t(1, m(2))] },
  map('meadow'), map('forest'), map('canyon'), map('snow'),
  line('endless', 'challenge', '♾️', [20, 40, 60, 80, 100], 'endlessGuard'),
  line('perfect', 'challenge', '❤️', [1, 5, 20, 50, 100], 'flawless'),
  line('dailyWins', 'challenge', '🏅', [1, 5, 20, 50, 100], 'dailyHero'),
  line('dailyBest', 'challenge', '⏱️', [3, 7, 14, 30]),
  line('lastStand', 'challenge', '💔', [1, 5, 20], 'lastStand'),
  line('noSell', 'challenge', '🔒', [1, 5, 20, 50]),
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
// §109: 뒤로 갈수록 다이아도 준다
export const ACH_CHESTS = [{ points: 100, coins: 75 }, { points: 200, coins: 150 }, { points: 300, coins: 300 }, { points: 500, dia: 10 },
  { points: 700, coins: 450 }, { points: 900, dia: 20 }, { points: 1100, coins: 750 }, { points: 1300, dia: 30 }, { points: 1500, dia: 50 }];

// 요괴 도감에 싣는 요괴 순서 (처치 수를 센다)
export const DEX_ENEMIES = ['soldier', 'runner', 'tank', 'shield', 'splitter', 'mini', 'bat', 'healer', 'golden', 'snowball', 'frost',
  'boss', 'slimeKing', 'lich', 'lavaGolem', 'shadowWolf', 'dragon', 'changgwi', 'jangsanbeom', 'snowClone'];
