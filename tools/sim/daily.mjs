// 오늘의 도전 균형(§81): 규칙 × 맵마다 봇이 여러 판(길 모양은 돌아가며)을 해서 승률을 잰다.
// 사용: node tools/sim/daily.mjs [판 수=24]   목표: 규칙마다 평균 약 60~85% (매일 하는 짧은 판이라 보통 판보다 쉽게)
import { MAPS } from '../../js/data/maps.js';
import { DAILY_RULE_IDS } from '../../js/data/daily.js';
import { createChallengeGame } from '../../js/core/daily.js';
import { play } from './bot.mjs';

const N = Number(process.argv[2] || 24);
const rows = [];
const only = process.argv.slice(3);
for (const rule of DAILY_RULE_IDS.filter((r) => !only.length || only.includes(r))) {
  const rates = MAPS.map((m, mapIndex) => {
    let won = 0;
    for (let k = 0; k < N; k++) {
      const layout = k % m.layouts.length;
      if (play(null, 1000 + k, () => createChallengeGame({ date: '2027-01-01', mapIndex, layout, rule })).won) won++;
    }
    return won / N;
  });
  const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
  rows.push(rule);
  console.log(`${rule.padEnd(11)} ${MAPS.map((m, i) => `${m.id} ${Math.round(rates[i] * 100)}%`).join('  ')}  평균 ${Math.round(avg * 100)}%`);
}
