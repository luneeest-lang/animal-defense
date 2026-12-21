// §110 도감 넓히기: 정령 단계 칸(5종×4단계), 요괴 처치 별(20종×3, 하나씩 받기), 도감 점수와 점수 보상
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAGE_SPIRITS, stageOpen, stagesOpen, starGoals, starInfo, claimStar, starsClaimed, starReadyCount,
  dexScore, DEX_MILESTONES, nextMilestone, claimMilestone, mergeStages,
} from '../js/core/dexbook.js';
import { DEX_ENEMIES } from '../js/data/achLines.js';
import { TITLES } from '../js/data/titles.js';
import { addTotals, ownedTitles } from '../js/core/achievements.js';
import { createGame, summonTower, mergeTowers, tryLuck } from '../js/core/game.js';
import { MAPS } from '../js/data/maps.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const first = () => 0;
const kills = (k) => ({ ...defaultSave(), totals: { ...defaultSave().totals, enemyKills: k } });

test('정령 단계 칸: 5종×4단계 = 20칸, 판에서 처음 만든 단계가 열린다', () => {
  assert.equal(STAGE_SPIRITS.length, 5);
  const g = createGame(MAPS[0]);
  g.gold = 9999;
  summonTower(g, first); summonTower(g, first);
  const [a, b] = g.towers;
  assert.equal(g.counters[`s_${a.type}`], 1, '아기 칸');
  b.type = a.type; b.level = a.level;
  mergeTowers(g, a.id, b.id, first);
  const t = g.towers[0];
  assert.ok(g.counters[`s_${t.type}`] & 2, '합치면 청년 칸');
  tryLuck(g, () => 0);
  const lucky = g.towers.find((x) => x.level === 3);
  assert.ok(g.counters[`s_${lucky.type}`] & 8, '운 시험 각성 칸');
  assert.deepEqual(restoreGame(snapshotGame(g)).counters[`s_${lucky.type}`], g.counters[`s_${lucky.type}`]);
  const s = addTotals(defaultSave(), g, { won: false, wave: 3 });
  assert.ok(stageOpen(s, lucky.type, 3));
  assert.ok(stageOpen(s, t.type, 1));
  assert.equal(stageOpen(s, 'snake', 2) && !(g.counters.s_snake & 4), false);
  assert.ok(stagesOpen(s) >= 3);
  // 다음 판에서 더 열리면 합쳐진다(이미 열린 칸은 그대로)
  const g2 = createGame(MAPS[0]);
  g2.counters.s_snake = 4;
  const s2 = addTotals(s, g2, { won: false, wave: 1 });
  assert.ok(stageOpen(s2, 'snake', 2));
  assert.ok(stageOpen(s2, lucky.type, 3));
});

test('요괴 별: 보통 10·100·1000마리, 보스·금두꺼비는 1·10·50마리, 모두 60개', () => {
  assert.deepEqual(starGoals('soldier'), [10, 100, 1000]);
  assert.deepEqual(starGoals('boss'), [1, 10, 50]);
  assert.deepEqual(starGoals('golden'), [1, 10, 50]);
  assert.equal(DEX_ENEMIES.length * 3, 60);
  const s = kills({ soldier: 150, boss: 1 });
  assert.deepEqual(starInfo(s, 'soldier'), { have: 150, claimed: 0, reached: 2, next: 10, ready: true });
  assert.equal(starReadyCount(s), 3);
});

test('별 받기: 하나씩, 1·2번째는 엽전, 3번째는 다이아', () => {
  let s = kills({ boss: 60 });
  const coins0 = s.shop.coins;
  const r1 = claimStar(s, 'boss');
  assert.equal(r1.star, 1);
  assert.ok(r1.coins > 0);
  assert.equal(r1.save.shop.coins, coins0 + r1.coins);
  s = claimStar(r1.save, 'boss').save;
  const r3 = claimStar(s, 'boss');
  assert.ok(r3.dia > 0);
  assert.equal(r3.save.dia, r3.dia);
  assert.equal(claimStar(r3.save, 'boss'), null, '다 받음');
  assert.equal(claimStar(kills({ soldier: 9 }), 'soldier'), null, '아직');
  assert.equal(starsClaimed(r3.save), 3);
});

test('도감 점수: 단계 칸 5점·받은 별 3점·도감 레벨 1점씩, 보상 다섯 번(엽전·💎·신수 카드·칭호·💎)', () => {
  const s = { ...defaultSave(), stages: { squirrel: 15, eagle: 1 }, ystars: { boss: 2 }, dex: { squirrel: 4, phoenix: 2 } };
  assert.equal(dexScore(s), 5 * 5 + 2 * 3 + 6);
  assert.deepEqual(DEX_MILESTONES.map((m) => m.score), [20, 50, 100, 200, 300]);
  const kinds = DEX_MILESTONES.map((m) => Object.keys(m).filter((k) => k !== 'score')[0]);
  assert.deepEqual(kinds, ['coins', 'dia', 'mythic', 'title', 'dia']);
  assert.ok(TITLES[DEX_MILESTONES[3].title]);
  assert.equal(nextMilestone(s).ready, true);
  const r = claimMilestone(s, first);
  assert.equal(r.save.dexMs, 1);
  assert.equal(r.save.shop.coins, s.shop.coins + 150);
  assert.equal(claimMilestone(r.save, first), null, '50점은 아직');
  // 칭호 보상을 받으면 가진 칭호가 된다
  const big = { ...s, dex: { squirrel: 30, elephant: 30, penguin: 30, eagle: 30, snake: 30, phoenix: 30, gumiho: 30 }, dexMs: 3 };
  const rt = claimMilestone(big, first);
  assert.equal(rt.title, DEX_MILESTONES[3].title);
  assert.ok(ownedTitles(rt.save).includes(rt.title));
  const rm = claimMilestone({ ...big, dexMs: 2 }, first);
  assert.equal(Object.values(rm.cards).reduce((a, b) => a + b, 0), 3, '신수 카드 3장');
});

test('단계 칸·별·점수 보상은 저장·저장 코드·두 기기 합치기에 남는다', () => {
  const a = { ...defaultSave(), stages: { squirrel: 3 }, ystars: { boss: 1 }, dexMs: 1 };
  const b = { ...defaultSave(), stages: { squirrel: 8, snake: 1 }, ystars: { boss: 3, soldier: 1 }, dexMs: 2 };
  const back = loadSave({ getItem: () => JSON.stringify({ ...a, stages: { ...a.stages, nope: 3, eagle: 99 }, ystars: { boss: 9, nope: 1 }, dexMs: 99 }) });
  assert.deepEqual(back.stages, { squirrel: 3, eagle: 99 & 15 }, '네 칸 비트만');
  assert.deepEqual(back.ystars, { boss: 3 });
  assert.equal(back.dexMs, DEX_MILESTONES.length);
  const io = importCode(exportCode(a));
  assert.deepEqual([io.stages, io.ystars, io.dexMs], [a.stages, a.ystars, 1]);
  const m = mergeSaves(a, b);
  assert.deepEqual(m.stages, { squirrel: 11, snake: 1 });
  assert.deepEqual(m.ystars, { boss: 3, soldier: 1 });
  assert.equal(m.dexMs, 2);
  assert.deepEqual(mergeStages({ a: 1 }, { a: 2 }), { a: 3 });
});
