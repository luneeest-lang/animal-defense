// 업적(§98): 줄마다 단계(I→II→III)가 있고, 판이 끝날 때 누적 기록을 더한 뒤 닿은 단계를 알려 준다.
// 보상(도감 카드)은 업적 창에서 '받기'를 눌러 한 단계씩 받는다. 받은 단계마다 업적 점수 10점, 점수 상자에서 엽전.
// 저장: save.achievements { 줄 id: 받은 단계 수 }, save.achChest(받은 점수 상자 수),
//       save.totals { kills, golden, mythicsUsed, enemyKills{요괴: 수}, waves, awakens, mythics, star3, perfect }
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { MAPS } from '../data/maps.js';
import { ENEMIES } from '../data/enemies.js';
import { ACH_LINES, ACH_POINTS, ACH_CHESTS, DEX_ENEMIES } from '../data/achLines.js';
import { addCards, DEX_MAX } from './dex.js';
import { addCoins } from './shop.js';
import { addDia } from './wallet.js';
import { TITLES } from '../data/titles.js';
import { DEX_MILESTONES } from '../data/dexbook.js';
import { stagesFromGame } from './dexbook.js';
import { emptyTotals } from '../storage.js';

const clearedMaps = (save) => MAPS.filter((m) => save.records?.[m.id]?.stars > 0).length;
const totalStars = (save) => MAPS.reduce((s, m) => s + (save.records?.[m.id]?.stars ?? 0), 0);
const endlessBest = (save) => Math.max(0, ...MAPS.map((m) => save.records?.[m.id]?.endlessBest ?? 0));
const maxDexLevel = (save) => Math.min(DEX_MAX, Math.max(0, ...Object.values(save.dex ?? {})));
const tot = (save, k) => save.totals?.[k] ?? 0;
const kills = (save) => save.totals?.enemyKills ?? {};
export const seenEnemies = (save) => DEX_ENEMIES.filter((id) => kills(save)[id] > 0).length;
const bossTypes = (save) => Object.entries(kills(save)).filter(([id, n]) => ENEMIES[id]?.boss && n > 0).length;
const dexTotal = (save) => Object.values(save.dex ?? {}).reduce((s, n) => s + (Number(n) || 0), 0);
const mapStars = (id) => (s) => s.records?.[id]?.stars ?? 0;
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
  // §109
  summons: (s) => tot(s, 'summons'),
  merges: (s) => tot(s, 'merges'),
  gold: (s) => tot(s, 'gold'),
  upgrades: (s) => tot(s, 'upgrades'),
  bossTypes,
  luck: (s) => tot(s, 'luck'),
  skips: (s) => tot(s, 'skips'),
  plays: (s) => tot(s, 'plays'),
  feeds: (s) => tot(s, 'feeds'),
  dexTotal,
  attendance: (s) => s.att?.total ?? 0,
  dailyWins: (s) => tot(s, 'dailyWins'),
  dailyBest: (s) => Math.max(tot(s, 'dailyBest'), s.daily?.streak ?? 0),
  lastStand: (s) => tot(s, 'lastStand'),
  noSell: (s) => tot(s, 'noSell'),
  ...Object.fromEntries(Object.keys(MYTHICS).map((id) => [`made_${id}`, (s) => s.totals?.made?.[id] ?? 0])),
  ...Object.fromEntries(MAPS.map((m) => [`map_${m.id}`, mapStars(m.id)])),
};

export const ACHIEVEMENTS = ACH_LINES.map((a) => ({ ...a, have: HAVE[a.id] }));
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);
const byId = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
export const tierCount = () => ACHIEVEMENTS.reduce((s, a) => s + a.tiers.length, 0);

export { emptyTotals };

// 판이 끝날 때 누적 기록을 더한다. run: { won, endless, wave, daily }
export function addTotals(save, game, run = {}) {
  const t = { ...emptyTotals(), ...(save.totals ?? {}) };
  const used = new Set(t.mythicsUsed);
  for (const id of Object.keys(game.stats?.damage ?? {})) if (MYTHICS[id]) used.add(id);
  const enemyKills = { ...t.enemyKills };
  for (const [id, n] of Object.entries(game.killsBy ?? {})) if (ENEMIES[id] && n > 0) enemyKills[id] = (enemyKills[id] ?? 0) + n;
  const c = game.counters ?? {};
  const won = run.won && !run.endless;
  const perfect = won && game.lives >= 20 ? 1 : 0;
  const made = { ...t.made };
  for (const id of Object.keys(MYTHICS)) if (c[`m_${id}`] > 0) made[id] = (made[id] ?? 0) + c[`m_${id}`];
  const add = (k, n) => t[k] + Math.max(0, Math.floor(n ?? 0));
  return {
    ...save,
    stages: stagesFromGame(save, game),
    totals: {
      kills: add('kills', c.kills), golden: add('golden', c.golden), mythicsUsed: [...used], enemyKills,
      waves: add('waves', run.wave), awakens: add('awakens', c.awakens),
      mythics: add('mythics', c.mythics), star3: add('star3', c.star3), perfect: t.perfect + perfect,
      // §109
      summons: add('summons', game.summons), merges: add('merges', c.merges), gold: add('gold', c.gold),
      upgrades: add('upgrades', c.upgrades), luck: add('luck', c.luck), skips: add('skips', c.skips),
      feeds: add('feeds', c.feeds), plays: t.plays + 1, made,
      lastStand: t.lastStand + (won && game.lives <= 3 ? 1 : 0),
      noSell: t.noSell + (won && !(c.sells > 0) ? 1 : 0),
      dailyWins: t.dailyWins + (run.daily && run.won ? 1 : 0),
      dailyBest: Math.max(t.dailyBest, save.daily?.streak ?? 0),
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

// 받기: 다음 단계 하나의 보상(카드·엽전·다이아·칭호)을 넣는다. 받을 것이 없으면 null
export function claim(save, id, rng = Math.random) {
  const a = byId[id];
  if (!a) return null;
  const tier = claimedOf(save, id);
  if (tier >= reachedOf(save, a)) return null;
  const reward = a.tiers[tier].reward;
  const cards = rewardCards(reward, rng);
  const added = addCards({ ...save, achievements: { ...(save.achievements ?? {}), [id]: tier + 1 } }, cards);
  let next = added.save;
  if (reward.coins) next = addCoins(next, reward.coins);
  if (reward.dia) next = addDia(next, reward.dia);
  return { save: next, cards, ready: added.ready, tier, coins: reward.coins ?? 0, dia: reward.dia ?? 0, title: reward.title ?? null };
}

// 가진 칭호: 받은 업적 단계에 붙은 칭호 (§111에서 산 칭호도 더한다)
export function ownedTitles(save) {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    const n = claimedOf(save, a.id);
    for (let i = 0; i < n; i++) if (a.tiers[i].reward.title) out.push(a.tiers[i].reward.title);
  }
  // 도감 점수 보상(§110)의 칭호
  DEX_MILESTONES.slice(0, Number(save.dexMs) || 0).forEach((m) => { if (m.title && !out.includes(m.title)) out.push(m.title); });
  for (const id of save.titles ?? []) if (TITLES[id] && !out.includes(id)) out.push(id);
  return out;
}
// 칭호 달기(null이면 빼기). 가지지 않은 칭호면 null
export function setTitle(save, id) {
  if (id === null) return { ...save, title: null };
  return ownedTitles(save).includes(id) ? { ...save, title: id } : null;
}

// 업적 점수 상자: 다음 상자와 받을 수 있는지 (엽전 또는 다이아)
export function nextChest(save) {
  const i = Number(save.achChest) || 0;
  const c = ACH_CHESTS[i];
  if (!c) return { index: i, ready: false, done: true, points: ACH_CHESTS.at(-1).points, coins: 0, dia: 0 };
  return { index: i, ready: achPoints(save) >= c.points, done: false, points: c.points, coins: c.coins ?? 0, dia: c.dia ?? 0 };
}
export function claimChest(save) {
  const n = nextChest(save);
  if (!n.ready) return null;
  let next = { ...save, achChest: n.index + 1 };
  if (n.coins) next = addCoins(next, n.coins);
  if (n.dia) next = addDia(next, n.dia);
  return { save: next, coins: n.coins, dia: n.dia };
}

// 모두 받기(§119): 받을 수 있는 단계를 모두 받고 점수 상자까지 연다. 받을 게 없으면 null
export function claimAll(save, rng = Math.random) {
  const out = { save, count: 0, coins: 0, dia: 0, cards: {}, titles: [] };
  const add = (r) => { out.save = r.save; out.coins += r.coins; out.dia += r.dia; };
  for (const { id, count } of claimable(save)) {
    for (let i = 0; i < count; i++) {
      const r = claim(out.save, id, rng);
      add(r);
      out.count += 1;
      for (const [k, n] of Object.entries(r.cards)) out.cards[k] = (out.cards[k] ?? 0) + n;
      if (r.title) out.titles.push(r.title);
    }
  }
  for (let r = claimChest(out.save); r; r = claimChest(out.save)) add(r);
  return out.save === save ? null : out;
}
