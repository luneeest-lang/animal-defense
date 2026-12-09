// 자연스러운 흙길 모양 (docs/art-bible.md 6절). 그림만 바꾼다: 몬스터는 여전히 waypoints 꺾은선을 걷고,
// 그 꺾은선은 늘 이 흙길 안쪽에 있다(tests/trail.test.js).
// - 굽이는 둥글게(꺾는 점 앞뒤를 원호로). 굽이에서는 폭 흔들림을 멈춰 안쪽 둑이 접히지 않게 한다
//   (반폭이 굽이 반지름보다 크면 안쪽 가장자리가 되돌아가 네모난 ㄱ자로 보인다)
// - 가운데 선이 천천히 흔들리고, 폭이 조금씩 달라진다
// - 가장자리는 잘게 들쭉날쭉(그릴 때만 쓰는 left/right)
// 좌표는 픽셀. 같은 씨앗이면 같은 모양.

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// waypoints(칸 단위) → 둥근 굽이 가운데 선 점들(간격 약 0.1칸)과 굽이 위치(길이 s)
function centerline(waypoints, cell) {
  const pts = waypoints.map(([c, r]) => [(c + 0.5) * cell, (r + 0.5) * cell]);
  pts.unshift([pts[0][0], pts[0][1] - cell * 0.5]); // 요괴 문까지 반 칸 더
  const step = cell * 0.1;
  const out = [];
  const corners = [];
  const push = (x, y) => {
    const prev = out[out.length - 1];
    const s = prev ? prev.s + Math.hypot(x - prev.x, y - prev.y) : 0;
    out.push({ x, y, s });
  };
  const line = (ax, ay, bx, by) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
  };
  let [cx, cy] = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i];
    const next = pts[i + 1];
    if (!next) {
      line(cx, cy, px, py);
      push(px, py);
      break;
    }
    const lenIn = Math.hypot(px - pts[i - 1][0], py - pts[i - 1][1]);
    const lenOut = Math.hypot(next[0] - px, next[1] - py);
    const R = Math.min(cell * 0.5, lenIn / 2, lenOut / 2);
    const ix = (px - pts[i - 1][0]) / lenIn;
    const iy = (py - pts[i - 1][1]) / lenIn;
    const ox = (next[0] - px) / lenOut;
    const oy = (next[1] - py) / lenOut;
    // 곧게 이어지는 점(꺾이지 않음)은 그냥 지나간다
    if (Math.abs(ix * oy - iy * ox) < 1e-6) {
      line(cx, cy, px, py);
      cx = px;
      cy = py;
      continue;
    }
    const ax = px - ix * R;
    const ay = py - iy * R;
    const bx = px + ox * R;
    const by = py + oy * R;
    line(cx, cy, ax, ay);
    // 원호로 돈다(2차 곡선은 가운데가 더 좁게 굽어 안쪽 둑이 접힌다). 중심은 들어오는 방향의 안쪽으로 R
    const turn = Math.sign(ix * oy - iy * ox) || 1;
    const ccx = ax - iy * R * turn;
    const ccy = ay + ix * R * turn;
    const a0 = Math.atan2(ay - ccy, ax - ccx);
    const a1 = Math.atan2(by - ccy, bx - ccx);
    let sweep = a1 - a0;
    while (sweep > Math.PI) sweep -= Math.PI * 2;
    while (sweep < -Math.PI) sweep += Math.PI * 2;
    const n = Math.max(4, Math.ceil((Math.abs(sweep) * R) / step));
    for (let k = 0; k < n; k++) {
      const ang = a0 + (sweep * k) / n;
      push(ccx + Math.cos(ang) * R, ccy + Math.sin(ang) * R);
      if (k === Math.floor(n / 2)) corners.push(out[out.length - 1].s);
    }
    cx = bx;
    cy = by;
  }
  return { line: out, corners };
}

export function trailShape(waypoints, cell, seed = 7) {
  const r = seeded(seed);
  const ph = Array.from({ length: 6 }, () => r() * Math.PI * 2);
  const { line, corners } = centerline(waypoints, cell);
  const samples = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const near = corners.reduce((m, c) => Math.min(m, Math.abs(p.s - c)), Infinity);
    const bend = Math.exp(-((near / (cell * 0.5)) ** 2));
    // 굽이에서는 흔들림과 폭 변화를 멈춘다(몬스터가 꺾는 점이 길 안에 있고, 안쪽 둑이 접히지 않게)
    const sway = cell * 0.045 * (1 - bend) * (0.6 * Math.sin(p.s / (cell * 1.3) + ph[0]) + 0.4 * Math.sin(p.s / (cell * 0.55) + ph[1]));
    const half = cell * (0.4 + (1 - bend) * (0.03 * Math.sin(p.s / (cell * 0.9) + ph[2]) + 0.02 * Math.sin(p.s / (cell * 0.37) + ph[3])));
    return { x: p.x + nx * sway, y: p.y + ny * sway, nx, ny, half, s: p.s };
  });
  // 그릴 가장자리: 반폭에 잔 떨림을 더한다(이웃끼리 섞어 너무 뾰족하지 않게)
  // 굽이 안쪽은 떨림도 줄인다
  const calm = samples.map((p) => 1 - Math.exp(-((corners.reduce((m, c) => Math.min(m, Math.abs(p.s - c)), Infinity) / (cell * 0.5)) ** 2)));
  const rough = () => {
    const raw = samples.map((_, i) => (r() - 0.5) * cell * 0.06 * calm[i]);
    return raw.map((v, i) => (v + (raw[i - 1] ?? v) + (raw[i + 1] ?? v)) / 3);
  };
  const jl = rough();
  const jr = rough();
  const left = samples.map((s, i) => [s.x + s.nx * (s.half + jl[i]), s.y + s.ny * (s.half + jl[i])]);
  const right = samples.map((s, i) => [s.x - s.nx * (s.half + jr[i]), s.y - s.ny * (s.half + jr[i])]);
  return { samples, left, right, corners };
}
