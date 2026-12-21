// §111 다이아 상품: 프로필 테(꾸미기), 칭호 사기, 신수 고르기 상자, 열쇠 최대 +20, 두 번째 이어하기, 무작위 상자 확률
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRAMES } from '../js/data/frames.js';
import { TITLES } from '../js/data/titles.js';
import { DIA2, SHOP_TITLES, buyFrame, useFrame, buyTitle, pickBox, buyKeyUp, canDiaContinue, diaContinue, boxOdds } from '../js/core/diashop.js';
import { keysNow, spendKeys, KEY } from '../js/core/wallet.js';
import { canContinue, continueGame } from '../js/core/ads.js';
import { ownedTitles } from '../js/core/achievements.js';
import { createGame } from '../js/core/game.js';
import { MAPS } from '../js/data/maps.js';
import { MYTHICS } from '../js/data/mythics.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const rich = (dia = 2000) => ({ ...defaultSave(), dia });

test('가격: 테 💎100~150, 칭호 💎150, 고르기 상자 💎120(5장), 열쇠 +20 💎500, 두 번째 이어하기 💎20', () => {
  const prices = Object.values(FRAMES).map((f) => f.price);
  assert.ok(prices.length >= 3 && Math.min(...prices) === 100 && Math.max(...prices) === 150);
  assert.ok(SHOP_TITLES.length >= 1 && SHOP_TITLES.every((id) => TITLES[id]));
  assert.deepEqual([DIA2.title, DIA2.pick, DIA2.pickCards, DIA2.keyUp, DIA2.keyUpN, DIA2.cont], [150, 120, 5, 500, 20, 20]);
});

test('테: 사면 바로 쓰고, 가진 테끼리 바꾸거나 뺄 수 있다. 다이아가 모자라면 null', () => {
  const id = Object.keys(FRAMES)[0];
  assert.equal(buyFrame(rich(10), id), null);
  const s = buyFrame(rich(), id);
  assert.equal(s.dia, 2000 - FRAMES[id].price);
  assert.deepEqual([s.frames, s.frame], [[id], id]);
  assert.equal(buyFrame(s, id), null, '이미 있음');
  assert.equal(useFrame(s, null).frame, null);
  assert.equal(useFrame(s, Object.keys(FRAMES)[1]), null, '안 가진 테');
  assert.equal(useFrame(useFrame(s, null), id).frame, id);
});

test('칭호 사기: 가진 칭호가 되고 바로 단다', () => {
  const id = SHOP_TITLES[0];
  const s = buyTitle(rich(), id);
  assert.equal(s.dia, 2000 - DIA2.title);
  assert.ok(ownedTitles(s).includes(id));
  assert.equal(s.title, id);
  assert.equal(buyTitle(s, id), null);
  assert.equal(buyTitle(rich(), 'hunter'), null, '업적 칭호는 못 산다');
});

test('신수 고르기 상자: 고른 신수 카드 5장', () => {
  const r = pickBox(rich(), 'gumiho');
  assert.deepEqual(r.cards, { gumiho: 5 });
  assert.equal(r.save.dia, 2000 - 120);
  assert.equal(r.save.collection.gumiho, 5);
  assert.equal(pickBox(rich(), 'squirrel'), null, '신수만');
  assert.equal(pickBox(rich(100), 'gumiho'), null);
});

test('열쇠 최대 +20: 한 번만, 50→70, 열쇠 20개도 바로 준다, 다시 불러와도 70', () => {
  const s0 = { ...rich(), keys: { n: 30, t: 1000, day: null, ad: 0 } };
  const s = buyKeyUp(s0, 1000);
  assert.equal(s.keyUp, true);
  assert.equal(s.dia, 1500);
  const k = keysNow(s, 1000);
  assert.deepEqual([k.n, k.max], [50, KEY.max + 20]);
  assert.equal(buyKeyUp(s, 1000), null);
  const full = { ...s, keys: { n: 70, t: 0, day: null, ad: 0 } };
  assert.equal(keysNow(loadSave({ getItem: () => JSON.stringify(full) })).n, 70, '불러와도 70개 그대로');
  assert.equal(keysNow(spendKeys(full, 5000), 5000).n, 65);
  // 6분마다 차는 것도 70까지
  const later = keysNow({ ...s, keys: { n: 60, t: 0, day: null, ad: 0 } }, KEY.regenMs * 30);
  assert.equal(later.n, 70);
});

test('두 번째 이어하기: 광고 이어하기를 쓴 뒤 또 지면 💎20으로 한 번 더 (한 판에 1번)', () => {
  const g = createGame(MAPS[0]);
  g.status = 'lost';
  assert.equal(canDiaContinue(g), false, '광고 이어하기가 먼저');
  continueGame(g);
  g.status = 'lost';
  assert.equal(canContinue(g), false);
  assert.equal(canDiaContinue(g), true);
  assert.equal(diaContinue(rich(5), g), null, '다이아 모자람');
  const s = diaContinue(rich(100), g);
  assert.equal(s.dia, 80);
  assert.equal(g.status, 'running');
  assert.ok(g.lives > 0);
  g.status = 'lost';
  assert.equal(canDiaContinue(g), false, '한 판에 한 번');
  assert.equal(restoreGame(snapshotGame({ ...g, status: 'running' })).diaContinued, true);
});

test('무작위 상자 확률 표시: 신수 카드 상자는 5종 각 20%', () => {
  const odds = boxOdds();
  assert.deepEqual(Object.keys(odds).sort(), Object.keys(MYTHICS).sort());
  assert.ok(Object.values(odds).every((p) => p === 20));
});

test('테·산 칭호·열쇠 +20은 저장·저장 코드·합치기에 남는다', () => {
  const id = Object.keys(FRAMES)[0];
  const a = { ...defaultSave(), frames: [id], frame: id, titles: [SHOP_TITLES[0]], keyUp: true };
  const back = loadSave({ getItem: () => JSON.stringify({ ...a, frames: [id, 'nope'], frame: 'nope', titles: ['hunter', SHOP_TITLES[0]] }) });
  assert.deepEqual([back.frames, back.frame, back.titles, back.keyUp], [[id], null, [SHOP_TITLES[0]], true]);
  const io = importCode(exportCode(a));
  assert.deepEqual([io.frames, io.frame, io.titles, io.keyUp], [[id], id, [SHOP_TITLES[0]], true]);
  const m = mergeSaves(defaultSave(), a);
  assert.deepEqual([m.frames, m.titles, m.keyUp], [[id], [SHOP_TITLES[0]], true]);
});
