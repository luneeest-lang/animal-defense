// 보상 넣기(§126): 업적·도감 별·도감 점수 보상이 같이 쓴다. reward: { coins, keys, dia, cards: { id: 장수 }, title }
import { addCards } from './dex.js';
import { addCoins } from './shop.js';
import { addDia, addKeys } from './wallet.js';

export function giveReward(save, { coins = 0, keys = 0, dia = 0, cards = {}, title = null }) {
  const added = addCards(save, cards);
  let next = added.save;
  if (coins) next = addCoins(next, coins);
  if (dia) next = addDia(next, dia);
  if (keys) next = addKeys(next, keys, Date.now(), true).save; // 가득 차 있어도 버리지 않는다
  return { save: next, coins, keys, dia, cards, title, ready: added.ready };
}
