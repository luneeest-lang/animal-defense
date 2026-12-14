import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_MEADOW } from './fixtures.js';
import { createGame, addTower, emptyCells, summonCost, luckCost, tryLuck, CONFIG } from '../js/core/game.js';

// 운 시험(§81): 골드를 걸고 성체(3단계) 30%·각성(4단계) 10%·꽝 60%
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

test('거는 골드는 소환 비용의 2배', () => {
  const g = createGame(FIXED_MEADOW);
  assert.equal(luckCost(g), summonCost(g) * CONFIG.luckMult);
  assert.equal(CONFIG.luckMult, 2);
});

test('각성 당첨: 골드가 빠지고 무작위 종류 각성 동물이 빈자리에, 특성 고르기가 뜬다', () => {
  const g = createGame(FIXED_MEADOW);
  const gold = g.gold;
  const r = tryLuck(g, seq(0.05, 0, 0));
  assert.equal(r.result, 'awaken');
  assert.equal(r.tower.level, 3);
  assert.equal(g.gold, gold - luckCost(g));
  assert.equal(g.towers.length, 1);
  assert.equal(g.traitChoice, r.tower.type);
  assert.equal(g.counters.awakens, 1);
});

test('성체 당첨: 3단계 동물. 특성은 묻지 않는다', () => {
  const g = createGame(FIXED_MEADOW);
  const r = tryLuck(g, seq(0.2, 0, 0));
  assert.equal(r.result, 'adult');
  assert.equal(r.tower.level, 2);
  assert.equal(g.traitChoice, null);
});

test('꽝: 골드만 사라지고 동물은 없다', () => {
  const g = createGame(FIXED_MEADOW);
  const gold = g.gold;
  const r = tryLuck(g, seq(0.9));
  assert.equal(r.result, 'miss');
  assert.equal(g.towers.length, 0);
  assert.equal(g.gold, gold - luckCost(g));
});

test('골드가 모자라거나 빈자리가 없거나 고르는 중이면 할 수 없다', () => {
  const g = createGame(FIXED_MEADOW);
  g.gold = luckCost(g) - 1;
  assert.equal(tryLuck(g, seq(0.05)), null);
  const full = createGame(FIXED_MEADOW);
  full.gold = 1e6;
  for (const [c, r] of emptyCells(full)) addTower(full, 'squirrel', c, r);
  assert.equal(tryLuck(full, seq(0.05)), null);
  assert.equal(full.gold, 1e6);
  const picking = createGame(FIXED_MEADOW);
  picking.traitChoice = 'penguin';
  assert.equal(tryLuck(picking, seq(0.05)), null);
});

test('확률은 각성 10%, 성체 30%', () => {
  assert.equal(CONFIG.luckAwaken, 0.1);
  assert.equal(CONFIG.luckAdult, 0.3);
});
