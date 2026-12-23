// 로비(§71 3단계) 계산: 위 배지, 업적 빨간 점, 넘겨 본 맵
import { MAPS } from '../data/maps.js';
import { DEX_IDS, DEX_MAX, dexInfo } from '../core/dex.js';
import { claimableCount, nextChest } from '../core/achievements.js';
import { MYTHICS } from '../data/mythics.js';
import { starReadyCount, nextMilestone } from '../core/dexbook.js';
import { HERO_LINEUP } from './menuPlay.js';


export function lobbyBadges(save) {
  const dexLevel = DEX_IDS.reduce((s, id) => s + Math.min(DEX_MAX, save.dex?.[id] ?? 0), 0);
  const stars = MAPS.reduce((s, m) => s + (save.records?.[m.id]?.stars ?? 0), 0);
  return { dexLevel, dexMax: DEX_IDS.length * DEX_MAX, stars, starsMax: MAPS.length * 3 };
}

// 도감 빨간 점(§99): 지금 레벨 업할 수 있는 도감 칸 수
// §110: 받을 요괴 별과 도감 점수 보상도 센다
export const dexReadyCount = (save) => DEX_IDS.filter((id) => dexInfo(save, id).ready).length + starReadyCount(save) + (nextMilestone(save).ready ? 1 : 0);

// 업적 빨간 점·숫자(§98): 받을 수 있는 업적 단계 + 열 수 있는 점수 상자
export const newAchCount = (save) => claimableCount(save) + (nextChest(save).ready ? 1 : 0);
export const hasNewAch = (save) => newAchCount(save) > 0;

// 열린 맵이면 그 맵 id, 잠겼으면 null
export function focusTarget(save, mapId) {
  const i = MAPS.findIndex((m) => m.id === mapId);
  return i >= 0 && i < Math.max(1, save.unlocked ?? 1) ? mapId : null;
}

// §93 무대형 로비 ------------------------------------------------------------


// 오늘의 도전이 바뀌는 다음 자정(그 기기 시간)까지 남은 시간
export function timeLeft(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const s = Math.max(0, Math.round((next - now) / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

// 이번 주가 끝날 때(월요일 0시)까지 오늘 말고 남은 날
export const weekDaysLeft = (now = new Date()) => 6 - ((now.getDay() + 6) % 7);

// 대표 신수: 무대 가운데 받침돌에 서고 프로필 그림이 된다
export const LEAD_KEY = 'td-hero-lead';
export const leadMythic = (stored) => (stored && Object.hasOwn(MYTHICS, stored) ? stored : 'cheonma');
export const stageLineup = (lead) => [lead, ...HERO_LINEUP.filter((id) => id !== lead)];
