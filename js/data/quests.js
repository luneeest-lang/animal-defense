// 오늘의 임무(§114): 날마다 이 목록에서 3개를 고른다. 목표는 보통 판 한두 판이면 닿는 크기
// (균형 봇 한 판: 요괴 ~620, 정령 부르기 ~95, 합치기 ~70, 신수 1~2, 먹이기 ~10, 보스 6, 금두꺼비 1)
export const QUESTS = [
  { id: 'plays', icon: '▶️', goal: 2 },
  { id: 'wins', icon: '🚩', goal: 1 },
  { id: 'waves', icon: '⏭️', goal: 40 },
  { id: 'kills', icon: '⚔️', goal: 800 },
  { id: 'bosses', icon: '☠️', goal: 6 },
  { id: 'golden', icon: '🪙', goal: 1 },
  { id: 'summons', icon: '✨', goal: 100 },
  { id: 'merges', icon: '🌀', goal: 80 },
  { id: 'mythics', icon: '🔥', goal: 2 },
  { id: 'feeds', icon: '🌰', goal: 10 },
  { id: 'upgrades', icon: '⚡', goal: 5 },
];
export const QUEST_COUNT = 3;
export const QUEST_COINS = 45; // 임무 하나
export const QUEST_DIA = 5; // 셋 다 하면
