import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOP } from '../js/data/shop.js';
import {
  runCoins, buyCard, buyBoost, buyDisc, selectDisc, takeBoost, applyBoost, cleanShop,
} from '../js/core/shop.js';
import { defaultSave, loadSave, writeSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';
import { createGame, CONFIG } from '../js/core/game.js';
import { withLayout } from '../js/core/layouts.js';
import { MAPS } from '../js/data/maps.js';

const rich = (coins) => ({ ...defaultSave(), shop: { ...defaultSave().shop, coins } });
const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };

test('새 기록은 엽전 0, 기본 원판(한지)만 가지고 판 도움은 없다', () => {
  assert.deepEqual(defaultSave().shop, { coins: 0, discs: ['hanji'], disc: 'hanji', boost: null, winDay: null });
});

test('판이 끝나면: 웨이브 수 + 이기면 맵 보너스 + 새 별, 그날 첫 승리는 2배, 업적은 따로 더한다', () => {
  const r = runCoins({ mapIndex: 1, wave: 30, won: true, endless: false, newStars: 1, firstWinToday: true, achievements: 2 });
  assert.deepEqual(r.lines.map((l) => [l.key, l.amount]), [['wave', 45], ['win', 60], ['stars', 30], ['daily', 135], ['ach', 150]]);
  assert.equal(r.total, 420);
  const lost = runCoins({ mapIndex: 2, wave: 12, won: false, endless: false, newStars: 0, firstWinToday: true, achievements: 0 });
  assert.deepEqual(lost.lines.map((l) => l.key), ['wave'], '지면 웨이브 몫만 (첫 승리 2배도 없음)');
  assert.equal(lost.total, 18);
  assert.equal(runCoins({ mapIndex: 0, wave: 0, won: false, endless: false, newStars: 0, firstWinToday: false, achievements: 0 }).total, 0);
});

test('도감 카드: 엽전으로 사면 그 카드가 1장 늘고, 모자라면 못 산다', () => {
  const s = buyCard(rich(100), 'eagle');
  assert.equal(s.shop.coins, 100 - SHOP.cardPrice.animal);
  assert.equal(s.collection.eagle, 1);
  assert.equal(buyCard(rich(SHOP.cardPrice.mythic - 1), 'haetae'), null);
  assert.equal(buyCard(rich(SHOP.cardPrice.mythic), 'haetae').collection.haetae, 1);
  assert.equal(buyCard(rich(999), 'dragon'), null);
});

test('판 도움은 한 번에 하나만 사 둘 수 있고, 다음 판을 시작할 때 쓰인다', () => {
  const s = buyBoost(rich(100), 'gold');
  assert.equal(s.shop.boost, 'gold');
  assert.equal(s.shop.coins, 100 - SHOP.boosts.gold.price);
  assert.equal(buyBoost(s, 'gate'), null, '이미 사 둔 도움이 있다');
  assert.equal(buyBoost(rich(10), 'gate'), null);
  const { save, boost } = takeBoost(s);
  assert.equal(boost, 'gold');
  assert.equal(save.shop.boost, null);
  assert.equal(takeBoost(save).boost, null);
});

test('판 도움 효과: 골드 +50, 생명 +3, 아기 동물 2마리', () => {
  const map = withLayout(MAPS[0], 0);
  const g1 = createGame(map); applyBoost(g1, 'gold');
  assert.equal(g1.gold, CONFIG.startGold + SHOP.boosts.gold.gold);
  const g2 = createGame(map); applyBoost(g2, 'gate');
  assert.equal(g2.lives, CONFIG.startLives + SHOP.boosts.gate.lives);
  const g3 = createGame(map); applyBoost(g3, 'luck', () => 0.3);
  assert.equal(g3.towers.length, SHOP.boosts.luck.babies);
  assert.ok(g3.towers.every((t) => t.level === 0 && t.invested === 0));
  assert.equal(g3.gold, CONFIG.startGold, '골드는 그대로');
});

test('원판 무늬: 사면 가지고, 고르면 바뀐다. 이미 가진 것은 다시 사지 않는다', () => {
  const s = buyDisc(rich(500), 'plum');
  assert.ok(s.shop.discs.includes('plum'));
  assert.equal(s.shop.disc, 'plum', '사면 바로 쓴다');
  assert.equal(buyDisc(s, 'plum'), null);
  assert.equal(selectDisc(s, 'hanji').shop.disc, 'hanji');
  assert.equal(selectDisc(s, 'taegeuk'), null, '없는 무늬는 고를 수 없다');
});

test('저장·불러오기: 상점 필드를 지키고 이상한 값은 고친다', () => {
  const store = mem();
  const s = buyDisc(buyBoost(rich(900), 'luck'), 'wave');
  writeSave(store, s);
  assert.deepEqual(loadSave(store).shop, s.shop);
  assert.deepEqual(cleanShop({ coins: -5, discs: ['nope'], disc: 'wave', boost: 'x', winDay: 3 }), defaultSave().shop);
  assert.deepEqual(cleanShop(undefined), defaultSave().shop);
});

test('기록 옮기기 코드에도 엽전·무늬가 담기고, 합치면 더 많은 쪽·합집합', () => {
  const a = buyDisc(rich(500), 'plum');
  assert.deepEqual(importCode(exportCode(a)).shop.discs, ['hanji', 'plum']);
  const b = buyDisc(rich(900), 'wave');
  const m = mergeSaves(a, b);
  assert.equal(m.shop.coins, Math.max(a.shop.coins, b.shop.coins));
  assert.deepEqual([...m.shop.discs].sort(), ['hanji', 'plum', 'wave']);
  assert.deepEqual(mergeSaves(m, m).shop, m.shop);
});

test('골드 보상 1.5배(§115): 출석·임무·광고·도감 별도 함께 올랐다', async () => {
  const { ATT_DAYS, ATT_MILESTONES } = await import('../js/data/attendance.js');
  const { QUEST_COINS } = await import('../js/data/quests.js');
  const { AD } = await import('../js/core/ads.js');
  const { STAR_REWARDS } = await import('../js/data/dexbook.js');
  assert.deepEqual(ATT_DAYS.filter((d) => d.coins).map((d) => d.coins), [75, 120, 180, 225]);
  assert.deepEqual(ATT_MILESTONES.filter((d) => d.coins).map((d) => d.coins), [300, 750]);
  assert.equal(QUEST_COINS, 45);
  assert.equal(AD.shopCoins, 75);
  assert.deepEqual(STAR_REWARDS.slice(0, 2).map((r) => r.coins), [30, 75]);
  assert.deepEqual(SHOP.earn.winBonus, [30, 60, 90, 150]);
});
