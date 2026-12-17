// 업적(§98): 줄마다 단계(I→II→III)가 있고, 판이 끝날 때 누적 기록을 더한 뒤 닿은 단계를 알려 준다.
// 보상(도감 카드)은 업적 창에서 '받기'를 눌러 한 단계씩 받는다. 받은 단계마다 업적 점수 10점, 점수 상자에서 엽전.
// 저장: save.achievements { 줄 id: 받은 단계 수 }, save.achChest(받은 점수 상자 수),
//       save.totals { kills, golden, mythicsUsed, enemyKills{요괴: 수}, waves, awakens, mythics, star3, perfect }
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { MAPS } from '../data/maps.js';
import { ENEMIES } from '../data/enemies.js';
import { ACH_LINES, ACH_POINTS, ACH_CHESTS, DEX_ENEMIES } from '../data/achLines.js';
import { addCards, dexProgress } from './dex.js';
import { addCoins } from './shop.js';
import { emptyTotals } from '../storage.js';

const clearedMaps = (save) => MAPS.filter((m) => save.records?.[m.id]?.stars > 0).length;
const totalStars = (save) => MAPS.reduce((s, m) => s + (save.records?.[m.id]?.stars ?? 0), 0);
const endlessBest = (save) => Math.max(0, ...MAPS.map((m) => save.records?.[m.id]?.endlessBest ?? 0));
const maxDexLevel = (save) => Math.max(0, ...Object.entries(save.collection ?? {}).map(([id, n]) => dexProgress(id, n).level));
const tot = (save, k) => save.totals?.[k] ?? 0;
const kills = (save) => save.totals?.enemyKills ?? {};
export const seenEnemies = (save) => DEX_ENEMIES.filter((id) => kills(save)[id] > 0).length;
const bossKills = (save) => Object.entries(kills(save)).filter(([id]) => ENEMIES[id]?.boss).reduce((s, [, n]) => s + n, 0);

// 줄마다 지금까지 이룬 정도
const HAVE = {
  kills: (s) => tot(s, 'kills'),
  bosses: bossKills,
  golden: (s) => tot(s, 'golden'),
  waves: (s) => tot(s, 'waves'),
  awakens: (s) => tot(s, 'awakens'),
  mythics: (s) => tot(s, 'mythics'),
  allMythics: (s) => s.totals?.mythicsUsed?.length ?? 0,
  star3: (s) => tot(s, 'star3'),
  dexMax: maxDexLevel,
  monsters: seenEnemies,
  firstClear: (s) => Math.min(1, clearedMaps(s)),
  allMaps: clearedMaps,
  allStars: totalStars,
  snowClear: (s) => (s.records?.snow?.stars > 0 ? 1 : 0),
  endless: endlessBest,
  perfect: (s) => tot(s, 'perfect'),
};

export const ACHIEVEMENTS = ACH_LINES.map((a) => ({ ...a, have: HAVE[a.id] }));
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);
const byId = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
export const tierCount = () => ACHIEVEMENTS.reduce((s, a) => s + a.tiers.length, 0);

export { emptyTotals };

// 판이 끝날 때 누적 기록을 더한다. run: { won, endless, wave }
export function addTotals(save, game, run = {}) {
  const t = { ...emptyTotals(), ...(save.totals ?? {}) };
  const used = new Set(t.mythicsUsed);
  for (const id of Object.keys(game.stats?.damage ?? {})) if (MYTHICS[id]) used.add(id);
  const enemyKills = { ...t.enemyKills };
  for (const [id, n] of Object.entries(game.killsBy ?? {})) if (ENEMIES[id] && n > 0) enemyKills[id] = (enemyKills[id] ?? 0) + n;
  const c = game.counters ?? {};
  const perfect = run.won && !run.endless && game.lives >= 20 ? 1 : 0;
  return {
    ...save,
    totals: {
      kills: t.kills + (c.kills ?? 0), golden: t.golden + (c.golden ?? 0), mythicsUsed: [...used], enemyKills,
      waves: t.waves + Math.max(0, Math.floor(run.wave ?? 0)), awakens: t.awakens + (c.awakens ?? 0),
      mythics: t.mythics + (c.mythics ?? 0), star3: t.star3 + (c.star3 ?? 0), perfect: t.perfect + perfect,
    },
  };
}

const claimedOf = (save, id) => Math.min(byId[id]?.tiers.length ?? 0, Number(save.achievements?.[id]) || 0);
const reachedOf = (save, a) => { const h = a.have(save); return a.tiers.filter((t) => h >= t.goal).length; };

// 업적 창에 보일 진행: 다음에 받을 단계의 목표 (다 받았으면 마지막 목표)
export function progressOf(save, id) {
  const a = byId[id];
  const tier = claimedOf(save, id);
  const done = tier >= a.tiers.length;
  const goal = a.tiers[Math.min(tier, a.tiers.length - 1)].goal;
  const have = a.have(save);
  return { have, goal, tier, tiers: a.tiers.length, ready: !done && have >= goal, done };
}

// 받을 수 있는 줄들 [{ id, tier: 다음에 받을 단계, count: 받을 수 있는 단계 수 }]
export function claimable(save) {
  return ACHIEVEMENTS.map((a) => ({ id: a.id, tier: claimedOf(save, a.id), count: reachedOf(save, a) - claimedOf(save, a.id) }))
    .filter((x) => x.count > 0);
}
export const claimableCount = (save) => claimable(save).reduce((s, x) => s + x.count, 0);
export const achPoints = (save) => ACHIEVEMENTS.reduce((s, a) => s + claimedOf(save, a.id), 0) * ACH_POINTS;
export const claimedTiers = (save) => achPoints(save) / ACH_POINTS;

// 판이 끝난 뒤: 누적 기록을 더하고, 이번에 새로 닿은 단계를 돌려준다(보상은 아직). ctx: { game, won, wave, endless }
export function evaluate(save, ctx) {
  const next = ctx?.game ? addTotals(save, ctx.game, ctx) : save;
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    const from = Math.max(reachedOf(save, a), claimedOf(save, a.id));
    for (let tier = from; tier < reachedOf(next, a); tier++) unlocked.push({ id: a.id, icon: a.icon, tier });
  }
  return { save: next, unlocked };
}

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
function rewardCards(reward, rng) {
  const cards = {};
  const give = (pool, n) => { for (let i = 0; i < n; i++) { const id = pick(pool, rng); cards[id] = (cards[id] ?? 0) + 1; } };
  give(Object.keys(TOWERS), reward.common ?? 0);
  give(Object.keys(MYTHICS), reward.mythic ?? 0);
  return cards;
}

// 받기: 다음 단계 하나의 보상 카드를 넣는다. 받을 것이 없으면 null
export function claim(save, id, rng = Math.random) {
  const a = byId[id];
  if (!a) return null;
  const tier = claimedOf(save, id);
  if (tier >= reachedOf(save, a)) return null;
  const cards = rewardCards(a.tiers[tier].reward, rng);
  const added = addCards({ ...save, achievements: { ...(save.achievements ?? {}), [id]: tier + 1 } }, cards);
  return { save: added.save, cards, levelUps: added.levelUps, tier };
}

// 업적 점수 상자: 다음 상자와 받을 수 있는지
export function nextChest(save) {
  const i = Number(save.achChest) || 0;
  const c = ACH_CHESTS[i];
  if (!c) return { index: i, ready: false, done: true, points: ACH_CHESTS.at(-1).points, coins: 0 };
  return { index: i, ready: achPoints(save) >= c.points, done: false, points: c.points, coins: c.coins };
}
export function claimChest(save) {
  const n = nextChest(save);
  if (!n.ready) return null;
  return { save: { ...addCoins(save, n.coins), achChest: n.index + 1 }, coins: n.coins };
}
