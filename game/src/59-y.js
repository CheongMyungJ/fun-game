/* 해무리뎐 · 끝 마당: 열세 번째 자리, 나비, 마지막 선택. 새 기술과 길동무도 여기서 더한다 */

/* ----- 길마다 26레벨에 여는 기술 ----- */
Object.assign(SKILLS, {
  storm: { name: '칼바람', lv: 26, cls: 'kal', mp: 14, cd: 14000, desc: '두 숨 남짓 칼을 휘몰아쳐 둘레 여덟 칸을 잇달아 벤다.',
    use() { p.buffs.storm = 2400; p.stormAcc = 300; Snd.sfx('spin'); } },
  arrowrain: { name: '소나기 화살', lv: 26, cls: 'hwal', mp: 14, cd: 12000, desc: '가까운 요괴 머리 위로 화살비를 세 번 내린다.',
    use() {
      const m = nearestMob(7, true);
      if (!m) { log('화살비를 내릴 요괴가 없다.', 'warn'); return false; }
      const t = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t.push([m.x + dx, m.y + dy]);
      p.atkT = 200; p.atkDir = p.dir; Snd.sfx('toss');
      for (let w = 0; w < 3; w++) telegraph(t, 320 + w * 380, 0, { mine: true, mult: 1.3 });
    } },
  jakdu: { name: '작두 타기', lv: 26, cls: 'gut', mp: 18, cd: 15000, desc: '신이 올라 둘레 두 칸을 크게 치고, 체력을 열에 하나 되찾는다.',
    use() { fx.push({ type: 'spin', e: p, t: 0, d: 520, trail: 'gold', big: true }); shake = 220; shakeAmp = 3; Snd.sfx('gong'); hitTiles(around(2), 2.2, { stun: 500 }); p.hp = Math.min(p.mhp, p.hp + Math.round(p.mhp * 0.1)); fx.push({ type: 'heal', e: p, t: 0, d: 600 }); } },
  pangut: { name: '판굿', lv: 26, cls: 'garak', mp: 16, cd: 18000, desc: '가락을 가득 채우고, 여섯 숨 동안 칠 때마다 둘레가 함께 울린다.',
    use() { p.combo = comboMax(); p.comboT = 8000; p.buffs.pangut = 6000; fx.push({ type: 'levelup', e: p, t: 0, d: 800 }); Snd.sfx('gong'); } }
});
SKILL_ORDER.push('storm', 'arrowrain', 'jakdu', 'pangut');

/* ----- 길동무 둘 더 ----- */
PALS.sapsal = { name: '삽살이', spr: 'sapsal', cd: 1700, mult: 0.6, range: 2, bane: true, desc: '귀신 쫓는 삽살개. 두 칸 안의 요괴를 물고, 뜬 요괴는 곱절로 아프게 문다.' };
PALS.nabi = { name: '나비', spr: 'catpal', cd: 1500, mult: 0.85, range: 3, crit: 5, desc: '열세 번째 자리를 얻은 고양이. 발소리 없이 다가가 할퀸다. 데리고 있으면 급소가 5% 더 잘 보인다.' };
REGIONS.find((R) => R.id === 'kka').after = () => palJoin('sapsal');

/* ----- 열세 번째 자리 ----- */
MAPDEFS.yeol = {
  id: 'yeol', name: '열세 번째 자리', region: '밤의 가장자리', music: 'final', calm: 'tale', cave: true, dark: 0.62,
  rows: ['#####################', '#####################', '##.................##', '##..m...........m..##', '##.................##', '##.................##', '##.....m.....m.....##', '##.................##', '##.................##', '##.................##',
    '##..m...........m..##', '##.................##', '#########...#########', '#########...#########', '#########...#########'],
  start: [10, 12],
  portals: [9, 10, 11].map((x) => ({ x: x, y: 14, to: 'solme', tx: 32, ty: 7, dir: 'down' })),
  npcs: [], spawns: [], boss: { mob: 'nabi', x: 10, y: 4, flag: 'nabi_freed' }, looks: {}
};
MAPDEFS.solme.portals.push({ x: 32, y: 6, to: 'yeol', tx: 10, ty: 12, dir: 'up', deco: 'gate', need: 'shard12', deny: '서낭나무 뒤로 희미한 문이 어른거린다. 조각이 다 모여야 열릴 것 같다.' });
MAPDEFS.solme.npcs.push(['nabiT', 31, 8]);
MOBS.nabi = { id: 'nabi', name: '어둑시니에 물든 나비', spr: 'cat', lv: 70, hp: 100000, soft: 0.5, atk: [250, 320], def: 26, exp: 60000, gold: [5000, 6000], speed: 230, atkCd: 1000, sight: 99, h: 28, big: true, boss: 'nabi', glow: '170,130,230', col: ['#5f4290', '#1c1728', '#f2c443'],
  loot: { mats: [['stone', 1], ['token', 1]], gear: [['W47', 0.3], ['a12c', 0.3]] },
  lore: ['열두 자리에 들지 못한 열세 번째 짐승, 고양이. 사람들은 나비라 불렀다.', '밤의 가장자리에서 어둑시니의 속삭임을 오래 들었다.', '탈을 씌운 것은 미워서가 아니었다. 자리가 갖고 싶었을 뿐이다.'] };
BOSS.nabi = bossOf({ calls: [[0.78, 'shade', 3, '어둑시니가 나비의 그림자에서 떨어져 나온다!'], [0.55, 'darkling', 2, '그림자가 일어선다!'], [0.3, 'shade', 4, '어둠이 쏟아진다!']],
  rageAt: 0.4, rageLine: '나비가 운다. 어둑시니가 그 울음을 삼킨다!', cycle: ['claw', 'pounce', 'cross', 'lanes', 'scatter', 'pounce', 'rain', 'rings'] });
MASKS.halo = { name: '온 해무리 탈', g: 4, desc: '온전한 해무리의 빛. 공격, 체력, 급소가 모두 크게 오르고 어둠을 멀리 본다.', st: { atk: 14, hp: 220, crit: 7, light: 2 } };
MASKS.halo2 = { name: '금 간 해무리 탈', g: 4, desc: '금이 간 자리로 볕이 샌다. 공격과 체력이 오르고, 귀한 것이 더 잘 나온다.', st: { atk: 10, hp: 150, crit: 5 }, luck: 1.25 };
NPCS.nabiN = { name: '나비', spr: 'catFree' };
NPCS.nabiT = { name: '나비', spr: 'nabi', when: () => flags.ending === 'earth' };
TALK.nabiN = (n) => rematch(n, 'nabi');
TALK.nabiT = (n) => say(n.name, [pick(['…야옹. 아니, 안녕. 사람 말이 아직 서툴러.', '서낭 할미가 열세 번째 헝겊을 걸어 줬어. 내 거래.', '삽살이가 또 구슬 내기를 하재. 이번엔 안 져.', '금 간 데로 볕이 새는 게, 나는 좋아. 내 자리 같아서.'])]);
function ending(kind, stand) {
  flags.ending = kind;
  const sky = kind === 'sky';
  say('', sky
    ? ['길손은 방울을 나비의 손에 쥐여 주고 하늘을 올려다본다.', '몸이 빛으로 풀린다. 열세 번째 조각이 제자리로 돌아간다.', '해무리가 온전한 고리로 다시 걸렸다. 열두 고을에 볕이 고르게 든다.', '나비: …가지 마. 자리 같은 건 이제 필요 없어.', '하늘에서 목소리가 내려온다. 해마다 동짓날이면 내려오마. 그날은 네 곁이 내 자리다.', '그 뒤로 솔메 사람들은 동짓날 나루터에 등불을 건다. 길손이 내려오는 날이라고.', '해무리뎐 · 끝. 이야기 뒤에도 세상은 이어진다.']
    : ['길손은 방울을 흔든다. 금 간 방울이 금 간 채로 맑게 운다.', '길손: 나는 여기 남을게. 해무리는 금 간 채로 두자. 그 금이 네 자리야.', '열두 조각이 고리를 이룬다. 한 군데가 비어 있다. 그 틈으로 볕 한 줄기가 곧게 내려온다.', '나비: …저기가 내 자리야? 금 간 데가?', '서낭 할미가 서낭나무에 열세 번째 헝겊을 건다. 검은 헝겊이다.', '그 뒤로 사람들은 해무리의 금을 고양이 눈이라 부른다. 날이 맑으면 솔메에서도 보인다.', '해무리뎐 · 끝. 이야기 뒤에도 세상은 이어진다.'],
  () => {
    giveMask(sky ? 'halo' : 'halo2');
    if (!sky) palJoin('nabi');
    stand(); banner('해무리뎐', sky ? '온 해무리 아래' : '금 간 해무리 아래'); Snd.sfx('level');
    saveSoon();
  });
}
BOSSTXT.nabi = { ask: '…야옹. 한 판 놀래? 하루에 한 번만.', rest: '오늘은 졸려. 날이 바뀌면 와.', again: '재밌었어. 날이 바뀌면 또 놀자.',
  scene: ['어둑시니가 찢어지는 소리를 내며 나비의 그림자에서 떨어져 나간다.', '검은 옷의 아이가 주저앉는다. 치맛자락 밑으로 꼬리가 보인다.', '나비: …달리기 내기 날짜를 쥐가 속였어. 문이 닫히고, 나는 밖에 있었어. 그게 다야.', '나비: 어둑시니가 그랬어. 열두 자리를 다 비우면 내 자리가 생긴다고. 미안해. 다들 아팠겠다.', '나비: 그런데 조각이 열두 개뿐이면 고리가 안 닫혀. 열세 번째가 있어야 해. …그게 너야, 길손.', '금 간 방울이 운다. 길손은 안다. 자신이 해무리가 깨지던 밤에 떨어진 열세 번째 조각이라는 것을.'],
  after: (stand) => choose('', '하늘로 돌아가 해무리를 온전히 메울 것인가. 사람으로 남아 금 간 해무리 아래 고양이의 자리를 낼 것인가.', [
    { t: '하늘로 돌아간다', sub: '해무리가 온전해진다. 길손은 동짓날마다 내려온다.', f: () => ending('sky', stand) },
    { t: '사람으로 남는다', sub: '해무리는 금 간 채로 남고, 그 금이 고양이의 자리가 된다.', f: () => ending('earth', stand) }]) };
Object.assign(QUESTS, {
  m13a: { name: '열세 번째 자리', main: true, giver: 'granny', after: 'm12e',
    offer: ['열두 조각이 다 모였구나. 그런데 고리가 닫히지 않는다. 한 조각이 모자라.', '해무리는 본디 열세 조각이었다. 하늘님이 한 자리를 비워 둔 채 문을 닫았지. 그 빈자리가 금이 되어, 동짓날에 깨진 게다.', '서낭나무 뒤에 문이 열렸다. 그 아이가 거기 있다. 밤의 가장자리, 열세 번째 자리에.', '가거라. 그리고 네가 누구인지도 거기서 알게 될 게다.'],
    steps: [{ flag: 'nabi_freed', t: '나비를 어둑시니에게서 되찾기', where: '솔메 서낭나무 뒤의 문' }], back: 'granny',
    done: ['돌아왔구나. 아니, 돌아와 주었구나.', '네가 무엇을 골랐든 그것이 옳다. 고리는 하늘이 건 것이지만, 금은 사람이 메우는 법이지.', '이야기는 여기까지다. 허나 열두 고을은 그대로 있고, 굴은 여전히 깊고, 철은 돌아온다. 쉬엄쉬엄 다녀라, 길손.'],
    reward: { exp: 50000, gold: 10000, mats: { stone: 30, token: 20 } } }
});
QUEST_ORDER.push('m13a');
