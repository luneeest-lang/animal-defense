# 그림 출처 기록

docs/art-bible.md 8절에 따라 새 그림마다 만든 방법을 남긴다.

| 그림 | 파일 | 만든 방법 | 날짜 |
|---|---|---|---|
| 민화 다람쥐 4단계 | js/data/minhwaSprites.js (animals.squirrel) | AI 도트 시트(Figma 이미지 생성, gpt-image-2.5-flare) → tools/art/build_minhwa.py로 32x32 변환·먹색 테두리. 원본 미리보기 tools/art/src/squirrel-stages.jpg | 2026-12-01 |
| 민화 도깨비 졸개 | js/data/minhwaSprites.js (enemies.soldier) | 같은 방법, 남색 테두리, 둘째 걷기 프레임은 몸을 한 칸 내려 만듦. 원본 tools/art/src/dokkaebi.jpg | 2026-12-01 |
| 민화 해태 | js/data/minhwaSprites.js (mythics.haetae) | 같은 방법, 40x40. 원본 tools/art/src/haetae.jpg | 2026-12-01 |

- 원본 미리보기는 Figma가 돌려준 256px 그림이다(고해상도 원본은 Figma 파일 "쪼꼬미 신수단 AI 밑그림 시험"에 있다).
- 이전 그림(js/data/animals.js 등)은 손으로 그린 도트다.
