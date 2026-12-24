// 상점과 골드 (§78, §115에서 엽전 → 골드). 골드는 판이 끝나면 받는 게임 안 재화(진짜 돈으로 사지 않는다).
// 규칙은 core/shop.js, 화면은 ui/hud.js(상점 창)
export const SHOP = {
  // 골드 받기 (§115에서 모두 1.5배)
  earn: {
    wave: 1.5, // 도달한 웨이브 하나마다(합은 반올림)
    winBonus: [30, 60, 90, 150], // 맵 순서(돌산·숲·바다·설산)마다 이기면 더 받는 골드
    star: 30, // 새로 얻은 별 하나마다
    ach: 75, // 이번 판에 이룬 업적 하나마다
  },
  // 도감 카드 한 장 값
  cardPrice: { animal: 60, mythic: 300 },
  // 판 도움: 다음 판을 시작할 때 한 번 쓰인다. 한 번에 하나만 사 둘 수 있다
  boosts: {
    gold: { icon: '💰', price: 40, gold: 50, name: '두둑한 주머니', desc: '시작 골드 +50', en: ['Fat Purse', 'Start with +50 gold'] },
    gate: { icon: '❤️', price: 40, lives: 3, name: '튼튼한 문', desc: '시작 생명 +3', en: ['Sturdy Gate', 'Start with +3 lives'] },
    luck: { icon: '🎲', price: 50, babies: 2, name: '행운의 시작', desc: '아기 동물 2마리 무료', en: ['Lucky Start', '2 free baby animals'] },
  },
  // 오늘의 상점(§119, core/deals.js): 자정마다 바뀌는 6칸. off: 할인(%) 가운데 하나
  deal: {
    gift: 75, // 날마다 무료 골드
    off: [20, 30],
    spiritN: [3, 5], // 정령 카드 장수 (골드)
    mythicN: 1, // 신수 카드 (골드)
    mythicDia: { n: 2, price: 48 }, // 신수 카드 (다이아)
    keys: { n: 20, price: 12 }, // 열쇠 (다이아)
    rolls: 5, // 광고 보고 새로고침, 하루 횟수(§128)
  },
  // 꾸미기: 동물 발밑 받침 원판 무늬 (ui/render.js drawBaseDisc)
  discs: {
    hanji: { price: 0, name: '한지', en: 'Hanji' },
    wave: { price: 150, name: '물결', en: 'Waves' },
    cloud: { price: 200, name: '구름', en: 'Clouds' },
    plum: { price: 200, name: '매화', en: 'Plum Blossom' },
    taegeuk: { price: 300, name: '태극', en: 'Taegeuk' },
  },
};
