import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { pathCells, inBlock, canBuild } from '../js/core/path.js';
import { withLayout, pickLayout, allLayouts } from '../js/core/layouts.js';
import { createGame } from '../js/core/game.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const key = (c, r) => `${c},${r}`;

test('맵마다 길 모양이 8개씩 있다', () => {
  for (const m of MAPS) assert.equal(m.layouts.length, 8, m.id);
  assert.equal(allLayouts().length, 24);
});

for (const m of MAPS) {
  m.layouts.forEach((_, i) => {
    const L = withLayout(m, i);
    const name = `${m.id}#${i}`;
    test(`${name}: 문은 맨 윗줄, 길은 격자 안에서 가로·세로로만 잇는다`, () => {
      assert.equal(L.waypoints[0][1], 0);
      for (const [c, r] of L.waypoints) assert.ok(c >= 0 && c < 7 && r >= 0 && r < 10);
      for (let k = 1; k < L.waypoints.length; k++) {
        const [c0, r0] = L.waypoints[k - 1], [c1, r1] = L.waypoints[k];
        assert.ok((c0 === c1) !== (r0 === r1), `선분 ${k}`);
      }
    });
    test(`${name}: 길끼리 붙지 않는다(이웃한 길 칸은 바로 앞뒤 칸뿐)`, () => {
      const order = [];
      for (let k = 1; k < L.waypoints.length; k++) {
        const [c0, r0] = L.waypoints[k - 1], [c1, r1] = L.waypoints[k];
        const n = Math.abs(c1 - c0) + Math.abs(r1 - r0);
        for (let s = k === 1 ? 0 : 1; s <= n; s++) order.push(key(c0 + Math.sign(c1 - c0) * s, r0 + Math.sign(r1 - r0) * s));
      }
      assert.equal(new Set(order).size, order.length, '같은 칸을 두 번 지난다');
      const idx = new Map(order.map((k, j) => [k, j]));
      for (const [k, j] of idx) {
        const [c, r] = k.split(',').map(Number);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const o = idx.get(key(c + dc, r + dr));
          if (o !== undefined) assert.equal(Math.abs(o - j), 1, `${k} 옆에 다른 길`);
        }
      }
    });
    test(`${name}: 맨 아랫줄을 뺀 길 아닌 칸은 모두 발판이고, 맨 아랫줄에는 소환할 수 없다(판 끝에 걸려 잘려 보임)`, () => {
      const path = pathCells(L);
      for (let c = 0; c < 7; c++) for (let r = 0; r < 10; r++) {
        const slot = r < 9 && !path.has(key(c, r));
        assert.equal(inBlock(L, c, r), slot, `${c},${r}`);
        assert.equal(canBuild(L, c, r, new Set()), slot, `${c},${r}`);
      }
    });
    test(`${name}: 몬스터 체력 배율이 있다`, () => {
      assert.ok(L.hpMult > 0 && L.hpMult < 5);
      assert.equal(L.layout, i);
      assert.equal(L.id, m.id);
    });
  });
}

test('withLayout: 없는 번호는 null', () => {
  assert.equal(withLayout(MAPS[0], 8), null);
  assert.equal(withLayout(MAPS[0], -1), null);
  assert.equal(withLayout(MAPS[0], 1.5), null);
});

test('pickLayout: 범위 안에서 고르고 바로 전 모양은 다시 안 나온다', () => {
  const m = MAPS[0];
  let s = 1;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const seen = new Set();
  for (let k = 0; k < 200; k++) {
    const i = pickLayout(m, rng, 3);
    assert.ok(Number.isInteger(i) && i >= 0 && i < 8);
    assert.notEqual(i, 3);
    seen.add(i);
  }
  assert.equal(seen.size, 7);
  assert.equal(pickLayout(m, () => 0.999), 7);
  assert.equal(pickLayout(m, () => 0), 0);
});

test('이어하기는 길 모양 번호를 저장하고 그 모양으로 되살린다', () => {
  const g = createGame(withLayout(MAPS[1], 5));
  const snap = snapshotGame(g);
  assert.equal(snap.layout, 5);
  const back = restoreGame(snap);
  assert.equal(back.map.layout, 5);
  assert.deepEqual(back.map.waypoints, MAPS[1].layouts[5].waypoints);
  assert.equal(back.map.hpMult, MAPS[1].layouts[5].hpMult);
  assert.equal(restoreGame({ ...snap, layout: 99 }), null);
  assert.equal(restoreGame({ ...snap, layout: undefined }), null);
});
