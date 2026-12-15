// 신수 먹이기(§89): 남는 정령을 신수에게 먹여 경험치·별을 올린다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_MEADOW } from './fixtures.js';
import { positionAt } from '../js/core/path.js';
import { createGame, addTower, emptyCells, spawnEnemy, step, effectiveStats } from '../js/core/game.js';
import { MYTHICS } from '../js/data/mythics.js';
import {
  craftMythic, mythicStats, RECIPE_LEVELS, FEED_EXP, STAR_EXP, MAX_STARS, STAR_DAMAGE,
  canFeed, feedGain, feedMythic, snapFeedTarget,
} from '../js/core/mythics.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const running = () => {
  const g = createGame(FIXED_MEADOW);
  g.waveNumber = 1;
  g.clearedWave = 99;
  g.countdown = null;
  g.waves = g.waves.map((w) => ({ ...w, groups: [] }));
  return g;
};
const nearDist = (g, t) => {
  let best = 0;
  let bestD = Infinity;
  for (let d = 0; d < g.length; d += 0.05) {
    const p = positionAt(g.points, d);
    const dd = (p.x - t.col - 0.5) ** 2 + (p.y - t.row - 0.5) ** 2;
    if (dd < bestD) { bestD = dd; best = d; }
  }
  return best;
};
function craftAt(g, id) {
  const [main, ...subs] = MYTHICS[id].recipe;
  const cells = emptyCells(g);
  const spot = cells.find(([c, r]) => nearDist(g, { col: c, row: r }) > 3);
  addTower(g, main, spot[0], spot[1], 3);
  subs.forEach((s, i) => {
    const [c, r] = emptyCells(g)[i];
    addTower(g, s, c, r, RECIPE_LEVELS[i + 1]);
  });
  return craftMythic(g, id);
}
const spirit = (g, level, type = 'squirrel') => {
  const [c, r] = emptyCells(g)[0];
  return addTower(g, type, c, r, level);
};
// 별을 n개까지 바로 올린다 (각성 정령을 먹여서)
const starUp = (g, m, n) => {
  while ((m.stars ?? 0) < n) feedMythic(g, spirit(g, 3).id, m.id);
};

test('경험치표: 높은 단계 정령일수록 많이 주고, 별은 3개까지', () => {
  assert.equal(FEED_EXP.length, 4);
  for (let i = 1; i < FEED_EXP.length; i++) assert.ok(FEED_EXP[i] > FEED_EXP[i - 1]);
  assert.equal(MAX_STARS, 3);
  assert.equal(STAR_EXP.length, MAX_STARS);
});

test('정령만 신수에게 먹일 수 있다 (신수끼리, 정령끼리는 안 된다)', () => {
  const g = running();
  const m = craftAt(g, 'phoenix');
  const s = spirit(g, 1);
  assert.equal(canFeed(g, s.id, m.id), true);
  assert.equal(canFeed(g, m.id, s.id), false);
  const s2 = spirit(g, 1, 'eagle');
  assert.equal(canFeed(g, s.id, s2.id), false);
  const m2 = craftAt(g, 'girin');
  assert.equal(canFeed(g, m2.id, m.id), false);
  g.status = 'lost';
  assert.equal(canFeed(g, s.id, m.id), false);
});

test('먹이면 정령이 사라지고 경험치가 찬다. 넘치면 별이 오르고 남은 경험치는 이어진다', () => {
  const g = running();
  const m = craftAt(g, 'phoenix');
  const s = spirit(g, 1);
  const invested = m.invested + s.invested;
  assert.deepEqual(feedGain(g, s.id, m.id), { exp: FEED_EXP[1], stars: 0 });
  const r = feedMythic(g, s.id, m.id);
  assert.equal(r.exp, FEED_EXP[1]);
  assert.ok(!g.towers.includes(s));
  assert.equal(m.invested, invested);
  assert.equal(m.exp, FEED_EXP[1]);
  assert.equal(m.stars ?? 0, 0);
  // 성체 정령을 하나 더 먹이면 별 1개를 넘긴다
  const big = spirit(g, 2);
  assert.equal(feedGain(g, big.id, m.id).stars, 1);
  const before = m.exp;
  feedMythic(g, big.id, m.id);
  assert.equal(m.stars, 1);
  assert.equal(m.exp, before + FEED_EXP[2] - STAR_EXP[0]);
  assert.ok(g.events.some((e) => e.type === 'mythicStar' && e.towerId === m.id && e.stars === 1));
});

test('별이 3개면 더 먹일 수 없고 경험치는 0으로 멈춘다', () => {
  const g = running();
  const m = craftAt(g, 'gumiho');
  starUp(g, m, MAX_STARS);
  assert.equal(m.stars, MAX_STARS);
  assert.equal(m.exp, 0);
  const s = spirit(g, 0);
  assert.equal(canFeed(g, s.id, m.id), false);
  assert.equal(feedMythic(g, s.id, m.id), null);
  assert.ok(g.towers.includes(s));
});

test('별마다 공격 +25%', () => {
  const g = running();
  const m = craftAt(g, 'girin');
  const base = mythicStats(g, m).damage;
  starUp(g, m, 2);
  assert.ok(Math.abs(mythicStats(g, m).damage - base * (1 + 2 * STAR_DAMAGE)) < 1e-6);
});

test('별 3개 새 능력: 불사조 불길 2배, 구미호 여우불 +2, 해태 기절, 기린 옆 적에게 튐', () => {
  const g = running();
  const p = craftAt(g, 'phoenix');
  const k = craftAt(g, 'gumiho');
  const h = craftAt(g, 'haetae');
  const q = craftAt(g, 'girin');
  const before = [mythicStats(g, p), mythicStats(g, k), mythicStats(g, h), mythicStats(g, q)];
  for (const m of [p, k, h, q]) starUp(g, m, 3);
  assert.equal(mythicStats(g, p).burnRadius, before[0].burnRadius * 2);
  assert.equal(mythicStats(g, k).shots, before[1].shots + 2);
  assert.ok(!before[2].quakeStun && mythicStats(g, h).quakeStun > 0);
  assert.ok(!before[3].chain && mythicStats(g, q).chain > 0);
});

test('해태 별 3개: 땅울림을 맞은 적이 잠깐 멈춘다 (보스는 아니다)', () => {
  const g = running();
  const h = craftAt(g, 'haetae');
  starUp(g, h, 3);
  const e = spawnEnemy(g, 'tank', 1, 2);
  e.hp = e.maxHp = 1e9;
  step(g, 0.05);
  assert.ok(e.stun > 0);
});

test('기린 별 3개: 첫 적을 맞히고 가까운 다른 적에게도 번개가 튄다', () => {
  const g = running();
  const q = craftAt(g, 'girin');
  starUp(g, q, 3);
  const d = nearDist(g, q);
  const a = spawnEnemy(g, 'tank', 30, d + 0.2);
  const b = spawnEnemy(g, 'tank', 30, d - 0.4);
  for (const e of [a, b]) e.hp = e.maxHp = 1e9;
  step(g, 0.05);
  assert.ok(a.hp < 1e9 && b.hp < 1e9);
  assert.equal(g.events.filter((e) => e.type === 'mythicShot').length, 2);
});

test('천마 별 3개: 공속 버프가 더 넓고 세다', () => {
  const g = running();
  const t = craftAt(g, 'cheonma');
  const near = emptyCells(g).find(([c, r]) => Math.hypot(c - t.col, r - t.row) <= 2);
  const ring = emptyCells(g).find(([c, r]) => { const d = Math.hypot(c - t.col, r - t.row); return d > 2 && d <= 3; });
  const a = addTower(g, 'squirrel', ...near);
  const b = addTower(g, 'squirrel', ...ring);
  const [na, nb] = [effectiveStats(g, a).cooldown, effectiveStats(g, b).cooldown];
  starUp(g, t, 3);
  assert.ok(effectiveStats(g, a).cooldown < na, '가까운 동물은 더 빨라진다');
  assert.ok(effectiveStats(g, b).cooldown < nb, '3칸 안의 동물도 빨라진다');
});

test('자석 먹이기: 신수 칸 가까이에 놓으면 그 신수, 멀면 없음', () => {
  const g = running();
  const m = craftAt(g, 'phoenix');
  const s = spirit(g, 0);
  assert.equal(snapFeedTarget(g, s.id, { x: m.col + 0.6, y: m.row + 0.4 })?.id, m.id);
  assert.equal(snapFeedTarget(g, s.id, { x: m.col + 3, y: m.row + 3 }), null);
});

test('이어하기: 신수의 별과 경험치가 저장된다', () => {
  const g = running();
  const m = craftAt(g, 'phoenix');
  feedMythic(g, spirit(g, 3).id, m.id);
  feedMythic(g, spirit(g, 1).id, m.id);
  // 웨이브 사이 상태로 (저장은 웨이브 사이에만 된다)
  Object.assign(g, { waveNumber: 1, clearedWave: 1, countdown: 3 });
  const r = restoreGame(JSON.parse(JSON.stringify(snapshotGame(g))));
  const back = r.towers.find((t) => t.id === m.id);
  assert.equal(back.stars, m.stars);
  assert.equal(back.exp, m.exp);
  // 예전 저장(별 정보 없음)도 그대로 읽힌다
  const old = JSON.parse(JSON.stringify(snapshotGame(g)));
  for (const t of old.towers) { delete t.stars; delete t.exp; }
  assert.ok(restoreGame(old));
  // 이상한 값은 거절
  const bad = JSON.parse(JSON.stringify(snapshotGame(g)));
  bad.towers.find((t) => t.id === m.id).stars = 9;
  assert.equal(restoreGame(bad), null);
});
