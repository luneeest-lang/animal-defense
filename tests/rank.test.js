import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPEED } from '../js/core/ads.js';
import { RANK, kstDay, boardNow, boardEnd, isBoard, scoreOf, checkRun, minSeconds, tierOf, claimRank, cleanRank, mergeRank, rankMark, gameSeconds } from '../js/core/rank.js';
import { badName } from '../js/core/names.js';
import { defaultSave } from '../js/storage.js';
import { createGame } from '../js/core/game.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';
import { MAPS } from '../js/data/maps.js';

const at = (s) => Date.parse(s);
const MAX = 3.9; // 3배속으로 1초에 흐르는 게임 시간

test('기간: 오늘의 도전은 한국 날짜, 무한은 월요일부터 한 주', () => {
  assert.equal(kstDay(at('2026-12-26T14:59:00Z')), '2026-12-26');
  assert.equal(kstDay(at('2026-12-26T15:00:00Z')), '2026-12-27');
  assert.equal(boardNow('day', at('2026-12-26T15:00:00Z')), 'day:2026-12-27');
  assert.equal(boardNow('endless', at('2026-12-27T14:00:00Z')), 'endless:2026-12-21');
  assert.equal(boardNow('endless', at('2026-12-27T15:00:00Z')), 'endless:2026-12-28');
  assert.equal(boardEnd('day:2026-12-26'), at('2026-12-27T00:00:00+09:00'));
  assert.equal(boardEnd('endless:2026-12-21'), at('2026-12-28T00:00:00+09:00'));
  assert.ok(isBoard('day:2026-12-26') && isBoard('endless:2026-12-21'));
  for (const b of ['day:2026-13-99', 'endless:2026-12-22', 'x', null, "day:2026-12-26'"]) assert.equal(isBoard(b), false);
});

test('오늘의 도전 점수: 오래 버틸수록, 생명이 남을수록, 빨리 깰수록 높다', () => {
  const day = 'day:2026-12-20'; // 규칙: 판매 금지
  const win = { wave: 20, lives: 20, time: 800 };
  const s = scoreOf(day, win);
  assert.ok(s > scoreOf(day, { ...win, lives: 10 }) && s > scoreOf(day, { ...win, time: 900 }));
  assert.ok(scoreOf(day, { wave: 20, lives: 1, time: 5000 }) > scoreOf(day, { wave: 19, lives: 0, time: 100 }), '깬 판이 진 판보다 늘 높다');
  assert.equal(scoreOf(day, { wave: 0, lives: 0, time: 10 }), 0);
  assert.ok(Number.isInteger(s) && s < 3000);
});

test('무한 도전 점수: 웨이브가 높을수록, 어려운 맵일수록 높다', () => {
  const b = 'endless:2026-12-21';
  const s = MAPS.map((m) => scoreOf(b, { wave: 50, map: m.id }));
  assert.deepEqual([...s].sort((x, y) => x - y), s);
  assert.ok(scoreOf(b, { wave: 51, map: 'meadow' }) > s[0]);
});

test('말이 안 되는 점수는 거른다: 웨이브·생명·너무 짧은 시간', () => {
  const day = 'day:2026-12-20'; // 규칙: 판매 금지
  const ok = { wave: 20, lives: 20, time: 800 };
  const el = 800 / MAX;
  assert.equal(checkRun(day, ok, el), null);
  assert.equal(checkRun(day, { ...ok, wave: 21 }, el), 'wave');
  assert.equal(checkRun(day, { ...ok, wave: 3.5 }, el), 'wave');
  assert.equal(checkRun(day, { ...ok, lives: 21 }, el), 'lives');
  assert.equal(checkRun(day, { ...ok, wave: 12 }, el), 'lives', '졌으면 생명이 없다');
  assert.equal(checkRun(day, { ...ok, lives: 0 }, el), 'lives', '깼으면 생명이 있다');
  assert.equal(checkRun(day, { ...ok, time: 100 }, el), 'time', '요괴가 다 나오는 시간보다 짧다');
  assert.equal(checkRun(day, ok, 100), 'fast', '실제로 흐른 시간이 3배속보다 짧다');
  for (const bad of [NaN, Infinity, '800', null, -1]) assert.equal(checkRun(day, { ...ok, time: bad }, el), 'time');
  const e = 'endless:2026-12-21';
  assert.equal(checkRun(e, { wave: 60, lives: 0, time: 3600, map: 'forest' }, 3600 / MAX), null);
  assert.equal(checkRun(e, { wave: 60, lives: 0, time: 3600, map: 'moon' }, 3600), 'map');
  assert.equal(checkRun(e, { wave: 9999, lives: 0, time: 1e6, map: 'forest' }, 1e6), 'wave');
  assert.ok(minSeconds('meadow', 40) > minSeconds('meadow', 20));
});

test("'생명 다섯' 날에는 생명이 5개까지다", () => {
  const d = 'day:2026-12-26';
  assert.equal(checkRun(d, { wave: 20, lives: 6, time: 900 }, 900), 'lives');
  assert.equal(checkRun(d, { wave: 20, lives: 5, time: 900 }, 900), null);
});

test('보상: 1~3위 다이아 30, 상위 10% 15, 나머지 골드 50. 10명이 안 되면 모두 골드', () => {
  assert.equal(tierOf(1, 100).dia, 30);
  assert.equal(tierOf(3, 10).dia, 30);
  assert.equal(tierOf(10, 100).dia, 15);
  assert.equal(tierOf(11, 100).coins, 50);
  assert.equal(tierOf(1, 9).coins, 50);
  assert.equal(RANK.minDia, 10);
});

test('보상은 기간마다 한 번만 받고, 두 기기를 합쳐도 다시 못 받는다', () => {
  const r = { board: 'day:2026-12-26', rank: 2, total: 50 };
  const a = claimRank(defaultSave(), r);
  assert.deepEqual([a.dia, a.coins, a.save.dia], [30, 0, 30]);
  assert.equal(claimRank(a.save, r), null);
  assert.equal(claimRank(defaultSave(), { ...r, board: 'x' }), null);
  const c = claimRank(defaultSave(), { board: 'endless:2026-12-21', rank: 40, total: 50 });
  assert.equal(c.save.shop.coins, 50);
  assert.deepEqual(mergeRank(a.save.rank, c.save.rank).got.sort(), ['day:2026-12-26', 'endless:2026-12-21']);
  assert.deepEqual(cleanRank({ got: ['day:2026-12-26', 'x', 3] }), { got: ['day:2026-12-26'] });
  assert.deepEqual(cleanRank(null), { got: [] });
});

test('판의 시간과 이어하기 전 기록은 이어하기 저장에 남는다', () => {
  const g = createGame(MAPS[0]);
  g.time = 120; g.waveNumber = 7;
  assert.equal(gameSeconds(g), 120);
  rankMark(g);
  g.ticket = 'day:2026-12-20.1.a';
  g.waveNumber = 12; g.time = 200;
  rankMark(g);
  assert.deepEqual(g.rankMark, { wave: 6, time: 120 }, '처음 진 때만 남긴다');
  g.countdown = 5;
  const back = restoreGame(JSON.parse(JSON.stringify(snapshotGame(g))));
  assert.equal(gameSeconds(back), 200);
  assert.equal(back.ticket, 'day:2026-12-20.1.a');
  assert.deepEqual(back.rankMark, { wave: 6, time: 120 });
});

test('나쁜 닉네임을 거른다: 사이에 숫자·기호·빈칸을 넣어도', () => {
  for (const n of ['시발', '시1발', '시 발', 'ㅅㅂ놈', '씨.발', '병신아', '개새끼', 'FUCK you', 'f.u.c.k', 'sh1t', 'fuuuck', '운영자', '관리자1', 'Admin', 'GM', 'www.a.com', '01012345678', '카톡abc', 'ｆｕｃｋ']) assert.equal(badName(n), true, n);
});
test('멀쩡한 닉네임은 그대로 둔다', () => {
  for (const n of ['달이', '도토리왕', '시발점', '새끼곰', '보지마', '병아리', '신수단원', 'Tiger', 'grape', 'Essex', 'Dickens', 'class', 'peacock', '감자전', '밤톨이2', '1004', 'sigma', '']) assert.equal(badName(n), false, n);
});
test('가장 빠른 배속이 바뀌면 maxRate도 바뀐다', () => {
  const speed = Number(readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').match(/const GAME_SPEED = ([\d.]+);/)[1]);
  assert.ok(Math.abs(RANK.maxRate - speed * SPEED.fast) < 1e-9);
});
