// Screenshots of the gear system: menu badge, gear screen, item sheet, results reveal.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(500);
  await p.screenshot({path:out+'/g_menu.png'});
  await p.tap('#playBtn');await p.evaluate(()=>{DG.setBot(true);DG.PL.invT=1e9;DG.ff(160)});
  // spawn some gear pickups near the player to see their look
  await p.evaluate(()=>{for(let r=0;r<5;r++){const q=DG.G.picks;DG.G.picks.push({kind:'gear',r,x:DG.PL.x-120+r*60,y:DG.PL.y-140,dead:false,vac:false,sp:0,t:0})}DG.setBot(false);DG.manual(true)});
  await p.waitForTimeout(300);await p.screenshot({path:out+'/g_drops.png'});
  await p.evaluate(()=>{for(let i=0;i<6;i++)DG.G.gearGot.push({r:[0,1,2,3,4,2][i]})});
  await p.evaluate(()=>{DG.manual(false)});
  while(await p.evaluate(()=>!!DG.G.modal)){const m=await p.evaluate(()=>DG.G.modal);if(m==='level'){await p.waitForTimeout(420);await p.locator('#cards .card').first().tap()}else if(m==='chest'){await p.waitForSelector('#chestOk:not([disabled])');await p.tap('#chestOk')}else break;await p.waitForTimeout(100)}
  await p.tap('#pauseBtn');await p.waitForTimeout(200);await p.tap('#quitBtn');await p.waitForTimeout(400);
  await p.screenshot({path:out+'/g_reveal0.png'});await p.waitForTimeout(3600);await p.screenshot({path:out+'/g_reveal1.png',fullPage:true});
  await p.tap('#ovMenu');await p.waitForTimeout(300);await p.screenshot({path:out+'/g_menu2.png'});
  await p.tap('#gearBtn');await p.waitForTimeout(400);await p.screenshot({path:out+'/g_gear.png',fullPage:true});
  await p.locator('#gInv .gi').first().tap();await p.waitForTimeout(300);await p.screenshot({path:out+'/g_sheet.png'});
  console.log(await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).inv.map(i=>i.b+':'+i.r+':'+i.l).join(' ')));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
