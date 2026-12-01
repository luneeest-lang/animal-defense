# 이 게임 작업에 쓰는 스킬

Claude Code가 이 저장소에서 작업할 때 자동으로 쓸 수 있는 스킬이다.

| 스킬 | 쓰는 때 | 출처 |
|---|---|---|
| `art-bible` | 화풍 기준서(`docs/art-bible.md`)를 만들 때. 리디자인·새 캐릭터 그리기 전에 먼저 | Donchitos/Claude-Code-Game-Studios `art-bible`(abc0de7)을 이 게임에 맞게 고쳐 씀, MIT |
| `create-game-assets` | 동물·몬스터·타일·아이콘을 만들고 검사할 때 | gamedev-skills/awesome-gamedev-agent-skills(93d39af), Apache-2.0, 그대로 |
| `game-feel` | 타격감(흔들림·멈춤·늘었다 줄었다)을 다듬을 때 | 같은 곳, 그대로 |
| `game-ui-ux` | 메뉴·HUD·휴대폰 화면 배치를 다듬을 때 | 같은 곳, 그대로 |
| `tower-defense` | 웨이브·몬스터 역할·골드 경제를 바꿀 때 | 같은 곳, 그대로 |

- 그대로 가져온 스킬은 원본 그대로 두고(설명용 `agents/openai.yaml`만 뺐다), 고칠 때는 이 표에 적는다.
- 라이선스 전문: `LICENSE-gamedev-skills-Apache-2.0`, `LICENSE-Claude-Code-Game-Studios-MIT`.
- 들여오기 전에 확인한 것: 동봉 파이썬 스크립트는 표준 라이브러리와 Pillow만 쓰고 네트워크 접속·파일 삭제·명령 실행이 없다.
  원본 `art-bible`은 불러올 때 설정 스크립트를 실행하고 다른 문서 묶음에 기대서, 그 부분을 뺀 판으로 새로 썼다.
