// 나쁜 닉네임 거르기(§140). 게임(닉네임 창)과 랭킹 서버(server/)가 같이 쓴다. 화면을 모르는 순수 코드
// 욕·차별·성적인 말, 운영자 흉내, 연락처와 주소를 막는다. 다 막을 수는 없어서 랭킹에는 신고도 있다
const KO = ['시발', '씨발', '씨바', '시바알', '쉬발', '슈발', '씹', '좆', '좃', '병신', '븅신', '빙신', '지랄', '개새', '개색', '개쉐', '새꺄', '십새', '십창', '씹창', '미친놈', '미친년', '느금마', '니애미', '니에미', '엠창', '애미뒤', '창녀', '창놈', '강간', '섹스', '쎅스', '야동', '자위', '보빨', '걸레년', '장애새', '짱깨', '쪽바리', '깜둥이', '자살해', '뒤져라', '운영자', '운영팀', '관리자', '개발자', '공식계정', '카톡', '카카오톡', '텔레그램', '오픈채팅'];
const JAMO = ['ㅅㅂ', 'ㅆㅂ', 'ㅄ', 'ㅂㅅ', 'ㅈㄹ', 'ㅈㄴ', 'ㄱㅅㄲ', 'ㅅㄲ', 'ㄴㄱㅁ', 'ㅗㅗ'];
const KO_WHOLE = ['보지', '자지', '년', '놈'];
const KO_OK = ['시발점', '시발역', '새끼손', '개새싹'];
const EN = ['fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'whore', 'slut', 'penis', 'vagina', 'porn', 'hitler', 'asshole', 'pussy', 'bastard', 'motherf', 'admin', 'official', 'moderator'];
const EN_WHOLE = ['dick', 'cock', 'sex', 'rape', 'nazi', 'kys', 'gm', 'cum', 'tit', 'tits', 'fag', 'mod', 'anal', 'anus'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

export function badName(raw) {
  const s = String(raw ?? '').normalize('NFKC').toLowerCase();
  if (!s.trim()) return false;
  if (/https?|www|\.(com|net|org|kr|gg|io|me)\b/.test(s) || s.replace(/[\s.-]/g, '').match(/\d{7,}/)) return true;
  let ko = s.replace(/[^가-힣]/g, '');
  for (const w of KO_OK) ko = ko.split(w).join('·');
  if (KO.some((w) => ko.includes(w)) || KO_WHOLE.includes(ko)) return true;
  const jamo = s.replace(/[^ㄱ-ㅎㅏ-ㅣ]/g, '');
  if (JAMO.some((w) => jamo.includes(w))) return true;
  const en = s.replace(/[013457@$!]/g, (c) => LEET[c]);
  const run = en.replace(/[^a-z]/g, '');
  const tight = run.replace(/(.)\1+/g, '$1');
  if (EN.some((w) => run.includes(w) || tight.includes(w.replace(/(.)\1+/g, '$1')))) return true;
  return EN_WHOLE.includes(run) || en.split(/[^a-z]+/).some((w) => EN_WHOLE.includes(w));
}
