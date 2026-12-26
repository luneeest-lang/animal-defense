import { cleanXp } from './core/account.js';
import { MAPS } from './data/maps.js';
import { WAVE_COUNT } from './core/waves.js';
import { DEX_IDS, DEX_MAX, migrateDex } from './core/dex.js';
import { defaultShop, cleanShop } from './core/shop.js';
import { defaultDaily, cleanDaily } from './core/daily.js';
import { defaultAtt, cleanAtt } from './core/attendance.js';
import { defaultAds, cleanAds } from './core/ads.js';
import { defaultKeys, cleanKeys, cleanDia, cleanName, KEY } from './core/wallet.js';
import { FRAMES } from './data/frames.js';
import { SKINS } from './data/skins.js';
import { defaultQuest, cleanQuest } from './core/quests.js';
import { defaultRank, cleanRank } from './core/rank.js';
import { defaultDeal, cleanDeal } from './core/deals.js';
import { defaultBuys, cleanBuys } from './core/paid.js';

// 다이아로 살 수 있는 칭호(§111, core/diashop.js와 같게)
const SHOP_TITLES = ['noble'];
import { ACH_LINES, LEGACY, ACH_CHESTS, DEX_ENEMIES } from './data/achLines.js';
import { TITLES } from './data/titles.js';
import { TOWERS } from './data/towers.js';
import { DEX_MILESTONES } from './data/dexbook.js';

export const SAVE_KEY = 'td-save-v1';
// 진행 중인 한 판(이어하기). 내용 검사는 core/snapshot.js의 restoreGame이 한다
export const RUN_KEY = 'td-run-v1';

export function defaultSave() {
  return { version: 1, unlocked: 1, records: {}, collection: {}, dex: {}, achievements: {}, totals: emptyTotals(), shop: defaultShop(), daily: defaultDaily(), att: defaultAtt(), ads: defaultAds(), keys: defaultKeys(), dia: 0, name: '', title: null, stages: {}, ystars: {}, dexMs: 0, frames: [], frame: null, titles: [], keyUp: false, skins: [], skin: {}, quest: defaultQuest(), rank: defaultRank(), xp: 0, deal: defaultDeal(), buys: defaultBuys() };
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

function cleanRecords(raw) {
  const records = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return records;
  for (const map of MAPS) {
    const r = raw[map.id];
    if (!r || !isNum(r.bestWave) || !isNum(r.stars)) continue;
    records[map.id] = {
      bestWave: clamp(Math.floor(r.bestWave), 0, WAVE_COUNT),
      stars: clamp(Math.floor(r.stars), 0, 3),
      // 무한 모드 최고 웨이브 (예전 저장에는 없다)
      ...(isNum(r.endlessBest) ? { endlessBest: clamp(Math.floor(r.endlessBest), 0, 99999) } : {}),
    };
  }
  return records;
}

// 도감 카드 모은 장수 { 동물·신화 id: 장수 }. 모르는 이름이나 이상한 값은 버린다
// 도감 레벨 { id: 1~30 } (§99)
function cleanDex(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of DEX_IDS) if (isNum(raw[id]) && raw[id] >= 1) out[id] = Math.min(DEX_MAX, Math.floor(raw[id]));
  return out;
}
// 예전 저장(dex가 없다)은 모은 장수를 레벨과 남은 카드로 나눈다
function cleanDexAndCards(data) {
  const collection = cleanCollection(data.collection);
  if (data.dex !== undefined) return { collection, dex: cleanDex(data.dex) };
  const m = migrateDex(collection);
  return { collection: cleanCollection(m.collection), dex: cleanDex(m.dex) };
}
function cleanCollection(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of DEX_IDS) if (isNum(raw[id]) && raw[id] > 0) out[id] = Math.floor(raw[id]);
  return out;
}

// 업적 { 줄 id: 받은 단계 수 }과 누적 기록(§98). 모르는 업적·이상한 값은 버린다.
// 예전 저장의 { 옛 id: true }는 LEGACY로 새 줄의 단계 수로 바꾼다 (업적 목록은 data/achLines.js)
const MYTHIC_IDS = ['phoenix', 'gumiho', 'cheonma', 'haetae', 'girin'];
// §109: 소환·합치기·번 골드·강화·운 시험·건너뛰기·먹이기·판 수·신수별 만들기·아슬아슬·안 팔기·오늘의 도전
const MORE_TOTALS = ['summons', 'merges', 'gold', 'upgrades', 'luck', 'skips', 'feeds', 'plays', 'lastStand', 'noSell', 'dailyWins', 'dailyBest'];
export const emptyTotals = () => ({ kills: 0, golden: 0, mythicsUsed: [], enemyKills: {}, waves: 0, awakens: 0, mythics: 0, star3: 0, perfect: 0,
  ...Object.fromEntries(MORE_TOTALS.map((k) => [k, 0])), made: {} });
function cleanAchievements(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [old, [id, n]] of Object.entries(LEGACY)) if (raw[old] === true) out[id] = Math.max(out[id] ?? 0, n);
  for (const a of ACH_LINES) {
    if (isNum(raw[a.id]) && raw[a.id] >= 1) out[a.id] = Math.max(out[a.id] ?? 0, Math.min(a.tiers.length, Math.floor(raw[a.id])));
  }
  return out;
}
function cleanMade(raw) {
  const out = {};
  for (const id of MYTHIC_IDS) if (isNum(raw?.[id]) && raw[id] >= 1) out[id] = Math.floor(raw[id]);
  return out;
}
export const MERGE_TOTALS = MORE_TOTALS;
function cleanTotals(raw) {
  const ok = (v) => (isNum(v) && v > 0 ? Math.floor(v) : 0);
  const used = Array.isArray(raw?.mythicsUsed) ? MYTHIC_IDS.filter((id) => raw.mythicsUsed.includes(id)) : [];
  const enemyKills = {};
  for (const id of DEX_ENEMIES) if (ok(raw?.enemyKills?.[id])) enemyKills[id] = ok(raw.enemyKills[id]);
  return {
    kills: ok(raw?.kills), golden: ok(raw?.golden), mythicsUsed: used, enemyKills,
    waves: ok(raw?.waves), awakens: ok(raw?.awakens), mythics: ok(raw?.mythics), star3: ok(raw?.star3), perfect: ok(raw?.perfect),
    ...Object.fromEntries(MORE_TOTALS.map((k) => [k, ok(raw?.[k])])), made: cleanMade(raw?.made),
  };
}
function cleanSkins(data) {
  const skins = Array.isArray(data.skins) ? Object.keys(SKINS).filter((id) => data.skins.includes(id)) : [];
  const skin = {};
  for (const [m, id] of Object.entries(data.skin && typeof data.skin === 'object' ? data.skin : {})) if (skins.includes(id) && SKINS[id].mythic === m) skin[m] = id;
  return { skins, skin };
}
function cleanDiaShop(data) {
  const frames = Array.isArray(data.frames) ? Object.keys(FRAMES).filter((id) => data.frames.includes(id)) : [];
  const titles = Array.isArray(data.titles) ? SHOP_TITLES.filter((id) => data.titles.includes(id)) : [];
  return { frames, frame: frames.includes(data.frame) ? data.frame : null, titles, keyUp: data.keyUp === true };
}
function cleanDexbook(data) {
  const stages = {};
  for (const id of Object.keys(TOWERS)) { const v = data.stages?.[id]; if (isNum(v) && v >= 1) stages[id] = Math.floor(v) & 15; }
  const ystars = {};
  for (const id of DEX_ENEMIES) { const v = data.ystars?.[id]; if (isNum(v) && v >= 1) ystars[id] = Math.min(3, Math.floor(v)); }
  const ms = data.dexMs;
  return { stages, ystars, dexMs: isNum(ms) && ms >= 1 ? Math.min(DEX_MILESTONES.length, Math.floor(ms)) : 0 };
}
const cleanChest = (v) => (isNum(v) && v >= 1 ? Math.min(ACH_CHESTS.length, Math.floor(v)) : 0);

export function loadSave(store) {
  try {
    const raw = store.getItem(SAVE_KEY);
    if (raw === null || raw === undefined) return defaultSave();
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return defaultSave();
    if (data.version !== 1 || !isNum(data.unlocked)) return defaultSave();
    return {
      version: 1,
      unlocked: clamp(Math.floor(data.unlocked), 1, MAPS.length),
      records: cleanRecords(data.records),
      ...cleanDexAndCards(data),
      achievements: cleanAchievements(data.achievements),
      totals: cleanTotals(data.totals),
      shop: cleanShop(data.shop),
      daily: cleanDaily(data.daily),
      att: cleanAtt(data.att),
      quest: cleanQuest(data.quest),
      rank: cleanRank(data.rank), // 랭킹 보상을 받은 기간(§140)
      xp: cleanXp(data.xp), // 계정 경험치(§118)
      // 오늘의 상점에서 받은 칸, 결제 상품(§119)
      deal: cleanDeal(data.deal),
      buys: cleanBuys(data.buys),
      ads: cleanAds(data.ads),
      // 열쇠·다이아·닉네임(§107). 예전 저장은 열쇠 가득
      keys: cleanKeys(data.keys, undefined, data.keyUp === true ? KEY.max + KEY.plus : KEY.max),
      dia: cleanDia(data.dia),
      name: cleanName(data.name),
      // 칭호(§109): 있는 칭호 id만 (가졌는지는 고를 때 본다)
      title: TITLES[data.title] ? data.title : null,
      // 도감 넓히기(§110): 정령 단계 비트, 받은 요괴 별, 받은 점수 보상
      ...cleanDexbook(data),
      // 다이아 상품(§111): 가진 테·쓰는 테·산 칭호·열쇠 +20
      ...cleanDiaShop(data),
      // 신수 겉모습(§112)
      ...cleanSkins(data),
      ...(cleanChest(data.achChest) ? { achChest: cleanChest(data.achChest) } : {}),
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(store, save) {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function starsFor(lives) {
  if (lives >= 15) return 3;
  if (lives >= 8) return 2;
  return 1;
}

// endless: 무한 모드 결과. 무한 모드 최고 기록만 바꾸고 별·해금·보통 판 기록은 그대로 둔다
export function recordResult(save, mapId, { wave, lives, won, endless = false }) {
  const index = MAPS.findIndex((m) => m.id === mapId);
  const next = { ...save, version: 1, unlocked: save.unlocked, records: { ...save.records } };
  if (index < 0) return next;
  const prev = save.records[mapId] ?? { bestWave: 0, stars: 0 };
  if (endless) {
    next.records[mapId] = { ...prev, endlessBest: Math.max(prev.endlessBest ?? 0, wave) };
    return next;
  }
  next.records[mapId] = {
    ...prev,
    bestWave: Math.max(prev.bestWave, wave),
    stars: won ? Math.max(prev.stars, starsFor(lives)) : prev.stars,
  };
  if (won) next.unlocked = Math.max(next.unlocked, Math.min(index + 2, MAPS.length));
  return next;
}

export function loadRun(store) {
  try {
    const raw = store.getItem(RUN_KEY);
    if (raw === null || raw === undefined) return null;
    const data = JSON.parse(raw);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

export function writeRun(store, run) {
  try {
    store.setItem(RUN_KEY, JSON.stringify(run));
    return true;
  } catch {
    return false;
  }
}

export function clearRun(store) {
  try {
    store.removeItem(RUN_KEY);
  } catch {
    // 저장소가 막혀 있으면 지울 것도 없다
  }
}
