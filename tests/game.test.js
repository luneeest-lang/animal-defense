import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { LEGACY_MEADOW } from './fixtures.js';
import { pathLength, pathCells as pathCellsOf } from '../js/core/path.js';
import { createEnemy } from '../js/core/enemies.js';
import {
  CONFIG, createGame, addTower, summonCost, emptyCells, summonTower, canMerge, mergeTowers,
  sellTower, callNextWave, step, upgradeCost, upgradeAnimal, chooseCard,
  mapHpMult, spawnEnemy,
} from '../js/core/game.js';

// 배치·합성·전투 규칙은 좌표가 정해진 옛 가로 맵으로 확인한다(tests/fixtures.js)
const meadow = LEGACY_MEADOW;
const seq = (...values) => { let i = 0; return () => values[i++ % values.length]; };
const oneSoldier = [{ number: 1, groups: [{ type: 'soldier', count: 1, interval: 1 }] }];
const inject = (game, type, dist, hp) => {
  const e = createEnemy(game.nextId++, type, 1);
  e.dist = dist;
  if (hp !== undefined) e.hp = hp;
  game.enemies.push(e);
  return e;
};

test('새 게임의 초기 상태', () => {
  const g = createGame(meadow);
  assert.equal(g.gold, 250);
  assert.equal(g.lives, 20);
  assert.equal(g.waveNumber, 0);
  assert.equal(g.countdown, 10);
  assert.equal(g.status, 'running');
  assert.equal(g.waves.length, 40);
  assert.equal(g.summons, 0);
  assert.equal(summonCost(g), 50);
});

test('소환: 비용을 내고 무작위 빈 칸에 아기 동물이 생기며, 같은 구간에서는 비용이 그대로다', () => {
  const g = createGame(meadow);
  const first = emptyCells(g)[0];
  const t = summonTower(g, seq(0));
  assert.deepEqual([t.type, t.col, t.row, t.level, t.invested], ['squirrel', first[0], first[1], 0, 50]);
  assert.equal(g.gold, 200);
  assert.equal(summonCost(g), 50);
  const cells = emptyCells(g);
  const t2 = summonTower(g, seq(0.999999));
  assert.deepEqual([t2.type, t2.col, t2.row, t2.invested], ['snake', ...cells[cells.length - 1], 50]);
  assert.equal(g.gold, 150);
});

test('소환 비용은 5웨이브마다 5골드씩 오른다 (1~5: 50, 6~10: 55, 11~15: 60)', () => {
  const g = createGame(meadow);
  const costAt = (wave) => { g.waveNumber = wave; return summonCost(g); };
  assert.deepEqual([0, 1, 5, 6, 10, 11, 15].map(costAt), [50, 50, 50, 55, 55, 60, 60]);
});

test('rng 값으로 동물과 칸이 정해진다', () => {
  const g = createGame(meadow);
  const cells = emptyCells(g);
  const t = summonTower(g, seq(0.5, 0.5));
  assert.equal(t.type, 'penguin');
  assert.deepEqual([t.col, t.row], cells[Math.floor(0.5 * cells.length)]);
});

test('골드가 모자라거나 빈 칸이 없으면 소환이 거절되고 아무것도 바뀌지 않는다', () => {
  const g = createGame(meadow);
  g.gold = 49;
  assert.equal(summonTower(g, seq(0)), null);
  assert.deepEqual([g.gold, g.summons, g.towers.length], [49, 0, 0]);
  for (const [c, r] of emptyCells(g)) addTower(g, 'squirrel', c, r);
  g.gold = 1000;
  assert.equal(emptyCells(g).length, 0);
  assert.equal(summonTower(g, seq(0)), null);
  assert.deepEqual([g.gold, g.summons], [1000, 0]);
});

test('addTower는 길, 장애물, 격자 밖, 이미 있는 칸에 놓지 않는다', () => {
  const g = createGame(meadow);
  assert.ok(addTower(g, 'squirrel', 5, 4));
  for (const [c, r] of [[5, 2], [7, 4], [-1, 0], [16, 0], [5, 4]]) {
    assert.equal(addTower(g, 'squirrel', c, r), null, `${c},${r}`);
  }
  assert.equal(addTower(g, 'nope', 6, 4), null);
  assert.equal(g.towers.length, 1);
});

test('같은 동물, 같은 단계끼리만 합성되고 놓인 자리의 타워가 성장한다 (결과 동물은 rng로 정해진다)', () => {
  const g = createGame(meadow);
  const a = addTower(g, 'squirrel', 5, 4);
  const b = addTower(g, 'squirrel', 6, 4);
  const c = addTower(g, 'elephant', 9, 4);
  const d = addTower(g, 'squirrel', 10, 4, 1);
  a.invested = 50;
  b.invested = 55;
  assert.equal(canMerge(g, a.id, c.id), false);
  assert.equal(canMerge(g, a.id, d.id), false);
  assert.equal(canMerge(g, a.id, a.id), false);
  assert.equal(canMerge(g, a.id, 9999), false);
  assert.equal(mergeTowers(g, a.id, c.id), false);
  assert.equal(mergeTowers(g, a.id, b.id, seq(0)), true);
  assert.deepEqual([b.type, b.level, b.invested, b.col, b.row], ['squirrel', 1, 105, 6, 4]);
  assert.ok(!g.towers.includes(a));
  assert.equal(g.towers.length, 3);
  assert.equal(mergeTowers(g, d.id, b.id, seq(0)), true);
  assert.equal(b.level, 2);
});

test('각성(마지막) 단계는 더 합칠 수 없다', () => {
  const g = createGame(meadow);
  const a = addTower(g, 'eagle', 5, 4, 3);
  const b = addTower(g, 'eagle', 6, 4, 3);
  assert.equal(canMerge(g, a.id, b.id), false);
  assert.equal(mergeTowers(g, a.id, b.id), false);
  assert.equal(g.towers.length, 2);
});

test('판매하면 들어간 소환 비용 합계의 70%를 내림해 돌려받고 칸이 비워진다', () => {
  const g = createGame(meadow);
  const a = summonTower(g, seq(0));
  const b = summonTower(g, seq(0));
  mergeTowers(g, a.id, b.id);
  g.gold = 0;
  assert.equal(sellTower(g, b.id), 70);
  assert.equal(g.gold, 70);
  assert.equal(g.towers.length, 0);
  assert.equal(sellTower(g, b.id), 0);
  assert.ok(addTower(g, 'squirrel', b.col, b.row));
});

test('다음 웨이브 호출: 보너스를 주고 연달아 눌러도 한 번만 시작한다', () => {
  const g = createGame(meadow);
  assert.equal(callNextWave(g), 10);
  assert.equal(g.waveNumber, 1);
  assert.equal(g.gold, 260);
  assert.equal(callNextWave(g), 0);
  assert.equal(g.waveNumber, 1);
  assert.equal(g.gold, 260);
});

test('보너스는 남은 카운트다운을 올림한 값이다', () => {
  const g = createGame(meadow);
  g.countdown = 6.2;
  assert.equal(callNextWave(g), 7);
  assert.equal(g.gold, 257);
});

test('카운트다운이 끝나면 웨이브가 자동 시작된다', () => {
  const g = createGame(meadow, oneSoldier.concat([{ number: 2, groups: [{ type: 'soldier', count: 1, interval: 1 }] }]));
  step(g, 10.1);
  assert.equal(g.waveNumber, 1);
  assert.equal(g.enemies.length, 1);
});

test('적을 모두 처리해야 10초 카운트다운이 시작된다', () => {
  assert.equal(CONFIG.waveGap, 10);
  const g = createGame(meadow, oneSoldier.concat([{ number: 2, groups: [{ type: 'soldier', count: 1, interval: 1 }] }]));
  g.rng = seq(0);
  callNextWave(g);
  step(g, 0.1);
  assert.equal(g.spawnQueue.length, 0);
  assert.equal(g.enemies.length, 1);
  assert.equal(g.countdown, null, '적이 남아 있으면 카운트다운이 없다');
  assert.equal(callNextWave(g), 0, '적이 남아 있으면 건너뛸 수 없다');
  g.enemies[0].hp = 0;
  step(g, 0.05);
  assert.equal(g.enemies.length, 0);
  assert.ok(g.countdown > CONFIG.waveGap - 0.1 && g.countdown <= CONFIG.waveGap, String(g.countdown));
  assert.equal(callNextWave(g), 10, '건너뛰면 남은 초만큼 보너스');
  assert.equal(g.waveNumber, 2);
});

test('마지막 웨이브를 시작하면 카운트다운이 더 이상 생기지 않는다', () => {
  const g = createGame(meadow, oneSoldier);
  callNextWave(g);
  step(g, 0.05);
  assert.equal(g.countdown, null);
  assert.equal(callNextWave(g), 0);
});

test('처치하면 보상을 한 번만 받는다', () => {
  const g = createGame(meadow);
  addTower(g, 'squirrel', 5, 3);
  inject(g, 'soldier', 5, 8);
  step(g, 0.05);
  assert.equal(g.enemies.length, 0);
  assert.equal(g.gold, CONFIG.startGold + 5);
  step(g, 0.05);
  assert.equal(g.gold, CONFIG.startGold + 5);
  assert.ok(g.events.every((e) => e.type !== 'death'));
});

test('분열체가 죽으면 작은 적 둘이 같은 자리에 생기고 분열체 보상만 받는다', () => {
  const g = createGame(meadow);
  addTower(g, 'squirrel', 5, 3);
  inject(g, 'splitter', 5, 1);
  step(g, 0.05);
  assert.equal(g.enemies.length, 2);
  for (const m of g.enemies) {
    assert.equal(m.type, 'mini');
    assert.ok(Math.abs(m.dist - 5.05) < 0.2);
  }
  assert.equal(g.gold, CONFIG.startGold + 8);
});

test('끝까지 간 적은 생명을 깎고 보상은 없다. 보스는 5', () => {
  const g = createGame(meadow);
  const len = pathLength(g.points);
  inject(g, 'soldier', len - 0.01);
  step(g, 0.05);
  assert.equal(g.lives, 19);
  assert.equal(g.gold, CONFIG.startGold);
  assert.equal(g.enemies.length, 0);
  inject(g, 'boss', len - 0.01);
  step(g, 0.05);
  assert.equal(g.lives, 14);
});

test('생명이 0이 되면 패배하고 이후 step은 상태를 바꾸지 않는다', () => {
  const g = createGame(meadow);
  g.lives = 1;
  inject(g, 'soldier', pathLength(g.points));
  step(g, 0.05);
  assert.equal(g.status, 'lost');
  assert.equal(g.lives, 0);
  const t = g.time;
  step(g, 5);
  assert.equal(g.time, t);
  g.gold = 1000;
  assert.equal(summonTower(g, seq(0)), null);
});

test('모든 웨이브를 스폰하고 적이 사라지면 승리한다', () => {
  const g = createGame(meadow, oneSoldier);
  addTower(g, 'squirrel', 5, 3);
  callNextWave(g);
  step(g, 40);
  assert.equal(g.status, 'won');
});

test('매우 큰 dt도 작은 dt를 반복한 것과 같은 결과다', () => {
  const make = () => {
    const g = createGame(meadow);
    g.rng = () => 0.99; // 치명타 없이 (§141)
    addTower(g, 'squirrel', 5, 3);
    return g;
  };
  const big = make();
  step(big, 60);
  const small = make();
  for (let i = 0; i < 1200; i++) step(small, 0.05);
  for (const key of ['gold', 'lives', 'status', 'waveNumber']) assert.equal(big[key], small[key], key);
  assert.equal(big.enemies.length, small.enemies.length);
  assert.ok(big.waveNumber >= 1);
  assert.ok(CONFIG.maxSubstep <= 0.05);
});

test('같은 틱에 한 타워가 죽인 적을 다른 타워가 또 노리지 않는다', () => {
  const g = createGame(meadow);
  addTower(g, 'squirrel', 5, 3);
  addTower(g, 'squirrel', 6, 3);
  inject(g, 'soldier', 5, 8);
  inject(g, 'soldier', 4.5, 8);
  const gold = g.gold;
  step(g, 0.05);
  assert.equal(g.enemies.length, 0);
  assert.equal(g.gold, gold + 10);
});

test('타워는 정해진 공격 간격대로 쏜다 (프레임 크기에 따라 느려지지 않는다)', () => {
  const g = createGame(meadow);
  g.countdown = null; // 웨이브가 시작되어 다른 적을 노리지 않게 한다
  g.rng = () => 0.99; // 치명타 없이 (§141)
  addTower(g, 'squirrel', 5, 3);
  const target = inject(g, 'boss', 5, 1e9);
  for (let i = 0; i < 2000; i++) {
    target.dist = 5;
    step(g, 0.05);
  }
  const shots = (1e9 - target.hp) / 8;
  assert.ok(shots >= 165 && shots <= 168, `shots ${shots}`);
});

test('게임이 끝난 뒤에는 호출, 소환, 합성, 판매가 모두 거절된다', () => {
  const g = createGame(meadow);
  const a = addTower(g, 'squirrel', 5, 4);
  const b = addTower(g, 'squirrel', 6, 4);
  g.gold = 1000;
  g.status = 'lost';
  assert.equal(callNextWave(g), 0);
  assert.equal(summonTower(g, seq(0)), null);
  assert.equal(mergeTowers(g, a.id, b.id), false);
  assert.equal(sellTower(g, a.id), 0);
  assert.equal(g.towers.length, 2);
  assert.equal(g.gold, 1000);
});

test('발사 이벤트에는 쏜 타워의 id가 담긴다', () => {
  const g = createGame(meadow);
  const t = addTower(g, 'squirrel', 5, 3);
  inject(g, 'tank', 5);
  step(g, 0.05);
  const shot = g.events.find((e) => e.type === 'shot');
  assert.equal(shot.towerId, t.id);
});

test('소환은 길 바로 옆(대각선 포함 1칸) 빈 칸에만 된다', () => {
  const g = createGame(meadow);
  const path = new Set(pathCellsOf(meadow));
  const cells = emptyCells(g);
  assert.ok(cells.length > 20);
  for (const [c, r] of cells) {
    let near = false;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (path.has(`${c + dc},${r + dr}`)) near = true;
    assert.ok(near, `${c},${r} is far from the path`);
  }
  assert.ok(!cells.some(([c, r]) => c === 0 && r === 9), '길에서 먼 구석 칸은 빠진다');
});

test('보스 웨이브가 시작되면 경고 시간 동안 bossWarning이 남아 있고, 그 뒤 보스가 나온다', async () => {
  const { BOSS_INTRO } = await import('../js/core/waves.js');
  const g = createGame(meadow, [{ number: 1, groups: [{ type: 'boss', count: 1, interval: 3 }] }]);
  assert.equal(g.bossWarning, 0);
  callNextWave(g);
  assert.equal(g.bossWarning, BOSS_INTRO);
  step(g, 1);
  assert.ok(Math.abs(g.bossWarning - (BOSS_INTRO - 1)) < 1e-9);
  assert.equal(g.enemies.length, 0);
  step(g, BOSS_INTRO);
  assert.equal(g.bossWarning, 0);
  assert.deepEqual(g.enemies.map((e) => e.type), ['boss']);
});

test('보스가 없는 웨이브는 경고가 없다', () => {
  const g = createGame(meadow, oneSoldier);
  callNextWave(g);
  assert.equal(g.bossWarning, 0);
});

test('이벤트: 발사는 맞은 적, 처치는 적 종류와 보상, 도착은 생명 감소량을 담는다', () => {
  const g = createGame(meadow);
  addTower(g, 'squirrel', 5, 3);
  const e = inject(g, 'soldier', 5, 1);
  step(g, 0.05);
  const shot = g.events.find((ev) => ev.type === 'shot');
  assert.equal(shot.targetId, e.id);
  const death = g.events.find((ev) => ev.type === 'death');
  assert.deepEqual([death.enemy, death.reward], ['soldier', 5]);
  assert.ok(Number.isFinite(death.x) && Number.isFinite(death.y));
  inject(g, 'boss', pathLength(g.points) - 0.01);
  step(g, 0.05);
  const leak = g.events.find((ev) => ev.type === 'leak');
  assert.deepEqual([leak.enemy, leak.lives], ['boss', 5]);
});

test('웨이브의 적을 모두 처리하면 10골드를 한 번만 받는다 (마지막 웨이브 포함)', () => {
  assert.equal(CONFIG.waveClearBonus, 10);
  const g = createGame(meadow, oneSoldier.concat([{ number: 2, groups: [{ type: 'soldier', count: 1, interval: 1 }] }]));
  g.rng = seq(0); // 첫 카드는 골드와 상관없는 '다람쥐 특훈'
  callNextWave(g);
  const goldAfterCall = g.gold;
  step(g, 0.1);
  assert.equal(g.gold, goldAfterCall, '적이 남아 있으면 보너스 없음');
  g.enemies[0].hp = 0;
  step(g, 0.05);
  assert.equal(g.gold, goldAfterCall + 5 + 10, '처치 5 + 웨이브 보너스 10');
  assert.ok(g.events.some((ev) => ev.type === 'waveClear' && ev.wave === 1 && ev.bonus === 10));
  step(g, 1);
  assert.equal(g.gold, goldAfterCall + 15, '보너스는 한 번만');
  callNextWave(g);
  const before = g.gold;
  step(g, 0.1);
  g.enemies[0].hp = 0;
  step(g, 0.05);
  assert.equal(g.gold, before + 5 + 10);
  assert.equal(g.status, 'won');
});

test('맞은 적마다 실제 피해량을 담은 hit 이벤트가 생긴다 (방패병 절반, 범위 공격은 여러 개)', () => {
  const g = createGame(meadow);
  g.rng = () => 0.99; // 치명타 없이 (§141)
  g.countdown = null;
  addTower(g, 'squirrel', 5, 3);
  const s = inject(g, 'shield', 5);
  step(g, 0.05);
  const hits = g.events.filter((ev) => ev.type === 'hit');
  assert.deepEqual(hits.map((h) => [h.enemyId, h.amount]), [[s.id, 4]]);
  assert.ok(Number.isFinite(hits[0].x) && Number.isFinite(hits[0].y));

  const g2 = createGame(meadow);
  g2.rng = () => 0.99; // 치명타 없이 (§141)
  g2.countdown = null;
  addTower(g2, 'elephant', 5, 3);
  inject(g2, 'tank', 5);
  inject(g2, 'tank', 5.5);
  step(g2, 0.05);
  const hits2 = g2.events.filter((ev) => ev.type === 'hit');
  assert.equal(hits2.length, 2);
  for (const h of hits2) assert.equal(h.amount, 20);
});

test('맵 체력 배율은 1~8웨이브 동안 서서히 올라 8웨이브부터 다 적용된다', () => {
  const hard = { ...meadow, hpMult: 2 };
  assert.deepEqual([1, 4, 8, 20].map((w) => mapHpMult(hard, w)), [1.125, 1.5, 2, 2]);
  assert.equal(mapHpMult(meadow, 1), 1);
});

test('맵의 체력 배율이 스폰되는 몬스터와 분열체 새끼에 적용된다', () => {
  const hard = { ...meadow, hpMult: 2 };
  const g = createGame(hard, oneSoldier);
  callNextWave(g);
  step(g, 0.05);
  const base = createEnemy(0, 'soldier', 1);
  assert.equal(g.enemies[0].maxHp, base.maxHp * mapHpMult(hard, 1));
  const g2 = createGame(hard, [{ number: 1, groups: [{ type: 'splitter', count: 1, interval: 1 }] }]);
  callNextWave(g2);
  step(g2, 0.05);
  g2.enemies[0].hp = 0;
  step(g2, 0.05);
  const mini = createEnemy(0, 'mini', 1).maxHp * mapHpMult(hard, 1);
  assert.deepEqual(g2.enemies.map((e) => e.maxHp), [mini, mini]);
});

test('판의 흐름(§136, §137): 10웨이브 전은 20% 약하게, 그 뒤로 끊기지 않고 세져 26~30웨이브가 가장 높고, 40웨이브까지 체력이 늘 불어난다. 첫 보스만 더 약하다', () => {
  for (const map of MAPS) {
    const plain = { ...map, pace: undefined };
    const rate = (w) => mapHpMult(map, w) / mapHpMult(plain, w);
    for (let w = 1; w <= 9; w++) assert.ok(Math.abs(rate(w) - 0.8) < 1e-9, `${map.id} ${w}`);
    for (let w = 10; w <= 26; w++) assert.ok(rate(w) > rate(w - 1) && rate(w) - rate(w - 1) < 0.1, `${map.id} ${w}`);
    assert.ok(rate(26) >= 1 - 1e-9 && Math.abs(rate(30) - rate(26)) < 1e-9);
    const hp = (m, type, w) => spawnEnemy(createGame(m), type, w).maxHp;
    for (let w = 2; w <= 60; w++) assert.ok(hp(map, 'soldier', w) > hp(map, 'soldier', w - 1), `${map.id} ${w} 체력`);
    assert.ok(Math.abs(hp(map, 'boss', 5) / hp(plain, 'boss', 5) - 0.8 * 0.65) < 1e-9);
    assert.ok(Math.abs(hp(map, 'slimeKing', 10) / hp(plain, 'slimeKing', 10) - rate(10)) < 1e-9);
  }
});

test('합성 결과는 5종 중 무작위 동물의 다음 단계다', () => {
  const g = createGame(meadow);
  const a = addTower(g, 'squirrel', 5, 4);
  const b = addTower(g, 'squirrel', 6, 4);
  assert.equal(mergeTowers(g, a.id, b.id, seq(0.5)), true);
  assert.deepEqual([b.type, b.level], ['penguin', 1]);
  const c = addTower(g, 'eagle', 9, 4, 2);
  const d = addTower(g, 'eagle', 10, 4, 2);
  mergeTowers(g, c.id, d.id, seq(0.999999));
  assert.deepEqual([d.type, d.level], ['snake', 3]);
});

test('동물별 강화: 비용은 80부터 40씩 오르고 최대 Lv.5, 골드가 모자라면 거절된다', () => {
  const g = createGame(meadow);
  assert.deepEqual(CONFIG.upgradeCosts, [80, 120, 160, 200, 240]);
  assert.deepEqual(g.upgrades, { squirrel: 0, elephant: 0, penguin: 0, eagle: 0, snake: 0 });
  assert.equal(upgradeCost(g, 'squirrel'), 80);
  g.gold = 79;
  assert.equal(upgradeAnimal(g, 'squirrel'), false);
  assert.deepEqual([g.gold, g.upgrades.squirrel], [79, 0]);
  g.gold = 10000;
  for (const cost of [80, 120, 160, 200, 240]) {
    const before = g.gold;
    assert.equal(upgradeAnimal(g, 'squirrel'), true);
    assert.equal(before - g.gold, cost);
  }
  assert.equal(g.upgrades.squirrel, 5);
  assert.equal(upgradeCost(g, 'squirrel'), null);
  const gold = g.gold;
  assert.equal(upgradeAnimal(g, 'squirrel'), false);
  assert.equal(g.gold, gold);
  assert.equal(upgradeAnimal(g, 'nope'), false);
  g.status = 'lost';
  assert.equal(upgradeAnimal(g, 'eagle'), false);
});

test('강화는 이미 놓인 동물에도 바로 적용된다 (Lv.2면 공격력 1.4배)', () => {
  const g = createGame(meadow);
  g.rng = () => 0.99; // 치명타 없이 (§141)
  g.countdown = null;
  addTower(g, 'squirrel', 5, 3);
  g.gold = 1000;
  upgradeAnimal(g, 'squirrel');
  upgradeAnimal(g, 'squirrel');
  const e = inject(g, 'tank', 5);
  step(g, 0.05);
  assert.ok(Math.abs((e.maxHp - e.hp) - 8 * 1.4) < 1e-9, String(e.maxHp - e.hp));
});
