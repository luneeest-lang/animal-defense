// §102 출석 보상: 하루 한 번, 받은 날만 한 칸씩(빠져도 처음으로 안 돌아감), 7일 한 바퀴, 누적 7·14·28일 보너스
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATT_DAYS, ATT_MILESTONES, ATT_CYCLE } from '../js/data/attendance.js';
import { defaultAtt, cleanAtt, attInfo, claimAtt, mergeAtt } from '../js/core/attendance.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { exportCode, importCode, mergeSaves } from '../js/savecode.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';

const first = () => 0;
const cards = (save, pool) => Object.entries(save.collection).filter(([id]) => pool[id]).reduce((s, [, n]) => s + n, 0);

test('표: 7일, 7일째가 가장 크고 신수 카드가 있다. 누적 보너스는 7·14·28일', () => {
  assert.equal(ATT_DAYS.length, 7);
  assert.ok(ATT_DAYS[6].mythic >= 1 && ATT_DAYS[6].coins >= Math.max(...ATT_DAYS.slice(0, 6).map((d) => d.coins ?? 0)));
  assert.deepEqual(ATT_MILESTONES.map((m) => m.day), [7, 14, 28]);
  assert.equal(ATT_CYCLE, 28);
});

test('처음: 1일째를 받을 수 있다', () => {
  const s = defaultSave();
  assert.deepEqual(s.att, defaultAtt());
  const i = attInfo(s, '2026-12-20');
  assert.equal(i.ready, true);
  assert.equal(i.dayIndex, 0);
  assert.equal(i.total, 0);
});

test('받기: 엽전·카드가 들어오고 같은 날은 다시 못 받는다', () => {
  let s = defaultSave();
  const r1 = claimAtt(s, '2026-12-20', first);
  assert.equal(r1.save.shop.coins, s.shop.coins + ATT_DAYS[0].coins);
  assert.equal(r1.save.att.total, 1);
  assert.equal(r1.save.att.last, '2026-12-20');
  assert.equal(claimAtt(r1.save, '2026-12-20', first), null);
  assert.equal(attInfo(r1.save, '2026-12-20').ready, false);
  // 2일째: 정령 카드
  const r2 = claimAtt(r1.save, '2026-12-21', first);
  assert.equal(cards(r2.save, TOWERS), ATT_DAYS[1].spirit);
  assert.equal(r2.dayIndex, 1);
});

test('빠진 날이 있어도 다음 칸으로 이어진다', () => {
  let s = claimAtt(defaultSave(), '2026-12-01', first).save;
  s = claimAtt(s, '2026-12-10', first).save;
  assert.equal(s.att.total, 2);
  assert.equal(attInfo(s, '2026-12-25').dayIndex, 2);
});

test('7일째는 신수 카드, 누적 7일 보너스도 함께, 8일째는 다시 1일째 칸', () => {
  let s = defaultSave();
  let r;
  for (let d = 1; d <= 7; d++) { r = claimAtt(s, `2026-12-0${d}`, first); s = r.save; }
  assert.equal(r.dayIndex, 6);
  assert.equal(cards(s, MYTHICS), ATT_DAYS[6].mythic);
  assert.equal(r.milestone?.day, 7);
  assert.equal(attInfo(s, '2026-12-08').dayIndex, 0);
});

test('누적 28일 다음에는 누적 막대가 새로 돈다(29일째부터 다시 7일 보너스를 향해)', () => {
  let s = defaultSave();
  const days = [];
  for (let n = 0; n < 35; n++) days.push(new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10));
  const ms = [];
  for (const d of days) { const r = claimAtt(s, d, first); s = r.save; if (r.milestone) ms.push(s.att.total); }
  assert.deepEqual(ms, [7, 14, 28, 35]);
  const i = attInfo(s, '2027-03-01');
  assert.equal(i.total, 35);
  assert.equal(i.inCycle, 7);
});

test('깨끗하게 읽기·저장 코드 옮기기·합치기', () => {
  assert.deepEqual(cleanAtt({ last: 'x', total: -3 }), defaultAtt());
  assert.deepEqual(cleanAtt({ last: '2026-12-20', total: 4 }), { last: '2026-12-20', total: 4 });
  const s = claimAtt(defaultSave(), '2026-12-20', first).save;
  assert.deepEqual(loadSave({ getItem: () => JSON.stringify(s) }).att, s.att);
  assert.deepEqual(importCode(exportCode(s)).att, s.att);
  assert.deepEqual(mergeAtt({ last: '2026-12-19', total: 9 }, { last: '2026-12-20', total: 3 }), { last: '2026-12-20', total: 9 });
  assert.deepEqual(mergeSaves(s, defaultSave()).att, s.att);
});
