// 도감 넓히기(§110) 데이터: 요괴 별 보상, 도감 점수 보상. 규칙은 core/dexbook.js
import { DEX_ENEMIES } from './achLines.js';

// 요괴 별: 보통 요괴는 10·100·1000마리, 보스·금두꺼비는 1·10·50마리. 별마다 받는 것
export const STAR_GOALS = { normal: [10, 100, 1000], rare: [1, 10, 50] };
// 별 보상(§126): 요괴마다 다섯 꾸러미가 돌아가며, 한 요괴의 별 세 개는 종류가 다르다
const STAR_SETS = [
  ['coins', 'keys', 'beast'], ['spirit', 'dia', 'keys'], ['keys', 'coins', 'dia'], ['dia', 'spirit', 'beast'], ['spirit', 'coins', 'dia'],
];
const STAR_AMOUNT = { coins: [30, 75, 300], spirit: [1, 2, 5], keys: [1, 3, 10], beast: [1, 1, 1], dia: [1, 2, 5] };
const SPIRITS = ['squirrel', 'elephant', 'penguin', 'eagle', 'snake'];
const BEASTS = ['phoenix', 'gumiho', 'cheonma', 'haetae', 'girin'];
export function starReward(id, star) {
  const row = DEX_ENEMIES.indexOf(id);
  const kind = STAR_SETS[row % 5][star];
  const n = STAR_AMOUNT[kind][star];
  const pick = (list) => list[(row + Math.floor(row / 5)) % 5];
  return kind === 'spirit' ? { cards: { [pick(SPIRITS)]: n } } : kind === 'beast' ? { cards: { [pick(BEASTS)]: n } } : { [kind]: n };
}
// 도감 점수 = 정령 단계 칸 5점 + 받은 요괴 별 3점 + 도감 레벨 1점씩
export const SCORE = { stage: 5, star: 3, level: 1 };
export const DEX_MILESTONES = [
  { score: 20, coins: 150 },
  { score: 50, keys: 20 },
  { score: 100, cards: { haetae: 3 } },
  { score: 200, title: 'collector' },
  { score: 300, dia: 50 },
];
