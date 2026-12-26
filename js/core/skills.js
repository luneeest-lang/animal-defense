import { MYTHICS } from '../data/mythics.js';
import { positionAt } from './path.js';
import { applySlow, isBoss } from './enemies.js';
import { mythicStats, hitEnemy } from './mythics.js';

// 신수 필살기(§129): 판 위 신수 종류마다 단추 하나. 게이지가 차면 눌러서 쓴다.
// 게이지는 게임 시간(초)으로 찬다. 1.5배속에서 약 40초 (화면은 배속에 맞춰 실제 초로 보여 준다)
export const SKILL_CHARGE = 78;
export const SKILL_START = 0.5; // 신수를 처음 만들면 반쯤 차 있다
// 필살기가 도는 동안 요괴는 모두 멈추고 우리 편은 계속 공격한다(§134). 그동안 화면은 배속과 상관없이
// 게임을 기본 1.5배속으로 돌린다(실제 1초 = 게임 1.95초). 아래 시간들은 모두 게임 초
export const SKILL_RATE = 1.95;
// 누른 뒤 기술이 나가기까지: 신수가 크게 등장하는 시간(실제 약 0.7초)
export const SKILL_LEAD = 1.3;

// 필살기 한 번에 보스가 잃는 체력은 많아야 이만큼. 없으면 15웨이브 보스가 벼락 한 번에 죽는다
export const SKILL_BOSS_CAP = 0.3;

// power: 신수 한 방(강화·별·카드 반영)의 몇 배인지. time: 기술이 도는 길이
// 설명 글의 초는 화면에서 실제로 흐르는 초로 바꿔 보여 준다(SKILL_RATE로 나눈다)
// floor: 보통 요괴는 적어도 최대 체력의 이만큼 잃는다(후반의 단단한 요괴에게도 쓸모 있게). 보스에게는 없다
// stun: 기절 초, weak: 그 시간 동안 받는 피해가 이만큼 는다(보스도). push: 뒤로 미는 칸, haste·hasteTime: 우리 편 공격 속도
export const SKILLS = {
  phoenix: { time: 2.4, power: 10, floor: 0.45 },
  gumiho: { time: 1.8, power: 5, floor: 0.25, stun: 6, bossStun: 2, weak: 0.5 },
  cheonma: { time: 2, power: 4, floor: 0.2, push: 5, bossPush: 2, haste: 0.5, hasteTime: 8 },
  haetae: { time: 2, power: 6, floor: 0.35, slow: 0.5, slowTime: 8 },
  girin: { time: 2.4, power: 10, floor: 0.3, bolts: 10 },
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
  const tower = casterOf(game, id);
  game.skills[id] = 0;
  game.cast = { id, t: -SKILL_LEAD, stats: mythicStats(game, tower), hits: [], pushed: [], towerId: tower.id, x: tower.col + 0.5, y: tower.row + 0.5 };
  return true;
}

// 등장이 끝나고 기술이 나가는 순간: 이때 길에 있는 요괴를 겨눈다
function launch(game, cast) {
  const { id } = cast;
  const def = SKILLS[id];
  const foes = onRoad(game);
  // 불덩이·여우불·가시는 요괴마다 조금씩 어긋나게 떨어진다
  const hits = id === 'girin'
    ? Array.from({ length: def.bolts }, (_, i) => ({ at: 0.15 + i * 0.22 }))
    : foes.map((e, i) => ({ at: 0.45 + (id === 'gumiho' ? 0.12 * (i % 6) : 0.2 * (i % 7)), enemy: e.id }));
  Object.assign(cast, { hits, pushed: foes.map((e) => e.id) });
  if (def.haste) game.haste = { rate: 1 + def.haste, until: game.time + def.time + def.hasteTime };
  game.events.push({
    type: 'skill', mythic: id, towerId: cast.towerId, x: cast.x, y: cast.y,
    spots: hits.filter((h) => h.enemy).map((h) => ({ ...positionAt(game.points, foes.find((e) => e.id === h.enemy).dist), delay: h.at })),
  });
}

function land(game, cast, hit) {
  const def = SKILLS[cast.id];
  const e = hit.enemy ? game.enemies.find((x) => x.id === hit.enemy && x.hp > 0)
    : onRoad(game).sort((a, b) => b.hp - a.hp)[0];
  if (!e) return;
  const at = positionAt(game.points, e.dist);
  game.events.push({ type: 'skillHit', mythic: cast.id, enemyId: e.id, ...at });
  const amount = Math.max(cast.stats.damage * def.power, isBoss(e.type) ? 0 : e.maxHp * def.floor);
  hitEnemy(game, e, amount, cast.stats, cast.id, { skill: true, bossCap: SKILL_BOSS_CAP / (def.bolts ?? 1) });
  if (e.hp <= 0) {
    if (cast.stats.killGold) e.bonusGold = cast.stats.killGold;
    return;
  }
  if (def.stun) e.stun = Math.max(e.stun ?? 0, isBoss(e.type) ? def.bossStun : def.stun);
  if (def.weak) e.weak = { mult: 1 + def.weak, left: def.stun };
  if (def.slow) applySlow(e, def.slow, def.slowTime);
}

// 게이지를 채우고, 돌고 있는 필살기를 dt만큼 진행한다
export function updateSkills(game, dt) {
  for (const { id } of skillList(game)) game.skills[id] = Math.min(SKILL_CHARGE, (game.skills[id] ?? 0) + dt);
  const { cast } = game;
  if (!cast) return;
  const def = SKILLS[cast.id];
  const t = Math.min(def.time, cast.t + dt);
  if (cast.t < 0 && t >= 0) launch(game, cast);
  // 회오리: 연출 내내 고르게 뒤로 민다
  if (def.push) {
    const k = Math.max(0, t - Math.max(0, cast.t)) / def.time;
    for (const e of game.enemies) {
      if (cast.pushed.includes(e.id)) e.dist = Math.max(0, e.dist - (isBoss(e.type) ? def.bossPush : def.push) * k);
    }
  }
  for (const h of cast.hits) if (h.at > cast.t && h.at <= t) land(game, cast, h);
  cast.t = t;
  if (t >= def.time) game.cast = null;
}
