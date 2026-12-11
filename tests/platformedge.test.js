import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platformRect } from '../js/ui/minhwaBoard.js';

// 발판 끝 칸도 칸 전체가 윗면이어야 동물 받침이 절벽 옆면에 걸치지 않는다.
// 옆면(두께)은 칸 밖, 아래 칸(길·물) 쪽으로 내려 그린다.
const cell = 100;
const set = (...cs) => { const s = new Set(cs.map(([c, r]) => `${c},${r}`)); return (c, r) => s.has(`${c},${r}`); };

test('아래가 빈 발판 칸: 윗면은 칸을 꽉 채운다', () => {
  const has = set([0, 0]);
  const top = platformRect(has, 0, 0, cell, false);
  assert.equal(top.y0, 0);
  assert.equal(top.y1, cell);
});

test('아래가 빈 발판 칸: 옆면은 칸 아래로 늘어진다', () => {
  const has = set([0, 0]);
  const full = platformRect(has, 0, 0, cell, true);
  assert.ok(full.y1 > cell, `옆면 끝 ${full.y1}`);
  assert.ok(full.y1 <= cell * 1.3, '아래 칸을 너무 많이 가리지 않는다');
});

test('아래에 발판이 이어지면 옆면이 없다', () => {
  const has = set([0, 0], [0, 1]);
  assert.equal(platformRect(has, 0, 0, cell, true).y1, cell);
  assert.equal(platformRect(has, 0, 0, cell, false).y1, cell);
});
