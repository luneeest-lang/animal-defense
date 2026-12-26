import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINHWA_SPRITES as M } from '../js/data/minhwaSprites.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';
import { ENEMY_LOOK } from '../js/data/sprites.js';

// docs/art-bible.md 5·8절: 32x32 16색 이하(신수 64x64 29색 이하), 아군 먹색·요괴 남색 테두리, 발은 맨 아랫줄
const check = (rows, size, palette, name, maxColors = 16) => {
  assert.equal(rows.length, size, `${name} 높이`);
  for (const row of rows) {
    assert.equal(row.length, size, `${name} 너비`);
    for (const ch of row) assert.ok(ch === '.' || palette[ch], `${name}: 팔레트에 없는 글자 ${ch}`);
  }
  const used = new Set(rows.join('').replace(/\./g, ''));
  assert.ok(used.size <= maxColors, `${name} 색 ${used.size}개`);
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

test('민화 해태: 64x64, 먹색 테두리', () => {
  const m = M.mythics.haetae;
  check(m.rows, 64, m.palette, '해태', 29);
  assert.equal(m.palette.K, '#2a2420');
});

test('민화 그림이 모든 동물(4단계)·신수·몬스터에 있다', () => {
  for (const id of Object.keys(TOWERS)) {
    const a = M.animals[id];
    assert.ok(a, `동물 ${id}`);
    assert.equal(a.levels.length, 4);
    a.levels.forEach((rows, i) => check(rows, 32, a.palette, `${id} ${i}`));
    // 아기→청년→성체는 커진다. 각성은 금빛 구름·빛으로 구별되고, 옆으로 넓은 동물(뱀)은 폭 32칸에 걸려 성체와 같은 높이일 수 있다
    const hs = a.levels.map(height);
    for (let i = 1; i < 3; i++) assert.ok(hs[i] > hs[i - 1], `${id} 높이 ${hs}`);
    assert.ok(hs[3] >= hs[2], `${id} 높이 ${hs}`);
    assert.equal(a.palette.K, '#2a2420');
  }
  for (const id of Object.keys(MYTHICS)) {
    assert.ok(M.mythics[id], `신수 ${id}`);
    check(M.mythics[id].rows, 64, M.mythics[id].palette, id, 29);
  }
  for (const sprite of new Set(Object.values(ENEMY_LOOK).map((l) => l.sprite))) {
    const e = M.enemies[sprite];
    assert.ok(e, `몬스터 ${sprite}`);
    e.frames.forEach((rows, i) => check(rows, ['duoksini', 'gangcheori'].includes(sprite) ? 48 : 32, e.palette, `${sprite} ${i}`, ['duoksini', 'gangcheori'].includes(sprite) ? 24 : 16));
    assert.equal(e.palette.K, '#1c2140');
  }
});

test('정령 5종은 매끈한 원본 그림(§84): 4단계 WebP, 96칸 상자', async () => {
  const { SPIRIT_ART, SPIRIT_SIZE } = await import('../js/data/spiritArt.js');
  assert.equal(SPIRIT_SIZE, 96);
  for (const id of Object.keys(TOWERS)) {
    assert.equal(SPIRIT_ART[id]?.length, 4, id);
    for (const url of SPIRIT_ART[id]) assert.match(url, /^data:image\/webp;base64,/);
  }
});
