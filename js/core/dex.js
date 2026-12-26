import { TOWERS } from '../data/towers.js';
import { MYTHICS } from '../data/mythics.js';
import { MAPS } from '../data/maps.js';

// 도감(§99): 보통 판 40웨이브를 깨면 동물 카드(흔함)와 신화 카드(드묾)를 받는다.
// 카드가 모여도 저절로 오르지 않는다. 도감 창에서 '레벨 업'을 누르면 카드와 엽전을 쓰고 1레벨 오른다.
// 레벨 1마다 그 동물·신화의 피해가 2%씩 영구히 오른다(최대 30레벨, +60%).
// 저장: save.dex { id: 레벨 }, save.collection { id: 가진(아직 안 쓴) 카드 장수 }
export const DEX_MAX = 30;
export const DEX_BONUS = 0.02;

// 맵 순서(초급·중급·고급)별 기본 보상. 별 하나마다 동물 카드 2장을 더 준다
const CLEAR_CARDS = [
  { common: 6, mythic: 0 },
  { common: 9, mythic: 1 },
  { common: 12, mythic: 2 },
];
const PER_STAR = 2;

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

// mapIndex: MAPS 순서, stars: 이번 클리어의 별(0~3). 반환: { 동물·신화 id: 장수 }
export function clearRewards(mapIndex, stars, rng = Math.random) {
  const base = CLEAR_CARDS[Math.max(0, Math.min(CLEAR_CARDS.length - 1, mapIndex))];
  const cards = {};
  const give = (pool, n) => {
    for (let i = 0; i < n; i++) {
      const id = pick(pool, rng);
      cards[id] = (cards[id] ?? 0) + 1;
    }
  };
  give(Object.keys(TOWERS), base.common + PER_STAR * stars);
  give(Object.keys(MYTHICS), base.mythic);
  return cards;
}

// 레벨 level → level+1에 드는 카드: 정령 2장에서 5레벨마다 1장씩 더(모두 135장), 신수 1장에서 10레벨마다 1장씩 더(모두 60장)
export const cardCost = (id, level) => (MYTHICS[id] ? 1 + Math.floor(level / 10) : 2 + Math.floor(level / 5));
// 레벨 업에 드는 엽전: 정령 10×다음 레벨, 신수 20×다음 레벨
export const coinCost = (id, level) => (MYTHICS[id] ? 20 : 10) * (level + 1);

const levelOf = (save, id) => Math.min(DEX_MAX, save.dex?.[id] ?? 0);
const cardsOf = (save, id) => save.collection?.[id] ?? 0;

// 도감 한 칸의 상태: 레벨, 가진 카드, 다음 레벨에 드는 카드·엽전, 지금 올릴 수 있는지
export function dexInfo(save, id) {
  const level = levelOf(save, id);
  const cards = cardsOf(save, id);
  if (level >= DEX_MAX) return { level, cards, needCards: 0, needCoins: 0, max: true, ready: false };
  const needCards = cardCost(id, level);
  const needCoins = coinCost(id, level);
  return { level, cards, needCards, needCoins, max: false, ready: cards >= needCards && (save.shop?.coins ?? 0) >= needCoins };
}

// 레벨 업: 카드와 엽전을 쓰고 1레벨 올린 새 저장. 못 올리면 null
export function levelUp(save, id) {
  if (!DEX_IDS.includes(id)) return null;
  const info = dexInfo(save, id);
  if (!info.ready) return null;
  return {
    ...save,
    dex: { ...(save.dex ?? {}), [id]: info.level + 1 },
    collection: { ...save.collection, [id]: info.cards - info.needCards },
    shop: { ...save.shop, coins: save.shop.coins - info.needCoins },
  };
}

// 모두 레벨 올리기(§119): 고른 칸을 낮은 레벨부터 카드와 골드가 되는 만큼. 못 올리면 null
export function levelUpAll(save, ids = DEX_IDS) {
  let next = save;
  let count = 0;
  for (;;) {
    const ready = ids.map((id) => ({ id, ...dexInfo(next, id) })).filter((x) => x.ready).sort((a, b) => a.level - b.level || a.needCoins - b.needCoins);
    if (!ready.length) break;
    next = levelUp(next, ready[0].id);
    count += 1;
  }
  return count ? { save: next, count, spent: save.shop.coins - next.shop.coins } : null;
}

// 게임에 넘길 도감 레벨 (0레벨은 뺀다)
export function dexLevels(save) {
  const out = {};
  for (const [id, lv] of Object.entries(save.dex ?? {})) if (lv > 0) out[id] = Math.min(DEX_MAX, lv);
  return out;
}

// 카드를 저장에 더한다. 원래 저장은 그대로 두고 새 저장과, 이번에 새로 레벨 업할 수 있게 된 id 목록을 돌려준다
export function addCards(save, cards) {
  const next = { ...save, collection: { ...(save.collection ?? {}) } };
  for (const [id, n] of Object.entries(cards)) next.collection[id] = (next.collection[id] ?? 0) + n;
  const ready = Object.keys(cards).filter((id) => dexInfo(next, id).ready && !dexInfo(save, id).ready);
  return { save: next, ready };
}

// 예전 저장(§99 전: 모은 장수로 레벨이 저절로 올랐다, 정령 1·2·3…장, 신수 1장씩, 최대 10) →
// 예전에 쓴 카드를 새 표(엽전 없이)로 다시 써서 레벨을 정하고, 남은 카드는 가진 카드로 둔다
const oldCost = (id, level) => (MYTHICS[id] ? 1 : level + 1);
export function migrateDex(collection = {}) {
  const dex = {};
  const left = {};
  for (const [id, count] of Object.entries(collection)) {
    let spent = 0;
    for (let l = 0; l < 10 && count - spent >= oldCost(id, l); l++) spent += oldCost(id, l);
    let level = 0;
    let used = 0;
    while (level < DEX_MAX && spent - used >= cardCost(id, level)) { used += cardCost(id, level); level += 1; }
    dex[id] = level;
    left[id] = count - used;
  }
  return { dex, collection: left };
}

// 도감 레벨에 따른 피해 배율
export const dexDamage = (game, id) => 1 + DEX_BONUS * (game.dex?.[id] ?? 0);

export const DEX_IDS = [...Object.keys(TOWERS), ...Object.keys(MYTHICS)];
export const mapIndexOf = (mapId) => MAPS.findIndex((m) => m.id === mapId);
