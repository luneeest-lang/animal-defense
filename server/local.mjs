// 내 컴퓨터에서 랭킹 서버 돌리기(검사용, §140): D1 대신 node:sqlite. 진짜 서버와 같은 코드(src/index.js)를 부른다.
// 사용: node server/local.mjs [포트=8787]   검사에서는 localDb·serve를 불러 쓴다
import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle } from './src/index.js';

export function localDb() {
  const db = new DatabaseSync(':memory:');
  const dir = new URL('./migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), 'utf8'));
  const wrap = (sql, args = []) => ({
    bind: (...a) => wrap(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
  });
  return {
    prepare: (sql) => wrap(sql),
    async batch(list) {
      db.exec('BEGIN');
      try { for (const s of list) await s.run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

// clock(): 서버 시계. 검사에서 시간을 앞당길 때 쓴다
export function serve({ port = 8787, origins, clock = () => Date.now() }) {
  const env = { DB: localDb(), TICKET_SECRET: 'local-test-only-'.repeat(3), ALLOWED_ORIGINS: origins };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined;
    const r = await handle(new Request(`http://localhost${req.url}`, { method: req.method, headers: req.headers, body }), env, clock());
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  return new Promise((resolve) => { server.listen(port, () => resolve({ env, port: server.address().port, close: () => server.close() })); });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const s = await serve({ port: Number(process.argv[2] || 8787), origins: 'http://localhost:8123' });
  console.log(`랭킹 서버(검사용) http://localhost:${s.port}`);
}
