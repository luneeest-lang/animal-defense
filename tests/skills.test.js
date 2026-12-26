import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_MEADOW } from './fixtures.js';
import { createGame, addTower, emptyCells, spawnEnemy, step } from '../js/core/game.js';
import { MYTHICS } from '../js/data/mythics.js';
import { craftMythic, mythicStats } from '../js/core/mythics.js';
import { snapshotGame, restoreGame } from '../js/core/snapshot.js';
import { damageEnemy } from '../js/core/enemies.js';
import { positionAt } from '../js/core/path.js';
import { SKILLS, SKILL_CHARGE, SKILL_BOSS_CAP, SKILL_LEAD, skillList, canCast, castSkill, isCasting } from '../js/core/skills.js';

const running = () => {
  const g = createGame(FIXED_MEADOW);
  g.waveNumber = 1;
  g.clearedWave = 99;
  g.countdown = null;
  g.waves = g.waves.map((w) => ({ ...w, groups: [] }));
  return g;
};
const beast = (g, id, n = 0, stars = 0) => {
  const [c, r] = emptyCells(g)[n];
  const t = addTower(g, 'eagle', c, r, 3);
  return Object.assign(t, { type: id, level: 0, mythic: true, stars, exp: 0, cooldown: 1e9 });
};
// 기본은 쓰러지지 않는 과녁: 체력은 많지만 최대 체력은 작게 둬서 바닥 피해(floor)가 끼어들지 않는다
const foe = (g, type, dist, hp = 1e6, maxHp = hp === 1e6 ? 1e3 : hp) => {
  spawnEnemy(g, type, 1);
  const e = g.enemies[g.enemies.length - 1];
  return Object.assign(e, { dist, hp, maxHp });
};
const ready = (g, id) => { g.skills[id] = SKILL_CHARGE; };
// 필살기가 끝날 때까지 돌리며 사건을 모은다
const finish = (g) => {
  let ev = [];
  for (let i = 0; i < 100 && isCasting(g); i++) { step(g, 0.05); ev = ev.concat(g.events); }
  assert.equal(isCasting(g), false, '필살기는 끝난다');
  return ev;
};

test('필살기(§129): 신수 다섯 종류마다 하나씩 있다', () => {
  assert.deepEqual(Object.keys(SKILLS).sort(), Object.keys(MYTHICS).sort());
});

test('필살기 단추는 판에 있는 신수 종류마다 하나, 만든 순간 반쯤 차 있고 시간이 지나면 찬다', () => {
  const g = running();
  assert.deepEqual(skillList(g), []);
  const put = (type, level, n) => addTower(g, type, ...emptyCells(g)[n], level);
  put('eagle', 3, 0); put('squirrel', 3, 1); put('penguin', 2, 2);
  craftMythic(g, 'phoenix');
  assert.deepEqual(skillList(g).map((s) => [s.id, s.frac, s.ready]), [['phoenix', 0.5, false]]);
  assert.equal(skillList(g)[0].left, SKILL_CHARGE / 2);
  g.countdown = 1e9; g.waves.push(g.waves[0]);
  for (let i = 0; i < 20; i++) step(g, 1);
  assert.ok(Math.abs(skillList(g)[0].left - (SKILL_CHARGE / 2 - 20)) < 0.01);
  for (let i = 0; i < 100; i++) step(g, 1);
  assert.deepEqual([skillList(g)[0].frac, skillList(g)[0].left, skillList(g)[0].ready], [1, 0, true]);
});

test('같은 신수가 둘이어도 단추는 하나, 별이 많은 신수가 쓴다', () => {
  const g = running();
  beast(g, 'phoenix', 0, 0);
  const strong = beast(g, 'phoenix', 1, 2);
  assert.equal(skillList(g).length, 1);
  ready(g, 'phoenix');
  const e = foe(g, 'soldier', 3);
  const want = mythicStats(g, strong).damage * SKILLS.phoenix.power;
  castSkill(g, 'phoenix');
  const ev = finish(g);
  assert.equal(ev.find((x) => x.type === 'skill').towerId, strong.id);
  assert.ok(Math.abs((1e6 - e.hp) - want) < 1);
});

test('덜 찼거나, 신수가 없거나, 길에 요괴가 없으면 쓸 수 없고 게이지도 그대로다', () => {
  const g = running();
  ready(g, 'phoenix');
  foe(g, 'soldier', 3);
  assert.equal(canCast(g, 'phoenix'), false, '신수가 없다');
  beast(g, 'phoenix');
  g.skills.phoenix = SKILL_CHARGE - 1;
  assert.equal(castSkill(g, 'phoenix'), null, '덜 찼다');
  ready(g, 'phoenix');
  g.enemies = [];
  assert.equal(castSkill(g, 'phoenix'), null, '요괴가 없다');
  assert.equal(g.skills.phoenix, SKILL_CHARGE);
  foe(g, 'soldier', 3);
  g.cardChoices = ['eye', 'haste', 'heal'];
  assert.equal(canCast(g, 'phoenix'), false, '카드 고르는 중');
  g.cardChoices = null;
  assert.equal(castSkill(g, 'phoenix'), true);
  assert.equal(g.skills.phoenix, 0);
  assert.equal(canCast(g, 'phoenix'), false);
});

test('한 필살기가 도는 동안 다른 필살기는 기다린다', () => {
  const g = running();
  beast(g, 'phoenix', 0); beast(g, 'girin', 1);
  ready(g, 'phoenix'); ready(g, 'girin');
  foe(g, 'soldier', 3);
  castSkill(g, 'phoenix');
  assert.equal(castSkill(g, 'girin'), null);
  finish(g);
  assert.equal(castSkill(g, 'girin'), true);
});

test('불꽃 비: 길 위 모든 요괴(나는 요괴도)에게 한 번씩 큰 피해', () => {
  const g = running();
  const t = beast(g, 'phoenix'); ready(g, 'phoenix');
  const list = [foe(g, 'soldier', 2), foe(g, 'bat', 8), foe(g, 'tank', 14)];
  castSkill(g, 'phoenix');
  step(g, SKILL_LEAD - 0.05);
  assert.ok(list.every((e) => e.hp === 1e6), '불덩이가 떨어지기 전');
  const ev = finish(g);
  const spots = ev.find((x) => x.type === 'skill').spots;
  assert.equal(spots.length, 3);
  assert.ok(spots.every((s) => s.delay > 0 && Number.isFinite(s.x)));
  const dmg = mythicStats(g, t).damage * SKILLS.phoenix.power;
  for (const e of list) assert.ok(Math.abs((1e6 - e.hp) - dmg) < 1);
  assert.equal(ev.filter((x) => x.type === 'hit' && x.skill).length, 3);
  assert.ok(g.stats.damage.phoenix > dmg * 2.9, '피해 통계에도 들어간다');
});

test('여우불 잔치: 모두 피해를 받고 기절, 보스는 짧게', () => {
  const g = running();
  const t = beast(g, 'gumiho'); ready(g, 'gumiho');
  const a = foe(g, 'soldier', 5); const b = foe(g, 'boss', 6);
  castSkill(g, 'gumiho');
  finish(g);
  assert.ok(Math.abs((1e6 - a.hp) - mythicStats(g, t).damage * SKILLS.gumiho.power) < 1);
  assert.ok(a.stun > SKILLS.gumiho.stun - 1 && a.stun <= SKILLS.gumiho.stun);
  assert.ok(b.stun > 0 || SKILLS.gumiho.bossStun < 1);
  assert.ok(b.stun < a.stun);
});

test('단단한 요괴도 최대 체력의 일정 몫은 꼭 깎인다. 보스에게는 그 바닥이 없다 (§134)', () => {
  for (const id of ['phoenix', 'gumiho', 'cheonma', 'haetae']) {
    const g = running(); beast(g, id); ready(g, id);
    const a = foe(g, 'soldier', 5, 1e8); const b = foe(g, 'boss', 6, 1e8);
    castSkill(g, id); finish(g);
    assert.ok(Math.abs((1e8 - a.hp) / 1e8 - SKILLS[id].floor) < 1e-6, id);
    assert.ok(b.hp > 0.99e8 && b.hp < 1e8, id);
  }
});

test('여우불 잔치에 맞은 요괴는 기절한 동안 더 아프게 맞고, 끝나면 돌아온다', () => {
  const g = running();
  beast(g, 'gumiho'); ready(g, 'gumiho');
  const a = foe(g, 'soldier', 5);
  castSkill(g, 'gumiho');
  finish(g);
  const hurt = () => { const hp = a.hp; damageEnemy(a, 100, 'direct'); return hp - a.hp; };
  assert.ok(Math.abs(hurt() - 100 * (1 + SKILLS.gumiho.weak)) < 0.01);
  for (let i = 0; i <= SKILLS.gumiho.stun * 10; i++) step(g, 0.1);
  assert.ok(Math.abs(hurt() - 100) < 0.01);
});

test('시전하는 동안(§134): 요괴 쪽 시간은 멈추고 우리 편은 계속 공격한다. 기절도 줄지 않는다', () => {
  const g = running();
  beast(g, 'gumiho'); ready(g, 'gumiho');
  // 길에 붙은 정령 하나: 시전하는 동안에도 쏜다
  const a = foe(g, 'soldier', 5);
  const [x, y] = [positionAt(g.points, 5)].map((p) => [p.x, p.y])[0];
  const near = emptyCells(g).sort((p, q) => Math.hypot(p[0] + 0.5 - x, p[1] + 0.5 - y) - Math.hypot(q[0] + 0.5 - x, q[1] + 0.5 - y))[0];
  addTower(g, 'squirrel', ...near, 1);
  g.countdown = 9; g.spawnQueue = [{ at: g.time + 1, type: 'soldier', wave: 1 }];
  castSkill(g, 'gumiho');
  const ev = finish(g);
  assert.equal(a.dist, 5);
  assert.equal(g.countdown, 9);
  assert.equal(g.enemies.length, 1, '새 요괴도 나오지 않는다');
  assert.ok(ev.filter((e) => e.type === 'shot').length >= 2, '정령은 쏜다');
  assert.ok(a.stun > SKILLS.gumiho.stun - 0.1);
  step(g, 1.1);
  assert.equal(g.enemies.length, 2, '끝나면 이어서 나온다');
});

test('회오리 바람: 우리 편 공격 속도가 잠깐 빨라진다', () => {
  const shots = (cast) => {
    const g = running();
    beast(g, 'cheonma');
    foe(g, 'soldier', 5, 1e9).speedMult = 0;
    addTower(g, 'squirrel', ...emptyCells(g)[0], 1);
    g.towers[1].col = Math.floor(positionAt(g.points, 5).x); g.towers[1].row = Math.floor(positionAt(g.points, 5).y);
    if (cast) { ready(g, 'cheonma'); castSkill(g, 'cheonma'); finish(g); g.enemies[0].dist = 5; }
    let n = 0;
    for (let i = 0; i < SKILLS.cheonma.hasteTime * 20 - 2; i++) { step(g, 0.05); n += g.events.filter((e) => e.type === 'shot').length; }
    return n;
  };
  const [plain, fast] = [shots(false), shots(true)];
  assert.ok(plain > 0 && fast / plain > 1.35 && fast / plain < 1.65, `${plain} → ${fast}`);
});

test('회오리 바람: 요괴를 길 뒤로 민다. 보스는 덜, 입구 밖으로는 나가지 않는다', () => {
  const g = running();
  beast(g, 'cheonma'); ready(g, 'cheonma');
  const a = foe(g, 'soldier', 9); const b = foe(g, 'boss', 9); const c = foe(g, 'soldier', 1);
  castSkill(g, 'cheonma');
  finish(g);
  assert.ok(a.dist < 9 - SKILLS.cheonma.push + 1.5, `${a.dist}`);
  assert.ok(b.dist > a.dist && b.dist < 9);
  assert.ok(c.dist >= 0);
});

test('땅 뒤집기: 모두 피해를 받고 오래 느려진다', () => {
  const g = running();
  beast(g, 'haetae'); ready(g, 'haetae');
  const a = foe(g, 'soldier', 4); const b = foe(g, 'tank', 9);
  castSkill(g, 'haetae');
  finish(g);
  for (const e of [a, b]) {
    assert.ok(e.hp < 1e6);
    assert.ok(e.slow.left > SKILLS.haetae.slowTime - 1);
    assert.equal(e.slow.factor, SKILLS.haetae.slow);
  }
});

test('벼락 소나기: 그때그때 체력이 가장 많은 요괴에게 열 번', () => {
  const g = running();
  beast(g, 'girin'); ready(g, 'girin');
  const weak = foe(g, 'soldier', 4, 100); const strong = foe(g, 'tank', 9);
  castSkill(g, 'girin');
  const ev = finish(g);
  assert.equal(ev.filter((x) => x.type === 'skillHit').length, SKILLS.girin.bolts);
  assert.equal(weak.hp, 100);
  assert.ok(strong.hp < 1e6);
});

test('필살기 도중 신수를 팔거나 요괴가 쓰러져도 깨지지 않는다', () => {
  for (const id of Object.keys(SKILLS)) {
    const g = running();
    beast(g, id); ready(g, id);
    foe(g, 'soldier', 4, 1); foe(g, 'tank', 5, 1);
    castSkill(g, id);
    g.towers = [];
    g.enemies[0].hp = 0;
    finish(g);
  }
});

test('이어하기: 게이지가 남고, 예전 저장(게이지 없음)과 이상한 값도 열린다', () => {
  const g = createGame(FIXED_MEADOW);
  beast(g, 'phoenix');
  g.skills.phoenix = 30;
  const snap = JSON.parse(JSON.stringify(snapshotGame(g)));
  assert.equal(restoreGame(snap).skills.phoenix, 30);
  const old = { ...snap }; delete old.skills;
  assert.deepEqual(restoreGame(old).skills, {});
  assert.deepEqual(restoreGame({ ...snap, skills: { phoenix: 'x', nope: 5, girin: 1e9 } }).skills, { girin: SKILL_CHARGE });
});

test('필살기 한 번에 보스 체력은 많아야 30% 깎인다. 튼튼한 보스와 보통 요괴에게는 그대로 (§129)', () => {
  const cut = (id, type, hp) => {
    const g = running(); beast(g, id, 0, 3); const e = foe(g, type, 3, hp); ready(g, id); castSkill(g, id); finish(g);
    return 1 - Math.max(0, e.hp) / hp;
  };
  assert.equal(SKILL_BOSS_CAP, 0.3);
  for (const id of ['girin', 'phoenix', 'haetae']) {
    const weak = cut(id, 'boss', 1000);
    assert.ok(weak > 0.25 && weak <= 0.3 + 1e-6, `${id} ${weak}`);
    assert.equal(cut(id, 'tank', 1000), 1, id);
  }
  const tough = cut('girin', 'boss', 1e7);
  assert.ok(tough > 0 && tough < 0.05, `${tough}`);
});
