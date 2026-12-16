// 길 모양마다 몬스터 체력 배율을 찾는다: 균형 봇 승률이 맵 목표에 가장 가까운 배율(0.05 단위)
// 사용: node tools/maps/calibrate.mjs <맵 id> [판 수=40]  → "번호 배율 승률" 줄. 결과는 data/maps.js layouts에 손으로 옮긴다
import { MAPS } from '../../js/data/maps.js';
import { withLayout } from '../../js/core/layouts.js';
import { play } from '../sim/bot.mjs';

// 목표 승률(docs/art-bible.md 6절)과 배율 범위
export const TARGET = { meadow: { win: 0.97, lo: 0.6, hi: 1.0 }, forest: { win: 0.83, lo: 0.8, hi: 2.2 }, canyon: { win: 0.5, lo: 1.0, hi: 3.5 }, snow: { win: 0.35, lo: 1.5, hi: 5 } };

const [id, games = '40'] = process.argv.slice(2);
const base = MAPS.find((m) => m.id === id);
const T = TARGET[id];
const rate = (map, hp) => {
  const m = { ...map, hpMult: hp };
  let w = 0;
  for (let i = 0; i < Number(games); i++) if (play(m, 1000 + i * 31).won) w++;
  return w / Number(games);
};
base.layouts.forEach((_, i) => {
  const map = withLayout(base, i);
  // 이분 탐색: 배율이 오르면 승률이 내려간다
  let lo = T.lo, hi = T.hi;
  if (rate(map, hi) >= T.win) { console.log(i, hi, rate(map, hi)); return; }
  for (let k = 0; k < 6; k++) {
    const mid = (lo + hi) / 2;
    if (rate(map, mid) >= T.win) lo = mid; else hi = mid;
  }
  const hp = Math.round(lo * 20) / 20;
  console.log(i, hp, rate(map, hp));
});
