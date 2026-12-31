// 받침에 맞춰 조사를 붙인다: josa('환도', '을') → '환도를', josa('산군', '으로') → '산군으로'
const PAIR = { 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'], 과: ['과', '와'], 으로: ['으로', '로'], 이라: ['이라', '라'], 이오: ['이오', '요'], 이었: ['이었', '였'] };
const DIGIT = { 0: 21, 1: 8, 2: 0, 3: 16, 4: 0, 5: 0, 6: 1, 7: 8, 8: 8, 9: 0 };   // 숫자를 읽었을 때의 받침
export function josa(word, kind) {
  const w = String(word ?? ''), ch = w.replace(/[^가-힣0-9a-z]+$/i, '').slice(-1), c = ch.charCodeAt(0);
  const tail = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : DIGIT[ch] ?? (/[lmn]/i.test(ch) ? 4 : 0);
  // '로'는 받침이 없거나 ㄹ 받침일 때
  if (!Object.hasOwn(PAIR, kind)) return w + (kind ?? '');      // 받침을 가리지 않는 조사(에게, 도, 의)는 그대로 붙인다
  return w + PAIR[kind][tail && !(kind === '으로' && tail === 8) ? 0 : 1];
}
