// 랭킹 창(§140): 오늘의 도전 · 무한 도전. 서버 주소가 없으면 탭째로 숨어 있다.
// createRankView({ rank, getSave, getMe, onClaim, ask, openName })
import { t, lang, ruleName } from '../i18n.js';
import { iconize } from './icons.js';
import { MYTHICS } from '../data/mythics.js';
import { DAILY_RULES } from '../data/daily.js';
import { dailyFor } from '../core/daily.js';
import { RANK, tierOf } from '../core/rank.js';
import { privacyHtml } from '../data/privacy.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => Number(n).toLocaleString('en-US');

export function createRankView({ rank, getSave, getMe, onClaim, ask, openName }) {
  const win = $('rank');
  const tabBtn = $('btn-rank');
  const body = $('rank-body');
  const foot = $('rank-foot');
  const msg = $('rank-msg');
  let kind = 'day';
  let data = null; // 마지막으로 받은 순위표
  let ended = []; // 끝난 기간의 내 순위
  let asked = 0; // 늦게 온 답은 버린다
  let timer = 0;
  let checkedAt = 0;

  // 개인정보 안내는 랭킹과 상관없이 설정에서도 연다
  const pv = $('privacy');
  const openPrivacy = () => { $('privacy-body').innerHTML = privacyHtml(lang()); pv.hidden = false; $('privacy-body').scrollTop = 0; };
  $('btn-privacy').addEventListener('click', () => { $('settings').hidden = true; openPrivacy(); });
  $('btn-close-privacy').addEventListener('click', () => { pv.hidden = true; });
  pv.addEventListener('click', (e) => { if (e.target === pv) pv.hidden = true; });

  const off = { check() {}, changed() {} };
  if (!rank.on) return off;
  tabBtn.hidden = false;
  $('tabs').classList.add('five');

  const icon = (id) => (MYTHICS[id] ?? MYTHICS.cheonma).icon;
  const nameOf = (r) => esc(r.name || t('name.default'));
  const pts = (n) => t('rank.pts', { n: num(n) });
  const left = (ends) => {
    const s = Math.max(0, Math.floor((ends - Date.now()) / 1000));
    if (s >= 86400) return t('quest.dh', { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600) });
    return [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
  };
  const say = (text = '') => { msg.innerHTML = iconize(text); };
  const pills = (total) => `<div class="rk-rw"><span>${t('rank.top3')} 💎${RANK.top3.dia}</span><span>${t('rank.top10')} 💎${RANK.top10.dia}</span><span>${t('rank.join')} 🔘${RANK.join.coins}</span></div>`
    + (total < RANK.minDia ? `<p class="rk-note">${t('rank.minDia', { n: RANK.minDia })}</p>` : '');
  const ready = () => { const got = getSave().rank?.got ?? []; return ended.filter((r) => !got.includes(r.board)); };
  const paintDot = () => { tabBtn.querySelector('.new-dot').hidden = !ready().length; };

  function paintJoin() {
    foot.hidden = true;
    body.innerHTML = iconize(`<div class="rk-join"><p class="rk-hello">👑<b>${t('rank.hello')}</b></p>`
      + `<div class="rk-r rk-me"><span class="av">${icon(getMe().lead)}</span><span class="nm">${nameOf(getMe())}<small>Lv.${getMe().level}</small></span><button type="button" class="btn paper rk-rename">${t('rank.rename')}</button></div>`
      + `<p class="rk-note">${t('rank.joinText')}</p>${pills(RANK.minDia)}`
      + `<button type="button" class="btn primary big-btn rk-go">${t('rank.go')}</button><button type="button" class="rk-link rk-pv">${t('privacy.title')}</button></div>`);
    body.querySelector('.rk-rename').addEventListener('click', openName);
    body.querySelector('.rk-pv').addEventListener('click', openPrivacy);
    body.querySelector('.rk-go').addEventListener('click', () => { if (rank.join()) load(); else say(t('rank.saveFail')); });
  }

  function paint() {
    for (const b of $('rank-tabs').children) {
      const on = b.dataset.tab === kind;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    }
    $('rank-tabs').hidden = !rank.joined;
    if (!rank.joined) { paintJoin(); return; }
    foot.hidden = false;
    if (data === null) { body.innerHTML = `<p class="rk-wait">${t('rank.loading')}</p>`; return; }
    if (data === false) {
      body.innerHTML = `<p class="rk-wait">${t('rank.offline')}</p><button type="button" class="btn primary big-btn rk-again">${t('rank.again')}</button>`;
      body.querySelector('.rk-again').addEventListener('click', load);
      return;
    }
    const day = kind === 'day';
    const rule = day ? dailyFor(data.board.split(':')[1]).rule : null;
    // 순위표 날짜는 한국 시간. 기기 날짜가 다르면 오늘의 도전 점수가 올라가지 않으므로 알린다
    const away = day && data.board.split(':')[1] !== new Date().toLocaleDateString('sv-SE');
    const [p1, p2, p3] = data.rows;
    const pod = (r, n) => (r ? `<button type="button" class="p p${n}${r.mine ? ' mine' : ''}" data-pid="${r.pid}"><i class="k">${n}</i><span class="av">${icon(r.lead)}</span><span class="n">${nameOf(r)}</span><span class="s">${pts(r.score)}</span></button>` : '<span></span>');
    const sub = (r) => `Lv.${r.level}${day ? '' : ` · ${t('rank.wave', { n: r.wave })}`}`;
    const row = (r) => `<button type="button" class="rk-r${r.mine ? ' mine' : ''}" data-pid="${r.pid}"><span class="no">${r.rank}</span><span class="av">${icon(r.lead)}</span><span class="nm">${nameOf(r)}<small>${sub(r)}</small></span><span class="sc">${pts(r.score)}</span></button>`;
    const me = data.me;
    const my = getMe();
    body.innerHTML = iconize(`<div class="rk-info"><span>${day ? `${DAILY_RULES[rule].icon} ${t('rank.rule', { rule: ruleName(rule) })}` : `🚩 ${t('rank.week')}`}</span><span class="rk-time">⏱<b>${left(data.ends)}</b></span></div>`
      + `<p class="rk-note">${t(away ? 'rank.kst' : day ? 'rank.how.day' : 'rank.how.endless')}</p>`
      + ready().map((r) => { const g = tierOf(r.rank, r.total); return `<div class="rk-got"><span>${t(r.board.startsWith('day') ? 'rank.was.day' : 'rank.was.endless', { day: r.board.slice(-5).replace('-', '/'), n: r.rank })}</span><button type="button" class="btn primary" data-board="${r.board}">${g.dia ? `💎${g.dia}` : `🔘${g.coins}`} ${t('ach.claim')}</button></div>`; }).join('')
      + (p1 ? `<div class="rk-pod">${pod(p2, 2)}${pod(p1, 1)}${pod(p3, 3)}</div>` : `<p class="rk-wait">${t('rank.empty')}</p>`)
      + `<div class="rk-l">${data.rows.slice(3).map(row).join('')}</div>${p1 ? `<p class="rk-note">${t('rank.tapReport')}</p>` : ''}`);
    foot.querySelector('.rk-mine').innerHTML = iconize(me
      ? `<span class="no">${me.rank}</span><span class="av">${icon(my.lead)}</span><span class="nm">${t('rank.me', { name: nameOf(my) })}<small>${t('rank.pct', { n: Math.max(1, Math.ceil((me.rank / data.total) * 100)) })}</small></span><span class="sc">${pts(me.score)}</span>`
      : `<span class="no">–</span><span class="av">${icon(my.lead)}</span><span class="nm">${t('rank.me', { name: nameOf(my) })}<small>${t(day ? 'rank.none.day' : 'rank.none.endless')}</small></span>`);
    foot.querySelector('.rk-pills').innerHTML = iconize(pills(data.total));
    for (const b of body.querySelectorAll('[data-board]')) b.addEventListener('click', () => claim(b.dataset.board));
    for (const b of body.querySelectorAll('[data-pid]')) if (!b.classList.contains('mine')) b.addEventListener('click', () => report(Number(b.dataset.pid)));
  }

  function claim(board) {
    const r = ended.find((x) => x.board === board);
    const got = r && onClaim(r);
    if (got) say(t('quest.got', { list: got.dia ? `💎${got.dia}` : `🔘${got.coins}` }));
    paintDot();
    paint();
  }
  async function report(pid) {
    const r = data?.rows.find((x) => x.pid === pid);
    if (!r || !(await ask(t('rank.reportAsk', { name: r.name || t('name.default') }), t('rank.report')))) return;
    say(t((await rank.report(pid)) ? 'rank.reported' : 'rank.reportFail'));
  }

  async function load() {
    const n = ++asked;
    data = null;
    say();
    paint();
    if (!rank.joined) return;
    await rank.flush();
    const [b, e] = await Promise.all([rank.board(kind), rank.ended()]);
    if (n !== asked) return;
    data = b ?? false;
    if (b) ended = e;
    paintDot();
    paint();
  }
  const close = () => { win.hidden = true; clearInterval(timer); };
  tabBtn.addEventListener('click', () => {
    win.hidden = false;
    load();
    clearInterval(timer);
    timer = setInterval(() => {
      const el = body.querySelector('.rk-time b');
      if (!el || !data) return;
      if (Date.now() >= data.ends) load(); else el.textContent = left(data.ends);
    }, 1000);
  });
  $('btn-close-rank').addEventListener('click', close);
  win.addEventListener('click', (e) => { if (e.target === win) close(); });
  for (const b of $('rank-tabs').children) b.addEventListener('click', () => { if (kind !== b.dataset.tab) { kind = b.dataset.tab; load(); } });
  foot.querySelector('.rk-pv').addEventListener('click', openPrivacy);
  foot.querySelector('.rk-leave').addEventListener('click', async () => {
    if (!(await ask(t('rank.leaveAsk'), t('rank.leaveOk')))) return;
    if (await rank.leave()) { ended = []; paintDot(); paint(); say(t('rank.left')); } else say(t('rank.leaveFail'));
  });
  return {
    // 로비에 올 때: 못 올린 점수를 보내고, 받을 보상이 있으면 빨간 점 (10분에 한 번만 묻는다)
    async check() {
      paintDot();
      if (!rank.joined || Date.now() - checkedAt < 600000) return;
      checkedAt = Date.now();
      await rank.flush();
      ended = await rank.ended();
      paintDot();
    },
    // 닉네임이나 대표 신수를 바꿨을 때
    async changed() {
      if (!win.hidden && !rank.joined) paint();
      if (!rank.joined) return;
      await rank.profile(getMe());
      if (!win.hidden) load();
    },
  };
}
