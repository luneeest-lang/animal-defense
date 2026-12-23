// 안드로이드 앱(§123): 앱에 넣는 게임 파일과 앱 설정
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildApp } from '../tools/app/build.mjs';
import { isCrazyGames } from '../js/platform.js';

const read = (f) => fs.readFileSync(f, 'utf8');
const MAIN = 'app/android/app/src/main';

test('앱에 넣는 파일: 게임이 쓰는 것이 다 있고 바깥 스크립트 주소가 없다', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'app-www-'));
  try {
    buildApp(out);
    const html = read(path.join(out, 'index.html'));
    assert.match(html, /<html[^>]* data-platform="app"/);
    for (const [, f] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(fs.existsSync(path.join(out, f)), f);
    const files = fs.readdirSync(out, { recursive: true }).map(String);
    assert.ok(files.includes(path.join('css', 'fonts', 'jua-subset.woff2')));
    for (const f of files.filter((x) => x.endsWith('.js'))) assert.ok(!read(path.join(out, f)).includes('sdk.crazygames.com'), f);
  } finally { fs.rmSync(out, { recursive: true }); }
});

test('앱에서는 웹게임 사이트 연결을 켜지 않는다', () => {
  assert.equal(isCrazyGames('localhost', '?platform=crazygames', 'app'), false);
});

test('앱 설정: 이름·ID가 서로 맞고, 세로 고정, 게임으로 표시', () => {
  const cap = JSON.parse(read('app/capacitor.config.json'));
  const gradle = read('app/android/app/build.gradle');
  assert.ok(gradle.includes(`applicationId "${cap.appId}"`));
  assert.ok(read(`${MAIN}/res/values/strings.xml`).includes(`<string name="app_name">${cap.appName}</string>`));
  const man = read(`${MAIN}/AndroidManifest.xml`);
  assert.match(man, /android:screenOrientation="portrait"/);
  assert.match(man, /android:appCategory="game"/);
});
