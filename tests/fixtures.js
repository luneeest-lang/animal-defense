// 테스트용 옛 가로 맵(16x10). 게임 맵은 세로 민화 맵(js/data/maps.js)으로 바뀌었지만,
// 길·배치·타워·보스 규칙 같은 순수 함수 테스트는 좌표가 정해진 이 맵으로 계속 확인한다.
export const LEGACY_MAPS = [
  {
    id: 'meadow', name: '초급', place: '돌산', theme: 'mountain', hpMult: 1, bossAbilities: false, cols: 16, rows: 10,
    waypoints: [[0, 2], [13, 2], [13, 6], [2, 6], [2, 9]], blocked: [[7, 4], [8, 4]],
  },
  {
    id: 'forest', name: '중급', place: '숲', theme: 'forest', hpMult: 1, bossAbilities: true, cols: 16, rows: 10,
    waypoints: [[0, 1], [5, 1], [5, 8], [10, 8], [10, 3], [15, 3]], blocked: [[2, 4], [8, 5]],
  },
  {
    id: 'canyon', name: '고급', place: '바다', theme: 'sea', hpMult: 1.52, bossAbilities: true, cols: 16, rows: 10,
    waypoints: [[0, 8], [3, 8], [3, 1], [8, 1], [8, 6], [12, 6], [12, 2], [15, 2]], blocked: [[5, 4], [10, 4]],
  },
];
export const LEGACY_MEADOW = LEGACY_MAPS[0];

// 길 모양이 판마다 바뀌기 전의 세로 초급 돌산(7x10). 적·동물 자리가 정해진 전투 규칙 테스트용
import { MAPS } from '../js/data/maps.js';
export const FIXED_MEADOW = {
  ...MAPS[0],
  hpMult: 1,
  layout: 0,
  waypoints: [[6, 0], [6, 2], [0, 2], [0, 5], [6, 5], [6, 8], [0, 8], [0, 9]],
  blocks: [
    { c0: 0, c1: 5, r0: 0, r1: 1 },
    { c0: 1, c1: 6, r0: 3, r1: 4 },
    { c0: 0, c1: 5, r0: 6, r1: 7 },
    { c0: 1, c1: 6, r0: 9, r1: 9 },
  ],
};
