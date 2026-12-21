// §109 업적 40줄·163단계 + 칭호: 새로 세는 기록(소환·합치기·골드·운 시험·신수별·먹이기·판 수·출석·맵별 별·오늘의 도전 등)과
// 보상(카드·엽전·다이아·칭호), 칭호 고르기, 점수 상자(엽전·다이아)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACH_LINES, ACH_CHESTS } from '../js/data/achLines.js';
import { TITLES } from '../js/data/titles.js';
import { ACHIEVEMENTS, tierCount, progressOf, addTotals, evaluate, claim, ownedTitles, setTitle, claimChest, nextChest } from '../js/core/achievements.js';
import { createGame, summonTower, mergeTowers, tryLuck } from '../js/core/game.js';
import { MAPS } from '../js/data/maps.js';
import { MYTHICS } from '../js/data/mythics.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const withTotals = (t) => ({ ...defaultSave(), totals: { ...defaultSave().totals, ...t } });
const first = () => 0;

test('업적 40줄·163단계, 줄마다 보상이 있고 칭호는 20종 이상', () => {
  assert.equal(ACHIEVEMENTS.length, 40);
  assert.equal(tierCount(), 163);
  for (const a of ACH_LINES) {
    for (const tr of a.tiers) {
      const r = tr.reward;
      assert.ok((r.common ?? 0) + (r.mythic ?? 0) + (r.coins ?? 0) + (r.dia ?? 0) > 0 || r.title, a.id);
      if (r.title) assert.ok(TITLES[r.title], `${a.id} → ${r.title}`);
    }
  }
  const fromAch = ACH_LINES.flatMap((a) => a.tiers.map((x) => x.reward.title).filter(Boolean));
  assert.ok(new Set(fromAch).size >= 20);
  assert.equal(new Set(fromAch).size, fromAch.length, '칭호는 한 곳에서만');
});

test('게임이 새로 센다: 소환·합치기·번 골드·운 시험 대박·신수별 만들기', () => {
  const g = createGame(MAPS[0]);
  g.gold = 9999;
  summonTower(g, first); summonTower(g, first);
  const [a, b] = g.towers;
  b.type = a.type; b.level = a.level;
  assert.ok(mergeTowers(g, a.id, b.id, first));
  assert.equal(g.summons, 2);
  assert.equal(g.counters.merges, 1);
  assert.ok(tryLuck(g, () => 0), '0이면 각성 대박');
  assert.equal(g.counters.luck, 1);
  // 이어하기 저장에도 남는다
  const back = restoreGame(snapshotGame(g));
  assert.equal(back.counters.merges, 1);
  assert.equal(back.counters.luck, 1);
});

test('판이 끝나면 새 누적 기록이 쌓인다', () => {
  const g = createGame(MAPS[0]);
  g.summons = 40;
  Object.assign(g.counters, { merges: 12, gold: 3000, upgrades: 5, luck: 1, skips: 4, feeds: 2, m_phoenix: 2, m_girin: 1, sells: 0 });
  g.lives = 2;
  let s = { ...defaultSave(), daily: { last: null, streak: 6 } };
  s = addTotals(s, g, { won: true, endless: false, wave: 30 });
  const t = s.totals;
  assert.deepEqual([t.summons, t.merges, t.gold, t.upgrades, t.luck, t.skips, t.feeds, t.plays], [40, 12, 3000, 5, 1, 4, 2, 1]);
  assert.deepEqual(t.made, { phoenix: 2, girin: 1 });
  assert.equal(t.lastStand, 1, '생명 3 이하로 이김');
  assert.equal(t.noSell, 1, '팔지 않고 이김');
  assert.equal(t.dailyBest, 6);
  g.counters.sells = 1; g.lives = 10;
  const s2 = addTotals(s, g, { won: true, endless: false, wave: 30, daily: true });
  assert.equal(s2.totals.noSell, 1);
  assert.equal(s2.totals.lastStand, 1);
  assert.equal(s2.totals.dailyWins, 1);
  assert.equal(s2.totals.plays, 2);
});

test('줄마다 세는 값: 출석·도감 레벨 합·맵별 별·보스 종류·오늘의 도전 연속', () => {
  assert.equal(progressOf({ ...defaultSave(), att: { last: '2026-12-01', total: 9 } }, 'attendance').have, 9);
  assert.equal(progressOf({ ...defaultSave(), dex: { squirrel: 7, phoenix: 3 } }, 'dexTotal').have, 10);
  assert.equal(progressOf({ ...defaultSave(), records: { forest: { bestWave: 30, stars: 2 } } }, 'map_forest').have, 2);
  assert.equal(progressOf(withTotals({ enemyKills: { boss: 1, lich: 2, soldier: 9 } }), 'bossTypes').have, 2);
  assert.equal(progressOf({ ...withTotals({ dailyBest: 4 }), daily: { last: null, streak: 9 } }, 'dailyBest').have, 9);
  assert.equal(progressOf(withTotals({ made: { gumiho: 12 } }), 'made_gumiho').have, 12);
  for (const id of Object.keys(MYTHICS)) assert.ok(ACHIEVEMENTS.find((a) => a.id === `made_${id}`), id);
  for (const m of MAPS) assert.ok(ACHIEVEMENTS.find((a) => a.id === `map_${m.id}`), m.id);
});

test('보상: 엽전·다이아·칭호를 받고, 칭호는 받은 뒤에 고를 수 있다', () => {
  let s = withTotals({ kills: 50000 });
  for (let i = 0; i < 4; i++) s = claim(s, 'kills', first).save;
  const coins0 = s.shop.coins; const dia0 = s.dia;
  assert.deepEqual(ownedTitles(s), []);
  assert.equal(setTitle(s, 'hunter'), null, '없는 칭호는 못 고름');
  const r = claim(s, 'kills', first);
  assert.equal(r.title, 'hunter');
  assert.ok(r.dia > 0);
  assert.equal(r.save.dia, dia0 + r.dia);
  assert.equal(r.save.shop.coins, coins0 + (r.coins ?? 0));
  assert.deepEqual(ownedTitles(r.save), ['hunter']);
  const picked = setTitle(r.save, 'hunter');
  assert.equal(picked.title, 'hunter');
  assert.equal(setTitle(picked, null).title, null, '빼기');
});

test('점수 상자: 처음 셋은 골드(§115 1.5배), 뒤로 다이아도 나온다', () => {
  assert.deepEqual(ACH_CHESTS.slice(0, 3).map((c) => [c.points, c.coins]), [[100, 75], [200, 150], [300, 300]]);
  assert.ok(ACH_CHESTS.some((c) => c.dia > 0));
  const i = ACH_CHESTS.findIndex((c) => c.dia);
  const s = { ...defaultSave(), achChest: i, achievements: Object.fromEntries(ACH_LINES.map((a) => [a.id, a.tiers.length])) };
  assert.equal(nextChest(s).dia, ACH_CHESTS[i].dia);
  assert.equal(claimChest(s).save.dia, ACH_CHESTS[i].dia);
});

test('새 기록·칭호는 저장·저장 코드·두 기기 합치기에 남는다', () => {
  const t0 = defaultSave().totals;
  const a = { ...defaultSave(), title: 'hunter', totals: { ...t0, summons: 50, made: { phoenix: 3 }, dailyBest: 2 } };
  const b = { ...defaultSave(), title: null, totals: { ...t0, summons: 80, made: { phoenix: 1, girin: 4 }, dailyBest: 7 } };
  const back = loadSave({ getItem: () => JSON.stringify(a) });
  assert.equal(back.totals.summons, 50);
  assert.deepEqual(back.totals.made, { phoenix: 3 });
  assert.equal(back.title, 'hunter');
  assert.equal(importCode(exportCode(a)).title, 'hunter');
  assert.equal(loadSave({ getItem: () => JSON.stringify({ ...a, title: 'nope' }) }).title, null);
  const m = mergeSaves(a, b);
  assert.equal(m.totals.summons, 80);
  assert.deepEqual(m.totals.made, { phoenix: 3, girin: 4 });
  assert.equal(m.totals.dailyBest, 7);
  assert.equal(m.title, 'hunter');
});

test('예전 줄의 받은 단계는 그대로 이어진다 (처치 3단계 → 새 표의 3단계)', () => {
  const s = { ...withTotals({ kills: 12000 }), achievements: { kills: 3 } };
  const p = progressOf(s, 'kills');
  assert.equal(p.tier, 3);
  assert.equal(p.tiers, 5);
  assert.equal(p.goal, 20000);
  assert.equal(evaluate(s, {}).unlocked.length, 0);
});
