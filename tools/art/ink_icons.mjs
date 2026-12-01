// 아이콘 34개를 민화 화풍으로 다시 칠한다 (docs/art-bible.md 4·7·8절). 모양(rows)은 그대로 두고 팔레트만 바꾼다.
// - 테두리(K)는 모두 따뜻한 먹색 #2a2420
// - 나머지 색은 밝기 순서를 지키며 가까운 민화 색 가족의 단계로: 주홍·금박·쪽빛·송록·흙빛·먹빛 회색, 아주 밝으면 한지색
// - 보라(기준서 금지 색)는 쪽빛·먹빛으로 바꾼다
// 다시 돌려도 같은 결과(민화 색은 자기 자신으로 바뀐다).
// 사용: node tools/art/ink_icons.mjs   (js/data/icons.js의 palette 줄만 고쳐 쓴다)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONS } from '../../js/data/icons.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const INK = '#2a2420';
const HANJI = '#fff4e0';

// 색 가족마다 어두운 → 밝은 단계
export const FAMILIES = {
  red: ['#7a1a16', '#b8322a', '#d9574c', '#f0a08c'],
  gold: ['#7a5a08', '#b8860b', '#d9a627', '#f0cf6a'],
  blue: ['#1c3a5c', '#2f5f8f', '#5a8fbf', '#a8c8e0'],
  green: ['#2f5a28', '#4f8a3e', '#7fb05e', '#b8d898'],
  brown: ['#4a2a14', '#7a4a2a', '#a8703c', '#d9b07a'],
  gray: ['#4d4339', '#7d7268', '#b0a596', '#ddd2c0'],
};

function hsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

// 색 하나가 어느 가족인지
export function family(hex) {
  const { h, s, l } = hsl(hex);
  if (s < 0.18) return 'gray';
  if (h < 18 || h >= 330) return 'red';
  if (h < 40) return l < 0.45 ? 'brown' : 'gold';
  if (h < 70) return 'gold';
  if (h < 170) return 'green';
  if (h < 260) return 'blue';
  return 'blue'; // 보라 → 쪽빛
}

// 팔레트 하나를 다시 칠한다: K는 먹색, 아주 밝은 색은 한지, 나머지는 가족 안에서 밝기 순서대로 단계를 고른다
export function inkPalette(palette) {
  const out = {};
  for (const [k, hex] of Object.entries(palette)) {
    if (k === 'K') { out[k] = INK; continue; }
    const { l, s } = hsl(hex);
    if (l > 0.9 || (l > 0.82 && s < 0.5)) { out[k] = HANJI; continue; }
    if (l < 0.12) { out[k] = INK; continue; }
    const tiers = FAMILIES[family(hex)];
    const i = Math.max(0, Math.min(3, Math.round(l * 4 - 0.6)));
    out[k] = tiers[i];
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const file = resolve(ROOT, 'js/data/icons.js');
  let text = readFileSync(file, 'utf8');
  for (const [name, def] of Object.entries(ICONS)) {
    const next = inkPalette(def.palette);
    const body = Object.entries(next).map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`}: '${v}'`).join(', ');
    // 이 아이콘 블록의 첫 palette 줄만 바꾼다
    const start = text.search(new RegExp(`\\n  ${name}: \\{`));
    const at = text.indexOf('palette: {', start);
    const end = text.indexOf('},', at);
    text = `${text.slice(0, at)}palette: { ${body} ${text.slice(end)}`;
  }
  text = text.replace("// 화면 아이콘 16x16 도트 그림(이모지 대신).", "// 화면 아이콘 16x16 도트 그림(이모지 대신). 민화 색(먹 테두리·주홍·금박·쪽빛·송록)으로 칠했다(tools/art/ink_icons.mjs).");
  writeFileSync(file, text);
  console.log('js/data/icons.js 팔레트', Object.keys(ICONS).length, '개');
}
