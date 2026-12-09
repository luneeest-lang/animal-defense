// 자연스러운 흙길 모양(ui/trail.js): 둥근 굽이와 들쭉날쭉한 가장자리지만, 몬스터가 실제로 걷는 길(꺾은선)은 늘 그 안에 있어야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { trailShape } from '../js/ui/trail.js';

const CELL = 40;

function route(map) {
  const pts = map.waypoints.map(([c, r]) => [(c + 0.5) * CELL, (r + 0.5) * CELL]);
  pts.unshift([pts[0][0], pts[0][1] - CELL * 0.5]);
  return pts;
}

// 꺾은선 위를 촘촘히 걷는 점들
function walk(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

for (const map of MAPS) {
  test(`${map.id}: 몬스터가 걷는 길이 흙길 안에 있다(가장자리에서 0.12칸 이상 안쪽)`, () => {
    const t = trailShape(map.waypoints, CELL, 7);
    for (const [px, py] of walk(route(map), CELL * 0.1)) {
      let best = Infinity;
      for (const s of t.samples) {
        const d = Math.hypot(s.x - px, s.y - py) - s.half;
        if (d < best) best = d;
      }
      assert.ok(best <= -CELL * 0.12, `(${px.toFixed(0)},${py.toFixed(0)}) 가장자리까지 ${(-best / CELL).toFixed(2)}칸`);
    }
  });

  test(`${map.id}: 흙길은 끊김 없이 이어지고 폭이 칸을 넘지 않는다`, () => {
    const { samples } = trailShape(map.waypoints, CELL, 7);
    for (let i = 1; i < samples.length; i++) {
      const d = Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
      assert.ok(d <= CELL * 0.2, `점 ${i} 간격 ${d}`);
    }
    for (const s of samples) assert.ok(s.half <= CELL * 0.5 && s.half >= CELL * 0.33, `반폭 ${s.half}`);
  });

  test(`${map.id}: 흙길이 자로 잰 듯 곧지 않다(폭이 달라지고 가운데 선이 흔들린다)`, () => {
    const { samples } = trailShape(map.waypoints, CELL, 7);
    const halves = samples.map((s) => s.half);
    assert.ok(Math.max(...halves) - Math.min(...halves) >= CELL * 0.06);
    // 굽이는 둥글다: 두 점 사이 방향 변화가 한 번에 45도를 넘지 않는다
    for (let i = 2; i < samples.length; i++) {
      const a = Math.atan2(samples[i - 1].y - samples[i - 2].y, samples[i - 1].x - samples[i - 2].x);
      const b = Math.atan2(samples[i].y - samples[i - 1].y, samples[i].x - samples[i - 1].x);
      let d = Math.abs(b - a);
      if (d > Math.PI) d = 2 * Math.PI - d;
      assert.ok(d < Math.PI / 4, `점 ${i}에서 ${((d * 180) / Math.PI).toFixed(0)}도 꺾임`);
    }
  });

  test(`${map.id}: 같은 씨앗이면 같은 모양`, () => {
    assert.deepEqual(trailShape(map.waypoints, CELL, 7), trailShape(map.waypoints, CELL, 7));
  });
}

for (const map of MAPS) {
  test(`${map.id}: 굽이 안쪽 가장자리가 접히지 않는다(안쪽 둑이 네모나게 꺾이거나 되돌아가지 않음)`, () => {
    const t = trailShape(map.waypoints, CELL, 7);
    const S = t.samples;
    for (const edge of [t.left, t.right]) {
      for (let i = 1; i < S.length; i++) {
        const cx = S[i].x - S[i - 1].x;
        const cy = S[i].y - S[i - 1].y;
        const ex = edge[i][0] - edge[i - 1][0];
        const ey = edge[i][1] - edge[i - 1][1];
        assert.ok(cx * ex + cy * ey > 0, `점 ${i}: 가장자리가 가운데 선과 반대로 감`);
      }
    }
  });
}
