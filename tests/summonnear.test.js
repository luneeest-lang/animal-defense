import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { createGame, addTower, summonTower, emptyCells } from '../js/core/game.js';

// 소환 자리는 빈칸 전체에서 무작위(§69). 짝 옆에 모아 두면 세로 단에서 한 줄이 한 종류로 채워져
// "1열은 다람쥐만 나온다"처럼 보였다. 튜토리얼 두 번째 소환(종류를 정한 소환)만 짝 옆에 놓는다
const dist = (a, b) => Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));

test('같은 아기 동물이 있어도 소환 자리는 빈칸 전체에서 무작위로 고른다', () => {
  for (const map of MAPS) {
    const g = createGame(map);
    g.gold = 1e6;
    const cells = emptyCells(g);
    addTower(g, 'squirrel', ...cells[0]);
    const left = emptyCells(g);
    const seq = [0, 0.999]; // 종류는 다람쥐, 자리는 마지막 빈칸
    let k = 0;
    const t = summonTower(g, () => seq[k++]);
    assert.equal(t.type, 'squirrel');
    assert.deepEqual([t.col, t.row], left[left.length - 1], map.id);
  }
});

test('같은 종류를 여러 번 소환해도 한 단에 모이지 않고 여러 단에 흩어진다', () => {
  const map = MAPS[2];
  let s = 12345;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = createGame(map);
  g.gold = 1e9;
  const blockOf = (t) => map.blocks.findIndex((b) => t.col >= b.c0 && t.col <= b.c1 && t.row >= b.r0 && t.row <= b.r1);
  const blocks = new Set();
  for (let i = 0; i < 12; i++) {
    const t = summonTower(g, rng);
    if (t.type === 'squirrel') blocks.add(blockOf(t));
  }
  assert.ok(blocks.size >= 2, `다람쥐가 ${blocks.size}개 단에만 있다`);
});

test('짝이 없으면(다른 종류이거나 단계가 다르면) 예전처럼 아무 빈칸에나 소환된다', () => {
  const g = createGame(MAPS[0]);
  g.gold = 1e6;
  const cells = emptyCells(g);
  addTower(g, 'elephant', ...cells[0]);
  addTower(g, 'squirrel', ...cells[1], 1);
  const seen = new Set();
  let k = 0;
  const seq = [0, 0.99, 0, 0.5, 0, 0.01];
  for (let i = 0; i < 3; i++) {
    const g2 = createGame(MAPS[0]);
    g2.gold = 1e6;
    addTower(g2, 'squirrel', ...cells[1], 1);
    const t = summonTower(g2, () => seq[(k++) % seq.length]);
    seen.add(`${t.col},${t.row}`);
  }
  assert.ok(seen.size > 1, '여러 자리에 놓여야 한다');
});

test('종류를 정해 소환할 수 있고(튜토리얼 두 번째 소환), 그 짝 옆에 놓인다', () => {
  const g = createGame(MAPS[0]);
  g.gold = 1e6;
  const cells = emptyCells(g);
  const first = addTower(g, 'penguin', ...cells[Math.floor(cells.length / 3)]);
  const t = summonTower(g, () => 0.99, 'penguin');
  assert.equal(t.type, 'penguin');
  assert.equal(dist(t, first), 1);
});

test('종류가 null이면(튜토리얼 첫 소환) 무작위 종류로 소환된다', () => {
  const g = createGame(MAPS[0]);
  g.gold = 1e6;
  assert.ok(summonTower(g, () => 0.3, null));
});
