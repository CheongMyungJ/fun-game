// v7 checks: affixes/stars/lock/reroll in gear sheet, achievements progress, banish + startlv in level-up, new bases.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.gold=50000;s.shards=500;s.meta={banish:2,startlv:2};
    s.inv.push({id:401,b:'magmacore',r:4,l:34,g:0},{id:402,b:'shellback',r:3,l:12,g:0},{id:403,b:'jetfin',r:5,l:55,g:0},{id:404,b:'luckpearl',r:2,l:5,g:0},{id:405,b:'crystal',r:0,l:1,g:0},{id:406,b:'pearlcore',r:0,l:1,g:0});
    localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(400);
  console.log('migrated affixes:',await p.evaluate(()=>JSON.parse(localStorage.getItem('deepglow.save.v1')).inv.map(i=>i.b+':'+(i.ax||[]).length).join(' ')));
  await p.tap('#gearBtn');await p.waitForTimeout(300);await p.screenshot({path:out+'/v7_gear.png',fullPage:true});
  const t=p.locator('#gInv .gi');const n=await t.count();for(let i=0;i<n;i++){if(await t.nth(i).locator('img').getAttribute('alt')==='용암 핵'){await t.nth(i).tap();break}}
  await p.waitForTimeout(250);const ax0=await p.textContent('#gsBody');
  const btns=p.locator('#gsBody .gbtns .btn');const bc=await btns.count();
  for(let i=0;i<bc;i++){const tx=await btns.nth(i).textContent();if(tx.startsWith('잠금')){await btns.nth(i).tap();break}}
  await p.waitForTimeout(150);
  for(let i=0;i<bc;i++){const tx=await p.locator('#gsBody .gbtns .btn').nth(i).textContent();if(tx.startsWith('재련')){await p.locator('#gsBody .gbtns .btn').nth(i).tap();break}}
  await p.waitForTimeout(250);await p.screenshot({path:out+'/v7_sheet.png'});
  const st=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));const it=s.inv.find(i=>i.id===401);return{lock:it.lock,ax:it.ax,shards:s.shards,reroll:s.stat.reroll}});
  console.log('lock+reroll:',JSON.stringify(st));
  await p.locator('#gsBody > .btn').last().tap();await p.tap('#gBack');await p.waitForTimeout(200);
  await p.tap('#achBtn');await p.waitForTimeout(300);await p.screenshot({path:out+'/v7_ach.png',fullPage:true});
  await p.tap('#achBack');await p.waitForTimeout(200);await p.tap('#playBtn');await p.waitForTimeout(700);
  console.log('startlv modal:',await p.evaluate(()=>({modal:DG.G.modal,pending:DG.G.pending,title:document.querySelector('#lvTitle').firstChild.textContent,banish:document.querySelector('#banishBtn').textContent})));
  await p.tap('#banishBtn');await p.waitForTimeout(450);const before=await p.evaluate(()=>[...document.querySelectorAll('#cards .cn')].map(e=>e.textContent));
  await p.locator('#cards .card').first().tap();await p.waitForTimeout(450);
  const after=await p.evaluate(()=>({banned:Object.keys(DG.G.banned),banish:DG.G.banish,cards:[...document.querySelectorAll('#cards .cn')].map(e=>e.textContent)}));
  console.log('banish:',JSON.stringify(before),'->',JSON.stringify(after));
  await p.screenshot({path:out+'/v7_lv.png'});
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
