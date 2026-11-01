// v12: pets screen, account level, fusion card, results.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.gold=99999;s.runs=60;delete s.alvInit;s.tut=true;s.seenEvo=true;s.wins=2;s.meta={might:10,hp:10,revive:2};localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(900);
  console.log('alv:',await p.textContent('#mAlv'));await p.screenshot({path:out+'/p_menu.png'});
  await p.tap('#petBtn');await p.waitForTimeout(200);
  await p.locator('.pet').nth(0).locator('.btn').first().tap();await p.waitForTimeout(150);
  await p.locator('.pet').nth(0).locator('.btn').nth(1).tap();await p.locator('.pet').nth(0).locator('.btn').nth(1).tap();
  await p.locator('.pet').nth(3).locator('.btn').first().tap();await p.waitForTimeout(150);
  await p.screenshot({path:out+'/p_pets.png',fullPage:true});
  console.log('pets:',await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).pets),await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).pet));
  await p.tap('#petBack');await p.waitForTimeout(150);await p.tap('#playBtn');await p.waitForTimeout(700);
  await p.evaluate(()=>{DG.setBot(true);DG.PL.invT=1e9;DG.ff(40)});await p.evaluate(()=>DG.manual(false));await p.waitForTimeout(800);await p.screenshot({path:out+'/p_run.png'});
  // force fusion card
  await p.evaluate(()=>{const G=DG.G;G.weapons.length=0;for(const id of['shard','eel']){G.weapons.push({id,lvl:5,evo:true,cd:.4,q:0,qt:0,ang:0,on:true,pt:0,tick:0,pos:[]})}G.t=Math.max(G.t,120);G.pending=1});
  await p.waitForTimeout(700);await p.screenshot({path:out+'/p_fuse.png'});
  console.log('cards:',await p.evaluate(()=>[...document.querySelectorAll('#cards .cn')].map(e=>e.textContent)));
  await p.locator('#cards .card').first().tap();await p.waitForTimeout(500);
  await p.evaluate(()=>{DG.setBot(true);DG.ff(20)});console.log('fuse:',await p.evaluate(()=>JSON.stringify(DG.G.fuse)),await p.evaluate(()=>Math.round(DG.G.dmgBy.eel||0)));
  await p.evaluate(()=>{DG.PL.invT=0;DG.G.revives=0;DG.PL.hp=1;DG.mk('shark',DG.PL.x+5,DG.PL.y)});await p.evaluate(()=>{DG.setBot(false);DG.manual(false)});await p.waitForTimeout(3000);
  await p.screenshot({path:out+'/p_over.png',fullPage:true});console.log('over:',await p.textContent('#ovAlv'));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
