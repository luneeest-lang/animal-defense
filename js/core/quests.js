// 임무 규칙 (§114, §119, data/quests.js). 기록(save)은 바꾸지 않고 새 기록을 돌려준다.
// save.quest = { day: 칸, week: 칸 }, 칸 = { key: 그날 또는 그 주 월요일, prog: [임무별 진행 5개], got: 받은 임무 비트, ch: 연 상자 비트 }
// 판이 끝날 때 쌓이고(main.js), 로비에 들어온 날도 센다. 날·주가 바뀌면 그 칸만 처음부터.
import { DAY_FIRST, DAY_LAST, DAY_POOL, WEEK_FIXED, WEEK_POOL, QUEST_COUNT, QUEST_POINT, DAY_CHESTS, WEEK_CHESTS } from '../data/quests.js';
import { ENEMIES } from '../data/enemies.js';
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { addDia, addKeys } from './wallet.js';
import { addCards } from './dex.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const int = (v) => (Number.isInteger(v) && v > 0 ? Math.min(v, 1e7) : 0);
const bits = (v, n) => (Number.isInteger(v) ? v : 0) & ((1 << n) - 1);
const KINDS = ['day', 'week'];
const chestsOf = (kind) => (kind === 'week' ? WEEK_CHESTS : DAY_CHESTS);

const blank = (key = null) => ({ key, prog: Array(QUEST_COUNT).fill(0), got: 0, ch: 0 });
const WEEK_V = 2; // 이번 주 임무 구성(§139). 구성이 바뀌면 올린다
const blankWeek = (key) => ({ ...blank(key), v: WEEK_V });
export const defaultQuest = () => ({ day: blank(), week: blankWeek() });

// 날짜 글자로 정해지는 섞기: 같은 날은 어느 기기에서나 같은 결과 (오늘의 상점도 쓴다)
export function seeded(day) {
  let s = 2166136261;
  for (const ch of day) s = Math.imul(s ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
function pick(key, from, n) {
  const rng = seeded(key);
  const pool = [...from];
  const out = [];
  while (out.length < n) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}
export const questsOf = (day) => [DAY_FIRST, ...pick(String(day), DAY_POOL, QUEST_COUNT - 2), DAY_LAST];
// 그 날짜가 든 주의 임무. fresh: 이번 주에만 나온 것
export const weekQuestsOf = (day) => [...WEEK_FIXED, ...pick(`week ${weekOf(day)}`, WEEK_POOL, QUEST_COUNT - WEEK_FIXED.length).map((q) => ({ ...q, fresh: true }))];
const listOf = (kind, day) => (kind === 'week' ? weekQuestsOf(day) : questsOf(day));

// 그 날짜가 든 주의 월요일
export function weekOf(day) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// 한 판에서 임무에 쌓일 숫자
export function runStats(game, run = {}) {
  const c = game.counters ?? {};
  let bosses = 0;
  for (const [id, n] of Object.entries(game.killsBy ?? {})) if (ENEMIES[id]?.boss) bosses += int(n);
  return {
    plays: 1, wins: run.won ? 1 : 0, waves: int(run.wave), kills: int(c.kills), bosses, golden: int(c.golden),
    summons: int(game.summons), merges: int(c.merges), mythics: int(c.mythics), feeds: int(c.feeds), upgrades: int(c.upgrades), daily: run.daily ? 1 : 0,
  };
}

function cleanPart(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.key !== 'string' || !DAY_RE.test(raw.key)) return blank();
  return { key: raw.key, prog: Array.from({ length: QUEST_COUNT }, (_, i) => int(Array.isArray(raw.prog) ? raw.prog[i] : 0)), got: bits(raw.got, QUEST_COUNT), ch: bits(raw.ch, 3) };
}
// 예전(§114) 하루 3개 기록은 임무 구성이 달라 처음부터 센다
// 이번 주도 §139 앞 기록이면 늘 있는 2개(자리가 같다)만 남기고 바뀐 자리는 처음부터. 연 상자는 그대로
function cleanWeek(raw) {
  const p = { ...cleanPart(raw), v: WEEK_V };
  if (raw?.v === WEEK_V) return p;
  return { ...p, prog: p.prog.map((n, i) => (i < WEEK_FIXED.length ? n : 0)), got: bits(p.got, WEEK_FIXED.length) };
}
export const cleanQuest = (raw) => ({ day: cleanPart(raw?.day), week: cleanWeek(raw?.week) });

function mergePart(x, y) {
  if (x.key !== y.key) return (x.key ?? '') > (y.key ?? '') ? x : y;
  return { ...x, prog: x.prog.map((v, i) => Math.max(v, y.prog[i])), got: x.got | y.got, ch: x.ch | y.ch };
}
export function mergeQuest(a, b) {
  const [x, y] = [cleanQuest(a), cleanQuest(b)];
  return { day: mergePart(x.day, y.day), week: mergePart(x.week, y.week) };
}

// 지금 날짜의 칸 (지난 것이면 처음 상태)
function now(save, day) {
  const q = cleanQuest(save.quest);
  const wk = weekOf(day);
  return { day: q.day.key === day ? q.day : blank(day), week: q.week.key === wk ? q.week : blankWeek(wk) };
}
const addTo = (part, list, stats) => ({ ...part, prog: list.map((x, i) => Math.min(1e7, part.prog[i] + int(stats[x.id]))) });

// 로비에 들어온 날: 오늘 '들어오기'와 이번 주 '들어온 날'을 하루에 한 번 센다. 이미 셌으면 save 그대로
export function touchVisit(save, day) {
  if (cleanQuest(save.quest).day.key === day) return save;
  const q = now(save, day);
  return { ...save, quest: { day: addTo(q.day, questsOf(day), { visit: 1 }), week: addTo(q.week, weekQuestsOf(day), { days: 1 }) } };
}

export function addQuestRun(save, day, stats) {
  const s = touchVisit(save, day);
  const q = now(s, day);
  const run = { ...stats, visit: 0, days: 0 };
  return { ...s, quest: { day: addTo(q.day, questsOf(day), run), week: addTo(q.week, weekQuestsOf(day), run) } };
}

// 화면용: list[{ id, icon, goal, have, done, got }], points, max, chests[{ points, 보상, ready, got }]
export function questInfo(save, day, kind = 'day') {
  const q = now(save, day)[kind];
  const list = listOf(kind, day).map((x, i) => {
    const have = Math.min(q.prog[i], x.goal);
    return { ...x, have, done: have >= x.goal, got: (q.got & (1 << i)) !== 0 };
  });
  const points = list.filter((x) => x.got).length * QUEST_POINT;
  const chests = chestsOf(kind).map((c, i) => { const got = (q.ch & (1 << i)) !== 0; return { ...c, got, ready: !got && points >= c.points }; });
  return { list, points, max: QUEST_COUNT * QUEST_POINT, chests };
}
// 받을 수 있는 임무와 상자 수. kind가 없으면 오늘과 이번 주를 더한다
export function questReadyCount(save, day, kind = null) {
  return (kind ? [kind] : KINDS).reduce((n, k) => {
    const info = questInfo(save, day, k);
    return n + info.list.filter((x) => x.done && !x.got).length + info.chests.filter((c) => c.ready).length;
  }, 0);
}

const patch = (save, day, kind, change) => { const q = now(save, day); return { ...save, quest: { ...q, [kind]: { ...q[kind], ...change(q[kind]) } } }; };

export function claimQuest(save, day, kind, i) {
  const x = questInfo(save, day, kind).list[i];
  if (!x || !x.done || x.got) return null;
  return { save: patch(save, day, kind, (q) => ({ got: q.got | (1 << i) })), points: QUEST_POINT, coins: 0, dia: 0, keys: 0, cards: {} };
}

const pickCards = (pool, n, rng, cards) => { for (let i = 0; i < n; i++) { const id = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]; cards[id] = (cards[id] ?? 0) + 1; } };
export function claimQuestChest(save, day, kind, i, rng = Math.random) {
  const c = questInfo(save, day, kind).chests[i];
  if (!c?.ready) return null;
  const cards = {};
  pickCards(Object.keys(TOWERS), c.spirit ?? 0, rng, cards);
  pickCards(Object.keys(MYTHICS), c.mythic ?? 0, rng, cards);
  let next = addCards(patch(save, day, kind, (q) => ({ ch: q.ch | (1 << i) })), cards).save;
  if (c.coins) next = { ...next, shop: { ...next.shop, coins: next.shop.coins + c.coins } };
  if (c.dia) next = addDia(next, c.dia);
  if (c.keys) next = addKeys(next, c.keys, Date.now(), true).save;
  return { save: next, points: 0, coins: c.coins ?? 0, dia: c.dia ?? 0, keys: c.keys ?? 0, cards };
}

// 모두 받기: 다 한 임무를 받고, 그 점수로 열리는 상자까지. 받을 게 없으면 null
export function claimAllQuest(save, day, kind, rng = Math.random) {
  const out = { save, points: 0, coins: 0, dia: 0, keys: 0, cards: {} };
  const take = (r) => {
    if (!r) return;
    out.save = r.save; out.points += r.points; out.coins += r.coins; out.dia += r.dia; out.keys += r.keys;
    for (const [id, n] of Object.entries(r.cards)) out.cards[id] = (out.cards[id] ?? 0) + n;
  };
  for (let i = 0; i < QUEST_COUNT; i++) take(claimQuest(out.save, day, kind, i));
  for (let i = 0; i < chestsOf(kind).length; i++) take(claimQuestChest(out.save, day, kind, i, rng));
  return out.save === save ? null : out;
}
