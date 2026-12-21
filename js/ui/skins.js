// 신수 겉모습 그림(§112): 입은 겉모습이 있으면 색을 바꾼 그림을, 없으면 원래 그림을 준다.
// 전투 화면·로비 무대·프로필 사진이 이 그림을 쓴다(도감·아이콘은 원래 그림). setWornSkins로 지금 기록을 알려 준다.
import { bakeMythics } from './pixel.js';
import { SKINS } from '../data/skins.js';
import { recolorPixels, wornSkins } from '../core/skins.js';

let worn = {};
const cache = {};
export function setWornSkins(save) { worn = wornSkins(save ?? {}); }

// 겉모습 그림(한 번 만들면 다시 쓴다)
export function skinCanvas(skinId) {
  if (cache[skinId]) return cache[skinId];
  const def = SKINS[skinId];
  const src = bakeMythics()[def.mythic];
  const ctx = src.getContext('2d');
  const img = ctx.getImageData(0, 0, src.width, src.height);
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').putImageData(new ImageData(recolorPixels(img.data, def), src.width, src.height), 0, 0);
  return (cache[skinId] = c);
}
export const mythicLook = (id) => (worn[id] ? skinCanvas(worn[id]) : bakeMythics()[id]);
// 그림 캐시 열쇠: 겉모습이 바뀌면 다른 그림
export const lookKey = (id) => worn[id] ?? id;
