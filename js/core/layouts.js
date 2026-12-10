// 길 모양: 맵마다 미리 만든 길 여러 개(data/maps.js layouts) 중 하나를 판마다 고른다.
// 길이 아닌 칸은 모두 발판(동물 자리)이다. 체력 배율은 길 모양마다 따로 맞췄다(tools/maps/calibrate.mjs)
import { MAPS } from '../data/maps.js';
import { fillBlocks } from './path.js';

export { fillBlocks };

// i번 길 모양을 입힌 맵. 없는 번호면 null
export function withLayout(map, i) {
  const l = Number.isInteger(i) ? map.layouts?.[i] : undefined;
  if (!l) return null;
  const m = { ...map, waypoints: l.waypoints, hpMult: l.hpMult, layout: i };
  m.blocks = fillBlocks(m);
  return m;
}

// 무작위 길 모양 번호. prev(바로 전 판)는 빼고 고른다
export function pickLayout(map, rng = Math.random, prev = -1) {
  const n = map.layouts?.length ?? 0;
  if (n <= 1) return 0;
  const skip = Number.isInteger(prev) && prev >= 0 && prev < n;
  let i = Math.min(Math.floor(rng() * (skip ? n - 1 : n)), (skip ? n - 2 : n - 1));
  if (skip && i >= prev) i++;
  return i;
}

export const allLayouts = () => MAPS.flatMap((m) => m.layouts.map((_, i) => withLayout(m, i)));
