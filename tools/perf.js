// Fast-forwards to given times with the bot, then measures real frame times under CPU throttle & screenshots.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2];const thr=+(process.argv[3]||4);
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(500);
  await p.click('#playBtn');await p.evaluate(()=>DG.setBot(true,'smart'));
  const cdp=await ctx.newCDPSession(p);
  for(const t of [60,170,320,470]){
    const st=await p.evaluate(t=>DG.ff(t-DG.G.t),t);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:thr});
    const fr=await p.evaluate(()=>new Promise(res=>{const ts=[];let l=performance.now();function f(n){ts.push(n-l);l=n;if(ts.length<120)requestAnimationFrame(f);else res(ts)}requestAnimationFrame(f)}));
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    fr.sort((a,b)=>a-b);
    console.log(`t=${Math.round(st.t)} lvl=${st.lvl} enemies=${st.en} frame median=${fr[60].toFixed(1)}ms p90=${fr[108].toFixed(1)}ms over=${await p.evaluate(()=>DG.G.over)}`);
    await p.screenshot({path:`${out}/late_${t}.png`});
    if(await p.evaluate(()=>DG.G.over))break;
  }
  console.log(errs.length?errs.slice(0,5).join('\n'):'no errors');await b.close();
})();
