// 첫 화면(§125): 신수단 대문
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { showsTitle, accountOpen, titleUnit } from '../js/ui/title.js';
import { VERSION } from '../js/version.js';

test('첫 화면: 웹게임 사이트와 자동 검사·촬영에서는 바로 로비로 간다', () => {
  assert.equal(showsTitle({}), true);
  assert.equal(showsTitle({ crazy: true }), false);
  assert.equal(showsTitle({ automated: true }), false);
});

test('계정 연결: 준비되기 전에는 숨기고, 미리보기 주소에서만 보인다', () => {
  assert.equal(accountOpen(''), false);
  assert.equal(accountOpen('?accounts=10'), false);
  assert.equal(accountOpen('?account=1'), true);
  assert.equal(accountOpen('?a=b&account=1'), true);
});

test('대문 크기: 폭에 맞추되 낮은 화면에서는 줄인다', () => {
  assert.equal(titleUnit(390, 844), 1);
  assert.ok(titleUnit(360, 640) < 360 / 390);
  // 지붕 꼭대기가 화면 안에 있다 (지붕은 밑에서 680)
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932], [768, 1024]]) assert.ok(680 * titleUnit(w, h) < h - 60, `${w}x${h}`);
});

test('버전: 첫 화면 숫자와 안드로이드 앱 버전이 같다', () => {
  assert.ok(fs.readFileSync('app/android/app/build.gradle', 'utf8').includes(`versionName "${VERSION}"`));
});
