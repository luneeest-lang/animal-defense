import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY_POOL, WEEK_FIXED, WEEK_POOL, DAY_CHESTS, WEEK_CHESTS, QUEST_POINT, QUEST_COUNT } from '../js/data/quests.js';
import {
  questsOf, weekQuestsOf, weekOf, runStats, cleanQuest, defaultQuest, mergeQuest, questInfo, touchVisit, addQuestRun, claimQuest, claimQuestChest, claimAllQuest, questReadyCount,
} from '../js/core/quests.js';
import { defaultSave } from '../js/storage.js';
import { keysNow } from '../js/core/wallet.js';

const D = '2026-12-21'; // 월요일
const FULL = { plays: 99, wins: 99, waves: 9999, kills: 99999, bosses: 99, golden: 99, summons: 9999, merges: 9999, mythics: 99, feeds: 99, upgrades: 99, daily: 9 };

test('날마다 임무 5개: 들어오기와 오늘의 도전은 늘 있고, 가운데 3개는 날마다 바뀐다', () => {
  const a = questsOf(D);
  assert.equal(a.length, QUEST_COUNT);
  assert.equal(new Set(a.map((q) => q.id)).size, QUEST_COUNT);
  assert.deepEqual([a[0].id, a.at(-1).id], ['visit', 'daily']);
  assert.deepEqual(questsOf(D), a);
  for (const q of a.slice(1, -1)) assert.ok(DAY_POOL.some((x) => x.id === q.id));
  const days = new Set();
  for (let d = 1; d <= 28; d++) days.add(questsOf(`2027-02-${String(d).padStart(2, '0')}`).map((q) => q.id).join());
  assert.ok(days.size > 10);
});

test('이번 주 임무 5개(§139): 2개는 늘 있고 3개는 주마다 바뀐다. 같은 주는 어느 날에 봐도 같다', () => {
  const a = weekQuestsOf(D);
  assert.equal(a.length, QUEST_COUNT);
  assert.equal(new Set(a.map((q) => q.id)).size, QUEST_COUNT);
  assert.deepEqual(a.slice(0, 2).map((q) => q.id), WEEK_FIXED.map((q) => q.id));
  for (const q of a.slice(2)) assert.ok(WEEK_POOL.some((x) => x.id === q.id) && q.fresh === true);
  assert.deepEqual(questInfo(defaultSave(), '2026-12-27', 'week').list.map((q) => q.id), a.map((q) => q.id));
  const seen = new Set(); const ids = new Set();
  for (let w = 0; w < 20; w++) {
    const l = weekQuestsOf(new Date(Date.UTC(2026, 11, 21 + w * 7)).toISOString().slice(0, 10)).map((q) => q.id);
    seen.add(l.join()); l.forEach((x) => ids.add(x));
  }
  assert.ok(seen.size > 10);
  assert.equal(ids.size, WEEK_FIXED.length + WEEK_POOL.length, '모든 임무가 언젠가 나온다');
});

test('이번 주 큰 상자(§139): 다이아 50·신수 카드 5장·열쇠 20. 열쇠는 가득이어도 더해진다', () => {
  const s = addQuestRun(defaultSave(), D, FULL);
  for (let d = 22; d <= 25; d++) Object.assign(s, touchVisit(s, `2026-12-${d}`));
  const r = claimAllQuest(s, '2026-12-25', 'week', () => 0);
  assert.equal(r.points, 100);
  assert.deepEqual([r.coins, r.dia, r.keys, Object.values(r.cards).reduce((a, b) => a + b, 0)], [500, 60, 20, 5]);
  assert.equal(keysNow(r.save).n, keysNow(s).n + 20);
  assert.equal(claimAllQuest(r.save, '2026-12-25', 'week'), null);
});

test('업데이트하기 전 이번 주 기록(§139): 들어온 날과 판 수는 남고, 바뀐 임무만 처음부터. 연 상자는 다시 안 열린다', () => {
  const old = { key: D, prog: [3, 7, 3000, 5, 1], got: 0b01101, ch: 1 };
  const w = cleanQuest({ week: old }).week;
  assert.deepEqual(w, { key: D, prog: [3, 7, 0, 0, 0], got: 1, ch: 1, v: 2 });
  assert.deepEqual(cleanQuest({ week: w }).week, w, '두 번 옮기지 않는다');
});

test('한 주는 월요일에 시작한다', () => {
  assert.equal(weekOf('2026-12-21'), '2026-12-21');
  assert.equal(weekOf('2026-12-27'), '2026-12-21');
  assert.equal(weekOf('2026-12-28'), '2026-12-28');
  assert.equal(weekOf('2027-01-01'), '2026-12-28');
});

test('한 판 기록 뽑기 (오늘의 도전 판은 daily 1)', () => {
  const game = { summons: 90, counters: { kills: 600, merges: 70, mythics: 2, feeds: 9, upgrades: 3, golden: 1 }, killsBy: { boss: 2, slimeKing: 1, goblin: 50 } };
  assert.deepEqual(runStats(game, { won: true, wave: 30, daily: true }), {
    plays: 1, wins: 1, waves: 30, kills: 600, bosses: 3, golden: 1, summons: 90, merges: 70, mythics: 2, feeds: 9, upgrades: 3, daily: 1,
  });
  assert.deepEqual([runStats({}, { won: false, wave: 0 }).wins, runStats({}, {}).daily], [0, 0]);
});

test('기록 정리: 예전 하루 3개 기록과 엉뚱한 값은 처음 상태', () => {
  for (const raw of [null, 'x', { day: 3 }, { day: D, prog: [5, 1, 2], got: 7, bonus: 1 }]) assert.deepEqual(cleanQuest(raw), defaultQuest());
  const c = cleanQuest({ day: { key: D, prog: [5, -1, 'a', 9, 1, 7], got: 99, ch: 15 }, week: { key: 'x' } });
  assert.deepEqual(c.day, { key: D, prog: [5, 0, 0, 9, 1], got: 99 & 31, ch: 7 });
  assert.equal(c.week.key, null);
});

test('들어오면 오늘 임무 하나가 되고, 이번 주 들어온 날은 하루에 한 번만 는다', () => {
  let s = touchVisit(defaultSave(), D);
  assert.equal(questInfo(s, D).list[0].done, true);
  assert.equal(touchVisit(s, D), s, '같은 날은 그대로');
  const days = (x, d) => questInfo(x, d, 'week').list.find((q) => q.id === 'days').have;
  assert.equal(days(s, D), 1);
  s = touchVisit(s, '2026-12-22');
  assert.equal(days(s, '2026-12-22'), 2);
  s = touchVisit(s, '2026-12-28');
  assert.equal(days(s, '2026-12-28'), 1, '새 주는 처음부터');
});

test('판 기록은 오늘과 이번 주에 함께 쌓이고, 날이 바뀌면 오늘만 새로', () => {
  let s = addQuestRun(defaultSave(), D, FULL);
  assert.ok(questInfo(s, D).list.every((q) => q.done));
  const wk = (x, d, id) => questInfo(x, d, 'week').list.find((q) => q.id === id).have;
  const before = wk(s, D, 'plays');
  assert.ok(before > 0);
  s = addQuestRun(s, '2026-12-22', { plays: 1 });
  assert.equal(questInfo(s, '2026-12-22').list.filter((q) => q.id !== 'plays' && q.id !== 'visit' && q.have > 0).length, 0);
  assert.equal(s.quest.week.prog[weekQuestsOf(D).findIndex((q) => q.id === 'plays')], 100);
});

test('받으면 점수, 점수가 차면 상자를 한 번만 연다', () => {
  let s = addQuestRun(defaultSave(), D, FULL);
  assert.equal(claimQuestChest(s, D, 'day', 0), null, '점수가 모자라다');
  assert.equal(questReadyCount(s, D, 'day'), 5);
  s = claimQuest(s, D, 'day', 0).save;
  assert.equal(claimQuest(s, D, 'day', 0), null);
  s = claimQuest(s, D, 'day', 1).save;
  const info = questInfo(s, D);
  assert.deepEqual([info.points, info.max], [2 * QUEST_POINT, 100]);
  assert.equal(info.chests[0].ready, true);
  const c = claimQuestChest(s, D, 'day', 0);
  assert.equal(c.coins, DAY_CHESTS[0].coins);
  assert.equal(c.save.shop.coins, s.shop.coins + DAY_CHESTS[0].coins);
  assert.equal(claimQuestChest(c.save, D, 'day', 0), null);
});

test('모두 받기: 임무와 상자를 한 번에, 더 받을 게 없으면 null', () => {
  const s = addQuestRun(defaultSave(), D, FULL);
  const r = claimAllQuest(s, D, 'day', () => 0);
  assert.equal(r.points, 100);
  assert.deepEqual([r.coins, r.dia, Object.values(r.cards).reduce((a, b) => a + b, 0)], [DAY_CHESTS[0].coins, DAY_CHESTS[2].dia, DAY_CHESTS[1].spirit]);
  assert.equal(r.save.dia, DAY_CHESTS[2].dia);
  assert.equal(claimAllQuest(r.save, D, 'day'), null);
  assert.equal(questReadyCount(r.save, D, 'day'), 0);
  // 이번 주는 따로
  assert.ok(questReadyCount(r.save, D, 'week') > 0);
  assert.ok(WEEK_CHESTS[2].dia > DAY_CHESTS[2].dia);
});

test('두 기기 합치기: 같은 날은 큰 쪽, 다른 날은 늦은 날', () => {
  const q = (key, prog, got = 0, ch = 0) => ({ key, prog, got, ch });
  const a = { day: q(D, [1, 3, 0, 5, 0], 1, 0), week: { ...q(D, [1, 0, 0, 0, 0]), v: 2 } };
  const b = { day: q(D, [1, 1, 4, 5, 0], 2, 1), week: { ...q('2026-12-28', [2, 0, 0, 0, 0]), v: 2 } };
  assert.deepEqual(mergeQuest(a, b), { day: q(D, [1, 3, 4, 5, 0], 3, 1), week: b.week });
  assert.deepEqual(mergeQuest(null, null), defaultQuest());
});
