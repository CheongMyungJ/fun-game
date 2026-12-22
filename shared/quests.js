// 퀘스트 정의.
// obj(목표) 종류:
//   { type:'kill', target: 몬스터 id, n }
//   { type:'gather', kind?: 'herb'|'ore'|'wood', n }   채집 성공 횟수
//   { type:'fish', n }                                 낚시 성공 횟수
//   { type:'craft', item?: 결과 아이템 id, n }          제작으로 얻은 개수
//   { type:'tradeSell', n }                            원산지가 아닌 마을에 판 무역품 개수
//   { type:'enhance', n }                              강화 성공 횟수
//   { type:'collect', item, n }                        완료 시 인벤토리에서 차감
//   { type:'elite', n }  정예 처치    { type:'chest', n }  보물 궤짝 열기    { type:'event', n }  돌발 사건 해결
//   { type:'trial', floor, n:1 }                       산군의 시련 floor 층 넘기
// 목표가 없는 퀘스트는 turnIn NPC 에게 가서 말을 걸면 완료(심부름/이동).
// giver 에게서 받고 turnIn(없으면 giver)에게 완료한다. reward.items 의 장비는 '고급' 등급으로 지급.
import { MONSTERS } from './monsters.js';
import { ITEMS } from './items.js';

const Q = (id, name, giver, lv, prereq, obj, reward, text, turnIn) =>
  ({ id, name, giver, turnIn: turnIn || giver, lv, prereq, obj, reward, ...text });

export const QUESTS = [
  Q('m1', '범골의 새내기', 'chief_beomgol', 1, null, [{ type: 'kill', target: 'imp', n: 5 }],
    { xp: 70, gold: 30, items: [['pot_hp1', 5]] },
    { offer: '어서 오게. 요즘 들판에 새끼 도깨비들이 장난이 심하네. 솜씨도 볼 겸 다섯 마리만 혼내 주겠나?', progress: '마을 북쪽 들판에 가면 새끼 도깨비가 보일 걸세.', done: '허허, 제법이구먼! 이건 수고비일세.' }),
  Q('m2', '멧돼지 소동', 'chief_beomgol', 2, 'm1', [{ type: 'kill', target: 'boar', n: 6 }],
    { xp: 200, gold: 60, items: [['a_head_1', 1]] },
    { offer: '서쪽 밭을 멧돼지 떼가 다 파헤쳐 놓았네. 돌진할 때 붉은 표시가 보이면 옆으로 구르게나.', progress: '서쪽 길을 따라가다 남쪽 갈림길로 가면 멧돼지 밭이네.', done: '덕분에 올해 농사는 살렸네. 이 투구를 쓰게.' }),
  Q('m3', '늑대 숲의 울음', 'chief_beomgol', 4, 'm2', [{ type: 'kill', target: 'wolf', n: 8 }],
    { xp: 520, gold: 120, items: [['a_feet_2', 1]] },
    { offer: '밤마다 서쪽 소나무 숲에서 늑대 울음이 들리네. 나무꾼들이 무서워 숲에 못 들어가. 수를 좀 줄여 주게.', progress: '늑대는 빠르니 등을 보이지 말게.', done: '이제 나무꾼들도 한시름 놓겠구먼.' }),
  Q('m4', '해오름 나루로', 'chief_beomgol', 6, 'm3', [],
    { xp: 300, gold: 100, items: [['pot_hp2', 3]] },
    { offer: '동쪽 해오름 나루의 선주 해랑이 사람을 찾는다는구먼. 동쪽 길로 다리를 건너 쭉 가면 나루일세. 내 이름을 대게.', progress: '동쪽 길로 다리를 건너 계속 가게.', done: '범골 촌장님이 보내셨다고? 마침 잘 왔소!' }, 'chief_naru'),
  Q('m5', '도깨비 터', 'chief_naru', 7, 'm4', [{ type: 'kill', target: 'dokkaebi', n: 10 }],
    { xp: 1100, gold: 220, items: [['stone_w', 1]] },
    { offer: '나루 북서쪽 대나무 숲에 도깨비들이 터를 잡았소. 짐꾼들이 털리는 일이 잦으니 좀 쫓아 주시오.', progress: '나루 북쪽 길을 따라 대나무 숲으로 가시오.', done: '속이 다 시원하오! 이 영석은 무기 강화에 쓰시오.' }),
  Q('m6', '두억시니', 'chief_naru', 9, 'm5', [{ type: 'kill', target: 'dokkaebi_boss', n: 1 }],
    { xp: 2400, gold: 500, items: [['stone_w', 2], ['stone_a', 2]] },
    { offer: '도깨비들의 우두머리 두억시니가 대나무 숲 깊은 곳에 있소. 혼자는 벅찰 테니 동료를 구해 가시오.', progress: '두억시니가 뛰어오르면 바닥의 붉은 원 밖으로 피하시오.', done: '두억시니를 잡다니! 나루의 은인이오.' }),
  Q('m7', '장승 고개의 저주', 'chief_beomgol', 8, 'm4', [{ type: 'kill', target: 'jangseung', n: 10 }],
    { xp: 1500, gold: 260, items: [['a_acc_2', 1]] },
    { offer: '북쪽 고개의 장승들이 검은 기운에 씌어 움직인다네. 호랑이언덕에서 내려오는 기운 탓이야. 고개를 좀 정리해 주게.', progress: '북쪽 길을 따라가면 장승 고개일세.', done: '고맙네. 언덕의 기운이 날로 짙어져 걱정이구먼.' }),
  Q('m8', '구름재 산채로', 'chief_naru', 10, 'm6', [],
    { xp: 600, gold: 200, items: [['pot_hp2', 5]] },
    { offer: '북서쪽 산중에 구름재 산채가 있소. 그곳 두령 장백이 호랑이언덕의 변고를 쫓고 있다 하오. 범골에서 서쪽 길을 따라 숲을 지나 올라가시오.', progress: '범골 서쪽 길 → 늑대 숲 → 산길 순으로 가시오.', done: '나루에서 여기까지 왔다고? 쓸 만한 자로군.' }, 'chief_sanchae'),
  Q('m9', '여우고개', 'chief_sanchae', 11, 'm8', [{ type: 'kill', target: 'fox', n: 10 }],
    { xp: 3000, gold: 420, items: [['stone_a', 2]] },
    { offer: '산채 북동쪽 단풍 고개에 불여우가 들끓는다. 멀리서 여우불을 쏘니 붙어서 싸워라.', progress: '산채 아래 단풍 든 고개가 여우고개다.', done: '좋다. 실력이 진짜로군.' }),
  Q('m10', '천년 구미호', 'chief_sanchae', 13, 'm9', [{ type: 'kill', target: 'gumiho', n: 1 }],
    { xp: 6500, gold: 1200, items: [['stone_w', 3], ['stone_a', 3]] },
    { offer: '여우고개 깊은 곳에 꼬리 아홉 달린 구미호가 산다. 흑호의 기운을 받아 미쳐 날뛰고 있지. 놈을 쓰러뜨려라.', progress: '여우불이 부채꼴로 날아온다. 사이로 파고들어라.', done: '구미호를 잡았다고! 산채가 술렁이겠군.' }),
  Q('m11', '이무기 늪', 'chief_naru', 13, 'm8', [{ type: 'kill', target: 'imugi', n: 10 }],
    { xp: 3800, gold: 480, items: [['pot_hp3', 3]] },
    { offer: '도깨비 터 북쪽 늪에 이무기가 늘었소. 용이 못 된 한으로 사람을 해치니 줄여 주시오.', progress: '대나무 숲에서 북쪽 길로 가면 늪이오.', done: '고생했소. 늪길이 한결 안전해졌소.' }),
  Q('m12', '옛 성터의 병사들', 'chief_sanchae', 15, 'm10', [{ type: 'kill', target: 'statue', n: 12 }],
    { xp: 5500, gold: 700, items: [['stone_w', 2]] },
    { offer: '언덕 동쪽 옛 성터의 석상들이 깨어났다. 느리지만 한 방이 무겁다. 창끝을 조심해라.', progress: '늪에서 서쪽 길, 혹은 언덕 동쪽 기슭으로 가라.', done: '성터가 조용해졌군. 이제 남은 건 언덕뿐이다.' }),
  Q('m13', '호랑이언덕의 그림자', 'chief_sanchae', 17, 'm12', [{ type: 'kill', target: 'shadowtiger', n: 12 }],
    { xp: 8000, gold: 1000, items: [['stone_w', 3], ['stone_a', 3]] },
    { offer: '호랑이언덕 기슭을 먹범들이 지키고 있다. 흑호의 그림자에서 태어난 놈들이지. 길을 열어라.', progress: '언덕 기슭 사방에 먹범 무리가 있다.', done: '길이 열렸다. 정상에 흑호가 있다.' }),
  Q('m14', '흑호', 'chief_sanchae', 19, 'm13', [{ type: 'kill', target: 'heukho', n: 1 }],
    { xp: 20000, gold: 5000, items: [['a_acc_5', 1], ['food_feast', 3]] },
    { offer: '본디 이 땅을 지키던 산군이 검은 기운에 물들어 흑호가 되었다. 정상의 산신각 앞에서 놈을 쓰러뜨리고 언덕을 되찾아라. 반드시 동료와 함께 가라.', progress: '포효할 때는 멀리 물러나고, 돌진은 옆으로 피해라.', done: '해냈구나…! 이제 호랑이언덕에 다시 해가 들겠지. 네 이름은 이 땅에 오래 남을 것이다.' }),

  Q('m15', '언덕 너머', 'chief_sanchae', 20, 'm14', [{ type: 'kill', target: 'yacha', n: 12 }],
    { xp: 16000, gold: 1800, items: [['stone_w', 4]] },
    { offer: '흑호가 쓰러졌는데도 검은 기운이 가시지 않는다. 언덕 북쪽 너머, 저승 어귀에서 야차들이 넘어오고 있다. 흑호를 물들인 것도 그 너머의 무엇이겠지. 가서 살펴 다오.', progress: '여우고개나 옛 성터에서 북쪽 길로 가면 저승 어귀다. 야차는 한 번 휘두르고 바로 내려찍는다.', done: '야차가 문지기였다고? 그럼 문 안쪽에 누가 있다는 말이군.' }),
  Q('m16', '올려다볼수록 커지는 것', 'chief_sanchae', 22, 'm15', [{ type: 'kill', target: 'geuseundae', n: 14 }],
    { xp: 22000, gold: 2200, items: [['stone_a', 4]] },
    { offer: '어둠 속에서 올려다볼수록 커지는 귀신, 그슨대다. 발밑이 붉어지면 멈추지 말고 계속 움직여라. 놈은 네가 선 자리만 노린다.', progress: '그슨대는 저승 어귀 동쪽에 있다.', done: '겁먹지 않고 똑바로 보았구나. 잘했다.' }),
  Q('m17', '해를 물려던 개', 'chief_sanchae', 24, 'm16', [{ type: 'kill', target: 'bulgae', n: 14 }, { type: 'elite', n: 3 }],
    { xp: 30000, gold: 2800, items: [['stone_w', 5], ['stone_a', 5]] },
    { offer: '불개가 하늘의 해를 물어 오라는 명을 받았다더군. 명을 내린 놈이 곧 우리가 찾는 놈이다. 불개 떼를 흩고, 앞을 막는 센 놈들도 치워라.', progress: '이름 앞에 별난 머리글이 붙은 놈이 정예다.', done: '강철이…. 용이 되지 못해 온 땅을 말려 버린다는 그놈이었나.' }),
  Q('m18', '강철이', 'chief_sanchae', 26, 'm17', [{ type: 'kill', target: 'gangcheori', n: 1 }],
    { xp: 60000, gold: 9000, items: [['a_acc_6', 1], ['food_feast', 5]] },
    { offer: '강철이가 지나간 가을은 봄과 같다는 말이 있다. 거둘 것이 하나도 남지 않으니까. 저승 어귀 끝, 바닷가에 놈이 똬리를 틀고 있다. 이 땅의 마지막 싸움이 될 게다.', progress: '포효하면 놈의 발치로 파고들어라. 거기만 안전하다.', done: '비가 온다…! 네가 이 땅에 비를 돌려주었다.' }),
  Q('m19', '산군의 자리', 'chief_sanchae', 28, 'm18', [{ type: 'trial', floor: 25, n: 1 }],
    { xp: 60000, gold: 15000, items: [['essence', 150], ['gang_scale', 1]] },
    { offer: '흑호도 강철이도 사라졌으니 산군의 자리가 비었다. 범골의 무녀 연화가 너를 찾더군. 산군의 시련을 스물다섯 층까지 오르면 산이 너를 알아볼 거라 했다.', progress: '연화에게 말을 걸거나 메뉴의 시련에서 들어갈 수 있다.', done: '방울이 울렸어요. 산이 당신을 받아들였습니다. 이제 이 언덕의 산군은 당신이에요.' }, 'shaman_beomgol'),

  // 시련
  Q('t1', '무녀의 시험', 'shaman_beomgol', 5, null, [{ type: 'trial', floor: 3, n: 1 }],
    { xp: 500, gold: 150, items: [['essence', 10]] },
    { offer: '산군께서 새 사람을 시험하고 싶어 하세요. 제단에 올라 세 층만 넘어 보시겠어요? 층을 넘을 때마다 가호를 하나씩 내려 주실 거예요.', progress: '저에게 말을 걸거나 메뉴의 시련을 누르면 제단으로 보내 드려요.', done: '무사히 돌아오셨군요. 이 기운 조각은 대장장이에게 가져가면 장비의 옵션을 바꿀 수 있답니다.' }),
  Q('t2', '두 번째 관문', 'shaman_beomgol', 10, 't1', [{ type: 'trial', floor: 10, n: 1 }],
    { xp: 3000, gold: 600, items: [['essence', 25], ['stone_w', 2], ['stone_a', 2]] },
    { offer: '다섯 층마다 우두머리의 환영이 나타나요. 자세 게이지를 채워 무너뜨리면 빈틈이 생기니, 그때 몰아치세요. 열 층까지 가 보시겠어요?', progress: '우두머리의 노란 게이지가 가득 차면 잠깐 쓰러져요.', done: '산군께서 흡족해하시네요.' }),
  Q('t3', '구름 위의 층', 'shaman_beomgol', 18, 't2', [{ type: 'trial', floor: 20, n: 1 }],
    { xp: 15000, gold: 2500, items: [['essence', 60], ['jade', 5]] },
    { offer: '스무 층 위는 구름보다 높아요. 가호를 잘 골라 하나의 길로 엮어야 오를 수 있답니다.', progress: '비슷한 결의 가호를 겹치면 훨씬 세져요.', done: '이제 당신의 이름이 제단 기둥에 새겨졌어요.' }),

  // 생활 퀘스트
  Q('l1', '약초 캐기', 'herbalist_beomgol', 1, null, [{ type: 'gather', kind: 'herb', n: 5 }],
    { xp: 60, gold: 30, items: [['pot_hp1', 3]] },
    { offer: '들판에 쑥이 한창이에요. 풀잎 표시가 뜨는 곳에서 다섯 번만 캐다 주실래요?', progress: '마을 북쪽 들판 여기저기에 쑥이 있어요.', done: '고마워요! 약초는 주모에게 가져가면 약초탕으로 달일 수 있어요.' }),
  Q('l2', '첫 낚시', 'fisher_lake', 1, null, [{ type: 'fish', n: 3 }],
    { xp: 80, gold: 40, items: [['bait', 10]] },
    { offer: '젊은이, 낚시 한번 해 보겠나? 물가에서 낚시 버튼을 누르고, 찌가 흔들릴 때 당기면 되네. 세 마리만 낚아 보게.', progress: '찌가 흔들릴 때를 놓치지 말게.', done: '손맛 좋지? 떡밥을 쓰면 귀한 놈이 더 잘 문다네.' }),
  Q('l3', '주모의 부탁', 'tavern_beomgol', 2, null, [{ type: 'craft', item: 'food_fish', n: 2 }],
    { xp: 100, gold: 50, items: [['food_ssuk', 2]] },
    { offer: '손님이 밀려서 일손이 모자라요. 물고기를 낚아 와서 나한테 "요리"로 생선구이 두 개만 구워 줄래요?', progress: '물고기는 달못이나 강에서 낚을 수 있어요.', done: '어머, 잘 굽네! 음식을 먹으면 한동안 힘이 난답니다.' }),
  Q('l4', '대장장이의 시험', 'smith_beomgol', 3, null, [{ type: 'craft', item: 'iron_ingot', n: 2 }],
    { xp: 180, gold: 80, items: [['stone_w', 1]] },
    { offer: '쇠를 다뤄 볼 텐가? 들판 서쪽 바위 지대에서 철광석을 캐다가 나한테 "제작"으로 철괴 두 개를 만들어 보게.', progress: '철광석 세 개가 철괴 하나일세.', done: '쓸 만하군. 이 영석으로 무기를 강화해 보게.' }),
  Q('l5', '강화의 맛', 'smith_beomgol', 4, 'l4', [{ type: 'enhance', n: 1 }],
    { xp: 150, gold: 60, items: [['stone_a', 1]] },
    { offer: '영석이 있으면 내가 장비를 강화해 줄 수 있네. 한 번 성공해 보게나.', progress: '나한테 말을 걸어 "강화"를 고르게.', done: '강화는 높아질수록 실패가 잦네. 실패해도 다음 확률이 오르니 포기 말게.' }),
  Q('l6', '첫 무역', 'trader_beomgol', 3, null, [{ type: 'tradeSell', n: 3 }],
    { xp: 300, gold: 150, items: [] },
    { offer: '장사에 관심 있소? 여기서 범골 특산품을 사서 다른 마을 객주에게 팔면 이문이 남소. 멀리 갈수록 값을 더 쳐 주지. 세 개만 팔아 보시오.', progress: '해오름 나루나 구름재 산채의 객주에게 파시오.', done: '장사 수완이 있구려! 한곳에 너무 많이 팔면 값이 떨어지니 조심하시오.' }),
  Q('l7', '바다낚시', 'fisher_naru', 6, null, [{ type: 'collect', item: 'mackerel', n: 3 }],
    { xp: 500, gold: 200, items: [['bait', 20]] },
    { offer: '바다 고기 맛을 아나? 선착장 끝에서 고등어 세 마리만 낚아다 주게.', progress: '선착장 끝에서 낚싯대를 던지게.', done: '싱싱하구먼! 바다에는 방어 같은 큰 놈도 산다네.' }),
  Q('l8', '궤짝을 찾아서', 'merchant_beomgol', 4, null, [{ type: 'chest', n: 3 }],
    { xp: 400, gold: 200, items: [['pot_hp2', 3]] },
    { offer: '난리 통에 사람들이 숨겨 둔 궤짝이 들판이며 숲에 널려 있소. 임자 없는 물건이니 세 개만 찾아 열어 보시오. 나한테는 소문만 들려주면 되오.', progress: '큰길에서 벗어난 곳에 있소. 바닷가나 고개 뒤도 살펴보시오.', done: '그런 데 있었단 말이지! 궤짝은 시간이 지나면 다시 생긴다오.' }),
  Q('l9', '별난 놈들', 'smith_beomgol', 6, 'l5', [{ type: 'elite', n: 3 }],
    { xp: 900, gold: 250, items: [['essence', 20]] },
    { offer: '요즘 "날쌘"이니 "사나운"이니 하는 머리글이 붙은 놈들이 돌아다닌다네. 세지만 좋은 장비를 꼭 떨구지. 세 마리만 잡아 보게.', progress: '이름이 금빛인 놈을 찾게.', done: '이 기운 조각을 쓰면 장비에 붙은 옵션을 다시 뽑을 수 있네. "재련"을 고르게.' }),
  Q('l10', '어디선가 소란이', 'chief_naru', 7, null, [{ type: 'event', n: 2 }],
    { xp: 1200, gold: 400, items: [['stone_w', 1], ['stone_a', 1]] },
    { offer: '사냥터 여기저기서 돌발 사건이 벌어진다 하오. 화면에 알림이 뜨면 노란 표시로 달려가 거들어 주시오. 두 번이면 되오.', progress: '사건은 사람이 있는 사냥터 근처에서 벌어진다오.', done: '고맙소. 혼자보다 여럿이 거들면 더 쉽다오.' }),
];
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

// 목표 설명 문구
export function objectiveLabel(o) {
  switch (o.type) {
    case 'kill': return `${MONSTERS[o.target].name} 처치`;
    case 'gather': return o.kind === 'herb' ? '약초 캐기' : o.kind === 'ore' ? '광석 캐기' : o.kind === 'wood' ? '나무 베기' : '채집하기';
    case 'fish': return '물고기 낚기';
    case 'craft': return o.item ? `${ITEMS[o.item].name} 만들기` : '제작하기';
    case 'tradeSell': return '다른 마을에 무역품 팔기';
    case 'enhance': return '장비 강화 성공';
    case 'collect': return `${ITEMS[o.item].name} 가져오기`;
    case 'elite': return '정예 처치';
    case 'chest': return '보물 궤짝 열기';
    case 'event': return '돌발 사건 해결';
    case 'trial': return `산군의 시련 ${o.floor}층 넘기`;
    default: return '';
  }
}
