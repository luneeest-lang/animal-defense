// 균형 봇: 보통 사람처럼 노는 봇 한 판 (tools/sim/balance.mjs, tools/maps/pick.mjs가 같이 쓴다)
import { MYTHICS } from '../../js/data/mythics.js';
import {
  createGame, summonTower, summonCost, emptyCells, canMerge, mergeTowers, upgradeCost, upgradeAnimal, chooseCard, chooseTrait, step,
} from '../../js/core/game.js';
import { canCraft, craftMythic } from '../../js/core/mythics.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function mergeAll(g, rng) {
  let merged = true;
  while (merged) {
    merged = false;
    const ts = g.towers.filter((t) => !t.mythic);
    outer: for (const a of ts) {
      for (const b of ts) {
        if (a !== b && canMerge(g, a.id, b.id)) {
          mergeTowers(g, a.id, b.id, rng);
          merged = true;
          break outer;
        }
      }
    }
  }
}

function act(g, rng) {
  if (g.cardChoices) chooseCard(g, g.cardChoices[Math.floor(rng() * g.cardChoices.length)]);
  while (g.traitChoice) chooseTrait(g, rng() < 0.5 ? 'a' : 'b');
  for (const id of Object.keys(MYTHICS)) if (canCraft(g, id)) craftMythic(g, id);
  mergeAll(g, rng);
  for (let guard = 0; guard < 20; guard++) {
    const free = emptyCells(g).length;
    if (free > 0 && g.towers.length < 14 && g.gold >= summonCost(g)) {
      summonTower(g, rng);
      mergeAll(g, rng);
      continue;
    }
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
  return { won: g.status === 'won', wave: g.waveNumber, lives: g.lives, mythics: g.towers.filter((x) => x.mythic).length };
}

