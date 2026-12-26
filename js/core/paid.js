// 진짜 돈으로 사는 상품(§119): 스타터 묶음, 월 회원, 광고 제거(§137), 다이아 묶음 첫 구매 2배. 기록(save)은 바꾸지 않고 새 기록을 돌려준다.
// 결제는 앱(스토어 결제 연결 뒤)에서만 된다. grantPurchase는 스토어가 결제를 확인한 뒤에만 부른다(지금은 부르는 곳이 없다).
// save.buys = { starter: 샀는지, first: [한 번이라도 산 다이아 묶음], pass: 월 회원 마지막 날, got: 회원 보상을 마지막으로 받은 날, noAds: 광고 제거 }
import { MYTHICS } from '../data/mythics.js';
import { addCards } from './dex.js';
import { addCoins } from './shop.js';
import { addDia, addKeys, DIA_PACKS } from './wallet.js';

export const PAID = {
  starter: { price: '₩2,500', dia: 300, coins: 2000, mythic: 10 },
  pass: { price: '₩4,900', dia: 300, days: 30, dayDia: 20, dayKeys: 10 },
  noAds: { price: '₩9,900' }, // 한 번 사면 계속: 광고 보상을 광고 없이 받고 3배속도 늘 쓴다
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const dayOr = (v) => (typeof v === 'string' && DAY_RE.test(v) ? v : null);
const later = (a, b) => ((a ?? '') > (b ?? '') ? a : b);
const plus = (day, n) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export const defaultBuys = () => ({ starter: false, first: [], pass: null, got: null, noAds: false });
export function cleanBuys(raw) {
  if (!raw || typeof raw !== 'object') return defaultBuys();
  const first = Array.isArray(raw.first) ? DIA_PACKS.map((p) => p.id).filter((id) => raw.first.includes(id)) : [];
  return { starter: raw.starter === true, first, pass: dayOr(raw.pass), got: dayOr(raw.got), noAds: raw.noAds === true };
}
export function mergeBuys(a, b) {
  const [x, y] = [cleanBuys(a), cleanBuys(b)];
  return cleanBuys({ starter: x.starter || y.starter, first: [...x.first, ...y.first], pass: later(x.pass, y.pass), got: later(x.got, y.got), noAds: x.noAds || y.noAds });
}

export const adFree = (save) => cleanBuys(save.buys).noAds;
export const firstDouble = (save, id) => !cleanBuys(save.buys).first.includes(id);

// 월 회원: 남은 날(오늘 포함)과 오늘 받을 수 있는지
export function passInfo(save, day) {
  const b = cleanBuys(save.buys);
  if (!b.pass || b.pass < day) return { on: false, left: 0, ready: false };
  return { on: true, left: Math.round((Date.parse(b.pass) - Date.parse(day)) / 864e5) + 1, ready: b.got !== day };
}
export function claimPass(save, day, now = Date.now()) {
  if (!passInfo(save, day).ready) return null;
  const next = addKeys(addDia(save, PAID.pass.dayDia), PAID.pass.dayKeys, now).save;
  return { ...next, buys: { ...cleanBuys(save.buys), got: day } };
}

// 결제가 확인된 상품을 넣어 준다. 이미 산 스타터 묶음이나 모르는 상품이면 null
export function grantPurchase(save, id, day, rng = Math.random) {
  const buys = cleanBuys(save.buys);
  if (id === 'starter') {
    if (buys.starter) return null;
    const ids = Object.keys(MYTHICS);
    const cards = {};
    for (let i = 0; i < PAID.starter.mythic; i++) { const m = ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))]; cards[m] = (cards[m] ?? 0) + 1; }
    return { ...addCoins(addDia(addCards(save, cards).save, PAID.starter.dia), PAID.starter.coins), buys: { ...buys, starter: true } };
  }
  if (id === 'noAds') return buys.noAds ? null : { ...save, buys: { ...buys, noAds: true } };
  if (id === 'pass') {
    const from = buys.pass && buys.pass >= day ? plus(buys.pass, 1) : day;
    return { ...addDia(save, PAID.pass.dia), buys: { ...buys, pass: plus(from, PAID.pass.days - 1) } };
  }
  const pack = DIA_PACKS.find((p) => p.id === id);
  if (!pack) return null;
  return { ...addDia(save, pack.dia * (firstDouble(save, id) ? 2 : 1)), buys: { ...buys, first: [...new Set([...buys.first, id])] } };
}
