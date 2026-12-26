// 브라우저 검사: 실제 화면에서 주요 흐름을 눌러 본다 (Playwright, 저장소에서 python3 -m http.server 8123 실행 뒤)
// 사용: node tools/check/e2e.cjs [주소=http://localhost:8123/]
// 휴대폰 세로·컴퓨터 가로에서: 메뉴 → 플레이 → 소환 → 웨이브 → 일시정지·배속 → 강화 → 메뉴·이어하기,
// 도감·업적·기록 옮기기 창, 영어 화면(한글이 남지 않는지, 글자가 버튼 밖으로 넘치지 않는지), 맵 3개 시작.
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:8123/';
const results = [];
const check = (name, ok, info = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? `  (${info})` : ''}`);
};
const num = async (p, sel) => parseInt(((await p.textContent(sel)) || '').replace(/\D/g, ''), 10);
const hangulIn = (p) => p.evaluate(() => {
  const out = [];
  const walk = (el) => {
    if (el.hidden || getComputedStyle(el).display === 'none') return;
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && /[가-힣]/.test(n.textContent)) out.push(n.textContent.trim().slice(0, 30));
      else if (n.nodeType === 1) walk(n);
    }
  };
  walk(document.body);
  return out.filter((t) => t && !t.includes('한국어'));
});
const overflow = (p) => p.evaluate(() => [...document.querySelectorAll('#infobar .btn, .round-btn, .wave-btn, .stat, .upgrade-btn, .summon-btn, .mythic-btn, .continue-btn, .map-card, .dex-btn')]
  .filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.id || e.className));

// 글자 대비: 보이는 글자마다 글자색과 가장 가까운 불투명 배경색의 대비(WCAG). 4.5 아래인 글자를 돌려준다
const lowContrast = (p, rootSel) => p.evaluate((sel) => {
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const c = rgb(cs.backgroundColor);
      if (c.length >= 3 && (c[3] === undefined || c[3] > 0.9)) return c;
      // 그라데이션 배경은 색들의 평균으로 본다
      const stops = (cs.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(rgb).filter((x) => x[3] === undefined || x[3] > 0.5);
      if (stops.length) return [0, 1, 2].map((i) => stops.reduce((sum, x) => sum + x[i], 0) / stops.length);
    }
    return [255, 255, 255];
  };
  const bad = [];
  for (const el of document.querySelectorAll(`${sel} *`)) {
    if (!el.offsetParent || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (el.closest(':disabled')) continue; // 꺼진 버튼은 일부러 흐리게 둔다(접근성 기준에서도 예외)
    const bg = bgOf(el);
    if (!bg) continue;
    const fg = rgb(getComputedStyle(el).color);
    const op = Number(getComputedStyle(el).opacity);
    const cr = (a, b2) => { const [l1, l2] = [lum(a), lum(b2)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
    let ratio = cr(fg, bg);
    // 외곽선 글자(§104: 글자 둘레에 그림자 4개 이상)는 글자와 외곽선 색으로 본다
    const ts = getComputedStyle(el).textShadow;
    const outline = ts && ts !== 'none' ? (ts.match(/rgba?\([^)]*\)/g) || []) : [];
    if (outline.length >= 4) ratio = Math.max(ratio, cr(fg, rgb(outline[0])));
    if (ratio * op < 4.5) bad.push(`${el.textContent.trim().slice(0, 12)}(${ratio.toFixed(1)})`);
  }
  return bad;
}, rootSel);

// 첫 전투(§132)의 손가락이 가리키는 두 정령을 끌어다 놓는다
async function dragFinger(p) {
  const v = await p.evaluate(() => {
    const e = document.querySelector('.tut-finger');
    return e && !e.closest('[hidden]') ? ['--fx', '--fy', '--tx', '--ty'].map((k) => parseFloat(e.style.getPropertyValue(k))) : null;
  });
  if (!v || v.some(Number.isNaN)) return false;
  await p.mouse.move(v[0], v[1]); await p.mouse.down();
  await p.mouse.move((v[0] + v[2]) / 2, (v[1] + v[3]) / 2, { steps: 4 }); await p.mouse.move(v[2], v[3], { steps: 4 });
  await p.mouse.up();
  return true;
}
// 처음 켠 사람의 화면(자동 검사 표시를 끈다). fast: 시계를 이만큼 빠르게
async function newcomer(b, { w, h, loc, fast = 1, url = '' }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, locale: loc, hasTouch: true });
  const p = await c.newPage(); p.errs = []; p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript((k) => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    if (k === 1) return;
    const now = performance.now.bind(performance); performance.now = () => now() * k;
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((ts) => f(ts * k));
    const st = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / k, ...a);
  }, fast);
  await p.goto(BASE + url);
  return p;
}
const enterTitle = async (p) => { await p.waitForSelector('#title.ready', { timeout: 8000 }); await p.click('#btn-guest'); await p.waitForSelector('.tut-bubble', { state: 'visible', timeout: 5000 }); };

// 소리(§130): 튼 곡(되풀이하는 소리)의 길이와 효과음 수를 window.heard에 적는다
const hear = (p) => p.addInitScript(() => {
  window.heard = { tunes: [], sfx: 0 };
  const { start } = AudioBufferSourceNode.prototype;
  AudioBufferSourceNode.prototype.start = function (...a) {
    if (this.loop) window.heard.tunes.push(Math.round(this.loopEnd - this.loopStart)); else window.heard.sfx += 1;
    return start.apply(this, a);
  };
});

async function flow(b, label, viewport, locale, url) {
  const p = await b.newPage({ viewport, locale });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto(BASE + (url || '')); await p.waitForTimeout(900);
  check(`${label}: 메뉴와 플레이 버튼`, await p.isVisible('#btn-play') && await p.isVisible('#menu-hero'));
  await p.click('#btn-play'); await p.waitForTimeout(600);
  check(`${label}: 플레이 → 게임 화면`, await p.isVisible('#screen-game'));
  check(`${label}: 보통 판에는 첫 전투 안내가 없다`, !(await p.isVisible('.tut-bubble')) && await p.isVisible('#btn-speed'));
  const g0 = await num(p, '#stat-gold');
  await p.click('#btn-summon'); await p.waitForTimeout(250); await p.click('#btn-summon'); await p.waitForTimeout(600);
  check(`${label}: 소환 두 번에 골드 100 사용`, g0 - (await num(p, '#stat-gold')) === 100, `${g0}→${await num(p, '#stat-gold')}`);
  await p.click('#btn-wave'); await p.waitForTimeout(1500);
  check(`${label}: 웨이브 1 시작`, (await num(p, '#stat-wave')) >= 1);
  // 일시정지하면 일시정지 창이 뜨고(글자 읽힘), 계속하기를 누르면 닫힌다(§71)
  await p.click('#btn-pause'); await p.waitForTimeout(300);
  const pausedOpen = await p.isVisible('#pause-pop');
  const lowP = await lowContrast(p, '#pause-pop');
  await p.click('#btn-resume'); await p.waitForTimeout(200);
  check(`${label}: 일시정지 창 열고 계속하기`, pausedOpen && !(await p.isVisible('#pause-pop')));
  check(`${label}: 일시정지 창 글자가 읽힌다`, lowP.length === 0, lowP.slice(0, 3).join(', '));
  // 배속(§116): 기본 1.5x, 누르면 광고를 묻고(그동안 멈춤) 다 보면 20분 동안 3x, 그 뒤에는 눌러서 켜고 끈다
  const spd = () => p.textContent('#speed-now');
  const spd0 = await spd();
  await p.click('#btn-speed'); await p.waitForTimeout(250);
  const askText = await p.textContent('#confirm-text');
  const lowS = await lowContrast(p, '#confirm');
  await p.click('#confirm-cancel'); await p.waitForTimeout(150);
  const spdNo = await spd();
  await p.click('#btn-speed'); await p.waitForTimeout(200);
  await p.click('#confirm-ok'); await p.waitForTimeout(1300);
  const spdAd = await spd();
  const tag = await p.textContent('#speed-tag');
  await p.click('#btn-speed'); await p.waitForTimeout(120);
  const spdOff = await spd();
  await p.click('#btn-speed'); await p.waitForTimeout(120);
  const okBack = await p.evaluate(() => document.getElementById('confirm-ok').textContent);
  check(`${label}: 배속은 기본 1.5x, 아니오면 그대로, 광고를 보면 3x(20분), 눌러서 켜고 끄기`,
    spd0 === '1.5x' && spdNo === '1.5x' && /20/.test(askText) && spdAd === '3x' && /^(20:00|19:5\d)$/.test(tag) && spdOff === '1.5x' && (await spd()) === '3x' && !/광고|ad/i.test(okBack),
    [spd0, spdNo, askText, spdAd, tag, spdOff, okBack].join(' / '));
  check(`${label}: 배속 광고 창 글자가 읽힌다`, lowS.length === 0, lowS.slice(0, 3).join(', '));
  await p.waitForTimeout(6000);
  const gold = await num(p, '#stat-gold');
  if (gold >= 80) {
    await p.locator('.upgrade-btn').first().click(); await p.waitForTimeout(200);
    check(`${label}: 강화하면 Lv.1`, /Lv\.1/.test(await p.locator('.upgrade-btn').first().innerText()));
  } else check(`${label}: 골드가 모자라면 강화 버튼 꺼짐`, await p.locator('.upgrade-btn').first().isDisabled(), String(gold));
  await p.click('#btn-mythic'); await p.waitForTimeout(250);
  const lowM = await lowContrast(p, '#mythic-pick');
  check(`${label}: 신화 조합 창 글자가 읽힌다`, (await p.isVisible('#mythic-pick')) && lowM.length === 0, lowM.slice(0, 3).join(', '));
  await p.click('#btn-close-mythic'); await p.waitForTimeout(150);
  check(`${label}: 오류 없음`, errs.length === 0, errs.slice(0, 2).join(' / '));
  return p;
}

(async () => {
  const b = await chromium.launch();
  // 묶음끼리 서로 상관없어(저마다 새 창) 셋씩 나란히 돌린다. 하나씩 보려면 E2E_JOBS=1
  const parts = [
  async () => {
  const phone = await flow(b, '휴대폰', { width: 390, height: 844 }, 'ko-KR');
  // 메뉴로 나갔다가 창들 열고 닫기
  // 일시정지 → 다시 하기는 묻고, 아니오면 그대로. 로비로 나가면 이어하기가 남는다
  await phone.click('#btn-pause'); await phone.waitForTimeout(250);
  await phone.click('#btn-restart'); await phone.waitForTimeout(250);
  const askRestart = await phone.isVisible('#confirm');
  await phone.click('#confirm-cancel'); await phone.waitForTimeout(150);
  check('휴대폰: 다시 하기는 확인 창으로 묻는다', askRestart && (await phone.isVisible('#pause-pop')));
  await phone.click('#btn-menu'); await phone.waitForTimeout(500);
  check('휴대폰: 일시정지 → 로비로 나가면 이어하기 버튼', (await phone.isVisible('#screen-menu')) && (await phone.isVisible('#btn-continue')));
  await phone.close();
  },
  async () => {
  const desk = await flow(b, '컴퓨터', { width: 1280, height: 720 }, 'ko-KR');
  await desk.close();
  },
  async () => {
  // 메뉴 창들
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  await m.goto(BASE); await m.waitForTimeout(800);
  for (const [btn, sheet, close, name] of [['#btn-dex', '#dex', '#btn-close-dex', '도감'], ['#btn-ach', '#ach', '#btn-close-ach', '업적'], ['#btn-transfer', '#transfer', '#btn-close-transfer', '기록 옮기기(설정 안)'], ['#btn-shop', '#shop', '#btn-close-shop', '상점'], ['#btn-att', '#att', '#btn-close-att', '출석']]) {
    // 기록 옮기기는 설정 창 안에 있다(§78)
    if (btn === '#btn-transfer') { await m.click('#btn-settings'); await m.waitForTimeout(200); }
    await m.click(btn); await m.waitForTimeout(200);
    const open = await m.isVisible(sheet);
    const low = await lowContrast(m, sheet);
    check(`메뉴: ${name} 창 글자가 읽힌다(대비 4.5 이상)`, low.length === 0, low.slice(0, 3).join(', '));
    await m.click(close); await m.waitForTimeout(150);
    check(`메뉴: ${name} 창 열고 닫기`, open && !(await m.isVisible(sheet)));
  }
  // 로비(§71): 스크롤 없이 한 화면, 설정 창, 업적 빨간 점, 맵 카드를 넘기면 플레이 버튼이 그 맵을 가리킨다
  const noScroll = await m.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1);
  check('로비: 휴대폰에서 스크롤 없이 한 화면', noScroll);
  await m.click('#btn-settings'); await m.waitForTimeout(250);
  const lowS = await lowContrast(m, '#settings');
  check('로비: 설정 창(언어·소리) 열림, 글자가 읽힌다', (await m.isVisible('#btn-lang')) && (await m.isVisible('#set-music')) && lowS.length === 0, lowS.slice(0, 3).join(', '));
  await m.click('#set-music'); await m.waitForTimeout(100);
  const musicOff = await m.evaluate(() => document.getElementById('set-music').classList.contains('off'));
  await m.click('#set-music'); await m.waitForTimeout(100);
  await m.click('#btn-close-settings'); await m.waitForTimeout(150);
  check('로비: 설정 창 배경음 스위치·닫기', musicOff && !(await m.isVisible('#settings')));
  // §98: 받을 업적 단계가 있으면 빨간 점, 업적 창에서 받기를 누르면 보상(골드 150)이 들어오고 점이 사라진다
  await m.evaluate(() => {
    localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: {}, achievements: { firstClear: true, map_meadow: 3 }, totals: { kills: 150, golden: 0, mythicsUsed: [] } }));
  });
  await m.reload(); await m.waitForTimeout(800);
  const dotBefore = await m.isVisible('#btn-ach .new-dot');
  await m.click('#btn-ach'); await m.waitForTimeout(200);
  const claimBtns = await m.locator('#ach-list .ach-claim').count();
  await m.click('#ach-list .ach-claim'); await m.waitForTimeout(200);
  const gotMsg = await m.textContent('#ach-msg');
  const claimed = await m.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return { k: s.achievements.kills, coins: s.shop.coins }; });
  await m.click('#btn-close-ach'); await m.waitForTimeout(100);
  await m.reload(); await m.waitForTimeout(800);
  check('로비: 받을 업적이 있으면 빨간 점, 받기를 누르면 보상이 들어오고 점이 사라진다', dotBefore && claimBtns === 1 && /받았어요/.test(gotMsg) && claimed.k === 1 && claimed.coins === 150 && !(await m.isVisible('#btn-ach .new-dot')), JSON.stringify({ dotBefore, claimBtns, gotMsg, claimed }));
  // §102 출석: 받을 게 있으면 빨간 점, 받기를 누르면 골드이 들어오고 누적이 늘고 점이 사라진다. 영어 화면에도 한글이 없다
  for (const loc of ['ko-KR', 'en-US']) {
    const ap = await b.newPage({ viewport: { width: 360, height: 600 }, locale: loc, isMobile: true, hasTouch: true });
    const aerr = [];
    ap.on('pageerror', (e) => aerr.push(e.message));
    await ap.goto(BASE);
    await ap.evaluate(() => localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: {}, shop: { coins: 100 }, att: { last: '2026-01-01', total: 6 } })));
    await ap.reload(); await ap.waitForTimeout(800);
    const attDot = await ap.isVisible('#btn-att .rail-dot');
    await ap.click('#btn-att'); await ap.waitForTimeout(250);
    const cells = await ap.locator('#att-grid .att-cell').count();
    const nowIdx = await ap.evaluate(() => [...document.querySelectorAll('#att-grid .att-cell')].findIndex((c) => c.classList.contains('now')));
    await ap.click('#btn-att-claim'); await ap.waitForTimeout(300);
    const after = await ap.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return { total: s.att.total, coins: s.shop.coins, beasts: ['phoenix', 'gumiho', 'cheonma', 'haetae', 'girin'].reduce((a, id) => a + (s.collection[id] ?? 0), 0) }; });
    const lowAt = await lowContrast(ap, '#att');
    const hanAt = loc === 'en-US' ? await hangulIn(ap) : [];
    const disabled = await ap.isDisabled('#btn-att-claim');
    await ap.click('#btn-close-att'); await ap.waitForTimeout(150);
    const dotAfter = await ap.isVisible('#btn-att .rail-dot');
    // 7일째(누적 7일): 신수 카드 1 + 골드 150, 누적 보너스 골드 200
    check(`출석 ${loc}: 빨간 점, 7칸 중 7일째, 받으면 신수 카드·골드 525·점 사라짐, 글자가 읽힌다`, attDot && cells === 7 && nowIdx === 6 && after.total === 7 && after.coins === 625 && after.beasts === 1 && disabled && !dotAfter && lowAt.length === 0 && hanAt.length === 0 && aerr.length === 0, JSON.stringify({ attDot, cells, nowIdx, after, disabled, dotAfter, lowAt: lowAt.slice(0, 2), hanAt: hanAt.slice(0, 2), aerr }));
    // §103 광고: 출석 받은 뒤 '광고 보고 한 번 더' → 7일째 보상(신수 카드 1 + 골드 150)을 한 번 더, 단추는 사라진다
    await ap.click('#btn-att'); await ap.waitForTimeout(250);
    const attAd = await ap.isVisible('#btn-att-ad');
    const lowAd = await lowContrast(ap, '#btn-att-ad');
    await ap.click('#btn-att-ad');
    await ap.waitForSelector('#ad-test', { state: 'detached', timeout: 5000 }).catch(() => {});
    await ap.waitForTimeout(300);
    const adAfter = await ap.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return { coins: s.shop.coins, beasts: ['phoenix', 'gumiho', 'cheonma', 'haetae', 'girin'].reduce((a, id) => a + (s.collection[id] ?? 0), 0) }; });
    const attAdGone = await ap.isHidden('#btn-att-ad');
    await ap.click('#btn-close-att'); await ap.waitForTimeout(150);
    check(`광고 ${loc}: 출석 한 번 더 받기 → 신수 카드·골드 225 더, 단추 사라짐`, attAd && adAfter.coins === 850 && adAfter.beasts === 2 && attAdGone && lowAd.length === 0, JSON.stringify({ attAd, adAfter, attAdGone, lowAd }));
    // §128 광고 보고 오늘의 상점 새로고침: 선물 말고 5칸이 바뀌고, 골드는 그대로, 남은 횟수 5 → 4
    await ap.click('#btn-shop'); await ap.waitForTimeout(250);
    const dealNames = () => ap.evaluate(() => [...document.querySelectorAll('.shop-item[data-kind="deal"] b')].map((e) => e.textContent));
    const dealsWere = await dealNames();
    const lowShop = await lowContrast(ap, '#btn-shop-roll');
    await ap.click('.shop-item[data-kind="deal"][data-id="0"]'); await ap.waitForTimeout(150);
    await ap.click('#btn-shop-roll');
    await ap.waitForSelector('#ad-test', { state: 'detached', timeout: 5000 }).catch(() => {});
    await ap.waitForTimeout(300);
    const shopAfter = await ap.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return { coins: s.shop.coins, deal: s.deal }; });
    const shopText = await ap.textContent('.shop-banner.roll small');
    const dealsNow = await dealNames();
    const dealsNew = [1, 2, 3, 4].every((i) => dealsNow[i] !== dealsWere[i]) && await ap.locator('.shop-item[data-kind="deal"].sold, .shop-item[data-kind="deal"] .sold').count() === 1;
    const hanShop = loc === 'en-US' ? await hangulIn(ap) : [];
    check(`광고 ${loc}: 오늘의 상점 새로고침 → 카드 4칸이 바뀜, 받은 선물은 그대로, 남은 횟수 4, 글자가 읽힌다, 오류 없음`, shopAfter.coins === 925 && shopAfter.deal.roll === 1 && shopAfter.deal.got === 1 && dealsNew && /4/.test(shopText) && lowShop.length === 0 && hanShop.length === 0 && aerr.length === 0, JSON.stringify({ shopAfter, dealsWere, dealsNow, shopText, lowShop, hanShop, aerr }));
    await ap.close();
  }
  const playBefore = await m.textContent('#btn-play');
  await m.click('#btn-maps'); await m.waitForTimeout(300);
  await m.evaluate(() => { const l = document.getElementById('map-list'); const c = l.querySelector('.map-slide[data-map="meadow"]'); l.scrollLeft = c.offsetLeft - (l.clientWidth - c.offsetWidth) / 2; });
  await m.waitForTimeout(400);
  const playAfter = await m.textContent('#btn-play');
  const pickAfter = await m.textContent('#btn-maps');
  const pageShift = await m.evaluate(() => scrollX || document.scrollingElement.scrollLeft);
  await m.click('#btn-map-ok'); await m.waitForTimeout(200);
  check('로비: 맵 고르기 창에서 카드를 넘기면 맵 줄·플레이 버튼이 그 맵으로, 화면은 안 밀림', playBefore !== playAfter && /돌산/.test(playAfter) && /돌산/.test(pickAfter) && !pageShift && !(await m.isVisible('#map-pop')), `${playBefore} → ${playAfter} / ${pageShift}`);
  // §93 무대형 로비: 무한 도전 아이콘(깬 맵), 대표 신수 고르기는 저장된다, 업적 보상 숫자
  const endlessOn = await m.isEnabled('#btn-endless');
  await m.click('#lead-name'); await m.waitForTimeout(250);
  const opts = await m.locator('.lead-opt').count();
  await m.click('.lead-opt >> nth=0'); await m.waitForTimeout(200);
  const leadSaved = await m.evaluate(() => localStorage.getItem('td-hero-lead'));
  await m.reload(); await m.waitForTimeout(800);
  const leadShown = await m.textContent('#lead-name');
  check('무대형 로비: 무한 도전 열림·대표 신수 5마리 중 고르면 다시 열어도 그대로', endlessOn && opts === 5 && leadSaved === 'phoenix' && /불사조/.test(leadShown), JSON.stringify({ endlessOn, opts, leadSaved, leadShown }));
  const rail = await m.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    const d = r('daily-banner'); const e = r('btn-endless'); const a = r('btn-quest'); const l = r('btn-lead'); const pick = r('btn-maps'); const play = r('btn-play'); const tabs = document.getElementById('tabs').getBoundingClientRect();
    const time = document.querySelector('#daily-banner .rail-time')?.textContent ?? '';
    return { big: [d, e, a, l].every((x) => x.width >= 44 && x.height >= 44), order: pick.bottom <= play.top && play.bottom <= tabs.top + 1, time };
  });
  check('무대형 로비: 옆 아이콘 손가락 크기·맵 줄→플레이→탭 순서·남은 시간 글자', rail.big && rail.order && /^\d\d:\d\d:\d\d$/.test(rail.time), JSON.stringify(rail));
  await m.close();
  },
  async () => {
  // 점검 고침(§73): 무한 모드 딱지는 손가락 크기, 다음 웨이브 보너스 글씨는 12px·대비 4.5 이상, 태블릿 로비는 위가 비지 않는다
  for (const [name, vp] of [['휴대폰', { width: 390, height: 844 }], ['태블릿', { width: 820, height: 1180 }]]) {
    const q = await b.newPage({ viewport: vp, locale: 'ko-KR', hasTouch: true });
    await q.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3, endlessBest: 12 } }, collection: {}, achievements: {}, totals: { kills: 0, golden: 0, mythicsUsed: [] } }));
    });
    await q.goto(BASE); await q.waitForTimeout(800);
    const look = await q.evaluate(() => {
      const e = document.querySelector('#btn-endless').getBoundingClientRect();
      const top = document.querySelector('.lobby-top').getBoundingClientRect().bottom;
      const hero = document.getElementById('menu-hero').getBoundingClientRect();
      return { endlessH: e.height, endlessW: e.width, gap: hero.top - top, heroW: hero.width, scroll: document.documentElement.scrollHeight > innerHeight + 1 };
    });
    check(`${name} 로비: 무한 모드 딱지가 손가락 크기(44px 이상)`, look.endlessH >= 44 && look.endlessW >= 44, `${look.endlessW | 0}x${look.endlessH | 0}`);
    check(`${name} 로비: 그림 위가 비지 않고 스크롤 없음`, look.gap < 90 && !look.scroll, `빈 곳 ${look.gap | 0}px`);
    await q.click('#btn-play'); await q.waitForTimeout(700);
    const bonus = await q.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.wave-bonus')).fontSize));
    const lowW = await lowContrast(q, '#btn-wave');
    check(`${name} 전투: 다음 웨이브 보너스 글씨 12px 이상·읽힘`, bonus >= 12 && lowW.length === 0, `${bonus}px ${lowW.join(', ')}`);
    await q.close();
  }
  },
  async () => {
  // 영어 화면: 한글이 남지 않는지, 글자가 넘치지 않는지 (휴대폰 세로·가로)
  for (const [name, vp] of [['세로', { width: 375, height: 667 }], ['가로', { width: 844, height: 390 }]]) {
    const e = await b.newPage({ viewport: vp, locale: 'en-US' });
    await e.addInitScript(() => localStorage.setItem('td-tutorial', 'done'));
    await e.goto(BASE); await e.waitForTimeout(800);
    let h = await hangulIn(e);
    check(`영어 ${name}: 메뉴에 한글 없음`, h.length === 0, h.slice(0, 3).join(', '));
    await e.click('#btn-play'); await e.waitForTimeout(500);
    for (let i = 0; i < 4; i++) { await e.click('#btn-summon'); await e.waitForTimeout(120); }
    await e.click('#btn-wave'); await e.waitForTimeout(2500);
    h = await hangulIn(e);
    check(`영어 ${name}: 게임 화면에 한글 없음`, h.length === 0, h.slice(0, 3).join(', '));
    const ov = await overflow(e);
    check(`영어 ${name}: 버튼 글자 넘침 없음`, ov.length === 0, ov.join(', '));
    await e.close();
  }
  },
  async () => {
  // 맵 3개(세로 민화 맵): 잠금을 풀어 두고 각각 시작·소환, 한지 테마가 켜진다
  const pm = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  // 앞 판이 이어하기로 남으면 브라우저 확인창이 아니라 게임 안 확인 창이 뜬다(§71)
  let nativeDialogs = 0;
  pm.on('dialog', (d) => { nativeDialogs++; d.accept(); });
  await pm.addInitScript(() => {
    localStorage.setItem('td-tutorial', 'done');
    localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 3, records: {}, collection: {}, achievements: {}, totals: { kills: 0, golden: 0, mythicsUsed: [] } }));
  });
  for (const id of ['meadow', 'forest', 'canyon']) {
    await pm.goto(BASE); await pm.waitForTimeout(700);
    const card = pm.locator('.map-card').nth(['meadow', 'forest', 'canyon'].indexOf(id));
    await pm.click('#btn-maps'); await pm.waitForTimeout(250);
    await card.click(); await pm.waitForTimeout(400);
    if (id === 'forest') {
      const asked = await pm.isVisible('#confirm');
      const lowC = await lowContrast(pm, '#confirm');
      await pm.click('#confirm-cancel'); await pm.waitForTimeout(200);
      check('이어할 판이 있으면 게임 안 확인 창이 뜨고 글자가 읽힌다', asked && lowC.length === 0, lowC.slice(0, 3).join(', '));
      check('확인 창에서 아니오 → 메뉴에 그대로', !(await pm.isVisible('#confirm')) && (await pm.isVisible('#screen-menu')) && !(await pm.isVisible('#screen-game')));
      await card.click(); await pm.waitForTimeout(300);
    }
    if (await pm.isVisible('#confirm')) { await pm.click('#confirm-ok'); await pm.waitForTimeout(400); }
    await pm.click('#btn-summon'); await pm.waitForTimeout(200);
    const themed = await pm.evaluate(() => document.body.classList.contains('theme-minhwa'));
    check(`맵 ${id}: 시작·소환·한지 테마`, (await pm.isVisible('#screen-game')) && (await num(pm, '#stat-gold')) === 200 && themed);
  }
  // 결과 창(§117·§118): 이긴 판이 끝나면 획득 골드·광고 2배·내 레벨(레벨 업 보상까지)·피해량 순위 5줄이 스크롤 없이 한 화면에 다 들어온다
  for (const [w, h, loc] of [[390, 844, 'ko-KR'], [360, 640, 'ko-KR'], [360, 560, 'en-US']]) {
    const wp = await b.newPage({ viewport: { width: w, height: h }, locale: loc });
    const werr = []; wp.on('pageerror', (e) => werr.push(e.message));
    // 다 깬 판은 원래 저장되지 않아서, 검사에서만 마지막 웨이브까지 되살릴 수 있게 한다
    await wp.route('**/snapshot.js*', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace('0, lastWave - 1', '0, lastWave') }); });
    await wp.goto(BASE);
    await wp.evaluate(async () => {
      const { createGame } = await import('./js/core/game.js');
      const { withLayout } = await import('./js/core/layouts.js');
      const { MAPS } = await import('./js/data/maps.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(withLayout(MAPS[0], 0));
      Object.assign(g, { waveNumber: 40, clearedWave: 40, lives: 15 });
      Object.assign(g.stats, { damage: { cheonma: 1041000, haetae: 524000, eagle: 158000, elephant: 119000, squirrel: 43000, snake: 900 }, kills: { cheonma: 283, haetae: 31, eagle: 166, elephant: 120, squirrel: 24 } });
      g.counters.kills = 624;
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
      // 1300 + 100 = 5레벨 0칸: 골드·열쇠·다이아 보상이 다 나오는 가장 긴 경우
      localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, xp: 1300, name: '가나다라마바사아자차', keys: { n: 10, t: Date.now(), day: null, ad: 0 }, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await wp.reload(); await wp.waitForTimeout(700);
    await wp.click('#btn-continue', { timeout: 4000 }).catch(() => {});
    await wp.waitForSelector('#result:not([hidden])', { timeout: 15000 }).catch(() => {});
    await wp.waitForTimeout(500);
    const fit = await wp.evaluate(() => {
      const sc = document.querySelector('.result-scroll');
      const out = [...document.querySelectorAll('#result .rs-row, #result .gold-line, #result-level, #result .rl-row > *, #result .rl-reward, #btn-ad-double, #result .btn, #result h2')].filter((n) => { const r = n.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth; }).length;
      return { rows: document.querySelectorAll('#result .rs-row').length, gold: !!document.querySelector('.gold-line'), ad: !!document.getElementById('btn-ad-double'), scroll: sc.scrollHeight - sc.clientHeight, out, extra: document.querySelectorAll('#result .rs-chip, #result .ach-got, #result .trait-chip, #result .rw-card').length };
    });
    const lowR = await lowContrast(wp, '#result');
    const hanR = loc === 'en-US' ? await hangulIn(wp) : [];
    check(`결과 창 ${w}x${h}: 골드·광고·피해량 5줄이 한 화면에, 글자가 읽힌다`, fit.rows === 5 && fit.gold && fit.ad && fit.scroll <= 1 && !fit.out && !fit.extra && !lowR.length && !hanR.length && !werr.length, JSON.stringify([fit, lowR.slice(0, 3), hanR.slice(0, 3), werr.slice(0, 2)]));
    const lv = await wp.evaluate(() => { const r = document.querySelector('.rl-row'); return { text: r?.textContent ?? '', reward: document.querySelector('.rl-reward')?.textContent ?? '', icons: document.querySelectorAll('.rl-reward .px-icon').length, over: r ? r.scrollWidth - r.clientWidth : 99, save: JSON.parse(localStorage.getItem('td-save-v1')) }; });
    check(`내 레벨 ${w}x${h}: 한 판에 경험치 100, 5레벨이 되고 골드·열쇠·다이아를 받는다`, /Lv\.5/.test(lv.text) && /\+100/.test(lv.text) && lv.over <= 0 && lv.icons === 3 && lv.save.xp === 1400 && lv.save.dia === 20 && lv.save.keys.n === 15, JSON.stringify([lv.text, lv.reward, lv.icons, lv.over, lv.save.xp, lv.save.dia, lv.save.keys]));
    await wp.click('#btn-result-menu'); await wp.waitForTimeout(500);
    const bar = await wp.evaluate(() => { const n = document.getElementById('nm-text'); const x = document.getElementById('my-xp').getBoundingClientRect(); const nm = document.getElementById('btn-name').getBoundingClientRect(); return { text: document.getElementById('my-xp').textContent, cut: n.scrollWidth - n.clientWidth, gap: Math.round(x.left - nm.right), right: Math.round(innerWidth - x.right), name: n.textContent }; });
    const lowB = await lowContrast(wp, '#my-xp');
    check(`내 레벨 ${w}x${h}: 로비에 레벨·경험치 막대, 10글자 닉네임이 안 잘린다`, /Lv\.5/.test(bar.text) && /0 \/ 600/.test(bar.text) && bar.cut <= 0 && bar.gap >= 4 && bar.right >= 4 && !lowB.length, JSON.stringify([bar, lowB.slice(0, 2)]));
    await wp.close();
  }
  check('브라우저 확인창(confirm)이 한 번도 뜨지 않는다', nativeDialogs === 0, String(nativeDialogs));
  // 신화를 만들 수 있을 때(ready) 신화 버튼이 눈에 띄게 달라져야 한다(한지 화풍 규칙이 덮어써 사라졌던 문제, §70)
  const readyLook = await pm.evaluate(() => {
    const b = document.getElementById('btn-mythic');
    const look = () => { const cs = getComputedStyle(b); return { bg: cs.backgroundImage + cs.backgroundColor, color: cs.color, anim: cs.animationName, shadow: cs.boxShadow }; };
    b.classList.remove('ready'); const off = look();
    b.classList.add('ready'); const on = look();
    b.classList.remove('ready');
    return { off, on };
  });
  check('신화 준비 표시: 한지 화풍에서도 바탕이 바뀌고 반짝인다', readyLook.on.bg !== readyLook.off.bg && readyLook.on.anim !== 'none');
  await pm.close();
  },
  async () => {
  // 동물 특성 고르기(§76): 고르는 중인 판을 이어하면 창이 뜨고, 고르면 닫히며 강화 칸에 특성 딱지가 붙는다
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const tp = await b.newPage({ viewport: { width: 390, height: 844 }, locale: loc });
    const terr = [];
    tp.on('pageerror', (e) => terr.push(e.message));
    await tp.addInitScript(() => localStorage.setItem('td-tutorial', 'done'));
    await tp.goto(BASE); await tp.waitForTimeout(500);
    await tp.evaluate(async () => {
      const { createGame, addTower } = await import('./js/core/game.js');
      const { withLayout } = await import('./js/core/layouts.js');
      const { MAPS } = await import('./js/data/maps.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(withLayout(MAPS[0], 0));
      for (let row = 0; row < g.map.rows && !g.towers.length; row++) for (let col = 0; col < g.map.cols && !g.towers.length; col++) addTower(g, 'squirrel', col, row, 3);
      g.traitChoice = 'squirrel';
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await tp.goto(BASE); await tp.waitForTimeout(700);
    await tp.click('#btn-continue'); await tp.waitForTimeout(600);
    const shown = await tp.isVisible('#trait-pick') && (await tp.locator('#trait-list .card').count()) === 2;
    const lowT = await lowContrast(tp, '#trait-pick');
    const han = loc === 'en-US' ? await hangulIn(tp) : [];
    check(`특성 ${label}: 각성하면 고르기 창(2장)·글자가 읽힌다`, shown && lowT.length === 0 && han.length === 0, [...lowT, ...han].slice(0, 3).join(', '));
    await tp.locator('#trait-list .card').first().click(); await tp.waitForTimeout(300);
    const badge = (await tp.locator('.upgrade-btn .up-trait').count()) === 0;
    check(`특성 ${label}: 고르면 창이 닫히고 강화 칸엔 특성 딱지 없음(§97)`, !(await tp.isVisible('#trait-pick')) && badge && terr.length === 0, terr.slice(0, 2).join(' / '));
    await tp.close();
  }
  },
  async () => {
  // 특성을 더 잘 보이게(§80): 특성을 고른 판이 끝나면 결과 창에 '이번 판 특성', 도감에 동물마다 특성 두 개
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const rp2 = await b.newPage({ viewport: { width: 390, height: 844 }, locale: loc });
    const rerr = [];
    rp2.on('pageerror', (e) => rerr.push(e.message));
    await rp2.addInitScript(() => localStorage.setItem('td-tutorial', 'done'));
    await rp2.goto(BASE); await rp2.waitForTimeout(500);
    await rp2.evaluate(async () => {
      const { createGame } = await import('./js/core/game.js');
      const { withLayout } = await import('./js/core/layouts.js');
      const { MAPS } = await import('./js/data/maps.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(withLayout(MAPS[0], 0));
      g.lives = 1;
      g.traits = { squirrel: 'b', penguin: 'a' };
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await rp2.goto(BASE); await rp2.waitForTimeout(700);
    await rp2.click('#btn-continue'); await rp2.waitForTimeout(500);
    await rp2.click('#btn-wave');
    // 졌을 때 이어하기 창(§103): 글자가 읽히고, 광고 보면 생명 5로 이어진다. 두 번째로 지면 바로 결과
    await rp2.waitForSelector('#continue-pop:not([hidden])', { timeout: 40000 }).catch(() => {});
    const contShown = await rp2.isVisible('#continue-pop');
    const lowC = await lowContrast(rp2, '#continue-pop');
    const hanC = loc === 'en-US' ? await hangulIn(rp2) : [];
    await rp2.click('#btn-ad-continue').catch(() => {});
    await rp2.waitForTimeout(150);
    const adShown = await rp2.isVisible('#ad-test');
    await rp2.waitForSelector('#ad-test', { state: 'detached', timeout: 5000 }).catch(() => {});
    // 숫자는 다음 화면을 그릴 때 바뀌므로 잠깐 기다린다 (안 바뀌면 그대로 실패한다)
    await rp2.waitForFunction(() => parseInt(document.getElementById('stat-lives').textContent.replace(/\D/g, ''), 10) > 0, null, { timeout: 2000 }).catch(() => {});
    const livesAfter = await num(rp2, '#stat-lives');
    check(`이어하기 ${label}: 지면 창이 뜨고, 광고 뒤 생명이 다시 생긴다, 글자가 읽힌다`, contShown && adShown && livesAfter > 0 && livesAfter <= 5 && lowC.length === 0 && hanC.length === 0, [contShown, adShown, livesAfter, ...lowC, ...hanC].slice(0, 4).join(', '));
    await rp2.waitForSelector('#result:not([hidden])', { timeout: 60000 }).catch(() => {});
    await rp2.waitForTimeout(400);
    check(`이어하기 ${label}: 두 번째로 지면 창 없이 결과`, await rp2.isHidden('#continue-pop') && await rp2.isVisible('#result'));
    const qDay = await rp2.evaluate(() => [JSON.parse(localStorage.getItem('td-save-v1')).quest?.day?.key, new Date().toLocaleDateString('sv-SE')]);
    check(`오늘의 임무 ${label}: 판이 끝나면 오늘 임무 기록이 생긴다`, qDay[0] === qDay[1], JSON.stringify(qDay));
    await rp2.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); s.collection = { ...s.collection, squirrel: 9 }; s.dex = { ...(s.dex || {}), squirrel: 0 }; s.shop = { ...s.shop, coins: 100 }; localStorage.setItem('td-save-v1', JSON.stringify(s)); });
    await rp2.goto(BASE); await rp2.waitForTimeout(600);
    await rp2.click('#btn-dex'); await rp2.waitForTimeout(400);
    const cardsN = await rp2.locator('#dex-list .dex-card').count();
    await rp2.click('#dex-list .dex-card[data-id="squirrel"]'); await rp2.waitForTimeout(300);
    const traitsN = await rp2.locator('#dex-detail .dex-trait').count();
    const stages = await rp2.locator('#dex-detail .dd-stage').count();
    const lowD = await lowContrast(rp2, '#dex');
    const hanD = loc === 'en-US' ? await hangulIn(rp2) : [];
    check(`도감 ${label}: 정령 5칸, 누르면 자세히(4단계 모습·특성 두 개·신수), 글자가 읽힌다`, cardsN === 5 && traitsN === 2 && stages === 7 && lowD.length === 0 && hanD.length === 0 && rerr.length === 0, [cardsN, traitsN, stages, ...lowD, ...hanD, ...rerr].slice(0, 3).join(', '));
    // §99 카드+골드으로 레벨 업
    const upOk = await rp2.locator('#dex-list .dex-card[data-id="squirrel"] .dex-up').count();
    await rp2.click('#dex-detail .dd-levelup'); await rp2.waitForTimeout(300);
    const after = await rp2.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return { lv: s.dex.squirrel, cards: s.collection.squirrel, coins: s.shop.coins }; });
    check(`도감 ${label}: 카드 2장+골드 10으로 레벨 업`, upOk === 1 && after.lv === 1 && after.cards === 7 && after.coins === 90, JSON.stringify({ upOk, ...after }));
    // §98 요괴 탭과 업적 갈래
    await rp2.click('.dd-back'); await rp2.click('#dex-tabs [data-tab="yokai"]'); await rp2.waitForTimeout(250);
    const yokaiN = await rp2.locator('#dex-list .dex-card').count();
    await rp2.click('#dex-list .dex-card >> nth=0'); await rp2.waitForTimeout(250);
    const lowY = await lowContrast(rp2, '#dex');
    await rp2.click('#btn-close-dex'); await rp2.waitForTimeout(150);
    await rp2.click('#btn-ach'); await rp2.waitForTimeout(250);
    const achTabs = await rp2.locator('#ach-tabs .shop-tab').count();
    let achRows = 0;
    const lowA = [];
    for (const tab of ['battle', 'collect', 'challenge']) {
      await rp2.click(`#ach-tabs [data-tab="${tab}"]`); await rp2.waitForTimeout(150);
      achRows += await rp2.locator('#ach-list .ach-row').count();
      lowA.push(...await lowContrast(rp2, '#ach'));
    }
    const hanA = loc === 'en-US' ? await hangulIn(rp2) : [];
    check(`도감·업적 ${label}: 요괴 22칸, 업적 갈래 3개에 40줄, 글자가 읽힌다`, yokaiN === 22 && achTabs === 3 && achRows === 40 && lowY.length === 0 && lowA.length === 0 && hanA.length === 0 && rerr.length === 0, [yokaiN, achRows, ...lowY, ...lowA, ...hanA, ...rerr].slice(0, 4).join(', '));
    await rp2.close();
  }
  },
  async () => {
  // 휴대폰을 가로로 돌리면 세로로 돌려 달라는 안내가 화면을 덮는다(§77). 세로에서는 보이지 않는다
  for (const [vp, want, name] of [[{ width: 844, height: 390 }, true, '가로'], [{ width: 390, height: 844 }, false, '세로']]) {
    const rp = await b.newPage({ viewport: vp, hasTouch: true, isMobile: true, locale: 'ko-KR' });
    await rp.goto(BASE); await rp.waitForTimeout(500);
    const shown = await rp.isVisible('#rotate');
    check(`휴대폰 ${name}: 돌려 달라는 안내 ${want ? '보임' : '안 보임'}`, shown === want);
    await rp.close();
  }
  },
  async () => {
  // 상점(§78): 골드으로 사면 줄고, 탭마다 글자가 읽히며, 영어 화면에 한글이 없다. 판 도움은 다음 판 시작에 쓰인다
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const sp = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const serr = [];
    sp.on('pageerror', (e) => serr.push(e.message));
    await sp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: {}, collection: {}, achievements: {}, totals: { kills: 0, golden: 0, mythicsUsed: [] }, shop: { coins: 500 } }));
    });
    await sp.goto(BASE); await sp.waitForTimeout(600);
    await sp.click('#btn-shop'); await sp.waitForTimeout(250);
    const bad = [];
    for (const tab of ['best', 'dia', 'cards', 'style']) {
      await sp.click(`.shop-tab[data-tab="${tab}"]`); await sp.waitForTimeout(120);
      bad.push(...(await lowContrast(sp, '#shop')), ...(loc === 'en-US' ? await hangulIn(sp) : []));
      bad.push(...(await sp.evaluate(() => [...document.querySelectorAll('#shop .shop-item, #shop .shop-banner')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.dataset.id))));
    }
    check(`상점 ${label}: 네 탭(추천·다이아·카드·꾸미기) 글자가 읽히고 넘치지 않는다`, bad.length === 0, bad.slice(0, 3).join(', '));
    await sp.click('#shop-tabs [data-tab="cards"]'); await sp.click('.shop-item[data-kind="card"][data-id="eagle"]'); await sp.waitForTimeout(120);
    await sp.click('.shop-item[data-kind="boost"][data-id="gold"]'); await sp.waitForTimeout(120);
    const coins = await sp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')).shop.coins);
    check(`상점 ${label}: 카드(60)·판 도움(40)을 사면 골드가 줄어든다`, coins === 400, String(coins));
    await sp.click('#btn-close-shop'); await sp.waitForTimeout(150);
    check(`상점 ${label}: 로비 골드 배지도 바뀐다`, (await num(sp, '#badge-coins')) === 400);
    await sp.click('#btn-play'); await sp.waitForTimeout(500);
    if (await sp.isVisible('#confirm')) { await sp.click('#confirm-ok'); await sp.waitForTimeout(400); }
    const gold = await num(sp, '#stat-gold');
    check(`상점 ${label}: 두둑한 주머니로 다음 판 시작 골드 +50 (250→300)`, gold === 300 && serr.length === 0, `${gold} ${serr.slice(0, 1)}`);
    await sp.close();
  }
  },
  async () => {
  // 열쇠·다이아·닉네임(§107): 판마다 열쇠 5개, 모자라면 열쇠 창(광고 +10·💎30 가득), 다이아 탭, 닉네임, 큰 숫자가 잘리지 않는다
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const kp = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const kerr = [];
    kp.on('pageerror', (e) => kerr.push(e.message));
    await kp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: {}, collection: {}, shop: { coins: 100 }, dia: 40, keys: { n: 3, t: Date.now() }, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await kp.goto(BASE); await kp.waitForTimeout(700);
    const sv = () => kp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    const keyTop = await kp.textContent('#badge-keys');
    await kp.click('#btn-play'); await kp.waitForTimeout(300);
    const shortPop = await kp.isVisible('#key-pop');
    const stillMenu = await kp.isVisible('#screen-menu') && !(await kp.isVisible('#screen-game'));
    const lowKey = await lowContrast(kp, '#key-pop');
    const hanKey = loc === 'en-US' ? await hangulIn(kp) : [];
    await kp.click('#btn-key-ad'); await kp.waitForTimeout(1500);
    const afterAd = (await sv()).keys;
    const adText = await kp.textContent('#btn-key-ad');
    await kp.click('#btn-key-fill'); await kp.waitForTimeout(300);
    const afterFill = await sv();
    check(`열쇠 ${label}: 3개면 시작 안 되고 열쇠 창 → 광고 +10(남은 2번) → 💎30으로 가득, 글자가 읽힌다`,
      /3\/50/.test(keyTop) && shortPop && stillMenu && afterAd.n === 13 && afterAd.ad === 1 && /2/.test(adText) && afterFill.keys.n === 50 && afterFill.dia === 10 && lowKey.length === 0 && hanKey.length === 0,
      JSON.stringify({ keyTop, shortPop, stillMenu, afterAd, adText, k: afterFill.keys, dia: afterFill.dia, lowKey, hanKey }));
    await kp.click('#btn-key-wait'); await kp.waitForTimeout(150);
    // 다이아·골드 +는 상점 다이아 탭: 💎10 → 골드 500, 결제 묶음은 앱에서만
    await kp.click('#badge-coins'); await kp.waitForTimeout(250);
    const diaTab = await kp.getAttribute('.shop-tab[data-tab="dia"]', 'aria-selected');
    await kp.click('.shop-item[data-kind="diacoins"]'); await kp.waitForTimeout(150);
    const afterCoins = await sv();
    await kp.click('.shop-item[data-kind="diapack"]'); await kp.waitForTimeout(150);
    const packMsg = await kp.textContent('#shop-msg');
    await kp.click('.shop-item[data-kind="diabox"]'); await kp.waitForTimeout(150);
    const poorMsg = await kp.textContent('#shop-msg');
    check(`다이아 ${label}: 골드 + → 다이아 탭, 💎10으로 골드 500, 결제는 앱 안내, 모자라면 안내`,
      diaTab === 'true' && afterCoins.dia === 0 && afterCoins.shop.coins === 600 && packMsg.length > 0 && poorMsg.length > 0 && packMsg !== poorMsg,
      JSON.stringify({ diaTab, dia: afterCoins.dia, coins: afterCoins.shop.coins, packMsg, poorMsg }));
    await kp.click('#btn-close-shop'); await kp.waitForTimeout(150);
    // 닉네임
    await kp.click('#btn-name'); await kp.waitForTimeout(200);
    const lowName = await lowContrast(kp, '#name-pop');
    await kp.fill('#name-input', '  꼬미대장  ');
    await kp.click('#btn-name-ok'); await kp.waitForTimeout(200);
    const nm = await kp.textContent('#nm-text');
    check(`닉네임 ${label}: 정하면 위에 보이고 저장된다`, nm === '꼬미대장' && (await sv()).name === '꼬미대장' && lowName.length === 0, JSON.stringify({ nm, lowName }));
    // 판 시작하면 열쇠 5개
    await kp.click('#btn-play'); await kp.waitForTimeout(500);
    const started = await kp.isVisible('#screen-game');
    const k2 = (await sv()).keys.n;
    check(`열쇠 ${label}: 판을 시작하면 5개 줄어든다(50→45), 오류 없음`, started && k2 === 45 && kerr.length === 0, JSON.stringify({ started, k2, kerr: kerr.slice(0, 2) }));
    await kp.close();
  }
  },
  async () => {
  // 위 자원 막대: 좁은 폰(320)에서 큰 숫자·긴 닉네임도 칸 안에 들어간다
  {
    const np = await b.newPage({ viewport: { width: 320, height: 640 }, locale: 'ko-KR' });
    await np.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: {}, collection: {}, shop: { coins: 9876543 }, dia: 125000, name: '쪼꼬미신수단장님입니다', keys: { n: 12, t: Date.now() }, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await np.goto(BASE); await np.waitForTimeout(800);
    const fit = await np.evaluate(() => {
      const out = [];
      for (const n of document.querySelectorAll('.lobby-top .res-n')) if (n.scrollWidth > n.clientWidth + 1) out.push(n.textContent);
      const top = document.querySelector('.lobby-top').getBoundingClientRect();
      for (const e of document.querySelectorAll('.lobby-top .res, .lobby-top .nm')) { const r = e.getBoundingClientRect(); if (r.right > top.right + 1 || r.left < top.left - 1) out.push(e.id || 'nm'); }
      return { out, dia: document.querySelector('#badge-dia').textContent, coins: document.querySelector('#badge-coins').textContent };
    });
    check('위 자원 막대(320): 125K·9.88M처럼 줄여 쓰고 칸 밖으로 넘치지 않는다', fit.out.length === 0 && /125K/.test(fit.dia) && /9\.88M/.test(fit.coins), JSON.stringify(fit));
    await np.close();
  }
  },
  async () => {
  // 업적 40줄·칭호(§109): 세 갈래 합쳐 40줄, 마지막 단계(V)를 받으면 💎와 칭호, 칭호를 달면 닉네임 위에 보인다
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const tp = await b.newPage({ viewport: { width: 320, height: 640 }, locale: loc });
    const terr = [];
    tp.on('pageerror', (e) => terr.push(e.message));
    await tp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 2 } }, collection: {}, name: 'WWWWWWWWWW', achievements: { kills: 4 }, totals: { kills: 60000, summons: 150, made: { gumiho: 3 } }, att: { last: new Date().toLocaleDateString('sv-SE'), total: 8 } }));
    });
    await tp.goto(BASE); await tp.waitForTimeout(800);
    const sv = () => tp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    await tp.click('#btn-ach'); await tp.waitForTimeout(250);
    let rows = 0;
    for (const tab of ['battle', 'collect', 'challenge']) { await tp.click(`#ach-tabs .shop-tab[data-tab="${tab}"]`); await tp.waitForTimeout(100); rows += await tp.locator('#ach-list .ach-row').count(); }
    await tp.click('#ach-tabs .shop-tab[data-tab="collect"]'); await tp.waitForTimeout(100);
    const madeRow = await tp.textContent('#ach-list .ach-row[data-id="made_gumiho"] .dex-name');
    await tp.click('#ach-tabs .shop-tab[data-tab="battle"]'); await tp.waitForTimeout(100);
    const killRow = await tp.textContent('#ach-list .ach-row[data-id="kills"] .dex-name');
    const lowAch = await lowContrast(tp, '#ach');
    // §126 보상 종류가 골고루 보이고, 그림이 모두 도트이고, 칸 밖으로 넘치지 않고, 탭이 첫 줄에 닿지 않는다
    const { kinds, emoji, cut } = await tp.evaluate(() => {
      const kinds = new Set(); const emoji = []; const cut = [];
      for (const tab of document.querySelectorAll('#ach-tabs .shop-tab')) {
        tab.click();
        for (const r of document.querySelectorAll('#ach-list .ach-row')) {
          const box = r.getBoundingClientRect();
          for (const e of r.querySelectorAll('.ach-rw, .ach-claim')) { kinds.add(e.querySelector('.px-icon')?.src); if (e.getBoundingClientRect().right > box.right + 0.5) cut.push(r.dataset.id); }
          if (!r.querySelector('.ach-icon .px-icon')) emoji.push(r.dataset.id);
          if (r.classList.contains('ready') && getComputedStyle(r.querySelector('.ach-icon')).filter !== 'none') cut.push('회색');
        }
        if (document.querySelector('#ach-list .ach-row').getBoundingClientRect().top < tab.getBoundingClientRect().bottom + 6) cut.push('tab');
        const all = document.getElementById('btn-ach-all');
        if (!all.hidden && document.querySelector('#ach-list .ach-row').getBoundingClientRect().top < all.getBoundingClientRect().bottom + 6) cut.push('모두 받기');
      }
      document.querySelector('#ach-tabs [data-tab="battle"]').click();
      return { kinds: kinds.size, emoji, cut };
    });
    const hanAch = loc === 'en-US' ? await hangulIn(tp) : [];
    await tp.click('#ach-list .ach-row[data-id="kills"] .ach-claim'); await tp.waitForTimeout(200);
    const got = await sv();
    const msg = await tp.textContent('#ach-msg');
    await tp.click('#btn-close-ach'); await tp.waitForTimeout(150);
    check(`업적 ${label}: 40줄, V단계·신수 이름 줄, 마지막 단계에 💎30과 칭호, 보상 그림이 골고루, 글자가 읽힌다`,
      rows === 40 && /V/.test(killRow) && madeRow.length > 2 && got.achievements.kills === 5 && got.dia === 30 && kinds >= 6 && emoji.length === 0 && cut.length === 0 && msg.length > 0 && lowAch.length === 0 && hanAch.length === 0,
      JSON.stringify({ rows, killRow, madeRow, k: got.achievements.kills, dia: got.dia, kinds, emoji, cut, msg, lowAch, hanAch }));
    await tp.click('#btn-name'); await tp.waitForTimeout(200);
    const chips = await tp.locator('#title-list .ttl-chip').count();
    await tp.click('#title-list .ttl-chip[data-title="hunter"]'); await tp.waitForTimeout(200);
    const lowName = await lowContrast(tp, '#name-pop');
    const hanName = loc === 'en-US' ? await hangulIn(tp) : [];
    await tp.click('#btn-close-name'); await tp.waitForTimeout(150);
    const top = await tp.evaluate(() => {
      const ttl = document.getElementById('nm-title');
      const bar = document.querySelector('.lobby-top').getBoundingClientRect();
      const nm = document.getElementById('btn-name').getBoundingClientRect();
      return { shown: !ttl.hidden, text: ttl.textContent, inside: nm.right <= bar.right + 1 };
    });
    check(`칭호 ${label}: 닉네임 창에서 고르면 닉네임 위에 보이고 저장된다(320에서도 칸 안), 오류 없음`,
      chips === 2 && (await sv()).title === 'hunter' && top.shown && top.text.length > 0 && top.inside && lowName.length === 0 && hanName.length === 0 && terr.length === 0,
      JSON.stringify({ chips, top, lowName, hanName, terr: terr.slice(0, 2) }));
    await tp.close();
  }
  },
  async () => {
  // 도감 넓히기(§110): 정령 단계 칸 20개, 요괴 별 받기(골드), 도감 점수 보상, 로비 도감 빨간 점
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const xp = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const xerr = [];
    xp.on('pageerror', (e) => xerr.push(e.message));
    await xp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: {}, dex: { squirrel: 2 }, stages: { squirrel: 15 }, totals: { enemyKills: { boss: 12, soldier: 5 } }, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await xp.goto(BASE); await xp.waitForTimeout(800);
    const sv = () => xp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    const dot = await xp.isVisible('#btn-dex .new-dot');
    await xp.click('#btn-dex'); await xp.waitForTimeout(250);
    const cells = await xp.locator('#dex-list .stage-cell').count();
    const open = await xp.locator('#dex-list .stage-cell:not(.unseen)').count();
    const lowS = await lowContrast(xp, '#dex');
    await xp.click('#dex-sum .dex-ms'); await xp.waitForTimeout(200);
    const afterMs = await sv();
    const msMsg = await xp.textContent('#dex-sum .dex-msg');
    await xp.click('#dex-tabs .shop-tab[data-tab="yokai"]'); await xp.waitForTimeout(150);
    const readyCards = await xp.locator('#dex-list .dex-card.ready').count();
    await xp.click('#dex-list .dex-card[data-id="boss"]'); await xp.waitForTimeout(200);
    await xp.click('.dd-star-claim'); await xp.waitForTimeout(150);
    await xp.click('.dd-star-claim'); await xp.waitForTimeout(150);
    const afterStar = await sv();
    // §127 받고 목록으로 돌아오면 빨간 별표가 사라지고 받은 별·점수가 바로 보인다
    await xp.click('.dd-back'); await xp.waitForTimeout(100);
    const back = await xp.evaluate(() => ({ ready: document.querySelectorAll('#dex-list .dex-card.ready, #dex-list .dex-up').length, on: document.querySelectorAll('#dex-list [data-id="boss"] .ys.on').length, score: document.querySelector('.dex-score b').textContent.replace(/\D/g, '') }));
    await xp.click('#dex-list .dex-card[data-id="boss"]'); await xp.waitForTimeout(150);
    const lowY = await lowContrast(xp, '#dex');
    const han = loc === 'en-US' ? await hangulIn(xp) : [];
    await xp.click('#btn-close-dex'); await xp.waitForTimeout(150);
    check(`도감 넓히기 ${label}: 단계 칸 20개(연 칸 4), 점수 보상 🔘150, 보스 별 2개(정령 카드·💎2), 돌아오면 별표가 사라진다, 글자가 읽힌다, 오류 없음`,
      dot && cells === 20 && open === 4 && afterMs.dexMs === 1 && afterMs.shop.coins === 150 && msMsg.length > 0 && readyCards === 1 && back.ready === 0 && back.on === 2 && back.score === '28'
        && afterStar.ystars.boss === 2 && afterStar.shop.coins === 150 && afterStar.dia === 2 && Object.values(afterStar.collection).reduce((x, y) => x + y, 0) === 1 && lowS.length === 0 && lowY.length === 0 && han.length === 0 && xerr.length === 0,
      JSON.stringify({ dot, cells, open, ms: afterMs.dexMs, c1: afterMs.shop.coins, msMsg, readyCards, back, ys: afterStar.ystars, c2: afterStar.shop.coins, dia: afterStar.dia, cards: afterStar.collection, lowS, lowY, han, xerr: xerr.slice(0, 2) }));
    await xp.close();
  }
  },
  async () => {
  // 다이아 상품(§111): 고르기 상자·테·칭호·열쇠 +20, 확률 표시, 광고 이어하기 뒤 💎20 이어하기
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const dp2 = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const derr2 = [];
    dp2.on('pageerror', (e) => derr2.push(e.message));
    await dp2.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: {}, dia: 1000, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await dp2.goto(BASE); await dp2.waitForTimeout(700);
    const sv = () => dp2.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    await dp2.click('#badge-dia'); await dp2.waitForTimeout(250);
    await dp2.click('.shop-item[data-kind="diabox"] .odds'); await dp2.waitForTimeout(100);
    const odds = await dp2.textContent('#shop-msg');
    const kept = (await sv()).dia === 1000;
    await dp2.click('.shop-item[data-kind="diapickOpen"]'); await dp2.waitForTimeout(150);
    const picks = await dp2.locator('.shop-item[data-kind="diapick"]').count();
    await dp2.click('.shop-item[data-kind="diapick"][data-id="haetae"]'); await dp2.waitForTimeout(150);
    await dp2.click('.shop-item[data-kind="keyup"]'); await dp2.waitForTimeout(150);
    await dp2.click('#shop-tabs [data-tab="style"]'); await dp2.waitForTimeout(150);
    await dp2.click('.shop-item[data-kind="frame"][data-id="gold"]'); await dp2.waitForTimeout(150);
    await dp2.click('.shop-item[data-kind="dtitle"]'); await dp2.waitForTimeout(150);
    const lowD = await lowContrast(dp2, '#shop');
    const hanD = loc === 'en-US' ? await hangulIn(dp2) : [];
    const after = await sv();
    await dp2.click('#btn-close-shop'); await dp2.waitForTimeout(150);
    const top = await dp2.evaluate(() => ({ framed: document.getElementById('btn-prof').classList.contains('framed'), title: document.getElementById('nm-title').textContent, keys: document.getElementById('badge-keys').textContent }));
    check(`다이아 상품 ${label}: 확률 표시, 해태 5장(💎120)·황금 테(100)·칭호(150)·열쇠 +20(500) → 💎130, 로비에 테·칭호·70, 글자가 읽힌다`,
      /20%/.test(odds) && kept && picks === 5 && after.collection.haetae === 5 && after.frame === 'gold' && after.title === 'noble' && after.keyUp === true && after.dia === 130
        && top.framed && top.title.length > 0 && /70\/70/.test(top.keys) && lowD.length === 0 && hanD.length === 0 && derr2.length === 0,
      JSON.stringify({ odds, picks, h: after.collection.haetae, f: after.frame, tt: after.title, ku: after.keyUp, dia: after.dia, top, lowD, hanD, derr2: derr2.slice(0, 2) }));
    if (loc === 'ko-KR') {
      // 광고 이어하기를 이미 쓴 판(생명 1)에서 지면 💎20 이어하기 창
      await dp2.evaluate(async () => {
        const { createGame } = await import('./js/core/game.js');
        const { withLayout } = await import('./js/core/layouts.js');
        const { MAPS } = await import('./js/data/maps.js');
        const { snapshotGame } = await import('./js/core/snapshot.js');
        const g = createGame(withLayout(MAPS[0], 0));
        g.lives = 1;
        g.adContinued = true;
        localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
      });
      await dp2.goto(BASE); await dp2.waitForTimeout(700);
      await dp2.click('#btn-continue'); await dp2.waitForTimeout(500);
      await dp2.click('#btn-wave');
      await dp2.waitForSelector('#continue-pop:not([hidden])', { timeout: 40000 }).catch(() => {});
      const shown = await dp2.isVisible('#btn-dia-continue') && await dp2.isHidden('#btn-ad-continue');
      const lowC = await lowContrast(dp2, '#continue-pop');
      await dp2.click('#btn-dia-continue').catch(() => {});
      await dp2.waitForTimeout(200);
      const lives = await num(dp2, '#stat-lives');
      const dia = (await sv()).dia;
      check('다이아 이어하기: 광고 이어하기 뒤 또 지면 💎20 창, 누르면 생명 5·💎110', shown && lives > 0 && lives <= 5 && dia === 110 && lowC.length === 0, JSON.stringify({ shown, lives, dia, lowC }));
    }
    await dp2.close();
  }
  },
  async () => {
  // 이번 주 임무(§139): 큰 상자 안내, 주마다 바뀌는 3개, 로비 단추의 이번 주 점수
  for (const loc of ['ko-KR', 'en-US']) {
    const wp = await b.newPage({ viewport: { width: 320, height: 640 }, locale: loc });
    const werr = []; wp.on('pageerror', (e) => werr.push(e.message));
    await wp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      const day = new Date().toLocaleDateString('sv-SE');
      const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 40, stars: 3 } }, collection: {}, att: { last: day, total: 1 },
        quest: { day: { key: day, prog: [1, 0, 0, 0, 0], got: 1, ch: 0 }, week: { key: d.toISOString().slice(0, 10), prog: [5, 10, 9999, 9999, 9999], got: 3, ch: 1, v: 2 } } }));
    });
    await wp.goto(BASE); await wp.waitForTimeout(800);
    const tag = () => wp.textContent('#btn-quest .rail-time');
    const before = await tag();
    const hits = await wp.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); const x = r('#btn-quest .rail-time'); const y = r('#btn-quest .rail-name'); const z = r('#btn-quest .rail-tag'); return x.bottom > y.top + 1 || z.bottom > x.top + 1; });
    await wp.click('#btn-quest'); await wp.waitForTimeout(300);
    await wp.click('#quest-tabs [data-tab="day"]'); const dayHid = await wp.isHidden('#quest-big');
    await wp.click('#quest-tabs [data-tab="week"]'); await wp.waitForTimeout(150);
    if (process.env.SHOT) await wp.screenshot({ path: `${process.env.SHOT}/week-${loc}.png` });
    const big = (await wp.textContent('#quest-big')).replace(/\s+/g, ' ');
    const fresh = await wp.locator('#quest-list .wk-new').count();
    const low = await lowContrast(wp, '#quest'); const han = loc === 'en-US' ? await hangulIn(wp) : [];
    const fit = await wp.evaluate(() => { const o = document.querySelector('#quest-big').getBoundingClientRect(); const p = document.querySelector('#quest-pts').getBoundingClientRect(); const c = [...document.querySelectorAll('.pts-chest small')].map((e) => e.getBoundingClientRect());
      return { gap: p.top - o.bottom, side: [...document.querySelectorAll('#quest-big *, .pts-chest small, .wk-new')].some((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth - 12 || r.left < 12; }), chest: c.some((x, i) => i && x.left < c[i - 1].right + 2) }; });
    await wp.click('#btn-quest-all'); await wp.waitForTimeout(200);
    if (process.env.SHOT) await wp.screenshot({ path: `${process.env.SHOT}/week-got-${loc}.png` });
    const sv = await wp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    const got = await wp.evaluate(() => document.querySelector('#quest-big').classList.contains('got'));
    const lowG = await lowContrast(wp, '#quest');
    await wp.click('#btn-close-quest'); await wp.waitForTimeout(100); const after = await tag();
    check(`이번 주 임무 ${loc}: 큰 상자 💎50·카드 5장·열쇠 20, '이번 주만' 3개, 로비 점수 40→100(320 폭)`,
      before === '40/100' && after === '100/100' && !hits && dayHid && /50.*×5.*20/.test(big) && fresh === 3 && fit.gap >= 6 && !fit.side && !fit.chest && got && sv.dia === 60 && sv.keys.n === 70 && low.length === 0 && lowG.length === 0 && han.length === 0 && werr.length === 0,
      JSON.stringify({ before, after, hits, dayHid, big, fresh, fit, got, dia: sv.dia, keys: sv.keys?.n, low, lowG, han, werr }));
    await wp.close();
  }
  },
  async () => {
  // 임무·오늘의 상점·모두 받기(§119)
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const qp = await b.newPage({ viewport: { width: 320, height: 640 }, locale: loc });
    const qerr = [];
    qp.on('pageerror', (e) => qerr.push(e.message));
    await qp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      const day = new Date().toLocaleDateString('sv-SE');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: { squirrel: 6, eagle: 4 }, dex: { phoenix: 30 }, shop: { coins: 3000 }, dia: 100, keys: { n: 10, t: Date.now() },
        quest: { day: { key: day, prog: [1, 9999, 9999, 1, 0], got: 0, ch: 0 } }, totals: { kills: 1500, summons: 600 }, att: { last: day, total: 1 } }));
    });
    await qp.goto(BASE); await qp.waitForTimeout(800);
    const sv = () => qp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    const han = async () => (loc === 'en-US' ? hangulIn(qp) : []);
    const over = (sel) => qp.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className), sel);
    // 로비: 스타터 아이콘, 상점 빨간 점, 옆 아이콘이 맵 줄에 가리지 않는다
    const lobby = await qp.evaluate(() => { const top = document.getElementById('btn-maps').getBoundingClientRect().top; return { hit: ['btn-starter', 'btn-lead'].map((id) => document.getElementById(id).getBoundingClientRect().bottom).some((y) => y > top + 1), dot: !document.querySelector('#btn-shop .new-dot').hidden }; });
    // 임무: 한 줄 받기 20점, 모두 받기로 점수 상자까지
    await qp.click('#btn-quest'); await qp.waitForTimeout(300);
    const rows = await qp.locator('#quest-list .quest-row').count();
    const lowQ = await lowContrast(qp, '#quest'); const hanQ = await han();
    await qp.click('#quest-list .ach-claim >> nth=0'); await qp.waitForTimeout(150);
    const one = await qp.textContent('.pts-hd span');
    const ready = await qp.locator('#quest-list .ach-claim').count();
    await qp.click('#btn-quest-all'); await qp.waitForTimeout(200);
    const q1 = await sv();
    await qp.click('#quest-tabs [data-tab="week"]'); await qp.waitForTimeout(150);
    const wRows = await qp.locator('#quest-list .quest-row').count();
    const lowW = await lowContrast(qp, '#quest'); const hanW = await han();
    const chestHit = await qp.evaluate(() => { const r = [...document.querySelectorAll('.pts-chest small')].map((e) => e.getBoundingClientRect()); return r.some((x, i) => i && x.left < r[i - 1].right + 2); });
    await qp.click('#btn-close-quest'); await qp.waitForTimeout(150);
    const pts = 20 * (1 + ready);
    check(`임무 ${label}: 오늘 5줄·이번 주 5줄, 받으면 20점, 모두 받기로 상자까지(320 폭), 글자가 읽힌다`,
      rows === 5 && wRows === 5 && /20\/100/.test(one) && ready >= 2 && q1.quest.day.got !== 0 && (q1.quest.day.ch & 1) === 1 && q1.shop.coins === 3075 && pts >= 60 && !chestHit && lowQ.length === 0 && lowW.length === 0 && hanQ.length === 0 && hanW.length === 0,
      JSON.stringify({ rows, wRows, one, ready, q: q1.quest.day, c: q1.shop.coins, chestHit, lowQ, lowW, hanQ, hanW }));
    // 상점 추천: 무료 선물, 할인 카드, 결제 상품은 앱 안내만
    await qp.click('#btn-starter'); await qp.waitForTimeout(300);
    const lowB = await lowContrast(qp, '#shop'); const hanB = await han(); const ovB = await over('#shop .shop-item, #shop .shop-banner');
    const n6 = await qp.locator('.shop-item[data-kind="deal"]').count();
    await qp.click('#btn-buy-starter'); await qp.waitForTimeout(100);
    const appMsg = await qp.textContent('#shop-msg'); const s0 = await sv();
    await qp.click('.shop-item[data-kind="deal"][data-id="0"]'); await qp.waitForTimeout(150);
    await qp.click('.shop-item[data-kind="deal"][data-id="0"]'); await qp.waitForTimeout(150);
    const s1 = await sv();
    await qp.click('.shop-item[data-kind="deal"][data-id="1"]'); await qp.waitForTimeout(150);
    await qp.click('.shop-item[data-kind="deal"][data-id="5"]'); await qp.waitForTimeout(150);
    const s2 = await sv();
    await qp.click('#btn-close-shop'); await qp.waitForTimeout(150);
    const dotGone = await qp.isHidden('#btn-shop .new-dot');
    check(`오늘의 상점 ${label}: 6칸, 선물은 한 번만(+75), 할인 카드·열쇠 20개를 사고, 스타터는 앱 안내만, 빨간 점이 사라진다`,
      lobby.dot && !lobby.hit && n6 === 6 && appMsg.length > 0 && s0.dia === q1.dia && s0.shop.coins === 3075 && s1.shop.coins === 3150 && s2.shop.coins < 3150 && s2.keys.n === 30 && s2.dia < q1.dia && dotGone && lowB.length === 0 && hanB.length === 0 && ovB.length === 0,
      JSON.stringify({ lobby, n6, appMsg, c0: s0.shop.coins, c1: s1.shop.coins, c2: s2.shop.coins, k: s2.keys, d: s2.dia, dotGone, lowB, hanB, ovB }));
    // 업적 모두 받기, 도감 모두 레벨 올리기, 만렙 왕관
    await qp.click('#btn-ach'); await qp.waitForTimeout(250);
    const lowA = await lowContrast(qp, '#ach');
    await qp.click('#btn-ach-all'); await qp.waitForTimeout(200);
    const achLeft = await qp.locator('#ach-list .ach-claim').count(); const allGone = await qp.isHidden('#btn-ach-all');
    await qp.click('#btn-close-ach'); await qp.waitForTimeout(150);
    await qp.click('#btn-dex'); await qp.waitForTimeout(250);
    const before = await sv();
    const lowX = await lowContrast(qp, '#dex');
    await qp.click('#btn-dex-all'); await qp.waitForTimeout(200);
    const after = await sv(); const hanX = await han();
    const upLeft = await qp.locator('#dex-list .dex-up').count();
    await qp.click('#dex-tabs [data-tab="mythics"]'); await qp.waitForTimeout(150);
    const crown = await qp.locator('#dex-list .dex-card.full[data-id="phoenix"] .dex-crown').count(); const crowns = await qp.locator('.dex-crown').count();
    check(`모두 받기 ${label}: 업적을 한 번에, 도감도 한 번에 오르고, 최고 레벨만 왕관, 글자가 읽힌다, 오류 없음`,
      achLeft === 0 && allGone && (after.dex.squirrel ?? 0) > (before.dex.squirrel ?? 0) && after.shop.coins < before.shop.coins && upLeft === 0 && crown === 1 && crowns === 1 && lowA.length === 0 && lowX.length === 0 && hanX.length === 0 && qerr.length === 0,
      JSON.stringify({ achLeft, allGone, lv: after.dex, upLeft, crown, crowns, lowA, lowX, hanX, qerr }));
    await qp.close();
  }
  },
  async () => {
  // 신수 겉모습(§112): 사면 바로 입고(대표 신수 사진이 바뀐다), 다시 누르면 벗는다. 전투 화면도 오류 없이
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const kp2 = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const kerr2 = [];
    kp2.on('pageerror', (e) => kerr2.push(e.message));
    await kp2.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: {}, dia: 600, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await kp2.goto(BASE); await kp2.waitForTimeout(700);
    const sv = () => kp2.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    const avatar = () => kp2.evaluate(() => document.querySelector('#btn-prof canvas').toDataURL().length + ':' + document.querySelector('#btn-prof canvas').toDataURL().slice(-40));
    const before = await avatar();
    await kp2.click('#badge-dia'); await kp2.waitForTimeout(250);
    await kp2.click('#shop-tabs [data-tab="style"]'); await kp2.waitForTimeout(150);
    const skins = await kp2.locator('.shop-item[data-kind="skin"]').count();
    await kp2.click('.shop-item[data-kind="skin"][data-id="cheonma_gold"]'); await kp2.waitForTimeout(200);
    const bought = await sv();
    const lowK = await lowContrast(kp2, '#shop');
    const hanK = loc === 'en-US' ? await hangulIn(kp2) : [];
    await kp2.click('#btn-close-shop'); await kp2.waitForTimeout(200);
    const worn = await avatar();
    await kp2.click('#badge-dia'); await kp2.waitForTimeout(200);
    await kp2.click('#shop-tabs [data-tab="style"]'); await kp2.waitForTimeout(150);
    await kp2.click('.shop-item[data-kind="skin"][data-id="cheonma_gold"]'); await kp2.waitForTimeout(200);
    const off = await sv();
    await kp2.click('#btn-close-shop'); await kp2.waitForTimeout(200);
    const back = await avatar();
    check(`신수 겉모습 ${label}: 5종, 금빛 천마 💎400으로 사면 사진이 바뀌고, 다시 누르면 벗는다, 글자가 읽힌다`,
      skins === 5 && bought.dia === 200 && bought.skin.cheonma === 'cheonma_gold' && worn !== before && !off.skin.cheonma && back === before && lowK.length === 0 && hanK.length === 0 && kerr2.length === 0,
      JSON.stringify({ skins, dia: bought.dia, skin: bought.skin, changed: worn !== before, off: off.skin, back: back === before, lowK, hanK, kerr2: kerr2.slice(0, 2) }));
    await kp2.close();
  }
  },
  async () => {
  // 오늘의 임무(§114, §119): 로비 오른쪽 버튼 숫자, 하나씩 받아 100점, 상자를 하나씩 눌러 골드 75·카드 3장·💎5
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const qp = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const qerr = [];
    qp.on('pageerror', (e) => qerr.push(e.message));
    await qp.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      const day = new Date().toLocaleDateString('sv-SE');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: {}, collection: {}, att: { last: day, total: 1 }, quest: { day: { key: day, prog: [1, 99999, 99999, 99999, 9], got: 0, ch: 0 } } }));
    });
    await qp.goto(BASE); await qp.waitForTimeout(700);
    const sv = () => qp.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')));
    const tag = await qp.textContent('#btn-quest .rail-tag');
    const noAchReward = (await qp.locator('#btn-ach-reward').count()) === 0;
    await qp.click('#btn-quest'); await qp.waitForTimeout(300);
    const rows = await qp.locator('#quest-list .ach-row').count();
    const time = await qp.textContent('.pts-left');
    const shut = await qp.locator('.pts-chest:disabled').count();
    for (let n = 0; n < 5; n++) { await qp.click('#quest-list .ach-claim >> nth=0'); await qp.waitForTimeout(120); }
    const lowQ = await lowContrast(qp, '#quest');
    const hanQ = loc === 'en-US' ? await hangulIn(qp) : [];
    for (let n = 0; n < 3; n++) { await qp.click('.pts-chest.ready >> nth=0'); await qp.waitForTimeout(150); }
    const s2 = await sv();
    const cards = Object.values(s2.collection).reduce((a, c) => a + c, 0);
    const done = await qp.locator('.pts-chest.got').count();
    await qp.click('#btn-close-quest'); await qp.waitForTimeout(150);
    const tagGone = await qp.isHidden('#btn-quest .rail-tag');
    check(`임무 상자 ${label}: 버튼에 5, 하나씩 받아 100점, 상자 셋(골드 75·카드 3장·💎5), 숫자가 사라진다, 오류 없음`,
      tag === '5' && noAchReward && rows === 5 && /\d\d:\d\d:\d\d/.test(time) && shut === 3 && s2.shop.coins === 75 && s2.dia === 5 && cards === 3 && done === 3 && tagGone && lowQ.length === 0 && hanQ.length === 0 && qerr.length === 0,
      JSON.stringify({ tag, rows, time, shut, coins: s2.shop.coins, dia: s2.dia, cards, done, tagGone, lowQ, hanQ, qerr: qerr.slice(0, 2) }));
    await qp.close();
  }
  },
  async () => {
  // 오늘의 도전·운 시험(§81): 로비 띠와 창, 도전 판 규칙, 운 시험 창과 걸기, 강화 금지 자물쇠, 도전 결과
  for (const [loc, label] of [['ko-KR', '한국어'], ['en-US', '영어']]) {
    const dp = await b.newPage({ viewport: { width: 360, height: 740 }, locale: loc });
    const derr = [];
    dp.on('pageerror', (e) => derr.push(e.message));
    await dp.addInitScript(() => localStorage.setItem('td-tutorial', 'done'));
    await hear(dp);
    await dp.goto(BASE); await dp.waitForTimeout(600);
    const han = async () => (loc === 'en-US' ? hangulIn(dp) : []);
    const bannerBad = [...(await lowContrast(dp, '#daily-banner')), ...(await han())];
    const bannerFits = await dp.evaluate(() => { const e = document.querySelector('#daily-banner'); return e.offsetParent && e.scrollWidth <= e.clientWidth + 1; });
    check(`도전 ${label}: 로비 아이콘이 보이고 글자가 읽힌다·안 넘친다`, bannerFits && bannerBad.length === 0, bannerBad.slice(0, 3).join(', '));
    await dp.click('#daily-banner'); await dp.waitForTimeout(300);
    const popBad = [...(await lowContrast(dp, '#daily-pop')), ...(await han())];
    check(`도전 ${label}: 도전 창(맵·규칙·보상) 글자가 읽힌다`, (await dp.isVisible('#daily-pop')) && (await dp.locator('.daily-rows dt').count()) === 5 && popBad.length === 0, popBad.slice(0, 3).join(', '));
    const want = await dp.evaluate(async () => {
      const { dailyFor } = await import('./js/core/daily.js');
      const { DAILY_RULES } = await import('./js/data/daily.js');
      const fx = DAILY_RULES[dailyFor(new Date().toLocaleDateString('sv-SE')).rule].fx;
      return { gold: 250 * (fx.startGoldMult ?? 1), lives: fx.lives ?? 20 };
    });
    await dp.click('#btn-daily-go'); await dp.waitForTimeout(600);
    const gold = await num(dp, '#stat-gold');
    const lives = await num(dp, '#stat-lives');
    const waveTxt = await dp.textContent('#stat-wave');
    check(`도전 ${label}: 도전하기 → 20웨이브 판, 규칙 딱지, 오늘 규칙의 골드·생명`, (await dp.isVisible('#rule-chip')) && /0\/20/.test(waveTxt) && gold === want.gold && lives === want.lives, `${waveTxt} ${gold}/${want.gold} ${lives}/${want.lives}`);
    const own = await dp.waitForFunction(() => window.heard.tunes.at(-1) === 47, null, { timeout: 8000 }).then(() => true, () => false);
    check(`도전 ${label}: 오늘의 도전 전용 곡이 나온다`, own, JSON.stringify(await dp.evaluate(() => window.heard)));
    // 강화 금지 규칙 판(골드 넉넉)으로 운 시험
    await dp.evaluate(async () => {
      const { createChallengeGame } = await import('./js/core/daily.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createChallengeGame({ date: new Date().toLocaleDateString('sv-SE'), mapIndex: 0, layout: 0, rule: 'noUpgrade' });
      g.gold = 1000;
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await dp.goto(BASE); await dp.waitForTimeout(600);
    await dp.click('#btn-continue'); await dp.waitForTimeout(500);
    const locked = await dp.evaluate(() => [...document.querySelectorAll('.upgrade-btn')].every((b) => b.disabled && b.querySelector('.up-cost img, .up-cost .px-icon')));
    check(`도전 ${label}: 강화 금지면 강화 칸이 꺼지고 자물쇠`, locked);
    await dp.click('#btn-luck'); await dp.waitForTimeout(300);
    const luckBad = [...(await lowContrast(dp, '#luck-pop')), ...(await han())];
    check(`운 시험 ${label}: 창에 확률 3줄, 글자가 읽힌다`, (await dp.isVisible('#luck-pop')) && (await dp.locator('.luck-odds li').count()) === 3 && luckBad.length === 0, luckBad.slice(0, 3).join(', '));
    const g0 = await num(dp, '#stat-gold');
    await dp.click('#btn-luck-bet'); await dp.waitForTimeout(400);
    const g1 = await num(dp, '#stat-gold');
    check(`운 시험 ${label}: 걸면 창이 닫히고 골드 100이 준다`, !(await dp.isVisible('#luck-pop')) && g0 - g1 === 100, `${g0}→${g1}`);
    // 도전 결과: 생명 1로 지면 '도전 실패'. 먼저 로비로 나간다(게임 화면에서 새로 고치면 나갈 때 판이 저장돼 덮어쓴다)
    await dp.goto(BASE); await dp.waitForTimeout(400);
    await dp.evaluate(async () => {
      const { createChallengeGame } = await import('./js/core/daily.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createChallengeGame({ date: new Date().toLocaleDateString('sv-SE'), mapIndex: 0, layout: 0, rule: 'fast' });
      g.lives = 1;
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await dp.goto(BASE); await dp.waitForTimeout(600);
    await dp.click('#btn-continue'); await dp.waitForTimeout(400);
    await dp.click('#btn-wave');
    await dp.waitForSelector('#result:not([hidden])', { timeout: 90000 }).catch(() => {});
    await dp.waitForTimeout(300);
    const title = (await dp.textContent('#result-title')) || `(결과 없음: ${await dp.textContent('#stat-lives')} ${await dp.textContent('#stat-wave')})`;
    const resBad = [...(await lowContrast(dp, '#result')), ...(await han())];
    check(`도전 ${label}: 지면 '도전 실패' 결과, 글자가 읽힌다, 오류 없음`, /도전 실패|Challenge failed/.test(title) && resBad.length === 0 && derr.length === 0, [title, ...resBad, ...derr].slice(0, 3).join(', '));
    await dp.close();
  }
  },
  async () => {
  // 뒤로 가기·앱 내림(§122): 브라우저 뒤로 가기와 앱(Capacitor) 단추 둘 다
  for (const [loc, native] of [['ko-KR', false], ['en-US', true]]) {
    const bp = await b.newPage({ viewport: { width: 390, height: 844 }, locale: loc });
    const berr = [];
    bp.on('pageerror', (e) => berr.push(e.message));
    await bp.addInitScript((nat) => {
      if (location.protocol === 'about:') return;
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: {}, collection: {}, dia: 100, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
      if (nat) window.Capacitor = { Plugins: { App: { addListener: (n, f) => { if (n === 'backButton') window.__back = f; }, exitApp: () => { window.__exit = true; } } } };
    }, native);
    await bp.goto('about:blank'); await bp.goto(BASE); await bp.waitForTimeout(700);
    const back = async () => { if (native) await bp.evaluate(() => window.__back()); else await bp.evaluate(() => history.back()); await bp.waitForTimeout(350); };
    const open = (id) => bp.evaluate((x) => (document.getElementById(x)?.getClientRects().length ?? 0) > 0, id);
    const got = {};
    await bp.click('#btn-shop'); await bp.waitForTimeout(200);
    const shop = await open('shop'); await back(); got.shop = shop && !await open('shop');
    await bp.click('#btn-settings'); await bp.waitForTimeout(150); await bp.click('#btn-transfer'); await bp.waitForTimeout(150);
    const tr = await open('transfer'); await back(); got.transfer = tr && !await open('transfer');
    // 전투: 정보창이 없으면 일시정지, 한 번 더 누르면 계속
    await bp.click('#btn-play'); await bp.waitForTimeout(500);
    await back(); got.pause = await open('pause-pop');
    await back(); got.resume = !await open('pause-pop') && await open('screen-game');
    // 앱을 내렸다 돌아오면 일시정지 창, 소환한 것까지 저장
    await bp.click('#btn-summon'); await bp.waitForTimeout(200);
    await bp.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    const run = await bp.evaluate(() => JSON.parse(localStorage.getItem('td-run-v1') || 'null'));
    await bp.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await bp.waitForTimeout(300);
    got.away = run?.towers.length === 1 && await open('pause-pop');
    // 로비: 끌지 묻는다. 아니오면 그대로
    await bp.click('#btn-menu'); await bp.waitForTimeout(400);
    if (await open('confirm')) { await bp.click('#confirm-ok'); await bp.waitForTimeout(300); }
    await back(); got.ask = await open('confirm');
    const text = await bp.textContent('#confirm-text');
    const low = await lowContrast(bp, '#confirm'); const han = loc === 'en-US' ? await hangulIn(bp) : [];
    await bp.click('#confirm-cancel'); await bp.waitForTimeout(200); got.stay = !await open('confirm') && await open('screen-menu');
    await back(); await bp.click('#confirm-ok'); await bp.waitForTimeout(500);
    got.exit = native ? await bp.evaluate(() => window.__exit === true) : bp.url() === 'about:blank';
    check(`뒤로 가기 ${native ? '앱' : '브라우저'} ${loc}: 창 닫기 → 일시정지 → 계속, 앱을 내리면 저장·일시정지, 로비면 끌지 묻는다`,
      Object.values(got).every(Boolean) && Object.keys(got).length === 8 && low.length === 0 && han.length === 0 && berr.length === 0, JSON.stringify({ got, text, low, han, berr: berr.slice(0, 2) }));
    await bp.close();
  }
  },
  async () => {
  // 첫 화면(§125): 대문과 로그인 단추가 한 화면에 → 손님으로 시작하면 문이 열리고 로비, 출석 창은 그 뒤에 (자동 검사 표시를 끄고 본다)
  await Promise.all([['ko-KR', 390, 844], ['en-US', 360, 640], ['en-US', 390, 844], ['ko-KR', 320, 568]].map(async ([loc, w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: loc, hasTouch: true });
    const tp = await c.newPage(); const err = [];
    tp.on('pageerror', (e) => err.push(e.message));
    await tp.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      window.Capacitor = { Plugins: { App: { addListener: (n, f) => { window.__back = f; }, exitApp() {} } } };
      localStorage.setItem('td-tutorial', 'done');
    });
    const got = {}; const wait = (ms) => tp.waitForTimeout(ms);
    const cut = (sel) => tp.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent !== null || e.getClientRects().length).filter((e) => {
      const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 1;
    }).map((e) => e.id || e.className || e.textContent), sel);
    const hits = () => tp.evaluate(() => { const R = (q) => document.querySelector(q).getBoundingClientRect(); const over = (a, d) => a.left < d.right && d.left < a.right && a.top < d.bottom && d.top < a.bottom;
      return ['#btn-title-news', '#btn-title-settings', '#title-sheet'].some((q) => over(R(q), R('.title-sign'))); });
    await tp.goto(BASE); await tp.waitForSelector('#title.ready', { timeout: 6000 }).catch(() => {}); await wait(300);
    got.gate = await tp.isVisible('.title-sign') && await tp.isVisible('#btn-google') && await tp.isVisible('#btn-apple') && await tp.isVisible('#btn-guest') && await tp.isHidden('#att');
    got.fits = (await cut('.title-sign, .title-sign span, .title-ico, #title-sheet .btn, #account-msg, #title-ver')).length === 0 && !(await hits());
    const han = loc === 'en-US' ? await hangulIn(tp) : [];
    const low = await lowContrast(tp, '#title-sheet');
    if (process.env.SHOT) await tp.screenshot({ path: `${process.env.SHOT}/title-${loc}-${w}.png` });
    await tp.click('#btn-title-news'); await wait(300); got.news = await tp.isVisible('#news');
    if (process.env.SHOT) await tp.screenshot({ path: `${process.env.SHOT}/title-news-${loc}-${w}.png` });
    low.push(...await lowContrast(tp, '#news'));
    await tp.evaluate(() => window.__back()); await wait(150); got.newsBack = await tp.isHidden('#news') && await tp.isVisible('#title');
    await tp.click('#btn-title-settings'); await wait(300); await tp.click('#btn-transfer'); await wait(200); await tp.click('#btn-close-transfer'); got.settings = true;
    await tp.evaluate(() => window.__back()); await wait(200); got.exitAsk = await tp.isVisible('#confirm'); await tp.click('#confirm-cancel');
    await tp.click('#btn-google'); got.soon = /준비|soon/.test(await tp.textContent('#account-msg')) && (await cut('#account-msg')).length === 0 && await tp.isVisible('#title');
    if (loc === 'en-US') han.push(...await hangulIn(tp));
    await tp.click('#btn-guest'); await wait(350);
    if (process.env.SHOT) await tp.screenshot({ path: `${process.env.SHOT}/title-open-${loc}-${w}.png` });
    await wait(1100);
    got.lobby = await tp.isHidden('#title') && await tp.isVisible('#btn-play'); got.attAfter = await tp.isVisible('#att');
    await tp.click('#btn-close-att'); await tp.click('#btn-play'); await wait(500); got.play = await tp.isVisible('#screen-game');
    check(`첫 화면 ${loc} ${w}×${h}: 대문과 로그인 단추 → 손님으로 시작 → 로비 → 출석, 새 소식·설정·뒤로 가기`,
      Object.values(got).every(Boolean) && Object.keys(got).length === 10 && low.length === 0 && han.length === 0 && err.length === 0, JSON.stringify({ got, low, han, err: err.slice(0, 2) }));
    await c.close();
  }));
  },
  async () => {
  // 첫 전투(§132): 안내가 시키는 것만 눌러 끝까지 간다. 말풍선이 바뀔 때마다 잘림·가림·읽힘을 본다(시계 4배)
  await Promise.all([['ko-KR', 390, 844], ['en-US', 360, 640], ['ko-KR', 320, 568], ['en-US', 390, 844]].map(async ([loc, w, h]) => {
    const p = await newcomer(b, { w, h, loc, fast: 4 });
    await enterTitle(p);
    const said = []; const bad = [];
    const start = Date.now();
    while (Date.now() - start < 75000 && !(await p.isVisible('#first-done'))) {
      const v = await p.evaluate(() => {
        const vis = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
        const pick = [...document.querySelectorAll('#card-list button, #trait-list button')].find(vis);
        if (pick) { pick.click(); return { pick: true }; }
        const bub = document.querySelector('.tut-bubble'); if (!vis(bub)) return null;
        const R = (e) => e.getBoundingClientRect(); const a = R(bub); const ring = document.querySelector('.tut-ring');
        const over = (e) => { const r = R(e); return vis(e) && r.width && a.left < r.right - 1 && r.left < a.right - 1 && a.top < r.bottom - 1 && r.top < a.bottom - 1; };
        const text = document.querySelector('.tut-text');
        const modal = [...document.querySelectorAll('#luck-pop, #mythic-pick')].find(vis); // 창 뒤의 어두운 단추는 가려도 된다
        const covers = [...document.querySelectorAll('#infobar, .skill-btn, #btn-summon, #btn-mythic, #btn-luck, #btn-luck-bet, .upgrade-btn, .m-make, #btn-wave')].filter((e) => (!modal || modal.contains(e)) && over(e)).map((e) => e.id || e.className);
        const r = vis(ring) && R(ring);
        return { text: text.textContent, y: a.top, covers, cut: a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight || text.scrollWidth > text.clientWidth + 1, at: r ? [r.left + r.width / 2, r.top + r.height / 2] : null };
      });
      if (!v || v.pick) { await p.waitForTimeout(80); continue; }
      if (!said.includes(v.text)) {
        said.push(v.text); await p.waitForTimeout(90);
        bad.push(...v.covers.map((q) => `${v.text.slice(0, 12)} 가림 ${q}`), ...(v.cut ? [`${v.text.slice(0, 12)} 잘림`] : []), ...(loc === 'en-US' ? await hangulIn(p) : []), ...await lowContrast(p, '#tutorial'));
        if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/first-${loc}-${w}-${said.length}.png` });
      }
      if (v.at) await p.mouse.click(v.at[0], v.at[1]); else await dragFinger(p);
      await p.waitForTimeout(60);
    }
    await p.waitForTimeout(400);
    const end = await p.evaluate(() => ({ small: document.querySelector('.fd-small').textContent, cut: [...document.querySelectorAll('#first-done > :not(.fd-rays), .fd-gifts *')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.className || e.id || e.tagName) }));
    if (loc === 'en-US') bad.push(...await hangulIn(p));
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/first-${loc}-${w}-done.png` });
    await p.click('#btn-first-done'); await p.waitForTimeout(500);
    const lobby = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return { flag: localStorage.getItem('td-tutorial'), lead: localStorage.getItem('td-hero-lead'), run: localStorage.getItem('td-run-v1'), coins: s.shop.coins, dia: s.dia, cards: s.collection.phoenix, keys: document.getElementById('badge-keys').textContent }; });
    bad.push(...await p.evaluate(() => { const a = document.querySelector('.tut-bubble').getBoundingClientRect(); return [...document.querySelectorAll('.rail-btn, .stage-btn, #btn-play')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && a.left < r.right - 1 && r.left < a.right - 1 && a.top < r.bottom - 1 && r.top < a.bottom - 1; }).map((e) => `로비 말풍선 가림 ${e.id}`); }));
    const tip = await p.isVisible('.tut-bubble') && await p.isVisible('#btn-play') && !(await p.isVisible('#att'));
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/first-${loc}-${w}-lobby.png` });
    await p.click('#btn-play'); await p.waitForTimeout(400);
    const second = await p.isVisible('#btn-speed') && await p.isVisible('.upgrades') && !(await p.isVisible('.tut-bubble')) && !(await p.isVisible('#first-steps'));
    await p.reload(); await p.waitForSelector('#title.ready', { timeout: 8000 }); await p.click('#btn-guest'); await p.waitForTimeout(700);
    const once = !(await p.isVisible('.tut-bubble')) && await p.isVisible('#screen-menu');
    check(`첫 전투 ${loc} ${w}×${h}: 안내만 따라 끝까지 → 첫 승리 보상 → 로비(불사조·플레이 짚기) → 보통 판, 다시 켜면 안 나온다`,
      /첫 승리|First victory/.test(end.small) && said.length >= 13 && bad.length === 0 && end.cut.length === 0 && lobby.flag === 'done' && lobby.lead === 'phoenix' && lobby.run === null
        && lobby.coins === 100 && lobby.dia === 10 && lobby.cards === 3 && /^50/.test(lobby.keys) && tip && second && once && p.errs.length === 0,
      JSON.stringify({ n: said.length, last: said.at(-1), bad: [...new Set(bad)].slice(0, 6), end, lobby, tip, second, once, errs: p.errs.slice(0, 2) }));
    await p.context().close();
  }));
  },
  async () => {
  // 첫 전투(§132): 건너뛰어도 같은 보상, 로비로 나가기도 같다, 하던 사람과 이어할 판이 있는 사람에게는 안 나온다, 끝내지 않고 끄면 다시 처음부터
  const got = {};
  const skip = await newcomer(b, { w: 390, h: 844, loc: 'ko-KR' });
  await enterTitle(skip);
  await skip.click('#btn-summon'); await skip.click('#btn-summon'); await skip.waitForTimeout(200);
  got.locked = await skip.isDisabled('#btn-summon') && await skip.isDisabled('#btn-wave');
  got.noRun = await skip.evaluate(() => !localStorage.getItem('td-run-v1') && !localStorage.getItem('td-tutorial'));
  await skip.reload(); await enterTitle(skip); got.again = true;
  await skip.click('#btn-pause'); await skip.waitForTimeout(200); got.paused = !(await skip.isVisible('.tut-bubble'));
  await skip.click('#btn-restart'); await skip.click('#confirm-ok'); await skip.waitForTimeout(300); got.restart = await skip.isVisible('.tut-bubble') && await skip.isHidden('#pause-pop');
  await skip.click('#btn-tut-skip'); await skip.waitForTimeout(300); got.welcome = /환영/.test(await skip.textContent('.fd-small'));
  await skip.click('#btn-first-done'); await skip.waitForTimeout(500);
  got.gift = await skip.evaluate(() => { const s = JSON.parse(localStorage.getItem('td-save-v1')); return s.shop.coins === 100 && s.dia === 10 && s.collection.phoenix === 3 && localStorage.getItem('td-tutorial') === 'done'; });
  got.point = await skip.isVisible('.tut-ring'); await skip.mouse.click(8, 300); await skip.waitForTimeout(150); got.pointOff = await skip.isHidden('.tut-ring');
  got.errs = skip.errs.length === 0; await skip.context().close();
  const out = await newcomer(b, { w: 390, h: 844, loc: 'ko-KR', url: '?platform=crazygames' });
  await out.waitForSelector('.tut-bubble', { state: 'visible', timeout: 9000 }).catch(() => {}); got.crazy = await out.isVisible('.tut-bubble');
  await out.click('#btn-pause'); await out.click('#btn-menu'); await out.waitForTimeout(300); got.out = await out.isVisible('#first-done'); await out.context().close();
  const old = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' }); const op = await old.newPage();
  await op.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: { meadow: { bestWave: 4, stars: 0 } } })); });
  await op.goto(BASE); await op.waitForSelector('#title.ready', { timeout: 8000 }); await op.click('#btn-guest'); await op.waitForTimeout(900);
  got.old = await op.isVisible('#screen-menu') && await op.isHidden('.tut-bubble'); await old.close();
  check('첫 전투: 배우는 단추만 눌리고, 건너뛰기·로비로 나가기도 같은 보상, 다시 하기, 하던 사람에게는 안 나온다', Object.values(got).every(Boolean), JSON.stringify(got));
  },
  async () => {
  // 휴대폰 앱(§124): 기록은 앱 저장소에도 두고, 브라우저 저장소가 지워져도 남는다. 전투 중에만 화면을 켜 둔다
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  const ap = await c.newPage();
  const aerr = []; ap.on('pageerror', (e) => aerr.push(e.message));
  const prefs = new Map(); const lamp = [];
  await ap.exposeFunction('__get', (k) => prefs.get(k) ?? null);
  await ap.exposeFunction('__set', (k, v) => { prefs.set(k, v); });
  await ap.exposeFunction('__del', (k) => { prefs.delete(k); });
  await ap.exposeFunction('__lamp', (v) => { lamp.push(v); });
  await ap.addInitScript(() => {
    window.Capacitor = { Plugins: {
      App: { addListener: (n, f) => { window.__back = f; }, exitApp() {} },
      Preferences: { get: async ({ key }) => ({ value: await window.__get(key) }), set: ({ key, value }) => window.__set(key, value), remove: ({ key }) => window.__del(key) },
      KeepAwake: { keepAwake: () => window.__lamp('on'), allowSleep: () => window.__lamp('off') },
    } };
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: {}, collection: {}, dia: 777, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    }
  });
  const dia = () => ap.evaluate(() => document.getElementById('screen-menu').textContent.includes('777'));
  const got = {};
  await ap.goto(BASE); await ap.waitForTimeout(800);
  got.moved = await dia() && !!prefs.get('td-save-v1') && prefs.get('td-tutorial') === 'done';
  await ap.click('#btn-play'); await ap.waitForTimeout(500); got.on = lamp.join() === 'on';
  await ap.evaluate(() => window.__back()); await ap.waitForTimeout(300); got.pauseOff = lamp.join() === 'on,off';
  await ap.evaluate(() => window.__back()); await ap.waitForTimeout(300); got.again = lamp.join() === 'on,off,on';
  await ap.click('#btn-summon'); await ap.waitForTimeout(200); await ap.evaluate(() => window.__back()); await ap.waitForTimeout(200);
  await ap.click('#btn-menu'); await ap.waitForTimeout(400);
  if (await ap.isVisible('#confirm')) { await ap.click('#confirm-ok'); await ap.waitForTimeout(300); }
  got.lobbyOff = lamp.at(-1) === 'off';
  await ap.evaluate(() => localStorage.clear()); await ap.reload(); await ap.waitForTimeout(800);
  got.kept = await dia() && await ap.evaluate(() => localStorage.getItem('td-save-v1') !== null && localStorage.getItem('td-run-v1') !== null);
  check('휴대폰 앱: 기록이 앱 저장소에 남고, 전투 중에만 화면을 켜 둔다', Object.values(got).every(Boolean) && aerr.length === 0, JSON.stringify({ got, lamp, aerr: aerr.slice(0, 2) }));
  await c.close();
  },
  async () => {
  // 노치·홈 막대(§122): 위 54·아래 34를 비우고, 모든 창의 제목·닫기·아래 단추가 그 안에 있다
  await Promise.all([[360, 740], [390, 844]].map(async ([w, h]) => {
    const [T, B] = [54, 34];
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'ko-KR' });
    const np = await c.newPage();
    const cdp = await c.newCDPSession(np);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: T, bottom: B, left: 0, right: 0 } });
    await np.addInitScript(() => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 30, stars: 3 } }, collection: { squirrel: 6 }, dex: { phoenix: 3 }, dia: 100, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
    });
    await np.goto(BASE); await np.waitForTimeout(700);
    const bad = [];
    const scan = async (root) => bad.push(...await np.evaluate(([root, T, B]) => [...document.querySelectorAll(`${root} button, ${root} input, ${root} h2`)].filter((e) => {
      const r = e.getBoundingClientRect();
      if (!r.width || e.closest('[id$=list], .shop-grid, .result-scroll')) return false;
      return r.top < T - 1 || r.bottom > innerHeight - B + 1;
    }).map((e) => `${root} ${e.id || e.className || e.tagName}`), [root, T, B]));
    const env = await np.evaluate(() => { const d = document.createElement('div'); d.style.paddingTop = 'env(safe-area-inset-top)'; document.body.append(d); const v = getComputedStyle(d).paddingTop; d.remove(); return v; });
    await scan('#screen-menu');
    // 옆 아이콘이 맵 줄에 가리지 않는다
    if (await np.evaluate(() => { const top = document.getElementById('btn-maps').getBoundingClientRect().top; return [...document.querySelectorAll('.rail-btn')].some((e) => e.getBoundingClientRect().bottom > top + 1); })) bad.push('옆 아이콘이 가림');
    for (const [btn, root, close] of [['#btn-shop', '#shop', '#btn-close-shop'], ['#btn-ach', '#ach', '#btn-close-ach'], ['#btn-dex', '#dex', '#btn-close-dex'], ['#btn-quest', '#quest', '#btn-close-quest'], ['#btn-att', '#att', '#btn-close-att'], ['#btn-settings', '#settings', '#btn-close-settings'], ['#btn-maps', '#map-pop', '#btn-close-maps'], ['#btn-lead', '#lead-pop', '#btn-close-lead'], ['#btn-name', '#name-pop', '#btn-close-name']]) {
      await np.click(btn); await np.waitForTimeout(300); await scan(root);
      if (process.env.SHOT) await np.screenshot({ path: `${process.env.SHOT}/safe-${w}-${root.slice(1)}.png` });
      await np.click(close); await np.waitForTimeout(120);
    }
    if (process.env.SHOT) await np.screenshot({ path: `${process.env.SHOT}/safe-${w}-lobby.png` });
    await np.click('#btn-play'); await np.waitForTimeout(600); await scan('#screen-game');
    if (process.env.SHOT) await np.screenshot({ path: `${process.env.SHOT}/safe-${w}-game.png` });
    check(`안전 영역 ${w}x${h}: 노치·홈 막대 자리에 단추와 제목이 없다`, env === `${T}px` && bad.length === 0, JSON.stringify({ env, bad: bad.slice(0, 6) }));
    await c.close();
  }));
  // 인터넷 없이(앱 안에서처럼): 바깥 주소를 하나도 부르지 않는다
  {
    const op = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
    const out = [];
    op.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(new URL(BASE).origin)) out.push(r.url()); });
    await op.addInitScript(() => localStorage.setItem('td-tutorial', 'done'));
    await op.goto(BASE); await op.waitForTimeout(800); await op.evaluate(() => document.getElementById('btn-play').click()); await op.waitForTimeout(800);
    check('인터넷 없이: 게임이 바깥 주소를 부르지 않는다', out.length === 0, out.slice(0, 3).join(' '));
    await op.close();
  }
  },
  async () => {
  // 정보창(§120, §121): 신수 5종과 정령을 누르면 효과 한 줄·수치·능력(특성)이 짧게 나온다
  for (const [loc, w] of [['ko-KR', 320], ['ko-KR', 390], ['en-US', 320], ['en-US', 360]]) {
    const ip = await b.newPage({ viewport: { width: w, height: 740 }, locale: loc });
    const ierr = [];
    ip.on('pageerror', (e) => ierr.push(e.message));
    await ip.goto(BASE); await ip.waitForTimeout(500);
    const info = await ip.evaluate(async () => {
      const { MAPS } = await import('./js/data/maps.js');
      const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const { MYTHICS } = await import('./js/data/mythics.js');
      const { TOWERS } = await import('./js/data/towers.js');
      const g = createGame(MAPS[1]);
      const cells = emptyCells(g).sort((p, q) => p[1] - q[1]);
      const list = [];
      Object.keys(MYTHICS).forEach((id, i) => { const m = addTower(g, 'eagle', ...cells[i], 3); Object.assign(m, { type: id, level: 0, mythic: true, stars: i % 4, exp: 0 }); list.push([m.col, m.row]); });
      Object.keys(TOWERS).forEach((id, i) => { const m = addTower(g, id, ...cells[i + 5], 3); list.push([m.col, m.row]); });
      Object.assign(g, { gold: 500, waveNumber: 3, clearedWave: 3, countdown: 60 });
      Object.keys(TOWERS).forEach((id) => { g.traits[id] = 'b'; });
      g.schedule = { golden: [], missions: [] };
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
      return { cols: g.map.cols, rows: g.map.rows, list };
    });
    await ip.goto(BASE); await ip.waitForTimeout(600);
    await ip.click('#btn-continue'); await ip.waitForTimeout(400);
    const r = await ip.locator('#board').boundingBox();
    const bd = await ip.evaluate(async ({ w, h, c, n }) => (await import('./js/ui/layout.js')).placeBoard(w, h, [window.innerWidth, window.innerHeight], c, n), { w: r.width, h: r.height, c: info.cols, n: info.rows });
    const cell = bd.width / info.cols;
    const bad = [];
    let seen = 0;
    for (const [c, rr] of info.list) {
      await ip.mouse.click(r.x + bd.x + (c + 0.5) * cell, r.y + bd.y + (rr + 0.5) * cell);
      await ip.waitForTimeout(120);
      const s = await ip.evaluate(() => {
        const e = document.getElementById('ti-stats'); const n = (x) => Math.round(x.clientHeight / parseFloat(getComputedStyle(x).lineHeight));
        const title = document.getElementById('ti-title');
        return { open: !document.getElementById('tower-info').hidden, text: `${title.textContent} | ${e.textContent}`, lines: n(e), title: title.getBoundingClientRect().height, link: document.getElementById('ti-link').hidden };
      });
      if (process.env.SHOT) await ip.screenshot({ path: `${process.env.SHOT}/${loc}-${w}-${seen}.png` });
      if (s.open) seen += 1;
      if (!s.open || s.lines < 3 || s.lines > (loc === 'en-US' ? 8 : 6) || s.title > 34 || /undefined|NaN/.test(s.text) || !/(치명타 \d+%\(\d배\)|Crit \d+% \(x\d\))/.test(s.text)) bad.push(s);
      if (loc === 'en-US') bad.push(...await hangulIn(ip));
      bad.push(...await lowContrast(ip, '#tower-info'));
      if (s.open) await ip.click('#btn-close-info');
    }
    // 소환 단추 글자가 단추 밖으로 나가지 않는다
    const spill = await ip.evaluate(() => { const q = document.getElementById('btn-summon'); const o = q.getBoundingClientRect(); return [...q.children].some((e) => { const x = e.getBoundingClientRect(); return x.width && (x.left < o.left + 2 || x.right > o.right - 2); }); });
    if (spill) bad.push('소환 단추 글자 넘침');
    check(`정보창 ${loc} ${w}: 신수 5·정령 5 모두 짧게 나오고 읽힌다, 오류 없음`, seen === 10 && bad.length === 0 && ierr.length === 0, JSON.stringify({ seen, bad: bad.slice(0, 4), ierr: ierr.slice(0, 2) }));
    await ip.close();
  }
  },
  async () => {
  // 치명타(§141): 새 카드 두 장이 좁은 화면에서도 읽히고, 고르면 전투가 이어지며, 데미지 숫자 글꼴이 준비된다
  for (const loc of ['ko-KR', 'en-US']) {
    const cp = await b.newPage({ viewport: { width: 320, height: 700 }, locale: loc });
    const cerr = [];
    cp.on('pageerror', (e) => cerr.push(e.message));
    await cp.goto(BASE); await cp.waitForTimeout(500);
    await cp.evaluate(async () => {
      const { MAPS } = await import('./js/data/maps.js');
      const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(MAPS[0]);
      for (const [c, r] of emptyCells(g).slice(0, 8)) addTower(g, 'squirrel', c, r, 3);
      Object.assign(g, { gold: 500, waveNumber: 5, clearedWave: 5, countdown: null, cardChoices: ['edge', 'deep', 'hunter'] });
      g.schedule = { golden: [], missions: [] };
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await cp.goto(BASE); await cp.waitForTimeout(600);
    await cp.click('#btn-continue'); await cp.waitForTimeout(500);
    const cards = cp.locator('.card:visible');
    const texts = await cards.allInnerTexts();
    const spill = await cards.evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || e.getBoundingClientRect().right > innerWidth).length);
    const han = loc === 'en-US' ? await hangulIn(cp) : [];
    if (process.env.SHOT) await cp.screenshot({ path: `${process.env.SHOT}/crit-cards-${loc}.png` });
    await cards.nth(1).click(); await cp.waitForTimeout(300);
    const gone = await cards.count() === 0;
    await cp.click('#btn-wave'); await cp.waitForTimeout(2500);
    if (process.env.SHOT) await cp.screenshot({ path: `${process.env.SHOT}/crit-battle-${loc}.png` });
    const font = await cp.evaluate(() => [...document.fonts].some((f) => /Damage Brush/.test(f.family) && f.status === 'loaded'));
    check(`치명타 ${loc} 320: 카드 두 장이 읽히고 고를 수 있다, 데미지 숫자 글꼴, 오류 없음`,
      texts.length === 3 && /30%/.test(texts[0]) && /100%/.test(texts[1]) && spill === 0 && han.length === 0 && gone && font && cerr.length === 0,
      JSON.stringify({ texts, spill, han, gone, font, cerr: cerr.slice(0, 2) }));
    await cp.close();
  }
  },
  async () => {
  // 신수 먹이기(§89): 정령을 신수 위로 끌어 놓으면 정령이 사라지고 신수의 별·경험치가 오른다
  {
    const fp = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
    const ferr = [];
    fp.on('pageerror', (e) => ferr.push(e.message));
    await fp.goto(BASE); await fp.waitForTimeout(500);
    const info = await fp.evaluate(async () => {
      const { MAPS } = await import('./js/data/maps.js');
      const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(MAPS[1]);
      const cells = emptyCells(g);
      const m = addTower(g, 'eagle', ...cells[4], 3);
      Object.assign(m, { type: 'phoenix', level: 0, mythic: true, stars: 0, exp: 90 });
      const sp = addTower(g, 'squirrel', ...cells[5], 1);
      Object.assign(g, { gold: 500, waveNumber: 3, clearedWave: 3, countdown: 60 });
      g.schedule = { golden: [], missions: [] };
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
      return { cols: g.map.cols, rows: g.map.rows, m: [m.col, m.row], s: [sp.col, sp.row], id: m.id, sid: sp.id };
    });
    await fp.goto(BASE); await fp.waitForTimeout(600);
    await fp.click('#btn-continue'); await fp.waitForTimeout(500);
    const r = await fp.locator('#board').boundingBox();
    const bd = await fp.evaluate(async ({ w, h, c, n }) => (await import('./js/ui/layout.js')).placeBoard(w, h, [window.innerWidth, window.innerHeight], c, n), { w: r.width, h: r.height, c: info.cols, n: info.rows });
    const cell = bd.width / info.cols;
    const x0 = r.x + bd.x;
    const y0 = r.y + bd.y;
    const at = ([c, rr]) => [x0 + (c + 0.5) * cell, y0 + (rr + 0.5) * cell];
    const [sx, sy] = at(info.s);
    const [mx, my] = at(info.m);
    await fp.mouse.move(sx, sy); await fp.mouse.down();
    await fp.mouse.move((sx + mx) / 2, (sy + my) / 2, { steps: 6 }); await fp.mouse.move(mx, my, { steps: 6 });
    await fp.mouse.up(); await fp.waitForTimeout(400);
    const saved = await fp.evaluate(() => JSON.parse(localStorage.getItem('td-run-v1') || 'null'));
    const m = saved?.towers.find((t) => t.id === info.id);
    const gone = saved && !saved.towers.some((t) => t.id === info.sid);
    check('신수 먹이기: 정령을 신수에 끌어 놓으면 정령이 사라지고 별이 오른다, 오류 없음', !!m && m.stars === 1 && gone && ferr.length === 0, JSON.stringify({ stars: m?.stars, exp: m?.exp, gone, ferr: ferr.slice(0, 2) }));
    await fp.close();
  }
  },
  // 필살기·보스 막대(§129): 보스가 나온 판에서 다섯 필살기를 차례로 쓴다. 단추가 화면 안에 겹치지 않게 놓이고, 쓰면 남은 초가 나온다
  ...[['ko-KR', 412, 860], ['en-US', 360, 640], ['ko-KR', 320, 568]].map(([locale, w, h]) => async () => {
    const kp = await b.newPage({ viewport: { width: w, height: h }, locale });
    const kerr = [];
    kp.on('pageerror', (e) => kerr.push(e.message));
    await kp.goto(BASE); await kp.waitForTimeout(400);
    await kp.evaluate(async () => {
      const { MAPS } = await import('./js/data/maps.js');
      const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const { SKILLS, SKILL_CHARGE } = await import('./js/core/skills.js');
      const g = createGame(MAPS[1]);
      Object.keys(SKILLS).forEach((id, i) => {
        Object.assign(addTower(g, 'eagle', ...emptyCells(g)[i * 2], 3), { type: id, level: 0, mythic: true, stars: 0, exp: 0 });
        g.skills[id] = SKILL_CHARGE;
      });
      Object.assign(g, { gold: 500, waveNumber: 29, clearedWave: 29, countdown: 60 });
      g.schedule = { golden: [], missions: [] };
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-seen-enemies', JSON.stringify(['runner', 'splitter', 'tank', 'shield', 'bat', 'healer']));
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await kp.goto(BASE); await kp.waitForTimeout(500);
    await kp.click('#btn-continue'); await kp.waitForTimeout(300);
    const bad = [];
    const on = () => kp.locator('.skill-btn.on').count();
    const press = (id) => kp.click(`.skill-btn[data-id="${id}"]`, { force: true });
    if (await on() !== 5) bad.push(`찬 단추 ${await on()}`);
    // 요괴가 없으면 쓰이지 않는다
    await press('phoenix'); await kp.waitForTimeout(150);
    if (await kp.isVisible('#cutin') || await on() !== 5) bad.push('요괴 없이 쓰임');
    const box = await kp.evaluate(() => {
      const st = document.getElementById('stage').getBoundingClientRect();
      const r = [...document.querySelectorAll('.skill-btn')].map((e) => ({ l: e.offsetLeft, r: e.offsetLeft + e.offsetWidth, b: e.offsetParent.offsetTop + e.offsetTop + e.offsetHeight, w: e.offsetWidth }));
      return r.every((x, i) => x.l >= 4 && x.r <= st.width - 4 && x.b <= st.height - 6 && x.w >= 40 && (!i || x.l >= r[i - 1].r + 4));
    });
    if (!box) bad.push('단추가 겹치거나 화면 밖');
    await kp.click('#btn-wave');
    await kp.waitForSelector('#boss-bar:not([hidden])', { timeout: 8000 }).catch(() => bad.push('보스 막대 없음'));
    if (locale === 'en-US') bad.push(...await hangulIn(kp));
    for (const id of ['phoenix', 'gumiho', 'cheonma', 'haetae', 'girin']) {
      await press(id); await kp.waitForTimeout(400);
      const cut = await kp.evaluate(() => { const t = document.querySelector('#cutin .cut-text'); const q = t.getBoundingClientRect(); return { open: !document.getElementById('cutin').hidden, text: t.textContent, fits: q.left >= 0 && q.right <= innerWidth }; });
      if (!cut.open || !cut.fits || /undefined|skill\./.test(cut.text)) bad.push(cut);
      // 등장 장면 동안에도 싸움은 이어진다(§134): 게이지가 벌써 차기 시작했다
      if (!(await kp.evaluate((q) => +document.querySelector(`.skill-btn[data-id="${q}"]`).style.getPropertyValue('--g'), id) > 0)) bad.push(`${id} 등장하는 동안 멈춤`);
      if (locale === 'en-US') bad.push(...await hangulIn(kp));
      await kp.waitForSelector('#cutin', { state: 'hidden' }); await kp.waitForTimeout(1100);
      if (process.env.SHOT) await kp.screenshot({ path: `${process.env.SHOT}/skill-${w}-${id}.png` });
      const left = await num(kp, `.skill-btn[data-id="${id}"] i`);
      if (!(left >= 37 && left <= 40)) bad.push(`${id} 남은 초 ${left}`);
      await kp.waitForTimeout(1300);
    }
    check(`필살기 ${locale} ${w}: 다섯 필살기와 보스 막대가 나오고 단추가 겹치지 않는다, 오류 없음`, bad.length === 0 && kerr.length === 0, JSON.stringify({ bad: bad.slice(0, 4), kerr: kerr.slice(0, 2) }));
    await kp.close();
  }),
  async () => {
  // 맵 크기(§133): 여러 폰 크기에서 맵이 폭을 넉넉히 쓰고, 맵·필살기 자리·아래 단추가 서로 닿거나 잘리지 않는다
  await Promise.all([[384, 693, 'ko-KR', 0.85], [360, 640, 'en-US', 0.8], [320, 568, 'ko-KR', 0.72], [360, 740, 'en-US', 0.95], [390, 844, 'ko-KR', 0.95], [412, 860, 'ko-KR', 0.95]].map(async ([w, h, locale, least]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, locale }); await p.goto(BASE); await p.waitForTimeout(700); await p.click('#btn-play'); await p.waitForTimeout(700);
    const r = await p.evaluate(async ([vw, vh]) => {
      const R = (e) => e.getBoundingClientRect(); const s = R(document.getElementById('stage'));
      const bd = (await import('./js/ui/layout.js')).placeBoard(s.width, s.height, [vw, vh], 8, 10);
      const parts = [...document.querySelectorAll('.upgrade-btn, .dock-actions > button')].filter((e) => e.getClientRects().length); const bad = [];
      parts.forEach((e, i) => { const q = R(e);
        if (q.left < 2 || q.right > vw - 2 || q.top < s.bottom || q.bottom > vh - 6 || e.scrollWidth > e.clientWidth + 1) bad.push(`잘림 ${e.id || e.dataset.type}`);
        const chip = e.querySelector('.up-cost'); const low = chip ? R(chip).bottom : q.bottom;
        for (const o of parts.slice(i + 1)) { const z = R(o); if (q.left < z.right + 3 && z.left < q.right + 3 && q.top < z.bottom && z.top < low + 3) bad.push(`닿음 ${e.id || e.dataset.type}-${o.id || o.dataset.type}`); } });
      return { fill: +(bd.width / vw).toFixed(2), under: Math.round(s.height - bd.y - bd.height), bad };
    }, [w, h]);
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/fill-${w}x${h}.png` });
    check(`맵 크기 ${w}×${h}: 폭의 ${least * 100}% 넘게 쓰고, 단추가 닿거나 잘리지 않는다`, r.fill >= least && r.under >= 50 && r.bad.length === 0, JSON.stringify(r));
    await p.close();
  }));
  },
  async () => {
  // 광고 제거(§137): 결제는 앱 안내만. 산 사람은 상점에서 사라지고, 새로고침·3배속을 광고 없이 바로 쓴다
  for (const loc of ['ko-KR', 'en-US']) {
    const np = await b.newPage({ viewport: { width: 320, height: 640 }, locale: loc });
    const nerr = []; np.on('pageerror', (e) => nerr.push(e.message));
    const setUp = (noAds) => np.evaluate((on) => {
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 1, records: {}, collection: {}, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 }, buys: { starter: false, first: [], pass: null, got: null, noAds: on } }));
    }, noAds);
    const openShop = async () => { await np.goto(BASE); await np.waitForTimeout(500); await np.click('body', { position: { x: 2, y: 2 } }); await np.waitForTimeout(900); await np.click('#btn-starter'); await np.waitForTimeout(300); };
    await np.goto(BASE); await setUp(false); await openShop();
    const price = await np.textContent('#btn-buy-noads');
    const nameN = await np.textContent('.shop-banner.noads b');
    const touch = await np.evaluate(() => { const f = document.querySelector('.shop-banner.noads .flag').getBoundingClientRect(); return f.top < document.querySelector('.shop-banner.pass').getBoundingClientRect().bottom; });
    const lowN = await lowContrast(np, '#shop'); const hanN = loc === 'en-US' ? await hangulIn(np) : [];
    await np.click('#btn-buy-noads'); await np.waitForTimeout(100);
    const msg = await np.textContent('#shop-msg');
    const owned = () => np.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')).buys?.noAds === true);
    const paidYet = await owned();
    await setUp(true); await openShop();
    const gone = (await np.locator('#btn-buy-noads').count()) === 0;
    const roll = await np.textContent('.shop-banner.roll');
    await np.click('#btn-shop-roll'); await np.waitForTimeout(150);
    const noAd = (await np.locator('#ad-test').count()) === 0;
    const rolled = await np.textContent('#shop-msg');
    const hanO = loc === 'en-US' ? await hangulIn(np) : [];
    await np.click('#btn-close-shop'); await np.waitForTimeout(200);
    await np.click('#btn-play'); await np.waitForTimeout(700);
    const speeds = [];
    for (let i = 0; i < 3; i++) { speeds.push(await np.textContent('#speed-now')); await np.click('#btn-speed'); await np.waitForTimeout(150); }
    const tag = await np.textContent('#speed-tag');
    check(`광고 제거 ${loc}: ₩9,900, 앱 안내만, 산 뒤에는 새로고침·3배속이 광고 없이(320 폭)`,
      price === '₩9,900' && /^영구 광고 제거$|^Remove ads forever$/.test(nameN) && !touch && msg.length > 3 && !paidYet && gone && !/광고|ad\b/i.test(roll) && noAd && rolled.length > 3 && speeds.join() === '3x,1.5x,3x' && tag === '3x' && lowN.length === 0 && hanN.length === 0 && hanO.length === 0 && nerr.length === 0,
      JSON.stringify({ price, nameN, touch, msg, paidYet, gone, roll, noAd, rolled, speeds, tag, lowN, hanN, hanO, nerr: nerr.slice(0, 2) }));
    await np.close();
  }
  },
  async () => {
  // 40웨이브 새 보스(§137): 두억시니·강철이가 기술을 쓰는 동안 오류가 없고, 이름·글자가 언어에 맞다
  for (const [loc, wave, map, name] of [['ko-KR', 34, 1, '두억시니'], ['en-US', 39, 2, 'Gangcheori']]) {
    const gp = await b.newPage({ viewport: { width: 320, height: 640 }, locale: loc });
    const gerr = []; gp.on('pageerror', (e) => gerr.push(e.message));
    await gp.goto(BASE);
    await gp.evaluate(async ([wave, map]) => {
      const { MAPS } = await import('./js/data/maps.js');
      const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(MAPS[map]);
      for (const [c, r] of emptyCells(g).slice(0, 6)) addTower(g, 'penguin', c, r, 2);
      Object.assign(g, { gold: 500, waveNumber: wave, clearedWave: wave, countdown: 60 });
      g.schedule = { golden: [], missions: [] };
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-seen-enemies', JSON.stringify(['runner', 'splitter', 'tank', 'shield', 'bat', 'healer']));
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    }, [wave, map]);
    await gp.goto(BASE); await gp.waitForTimeout(500);
    await gp.click('#btn-continue'); await gp.waitForTimeout(300);
    await gp.click('#btn-wave'); await gp.waitForTimeout(700);
    const hanG = loc === 'en-US' ? await hangulIn(gp) : [];
    await gp.waitForTimeout(6500);
    const badge = await gp.textContent('#stat-wave');
    const bar = await gp.evaluate(() => document.body.innerText);
    check(`새 보스 ${name} (320 폭): ${wave + 1}/40웨이브에서 오류 없이 싸운다`, new RegExp(`${wave + 1}/40`).test(badge) && bar.includes(name) && gerr.length === 0 && hanG.length === 0, JSON.stringify({ badge, named: bar.includes(name), gerr: gerr.slice(0, 2), hanG }));
    await gp.close();
  }
  },
  async () => {
  // 설산(§91): 바다를 깨면 열리고, 40웨이브 장산범 판에서 눈보라·분신이 오류 없이 돌아간다
  for (const locale of ['ko-KR', 'en-US']) {
    const sp = await b.newPage({ viewport: { width: 390, height: 844 }, locale });
    const serr = [];
    sp.on('pageerror', (e) => serr.push(e.message));
    await hear(sp);
    await sp.goto(BASE); await sp.waitForTimeout(400);
    await sp.evaluate(async () => {
      const { MAPS } = await import('./js/data/maps.js');
      const { withLayout } = await import('./js/core/layouts.js');
      const { createGame, addTower, emptyCells } = await import('./js/core/game.js');
      const { snapshotGame } = await import('./js/core/snapshot.js');
      const g = createGame(withLayout(MAPS[3], 0));
      for (const [c, r] of emptyCells(g).slice(0, 10)) addTower(g, 'penguin', c, r, 2);
      Object.assign(g, { gold: 500, waveNumber: 39, clearedWave: 39, countdown: 1 });
      g.schedule = { golden: [], missions: [] };
      localStorage.setItem('td-tutorial', 'done');
      localStorage.setItem('td-seen-enemies', JSON.stringify(['runner', 'splitter', 'tank', 'shield', 'bat', 'healer', 'snowball', 'frost']));
      localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 4, records: { canyon: { bestWave: 30, stars: 1 } } }));
      localStorage.setItem('td-run-v1', JSON.stringify(snapshotGame(g)));
    });
    await sp.goto(BASE); await sp.waitForTimeout(500);
    const card = await sp.evaluate(() => [...document.querySelectorAll('#map-list *')].some((n) => /설산|Snow Peak/.test(n.textContent) && !n.querySelector('*')));
    await sp.click('body', { position: { x: 2, y: 2 } }); await sp.waitForTimeout(900);
    await sp.click('#btn-continue'); await sp.waitForTimeout(900);
    await sp.click('#btn-wave');
    // 장산범이 걸어 나오고 7초 뒤 눈보라를 쓸 때까지
    await sp.waitForTimeout(6000);
    const bad = locale === 'en-US' ? await hangulIn(sp) : [];
    check(`설산 ${locale}: 로비에 설산 카드, 장산범 판이 오류 없이 돌아간다`, card && serr.length === 0 && bad.length === 0, JSON.stringify({ card, serr: serr.slice(0, 2), bad: bad.slice(0, 2) }));
    const heard = await sp.evaluate(() => window.heard);
    check(`소리 ${locale}: 로비 → 전투 → 보스 곡이 차례로 나오고 효과음이 난다`, heard.tunes.join() === '51,51,29' && heard.sfx > 5, JSON.stringify(heard));
    await sp.close();
  }
  },
  async () => {
  // 랭킹(§140). 진짜 서버와 같은 코드를 내 컴퓨터에서 돌린다(server/local.mjs)
  const { serve } = await import('../../server/local.mjs');
  const { kstDay } = await import('../../js/core/rank.js');
  let ahead = 0;
  const shot = (p, n) => (process.env.SHOT ? p.screenshot({ path: `${process.env.SHOT}/rank-${n}.png` }) : null);
  const spill = (p, sel) => p.evaluate((q) => {
    const box = document.querySelector(q).getBoundingClientRect();
    return [...document.querySelectorAll(`${q} *`)].filter((e) => {
      const r = e.getBoundingClientRect();
      if (!r.width || e.closest('.n, .nm')) return false;
      return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || r.right > box.right + 1 || r.left < box.left - 1;
    }).map((e) => e.className || e.id || e.tagName).slice(0, 5);
  }, sel);
  // 서버 주소가 없으면(지금) 탭이 없다. 개인정보 안내는 설정에서 열린다
  for (const [loc, w] of [['ko-KR', 390], ['en-US', 320]]) {
    const p = await b.newPage({ viewport: { width: w, height: 700 }, locale: loc });
    await p.addInitScript(() => localStorage.setItem('td-tutorial', 'done'));
    await p.goto(BASE); await p.waitForTimeout(700);
    const hidden = await p.isHidden('#btn-rank');
    await p.click('#btn-settings'); await p.waitForTimeout(250); await shot(p, `settings-${w}`);
    await p.click('#btn-privacy'); await p.waitForTimeout(300); await shot(p, `privacy-${w}`);
    const st = { hidden, open: await p.isVisible('#privacy'), top: await p.evaluate(() => Math.min(...['privacy-title', 'btn-close-privacy'].map((i) => document.getElementById(i).getBoundingClientRect().top)) >= 0 && document.querySelector('.privacy-pop').getBoundingClientRect().bottom <= innerHeight - 6), len: (await p.textContent('#privacy-body')).length, spill: await spill(p, '#privacy-body'), low: await lowContrast(p, '#privacy'), han: loc === 'en-US' ? await hangulIn(p) : [] };
    await p.click('#btn-close-privacy');
    check(`랭킹 ${loc}: 서버가 없으면 탭이 숨고, 개인정보 안내가 설정에서 열린다`, st.hidden && st.open && st.top && st.len > 500 && !st.spill.length && !st.low.length && !st.han.length && await p.isHidden('#privacy'), JSON.stringify(st));
    await p.close();
  }
  for (const [loc, w, h] of [['ko-KR', 390, 844], ['en-US', 320, 640]]) {
    const ko = loc === 'ko-KR';
    const s = await serve({ port: 0, origins: new URL(BASE).origin, clock: () => Date.now() + ahead });
    const p = await b.newPage({ viewport: { width: w, height: h }, locale: loc, timezoneId: 'Asia/Seoul' });
    const perr = []; const sent = [];
    p.on('pageerror', (e) => perr.push(e.message));
    p.on('request', (r) => { if (r.url().includes('/v1/')) sent.push(new URL(r.url()).pathname.slice(4)); });
    await p.route('**/js/data/server.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const RANK_URL = 'http://localhost:${s.port}';` }));
    await p.addInitScript((name) => {
      localStorage.setItem('td-tutorial', 'done');
      if (!localStorage.getItem('td-save-v1')) localStorage.setItem('td-save-v1', JSON.stringify({ version: 1, unlocked: 2, records: { meadow: { bestWave: 40, stars: 3 } }, collection: {}, dia: 5, name, att: { last: new Date().toLocaleDateString('sv-SE'), total: 1 } }));
      // 저장된 판을 웨이브 8, 생명 1로 바꿔 빨리 끝나게 한다
      if (sessionStorage.getItem('late')) {
        sessionStorage.removeItem('late');
        const run = JSON.parse(localStorage.getItem('td-run-v1'));
        localStorage.setItem('td-run-v1', JSON.stringify({ ...run, waveNumber: 8, clearedWave: 8, lives: 1, past: 400, towers: [], traitChoice: null, cardChoices: null }));
      }
    }, ko ? '달이' : 'Moon');
    await p.goto(BASE); await p.waitForTimeout(700); await shot(p, `lobby-${w}`);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('.tab-btn')].map((e) => [e.getBoundingClientRect().width, e.querySelector('.tab-name').scrollWidth <= e.querySelector('.tab-name').clientWidth + 1]));
    check(`랭킹 ${loc}: 서버가 있으면 아래 탭이 5칸으로 고르게`, tabs.length === 5 && tabs.every(([tw, fit]) => fit && Math.abs(tw - tabs[0][0]) < 1.5), JSON.stringify(tabs));
    await p.click('#btn-rank'); await p.waitForTimeout(400); await shot(p, `join-${w}`);
    const before = sent.length;
    const j = { spill: await spill(p, '#rank'), low: await lowContrast(p, '#rank'), han: ko ? [] : await hangulIn(p) };
    // 닉네임: 나쁜 말은 못 쓴다
    await p.click('.rk-rename'); await p.fill('#name-input', 'f.u.c.k'); await p.click('#btn-name-ok');
    const bad = await p.textContent('#name-help'); await p.click('#btn-close-name');
    check(`랭킹 ${loc}: 참가하기 전에는 아무것도 보내지 않고, 나쁜 닉네임은 막는다`, before === 0 && sent.length === 0 && /쓸 수 없는|cannot use/.test(bad) && !j.spill.length && !j.low.length && !j.han.length, JSON.stringify({ sent, bad, ...j }));
    // 다른 사람 12명을 넣고 참가한다
    const today = `day:${kstDay(Date.now())}`; const yest = `day:${kstDay(Date.now() - 86400000)}`;
    const names = ko ? ['호랑해', '구름이', '보리차', '도토리왕', '솔방울', '밤톨이', '감자전', '콩떡', '가나다라마바사아자차', '참새', '랭커', ''] : ['Tigerlover', 'Cloud', 'Barley', 'Acorn King', 'Pinecone', 'Chestnut', 'Potato', 'Bean', 'WWWWWWWWWW', 'Sparrow', 'Ranker', ''];
    const run = (sql, ...a) => s.env.DB.prepare(sql).bind(...a).run();
    const leads = ['phoenix', 'gumiho', 'cheonma'];
    for (let i = 0; i < 12; i++) {
      await run('INSERT INTO players (pid, key_hash, name, lead, level) VALUES (?, ?, ?, ?, ?)', i + 1, `x${i}`, names[i], leads[i % 3], 30 - i);
      for (const bd of [today, yest]) await run('INSERT INTO scores (board, pid, score, wave, at) VALUES (?, ?, ?, ?, ?)', bd, i + 1, 1940 - i * 45, 20, 1000 + i);
    }
    await p.click('.rk-go'); await p.waitForSelector('.rk-pod'); await p.waitForTimeout(300); await shot(p, `board-${w}`);
    const v = await p.evaluate(() => ({ pod: document.querySelectorAll('.rk-pod .p').length, rows: document.querySelectorAll('.rk-l .rk-r').length, first: document.querySelector('.p1 .n').textContent, blank: document.querySelector('.rk-l .rk-r:last-child .nm').firstChild.textContent, me: document.querySelector('.rk-mine').getBoundingClientRect().bottom <= innerHeight && document.querySelector('.rk-links').getBoundingClientRect().bottom <= innerHeight }));
    const q = { spill: await spill(p, '#rank'), low: await lowContrast(p, '#rank'), han: ko ? [] : await hangulIn(p) };
    check(`랭킹 ${loc}: 1~3위 단상, 4위부터 줄, 내 줄이 늘 보인다`, v.pod === 3 && v.rows === 9 && v.first === names[0] && /신수단장|Squad Leader/.test(v.blank) && v.me && !q.spill.length && !q.low.length && !q.han.length, JSON.stringify({ ...v, ...q }));
    // 신고
    await p.click('.rk-pod .p2'); await p.waitForTimeout(200); await shot(p, `report-${w}`); await p.click('#confirm-ok'); await p.waitForTimeout(300);
    check(`랭킹 ${loc}: 점수가 없으면 신고하지 못한다고 알린다`, /점수를 올린 뒤|after you have/.test(await p.textContent('#rank-msg')));
    await p.click('[data-tab="endless"]'); await p.waitForTimeout(500); await shot(p, `endless-${w}`);
    const e = { txt: await p.textContent('#rank-body'), spill: await spill(p, '#rank') };
    check(`랭킹 ${loc}: 무한 도전은 비어 있으면 그렇게 알린다`, /아직 아무도|No one yet/.test(e.txt) && !e.spill.length, JSON.stringify(e.spill));
    await p.click('#btn-close-rank');
    // 오늘의 도전을 시작하고, 이어하기로 돌아와 진다 → 점수가 올라간다
    {
      await p.click('#daily-banner'); await p.waitForTimeout(200); await p.click('#btn-daily-go'); await p.waitForTimeout(600);
      await p.click('#btn-summon'); await p.waitForTimeout(400);
      const kept = await p.evaluate(() => { sessionStorage.setItem('late', '1'); return JSON.parse(localStorage.getItem('td-run-v1')).ticket ?? ''; });
      ahead = 700000;
      await p.reload(); await p.waitForTimeout(600);
      await p.click('#btn-continue'); await p.waitForTimeout(300); await p.click('#btn-wave');
      await p.waitForSelector('#result:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(600);
      ahead = 0;
      const mine = await s.env.DB.prepare('SELECT s.score, s.wave, p.pid, p.name FROM scores s JOIN players p USING (pid) WHERE p.pid > 12').first();
      check(`랭킹 ${loc}: 이어하기를 거친 오늘의 도전 점수가 올라간다`, kept.startsWith(today) && mine?.wave === 8 && mine.score === 400 && mine.name === (ko ? '달이' : 'Moon'), JSON.stringify({ kept: kept.slice(0, 14), mine }));
      // 어제 2위였다면 보상을 한 번 받는다
      if (mine) await run('INSERT INTO scores (board, pid, score, wave, at) VALUES (?, ?, ?, ?, ?)', yest, mine.pid, 1920, 20, 5);
      ahead = 3700000; // 자정 바로 뒤에 돌려도 보상이 열려 있게
      await p.click('#btn-result-menu'); await p.waitForTimeout(400); await p.click('#btn-rank'); await p.waitForSelector('.rk-got, .rk-wait'); await p.waitForTimeout(300); await shot(p, `reward-${w}`);
      const dot = await p.isVisible('#btn-rank .new-dot');
      const r = { spill: await spill(p, '#rank'), low: await lowContrast(p, '#rank') };
      const dia = () => p.evaluate(() => JSON.parse(localStorage.getItem('td-save-v1')).dia);
      const d0 = await dia();
      await p.click('.rk-got .btn'); await p.waitForTimeout(200);
      check(`랭킹 ${loc}: 끝난 순위의 보상을 한 번만 받는다`, dot && await dia() === d0 + 30 && await p.locator('.rk-got').count() === 0 && await p.isHidden('#btn-rank .new-dot') && !r.spill.length && !r.low.length, JSON.stringify({ dot, d0, d1: await dia(), ...r }));
      ahead = 0;
      await p.click('.rk-leave'); await p.waitForTimeout(150); await p.click('#confirm-ok'); await p.waitForTimeout(400);
      const gone = await s.env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE pid > 12').first();
      check(`랭킹 ${loc}: 나가면 서버와 기기에서 지워진다`, gone.n === 0 && await p.evaluate(() => localStorage.getItem('td-rank')) === null && await p.isVisible('.rk-go'));
      await p.click('.rk-go'); await p.waitForTimeout(300);
    }
    // 연결이 끊기면
    await p.route('**/v1/**', (x) => x.abort());
    await p.click('[data-tab="day"]').catch(() => {}); await p.click('#btn-close-rank'); await p.click('#btn-rank'); await p.waitForSelector('.rk-again'); await shot(p, `offline-${w}`);
    check(`랭킹 ${loc}: 연결이 안 되면 다시 불러오기를 보여 주고 오류가 없다`, perr.length === 0, perr.slice(0, 2).join(' '));
    await p.close(); s.close();
  }
  },
  ];
  // E2E_ONLY=글자: 그 글자가 든 묶음만 돌린다
  if (process.env.E2E_ONLY) parts.splice(0, parts.length, ...parts.filter((f) => String(f).includes(process.env.E2E_ONLY)));
  await Promise.all(Array.from({ length: Number(process.env.E2E_JOBS) || 3 }, async () => {
    while (parts.length) {
      const part = parts.shift();
      await part().catch((e) => check('검사 묶음이 끝까지 돈다', false, String(e.message).split('\n')[0]));
    }
  }));

  const fail = results.filter((r) => !r.ok).length;
  console.log(`FAILED: ${fail}/${results.length}`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
