// 균형 시뮬레이션: 보통 사람처럼 노는 봇으로 맵마다 여러 판을 돌려 승률을 잰다.
// 사용: node tools/sim/balance.mjs [판 수=40] [맵 id...]   (맵 id를 안 주면 메뉴 맵 3개)
//   예: node tools/sim/balance.mjs 40 proto-minhwa
// 봇: 빈 자리가 있으면 소환 → 같은 동물·같은 단계 짝은 바로 합성 → 신화는 되는 대로 조합 →
//     자리가 꽉 차거나 동물이 14마리 넘으면 가장 많은 동물을 강화 → 카드는 무작위. 웨이브는 기다렸다 시작.
// 목표(docs/art-bible.md 6절): 초급 약 100%, 중급 약 85%, 고급 약 50%. 봇이 바뀌면 기준값을 다시 잰다.
import { MAPS, PROTO_MAPS } from '../../js/data/maps.js';
import { MYTHICS } from '../../js/data/mythics.js';
import {
  createGame, summonTower, summonCost, emptyCells, canMerge, mergeTowers, upgradeCost, upgradeAnimal, chooseCard, step,
} from '../../js/core/game.js';
import { canCraft, craftMythic } from '../../js/core/mythics.js';

const N = Number(process.argv[2] || 40);
const ids = process.argv.slice(3);
const ALL = [...MAPS, ...Object.values(PROTO_MAPS)];
const maps = ids.length ? ALL.filter((m) => ids.includes(m.id)) : MAPS;
// 실험용: HPM=2.0 이면 고른 맵의 몬스터 체력 배율을 바꿔 잰다(데이터 파일은 그대로)
if (process.env.HPM) for (const m of maps) m.hpMult = Number(process.env.HPM);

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

function play(map, seed) {
  const rng = seeded(seed);
  Math.random = seeded(seed * 7919 + 1);
  const g = createGame(map);
  let t = 0;
  while (g.status === 'running' && t < 60 * 60) {
    act(g, rng);
    for (let i = 0; i < 10 && g.status === 'running' && !g.cardChoices; i++) { step(g, 0.05); t += 0.05; }
  }
  return { won: g.status === 'won', wave: g.waveNumber, lives: g.lives, mythics: g.towers.filter((x) => x.mythic).length };
}

for (const map of maps) {
  const res = [];
  for (let i = 0; i < N; i++) res.push(play(map, 1000 + i * 31));
  const wins = res.filter((r) => r.won);
  const lost = res.filter((r) => !r.won).map((r) => r.wave);
  const avg = (a) => (a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : '-');
  console.log(`${map.id.padEnd(13)} 승률 ${Math.round((wins.length / N) * 100)}% (${wins.length}/${N})  이긴 판 남은 생명 ${avg(wins.map((r) => r.lives))}  진 웨이브 평균 ${avg(lost)}  신화 평균 ${avg(res.map((r) => r.mythics))}`);
}
