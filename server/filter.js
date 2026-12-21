// 채팅 욕설 가리기와 이름 검사.
// 흔한 말을 잘못 가리지 않도록 띄어쓰기를 사이에 둔 것은 잡지 않는다("다시 발견" 같은 말).
const GAP = '[\\d.,!?~@#$%^&*()_\\-+=/\\\\|\'"`:;<>]{0,3}';
const spread = (w) => [...w].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(GAP);

const PATTERNS = [
  `(?<![0-9다몇])${spread('시발')}(?!점|역|차|지|택시)`,
  ...['씨발', '씨빨', '시빨', '씨팔', '쓰발', '썅년', '썅놈', '쌍년', '쌍놈', '씹새', '씹년', '씹창', '개새끼', '개색끼', '개세끼', '개쉐이', '개년', '병신', '븅신', '지랄', '염병할',
    '좆', '좃같', '좆같', '엿먹어', '느금마', '느금', '니애미', '니에미', '니미럴', '애미없', '에미없', '애미뒤', '애비없', '창녀', '창년', '걸레년', '보지년', '후장',
    '섹스', '쎅스', '강간', '야동', '딸딸이', '자살해', '뒈져', '뒤져라', '한남충', '김치녀', '된장녀', '홍어새끼', '장애새끼', '정신병자새끼',
    'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㄴㄱㅁ', 'ㅈ같'].map(spread),
  '\\bf+u+c+k+\\w*', '\\bshit\\w*', '\\bbitch\\w*', '\\bnigg(?:er|a)\\w*', '\\bfaggot\\w*', '\\bcunt\\w*', '\\bsibal\\b', '\\bssibal\\w*',
];
const CHAT_RE = new RegExp(PATTERNS.join('|'), 'giu');

export function maskChat(text) {
  return text.replace(CHAT_RE, (m) => '*'.repeat(Math.min(6, [...m].length)));
}

// 이름에는 더 엄격하게: 운영자를 사칭하는 말과 욕설·성적인 말
const RESERVED = ['운영자', '운영진', '운영팀', '관리자', '관리인', '개발자', '개발팀', '지엠', '시스템', '공지', '호랑이언덕', '고객센터', '탈퇴', 'admin', 'master', 'system', 'operator', 'official'];
const NAME_BAD = ['시발', '씨발', '보지', '자지', '섹스', '성기', '자위', '강간', '성노예', '히틀러', '나치', '일베', '메갈', 'fuck', 'shit', 'bitch', 'nigger', 'nigga', 'sex', 'porn', 'hitler'];
export function nameProblem(name) {
  const low = name.toLowerCase();
  if (RESERVED.some((w) => low.includes(w)) || /^gm|gm$/.test(low)) return '쓸 수 없는 이름입니다. 운영자로 오해할 수 있는 말은 넣을 수 없습니다.';
  const letters = low.replace(/[0-9]/g, '');
  CHAT_RE.lastIndex = 0;
  if (NAME_BAD.some((w) => letters.includes(w)) || CHAT_RE.test(low) || (CHAT_RE.lastIndex = 0, CHAT_RE.test(letters))) return '쓸 수 없는 이름입니다. 다른 이름을 지어 주세요.';
  return null;
}
