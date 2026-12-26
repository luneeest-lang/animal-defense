// 랭킹 서버와 이야기하는 곳(§140). 화면을 모른다. 참가하기 전에는 아무것도 보내지 않는다.
// store[RANK_KEY] = { key: 무작위 열쇠, wait: [아직 못 올린 판] }. 열쇠는 이 기기에만 있고 기록 옮기기 코드에는 넣지 않는다
import { kstDay, rankRun } from '../core/rank.js';

export const RANK_KEY = 'td-rank';
const WAIT_MAX = 5;
const TIMEOUT = 8000;

export function createRank({ url, store, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now() }) {
  const on = !!url;
  let state = null;
  try {
    const raw = JSON.parse(store.getItem(RANK_KEY) ?? 'null');
    if (on && raw && /^[0-9a-f]{64}$/.test(raw.key)) state = { key: raw.key, wait: Array.isArray(raw.wait) ? raw.wait.slice(-WAIT_MAX) : [] };
  } catch { /* 읽지 못하면 참가하지 않은 것으로 */ }
  const keep = () => {
    try { if (state) store.setItem(RANK_KEY, JSON.stringify(state)); else store.removeItem(RANK_KEY); return true; } catch { return false; }
  };
  // 반환: { status, data }. status 0 = 연결 안 됨
  async function call(path, body = {}) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT);
    try {
      const r = await fetch(`${url}/v1/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: state.key, ...body }), signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      return { status: r.status, data: await r.json().catch(() => null) };
    } catch {
      return { status: 0, data: null };
    } finally { clearTimeout(timer); }
  }
  const get = async (path, body) => {
    if (!state) return null;
    const r = await call(path, body);
    return r.status === 200 ? r.data : null;
  };
  let flushing = null;
  async function sendAll() {
    while (state?.wait.length) {
      const [first] = state.wait;
      const r = await call('submit', first);
      if (r.status === 0 || r.status === 429 || r.status >= 500) return; // 다음에 다시
      if (!state) return;
      state.wait = state.wait.filter((x) => x !== first);
      keep();
    }
  }
  return {
    on,
    get joined() { return !!state; },
    join() {
      if (!on || state) return !!state;
      state = { key: [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join(''), wait: [] };
      return keep();
    },
    // 서버에서 지운 뒤에만 나간 것으로 한다
    async leave() {
      if (!state) return true;
      if ((await call('forget')).status !== 200) return false;
      state = null;
      keep();
      return true;
    },
    // 판을 시작할 때: 서버가 시작한 때를 적은 표를 준다. 표가 없으면(인터넷 없음) 그 판은 올리지 않는다
    async begin(game) {
      const kind = game.first ? null : game.daily ? 'day' : game.endless ? 'endless' : null;
      if (!state || !kind || (kind === 'day' && game.daily.date !== kstDay(now()))) return;
      const r = await get('start', { kind, ...(kind === 'day' ? { day: game.daily.date } : {}) });
      if (r?.ticket) game.ticket = r.ticket;
    },
    async finish(game, me) {
      const ticket = game.ticket;
      delete game.ticket;
      if (!state || !ticket) return;
      const run = rankRun(game);
      if (run.wave < 1) return;
      state.wait = [...state.wait, { ticket, run, me }].slice(-WAIT_MAX);
      keep();
      await this.flush();
    },
    flush() {
      flushing ??= sendAll().finally(() => { flushing = null; });
      return flushing;
    },
    board: (kind) => get('board', { kind }),
    ended: async () => (await get('ended'))?.list ?? [],
    profile: (me) => get('me', { me }),
    report: async (pid) => !!(await get('report', { pid })),
  };
}
