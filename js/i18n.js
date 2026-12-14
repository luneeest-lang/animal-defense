// 화면 글자를 한국어·영어로 보여 준다. 휴대폰(브라우저) 언어가 한국어면 한국어, 아니면 영어가 기본이고
// 메뉴의 언어 버튼으로 바꾸면 그 선택을 저장한다(LANG_KEY).
// 동물·신화·몬스터·카드·맵·미션의 한국어 이름과 설명은 각 data 파일의 것을 그대로 쓰고, 영어는 이 파일에 있다.
import { TOWERS, STAGE_NAMES } from './data/towers.js';
import { MYTHICS, GRADE_NAMES } from './data/mythics.js';
import { ENEMIES } from './data/enemies.js';
import { CARDS, CARD_POWER } from './data/cards.js';
import { MAPS } from './data/maps.js';
import { MISSIONS } from './core/missions.js';
import { TRAITS } from './data/traits.js';
import { SHOP } from './data/shop.js';

export const LANG_KEY = 'td-lang';

// saved: 저장해 둔 언어, langs: navigator.languages
export function pickLang(saved, langs = []) {
  if (saved === 'ko' || saved === 'en') return saved;
  return langs.some((l) => /^ko\b/i.test(String(l))) ? 'ko' : 'en';
}

let current = 'ko';
export const lang = () => current;
export function setLang(l) { current = l === 'en' ? 'en' : 'ko'; }

// 이름 끝 글자에 받침이 있으면 '이', 없으면 '가'
const particle = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '이' : '가';
};

// 화면 문장. 값은 글자 또는 (vars) => 글자
export const KO = {
  'title': '쪼꼬미 신수단 - 합쳐서 지키는 동물 디펜스',
  'meta.desc': '쪼꼬미 신수단: 귀여운 아기 동물을 합쳐 해태·기린·구미호 같은 신수로 키워 블랙홀을 지키는 무료 브라우저 디펜스 게임',
  'menu.title': '쪼꼬미 신수단',
  'menu.play': '▶ 플레이',
  'menu.playSub': ({ name, place }) => `${name} · ${place}`,
  'menu.tabs': '메뉴',
  'tab.dex': '도감',
  'tab.ach': '업적',
  'tab.battle': '전투',
  'tab.transfer': '기록',
  'tab.settings': '설정',
  'settings.title': '설정',
  'lobby.dex': '도감 레벨',
  'lobby.stars': '모은 별',
  'menu.lockedShort': '앞 맵을 깨면 열려요',
  'menu.maps': '맵 고르기',
  'menu.subtitle': '합쳐서 지키는 동물 디펜스',
  'menu.saveWarning': '이 브라우저에서는 기록을 저장할 수 없어요. 게임은 그대로 할 수 있어요.',
  'menu.lang': '🌐 English',
  'menu.continue': '▶ 이어하기',
  'menu.runNormal': ({ name, place, wave, max }) => `${name} · ${place} · 웨이브 ${wave}/${max}`,
  'menu.runEndless': ({ name, place, wave }) => `${name} · ${place} · ♾️ 무한 웨이브 ${wave}`,
  'menu.locked': '이전 맵을 클리어하면 열려요',
  'menu.best': ({ wave, max }) => `최고 웨이브 ${wave}/${max}`,
  'menu.new': '아직 도전 전',
  'menu.endless': '♾️ 무한',
  'menu.endlessBest': ({ best }) => `최고 ${best}`,
  'menu.endlessNew': '도전!',
  'menu.confirmNew': '진행 중인 게임이 있어요. 새로 시작하면 지워져요. 새로 시작할까요?',
  'transfer.button': '💾 기록 옮기기',
  'transfer.title': '💾 기록 옮기기',
  'transfer.help': '폰과 컴퓨터의 기록을 합칠 수 있어요. 한쪽에서 코드를 복사해 다른 쪽에 붙여 넣으세요. 도감 카드·최고 기록·별은 더 좋은 쪽이 남아요.',
  'transfer.exportTitle': '1. 이 기기의 기록 코드',
  'transfer.copy': '코드 복사',
  'transfer.copied': '복사했어요. 다른 기기에 붙여 넣으세요.',
  'transfer.importTitle': '2. 다른 기기의 코드 붙여 넣기',
  'transfer.import': '불러와서 합치기',
  'transfer.done': '기록을 합쳤어요!',
  'transfer.bad': '코드를 읽을 수 없어요. 처음부터 끝까지 빠짐없이 붙여 넣었는지 확인해 주세요.',
  'transfer.saveFail': '이 브라우저에서는 기록을 저장할 수 없어요.',
  'tut.summon': '🎲 소환 버튼을 눌러 아기 동물을 두 마리 불러 보세요!',
  'tut.merge': '같은 동물·같은 단계끼리 끌어다 겹치면 한 단계 성장해요. 한 마리를 다른 한 마리 위로 끌어 보세요!',
  'tut.wave': '준비 끝! 웨이브 버튼을 눌러 몬스터를 불러요. 빨리 시작하면 골드를 더 받아요.',
  'tut.upgrade': '골드로 동물 종류마다 강화할 수 있어요. 강화하면 그 동물이 모두 강해져요.',
  'rotate.text': '휴대폰을 세로로 돌려 주세요',
  'tab.shop': '상점',
  'lobby.coins': '엽전',
  'shop.title': '🔘 상점',
  'shop.tab.cards': '도감 카드',
  'shop.tab.boosts': '판 도움',
  'shop.tab.discs': '꾸미기',
  'shop.help.cards': '원하는 동물·신화의 도감 카드를 한 장씩 사요. 도감 레벨이 오르면 그 동물이 영구히 강해져요.',
  'shop.help.boosts': '다음 판을 시작할 때 한 번 쓰여요. 한 번에 하나만 사 둘 수 있어요.',
  'shop.help.discs': '동물 발밑 받침 원판의 무늬를 바꿔요. 힘은 그대로예요.',
  'shop.card': ({ name }) => `${name} 카드`,
  'shop.cardDesc': '도감 +1장',
  'shop.using': '쓰는 중',
  'shop.use': '쓰기',
  'shop.ready': '다음 판에 써요',
  'shop.waiting': '사 둔 도움이 있어요',
  'shop.bought': ({ name }) => `샀어요: ${name}`,
  'shop.notEnough': '엽전이 모자라요',
  'coins.title': '🔘 받은 엽전',
  'coins.wave': ({ wave }) => `도달한 웨이브 ${wave}`,
  'coins.win': '승리 보너스',
  'coins.stars': ({ stars }) => `새로 얻은 별 ${stars}개`,
  'coins.daily': '오늘 첫 승리 ×2',
  'coins.ach': ({ count }) => `업적 ${count}개`,
  'coins.total': '합계',
  'tut.trait': '⭐ 같은 종류 동물이 처음 각성(4단계)하면 특성 두 개 중 하나를 골라요. 고른 특성은 강화 칸에 딱지로 보여요.',
  'tut.mythic': '✨ 정해진 동물을 모으면 신화 동물을 만들 수 있어요. 신화 버튼에서 조합을 확인해 보세요. 행운을 빌어요!',
  'tut.skip': '건너뛰기',
  'tut.next': '다음',
  'ach.firstClear': '첫 승리',
  'ach.firstClear.desc': '아무 맵이나 30웨이브를 깨요',
  'ach.allMaps': '정복자',
  'ach.allMaps.desc': '세 맵을 모두 깨요',
  'ach.perfect': '완벽한 방어',
  'ach.perfect.desc': '생명 20을 지키며 30웨이브를 깨요',
  'ach.allStars': '별 수집가',
  'ach.allStars.desc': '모든 맵에서 별 3개를 받아요',
  'ach.firstAwaken': '눈을 뜨다',
  'ach.firstAwaken.desc': '각성 동물을 만들어요',
  'ach.firstMythic': '전설의 시작',
  'ach.firstMythic.desc': '신화 동물을 만들어요',
  'ach.allMythics': '신수 대장',
  'ach.allMythics.desc': '신화 5종으로 모두 싸워 봐요',
  'ach.endless40': '끝없는 행군',
  'ach.endless40.desc': '무한 모드 40웨이브를 막아요',
  'ach.endless60': '불멸의 수호자',
  'ach.endless60.desc': '무한 모드 60웨이브를 막아요',
  'ach.kills1000': '천 마리 사냥',
  'ach.kills1000.desc': '몬스터를 모두 1000마리 잡아요',
  'ach.golden10': '황금 사냥꾼',
  'ach.golden10.desc': '금두꺼비를 모두 10마리 잡아요',
  'ach.dexMax': '도감 박사',
  'ach.dexMax.desc': '도감 하나를 최고 레벨(10)로 올려요',
  'ach.button': '🏆 업적',
  'ach.count': ({ have, total }) => `${have}/${total} 달성`,
  'ach.title': '🏆 업적',
  'ach.help': '업적을 이루면 도감 카드를 받아요. 판이 끝날 때 확인해요.',
  'ach.reward': ({ common, mythic }) => [common && `동물 카드 ${common}장`, mythic && `신화 카드 ${mythic}장`].filter(Boolean).join(' + '),
  'ach.done': '달성!',
  'ach.unlocked': '🏆 업적 달성!',
  'intro.new': '새 몬스터!',
  'dex.button': '📖 도감',
  'dex.total': ({ total, max }) => `레벨 합계 ${total}/${max}`,
  'dex.title': '📖 도감',
  'dex.help': '보통 판 30웨이브를 깨면 카드를 받아요. 어려운 맵일수록, 별이 많을수록 많이 받고 신화 카드는 중급·고급에서만 나와요. 같은 카드를 모으면 도감 레벨이 오르고, 레벨마다 그 동물의 피해가 3%씩 영구히 올라요(최대 10레벨).',
  'dex.mythicTag': '신화',
  'dex.maxLevel': '최고 레벨',
  'dex.next': ({ have, need }) => `다음 레벨까지 ${have}/${need}장`,
  'dex.bonus': ({ pct }) => `피해 +${pct}%`,
  'dex.count': ({ count }) => `모은 카드 ${count}장`,
  'dex.traits': '⭐ 각성 특성 (판마다 하나 골라요)',
  'common.close': '닫기',
  'common.yes': '네',
  'common.no': '아니오',
  'hud.wave': '웨이브',
  'hud.music': '배경음',
  'hud.sfx': '효과음',
  'hud.musicOff': '배경음 끄기',
  'hud.musicOn': '배경음 켜기',
  'hud.sfxOff': '효과음 끄기',
  'hud.sfxOn': '효과음 켜기',
  'hud.speed': '배속',
  'hud.pause': '일시정지',
  'hud.menu': '맵 선택',
  'hud.board': '게임 화면',
  'hud.panel': '동물 선택',
  'hud.nextWave': '▶ 다음 웨이브',
  'hud.skip': ({ left }) => `⏭ 바로 시작 ${left}초 +${left}🪙`,
  'hud.pickCard': '카드를 골라 주세요',
  'hud.lastWave': '마지막 웨이브',
  'hud.waveRunning': ({ wave }) => `웨이브 ${wave} 진행 중`,
  'hud.summon': '🎲 소환',
  'hud.mythic': '✨ 신화',
  'hud.upgrade': ({ name }) => `${name} 강화`,
  'hud.upgradesTitle': '동물 강화',
  'hud.hint': '같은 동물·같은 단계를 끌어다 겹치면 무작위 동물로 성장해요',
  'hud.cardsTaken': ({ list }) => `카드: ${list}`,
  'boss.title': '보스',
  'boss.default': '무언가 다가온다…',
  'boss.coming': ({ name }) => `${name}${particle(name)} 다가온다…`,
  'boss.skill': ({ skill }) => `능력: ${skill}`,
  'mythic.title': '✨ 신화 조합',
  'mythic.help': '정해진 각성 동물 2마리와 성체 1마리를 모으면 신화 동물로 바뀌어요.',
  'mythic.make': '만들기',
  'mythic.material': ({ stage, animal }) => `${stage} ${animal}`,
  'cards.title': '카드를 한 장 골라 주세요',
  'trait.title': ({ name }) => `${name} 각성! 특성을 골라 주세요`,
  'trait.sub': ({ name }) => `이번 판 모든 ${name}에게 붙어요`,
  'info.trait': ({ name }) => `특성: ${name}`,
  'hud.pickTrait': '특성을 골라 주세요',
  'mission.reward': ({ reward, left }) => `보상 ${reward} · 남은 웨이브 ${left}`,
  'mission.summons': ({ n }) => `무료 소환 ${n}`,
  'mission.upgrade': '강화 1단계',
  'info.mythic': ({ icon, name }) => `${icon} ${name} · 신화`,
  'info.animal': ({ name, stage, grade }) => `${name} · ${stage} (${grade})`,
  'info.sell': ({ gold }) => `판매 +${gold}`,
  'stat.damage': ({ value }) => `공격력 ${value}`,
  'stat.range': ({ value }) => `사거리 ${value}`,
  'stat.rangeAll': '사거리 맵 전체',
  'stat.speed': ({ value }) => `속도 ${value}/초`,
  'stat.splash': ({ value }) => `범위 ${value}`,
  'stat.shots': ({ value }) => `여우불 ${value}개`,
  'stat.burn': ({ value }) => `불길 ${value}/초`,
  'stat.slow': ({ value }) => `감속 ${value}%`,
  'stat.poison': ({ value }) => `독 ${value}/초`,
  'stat.boss': ({ value }) => `보스 x${value}`,
  'stat.groundOnly': '박쥐(날아다니는 적) 공격 못 함',
  'pause.resume': '▶ 계속하기',
  'pause.music': '🎵 배경음',
  'pause.sfx': '🔊 효과음',
  'pause.restart': '🎯 다시 하기',
  'pause.lobby': '🚩 로비로 나가기',
  'pause.confirmRestart': '이번 판을 처음부터 다시 할까요? 지금까지 한 것은 사라져요.',
  'hud.waveLeft': ({ left }) => `${left}초`,
  'pause.label': '일시정지',
  'result.win': '🎉 승리!',
  'result.lose': '💔 패배',
  'result.newBest': '🏆 새 기록!',
  'result.endlessOver': '♾️ 무한 모드 끝',
  'result.endlessDetail': ({ wave, best }) => `웨이브 ${wave}까지 막았어요 · 최고 ${best}`,
  'result.livesLeft': ({ lives }) => `남은 생명 ${lives}`,
  'result.reached': ({ wave, max }) => `웨이브 ${wave}/${max}까지 막았어요`,
  'result.firstWave': '첫 웨이브를 막지 못했어요',
  'result.retry': '다시 하기',
  'result.menu': '맵 선택',
  'result.rewards': '🎁 클리어 보상',
  'result.levelUp': '📖 도감 레벨 업',
  'result.kills': '처치',
  'result.leaked': '놓침',
  'result.time': '시간',
  'result.ranking': '🏅 피해량 순위',
  'result.traits': '⭐ 이번 판 특성',
  'result.killCount': ({ kills }) => `처치 ${kills}`,
  'fx.golden': '✨ 금두꺼비 출현!',
  'fx.escaped': '도망갔다…',
  'fx.newMission': '🎯 새 미션!',
  'fx.missionDone': '🎯 미션 성공!',
  'fx.missionFail': '미션 실패…',
  'fx.mythic': ({ name }) => `신화 탄생! ${name}`,
  'fx.awaken': '각성!',
  'fx.grow': '성장!',
  'fx.firstMerge': '합치면 더 세져요!',
  'fx.waveClear': ({ bonus }) => `웨이브 클리어 +${bonus}`,
  'fx.rage': '분노!',
  'fx.split': '분열!',
  'fx.summon': '소환!',
  'fx.dash': '질주!',
  'fx.roar': '포효!',
};

const pct = (x) => Math.round(x * 100);

export const EN = {
  'title': 'Tiny Mythic Squad - Merge Animal Defense',
  'meta.desc': 'Tiny Mythic Squad: merge cute baby animals into mythic beasts like Haetae, Girin and Gumiho and guard the black hole. A free browser defense game.',
  'menu.title': 'Tiny Mythic Squad',
  'menu.play': '▶ PLAY',
  'menu.playSub': ({ name, place }) => `${name} · ${place}`,
  'menu.tabs': 'Menu',
  'tab.dex': 'Dex',
  'tab.ach': 'Goals',
  'tab.battle': 'Battle',
  'tab.transfer': 'Save',
  'tab.settings': 'Settings',
  'settings.title': 'Settings',
  'lobby.dex': 'Dex level',
  'lobby.stars': 'Stars',
  'menu.lockedShort': 'Clear the previous map',
  'menu.maps': 'Choose a map',
  'menu.subtitle': 'Merge & Defend Animal Defense',
  'menu.saveWarning': 'This browser cannot save your progress. You can still play.',
  'menu.lang': '🌐 한국어',
  'menu.continue': '▶ Continue',
  'menu.runNormal': ({ name, place, wave, max }) => `${name} · ${place} · Wave ${wave}/${max}`,
  'menu.runEndless': ({ name, place, wave }) => `${name} · ${place} · ♾️ Endless wave ${wave}`,
  'menu.locked': 'Clear the previous map to unlock',
  'menu.best': ({ wave, max }) => `Best wave ${wave}/${max}`,
  'menu.new': 'Not played yet',
  'menu.endless': '♾️ Endless',
  'menu.endlessBest': ({ best }) => `Best ${best}`,
  'menu.endlessNew': 'Try it!',
  'menu.confirmNew': 'You have a game in progress. Starting a new one will erase it. Start anyway?',
  'transfer.button': '💾 Transfer progress',
  'transfer.title': '💾 Transfer progress',
  'transfer.help': 'Combine progress from your phone and computer. Copy the code on one device and paste it on the other. The better collection cards, records and stars are kept.',
  'transfer.exportTitle': '1. Code for this device',
  'transfer.copy': 'Copy code',
  'transfer.copied': 'Copied! Paste it on your other device.',
  'transfer.importTitle': '2. Paste a code from another device',
  'transfer.import': 'Load and combine',
  'transfer.done': 'Progress combined!',
  'transfer.bad': "Couldn't read that code. Make sure you pasted all of it.",
  'transfer.saveFail': 'This browser cannot save progress.',
  'tut.summon': '🎲 Tap Summon to call two baby animals!',
  'tut.merge': 'Drag an animal onto the same animal at the same stage to grow it. Try dragging one onto the other!',
  'tut.wave': "All set! Tap the wave button to bring in the monsters. Starting early gives extra gold.",
  'tut.upgrade': 'Spend gold to upgrade each kind of animal. Upgrades make every animal of that kind stronger.',
  'rotate.text': 'Please turn your phone upright',
  'tab.shop': 'Shop',
  'lobby.coins': 'Coins',
  'shop.title': '🔘 Shop',
  'shop.tab.cards': 'Cards',
  'shop.tab.boosts': 'Boosts',
  'shop.tab.discs': 'Decor',
  'shop.help.cards': 'Buy a collection card for any animal or mythic. Higher dex levels make that animal permanently stronger.',
  'shop.help.boosts': 'Used once when your next run starts. You can hold one at a time.',
  'shop.help.discs': 'Change the pattern on the base under your animals. Looks only.',
  'shop.card': ({ name }) => `${name} Card`,
  'shop.cardDesc': '+1 dex card',
  'shop.using': 'In use',
  'shop.use': 'Use',
  'shop.ready': 'Ready for next run',
  'shop.waiting': 'Boost already held',
  'shop.bought': ({ name }) => `Bought: ${name}`,
  'shop.notEnough': 'Not enough coins',
  'coins.title': '🔘 Coins earned',
  'coins.wave': ({ wave }) => `Reached wave ${wave}`,
  'coins.win': 'Victory bonus',
  'coins.stars': ({ stars }) => `New stars: ${stars}`,
  'coins.daily': "Today's first win x2",
  'coins.ach': ({ count }) => `Achievements: ${count}`,
  'coins.total': 'Total',
  'tut.trait': '⭐ The first time an animal of a kind awakens (stage 4), pick one of two traits for that kind. Your pick shows as a badge on its upgrade card.',
  'tut.mythic': '✨ Gather the right animals to create a mythic beast. Check the recipes with the Mythic button. Good luck!',
  'tut.skip': 'Skip',
  'tut.next': 'Next',
  'ach.firstClear': 'First Victory',
  'ach.firstClear.desc': 'Clear all 30 waves of any map',
  'ach.allMaps': 'Conqueror',
  'ach.allMaps.desc': 'Clear all three maps',
  'ach.perfect': 'Flawless Defense',
  'ach.perfect.desc': 'Clear 30 waves without losing a life',
  'ach.allStars': 'Star Collector',
  'ach.allStars.desc': 'Get 3 stars on every map',
  'ach.firstAwaken': 'Awakening',
  'ach.firstAwaken.desc': 'Make an awakened animal',
  'ach.firstMythic': 'Birth of a Legend',
  'ach.firstMythic.desc': 'Make a mythic animal',
  'ach.allMythics': 'Beast Master',
  'ach.allMythics.desc': 'Fight with all 5 mythic beasts',
  'ach.endless40': 'Endless March',
  'ach.endless40.desc': 'Hold until wave 40 in Endless mode',
  'ach.endless60': 'Immortal Guardian',
  'ach.endless60.desc': 'Hold until wave 60 in Endless mode',
  'ach.kills1000': 'Thousand Hunts',
  'ach.kills1000.desc': 'Defeat 1000 monsters in total',
  'ach.golden10': 'Gold Hunter',
  'ach.golden10.desc': 'Catch 10 golden toads in total',
  'ach.dexMax': 'Collection Expert',
  'ach.dexMax.desc': 'Raise one collection entry to max level (10)',
  'ach.button': '🏆 Achievements',
  'ach.count': ({ have, total }) => `${have}/${total} done`,
  'ach.title': '🏆 Achievements',
  'ach.help': 'Earn collection cards by completing achievements. They are checked when a game ends.',
  'ach.reward': ({ common, mythic }) => [common && `${common} animal card${common > 1 ? 's' : ''}`, mythic && `${mythic} mythic card${mythic > 1 ? 's' : ''}`].filter(Boolean).join(' + '),
  'ach.done': 'Done!',
  'ach.unlocked': '🏆 Achievement unlocked!',
  'intro.new': 'New monster!',
  'dex.button': '📖 Collection',
  'dex.total': ({ total, max }) => `Total level ${total}/${max}`,
  'dex.title': '📖 Collection',
  'dex.help': 'Clear all 30 waves of a normal game to get cards. Harder maps and more stars give more cards, and mythic cards only drop on Normal and Hard. Collect the same card to level it up: each level permanently adds 3% damage to that animal (max level 10).',
  'dex.mythicTag': 'Mythic',
  'dex.maxLevel': 'Max level',
  'dex.next': ({ have, need }) => `Next level ${have}/${need}`,
  'dex.bonus': ({ pct: p }) => `Damage +${p}%`,
  'dex.count': ({ count }) => `${count} card${count === 1 ? '' : 's'}`,
  'dex.traits': '⭐ Awakening traits (pick one each run)',
  'common.close': 'Close',
  'common.yes': 'Yes',
  'common.no': 'No',
  'hud.wave': 'Wave',
  'hud.music': 'Music',
  'hud.sfx': 'Sound effects',
  'hud.musicOff': 'Music off',
  'hud.musicOn': 'Music on',
  'hud.sfxOff': 'Sound effects off',
  'hud.sfxOn': 'Sound effects on',
  'hud.speed': 'Speed',
  'hud.pause': 'Pause',
  'hud.menu': 'Maps',
  'hud.board': 'Game board',
  'hud.panel': 'Animals',
  'hud.nextWave': '▶ Next wave',
  'hud.skip': ({ left }) => `⏭ Start now ${left}s +${left}🪙`,
  'hud.pickCard': 'Pick a card',
  'hud.lastWave': 'Final wave',
  'hud.waveRunning': ({ wave }) => `Wave ${wave} in progress`,
  'hud.summon': '🎲 Summon',
  'hud.mythic': '✨ Mythic',
  'hud.upgrade': ({ name }) => `Upgrade ${name}`,
  'hud.upgradesTitle': 'Upgrades',
  'hud.hint': 'Drag an animal onto the same animal at the same stage to grow a random animal',
  'hud.cardsTaken': ({ list }) => `Cards: ${list}`,
  'boss.title': 'BOSS',
  'boss.default': 'Something is coming…',
  'boss.coming': ({ name }) => `The ${name} is coming…`,
  'boss.skill': ({ skill }) => `Ability: ${skill}`,
  'mythic.title': '✨ Mythic Fusion',
  'mythic.help': 'Gather the 2 awakened animals and 1 adult animal shown to turn them into a mythic beast.',
  'mythic.make': 'Make',
  'mythic.material': ({ stage, animal }) => `${stage} ${animal}`,
  'cards.title': 'Pick one card',
  'trait.title': ({ name }) => `${name} awakened! Pick a trait`,
  'trait.sub': ({ name }) => `Applies to every ${name} this run`,
  'info.trait': ({ name }) => `Trait: ${name}`,
  'hud.pickTrait': 'Pick a trait',
  'mission.reward': ({ reward, left }) => `Reward ${reward} · ${left} wave${left === 1 ? '' : 's'} left`,
  'mission.summons': ({ n }) => `${n} free summons`,
  'mission.upgrade': '+1 upgrade',
  'info.mythic': ({ icon, name }) => `${icon} ${name} · Mythic`,
  'info.animal': ({ name, stage, grade }) => `${name} · ${stage} (${grade})`,
  'info.sell': ({ gold }) => `Sell +${gold}`,
  'stat.damage': ({ value }) => `Damage ${value}`,
  'stat.range': ({ value }) => `Range ${value}`,
  'stat.rangeAll': 'Range: whole map',
  'stat.speed': ({ value }) => `Speed ${value}/s`,
  'stat.splash': ({ value }) => `Splash ${value}`,
  'stat.shots': ({ value }) => `${value} fox fires`,
  'stat.burn': ({ value }) => `Burn ${value}/s`,
  'stat.slow': ({ value }) => `Slow ${value}%`,
  'stat.poison': ({ value }) => `Poison ${value}/s`,
  'stat.boss': ({ value }) => `Boss x${value}`,
  'stat.groundOnly': "Can't hit flying enemies (bats)",
  'pause.resume': '▶ Resume',
  'pause.music': '🎵 Music',
  'pause.sfx': '🔊 Sound',
  'pause.restart': '🎯 Restart',
  'pause.lobby': '🚩 Back to lobby',
  'pause.confirmRestart': 'Restart this map from the beginning? Your progress in this run will be lost.',
  'hud.waveLeft': ({ left }) => `${left}s`,
  'pause.label': 'Paused',
  'result.win': '🎉 Victory!',
  'result.lose': '💔 Defeat',
  'result.newBest': '🏆 New record!',
  'result.endlessOver': '♾️ Endless run over',
  'result.endlessDetail': ({ wave, best }) => `Held until wave ${wave} · Best ${best}`,
  'result.livesLeft': ({ lives }) => `Lives left ${lives}`,
  'result.reached': ({ wave, max }) => `Held until wave ${wave}/${max}`,
  'result.firstWave': "Couldn't hold the first wave",
  'result.retry': 'Retry',
  'result.menu': 'Maps',
  'result.rewards': '🎁 Clear rewards',
  'result.levelUp': '📖 Level up',
  'result.kills': 'Kills',
  'result.leaked': 'Missed',
  'result.time': 'Time',
  'result.ranking': '🏅 Damage ranking',
  'result.traits': '⭐ Traits this run',
  'result.killCount': ({ kills }) => `${kills} kills`,
  'fx.golden': '✨ A golden toad appears!',
  'fx.escaped': 'It got away…',
  'fx.newMission': '🎯 New mission!',
  'fx.missionDone': '🎯 Mission complete!',
  'fx.missionFail': 'Mission failed…',
  'fx.mythic': ({ name }) => `A mythic is born! ${name}`,
  'fx.awaken': 'Awakened!',
  'fx.grow': 'Grown!',
  'fx.firstMerge': 'Merging makes them stronger!',
  'fx.waveClear': ({ bonus }) => `Wave clear +${bonus}`,
  'fx.rage': 'Rage!',
  'fx.split': 'Split!',
  'fx.summon': 'Summon!',
  'fx.dash': 'Dash!',
  'fx.roar': 'Roar!',
};

// 사전에 없는 문장은 키를 그대로 보여 준다(빠진 번역이 눈에 띄게)
export function t(key, vars = {}) {
  const entry = (current === 'en' ? EN : KO)[key] ?? KO[key];
  if (entry === undefined) return key;
  return typeof entry === 'function' ? entry(vars) : entry;
}

// 게임 데이터 이름의 영어
const EN_TOWERS = { squirrel: 'Squirrel', elephant: 'Elephant', penguin: 'Penguin', eagle: 'Eagle', snake: 'Snake' };
const EN_STAGES = ['Baby', 'Young', 'Adult', 'Awakened'];
const EN_GRADES = ['Common', 'Rare', 'Legendary', 'Mythic'];
const EN_MYTHICS = {
  phoenix: { name: 'Phoenix', desc: 'Shoots fire feathers that leave burning flames behind' },
  gumiho: { name: 'Gumiho', desc: 'Fox fire chases several enemies and sometimes stuns them for 1 second' },
  cheonma: { name: 'Cheonma', desc: 'A wind gust pierces every enemy in a line and speeds up nearby animals' },
  haetae: { name: 'Haetae', desc: 'Shakes the ground to damage and slow every enemy on the map' },
  girin: { name: 'Girin', desc: 'Attacks very fast and is strong against bosses. Its kills give extra gold' },
};
const EN_ENEMIES = {
  golden: { name: 'Golden Toad' },
  boss: { name: 'Red Dokkaebi Chief', skill: 'Rage — 1.5x faster below half health' },
  slimeKing: { name: 'Water Ghost King', skill: 'Split — releases 2 droplets at 75%, 50% and 25% health' },
  lich: { name: 'Grim Reaper', skill: 'Summon — calls a ghost soldier every 5 seconds' },
  lavaGolem: { name: 'Bulgasari', skill: 'Tough — its iron body takes 30% less damage' },
  shadowWolf: { name: 'Eodukshini', skill: 'Dash — 3x faster for 1.5 seconds every 6 seconds' },
  dragon: { name: 'Imugi', skill: 'Roar — stuns nearby animals for 2 seconds every 8 seconds' },
};
const EN_MAPS = {
  meadow: { name: 'Easy', place: 'Rocky Hill' },
  forest: { name: 'Normal', place: 'Forest' },
  canyon: { name: 'Hard', place: 'Sea' },
};
const EN_CARDS = {
  haste: { name: 'Swift Claws', desc: () => `All animals attack ${pct(CARD_POWER.haste)}% faster` },
  eye: { name: 'Hawk Eye', desc: () => `All animals +${CARD_POWER.eye} range` },
  treasure: { name: 'Treasure Chest', desc: () => `+${CARD_POWER.treasure} gold` },
  heal: { name: 'First Aid', desc: () => `+${CARD_POWER.heal} lives (max 20)` },
  lucky: { name: 'Lucky Summon', desc: () => `Summon ${CARD_POWER.lucky} baby animals for free` },
  bounty: { name: 'Bounty', desc: () => `+${CARD_POWER.bounty} gold per kill` },
  frost: { name: 'Frost Wind', desc: () => `All monsters move ${pct(1 - CARD_POWER.frost)}% slower` },
  hunter: { name: 'Boss Hunter', desc: () => `+${pct(CARD_POWER.hunter)}% damage to bosses` },
};
const EN_MISSIONS = {
  kill: ({ goal }) => `Defeat ${goal} monsters`,
  noLeak: () => 'Clear a wave without losing a life',
  awaken: () => 'Make an awakened animal',
  trio: () => 'Gather 3 of the same animal',
  golden: () => 'Catch the golden toad',
  skip: () => 'Start a wave early 3 times',
  upgrade: () => 'Upgrade animals 2 times',
  mythic: () => 'Make a mythic animal',
};

const en = () => current === 'en';
export const towerName = (id) => (en() ? EN_TOWERS[id] : TOWERS[id].name);
export const mythicName = (id) => (en() ? EN_MYTHICS[id].name : MYTHICS[id].name);
export const mythicDesc = (id) => (en() ? EN_MYTHICS[id].desc : MYTHICS[id].desc);
// 동물이면 동물 이름, 신화면 신화 이름
export const unitName = (id) => (MYTHICS[id] ? mythicName(id) : towerName(id));
// 일반 몬스터 이름과 처음 나올 때의 한 줄 안내 (보스 이름은 data/enemies.js)
// 일반 요괴 이름과 한 줄 설명 (docs/art-bible.md 5절)
const BASIC_ENEMIES = {
  soldier: { ko: ['도깨비 졸개', '방망이를 든 기본 요괴예요.'], en: ['Dokkaebi Grunt', 'A basic goblin with a club.'] },
  runner: { ko: ['바람 도깨비', '아주 빨라요. 사거리가 긴 동물로 일찍 잡아요.'], en: ['Wind Dokkaebi', 'Very fast. Catch it early with long-range animals.'] },
  splitter: { ko: ['물방울 요괴', '쓰러지면 작은 물방울 2개로 나뉘어요.'], en: ['Water Droplet', 'Splits into 2 small droplets when defeated.'] },
  mini: { ko: ['물방울 새끼', '물방울 요괴가 나뉜 작은 물방울이에요.'], en: ['Little Droplet', 'A small droplet split from a water droplet.'] },
  tank: { ko: ['바위 요괴', '느리지만 체력이 아주 많아요. 강한 공격을 모아요.'], en: ['Rock Yokai', 'Slow but very tough. Focus your strongest attacks.'] },
  shield: { ko: ['귀신 병졸', '장승 방패로 직접 공격을 반쯤 막아요. 독은 그대로 들어가요.'], en: ['Ghost Soldier', 'Its jangseung shield blocks about half of direct damage. Poison still works.'] },
  bat: { ko: ['박쥐 요괴', '날아다녀서 코끼리·뱀은 공격하지 못해요. 다람쥐·펭귄·독수리로 잡아요.'], en: ['Bat Yokai', "It flies, so elephants and snakes can't hit it. Use squirrels, penguins or eagles."] },
  healer: { ko: ['산삼 정령', '3초마다 주변 요괴를 회복시켜요. 먼저 잡아요!'], en: ['Ginseng Spirit', 'Heals nearby monsters every 3 seconds. Take it out first!'] },
};
export const enemyName = (id) => (BASIC_ENEMIES[id] ? BASIC_ENEMIES[id][en() ? 'en' : 'ko'][0] : en() ? EN_ENEMIES[id].name : ENEMIES[id].name);
export const enemyTip = (id) => BASIC_ENEMIES[id]?.[en() ? 'en' : 'ko'][1] ?? '';
export const bossSkill = (id) => (en() ? EN_ENEMIES[id].skill : ENEMIES[id].skill);
export const mapName = (id) => (en() ? EN_MAPS[id].name : MAPS.find((m) => m.id === id).name);
export const mapPlace = (id) => (en() ? EN_MAPS[id].place : MAPS.find((m) => m.id === id).place);
export const stageName = (i) => (en() ? EN_STAGES[i] : STAGE_NAMES[i]);
export const gradeName = (i) => (en() ? EN_GRADES[i] : GRADE_NAMES[i]);

// 카드 id는 'haste'처럼 하나이거나, 동물 특훈은 'train:다람쥐 id'
export function cardName(id) {
  if (!en()) return CARDS[id].name;
  const [kind, animal] = id.split(':');
  return kind === 'train' ? `${EN_TOWERS[animal]} Training` : EN_CARDS[kind].name;
}
export function cardDesc(id) {
  if (!en()) return CARDS[id].desc;
  const [kind, animal] = id.split(':');
  return kind === 'train' ? `${EN_TOWERS[animal]} damage +${pct(CARD_POWER.train)}%` : EN_CARDS[kind].desc();
}

// 동물 특성 이름과 설명 (type: 동물 id, key: 'a'·'b')
export const traitName = (type, key) => (en() ? TRAITS[type][key].en[0] : TRAITS[type][key].name);
export const traitDesc = (type, key) => (en() ? TRAITS[type][key].en[1] : TRAITS[type][key].desc);

// 상점 판 도움·원판 무늬 이름 (data/shop.js)
export const boostName = (id) => (en() ? SHOP.boosts[id].en[0] : SHOP.boosts[id].name);
export const boostDesc = (id) => (en() ? SHOP.boosts[id].en[1] : SHOP.boosts[id].desc);
export const discName = (id) => (en() ? SHOP.discs[id].en : SHOP.discs[id].name);

// 미션 목표와 진행 (예: '몬스터 34마리 처치 (0/34)')
export function missionLabel(m) {
  const def = MISSIONS[m.id];
  const text = en() ? EN_MISSIONS[m.id](m) : (typeof def.text === 'function' ? def.text(m) : def.text);
  return `${text} (${Math.min(m.progress, m.goal)}/${m.goal})`;
}

// index.html의 고정 글자: data-i18n(글자), data-i18n-label(aria-label과 title)
// setText: 글자를 넣는 방법(이모지를 도트 아이콘으로 바꾸는 ui/icons.js의 setRich를 넘긴다)
export function applyStatic(root, setText = (node, text) => { node.textContent = text; }) {
  for (const node of root.querySelectorAll('[data-i18n]')) setText(node, t(node.dataset.i18n));
  for (const node of root.querySelectorAll('[data-i18n-label]')) {
    const text = t(node.dataset.i18nLabel);
    node.setAttribute('aria-label', text);
    if (node.hasAttribute('title')) node.title = text;
  }
}
