import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { waveButton } from '../js/ui/battleHud.js';
import { CONFIG } from '../js/core/game.js';

// 전투 화면(§71 2단계): 둥근 다음 웨이브 버튼은 남은 시간을 고리로 보여준다
test('다음 웨이브 버튼: 기다리는 동안 남은 초·보너스·고리 비율', () => {
  const g = { status: 'running', countdown: CONFIG.waveGap / 2, cardChoices: null, waveNumber: 3, waves: new Array(30) };
  const s = waveButton(g);
  assert.equal(s.enabled, true);
  assert.equal(s.left, Math.ceil(CONFIG.waveGap / 2));
  assert.ok(Math.abs(s.frac - 0.5) < 1e-9);
  const first = waveButton({ ...g, waveNumber: 0, countdown: CONFIG.firstCountdown });
  assert.equal(first.frac, 1, '첫 웨이브는 처음 기다리는 시간으로 잰다');
});

test('다음 웨이브 버튼: 웨이브 중·카드 고르는 중·끝난 판에는 꺼진다', () => {
  const g = { status: 'running', countdown: null, cardChoices: null, waveNumber: 3, waves: new Array(30) };
  assert.deepEqual([waveButton(g).enabled, waveButton(g).frac], [false, 0]);
  assert.equal(waveButton({ ...g, countdown: 5, cardChoices: ['a'] }).enabled, false);
  assert.equal(waveButton({ ...g, countdown: 5, status: 'won' }).enabled, false);
});

test('전투 화면 구성: 일시정지 창 안에 계속·소리·다시 하기·로비, 위에는 배지와 둥근 버튼', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const pop = html.slice(html.indexOf('id="pause-pop"'), html.indexOf('<!-- /pause-pop -->'));
  assert.ok(pop.length > 0, '일시정지 창이 없다');
  for (const id of ['btn-resume', 'btn-music', 'btn-sound', 'btn-restart', 'btn-menu']) assert.match(pop, new RegExp(`id="${id}"`), `${id}가 일시정지 창 밖에 있다`);
  const bar = html.slice(html.indexOf('<header id="infobar">'), html.indexOf('</header>'));
  for (const id of ['stat-lives', 'stat-gold', 'stat-wave', 'btn-speed', 'btn-pause']) assert.match(bar, new RegExp(`id="${id}"`));
  assert.ok(!/btn-music|btn-sound|btn-menu|btn-wave/.test(bar), '소리·메뉴·웨이브 버튼은 위 막대에서 빠진다');
});
