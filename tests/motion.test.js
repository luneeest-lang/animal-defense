import { test } from 'node:test';
import assert from 'node:assert/strict';
import { towerMotion, walkMotion, ATTACK_MS, MYTHIC_ATTACK_MS } from '../js/ui/motion.js';
import { MOTION_CURVES } from '../js/data/motionCurves.js';

const close = (a, b) => Math.abs(a - b) < 1e-9;

test('가만히 있을 때는 숨 쉬듯 위아래로 살짝 늘었다 줄었다 한다 (부피는 거의 그대로)', () => {
  const ys = [];
  for (let t = 0; t < 4000; t += 50) {
    const m = towerMotion(t, 7, null);
    assert.equal(m.dx, 0, '앞으로 나가지 않는다');
    assert.ok(m.sy >= 0.97 && m.sy <= 1.03, String(m.sy));
    assert.ok(Math.abs(m.sx * m.sy - 1) < 0.02, '납작해지면 옆으로 퍼진다');
    ys.push(m.sy);
  }
  assert.ok(Math.max(...ys) - Math.min(...ys) > 0.03, '움직임이 보일 만큼은 있다');
});

test('동물마다 숨 쉬는 박자가 달라 한꺼번에 움직이지 않는다', () => {
  assert.notEqual(towerMotion(1000, 1, null).sy, towerMotion(1000, 2, null).sy);
});

test('공격하면 먼저 뒤로 웅크렸다가 바라보는 쪽으로 쭉 튀어나가고 제자리로 돌아온다 (블렌더 곡선)', () => {
  const shot = 1000;
  assert.ok(close(towerMotion(shot, 1, shot).dx, 0));
  const crouch = towerMotion(shot + ATTACK_MS * 0.25, 1, shot);
  assert.ok(crouch.dx < 0 && crouch.sy < 0.92, `웅크림: ${JSON.stringify(crouch)}`);
  const peak = towerMotion(shot + ATTACK_MS * 0.5, 1, shot);
  assert.ok(peak.dx > 0.1 && peak.dx <= 0.16, `튀어나감: ${peak.dx}`);
  assert.ok(peak.rot > 0, '바라보는 쪽으로 숙인다');
  const end = towerMotion(shot + ATTACK_MS, 1, shot);
  assert.ok(Math.abs(end.dx) < 0.005 && Math.abs(end.rot) < 0.5, '끝나면 제자리');
  assert.equal(towerMotion(shot + ATTACK_MS + 500, 1, shot).dx, 0);
});

test('빨리 연달아 쏘면 동작을 쏘는 간격에 맞게 줄여 끊기지 않는다', () => {
  const shot = 1000;
  const gap = 120; // 동작(250ms)보다 짧은 간격
  const m = towerMotion(shot + gap * 0.95, 1, shot, false, { gap });
  assert.ok(Math.abs(m.dx) < 0.02, `다음 발사 전에 거의 제자리: ${m.dx}`);
  assert.ok(towerMotion(shot + gap * 0.5, 1, shot, false, { gap }).dx > 0.08, '줄여도 튀어나감은 보인다');
});

test('신수 공격은 뛰어올라 덮치고 착지할 때 납작해진다', () => {
  const shot = 2000;
  let top = 0;
  let topAt = 0;
  for (let t = 0; t <= MYTHIC_ATTACK_MS; t += 5) {
    const m = towerMotion(shot + t, 4, shot, false, { mythic: true });
    if (m.dy > top) { top = m.dy; topAt = t; }
  }
  assert.ok(top > 0.15, `뛰어오름: ${top}`);
  let squash = false;
  for (let t = topAt; t <= MYTHIC_ATTACK_MS; t += 5) if (towerMotion(shot + t, 4, shot, false, { mythic: true }).sy < 0.9) squash = true;
  assert.ok(squash, '착지할 때 납작');
  assert.equal(towerMotion(shot + MYTHIC_ATTACK_MS + 50, 4, shot, false, { mythic: true }).dy, 0);
});

test('요괴는 걸음마다 통통 뜨고 좌우로 기우뚱한다 (반 칸에 두 걸음, 그림 두 장과 같은 박자)', () => {
  const hops = [];
  for (let d = 0; d < 0.5; d += 0.005) hops.push(walkMotion(d).dy);
  const peaks = hops.filter((v, i) => i > 0 && i < hops.length - 1 && v > hops[i - 1] && v >= hops[i + 1] && v > 0.04);
  assert.equal(peaks.length, 2, '두 걸음');
  assert.ok(close(walkMotion(0.1).dy, walkMotion(0.6).dy), '반 칸마다 되풀이');
  assert.ok(walkMotion(0).rot < 0 && walkMotion(0.25).rot > 0, '좌우로 기우뚱');
  assert.deepEqual(walkMotion(0.3, true), { dy: 0, rot: 0, sx: 1, sy: 1 });
});

test('블렌더 곡선은 제자리에서 시작해 제자리로 끝나고, 걷기는 처음과 끝이 이어진다', () => {
  for (const name of ['attack', 'mythicAttack']) {
    const f = MOTION_CURVES[name].frames;
    for (const row of [f[0], f[f.length - 1]]) assert.deepEqual(row.map((v) => Math.round(v * 100) / 100), [0, 0, 1, 1, 0], name);
    assert.equal(MOTION_CURVES[name].ms, Math.round(((f.length - 1) * 1000) / 60));
  }
  const w = MOTION_CURVES.walk.frames;
  assert.deepEqual(w[0], w[w.length - 1]);
});

test('움직임 줄이기 설정이면 움직이지 않는다', () => {
  for (const [t, shot] of [[500, null], [1100, 1000]]) {
    assert.deepEqual(towerMotion(t, 3, shot, true), { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0 });
  }
});
