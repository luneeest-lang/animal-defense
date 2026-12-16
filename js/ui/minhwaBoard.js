// 민화·한지 화풍 맵 그리기 (docs/art-bible.md 4·6절). 세로 맵은 돌리지 않으니 맵 좌표 그대로 그린다.
// - 바탕(땅·길 자국·발판)은 한 번 그려 두고 다시 쓴다(칸 크기·화면 배율이 바뀌면 다시 그린다)
// - 요괴 문과 먹 소용돌이 블랙홀은 매 프레임 그린다
export const HANJI = '#efe3c8';
export const INK = '#2a2420';
const SEAL = '#b8322a';

// 같은 그림이 나오게 씨앗이 있는 난수
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// 한지 결 무늬(작은 타일). 한 번 만들어 둔다
let paper = null;
function paperTile() {
  if (paper) return paper;
  paper = document.createElement('canvas');
  paper.width = paper.height = 160;
  const x = paper.getContext('2d');
  x.fillStyle = HANJI;
  x.fillRect(0, 0, 160, 160);
  const r = seeded(11);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(120,90,50,${r() * 0.07})`;
    x.fillRect(r() * 160, r() * 160, r() * 2.5 + 0.5, r() * 2.5 + 0.5);
  }
  for (let i = 0; i < 14; i++) {
    x.strokeStyle = 'rgba(140,110,70,0.07)';
    x.lineWidth = 1;
    x.beginPath();
    const y = r() * 160;
    x.moveTo(0, y);
    x.bezierCurveTo(50, y + r() * 12 - 6, 110, y + r() * 12 - 6, 160, y);
    x.stroke();
  }
  return paper;
}

// 한지로 사각형을 채운다(화면 어디서나 같은 무늬가 이어지게 패턴으로)
export function fillPaper(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = ctx.createPattern(paperTile(), 'repeat');
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// 바탕 한 장 (§74): 한지 결이 비치는 땅(바다는 물) 위에 몬스터가 다져 놓은 넓은 길 자국,
// 길이 아닌 칸은 두툼한 체크 타일 발판. 붙어 있는 발판 칸은 한 덩어리로 이어 그린다
const LOOK = {
  ground: ['#d8bf92', '#cdb284'], lane: 'rgba(150,110,60,0.22)', water: false,
  top: ['#ece4d2', '#ddd3bd'], side: '#8a8276', seam: 'stone',
};

// 땅 결(한지 + 땅색 + 얼룩)을 (x0, y0)부터 W x H만큼 깐다. 판 안과 판 바깥 여백(§86)이 같은 땅으로 이어진다
function groundTexture(x, x0, y0, W, H, cell, look, seed) {
  fillPaper(x, x0, y0, W, H);
  x.save();
  x.globalAlpha = 0.82;
  x.fillStyle = look.ground[0];
  x.fillRect(x0, y0, W, H);
  const r = seeded(seed);
  x.globalAlpha = 0.45;
  const n = Math.round((W * H) / (cell * cell)) * 2;
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? look.ground[1] : 'rgba(255,255,255,0.1)';
    x.beginPath();
    x.ellipse(x0 + r() * W, y0 + r() * H, cell * (0.2 + r() * 0.5), cell * (0.1 + r() * 0.25), 0, 0, Math.PI * 2);
    x.fill();
  }
  x.restore();
  return r;
}

function drawGround(x, map, cell, look) {
  const W = map.cols * cell;
  const H = map.rows * cell;
  const r = groundTexture(x, 0, 0, W, H, cell, look, 9);
  if (look.water) {
    x.strokeStyle = 'rgba(255,255,255,0.5)';
    x.lineWidth = Math.max(1.5, cell * 0.035);
    x.lineCap = 'round';
    for (let i = 0; i < map.cols * map.rows * 0.6; i++) {
      const wx = r() * W;
      const wy = r() * H;
      x.beginPath(); x.arc(wx, wy, cell * 0.14, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    }
  } else {
    for (let i = 0; i < map.cols * map.rows * 1.3; i++) {
      x.fillStyle = `rgba(90,70,40,${0.15 + r() * 0.2})`;
      x.beginPath(); x.arc(r() * W, r() * H, cell * (0.02 + r() * 0.03), 0, Math.PI * 2); x.fill();
    }
  }
}

// 길 자국: 꺾은선을 굵고 둥글게 그어 몬스터가 다니는 줄을 읽기 쉽게 한다(굽이가 접히지 않는다)
function drawLane(x, map, cell, look) {
  x.save();
  x.lineJoin = 'round';
  x.lineCap = 'round';
  const line = () => {
    x.beginPath();
    map.waypoints.forEach(([c, r], i) => (i ? x.lineTo((c + 0.5) * cell, (r + 0.5) * cell) : x.moveTo((c + 0.5) * cell, (r + 0.5) * cell)));
  };
  x.strokeStyle = look.lane;
  x.lineWidth = cell * 0.8;
  line(); x.stroke();
  x.strokeStyle = look.water ? 'rgba(255,255,255,0.16)' : 'rgba(255,240,205,0.22)';
  x.lineWidth = cell * 0.3;
  line(); x.stroke();
  x.restore();
}

// 발판 칸 하나의 세로 범위. 윗면은 늘 칸을 꽉 채우고(동물 받침이 옆면에 걸치지 않게),
// 아래가 빈 칸의 옆면(두께)은 칸 밖 아래 칸 쪽으로 늘어진다
export const PLATFORM_SIDE = 0.24;
export function platformRect(has, c, r, cell, withSide) {
  const drop = withSide && !has(c, r + 1) ? cell * PLATFORM_SIDE : 0;
  return { y0: r * cell, y1: (r + 1) * cell + drop };
}

// 발판: 칸마다 이웃을 보고 바깥쪽에만 둥근 모서리·옆면(두께)·먹 테두리를 그린다
function drawPlatforms(x, map, cell, look) {
  const W = map.cols * cell;
  const H = map.rows * cell;
  const S = new Set();
  for (const b of map.blocks ?? []) for (let c = b.c0; c <= b.c1; c++) for (let r = b.r0; r <= b.r1; r++) S.add(`${c},${r}`);
  const has = (c, r) => S.has(`${c},${r}`);
  const cells = [...S].map((k) => k.split(',').map(Number));
  const side = cell * PLATFORM_SIDE;
  const rad = cell * 0.2;
  const lw = Math.max(2, cell * 0.05);
  // 칸 모양. withSide=false면 윗면만
  const shape = (ctx, c, r, withSide, grow = 0) => {
    const U = has(c, r - 1), D = has(c, r + 1), L = has(c - 1, r), R = has(c + 1, r);
    const { y0, y1 } = platformRect(has, c, r, cell, withSide);
    const k = (a, b) => (a || b ? 0 : rad + grow);
    ctx.roundRect(c * cell - grow, y0 - grow, cell + grow * 2, y1 - y0 + grow * 2, [k(U, L), k(U, R), k(D, R), k(D, L)]);
  };
  const fillAll = (ctx, color, withSide, grow) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [c, r] of cells) shape(ctx, c, r, withSide, grow);
    ctx.fill();
  };
  // 그림자는 따로 그려 한 번에 얹는다(겹친 곳이 진해지지 않게)
  const o = document.createElement('canvas');
  o.width = Math.ceil(W);
  o.height = Math.ceil(H);
  fillAll(o.getContext('2d'), INK, true, 0);
  x.save();
  x.globalAlpha = 0.26;
  x.drawImage(o, cell * 0.06, cell * 0.12, W, H);
  x.restore();
  // 발판 둘레 먹선(§87): 모든 바깥 가장자리에 또렷하게 보이도록 두껍게
  fillAll(x, INK, true, lw * 1.4);
  fillAll(x, look.side, true, 0);
  for (const [c, r] of cells) {
    // 옆면 무늬: 아래가 빈 칸의 옆면 띠에만
    if (!has(c, r + 1)) {
      const fy = (r + 1) * cell;
      const x0 = c * cell;
      x.save();
      x.beginPath(); shape(x, c, r, true); x.clip();
      x.strokeStyle = 'rgba(30,20,12,0.35)';
      x.fillStyle = 'rgba(30,20,12,0.35)';
      x.lineWidth = Math.max(1, cell * 0.02);
      if (look.seam === 'plank') {
        x.fillRect(x0 + cell * 0.5, fy, cell * 0.06, side);
      } else if (look.seam === 'earth') {
        const rg = seeded(c * 31 + r * 17 + 1);
        for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(x0 + rg() * cell, fy + side * (0.3 + rg() * 0.6), cell * 0.025, 0, Math.PI * 2); x.fill(); }
      } else {
        for (let k = 0, n = c; k < cell; k += cell * 0.36, n++) {
          x.beginPath(); x.moveTo(x0 + k, fy + (n % 2 ? side * 0.5 : 0)); x.lineTo(x0 + k, fy + (n % 2 ? side : side * 0.5)); x.stroke();
        }
        x.beginPath(); x.moveTo(x0, fy + side * 0.5); x.lineTo(x0 + cell, fy + side * 0.5); x.stroke();
      }
      x.restore();
    }
    // 윗면: 두 톤 체크 + 재질 결 + 위가 빈 칸의 가장자리 빛
    x.save();
    x.beginPath(); shape(x, c, r, false); x.clip();
    x.fillStyle = look.top[(c + r) % 2];
    x.fillRect(c * cell, r * cell, cell, cell);
    const rg = seeded(c * 13 + r * 7 + 2);
    if (look.seam === 'plank') {
      x.strokeStyle = 'rgba(90,60,30,0.3)';
      x.lineWidth = 1;
      for (const f of [0.33, 0.66]) { x.beginPath(); x.moveTo(c * cell, (r + f) * cell); x.lineTo((c + 1) * cell, (r + f) * cell); x.stroke(); }
    } else if (look.seam === 'earth') {
      x.strokeStyle = 'rgba(60,100,40,0.35)';
      x.lineWidth = Math.max(1, cell * 0.025);
      for (let k = 0; k < 3; k++) {
        const gx = (c + 0.15 + rg() * 0.7) * cell;
        const gy = (r + 0.2 + rg() * 0.6) * cell;
        x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - cell * 0.04, gy - cell * 0.08); x.moveTo(gx, gy); x.lineTo(gx + cell * 0.04, gy - cell * 0.08); x.stroke();
      }
    } else if (rg() < 0.4) {
      x.strokeStyle = 'rgba(80,70,60,0.22)';
      x.lineWidth = 1;
      const sx = (c + 0.15 + rg() * 0.4) * cell;
      const sy = (r + 0.2 + rg() * 0.5) * cell;
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + cell * 0.18, sy + cell * 0.06); x.lineTo(sx + cell * 0.26, sy - cell * 0.04); x.stroke();
    }
    if (!has(c, r - 1)) {
      const g = x.createLinearGradient(0, r * cell, 0, r * cell + cell * 0.25);
      g.addColorStop(0, 'rgba(255,250,235,0.45)');
      g.addColorStop(1, 'rgba(255,250,235,0)');
      x.fillStyle = g;
      x.fillRect(c * cell, r * cell, cell, cell * 0.25);
    }
    x.restore();
    // 윗면과 옆면 사이 먹선
    if (!has(c, r + 1)) {
      const y = (r + 1) * cell;
      x.strokeStyle = INK;
      x.lineWidth = lw * 0.7;
      x.beginPath();
      x.moveTo(c * cell + (has(c - 1, r) ? 0 : rad * 0.3), y);
      x.lineTo((c + 1) * cell - (has(c + 1, r) ? 0 : rad * 0.3), y);
      x.stroke();
    }
  }
}

// 맨 아랫줄의 길 아닌 빈 땅: 소환할 수 없는 가장자리라 장식(돌산 바위, 숲 소나무, 바다 갈대)을 둔다
function drawEdgeProps(x, map, cell, look) {
  const path = new Set();
  map.waypoints.forEach(([c, r], i) => {
    if (!i) return;
    const [c0, r0] = map.waypoints[i - 1];
    for (let a = Math.min(c0, c); a <= Math.max(c0, c); a++) for (let b = Math.min(r0, r); b <= Math.max(r0, r); b++) path.add(`${a},${b}`);
  });
  const r = map.rows - 1;
  const rg = seeded(17 + map.cols * 3 + (map.layout ?? 0));
  for (let c = 0; c < map.cols; c++) {
    if (path.has(`${c},${r}`)) continue;
    // 길 옆 칸은 길 쪽을 비워 몬스터를 가리지 않는다
    const left = path.has(`${c - 1},${r}`);
    const right = path.has(`${c + 1},${r}`);
    const lo = left ? 0.45 : 0.15;
    const hi = right ? 0.55 : 0.85;
    const n = 1 + Math.floor(rg() * 2);
    for (let k = 0; k < n; k++) {
      const px = (c + lo + (hi - lo) * ((k + 0.3 + rg() * 0.4) / n)) * cell;
      const py = (r + 0.45 + rg() * 0.3) * cell;
      if (look.props === 'pine') pine(x, px, py, cell * (0.42 + rg() * 0.12));
      else if (look.props === 'snowPine') pine(x, px, py, cell * (0.42 + rg() * 0.12), true);
      else if (look.props === 'reed') reed(x, px, py, cell * (0.34 + rg() * 0.1));
      else rock(x, px, py, cell * (0.13 + rg() * 0.06), rg);
    }
  }
}

// snow: 설산(§91)은 가지마다 눈이 얹힌 소나무
function pine(x, px, py, s, snow = false) {
  x.fillStyle = 'rgba(42,36,32,0.25)';
  x.beginPath(); x.ellipse(px, py + s * 0.45, s * 0.45, s * 0.14, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#5a3a22';
  x.fillRect(px - s * 0.06, py, s * 0.12, s * 0.45);
  x.strokeStyle = INK;
  x.lineWidth = Math.max(1, s * 0.05);
  for (const [dy, ww, col] of [[0.05, 0.5, '#2f5a28'], [-0.25, 0.4, '#3f7a34'], [-0.5, 0.28, '#4f8a3e']]) {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(px - s * ww, py + s * dy); x.lineTo(px + s * ww, py + s * dy); x.lineTo(px, py + s * (dy - 0.45)); x.closePath();
    x.fill(); x.stroke();
    if (snow) {
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.moveTo(px - s * ww * 0.55, py + s * (dy - 0.2)); x.lineTo(px, py + s * (dy - 0.45)); x.lineTo(px + s * ww * 0.55, py + s * (dy - 0.2));
      x.quadraticCurveTo(px, py + s * (dy - 0.1), px - s * ww * 0.55, py + s * (dy - 0.2));
      x.fill();
    }
  }
}

function rock(x, px, py, s, rg) {
  x.fillStyle = 'rgba(42,36,32,0.25)';
  x.beginPath(); x.ellipse(px, py + s * 0.5, s, s * 0.3, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = rg() < 0.5 ? '#9d968a' : '#b3ab9d';
  x.beginPath(); x.ellipse(px, py, s, s * 0.7, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = INK;
  x.lineWidth = Math.max(1, s * 0.12);
  x.stroke();
  x.fillStyle = 'rgba(255,255,255,0.35)';
  x.beginPath(); x.ellipse(px - s * 0.3, py - s * 0.25, s * 0.35, s * 0.18, -0.4, 0, Math.PI * 2); x.fill();
}

function reed(x, px, py, s) {
  x.strokeStyle = '#4f7a3e';
  x.lineWidth = Math.max(1.5, s * 0.08);
  x.lineCap = 'round';
  for (const l of [-0.3, 0, 0.3]) {
    x.beginPath(); x.moveTo(px, py + s * 0.4); x.quadraticCurveTo(px + l * s * 0.3, py, px + l * s, py - s * 0.6); x.stroke();
  }
  x.fillStyle = '#7a5530';
  x.beginPath(); x.ellipse(px, py - s * 0.62, s * 0.06, s * 0.16, 0, 0, Math.PI * 2); x.fill();
}

function drawStatic(x, map, cell) {
  const look = { ...LOOK, ...map.look };
  drawGround(x, map, cell, look);
  drawLane(x, map, cell, look);
  drawPlatforms(x, map, cell, look);
  drawEdgeProps(x, map, cell, look);
}

// 판 바깥 여백(§86): 휴대폰에서 판 양옆에 남는 줄을 한지 대신 같은 땅으로 채우고, 가장자리 소품을 드문드문 놓는다.
// (x0, y0, W, H): 맵 좌표로 본 화면 전체. 판 안쪽은 drawMinhwaBoard가 덮는다
const marginCache = { key: '', canvas: null };
export function drawMinhwaMargins(ctx, map, cell, dpr, x0, y0, W, H) {
  const key = `${map.id}#${map.layout ?? 0}:${cell}:${dpr}:${x0}:${y0}:${W}:${H}`;
  if (marginCache.key !== key) {
    const look = { ...LOOK, ...map.look };
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * dpr);
    c.height = Math.ceil(H * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(-x0, -y0);
    const rg = groundTexture(x, x0, y0, W, H, cell, look, 31);
    if (look.water) {
      x.strokeStyle = 'rgba(255,255,255,0.5)';
      x.lineWidth = Math.max(1.5, cell * 0.035);
      x.lineCap = 'round';
      for (let i = 0; i < (W * H) / (cell * cell) * 0.6; i++) {
        x.beginPath(); x.arc(x0 + rg() * W, y0 + rg() * H, cell * 0.14, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
      }
    } else {
      for (let i = 0; i < (W * H) / (cell * cell) * 1.3; i++) {
        x.fillStyle = `rgba(90,70,40,${0.15 + rg() * 0.2})`;
        x.beginPath(); x.arc(x0 + rg() * W, y0 + rg() * H, cell * (0.02 + rg() * 0.03), 0, Math.PI * 2); x.fill();
      }
    }
    // 양옆 여백에 소품: 판 높이를 따라 두세 칸마다 하나씩
    const bw = map.cols * cell;
    for (const [lo, hi] of [[x0, 0], [bw, x0 + W]]) {
      const w = hi - lo;
      if (w < cell * 0.3) continue;
      for (let py = cell * (0.8 + rg()); py < map.rows * cell; py += cell * (1.8 + rg() * 1.4)) {
        const px = lo + w * (0.3 + rg() * 0.4);
        const s = Math.min(w * 0.9, cell * 0.45);
        if (look.props === 'pine') pine(x, px, py, s);
        else if (look.props === 'reed') reed(x, px, py, s * 0.8);
        else rock(x, px, py, s * 0.3, rg);
      }
    }
    marginCache.key = key;
    marginCache.canvas = c;
  }
  ctx.drawImage(marginCache.canvas, x0, y0, W, H);
}

const cache = { key: '', canvas: null };
// 바탕을 그린다(맵 좌표 0,0이 판 왼쪽 위). dpr: 화면 배율
export function drawMinhwaBoard(ctx, map, cell, dpr) {
  const key = `${map.id}#${map.layout ?? 0}:${cell}:${dpr}`;
  // 판 가장자리에 붙은 발판의 먹선·그림자가 잘리지 않게 바깥으로 여유(pad)를 두고 굽는다
  const pad = Math.ceil(cell * 0.12);
  const W = map.cols * cell + pad * 2;
  const H = map.rows * cell + pad * 2;
  if (cache.key !== key) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(W * dpr);
    c.height = Math.ceil(H * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    x.translate(pad, pad);
    drawStatic(x, map, cell);
    cache.key = key;
    cache.canvas = c;
  }
  ctx.drawImage(cache.canvas, -pad, -pad, W, H);
}

// 요괴 문: 장승 두 개 사이에서 먹 소용돌이가 돈다. start: 길 첫 점(칸 단위)
export function drawYokaiGate(ctx, start, cell, now, still) {
  // 길 첫 칸 위쪽 절반에 세운다(판 위 여백이 없는 화면에서도 보이게)
  const gx = start.x * cell;
  const gy = (start.y - 0.18) * cell;
  const spin = still ? 0 : now / 900;
  const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, cell * 0.42);
  g.addColorStop(0, 'rgba(28,33,64,0.95)');
  g.addColorStop(1, 'rgba(28,33,64,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(gx, gy, cell * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(239,227,200,0.35)';
  ctx.lineWidth = Math.max(1, cell * 0.03);
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(gx, gy, cell * (0.12 + k * 0.1), spin + k * 2, spin + k * 2 + Math.PI * 1.2);
    ctx.stroke();
  }
  // 장승: 나무 기둥에 먹 눈과 붉은 입
  for (const side of [-1, 1]) {
    const px = gx + side * cell * 0.38;
    const w = cell * 0.15;
    const h = cell * 0.5;
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath(); ctx.roundRect(px - w / 2, gy - h * 0.6, w, h, w * 0.35); ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, cell * 0.03);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(px - w * 0.3, gy - h * 0.42, w * 0.2, w * 0.2);
    ctx.fillRect(px + w * 0.1, gy - h * 0.42, w * 0.2, w * 0.2);
    ctx.fillStyle = SEAL;
    ctx.fillRect(px - w * 0.3, gy - h * 0.25, w * 0.6, w * 0.16);
  }
}

// 먹 소용돌이 블랙홀: 먹 고리가 돌고 붉은 낙관 테가 숨 쉰다. pulse: 몬스터를 삼킨 뒤 꿀렁임(0~1)
export function drawInkHole(ctx, end, cell, now, pulse, still) {
  const cx = end.x * cell;
  const cy = end.y * cell;
  const spin = still ? 0 : now / 600;
  const R = cell * (0.48 + 0.18 * pulse);
  for (let k = 0; k < 5; k++) {
    ctx.strokeStyle = `rgba(42,36,32,${0.85 - k * 0.14})`;
    ctx.lineWidth = Math.max(1.5, cell * (0.08 - k * 0.01));
    ctx.beginPath();
    ctx.arc(cx, cy, R * (0.2 + k * 0.17), spin * (1 + k * 0.2) + k * 1.2, spin * (1 + k * 0.2) + k * 1.2 + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(184,50,42,${0.55 + 0.4 * pulse})`;
  ctx.lineWidth = Math.max(2, cell * 0.05);
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
}

