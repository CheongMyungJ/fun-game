// Loads the game in a phone-sized headless browser, plays with the bot, captures screenshots + errors.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp/shots';require('fs').mkdirSync(out,{recursive:true});
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));
  await p.waitForTimeout(800);await p.screenshot({path:out+'/1_menu.png'});
  await p.click('#playBtn');await p.evaluate(()=>DG.setBot(true,'smart'));
  const shots=[[4,'2_early'],[20,'3_lv'],[60,'4_mid']];
  let t0=0;
  for(const [sec,name] of shots){
    // advance game by sec seconds quickly by stepping while auto-picking cards
    await p.evaluate(async(target)=>{const G=DG.G;while(DG.G.t<target&&!DG.G.over){if(DG.G.modal){const c=document.querySelector('#cards .card');if(c){await new Promise(r=>setTimeout(r,420));c.click()}const ok=document.querySelector('#chestOk');if(!document.querySelector('#chestModal').hidden){await new Promise(r=>setTimeout(r,470));ok.click()}}await new Promise(r=>setTimeout(r,16))}},sec);
    await p.screenshot({path:out+'/'+name+'.png'});
  }
  console.log(JSON.stringify(await p.evaluate(()=>({t:DG.G.t,lvl:DG.G.lvl,kills:DG.G.kills,hp:DG.PL.hp,en:DG.G.enemies.length}))));
  console.log(errs.join('\n')||'no errors');await b.close();
})();
