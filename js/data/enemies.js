// hp: 체력, speed: 칸/초, reward: 처치 골드, leak: 끝까지 갔을 때 줄어드는 생명
// directMult: 직접 피해 배율(독은 영향 없음), splitInto: 죽을 때 생기는 적
export const ENEMIES = {
  soldier: { hp: 40, speed: 1.0, reward: 5, leak: 1 },
  runner: { hp: 25, speed: 2.0, reward: 6, leak: 1 },
  tank: { hp: 160, speed: 0.6, reward: 12, leak: 1 },
  shield: { hp: 80, speed: 0.9, reward: 9, leak: 1, directMult: 0.5 },
  splitter: { hp: 60, speed: 1.0, reward: 8, leak: 1, splitInto: { type: 'mini', count: 2 } },
  mini: { hp: 20, speed: 1.4, reward: 2, leak: 1 },
  // 박쥐: 날아다녀서 코끼리·뱀(땅 공격, towers.js의 groundOnly)과 불사조 불길에 맞지 않는다
  bat: { hp: 30, speed: 1.6, reward: 6, leak: 1, air: true },
  // 치유사: every초마다 radius칸 안의 다른 몬스터(보스 제외)를 최대 체력의 pct만큼 회복시킨다
  healer: { hp: 70, speed: 0.85, reward: 9, leak: 1, heal: { every: 3, radius: 1.5, pct: 0.1 } },
  // 금두꺼비(황금 몬스터): 판마다 무작위 웨이브에 가끔 나온다. 아주 빠르고, 잡으면 골드를 크게 주며(core/missions.js의 goldenReward), 놓쳐도 생명은 그대로다
  golden: { name: '금두꺼비', golden: true, hp: 100, speed: 2.6, reward: 0, leak: 0 },
  // 보스: 5웨이브마다 다른 보스가 1마리 나온다 (boss는 첫 보스 붉은 도깨비 대장). 이름은 한국 요괴(docs/art-bible.md 5절)
  // skill: 중급·고급에서 쓰는 고유 능력 설명
  boss: { name: '붉은 도깨비 대장', skill: '분노 — 체력이 절반 아래면 1.5배 빨라진다', boss: true, hp: 1500, speed: 0.5, reward: 200, leak: 5 },
  slimeKing: { name: '물귀신 왕', skill: '분열 — 체력 75·50·25%마다 물방울 2개', boss: true, hp: 1600, speed: 0.5, reward: 200, leak: 5 },
  lich: { name: '저승사자', skill: '부하 소환 — 5초마다 귀신 병졸', boss: true, hp: 1400, speed: 0.55, reward: 200, leak: 5 },
  lavaGolem: { name: '불가사리', skill: '단단함 — 쇠로 된 몸이라 받는 피해 30% 감소', boss: true, hp: 2000, speed: 0.4, reward: 200, leak: 5 },
  shadowWolf: { name: '어둑시니', skill: '질주 — 6초마다 1.5초 동안 3배 빠르다', boss: true, hp: 1200, speed: 0.7, reward: 200, leak: 5 },
  dragon: { name: '이무기', skill: '포효 — 8초마다 주변 동물을 2초 기절', boss: true, hp: 3500, speed: 0.45, reward: 300, leak: 5 },
  // 설산(§91) 전용. 눈덩이 요괴: 굴러가며 초마다 grow.rate씩 커져 최대 체력이 (1 + grow.max)배까지 는다
  snowball: { hp: 90, speed: 0.8, reward: 9, leak: 1, grow: { rate: 0.03, max: 0.5 } },
  // 서리 귀신: 쓰러질 때 chill.radius칸 안 동물의 공격을 chill.time초 동안 절반으로 늦춘다
  frost: { hp: 55, speed: 1.2, reward: 8, leak: 1, chill: { radius: 1.5, time: 1.5 } },
  // 설산 15웨이브 보스. 얼음 껍질: every초마다 최대 체력의 pct만큼 피해를 먼저 막는 막(겹치지 않음)
  changgwi: { name: '창귀', skill: '얼음 껍질 — 6초마다 최대 체력 10%만큼 피해를 막는 얼음막', boss: true, hp: 1700, speed: 0.5, reward: 200, leak: 5, iceShell: { every: 6, pct: 0.1 } },
  // 35웨이브 보스. 내려찍기: every초마다 가장 센 정령이나 신수 하나를 time초 기절
  duoksini: { name: '두억시니', skill: '내려찍기 — 8초마다 가장 센 정령이나 신수 하나를 4초 기절', boss: true, hp: 2600, speed: 0.45, reward: 300, leak: 5, smash: { every: 8, time: 4 } },
  // 마지막 40웨이브 보스. 가뭄: every초마다 time초 동안 모두의 공격 속도가 rate배, 체력 절반부터 rage배 빨라진다
  gangcheori: { name: '강철이', skill: '가뭄 — 10초마다 4초 동안 모두 공격 속도 -30% · 절반부터 빨라짐', boss: true, hp: 4500, speed: 0.45, reward: 500, leak: 5, drought: { every: 10, time: 4, rate: 0.7 }, rage: 1.3 },
  // 설산 40웨이브 보스. 눈보라: every초마다 radius칸 안 동물을 time초 얼림(공격 절반). 분신: 체력 절반에 snowClone 2마리
  jangsanbeom: { name: '장산범', skill: '눈보라 — 7초마다 주변 동물 공격이 3초 동안 절반 · 체력 절반에 분신 2마리', boss: true, hp: 4000, speed: 0.45, reward: 300, leak: 5, blizzard: { every: 7, radius: 2.5, time: 3 }, clones: 2 },
  // 장산범의 하얀 분신 (웨이브에는 나오지 않고 장산범에게서 갈라져 나온다)
  snowClone: { hp: 600, speed: 0.8, reward: 20, leak: 2 },
};

// 얼어 있는 동물의 공격 속도 배율 (서리 귀신·장산범 눈보라)
export const CHILL_RATE = 0.5;
