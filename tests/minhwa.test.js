import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINHWA_SPRITES as M } from '../js/data/minhwaSprites.js';

// docs/art-bible.md 5·8절: 32x32(신수 40x40), 16색 이하, 아군 먹색·요괴 남색 테두리, 발은 맨 아랫줄
const check = (rows, size, palette, name) => {
  assert.equal(rows.length, size, `${name} 높이`);
  for (const row of rows) {
    assert.equal(row.length, size, `${name} 너비`);
    for (const ch of row) assert.ok(ch === '.' || palette[ch], `${name}: 팔레트에 없는 글자 ${ch}`);
  }
  const used = new Set(rows.join('').replace(/\./g, ''));
  assert.ok(used.size <= 16, `${name} 색 ${used.size}개`);
  assert.ok(rows[size - 1].replace(/\./g, '').length > 0, `${name}: 발이 맨 아랫줄에 닿아야 한다`);
};
const height = (rows) => rows.length - rows.findIndex((r) => r.replace(/\./g, '').length > 0);

test('민화 다람쥐: 32x32 네 단계, 단계마다 커진다, 먹색 테두리', () => {
  const s = M.animals.squirrel;
  assert.equal(s.levels.length, 4);
  s.levels.forEach((rows, i) => check(rows, 32, s.palette, `다람쥐 ${i}`));
  const hs = s.levels.map(height);
  for (let i = 1; i < 4; i++) assert.ok(hs[i] > hs[i - 1], `높이 ${hs}`);
  assert.equal(s.palette.K, '#2a2420');
});

test('민화 도깨비 졸개: 32x32 걷기 두 프레임, 남색 테두리', () => {
  const e = M.enemies.soldier;
  assert.equal(e.frames.length, 2);
  e.frames.forEach((rows, i) => check(rows, 32, e.palette, `도깨비 ${i}`));
  assert.notDeepEqual(e.frames[0], e.frames[1]);
  assert.equal(e.palette.K, '#1c2140');
});

test('민화 해태: 40x40, 먹색 테두리', () => {
  const m = M.mythics.haetae;
  check(m.rows, 40, m.palette, '해태');
  assert.equal(m.palette.K, '#2a2420');
});
