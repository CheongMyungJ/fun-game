// v11: mode tabs (rush/daily), gear sets UI, rush HUD, daily run.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.gold=99999;s.depthMax=10;s.ventMax=4;s.iceMax=2;s.wins=3;s.tut=true;s.seenEvo=true;
    s.meta={might:10,hp:10,regen:5,armor:4,cd:8,area:5,revive:2};
    s.inv.push({id:801,b:'crystal',r:4,l:30,g:0},{id:802,b:'conch',r:3,l:20,g:0},{id:803,b:'silverfin',r:2,l:10,g:0},{id:804,b:'eye',r:5,l:40,g:0},{id:805,b:'coil',r:4,l:1,g:0});s.eq={core:801,shell:802,fins:803,charm:804};
    localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(400);
  await p.locator('#modeSel button').nth(1).tap();await p.waitForTimeout(200);await p.screenshot({path:out+'/m_rush.png',fullPage:true});
  await p.locator('#modeSel button').nth(2).tap();await p.waitForTimeout(200);await p.screenshot({path:out+'/m_daily.png',fullPage:true});
  console.log('daily:',await p.textContent('#modeInfo'));
  await p.tap('#gearBtn');await p.waitForTimeout(300);await p.screenshot({path:out+'/m_gear.png',fullPage:true});
  console.log('gbonus:',await p.textContent('#gBonus'));
  await p.locator('#gSlots button').nth(0).tap();await p.waitForTimeout(250);await p.screenshot({path:out+'/m_sheet.png',fullPage:true});
  await p.locator('#gsBody > .btn').last().tap();await p.tap('#gBack');await p.waitForTimeout(200);
  await p.locator('#modeSel button').nth(1).tap();await p.waitForTimeout(150);await p.tap('#playBtn');await p.waitForTimeout(800);
  console.log('rush modal:',await p.evaluate(()=>({modal:DG.G.modal,pending:DG.G.pending,rush:DG.G.rush})));
  await p.evaluate(()=>{DG.setBot(true);DG.PL.invT=1e9;DG.ff(25-DG.G.t)});await p.evaluate(()=>{DG.manual(false)});await p.waitForTimeout(1500);await p.screenshot({path:out+'/m_rushrun.png'});
  console.log('rush:',await p.evaluate(()=>({t:DG.G.t|0,idx:DG.G.rushIdx,boss:DG.G.bosses.map(b=>b.type),zone:DG.G.zone})));
  await p.evaluate(()=>{DG.ff(170)});console.log('rush later:',await p.evaluate(()=>({t:DG.G.t|0,idx:DG.G.rushIdx,boss:DG.G.bosses.map(b=>b.type),zone:DG.G.zone})));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
