// 동물·신수·요괴의 작은 움직임 (그리기 전용, 게임 규칙과 무관)
// - 숨쉬기: 발밑을 기준으로 위아래로 살짝 늘었다 줄었다 한다(옆으로는 반대로). 동물마다 박자가 다르다
// - 공격: 블렌더로 만든 곡선(data/motionCurves.js)대로 뒤로 웅크렸다가 쭉 튀어나가고 제자리로.
//   신수는 뛰어올라 덮치고 착지하며 납작해진다. 쏘는 간격이 동작보다 짧으면 간격에 맞게 줄인다
// - 요괴 걷기: 반 칸에 두 걸음(그림 두 장과 같은 박자), 걸음마다 통통 뜨고 좌우로 기우뚱
// 반환: dx(칸 크기에 대한 앞쪽 이동 비율), dy(그림 크기에 대한 위로 뜸 비율), sx·sy(가로·세로 배율), rot(앞으로 숙임, 도)
import { MOTION_CURVES } from '../data/motionCurves.js';

export const ATTACK_MS = MOTION_CURVES.attack.ms;
export const MYTHIC_ATTACK_MS = MOTION_CURVES.mythicAttack.ms;
const BREATH_MS = 650;
const BREATH = 0.022;
const WALK_STRIDE = 0.5; // 걷기 곡선 한 바퀴 = 반 칸

// 곡선의 t(0~1) 위치 값을 이웃 두 프레임 사이로 이어서 읽는다
function sample(frames, t) {
  const x = Math.min(1, Math.max(0, t)) * (frames.length - 1);
  const i = Math.min(frames.length - 2, Math.floor(x));
  const k = x - i;
  return frames[i].map((v, j) => v + (frames[i + 1][j] - v) * k);
}

export function towerMotion(now, id, shotAt, reduceMotion = false, { gap = Infinity, mythic = false } = {}) {
  if (reduceMotion) return { dx: 0, dy: 0, sx: 1, sy: 1, rot: 0 };
  let sx = 1;
  let sy = 1;
  if (!mythic) {
    const b = Math.sin(now / BREATH_MS + id * 1.7);
    sy = 1 + BREATH * b;
    sx = 1 - BREATH * 0.6 * b;
  }
  const curve = mythic ? MOTION_CURVES.mythicAttack : MOTION_CURVES.attack;
  const dur = Math.min(curve.ms, gap * 0.9);
  const age = shotAt === null || shotAt === undefined ? Infinity : now - shotAt;
  if (!(age >= 0 && age < dur)) return { dx: 0, dy: 0, sx, sy, rot: 0 };
  const [dx, dy, csx, csy, rot] = sample(curve.frames, age / dur);
  return { dx, dy, sx: sx * csx, sy: sy * csy, rot };
}

// dist: 길 위에서 걸어온 칸 수
export function walkMotion(dist, reduceMotion = false) {
  if (reduceMotion) return { dy: 0, rot: 0, sx: 1, sy: 1 };
  const phase = (((dist / WALK_STRIDE) % 1) + 1) % 1;
  const [, dy, sx, sy, rot] = sample(MOTION_CURVES.walk.frames, phase);
  return { dy, rot, sx, sy };
}
