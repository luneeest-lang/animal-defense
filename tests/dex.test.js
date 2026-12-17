import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { FIXED_MEADOW } from './fixtures.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';
import {
  DEX_MAX, DEX_BONUS, clearRewards, cardCost, coinCost, dexInfo, levelUp, addCards, dexLevels, migrateDex,
} from '../js/core/dex.js';
import { createGame, addTower, effectiveStats, emptyCells } from '../js/core/game.js';
import { craftMythic, RECIPE_LEVELS, mythicStats } from '../js/core/mythics.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';
import { defaultSave, loadSave } from '../js/storage.js';

const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const sum = (cards, pool) => Object.entries(cards).filter(([id]) => pool[id]).reduce((s, [, n]) => s + n, 0);

test('30웨이브 클리어 보상: 맵이 어려울수록, 별이 많을수록 카드가 많고 신화 카드는 드물다', () => {
  const r = (map, stars) => clearRewards(MAPS.findIndex((m) => m.id === map), stars, Math.random);
  const meadow = r('meadow', 3);
  assert.equal(sum(meadow, TOWERS), 12); // 기본 6 + 별 3개 × 2
  assert.equal(sum(meadow, MYTHICS), 0);
  const forest = r('forest', 1);
  assert.equal(sum(forest, TOWERS), 11);
  assert.equal(sum(forest, MYTHICS), 1);
  const canyon = r('canyon', 3);
  assert.equal(sum(canyon, TOWERS), 18);
  assert.equal(sum(canyon, MYTHICS), 2);
  for (const id of Object.keys(canyon)) assert.ok(TOWERS[id] || MYTHICS[id], id);
});

test('카드는 동물(신화)마다 무작위로 나뉜다', () => {
  const cards = clearRewards(0, 0, seq(0)); // 늘 첫 동물
  assert.deepEqual(cards, { [Object.keys(TOWERS)[0]]: 6 });
});

test('도감 레벨(§99): 최대 30, 레벨마다 피해 +2%. 레벨 업에 카드와 엽전이 든다', () => {
  assert.equal(DEX_MAX, 30);
  assert.equal(DEX_BONUS, 0.02);
  // 정령 카드: 0~4레벨 2장, 5~9 3장 … 25~29 7장 (모두 135장). 신수: 0~9 1장, 10~19 2장, 20~29 3장 (60장)
  assert.deepEqual([0, 4, 5, 9, 10, 25, 29].map((l) => cardCost('squirrel', l)), [2, 2, 3, 3, 4, 7, 7]);
  assert.deepEqual([0, 9, 10, 19, 20, 29].map((l) => cardCost('phoenix', l)), [1, 1, 2, 2, 3, 3]);
  const total = (id, f) => Array.from({ length: DEX_MAX }, (_, l) => f(id, l)).reduce((x, y) => x + y, 0);
  assert.equal(total('squirrel', cardCost), 135);
  assert.equal(total('phoenix', cardCost), 60);
  // 엽전: 정령 10×다음 레벨, 신수 20×다음 레벨
  assert.equal(coinCost('squirrel', 0), 10);
  assert.equal(coinCost('squirrel', 4), 50);
  assert.equal(coinCost('phoenix', 4), 100);
  assert.equal(total('squirrel', coinCost), 4650);
});

test('카드가 모여도 저절로 오르지 않고, 레벨 업을 누르면 카드와 엽전을 쓰고 1 오른다', () => {
  let save = { ...defaultSave(), collection: { squirrel: 3 }, shop: { ...defaultSave().shop, coins: 15 } };
  assert.deepEqual(dexInfo(save, 'squirrel'), { level: 0, cards: 3, needCards: 2, needCoins: 10, max: false, ready: true });
  save = levelUp(save, 'squirrel');
  assert.equal(save.dex.squirrel, 1);
  assert.equal(save.collection.squirrel, 1);
  assert.equal(save.shop.coins, 5);
  assert.equal(levelUp(save, 'squirrel'), null, '카드도 엽전도 모자라다');
  assert.equal(dexInfo(save, 'squirrel').ready, false);
  assert.equal(levelUp({ ...save, collection: { squirrel: 9 } }, 'squirrel'), null, '엽전이 모자라다');
  const max = { ...save, dex: { squirrel: 30 }, collection: { squirrel: 99 }, shop: { ...save.shop, coins: 99999 } };
  assert.equal(dexInfo(max, 'squirrel').max, true);
  assert.equal(levelUp(max, 'squirrel'), null);
  assert.equal(levelUp(save, 'nope'), null);
});

test('카드를 더하면 가진 장수가 쌓이고, 새로 레벨 업할 수 있게 된 것을 알려 준다', () => {
  const save = { ...defaultSave(), shop: { ...defaultSave().shop, coins: 100 } };
  const { save: next, ready } = addCards(save, { squirrel: 3, phoenix: 1, eagle: 1 });
  assert.deepEqual(next.collection, { squirrel: 3, phoenix: 1, eagle: 1 });
  assert.deepEqual(ready, ['squirrel', 'phoenix']);
  assert.deepEqual(save.collection, {}, '원래 저장은 바꾸지 않는다');
  assert.deepEqual(dexLevels({ ...next, dex: { squirrel: 2, eagle: 0 } }), { squirrel: 2 });
  const loaded = loadSave({ getItem: () => JSON.stringify({ ...next, dex: { squirrel: 2, nope: 3, eagle: 99 }, collection: { ...next.collection, nope: 5, eagle: -1 } }), setItem() {} });
  assert.deepEqual(loaded.collection, { squirrel: 3, phoenix: 1 }, '모르는 이름·이상한 값은 버린다');
  assert.deepEqual(loaded.dex, { squirrel: 2, eagle: 30 }, '레벨은 30까지');
});

test('예전 저장(모은 장수로 레벨이 저절로 오르던 것)은 쓴 카드를 새 표로 바꿔 레벨을 정하고 남은 카드는 둔다', () => {
  // 예전 정령 10레벨 = 55장을 썼다 → 새 표로 17레벨(카드 55장), 신수 10레벨 = 10장 → 10레벨
  assert.deepEqual(migrateDex({ squirrel: 57, phoenix: 12, eagle: 1 }), {
    dex: { squirrel: 17, phoenix: 10, eagle: 0 }, collection: { squirrel: 2, phoenix: 2, eagle: 1 },
  });
  const old = { version: 1, unlocked: 2, records: {}, collection: { squirrel: 57, eagle: 3 } };
  const s = loadSave({ getItem: () => JSON.stringify(old) });
  assert.deepEqual(s.dex, { squirrel: 17, eagle: 1 });
  assert.deepEqual(s.collection, { squirrel: 2, eagle: 1 });
});

test('도감 레벨만큼 그 동물·신화의 피해가 레벨당 2% 오른다 (보통 판·무한 모드 모두)', () => {
  const map = FIXED_MEADOW;
  const plain = createGame(map);
  const boosted = createGame(map, undefined, { dex: { squirrel: 5, phoenix: 10 } });
  const a = addTower(plain, 'squirrel', 5, 3);
  const b = addTower(boosted, 'squirrel', 5, 3);
  assert.ok(Math.abs(effectiveStats(boosted, b).damage - effectiveStats(plain, a).damage * 1.1) < 1e-9);
  const endless = createGame(map, undefined, { endless: true, dex: { squirrel: 5 } });
  const c = addTower(endless, 'squirrel', 5, 3);
  assert.ok(Math.abs(effectiveStats(endless, c).damage - effectiveStats(plain, a).damage * 1.1) < 1e-9);

  const mythicOf = (g) => {
    const cells = emptyCells(g);
    MYTHICS.phoenix.recipe.forEach((t, i) => addTower(g, t, ...cells[i], RECIPE_LEVELS[i]));
    return craftMythic(g, 'phoenix');
  };
  const p1 = createGame(map); const p2 = createGame(map, undefined, { dex: { phoenix: 10 } });
  const m1 = mythicStats(p1, mythicOf(p1)); const m2 = mythicStats(p2, mythicOf(p2));
  assert.ok(Math.abs(m2.damage - m1.damage * 1.2) < 1e-9);
  assert.ok(Math.abs(m2.burnDps - m1.burnDps * 1.2) < 1e-9);
});

test('이어하기는 지금 도감 레벨로 되살린다', () => {
  const g = createGame(FIXED_MEADOW, undefined, { dex: { squirrel: 2 } });
  const snap = JSON.parse(JSON.stringify(snapshotGame(g)));
  assert.deepEqual(restoreGame(snap, { dex: { squirrel: 4 } }).dex, { squirrel: 4 });
  assert.deepEqual(restoreGame(snap).dex, {});
});

test('보통 판·무한 모드 결과를 기록해도 도감은 그대로 남는다', async () => {
  const { recordResult } = await import('../js/storage.js');
  const { save } = addCards(defaultSave(), { eagle: 4 });
  const a = recordResult(save, 'meadow', { wave: 30, lives: 20, won: true });
  const b = recordResult(a, 'meadow', { wave: 40, lives: 0, won: false, endless: true });
  assert.deepEqual(b.collection, { eagle: 4 });
});
