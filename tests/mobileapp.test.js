import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// 휴대폰 홈 화면에 추가하면 주소창 없이 세로 전체 화면으로 열린다(§71)
test('앱 설정 파일(manifest): 전체 화면·세로·아이콘', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const m = html.match(/<link rel="manifest" href="([^"]+)">/);
  assert.ok(m, 'index.html에 manifest 링크가 없다');
  const man = JSON.parse(fs.readFileSync(m[1], 'utf8'));
  assert.ok(['fullscreen', 'standalone'].includes(man.display));
  assert.equal(man.orientation, 'portrait');
  assert.ok(man.name && man.short_name && man.start_url);
  const sizes = man.icons.map((i) => i.sizes);
  for (const s of ['192x192', '512x512']) assert.ok(sizes.includes(s), `${s} 아이콘이 없다`);
  for (const i of man.icons) assert.ok(fs.existsSync(i.src), `아이콘 파일 없음: ${i.src}`);
  assert.match(html, /<meta name="theme-color"/);
});

test('브라우저 확인창(window.confirm) 대신 게임 안 확인 창을 쓴다', () => {
  const src = fs.readFileSync('js/main.js', 'utf8');
  assert.ok(!/window\.confirm\(/.test(src), 'main.js에 window.confirm이 남아 있다');
  const html = fs.readFileSync('index.html', 'utf8');
  for (const id of ['confirm', 'confirm-text', 'confirm-ok', 'confirm-cancel']) assert.match(html, new RegExp(`id="${id}"`));
});

test('게임 안 확인 창: 예/아니오가 약속(Promise)으로 돌아온다', async () => {
  const { createConfirm } = await import('../js/ui/confirm.js');
  const mk = () => {
    const handlers = {};
    return { hidden: true, textContent: '', addEventListener: (k, f) => { handlers[k] = f; }, click: () => handlers.click?.(), focus() {} };
  };
  const els = { root: mk(), text: mk(), ok: mk(), cancel: mk() };
  const ask = createConfirm(els);
  const p1 = ask('지울까요?');
  assert.equal(els.root.hidden, false);
  assert.equal(els.text.textContent, '지울까요?');
  els.ok.click();
  assert.equal(await p1, true);
  assert.equal(els.root.hidden, true);
  const p2 = ask('또?');
  els.cancel.click();
  assert.equal(await p2, false);
  // 단추 글자를 그때만 바꾼다(§116 배속 광고)
  els.ok.textContent = '네';
  const p3 = ask('광고?', '광고 보기');
  assert.equal(els.ok.textContent, '광고 보기');
  els.ok.click();
  assert.equal(await p3, true);
  assert.equal(els.ok.textContent, '네');
});
