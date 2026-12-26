import { waypointPoints, pathLength, positionAt, canBuild, pathCells } from './path.js';
import { ENEMIES, CHILL_RATE } from '../data/enemies.js';
import { createEnemy, stepEnemy, damageEnemy, applySlow, applyPoison, isBoss } from './enemies.js';
import { TOWERS, MAX_LEVEL, towerStats, findTarget, fire } from './towers.js';
import { TRAIT_POWER, isTraitKey } from '../data/traits.js';
import { ruleOf } from '../data/daily.js';
import { mythicStats, fireMythic, updateZones, cheonmaBuff, boostedMythics } from './mythics.js';
import { updateSkills, isCasting } from './skills.js';
import { emptyStats, credit, creditKill } from './stats.js';
import { dexDamage } from './dex.js';
import {
  rollSchedule, onWaveStart, onWaveClear, updateMission, goldenReward,
} from './missions.js';
import { buildWaves, waveAt, spawnSchedule, isBossWave, BOSS_INTRO, WAVE_COUNT } from './waves.js';
import { CARDS, CARD_POWER, drawCards } from '../data/cards.js';
import { critStats } from './crit.js';

export const CONFIG = {
  startLives: 20,
  startGold: 250,
  sellRate: 0.7,
  summonBase: 50,
  summonStep: 5, // 5웨이브마다 오르는 소환 비용
  summonStepWaves: 5,
  firstCountdown: 10,
  waveGap: 10,
  waveClearBonus: 10, // 웨이브의 적을 모두 처리하면 받는 골드
  upgradeCosts: [80, 120, 160, 200, 240], // 동물별 강화 Lv.1~5 비용
  maxSubstep: 0.05,
  // 운 시험(§81): 소환 비용의 2배를 걸고 각성 10%, 성체 30%, 나머지는 꽝
  luckMult: 2,
  luckAwaken: 0.1,
  luckAdult: 0.3,
  // §92: 강화한 동물은 강화 단계마다 이 확률로 청년이 되어 소환된다 (Lv.5면 20%)
  upgradeYoung: 0.04,
};

// dex: 도감 레벨 { 동물·신화 id: 레벨 } (core/dex.js). 레벨당 그 동물의 피해 +3%
export function createGame(map, waves = buildWaves(map), { endless = false, dex = {} } = {}) {
  const points = waypointPoints(map);
  return {
    map,
    dex: { ...dex },
    endless, // 무한 모드: 40웨이브 뒤로도 끝없이 이어진다(웨이브 목록을 늘 다음 웨이브까지 늘려 둔다)
    points,
    length: pathLength(points),
    waves,
    gold: CONFIG.startGold,
    lives: CONFIG.startLives,
    waveNumber: 0,
    countdown: CONFIG.firstCountdown,
    spawnQueue: [],
    enemies: [],
    towers: [],
    events: [],
    status: 'running',
    time: 0,
    nextId: 1,
    summons: 0,
    upgrades: Object.fromEntries(Object.keys(TOWERS).map((id) => [id, 0])), // 동물별 강화 레벨
    clearedWave: 0, // 보너스를 이미 준 마지막 웨이브 번호
    bossWarning: 0,
    bossWarningType: null, // 경고 중인 보스 종류 (경고 문구용)
    rng: Math.random, // 카드 뽑기·행운의 소환에 쓰는 무작위 (테스트에서 바꿔 끼운다)
    cardChoices: null, // 웨이브를 끝내고 고를 카드 id 3개. 고르는 동안 게임이 멈춘다
    cardsTaken: [],
    traits: {}, // 동물 종류별로 고른 특성 { squirrel: 'a' } (data/traits.js)
    traitChoice: null, // 지금 특성을 고르는 동물 종류. 고르는 동안 게임이 멈춘다
    traitQueue: [], // 잇달아 각성해 다음에 고를 동물 종류
    skills: {}, // 신수 필살기 게이지 { 신수 id: 찬 게임 초 } (core/skills.js)
    cast: null, // 지금 도는 필살기
    zones: [], // 불사조가 남긴 불길 { x, y, r, dps, left }
    // 판마다 무작위로 정하는 황금 몬스터·미션 웨이브 (core/missions.js). 테스트용 짧은 웨이브 목록에는 없다
    schedule: waves.length === WAVE_COUNT ? rollSchedule(Math.random, waves) : { golden: [], missions: [] },
    mission: null, // 진행 중인 미션
    lastMission: null,
    waveLeaked: false, // 이번 웨이브에 생명을 잃었는지 (무손실 미션)
    // 미션 진행을 세는 카운터
    // §109: 합치기·번 골드·운 시험 대박·팔기·먹이기·신수별 만들기(m_신수)도 센다 (이어하기 저장 때문에 모두 정수 한 칸)
    counters: { kills: 0, golden: 0, skips: 0, upgrades: 0, awakens: 0, mythics: 0, star3: 0, merges: 0, gold: 0, luck: 0, sells: 0, feeds: 0, m_phoenix: 0, m_gumiho: 0, m_cheonma: 0, m_haetae: 0, m_girin: 0,
      // §110 정령 단계 칸: 처음 만든 단계 비트(아기 1·청년 2·성체 4·각성 8)
      ...Object.fromEntries(Object.keys(TOWERS).map((id) => [`s_${id}`, 0])) },
    killsBy: {}, // §98 요괴 도감: 종류마다 처치 수
    // 결과 화면 통계 (core/stats.js). playTime은 화면(main.js)이 실제 흐른 시간으로 센다
    stats: emptyStats(),
    // 카드로 얻은 효과
    mods: {
      damage: Object.fromEntries(Object.keys(TOWERS).map((id) => [id, 1])),
      attackSpeed: 1, range: 0, bounty: 0, enemySpeed: 1, bossDamage: 1, critChance: 0, critDamage: 0,
    }, // 보스 경고 연출이 남은 시간(초). 0이면 경고 없음
  };
}

const occupiedCells = (game) => new Set(game.towers.map((t) => `${t.col},${t.row}`));
const findTower = (game, id) => game.towers.find((t) => t.id === id);

// 소환 비용은 소환 횟수와 상관없이 웨이브 구간으로 정한다: 1~5웨이브 50, 6~10 55, 11~15 60
export function summonCost(game) {
  const tier = Math.floor(Math.max(0, game.waveNumber - 1) / CONFIG.summonStepWaves);
  return (CONFIG.summonBase + CONFIG.summonStep * tier) * (ruleOf(game).summonCostMult ?? 1);
}

// 길 바로 옆(대각선 포함 1칸)인 칸. 소환된 타워가 사거리 밖에서 놀지 않게 이 칸들에만 소환한다.
function nearPath(map, col, row, path) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) if (path.has(`${col + dc},${row + dr}`)) return true;
  }
  return false;
}

// 소환할 수 있는 빈 칸 [col, row] 목록 (위에서 아래, 왼쪽에서 오른쪽 순서)
export function emptyCells(game) {
  const occupied = occupiedCells(game);
  const path = pathCells(game.map);
  const cells = [];
  for (let r = 0; r < game.map.rows; r++) {
    for (let c = 0; c < game.map.cols; c++) {
      // 높은 단이 있는 맵은 단 위 칸이 곧 자리라 길 옆 규칙을 쓰지 않는다
      if (canBuild(game.map, c, r, occupied) && (game.map.blocks || nearPath(game.map, c, r, path))) cells.push([c, r]);
    }
  }
  return cells;
}

// 비용 없이 타워를 놓는다. 소환과 테스트에서 쓴다.
export function addTower(game, typeId, col, row, level = 0) {
  if (!TOWERS[typeId] || !canBuild(game.map, col, row, occupiedCells(game))) return null;
  const tower = { id: game.nextId++, type: typeId, col, row, level, cooldown: 0, invested: 0 };
  game.towers.push(tower);
  markStage(game, tower);
  return tower;
}

// 정령 단계 칸(§110): 이 판에서 만든 정령 단계를 비트로 모은다
export function markStage(game, tower) {
  const k = `s_${tower.type}`;
  if (!tower.mythic && game.counters && k in game.counters) game.counters[k] |= 1 << tower.level;
}

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

// 강화와 카드 효과가 반영된 실제 능력치
export function effectiveStats(game, tower) {
  if (tower.mythic) return mythicStats(game, tower);
  const stats = towerStats(tower.type, tower.level, game.upgrades[tower.type]);
  const { mods } = game;
  const dex = dexDamage(game, tower.type);
  stats.damage *= mods.damage[tower.type] * dex;
  if (stats.poisonDps !== undefined) stats.poisonDps *= mods.damage[tower.type] * dex;
  stats.cooldown /= mods.attackSpeed * cheonmaBuff(game, tower);
  stats.range += mods.range;
  stats.bossDamage = mods.bossDamage;
  Object.assign(stats, critStats(game, tower.type));
  const trait = game.traits[tower.type];
  if (tower.type === 'elephant' && trait === 'a') stats.splash *= 1 + TRAIT_POWER.quake;
  if (tower.type === 'eagle' && trait === 'a') stats.bossMult *= 1 + TRAIT_POWER.kingHunt;
  return stats;
}

// 고른 카드의 효과를 적용한다. 지금 나와 있는 카드 중 하나여야 한다.
export function chooseCard(game, cardId) {
  if (!game.cardChoices || !game.cardChoices.includes(cardId) || !CARDS[cardId]) return false;
  const { mods } = game;
  const P = CARD_POWER;
  if (cardId.startsWith('train:')) mods.damage[cardId.slice(6)] += P.train;
  else if (cardId === 'haste') mods.attackSpeed += P.haste;
  else if (cardId === 'eye') mods.range += P.eye;
  else if (cardId === 'treasure') game.gold += P.treasure;
  else if (cardId === 'heal') addLives(game, P.heal);
  else if (cardId === 'lucky') for (let i = 0; i < P.lucky; i++) placeRandom(game, game.rng);
  else if (cardId === 'bounty') mods.bounty += P.bounty;
  else if (cardId === 'frost') mods.enemySpeed *= P.frost;
  else if (cardId === 'hunter') mods.bossDamage += P.hunter;
  else if (cardId === 'edge') mods.critChance += P.edge;
  else if (cardId === 'deep') {
    mods.critDamage += P.deep;
    mods.critChance += P.deepChance;
  }
  game.cardsTaken.push(cardId);
  game.cardChoices = null;
  return true;
}

// 무작위 동물을 무작위 빈 칸에 아기로 놓는다 (비용 없음). 칸이 없으면 null
// 미션 보상의 무료 소환에도 쓴다
export const placeFree = (game, rng) => placeRandom(game, rng);

// 종류도 자리도 무작위(빈칸 전체). type: 정해진 종류로 소환할 때(튜토리얼의 두 번째 소환)는 합칠 짝 옆에 놓는다.
// 평소에도 짝 옆에 모으면 세로 단에서 한 줄이 한 종류로 채워져 "1열은 다람쥐만 나온다"처럼 보였다(§69)
function placeRandom(game, rng, type = null, forced = type !== null && type !== undefined) {
  type ??= pick(Object.keys(TOWERS), rng);
  const cells = emptyCells(game);
  if (cells.length === 0) return null;
  const [col, row] = pick(forced ? nearMates(game, type, cells) : cells, rng);
  return addTower(game, type, col, row);
}

// 같은 종류의 아기 동물(합칠 짝)이 있으면 그 가장 가까운 빈칸들만 후보로 남긴다(§58, 지금은 튜토리얼만). 짝이 없으면 모든 빈칸
function nearMates(game, type, cells) {
  const mates = game.towers.filter((t) => t.type === type && t.level === 0 && !t.mythic);
  if (mates.length === 0) return cells;
  const d = ([c, r]) => Math.min(...mates.map((m) => Math.max(Math.abs(m.col - c), Math.abs(m.row - r))));
  const best = Math.min(...cells.map(d));
  return cells.filter((cell) => d(cell) === best);
}

// 무작위 동물을 무작위 빈 칸에 아기 단계로 소환한다.
// 생명을 얻는다(카드·미션 보상). 처음 생명(20)까지만 차고 넘치는 만큼은 사라진다
export function addLives(game, n) {
  game.lives = Math.max(game.lives, Math.min(CONFIG.startLives, game.lives + n));
}

export function summonTower(game, rng = Math.random, type = undefined) {
  const cost = summonCost(game);
  if (game.status !== 'running' || cost > game.gold) return null;
  // 오늘의 도전 '펭귄 축제'는 늘 펭귄(자리는 평소처럼 무작위)
  const ruled = type === undefined ? ruleOf(game).summonType : undefined;
  const tower = ruled ? placeRandom(game, rng, ruled, false) : placeRandom(game, rng, type);
  if (!tower) return null;
  tower.invested = cost;
  game.gold -= cost;
  game.summons += 1;
  // 강화한 동물은 가끔 청년으로 나온다(§92). 강화 안 한 동물은 무작위를 더 쓰지 않는다
  const up = game.upgrades[tower.type] ?? 0;
  if (up > 0 && rng() < CONFIG.upgradeYoung * up) {
    tower.level = 1;
    markStage(game, tower);
    game.events.push({ type: 'youngSummon', towerId: tower.id, animal: tower.type, x: tower.col + 0.5, y: tower.row + 0.5 });
  }
  return tower;
}

// 운 시험에 거는 골드
export const luckCost = (game) => summonCost(game) * CONFIG.luckMult;

// 운 시험: 골드를 걸고 성체·각성 동물을 노린다. 할 수 없으면 null, 하면 { result: 'awaken'|'adult'|'miss', tower, cost }
export function tryLuck(game, rng = Math.random) {
  const cost = luckCost(game);
  if (game.status !== 'running' || isPicking(game) || cost > game.gold || emptyCells(game).length === 0) return null;
  game.gold -= cost;
  const r = rng();
  const level = r < CONFIG.luckAwaken ? MAX_LEVEL : r < CONFIG.luckAwaken + CONFIG.luckAdult ? MAX_LEVEL - 1 : null;
  if (level === null) return { result: 'miss', tower: null, cost };
  const tower = placeRandom(game, rng, null, false);
  tower.level = level;
  tower.invested = cost;
  markStage(game, tower);
  if (level === MAX_LEVEL) {
    game.counters.awakens += 1;
    game.counters.luck += 1;
    askTrait(game, tower.type);
  }
  return { result: level === MAX_LEVEL ? 'awaken' : 'adult', tower, cost };
}

export function canMerge(game, fromId, toId) {
  const from = findTower(game, fromId);
  const to = findTower(game, toId);
  return game.status === 'running' && !!from && !!to && from !== to
    && !from.mythic && !to.mythic && from.type === to.type && from.level === to.level && to.level < MAX_LEVEL;
}

// 자석 합성: 끌던 동물을 놓은 자리(맵 좌표, 칸 단위)에서 SNAP_RADIUS칸 안에 있는 합칠 수 있는 짝 중 가장 가까운 것.
// 놓은 칸이 한 칸쯤 빗나가도 합쳐지게 한다. 없으면 null
export const SNAP_RADIUS = 1.5;
export function snapMergeTarget(game, fromId, point, radius = SNAP_RADIUS) {
  if (!point) return null;
  let best = null;
  let bestD = radius * radius;
  for (const t of game.towers) {
    if (!canMerge(game, fromId, t.id)) continue;
    const d = (t.col + 0.5 - point.x) ** 2 + (t.row + 0.5 - point.y) ** 2;
    if (d <= bestD) { best = t; bestD = d; }
  }
  return best;
}

// 그 종류가 처음 각성하면 특성을 묻는다. 이미 고르는 중이면 차례를 기다린다
function askTrait(game, type) {
  if (game.traits[type] || game.traitChoice === type || game.traitQueue.includes(type)) return;
  if (game.traitChoice) game.traitQueue.push(type);
  else game.traitChoice = type;
}

// 지금 묻는 동물 종류의 특성을 고른다 (key: 'a' 또는 'b')
export function chooseTrait(game, key) {
  const type = game.traitChoice;
  if (!type || !isTraitKey(type, key)) return false;
  game.traits[type] = key;
  game.traitChoice = game.traitQueue.shift() ?? null;
  return true;
}

// 이 동물에 붙은 특성 키('a'·'b'). 신화나 아직 고르지 않은 종류는 null
export const towerTrait = (game, tower) => (!tower.mythic && game.traits?.[tower.type]) || null;

// 카드나 특성을 고르는 동안은 게임이 멈춘다
export const isPicking = (game) => !!(game.cardChoices || game.traitChoice);

// from을 to 위에 합친다. to 자리에 5종 중 무작위 동물이 한 단계 성장해 나오고 from은 사라진다.
export function mergeTowers(game, fromId, toId, rng = Math.random) {
  if (!canMerge(game, fromId, toId)) return false;
  const from = findTower(game, fromId);
  const to = findTower(game, toId);
  to.type = pick(Object.keys(TOWERS), rng);
  to.level += 1;
  markStage(game, to);
  if (to.level === MAX_LEVEL) {
    game.counters.awakens += 1;
    askTrait(game, to.type);
  }
  to.invested += from.invested;
  game.towers = game.towers.filter((t) => t !== from);
  game.counters.merges += 1;
  return true;
}

export function sellTower(game, towerId) {
  const tower = findTower(game, towerId);
  if (game.status !== 'running' || !tower || ruleOf(game).noSell) return 0;
  const refund = Math.floor(tower.invested * CONFIG.sellRate + 1e-9);
  game.gold += refund;
  game.towers = game.towers.filter((t) => t !== tower);
  game.counters.sells += 1;
  return refund;
}

// 동물별 강화 다음 레벨 비용. 최대 레벨이면 null
export function upgradeCost(game, typeId) {
  const level = game.upgrades[typeId];
  if (ruleOf(game).noUpgrade) return null;
  return level === undefined || level >= CONFIG.upgradeCosts.length ? null : CONFIG.upgradeCosts[level];
}

// 그 동물 전체(놓인 것과 앞으로 소환될 것)를 한 레벨 강화한다
export function upgradeAnimal(game, typeId) {
  const cost = upgradeCost(game, typeId);
  if (game.status !== 'running' || cost === null || cost > game.gold) return false;
  game.gold -= cost;
  game.upgrades[typeId] += 1;
  game.counters.upgrades += 1;
  // 이 동물 강화를 받는 신수 자리(§92): 화면이 신수 위에 "+20%"를 띄운다
  const boosts = boostedMythics(game, typeId).map((t) => ({ id: t.id, mythic: t.type, x: t.col + 0.5, y: t.row + 0.5 }));
  game.events.push({ type: 'upgrade', animal: typeId, level: game.upgrades[typeId], boosts });
  return true;
}

// 보스 능력 상태 (중급·고급 맵에서만)
const BOSS_SKILLS = {
  boss: () => ({ rage: false }),
  slimeKing: () => ({ nextSplit: 0.75 }),
  lich: () => ({ timer: 5, summoned: 0 }),
  lavaGolem: () => ({}),
  shadowWolf: () => ({ timer: 6, dashLeft: 0 }),
  dragon: () => ({ timer: 8 }),
  changgwi: () => ({ timer: ENEMIES.changgwi.iceShell.every }),
  jangsanbeom: () => ({ timer: ENEMIES.jangsanbeom.blizzard.every, cloned: false }),
  duoksini: () => ({ timer: ENEMIES.duoksini.smash.every }),
  gangcheori: () => ({ timer: ENEMIES.gangcheori.drought.every, rage: false }),
};

// 얼림(§91): at 둘레 radius칸 안 동물(신수 포함)의 공격을 time초 동안 늦춘다. 이미 더 오래 얼어 있으면 그대로
function chillTowers(game, at, radius, time) {
  let n = 0;
  for (const t of game.towers) {
    if ((t.col + 0.5 - at.x) ** 2 + (t.row + 0.5 - at.y) ** 2 > radius ** 2) continue;
    t.chillUntil = Math.max(t.chillUntil ?? 0, game.time + time);
    n += 1;
  }
  return n;
}

// 눈덩이 요괴: 굴러가며 커진다. 늘어난 최대 체력만큼 체력도 함께 늘린다
function updateGrowth(game, dt) {
  for (const e of game.enemies) {
    const grow = ENEMIES[e.type].grow;
    if (!grow || e.hp <= 0 || (e.grown ?? 0) >= grow.max) continue;
    const base = e.maxHp / (1 + (e.grown ?? 0));
    e.grown = Math.min(grow.max, (e.grown ?? 0) + grow.rate * dt);
    const maxHp = base * (1 + e.grown);
    e.hp += maxHp - e.maxHp;
    e.maxHp = maxHp;
  }
}

// 맵 난이도(체력 배율)는 첫 웨이브부터 바로 다 걸지 않고 HP_RAMP_WAVES 웨이브 동안 서서히 올린다.
// 어려운 맵에서 소환·합성 운이 나쁘면 2~3웨이브에 바로 지던 것을 줄인다.
const HP_RAMP_WAVES = 8;
// 판의 흐름(§136, §137): map.pace = { early, late, full, end }. 10웨이브 전은 early배로 약하게, 10웨이브부터 조금씩 세져 full웨이브부터 late배.
// 30웨이브 뒤로는 체력이 겹겹이 불어나(1웨이브마다 1.07배) 막을 수 없게 되므로 40웨이브까지 조금씩 줄여 end배가 된다.
// 첫 보스(5웨이브)는 신수가 나오기 전이라 firstBoss배로 한 번 더 낮춘다
const PACE_EARLY = 9;
const PACE_END = [30, 40];
const ramp = (w, from, to) => Math.min(1, Math.max(0, (w - from) / (to - from)));
export function mapHpMult(map, waveNumber) {
  const m = map.hpMult ?? 1;
  const { early, late, full, end } = map.pace ?? { early: 1, late: 1, full: 20, end: 1 };
  const flow = (early + (late - early) * ramp(waveNumber, PACE_EARLY, full)) * (1 + (end - 1) * ramp(waveNumber, ...PACE_END));
  return (1 + (m - 1) * Math.min(1, waveNumber / HP_RAMP_WAVES)) * flow;
}

// 몬스터를 길 위 dist 지점에 만든다. 맵 체력 배율과 보스 능력을 함께 정한다.
export function spawnEnemy(game, type, waveNumber, dist = 0) {
  const rule = ruleOf(game);
  const firstBoss = isBoss(type) && waveNumber <= PACE_EARLY ? game.map.pace?.firstBoss ?? 1 : 1;
  const ruleHp = (rule.hpMult ?? 1) * (isBoss(type) ? rule.bossHpMult ?? 1 : 1) * firstBoss;
  const e = createEnemy(game.nextId++, type, waveNumber, mapHpMult(game.map, waveNumber) * ruleHp);
  e.dist = dist;
  if (ENEMIES[type].golden) {
    e.bonusGold = goldenReward(waveNumber);
    game.events.push({ type: 'goldenSpawn', enemyId: e.id, ...positionAt(game.points, dist) });
  }
  if (game.map.bossAbilities && BOSS_SKILLS[type]) {
    e.skill = BOSS_SKILLS[type]();
    if (type === 'lavaGolem') e.armor = 0.7;
  }
  game.enemies.push(e);
  return e;
}

const skillEvent = (game, e, skill, extra) => game.events.push({ type: 'bossSkill', skill, enemy: e.type, ...positionAt(game.points, e.dist), ...extra });

// 가장 센 하나: 신수(별이 많은 쪽) → 단계 높은 정령 → 돈을 더 들인 쪽 (두억시니의 내려찍기)
const mightOf = (t) => (t.mythic ? 100 + (t.stars ?? 0) : t.level) * 1e6 + (t.invested ?? 0);
const strongestTower = (game) => game.towers.reduce((best, t) => (!best || mightOf(t) > mightOf(best) ? t : best), null);

// 보스 고유 능력. 몬스터가 움직이기 전에 매 순간 확인한다.
function updateBossSkills(game, dt) {
  for (const e of [...game.enemies]) {
    const s = e.skill;
    if (!s || e.hp <= 0) continue;
    if (e.type === 'boss' && !s.rage && e.hp <= e.maxHp / 2) {
      s.rage = true;
      e.abilitySpeed = 1.5;
      skillEvent(game, e, 'rage');
    } else if (e.type === 'slimeKing') {
      while (s.nextSplit > 0 && e.hp <= e.maxHp * s.nextSplit) {
        s.nextSplit -= 0.25;
        for (let i = 0; i < 2; i++) spawnEnemy(game, 'mini', e.waveNumber, e.dist);
        skillEvent(game, e, 'split');
      }
    } else if (e.type === 'lich') {
      s.timer -= dt;
      if (s.timer <= 0 && s.summoned < 6) {
        s.timer += 5;
        s.summoned += 1;
        spawnEnemy(game, 'shield', e.waveNumber, e.dist);
        skillEvent(game, e, 'summon');
      }
    } else if (e.type === 'shadowWolf') {
      if (s.dashLeft > 0) s.dashLeft -= dt;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer += 6;
        s.dashLeft = 1.5;
        skillEvent(game, e, 'dash');
      }
      e.abilitySpeed = s.dashLeft > 0 ? 3 : 1;
    } else if (e.type === 'dragon') {
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer += 8;
        const at = positionAt(game.points, e.dist);
        for (const t of game.towers) {
          if ((t.col + 0.5 - at.x) ** 2 + (t.row + 0.5 - at.y) ** 2 <= 2.5 ** 2) t.stunUntil = game.time + 2;
        }
        skillEvent(game, e, 'roar');
      }
    } else if (e.type === 'changgwi') {
      const shell = ENEMIES.changgwi.iceShell;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer += shell.every;
        e.shield = e.maxHp * shell.pct;
        skillEvent(game, e, 'iceShell');
      }
    } else if (e.type === 'jangsanbeom') {
      const def = ENEMIES.jangsanbeom;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer += def.blizzard.every;
        chillTowers(game, positionAt(game.points, e.dist), def.blizzard.radius, def.blizzard.time);
        skillEvent(game, e, 'blizzard');
      }
      if (!s.cloned && e.hp <= e.maxHp / 2) {
        s.cloned = true;
        for (let i = 0; i < def.clones; i++) spawnEnemy(game, 'snowClone', e.waveNumber, Math.max(0, e.dist - 0.4 * i));
        skillEvent(game, e, 'clones');
      }
    } else if (e.type === 'duoksini') {
      const { every, time } = ENEMIES.duoksini.smash;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer += every;
        const t = strongestTower(game);
        if (t) {
          t.stunUntil = Math.max(t.stunUntil ?? 0, game.time + time);
          skillEvent(game, e, 'smash', { target: { x: t.col + 0.5, y: t.row + 0.5 } });
        }
      }
    } else if (e.type === 'gangcheori') {
      const def = ENEMIES.gangcheori;
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer += def.drought.every;
        game.drought = { rate: def.drought.rate, until: game.time + def.drought.time };
        skillEvent(game, e, 'drought');
      }
      if (!s.rage && e.hp <= e.maxHp / 2) {
        s.rage = true;
        e.abilitySpeed = def.rage;
        skillEvent(game, e, 'rage');
      }
    }
  }
}

// 무한 모드는 웨이브 목록을 늘 '지금 웨이브 + 1'까지 늘려 둔다. 그래서 다음 웨이브가 언제나 있고 '마지막 웨이브'가 없다
export function extendEndless(game) {
  if (!game.endless) return;
  while (game.waves.length <= game.waveNumber) game.waves.push(waveAt(game.waves.length + 1, game.map));
}

function startWave(game) {
  game.waveNumber += 1;
  extendEndless(game);
  const wave = game.waves[game.waveNumber - 1];
  game.bossWarning = isBossWave(wave) ? BOSS_INTRO : 0;
  game.bossWarningType = isBossWave(wave) ? wave.groups[0].type : null;
  const schedule = spawnSchedule(wave);
  for (const s of schedule) {
    game.spawnQueue.push({ at: game.time + s.at, type: s.type, wave: game.waveNumber });
  }
  game.countdown = null;
  onWaveStart(game, schedule.length ? Math.max(...schedule.map((s) => s.at)) : 0);
}

export function callNextWave(game) {
  if (game.status !== 'running' || isPicking(game) || game.countdown === null || game.waveNumber >= game.waves.length) return 0;
  const bonus = Math.ceil(game.countdown);
  game.counters.skips += 1;
  startWave(game);
  game.gold += bonus;
  return bonus;
}

function fireTowers(game, dt) {
  const targets = game.enemies.filter((e) => e.hp > 0 && e.dist < game.length);
  // 모두에게 걸리는 빠르기: 천마의 회오리 바람(§134), 강철이의 가뭄(§137)
  const pace = (game.haste?.until > game.time ? game.haste.rate : 1) * (game.drought?.until > game.time ? game.drought.rate : 1);
  for (const tower of game.towers) {
    // 흑룡의 포효에 기절한 동물은 쏘지 않는다
    if (tower.stunUntil > game.time) continue;
    // 얼어 있으면(서리 귀신·장산범) 공격이 느려진다
    const tdt = (tower.chillUntil > game.time ? dt * CHILL_RATE : dt) * pace;
    if (tower.mythic) {
      fireMythic(game, tower, targets, tdt);
      continue;
    }
    tower.cooldown -= tdt;
    if (tower.cooldown > 0) continue;
    const stats = effectiveStats(game, tower);
    // 코끼리·뱀은 날아다니는 적을 겨누지도, 범위 공격으로 맞히지도 못한다
    const reach = TOWERS[tower.type].groundOnly ? targets.filter((e) => !ENEMIES[e.type].air) : targets;
    const target = findTarget(tower, reach, game.points, stats.range);
    if (!target) {
      tower.cooldown = 0;
      continue;
    }
    const hpBefore = new Map(targets.map((e) => [e, e.hp]));
    const shot = rollShot(game, tower, stats);
    const hit = fire(tower, target, reach, game.points, stats, shot);
    const crits = new Set(shot.crit ? hit : []); // 옆으로 튄 도토리는 치명타가 아니다
    applyTrait(game, tower, target, hit, reach, stats);
    // 맞은 적마다 실제로 들어간 피해량 (화면의 데미지 숫자용). 치명타가 터지면 crit 표시
    for (const e of hit) {
      credit(game, e, tower.type, hpBefore.get(e));
      game.events.push({ type: 'hit', enemyId: e.id, amount: hpBefore.get(e) - e.hp, ...(crits.has(e) ? { crit: true } : {}), ...positionAt(game.points, e.dist) });
    }
    // 남은 시간(음수)을 이월해 프레임 크기와 상관없이 공격 간격을 지킨다
    tower.cooldown += stats.cooldown;
    game.events.push({
      type: 'shot',
      tower: tower.type,
      towerId: tower.id,
      targetId: target.id,
      from: { x: tower.col + 0.5, y: tower.row + 0.5 },
      to: positionAt(game.points, target.dist),
    });
  }
}

const near = (game, a, list, r) => {
  const at = positionAt(game.points, a.dist);
  return list.filter((e) => e !== a && e.hp > 0 && (positionAt(game.points, e.dist).x - at.x) ** 2 + (positionAt(game.points, e.dist).y - at.y) ** 2 <= r * r);
};

// fire()에 넘기는 이번 한 발의 옵션: 치명타(피해 배율, §141), 맹독(독 겹침)
function rollShot(game, tower, stats) {
  return {
    ...(game.rng() < stats.critChance ? { damageMult: stats.critMult, crit: true } : {}),
    ...(tower.type === 'snake' && game.traits.snake === 'a' ? { poisonStacks: TRAIT_POWER.stacks } : {}),
  };
}

// 맞힌 뒤에 붙는 특성 효과. hit에 더 맞은 몬스터를 넣는다(피해 숫자·통계용)
function applyTrait(game, tower, target, hit, reach, stats) {
  const trait = game.traits[tower.type];
  if (!trait) return;
  const P = TRAIT_POWER;
  const key = `${tower.type}:${trait}`;
  if (key === 'squirrel:a') {
    const others = near(game, target, reach, P.spreadRadius)
      .sort((a, b) => Math.abs(a.dist - target.dist) - Math.abs(b.dist - target.dist))
      .slice(0, P.spreadCount);
    for (const e of others) {
      const bossBonus = isBoss(e.type) ? (stats.bossMult ?? 1) * (stats.bossDamage ?? 1) : 1;
      damageEnemy(e, stats.damage * P.spread * bossBonus, 'direct');
      hit.push(e);
    }
  } else if (key === 'elephant:b') {
    for (const e of hit) if (!isBoss(e.type)) e.dist = Math.max(0, e.dist - P.push);
  } else if (key === 'penguin:a') {
    if (!isBoss(target.type) && game.rng() < P.freezeChance) {
      target.stun = Math.max(target.stun ?? 0, P.freezeTime);
      game.events.push({ type: 'traitProc', proc: 'freeze', ...positionAt(game.points, target.dist) });
    }
  } else if (key === 'penguin:b') {
    for (const e of near(game, target, reach, P.blizzard)) applySlow(e, stats.slowFactor, stats.slowDuration);
  } else if (key === 'eagle:b') {
    target.mark = P.markTime;
  }
}

// 전염(뱀 특성): 독에 걸린 몬스터가 쓰러지면 주변 몬스터에게 같은 독이 옮는다
function spreadPoison(game, dead) {
  if (game.traits.snake !== 'b' || !dead.poison) return;
  const { dps, left, by } = dead.poison;
  let spread = 0;
  for (const e of near(game, dead, game.enemies, TRAIT_POWER.contagion)) {
    if (ENEMIES[e.type].air) continue;
    applyPoison(e, dps, Math.max(left, 1), by);
    spread += 1;
  }
  if (spread) game.events.push({ type: 'traitProc', proc: 'contagion', r: TRAIT_POWER.contagion, ...positionAt(game.points, dead.dist) });
}

function resolveEnemies(game) {
  const alive = [];
  const born = [];
  for (const e of game.enemies) {
    const def = ENEMIES[e.type];
    if (e.hp <= 0) {
      const rule = ruleOf(game);
      const ruleGold = (rule.bountyMult ?? 1) * (isBoss(e.type) ? rule.bossRewardMult ?? 1 : 1);
      const reward = Math.round((def.reward + game.mods.bounty + (e.bonusGold ?? 0)) * ruleGold);
      game.gold += reward;
      game.counters.gold += reward;
      game.counters.kills += 1;
      game.killsBy[e.type] = (game.killsBy[e.type] ?? 0) + 1;
      creditKill(game, e);
      spreadPoison(game, e);
      if (def.golden) game.counters.golden += 1;
      if (def.chill) {
        const at = positionAt(game.points, e.dist);
        const n = chillTowers(game, at, def.chill.radius, def.chill.time);
        game.events.push({ type: 'chill', r: def.chill.radius, count: n, ...at });
      }
      game.events.push({ type: 'death', enemy: e.type, reward, ...positionAt(game.points, e.dist) });
      if (def.splitInto) {
        for (let i = 0; i < def.splitInto.count; i++) {
          born.push(createEnemy(game.nextId++, def.splitInto.type, e.waveNumber, mapHpMult(game.map, e.waveNumber)));
          born[born.length - 1].dist = e.dist;
        }
      }
    } else if (e.dist >= game.length && def.golden) {
      // 황금 몬스터는 블랙홀로 도망칠 뿐 생명을 깎지 않는다
      game.events.push({ type: 'goldenEscape', enemy: e.type, ...positionAt(game.points, e.dist) });
    } else if (e.dist >= game.length) {
      game.lives -= def.leak;
      game.waveLeaked = true;
      game.stats.leaked += 1;
      game.events.push({ type: 'leak', enemy: e.type, lives: def.leak, ...positionAt(game.points, e.dist) });
    } else {
      alive.push(e);
    }
  }
  game.enemies = alive.concat(born);
}

// 독 피해 숫자를 띄우는 간격(초)
const POISON_TICK = 0.5;

// 치유사: 주기마다 주변의 다른 몬스터(보스 제외)를 최대 체력의 일정 비율만큼 회복시킨다
function updateHealers(game, dt) {
  for (const h of game.enemies) {
    const heal = ENEMIES[h.type].heal;
    if (!heal || h.hp <= 0) continue;
    h.healClock = (h.healClock ?? 0) + dt;
    if (h.healClock < heal.every) continue;
    h.healClock -= heal.every;
    const at = positionAt(game.points, h.dist);
    let healed = 0;
    for (const e of game.enemies) {
      if (e === h || e.hp <= 0 || e.hp >= e.maxHp || ENEMIES[e.type].boss) continue;
      const p = positionAt(game.points, e.dist);
      if ((p.x - at.x) ** 2 + (p.y - at.y) ** 2 > heal.radius ** 2) continue;
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * heal.pct);
      healed += 1;
    }
    game.events.push({ type: 'heal', enemyId: h.id, count: healed, r: heal.radius, ...at });
  }
}

function substep(game, dt) {
  game.time += dt;
  // 필살기가 도는 동안은 요괴 쪽 시간이 멈춘다(§134): 걷기·새 요괴·보스 능력·치료·다음 웨이브 시간
  const held = isCasting(game);
  if (held) for (const s of game.spawnQueue) s.at += dt;
  else game.bossWarning = Math.max(0, game.bossWarning - dt);
  if (game.countdown !== null && !held) {
    game.countdown -= dt;
    if (game.countdown <= 0) startWave(game);
  }
  while (game.spawnQueue.length && game.spawnQueue[0].at <= game.time) {
    const s = game.spawnQueue.shift();
    spawnEnemy(game, s.type, s.wave);
  }
  if (!held) {
    updateBossSkills(game, dt);
    updateGrowth(game, dt);
    updateHealers(game, dt);
  }
  for (const e of game.enemies) {
    // 독 피해는 독을 건 동물(뱀) 몫
    const before = e.hp;
    const by = e.poison?.by;
    const poisoned = !!e.poison;
    stepEnemy(e, dt, game.mods.enemySpeed, held);
    credit(game, e, by, before);
    // 독 피해를 모아 0.5초마다 한 번 알린다 (화면에 초록 숫자)
    if (poisoned) {
      e.poisonShown = (e.poisonShown ?? 0) + Math.max(0, before - Math.max(0, e.hp));
      e.poisonClock = (e.poisonClock ?? 0) + dt;
      if (e.poisonClock >= POISON_TICK) {
        if (e.poisonShown > 0) game.events.push({ type: 'poisonTick', enemyId: e.id, amount: e.poisonShown, ...positionAt(game.points, e.dist) });
        e.poisonShown = 0;
        e.poisonClock -= POISON_TICK;
      }
    } else {
      e.poisonClock = 0;
      e.poisonShown = 0;
    }
  }
  fireTowers(game, dt);
  updateZones(game, dt);
  updateSkills(game, dt);
  resolveEnemies(game);
  updateMission(game);
  // 스폰이 끝나고 필드의 적을 모두 처리하면 보너스를 주고 다음 웨이브까지 카운트다운을 시작한다
  const cleared = game.waveNumber > 0 && game.spawnQueue.length === 0 && game.enemies.length === 0;
  if (cleared && game.clearedWave < game.waveNumber && game.lives > 0) {
    game.clearedWave = game.waveNumber;
    game.gold += CONFIG.waveClearBonus;
    game.counters.gold += CONFIG.waveClearBonus;
    game.events.push({ type: 'waveClear', wave: game.waveNumber, bonus: CONFIG.waveClearBonus });
    onWaveClear(game);
    // 보스 웨이브(5·10·15·20·25)를 깨면 카드 3장 중 1장을 고른다 (고를 때까지 게임이 멈춘다). 마지막 웨이브는 없다
    const wave = game.waves[game.waveNumber - 1];
    if (game.waveNumber < game.waves.length && isBossWave(wave)) game.cardChoices = drawCards(game.rng);
  }
  if (cleared && game.countdown === null && game.waveNumber < game.waves.length) {
    game.countdown = CONFIG.waveGap;
  }
  if (game.lives <= 0) {
    game.lives = 0;
    game.status = 'lost';
  } else if (game.waveNumber === game.waves.length && game.spawnQueue.length === 0 && game.enemies.length === 0) {
    game.status = 'won';
  }
}

export function step(game, dt) {
  if (game.status !== 'running' || isPicking(game)) return;
  game.events = [];
  let left = dt;
  while (left > 1e-9 && game.status === 'running' && !isPicking(game)) {
    const h = Math.min(left, CONFIG.maxSubstep);
    substep(game, h);
    left -= h;
  }
}
