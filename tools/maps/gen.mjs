// 맵 길 자동 생성기: 8x10 칸에 문(위쪽 끝)에서 먹구멍까지 꺾이는 길을 무작위로 만든다.
// 길끼리는 한 칸 이상 떨어지고(발판이 사이에 낀다), 직선은 2칸 이상, 남는 칸은 모두 발판.
// 사용: node tools/maps/gen.mjs <맵 id> <개수> [씨앗]  → JSON 줄 출력 (tools/maps/pick.mjs가 거른다)
export const RULES = {
  meadow: { len: [30, 38], turns: 8, endEdge: true },
  forest: { len: [24, 32], turns: 7, endEdge: true },
  canyon: { len: [24, 34], turns: 6, endEdge: false },
  snow: { len: [22, 30], turns: 6, endEdge: false },
};
const COLS = 8, ROWS = 10;
const MAX_STRAIGHT = 5; // 한 방향으로 5칸 넘게 곧게 가지 않는다
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (c, r) => c * 16 + r;
const inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

export function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

// 무작위 깊이 우선: 칸 단위 길(cells)을 만든다
export function genPath(rule, rng) {
  const sc = Math.floor(rng() * COLS);
  const cells = [[sc, 0]];
  const used = new Set([key(sc, 0)]);
  let budget = 4000;
  const ok = (c, r, pc, pr) => {
    if (!inside(c, r) || used.has(key(c, r))) return false;
    for (const [dx, dy] of DIRS) { const n = key(c + dx, r + dy); if (used.has(n) && !(c + dx === pc && r + dy === pr)) return false; }
    return true;
  };
  const endOk = (c, r) => !rule.endEdge || c === 0 || c === COLS - 1 || r === ROWS - 1;
  function go(lastDir, turns, straight) {
    if (--budget < 0) return false;
    const [c, r] = cells.at(-1);
    if (cells.length >= rule.len[0] && turns >= rule.turns && endOk(c, r)) return true;
    if (cells.length >= rule.len[1]) return false;
    const dirs = DIRS.filter(([dx, dy]) => !(lastDir && dx === -lastDir[0] && dy === -lastDir[1])).sort(() => rng() - 0.5);
    for (const d of dirs) {
      const same = lastDir && d[0] === lastDir[0] && d[1] === lastDir[1];
      if (same && straight >= MAX_STRAIGHT) continue;
      // 꺾었으면 적어도 2칸 간다(한 칸짜리 지그재그 금지)
      const run = same ? 1 : 2 + Math.floor(rng() * 3);
      const added = [];
      let pc = c, pr = r, good = true;
      for (let i = 0; i < run; i++) {
        const nc = pc + d[0], nr = pr + d[1];
        if (!ok(nc, nr, pc, pr)) { good = false; break; }
        cells.push([nc, nr]); used.add(key(nc, nr)); added.push(1); pc = nc; pr = nr;
      }
      if (good && added.length >= (same ? 1 : 2) && go(d, turns + (same || !lastDir ? 0 : 1), same ? straight + 1 : added.length)) return true;
      for (const _ of added) { const [a, b] = cells.pop(); used.delete(key(a, b)); }
    }
    return false;
  }
  return go(null, 0, 0) ? cells : null;
}

// 칸 길 → 꺾이는 점(waypoints)
export function toWaypoints(cells) {
  const w = [cells[0]];
  for (let i = 1; i < cells.length - 1; i++) {
    const [a, b, c] = [cells[i - 1], cells[i], cells[i + 1]];
    if (a[0] - b[0] !== b[0] - c[0] || a[1] - b[1] !== b[1] - c[1]) w.push(b);
  }
  w.push(cells.at(-1));
  return w;
}

// 길이 아닌 칸을 가로로 긴 직사각형들로 나눈다 (maps.js blocks 형식)
export function toBlocks(pathSet) {
  const free = new Set();
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (!pathSet.has(key(c, r))) free.add(key(c, r));
  const blocks = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!free.has(key(c, r))) continue;
    let c1 = c; while (free.has(key(c1 + 1, r))) c1++;
    let r1 = r;
    const rowFree = (rr) => { for (let k = c; k <= c1; k++) if (!free.has(key(k, rr))) return false; return true; };
    while (r1 + 1 < ROWS && rowFree(r1 + 1)) r1++;
    for (let k = c; k <= c1; k++) for (let rr = r; rr <= r1; rr++) free.delete(key(k, rr));
    blocks.push({ c0: c, c1, r0: r, r1 });
  }
  return blocks;
}

// 발판 덩어리 크기들
export function islands(pathSet) {
  const seen = new Set(), sizes = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const k = key(c, r);
    if (pathSet.has(k) || seen.has(k)) continue;
    let n = 0; const st = [[c, r]]; seen.add(k);
    while (st.length) { const [a, b] = st.pop(); n++; for (const [dx, dy] of DIRS) { const nk = key(a + dx, b + dy); if (inside(a + dx, b + dy) && !pathSet.has(nk) && !seen.has(nk)) { seen.add(nk); st.push([a + dx, b + dy]); } } }
    sizes.push(n);
  }
  return sizes;
}

export function generate(id, count, seed = 1) {
  const rule = RULES[id], rng = seeded(seed), out = [], seen = new Set();
  for (let tries = 0; out.length < count && tries < count * 400; tries++) {
    const cells = genPath(rule, rng);
    if (!cells) continue;
    const ps = new Set(cells.map(([c, r]) => key(c, r)));
    const sizes = islands(ps);
    // 너무 잘게 쪼개진 판은 버린다: 덩어리 4개 이하, 3칸 미만 섬 없음
    if (sizes.length > 4 || sizes.some((s) => s < 3)) continue;
    const sig = [...ps].sort().join();
    if (seen.has(sig)) continue;
    seen.add(sig);
    const waypoints = toWaypoints(cells);
    out.push({ waypoints, blocks: toBlocks(ps), len: cells.length, turns: waypoints.length - 2, islands: sizes.length, build: 70 - cells.length });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [id, n = '20', seed = '1'] = process.argv.slice(2);
  for (const m of generate(id, Number(n), Number(seed))) console.log(JSON.stringify(m));
}
