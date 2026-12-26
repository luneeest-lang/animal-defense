import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createFirstGame, createFirstGuide, advanceFirst, guideBlocks, guideAllows, guideStage, mergeRng, luckRng, needsFirst, guidePair,
  FIRST_MYTHIC, FIRST_UPGRADE, FIRST_REWARD, FIRST_KEY, FIRST_STAGES,
} from '../js/core/first.js';
import { step, summonTower, mergeTowers, upgradeAnimal, chooseTrait, chooseCard, tryLuck, summonCost, addTower, emptyCells, canMerge } from '../js/core/game.js';
import { craftMythic, canCraft, feedMythic } from '../js/core/mythics.js';
import { castSkill } from '../js/core/skills.js';
import { bubbleTop } from '../js/ui/firstView.js';
import { defaultSave } from '../js/storage.js';
import { giveReward } from '../js/core/rewards.js';

const DT = 0.05;
const random = Math.random;
const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// 안내가 시키는 것만 하는 사람. read: 안내를 읽는 시간(초), extra: 싸우는 동안 정령도 더 부르고 합친다
function play({ read = 3, extra = false, tweak = () => {}, until = () => false } = {}) {
  const g = createFirstGame(); const tut = createFirstGuide();
  const at = {}; let real = 0; let ready = 0; let last = null; let next = 0;
  while (g.status === 'running' && real < 400 && !until(tut, g)) {
    advanceFirst(tut, g);
    if (tut.step !== last) { last = tut.step; at[last] ??= real; ready = real + read; tweak(tut, g); advanceFirst(tut, g); }
    if (g.cardChoices) { chooseCard(g, g.cardChoices[0]); at.card = real; real += read; }
    if (real >= ready) {
      const s = tut.step;
      if (s === 'summon') summonTower(g, Math.random, tut.firstType);
      else if (s === 'merge' || s === 'awaken') { const [a, b] = guidePair(tut, g); mergeTowers(g, a.id, b.id, mergeRng(tut, b)); }
      else if (s === 'trait') chooseTrait(g, 'a');
      else if (s === 'craft') craftMythic(g, FIRST_MYTHIC);
      else if (s === 'skill' || s === 'boss') castSkill(g, FIRST_MYTHIC);
      else if (s === 'upgrade') upgradeAnimal(g, FIRST_UPGRADE);
      else if (s === 'luck' && !tut.luckTower) tut.luckTower = tryLuck(g, luckRng(tut)).tower;
      else if (s === 'feed') { const [a, b] = guidePair(tut, g); feedMythic(g, a.id, b.id); }
      else if (extra && real >= next && !guideBlocks(tut)) {
        next = real + 1.5;
        if (g.traitChoice) chooseTrait(g, 'b');
        const a = g.towers.find((x) => g.towers.some((y) => canMerge(g, x.id, y.id)));
        if (a) mergeTowers(g, a.id, g.towers.find((y) => canMerge(g, a.id, y.id)).id);
        else if (g.gold >= summonCost(g)) summonTower(g);
      }
    }
    if (!guideBlocks(tut)) step(g, DT * (g.cast ? 0.4 : 1.95));
    real += DT;
  }
  return { g, tut, at, real };
}

test('첫 전투: 안내만 따라 해도 늘 이기고, 모든 것을 차례로 배우고, 느려도 3분 안에 끝난다', (t) => {
  // 판은 씨앗으로 고정한다. 무작위 15,510판을 돌리면 15판(0.1%, 안내에 없는 정령을 더 부른 판)은 생명 8 밑, 그중 3판은 진다(2026-12-26)
  t.after(() => { Math.random = random; });
  for (let i = 0; i < 60; i++) {
    Math.random = seeded(i);
    const { g, at, real } = play({ read: i % 2 ? 7 : 3, extra: i % 3 === 0 });
    assert.equal(g.status, 'won', `${i}번째 판`);
    assert.ok(g.lives >= 8, `생명 ${g.lives}`);
    assert.ok(real < 180, `${real.toFixed(0)}초`);
    const order = ['summon', 'merge', 'wave', 'fight', 'grow', 'awaken', 'trait', 'craft', 'rush', 'skill', 'cast', 'upgrade', 'luck', 'feed', 'free', 'card', 'boss'];
    const times = order.map((k) => at[k]);
    assert.ok(times.every((x) => x !== undefined), `빠진 단계: ${order.filter((k) => at[k] === undefined)}`);
    assert.deepEqual([...times].sort((a, b) => a - b), times);
    assert.ok(at.rush < 95, `첫 신수 ${at.rush}초`);
  }
});

test('첫 소환 둘은 같은 정령이고, 첫 합성은 씨앗 정령, 운 시험은 이때만 꼭 성공한다', () => {
  const { g, tut } = play({ until: (t) => t.step === 'merge' });
  assert.equal(g.towers.length, 2);
  assert.ok(canMerge(g, ...guidePair(tut, g).map((t) => t.id)));
  assert.equal(mergeRng(tut, g.towers[0])(), 0);
  tut.step = 'free';
  assert.equal(mergeRng(tut, g.towers[0]), undefined, '그 밖에는 원래대로 무작위');
  assert.equal(luckRng(tut), undefined);
  tut.step = 'luck';
  assert.equal(tryLuck(Object.assign(createFirstGame(), { gold: 999 }), luckRng(tut)).result, 'adult');
});

test('배우는 동안은 안내한 것만 누를 수 있고, 싸우는 동안은 다 누를 수 있다', () => {
  const t = createFirstGuide();
  const may = (s) => { t.step = s; return ['summon', 'wave', 'luck', `up:${FIRST_UPGRADE}`, 'up:snake', 'sell'].filter((a) => guideAllows(t, a)); };
  assert.deepEqual(may('summon'), ['summon']);
  assert.deepEqual(may('merge'), []);
  assert.deepEqual(may('wave'), ['wave']);
  assert.deepEqual(may('craft'), []);
  assert.deepEqual(may('upgrade'), [`up:${FIRST_UPGRADE}`]);
  assert.deepEqual(may('luck'), ['luck']);
  assert.deepEqual(may('grow'), ['summon'], '신수를 만들기 전에 요괴 떼를 미리 부르지 못한다');
  assert.deepEqual(may('free'), ['summon', 'wave', 'luck', `up:${FIRST_UPGRADE}`, 'up:snake']);
  assert.equal(guideAllows(null, 'sell'), true, '보통 판은 그대로');
});

test('재료가 엉뚱하게 합쳐져도 모자란 것을 다시 줘서 신수를 만들 수 있다', () => {
  // 성체 재료를 다른 성체와 합쳐 없앤 경우
  const lost = play({ until: (t) => t.step === 'rush', tweak: (t, g) => { if (t.step === 'craft') g.towers = g.towers.filter((x) => x.level < 2); } });
  assert.equal(lost.tut.step, 'rush');
  // 합칠 짝 하나가 없어진 경우
  const pair = play({ until: (t) => t.step === 'rush', tweak: (t, g) => { if (t.step === 'awaken') g.towers = g.towers.filter((x) => x !== t.pair[0]); } });
  assert.equal(pair.tut.step, 'rush');
});

test('필살기를 먼저 눌러 버리거나 골드를 다 써도 다음으로 넘어간다', () => {
  const early = play({ tweak: (t, g) => { if (t.step === 'rush') t.eager = true; if (t.eager && t.step === 'rush') { for (let i = 0; i < 100 && !g.enemies.length; i++) step(g, 0.1); castSkill(g, FIRST_MYTHIC); } } });
  assert.equal(early.g.status, 'won');
  assert.ok(early.at.upgrade !== undefined && early.at.feed !== undefined);
  const poor = play({ tweak: (t, g) => { if (t.step === 'upgrade' || t.step === 'luck') g.gold = 0; } });
  assert.ok(poor.at.feed !== undefined);
});

test('먹일 정령이 없어졌으면 다른 정령을 가리킨다', () => {
  const g = createFirstGame(); const t = createFirstGuide(); t.step = 'feed';
  const cells = emptyCells(g);
  const other = addTower(g, 'snake', ...cells[0], 0);
  const m = Object.assign(addTower(g, 'eagle', ...cells[1], 0), { type: FIRST_MYTHIC, mythic: true });
  t.luckTower = { id: 999 };
  assert.deepEqual(guidePair(t, g), [other, m]);
});

test('진행 줄: 소환 → 합치기 → 각성 → 신수 → 필살기 → 강화, 강화할 차례부터는 강화 칸', () => {
  const at = (s) => { const t = createFirstGuide(); t.step = s; return guideStage(t); };
  assert.equal(FIRST_STAGES.length, 6);
  assert.deepEqual(['summon', 'merge', 'grow', 'awaken', 'trait', 'craft', 'skill', 'cast', 'upgrade', 'luck', 'boss'].map(at), [0, 1, 2, 2, 2, 3, 4, 4, 5, 5, 5]);
});

test('처음 켠 사람에게만 나온다: 끝냈거나, 하던 기록이 있으면 안 나온다', () => {
  const store = (v) => ({ getItem: (k) => (k === FIRST_KEY ? v : null) });
  const fresh = defaultSave();
  assert.equal(needsFirst(store(null), fresh, null), true);
  assert.equal(needsFirst(store('done'), fresh, null), false);
  assert.equal(needsFirst(store(null), { ...fresh, records: { meadow: { bestWave: 3, stars: 0 } } }, null), false, '예전에 하던 사람');
  assert.equal(needsFirst(store(null), { ...fresh, xp: 10 }, null), false);
  assert.equal(needsFirst(store(null), { ...fresh, daily: { last: '2026-12-01', streak: 1 } }, null), false);
  assert.equal(needsFirst(store(null), fresh, { waveNumber: 2 }), false, '이어할 판이 있는 사람');
  assert.equal(needsFirst({ getItem() { throw new Error('x'); } }, fresh, null), true, '저장소가 막혀도 열린다');
});

test('보상: 불사조 카드 3장, 골드 100, 다이아 10', () => {
  const s = giveReward(defaultSave(), FIRST_REWARD).save;
  assert.equal(s.shop.coins, 100);
  assert.equal(s.dia, 10);
  assert.equal(s.collection[FIRST_MYTHIC], 3);
});

test('첫 전투는 이어하기·이어하기 광고·새 몬스터 안내를 쓰지 않는다', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.match(main, /function autosave\(\) \{\n[^}]*game\?\.first/);
  assert.match(main, /if \(game\.first\) finish\(\);/);
  assert.match(main, /lastIntroWave && !game\.first/);
  assert.equal(createFirstGame().first, true);
  assert.equal(canCraft(createFirstGame(), FIRST_MYTHIC), false);
});

test('말풍선: 단추 줄 바로 위, 끌 정령을 가리면 위쪽, 창이 열려 있으면 창 아래(자리가 없으면 숨김)', () => {
  const at = (o) => bubbleTop({ height: 60, screen: 800, above: 600, top: 100, ...o });
  assert.equal(at({}), 526);
  assert.equal(at({ points: [{ y: 540 }, { y: 300 }] }), 114);
  assert.equal(at({ points: [{ y: 400 }, { y: 300 }] }), 526);
  assert.equal(at({ points: [{ y: 500 }, { y: 180 }] }), 526, '위쪽이 더 가까우면 그대로');
  assert.equal(at({ below: 500 }), 514);
  assert.equal(at({ below: 760 }), null);
});
