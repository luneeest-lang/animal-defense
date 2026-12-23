// 휴대폰 앱(§124): 앱 저장소에 기록 두기, 전투 중 화면 켜 두기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { appStore, createAwake } from '../js/nativeApp.js';
import { GAME_KEYS } from '../js/platform.js';

const mem = (init = {}) => { const d = { ...init }; return { d, getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: (k) => { delete d[k]; } }; };
const prefs = (init = {}) => {
  const d = { ...init };
  return { d, get: async ({ key }) => ({ value: key in d ? d[key] : null }), set: async ({ key, value }) => { d[key] = value; }, remove: async ({ key }) => { delete d[key]; } };
};

test('앱이 아니면 앱 저장소를 쓰지 않는다', async () => {
  assert.equal(await appStore(undefined, mem()), null);
});

test('앱 저장소가 비어 있으면 브라우저 기록을 옮겨 담는다', async () => {
  const p = prefs();
  const s = await appStore(p, mem({ 'td-save-v1': 'A', 'td-lang': 'en', other: 'x' }));
  assert.equal(s.getItem('td-save-v1'), 'A');
  assert.deepEqual(p.d, { 'td-save-v1': 'A', 'td-lang': 'en' });
});

test('브라우저 기록이 지워지거나 낡아도 앱 저장소의 기록을 쓴다', async () => {
  const p = prefs({ 'td-save-v1': 'NEW' });
  assert.equal((await appStore(p, mem())).getItem('td-save-v1'), 'NEW');
  const local = mem({ 'td-save-v1': 'OLD', 'td-run-v1': 'ENDED' });
  const s = await appStore(p, local);
  assert.equal(s.getItem('td-save-v1'), 'NEW');
  assert.equal(s.getItem('td-run-v1'), null, '끝난 판이 되살아나지 않는다');
  assert.deepEqual(local.d, { 'td-save-v1': 'NEW' });
});

test('쓰기와 지우기는 두 곳에 함께 하고, 브라우저 저장소가 막혀도 저장된다', async () => {
  const p = prefs();
  const local = mem();
  const s = await appStore(p, local);
  s.setItem('td-save-v1', 'B'); s.setItem('td-run-v1', 'R'); s.removeItem('td-run-v1');
  assert.equal(s.getItem('td-save-v1'), 'B');
  assert.deepEqual([p.d, local.d], [{ 'td-save-v1': 'B' }, { 'td-save-v1': 'B' }]);
  const fail = () => { throw new Error('no'); };
  const s2 = await appStore(p, { getItem: fail, setItem: fail, removeItem: fail });
  s2.setItem('td-save-v1', 'C');
  assert.equal(p.d['td-save-v1'], 'C');
});

test('앱 저장소가 오류를 내거나 대답이 없으면 브라우저 기록으로 시작한다', async () => {
  const local = () => mem({ 'td-save-v1': 'A' });
  const bad = { ...prefs(), get: async () => { throw new Error('x'); } };
  assert.equal((await appStore(bad, local())).getItem('td-save-v1'), 'A');
  const hang = { ...prefs(), get: () => new Promise(() => {}) };
  assert.equal((await appStore(hang, local(), 20)).getItem('td-save-v1'), 'A');
});

test('게임이 쓰는 저장 키가 GAME_KEYS에 모두 있다', () => {
  const used = new Set();
  for (const f of fs.readdirSync('js', { recursive: true }).map(String).filter((x) => x.endsWith('.js'))) {
    for (const [, k] of fs.readFileSync(`js/${f}`, 'utf8').matchAll(/_KEY = '(td-[\w-]+)'/g)) used.add(k);
  }
  used.delete('td-sound-v1'); // 예전 키(읽기만 한다)
  assert.ok(used.size >= 7);
  for (const k of used) assert.ok(GAME_KEYS.includes(k), k);
});

test('화면 켜 두기: 바뀔 때만 부르고, 앱이 아니면 아무 일도 없다', () => {
  const calls = [];
  const awake = createAwake({ keepAwake: async () => { calls.push('on'); }, allowSleep: async () => { calls.push('off'); throw new Error('무시'); } });
  awake(false); awake(true); awake(true); awake(false);
  assert.deepEqual(calls, ['on', 'off']);
  createAwake(undefined)(true);
});
