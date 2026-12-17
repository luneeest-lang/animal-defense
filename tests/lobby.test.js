import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lobbyBadges, hasNewAch, focusTarget } from '../js/ui/lobby.js';
import { MAPS } from '../js/data/maps.js';

const save = (o = {}) => ({ version: 1, unlocked: 1, records: {}, collection: {}, achievements: {}, ...o });

// 로비(§71 3단계): 위 배지는 도감 레벨 합과 모은 별
test('로비 배지: 도감 레벨 합·별 합', () => {
  const b = lobbyBadges(save({ records: { [MAPS[0].id]: { bestWave: 30, stars: 2 } } }));
  assert.equal(b.stars, 2);
  assert.equal(b.starsMax, MAPS.length * 3);
  assert.equal(b.dexLevel, 0);
  assert.ok(b.dexMax > 0);
});

test('업적 빨간 점(§98): 받을 수 있는 단계가 있을 때만, 받으면 사라진다', () => {
  const s = save({ totals: { kills: 150 } });
  assert.equal(hasNewAch(s), true);
  assert.equal(hasNewAch(save({ totals: { kills: 150 }, achievements: { kills: 1 } })), false);
  assert.equal(hasNewAch(save()), false);
});

test('넘겨 본 맵: 열린 맵이면 그 맵, 잠긴 맵이면 null', () => {
  assert.equal(focusTarget(save({ unlocked: 2 }), MAPS[1].id), MAPS[1].id);
  assert.equal(focusTarget(save({ unlocked: 1 }), MAPS[2].id), null);
});

test('로비 구성: 탭 막대(도감·업적·상점·설정, 의미 없는 전투 탭은 없음 §94), 기록 옮기기는 설정 창 안, 옛 안내 문구와 아래 링크 없음', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const tabs = html.slice(html.indexOf('<nav id="tabs"'), html.indexOf('</nav>', html.indexOf('<nav id="tabs"')));
  assert.ok(tabs.length > 0, '탭 막대가 없다');
  for (const id of ['btn-dex', 'btn-ach', 'btn-shop', 'btn-settings']) assert.match(tabs, new RegExp(`id="${id}"`));
  assert.doesNotMatch(tabs, /id="tab-battle"/);
  assert.ok(!html.includes('data-i18n="menu.hint"'), '가로 화면 안내 문구가 남아 있다');
  assert.ok(!html.includes('class="menu-small"'), '아래 작은 링크 줄이 남아 있다');
  assert.match(html, /id="settings"/);
  const settings = html.slice(html.indexOf('id="settings"'));
  assert.match(settings.slice(0, 2000), /id="btn-lang"/);
  assert.match(settings.slice(0, 2000), /id="btn-transfer"/);
  assert.doesNotMatch(tabs, /id="btn-transfer"/);
});

// §93 무대형 로비: 대표 신수, 오늘의 도전 남은 시간, 업적 보상 숫자
import { newAchCount, timeLeft, leadMythic, stageLineup } from '../js/ui/lobby.js';
import { MYTHICS } from '../js/data/mythics.js';

test('업적 보상 숫자(§98): 받을 수 있는 단계 수 + 열 수 있는 상자', () => {
  assert.equal(newAchCount(save({ totals: { kills: 1200 } })), 2);
  assert.equal(newAchCount(save({ totals: { kills: 1200 }, achievements: { kills: 1 } })), 1);
  assert.equal(newAchCount(save({ achievements: { kills: 3, bosses: 3, golden: 3, waves: 1 } })), 1, '100점 상자');
  assert.equal(newAchCount(save()), 0);
});

test('오늘의 도전 남은 시간: 다음 자정까지 HH:MM:SS', () => {
  assert.equal(timeLeft(new Date(2026, 11, 16, 18, 47, 20)), '05:12:40');
  assert.equal(timeLeft(new Date(2026, 11, 16, 0, 0, 0)), '24:00:00');
  assert.equal(timeLeft(new Date(2026, 11, 16, 23, 59, 59)), '00:00:01');
});

test('대표 신수: 저장된 값이 신화면 그대로, 아니면 천마', () => {
  assert.equal(leadMythic('phoenix'), 'phoenix');
  assert.equal(leadMythic(null), 'cheonma');
  assert.equal(leadMythic('squirrel'), 'cheonma');
  for (const id of Object.keys(MYTHICS)) assert.equal(leadMythic(id), id);
});

test('무대 줄: 대표 신수가 맨 앞, 나머지는 한 번씩', () => {
  const line = stageLineup('gumiho');
  assert.equal(line[0], 'gumiho');
  assert.equal(new Set(line).size, line.length);
  assert.deepEqual([...line].sort(), Object.keys(MYTHICS).sort());
});

test('무대형 로비 구성: 무대 그림·옆 아이콘·맵 고르기 창·신수 고르기 창', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  for (const id of ['lobby-stage', 'rail-left', 'rail-right', 'btn-endless', 'btn-ach-reward', 'btn-lead', 'stage-pick', 'btn-maps', 'map-pop', 'lead-pop', 'lead-name']) assert.match(html, new RegExp(`id="${id}"`), id);
  const pop = html.slice(html.indexOf('id="map-pop"'));
  assert.match(pop.slice(0, 1500), /id="map-list"/, '맵 넘기기는 맵 고르기 창 안');
});
