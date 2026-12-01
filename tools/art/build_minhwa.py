# 민화 화풍 시험판 그림을 만든다: tools/art/src의 AI 도트 시트 → js/data/minhwaSprites.js
# 사용: python3 tools/art/build_minhwa.py   (미리보기: tools/art/out/minhwa-preview.png)
# 크기·테두리 규칙은 docs/art-bible.md 5·8절. 출처는 docs/art-provenance.md.
import json
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixelize import cut_background, split_columns, to_sprite, to_rows, bob  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/src'
OUT = ROOT / 'tools/art/out'
INK = '#2a2420'      # 아군 테두리
INDIGO = '#1c2140'   # 요괴 테두리

# 성장 4단계 높이(테두리 포함, 32칸 중): 아기 22, 청년 25, 성체 28, 각성 30
STAGE_HEIGHTS = [22, 25, 28, 30]


def build():
    # 각성 단계의 옅은 금빛 번짐은 바탕으로 지운다(진한 금빛 구름 문양은 남는다)
    sheet = cut_background(Image.open(SRC / 'squirrel-stages.jpg'), tol=200, chroma=90)
    stages = split_columns(sheet, 4, merge_gap=1)
    squirrel = [to_sprite(p, 32, h, 14, INK) for p, h in zip(stages, STAGE_HEIGHTS)]

    dok = cut_background(Image.open(SRC / 'dokkaebi.jpg'))
    dokkaebi = [to_sprite(dok, 32, 30, 12, INDIGO)]

    hae = cut_background(Image.open(SRC / 'haetae.jpg'))
    haetae = [to_sprite(hae, 40, 38, 15, INK)]  # 15색 + 테두리 = 16색

    sq_pal, sq_rows = to_rows(squirrel, INK)
    dk_pal, dk_rows = to_rows(dokkaebi, INDIGO)
    ht_pal, ht_rows = to_rows(haetae, INK)
    data = {
        'animals': {'squirrel': {'palette': sq_pal, 'levels': sq_rows}},
        'enemies': {'soldier': {'palette': dk_pal, 'frames': [dk_rows[0], bob(dk_rows[0])]}},
        'mythics': {'haetae': {'palette': ht_pal, 'rows': ht_rows[0]}},
    }
    write_module(data)
    preview(squirrel + dokkaebi + haetae)


def write_module(data):
    body = json.dumps(data, ensure_ascii=False, indent=1)
    text = (
        '// 민화 화풍 시험판 그림 (자동 생성: python3 tools/art/build_minhwa.py, 손으로 고치지 않는다)\n'
        '// 원본: tools/art/src의 AI 도트 시트(Figma 이미지 생성), 출처는 docs/art-provenance.md\n'
        '// 동물·요괴 32x32, 신수 40x40. 아군 테두리 #2a2420, 요괴 테두리 #1c2140 (docs/art-bible.md)\n'
        f'export const MINHWA_SPRITES = {body};\n'
    )
    (ROOT / 'js/data/minhwaSprites.js').write_text(text, encoding='utf-8')


def preview(images):
    OUT.mkdir(parents=True, exist_ok=True)
    scale = 4
    w = sum(im.width * scale + 16 for im in images) + 16
    bg = Image.new('RGBA', (w, 40 * scale + 32), (239, 227, 200, 255))
    x = 16
    for im in images:
        big = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        bg.alpha_composite(big, (x, bg.height - 16 - big.height))
        x += big.width + 16
    bg.save(OUT / 'minhwa-preview.png')


if __name__ == '__main__':
    build()
    print('js/data/minhwaSprites.js, tools/art/out/minhwa-preview.png')
