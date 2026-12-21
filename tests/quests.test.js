import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, QUEST_COINS, QUEST_DIA } from '../js/data/quests.js';
import {
  questsOf, runStats, cleanQuest, mergeQuest, questInfo, addQuestRun, claimQuest, claimQuestBonus, questReadyCount,
} from '../js/core/quests.js';
import { defaultSave } from '../js/storage.js';

const D = '2026-12-21';
const all = (save) => questsOf(D).reduce((s, q) => addQuestRun(s, D, { [q.id]: q.goal }), save);

test('날마다 서로 다른 임무 3개, 같은 날은 늘 같다', () => {
  const a = questsOf(D);
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((q) => q.id)).size, 3);
  assert.deepEqual(questsOf(D), a);
  for (const q of a) assert.ok(QUESTS.find((x) => x.id === q.id && x.goal === q.goal));
  const days = new Set();
  for (let d = 1; d <= 28; d++) days.add(questsOf(`2027-02-${String(d).padStart(2, '0')}`).map((q) => q.id).join());
  assert.ok(days.size > 10, '날마다 바뀐다');
});

test('한 판 기록 뽑기', () => {
  const game = { summons: 90, counters: { kills: 600, merges: 70, mythics: 2, feeds: 9, upgrades: 3, golden: 1 }, killsBy: { boss: 2, slimeKing: 1, goblin: 50 } };
  assert.deepEqual(runStats(game, { won: true, wave: 30 }), {
    plays: 1, wins: 1, waves: 30, kills: 600, bosses: 3, golden: 1, summons: 90, merges: 70, mythics: 2, feeds: 9, upgrades: 3,
  });
  assert.equal(runStats({}, { won: false, wave: 0 }).wins, 0);
});

test('기록 정리: 엉뚱한 값은 처음 상태', () => {
  const blank = { day: null, prog: [0, 0, 0], got: 0, bonus: 0 };
  for (const raw of [null, 'x', { day: 3 }, { day: '2026/1/1' }]) assert.deepEqual(cleanQuest(raw), blank);
  assert.deepEqual(cleanQuest({ day: D, prog: [5, -1, 'a', 9], got: 99, bonus: 7 }), { day: D, prog: [5, 0, 0], got: 3, bonus: 1 });
});

test('판 기록이 쌓이고, 날이 바뀌면 새로 시작', () => {
  const q = questsOf(D)[0];
  let s = addQuestRun(defaultSave(), D, { [q.id]: 1 });
  s = addQuestRun(s, D, { [q.id]: 1 });
  assert.equal(questInfo(s, D).list[0].have, Math.min(2, q.goal));
  s = addQuestRun(s, '2026-12-22', {});
  assert.equal(s.quest.day, '2026-12-22');
  assert.deepEqual(s.quest.prog, [0, 0, 0]);
  // 지난날 기록은 오늘 화면에 안 보인다
  assert.equal(questInfo(addQuestRun(defaultSave(), D, { [q.id]: 99 }), '2026-12-23').list[0].have, 0);
});

test('임무 받기: 엽전, 한 번만', () => {
  let s = all(defaultSave());
  assert.equal(questReadyCount(s, D), 3);
  assert.equal(claimQuest(defaultSave(), D, 0), null, '못 했으면 못 받는다');
  const r = claimQuest(s, D, 1);
  assert.equal(r.coins, QUEST_COINS);
  assert.equal(r.save.shop.coins, s.shop.coins + QUEST_COINS);
  assert.equal(claimQuest(r.save, D, 1), null);
  s = r.save;
  assert.equal(questReadyCount(s, D), 2);
  assert.equal(questInfo(s, D).list[1].got, true);
});

test('셋 다 받으면 다이아 보너스, 한 번만', () => {
  let s = all(defaultSave());
  assert.equal(claimQuestBonus(s, D), null, '셋을 먼저 받아야');
  for (const i of [0, 1, 2]) s = claimQuest(s, D, i).save;
  assert.equal(questInfo(s, D).bonusReady, true);
  assert.equal(questReadyCount(s, D), 1);
  const b = claimQuestBonus(s, D);
  assert.equal(b.dia, QUEST_DIA);
  assert.equal(b.save.dia, s.dia + QUEST_DIA);
  assert.equal(claimQuestBonus(b.save, D), null);
  assert.equal(questReadyCount(b.save, D), 0);
});

test('두 기기 합치기: 같은 날은 큰 쪽, 다른 날은 늦은 날', () => {
  const a = { day: D, prog: [3, 0, 5], got: 1, bonus: 0 };
  const b = { day: D, prog: [1, 4, 5], got: 2, bonus: 0 };
  assert.deepEqual(mergeQuest(a, b), { day: D, prog: [3, 4, 5], got: 3, bonus: 0 });
  assert.deepEqual(mergeQuest(a, { ...b, day: '2026-12-22' }), { ...b, day: '2026-12-22' });
  assert.deepEqual(mergeQuest(null, null), cleanQuest(null));
});
