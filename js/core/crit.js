// 치명타 확률과 배율(§141): 종류 기본값 + 카드 + 급소 맞히기 특성. 필살기와 독·불길은 굴리지 않는다
import { CRIT } from '../data/crit.js';
import { TRAIT_POWER } from '../data/traits.js';

export function critOf(game, type) {
  const own = CRIT.own[type] ?? {};
  const trait = type === 'squirrel' && game.traits.squirrel === 'b';
  return {
    chance: Math.min(CRIT.cap, (own.chance ?? CRIT.chance) + game.mods.critChance + (trait ? TRAIT_POWER.critChance : 0)),
    mult: (own.mult ?? CRIT.mult) + game.mods.critDamage + (trait ? TRAIT_POWER.crit : 0),
  };
}

// 능력치에 붙이는 모양. 정보 창과 공격이 같이 쓴다
export function critStats(game, type) {
  const { chance, mult } = critOf(game, type);
  return { critChance: chance, critMult: mult };
}
