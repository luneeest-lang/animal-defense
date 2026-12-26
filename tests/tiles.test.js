import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { TILES } from '../js/data/tiles.js';

test('맵은 초급(돌산), 중급(숲), 고급(바다), 최상급(설산) 순서이고 id는 그대로다 (세로 민화 맵, 발판 재질은 돌·풀밭·나무 부두·눈 덮인 돌, 바다는 물길)', () => {
  assert.deepEqual(MAPS.map((m) => m.theme), ['minhwa', 'minhwa', 'minhwa', 'minhwa']);
  assert.deepEqual(MAPS.map((m) => m.look.seam), ['stone', 'earth', 'plank', 'stone']);
  assert.deepEqual(MAPS.map((m) => !!m.look.water), [false, false, true, false]);
  assert.deepEqual(MAPS.map((m) => !!m.look.snow), [false, false, false, true]);
  assert.deepEqual(MAPS.map((m) => m.name), ['초급', '중급', '고급', '최상급']);
  assert.deepEqual(MAPS.map((m) => m.place), ['돌산', '숲', '바다', '설산']);
  assert.deepEqual(MAPS.map((m) => m.id), ['meadow', 'forest', 'canyon', 'snow']);
});

test('돌산, 숲, 바다 테마에 필요한 타일이 모두 있다', () => {
  for (const name of ['mountainGround', 'mountainPath', 'mountainBoulder', 'forestGrass', 'forestPath', 'forestTree', 'seaWater', 'seaPlank', 'seaReef', 'seaRaft']) {
    assert.ok(TILES[name], `${name} missing`);
  }
  assert.equal(TILES.forestGrass.variants.length, 5);
  for (const frames of TILES.seaWater.variants) {
    assert.equal(frames.length, 2);
    assert.notDeepEqual(frames[0], frames[1], '물결 두 프레임이 같다');
  }
});

test('타일은 16x16(또는 새로 그린 32x32)이고 한 타일의 무늬·프레임 크기가 같으며 팔레트에 없는 글자를 쓰지 않는다', () => {
  for (const [name, def] of Object.entries(TILES)) {
    for (const color of Object.values(def.palette)) assert.match(color, /^#[0-9a-f]{6}$/i);
    assert.ok(def.variants.length > 0, `${name} variants`);
    const size = def.variants[0][0].length;
    assert.ok(size === 16 || size === 32, `${name} size ${size}`);
    for (const frames of def.variants) {
      assert.ok(frames.length > 0);
      for (const rows of frames) {
        assert.equal(rows.length, size, `${name} rows`);
        for (const row of rows) {
          assert.equal(row.length, size, `${name} width`);
          for (const ch of row) assert.ok(ch === '.' || ch in def.palette, `${name} unknown ${ch}`);
        }
      }
    }
  }
});

test('바닥 타일은 빈틈 없이 칸을 덮는다', () => {
  for (const name of ['mountainGround', 'mountainPath', 'forestGrass', 'forestPath', 'seaWater', 'seaPlank']) {
    for (const frames of TILES[name].variants) {
      for (const rows of frames) assert.ok(!rows.join('').includes('.'), `${name} has transparent pixels`);
    }
  }
});

test('몬스터 체력 배율은 길 모양마다 따로: 초급이 가장 낮고, 다음 맵일수록 높다 (tools/maps/calibrate.mjs, §134)', () => {
  const hp = MAPS.map((m) => m.layouts.map((l) => l.hpMult));
  const avg = hp.slice(0, 3).map((v) => v.reduce((a, b) => a + b) / v.length);
  assert.ok(hp[0].every((v) => v >= 1.5 && v <= 2.2), '초급도 싱겁지 않되 처음 하는 사람이 이길 만하게');
  assert.ok(Math.min(...hp[1]) > Math.max(...hp[0]) && avg[1] < avg[2]);
});
