// 산군의 가호: 시련에서 층을 넘을 때마다 셋 중 하나를 고른다. 그 도전이 끝나면 사라진다.
// mods: 한 겹마다 더해지는 능력 배율(gear.js 의 MOD_KEYS),  fx: 특별한 효과(server/game/effects.js),  max: 겹칠 수 있는 수,  rare: 드물게 나온다
export const BOONS = {
  might: { name: '산신의 힘', glyph: '力', max: 4, mods: { atk: 0.16 }, desc: '공격력 +16%' },
  vigor: { name: '천년 산삼', glyph: '蔘', max: 3, mods: { mhp: 0.2 }, desc: '최대 체력 +20%' },
  shell: { name: '거북의 등', glyph: '龜', max: 3, mods: { def: 0.3 }, desc: '방어력 +30%' },
  hawk: { name: '매의 눈', glyph: '鷹', max: 3, mods: { crit: 0.09 }, desc: '치명타 확률 +9%' },
  fang: { name: '범의 송곳니', glyph: '牙', max: 3, mods: { critd: 0.35 }, desc: '치명타 피해 +35%' },
  wind: { name: '바람의 손', glyph: '風', max: 3, mods: { cdr: 0.12 }, desc: '재사용 대기 -12%' },
  blood: { name: '피의 서약', glyph: '血', max: 2, mods: { leech: 0.03 }, desc: '준 피해의 3%를 체력으로' },
  boil: { name: '끓는 피', glyph: '沸', max: 2, mods: { rage: 0.5 }, desc: '기세 획득 +50%' },
  heaven: { name: '하늘의 뜻', glyph: '天', max: 2, mods: { ult: 0.5 }, desc: '필살기 피해 +50%' },
  craft: { name: '깨친 도술', glyph: '術', max: 3, mods: { skill: 0.24 }, desc: '기술 피해 +24%' },
  fist: { name: '이어지는 손', glyph: '連', max: 3, mods: { basic: 0.28 }, desc: '기본 공격 피해 +28%' },
  hunter: { name: '범 사냥꾼', glyph: '獵', max: 2, mods: { boss: 0.22, stag: 0.3 }, desc: '강한 적에게 주는 피해 +22%, 자세 피해 +30%' },
  spring: { name: '옹달샘', glyph: '泉', max: 1, mods: { mpr: 1.2, sta: 0.25 }, desc: '내공 회복 +120%, 지구력 회복 +25%' },
  thunder: { name: '벼락 부적', glyph: '雷', max: 2, fx: 'thunder', rare: true, desc: '치명타가 나면 벼락이 떨어져 둘레에 공격력 160% 피해 (1초에 한 번)' },
  foxfire: { name: '여우불', glyph: '狐', max: 3, fx: 'foxfire', rare: true, desc: '3초마다 여우불이 가까운 적을 쫓아가 공격력 140% 피해' },
  gale: { name: '회오리 걸음', glyph: '旋', max: 2, fx: 'gale', desc: '회피한 자리에 회오리가 일어 둘레에 공격력 130% 피해' },
  burst: { name: '터지는 넋', glyph: '爆', max: 2, fx: 'burst', rare: true, desc: '쓰러뜨린 적이 터지며 둘레에 공격력 200% 피해' },
  finisher: { name: '저승의 부름', glyph: '冥', max: 2, fx: 'finisher', desc: '체력이 30% 아래인 적에게 주는 피해 +30%' },
  insight: { name: '천리안', glyph: '眼', max: 1, fx: 'insight', desc: '간파에 성공하면 모든 기술의 재사용 대기가 1.5초 준다' },
  thorn: { name: '고슴도치', glyph: '棘', max: 2, fx: 'thorn', desc: '맞을 때마다 둘레의 적에게 공격력 90% 피해' },
  harvest: { name: '넋걷이', glyph: '收', max: 2, fx: 'harvest', desc: '적을 쓰러뜨리면 체력 4%를 되찾고 기세가 6 오른다' },
  phoenix: { name: '불사조의 깃', glyph: '鳳', max: 1, fx: 'phoenix', rare: true, desc: '쓰러져도 한 번 체력 50%로 되살아난다' },
};
export const BOON_IDS = Object.keys(BOONS);

// 아직 겹칠 수 있는 것 가운데 n 개를 뽑는다. have: { [id]: 겹 }
export function rollBoons(have, n = 3, rnd = Math.random) {
  const pool = BOON_IDS.filter((id) => (have[id] || 0) < BOONS[id].max);
  const out = [];
  while (out.length < n && pool.length) {
    let total = 0;
    const w = (id) => (BOONS[id].rare ? 0.55 : 1);
    for (const id of pool) total += w(id);
    let roll = rnd() * total, i = 0;
    while (i < pool.length - 1 && (roll -= w(pool[i])) > 0) i++;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

export function boonMods(have) {
  const out = {};
  for (const [id, n] of Object.entries(have || {})) for (const [k, v] of Object.entries(BOONS[id]?.mods || {})) out[k] = (out[k] || 0) + v * n;
  return out;
}
