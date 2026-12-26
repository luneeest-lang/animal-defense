# 데미지 숫자 글꼴(Protest Revolution, SIL OFL)에서 숫자와 기호만 골라 css/fonts/damage-subset.woff2를 만든다 (§141).
# 필요: pip install fonttools brotli. 원본 github.com/google/fonts ofl/protestrevolution
from pathlib import Path
from fontTools import subset

root = Path(__file__).resolve().parents[2]
opts = subset.Options()
opts.flavor = 'woff2'
font = subset.load_font(str(root / 'tools/fonts/ProtestRevolution-Regular.ttf'), opts)
s = subset.Subsetter(opts)
s.populate(text='0123456789,.!+-')
s.subset(font)
out = root / 'css/fonts/damage-subset.woff2'
subset.save_font(font, str(out), opts)
print(out, out.stat().st_size, 'bytes')
