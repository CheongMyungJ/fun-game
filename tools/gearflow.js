// Drives the gear UI: equip, upgrade, single merge, bulk merge, salvage; checks save state after each step.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.gold=5000;s.shards=50;let id=100;
    s.inv.push(...[0,0,0,0,0,0,0,0,0,1].map((r,i)=>({id:++id,b:['silverfin','current'][i%2],r,l:1+i,g:0})));s.inv.push({id:200,b:'eye',r:2,l:1,g:0});
    localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(300);
  const S=()=>p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));return{n:s.inv.length,eq:s.eq,gold:s.gold,shards:s.shards,inv:s.inv.map(i=>i.b+':'+i.r+':'+i.l).join(' ')}});
  console.log('start',JSON.stringify(await S()));
  await p.tap('#gearBtn');await p.waitForTimeout(300);
  // open eye (rare) -> equip
  const tiles=p.locator('#gInv .gi');const n=await tiles.count();
  for(let i=0;i<n;i++){const alt=await tiles.nth(i).locator('img').getAttribute('alt');if(alt==='심연의 눈'){await tiles.nth(i).tap();break}}
  await p.waitForTimeout(200);await p.locator('#gsBody .gbtns .btn').nth(0).tap();await p.waitForTimeout(150);
  // upgrade 3 times
  for(let i=0;i<3;i++){await p.locator('#gsBody .gbtns .btn').nth(1).tap();await p.waitForTimeout(120)}
  await p.screenshot({path:out+'/gf_sheet.png'});
  console.log('after equip+3 upgrades',JSON.stringify(await S()));
  await p.locator('#gsBody > .btn').last().tap();await p.waitForTimeout(200);
  // bulk merge
  await p.tap('#gMerge');await p.waitForTimeout(300);console.log('after bulk merge',JSON.stringify(await S()));
  await p.screenshot({path:out+'/gf_gear.png',fullPage:true});
  // salvage commons (double tap)
  if(await p.locator('#gSalv').isEnabled()){await p.tap('#gSalv');await p.tap('#gSalv');await p.waitForTimeout(200)}
  console.log('after salvage',JSON.stringify(await S()));
  // run with gear starts fine
  await p.tap('#gBack');await p.waitForTimeout(200);await p.tap('#playBtn');await p.waitForTimeout(500);
  console.log('in run gear',await p.evaluate(()=>JSON.stringify({crit:DG.P.crit,maxHp:DG.P.maxHp,speed:DG.P.speed,leg:Object.keys(DG.G.gb.leg)})));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
