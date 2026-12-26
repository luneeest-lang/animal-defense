import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { LEGACY_MAPS, LEGACY_MEADOW } from './fixtures.js';

import { ENEMIES } from '../js/data/enemies.js';
import { createGame, addTower, step, spawnEnemy } from '../js/core/game.js';
import { damageEnemy } from '../js/core/enemies.js';

// 좌표가 정해진 옛 가로 맵으로 보스 능력을 확인한다(tests/fixtures.js)
const [easy, normal] = LEGACY_MAPS;
// 보스를 길 위에 바로 놓는다 (웨이브 진행 없이)
const withBoss = (map, type, dist = 3) => {
  const g = createGame(map);
  g.countdown = null;
  const boss = spawnEnemy(g, type, 1, dist);
  return { g, boss };
};

test('보스 능력은 중급·고급·최상급에서만 켜진다', () => {
  assert.deepEqual(MAPS.map((m) => !!m.bossAbilities), [false, true, true, true]);
});

test('모든 보스는 이름과 능력 설명이 있다', () => {
  for (const id of ['boss', 'slimeKing', 'lich', 'lavaGolem', 'shadowWolf', 'dragon']) {
    assert.ok(ENEMIES[id].name && ENEMIES[id].skill, id);
  }
});

test('붉은 악마 (분노): 체력이 절반 아래로 떨어지면 1.5배 빨라진다', () => {
  const { g, boss } = withBoss(normal, 'boss');
  const d0 = boss.dist;
  step(g, 1);
  const normalSpeed = boss.dist - d0;
  boss.hp = boss.maxHp * 0.4;
  const d1 = boss.dist;
  step(g, 1);
  assert.ok(Math.abs((boss.dist - d1) - normalSpeed * 1.5) < 1e-6);
  assert.ok(g.events.some((e) => e.type === 'bossSkill' && e.skill === 'rage'));
});

test('슬라임 왕 (분열): 체력 75%·50%·25%마다 작은 슬라임 2마리, 한 번에 여러 구간을 넘으면 그만큼', () => {
  const { g, boss } = withBoss(normal, 'slimeKing');
  boss.hp = boss.maxHp * 0.7;
  step(g, 0.05);
  assert.equal(g.enemies.filter((e) => e.type === 'mini').length, 2);
  boss.hp = boss.maxHp * 0.2;
  step(g, 0.05);
  assert.equal(g.enemies.filter((e) => e.type === 'mini').length, 6);
  step(g, 1);
  assert.equal(g.enemies.filter((e) => e.type === 'mini').length, 6);
});

test('리치 왕 (부하 소환): 5초마다 방패병 1마리, 최대 6마리', () => {
  const { g } = withBoss(normal, 'lich', 0);
  step(g, 4.9);
  assert.equal(g.enemies.filter((e) => e.type === 'shield').length, 0);
  step(g, 0.2);
  assert.equal(g.enemies.filter((e) => e.type === 'shield').length, 1);
  step(g, 40);
  const shields = g.enemies.filter((e) => e.type === 'shield').length;
  assert.ok(shields <= 6, String(shields));
});

test('용암 거인 (단단함): 모든 피해를 30% 덜 받는다', () => {
  const { boss } = withBoss(normal, 'lavaGolem');
  damageEnemy(boss, 100, 'direct');
  damageEnemy(boss, 100, 'poison');
  assert.ok(Math.abs((boss.maxHp - boss.hp) - 140) < 1e-9);
});

test('그림자 늑대 (질주): 6초마다 1.5초 동안 3배 빠르다', () => {
  const { g, boss } = withBoss(normal, 'shadowWolf', 0);
  const base = ENEMIES.shadowWolf.speed;
  step(g, 5.9);
  const d = boss.dist;
  step(g, 0.2);
  assert.ok(g.events.some((e) => e.type === 'bossSkill' && e.skill === 'dash'));
  step(g, 1);
  assert.ok(boss.dist - d > base * 2.5, String(boss.dist - d));
});

test('흑룡 (포효): 8초마다 2.5칸 안 동물을 2초 기절시키고, 기절한 동물은 공격하지 않는다', () => {
  const g = createGame(normal);
  g.countdown = null;
  const near = addTower(g, 'squirrel', 4, 2);
  const far = addTower(g, 'squirrel', 14, 7);
  const dragon = spawnEnemy(g, 'dragon', 1, 2);
  dragon.speedMult = 0; // 제자리에서 확인
  step(g, 8.05);
  assert.ok(near.stunUntil > g.time, '가까운 동물은 기절');
  assert.ok(!(far.stunUntil > g.time), '먼 동물은 멀쩡');
  const hp = dragon.hp;
  step(g, 1);
  assert.equal(dragon.hp, hp, '기절한 동물은 쏘지 않는다');
  step(g, 1.5);
  const hp2 = dragon.hp;
  step(g, 0.5);
  assert.ok(dragon.hp < hp2, '기절이 풀리면 다시 쏜다');
});

test('초급에서는 보스 능력이 없다', () => {
  const { g, boss } = withBoss(easy, 'lich', 0);
  step(g, 12);
  assert.equal(g.enemies.filter((e) => e.type === 'shield').length, 0);
  const golem = withBoss(easy, 'lavaGolem').boss;
  damageEnemy(golem, 100, 'direct');
  assert.ok(Math.abs((golem.maxHp - golem.hp) - 100) < 1e-9);
  assert.ok(boss);
});

test('두억시니 (내려찍기): 8초마다 어디에 있든 가장 센 하나를 4초 기절시킨다', () => {
  const g = createGame(normal);
  g.countdown = null;
  const weak = addTower(g, 'squirrel', 4, 2);
  const strong = addTower(g, 'squirrel', 14, 7);
  strong.level = 3;
  const b = spawnEnemy(g, 'duoksini', 1, 2);
  b.speedMult = 0;
  step(g, 7.9);
  assert.ok(!(strong.stunUntil > g.time));
  step(g, 0.2);
  assert.ok(strong.stunUntil > g.time && !(weak.stunUntil > g.time), '센 정령만 기절');
  const ev = g.events.find((e) => e.type === 'bossSkill' && e.skill === 'smash');
  assert.deepEqual(ev.target, { x: 14.5, y: 7.5 });
  step(g, 3.7);
  assert.ok(strong.stunUntil > g.time);
  step(g, 0.3);
  assert.ok(!(strong.stunUntil > g.time), '4초 뒤 풀린다');
  // 신수가 있으면 각성 정령보다 신수를 고른다
  const m = { ...strong, id: 999, type: 'phoenix', mythic: true, level: 0, stars: 0, col: 6, row: 4, stunUntil: 0 };
  g.towers.push(m);
  step(g, 4.2);
  assert.ok(m.stunUntil > g.time);
});

test('두억시니: 정령이 하나도 없어도 오류 없이 지나간다', () => {
  const { g } = withBoss(normal, 'duoksini', 0);
  step(g, 9);
  assert.ok(!g.events.some((e) => e.skill === 'smash'));
});

test('강철이 (가뭄): 10초마다 4초 동안 모두의 공격이 30% 느리고, 체력 절반부터 1.3배 빠르다', () => {
  const g = createGame(normal);
  g.countdown = null;
  const t = addTower(g, 'squirrel', 4, 2);
  const b = spawnEnemy(g, 'gangcheori', 1, 0);
  b.speedMult = 0;
  step(g, 10.05);
  assert.ok(g.events.some((e) => e.skill === 'drought'));
  assert.ok(g.drought.until > g.time);
  g.enemies = []; // 과녁이 없을 때 쿨다운이 도는 빠르기로 잰다
  t.cooldown = 5;
  step(g, 1);
  assert.ok(Math.abs(t.cooldown - 4.3) < 1e-6, String(t.cooldown));
  g.time = g.drought.until;
  t.cooldown = 5;
  step(g, 1);
  assert.ok(Math.abs(t.cooldown - 4) < 1e-6, '끝나면 제 빠르기');
  const h = withBoss(normal, 'gangcheori', 0);
  h.boss.hp = h.boss.maxHp * 0.49;
  step(h.g, 0.05);
  assert.equal(h.boss.abilitySpeed, 1.3);
  assert.equal(h.g.events.filter((e) => e.skill === 'rage').length, 1);
});

test('초급에서는 두억시니·강철이도 능력이 없다', () => {
  for (const id of ['duoksini', 'gangcheori']) assert.equal(withBoss(easy, id).boss.skill, undefined);
});
