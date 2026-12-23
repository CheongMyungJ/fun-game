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
//   { type:'dungeon', id?, hard?, n }                  던전 끝까지 깨기
//   { type:'errand', n }                               되풀이 부탁(rep) 들어주기
//   { type:'place'|'sow'|'reap'|'job'|'visit', n }    집에 가구 놓기, 텃밭에 심기·거두기, 동료에게 일 맡기기, 놀러 가기
//   { type:'homelv', lv, n:1 }                          집을 lv 급으로 고쳐 짓기
//   { type:'shadow', n:1 }  제 그림자와 겨뤄 이기기(각성)    { type:'swap', n }  싸우며 무기 바꾸기
//   { type:'tame', n }  들말 길들이기    { type:'feed', n }  말에게 먹이 주기    { type:'ride', n }  말을 타고 달린 거리(m)
// 아래는 들판에 현장이 차려지는 목표다. 앞의 목표를 마쳐야 다음 목표의 현장이 열린다(server/game/errand.js).
//   { type:'track', prop, pts:[[x,z]…], say:[글…], sec?, n:pts 수, label }  자취를 차례로 살핀다. sec 가 있으면 하나를 마친 뒤 그 안에 다음 것에 닿아야 한다
//   { type:'slay', m, name, elite, at:[x,z], n:1 }     이름난 놈 하나. 그 자리에 가면 나타난다
//   { type:'escort', who:{name,look}, path:[[x,z]…], foes:[[길의 어디쯤 0~1, 몬스터, 수]…], n:1 }  길동무를 데려다준다
//   { type:'tail', who, path, n:1 }                    들키지 않고 뒤를 밟는다. 돌아볼 때는 멈춰 서야 한다
//   { type:'riddle', pts, n:pts 수, foe:[몬스터, 수] } 말하는 장승의 수수께끼. 틀리면 요괴가 나온다
//   { type:'steal', prop, pts, n:pts 수, foe, label }  놈들 틈에서 물건을 되찾는다. 집어 들면 둘레의 놈들이 알아챈다
//   { type:'courier', to: NPC id, at:[x,z], sec, frail, foe:[몬스터, 수], n:1, label }  시간 안에 짐을 나른다. 맞으면 금이 가고 무기를 쓰면 떨어뜨린다
//   { type:'defend', at, who:{name, prop|look}, sec, foes:[[몬스터, 수]…], n:1 }  sec 초 동안 지킨다
// 목표가 없는 퀘스트는 turnIn NPC 에게 가서 말을 걸면 완료(심부름/이동).
// giver 에게서 받고 turnIn(없으면 giver)에게 완료한다. reward.items 의 장비는 '고급' 등급으로 지급.
// give 가 있으면 받을 때 그만큼 채워 준다([[아이템, 개수]…]).
// rep 가 있으면 날마다 한 번씩 다시 받을 수 있는 부탁이다. 보상은 rep(다음 레벨까지의 경험치에 대한 비율)와 받는 사람의 레벨로 정한다.
import { MONSTERS } from './monsters.js';
import { ITEMS } from './items.js';
import { NPC_BY_ID } from './world.js';
import { xpToNext } from './formulas.js';
import { MAX_LEVEL } from './constants.js';
import { DUNGEONS } from './dungeons.js';
import { HOMES } from './home.js';

const Q = (id, name, giver, lv, prereq, obj, reward, text, turnIn, rep = 0) =>
  ({ id, name, giver, turnIn: turnIn || giver, lv, prereq, obj, reward, ...text, rep });

export const QUESTS = [
  Q('m1', '범골의 새내기', 'chief_beomgol', 1, null, [{ type: 'kill', target: 'imp', n: 5 }],
    { xp: 70, gold: 30, items: [['pot_hp1', 5]] },
    { offer: '어서 오게. 요즘 들판에 새끼 도깨비들이 장난이 심하네. 솜씨도 볼 겸 다섯 마리만 혼내 주겠나?', progress: '마을 북쪽 들판에 가면 새끼 도깨비가 보일 걸세.', done: '허허, 제법이구먼! 이건 수고비일세.' }),
  Q('m2', '멧돼지 소동', 'chief_beomgol', 2, 'm1', [{ type: 'kill', target: 'boar', n: 3 },
    { type: 'defend', at: [-150, 228], who: { name: '허수아비', prop: 'scarecrow' }, sec: 40, foes: [['boar', 2]], label: '허수아비 밭 지키기', n: 1 }],
    { xp: 200, gold: 60, items: [['a_head_1', 1]] },
    { offer: '서쪽 밭을 멧돼지 떼가 다 파헤쳐 놓았네. 몇 마리 쫓아낸 다음, 밭 가운데 허수아비를 잠깐만 지켜 주게. 그것마저 쓰러지면 올해 농사는 끝일세.', progress: '돌진할 때 붉은 표시가 보이면 옆으로 구르게. 허수아비 옆의 징을 치면 놈들이 몰려올 걸세.', done: '덕분에 올해 농사는 살렸네. 이 투구를 쓰게.' }),
  Q('m3', '늑대 숲의 울음', 'chief_beomgol', 4, 'm2', [{ type: 'track', prop: 'trace', pts: [[-165, 120], [-185, 88], [-222, 66], [-240, 30]], label: '늑대의 자취 쫓기',
      say: ['발자국이 유난히 크다. 북서쪽 숲으로 이어진다.', '소나무 껍질에 깊은 발톱 자국. 놈은 서쪽으로 갔다.', '핏자국과 부러진 화살. 한쪽 눈을 맞은 모양이다. 북쪽이다.', '털이 아직 따뜻하다. 바로 이 앞이다!'], n: 4 },
    { type: 'slay', m: 'wolf', name: '애꾸눈', elite: 'swift', at: [-232, -2], n: 1 }],
    { xp: 520, gold: 120, items: [['a_feet_2', 1]] },
    { offer: '밤마다 서쪽 소나무 숲에서 늑대 울음이 들리네. 한 놈이 무리를 이끈다더군. 나무꾼이 화살로 한쪽 눈을 맞혔다는데, 그 자취를 밟아 우두머리를 찾아 주게.', progress: '숲 어귀에서 자취를 찾아보게. 자취 하나가 다음 자취를 일러 줄 걸세.', done: '애꾸눈을 잡았다고! 이제 나무꾼들도 한시름 놓겠구먼.' }),
  Q('m4', '해오름 나루로', 'chief_beomgol', 6, 'm3', [],
    { xp: 300, gold: 100, items: [['pot_hp2', 3]] },
    { offer: '동쪽 해오름 나루의 선주 해랑이 사람을 찾는다는구먼. 동쪽 길로 다리를 건너 쭉 가면 나루일세. 내 이름을 대게.', progress: '동쪽 길로 다리를 건너 계속 가게.', done: '범골 촌장님이 보내셨다고? 마침 잘 왔소!' }, 'chief_naru'),
  Q('m5', '도깨비 터', 'chief_naru', 7, 'm4', [{ type: 'steal', prop: 'sack', pts: [[178, -66], [205, -58], [222, -88], [196, -108]], foe: 'dokkaebi', label: '빼앗긴 봇짐 되찾기', n: 4 },
    { type: 'kill', target: 'dokkaebi', n: 4 }],
    { xp: 1100, gold: 220, items: [['stone_w', 1]] },
    { offer: '나루 북서쪽 대나무 숲에 도깨비들이 터를 잡고 짐꾼들의 봇짐을 털어 갔소. 숲 여기저기에 쌓아 두었다 하니 네 개만 되찾아 주시오. 집어 드는 순간 놈들이 알아챌 거요.', progress: '봇짐을 챙기는 동안 맞으면 놓치오. 둘레를 먼저 살피시오.', done: '짐이 돌아왔구려! 이 영석은 무기 강화에 쓰시오.' }),
  Q('m6', '두억시니', 'chief_naru', 9, 'm5', [{ type: 'kill', target: 'dokkaebi_boss', n: 1 }],
    { xp: 2400, gold: 500, items: [['stone_w', 2], ['stone_a', 2]] },
    { offer: '도깨비들의 우두머리 두억시니가 대나무 숲 깊은 곳에 있소. 혼자는 벅찰 테니 동료를 구해 가시오.', progress: '두억시니가 뛰어오르면 바닥의 붉은 원 밖으로 피하시오.', done: '두억시니를 잡다니! 나루의 은인이오.' }),
  Q('m7', '장승 고개의 저주', 'chief_beomgol', 8, 'm4', [{ type: 'riddle', pts: [[-62, -10], [-88, -48], [-52, -84]], foe: ['jangseung', 1], label: '장승의 수수께끼 풀기', n: 3 },
    { type: 'kill', target: 'jangseung', n: 4 }],
    { xp: 1500, gold: 260, items: [['a_acc_2', 1]] },
    { offer: '북쪽 고개의 장승들이 검은 기운에 씌어 움직인다네. 아직 정신이 남은 장승 셋이 길 가는 사람에게 수수께끼를 낸다더군. 답을 맞히면 제정신을 찾는다니, 한번 가 보게.', progress: '틀리면 성을 내니 잘 생각하고 답하게. 북쪽 길을 따라가면 장승 고개일세.', done: '고맙네. 언덕의 기운이 날로 짙어져 걱정이구먼.' }),
  Q('m8', '구름재 산채로', 'chief_naru', 10, 'm6', [{ type: 'escort', who: { name: '짐꾼 덕구', look: 'merchant' }, path: [[-200, 50], [-245, -50], [-286, -124]], foes: [[0.3, 'wolf', 2], [0.68, 'wolf', 3]], label: '덕구와 함께 산길 오르기', n: 1 }],
    { xp: 610, gold: 200, items: [['pot_hp2', 5]] },
    { offer: '북서쪽 산중에 구름재 산채가 있소. 그곳 두령 장백이 호랑이언덕의 변고를 쫓고 있다 하오. 마침 산채로 쌀을 지고 가는 짐꾼 덕구가 늑대 숲에서 발이 묶였다니, 함께 올라가 주시오.', progress: '범골 서쪽 길을 따라가면 늑대 숲 한가운데에 덕구가 있소. 곁에서 멀어지면 덕구가 멈춰 서오.', done: '덕구를 데려온 게 너냐? 나루에서 여기까지, 쓸 만한 자로군.' }, 'chief_sanchae'),
  Q('m9', '여우고개', 'chief_sanchae', 11, 'm8', [{ type: 'tail', who: { name: '수상한 나그네', look: 'villager_f' }, path: [[-291, -212], [-262, -236], [-240, -255], [-222, -266]], label: '나그네의 뒤 밟기', n: 1 },
    { type: 'slay', m: 'fox', name: '둔갑한', elite: 'swift', at: [-214, -272], n: 1 }, { type: 'kill', target: 'fox', n: 4 }],
    { xp: 3200, gold: 420, items: [['stone_a', 2]] },
    { offer: '산채에 드나드는 나그네가 하나 있는데, 그림자에 꼬리가 비친다는 말이 돈다. 산채 북쪽 길목에서 기다렸다가 몰래 뒤를 밟아라. 놈이 돌아볼 때는 꼼짝도 하지 마라.', progress: '너무 붙으면 들키고, 너무 떨어지면 놓친다. 돌아보려 하면 멈춰 서라.', done: '역시 여우였군. 실력이 진짜구나.' }),
  Q('m10', '천년 구미호', 'chief_sanchae', 13, 'm9', [{ type: 'kill', target: 'gumiho', n: 1 }],
    { xp: 7600, gold: 1200, items: [['stone_w', 3], ['stone_a', 3]] },
    { offer: '여우고개 깊은 곳에 꼬리 아홉 달린 구미호가 산다. 흑호의 기운을 받아 미쳐 날뛰고 있지. 놈을 쓰러뜨려라.', progress: '여우불이 부채꼴로 날아온다. 사이로 파고들어라.', done: '구미호를 잡았다고! 산채가 술렁이겠군.' }),
  Q('m11', '이무기 늪', 'chief_naru', 13, 'm8', [{ type: 'track', prop: 'beacon', pts: [[232, -104], [238, -138], [250, -172], [258, -205], [262, -238]], sec: 26, label: '늪길에 등불 밝히기',
      say: ['첫 등불이 켜졌다. 불이 꺼지기 전에 북쪽 등대로!', '둘째 등불. 물가를 따라 더 깊이.', '셋째 등불. 이무기들이 불빛을 싫어한다.', '넷째 등불. 하나 남았다!', '늪길이 끝까지 환해졌다.'], n: 5 },
    { type: 'kill', target: 'imugi', n: 5 }],
    { xp: 4440, gold: 480, items: [['pot_hp3', 3]] },
    { offer: '도깨비 터 북쪽 늪에 이무기가 늘어 밤길을 다닐 수가 없소. 늪길의 등대 다섯에 불을 밝혀 주시오. 기름이 적어 하나가 꺼지기 전에 다음 것을 켜야 하오.', progress: '등대는 도깨비 터 북쪽 길에서 시작해 늪 안쪽으로 이어지오. 스물여섯 셀 동안 다음 등대에 닿으시오.', done: '나루에서도 불빛이 보이더이다. 늪길이 한결 안전해졌소.' }),
  Q('m12', '옛 성터의 병사들', 'chief_sanchae', 15, 'm10', [{ type: 'defend', at: [168, -312], who: { name: '서생 윤필', look: 'trader' }, sec: 70, foes: [['statue', 1], ['statue', 2]], label: '비문을 베끼는 서생 지키기', n: 1 },
    { type: 'kill', target: 'statue', n: 5 }],
    { xp: 6890, gold: 700, items: [['stone_w', 2]] },
    { offer: '언덕 동쪽 옛 성터의 석상들이 깨어났다. 그런데 서생 하나가 그 난리 통에 비문을 베끼겠다고 들어갔다지 뭐냐. 비문에 흑호의 내력이 적혀 있다니, 다 베낄 때까지 지켜 줘라.', progress: '서생은 성터 남동쪽 어귀에 있다. 석상은 느리지만 한 방이 무겁다.', done: '비문은 잘 받았다. "산군이 물들면 언덕이 운다"…. 이제 남은 건 언덕뿐이다.' }),
  Q('m13', '호랑이언덕의 그림자', 'chief_sanchae', 17, 'm12', [{ type: 'track', prop: 'beacon', pts: [[-46, -196], [-96, -262], [-34, -338]], sec: 40, label: '언덕 둘레에 봉화 올리기',
      say: ['첫 봉화가 올랐다. 산채에서 북을 울린다. 서쪽 기슭으로!', '둘째 봉화. 북쪽 기슭 하나가 남았다.', '세 봉화가 언덕을 에워쌌다. 먹범들이 불빛을 피해 흩어진다.'], n: 3 },
    { type: 'kill', target: 'shadowtiger', n: 6 }],
    { xp: 10600, gold: 1000, items: [['stone_w', 3], ['stone_a', 3]] },
    { offer: '호랑이언덕 기슭을 먹범들이 지키고 있다. 흑호의 그림자에서 태어난 놈들이라 불빛을 꺼린다. 기슭 세 곳에 봉화를 올려라. 하나가 사그라들기 전에 다음 것을 올려야 한다.', progress: '남서쪽 기슭에서 시작해 서쪽, 북쪽으로 돌아라. 싸우느라 멈추면 불이 꺼진다.', done: '길이 열렸다. 정상에 흑호가 있다.' }),
  Q('m14', '흑호', 'chief_sanchae', 19, 'm13', [{ type: 'kill', target: 'heukho', n: 1 }],
    { xp: 27710, gold: 5000, items: [['a_acc_5', 1], ['food_feast', 3]] },
    { offer: '본디 이 땅을 지키던 산군이 검은 기운에 물들어 흑호가 되었다. 정상의 산신각 앞에서 놈을 쓰러뜨리고 언덕을 되찾아라. 반드시 동료와 함께 가라.', progress: '포효할 때는 멀리 물러나고, 돌진은 옆으로 피해라.', done: '해냈구나…! 이제 호랑이언덕에 다시 해가 들겠지. 네 이름은 이 땅에 오래 남을 것이다.' }),

  Q('m15', '언덕 너머', 'chief_sanchae', 20, 'm14', [{ type: 'escort', who: { name: '무녀 연화', look: 'shaman' }, path: [[-172, -320], [-155, -345], [-100, -390], [-92, -394]], foes: [[0.28, 'yacha', 1], [0.62, 'yacha', 2]], label: '연화를 저승 어귀까지 데려가기', n: 1 },
    { type: 'kill', target: 'yacha', n: 5 }],
    { xp: 22600, gold: 1800, items: [['stone_w', 4]] },
    { offer: '흑호가 쓰러졌는데도 검은 기운이 가시지 않는다. 언덕 북쪽 너머, 저승 어귀에서 야차들이 넘어오고 있다. 무녀 연화가 그곳에 금줄을 치겠다고 먼저 떠났다. 곁을 지켜 다오.', progress: '연화는 여우고개 북동쪽 길에서 기다린다. 야차는 한 번 휘두르고 바로 내려찍는다.', done: '야차가 문지기였다고? 그럼 문 안쪽에 누가 있다는 말이군.' }),
  Q('m16', '올려다볼수록 커지는 것', 'chief_sanchae', 22, 'm15', [{ type: 'defend', at: [44, -398], who: { name: '혼불 등롱', prop: 'lantern' }, sec: 75, foes: [['geuseundae', 1], ['geuseundae', 2]], label: '혼불 등롱 지키기', n: 1 },
    { type: 'kill', target: 'geuseundae', n: 6 }],
    { xp: 32160, gold: 2200, items: [['stone_a', 4]] },
    { offer: '어둠 속에서 올려다볼수록 커지는 귀신, 그슨대다. 놈들은 빛을 못 견딘다. 저승 어귀 동쪽에 연화가 걸어 둔 혼불 등롱이 있다. 불이 다 자랄 때까지 지켜라.', progress: '발밑이 붉어지면 멈추지 말고 계속 움직여라. 놈은 네가 선 자리만 노린다.', done: '겁먹지 않고 똑바로 보았구나. 잘했다.' }),
  Q('m17', '해를 물려던 개', 'chief_sanchae', 24, 'm16', [{ type: 'track', prop: 'ember', pts: [[60, -392], [24, -398], [-14, -404], [-46, -428]], label: '타다 남은 불씨 쫓기',
      say: ['땅이 아직 뜨겁다. 불씨가 서쪽으로 떨어져 있다.', '이빨 자국이 난 해 조각. 삼키지는 못했다.', '불개 여럿이 한 놈을 따라간 자국이다.', '숨소리가 들린다. 바닷가 쪽이다!'], n: 4 },
    { type: 'slay', m: 'bulgae', name: '해를 문', elite: 'fierce', at: [-58, -446], n: 1 }, { type: 'elite', n: 2 }],
    { xp: 45150, gold: 2800, items: [['stone_w', 5], ['stone_a', 5]] },
    { offer: '불개가 하늘의 해를 물어 오라는 명을 받았다더군. 명을 내린 놈이 곧 우리가 찾는 놈이다. 놈들이 흘린 불씨를 따라가 해를 문 놈을 찾아라. 앞을 막는 센 놈들도 치워라.', progress: '불씨는 저승 어귀 동쪽 끝에서 시작된다. 이름 앞에 별난 머리글이 붙은 놈이 정예다.', done: '강철이…. 용이 되지 못해 온 땅을 말려 버린다는 그놈이었나.' }),
  Q('m18', '강철이', 'chief_sanchae', 26, 'm17', [{ type: 'kill', target: 'gangcheori', n: 1 }],
    { xp: 92600, gold: 9000, items: [['a_acc_6', 1], ['food_feast', 5]] },
    { offer: '강철이가 지나간 가을은 봄과 같다는 말이 있다. 거둘 것이 하나도 남지 않으니까. 저승 어귀 끝, 바닷가에 놈이 똬리를 틀고 있다. 이 땅의 마지막 싸움이 될 게다.', progress: '포효하면 놈의 발치로 파고들어라. 거기만 안전하다.', done: '비가 온다…! 네가 이 땅에 비를 돌려주었다.' }),
  Q('m19', '산군의 자리', 'chief_sanchae', 28, 'm18', [{ type: 'trial', floor: 25, n: 1 }],
    { xp: 94640, gold: 15000, items: [['essence', 150], ['gang_scale', 1]] },
    { offer: '흑호도 강철이도 사라졌으니 산군의 자리가 비었다. 범골의 무녀 연화가 너를 찾더군. 산군의 시련을 스물다섯 층까지 오르면 산이 너를 알아볼 거라 했다.', progress: '연화에게 말을 걸거나 메뉴의 시련에서 들어갈 수 있다.', done: '방울이 울렸어요. 산이 당신을 받아들였습니다. 이제 이 언덕의 산군은 당신이에요.' }, 'shaman_beomgol'),

  // 시련
  Q('t1', '무녀의 시험', 'shaman_beomgol', 5, null, [{ type: 'trial', floor: 3, n: 1 }],
    { xp: 500, gold: 150, items: [['essence', 10]] },
    { offer: '산군께서 새 사람을 시험하고 싶어 하세요. 제단에 올라 세 층만 넘어 보시겠어요? 층을 넘을 때마다 가호를 하나씩 내려 주실 거예요.', progress: '저에게 말을 걸거나 메뉴의 시련을 누르면 제단으로 보내 드려요.', done: '무사히 돌아오셨군요. 이 기운 조각은 대장장이에게 가져가면 장비의 옵션을 바꿀 수 있답니다.' }),
  Q('t2', '두 번째 관문', 'shaman_beomgol', 10, 't1', [{ type: 'trial', floor: 10, n: 1 }],
    { xp: 3030, gold: 600, items: [['essence', 25], ['stone_w', 2], ['stone_a', 2]] },
    { offer: '다섯 층마다 우두머리의 환영이 나타나요. 자세 게이지를 채워 무너뜨리면 빈틈이 생기니, 그때 몰아치세요. 열 층까지 가 보시겠어요?', progress: '우두머리의 노란 게이지가 가득 차면 잠깐 쓰러져요.', done: '산군께서 흡족해하시네요.' }),
  Q('t3', '구름 위의 층', 'shaman_beomgol', 18, 't2', [{ type: 'trial', floor: 20, n: 1 }],
    { xp: 20340, gold: 2500, items: [['essence', 60], ['jade', 5]] },
    { offer: '스무 층 위는 구름보다 높아요. 가호를 잘 골라 하나의 길로 엮어야 오를 수 있답니다.', progress: '비슷한 결의 가호를 겹치면 훨씬 세져요.', done: '이제 당신의 이름이 제단 기둥에 새겨졌어요.' }),

  // 각성: 둘째 무기를 얻는 길. 셋째 임무에서 제 그림자와 겨룬다(shared/awaken.js)
  Q('k1', '따로 걷는 그림자', 'shaman_beomgol', 20, null, [{ type: 'track', prop: 'trace', pts: [[-34, -150], [-58, -186], [-40, -224], [2, -238]], label: '내 그림자의 발자국 쫓기',
      say: ['발자국이 내 것과 똑같다. 그런데 나는 여기를 지난 적이 없다.', '풀이 한 줄로 베여 있다. 내가 쓰는 무기로는 이렇게 베이지 않는다.', '발자국이 갑자기 끊겼다가 저만치서 다시 이어진다.', '산신각 앞에서 자취가 사라졌다. 먹물 같은 것이 묻어 있다.'], n: 4 },
    { type: 'kill', target: 'shadowtiger', n: 6 }],
    { xp: 9000, gold: 1200, items: [['essence', 15]] },
    { offer: '요즘 언덕에서 당신을 봤다는 사람이 많아요. 그런데 그때 당신은 여기 있었지요. 그림자가 따로 걷기 시작한 거예요. 산신각으로 가는 길에 남은 발자국을 살펴봐 주세요.', progress: '언덕 남쪽 길에서 발자국이 시작돼요. 먹범들이 그 냄새를 맡고 모여들었으니 조심하세요.', done: '먹물이 묻었군요. 틀림없어요. 당신 안에 아직 꺼내지 않은 힘이 밖으로 나와 걷고 있는 거예요.' }),
  Q('k2', '넋불에 달군 쇠', 'shaman_beomgol', 20, 'k1', [{ type: 'defend', at: [20, -236], who: { name: '넋불 화로', prop: 'lantern' }, sec: 70, foes: [['shadowtiger', 1], ['shadowtiger', 2]], label: '넋불 화로 지키기', n: 1 },
    { type: 'collect', item: 'iron_ingot', n: 6 }],
    { xp: 9500, gold: 1500, items: [['stone_w', 3]] },
    { offer: '그림자를 불러 세우려면 그것이 쥘 무기가 있어야 해요. 산신각 옆에 넋불 화로를 피워 두었으니 다 타오를 때까지 지켜 주세요. 무쇠 덩이 여섯 개도 필요해요.', progress: '무쇠 덩이는 대장간에서 만들 수 있어요. 화로가 꺼지면 처음부터 다시 피워야 해요.', done: '쇠가 스스로 모양을 바꾸고 있어요. 어떤 무기가 될지는 당신의 그림자만 알아요.' }),
  Q('k3', '그림자 겨루기', 'shaman_beomgol', 20, 'k2', [{ type: 'shadow', n: 1 }],
    { xp: 12000, gold: 2500, items: [['essence', 30], ['jade', 3]], awk: 1 },
    { offer: '준비가 됐어요. 제단에 오르면 당신의 그림자가 새 무기를 들고 기다릴 거예요. 저것은 딱 당신만큼 강해요. 혼자서 넘어야 해요.', progress: '저에게 말을 걸면 제단으로 보내 드려요. 그림자가 기울면 손에서 무기를 빼앗으세요.', done: '그림자가 발밑으로 돌아왔네요. 이제 그 무기는 당신 것이에요. 싸우면서 마음껏 바꿔 쥐어 보세요.' }),
  Q('k4', '두 무기의 길', 'shaman_beomgol', 21, 'k3', [{ type: 'swap', n: 25 }, { type: 'elite', n: 3 }],
    { xp: 14000, gold: 3000, items: [['essence', 40], ['stone_w', 4], ['stone_a', 4]] },
    { offer: '무기를 바꿔 쥐는 순간이 가장 날카로운 순간이에요. 바꾼 뒤 3초 동안은 기술이 훨씬 세지거든요. 몸에 익을 때까지 겨뤄 보세요.', progress: '한쪽 무기의 기술을 다 쓰면 바꿔 쥐고, 다른 쪽 기술을 이어 쓰세요.', done: '이제 물 흐르듯 이어지네요. 당신의 그림자도 흐뭇해하고 있어요.' }),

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

  // 던전
  Q('d1', '절터의 종소리', 'shaman_beomgol', 12, null, [{ type: 'dungeon', id: 'temple', n: 1 }],
    { xp: 4040, gold: 700, items: [['stone_w', 2], ['stone_a', 2]] },
    { offer: '안개 바다 쪽에서 밤마다 종소리가 들려요. 오래전에 가라앉은 절터에서 나는 소리예요. 누가 종을 치는지 보고 와 주시겠어요?', progress: '메뉴의 던전에서 「잊힌 절터」로 들어갈 수 있어요. 혼자서도, 넷이서도 갈 수 있답니다.', done: '돌부처가 혼자 종을 지키고 있었군요…. 이제 편히 쉬겠네요.' }),
  Q('d2', '용왕이 떠난 자리', 'chief_naru', 18, 'd1', [{ type: 'dungeon', id: 'palace', n: 1 }],
    { xp: 12210, gold: 1500, items: [['stone_w', 3], ['stone_a', 3], ['jade', 3]] },
    { offer: '그물에 용궁 기왓장이 걸려 올라오오. 바다 밑 궁궐이 가라앉고 있다는 말이지. 새우 병졸들이 어선까지 덮치니, 안에 무슨 일이 있는지 봐 주시오.', progress: '물이 차오르면 빛나는 물방울 안으로 들어가시오. 메뉴의 던전에서 갈 수 있소.', done: '자라 장수가 주인을 기다리고 있었다…. 딱한 노릇이오.' }),
  Q('d3', '쇠를 먹는 짐승', 'smith_sanchae', 25, 'd2', [{ type: 'dungeon', id: 'forge', n: 1 }],
    { xp: 36590, gold: 3500, items: [['stone_w', 5], ['stone_a', 5]] },
    { offer: '밤새 모루가 사라졌어. 이빨 자국을 남기고 말이야! 저승 대장간에 쇠를 먹는 짐승이 산다더니 그놈이 여기까지 온 거야. 가서 혼쭐을 내 줘.', progress: '놈이 쇠말뚝을 먹기 전에 불씨로 달궈 둬. 뜨거운 쇠는 못 삼킨다고. 메뉴의 던전에서 갈 수 있어.', done: '모루 조각을 찾아왔구나! 이걸로 다시 벼리면 돼.' }),
  Q('d4', '어려운 길', 'chief_sanchae', 28, 'd3', [{ type: 'dungeon', hard: 1, n: 3 }],
    { xp: 63090, gold: 9000, items: [['essence', 120], ['stone_w', 6], ['stone_a', 6]] },
    { offer: '세 곳을 다 돌아보았다지? 그곳들은 달이 차면 훨씬 사나워진다. 어려운 던전을 세 번 깨고 오면 네 솜씨를 인정하지.', progress: '메뉴의 던전에서 어려움을 고르면 된다. 같은 곳을 되풀이해도 된다.', done: '이제 너보다 던전을 잘 아는 자는 없겠군.' }),

  // 마을 사람들의 부탁
  Q('l11', '식기 전에', 'tavern_beomgol', 3, null, [{ type: 'courier', to: 'fisher_lake', at: [-22, 202], sec: 60, frail: 3, foe: ['imp', 2], label: '강 영감에게 국밥 나르기', n: 1 }],
    { xp: 260, gold: 90, items: [['food_fish', 2]] },
    { offer: '달못의 강 영감이 새벽부터 굶고 있대요. 이 국밥 좀 갖다줄래요? 식으면 맛이 없으니 예순 셀 동안에요. 아, 한 손이 묶이니 무기는 못 써요!', progress: '가게 앞의 짐을 들고 달못까지 뛰어요. 도깨비가 덤비면 싸우지 말고 구르면서 피해요.', done: '허허, 아직 김이 나는구먼! 살 것 같네.' }, 'fisher_lake'),

  Q('h1', '바람을 길들이는 법', 'groom_beomgol', 5, null, [{ type: 'tame', n: 1 }],
    { xp: 450, gold: 120, items: [['carrot', 6]] },
    { give: [['carrot', 3]], offer: '들판에 임자 없는 말들이 산다네. 뛰어가면 놀라 달아나니 살금살금 다가가야 해. 고삐를 쥐면 표시가 풀빛 칸에 들 때 당기게. 이 홍당무를 내밀면 한결 얌전할 걸세.', progress: '범골 남동쪽 강가 풀밭이나 남서쪽 바닷가에 가 보게. 조이스틱을 살짝만 밀면 살금살금 걷는다네.', done: '허, 눈빛이 좋은 놈일세! 이제 이 녀석은 자네 식구야.' }),
  Q('h2', '말과 한 식구', 'groom_beomgol', 5, 'h1', [{ type: 'ride', n: 600 }, { type: 'feed', n: 1 }],
    { xp: 500, gold: 150, items: [['carrot', 12]] },
    { offer: '길만 들였다고 다가 아니야. 등에 올라 실컷 달리게 해 주고, 돌아와서는 손수 먹여 보게. 그래야 정이 들고 쑥쑥 자란다네.', progress: '말 버튼을 누르면 부를 수 있네. 먹이는 "마구간"에서 주게.', done: '벌써 자네만 졸졸 따라다니는구먼. 잘 키우면 안장도 좋은 걸로 바뀔 걸세.' }),

  // 동료를 만나는 이야기. reward.mate 가 있으면 마칠 때 그 사람이 따라나선다(mates.js). who.mate 는 그 사람의 모습
  Q('f1', '돌아오지 않는 사냥꾼', 'chief_beomgol', 3, 'm1', [{ type: 'track', prop: 'trace', pts: [[-64, 160], [-92, 138], [-112, 112]], label: '솔이의 발자취 쫓기',
      say: ['새털 깃이 달린 화살 하나. 솔이의 것이다.', '발자국이 한쪽만 깊다. 다리를 다친 모양이다.', '풀숲에서 목소리가 들린다. “거기 누구야? 나 안 울었어!”'], n: 3 },
    { type: 'defend', at: [-128, 92], who: { name: '솔이', mate: 'sol' }, sec: 32, foes: [['wolf', 1], ['wolf', 2]], label: '덫에 걸린 솔이 지키기', n: 1 }],
    { xp: 260, gold: 70, items: [['pot_hp1', 3], ['food_ssuk', 1]], mate: 'sol' },
    { offer: '늑대 숲으로 사냥 간 솔이가 이틀째 돌아오지 않네. 활 솜씨는 좋은데 어린 짐승만 보면 정신을 못 차리는 녀석이라… 발자취를 따라가 데려와 주겠나?', progress: '마을 북서쪽 풀밭에서 발자취가 시작되네. 솔이를 찾거든 덫을 풀 동안 늑대를 막아 주게.', done: '무사했구먼! 저 녀석, 자네한테 은혜를 갚겠다고 벌써 짐을 싸 들고 왔네. 데리고 다녀 주게나.' }),
  Q('f2', '밥값은 해야지', 'chief_sanchae', 9, null, [{ type: 'defend', at: [-262, -214], who: { name: '바우', mate: 'bawu', hp: 22 }, sec: 45, foes: [['wolf', 2], ['jangseung', 1]], label: '고개를 막아선 바우 거들기', n: 1 },
    { type: 'collect', item: 'food_fish', n: 3 }],
    { xp: 1300, gold: 260, items: [['pot_hp2', 3]], mate: 'bawu' },
    { offer: '우리 막내 바우가 밥만 축낸다는 소리를 듣더니, 고개를 혼자 막겠다고 나가 버렸소. 힘은 장사지만 혼자는 무리요. 좀 거들어 주시오. 아, 생선구이 셋도 구해다 주시오. 배가 고프면 꼼짝도 안 하는 놈이라.', progress: '바우는 산채 남동쪽 고개에 있소. 생선구이는 주모에게 배우면 되고.', done: '하하, 셋을 한입에! 저놈이 저렇게 웃는 건 처음 보오. 세상 구경 좀 시켜 주시오. 밥값은 할 거요.' }),
  Q('f3', '물가의 등불', 'chief_naru', 12, null, [{ type: 'escort', who: { name: '여울', mate: 'yeoul' }, path: [[176, 160], [214, 142], [250, 125], [292, 110], [330, 98]], foes: [[0.22, 'dokkaebi', 2], [0.5, 'imp', 3], [0.78, 'dokkaebi', 2]], label: '여울을 나루까지 데려오기', n: 1 }],
    { xp: 2300, gold: 380, items: [['pot_mp2', 3], ['food_insam', 1]], mate: 'yeoul' },
    { offer: '견습 무녀 여울이 다리 건너 물가에 등불을 올리러 갔는데, 돌아오는 길을 도깨비들이 막았다 하오. 그 아이 손에 나은 뱃사람이 한둘이 아니오. 무사히 데려와 주시오.', progress: '여울은 서쪽 다리 앞에서 기다리고 있소. 길을 따라 나루로 오면 되오.', done: '다친 데는 없소? …허허, 오히려 자네를 고쳐 주었다고. 여울이 자네를 따라가 보고 싶다는구려. 물이 그러라 했다나.' }),
  Q('f4', '곳간의 그림자', 'trader_beomgol', 16, null, [{ type: 'tail', who: { name: '밤손님', mate: 'geumeum' }, path: [[-62, 182], [-92, 150], [-122, 118], [-150, 92]], label: '밤손님의 뒤 밟기', n: 1 },
    { type: 'slay', m: 'dokkaebi', name: '곳간 훑는', elite: 'swift', at: [-168, 66], n: 1 }],
    { xp: 3600, gold: 520, items: [['pot_hp2', 3], ['food_jeon', 1]], mate: 'geumeum' },
    { offer: '밤마다 곳간에서 쌀이 사라지는데, 이튿날이면 가난한 집 문 앞에 쌀자루가 놓여 있다오. 그런데 요즘은 자루째 빼앗아 가는 놈이 따로 있는 모양이오. 어찌 된 일인지 조용히 뒤를 밟아 봐 주시오.', progress: '마을 서쪽 길에 그림자가 보일 거요. 돌아볼 때는 꼼짝도 마시오. 자루를 가로채는 놈이 따로 있거든 혼내 주고.', done: '역시 그 친구였구려. 사실은 진작 알고 있었소. 열쇠를 안 바꾼 걸 보면 모르겠소? 그믐이 자네한테 빚을 졌다며 밖에서 기다린다오.' }),

  // 우리 집. reward.home 이면 집을 얻고, reward.furn 은 가구 보관함으로 들어간다
  Q('o1', '비어 있는 집', 'carpenter_beomgol', 6, null, [{ type: 'gather', kind: 'wood', n: 5 }, { type: 'slay', m: 'imp', name: '빈집에 눌러앉은', elite: 'sturdy', at: [14, 146], n: 1 }],
    { xp: 520, gold: 150, items: [['food_ssuk', 2]], home: 1 },
    { offer: '이 집 주인은 배를 타고 떠나 돌아오지 않았다네. 비워 두면 집도 늙어. 자네가 들어와 살 텐가? 다만 새끼 도깨비 한 놈이 제집인 양 드나들어서 말이야.', progress: '기둥을 갈아 끼울 나무부터 다섯 번 베어 오게. 그러면 놈이 집터 서쪽 풀밭에 나타날 걸세.', done: '기둥도 새로 세웠고 지붕도 이었네. 오늘부터 자네 집일세. 대문을 열고 들어가 보게!' }),
  Q('o2', '사람 사는 냄새', 'carpenter_beomgol', 6, 'o1', [{ type: 'place', n: 4 }, { type: 'sow', n: 2 }],
    { xp: 600, gold: 200, items: [['pine_log', 12]], furn: [['bench', 1], ['fence', 2]] },
    { offer: '집은 있는데 살림이 없구먼. 보관함에 가구 몇 점을 넣어 두었으니 마음대로 놓아 보게. 텃밭도 놀리지 말고.', progress: '집 안에서 "꾸미기"를 누르면 가구를 놓을 수 있네. 텃밭은 마당 오른편일세.', done: '이제야 굴뚝에서 연기가 나는구먼. 평상 하나 짜 두었으니 마당에 놓게.' }),
  Q('o3', '일손을 빌리다', 'carpenter_beomgol', 8, 'o2', [{ type: 'job', n: 2 }, { type: 'reap', n: 3 }],
    { xp: 1100, gold: 300, items: [['iron_ingot', 6]], furn: [['jars', 1]] },
    { offer: '자네 집에서 쉬는 동료가 있더구먼. 놀리느니 일을 맡겨 보게. 자네가 딴 데 가 있어도 알아서 해 놓는다네.', progress: '우리 집 창의 "동료 일"에서 맡기면 되네. 몇 시간 뒤에 받으러 오게.', done: '식구가 늘면 살림도 느는 법이지. 장독 몇 개 가져왔네.' }),
  Q('o4', '기와를 얹다', 'carpenter_beomgol', 12, 'o2', [{ type: 'homelv', lv: 2, n: 1 }],
    { xp: 2600, gold: 700, items: [['jade', 2]], furn: [['stonelamp', 2]] },
    { offer: '초가는 해마다 지붕을 이어야 해. 이참에 기와를 얹지 않겠나? 재료만 모아 오면 내가 고쳐 지어 줌세.', progress: '우리 집 창에서 고쳐 지을 수 있네. 가구도 텃밭도 더 놓을 수 있어.', done: '번듯하구먼! 대문 앞에 석등 한 쌍을 세워 두게.' }),
  Q('o5', '대들보에 새긴 이름', 'carpenter_beomgol', 20, 'o4', [{ type: 'homelv', lv: 3, n: 1 }],
    { xp: 22000, gold: 2500, items: [['essence', 60]], furn: [['maehwa', 1], ['pond', 1]] },
    { offer: '내가 평생 마지막으로 지을 집은 자네 집이면 좋겠네. 단청을 올리고 처마에 풍경을 달 걸세. 대들보에는 자네 이름을 새기고.', progress: '재료가 만만찮을 걸세. 서두르지 말게. 좋은 집은 천천히 짓는 법이야.', done: '…다 되었네. 이 집은 나보다 오래 살 걸세. 연못은 내 선물이야.' }),

  // 날마다 다시 받을 수 있는 부탁(rep). 몬스터는 받는 사람의 레벨에 맞춘다
  Q('r1', '급한 전갈', 'tavern_sanchae', 9, null, [{ type: 'courier', to: 'tavern_beomgol', at: [-312, -160], sec: 150, frail: 4, foe: ['wolf', 2], label: '범골 주모에게 술독 나르기', n: 1 }],
    { items: [['pot_hp2', 3]] },
    { offer: '범골 주모한테 줄 술독이 있는데, 짐꾼이 다리를 삐었지 뭐야. 산길로 달려가 줘. 깨뜨리면 처음부터야!', progress: '산채 어귀의 짐을 들고 서쪽 길로 내려가. 네 번 맞으면 술독이 깨져.', done: '아유, 하나도 안 깨졌네! 고마워요.' }, 'tavern_beomgol', 0.2),
  Q('r2', '숯가마 지키기', 'trader_sanchae', 10, null, [{ type: 'defend', at: [-262, -118], who: { name: '숯가마', prop: 'kiln' }, sec: 65, foes: [['wolf', 2], ['jangseung', 1]], label: '숯가마 지키기', n: 1 }],
    { items: [['iron_ingot', 2]] },
    { offer: '숯은 불을 붙이고 나면 자리를 뜰 수가 없소. 그런데 요즘 짐승들이 연기만 보면 달려든다오. 한 가마 구울 동안만 봐 주시오.', progress: '산채 동쪽 비탈에 가마가 있소. 징을 치면 불을 넣겠소.', done: '잘 구워졌소. 두드리면 쇳소리가 나는구려.' }, null, 0.18),
  Q('r3', '소금 장수의 길', 'trader_naru', 12, null, [{ type: 'escort', who: { name: '소금 장수', look: 'trader' }, path: [[330, 98], [250, 125], [176, 160]], foes: [[0.25, 'dokkaebi', 2], [0.55, 'imp', 3], [0.82, 'dokkaebi', 2]], label: '소금 장수를 다리까지 데려가기', n: 1 }],
    { items: [['pot_hp2', 3]] },
    { offer: '소금 장수가 도깨비한테 두 번이나 털렸다네. 강 건너는 데까지만 같이 걸어 주게.', progress: '나루 서쪽 어귀에서 기다리고 있네. 앞서 달리지 말고 나란히 걷게.', done: '무사히 건넜다고? 덕분에 범골 김장은 걱정 없겠구먼.' }, null, 0.2),
  Q('r4', '젓갈 항아리', 'tavern_naru', 14, null, [{ type: 'steal', prop: 'sack', pts: [[238, -186], [268, -206], [280, -238], [240, -246]], foe: 'imugi', label: '떠내려간 젓갈 항아리 찾기', n: 4 }],
    { items: [['food_fish', 3]] },
    { offer: '배가 뒤집혀서 젓갈 항아리가 늪까지 떠내려갔지 뭐예요. 이무기들이 냄새를 맡기 전에 네 개만 건져다 줘요.', progress: '늪 한가운데예요. 건지는 동안 맞으면 놓치니까 둘레를 먼저 살펴요.', done: '하나도 안 샜네! 삼 년 묵은 거라고요, 이게.' }, null, 0.18),
  Q('r5', '달아난 산삼 동자', 'merchant_sanchae', 15, null, [{ type: 'track', prop: 'sprout', pts: [[-322, -222], [-346, -204], [-354, -176], [-342, -146], [-318, -126], [-280, -122]], sec: 9, label: '산삼 동자 뒤쫓기',
      say: ['까르르! 땅속으로 쏙 들어가 서쪽에서 솟았다.', '흙이 들썩인다. 남쪽이다!', '빨간 열매가 비탈 아래로 굴러간다.', '숨이 찼는지 느려졌다. 거의 잡았다.', '산채 어귀 쪽이다. 마지막이다!', '잡았다! 붉은 실을 묶어 주었다.'], n: 6 }],
    { items: [['insam', 3]] },
    { offer: '백 년 묵은 산삼은 아이 모습으로 돌아다닌다네. 붉은 실만 묶어 두면 달아나지 못하지. 발이 빠르니 숨 돌릴 틈도 주지 말게.', progress: '산채 북쪽 바위 밭에서 봤다네. 놓치면 처음 자리로 돌아가 버려.', done: '허허, 진짜 잡았구먼! 잔뿌리 몇 개는 자네 몫일세.' }, null, 0.18),
  Q('r6', '산신각 가는 길', 'shaman_beomgol', 17, null, [{ type: 'track', prop: 'beacon', pts: [[-62, -40], [-45, -110], [-20, -165], [-5, -205], [0, -230]], sec: 24, label: '산신각 길에 등불 밝히기',
      say: ['첫 등불. 북쪽 길로 달리세요.', '둘째 등불. 언덕이 가팔라져요.', '셋째 등불. 먹범을 조심하세요.', '넷째 등불. 산신각이 보여요!', '산길이 환해졌어요.'], n: 5 }],
    { items: [['essence', 12]] },
    { offer: '산신각에 올라가는 길에 등불을 밝혀 주세요. 바람이 세서 금방 꺼지니, 고개에서 꼭대기까지 쉬지 않고 이어야 해요.', progress: '장승 고개에서 시작해 언덕 꼭대기까지예요. 싸우느라 멈추면 불이 꺼져요.', done: '산군께서 웃으셨어요. 정말이에요.' }, null, 0.2),
  Q('r7', '도깨비 봇짐장수', 'chief_naru', 19, null, [{ type: 'tail', who: { name: '봇짐장수', look: 'merchant' }, path: [[178, 158], [214, 142], [250, 125], [292, 110]], label: '봇짐장수의 뒤 밟기', n: 1 },
      { type: 'slay', m: 'dokkaebi', name: '봇짐 진', elite: 'fierce', at: [300, 122], n: 1 }],
    { items: [['stone_a', 1]] },
    { offer: '아침이면 가랑잎으로 바뀌는 엽전을 쓰는 봇짐장수가 있소. 도깨비가 틀림없지. 다리목에서 기다렸다가 어디로 가는지 밟아 보시오.', progress: '돌아보려 하면 멈춰 서시오. 셋 셀 동안만 참으면 되오.', done: '가랑잎이 한 자루나 나왔다고? 내 엽전도 거기 있었겠군….' }, null, 0.22),
  Q('r8', '봉화대 지키기', 'chief_sanchae', 20, null, [{ type: 'defend', at: [-28, -150], who: { name: '봉화대', prop: 'beacon' }, sec: 80, foes: [['shadowtiger', 1], ['shadowtiger', 2]], label: '봉화대 지키기', n: 1 }],
    { items: [['stone_w', 1]] },
    { offer: '언덕 남쪽 봉화대에 불을 올리면 먹범들이 끄러 온다. 산채 아이들이 물을 길어 올 동안만 버텨라.', progress: '봉화대 옆의 징을 치면 불이 오른다. 봉화대가 무너지면 처음부터다.', done: '봉화가 산채에서도 똑똑히 보였다.' }, null, 0.2),
  Q('r9', '길 잃은 넋', 'shaman_beomgol', 23, null, [{ type: 'escort', who: { name: '길 잃은 넋', look: 'villager_f', ghost: 1 }, path: [[-92, -394], [-155, -345], [-176, -314]], foes: [[0.2, 'yacha', 2], [0.5, 'bulgae', 2], [0.8, 'geuseundae', 2]], label: '넋을 저승 어귀 밖으로 데려가기', n: 1 }],
    { items: [['essence', 18]] },
    { offer: '아직 갈 때가 아닌 넋이 저승 어귀에서 헤매고 있어요. 여우고개 쪽 길로 데리고 나와 주세요. 야차들이 붙잡으려 들 거예요.', progress: '저승 어귀 서쪽 들머리에 있어요. 멀어지면 무서워서 멈춰 선답니다.', done: '조금 전에 범골의 아이가 눈을 떴대요. 고마워요.' }, null, 0.23),
  Q('r10', '저승의 장부', 'smith_sanchae', 25, null, [{ type: 'steal', prop: 'scroll', pts: [[-84, -402], [-58, -426], [-18, -434], [16, -408], [-32, -402]], foe: 'yacha', label: '흩어진 장부 줍기', n: 5 }],
    { items: [['stone_w', 1], ['stone_a', 1]] },
    { offer: '저승사자가 장부를 흘리고 갔대. 거기 내 이름이 있으면 곤란하잖아? 야차들이 줍기 전에 다섯 장만 가져와 줘.', progress: '저승 어귀 여기저기에 흩어져 있어. 집어 들면 야차가 알아챈다고.', done: '휴, 내 이름은 없네. …네 이름은 있던데? 농담이야.' }, null, 0.23),
];
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

// 되풀이 부탁의 보상은 레벨에 따라 자란다. 더 오를 레벨이 없으면 엽전으로 갈음한다
export function questReward(q, lv) {
  if (!q.rep) return q.reward;
  const top = lv >= MAX_LEVEL;
  return { ...q.reward, xp: top ? 0 : Math.round(xpToNext(lv) * q.rep / 10) * 10, gold: Math.round((60 + lv * 22) * (top ? 2 : 1)) };
}
// 들판에 현장이 차려지는 목표
export const SCENE_TYPES = new Set(['track', 'slay', 'escort', 'tail', 'riddle', 'steal', 'courier', 'defend']);
// 임무의 몬스터 레벨: 되풀이 부탁은 받는 사람을 따라 오른다
export const sceneLevel = (q, lv) => (q.rep ? Math.max(q.lv, Math.min(lv, MAX_LEVEL)) : q.lv);
// 지금 할 목표(처음으로 못 끝낸 것)의 차례. 다 했으면 -1
export function currentObj(q, prog) { return q.obj.findIndex((o, i) => o.type !== 'collect' && (prog[i] || 0) < o.n); }
export const slayName = (o) => `${o.name} ${MONSTERS[o.m].name}`;

// 장승이 내는 수수께끼: [글, 답, 틀린 답 둘]
export const RIDDLES = [
  ['올려다볼수록 커지고 내려다보면 사라지는 것은?', '그슨대', '제 그림자', '굴뚝 연기'],
  ['낮에도 서 있고 밤에도 서 있는데 다리 아프단 말을 않는 것은?', '장승', '두루미', '문지기'],
  ['깎으면 깎을수록 커지는 것은?', '구멍', '연필', '손톱'],
  ['바닷물에서 태어났는데 물에 들어가면 사라지는 것은?', '소금', '진주', '미역'],
  ['먹어도 먹어도 배부르지 않고, 물을 마시면 죽는 것은?', '불', '도깨비', '항아리'],
  ['머리 풀고 하늘로 올라가는 것은?', '연기', '구미호', '버드나무'],
  ['내 것인데 남이 더 많이 쓰는 것은?', '이름', '지갑', '신발'],
  ['다리가 넷이어도 걷지 못하는 것은?', '밥상', '거북', '돌다리'],
  ['앞으로 가도 뒤로 가도 늘 나를 따라오는데 어둠은 무서워하는 것은?', '그림자', '강아지', '바람'],
  ['들어갈 때는 가볍고 나올 때는 무거운 것은?', '두레박', '문고리', '짚신'],
  ['등에 집을 지고 다니는데 이사는 가지 않는 것은?', '달팽이', '봇짐장수', '제비'],
  ['위로 먹고 옆으로 내놓으며 빙글빙글 도는 것은?', '맷돌', '물레', '팽이'],
  ['산에서는 푸르고 집에서는 하얗고 불에 들면 붉은 것은?', '장작', '호랑이', '고사리'],
  ['해가 뜨면 나가고 해가 지면 돌아오는데 발이 없는 것은?', '햇빛', '나무꾼', '닭'],
];

// 목표 설명 문구
export function objectiveLabel(o) {
  if (o.label) return o.label;
  switch (o.type) {
    case 'slay': return `${slayName(o)} 처치`;
    case 'courier': return `${NPC_BY_ID[o.to].name}에게 짐 나르기`;
    case 'dungeon': return o.hard ? '어려운 던전 깨기' : `${DUNGEONS[o.id].name} 깨기`;
    case 'errand': return '되풀이 부탁 들어주기';
    case 'shadow': return '제단에서 그림자와 겨루기';
    case 'swap': return '둘째 무기로 바꿔 쥐기';
    case 'tame': return '들말 길들이기';
    case 'feed': return '말에게 먹이 주기';
    case 'place': return '집에 가구 놓기';
    case 'sow': return '텃밭에 심기';
    case 'reap': return '텃밭에서 거두기';
    case 'job': return '동료에게 일 맡기기';
    case 'visit': return '친구 집에 놀러 가기';
    case 'homelv': return `${HOMES[o.lv].name}으로 고쳐 짓기`;
    case 'ride': return '말을 타고 달리기';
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
