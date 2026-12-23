# 앱 아이콘과 첫 화면 그림을 icons/icon-512.png의 해태로 만든다.
# 폰마다 아이콘을 동그랗게도 네모나게도 자르므로, 붉은 테두리는 빼고 해태를 가운데 안전한 원 안에 둔다.
# 사용: python3 tools/app/icons.py
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[2]
res = root / 'app/android/app/src/main/res'
art = Image.open(root / 'icons/icon-512.png').convert('RGBA')
paper = art.getpixel((0, 0))
for box in ((76, 376, 140, 440), (380, 356, 440, 440)):  # 아래 두 귀퉁이에 걸리는 붉은 테두리
    ImageDraw.Draw(art).rectangle(box, fill=paper)
art = art.crop((82, 138, 432, 432))
# 바깥쪽 한지 바탕을 투명하게 (해태 안쪽 밝은 털은 그대로)
for xy in ((0, 0), (art.width - 1, 0), (0, art.height - 1), (art.width - 1, art.height - 1)):
    ImageDraw.floodfill(art, xy, (0, 0, 0, 0), thresh=12)


def make(size, width):
    im = Image.new('RGBA', (size, size))
    w = round(size * width)
    a = art.resize((w, round(w * art.height / art.width)), Image.LANCZOS)
    im.alpha_composite(a, ((size - a.width) // 2, (size - a.height) // 2))
    return im


def save(im, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, optimize=True)


for name, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    save(make(round(108 * k), 0.5), res / f'mipmap-{name}/ic_launcher_foreground.png')
save(make(864, 0.5), res / 'drawable-xxhdpi/splash_icon.png')
