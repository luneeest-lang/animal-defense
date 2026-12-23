// 임무(§114, §119): 오늘 5개와 이번 주 5개. 하나에 20점, 점수가 차면 상자 셋을 연다
// 오늘: 들어오기와 오늘의 도전은 늘 있고, 가운데 3개를 날마다 이 목록에서 고른다. 목표는 한 판이면 닿는 크기
// (균형 봇 한 판: 요괴 ~620, 정령 부르기 ~95, 합치기 ~70, 신수 1~2, 먹이기 ~10, 보스 6, 금두꺼비 1)
export const DAY_FIRST = { id: 'visit', icon: '📅', goal: 1 };
export const DAY_LAST = { id: 'daily', icon: '🎯', goal: 1 };
export const DAY_POOL = [
  { id: 'plays', icon: '▶️', goal: 2 },
  { id: 'wins', icon: '🏆', goal: 1 },
  { id: 'waves', icon: '🚩', goal: 40 },
  { id: 'kills', icon: '⚔️', goal: 300 },
  { id: 'bosses', icon: '☠️', goal: 3 },
  { id: 'golden', icon: '🪙', goal: 1 },
  { id: 'summons', icon: '✨', goal: 50 },
  { id: 'merges', icon: '🌀', goal: 20 },
  { id: 'mythics', icon: '🔥', goal: 1 },
  { id: 'feeds', icon: '🌰', goal: 5 },
  { id: 'upgrades', icon: '⚡', goal: 5 },
];
// 이번 주: 늘 같은 5개, 월요일에 새로
export const WEEK_QUESTS = [
  { id: 'days', icon: '📅', goal: 5 },
  { id: 'plays', icon: '▶️', goal: 10 },
  { id: 'kills', icon: '⚔️', goal: 3000 },
  { id: 'mythics', icon: '🔥', goal: 5 },
  { id: 'daily', icon: '🎯', goal: 3 },
];
export const QUEST_COUNT = 5;
export const QUEST_POINT = 20; // 임무 하나
// 점수 상자: coins 골드, spirit 정령 카드, mythic 신수 카드, dia 다이아
export const DAY_CHESTS = [{ points: 40, coins: 75 }, { points: 60, spirit: 3 }, { points: 100, dia: 5 }];
export const WEEK_CHESTS = [{ points: 40, coins: 300 }, { points: 60, mythic: 3 }, { points: 100, dia: 20 }];
