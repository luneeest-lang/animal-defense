# 그림 출처 기록

docs/art-bible.md 8절에 따라 새 그림마다 만든 방법을 남긴다.

| 그림 | 파일 | 만든 방법 | 날짜 |
|---|---|---|---|
| 민화 다람쥐 4단계 | js/data/minhwaSprites.js (animals.squirrel) | AI 도트 시트(Figma 이미지 생성, gpt-image-2.5-flare) → tools/art/build_minhwa.py로 32x32 변환·먹색 테두리. 원본 미리보기 tools/art/src/squirrel-stages.jpg | 2026-12-01 |
| 민화 도깨비 졸개 | js/data/minhwaSprites.js (enemies.soldier) | 같은 방법, 남색 테두리, 둘째 걷기 프레임은 몸을 한 칸 내려 만듦. 원본 tools/art/src/dokkaebi.jpg | 2026-12-01 |
| 민화 해태 | js/data/minhwaSprites.js (mythics.haetae) | 같은 방법, 40x40. 원본 tools/art/src/haetae.jpg | 2026-12-01 |

| 민화 코끼리·펭귄·독수리·뱀 4단계 | js/data/minhwaSprites.js (animals) | AI 도트 시트 4장 → build_minhwa.py. 원본 tools/art/src/*-stages.jpg | 2026-12-01 |
| 민화 불사조·천마·기린 | js/data/minhwaSprites.js (mythics) | AI 도트 시트 2장(2마리씩). 원본 tools/art/src/mythics-*.jpg | 2026-12-01 |
| 민화 구미호 | js/data/minhwaSprites.js (mythics.gumiho) | 처음 시트의 꼬리 아홉 구미호는 40칸에서 뭉개져 꼬리 셋으로 다시 만듦. 원본 tools/art/src/gumiho.jpg | 2026-12-01 |
| 정령 5종 4단계 (도토리새·돌거북·물방울룡·구름병아리·여우불) | js/data/minhwaSprites.js (animals) | 깔끔한 정령 시안 시트 1장(Figma 이미지 생성, gpt-image-2.5-flare, 256px 미리보기) → 줄마다 잘라 tools/art/src/spirit-*.png → build_minhwa.py로 32x32·12색, 바깥 먹선 없음(§83), 흰 가장자리 벗김. 단계마다 키가 커지는 높이를 빌드가 찾아 맞춤. 원본 tools/art/src/spirits-sheet.jpg | 2026-12-14 |
| 정령 5종 매끈한 그림 | js/data/spiritArt.js | 같은 원본(spirit-*.png)을 도트로 줄이지 않고 잘라 96x96·WebP(품질 95)로 담음, tools/art/build_spirits.py (§84). 가장자리 흰 테·작은 반짝이 조각 지움(§85) | 2026-12-14 |
| 신수 5종 64칸 | js/data/minhwaSprites.js (mythics) | 같은 원본(mythics-*.jpg 등)을 40칸 대신 64칸·28색으로 다시 변환. 천마는 어두운 몸을 남색으로, 회색 날개를 한지 흰색으로 밝힘(build_minhwa.py brighten_cheonma) | 2026-12-14 |
| 요괴 7종 | js/data/minhwaSprites.js (enemies) | AI 도트 시트 2장 → 남색 테두리, 걷기 두 프레임. 원본 tools/art/src/yokai-*.jpg | 2026-12-01 |
| 보스 요괴 6종 | js/data/minhwaSprites.js (enemies) | AI 도트 시트 2장. 원본 tools/art/src/boss-*.jpg | 2026-12-01 |
| 설산 요괴 4종 (눈덩이 요괴·서리 귀신·창귀·장산범) | js/data/minhwaSprites.js (enemies) | AI 도트 시트 1장(Figma 이미지 생성, gpt-image-2.5-flare, 256px 미리보기) → build_minhwa.py, 남색 테두리. 원본 tools/art/src/snow-yokai.jpg. 장산범 분신은 같은 그림을 작게 씀 | 2026-12-16 |
| 40웨이브 보스 2종 (두억시니·강철이) | js/data/minhwaSprites.js (enemies) | AI 도트 시트 1장(Figma 이미지 생성, 256px 미리보기) → build_minhwa.py에서 48x48, 남색 테두리. 눈과 엄니 색은 스크립트(TOUCH)로 다시 찍음. 원본 tools/art/src/boss-duoksini-gangcheori.jpg | 2026-12-26 |

- 원본 미리보기는 Figma가 돌려준 256px 그림이다(고해상도 원본은 Figma 파일 "쪼꼬미 신수단 AI 밑그림 시험"에 있다).
- 이전 그림(js/data/animals.js 등)은 손으로 그린 도트다.

- 2026-12-01 화면 아이콘 34개(`js/data/icons.js`): 예전 손 도트 모양 그대로, 색만 `tools/art/ink_icons.mjs` 스크립트로 민화 팔레트로 바꿈. AI 사용 없음.
- 2026-12-09 움직임 곡선(`js/data/motionCurves.js`): 블렌더 5.3.1(`bpy`)로 키프레임을 넣어 뽑은 숫자. 만드는 스크립트 `tools/art/blender/motion_curves.py`. AI 사용 없음. 그림은 바뀌지 않음.
