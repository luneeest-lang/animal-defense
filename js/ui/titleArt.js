// 첫 화면 그림(§125). 390×844 시안 좌표로 그리고 화면 크기에 맞춰 늘린다.
// paintGate: 신수단 대문(기와지붕·두 짝 문·문지기 해태와 구미호), paintMoon: 계정 연결 화면의 달밤과 천마
import { bakeAnimals } from './pixel.js';
import { hdMythic } from './menuHero.js';

const INK = '#2a1608';
const TAU = Math.PI * 2;

function rounded(x, X, Y, w, h, r, fill, line = 3) {
  x.beginPath(); x.roundRect(X, Y, w, h, r);
  x.fillStyle = fill; x.fill();
  if (line) { x.lineWidth = line; x.strokeStyle = INK; x.stroke(); }
}
function down(x, y0, y1, ...stops) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
function dot(x, X, Y, r, fill, line = 0) {
  x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fillStyle = fill; x.fill();
  if (line) { x.lineWidth = line; x.strokeStyle = INK; x.stroke(); }
}
function cloud(x, cx, cy, s, fill) {
  x.fillStyle = fill; x.beginPath();
  for (const [a, b, r] of [[-38, 4, 15], [-16, -5, 21], [10, -8, 24], [34, 2, 17]]) { x.moveTo(cx + (a + r) * s, cy + b * s); x.arc(cx + a * s, cy + b * s, r * s, 0, TAU); }
  x.roundRect(cx - 54 * s, cy + 3 * s, 106 * s, 17 * s, 9 * s);
  x.fill();
}
// box: 화면 전체를 시안 좌표로 나타낸 네모 { l, t, r, b }
function hills(x, box, height, fill) {
  x.fillStyle = fill; x.beginPath(); x.moveTo(box.l, box.b);
  for (let i = box.l; i <= box.r + 4; i += 4) x.lineTo(i, height(i));
  x.lineTo(box.r + 4, box.b); x.fill();
}
function sprite(x, img, cx, foot, s, { flip = false, shadow = true } = {}) {
  if (shadow) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(cx, foot - 2, s * 0.32, s * 0.06, 0, 0, TAU); x.fill(); }
  x.save(); x.imageSmoothingEnabled = !!img.smooth;
  x.translate(cx, foot - s); if (flip) x.scale(-1, 1);
  x.drawImage(img, -s / 2, 0, s, s); x.restore();
}

// open: 문이 열린 정도 0~1
export function paintGate(x, box, now, open = 0, still = false) {
  const bob = (i, a) => (still ? 0 : Math.sin(now / 560 + i * 1.7) * a);
  x.fillStyle = down(x, box.t, 700, '#f7e7bd', '#f3d9a4', '#dfc48b'); x.fillRect(box.l, box.t, box.r - box.l, box.b - box.t);
  dot(x, 312, Math.max(92, box.t + 62), 34, 'rgba(204,66,46,0.9)');
  const drift = still ? 0 : Math.sin(now / 5200) * 10;
  hills(x, box, (i) => 330 - Math.abs(Math.sin(i / 95 + 0.6)) * 190, 'rgba(70,90,90,0.2)');
  hills(x, box, (i) => 380 - Math.abs(Math.sin(i / 70 + 2)) * 150, 'rgba(60,84,70,0.28)');
  cloud(x, 78 + drift, 112, 0.8, '#fff6df'); cloud(x, 330 - drift, 156, 0.6, '#fff6df');
  hills(x, box, (i) => 545 + Math.sin(i / 70 + 1) * 16, '#8fae62');
  // 문 안쪽: 열리면 환한 빛
  rounded(x, 62, 300, 266, 372, 4, open ? down(x, 300, 672, '#fffbe6', '#ffe39a') : '#3a2212');
  // 문 두 짝: 바깥 돌쩌귀를 붙잡고 접히듯 열린다
  for (const right of [false, true]) {
    x.save();
    x.translate(right ? 320 : 70, 0); x.scale((right ? -1 : 1) * (1 - 0.86 * open), 1);
    rounded(x, 0, 306, 124, 366, 3, down(x, 306, 672, '#3f7f6e', '#2c5f55'));
    x.strokeStyle = 'rgba(20,50,45,0.55)'; x.lineWidth = 2;
    for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(i * 31, 309); x.lineTo(i * 31, 669); x.stroke(); }
    for (let i = 0; i < 4; i++) { dot(x, 16 + i * 30.5, 640, 4.5, '#e8b84a', 1.5); }
    dot(x, 106, 526, 11, '#e8b84a', 2.5);
    for (const [w, c] of [[5, INK], [2.5, '#ffd86a']]) { x.beginPath(); x.arc(106, 542, 12, 0, TAU); x.lineWidth = w; x.strokeStyle = c; x.stroke(); }
    x.restore();
  }
  for (const X of [30, 320]) { rounded(x, X, 290, 40, 392, 4, down(x, 300, 690, '#b9442f', '#8c2d1f')); rounded(x, X - 6, 664, 52, 22, 5, '#9b917f'); }
  // 처마와 기와지붕
  rounded(x, 20, 272, 350, 34, 4, '#3f7f6e');
  for (let i = 0; i < 9; i++) dot(x, 42 + i * 38.4, 289, 8, i % 2 ? '#e8b84a' : '#d4512f', 2);
  x.beginPath(); x.moveTo(-26, 262); x.quadraticCurveTo(60, 250, 92, 176); x.lineTo(298, 176); x.quadraticCurveTo(330, 250, 416, 262);
  x.quadraticCurveTo(300, 284, 195, 280); x.quadraticCurveTo(90, 284, -26, 262); x.closePath();
  x.fillStyle = down(x, 176, 284, '#59636a', '#343c44'); x.fill(); x.lineWidth = 4; x.strokeStyle = '#1f1a18'; x.stroke();
  x.strokeStyle = 'rgba(20,24,28,0.55)'; x.lineWidth = 3;
  for (let i = 0; i < 13; i++) { const k = i / 12; x.beginPath(); x.moveTo(98 + k * 194, 180); x.quadraticCurveTo(80 + k * 230, 240, -6 + k * 402, 266 + Math.sin(k * Math.PI) * 13); x.stroke(); }
  rounded(x, 82, 164, 226, 17, 8, '#454e56');
  // 돌계단과 마당
  x.fillStyle = down(x, 680, 844, '#cdb07a', '#a98a55'); x.fillRect(box.l, 680, box.r - box.l, box.b - 680);
  rounded(x, box.l - 10, 670, box.r - box.l + 20, 32, 0, '#9b917f'); rounded(x, box.l - 10, 700, box.r - box.l + 20, 16, 0, '#857b69');
  sprite(x, hdMythic('haetae'), 70, 750 + bob(0, 2), 132);
  sprite(x, hdMythic('gumiho'), 322, 750 + bob(1, 2), 130, { flip: true });
  const A = bakeAnimals();
  ['squirrel', 'penguin', 'elephant'].forEach((id, i) => sprite(x, A[id][0], 155 + i * 42, 746 - Math.abs(bob(i, 5)), 40));
}

const STARS = (() => { let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 70 }, () => [r(), r() * 0.62, 0.6 + r() * 1.3, 0.25 + r() * 0.6]); })();

// 아래 562가 로그인 판의 윗변
export function paintMoon(x, box, now, still = false) {
  const wave = (i, a) => (still ? 0 : Math.sin(now / 620 + i * 1.3) * a);
  const w = box.r - box.l;
  x.fillStyle = down(x, box.t, 700, '#1b2540', '#3b4a6b', '#8a7f86', '#2a2f3a'); x.fillRect(box.l, box.t, w, box.b - box.t);
  STARS.forEach(([a, b, r, o]) => dot(x, box.l + a * w, box.t + b * (562 - box.t), r, `rgba(255,244,214,${o})`));
  const g = x.createRadialGradient(195, 330, 4, 195, 330, 230); g.addColorStop(0, 'rgba(255,236,180,0.55)'); g.addColorStop(1, 'rgba(255,236,180,0)');
  x.fillStyle = g; x.fillRect(-40, 95, 470, 470);
  dot(x, 195, 330, 112, '#fdeebf');
  for (const [a, b, c] of [[150, 290, 20], [238, 300, 13], [222, 378, 24]]) dot(x, a, b, c, 'rgba(222,190,120,0.35)');
  hills(x, box, (i) => 480 - Math.abs(Math.sin(i / 88 + 0.9)) * 130, '#4b587a');
  const d = still ? 0 : Math.sin(now / 5200) * 10;
  cloud(x, 40 + d, 352, 0.9, '#b9c0d6'); cloud(x, 350 - d, 300, 0.75, '#aab2cb');
  hills(x, box, (i) => 505 + Math.sin(i / 62 + 2.4) * 26, '#39465f');
  sprite(x, hdMythic('cheonma'), 195, 444 + wave(0, 4), 216, { shadow: false });
  cloud(x, 195, 446, 1.35, '#e9ecf4');
  hills(x, box, (i) => 538 + Math.sin(i / 62 + 1.2) * 10, '#2f4b3a');
  const A = bakeAnimals();
  ['squirrel', 'penguin', 'elephant', 'eagle', 'snake'].forEach((id, i) => sprite(x, A[id][i === 2 ? 2 : 1], 43 + i * 76, 551 - Math.abs(wave(i, 4)), 68));
}
