import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimAll, claimable, claimableCount, nextChest } from '../js/core/achievements.js';
import { levelUpAll, dexInfo, DEX_IDS } from '../js/core/dex.js';
import { defaultSave, emptyTotals } from '../js/storage.js';

test('업적 모두 받기: 모든 단계와 점수 상자까지 한 번에', () => {
  const s = { ...defaultSave(), totals: { ...emptyTotals(), kills: 60000, summons: 5000, plays: 200, waves: 9000 } };
  const n = claimableCount(s);
  assert.ok(n > 10);
  const r = claimAll(s, () => 0);
  assert.equal(r.count, n);
  assert.equal(claimable(r.save).length, 0);
  assert.equal(nextChest(r.save).ready, false);
  assert.ok(r.save.achChest >= 1);
  assert.equal(r.save.dia, r.dia);
  assert.equal(r.save.shop.coins, r.coins);
  assert.deepEqual(r.save.collection, r.cards);
  assert.ok(r.titles.includes('hunter'));
  assert.equal(claimAll(r.save), null);
});

test('모두 레벨 올리기: 카드와 골드가 되는 만큼, 낮은 레벨부터, 고른 칸만', () => {
  const s = { ...defaultSave(), collection: { squirrel: 6, eagle: 2, phoenix: 1 }, dex: { squirrel: 1 }, shop: { ...defaultSave().shop, coins: 1000 } };
  const r = levelUpAll(s, ['squirrel', 'eagle']);
  assert.deepEqual([r.save.dex.squirrel, r.save.dex.eagle, r.save.dex.phoenix], [4, 1, undefined]);
  assert.equal(r.count, 4);
  assert.equal(r.spent, 20 + 30 + 40 + 10);
  assert.equal(r.save.shop.coins, 1000 - r.spent);
  const poor = levelUpAll({ ...s, shop: { ...s.shop, coins: 10 } });
  assert.deepEqual([poor.count, poor.save.dex.eagle], [1, 1]);
  assert.equal(DEX_IDS.some((id) => dexInfo(poor.save, id).ready), false);
  assert.equal(levelUpAll(poor.save), null);
});
