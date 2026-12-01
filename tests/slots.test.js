import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROTO_MAPS, MAPS } from '../js/data/maps.js';
import { canBuild, pathCells, cellKey } from '../js/core/path.js';
import { createGame, emptyCells, summonTower, addTower } from '../js/core/game.js';

const proto = PROTO_MAPS.minhwa;
const slotKeys = (map) => {
  const s = new Set();
  for (const b of map.blocks) for (let c = b.c0; c <= b.c1; c++) for (let r = b.r0; r <= b.r1; r++) s.add(cellKey(c, r));
  return s;
};

test('민화 시험 맵: 세로 7x10, 높은 단 3개, 단은 길과 겹치지 않는다', () => {
  assert.equal(proto.cols, 7);
  assert.equal(proto.rows, 10);
  assert.equal(proto.blocks.length, 3);
  const path = pathCells(proto);
  for (const k of slotKeys(proto)) assert.ok(!path.has(k), `단 칸 ${k}가 길 위에 있다`);
});

test('높은 단이 있는 맵은 단 위 칸에만 놓을 수 있다', () => {
  const slots = slotKeys(proto);
  for (let c = 0; c < proto.cols; c++) {
    for (let r = 0; r < proto.rows; r++) {
      assert.equal(canBuild(proto, c, r, new Set()), slots.has(cellKey(c, r)), `${c},${r}`);
    }
  }
});

test('빈 자리 = 단 위의 빈 칸 전부 (길 옆 규칙은 쓰지 않는다)', () => {
  const g = createGame(proto);
  assert.equal(emptyCells(g).length, slotKeys(proto).size);
  const [c, r] = emptyCells(g)[0];
  addTower(g, 'squirrel', c, r);
  assert.equal(emptyCells(g).length, slotKeys(proto).size - 1);
});

test('소환은 늘 단 위에 놓인다', () => {
  const g = createGame(proto);
  g.gold = 1e6;
  const slots = slotKeys(proto);
  let seed = 1;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 30; i++) {
    const t = summonTower(g, rng);
    assert.ok(slots.has(cellKey(t.col, t.row)));
  }
});

test('예전 맵 3개는 시험 맵 규칙의 영향을 받지 않는다 (높은 단 없음)', () => {
  for (const m of MAPS) assert.equal(m.blocks, undefined);
});

test('시험 맵 3개(초급 돌산·중급 숲·고급 바다): 단은 길과 겹치지 않고, 모든 단 칸에 놓을 수 있다', () => {
  const list = Object.values(PROTO_MAPS);
  assert.deepEqual(list.map((m) => m.place), ['돌산', '숲', '바다']);
  for (const m of list) {
    assert.equal(m.cols, 7);
    assert.equal(m.rows, 10);
    const path = pathCells(m);
    const slots = slotKeys(m);
    for (const k of slots) assert.ok(!path.has(k), `${m.id} 단 칸 ${k}가 길 위`);
    const g = createGame(m);
    assert.equal(emptyCells(g).length, slots.size, m.id);
    assert.ok(slots.size >= 30, `${m.id} 자리 ${slots.size}`);
    assert.ok(m.look && m.look.kind, `${m.id} 모양`);
  }
});
