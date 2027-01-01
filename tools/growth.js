// 레벨마다 '보통으로 키운 사람'의 장비와 전투력은 얼마쯤인가를 셈한다.  node tools/growth.js [사람 수=200]
//   한 사람씩 1레벨부터 50레벨까지 흉내 낸다: 사냥, 정예, 우두머리, 던전, 전설 보물의 조각, 임무와 마디의 보상, 가게의 영석, 불똥이의 정성, 강화 물려주기.
//   떨어질 확률, 강화 확률과 값은 모두 shared/ 의 진짜 수를 쓴다. 하루에 얼마나 하는가(PLAY)만 어림이다.
//   요괴의 세기와 권장 전투력(shared/monsters.js 의 EDGE)은 이 셈의 가운데 값보다 조금 낮게 잡는다. 떨어지는 것이나 강화를 고치면 다시 돌려 본다
import { MONSTERS } from '../shared/monsters.js';
import { RARITY_WEIGHTS, ITEMS } from '../shared/items.js';
import { forgeInfo, afterWin, feed, feedValue, cleanForge, FORGE, SHOP_DAY, shopPrice } from '../shared/forging.js';
import { passInfo } from '../shared/formulas.js';
import { rollOptions, growInst, salvageYield } from '../shared/gear.js';
import { RELICS, RELIC, RELIC_IDS, relicId, makeCost, growCost, relicOf, LV_OF } from '../shared/relics.js';
import { tierAt } from '../shared/constants.js';
import { DUNGEONS, lvAt, minAt, dungeonChest } from '../shared/dungeons.js';
import { QUESTS } from '../shared/quests.js';
import { knotReward } from '../shared/pace.js';
import { dailyBonus } from '../shared/daily.js';
import { weeklyReward } from '../shared/trial.js';
import { powerOf } from '../shared/power.js';
import { passiveMods, skillsOf, pointsTotal } from '../shared/growth.js';
import { SPAWNS } from '../shared/world.js';

// 레벨 하나에 드는 시간(shared/pace.js 의 UNITS)
const UN=[[5,.036],[7,.12],[10,.5],[13,1],[16,1.7],[20,2.8],[25,4.2],[30,5.6],[35,7.2],[40,8.6],[45,10.2],[49,12]];
const units=lv=>{if(lv<=5)return .05;for(let i=1;i<UN.length;i++)if(lv<=UN[i][0]){const[a,x]=UN[i-1],[b,y]=UN[i];return x+(y-x)*(lv-a)/(b-a)}return 12};
const TOT=Array.from({length:49},(_,i)=>units(i+1)).reduce((a,b)=>a+b);
const S=['weapon','head','body','feet','acc'],rnd=Math.random,ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const rar=(min=0)=>{let x=rnd()*1000,r=0;for(let i=0;i<5;i++){x-=RARITY_WEIGHTS[i];if(x<=0){r=i;break}}return Math.max(r,min)};
const drop=(t,min)=>{const s=rnd()<.34?'weapon':S[ri(1,4)];return rollOptions({id:s==='weapon'?`w_sword_${t}`:`a_${s}_${t}`,n:1,r:rar(min),e:0})};
const pw=(eq,lv)=>{const pt=pointsTotal(lv),n=Math.min(5,Math.floor(pt*.4/5)),rr=Math.min(5,1+pt*.6/12);return powerOf({classId:'swordsman',lv,eq,sk:{r:Object.fromEntries(skillsOf('swordsman').map(k=>[k,rr]))},mods:[passiveMods({p:{might:n,body:n,keen:n,breath:n,spirit:n}})]})};
const mobs=Object.values(MONSTERS).filter(m=>!m.boss&&m.xp&&SPAWNS.some(s=>MONSTERS[s.m]===m)),field=[...new Set(SPAWNS.map(s=>s.m))].filter(m=>MONSTERS[m].boss);
// o: days to 50, kills/day, field boss kills/day, dungeon runs/day, care: share of shop stones bought
function run(o,marks){
 let gold=0;const st={stone_w:0,stone_a:0,star_iron:0,essence:0},fg=cleanForge({}),eq={},rel={f:{},d:{},k:{},m:{}},out={};let fails=0,day=0;const Q=QUESTS.filter(q=>!q.rep);
 const take=(id,n)=>{if(id in st)st[id]+=n};
 const wear=(it,lv)=>{const d=ITEMS[it.id];if(d.lv>lv)return false;const old=eq[d.slot];if(!old){eq[d.slot]=it;return true}
  // 강화를 물려준 뒤에 더 센가
  const a={...it},p=passInfo(old,it);let c=0;if(p&&gold>=p.gold&&st[p.stone]>=p.n){a.e=p.e;c=1}
  if(pw({...eq,[d.slot]:a},lv)>pw(eq,lv)*1.01){if(c){gold-=p.gold;st[p.stone]-=p.n}eq[d.slot]=a;return true}return false};
 const scrap=(it)=>{if(fg.s<FORGE.feedMax)feed(fg,feedValue(it));else for(const y of salvageYield(it))take(y.id,y.n)};
 const got=(it,lv)=>{if(!wear(it,lv))scrap(it)};
 const relics=(lv)=>{for(const k of RELIC_IDS){const own=S.some(s=>ITEMS[eq[s]?.id]?.relic===k),c=makeCost(k);if(!own&&lv>=LV_OF[RELICS[k].tier]&&(rel.f[k]||0)>=c.bits&&gold>=c.gold&&st.essence>=c.essence){const it=rollOptions({id:relicId(k,'sword'),n:1,r:4,e:0}),save=[gold,st.essence];gold-=c.gold;st.essence-=c.essence;if(wear(it,lv)){rel.f[k]-=c.bits}else[gold,st.essence]=save}}
  for(const s of S){const it=eq[s],k=ITEMS[it?.id]?.relic;if(!k)continue;for(;;){const t=ITEMS[it.id].tier,c=growCost(t);if(!c||lv<c.lv||gold<c.gold||st.essence<c.essence||c.iron||(c.star&&st.star_iron<c.star))break;if(c.bits){const f=c.feed.sort((a,b)=>(rel.f[b]||0)-(rel.f[a]||0))[0];if((rel.f[f]||0)<c.bits)break;rel.f[f]-=c.bits}if(c.star)st.star_iron-=c.star;gold-=c.gold;st.essence-=c.essence;growInst(it,relicId(k,'sword',c.t))}}};
 const forge=(lv)=>{for(let g=0;g<400;g++){let did=false;for(const s of S.slice().sort((a,b)=>(eq[a]?.e||0)-(eq[b]?.e||0))){const it=eq[s];if(!it||it.e>=10)continue;if(it.r<2&&it.e>=3)continue;if(it.r<3&&it.e>=6)continue;const i=forgeInfo(it,fg.s);if(!i||st[i.stone]<i.n||gold<i.gold*1.2)continue;gold-=i.gold;st[i.stone]-=i.n;did=true;const w=fg.s;if(rnd()<Math.min(.85,i.chance*1.03**2)){it.e++;fg.s=afterWin(i.e,w)}else{fails++;fg.s=Math.min(300,w+i.gain)}break}if(!did)break}};
 let left=0;
 for(let lv=1;lv<50;lv++){
  for(const q of Q)if(q.lv===lv){for(const[id,n]of q.reward.items||[])take(id,n);gold+=q.reward.gold||0}
  for(let k=lv*4+1;k<=lv*4+4;k++){const r=knotReward(k);gold+=r.gold;for(const[id,n]of r.items)take(id,n)}
  left+=units(lv)/TOT*o.days;const near=mobs.filter(m=>m.lv<=lv+1).sort((a,b)=>b.lv-a.lv).slice(0,5);
  let frac=left;while(frac>0){const f=Math.min(1,frac);frac-=f;day+=f;const dk=String(Math.floor(day));
   const kills=Math.round(o.kills*f);for(let i=0;i<kills;i++){const m=near[ri(0,near.length-1)],el=m.lv>=3&&rnd()<.06;gold+=(m.gold[0]+m.gold[1])/2*(el?4:1);for(const d of m.drops)if(d.id in st&&rnd()<Math.min(1,d.p*(el?2.2:1)))take(d.id,ri(...d.n));if(el){take('essence',2+(m.lv>>2));got(drop(tierAt(m.lv),1),lv)}else if(rnd()<m.eq.p*(lv>=10?.45:1))got(drop(m.eq.tier,0),lv)}
   // 들판의 우두머리: 그날 처음 잡은 것만 재료를 온전히 내놓는다
   const bs=field.filter(b=>MONSTERS[b].lv<=lv+2).sort((a,b)=>MONSTERS[b].lv-MONSTERS[a].lv),n=Math.floor(o.boss*f+rnd());
   for(let i=0;i<n&&bs.length;i++){const id=bs[i%Math.min(bs.length,o.spread)],b=MONSTERS[id],first=i<Math.min(bs.length,o.spread);gold+=(b.gold[0]+b.gold[1])/2;for(const d of b.drops)if(d.id in st&&rnd()<d.p){const q=ri(...d.n);take(d.id,first?q:Math.floor(q*.25+rnd()))}got(drop(b.eq.tier,b.eq.minRarity||0),lv);const ro=relicOf(id);if(ro){rel.f[ro.k]=(rel.f[ro.k]||0)+RELICS[ro.k].n+(first?RELIC.day:0)}}
   const ds=Object.values(DUNGEONS).flatMap(d=>[0,1].filter(h=>minAt(d,h)<=lv&&lvAt(d,h)<=lv+2).map(h=>[d,h])).sort((a,b)=>lvAt(...b)-lvAt(...a)),m=Math.floor(o.dun*f+rnd());
   for(let i=0;i<m&&ds.length;i++){const[d,h]=ds[i%Math.min(ds.length,o.spread)],first=i<Math.min(ds.length,o.spread),c=dungeonChest(lvAt(d,h),h,first);gold+=c.gold;take('essence',c.essence);take(rnd()<.5?'stone_w':'stone_a',c.stones);for(let j=0;j<c.gear;j++)got(drop(tierAt(lvAt(d,h)),j?1:Math.min(3,c.minRarity)),lv);const ro=relicOf(d.boss.m);if(ro){const R=RELICS[ro.k];rel.f[ro.k]=(rel.f[ro.k]||0)+Math.round((ro.main?R.n:Math.max(2,R.n-2))*(h?1.5:1))+(first?RELIC.day:0)}}
   const db=dailyBonus(lv);gold+=db.gold*f;if(rnd()<f*.8)for(const[id,q]of db.items)take(id,q);if(rnd()<f*2/7)take('stone_w',1);if(rnd()<f*2/7)take('stone_a',1);if(rnd()<f/7){const w=weeklyReward(Math.min(50,Math.max(5,lv)));gold+=w.gold;for(const[id,q]of w.items)take(id,q)}
   relics(lv);if(lv>=15&&o.care)for(const[id,q]of[['stone_w',SHOP_DAY.stone_w],['stone_a',SHOP_DAY.stone_a]]){const p=shopPrice(ITEMS[id],lv);for(let i=0;i<q*f*o.care&&gold>p*3;i++){gold-=p;take(id,1)}}
   forge(lv)}
  left=0;if(marks.includes(lv+1)){const L=lv+1;relics(L);forge(L);out[L]={p:pw(eq,L),e:S.map(s=>eq[s]?.e||0),r:S.map(s=>eq[s]?.r||0),t:S.map(s=>ITEMS[eq[s]?.id]?.tier||0),fails,day}}
 }return out}
// days: 만렙까지의 날, kills·boss·dun: 하루에 잡는 수와 도는 수, spread: 하루에 돌아가며 찾는 우두머리와 던전의 가짓수, care: 가게의 영석을 사는 몫
const PLAY={가볍게:{days:45,kills:350,boss:1,dun:.7,spread:2,care:.5},보통:{days:25,kills:700,boss:3,dun:1.5,spread:3,care:.8},몰아서:{days:13,kills:660,boss:10,dun:6,spread:5,care:1}};
const marks=[20,25,28,30,33,35,38,40,42,45,47,50],N=+process.argv[2]||200,av=a=>a.reduce((x,y)=>x+y,0)/a.length,q=(a,k)=>a.sort((x,y)=>x-y)[Math.floor(a.length*k)];
for(const[n,o]of Object.entries(PLAY)){const T=Array.from({length:N},()=>run(o,marks));console.log('== '+n);for(const L of marks){const X=T.map(t=>t[L]);console.log(L,'일',X[0].day.toFixed(0),'평균강화',av(X.map(x=>av(x.e))).toFixed(1),'최고',av(X.map(x=>Math.max(...x.e))).toFixed(1),'+10 수',av(X.map(x=>x.e.filter(v=>v>=10).length)).toFixed(1),'전설',av(X.map(x=>x.r.filter(v=>v>=4).length)).toFixed(1),'영웅',av(X.map(x=>x.r.filter(v=>v===3).length)).toFixed(1),'단계',av(X.map(x=>av(x.t))).toFixed(1),'실패',av(X.map(x=>x.fails)).toFixed(0),'전투력 중앙',q(X.map(x=>x.p),.5),'하위25%',q(X.map(x=>x.p),.25),'상위25%',q(X.map(x=>x.p),.75))}}
