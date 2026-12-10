// 생성한 길 후보를 균형 봇으로 돌려 승률을 재고, 목표 승률 안에 드는 것만 고른다.
// 사용: node tools/maps/pick.mjs <맵 id> <후보 수> <판 수> [씨앗]  → JSON 줄(승률 포함)
import { MAPS } from '../../js/data/maps.js';
import { generate } from './gen.mjs';
import { play } from '../sim/bot.mjs';

const [id, n = '30', games = '20', seed = '7'] = process.argv.slice(2);
const base = MAPS.find((m) => m.id === id);
for (const c of generate(id, Number(n), Number(seed))) {
  const map = { ...base, waypoints: c.waypoints, blocks: c.blocks };
  let wins = 0, lives = 0;
  for (let i = 0; i < Number(games); i++) { const r = play(map, 1000 + i * 31); if (r.won) { wins++; lives += r.lives; } }
  console.log(JSON.stringify({ ...c, win: wins / Number(games), lives: wins ? +(lives / wins).toFixed(1) : 0 }));
}
