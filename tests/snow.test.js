// 설산 맵(§91): 맵마다 다른 보스·일반 몬스터, 눈덩이 요괴·서리 귀신·창귀·장산범
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { ENEMIES } from '../js/data/enemies.js';
import { buildWaves, waveAt, isBossWave, WAVE_COUNT } from '../js/core/waves.js';
import { createGame, addTower, step, spawnEnemy, emptyCells } from '../js/core/game.js';
import { damageEnemy } from '../js/core/enemies.js';
import { positionAt } from '../js/core/path.js';
import { withLayout } from '../js/core/layouts.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';
import { dailyFor } from '../js/core/daily.js';
import { INTRO_TYPES } from '../js/ui/enemyIntro.js';
import { ACHIEVEMENTS, progressOf } from '../js/core/achievements.js';
import { runCoins } from '../js/core/shop.js';
import { SHOP } from '../js/data/shop.js';

const snow = MAPS.find((m) => m.id === 'snow');
const count = (wave, type) => wave.groups.filter((g) => g.type === type).reduce((s, g) => s + g.count, 0);
const total = (wave) => wave.groups.reduce((s, g) => s + g.count, 0);

// 길 위 dist 지점에서 가장 가까운 빈 칸, 가장 먼 빈 칸
function cellsByDistance(g, dist) {
  const at = positionAt(g.points, dist);
  return emptyCells(g)
    .map(([c, r]) => ({ c, r, d: Math.hypot(c + 0.5 - at.x, r + 0.5 - at.y) }))
    .sort((a, b) => a.d - b.d);
}

test('설산은 네 번째 맵(최상급)이고 보스 능력을 쓴다', () => {
  assert.equal(MAPS.length, 4);
  assert.equal(MAPS[3], snow);
  assert.equal(snow.name, '최상급');
  assert.equal(snow.place, '설산');
  assert.equal(snow.bossAbilities, true);
  assert.ok(snow.layouts.length >= 4, '길 모양이 여러 개');
  // 설산 요괴·보스가 더해져 바다보다 어렵다(승률 목표 35%, 바다 50%). 체력 배율은 calibrate.mjs가 맞춘다
  for (const l of snow.layouts) assert.ok(l.hpMult >= 1.5 && l.hpMult <= 5, String(l.hpMult));
});

test('다른 맵 웨이브는 예전과 똑같다 (맵을 넘겨도)', () => {
  for (const m of MAPS.slice(0, 3)) assert.deepEqual(buildWaves(m), buildWaves());
  for (const n of [41, 45, 50]) assert.deepEqual(waveAt(n, MAPS[1]), waveAt(n));
});

test('설산 15·40웨이브 보스는 창귀·장산범, 나머지 보스는 그대로', () => {
  const bosses = buildWaves(snow).filter(isBossWave).map((w) => w.groups[0].type);
  assert.deepEqual(bosses, ['boss', 'slimeKing', 'changgwi', 'lavaGolem', 'shadowWolf', 'dragon', 'duoksini', 'jangsanbeom']);
  for (const id of ['changgwi', 'jangsanbeom']) assert.ok(ENEMIES[id].boss && ENEMIES[id].name && ENEMIES[id].skill, id);
});

test('설산 눈덩이 요괴는 3웨이브부터, 서리 귀신은 8웨이브부터 나오고 한 웨이브는 그대로 20마리', () => {
  const waves = buildWaves(snow);
  const first = (type) => waves.find((w) => count(w, type) > 0)?.number;
  assert.equal(first('snowball'), 3);
  assert.equal(first('frost'), 8);
  for (const w of waves) {
    if (!isBossWave(w)) assert.equal(total(w), 20, `wave ${w.number}`);
    for (const g of w.groups) assert.ok(g.count > 0 && g.interval > 0);
  }
  // 다른 맵에는 안 나온다
  for (const m of MAPS.slice(0, 3)) for (const w of buildWaves(m)) assert.equal(count(w, 'snowball') + count(w, 'frost'), 0);
});

test('설산 무한 모드도 설산 보스·몬스터를 쓴다', () => {
  assert.equal(waveAt(55, snow).groups[0].type, 'changgwi');
  assert.ok(count(waveAt(43, snow), 'snowball') > 0);
  assert.ok(count(waveAt(43, snow), 'frost') > 0);
  for (let n = 1; n <= WAVE_COUNT; n++) assert.deepEqual(waveAt(n, snow), buildWaves(snow)[n - 1]);
  const g = createGame(withLayout(snow, 0), undefined, { endless: true });
  assert.equal(g.waves[14].groups[0].type, 'changgwi');
});

test('눈덩이 요괴는 굴러가며 체력이 늘어 최대 1.5배가 된다', () => {
  const g = createGame(withLayout(snow, 0));
  g.countdown = null;
  const e = spawnEnemy(g, 'snowball', 1, 0);
  e.speedMult = 0;
  const base = e.maxHp;
  step(g, 3);
  assert.ok(e.maxHp > base && e.maxHp < base * 1.5, String(e.maxHp / base));
  assert.ok(Math.abs(e.hp - e.maxHp) < 1e-6, '늘어난 만큼 체력도 찬다');
  step(g, 60);
  assert.ok(Math.abs(e.maxHp - base * 1.5) < 1e-6);
  assert.ok(e.grown > 0.49, '그림 크기용 값');
});

test('서리 귀신이 쓰러지면 옆 동물의 공격이 잠깐 느려진다 (먼 동물은 그대로)', () => {
  const g = createGame(withLayout(snow, 0));
  g.countdown = null;
  const e = spawnEnemy(g, 'frost', 1, 4);
  e.speedMult = 0;
  const cells = cellsByDistance(g, 4);
  const near = addTower(g, 'squirrel', cells[0].c, cells[0].r);
  const far = addTower(g, 'squirrel', cells.at(-1).c, cells.at(-1).r);
  e.hp = 0;
  step(g, 0.02);
  assert.ok(near.chillUntil > g.time && near.chillUntil <= g.time + 1.5);
  assert.ok(!(far.chillUntil > g.time));
  assert.ok(g.events.some((v) => v.type === 'chill'));
});

test('얼어 있는 동물은 공격이 절반으로 느려진다', () => {
  const shots = (chilled) => {
    const g = createGame(withLayout(snow, 0));
    g.countdown = null;
    const e = spawnEnemy(g, 'tank', 1, 4);
    e.speedMult = 0; e.hp = e.maxHp = 1e9;
    const c = cellsByDistance(g, 4)[0];
    const t = addTower(g, 'squirrel', c.c, c.r);
    if (chilled) t.chillUntil = 1e9;
    let n = 0;
    for (let i = 0; i < 200; i++) { step(g, 0.05); n += g.events.filter((v) => v.type === 'shot').length; g.events.length = 0; }
    return n;
  };
  const a = shots(false);
  const b = shots(true);
  assert.ok(Math.abs(b / a - 0.5) < 0.12, `${b}/${a}`);
});

test('창귀 (얼음 껍질): 6초마다 최대 체력 10%만큼 피해를 먼저 막는다', () => {
  const g = createGame(withLayout(snow, 0));
  g.countdown = null;
  const boss = spawnEnemy(g, 'changgwi', 1, 2);
  boss.speedMult = 0;
  assert.ok(!(boss.shield > 0), '처음엔 막이 없다');
  step(g, 6.05);
  assert.ok(Math.abs(boss.shield - boss.maxHp * 0.1) < 1e-6);
  assert.ok(g.events.some((v) => v.type === 'bossSkill' && v.skill === 'iceShell'));
  const hp = boss.hp;
  damageEnemy(boss, boss.maxHp * 0.06, 'direct');
  assert.equal(boss.hp, hp, '막이 먼저 받는다');
  damageEnemy(boss, boss.maxHp * 0.06, 'direct');
  assert.ok(Math.abs(hp - boss.hp - boss.maxHp * 0.02) < 1e-6, '남는 피해만 체력으로');
  assert.equal(boss.shield, 0);
  step(g, 6);
  assert.ok(Math.abs(boss.shield - boss.maxHp * 0.1) < 1e-6, '다시 생기지만 겹치지는 않는다');
});

test('장산범 (눈보라): 7초마다 2.5칸 안 동물을 3초 얼린다', () => {
  const g = createGame(withLayout(snow, 0));
  g.countdown = null;
  const boss = spawnEnemy(g, 'jangsanbeom', 1, 4);
  boss.speedMult = 0;
  boss.hp = boss.maxHp = 1e9;
  const cells = cellsByDistance(g, 4);
  const near = addTower(g, 'squirrel', cells[0].c, cells[0].r);
  const far = addTower(g, 'squirrel', cells.at(-1).c, cells.at(-1).r);
  assert.ok(cells.at(-1).d > 2.5);
  step(g, 7.05);
  assert.ok(near.chillUntil > g.time + 2.5);
  assert.ok(!(far.chillUntil > g.time));
  assert.ok(g.events.some((v) => v.type === 'bossSkill' && v.skill === 'blizzard'));
});

test('장산범 (분신): 체력이 절반이 되면 하얀 분신 2마리가 한 번만 나온다', () => {
  const g = createGame(withLayout(snow, 0));
  g.countdown = null;
  const boss = spawnEnemy(g, 'jangsanbeom', 1, 3);
  boss.speedMult = 0;
  boss.hp = boss.maxHp * 0.49;
  step(g, 0.02);
  assert.equal(g.enemies.filter((e) => e.type === 'snowClone').length, 2);
  assert.ok(!ENEMIES.snowClone.boss);
  assert.ok(g.events.some((v) => v.type === 'bossSkill' && v.skill === 'clones'));
  step(g, 0.5);
  assert.equal(g.enemies.filter((e) => e.type === 'snowClone').length, 2);
});

test('다른 맵 보스 능력이 꺼진 초급에는 설산 보스 능력도 없다', () => {
  const g = createGame(withLayout(MAPS[0], 0));
  g.countdown = null;
  const boss = spawnEnemy(g, 'changgwi', 1, 2);
  boss.speedMult = 0;
  step(g, 7);
  assert.ok(!(boss.shield > 0));
});

test('설산 판도 이어하기가 된다', () => {
  const g = createGame(withLayout(snow, 2));
  Object.assign(g, { waveNumber: 14, clearedWave: 14, countdown: 5 });
  const back = restoreGame(snapshotGame(g));
  assert.ok(back);
  assert.equal(back.map.id, 'snow');
  assert.equal(back.waves[14].groups[0].type, 'changgwi');
});

test('오늘의 도전은 예전처럼 처음 세 맵에서만 나온다', () => {
  for (let d = 1; d <= 60; d++) {
    const date = `2027-01-${String((d % 28) + 1).padStart(2, '0')}`;
    assert.ok(dailyFor(date).mapIndex < 3, date);
  }
});

test('새 일반 몬스터 2종은 처음 나올 때 안내 카드가 뜬다', () => {
  assert.ok(INTRO_TYPES.includes('snowball'));
  assert.ok(INTRO_TYPES.includes('frost'));
});

test('설산을 이기면 골드를 가장 많이 받는다', () => {
  assert.equal(SHOP.earn.winBonus.length, 4);
  assert.ok(SHOP.earn.winBonus[3] > SHOP.earn.winBonus[2]);
  const coins = runCoins({ mapIndex: 3, wave: 30, won: true, endless: false, newStars: 0, firstWinToday: false, achievements: 0 });
  assert.equal(coins.total, 45 + SHOP.earn.winBonus[3]);
});

test('설산 정복 업적: 설산에서 처음 이기면 달성', () => {
  const a = ACHIEVEMENTS.find((x) => x.id === 'snowClear');
  assert.ok(a && Object.keys(a.tiers[0].reward).length > 0);
  assert.equal(progressOf({ records: {} }, 'snowClear').have, 0);
  assert.equal(progressOf({ records: { canyon: { stars: 3 } } }, 'snowClear').have, 0);
  assert.equal(progressOf({ records: { snow: { stars: 1 } } }, 'snowClear').have, 1);
});
