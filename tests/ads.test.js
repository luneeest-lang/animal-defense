// §103 보상형 광고: ① 결과 엽전 2배 ② 졌을 때 이어하기(생명 +5, 한 판 1번) ③ 출석 2배(하루 1번) ④ 상점 무료 엽전(하루 5번)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AD, SPEED, fastLeft, useFastAd, speedOf, mergeAds, defaultAds, cleanAds, adsToday, useShopAd, useAttDouble, doubleCoins, canContinue, continueGame } from '../js/core/ads.js';
import { claimAtt } from '../js/core/attendance.js';
import { ATT_DAYS } from '../js/data/attendance.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode } from '../js/savecode.js';
import { createGame } from '../js/core/game.js';
import { MAPS } from '../js/data/maps.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const first = () => 0;
const D = '2026-12-20';

test('기본값과 정리: 날이 바뀌면 횟수가 새로', () => {
  assert.deepEqual(defaultSave().ads, defaultAds());
  assert.deepEqual(cleanAds({ day: 'x', shop: 9 }), defaultAds());
  const s = { ...defaultSave(), ads: { day: '2026-12-19', shop: 5, att: true } };
  assert.deepEqual(adsToday(s, D), { shopLeft: AD.shopPerDay, attDouble: true });
  assert.deepEqual(adsToday(s, '2026-12-19'), { shopLeft: 0, attDouble: false });
});

test('④ 상점 무료 엽전: 하루 5번, 한 번에 50', () => {
  let s = defaultSave();
  const c0 = s.shop.coins;
  for (let i = 0; i < AD.shopPerDay; i++) s = useShopAd(s, D);
  assert.equal(s.shop.coins, c0 + AD.shopCoins * AD.shopPerDay);
  assert.equal(useShopAd(s, D), null);
  assert.ok(useShopAd(s, '2026-12-21'));
});

test('③ 출석 2배: 오늘 받은 뒤 한 번, 오늘 칸 보상을 한 번 더', () => {
  let s = defaultSave();
  assert.equal(useAttDouble(s, D, first), null, '받기 전에는 안 됨');
  s = claimAtt(s, D, first).save; // 1일째: 엽전 50
  const r = useAttDouble(s, D, first);
  assert.equal(r.save.shop.coins, s.shop.coins + ATT_DAYS[0].coins);
  assert.equal(r.coins, ATT_DAYS[0].coins);
  assert.equal(useAttDouble(r.save, D, first), null, '하루 한 번');
  assert.equal(r.save.att.total, 1, '출석 일수는 그대로');
});

test('① 결과 2배: 받은 엽전만큼 한 번 더', () => {
  const s = defaultSave();
  assert.equal(doubleCoins(s, 110).shop.coins, s.shop.coins + 110);
});

test('② 이어하기: 진 판에서 한 번, 생명 +5로 다시 진행. 이어하기 저장에도 남는다', () => {
  const g = createGame(MAPS[0]);
  assert.equal(canContinue(g), false, '진행 중에는 안 됨');
  g.status = 'lost'; g.lives = 0;
  assert.equal(canContinue(g), true);
  continueGame(g);
  assert.equal(g.status, 'running');
  assert.equal(g.lives, AD.continueLives);
  g.status = 'lost';
  assert.equal(canContinue(g), false, '한 판에 한 번');
  g.status = 'running';
  const back = restoreGame(snapshotGame(g));
  assert.equal(back.adContinued, true);
});

test('저장·저장 코드에 광고 횟수가 남는다', () => {
  const s = useShopAd(defaultSave(), D);
  assert.deepEqual(loadSave({ getItem: () => JSON.stringify(s) }).ads, s.ads);
  assert.deepEqual(importCode(exportCode(s)).ads, s.ads);
});

test('⑤ 배속(§116): 기본 1.5배, 광고를 보면 20분 동안 2.5배', () => {
  const now = 1_800_000_000_000;
  const MIN = 60_000;
  let s = defaultSave();
  assert.deepEqual([SPEED.base, SPEED.fast, SPEED.fastMin], [1.5, 2.5, 20]);
  assert.equal(fastLeft(s, now), 0);
  assert.equal(speedOf(s, true, now), 1.5, '광고를 안 봤으면 켜도 기본');
  s = useFastAd(s, now);
  assert.equal(fastLeft(s, now), 20 * MIN);
  assert.equal(speedOf(s, true, now + 20 * MIN - 1), 2.5);
  assert.equal(speedOf(s, false, now), 1.5, '끄면 기본');
  assert.equal(speedOf(s, true, now + 20 * MIN), 1.5, '20분이 지나면 기본으로');
  assert.equal(fastLeft(s, now + 99 * MIN), 0);
});

test('⑤ 배속 시간은 저장되고, 날이 바뀌거나 다른 광고를 봐도 남는다', () => {
  const now = Date.now();
  const s = { ...useFastAd(defaultSave(), now), ads: { ...useFastAd(defaultSave(), now).ads, day: D, shop: 1 } };
  assert.equal(useShopAd(s, '2026-12-21').ads.fast, s.ads.fast);
  assert.equal(cleanAds({ day: null, fast: 123 }).fast, 123, '날짜가 없어도 남는다');
  assert.equal(cleanAds({ day: D, fast: 'x' }).fast, 0);
  assert.equal(cleanAds({ day: D, fast: -5 }).fast, 0);
  const store = { getItem: () => JSON.stringify(s), setItem() {}, removeItem() {} };
  assert.equal((loadSave(store).save ?? loadSave(store)).ads.fast, s.ads.fast);
  assert.equal(importCode(exportCode(s)).ads.fast, s.ads.fast);
  assert.equal(mergeAds({ day: D, fast: 9 }, { day: '2026-12-21', fast: 4 }).fast, 9);
  // 휴대폰 시계를 뒤로 돌려도 20분보다 길어지지 않는다
  assert.equal(fastLeft(useFastAd(defaultSave(), now), now - 3_600_000), 20 * 60_000);
});
