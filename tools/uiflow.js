// Walks through UI screens and screenshots each: node tools/uiflow.js outdir [w h]
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';const w=+(process.argv[3]||390),h=+(process.argv[4]||844);
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(600);
  const tag=`${w}x${h}`;
  await p.click('#playBtn');await p.evaluate(()=>DG.setBot(true));
  await p.evaluate(()=>DG.ff(3));await p.waitForTimeout(300);
  // force a level-up modal
  await p.evaluate(()=>{DG.G.pending=1});await p.waitForTimeout(700);await p.screenshot({path:`${out}/${tag}_levelup.png`});
  await p.click('#cards .card');await p.waitForTimeout(200);
  await p.evaluate(()=>DG.ff(130));await p.waitForTimeout(400);
  await p.screenshot({path:`${out}/${tag}_play130.png`});
  await p.evaluate(()=>{DG.setBot(false);DG.manual(true)});
  while(await p.evaluate(()=>DG.G.modal==='level')){await p.waitForTimeout(450);await p.locator('#cards .card').first().click();await p.waitForTimeout(150)}
  await p.click('#pauseBtn');await p.waitForTimeout(300);await p.screenshot({path:`${out}/${tag}_pause.png`});
  await p.click('#quitBtn');await p.waitForTimeout(500);await p.screenshot({path:`${out}/${tag}_over.png`,fullPage:true});
  await p.click('#ovShop');await p.waitForTimeout(300);await p.screenshot({path:`${out}/${tag}_shop.png`});
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
