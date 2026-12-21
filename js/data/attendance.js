// 출석 보상 표 (§102). 규칙은 core/attendance.js, 화면은 ui/hud.js(출석 창)
// 하루 한 번 받는다. 받은 날만 한 칸씩 나아가고(빠진 날이 있어도 처음으로 안 돌아감), 7칸이 한 바퀴.
// spirit: 무작위 정령 카드 장수, mythic: 무작위 신수 카드 장수
export const ATT_DAYS = [
  { coins: 75 },
  { spirit: 2 },
  { coins: 120 },
  { spirit: 3 },
  { coins: 180 },
  { spirit: 4 },
  { mythic: 1, coins: 225 },
];

// 누적 출석 보너스: 모두 합쳐 받은 날 수가 닿으면 함께 준다. 28일마다 누적 막대가 새로 돈다
export const ATT_CYCLE = 28;
export const ATT_MILESTONES = [
  { day: 7, coins: 300 },
  { day: 14, mythic: 2 },
  { day: 28, mythic: 3, coins: 750 },
];
