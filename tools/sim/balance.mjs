// 균형 시뮬레이션: 보통 사람처럼 노는 봇으로 맵마다 여러 판을 돌려 승률을 잰다.
// 사용: node tools/sim/balance.mjs [판 수=40] [맵 id...]   (맵 id를 안 주면 메뉴 맵 3개)
//   예: node tools/sim/balance.mjs 40 canyon
// 봇: 빈 자리가 있으면 소환 → 같은 동물·같은 단계 짝은 바로 합성 → 신화는 되는 대로 조합 →
//     자리가 꽉 차거나 동물이 14마리 넘으면 가장 많은 동물을 강화 → 카드는 무작위. 웨이브는 기다렸다 시작.
// 목표(docs/art-bible.md 6절): 초급 약 100%, 중급 약 85%, 고급 약 50%. 봇이 바뀌면 기준값을 다시 잰다.
import { MAPS } from '../../js/data/maps.js';
import { play } from './bot.mjs';
import { withLayout } from '../../js/core/layouts.js';

// SEED=5000 처럼 주면 다른 판들로 잰다, NOSKILL=1 이면 봇이 필살기를 쓰지 않는다(필살기 전과 견주기)
const SEED = Number(process.env.SEED || 1000);
const N = Number(process.argv[2] || 40);
const ids = process.argv.slice(3);
const maps = ids.length ? MAPS.filter((m) => ids.includes(m.id)) : MAPS;
// 실험용: HPM=2.0 이면 고른 맵의 몬스터 체력 배율을 바꿔 잰다(데이터 파일은 그대로)
if (process.env.HPM) for (const m of maps) m.hpMult = Number(process.env.HPM);

// 길 모양마다 N/8판씩 (맵 전체 승률은 모든 길 모양을 고르게 섞은 값)
for (const base of maps) {
  const map = base;
  const res = [];
  for (let i = 0; i < N; i++) {
    const m = withLayout(base, i % base.layouts.length);
    if (process.env.HPM) m.hpMult = Number(process.env.HPM);
    res.push(play(m, SEED + i * 31));
  }
  const wins = res.filter((r) => r.won);
  const lost = res.filter((r) => !r.won).map((r) => r.wave);
  const avg = (a) => (a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : '-');
  console.log(`${map.id.padEnd(13)} 승률 ${Math.round((wins.length / N) * 100)}% (${wins.length}/${N})  이긴 판 남은 생명 ${avg(wins.map((r) => r.lives))}  진 웨이브 평균 ${avg(lost)}  신화 평균 ${avg(res.map((r) => r.mythics))}`);
}
