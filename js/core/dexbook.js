// 도감 넓히기(§110): 정령 단계 칸, 요괴 처치 별, 도감 점수 보상
// 저장: save.stages { 정령: 연 단계 비트(아기 1·청년 2·성체 4·각성 8) }, save.ystars { 요괴: 받은 별 수 }, save.dexMs(받은 점수 보상 수)
// 판 안에서는 game.counters.s_<정령>에 같은 비트를 모으고(이어하기 저장 때문에 정수 한 칸), 판이 끝나면 save.stages에 합친다.
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { ENEMIES } from '../data/enemies.js';
import { DEX_ENEMIES } from '../data/achLines.js';
import { STAR_GOALS, STAR_REWARDS, SCORE, DEX_MILESTONES } from '../data/dexbook.js';
import { addCards, DEX_IDS, DEX_MAX } from './dex.js';
import { addCoins } from './shop.js';
import { addDia } from './wallet.js';

export { DEX_MILESTONES, STAR_REWARDS };
export const STAGE_SPIRITS = Object.keys(TOWERS);
export const STAGES = 4;

export const stageOpen = (save, id, level) => ((save.stages?.[id] ?? 0) & (1 << level)) !== 0;
const bits = (n) => { let c = 0; for (let k = 0; k < STAGES; k++) if (n & (1 << k)) c++; return c; };
export const stagesOpen = (save) => STAGE_SPIRITS.reduce((s, id) => s + bits(save.stages?.[id] ?? 0), 0);
// 두 비트 묶음 합치기 (판 끝·두 기기)
export function mergeStages(a = {}, b = {}) {
  const out = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) out[id] = (a[id] ?? 0) | (b[id] ?? 0);
  return out;
}
// 판에서 연 단계를 저장에 더한다 (achievements.addTotals가 부른다)
export function stagesFromGame(save, game) {
  const got = {};
  for (const id of STAGE_SPIRITS) { const m = game.counters?.[`s_${id}`] ?? 0; if (m) got[id] = m & 15; }
  return mergeStages(save.stages ?? {}, got);
}

const rare = (id) => !!(ENEMIES[id]?.boss || ENEMIES[id]?.golden);
export const starGoals = (id) => (rare(id) ? STAR_GOALS.rare : STAR_GOALS.normal);
const killsOf = (save, id) => save.totals?.enemyKills?.[id] ?? 0;
const claimedStars = (save, id) => Math.min(3, Number(save.ystars?.[id]) || 0);
export function starInfo(save, id) {
  const goals = starGoals(id);
  const have = killsOf(save, id);
  const claimed = claimedStars(save, id);
  const reached = goals.filter((g) => have >= g).length;
  return { have, claimed, reached, next: goals[Math.min(claimed, 2)], ready: reached > claimed };
}
export const starsClaimed = (save) => DEX_ENEMIES.reduce((s, id) => s + claimedStars(save, id), 0);
export const starReadyCount = (save) => DEX_ENEMIES.reduce((s, id) => { const i = starInfo(save, id); return s + i.reached - i.claimed; }, 0);

// 별 하나 받기. 받을 것이 없으면 null
export function claimStar(save, id) {
  if (!DEX_ENEMIES.includes(id)) return null;
  const i = starInfo(save, id);
  if (!i.ready) return null;
  const r = STAR_REWARDS[i.claimed];
  let next = { ...save, ystars: { ...(save.ystars ?? {}), [id]: i.claimed + 1 } };
  if (r.coins) next = addCoins(next, r.coins);
  if (r.dia) next = addDia(next, r.dia);
  return { save: next, star: i.claimed + 1, coins: r.coins ?? 0, dia: r.dia ?? 0 };
}

const levelSum = (save) => DEX_IDS.reduce((s, id) => s + Math.min(DEX_MAX, Number(save.dex?.[id]) || 0), 0);
export const dexScore = (save) => stagesOpen(save) * SCORE.stage + starsClaimed(save) * SCORE.star + levelSum(save) * SCORE.level;

export function nextMilestone(save) {
  const i = Number(save.dexMs) || 0;
  const m = DEX_MILESTONES[i];
  if (!m) return { index: i, done: true, ready: false, score: DEX_MILESTONES.at(-1).score };
  return { ...m, index: i, done: false, ready: dexScore(save) >= m.score };
}
export function claimMilestone(save, rng = Math.random) {
  const m = nextMilestone(save);
  if (!m.ready) return null;
  let next = { ...save, dexMs: m.index + 1 };
  const cards = {};
  if (m.coins) next = addCoins(next, m.coins);
  if (m.dia) next = addDia(next, m.dia);
  if (m.mythic) {
    const ids = Object.keys(MYTHICS);
    for (let k = 0; k < m.mythic; k++) { const id = ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))]; cards[id] = (cards[id] ?? 0) + 1; }
    next = addCards(next, cards).save;
  }
  return { save: next, coins: m.coins ?? 0, dia: m.dia ?? 0, cards, title: m.title ?? null };
}
