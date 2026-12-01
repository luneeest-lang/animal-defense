// 맵: 세로 7x10 민화·한지 맵 3개 (docs/art-bible.md 6절). 좌표는 칸 단위 [col, row].
// id는 저장 기록(별·최고 웨이브·잠금·도감)의 키라서 맵 모양이 바뀌어도 그대로 둔다.
// name: 난이도 이름, place: 메뉴에 함께 보여주는 배경 이름, theme: 'minhwa'(한지 그리기, ui/minhwaBoard.js)
// hpMult: 몬스터 체력 배율(난이도), bossAbilities: 보스 고유 능력을 쓰는지
// blocks: 높은 단 {c0~c1 칸, r0~r1 줄}. 단 위 칸에만 동물을 놓는다(core/path.js canBuild)
// look: 민화 맵 바탕 색과 단 모양(ui/minhwaBoard.js). wash 담채, wall 단 벽, top 단 윗면 위·아래 색, kind 단 무늬
export const MAPS = [
  // 초급 돌산: 길이 가장 길다(27칸). 오른쪽 위 문에서 ㄹ자로 세 번 돌아 왼쪽 아래로. 바위 단 4개
  {
    id: 'meadow',
    name: '초급',
    place: '돌산',
    theme: 'minhwa',
    hpMult: 1, // 균형 40판: 98%
    bossAbilities: false,
    cols: 7,
    rows: 10,
    waypoints: [[6, 0], [6, 2], [0, 2], [0, 5], [6, 5], [6, 8], [0, 8], [0, 9]],
    blocked: [],
    blocks: [
      { c0: 0, c1: 5, r0: 0, r1: 1 },
      { c0: 1, c1: 6, r0: 3, r1: 4 },
      { c0: 0, c1: 5, r0: 6, r1: 7 },
      { c0: 1, c1: 6, r0: 9, r1: 9 },
    ],
    look: { wash: '110,130,150', wall: '#6f6a62', top: ['#f1ece2', '#ddd6c8'], kind: 'stone' },
  },
  {
    id: 'forest',
    name: '중급',
    place: '숲',
    theme: 'minhwa',
    hpMult: 1.2, // 균형 40판: 83% (tools/sim/balance.mjs)
    bossAbilities: true,
    cols: 7,
    rows: 10,
    // 위 왼쪽 요괴 문에서 단 사이를 ㄹ자로 돌아 아래 왼쪽 블랙홀로
    waypoints: [[0, 0], [0, 3], [6, 3], [6, 7], [0, 7], [0, 9]],
    blocked: [],
    blocks: [
      { c0: 1, c1: 6, r0: 0, r1: 2 },
      { c0: 0, c1: 5, r0: 4, r1: 6 },
      { c0: 1, c1: 6, r0: 8, r1: 9 },
    ],
    look: { wash: '120,150,90', wall: '#6b4a2e', top: ['#f6ecd6', '#e4d4b2'], kind: 'wood' },
  },
  // 고급 바다: 세로 물길 세 줄을 오르내린다. 단은 한 칸 폭의 뗏목 4개
  {
    id: 'canyon',
    name: '고급',
    place: '바다',
    theme: 'minhwa',
    hpMult: 2.3, // 뗏목이 물길 두 줄 사이에 있어 동물이 양쪽을 친다. 균형 40판: 50%
    bossAbilities: true,
    cols: 7,
    rows: 10,
    waypoints: [[1, 0], [1, 8], [3, 8], [3, 1], [5, 1], [5, 9]],
    blocked: [],
    blocks: [
      { c0: 0, c1: 0, r0: 0, r1: 9 },
      { c0: 2, c1: 2, r0: 0, r1: 7 },
      { c0: 4, c1: 4, r0: 2, r1: 9 },
      { c0: 6, c1: 6, r0: 0, r1: 9 },
    ],
    look: { wash: '60,100,150', wall: '#7a5530', top: ['#e9d3a8', '#d3b483'], kind: 'raft', path: '#8fb3cc' },
  },
];
