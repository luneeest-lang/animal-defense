import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lobbyBadges, hasNewAch, focusTarget } from '../js/ui/lobby.js';
import { MAPS } from '../js/data/maps.js';
import { ACHIEVEMENTS } from '../js/core/achievements.js';

const save = (o = {}) => ({ version: 1, unlocked: 1, records: {}, collection: {}, achievements: {}, ...o });

// 로비(§71 3단계): 위 배지는 도감 레벨 합과 모은 별
test('로비 배지: 도감 레벨 합·별 합', () => {
  const b = lobbyBadges(save({ records: { [MAPS[0].id]: { bestWave: 30, stars: 2 } } }));
  assert.equal(b.stars, 2);
  assert.equal(b.starsMax, MAPS.length * 3);
  assert.equal(b.dexLevel, 0);
  assert.ok(b.dexMax > 0);
});

test('업적 빨간 점: 본 것보다 이룬 업적이 많을 때만', () => {
  const s = save({ achievements: { [ACHIEVEMENTS[0].id]: true } });
  assert.equal(hasNewAch(s, 0), true);
  assert.equal(hasNewAch(s, 1), false);
  assert.equal(hasNewAch(save(), 0), false);
});

test('넘겨 본 맵: 열린 맵이면 그 맵, 잠긴 맵이면 null', () => {
  assert.equal(focusTarget(save({ unlocked: 2 }), MAPS[1].id), MAPS[1].id);
  assert.equal(focusTarget(save({ unlocked: 1 }), MAPS[2].id), null);
});

test('로비 구성: 탭 막대(도감·업적·전투·상점·설정), 기록 옮기기는 설정 창 안, 옛 안내 문구와 아래 링크 없음', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const tabs = html.slice(html.indexOf('<nav id="tabs"'), html.indexOf('</nav>', html.indexOf('<nav id="tabs"')));
  assert.ok(tabs.length > 0, '탭 막대가 없다');
  for (const id of ['btn-dex', 'btn-ach', 'tab-battle', 'btn-shop', 'btn-settings']) assert.match(tabs, new RegExp(`id="${id}"`));
  assert.ok(!html.includes('data-i18n="menu.hint"'), '가로 화면 안내 문구가 남아 있다');
  assert.ok(!html.includes('class="menu-small"'), '아래 작은 링크 줄이 남아 있다');
  assert.match(html, /id="settings"/);
  const settings = html.slice(html.indexOf('id="settings"'));
  assert.match(settings.slice(0, 2000), /id="btn-lang"/);
  assert.match(settings.slice(0, 2000), /id="btn-transfer"/);
  assert.doesNotMatch(tabs, /id="btn-transfer"/);
});
