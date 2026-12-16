import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scale2x, crispSize } from '../js/ui/scale2x.js';

// 1칸 = RGBA 4바이트. 이름표로 색을 만든다
const img = (rows) => {
  const h = rows.length; const w = rows[0].length;
  const data = new Uint8ClampedArray(w * h * 4);
  rows.join('').split('').forEach((ch, i) => { if (ch === '#') data.set([0, 0, 0, 255], i * 4); });
  return { data, w, h };
};
const read = ({ data, w, h }) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (data[(y * w + x) * 4 + 3] ? '#' : '.')).join(''));

test('Scale2x: 크기가 두 배, 꽉 찬 칸은 그대로', () => {
  const out = scale2x(img(['##', '##']));
  assert.equal(out.w, 4);
  assert.equal(out.h, 4);
  assert.deepEqual(read(out), ['####', '####', '####', '####']);
});

test('Scale2x: 대각선 계단 모서리를 반 칸 채워 다듬는다', () => {
  const out = read(scale2x(img(['#.', '##'])));
  // 그냥 두 배면 오른쪽 위 2x2가 비지만, 다듬으면 계단 안쪽 모서리 한 칸이 채워진다
  assert.deepEqual(out, ['##..', '###.', '####', '####']);
});

test('또렷한 크기: 한 칸이 정수 화면 점이 되도록 가장 가까운 배수, 최소 원본 크기', () => {
  assert.equal(crispSize(190, 2.625, 64), 512);
  assert.equal(crispSize(190, 2.625, 256), 512);
  assert.equal(crispSize(10, 1, 64), 64);
  assert.equal(crispSize(128, 2, 64), 256);
});
