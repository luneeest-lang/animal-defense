// 오늘의 상점(§119, data/shop.js의 SHOP.deal): 날짜로 정해지는 6칸. 첫 칸은 무료 선물, 한 칸은 하루 한 번.
// 기록(save)은 바꾸지 않고 새 기록을 돌려준다. save.deal = { day: 산 날, got: 받은 칸 비트, roll: 그날 새로고침한 횟수(§128) }
import { SHOP } from '../data/shop.js';
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { seeded } from './quests.js';
import { addCards } from './dex.js';
import { addCoins } from './shop.js';
import { addKeys, keysNow, payDia } from './wallet.js';

const SLOTS = 6;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const defaultDeal = () => ({ day: null, got: 0, roll: 0 });
export const cleanDeal = (raw) => (raw && typeof raw === 'object' && typeof raw.day === 'string' && DAY_RE.test(raw.day)
  ? { day: raw.day, got: (Number.isInteger(raw.got) ? raw.got : 0) & ((1 << SLOTS) - 1), roll: Math.min(Math.max(Number.isInteger(raw.roll) ? raw.roll : 0, 0), SHOP.deal.rolls) } : defaultDeal());
export function mergeDeal(a, b) {
  const [x, y] = [cleanDeal(a), cleanDeal(b)];
  if (x.day !== y.day) return (x.day ?? '') > (y.day ?? '') ? x : y;
  // 새로고침 횟수가 다르면 상품이 다르니 더 돌린 쪽. 선물(0번 칸)은 돌려도 그대로라 함께 센다
  if (x.roll !== y.roll) { const [hi, lo] = x.roll > y.roll ? [x, y] : [y, x]; return { ...hi, got: hi.got | (lo.got & 1) }; }
  return { ...x, got: x.got | y.got };
}

// 6칸 { kind: gift·card·keys, id(카드), n, cur: free·coins·dia, base: 원래 값, off: 할인 %, price }
// roll: 그날 몇 번 새로고침했는지. 새로고침하면 카드 4칸이 바로 전과 다른 카드가 된다
export function dealsOf(day, roll = 0) {
  const D = SHOP.deal;
  const old = roll > 0 ? dealsOf(day, roll - 1) : [];
  const rng = seeded(`shop${day}${roll ? `#${roll}` : ''}`);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const two = (ids, i) => { const a = pick(ids.filter((id) => id !== old[i]?.id)); return [a, pick(ids.filter((id) => id !== a && id !== old[i + 1]?.id))]; };
  const sale = (item) => { const off = pick(D.off); return { ...item, off, price: Math.floor((item.base * (100 - off)) / 100) }; };
  const [s1, s2] = two(Object.keys(TOWERS), 1);
  const [m1, m2] = two(Object.keys(MYTHICS), 3);
  const spirit = (id) => { const n = pick(D.spiritN); return sale({ kind: 'card', id, n, cur: 'coins', base: n * SHOP.cardPrice.animal }); };
  return [
    { kind: 'gift', n: D.gift, cur: 'free', base: 0, off: 0, price: 0 },
    spirit(s1), spirit(s2),
    sale({ kind: 'card', id: m1, n: D.mythicN, cur: 'coins', base: D.mythicN * SHOP.cardPrice.mythic }),
    sale({ kind: 'card', id: m2, n: D.mythicDia.n, cur: 'dia', base: D.mythicDia.price }),
    sale({ kind: 'keys', n: D.keys.n, cur: 'dia', base: D.keys.price }),
  ];
}

const dealOn = (save, day) => { const d = cleanDeal(save.deal); return d.day === day ? d : { ...defaultDeal(), day }; };
export function dealInfo(save, day) {
  const d = dealOn(save, day);
  return dealsOf(day, d.roll).map((x, i) => ({ ...x, got: (d.got & (1 << i)) !== 0 }));
}
export const giftReady = (save, day) => (dealOn(save, day).got & 1) === 0;

// 새로고침(§128): 광고를 보면 선물을 뺀 5칸을 새 상품으로. 오늘 다 돌렸으면 null
export const rollLeft = (save, day) => SHOP.deal.rolls - dealOn(save, day).roll;
export function rollDeal(save, day) {
  const d = dealOn(save, day);
  return rollLeft(save, day) > 0 ? { ...save, deal: { day, got: d.got & 1, roll: d.roll + 1 } } : null;
}

// 한 칸 받기·사기: { save, item }. 못 하면 { fail: got·coins·dia·keys }, 없는 칸이면 null
export function buyDeal(save, day, i, now = Date.now()) {
  const item = dealInfo(save, day)[i];
  if (!item) return null;
  if (item.got) return { fail: 'got' };
  // 열쇠는 넘치면 버려지므로 다 들어갈 때만 판다
  if (item.kind === 'keys') { const k = keysNow(save, now); if (k.n + item.n > k.max) return { fail: 'keys' }; }
  let next = save;
  if (item.cur === 'coins') {
    if (save.shop.coins < item.price) return { fail: 'coins' };
    next = { ...save, shop: { ...save.shop, coins: save.shop.coins - item.price } };
  } else if (item.cur === 'dia') {
    next = payDia(save, item.price);
    if (!next) return { fail: 'dia' };
  }
  if (item.kind === 'gift') next = addCoins(next, item.n);
  else if (item.kind === 'card') next = addCards(next, { [item.id]: item.n }).save;
  else next = addKeys(next, item.n, now).save;
  const d = dealOn(save, day);
  return { save: { ...next, deal: { ...d, got: d.got | (1 << i) } }, item };
}
