// 개인정보 안내 페이지(privacy.html)를 js/data/privacy.js에서 만든다. 사용: node tools/privacy.mjs
import fs from 'node:fs';
import { privacyPage } from '../js/data/privacy.js';
fs.writeFileSync(new URL('../privacy.html', import.meta.url), privacyPage());
