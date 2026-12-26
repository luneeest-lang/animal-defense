// 동물 특성: 그 종류의 동물이 한 판에서 처음 각성(합성 4단계)하면 두 특성 중 하나를 고른다.
// 고른 특성은 그 판 동안 그 종류 동물 전부(단계와 상관없이)에 붙는다. 신화 동물에는 붙지 않는다.
// 효과는 core/game.js(effectiveStats, fireTowers, resolveEnemies)와 core/enemies.js(독 겹침, 표식)가 적용한다.
export const TRAIT_POWER = {
  spread: 0.6, // 세 갈래 도토리: 옆 몬스터에게 주는 피해 비율
  spreadCount: 2,
  spreadRadius: 1.5,
  critChance: 0.2, // 급소 맞히기: 치명타 확률 +20%
  crit: 1, // 치명타 피해 +100%
  quake: 0.5, // 땅울림: 범위 +50%
  push: 0.5, // 밀쳐내기: 뒤로 미는 칸 수
  freezeChance: 0.15, // 꽁꽁 얼리기
  freezeTime: 1,
  blizzard: 1, // 눈보라: 맞은 몬스터 주변 반경(칸)
  kingHunt: 1, // 왕 사냥: 보스 피해 배율 +100%
  mark: 0.2, // 먹잇감 표시: 받는 피해 +20%
  markTime: 3,
  stacks: 3, // 맹독: 독이 겹치는 최대 횟수
  contagion: 1.5, // 전염 반경(칸)
};
const P = TRAIT_POWER;
const pct = (x) => Math.round(x * 100);

export const TRAITS = {
  squirrel: {
    a: {
      icon: '🌰',
      name: '세 갈래 도토리', desc: `맞힌 몬스터 옆 ${P.spreadCount}마리도 피해 ${pct(P.spread)}%`,
      en: ['Triple Acorn', `Also hits ${P.spreadCount} nearby monsters for ${pct(P.spread)}% damage`],
    },
    b: {
      icon: '🎯',
      name: '급소 맞히기', desc: `치명타 확률 +${pct(P.critChance)}%, 치명타 피해 +${pct(P.crit)}%`,
      en: ['Weak Spot', `Crit chance +${pct(P.critChance)}%, crit damage +${pct(P.crit)}%`],
    },
  },
  elephant: {
    a: {
      icon: '💥',
      name: '땅울림', desc: `범위 공격이 ${pct(P.quake)}% 넓어진다`,
      en: ['Ground Quake', `Splash area +${pct(P.quake)}%`],
    },
    b: {
      icon: '🌀',
      name: '밀쳐내기', desc: `맞은 몬스터를 ${P.push}칸 뒤로 민다 (보스 제외)`,
      en: ['Shove', `Pushes hit monsters back ${P.push} tiles (not bosses)`],
    },
  },
  penguin: {
    a: {
      icon: '🧊',
      name: '꽁꽁 얼리기', desc: `${pct(P.freezeChance)}% 확률로 ${P.freezeTime}초 얼린다 (보스 제외)`,
      en: ['Deep Freeze', `${pct(P.freezeChance)}% chance to freeze for ${P.freezeTime}s (not bosses)`],
    },
    b: {
      icon: '❄️',
      name: '눈보라', desc: `맞은 몬스터 주변 ${P.blizzard}칸도 느려진다`,
      en: ['Blizzard', `Also slows monsters within ${P.blizzard} tile`],
    },
  },
  eagle: {
    a: {
      icon: '👑',
      name: '왕 사냥', desc: `보스에게 주는 피해 +${pct(P.kingHunt)}%`,
      en: ['King Hunt', `Boss damage +${pct(P.kingHunt)}%`],
    },
    b: {
      icon: '🔭',
      name: '먹잇감 표시', desc: `맞은 몬스터가 ${P.markTime}초 동안 모든 피해를 ${pct(P.mark)}% 더 받는다`,
      en: ['Mark Prey', `Hit monsters take ${pct(P.mark)}% more damage from everything for ${P.markTime}s`],
    },
  },
  snake: {
    a: {
      icon: '☠️',
      name: '맹독', desc: `독이 ${P.stacks}번까지 겹친다`,
      en: ['Deadly Venom', `Poison stacks up to ${P.stacks} times`],
    },
    b: {
      icon: '🦠',
      name: '전염', desc: `독에 걸린 몬스터가 쓰러지면 주변 ${P.contagion}칸에 독이 옮는다`,
      en: ['Contagion', `When a poisoned monster falls, its poison spreads within ${P.contagion} tiles`],
    },
  },
};

export const isTraitKey = (type, key) => !!TRAITS[type]?.[key] && (key === 'a' || key === 'b');
