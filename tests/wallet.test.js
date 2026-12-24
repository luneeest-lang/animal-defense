// §107 열쇠·다이아·닉네임: 판마다 열쇠 5개, 최대 50, 6분에 1개. 광고 +10(하루 3번), 💎30 가득. 다이아로 엽전·신수 카드 상자
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KEY, DIA, DIA_PACKS, defaultKeys, cleanKeys, keysNow, spendKeys, adKeys, keyAdsLeft, fillKeys,
  cleanDia, addDia, diaToCoins, diaCardBox, cleanName, mergeKeys, shortNum,
} from '../js/core/wallet.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';
import { MYTHICS } from '../js/data/mythics.js';

const T0 = Date.UTC(2026, 11, 21, 3, 0, 0);
const MIN = 60000;
const D = '2026-12-21';
const first = () => 0;

test('기본: 열쇠 50개 가득, 다이아 0, 이름 없음', () => {
  const s = defaultSave();
  assert.equal(keysNow(s, T0).n, KEY.max);
  assert.equal(KEY.max, 50);
  assert.equal(KEY.cost, 5);
  assert.equal(s.dia, 0);
  assert.equal(s.name, '');
});

test('판을 시작하면 5개가 줄고, 6분마다 1개씩 다시 찬다', () => {
  let s = spendKeys(defaultSave(), T0);
  assert.equal(keysNow(s, T0).n, 45);
  assert.equal(keysNow(s, T0).next, 6 * MIN, '다음 열쇠까지 6분');
  assert.equal(keysNow(s, T0 + 6 * MIN).n, 46);
  assert.equal(keysNow(s, T0 + 8 * MIN).next, 4 * MIN);
  assert.equal(keysNow(s, T0 + 100 * MIN).n, 50, '50을 넘지 않는다');
  assert.equal(keysNow(s, T0 + 100 * MIN).next, 0);
  // 차는 중에 또 쓰면 남은 시간은 이어진다
  s = spendKeys(s, T0 + 8 * MIN); // 46 → 41
  assert.equal(keysNow(s, T0 + 8 * MIN).n, 41);
  assert.equal(keysNow(s, T0 + 12 * MIN).n, 42);
});

test('5개보다 적으면 시작할 수 없다', () => {
  const s = { ...defaultSave(), keys: { n: 4, t: T0, day: null, ad: 0 } };
  assert.equal(spendKeys(s, T0), null);
  assert.ok(spendKeys(s, T0 + 6 * MIN), '6분 뒤 5개면 된다');
});

test('광고: +10, 하루 3번', () => {
  let s = { ...defaultSave(), keys: { n: 2, t: T0, day: null, ad: 0 } };
  assert.equal(keyAdsLeft(s, D), 3);
  s = adKeys(s, D, T0);
  assert.equal(keysNow(s, T0).n, 12);
  s = adKeys(adKeys(s, D, T0), D, T0);
  assert.equal(keyAdsLeft(s, D), 0);
  assert.equal(adKeys(s, D, T0), null);
  assert.equal(keyAdsLeft(s, '2026-12-22'), 3, '날이 바뀌면 다시 3번');
  assert.equal(keysNow(s, T0).n, 32);
  const near = { ...defaultSave(), keys: { n: 45, t: T0, day: null, ad: 0 } };
  assert.equal(keysNow(adKeys(near, D, T0), T0).n, KEY.max, '광고로도 50을 넘지 않는다');
});

test('다이아 30개로 열쇠 가득', () => {
  let s = { ...defaultSave(), keys: { n: 3, t: T0, day: null, ad: 0 }, dia: 29 };
  assert.equal(fillKeys(s, T0), null, '다이아가 모자라면 안 됨');
  s = { ...s, dia: 40 };
  const f = fillKeys(s, T0);
  assert.equal(keysNow(f, T0).n, 50);
  assert.equal(f.dia, 10);
  assert.equal(fillKeys(f, T0), null, '이미 가득이면 안 씀');
  assert.equal(DIA.fill, 30);
});

test('다이아로 엽전 500, 신수 카드 상자 3장', () => {
  let s = { ...defaultSave(), dia: 60 };
  const c0 = s.shop.coins;
  s = diaToCoins(s);
  assert.equal(s.dia, 50);
  assert.equal(s.shop.coins, c0 + 500);
  const r = diaCardBox(s, first);
  assert.equal(r.save.dia, 0);
  const ids = Object.keys(r.cards);
  assert.equal(Object.values(r.cards).reduce((a, b) => a + b, 0), 3);
  assert.ok(ids.every((id) => MYTHICS[id]), '신수 카드만');
  assert.equal(diaCardBox(r.save, first), null);
  assert.equal(diaToCoins(r.save), null);
});

test('다이아 묶음: 60·330·700, 결제는 더하기만', () => {
  assert.deepEqual(DIA_PACKS.map((p) => p.dia), [60, 330, 700]);
  assert.equal(addDia(defaultSave(), 330).dia, 330);
  assert.equal(addDia(defaultSave(), -5).dia, 0);
});

test('정리: 이상한 값은 기본으로', () => {
  assert.deepEqual(cleanKeys(null, T0), defaultKeys());
  assert.equal(cleanKeys({ n: 999, t: T0 }, T0).n, 999, '보상으로 넘친 열쇠는 그대로(§126)');
  assert.equal(cleanKeys({ n: 1e12, t: T0 }, T0).n, KEY.cap);
  assert.equal(cleanKeys({ n: -3, t: T0 }, T0).n, 0);
  assert.equal(cleanKeys({ n: 10, t: T0 + 999 * MIN }, T0).t, T0, '앞날 시간은 지금으로');
  assert.equal(cleanDia(-1), 0);
  assert.equal(cleanDia(12.7), 12);
  assert.equal(cleanDia('9'), 0);
});

test('닉네임: 앞뒤 빈칸·이상한 글자를 빼고 10글자까지', () => {
  assert.equal(cleanName('  꼬미  '), '꼬미');
  assert.equal(cleanName('a\u0000b\nc'), 'abc');
  assert.equal(cleanName('쪼꼬미신수단장님입니다요'), '쪼꼬미신수단장님입니');
  assert.equal(cleanName(42), '');
  assert.equal(cleanName('<b>x</b>'), 'bx/b', '꺾쇠는 뺀다');
});

test('저장·저장 코드·두 기기 합치기에 남는다', () => {
  const s = { ...spendKeys(defaultSave(), T0), dia: 77, name: '꼬미' };
  const back = loadSave({ getItem: () => JSON.stringify(s) });
  assert.equal(back.dia, 77);
  assert.equal(back.name, '꼬미');
  assert.equal(back.keys.n, 45);
  const code = importCode(exportCode(s));
  assert.equal(code.dia, 77);
  assert.equal(code.name, '꼬미');
  assert.equal(code.keys.n, 45);
  // 예전 저장(열쇠가 없다)은 가득
  const old = loadSave({ getItem: () => JSON.stringify({ version: 1, unlocked: 1 }) });
  assert.equal(keysNow(old, Date.now()).n, KEY.max);
  const m = mergeSaves({ ...s, dia: 5, name: '' }, { ...s, dia: 90, name: '해치' });
  assert.equal(m.dia, 90, '다이아는 많은 쪽');
  assert.equal(m.name, '해치', '이름이 없으면 다른 기기 이름');
  assert.equal(mergeKeys({ n: 3, t: T0, day: D, ad: 1 }, { n: 20, t: T0, day: D, ad: 2 }).n, 20);
  assert.equal(mergeKeys({ n: 3, t: T0, day: D, ad: 1 }, { n: 20, t: T0, day: D, ad: 2 }).ad, 2);
});

test('큰 숫자는 줄여 쓴다: 1만부터 K, 100만부터 M', () => {
  assert.equal(shortNum(9999), '9999');
  assert.equal(shortNum(12345), '12.3K');
  assert.equal(shortNum(100000), '100K');
  assert.equal(shortNum(125000), '125K');
  assert.equal(shortNum(1234567), '1.23M');
  assert.equal(shortNum(98765432), '98.8M');
  assert.equal(shortNum(10000000), '10M');
});
