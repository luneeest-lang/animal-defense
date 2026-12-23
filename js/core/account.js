// 내 계정 레벨(§118): 판이 끝날 때마다 정해진 경험치를 받는다. 전투 힘은 바뀌지 않는다
// 저장은 쌓인 경험치 하나(save.xp)뿐이고, 레벨은 여기서 센다
import { addCoins } from './shop.js';
import { addKeys, addDia } from './wallet.js';

export const ACC = {
  run: 100, // 한 판(이기든 지든)
  minWave: 5, // 이만큼은 막아야 받는다(바로 지고 쌓는 것 막기)
  max: 100,
  coins: 100, keys: 5, // 레벨마다
  dia: 20, diaEvery: 5, // 5의 배수 레벨마다
};

// level → level+1: 2판, 3판, 4판 … 최대 10판
export const xpNeed = (level) => ACC.run * Math.min(10, level + 1);

// 최고 레벨까지 드는 경험치
export const XP_TOTAL = Array.from({ length: ACC.max - 1 }, (_, i) => xpNeed(i + 1)).reduce((a, b) => a + b, 0);

export const cleanXp = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(XP_TOTAL, Math.floor(v)) : 0);

export function accInfo(save) {
  let have = cleanXp(save?.xp);
  let level = 1;
  while (level < ACC.max && have >= xpNeed(level)) { have -= xpNeed(level); level += 1; }
  const max = level >= ACC.max;
  return max ? { level, have: 0, need: 0, max } : { level, have, need: xpNeed(level), max };
}

// 한 판이 끝났을 때. wave: 막은 웨이브. 반환: 새 저장과 결과 창에 보여 줄 것. 못 받는 판은 null
export function gainXp(save, wave, now = Date.now()) {
  if (!(wave >= ACC.minWave)) return null;
  const before = accInfo(save);
  const xp = cleanXp(cleanXp(save.xp) + ACC.run);
  let next = { ...save, xp };
  const after = accInfo(next);
  const reward = { coins: 0, keys: 0, dia: 0 };
  for (let lv = before.level + 1; lv <= after.level; lv++) {
    next = addCoins(next, ACC.coins);
    reward.coins += ACC.coins;
    const k = addKeys(next, ACC.keys, now);
    next = k.save;
    reward.keys += k.got;
    if (lv % ACC.diaEvery === 0) { next = addDia(next, ACC.dia); reward.dia += ACC.dia; }
  }
  return { save: next, gain: xp - cleanXp(save.xp), before, after, ups: after.level - before.level, reward };
}
