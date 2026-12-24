// 업적과 칭호. 세는 값(key)은 서버가 캐릭터마다 쌓는다(cnt). 다 채우면 보상을 받고, 칭호가 딸린 것은 이름 위에 달 수 있다.
//   칭호의 mods 는 달고 있을 때만 붙는 작은 능력 배율
const D = (id, group, key, n, name, desc, gold, items, title) => ({ id, group, key, n, name, desc, reward: { gold, items: items || [] }, title: title || null });
export const DEEDS = [
  D('kill1', '사냥', 'kill', 100, '첫 사냥 수첩', '요괴 100마리 처치', 200, [['pot_hp1', 10]]),
  D('kill2', '사냥', 'kill', 1500, '요괴 사냥꾼', '요괴 1,500마리 처치', 1500, [['essence', 20]], { name: '요괴 사냥꾼', mods: { atk: 0.01 } }),
  D('kill3', '사냥', 'kill', 10000, '요괴의 악몽', '요괴 10,000마리 처치', 8000, [['essence', 80]], { name: '요괴의 악몽', mods: { atk: 0.02 } }),
  D('elite1', '사냥', 'elite', 10, '센 놈부터', '정예 10마리 처치', 500, [['essence', 12]]),
  D('elite2', '사냥', 'elite', 150, '정예 사냥꾼', '정예 150마리 처치', 5000, [['essence', 60]], { name: '정예 사냥꾼', mods: { boss: 0.03 } }),
  D('boss1', '사냥', 'boss', 5, '우두머리 사냥', '우두머리 5번 처치', 1000, [['stone_w', 2], ['stone_a', 2]]),
  D('boss2', '사냥', 'boss', 60, '패왕', '우두머리 60번 처치', 9000, [['essence', 100]], { name: '패왕', mods: { boss: 0.05 } }),
  D('heukho', '사냥', 'k_heukho', 1, '언덕을 되찾은 자', '흑호 처치', 3000, [['jade', 5]], { name: '언덕의 주인', mods: { mhp: 0.02 } }),
  D('gang', '사냥', 'k_gangcheori', 1, '용을 떨어뜨린 자', '강철이 처치', 6000, [['jade', 10]], { name: '용을 떨군 자', mods: { atk: 0.02, critd: 0.04 } }),

  D('jangsan', '사냥', 'k_jangsan', 1, '돌아보지 않은 자', '장산범 처치', 8000, [['ice_crystal', 5]], { name: '돌아보지 않는', mods: { crit: 0.02 } }),
  D('dongjang', '사냥', 'k_dongjang', 1, '봄을 데려온 자', '동장군 처치', 12000, [['ice_crystal', 10]], { name: '봄을 데려온', mods: { atk: 0.03, mhp: 0.02 } }),
  D('winter', '사냥', 'k_dongjang', 15, '겨울의 끝', '동장군 15번 처치', 30000, [['winter_seal', 2]], { name: '겨울을 끝낸', mods: { boss: 0.06 } }),

  D('first', '사냥', 'k_firsttiger', 1, '옛이야기의 끝', '첫 범 처치', 15000, [['sky_rope', 1]], { name: '해와 달을 지킨', mods: { atk: 0.03, crit: 0.02 } }),

  D('evade1', '싸움', 'evade', 30, '눈썰미', '간파 30번', 400, [['pot_mp1', 10]]),
  D('evade2', '싸움', 'evade', 500, '꿰뚫어 보는 눈', '간파 500번', 4000, [['essence', 50]], { name: '꿰뚫어 보는 눈', mods: { crit: 0.02 } }),
  D('broke1', '싸움', 'broke', 25, '빈틈 만들기', '정예·우두머리의 자세를 25번 무너뜨리기', 1200, [['essence', 20]], { name: '빈틈을 여는', mods: { stag: 0.08 } }),
  D('ult1', '싸움', 'ult', 100, '기세등등', '필살기 100번', 1500, [['essence', 20]], { name: '기세등등한', mods: { rage: 0.08 } }),
  D('parry1', '싸움', 'parry', 50, '되받는 칼', '되받아치기 50번', 1500, [['essence', 20]], { name: '되받아치는', mods: { def: 0.03 } }),
  D('cut1', '싸움', 'cut', 40, '맥을 끊다', '큰 기술을 40번 끊기', 2000, [['essence', 30]], { name: '맥을 끊는', mods: { stag: 0.06, boss: 0.02 } }),
  D('tal1', '싸움', 'tal', 30, '붓끝의 불', '부적 30장 그리기', 800, [['pot_mp2', 10]]),
  D('tal2', '싸움', 'talFine', 40, '신묘한 손', '신묘한 획으로 부적 40장 그리기', 5000, [['essence', 60]], { name: '붓끝이 신묘한', mods: { skill: 0.03 } }),
  D('tal3', '싸움', 'talChain', 30, '두 획의 어울림', '부적을 이어 그려 30번 어우러지게 하기', 4000, [['essence', 50]], { name: '획을 잇는', mods: { cdr: 0.02 } }),
  D('duel1', '싸움', 'duel', 10, '겨루기', '결투 10번 승리', 1000, [['food_feast', 1]], { name: '승부사', mods: { sta: 0.05 } }),

  D('awaken', '싸움', 'awaken', 1, '그림자를 넘어', '각성하여 둘째 무기 얻기', 3000, [['essence', 40]], { name: '그림자를 넘은', mods: { atk: 0.02 } }),
  D('swap1', '싸움', 'swap', 600, '물 흐르듯', '무기를 600번 바꿔 쥐기', 5000, [['essence', 60]], { name: '두 무기를 쥔', mods: { cdr: 0.02 } }),

  D('trial1', '시련', 'trial', 5, '첫 관문', '산군의 시련 5층 통과', 500, [['essence', 15]]),
  D('trial2', '시련', 'trial', 15, '산군의 손님', '산군의 시련 15층 통과', 2500, [['essence', 40]], { name: '산군의 손님', mods: { mhp: 0.02 } }),
  D('trial5', '시련', 'trial', 20, '나비를 따라', '산군의 시련 20층 통과', 3000, [['c_back_wings', 1]]),
  D('trial3', '시련', 'trial', 25, '산군의 벗', '산군의 시련 25층 통과', 6000, [['essence', 90]], { name: '산군의 벗', mods: { atk: 0.02, mhp: 0.02 } }),
  D('trial4', '시련', 'trial', 40, '산군이 인정한 자', '산군의 시련 40층 통과', 20000, [['essence', 250]], { name: '산군이 인정한 자', mods: { atk: 0.04, mhp: 0.04 } }),

  D('dun1', '시련', 'dungeon', 3, '옛 자취를 밟아', '던전 3번 돌파', 1500, [['essence', 25]]),
  D('dun2', '시련', 'dungeon', 30, '깊은 곳의 길잡이', '던전 30번 돌파', 8000, [['essence', 100]], { name: '깊은 곳의 길잡이', mods: { boss: 0.04 } }),
  D('dun3', '시련', 'dunHard', 10, '험한 길을 걷는 자', '험난한 던전 10번 돌파', 15000, [['essence', 200]], { name: '험로를 걷는', mods: { atk: 0.03, mhp: 0.03 } }),
  D('chest1', '탐험', 'chest', 5, '궤짝 냄새', '보물 궤짝 5개 열기', 400, [['bait', 10]]),
  D('chest2', '탐험', 'chest', 60, '보물 사냥꾼', '보물 궤짝 60개 열기', 5000, [['essence', 60]], { name: '보물 사냥꾼', mods: { luck: 0.08 } }),
  D('event1', '탐험', 'event', 3, '어디선가 누군가에', '돌발 사건 3번 해결', 600, [['essence', 10]]),
  D('event2', '탐험', 'event', 40, '마을의 수호자', '돌발 사건 40번 해결', 6000, [['essence', 70]], { name: '마을의 수호자', mods: { def: 0.03 } }),

  D('tame1', '탐험', 'tame', 1, '고삐를 쥐다', '들말 한 마리 길들이기', 400, [['carrot', 10]]),
  D('ride1', '탐험', 'ride', 20000, '바람을 가르며', '말을 타고 20,000m 달리기', 2500, [['carrot', 30]], { name: '바람을 타는', mods: { sta: 0.05 } }),
  D('horse1', '탐험', 'horseLv', 20, '말과 한 몸', '말 한 마리를 20레벨까지 키우기', 8000, [['essence', 60]], { name: '말을 아는 이', mods: { mhp: 0.02, sta: 0.05 } }),
  D('horse2', '탐험', 'fineHorse', 1, '명마를 얻다', '명마 길들이기', 6000, [['essence', 60]], { name: '명마의 주인', mods: { atk: 0.02 } }),
  D('errand1', '탐험', 'errand', 10, '마을의 심부름꾼', '되풀이 부탁 10번 들어주기', 1200, [['essence', 20]]),
  D('errand2', '탐험', 'errand', 120, '소문난 해결사', '되풀이 부탁 120번 들어주기', 8000, [['essence', 100]], { name: '소문난 해결사', mods: { gold: 0.05 } }),

  D('gear1', '살림', 'enh', 7, '불꽃 튀는 망치', '장비를 +7까지 강화', 2000, [['stone_w', 3], ['stone_a', 3]]),
  D('gear2', '살림', 'enh', 10, '장인의 경지', '장비를 +10까지 강화', 10000, [['essence', 100]], { name: '명검의 주인', mods: { atk: 0.02 } }),
  D('legend', '살림', 'legend', 1, '전설을 손에', '전설 장비 얻기', 3000, [['essence', 50]], { name: '전설을 쥔', mods: { luck: 0.05 } }),
  D('gather', '살림', 'gather', 200, '부지런한 손', '채집 200번', 1500, [['jade', 3]], { name: '부지런한', mods: { mpr: 0.1 } }),
  D('fish', '살림', 'fish', 100, '강태공', '물고기 100마리', 1500, [['bait', 30]], { name: '강태공', mods: { regen: 2 } }),
  D('fishKind1', '살림', 'fishKinds', 10, '물속을 읽는 눈', '물고기 10종을 도감에 올리기', 1500, [['bait', 30]]),
  D('fishKind2', '살림', 'fishKinds', 28, '물속의 모든 것', '물고기 28종을 모두 도감에 올리기', 15000, [['essence', 120]], { name: '물길을 아는', mods: { luck: 0.06 } }),
  D('fishBig', '살림', 'bigFish', 15, '월척이오!', '월척 15마리 낚기', 2500, [['bait', 40]], { name: '월척꾼', mods: { gold: 0.05 } }),
  D('fishLegend', '살림', 'legendFish', 3, '전설을 낚은 손', '전설의 물고기 3종 낚기', 6000, [['essence', 80]], { name: '전설의 낚시꾼', mods: { regen: 3 } }),
  D('fineGather', '살림', 'fineGather', 50, '손끝이 맵다', '박자를 모두 딱 맞춰 50번 캐기', 2000, [['clear_quartz', 1]], { name: '손끝 매운', mods: { mpr: 0.12 } }),
  D('secret1', '탐험', 'secret', 5, '숨은 자리를 찾아서', '숨은 자리 5곳 찾기', 800, [['essence', 15]]),
  D('secret2', '탐험', 'secret', 15, '길 없는 길', '숨은 자리 15곳 찾기', 5000, [['essence', 60]], { name: '길 없는 길을 가는', mods: { sta: 0.06 } }),
  D('secret3', '탐험', 'secret', 30, '산천의 벗', '숨은 자리 30곳 모두 찾기', 20000, [['pearl', 5]], { name: '산천의 벗', mods: { atk: 0.02, regen: 4 } }),
  D('scare1', '탐험', 'scare', 40, '범이 나타났다', '범의 모습으로 마을 사람을 40번 놀래기', 1500, [['food_feast', 1]], { name: '곶감보다 무서운', mods: { boss: 0.02 } }),
  D('fly1', '탐험', 'fly', 5000, '구름 위의 산책', '두루미로 5,000m 날기', 2500, [['essence', 40]], { name: '구름을 걷는', mods: { sta: 0.04 } }),
  D('shell1', '살림', 'shell', 60, '물 밑의 살림', '수달로 조개 60개 줍기', 2000, [['pearl', 1]]),
  D('dig1', '살림', 'dig', 30, '코가 밝은 사람', '여우로 땅에 묻힌 것 30번 파내기', 2500, [['essence', 40]], { name: '코가 밝은', mods: { luck: 0.04 } }),
  D('craft', '살림', 'craft', 100, '손끝의 재주', '요리나 제작 100번', 1500, [['stone_a', 3]], { name: '손재주꾼', mods: { gold: 0.06 } }),
  D('dress1', '살림', 'dress', 5, '옷이 날개', '꾸미기 장비 5가지 모으기', 500, [['c_body_saekdong', 1]]),
  D('dress2', '살림', 'dress', 20, '소문난 멋쟁이', '꾸미기 장비 20가지 모으기', 3000, [['c_head_crown', 1]], { name: '소문난 멋쟁이', mods: { gold: 0.05 } }),
  D('dye1', '살림', 'dye', 8, '빛깔을 다스리는 사람', '머리·옷·등·신의 바탕과 장식을 모두 물들이기', 2500, [['c_face_fox', 1]], { name: '빛깔 고운', mods: { gold: 0.03 } }),
  D('emote1', '살림', 'emote', 60, '흥이 많은 사람', '감정 표현 60번', 800, [['food_bibim', 1]], { name: '흥 많은', mods: { regen: 1 } }),
  D('home1', '살림', 'furn', 10, '사람 사는 집', '가구를 10가지 놓기', 1200, [['jade', 2]]),
  D('home2', '살림', 'furn', 30, '집 꾸미기의 달인', '가구를 30가지 놓기', 9000, [['essence', 80]], { name: '손끝 야무진', mods: { xp: 0.02 } }),
  D('home3', '살림', 'homeLv', 3, '으리으리한 집', '큰 기와집 짓기', 6000, [['essence', 60]], { name: '기와집 주인', mods: { gold: 0.05 } }),
  D('farm1', '살림', 'reap', 30, '흙 묻은 손', '텃밭에서 30번 거두기', 1200, [['carrot', 20]]),
  D('farm2', '살림', 'reap', 300, '풍년', '텃밭에서 300번 거두기', 7000, [['food_bibim', 5]], { name: '농사꾼', mods: { regen: 3 } }),
  D('job1', '살림', 'job', 20, '믿고 맡기는 사이', '동료가 맡긴 일을 20번 마치기', 3000, [['essence', 40]], { name: '살림꾼', mods: { luck: 0.04 } }),
  D('tale1', '살림', 'tale', 1, '속마음을 듣다', '동료의 이야기를 한 마당 함께하기', 600, [['food_bibim', 2]]),
  D('tale2', '살림', 'tale', 6, '이야기를 나눈 사이', '동료의 이야기를 여섯 마당 함께하기', 4000, [['essence', 40]], { name: '귀 기울이는', mods: { regen: 2 } }),
  D('tale3', '살림', 'tale', 12, '네 사람의 벗', '네 동료의 이야기를 모두 함께하기', 15000, [['essence', 120]], { name: '네 사람의 벗', mods: { atk: 0.02, mhp: 0.03 } }),
  D('trade', '살림', 'tradeSell', 150, '큰손', '다른 마을에 무역품 150개 팔기', 5000, [['food_feast', 2]], { name: '큰손', mods: { gold: 0.1 } }),
];
export const DEED_BY_ID = Object.fromEntries(DEEDS.map((d) => [d.id, d]));
export const DEED_GROUPS = ['사냥', '싸움', '시련', '탐험', '살림'];
// 더하지 않고 '가장 높은 값'만 남기는 것
export const PEAK_KEYS = new Set(['fishKinds', 'legendFish', 'awaken', 'trial', 'horseLv', 'homeLv', 'furn', 'enh', 'legend', 'dress', 'dye', 'tale', 'secret', 'k_heukho', 'k_gangcheori', 'k_jangsan']);
export const titleOf = (id) => DEED_BY_ID[id]?.title || null;
