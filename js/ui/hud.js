import { accInfo } from '../core/account.js';
import { MAPS } from '../data/maps.js';
import { TOWERS } from '../data/towers.js';
import { WAVE_COUNT } from '../core/waves.js';
import { CONFIG, summonCost, emptyCells, upgradeCost, effectiveStats, luckCost } from '../core/game.js';
import { DAILY_RULES, DAILY_WAVES, DAILY_REWARD, DAILY_STREAK_GOAL, ruleOf } from '../data/daily.js';
import { dailyFor, dailyStreak } from '../core/daily.js';
import { CARDS } from '../data/cards.js';
import { TRAITS } from '../data/traits.js';
import { SHOP } from '../data/shop.js';
import { drawDiscPattern, DISC_TINT } from './discs.js';
import { ENEMIES } from '../data/enemies.js';
import { bakeAnimals, bakeMythics, bakeSprites, isSmooth } from './pixel.js';
import { ENEMY_LOOK } from '../data/sprites.js';
import { MYTHICS, gradeOf } from '../data/mythics.js';
import { SKILLS } from '../core/skills.js';
import { findMaterials, canCraft, RECIPE_LEVELS, MAX_STARS, STAR_EXP, ownerOf, upgradeBonus, boostedMythics } from '../core/mythics.js';
import {
  t, lang, towerName, enemyTip, mythicName, mythicDesc, unitName, enemyName, bossSkill, mapName, mapPlace, cardName, cardDesc,
  stageName, gradeName, missionLabel, traitName, traitDesc, boostName, boostDesc, discName, ruleName, ruleDesc,
} from '../i18n.js';
import { DEX_IDS, DEX_MAX, DEX_BONUS, dexInfo } from '../core/dex.js';
import { ATT_DAYS, ATT_MILESTONES, ATT_CYCLE } from '../data/attendance.js';
import { attInfo } from '../core/attendance.js';
import { questInfo, questReadyCount } from '../core/quests.js';
import { QUEST_POINT } from '../data/quests.js';
import { dealInfo, giftReady, rollLeft } from '../core/deals.js';
import { PAID, adFree, cleanBuys, firstDouble, passInfo } from '../core/paid.js';
import { adsToday, SPEED } from '../core/ads.js';
import { KEY, DIA, DIA_PACKS, keysNow, keyAdsLeft, shortNum, cleanName, NAME_MAX } from '../core/wallet.js';
import { setRich, iconize, iconHTML, richText } from './icons.js';
import { ACHIEVEMENTS, progressOf, achPoints, claimedTiers, tierCount, nextChest, claimable, seenEnemies, ownedTitles } from '../core/achievements.js';
import { TITLES, TITLE_IDS } from '../data/titles.js';
import { FRAMES } from '../data/frames.js';
import { SKINS } from '../data/skins.js';
import { setWornSkins, lookKey, skinCanvas } from './skins.js';
import { DIA2, SHOP_TITLES, boxOdds } from '../core/diashop.js';
import { STAGE_SPIRITS, STAGES, stageOpen, stagesOpen, starInfo, starGoals, starReward, dexScore, nextMilestone } from '../core/dexbook.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
import { DEX_ENEMIES } from '../data/achLines.js';
import { playTarget } from './menuPlay.js';
import { createMenuHero, paintMythic } from './menuHero.js';
import { waveButton } from './battleHud.js';
import { badName } from '../core/names.js';
import { focusTarget, newAchCount, dexReadyCount, timeLeft, weekDaysLeft, leadMythic } from './lobby.js';
import { drawMinhwaBoard } from './minhwaBoard.js';

const stars = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

export function createHud(root, handlers) {
  const $ = (id) => root.querySelector(`#${id}`);
  const hero = createMenuHero($('menu-hero'), window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const el = {
    menu: $('screen-menu'), game: $('screen-game'), maps: $('map-list'), warning: $('save-warning'),
    lives: $('stat-lives'), gold: $('stat-gold'), wave: $('stat-wave'),
    btnContinue: $('btn-continue'), btnPlay: $('btn-play'), btnSound: $('btn-sound'), btnMusic: $('btn-music'),
    btnWave: $('btn-wave'), btnSpeed: $('btn-speed'), speedNow: $('speed-now'), speedTag: $('speed-tag'), btnPause: $('btn-pause'), btnMenu: $('btn-menu'),
    pausePop: $('pause-pop'), btnResume: $('btn-resume'), btnClosePause: $('btn-close-pause'), btnRestart: $('btn-restart'),
    bossBanner: $('boss-banner'), panel: $('panel'),
    cardPick: $('card-pick'), cardList: $('card-list'), traitPick: $('trait-pick'), traitHead: $('trait-head'), traitList: $('trait-list'), mission: $('mission'),
    mythicPick: $('mythic-pick'), mythicList: $('mythic-list'), btnCloseMythic: $('btn-close-mythic'),
    bossSub: root.querySelector('.boss-sub'), bossSkill: root.querySelector('.boss-skill'),
    info: $('tower-info'), infoTitle: $('ti-title'), infoStats: $('ti-stats'), infoLink: $('ti-link'),
    btnSell: $('btn-sell'), btnCloseInfo: $('btn-close-info'),
    result: $('result'), resultTitle: $('result-title'), resultStars: $('result-stars'),
    resultDetail: $('result-detail'), resultStats: $('result-stats'), resultLevel: $('result-level'), mxLv: $('mx-lv'), mxNum: $('mx-num'), mxBar: $('mx-bar'),
    btnAch: $('btn-ach'), ach: $('ach'), achList: $('ach-list'), achSum: $('ach-sum'), achTabs: $('ach-tabs'), achMsg: $('ach-msg'),
    dexTabs: $('dex-tabs'), dexSum: $('dex-sum'), dexHelp: $('dex-help'), dexDetail: $('dex-detail'), btnCloseAch: $('btn-close-ach'),
    badgeKeys: $('badge-keys'), badgeDia: $('badge-dia'), badgeCoins: $('badge-coins'), btnName: $('btn-name'), nmText: $('nm-text'), nmTitle: $('nm-title'), titleList: $('title-list'), titleHelp: $('title-help'),
    keyPop: $('key-pop'), keyTitle: $('key-title'), keyNow: $('key-now'), btnKeyAd: $('btn-key-ad'), btnKeyFill: $('btn-key-fill'), btnKeyWait: $('btn-key-wait'), btnCloseKey: $('btn-close-key'), keyMsg: $('key-msg'),
    namePop: $('name-pop'), nameInput: $('name-input'), btnNameOk: $('btn-name-ok'), btnCloseName: $('btn-close-name'), nameHelp: $('name-help'),
    shop: $('shop'), btnShop: $('btn-shop'), btnCloseShop: $('btn-close-shop'), shopTabs: $('shop-tabs'),
    shopList: $('shop-list'), shopMsg: $('shop-msg'), resultCoins: $('result-coins'), dots: $('map-dots'), achDot: root.querySelector('#btn-ach .new-dot'), dexDot: root.querySelector('#btn-dex .new-dot'), shopDot: root.querySelector('#btn-shop .new-dot'), btnStarter: $('btn-starter'), btnAchAll: $('btn-ach-all'), btnDexAll: $('btn-dex-all'),
    title: $('title'), settings: $('settings'), btnSettings: $('btn-settings'), btnCloseSettings: $('btn-close-settings'), setMusic: $('set-music'), setSound: $('set-sound'),
    dailyBanner: $('daily-banner'), dailyPop: $('daily-pop'), dailyDate: root.querySelector('.daily-date'), dailyRows: root.querySelector('.daily-rows'),
    btnDailyGo: $('btn-daily-go'), btnCloseDaily: $('btn-close-daily'), ruleChip: $('rule-chip'),
    luckPop: $('luck-pop'), luckOdds: root.querySelector('.luck-odds'), btnLuckBet: $('btn-luck-bet'), btnCloseLuck: $('btn-close-luck'),
    btnMaps: $('btn-maps'), mapPop: $('map-pop'), btnCloseMaps: $('btn-close-maps'), btnMapOk: $('btn-map-ok'),
    leadPop: $('lead-pop'), leadList: $('lead-list'), btnCloseLead: $('btn-close-lead'), btnLead: $('btn-lead'), btnProf: $('btn-prof'),
    leadName: $('lead-name'), profAv: root.querySelector('#btn-prof .prof-av'), btnEndless: $('btn-endless'), btnQuest: $('btn-quest'), questTag: root.querySelector('#btn-quest .rail-tag'), quest: $('quest'), questList: $('quest-list'),
    questTabs: $('quest-tabs'), questPts: $('quest-pts'), questBig: $('quest-big'), questWeek: root.querySelector('#btn-quest .rail-time'), questMsg: $('quest-msg'), btnQuestAll: $('btn-quest-all'), btnCloseQuest: $('btn-close-quest'),
    btnAtt: $('btn-att'), attDot: root.querySelector('#btn-att .rail-dot'), att: $('att'), attGrid: $('att-grid'), attSum: $('att-sum'), attMsg: $('att-msg'),
    btnAttClaim: $('btn-att-claim'), btnAttAd: $('btn-att-ad'),
    continuePop: $('continue-pop'), btnAdContinue: $('btn-ad-continue'), btnDiaContinue: $('btn-dia-continue'), continueText: root.querySelector('#continue-pop .continue-text'), continueMsg: $('continue-msg'), btnContinueNo: $('btn-continue-no'), btnCloseAtt: $('btn-close-att'),
    btnDex: $('btn-dex'), dex: $('dex'), dexList: $('dex-list'), btnCloseDex: $('btn-close-dex'), btnRetry: $('btn-retry'), btnResultMenu: $('btn-result-menu'),
  };
  let shownTower = null;
  let lastLives = null;
  let lastGold = null;

  // 같은 애니메이션을 연달아 다시 재생할 수 있도록 클래스를 뺐다가 다시 넣는다
  const replay = (node, cls) => {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  };
  const icons = bakeAnimals();
  // 매끈한 정령 그림은 줄여 보일 때 도트처럼 깨지지 않게 한다
  const smoothCss = (c) => (isSmooth(c) ? ';image-rendering:auto' : '');

  // 글자 바꾸기: 이모지는 도트 아이콘으로 바꿔 넣는다(ui/icons.js)
  const setText = setRich;
  // 처음부터 있는 이모지 버튼들도 도트 아이콘으로

  // 패널: 소환 버튼과, 무엇이 나올 수 있는지 보여주는 동물 안내
  const summon = document.createElement('button');
  summon.type = 'button';
  summon.id = 'btn-summon';
  summon.className = 'summon-btn';
  summon.innerHTML = iconize(`<span class="label">${t('hud.summon')}</span><span class="cost"></span>`);
  summon.addEventListener('click', () => handlers.onSummon());
  const summonCostEl = summon.querySelector('.cost');
  // 신화 조합 버튼: 만들 수 있는 신화가 있으면 반짝인다
  const mythicBtn = document.createElement('button');
  mythicBtn.type = 'button';
  mythicBtn.id = 'btn-mythic';
  mythicBtn.className = 'mythic-btn';
  setText(mythicBtn, t('hud.mythic'));
  mythicBtn.addEventListener('click', () => handlers.onOpenMythic());
  // 다음 웨이브: 둥근 버튼, 남은 시간만큼 금빛 고리가 줄어든다(§71). 기다리는 동안 누르면 바로 시작하고 남은 초만큼 골드
  const waveBtn = document.createElement('button');
  waveBtn.type = 'button';
  waveBtn.id = 'btn-wave';
  waveBtn.className = 'wave-btn';
  waveBtn.innerHTML = '<span class="wave-in"><span class="wave-ico"></span><span class="wave-left"></span><span class="wave-bonus"></span></span>';
  const waveIco = waveBtn.querySelector('.wave-ico');
  const waveLeft = waveBtn.querySelector('.wave-left');
  const waveBonus = waveBtn.querySelector('.wave-bonus');
  el.btnWave = waveBtn;
  // 운 시험(§81): 둥근 버튼. 누르면 확률이 적힌 창이 열린다
  const luckBtn = document.createElement('button');
  luckBtn.type = 'button';
  luckBtn.id = 'btn-luck';
  luckBtn.className = 'luck-btn';
  luckBtn.innerHTML = '<span class="luck-ico"></span><span class="luck-cost"></span>';
  luckBtn.setAttribute('aria-label', t('luck.title'));
  luckBtn.addEventListener('click', () => handlers.onOpenLuck());
  const luckCostEl = luckBtn.querySelector('.luck-cost');
  setText(luckBtn.querySelector('.luck-ico'), '⭐');
  // 아래 받침의 행동 줄: 신화(둥근) · 소환(큰) · 다음 웨이브(둥근)
  const leftCol = document.createElement('div');
  leftCol.className = 'panel-left dock-actions';
  leftCol.append(mythicBtn, summon, luckBtn, waveBtn);
  const mythicIcons = bakeMythics();
  // 동물별 강화 버튼: 누르면 그 동물 전체가 강해진다
  const upgrades = document.createElement('div');
  upgrades.className = 'upgrades';
  const upTitle = document.createElement('p');
  upTitle.className = 'up-title';
  setText(upTitle, t('hud.upgradesTitle'));
  upgrades.appendChild(upTitle);
  const upgradeButtons = {};
  for (const id of Object.keys(TOWERS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'upgrade-btn';
    b.dataset.type = id;
    b.title = t('hud.upgrade', { name: towerName(id) });
    // 그림 중심 카드(§60): 큰 동물 그림 위에 레벨 딱지, 아래(옆)에 비용. 이름은 넓은 화면에서만 작게
    b.innerHTML = `<span class="up-art"><span class="icon" style="background-image:url(${icons[id][2].toDataURL()})${smoothCss(icons[id][2])}"></span><span class="up-level"></span><span class="up-mythic" hidden></span></span>`
      + `<span class="up-text"><span class="up-name">${towerName(id)}</span><span class="up-cost"></span></span>`;
    b.addEventListener('click', () => handlers.onUpgradeAnimal(id));
    upgrades.appendChild(b);
    upgradeButtons[id] = { button: b, level: b.querySelector('.up-level'), cost: b.querySelector('.up-cost'), mythic: b.querySelector('.up-mythic'), shownMythic: '' };
  }
  const hint = document.createElement('p');
  hint.className = 'hint';
  // 늘 떠 있던 안내 문구는 뺐다(튜토리얼이 알려 준다). 고른 카드가 있을 때만 이 자리에 보인다
  const HINT = '';
  hint.hidden = true;
  el.panel.append(leftCol, upgrades, hint);
  let shownChoices = '';
  let shownTaken = '';

  // 웨이브 사이 카드 3장. 같은 카드가 계속 나와 있으면 다시 만들지 않는다
  function renderCards(game) {
    const key = game.cardChoices ? game.cardChoices.join(',') : '';
    el.cardPick.hidden = !key;
    if (key === shownChoices) return;
    shownChoices = key;
    el.cardList.replaceChildren(...(game.cardChoices ?? []).map((id, i) => {
      const card = CARDS[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.dataset.card = id;
      b.innerHTML = `<span class="card-key">${i + 1}</span><span class="card-icon">${iconize(card.icon)}</span>`
        + `<span class="card-name">${cardName(id)}</span><span class="card-desc">${cardDesc(id)}</span>`;
      b.addEventListener('click', () => handlers.onPickCard(id));
      return b;
    }));
  }

  // 처음 각성한 동물의 특성 두 개. 같은 동물을 묻는 동안은 다시 만들지 않는다
  let shownTraitPick = '';
  function renderTraitPick(game) {
    const type = game.traitChoice ?? '';
    el.traitPick.hidden = !type;
    if (type === shownTraitPick) return;
    shownTraitPick = type;
    if (!type) return;
    const name = towerName(type);
    el.traitHead.replaceChildren();
    const art = dexArt(type, 56);
    art.className = 'trait-art';
    const h = document.createElement('h2');
    setText(h, t('trait.title', { name }));
    const sub = document.createElement('p');
    sub.className = 'trait-sub';
    setText(sub, t('trait.sub', { name }));
    el.traitHead.append(art, h, sub);
    el.traitList.replaceChildren(...['a', 'b'].map((key, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.dataset.trait = key;
      b.innerHTML = `<span class="card-key">${i + 1}</span><span class="card-icon">${iconize(TRAITS[type][key].icon)}</span>`
        + `<span class="card-name">${traitName(type, key)}</span><span class="card-desc">${traitDesc(type, key)}</span>`;
      b.addEventListener('click', () => handlers.onPickTrait(key));
      return b;
    }));
  }

  // 고른 카드는 패널 아래 안내 문구 자리에 아이콘과 개수로 보여준다
  function renderTaken(game) {
    const counts = {};
    for (const id of game.cardsTaken) counts[id] = (counts[id] ?? 0) + 1;
    const text = Object.entries(counts).map(([id, n]) => `${CARDS[id].icon}${n > 1 ? `×${n}` : ''}`).join(' ');
    if (text === shownTaken) return;
    shownTaken = text;
    setText(hint, text ? t('hud.cardsTaken', { list: text }) : HINT);
    hint.hidden = !text;
    hint.title = Object.keys(counts).map(cardName).join(', ');
  }

  // 신화 조합표: 신화마다 재료 칸(있으면 ✔)과 만들기 버튼
  const mythicRows = {};
  for (const [id, def] of Object.entries(MYTHICS)) {
    const row = document.createElement('div');
    row.className = 'mythic-row';
    row.dataset.mythic = id;
    const mats = def.recipe.map((type, i) => {
      const stage = stageName(RECIPE_LEVELS[i]);
      return `<span class="mat" data-slot="${i}"><span class="icon" style="background-image:url(${icons[type][2].toDataURL()})${smoothCss(icons[type][2])}"></span>`
        + `<span class="mat-name">${t('mythic.material', { stage, animal: towerName(type) })}</span><span class="mat-ok"></span></span>`;
    }).join('<span class="plus">+</span>');
    row.innerHTML = `<span class="m-icon" style="background-image:url(${mythicIcons[id].toDataURL()})"></span>`
      + `<span class="m-body"><span class="m-name">${iconize(def.icon)} ${mythicName(id)}</span><span class="m-desc">${mythicDesc(id)}</span>`
      + `<span class="mats">${mats}</span></span><button type="button" class="btn primary m-make">${t('mythic.make')}</button>`;
    row.querySelector('.m-make').addEventListener('click', () => handlers.onCraft(id));
    el.mythicList.appendChild(row);
    mythicRows[id] = { make: row.querySelector('.m-make'), oks: [...row.querySelectorAll('.mat')] };
  }
  el.btnCloseMythic.addEventListener('click', () => handlers.onCloseMythic());

  function renderMythics(game, open) {
    el.mythicPick.hidden = !open;
    let any = false;
    for (const [id, r] of Object.entries(mythicRows)) {
      const ok = canCraft(game, id);
      any ||= ok;
      if (!open) continue;
      const { main, subs } = findMaterials(game, id);
      [main, ...subs].forEach((tw, i) => {
        r.oks[i].classList.toggle('have', !!tw);
        setText(r.oks[i].querySelector('.mat-ok'), tw ? '✔' : '✖');
      });
      r.make.disabled = !ok;
    }
    mythicBtn.classList.toggle('ready', any);
    mythicBtn.disabled = game.status !== 'running';
  }

  // 진행 중인 미션: 맵 위쪽 띠에 목표·진행·보상·남은 웨이브
  const missionGoal = el.mission.querySelector('.m-goal');
  const missionMeta = el.mission.querySelector('.m-meta');
  const rewardText = (r) => [
    r.gold && `🪙${r.gold}`, r.lives && `❤️+${r.lives}`, r.summons && t('mission.summons', { n: r.summons }), r.upgrade && t('mission.upgrade'),
  ].filter(Boolean).join(' ');
  let missionDim = null;
  function renderMission(game) {
    const m = game.mission;
    el.mission.hidden = !m || game.status !== 'running';
    if (!m) return;
    const goal = `🎯 ${missionLabel(m)}`;
    // 새 미션은 또렷하게 보였다가 3초 뒤 반쯤 흐려져 아래 칸을 가리지 않는다 (§86)
    if (missionGoal.dataset.goal !== goal) {
      missionGoal.dataset.goal = goal;
      el.mission.classList.remove('dim');
      clearTimeout(missionDim);
      missionDim = setTimeout(() => el.mission.classList.add('dim'), 3000);
    }
    setText(missionGoal, goal);
    const left = Math.max(1, m.deadline - Math.max(1, game.waveNumber) + 1);
    setText(missionMeta, t('mission.reward', { reward: rewardText(m.reward), left }));
  }

  el.btnContinue.addEventListener('click', () => handlers.onContinue());
  el.btnPlay.addEventListener('click', () => handlers.onStartMap(el.btnPlay.dataset.map));
  el.btnSound.addEventListener('click', () => handlers.onSound());
  el.btnMusic.addEventListener('click', () => handlers.onMusic());
  el.btnWave.addEventListener('click', () => handlers.onCallWave());
  el.btnSpeed.addEventListener('click', () => handlers.onSpeed());
  el.btnPause.addEventListener('click', () => handlers.onPause());
  el.btnMenu.addEventListener('click', () => handlers.onMenu());
  // 탭 막대 그림: 이모지를 도트 아이콘으로
  for (const node of root.querySelectorAll('.tab-ico')) setText(node, node.textContent.trim());
  el.btnSettings.addEventListener('click', () => { el.settings.hidden = false; });
  el.btnCloseSettings.addEventListener('click', () => { el.settings.hidden = true; });
  el.settings.addEventListener('click', (e) => { if (e.target === el.settings) el.settings.hidden = true; });
  el.setMusic.addEventListener('click', () => handlers.onMusic());
  el.setSound.addEventListener('click', () => handlers.onSound());
  // 소리 스위치(일시정지 창·설정 창): 켜짐·꺼짐
  function paintSound(ui) {
    for (const [btn, on] of [[el.btnSound, ui.sfx], [el.btnMusic, ui.music], [el.setSound, ui.sfx], [el.setMusic, ui.music]]) {
      btn.classList.toggle('off', !on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }
  // 맵 카드 그림: 그 맵의 한지 판을 작게 (한 번 그리면 다시 쓴다)
  const thumbs = {};
  function mapThumb(map) {
    if (!thumbs[map.id]) {
      const cell = 24;
      const c = document.createElement('canvas');
      c.width = map.cols * cell; c.height = map.rows * cell;
      try { drawMinhwaBoard(c.getContext('2d'), map, cell, 1); } catch { /* 그림이 없어도 카드는 보인다 */ }
      thumbs[map.id] = c.toDataURL();
    }
    return thumbs[map.id];
  }
  let lobbySave = null;
  // 넘긴 카드가 가운데 오면 점과 플레이 버튼 글자를 바꾼다
  function focusMap(id, scroll = false) {
    const cards = [...el.maps.querySelectorAll('.map-slide')];
    cards.forEach((c, i) => {
      const on = c.dataset.map === id;
      c.classList.toggle('focus', on);
      el.dots.children[i]?.classList.toggle('on', on);
      // scrollIntoView는 화면 전체까지 밀어 버리므로 맵 줄만 옮긴다
      if (on && scroll) el.maps.scrollLeft = c.offsetLeft - (el.maps.clientWidth - c.offsetWidth) / 2;
    });
    const target = focusTarget(lobbySave, id);
    el.btnPlay.disabled = !target;
    el.btnPlay.dataset.map = target ?? '';
    el.btnPlay.innerHTML = iconize(target
      ? `<span class="c-title">${t('menu.play')}</span><span class="c-sub">${mapName(id)} · ${mapPlace(id)}</span>`
      : `<span class="c-title">🔒</span><span class="c-sub">${t('menu.lockedShort')}</span>`);
    focused = id;
    // 아래 맵 한 줄: 그림·이름·기록·별, 오른쪽 '맵 ▸'
    const map = MAPS.find((m) => m.id === id);
    const rec = lobbySave?.records?.[id];
    el.btnMaps.innerHTML = iconize(`<span class="sp-thumb" style="background-image:url(${mapThumb(map)})">${target ? '' : '🔒'}</span>`
      + `<span class="sp-text"><b>${mapName(id)} · ${mapPlace(id)}</b><small>${!target ? t('menu.lockedShort') : rec ? t('menu.best', { wave: rec.bestWave, max: WAVE_COUNT }) : t('menu.new')}</small></span>`
      + `<span class="sp-stars">${target ? stars(rec?.stars ?? 0) : ''}</span><span class="sp-chip">${t('lobby.mapBtn')} ▸</span>`);
    el.btnMaps.setAttribute('aria-label', `${t('lobby.maps')}: ${mapName(id)} · ${mapPlace(id)}`);
    // 왼쪽 무한 도전: 고른 맵을 한 번 깨서 별이 있어야 열린다
    const open = Boolean(target && rec?.stars);
    el.btnEndless.disabled = !open;
    el.btnEndless.dataset.map = open ? id : '';
    el.btnEndless.innerHTML = iconize(`<span class="rail-ico">${open ? '♾️' : '🔒'}</span><span class="rail-name">${t('lobby.endless')}</span>`
      + `<span class="rail-sub">${open ? (rec.endlessBest ? t('menu.endlessBest', { best: rec.endlessBest }) : t('menu.endlessNew')) : t('lobby.endlessLocked')}</span>`);
  }
  let focused = null;
  let scrollTimer = 0;
  el.maps.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const mid = el.maps.getBoundingClientRect().left + el.maps.clientWidth / 2;
      let best = null; let bestD = Infinity;
      for (const c of el.maps.querySelectorAll('.map-slide')) {
        const r = c.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        if (d < bestD) { bestD = d; best = c; }
      }
      if (best) focusMap(best.dataset.map);
    }, 80);
  }, { passive: true });
  el.btnResume.addEventListener('click', () => handlers.onPause());
  el.btnClosePause.addEventListener('click', () => handlers.onPause());
  el.btnRestart.addEventListener('click', () => handlers.onRestart());
  el.pausePop.addEventListener('click', (e) => { if (e.target === el.pausePop) handlers.onPause(); });
  el.btnSell.addEventListener('click', () => handlers.onSell());
  // 오늘의 도전 창
  el.dailyBanner.addEventListener('click', () => { el.dailyPop.hidden = false; });
  el.btnCloseDaily.addEventListener('click', () => { el.dailyPop.hidden = true; });
  el.dailyPop.addEventListener('click', (e) => { if (e.target === el.dailyPop) el.dailyPop.hidden = true; });
  el.btnDailyGo.addEventListener('click', () => { el.dailyPop.hidden = true; handlers.onStartDaily(); });
  // §93 무대형 로비: 맵 고르기 창, 대표 신수 고르기 창, 옆 아이콘
  el.btnMaps.addEventListener('click', () => {
    el.mapPop.hidden = false;
    requestAnimationFrame(() => focusMap(focused, true));
  });
  const closeMaps = () => { el.mapPop.hidden = true; };
  el.btnCloseMaps.addEventListener('click', closeMaps);
  el.btnMapOk.addEventListener('click', closeMaps);
  el.mapPop.addEventListener('click', (e) => { if (e.target === el.mapPop) closeMaps(); });
  el.btnEndless.addEventListener('click', () => { if (el.btnEndless.dataset.map) handlers.onStartEndless(el.btnEndless.dataset.map); });
  let lead = 'cheonma';
  let lastLooks = '';
  function paintLead() {
    hero.setLead(lead);
    paintMythic(el.profAv, lead);
    el.leadName.innerHTML = `<b>${mythicName(lead)}</b><small>${t('lobby.leadTag')} ✎</small>`;
    el.btnLead.querySelector('.rail-ico').innerHTML = `<canvas width="64" height="64" aria-hidden="true"></canvas>`;
    paintMythic(el.btnLead.querySelector('canvas'), lead);
  }
  function openLead() {
    el.leadList.replaceChildren(...Object.keys(MYTHICS).map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `lead-opt${id === lead ? ' on' : ''}`;
      b.setAttribute('aria-pressed', String(id === lead));
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      paintMythic(c, id);
      const n = document.createElement('span');
      n.textContent = mythicName(id);
      b.append(c, n);
      b.addEventListener('click', () => {
        lead = id;
        handlers.onLead?.(id);
        paintLead();
        el.leadPop.hidden = true;
      });
      return b;
    }));
    el.leadPop.hidden = false;
  }
  for (const b of [el.btnLead, el.btnProf, el.leadName]) b.addEventListener('click', openLead);
  el.btnQuest.querySelector('.rail-ico').innerHTML = iconHTML('quest');
  el.btnAtt.querySelector('.rail-ico').innerHTML = iconHTML('calendar');
  el.btnStarter.querySelector('.rail-ico').innerHTML = iconHTML('gift');

  // 임무 창(§114, §119): 오늘·이번 주 탭, 점수와 상자 셋, 임무 5줄(진행 막대·받기), 모두 받기
  let questSave = null;
  let questDay = null;
  let questTab = 'day';
  let questTimer = 0;
  // 받은 것 글자: 카드·골드·열쇠·다이아
  const gotText = (r) => [...Object.entries(r.cards ?? {}).map(([id, n]) => `${iconOf(id)}${nameOf(id)}×${n}`), r.coins && `🔘${r.coins}`, r.keys && `🔑${r.keys}`, r.dia && `💎${r.dia}`].filter(Boolean).join(' ');
  function paintQuestBadge(save, day) {
    const n = questReadyCount(save, day);
    el.questTag.hidden = !n;
    el.questTag.textContent = String(n);
    const w = questInfo(save, day, 'week'); // 이번 주 점수(§139)
    el.questWeek.textContent = `${w.points}/${w.max}`;
  }
  const questLeft = () => {
    const d = questTab === 'week' ? weekDaysLeft() : 0;
    return t('quest.left', { time: d ? t('quest.dh', { d, h: Number(timeLeft().slice(0, 2)) }) : timeLeft() });
  };
  const tickQuest = () => { const n = el.questPts.querySelector('.pts-left b'); if (n) n.textContent = questLeft(); };
  const chestText = (c) => (c.big ? t('quest.big') : c.coins ? `🔘${c.coins}` : c.dia ? `💎${c.dia}` : c.mythic ? `${iconOf('phoenix')}×${c.mythic}` : t('quest.cards', { n: c.spirit }));
  function renderQuest(msg = '') {
    const info = questInfo(questSave, questDay, questTab);
    for (const tab of el.questTabs.children) {
      const on = tab.dataset.tab === questTab;
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-selected', String(on));
      tab.classList.toggle('has-new', questReadyCount(questSave, questDay, tab.dataset.tab) > 0);
    }
    const big = info.chests.find((c) => c.big);
    el.questBig.hidden = !big;
    el.questBig.classList.toggle('got', !!big?.got);
    if (big) {
      el.questBig.innerHTML = iconize(`<span class="wk-ico">${big.got ? '✔' : '🎁'}</span><div><b>${t(big.got ? 'quest.bigGot' : 'quest.bigHow')}</b>`
        + `<div class="wk-rw"><span>💎${big.dia}</span><span>${iconOf('phoenix')}×${big.mythic}</span><span>🔑${big.keys}</span></div></div>`);
    }
    el.questPts.innerHTML = iconize(`<div class="pts-hd"><span>${t(`quest.score.${questTab}`, { n: info.points, max: info.max })}</span><span class="pts-left">⏱<b>${questLeft()}</b></span></div>`
      + `<div class="pts-track"><i style="width:${(info.points / info.max) * 100}%"></i>`
      + info.chests.map((c) => `<button type="button" class="pts-chest${c.ready ? ' ready' : ''}${c.got ? ' got' : ''}" style="left:${(c.points / info.max) * 100}%"${c.ready ? '' : ' disabled'}>🎁<small>${chestText(c)}</small></button>`).join('')
      + '</div>');
    el.questPts.querySelectorAll('.pts-chest').forEach((b, i) => {
      b.setAttribute('aria-label', t('quest.chest', { n: info.chests[i].points }));
      b.addEventListener('click', () => handlers.onQuest?.('chest', questTab, i));
    });
    el.questList.replaceChildren(...info.list.map((q, i) => {
      const row = document.createElement('div');
      row.className = `ach-row quest-row${q.done && !q.got ? ' ready' : ''}${q.got ? ' done' : ''}`;
      row.dataset.id = q.id;
      const pt = t('quest.pt', { n: QUEST_POINT });
      const side = q.got ? '<span class="ach-ok">✔</span>'
        : q.done ? `<button type="button" class="btn primary ach-claim">${t('ach.claim')}<small>${pt}</small></button>`
          : `<span class="ach-rw">${pt}</span>`;
      row.innerHTML = iconize(`<span class="ach-icon">${q.icon}</span><div class="ach-info">`
        + `<div class="dex-name">${t(`quest.${q.id}`, { goal: q.goal })}${q.fresh ? `<span class="wk-new">${t('quest.fresh')}</span>` : ''}</div>`
        + `<div class="dex-bar"><span style="width:${(q.have / q.goal) * 100}%"></span></div>`
        + `<div class="dex-sub">${q.have}/${q.goal}</div></div>${side}`);
      row.querySelector('.ach-claim')?.addEventListener('click', () => handlers.onQuest?.('claim', questTab, i));
      return row;
    }));
    el.btnQuestAll.hidden = !questReadyCount(questSave, questDay, questTab);
    setRich(el.questMsg, msg);
  }
  function closeQuest() { el.quest.hidden = true; clearInterval(questTimer); }
  el.btnQuest.addEventListener('click', () => {
    questTab = !questReadyCount(questSave, questDay, 'day') && questReadyCount(questSave, questDay, 'week') ? 'week' : 'day';
    renderQuest();
    el.quest.hidden = false;
    clearInterval(questTimer);
    questTimer = setInterval(tickQuest, 1000);
  });
  for (const tab of el.questTabs.children) tab.addEventListener('click', () => { questTab = tab.dataset.tab; renderQuest(); });
  el.btnQuestAll.addEventListener('click', () => handlers.onQuest?.('all', questTab, 0));
  el.btnCloseQuest.addEventListener('click', closeQuest);
  el.quest.addEventListener('click', (e) => { if (e.target === el.quest) closeQuest(); });

  // 출석 보상 창(§102): 7일 칸(받은 칸은 ✔, 오늘 칸은 테두리), 누적 출석 막대, 받기 단추
  let attSave = null;
  let attToday = null;
  let attAutoDay = null; // 그날 자동으로 한 번 열었는지
  const attLine = (r) => [r.mythic && t('att.beast', { n: r.mythic }), r.spirit && t('att.spirit', { n: r.spirit }), r.coins && `🔘${r.coins}`].filter(Boolean).join(' + ');
  const attIcon = (r) => (r.mythic ? iconOf('phoenix') : r.spirit ? iconOf('squirrel') : '🔘');
  function paintAttBadge(save, today) {
    el.attDot.hidden = !attInfo(save, today).ready;
  }
  function renderAtt(msg = '') {
    const info = attInfo(attSave, attToday);
    const claimedInRow = info.ready ? info.dayIndex : (info.dayIndex === 0 ? ATT_DAYS.length : info.dayIndex);
    el.attGrid.replaceChildren(...ATT_DAYS.map((r, i) => {
      const got = i < claimedInRow;
      const now = info.ready && i === info.dayIndex;
      const c = document.createElement('div');
      c.className = `att-cell${got ? ' got' : ''}${now ? ' now' : ''}${i === ATT_DAYS.length - 1 ? ' big' : ''}`;
      c.innerHTML = iconize(`<b>${t('att.day', { n: i + 1 })}</b><span class="att-ico">${attIcon(r)}</span><small>${attLine(r)}</small>${got ? '<span class="att-ok">✔</span>' : ''}`);
      return c;
    }));
    const pct = Math.min(100, (info.inCycle / ATT_CYCLE) * 100);
    el.attSum.innerHTML = iconize(`<div class="att-head"><b>${t('att.total', { n: info.total })}</b><span>${t('att.next', { day: info.next.day })}</span></div>`
      + `<div class="dex-bar att-bar"><span style="width:${pct}%"></span>${ATT_MILESTONES.map((m) => `<i style="left:${(m.day / ATT_CYCLE) * 100}%">${m.day <= info.inCycle ? '✔' : '🎁'}</i>`).join('')}</div>`
      + `<div class="att-ms">${ATT_MILESTONES.map((m) => `<span>${t('att.ms', { day: m.day })}: ${attLine(m)}</span>`).join('')}</div>`);
    setText(el.attMsg, msg);
    setText(el.btnAttClaim, info.ready ? t('att.claim', { n: info.dayIndex + 1 }) : t('att.done'));
    el.btnAttClaim.disabled = !info.ready;
    // 오늘 받은 뒤 광고로 한 번 더(§103)
    el.btnAttAd.hidden = info.ready || !info.last || !adsToday(attSave, attToday).attDouble;
    setText(el.btnAttAd, t(adKey('ad.att')));
    el.btnAttAd.disabled = false;
  }
  function openAtt() {
    renderAtt();
    el.att.hidden = false;
  }
  el.btnAtt.addEventListener('click', openAtt);
  el.btnAttClaim.addEventListener('click', () => handlers.onClaimAtt?.(attToday));
  el.btnAttAd.addEventListener('click', () => { el.btnAttAd.disabled = true; handlers.onAdAtt?.(attToday); });
  el.btnCloseAtt.addEventListener('click', () => { el.att.hidden = true; });
  el.att.addEventListener('click', (e) => { if (e.target === el.att) el.att.hidden = true; });
  el.btnCloseLead.addEventListener('click', () => { el.leadPop.hidden = true; });
  el.leadPop.addEventListener('click', (e) => { if (e.target === el.leadPop) el.leadPop.hidden = true; });
  // 오늘의 도전 남은 시간: 로비가 보일 때만 1초마다
  let clock = 0;
  const tick = () => {
    const tm = el.dailyBanner.querySelector('.rail-time');
    if (tm) tm.textContent = timeLeft();
    if (attToday && today() !== attToday) handlers.onNewDay?.(); // 자정이 지나면 임무·출석·오늘의 상점을 새로
  };

  // 운 시험 창
  el.btnCloseLuck.addEventListener('click', () => handlers.onCloseLuck());
  el.luckPop.addEventListener('click', (e) => { if (e.target === el.luckPop) handlers.onCloseLuck(); });
  el.btnLuckBet.addEventListener('click', () => handlers.onLuck());
  el.btnCloseInfo.addEventListener('click', () => handlers.onCloseInfo());
  el.btnRetry.addEventListener('click', () => handlers.onRetry());
  el.btnResultMenu.addEventListener('click', () => handlers.onMenu());

  // 로비 오늘의 도전 띠와 창: 맵·규칙·길이·보상·연속 일수
  function renderDaily(save, today) {
    const d = dailyFor(today);
    const rule = DAILY_RULES[d.rule];
    const map = MAPS[d.mapIndex];
    const done = save.daily?.last === today;
    const streak = dailyStreak(save, today);
    el.dailyBanner.classList.toggle('done', done);
    // 왼쪽 동그란 아이콘: 과녁, 자정까지 남은 시간(다 했으면 완료), 이름, 안 했으면 빨간 점
    el.dailyBanner.innerHTML = iconize(`<span class="rail-ico">🎯</span>`
      + `<span class="rail-time${done ? ' done' : ''}">${done ? t('lobby.dailyDone') : timeLeft()}</span>`
      + `<span class="rail-name">${t('lobby.daily')}</span>${done ? '' : '<span class="rail-dot"></span>'}`);
    el.dailyBanner.setAttribute('aria-label', `${t('daily.tag')}: ${mapName(map.id)}, ${ruleName(d.rule)}`.replace(/[^\p{L}\p{N}\s:,.+%-]/gu, '').trim());
    setText(el.dailyDate, today);
    const row = (k, v) => `<dt>${t(k)}</dt><dd>${v}</dd>`;
    el.dailyRows.innerHTML = iconize(row('daily.map', `${mapName(map.id)} · ${mapPlace(map.id)}`)
      + row('daily.rule', `${rule.icon} <b>${ruleName(d.rule)}</b><small>${ruleDesc(d.rule)}</small>`)
      + row('daily.length', t('daily.waves', { n: DAILY_WAVES }))
      + row('daily.reward', done ? t('daily.rewardDone') : t('daily.rewardText', { coins: DAILY_REWARD }))
      + row('daily.streakRow', t('daily.streakText', { n: streak, goal: DAILY_STREAK_GOAL })));
    setText(el.btnDailyGo, t(done ? 'daily.again' : 'daily.go'));
  }

  // 운 시험 창: 확률과 거는 골드
  let shownLuck = '';
  function renderLuck(game, open, cost) {
    el.luckPop.hidden = !open;
    if (!open) { shownLuck = ''; return; }
    const key = `${lang()}:${cost}`;
    if (key === shownLuck) return;
    shownLuck = key;
    const pa = Math.round(CONFIG.luckAwaken * 100);
    const pb = Math.round(CONFIG.luckAdult * 100);
    const li = (cls, text) => `<li class="${cls}">${richText(text)}</li>`;
    el.luckOdds.innerHTML = li('odd-awaken', t('luck.oddAwaken', { p: pa, stage: stageName(3) }))
      + li('odd-adult', t('luck.oddAdult', { p: pb, stage: stageName(2) }))
      + li('odd-miss', t('luck.oddMiss', { p: 100 - pa - pb }));
    setText(el.btnLuckBet, t('luck.bet', { cost }));
  }

  // 전투 화면 위쪽: 오늘의 도전이면 규칙 딱지
  let shownRule = null;
  function renderRuleChip(game) {
    const id = game.daily?.rule ?? null;
    if (id === shownRule) return;
    shownRule = id;
    el.ruleChip.hidden = !id;
    if (id) {
      setText(el.ruleChip, `${DAILY_RULES[id].icon} ${ruleName(id)}`);
      el.ruleChip.title = ruleDesc(id);
    }
  }

  function statsLine(game, tower) {
    const s = effectiveStats(game, tower);
    const parts = [
      t('stat.damage', { value: s.damage < 10 ? Math.round(s.damage * 10) / 10 : Math.round(s.damage) }),
      s.range ? t('stat.range', { value: s.range.toFixed(1) }) : t('stat.rangeAll'),
      t('stat.speed', { value: (1 / s.cooldown).toFixed(1) }),
    ];
    parts.push(t('stat.crit', { pct: Math.round(s.critChance * 100), mult: s.critMult }));
    if (s.splash) parts.push(t('stat.splash', { value: s.splash.toFixed(1) }));
    if (s.shots) parts.push(t('stat.shots', { value: s.shots }));
    if (s.burnDps) parts.push(t('stat.burn', { value: Math.round(s.burnDps) }));
    if (s.slowFactor) parts.push(t('stat.slow', { value: Math.round((1 - s.slowFactor) * 100) }));
    if (s.poisonDps) parts.push(t('stat.poison', { value: s.poisonDps < 10 ? Math.round(s.poisonDps * 10) / 10 : Math.round(s.poisonDps) }));
    if (s.bossMult) parts.push(t('stat.boss', { value: s.bossMult }));
    if (!tower.mythic && TOWERS[tower.type].groundOnly) parts.push(t('stat.groundOnly'));
    return parts.join(' · ');
  }

  // 신수 별과 먹인 만큼(§89)
  function starText(tw) {
    const stars = tw.stars ?? 0;
    return t('info.stars', { stars, exp: Math.floor(tw.exp ?? 0), need: stars < MAX_STARS ? STAR_EXP[stars] : 0 });
  }
  const powerLine = (tw) => `${(tw.stars ?? 0) >= MAX_STARS ? '✨' : '🔒'} ${t('info.power', { text: t(`power.${tw.type}`) })}`;

  // 무슨 효과인지 짧은 한 줄(§121)
  // 필살기 한 줄(§129): 이름과 효과
  const skillLine = (id) => `⚡ ${t('skill.info', { name: t(`skill.${id}`), text: t(`skillDesc.${id}`, SKILLS[id]) })}`;
  function effectLine(game, tw) {
    const s = effectiveStats(game, tw);
    const r1 = (v) => Math.round(v * 10) / 10;
    return t(`eff.${tw.type}`, {
      slowDuration: r1(s.slowDuration), poisonDuration: r1(s.poisonDuration), burnTime: r1(s.burnTime), stunTime: r1(s.stunTime),
      stun: Math.round(s.stunChance * 100), buff: Math.round((s.buffSpeed - 1) * 100), killGold: s.killGold,
    });
  }

  // 정보창은 꼭 필요한 것만(§120): 이름·별, 효과 한 줄, 수치, 특성이나 별 3개 능력, 강화
  function refreshInfo(game) {
    if (!shownTower || !game.towers.includes(shownTower)) {
      shownTower = null;
      el.info.hidden = true;
      return;
    }
    el.info.hidden = false;
    const tw = shownTower;
    setText(el.infoTitle, tw.mythic
      ? t('info.mythic', { icon: MYTHICS[tw.type].icon, name: mythicName(tw.type), stars: starText(tw) })
      : t('info.animal', { name: towerName(tw.type), stage: stageName(tw.level), grade: gradeName(gradeOf(tw)) }));
    const trait = !tw.mythic && game.traits[tw.type];
    const traitLine = trait ? `\n${TRAITS[tw.type][trait].icon} ${traitName(tw.type, trait)}: ${traitDesc(tw.type, trait)}` : '';
    setText(el.infoStats, `${effectLine(game, tw)}\n${statsLine(game, tw)}${tw.mythic ? `\n${skillLine(tw.type)}\n${powerLine(tw)}` : traitLine}`);
    // §92: 신수는 주재료 동물 강화를 받는다는 것을 노란 줄로
    if (tw.mythic) {
      const owner = ownerOf(tw.type);
      const level = game.upgrades[owner] ?? 0;
      setText(el.infoLink, t('info.upgradeLink', { name: towerName(owner), level, pct: Math.round(upgradeBonus(game, owner) * 100) }));
    }
    el.infoLink.hidden = !tw.mythic;
    const noSell = !!ruleOf(game).noSell;
    el.btnSell.disabled = noSell;
    setText(el.btnSell, noSell ? t('info.noSell') : t('info.sell', { gold: Math.floor(tw.invested * CONFIG.sellRate + 1e-9) }));
  }

  const nameOf = unitName;
  const iconOf = (id) => MYTHICS[id]?.icon ?? TOWERS[id].emoji;
  // 도감 그림: 동물은 성체, 신화는 신화 그림
  function artCanvas(src, size) {
    const c = document.createElement('canvas');
    // 정령 그림은 화면 해상도만큼 크게 구워 매끈하게 보이게 한다 (CSS가 크기를 정한다)
    const k = isSmooth(src) ? Math.ceil(window.devicePixelRatio || 1) : 1;
    c.width = size * k; c.height = size * k;
    if (k > 1) c.style.imageRendering = 'auto';
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = isSmooth(src);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, size * k, size * k);
    return c;
  }
  const dexArt = (id, size) => artCanvas(MYTHICS[id] ? bakeMythics()[id] : bakeAnimals()[id][2], size);

  // 메뉴의 도감 창(§98): 정령·신수·요괴 탭, 카드 칸(안 만난 것은 그림자), 누르면 자세히
  let dexSave = { collection: {}, totals: {} };
  let dexTab = 'spirits';
  const SPIRITS = Object.keys(TOWERS);
  const BEASTS = Object.keys(MYTHICS);
  const enemyArt = (id, size) => artCanvas(bakeSprites()[ENEMY_LOOK[id].sprite][0], size);
  const killsOf = (id) => dexSave.totals?.enemyKills?.[id] ?? 0;
  // 만난 정령·신수: 레벨이 있거나 카드가 있으면
  const countOf = (id) => (dexSave.collection?.[id] ?? 0) + (dexSave.dex?.[id] ?? 0);
  // 보상 글자(§126): 카드·골드·열쇠·다이아·칭호. 카드는 받을 그 정령·신수 그림
  const rewardList = (r, title) => [...Object.entries(r.cards ?? {}).map(([id, n]) => `${iconOf(id)}×${n}`), r.coins && `🔘${r.coins}`,
    r.keys && `🔑${r.keys}`, r.dia && `💎${r.dia}`, r.title && title].filter(Boolean).join(' ');
  // 도감은 칭호 이름까지, 업적 줄은 자리가 좁아 메달만
  const msReward = (r) => rewardList(r, `🏅${t(`ttl.${r.title}`)}`);
  let dexMsg = '';
  // 받은 별은 금색, 아직은 회색 (☆ 글자는 글꼴마다 달라 색으로 나눈다)
  const starRow = (i) => [0, 1, 2].map((k) => `<i class="ys${k < i.claimed ? ' on' : ''}">★</i>`).join('');
  function dexTabs() {
    const spiritsHave = SPIRITS.filter((id) => countOf(id)).length;
    const beastsHave = BEASTS.filter((id) => countOf(id)).length;
    const counts = { spirits: [spiritsHave, SPIRITS.length], mythics: [beastsHave, BEASTS.length], yokai: [seenEnemies(dexSave), DEX_ENEMIES.length] };
    for (const tab of el.dexTabs.children) {
      const k = tab.dataset.tab;
      const on = k === dexTab;
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-selected', String(on));
      setText(tab, t('dex.tabCount', { name: t(`dex.tab.${k}`), have: counts[k][0], total: counts[k][1] }));
    }
    const all = SPIRITS.length + BEASTS.length + DEX_ENEMIES.length;
    const pct = Math.round(((spiritsHave + beastsHave + counts.yokai[0]) / all) * 100);
    const total = DEX_IDS.reduce((s, id) => s + dexInfo(dexSave, id).level, 0);
    const sub = dexTab === 'yokai' ? t('dex.yokaiSum', { have: counts.yokai[0], total: DEX_ENEMIES.length }) : t('dex.levelSum', { total, max: DEX_IDS.length * DEX_MAX });
    el.dexSum.innerHTML = `<b>${t('dex.progress', { pct })}</b><div class="dex-bar"><span style="width:${pct}%"></span></div><small></small>`
      + '<div class="dex-score"><b></b><button type="button" class="btn dex-ms"></button></div><small class="dex-msg"></small>';
    setText(el.dexSum.querySelector('small'), sub);
    // 도감 점수와 점수 보상(§110)
    const ms = nextMilestone(dexSave);
    setText(el.dexSum.querySelector('.dex-score b'), t('dex.score', { score: dexScore(dexSave) }));
    const mb = el.dexSum.querySelector('.dex-ms');
    setRich(mb, ms.done ? t('dex.msDone') : ms.ready ? t('dex.msGo', { reward: msReward(ms) }) : t('dex.ms', { score: ms.score, reward: msReward(ms) }));
    mb.disabled = !ms.ready;
    mb.classList.toggle('primary', ms.ready);
    mb.addEventListener('click', () => handlers.onDexMs?.());
    setRich(el.dexSum.querySelector('.dex-msg'), dexMsg);
    dexMsg = '';
    el.dexHelp.hidden = dexTab === 'yokai';
    el.btnDexAll.hidden = !tabIds().some((id) => dexInfo(dexSave, id).ready);
  }
  // 모두 레벨 올리기(§119)가 다루는 칸: 지금 탭의 정령 또는 신수
  const tabIds = () => (dexTab === 'spirits' ? SPIRITS : dexTab === 'mythics' ? BEASTS : []);
  el.btnDexAll.addEventListener('click', () => handlers.onDexAll?.(tabIds()));
  function dexCard(id) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = id;
    const yokai = dexTab === 'yokai';
    const seen = yokai ? killsOf(id) > 0 : countOf(id) > 0;
    b.className = `dex-card${MYTHICS[id] ? ' mythic' : ''}${yokai && ENEMIES[id].boss ? ' boss' : ''}${seen ? '' : ' unseen'}`;
    const art = yokai ? enemyArt(id, 48) : dexArt(id, 48);
    art.className = 'dex-art';
    const name = document.createElement('b');
    // 안 만난 신수·요괴는 이름도 숨긴다 (정령은 처음부터 쓰니 이름은 보인다)
    setText(name, seen || (!yokai && !MYTHICS[id]) ? (yokai ? enemyName(id) : nameOf(id)) : '???');
    const lv = document.createElement('small');
    lv.className = 'dex-lv';
    let stars = null;
    if (yokai) {
      setText(lv, seen ? t('dex.kills', { n: shortNum(killsOf(id)) }) : t('dex.unseen'));
      // 처치 별(§110): 받은 별은 ★, 받을 수 있으면 ★ 딱지
      const si = starInfo(dexSave, id);
      const st = document.createElement('small');
      st.className = 'dex-stars';
      st.innerHTML = starRow(si);
      st.setAttribute('aria-label', `★${si.claimed}/3`);
      stars = st;
      if (si.ready) { b.classList.add('ready'); b.insertAdjacentHTML('beforeend', '<span class="dex-up">★</span>'); }
    }
    else {
      const d = dexInfo(dexSave, id);
      setText(lv, seen ? (d.max ? 'MAX' : `Lv.${d.level}`) : MYTHICS[id] ? t('dex.unseen') : '?');
      // 막대: 다음 레벨에 드는 카드를 얼마나 모았는지. 지금 올릴 수 있으면 UP 딱지(§99)
      b.dataset.pct = String(d.max ? 100 : Math.min(100, Math.round((d.cards / d.needCards) * 100)));
      if (d.ready) { b.classList.add('ready'); b.insertAdjacentHTML('beforeend', '<span class="dex-up">UP</span>'); }
    }
    // 완성(§119): 최고 레벨 정령·신수, 별 3개를 다 받은 요괴는 금테와 왕관
    if (yokai ? starInfo(dexSave, id).claimed >= 3 : dexInfo(dexSave, id).max) { b.classList.add('full'); b.insertAdjacentHTML('beforeend', iconize('<span class="dex-crown">👑</span>')); }
    b.append(art, name, lv);
    if (stars) b.append(stars);
    if (!yokai) {
      const bar = document.createElement('i');
      bar.className = 'dex-mini';
      bar.innerHTML = `<span style="width:${b.dataset.pct}%"></span>`;
      b.append(bar);
    }
    b.addEventListener('click', () => openDexDetail(id));
    return b;
  }
  function renderDex() {
    el.dexDetail.hidden = true;
    el.dexList.hidden = false;
    dexTabs();
    const ids = dexTab === 'spirits' ? SPIRITS : dexTab === 'mythics' ? BEASTS : DEX_ENEMIES;
    el.dexList.classList.toggle('yokai', dexTab === 'yokai');
    el.dexList.replaceChildren(...ids.map(dexCard));
    if (dexTab === 'spirits') el.dexList.append(stageBlock());
  }
  // 정령 단계 도감(§110): 5종×4단계, 판에서 처음 만든 단계가 열린다
  function stageBlock() {
    const wrap = document.createElement('div');
    wrap.className = 'dex-stages';
    wrap.innerHTML = '<b class="dd-title"></b><small></small>';
    setText(wrap.querySelector('b'), t('dex.stages', { have: stagesOpen(dexSave), total: STAGE_SPIRITS.length * STAGES }));
    setText(wrap.querySelector('small'), t('dex.stagesHelp'));
    for (const id of STAGE_SPIRITS) {
      const row = document.createElement('div');
      row.className = 'stage-row';
      for (let k = 0; k < STAGES; k++) {
        const open = stageOpen(dexSave, id, k);
        const cell = document.createElement('span');
        cell.className = `stage-cell${open ? '' : ' unseen'}`;
        cell.dataset.cell = `${id}:${k}`;
        const c = artCanvas(bakeAnimals()[id][k], 40);
        const nm = document.createElement('small');
        setText(nm, open ? stageName(k) : '?');
        cell.setAttribute('aria-label', `${nameOf(id)} ${stageName(k)}${open ? '' : ' ?'}`);
        cell.append(c, nm);
        row.append(cell);
      }
      wrap.append(row);
    }
    return wrap;
  }
  const box = (title, html) => `<div class="dd-box"><b class="dd-title">${title}</b>${html}</div>`;
  let dexScroll = 0;
  function openDexDetail(id) {
    const yokai = dexTab === 'yokai';
    const d = el.dexDetail;
    const scroller = el.dex.querySelector('.dex-inner');
    if (!el.dexList.hidden) dexScroll = scroller.scrollTop;
    d.replaceChildren();
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn dd-back';
    setText(back, t('dex.back'));
    // 별을 받거나 레벨을 올렸을 수 있으니 목록을 새로 그리고(§127), 보던 자리로 돌아간다
    back.addEventListener('click', () => { el.dexSum.hidden = false; el.dexTabs.hidden = false; renderDex(); scroller.scrollTop = dexScroll; });
    const head = document.createElement('div');
    head.className = 'dd-head';
    const seen = yokai ? killsOf(id) > 0 : countOf(id) > 0;
    const art = yokai ? enemyArt(id, 120) : dexArt(id, 120);
    art.className = `dd-art${seen || !MYTHICS[id] && !yokai ? '' : ' unseen'}`;
    const name = document.createElement('h3');
    setText(name, seen || (!yokai && !MYTHICS[id]) ? (yokai ? enemyName(id) : nameOf(id)) : '???');
    head.append(art, name);
    let html = '';
    if (yokai) {
      const def = ENEMIES[id];
      if (def.boss) name.insertAdjacentHTML('beforeend', ` <small class="dd-tag">${t('dex.boss')}</small>`);
      if (!seen) html += `<p class="dd-note">${t('dex.notMet')}</p>`;
      else {
        html += `<p class="dd-lv">${t('dex.killCount', { n: killsOf(id) })}</p>`;
        // 처치 별(§110): 별마다 목표·보상, 받을 수 있으면 받기
        const si = starInfo(dexSave, id);
        const goals = starGoals(id);
        html += `<div class="dd-box dd-stars${si.ready ? ' ready' : ''}"><b class="dd-title">${t('dex.stars')} ${starRow(si)}</b>`
          + goals.map((g, k) => `<div class="dd-star${k < si.claimed ? ' got' : ''}"><span>${t('dex.starGoal', { n: k + 1, goal: g })}</span><span>${k < si.claimed ? '✔' : iconize(msReward(starReward(id, k)))}</span></div>`).join('')
          + (si.ready ? `<button type="button" class="btn primary dd-star-claim">${iconize(t('dex.starClaim', { reward: msReward(starReward(id, si.claimed)) }))}</button>` : '')
          + `${dexMsg ? `<p class="dd-msg">${iconize(dexMsg)}</p>` : ''}</div>`;
        dexMsg = '';
        const about = def.boss ? bossSkill(id) : enemyTip(id);
        if (about) html += box(t('dex.skill'), `<p>${about}</p>`);
        html += box(t('dex.stat', { hp: def.hp, speed: def.speed }), '');
      }
    } else {
      const d = dexInfo(dexSave, id);
      const pct = (lv) => Math.round(lv * DEX_BONUS * 100);
      html += `<p class="dd-lv">${d.max ? 'MAX' : `Lv.${d.level}`}<small>/${DEX_MAX}</small> · ${t('dex.bonus', { pct: pct(d.level) })}</p>`
        + `<div class="dex-bar"><span style="width:${(d.level / DEX_MAX) * 100}%"></span></div>`;
      // 레벨 업 칸(§99): 다음 레벨 보너스, 드는 카드·엽전, 버튼
      if (d.max) html += `<p class="dd-sub">${t('dex.maxLevel')} · ${t('dex.count', { count: d.cards })}</p>`;
      else {
        const coins = dexSave.shop?.coins ?? 0;
        const why = d.ready ? '' : d.cards < d.needCards ? t('dex.notEnoughCards') : t('dex.notEnoughCoins');
        html += `<div class="dd-box dd-up${d.ready ? ' ready' : ''}"><b class="dd-title">${t('dex.upTitle', { from: pct(d.level), to: pct(d.level + 1) })}</b>`
          + `<div class="dd-cost"><span class="${d.cards < d.needCards ? 'short' : ''}">${t('dex.needCards', { have: d.cards, need: d.needCards })}</span>`
          + `<span class="${coins < d.needCoins ? 'short' : ''}">${iconize(`🔘 ${coins}/${d.needCoins}`)}</span></div>`
          + `<button type="button" class="btn primary dd-levelup"${d.ready ? '' : ' disabled'}>${t('dex.levelUp', { to: d.level + 1 })}</button>`
          + `${why ? `<small class="dd-why">${why}</small>` : ''}</div>`;
      }
      if (MYTHICS[id]) {
        html += box(t('dex.story'), `<p>${t(`story.${id}`)}</p><p>${mythicDesc(id)}</p>`);
        html += box(t('dex.recipe'), `<div class="dd-row">${MYTHICS[id].recipe.map((m, i) => `<span class="dd-stage" data-art="${m}:${RECIPE_LEVELS[i]}"><small>${towerName(m)}</small></span>`).join('')}</div>`);
        html += box(t('skill.tag'), `<p>${t('skill.info', { name: t(`skill.${id}`), text: t(`skillDesc.${id}`, SKILLS[id]) })}</p>`);
        html += box(t('dex.power'), `<p>${iconize(t(`power.${id}`))}</p>`);
      } else {
        html += box(t('dex.grow'), `<div class="dd-row">${[0, 1, 2, 3].map((k) => `<span class="dd-stage" data-art="${id}:${k}"><small>${stageName(k)}</small></span>`).join('')}</div>`);
        html += box(t('dex.story'), `<p>${t(`story.${id}`)}</p>`);
        html += `<div class="dd-box dex-traits"><b class="dd-title">${iconize(t('dex.traits'))}</b>`
          + ['a', 'b'].map((k) => `<div class="dex-trait">${iconize(TRAITS[id][k].icon)}<span><b>${traitName(id, k)}</b> ${traitDesc(id, k)}</span></div>`).join('') + '</div>';
        const uses = BEASTS.filter((m) => MYTHICS[m].recipe.includes(id));
        html += box(t('dex.inMythics'), `<div class="dd-row">${uses.map((m) => `<span class="dd-stage" data-art="${m}"><small>${mythicName(m)}</small></span>`).join('')}</div>`);
      }
    }
    const body = document.createElement('div');
    body.className = 'dd-body';
    body.innerHTML = html;
    // 작은 그림 칸: data-art="동물:단계" 또는 "신수"
    for (const s of body.querySelectorAll('.dd-stage')) {
      const [aid, stage] = s.dataset.art.split(':');
      const c = stage === undefined ? dexArt(aid, 52) : artCanvas(bakeAnimals()[aid][Number(stage)], 52);
      c.className = 'dd-mini';
      s.prepend(c);
    }
    body.querySelector('.dd-levelup')?.addEventListener('click', () => handlers.onDexLevelUp?.(id));
    body.querySelector('.dd-star-claim')?.addEventListener('click', () => handlers.onClaimStar?.(id));
    d.append(back, head, body);
    el.dexList.hidden = true;
    el.dexSum.hidden = true;
    el.dexTabs.hidden = true;
    el.dexHelp.hidden = true;
    d.hidden = false;
    scroller.scrollTop = 0;
  }
  for (const tab of el.dexTabs.children) tab.addEventListener('click', () => { dexTab = tab.dataset.tab; renderDex(); });
  el.btnDex.addEventListener('click', () => {
    el.dexSum.hidden = false; el.dexTabs.hidden = false;
    renderDex(); el.dex.hidden = false;
  });
  el.btnCloseDex.addEventListener('click', () => { el.dex.hidden = true; });
  el.dex.addEventListener('click', (e) => { if (e.target === el.dex) el.dex.hidden = true; });

  // 로비의 도감 빨간 점(§99): 지금 레벨 업할 수 있는 칸이 있으면
  function paintDexBadge(save) {
    el.dexDot.hidden = !dexReadyCount(save);
  }

  // 로비의 업적 빨간 점·받을 보상 숫자: 받을 수 있는 단계와 열 수 있는 상자 수
  function paintAchBadge(save) {
    const n = newAchCount(save);
    el.achDot.hidden = !n;
  }

  // 업적 창(§98, §109 단계 I~V): 점수·상자, 갈래 탭, 줄마다 단계·진행 막대·받기 버튼
  // 신수별(made_*)·맵별(map_*) 줄은 이름을 넣어 한 글자 틀로 쓴다
  const achName = (id) => (id.startsWith('made_') ? t('ach.made', { name: mythicName(id.slice(5)) })
    : id.startsWith('map_') ? t('ach.map', { name: mapPlace(id.slice(4)) }) : t(`ach.${id}`));
  const achDesc = (id, goal) => (id.startsWith('made_') ? t('ach.made.desc', { name: mythicName(id.slice(5)), goal })
    : id.startsWith('map_') ? t('ach.map.desc', { goal }) : t(`ach.${id}.desc`, { goal }));
  let achSave = null;
  let achTab = 'battle';
  const achRewardText = (r) => rewardList(r, '🏅');
  function renderAch(msg = '') {
    const points = achPoints(achSave);
    const chest = nextChest(achSave);
    const total = tierCount();
    const pct = chest.done ? 100 : Math.min(100, (points / chest.points) * 100);
    el.achSum.innerHTML = `<b></b><div class="dex-bar"><span style="width:${pct}%"></span></div><button type="button" class="btn ach-chest"></button>`;
    setText(el.achSum.querySelector('b'), t('ach.points', { points, have: claimedTiers(achSave), total }));
    const cb = el.achSum.querySelector('.ach-chest');
    setRich(cb, chest.done ? t('ach.chestDone') : chest.ready ? t('ach.chestGo', chest) : t('ach.chest', chest));
    cb.disabled = !chest.ready;
    cb.classList.toggle('primary', chest.ready);
    cb.addEventListener('click', () => handlers.onClaimChest?.());
    for (const tab of el.achTabs.children) {
      const on = tab.dataset.tab === achTab;
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-selected', String(on));
      const n = claimable(achSave).filter((x) => ACHIEVEMENTS.find((a) => a.id === x.id).cat === tab.dataset.tab).length;
      tab.classList.toggle('has-new', n > 0);
    }
    const all = newAchCount(achSave);
    el.btnAchAll.hidden = !all;
    setText(el.btnAchAll, t('ach.claimAll', { count: all }));
    const lines = ACHIEVEMENTS.filter((a) => a.cat === achTab);
    // 받을 수 있는 줄이 위로, 다 받은 줄은 아래로
    const rank = (a) => { const p = progressOf(achSave, a.id); return p.ready ? 0 : p.done ? 2 : 1; };
    lines.sort((a, b) => rank(a) - rank(b));
    el.achList.replaceChildren(...lines.map((a) => {
      const p = progressOf(achSave, a.id);
      const row = document.createElement('div');
      row.className = `ach-row${p.ready ? ' ready' : ''}${p.done ? ' done' : ''}`;
      row.dataset.id = a.id;
      const tier = Math.min(p.tier, p.tiers - 1);
      const roman = p.tiers > 1 ? ` <em class="ach-tier">${ROMAN[tier]}</em>` : '';
      const reward = a.tiers[tier].reward;
      const side = p.ready ? `<button type="button" class="btn primary ach-claim">${t('ach.claim')}<small>${achRewardText(reward)}</small></button>`
        : p.done ? '<span class="ach-ok">✔</span>' : `<span class="ach-rw">${achRewardText(reward)}</span>`;
      row.innerHTML = iconize(`<span class="ach-icon">${a.icon}</span><div class="ach-info">`
        + `<div class="dex-name">${achName(a.id)}${roman}</div>`
        + `<div class="dex-sub">${achDesc(a.id, p.goal)}</div>`
        + `<div class="dex-bar"><span style="width:${Math.min(100, (p.have / p.goal) * 100)}%"></span></div>`
        + `<div class="dex-sub">${shortNum(Math.min(p.have, p.goal))}/${shortNum(p.goal)}</div></div>${side}`);
      row.querySelector('.ach-claim')?.addEventListener('click', () => handlers.onClaimAch?.(a.id));
      return row;
    }));
    setRich(el.achMsg, msg);
  }
  el.btnAchAll.addEventListener('click', () => handlers.onClaimAllAch?.());
  for (const tab of el.achTabs.children) tab.addEventListener('click', () => { achTab = tab.dataset.tab; renderAch(); });
  el.btnAch.addEventListener('click', () => {
    // 받을 것이 있는 갈래부터 연다
    const first = claimable(achSave)[0];
    if (first) achTab = ACHIEVEMENTS.find((a) => a.id === first.id).cat;
    renderAch(); el.ach.hidden = false;
  });
  el.btnCloseAch.addEventListener('click', () => { el.ach.hidden = true; });
  el.ach.addEventListener('click', (e) => { if (e.target === el.ach) el.ach.hidden = true; });

  // 결과 화면의 업적 달성: 이름과 받은 카드
  // 상점 창(§78): 탭마다 물건 칸. 누르면 handlers.onShop(종류, id)로 사거나(무늬는 고르기) 한다
  let shopSave = null;
  let shopTab = 'best';
  const today = () => new Date().toLocaleDateString('sv-SE');
  const coinText = (n) => `🔘 ${n}`;

  // §107 위 자원 막대: 열쇠(남은 시간)·다이아·엽전. 큰 숫자는 12.3K처럼, 그래도 넘치면 글자를 줄인다
  let walletSave = null;
  const mmss = (ms) => { const s2 = Math.ceil(ms / 1000); return `${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, '0')}`; };
  function fitNum(node) {
    const n = node.querySelector('.res-n');
    if (!n || !n.clientWidth) return;
    n.style.fontSize = '';
    let f = parseFloat(getComputedStyle(n).fontSize);
    while (n.scrollWidth > n.clientWidth && f > 10) { f -= 0.5; n.style.fontSize = `${f}px`; }
  }
  function resBadge(node, icon, html, label, extra = '') {
    const key = `${icon}|${html}|${extra}`;
    if (node.__res === key) return;
    node.__res = key;
    node.innerHTML = `${iconHTML(icon)}<span class="res-n">${html}</span><span class="res-plus" aria-hidden="true">+</span>${extra}`;
    node.setAttribute('aria-label', label);
    fitNum(node);
  }
  function paintKeys() {
    if (!walletSave) return;
    const k = keysNow(walletSave);
    resBadge(el.badgeKeys, 'key', `${k.n}<small>/${k.max}</small>`, `${t('lobby.keys')} ${k.n}/${k.max}`,
      k.next ? `<small class="key-time">${mmss(k.next)}</small>` : '');
    if (!el.keyPop.hidden) paintKeyPop();
  }
  // 닉네임이 길면 글자를 줄여 끝까지 보이게 한다(§118: 옆에 경험치 막대가 있어 자리가 좁다)
  function fitName() {
    const n = el.nmText;
    n.style.fontSize = '';
    for (let px = 15; px >= 9 && n.scrollWidth > n.clientWidth; px--) n.style.fontSize = `${px}px`;
  }
  document.fonts?.ready.then(fitName);
  function paintWallet(save) {
    walletSave = save;
    paintKeys();
    const dia = save.dia ?? 0;
    resBadge(el.badgeDia, 'dia', shortNum(dia), `${t('lobby.dia')} ${dia}`);
    resBadge(el.badgeCoins, 'yeopjeon', shortNum(save.shop.coins), `${t('lobby.coins')} ${save.shop.coins}`);
    setText(el.nmText, cleanName(save.name) || t('name.default'));
    // 계정 레벨(§118): 닉네임 옆 막대
    const acc = accInfo(save);
    setText(el.mxLv, `Lv.${acc.level}`);
    setText(el.mxNum, acc.max ? 'MAX' : `${acc.have} / ${acc.need}`);
    el.mxBar.style.width = `${acc.max ? 100 : (acc.have / acc.need) * 100}%`;
    fitName();
    // 칭호(§109): 닉네임 위 작은 색 글씨
    const ttl = ownedTitles(save).includes(save.title) ? save.title : null;
    el.nmTitle.hidden = !ttl;
    el.btnName.classList.toggle('has-title', !!ttl);
    if (ttl) { setText(el.nmTitle, t(`ttl.${ttl}`)); el.nmTitle.style.color = TITLES[ttl].color; }
    if (!el.namePop.hidden) paintTitles();
    // 신수 겉모습(§112): 입은 것이 바뀌면 무대·사진을 다시 그린다
    setWornSkins(save);
    const looks = Object.keys(MYTHICS).map(lookKey).join();
    if (looks !== lastLooks) { lastLooks = looks; paintLead(); }
    // 프로필 테(§111): 대표 신수 사진 둘레
    const fr = FRAMES[save.frame] && (save.frames ?? []).includes(save.frame) ? FRAMES[save.frame] : null;
    el.btnProf.classList.toggle('framed', !!fr);
    if (fr) {
      el.btnProf.style.setProperty('--ring1', fr.ring[0]);
      el.btnProf.style.setProperty('--ring2', fr.ring[1]);
      el.btnProf.style.setProperty('--glow', fr.glow);
    }
    el.btnName.setAttribute('aria-label', `${cleanName(save.name) || t('name.default')} · ${t('lobby.name')}`);
  }
  setInterval(() => { if (walletSave && !document.hidden) paintKeys(); }, 1000);

  // 열쇠 창: short면 "열쇠가 모자라요"
  let keyShort = false;
  function paintKeyPop() {
    const k = keysNow(walletSave);
    setText(el.keyTitle, t(keyShort && k.n < KEY.cost ? 'key.short' : 'key.title'));
    setRich(el.keyNow, `${t('key.now', { n: k.n, max: k.max, cost: KEY.cost })}\n${k.next ? t('key.next', { time: mmss(k.next) }) : t('key.full')}`);
    const left = keyAdsLeft(walletSave, today());
    setRich(el.btnKeyAd, left ? t(adKey('key.ad'), { n: KEY.adGive, left }) : t(adKey('key.adDone')));
    el.btnKeyAd.disabled = !left || k.n >= k.max || el.btnKeyAd.dataset.busy === '1';
    setRich(el.btnKeyFill, t('key.fill', { n: DIA.fill }));
    el.btnKeyFill.disabled = k.n >= k.max;
    el.btnKeyFill.classList.toggle('poor', (walletSave.dia ?? 0) < DIA.fill);
  }
  function openKeyPop(short = false) {
    keyShort = short;
    setText(el.keyMsg, '');
    el.btnKeyAd.dataset.busy = '';
    paintKeyPop();
    el.keyPop.hidden = false;
  }
  el.badgeKeys.addEventListener('click', () => openKeyPop(false));
  el.btnKeyAd.addEventListener('click', () => { el.btnKeyAd.dataset.busy = '1'; el.btnKeyAd.disabled = true; handlers.onKeyAd?.(today()); });
  el.btnKeyFill.addEventListener('click', () => handlers.onKeyFill?.());
  for (const b of [el.btnKeyWait, el.btnCloseKey]) b.addEventListener('click', () => { el.keyPop.hidden = true; });
  el.keyPop.addEventListener('click', (e) => { if (e.target === el.keyPop) el.keyPop.hidden = true; });
  // 다이아·엽전 +: 상점 다이아 탭
  function openDiaShop() {
    openShop('dia');
  }
  el.badgeDia.addEventListener('click', openDiaShop);
  el.badgeCoins.addEventListener('click', openDiaShop);

  // 닉네임 창 + 칭호 고르기(§109): 가진 칭호를 눌러 바로 단다
  function paintTitles() {
    const owned = ownedTitles(walletSave);
    const cur = owned.includes(walletSave.title) ? walletSave.title : null;
    setText(el.titleHelp, t('ttl.help', { n: owned.length, total: TITLE_IDS.length }));
    el.titleList.replaceChildren(...[null, ...owned].map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `ttl-chip${id === cur ? ' on' : ''}`;
      b.dataset.title = id ?? '';
      b.setAttribute('aria-pressed', String(id === cur));
      setText(b, id ? t(`ttl.${id}`) : t('ttl.none'));
      if (id) b.style.color = TITLES[id].color;
      b.addEventListener('click', () => handlers.onTitle?.(id));
      return b;
    }));
  }
  el.nameInput.maxLength = NAME_MAX;
  el.btnName.addEventListener('click', () => {
    el.nameInput.value = cleanName(walletSave?.name);
    el.nameInput.placeholder = t('name.default');
    setText(el.nameHelp, t('name.help'));
    paintTitles();
    el.namePop.hidden = false;
    el.nameInput.focus();
  });
  const saveName = () => {
    const name = cleanName(el.nameInput.value);
    if (!name) { setText(el.nameHelp, t('name.empty')); return; }
    if (badName(name)) { setText(el.nameHelp, t('name.bad')); return; }
    el.namePop.hidden = true;
    handlers.onName?.(name);
  };
  el.btnNameOk.addEventListener('click', saveName);
  el.nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveName(); });
  el.btnCloseName.addEventListener('click', () => { el.namePop.hidden = true; });
  el.namePop.addEventListener('click', (e) => { if (e.target === el.namePop) el.namePop.hidden = true; });
  function discArt(id) {
    const c = document.createElement('canvas');
    c.width = 112; c.height = 72;
    const x = c.getContext('2d');
    const [cx, cy, rx, ry] = [56, 40, 48, 20];
    x.fillStyle = 'rgba(42,36,32,0.3)';
    x.beginPath(); x.ellipse(cx, cy + 4, rx + 2, ry + 3, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = DISC_TINT[id] ?? DISC_TINT.hanji;
    x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill();
    drawDiscPattern(x, id, cx, cy, rx, ry);
    x.strokeStyle = '#2a2420'; x.lineWidth = 4;
    x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.stroke();
    c.className = 'shop-art disc-art';
    return c;
  }
  // 상점 한 칸. cur: coins·dia면 값에 아이콘이 붙고 모자라면 흐리게. was: 할인 전 값, flag: 위 딱지, info: 설명 옆 ⓘ를 눌렀을 때 보일 글
  function shopItem({ art, name, desc = '', price = 0, cur = 'coins', kind, id, state = null, was = 0, flag = '', info = '' }) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'shop-item';
    b.dataset.kind = kind;
    b.dataset.id = id;
    const tag = document.createElement('span');
    tag.className = 'price';
    if (state) {
      b.classList.add(state.cls);
      setText(tag, state.text);
    } else {
      setText(tag, cur === 'dia' ? `💎 ${price}` : coinText(price));
      if (price > (cur === 'dia' ? shopSave.dia ?? 0 : shopSave.shop.coins)) b.classList.add('poor');
      if (was) { const s = document.createElement('s'); s.textContent = String(was); tag.prepend(s); }
    }
    const n = document.createElement('b');
    setText(n, name);
    b.append(art, n);
    if (desc) {
      const d = document.createElement('small');
      setText(d, desc);
      if (info) {
        const i = document.createElement('span');
        i.className = 'odds';
        i.textContent = 'i';
        i.title = info;
        i.addEventListener('click', (e) => { e.stopPropagation(); setText(el.shopMsg, info); });
        d.append(i);
      }
      b.append(d);
    }
    b.append(tag);
    if (flag) { const f = document.createElement('span'); f.className = 'flag'; setText(f, flag); b.append(f); }
    // 신수 고르기 상자(§111)는 눌러서 신수 다섯을 펼치고 접는다
    b.addEventListener('click', () => { if (kind === 'diapickOpen') { pickOpen = !pickOpen; renderShop(); return; } handlers.onShop?.(kind, id); });
    return b;
  }
  let pickOpen = false; // 신수 고르기 상자를 펼쳤는지(§111)
  const shopHead = (title, side = '') => { const h = document.createElement('p'); h.className = 'shop-sec'; h.innerHTML = `<span></span>${side ? '<small></small>' : ''}`; setText(h.firstChild, title); if (side) setText(h.lastChild, side); return h; };
  const shopIco = (name) => { const a = document.createElement('span'); a.className = 'shop-art shop-ico'; a.innerHTML = iconHTML(name); return a; };
  const dexPic = (id) => Object.assign(dexArt(id, 48), { className: 'shop-art' });
  const wearState = (using, owned) => (using ? { cls: 'using', text: t('shop.using') } : owned ? { cls: 'owned', text: t('shop.use') } : null);
  // 가로로 긴 칸(스타터 묶음·월 회원·새로고침): 그림, 글, 초록 단추
  function shopBanner({ cls, art, title, sub, go, id, kind, flag = '', off = false }) {
    const d = document.createElement('div');
    d.className = `shop-banner ${cls}`;
    d.innerHTML = `${flag ? `<span class="flag">${flag}</span>` : ''}<span class="sb-art"></span><div class="sb-main"><b>${title}</b>${iconize(sub)}</div>`;
    d.querySelector('.sb-art').append(art);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sb-go';
    b.id = id;
    setText(b, go);
    b.disabled = off;
    b.addEventListener('click', () => { if (kind === 'roll') { b.disabled = true; handlers.onShopRoll?.(); } else handlers.onShop?.(kind, ''); });
    d.append(b);
    return d;
  }
  // 광고 제거(§137)를 샀으면 '광고 보고'가 없는 글로
  const adKey = (key) => (handlers.adFree?.() ? `${key}.free` : key);
  // 추천(§119): 스타터 묶음, 월 회원, 광고 제거(§137), 오늘의 상점 6칸, 새로고침(§128)
  function shopBest() {
    const day = today();
    const out = [];
    const chips = (list) => `<span class="sb-chips">${list.map((x) => `<span>${x}</span>`).join('')}</span>`;
    if (!cleanBuys(shopSave.buys).starter) {
      out.push(shopBanner({ cls: 'starter', art: dexArt('phoenix', 58), title: t('paid.starter'), flag: t('paid.once'), id: 'btn-buy-starter', kind: 'starter', go: PAID.starter.price,
        sub: chips([`💎${PAID.starter.dia}`, `🔘${PAID.starter.coins.toLocaleString('en-US')}`, t('quest.mythicCards', { n: PAID.starter.mythic })]) }));
    }
    const pass = passInfo(shopSave, day);
    out.push(shopBanner({ cls: 'pass', art: shopIco('dia'), title: t('paid.pass'), id: 'btn-buy-pass', kind: pass.on ? 'passday' : 'pass', off: pass.on && !pass.ready,
      go: pass.on ? t(pass.ready ? 'ach.claim' : 'deal.got') : PAID.pass.price,
      sub: `<small>${pass.on ? t('paid.passLeft', { n: pass.left }) : t('paid.passNow', { dia: PAID.pass.dia })}<br>${t('paid.passDay', { days: PAID.pass.days, gift: `<span class="nw">💎${PAID.pass.dayDia} + 🔑${PAID.pass.dayKeys}</span>` })}</small>` }));
    if (!adFree(shopSave)) {
      out.push(shopBanner({ cls: 'noads', art: shopIco('tv'), title: t('paid.noAds'), flag: t('paid.once'), id: 'btn-buy-noads', kind: 'noAds', go: PAID.noAds.price, sub: `<small>${t('paid.noAdsDesc')}</small>` }));
    }
    const head = shopHead(t('deal.title'), `⏱ ${t('deal.left', { time: timeLeft() })}`);
    head.classList.add('deal-head');
    out.push(head);
    out.push(...dealInfo(shopSave, day).map((x, i) => {
      const got = x.got ? { cls: 'sold', text: t('deal.got') } : null;
      const common = { kind: 'deal', id: String(i), price: x.price, cur: x.cur, was: x.base, flag: x.off ? `-${x.off}%` : t('deal.daily') };
      if (x.kind === 'gift') return shopItem({ ...common, art: shopIco('gift'), name: t('deal.gift'), desc: t('dia.coins', { n: x.n }), state: got ?? { cls: 'free', text: t('deal.free') } });
      if (x.kind === 'keys') return shopItem({ ...common, art: shopIco('key'), name: t('deal.keys', { n: x.n }), desc: t('dia.coinsDesc'), state: got });
      return shopItem({ ...common, art: dexPic(x.id), name: t('shop.card', { name: nameOf(x.id) }), desc: t('deal.n', { n: x.n }), state: got });
    }));
    const left = rollLeft(shopSave, day);
    out.push(shopBanner({ cls: 'roll', art: shopIco('tv'), title: t(adKey('deal.roll')), id: 'btn-shop-roll', kind: 'roll', off: !left, go: t(adKey('ad.watch')),
      sub: `<small>${left ? t('deal.rollLeft', { left }) : t('deal.rollDone')}</small>` }));
    return out;
  }
  // 다이아: 사기(앱에서만 결제, 묶음마다 처음 2배), 바꾸기, 신수 카드 상자
  function shopDia() {
    const odds = t('dia.odds', { list: Object.entries(boxOdds()).map(([id, p]) => `${mythicName(id)} ${p}%`).join(' · ') });
    const dia = (o) => shopItem({ cur: 'dia', ...o });
    return [
      shopHead(t('dia.buy'), DIA_PACKS.some((pk) => firstDouble(shopSave, pk.id)) ? t('dia.firstHelp') : ''),
      ...DIA_PACKS.map((pk) => {
        const two = firstDouble(shopSave, pk.id);
        return dia({ art: shopIco('dia'), name: two ? `${pk.dia} + ${pk.dia}` : t('dia.pack', { n: pk.dia }), desc: pk.bonus ? t('dia.bonus', { n: pk.bonus }) : '', kind: 'diapack', id: pk.id, state: { cls: 'cash', text: pk.price }, flag: two ? t('dia.first') : '' });
      }),
      shopHead(t('dia.spend')),
      dia({ art: shopIco('key'), name: t('dia.fill'), desc: t('dia.fillDesc', { n: keysNow(shopSave).max }), price: DIA.fill, kind: 'diafill', id: 'fill' }),
      dia({ art: shopIco('yeopjeon'), name: t('dia.coins', { n: DIA.coins }), desc: t('dia.coinsDesc'), price: DIA.coinsCost, kind: 'diacoins', id: 'coins' }),
      dia({ art: shopIco('key'), name: t('dia.keyUp', { n: DIA2.keyUpN }), desc: t('dia.keyUpDesc', { from: KEY.max, to: KEY.max + DIA2.keyUpN }), price: DIA2.keyUp, kind: 'keyup', id: 'keyup', state: shopSave.keyUp ? { cls: 'owned', text: t('dia.have') } : null }),
      shopHead(t('shop.mythicCards')),
      dia({ art: shopIco('gift'), name: t('dia.box'), desc: t('dia.boxDesc', { n: DIA.boxCards }), info: odds, price: DIA.boxCost, kind: 'diabox', id: 'box' }),
      dia({ art: shopIco('gift'), name: t('dia.pick'), desc: t('dia.pickDesc', { n: DIA2.pickCards }), price: DIA2.pick, kind: 'diapickOpen', id: 'pick', state: pickOpen ? { cls: 'using', text: '▲' } : null }),
      ...(pickOpen ? Object.keys(MYTHICS).map((id) => dia({ art: dexPic(id), name: mythicName(id), desc: t('deal.n', { n: DIA2.pickCards }), price: DIA2.pick, kind: 'diapick', id })) : []),
    ];
  }
  // 카드·도움: 판 도움(한 번에 하나만), 정령 카드, 신수 카드
  function shopCards() {
    const s = shopSave.shop;
    const card = (id) => shopItem({ art: dexPic(id), name: nameOf(id), desc: t('deal.n', { n: 1 }), price: MYTHICS[id] ? SHOP.cardPrice.mythic : SHOP.cardPrice.animal, kind: 'card', id });
    return [
      shopHead(t('shop.boosts'), t('shop.oneOnly')),
      ...Object.entries(SHOP.boosts).map(([id, b]) => {
        const art = document.createElement('span');
        art.className = 'shop-art shop-ico';
        setText(art, b.icon);
        const state = s.boost === id ? { cls: 'owned', text: t('shop.ready') } : s.boost ? { cls: 'blocked', text: coinText(b.price) } : null;
        return shopItem({ art, name: boostName(id), desc: boostDesc(id), price: b.price, kind: 'boost', id, state });
      }),
      shopHead(t('shop.spiritCards')), ...SPIRITS.map(card),
      shopHead(t('shop.mythicCards')), ...BEASTS.map(card),
    ];
  }
  // 꾸미기: 신수 겉모습(§112), 사진 테와 칭호(§111), 받침 무늬(§78). 가진 것은 눌러서 쓰기·빼기
  function shopStyle() {
    const s = shopSave.shop;
    const dia = (o) => shopItem({ cur: 'dia', ...o });
    return [
      shopHead(t('dia.skins')),
      ...Object.entries(SKINS).map(([id, sk]) => dia({ art: Object.assign(artCanvas(skinCanvas(id), 48), { className: 'shop-art' }), name: t(`skin.${id}`), price: sk.price, kind: 'skin', id,
        state: wearState(shopSave.skin?.[sk.mythic] === id, (shopSave.skins ?? []).includes(id)) })),
      shopHead(t('dia.profile')),
      ...Object.entries(FRAMES).map(([id, f]) => {
        const art = document.createElement('span');
        art.className = 'shop-art frame-art';
        art.style.setProperty('--ring1', f.ring[0]); art.style.setProperty('--ring2', f.ring[1]); art.style.setProperty('--glow', f.glow);
        return dia({ art, name: t(`frame.${id}`), price: f.price, kind: 'frame', id, state: wearState(shopSave.frame === id, (shopSave.frames ?? []).includes(id)) });
      }),
      ...SHOP_TITLES.map((id) => dia({ art: shopIco('medal'), name: t('dia.title', { name: t(`ttl.${id}`) }), desc: t('dia.titleDesc'), price: DIA2.title, kind: 'dtitle', id,
        state: (shopSave.titles ?? []).includes(id) ? { cls: 'owned', text: t('dia.have') } : null })),
      shopHead(t('shop.discs')),
      ...Object.entries(SHOP.discs).map(([id, d]) => shopItem({ art: discArt(id), name: discName(id), price: d.price, kind: 'disc', id, state: wearState(s.disc === id, s.discs.includes(id)) })),
    ];
  }
  const SHOP_PAGES = { best: shopBest, dia: shopDia, cards: shopCards, style: shopStyle };
  function renderShop() {
    if (!shopSave) return;
    for (const tab of el.shopTabs.children) {
      const on = tab.dataset.tab === shopTab;
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-selected', String(on));
      if (tab.dataset.tab === 'best') tab.classList.toggle('has-new', shopReady(shopSave));
    }
    el.shopList.replaceChildren(...SHOP_PAGES[shopTab]());
  }
  // 상점 빨간 점(§119): 오늘의 선물이나 월 회원 보상을 아직 안 받았으면
  const shopReady = (save) => giftReady(save, today()) || passInfo(save, today()).ready;
  function paintShopBadge(save) {
    el.shopDot.hidden = !shopReady(save);
    el.btnStarter.hidden = cleanBuys(save.buys).starter;
  }
  let shopTimer = 0;
  function openShop(tab) {
    shopTab = tab;
    setText(el.shopMsg, '');
    renderShop();
    el.shop.hidden = false;
    el.shopList.scrollTop = 0;
    clearInterval(shopTimer);
    shopTimer = setInterval(() => {
      if (el.shop.hidden) { clearInterval(shopTimer); return; }
      const n = el.shopList.querySelector('.deal-head small');
      if (n) setText(n, `⏱ ${t('deal.left', { time: timeLeft() })}`);
    }, 1000);
  }
  el.btnAdContinue.addEventListener('click', () => { el.btnAdContinue.disabled = true; handlers.onAdContinue?.(true); });
  el.btnDiaContinue.addEventListener('click', () => { el.btnDiaContinue.disabled = true; handlers.onDiaContinue?.(); });
  el.btnContinueNo.addEventListener('click', () => handlers.onAdContinue?.(false));
  for (const b of [el.btnShop, el.btnStarter]) b.addEventListener('click', () => openShop('best'));
  el.btnCloseShop.addEventListener('click', () => { el.shop.hidden = true; });
  el.shop.addEventListener('click', (e) => { if (e.target === el.shop) el.shop.hidden = true; });
  for (const tab of el.shopTabs.children) {
    tab.addEventListener('click', () => { shopTab = tab.dataset.tab; setText(el.shopMsg, ''); renderShop(); el.shopList.scrollTop = 0; });
  }

  function statBadge(node, icon, label, value) {
    const key = `${icon}|${label}|${value}`;
    if (node.__stat === key) return;
    node.__stat = key;
    node.innerHTML = `${iconHTML(icon)}<span class="st-txt"><small>${label}</small><b>${value}</b></span>`;
  }

  // 결과 창(§117): 이번 판에 받은 골드 합계 한 줄과 광고 2배
  function renderCoins(coins) {
    el.resultCoins.replaceChildren();
    el.resultCoins.hidden = !coins || !coins.total;
    if (el.resultCoins.hidden) return;
    const line = document.createElement('div');
    line.className = 'gold-line';
    line.innerHTML = iconize(`<span>${t('coins.title')}</span><b>🔘 +${(coins.total * (coins.doubled ? 2 : 1)).toLocaleString('en-US')}</b>`);
    el.resultCoins.append(line);
    // 광고 보고 2배(§103): 한 결과에 한 번
    if (coins.doubled) {
      const done = document.createElement('p');
      done.className = 'ad-done';
      setText(done, t('ad.doubled', { n: coins.total * 2 }));
      el.resultCoins.append(done);
    } else if (coins.canDouble) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-ad-double';
      b.className = 'btn ad-btn';
      setText(b, t(adKey('ad.double'), { n: coins.total }));
      b.addEventListener('click', () => { b.disabled = true; handlers.onAdDouble?.(); });
      el.resultCoins.append(b);
    }
  }

  // 결과 창(§118): 내 계정 레벨. 막대의 밝은 칸이 이번 판에 받은 경험치
  function renderLevel(r) {
    el.resultLevel.replaceChildren();
    el.resultLevel.hidden = !r;
    if (!r) return;
    const { after, before, ups, gain, reward } = r;
    const pct = (n) => (after.max ? 100 : (n / after.need) * 100);
    const old = ups ? 0 : pct(before.have);
    const got = [reward.coins && `🔘 +${reward.coins}`, reward.keys && `🔑 +${reward.keys}`, reward.dia && `💎 +${reward.dia}`].filter(Boolean).join(' ');
    el.resultLevel.innerHTML = iconize(`<div class="rl-row"><span class="rl-lv">Lv.${after.level}</span><span>${t('acc.mine')}</span>${ups ? `<span class="rl-up">${t('acc.up')}</span>` : ''}<em>${gain ? t('acc.xp', { n: gain }) : 'MAX'}</em></div>`
      + `<div class="xp-bar"><b style="width:${old}%"></b><u style="left:${old}%;width:${pct(after.have) - old}%"></u></div>`
      + (got ? `<div class="rl-reward">${t('acc.reward')} ${got}</div>` : ''));
  }

  // 큰 숫자는 '1.2만'(영어는 '12.3K')처럼 줄인다
  const short = (n) => (lang() === 'ko'
    ? (n >= 1e8 ? `${(n / 1e8).toFixed(1)}억` : n >= 1e4 ? `${(n / 1e4).toFixed(1)}만` : String(Math.round(n)))
    : (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : String(Math.round(n))));
  // 결과 화면(§117): 피해량 순위(많은 순서 5종, 막대는 1등 대비 길이)
  function renderStats(stats) {
    el.resultStats.replaceChildren();
    el.resultStats.hidden = !stats;
    if (!stats) return;
    if (!stats.ranking.length) return;
    const title = document.createElement('div');
    title.className = 'rs-title';
    setText(title, t('result.ranking'));
    el.resultStats.append(title);
    const top = stats.ranking[0].damage;
    const rows = document.createElement('div');
    rows.className = 'rs-rows';
    el.resultStats.append(rows);
    stats.ranking.slice(0, 5).forEach((r, i) => {
      const row = document.createElement('div');
      row.className = `rs-row${r.mythic ? ' mythic' : ''}`;
      row.innerHTML = `<span class="rs-rank">${i + 1}</span><span class="rs-icon">${iconize(r.icon)}</span>`
        + `<span class="rs-main"><span class="rs-name">${nameOf(r.id)}${r.mythic ? ' ✨' : ''}<small>${t('result.killCount', { kills: r.kills })}</small></span>`
        + `<span class="rs-bar"><span style="width:${Math.max(3, (r.damage / top) * 100)}%"></span></span></span>`
        + `<span class="rs-val">${short(r.damage)}<small>${Math.round(r.share * 100)}%</small></span>`;
      rows.append(row);
    });
  }

  return {
    // run: 이어할 게임 { name, place, wave } (없으면 null)
    showMenu(save, run = null, { ui = null, today = new Date().toLocaleDateString('sv-SE'), lead: savedLead = null, quiet = false } = {}) {
      dexSave = save;
      achSave = save;
      lobbySave = save;
      shopSave = save;
      paintWallet(save);
      el.shop.hidden = true;
      paintAchBadge(save);
      paintDexBadge(save);
      attSave = save; attToday = today;
      paintAttBadge(save, today);
      el.att.hidden = true;
      questSave = save; questDay = today;
      paintQuestBadge(save, today);
      paintShopBadge(save);
      closeQuest();
      el.mapPop.hidden = true;
      el.leadPop.hidden = true;
      lead = leadMythic(savedLead);
      if (ui) paintSound(ui);
      el.ach.hidden = true;
      el.dex.hidden = true;
      el.settings.hidden = true;
      el.game.hidden = true;
      el.result.hidden = true;
      el.menu.hidden = false;
      renderDaily(save, today);
      // 그날 처음 로비에 오면 출석 창을 한 번 연다(첫 화면이 덮고 있으면 문이 열린 뒤에. 자동 검사·홍보 촬영 중에는 열지 않는다)
      if (attInfo(save, today).ready && attAutoDay !== today && !quiet && !navigator.webdriver && el.title.hidden) { attAutoDay = today; openAtt(); }
      el.btnContinue.hidden = !run;
      el.btnPlay.hidden = !!run;
      hero.start();
      fitName();
      paintLead();
      clearInterval(clock);
      clock = setInterval(tick, 1000);
      if (run) {
        const vars = { name: mapName(run.mapId), place: mapPlace(run.mapId), wave: run.wave, max: run.daily ? DAILY_WAVES : WAVE_COUNT };
        const sub = run.daily ? `${t('daily.tag')} · 🚩 ${run.wave}/${DAILY_WAVES}` : t(run.endless ? 'menu.runEndless' : 'menu.runNormal', vars);
        el.btnContinue.innerHTML = iconize(`<span class="c-title">${t('menu.continue')}</span><span class="c-sub">${sub}</span>`);
      }
      // 맵 카드: 옆으로 넘긴다. 카드를 누르면 그 맵 시작, 깬 맵은 무한 모드 버튼
      el.maps.replaceChildren(...MAPS.map((map, i) => {
        const locked = i >= save.unlocked;
        const rec = save.records[map.id];
        const slide = document.createElement('div');
        slide.className = `map-slide${locked ? ' locked' : ''}`;
        slide.dataset.map = map.id;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'map-card';
        b.disabled = locked;
        b.innerHTML = iconize(`<span class="thumb" style="background-image:url(${mapThumb(map)})">${locked ? '<span class="lock">🔒</span>' : ''}</span>`
          + `<span class="card-row"><span class="name">${mapName(map.id)} · ${mapPlace(map.id)}</span><span class="stars">${locked ? '' : stars(rec ? rec.stars : 0)}</span></span>`
          + `<span class="sub">${locked ? t('menu.lockedShort') : rec ? t('menu.best', { wave: rec.bestWave, max: WAVE_COUNT }) : t('menu.new')}</span>`);
        b.addEventListener('click', () => handlers.onStartMap(map.id));
        slide.append(b);
        // 무한 모드: 그 맵을 40웨이브까지 한 번 깨면(별이 있으면) 카드 위에 버튼이 생긴다
        if (!locked && rec?.stars) {
          const e = document.createElement('button');
          e.type = 'button';
          e.className = 'endless-btn';
          e.dataset.map = map.id;
          e.innerHTML = iconize(`<span class="e-title">${t('menu.endless')}</span><span class="e-sub">${rec.endlessBest ? t('menu.endlessBest', { best: rec.endlessBest }) : t('menu.endlessNew')}</span>`);
          e.addEventListener('click', () => handlers.onStartEndless(map.id));
          slide.append(e);
        }
        return slide;
      }));
      el.dots.replaceChildren(...MAPS.map(() => document.createElement('i')));
      // 처음에는 이어할 판의 맵, 없으면 아직 못 깬 첫 맵을 가운데에
      const first = run?.mapId ?? playTarget(save);
      focusMap(first);
      requestAnimationFrame(() => focusMap(first, true));
    },
    showSound(ui) { paintSound(ui); },
    showGame() {
      hero.stop();
      clearInterval(clock);
      el.menu.hidden = true;
      el.game.hidden = false;
      el.result.hidden = true;
      shownTower = null;
      lastLives = null;
      lastGold = null;
      shownChoices = '';
      shownTaken = null;
      shownRule = undefined;
      shownLuck = '';
      el.info.hidden = true;
    },
    showSaveWarning(on) { el.warning.hidden = !on; },
    // 새 몬스터 안내 카드: 몬스터 그림(첫 프레임), 이름, 한 줄 설명
    showEnemyIntro(type) {
      const box = root.querySelector('#enemy-intro');
      const art = box.querySelector('.ei-art');
      const ctx = art.getContext('2d');
      ctx.clearRect(0, 0, art.width, art.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bakeSprites()[ENEMY_LOOK[type].sprite][0], 0, 0, art.width, art.height);
      setText(box.querySelector('.ei-name'), enemyName(type));
      setText(box.querySelector('.ei-tip'), enemyTip(type));
      box.hidden = false;
      box.classList.remove('show');
      void box.offsetWidth;
      box.classList.add('show');
    },
    hideEnemyIntro() { root.querySelector('#enemy-intro').hidden = true; },
    showTowerInfo(tower) {
      shownTower = tower;
      if (!tower) el.info.hidden = true;
    },
    // endless: 무한 모드 결과 { best: 최고 기록, newBest: 이번에 기록을 넘었는지 }
    // stats: core/stats.js의 resultStats (동물별 피해량 순위)
    // 상점에서 사고 난 뒤: 엽전 배지와 상점 창을 다시 그린다. msg: 아래 안내 글
    refreshShop(save, msg = '') {
      shopSave = save;
      paintWallet(save);
      dexSave = save; achSave = save; lobbySave = save;
      paintDexBadge(save);
      paintShopBadge(save);
      renderShop();
      setText(el.shopMsg, msg);
    },
    // §107 열쇠·다이아·닉네임이 바뀐 뒤. msg: 열쇠 창 아래 글
    refreshWallet(save, msg = '') {
      shopSave = save; dexSave = save; achSave = save; lobbySave = save;
      paintWallet(save);
      el.btnKeyAd.dataset.busy = '';
      setText(el.keyMsg, msg);
      if (!el.keyPop.hidden) paintKeyPop();
      if (!el.shop.hidden) renderShop();
    },
    // 열쇠가 모자라 판을 시작하지 못했을 때
    showKeys(save) {
      paintWallet(save);
      openKeyPop(true);
    },
    // 도감 레벨 업 뒤(§99): 엽전 배지·도감 점·그 칸 자세히를 다시 그린다
    // id가 없으면 목록을 다시 그린다(점수 보상). msg: 받은 것 안내(§110)
    refreshDex(save, id, msg = '') {
      dexSave = save; shopSave = save; achSave = save; lobbySave = save;
      paintWallet(save);
      paintDexBadge(save);
      paintAchBadge(save);
      dexMsg = msg;
      if (!id) { renderDex(); return; }
      openDexDetail(id);
      if (!msg) el.dexDetail.querySelector('.dd-lv')?.classList.add('dd-pop');
    },
    // 출석 받기 뒤(§102): 출석 창·엽전 배지·빨간 점을 다시 그린다. got: claimAtt 결과
    // 결과 창 엽전 다시 그리기(§103 2배 뒤). failed면 단추를 다시 누를 수 있게
    refreshResultCoins(coins, failed = false) {
      renderCoins(coins);
      if (failed) {
        const p = document.createElement('p');
        p.className = 'ad-done';
        setText(p, t('ad.fail'));
        el.resultCoins.append(p);
      }
    },
    // 졌을 때 이어하기 창(§103)
    // mode: 'ad'(광고 이어하기) 또는 'dia'(§111 두 번째 이어하기 💎20). msg: 다이아가 모자랄 때 등
    showContinue(show, mode = 'ad', save = null, msg = '') {
      el.continuePop.hidden = !show;
      if (!show) return;
      el.btnAdContinue.disabled = false;
      el.btnDiaContinue.disabled = false;
      el.btnAdContinue.hidden = mode !== 'ad';
      el.btnDiaContinue.hidden = mode !== 'dia';
      setText(el.continueText, mode === 'dia' ? t('dia.contText', { n: DIA2.contLives }) : t(adKey('ad.continueText')));
      setText(el.btnAdContinue, t(adKey('ad.continue')));
      setRich(el.btnDiaContinue, t('dia.cont', { cost: DIA2.cont, have: save?.dia ?? 0 }));
      setText(el.continueMsg, msg);
    },
    // 상점 열기(외부에서): 다이아 탭
    openDiaShop() { openDiaShop(); },
    // 임무·상자 받기 뒤(§114, §119). got: { points, coins, dia, cards }
    refreshQuest(save, got) {
      questSave = save; attSave = save; achSave = save; dexSave = save; shopSave = save; lobbySave = save;
      paintWallet(save);
      paintQuestBadge(save, questDay);
      paintDexBadge(save);
      renderQuest(t('quest.got', { list: [got.points && t('quest.pt', { n: got.points }), gotText(got)].filter(Boolean).join(' ') }));
    },
    refreshAtt(save, got) {
      if (!got) { renderAtt(t('ad.fail')); return; }
      attSave = save; achSave = save; dexSave = save; shopSave = save; lobbySave = save;
      paintWallet(save);
      paintAttBadge(save, attToday);
      paintDexBadge(save);
      paintAchBadge(save);
      const list = [...Object.entries(got.cards).map(([id, n]) => `${iconOf(id)}${nameOf(id)}×${n}`), got.coins ? `🔘${got.coins}` : ''].filter(Boolean).join(' ');
      if (got.ad) { renderAtt(t('ad.attGot', { list })); return; }
      renderAtt(`${got.milestone ? `${t('att.gotMs', { day: got.milestone.day })} ` : ''}${t('att.got', { list })}`);
      replay(el.attGrid.children[got.dayIndex], 'att-pop');
    },
    // 업적 받기·상자 열기 뒤(§98): 업적 창·엽전 배지·로비 숫자를 다시 그린다. got: { cards, coins, dia, title } 또는 상자 { coins, dia }
    gotText,
    refreshAch(save, got = null) {
      achSave = save; dexSave = save; shopSave = save; lobbySave = save;
      paintWallet(save);
      paintAchBadge(save);
      paintDexBadge(save);
      let msg = '';
      if (got?.cards) {
        msg = t('ach.got', { cards: gotText(got) });
        for (const id of got.titles ?? [got.title].filter(Boolean)) msg += `\n${t('ach.gotTitle', { name: t(`ttl.${id}`) })}`;
      } else if (got?.coins || got?.dia) msg = t('ach.gotCoins', got);
      renderAch(msg);
    },
    showResult({ won, wave, lives, starCount, endless = null, stats = null, coins = null, level = null, daily = null }) {
      renderCoins(coins);
      renderLevel(level);
      renderStats(stats);
      if (endless) {
        setText(el.resultTitle, t(endless.newBest ? 'result.newBest' : 'result.endlessOver'));
        setText(el.resultStars, '');
        setText(el.resultDetail, t('result.endlessDetail', { wave, best: endless.best }));
        el.result.hidden = false;
        return;
      }
      if (daily) {
        setText(el.resultTitle, t(won ? 'result.dailyWin' : 'result.dailyLose'));
        setText(el.resultStars, '');
        setText(el.resultDetail, won && daily.streak ? t('result.dailyStreak', { n: daily.streak }) : t('result.dailyReached', { wave, max: DAILY_WAVES }));
        el.result.hidden = false;
        return;
      }
      setText(el.resultTitle, t(won ? 'result.win' : 'result.lose'));
      setText(el.resultStars, won ? stars(starCount) : '');
      setText(el.resultDetail, won ? t('result.livesLeft', { lives }) : wave > 0 ? t('result.reached', { wave, max: WAVE_COUNT }) : t('result.firstWave'));
      el.result.hidden = false;
    },
    hideResult() { el.result.hidden = true; },
    update(game, ui, mythicOpen = false, luckOpen = false) {
      const gold = Math.floor(game.gold);
      if (lastLives !== null && game.lives < lastLives) replay(el.lives, 'hurt');
      if (lastGold !== null && gold > lastGold) replay(el.gold, 'gain');
      lastLives = game.lives;
      lastGold = gold;
      // 전투 위 배지(§105): 아이콘을 배지 안에 넣고, 숫자 위에 작은 이름(생명·골드·웨이브)을 붙인다
      statBadge(el.lives, 'heart', t('hud.lives'), game.lives);
      statBadge(el.gold, 'coin', t('hud.gold'), gold);
      statBadge(el.wave, 'flag', t(game.endless ? 'hud.endlessWave' : 'hud.wave'), game.endless ? game.waveNumber : `${game.waveNumber}/${game.waves.length}`);
      const running = game.status === 'running';
      const wb = waveButton(game);
      const may = ui.allow ?? (() => true); // 첫 전투(§132)에서는 배운 것만 누를 수 있다
      el.btnWave.disabled = !wb.enabled || !may('wave');
      el.btnWave.style.setProperty('--frac', wb.frac);
      const waveLabel = wb.enabled ? t('hud.skip', { left: wb.left })
        : game.cardChoices ? t('hud.pickCard') : game.traitChoice ? t('hud.pickTrait')
          : game.waveNumber >= game.waves.length ? t('hud.lastWave') : t('hud.waveRunning', { wave: game.waveNumber });
      el.btnWave.setAttribute('aria-label', waveLabel.replace(/[^\p{L}\p{N}\s+]/gu, '').trim());
      setText(waveIco, wb.enabled ? '⏭' : '⚔️');
      setText(waveLeft, wb.enabled ? t('hud.waveLeft', { left: wb.left }) : '');
      setText(waveBonus, wb.enabled ? `+${wb.left}🪙` : '');
      // 배속(§116): 아래 꼬리표에 광고로 받은 남은 시간, 없으면 광고로 3x
      setText(el.speedNow, `${ui.speed}x`);
      setText(el.speedTag, ui.fastLeft === Infinity ? `${SPEED.fast}x` : ui.fastLeft > 0 ? mmss(ui.fastLeft) : `📺${SPEED.fast}x`);
      el.btnSpeed.classList.toggle('fast', ui.speed === SPEED.fast);
      // 소리 스위치(일시정지 창): 켜짐·꺼짐
      paintSound(ui);
      setText(el.btnPause, '⏸');
      el.pausePop.hidden = !ui.paused || !!game.cardChoices || !!game.traitChoice || !running;
      renderCards(game);
      renderTraitPick(game);
      renderMission(game);
      renderMythics(game, mythicOpen && !game.cardChoices && !game.traitChoice);
      renderTaken(game);
      // 보스 경고는 남은 시간 동안 보이고, 끝나기 직전에 서서히 사라진다
      el.bossBanner.hidden = !(running && game.bossWarning > 0);
      if (game.bossWarningType) {
        const type = game.bossWarningType;
        setText(el.bossSub, t('boss.coming', { name: enemyName(type) }));
        el.bossSkill.hidden = !game.map.bossAbilities;
        if (ENEMIES[type].skill) setText(el.bossSkill, t('boss.skill', { skill: bossSkill(type) }));
      }
      el.bossBanner.classList.toggle('leaving', game.bossWarning > 0 && game.bossWarning < 0.4);
      const cost = summonCost(game);
      setText(summonCostEl, `🪙 ${cost}`);
      summon.disabled = !running || cost > game.gold || emptyCells(game).length === 0 || !may('summon');
      const lc = luckCost(game);
      setText(luckCostEl, `🪙${lc}`);
      luckBtn.disabled = !running || lc > game.gold || emptyCells(game).length === 0 || !!game.cardChoices || !!game.traitChoice || !may('luck');
      renderLuck(game, luckOpen && !luckBtn.disabled, lc);
      renderRuleChip(game);
      const noUpgrade = !!ruleOf(game).noUpgrade;
      for (const [id, ui2] of Object.entries(upgradeButtons)) {
        const next = upgradeCost(game, id);
        setText(ui2.level, `Lv.${game.upgrades[id]}`);
        setText(ui2.cost, noUpgrade ? '🔒' : next === null ? 'MAX' : `🪙${next}`);
        // §97: 강화 칸에는 특성 딱지를 달지 않는다(신수 딱지만)
        // §92: 이 동물 강화를 받는 신수가 판에 있으면 그 신수 얼굴 딱지(왼쪽 아래)
        const boosted = [...new Set(boostedMythics(game, id).map((m) => m.type))];
        const key = boosted.join(',');
        if (key !== ui2.shownMythic) {
          ui2.shownMythic = key;
          ui2.mythic.hidden = !key;
          ui2.button.classList.toggle('boosts-mythic', !!key);
          if (key) {
            ui2.mythic.style.backgroundImage = `url(${mythicIcons[boosted[0]].toDataURL()})`;
            ui2.button.title = `${t('hud.upgrade', { name: towerName(id) })} · ${t('hud.upgradeBoosts', { names: boosted.map(mythicName).join(', ') })}`;
          } else ui2.button.title = t('hud.upgrade', { name: towerName(id) });
        }
        ui2.button.disabled = !running || next === null || next > game.gold || !may(`up:${id}`);
        // 살 수 있는 강화는 금빛 테두리로 눈에 띄게
        ui2.button.classList.toggle('can-buy', !ui2.button.disabled);
      }
      refreshInfo(game);
    },
  };
}
