import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_MEADOW } from './fixtures.js';
import { createGame, addTower, step, spawnEnemy, towerTrait } from '../js/core/game.js';
import { createEffects } from '../js/ui/effects.js';

// 특성을 더 잘 보이게(§80): 맵 위 딱지, 특성이 터질 때 표시
const oneWave = [{ number: 1, groups: [{ type: 'soldier', count: 1, interval: 1 }] }];
const always = (v) => () => v;
function setup(type, trait) {
  const g = createGame(FIXED_MEADOW, oneWave);
  g.rng = always(0.99);
  const t = addTower(g, type, 3, 1, 3);
  if (trait) g.traits[type] = trait;
  return { g, t };
}
function foe(g, dist, type = 'soldier') {
  const e = spawnEnemy(g, type, 1, dist);
  e.hp = e.maxHp = 1e6;
  return e;
}
const shootOnce = (g, t) => { t.cooldown = 0; step(g, 0.001); };

test('towerTrait: 특성을 고른 종류의 동물만 그 특성, 신화와 고르기 전은 없음', () => {
  const { g, t } = setup('squirrel', 'b');
  assert.equal(towerTrait(g, t), 'b');
  const other = addTower(g, 'penguin', 2, 1, 0);
  assert.equal(towerTrait(g, other), null);
  assert.equal(towerTrait(g, { ...t, mythic: true, type: 'phoenix' }), null);
});

test('급소가 터지면 피해 숫자 이벤트에 crit 표시', () => {
  const { g, t } = setup('squirrel', 'b');
  foe(g, 5);
  g.rng = always(0);
  shootOnce(g, t);
  assert.ok(g.events.some((e) => e.type === 'hit' && e.crit));
  g.rng = always(0.99);
  shootOnce(g, t);
  assert.ok(g.events.filter((e) => e.type === 'hit').every((e) => !e.crit));
});

test('꽁꽁 얼리기가 터지면 traitProc(freeze) 이벤트', () => {
  const { g, t } = setup('penguin', 'a');
  foe(g, 5);
  g.rng = always(0);
  shootOnce(g, t);
  assert.ok(g.events.some((e) => e.type === 'traitProc' && e.proc === 'freeze'));
});

test('전염이 옮으면 traitProc(contagion) 이벤트', () => {
  const { g, t } = setup('snake', 'b');
  const e = foe(g, 5);
  foe(g, 6);
  shootOnce(g, t);
  e.poison = { dps: 6, left: 3, by: 'snake' };
  e.hp = 0;
  step(g, 0.001);
  assert.ok(g.events.some((ev) => ev.type === 'traitProc' && ev.proc === 'contagion'));
});

test('효과: 급소 숫자는 크게, 특성 발동은 고리, 특성 고르기는 큰 문구와 반짝임', () => {
  const fx = createEffects(() => 0.5);
  fx.fromEvent({ type: 'hit', enemyId: 1, amount: 30, crit: true, x: 1, y: 1 }, 0);
  assert.ok(fx.active(0).some((f) => f.kind === 'damage' && f.crit));
  fx.fromEvent({ type: 'traitProc', proc: 'freeze', x: 1, y: 1 }, 0);
  fx.fromEvent({ type: 'traitProc', proc: 'contagion', x: 1, y: 1 }, 0);
  assert.equal(fx.active(0).filter((f) => f.kind === 'ring').length, 2);
  const fx2 = createEffects(() => 0.5);
  fx2.traitPicked([{ x: 1, y: 1 }, { x: 2, y: 2 }], '🌰 세 갈래 도토리', { x: 3, y: 5 }, 0);
  const list = fx2.active(0);
  assert.ok(list.some((f) => f.kind === 'text' && f.big && f.text.includes('세 갈래')));
  assert.equal(list.filter((f) => f.kind === 'ring').length, 2);
});
