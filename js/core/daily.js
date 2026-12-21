// 오늘의 도전 (§81, data/daily.js): 날짜로 맵·길 모양·규칙을 정하고, 판을 만들고, 연속 기록과 엽전을 계산한다.
// 기록(save)은 바꾸지 않고 새 기록을 돌려준다.
import { MAPS } from '../data/maps.js';
import { DAILY_RULES, DAILY_RULE_IDS, DAILY_WAVES, DAILY_REWARD, DAILY_STREAK_GOAL } from '../data/daily.js';
import { SHOP } from '../data/shop.js';
import { withLayout } from './layouts.js';
import { buildWaves } from './waves.js';
import { createGame, CONFIG } from './game.js';
import { rollSchedule } from './missions.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const dayNumber = (date) => Math.floor(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86400000);
const fromDay = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
export const yesterdayOf = (date) => fromDay(dayNumber(date) - 1);

// 문자열 해시 (길 모양 고르기용)
function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// 그날의 판. 규칙은 8일마다 한 바퀴 돌며(이틀 연속 같은 규칙 없음) 바퀴마다 순서가 밀린다. 맵도 날마다 돈다
const DAILY_MAPS = 3;

export function dailyFor(date) {
  const d = dayNumber(date);
  const n = DAILY_RULE_IDS.length;
  const rule = DAILY_RULE_IDS[(((d * 5 + Math.floor(d / n)) % n) + n) % n];
  // 오늘의 도전은 처음 세 맵에서만 (설산(§91)을 넣어도 날짜별 맵이 바뀌지 않게)
  const m = DAILY_MAPS;
  const mapIndex = (((d * 2 + Math.floor(d / m)) % m) + m) % m;
  const layout = hash(date) % MAPS[mapIndex].layouts.length;
  return { date, mapIndex, layout, rule };
}

// 도전 판을 만든다: 20웨이브, 황금 몬스터·미션 일정, 규칙의 시작 값(생명·골드·몬스터 속도)
export function createDailyGame(date, opts = {}) {
  return createChallengeGame(dailyFor(date), opts);
}

// 정해진 맵·길 모양·규칙으로 도전 판을 만든다 (균형 시뮬레이션도 쓴다)
export function createChallengeGame(d, { dex = {}, rng = Math.random } = {}) {
  const date = d.date;
  const waves = buildWaves(MAPS[d.mapIndex]).slice(0, DAILY_WAVES);
  const game = createGame(withLayout(MAPS[d.mapIndex], d.layout), waves, { dex });
  game.schedule = rollSchedule(rng, waves);
  game.daily = { date, rule: d.rule };
  const fx = DAILY_RULES[d.rule].fx;
  if (fx.lives) game.lives = fx.lives;
  if (fx.startGoldMult) game.gold = CONFIG.startGold * fx.startGoldMult;
  if (fx.enemySpeed) game.mods.enemySpeed *= fx.enemySpeed;
  return game;
}

export const defaultDaily = () => ({ last: null, streak: 0 });

export function cleanDaily(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.last !== 'string' || !DAY_RE.test(raw.last)) return defaultDaily();
  return { last: raw.last, streak: Number.isInteger(raw.streak) && raw.streak > 0 ? Math.min(raw.streak, 99999) : 0 };
}

// 지금 보여 줄 연속 성공 일수: 오늘이나 어제 성공했으면 이어지고, 아니면 0
export function dailyStreak(save, today) {
  const d = cleanDaily(save.daily);
  return d.last === today || d.last === yesterdayOf(today) ? d.streak : 0;
}

// 도전 성공을 기록한다. first: 오늘 첫 성공(보상), mythicCard: 연속 7일마다 신화 카드
export function recordDaily(save, today) {
  const d = cleanDaily(save.daily);
  if (d.last === today) return { save, first: false, streak: d.streak, mythicCard: false };
  const streak = d.last === yesterdayOf(today) ? d.streak + 1 : 1;
  return { save: { ...save, daily: { last: today, streak } }, first: true, streak, mythicCard: streak % DAILY_STREAK_GOAL === 0 };
}

// 도전 판의 엽전: 웨이브 몫 + (오늘 첫 성공이면) 도전 보상 + 업적
export function dailyCoins({ wave, won, first, achievements }) {
  const lines = [];
  const add = (key, amount, extra = {}) => { if (amount > 0) lines.push({ key, amount, ...extra }); };
  add('wave', Math.round(wave * SHOP.earn.wave), { wave });
  if (won && first) add('challenge', DAILY_REWARD);
  add('ach', achievements * SHOP.earn.ach, { count: achievements });
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
}
