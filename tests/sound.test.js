import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { soundsFor, loadSoundSettings, saveSoundSettings, createSound, SOUND_KEY, OLD_SOUND_KEY } from '../js/ui/sound.js';
import { SFX, TRACKS } from '../js/data/audio.js';
import { TOWERS } from '../js/data/towers.js';
import { MYTHICS } from '../js/data/mythics.js';

test('게임 이벤트마다 알맞은 효과음 (피해 숫자·카드가 뜰 때는 소리가 없다)', () => {
  const events = [
    { type: 'shot', tower: 'eagle' }, { type: 'hit' }, { type: 'waveClear' },
    { type: 'mythicShot', mythic: 'gumiho' }, { type: 'mythicShot', mythic: 'gumiho', chain: true },
    { type: 'death', enemy: 'soldier' }, { type: 'death', enemy: 'lich' },
    { type: 'leak' },
    { type: 'bossSkill', skill: 'roar' }, { type: 'bossSkill', skill: 'dash' },
    { type: 'skillHit', mythic: 'girin' }, { type: 'skillHit', mythic: 'phoenix' },
    { type: 'quake' }, { type: 'stun' },
    { type: 'goldenSpawn' }, { type: 'death', enemy: 'golden' }, { type: 'goldenEscape' },
    { type: 'missionStart' }, { type: 'missionDone' }, { type: 'missionFail' },
  ];
  assert.deepEqual(soundsFor(events), [
    'hit_eagle', 'hit_gumiho', 'pop', 'bossDeath', 'suck', 'roar', 'skill', 'zap', 'quake', 'stun', 'golden', 'jackpot', 'escape', 'mission', 'missionDone', 'missionFail',
  ]);
});

test('배경음과 효과음은 따로 켜고 끄며 저장된다', () => {
  const data = {};
  const store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  assert.deepEqual(loadSoundSettings(store), { music: true, sfx: true });
  saveSoundSettings(store, { music: false, sfx: true });
  assert.deepEqual(JSON.parse(data[SOUND_KEY]), { music: false, sfx: true });
  assert.deepEqual(loadSoundSettings(store), { music: false, sfx: true });
  data[SOUND_KEY] = '{"music":"yes"}';
  assert.deepEqual(loadSoundSettings(store), { music: true, sfx: true });
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(loadSoundSettings(blocked), { music: true, sfx: true });
  saveSoundSettings(blocked, { music: false, sfx: false });
});

test('예전 소리 설정(전체·효과음만·끄기)은 새 설정으로 옮겨 읽는다', () => {
  for (const [old, want] of [['all', { music: true, sfx: true }], ['sfx', { music: false, sfx: true }], ['off', { music: false, sfx: false }]]) {
    const data = { [OLD_SOUND_KEY]: old };
    const store = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
    assert.deepEqual(loadSoundSettings(store), want, old);
  }
});

test('소리는 Math.random을 쓰지 않는다 (소환 같은 게임의 무작위와 섞이지 않게)', () => {
  assert.ok(!fs.readFileSync('js/ui/sound.js', 'utf8').includes('Math.random'));
});

test('게임이 부르는 효과음은 모두 묶음 안에 있고, 자리가 겹치지 않는다', () => {
  const main = fs.readFileSync('js/main.js', 'utf8');
  const title = fs.readFileSync('js/ui/title.js', 'utf8');
  const used = [...(main + title).matchAll(/(?:sound\.play|afterAction)\(([^;]*?)\);/g)].flatMap((m) => [...m[1].replace(/=== '\w+'/g, '').matchAll(/'([A-Za-z]+)'/g)].map((x) => x[1]));
  assert.ok(used.length > 25, `${used.length}개만 찾았다`);
  const need = [...used, 'pop', 'bossDeath', 'jackpot', 'suck', 'roar', 'skill', 'stun', 'zap', 'quake', 'golden', 'escape', 'mission', 'missionDone', 'missionFail',
    ...Object.keys(TOWERS).map((k) => `hit_${k}`), ...Object.keys(MYTHICS).flatMap((k) => [`hit_${k}`, `sk_${k}`])];
  for (const n of need) assert.ok(SFX[n], `묶음에 없는 효과음: ${n}`);
  const all = Object.values(SFX).flat().sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < all.length; i++) assert.ok(all[i][0] >= all[i - 1][0] + all[i - 1][1], `${i}번째 소리가 앞 소리와 겹친다`);
  assert.equal(SFX.pop.length, 8);
  assert.equal(SFX.merge.length, 3);
});

test('소리 파일은 모두 있고 합쳐서 3.2MB를 넘지 않는다. 배포·앱·올리기 묶음에도 들어간다', () => {
  let sum = 0;
  for (const n of [...Object.keys(TRACKS), 'sfx']) sum += fs.statSync(`audio/${n}.mp3`).size;
  assert.ok(sum < 3.2e6, `${sum} 바이트`);
  assert.match(fs.readFileSync('.github/workflows/pages.yml', 'utf8'), /cp -r [^\n]*\baudio\b/);
  assert.match(fs.readFileSync('tools/app/build.mjs', 'utf8'), /'audio'/);
  assert.match(fs.readFileSync('tools/promo/package.py', 'utf8'), /'audio'/);
  assert.match(fs.readFileSync('tools/promo/single.mjs', 'utf8'), /GAME_AUDIO/);
});

// 브라우저 소리 장치 흉내: 튼 것과 멈춘 것을 적는다
function fakeAudio() {
  const log = [];
  const param = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = (extra) => ({ connect(to) { return to; }, disconnect() { log.push(['off', this.buffer?.name]); }, ...extra });
  let ctx;
  const files = [];
  const AC = class {
    constructor() { this.state = 'running'; this.currentTime = 10; ctx = this; this.destination = node({}); }
    createGain() { return node({ gain: param() }); }
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBufferSource() {
      return node({
        start(at, offset, dur) { log.push(['start', this.buffer.name, at, offset, dur, this.loop ? [this.loopStart, this.loopEnd] : null]); },
        stop(at) { log.push(['stop', this.buffer.name, at]); },
      });
    }
    decodeAudioData(bytes) {
      const d = new Float32Array(44100); d[4600] = 0.9; // '딱' 표시
      return Promise.resolve({ name: bytes.name, sampleRate: 44100, getChannelData: () => d });
    }
    suspend() { this.state = 'suspended'; }
    resume() { this.state = 'running'; }
  };
  const fetchFile = (url) => { const name = url.match(/audio\/(\w+)\.mp3/)[1]; files.push(name); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({ name, slice() { return this; } }) }); };
  return { AC, fetchFile, log, files, at: (t) => { ctx.currentTime = t; } };
}
const settle = () => new Promise((r) => setTimeout(r, 5));
async function withAudio(run) {
  const f = fakeAudio();
  const old = [globalThis.AudioContext, globalThis.fetch];
  [globalThis.AudioContext, globalThis.fetch] = [f.AC, f.fetchFile];
  try { await run(f); } finally { [globalThis.AudioContext, globalThis.fetch] = old; }
}

test('배경음: 화면을 누른 뒤에 틀고, 이음매 없이 되풀이하고, 곡을 바꾸면 앞 곡이 멈춘다', () => withAudio(async (f) => {
  const s = createSound();
  s.setMusic('lobby');
  await settle();
  assert.equal(f.log.length, 0, '누르기 전에는 소리가 없다');
  s.unlock(); await settle();
  const { from, len } = TRACKS.lobby;
  const starts = () => f.log.filter((x) => x[0] === 'start');
  assert.deepEqual(starts().map((x) => [x[1], x[3], x[5]]), [['lobby', from, [from, from + len]]]);
  s.setMusic('lobby'); s.setMusic('battle'); await settle();
  assert.deepEqual(starts().map((x) => x[1]), ['lobby', 'battle']);
  assert.equal(f.log.filter((x) => x[0] === 'stop').length, 1);
  s.setSettings({ music: false, sfx: true }); await settle();
  assert.equal(f.log.filter((x) => x[0] === 'stop').length, 2, '배경음을 끄면 멈춘다');
  s.setSettings({ music: true, sfx: true }); await settle();
  assert.equal(starts().at(-1)[1], 'battle', '다시 켜면 그 화면의 곡이 나온다');
}));

test('오늘의 도전 판은 제 전투 곡을 튼다. 보스 곡은 같다', () => withAudio(async (f) => {
  assert.match(fs.readFileSync('js/main.js', 'utf8'), /game\.daily \? 'daily' : 'battle'/);
  const s = createSound();
  s.unlock(); s.setMusic('daily'); await settle();
  s.setMusic('boss'); await settle();
  assert.deepEqual(f.log.filter((x) => x[0] === 'start').map((x) => x[1]), ['daily', 'boss']);
  assert.deepEqual(f.files.filter((x) => x !== 'sfx'), ['daily', 'boss'], '일반 전투 곡은 받지 않는다');
}));

test('배경음: 받는 사이에 화면이 바뀌면 예전 곡은 틀지 않는다', () => withAudio(async (f) => {
  const s = createSound();
  s.unlock();
  s.setMusic('lobby'); s.setMusic('battle'); s.setMusic(null);
  await settle();
  assert.equal(f.log.length, 0);
}));

test('보스 곡은 경고음의 마지막 쿵에 맞춰 들어온다', () => withAudio(async (f) => {
  const s = createSound();
  s.unlock(); s.setMusic('battle'); await settle();
  f.at(20); s.play('bossWarning'); s.setMusic('boss'); await settle();
  const boss = f.log.find((x) => x[0] === 'start' && x[1] === 'boss');
  assert.ok(Math.abs(boss[2] - 22.3) < 0.01, `${boss[2]}초에 시작`);
}));

test('효과음: 연속으로 잡으면 음이 올라가고, 쉬면 처음부터. 너무 촘촘하면 거른다', () => withAudio(async (f) => {
  const s = createSound();
  s.unlock(); await settle();
  const popAt = (t) => { f.at(t); const n = f.log.length; s.play('pop'); return f.log.length > n ? f.log.at(-1)[3] : null; };
  const got = [popAt(1), popAt(1.02), popAt(1.3), popAt(1.6), popAt(5)];
  const base = 4600 / 44100; // '딱' 표시가 있는 자리부터 센다
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
  assert.equal(got[1], null);
  near(got[0], base + SFX.pop[0][0]); near(got[2], base + SFX.pop[1][0]); near(got[3], base + SFX.pop[2][0]); near(got[4], base + SFX.pop[0][0]);
  f.at(9); s.play('merge', { level: 4 });
  near(f.log.at(-1)[3], base + SFX.merge[2][0]);
  s.setSettings({ music: true, sfx: false });
  const n = f.log.length; f.at(12); s.play('coin'); s.play('없는소리');
  assert.equal(f.log.length, n, '효과음을 끄면 나지 않는다');
}));

test('배경음을 꺼 두면 곡 파일을 받지 않고, 받지 못한 파일은 다음에 다시 받는다', () => withAudio(async (f) => {
  const s = createSound();
  s.setSettings({ music: false, sfx: true });
  s.setMusic('lobby'); s.unlock(); await settle();
  assert.deepEqual(f.files, ['sfx']);
  const good = globalThis.fetch;
  globalThis.fetch = () => Promise.reject(new Error('인터넷 끊김'));
  s.setSettings({ music: true, sfx: true }); await settle();
  assert.equal(f.log.length, 0);
  globalThis.fetch = good;
  s.unlock(); await settle();
  assert.equal(f.log.filter((x) => x[0] === 'start').length, 1);
}));
