# 정령 5종(기본 동물) 4단계를 "원본 그대로 매끈한" 그림으로 만든다 (§84):
# tools/art/src/spirit-*.png → 도트로 줄이지 않고 원본 색 그대로 잘라 96칸 상자에 넣고 WebP로 js/data/spiritArt.js에 담는다.
# 게임은 이 그림을 부드럽게(스무딩 켜고) 늘려 그린다. 도트판(minhwaSprites.js animals)은 그림을 못 읽는 곳의 예비용.
# 사용: python3 tools/art/build_spirits.py   (미리보기: tools/art/out/spirits-preview.png)
import base64
import io
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixelize import cut_background, defringe, split_columns  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/src'
OUT = ROOT / 'tools/art/out'
BOX = 96
# 단계별 키(상자 높이 비율). 옆으로 넓은 그림은 폭에 걸리므로 앞 단계보다 작아지지 않게 맞춘다
STAGE = [0.62, 0.74, 0.86, 0.97]
SHEETS = [('squirrel', 'spirit-fire.png'), ('elephant', 'spirit-turtle.png'), ('penguin', 'spirit-water.png'),
          ('eagle', 'spirit-cloud.png'), ('snake', 'spirit-fox.png')]


def clean(img):
    """초록 풀밭 위에서 흰 먼지처럼 보이던 것을 지운다 (§85):
    바탕 흰빛이 남은 가장자리 점을 더 세게 벗기고, 몸에 붙지 않은 작은 반짝이 조각을 버린다."""
    img = defringe(img, tol=205, passes=2)
    w, h = img.size
    px = img.load()
    # 색이 거의 없는 옅은 회백색 가장자리 점(바탕이 번진 것)도 한 겹 벗긴다
    kill = []
    for y in range(h):
        for x in range(w):
            r, g, b, al = px[x, y]
            if al and min(r, g, b) >= 175 and max(r, g, b) - min(r, g, b) < 40 and any(
                    not (0 <= x + dx < w and 0 <= y + dy < h) or not px[x + dx, y + dy][3]
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                kill.append((x, y))
    for x, y in kill:
        px[x, y] = (0, 0, 0, 0)
    seen = [[False] * w for _ in range(h)]
    for y0 in range(h):
        for x0 in range(w):
            if seen[y0][x0] or not px[x0, y0][3]:
                continue
            comp, stack = [], [(x0, y0)]
            seen[y0][x0] = True
            while stack:
                x, y = stack.pop()
                comp.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        X, Y = x + dx, y + dy
                        if 0 <= X < w and 0 <= Y < h and not seen[Y][X] and px[X, Y][3]:
                            seen[Y][X] = True
                            stack.append((X, Y))
            if len(comp) < 25:
                for x, y in comp:
                    px[x, y] = (0, 0, 0, 0)
    return img


def fit(part, target_h):
    part = part.crop(part.getbbox())
    k = min(target_h / part.height, (BOX - 2) / part.width)
    w, h = max(1, round(part.width * k)), max(1, round(part.height * k))
    # 알파를 곱한 채로 줄이고 늘려야 가장자리에 흰 테가 안 생긴다
    small = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    box = Image.new('RGBA', (BOX, BOX), (0, 0, 0, 0))
    box.alpha_composite(small, ((BOX - w) // 2, BOX - h))
    return box


def height(img):
    bb = img.getbbox()
    return bb[3] - bb[1]


def build():
    art, previews = {}, []
    for name, src in SHEETS:
        sheet = clean(cut_background(Image.open(SRC / src), tol=236, chroma=20))
        parts = split_columns(sheet, 4, merge_gap=1)
        assert len(parts) == 4, (src, len(parts))
        imgs = []
        for i, part in enumerate(parts):
            img = fit(part, round(STAGE[i] * BOX))
            if imgs and height(img) <= height(imgs[-1]) and i < 3:
                img = fit(part, height(imgs[-1]) + 3)
            imgs.append(img)
        art[name] = imgs
        previews += imgs
    return art, previews


def data_url(img):
    buf = io.BytesIO()
    # 원본이 이미 부드러운 그림이라 손실 WebP(품질 95)로 담는다: PNG의 약 3분의 1 크기
    img.save(buf, 'WEBP', quality=95, method=6, alpha_quality=100)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


def main():
    art, previews = build()
    lines = [
        '// 정령 5종 4단계 그림 (자동 생성: python3 tools/art/build_spirits.py, 손으로 고치지 않는다)',
        '// 원본: tools/art/src/spirit-*.png (docs/art-provenance.md). 96x96, 발은 맨 아랫줄, 부드럽게 늘려 그린다',
        f'export const SPIRIT_SIZE = {BOX};',
        'export const SPIRIT_ART = {',
    ]
    for name, imgs in art.items():
        lines.append(f'  {name}: [')
        lines += [f"    '{data_url(im)}'," for im in imgs]
        lines.append('  ],')
    lines.append('};')
    (ROOT / 'js/data/spiritArt.js').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    OUT.mkdir(parents=True, exist_ok=True)
    sheet = Image.new('RGBA', (4 * 210, 5 * 178), (150, 190, 100, 255))  # 풀밭 색 위에서 가장자리를 본다
    for i, im in enumerate(previews):
        big = im.convert('RGBa').resize((BOX * 2 - 20, BOX * 2 - 20), Image.LANCZOS).convert('RGBA')
        sheet.alpha_composite(big, ((i % 4) * 210 + 15, (i // 4) * 178 + 178 - big.height - 6))
    sheet.save(OUT / 'spirits-preview.png')
    print('js/data/spiritArt.js', (ROOT / 'js/data/spiritArt.js').stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
