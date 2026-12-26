// 뒤로 가기 단추(§122): 열린 창이 있으면 맨 위 창을 닫고, 전투 중이면 일시정지, 로비면 끌지 묻는다.
// 앱(Capacitor)에서는 App 플러그인의 backButton, 휴대폰 브라우저에서는 방문 기록 한 칸을 두고 popstate로 듣는다.
// [창 id, 닫는 단추 id] 위에 뜨는 것부터. 단추가 null이면 뒤로 가기로 닫지 않는다(광고)
export const BACK_LAYERS = [
  ['ad-test', null],
  ['confirm', 'confirm-cancel'],
  ['first-done', 'btn-first-done'],
  ['news', 'btn-close-news'],
  ['privacy', 'btn-close-privacy'],
  ['key-pop', 'btn-close-key'],
  ['name-pop', 'btn-close-name'],
  ['continue-pop', 'btn-continue-no'],
  ['luck-pop', 'btn-close-luck'],
  ['pause-pop', 'btn-close-pause'],
  ['result', 'btn-result-menu'],
  ['mythic-pick', 'btn-close-mythic'],
  ['settings', 'btn-close-settings'],
  ['daily-pop', 'btn-close-daily'],
  ['lead-pop', 'btn-close-lead'],
  ['map-pop', 'btn-close-maps'],
  ['transfer', 'btn-close-transfer'],
  ['shop', 'btn-close-shop'],
  ['quest', 'btn-close-quest'],
  ['rank', 'btn-close-rank'],
  ['att', 'btn-close-att'],
  ['ach', 'btn-close-ach'],
  ['dex', 'btn-close-dex'],
  ['tower-info', 'btn-close-info'],
];

// 맨 위에 열린 창을 닫는다. 한 일이 있으면 true, 열린 창이 없으면 false
export function closeTop(isOpen, press) {
  const top = BACK_LAYERS.find(([id]) => isOpen(id));
  if (!top) return false;
  if (top[1]) press(top[1]);
  return true;
}

const visible = (id) => (document.getElementById(id)?.getClientRects().length ?? 0) > 0;
const click = (id) => document.getElementById(id)?.click();

// inGame(): 전투 중이면 일시정지하고 true. askExit(): 끌지 묻고 Promise<boolean>
export function attachBack({ inGame, askExit }) {
  const app = window.Capacitor?.Plugins?.App;
  if (app?.addListener) {
    app.addListener('backButton', () => {
      if (closeTop(visible, click) || inGame()) return;
      askExit().then((yes) => { if (yes) app.exitApp?.(); });
    });
    return;
  }
  // 다른 사이트 안에 끼워진 게임은 그 사이트의 방문 기록을 건드리지 않는다
  if (window.top !== window) return;
  // 방문 기록 한 칸: 화면을 한 번 누른 뒤에 둔다(누르기 전에 두면 브라우저가 건너뛴다)
  let armed = !!history.state?.tdBack;
  let leaving = false; // 끌지 묻는 중이거나 나가는 중(이때 누른 것으로 다시 한 칸을 두면 나가지 못한다)
  const arm = () => {
    if (armed || leaving) return;
    try { history.pushState({ tdBack: true }, ''); armed = true; } catch { /* 기록을 못 쓰는 곳에서는 원래 뒤로 가기 */ }
  };
  window.addEventListener('pointerdown', arm, { passive: true });
  window.addEventListener('popstate', () => {
    if (!armed) return;
    armed = false;
    if (closeTop(visible, click) || inGame()) { arm(); return; }
    leaving = true;
    askExit().then((yes) => {
      if (!yes) { leaving = false; arm(); return; }
      history.back();
      setTimeout(() => { leaving = false; }, 1000); // 돌아갈 곳이 없으면 그대로 논다
    });
  });
}
