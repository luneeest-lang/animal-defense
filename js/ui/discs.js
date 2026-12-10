// 받침 원판 무늬(상점 꾸미기, data/shop.js discs). 등급 색을 칠한 원판 위에 무늬만 얹는다(등급 색은 그대로 보인다).
// 전투 화면(ui/render.js)과 상점 그림에서 같이 쓴다. ctx: 2D 캔버스, (cx, cy): 원판 가운데, rx·ry: 반지름
// 가운데는 동물이 가리므로 무늬는 가장자리에 둔다

// 일반 등급 원판의 바탕색 (등급이 있는 원판은 등급 색을 그대로 쓴다)
export const DISC_TINT = { hanji: '#f3ead6', wave: '#d4e7f3', cloud: '#e3edf7', plum: '#f9dce5', taegeuk: '#f3ead6' };

export function drawDiscPattern(ctx, id, cx, cy, rx, ry) {
  if (!id || id === 'hanji') return;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const lw = Math.max(1, ry * 0.16);
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  if (id === 'wave') {
    ctx.strokeStyle = 'rgba(70,120,170,0.75)';
    ctx.lineWidth = lw * 1.3;
    for (const dy of [-0.45, 0.1, 0.65]) {
      ctx.beginPath();
      for (let x = -rx; x <= rx; x += rx / 12) {
        const y = cy + dy * ry + Math.sin((x / rx) * Math.PI * 3) * ry * 0.18;
        if (x === -rx) ctx.moveTo(cx + x, y); else ctx.lineTo(cx + x, y);
      }
      ctx.stroke();
    }
  } else if (id === 'cloud') {
    ctx.strokeStyle = 'rgba(42,36,32,0.45)';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [fx, fy, k] of [[-0.78, 0.05, 0.9], [0.55, 0.1, 0.9], [-0.15, 0.75, 0.7]]) {
      const x = cx + fx * rx;
      const y = cy + fy * ry;
      const r = ry * 0.42 * k;
      ctx.beginPath();
      ctx.arc(x - r, y, r * 0.8, Math.PI, 0);
      ctx.arc(x + r * 0.2, y - r * 0.2, r, Math.PI, 0);
      ctx.arc(x + r * 1.3, y, r * 0.75, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (id === 'plum') {
    for (const [fx, fy] of [[-0.72, 0.05], [0.72, -0.05], [-0.38, 0.62], [0.4, 0.6]]) {
      const x = cx + fx * rx;
      const y = cy + fy * ry;
      const r = ry * 0.3;
      ctx.fillStyle = '#d9577a';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, r * 0.75, r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#d9a627';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.4, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'taegeuk') {
    // 납작한 원판 위에 눕힌 태극: 위 빨강, 아래 파랑, 가운데 S자
    const R = rx;
    const sy = ry / rx;
    ctx.translate(cx, cy);
    ctx.scale(1, sy);
    ctx.fillStyle = '#c8322a';
    ctx.beginPath(); ctx.arc(0, 0, R, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2f5fa8';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#c8322a';
    ctx.beginPath(); ctx.arc(R / 2, 0, R / 2, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#2f5fa8';
    ctx.beginPath(); ctx.arc(-R / 2, 0, R / 2, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(42,36,32,0.6)';
    ctx.lineWidth = lw / sy * 0.6;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
