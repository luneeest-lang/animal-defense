import { AUDIO_VERSION, TRACKS, SFX } from '../data/audio.js';

// 효과음과 배경음(§130). 실제 악기와 녹음으로 만든 파일(audio/, 만드는 법은 tools/sound/)을 튼다.
// 브라우저는 사용자가 화면을 누르기 전에는 소리를 막으므로, 처음 누를 때 unlock()으로 소리를 켠다.

// 배경음과 효과음은 따로 켜고 끈다: { music, sfx }
export const SOUND_KEY = 'td-sound-v2';
// 예전 설정(한 버튼으로 전체 → 효과음만 → 끄기)
export const OLD_SOUND_KEY = 'td-sound-v1';
const OLD_MODES = { all: { music: true, sfx: true }, sfx: { music: false, sfx: true }, off: { music: false, sfx: false } };

export function loadSoundSettings(store) {
  try {
    const raw = store.getItem(SOUND_KEY);
    if (raw !== null && raw !== undefined) {
      const v = JSON.parse(raw);
      if (v && typeof v.music === 'boolean' && typeof v.sfx === 'boolean') return { music: v.music, sfx: v.sfx };
      return { music: true, sfx: true };
    }
    return { ...(OLD_MODES[store.getItem(OLD_SOUND_KEY)] ?? OLD_MODES.all) };
  } catch {
    return { music: true, sfx: true };
  }
}

export function saveSoundSettings(store, settings) {
  try {
    store.setItem(SOUND_KEY, JSON.stringify({ music: settings.music, sfx: settings.sfx }));
  } catch {
    // 저장이 막혀 있어도 이번 판에는 그대로 쓴다
  }
}

// 게임 규칙이 내보낸 이벤트 → 낼 효과음 이름. 공격은 쏘는 이의 짧은 타격음(hit_종류)을 내고, 피해 숫자·독은 소리가 없다.
// 웨이브 클리어(카드 3장이 뜨는 순간)와 카드를 고를 때는 소리를 내지 않는다
export function soundsFor(events) {
  const out = [];
  for (const ev of events) {
    if (ev.type === 'shot') out.push(`hit_${ev.tower}`);
    else if (ev.type === 'mythicShot') { if (!ev.chain) out.push(`hit_${ev.mythic}`); }
    else if (ev.type === 'death') out.push(ev.enemy === 'golden' ? 'jackpot' : BOSSES.has(ev.enemy) ? 'bossDeath' : 'pop');
    else if (ev.type === 'leak') out.push('suck');
    else if (ev.type === 'bossSkill') out.push(BIG_ROAR.has(ev.skill) ? 'roar' : 'skill');
    else if (ev.type === 'chill') out.push('stun');
    else if (ev.type === 'skill') out.push(`sk_${ev.mythic}`);
    else if (ev.type === 'skillHit' && ev.mythic === 'girin') out.push('zap');
    else if (ev.type === 'quake') out.push('quake');
    else if (ev.type === 'stun') out.push('stun');
    else if (ev.type === 'goldenSpawn') out.push('golden');
    else if (ev.type === 'goldenEscape') out.push('escape');
    else if (ev.type === 'missionStart') out.push('mission');
    else if (ev.type === 'missionDone') out.push('missionDone');
    else if (ev.type === 'missionFail') out.push('missionFail');
  }
  return out;
}
const BIG_ROAR = new Set(['roar', 'blizzard', 'smash', 'drought']);
const BOSSES = new Set(['boss', 'slimeKing', 'lich', 'lavaGolem', 'shadowWolf', 'dragon', 'changgwi', 'jangsanbeom', 'duoksini', 'gangcheori']);

// 같은 소리가 너무 촘촘히 겹치지 않게 하는 최소 간격(초)
const GAP = { pop: 0.05, suck: 0.12, quake: 0.5, stun: 0.25, skill: 0.3, zap: 0.08 };
const HIT_GAP = 0.12; // 같은 종류의 타격음
const ANY_HIT_GAP = 0.055; // 타격음끼리
const CHAIN = 0.7; // 이 안에 또 잡으면 음이 한 칸 올라간다(초)
// 이 소리가 나는 동안 배경음을 줄인다: [남길 크기, 초]
const DUCK = { skillCut: [0.4, 1.3], bossWarning: [0, 2.3], bossDeath: [0.35, 1.8], mythic: [0.35, 1.8], roar: [0.5, 1], awaken: [0.5, 1.2] };
const MUSIC_VOL = 0.62;
const SFX_VOL = 0.95;
const WARNING = 2.3; // 보스 경고음의 마지막 '쿵'. 보스 곡은 여기서 들어온다(초)

// 소리 파일 하나. 파일 하나짜리 게임(tools/promo/single.mjs)은 파일을 글자로 품고 있다(GAME_AUDIO)
async function readFile(name) {
  const inside = globalThis.GAME_AUDIO?.[name];
  if (inside) return Uint8Array.from(atob(inside), (c) => c.charCodeAt(0)).buffer;
  const res = await fetch(`audio/${name}.mp3?v=${AUDIO_VERSION}`);
  if (!res.ok) throw new Error(`소리 파일 ${name}: ${res.status}`);
  return res.arrayBuffer();
}

export function createSound() {
  const files = {}; // 이름 → 받는 중이거나 받은 파일
  const tunes = {}; // 이름 → 바로 틀 수 있게 푼 곡
  let ctx = null;
  let sfxBus = null;
  let duckBus = null;
  let effects = null; // 효과음 묶음: { buffer, zero }
  let effectsLoading = false;
  let settings = { music: true, sfx: true };
  let tune = null; // 틀고 싶은 곡: 'lobby' | 'battle' | 'daily'(오늘의 도전) | 'boss' | null
  let playing = null; // 지금 나오는 곡: { name, src, bus }
  let asleep = false; // 앱이 뒤로 가 있는 동안(§122)
  let chain = 0;
  let lastPop = -9;
  let lastHit = -9;
  let turn = 0;
  const lastPlayed = {};

  // 받지 못했으면(인터넷 끊김) 지워 두어 다음에 다시 받는다
  const file = (name) => (files[name] ??= readFile(name).catch((e) => { delete files[name]; throw e; }));
  // 풀면 원본이 비워지므로 복사본을 푼다
  const decode = async (name) => ctx.decodeAudioData((await file(name)).slice(0));

  function unlock() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      build();
    }
    if (ctx.state !== 'running') ctx.resume?.()?.catch?.(() => {}); // 아이폰은 전화 뒤에 interrupted가 된다
    loadEffects();
    syncMusic();
  }

  // 효과음·배경음 → 겹쳐서 너무 커지면 눌러 주는 마지막 단계
  function build() {
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 0; limit.ratio.value = 3; limit.attack.value = 0.004; limit.release.value = 0.12;
    const out = ctx.createGain();
    out.gain.value = 0.66; // 브라우저의 압축기는 줄인 만큼(3.6dB) 저절로 키우므로 되돌린다
    limit.connect(out);
    out.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(limit);
    duckBus = ctx.createGain(); duckBus.connect(limit);
  }

  async function loadEffects() {
    if (effects || effectsLoading || !settings.sfx) return;
    effectsLoading = true;
    try {
      const buffer = await decode('sfx');
      // 기기마다 앞에 붙는 빈 시간이 달라서, 맨 앞의 '딱' 표시를 찾아 거기서부터 센다
      const d = buffer.getChannelData(0);
      const end = Math.min(d.length, buffer.sampleRate * 0.3);
      let i = 0;
      while (i < end && d[i] < 0.4) i += 1;
      effects = { buffer, zero: (i < end ? i / buffer.sampleRate : 0.1) };
    } catch { /* 소리가 없어도 게임은 된다. 다음에 누를 때 다시 받는다 */ }
    effectsLoading = false;
  }

  function duck([left, secs]) {
    const t = ctx.currentTime;
    const g = duckBus.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(left, t, 0.02);
    g.setTargetAtTime(1, t + secs, 0.17);
  }

  // opt.level: 합친 뒤의 단계(높을수록 화려한 합성 소리)
  function play(name, opt = {}) {
    if (!effects || !settings.sfx || ctx.state !== 'running' || !SFX[name]) return;
    const now = ctx.currentTime;
    const hit = name.startsWith('hit_');
    if (now - (lastPlayed[name] ?? -9) < (GAP[name] ?? (hit ? HIT_GAP : 0.03))) return;
    if (hit) {
      if (now - lastHit < ANY_HIT_GAP) return;
      lastHit = now;
    }
    lastPlayed[name] = now;
    const kinds = SFX[name];
    let k = 0;
    if (name === 'pop') {
      chain = now - lastPop < CHAIN ? Math.min(chain + 1, kinds.length - 1) : 0;
      lastPop = now;
      k = chain;
    } else if (name === 'merge') {
      k = Math.min(kinds.length - 1, Math.max(0, (opt.level ?? 2) - 2));
    } else if (kinds.length > 1) {
      turn += 1;
      k = turn % kinds.length;
    }
    const src = ctx.createBufferSource();
    src.buffer = effects.buffer;
    src.connect(sfxBus);
    src.start(now, effects.zero + kinds[k][0], kinds[k][1]);
    if (DUCK[name]) duck(DUCK[name]);
  }

  // 지금 나오는 곡을 멈춘다. 곡이 바뀔 때 뚝 끊기지 않게 0.5초 동안 줄인다
  function stopTune(now = false) {
    if (!playing) return;
    const { src, bus } = playing;
    playing = null;
    const t = ctx.currentTime;
    if (now) bus.disconnect();
    bus.gain.setTargetAtTime(0, t, 0.12);
    src.stop(t + (now ? 0 : 0.6));
  }

  async function syncMusic() {
    const wanted = () => (ctx && !asleep && settings.music ? tune : null);
    const name = wanted();
    if (playing && playing.name !== name) stopTune();
    if (!name || playing) return;
    // 푼 곡은 자리를 많이 차지해서 지금 화면의 곡만 남긴다(전투와 보스는 함께)
    for (const k of Object.keys(tunes)) if ((k === 'lobby') !== (name === 'lobby')) delete tunes[k];
    const get = (k) => (tunes[k] ??= decode(k).catch((e) => { delete tunes[k]; throw e; }));
    try {
      const loading = get(name);
      if (name === 'battle' || name === 'daily') get('boss').catch(() => {}); // 보스 곡은 제때 나오게 미리 푼다
      const buffer = await loading;
      if (playing || wanted() !== name) return; // 받는 사이에 화면이 바뀌었다
      const bus = ctx.createGain();
      bus.gain.value = MUSIC_VOL;
      bus.connect(duckBus);
      const src = ctx.createBufferSource();
      const { from, len } = TRACKS[name];
      src.buffer = buffer;
      src.loop = true; src.loopStart = from; src.loopEnd = from + len;
      src.connect(bus);
      const t = ctx.currentTime;
      const warned = lastPlayed.bossWarning ?? -9;
      src.start(name === 'boss' && t - warned < WARNING ? warned + WARNING : t + 0.1, from);
      playing = { name, src, bus };
    } catch { /* 곡을 못 받으면 조용히 두고, 다음에 누를 때 다시 받는다 */ }
  }

  return {
    // 첫 화면이 뜬 뒤 미리 받아 두면 처음 누를 때 바로 소리가 난다
    preload() {
      for (const [name, on] of [['sfx', settings.sfx], ['lobby', settings.music]]) if (on) file(name).catch(() => {});
    },
    unlock,
    // 앱이 뒤로 가면 소리를 모두 끄고, 돌아오면 다시 켠다
    sleep() {
      asleep = true;
      stopTune(true);
      ctx?.suspend?.();
    },
    wake() {
      asleep = false;
      if (ctx && ctx.state !== 'running') ctx.resume?.()?.catch?.(() => {});
      syncMusic();
    },
    play,
    playEvents(events) {
      for (const name of soundsFor(events)) play(name);
    },
    // 틀 곡: 'lobby' | 'battle' | 'daily'(오늘의 도전) | 'boss' | null(조용히)
    setMusic(name) {
      if (tune === name) return;
      tune = name;
      syncMusic();
    },
    // { music, sfx }: 배경음과 효과음을 따로 켜고 끈다
    setSettings(next) {
      settings = { music: !!next.music, sfx: !!next.sfx };
      if (ctx) loadEffects();
      syncMusic();
    },
  };
}
