import { SPRITES, SPRITE_SIZE } from '../data/sprites.js';
import { TILES } from '../data/tiles.js';
import { ANIMAL_SPRITES } from '../data/animals.js';
import { MYTHIC_SPRITES } from '../data/mythicSprites.js';
import { DECOR_SPRITES } from '../data/decor.js';
import { PROJECTILES } from '../data/projectiles.js';
import { CASTLE } from '../data/castle.js';
import { MINHWA_SPRITES } from '../data/minhwaSprites.js';
import { SPIRIT_ART, SPIRIT_SIZE } from '../data/spiritArt.js';
import { refine } from './refine.js';

// 옛 원본 도트(16x16, 신화 20x20)는 구울 때 2배 해상도로 정교하게 다듬는다(ui/refine.js).
// 새로 그린 그림은 처음부터 2배 해상도(32x32, 신화 40x40)라 그대로 쓴다
export const ART_SCALE = 2;
export const ART_SIZE = SPRITE_SIZE * ART_SCALE;

// 동물·몬스터는 밝은 바깥 테두리(rim)로 배경 장식과 구분되게 한다
const RIM_ANIMAL = '#ffffffb8';
const RIM_ENEMY = '#fff4e078';

// 색 격자(색 문자열 또는 null)를 캔버스로 굽는다
function bakeGrid(grid) {
  const canvas = document.createElement('canvas');
  canvas.width = grid[0]?.length ?? ART_SIZE;
  canvas.height = grid.length || ART_SIZE;
  const ctx = canvas.getContext('2d');
  grid.forEach((row, y) => {
    row.forEach((c, x) => {
      if (c === null) return;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return canvas;
}

// 처음부터 2배 해상도(32x32, 신화 40x40)로 그린 그림은 키우거나 테두리·명암을 다시 다듬지 않는다
// (그린 사람이 이미 넣었다). rim·grain·mute 같은 마무리만 한다
const isNative = (rows) => rows.length >= ART_SIZE;
const finish = (rows, opts = {}) => (isNative(rows) ? { ...opts, scale: false, outline: false, shade: false } : opts);
const bake = (palette, rows, opts) => bakeGrid(refine(palette, rows, finish(rows, opts)));

// 게임 그림은 민화 화풍 그림(data/minhwaSprites.js, docs/art-bible.md)을 쓴다. 먹선 테두리를 이미 넣어
// 그려서 밝은 테두리(rim)는 쓰지 않는다. 민화 그림이 없는 종류만 예전 도트(SPRITES 등)를 쓴다
const pick = (minhwa, old) => ({ ...old, ...minhwa });

// 적 스프라이트: { 이름: [프레임 캔버스...] }
function bakeSpritesRaw() {
  const baked = {};
  for (const [name, def] of Object.entries(pick(MINHWA_SPRITES.enemies, SPRITES))) {
    const opts = MINHWA_SPRITES.enemies[name] ? {} : { rim: RIM_ENEMY };
    baked[name] = def.frames.map((rows) => bake(def.palette, rows, opts));
  }
  return baked;
}

// 피격 번쩍임용 하얀 실루엣: { 이름: [프레임 캔버스...] }
function bakeSilhouettesRaw() {
  const baked = {};
  for (const [name, def] of Object.entries(pick(MINHWA_SPRITES.enemies, SPRITES))) {
    // 다듬은 그림과 같은 모양이 되도록, 다듬은 뒤 칠해진 곳을 모두 하얗게 한다
    baked[name] = def.frames.map((rows) => bakeGrid(refine(def.palette, rows, finish(rows)).map((row) => row.map((c) => (c ? '#ffffff' : null)))));
  }
  return baked;
}

// 맵 타일: { 이름: [무늬마다 [프레임 캔버스...]] }
function bakeTilesRaw() {
  const baked = {};
  for (const [name, def] of Object.entries(TILES)) {
    // 칸을 꽉 채우는 바닥은 고운 결만, 투명한 곳이 있는 물체(바위·나무·암초)는 테두리와 명암까지 다듬는다
    baked[name] = def.variants.map((frames, v) => frames.map((rows) => {
      const object = rows.some((row) => row.includes('.'));
      return bake(def.palette, rows, object ? {} : { outline: false, shade: false, grain: 0.22, seed: v, tile: true });
    }));
  }
  return baked;
}

// 동물 타워: { 이름: [레벨 0~3 캔버스] }
// 정령(§84)은 도트가 아니라 원본 그대로의 매끈한 그림이다. 캔버스에 smooth 표시를 달아 그리는 쪽이 스무딩을 켠다.
// 그림 읽기는 비동기라 시작할 때 loadSpiritArt()를 기다린다(그 전에 구우면 도트판을 쓴다).
const spiritImages = {};
export function loadSpiritArt() {
  if (typeof Image === 'undefined') return Promise.resolve();
  const jobs = [];
  for (const [name, urls] of Object.entries(SPIRIT_ART)) {
    spiritImages[name] = urls.map((url) => {
      const img = new Image();
      const done = new Promise((ok) => { img.onload = img.onerror = ok; });
      img.src = url;
      jobs.push(done);
      return img;
    });
  }
  return Promise.all(jobs);
}
function spiritCanvas(img) {
  if (!img?.complete || !img.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = SPIRIT_SIZE; c.height = SPIRIT_SIZE;
  c.getContext('2d').drawImage(img, 0, 0);
  c.smooth = true;
  return c;
}
export const isSmooth = (c) => Boolean(c?.smooth);

function bakeAnimalsRaw() {
  const baked = {};
  for (const [name, def] of Object.entries(pick(MINHWA_SPRITES.animals, ANIMAL_SPRITES))) {
    const opts = MINHWA_SPRITES.animals[name] ? {} : { rim: RIM_ANIMAL };
    baked[name] = def.levels.map((rows, i) => spiritCanvas(spiritImages[name]?.[i]) ?? bake(def.palette, rows, opts));
  }
  return baked;
}

// 신화 동물: { id: 캔버스 }
function bakeMythicsRaw() {
  return Object.fromEntries(Object.entries(pick(MINHWA_SPRITES.mythics, MYTHIC_SPRITES))
    .map(([id, def]) => [id, bake(def.palette, def.rows, MINHWA_SPRITES.mythics[id] ? {} : { rim: RIM_ANIMAL })]));
}

// 맵 장식: { 이름: 캔버스 }
function bakeDecorRaw() {
  // 장식은 색을 조금 차분하게 해서 배경으로 물러나게 한다
  return Object.fromEntries(Object.entries(DECOR_SPRITES).map(([id, def]) => [id, bake(def.palette, def.rows, { mute: 0.25 })]));
}

// 한 번 구운 그림은 다시 쓴다 (다듬기 계산이 있어 화면과 메뉴가 따로 구우면 시작이 느려진다)
const once = (make) => {
  let cached = null;
  return () => (cached ??= make());
};
export const bakeSprites = once(bakeSpritesRaw);
export const bakeSilhouettes = once(bakeSilhouettesRaw);
export const bakeTiles = once(bakeTilesRaw);
export const bakeAnimals = once(bakeAnimalsRaw);
export const bakeMythics = once(bakeMythicsRaw);
export const bakeDecor = once(bakeDecorRaw);
// 마왕성 (몬스터가 나오는 곳)
export const bakeCastle = once(() => bakeGrid(refine(CASTLE.palette, CASTLE.rows, { scale: false, outline: false, shade: false })));
// 동물 발사체: { 동물 id: 캔버스 } (작은 그림이라 다듬지 않는다)
export const bakeProjectiles = once(() => Object.fromEntries(Object.entries(PROJECTILES)
  .map(([id, d]) => [id, bakeGrid(refine(d.palette, d.rows, { scale: false, outline: false, shade: false }))])));

