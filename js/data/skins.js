// 신수 겉모습(§112): 신수 그림의 색만 바꾼다(힘은 그대로). 다이아로 산다(값은 모두 같다, §137). 이름은 i18n 'skin.<id>'
// hue: 색상 돌리기(도), tint: 한 색으로 물들이기(색상 도, hue 대신), sat: 채도 배수, light: 밝기 더하기(-1~1)
export const SKINS = {
  phoenix_azure: { mythic: 'phoenix', price: 400, hue: 200, sat: 1, light: 0 },
  gumiho_ink: { mythic: 'gumiho', price: 400, hue: 0, sat: 0.15, light: -0.2 },
  cheonma_gold: { mythic: 'cheonma', price: 400, tint: 45, sat: 1.6, light: 0.08 },
  haetae_jade: { mythic: 'haetae', price: 400, tint: 155, sat: 1.1, light: 0 },
  girin_blossom: { mythic: 'girin', price: 400, tint: 335, sat: 1.2, light: 0.05 },
};
