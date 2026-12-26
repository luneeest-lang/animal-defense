import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_MEADOW } from './fixtures.js';
import { TRAITS, TRAIT_POWER } from '../js/data/traits.js';
import { TOWERS } from '../js/data/towers.js';
import {
  createGame, addTower, mergeTowers, chooseTrait, step, callNextWave, effectiveStats, spawnEnemy,
} from '../js/core/game.js';
import { damageEnemy } from '../js/core/enemies.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';
import { withLayout } from '../js/core/layouts.js';
import { MAPS } from '../js/data/maps.js';

// 고정 초급 맵: (3,1) 발판 바로 아래 2줄이 길(오른쪽→왼쪽). 길 거리 5가 (3.5, 2.5)
const oneWave = [{ number: 1, groups: [{ type: 'soldier', count: 1, interval: 1 }] }];
const always = (v) => () => v;

function setup(type, { trait } = {}) {
  const g = createGame(FIXED_MEADOW, oneWave);
  g.rng = always(0.99);
  const t = addTower(g, type, 3, 1, 3);
  if (trait) g.traits[type] = trait;
  return { g, t };
}
// 길 위 dist 지점에 체력이 아주 많은 몬스터
function foe(g, dist, type = 'soldier') {
  const e = spawnEnemy(g, type, 1, dist);
  e.hp = e.maxHp = 1e6;
  return e;
}
// 동물이 딱 한 번 쏘게 한다(몬스터는 거의 움직이지 않는다)
function shootOnce(g, t) {
  t.cooldown = 0;
  step(g, 0.001);
}
const lost = (e) => 1e6 - e.hp;

test('동물 5종 모두 특성 두 개(a·b)가 있고 아이콘·이름·설명이 있다', () => {
  assert.deepEqual(Object.keys(TRAITS).sort(), Object.keys(TOWERS).sort());
  for (const [id, pair] of Object.entries(TRAITS)) {
    for (const k of ['a', 'b']) {
      const tr = pair[k];
      assert.ok(tr.icon && tr.name && tr.desc, `${id}.${k}`);
    }
  }
});

test('그 종류가 처음 각성(합성 4단계)하면 특성 고르기가 뜨고, 고를 때까지 게임이 멈춘다', () => {
  const g = createGame(FIXED_MEADOW, oneWave);
  const a = addTower(g, 'squirrel', 1, 0, 2);
  const b = addTower(g, 'squirrel', 2, 0, 2);
  mergeTowers(g, a.id, b.id, always(0)); // 합성 결과 종류는 무작위: 0이면 첫 동물(다람쥐)
  assert.equal(b.level, 3);
  assert.equal(g.traitChoice, 'squirrel');
  const cd = g.countdown;
  step(g, 1);
  assert.equal(g.countdown, cd);
  assert.equal(callNextWave(g), 0);
  assert.equal(chooseTrait(g, 'b'), true);
  assert.equal(g.traits.squirrel, 'b');
  assert.equal(g.traitChoice, null);
  step(g, 1);
  assert.ok(g.countdown < cd);
});

test('특성은 한 번만: 같은 종류가 또 각성해도 다시 묻지 않는다. 없는 선택은 거절', () => {
  const g = createGame(FIXED_MEADOW, oneWave);
  assert.equal(chooseTrait(g, 'a'), false); // 고를 것이 없다
  const a = addTower(g, 'squirrel', 1, 0, 2);
  const b = addTower(g, 'squirrel', 2, 0, 2);
  mergeTowers(g, a.id, b.id, always(0));
  assert.equal(chooseTrait(g, 'c'), false);
  chooseTrait(g, 'a');
  const c = addTower(g, 'squirrel', 1, 0, 2);
  const d = addTower(g, 'squirrel', 4, 0, 2);
  mergeTowers(g, c.id, d.id, always(0));
  assert.equal(g.traitChoice, null);
  assert.equal(g.traits.squirrel, 'a');
});

test('두 종류가 잇달아 각성하면 차례로 묻는다', () => {
  const g = createGame(FIXED_MEADOW, oneWave);
  const s1 = addTower(g, 'squirrel', 1, 0, 2);
  const s2 = addTower(g, 'squirrel', 2, 0, 2);
  const e1 = addTower(g, 'eagle', 3, 0, 2);
  const e2 = addTower(g, 'eagle', 4, 0, 2);
  mergeTowers(g, s1.id, s2.id, always(0)); // → 다람쥐
  mergeTowers(g, e1.id, e2.id, always(0.7)); // → 4번째 동물(독수리)
  assert.equal(e2.type, 'eagle');
  assert.equal(g.traitChoice, 'squirrel');
  chooseTrait(g, 'a');
  assert.equal(g.traitChoice, 'eagle');
  chooseTrait(g, 'b');
  assert.deepEqual(g.traits, { squirrel: 'a', eagle: 'b' });
  assert.equal(g.traitChoice, null);
});

test('특성은 그 종류 전부(어느 단계든)에 붙는다', () => {
  const { g } = setup('elephant', { trait: 'a' });
  const baby = addTower(g, 'elephant', 1, 0, 0);
  const plain = createGame(FIXED_MEADOW, oneWave);
  const ref = addTower(plain, 'elephant', 1, 0, 0);
  assert.ok(Math.abs(effectiveStats(g, baby).splash - effectiveStats(plain, ref).splash * (1 + TRAIT_POWER.quake)) < 1e-9);
});

test('다람쥐 세 갈래 도토리: 맞힌 몬스터 옆 2마리도 피해 60%', () => {
  const { g, t } = setup('squirrel', { trait: 'a' });
  const main = foe(g, 5.6);
  const n1 = foe(g, 5.0);
  const n2 = foe(g, 4.6);
  const far = foe(g, 9);
  const dmg = effectiveStats(g, t).damage;
  shootOnce(g, t);
  assert.ok(Math.abs(lost(main) - dmg) < 1e-6);
  assert.ok(Math.abs(lost(n1) - dmg * TRAIT_POWER.spread) < 1e-6);
  assert.ok(Math.abs(lost(n2) - dmg * TRAIT_POWER.spread) < 1e-6);
  assert.equal(lost(far), 0);
});

test('다람쥐 급소 맞히기: 확률에 걸리면 피해 3배, 아니면 그대로', () => {
  const { g, t } = setup('squirrel', { trait: 'b' });
  const e = foe(g, 5);
  const dmg = effectiveStats(g, t).damage;
  g.rng = always(0.5);
  shootOnce(g, t);
  assert.ok(Math.abs(lost(e) - dmg) < 1e-6);
  g.rng = always(0);
  shootOnce(g, t);
  assert.ok(Math.abs(lost(e) - dmg - dmg * (2 + TRAIT_POWER.crit)) < 1e-6); // 기본 2배 + 100%
});

test('코끼리 밀쳐내기: 맞은 몬스터를 뒤로 민다(보스는 안 밀린다)', () => {
  const { g, t } = setup('elephant', { trait: 'b' });
  const e = foe(g, 5);
  const boss = foe(g, 5.2, 'boss');
  shootOnce(g, t);
  assert.ok(e.dist < 5 - TRAIT_POWER.push + 0.01);
  assert.ok(boss.dist >= 5.2);
});

test('펭귄 꽁꽁 얼리기: 확률에 걸리면 1초 멈춤(보스는 안 멈춘다)', () => {
  const { g, t } = setup('penguin', { trait: 'a' });
  const e = foe(g, 5);
  g.rng = always(0);
  shootOnce(g, t);
  assert.ok(e.stun >= TRAIT_POWER.freezeTime - 0.01);
  const { g: g2, t: t2 } = setup('penguin', { trait: 'a' });
  const boss = foe(g2, 5, 'boss');
  g2.rng = always(0);
  shootOnce(g2, t2);
  assert.ok(!(boss.stun > 0));
});

test('펭귄 눈보라: 맞은 몬스터 주변 1칸 몬스터도 느려진다', () => {
  const { g, t } = setup('penguin', { trait: 'b' });
  const main = foe(g, 5.4);
  const near = foe(g, 4.6);
  const far = foe(g, 8.5);
  shootOnce(g, t);
  assert.ok(main.slow && near.slow);
  assert.equal(far.slow, null);
});

test('독수리 왕 사냥: 보스 피해 배율이 2배', () => {
  const { g, t } = setup('eagle', { trait: 'a' });
  const plain = createGame(FIXED_MEADOW, oneWave);
  const ref = addTower(plain, 'eagle', 3, 1, 3);
  assert.ok(Math.abs(effectiveStats(g, t).bossMult - effectiveStats(plain, ref).bossMult * (1 + TRAIT_POWER.kingHunt)) < 1e-9);
});

test('독수리 먹잇감 표시: 맞은 몬스터는 잠깐 모든 피해 +20%', () => {
  const { g, t } = setup('eagle', { trait: 'b' });
  const e = foe(g, 5);
  shootOnce(g, t);
  assert.ok(e.mark > 0);
  const before = e.hp;
  damageEnemy(e, 100, 'direct');
  assert.ok(Math.abs(before - e.hp - 100 * (1 + TRAIT_POWER.mark)) < 1e-6);
  g.towers = [];
  step(g, TRAIT_POWER.markTime + 0.1);
  assert.ok(!(e.mark > 0));
});

test('뱀 맹독: 독이 3번까지 겹친다', () => {
  const { g, t } = setup('snake', { trait: 'a' });
  const e = foe(g, 5);
  for (let k = 0; k < 5; k++) shootOnce(g, t);
  assert.equal(e.poison.stacks, TRAIT_POWER.stacks);
  const plain = setup('snake');
  const e2 = foe(plain.g, 5);
  for (let k = 0; k < 5; k++) shootOnce(plain.g, plain.t);
  assert.equal(e2.poison.stacks ?? 1, 1);
});

test('뱀 전염: 독에 걸린 몬스터가 죽으면 주변 몬스터에게 독이 옮는다', () => {
  const { g, t } = setup('snake', { trait: 'b' });
  const e = foe(g, 5);
  const near = foe(g, 6);
  const far = foe(g, 9.5);
  shootOnce(g, t);
  e.poison = { dps: 6, left: 3, by: 'snake' };
  near.poison = null;
  e.hp = 0;
  step(g, 0.001);
  assert.ok(near.poison);
  assert.equal(far.poison, null);
});

test('특성이 없으면 그대로: 세 갈래·밀쳐내기 없음', () => {
  const { g, t } = setup('squirrel');
  const main = foe(g, 5.6);
  const n1 = foe(g, 5.0);
  shootOnce(g, t);
  assert.ok(lost(main) > 0);
  assert.equal(lost(n1), 0);
});

test('이어하기: 고른 특성과 고르는 중인 특성을 저장하고 되살린다', () => {
  const g = createGame(withLayout(MAPS[0], 0));
  g.traits = { squirrel: 'a', snake: 'b' };
  g.traitChoice = 'eagle';
  g.traitQueue = ['penguin'];
  const back = restoreGame(snapshotGame(g));
  assert.deepEqual(back.traits, { squirrel: 'a', snake: 'b' });
  assert.equal(back.traitChoice, 'eagle');
  assert.deepEqual(back.traitQueue, ['penguin']);
  assert.equal(restoreGame({ ...snapshotGame(g), traits: { squirrel: 'z' } }), null);
  assert.equal(restoreGame({ ...snapshotGame(g), traitChoice: 'dragon' }), null);
  // 예전 저장(특성 필드 없음)도 되살린다
  const old = snapshotGame(createGame(withLayout(MAPS[0], 0)));
  delete old.traits; delete old.traitChoice; delete old.traitQueue;
  assert.deepEqual(restoreGame(old).traits, {});
});
