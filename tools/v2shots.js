// Screenshots of v2 features: clams, golden fish, combo/frenzy HUD, rare card, chest roulette, achievements.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2];
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(500);
  await p.tap('#playBtn');await p.evaluate(()=>DG.setBot(true));
  await p.evaluate(()=>DG.ff(56));await p.waitForTimeout(250);
  // put a clam and golden fish on screen, start frenzy
  await p.evaluate(()=>{const G=DG.G,PL=DG.PL;DG.mk('clam',PL.x+90,PL.y-120);DG.mk('gold',PL.x-110,PL.y+60);G.combo=187;G.comboT=2;DG.frenzy(5)});
  await p.waitForTimeout(500);await p.screenshot({path:out+'/v2_play.png'});
  // rare card
  await p.evaluate(()=>{DG.setBot(false);DG.G.pending=1});await p.waitForTimeout(150);
  await p.evaluate(()=>DG.forceRare());await p.waitForTimeout(500);await p.screenshot({path:out+'/v2_rare.png'});
  await p.locator('#cards .card').first().tap();await p.waitForTimeout(200);
  // chest roulette
  await p.evaluate(()=>DG.chest(true));await p.waitForTimeout(500);await p.screenshot({path:out+'/v2_chest_spin.png'});
  await p.waitForTimeout(1800);await p.screenshot({path:out+'/v2_chest_done.png'});
  await p.waitForSelector('#chestOk:not([disabled])');await p.tap('#chestOk');await p.waitForTimeout(300);
  await p.tap('#pauseBtn');await p.waitForTimeout(200);await p.tap('#quitBtn');await p.waitForTimeout(500);
  await p.screenshot({path:out+'/v2_over.png',fullPage:true});
  await p.tap('#ovMenu');await p.waitForTimeout(300);await p.screenshot({path:out+'/v2_menu.png'});
  await p.tap('#achBtn');await p.waitForTimeout(300);await p.screenshot({path:out+'/v2_ach.png'});
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
