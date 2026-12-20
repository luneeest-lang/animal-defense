// 보상형 광고 띄우기 (§103). showRewarded()는 광고를 끝까지 보면 true, 못 보거나 닫으면 false.
// 어디서 열렸는지에 따라 고른다:
//  1) 휴대폰 앱(Capacitor + AdMob 플러그인)이 있으면 AdMob 보상형 광고 — 앱으로 감쌀 때(어젠다 2단계) 광고 단위 ID를 넣는다
//  2) CrazyGames면 그 사이트의 보상형 광고
//  3) 그 밖(지금 웹 주소·시험)은 '시험 광고' 화면(3초)을 보여 주고 보상을 준다
// 광고가 도는 동안은 소리를 끈다(onStart/onEnd).
import { t } from '../i18n.js';
import { setRich } from './icons.js';

// 앱으로 감싼 뒤 채울 AdMob 보상형 광고 단위 ID (비어 있으면 Google 시험용 ID)
export const ADMOB_REWARDED = {
  android: '',
  ios: '',
  test: { android: 'ca-app-pub-3940256099942544/5224354917', ios: 'ca-app-pub-3940256099942544/1712485313' },
};

function admob() {
  return typeof window !== 'undefined' ? window.Capacitor?.Plugins?.AdMob ?? null : null;
}

async function showAdmob(plugin) {
  const os = window.Capacitor?.getPlatform?.() === 'ios' ? 'ios' : 'android';
  const adId = ADMOB_REWARDED[os] || ADMOB_REWARDED.test[os];
  try {
    await plugin.prepareRewardVideoAd({ adId, isTesting: !ADMOB_REWARDED[os] });
    const reward = await plugin.showRewardVideoAd();
    return !!reward;
  } catch {
    return false;
  }
}

function showCrazy(sdk) {
  return new Promise((resolve) => {
    try {
      sdk.ad.requestAd('rewarded', { adFinished: () => resolve(true), adError: () => resolve(false) });
    } catch {
      resolve(false);
    }
  });
}

// 시험 광고: 화면을 덮고 초를 센 뒤 보상. 자동 검사(브라우저 자동 조종)에서는 짧게
function showTest(root, seconds) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.id = 'ad-test';
    back.className = 'ad-test';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    const box = document.createElement('div');
    box.className = 'ad-test-box';
    const title = document.createElement('b');
    setRich(title, t('ad.testTitle'));
    const note = document.createElement('p');
    setRich(note, t('ad.testNote'));
    const count = document.createElement('div');
    count.className = 'ad-test-count';
    box.append(title, note, count);
    back.append(box);
    root.append(back);
    let left = seconds;
    const tick = () => {
      count.textContent = String(Math.ceil(left));
      if (left <= 0) { back.remove(); resolve(true); return; }
      left -= 1;
      setTimeout(tick, Math.min(1000, seconds * 1000));
    };
    tick();
  });
}

export function createAds({ sdk = null, root = document.body, onStart = () => {}, onEnd = () => {} } = {}) {
  let busy = false;
  return {
    async showRewarded() {
      if (busy) return false;
      busy = true;
      onStart();
      try {
        const plugin = admob();
        if (plugin) return await showAdmob(plugin);
        if (sdk?.ad) return await showCrazy(sdk);
        return await showTest(root, navigator.webdriver ? 0.3 : 3);
      } finally {
        busy = false;
        onEnd();
      }
    },
  };
}
