// 옷 물들이기: 부위마다 바탕과 장식의 빛깔을 고른다. 옷을 갈아입어도 물은 그 부위에 남는다. 능력치와는 상관이 없다.
//   부호(dye): 부위(머리·옷·등·신)마다 [바탕, 장식] 두 글자씩 여덟 글자. '0' 은 본디 빛깔. 하나도 물들이지 않았으면 빈 글
//   빛깔의 차례는 저장된 부호의 뜻이므로 바꾸지 않는다. 새 빛깔은 맨 뒤에 붙인다
export const DYE_SLOTS = ['head', 'body', 'back', 'feet'];
export const DYE_PARTS = ['바탕', '장식'];
export const DYE_RANKS = ['밑물', '고운 물', '귀한 물'];
export const DYE_GOLD = [300, 1500, 6000];
const D = (name, col, rank, mat = null, from = '') => ({ name, col, rank, mat, from });
export const DYES = [
  null,
  D('소색', '#efe4cc', 0, null, '물들이지 않은 생무명의 빛'), D('먹빛', '#383a45', 0, null, '숯과 먹을 갈아 들인 빛'), D('쪽빛', '#2c5cab', 0, null, '쪽잎을 삭혀 들인 푸른빛'), D('쑥빛', '#71905c', 0, null, '쑥을 삶아 들인 빛'),
  D('감물', '#a8643a', 0, null, '풋감의 즙을 볕에 바랜 빛'), D('치자빛', '#f0bd42', 0, null, '치자 열매로 들인 노랑'), D('연분홍', '#eb9bab', 0, null, '홍화를 옅게 우린 빛'), D('옥색', '#90d3c5', 0, null, '쪽물을 아주 옅게 들인 빛'),
  D('다홍', '#d8362b', 1, ['pepper', 5], '홍화를 여러 번 겹쳐 들인 붉은빛'), D('자줏빛', '#8c376c', 1, ['yeongji', 3], '자초 뿌리로 들인 빛'), D('남빛', '#232f78', 1, ['iron_ore', 5], '쪽물을 아홉 번 들인 깊은 파랑'), D('하늘빛', '#7ab8ee', 1, ['ssuk', 6], '갠 날의 하늘을 옮긴 빛'),
  D('연둣빛', '#a9d250', 1, ['cabbage', 5], '봄 새순의 빛'), D('솔빛', '#1d6b4b', 1, ['pine_log', 5], '늘 푸른 소나무의 빛'), D('보랏빛', '#7a54c8', 1, ['yeongji', 3], '쪽과 자초를 섞은 빛'), D('살굿빛', '#f5aa7c', 1, ['pumpkin', 4], '잘 익은 살구의 빛'),
  D('잿빛', '#8b909d', 1, ['iron_ore', 5], '콩대를 태운 재로 들인 빛'), D('밤빛', '#5c382a', 1, ['pine_log', 5], '밤 껍질을 달여 들인 빛'), D('진달래빛', '#e2559c', 1, ['ssuk', 6], '산에 핀 진달래의 빛'), D('댓잎빛', '#469a55', 1, ['bamboo', 5], '비 맞은 댓잎의 빛'),
  D('호박빛', '#ea8528', 1, ['pumpkin', 4], '늙은 호박의 빛'), D('등꽃빛', '#c4aeec', 1, ['yeongji', 3], '등나무 꽃의 옅은 보라'),
  D('눈빛', '#ffffff', 2, ['clear_quartz', 1], '눈처럼 바랜 흰빛'), D('칠흑', '#15151c', 2, ['shadow_fur', 3], '달 없는 밤의 빛'), D('비췻빛', '#17b08c', 2, ['jade', 2], '비취를 갈아 넣은 빛'), D('산호빛', '#ff7866', 2, ['jade', 2], '용궁의 산호를 닮은 빛'),
  D('여우불빛', '#ff9d2e', 2, ['fox_orb', 2], '밤길에 어른거리는 여우불'), D('달빛', '#dbe6ff', 2, ['clear_quartz', 1], '보름달을 비춘 물의 빛'), D('금빛', '#e6b52f', 2, ['copper_ingot', 4], '금박을 입힌 듯한 빛'), D('은빛', '#c6cfdd', 2, ['iron_ingot', 4], '은실을 짠 듯한 빛'),
  D('도깨비불빛', '#3fd6e4', 2, ['dokkaebi_horn', 3], '푸르게 너울대는 도깨비불'),
];
const NONE = '0'.repeat(DYE_SLOTS.length * 2);
const at = (slot, part) => DYE_SLOTS.indexOf(slot) * 2 + part;

// 받은 부호를 안전하게. 모르는 빛깔은 본디 빛깔로
export function cleanDye(s) {
  if (typeof s !== 'string' || s.length !== NONE.length) return '';
  const out = [...s].map((c) => (/[0-9a-z]/.test(c) && DYES[parseInt(c, 36)] ? c : '0')).join('');
  return out === NONE ? '' : out;
}
export const dyeOf = (code, slot, part) => (code ? parseInt(code[at(slot, part)], 36) : 0);
export function setDye(code, slot, part, n) { const a = [...(code || NONE)]; a[at(slot, part)] = n.toString(36); return cleanDye(a.join('')); }

// from 에서 to 로 바꾸는 데 드는 것. 물을 빼는 것은 그냥 해 준다 → { gold, mats: { id: n } }
export function dyeCost(from, to) {
  const out = { gold: 0, mats: {} };
  for (const s of DYE_SLOTS) for (const p of [0, 1]) {
    const n = dyeOf(to, s, p);
    if (!n || n === dyeOf(from, s, p)) continue;
    const d = DYES[n]; out.gold += DYE_GOLD[d.rank];
    if (d.mat) out.mats[d.mat[0]] = (out.mats[d.mat[0]] || 0) + d.mat[1];
  }
  return out;
}
