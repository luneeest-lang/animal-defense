// 기록 옮기기: 폰과 컴퓨터처럼 다른 기기(브라우저)의 기록을 저장 코드로 옮겨 합친다. 서버 없이 쓴다.
// 코드 = 'TMS1.' + 기록(JSON)을 base64url로 바꾼 글자. 이어하던 판(td-run)은 담지 않는다.
import { loadSave, defaultSave, MERGE_TOTALS } from './storage.js';
import { cleanShop } from './core/shop.js';
import { cleanDaily } from './core/daily.js';
import { mergeAtt } from './core/attendance.js';
import { mergeRank } from './core/rank.js';
import { mergeQuest } from './core/quests.js';
import { mergeDeal } from './core/deals.js';
import { mergeBuys } from './core/paid.js';
import { mergeAds } from './core/ads.js';
import { mergeKeys, cleanDia, cleanName } from './core/wallet.js';
import { mergeStages } from './core/dexbook.js';

export const CODE_PREFIX = 'TMS1.';

const toB64 = (text) => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (code) => {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

// 코드 끝에 붙이는 짧은 검사 값 (중간이 잘린 코드를 알아본다)
const check = (s) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(36).padStart(7, '0').slice(-6);
};

export function exportCode(save) {
  const body = toB64(JSON.stringify({
    unlocked: save.unlocked, records: save.records, collection: save.collection ?? {}, dex: save.dex ?? {}, achievements: save.achievements ?? {}, totals: save.totals, shop: save.shop, daily: save.daily, att: save.att, ads: save.ads, keys: save.keys, dia: save.dia, name: save.name, title: save.title ?? null, stages: save.stages ?? {}, ystars: save.ystars ?? {}, dexMs: save.dexMs ?? 0, frames: save.frames ?? [], frame: save.frame ?? null, titles: save.titles ?? [], keyUp: save.keyUp === true, skins: save.skins ?? [], skin: save.skin ?? {}, quest: save.quest, rank: save.rank, xp: save.xp ?? 0, deal: save.deal, buys: save.buys, ...(save.achChest ? { achChest: save.achChest } : {}),
  }));
  return `${CODE_PREFIX}${body}.${check(body)}`;
}

// 코드 → 기록 (storage.js의 loadSave와 같은 검사로 이상한 값은 거른다). 읽을 수 없으면 null
export function importCode(code) {
  const text = String(code ?? '').trim();
  if (!text.startsWith(CODE_PREFIX)) return null;
  const [body, sum] = text.slice(CODE_PREFIX.length).split('.');
  if (!body || sum !== check(body)) return null;
  try {
    const data = JSON.parse(fromB64(body));
    if (!data || typeof data !== 'object' || typeof data.unlocked !== 'number') return null;
    const raw = JSON.stringify({
      version: 1, unlocked: data.unlocked, records: data.records, collection: data.collection, dex: data.dex, achievements: data.achievements, totals: data.totals, shop: data.shop, daily: data.daily, att: data.att, ads: data.ads, keys: data.keys, dia: data.dia, name: data.name, title: data.title, stages: data.stages, ystars: data.ystars, dexMs: data.dexMs, frames: data.frames, frame: data.frame, titles: data.titles, keyUp: data.keyUp, skins: data.skins, skin: data.skin, quest: data.quest, rank: data.rank, xp: data.xp, deal: data.deal, buys: data.buys, achChest: data.achChest,
    });
    return loadSave({ getItem: () => raw });
  } catch {
    return null;
  }
}

const max = (a, b) => Math.max(a ?? 0, b ?? 0);

// 두 기록을 합친다: 해금·최고 웨이브·별·무한 기록은 더 좋은 쪽, 도감 카드는 더 많은 쪽 (더하면 같은 코드를 두 번 불러올 때 늘어난다)
export function mergeSaves(a, b) {
  const out = { ...defaultSave(), version: 1, unlocked: max(a.unlocked, b.unlocked), records: {}, collection: {} };
  for (const id of new Set([...Object.keys(a.records ?? {}), ...Object.keys(b.records ?? {})])) {
    const x = a.records?.[id] ?? {};
    const y = b.records?.[id] ?? {};
    const r = { bestWave: max(x.bestWave, y.bestWave), stars: max(x.stars, y.stars) };
    if (x.endlessBest !== undefined || y.endlessBest !== undefined) r.endlessBest = max(x.endlessBest, y.endlessBest);
    out.records[id] = r;
  }
  for (const id of new Set([...Object.keys(a.collection ?? {}), ...Object.keys(b.collection ?? {})])) {
    out.collection[id] = max(a.collection?.[id], b.collection?.[id]);
  }
  // 도감 레벨(§99)은 더 높은 쪽
  out.dex = {};
  for (const id of new Set([...Object.keys(a.dex ?? {}), ...Object.keys(b.dex ?? {})])) out.dex[id] = max(a.dex?.[id], b.dex?.[id]);
  // 업적은 어느 한쪽이라도 이뤘으면, 누적 기록은 더 큰 쪽(싸워 본 신화는 합집합)
  // 업적은 받은 단계 수가 큰 쪽, 누적 기록도 큰 쪽(싸워 본 신화는 합집합, 요괴 처치는 종류마다 큰 쪽)
  out.achievements = {};
  for (const id of new Set([...Object.keys(a.achievements ?? {}), ...Object.keys(b.achievements ?? {})])) {
    out.achievements[id] = max(Number(a.achievements?.[id]) || 0, Number(b.achievements?.[id]) || 0);
  }
  const chest = max(a.achChest, b.achChest);
  if (chest) out.achChest = chest;
  const ta = a.totals ?? {};
  const tb = b.totals ?? {};
  const enemyKills = {};
  for (const id of new Set([...Object.keys(ta.enemyKills ?? {}), ...Object.keys(tb.enemyKills ?? {})])) enemyKills[id] = max(ta.enemyKills?.[id], tb.enemyKills?.[id]);
  const made = {};
  for (const id of new Set([...Object.keys(ta.made ?? {}), ...Object.keys(tb.made ?? {})])) made[id] = max(ta.made?.[id], tb.made?.[id]);
  out.totals = {
    kills: max(ta.kills, tb.kills),
    golden: max(ta.golden, tb.golden),
    mythicsUsed: [...new Set([...(ta.mythicsUsed ?? []), ...(tb.mythicsUsed ?? [])])],
    enemyKills,
    waves: max(ta.waves, tb.waves), awakens: max(ta.awakens, tb.awakens), mythics: max(ta.mythics, tb.mythics),
    star3: max(ta.star3, tb.star3), perfect: max(ta.perfect, tb.perfect),
    ...Object.fromEntries(MERGE_TOTALS.map((k) => [k, max(ta[k], tb[k])])), made,
  };
  // 엽전은 더 많은 쪽(더하면 두 번 불러올 때 늘어난다), 무늬는 합집합, 쓰는 무늬·사 둔 도움은 지금 기기(a) 것
  const sa = cleanShop(a.shop);
  const sb = cleanShop(b.shop);
  out.shop = cleanShop({
    coins: max(sa.coins, sb.coins), discs: [...sa.discs, ...sb.discs], disc: sa.disc, boost: sa.boost,
    winDay: [sa.winDay, sb.winDay].filter(Boolean).sort().pop() ?? null,
  });
  // 오늘의 도전 연속 기록: 더 최근에 성공한 쪽 (같은 날이면 더 긴 연속)
  const [da, db] = [cleanDaily(a.daily), cleanDaily(b.daily)];
  out.att = mergeAtt(a.att, b.att);
  out.quest = mergeQuest(a.quest, b.quest);
  out.rank = mergeRank(a.rank, b.rank);
  out.xp = max(a.xp, b.xp); // 계정 경험치(§118)
  out.deal = mergeDeal(a.deal, b.deal); // 오늘의 상점·결제 상품(§119)
  out.buys = mergeBuys(a.buys, b.buys);
  out.ads = mergeAds(a.ads, b.ads);
  // 열쇠는 많은 쪽, 다이아도 많은 쪽(더하면 두 번 불러올 때 늘어난다), 이름은 지금 기기 것(없으면 다른 쪽)
  out.keys = mergeKeys(a.keys, b.keys);
  out.dia = Math.max(cleanDia(a.dia), cleanDia(b.dia));
  out.name = cleanName(a.name) || cleanName(b.name);
  out.title = a.title ?? b.title ?? null;
  // 도감 넓히기(§110): 단계 칸은 합치고, 별·점수 보상은 더 많이 받은 쪽
  out.stages = mergeStages(a.stages, b.stages);
  out.ystars = {};
  for (const id of new Set([...Object.keys(a.ystars ?? {}), ...Object.keys(b.ystars ?? {})])) out.ystars[id] = max(a.ystars?.[id], b.ystars?.[id]);
  out.dexMs = max(a.dexMs, b.dexMs);
  // 다이아 상품(§111): 가진 것은 합집합, 쓰는 테는 지금 기기 것(없으면 다른 쪽)
  out.frames = [...new Set([...(a.frames ?? []), ...(b.frames ?? [])])];
  out.frame = a.frame ?? b.frame ?? null;
  out.titles = [...new Set([...(a.titles ?? []), ...(b.titles ?? [])])];
  out.keyUp = a.keyUp === true || b.keyUp === true;
  // 신수 겉모습(§112): 가진 것은 합집합, 입은 것은 지금 기기 것에 없는 신수만 다른 쪽
  out.skins = [...new Set([...(a.skins ?? []), ...(b.skins ?? [])])];
  out.skin = { ...(b.skin ?? {}), ...(a.skin ?? {}) };
  out.daily = (da.last ?? '') > (db.last ?? '') || ((da.last ?? '') === (db.last ?? '') && da.streak >= db.streak) ? da : db;
  return out;
}
