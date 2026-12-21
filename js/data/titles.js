// 칭호(§109): 업적 마지막 단계 등에서 받고, 로비 닉네임 위에 하나를 골라 단다. 힘은 바뀌지 않는다.
// 저장에는 고른 칭호 하나만(save.title). 가진 칭호는 받은 업적 단계로 계산한다(core/achievements.js).
// 글자는 i18n 'title.<id>'. color는 칭호 글씨 색.
export const TITLES = {
  hunter: { color: '#ff8a65' },
  bossSlayer: { color: '#e57373' },
  goldHand: { color: '#ffd54f' },
  waveGuard: { color: '#4fc3f7' },
  summoner: { color: '#aed581' },
  merger: { color: '#ba68c8' },
  rich: { color: '#ffca28' },
  lucky: { color: '#81c784' },
  veteran: { color: '#90a4ae' },
  awakener: { color: '#ffb74d' },
  mythicChief: { color: '#f06292' },
  phoenixFriend: { color: '#ff7043' },
  gumihoFriend: { color: '#ffab91' },
  cheonmaFriend: { color: '#9fa8da' },
  haetaeFriend: { color: '#ffcc80' },
  girinFriend: { color: '#fff176' },
  feeder: { color: '#a1887f' },
  dexDoctor: { color: '#4db6ac' },
  allPresent: { color: '#81d4fa' },
  endlessGuard: { color: '#b39ddb' },
  flawless: { color: '#ef9a9a' },
  dailyHero: { color: '#ffe082' },
  lastStand: { color: '#e53935' },
  collector: { color: '#80cbc4' }, // §110 도감 점수 200
  noble: { color: '#b388ff' }, // §111 다이아로 사는 칭호
};
export const TITLE_IDS = Object.keys(TITLES);
