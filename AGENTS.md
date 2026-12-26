# 인수인계: 쪼꼬미 신수단 (Tiny Mythic Squad)

이 저장소를 처음 여는 AI 작업자를 위한 문서예요. 이 파일만 읽으면 바로 이어서 작업할 수 있게 정리했어요.
더 자세한 결정 이력은 설계 문서(아래 5절)에 번호(§1~§142)로 쌓여 있어요.

- 저장소: `luneeest-lang/animal-defense`, 작업 브랜치 `main` (다른 브랜치 없음)
- 배포 주소: https://luneeest-lang.github.io/animal-defense/ (`main`에 푸시하면 자동 배포)
- **목표: 플레이스토어·앱스토어 출시** (웹 게임을 Capacitor로 감싸서). 출시 할 일 목록은 [docs/store-release-agenda.md](docs/store-release-agenda.md). 새 기능은 휴대폰 앱 기준으로 만들기
- 마지막 상태: 2026-12-26, §142까지. 단위 테스트 740개, 브라우저 검사 208개 모두 통과

---

## 1. 게임 한 줄 요약

세로 화면 휴대폰용 **합성 타워 디펜스**. 아기 동물을 무작위로 소환하고, 같은 동물·같은 단계끼리 끌어 합쳐 키우고,
각성한 동물들을 모아 한국 신화 신수로 조합해서, 요괴 문에서 나와 먹구멍(블랙홀)으로 가는 요괴를 막아요.
그림은 **민화·한지 화풍** (먹선, 한지 바탕, 도트 그림).

- 동물 5종 × 4단계(아기·청년·성체·각성): squirrel 도토리새, elephant 돌거북, penguin 물방울룡, eagle 구름병아리, snake 여우불 (§82에서 정령으로 바뀜. id는 예전 동물 이름 그대로)
- 신수 5종: phoenix 봉황, gumiho 구미호, cheonma 천마, haetae 해태, girin 기린
- 맵 4개 (세로 8×10칸). **기록 id와 화면 이름이 달라요**: `meadow`=초급 돌산, `forest`=중급 숲, `canyon`=고급 바다, `snow`=최상급 설산(§91, 전용 요괴·보스)
- 40웨이브(§137) + 무한 모드. 보스 10종(설산 전용 2), 일반 요괴 10종(설산 전용 2), 황금 두꺼비. 맵마다 웨이브가 다를 수 있음(`map.waves`, `buildWaves(map)`)
- 판마다 길 모양이 무작위(맵마다 여러 layout), 길 모양마다 몬스터 체력 배율을 따로 맞춤
- 카드(보스 잡은 뒤 3장 중 1장), 치명타(§141), 판 중 미션, 동물 특성(처음 각성할 때 2개 중 1개), 업적 40줄 163단계(받기·점수 상자), 도감(정령·신수·요괴), 도감 레벨은 카드+골드로 직접 올림(최대 30, `save.dex`), 출석 보상(7일 칸·누적 7/14/28일, `save.att`), 보상형 광고(결과 2배·이어하기·출석 한 번 더·오늘의 상점 새로고침·20분 동안 3배속, `save.ads`, 웹에서는 시험 광고, 전면 광고 없음)
- 골드(게임 안 재화, 화면 이름은 §115부터 골드·저장 칸은 `shop.coins`)와 상점: 추천(스타터·월 회원·오늘의 상점)·다이아·카드/도움·꾸미기 탭. **진짜 돈 결제는 아직 없음**(누르면 앱 안내만)
- 처음 켠 사람의 첫 전투(§132, 소환부터 대장까지 배우는 짧은 한 판), 새 몬스터 안내, 기록 옮기기(저장 코드), 한국어/영어, 효과음·배경음(실제 악기 녹음으로 만든 파일, §130)
- CrazyGames SDK 연결 (`js/platform.js`, CrazyGames에서 열렸을 때만 불러옴)

## 2. 사용자와 일하는 규칙 (꼭 지키기)

1. **답은 한국어로.** 쉬운 말로, 짧게. 사용자는 개발자가 아니에요. 화면 사진으로 문제를 알려 주는 경우가 많아요.
2. **큰 기능은 먼저 짧은 설계나 그림(목업)을 보여 주고** 승인을 받은 뒤 만들어요. 작은 버그 수정은 바로 고쳐도 돼요.
3. **테스트를 먼저 쓰고** 구현해요 (`tests/*.test.js`, `node:test`). 그리기 코드도 계산 부분을 순수 함수로 빼서 시험해요.
4. 게임 규칙·수치가 바뀌면 **균형 시뮬레이션**을 돌려요 (3절). 그림만 바뀌면 생략해도 되고, 생략했다고 말해 줘요.
5. 매번 **브라우저 검사(e2e)** 를 돌려요. 영어 화면에 한글이 남지 않는지, 글자 대비·넘침도 여기서 봐요.
6. 화면 모습이 바뀌면 **홍보물(커버 3장, 영상 2개)**, **파일 하나짜리 게임**, **zip** 을 다시 만들어요 (3절).
7. 설계 문서(`docs/superpowers/specs/2026-10-25-tower-defense-design.md`) 끝에 **새 § 번호로 무엇을·왜 바꿨는지** 적어요. 기능이 늘면 `promo/LISTING.md` 기능 목록도 고쳐요.
8. 끝나면 **`main`에 커밋하고 푸시**해요. 커밋 메시지는 영어 한 줄 제목. PR은 사용자가 원할 때만.
9. 출시는 **휴대폰(세로) 전용**이에요. 컴퓨터 화면 플레이는 따로 확인하지 않아도 돼요. 휴대폰을 가로로 돌리면 "세로로 돌려 주세요" 안내가 덮어요.
10. 작업 환경에서는 github.io에 접속해 확인할 수 없어요. 끝날 때 "휴대폰으로 확인해 주세요" 와 배포 주소를 알려 줘요 (푸시 후 1~2분 뒤 반영).
11. 바꾼 결과는 스크린샷(전/후)으로 보여 주면 사용자가 이해하기 쉬워요. 스크린샷은 저장소 밖에 저장해요 (저장소에 넣지 않기).

## 3. 명령어 모음

필요한 것: Node 18+ (작업 환경은 22), Python 3, Playwright + Chromium (e2e·홍보물), ffmpeg (영상), npx esbuild (파일 하나짜리, 자동 다운로드).
`package.json`에 외부 의존성은 없어요. Playwright는 전역에 설치된 것을 `require('playwright')`로 써요 (없으면 `npm i -D playwright && npx playwright install chromium`).

```bash
# 로컬 서버 (ES 모듈이라 file://로는 안 열려요). 자주 꺼지니 검사 전에 살아 있는지 확인
python3 -m http.server 8123          # http://localhost:8123/

# 단위 테스트 (594개)
node --test tests/*.test.js          # = npm test

# 브라우저 검사 (140개, 서버가 8123에 떠 있어야 함). 마지막 줄 "FAILED: 0/140"이면 통과
node tools/check/e2e.cjs   # 셋씩 나란히 돌아 2분쯤. 하나씩 보려면 E2E_JOBS=1

# 균형 시뮬레이션: 맵마다 자리를 잘 잡는 봇이 80판. 목표 승률 돌산 ~100%, 숲 ~75%, 바다 ~55%, 설산 ~40%. 앞에 `NOSEAT=1 CAP=14`를 붙이면 자리를 막 잡는 초보 봇
node tools/sim/balance.mjs 80
# 오늘의 도전 규칙×맵 승률 (규칙 id를 뒤에 붙이면 그 규칙만)
node tools/sim/daily.mjs 24 [penguins iron ...]
# 길 모양별 체력 배율 다시 찾기 → 결과를 js/data/maps.js layouts[].hpMult에 손으로 옮김
node tools/maps/calibrate.mjs <meadow|forest|canyon|snow> 24 0/4   # 0/4~3/4를 나란히 돌리면 맵 하나에 3분쯤

# 홍보물 (서버 필요). 커버 3장
node tools/promo/capture.cjs promo && node tools/promo/make.cjs promo
# 가로 영상
node tools/promo/video.cjs promo
ffmpeg -y -ss 1 -i promo/_raw.webm -t 17 -c:v libx264 -crf 23 -pix_fmt yuv420p -an promo/preview-1920x1080.mp4 && rm promo/_raw.webm
# 세로 영상
node tools/promo/video.cjs promo portrait
ffmpeg -y -ss 1 -i promo/_raw.webm -t 17 -vf scale=1080:1620:flags=neighbor -c:v libx264 -crf 23 -pix_fmt yuv420p -an promo/preview-1080x1620.mp4 && rm promo/_raw.webm

# 스토어 스크린샷 8장 × 한·영 × 크기 3가지 → promo/store/<언어>/ (서버 필요, §141)
node tools/promo/store.cjs promo/store          # 하나만: ... promo/store ko battle
# 플레이스토어 대표 이미지 1024x500 한·영 → promo/store/<언어>/feature-1024x500.png (서버 필요, §142)
node tools/promo/feature.cjs promo/store
python3 tools/promo/store_text.py               # 스토어 소개 글(promo/STORE.md) 글자 수 검사

# 파일 하나짜리 게임 (약 750KB) 과 zip (69개 파일)
node tools/promo/single.mjs promo/tiny-mythic-squad-single/index.html
python3 tools/promo/package.py promo/tiny-mythic-squad-web.zip
```

안드로이드 앱(시험용 APK) 만들기. Node 24 이상, 자바 21, 안드로이드 SDK(`ANDROID_HOME`, `platforms/android-37.0`·`build-tools/36.0.0`)가 있어야 한다:

```bash
cd app && npm ci && npm run apk   # → app/android/app/build/outputs/apk/debug/app-debug.apk
```

- 클라우드에서는 `dl.google.com`이 허용돼 있어야 하고, Maven 저장소가 가끔 404를 준다 → `~/.gradle/init.d/`에 `https://maven-central.storage-download.googleapis.com/maven2` 주소를 먼저 넣으면 된다.
- 클라우드에는 가상 휴대폰 가속(KVM)이 없어 에뮬레이터의 WebView가 빈 화면에서도 멈춘다. 실제 폰에서 확인한다.

마지막 균형 결과 (2026-12-26, §141, 40웨이브, 64~160판): 돌산 98%, 숲 86%, 바다 59%, 설산 39%. 초보 봇(48판): 92·52·13·10%. 앞·뒤 세기는 `js/data/maps.js`의 `pace`.

### 화면을 빨리 띄워 보는 요령

Playwright `page.evaluate` 안에서 모듈을 직접 불러 원하는 판을 만들고 이어하기 저장에 넣은 뒤 "이어하기"를 누르면 돼요.

```js
await page.addInitScript(() => localStorage.setItem('td-tutorial', 'done')); // 첫 전투 끝낸 것으로(자동 검사 표시가 켜져 있으면 없어도 로비부터)
await page.goto('http://localhost:8123/');
await page.evaluate(async () => {
  const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
  const { withLayout } = await import('./js/core/layouts.js');
  const { MAPS } = await import('./js/data/maps.js');
  const { snapshotGame } = await import('./js/core/snapshot.js');
  const g = createGame(withLayout(MAPS[2], 0));            // 바다 맵, 0번 길 모양
  for (const [c, r] of emptyCells(g)) addTower(g, 'penguin', c, r, 1);
  localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
});
await page.goto('http://localhost:8123/');
await page.click('#btn-continue');
```

휴대폰 화면은 `viewport: { width: 390, height: 844 }`, 사람이 볼 스크린샷은 `deviceScaleFactor: 2`.
임시 스크립트는 `tools/_x.cjs` 같은 곳에 두었다가 끝나면 지워요.

## 4. 구조

빌드 도구 없는 순수 ES 모듈 + Canvas. `index.html`이 `js/main.js`를 불러요.

| 폴더/파일 | 내용 |
|---|---|
| `js/core/` | 화면을 모르는 게임 규칙. 모두 node로 테스트됨 |
| `js/core/game.js` | 한 판의 상태(`createGame`), `step`, 소환·합성·판매·강화, CONFIG(시작 골드 250, 생명 20, 소환 50+5/5웨이브), 특성 효과(`chooseTrait`, `isPicking`, `rollShot`: 치명타·맹독) |
| `js/core/path.js` | 길 칸, `canBuild`, `fillBlocks`(길 아닌 칸을 발판으로, 맨 아랫줄 제외) |
| `js/core/layouts.js` | 판마다 길 모양 고르기(`withLayout`, `pickLayout`) |
| `js/core/enemies.js`, `towers.js`, `waves.js`, `mythics.js` | 적 이동·피해·독·표식, 타워 발사, 40웨이브 구성, 신수 조합 |
| `js/core/skills.js`, `js/ui/skillView.js` | 신수 필살기(§129): 숫자(`SKILLS`)·충전·쓰기 / 단추·등장 장면·보스 막대. 시전하는 동안 요괴만 멈추고 우리 편은 계속 공격(§134). 승률을 필살기 없이 재려면 `NOSKILL=1` |
| `js/core/missions.js`, `achievements.js`, `dex.js`, `stats.js` | 판 중 미션, 업적(줄·단계는 `js/data/achLines.js`), 도감 카드·레벨, 결과 통계 |
| `js/core/shop.js` | 엽전 계산(`runCoins`), 사기(`buyCard/buyBoost/buyDisc`), 판 도움 적용(`applyBoost`) |
| `js/core/deals.js`, `paid.js` | 오늘의 상점 6칸, 결제 상품(스타터·월 회원·첫 구매 2배). `grantPurchase`는 결제 확인 뒤에만 부르기 |
| `js/core/rank.js`, `js/core/names.js` | 랭킹(§140) 점수·기간·보상·말이 안 되는 점수 거르기, 나쁜 닉네임 거르기. **서버와 같이 쓰므로** 웨이브·오늘의 도전 규칙·배속을 바꾸면 서버도 다시 올리기 |
| `server/`, `js/data/server.js`, `js/net/rank.js`, `js/ui/rankView.js` | 랭킹 서버(Cloudflare Worker + D1, 켜는 방법은 `server/README.md`), 서버 주소(비어 있으면 랭킹 탭이 숨음), 연결, 창 |
| `js/data/privacy.js`, `privacy.html` | 개인정보 안내 글. 고치면 `node tools/privacy.mjs`. 밖으로 보내는 것이 바뀌면(광고·결제·로그인) 먼저 고치기 |
| `js/core/quests.js`, `js/data/quests.js` | 오늘·이번 주 임무(이번 주 3개는 주마다 바뀜, 큰 상자 §139), 점수 상자, 모두 받기 |
| `js/core/daily.js`, `js/data/daily.js` | 오늘의 도전: 날짜→맵·길·규칙(`dailyFor`), 판 만들기, 연속·엽전. 규칙 효과는 game.js가 `ruleOf(game)`로 읽음 |
| `js/core/snapshot.js` | 이어하기 저장/불러오기(검증 포함) |
| `js/data/` | 수치와 도트 그림. **밸런스 수치는 여기서만** 바꿔요 (`towers.js`, `enemies.js`, `maps.js`, `mythics.js`, `traits.js`, `shop.js`, `cards.js`, `crit.js`) |
| `js/core/crit.js`, `js/data/crit.js` | 치명타(§141): 종류 기본값 + 카드 + 급소 맞히기, 상한 60%. 필살기·독·불길은 치명타가 없다 |
| `js/data/minhwaSprites.js`, `spiritArt.js`, `motionCurves.js` | 자동 생성 파일. 손으로 고치지 말고 `tools/art/build_minhwa.py`, `tools/art/build_spirits.py`, `tools/art/blender/motion_curves.py`로 다시 만들어요 |
| `js/ui/render.js` | 캔버스 그리기 본체(동물·적·효과·받침 원판) |
| `js/ui/damage.js` | 데미지 숫자(§141): 종류별 크기·색, 튀어나옴, 마른 붓 획, 겹치지 않게 자리 잡기. 붉은색은 치명타만. 글꼴은 숫자만 든 `damage-subset.woff2`(`tools/fonts/subset_damage.py`) |
| `js/ui/minhwaBoard.js` | 민화 맵 바탕(한지·길·발판·가장자리 장식). 발판 모양 `platformRect` |
| `js/ui/hud.js` | DOM 화면들(로비, 상점, 도감, 업적, 결과, 카드, 특성 창 등) |
| `js/core/first.js`, `js/ui/firstView.js` | 첫 전투(§132): 웨이브·안내 단계·누를 수 있는 것·보상 / 말풍선·진행 줄·첫 보상 화면 |
| `js/ui/sound.js` | 효과음·배경음 틀기(§130). 화면마다 곡(로비·전투·오늘의 도전·보스), 연속 처치 음, 큰 소리 때 배경음 줄이기 |
| `audio/`, `js/data/audio.js` | 만들어진 소리 파일과 그 안의 자리. 손으로 고치지 말고 `tools/sound/build.py`로 다시 만들기 |
| `tools/sound/` | 곡(`songs.py`)·효과음(`sfx.py`) 만드는 곳. 원본 녹음은 `fetch.sh`로 받음. 출처는 `docs/sound-credits.md`(모두 CC0) |
| `js/nativeApp.js` | 휴대폰 앱 전용: 앱 저장소에 기록 두기, 전투 중 화면 켜 두기(§124) |
| `js/core/rewards.js` | 업적·도감 보상 넣기: 골드·카드·열쇠·다이아(§126) |
| `js/ui/title.js`, `js/ui/titleArt.js` | 첫 화면: 대문 + 로그인 단추(§125, 구글·애플은 아직 '준비 중') |
| `js/ui/back.js` | 뒤로 가기 단추. 새 창을 만들면 `BACK_LAYERS`에 넣기 |
| `js/ui/discs.js` | 상점 받침 원판 무늬 |
| `js/i18n.js` | 한국어/영어 글자. **새 글자는 반드시 두 언어 모두** 넣기 (e2e가 영어 화면의 한글을 잡아요) |
| `js/storage.js` | 기록 저장 `td-save-v1` (검증·예전 저장 호환) |
| `js/savecode.js` | 기록 옮기기 코드, 두 기기 기록 합치기 |
| `js/platform.js` | CrazyGames SDK |
| `js/main.js` | 모두 연결하는 곳 (입력, 화면 전환, 판 시작·끝) |
| `css/` | 스타일. 한지 화풍, 끝에 §104 게임풍 층(주아체·외곽선 글자·볼록 단추·나무틀 창). 글꼴은 쓰는 글자만(`css/fonts/`, 주아체는 `python3 tools/fonts/subset_jua.py`로 다시 만듦 — 새 한글 글자를 넣었으면 돌리기) |
| `tests/` | 단위 테스트 (파일당 한 기능) |
| `tools/check/e2e.cjs` | 브라우저 검사 |
| `tools/sim/` | 균형 봇·시뮬레이션 |
| `tools/maps/` | 길 모양 만들기·고르기·체력 배율 맞추기 |
| `tools/promo/` | 커버·영상·zip·파일 하나짜리 만들기 |
| `tools/art/` | 그림 원본(`src/`)과 도트 변환 스크립트 |
| `tools/proto/` | 예전 맵 시안 (참고용) |
| `promo/` | 웹게임 사이트 제출물과 `LISTING.md`(제출 문구·파일 설명) |
| `docs/art-bible.md` | 화풍 기준서 (색, 모양, 크기 규칙). 그림을 새로 그리기 전에 읽기 |
| `docs/art-provenance.md` | 그림 출처 기록 |
| `docs/store-release-agenda.md` | 스토어 출시 어젠다(단계별 할 일, 누가 하는지) |
| `.claude/skills/` | 참고용 게임 개발 가이드 (UI/UX, 타워 디펜스, 손맛, 그림 만들기). 다른 AI도 그냥 읽으면 돼요 |
| `app/` | 안드로이드 앱(Capacitor, §123). `app/android`는 저장소에 두고 `app/www`·`node_modules`는 만들어진다 |
| `tools/app/build.mjs`, `tools/app/icons.py` | 게임 파일을 `app/www`로 옮기기, 앱 아이콘·첫 화면 그림 만들기 |
| `.github/workflows/pages.yml` | 푸시 → 테스트 → 캐시 무효화(`tools/cache-bust.mjs`) → GitHub Pages 배포 |

### localStorage 키

| 키 | 내용 |
|---|---|
| `td-save-v1` | 기록: `{version, unlocked, records:{맵id:{bestWave,stars,endlessBest}}, collection, achievements, totals, shop:{coins,discs,disc,boost,winDay}, daily:{last,streak}, dex:{id:레벨}, att:{last,total}, ads:{day,shop,att}}` |
| `td-run-v1` | 진행 중인 판(이어하기) |
| `td-tutorial` | `'done'`이면 첫 전투를 끝냄(예전 튜토리얼과 같은 키) |
| `td-lang` | 언어 |
| `td-sound-v2` | 소리 설정 (`v1`은 예전 키) |
| `td-seen-enemies` | 새 몬스터 안내 (`td-ach-seen`은 §98부터 안 씀) |
| `td-hero-lead` | 첫 화면 대표 신수 (§93) |

저장 형식을 바꿀 때는 `storage.js`의 정리 함수(`clean*`)와 `savecode.js`(내보내기·합치기)를 함께 고치고, 예전 저장이 그대로 열리는지 테스트해요.

## 5. 설계 이력 찾기

`docs/superpowers/specs/2026-10-25-tower-defense-design.md`에 § 번호로 모든 변경이 있어요 (§49는 없음). 자주 보는 곳:

- §5 게임 규칙, §11 랜덤 소환·합성, §21 30웨이브·카드·보스, §23 등급·신화 조합
- §40 영어, §41 제출 자료, §56 CrazyGames
- §63 민화 화풍 전환, §71 모바일 UI, §73 UI 점검
- §74 맵 구조와 판마다 바뀌는 길, §75 맨 아랫줄은 소환 안 함
- §76 동물 특성, §77 출시 전 다듬기, §78 엽전·상점, §79 발판 끝 칸, §80 특성 표시, §81 오늘의 도전·운 시험, §82 정령 그림·신수 64칸, §83 정령 먹선 빼기, §84 정령 매끈한 원본 그림, §85 정령 가장자리 흰 먼지 지우기, §86 맵 위 띠 터치 통과·판 옆 여백 채우기, §87 발판 먹선·동물 칸 가운데, §88 신수 공격 효과, §89 신수 먹이기(별 강화), §90 꾸미기 무늬 위 등급 띠, §91 최상급 설산(전용 요괴·보스, 얼림), §92 강화→신수 표시·강화하면 청년 소환, §93 무대형 로비(대표 신수·옆 아이콘·맵 고르기 창), §94 전투 탭 빼기·대표 신수 Scale2x로 또렷하게, §95 불사조 흰 테두리 지우기·대표 신수 15% 줄이기, §96 불사조 몸 안 흰 바탕 빼기(cut_holes), §97 강화 칸 특성 딱지 빼기, §98 도감 카드 칸·자세히·요괴 도감, 업적 16줄 38단계·받기·점수 상자, §99 도감 레벨 업 카드+엽전·최대 30·카드 이름 줄바꿈, §100 낮은 무대에서도 신수 다섯 다 보이기, §101 무대 아기 동물 빼기, §102 출석 보상, §103 보상형 광고(결과 2배·이어하기·출석·상점), §104 모바일 게임풍 겉모습(주아체·외곽선 글자·볼록 단추·나무틀 창), §105 전투 위 배지 아이콘 안에 넣기·이름 붙이기, §106 하트 아이콘 다시 그리기, §107 열쇠·다이아·닉네임(로비 위 두 줄, 큰 숫자 줄여 쓰기), §108 상점 머리 엽전·다이아 칸 빼기, §109 업적 40줄 163단계·칭호, §110 도감 넓히기(정령 단계 칸·요괴 별·도감 점수 보상), §111 다이아 상품(테·칭호·고르기 상자·열쇠 +20·💎 이어하기·확률 표시), §112 신수 겉모습(색 바꾼 신수 5종), §113 업적 설명 짧게, §114 오늘의 임무(업적 보상 버튼 자리), §115 엽전 → 골드·골드 보상 1.5배, §116 기본 1.5배속·광고 20분 배속(§135부터 3배), §117 결과 창 한 화면(골드·광고·피해량만), §118 내 계정 레벨·경험치, §119 상점·임무·업적·도감·로비 새 구성(오늘의 상점, 결제 상품 자리, 주간 임무, 모두 받기, 왕관), §120 정보창 글 줄이기, §121 정보창 효과 한 줄, §122 앱 마무리(뒤로 가기·앱 내림·안전 영역), §123 안드로이드 앱(시험용), §124 앱 저장소·화면 켜 두기, §125 첫 화면(대문), §126 보상 골고루, §127 도감 별표 고침, §128 오늘의 상점 새로고침, §129 필살기·보스 막대·깔끔한 전투, §130 실제 악기 소리(웅장한 옛이야기), §131 오늘의 도전 전용 곡, §132 첫 전투, §133 맵 가로 8칸·폰 폭 채우기, §134 필살기 다시 맞춤·난이도 올림, §135 광고 배속 3배, §136 10웨이브 전은 약하게·뒤는 세게, §137 40웨이브·새 보스 2종·광고 제거 상품

처음 구현 계획은 `docs/superpowers/plans/2026-10-25-tower-defense.md` (초기 기록이라 지금 코드와 다른 곳이 많아요).

## 6. 함정 (전에 실제로 겪은 것)

- 정령(기본 동물) 그림은 도트가 아니라 매끈한 그림이에요(§84). 새로 동물 그림을 그리는 곳을 만들면 `isSmooth(캔버스)`로 스무딩을 켜고, CSS `image-rendering: pixelated`가 걸리지 않게 해요. 그림은 `loadSpiritArt()`를 기다린 뒤에 구워야 해요.

- 맵 id `meadow/forest/canyon`은 예전 기록 호환 때문에 그대로예요. 화면 이름(돌산/숲/바다)과 헷갈리지 않기.
- 수치를 바꾸면 초기값을 고정한 테스트가 깨질 수 있어요. 같은 커밋에서 테스트도 맞춰요.
- 특성 고르기 창이 떠 있는 동안 게임이 멈춰요(`isPicking`). 각성을 다루는 테스트는 `chooseTrait`를 먼저 불러야 진행돼요.
- 기록 옮기기 버튼(`#btn-transfer`)은 설정 창 안에 있어요. e2e에서는 설정을 먼저 열어야 해요.
- 판 도움 "두둑한 주머니"를 쓰면 시작 골드가 250이 아니라 300이에요.
- 오늘의 도전 판은 `game.daily`가 있어요. 끝나도 맵 기록·별은 안 바뀌어요(main.js finishDaily). 웨이브 수는 `game.waves.length`(20)로 보여요.
- 운 시험 창(`ui.luckOpen`)이 열린 동안 게임이 멈춰요(신화 조합 창과 같음).
- 효과음 이름은 `js/data/audio.js`의 `SFX`에 있는 것만 써요(`'error'`는 없음). 없는 소리를 부르면 `tests/sound.test.js`가 잡아요.
- 새 폴더를 게임에 넣으면 배포(`pages.yml`), 앱(`tools/app/build.mjs`), zip(`package.py`), 파일 하나(`single.mjs`)에도 넣어야 해요.
- 한국어 줄바꿈은 `word-break: keep-all`. 버튼·카드 글자가 넘치면 e2e가 잡아요.
- 맨 아랫줄 칸은 발판이 아니라 장식 자리예요(소환 불가, §75). 발판 끝 칸의 옆면(절벽)은 칸 밖 아래로 그려요(§79).
- 받침 원판 무늬는 가운데가 동물에 가려서 가장자리에 그려요.
- 로컬 서버(8123)가 자주 꺼져요. e2e가 connection refused면 서버부터 다시 켜요.
- `promo/bg-*.png`, `tools/art/out/`은 `.gitignore`에 있어요 (임시 산출물).

## 7. 다음에 할 만한 것 (사용자가 아직 요청하지 않음)

- 실제 휴대폰에서 한 판 끝까지 해 보고 느낌 맞추기 (특히 상점 값: 카드 60, 신화 300, 판 도움 40~50, 무늬 150~300. 사용자가 해 보고 조정을 요청할 수 있어요)
- 홍보 영상에 특성 고르기 장면 넣기
- 광고는 플레이어가 골라서 보는 보상형만 있어요(전면·배너 광고 없음). 전투 중에는 배속 단추(§116)에서만 물어요. '광고 제거'(₩9,900, §137)를 산 사람은 `watchAd`가 광고 없이 바로 보상을 줘요.
