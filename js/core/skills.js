import { MYTHICS } from '../data/mythics.js';
import { ENEMIES } from '../data/enemies.js';
import { positionAt } from './path.js';
import { applySlow, isBoss } from './enemies.js';
import { mythicStats, hitEnemy } from './mythics.js';

// 신수 필살기(§129): 판 위 신수 종류마다 단추 하나. 게이지가 차면 눌러서 쓴다.
// 게이지는 게임 시간(초)으로 찬다. 1.5배속에서 약 40초 (화면은 배속에 맞춰 실제 초로 보여 준다)
export const SKILL_CHARGE = 78;
export const SKILL_START = 0.5; // 신수를 처음 만들면 반쯤 차 있다
// 필살기가 도는 동안 화면이 게임을 이 속도로 늦춘다(배속과 상관없이). 아래 시간들은 모두 게임 초
export const SKILL_SLOWMO = 0.4;

// 필살기 한 번에 보스가 잃는 체력은 많아야 이만큼. 없으면 15웨이브 보스가 벼락 한 번에 죽는다
export const SKILL_BOSS_CAP = 0.3;

// power: 신수 한 방(강화·별·카드 반영)의 몇 배인지. time: 연출 길이
export const SKILLS = {
  phoenix: { time: 0.9, power: 4 },
  gumiho: { time: 0.6, stun: 3, bossStun: 1 },
  cheonma: { time: 0.8, push: 4, bossPush: 1.5 },
  haetae: { time: 0.8, power: 2.5, slow: 0.5, slowTime: 5 },
  girin: { time: 0.95, power: 5, bolts: 10 },
};

const casterOf = (game, id) => game.towers.filter((t) => t.mythic && t.type === id)
  .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0))[0] ?? null;
const onRoad = (game) => game.enemies.filter((e) => e.hp > 0 && e.dist < game.length);

export const isCasting = (game) => !!game.cast;

// 화면에 보일 단추들: 도감 순서. left: 남은 게임 초
export function skillList(game) {
  const have = new Set(game.towers.filter((t) => t.mythic).map((t) => t.type));
  return Object.keys(MYTHICS).filter((id) => have.has(id)).map((id) => {
    const charge = game.skills[id] ?? 0;
    return { id, frac: charge / SKILL_CHARGE, left: SKILL_CHARGE - charge, ready: charge >= SKILL_CHARGE };
  });
}

// 신수를 만들면 게이지를 반쯤 채워 준다 (이미 더 차 있으면 그대로)
export function primeSkill(game, id) {
  game.skills[id] = Math.max(game.skills[id] ?? 0, SKILL_CHARGE * SKILL_START);
}

export function canCast(game, id) {
  return game.status === 'running' && !game.cardChoices && !game.traitChoice && !game.cast
    && (game.skills[id] ?? 0) >= SKILL_CHARGE && !!casterOf(game, id) && onRoad(game).length > 0;
}

// 필살기 시작. 맞는 순간들은 updateSkills가 시간에 맞춰 처리한다
export function castSkill(game, id) {
  if (!canCast(game, id)) return null;
  const def = SKILLS[id];
  const tower = casterOf(game, id);
  const foes = onRoad(game);
  // 불덩이·여우불·가시는 요괴마다 조금씩 어긋나게 떨어진다
  const hits = id === 'girin'
    ? Array.from({ length: def.bolts }, (_, i) => ({ at: 0.08 + i * 0.08 }))
    : id === 'cheonma' ? []
      : foes.map((e, i) => ({ at: 0.16 + (id === 'gumiho' ? 0.03 * (i % 6) : 0.08 * (i % 7)), enemy: e.id }));
  game.skills[id] = 0;
  game.cast = { id, t: 0, stats: mythicStats(game, tower), hits, pushed: foes.map((e) => e.id) };
  const place = (e, delay) => positionAt(game.points, Math.min(game.length, e.dist + ENEMIES[e.type].speed * (e.stun > 0 ? 0 : 1) * delay));
  game.events.push({
    type: 'skill', mythic: id, towerId: tower.id, x: tower.col + 0.5, y: tower.row + 0.5,
    spots: hits.filter((h) => h.enemy).map((h) => ({ ...place(foes.find((e) => e.id === h.enemy), h.at), delay: h.at })),
  });
  return true;
}

function land(game, cast, hit) {
  const def = SKILLS[cast.id];
  const e = hit.enemy ? game.enemies.find((x) => x.id === hit.enemy && x.hp > 0)
    : onRoad(game).sort((a, b) => b.hp - a.hp)[0];
  if (!e) return;
  const at = positionAt(game.points, e.dist);
  game.events.push({ type: 'skillHit', mythic: cast.id, enemyId: e.id, ...at });
  if (def.power) hitEnemy(game, e, cast.stats.damage * def.power, cast.stats, cast.id, { skill: true, bossCap: SKILL_BOSS_CAP / (def.bolts ?? 1) });
  if (e.hp <= 0) {
    if (cast.stats.killGold) e.bonusGold = cast.stats.killGold;
    return;
  }
  if (def.stun) e.stun = Math.max(e.stun ?? 0, isBoss(e.type) ? def.bossStun : def.stun);
  if (def.slow) applySlow(e, def.slow, def.slowTime);
}

// 게이지를 채우고, 돌고 있는 필살기를 dt만큼 진행한다
export function updateSkills(game, dt) {
  for (const { id } of skillList(game)) game.skills[id] = Math.min(SKILL_CHARGE, (game.skills[id] ?? 0) + dt);
  const { cast } = game;
  if (!cast) return;
  const def = SKILLS[cast.id];
  const t = Math.min(def.time, cast.t + dt);
  // 회오리: 연출 내내 고르게 뒤로 민다
  if (def.push) {
    const k = (t - cast.t) / def.time;
    for (const e of game.enemies) {
      if (cast.pushed.includes(e.id)) e.dist = Math.max(0, e.dist - (isBoss(e.type) ? def.bossPush : def.push) * k);
    }
  }
  for (const h of cast.hits) if (h.at > cast.t && h.at <= t) land(game, cast, h);
  cast.t = t;
  if (t >= def.time) game.cast = null;
}
