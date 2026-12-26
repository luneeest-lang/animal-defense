# 민화 화풍 시험판 그림을 만든다: tools/art/src의 AI 도트 시트 → js/data/minhwaSprites.js
# 사용: python3 tools/art/build_minhwa.py   (미리보기: tools/art/out/minhwa-preview.png)
# 크기·테두리 규칙은 docs/art-bible.md 5·8절. 출처는 docs/art-provenance.md.
import json
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixelize import cut_background, cut_holes, defringe, split_columns, to_sprite, to_rows, bob  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/src'
OUT = ROOT / 'tools/art/out'
INK = '#2a2420'      # 아군 테두리
INDIGO = '#1c2140'   # 요괴 테두리

# 성장 4단계 높이(테두리 포함, 32칸 중): 아기 22, 청년 25, 성체 28, 각성 30
STAGE_HEIGHTS = [22, 25, 28, 30]


# 시트마다: 원본, 나눌 개수, 바탕 지우기 설정, 그림마다 (분류, 이름, 높이)
# 분류: animal(단계 순서대로 같은 이름), enemy(요괴·보스, 남색 테두리, 걷기 두 프레임), big(큰 보스, 48칸), mythic(40칸)
GLOW = {'tol': 200, 'chroma': 90}   # 각성 단계 옅은 금빛 번짐을 바탕으로 지운다
PLAIN = {}
# 기본 동물(§82): 깔끔한 정령 5종. 저장 호환을 위해 id는 예전 동물 이름 그대로다
# (squirrel=불씨 도토리새, elephant=이끼 돌거북, penguin=물방울 이무기, eagle=구름 병아리, snake=여우불)
SPIRIT = {'tol': 236, 'chroma': 20, 'fringe': True}
def sprite_height(img):
    bb = img.getbbox()
    return bb[3] - bb[1]


SHEETS = [
    ('spirit-fire.png', 4, SPIRIT, [('animal', 'squirrel', h) for h in STAGE_HEIGHTS]),
    ('spirit-turtle.png', 4, SPIRIT, [('animal', 'elephant', h) for h in STAGE_HEIGHTS]),
    ('spirit-water.png', 4, SPIRIT, [('animal', 'penguin', h) for h in STAGE_HEIGHTS]),
    ('spirit-cloud.png', 4, SPIRIT, [('animal', 'eagle', h) for h in STAGE_HEIGHTS]),
    ('spirit-fox.png', 4, SPIRIT, [('animal', 'snake', h) for h in STAGE_HEIGHTS]),
    ('haetae.jpg', 1, PLAIN, [('mythic', 'haetae', 38)]),
    # 거의 순백만 바탕으로 지우고 가장자리 흰 테를 벗긴다. 이 시트의 구미호는 꼬리 아홉이
    # 40칸에서 흰 털 뭉치로 보여 쓰지 않고, 꼬리 셋짜리로 다시 만든 gumiho.jpg를 쓴다
    ('mythics-phoenix-gumiho.jpg', 2, {'tol': 247, 'chroma': 12, 'fringe': True, 'holes': True}, [('mythic', 'phoenix', 38), ('skip', 'gumiho-old', 0)]),
    ('gumiho.jpg', 1, PLAIN, [('mythic', 'gumiho', 38)]),
    ('mythics-cheonma-girin.jpg', 2, PLAIN, [('mythic', 'cheonma', 38), ('mythic', 'girin', 38)]),
    ('dokkaebi.jpg', 1, PLAIN, [('enemy', 'soldier', 30)]),
    ('yokai-runner-splitter-tank-shield.jpg', 4, PLAIN,
     [('enemy', 'runner', 30), ('enemy', 'splitter', 28), ('enemy', 'tank', 28), ('enemy', 'shield', 30)]),
    ('yokai-bat-healer-golden.jpg', 3, PLAIN, [('enemy', 'bat', 26), ('enemy', 'healer', 30), ('enemy', 'golden', 26)]),
    ('boss-redchief-waterking-reaper.jpg', 3, PLAIN, [('enemy', 'boss', 32), ('enemy', 'slimeKing', 32), ('enemy', 'lich', 32)]),
    ('boss-bulgasari-shadow-imugi.jpg', 3, PLAIN, [('enemy', 'lavaGolem', 30), ('enemy', 'shadowWolf', 32), ('enemy', 'dragon', 32)]),
    # 설산(§91): 눈덩이 요괴·서리 귀신·창귀·장산범
    ('snow-yokai.jpg', 4, PLAIN, [('enemy', 'snowball', 24), ('enemy', 'frost', 28), ('enemy', 'changgwi', 32), ('enemy', 'jangsanbeom', 30)]),
    # 40웨이브(§137): 두억시니·강철이. 화면에 크게 나와서 48칸으로 촘촘하게
    ('boss-duoksini-gangcheori.jpg', 2, PLAIN, [('big', 'duoksini', 46), ('big', 'gangcheori', 48)]),
]


MYTHIC_PX = 64
BIG_PX = 48  # 큰 보스
# 색을 줄일 때 뭉개진 노란 눈·흰 엄니를 원본대로 다시 찍는다 (§137): 이름 → [(색, [(x, y)...])]
TOUCH = {
    'duoksini': [
        ('#ffd21f', [(27, 20), (28, 20), (27, 21), (28, 21), (29, 21), (36, 20), (35, 21), (36, 21)]),
        ('#fbe9d8', [(38, 23), (26, 24), (37, 24), (38, 24), (25, 25), (26, 25), (27, 25), (29, 25), (36, 25), (37, 25), (38, 25), (25, 26), (26, 26), (27, 26)]),
        ('#1c1440', [(37, 10), (39, 17)]),
    ],
    'gangcheori': [('#ffd21f', [(33, 17), (34, 17), (34, 18), (35, 18)])],
}


def brighten_cheonma(img):
    """천마: 거의 검은 몸은 남빛으로, 회색 날개는 한지빛 흰색으로 (모양은 그대로)."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            lum = (r + g + b) / 3
            chroma = max(r, g, b) - min(r, g, b)
            if lum < 90:
                k = lum / 90 * 40
                r, g, b = (r * 0.5 + 35 + k, g * 0.5 + 43 + k, b * 0.5 + 65 + k)
            elif chroma < 40 and lum < 215:
                r, g, b = (r * 0.45 + 137.5, g * 0.45 + 134.2, b * 0.45 + 125.4)
            px[x, y] = (min(255, int(r)), min(255, int(g)), min(255, int(b)), a)
    return img


def clean_white_edge(img, rounds=2, light=200):
    """불사조(§95): 먹선 바로 안쪽에 남은 흰 바탕 찌꺼기 칸을 옆 칸의 불꽃 색으로 바꾼다.
    밝은 칸(흰색, 또는 바탕이 섞인 잿빛 베이지)이 투명·먹선 칸과 닿아 있으면, 둘레 2칸 안에서 흰색·먹선이 아닌 가장 흔한 색을 쓴다.
    가슴의 흰 깃털처럼 안쪽에 있는 흰색은 먹선에 닿지 않아 그대로 남는다."""
    img = img.convert('RGBA')
    W, H = img.size
    lum = lambda c: (c[0] + c[1] + c[2]) / 3
    # 흰색, 또는 바탕이 섞인 잿빛 베이지(채도 낮고 중간 이상 밝기)를 찌꺼기로 본다
    pale = lambda c: lum(c) > light or (lum(c) > 140 and max(c[:3]) - min(c[:3]) < 70)
    for _ in range(rounds):
        px = img.load()
        changes = []
        for y in range(H):
            for x in range(W):
                c = px[x, y]
                if c[3] < 128 or not pale(c):
                    continue
                def edge(nx, ny):
                    if not (0 <= nx < W and 0 <= ny < H):
                        return True
                    n = px[nx, ny]
                    return n[3] < 128 or lum(n) < 70
                if not any(edge(x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    continue
                count = {}
                for b in range(-2, 3):
                    for a in range(-2, 3):
                        nx, ny = x + a, y + b
                        if 0 <= nx < W and 0 <= ny < H:
                            n = px[nx, ny]
                            if n[3] >= 128 and lum(n) >= 70 and not pale(n):
                                count[n] = count.get(n, 0) + 1
                if count:
                    changes.append((x, y, max(count, key=count.get)))
        for x, y, c in changes:
            px[x, y] = c
    return img


def build():
    data = {'animals': {}, 'enemies': {}, 'mythics': {}}
    previews = []
    for src, count, cut, items in SHEETS:
        opts = dict(cut)
        fringe = opts.pop('fringe', False)
        holes = opts.pop('holes', False)
        sheet = cut_background(Image.open(SRC / src), **opts)
        if holes:
            # 불사조 꼬리와 목 사이에 갇힌 흰 바탕도 뺀다(§96)
            sheet = cut_holes(sheet)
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
                # 정령은 바깥 먹선 없이 (§83). 옆으로 넓은 그림은 폭에 걸려 키가 덜 크므로,
                # 앞 단계보다 확실히 크게(각성은 성체 이상) 되는 높이를 찾는다
                d = data['animals'].setdefault(name, {'imgs': []})
                prev = sprite_height(d['imgs'][-1]) if d['imgs'] else 0
                need = prev if len(d['imgs']) == 3 else prev + 1
                img = None
                for h in range(min(height, 32), 33):
                    img = to_sprite(part, 32, h, 12, None)
                    if sprite_height(img) >= need:
                        break
                d['imgs'].append(img)
            elif kind == 'mythic':
                # 신수는 64칸·28색(§82): 40칸에서는 얼굴·털이 뭉개졌다. 천마는 검은 몸·회색 날개가 어두워 밝힌다
                if name == 'cheonma':
                    part = brighten_cheonma(part)
                img = to_sprite(part, MYTHIC_PX, round(height * MYTHIC_PX / 40), 28, INK)
                if name == 'phoenix':
                    img = clean_white_edge(img)
                pal, rows = to_rows([img], INK)
                data['mythics'][name] = {'palette': pal, 'rows': rows[0]}
            else:
                img = to_sprite(part, BIG_PX, height, 18, INDIGO) if kind == 'big' else to_sprite(part, 32, height, 14, INDIGO)
                for color, spots in TOUCH.get(name, []):
                    for xy in spots:
                        img.putpixel(xy, tuple(int(color[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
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
        '// 동물·요괴 32x32(두억시니·강철이 48x48), 신수 64x64. 아군 테두리 #2a2420, 요괴 테두리 #1c2140 (docs/art-bible.md)\n'
        f'export const MINHWA_SPRITES = {body};\n'
    )
    (ROOT / 'js/data/minhwaSprites.js').write_text(text, encoding='utf-8')


def preview(images, per_row=8, scale=3):
    OUT.mkdir(parents=True, exist_ok=True)
    cell = MYTHIC_PX * scale + 16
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
