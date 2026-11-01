// Render each ice boss + its patterns in isolation (player invulnerable).
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const out=process.argv[2]||'/tmp';
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(300);
  await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('deepglow.save.v1'));s.ventMax=4;s.iceMax=1;s.zone='ice';s.tut=true;localStorage.setItem('deepglow.save.v1',JSON.stringify(s))});
  await p.reload();await p.waitForTimeout(300);await p.tap('#playBtn');await p.waitForTimeout(700);
  for(const k of ['manta','queen','leviathan']){
    for(const pat of k==='manta'?['freeze','blizzard']:k==='queen'?['prison','freeze']:['breath','icicle']){
      await p.evaluate(([k,pat])=>{DG.manual(true);const G=DG.G;for(const e of G.enemies)e.dead=true;G.eb.length=0;G.hz.length=0;G.bosses.length=0;DG.PL.invT=999;
        for(let i=0;i<6;i++)DG.mk(['icefish','krill','crystal','fcoral','narwhal','krill'][i],DG.PL.x+Math.cos(i)*150,DG.PL.y+Math.sin(i)*150);
        const e=DG.boss(k);e.x=DG.PL.x+120;e.y=DG.PL.y-200;e.st=pat;e.sub=0;e.subT=0;e.stT=0;e.hist=[];DG.manual(false)},[k,pat]);
      await p.waitForTimeout(k==='leviathan'?1400:1100);await p.screenshot({path:`${out}/b_${k}_${pat}.png`});
    }
  }
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
