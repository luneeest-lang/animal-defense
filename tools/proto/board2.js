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

export function drawBoard2(ctx, map, cell) {
  let x = ctx;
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
  // 3. 단: 붙어 있는 칸은 한 덩어리로. 칸마다 이웃을 보고 바깥쪽에만 모서리·옆면·테두리를 그린다
  const Z = L.zones[0];
  const S = new Set();
  for (const b of map.blocks ?? []) for (let c = b.c0; c <= b.c1; c++) for (let rr = b.r0; rr <= b.r1; rr++) S.add(c + ',' + rr);
  const has = (c, rr) => S.has(c + ',' + rr);
  const cells = [...S].map((k) => k.split(',').map(Number));
  const side = cell * 0.3, rad = cell * 0.2, lw = Math.max(2, cell * 0.05);
  // 칸 모양: 이웃이 없는 쪽만 둥글게. withSide=false면 윗면만(아래가 비면 옆면 높이만큼 짧다)
  const shape = (c, rr, withSide, grow = 0) => {
    const U = has(c, rr - 1), D = has(c, rr + 1), Lf = has(c - 1, rr), R = has(c + 1, rr);
    const x0 = c * cell - grow, x1 = (c + 1) * cell + grow;
    const y0 = rr * cell - grow, y1 = (rr + 1) * cell + grow - (D || withSide ? 0 : side);
    const k = (a, b2) => (a || b2 ? 0 : rad + grow);
    x.roundRect(x0, y0, x1 - x0, y1 - y0, [k(U, Lf), k(U, R), k(D, R), k(D, Lf)]);
  };
  // 겹쳐 칠해도 진해지지 않게 따로 그려 한 번에 얹는다
  const layer = (alpha, dx, dy, fn) => {
    const o = document.createElement('canvas'); o.width = W; o.height = H; const ox = o.getContext('2d');
    const keep = x; fn(ox); x = keep; // fn이 ox에 그림
    x.save(); x.globalAlpha = alpha; x.drawImage(o, dx, dy); x.restore();
  };
  const fillAll = (ctx, color, withSide, grow) => { ctx.fillStyle = color; for (const [c, rr] of cells) { const k = x; x = ctx; ctx.beginPath(); shape(c, rr, withSide, grow); ctx.fill(); x = k; } };
  layer(0.28, cell * 0.06, cell * 0.12, (o) => fillAll(o, INK, true, 0));   // 그림자
  fillAll(x, INK, true, lw * 0.6);                                          // 바깥 먹 테두리
  fillAll(x, Z.side, true, 0);                                              // 옆면 색
  // 옆면 무늬: 아래가 빈 칸의 옆면 띠에만
  for (const [c, rr] of cells) {
    if (has(c, rr + 1)) continue;
    const fy = (rr + 1) * cell - side, x0 = c * cell;
    x.save(); x.beginPath(); shape(c, rr, true); x.clip();
    x.strokeStyle = 'rgba(30,20,12,0.35)'; x.lineWidth = Math.max(1, cell * 0.02);
    if (Z.seam === 'brick' || Z.seam === 'stone') {
      const step = cell * (Z.seam === 'brick' ? 0.22 : 0.36);
      for (let k = 0, n = c; k < cell; k += step, n++) { x.beginPath(); x.moveTo(x0 + k, fy + (n % 2 ? side * 0.5 : 0)); x.lineTo(x0 + k, fy + (n % 2 ? side : side * 0.5)); x.stroke(); }
      x.beginPath(); x.moveTo(x0, fy + side * 0.5); x.lineTo(x0 + cell, fy + side * 0.5); x.stroke();
    } else if (Z.seam === 'plank') {
      x.fillStyle = 'rgba(30,20,12,0.45)'; x.fillRect(x0 + cell * 0.5, fy, cell * 0.06, side);
    } else {
      const rg = seeded(c * 31 + rr * 17 + 1);
      for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(30,20,12,0.25)'; x.beginPath(); x.arc(x0 + rg() * cell, fy + side * (0.3 + rg() * 0.6), cell * 0.025, 0, Math.PI * 2); x.fill(); }
    }
    x.restore();
  }
  // 윗면: 칸마다 두 톤 체크 + 결
  for (const [c, rr] of cells) {
    x.save(); x.beginPath(); shape(c, rr, false); x.clip();
    x.fillStyle = Z.top[(c + rr) % 2]; x.fillRect(c * cell, rr * cell, cell, cell);
    if (Z.seam === 'plank') { x.strokeStyle = 'rgba(90,60,30,0.3)'; x.lineWidth = 1; for (const f of [0.33, 0.66]) { x.beginPath(); x.moveTo(c * cell, (rr + f) * cell); x.lineTo((c + 1) * cell, (rr + f) * cell); x.stroke(); } }
    if (Z.seam === 'earth') { const rg = seeded(c * 13 + rr * 7); x.strokeStyle = 'rgba(60,100,40,0.35)'; x.lineWidth = Math.max(1, cell * 0.025); for (let k = 0; k < 3; k++) { const gx = (c + 0.15 + rg() * 0.7) * cell, gy = (rr + 0.2 + rg() * 0.6) * cell; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - cell * 0.04, gy - cell * 0.08); x.moveTo(gx, gy); x.lineTo(gx + cell * 0.04, gy - cell * 0.08); x.stroke(); } }
    // 위가 빈 칸: 위쪽 가장자리 빛
    if (!has(c, rr - 1)) { const g = x.createLinearGradient(0, rr * cell, 0, rr * cell + cell * 0.25); g.addColorStop(0, 'rgba(255,250,235,0.45)'); g.addColorStop(1, 'rgba(255,250,235,0)'); x.fillStyle = g; x.fillRect(c * cell, rr * cell, cell, cell * 0.25); }
    x.restore();
    // 윗면과 옆면 사이 먹선
    if (!has(c, rr + 1)) {
      const y = (rr + 1) * cell - side, Lf = has(c - 1, rr) && !has(c - 1, rr + 1), R = has(c + 1, rr) && !has(c + 1, rr + 1);
      x.strokeStyle = INK; x.lineWidth = lw * 0.7; x.beginPath();
      x.moveTo(c * cell + (Lf || has(c - 1, rr) ? 0 : rad * 0.3), y); x.lineTo((c + 1) * cell - (R || has(c + 1, rr) ? 0 : rad * 0.3), y); x.stroke();
    }
  }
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
