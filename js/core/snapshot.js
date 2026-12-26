import { MAPS } from '../data/maps.js';
import { ENEMIES } from '../data/enemies.js';
import { MYTHICS } from '../data/mythics.js';
import { MAX_STARS, STAR_EXP } from './mythics.js';
import { SKILL_CHARGE } from './skills.js';
import { CARDS } from '../data/cards.js';
import { TOWERS, MAX_LEVEL } from './towers.js';
import { canBuild } from './path.js';
import { WAVE_COUNT, buildWaves } from './waves.js';
import { createGame, extendEndless, CONFIG } from './game.js';
import { withLayout } from './layouts.js';
import { MISSIONS } from './missions.js';
import { isTraitKey } from '../data/traits.js';
import { cleanStats } from './stats.js';
import { DAILY_RULES, DAILY_WAVES } from '../data/daily.js';

// 이어하기: 웨이브와 웨이브 사이의 상태만 저장한다(움직이는 몬스터는 저장하지 않는다).
// 웨이브 도중에 나가면 그 웨이브가 시작되기 직전으로 돌아간다.
// 2: 세로 민화 맵(7x10)으로 바뀌어 예전(16x10) 이어하기 저장은 자리가 맞지 않아 버린다
// 3: 판마다 길 모양을 고르게 되어(layout) 예전 저장은 길이 맞지 않아 버린다
// 4: 맵이 가로 8칸으로 넓어져(§133) 예전 저장은 자리가 맞지 않아 버린다
export const RUN_VERSION = 4;

export function isBetweenWaves(game) {
  return game.status === 'running' && game.enemies.length === 0 && game.spawnQueue.length === 0
    && (game.countdown !== null || !!game.cardChoices || !!game.traitChoice);
}

export function snapshotGame(game) {
  return {
    version: RUN_VERSION,
    mapId: game.map.id,
    layout: game.map.layout ?? 0,
    endless: !!game.endless,
    daily: game.daily ? { ...game.daily } : null,
    gold: game.gold,
    lives: game.lives,
    waveNumber: game.waveNumber,
    clearedWave: game.clearedWave,
    summons: game.summons,
    nextId: game.nextId,
    upgrades: { ...game.upgrades },
    mods: { ...game.mods, damage: { ...game.mods.damage } },
    cardsTaken: [...game.cardsTaken],
    cardChoices: game.cardChoices ? [...game.cardChoices] : null,
    skills: { ...game.skills },
    traits: { ...game.traits },
    traitChoice: game.traitChoice,
    traitQueue: [...game.traitQueue],
    schedule: { golden: [...game.schedule.golden], missions: [...game.schedule.missions] },
    mission: game.mission ? { ...game.mission, reward: { ...game.mission.reward } } : null,
    lastMission: game.lastMission,
    counters: { ...game.counters },
    killsBy: { ...game.killsBy },
    past: (game.past ?? 0) + game.time, // 랭킹(§140): 지금까지 흐른 게임 시간
    ...(game.ticket ? { ticket: game.ticket } : {}),
    ...(game.rankMark ? { rankMark: { ...game.rankMark } } : {}),
    ...(game.adContinued ? { adContinued: true } : {}),
    ...(game.diaContinued ? { diaContinued: true } : {}),
    stats: JSON.parse(JSON.stringify(game.stats)),
    towers: game.towers.map((t) => ({
      id: t.id, type: t.type, level: t.level, col: t.col, row: t.row, invested: t.invested, mythic: !!t.mythic,
      ...(t.mythic ? { stars: t.stars ?? 0, exp: t.exp ?? 0 } : {}),
    })),
  };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validTowers(map, towers) {
  if (!Array.isArray(towers)) return false;
  const occupied = new Set();
  const ids = new Set();
  for (const t of towers) {
    if (!t || typeof t !== 'object') return false;
    const known = t.mythic ? MYTHICS[t.type] : TOWERS[t.type];
    if (!known || !int(t.level, 0, t.mythic ? 0 : MAX_LEVEL) || !num(t.invested) || t.invested < 0) return false;
    if (!int(t.id, 1, Number.MAX_SAFE_INTEGER) || ids.has(t.id)) return false;
    // 신수 별·경험치(§89). 예전 저장에는 없다
    if (t.stars !== undefined && (!t.mythic || !int(t.stars, 0, MAX_STARS))) return false;
    if (t.exp !== undefined && (!t.mythic || !num(t.exp) || t.exp < 0 || t.exp >= STAR_EXP[MAX_STARS - 1])) return false;
    if (!canBuild(map, t.col, t.row, occupied)) return false;
    occupied.add(`${t.col},${t.row}`);
    ids.add(t.id);
  }
  return true;
}

// 황금 몬스터·미션 상태. 예전 저장(이 필드가 없음)이나 이상한 값이면 새 게임처럼 무작위 일정을 그대로 둔다
function restoreMissions(game, snap) {
  const waves = (list) => Array.isArray(list) && list.every((w) => int(w, 1, WAVE_COUNT));
  const s = snap.schedule;
  if (s && waves(s.golden) && waves(s.missions)) game.schedule = { golden: [...s.golden], missions: [...s.missions] };
  const c = snap.counters;
  // 예전 저장에 없는 세기(star3 등)는 0으로 둔다
  if (c && Object.keys(game.counters).every((k) => c[k] === undefined || int(c[k], 0, 1e7))) game.counters = { ...game.counters, ...c };
  const kb = snap.killsBy;
  if (kb && typeof kb === 'object') for (const [id, n] of Object.entries(kb)) if (ENEMIES[id] && int(n, 0, 1e7)) game.killsBy[id] = n;
  const m = snap.mission;
  if (m && MISSIONS[m.id] && num(m.goal) && num(m.progress) && num(m.base) && int(m.deadline, 0, WAVE_COUNT + 10) && m.reward && typeof m.reward === 'object') {
    game.mission = { ...m, reward: { ...m.reward } };
  }
  if (MISSIONS[snap.lastMission]) game.lastMission = snap.lastMission;
}

// 저장을 게임으로 되살린다. 이상한 값이 하나라도 있으면 null
// dex: 지금 도감 레벨 (저장 당시가 아니라 지금 것을 쓴다)
export function restoreGame(snap, { dex = {} } = {}) {
  if (!snap || typeof snap !== 'object' || snap.version !== RUN_VERSION) return null;
  const base = MAPS.find((m) => m.id === snap.mapId);
  const map = base && withLayout(base, snap.layout);
  if (!map) return null;
  const { gold, lives, waveNumber, clearedWave, summons, upgrades, cardsTaken, cardChoices } = snap;
  // 치명타 카드(§141)는 예전 저장에 없다
  const mods = snap.mods && { critChance: 0, critDamage: 0, ...snap.mods };
  // 무한 모드(예전 저장에는 없는 필드)는 40웨이브를 넘어서도 이어할 수 있다
  const endless = snap.endless === true;
  // 오늘의 도전(§81): 날짜와 규칙이 맞아야 하고 20웨이브까지
  const daily = snap.daily ?? null;
  if (daily !== null && (typeof daily !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(daily.date ?? '') || !DAILY_RULES[daily.rule] || endless)) return null;
  const lastWave = endless ? 9999 : daily ? DAILY_WAVES : WAVE_COUNT;
  if (!num(gold) || gold < 0 || !int(lives, 1, 999) || !int(waveNumber, 0, lastWave - 1)) return null;
  if (!int(clearedWave, 0, lastWave) || !int(summons, 0, 1e6) || !validTowers(map, snap.towers)) return null;
  if (!upgrades || Object.keys(TOWERS).some((id) => !int(upgrades[id], 0, CONFIG.upgradeCosts.length))) return null;
  if (!mods || !mods.damage || Object.keys(TOWERS).some((id) => !num(mods.damage[id]))) return null;
  if (['attackSpeed', 'range', 'bounty', 'enemySpeed', 'bossDamage', 'critChance', 'critDamage'].some((k) => !num(mods[k]))) return null;
  if (!Array.isArray(cardsTaken) || cardsTaken.some((id) => !CARDS[id])) return null;
  if (cardChoices !== null && (!Array.isArray(cardChoices) || cardChoices.length !== 3 || cardChoices.some((id) => !CARDS[id]))) return null;

  // 특성 (예전 저장에는 없다)
  const traits = snap.traits ?? {};
  const traitChoice = snap.traitChoice ?? null;
  const traitQueue = snap.traitQueue ?? [];
  if (typeof traits !== 'object' || Object.entries(traits).some(([type, key]) => !isTraitKey(type, key))) return null;
  if (traitChoice !== null && (!TOWERS[traitChoice] || traits[traitChoice])) return null;
  if (!Array.isArray(traitQueue) || traitQueue.some((type) => !TOWERS[type] || traits[type])) return null;

  const game = createGame(map, daily ? buildWaves(map).slice(0, DAILY_WAVES) : undefined, { endless, dex });
  if (daily) game.daily = { date: daily.date, rule: daily.rule };
  game.traits = { ...traits };
  if (snap.adContinued === true) game.adContinued = true;
  if (snap.diaContinued === true) game.diaContinued = true;
  game.traitChoice = traitChoice;
  game.traitQueue = [...traitQueue];
  Object.assign(game, { gold, lives, waveNumber, clearedWave, summons });
  extendEndless(game);
  // 필살기 게이지(§129). 예전 저장에는 없다
  for (const [id, v] of Object.entries(snap.skills ?? {})) if (MYTHICS[id] && num(v) && v >= 0) game.skills[id] = Math.min(SKILL_CHARGE, v);
  game.upgrades = { ...upgrades };
  game.mods = { ...mods, damage: { ...mods.damage } };
  game.cardsTaken = [...cardsTaken];
  game.cardChoices = cardChoices ? [...cardChoices] : null;
  game.towers = snap.towers.map((t) => ({
    id: t.id, type: t.type, level: t.level, col: t.col, row: t.row, invested: t.invested, cooldown: 0,
    ...(t.mythic ? { mythic: true, stars: t.stars ?? 0, exp: t.exp ?? 0 } : {}),
  }));
  game.nextId = Math.max(num(snap.nextId) ? snap.nextId : 1, ...game.towers.map((t) => t.id + 1), 1);
  // 카운트다운은 처음부터 다시 센다. 카드를 고르는 중이면 고른 뒤에 시작된다
  game.countdown = game.cardChoices ? null : waveNumber === 0 ? CONFIG.firstCountdown : CONFIG.waveGap;
  restoreMissions(game, snap);
  game.stats = cleanStats(snap.stats);
  if (num(snap.past) && snap.past > 0) game.past = snap.past;
  if (typeof snap.ticket === 'string' && snap.ticket.length < 200) game.ticket = snap.ticket;
  const rm = snap.rankMark;
  if (rm && int(rm.wave, 0, 99999) && num(rm.time) && rm.time >= 0) game.rankMark = { wave: rm.wave, time: rm.time };
  return game;
}
