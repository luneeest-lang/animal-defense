// 첫 화면(§125): 켤 때 한 번 로비 위를 덮는 신수단 대문. 화면을 누르면 문이 열리고 로비가 나온다.
// '계정 연결'(달밤 로그인 화면)은 서버가 준비될 때까지 숨긴다. 미리보기: 주소 뒤에 ?account=1
import { t } from '../i18n.js';
import { VERSION } from '../version.js';
import { paintGate, paintMoon } from './titleArt.js';

const ACCOUNT_READY = false; // 구글·애플 로그인과 기록 서버가 준비되면 true (그때 약관·개인정보 안내 링크도 넣는다)
const OPEN_MS = 620;
const FADE_MS = 320;

// 웹게임 사이트는 바로 게임이 보여야 하고, 자동 검사·촬영은 로비부터 시작한다
export const showsTitle = ({ crazy = false, automated = false }) => !crazy && !automated;
export const accountOpen = (search) => ACCOUNT_READY || /[?&]account=1(&|$)/.test(search);
// 시안(390×844) 1칸이 화면에서 몇 px인지: 폭에 맞추고, 낮은 화면에서는 줄인다
export const titleUnit = (w, h) => Math.min(w / 390, h / 790);

export function createTitle({ sound, onEnter }) {
  const $ = (id) => document.getElementById(id);
  const root = $('title');
  const account = $('account');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  let openAt = 0;

  // 캔버스를 화면 크기에 맞추고, 시안 좌표의 bottom이 화면의 아래에서 lift만큼 위에 오게 한다
  function fit(canvas, u, bottom, lift) {
    const W = window.innerWidth; const H = window.innerHeight;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr); const h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * (W / 2 - 195 * u), dpr * (H - lift - bottom * u));
    return [ctx, { l: 195 - W / 2 / u, r: 195 + W / 2 / u, t: bottom - (H - lift) / u, b: bottom + lift / u }];
  }

  function draw(now) {
    if (!account.hidden) {
      const lift = $('account-sheet').offsetHeight;
      const u = Math.min(window.innerWidth / 390, (window.innerHeight - lift) / 540);
      account.style.setProperty('--u', u);
      account.style.setProperty('--lift', `${lift}px`);
      paintMoon(...fit($('account-art'), u, 562, lift), now, still);
    } else {
      const u = titleUnit(window.innerWidth, window.innerHeight);
      root.style.setProperty('--u', u);
      const k = openAt ? Math.min(1, (now - openAt) / OPEN_MS) : 0;
      paintGate(...fit($('title-art'), u, 844, 0), now, k * k * (3 - 2 * k), still);
    }
  }
  const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };

  function leave() {
    cancelAnimationFrame(raf);
    root.hidden = true;
    onEnter();
  }
  function enter() {
    if (openAt) return;
    openAt = performance.now();
    sound.play('awaken');
    if (still) { leave(); return; }
    root.classList.add('opening');
    setTimeout(() => root.classList.add('gone'), OPEN_MS);
    setTimeout(leave, OPEN_MS + FADE_MS);
  }

  $('title-start').addEventListener('click', enter);
  $('btn-title-news').addEventListener('click', () => { $('news').hidden = false; });
  $('btn-close-news').addEventListener('click', () => { $('news').hidden = true; });
  $('news').addEventListener('click', (e) => { if (e.target === $('news')) $('news').hidden = true; });
  $('btn-title-settings').addEventListener('click', () => { $('settings').hidden = false; });
  $('title-ver').textContent = VERSION;
  $('btn-account').hidden = !accountOpen(window.location.search);
  $('btn-account').addEventListener('click', () => { $('account-msg').textContent = t('account.terms'); account.hidden = false; });
  for (const id of ['btn-close-account', 'btn-guest']) $(id).addEventListener('click', () => { account.hidden = true; });
  for (const id of ['btn-google', 'btn-apple']) $(id).addEventListener('click', () => { $('account-msg').textContent = t('account.soon'); });

  root.classList.add('ready');
  raf = requestAnimationFrame(loop);
}
