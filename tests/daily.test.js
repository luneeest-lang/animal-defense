import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { DAILY_RULES, DAILY_RULE_IDS, DAILY_WAVES, DAILY_REWARD, DAILY_STREAK_GOAL } from '../js/data/daily.js';
import { dailyFor, createDailyGame, recordDaily, dailyStreak, dailyCoins, cleanDaily, yesterdayOf } from '../js/core/daily.js';
import {
  createGame, summonTower, sellTower, upgradeAnimal, upgradeCost, summonCost, addTower, spawnEnemy, step, CONFIG,
} from '../js/core/game.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';
import { defaultSave } from '../js/storage.js';

const withRule = (rule, date = '2026-12-15') => {
  const g = createDailyGame(date);
  g.daily.rule = rule;
  return g;
};

test('날짜마다 맵·길 모양·규칙이 정해진다. 같은 날은 늘 같고, 날이 바뀌면 달라진다', () => {
  const a = dailyFor('2026-12-15');
  assert.deepEqual(a, dailyFor('2026-12-15'));
  assert.ok(a.mapIndex >= 0 && a.mapIndex < MAPS.length);
  assert.ok(a.layout >= 0 && a.layout < MAPS[a.mapIndex].layouts.length);
  assert.ok(DAILY_RULES[a.rule]);
  const days = Array.from({ length: 30 }, (_, i) => dailyFor(`2027-01-${String(i + 1).padStart(2, '0')}`));
  assert.ok(new Set(days.map((d) => d.rule)).size >= 5, '한 달이면 여러 규칙이 나온다');
  assert.ok(new Set(days.map((d) => d.mapIndex)).size === 3, '맵도 골고루 (오늘의 도전은 처음 세 맵)');
  for (let i = 1; i < days.length; i++) assert.notEqual(days[i].rule, days[i - 1].rule, '이틀 연속 같은 규칙은 없다');
});

test('도전 판: 20웨이브, 오늘의 맵·길 모양, daily 표시', () => {
  const d = dailyFor('2026-12-15');
  const g = createDailyGame('2026-12-15');
  assert.equal(g.waves.length, DAILY_WAVES);
  assert.equal(g.map.id, MAPS[d.mapIndex].id);
  assert.equal(g.map.layout, d.layout);
  assert.deepEqual(g.daily, { date: '2026-12-15', rule: d.rule });
});

test('규칙: 펭귄 축제는 소환이 늘 펭귄', () => {
  const g = withRule('penguins');
  for (let i = 0; i < 4; i++) assert.equal(summonTower(g, () => 0).type, 'penguin');
});

test('규칙: 판매 금지, 강화 금지', () => {
  const g = withRule('noSell');
  const t = summonTower(g, () => 0);
  assert.equal(sellTower(g, t.id), 0);
  assert.ok(g.towers.includes(t));
  const u = withRule('noUpgrade');
  u.gold = 1e6;
  assert.equal(upgradeCost(u, 'squirrel'), null);
  assert.equal(upgradeAnimal(u, 'squirrel'), false);
});

test('규칙: 시작 값(생명 하나, 넉넉한 시작, 빠른 요괴)', () => {
  const day = (rule) => {
    for (let k = 1; k < 400; k++) {
      const date = `2027-${String(1 + (k % 12)).padStart(2, '0')}-${String(1 + (k % 28)).padStart(2, '0')}`;
      if (dailyFor(date).rule === rule) return createDailyGame(date);
    }
    throw new Error(rule);
  };
  assert.equal(day('fiveLives').lives, 5);
  const rich = day('rich');
  assert.equal(rich.gold, CONFIG.startGold * 3);
  assert.equal(summonCost(rich), CONFIG.summonBase);
  assert.ok(Math.abs(day('fast').mods.enemySpeed - 1.3) < 1e-9);
});

test('규칙: 강철 요괴는 체력 1.5배·보상 1.3배, 보스 두 배는 보스만 체력·보상 2배', () => {
  const plain = createDailyGame('2026-12-15');
  plain.daily.rule = 'noSell';
  const iron = withRule('iron');
  const hp = (g, type) => spawnEnemy(g, type, 1).maxHp;
  assert.ok(Math.abs(hp(iron, 'soldier') - hp(plain, 'soldier') * 1.5) < 1e-6);
  const boss = withRule('bossDouble');
  assert.ok(Math.abs(hp(boss, 'boss') - hp(plain, 'boss') * 2) < 1e-6);
  assert.ok(Math.abs(hp(boss, 'soldier') - hp(plain, 'soldier')) < 1e-6);
  // 보상: 처치하면 받는 골드
  const kill = (g, type) => {
    g.towers = [];
    const e = spawnEnemy(g, type, 1, 1);
    const before = g.gold;
    e.hp = 0;
    step(g, 0.001);
    return g.gold - before;
  };
  assert.equal(kill(iron, 'soldier'), Math.round(kill(plain, 'soldier') * 1.3));
  assert.equal(kill(boss, 'boss'), kill(plain, 'boss') * 2);
});

test('이어하기: 도전 판은 daily와 20웨이브를 그대로 되살린다', () => {
  const g = createDailyGame('2026-12-15');
  g.waveNumber = 12;
  const back = restoreGame(JSON.parse(JSON.stringify(snapshotGame(g))));
  assert.deepEqual(back.daily, g.daily);
  assert.equal(back.waves.length, DAILY_WAVES);
  assert.equal(back.map.layout, g.map.layout);
  const bad = snapshotGame(g);
  bad.daily = { date: 'x', rule: 'nope' };
  assert.equal(restoreGame(bad), null);
});

test('연속 기록: 하루 첫 성공만 보상, 어제 이어서 하면 +1, 하루 빠뜨리면 1부터', () => {
  let s = defaultSave();
  assert.deepEqual(s.daily, { last: null, streak: 0 });
  let r = recordDaily(s, '2026-12-15');
  assert.equal(r.first, true);
  assert.equal(r.streak, 1);
  s = r.save;
  r = recordDaily(s, '2026-12-15');
  assert.equal(r.first, false);
  assert.equal(r.save.daily.streak, 1);
  s = recordDaily(s, '2026-12-16').save;
  assert.equal(s.daily.streak, 2);
  assert.equal(dailyStreak(s, '2026-12-16'), 2);
  assert.equal(dailyStreak(s, '2026-12-17'), 2, '오늘 아직 안 했어도 어제 했으면 이어짐');
  assert.equal(dailyStreak(s, '2026-12-18'), 0, '하루 빠뜨리면 0');
  s = recordDaily(s, '2026-12-18').save;
  assert.equal(s.daily.streak, 1);
  assert.equal(yesterdayOf('2027-01-01'), '2026-12-31');
  assert.equal(yesterdayOf('2028-03-01'), '2028-02-29');
});

test('연속 7일마다 신화 카드 1장', () => {
  let s = defaultSave();
  let got = 0;
  for (let d = 1; d <= 14; d++) {
    const r = recordDaily(s, `2027-01-${String(d).padStart(2, '0')}`);
    s = r.save;
    if (r.mythicCard) got += 1;
    assert.equal(!!r.mythicCard, d % DAILY_STREAK_GOAL === 0);
  }
  assert.equal(got, 2);
});

test('골드: 웨이브 몫(1.5배) + 첫 성공 225 + 업적, 실패하거나 다시 깨면 웨이브 몫만', () => {
  const win = dailyCoins({ wave: 20, won: true, first: true, achievements: 1 });
  assert.deepEqual(win.lines.map((l) => l.key), ['wave', 'challenge', 'ach']);
  assert.equal(DAILY_REWARD, 225);
  assert.equal(win.total, 30 + DAILY_REWARD + 75);
  assert.equal(dailyCoins({ wave: 20, won: true, first: false, achievements: 0 }).total, 30);
  assert.equal(dailyCoins({ wave: 9, won: false, first: true, achievements: 0 }).total, 14);
});

test('저장 검사: 이상한 값은 기본값', () => {
  assert.deepEqual(cleanDaily(null), { last: null, streak: 0 });
  assert.deepEqual(cleanDaily({ last: '2026-12-15', streak: 3 }), { last: '2026-12-15', streak: 3 });
  assert.deepEqual(cleanDaily({ last: 'oops', streak: -2 }), { last: null, streak: 0 });
});

test('규칙 8개는 아이콘·이름·설명(한·영)이 있다', () => {
  assert.equal(DAILY_RULE_IDS.length, 8);
  for (const r of Object.values(DAILY_RULES)) assert.ok(r.icon && r.name && r.desc && r.en[0] && r.en[1]);
});

test('기록 옮기기: 도전 연속 기록도 코드에 담기고, 합치면 더 최근 쪽', async () => {
  const { exportCode, importCode, mergeSaves } = await import('../js/savecode.js');
  const s = { ...defaultSave(), daily: { last: '2026-12-15', streak: 4 } };
  assert.deepEqual(importCode(exportCode(s)).daily, s.daily);
  const old = { ...defaultSave(), daily: { last: '2026-12-01', streak: 9 } };
  assert.deepEqual(mergeSaves(old, s).daily, s.daily);
  assert.deepEqual(mergeSaves(s, old).daily, s.daily);
});

test('도전 규칙 아이콘은 모두 도트 아이콘이 있다', async () => {
  const { EMOJI_ICONS } = await import('../js/ui/iconText.js');
  for (const r of Object.values(DAILY_RULES)) assert.ok(EMOJI_ICONS[r.icon], r.icon);
});
