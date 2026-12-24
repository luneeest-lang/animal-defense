// 첫 화면(§125): 신수단 대문
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { showsTitle, titleUnit } from '../js/ui/title.js';
import { VERSION } from '../js/version.js';

test('첫 화면: 웹게임 사이트와 자동 검사·촬영에서는 바로 로비로 간다', () => {
  assert.equal(showsTitle({}), true);
  assert.equal(showsTitle({ crazy: true }), false);
  assert.equal(showsTitle({ automated: true }), false);
});

test('첫 화면 하나에 대문과 로그인 단추가 함께 있다', () => {
  const title = fs.readFileSync('index.html', 'utf8').match(/<section id="title"[\s\S]*?<\/section>/)[0];
  for (const id of ['title-art', 'btn-google', 'btn-apple', 'btn-guest']) assert.ok(title.includes(`id="${id}"`), id);
});

test('대문 크기: 로그인 판 위에 지붕까지 다 들어간다', () => {
  for (const [w, h, sheet, top] of [[320, 568, 215, 0], [360, 640, 215, 0], [390, 844, 270, 54], [430, 932, 300, 59], [768, 1024, 270, 0]]) {
    const u = titleUnit(w, h, sheet, top);
    assert.ok(u > 0.5 && u <= w / 390, `${w}x${h} ${u}`);
    assert.ok(h - sheet - (756 - 164) * u >= top + 24 - 0.01, `${w}x${h}`);
  }
});

test('버전: 첫 화면 숫자와 안드로이드 앱 버전이 같다', () => {
  assert.ok(fs.readFileSync('app/android/app/build.gradle', 'utf8').includes(`versionName "${VERSION}"`));
});
