# promo/STORE.md의 스토어 글이 글자 수 제한 안에 드는지 본다. 쓰는 법: python3 tools/promo/store_text.py
import pathlib, re, sys

LIMIT = {'name': 30, 'short': 80, 'subtitle': 30, 'promo': 170, 'keywords': 100, 'full': 4000}
text = (pathlib.Path(__file__).resolve().parents[2] / 'promo/STORE.md').read_text('utf-8')
blocks = dict(re.findall(r'```((?:ko|en)-\w+)\n(.*?)\n```', text, re.S))
bad = 0
for lang in ('ko', 'en'):
    for kind, limit in LIMIT.items():
        body = blocks.get(f'{lang}-{kind}')
        # 키워드는 애플이 바이트로 센다(한글 한 자 3바이트)
        n = -1 if body is None else len(body.encode()) if kind == 'keywords' else len(body)
        ok = 0 < n <= limit
        bad += not ok
        print('ok  ' if ok else 'FAIL', f'{lang}-{kind}', n, '/', limit)
sys.exit(bool(bad))
