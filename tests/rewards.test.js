// §126 업적·도감 보상을 종류별로 골고루: 골드·정령 카드·열쇠·신수 카드·다이아
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACH_LINES, ACH_CATS, DEX_ENEMIES } from '../js/data/achLines.js';
import { starReward, DEX_MILESTONES } from '../js/data/dexbook.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';
import { giveReward } from '../js/core/rewards.js';
import { claim, claimAll } from '../js/core/achievements.js';
import { claimStar } from '../js/core/dexbook.js';
import { KEY, keysNow, spendKeys, adKeys, addKeys } from '../js/core/wallet.js';
import { buyKeyUp } from '../js/core/diashop.js';
import { defaultSave, loadSave } from '../js/storage.js';
import { mergeSaves } from '../js/savecode.js';
import { hasIcon } from '../js/ui/iconText.js';

const KINDS = ['coins', 'spirit', 'keys', 'beast', 'dia'];
const kindOf = (r) => {
  if (r.cards) return Object.keys(r.cards).every((id) => TOWERS[id]) ? 'spirit' : Object.keys(r.cards).every((id) => MYTHICS[id]) ? 'beast' : '?';
  return KINDS.find((k) => r[k] > 0) ?? (r.title ? 'title' : '?');
};
const count = (list) => list.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {});
const even = (list, slack, msg) => {
  const c = KINDS.map((k) => count(list)[k] ?? 0);
  assert.ok(Math.max(...c) - Math.min(...c) <= slack && Math.min(...c) > 0, `${msg} ${JSON.stringify(count(list))}`);
};

test('업적: 다섯 종류가 갈래마다, 첫 단계끼리도 골고루 나온다', () => {
  const all = ACH_LINES.flatMap((a) => a.tiers.map((x) => kindOf(x.reward)));
  assert.ok(!all.includes('?'));
  even(all, 6, '모두');
  for (const cat of ACH_CATS) even(ACH_LINES.filter((a) => a.cat === cat).map((a) => kindOf(a.tiers[0].reward)), 1, `${cat} 첫 단계`);
});

test('업적: 한 줄 안에서 이어지는 단계도, 창에서 위아래 줄의 첫 단계도 종류가 다르다', () => {
  for (const a of ACH_LINES) {
    const k = a.tiers.map((x) => kindOf(x.reward));
    assert.equal(new Set(k).size, k.length, `${a.id} ${k}`);
  }
  for (const cat of ACH_CATS) {
    const first = ACH_LINES.filter((a) => a.cat === cat).map((a) => kindOf(a.tiers[0].reward));
    first.forEach((k, i) => { if (i) assert.notEqual(k, first[i - 1], `${cat} ${i}`); });
  }
});

test('카드: 정령 5종·신수 5종이 다 나오고, 「불사조 친구」 줄은 불사조 카드', () => {
  const ids = new Set(ACH_LINES.flatMap((a) => a.tiers.flatMap((x) => Object.keys(x.reward.cards ?? {}))));
  assert.deepEqual([...ids].sort(), [...Object.keys(TOWERS), ...Object.keys(MYTHICS)].sort());
  for (const id of Object.keys(MYTHICS)) {
    const beasts = ACH_LINES.find((a) => a.id === `made_${id}`).tiers.flatMap((x) => Object.keys(x.reward.cards ?? {})).filter((c) => MYTHICS[c]);
    assert.deepEqual(beasts, [id]);
  }
});

test('카드 장수도 다섯 마리에게 고르게 나뉜다', () => {
  const sum = {};
  for (const a of ACH_LINES) for (const x of a.tiers) for (const [id, n] of Object.entries(x.reward.cards ?? {})) sum[id] = (sum[id] ?? 0) + n;
  for (const pool of [TOWERS, MYTHICS]) { const v = Object.keys(pool).map((id) => sum[id]); assert.ok(Math.max(...v) <= Math.min(...v) * 1.6, JSON.stringify(sum)); }
});

test('보상 전체 값은 예전과 비슷하고, 다이아는 예전 합계(435개)를 크게 넘지 않는다', () => {
  const val = (r) => (r.coins ?? 0) + (r.keys ?? 0) * 30 + (r.dia ?? 0) * 50 + Object.entries(r.cards ?? {}).reduce((s, [id, n]) => s + n * (MYTHICS[id] ? 300 : 60), 0);
  const rs = ACH_LINES.flatMap((a) => a.tiers.map((x) => x.reward));
  const total = rs.reduce((s, r) => s + val(r), 0);
  assert.ok(total > 133710 * 0.9 && total < 133710 * 1.1, String(total));
  const dia = rs.reduce((s, r) => s + (r.dia ?? 0), 0);
  assert.ok(dia > 390 && dia < 480, String(dia));
  // 뒤 단계일수록 값이 크다
  for (const a of ACH_LINES) a.tiers.forEach((x, i) => { if (i) assert.ok(val(x.reward) > val(a.tiers[i - 1].reward), `${a.id} ${i}`); });
});

test('도감 요괴 별: 60개가 다섯 종류로 나뉘고, 한 요괴의 별 세 개는 종류가 다르다', () => {
  const all = DEX_ENEMIES.map((_, i) => [0, 1, 2].map((k) => kindOf(starReward(DEX_ENEMIES[i], k))));
  for (const k of all) assert.equal(new Set(k).size, 3, String(k));
  const c = count(all.flat());
  for (const k of KINDS) assert.ok(c[k] >= 8, JSON.stringify(c));
  for (const n of [0, 1, 2]) assert.ok(new Set(all.map((k) => k[n])).size >= 3);
  // 이웃한 칸끼리 첫 별이 다르다
  all.forEach((k, i) => { if (i) assert.notEqual(k[0], all[i - 1][0]); });
});

test('도감 점수 보상 다섯 번은 다섯 종류', () => {
  assert.deepEqual(DEX_MILESTONES.map((m) => kindOf(m)), ['coins', 'keys', 'beast', 'title', 'dia']);
});

test('받으면 적힌 그대로 들어온다: 골드·열쇠·다이아·카드', () => {
  const s = { ...defaultSave(), keys: { n: 10, t: Date.now(), day: null, ad: 0 } };
  const r = giveReward(s, { coins: 100, keys: 5, dia: 3, cards: { snake: 2 } });
  assert.equal(r.save.shop.coins, s.shop.coins + 100);
  assert.equal(keysNow(r.save).n, 15);
  assert.equal(r.save.dia, 3);
  assert.equal(r.save.collection.snake, 2);
  for (const a of ACH_LINES) {
    const save = { ...defaultSave(), totals: { ...defaultSave().totals, kills: 1e6 } };
    if (a.id !== 'kills') continue;
    const c = claim(save, 'kills');
    const want = a.tiers[0].reward;
    assert.deepEqual([c.coins, c.keys, c.dia, c.cards], [want.coins ?? 0, want.keys ?? 0, want.dia ?? 0, want.cards ?? {}]);
  }
  const st = claimStar({ ...defaultSave(), totals: { ...defaultSave().totals, enemyKills: { soldier: 10 } } }, 'soldier');
  const w = starReward('soldier', 0);
  assert.deepEqual([st.coins, st.keys, st.dia, st.cards], [w.coins ?? 0, w.keys ?? 0, w.dia ?? 0, w.cards ?? {}]);
});

test('열쇠 보상은 가득 찬 때 받아도 버려지지 않는다', () => {
  const now = Date.now();
  const r = giveReward(defaultSave(), { keys: 20 });
  assert.equal(keysNow(r.save, now).n, KEY.max + 20);
  assert.equal(keysNow(r.save, now).next, 0, '가득이면 시간으로는 안 찬다');
  const back = loadSave({ getItem: () => JSON.stringify(r.save) });
  assert.equal(keysNow(back, now).n, KEY.max + 20, '저장했다 열어도 그대로');
  assert.equal(keysNow(mergeSaves(back, defaultSave()), now).n, KEY.max + 20);
  const spent = spendKeys(back, now);
  assert.equal(keysNow(spent, now + 60 * 60 * 1000).n, KEY.max + 15, '쓰면 줄고, 최대 위에서는 안 찬다');
  // 다른 방법으로 받을 때 넘친 열쇠가 깎이지 않는다
  assert.equal(keysNow(adKeys(back, '2026-12-24', now), now).n, KEY.max + 20);
  assert.equal(addKeys(back, 5, now).got, 0);
  assert.equal(keysNow(addKeys(back, 5, now).save, now).n, KEY.max + 20);
  const up = buyKeyUp({ ...giveReward(defaultSave(), { keys: 50 }).save, dia: 500 }, now);
  assert.equal(keysNow(up, now).n, 100);
});

test('모두 받기도 열쇠까지 더한다', () => {
  const t = { ...defaultSave().totals };
  for (const k of ['kills', 'golden', 'waves', 'awakens', 'mythics', 'star3', 'summons', 'merges', 'gold', 'upgrades', 'luck', 'skips', 'plays']) t[k] = 1e9;
  const r = claimAll({ ...defaultSave(), totals: t });
  assert.ok(r.keys > 0 && r.coins > 0 && r.dia > 0);
  assert.equal(keysNow(r.save).n, KEY.max + r.keys);
});

test('업적 아이콘은 모두 도트 그림', () => {
  for (const a of ACH_LINES) assert.ok(hasIcon(a.icon), `${a.id} ${a.icon}`);
});
