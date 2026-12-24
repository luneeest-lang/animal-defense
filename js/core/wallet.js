// 열쇠·다이아·닉네임 (§107). 기록(save)은 바꾸지 않고 새 기록을 돌려준다. 할 수 없으면 null
// save.keys = { n: 열쇠 수, t: 마지막으로 센 때(ms), day: 광고 본 날, ad: 그날 광고 횟수 }
// 열쇠는 시각으로 센다: 앱을 꺼 둔 동안에도 6분마다 1개씩 찬다
// save.dia = 다이아(유료 결제로 받는다), save.name = 닉네임
import { MYTHICS } from '../data/mythics.js';
import { addCards } from './dex.js';

export const KEY = {
  max: 50, // 가득
  cost: 5, // 보통·무한 한 판 (오늘의 도전·이어하기는 공짜)
  regenMs: 6 * 60 * 1000, // 6분에 1개
  adGive: 10, // 광고 한 번
  adPerDay: 3,
  cap: 9999, // 보상으로 받은 열쇠는 최대를 넘어도 버리지 않는다(§126). 저장이 깨졌을 때를 위한 끝값
  plus: 20, // §111 열쇠 최대 +20(다이아로 한 번 사면 계속)
};
// 이 기록의 열쇠 최대 (50, 사면 70)
export const keyMaxOf = (save) => KEY.max + (save?.keyUp === true ? KEY.plus : 0);
export const DIA = {
  fill: 30, // 열쇠 가득
  coinsCost: 10, coins: 500, // 엽전 500
  boxCost: 50, boxCards: 3, // 신수 카드 상자 3장
};
// 결제 묶음 (가격은 스토어에서 정한 값을 쓴다. 여기 price는 앱 밖에서 보여 줄 예시)
export const DIA_PACKS = [
  { id: 'dia_60', dia: 60, price: '₩1,200', bonus: 0 },
  { id: 'dia_330', dia: 330, price: '₩5,900', bonus: 10 },
  { id: 'dia_700', dia: 700, price: '₩11,000', bonus: 17 },
];

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
// 가득일 때 t는 쓰지 않는다(0). 쓰기 시작할 때 그 시각으로 바뀐다
export const defaultKeys = () => ({ n: KEY.max, t: 0, day: null, ad: 0 });

export function cleanKeys(raw, now = Date.now(), max = KEY.max) {
  if (!raw || typeof raw !== 'object' || !isNum(raw.n)) return defaultKeys();
  const n = Math.min(KEY.cap, Math.max(0, Math.floor(raw.n)));
  const t = n >= max ? 0 : isNum(raw.t) && raw.t >= 0 && raw.t <= now ? raw.t : now;
  const day = typeof raw.day === 'string' && DAY_RE.test(raw.day) ? raw.day : null;
  const ad = day && Number.isInteger(raw.ad) ? Math.min(KEY.adPerDay, Math.max(0, raw.ad)) : 0;
  return { n, t, day, ad };
}

// 지금 열쇠 수와 다음 1개까지 남은 시간(ms, 가득이면 0). 저장 값 keys도 지금 기준으로 맞춰 돌려준다
function settle(save, now) {
  const max = keyMaxOf(save);
  const k = cleanKeys(save.keys, now, max);
  if (k.n >= max) return { ...k, t: now };
  const got = Math.floor((now - k.t) / KEY.regenMs);
  const n = Math.min(max, k.n + got);
  return { ...k, n, t: n >= max ? now : k.t + got * KEY.regenMs };
}
export function keysNow(save, now = Date.now()) {
  const k = settle(save, now);
  const max = keyMaxOf(save);
  return { n: k.n, max, next: k.n >= max ? 0 : KEY.regenMs - (now - k.t) };
}

export function spendKeys(save, now = Date.now()) {
  const k = settle(save, now);
  if (k.n < KEY.cost) return null;
  return { ...save, keys: { ...k, n: k.n - KEY.cost } };
}

const adToday = (k, today) => (k.day === today ? k.ad : 0);
export const keyAdsLeft = (save, today) => KEY.adPerDay - adToday(cleanKeys(save.keys), today);
export function adKeys(save, today, now = Date.now()) {
  const k = settle(save, now);
  const used = adToday(k, today);
  if (used >= KEY.adPerDay) return null;
  const max = keyMaxOf(save);
  const n = Math.max(k.n, Math.min(max, k.n + KEY.adGive));
  return { ...save, keys: { ...k, n, t: n >= max ? now : k.t, day: today, ad: used + 1 } };
}

// 열쇠를 더한다. over가 아니면 가득까지만. got: 실제로 늘어난 수
export function addKeys(save, give, now = Date.now(), over = false) {
  const k = settle(save, now);
  const max = keyMaxOf(save);
  const n = over ? Math.min(KEY.cap, k.n + give) : Math.max(k.n, Math.min(max, k.n + give));
  return { save: { ...save, keys: { ...k, n, t: n >= max ? now : k.t } }, got: n - k.n };
}

export const cleanDia = (v) => (isNum(v) && v > 0 ? Math.min(1e7, Math.floor(v)) : 0);
export const addDia = (save, n) => ({ ...save, dia: cleanDia(cleanDia(save.dia) + Math.max(0, Math.floor(n))) });
export const payDia = (save, n) => (cleanDia(save.dia) >= n ? { ...save, dia: cleanDia(save.dia) - n } : null);

export function fillKeys(save, now = Date.now()) {
  const k = settle(save, now);
  const max = keyMaxOf(save);
  if (k.n >= max) return null;
  const paid = payDia(save, DIA.fill);
  return paid && { ...paid, keys: { ...k, n: max, t: now } };
}

export function diaToCoins(save) {
  const paid = payDia(save, DIA.coinsCost);
  return paid && { ...paid, shop: { ...paid.shop, coins: paid.shop.coins + DIA.coins } };
}

// 신수 카드 상자: 신수 카드 3장(무작위). { save, cards, ready }
export function diaCardBox(save, rng = Math.random) {
  const paid = payDia(save, DIA.boxCost);
  if (!paid) return null;
  const ids = Object.keys(MYTHICS);
  const cards = {};
  for (let i = 0; i < DIA.boxCards; i++) {
    const id = ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))];
    cards[id] = (cards[id] ?? 0) + 1;
  }
  const added = addCards(paid, cards);
  return { save: added.save, cards, ready: added.ready };
}

// 닉네임: 글자·숫자·빈칸 정도만, 10글자까지
export const NAME_MAX = 10;
export function cleanName(raw) {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, NAME_MAX).join('').trim();
}

// 두 기기 합치기: 열쇠가 많은 쪽, 광고 횟수는 늦은 날·많이 본 쪽
export function mergeKeys(a, b) {
  const [x, y] = [cleanKeys(a, undefined, KEY.max + KEY.plus), cleanKeys(b, undefined, KEY.max + KEY.plus)];
  const base = x.n >= y.n ? x : y;
  const [dx, dy] = [x.day ?? '', y.day ?? ''];
  const day = dx > dy ? x.day : y.day;
  const ad = dx === dy ? Math.max(x.ad, y.ad) : dx > dy ? x.ad : y.ad;
  return { ...base, day, ad };
}

// 큰 숫자 줄여 쓰기: 9999까지 그대로, 12.3K, 125K, 1.23M, 98.8M
export function shortNum(n) {
  const v = Math.max(0, Math.floor(n));
  if (v < 10000) return String(v);
  if (v < 1e6) return `${(v / 1e3).toFixed(v < 1e5 ? 1 : 0).replace(/\.0$/, '')}K`;
  return `${(v / 1e6).toFixed(v < 1e7 ? 2 : 1).replace(/\.?0+$/, '')}M`;
}
