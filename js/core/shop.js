// 엽전·상점 규칙 (data/shop.js). 기록(save)은 바꾸지 않고 새 기록을 돌려준다. 살 수 없으면 null
import { SHOP } from '../data/shop.js';
import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { addCards } from './dex.js';
import { emptyCells, addTower } from './game.js';

export const defaultShop = () => ({ coins: 0, discs: ['hanji'], disc: 'hanji', boost: null, winDay: null });

// 저장에서 읽은 상점 값을 검사한다. 이상한 값은 기본값으로
export function cleanShop(raw) {
  const out = defaultShop();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  if (Number.isFinite(raw.coins) && raw.coins > 0) out.coins = Math.min(1e7, Math.floor(raw.coins));
  if (Array.isArray(raw.discs)) out.discs = ['hanji', ...Object.keys(SHOP.discs).filter((id) => id !== 'hanji' && raw.discs.includes(id))];
  if (out.discs.includes(raw.disc)) out.disc = raw.disc;
  if (SHOP.boosts[raw.boost]) out.boost = raw.boost;
  if (typeof raw.winDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.winDay)) out.winDay = raw.winDay;
  return out;
}

// 이번 판에 받는 엽전. lines: [{ key, amount }] (결과 화면에 한 줄씩), total: 합
// key: wave(도달한 웨이브), win(이긴 맵 보너스), stars(새 별), daily(그날 첫 승리 2배), ach(업적)
export function runCoins({ mapIndex, wave, won, endless, newStars, firstWinToday, achievements }) {
  const lines = [];
  const add = (key, amount, extra = {}) => { if (amount > 0) lines.push({ key, amount, ...extra }); };
  add('wave', Math.round(wave * SHOP.earn.wave), { wave });
  const win = won && !endless;
  if (win) add('win', SHOP.earn.winBonus[mapIndex] ?? 0);
  if (win) add('stars', newStars * SHOP.earn.star, { stars: newStars });
  const sub = lines.reduce((s, l) => s + l.amount, 0);
  if (win && firstWinToday) add('daily', sub);
  add('ach', achievements * SHOP.earn.ach, { count: achievements });
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
}

const withShop = (save, patch) => ({ ...save, shop: { ...save.shop, ...patch } });

// 엽전을 더한다. winDay: 그날 첫 승리를 받은 날(있으면 바꾼다)
export function addCoins(save, n, winDay = save.shop.winDay) {
  return withShop(save, { coins: save.shop.coins + Math.max(0, Math.floor(n)), winDay });
}

export function buyCard(save, id) {
  const price = MYTHICS[id] ? SHOP.cardPrice.mythic : TOWERS[id] ? SHOP.cardPrice.animal : null;
  if (price === null || save.shop.coins < price) return null;
  return addCards(withShop(save, { coins: save.shop.coins - price }), { [id]: 1 }).save;
}

export function buyBoost(save, id) {
  const b = SHOP.boosts[id];
  if (!b || save.shop.boost || save.shop.coins < b.price) return null;
  return withShop(save, { coins: save.shop.coins - b.price, boost: id });
}

export function buyDisc(save, id) {
  const d = SHOP.discs[id];
  if (!d || save.shop.discs.includes(id) || save.shop.coins < d.price) return null;
  return withShop(save, { coins: save.shop.coins - d.price, discs: [...save.shop.discs, id], disc: id });
}

export function selectDisc(save, id) {
  if (!save.shop.discs.includes(id)) return null;
  return withShop(save, { disc: id });
}

// 새 판을 시작할 때 사 둔 판 도움을 꺼낸다(쓰면 사라진다)
export function takeBoost(save) {
  return { save: withShop(save, { boost: null }), boost: save.shop.boost ?? null };
}

// 판 도움을 막 시작한 게임에 적용한다
export function applyBoost(game, id, rng = Math.random) {
  const b = SHOP.boosts[id];
  if (!b) return;
  if (b.gold) game.gold += b.gold;
  if (b.lives) game.lives += b.lives;
  const types = Object.keys(TOWERS);
  for (let i = 0; i < (b.babies ?? 0); i++) {
    const cells = emptyCells(game);
    if (!cells.length) break;
    const [c, r] = cells[Math.min(cells.length - 1, Math.floor(rng() * cells.length))];
    addTower(game, types[Math.min(types.length - 1, Math.floor(rng() * types.length))], c, r, 0);
  }
}
