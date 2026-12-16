# AI가 만든 "흰 바탕 도트 그림"을 게임용 도트 데이터(palette + rows)로 바꾼다 (docs/art-bible.md 8절).
# - 바깥에서 이어진 흰 바탕만 지운다(그림 안의 흰 털·눈 반짝임은 남는다)
# - 시트는 투명한 세로 틈으로 나눠 그림마다 따로 다룬다
# - 정한 높이로 줄이고 색 수를 줄인 뒤, 외톨이 점을 지우고, 바깥에 테두리를 한 칸 두른다
# - 발이 맨 아랫줄에 닿게 가운데 정렬한다
# 사용: tools/art/build_minhwa.py가 불러 쓴다. 파이썬 3 + Pillow.
from collections import deque
from PIL import Image

LETTERS = 'abcdefghijlmnopqrstuvwxyzABCDEFGHIJLMNOPQRSTUVWXYZ0123456789'  # 'k'·'K'는 테두리용으로 비워 둔다


def _is_paper(rgb, tol, chroma):
    r, g, b = rgb[:3]
    return min(r, g, b) >= tol and max(r, g, b) - min(r, g, b) < chroma


def cut_background(img, tol=222, chroma=24):
    """테두리에서 이어진 흰 바탕을 투명하게 한다.
    chroma를 키우면 바탕에 번진 옅은 빛(각성 반짝임 등)도 바탕으로 본다."""
    img = img.convert('RGBA')
    w, h = img.size
    px = img.load()
    seen = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y][x]:
            continue
        seen[y][x] = True
        if not _is_paper(px[x, y], tol, chroma):
            continue
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return img


def cut_holes(img, tol=225, chroma=30, min_area=8):
    """몸 안에 갇힌 흰 바탕(꼬리와 목 사이 틈 등)도 투명하게 한다(§96).
    바깥과 이어지지 않은 바탕색 덩어리 중 min_area칸 이상인 것만 지운다. 눈빛 같은 아주 작은 흰 점은 남고, 크림색 가슴 털은 채도가 있어 바탕으로 보지 않는다.
    지운 구멍 둘레에는 to_sprite가 바깥처럼 먹선을 두른다."""
    w, h = img.size
    px = img.load()
    seen = [[False] * w for _ in range(h)]
    for sy in range(h):
        for sx in range(w):
            if seen[sy][sx] or px[sx, sy][3] == 0 or not _is_paper(px[sx, sy], tol, chroma):
                continue
            blob, q = [], deque([(sx, sy)])
            seen[sy][sx] = True
            while q:
                x, y = q.popleft()
                blob.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] and _is_paper(px[nx, ny], tol, chroma):
                        seen[ny][nx] = True
                        q.append((nx, ny))
            if len(blob) >= min_area:
                for x, y in blob:
                    px[x, y] = (0, 0, 0, 0)
    return img


def defringe(img, tol=228, passes=3):
    """바깥 가장자리에 남은 하얀 테(압축 번짐)를 벗긴다. 투명한 곳에 닿은 거의 흰 점만 지우고 passes번 되풀이한다
    (몸 안쪽의 흰 털은 가장자리에 닿지 않아 남는다)."""
    w, h = img.size
    px = img.load()
    for _ in range(passes):
        kill = []
        for y in range(h):
            for x in range(w):
                r, g, b, al = px[x, y]
                if al == 0 or min(r, g, b) < tol:
                    continue
                if any(not (0 <= x + dx < w and 0 <= y + dy < h) or px[x + dx, y + dy][3] == 0
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    kill.append((x, y))
        if not kill:
            break
        for x, y in kill:
            px[x, y] = (0, 0, 0, 0)
    return img


def split_columns(img, count, merge_gap=4, min_width=6):
    """투명한 세로 틈으로 나눠 count개를 왼쪽부터 돌려준다.
    6픽셀보다 좁은 조각(번진 점·반짝이)은 버리고, 조각이 모자라면 가장 넓은 조각을
    가운데 근처에서 불투명 점이 가장 적은 세로줄로 잘라 나눈다(맞닿은 그림)."""
    w, h = img.size
    a = img.getchannel('A').load()
    col = [sum(1 for y in range(h) if a[x, y] > 0) for x in range(w)]
    runs, x = [], 0
    while x < w:
        if col[x]:
            s = x
            while x < w and col[x]:
                x += 1
            if runs and s - runs[-1][1] < merge_gap:
                runs[-1] = (runs[-1][0], x)
            else:
                runs.append((s, x))
        x += 1
    runs = [r for r in runs if r[1] - r[0] >= min_width]
    while len(runs) < count:
        i = max(range(len(runs)), key=lambda k: runs[k][1] - runs[k][0])
        s, e = runs[i]
        lo, hi = s + (e - s) * 3 // 10, s + (e - s) * 7 // 10
        mid = (s + e) // 2
        cut = min(range(lo, hi), key=lambda xx: (col[xx], abs(xx - mid)))
        runs[i:i + 1] = [(s, cut), (cut, e)]
    runs = sorted(sorted(runs, key=lambda r: r[1] - r[0], reverse=True)[:count])
    return [img.crop((s, 0, e, h)) for s, e in runs]


def _quantize(img, colors):
    """불투명한 점만 모아 색 수를 줄인다."""
    w, h = img.size
    px = img.load()
    pts = [(x, y) for y in range(h) for x in range(w) if px[x, y][3] > 0]
    strip = Image.new('RGB', (len(pts), 1))
    sp = strip.load()
    for i, (x, y) in enumerate(pts):
        sp[i, 0] = px[x, y][:3]
    q = strip.quantize(colors=colors, method=Image.Quantize.MEDIANCUT).convert('RGB').load()
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    op = out.load()
    for i, (x, y) in enumerate(pts):
        op[x, y] = q[i, 0] + (255,)
    return out


def _drop_orphans(img):
    """이웃이 하나 이하인 외톨이 점(반짝이 부스러기)을 지운다."""
    w, h = img.size
    px = img.load()
    kill = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                continue
            n = sum(1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                    if 0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3] > 0)
            if n <= 1:
                kill.append((x, y))
    for x, y in kill:
        px[x, y] = (0, 0, 0, 0)
    return img


def to_sprite(part, size, height, colors, outline, max_width=None):
    """그림 하나를 size x size 칸에 height 높이(테두리 포함)로 넣는다. outline=None이면 바깥 테두리를 두르지 않는다."""
    part = part.crop(part.getbbox())
    pad = 2 if outline else 0
    inner_h = height - pad
    max_w = (max_width or size) - pad
    k = min(inner_h / part.height, max_w / part.width)
    w, h = max(1, round(part.width * k)), max(1, round(part.height * k))
    small = part.resize((w, h), Image.BOX)
    alpha = small.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    small.putalpha(alpha)
    small = _drop_orphans(_quantize(small, colors))
    # 외톨이 점을 지운 뒤 빈 가장자리가 생길 수 있어 다시 잘라 발이 맨 아래에 닿게 한다
    small = small.crop(small.getbbox())
    w, h = small.size
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(small, ((size - w) // 2, size - pad // 2 - h))
    if not outline:
        return canvas
    # 바깥 테두리 한 칸
    px = canvas.load()
    add = []
    for y in range(size):
        for x in range(size):
            if px[x, y][3]:
                continue
            if any(0 <= x + dx < size and 0 <= y + dy < size and px[x + dx, y + dy][3]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                add.append((x, y))
    oc = tuple(int(outline[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    for x, y in add:
        px[x, y] = oc
    return canvas


def to_rows(images, outline):
    """여러 그림을 한 팔레트의 글자 격자로 바꾼다. 테두리 색은 'K'."""
    palette = {'K': outline}
    index = {outline.lower(): 'K'}
    sprites = []
    for img in images:
        px = img.load()
        w, h = img.size
        rows = []
        for y in range(h):
            row = ''
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    row += '.'
                    continue
                hexc = '#%02x%02x%02x' % (r, g, b)
                if hexc not in index:
                    letter = LETTERS[len(palette) - 1]
                    index[hexc] = letter
                    palette[letter] = hexc
                row += index[hexc]
            rows.append(row)
        sprites.append(rows)
    return palette, sprites


def bob(rows):
    """걷기 둘째 프레임: 발(아래 3줄)은 그대로 두고 몸을 한 칸 내려 통통 튀게 한다.
    발 바로 위 한 줄이 빠지고 맨 위에 빈 줄이 생긴다."""
    return ['.' * len(rows[0])] + rows[:-4] + rows[-3:]
