import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACC, xpNeed, accInfo, gainXp, cleanXp, XP_TOTAL } from '../js/core/account.js';
import { defaultSave, loadSave, SAVE_KEY } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';

const with_ = (patch) => ({ ...defaultSave(), ...patch });
const NOW = 1_800_000_000_000;

test('필요한 경험치: 2판, 3판, 4판 … 최대 10판', () => {
  assert.deepEqual([1, 2, 3, 7, 9, 10, 99].map(xpNeed), [200, 300, 400, 800, 1000, 1000, 1000]);
});

test('새 계정은 1레벨 0에서 시작하고, 쌓인 경험치로 레벨을 센다', () => {
  assert.deepEqual(accInfo(defaultSave()), { level: 1, have: 0, need: 200, max: false });
  assert.deepEqual(accInfo({}), { level: 1, have: 0, need: 200, max: false });
  assert.deepEqual(accInfo({ xp: 199 }), { level: 1, have: 199, need: 200, max: false });
  assert.deepEqual(accInfo({ xp: 200 }), { level: 2, have: 0, need: 300, max: false });
  assert.deepEqual(accInfo({ xp: 3000 }), { level: 7, have: 300, need: 800, max: false });
});

test('한 판에 100. 5웨이브를 못 막은 판은 없다', () => {
  assert.equal(gainXp(defaultSave(), 4, NOW), null);
  const r = gainXp(defaultSave(), 5, NOW);
  assert.equal(r.gain, 100);
  assert.equal(r.save.xp, 100);
  assert.equal(r.ups, 0);
  assert.deepEqual(r.before, { level: 1, have: 0, need: 200, max: false });
  assert.deepEqual(r.after, { level: 1, have: 100, need: 200, max: false });
  assert.deepEqual(r.reward, { coins: 0, keys: 0, dia: 0 });
  assert.equal(gainXp(defaultSave(), 30, NOW).gain, 100);
});

test('레벨이 오르면 골드 100과 열쇠 5개, 5의 배수 레벨은 다이아 20개', () => {
  const s = with_({ xp: 100, keys: { n: 10, t: NOW, day: null, ad: 0 } });
  const r = gainXp(s, 30, NOW);
  assert.equal(r.after.level, 2);
  assert.equal(r.ups, 1);
  assert.deepEqual(r.reward, { coins: 100, keys: 5, dia: 0 });
  assert.equal(r.save.shop.coins, 100);
  assert.equal(r.save.keys.n, 15);
  assert.equal(s.xp, 100, '원래 기록은 그대로');
  const five = gainXp(with_({ xp: 1300, dia: 7, keys: { n: 10, t: NOW, day: null, ad: 0 } }), 30, NOW);
  assert.equal(five.after.level, 5);
  assert.deepEqual(five.reward, { coins: 100, keys: 5, dia: 20 });
  assert.equal(five.save.dia, 27);
});

test('열쇠는 가득(50)을 넘지 않고, 실제로 받은 만큼만 알린다', () => {
  const at = (n) => gainXp(with_({ xp: 100, keys: { n, t: NOW, day: null, ad: 0 } }), 30, NOW);
  assert.equal(at(48).reward.keys, 2);
  assert.equal(at(48).save.keys.n, 50);
  assert.equal(at(50).reward.keys, 0);
  const up = gainXp(with_({ xp: 100, keyUp: true, keys: { n: 50, t: NOW, day: null, ad: 0 } }), 30, NOW);
  assert.equal(up.save.keys.n, 55);
});

test('100레벨에서 멈춘다', () => {
  const near = gainXp(with_({ xp: XP_TOTAL - 100 }), 30, NOW);
  assert.equal(near.after.level, ACC.max);
  assert.equal(near.after.max, true);
  assert.equal(gainXp(near.save, 30, NOW).gain, 0);
  assert.equal(gainXp(near.save, 30, NOW).save.xp, XP_TOTAL);
});

test('저장: 이상한 값은 0, 너무 큰 값은 끝까지만. 저장 코드에 남고 합치면 큰 쪽', () => {
  for (const bad of [undefined, null, 'x', -5, NaN, {}]) assert.equal(cleanXp(bad), 0);
  assert.equal(cleanXp(1e12), XP_TOTAL);
  assert.equal(cleanXp(150.9), 150);
  const raw = JSON.stringify({ version: 1, unlocked: 1, xp: 450 });
  assert.equal(loadSave({ getItem: (k) => (k === SAVE_KEY ? raw : null) }).xp, 450);
  assert.equal(importCode(exportCode(with_({ xp: 450 }))).xp, 450);
  assert.equal(mergeSaves(with_({ xp: 450 }), with_({ xp: 900 })).xp, 900);
  assert.equal(mergeSaves(with_({ xp: 900 }), with_({ xp: 450 })).xp, 900);
});
