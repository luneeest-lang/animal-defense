// 첫 화면(§125): 켤 때 한 번 로비 위를 덮는 신수단 대문. 아래 로그인 판에서 손님으로 시작하면 문이 열리고 로비가 나온다.
// 구글·애플은 기록 서버가 준비될 때까지 '아직 준비 중'이라고만 알린다
import { t } from '../i18n.js';
import { VERSION } from '../version.js';
import { paintGate } from './titleArt.js';

const OPEN_MS = 620;
const FADE_MS = 320;
const FLOOR = 756; // 시안 좌표에서 로그인 판의 윗변이 닿는 높이(문지기 발밑)
const ROOF = 164; // 지붕 꼭대기
const ROOF_GAP = 24; // 지붕 위로 비우는 px. 양옆 아이콘이 지붕과 겹치지 않는다

// 웹게임 사이트는 바로 게임이 보여야 하고, 자동 검사·촬영은 로비부터 시작한다
export const showsTitle = ({ crazy = false, automated = false }) => !crazy && !automated;
// 시안(폭 390) 1칸이 화면에서 몇 px인지: 폭에 맞추고, 로그인 판과 위 여백을 뺀 높이에 대문이 다 들어가게 줄인다
export const titleUnit = (w, h, sheet, top = 0) => Math.min(w / 390, (h - sheet - top - ROOF_GAP) / (FLOOR - ROOF));

export function createTitle({ sound, onEnter }) {
  const $ = (id) => document.getElementById(id);
  const root = $('title');
  const canvas = $('title-art');
  const sheet = $('title-sheet');
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  let openAt = 0;

  function draw(now) {
    const W = window.innerWidth; const H = window.innerHeight;
    const lift = sheet.offsetHeight;
    const u = titleUnit(W, H, lift, $('btn-title-news').offsetTop - 14); // 아이콘은 안전 영역에서 14px 아래에 있다
    root.style.setProperty('--u', u);
    root.style.setProperty('--lift', `${lift}px`);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(W * dpr); const h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * (W / 2 - 195 * u), dpr * (H - lift - FLOOR * u));
    const k = openAt ? Math.min(1, (now - openAt) / OPEN_MS) : 0;
    paintGate(ctx, { l: 195 - W / 2 / u, r: 195 + W / 2 / u, t: FLOOR - (H - lift) / u, b: FLOOR + lift / u }, now, k * k * (3 - 2 * k), still);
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

  $('btn-guest').addEventListener('click', enter);
  for (const id of ['btn-google', 'btn-apple']) $(id).addEventListener('click', () => { $('account-msg').textContent = t('account.soon'); });
  $('btn-title-news').addEventListener('click', () => { $('news').hidden = false; });
  $('btn-close-news').addEventListener('click', () => { $('news').hidden = true; });
  $('news').addEventListener('click', (e) => { if (e.target === $('news')) $('news').hidden = true; });
  $('btn-title-settings').addEventListener('click', () => { $('settings').hidden = false; });
  $('title-ver').textContent = VERSION;

  root.classList.add('ready');
  raf = requestAnimationFrame(loop);
}
