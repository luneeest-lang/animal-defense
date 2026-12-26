// 데미지 숫자(§141): 마른 붓으로 휘갈긴 듯한 숫자. 크게 나타나 쾅 내려앉고, 큰 피해는 뒤에 먹 획이 그어진다.
// 붉은 숫자는 치명타뿐이다
export const DAMAGE_FONT = 'Damage Brush';
const LINE = '#17110d';
// size: 칸 크기에 대한 글자 크기, fill: 위·아래 색, stroke: 뒤에 그어지는 붓 획의 높이(없으면 획 없음)
export const DAMAGE_LOOK = {
  skill: { size: 0.86, fill: ['#fffbd8', '#ffc21f'], big: true, stroke: 1.18, fleck: '#f0a81c' },
  crit: { size: 0.73, fill: ['#ffe2c8', '#ff3d1f'], big: true, stroke: 1.18 },
  critSmall: { size: 0.5, fill: ['#ffe2c8', '#ff3d1f'] }, // 약한 치명타는 붉게만, 획 없이
  heavy: { size: 0.61, fill: ['#fff0a8', '#ff9d1e'], big: true, stroke: 0.92 },
  mid: { size: 0.44, fill: ['#fff3cf', '#ffd267'] },
  small: { size: 0.34, fill: ['#ffffff', '#f1e6cf'] },
  poison: { size: 0.36, fill: ['#eaffd4', '#86dd4e'] },
};
const MAX_STROKES = 3; // 붓 획은 화면에 셋까지

export function damageTier(f) {
  if (f.skill) return 'skill';
  if (f.crit) return f.sum >= 300 ? 'crit' : 'critSmall';
  if (f.poison) return 'poison';
  return f.sum >= 1000 ? 'heavy' : f.sum >= 300 ? 'mid' : 'small';
}

// 맞은 지 a ms일 때의 크기: 크게 나타나 0.88까지 눌렸다가 1로 돌아온다
export function popScale(a, big) {
  const from = big ? 1.7 : 1.35;
  if (a < 110) return from + (0.88 - from) * (Math.max(0, a) / 110) ** 1.6;
  return a < 200 ? 0.88 + 0.12 * ((a - 110) / 90) : 1;
}

const gapOf = (r, size) => (r.size + size) * 0.5;
export const isFree = (x, y, half, size, placed) =>
  !placed.some((r) => Math.abs(r.x - x) < r.half + half - 6 && Math.abs(r.y - y) < gapOf(r, size) - 0.01);

// 다른 숫자와 겹치지 않는 가장 가까운 높이. reach 안에 빈 곳이 없으면 null
export function pickSpot(x, y, half, size, placed, { top, bottom, reach = Infinity }) {
  const ways = [y, ...placed.flatMap((r) => [r.y - gapOf(r, size), r.y + gapOf(r, size)])]
    .filter((v) => v >= top + size * 0.6 && v <= bottom - size * 0.6 && Math.abs(v - y) <= reach)
    .sort((a, b) => Math.abs(a - y) - Math.abs(b - y) || a - b);
  return ways.find((v) => isFree(x, v, half, size, placed)) ?? null;
}

// 가까이에 다른 숫자가 있으면 덜 크게 튄다(커지는 동안 옆 숫자를 가리지 않게). 거리는 칸
export const isTight = (f, all) => all.some((g) => g !== f && Math.abs(g.x - f.x) < 3 && Math.abs(g.y - f.y) < 1.6);

// 필살기로 여럿이 한꺼번에 맞으면 숫자를 조금씩 줄인다
export const crowdScale = (n) => Math.max(0.58, 1 - Math.max(0, n - 2) * 0.07);

const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

// 마른 붓 획: 왼쪽에서 오른쪽으로 그어지고 끝이 갈라진다
function brushStroke(ctx, look, half, size, a, seed) {
  const g = Math.min(1, a / 110);
  const n = 17;
  const h = size * look.stroke;
  const w = half * 2.35;
  ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const q = i / (n - 1) - 0.5;
    const l = -w * (0.5 + rnd(seed + i) * 0.1) + Math.abs(q) * w * 0.12;
    const end = l + w * g * (0.86 + rnd(seed + i * 3) * 0.32);
    const y = q * h + rnd(seed + i * 5) * 2;
    ctx.strokeStyle = look.fleck && i % 5 === 2 ? look.fleck : LINE;
    ctx.lineWidth = (h / n) * (0.75 + rnd(seed + i * 7) * 0.75);
    ctx.beginPath();
    ctx.moveTo(l, y);
    ctx.quadraticCurveTo(0, y - size * 0.1, l + (end - l) * 0.74, y);
    ctx.stroke();
    if (rnd(seed + i * 11) > 0.35) {
      ctx.lineWidth *= 0.5;
      ctx.beginPath();
      ctx.moveTo(l + (end - l) * 0.78, y);
      ctx.lineTo(end, y + size * 0.03);
      ctx.stroke();
    }
  }
  // 획 끝에서 튀는 먹 방울
  for (let i = 0; i < 12; i++) {
    const r = size * (0.02 + 0.06 * rnd(seed + i * 19));
    ctx.fillStyle = look.fleck && i % 3 === 0 ? look.fleck : LINE;
    ctx.fillRect(w * (0.3 + rnd(seed + i * 17) * 0.34) * g, (rnd(seed + i * 23) - 0.5) * h * 1.7, r * 1.8, r);
  }
}

// f: 피해 숫자, k: 지난 비율 0~1, (sx, sy): 요괴 자리, box: 그려도 되는 화면 범위, placed: 이번 화면에 놓은 숫자들
export function drawDamageNumber(ctx, f, k, { now, cell, sx, sy, box, placed, crowd = 1, tight = false, still = false }) {
  const tier = damageTier(f);
  const look = DAMAGE_LOOK[tier];
  const { big } = look;
  if (f.skill) f.fit = Math.min(f.fit ?? 1, crowdScale(crowd)); // 줄기만 해서 커졌다 작아졌다 하지 않는다
  const size = cell * look.size * (f.fit ?? 1);
  const a = now - f.pop;
  ctx.save();
  ctx.font = `${Math.round(size)}px '${DAMAGE_FONT}', Jua, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const half = ctx.measureText(f.text).width / 2 + 6;
  const x = Math.min(Math.max(sx, box.left + half), box.right - half);
  const rise = cell * (big ? 0.42 : 0.2) * (1 - (1 - k) ** 2);
  const base = Math.max(sy - cell * 0.62 - rise, box.top + size * 0.8);
  // 한 번 정한 자리를 지킨다(프레임마다 위아래로 뛰지 않게). 못 놓은 숫자는 다시 맞을 때까지 숨긴다
  let y = base + (f.shift ?? 0);
  if (f.hiddenAt === f.pop) { ctx.restore(); return; }
  if (f.shift === undefined || !isFree(x, y, half, size, placed)) {
    y = pickSpot(x, base, half, size, placed, { ...box, reach: size * (f.skill ? 4 : f.crit ? 2.4 : 1.1) });
    if (y === null) {
      f.hiddenAt = f.pop;
      f.shift = undefined;
      ctx.restore();
      return;
    }
    f.shift = y - base;
  }
  const deco = look.stroke && placed.filter((r) => r.deco).length < MAX_STROKES
    && !placed.some((r) => Math.abs(r.x - x) < r.half + half && Math.abs(r.y - y) < (r.size + size) * 0.75);
  placed.push({ x, y, half, size, deco });

  const s = popScale(a, big && !tight);
  const wide = half * Math.max(1, s) + 3;
  ctx.globalAlpha = k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1;
  ctx.translate(Math.min(Math.max(x, box.left + wide), box.right - wide), Math.max(y, box.top + size * 0.62 * s));
  const shake = big && !still && a < 180 ? (1 - a / 180) * size * 0.1 : 0;
  ctx.translate(Math.sin(a * 0.13) * shake, Math.cos(a * 0.19) * shake);
  ctx.rotate(-0.09);
  if (deco) brushStroke(ctx, look, half, size, a, f.enemyId * 13);
  ctx.scale(s, s);
  const paint = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
  paint.addColorStop(0.1, look.fill[0]);
  paint.addColorStop(0.75, look.fill[1]);
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3.2;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = Math.max(3, size * 0.24);
  ctx.strokeText(f.text, 0, size * (big ? 0.09 : 0.04));
  ctx.strokeText(f.text, 0, 0);
  // 글자 속을 살짝 두껍게. 큰 피해는 닿는 순간 하얗게 번쩍인다
  ctx.fillStyle = ctx.strokeStyle = big && a < 55 ? '#ffffff' : paint;
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.055;
  ctx.strokeText(f.text, 0, 0);
  ctx.fillText(f.text, 0, 0);
  ctx.restore();
}
