// 앱 아이콘(홈 화면, manifest): 한지 바탕에 낙관 주홍 테두리, 가운데 해태(§71)
// 사용: python3 -m http.server 8123 실행 뒤 node tools/art/app_icon.cjs
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('http://localhost:8123/index.html');
  for (const size of [192, 512]) {
    const data = await p.evaluate(async (S) => {
      const { bakeMythics } = await import('./js/ui/pixel.js');
      const art = bakeMythics().haetae;
      const c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d');
      x.fillStyle = '#efe3c8'; x.fillRect(0, 0, S, S);
      // 낙관 테두리 두 줄 (모서리 둥근 아이콘 가림에 걸리지 않게 안쪽에)
      const ring = (inset, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.roundRect(inset, inset, S - inset * 2, S - inset * 2, S * 0.12); x.stroke(); };
      ring(S * 0.1, S * 0.035, '#b8322a'); ring(S * 0.15, S * 0.012, '#b8322a');
      x.imageSmoothingEnabled = false;
      const d = S * 0.66;
      x.drawImage(art, (S - d) / 2, (S - d) / 2 + S * 0.01, d, d);
      return c.toDataURL('image/png');
    }, size);
    fs.writeFileSync(`icons/icon-${size}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  await b.close();
})();
