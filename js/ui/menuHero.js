// 첫 화면 무대 그림(§93 무대형 로비): 한지 하늘에 붉은 해와 먹 번진 먼 산, 언덕 위 돌 받침에
// 대표 신수가 크게 서고 나머지 신수 넷이 양옆을 지킨다. 받침 앞에서 아기 동물 둘이 통통 뛴다.
// 캔버스는 무대 칸(#lobby-stage) 크기를 그대로 따른다. 메뉴가 보일 때만 움직인다(start/stop).
// 움직임 줄이기 설정이면 한 장만 그린다.
import { bakeMythics, bakeAnimals, isSmooth } from './pixel.js';
import { MYTHICS } from '../data/mythics.js';
import { stageLineup } from './lobby.js';
import { scale2x, crispSize } from './scale2x.js';

const BABIES = ['squirrel', 'penguin'];

// 무대 신수는 크게 보이므로 Scale2x를 두 번 해서 계단을 다듬은 그림을 쓴다(§94). 한 번 만들면 다시 쓴다
const smooth = {};
function hdMythic(id) {
  if (smooth[id]) return smooth[id];
  const src = bakeMythics()[id];
  const img = src.getContext('2d').getImageData(0, 0, src.width, src.height);
  const big = scale2x(scale2x({ data: img.data, w: src.width, h: src.height }));
  const c = document.createElement('canvas');
  c.width = big.w; c.height = big.h;
  c.getContext('2d').putImageData(new ImageData(big.data, big.w, big.h), 0, 0);
  c.art = src.width;
  return (smooth[id] = c);
}

function grain(seed = 7) {
  const out = [];
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) out.push({ x: r(), y: r(), w: 1 + r() * 2, a: 0.05 + r() * 0.07 });
  return out;
}

// 무대 칸 크기에서 신수 자리 계산 (받침 위 대표 + 뒤 둘 + 앞 둘)
export function stageSpots(W, H) {
  const lead = Math.round(Math.min(W * 0.56, H * 0.46));
  const ped = H - Math.max(34, H * 0.08); // 받침돌 가운데 높이 (아래에 이름표 자리)
  const side = Math.round(lead * 0.52);
  // 낮은 무대에서는 뒤 둘을 안쪽으로 당겨 옆 아이콘과 덜 겹치게 한다(§100)
  const back = H < 420 ? 0.28 : 0.2;
  return {
    lead, ped,
    spots: [
      // 대표 신수는 무대 기준 크기의 85% (§95: 너무 커 보여 15% 줄임). 받침·옆 신수는 기준 크기를 따른다
      { x: W * 0.5, foot: ped + lead * 0.06, s: Math.round(lead * 0.85) },
      { x: W * back, foot: ped - lead * 0.3, s: side },
      { x: W * (1 - back), foot: ped - lead * 0.3, s: side },
      { x: W * 0.13, foot: ped + lead * 0.1, s: side * 0.95 },
      { x: W * 0.87, foot: ped + lead * 0.1, s: side * 0.95 },
    ],
  };
}

export function createMenuHero(canvas, reduceMotion = false) {
  const ctx = canvas.getContext('2d');
  const paper = grain();
  let raf = 0;
  let dpr = 1;
  let W = 0;
  let H = 0;
  let lead = 'cheonma';

  function size() {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  function ridge(y0, amp, f, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) ctx.lineTo(x, y0 - Math.abs(Math.sin(x / f + y0)) * amp);
    ctx.lineTo(W, H);
    ctx.fill();
  }

  function hill(y0, amp, color, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y0 + Math.sin(x / 90 + phase) * amp);
    ctx.lineTo(W, H);
    ctx.fill();
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const { lead: big, ped, spots } = stageSpots(W, H);
    // 한지 결
    for (const g of paper) {
      ctx.fillStyle = `rgba(120,90,50,${g.a})`;
      ctx.fillRect(g.x * W, g.y * H * 0.6, g.w * 2, g.w);
    }
    // 붉은 해와 먹 번진 먼 산
    ctx.fillStyle = 'rgba(184,50,42,0.82)';
    ctx.beginPath(); ctx.arc(W * 0.62, ped - big * 1.05, Math.min(W, H) * 0.08, 0, Math.PI * 2); ctx.fill();
    ridge(ped - big * 0.55, big * 0.6, 80, 'rgba(42,36,32,0.10)');
    ridge(ped - big * 0.3, big * 0.42, 60, 'rgba(42,36,32,0.15)');
    hill(ped - big * 0.18, 8, 'rgba(120,150,85,0.55)', 0.4);
    hill(ped + big * 0.02, 6, 'rgba(96,128,68,0.7)', 2.1);

    const animals = bakeAnimals();
    const line = stageLineup(lead);
    // 대표 신수 뒤 후광
    const lx = spots[0].x;
    const ly = ped - big * 0.45;
    const glow = ctx.createRadialGradient(lx, ly, 6, lx, ly, big * 0.85);
    const pulse = reduceMotion ? 0.55 : 0.5 + Math.sin(now / 700) * 0.12;
    glow.addColorStop(0, `rgba(255,240,190,${pulse})`);
    glow.addColorStop(0.5, `${MYTHICS[lead].color}33`);
    glow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - big, ly - big, big * 2, big * 2);
    // 뒤 → 앞 순서: 뒤 둘, 받침돌, 대표, 앞 둘
    const drawMythic = (id, sp, i) => {
      const bob = reduceMotion ? 0 : Math.sin(now / 520 + i * 1.3) * (i === 0 ? 4 : 3);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.foot - 2, sp.s * 0.32, sp.s * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
      // 화면 점 좌표에서 그려 칸 크기를 고르게 한다(원본 한 칸 = 정수 개 화면 점)
      const art = hdMythic(id);
      const dev = crispSize(sp.s, dpr, art.art);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(art, Math.round(sp.x * dpr - dev / 2), Math.round((sp.foot + bob) * dpr - dev), dev, dev);
      ctx.restore();
    };
    // 뒤 둘: 무대가 낮아도(주소창이 있는 휴대폰) 신수 다섯이 늘 다 보이게 한다(§100)
    drawMythic(line[1], spots[1], 1);
    drawMythic(line[2], spots[2], 2);
    // 돌 받침: 먹 테두리 두른 납작한 원판
    const pw = big * 0.62;
    const ph = Math.max(12, big * 0.13);
    ctx.fillStyle = '#3d362c';
    ctx.beginPath(); ctx.ellipse(lx, ped + ph * 0.45, pw, ph, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a6f5f';
    ctx.strokeStyle = '#2a2420';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(lx, ped, pw, ph, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a3967f';
    ctx.beginPath(); ctx.ellipse(lx, ped - ph * 0.12, pw * 0.8, ph * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    drawMythic(line[0], { ...spots[0], foot: ped + ph * 0.1 }, 0);
    drawMythic(line[3], spots[3], 3);
    drawMythic(line[4], spots[4], 4);
    // 받침 앞 아기 동물: 차례로 통통 뛴다
    BABIES.forEach((id, i) => {
      const s = Math.round(big * 0.2);
      const x = lx + (i ? 1 : -1) * pw * 0.95;
      const phase = ((now / 1600 + i * 0.5) % 1);
      const hop = reduceMotion || phase > 0.25 ? 0 : Math.sin((phase / 0.25) * Math.PI) * 8;
      const foot = ped + ph * 1.1;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, foot - 1, s * 0.3 * (1 - hop / 30), s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.imageSmoothingEnabled = isSmooth(animals[id][0]);
      ctx.drawImage(animals[id][0], Math.round(x - s / 2), Math.round(foot - s - hop), s, s);
      ctx.imageSmoothingEnabled = false;
    });
  }

  function loop(now) {
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  const onResize = () => { if (!raf && !reduceMotion) return; size(); draw(performance.now()); };
  window.addEventListener('resize', onResize);

  return {
    start() {
      if (raf) return;
      size();
      if (reduceMotion) { draw(0); return; }
      raf = requestAnimationFrame(loop);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    // 대표 신수 바꾸기: 바로 다시 그린다
    setLead(id) {
      lead = id;
      if (W) draw(reduceMotion ? 0 : performance.now());
    },
  };
}

// 프로필 동그라미·신수 고르기 칸: 신수 한 마리를 작은 캔버스에 그린다
export function paintMythic(canvas, id) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bakeMythics()[id], 0, 0, canvas.width, canvas.height);
}
