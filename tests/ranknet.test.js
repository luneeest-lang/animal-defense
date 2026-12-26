import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRank, RANK_KEY } from '../js/net/rank.js';
import { RANK_URL } from '../js/data/server.js';
import { handle } from '../server/src/index.js';
import { localDb } from '../server/local.mjs';
import { kstDay } from '../js/core/rank.js';

const T0 = Date.parse('2026-12-20T03:00:00Z');
function world() {
  const env = { DB: localDb(), TICKET_SECRET: 'x'.repeat(40), ALLOWED_ORIGINS: 'https://game.test' };
  const w = { now: T0, online: true, calls: 0, data: {} };
  w.store = { getItem: (k) => w.data[k] ?? null, setItem: (k, v) => { w.data[k] = v; }, removeItem: (k) => { delete w.data[k]; } };
  w.fetch = async (url, init) => {
    w.calls += 1;
    if (!w.online) throw new TypeError('offline');
    return handle(new Request(url, { ...init, headers: { ...init.headers, Origin: 'https://game.test' }, signal: undefined }), env, w.now);
  };
  w.make = (url = 'https://rank.test') => createRank({ url, store: w.store, fetch: w.fetch, now: () => w.now });
  return w;
}
const daily = () => ({ daily: { date: kstDay(T0) }, map: { id: 'meadow' }, status: 'running', waveNumber: 0, lives: 20, time: 0 });
const me = { name: '달이', lead: 'phoenix', level: 3 };
const win = (g) => Object.assign(g, { status: 'won', waveNumber: 20, time: 800 });

test('서버 주소가 없으면 꺼져 있고, 참가하기 전에는 아무것도 보내지 않는다', async () => {
  const w = world();
  const off = w.make('');
  assert.equal(off.on, false);
  off.join(); await off.begin(daily()); await off.board('day');
  assert.equal(off.joined, false);
  const r = w.make();
  assert.equal(r.on, true);
  const g = win(daily());
  await r.begin(g); await r.finish(g, me); await r.profile(me); await r.ended();
  assert.equal(w.calls, 0);
  assert.equal(w.data[RANK_KEY], undefined);
});

test('참가하고 한 판을 하면 순위가 생기고, 나가면 지워진다', async () => {
  const w = world(); const r = w.make();
  assert.equal(r.join(), true);
  const g = daily();
  await r.begin(g);
  w.now += 700000;
  await r.finish(win(g), me);
  assert.equal(g.ticket, undefined, '한 번만 올린다');
  const b = await r.board('day');
  assert.deepEqual([b.me.rank, b.rows[0].name], [1, '달이']);
  assert.equal(w.make().joined, true, '다시 켜도 참가 중');
  assert.equal(await r.leave(), true);
  assert.equal(w.data[RANK_KEY], undefined);
  assert.equal(r.joined, false);
});

test('끝날 때 인터넷이 끊겨도 남겨 두었다가 다음에 올린다', async () => {
  const w = world(); const r = w.make(); r.join();
  const g = daily(); await r.begin(g);
  w.now += 700000; w.online = false;
  await r.finish(win(g), me);
  assert.equal(await r.leave(), false, '지우지 못했으면 참가한 채로 둔다');
  assert.equal(await r.board('day'), null);
  w.online = true;
  const again = w.make();
  await again.flush();
  assert.equal((await again.board('day')).total, 1);
  const n = w.calls; await again.flush(); assert.equal(w.calls, n, '두 번 올리지 않는다');
});

test('서버가 거절한 점수는 다시 보내지 않는다', async () => {
  const w = world(); const r = w.make(); r.join();
  const g = daily(); await r.begin(g);
  w.now += 1000; await r.finish(win(g), me);
  const n = w.calls; await r.flush(); assert.equal(w.calls, n);
});

test('보통 판·첫 전투는 올리지 않는다', async () => {
  const w = world(); const r = w.make(); r.join();
  await r.begin({ map: { id: 'meadow' } }); await r.begin({ map: { id: 'meadow' }, endless: true, first: true });
  assert.equal(w.calls, 0);
});

test('게임에 적힌 서버 주소는 비었거나 https 주소다', () => assert.match(RANK_URL, /^$|^https:\/\/[a-z0-9.-]+$/));
