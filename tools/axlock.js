// Affix range display + per-line lock reroll checks.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.shards=20000;s.inv.push({id:501,b:'jetfin',r:5,l:30,g:0},{id:502,b:'luckpearl',r:1,l:3,g:0});localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  const openBy=async(alt,rk)=>{const t=p.locator('#gInv .gi');const n=await t.count();for(let i=0;i<n;i++){if(await t.nth(i).locator('img').getAttribute('alt')!==alt)continue;await t.nth(i).tap();await p.waitForTimeout(150);
    if((await p.textContent('#gsBody .rk')).startsWith(rk))return;await p.locator('#gsBody > .btn').last().tap();await p.waitForTimeout(150)}throw new Error('not found '+alt)};
  await p.reload();await p.waitForTimeout(400);await p.tap('#gearBtn');await p.waitForTimeout(300);
  await openBy('제트 지느러미','신화');await p.waitForTimeout(200);
  const get=()=>p.evaluate(()=>{const S=JSON.parse(localStorage.getItem('deepglow.save.v1'));const it=S.inv.find(i=>i.id===501);return{ax:JSON.stringify(it.ax),axl:JSON.stringify(it.axl||[]),shards:S.shards,btn:[...document.querySelectorAll('#gsBody .gbtns .btn')].map(b=>b.textContent).find(t=>t.startsWith('재련'))}});
  console.log('start',await get());
  await p.locator('#gsBody .axl').nth(0).tap();await p.waitForTimeout(100);
  await p.locator('#gsBody .axl').nth(1).tap();await p.waitForTimeout(100);
  await p.locator('#gsBody .axl').nth(2).tap();await p.waitForTimeout(200); // should toast, refuse
  const s1=await get();console.log('2 locked',s1);
  const keep=JSON.parse(s1.ax).slice(0,2);let ok=true;
  for(let i=0;i<30;i++){const rb=p.locator('#gsBody .gbtns .btn',{hasText:'재련'});await rb.tap();await p.waitForTimeout(30);const s=await get();const ax=JSON.parse(s.ax);
    if(JSON.stringify(ax.slice(0,2))!==JSON.stringify(keep)||new Set(ax.map(a=>a[0])).size!==3)ok=false}
  const s2=await get();console.log('after 30 rerolls keep ok:',ok,s2,'spent',s1.shards-s2.shards);
  await p.locator('#gsBody details summary').tap();await p.waitForTimeout(200);
  await p.screenshot({path:out+'/ax_sheet.png',fullPage:true});
  await p.locator('#gsBody > .btn').last().tap();await p.waitForTimeout(200);await openBy('행운의 진주','고급');await p.waitForTimeout(200);
  console.log('r1 lock buttons:',await p.locator('#gsBody .axl').count());await p.screenshot({path:out+'/ax_r1.png'});
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
