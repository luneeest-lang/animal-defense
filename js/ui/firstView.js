// 첫 전투(§132)의 화면: 말풍선, 짚어 주는 테두리, 끌기 손가락, 진행 줄, 첫 보상 화면. 단계 규칙은 core/first.js
import { t, mythicName, towerName } from '../i18n.js';
import { setRich, iconize } from './icons.js';
import { mythicLook } from './skins.js';
import { guideStage, guidePair, FIRST_STAGES, FIRST_MYTHIC, FIRST_UPGRADE, FIRST_REWARD } from '../core/first.js';

const STAGE_ICON = { summon: '🎲', merge: '🐿️', awaken: '🌟', mythic: '🔥', skill: '⚡', upgrade: '🪙' };
const TIP_MS = 9000; // 싸우는 동안 정령을 더 부르라는 말은 이만큼만
const GAP = 14;
const SKILL = `.skill-btn[data-id="${FIRST_MYTHIC}"]`;
// 짚을 단추. 여기 없는 단계(fight·trait·rush·cast·last)는 말이 없다
const TARGET = {
  summon: '#btn-summon', merge: null, wave: '#btn-wave', grow: '#btn-summon', awaken: null, craft: '#btn-mythic', craft2: `.mythic-row[data-mythic="${FIRST_MYTHIC}"] .m-make`,
  skill: SKILL, upgrade: `.upgrades [data-type="${FIRST_UPGRADE}"]`, luck: '#btn-luck', luck2: '#btn-luck-bet', feed: null, free: '#btn-summon', boss: SKILL, lobby: '#btn-play',
};
const DRAG = new Set(['merge', 'awaken', 'feed']);
const TIP = new Set(['grow', 'free']);
// 창이 열려 있을 때는 창 아래에, 로비에서는 맵 칸 위에
const BELOW = { craft2: '.mythic-inner', luck2: '.luck-pop' };

// 말풍선 윗변: 단추 줄 바로 위. 끌 정령에 가까우면 위아래 중 더 먼 쪽, 창 아래에 자리가 없으면 null(숨김)
export function bubbleTop({ height, screen, above = screen, below = null, top = 0, points = [] }) {
  if (below !== null) return below + GAP + height <= screen - 8 ? below + GAP : null;
  const y = above - GAP - height;
  const room = (from) => Math.min(...points.map((p) => Math.max(from - p.y, p.y - from - height))); // 가장 가까운 정령까지
  return room(y) < 30 && room(top + GAP) > room(y) ? top + GAP : y;
}

export function createFirstView(root, { onSkip, onDone }) {
  const $ = (s) => root.querySelector(s);
  const box = $('#tutorial');
  const ring = $('.tut-ring');
  const finger = $('.tut-finger');
  const bubble = $('.tut-bubble');
  const text = $('.tut-text');
  const skip = $('#btn-tut-skip');
  const done = $('#first-done');
  const steps = root.createElement('div'); // 강화 칸 자리에 겹쳐 놓는다
  steps.id = 'first-steps';
  skip.addEventListener('click', onSkip);
  $('#btn-first-done').addEventListener('click', () => { done.hidden = true; onDone(); });
  let shown = null;
  const rect = (s) => { const r = s && $(s)?.getBoundingClientRect(); return r && r.width ? r : null; };
  const names = () => ({ mythic: mythicName(FIRST_MYTHIC), spirit: towerName(FIRST_UPGRADE) });

  function hide() { box.hidden = true; shown = null; }
  function show(key, points = []) {
    box.hidden = false;
    if (shown !== key) {
      shown = key;
      setRich(text, t(`tut.${key}`, names()));
      skip.hidden = key === 'lobby';
      bubble.classList.toggle('fit', key === 'lobby'); // 옆 단추들 사이에 들어가게
      bubble.style.animation = 'none'; void bubble.offsetWidth; bubble.style.animation = ''; // 새 말마다 톡 나타난다
    }
    const target = rect(TARGET[key]);
    ring.hidden = !target;
    if (target) Object.assign(ring.style, { left: `${target.left - 6}px`, top: `${target.top - 6}px`, width: `${target.width + 12}px`, height: `${target.height + 12}px` });
    finger.hidden = !points.length;
    if (points.length) ['x', 'y'].forEach((a) => { finger.style.setProperty(`--f${a}`, `${points[0][a]}px`); finger.style.setProperty(`--t${a}`, `${points[1][a]}px`); });
    const y = bubbleTop({
      height: bubble.offsetHeight, screen: window.innerHeight, points, top: rect('#infobar')?.bottom ?? 0,
      above: key === 'lobby' ? (rect('#btn-maps') ?? target)?.top : Math.min(...['#panel', SKILL].map((s) => rect(s)?.top ?? Infinity)),
      below: BELOW[key] ? rect(BELOW[key])?.bottom ?? null : null,
    });
    bubble.style.visibility = y === null ? 'hidden' : '';
    if (y !== null) bubble.style.top = `${y}px`;
  }

  return {
    hide,
    open() {
      root.body.classList.add('first-run');
      done.hidden = true;
      $('.upgrades').prepend(steps);
      steps.innerHTML = FIRST_STAGES.map((s) => `<span><b>${iconize(STAGE_ICON[s])}</b><small>${t(`first.${s}`)}</small></span>`).join('');
    },
    close() { hide(); steps.remove(); root.body.classList.remove('first-run', 'first-open'); },
    // busy: 창이나 연출이 떠 있어 말을 아낄 때, at: 정령의 화면 자리, poor: 소환할 골드가 없다
    draw(tut, game, { mythicOpen, luckOpen, busy, poor, now, at }) {
      const n = guideStage(tut);
      root.body.classList.toggle('first-open', n === FIRST_STAGES.length - 1); // 다 배우면 진행 줄 자리에 강화 칸이 열린다
      [...steps.children].forEach((e, i) => { e.className = i < n ? 'done' : i === n ? 'now' : ''; });
      let key = tut.step;
      if (key === 'craft' && mythicOpen) key = 'craft2';
      else if (key === 'luck' && luckOpen) key = 'luck2';
      else if (mythicOpen || luckOpen) busy = true;
      if (busy || !(key in TARGET) || (TIP.has(key) && (poor || now - tut.at > TIP_MS))) { hide(); return; }
      const pair = DRAG.has(key) ? guidePair(tut, game) : null;
      show(key, pair ? pair.map(at) : []);
    },
    lobby() { show('lobby'); },
    reward(won) {
      hide();
      const x = $('#fd-art').getContext('2d');
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, 64, 64);
      x.drawImage(mythicLook(FIRST_MYTHIC), 0, 0, 64, 64);
      $('.fd-small').textContent = t(won ? 'first.win' : 'first.welcome');
      done.querySelector('h2').textContent = t('first.joined', names());
      $('.fd-gifts').innerHTML = [['🔥', t('first.card', names()), `×${FIRST_REWARD.cards[FIRST_MYTHIC]}`], ['🪙', t('lobby.coins'), FIRST_REWARD.coins], ['💎', t('lobby.dia'), FIRST_REWARD.dia]]
        .map(([icon, name, count]) => `<span><b>${iconize(icon)}</b><small>${name}</small><em>${count}</em></span>`).join('');
      done.hidden = false;
    },
  };
}
