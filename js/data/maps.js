// 좌표는 칸 단위 [col, row]. 격자는 16x10.
// name: 난이도 이름, place: 메뉴에 함께 보여주는 배경 이름
// theme: 바닥 그림 종류 (mountain 돌산, forest 숲, sea 바다)
// hpMult: 이 맵 몬스터의 체력 배율 (난이도), bossAbilities: 보스 고유 능력을 쓰는지
// id는 저장 기록의 키라서 이름이나 테마가 바뀌어도 그대로 둔다
export const MAPS = [
  {
    id: 'meadow',
    name: '초급',
    place: '돌산',
    theme: 'mountain',
    hpMult: 1,
    bossAbilities: false,
    cols: 16,
    rows: 10,
    waypoints: [[0, 2], [13, 2], [13, 6], [2, 6], [2, 9]],
    blocked: [[7, 4], [8, 4]],
  },
  {
    id: 'forest',
    name: '중급',
    place: '숲',
    theme: 'forest',
    hpMult: 1,
    bossAbilities: true,
    cols: 16,
    rows: 10,
    waypoints: [[0, 1], [5, 1], [5, 8], [10, 8], [10, 3], [15, 3]],
    blocked: [[2, 4], [8, 5]],
  },
  {
    id: 'canyon',
    name: '고급',
    place: '바다',
    theme: 'sea',
    hpMult: 1.52,
    bossAbilities: true,
    cols: 16,
    rows: 10,
    waypoints: [[0, 8], [3, 8], [3, 1], [8, 1], [8, 6], [12, 6], [12, 2], [15, 2]],
    blocked: [[5, 4], [10, 4]],
  },
];

// 민화 화풍 시험판 맵 (docs/art-bible.md 6절): 세로 7x10, 높은 단 3개 위의 칸에만 동물이 선다.
// 메뉴 목록(MAPS)에는 넣지 않고, 주소에 ?proto=minhwa를 붙였을 때만 쓴다.
// blocks: 높은 단 {c0~c1 칸, r0~r1 줄}. 단이 있는 맵은 단 위 칸에만 놓을 수 있다(core/path.js canBuild)
// look: 민화 맵 바탕 색과 단 모양(ui/minhwaBoard.js). wash 담채, wall 단 벽, top 단 윗면 위·아래 색, kind 단 무늬
export const PROTO_MAPS = {
  // 초급 돌산: 길이 가장 길다(27칸). 오른쪽 위 문에서 ㄹ자로 세 번 돌아 왼쪽 아래로. 바위 단 4개
  rocky: {
    id: 'proto-rocky',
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
  minhwa: {
    id: 'proto-minhwa',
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
  sea: {
    id: 'proto-sea',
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
};
