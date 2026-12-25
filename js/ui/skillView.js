// 전투 화면의 필살기 단추 줄·등장 장면과 보스 큰 체력 막대 (§129). 규칙은 core/skills.js
import { MYTHICS } from '../data/mythics.js';
import { enemyLook } from '../data/sprites.js';
import { t, mythicName, enemyName } from '../i18n.js';
import { mainBoss } from '../core/enemies.js';
import { skillList } from '../core/skills.js';
import { mythicLook, lookKey } from './skins.js';
import { bakeSprites } from './pixel.js';

export const CUTIN_MS = 1050;
// 등장 띠 색: 어두운 쪽 → 밝은 쪽
const BAND = {
  phoenix: '#7a1206, #f0541a 45%, #ffc24a', gumiho: '#0e2a6a, #2f86e0 45%, #bfeaff', cheonma: '#2c1466, #8455e6 45%, #e0ccff',
  haetae: '#4a3218, #b98a4a 45%, #ffe6b0', girin: '#0c4a34, #2bb57a 45%, #d0ffe0',
};

function paint(canvas, src, flip = false) {
  const x = canvas.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? canvas.width : 0, 0);
  x.clearRect(0, 0, canvas.width, canvas.height);
  x.drawImage(src, 0, 0, canvas.width, canvas.height);
}
const canvasOf = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size });
const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };

export function createSkillView(stage, { onSkill }) {
  const bar = stage.querySelector('#skill-bar');
  const cut = stage.querySelector('#cutin');
  const boss = stage.querySelector('#boss-bar');
  const cutArt = cut.querySelector('canvas');
  const [cutWho, cutName] = [cut.querySelector('small'), cut.querySelector('b')];
  const bossArt = boss.querySelector('canvas');
  const [bossName, bossPct] = boss.querySelectorAll('span');
  const bossFills = boss.querySelectorAll('i');
  const buttons = {};
  for (const id of Object.keys(MYTHICS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'skill-btn';
    b.dataset.id = id;
    b.hidden = true;
    b.style.setProperty('--c', MYTHICS[id].color);
    const left = document.createElement('i');
    const tag = document.createElement('em');
    b.append(canvasOf(64), left, tag);
    b.addEventListener('click', () => onSkill(id));
    bar.append(b);
    buttons[id] = { b, left, tag, look: null };
  }
  let shownBoss = null;
  let endCut = null;
  cut.addEventListener('pointerdown', () => endCut?.());

  return {
    // rate: 게임 시간이 실제보다 몇 배 빠른지 (남은 초를 실제 초로 보여 준다)
    update(game, rate) {
      const list = game.status === 'running' ? skillList(game) : [];
      stage.classList.toggle('has-skills', list.length > 0);
      for (const [id, ui] of Object.entries(buttons)) {
        const s = list.find((x) => x.id === id);
        ui.b.hidden = !s;
        if (!s) continue;
        const look = lookKey(id);
        if (ui.look !== look) { ui.look = look; paint(ui.b.firstChild, mythicLook(id)); }
        ui.b.style.setProperty('--g', s.frac.toFixed(3));
        ui.b.classList.toggle('on', s.ready);
        set(ui.left, s.ready ? '' : String(Math.ceil(s.left / rate)));
        set(ui.tag, t('skill.tag'));
        const label = `${mythicName(id)} ${t(`skill.${id}`)}`;
        if (ui.b.getAttribute('aria-label') !== label) ui.b.setAttribute('aria-label', label);
      }
      const e = game.status === 'running' ? mainBoss(game) : null;
      boss.hidden = !e;
      stage.classList.toggle('has-boss', !!e);
      if (!e) { shownBoss = null; return; }
      if (shownBoss !== e.type) { shownBoss = e.type; paint(bossArt, bakeSprites()[enemyLook(e).sprite][0]); }
      const r = Math.max(0, Math.min(1, e.hp / e.maxHp));
      set(bossName, enemyName(e.type));
      set(bossPct, `${Math.ceil(r * 100)}%`);
      for (const f of bossFills) f.style.transform = `scaleX(${r})`;
    },
    // 신수가 크게 등장한다. 끝나면(또는 누르면 바로) done
    cutin(id, done) {
      paint(cutArt, mythicLook(id), true);
      cut.style.setProperty('--band', BAND[id]);
      set(cutWho, mythicName(id));
      const name = t(`skill.${id}`);
      // 긴 이름은 두 줄로
      cutName.replaceChildren(...(name.length > 4 ? name.split(' ').flatMap((w, i) => (i ? [document.createElement('br'), w] : [w])) : [name]));
      cut.hidden = false;
      const timer = setTimeout(() => endCut?.(), CUTIN_MS);
      endCut = () => { clearTimeout(timer); endCut = null; cut.hidden = true; done(); };
    },
    // 아직 쓸 수 없을 때: 단추가 도리도리
    nope(id) {
      const { b } = buttons[id];
      b.classList.remove('nope');
      void b.offsetWidth;
      b.classList.add('nope');
    },
  };
}
