// 뒤로 가기 단추(§122)와 앱이 뒤로 갔을 때
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BACK_LAYERS, closeTop } from '../js/ui/back.js';
import { createSound } from '../js/ui/sound.js';

const html = fs.readFileSync('index.html', 'utf8');

test('뒤로 가기: 목록의 창과 닫는 단추가 모두 화면에 있다', () => {
  for (const [id, btn] of BACK_LAYERS) {
    if (id === 'ad-test') continue; // 광고 화면은 그때 만든다
    assert.ok(html.includes(`id="${id}"`), id);
    assert.ok(html.includes(`id="${btn}"`), btn);
  }
});

test('뒤로 가기: 덮는 창(dialog·sheet)은 하나도 빠지지 않는다', () => {
  const ids = [...html.matchAll(/<div id="([\w-]+)" class="(?:pop-back|sheet)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 14);
  for (const id of ids) assert.ok(BACK_LAYERS.some(([x]) => x === id), id);
});

test('뒤로 가기: 맨 위 창 하나만 닫고, 광고는 닫지 않고, 열린 창이 없으면 false', () => {
  const run = (...open) => { const hit = []; return [closeTop((id) => open.includes(id), (b) => hit.push(b)), hit]; };
  assert.deepEqual(run('shop', 'confirm'), [true, ['confirm-cancel']]);
  assert.deepEqual(run('shop', 'key-pop'), [true, ['btn-close-key']]);
  assert.deepEqual(run('ad-test', 'shop'), [true, []]);
  assert.deepEqual(run(), [false, []]);
});

test('소리: 앱이 뒤로 가면 멈추고 돌아오면 다시 난다', () => {
  const calls = [];
  const node = () => ({ gain: { value: 0 }, connect() { return this; }, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} });
  const old = globalThis.AudioContext;
  globalThis.AudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; }
    createGain() { return node(); }
    createDynamicsCompressor() { return node(); }
    suspend() { this.state = 'suspended'; calls.push('suspend'); }
    resume() { this.state = 'running'; calls.push('resume'); }
  };
  try {
    const s = createSound();
    s.sleep(); s.wake(); // 소리를 켜기 전에도 오류가 없다
    s.unlock();
    s.sleep(); s.wake();
    assert.deepEqual(calls, ['suspend', 'resume']);
  } finally { globalThis.AudioContext = old; }
});
