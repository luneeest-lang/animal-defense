// 치명타(§141): 모두 5%·2배, 도토리새·기린은 자주(15%), 구름병아리·불사조는 세게(3배)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_MEADOW } from './fixtures.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';
import { CRIT } from '../js/data/crit.js';
import { CARD_POWER } from '../js/data/cards.js';
import { TRAIT_POWER } from '../js/data/traits.js';
import { critOf } from '../js/core/crit.js';
import { createGame, addTower, step, spawnEnemy, chooseCard, effectiveStats } from '../js/core/game.js';
import { hitEnemy, updateZones } from '../js/core/mythics.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';

const oneWave = [{ number: 1, groups: [{ type: 'soldier', count: 1, interval: 1 }] }];
const always = (v) => () => v;
function setup(type, mythic) {
  const g = createGame(FIXED_MEADOW, oneWave);
  g.rng = always(0.99);
  const t = addTower(g, TOWERS[type] ? type : 'eagle', 3, 1, 3);
  if (mythic) Object.assign(t, { type, level: 0, mythic: true, stars: 0, exp: 0 });
  return { g, t };
}
function foe(g, dist = 5, type = 'soldier') {
  const e = spawnEnemy(g, type, 1, dist);
  e.hp = e.maxHp = 1e6;
  return e;
}
const shoot = (g, t) => { t.cooldown = 0; g.events.length = 0; step(g, 0.001); };

test('기본 치명타: 모두 5%·2배, 빠른 둘은 15%, 한 방이 센 둘은 3배', () => {
  const { g } = setup('squirrel');
  const c = (type) => critOf(g, type);
  for (const id of [...Object.keys(TOWERS), ...Object.keys(MYTHICS)]) {
    assert.equal(c(id).chance, ['squirrel', 'girin'].includes(id) ? 0.15 : 0.05, id);
    assert.equal(c(id).mult, ['eagle', 'phoenix'].includes(id) ? 3 : 2, id);
  }
});

test('카드와 특성이 더해지고, 확률은 60%를 넘지 않는다', () => {
  const { g } = setup('squirrel');
  g.cardChoices = ['edge', 'deep', 'haste'];
  assert.ok(chooseCard(g, 'edge'));
  assert.ok(Math.abs(critOf(g, 'snake').chance - 0.05 - CARD_POWER.edge) < 1e-9);
  g.cardChoices = ['edge', 'deep', 'haste'];
  assert.ok(chooseCard(g, 'deep'));
  assert.equal(critOf(g, 'snake').mult, 2 + CARD_POWER.deep);
  assert.ok(Math.abs(critOf(g, 'snake').chance - 0.05 - CARD_POWER.edge - CARD_POWER.deepChance) < 1e-9);
  g.traits.squirrel = 'b';
  assert.ok(Math.abs(critOf(g, 'squirrel').chance - Math.min(CRIT.cap, 0.15 + CARD_POWER.edge + CARD_POWER.deepChance + TRAIT_POWER.critChance)) < 1e-9);
  assert.equal(critOf(g, 'squirrel').mult, 2 + CARD_POWER.deep + TRAIT_POWER.crit);
  assert.equal(critOf(g, 'girin').mult, 2 + CARD_POWER.deep, '특성은 신수에게 안 붙는다');
  g.mods.critChance = 5;
  assert.equal(critOf(g, 'squirrel').chance, CRIT.cap);
  assert.equal(CRIT.cap, 0.6);
});

test('정보 창에 쓰는 능력치에 치명타가 들어 있다', () => {
  const a = setup('eagle');
  assert.deepEqual([effectiveStats(a.g, a.t).critChance, effectiveStats(a.g, a.t).critMult], [0.05, 3]);
  const b = setup('girin', true);
  assert.deepEqual([effectiveStats(b.g, b.t).critChance, effectiveStats(b.g, b.t).critMult], [0.15, 2]);
});

test('정령: 터지면 배율만큼 세고 crit 표시, 아니면 그대로', () => {
  const { g, t } = setup('eagle');
  const e = foe(g);
  const { damage } = effectiveStats(g, t);
  shoot(g, t);
  assert.ok(Math.abs(1e6 - e.hp - damage) < 1e-6);
  assert.ok(!g.events.some((v) => v.type === 'hit' && v.crit));
  e.hp = 1e6;
  g.rng = always(0);
  shoot(g, t);
  assert.ok(Math.abs(1e6 - e.hp - damage * 3) < 1e-6);
  assert.ok(g.events.some((v) => v.type === 'hit' && v.crit));
});

test('돌거북: 범위로 맞은 요괴가 다 같이 치명타', () => {
  const { g, t } = setup('elephant');
  foe(g, 5); foe(g, 5.1);
  g.rng = always(0);
  shoot(g, t);
  assert.deepEqual(g.events.filter((v) => v.type === 'hit').map((v) => !!v.crit), [true, true]);
});

test('세 갈래 도토리: 옆으로 튄 피해는 치명타가 아니다', () => {
  const { g, t } = setup('squirrel');
  g.traits.squirrel = 'a';
  foe(g, 5); foe(g, 4.9);
  g.rng = always(0);
  shoot(g, t);
  assert.deepEqual(g.events.filter((v) => v.type === 'hit').map((v) => !!v.crit), [true, false]);
});

test('독은 치명타가 안 터진다', () => {
  const { g, t } = setup('snake');
  const e = foe(g);
  g.rng = always(0);
  shoot(g, t);
  assert.ok(Math.abs(e.poison.dps - effectiveStats(g, t).poisonDps) < 1e-9);
});

test('신수: 맞은 요괴마다 따로 굴리고, 필살기와 불길은 안 터진다', () => {
  const { g, t } = setup('phoenix', true);
  const e = foe(g);
  const { damage } = effectiveStats(g, t);
  g.rng = always(0);
  shoot(g, t);
  const hit = g.events.find((v) => v.type === 'hit');
  assert.ok(hit.crit);
  assert.ok(Math.abs(hit.amount - damage * 3) < 1e-6);
  g.events.length = 0;
  hitEnemy(g, e, 100, effectiveStats(g, t), 'phoenix', { skill: true });
  assert.ok(Math.abs(g.events[0].amount - 100) < 1e-6);
  assert.ok(!g.events[0].crit);
  const zone = g.zones[0];
  const before = e.hp;
  updateZones(g, 0.1);
  assert.ok(Math.abs(before - e.hp - zone.dps * 0.1) < 1e-6);
  const h = setup('haetae', true);
  foe(h.g, 5); foe(h.g, 9);
  let i = 0;
  h.g.rng = () => (i++ % 2 ? 0.99 : 0);
  shoot(h.g, h.t);
  assert.deepEqual(h.g.events.filter((v) => v.type === 'hit').map((v) => !!v.crit), [true, false]);
});

test('이어하기: 치명타 카드가 남고, 치명타가 없던 예전 저장도 열린다', () => {
  const g = createGame(FIXED_MEADOW);
  Object.assign(g.mods, { critChance: 0.15, critDamage: 1 });
  const snap = JSON.parse(JSON.stringify(snapshotGame(g)));
  assert.deepEqual([restoreGame(snap).mods.critChance, restoreGame(snap).mods.critDamage], [0.15, 1]);
  const old = JSON.parse(JSON.stringify(snap));
  delete old.mods.critChance; delete old.mods.critDamage;
  assert.deepEqual([restoreGame(old).mods.critChance, restoreGame(old).mods.critDamage], [0, 0]);
  snap.mods.critChance = 'x';
  assert.equal(restoreGame(snap), null);
});
