/* 해무리뎐 · 갈래: 서른 고개를 넘으면 길마다 둘 가운데 하나를 고른다 */

inv.branch = {};
const BRANCH = {
  kal: [{ id: 'dual', name: '쌍칼 춤꾼', desc: '손이 여섯에 하나 빨라지고, 기본 공격이 넷에 한 번은 두 번 들어간다. 돌개베기의 쉼이 절반이 된다.' },
    { id: 'wall', name: '방패 문지기', desc: '체력이 15% 늘고 방어가 오른다. 받아치기의 자세가 곱절로 길어지고 쉼이 짧아진다.' }],
  hwal: [{ id: 'sniper', name: '명궁', desc: '급소가 10% 더 잘 보이고 급소 피해가 커진다. 화살이 한 칸 더 멀리 간다.' },
    { id: 'trapper', name: '덫 놓는 산꾼', desc: '덫을 셋까지 놓고 덫이 절반 더 아프다. 덫의 쉼이 절반이 되고, 길동무가 절반 더 세게 친다.' }],
  gut: [{ id: 'possess', name: '신 내림', desc: '공격이 여덟에 하나 늘고, 불부적이 둘씩 나간다.' },
    { id: 'soothe', name: '넋 달램', desc: '달램굿이 절반 더 채우고 쉼이 짧아진다. 부른 넋이 곱절로 오래 머물고, 기력이 빨리 찬다.' }],
  garak: [{ id: 'lead', name: '상쇠', desc: '가락이 다섯까지 쌓이고, 징 울림이 한 칸 더 멀리 울린다.' },
    { id: 'drum', name: '북잡이', desc: '체력이 10% 늘고 신명이 곱절로 오래 간다. 휩쓰는 곁타가 본타만큼 세다.' }]
};
const BRANCH_LV = 30;
const br = (id) => !!p.cls && inv.branch[p.cls] === id;
const branchOf = () => (p.cls && inv.branch[p.cls] ? BRANCH[p.cls].find((b) => b.id === inv.branch[p.cls]) : null);
const comboMax = () => (br('lead') ? 5 : 4);
const BR_CD = { dual: ['spin', 0.5], wall: ['parry', 0.7], trapper: ['trap', 0.5], soothe: ['heal', 0.7] };
const brCd = (skill) => { const b = p.cls && BR_CD[inv.branch[p.cls]]; return b && b[0] === skill ? b[1] : 1; };
function chooseBranch(n) {
  const cur = inv.branch[p.cls], cost = cur ? p.lv * 100 : 0;
  if (cur && p.gold < cost) { say(n.name, ['갈래를 바꾸려면 엽전 ' + cost + '닢이 든다. 모아 오너라.']); return; }
  choose(n.name, cur ? '갈래를 바꾸겠느냐. 엽전 ' + cost + '닢이 든다.' : '서른 고개를 넘었구나. 네 길이 여기서 둘로 갈린다. 어느 쪽으로 가겠느냐.',
    BRANCH[p.cls].map((b) => ({ t: b.name + (cur === b.id ? ' (지금 갈래)' : ''), sub: b.desc, f: () => {
      if (cur === b.id) return;
      if (cur) p.gold -= cost;
      inv.branch[p.cls] = b.id; p.combo = Math.min(p.combo, comboMax());
      recalc(); p.hp = Math.min(p.mhp, p.hp); hudDirty = true;
      fx.push({ type: 'levelup', e: p, t: 0, d: 1100 }); Snd.sfx('level');
      log('갈래를 골랐다 · ' + b.name, 'g2'); saveSoon();
      say(n.name, ['이제 너는 ' + b.name + '다. ' + b.desc]);
    } })).concat([{ t: '조금 더 생각해 보겠습니다', f: null }]));
}
