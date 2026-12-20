// 출석 보상 규칙 (§102, data/attendance.js). 기록(save)은 바꾸지 않고 새 기록을 돌려준다.
// save.att = { last: 마지막으로 받은 날('YYYY-MM-DD', 그 기기 시간), total: 모두 받은 날 수 }
import { ATT_DAYS, ATT_MILESTONES, ATT_CYCLE } from '../data/attendance.js';
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { addCards } from './dex.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SPIRITS = Object.keys(TOWERS);
const BEASTS = Object.keys(MYTHICS);

export const defaultAtt = () => ({ last: null, total: 0 });

export function cleanAtt(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.last !== 'string' || !DAY_RE.test(raw.last)) return defaultAtt();
  return { last: raw.last, total: Number.isInteger(raw.total) && raw.total > 0 ? Math.min(raw.total, 99999) : 0 };
}

// 두 기기 기록 합치기: 받은 날 수는 큰 쪽, 마지막 날은 늦은 쪽
export function mergeAtt(a, b) {
  const [x, y] = [cleanAtt(a), cleanAtt(b)];
  if (!x.last && !y.last) return defaultAtt();
  return { last: (x.last ?? '') > (y.last ?? '') ? x.last : y.last, total: Math.max(x.total, y.total) };
}

// 이번 누적 바퀴 안에서 몇 번째 날인지(1~28). 0이면 아직 안 받음
const inCycleOf = (total) => (total === 0 ? 0 : ((total - 1) % ATT_CYCLE) + 1);

// 화면용: ready(오늘 받을 수 있음), dayIndex(오늘 받을 칸, 이미 받았으면 다음 칸), total, inCycle, next(다음 누적 보너스)
export function attInfo(save, today) {
  const a = cleanAtt(save.att);
  const inCycle = inCycleOf(a.total);
  const next = ATT_MILESTONES.find((m) => m.day > inCycle) ?? ATT_MILESTONES[0];
  return { ready: a.last !== today, dayIndex: a.total % ATT_DAYS.length, total: a.total, inCycle, next, last: a.last };
}

const pick = (pool, n, rng) => {
  const out = {};
  for (let i = 0; i < n; i++) {
    const id = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    out[id] = (out[id] ?? 0) + 1;
  }
  return out;
};

// 보상 하나(엽전·정령·신수)를 기록에 더한다. 받은 카드 {id: 장수}도 돌려준다
function give(save, reward, rng) {
  const cards = {};
  for (const [id, n] of Object.entries(pick(SPIRITS, reward.spirit ?? 0, rng))) cards[id] = (cards[id] ?? 0) + n;
  for (const [id, n] of Object.entries(pick(BEASTS, reward.mythic ?? 0, rng))) cards[id] = (cards[id] ?? 0) + n;
  const added = addCards(save, cards);
  const coins = reward.coins ?? 0;
  return { save: { ...added.save, shop: { ...added.save.shop, coins: added.save.shop.coins + coins } }, cards, coins, ready: added.ready };
}

// 오늘 출석 보상 받기. 이미 받았으면 null.
// 돌려줌: { save, dayIndex, reward, cards, coins, milestone(닿은 누적 보너스 또는 null), ready(도감 레벨 업이 새로 가능해진 id) }
export function claimAtt(save, today, rng = Math.random) {
  const info = attInfo(save, today);
  if (!info.ready) return null;
  const total = info.total + 1;
  const reward = ATT_DAYS[info.dayIndex];
  let r = give(save, reward, rng);
  const cards = { ...r.cards };
  let coins = r.coins;
  const ready = new Set(r.ready);
  const milestone = ATT_MILESTONES.find((m) => m.day === inCycleOf(total)) ?? null;
  if (milestone) {
    const m = give(r.save, milestone, rng);
    for (const [id, n] of Object.entries(m.cards)) cards[id] = (cards[id] ?? 0) + n;
    coins += m.coins;
    m.ready.forEach((id) => ready.add(id));
    r = m;
  }
  return { save: { ...r.save, att: { last: today, total } }, dayIndex: info.dayIndex, reward, cards, coins, milestone, ready: [...ready] };
}
