// 균형 봇: 보통 사람처럼 노는 봇 한 판 (tools/sim/balance.mjs, tools/maps/pick.mjs가 같이 쓴다)
import { MYTHICS } from '../../js/data/mythics.js';
import {
  createGame, summonTower, summonCost, emptyCells, canMerge, mergeTowers, upgradeCost, upgradeAnimal, chooseCard, chooseTrait, step,
} from '../../js/core/game.js';
import { positionAt } from '../../js/core/path.js';
import { skillList, castSkill } from '../../js/core/skills.js';
import { ENEMIES } from '../../js/data/enemies.js';
import { canCraft, craftMythic, canFeed, feedMythic } from '../../js/core/mythics.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

// 봇이 채우는 자리 수. 넓은 맵에서는 사람도 더 많이 세워 둔다
const CAP = Number(process.env.CAP || 20);
// 자리 점수: 그 칸에서 닿는 길의 길이. 합칠 때 사람처럼 길이 많이 닿는 칸 쪽으로 합친다
const REACH = 2.6;
const roads = new WeakMap();
function seat(g, t) {
  if (process.env.NOSEAT) return 0;
  if (!roads.has(g)) {
    const road = [];
    for (let d = 0; d <= g.length; d += 0.25) road.push(positionAt(g.points, d));
    roads.set(g, { road, memo: {} });
  }
  const { road, memo } = roads.get(g);
  const key = `${t.col},${t.row}`;
  return memo[key] ??= road.filter((p) => (p.x - t.col - 0.5) ** 2 + (p.y - t.row - 0.5) ** 2 <= REACH ** 2).length;
}

function mergeAll(g, rng) {
  for (;;) {
    const ts = g.towers.filter((t) => !t.mythic);
    let best = null;
    for (const a of ts) for (const b of ts) {
      if (a !== b && (!best || seat(g, b) > best.at) && canMerge(g, a.id, b.id)) best = { a, b, at: seat(g, b) };
    }
    if (!best) return;
    mergeTowers(g, best.a.id, best.b.id, rng);
  }
}

// 신수 먹이기(§89): 칸이 꽉 차면(봇은 14마리까지만 둔다) 가장 낮은 단계 정령을 별이 덜 찬 신수에게 먹인다 (사람이 자리를 비우듯)
function feedSpare(g) {
  if (emptyCells(g).length > 0 && g.towers.length < CAP) return false;
  const mythic = g.towers.filter((t) => t.mythic).sort((a, b) => (a.stars ?? 0) - (b.stars ?? 0))[0];
  if (!mythic) return false;
  const spare = g.towers.filter((t) => !t.mythic && t.level < 3).sort((a, b) => a.level - b.level)[0];
  if (!spare || !canFeed(g, spare.id, mythic.id)) return false;
  return !!feedMythic(g, spare.id, mythic.id);
}

// 필살기(§129): 요괴가 6마리 넘거나, 보스가 있거나, 길의 70%를 넘어온 요괴가 있으면 찬 것을 하나 쓴다
function useSkill(g) {
  if (process.env.NOSKILL) return;
  const danger = g.enemies.length >= 6 || g.enemies.some((e) => ENEMIES[e.type].boss || e.dist > g.length * 0.7);
  if (danger) for (const s of skillList(g)) if (s.ready && castSkill(g, s.id)) return;
}

function act(g, rng) {
  useSkill(g);
  if (g.cardChoices) chooseCard(g, g.cardChoices[Math.floor(rng() * g.cardChoices.length)]);
  while (g.traitChoice) chooseTrait(g, rng() < 0.5 ? 'a' : 'b');
  for (const id of Object.keys(MYTHICS)) if (canCraft(g, id)) craftMythic(g, id);
  mergeAll(g, rng);
  for (let guard = 0; guard < 20; guard++) {
    const free = emptyCells(g).length;
    if (free > 0 && g.towers.length < CAP && g.gold >= summonCost(g)) {
      summonTower(g, rng);
      mergeAll(g, rng);
      continue;
    }
    if (g.gold >= summonCost(g) && feedSpare(g)) continue;
    // 가장 많은 동물 종류를 강화
    const counts = {};
    for (const t of g.towers) if (!t.mythic) counts[t.type] = (counts[t.type] ?? 0) + 2 ** t.level;
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k]) => k)
      .find((k) => upgradeCost(g, k) !== null && upgradeCost(g, k) <= g.gold);
    if (best) { upgradeAnimal(g, best); continue; }
    if (free > 0 && g.gold >= summonCost(g)) { summonTower(g, rng); mergeAll(g, rng); continue; }
    break;
  }
}

// make: 판을 만드는 함수(오늘의 도전 시뮬레이션). 없으면 보통 판
export function play(map, seed, make = () => createGame(map)) {
  const rng = seeded(seed);
  Math.random = seeded(seed * 7919 + 1);
  const g = make();
  let t = 0;
  while (g.status === 'running' && t < 60 * 60) {
    act(g, rng);
    for (let i = 0; i < 10 && g.status === 'running' && !g.cardChoices && !g.traitChoice; i++) { step(g, 0.05); t += 0.05; }
  }
  return { won: g.status === 'won', wave: g.waveNumber, lives: g.lives, mythics: g.towers.filter((x) => x.mythic).length, stars: g.towers.reduce((s, x) => s + (x.stars ?? 0), 0) };
}

