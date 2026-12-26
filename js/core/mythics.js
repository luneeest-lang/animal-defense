import { MYTHICS } from '../data/mythics.js';
import { ENEMIES } from '../data/enemies.js';
import { MAX_LEVEL } from './towers.js';
import { positionAt } from './path.js';
import { damageEnemy, applySlow, isBoss } from './enemies.js';
import { credit } from './stats.js';
import { dexDamage } from './dex.js';
import { primeSkill } from './skills.js';
import { critStats } from './crit.js';

const UPGRADE_DAMAGE = 0.2;

// §92: 신수는 재료 첫째 동물(주재료)의 골드 강화를 그대로 받는다
export const ownerOf = (mythicId) => MYTHICS[mythicId].recipe[0];
// 그 동물 강화가 주는 공격 보너스 (0.2 = +20%)
export const upgradeBonus = (game, animal) => UPGRADE_DAMAGE * (game.upgrades[animal] ?? 0);
// 판 위 신수 중 이 동물 강화를 받는 신수들
export const boostedMythics = (game, animal) => game.towers.filter((t) => t.mythic && ownerOf(t.type) === animal);

const center = (t) => ({ x: t.col + 0.5, y: t.row + 0.5 });
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

// 재료 단계: 주재료 각성, 둘째 재료 각성, 셋째 재료 성체
export const RECIPE_LEVELS = [MAX_LEVEL, MAX_LEVEL, MAX_LEVEL - 1];

// 재료 칸마다 쓸 수 있는 동물(없으면 null). main은 주재료(이 자리에 신화가 생긴다), subs는 나머지
export function findMaterials(game, id) {
  const free = game.towers.filter((t) => !t.mythic);
  const [main, ...subs] = MYTHICS[id].recipe.map((type, i) => free.find((t) => t.type === type && t.level === RECIPE_LEVELS[i]) ?? null);
  return { main, subs };
}

export function canCraft(game, id) {
  if (game.status !== 'running' || !MYTHICS[id]) return false;
  const { main, subs } = findMaterials(game, id);
  return !!main && subs.every(Boolean);
}

// 재료 셋을 써서 각성 동물 자리에 신화를 만든다
export function craftMythic(game, id) {
  if (!canCraft(game, id)) return null;
  const { main, subs } = findMaterials(game, id);
  game.towers = game.towers.filter((t) => !subs.includes(t));
  main.invested += subs.reduce((s, t) => s + t.invested, 0);
  Object.assign(main, { type: id, mythic: true, level: 0, cooldown: 0 });
  if (game.counters) {
    game.counters.mythics += 1;
    game.counters[`m_${id}`] = (game.counters[`m_${id}`] ?? 0) + 1;
  }
  primeSkill(game, id);
  game.events.push({ type: 'mythic', mythic: id, towerId: main.id, ...center(main) });
  return main;
}

// ---- 신수 먹이기(§89): 남는 정령을 신수에게 먹여 경험치를 채우고 별을 올린다 ----
// 정령 단계(아기·청년·성체·각성)별 경험치, 별 n개 → n+1개에 필요한 경험치
export const FEED_EXP = [20, 50, 120, 300];
export const STAR_EXP = [100, 200, 300];
export const MAX_STARS = STAR_EXP.length;
export const STAR_DAMAGE = 0.25; // 별마다 공격 +25%
export const FEED_SNAP = 0.9; // 놓은 자리에서 이 칸 안의 신수에게 먹인다 (합성 자석보다 좁게: 실수로 먹이지 않게)
const findTower = (game, id) => game.towers.find((t) => t.id === id);

export function canFeed(game, fromId, toId) {
  const from = findTower(game, fromId);
  const to = findTower(game, toId);
  return game.status === 'running' && !!from && !!to && !from.mythic && !!to.mythic && (to.stars ?? 0) < MAX_STARS;
}

// 먹이면 얻을 경험치와 그 뒤 별 개수 (끌 때 미리 보여 준다). 먹일 수 없으면 null
export function feedGain(game, fromId, toId) {
  if (!canFeed(game, fromId, toId)) return null;
  const from = findTower(game, fromId);
  const to = findTower(game, toId);
  const exp = FEED_EXP[from.level];
  let stars = to.stars ?? 0;
  let left = (to.exp ?? 0) + exp;
  while (stars < MAX_STARS && left >= STAR_EXP[stars]) { left -= STAR_EXP[stars]; stars += 1; }
  return { exp, stars };
}

// from 정령을 to 신수에게 먹인다. 정령은 사라지고 투자액은 신수에 더해진다(팔 때 돌려받는 몫)
export function feedMythic(game, fromId, toId) {
  const gain = feedGain(game, fromId, toId);
  if (!gain) return null;
  const from = findTower(game, fromId);
  const to = findTower(game, toId);
  const before = to.stars ?? 0;
  let stars = before;
  let exp = (to.exp ?? 0) + gain.exp;
  while (stars < MAX_STARS && exp >= STAR_EXP[stars]) {
    exp -= STAR_EXP[stars];
    stars += 1;
    if (stars >= MAX_STARS && game.counters) game.counters.star3 = (game.counters.star3 ?? 0) + 1;
    game.events.push({ type: 'mythicStar', mythic: to.type, towerId: to.id, stars, ...center(to) });
  }
  to.stars = stars;
  to.exp = stars >= MAX_STARS ? 0 : exp;
  to.invested += from.invested;
  game.towers = game.towers.filter((t) => t !== from);
  if (game.counters) game.counters.feeds = (game.counters.feeds ?? 0) + 1;
  game.events.push({ type: 'feed', towerId: to.id, exp: gain.exp, starUp: stars > before, ...center(to) });
  return { exp: gain.exp, stars };
}

// 자석 먹이기: 놓은 자리(칸 좌표) 가까이 먹일 수 있는 신수 중 가장 가까운 것
export function snapFeedTarget(game, fromId, point, radius = FEED_SNAP) {
  if (!point) return null;
  let best = null;
  let bestD = radius * radius;
  for (const t of game.towers) {
    if (!canFeed(game, fromId, t.id)) continue;
    const d = (t.col + 0.5 - point.x) ** 2 + (t.row + 0.5 - point.y) ** 2;
    if (d <= bestD) { best = t; bestD = d; }
  }
  return best;
}

// 별 3개 새 능력 (mythicStats가 능력치에 더한다)
const STAR3 = {
  phoenix: (s) => { s.burnRadius *= 2; },
  gumiho: (s) => { s.shots += 2; },
  cheonma: (s) => { s.buffRange += 1; s.buffSpeed = 1.4; },
  haetae: (s) => { s.quakeStun = 0.5; },
  girin: (s) => { s.chain = 0.5; s.chainRange = 1.5; },
};

// 주재료 동물의 강화·카드(공격력)와 공통 카드(공격 속도, 사거리, 보스 피해)를 반영한 능력치
export function mythicStats(game, tower) {
  const def = MYTHICS[tower.type];
  const owner = def.recipe[0];
  const { mods } = game;
  const stats = { ...def.base };
  // 도감 레벨은 신화 자신의 것 (주재료 동물의 도감과 따로)
  const stars = tower.stars ?? 0;
  const mult = (1 + UPGRADE_DAMAGE * game.upgrades[owner]) * mods.damage[owner] * dexDamage(game, tower.type) * (1 + STAR_DAMAGE * stars);
  if (stars >= MAX_STARS) STAR3[tower.type]?.(stats);
  stats.damage *= mult;
  if (stats.burnDps !== undefined) stats.burnDps *= mult;
  stats.cooldown /= mods.attackSpeed;
  if (stats.range) stats.range += mods.range;
  stats.bossDamage = mods.bossDamage;
  Object.assign(stats, critStats(game, tower.type));
  return stats;
}

// 천마 근처(사거리 buffRange 안)의 일반 동물이 받는 공격 속도 배율
// 별 3개 천마는 더 넓고 세다. 여러 천마가 닿으면 가장 센 것 하나만
export function cheonmaBuff(game, tower) {
  let best = 1;
  for (const t of game.towers) {
    if (t.type !== 'cheonma' || !t.mythic || t === tower) continue;
    const s = { ...MYTHICS.cheonma.base };
    if ((t.stars ?? 0) >= MAX_STARS) STAR3.cheonma(s);
    if (dist2(center(t), center(tower)) <= s.buffRange ** 2) best = Math.max(best, s.buffSpeed);
  }
  return best;
}

// 맞은 요괴마다 치명타를 굴린다(§141). 필살기는 치명타가 없다
// skill: 필살기로 맞은 피해 (화면이 큰 숫자로 그린다, §129). bossCap: 보스가 이 한 대에 잃을 수 있는 체력 비율
export function hitEnemy(game, e, amount, stats, by, { skill = false, bossCap = Infinity } = {}) {
  const bonus = isBoss(e.type) ? (stats.bossMult ?? 1) * (stats.bossDamage ?? 1) : 1;
  const crit = !skill && game.rng() < stats.critChance;
  const full = amount * bonus * (crit ? stats.critMult : 1);
  const before = e.hp;
  damageEnemy(e, isBoss(e.type) ? Math.min(full, e.maxHp * bossCap) : full, 'direct');
  credit(game, e, by, before);
  game.events.push({ type: 'hit', enemyId: e.id, amount: before - e.hp, ...(skill ? { skill } : {}), ...(crit ? { crit } : {}), ...positionAt(game.points, e.dist) });
}

// 사거리 안의 적을 길을 많이 간 순서로
function inRange(game, tower, targets, range) {
  const from = center(tower);
  return targets
    .filter((e) => e.hp > 0 && dist2(from, positionAt(game.points, e.dist)) <= range * range)
    .sort((a, b) => b.dist - a.dist);
}

// 신화 한 번 공격. 쏠 적이 없으면 false
function attack(game, tower, targets, stats) {
  const from = center(tower);
  // stars: 별 3개 신수는 공격 효과를 더 크게 그린다(§89)
  const stars = tower.stars ?? 0;
  const shot = (to, extra = {}) => game.events.push({ type: 'mythicShot', mythic: tower.type, towerId: tower.id, from, to, stars, ...extra });
  if (tower.type === 'haetae') {
    const alive = targets.filter((e) => e.hp > 0);
    if (!alive.length) return false;
    // spots: 맞은 적 자리마다 바위 가시가 솟는다(§88, 그림만)
    const spots = alive.map((e) => positionAt(game.points, e.dist));
    for (const e of alive) {
      hitEnemy(game, e, stats.damage, stats, tower.type);
      applySlow(e, stats.slowFactor, stats.slowDuration);
      // 별 3개: 바위 가시에 잠깐 멈춘다 (보스는 아니다)
      if (stats.quakeStun && e.hp > 0 && !isBoss(e.type)) e.stun = Math.max(e.stun ?? 0, stats.quakeStun);
    }
    game.events.push({ type: 'quake', towerId: tower.id, ...from, spots, stars });
    return true;
  }
  const near = inRange(game, tower, targets, stats.range);
  if (!near.length) return false;
  const first = near[0];
  const at = positionAt(game.points, first.dist);
  if (tower.type === 'phoenix') {
    hitEnemy(game, first, stats.damage, stats, tower.type);
    game.zones.push({ ...at, r: stats.burnRadius, dps: stats.burnDps, left: stats.burnTime, from: 'phoenix' });
    shot(at);
  } else if (tower.type === 'gumiho') {
    for (const e of near.slice(0, stats.shots)) {
      const p = positionAt(game.points, e.dist);
      hitEnemy(game, e, stats.damage, stats, tower.type);
      shot(p);
      // 가끔 기절: 그 자리에 stunTime초 멈춘다 (보스는 기절하지 않는다)
      if (!isBoss(e.type) && e.hp > 0 && game.rng() < stats.stunChance) {
        e.stun = Math.max(e.stun ?? 0, stats.stunTime);
        game.events.push({ type: 'stun', enemyId: e.id, ...p });
      }
    }
  } else if (tower.type === 'cheonma') {
    // 천마에서 첫 적 쪽으로 사거리 끝까지 뻗는 바람 줄기
    const len = Math.hypot(at.x - from.x, at.y - from.y) || 1;
    const dir = { x: (at.x - from.x) / len, y: (at.y - from.y) / len };
    for (const e of targets) {
      if (e.hp <= 0) continue;
      const p = positionAt(game.points, e.dist);
      const along = (p.x - from.x) * dir.x + (p.y - from.y) * dir.y;
      const side = Math.abs((p.x - from.x) * dir.y - (p.y - from.y) * dir.x);
      if (along >= 0 && along <= stats.range && side <= stats.width) hitEnemy(game, e, stats.damage, stats, tower.type);
    }
    shot({ x: from.x + dir.x * stats.range, y: from.y + dir.y * stats.range });
  } else if (tower.type === 'girin') {
    hitEnemy(game, first, stats.damage, stats, tower.type);
    if (first.hp <= 0) first.bonusGold = stats.killGold;
    shot(at);
    // 별 3개: 맞은 적 가까이의 다른 적에게 번개가 튄다 (피해 chain배)
    if (stats.chain) {
      let next = null;
      let bestD = stats.chainRange ** 2;
      for (const e of targets) {
        if (e === first || e.hp <= 0) continue;
        const d = dist2(at, positionAt(game.points, e.dist));
        if (d <= bestD) { next = e; bestD = d; }
      }
      if (next) {
        const p = positionAt(game.points, next.dist);
        hitEnemy(game, next, stats.damage * stats.chain, stats, tower.type);
        if (next.hp <= 0) next.bonusGold = stats.killGold;
        game.events.push({ type: 'mythicShot', mythic: tower.type, towerId: tower.id, from: at, to: p, stars, chain: true });
      }
    }
  }
  return true;
}

export function fireMythic(game, tower, targets, dt) {
  tower.cooldown -= dt;
  if (tower.cooldown > 0) return;
  const stats = mythicStats(game, tower);
  if (!attack(game, tower, targets, stats)) {
    tower.cooldown = 0;
    return;
  }
  tower.cooldown += stats.cooldown;
}

// 불사조의 불길: 안에 있는 적을 계속 태운다
export function updateZones(game, dt) {
  for (const z of game.zones) {
    const t = Math.min(dt, z.left);
    for (const e of game.enemies) {
      // 불길은 땅 위에만 (날아다니는 박쥐는 타지 않는다)
      if (e.hp > 0 && !ENEMIES[e.type].air && dist2(z, positionAt(game.points, e.dist)) <= z.r * z.r) {
        const before = e.hp;
        damageEnemy(e, z.dps * t, 'burn');
        credit(game, e, z.from, before);
      }
    }
    z.left -= dt;
  }
  game.zones = game.zones.filter((z) => z.left > 0);
}
