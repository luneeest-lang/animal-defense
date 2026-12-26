# 랭킹 서버 (§140)

Cloudflare Worker + D1. 게임과 같은 규칙 파일(`js/core/rank.js`, `names.js`)을 씁니다. **지금은 꺼져 있어요**(`js/data/server.js`의 주소가 비어 있음).

## 켜는 순서 (진짜 계정으로는 아직 해 보지 않음)

1. 🙋 사용자가 Cloudflare 무료 계정을 만든다. 비밀번호나 API 토큰은 채팅·저장소에 적지 않는다.
2. 로그인된 곳에서 `server/` 폴더로 가서:
   ```bash
   npx wrangler d1 create tiny-mythic-rank          # 나온 database_id를 wrangler.jsonc에 적는다(비밀 아님)
   npx wrangler d1 migrations apply tiny-mythic-rank --remote
   npx wrangler deploy
   openssl rand -hex 32 | npx wrangler secret put TICKET_SECRET   # 판 시작 표에 서명하는 비밀 값. 없으면 서버가 500을 준다
   ```
3. 나온 주소(`https://tiny-mythic-rank.….workers.dev`)를 `js/data/server.js`에 적고 배포한다. 탭이 나타난다.
4. 스토어의 데이터 안전 양식·개인정보 라벨에 닉네임·게임 점수·무작위 번호를 보낸다고 적는다(`js/data/privacy.js`와 같게).

게임을 다른 주소에 올리면 `wrangler.jsonc`의 `ALLOWED_ORIGINS`에 그 주소를 더해야 랭킹이 된다. CrazyGames에서는 랭킹을 켜지 않는다.

## 알아 둘 것

- **규칙을 바꾸면 서버도 다시 올린다**: 웨이브 구성, 오늘의 도전 맵·규칙, 배속, 점수, 거르는 낱말.
- 점수는 기기가 계산한 판 결과를 받는다. 웨이브·생명·시간이 말이 안 되는 것은 거르지만, 그럴듯하게 꾸민 점수까지 막지는 못한다. 다이아 보상도 기기 저장에 있다. 결제를 붙이기 전에 다시 볼 것.
- 순위를 셀 때 그 순위표의 줄을 모두 읽는다. D1 무료 한도는 하루 500만 줄 읽기라, 하루 참가자가 천 명을 넘으면 총 인원을 따로 세어 두는 식으로 줄인다.
- 신고가 서로 다른 3명 모이면 닉네임을 기본 이름으로 가린다. 이름을 바꾸면 풀린다.
- 끝난 지 60일이 지난 점수와, 점수가 없는 사람은 날마다 지운다.

## 내 컴퓨터에서

```bash
node server/local.mjs                       # D1 대신 node:sqlite, http://localhost:8787
node --test tests/rank*.test.js
cd server && npx wrangler dev --local --var TICKET_SECRET:$(openssl rand -hex 32)   # 진짜 실행기(먼저 d1 migrations apply … --local)
```
