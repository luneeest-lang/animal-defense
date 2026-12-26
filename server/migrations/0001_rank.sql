-- 랭킹(§140). 열쇠(key)는 저장하지 않고 해시만 둔다. 이메일·IP·기기 정보는 받지 않는다
CREATE TABLE players (
  pid INTEGER PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  lead TEXT NOT NULL DEFAULT '',
  level INTEGER NOT NULL DEFAULT 1,
  hide_name INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE scores (
  board TEXT NOT NULL,
  pid INTEGER NOT NULL,
  score INTEGER NOT NULL,
  wave INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (board, pid)
) WITHOUT ROWID;
CREATE INDEX scores_rank ON scores (board, score DESC, at, pid);
CREATE INDEX scores_pid ON scores (pid);
CREATE TABLE reports (
  pid INTEGER NOT NULL,
  by_pid INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (pid, by_pid)
) WITHOUT ROWID;
