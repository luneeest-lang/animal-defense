export const cellKey = (col, row) => `${col},${row}`;

export function waypointPoints(map) {
  return map.waypoints.map(([c, r]) => ({ x: c + 0.5, y: r + 0.5 }));
}

function segmentLength(a, b) {
  return Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += segmentLength(points[i - 1], points[i]);
  return total;
}

export function positionAt(points, dist) {
  if (dist <= 0) return { x: points[0].x, y: points[0].y };
  let left = dist;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = segmentLength(a, b);
    if (left <= len) {
      const t = left / len;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    left -= len;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y };
}

export function pathCells(map) {
  const cells = new Set();
  for (let i = 1; i < map.waypoints.length; i++) {
    const [c0, r0] = map.waypoints[i - 1];
    const [c1, r1] = map.waypoints[i];
    for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) {
      for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) cells.add(cellKey(c, r));
    }
  }
  return cells;
}

export function canBuild(map, col, row, occupied) {
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
  if (col < 0 || col >= map.cols || row < 0 || row >= map.rows) return false;
  const key = cellKey(col, row);
  if (occupied.has(key)) return false;
  if (pathCells(map).has(key)) return false;
  if (map.blocked.some(([c, r]) => c === col && r === row)) return false;
  // 높은 단이 있는 맵(세로 시험판)은 단 위 칸에만 놓는다
  return !map.blocks || inBlock(map, col, row);
}

export function inBlock(map, col, row) {
  return (map.blocks ?? []).some((b) => col >= b.c0 && col <= b.c1 && row >= b.r0 && row <= b.r1);
}

export function pointToCell(px, py, width, height, cols, rows) {
  if (px < 0 || py < 0 || px >= width || py >= height) return null;
  return { col: Math.floor((px / width) * cols), row: Math.floor((py / height) * rows) };
}

// 길이 아닌 칸을 가로로 긴 직사각형 발판들로 나눈다. 맨 아랫줄은 빼고 빈 땅으로 둔다
// (아랫줄에 선 동물은 발판 앞면·받침이 판 끝에 걸려 잘려 보였다, §75)
export function fillBlocks(map) {
  const path = pathCells(map);
  const free = new Set();
  for (let c = 0; c < map.cols; c++) for (let r = 0; r < map.rows - 1; r++) if (!path.has(`${c},${r}`)) free.add(`${c},${r}`);
  const blocks = [];
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    if (!free.has(`${c},${r}`)) continue;
    let c1 = c;
    while (free.has(`${c1 + 1},${r}`)) c1++;
    const rowFree = (rr) => { for (let k = c; k <= c1; k++) if (!free.has(`${k},${rr}`)) return false; return true; };
    let r1 = r;
    while (r1 + 1 < map.rows - 1 && rowFree(r1 + 1)) r1++;
    for (let k = c; k <= c1; k++) for (let rr = r; rr <= r1; rr++) free.delete(`${k},${rr}`);
    blocks.push({ c0: c, c1, r0: r, r1 });
  }
  return blocks;
}
