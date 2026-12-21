// 신수 겉모습(§112). 저장: save.skins [가진 겉모습], save.skin { 신수: 입은 겉모습 }
// 기록은 바꾸지 않고 새 기록을 돌려준다. 할 수 없으면 null. 그림 색 바꾸기(recolorPixels)는 DOM 없이 픽셀만 다룬다
import { SKINS } from '../data/skins.js';
import { payDia } from './wallet.js';

const owned = (save) => (save.skins ?? []).filter((id) => SKINS[id]);

export function buySkin(save, id) {
  if (!SKINS[id] || owned(save).includes(id)) return null;
  const paid = payDia(save, SKINS[id].price);
  return paid && { ...paid, skins: [...owned(save), id], skin: { ...(save.skin ?? {}), [SKINS[id].mythic]: id } };
}

// 입기(skinId) 또는 벗기(null)
export function wearSkin(save, mythic, skinId) {
  const skin = { ...(save.skin ?? {}) };
  if (skinId === null) { delete skin[mythic]; return { ...save, skin }; }
  if (!owned(save).includes(skinId) || SKINS[skinId].mythic !== mythic) return null;
  return { ...save, skin: { ...skin, [mythic]: skinId } };
}

// 지금 입은 겉모습 { 신수: 겉모습 } (가진 것·맞는 신수만)
export function wornSkins(save) {
  const have = owned(save);
  const out = {};
  for (const [m, id] of Object.entries(save.skin ?? {})) if (have.includes(id) && SKINS[id].mythic === m) out[m] = id;
  return out;
}

// 픽셀 색 바꾸기: 투명한 점과 먹선(아주 어두운 점)은 그대로 둔다. 새 배열을 돌려준다
// tint가 있으면 모든 색을 그 색상으로 물들인다(흰 곳도 옅게 물든다)
export function recolorPixels(data, { hue = 0, tint, sat = 1, light = 0 }) {
  const out = new Uint8ClampedArray(data);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    let [h, s, l] = rgbToHsl(out[i], out[i + 1], out[i + 2]);
    if (l < 0.13) continue;
    if (tint !== undefined) { h = tint / 360; s = Math.min(1, Math.max(s, 0.35) * sat); l = Math.min(l, 0.86); } // 흰 곳도 색이 보이게 조금 낮춘다
    else { h = (((h + hue / 360) % 1) + 1) % 1; s = Math.min(1, s * sat); }
    l = Math.min(1, Math.max(0, l + light));
    const [r, g, b] = hslToRgb(h, s, l);
    out[i] = r; out[i + 1] = g; out[i + 2] = b;
  }
  return out;
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    t = ((t % 1) + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255));
}
