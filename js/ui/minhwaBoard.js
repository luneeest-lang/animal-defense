// 민화·한지 화풍 맵 그리기 (docs/art-bible.md 4·6절). 세로 맵은 돌리지 않으니 맵 좌표 그대로 그린다.
// - 바탕(한지·길·높은 단·돗자리)은 한 번 그려 두고 다시 쓴다(칸 크기·화면 배율이 바뀌면 다시 그린다)
// - 요괴 문과 먹 소용돌이 블랙홀은 매 프레임 그린다
import { trailShape } from './trail.js';

export const HANJI = '#efe3c8';
export const INK = '#2a2420';
const SEAL = '#b8322a';
const PATH = '#c9a46a';
const WALL = '#6b4a2e';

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

// 바탕 한 장: 한지 + 송록 담채, 먹 붓 길, 높은 단(나무 벽·밝은 윗면·돗자리 자리)
// 길: 둥근 굽이·들쭉날쭉한 가장자리의 흙길(바다는 물길). 몬스터가 걷는 꺾은선은 늘 이 안에 있다(ui/trail.js)
function trailPoly(x, t, grow = 0) {
  x.beginPath();
  t.left.forEach(([px, py], i) => {
    const s = t.samples[i];
    const gx = px + s.nx * grow;
    const gy = py + s.ny * grow;
    if (i) x.lineTo(gx, gy);
    else x.moveTo(gx, gy);
  });
  for (let i = t.right.length - 1; i >= 0; i--) {
    const s = t.samples[i];
    x.lineTo(t.right[i][0] - s.nx * grow, t.right[i][1] - s.ny * grow);
  }
  x.closePath();
}

function drawTrail(x, map, cell, look) {
  const t = trailShape(map.waypoints, cell, 7);
  const r = seeded(13);
  const water = look.kind === 'raft';
  const S = t.samples;
  // 먹 번진 테두리: 조금 넓게 여러 번 옅게
  for (let k = 0; k < 3; k++) {
    x.fillStyle = `rgba(42,36,32,${0.09 + k * 0.03})`;
    trailPoly(x, t, cell * (0.07 - k * 0.025));
    x.fill();
  }
  x.fillStyle = look.path;
  trailPoly(x, t);
  x.fill();
  x.save();
  trailPoly(x, t);
  x.clip();
  // 가장자리는 진하게, 가운데는 밟혀서 밝게
  x.lineJoin = 'round';
  x.lineCap = 'round';
  const band = (style, width, off) => {
    x.strokeStyle = style;
    x.lineWidth = width;
    x.beginPath();
    S.forEach((s, i) => {
      const px = s.x + s.nx * off * s.half;
      const py = s.y + s.ny * off * s.half;
      if (i) x.lineTo(px, py);
      else x.moveTo(px, py);
    });
    x.stroke();
  };
  const edge = water ? 'rgba(30,60,100,0.16)' : 'rgba(90,55,25,0.16)';
  band(edge, cell * 0.16, 0.92);
  band(edge, cell * 0.16, -0.92);
  band(water ? 'rgba(255,255,255,0.18)' : 'rgba(255,240,205,0.28)', cell * 0.26, 0);
  // 흙 얼룩(물길은 잔물결)
  const n = Math.round(S.length * 1.2);
  for (let i = 0; i < n; i++) {
    const s = S[Math.floor(r() * S.length)];
    const o = (r() * 2 - 1) * s.half * 0.85;
    const px = s.x + s.nx * o;
    const py = s.y + s.ny * o;
    if (water) {
      if (r() < 0.25) {
        x.strokeStyle = 'rgba(255,255,255,0.35)';
        x.lineWidth = Math.max(1, cell * 0.025);
        x.beginPath();
        x.arc(px, py, cell * 0.08, Math.PI * 1.15, Math.PI * 1.85);
        x.stroke();
      }
    } else {
      x.fillStyle = `rgba(90,60,30,${r() * 0.13})`;
      x.fillRect(px, py, 1 + r() * 2.5, 1 + r() * 2);
    }
  }
  // 조약돌: 길 가장자리 쪽에 드문드문(가운데는 비운다)
  if (!water) {
    for (let i = 0; i < S.length / 7; i++) {
      const s = S[Math.floor(r() * S.length)];
      const o = (r() < 0.5 ? -1 : 1) * s.half * (0.5 + r() * 0.35);
      const rx = cell * (0.035 + r() * 0.035);
      x.fillStyle = r() < 0.5 ? '#b0a596' : '#c9bfae';
      x.strokeStyle = 'rgba(42,36,32,0.55)';
      x.lineWidth = Math.max(1, cell * 0.018);
      x.beginPath();
      x.ellipse(s.x + s.nx * o, s.y + s.ny * o, rx, rx * 0.7, r() * Math.PI, 0, Math.PI * 2);
      x.fill();
      x.stroke();
    }
  }
  x.restore();
  // 길가: 흙길은 풀 포기, 물길은 갈대 대신 흰 물거품 점
  for (let i = 0; i < S.length / 4; i++) {
    const idx = Math.floor(r() * S.length);
    const s = S[idx];
    const side = r() < 0.5 ? 1 : -1;
    const [ex, ey] = side > 0 ? t.left[idx] : t.right[idx];
    if (water) {
      x.fillStyle = 'rgba(255,255,255,0.5)';
      x.beginPath();
      x.arc(ex - s.nx * side * cell * 0.03, ey - s.ny * side * cell * 0.03, cell * (0.02 + r() * 0.025), 0, Math.PI * 2);
      x.fill();
      continue;
    }
    const h = cell * (0.1 + r() * 0.08);
    x.strokeStyle = r() < 0.5 ? 'rgba(79,138,62,0.75)' : 'rgba(47,90,40,0.75)';
    x.lineWidth = Math.max(1, cell * 0.025);
    x.lineCap = 'round';
    x.beginPath();
    for (const lean of [-0.6, 0, 0.6]) {
      x.moveTo(ex, ey);
      x.lineTo(ex + lean * h * 0.5, ey - h * (1 - Math.abs(lean) * 0.3));
    }
    x.stroke();
  }
}

const LOOK = { wash: '120,150,90', wall: WALL, top: ['#f6ecd6', '#e4d4b2'], kind: 'wood', path: PATH };

function drawStatic(x, map, cell) {
  const look = { ...LOOK, ...map.look };
  const W = map.cols * cell;
  const H = map.rows * cell;
  fillPaper(x, 0, 0, W, H);
  const wash = x.createRadialGradient(W / 2, H * 0.45, cell, W / 2, H * 0.45, Math.max(W, H));
  wash.addColorStop(0, `rgba(${look.wash},0.18)`);
  wash.addColorStop(1, `rgba(${look.wash},0.05)`);
  x.fillStyle = wash;
  x.fillRect(0, 0, W, H);
  // 바다: 한지 위에 먹선 물결
  if (look.kind === 'raft') {
    const rw = seeded(5);
    x.strokeStyle = `rgba(${look.wash},0.35)`;
    x.lineWidth = Math.max(1, cell * 0.03);
    for (let i = 0; i < map.cols * map.rows; i++) {
      const wx = rw() * W;
      const wy = rw() * H;
      x.beginPath();
      x.arc(wx, wy, cell * 0.16, Math.PI * 1.1, Math.PI * 1.9);
      x.arc(wx + cell * 0.3, wy, cell * 0.16, Math.PI * 1.1, Math.PI * 1.9);
      x.stroke();
    }
  }

  drawTrail(x, map, cell, look);

  // 높은 단: 그림자 → 나무 벽 → 밝은 윗면 → 먹 테두리 → 송록 담채 → 자리마다 점선 돗자리
  const wall = Math.max(6, cell * 0.2);
  const pad = Math.max(2, cell * 0.06);
  const rad = cell * 0.2;
  for (const b of map.blocks ?? []) {
    const x0 = b.c0 * cell + pad;
    const y0 = b.r0 * cell + pad;
    const w = (b.c1 - b.c0 + 1) * cell - pad * 2;
    const h = (b.r1 - b.r0 + 1) * cell - pad * 2 - wall;
    x.fillStyle = 'rgba(42,36,32,0.18)';
    x.beginPath(); x.roundRect(x0 + cell * 0.08, y0 + cell * 0.12, w, h + wall, rad); x.fill();
    x.fillStyle = look.wall;
    x.beginPath(); x.roundRect(x0, y0 + wall, w, h, rad); x.fill();
    x.strokeStyle = 'rgba(30,20,12,0.35)';
    x.lineWidth = 1;
    if (look.kind === 'stone') {
      // 돌 벽: 엇갈린 돌 줄눈
      for (let k = rad, n = 0; k < w - rad; k += cell * 0.34, n++) {
        x.beginPath(); x.moveTo(x0 + k, y0 + h + (n % 2 ? wall * 0.5 : 0)); x.lineTo(x0 + k, y0 + h + (n % 2 ? wall : wall * 0.5)); x.stroke();
      }
      x.beginPath(); x.moveTo(x0 + rad, y0 + h + wall * 0.5); x.lineTo(x0 + w - rad, y0 + h + wall * 0.5); x.stroke();
    } else {
      for (let k = rad; k < w - rad; k += cell * 0.26) {
        x.beginPath(); x.moveTo(x0 + k, y0 + h); x.lineTo(x0 + k, y0 + h + wall); x.stroke();
      }
    }
    const top = x.createLinearGradient(0, y0, 0, y0 + h);
    top.addColorStop(0, look.top[0]);
    top.addColorStop(1, look.top[1]);
    x.fillStyle = top;
    x.beginPath(); x.roundRect(x0, y0, w, h, rad); x.fill();
    x.strokeStyle = INK;
    x.lineWidth = Math.max(1.5, cell * 0.035);
    x.stroke();
    x.fillStyle = `rgba(${look.wash},0.14)`;
    x.beginPath(); x.roundRect(x0 + pad, y0 + pad, w - pad * 2, h - pad * 2, rad * 0.7); x.fill();
    if (look.kind === 'raft') {
      // 뗏목: 세로 통나무 결과 가로 밧줄 두 줄
      x.strokeStyle = 'rgba(90,60,30,0.35)';
      for (let k = x0 + cell * 0.2; k < x0 + w - cell * 0.1; k += cell * 0.2) {
        x.beginPath(); x.moveTo(k, y0 + pad); x.lineTo(k, y0 + h - pad); x.stroke();
      }
      x.strokeStyle = 'rgba(60,40,20,0.6)';
      x.lineWidth = Math.max(1, cell * 0.04);
      for (const f of [0.12, 0.88]) {
        x.beginPath(); x.moveTo(x0, y0 + h * f); x.lineTo(x0 + w, y0 + h * f); x.stroke();
      }
      x.lineWidth = 1;
    } else if (look.kind === 'stone') {
      // 돌 윗면: 잔금 몇 개
      const rs = seeded(b.c0 * 31 + b.r0 * 7 + 3);
      x.strokeStyle = 'rgba(80,70,60,0.25)';
      for (let k = 0; k < (b.c1 - b.c0 + 1) * (b.r1 - b.r0 + 1); k++) {
        const sx = x0 + rs() * w;
        const sy = y0 + rs() * h;
        x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + cell * 0.18, sy + cell * 0.06); x.lineTo(sx + cell * 0.26, sy - cell * 0.04); x.stroke();
      }
    }
    for (let c = b.c0; c <= b.c1; c++) {
      for (let rr = b.r0; rr <= b.r1; rr++) {
        x.strokeStyle = 'rgba(150,110,60,0.55)';
        x.lineWidth = Math.max(1, cell * 0.028);
        x.setLineDash([cell * 0.06, cell * 0.045]);
        x.beginPath();
        x.ellipse((c + 0.5) * cell, (rr + 0.5) * cell + cell * 0.14, cell * 0.32, cell * 0.12, 0, 0, Math.PI * 2);
        x.stroke();
        x.setLineDash([]);
      }
    }
  }
}

const cache = { key: '', canvas: null };
// 바탕을 그린다(맵 좌표 0,0이 판 왼쪽 위). dpr: 화면 배율
export function drawMinhwaBoard(ctx, map, cell, dpr) {
  const key = `${map.id}:${cell}:${dpr}`;
  if (cache.key !== key) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(map.cols * cell * dpr);
    c.height = Math.ceil(map.rows * cell * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    drawStatic(x, map, cell);
    cache.key = key;
    cache.canvas = c;
  }
  ctx.drawImage(cache.canvas, 0, 0, map.cols * cell, map.rows * cell);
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

