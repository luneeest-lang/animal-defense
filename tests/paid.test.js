import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAID, cleanBuys, defaultBuys, mergeBuys, grantPurchase, passInfo, claimPass, firstDouble, adFree } from '../js/core/paid.js';
import { DIA_PACKS, keysNow } from '../js/core/wallet.js';
import { defaultSave } from '../js/storage.js';

const D = '2026-12-23';
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test('스타터 묶음: 다이아·골드·신수 카드 10장, 한 번만', () => {
  const s = grantPurchase(defaultSave(), 'starter', D, () => 0.5);
  assert.deepEqual([s.dia, s.shop.coins, sum(s.collection), s.buys.starter], [300, 2000, 10, true]);
  assert.equal(grantPurchase(s, 'starter', D), null);
});

test('다이아 묶음: 묶음마다 처음 한 번만 2배', () => {
  const pk = DIA_PACKS[1];
  assert.equal(firstDouble(defaultSave(), pk.id), true);
  const a = grantPurchase(defaultSave(), pk.id, D);
  assert.equal(a.dia, pk.dia * 2);
  assert.equal(firstDouble(a, pk.id), false);
  assert.equal(firstDouble(a, DIA_PACKS[0].id), true);
  assert.equal(grantPurchase(a, pk.id, D).dia, pk.dia * 3);
  assert.equal(grantPurchase(a, 'nope', D), null);
});

test('월 회원: 바로 300, 30일 동안 하루 한 번, 다시 사면 이어 붙는다', () => {
  const now = 1e12;
  assert.deepEqual(passInfo(defaultSave(), D), { on: false, left: 0, ready: false });
  let s = grantPurchase({ ...defaultSave(), keys: { n: 10, t: now, day: null, ad: 0 } }, 'pass', D);
  assert.equal(s.dia, PAID.pass.dia);
  assert.deepEqual(passInfo(s, D), { on: true, left: 30, ready: true });
  s = claimPass(s, D, now);
  assert.equal(s.dia, 320);
  assert.equal(keysNow(s, now).n, 20);
  assert.equal(claimPass(s, D, now), null);
  assert.deepEqual(passInfo(s, '2027-01-21'), { on: true, left: 1, ready: true });
  assert.equal(passInfo(s, '2027-01-22').on, false);
  assert.equal(claimPass(s, '2027-01-22', now), null);
  assert.equal(passInfo(grantPurchase(s, 'pass', '2026-12-24'), '2026-12-24').left, 59);
});

test('기록 정리와 합치기', () => {
  assert.deepEqual(cleanBuys(null), defaultBuys());
  assert.deepEqual(cleanBuys({ starter: 1, first: ['dia_60', 'x'], pass: 'no', got: D }), { starter: false, first: ['dia_60'], pass: null, got: D, noAds: false });
  assert.deepEqual(mergeBuys({ starter: true, first: ['dia_60'], pass: D, got: null }, { starter: false, first: ['dia_330'], pass: '2027-01-01', got: D }),
    { starter: true, first: ['dia_60', 'dia_330'], pass: '2027-01-01', got: D, noAds: false });
});

test('광고 제거(§137): 9,900원, 한 번 사면 계속. 두 기기를 합쳐도 남는다', () => {
  assert.equal(PAID.noAds.price, '₩9,900');
  assert.equal(adFree(defaultSave()), false);
  const s = grantPurchase(defaultSave(), 'noAds', D);
  assert.equal(adFree(s), true);
  assert.equal(grantPurchase(s, 'noAds', D), null, '두 번은 못 산다');
  assert.equal(adFree({ buys: mergeBuys(defaultBuys(), s.buys) }), true);
  assert.equal(adFree({ buys: cleanBuys({ noAds: 'yes' }) }), false);
  assert.equal(adFree(grantPurchase(s, 'pass', D)), true, '다른 것을 사도 그대로');
});
