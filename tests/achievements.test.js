import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';
import { ENEMIES } from '../js/data/enemies.js';
import { createGame } from '../js/core/game.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { ACH_LINES, ACH_CATS, ACH_CHESTS, DEX_ENEMIES } from '../js/data/achLines.js';
import {
  ACHIEVEMENTS, evaluate, progressOf, addTotals, claim, claimable, claimableCount, achPoints, tierCount, nextChest, claimChest, seenEnemies,
} from '../js/core/achievements.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';

const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const ctxOf = (over = {}) => ({ game: createGame(MAPS[0]), won: false, wave: 3, endless: false, ...over });
const cardsIn = (c, pool) => Object.entries(c).filter(([id]) => pool[id]).reduce((s, [, n]) => s + n, 0);
const withTotals = (t) => ({ ...defaultSave(), totals: { ...defaultSave().totals, ...t } });

test('업적 줄 40개·단계 163개(§109), 갈래 3개, id가 겹치지 않고 단계 목표는 커진다', () => {
  assert.equal(ACHIEVEMENTS.length, 40);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 40);
  assert.equal(tierCount(), 163);
  assert.deepEqual(ACH_CATS, ['battle', 'collect', 'challenge']);
  for (const a of ACH_LINES) {
    assert.ok(ACH_CATS.includes(a.cat), a.id);
    a.tiers.forEach((tr, i) => {
      assert.ok((tr.reward.common ?? 0) + (tr.reward.mythic ?? 0) + (tr.reward.dia ?? 0) > 0, a.id);
      if (i) assert.ok(tr.goal > a.tiers[i - 1].goal, a.id);
    });
  }
  for (const cat of ACH_CATS) assert.ok(ACH_LINES.filter((a) => a.cat === cat).length >= 4, cat);
});

test('판이 끝나면 누적 기록이 쌓이고 닿은 단계를 알려 주지만, 보상은 받기 전까지 안 준다', () => {
  const g = createGame(MAPS[0]);
  g.counters.kills = 150;
  g.killsBy = { soldier: 140, boss: 10 };
  const r = evaluate(defaultSave(), { game: g, won: false, wave: 12, endless: false });
  assert.equal(r.save.totals.kills, 150);
  assert.equal(r.save.totals.waves, 12);
  assert.deepEqual(r.save.totals.enemyKills, { soldier: 140, boss: 10 });
  const ids = r.unlocked.map((u) => `${u.id}:${u.tier}`);
  assert.ok(ids.includes('kills:0'));
  assert.ok(ids.includes('bosses:0'), '보스 10마리 → 5마리 단계');
  assert.deepEqual(r.save.collection, {}, '카드는 아직');
  assert.equal(r.save.achievements.kills ?? 0, 0);
  // 같은 기록으로 다시 확인하면 새로 닿은 단계는 없다
  assert.equal(evaluate(r.save, { game: createGame(MAPS[0]), won: false, wave: 0, endless: false }).unlocked.length, 0);
});

test('받기: 한 번에 한 단계씩, 보상 카드가 들어오고 점수가 오른다', () => {
  let save = withTotals({ kills: 1200 });
  assert.deepEqual(claimable(save).map((x) => x.id), ['kills']);
  assert.equal(claimableCount(save), 2, '1단계·2단계 둘 다 받을 수 있다');
  const r1 = claim(save, 'kills', seq(0.1));
  assert.equal(r1.tier, 0);
  assert.equal(cardsIn(r1.cards, TOWERS), 3);
  save = r1.save;
  assert.equal(save.achievements.kills, 1);
  assert.equal(achPoints(save), 10);
  const r2 = claim(save, 'kills', seq(0.1));
  assert.equal(r2.tier, 1);
  assert.equal(cardsIn(r2.cards, TOWERS), 6);
  assert.equal(claim(r2.save, 'kills'), null, '3단계(1만 마리)는 아직');
  assert.equal(claim(defaultSave(), 'perfect'), null);
  assert.equal(claim(defaultSave(), 'nope'), null);
});

test('진행: 다음 단계의 목표, 다 받으면 마지막 목표에 done', () => {
  assert.deepEqual(progressOf(withTotals({ kills: 1200 }), 'kills'), { have: 1200, goal: 100, tier: 0, tiers: 5, ready: true, done: false });
  const s = { ...withTotals({ kills: 1200 }), achievements: { kills: 2 } };
  assert.deepEqual(progressOf(s, 'kills'), { have: 1200, goal: 5000, tier: 2, tiers: 5, ready: false, done: false });
  const d = { ...withTotals({ kills: 50000 }), achievements: { kills: 5 } };
  assert.equal(progressOf(d, 'kills').done, true);
});

test('세는 것들: 보스·요괴 도감·신수 5종·별 3개·완벽·맵·무한·도감 레벨', () => {
  const bossKills = { boss: 2, lich: 3, soldier: 50 };
  assert.equal(progressOf(withTotals({ enemyKills: bossKills }), 'bosses').have, 5);
  assert.equal(seenEnemies(withTotals({ enemyKills: bossKills })), 3);
  assert.equal(progressOf(withTotals({ enemyKills: bossKills }), 'monsters').have, 3);
  assert.equal(progressOf(withTotals({ mythicsUsed: ['phoenix', 'girin'] }), 'allMythics').have, 2);
  assert.equal(progressOf(withTotals({ star3: 2 }), 'star3').have, 2);
  assert.equal(progressOf(withTotals({ perfect: 1 }), 'perfect').have, 1);
  assert.equal(progressOf({ ...defaultSave(), records: { forest: { stars: 2, endlessBest: 45 } } }, 'endless').have, 45);
  assert.equal(progressOf({ ...defaultSave(), records: { snow: { stars: 1 } } }, 'snowClear').have, 1);
  assert.equal(progressOf({ ...defaultSave(), dex: { squirrel: 7, eagle: 3 } }, 'dexMax').have, 7);
  for (const id of DEX_ENEMIES) assert.ok(ENEMIES[id], id);
  assert.equal(DEX_ENEMIES.length, Object.keys(ENEMIES).length);
});

test('판 기록: 완벽한 클리어(생명 20, 30웨이브)·각성·신수·별 3개가 쌓인다', () => {
  const g = createGame(MAPS[0]);
  g.lives = 20;
  g.counters.awakens = 2; g.counters.mythics = 1; g.counters.star3 = 1;
  g.stats.damage = { phoenix: 10, squirrel: 3 };
  let s = addTotals(defaultSave(), g, { won: true, endless: false, wave: 30 });
  s = addTotals(s, g, { won: true, endless: false, wave: 30 });
  assert.equal(s.totals.perfect, 2);
  assert.equal(s.totals.awakens, 4);
  assert.equal(s.totals.mythics, 2);
  assert.equal(s.totals.star3, 2);
  assert.deepEqual(s.totals.mythicsUsed, ['phoenix']);
  g.lives = 19;
  assert.equal(addTotals(defaultSave(), g, { won: true, endless: false, wave: 30 }).totals.perfect, 0);
});

test('업적 점수 보물상자: 100점마다 차례로 엽전', () => {
  assert.equal(nextChest(defaultSave()).ready, false);
  const s = { ...defaultSave(), achievements: { kills: 3, bosses: 3, golden: 3, waves: 1 } };
  assert.equal(achPoints(s), 100);
  const n = nextChest(s);
  assert.equal(n.ready, true);
  assert.equal(n.coins, ACH_CHESTS[0].coins);
  const r = claimChest(s);
  assert.equal(r.save.shop.coins, ACH_CHESTS[0].coins);
  assert.equal(r.save.achChest, 1);
  assert.equal(claimChest(r.save), null, '200점 상자는 아직');
});

test('예전 저장({ 옛 id: true })은 받은 단계 수로 바뀐다', () => {
  const old = { version: 1, unlocked: 2, records: {}, achievements: { kills1000: true, endless40: true, endless60: true, firstAwaken: true, dexMax: true, snowClear: true, nope: true } };
  const s = loadSave({ getItem: () => JSON.stringify(old) });
  assert.deepEqual(s.achievements, { kills: 2, endless: 3, awakens: 1, dexMax: 3, snowClear: 1 });
});

test('업적·누적 기록은 저장되고, 저장 코드로 옮기고 합칠 수 있다', () => {
  const t0 = defaultSave().totals;
  const a = { ...defaultSave(), achievements: { firstClear: 1, kills: 1 }, achChest: 1, totals: { ...t0, kills: 300, golden: 4, mythicsUsed: ['phoenix'], enemyKills: { soldier: 9 } } };
  const b = { ...defaultSave(), achievements: { perfect: 1, kills: 2 }, totals: { ...t0, kills: 900, golden: 1, mythicsUsed: ['girin', 'phoenix'], enemyKills: { soldier: 3, boss: 1 } } };
  const loaded = loadSave({ getItem: () => JSON.stringify({ ...a, achievements: { ...a.achievements, nope: 2, kills: 99 } }) });
  assert.deepEqual(loaded.achievements, { firstClear: 1, kills: 5 }, '모르는 업적은 버리고 단계 수는 줄 길이까지');
  assert.deepEqual(loaded.totals, a.totals);
  assert.equal(loaded.achChest, 1);
  assert.deepEqual(importCode(exportCode(a)).achievements, a.achievements);
  const mg = mergeSaves(a, b);
  assert.deepEqual(mg.achievements, { firstClear: 1, kills: 2, perfect: 1 });
  assert.equal(mg.achChest, 1);
  assert.equal(mg.totals.kills, 900);
  assert.deepEqual(mg.totals.enemyKills, { soldier: 9, boss: 1 });
  assert.deepEqual([...mg.totals.mythicsUsed].sort(), ['girin', 'phoenix']);
});

test('게임은 요괴 종류마다 처치 수를 센다', () => {
  assert.ok(Object.keys(MYTHICS).length === 5);
  const g = createGame(MAPS[0]);
  assert.deepEqual(g.killsBy, {});
  assert.equal(g.counters.star3, 0);
});
