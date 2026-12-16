// 맵: 세로 7x10 민화·한지 맵 3개 (docs/art-bible.md 6절). 좌표는 칸 단위 [col, row].
// id는 저장 기록(별·최고 웨이브·잠금·도감)의 키라서 맵 모양이 바뀌어도 그대로 둔다.
// name: 난이도 이름, place: 메뉴에 함께 보여주는 배경 이름, theme: 'minhwa'(한지 그리기, ui/minhwaBoard.js)
// bossAbilities: 보스 고유 능력을 쓰는지
// layouts: 길 모양들 {waypoints, hpMult}. 맨 위 waypoints·blocks·hpMult는 0번 모양(메뉴 그림, 기본값)
// blocks: 높은 단 {c0~c1 칸, r0~r1 줄}. 단 위 칸에만 동물을 놓는다(core/path.js canBuild)
// look: 맵 그림(ui/minhwaBoard.js). ground 땅(물) 두 색, lane 길 자국, water 물길인지, top 발판 체크 두 색, side 발판 옆면, seam 재질 결(stone·earth·plank), props 맨 아랫줄 빈 땅 장식(rock·pine·reed)
import { fillBlocks } from '../core/path.js';

export const MAPS = [
  // 초급 돌산: 길이 가장 길고 많이 꺾인다
  {
    id: 'meadow',
    name: '초급',
    place: '돌산',
    theme: 'minhwa',
    bossAbilities: false,
    cols: 7,
    rows: 10,
    blocked: [],
    // 길 모양 8개 중 하나를 판마다 고른다(core/layouts.js). 길이 아닌 칸은 모두 발판. 체력 배율은 모양마다 따로(tools/maps/calibrate.mjs, 균형 봇 40판)
    layouts: [
      { waypoints: [[4, 0], [4, 3], [6, 3], [6, 5], [2, 5], [2, 3], [0, 3], [0, 7], [2, 7], [2, 9], [6, 9], [6, 7]], hpMult: 1 },
      { waypoints: [[1, 0], [6, 0], [6, 2], [3, 2], [3, 4], [5, 4], [5, 9], [2, 9], [2, 6], [0, 6], [0, 9]], hpMult: 1 },
      { waypoints: [[4, 0], [6, 0], [6, 3], [2, 3], [2, 0], [0, 0], [0, 5], [2, 5], [2, 8], [6, 8], [6, 6]], hpMult: 1 },
      { waypoints: [[2, 0], [6, 0], [6, 3], [1, 3], [1, 5], [5, 5], [5, 7], [1, 7], [1, 9], [5, 9]], hpMult: 1 },
      { waypoints: [[4, 0], [1, 0], [1, 3], [6, 3], [6, 8], [3, 8], [3, 6], [0, 6], [0, 9], [2, 9]], hpMult: 1 },
      { waypoints: [[4, 0], [2, 0], [2, 3], [0, 3], [0, 7], [3, 7], [3, 4], [5, 4], [5, 9], [0, 9]], hpMult: 1 },
      { waypoints: [[4, 0], [1, 0], [1, 2], [5, 2], [5, 4], [0, 4], [0, 6], [5, 6], [5, 9], [1, 9]], hpMult: 1 },
      { waypoints: [[3, 0], [5, 0], [5, 3], [1, 3], [1, 5], [6, 5], [6, 9], [3, 9], [3, 7], [0, 7], [0, 9]], hpMult: 1 },
    ],
    look: { ground: ['#d8bf92', '#cdb284'], lane: 'rgba(150,110,60,0.24)', top: ['#ece4d2', '#ddd3bd'], side: '#8a8276', seam: 'stone', props: 'rock' },
  },
  {
    id: 'forest',
    name: '중급',
    place: '숲',
    theme: 'minhwa',
    bossAbilities: true,
    cols: 7,
    rows: 10,
    blocked: [],
    // 길 모양 8개 중 하나를 판마다 고른다(core/layouts.js). 길이 아닌 칸은 모두 발판. 체력 배율은 모양마다 따로(tools/maps/calibrate.mjs, 균형 봇 40판)
    layouts: [
      { waypoints: [[0, 0], [0, 4], [3, 4], [3, 1], [6, 1], [6, 6], [3, 6], [3, 9], [1, 9]], hpMult: 1.9 },
      { waypoints: [[4, 0], [6, 0], [6, 3], [2, 3], [2, 6], [5, 6], [5, 8], [0, 8], [0, 5]], hpMult: 1.85 },
      { waypoints: [[2, 0], [2, 4], [4, 4], [4, 2], [6, 2], [6, 6], [2, 6], [2, 9], [6, 9]], hpMult: 2 },
      { waypoints: [[6, 0], [6, 2], [1, 2], [1, 4], [5, 4], [5, 7], [1, 7], [1, 9], [5, 9]], hpMult: 2.05 },
      { waypoints: [[0, 0], [0, 4], [2, 4], [2, 0], [6, 0], [6, 5], [4, 5], [4, 8], [0, 8]], hpMult: 2.1 },
      { waypoints: [[1, 0], [3, 0], [3, 2], [6, 2], [6, 5], [2, 5], [2, 7], [5, 7], [5, 9], [2, 9]], hpMult: 1.8 },
      { waypoints: [[1, 0], [5, 0], [5, 3], [2, 3], [2, 7], [4, 7], [4, 5], [6, 5], [6, 8]], hpMult: 1.65 },
      { waypoints: [[1, 0], [4, 0], [4, 4], [1, 4], [1, 9], [3, 9], [3, 6], [6, 6], [6, 9]], hpMult: 1.85 },
    ],
    look: { ground: ['#c9b07c', '#bda36f'], lane: 'rgba(110,80,40,0.26)', top: ['#a9c977', '#98ba66'], side: '#6b4a2e', seam: 'earth', props: 'pine' },
  },
  // 고급 바다: 물길. 먹구멍(소용돌이)이 판 안쪽에 있기도 하다
  {
    id: 'canyon',
    name: '고급',
    place: '바다',
    theme: 'minhwa',
    bossAbilities: true,
    cols: 7,
    rows: 10,
    blocked: [],
    // 길 모양 8개 중 하나를 판마다 고른다(core/layouts.js). 길이 아닌 칸은 모두 발판. 체력 배율은 모양마다 따로(tools/maps/calibrate.mjs, 균형 봇 40판)
    layouts: [
      { waypoints: [[6, 0], [6, 3], [2, 3], [2, 0], [0, 0], [0, 5], [3, 5], [3, 8]], hpMult: 2.35 },
      { waypoints: [[5, 0], [1, 0], [1, 3], [5, 3], [5, 6], [0, 6], [0, 9], [2, 9]], hpMult: 2.45 },
      { waypoints: [[1, 0], [1, 4], [4, 4], [4, 1], [6, 1], [6, 6], [1, 6], [1, 8]], hpMult: 2.65 },
      { waypoints: [[2, 0], [2, 2], [6, 2], [6, 7], [3, 7], [3, 9], [1, 9], [1, 5], [4, 5]], hpMult: 2.65 },
      { waypoints: [[6, 0], [6, 3], [1, 3], [1, 8], [4, 8], [4, 5], [6, 5], [6, 8]], hpMult: 2.55 },
      { waypoints: [[3, 0], [6, 0], [6, 3], [2, 3], [2, 5], [5, 5], [5, 7], [0, 7], [0, 5]], hpMult: 2.6 },
      { waypoints: [[5, 0], [1, 0], [1, 4], [4, 4], [4, 6], [2, 6], [2, 8], [6, 8], [6, 6]], hpMult: 2.5 },
      { waypoints: [[1, 0], [1, 2], [4, 2], [4, 7], [1, 7], [1, 9], [6, 9], [6, 6]], hpMult: 2.15 },
    ],
    look: { ground: ['#86b6cf', '#79a9c3'], lane: 'rgba(255,255,255,0.2)', water: true, top: ['#deb27a', '#cf9f66'], side: '#7a5530', seam: 'plank', props: 'reed' },
  },
  // 최상급 설산(§91): 고급을 깨면 열린다. 눈 덮인 땅, 설산 전용 몬스터·보스(core/waves.js map.waves)
  {
    id: 'snow',
    name: '최상급',
    place: '설산',
    theme: 'minhwa',
    bossAbilities: true,
    cols: 7,
    rows: 10,
    blocked: [],
    // 길 모양 8개 (tools/maps/gen.mjs snow, 씨앗 91·7). 체력 배율은 tools/maps/calibrate.mjs snow 30 (균형 봇 승률 약 35%)
    layouts: [
      { waypoints: [[1, 0], [1, 2], [3, 2], [3, 6], [0, 6], [0, 9], [5, 9], [5, 5]], hpMult: 2.5 },
      { waypoints: [[6, 0], [2, 0], [2, 4], [0, 4], [0, 7], [3, 7], [3, 9], [0, 9]], hpMult: 1.9 },
      { waypoints: [[3, 0], [3, 4], [1, 4], [1, 8], [4, 8], [4, 6], [6, 6], [6, 2]], hpMult: 2.45 },
      { waypoints: [[3, 0], [6, 0], [6, 3], [2, 3], [2, 5], [6, 5], [6, 9], [4, 9]], hpMult: 1.95 },
      { waypoints: [[2, 0], [5, 0], [5, 5], [0, 5], [0, 9], [3, 9], [3, 7], [5, 7]], hpMult: 2.4 },
      { waypoints: [[6, 0], [6, 3], [2, 3], [2, 7], [4, 7], [4, 9], [0, 9], [0, 6]], hpMult: 2.2 },
      { waypoints: [[4, 0], [0, 0], [0, 3], [5, 3], [5, 8], [0, 8], [0, 5], [2, 5]], hpMult: 3.2 },
      { waypoints: [[1, 0], [5, 0], [5, 4], [2, 4], [2, 6], [0, 6], [0, 8], [4, 8]], hpMult: 2.3 },
    ],
    // 15웨이브 창귀, 30웨이브 장산범. 눈덩이 요괴 3웨이브부터 3마리, 서리 귀신 8웨이브부터 3마리
    waves: {
      bosses: ['boss', 'slimeKing', 'changgwi', 'lavaGolem', 'shadowWolf', 'jangsanbeom'],
      swaps: [{ type: 'snowball', from: 3, count: 3 }, { type: 'frost', from: 8, count: 3 }],
    },
    look: { ground: ['#e8eef3', '#dce5ed'], lane: 'rgba(110,140,185,0.28)', top: ['#f8fafc', '#e3ebf2'], side: '#7d8ea3', seam: 'stone', props: 'snowPine', snow: true },
  },
];

// 0번 길 모양을 기본으로 깔아 둔다 (판을 시작할 때는 core/layouts.js withLayout으로 바꿔 입힌다)
for (const m of MAPS) {
  Object.assign(m, { waypoints: m.layouts[0].waypoints, hpMult: m.layouts[0].hpMult, layout: 0 });
  m.blocks = fillBlocks(m);
}
