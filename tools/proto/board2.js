// 맵 새 구조 시안(§74 후보): 두툼한 체크 타일 단, 단 사이 넓은 땅길, 단마다 구역 색, 가장자리 꾸밈. 색은 민화 담채
import { trailShape } from '../../js/ui/trail.js';

const INK = '#2a2420';
function seeded(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// 맵마다: 땅 색, 단 구역 두 가지(윗면 두 톤 체크, 옆면), 꾸밈
export const LOOKS = {
  meadow: { ground: ['#d8bf92', '#cdb284'], lane: 'rgba(150,110,60,0.22)', zones: [
    { top: ['#ece4d2', '#ddd3bd'], side: '#8a8276', seam: 'stone' },      // 화강암
    { top: ['#e3a77c', '#d6966a'], side: '#9a5a3a', seam: 'brick' },      // 주토 벽돌
  ], props: 'rock' },
  forest: { ground: ['#c9b07c', '#bda36f'], lane: 'rgba(110,80,40,0.25)', zones: [
    { top: ['#a9c977', '#98ba66'], side: '#6b4a2e', seam: 'earth' },      // 풀밭
    { top: ['#c8d79a', '#b7c987'], side: '#5d6b3a', seam: 'earth' },      // 연둣빛 풀밭
  ], props: 'pine' },
  canyon: { ground: ['#86b6cf', '#79a9c3'], lane: 'rgba(255,255,255,0.18)', water: true, zones: [
    { top: ['#deb27a', '#cf9f66'], side: '#7a5530', seam: 'plank' },      // 나무 부두
    { top: ['#e8c590', '#d9b37c'], side: '#86603a', seam: 'plank' },
  ], props: 'reed' },
};

export function drawBoard2(x, map, cell) {
  const L = LOOKS[map.id] ?? LOOKS.meadow;
  const W = map.cols * cell, H = map.rows * cell;
  const r = seeded(9);
  // 1. 땅(또는 물): 바둑판 아닌 큰 결 + 얼룩
  x.fillStyle = L.ground[0]; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    x.fillStyle = i % 2 ? L.ground[1] : 'rgba(255,255,255,0.08)';
    x.globalAlpha = 0.5;
    x.beginPath(); x.ellipse(r() * W, r() * H, cell * (0.2 + r() * 0.5), cell * (0.1 + r() * 0.25), 0, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  if (L.water) {
    x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = Math.max(1.5, cell * 0.035); x.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const wx = r() * W, wy = r() * H; x.beginPath(); x.arc(wx, wy, cell * 0.14, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
  } else {
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(90,70,40,${0.15 + r() * 0.2})`; x.beginPath(); x.arc(r() * W, r() * H, cell * (0.02 + r() * 0.03), 0, Math.PI * 2); x.fill(); }
  }
  // 2. 몬스터가 밟아 다져진 자국: 넓은 땅 위에 은은한 띠 (길을 읽기 쉽게)
  const t = trailShape(map.waypoints, cell, 7);
  x.fillStyle = L.lane;
  x.beginPath();
  t.left.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
  for (let i = t.right.length - 1; i >= 0; i--) x.lineTo(t.right[i][0], t.right[i][1]);
  x.closePath(); x.fill();
  // 3. 단: 땅에 드리운 그림자 → 옆면(두께) → 체크 윗면 → 먹 테두리 → 윗면 위쪽 빛
  const side = cell * 0.3, rad = cell * 0.16, pad = cell * 0.04;
  (map.blocks ?? []).forEach((b, bi) => {
    const Z = L.zones[bi % L.zones.length];
    const x0 = b.c0 * cell + pad, y0 = b.r0 * cell + pad;
    const w = (b.c1 - b.c0 + 1) * cell - pad * 2, h = (b.r1 - b.r0 + 1) * cell - pad * 2 - side;
    x.fillStyle = 'rgba(42,36,32,0.28)';
    x.beginPath(); x.roundRect(x0 + cell * 0.05, y0 + cell * 0.1, w, h + side, rad); x.fill();
    x.fillStyle = Z.side;
    x.beginPath(); x.roundRect(x0, y0 + side * 0.5, w, h + side * 0.5, rad); x.fill();
    x.strokeStyle = INK; x.lineWidth = Math.max(2, cell * 0.045); x.stroke();
    // 옆면 무늬
    x.save(); x.beginPath(); x.roundRect(x0, y0 + side * 0.5, w, h + side * 0.5, rad); x.clip();
    x.strokeStyle = 'rgba(30,20,12,0.35)'; x.lineWidth = Math.max(1, cell * 0.02);
    const fy = y0 + h, fh = side;
    if (Z.seam === 'brick' || Z.seam === 'stone') {
      for (let k = 0, n = 0; k < w; k += cell * (Z.seam === 'brick' ? 0.22 : 0.36), n++) { x.beginPath(); x.moveTo(x0 + k, fy + (n % 2 ? fh * 0.5 : 0)); x.lineTo(x0 + k, fy + (n % 2 ? fh : fh * 0.5)); x.stroke(); }
      x.beginPath(); x.moveTo(x0, fy + fh * 0.5); x.lineTo(x0 + w, fy + fh * 0.5); x.stroke();
    } else if (Z.seam === 'plank') {
      for (let k = cell * 0.25; k < w; k += cell * 0.5) { x.fillStyle = 'rgba(30,20,12,0.45)'; x.fillRect(x0 + k, fy, cell * 0.06, fh); }
    } else {
      for (let i = 0; i < w / (cell * 0.15); i++) { x.fillStyle = 'rgba(30,20,12,0.25)'; x.beginPath(); x.arc(x0 + r() * w, fy + fh * (0.3 + r() * 0.6), cell * 0.025, 0, Math.PI * 2); x.fill(); }
    }
    x.restore();
    // 윗면: 칸마다 두 톤 체크
    x.save(); x.beginPath(); x.roundRect(x0, y0, w, h, rad); x.clip();
    for (let c = b.c0; c <= b.c1; c++) for (let rr = b.r0; rr <= b.r1; rr++) {
      x.fillStyle = Z.top[(c + rr) % 2];
      x.fillRect(c * cell, rr * cell, cell, cell);
      if (Z.seam === 'plank') { x.strokeStyle = 'rgba(90,60,30,0.3)'; x.lineWidth = 1; for (const f of [0.33, 0.66]) { x.beginPath(); x.moveTo(c * cell, (rr + f) * cell); x.lineTo((c + 1) * cell, (rr + f) * cell); x.stroke(); } }
      if (Z.seam === 'earth') { const rg = seeded(c * 13 + rr * 7); x.strokeStyle = 'rgba(60,100,40,0.35)'; x.lineWidth = Math.max(1, cell * 0.025); for (let k = 0; k < 3; k++) { const gx = (c + 0.15 + rg() * 0.7) * cell, gy = (rr + 0.2 + rg() * 0.6) * cell; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - cell * 0.04, gy - cell * 0.08); x.moveTo(gx, gy); x.lineTo(gx + cell * 0.04, gy - cell * 0.08); x.stroke(); } }
    }
    // 위쪽 빛, 아래쪽 그늘
    const g = x.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, 'rgba(255,250,235,0.35)'); g.addColorStop(0.12, 'rgba(255,250,235,0)'); g.addColorStop(0.9, 'rgba(42,36,32,0)'); g.addColorStop(1, 'rgba(42,36,32,0.12)');
    x.fillStyle = g; x.fillRect(x0, y0, w, h);
    x.restore();
    x.strokeStyle = INK; x.lineWidth = Math.max(2, cell * 0.045);
    x.beginPath(); x.roundRect(x0, y0, w, h, rad); x.stroke();
  });
  // 4. 가장자리 꾸밈: 굽이 바깥 모서리와 판 가장자리
  const deco = seeded(21);
  const spots = [];
  for (let i = 0; i < 14; i++) spots.push([deco() < 0.5 ? cell * (0.12 + deco() * 0.1) : W - cell * (0.12 + deco() * 0.1), deco() * H]);
  for (const [px, py] of spots) {
    if (L.props === 'pine') { pine(x, px, py, cell * 0.36); }
    else if (L.props === 'reed') { reed(x, px, py, cell * 0.3); }
    else { rock(x, px, py, cell * 0.16, deco); }
  }
}

function pine(x, px, py, s) {
  x.fillStyle = 'rgba(42,36,32,0.25)'; x.beginPath(); x.ellipse(px, py + s * 0.5, s * 0.45, s * 0.15, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#5a3a22'; x.fillRect(px - s * 0.06, py, s * 0.12, s * 0.45);
  for (const [dy, ww, col] of [[0.05, 0.5, '#2f5a28'], [-0.25, 0.4, '#3f7a34'], [-0.5, 0.28, '#4f8a3e']]) {
    x.fillStyle = col; x.beginPath(); x.moveTo(px - s * ww, py + s * dy); x.lineTo(px + s * ww, py + s * dy); x.lineTo(px, py + s * (dy - 0.45)); x.closePath(); x.fill();
    x.strokeStyle = INK; x.lineWidth = Math.max(1, s * 0.05); x.stroke();
  }
}
function rock(x, px, py, s, r) {
  x.fillStyle = 'rgba(42,36,32,0.25)'; x.beginPath(); x.ellipse(px, py + s * 0.5, s, s * 0.3, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = r() < 0.5 ? '#9d968a' : '#b3ab9d'; x.beginPath(); x.ellipse(px, py, s, s * 0.7, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = INK; x.lineWidth = Math.max(1, s * 0.12); x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.ellipse(px - s * 0.3, py - s * 0.25, s * 0.35, s * 0.18, -0.4, 0, Math.PI * 2); x.fill();
}
function reed(x, px, py, s) {
  x.strokeStyle = '#4f7a3e'; x.lineWidth = Math.max(1.5, s * 0.08); x.lineCap = 'round';
  for (const l of [-0.3, 0, 0.3]) { x.beginPath(); x.moveTo(px, py + s * 0.4); x.quadraticCurveTo(px + l * s * 0.3, py, px + l * s, py - s * 0.6); x.stroke(); }
  x.fillStyle = '#7a5530'; x.beginPath(); x.ellipse(px, py - s * 0.62, s * 0.06, s * 0.16, 0, 0, Math.PI * 2); x.fill();
}

// 동물 발판: 등급 색 원판 (판에 놓인 동물 밑에 그린다)
export function unitBase(x, cx, cy, cell, color) {
  x.fillStyle = 'rgba(42,36,32,0.3)'; x.beginPath(); x.ellipse(cx, cy + cell * 0.04, cell * 0.36, cell * 0.15, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = color; x.beginPath(); x.ellipse(cx, cy, cell * 0.34, cell * 0.13, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = INK; x.lineWidth = Math.max(1.5, cell * 0.03); x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.ellipse(cx, cy - cell * 0.03, cell * 0.22, cell * 0.05, 0, 0, Math.PI * 2); x.fill();
}
