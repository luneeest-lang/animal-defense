// 스토어 스크린샷(§141): 게임 화면 8장을 찍어 제목·휴대폰 틀·신수 그림과 함께 스토어 크기로 만든다. 한국어·영어.
// 사용: (저장소에서 python3 -m http.server 8123 실행 뒤) node tools/promo/store.cjs <출력 폴더> [ko,en] [battle,boss,...]
// 결과: <출력 폴더>/<언어>/play-1.jpg(1080x1920, 플레이스토어·원스토어), iphone-1.jpg(1290x2796, 앱스토어 큰 아이폰), iphone-s-1.jpg(1179x2556, 작은 아이폰)
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2] || 'promo/store';
const langs = (process.argv[3] || 'ko,en').split(',');
const only = process.argv[4]?.split(',');
const URL = 'http://localhost:8123/';

const M = ['haetae', 'phoenix', 'gumiho', 'cheonma', 'girin'];
// 전투 장면: map 맵 번호, wave 깬 웨이브, army 정령과 단계(신수 다섯은 mythics), at 웨이브를 시작하고 몇 ms 뒤에 찍는지
const BATTLES = {
  battle: { map: 1, wave: 33, mythics: true, at: 11000, army: [['squirrel', 3], ['eagle', 3], ['penguin', 3], ['elephant', 3], ['snake', 3], ['squirrel', 2], ['eagle', 2], ['snake', 2], ['penguin', 2], ['elephant', 1], ['squirrel', 1], ['eagle', 1], ['snake', 1]] },
  merge: { map: 0, wave: 6, at: 8500, drag: true, army: [['squirrel', 2], ['squirrel', 2], ['eagle', 1], ['penguin', 0], ['snake', 2], ['elephant', 1], ['eagle', 1], ['penguin', 1], ['snake', 0], ['elephant', 2], ['squirrel', 0], ['eagle', 0]] },
  skill: { map: 2, wave: 33, mythics: true, at: 11000, cast: 'phoenix', army: [['eagle', 3], ['snake', 3], ['penguin', 2], ['squirrel', 2], ['elephant', 2], ['eagle', 1], ['snake', 1]] },
  boss: { map: 1, wave: 39, mythics: true, at: 15500, army: [['squirrel', 3], ['eagle', 3], ['penguin', 3], ['snake', 3], ['elephant', 3], ['squirrel', 2], ['eagle', 2], ['penguin', 1]] },
  snow: { map: 3, wave: 31, mythics: true, at: 12000, army: [['penguin', 3], ['eagle', 3], ['elephant', 3], ['squirrel', 3], ['snake', 2], ['eagle', 1], ['penguin', 1]] },
};
// 메뉴 장면: 차례로 누를 것
const MENUS = { dex: ['#btn-dex', '#dex-tabs [data-tab="mythics"]'], daily: ['#daily-banner'], lobby: [] };
// 장면, 옆에 설 그림, 바탕색 위·아래, 제목 두 줄(한·영)
const SHOTS = [
  ['battle', 'cheonma', '#7a4fd0', '#3a1f7a', { ko: ['정령을 합쳐', '신수를 깨우자!'], en: ['Merge spirits,', 'wake mythic beasts!'] }],
  ['merge', 'squirrel', '#57a03a', '#2c5f1d', { ko: ['같은 정령끼리', '끌어서 합치기'], en: ['Drag two alike', 'to merge them'] }],
  ['skill', 'phoenix', '#f0912c', '#b8321c', { ko: ['신수마다 다른', '필살기!'], en: ['Every beast has', 'its own ultimate!'] }],
  ['boss', 'gumiho', '#c23a35', '#4d1220', { ko: ['40웨이브 끝의', '강철이를 막아라'], en: ['Stop the boss', 'of wave 40!'] }],
  ['snow', 'haetae', '#4d9fd6', '#1f4f86', { ko: ['돌산부터 설산까지', '맵 4개'], en: ['From hills to snow', '4 maps to defend'] }],
  ['dex', 'girin', '#e0a72c', '#8a5410', { ko: ['정령·신수·요괴', '도감 모으기'], en: ['Spirits, beasts, yokai', 'Fill your collection'] }],
  ['daily', 'penguin', '#2fa7a0', '#12585c', { ko: ['날마다 바뀌는', '오늘의 도전'], en: ['A new rule every day', 'Daily Challenge'] }],
  ['lobby', 'cheonma', '#e2704f', '#7c2a2f', { ko: ['내 대표 신수를', '골라 보세요'], en: ['Choose the beast', 'that leads you'] }],
];
// 바탕은 가로 1080 기준으로 짜고 크기에 맞게 키운다
const SIZES = [
  { name: 'play', w: 1080, h: 1920, phone: { w: 760, x: 205, y: 480 }, pet: { s: 580, x: -20, y: 1330 } },
  { name: 'iphone', w: 1290, h: 2796, phone: { w: 880, x: 150, y: 560 }, pet: { s: 640, x: -30, y: 1690 } },
  { name: 'iphone-s', w: 1179, h: 2556, phone: { w: 880, x: 150, y: 560 }, pet: { s: 640, x: -30, y: 1690 } },
];

const CSS = `@font-face{font-family:J;src:url(/tools/fonts/Jua-Regular.ttf)}
*{box-sizing:border-box;margin:0}body{overflow:hidden;font-family:J}
#s{position:absolute;left:0;top:0;width:1080px;transform-origin:0 0;overflow:hidden}
canvas{position:absolute;image-rendering:pixelated;z-index:6;filter:drop-shadow(0 10px 0 rgba(42,22,8,.35))}
svg{position:absolute;inset:0;width:100%;height:100%}
.h{position:absolute;left:0;right:0;top:70px;text-align:center;line-height:1.12;z-index:5;white-space:nowrap;color:#fff;-webkit-text-stroke:22px #2a1608;paint-order:stroke fill;filter:drop-shadow(0 9px 0 #2a1608)}
.h span{display:block;font-size:92px}.h b{display:block;font-weight:400;font-size:140px;color:#ffd84a}
.fr{position:absolute;border:16px solid #5a3a22;outline:7px solid #2a1608;border-radius:62px;overflow:hidden;box-shadow:0 34px 60px rgba(30,12,0,.45);background:#2a1608;transform:rotate(5deg)}
.fr img{display:block;width:100%}`;

const save = async (page, sc, lang) => page.evaluate(async ({ sc, lang, M }) => {
  const { MAPS } = await import('/js/data/maps.js');
  const { ENEMIES } = await import('/js/data/enemies.js');
  const { TOWERS } = await import('/js/data/towers.js');
  const { MYTHICS } = await import('/js/data/mythics.js');
  const st = (await import('/js/storage.js')).defaultSave();
  const units = [...Object.keys(TOWERS), ...Object.keys(MYTHICS)];
  Object.assign(st, {
    unlocked: 4, xp: 9000, name: lang === 'ko' ? '달이' : 'Luna', dia: 320,
    dex: Object.fromEntries(units.map((k, i) => [k, 6 + ((i * 5) % 11)])),
    records: { meadow: { bestWave: 40, stars: 3 }, forest: { bestWave: 40, stars: 3 }, canyon: { bestWave: 34, stars: 0 } },
    att: { last: new Date().toLocaleDateString('sv-SE'), total: 5 },
    stages: Object.fromEntries(Object.keys(TOWERS).map((k) => [k, 15])),
    ystars: Object.fromEntries(Object.keys(ENEMIES).map((k) => [k, 1])),
    dexMs: 99,
  });
  st.shop.coins = 4850;
  for (const k of units) st.collection[k] = 4;
  for (const k of Object.keys(ENEMIES)) st.totals.enemyKills[k] = 30;
  const put = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  put('td-tutorial', 'done');
  put('td-hero-lead', 'phoenix');
  put('td-seen-enemies', Object.keys(ENEMIES));
  put('td-save-v1', st);
  if (!sc) return;
  const { createGame, summonTower } = await import('/js/core/game.js');
  const { snapshotGame } = await import('/js/core/snapshot.js');
  const { SKILL_CHARGE } = await import('/js/core/skills.js');
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const g = createGame(MAPS[sc.map]);
  g.gold = 1e6;
  if (sc.mythics) for (const type of M) { Object.assign(summonTower(g, rng), { type, level: 0, mythic: true, stars: 2, exp: 0 }); g.skills[type] = SKILL_CHARGE * (sc.cast === type ? 1 : 0.6); }
  for (const [type, level] of sc.army) Object.assign(summonTower(g, rng), { type, level });
  Object.assign(g, { gold: 640, lives: 20, waveNumber: sc.wave, clearedWave: sc.wave, countdown: 60 });
  g.schedule = { golden: [], missions: [] };
  put('td-run-v1', snapshotGame(g));
}, { sc, lang, M });

// 잇달아 찍은 것 가운데 붉은 치명타와 금색 숫자가 많고, 하얗게 번쩍이는 순간이 아닌 것을 고른다
async function bestFrame(p) {
  const shots = [];
  for (let i = 0; i < 10; i++) { shots.push(await p.screenshot({ clip: { x: 0, y: 0, width: 360, height: 720 } })); await p.waitForTimeout(60); }
  const scores = await p.evaluate((list) => Promise.all(list.map(async (src) => {
    const im = new Image(); im.src = `data:image/png;base64,${src}`; await im.decode();
    const c = document.createElement('canvas'); c.width = 360; c.height = 720;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0, 360, 720);
    const d = x.getImageData(0, 60, 360, 420).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      if (r > 245 && g > 55 && g < 120 && b > 25 && b < 90) s += 3;
      else if (r > 250 && g > 185 && g < 215 && b > 25 && b < 75) s += 1;
      else if (r > 253 && g > 253 && b > 253) s -= 2;
    }
    return s;
  })), shots.map((s) => s.toString('base64')));
  return shots[scores.indexOf(Math.max(...scores))];
}

async function capture(b, lang, id) {
  const sc = BATTLES[id];
  const ctx = await b.newContext({ viewport: { width: 360, height: 720 }, deviceScaleFactor: 3, locale: lang === 'ko' ? 'ko-KR' : 'en-US', timezoneId: 'Asia/Seoul', hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { console.log('오류', id, e.message); process.exitCode = 1; });
  await p.goto(URL); await p.waitForTimeout(300);
  await save(p, sc, lang);
  await p.goto(URL); await p.waitForTimeout(900);
  if (!sc) {
    for (const c of MENUS[id]) { await p.click(c); await p.waitForTimeout(400); }
    await p.waitForTimeout(400);
  } else {
    await p.click('#btn-continue'); await p.waitForTimeout(500);
    await p.click('#btn-wave'); await p.waitForTimeout(sc.at);
    if (sc.cast) { await p.click(`.skill-btn[data-id="${sc.cast}"]`, { force: true }); await p.waitForTimeout(900); }
    if (sc.drag) {
      const [a, c] = await p.evaluate(async () => {
        const { towers } = JSON.parse(localStorage.getItem('td-run-v1'));
        const { placeBoard } = await import('/js/ui/layout.js');
        const r = document.querySelector('#board').getBoundingClientRect();
        const bd = placeBoard(r.width, r.height, [innerWidth, innerHeight], 8, 10);
        return towers.slice(0, 2).map((t) => [r.x + bd.x + ((t.col + 0.5) * bd.width) / 8, r.y + bd.y + ((t.row + 0.5) * bd.width) / 8]);
      });
      await p.mouse.move(...a); await p.mouse.down();
      for (let k = 1; k <= 8; k++) { await p.mouse.move(a[0] + ((c[0] - a[0]) * k) / 9, a[1] + ((c[1] - a[1]) * k) / 9); await p.waitForTimeout(30); }
      await p.waitForTimeout(150);
    }
  }
  const shot = sc && !sc.drag ? await bestFrame(p) : await p.screenshot();
  await ctx.close();
  return shot;
}

async function compose(b, lang, i, shot) {
  const [, pet, top, bottom, title] = SHOTS[i];
  for (const z of SIZES) {
    const k = z.w / 1080;
    const p = await b.newPage({ viewport: { width: z.w, height: z.h } });
    await p.route('**/__shot.png', (r) => r.fulfill({ contentType: 'image/png', body: shot }));
    await p.route('**/__page', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await p.goto(`${URL}__page`);
    const h = z.h / k;
    const rays = Array.from({ length: 12 }, (_, n) => { const a = (n * Math.PI) / 6; const at = (d) => `${540 + 2600 * Math.cos(a + d)},${h * 0.47 + 2600 * Math.sin(a + d)}`; return `<path d="M540 ${h * 0.47}L${at(-0.12)}L${at(0.12)}Z" fill="#fff" opacity=".1"/>`; }).join('');
    await p.setContent(`<!doctype html><style>${CSS}</style><div id="s" style="height:${Math.ceil(h)}px;transform:scale(${k});background:linear-gradient(${top},${bottom})">
      <svg viewBox="0 0 1080 ${h}">${rays}</svg><div class="h"><span>${title[lang][0]}</span><b>${title[lang][1]}</b></div>
      <div class="fr" style="left:${z.phone.x}px;top:${z.phone.y}px;width:${z.phone.w}px"><img src="/__shot.png"></div>
      <canvas style="left:${z.pet.x}px;top:${z.pet.y}px;width:${z.pet.s}px;height:${z.pet.s}px"></canvas></div>`);
    await p.evaluate(async (id) => {
      const { bakeMythics, bakeAnimals, isSmooth, loadSpiritArt } = await import('/js/ui/pixel.js');
      await loadSpiritArt();
      const src = bakeMythics()[id] ?? bakeAnimals()[id][3];
      const c = document.querySelector('canvas');
      c.width = src.width; c.height = src.height;
      if (isSmooth(src)) c.style.imageRendering = 'auto';
      c.getContext('2d').drawImage(src, 0, 0);
      await document.fonts.load('92px J', '가a');
      // 제목이 길면 화면 안에 들어올 때까지 줄인다
      for (const e of document.querySelectorAll('.h > *')) { e.style.display = 'inline-block'; const w = e.offsetWidth; e.style.display = 'block'; if (w > 980) e.style.fontSize = `${(parseFloat(getComputedStyle(e).fontSize) * 980) / w}px`; }
      await Promise.all([...document.images].map((im) => im.decode()));
    }, pet);
    fs.mkdirSync(`${out}/${lang}`, { recursive: true });
    await p.screenshot({ path: `${out}/${lang}/${z.name}-${i + 1}.jpg`, type: 'jpeg', quality: 85 });
    await p.close();
  }
}

(async () => {
  const b = await chromium.launch();
  const jobs = langs.flatMap((lang) => SHOTS.map((s, i) => [lang, i])).filter(([, i]) => !only || only.includes(SHOTS[i][0]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (jobs.length) {
      const [lang, i] = jobs.shift();
      await compose(b, lang, i, await capture(b, lang, SHOTS[i][0]));
    }
  }));
  await b.close();
})();
