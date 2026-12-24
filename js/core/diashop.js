// 다이아 상품(§111): 프로필 테, 칭호 사기, 신수 고르기 상자, 열쇠 최대 +20, 두 번째 이어하기
// 저장: save.frames [가진 테], save.frame(쓰는 테), save.titles [산 칭호], save.keyUp(열쇠 +20 샀는지)
// 기록은 바꾸지 않고 새 기록을 돌려준다. 할 수 없으면 null
import { FRAMES } from '../data/frames.js';
import { TITLES } from '../data/titles.js';
import { MYTHICS } from '../data/mythics.js';
import { addCards } from './dex.js';
import { payDia, keysNow, KEY, DIA } from './wallet.js';
import { canContinue } from './ads.js';

export const DIA2 = { title: 150, pick: 120, pickCards: 5, keyUp: 500, keyUpN: KEY.plus, cont: 20, contLives: 5 };
// 다이아로 살 수 있는 칭호 (업적 칭호는 못 산다)
export const SHOP_TITLES = ['noble'];

export function buyFrame(save, id) {
  if (!FRAMES[id] || (save.frames ?? []).includes(id)) return null;
  const paid = payDia(save, FRAMES[id].price);
  return paid && { ...paid, frames: [...(save.frames ?? []), id], frame: id };
}
export function useFrame(save, id) {
  if (id === null) return { ...save, frame: null };
  return (save.frames ?? []).includes(id) ? { ...save, frame: id } : null;
}

export function buyTitle(save, id) {
  if (!SHOP_TITLES.includes(id) || !TITLES[id] || (save.titles ?? []).includes(id)) return null;
  const paid = payDia(save, DIA2.title);
  return paid && { ...paid, titles: [...(save.titles ?? []), id], title: id };
}

// 신수 고르기 상자: 고른 신수 카드 5장. { save, cards, ready }
export function pickBox(save, id) {
  if (!MYTHICS[id]) return null;
  const paid = payDia(save, DIA2.pick);
  if (!paid) return null;
  const cards = { [id]: DIA2.pickCards };
  const added = addCards(paid, cards);
  return { save: added.save, cards, ready: added.ready };
}

// 열쇠 최대 +20: 한 번만. 산 순간 열쇠 20개도 넣어 준다
export function buyKeyUp(save, now = Date.now()) {
  if (save.keyUp === true) return null;
  const paid = payDia(save, DIA2.keyUp);
  if (!paid) return null;
  const up = { ...paid, keyUp: true };
  const k = keysNow(up, now);
  const n = Math.max(k.n, Math.min(k.max, k.n + DIA2.keyUpN));
  return { ...up, keys: { ...(up.keys ?? {}), n, t: n >= k.max ? 0 : now - (KEY.regenMs - k.next) } };
}

// 두 번째 이어하기: 광고 이어하기를 쓴 판에서 또 지면 💎20으로 한 번 더
export const canDiaContinue = (game) => game.status === 'lost' && !!game.adContinued && !game.diaContinued && !canContinue(game);
export function diaContinue(save, game) {
  if (!canDiaContinue(game)) return null;
  const paid = payDia(save, DIA2.cont);
  if (!paid) return null;
  game.status = 'running';
  game.lives = DIA2.contLives;
  game.diaContinued = true;
  return paid;
}

// 무작위 상자 확률(%) 표시: 신수 카드 상자는 신수마다 같은 확률
export function boxOdds() {
  const ids = Object.keys(MYTHICS);
  return Object.fromEntries(ids.map((id) => [id, Math.round(10000 / ids.length) / 100]));
}
export { DIA };
