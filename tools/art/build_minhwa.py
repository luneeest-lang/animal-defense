# 민화 화풍 시험판 그림을 만든다: tools/art/src의 AI 도트 시트 → js/data/minhwaSprites.js
# 사용: python3 tools/art/build_minhwa.py   (미리보기: tools/art/out/minhwa-preview.png)
# 크기·테두리 규칙은 docs/art-bible.md 5·8절. 출처는 docs/art-provenance.md.
import json
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixelize import cut_background, defringe, split_columns, to_sprite, to_rows, bob  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/src'
OUT = ROOT / 'tools/art/out'
INK = '#2a2420'      # 아군 테두리
INDIGO = '#1c2140'   # 요괴 테두리

# 성장 4단계 높이(테두리 포함, 32칸 중): 아기 22, 청년 25, 성체 28, 각성 30
STAGE_HEIGHTS = [22, 25, 28, 30]


# 시트마다: 원본, 나눌 개수, 바탕 지우기 설정, 그림마다 (분류, 이름, 높이)
# 분류: animal(단계 순서대로 같은 이름), enemy(요괴·보스, 남색 테두리, 걷기 두 프레임), mythic(40칸)
GLOW = {'tol': 200, 'chroma': 90}   # 각성 단계 옅은 금빛 번짐을 바탕으로 지운다
PLAIN = {}
SHEETS = [
    ('squirrel-stages.jpg', 4, GLOW, [('animal', 'squirrel', h) for h in STAGE_HEIGHTS]),
    ('elephant-stages.jpg', 4, GLOW, [('animal', 'elephant', h) for h in STAGE_HEIGHTS]),
    ('penguin-stages.jpg', 4, GLOW, [('animal', 'penguin', h) for h in STAGE_HEIGHTS]),
    ('eagle-stages.jpg', 4, GLOW, [('animal', 'eagle', h) for h in STAGE_HEIGHTS]),
    ('snake-stages.jpg', 4, GLOW, [('animal', 'snake', h) for h in STAGE_HEIGHTS]),
    ('haetae.jpg', 1, PLAIN, [('mythic', 'haetae', 38)]),
    # 거의 순백만 바탕으로 지우고 가장자리 흰 테를 벗긴다. 이 시트의 구미호는 꼬리 아홉이
    # 40칸에서 흰 털 뭉치로 보여 쓰지 않고, 꼬리 셋짜리로 다시 만든 gumiho.jpg를 쓴다
    ('mythics-phoenix-gumiho.jpg', 2, {'tol': 247, 'chroma': 12, 'fringe': True}, [('mythic', 'phoenix', 38), ('skip', 'gumiho-old', 0)]),
    ('gumiho.jpg', 1, PLAIN, [('mythic', 'gumiho', 38)]),
    ('mythics-cheonma-girin.jpg', 2, PLAIN, [('mythic', 'cheonma', 38), ('mythic', 'girin', 38)]),
    ('dokkaebi.jpg', 1, PLAIN, [('enemy', 'soldier', 30)]),
    ('yokai-runner-splitter-tank-shield.jpg', 4, PLAIN,
     [('enemy', 'runner', 30), ('enemy', 'splitter', 28), ('enemy', 'tank', 28), ('enemy', 'shield', 30)]),
    ('yokai-bat-healer-golden.jpg', 3, PLAIN, [('enemy', 'bat', 26), ('enemy', 'healer', 30), ('enemy', 'golden', 26)]),
    ('boss-redchief-waterking-reaper.jpg', 3, PLAIN, [('enemy', 'boss', 32), ('enemy', 'slimeKing', 32), ('enemy', 'lich', 32)]),
    ('boss-bulgasari-shadow-imugi.jpg', 3, PLAIN, [('enemy', 'lavaGolem', 30), ('enemy', 'shadowWolf', 32), ('enemy', 'dragon', 32)]),
]


def build():
    data = {'animals': {}, 'enemies': {}, 'mythics': {}}
    previews = []
    for src, count, cut, items in SHEETS:
        opts = dict(cut)
        fringe = opts.pop('fringe', False)
        sheet = cut_background(Image.open(SRC / src), **opts)
        if fringe:
            sheet = defringe(sheet)
        # 한 마리짜리도 나눠서 가장 큰 조각만 쓴다(옆에 떠 있는 도깨비불·구름 조각은 버린다)
        parts = split_columns(sheet, count, merge_gap=1)
        if len(parts) != count:
            raise SystemExit(f'{src}: {count}개로 나눠야 하는데 {len(parts)}개')
        for part, (kind, name, height) in zip(parts, items):
            if kind == 'skip':
                continue
            if kind == 'animal':
                img = to_sprite(part, 32, height, 12, INK)
                d = data['animals'].setdefault(name, {'imgs': []})
                d['imgs'].append(img)
            elif kind == 'mythic':
                img = to_sprite(part, 40, height, 15, INK)  # 15색 + 테두리 = 16색
                pal, rows = to_rows([img], INK)
                data['mythics'][name] = {'palette': pal, 'rows': rows[0]}
            else:
                img = to_sprite(part, 32, height, 14, INDIGO)
                pal, rows = to_rows([img], INDIGO)
                data['enemies'][name] = {'palette': pal, 'frames': [rows[0], bob(rows[0])]}
            previews.append(img)
    for name, d in data['animals'].items():
        pal, rows = to_rows(d.pop('imgs'), INK)
        d.update({'palette': pal, 'levels': rows})
    write_module(data)
    preview(previews)


def write_module(data):
    body = json.dumps(data, ensure_ascii=False, indent=1)
    text = (
        '// 민화 화풍 시험판 그림 (자동 생성: python3 tools/art/build_minhwa.py, 손으로 고치지 않는다)\n'
        '// 원본: tools/art/src의 AI 도트 시트(Figma 이미지 생성), 출처는 docs/art-provenance.md\n'
        '// 동물·요괴 32x32, 신수 40x40. 아군 테두리 #2a2420, 요괴 테두리 #1c2140 (docs/art-bible.md)\n'
        f'export const MINHWA_SPRITES = {body};\n'
    )
    (ROOT / 'js/data/minhwaSprites.js').write_text(text, encoding='utf-8')


def preview(images, per_row=8, scale=3):
    OUT.mkdir(parents=True, exist_ok=True)
    cell = 40 * scale + 16
    rows = (len(images) + per_row - 1) // per_row
    bg = Image.new('RGBA', (per_row * cell + 16, rows * cell + 16), (239, 227, 200, 255))
    for i, im in enumerate(images):
        big = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        x = 16 + (i % per_row) * cell + (cell - 16 - big.width) // 2
        y = 16 + (i // per_row) * cell + (cell - 16 - big.height)
        bg.alpha_composite(big, (x, y))
    bg.save(OUT / 'minhwa-preview.png')


if __name__ == '__main__':
    build()
    print('js/data/minhwaSprites.js, tools/art/out/minhwa-preview.png')
