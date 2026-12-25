import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitBoard, placeBoard, battleRooms } from '../js/ui/layout.js';

test('가로로 넓은 자리에는 16:10 맵을 빈틈 없이 맞춘다 (잘리지 않음)', () => {
  assert.deepEqual(fitBoard(708, 338), { width: 540, height: 337, portrait: false });
  assert.deepEqual(fitBoard(400, 400), { width: 400, height: 250, portrait: false });
});

test('세로로 긴 자리에는 맵을 돌려 10:16으로 맞춘다', () => {
  assert.deepEqual(fitBoard(390, 700), { width: 390, height: 624, portrait: true });
  assert.deepEqual(fitBoard(390, 500), { width: 312, height: 499, portrait: true });
});

test('결과는 항상 자리 안에 들어가고, 아주 큰 화면에서는 최대 크기로 제한한다', () => {
  for (const [w, h] of [[360, 553], [531, 323], [1, 1], [997, 611], [413, 913]]) {
    const r = fitBoard(w, h);
    assert.ok(r.width <= w && r.height <= h, JSON.stringify([w, h, r]));
  }
  assert.equal(fitBoard(3000, 2000).width, 1100);
  assert.equal(fitBoard(1000, 3000).width, 560);
  assert.deepEqual(fitBoard(0, 0), { width: 0, height: 0, portrait: false });
});

test('세로 맵(7x10)은 돌리지 않는다: 휴대폰은 그대로 꽉 차게, 컴퓨터는 가운데 세로로', () => {
  assert.deepEqual(fitBoard(390, 700, 7, 10), { width: 390, height: 557, portrait: false });
  const desk = fitBoard(1100, 640, 7, 10);
  assert.equal(desk.portrait, false);
  assert.ok(desk.height <= 640 && desk.width < desk.height, JSON.stringify(desk));
  assert.equal(Math.round((desk.width / desk.height) * 10), 7);
});

test('세로 맵은 큰 화면에서 높이를 꽉 채운다 (휴대폰용 폭 제한 560px에 걸리지 않는다)', () => {
  const big = fitBoard(1700, 1000, 7, 10);
  assert.equal(big.height, 1000);
  assert.equal(big.width, 700);
});

test('전투 맵 자리(§129): 위는 보스 막대, 아래는 필살기 단추 자리를 비우고, 짧은 화면은 덜 비운다', () => {
  for (const [w, h, view] of [[412, 640, 860], [390, 620, 844], [360, 426, 640], [320, 354, 568]]) {
    const b = placeBoard(w, h, [w, view], 8, 10);
    const [top, bottom] = battleRooms(w, view);
    assert.ok(b.y >= top && b.y + b.height <= h - bottom, `${w}x${h}`);
    assert.ok(b.x >= 6 && b.x + b.width <= w - 6);
    assert.equal(b.portrait, false);
  }
  assert.ok(battleRooms(360, 640)[1] < battleRooms(390, 844)[1]);
});
