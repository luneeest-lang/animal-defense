# 둥근 게임 글꼴(주아체, SIL OFL)에서 게임이 쓰는 글자만 골라 css/fonts/jua-subset.woff2를 만든다 (§104).
# 글자를 새로 넣었으면(i18n.js·index.html·js) 다시 돌린다: python3 tools/fonts/subset_jua.py
# 필요: pip install fonttools brotli. 원본 tools/fonts/Jua-Regular.ttf (github.com/google/fonts ofl/jua)
from pathlib import Path
from fontTools import subset

root = Path(__file__).resolve().parents[2]
text = set(chr(c) for c in range(0x20, 0x7F))
text |= set('·…—–“”‘’×→←↑↓✔✕★☆%+−')
for p in [root / 'index.html', *root.glob('js/**/*.js')]:
    text |= {ch for ch in p.read_text(encoding='utf8') if ord(ch) >= 0xAC00 and ord(ch) <= 0xD7A3 or ch in '·…×→★☆✔'}
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['*']
font = subset.load_font(str(root / 'tools/fonts/Jua-Regular.ttf'), opts)
s = subset.Subsetter(opts)
s.populate(text=''.join(sorted(text)))
s.subset(font)
out = root / 'css/fonts/jua-subset.woff2'
subset.save_font(font, str(out), opts)
print(out, out.stat().st_size, 'bytes', len(text), 'chars')
