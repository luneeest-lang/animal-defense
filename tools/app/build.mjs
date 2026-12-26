// 게임 파일을 앱 폴더(app/www)로 옮긴다. 웹게임 사이트(CrazyGames) SDK 주소는 뺀다(앱은 바깥 스크립트를 부르지 않는다).
// 사용: node tools/app/build.mjs [나갈 폴더]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function swap(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) throw new Error(`${file}에 ${from}이 없다`);
  fs.writeFileSync(file, s.replace(from, to));
}

export function buildApp(out) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of ['index.html', 'privacy.html', 'manifest.webmanifest', 'css', 'js', 'icons', 'audio']) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
  swap(path.join(out, 'index.html'), '<html lang="ko"', '<html lang="ko" data-platform="app"');
  swap(path.join(out, 'js/platform.js'), "'https://sdk.crazygames.com/crazygames-sdk-v3.js'", "''");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] ?? path.join(root, 'app/www'));
  buildApp(out);
  console.log(`${out}에 게임 파일을 넣었다`);
}
