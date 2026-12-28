// 동료: 임무로 만나 함께 다니는 네 사람. 플레이어와 같은 기술로 싸우고, 함께 싸우고 음식을 나누면 정이 든다.
//   저장 자료 p.mates = { own: { 동료 id: { xp 정, day 음식을 준 날, n 그날 준 횟수 } }, on: [길동무, 던전 동무] }
//   들판에서는 첫째(길동무)만 따라나선다. 던전에서는 빈자리를 둘까지 채운다(mateSeats)
//   kit: [{ k 기술, cd 다시 쓰기까지 초, need 필요한 정의 단계, far 이만큼은 가까워야 쓴다 }]. 'heal' 은 동료만 쓰는 약손
//   aura: 정이 둘째 단계가 되면 곁에 있는 동안 주인이 얻는 능력(gear.js 의 MOD_KEYS)
import { encodeFace, FACE_PARTS } from './face.js';

export const BOND_AT = [0, 80, 300, 900, 2200];
export const BOND_NAMES = ['서먹한 사이', '말벗', '길벗', '단짝', '한 식구'];
export const BOND_MAX = BOND_AT.length;
export const BOND_GIVES = ['함께 싸웁니다', '곁에 있으면 힘이 됩니다', '새 기술을 씁니다', '더 세지고 새 옷을 입습니다', '필살기를 이어서 씁니다'];
export const bondRank = (xp) => { let r = 1; while (r < BOND_MAX && xp >= BOND_AT[r]) r++; return r; };
export const BOND = { kill: 1, elite: 5, boss: 30, dungeon: 60, event: 12 };
export const GIFT = { perDay: 3, like: 40, other: 15 };
export const GIFT_ITEMS = ['food_fish', 'food_ssuk', 'food_insam', 'food_jeon', 'food_kimchi', 'food_hobak', 'food_bibim', 'food_feast'];
export const giftValue = (id, item) => (item === MATES[id].like || item === 'food_feast' ? GIFT.like : GIFT.other);
export const MATE = { max: 2, riseSec: 14, crew: 4, sting: 0.12 };   // sting: 최대 체력의 이만큼이 안 되는 공격은 대개 구르지 않고 견딘다

const face = (o) => encodeFace(Object.fromEntries(FACE_PARTS.map((p) => [p.id, o[p.id] || (p.id === 'real' ? 1 : 0)])));
// 겉모습 글: 무기·머리·얼굴·옷·등·신·노리개·생김새
const look = (o, f) => ['weapon', 'head', 'face', 'body', 'back', 'feet', 'acc'].map((k) => o[k] || '').join('.') + '.' + f;

const F = {
  sol: face({ sex: 1, tall: 2, shape: 1, skin: 1, imp: 1, head: 4, mouth: 1, mark: 4, eye: 1, eyeC: 1, hair: 8, bang: 1, hairC: 6, tip: 4 }),
  bawu: face({ sex: 0, tall: 6, shape: 3, skin: 3, imp: 2, kin: 1, ink: 1, brow: 2, mouth: 1, mark: 8, beard: 3, eyeC: 10, hair: 10, bang: 3, hairC: 1, streak: 4, mus: 2 }),
  yeoul: face({ sex: 1, tall: 3, shape: 0, skin: 2, kin: 4, ink: 4, brow: 3, eye: 3, eyeC: 8, hair: 11, bang: 2, hairC: 9, tip: 7 }),
  geumeum: face({ sex: 0, tall: 4, shape: 1, skin: 5, head: 3, brow: 1, mouth: 2, mark: 1, eyeC: 10, eye2: 4, hair: 3, bang: 4, hairC: 3, streak: 9 }),
};

export const MATES = {
  sol: {
    id: 'sol', name: '솔이', cls: 'archer', role: '멀리서 쏘는 사냥꾼', quest: 'f1', where: '범골 촌장의 부탁(Lv.2)', like: 'food_ssuk', horse: 'gonggol.1',
    desc: '늑대 숲에서 자란 사냥꾼. 겁은 많지만 화살은 빗나가는 법이 없다고 우긴다.',
    f: { atk: 0.42, hp: 0.85, def: 0.9 }, dodge: 0.7, keep: [6.5, 11.5],
    kit: [{ k: 'ar_rapid', cd: 9, need: 1, far: 14 }, { k: 'ar_rain', cd: 17, need: 3, far: 13, crowd: 2 }],
    aura: { crit: 0.02 }, auraText: '치명타 확률 +2%',
    look: [look({ weapon: '2', body: '1', back: 'pack', feet: 'jipsin' }, F.sol), look({ weapon: '4', head: 'ayam', body: 'maehwa', back: 'pack', acc: 'pouch' }, F.sol)],
    story: [
      '덫에 걸린 새끼 늑대를 풀어 주려다가 제 발이 덫에 걸렸다고 한다. 사냥꾼 체면이 말이 아니니 어디 가서 말하지 말란다.',
      '활은 할머니께 배웠다. 할머니는 백 보 밖의 솔방울을 맞혔고, 솔이는 백 보 밖의 할머니 잔소리를 들었다.',
      '늑대를 잡지 못하는 사냥꾼이라고 놀림을 받은 적이 있다. 못 잡는 게 아니라, 어미를 기다리는 새끼가 자꾸 눈에 밟힌다고 했다.',
      '그때 풀어 준 새끼 늑대가 다 컸다. 언덕에서 멀찍이 이쪽을 보다가 꼬리를 한 번 흔들고 갔다. 솔이는 바람이 매워서 우는 거라고 했다.',
      '할머니의 활을 물려받았다. “백 보 밖에서도 등을 맡길 사람이 생기면 주마” 하셨다는데, 누구 얘기인지는 끝까지 말해 주지 않는다.',
    ],
    say: {
      join: ['발은 다 나았어. 오늘부터 뒤는 내가 볼게!'],
      fight: ['먼저 쏠게!', '왼쪽부터 정리할게!', '나 겨누는 중이니까 건들지 마!'],
      strong: ['저건 좀 큰데? …아냐, 안 무서워!', '눈을 노릴게. 눈이 어딘지는 모르겠지만!'],
      kill: ['봤지? 봤지?', '명중!', '이 정도는 거뜬하지!'],
      hurt: ['다쳤잖아! 뒤로 빠져!', '피 나! 물약, 물약!'],
      down: ['아야… 잠깐만 누워 있을게.'], rise: ['다시 갈 수 있어!'], ownerDown: ['일어나! 내가 막고 있을 테니까!'],
      f_beom: ['버, 범이다! …어? 너야? 아 진짜, 활 쏠 뻔했잖아!', '귀 만져 봐도 돼? 한 번만!'], f_su: ['수염 났다! 완전 귀여워!', '나도 헤엄칠래. 아, 활 젖는다…'], f_du: ['우와, 난다! 나도 태워 줘!'], f_yeo: ['꼬리 푹신해 보인다… 아무것도 아니야!'], tal4: ['방금 그림 진짜 살아 움직였어!'],
      warn: ['큰 거 온다, 피해!', '비켜! 바닥 봐!'],
      dungeon: ['으스스하다… 손 안 잡아 줘도 되거든?'], boss: ['화살이 모자라면 어떡하지?'],
      ride: ['바람 냄새 좋다! 저기까지 내기할래?'], rain: ['활줄이 젖으면 소리가 달라져. 들려?'], snow: ['발자국 보여? 토끼 두 마리, 하나는 절름발이야.'], fog: ['안개 낀 날엔 귀로 쏘는 거래. 할머니가 그랬어.'],
      night: ['별이 많네. 저기 저게 국자야.', '밤 사냥은 조용히, 조용히…'], town: ['쑥떡 냄새 안 나? 나만 나?', '나 여기 우물물 좋아해.'],
      idle: ['화살 세어 봤는데 하나가 비네. 누구 등에 꽂혀 있나?', '너 걸을 때 나뭇가지 밟는 소리 나.', '다음엔 어디 가?', '저 구름 멧돼지 닮았다.'],
      like: ['쑥떡! 어떻게 알았어?'], gift: ['고마워, 잘 먹을게!'], up: ['너랑 다니길 잘했어.'],
    },
  },
  bawu: {
    id: 'bawu', name: '바우', cls: 'swordsman', role: '앞을 막아 주는 덩치', quest: 'f2', where: '구름재 산채 두령의 부탁(Lv.9)', like: 'food_fish', horse: 'gureong.1',
    desc: '구름재 산채의 막내. 힘은 장사인데 밥도 장사다. 앞에 서서 매를 대신 맞아 준다.',
    f: { atk: 0.34, hp: 1.6, def: 1.35 }, dodge: 0.35, keep: [0, 2.4],
    kit: [{ k: 'sw_roar', cd: 13, need: 1, far: 4.2, taunt: 5 }, { k: 'sw_spin', cd: 11, need: 1, far: 2.8 }, { k: 'sw_tiger', cd: 20, need: 3, far: 5.5 }],
    aura: { def: 0.05 }, auraText: '방어력 +5%',
    look: [look({ weapon: '3', body: '2', acc: 'gourd' }, F.bawu), look({ weapon: '5', body: 'cheollik', back: 'tiger', acc: 'gourd' }, F.bawu)],
    story: [
      '산채 어귀에 버려진 아기를 두령이 안고 들어왔는데, 그날로 밥을 두 그릇 먹었다고 한다. 바위처럼 무거워서 바우라고 불렀다.',
      '산채 형님들이 싸울 때마다 바우는 문 뒤에 숨어 있었다. 무서워서가 아니라, 문이 자꾸 부서져서 붙잡고 있었단다.',
      '한번은 혼자 고개를 지키다가 온몸에 화살을 맞았다. 두령이 울면서 밥을 떠먹여 주었고, 그때부터 남 대신 맞는 게 싫지 않았다고 한다.',
      '산채에서 새 옷을 지어 보냈다. 품이 딱 맞았다. 바우는 형님들이 제 품을 기억한다는 걸 처음 알았다며 옷고름을 한참 만지작거렸다.',
      '“내 자리는 네 앞이야.” 바우가 밥을 먹다 말고 말했다. 그러고는 숟가락을 다시 들었다. 그날 밥은 세 그릇이었다.',
    ],
    say: {
      join: ['헤헤, 나 밥 많이 먹는데 괜찮지?'],
      fight: ['내 뒤로 와!', '덤벼라, 이놈들아!', '이쪽이다, 이쪽!'],
      strong: ['오, 나만 한 놈이다!', '내가 붙잡을 테니까 때려!'],
      kill: ['하나 넘어갔다!', '배고파지네.', '끄떡없어!'],
      hurt: ['야, 너 피 나! 내 뒤에 서라니까!', '이제부터 내가 맞을게!'],
      down: ['으… 배고파서 그래…'], rise: ['다 잤다!'], ownerDown: ['안 돼! 손대지 마!'],
      f_beom: ['으아악! 나 맛없어! …뭐야, 너였어?', '이야, 그 앞발이면 솥도 들겠다.'], f_su: ['생선 잡아 올 거지? 그렇지?', '물에서 나오면 말려 줄게.'], f_du: ['야아, 거기서 우리 집 보이냐?'], f_yeo: ['닭은 안 된다. 닭은 내 거야.'], tal4: ['그림이 불을 뿜네! 고구마 구워도 되겠다.'],
      warn: ['크게 온다! 옆으로 뛰어!', '저거 맞으면 아파!'],
      dungeon: ['천장이 낮다. 머리 조심해야지.'], boss: ['저놈은 내가 붙잡는다!'],
      ride: ['말아, 미안해. 나 무겁지?'], rain: ['비 오는 날엔 부침개인데.'], snow: ['눈 먹어 봤어? 배는 안 불러.'], fog: ['안 보이면 내 등을 잡고 와.'],
      night: ['밤참 먹을 때 안 됐나?', '하암…'], town: ['저 집 국밥 잘하는데.', '주모가 나만 보면 솥뚜껑을 닫아.'],
      idle: ['생선 굽는 냄새 안 나냐?', '저 바위 나랑 닮았지? 이름도 똑같아.', '배에서 천둥 치는 거 아냐. 배고픈 거야.', '짐 무거우면 줘.'],
      like: ['생선이다! 가시째 먹어도 돼?'], gift: ['오오, 밥이다!'], up: ['너는 내 식구다!'],
    },
  },
  yeoul: {
    id: 'yeoul', name: '여울', cls: 'mage', role: '다친 곳을 낫게 하는 약손', quest: 'f3', where: '해오름 나루 선주의 부탁(Lv.12)', like: 'food_insam', horse: 'buru.1',
    desc: '물가에서 등불을 올리는 견습 무녀. 말수가 적고, 다친 사람을 그냥 지나치지 못한다.',
    f: { atk: 0.34, hp: 0.8, def: 0.8 }, dodge: 0.6, keep: [6, 10.5],
    kit: [{ k: 'heal', cd: 14, need: 1, far: 16 }, { k: 'mg_fire', cd: 7, need: 1, far: 13 }, { k: 'mg_thunder', cd: 21, need: 3, far: 13, crowd: 2 }],
    aura: { regen: 3, mpr: 0.15 }, auraText: '1초마다 체력 3 회복, 내공 회복 +15%',
    look: [look({ weapon: '2', body: '1', acc: 'bell' }, F.yeoul), look({ weapon: 'lantern', head: 'hwagwan', body: 'dopo', back: 'wings', acc: 'bell' }, F.yeoul)],
    story: [
      '배가 돌아오지 않은 밤마다 물가에 등불을 하나씩 올린다. 몇 개나 올렸느냐고 물으니 세지 않으려고 애쓰는 중이라고 했다.',
      '물이 말을 건다고 했더니 아이들이 도망갔다. 물은 대개 별말을 하지 않는다. “오늘은 차다” 같은 말을 한다고 한다.',
      '약손은 배운 것이 아니다. 어릴 적 물에 빠졌다가 나온 날부터 손이 따뜻했다. 누가 건져 주었는지는 아무도 모른다.',
      '물가의 큰무당이 제 옷을 물려주었다. 소매에서 물 냄새가 났다. 여울은 빙글 한 번 돌아 보고는, 아무도 못 봤기를 바라는 얼굴을 했다.',
      '“물이 네 이름을 알아.” 여울이 웃었다. 처음 보는 웃음이었다. “내가 가르쳐 줬거든. 길을 잃으면 데려다 달라고.”',
    ],
    say: {
      join: ['…잘 부탁해. 다치지 말고.'],
      fight: ['조심해.', '부적을 쓸게.', '숨을 고르고.'],
      strong: ['기운이 흐려. 서두르지 마.', '저것의 맥이 보여.'],
      kill: ['편히 쉬어.', '지나갔어.', '조용해졌네.'],
      hurt: ['가만히 있어, 금방 나아.', '아프면 말을 해.'],
      down: ['물소리가… 가까워…'], rise: ['돌아왔어. 괜찮아.'], ownerDown: ['눈 떠. 아직 등불은 안 올릴 거야.'],
      f_beom: ['…발소리는 그대로네. 너구나.', '무섭지 않아. 눈이 너인걸.'], f_su: ['물이 반갑대. 오래 기다렸대.', '물 밑은 어때? 조용해?'], f_du: ['바람 위에서는 물소리가 안 들리겠다.'], f_yeo: ['그림자에 꼬리가 하나 더 있어. 네 것이 아닌.'], tal4: ['획이 맑아. 네 마음도 그런가 봐.'],
      warn: ['피해. 지금.', '발밑이 흔들려!'],
      dungeon: ['여기서는 물이 말을 안 해.'], boss: ['오래된 것이야. 슬픈 것이기도 하고.'],
      ride: ['바람이 물결 같아.'], rain: ['비가 반갑대. 물이 그랬어.'], snow: ['눈은 말이 없는 물이야.'], fog: ['안개는 물이 걸어 다니는 거야.'],
      night: ['달이 물에 두 번 떠 있네.', '등불을 하나 켤까.'], town: ['사람 소리가 물소리 같아서 좋아.', '저 아이 무릎이 까졌네. 잠깐만.'],
      idle: ['발밑에 물길이 지나가. 아주 깊이.', '…배고프지 않아?', '너는 걸음 소리가 순해.', '조금 쉬었다 갈까.'],
      like: ['인삼죽… 따뜻하다. 고마워.'], gift: ['나눠 먹자. 반은 네 거야.'], up: ['네가 있으면 물이 잔잔해.'],
    },
  },
  geumeum: {
    id: 'geumeum', name: '그믐', cls: 'assassin', role: '급소를 노리는 그림자', quest: 'f4', where: '범골 객주의 부탁(Lv.16)', like: 'food_jeon', horse: 'gara.1',
    desc: '부잣집 곳간을 털어 가난한 집 앞에 놓고 가던 밤손님. 적의 큰 기술을 끊는 솜씨가 일품이다.',
    f: { atk: 0.48, hp: 0.8, def: 0.8 }, dodge: 0.85, keep: [0, 2],
    kit: [{ k: 'as_stab', cd: 7, need: 1, far: 6 }, { k: 'as_flurry', cd: 12, need: 1, far: 2.2 }, { k: 'as_storm', cd: 19, need: 3, far: 4.5, crowd: 2 }],
    aura: { critd: 0.1 }, auraText: '치명타 피해 +10%', cut: 1,
    look: [look({ weapon: '4', body: 'night' }, F.geumeum), look({ weapon: '6', face: 'x', body: 'night', back: 'cape', acc: 'coins' }, F.geumeum)],
    story: [
      '이름을 물으니 그믐이라고 했다. 달이 없는 밤에만 일해서 붙은 이름이고, 진짜 이름은 비싸다고 한다.',
      '훔친 쌀을 놓고 간 집에서 다음 날 쌀밥 냄새가 났다. 담 너머로 그 냄새만 맡고 돌아왔는데도 배가 불렀다고 한다.',
      '딱 한 번 붙잡힌 적이 있다. 객주 만석이었다. 만석은 한참 보더니 곳간 열쇠를 바꾸지 않았다. 그 뒤로도 줄곧.',
      '낮에 다니는 게 어색하다며 자꾸 네 그림자 안으로 들어온다. 요즘은 햇볕도 나쁘지 않다고 했다. 새 망토를 샀는데, 이번에는 값을 치렀단다.',
      '진짜 이름을 들었다. 아무에게도 말하지 않기로 했으니 여기에도 적지 않는다. 값은 안 받았다.',
    ],
    say: {
      join: ['낮에 다니는 건 오랜만이군. 눈부셔.'],
      fight: ['뒤는 내가 맡지.', '조용히 끝내자.', '한눈팔지 마.'],
      strong: ['큰 놈일수록 빈틈도 크지.', '틈이 보이면 끊어 주지.'],
      kill: ['끝.', '값나가는 건 없군.', '너무 쉬워.'],
      hurt: ['피 흘리면 자국이 남아. 물러서.', '죽으면 내 몫은 누가 주나?'],
      down: ['…들켰군.'], rise: ['이 정도로는 안 죽어.'], ownerDown: ['일어나. 아직 외상값 남았어.'],
      f_beom: ['…칼 뽑을 뻔했다. 다음엔 기침이라도 해.', '그 꼴로 객주 앞을 한 번만 지나가 주면 안 되나?'], f_su: ['손재주 좋은 놈들이지. 나랑 비슷해.', '진주 나오면 반은 내 거다.'], f_du: ['지붕 위는 내 자리였는데.'], f_yeo: ['변장은 내가 가르칠 게 없군.'], tal4: ['그런 솜씨면 어음도 그리겠는데. 농담이야.'],
      warn: ['온다. 비켜.', '바닥을 봐!'],
      dungeon: ['이런 데는 뒷문이 있는 법인데.'], boss: ['저놈 큰 기술은 내가 끊는다. 맡겨.'],
      ride: ['말은 훔친 거 아니야. 정말로.'], rain: ['비 오는 밤이 일하기는 좋았지.'], snow: ['눈은 싫어. 발자국이 남거든.'], fog: ['이런 날은 돈 안 받고도 일했지.'],
      night: ['이제야 눈이 편하군.', '달이 밝으면 손해 보는 기분이야.'], town: ['저 집은 자물쇠가 헐거워. 그냥 그렇다고.', '객주는 피해 가자.'],
      idle: ['네 주머니, 끈이 풀렸어. 안 가져갔어.', '발소리를 죽이는 법, 알려 줄까?', '심심하면 저 새 깃털 하나 뽑아 올까?', '…아무 말도 안 했어.'],
      like: ['해물전이라. 이건 못 훔치지.'], gift: ['공짜라면야.'], up: ['등을 보여도 되는 사람은 처음이군.'],
    },
  },
};
export const MATE_IDS = Object.keys(MATES);

// 던전에서 사람마다 데리고 들어갈 수 있는 수: 모두 합쳐 넷까지. 혼자면 둘, 둘이면 하나씩, 셋이면 맨 앞 사람만
export const mateSeats = (n) => (n <= 1 ? [2] : n === 2 ? [1, 1] : n === 3 ? [1, 0, 0] : Array(n).fill(0));
export const mateLook = (id, rank) => MATES[id].look[rank >= 4 ? 1 : 0];
export const mateKit = (id, rank) => MATES[id].kit.filter((s) => rank >= s.need);
export const bondNext = (xp) => { const r = bondRank(xp); return r >= BOND_MAX ? null : [xp - BOND_AT[r - 1], BOND_AT[r] - BOND_AT[r - 1]]; };
