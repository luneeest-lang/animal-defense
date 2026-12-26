// 데미지 숫자(§141): 마른 붓 숫자의 종류·튀어나옴·자리
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { damageTier, popScale, pickSpot, isTight, DAMAGE_LOOK } from '../js/ui/damage.js';
import { createEffects } from '../js/ui/effects.js';

test('숫자 종류: 필살기, 치명타, 독, 큰 피해(1,000), 중간(300), 작은 피해', () => {
  assert.equal(damageTier({ sum: 5000, skill: true }), 'skill');
  assert.equal(damageTier({ sum: 1200, crit: true }), 'crit');
  assert.equal(damageTier({ sum: 60, crit: true }), 'critSmall', '약한 치명타는 화면을 덜 가린다');
  assert.equal(damageTier({ sum: 1200, poison: true }), 'poison');
  assert.equal(damageTier({ sum: 1000 }), 'heavy');
  assert.equal(damageTier({ sum: 300 }), 'mid');
  assert.equal(damageTier({ sum: 299 }), 'small');
});

test('붉은 숫자는 치명타뿐', () => {
  const red = (hex) => { const [r, g] = [1, 3].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r > 200 && g < 100; };
  for (const [id, look] of Object.entries(DAMAGE_LOOK)) assert.equal(red(look.fill[1]), id.startsWith('crit'), id);
});

test('크게 나타나 내려앉고, 끝에는 꼭 제 크기', () => {
  assert.ok(popScale(0, true) > 1.4);
  assert.ok(popScale(0, false) < popScale(0, true));
  assert.ok(popScale(110, true) < 1);
  for (const a of [200, 500, 5000]) assert.equal(popScale(a, true), 1);
});

test('옆에 다른 숫자가 있으면 덜 튄다', () => {
  const f = { x: 3, y: 3 };
  assert.equal(isTight(f, [f, { x: 7, y: 3 }, { x: 3, y: 6 }]), false);
  assert.equal(isTight(f, [f, { x: 4, y: 4 }]), true);
});

test('자리: 비어 있으면 제자리, 겹치면 위아래 빈 곳, 화면 밖으로는 안 나가고, 없으면 null', () => {
  const box = { top: 0, bottom: 300 };
  assert.equal(pickSpot(100, 150, 40, 20, [], box), 150);
  const one = [{ x: 100, y: 150, half: 40, size: 20 }];
  const y = pickSpot(100, 150, 40, 20, one, box);
  assert.ok(Math.abs(y - 150) >= 20);
  assert.equal(pickSpot(200, 150, 40, 20, one, box), 150, '옆으로 떨어져 있으면 그대로');
  const high = pickSpot(100, 12, 40, 20, [{ x: 100, y: 12, half: 40, size: 20 }], box);
  assert.ok(high > 12, '맨 위에서는 아래로 비킨다');
  const full = Array.from({ length: 40 }, (_, i) => ({ x: 100, y: i * 10, half: 40, size: 20 }));
  assert.equal(pickSpot(100, 150, 40, 20, full, box), null);
});

test('치명타는 다른 피해와 합치지 않고 따로 뜬다. 잇달아 터지면 새 치명타가 대신한다', () => {
  const fx = createEffects(() => 0.5);
  const dmg = (now) => fx.active(now).filter((f) => f.kind === 'damage').map((f) => [f.text, !!f.crit]);
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 100, x: 2, y: 2 }, 0);
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 900, crit: true, x: 2, y: 2 }, 50);
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 40, x: 2, y: 2 }, 100);
  assert.deepEqual(dmg(100), [['140', false], ['900!', true]]);
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 700, crit: true, x: 2, y: 2 }, 200);
  assert.deepEqual(dmg(200), [['140', false], ['700!', true]]);
});

test('모은 숫자는 새로 맞을 때 가끔 다시 튄다(너무 잦지 않게)', () => {
  const fx = createEffects(() => 0.5);
  const pop = () => fx.active(400).find((f) => f.kind === 'damage').pop;
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 100, x: 2, y: 2 }, 0);
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 100, x: 2, y: 2 }, 80);
  assert.equal(pop(), 0);
  fx.fromEvent({ type: 'hit', enemyId: 3, amount: 100, x: 2, y: 2 }, 300);
  assert.equal(pop(), 300);
});
