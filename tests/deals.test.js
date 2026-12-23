import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dealsOf, dealInfo, buyDeal, cleanDeal, mergeDeal, giftReady } from '../js/core/deals.js';
import { SHOP } from '../js/data/shop.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';
import { keysNow } from '../js/core/wallet.js';
import { defaultSave } from '../js/storage.js';

const D = '2026-12-23';
const rich = (o = {}) => ({ ...defaultSave(), shop: { ...defaultSave().shop, coins: 5000 }, dia: 500, ...o });

test('오늘의 상점 6칸: 선물·정령 둘·신수(골드)·신수(다이아)·열쇠, 같은 날은 늘 같다', () => {
  for (let i = 1; i <= 28; i++) {
    const day = `2027-02-${String(i).padStart(2, '0')}`;
    const d = dealsOf(day);
    assert.deepEqual(d.map((x) => x.kind), ['gift', 'card', 'card', 'card', 'card', 'keys']);
    assert.ok(TOWERS[d[1].id] && TOWERS[d[2].id] && d[1].id !== d[2].id);
    assert.ok(MYTHICS[d[3].id] && MYTHICS[d[4].id] && d[3].id !== d[4].id);
    assert.deepEqual(d.map((x) => x.cur), ['free', 'coins', 'coins', 'coins', 'dia', 'dia']);
    for (const x of d.slice(1)) { assert.ok(x.price < x.base && [20, 30].includes(x.off)); assert.equal(x.price, Math.floor((x.base * (100 - x.off)) / 100)); }
    assert.deepEqual(dealsOf(day), d);
  }
  assert.notDeepEqual(dealsOf('2027-02-01'), dealsOf('2027-02-02'));
});

test('선물은 하루 한 번, 날이 바뀌면 다시', () => {
  const s = defaultSave();
  assert.equal(giftReady(s, D), true);
  const r = buyDeal(s, D, 0);
  assert.equal(r.save.shop.coins, SHOP.deal.gift);
  assert.equal(giftReady(r.save, D), false);
  assert.equal(buyDeal(r.save, D, 0).fail, 'got');
  assert.equal(giftReady(r.save, '2026-12-24'), true);
});

test('카드를 할인 값에 사면 카드가 들어오고 하루 한 번만 살 수 있다', () => {
  const s = rich();
  const d = dealsOf(D);
  const a = buyDeal(s, D, 1).save;
  assert.equal(a.collection[d[1].id], d[1].n);
  assert.equal(a.shop.coins, 5000 - d[1].price);
  assert.equal(dealInfo(a, D)[1].got, true);
  assert.equal(buyDeal(a, D, 1).fail, 'got');
  const b = buyDeal(a, D, 4).save;
  assert.equal(b.dia, 500 - d[4].price);
  assert.equal(b.collection[d[4].id], d[4].n);
  assert.equal(buyDeal(defaultSave(), D, 1).fail, 'coins');
  assert.equal(buyDeal(defaultSave(), D, 4).fail, 'dia');
  assert.equal(buyDeal(s, D, 9), null);
});

test('열쇠 20개는 20개가 다 들어갈 때만 산다', () => {
  const now = 1e12;
  const keys = (n) => ({ n, t: now, day: null, ad: 0 });
  assert.equal(buyDeal(rich({ keys: keys(31) }), D, 5, now).fail, 'keys');
  const r = buyDeal(rich({ keys: keys(30) }), D, 5, now);
  assert.equal(keysNow(r.save, now).n, 50);
});

test('기록 정리와 합치기', () => {
  assert.deepEqual(cleanDeal('x'), { day: null, got: 0 });
  assert.deepEqual(cleanDeal({ day: D, got: 999 }), { day: D, got: 999 & 63 });
  assert.deepEqual(mergeDeal({ day: D, got: 1 }, { day: D, got: 4 }), { day: D, got: 5 });
  assert.deepEqual(mergeDeal({ day: D, got: 1 }, { day: '2026-12-24', got: 4 }), { day: '2026-12-24', got: 4 });
});
