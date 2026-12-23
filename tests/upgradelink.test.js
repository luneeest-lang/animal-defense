// §92: 동물 강화가 신수를 세게 한다는 것을 보이게(A), 강화한 동물은 가끔 청년으로 소환(C)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/data/maps.js';
import { MYTHICS } from '../js/data/mythics.js';
import { createGame, addTower, emptyCells, summonTower, upgradeAnimal, effectiveStats, CONFIG } from '../js/core/game.js';
import { ownerOf, boostedMythics, upgradeBonus } from '../js/core/mythics.js';
import { withLayout } from '../js/core/layouts.js';
import { setLang, t } from '../js/i18n.js';

const fresh = () => {
  const g = createGame(withLayout(MAPS[1], 0));
  g.countdown = null;
  return g;
};
const mythicAt = (g, type, i) => {
  const t0 = addTower(g, MYTHICS[type].recipe[0], ...emptyCells(g)[i], 3);
  Object.assign(t0, { type, level: 0, mythic: true, stars: 0, exp: 0 });
  return t0;
};

import { TOWERS } from '../js/data/towers.js';
test('신수마다 강화를 받는 동물은 재료 첫째 동물이다', () => {
  assert.equal(ownerOf('phoenix'), 'eagle');
  assert.equal(ownerOf('haetae'), 'elephant');
  for (const id of Object.keys(MYTHICS)) assert.equal(ownerOf(id), MYTHICS[id].recipe[0]);
});

test('강화 보너스는 단계마다 20%', () => {
  const g = fresh();
  assert.equal(upgradeBonus(g, 'eagle'), 0);
  g.upgrades.eagle = 3;
  assert.equal(Math.round(upgradeBonus(g, 'eagle') * 100), 60);
});

test('판 위 신수 중 이 동물 강화를 받는 신수만 고른다', () => {
  const g = fresh();
  const p = mythicAt(g, 'phoenix', 0);
  mythicAt(g, 'haetae', 1);
  addTower(g, 'eagle', ...emptyCells(g)[0], 2);
  assert.deepEqual(boostedMythics(g, 'eagle').map((x) => x.id), [p.id]);
  assert.deepEqual(boostedMythics(g, 'squirrel'), []);
});

test('강화하면 신수 공격이 실제로 20% 오르고, 신수 위에 띄울 이벤트가 나온다', () => {
  const g = fresh();
  g.gold = 1000;
  g.countdown = 5;
  const p = mythicAt(g, 'phoenix', 0);
  const before = effectiveStats(g, p).damage;
  g.events.length = 0;
  assert.ok(upgradeAnimal(g, 'eagle'));
  assert.ok(Math.abs(effectiveStats(g, p).damage / before - 1.2) < 1e-9);
  const ev = g.events.find((e) => e.type === 'upgrade');
  assert.equal(ev.animal, 'eagle');
  assert.deepEqual(ev.boosts.map((b) => [b.mythic, b.x, b.y]), [['phoenix', p.col + 0.5, p.row + 0.5]]);
});

test('강화한 동물은 단계마다 4%로 청년이 되어 소환된다 (강화 안 했으면 늘 아기)', () => {
  assert.equal(CONFIG.upgradeYoung, 0.04);
  // 무작위: 첫 수는 자리, 둘째 수는 종류, 셋째 수가 청년 굴림
  const seq = (arr) => { let i = 0; return () => arr[i++ % arr.length]; };
  const g = fresh();
  g.gold = 1e6;
  g.countdown = 5;
  g.upgrades = Object.fromEntries(Object.keys(g.upgrades).map((k) => [k, 5]));
  const lucky = summonTower(g, seq([0, 0, 0.19]));
  assert.equal(lucky.level, 1, '20% 아래면 청년');
  assert.ok(g.events.some((e) => e.type === 'youngSummon' && e.towerId === lucky.id));
  const plain = summonTower(g, seq([0, 0, 0.21]));
  assert.equal(plain.level, 0);
  const g2 = fresh();
  g2.gold = 1e6;
  g2.countdown = 5;
  for (let i = 0; i < 20; i++) assert.equal(summonTower(g2, seq([0.3, 0.5, 0]))?.level ?? 0, 0);
});

test('정보창 효과 한 줄(§121): 신수·정령 모두 두 언어에 있고 짧다', () => {
  const n = { slowDuration: 1.5, poisonDuration: 3, burnTime: 3, stunTime: 1, stun: 12, buff: 25, killGold: 2 };
  for (const lang of ['ko', 'en']) {
    setLang(lang);
    for (const id of [...Object.keys(TOWERS), ...Object.keys(MYTHICS)]) {
      const line = t(`eff.${id}`, n);
      assert.ok(!line.startsWith('eff.') && !/undefined|NaN/.test(line), `${lang} ${id}`);
      assert.ok(line.length <= (lang === 'ko' ? 40 : 70), `${lang} ${id} ${line.length}`);
      if (lang === 'ko') assert.ok(!/요$|다$/.test(line), line);
      else assert.ok(!/[가-힣]/.test(line), line);
    }
  }
  setLang('ko');
});

test('정보창·강화 글자가 두 언어에 있다', () => {
  for (const lang of ['ko', 'en']) {
    setLang(lang);
    const line = t('info.upgradeLink', { name: 'A', level: 3, pct: 60 });
    assert.ok(line.includes('60') && !line.startsWith('info.'), lang);
    // §120: 정보창은 짧게
    assert.ok(t('info.upgradeLink', { name: lang === 'ko' ? '도토리새' : 'Stone Turtle', level: 5, pct: 100 }).length <= 40);
    assert.match(t('info.stars', { stars: 1, exp: 20, need: 100 }), /⭐☆☆ 20\/100/);
    assert.equal(t('info.stars', { stars: 3, exp: 0, need: 0 }), '⭐⭐⭐');
    assert.ok(!t('fx.upgradeBoost', { name: 'B', pct: 20 }).startsWith('fx.'));
    assert.ok(!t('fx.young').startsWith('fx.'));
    if (lang === 'en') assert.ok(!/[가-힣]/.test(line + t('fx.young')));
  }
  setLang('ko');
});
