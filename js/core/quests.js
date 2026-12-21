// 오늘의 임무 규칙 (§114, data/quests.js). 기록(save)은 바꾸지 않고 새 기록을 돌려준다.
// save.quest = { day: 'YYYY-MM-DD'(그 기기 시간), prog: [임무별 진행 3개], got: 받은 임무(비트 0~7), bonus: 셋 다 보너스 받음 0|1 }
// 판이 끝날 때만 쌓인다(main.js). 날이 바뀌면 새 임무 3개로 처음부터.
import { QUESTS, QUEST_COUNT, QUEST_COINS, QUEST_DIA } from '../data/quests.js';
import { ENEMIES } from '../data/enemies.js';
import { addDia } from './wallet.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALL = (1 << QUEST_COUNT) - 1;
const int = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 1e7) : 0);

export const defaultQuest = () => ({ day: null, prog: Array(QUEST_COUNT).fill(0), got: 0, bonus: 0 });

// 날짜 글자로 정해지는 섞기: 같은 날은 어느 기기에서나 같은 임무
function seeded(day) {
  let s = 2166136261;
  for (const ch of day) s = Math.imul(s ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
export function questsOf(day) {
  const rng = seeded(String(day));
  const pool = [...QUESTS];
  const out = [];
  while (out.length < QUEST_COUNT) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

// 한 판에서 임무에 쌓일 숫자
export function runStats(game, run = {}) {
  const c = game.counters ?? {};
  let bosses = 0;
  for (const [id, n] of Object.entries(game.killsBy ?? {})) if (ENEMIES[id]?.boss) bosses += int(n);
  return {
    plays: 1, wins: run.won ? 1 : 0, waves: int(run.wave), kills: int(c.kills), bosses, golden: int(c.golden),
    summons: int(game.summons), merges: int(c.merges), mythics: int(c.mythics), feeds: int(c.feeds), upgrades: int(c.upgrades),
  };
}

export function cleanQuest(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.day !== 'string' || !DAY_RE.test(raw.day)) return defaultQuest();
  const prog = Array.from({ length: QUEST_COUNT }, (_, i) => int(Array.isArray(raw.prog) ? raw.prog[i] : 0));
  return { day: raw.day, prog, got: (Number.isInteger(raw.got) ? raw.got : 0) & ALL, bonus: raw.bonus ? 1 : 0 };
}

export function mergeQuest(a, b) {
  const [x, y] = [cleanQuest(a), cleanQuest(b)];
  if (x.day !== y.day) return (x.day ?? '') > (y.day ?? '') ? x : y;
  if (!x.day) return defaultQuest();
  return { day: x.day, prog: x.prog.map((v, i) => Math.max(v, y.prog[i])), got: x.got | y.got, bonus: x.bonus | y.bonus };
}

// 오늘 기록 (지난날 것이면 처음 상태)
const today = (save, day) => { const q = cleanQuest(save.quest); return q.day === day ? q : { ...defaultQuest(), day }; };

// 화면용: list[{ id, icon, goal, have, done, got }], bonusReady, bonusGot
export function questInfo(save, day) {
  const q = today(save, day);
  const list = questsOf(day).map((x, i) => {
    const have = Math.min(q.prog[i], x.goal);
    return { ...x, have, done: have >= x.goal, got: (q.got & (1 << i)) !== 0 };
  });
  return { list, bonusReady: q.got === ALL && !q.bonus, bonusGot: q.bonus === 1 };
}
export const questReadyCount = (save, day) => {
  const info = questInfo(save, day);
  return info.list.filter((x) => x.done && !x.got).length + (info.bonusReady ? 1 : 0);
};

export function addQuestRun(save, day, stats) {
  const q = today(save, day);
  const prog = questsOf(day).map((x, i) => Math.min(1e7, q.prog[i] + int(stats[x.id])));
  return { ...save, quest: { ...q, prog } };
}

export function claimQuest(save, day, i) {
  const info = questInfo(save, day);
  const x = info.list[i];
  if (!x || !x.done || x.got) return null;
  const q = today(save, day);
  const shop = { ...save.shop, coins: (save.shop?.coins ?? 0) + QUEST_COINS };
  return { save: { ...save, shop, quest: { ...q, got: q.got | (1 << i) } }, coins: QUEST_COINS };
}

export function claimQuestBonus(save, day) {
  if (!questInfo(save, day).bonusReady) return null;
  const next = addDia({ ...save, quest: { ...today(save, day), bonus: 1 } }, QUEST_DIA);
  return { save: next, dia: QUEST_DIA };
}
