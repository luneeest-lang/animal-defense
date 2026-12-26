import { ENEMIES } from '../data/enemies.js';
import { TRAIT_POWER } from '../data/traits.js';

// 모든 몬스터 체력 보정 (2026-10-26: 약 5% 상향)
export const HP_BONUS = 1.05;

// 체력 증가: 웨이브마다 기본 체력의 30%씩, lateFrom 웨이브 뒤로는 웨이브마다 late 배씩 더 (동물·신화가 강해지는 후반 대응)
export const HP_GROWTH = { late: 1.07, lateFrom: 10 };

export function hpScale(waveNumber) {
  const late = HP_GROWTH.late ** Math.max(0, waveNumber - HP_GROWTH.lateFrom);
  return HP_BONUS * (1 + 0.3 * (waveNumber - 1)) * late;
}

// 웨이브가 높을수록 조금씩 빨라진다 (웨이브마다 1%, 무한 모드에서 너무 빨라지지 않게 최대 1.5배)
export function speedScale(waveNumber) {
  return Math.min(1.5, 1 + 0.01 * (waveNumber - 1));
}

export const isBoss = (type) => !!ENEMIES[type]?.boss;
// 화면 위 큰 체력 막대로 보여 줄 보스(가장 앞선 보스). 없으면 null (§129)
export const mainBoss = (game) => game.enemies.filter((e) => e.hp > 0 && isBoss(e.type)).sort((a, b) => b.dist - a.dist)[0] ?? null;

// 방패병의 직접 피해 배율: 1웨이브 50%에서 30웨이브 35%까지 단단해진다
function directMultAt(type, waveNumber) {
  const base = ENEMIES[type].directMult;
  if (base === undefined) return 1;
  return Math.max(0.35, base - (0.15 / 29) * (waveNumber - 1));
}

// hpMult: 맵 난이도에 따른 체력 배율
export function createEnemy(id, type, waveNumber, hpMult = 1) {
  const maxHp = ENEMIES[type].hp * hpScale(waveNumber) * hpMult;
  return {
    id, type, waveNumber, hp: maxHp, maxHp, dist: 0, slow: null, poison: null,
    speedMult: speedScale(waveNumber), directMult: directMultAt(type, waveNumber),
  };
}

// 먹잇감 표시(독수리 특성)가 남아 있으면 모든 피해를 더 받는다
// 여우불 잔치(§134)에 맞은 요괴도 잠깐 더 아프게 맞는다
const markMult = (e) => (e.mark > 0 ? 1 + TRAIT_POWER.mark : 1) * (e.weak ? e.weak.mult : 1);

export function damageEnemy(e, amount, kind) {
  const mult = kind === 'direct' ? e.directMult ?? 1 : 1;
  let dmg = amount * mult * (e.armor ?? 1) * markMult(e);
  // 얼음 껍질(창귀): 막이 남아 있으면 피해를 먼저 받는다
  if (e.shield > 0) {
    const absorb = Math.min(e.shield, dmg);
    e.shield -= absorb;
    dmg -= absorb;
  }
  e.hp -= dmg;
}

export function applySlow(e, factor, duration) {
  if (!e.slow || factor <= e.slow.factor) e.slow = { factor, left: duration };
  else e.slow.left = Math.max(e.slow.left, duration);
}

// by: 독을 건 동물 종류 (결과 통계용)
// maxStacks: 맹독(뱀 특성)이면 독이 그 횟수까지 겹친다(겹칠 때마다 독 피해가 한 번 몫씩 늘고 시간은 새로 센다)
export function applyPoison(e, dps, duration, by, maxStacks = 1) {
  if (maxStacks > 1 && e.poison) {
    const unit = Math.max(dps, e.poison.unit ?? e.poison.dps);
    const stacks = Math.min(maxStacks, (e.poison.stacks ?? 1) + 1);
    e.poison = { dps: unit * stacks, unit, stacks, left: Math.max(duration, e.poison.left), by };
  } else if (!e.poison || dps >= e.poison.dps) e.poison = { dps, left: duration, by };
  else e.poison.left = Math.max(e.poison.left, duration);
}

// speedFactor: 카드(서리 바람) 같은 전체 이동 속도 배율. held: 필살기가 도는 동안(§134) 걷지 않고, 기절·느려짐 시간도 줄지 않는다
export function stepEnemy(e, dt, speedFactor = 1, held = false) {
  const speed = ENEMIES[e.type].speed * (e.speedMult ?? 1) * (e.abilitySpeed ?? 1) * speedFactor;
  if (e.mark > 0) e.mark = Math.max(0, e.mark - dt);
  if (e.poison) {
    const t = Math.min(dt, e.poison.left);
    e.hp -= e.poison.dps * t * markMult(e);
    e.poison.left -= t;
    if (e.poison.left <= 0) e.poison = null;
  }
  if (held) return;
  if (e.weak && (e.weak.left -= dt) <= 0) e.weak = null;
  // 기절(구미호): 남은 기절 시간만큼은 걷지 않는다
  if (e.stun > 0) {
    const t = Math.min(dt, e.stun);
    e.stun -= t;
    dt -= t;
    if (dt <= 0) return;
  }
  if (e.slow) {
    const t = Math.min(dt, e.slow.left);
    e.dist += speed * e.slow.factor * t + speed * (dt - t);
    e.slow.left -= t;
    if (e.slow.left <= 0) e.slow = null;
  } else {
    e.dist += speed * dt;
  }
}
