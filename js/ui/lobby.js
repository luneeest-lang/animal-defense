// 로비(§71 3단계) 계산: 위 배지, 업적 빨간 점, 넘겨 본 맵
import { MAPS } from '../data/maps.js';
import { DEX_IDS, DEX_MAX, dexProgress } from '../core/dex.js';
import { ACHIEVEMENTS } from '../core/achievements.js';
import { MYTHICS } from '../data/mythics.js';
import { HERO_LINEUP } from './menuPlay.js';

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

// §93 무대형 로비 ------------------------------------------------------------

// 업적 보상 숫자: 업적 창을 마지막으로 본 뒤 새로 이룬 업적 수
export const newAchCount = (save, seen) => Math.max(0, achDoneCount(save) - (Number(seen) || 0));

// 오늘의 도전이 바뀌는 다음 자정(그 기기 시간)까지 남은 시간
export function timeLeft(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const s = Math.max(0, Math.round((next - now) / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

// 대표 신수: 무대 가운데 받침돌에 서고 프로필 그림이 된다
export const LEAD_KEY = 'td-hero-lead';
export const leadMythic = (stored) => (stored && Object.hasOwn(MYTHICS, stored) ? stored : 'cheonma');
export const stageLineup = (lead) => [lead, ...HERO_LINEUP.filter((id) => id !== lead)];
