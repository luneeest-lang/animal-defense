// 치명타(§141). 모두 5%·2배에서 시작하고, 빠르게 쏘는 둘은 자주, 한 방이 센 둘은 세게 터진다
export const CRIT = {
  chance: 0.05,
  mult: 2,
  cap: 0.6, // 카드와 특성을 다 더해도 이 확률까지만
  own: {
    squirrel: { chance: 0.15 },
    girin: { chance: 0.15 },
    eagle: { mult: 3 },
    phoenix: { mult: 3 },
  },
};
