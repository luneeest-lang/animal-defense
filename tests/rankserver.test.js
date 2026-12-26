import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, clean } from '../server/src/index.js';
import { localDb } from '../server/local.mjs';
import { kstDay, boardEnd, RANK } from '../js/core/rank.js';

const DAY = 86400000;
const T0 = Date.parse('2026-12-20T03:00:00Z'); // 규칙: 판매 금지(생명 20)
const ORIGIN = 'https://game.test';
const key = (n) => n.toString(16).padStart(64, '0');
const make = () => ({ DB: localDb(), TICKET_SECRET: 'x'.repeat(40), ALLOWED_ORIGINS: ORIGIN });
async function call(env, path, body, now = T0, { origin = ORIGIN, method = 'POST', raw } = {}) {
  const r = await handle(new Request(`https://s.test/v1/${path}`, { method, headers: origin ? { Origin: origin } : {}, body: method === 'POST' ? raw ?? JSON.stringify(body) : undefined }), env, now);
  return { status: r.status, headers: r.headers, ...(r.status === 204 ? {} : await r.json()) };
}
const WIN = { wave: 20, lives: 20, time: 800 };
async function play(env, n, { run = WIN, me = { name: `손님${n}`, lead: 'phoenix', level: 3 }, now = T0, kind = 'day', took = 700 } = {}) {
  const s = await call(env, 'start', { key: key(n), kind, day: kstDay(now) }, now);
  assert.equal(s.status, 200, s.error);
  return call(env, 'submit', { key: key(n), ticket: s.ticket, run, me }, now + took * 1000);
}

test('점수를 올리면 순위가 나오고, 더 높은 점수만 남는다', async () => {
  const env = make();
  const a = await play(env, 1);
  assert.deepEqual([a.status, a.rank, a.total], [200, 1, 1]);
  await play(env, 2, { run: { ...WIN, lives: 10 } });
  const low = await play(env, 1, { run: { wave: 5, lives: 0, time: 300 } });
  assert.deepEqual([low.score, low.best, low.rank], [250, a.score, 1]);
  const b = await call(env, 'board', { key: key(2), kind: 'day' });
  assert.deepEqual(b.rows.map((r) => [r.rank, r.name, r.lead, r.level]), [[1, '손님1', 'phoenix', 3], [2, '손님2', 'phoenix', 3]]);
  assert.deepEqual([b.me.rank, b.total, b.rows[1].mine, b.rows[0].mine], [2, 2, true, undefined]);
  assert.ok(!JSON.stringify(b).includes('key'), '열쇠나 해시를 내보내지 않는다');
});

test('같은 점수면 먼저 올린 사람이 위', async () => {
  const env = make();
  await play(env, 1, { now: T0 + 5000 });
  await play(env, 2, { now: T0 });
  assert.deepEqual((await call(env, 'board', { key: key(1), kind: 'day' })).rows.map((r) => r.name), ['손님2', '손님1']);
});

test('무한 도전은 따로 센다', async () => {
  const env = make();
  const r = await play(env, 1, { kind: 'endless', run: { wave: 50, lives: 0, time: 3000, map: 'forest' }, took: 1000 });
  assert.deepEqual([r.status, r.score, r.board], [200, 550, 'endless:2026-12-14']);
  assert.equal((await call(env, 'board', { key: key(1), kind: 'day' })).total, 0);
});

test('말이 안 되는 점수·남의 표·고친 표·늦은 점수는 받지 않는다', async () => {
  const env = make();
  assert.deepEqual([(await play(env, 1, { took: 60 })).error, (await play(env, 1, { run: { ...WIN, wave: 99 } })).error, (await play(env, 1, { run: null })).status], ['fast', 'wave', 422]);
  const { ticket } = await call(env, 'start', { key: key(1), kind: 'day', day: kstDay(T0) });
  const later = T0 + 700000;
  assert.equal((await call(env, 'submit', { key: key(2), ticket, run: WIN }, later)).status, 403);
  assert.equal((await call(env, 'submit', { key: key(1), ticket: ticket.replace(String(T0), String(T0 - 1e6)), run: WIN }, later)).status, 403);
  assert.equal((await call(env, 'submit', { key: key(1), ticket: 'x', run: WIN }, later)).status, 400);
  assert.equal((await call(env, 'submit', { key: key(1), ticket, run: WIN }, boardEnd('day:2026-12-20') + RANK.grace + 1)).status, 410);
  assert.equal((await call(env, 'submit', { key: key(1), ticket, run: WIN }, boardEnd('day:2026-12-20') + 1000)).status, 200, '끝나기 전에 시작한 판은 한 시간 더');
  assert.equal((await call(env, 'start', { key: key(1), kind: 'day', day: '2026-12-19' })).error, 'day');
  assert.equal((await call(env, 'start', { key: key(1), kind: 'week' })).error, 'kind');
});

test('나쁜 이름은 비우고, 이상한 값은 고친다', async () => {
  const env = make();
  await play(env, 1, { me: { name: 'f.u.c.k', lead: '__proto__', level: 9999 } });
  await play(env, 2, { me: { name: '<b>도토리왕국의왕자님', lead: 7, level: 'x' }, run: { ...WIN, lives: 1 } });
  const { rows } = await call(env, 'board', { key: key(1), kind: 'day' });
  assert.deepEqual(rows.map((r) => [r.name, r.lead, r.level]), [['', '', 100], ['b도토리왕국의왕자님', '', 1]]);
});

test('신고가 세 명 모이면 이름을 가리고, 이름을 바꾸면 풀린다', async () => {
  const env = make();
  for (let i = 1; i <= 5; i++) await play(env, i);
  const name = async () => (await call(env, 'board', { key: key(2), kind: 'day' })).rows.find((r) => r.pid === 1).name;
  assert.equal((await call(env, 'report', { key: key(1), pid: 1 })).status, 400, '나는 신고하지 못한다');
  for (const k of [2, 2, 3]) await call(env, 'report', { key: key(k), pid: 1 });
  assert.equal(await name(), '손님1');
  await call(env, 'report', { key: key(4), pid: 1 });
  assert.equal(await name(), '');
  await call(env, 'me', { key: key(1), me: { name: '새이름', level: 4 } });
  assert.equal(await name(), '새이름');
  assert.equal((await call(env, 'report', { key: key(9), pid: 1 })).status, 400, '점수를 올린 사람만');
});

test('기간이 끝나고 한 시간 뒤에 보상 순위가 나온다', async () => {
  const env = make();
  await play(env, 1);
  const end = boardEnd('day:2026-12-20');
  assert.deepEqual((await call(env, 'ended', { key: key(1) }, end + 1000)).list, []);
  const { list } = await call(env, 'ended', { key: key(1) }, end + RANK.grace + 1000);
  assert.deepEqual(list.map((x) => [x.board, x.rank, x.total]), [['day:2026-12-20', 1, 1]]);
  assert.deepEqual((await call(env, 'ended', { key: key(8) }, end + RANK.grace + 1000)).list, []);
});

test('내 기록 지우기와 오래된 기록 지우기', async () => {
  const env = make();
  await play(env, 1); await play(env, 2);
  await call(env, 'forget', { key: key(1) });
  assert.equal((await call(env, 'board', { key: key(1), kind: 'day' })).total, 1);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM players').first()).n, 1);
  await clean(env, T0 + 50 * DAY);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM scores').first()).n, 1);
  await clean(env, T0 + 62 * DAY);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM players').first()).n, 0);
});

test('다른 사이트·큰 요청·이상한 요청은 거절한다', async () => {
  const env = make();
  const b = { key: key(1), kind: 'day' };
  assert.equal((await call(env, 'board', b, T0, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await call(env, 'board', b, T0, { origin: null })).status, 403);
  assert.equal((await call(env, 'board', b, T0, { raw: 'x'.repeat(5000) })).status, 413);
  assert.equal((await call(env, 'board', b, T0, { raw: '{' })).status, 400);
  assert.equal((await call(env, 'board', { key: "1' OR 1=1" })).error, 'key');
  assert.equal((await call(env, 'nope', b)).status, 404);
  assert.equal((await call(env, 'constructor', b)).status, 404);
  assert.equal((await call(env, 'board', null, T0, { method: 'GET' })).status, 405);
  const o = await call(env, 'board', null, T0, { method: 'OPTIONS' });
  assert.deepEqual([o.status, o.headers.get('Access-Control-Allow-Origin')], [204, ORIGIN]);
  const busy = { ...env, BY_KEY: { limit: async () => ({ success: false }) } };
  assert.equal((await call(busy, 'board', b)).status, 429);
  assert.equal((await call({ ...env, TICKET_SECRET: undefined }, 'start', { ...b, day: kstDay(T0) })).status, 500, '비밀 값이 없으면 열리지 않는다');
});
