// 오늘의 상점(§119, data/shop.js의 SHOP.deal): 날짜로 정해지는 6칸. 첫 칸은 무료 선물, 한 칸은 하루 한 번.
// 기록(save)은 바꾸지 않고 새 기록을 돌려준다. save.deal = { day: 산 날, got: 받은 칸 비트 }
import { SHOP } from '../data/shop.js';
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { seeded } from './quests.js';
import { addCards } from './dex.js';
import { addCoins } from './shop.js';
import { addKeys, keysNow, payDia } from './wallet.js';

const SLOTS = 6;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const defaultDeal = () => ({ day: null, got: 0 });
export const cleanDeal = (raw) => (raw && typeof raw === 'object' && typeof raw.day === 'string' && DAY_RE.test(raw.day)
  ? { day: raw.day, got: (Number.isInteger(raw.got) ? raw.got : 0) & ((1 << SLOTS) - 1) } : defaultDeal());
export function mergeDeal(a, b) {
  const [x, y] = [cleanDeal(a), cleanDeal(b)];
  if (x.day !== y.day) return (x.day ?? '') > (y.day ?? '') ? x : y;
  return { day: x.day, got: x.got | y.got };
}

// 6칸 { kind: gift·card·keys, id(카드), n, cur: free·coins·dia, base: 원래 값, off: 할인 %, price }
export function dealsOf(day) {
  const D = SHOP.deal;
  const rng = seeded(`shop${day}`);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const two = (ids) => { const a = pick(ids); return [a, pick(ids.filter((id) => id !== a))]; };
  const sale = (item) => { const off = pick(D.off); return { ...item, off, price: Math.floor((item.base * (100 - off)) / 100) }; };
  const [s1, s2] = two(Object.keys(TOWERS));
  const [m1, m2] = two(Object.keys(MYTHICS));
  const spirit = (id) => { const n = pick(D.spiritN); return sale({ kind: 'card', id, n, cur: 'coins', base: n * SHOP.cardPrice.animal }); };
  return [
    { kind: 'gift', n: D.gift, cur: 'free', base: 0, off: 0, price: 0 },
    spirit(s1), spirit(s2),
    sale({ kind: 'card', id: m1, n: D.mythicN, cur: 'coins', base: D.mythicN * SHOP.cardPrice.mythic }),
    sale({ kind: 'card', id: m2, n: D.mythicDia.n, cur: 'dia', base: D.mythicDia.price }),
    sale({ kind: 'keys', n: D.keys.n, cur: 'dia', base: D.keys.price }),
  ];
}

const gotOf = (save, day) => { const d = cleanDeal(save.deal); return d.day === day ? d.got : 0; };
export const dealInfo = (save, day) => dealsOf(day).map((x, i) => ({ ...x, got: (gotOf(save, day) & (1 << i)) !== 0 }));
export const giftReady = (save, day) => (gotOf(save, day) & 1) === 0;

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
  return { save: { ...next, deal: { day, got: gotOf(save, day) | (1 << i) } }, item };
}
