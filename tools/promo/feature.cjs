// 플레이스토어 대표 이미지 1024x500 (§142). 저장소에서 서버(8123)를 켜고:
//   node tools/promo/feature.cjs promo/store [ko,en]   → <폴더>/<언어>/feature-1024x500.png
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');

const out = process.argv[2] ?? 'promo/store';
const langs = (process.argv[3] ?? 'ko,en').split(',');
const TITLE = { ko: ['쪼꼬미 신수단', 58], en: ['Tiny Mythic Squad', 54] };
const PAGE = `<!doctype html><style>@font-face{font-family:J;src:url(/tools/fonts/Jua-Regular.ttf)}
body{margin:0}canvas{display:block;width:1024px;height:500px}</style><canvas width=2048 height=1000></canvas>`;

async function draw([name, size]) {
  const { loadSpiritArt, bakeAnimals } = await import('/js/ui/pixel.js');
  const { hdMythic } = await import('/js/ui/menuHero.js');
  await loadSpiritArt();
  await document.fonts.load('100px J', '가a');
  const x = document.querySelector('canvas').getContext('2d');
  const W = 1024, H = 500, TAU = Math.PI * 2, INK = '#2a1608', CX = 512, CY = 280;
  x.scale(2, 2);
  // 바탕: 보라에서 주황, 빛살, 가운데 빛, 언덕
  const sky = x.createLinearGradient(0, 0, W, H);
  ['#6a3fd0', '#a23fae', '#f0803a'].forEach((c, i) => sky.addColorStop(i / 2, c));
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1, b = a + Math.PI / 16;
    x.beginPath(); x.moveTo(CX, CY); x.lineTo(CX + 1500 * Math.cos(a), CY + 1500 * Math.sin(a)); x.lineTo(CX + 1500 * Math.cos(b), CY + 1500 * Math.sin(b)); x.fill();
  }
  const glow = x.createRadialGradient(CX, CY, 20, CX, CY, 430);
  glow.addColorStop(0, 'rgba(255,236,170,0.8)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(42,16,60,0.55)'; x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i <= W; i += 4) x.lineTo(i, 440 + Math.sin(i / 90) * 10);
  x.lineTo(W, H); x.fill();
  // 그림: 가운데 x, 발 y, 크기
  const sprite = (img, cx, foot, s, { flip = false, shadow = true } = {}) => {
    if (shadow) { x.fillStyle = 'rgba(20,8,0,0.3)'; x.beginPath(); x.ellipse(cx, foot - s * 0.03, s * 0.36, s * 0.07, 0, 0, TAU); x.fill(); }
    x.save(); x.imageSmoothingEnabled = !!img.smooth; x.imageSmoothingQuality = 'high';
    x.translate(cx, foot - s); if (flip) x.scale(-1, 1);
    x.drawImage(img, -s / 2, 0, s, s); x.restore();
  };
  sprite(hdMythic('cheonma'), 256, 288, 206, { shadow: false });
  sprite(hdMythic('girin'), 772, 288, 206, { shadow: false, flip: true });
  sprite(hdMythic('gumiho'), 118, 470, 218);
  sprite(hdMythic('phoenix'), 896, 470, 218, { flip: true });
  sprite(hdMythic('haetae'), 520, 446, 286);
  ['squirrel', 'elephant', 'penguin', 'eagle', 'snake'].forEach((id, i) => sprite(bakeAnimals()[id][1], 300 + i * 106, 494, 70));
  // 제목
  x.font = `${size}px J`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.strokeStyle = INK; x.lineWidth = size * 0.22;
  x.strokeText(name, CX, 52 + size * 0.07); x.strokeText(name, CX, 52);
  const gold = x.createLinearGradient(0, 52 - size * 0.45, 0, 52 + size * 0.45);
  ['#fff6b8', '#ffd84a', '#ff9d1e'].forEach((c, i) => gold.addColorStop(i / 2, c));
  x.fillStyle = gold; x.fillText(name, CX, 52);
}

(async () => {
  const browser = await chromium.launch();
  await Promise.all(langs.map(async (lang) => {
    const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
    await page.route('**/__feature', (r) => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await page.goto('http://localhost:8123/__feature');
    await page.evaluate(draw, TITLE[lang]);
    mkdirSync(`${out}/${lang}`, { recursive: true });
    await page.screenshot({ path: `${out}/${lang}/feature-1024x500.png` });
  }));
  await browser.close();
})();
