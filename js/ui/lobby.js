// 로비(§71 3단계) 계산: 위 배지, 업적 빨간 점, 넘겨 본 맵
import { MAPS } from '../data/maps.js';
import { DEX_IDS, DEX_MAX, dexProgress } from '../core/dex.js';
import { ACHIEVEMENTS } from '../core/achievements.js';

export const ACH_SEEN_KEY = 'td-ach-seen';

export function lobbyBadges(save) {
  const col = save.collection ?? {};
  const dexLevel = DEX_IDS.reduce((s, id) => s + dexProgress(id, col[id] ?? 0).level, 0);
  const stars = MAPS.reduce((s, m) => s + (save.records?.[m.id]?.stars ?? 0), 0);
  return { dexLevel, dexMax: DEX_IDS.length * DEX_MAX, stars, starsMax: MAPS.length * 3 };
}

export const achDoneCount = (save) => ACHIEVEMENTS.filter((a) => save.achievements?.[a.id]).length;
export const hasNewAch = (save, seen) => achDoneCount(save) > (Number(seen) || 0);

// 열린 맵이면 그 맵 id, 잠겼으면 null
export function focusTarget(save, mapId) {
  const i = MAPS.findIndex((m) => m.id === mapId);
  return i >= 0 && i < Math.max(1, save.unlocked ?? 1) ? mapId : null;
}
