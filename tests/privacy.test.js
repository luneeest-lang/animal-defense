import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PRIVACY, privacyPage } from '../js/data/privacy.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('privacy.html은 js/data/privacy.js와 같다 (다르면 node tools/privacy.mjs)', () => assert.equal(read('privacy.html'), privacyPage()));
test('한국어와 영어가 같은 내용 칸을 갖는다', () => {
  assert.deepEqual(PRIVACY.ko.parts.map(([, l]) => l.length), PRIVACY.en.parts.map(([, l]) => l.length));
});
test('사이트와 앱에 함께 올라간다', () => {
  assert.match(read('.github/workflows/pages.yml'), /cp -r .*privacy\.html/);
  assert.match(read('tools/app/build.mjs'), /'privacy\.html'/);
});
test('안내에 적은 보관 기간이 서버와 같다', () => assert.match(read('server/src/index.js'), /KEEP = 60 \* DAY/));
