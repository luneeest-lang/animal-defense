import { MAPS } from './data/maps.js';
import { withLayout, pickLayout } from './core/layouts.js';
import {
  createGame, summonTower, summonCost, canMerge, mergeTowers, snapMergeTarget, sellTower, callNextWave, step, upgradeAnimal, chooseCard, chooseTrait, tryLuck,
} from './core/game.js';
import { createDailyGame, recordDaily, dailyCoins } from './core/daily.js';
import { MYTHICS } from './data/mythics.js';
import { craftMythic, canFeed, feedGain, feedMythic, snapFeedTarget } from './core/mythics.js';
import { mainBoss } from './core/enemies.js';
import { canCast, castSkill, SKILL_CHARGE, SKILL_RATE } from './core/skills.js';
import { snapshotGame, restoreGame, isBetweenWaves } from './core/snapshot.js';
import { resultStats } from './core/stats.js';
import { clearRewards, addCards, dexLevels, mapIndexOf, levelUp, levelUpAll } from './core/dex.js';
import { claimStar, claimMilestone } from './core/dexbook.js';
import { buySkin, wearSkin } from './core/skins.js';
import { SKINS } from './data/skins.js';
import { setWornSkins } from './ui/skins.js';
import { buyFrame, useFrame, buyTitle, pickBox, buyKeyUp, canDiaContinue, diaContinue, DIA2 } from './core/diashop.js';
import { evaluate as evaluateAchievements, claim as claimAchievement, claimChest, claimAll as claimAllAch, setTitle } from './core/achievements.js';
import { claimAtt } from './core/attendance.js';
import { runStats, addQuestRun, touchVisit, claimQuest, claimQuestChest, claimAllQuest } from './core/quests.js';
import { buyDeal, rollDeal } from './core/deals.js';
import { claimPass, PAID, adFree } from './core/paid.js';
import { useAttDouble, doubleCoins, canContinue, continueGame, SPEED, fastLeft, useFastAd, speedOf } from './core/ads.js';
import { gainXp } from './core/account.js';
import { createAds } from './ui/ads.js';
import { KEY, DIA, keysNow, spendKeys, adKeys, fillKeys, diaToCoins, diaCardBox } from './core/wallet.js';
import {
  loadSave, writeSave, recordResult, starsFor, loadRun, writeRun, clearRun,
} from './storage.js';
import { createSound, loadSoundSettings, saveSoundSettings } from './ui/sound.js';
import { createRenderer } from './ui/render.js';
import { loadSpiritArt } from './ui/pixel.js';
import { attachInput } from './ui/input.js';
import { createSkillView } from './ui/skillView.js';
import { createHud } from './ui/hud.js';
import { LANG_KEY, pickLang, setLang, lang, t, applyStatic, unitName, boostName, discName, mythicName } from './i18n.js';
import { setRich } from './ui/icons.js';
import { exportCode, importCode, mergeSaves } from './savecode.js';
import { createFirstGame, createFirstGuide, advanceFirst, guideBlocks, guideAllows, mergeRng, luckRng, needsFirst, FIRST_KEY, FIRST_MYTHIC, FIRST_REWARD } from './core/first.js';
import { createFirstView } from './ui/firstView.js';
import { giveReward } from './core/rewards.js';
import { mapToScreen } from './ui/input.js';
import { newEnemies, loadSeen, saveSeen } from './ui/enemyIntro.js';
import { initPlatform, isCrazyGames, sdkStore, createPlayTracker, watchMute } from './platform.js';
import { appStore, createAwake } from './nativeApp.js';
import { createConfirm } from './ui/confirm.js';
import { attachBack } from './ui/back.js';
import { showsTitle, createTitle } from './ui/title.js';
import { LEAD_KEY, leadMythic } from './ui/lobby.js';
import { RANK_URL } from './data/server.js';
import { createRank } from './net/rank.js';
import { createRankView } from './ui/rankView.js';
import { rankMark, claimRank } from './core/rank.js';
import { accInfo } from './core/account.js';
import { runCoins, addCoins, buyCard, buyBoost, buyDisc, selectDisc, takeBoost, applyBoost } from './core/shop.js';

const MAX_FRAME_DT = 0.25;
// 게임 전체 진행 속도(배속과 곱한다, §116: 기본 1.5x·광고 3x). 적 이동·공격·웨이브 사이 대기에 모두 걸린다.
// 규칙(core)은 게임 시간 기준이라 밸런스는 그대로다
const GAME_SPEED = 1.3; // 바꾸면 core/rank.js의 maxRate도

function openStore() {
  try {
    const s = window.localStorage;
    s.getItem('td-probe');
    return s;
  } catch {
    const fail = () => { throw new Error('storage unavailable'); };
    return { getItem: fail, setItem: fail, removeItem: fail };
  }
}

// CrazyGames에서 열렸으면 SDK를 준비하고(최대 3초) 기록을 SDK 데이터 모듈에 저장한다 (platform.js).
// 휴대폰 앱이면 앱 전용 저장소(nativeApp.js), 그 밖에는 브라우저 저장소
const platform = await initPlatform();
// 정령 그림(매끈한 원본, ui/pixel.js)을 읽어 둔 뒤에 화면을 굽는다
await loadSpiritArt();
const plugins = window.Capacitor?.Plugins;
const store = platform ? sdkStore(platform, openStore()) : await appStore(plugins?.Preferences, openStore()) ?? openStore();
// 사이트가 소리를 끄라고 하면 게임 안 소리 설정과 상관없이 끈다
let platformMuted = false;
let adMuted = false; // 광고가 도는 동안 소리 끄기(§103)
const tellSite = createPlayTracker(platform);
const keepAwake = createAwake(plugins?.KeepAwake);
const trackPlay = (now) => { tellSite(now); keepAwake(now); };

// 언어: 저장한 선택이 먼저, 없으면 휴대폰(브라우저) 언어가 한국어일 때만 한국어. 화면을 만들기 전에 정한다
function readLang() {
  try { return store.getItem(LANG_KEY); } catch { return null; }
}
setLang(pickLang(readLang(), navigator.languages ?? [navigator.language]));
document.documentElement.lang = lang();
document.title = t('title');
document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.desc'));
applyStatic(document, setRich);
// 붓글씨 글꼴을 미리 불러 둔다 (index.html의 preload와 함께, 첫 보스 경고 때 글꼴이 바뀌어 보이지 않게)
document.fonts?.load('40px "Nanum Brush Script"').catch(() => {});
document.fonts?.load('40px "Damage Brush"', '0').catch(() => {}); // 첫 데미지 숫자부터 제 글꼴로(§141)
// 언어 버튼: 선택을 저장하고 새로 불러온다(패널·조합표 같은 글자를 처음부터 다시 만든다)
document.getElementById('btn-lang').addEventListener('click', () => {
  try {
    store.setItem(LANG_KEY, lang() === 'ko' ? 'en' : 'ko');
    window.location.reload();
  } catch { /* 저장이 안 되는 브라우저에서는 언어를 바꿀 수 없다 */ }
});

let save = loadSave(store);
setWornSkins(save); // §112 전투 그림에 입은 겉모습
// 이어할 게임(웨이브 사이에 자동 저장). 되살릴 수 없는 저장은 버린다
const savedRun = loadRun(store);
let run = savedRun && restoreGame(savedRun, { dex: dexLevels(save) }) ? savedRun : null;
if (!run) clearRun(store);

let game = null;
let mapId = null;
const lastLayout = {}; // 맵 id → 바로 전 판의 길 모양 번호
let selectedTower = null;
// { towerId, x, y, map } 끌고 있는 타워, 포인터 위치(캔버스 CSS 픽셀), 맵 좌표(칸 단위)
let drag = null;
// mythicOpen: 신화 조합표가 열려 있는지 (열려 있는 동안 게임이 멈춘다)
// music, sfx: 배경음·효과음을 켰는지 (따로 켜고 끈다)
const $ = (id) => document.getElementById(id);
const askConfirm = createConfirm({ root: $('confirm'), text: $('confirm-text'), ok: $('confirm-ok'), cancel: $('confirm-cancel') });

// fast: 3배속을 켜 둠(광고 시간이 남았을 때만 듣는다), asking: 배속 광고를 묻거나 보는 중(게임이 멈춘다)
const ui = { paused: false, speed: SPEED.base, fast: true, fastLeft: 0, asking: false, mythicOpen: false, luckOpen: false, allow: (action) => guideAllows(guide, action), ...loadSoundSettings(store) };
// 버튼을 누르면 짧게 떨린다(지원하는 휴대폰만, 효과음을 끄면 함께 꺼진다, §71)
document.addEventListener('pointerdown', (e) => {
  if (ui.sfx && e.target.closest?.('button:not(:disabled)')) navigator.vibrate?.(8);
}, { passive: true });
const sound = createSound();
function applySound() {
  sound.setSettings({ ...ui, music: ui.music && !platformMuted && !adMuted, sfx: ui.sfx && !platformMuted && !adMuted });
}
applySound();
let lastBossWarning = 0;
let mergedThisGame = false;
platformMuted = watchMute(platform, (muted) => { platformMuted = muted; applySound(); });
// 이미 소리·저장을 처리한 이벤트 목록. 카드를 고르는 동안처럼 게임이 멈추면 step이 이벤트를 비우지 않으므로
// 같은 목록을 다시 처리하지 않게 기억해 둔다 (예전에는 마지막 처치 소리가 계속 반복됐다)
let handledEvents = null;
// 새 몬스터 안내: 이미 본 몬스터, 안내할 차례를 기다리는 몬스터, 지금 카드가 닫힐 시각
const seenEnemies = loadSeen(store);
let introQueue = [];
// 지금 카드가 닫힐 시각 (카드가 없으면 null, 누르면 0이 되어 다음 프레임에 닫히거나 다음 카드로 넘어간다)
let introUntil = null;
const ENEMY_INTRO_MS = 5000;
let lastIntroWave = 0;
// 첫 전투(§132)의 안내. 그 밖의 판에서는 null
let guide = null;
// 합성·신수 탄생 연출이 말풍선에 가리지 않게 잠깐 숨긴다
let guideHoldUntil = 0;
const holdGuide = (ms) => { guideHoldUntil = performance.now() + ms; };
let firstLobby = false; // 첫 전투를 마치고 온 로비: 플레이 단추를 짚어 준다(아무 데나 누르면 끝)
const towerOnScreen = (tower) => {
  const canvas = $('board').getBoundingClientRect();
  const br = renderer.boardRect();
  const p = mapToScreen(tower.col + 0.5, tower.row + 0.5, br.width, br.height, game.map.cols, game.map.rows);
  return { x: canvas.left + br.x + p.x, y: canvas.top + br.y + p.y };
};
function drawGuide() {
  if (!guide || !game) return;
  const now = performance.now();
  firstView.draw(guide, game, {
    mythicOpen: ui.mythicOpen, luckOpen: ui.luckOpen, now, at: towerOnScreen, poor: summonCost(game) > game.gold,
    busy: finished || ui.paused || ui.asking || !!cutin || !!game.cardChoices || !!game.traitChoice || now < guideHoldUntil,
  });
}
let cutin = false; // 필살기 등장 장면이 나오는 중. 싸움은 이어지고 요괴만 멈춘다 (§134)
let held = null; // 운 시험 대박 뒤 잠깐 늦춘 특성 고르기 { game, choice, until }
let finished = false;
let lastTs = 0;

const renderer = createRenderer(document.getElementById('board'));
const skillView = createSkillView($('stage'), { onSkill: useSkill });
const firstView = createFirstView(document, {
  onSkip: () => finishFirst(false),
  onDone: () => { sound.play('jackpot'); goMenu({ quiet: true }); setTimeout(() => { firstLobby = !game; }, 300); },
});

// 보상형 광고(§103): 앱이면 AdMob, CrazyGames면 그 광고, 그 밖은 시험 광고
// 광고 제거(§137)를 샀으면 광고 없이 바로 보상
const watchAd = async () => adFree(save) || ads.showRewarded();
const ads = createAds({
  sdk: platform,
  root: document.getElementById('app'),
  onStart: () => { adMuted = true; applySound(); },
  onEnd: () => { adMuted = false; applySound(); },
});
let resultCoins = null; // 지금 결과 창의 엽전(2배 받기용)
let continueAsk = false; // 이어하기 창이 떠 있는 동안 결과를 미룬다
const todayStr = () => new Date().toLocaleDateString('sv-SE');

// §107 다이아 쓰기: 열쇠 가득·엽전 500·신수 카드 상자
function spendDia(kind) {
  if (kind === 'diafill' && keysNow(save).n >= keysNow(save).max) { hud.refreshShop(save, t('dia.full')); return; }
  let next = null;
  let msg = '';
  if (kind === 'diafill') { next = fillKeys(save); msg = t('key.filled'); }
  else if (kind === 'diacoins') { next = diaToCoins(save); msg = t('shop.bought', { name: t('dia.coins', { n: DIA.coins }) }); }
  else {
    const r = diaCardBox(save);
    next = r?.save ?? null;
    if (r) msg = t('dia.boxGot', { cards: Object.entries(r.cards).map(([id, n]) => `${unitName(id)}×${n}`).join(' ') });
  }
  if (!next) { hud.refreshShop(save, t('dia.notEnough')); return; }
  save = next;
  hud.showSaveWarning(!writeSave(store, save));
  sound.play('coin');
  hud.refreshShop(save, msg);
}

// §111 다이아 상품: 테(사기·쓰기·빼기), 칭호, 신수 고르기 상자, 열쇠 최대 +20
function spendDia2(kind, id) {
  let next = null;
  let msg = '';
  if (kind === 'frame') {
    if ((save.frames ?? []).includes(id)) { next = useFrame(save, save.frame === id ? null : id); msg = t(save.frame === id ? 'dia.frameOff' : 'dia.frameOn', { name: t(`frame.${id}`) }); }
    else { next = buyFrame(save, id); msg = t('shop.bought', { name: t(`frame.${id}`) }); }
  } else if (kind === 'dtitle') {
    if ((save.titles ?? []).includes(id)) { hud.refreshShop(save, t('dia.titleHave')); return; }
    next = buyTitle(save, id); msg = t('dia.titleGot', { name: t(`ttl.${id}`) });
  } else if (kind === 'diapick') {
    const r = pickBox(save, id);
    next = r?.save ?? null;
    if (r) msg = t('dia.boxGot', { cards: `${unitName(id)}×${r.cards[id]}` });
  } else if (kind === 'skin') {
    const m = SKINS[id].mythic;
    if ((save.skins ?? []).includes(id)) { const on = save.skin?.[m] === id; next = wearSkin(save, m, on ? null : id); msg = t(on ? 'dia.skinOff' : 'dia.skinOn', { name: t(`skin.${id}`) }); }
    else { next = buySkin(save, id); msg = t('dia.skinGot', { name: t(`skin.${id}`) }); }
  } else if (kind === 'keyup') {
    if (save.keyUp) { hud.refreshShop(save, t('dia.have')); return; }
    next = buyKeyUp(save); msg = t('dia.keyUpGot', { n: keysNow({ ...save, keyUp: true }).max });
  }
  if (!next) { hud.refreshShop(save, t('dia.notEnough')); return; }
  save = next;
  hud.showSaveWarning(!writeSave(store, save));
  sound.play('coin');
  hud.refreshShop(save, msg);
}

// 받거나 산 기록을 저장하고 소리를 낸다
function keepSave(next) {
  save = next;
  hud.showSaveWarning(!writeSave(store, save));
  sound.play('coin');
}

const hud = createHud(document.getElementById('app'), {
  onSummon: summon,
  onUpgradeAnimal: (id) => {
    const mark = game?.events.length ?? 0;
    if (game && ui.allow(`up:${id}`) && upgradeAnimal(game, id)) {
      // 이 동물 강화를 받는 신수 위에 "+20%"(§92)
      renderer.celebrateEvents(game, game.events.slice(mark));
      afterAction('upgrade');
    }
  },
  onPickCard: (id) => {
    // 카드 고르는 동안과 고를 때는 효과음을 내지 않는다 (저장만 한다)
    if (game && chooseCard(game, id)) afterAction(null);
  },
  onPickTrait: (key) => pickTrait(key),
  // 상점: kind는 card·boost·disc. 무늬는 가진 것이면 고르기
  onShop: (kind, id) => {
    // §107 다이아 탭: 결제는 앱(스토어 결제 연결 뒤)에서만
    if (['diapack', 'starter', 'pass', 'noAds'].includes(kind)) { hud.refreshShop(save, t('dia.appOnly')); return; }
    if (kind === 'diafill' || kind === 'diacoins' || kind === 'diabox') { spendDia(kind); return; }
    if (['frame', 'dtitle', 'diapick', 'keyup', 'skin'].includes(kind)) { spendDia2(kind, id); return; }
    // §119 오늘의 상점 한 칸, 월 회원 하루 보상
    if (kind === 'deal') {
      const r = buyDeal(save, todayStr(), Number(id));
      if (!r || r.fail) { hud.refreshShop(save, r ? t(`deal.fail.${r.fail}`) : ''); return; }
      const { item } = r;
      keepSave(r.save);
      hud.refreshShop(save, t('dia.boxGot', { cards: item.kind === 'gift' ? `🔘${item.n}` : item.kind === 'keys' ? `🔑${item.n}` : `${unitName(item.id)}×${item.n}` }));
      return;
    }
    if (kind === 'passday') {
      const got = claimPass(save, todayStr());
      if (got) keepSave(got);
      hud.refreshShop(save, got ? t('dia.boxGot', { cards: `💎${PAID.pass.dayDia} 🔑${PAID.pass.dayKeys}` }) : '');
      return;
    }
    const s = save.shop;
    let next = null;
    let name = '';
    if (kind === 'card') { next = buyCard(save, id); name = t('shop.card', { name: unitName(id) }); }
    else if (kind === 'boost') {
      if (s.boost) { hud.refreshShop(save, t(s.boost === id ? 'shop.ready' : 'shop.waiting')); return; }
      next = buyBoost(save, id); name = boostName(id);
    } else if (kind === 'disc') {
      if (s.discs.includes(id)) { next = selectDisc(save, id); name = ''; }
      else { next = buyDisc(save, id); name = discName(id); }
    }
    if (!next) { hud.refreshShop(save, t('shop.notEnough')); return; }
    save = next;
    hud.showSaveWarning(!writeSave(store, save));
    if (name) sound.play('coin');
    hud.refreshShop(save, name ? t('shop.bought', { name }) : '');
  },
  onOpenMythic: () => { if (game && game.status === 'running') { ui.mythicOpen = true; selectTower(null); } },
  onCloseMythic: () => { ui.mythicOpen = false; },
  onCraft: (id) => {
    if (!game) return;
    // 조합표가 열린 동안은 게임이 멈춰 있어 이벤트로는 연출이 안 나오므로 직접 부른다
    const tower = craftMythic(game, id);
    if (tower) {
      ui.mythicOpen = false;
      renderer.celebrate('mythic', tower, !!game.first);
      afterAction('mythic');
    }
  },
  onCallWave: () => { if (game && ui.allow('wave')) callNextWave(game); },
  // 운 시험(§81): 창이 열린 동안 게임이 멈춘다
  onOpenLuck: () => { if (game && game.status === 'running') { ui.luckOpen = true; selectTower(null); } },
  onCloseLuck: () => { ui.luckOpen = false; },
  onLuck: () => luck(),
  onStartDaily: () => {
    if (run) askConfirm(t('menu.confirmNew')).then((yes) => { if (yes) startDaily(); });
    else startDaily();
  },
  // 배속(§116): 광고 시간이 남았으면 1.5x ↔ 3x, 없으면 광고를 볼지 묻는다. 묻고 보는 동안 게임은 멈춘다
  adFree: () => adFree(save),
  onSpeed: async () => {
    if (fastLeft(save) > 0) { ui.fast = !ui.fast; return; }
    if (ui.asking || !game) return;
    ui.asking = true;
    const text = t('speed.ask', { x: SPEED.fast, min: SPEED.fastMin });
    let message = text;
    while (await askConfirm(message, t('speed.go'))) {
      if (await watchAd()) {
        save = useFastAd(save);
        hud.showSaveWarning(!writeSave(store, save));
        ui.fast = true;
        sound.play('coin');
        break;
      }
      message = `${t('ad.fail')}. ${text}`; // 광고 실패: 다시 고르게
    }
    ui.asking = false;
  },
  onPause: togglePause,
  onMenu: () => (game?.first ? finishFirst(false) : goMenu()),
  onSell: () => {
    if (game && ui.allow('sell') && selectedTower && sellTower(game, selectedTower.id)) afterAction('sell');
    selectTower(null);
  },
  onCloseInfo: () => selectTower(null),
  onRetry: () => (game?.daily ? startDaily() : startMap(mapId, !!game?.endless)),
  onRestart: () => {
    askConfirm(t('pause.confirmRestart')).then((yes) => {
      if (!yes || !mapId) return;
      if (game?.first) startFirst();
      else if (game?.daily) startDaily();
      else startMap(mapId, !!game?.endless);
    });
  },
  onStartMap: (id) => {
    // 이어할 게임이 있으면 지워도 되는지 한 번 묻는다
    if (run) askConfirm(t('menu.confirmNew')).then((yes) => { if (yes) startMap(id); });
    else startMap(id);
  },
  onStartEndless: (id) => {
    if (run) askConfirm(t('menu.confirmNew')).then((yes) => { if (yes) startMap(id, true); });
    else startMap(id, true);
  },
  onContinue: continueRun,
  onLead: (id) => { try { store.setItem(LEAD_KEY, id); } catch { /* 저장이 안 되면 다음에 천마로 */ } rankView.changed(); },
  // 도감 레벨 업(§99): 카드와 엽전을 쓴다
  onDexLevelUp: (id) => {
    const next = levelUp(save, id);
    if (!next) return;
    save = next;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('starUp');
    hud.refreshDex(save, id);
  },
  // 모두 레벨 올리기(§119): 지금 탭의 정령 또는 신수
  onDexAll: (ids) => {
    const r = levelUpAll(save, ids);
    if (!r) return;
    keepSave(r.save);
    hud.refreshDex(save, null, t('dex.upAllGot', { n: r.count, coins: r.spent }));
  },
  // 요괴 별·도감 점수 보상(§110)
  onClaimStar: (id) => {
    const r = claimStar(save, id);
    if (!r) return;
    save = r.save;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshDex(save, id, t('dex.starGot', { n: r.star, reward: hud.gotText(r) }));
  },
  onDexMs: () => {
    const r = claimMilestone(save);
    if (!r) return;
    save = r.save;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    const reward = [hud.gotText(r), r.title && `🏅${t(`ttl.${r.title}`)}`].filter(Boolean).join(' ');
    hud.refreshDex(save, null, t('dex.msGot', { reward }));
  },
  // 출석 보상 받기(§102)
  onClaimAtt: (today) => {
    const r = claimAtt(save, today ?? new Date().toLocaleDateString('sv-SE'));
    if (!r) return;
    save = r.save;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshAtt(save, r);
  },
  // 임무(§114, §119). what: claim(한 줄)·chest(점수 상자)·all(모두 받기), kind: day·week
  onQuest: (what, kind, i) => {
    const day = todayStr();
    const r = what === 'all' ? claimAllQuest(save, day, kind) : what === 'chest' ? claimQuestChest(save, day, kind, i) : claimQuest(save, day, kind, i);
    if (!r) return;
    keepSave(r.save);
    hud.refreshQuest(save, r);
  },
  // 로비에 있는 동안 자정이 지났을 때(§119)
  onNewDay: () => { if (!game) showMenu(save, menuRunInfo()); },
  // 보상형 광고(§103)
  onAdDouble: async () => {
    if (!resultCoins || resultCoins.doubled) return;
    if (!(await watchAd())) { hud.refreshResultCoins(resultCoins, true); return; }
    save = doubleCoins(save, resultCoins.total);
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    resultCoins = { ...resultCoins, doubled: true };
    hud.refreshResultCoins(resultCoins);
  },
  onAdContinue: async (watch) => {
    if (!continueAsk || !game) return;
    if (watch && (await watchAd()) && continueGame(game)) {
      continueAsk = false;
      hud.showContinue(false);
      sound.play('coin');
      return;
    }
    if (watch && game.status === 'lost') { hud.showContinue(true); return; } // 광고 실패: 다시 고르게
    continueAsk = false;
    hud.showContinue(false);
    finish();
  },
  onDiaContinue: () => {
    if (!continueAsk || !game) return;
    const next = diaContinue(save, game);
    if (!next) { hud.showContinue(true, 'dia', save, t('dia.notEnough')); return; }
    save = next;
    hud.showSaveWarning(!writeSave(store, save));
    continueAsk = false;
    hud.showContinue(false);
    sound.play('coin');
  },
  onAdAtt: async (today) => {
    if (!(await watchAd())) { hud.refreshAtt(save, null); return; }
    const r = useAttDouble(save, today ?? new Date().toLocaleDateString('sv-SE'));
    if (!r) { hud.refreshAtt(save, null); return; }
    save = r.save;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshAtt(save, { ...r, ad: true });
  },
  // §128 광고 보고 오늘의 상점 새로고침 (하루 5번)
  onShopRoll: async () => {
    if (!(await watchAd())) { hud.refreshShop(save, t('ad.fail')); return; }
    const next = rollDeal(save, todayStr());
    if (next) keepSave(next);
    hud.refreshShop(save, next ? t('deal.rolled') : '');
  },
  // §107 열쇠: 광고 +10(하루 3번), 다이아 30으로 가득
  onKeyAd: async (today) => {
    if (!(await watchAd())) { hud.refreshWallet(save, t('ad.fail')); return; }
    const next = adKeys(save, today ?? todayStr());
    if (!next) { hud.refreshWallet(save, ''); return; }
    save = next;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshWallet(save, t('key.got', { n: KEY.adGive }));
  },
  onKeyFill: () => {
    const next = fillKeys(save);
    if (!next) { hud.refreshWallet(save, t(keysNow(save).n >= keysNow(save).max ? 'dia.full' : 'dia.notEnough')); return; }
    save = next;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshWallet(save, t('key.filled'));
  },
  onName: (name) => {
    save = { ...save, name };
    hud.showSaveWarning(!writeSave(store, save));
    hud.refreshWallet(save);
    rankView.changed();
  },
  // 칭호 달기(§109)
  onTitle: (id) => {
    const next = setTitle(save, id);
    if (!next) return;
    save = next;
    hud.showSaveWarning(!writeSave(store, save));
    hud.refreshWallet(save);
  },
  // 업적 받기·점수 상자(§98)
  onClaimAch: (id) => {
    const r = claimAchievement(save, id);
    if (!r) return;
    save = r.save;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshAch(save, r);
  },
  onClaimAllAch: () => {
    const r = claimAllAch(save);
    if (!r) return;
    keepSave(r.save);
    hud.refreshAch(save, r);
  },
  onClaimChest: () => {
    const r = claimChest(save);
    if (!r) return;
    save = r.save;
    hud.showSaveWarning(!writeSave(store, save));
    sound.play('coin');
    hud.refreshAch(save, { coins: r.coins, dia: r.dia });
  },
  onSound: () => toggleSound('sfx'),
  onMusic: () => toggleSound('music'),
});

// 랭킹(§140): 서버 주소가 있고 CrazyGames가 아닐 때만 켜진다
const rank = createRank({ url: isCrazyGames(window.location.hostname, window.location.search, document.documentElement.dataset.platform) ? '' : RANK_URL, store });
const rankMe = () => {
  let lead = null;
  try { lead = store.getItem(LEAD_KEY); } catch { /* 저장이 안 되면 천마 */ }
  return { name: save.name ?? '', lead: leadMythic(lead), level: accInfo(save).level };
};
const rankView = createRankView({
  rank, getSave: () => save, getMe: rankMe, ask: askConfirm, openName: () => $('btn-name').click(),
  onClaim: (r) => {
    const got = claimRank(save, r);
    if (!got) return null;
    save = got.save;
    hud.showSaveWarning(!writeSave(store, save));
    hud.refreshWallet(save);
    sound.play('coin');
    return got;
  },
});

function toggleSound(key) {
  ui[key] = !ui[key];
  applySound();
  saveSoundSettings(store, ui);
  hud.showSound(ui);
  sound.unlock();
}

// 소환·합성·강화 같은 행동 뒤: 효과음을 내고, 웨이브 사이라면 바로 저장한다
// 특성 고르기(§80): 소리와 함께 그 종류 동물들이 반짝이고 특성 이름이 맵 가운데에 뜬다
function pickTrait(key) {
  const type = game?.traitChoice;
  if (!game || !chooseTrait(game, key)) return;
  renderer.traitPicked(game, type);
  afterAction('trait');
}

function afterAction(soundName, opt) {
  if (soundName) sound.play(soundName, opt);
  autosave();
}

function showMenu(s, r, { quiet = false } = {}) {
  // 오늘 들어온 것을 임무에 센다(§119)
  const seen = touchVisit(s, todayStr());
  if (seen !== s) { save = seen; s = seen; hud.showSaveWarning(!writeSave(store, save)); }
  let lead = null;
  try { lead = store.getItem(LEAD_KEY); } catch { /* 저장이 안 되면 천마 */ }
  hud.showMenu(s, r, { ui, lead, quiet });
  rankView.check();
}

function autosave() {
  releaseHeld(true);
  if (!game || game?.first || !isBetweenWaves(game)) return; // 첫 전투는 이어하지 않고 처음부터
  if (game.waveNumber === 0 && game.towers.length === 0) return; // 아무것도 안 한 새 게임은 저장하지 않는다
  run = snapshotGame(game);
  writeRun(store, run);
}

function menuRunInfo() {
  if (!run) return null;
  const map = MAPS.find((m) => m.id === run.mapId);
  return map ? { mapId: map.id, wave: run.waveNumber, endless: !!run.endless, daily: !!run.daily } : null;
}

function summon() {
  const mark = game?.events.length ?? 0;
  // 첫 전투의 처음 두 마리는 같은 정령이 나란히 나온다
  const tower = game && ui.allow('summon') && summonTower(game, Math.random, guide?.step === 'summon' ? guide.firstType : undefined);
  if (tower) {
    renderer.celebrate('summon', tower);
    // 강화한 동물이 청년으로 나오면(§92) 반짝 글자
    renderer.celebrateEvents(game, game.events.slice(mark));
    afterAction('summon');
  }
}

// 필살기(§129): 신수가 크게 등장한 뒤 기술이 나간다. 그동안 요괴는 멈추고 우리 편은 계속 공격한다(§134)
function useSkill(id) {
  if (!game || game.cast || ui.paused || game.status !== 'running') return;
  if (!canCast(game, id)) {
    skillView.nope(id);
    // 다 찼는데 길에 요괴가 없을 때만 까닭을 알려 준다
    if ((game.skills[id] ?? 0) >= SKILL_CHARGE) renderer.note(game, t('skill.noEnemy'));
    return;
  }
  castSkill(game, id);
  cutin = true;
  selectTower(null);
  sound.play('skillCut');
  skillView.cutin(id, () => { cutin = false; });
}

// 운 시험: 골드를 걸고 굴린다. 각성이면 특성 고르기 창이 뜬다
function luck() {
  ui.luckOpen = false;
  const res = game && ui.allow('luck') && tryLuck(game, luckRng(guide) ?? Math.random);
  if (!res) return;
  if (guide?.step === 'luck') { guide.luckTower = res.tower; holdGuide(1300); }
  renderer.luck(game, res);
  sound.play(res.result === 'awaken' ? 'jackpot' : res.result === 'adult' ? 'merge' : 'miss');
  autosave();
  // 대박(각성)이면 특성 고르기 창을 1.2초 늦게 띄워 '대박!' 연출이 보이게 한다. 그동안 게임은 멈춘다(저장은 위에서 이미)
  if (res.result === 'awaken' && game.traitChoice) {
    held = { game, choice: game.traitChoice, until: performance.now() + 1200 };
    game.traitChoice = null;
  }
}

// 늦춰 둔 특성 고르기를 되돌린다 (시간이 됐거나, 저장·나가기 전)
function releaseHeld(force = false) {
  if (!held || (!force && performance.now() < held.until)) return;
  if (held.game.traitChoice == null) held.game.traitChoice = held.choice;
  held = null;
}

function selectTower(tower) {
  selectedTower = tower;
  hud.showTowerInfo(tower);
}

function togglePause() {
  if (!game || game.status !== 'running') return;
  ui.paused = !ui.paused;
}

const towerAt = (col, row) => game.towers.find((t) => t.col === col && t.row === row);

attachInput(document.getElementById('board'), {
  // 맵마다 칸 수가 다를 수 있다(세로 시험판 8x10)
  size: () => ({ cols: game?.map.cols ?? MAPS[0].cols, rows: game?.map.rows ?? MAPS[0].rows }),
  boardRect: () => renderer.boardRect(),
  onTap(col, row) {
    if (!game || game.status !== 'running') return;
    const tower = towerAt(col, row);
    selectTower(tower && tower !== selectedTower ? tower : null);
  },
  onCancel: () => selectTower(null),
  onDragStart(col, row) {
    if (!game || game.status !== 'running') return false;
    const tower = towerAt(col, row);
    if (!tower) return false;
    selectTower(null);
    drag = { towerId: tower.id, x: 0, y: 0 };
    return true;
  },
  onDragMove(x, y, map) {
    if (drag) Object.assign(drag, { x, y, map });
  },
  // 자석 합성: 놓은 칸이 조금 빗나가도 가까운 짝에 붙어 합쳐진다 (core/game.js의 snapMergeTarget)
  onDrop(cell, map) {
    if (drag && game) {
      const target = snapMergeTarget(game, drag.towerId, map);
      // 합칠 짝이 없고 신수 위에 놓았으면 신수가 먹는다(§89)
      const mythic = target ? null : snapFeedTarget(game, drag.towerId, map);
      const mark = game.events.length;
      const fed = mythic && feedMythic(game, drag.towerId, mythic.id);
      if (fed) {
        // 끌기는 게임 한 걸음 사이에 일어나 화면이 이 이벤트를 이미 지나쳤으므로 연출을 직접 부른다
        renderer.celebrateEvents(game, game.events.slice(mark));
        holdGuide(1500);
        afterAction(game.events.some((e) => e.type === 'mythicStar' && e.towerId === mythic.id) ? 'starUp' : 'feed');
        if (selectedTower === mythic) hud.showTowerInfo(mythic);
      } else if (target && mergeTowers(game, drag.towerId, target.id, mergeRng(guide, target))) {
        // 그 판의 첫 합성은 크게 축하한다 (합치면 세진다는 걸 바로 느끼게)
        renderer.celebrate('merge', target, !mergedThisGame);
        mergedThisGame = true;
        holdGuide(1500);
        afterAction(target.level >= 3 ? 'awaken' : 'merge', { level: target.level });
      }
    }
    drag = null;
  },
});

// endless: 무한 모드로 시작 (그 맵을 한 번 깨서 별이 있어야 한다)
function startMap(id, endless = false) {
  const map = MAPS.find((m) => m.id === id);
  if (!map || MAPS.indexOf(map) >= save.unlocked) return;
  if (endless && !save.records[id]?.stars) return;
  // §107 보통·무한 한 판에 열쇠 5개. 모자라면 열쇠 창
  const paid = spendKeys(save);
  if (!paid) { hud.showKeys(save); return; }
  save = paid;
  hud.showSaveWarning(!writeSave(store, save));
  run = null;
  clearRun(store);
  // 길 모양은 판마다 무작위 (바로 전 판과 같은 모양은 피한다)
  lastLayout[id] = pickLayout(map, Math.random, lastLayout[id]);
  const g = createGame(withLayout(map, lastLayout[id]), undefined, { endless, dex: dexLevels(save) });
  // 상점에서 사 둔 판 도움은 새 판을 시작할 때 한 번 쓰인다
  const took = takeBoost(save);
  if (took.boost) {
    applyBoost(g, took.boost);
    save = took.save;
    hud.showSaveWarning(!writeSave(store, save));
  }
  enterGame(g);
  rank.begin(g);
}

// 오늘의 도전(§81): 날짜로 정해진 맵·길·규칙으로 20웨이브. 상점 판 도움은 쓰지 않는다
function startDaily() {
  run = null;
  clearRun(store);
  const g = createDailyGame(todayStr(), { dex: dexLevels(save) });
  enterGame(g);
  rank.begin(g);
}

function continueRun() {
  const restored = run && restoreGame(run, { dex: dexLevels(save) });
  if (!restored) {
    run = null;
    clearRun(store);
    showMenu(save, null);
    return;
  }
  enterGame(restored);
}

// 첫 전투(§132): 처음 켠 사람에게 한 번. 끝내거나 건너뛰면 첫 보상을 받고 로비로 간다
function startFirst() {
  enterGame(createFirstGame());
  guide = createFirstGuide();
  firstView.open();
}
function finishFirst(won) {
  if (finished) return;
  finished = true;
  game.status = won ? 'won' : 'lost'; // 규칙이 더 돌지 않게
  drag = null;
  ui.paused = false;
  ui.mythicOpen = false;
  ui.luckOpen = false;
  selectTower(null);
  sound.play('win');
  save = giveReward(save, FIRST_REWARD).save;
  hud.showSaveWarning(!writeSave(store, save));
  try { store.setItem(FIRST_KEY, 'done'); store.setItem(LEAD_KEY, FIRST_MYTHIC); } catch { /* 저장이 안 되면 다음에 또 나온다 */ }
  firstView.reward(won);
}

function enterGame(g) {
  // 민화 시험판이면 위 띠·아래 패널도 한지 색으로 (css .theme-minhwa)
  document.body.classList.toggle('theme-minhwa', g.map.theme === 'minhwa');
  guide = null;
  firstLobby = false;
  firstView.close();
  mergedThisGame = false;
  introQueue = [];
  introUntil = null;
  lastIntroWave = g.waveNumber;
  hud.hideEnemyIntro();
  mapId = g.map.id;
  game = g;
  renderer.setDisc(save.shop.disc);
  lastBossWarning = 0;
  handledEvents = g.events;
  finished = false;
  continueAsk = false;
  resultCoins = null;
  hud.showContinue(false);
  ui.paused = false;
  ui.mythicOpen = false;
  ui.luckOpen = false;
  drag = null;
  selectTower(null);
  hud.showGame();
  renderer.resize(g.map);
  lastTs = performance.now();
}

// 안내 카드를 누르면 바로 닫는다 (다음 안내가 있으면 그다음으로)
// §86 맵 위 띠·카드는 터치를 통과시킨다. 맵을 누르면 새 몬스터 카드는 닫히고, 누르는 동안 띠들이 흐려진다
{
  const stageEl = document.getElementById('stage');
  const boardEl = document.getElementById('board');
  boardEl.addEventListener('pointerdown', () => {
    if (introUntil !== null) introUntil = 0;
    stageEl.classList.add('touching');
  });
  for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => stageEl.classList.remove('touching'));
}

function goMenu(opts) {
  trackPlay(false);
  document.body.classList.remove('theme-minhwa');
  autosave();
  guide = null;
  firstView.close();
  game = null;
  mapId = null;
  drag = null;
  selectTower(null);
  sound.setMusic(null);
  showMenu(save, menuRunInfo(), opts);
}

function finish() {
  if (game.first) { finishFirst(game.status === 'won'); return; }
  finished = true;
  const won = game.status === 'won';
  // 끝난 게임은 이어할 수 없다
  run = null;
  clearRun(store);
  sound.play(won ? 'win' : 'lose');
  rank.finish(game, rankMe());
  if (game.daily) { finishDaily(won); return; }
  // 패배한 웨이브는 막지 못한 것이므로 직전 웨이브까지만 기록한다
  const wave = won ? game.waveNumber : Math.max(0, game.waveNumber - 1);
  const prevBest = save.records[mapId]?.endlessBest ?? 0;
  const prevStars = save.records[mapId]?.stars ?? 0;
  save = recordResult(save, mapId, { wave, lives: game.lives, won, endless: game.endless });
  // 보통 판 40웨이브를 깨면 도감 카드를 받는다 (core/dex.js)
  if (won && !game.endless) save = addCards(save, clearRewards(mapIndexOf(mapId), starsFor(game.lives))).save;
  // 업적: 이번 판 기록을 더한다(새로 닿은 단계는 로비 빨간 점으로 알린다, §117). 카드는 업적 창에서 받는다 (core/achievements.js, §98)
  const ach = evaluateAchievements(save, { game, won, wave, endless: game.endless });
  save = ach.save;
  save = addQuestRun(save, todayStr(), runStats(game, { won: won && !game.endless, wave }));
  // 엽전 (§78): 웨이브·승리·새 별·그날 첫 승리·업적
  const today = new Date().toLocaleDateString('sv-SE');
  const winNormal = won && !game.endless;
  const coins = runCoins({
    mapIndex: mapIndexOf(mapId), wave, won, endless: game.endless, newStars: Math.max(0, (save.records[mapId]?.stars ?? 0) - prevStars),
    firstWinToday: save.shop.winDay !== today, achievements: ach.unlocked.length,
  });
  save = addCoins(save, coins.total, winNormal ? today : save.shop.winDay);
  const level = gainXp(save, wave); // 계정 경험치(§118)
  if (level) save = level.save;
  hud.showSaveWarning(!writeSave(store, save));
  hud.showResult({
    won, wave, lives: game.lives, starCount: won ? starsFor(game.lives) : 0,
    endless: game.endless ? { best: save.records[mapId].endlessBest, newBest: wave > prevBest } : null,
    stats: resultStats(game),
    coins: { ...coins, canDouble: coins.total > 0 }, level,
  });
  resultCoins = coins;
}

// 오늘의 도전이 끝났을 때: 맵 기록·별·해금은 그대로 두고, 성공하면 연속 일수와 엽전, 7일마다 신화 카드
function finishDaily(won) {
  const wave = won ? game.waveNumber : Math.max(0, game.waveNumber - 1);
  let rec = { first: false, streak: 0, mythicCard: false };
  if (won) { rec = recordDaily(save, game.daily.date); save = rec.save; }
  if (rec.mythicCard) {
    const ids = Object.keys(MYTHICS);
    save = addCards(save, { [ids[Math.floor(Math.random() * ids.length)]]: 1 }).save;
  }
  const ach = evaluateAchievements(save, { game, won, wave, endless: false, daily: true });
  save = ach.save;
  save = addQuestRun(save, todayStr(), runStats(game, { won, wave, daily: true }));
  const coins = dailyCoins({ wave, won, first: rec.first, achievements: ach.unlocked.length });
  save = addCoins(save, coins.total, save.shop.winDay);
  const level = gainXp(save, wave);
  if (level) save = level.save;
  hud.showSaveWarning(!writeSave(store, save));
  hud.showResult({
    won, wave, lives: game.lives, starCount: 0,
    stats: resultStats(game), coins, level,
    daily: { streak: won ? rec.streak : 0 },
  });
}

function frame(ts) {
  const dt = Math.min(Math.max((ts - lastTs) / 1000, 0), MAX_FRAME_DT);
  lastTs = ts;
  releaseHeld();
  if (game) {
    ui.fastLeft = fastLeft(save);
    ui.speed = speedOf(save, ui.fast);
    if (guide && !cutin && !finished) {
      const given = advanceFirst(guide, game, ts);
      if (given) {
        for (const tower of given) renderer.celebrate('summon', tower);
        sound.play('golden');
        holdGuide(900);
      }
    }
    if (!ui.paused && !ui.asking && !ui.mythicOpen && !ui.luckOpen && !held && !guideBlocks(guide) && game.status === 'running') {
      // 결과 화면의 플레이 시간: 멈추거나 카드를 고르는 동안은 세지 않는 실제 시간
      if (!game.cardChoices && !game.traitChoice) game.stats.playTime += dt;
      // 필살기가 도는 동안은 배속과 상관없이 기본 속도로 (§134)
      step(game, dt * (game.cast ? SKILL_RATE : ui.speed * GAME_SPEED));
    }
    if (game.events !== handledEvents) {
      handledEvents = game.events;
      sound.playEvents(game.events);
      if (game.events.some((e) => e.type === 'waveClear')) autosave();
    }
    // 보스 경고가 막 시작되면 불길한 울림
    if (game.bossWarning > 0 && lastBossWarning === 0) sound.play('bossWarning');
    lastBossWarning = game.bossWarning;
    sound.setMusic(game.status !== 'running' || ui.paused ? null : mainBoss(game) || game.bossWarning > 0 ? 'boss' : game.daily ? 'daily' : 'battle');
    // 끌고 있는 타워가 사라졌으면(판매, 게임 종료) 드래그를 끝낸다
    if (drag && !game.towers.some((t) => t.id === drag.towerId)) drag = null;
    const mergeTargets = drag
      ? new Set(game.towers.filter((t) => canMerge(game, drag.towerId, t.id)).map((t) => t.id))
      : new Set();
    // 먹일 수 있는 신수와 지금 놓으면 먹을 신수, 그때 얻을 경험치(§89)
    const feedTargets = drag
      ? new Set(game.towers.filter((t) => canFeed(game, drag.towerId, t.id)).map((t) => t.id))
      : new Set();
    const snapMerge = drag ? snapMergeTarget(game, drag.towerId, drag.map) : null;
    const feedTo = drag && !snapMerge ? snapFeedTarget(game, drag.towerId, drag.map) : null;
    renderer.draw(game, {
      selectedTowerId: selectedTower ? selectedTower.id : null,
      drag,
      mergeTargets,
      // 지금 놓으면 붙을 짝 (더 밝게 표시한다)
      snapTargetId: snapMerge?.id ?? null,
      feedTargets,
      feed: feedTo ? { id: feedTo.id, ...feedGain(game, drag.towerId, feedTo.id) } : null,
    });
    // 웨이브가 시작되면 처음 보는 몬스터를 하나씩 5초 동안 알려 준다
    if (game.waveNumber > lastIntroWave && !game.first) {
      lastIntroWave = game.waveNumber;
      const fresh = newEnemies(game.waves[game.waveNumber - 1], seenEnemies);
      if (fresh.length) {
        fresh.forEach((type) => seenEnemies.add(type));
        saveSeen(store, seenEnemies);
        introQueue.push(...fresh);
      }
    }
    // 카드가 없거나 시간이 다 됐으면(누르면 바로) 다음 카드를 띄우고, 더 없으면 닫는다
    const cardDone = introUntil === null || ts >= introUntil;
    if (cardDone && introQueue.length) {
      hud.showEnemyIntro(introQueue.shift());
      introUntil = ts + ENEMY_INTRO_MS;
    } else if (cardDone && introUntil !== null) {
      hud.hideEnemyIntro();
      introUntil = null;
    }
    hud.update(game, ui, ui.mythicOpen, ui.luckOpen);
    skillView.update(game, ui.speed * GAME_SPEED);
    // 사이트에 실제로 플레이 중인지 알린다 (멈춤·카드 고르기·신화 조합표·결과 화면은 플레이 아님)
    trackPlay(game.status === 'running' && !ui.paused && !ui.mythicOpen && !ui.luckOpen && !game.cardChoices && !game.traitChoice);
    drawGuide();
    if (game.status !== 'running') { ui.mythicOpen = false; ui.luckOpen = false; }
    // 졌을 때 한 판에 한 번, 광고 보고 이어하기(§103). 첫 전투·오늘의 도전은 빼고
    if (game.status !== 'running' && !finished && !continueAsk) {
      if (game.status === 'lost') rankMark(game); // 랭킹에는 이어하기 전까지만 올린다(§140)
      if (game.first) finish();
      else if (canContinue(game) && !game.daily) { continueAsk = true; hud.showContinue(true); }
      // §111 광고 이어하기를 쓴 판에서 또 지면 💎20으로 한 번 더 (다이아가 있을 때만 묻는다)
      else if (canDiaContinue(game) && (save.dia ?? 0) >= DIA2.cont && !game.daily) { continueAsk = true; hud.showContinue(true, 'dia', save); }
      else finish();
    }
  }
  if (!game) sound.setMusic('lobby');
  if (firstLobby) firstView.lobby();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (e) => {
  if (!game || e.repeat) return;
  if (game.cardChoices && ['1', '2', '3'].includes(e.key)) chooseCard(game, game.cardChoices[Number(e.key) - 1]);
  else if (game.traitChoice && ['1', '2'].includes(e.key)) pickTrait(e.key === '1' ? 'a' : 'b');
  else if (e.key === 's' || e.key === 'S') summon();
  else if (e.code === 'Space') { e.preventDefault(); togglePause(); }
  else if (e.key === 'Escape') { selectTower(null); ui.mythicOpen = false; ui.luckOpen = false; }
  else if (e.key === 'm' || e.key === 'M') ui.mythicOpen = !ui.mythicOpen && game.status === 'running';
});

// 앱을 내리거나 전화가 오면(§122): 저장하고, 전투를 멈추고, 소리를 끈다. 돌아오면 일시정지 창에서 이어서 한다
function goAway() {
  autosave();
  drag = null;
  sound.sleep();
  // 고르기 창이 떠 있거나 광고를 보는 중이면 이미 멈춰 있다
  if (game && game.status === 'running' && !ui.asking && !ui.mythicOpen && !ui.luckOpen && !game.cardChoices && !game.traitChoice) ui.paused = true;
}
function comeBack() {
  lastTs = performance.now();
  sound.wake();
}
document.addEventListener('visibilitychange', () => (document.hidden ? goAway() : comeBack()));
window.addEventListener('pagehide', goAway);
window.addEventListener('pageshow', (e) => { if (e.persisted) comeBack(); });

attachBack({
  inGame: () => {
    if (!game) return false;
    if (game.status === 'running' && !ui.paused) togglePause();
    return true;
  },
  askExit: () => askConfirm(t('app.exit')),
});
// 길게 눌렀을 때 뜨는 브라우저 메뉴 막기(글자 칸은 빼고)
document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });

// 화면 가로 크기가 크게 바뀌면(회전, 창 크기 조절) 자동 일시정지한다.
// 모바일 주소창 때문에 세로만 바뀌는 경우는 무시한다.
let lastWidth = window.innerWidth;
window.addEventListener('resize', () => {
  renderer.resize();
  if (Math.abs(window.innerWidth - lastWidth) > 40 && game && game.status === 'running') {
    ui.paused = true;
    }
  lastWidth = window.innerWidth;
});
new ResizeObserver(() => renderer.resize()).observe(document.getElementById('stage'));

// 브라우저는 화면을 누르기 전에는 소리를 막으므로, 처음 누르거나 키를 칠 때 소리를 켠다
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => sound.unlock());
document.addEventListener('pointerdown', () => { if (firstLobby) { firstLobby = false; firstView.hide(); } }, true);
// 단추를 누르는 소리. 소환·필살기는 제 소리가 따로 있고, 카드를 고를 때는 소리가 없다(§24)
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button, [role="button"]');
  if (b && !b.disabled && b.id !== 'btn-summon' && !b.matches('.skill-btn, .card')) sound.play('tap');
}, true);
// 첫 화면을 다 그린 뒤에 소리 파일을 받는다
if (document.readyState === 'complete') sound.preload();
else window.addEventListener('load', () => sound.preload(), { once: true });


hud.showSaveWarning(!writeSave(store, save));
const crazy = isCrazyGames(window.location.hostname, window.location.search, document.documentElement.dataset.platform);
// 처음 켠 사람은 첫 전투부터(§132). 자동 검사·촬영은 로비부터
const enter = () => { if (!navigator.webdriver && needsFirst(store, save, run)) startFirst(); else showMenu(save, menuRunInfo()); };
if (showsTitle({ crazy, automated: navigator.webdriver })) { showMenu(save, menuRunInfo()); createTitle({ sound, onEnter: enter }); } else { $('title').hidden = true; enter(); }

// 기록 옮기기 창: 이 기기의 코드를 보여 주고, 다른 기기 코드를 합친다(savecode.js)
{
  const $ = (id) => document.getElementById(id);
  const box = $('transfer');
  const say = (key) => { $('transfer-msg').textContent = key ? t(key) : ''; };
  $('btn-transfer').addEventListener('click', () => {
    $('settings').hidden = true;
    $('transfer-out').value = exportCode(save);
    $('transfer-in').value = '';
    say(null);
    box.hidden = false;
  });
  $('btn-close-transfer').addEventListener('click', () => { box.hidden = true; });
  box.addEventListener('click', (e) => { if (e.target === box) box.hidden = true; });
  $('btn-copy-code').addEventListener('click', async () => {
    const out = $('transfer-out');
    try {
      await navigator.clipboard.writeText(out.value);
    } catch {
      out.select();
      document.execCommand?.('copy');
    }
    say('transfer.copied');
  });
  $('btn-import-code').addEventListener('click', () => {
    const other = importCode($('transfer-in').value);
    if (!other) { say('transfer.bad'); return; }
    save = mergeSaves(save, other);
    const ok = writeSave(store, save);
    hud.showSaveWarning(!ok);
    say(ok ? 'transfer.done' : 'transfer.saveFail');
    $('transfer-out').value = exportCode(save);
    showMenu(save, menuRunInfo());
  });
}
requestAnimationFrame((ts) => { lastTs = ts; requestAnimationFrame(frame); });
