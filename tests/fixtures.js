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
