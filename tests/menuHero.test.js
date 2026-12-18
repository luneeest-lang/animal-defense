// §100 무대: 낮은 무대에서도 신수 다섯 자리가 모두 있고, 뒤 둘은 옆 아이콘 줄(양끝 약 20%)을 비켜 선다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageSpots } from '../js/ui/menuHero.js';

test('낮은 무대(주소창 있는 휴대폰)에서도 자리 다섯, 뒤 둘은 안쪽', () => {
  for (const [W, H] of [[360, 291], [390, 331], [412, 378]]) {
    const { spots } = stageSpots(W, H);
    assert.equal(spots.length, 5);
    assert.ok(spots[1].x >= W * 0.25 && spots[2].x <= W * 0.75, `${W}x${H}`);
  }
});

test('높은 무대는 예전 자리 그대로', () => {
  const { spots } = stageSpots(390, 522);
  assert.equal(spots[1].x, 390 * 0.2);
});
