// 랭킹 규칙(§140): 기간·점수·말이 안 되는 점수 거르기·보상. 게임과 랭킹 서버(server/)가 같은 파일을 쓴다. 화면을 모르는 순수 코드
// 순위표 이름(board): 'day:날짜'(오늘의 도전, 한국 날짜) · 'endless:월요일'(무한 도전, 한 주)
import { MAPS } from '../data/maps.js';
import { DAILY_RULES, DAILY_WAVES } from '../data/daily.js';
import { dailyFor } from './daily.js';
import { weekOf } from './quests.js';
import { spawnSchedule, waveAt, buildWaves } from './waves.js';
import { CONFIG } from './game.js';
import { addDia } from './wallet.js';

const DAY = 86400000;
const KST = 9 * 3600000;
export const RANK = {
  kinds: ['day', 'endless'],
  top: 50, // 보여 주는 사람 수
  grace: 3600000, // 기간이 끝나기 전에 시작한 판을 한 시간 더 받는다. 그 뒤에 보상이 열린다
  minDia: 10, // 이만큼 모여야 다이아 보상
  top3: { dia: 30 }, top10: { dia: 15 }, join: { coins: 50 },
  maxRate: 3.9, // 가장 빠른 배속에서 1초에 흐르는 게임 시간(3배 × GAME_SPEED 1.3)
  maxWave: 500,
};
// 무한 도전은 맵마다 어려움이 달라 점수를 더 준다 (균형 봇이 닿는 웨이브의 비율에 맞춤)
export const MAP_RATE = { meadow: 1, forest: 1.1, canyon: 1.25, snow: 1.35 };

export const kstDay = (now) => new Date(now + KST).toISOString().slice(0, 10);
export const boardNow = (kind, now) => (kind === 'day' ? `day:${kstDay(now)}` : `endless:${weekOf(kstDay(now))}`);
const kindOf = (board) => board.split(':')[0];
const dayOf = (board) => board.split(':')[1];
export function isBoard(board) {
  if (typeof board !== 'string' || !/^(day|endless):\d{4}-\d{2}-\d{2}$/.test(board)) return false;
  const day = dayOf(board);
  const t = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === day && (kindOf(board) === 'day' || weekOf(day) === day);
}
export const boardEnd = (board) => Date.parse(`${dayOf(board)}T00:00:00Z`) - KST + (kindOf(board) === 'day' ? DAY : 7 * DAY);

const livesOf = (board) => DAILY_RULES[dailyFor(dayOf(board)).rule].fx.lives ?? CONFIG.startLives;

// run: { wave 막은 웨이브, lives 남은 생명(졌으면 0), time 게임 시간(초), map 무한 도전의 맵 }
export function scoreOf(board, { wave, lives = 0, time = 0, map }) {
  if (kindOf(board) === 'endless') return Math.round(wave * 10 * (MAP_RATE[map] ?? 1));
  if (wave < DAILY_WAVES || lives <= 0) return wave * 50;
  // 깬 판: 1,000점 + 남은 생명 400점까지 + 빨리 깬 만큼 1초에 1점
  return wave * 50 + Math.round((lives / livesOf(board)) * 400) + Math.max(0, Math.min(1000, Math.round(1300 - time)));
}

// 그 웨이브까지 요괴가 다 나오는 데 드는 가장 짧은 게임 시간. 다음 웨이브는 앞 웨이브를 다 잡아야 시작된다
const spans = new Map();
export function minSeconds(mapId, wave) {
  const map = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
  if (!spans.has(map.id)) spans.set(map.id, [0]);
  const sum = spans.get(map.id);
  const base = sum.length <= wave ? buildWaves(map) : null;
  while (sum.length <= wave) {
    const n = sum.length;
    sum.push(sum[n - 1] + Math.max(0, ...spawnSchedule(base[n - 1] ?? waveAt(n, map)).map((s) => s.at)));
  }
  return sum[wave];
}

// 말이 되는 판이면 null, 아니면 까닭. elapsed: 서버가 잰, 시작하고 실제로 흐른 초
export function checkRun(board, { wave, lives, time, map }, elapsed) {
  const day = kindOf(board) === 'day';
  if (!Number.isInteger(wave) || wave < 0 || wave > (day ? DAILY_WAVES : RANK.maxWave)) return 'wave';
  if (!day && !MAPS.some((m) => m.id === map)) return 'map';
  if (!Number.isInteger(lives)) return 'lives';
  if (day && wave === DAILY_WAVES ? lives < 1 || lives > livesOf(board) : lives !== 0) return 'lives';
  if (typeof time !== 'number' || !Number.isFinite(time) || time < 0 || time > 1e6) return 'time';
  const mapId = day ? MAPS[dailyFor(dayOf(board)).mapIndex].id : map;
  if (time < minSeconds(mapId, wave) * 0.95) return 'time';
  if (elapsed < (time / RANK.maxRate) * 0.9) return 'fast';
  return null;
}

export function tierOf(rank, total) {
  if (total >= RANK.minDia) {
    if (rank <= 3) return { id: 'top3', dia: RANK.top3.dia, coins: 0 };
    if (rank <= Math.ceil(total / 10)) return { id: 'top10', dia: RANK.top10.dia, coins: 0 };
  }
  return { id: 'join', dia: 0, coins: RANK.join.coins };
}

// save.rank = { got: 보상을 받은 순위표 이름(최근 20개) }
export const defaultRank = () => ({ got: [] });
export const cleanRank = (raw) => ({ got: Array.isArray(raw?.got) ? [...new Set(raw.got.filter(isBoard))].slice(-20) : [] });
export const mergeRank = (a, b) => cleanRank({ got: [...cleanRank(a).got, ...cleanRank(b).got].sort((x, y) => boardEnd(x) - boardEnd(y)) });
export function claimRank(save, { board, rank, total }) {
  const { got } = cleanRank(save.rank);
  if (!isBoard(board) || got.includes(board)) return null;
  const { dia, coins } = tierOf(rank, total);
  let next = { ...save, rank: cleanRank({ got: [...got, board] }) };
  if (coins) next = { ...next, shop: { ...next.shop, coins: next.shop.coins + coins } };
  if (dia) next = addDia(next, dia);
  return { save: next, dia, coins };
}

// 이어하기 저장을 거친 판도 게임 시간을 이어서 센다
export const gameSeconds = (game) => (game.past ?? 0) + game.time;
const waveDone = (game) => (game.status === 'won' ? game.waveNumber : Math.max(0, game.waveNumber - 1));
// 광고·다이아 이어하기 전에 부른다: 랭킹에는 처음 진 때까지만 올라간다(돈으로 순위를 살 수 없게)
export function rankMark(game) { game.rankMark ??= { wave: waveDone(game), time: Math.round(gameSeconds(game)) }; }
export const rankRun = (game) => (game.rankMark ? { ...game.rankMark, lives: 0, map: game.map.id }
  : { wave: waveDone(game), lives: game.status === 'won' ? game.lives : 0, time: Math.round(gameSeconds(game)), map: game.map.id });
