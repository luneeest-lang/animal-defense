import { TOWERS, AURA_COLORS } from '../data/towers.js';
import { towerStats } from '../core/towers.js';
import { positionAt, pathCells } from '../core/path.js';
import { isBoss, mainBoss } from '../core/enemies.js';
import { placeBoard } from './layout.js';
import { reliefCells } from './relief.js';
import { ENEMY_LOOK, enemyLook } from '../data/sprites.js';
import { ENEMIES } from '../data/enemies.js';
import {
  bakeSprites, bakeTiles, bakeAnimals, bakeSilhouettes, bakeMythics, bakeDecor, bakeProjectiles, bakeCastle, ART_SIZE, ART_SCALE, isSmooth,
} from './pixel.js';
import { decorFor, marginDecor } from './decor.js';
import { MYTHICS, GRADE_COLORS, gradeOf } from '../data/mythics.js';
import { MAX_STARS, STAR_EXP } from '../core/mythics.js';
import { MYTHIC_SIZE } from '../data/mythicSprites.js';
import { PROJECTILES, PROJECTILE_SIZE } from '../data/projectiles.js';
import { CASTLE_SIZE, CASTLE_GATE } from '../data/castle.js';
import { createEffects, DROP_MS } from './effects.js';
import { t, towerName, traitName, stageName } from '../i18n.js';
import { TRAITS } from '../data/traits.js';
import { EMOJI_ICONS } from './iconText.js';
import { towerTrait } from '../core/game.js';
import { SKILLS } from '../core/skills.js';
import { towerMotion, walkMotion } from './motion.js';
import { skyTint } from './atmosphere.js';
import { fillRichText, iconCanvas } from './icons.js';
import { drawMinhwaBoard, drawMinhwaMargins, drawYokaiGate, drawInkHole } from './minhwaBoard.js';
import { mythicLook } from './skins.js';
import { drawDiscPattern, DISC_TINT } from './discs.js';

const HIT_FLASH_MS = 90;
const WATER_FRAME_MS = 700;
const AURA_LEVEL = 3;
// 타워(동물·신화) 크기 배율 (2026-10-28: 10% 키움)
// 동물·몬스터를 칸에 비해 크게 그려 맵이 덜 비어 보이게 한다(§58). 그리기만 바뀌고 규칙은 그대로
const TOWER_SCALE = 1.35;
const ENEMY_SCALE = 1.2;
// 세로 시험판(민화)은 칸이 커서 동물·몬스터를 조금 작게 그린다(몬스터 줄이 겹치지 않게)
const MINHWA_TOWER_SCALE = 1.05;
const MINHWA_ENEMY_SCALE = 0.78;

// 필살기 때 땅을 덮는 어두운 색 (§129)
const SKILL_DIM = { phoenix: '28, 8, 4', gumiho: '4, 12, 40', cheonma: '20, 10, 40', haetae: '30, 20, 8', girin: '4, 24, 18' };
const withAlpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
// 숲 바닥 무늬 비율: 기본, 풀포기, 버섯, 낙엽, 기본2 (버섯은 드물게)
const FOREST_GRASS_WEIGHTS = [8, 3, 1, 2, 6];
// 돌산 바닥 무늬 비율: 기본, 갈라진 틈, 자갈, 풀포기, 이끼
const MOUNTAIN_GROUND_WEIGHTS = [9, 3, 3, 2, 2];

// 칸 좌표로 정해지는 의사 난수. 같은 칸은 늘 같은 무늬가 나온다.
const cellHash = (c, r) => (((c * 73856093) ^ (r * 19349663)) >>> 0);

// 단차 블록의 앞면 벽 색. wall: 벽 높이(칸 비율), face: 벽, stripe: 벽 무늬, top: 벽 윗단, low: 낮은 칸을 살짝 어둡게
const RELIEF = {
  mountain: { wall: 0.4, face: '#5e5247', stripe: '#43392f', top: '#8cb766', low: 0.14, grass: '#5b8a3e', strata: '#6f6256' },
  forest: { wall: 0.4, face: '#6b4529', stripe: '#4d2f1a', top: '#5c9a3a', low: 0.14, grass: '#3d7228', strata: '#7d5535' },
  sea: { wall: 0.24, face: '#6e4522', stripe: '#4d2f14', top: '#a8763f', low: 0, post: '#36210e' },
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let lastEvents = null;
  let discStyle = 'hanji'; // 받침 원판 무늬 (상점 꾸미기)
  const effects = createEffects();
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let shakeX = 0;
  let shakeY = 0;
  const sprites = bakeSprites();
  const silhouettes = bakeSilhouettes();
  const tiles = bakeTiles();
  const animals = bakeAnimals();
  const mythics = bakeMythics();
  const projectiles = bakeProjectiles();
  const castle = bakeCastle();
  const decor = bakeDecor();
  // 민화 맵(세로, 칸이 크다)은 동물·몬스터를 조금 작게 그린다
  let minhwaMap = false;
  const towerScale = () => (minhwaMap ? MINHWA_TOWER_SCALE : TOWER_SCALE);
  const enemyScale = () => (minhwaMap ? MINHWA_ENEMY_SCALE : ENEMY_SCALE);
  const animalArt = (type, level) => animals[type][level];
  const mythicArt = (type) => mythicLook(type) ?? mythics[type]; // §112 겉모습
  const enemyArt = (sprite) => sprites[sprite];
  const silhouetteArt = (sprite) => silhouettes[sprite];
  const decorCache = new Map(); // 맵 id → 장식 목록
  const towerFacing = new Map();
  // 타워 id → 마지막으로 쏜 시각 (공격 반동용, ui/motion.js)
  const towerShotAt = new Map();
  // 타워 id → 바로 앞 두 발 사이 간격(ms). 빨리 쏘는 타워는 공격 동작을 줄인다(ui/motion.js)
  const towerShotGap = new Map();
  const shotOpts = (tower, mythic) => ({ gap: towerShotGap.get(tower.id) ?? Infinity, mythic });
  const facing = new WeakMap();
  // 세로 화면에서는 맵을 90도 돌려 그린다(길이 위에서 아래로). boardH는 돌리기 전 맵의 세로 길이(px)
  let rotated = false;
  // 캔버스는 맵 자리 전체를 덮고, 실제 맵(board)은 그 가운데에 놓인다. 바깥은 같은 배경으로 채운다
  const board = { x: 0, y: 0, width: 0, height: 0 };
  let boardH = 0;

  // 그림(base 픽셀)을 target(CSS px) 크기에 맞출 때 그림 픽셀 하나의 크기(CSS px).
  // 도트가 고르게 보이도록 화면 픽셀 기준 0.5배 단위로 맞춘다(32픽셀 그림은 정수 배만 쓰면 크기 오차가 크다)
  const artUnit = (target, base, dpr) => Math.max(1, Math.round(((target * dpr) / base) * 2) / 2) / dpr;

  // 맵 좌표(px)의 점을 화면 기준으로 똑바로 서 있게 그린다. draw(sx, sy)는 화면 좌표를 받는다
  function upright(x, y, draw) {
    if (!rotated) {
      draw(x, y);
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, (board.x + shakeX) * dpr, (board.y + shakeY) * dpr);
    draw(boardH - y, x);
    ctx.restore();
  }

  // 맵 방향(dx, dy)이 화면에서 왼쪽(-1)인지 오른쪽(1)인지, 거의 수직이면 0
  function screenSide(dx, dy) {
    const v = rotated ? -dy : dx;
    return v > 0.001 ? 1 : v < -0.001 ? -1 : 0;
  }

  // 칸 하나 크기의 그림(나무, 암초)을 똑바로 세워 그린다
  function drawUprightTile(img, c, r, cell) {
    upright((c + 0.5) * cell, (r + 0.5) * cell, (sx, sy) => {
      ctx.drawImage(img, Math.floor(sx - cell / 2), Math.floor(sy - cell / 2), Math.ceil(cell), Math.ceil(cell));
    });
  }

  // 맵 자리(부모 요소)의 크기를 재서 맵을 비율대로 맞춘다. 브라우저마다 다른 CSS 단위 지원에 기대지 않는다
  // 맵 칸 수(맵마다 다를 수 있다). draw에서 맵이 바뀌면 다시 맞춘다
  let dims = { cols: 16, rows: 10 };
  function resize(map = null) {
    if (map) dims = { cols: map.cols, rows: map.rows };
    const dpr = window.devicePixelRatio || 1;
    const box = canvas.parentElement;
    width = box.clientWidth;
    height = box.clientHeight;
    const { portrait, ...place } = placeBoard(width, height, [window.innerWidth, window.innerHeight], dims.cols, dims.rows);
    rotated = portrait;
    Object.assign(board, place);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  // 칸 하나를 타일로 덮는다. 칸 경계에 틈이 생기지 않도록 정수 좌표로 맞춘다.
  function drawTile(img, c, r, cell, rotate = false) {
    const x0 = Math.floor(c * cell);
    const y0 = Math.floor(r * cell);
    const w = Math.floor((c + 1) * cell) - x0;
    const h = Math.floor((r + 1) * cell) - y0;
    if (!rotate) {
      ctx.drawImage(img, x0, y0, w, h);
      return;
    }
    ctx.save();
    ctx.translate(x0 + w / 2, y0 + h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -h / 2, -w / 2, h, w);
    ctx.restore();
  }

  // 여러 무늬 중 하나를 고른다. weights가 있으면 그 비율대로, 없으면 첫 무늬가 절반쯤 나온다.
  function pickVariant(variants, c, r, weights) {
    const w = weights ?? variants.map((_, i) => (i === 0 ? variants.length - 1 || 1 : 1));
    let h = cellHash(c, r) % w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) {
      if (h < w[i]) return variants[i];
      h -= w[i];
    }
    return variants[0];
  }

  function drawMountain(map, path, cell) {
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const frames = path.has(`${c},${r}`)
          ? pickVariant(tiles.mountainPath, c, r)
          : pickVariant(tiles.mountainGround, c, r, MOUNTAIN_GROUND_WEIGHTS);
        drawTile(frames[0], c, r, cell);
      }
    }
    drawRelief(map, cell);
    drawDecor(map, cell);
    for (const [c, r] of map.blocked) drawObject(tiles.mountainBoulder[0][0], c, r, cell);
  }

  function drawForest(map, path, cell) {
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const frames = path.has(`${c},${r}`)
          ? pickVariant(tiles.forestPath, c, r)
          : pickVariant(tiles.forestGrass, c, r, FOREST_GRASS_WEIGHTS);
        drawTile(frames[0], c, r, cell);
      }
    }
    drawRelief(map, cell);
    drawDecor(map, cell);
    for (const [c, r] of map.blocked) drawObject(tiles.forestTree[0][0], c, r, cell);
  }

  function drawSea(map, path, cell, now) {
    const tick = Math.floor(now / WATER_FRAME_MS);
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (path.has(`${c},${r}`)) {
          // 세로로 이어진 길이면 판자를 돌려서 진행 방향과 엇갈리게 놓는다
          const horizontal = path.has(`${c - 1},${r}`) || path.has(`${c + 1},${r}`);
          drawTile(tiles.seaPlank[0][0], c, r, cell, !horizontal);
        } else {
          const frames = pickVariant(tiles.seaWater, c, r);
          drawTile(frames[(tick + c + r) % frames.length], c, r, cell);
        }
      }
    }
    drawRelief(map, cell);
    drawDecor(map, cell);
    for (const [c, r] of map.blocked) drawObject(tiles.seaReef[0][0], c, r, cell);
  }

  // 화면 좌표(돌리기 전, 흔들림만 적용)로 그린다
  function inScreen(draw) {
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, (board.x + shakeX) * dpr, (board.y + shakeY) * dpr);
    draw();
    ctx.restore();
  }

  // 발밑 그림자. 빛이 왼쪽 위에서 오므로 오른쪽 아래로 살짝 비낀다 (화면 좌표)
  function dropShadow(sx, sy, rx, ry, alpha = 0.3) {
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(sx + rx * 0.15, sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 바위·나무·암초: 그림자를 깔고 세워 그린다
  function drawObject(img, c, r, cell) {
    upright((c + 0.5) * cell, (r + 0.5) * cell, (sx, sy) => dropShadow(sx, sy + cell * 0.36, cell * 0.4, cell * 0.12));
    drawUprightTile(img, c, r, cell);
  }

  // 단차 블록: 높은 칸의 앞면 벽, 옆 그림자, 모서리 빛을 화면 기준으로 그린다
  function drawRelief(map, cell) {
    const look = RELIEF[map.theme] ?? RELIEF.mountain;
    const u = cell / 16; // 원본 도트 한 칸 (벽 높이·기둥 같은 큰 모양)
    const f = u / ART_SCALE; // 다듬은 해상도의 도트 한 칸 (가는 선과 무늬)
    const wallH = Math.round(cell * look.wall / u) * u;
    inScreen(() => {
      for (const k of reliefCells(map, rotated)) {
        const x0 = Math.floor(k.i * cell);
        const y0 = Math.floor(k.j * cell);
        const w = Math.floor((k.i + 1) * cell) - x0;
        const h = Math.floor((k.j + 1) * cell) - y0;
        if (!k.high && look.low) {
          ctx.fillStyle = `rgba(0,0,0,${look.low})`;
          ctx.fillRect(x0, y0, w, h);
        }
        if (k.shadeLeft) {
          const g = ctx.createLinearGradient(x0, 0, x0 + cell * 0.28, 0);
          g.addColorStop(0, 'rgba(0,0,0,0.42)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x0, y0, cell * 0.28, h);
        }
        if (k.edgeRight) {
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(x0 + w - u * 2, y0, u * 2, h);
        }
        if (k.lipBottom) {
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.fillRect(x0, y0 + h - f, w, f);
        }
        if (k.wallTop) {
          // 벽 아래로 떨어지는 그림자
          const g = ctx.createLinearGradient(0, y0 + wallH, 0, y0 + wallH + cell * 0.26);
          g.addColorStop(0, 'rgba(0,0,0,0.45)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x0, y0 + wallH, w, cell * 0.26);
          // 벽 면과 세로 무늬 (칸마다 조금씩 다르게)
          ctx.fillStyle = look.face;
          ctx.fillRect(x0, y0, w, wallH);
          ctx.fillStyle = look.stripe;
          const hash = cellHash(k.i, k.j);
          for (let n = 0; n < 16 * ART_SCALE; n += 3) {
            const len = 0.45 + ((hash >> (n % 29)) & 3) * 0.15;
            ctx.fillRect(x0 + (n + ((hash >> ((n + 2) % 29)) & 1)) * f, y0 + wallH * (1 - len), f, wallH * len);
          }
          // 지층: 벽 가운데쯤 밝은 가로줄이 끊겨 가며 지나간다
          if (look.strata) {
            ctx.fillStyle = look.strata;
            for (let n = 0; n < 16 * ART_SCALE; n += 4) if ((hash >> ((n + 1) % 29)) & 1) ctx.fillRect(x0 + n * f, y0 + Math.round(wallH * 0.55 / f) * f, f * 3, f);
          }
          // 바다 다리: 기둥
          if (look.post) {
            ctx.fillStyle = look.post;
            ctx.fillRect(x0 + 3 * u, y0, 2 * u, wallH + u * 2);
            ctx.fillRect(x0 + 11 * u, y0, 2 * u, wallH + u * 2);
          }
          // 벽 윗단(모서리) 밝은 띠, 숲은 풀이 늘어진다
          ctx.fillStyle = look.top;
          ctx.fillRect(x0, y0, w, u * 2);
          if (look.grass) {
            ctx.fillStyle = look.grass;
            for (let n = 0; n < 16 * ART_SCALE; n += 2) if ((hash >> (n % 29)) & 1) ctx.fillRect(x0 + n * f, y0 + u * 2, f, f * (2 + 2 * ((hash >> ((n + 1) % 29)) & 1)));
          }
          // 벽 아래 어두운 접지선
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(x0, y0 + wallH - f, w, f);
        }
        if (k.rimTop) {
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(x0, y0, w, f);
        }
        if (k.rimLeft) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x0, y0, f, h);
        }
        if (k.rimBottom) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x0, y0 + h - f, w, f);
        }
      }
    });
  }

  // 맵 바깥(화면을 꽉 채우는 여백)을 같은 배경 타일로 채우고, 놀 수 없는 곳이라 살짝 어둡게 한다.
  // 좌표는 맵 왼쪽 위가 (0, 0)인 화면 기준이다
  function drawMargins(map, cell, now) {
    // 민화 맵: 판 바깥도 한지로 채운다
    if (map.theme === 'minhwa') {
      drawMinhwaMargins(ctx, map, cell, window.devicePixelRatio || 1, -board.x, -board.y, width, height);
      return;
    }
    const sc = rotated ? map.rows : map.cols;
    const sr = rotated ? map.cols : map.rows;
    const i0 = Math.floor(-board.x / cell) - 1;
    const j0 = Math.floor(-board.y / cell) - 1;
    const i1 = Math.ceil((width - board.x) / cell) + 1;
    const j1 = Math.ceil((height - board.y) / cell) + 1;
    const tick = Math.floor(now / WATER_FRAME_MS);
    ctx.imageSmoothingEnabled = false;
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        // 맵 안쪽까지 바닥을 깐다: 맵을 돌려 그릴 때 가장자리에 생기는 1픽셀 미만의 틈을 메운다
        const inside = i >= 0 && j >= 0 && i < sc && j < sr;
        if (inside && i > 0 && j > 0 && i < sc - 1 && j < sr - 1) continue;
        const hc = i + 1000;
        const hr = j + 1000;
        let img;
        if (map.theme === 'sea') {
          const frames = pickVariant(tiles.seaWater, hc, hr);
          img = frames[(tick + hc + hr) % frames.length];
        } else if (map.theme === 'forest') img = pickVariant(tiles.forestGrass, hc, hr, FOREST_GRASS_WEIGHTS)[0];
        else img = pickVariant(tiles.mountainGround, hc, hr, MOUNTAIN_GROUND_WEIGHTS)[0];
        drawTile(img, i, j, cell);
      }
    }
    // 장식은 바닥을 다 깐 뒤에 위에서 아래 줄 순서로 놓아, 아래 줄 물체가 위 줄 물체를 가리게 한다
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        if (i >= 0 && j >= 0 && i < sc && j < sr) continue;
        const d = marginDecor(map.theme, i, j);
        if (d) drawDecorAt(d.big ? tiles[d.name][0][0] : decor[d.name], (i + 0.5 + d.dx) * cell, (j + 0.5 + d.dy) * cell, cell, d.tall);
      }
    }
  }

  // 장식 하나를 (화면 좌표 x, y가 칸 가운데) 그린다. 키 큰 장식은 발밑 그림자를 깐다
  function drawDecorAt(img, x, y, cell, tall) {
    if (tall) dropShadow(x, y + cell * 0.36, cell * 0.36, cell * 0.1, 0.25);
    ctx.drawImage(img, Math.floor(x - cell / 2), Math.floor(y - cell / 2), Math.ceil(cell), Math.ceil(cell));
  }

  // 맵 안 장식: 맵 좌표에서 위치를 정하고, 세로 화면에서도 똑바로 서게 그린다
  function drawDecor(map, cell) {
    if (!decorCache.has(map.id)) decorCache.set(map.id, decorFor(map));
    for (const d of decorCache.get(map.id)) {
      upright((d.c + 0.5 + d.dx) * cell, (d.r + 0.5 + d.dy) * cell, (sx, sy) => drawDecorAt(decor[d.name], sx, sy, cell, d.tall));
    }
  }

  // 살아 있는 맵: 시간에 따라 움직이는 것들. 좌표는 맵 왼쪽 위가 (0, 0)인 화면 기준이고, 화면 전체(여백 포함)를 쓴다.
  // 동작 줄이기 설정이면 그리지 않는다
  const screenBox = () => ({ x0: -board.x, y0: -board.y, W: width, H: height });

  // 낮은 층(동물·몬스터 아래): 바다의 물고기 그림자와 물결 반짝임. 다리(길) 아래로 지나가면 보이지 않는다
  function drawAmbientLow(map, cell, now) {
    if (reduceMotion || map.theme !== 'sea') return;
    const path = pathCells(map);
    const onRoad = (sx, sy) => {
      const mx = rotated ? sy : sx;
      const my = rotated ? boardH - sx : sy;
      return path.has(`${Math.floor(mx / cell)},${Math.floor(my / cell)}`);
    };
    const t = now / 1000;
    const { x0, y0, W, H } = screenBox();
    inScreen(() => {
      ctx.fillStyle = 'rgba(10, 45, 85, 0.3)';
      for (let k = 0; k < 6; k++) {
        const dir = k % 2 ? 1 : -1;
        const span = W + cell * 4;
        const along = (t * cell * (0.35 + (k % 3) * 0.12) + (k * span) / 6) % span;
        const x = dir > 0 ? x0 - cell * 2 + along : x0 + W + cell * 2 - along;
        const y = y0 + H * ((k * 0.37 + 0.12) % 1) + Math.sin(t * 1.3 + k) * cell * 0.25;
        if (onRoad(x, y)) continue;
        const wag = Math.sin(t * 8 + k) * cell * 0.04;
        const tail = x - dir * cell * 0.2;
        ctx.beginPath();
        ctx.ellipse(x, y, cell * 0.2, cell * 0.075, 0, 0, Math.PI * 2);
        ctx.moveTo(tail, y);
        ctx.lineTo(tail - dir * cell * 0.13, y - cell * 0.07 + wag);
        ctx.lineTo(tail - dir * cell * 0.13, y + cell * 0.07 + wag);
        ctx.closePath();
        ctx.fill();
      }
      const u = Math.max(1, Math.round(cell / 16));
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 16; k++) {
        const h = cellHash(k, 99);
        const twinkle = Math.sin(t * 2.2 + k * 1.9);
        if (twinkle < 0.55) continue;
        const x = Math.round(x0 + ((h % 1000) / 1000) * W);
        const y = Math.round(y0 + (((h >>> 10) % 1000) / 1000) * H);
        if (onRoad(x, y)) continue;
        const len = u * (1 + (twinkle - 0.55) * 5);
        ctx.globalAlpha = (twinkle - 0.55) / 0.45;
        ctx.fillRect(x - len, y - u / 2, len * 2, u);
        ctx.fillRect(x - u / 2, y - len, u, len * 2);
      }
      // 물결 거품: 하얀 물마루가 생겼다 부서지며 사라진다
      for (let k = 0; k < 10; k++) {
        const period = 3.2 + (k % 4) * 0.7;
        const life = ((t + k * 0.83) % period) / period;
        const round = Math.floor((t + k * 0.83) / period);
        const h = cellHash(k * 31 + round, 57);
        const x = Math.round(x0 + ((h % 997) / 997) * W);
        const y = Math.round(y0 + (((h >>> 11) % 991) / 991) * H);
        if (onRoad(x, y)) continue;
        const grow = Math.sin(life * Math.PI);
        const half = Math.round(cell * (0.12 + 0.18 * life));
        ctx.globalAlpha = 0.75 * grow;
        ctx.fillRect(x - half, y, half * 2, u);
        ctx.fillRect(x - half + u, y - u, u * 2, u);
        ctx.fillRect(x + half - u * 3, y - u, u * 2, u);
        // 부서질 때 흩어지는 물방울
        if (life > 0.55) {
          ctx.fillRect(x - half - u * 2, y + u * 2, u, u);
          ctx.fillRect(x + half + u, y + u, u, u);
        }
      }
      ctx.globalAlpha = 1;
    });
  }

  // 높은 층(모든 것 위): 천천히 지나가는 구름 그림자, 숲의 나비, 돌산의 새와 바다의 갈매기
  function drawAmbientHigh(map, cell, now, sky) {
    if (reduceMotion) return;
    const t = now / 1000;
    const { x0, y0, W, H } = screenBox();
    const u = Math.max(1, Math.round(cell / 24));
    inScreen(() => {
      ctx.fillStyle = 'rgba(0, 0, 25, 0.07)';
      // 구름 그림자는 한지 위에서 얼룩처럼 보여 민화 맵에서는 그리지 않는다
      for (let k = 0; k < (map.theme === 'minhwa' ? 0 : 2); k++) {
        const r = cell * (1.6 + k * 0.6);
        const span = W + r * 4;
        const x = x0 - r * 2 + ((t * cell * 0.18 + k * span * 0.55) % span);
        const y = y0 + H * (0.25 + k * 0.45);
        ctx.beginPath();
        for (const [ox, oy, sz] of [[0, 0, 1], [r * 0.7, r * 0.15, 0.75], [-r * 0.65, r * 0.2, 0.7]]) {
          ctx.moveTo(x + ox + r * sz, y + oy);
          ctx.ellipse(x + ox, y + oy, r * sz, r * sz * 0.55, 0, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      if (map.theme === 'forest') drawLeavesAndFireflies(t, x0, y0, W, H, u, cell, sky);
      else if (map.theme === 'mountain') drawDust(t, x0, y0, W, H, u, cell);
      if (map.look?.snow) drawSnowfall(t, x0, y0, W, H, u, cell);
      if (map.theme === 'forest') {
        const colors = ['#ffffff', '#ffd23f', '#ff9fd0', '#9fe0ff'];
        for (let k = 0; k < 4; k++) {
          const x = Math.round(x0 + W * (0.5 + 0.42 * Math.sin(t * 0.13 + k * 1.7)));
          const y = Math.round(y0 + H * (0.5 + 0.42 * Math.sin(t * 0.17 + k * 2.3)) + Math.sin(t * 3 + k) * cell * 0.08);
          const w = u * (1 + Math.round(2 * Math.abs(Math.sin(t * 12 + k))));
          ctx.fillStyle = colors[k];
          ctx.fillRect(x - w - u, y - u * 2, w, u * 2);
          ctx.fillRect(x + u, y - u * 2, w, u * 2);
          ctx.fillRect(x - w - u + u, y, w - u || u, u);
          ctx.fillRect(x + u, y, w - u || u, u);
          ctx.fillStyle = '#2a1d10';
          ctx.fillRect(x - u / 2, y - u * 2, u, u * 3);
        }
      } else {
        // 돌산은 검은 새, 바다는 하얀 갈매기. 땅에는 흐린 그림자가 따라간다
        const color = map.theme === 'sea' ? '#ffffff' : '#2a2420';
        for (let k = 0; k < 2; k++) {
          const span = W + cell * 2;
          const x = x0 - cell + ((t * cell * 0.9 + k * span * 0.6) % span);
          const y = y0 + H * (0.2 + k * 0.35) + Math.sin(t * 0.8 + k) * cell * 0.3;
          const s = cell * 0.22;
          const flap = Math.sin(t * 9 + k * 2);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
          ctx.beginPath();
          ctx.ellipse(x + cell * 0.6, y + cell * 1.2, s * 0.9, s * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(1.5, u * 1.2);
          ctx.beginPath();
          ctx.moveTo(x - s, y - flap * s * 0.5);
          ctx.lineTo(x, y);
          ctx.lineTo(x + s, y - flap * s * 0.5);
          ctx.stroke();
        }
      }
    });
  }

  // 숲: 바람에 흔들리며 떨어지는 나뭇잎, 해가 질수록 늘어나는 반딧불
  function drawLeavesAndFireflies(t, x0, y0, W, H, u, cell, sky) {
    const leaf = ['#6cc055', '#e0b347', '#d9843a', '#9ad04a'];
    for (let k = 0; k < 6; k++) {
      const period = 7 + (k % 3) * 2;
      const life = ((t + k * 1.9) % period) / period;
      const round = Math.floor((t + k * 1.9) / period);
      const h = cellHash(k * 17 + round, 23);
      const x = Math.round(x0 + ((h % 997) / 997) * W + life * cell * 1.5 + Math.sin(life * 12 + k) * cell * 0.3);
      const y = Math.round(y0 - cell * 0.5 + life * (H + cell));
      const flip = Math.sin(life * 18 + k) > 0;
      ctx.globalAlpha = life > 0.85 ? (1 - life) / 0.15 : 1;
      ctx.fillStyle = leaf[k % leaf.length];
      ctx.fillRect(x, y, u * (flip ? 3 : 2), u * (flip ? 2 : 3));
      ctx.fillStyle = 'rgba(40, 30, 10, 0.5)';
      ctx.fillRect(x + u * (flip ? 2 : 1), y + u * (flip ? 1 : 2), u, u);
    }
    // 반딧불: 오후부터 보이기 시작해 노을·밤에 늘어난다
    const count = Math.round(Math.max(0, (sky.alpha - 0.05) / 0.15) * 7 + sky.night * 6);
    for (let k = 0; k < count; k++) {
      const x = Math.round(x0 + W * (0.5 + 0.45 * Math.sin(t * 0.11 + k * 2.1)));
      const y = Math.round(y0 + H * (0.5 + 0.45 * Math.sin(t * 0.15 + k * 1.3)));
      const glow = 0.5 + 0.5 * Math.sin(t * 2.4 + k * 1.7);
      ctx.globalAlpha = 0.35 * glow;
      ctx.fillStyle = '#e8ff7a';
      ctx.beginPath();
      ctx.arc(x, y, cell * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.6 + 0.4 * glow;
      ctx.fillStyle = '#f6ffb0';
      ctx.fillRect(x - u, y - u, u * 2, u * 2);
    }
    ctx.globalAlpha = 1;
  }

  // 설산(§91): 천천히 흔들리며 내리는 눈송이. 크고 작은 송이가 섞여 깊이가 느껴진다
  function drawSnowfall(t, x0, y0, W, H, u, cell) {
    for (let k = 0; k < 36; k++) {
      const far = k % 3 === 0;
      const period = (far ? 14 : 9) + (k % 5);
      const life = ((t + k * 1.37) % period) / period;
      const round = Math.floor((t + k * 1.37) / period);
      const h = cellHash(k * 31 + round, 41);
      const x = Math.round(x0 + ((h % 997) / 997) * W + Math.sin(life * 9 + k) * cell * 0.35);
      const y = Math.round(y0 - cell * 0.3 + life * (H + cell * 0.6));
      const size = u * (far ? 1 : 2 + (k % 2));
      ctx.globalAlpha = (far ? 0.55 : 0.9) * (life > 0.9 ? (1 - life) / 0.1 : 1);
      ctx.fillStyle = '#9fb8d0';
      ctx.fillRect(x - u / 2, y + u / 2, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - u, y, size, size);
    }
    ctx.globalAlpha = 1;
  }

  // 돌산: 이따금 부는 바람에 흙먼지가 옆으로 쓸려 간다
  function drawDust(t, x0, y0, W, H, u, cell) {
    const gust = Math.max(0, Math.sin(t * 0.45)) ** 2;
    if (gust < 0.05) return;
    for (let k = 0; k < 14; k++) {
      const speed = cell * (2.2 + (k % 4) * 0.5);
      const span = W + cell * 3;
      const x = Math.round(x0 - cell * 1.5 + ((t * speed + k * 97) % span));
      const y = Math.round(y0 + H * ((k * 0.61 + 0.07) % 1) + Math.sin(t * 2 + k) * cell * 0.2);
      ctx.globalAlpha = gust * (0.35 + 0.25 * ((k * 7) % 3) / 2);
      ctx.fillStyle = k % 3 ? '#d8cdb4' : '#bfb197';
      ctx.fillRect(x, y, u * (3 + (k % 3) * 2), u);
      if (k % 2) ctx.fillRect(x + u * 6, y + u, u * 2, u);
    }
    ctx.globalAlpha = 1;
  }

  // 전체 조명: 왼쪽 위는 밝고 오른쪽 아래로 갈수록 살짝 어둡게 (캔버스 전체).
  // 웨이브가 진행될수록 바닥이 오후·노을·밤빛으로 물든다(ui/atmosphere.js). 동물·몬스터는 이 위에 그려서 또렷하다
  function drawLighting(sky) {
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, 'rgba(255,240,200,0.07)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,30,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
    if (sky.alpha > 0) {
      ctx.fillStyle = `rgba(${sky.color}, ${sky.alpha})`;
      ctx.fillRect(0, 0, width, height);
      // 해가 질수록 가장자리가 어둑해진다
      const v = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.75);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, `rgba(10, 5, 30, ${sky.alpha * 1.1})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // 강철이의 가뭄(§137): 도는 동안 바닥이 메마른 빛으로
  function drawDrought(cell, map) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 120, 20, 0.16)';
    ctx.fillRect(-cell, -cell, cell * (map.cols + 2), cell * (map.rows + 2));
    ctx.restore();
  }

  function drawBoard(game, cell, now) {
    const { map } = game;
    const path = pathCells(map);
    ctx.imageSmoothingEnabled = false;
    if (map.theme === 'minhwa') {
      drawMinhwaBoard(ctx, map, cell, window.devicePixelRatio || 1);
      drawInkHole(ctx, game.points[game.points.length - 1], cell, now, effects.portalPulse(now), reduceMotion);
      drawYokaiGate(ctx, game.points[0], cell, now, reduceMotion);
      return;
    }
    if (map.theme === 'forest') drawForest(map, path, cell);
    else if (map.theme === 'sea') drawSea(map, path, cell, now);
    else drawMountain(map, path, cell);
    drawPortal(game.points[game.points.length - 1], cell, now);
    drawCastle(map, path, game.points[0], cell, now);
  }

  // 길이 시작되는 맵 바깥 여백에 마왕성을 세운다. 성문에서 길이 이어져 몬스터가 성에서 걸어 나오는 것처럼 보인다.
  // 길 첫 칸 바깥(맵 왼쪽) 두 칸에 길을 더 깔고, 그 끝에 성문이 오게 그린다 (세로 화면이면 화면 위쪽 여백)
  function drawCastle(map, path, start, cell, now) {
    const row = Math.floor(start.y);
    for (const c of [-1, -2]) {
      if (map.theme === 'forest') drawTile(pickVariant(tiles.forestPath, c, row)[0], c, row, cell);
      else if (map.theme === 'sea') drawTile(tiles.seaPlank[0][0], c, row, cell, false);
      else drawTile(pickVariant(tiles.mountainPath, c, row)[0], c, row, cell);
    }
    const dpr = window.devicePixelRatio || 1;
    // 가로 화면: 맵 왼쪽 여백에 큰 성(2.5칸), 성문은 길 아래 가장자리.
    // 세로 화면: 맵 위쪽에 여백이 없어 길 첫 칸 위에 작은 성(1.15칸)을 세우고 성문을 그 칸 아래쪽에 둔다
    const unit = artUnit((rotated ? 1.15 : 2.5) * cell, CASTLE_SIZE, dpr);
    const s = unit * CASTLE_SIZE;
    const gateX = rotated ? 1.0 : -1.0;
    const gateY = rotated ? start.y : row + 0.95;
    upright(gateX * cell, gateY * cell, (px, py) => {
      const left = Math.round((px - CASTLE_GATE.x * unit) * dpr) / dpr;
      const top = Math.round((py - CASTLE_GATE.y * unit) * dpr) / dpr;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(px, py - unit * 2, s * 0.5, s * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(castle, left, top, s, s);
      // 성문과 창문의 붉은 빛이 맥동한다
      const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 380);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gx = left + 24 * unit;
      const gy = top + 39 * unit;
      const glow = ctx.createRadialGradient(gx, gy, unit, gx, gy, s * 0.32);
      glow.addColorStop(0, `rgba(255, 60, 30, ${0.35 + 0.25 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 30, 10, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx - s * 0.4, gy - s * 0.4, s * 0.8, s * 0.8);
      for (const [wx, wy] of [[23, 17], [27, 17], [7, 23], [41, 23], [11, 33], [37, 33]]) {
        const g2 = ctx.createRadialGradient(left + wx * unit, top + wy * unit, 0, left + wx * unit, top + wy * unit, unit * 4);
        g2.addColorStop(0, `rgba(255, 80, 40, ${0.25 + 0.3 * pulse})`);
        g2.addColorStop(1, 'rgba(255, 40, 20, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(left + (wx - 4) * unit, top + (wy - 4) * unit, unit * 8, unit * 8);
      }
      ctx.restore();
    });
  }

  // 길 끝(몬스터가 도착하는 곳)의 빨간 블랙홀: 붉은 빛무리, 도는 나선 팔, 빨려 드는 불티, 검은 핵.
  // 몬스터를 삼키면 크게 꿀렁이며 밝아진다
  function drawPortal(end, cell, now) {
    const pulse = effects.portalPulse(now);
    const breathe = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 500);
    const R = cell * (0.55 + 0.05 * breathe + 0.25 * pulse);
    const spin = reduceMotion ? 0 : now / 650;
    upright(end.x * cell, end.y * cell, (cx, cy) => {
      ctx.save();
      const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.7);
      glow.addColorStop(0, `rgba(255, 60, 40, ${0.55 + 0.35 * pulse})`);
      glow.addColorStop(0.5, `rgba(200, 0, 30, ${0.25 + 0.25 * pulse})`);
      glow.addColorStop(1, 'rgba(120, 0, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.7, 0, Math.PI * 2);
      ctx.fill();
      // 소용돌이 원반: 바깥은 밝은 빨강, 안쪽으로 갈수록 검붉게
      const disk = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
      disk.addColorStop(0, '#2a0004');
      disk.addColorStop(0.45, '#9a0018');
      disk.addColorStop(0.8, '#ff3b2f');
      disk.addColorStop(1, 'rgba(255, 90, 60, 0)');
      ctx.fillStyle = disk;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      // 나선 팔 세 개가 돌며 안으로 말려 든다
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, cell * 0.045);
      ctx.strokeStyle = `rgba(255, ${150 + Math.round(80 * pulse)}, 120, 0.8)`;
      for (let a = 0; a < 3; a++) {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const ang = -spin + (a * Math.PI * 2) / 3 + t * Math.PI * 1.6;
          const r = R * (0.95 - 0.68 * t);
          if (i) ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
          else ctx.moveTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
        ctx.stroke();
      }
      // 빨려 드는 불티: 바깥에서 나타나 돌면서 핵으로 떨어진다
      for (let i = 0; i < 10; i++) {
        const ph = reduceMotion ? i / 10 : (now / 900 + i / 10) % 1;
        const r = R * 1.35 * (1 - ph) + R * 0.2;
        const ang = i * 2.4 - ph * Math.PI * 2.5 - spin;
        const size = Math.max(1.5, cell * 0.05 * (1 - ph * 0.5));
        ctx.globalAlpha = Math.min(1, ph * 3) * (1 - ph * 0.3);
        ctx.fillStyle = ph < 0.5 ? '#ffb070' : '#ff4030';
        ctx.fillRect(Math.round(cx + Math.cos(ang) * r - size / 2), Math.round(cy + Math.sin(ang) * r - size / 2), size, size);
      }
      ctx.globalAlpha = 1;
      // 검은 핵과 붉은 테두리
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 80, 60, ${0.7 + 0.3 * pulse})`;
      ctx.lineWidth = Math.max(1, cell * 0.03);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function rangeCircle(cx, cy, range, cell, ok) {
    ctx.beginPath();
    ctx.arc(cx, cy, range * cell, 0, Math.PI * 2);
    ctx.fillStyle = ok ? 'rgba(255,255,255,0.18)' : 'rgba(231,76,60,0.2)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ok ? 'rgba(255,255,255,0.7)' : 'rgba(231,76,60,0.8)';
    ctx.stroke();
  }

  // 각성 오라: 몸 뒤에서 맥동하는 빛과 발밑 고리
  function drawAuraGlow(tower, cx, cy, s, now) {
    const color = AURA_COLORS[tower.type];
    const t = now / 1000 + tower.id * 0.37;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    const r = s * (0.72 + 0.08 * pulse);
    const glow = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    glow.addColorStop(0, withAlpha(color, 0.6 + 0.25 * pulse));
    glow.addColorStop(0.55, withAlpha(color, 0.28 + 0.12 * pulse));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = withAlpha(color, 0.75 + 0.25 * pulse);
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.42, s * 0.46, s * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 각성 오라: 위로 떠오르며 사라지는 네모난 빛 조각 (도트 느낌)
  function drawAuraSparkles(tower, cx, cy, s, unit, now) {
    const color = AURA_COLORS[tower.type];
    const t = now / 1000 + tower.id * 0.37;
    const size = Math.max(3, unit * 2);
    for (let i = 0; i < 6; i++) {
      const phase = (t * 0.6 + i / 6) % 1;
      const angle = i * 1.7 + tower.id;
      ctx.fillStyle = withAlpha(color, 1 - phase);
      ctx.fillRect(
        Math.round(cx + Math.cos(angle) * s * 0.42 - size / 2),
        Math.round(cy + s * 0.4 - phase * s * 0.95 - size / 2),
        size,
        size,
      );
    }
  }

  // 합칠 수 있는 타워: 칸 테두리가 맥동한다
  // 합칠 수 있는 짝 표시. snapped: 지금 놓으면 붙을 짝 (금빛으로 크고 밝게)
  function drawMergeHint(tower, cell, now, snapped = false) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 150);
    const x = tower.col * cell;
    const y = tower.row * cell;
    if (snapped) {
      const pad = -cell * 0.08 * (0.5 + 0.5 * pulse);
      ctx.fillStyle = `rgba(255, 210, 63, ${0.35 + 0.2 * pulse})`;
      ctx.fillRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fff4b0';
      ctx.strokeRect(x + pad + 2, y + pad + 2, cell - pad * 2 - 4, cell - pad * 2 - 4);
      return;
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + 0.15 * pulse})`;
    ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(255, 236, 140, ${0.6 + 0.4 * pulse})`;
    ctx.strokeRect(x + 2.5, y + 2.5, cell - 5, cell - 5);
  }

  // 신수 아래 별 3칸과 경험치 막대. preview: 지금 놓으면 얻을 { exp, stars }
  function drawMythicStars(tower, cell, now, preview) {
    const stars = tower.stars ?? 0;
    const max = stars >= MAX_STARS;
    upright((tower.col + 0.5) * cell, (tower.row + 0.5) * cell, (sx, sy) => {
      const y = sy + cell * 0.38;
      const r = Math.max(4, cell * 0.1);
      const gap = r * 2.3;
      for (let i = 0; i < MAX_STARS; i++) {
        const cx = sx + (i - 1) * gap;
        // 별 3개 신수: 별이 살짝 반짝인다
        const tw = max ? 1 + 0.12 * Math.sin(now / 180 + i) : 1;
        ctx.beginPath();
        for (let j = 0; j < 10; j++) {
          const rr = (j % 2 ? r * 0.45 : r) * tw;
          const a = (j * Math.PI) / 5 - Math.PI / 2;
          ctx.lineTo(cx + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath();
        const lit = i < stars;
        const next = preview && !lit && i < preview.stars;
        ctx.fillStyle = lit ? '#ffd23f' : next ? `rgba(255, 210, 63, ${0.45 + 0.35 * Math.sin(now / 120)})` : 'rgba(60, 45, 30, 0.75)';
        ctx.strokeStyle = '#2a1c10';
        ctx.lineWidth = Math.max(1.2, r * 0.3);
        ctx.fill();
        ctx.stroke();
      }
      if (max) return;
      // 경험치 막대 (미리 보기는 밝은 하늘색으로 덧칠)
      const w = gap * 3;
      const h = Math.max(3, cell * 0.06);
      const by = y + r + h * 0.6;
      const need = STAR_EXP[stars];
      const k = Math.min(1, (tower.exp ?? 0) / need);
      const add = preview ? (preview.stars > stars ? 1 - k : Math.min(1 - k, preview.exp / need)) : 0;
      ctx.fillStyle = 'rgba(42, 28, 16, 0.85)';
      ctx.fillRect(Math.round(sx - w / 2 - 1), Math.round(by - 1), Math.round(w + 2), Math.round(h + 2));
      ctx.fillStyle = '#5fb8ff';
      ctx.fillRect(Math.round(sx - w / 2), Math.round(by), Math.round(w * k), Math.round(h));
      if (add > 0) {
        ctx.fillStyle = `rgba(210, 244, 255, ${0.7 + 0.3 * Math.sin(now / 120)})`;
        ctx.fillRect(Math.round(sx - w / 2 + w * k), Math.round(by), Math.round(w * add), Math.round(h));
      }
      if (preview) {
        const size = Math.round(cell * 0.3);
        ctx.font = `900 ${size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(3, size * 0.2);
        ctx.strokeStyle = '#0b2a40';
        const label = preview.stars > stars ? `+${preview.exp} ★` : `+${preview.exp}`;
        const ty = sy - cell * 0.75;
        ctx.strokeText(label, sx, ty);
        ctx.fillStyle = preview.stars > stars ? '#ffe066' : '#bff0ff';
        ctx.fillText(label, sx, ty);
      }
    });
  }

  // 손가락(마우스)을 따라오는 타워. 손가락에 가리지 않게 조금 위에 그린다
  function drawDragged(tower, x, y, cell) {
    const dpr = window.devicePixelRatio || 1;
    const unit = artUnit(1.1 * towerScale() * cell, ART_SIZE, dpr);
    const s = unit * ART_SIZE;
    ctx.imageSmoothingEnabled = isSmooth(animalArt(tower.type, tower.level));
    ctx.globalAlpha = 0.9;
    ctx.drawImage(animalArt(tower.type, tower.level), Math.round(x - s / 2), Math.round(y - s * 0.75), s, s);
    ctx.globalAlpha = 1;
  }

  // 등급 받침: 발밑에 희귀는 파랑, 전설은 보라 고리 (일반은 없음)
  function drawGradeRing(grade, cx, feetY, s) {
    if (grade < 1) return;
    ctx.save();
    ctx.strokeStyle = GRADE_COLORS[grade];
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.globalAlpha *= 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, feetY, s * 0.4, s * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 민화 맵 받침 원판(§74): 발밑에 등급 색 원판. 일반은 한지색, 희귀 파랑, 전설 보라, 신화 분홍
  function drawBaseDisc(grade, cx, feetY, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(42,36,32,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, feetY + s * 0.03, s * 0.4, s * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = grade < 1 ? DISC_TINT[discStyle] ?? DISC_TINT.hanji : GRADE_COLORS[grade];
    ctx.beginPath();
    ctx.ellipse(cx, feetY, s * 0.38, s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    // 상점에서 고른 무늬 (일반 동물·신화 모두)
    drawDiscPattern(ctx, discStyle, cx, feetY, s * 0.38, s * 0.13);
    // 무늬가 등급 색을 덮어도 등급이 보이게 테두리를 등급 색 띠로 두른다(§90)
    if (grade >= 1) {
      ctx.strokeStyle = GRADE_COLORS[grade];
      ctx.lineWidth = Math.max(3, s * 0.075);
      ctx.beginPath();
      ctx.ellipse(cx, feetY, s * 0.38 - ctx.lineWidth / 2, s * 0.13 - ctx.lineWidth / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#2a2420';
    ctx.beginPath();
    ctx.ellipse(cx, feetY, s * 0.38, s * 0.13, 0, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1.5, s * 0.035);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, feetY - s * 0.03, s * 0.25, s * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 신화 동물: 큰 64x64 그림. 평소에는 발밑 고리만 은은하고, 쏘거나 필살기를 쓰는 순간에만 몸이 빛난다 (§129)
  function drawMythic(tower, cx, cy, cell, dpr, now, theme, stunned) {
    // 그림은 64칸이라 실제 폭으로 정수배를 맞추고, 반짝이 크기는 예전 40칸 기준(unit)으로 둔다
    const artPx = mythicArt(tower.type)?.width || MYTHIC_SIZE * ART_SCALE;
    const s = artUnit(1.32 * towerScale() * cell, artPx, dpr) * artPx;
    const bob = Math.round(Math.sin(now / 400 + tower.id) * s * 0.03 * dpr) / dpr;
    const feet = cy + s * 0.4;
    if (theme === 'minhwa') drawBaseDisc(3, cx, feet - s * 0.02, s * 0.95);
    else if (theme !== 'sea') dropShadow(cx, feet, s * 0.38, s * 0.11, 0.35);
    const { color } = MYTHICS[tower.type];
    const shot = towerShotAt.get(tower.id) ?? null;
    const hot = shot === null ? 0 : Math.max(0, 1 - (now - shot) / 380);
    const casting = effects.casting(now)?.mythic === tower.type;
    const slow = 0.5 + 0.5 * Math.sin(now / 700 + tower.id);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(2, s * 0.03);
    ctx.strokeStyle = withAlpha(color, 0.55 + 0.35 * Math.max(slow, hot));
    ctx.beginPath();
    ctx.ellipse(cx, feet - s * 0.01, s * 0.42, s * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const glow = casting ? 0.95 : hot * 0.5;
    if (glow > 0.02) fxGlow(cx, cy, s * (casting ? 0.87 : 0.62), withAlpha(color, glow));
    ctx.imageSmoothingEnabled = false;
    // 신화는 쏠 때 블렌더 곡선대로 웅크렸다 뛰어올라 덮치고 착지한다 (둥실거림이 있어 숨쉬기는 없다). 발밑 기준
    const face = towerFacing.get(tower.id) === -1 ? -1 : 1;
    const m = towerMotion(now, tower.id, shot, reduceMotion || stunned, shotOpts(tower, true));
    ctx.save();
    ctx.translate(Math.round((cx + face * m.dx * cell * 0.6) * dpr) / dpr, cy - s * 0.1 + bob + s / 2 - m.dy * s);
    ctx.rotate((face * m.rot * Math.PI) / 180);
    ctx.scale(face * m.sx, m.sy);
    if (stunned) ctx.globalAlpha *= 0.55;
    ctx.drawImage(mythicArt(tower.type), -s / 2, -s, s, s);
    ctx.restore();
  }

  // 불사조가 남긴 불길: 깜빡이는 주황 원과 불티
  function drawZones(game, cell, now) {
    for (const z of game.zones) {
      const fade = Math.min(1, z.left / 0.6);
      const flicker = 0.85 + Math.sin(now / 70 + z.x * 7) * 0.15;
      const g = ctx.createRadialGradient(z.x * cell, z.y * cell, 0, z.x * cell, z.y * cell, z.r * cell);
      g.addColorStop(0, `rgba(255, 230, 120, ${0.55 * fade * flicker})`);
      g.addColorStop(0.5, `rgba(255, 110, 20, ${0.4 * fade * flicker})`);
      g.addColorStop(1, 'rgba(200, 30, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(z.x * cell, z.y * cell, z.r * cell, 0, Math.PI * 2);
      ctx.fill();
      const u = Math.max(2, cell * 0.06);
      for (let i = 0; i < 5; i++) {
        const h = cellHash(i, Math.floor(z.x * 13 + z.y * 7));
        const ang = (h % 628) / 100;
        const rise = ((now / 600 + i / 5) % 1);
        upright((z.x + Math.cos(ang) * z.r * 0.6) * cell, (z.y + Math.sin(ang) * z.r * 0.6) * cell, (sx, sy) => {
          ctx.globalAlpha = fade * (1 - rise);
          ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff7a1a';
          ctx.fillRect(Math.round(sx), Math.round(sy - rise * cell * 0.6), u, u);
          ctx.globalAlpha = 1;
        });
      }
    }
  }

  const TOWER_LIFT = 0.17;
  const FX_TAU = Math.PI * 2;
  function drawTower(tower, cell, selected, theme, stunned = false, trait = null) {
    const x = tower.col * cell;
    const y = tower.row * cell;
    if (selected) {
      // 사거리 원: 강화는 사거리를 바꾸지 않는다. 해태는 맵 전체라 원이 없다
      const range = tower.mythic ? MYTHICS[tower.type].base.range : towerStats(tower.type, tower.level).range;
      if (range) rangeCircle(x + cell / 2, y + cell / 2, range, cell, true);
    }
    // 민화 발판(§87): 그림 상자의 발이 칸 아래 끝에 닿아 동물이 칸 아래쪽에 보였다. 조금 올려 칸 가운데에 서게 한다
    const lift = theme === 'minhwa' ? cell * TOWER_LIFT : 0;
    upright(x + cell / 2, y + cell / 2 - lift, (px, py) => {
      // 바다에서는 발밑에 뗏목을 띄운다. 몸에 가려지지 않도록 조금 아래로 내려 그린다
      if (theme === 'sea') {
        const k = towerScale();
        ctx.drawImage(tiles.seaRaft[0][0], px - cell * 0.55 * k, py - cell * 0.3 * k, cell * 1.1 * k, cell * 0.95 * k);
      }
      // 도트가 뭉개지지 않도록 화면 픽셀 기준 정수 배율로 그린다
      const dpr = window.devicePixelRatio || 1;
      const unit = artUnit(0.95 * towerScale() * cell, ART_SIZE, dpr);
      const s = unit * ART_SIZE;
      const cx = Math.round(px * dpr) / dpr;
      const cy = Math.round(py * dpr) / dpr;
      const now = performance.now();
      if (tower.mythic) {
        drawMythic(tower, cx, cy, cell, dpr, now, theme, stunned);
        return;
      }
      const awakened = tower.level >= AURA_LEVEL;
      if (theme === 'minhwa') drawBaseDisc(gradeOf(tower), cx, cy + s * 0.38, s);
      else {
        if (theme !== 'sea') dropShadow(cx, cy + s * 0.38, s * 0.36, s * 0.11, 0.32);
        drawGradeRing(gradeOf(tower), cx, cy + s * 0.38, s);
      }
      if (awakened) drawAuraGlow(tower, cx, cy, s, now);
      // 정령 그림은 매끈하게, 도트 그림은 또렷하게
      ctx.imageSmoothingEnabled = isSmooth(animalArt(tower.type, tower.level));
      ctx.imageSmoothingQuality = 'high';
      // 숨쉬기와 공격 반동: 발밑을 기준으로 늘였다 줄이고, 쏠 때 바라보는 쪽으로 툭 나간다 (기절하면 멈춘다)
      const face = towerFacing.get(tower.id) === -1 ? -1 : 1;
      const m = towerMotion(now, tower.id, towerShotAt.get(tower.id) ?? null, reduceMotion || stunned, shotOpts(tower, false));
      ctx.save();
      ctx.translate(Math.round((cx + face * m.dx * cell) * dpr) / dpr, cy + s / 2 - m.dy * s);
      ctx.rotate((face * m.rot * Math.PI) / 180);
      ctx.scale(face * m.sx, m.sy);
      if (stunned) ctx.globalAlpha *= 0.55;
      ctx.drawImage(animalArt(tower.type, tower.level), -s / 2, -s, s, s);
      ctx.restore();
      if (awakened) drawAuraSparkles(tower, cx, cy, s, unit, now);
      if (trait) drawTraitBadge(tower.type, trait, cx + s * 0.34, cy + s * 0.3, s);
      // 기절: 머리 위에서 별이 돈다
      if (stunned) {
        drawStunStars(cx, cy - s * 0.55, s, cell, now);
      }
    });
    if (selected) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffd23f';
      ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    }
  }

  // 특성 딱지: 받침 오른쪽 아래에 먹 테두리 한지 동그라미와 특성 아이콘(§80)
  function drawTraitBadge(type, key, bx, by, s) {
    const r = s * 0.15;
    ctx.fillStyle = '#fff8e6';
    ctx.strokeStyle = '#2a2420';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const icon = EMOJI_ICONS[TRAITS[type][key].icon];
    if (!icon) return;
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const d = r * 1.5;
    ctx.drawImage(iconCanvas(icon), bx - d / 2, by - d / 2, d, d);
    ctx.imageSmoothingEnabled = prev;
  }

  function drawEnemy(game, e, cell) {
    const look = enemyLook(e);
    const p = positionAt(game.points, e.dist);
    const prev = positionAt(game.points, Math.max(0, e.dist - 0.08));
    const side = screenSide(p.x - prev.x, p.y - prev.y);
    const face = side || (facing.get(e) ?? 1);
    facing.set(e, face);
    // 성문에서 막 나온 몬스터는 어둠 속에서 서서히 드러난다
    ctx.globalAlpha = Math.min(1, 0.15 + (e.dist / 0.7) * 0.85);
    upright(p.x * cell, p.y * cell, (px, py) => drawEnemyAt(e, look, face, px, py, cell));
    ctx.globalAlpha = 1;
  }

  // 날아다니는 몬스터(박쥐)는 그림자를 땅에 두고 몸은 위로 띄워 오르내린다
  const airLift = (e, cell) => (ENEMIES[e.type].air ? cell * (0.42 + 0.06 * Math.sin(performance.now() / 260 + e.id)) : 0);

  function drawEnemyAt(e, look, face, px, py, cell) {
    // 도트가 뭉개지지 않도록 화면 픽셀 기준 정수 배율로 그린다
    const dpr = window.devicePixelRatio || 1;
    const unit = artUnit(look.size * enemyScale() * cell, ART_SIZE, dpr);
    const s = unit * ART_SIZE;
    const cx = Math.round(px * dpr) / dpr;
    const ground = Math.round(py * dpr) / dpr;
    const feet = ground + s * 0.32;
    const cy = Math.round((py - airLift(e, cell)) * dpr) / dpr;

    // 웨이브가 높을수록 강해진 몬스터: 11웨이브부터 주황, 21웨이브부터 보라 기운
    const tier = e.waveNumber >= 21 ? 'rgba(170, 80, 255, 0.55)' : e.waveNumber >= 11 ? 'rgba(255, 140, 40, 0.5)' : null;
    ctx.fillStyle = tier && !isBoss(e.type) ? tier : 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, feet, s * (tier ? 0.42 : 0.36), s * (tier ? 0.13 : 0.1), 0, 0, Math.PI * 2);
    ctx.fill();
    if (e.poison || e.slow) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = e.poison ? '#58d65c' : '#7fd0ff';
      ctx.beginPath();
      ctx.ellipse(cx, feet, s * 0.42, s * 0.14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 황금 몬스터: 금빛 후광과 몸 주위에서 반짝이는 금가루
    if (e.type === 'golden') {
      const now = performance.now();
      const glow = ctx.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 0.75);
      glow.addColorStop(0, 'rgba(255, 220, 80, 0.55)');
      glow.addColorStop(1, 'rgba(255, 200, 40, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - s, cy - s, s * 2, s * 2);
      const size = Math.max(2, Math.round(unit * ART_SCALE));
      for (let i = 0; i < 6; i++) {
        const life = (now / 600 + i / 6 + e.id * 0.37) % 1;
        const ang = i * 1.05 + e.id;
        const x = cx + Math.cos(ang) * s * (0.25 + 0.3 * life) - face * life * s * 0.4;
        const y = cy + Math.sin(ang) * s * 0.3 - life * s * 0.2;
        ctx.globalAlpha = 1 - life;
        ctx.fillStyle = i % 2 ? '#fff3b0' : '#ffd23f';
        ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
      }
      ctx.globalAlpha = 1;
    }
    // 요괴마다 걸음 박자를 조금씩 어긋나게(한꺼번에 뛰지 않게). 그림 두 장과 걷기 곡선이 같은 박자를 쓴다
    const stride = e.dist + e.id * 0.13;
    const frameIndex = Math.floor(stride * 4) % 2;
    const frame = enemyArt(look.sprite)[frameIndex];
    // 걸음마다 통통 뜨고 좌우로 기우뚱 (블렌더 곡선, ui/motion.js). 슬라임은 몸이 눌리는 프레임이 있어서 빼고
    const walk = walkMotion(stride, reduceMotion || look.sprite === 'splitter');
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(cx, cy - s * 0.12 - walk.dy * s);
    ctx.rotate((face * walk.rot * Math.PI) / 180);
    ctx.scale(face < 0 ? -walk.sx : walk.sx, walk.sy);
    ctx.drawImage(frame, -s / 2, -s / 2, s, s);
    // 펭귄에게 느려진 몬스터: 몸이 얼음빛으로 물든다
    if (e.slow) {
      ctx.globalAlpha = 0.5;
      ctx.drawImage(frostTint(look.sprite, frameIndex), -s / 2, -s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    // 방금 맞았으면 하얗게 번쩍인다
    if (performance.now() - effects.hitTime(e.id) < HIT_FLASH_MS) {
      ctx.globalAlpha = 0.75;
      ctx.drawImage(silhouetteArt(look.sprite)[frameIndex], -s / 2, -s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (e.slow) drawSnowflakes(e, cx, cy - s * 0.12, s, unit);
    if (e.shield > 0) drawIceShell(e, cx, cy - s * 0.12, s);
  }

  // 창귀의 얼음 껍질(§91): 몸을 감싼 반투명 얼음 알. 막이 줄수록 옅어진다
  function drawIceShell(e, cx, cy, s) {
    const left = Math.min(1, e.shield / (e.maxHp * 0.1));
    const now = performance.now();
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.4 * left;
    const g = ctx.createRadialGradient(cx - s * 0.12, cy - s * 0.15, s * 0.05, cx, cy, s * 0.55);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.7, 'rgba(150,215,255,0.25)');
    g.addColorStop(1, 'rgba(90,170,240,0.5)');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#bff0ff';
    ctx.lineWidth = Math.max(2, s * 0.035);
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 0.46, s * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 얼음 금: 막이 깎이면 금이 보인다
    if (left < 0.99) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.2, cy - s * 0.3); ctx.lineTo(cx - s * 0.05, cy - s * 0.1); ctx.lineTo(cx - s * 0.15, cy + s * 0.1);
      ctx.moveTo(cx - s * 0.05, cy - s * 0.1); ctx.lineTo(cx + s * 0.18, cy - s * 0.02);
      ctx.stroke();
    }
    // 반짝임
    const k = (now / 900 + e.id * 0.3) % 1;
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + s * 0.25 - 2, cy - s * 0.35 + k * s * 0.1 - 2, 4, 4);
    ctx.restore();
  }

  // 얼어서 공격이 느려진 동물(§91): 발밑에 하늘색 얼음판과 머리 위 눈송이
  function drawChill(tower, cell, now) {
    const cx = (tower.col + 0.5) * cell;
    const cy = (tower.row + 0.5) * cell;
    upright(cx, cy, (px, py) => {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#bfe6ff';
      ctx.beginPath();
      ctx.ellipse(px, py + cell * 0.3, cell * 0.4, cell * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, cell * 0.035);
      const r = cell * 0.1;
      const fx = px + cell * 0.28;
      const fy = py - cell * 0.32 + Math.sin(now / 300 + tower.id) * cell * 0.03;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3 + now / 1500;
        ctx.moveTo(fx - Math.cos(a) * r, fy - Math.sin(a) * r);
        ctx.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r);
      }
      ctx.strokeStyle = '#5fb0e0';
      ctx.lineWidth = Math.max(2.5, cell * 0.06);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, cell * 0.03);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 얼음빛 실루엣 (몬스터 그림 모양 그대로 하늘색으로 칠한 것). 처음 쓸 때 만들어 둔다
  const frostCache = new Map();
  function frostTint(sprite, frame) {
    const key = `${sprite}:${frame}`;
    if (!frostCache.has(key)) {
      const src = silhouetteArt(sprite)[frame];
      const c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      const x = c.getContext('2d');
      x.drawImage(src, 0, 0);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#8fd8ff';
      x.fillRect(0, 0, c.width, c.height);
      frostCache.set(key, c);
    }
    return frostCache.get(key);
  }

  // 느려진 몬스터 주위로 도트 눈송이가 천천히 떨어진다
  function drawSnowflakes(e, cx, cy, s, unit) {
    if (reduceMotion) return;
    const now = performance.now();
    const px = Math.max(1, Math.round(unit * ART_SCALE));
    for (let i = 0; i < 3; i++) {
      const k = (now / 1100 + i / 3 + e.id * 0.137) % 1;
      const x = Math.round(cx + (i - 1) * s * 0.3 + Math.sin(k * 6 + i) * s * 0.05);
      const y = Math.round(cy - s * 0.42 + k * s * 0.8);
      ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#bff0ff';
      // 작은 십자 모양 눈송이
      ctx.fillRect(x - px, y, px * 3, px);
      ctx.fillRect(x, y - px, px, px * 3);
    }
    ctx.globalAlpha = 1;
  }

  // 기절: 머리 위(cx, headY)에서 도트 별 세 개가 납작한 원을 그리며 돈다. 앞쪽 별은 크고 진하게
  function drawStunStars(cx, headY, s, cell, now) {
    const star = iconCanvas('star');
    const base = Math.max(7, Math.round(cell * 0.32));
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < 3; i++) {
      const a = now / 260 + (i * Math.PI * 2) / 3;
      const front = (Math.sin(a) + 1) / 2;
      const size = Math.round(base * (0.75 + 0.35 * front));
      ctx.globalAlpha = 0.65 + 0.35 * front;
      ctx.drawImage(star, Math.round(cx + Math.cos(a) * s * 0.32 - size / 2), Math.round(headY + Math.sin(a) * s * 0.09 - size / 2), size, size);
    }
    ctx.globalAlpha = 1;
  }

  // 체력바는 몬스터 그림을 모두 그린 뒤에 그려서 다른 몬스터 그림에 가려지지 않게 한다
  // bar: 안 맞은 요괴와 화면 위 큰 막대로 보이는 보스는 막대를 그리지 않는다 (§129)
  function drawEnemyHp(game, e, cell, bar) {
    const p = positionAt(game.points, e.dist);
    upright(p.x * cell, p.y * cell, (px, py) => drawHpBarAt(e, enemyLook(e), px, py, cell, bar));
  }

  function drawHpBarAt(e, look, px, py, cell, bar) {
    const dpr = window.devicePixelRatio || 1;
    const unit = artUnit(look.size * enemyScale() * cell, ART_SIZE, dpr);
    const s = unit * ART_SIZE;
    const cx = Math.round(px * dpr) / dpr;
    const cy = Math.round((py - airLift(e, cell)) * dpr) / dpr;
    // 체력바: 빨간 바 (어두운 테두리와 배경)
    const w = Math.round(Math.max(cell * 0.7, s * 0.8));
    const h = Math.max(4, Math.round(cell * 0.1));
    const ratio = Math.max(0, e.hp / e.maxHp);
    const barX = Math.round(cx - w / 2);
    const barY = Math.round(cy - s * 0.62 - cell * 0.12 - h / 2);
    if (bar) {
      ctx.fillStyle = '#1a0606';
      ctx.fillRect(barX - 1, barY - 1, w + 2, h + 2);
      ctx.fillStyle = '#4a1414';
      ctx.fillRect(barX, barY, w, h);
      ctx.fillStyle = '#e8262b';
      ctx.fillRect(barX, barY, Math.round(w * ratio), h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(barX, barY, Math.round(w * ratio), Math.max(1, Math.round(h * 0.3)));
    }
    // 구미호에게 기절한 몬스터: 체력바 바로 위에서 별이 돈다 (체력바·숫자에 가리지 않게 맨 위에 그린다)
    if (e.stun > 0) drawStunStars(cx, barY - Math.max(8, cell * 0.26), s, cell, performance.now());
  }

  function collectEvents(game, now) {
    if (game.events === lastEvents) return;
    lastEvents = game.events;
    for (const ev of game.events) {
      showEvent(game, ev, now);
      if (ev.type === 'waveClear') effects.waveClear(game.map.cols / 2, game.map.rows / 2, ev.bonus, now);
      // 타워는 마지막으로 쏜 적 쪽을 바라본다
      if (ev.type === 'shot' || ev.type === 'mythicShot') {
        const side = screenSide(ev.to.x - ev.from.x, ev.to.y - ev.from.y);
        if (side) towerFacing.set(ev.towerId, side);
        const prevShot = towerShotAt.get(ev.towerId);
        towerShotGap.set(ev.towerId, prevShot === undefined ? Infinity : now - prevShot);
        towerShotAt.set(ev.towerId, now);
      }
    }
  }

  // 동물마다 다른 발사체 (맵 좌표에서 그린다)
  // 동물 발사체 도트 그림 (도토리·물방울·얼음 조각·깃털·독 방울). aim은 날아가는 쪽으로 돌리고 spin은 빙글빙글
  function drawProjectileSprite(tower, p, angle, cell) {
    const img = projectiles[tower];
    const dpr = window.devicePixelRatio || 1;
    const unit = Math.max(1, Math.round((cell * 0.36 * dpr) / PROJECTILE_SIZE)) / dpr;
    const size = unit * PROJECTILE_SIZE;
    ctx.save();
    ctx.translate(Math.round(p.x * dpr) / dpr, Math.round(p.y * dpr) / dpr);
    ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // 동물마다 다른 발사체 (맵 좌표에서 그린다)
  function drawProjectile(f, k, cell) {
    const at = (t) => ({ x: (f.from.x + (f.to.x - f.from.x) * t) * cell, y: (f.from.y + (f.to.y - f.from.y) * t) * cell });
    const p = at(k);
    const u = cell * 0.08;
    const def = PROJECTILES[f.tower];
    if (def) {
      const aim = Math.atan2(f.to.y - f.from.y, f.to.x - f.from.x);
      // 꼬리: 독수리는 금빛 줄, 코끼리는 물방울, 뱀은 독 방울, 펭귄은 서리 가루
      const trail = { eagle: '#ffd23f', elephant: 'rgba(159, 220, 255, 0.7)', snake: 'rgba(125, 255, 106, 0.55)', penguin: 'rgba(223, 246, 255, 0.7)' }[f.tower];
      if (f.tower === 'eagle') {
        const tail = at(Math.max(0, k - 0.45));
        ctx.strokeStyle = trail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      } else if (trail) {
        for (let i = 1; i <= 2; i++) {
          const q = at(Math.max(0, k - i * 0.14));
          ctx.fillStyle = trail;
          const r = Math.max(1, u * (0.9 - i * 0.25));
          ctx.fillRect(Math.round(q.x - r), Math.round(q.y - r), r * 2, r * 2);
        }
      }
      const angle = def.turn === 'aim' ? aim : def.turn === 'spin' ? k * Math.PI * 4 : 0;
      drawProjectileSprite(f.tower, p, angle, cell);
      return;
    }
    const aim = Math.atan2(f.to.y - f.from.y, f.to.x - f.from.x);
    const seed = f.seed ?? 0;
    if (f.tower === 'phoenix') {
      // 불꽃 깃털(§88): 빛나는 물방울 모양 불꽃이 불똥 꼬리를 끈다
      for (let i = 1; i <= 8; i++) {
        const q = at(Math.max(0, k - i * 0.045));
        ctx.globalAlpha = Math.max(0, 0.8 - i * 0.09);
        ctx.fillStyle = i < 4 ? '#ffd45a' : '#ff8a2a';
        ctx.beginPath();
        ctx.arc(q.x + (fxRand(seed, i) - 0.5) * u * 2, q.y + (fxRand(seed, i + 9) - 0.5) * u * 2, u * (0.9 - i * 0.07), 0, FX_TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      fxGlow(p.x, p.y, cell * 0.42, 'rgba(255, 140, 40, 0.55)');
      fxFlame(p.x, p.y, aim, cell * 0.62, cell * 0.13, ['#d8301a', '#ff8a2a', '#ffd45a', '#fff8dc']);
    } else if (f.tower === 'gumiho') {
      // 여우불(§88): 푸른 불꽃이 흔들리며 날고 뒤로 푸른 김이 남는다
      const wob = (t) => Math.sin(t * Math.PI * 3) * cell * 0.15;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 7; i++) {
        const t = Math.max(0, k - i * 0.05);
        const q = at(t);
        ctx.fillStyle = `rgba(80, 170, 255, ${0.32 - i * 0.04})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y + wob(t), u * (1.4 - i * 0.12), 0, FX_TAU);
        ctx.fill();
      }
      ctx.restore();
      fxGlow(p.x, p.y + wob(k), cell * 0.38, 'rgba(79, 195, 255, 0.55)');
      fxFlame(p.x, p.y + wob(k), aim + Math.cos(k * Math.PI * 3) * 0.4, cell * 0.48, cell * 0.12, ['#1a5fd0', '#4fc3ff', '#bff0ff', '#ffffff']);
    } else if (f.tower === 'girin') {
      // 기린 번개(§88): 옥빛 지그재그 번개, 머리에 빛
      fxBolt(at(Math.max(0, k - 0.5)), p, seed, cell, 1);
      fxGlow(p.x, p.y, cell * 0.25, 'rgba(125, 255, 176, 0.7)');
    }
  }

  // ---- 신화 공격 효과 그림 도우미 (§88) ----
  // 효과마다 고정된 seed로 뽑는 0~1 값 (그리는 동안 모양이 떨리지 않게)
  function fxRand(seed, i) {
    const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  // 가운데가 밝은 둥근 빛 (더하기 섞기)
  function fxGlow(x, y, r, color) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, FX_TAU);
    ctx.fill();
    ctx.restore();
  }

  // 머리가 둥글고 꼬리가 뾰족한 불꽃. cols는 바깥 → 안쪽 색
  function fxFlame(x, y, angle, len, wid, cols) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    cols.forEach((col, i) => {
      const s = 1 - i * 0.24;
      const w = wid * s;
      const l = len * s;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(w * 1.1, 0);
      ctx.bezierCurveTo(w * 1.1, -w * 1.2, -l * 0.35, -w * 0.55, -l, 0);
      ctx.bezierCurveTo(-l * 0.35, w * 0.55, w * 1.1, w * 1.2, w * 1.1, 0);
      ctx.fill();
    });
    ctx.restore();
  }

  // a → b 지그재그 번개 (옥빛 테두리 + 흰 심지)
  function fxBolt(a, b, seed, cell, w) {
    const n = 6;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const off = i && i < n ? (fxRand(seed, i) - 0.5) * cell * 0.4 * w : 0;
      pts.push([a.x + dx * t + nx * off, a.y + dy * t + ny * off]);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [lw, col] of [[cell * 0.2 * w, 'rgba(125, 255, 176, 0.3)'], [cell * 0.08 * w, '#7dffb0'], [cell * 0.03 * w, '#ffffff']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, lw);
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // 천마 날개 바람(§88): 끝이 가는 휘어진 바람 줄기 셋, 소용돌이, 흰 깃털
  function drawWind(f, k, cell) {
    const fx0 = f.from.x * cell;
    const fy0 = f.from.y * cell;
    const L = Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y) * cell;
    const head = L * Math.min(1, k * 2.5 + 0.15);
    const seed = f.seed ?? 0;
    ctx.save();
    ctx.translate(fx0, fy0);
    ctx.rotate(Math.atan2(f.to.y - f.from.y, f.to.x - f.from.x));
    ctx.globalAlpha = k > 0.5 ? (1 - k) / 0.5 : 1;
    const bend = cell * 0.35;
    for (const [off, wid, col] of [[-0.3, 0.16, 'rgba(170, 220, 255, 0.7)'], [0, 0.3, 'rgba(235, 248, 255, 0.95)'], [0.3, 0.16, 'rgba(170, 220, 255, 0.7)']]) {
      const o = off * cell;
      const w = wid * cell;
      const g = ctx.createLinearGradient(0, 0, head, 0);
      g.addColorStop(0, 'rgba(255, 255, 255, 0)');
      g.addColorStop(0.55, col);
      g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(head * 0.05, o);
      ctx.quadraticCurveTo(head * 0.5, o - bend, head, o * 0.3);
      ctx.quadraticCurveTo(head * 0.5, o - bend + w, head * 0.05, o + w * 0.2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = Math.max(1.5, cell * 0.04);
    for (let i = 0; i < 3; i++) {
      const cx = head * (0.3 + i * 0.24);
      ctx.beginPath();
      ctx.arc(cx, (i - 1) * cell * 0.3, cell * 0.14, Math.PI * 0.2 + k * 4, Math.PI * 1.6 + k * 4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(head * (0.2 + i * 0.2), (fxRand(seed, i) - 0.5) * cell * 0.7);
      ctx.rotate(0.6 + i + k * 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, cell * 0.11, cell * 0.04, 0, 0, FX_TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 신화 공격이 닿은 자리의 터짐 (k: 0→1)
  function drawImpact(f, k, cell) {
    const x = f.x * cell;
    const y = f.y * cell;
    const seed = f.seed ?? 0;
    const fade = 1 - k;
    const ease = 1 - (1 - k) ** 2;
    if (f.mythic === 'phoenix') {
      fxGlow(x, y, cell * (0.5 + 0.5 * ease), `rgba(255, 170, 60, ${0.8 * fade})`);
      ctx.globalAlpha = fade;
      for (const [r, col, w] of [[0.75, '#ff7a1a', 0.08], [0.5, '#ffdc78', 0.05]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = cell * w;
        ctx.beginPath();
        ctx.arc(x, y, cell * r * ease, 0, FX_TAU);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * FX_TAU + fxRand(seed, i) * 0.5;
        const d = cell * (0.3 + 0.6 * ease) * (0.7 + fxRand(seed, i + 20) * 0.5);
        ctx.fillStyle = ['#ff5a1f', '#ffb83b', '#fff1a8'][i % 3];
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, cell * 0.05 * fade + 1, 0, FX_TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 바닥에 남는 작은 불꽃 셋 (화면 위쪽으로 타오른다)
      upright(x, y, (sx, sy) => {
        ctx.globalAlpha = fade;
        for (let i = -1; i <= 1; i++) {
          const h = cell * (0.35 + 0.1 * Math.sin(k * 20 + i)) * (0.6 + 0.4 * fade);
          fxFlame(sx + i * cell * 0.3, sy + cell * 0.3, -Math.PI / 2, h, cell * 0.08, ['#e8341c', '#ffae3b', '#fff3b0']);
        }
        ctx.globalAlpha = 1;
      });
    } else if (f.mythic === 'gumiho') {
      fxGlow(x, y, cell * (0.45 + 0.4 * ease), `rgba(120, 200, 255, ${0.85 * fade})`);
      ctx.globalAlpha = fade;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * FX_TAU + fxRand(seed, i) * 0.4;
        const d = cell * (0.15 + 0.5 * ease);
        fxFlame(x + Math.cos(a) * d, y + Math.sin(a) * d, a, cell * 0.3, cell * 0.07, ['#1a5fd0', '#7fd6ff', '#ffffff']);
      }
      ctx.globalAlpha = 1;
    } else if (f.mythic === 'girin') {
      fxGlow(x, y, cell * (0.35 + 0.3 * ease), `rgba(150, 255, 190, ${0.85 * fade})`);
      ctx.globalAlpha = fade;
      for (let i = 0; i < 4; i++) {
        const a = fxRand(seed, i + 5) * FX_TAU;
        const r = cell * (0.25 + 0.3 * ease);
        fxBolt({ x, y }, { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }, seed + i * 7, cell, 0.45);
      }
      ctx.globalAlpha = 1;
    } else if (f.mythic === 'cheonma') {
      // 바람 끝: 흰 바람 물결이 앞으로 퍼진다
      const ang = Math.atan2(f.y - f.from.y, f.x - f.from.x);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, cell * 0.05);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x, y, cell * (0.2 + i * 0.16 + 0.3 * ease), ang - 1.1, ang + 1.1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // 필살기(§129): 땅이 그 신수 색으로 어두워진다
  function drawSkillDim(now) {
    const c = effects.casting(now);
    if (!c) return;
    const age = now - c.t;
    const a = Math.min(1, age / 200, (c.life - age) / 400);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `rgba(${SKILL_DIM[c.mythic]}, ${0.5 * a})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // 불꽃 비의 불덩이(drop)와 여우불 잔치의 여우불(fox): 날아와 터지고, 그 자리에서 잠깐 타오른다
  function drawSkillFire(f, age, cell) {
    const x = f.x * cell;
    const y = f.y * cell;
    const fox = f.kind === 'fox';
    const cols = fox ? ['#1a5fd0', '#4fc3ff', '#d8f6ff'] : ['#d8301a', '#ff8a2a', '#ffd45a'];
    if (age < DROP_MS) {
      const k = age / DROP_MS;
      if (fox) {
        const px = f.from.x * cell + (x - f.from.x * cell) * k;
        const py = f.from.y * cell + (y - f.from.y * cell) * k - Math.sin(k * Math.PI) * cell * 1.6;
        fxGlow(px, py, cell * 0.8, 'rgba(90, 190, 255, 0.7)');
        fxFlame(px, py, Math.atan2(y - f.from.y * cell, x - f.from.x * cell), cell * 1.1, cell * 0.24, [...cols, '#ffffff']);
      } else {
        const px = x + (1 - k) * cell * 2.2;
        const py = y - (1 - k) * cell * 6;
        fxGlow(px, py, cell * 1.1, 'rgba(255, 130, 30, 0.75)');
        fxFlame(px, py, Math.PI * 0.61, cell * 1.9, cell * 0.36, ['#c8260f', '#ff7a1a', '#ffd45a', '#fffbe6']);
      }
      return;
    }
    const k = (age - DROP_MS) / 450;
    if (k < 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.5, 1.5);
      ctx.translate(-x, -y);
      drawImpact({ mythic: fox ? 'gumiho' : 'phoenix', x: f.x, y: f.y, seed: f.seed }, k, cell);
      ctx.restore();
    }
    const b = Math.max(0, 1 - (age - DROP_MS) / (f.life - DROP_MS));
    fxGlow(x, y, cell * 0.8, fox ? `rgba(60, 150, 255, ${0.55 * b})` : `rgba(255, 90, 20, ${0.55 * b})`);
    for (let i = 0; i < 3; i++) {
      const len = cell * (0.55 + 0.15 * Math.sin(age / 60 + i * 2)) * b;
      fxFlame(x + (i - 1) * cell * 0.24, y + cell * 0.12, Math.PI / 2 + Math.sin(age / 90 + i) * 0.25, len, cell * 0.13 * b, cols);
    }
  }

  // 회오리 바람: 길을 거슬러 올라가는 회오리. 위로 갈수록 넓은 고리들이 빙글빙글
  function drawWhirl(f, k, cell, now) {
    const at = k * (f.path.length - 1);
    const i = Math.min(f.path.length - 1, Math.floor(at));
    const a = f.path[i];
    const b = f.path[Math.min(f.path.length - 1, i + 1)];
    const x = (a.x + (b.x - a.x) * (at - i)) * cell;
    const y = (a.y + (b.y - a.y) * (at - i)) * cell + cell * 0.35;
    const fade = Math.min(1, k / 0.12, (1 - k) / 0.15);
    ctx.globalAlpha = fade;
    fxGlow(x, y - cell * 0.8, cell * 1.5, 'rgba(170, 130, 255, 0.45)');
    ctx.lineCap = 'round';
    for (let r = 0; r < 9; r++) {
      const h = r / 8;
      const w = cell * (0.16 + 0.75 * h);
      const cx = x + Math.sin(now / 110 + r * 0.7) * cell * 0.1;
      const cy = y - h * cell * 1.9;
      const spin = now / 70 + r * 0.9;
      for (const [lw, col, from, to] of [[0.17, 'rgba(110, 80, 190, 0.55)', 0, 5], [0.1, '#e9dcff', 0.4, 2.6], [0.05, '#ffffff', 3.4, 4.8]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1.5, cell * lw);
        ctx.beginPath();
        ctx.ellipse(cx, cy, w, w * 0.32, 0, spin + from, spin + to);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
  }

  // 벼락 소나기: 하늘에서 요괴에게 꽂히는 굵은 벼락
  function drawThunder(f, k, cell) {
    const to = { x: f.x * cell, y: f.y * cell };
    const top = { x: to.x + (fxRand(f.seed, 3) - 0.5) * cell * 3, y: -board.y - cell };
    ctx.globalAlpha = 1 - k * k;
    fxGlow(to.x, to.y, cell * 1.4, 'rgba(150, 255, 190, 0.8)');
    fxBolt(top, to, f.seed, cell, 2.6);
    const mid = { x: top.x + (to.x - top.x) * 0.55, y: top.y + (to.y - top.y) * 0.55 };
    fxBolt(mid, { x: mid.x + (fxRand(f.seed, 9) - 0.5) * cell * 4, y: mid.y + cell * 1.4 }, f.seed + 5, cell, 1.1);
    ctx.globalAlpha = 1;
  }

  // 해태 땅울림(§88 B안): 적 발밑이 갈라지고 바위 가시가 솟았다가 가라앉는다. 가시는 화면 위쪽을 향한다
  function drawSpike(f, k, cell) {
    const seed = f.seed ?? 0;
    upright(f.x * cell, f.y * cell, (sx, sy) => {
      const by = sy + cell * 0.28;
      const rise = k < 0.15 ? k / 0.15 : k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1;
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      // 그림자와 갈라진 금
      ctx.fillStyle = 'rgba(60, 35, 15, 0.4)';
      ctx.beginPath();
      ctx.ellipse(sx, by, cell * 0.42, cell * 0.13, 0, 0, FX_TAU);
      ctx.fill();
      ctx.strokeStyle = '#3a2414';
      ctx.lineWidth = Math.max(1.5, cell * 0.04);
      ctx.lineJoin = 'round';
      for (let j = 0; j < 4; j++) {
        let a = fxRand(seed, j) * FX_TAU;
        let px = sx;
        let py = by;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let s = 0; s < 3; s++) {
          a += (fxRand(seed, j * 5 + s + 10) - 0.5) * 0.9;
          px += Math.cos(a) * cell * 0.17;
          py += Math.sin(a) * cell * 0.07;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // 바위 가시 셋 (왼쪽·오른쪽 크게, 가운데 앞에 작게)
      for (const [ox, h, w] of [[-0.3, 0.62, 0.15], [0.3, 0.54, 0.14], [0.03, 0.36, 0.12]]) {
        const bx = sx + ox * cell;
        const hh = h * cell * rise;
        const ww = w * cell;
        const yy = by + (ox === 0.03 ? cell * 0.06 : 0);
        ctx.fillStyle = '#7a5a3c';
        ctx.strokeStyle = '#2e1e10';
        ctx.lineWidth = Math.max(1.5, cell * 0.035);
        ctx.beginPath();
        ctx.moveTo(bx - ww, yy);
        ctx.lineTo(bx - ww * 0.25, yy - hh);
        ctx.lineTo(bx + ww * 0.15, yy - hh * 0.85);
        ctx.lineTo(bx + ww, yy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a8835a';
        ctx.beginPath();
        ctx.moveTo(bx - ww, yy);
        ctx.lineTo(bx - ww * 0.25, yy - hh);
        ctx.lineTo(bx - ww * 0.05, yy);
        ctx.closePath();
        ctx.fill();
      }
      // 튀어 오르는 돌 부스러기와 흙먼지
      const t = k * 0.8;
      for (let i = 0; i < 6; i++) {
        const vx = (fxRand(seed, i + 30) - 0.5) * 2.2;
        const vy = -2.4 - fxRand(seed, i + 40) * 1.6;
        const rx = sx + vx * t * cell;
        const ry = by - cell * 0.2 + (vy * t + 6 * t * t) * cell;
        const r = cell * (0.04 + fxRand(seed, i + 50) * 0.04);
        ctx.fillStyle = '#8a6a48';
        ctx.fillRect(Math.round(rx - r), Math.round(ry - r), Math.ceil(r * 2), Math.ceil(r * 2));
      }
      ctx.fillStyle = `rgba(225, 200, 160, ${0.55 * (1 - k)})`;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(sx + (i - 1) * cell * 0.25 * (1 + k), by - cell * 0.05, cell * (0.12 + 0.12 * k), 0, FX_TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  }

  // 블랙홀에 빨려 드는 몬스터: 블랙홀 주위를 돌며 비틀리고 작아지다 사라진다 (k: 0→1)
  function drawSucked(f, k, cell) {
    const look = ENEMY_LOOK[f.enemy];
    if (!look) return;
    const img = enemyArt(look.sprite)[0];
    const dpr = window.devicePixelRatio || 1;
    const s = artUnit(look.size * enemyScale() * cell, ART_SIZE, dpr) * ART_SIZE;
    const orbit = Math.sin(k * Math.PI) * cell * 0.3;
    const ang = f.spin * k * Math.PI * 3;
    const shrink = Math.max(0.02, 1 - k * k);
    upright(f.x * cell, f.y * cell, (sx, sy) => {
      ctx.save();
      ctx.translate(sx + Math.cos(ang) * orbit, sy + Math.sin(ang) * orbit * 0.6);
      ctx.rotate(f.spin * k * Math.PI * 4);
      ctx.scale(shrink * (1 + 0.3 * k), shrink * (1 - 0.4 * k));
      ctx.globalAlpha = 1 - k * k * k;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, -s / 2, -s / 2, s, s);
      ctx.restore();
    });
  }

  // 피해 숫자(§129): 작은 피해는 작고 하얗게, 1,000이 넘거나 급소면 주황, 필살기는 크고 노랗게, 독만이면 초록
  // placed: 이번 화면에 이미 놓은 숫자 자리. 겹치면 위로 비키고, 그래도 겹치는 작은 숫자는 그리지 않는다
  function drawDamage(f, k, cell, placed) {
    const heavy = f.sum >= 1000 || f.crit;
    const size = cell * (f.skill ? 0.52 : heavy ? 0.42 : f.sum >= 300 ? 0.34 : 0.27) * (k < 0.12 ? 0.6 + (k / 0.12) * 0.4 : 1);
    const rise = cell * (f.skill ? 0.5 : 0.2) * (1 - (1 - k) ** 2);
    upright(f.x * cell, f.y * cell, (sx, sy) => {
      ctx.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
      ctx.font = `${Math.round(size)}px Jua, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size * 0.24);
      ctx.strokeStyle = f.skill ? '#7a0f00' : f.poison ? '#0e2a10' : '#2a1608';
      ctx.fillStyle = f.skill ? '#ffe14a' : f.poison ? '#8dff7a' : heavy ? '#ffb02e' : '#ffffff';
      // 화면 옆·위로 잘리지 않게 안쪽으로 당긴다
      const half = ctx.measureText(f.text).width / 2 + 5;
      const x = Math.min(Math.max(sx, half - board.x), width - board.x - half);
      let y = Math.max(sy - cell * 0.62 - rise, size * 0.6 - board.y);
      const hits = () => placed.find((r) => Math.abs(r.x - x) < r.half + half - 6 && Math.abs(r.y - y) < (r.size + size) * 0.46);
      for (let i = 0; i < (f.skill ? 5 : 1); i++) {
        const r = hits();
        if (r) y = r.y - (r.size + size) * 0.47;
      }
      if (hits() && !f.skill) { ctx.globalAlpha = 1; return; }
      placed.push({ x, y, half, size });
      ctx.strokeText(f.text, x, y);
      ctx.fillText(f.text, x, y);
    });
  }

  // 화면 기준으로 똑바로 쓰는 떠오르는 글자 (보상 숫자, 성장 문구)
  function floatingText(f, k, cell, placed) {
    const big = f.kind === 'text' && f.big;
    const size = f.kind === 'coin' ? cell * 0.38 : cell * (big ? 0.8 : 0.52);
    const pop = f.kind === 'text' && k < 0.12 ? 0.6 + (k / 0.12) * 0.4 : 1;
    const rise = cell * (f.kind === 'coin' ? 0.8 : 1.0) * (1 - (1 - k) ** 2);
    upright(f.x * cell, f.y * cell, (sx, sy) => {
      ctx.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
      ctx.font = `900 ${Math.round(size * pop)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, size * 0.16);
      ctx.strokeStyle = f.exp ? '#0b2a40' : f.warn ? '#3a0000' : big ? '#5a0d00' : '#2a1c00';
      // 보상(+골드)은 주황빛 금색, 문구는 금색. 이모지는 도트 아이콘으로 그린다
      ctx.fillStyle = f.exp ? '#bff0ff' : f.kind === 'coin' ? '#ffb020' : f.stun ? '#ff8fd0' : f.warn ? '#ff5a3c' : big ? '#ffe066' : '#ffd23f';
      // dy: 화면 아래쪽으로 몇 칸 내려 그릴지(세로 화면에서 맵이 돌아가도 늘 글자 아래 줄)
      const y = sy - cell * 0.35 - rise + (f.dy ?? 0) * cell;
      // 화면 옆으로 잘리지 않게 안쪽으로 당긴다
      const half = ctx.measureText(f.text).width / 2;
      const x = Math.max(half + 6 - board.x, Math.min(sx, width - board.x - half - 6));
      fillRichText(ctx, f.text, x, y, Math.round(size * pop));
      placed.push({ x, y, half, size });
    });
  }

  function drawEffects(cell, now) {
    const numbers = [];
    const placed = []; // 이미 놓은 글자·숫자 자리
    for (const f of effects.active(now)) {
      if (f.kind === 'damage') { numbers.push(f); continue; }
      const age = now - f.t;
      const k = age / f.life;
      ctx.globalAlpha = 1;
      if (f.kind === 'projectile') {
        // 별 3개 신수: 날아가는 머리에 금빛 후광을 더한다
        if (f.big) {
          const hx = (f.from.x + (f.to.x - f.from.x) * k) * cell;
          const hy = (f.from.y + (f.to.y - f.from.y) * k) * cell;
          fxGlow(hx, hy, cell * 0.6, 'rgba(255, 215, 90, 0.5)');
        }
        drawProjectile(f, k, cell);
      } else if (f.kind === 'suck') {
        drawSucked(f, k, cell);
      } else if (f.kind === 'beam') {
        drawWind(f, k, cell);
        if (f.big) drawWind({ ...f, seed: (f.seed ?? 0) + 1, from: { x: f.from.x + 0.02, y: f.from.y - 0.25 } }, Math.min(1, k * 1.1), cell);
      } else if (f.kind === 'impact' || f.kind === 'spike') {
        // 별 3개 신수(§89): 맞은 자리 효과를 1.35배로 크게
        const sc = f.big ? 1.35 : 1;
        ctx.save();
        if (sc !== 1) {
          ctx.translate(f.x * cell, f.y * cell);
          ctx.scale(sc, sc);
          ctx.translate(-f.x * cell, -f.y * cell);
        }
        if (f.kind === 'impact') drawImpact(f, k, cell);
        else drawSpike(f, k, cell);
        ctx.restore();
      } else if (f.kind === 'drop' || f.kind === 'fox') {
        drawSkillFire(f, age, cell);
      } else if (f.kind === 'whirl') {
        drawWhirl(f, k, cell, now);
      } else if (f.kind === 'thunder') {
        drawThunder(f, k, cell);
      } else if (f.kind === 'shock') {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.color ?? '#f3e3bf';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(f.x * cell, f.y * cell, cell * (0.2 + 0.9 * k), 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'ring') {
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = f.big ? 5 : 3;
        ctx.beginPath();
        ctx.arc(f.x * cell, f.y * cell, cell * (0.2 + (f.reach ?? (f.big ? 1.5 : 0.6)) * k), 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'particle') {
        // 파편은 화면 아래로 떨어져야 하므로 화면 좌표에서 움직인다
        const a = age / 1000;
        upright(f.x * cell, f.y * cell, (sx, sy) => {
          const size = Math.max(2, f.size * cell);
          ctx.globalAlpha = 1 - k * k;
          ctx.fillStyle = f.color;
          ctx.fillRect(
            Math.round(sx + f.vx * a * cell - size / 2),
            Math.round(sy + (f.vy * a + 5 * a * a) * cell - size / 2),
            size,
            size,
          );
        });
      } else {
        floatingText(f, k, cell, placed);
      }
    }
    // 피해 숫자는 맨 위에, 필살기와 큰 숫자부터 자리를 잡는다
    numbers.sort((p, q) => !!q.skill - !!p.skill || q.sum - p.sum || p.enemyId - q.enemyId);
    for (const f of numbers) drawDamage(f, (now - f.t) / f.life, cell, placed);
    ctx.globalAlpha = 1;
  }

  // 적이 집에 도착하면 화면 가장자리가 붉게 번쩍인다 (화면 좌표)
  function drawLeakFlash(now) {
    const k = effects.flash(now);
    if (!k) return;
    const glow = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.25, width / 2, height / 2, Math.max(width, height) * 0.7);
    glow.addColorStop(0, 'rgba(255, 0, 0, 0)');
    glow.addColorStop(1, `rgba(220, 20, 20, ${0.55 * k})`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // 소환과 합성 연출 (main.js에서 부른다)
  function celebrate(kind, tower, first = false) {
    const now = performance.now();
    const x = tower.col + 0.5;
    const y = tower.row + 0.5;
    if (kind === 'summon') effects.summon(x, y, now);
    else if (kind === 'mythic') effects.fromEvent({ type: 'mythic', mythic: tower.type, x, y, quiet: first }, now) /* first: 첫 전투는 먹이기를 따로 배운다(§132) */;
    else effects.merge(x, y, tower.level, now, towerName(tower.type), first);
  }

  // 게임 걸음 밖에서 생긴 이벤트(신수 먹이기 등)의 연출을 바로 띄운다
  // 맵 가운데에 짧은 안내 글
  function note(game, text) {
    effects.note(game.map.cols / 2, game.map.rows / 2, text, performance.now());
  }

  // 필살기가 휩쓸 길: 입구에서 가장 앞선 요괴 조금 앞까지 26점
  function skillRoad(game) {
    const far = Math.min(game.length, Math.max(8, ...game.enemies.map((e) => e.dist)) + 1.5);
    return Array.from({ length: 26 }, (_, i) => positionAt(game.points, ((i + 0.5) / 26) * far));
  }

  function showEvent(game, ev, now) {
    if (ev.type !== 'skill') { effects.fromEvent(ev, now, { x: game.map.cols / 2, y: game.map.rows / 2 }); return; }
    effects.skill(ev, skillRoad(game), now);
    if (SKILLS[ev.mythic].haste) note(game, t('fx.haste', { pct: Math.round(SKILLS[ev.mythic].haste * 100) }));
  }

  function celebrateEvents(game, events) {
    for (const ev of events) showEvent(game, ev, performance.now());
  }

  // 특성을 고른 순간: 그 종류 동물 모두 반짝이고 맵 가운데에 특성 이름이 뜬다
  function traitPicked(game, type) {
    const key = game.traits[type];
    if (!key) return;
    const spots = game.towers.filter((t) => !t.mythic && t.type === type).map((t) => ({ x: t.col + 0.5, y: t.row + 0.5 }));
    effects.traitPicked(spots, `${TRAITS[type][key].icon} ${traitName(type, key)}!`, { x: game.map.cols / 2, y: game.map.rows / 2 }, performance.now());
  }

  // 운 시험 결과: 나온 동물 자리(꽝이면 맵 가운데)에 연출
  function luck(game, res) {
    const now = performance.now();
    const center = { x: game.map.cols / 2, y: game.map.rows / 2 };
    const at = res.tower ? { x: res.tower.col + 0.5, y: res.tower.row + 0.5 } : center;
    const word = t(res.result === 'awaken' ? 'luck.jackpot' : res.result === 'adult' ? 'luck.good' : 'luck.miss');
    const sub = res.tower ? `${stageName(res.tower.level)} ${towerName(res.tower.type)}` : '';
    effects.luck(res.result, at.x, at.y, word, center, now, sub);
  }

  function draw(game, view) {
    const { cols, rows } = game.map;
    if (cols !== dims.cols || rows !== dims.rows) resize(game.map);
    minhwaMap = game.map.theme === 'minhwa';
    const dpr = window.devicePixelRatio || 1;
    const cell = rotated ? board.height / cols : board.width / cols;
    boardH = rows * cell;
    const now = performance.now();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    // 보스 처치, 각성 때 화면이 흔들린다 (동작 줄이기 설정이면 흔들지 않는다)
    const shake = reduceMotion ? 0 : effects.shake(now);
    shakeX = shake ? Math.sin(now * 0.09) * shake * cell * 0.18 : 0;
    shakeY = shake ? Math.cos(now * 0.113) * shake * cell * 0.18 : 0;
    ctx.translate(board.x + shakeX, board.y + shakeY);
    drawMargins(game.map, cell, now);
    if (rotated) {
      ctx.translate(boardH, 0);
      ctx.rotate(Math.PI / 2);
    }
    drawBoard(game, cell, now);
    const sky = skyTint(game.waveNumber);
    drawAmbientLow(game.map, cell, now);
    drawLighting(sky);
    if (game.drought?.until > game.time) drawDrought(cell, game.map);
    drawZones(game, cell, now);
    drawSkillDim(now);
    for (const t of game.towers) {
      if (view.mergeTargets?.has(t.id)) drawMergeHint(t, cell, now, t.id === view.snapTargetId);
      if (view.feedTargets?.has(t.id)) drawMergeHint(t, cell, now, t.id === view.feed?.id);
      // 끌고 있는 타워는 원래 자리에 흐리게 남긴다
      ctx.globalAlpha = view.drag?.towerId === t.id ? 0.35 : 1;
      drawTower(t, cell, t.id === view.selectedTowerId, game.map.theme, t.stunUntil > game.time, towerTrait(game, t));
      if (t.chillUntil > game.time) drawChill(t, cell, now);
      ctx.globalAlpha = 1;
    }
    // 신수 별·경험치 막대(§89). 먹일 신수 위에는 얻을 경험치를 미리 보여 준다
    for (const t of game.towers) if (t.mythic) drawMythicStars(t, cell, now, view.feed?.id === t.id ? view.feed : null);
    for (const e of game.enemies) drawEnemy(game, e, cell);
    drawAmbientHigh(game.map, cell, now, sky);
    const boss = mainBoss(game);
    for (const e of game.enemies) drawEnemyHp(game, e, cell, e !== boss && e.hp < e.maxHp);
    collectEvents(game, now);
    drawEffects(cell, now);
    // 끄는 타워는 손가락 위치(화면 좌표)를 그대로 따라간다
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawLeakFlash(now);
    if (view.drag) {
      const t = game.towers.find((x) => x.id === view.drag.towerId);
      if (t) drawDragged(t, view.drag.x, view.drag.y, cell);
    }
  }

  resize();
  // 캔버스 안에서 실제 맵이 차지하는 자리(CSS 픽셀). 터치 좌표를 맵 칸으로 바꿀 때 쓴다
  const boardRect = () => ({ ...board });
  const setDisc = (id) => { discStyle = id; };
  return { draw, resize, celebrate, celebrateEvents, note, traitPicked, luck, boardRect, setDisc };
}
