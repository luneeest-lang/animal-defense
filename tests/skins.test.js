// §112 신수 겉모습: 색을 바꾼 신수 그림(💎300~500), 힘은 그대로. 사면 바로 입고, 벗거나 바꿀 수 있다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKINS } from '../js/data/skins.js';
import { MYTHICS } from '../js/data/mythics.js';
import { buySkin, wearSkin, wornSkins, recolorPixels } from '../js/core/skins.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';

const rich = (dia = 3000) => ({ ...defaultSave(), dia });

test('겉모습: 신수마다 하나 이상, 값은 💎300~500, 힘에 닿는 값이 없다', () => {
  for (const id of Object.keys(MYTHICS)) assert.ok(Object.values(SKINS).some((s) => s.mythic === id), id);
  for (const s of Object.values(SKINS)) {
    assert.ok(s.price >= 300 && s.price <= 500);
    assert.ok(Object.keys(s).every((k) => ['hue', 'tint', 'light', 'mythic', 'price', 'sat'].includes(k)), '색 값만');
  }
});

test('사기: 다이아를 내고 바로 입는다. 모자라거나 이미 있으면 null', () => {
  const [id, def] = Object.entries(SKINS)[0];
  assert.equal(buySkin(rich(10), id), null);
  const s = buySkin(rich(), id);
  assert.equal(s.dia, 3000 - def.price);
  assert.deepEqual(s.skins, [id]);
  assert.deepEqual(wornSkins(s), { [def.mythic]: id });
  assert.equal(buySkin(s, id), null);
  assert.equal(buySkin(rich(), 'nope'), null);
});

test('입기·벗기: 가진 겉모습만, 그 신수에 맞는 것만', () => {
  const [id, def] = Object.entries(SKINS)[0];
  const other = Object.keys(MYTHICS).find((m) => m !== def.mythic);
  const s = buySkin(rich(), id);
  assert.deepEqual(wornSkins(wearSkin(s, def.mythic, null)), {});
  assert.equal(wearSkin(s, other, id), null, '다른 신수에는 못 입는다');
  const [id2] = Object.entries(SKINS).find(([, d]) => d.mythic !== def.mythic);
  assert.equal(wearSkin(s, SKINS[id2].mythic, id2), null, '안 가진 겉모습');
  assert.deepEqual(wornSkins(wearSkin(wearSkin(s, def.mythic, null), def.mythic, id)), { [def.mythic]: id });
});

test('색 바꾸기: 투명·먹선은 그대로, 나머지는 색이 바뀐다', () => {
  // 빨강 한 점, 먹선(거의 검정) 한 점, 투명 한 점
  const px = new Uint8ClampedArray([220, 40, 30, 255, 20, 16, 14, 255, 200, 50, 50, 0]);
  const out = recolorPixels(px, { hue: 120, sat: 1, light: 0 });
  assert.ok(out[1] > out[0], '빨강 → 초록 쪽');
  assert.deepEqual([...out.slice(4, 8)], [20, 16, 14, 255]);
  assert.deepEqual([...out.slice(8, 12)], [200, 50, 50, 0]);
  assert.deepEqual([...px.slice(0, 4)], [220, 40, 30, 255], '원본은 그대로');
  // 물들이기: 흰 점도 그 색으로 옅게
  const white = recolorPixels(new Uint8ClampedArray([240, 240, 240, 255]), { tint: 45, sat: 1.6, light: 0 });
  assert.ok(white[0] > white[2] + 20, '흰색 → 금빛');
});

test('겉모습은 저장·저장 코드·두 기기 합치기에 남는다', () => {
  const [id, def] = Object.entries(SKINS)[0];
  const a = buySkin(rich(), id);
  const back = loadSave({ getItem: () => JSON.stringify({ ...a, skins: [id, 'nope'], skin: { ...a.skin, nope: id, [def.mythic]: id } }) });
  assert.deepEqual([back.skins, back.skin], [[id], { [def.mythic]: id }]);
  const io = importCode(exportCode(a));
  assert.deepEqual([io.skins, io.skin], [[id], { [def.mythic]: id }]);
  const m = mergeSaves(defaultSave(), a);
  assert.deepEqual([m.skins, wornSkins(m)], [[id], { [def.mythic]: id }]);
});

test('겉모습 값은 모두 같다 (§137)', () => {
  assert.deepEqual([...new Set(Object.values(SKINS).map((s) => s.price))], [400]);
});
