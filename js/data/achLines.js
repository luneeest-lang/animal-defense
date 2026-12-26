// 업적 줄(§98, §109에서 40줄·163단계): 갈래(전투·모으기·도전)와 단계(I~V). 단계마다 목표와 보상이 있다.
// 보상은 판이 끝날 때 주지 않고, 업적 창에서 '받기'를 눌러 받는다. 받은 단계 하나마다 업적 점수 10점.
// 저장: save.achievements { 줄 id: 받은 단계 수 }. 예전 저장({ 옛 id: true })은 LEGACY로 바꾼다.
// 이 파일은 storage.js도 읽으므로 데이터만 둔다(무엇을 셀지는 core/achievements.js).
// §126: 보상은 골드·정령 카드·열쇠·신수 카드·다이아 다섯 종류가 돌아가며 나온다. 줄마다 시작하는 종류가 다르고, 다음 단계는 다음 종류다.
// 카드는 무작위가 아니라 적힌 그 정령·신수의 카드다(다섯 마리가 고르게 나온다). 마지막 단계에 칭호가 붙는 줄도 있다
const SPIRITS = ['squirrel', 'elephant', 'penguin', 'eagle', 'snake'];
const BEASTS = ['phoenix', 'gumiho', 'cheonma', 'haetae', 'girin'];
const KINDS = ['coins', 'spirit', 'keys', 'beast', 'dia'];
// 크기 I~V. 같은 크기끼리는 상점 값으로 비슷하다(정령 카드 60, 신수 카드 300, 열쇠 30, 다이아 50)
const AMOUNT = {
  coins: [150, 300, 600, 1200, 2500],
  spirit: [3, 5, 10, 20, 40],
  keys: [5, 10, 20, 40, 80],
  beast: [1, 1, 2, 4, 8],
  dia: [3, 7, 10, 20, 30],
};
// size: 첫 단계의 보상 크기. 안 적으면 마지막 단계가 V가 되게(단계 하나짜리는 III)
const line = (id, cat, icon, goals, title, { size = goals.length === 1 ? 2 : 5 - goals.length, own } = {}) => ({ id, cat, icon, goals, title, size, own });
const made = (id, icon, title) => line(`made_${id}`, 'collect', icon, [1, 10, 50, 150, 500], title, { own: id });
const map = (id) => line(`map_${id}`, 'challenge', '⭐', [1, 2, 3], undefined, { size: 0 });
// 지금까지 가장 적게 나온 정령·신수를 고른다(표가 만들어질 때 한 번, 늘 같은 결과)
const given = {};
const least = (list) => list.reduce((a, b) => ((given[b] ?? 0) < (given[a] ?? 0) ? b : a));
const build = ({ id, cat, icon, goals, title, size, own }, row) => ({
  id, cat, icon,
  tiers: goals.map((goal, i) => {
    // 두 칸씩 건너뛰어 시작하면 위아래 줄이 다른 종류가 된다
    const kind = KINDS[(row * 2 + i) % KINDS.length];
    const n = AMOUNT[kind][size + i];
    const card = kind === 'spirit' ? least(SPIRITS) : kind === 'beast' ? own ?? least(BEASTS) : null;
    if (card) given[card] = (given[card] ?? 0) + n;
    const reward = card ? { cards: { [card]: n } } : { [kind]: n };
    if (title && i === goals.length - 1) reward.title = title;
    return { goal, reward };
  }),
});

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
  line('allMythics', 'collect', '🔥', [5], 'mythicChief'),
  made('phoenix', '🔥', 'phoenixFriend'),
  made('gumiho', '🦊', 'gumihoFriend'),
  made('cheonma', '🐎', 'cheonmaFriend'),
  made('haetae', '🐯', 'haetaeFriend'),
  made('girin', '🦒', 'girinFriend'),
  line('star3', 'collect', '🌟', [1, 5, 20, 50, 100]),
  line('feeds', 'collect', '🌰', [1, 20, 100, 500, 2000], 'feeder'),
  line('dexMax', 'collect', '📖', [5, 15, 30], undefined, { size: 0 }),
  line('dexTotal', 'collect', '📚', [20, 60, 120, 200, 300], 'dexDoctor'),
  line('monsters', 'collect', '📜', [5, 12, 20], undefined, { size: 0 }),
  line('attendance', 'collect', '📅', [7, 30, 100, 200, 365], 'allPresent'),
  line('firstClear', 'challenge', '🚩', [1], undefined, { size: 0 }),
  line('allMaps', 'challenge', '🏆', [4]),
  line('allStars', 'challenge', '🌠', [12]),
  line('snowClear', 'challenge', '❄️', [1]),
  map('meadow'), map('forest'), map('canyon'), map('snow'),
  line('endless', 'challenge', '♾️', [20, 40, 60, 80, 100], 'endlessGuard'),
  line('perfect', 'challenge', '❤️', [1, 5, 20, 50, 100], 'flawless'),
  line('dailyWins', 'challenge', '🏅', [1, 5, 20, 50, 100], 'dailyHero'),
  line('dailyBest', 'challenge', '⏱️', [3, 7, 14, 30]),
  line('lastStand', 'challenge', '💔', [1, 5, 20], 'lastStand'),
  line('noSell', 'challenge', '🔒', [1, 5, 20, 50]),
].map(build);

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
  'boss', 'slimeKing', 'lich', 'lavaGolem', 'shadowWolf', 'dragon', 'changgwi', 'jangsanbeom', 'snowClone', 'duoksini', 'gangcheori'];
