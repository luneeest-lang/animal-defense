// 길 모양마다 몬스터 체력 배율을 찾는다: 지금 배율 둘레 다섯 값에서 균형 봇을 돌리고, 모든 판에 승률 곡선을 맞춰 목표 승률이 되는 배율(0.05 단위)을 고른다
// 사용: node tools/maps/calibrate.mjs <맵 id> [배율마다 판 수=24] [나눠 돌리기 k/n=0/1]  → "번호 배율 | 배율:승률 ..." 줄. 결과는 data/maps.js layouts에 손으로 옮긴다
import { MAPS } from '../../js/data/maps.js';
import { withLayout } from '../../js/core/layouts.js';
import { play } from '../sim/bot.mjs';

// 목표 승률(docs/art-bible.md 6절)과 배율 범위
export const TARGET = { meadow: { win: 0.97, lo: 0.6, hi: 1.0 }, forest: { win: 0.8, lo: 0.8, hi: 3 }, canyon: { win: 0.54, lo: 1.0, hi: 4 }, snow: { win: 0.4, lo: 1.5, hi: 5 } };
const STEPS = [0.8, 0.95, 1.1, 1.25, 1.45];

const [id, games = '24', part = '0/1'] = process.argv.slice(2);
const [k, n] = part.split('/').map(Number);
const base = MAPS.find((m) => m.id === id);
const T = TARGET[id];

// 승률 = 1 / (1 + (배율/가운데)^기울기). 가장 그럴듯한 가운데와 기울기를 찾는다
export function fit(points) {
  let best = { score: -Infinity };
  for (let slope = 3; slope <= 20; slope += 0.5) for (let mid = 0.5; mid <= 8; mid *= 1.01) {
    let score = 0;
    for (const { hp, won, of } of points) { const p = Math.min(0.995, Math.max(0.005, 1 / (1 + (hp / mid) ** slope))); score += won * Math.log(p) + (of - won) * Math.log(1 - p); }
    if (score > best.score) best = { score, mid, slope };
  }
  return best;
}

base.layouts.forEach((_, i) => {
  if (i % n !== k) return;
  const map = withLayout(base, i);
  const points = STEPS.map((s, j) => {
    const hp = map.hpMult * s;
    let won = 0;
    for (let g = 0; g < Number(games); g++) if (play({ ...map, hpMult: hp }, 1000 + (j * 100 + g) * 31).won) won++;
    return { hp, won, of: Number(games) };
  });
  const { mid, slope } = fit(points);
  const hp = Math.min(T.hi, Math.max(T.lo, mid * (1 / T.win - 1) ** (1 / slope)));
  console.log(i, Math.round(hp * 20) / 20, '|', points.map((p) => `${p.hp.toFixed(2)}:${(p.won / p.of).toFixed(2)}`).join(' '));
});
