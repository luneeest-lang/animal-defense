// 화면 효과(발사체, 파편, 보상 숫자, 문구, 흔들림, 번쩍임)의 상태.
// 좌표는 맵 칸 단위, 시간은 ms. 그리기는 render.js가 한다.

export const EFFECT_LIMIT = 400;
export const LIFE = {
  projectile: 180, beam: 260, shock: 320, suck: 650, particle: 520, coin: 950, ring: 420, impact: 420, spike: 800, text: 1100, flash: 320, damage: 650,
};
export const SHAKE_MS = 450;
export const DMG_MERGE_MS = 520; // 이 사이에 맞은 피해는 한 숫자로 모은다 (§129)
// 맨 윗줄 칸에서 뜬 글자가 화면 밖으로 잘리지 않게 이 줄보다 위로는 올리지 않는다
const TOP_TEXT_Y = 1.6;

import { ENEMIES } from '../data/enemies.js';
import { MYTHICS } from '../data/mythics.js';
import { t, mythicName } from '../i18n.js';
import { MAX_STARS } from '../core/mythics.js';
import { SKILLS, SKILL_RATE } from '../core/skills.js';

// 처치 파편 색 (몬스터 도트의 주색)
export const ENEMY_COLORS = {
  soldier: '#5fbf4a', runner: '#e0453a', tank: '#8d99a3', shield: '#eceff1',
  splitter: '#a85be0', mini: '#a85be0', boss: '#c8302a', golden: '#ffd23f', bat: '#7a4aa0', healer: '#3f9a52',
  slimeKing: '#5fd35a', lich: '#8a4fd0', lavaGolem: '#ff7a1a', shadowWolf: '#3a3a4a', dragon: '#2a2a36',
  snowball: '#e8f2fb', frost: '#9fd8ff', changgwi: '#7fb8e0', jangsanbeom: '#f4f8fc', snowClone: '#f4f8fc', duoksini: '#2f9a86', gangcheori: '#ff7a1a',
};
const GOLD = ['#ffd23f', '#fff3b0', '#ffb703'];
// 발사체가 닿는 순간 튀는 파편: 다람쥐 도토리 껍질, 코끼리 물보라, 펭귄 얼음 조각, 독수리 금빛 섬광, 뱀 독 거품
const IMPACT = {
  squirrel: { colors: ['#8a5a2b', '#c9945a', '#5a3a18'], count: 5, speed: 1.4, size: 0.06 },
  elephant: { colors: ['#7fd0ff', '#bff0ff', '#ffffff'], count: 8, speed: 1.9, size: 0.06 },
  penguin: { colors: ['#bff0ff', '#ffffff', '#5fb0e0'], count: 6, speed: 1.6, size: 0.05 },
  eagle: { colors: ['#ffd23f', '#fff6c0'], count: 4, speed: 2.4, size: 0.05 },
  snake: { colors: ['#7dff6a', '#2f9a3c', '#c8ff9a'], count: 5, speed: 0.9, size: 0.07 },
};
const RAINBOW = ['#ff5e5e', '#ffb03b', '#ffe94d', '#6bff8a', '#4fc3ff', '#b77dff'];
// 보스 능력 문구
const BOSS_FX = ['rage', 'split', 'summon', 'dash', 'roar', 'iceShell', 'blizzard', 'clones', 'smash', 'drought'];
const BIG_FX = new Set(['roar', 'blizzard', 'drought']);
// 얼음 능력(§91)은 하늘색 고리
const ICY = new Set(['iceShell', 'blizzard', 'clones']);

// 화면 효과 전용 난수. 소환 같은 게임 규칙의 무작위(Math.random)와 섞이지 않게 따로 쓴다.
export function effectRng(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

const numText = (n, crit) => `${n.toLocaleString('en-US')}${crit ? '!' : ''}`;
export const DROP_MS = 300; // 불덩이·여우불이 날아와 닿기까지

export function createEffects(rng = effectRng(Date.now())) {
  let list = [];
  const hits = new Map();
  let shakeAt = -Infinity;
  let shakePower = 0;
  let flashAt = -Infinity;
  let cast = null; // 지금 보이는 필살기 연출 { mythic, x, y, t, life }
  let pulseAt = -Infinity; // 블랙홀이 몬스터를 삼킨 시각

  const add = (fx) => {
    list.push(fx);
    if (list.length > EFFECT_LIMIT) list.splice(0, list.length - EFFECT_LIMIT);
  };

  // 한 점에서 사방으로 튀는 네모 파편
  function burst(x, y, count, colors, speed, size, now) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rng() * 0.6;
      const v = speed * (0.6 + rng() * 0.7);
      add({
        kind: 'particle', x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - speed * 0.5,
        color: colors[i % colors.length], size, t: now, life: LIFE.particle,
      });
    }
  }

  const shakeLevel = (now) => {
    const k = 1 - (now - shakeAt) / SHAKE_MS;
    return k > 0 ? k * shakePower : 0;
  };

  // 피해 숫자(§129): 한 요괴에 하나. 잇달아 맞은 피해는 모아서 한 숫자로 키운다.
  // 필살기 숫자는 따로 크게, 치명타(§141)는 모으지 않고 따로 튀어 오른다
  const damageKind = (f) => (f.skill ? 'skill' : f.crit ? 'crit' : 'plain');
  const DAMAGE_LIFE = { skill: 1100, crit: 800, plain: LIFE.damage };
  function damage(ev, now, poison = false) {
    const amount = Math.max(1, Math.round(ev.amount));
    const kind = damageKind(ev);
    const mine = list.filter((f) => f.kind === 'damage' && f.enemyId === ev.enemyId && now - f.t < f.life);
    if (kind !== 'skill' && mine.some((f) => f.skill)) return;
    const live = kind !== 'crit' && mine.find((f) => damageKind(f) === kind && now - f.born < (kind === 'skill' ? 1200 : DMG_MERGE_MS));
    if (live) {
      live.sum += amount;
      live.poison &&= poison;
      live.text = numText(live.sum);
      // 자리와 수명을 새로 잡고, 너무 잦지 않게 다시 튄다
      Object.assign(live, { x: ev.x, y: ev.y, t: now - live.life * 0.12 });
      if (now - live.pop > 200) live.pop = now;
      return;
    }
    list = list.filter((f) => !mine.includes(f) || (kind !== 'skill' && damageKind(f) !== kind));
    add({
      kind: 'damage', enemyId: ev.enemyId, sum: amount, poison, ...(ev.skill ? { skill: true } : {}), ...(kind === 'crit' ? { crit: true } : {}),
      x: ev.x, y: ev.y, text: numText(amount, kind === 'crit'), born: now, pop: now, t: now, life: DAMAGE_LIFE[kind],
    });
  }

  // 지금 흔들림보다 셀 때만 새로 흔든다
  function shake(power, now) {
    if (power >= shakeLevel(now)) {
      shakeAt = now;
      shakePower = power;
    }
  }

  return {
    // center: 맵 가운데(칸 좌표). 미션 문구를 띄울 자리
    fromEvent(ev, now, center = { x: 8, y: 5 }) {
      if (ev.type === 'shot') {
        add({ kind: 'projectile', tower: ev.tower, from: ev.from, to: ev.to, t: now, life: LIFE.projectile });
        // 닿는 순간(발사체가 날아가는 시간 뒤)에 파편과 코끼리 충격파
        const hitAt = now + LIFE.projectile;
        const im = IMPACT[ev.tower];
        if (im) burst(ev.to.x, ev.to.y, im.count, im.colors, im.speed, im.size, hitAt);
        if (ev.tower === 'elephant') add({ kind: 'shock', x: ev.to.x, y: ev.to.y, color: '#bff0ff', t: hitAt, life: LIFE.shock });
        if (ev.targetId !== undefined) hits.set(ev.targetId, now);
      } else if (ev.type === 'hit') {
        damage(ev, now);
      } else if (ev.type === 'skillHit') {
        // 벼락 소나기: 하늘에서 그 요괴에게 벼락
        if (ev.mythic === 'girin') {
          add({ kind: 'thunder', x: ev.x, y: ev.y, seed: Math.floor(rng() * 1e6), t: now, life: 260 });
          add({ kind: 'impact', mythic: 'girin', x: ev.x, y: ev.y, seed: Math.floor(rng() * 1e6), big: true, t: now, life: LIFE.impact });
          shake(0.35, now);
        } else if (ev.mythic === 'phoenix') shake(0.35, now);
      } else if (ev.type === 'traitProc') {
        // 특성 발동: 꽁꽁 얼리기는 얼음빛 고리와 얼음 조각, 전염은 초록 고리가 번진다
        if (ev.proc === 'freeze') {
          add({ kind: 'ring', x: ev.x, y: ev.y, color: '#bff0ff', big: false, reach: 0.6, t: now, life: LIFE.ring });
          burst(ev.x, ev.y, 6, ['#e8fbff', '#8fd8ff'], 1.2, 0.06, now);
        } else if (ev.proc === 'contagion') {
          add({ kind: 'ring', x: ev.x, y: ev.y, color: '#7dff5a', big: false, reach: ev.r ?? 1.5, t: now, life: LIFE.ring * 1.4 });
        }
      } else if (ev.type === 'heal') {
        // 치유사: 초록 고리가 퍼지고 회복 빛가루가 오른다
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#6dff8a', big: false, reach: ev.r ?? 1.5, t: now, life: LIFE.ring * 1.6 });
        burst(ev.x, ev.y, 8, ['#b8ffb0', '#6dff8a', '#ffffff'], 1, 0.05, now);
      } else if (ev.type === 'poisonTick') {
        // 독 피해: 독만 맞고 있으면 초록 숫자, 다른 피해도 받는 중이면 그 숫자에 더한다
        damage(ev, now, true);
      } else if (ev.type === 'death' && ev.enemy === 'golden') {
        // 황금 몬스터 처치: 금화 폭죽과 큰 보상 숫자
        burst(ev.x, ev.y, 34, GOLD, 3.4, 0.11, now);
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#ffd23f', big: true, t: now, life: LIFE.ring });
        add({ kind: 'text', x: ev.x, y: ev.y, text: `+${ev.reward}🪙`, big: true, t: now, life: LIFE.text });
        shake(0.35, now);
      } else if (ev.type === 'goldenSpawn') {
        add({ kind: 'text', x: center.x, y: center.y, text: t('fx.golden'), big: true, t: now, life: LIFE.text * 1.4 });
        burst(ev.x, ev.y, 14, GOLD, 2, 0.08, now);
      } else if (ev.type === 'goldenEscape') {
        add({ kind: 'text', x: ev.x, y: ev.y, text: t('fx.escaped'), big: false, t: now, life: LIFE.text });
      } else if (ev.type === 'missionStart') {
        add({ kind: 'text', x: center.x, y: center.y, text: t('fx.newMission'), big: false, t: now, life: LIFE.text });
      } else if (ev.type === 'missionDone') {
        add({ kind: 'text', x: center.x, y: center.y, text: t('fx.missionDone'), big: true, t: now, life: LIFE.text * 1.4 });
        burst(center.x, center.y, 24, GOLD, 2.6, 0.1, now);
      } else if (ev.type === 'missionFail') {
        add({ kind: 'text', x: center.x, y: center.y, text: t('fx.missionFail'), big: false, warn: true, t: now, life: LIFE.text });
      } else if (ev.type === 'death') {
        const boss = !!ENEMIES[ev.enemy]?.boss;
        burst(ev.x, ev.y, boss ? 28 : 8, [ENEMY_COLORS[ev.enemy] ?? '#ffffff', '#ffffff'], boss ? 3.2 : 2.2, boss ? 0.12 : 0.08, now);
        // 골드 글자는 보스만 (작은 요괴마다 띄우면 숫자가 겹쳐 어지럽다, §129)
        if (boss) {
          add({ kind: 'coin', x: ev.x, y: ev.y, text: `+${ev.reward}`, t: now, life: LIFE.coin });
          add({ kind: 'ring', x: ev.x, y: ev.y, color: '#ff4d4d', big: true, t: now, life: LIFE.ring });
          shake(1, now);
        }
      } else if (ev.type === 'bossSkill') {
        const roar = BIG_FX.has(ev.skill);
        // 내려찍기(§137): 맞은 자리에 큰 고리와 흙먼지
        if (ev.target) {
          add({ kind: 'ring', x: ev.target.x, y: ev.target.y, color: '#ff3b30', big: true, reach: 1.1, t: now, life: LIFE.ring * 1.6 });
          burst(ev.target.x, ev.target.y, 18, ['#8a6a4a', '#d8c39a', '#ff9f43'], 2.4, 0.1, now);
          add({ kind: 'text', x: Math.min(Math.max(ev.target.x, 1.5), center.x * 2 - 1.5), y: Math.max(ev.target.y - 0.4, TOP_TEXT_Y), text: t('fx.smash'), big: false, warn: true, t: now, life: LIFE.text });
          shake(0.6, now);
          return;
        }
        if (ev.skill === 'drought') {
          add({ kind: 'text', x: center.x, y: center.y, text: t('fx.drought', { pct: Math.round((1 - ENEMIES.gangcheori.drought.rate) * 100) }), big: false, warn: true, t: now, life: LIFE.text * 1.4 });
          add({ kind: 'ring', x: ev.x, y: ev.y, color: '#ff7a1a', big: true, reach: 4, t: now, life: LIFE.ring * 2 });
          burst(ev.x, ev.y, 26, ['#ff7a1a', '#ffd23f', '#8a3a10'], 3, 0.1, now);
          shake(0.6, now);
          return;
        }
        const icy = ICY.has(ev.skill);
        add({ kind: 'text', x: ev.x, y: Math.max(ev.y, TOP_TEXT_Y), text: BOSS_FX.includes(ev.skill) ? t(`fx.${ev.skill}`) : '!', big: roar, warn: !icy, t: now, life: LIFE.text });
        add({ kind: 'ring', x: ev.x, y: ev.y, color: icy ? '#7fd0ff' : roar ? '#ff3b30' : '#ff9f43', big: roar, reach: roar ? 2.5 : 0.8, t: now, life: LIFE.ring });
        if (icy) burst(ev.x, ev.y, roar ? 26 : 12, ['#ffffff', '#bff0ff', '#7fd0ff'], roar ? 3 : 1.8, 0.08, now);
        if (roar) shake(0.6, now);
      } else if (ev.type === 'upgrade') {
        // §92: 강화한 동물을 따르는 신수 위에 금빛 고리와 "불사조 +20%!"
        for (const b of ev.boosts ?? []) {
          add({ kind: 'ring', x: b.x, y: b.y, color: '#ffd23f', big: false, reach: 0.7, t: now, life: LIFE.ring });
          burst(b.x, b.y, 12, GOLD, 1.8, 0.07, now);
          add({ kind: 'text', x: Math.min(Math.max(b.x, 1.8), center.x * 2 - 1.8), y: Math.max(b.y - 0.5, TOP_TEXT_Y), text: t('fx.upgradeBoost', { name: mythicName(b.mythic), pct: 20 }), big: false, t: now, life: LIFE.text * 1.3 });
        }
      } else if (ev.type === 'youngSummon') {
        burst(ev.x, ev.y, 10, ['#ffffff', '#bff0ff', '#ffd23f'], 1.6, 0.06, now);
        add({ kind: 'text', x: Math.min(Math.max(ev.x, 1.5), center.x * 2 - 1.5), y: Math.max(ev.y - 0.4, TOP_TEXT_Y), text: t('fx.young'), big: false, t: now, life: LIFE.text });
      } else if (ev.type === 'chill') {
        // 서리 귀신이 쓰러지며 뿜는 찬바람(§91)
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#bff0ff', big: false, reach: ev.r, t: now, life: LIFE.ring });
        burst(ev.x, ev.y, 10, ['#ffffff', '#bff0ff'], 1.6, 0.06, now);
        if (ev.count) add({ kind: 'text', x: ev.x, y: Math.max(ev.y, TOP_TEXT_Y), text: t('fx.chill'), big: false, t: now, life: LIFE.text });
      } else if (ev.type === 'mythic') {
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#ff5ec4', big: true, reach: 2.2, t: now, life: LIFE.ring * 2 });
        burst(ev.x, ev.y, 30, RAINBOW, 3, 0.11, now);
        add({ kind: 'text', x: ev.x, y: ev.y, text: t('fx.mythic', { name: MYTHICS[ev.mythic] ? mythicName(ev.mythic) : '' }), big: true, t: now, life: LIFE.text * 1.6 });
        // 먹이기 안내(§89): 신수가 생기면 정령을 먹일 수 있다고 한 줄 더
        if (!ev.quiet) add({ kind: 'text', x: ev.x, y: ev.y, dy: 0.75, text: t('fx.feedHint'), big: false, t: now + 600, life: LIFE.text * 2 });
        shake(0.7, now);
      } else if (ev.type === 'feed') {
        // 신수 먹이기(§89): 빛가루가 모이고 하늘색 경험치 숫자
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#bff0ff', big: false, reach: 0.5, t: now, life: LIFE.ring });
        burst(ev.x, ev.y, 10, ['#fff3b0', '#bff0ff', '#ffffff'], 1.4, 0.06, now);
        // 별이 오르면 별 문구가 대신 뜬다 (글자가 겹치지 않게)
        if (!ev.starUp) add({ kind: 'text', x: ev.x, y: Math.max(ev.y, TOP_TEXT_Y), text: `+${ev.exp} EXP`, exp: true, big: false, t: now, life: LIFE.text });
      } else if (ev.type === 'mythicStar') {
        // 큰 글자가 판 왼쪽·오른쪽 끝에서 잘리지 않게 가운데 쪽으로 당긴다
        const tx = Math.min(Math.max(ev.x, 2), center.x * 2 - 2);
        // 별이 올랐다: 금빛 고리·폭죽과 "★2 불사조"
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#ffd23f', big: true, reach: ev.stars >= MAX_STARS ? 2.2 : 1.5, t: now, life: LIFE.ring * 1.5 });
        burst(ev.x, ev.y, ev.stars >= MAX_STARS ? 30 : 18, GOLD, 2.6, 0.1, now);
        add({ kind: 'text', x: tx, y: Math.max(ev.y - 0.6, TOP_TEXT_Y), text: t('fx.starUp', { stars: ev.stars, name: mythicName(ev.mythic) }), big: true, t: now, life: LIFE.text * 1.4 });
        if (ev.stars >= MAX_STARS) add({ kind: 'text', x: tx, y: Math.max(ev.y - 0.6, TOP_TEXT_Y), dy: 0.75, text: t('fx.newPower'), big: false, t: now + 400, life: LIFE.text * 1.4 });
        shake(ev.stars >= MAX_STARS ? 0.5 : 0.3, now);
      } else if (ev.type === 'mythicShot') {
        // §88: 날아가는 모양은 render.js가 그리고, 닿는 순간 신화마다 다른 터짐(impact)을 남긴다.
        // seed: 번개 모양·불똥 자리를 효과마다 다르게 (그리는 동안은 고정)
        const seed = Math.floor(rng() * 1e6);
        const big = (ev.stars ?? 0) >= MAX_STARS;
        if (ev.mythic === 'cheonma') {
          add({ kind: 'beam', from: ev.from, to: ev.to, seed, big, t: now, life: LIFE.beam });
          add({ kind: 'impact', mythic: 'cheonma', x: ev.to.x, y: ev.to.y, from: ev.from, seed, big, t: now, life: LIFE.impact });
        } else {
          add({ kind: 'projectile', tower: ev.mythic, from: ev.from, to: ev.to, seed, big, t: now, life: LIFE.projectile });
          // 기린은 초당 다섯 번 쏘므로 터짐을 짧게
          const life = ev.mythic === 'girin' ? LIFE.impact * 0.6 : LIFE.impact;
          add({ kind: 'impact', mythic: ev.mythic, x: ev.to.x, y: ev.to.y, from: ev.from, seed, big, t: now + LIFE.projectile, life });
        }
      } else if (ev.type === 'quake') {
        // 해태 땅울림: 맞은 적 발밑마다 바위 가시가 솟는다 (B안)
        const big = (ev.stars ?? 0) >= MAX_STARS;
        for (const p of ev.spots ?? []) add({ kind: 'spike', x: p.x, y: p.y, seed: Math.floor(rng() * 1e6), big, t: now, life: LIFE.spike });
        shake(0.3, now);
      } else if (ev.type === 'stun') {
        // 기절은 글자 대신 몬스터 머리 위에서 도는 별로 보여 준다(render.js). 맞는 순간 작은 별빛만
        burst(ev.x, ev.y, 4, ['#ffd23f', '#fff6c0'], 1.2, 0.05, now);
      } else if (ev.type === 'leak') {
        flashAt = now;
        // 블랙홀에 빨려 들어간다: 그 자리에서 돌며 작아지고, 블랙홀이 꿀렁인다
        pulseAt = now;
        add({ kind: 'suck', enemy: ev.enemy, x: ev.x, y: ev.y, spin: rng() < 0.5 ? -1 : 1, t: now, life: LIFE.suck });
      }
    },
    // 특성을 고른 순간: 그 종류 동물마다 금빛 고리·반짝임, 맵 가운데에 특성 이름
    traitPicked(spots, text, center, now) {
      for (const p of spots) {
        add({ kind: 'ring', x: p.x, y: p.y, color: '#ffd23f', big: true, t: now, life: LIFE.ring * 1.4 });
        burst(p.x, p.y, 12, GOLD, 2, 0.08, now);
      }
      add({ kind: 'text', x: center.x, y: center.y, text, big: true, t: now, life: LIFE.text * 1.6 });
      shake(0.3, now);
    },
    // 운 시험(§81): 대박이면 금빛 폭죽, 좋으면 고리, 꽝이면 맵 가운데에 회색 연기
    // 글씨는 맵 가운데(center)에 띄운다: 맨 윗줄 칸에 나오면 글씨가 화면 밖으로 잘리기 때문
    luck(result, x, y, text, center, now, sub = '') {
      if (result === 'miss') {
        burst(x, y, 14, ['#8a8078', '#b5aca2', '#5e5650'], 1.1, 0.1, now);
        add({ kind: 'text', x: center.x, y: center.y, text, big: true, t: now, life: LIFE.text * 1.3 });
        return;
      }
      const big = result === 'awaken';
      add({ kind: 'ring', x, y, color: '#ffd23f', big: true, t: now, life: LIFE.ring * (big ? 1.6 : 1.2) });
      burst(x, y, big ? 30 : 14, GOLD, big ? 3 : 1.8, big ? 0.11 : 0.08, now);
      add({ kind: 'text', x: center.x, y: center.y, text, big: true, t: now, life: LIFE.text * (big ? 1.6 : 1.2) });
      if (sub) add({ kind: 'text', x: center.x, y: center.y, dy: 0.75, text: sub, big: false, t: now, life: LIFE.text * (big ? 1.6 : 1.2) });
      if (big) shake(0.5, now);
    },
    // 필살기 시작(§129). road: 요괴가 있는 데까지의 길 위 점들(입구 → 앞). 규칙의 초를 화면의 ms로 바꿔 맞춘다
    skill(ev, road, now) {
      const ms = (s) => (s * 1000) / SKILL_RATE;
      const { mythic } = ev;
      cast = { mythic, x: ev.x, y: ev.y, t: now, life: ms(SKILLS[mythic].time) };
      const seed = () => Math.floor(rng() * 1e6);
      const n = Math.max(1, road.length);
      if (mythic === 'phoenix' || mythic === 'gumiho') {
        const kind = mythic === 'phoenix' ? 'drop' : 'fox';
        const from = { x: ev.x, y: ev.y };
        for (const s of ev.spots) add({ kind, x: s.x, y: s.y, from, seed: seed(), hit: true, t: now + Math.max(0, ms(s.delay) - DROP_MS), life: DROP_MS + 1100 });
        road.forEach((p, i) => add({
          kind, x: p.x + (rng() - 0.5) * 0.7, y: p.y + (rng() - 0.5) * 0.6, from, seed: seed(), t: now + 40 + ((i * 397) % 1100), life: DROP_MS + 900,
        }));
        shake(0.5, now);
      } else if (mythic === 'haetae') {
        for (const s of ev.spots) add({ kind: 'spike', x: s.x, y: s.y, seed: seed(), big: true, t: now + ms(s.delay), life: LIFE.spike * 1.5 });
        road.forEach((p, i) => add({ kind: 'spike', x: p.x, y: p.y, seed: seed(), t: now + 80 + (i / n) * 900, life: LIFE.spike }));
        add({ kind: 'ring', x: ev.x, y: ev.y, color: '#ffe6b0', big: true, reach: 7, t: now, life: 900 });
        shake(1, now);
      } else if (mythic === 'cheonma') {
        // 회오리 셋이 앞에서 입구 쪽으로 길을 거슬러 간다
        for (let i = 0; i < 3; i++) add({ kind: 'whirl', path: [...road].reverse(), x: 0, y: 0, seed: seed(), t: now + i * 260, life: ms(SKILLS.cheonma.time) - 300 });
        shake(0.4, now);
      }
    },
    // 지금 도는 필살기 연출. 없으면 null
    casting(now) {
      return cast && now - cast.t < cast.life ? cast : null;
    },
    summon(x, y, now) {
      add({ kind: 'ring', x, y, color: '#ffffff', big: false, t: now, life: LIFE.ring });
      burst(x, y, 6, ['#ffffff', '#fff3b0'], 1.2, 0.07, now);
    },
    // first: 그 판의 첫 합성이면 크게 축하하고 "합치면 더 세져요!"를 한 줄 더 띄운다(§59)
    merge(x, y, level, now, name = '', first = false) {
      const awakened = level >= 3;
      const big = awakened || first;
      add({ kind: 'ring', x, y, color: '#ffd23f', big, t: now, life: LIFE.ring });
      burst(x, y, awakened ? 22 : first ? 18 : 10, GOLD, big ? 2.6 : 1.6, big ? 0.1 : 0.08, now);
      const word = t(awakened ? 'fx.awaken' : 'fx.grow');
      add({ kind: 'text', x, y, text: name ? `${word} ${name}` : word, big, t: now, life: LIFE.text });
      if (first) add({ kind: 'text', x, y, dy: 0.75, text: t('fx.firstMerge'), big: false, t: now, life: LIFE.text * 1.6 });
      if (awakened) shake(0.4, now);
      else if (first) shake(0.2, now);
    },
    note(x, y, text, now) {
      list = list.filter((f) => !f.note);
      add({ kind: 'text', note: true, x, y, text, big: false, t: now, life: LIFE.text });
    },
    waveClear(x, y, bonus, now) {
      add({ kind: 'text', x, y, text: t('fx.waveClear', { bonus }), big: false, t: now, life: LIFE.text });
      burst(x, y, 12, GOLD, 1.8, 0.08, now);
    },
    hitTime(enemyId) {
      return hits.get(enemyId) ?? -Infinity;
    },
    active(now) {
      list = list.filter((f) => now - f.t < f.life);
      for (const [id, t] of hits) if (now - t > 1000) hits.delete(id);
      // 아직 시작하지 않은 효과(발사체가 닿을 때 튈 파편 등)는 남겨 두고 그리지 않는다
      return list.filter((f) => now >= f.t);
    },
    // 화면 흔들림 세기 0~1
    shake(now) {
      return shakeLevel(now);
    },
    // 블랙홀이 몬스터를 삼킨 뒤 꿀렁임 세기 0~1
    portalPulse(now) {
      const k = 1 - (now - pulseAt) / (LIFE.suck * 1.4);
      return k > 0 ? Math.min(1, k) : 0;
    },
    // 적이 집에 도착했을 때 붉은 번쩍임 세기 0~1
    flash(now) {
      const k = 1 - (now - flashAt) / LIFE.flash;
      return k > 0 ? Math.min(1, k) : 0;
    },
  };
}
