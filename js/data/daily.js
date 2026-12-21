// 오늘의 도전 (§81): 날짜마다 맵·길 모양·규칙 하나가 정해지는 20웨이브 판. 그날 하는 사람 모두 같은 판이다.
// 규칙 효과(fx)는 core/game.js가 판 도중에 읽는다(ruleOf). 시작 값(골드·생명·몬스터 속도)은 core/daily.js가 판을 만들 때 넣는다.
export const DAILY_WAVES = 20;
export const DAILY_REWARD = 225; // 하루 첫 성공 골드 (§115 1.5배)
export const DAILY_STREAK_GOAL = 7; // 연속 성공 7일마다 신화 카드 1장

export const DAILY_RULES = {
  penguins: {
    icon: '🐧', name: '물방울룡 축제', desc: '소환하면 늘 물방울룡이 나와요',
    en: ['Dewdrake Parade', 'Every summon is a Dewdrake'],
    fx: { summonType: 'penguin' },
  },
  iron: {
    icon: '☠️', name: '강철 요괴', desc: '몬스터 체력 +50%, 처치 골드 +30%',
    en: ['Iron Yokai', 'Monster HP +50%, kill gold +30%'],
    fx: { hpMult: 1.5, bountyMult: 1.3 },
  },
  fiveLives: {
    icon: '💔', name: '생명 다섯', desc: '생명 5개로 시작해요',
    en: ['Five Lives', 'Start with just 5 lives'],
    fx: { lives: 5 },
  },
  noSell: {
    icon: '🔒', name: '판매 금지', desc: '동물을 팔 수 없어요',
    en: ['No Selling', 'You cannot sell animals'],
    fx: { noSell: true },
  },
  noUpgrade: {
    icon: '✖', name: '강화 금지', desc: '동물 강화를 할 수 없어요',
    en: ['No Upgrades', 'You cannot upgrade animals'],
    fx: { noUpgrade: true },
  },
  fast: {
    icon: '⚡', name: '빠른 요괴', desc: '몬스터가 30% 빨라요',
    en: ['Swift Yokai', 'Monsters move 30% faster'],
    fx: { enemySpeed: 1.3 },
  },
  rich: {
    icon: '💰', name: '넉넉한 시작', desc: '시작 골드 3배, 처치 골드 절반',
    en: ['Deep Pockets', 'Triple starting gold, half kill gold'],
    fx: { startGoldMult: 3, bountyMult: 0.5 },
  },
  bossDouble: {
    icon: '👑', name: '보스 두 배', desc: '보스 체력 2배, 보스 보상 2배',
    en: ['Double Boss', 'Bosses have double HP and double rewards'],
    fx: { bossHpMult: 2, bossRewardMult: 2 },
  },
};

export const DAILY_RULE_IDS = Object.keys(DAILY_RULES);

// 판에 걸린 규칙 효과. 오늘의 도전이 아니면 빈 객체
export const ruleOf = (game) => (game?.daily && DAILY_RULES[game.daily.rule]?.fx) || {};
