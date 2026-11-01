// Vent zone screenshots: menu zone select, early vent, each vent boss.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.depthMax=10;s.best.d10={t:470,kills:1,lvl:1};localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(400);
  await p.locator('#zoneSel button').nth(1).tap();await p.waitForTimeout(300);await p.screenshot({path:out+'/v_menu.png'});
  await p.tap('#playBtn');
  const shot=async(t,name,setup)=>{await p.evaluate(([t,setup])=>{DG.setBot(true);DG.PL.invT=1e9;DG.ff(t-DG.G.t);DG.setBot(false);DG.manual(true);if(setup)eval(setup);DG.play(0,0,.6)},[t,setup||'']);await p.waitForTimeout(150);await p.screenshot({path:out+'/'+name+'.png'})};
  await shot(45,'v_early');
  await shot(160,'v_volcano');
  await shot(312,'v_serpent');
  await shot(451,'v_heart',"const h=DG.G.bosses.find(b=>b.type==='heart');if(h){h.hp=h.maxHp=1e9;h.x=DG.PL.x+110;h.y=DG.PL.y-170;h.st='laser';h.sub=0;h.subT=0;h.stT=0}");
  await p.evaluate(()=>{DG.play(0,0,.7);const h=DG.G.bosses.find(b=>b.type==='heart');if(h){h.x=DG.PL.x+110;h.y=DG.PL.y-170}DG.play(0,0,.7)});await p.waitForTimeout(100);await p.screenshot({path:out+'/v_laser.png'});
  console.log(await p.evaluate(()=>JSON.stringify({t:Math.round(DG.G.t),zone:DG.G.zone,bosses:DG.G.bosses.map(b=>b.type),lava:DG.G.lava.length,smoke:DG.G.smoke.length})));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
