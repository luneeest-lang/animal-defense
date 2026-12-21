// 도감 넓히기(§110) 데이터: 요괴 별 보상, 도감 점수 보상. 규칙은 core/dexbook.js
// 요괴 별: 보통 요괴는 10·100·1000마리, 보스·금두꺼비는 1·10·50마리. 별마다 받는 것
export const STAR_GOALS = { normal: [10, 100, 1000], rare: [1, 10, 50] };
export const STAR_REWARDS = [{ coins: 20 }, { coins: 50 }, { dia: 5 }];
// 도감 점수 = 정령 단계 칸 5점 + 받은 요괴 별 3점 + 도감 레벨 1점씩
export const SCORE = { stage: 5, star: 3, level: 1 };
export const DEX_MILESTONES = [
  { score: 20, coins: 100 },
  { score: 50, dia: 10 },
  { score: 100, mythic: 3 },
  { score: 200, title: 'collector' },
  { score: 300, dia: 50 },
];
