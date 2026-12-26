// 첫 전투(§132): 처음 켠 사람이 짧은 한 판에서 소환부터 대장까지 모두 직접 해 보고 첫 보상을 받는다.
// 여기는 규칙과 안내 단계만. 말풍선은 ui/firstView.js, 화면 연결은 main.js
import { MAPS } from '../data/maps.js';
import { MYTHICS } from '../data/mythics.js';
import { TOWERS } from '../data/towers.js';
import { withLayout } from './layouts.js';
import { createGame, addTower, emptyCells, upgradeCost, luckCost, CONFIG } from './game.js';
import { pathCells } from './path.js';
import { RECIPE_LEVELS, findMaterials } from './mythics.js';
import { SKILL_CHARGE, canCast } from './skills.js';
import { mainBoss } from './enemies.js';

export const FIRST_KEY = 'td-tutorial'; // 'done'이면 끝냄
export const FIRST_MYTHIC = 'phoenix';
export const FIRST_UPGRADE = MYTHICS[FIRST_MYTHIC].recipe[0]; // 주재료: 강화하면 불사조도 세진다
export const FIRST_REWARD = { coins: 100, dia: 10, cards: { [FIRST_MYTHIC]: 3 } };
const SPARK = Object.keys(TOWERS)[0]; // 첫 소환과 합성은 늘 이 정령

const g = (type, count, interval) => ({ type, count, interval });
const WAVES = [
  { number: 1, groups: [g('soldier', 6, 1.7)] },
  { number: 2, groups: [g('soldier', 6, 1.2), g('runner', 6, 0.8), g('soldier', 6, 1)] },
  { number: 3, groups: [g('runner', 6, 0.35), g('soldier', 16, 0.42), g('tank', 6, 0.7)] }, // 요괴 떼: 필살기
  { number: 4, groups: [g('boss', 1, 1), g('runner', 6, 0.4)] }, // 작은 대장: 이기면 카드를 고른다
  { number: 5, groups: [g('slimeKing', 1, 1), g('soldier', 8, 0.6), g('shield', 5, 0.8)] },
];
const HORDE = 3;
const HORDE_HP = 1500; // 한꺼번에 몰려오다가 필살기 한 번에 쓸려 나간다
const TOUGH = { 4: { runner: 6, boss: 3 }, 5: { soldier: 8, shield: 6, slimeKing: 9 } }; // 불사조가 있어도 싱겁지 않게
const ADULT = RECIPE_LEVELS[2]; // 성체 단계
const GAP = 4; // 웨이브 사이(게임 초). 보통 판은 10

export function createFirstGame(opts = {}) {
  const game = createGame({ ...withLayout(MAPS[0], 0), hpMult: 1, pace: undefined }, WAVES, opts);
  game.schedule = { golden: [], missions: [] };
  game.first = true;
  return game;
}

// 처음 켠 사람인지. 예전에 하던 사람(기록·경험치·이어할 판)에게는 나오지 않는다. 저장소를 읽을 수 없으면 연다
export function needsFirst(store, save, run) {
  if (run || save.xp > 0 || save.daily?.last || Object.keys(save.records ?? {}).length) return false;
  try {
    return store.getItem(FIRST_KEY) !== 'done';
  } catch {
    return true;
  }
}

// 안내 단계: summon(두 번) → merge → wave → fight → grow(더 부르기) → awaken → trait → craft(신수) → rush → skill → cast
//   → upgrade → luck → feed → free(작은 대장·카드) → boss(마지막 대장) → last
export const createFirstGuide = () => ({ step: 'summon', firstType: SPARK, pair: [], luckTower: null, at: 0 });

// 배우는 동안은 게임 시간이 멈추고, 여기 적힌 것만 누를 수 있다
const LESSON = { summon: ['summon'], merge: [], awaken: [], trait: [], craft: [], skill: [], upgrade: [`up:${FIRST_UPGRADE}`], luck: ['luck'], feed: [] };
// 시간은 흐르지만 아직 배우지 않은 것은 막는 단계
const PART = { wave: ['wave'], fight: ['summon'], grow: ['summon'], rush: ['summon'], cast: [] };
export const guideBlocks = (tut) => !!tut && tut.step in LESSON;
// action: 'summon' | 'wave' | 'luck' | 'up:정령' | 'sell'. 첫 전투에서는 팔 수 없다(안내한 정령이 없어지지 않게)
export function guideAllows(tut, action) {
  if (!tut) return true;
  if (action === 'sell') return false;
  return (LESSON[tut.step] ?? PART[tut.step])?.includes(action) ?? true;
}

// 진행 줄: 지금 몇 번째인지. 마지막(강화)부터는 진행 줄 대신 강화 칸이 보인다
export const FIRST_STAGES = ['summon', 'merge', 'awaken', 'mythic', 'skill', 'upgrade'];
const STAGE = { summon: 0, merge: 1, wave: 2, fight: 2, grow: 2, awaken: 2, trait: 2, craft: 3, rush: 4, skill: 4, cast: 4 };
export const guideStage = (tut) => STAGE[tut.step] ?? FIRST_STAGES.length - 1;

// 첫 합성은 씨앗 정령으로, 재료를 합칠 때는 재료 정령으로 정해 둔다. 운 시험은 이때만 꼭 성체가 나온다
export const mergeRng = (tut, target) => (tut && (tut.step === 'merge' || (tut.step === 'awaken' && target.level === ADULT)) ? () => 0 : undefined);
export const luckRng = (tut) => (tut?.step === 'luck' ? () => CONFIG.luckAwaken + CONFIG.luckAdult / 2 : undefined);


// 길을 가장 많이 덮는 빈칸부터
function bestCells(game, range) {
  const path = [...pathCells(game.map)].map((k) => k.split(',').map(Number));
  const score = ([c, r]) => path.filter(([x, y]) => Math.hypot(x - c, y - r) <= range).length;
  return emptyCells(game).sort((a, b) => score(b) - score(a));
}

// 신수 재료 가운데 없는 것을 준다. 둘째 재료는 성체 둘로 줘서 직접 합쳐 각성시키게 한다
function giveMaterials(tut, game, pair) {
  const { recipe } = MYTHICS[FIRST_MYTHIC];
  const { main, subs } = findMaterials(game, FIRST_MYTHIC);
  const given = [];
  const spot = main ? [main.col, main.row] : bestCells(game, 3.5)[0];
  const put = (type, level, cell) => {
    const near = cell ?? emptyCells(game).sort((a, b) => Math.hypot(a[0] - spot[0], a[1] - spot[1]) - Math.hypot(b[0] - spot[0], b[1] - spot[1]))[0];
    const t = near && addTower(game, type, near[0], near[1], level);
    if (t) given.push(t);
    return t;
  };
  if (!main) put(recipe[0], RECIPE_LEVELS[0], spot);
  if (!subs[0]) {
    if (pair) tut.pair = [put(recipe[1], RECIPE_LEVELS[1] - 1), put(recipe[1], RECIPE_LEVELS[1] - 1)];
    else put(recipe[1], RECIPE_LEVELS[1]);
  }
  if (!subs[1]) put(recipe[2], RECIPE_LEVELS[2]);
  return given;
}

// 끌어다 놓을 둘 [끌 것, 놓을 곳]. 없으면 null
export function guidePair(tut, game) {
  const has = (t) => game.towers.includes(t);
  if (tut.step === 'awaken') return tut.pair.every(has) ? tut.pair : null;
  if (tut.step === 'feed') {
    const from = has(tut.luckTower) ? tut.luckTower : game.towers.find((t) => !t.mythic);
    const to = game.towers.find((t) => t.mythic);
    return from && to ? [from, to] : null;
  }
  const pair = game.towers.filter((t) => game.towers.some((u) => u !== t && u.type === t.type && u.level === t.level && !u.mythic));
  return pair.length >= 2 ? [pair[0], pair.find((t) => t !== pair[0] && t.type === pair[0].type && t.level === pair[0].level)] : null;
}

function toughen(game) {
  for (const e of game.enemies) {
    if (e.tuned) continue;
    e.tuned = true;
    if (e.waveNumber === HORDE) e.hp = e.maxHp = HORDE_HP;
    else { const k = TOUGH[e.waveNumber]?.[e.type] ?? 1; e.hp *= k; e.maxHp *= k; }
  }
}

// 화면을 그릴 때마다 게임을 보고 안내를 넘긴다. now: 실제 시각(ms). 정령을 새로 줬으면 그 정령들을 돌려준다
export function advanceFirst(tut, game, now = 0) {
  const go = (step) => { tut.step = step; tut.at = now; };
  const mythic = game.towers.some((t) => t.mythic);
  if (game.countdown !== null && game.countdown > GAP && game.waveNumber > 0) game.countdown = GAP;
  toughen(game);
  switch (tut.step) {
    case 'summon':
      // 첫 정령은 길이 잘 닿는 곳에
      if (game.towers.length === 1 && !tut.placed) { tut.placed = true; [game.towers[0].col, game.towers[0].row] = bestCells(game, 2.5)[0]; }
      if (game.towers.length >= 2) go('merge');
      break;
    case 'merge': if (game.towers.some((t) => t.level >= 1)) go('wave'); break;
    case 'wave': if (game.waveNumber >= 1) go('fight'); break;
    case 'fight': if (game.clearedWave >= 1) go('grow'); break;
    case 'grow':
      if (game.clearedWave < HORDE - 1) break;
      go('awaken');
      return giveMaterials(tut, game, true);
    case 'awaken': {
      const awake = !!findMaterials(game, FIRST_MYTHIC).subs[0];
      if (game.traitChoice) go('trait');
      else if (awake) go('craft');
      else if (!guidePair(tut, game)) return giveMaterials(tut, game, true);
      break;
    }
    case 'trait': if (!game.traitChoice) go('craft'); break;
    case 'craft': {
      if (mythic) { game.skills[FIRST_MYTHIC] = SKILL_CHARGE; go('rush'); break; }
      const given = giveMaterials(tut, game, false);
      return given.length ? given : null;
    }
    case 'rush':
      if (game.cast) go('cast'); // 안내보다 먼저 눌렀다
      else if (game.enemies.length >= 12 && canCast(game, FIRST_MYTHIC)) go('skill');
      else if (game.clearedWave >= HORDE) go('upgrade');
      break;
    case 'skill': if (game.cast) go('cast'); break;
    case 'cast': if (!game.cast) go('upgrade'); break;
    case 'upgrade':
      if (game.upgrades[FIRST_UPGRADE] > 0) go('luck');
      else game.gold = Math.max(game.gold, upgradeCost(game, FIRST_UPGRADE));
      break;
    case 'luck':
      if (tut.luckTower) go('feed');
      else game.gold = Math.max(game.gold, luckCost(game));
      break;
    case 'feed': if (game.counters.feeds > 0) go('free'); break;
    case 'free': {
      const boss = mainBoss(game);
      if (boss && boss.waveNumber === WAVES.length && boss.dist > 1.2) { game.skills[FIRST_MYTHIC] = SKILL_CHARGE; go('boss'); }
      break;
    }
    case 'boss': if (game.cast) go('last'); break;
    default:
  }
  return null;
}
