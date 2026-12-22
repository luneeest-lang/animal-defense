// 보상형 광고 규칙 (§103). 광고는 플레이어가 고를 때만 보고, 다 보면 보상을 준다(강제 전면 광고 없음).
// 광고를 실제로 띄우는 일은 ui/ads.js. 여기는 보상과 하루 횟수만 다룬다. 기록(save)은 바꾸지 않고 새 기록을 돌려준다.
// save.ads = { day: 횟수를 센 날, shop: 그날 상점 무료 엽전 본 횟수, att: 그날 출석 2배를 받았는지, fast: 2.5배속이 끝나는 시각(ms, §116) }
import { ATT_DAYS } from '../data/attendance.js';
import { attInfo } from './attendance.js';
import { addCards } from './dex.js';
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';

export const AD = {
  continueLives: 5, // ② 졌을 때 이어하면 생명
  shopCoins: 75, // ④ 상점 무료 골드 한 번에
  shopPerDay: 5, // ④ 하루 횟수
};

// ⑤ 배속(§116): 기본 1.5배. 광고 한 번에 20분(실제 시간) 동안 2.5배를 켜고 끌 수 있다
export const SPEED = { base: 1.5, fast: 2.5, fastMin: 20 };

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const defaultAds = () => ({ day: null, shop: 0, att: false, fast: 0 });

export function cleanAds(raw) {
  if (!raw || typeof raw !== 'object') return defaultAds();
  const fast = Number.isFinite(raw.fast) ? Math.max(0, raw.fast) : 0;
  if (typeof raw.day !== 'string' || !DAY_RE.test(raw.day)) return { ...defaultAds(), fast };
  const shop = Number.isInteger(raw.shop) ? Math.min(Math.max(raw.shop, 0), AD.shopPerDay) : 0;
  return { day: raw.day, shop, att: raw.att === true, fast };
}

// 오늘 기준 횟수(날이 바뀌면 새로)
const todayAds = (save, today) => {
  const a = cleanAds(save.ads);
  return a.day === today ? a : { day: today, shop: 0, att: false, fast: a.fast };
};

export function adsToday(save, today) {
  const a = todayAds(save, today);
  return { shopLeft: AD.shopPerDay - a.shop, attDouble: !a.att };
}

const addCoinsTo = (save, n) => ({ ...save, shop: { ...save.shop, coins: save.shop.coins + n } });

// ④ 상점 무료 엽전. 오늘 다 봤으면 null
export function useShopAd(save, today) {
  const a = todayAds(save, today);
  if (a.shop >= AD.shopPerDay) return null;
  return { ...addCoinsTo(save, AD.shopCoins), ads: { ...a, shop: a.shop + 1 } };
}

// ③ 출석 2배: 오늘 출석을 받은 뒤 하루 한 번, 오늘 칸 보상(누적 보너스 빼고)을 한 번 더. 출석 일수는 그대로
export function useAttDouble(save, today, rng = Math.random) {
  const a = todayAds(save, today);
  const info = attInfo(save, today);
  if (a.att || info.ready || info.last !== today || info.total === 0) return null;
  const reward = ATT_DAYS[(info.total - 1) % ATT_DAYS.length];
  const cards = {};
  const pick = (pool, n) => {
    for (let i = 0; i < n; i++) {
      const id = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
      cards[id] = (cards[id] ?? 0) + 1;
    }
  };
  pick(Object.keys(TOWERS), reward.spirit ?? 0);
  pick(Object.keys(MYTHICS), reward.mythic ?? 0);
  const added = addCards(save, cards);
  const coins = reward.coins ?? 0;
  return { save: { ...addCoinsTo(added.save, coins), ads: { ...a, att: true } }, cards, coins, ready: added.ready };
}

// ① 결과 2배: 이번 판에 받은 엽전만큼 한 번 더 (한 판에 한 번은 화면이 지킨다)
export const doubleCoins = (save, total) => addCoinsTo(save, Math.max(0, Math.floor(total)));

// ⑤ 2.5배속: 남은 시간(ms). 휴대폰 시계를 돌려도 한 번 몫(20분)보다 길어지지 않는다
export const fastLeft = (save, now = Date.now()) => Math.min(Math.max(cleanAds(save.ads).fast - now, 0), SPEED.fastMin * 60_000);
export const useFastAd = (save, now = Date.now()) => ({ ...save, ads: { ...cleanAds(save.ads), fast: now + SPEED.fastMin * 60_000 } });
export const speedOf = (save, on, now = Date.now()) => (on && fastLeft(save, now) > 0 ? SPEED.fast : SPEED.base);

// ② 졌을 때 이어하기: 한 판에 한 번
export const canContinue = (game) => game.status === 'lost' && !game.adContinued;
export function continueGame(game) {
  if (!canContinue(game)) return false;
  game.status = 'running';
  game.lives = AD.continueLives;
  game.adContinued = true;
  return true;
}

// 두 기기 기록 합치기: 늦은 날 쪽, 같은 날이면 더 많이 쓴 쪽
export function mergeAds(a, b) {
  const [x, y] = [cleanAds(a), cleanAds(b)];
  const fast = Math.max(x.fast, y.fast);
  if ((x.day ?? '') !== (y.day ?? '')) return { ...((x.day ?? '') > (y.day ?? '') ? x : y), fast };
  return { fast, day: x.day, shop: Math.max(x.shop, y.shop), att: x.att || y.att };
}
