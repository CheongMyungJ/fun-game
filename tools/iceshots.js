// v9 content: ice zone, 5 chars, pressure sheet, new weapons, frost gear.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.gold=99999;s.shards=500;s.depthMax=10;s.ventMax=4;s.tut=true;s.seenEvo=true;
    s.meta={might:10,hp:10,regen:5,armor:4,cd:8,area:5,revive:2,magnet:5,xp:8};s.chars={lumi:true,pearl:true,volt:true,sora:true,seri:true};s.sel='seri';
    s.inv.push({id:901,b:'frostcore',r:5,l:50,g:0},{id:902,b:'icemail',r:5,l:50,g:0},{id:903,b:'glidefin',r:5,l:50,g:0},{id:904,b:'aurora',r:5,l:50,g:0});s.eq={core:901,shell:902,fins:903,charm:904};
    localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(400);
  console.log('iceMax after migrate:',await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).iceMax));
  await p.locator('#zoneSel button').nth(2).tap();await p.waitForTimeout(200);
  await p.screenshot({path:out+'/v9_menu.png',fullPage:true});
  await p.tap('#pressBtn');await p.waitForTimeout(200);
  await p.locator('.pzrow').nth(0).tap();await p.locator('.pzrow').nth(5).tap();await p.waitForTimeout(150);
  await p.screenshot({path:out+'/v9_press.png'});
  await p.locator('#gsBody .btn.primary').tap();await p.waitForTimeout(200);
  console.log('pressBtn:',await p.textContent('#pressBtn'));
  await p.tap('#playBtn');await p.waitForTimeout(900);await p.evaluate(()=>DG.setBot(true,'smart'));
  const shot=async(n,t)=>{await p.evaluate(t=>DG.ff(t-DG.G.t),t);await p.evaluate(()=>{DG.manual(false)});await p.waitForTimeout(1200);
    if(await p.evaluate(()=>!!DG.G.modal))await p.evaluate(()=>{});await p.screenshot({path:out+'/'+n+'.png'});
    console.log(n,JSON.stringify(await p.evaluate(()=>DG.info())))};
  await shot('v9_ice_early',45);await shot('v9_manta',158);await shot('v9_icicle',205);await shot('v9_queen',310);await shot('v9_levi',458);
  await p.evaluate(()=>{DG.setBot(false);DG.G.ultK=9999});await p.evaluate(()=>document.querySelector('#ultBtn').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));await p.waitForTimeout(500);await p.screenshot({path:out+'/v9_blizzard.png'});
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
