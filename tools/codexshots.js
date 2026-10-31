// Codex screen: fresh save (starter gift), then a save with many entries; claim a milestone; open entries.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(400);
  console.log('menu codex btn:',await p.textContent('#codexBtn'));
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));
    for(const b of ['crystal','pearlcore','coil','conch','coral','silverfin'])for(let r=0;r<=(b==='crystal'?4:2);r++)s.inv.push({id:500+Object.keys(s.inv).length+r*50+b.length,b,r,l:1,g:0});
    localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(400);
  console.log('after backfill:',await p.textContent('#codexBtn'),'power',await p.textContent('#mPower'));
  await p.tap('#codexBtn');await p.waitForTimeout(300);await p.screenshot({path:out+'/cd_screen.png',fullPage:true});
  const g0=await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).gold);
  await p.locator('#cdMs .cdm').first().tap();await p.waitForTimeout(200);
  await p.locator('#cdMs .cdm').nth(1).tap();await p.waitForTimeout(200);
  const s1=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));return{gold:s.gold,claim:s.codexClaim,n:Object.keys(s.codex).length}});
  console.log('claimed:',JSON.stringify(s1),'gold delta',s1.gold-g0);
  await p.locator('#cdMs .cdm').first().tap();await p.waitForTimeout(200);
  console.log('double claim gold same:',(await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).gold))===s1.gold);
  await p.locator('#cdList .cdcells button').nth(4).tap();await p.waitForTimeout(250);await p.screenshot({path:out+'/cd_entry_leg.png'});
  await p.locator('#gsBody > .btn').last().tap();await p.waitForTimeout(150);
  await p.locator('#cdList .cdcells button').nth(14).tap();await p.waitForTimeout(250);await p.screenshot({path:out+'/cd_entry_locked.png'});
  await p.locator('#gsBody > .btn').last().tap();
  await p.tap('#cdBack');await p.waitForTimeout(200);await p.tap('#playBtn');await p.waitForTimeout(400);
  console.log('run stats include codex:',await p.evaluate(()=>JSON.stringify({maxHp:DG.P.maxHp,might:DG.P.might.toFixed(3)})));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
