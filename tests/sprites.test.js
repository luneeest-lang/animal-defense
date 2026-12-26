import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../js/data/enemies.js';
import { SPRITES, SPRITE_SIZE, ENEMY_LOOK, enemyLook } from '../js/data/sprites.js';
import { MINHWA_SPRITES } from '../js/data/minhwaSprites.js';

test('모든 적 종류에 그림과 크기가 정해져 있다', () => {
  for (const type of Object.keys(ENEMIES)) {
    const look = ENEMY_LOOK[type];
    assert.ok(look, `${type} look missing`);
    // 설산(§91) 요괴처럼 민화 그림만 있는 종류도 있다
    assert.ok(SPRITES[look.sprite] || MINHWA_SPRITES.enemies[look.sprite], `${type} sprite ${look.sprite} missing`);
    assert.ok(look.size > 0 && look.size <= 2.3, `${type} size ${look.size}`);
  }
});

// 옛 그림은 16x16(구울 때 2배로 다듬는다), 새로 그린 그림은 처음부터 32x32
const HD = SPRITE_SIZE * 2;
const okSize = (n) => n === SPRITE_SIZE || n === HD;

test('스프라이트는 16x16(또는 새로 그린 32x32) 프레임 2개이고 팔레트에 없는 글자를 쓰지 않는다', () => {
  assert.equal(SPRITE_SIZE, 16);
  for (const [name, def] of Object.entries(SPRITES)) {
    for (const [ch, color] of Object.entries(def.palette)) {
      assert.equal(ch.length, 1, `${name} palette key ${ch}`);
      assert.match(color, /^#[0-9a-f]{6}$/i, `${name} color ${color}`);
    }
    assert.equal(def.frames.length, 2, `${name} frames`);
    const size = def.frames[0].length;
    assert.ok(okSize(size), `${name} size ${size}`);
    for (const rows of def.frames) {
      assert.equal(rows.length, size, `${name} rows`);
      for (const row of rows) {
        assert.equal(row.length, size, `${name} row width: ${row}`);
        for (const ch of row) assert.ok(ch === '.' || ch in def.palette, `${name} unknown char ${ch}`);
      }
    }
  }
});

test('두 프레임은 서로 다르고 그림이 비어 있지 않다', () => {
  for (const [name, def] of Object.entries(SPRITES)) {
    const [a, b] = def.frames;
    assert.notDeepEqual(a, b, `${name} frames identical`);
    assert.ok(a.join('').replace(/\./g, '').length > 30, `${name} nearly empty`);
  }
});

test('동물 타워 도트는 아기, 청년, 성체, 각성 네 장이고 점점 커진다', async () => {
  const { ANIMAL_SPRITES } = await import('../js/data/animals.js');
  const { TOWERS } = await import('../js/data/towers.js');
  assert.deepEqual(Object.keys(ANIMAL_SPRITES).sort(), Object.keys(TOWERS).sort());
  for (const [name, def] of Object.entries(ANIMAL_SPRITES)) {
    assert.equal(def.levels.length, 4, `${name} levels`);
    const size = def.levels[0].length;
    assert.ok(okSize(size), `${name} size ${size}`);
    for (const rows of def.levels) {
      assert.equal(rows.length, size, `${name} levels differ in size`);
      for (const row of rows) {
        assert.equal(row.length, size, `${name} width`);
        for (const ch of row) assert.ok(ch === '.' || ch in def.palette, `${name} unknown ${ch}`);
      }
    }
    // 아기, 청년, 성체는 모습이 다르고, 각성은 성체에 왕관을 쓰고 화면에서 오라를 더한다
    assert.notDeepEqual(def.levels[0], def.levels[1], `${name} baby = youth`);
    assert.notDeepEqual(def.levels[1], def.levels[2], `${name} youth = adult`);
    assert.notDeepEqual(def.levels[3], def.levels[2], `${name} awakened = adult`);
    assert.ok(def.levels[3].join('').includes('z') && !def.levels[2].join('').includes('z'), `${name} crown only when awakened`);
    const filled = (rows) => rows.join('').replace(/\./g, '').length;
    assert.ok(filled(def.levels[0]) < filled(def.levels[1]) && filled(def.levels[1]) < filled(def.levels[2]), `${name} should grow`);
  }
});

test('성장 단계 이름과 오라 색이 모든 타워에 정해져 있다', async () => {
  const { TOWERS, STAGE_NAMES, AURA_COLORS } = await import('../js/data/towers.js');
  assert.deepEqual(STAGE_NAMES, ['아기', '청년', '성체', '각성']);
  for (const id of Object.keys(TOWERS)) assert.match(AURA_COLORS[id], /^#[0-9a-f]{6}$/i, id);
});

test('신화 동물 그림: 5종 모두 20x20(또는 직접 그린 40x40)이고 팔레트에 없는 글자를 쓰지 않는다', async () => {
  const { MYTHIC_SPRITES, MYTHIC_SIZE, MYTHIC_NATIVE } = await import('../js/data/mythicSprites.js');
  const { MYTHICS } = await import('../js/data/mythics.js');
  assert.equal(MYTHIC_SIZE, 20);
  assert.deepEqual(Object.keys(MYTHIC_SPRITES).sort(), Object.keys(MYTHICS).sort());
  for (const [name, def] of Object.entries(MYTHIC_SPRITES)) {
    const size = def.rows.length;
    assert.ok(size === MYTHIC_SIZE || size === MYTHIC_NATIVE, `${name}: ${size}`);
    for (const row of def.rows) {
      assert.equal(row.length, size, `${name}: ${row}`);
      for (const ch of row) assert.ok(ch === '.' || ch in def.palette, `${name} unknown ${ch}`);
    }
    assert.ok(def.rows.join('').replace(/\./g, '').length > 120, `${name} nearly empty`);
  }
});

test('눈덩이 요괴는 커진 만큼 화면 그림도 커진다', () => {
  assert.equal(enemyLook({ type: 'snowball' }), ENEMY_LOOK.snowball);
  const big = enemyLook({ type: 'snowball', grown: 0.5 });
  assert.ok(Math.abs(big.size - ENEMY_LOOK.snowball.size * 1.35) < 1e-9);
  assert.equal(enemyLook({ type: 'tank' }).size, ENEMY_LOOK.tank.size);
});
