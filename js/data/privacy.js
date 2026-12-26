// 개인정보 안내(§140). 게임 안 창과 privacy.html이 같은 글을 쓴다(고치면 node tools/privacy.mjs로 privacy.html을 다시 만든다).
// 게임이 실제로 하는 일만 적는다. 광고·결제·로그인을 붙이면 먼저 여기를 고친다
export const PRIVACY_CONTACT = 'https://github.com/luneeest-lang/animal-defense/issues';
export const PRIVACY = {
  ko: {
    title: '개인정보 안내', date: '2026년 12월 26일부터',
    parts: [
      ['한눈에', ['이름·전화번호·이메일·위치·연락처는 받지 않아요.', '게임 기록은 이 기기에만 저장해요.', '랭킹에 참가할 때만 아래 내용을 서버로 보내요. 참가하지 않아도 게임은 똑같이 할 수 있어요.']],
      ['랭킹에 참가하면 보내는 것', ['닉네임, 대표 신수, 계정 레벨', '판 결과: 맵, 막은 웨이브, 남은 생명, 걸린 시간', '기기에서 만든 무작위 열쇠. 누구인지는 알 수 없고, 서버에는 바꾼 값만 저장해요.', '닉네임을 신고하면 신고한 사실']],
      ['어디에 쓰나요', ['순위를 보여 주고 보상을 정해요.', '말이 안 되는 점수와 나쁜 닉네임을 막아요.', '다른 참가자에게는 닉네임, 대표 신수, 레벨, 점수만 보여요.']],
      ['인터넷 주소(IP)', ['서버에 연결할 때 인터넷 주소가 전해져요. 너무 많은 요청을 막는 데만 쓰고 랭킹 기록에는 저장하지 않아요.', '서버 회사의 접속 기록에는 며칠 동안 남을 수 있어요.']],
      ['얼마나 두나요', ['점수는 올린 지 60일이 지나면 지워요. 남은 점수가 없으면 닉네임도 함께 지워요.']],
      ['바로 지우려면', ['랭킹 창 맨 아래 ‘랭킹 나가기’를 누르면 서버의 내 기록이 모두 지워져요.', '게임을 지우거나 기기의 저장 내용을 지우면 열쇠가 없어져 바로 지울 수 없어요. 그때는 60일 뒤에 지워져요.']],
      ['어디에 저장하나요', ['Cloudflare의 서버에 저장해요. 한국 밖에 있을 수 있어요.', '웹에서 하면 GitHub가 게임 파일을 보내 주고, CrazyGames에서 하면 그 사이트의 개인정보 안내도 적용돼요.']],
      ['어린이', ['닉네임에 진짜 이름, 학교, 전화번호를 쓰지 마세요.']],
      ['광고와 결제', ['지금은 다른 회사의 광고나 결제를 쓰지 않아요. 넣게 되면 이 안내를 먼저 고칠게요.']],
    ],
    contact: '문의',
  },
  en: {
    title: 'Privacy notice', date: 'From December 26, 2026',
    parts: [
      ['At a glance', ['We do not ask for your name, phone number, email, location or contacts.', 'Your game progress is saved only on this device.', 'We send the items below to our server only if you join the rankings. The game plays the same if you do not join.']],
      ['What is sent when you join the rankings', ['Your nickname, lead mythic and account level', 'Run results: map, waves held, lives left and time taken', 'A random key made on your device. It does not say who you are, and the server stores only a scrambled form of it.', 'If you report a nickname, the fact that you reported it']],
      ['What it is used for', ['Showing the rankings and deciding rewards.', 'Blocking impossible scores and bad nicknames.', 'Other players see only your nickname, lead mythic, level and score.']],
      ['Internet address (IP)', ['Your internet address is passed along when you connect to the server. We use it only to block too many requests and do not store it with the rankings.', 'It may stay in the hosting company\'s access logs for a few days.']],
      ['How long it is kept', ['Scores are deleted 60 days after they are sent. When you have no scores left, your nickname is deleted too.']],
      ['Deleting it right away', ['Tap “Leave rankings” at the bottom of the rankings window to delete everything about you on the server.', 'If you remove the game or clear its saved data, the key is lost and we cannot delete it right away. It is then deleted after 60 days.']],
      ['Where it is stored', ['On Cloudflare servers, which may be outside Korea.', 'On the web, GitHub delivers the game files. On CrazyGames, that site\'s own privacy policy also applies.']],
      ['Children', ['Do not use your real name, school or phone number as a nickname.']],
      ['Ads and payments', ['We do not use other companies\' ads or payments right now. If we add them, we will update this notice first.']],
    ],
    contact: 'Contact',
  },
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const privacyHtml = (lang) => {
  const p = PRIVACY[lang];
  return `<p class="pv-date">${esc(p.date)}</p>${p.parts.map(([h, list]) => `<h3>${esc(h)}</h3><ul>${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}`
    + `<h3>${esc(p.contact)}</h3><ul><li><a href="${PRIVACY_CONTACT}" target="_blank" rel="noopener">${esc(PRIVACY_CONTACT.replace('https://', ''))}</a></li></ul>`;
};
export const privacyPage = () => `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>쪼꼬미 신수단 개인정보 안내 · Tiny Mythic Squad Privacy Notice</title>
<style>
body { margin: 0 auto; padding: 24px 18px 48px; max-width: 640px; font: 16px/1.6 system-ui, sans-serif; color: #2a2420; background: #fffaf0; word-break: keep-all; overflow-wrap: anywhere; }
h1 { font-size: 1.5rem; margin: 0; } h2 { font-size: 1.25rem; margin: 40px 0 0; } h3 { font-size: 1.05rem; margin: 22px 0 4px; }
ul { margin: 0; padding-left: 1.2em; } .pv-date { margin: 4px 0 0; color: #6d5232; } a { color: #8a1f17; }
</style>
</head>
<body>
<h1>쪼꼬미 신수단 · Tiny Mythic Squad</h1>
<p><a href="#en">English</a></p>
<section lang="ko">
<h2>${PRIVACY.ko.title}</h2>
${privacyHtml('ko')}
</section>
<section lang="en" id="en">
<h2>${PRIVACY.en.title}</h2>
${privacyHtml('en')}
</section>
</body>
</html>
`;
