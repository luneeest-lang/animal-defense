// 랭킹 서버(§140): Cloudflare Worker + D1. 점수 규칙과 닉네임 거르기는 게임과 같은 파일(js/core)을 쓴다.
// 모든 요청은 POST + JSON. key: 참가할 때 기기에서 만든 무작위 열쇠(서버에는 해시만 저장)
//   /v1/start  { key, kind, day }             → { ticket }   판을 시작한 때를 서버가 서명해 준다
//   /v1/submit { key, ticket, run, me }       → { score, best, rank, total }
//   /v1/board  { key, board }                 → { rows, me, total }
//   /v1/ended  { key }                        → { list }     보상을 받을 수 있는 끝난 기간의 내 순위
//   /v1/me     { key, me }                    이름·대표 신수·레벨 바꾸기
//   /v1/report { key, pid }                   닉네임 신고
//   /v1/forget { key }                        내 기록을 모두 지운다
import { RANK, boardNow, boardEnd, isBoard, scoreOf, checkRun, kstDay } from '../../js/core/rank.js';
import { badName } from '../../js/core/names.js';
import { cleanName } from '../../js/core/wallet.js';
import { MYTHICS } from '../../js/data/mythics.js';

const DAY = 86400000;
const MAX_BODY = 2048;
const KEEP = 60 * DAY; // 끝난 순위표를 두는 기간
const REPORT_HIDE = 3; // 서로 다른 이만큼이 신고하면 닉네임을 가린다
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => new Uint8Array((s.match(/../g) ?? []).map((h) => parseInt(h, 16)));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

class Bad extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

// 정해진 크기까지만 읽는다
async function readBody(request) {
  if (!request.body) throw new Bad(400, 'body');
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); throw new Bad(413, 'big'); }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  let body;
  try { body = JSON.parse(new TextDecoder().decode(all)); } catch { throw new Bad(400, 'json'); }
  if (!body || typeof body !== 'object' || typeof body.key !== 'string' || !/^[0-9a-f]{64}$/.test(body.key)) throw new Bad(400, 'key');
  return body;
}

const hmacKey = (env) => {
  if (!env.TICKET_SECRET || env.TICKET_SECRET.length < 32) throw new Error('TICKET_SECRET missing');
  return crypto.subtle.importKey('raw', enc.encode(env.TICKET_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
};
// 표 = 순위표.시작한 때(ms).서명. 서명에는 누구인지도 들어 있어 남의 표는 쓸 수 없다
const makeTicket = async (env, who, board, at) => `${board}.${at}.${hex(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(`${who}.${board}.${at}`)))}`;
async function readTicket(env, who, ticket) {
  const m = typeof ticket === 'string' && ticket.length < 200 && ticket.match(/^([a-z]+:[\d-]{10})\.(\d{13})\.([0-9a-f]{64})$/);
  if (!m || !isBoard(m[1])) throw new Bad(400, 'ticket');
  if (!(await crypto.subtle.verify('HMAC', await hmacKey(env), unhex(m[3]), enc.encode(`${who}.${m[1]}.${m[2]}`)))) throw new Bad(403, 'ticket');
  return { board: m[1], at: Number(m[2]) };
}

function cleanMe(me) {
  const name = cleanName(me?.name);
  return {
    name: badName(name) ? '' : name,
    lead: typeof me?.lead === 'string' && Object.hasOwn(MYTHICS, me.lead) ? me.lead : '',
    level: Number.isInteger(me?.level) ? Math.max(1, Math.min(100, me.level)) : 1,
  };
}

// 이름이 바뀌면 가림을 풀고 신고도 지운다(새 이름은 새로 신고할 수 있다)
async function saveMe(db, who, raw, create) {
  const me = cleanMe(raw);
  const old = await db.prepare('SELECT pid, name, lead, level FROM players WHERE key_hash = ?').bind(who).first();
  if (!old) {
    if (!create) return null;
    await db.prepare('INSERT INTO players (key_hash, name, lead, level) VALUES (?, ?, ?, ?) ON CONFLICT (key_hash) DO NOTHING').bind(who, me.name, me.lead, me.level).run();
    return (await db.prepare('SELECT pid FROM players WHERE key_hash = ?').bind(who).first()).pid;
  }
  if (old.name !== me.name) {
    await db.batch([
      db.prepare('UPDATE players SET name = ?, lead = ?, level = ?, hide_name = 0 WHERE pid = ?').bind(me.name, me.lead, me.level, old.pid),
      db.prepare('DELETE FROM reports WHERE pid = ?').bind(old.pid),
    ]);
  } else if (old.lead !== me.lead || old.level !== me.level) {
    await db.prepare('UPDATE players SET lead = ?, level = ? WHERE pid = ?').bind(me.lead, me.level, old.pid).run();
  }
  return old.pid;
}

// 같은 점수면 먼저 올린 사람이 위
async function placeOf(db, board, pid) {
  const mine = await db.prepare('SELECT score, wave, at FROM scores WHERE board = ? AND pid = ?').bind(board, pid).first();
  const { total } = await db.prepare('SELECT COUNT(*) AS total FROM scores WHERE board = ?').bind(board).first();
  if (!mine) return { total, me: null };
  const { above } = await db.prepare('SELECT COUNT(*) AS above FROM scores WHERE board = ?1 AND (score > ?2 OR (score = ?2 AND (at < ?3 OR (at = ?3 AND pid < ?4))))')
    .bind(board, mine.score, mine.at, pid).first();
  return { total, me: { rank: above + 1, score: mine.score, wave: mine.wave } };
}

const pidOf = async (db, who) => (await db.prepare('SELECT pid FROM players WHERE key_hash = ?').bind(who).first())?.pid ?? null;

const ROUTES = {
  async start({ env, who, body, now }) {
    if (!RANK.kinds.includes(body.kind)) throw new Bad(400, 'kind');
    if (body.kind === 'day' && body.day !== kstDay(now)) throw new Bad(409, 'day'); // 기기 날짜가 한국 날짜와 다르다
    return { ticket: await makeTicket(env, who, boardNow(body.kind, now), now) };
  },
  async submit({ env, db, who, body, now }) {
    const { board, at } = await readTicket(env, who, body.ticket);
    if (now > boardEnd(board) + RANK.grace) throw new Bad(410, 'late');
    const run = body.run && typeof body.run === 'object' ? body.run : {};
    const why = checkRun(board, run, (now - at) / 1000);
    if (why) {
      console.log(JSON.stringify({ message: 'run refused', why, board, wave: Number(run.wave) || 0 }));
      throw new Bad(422, why);
    }
    const score = scoreOf(board, run);
    if (score <= 0) throw new Bad(422, 'wave');
    const pid = await saveMe(db, who, body.me, true);
    await db.prepare(`INSERT INTO scores (board, pid, score, wave, at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (board, pid) DO UPDATE SET score = excluded.score, wave = excluded.wave, at = excluded.at WHERE excluded.score > scores.score`)
      .bind(board, pid, score, run.wave, now).run();
    const { total, me } = await placeOf(db, board, pid);
    return { board, score, best: me.score, rank: me.rank, total };
  },
  async board({ db, who, body, now }) {
    if (!RANK.kinds.includes(body.kind)) throw new Bad(400, 'kind');
    const board = boardNow(body.kind, now);
    const pid = await pidOf(db, who);
    const { results } = await db.prepare(`SELECT s.pid, s.score, s.wave, p.name, p.lead, p.level, p.hide_name FROM scores s JOIN players p ON p.pid = s.pid
      WHERE s.board = ? ORDER BY s.score DESC, s.at, s.pid LIMIT ?`).bind(board, RANK.top).all();
    const { total, me } = await placeOf(db, board, pid ?? -1);
    const rows = results.map((r, i) => ({ rank: i + 1, pid: r.pid, name: r.hide_name ? '' : r.name, lead: r.lead, level: r.level, score: r.score, wave: r.wave, ...(r.pid === pid ? { mine: true } : {}) }));
    return { board, ends: boardEnd(board), rows, me, total };
  },
  // 어제와 그제, 지난주 (끝나고 한 시간 뒤부터)
  async ended({ db, who, now }) {
    const pid = await pidOf(db, who);
    if (pid === null) return { list: [] };
    const boards = [boardNow('endless', now - 7 * DAY), boardNow('day', now - 2 * DAY), boardNow('day', now - DAY)].filter((b) => now > boardEnd(b) + RANK.grace);
    const list = [];
    for (const board of boards) {
      const { total, me } = await placeOf(db, board, pid);
      if (me) list.push({ board, rank: me.rank, score: me.score, total });
    }
    return { list };
  },
  async me({ db, who, body }) { return { ok: (await saveMe(db, who, body.me, false)) !== null }; },
  async report({ db, who, body, now }) {
    const by = await pidOf(db, who);
    if (by === null || !Number.isInteger(body.pid) || body.pid === by) throw new Bad(400, 'pid');
    const them = await db.prepare('SELECT pid, name FROM players WHERE pid = ?').bind(body.pid).first();
    if (!them) throw new Bad(404, 'pid');
    await db.prepare('INSERT INTO reports (pid, by_pid, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(them.pid, by, now).run();
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM reports WHERE pid = ?').bind(them.pid).first();
    if (n >= REPORT_HIDE) await db.prepare('UPDATE players SET hide_name = 1 WHERE pid = ?').bind(them.pid).run();
    return { ok: true };
  },
  async forget({ db, who }) {
    const pid = await pidOf(db, who);
    if (pid !== null) {
      await db.batch([
        db.prepare('DELETE FROM scores WHERE pid = ?').bind(pid),
        db.prepare('DELETE FROM reports WHERE pid = ?1 OR by_pid = ?1').bind(pid),
        db.prepare('DELETE FROM players WHERE pid = ?').bind(pid),
      ]);
    }
    return { ok: true };
  },
};

export async function handle(request, env, now = Date.now()) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin && allowed.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
  const reply = (status, data) => new Response(status === 204 ? null : JSON.stringify(data), { status, headers });
  if (request.method === 'OPTIONS') {
    headers['Access-Control-Allow-Methods'] = 'POST';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
    return reply(204);
  }
  if (!origin || !allowed.includes(origin)) return reply(403, { error: 'origin' });
  const name = new URL(request.url).pathname.match(/^\/v1\/([a-z]+)$/)?.[1];
  if (!name || !Object.hasOwn(ROUTES, name)) return reply(404, { error: 'path' });
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  try {
    if (env.BY_IP && !(await env.BY_IP.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'none' })).success) throw new Bad(429, 'busy');
    const body = await readBody(request);
    const who = await sha(body.key);
    if (env.BY_KEY && !(await env.BY_KEY.limit({ key: who })).success) throw new Bad(429, 'busy');
    return reply(200, await ROUTES[name]({ env, db: env.DB, who, body, now }));
  } catch (e) {
    if (e instanceof Bad) return reply(e.status, { error: e.code });
    console.error(JSON.stringify({ message: 'request failed', route: name, error: String(e?.message ?? e) }));
    return reply(500, { error: 'server' });
  }
}

// 날마다: 끝난 지 60일이 지난 순위표와, 남은 점수가 없는 사람을 지운다
export async function clean(env, now = Date.now()) {
  const old = now - KEEP;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM scores WHERE at < ?').bind(old),
    env.DB.prepare('DELETE FROM reports WHERE at < ?').bind(old),
    env.DB.prepare('DELETE FROM players WHERE NOT EXISTS (SELECT 1 FROM scores WHERE scores.pid = players.pid)'),
  ]);
}

export default {
  fetch: (request, env) => handle(request, env),
  scheduled: (event, env) => clean(env),
};
