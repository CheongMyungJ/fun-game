// Summary stats over many sims: node tools/batch.js '<opts>' N
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const opts=JSON.parse(process.argv[2]||'{}');const N=+(process.argv[3]||20);
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});
  await p.addInitScript(()=>{window.__DG_SIM=true;window.__DG_SIM_STOPWIN=true});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(__dirname,'..','index.html'));
  const rs=[];for(let i=0;i<N;i++)rs.push(await p.evaluate(o=>DG.sim(o),opts));
  const ts=rs.map(r=>r.t).sort((a,b)=>a-b);const q=k=>ts[Math.floor((ts.length-1)*k)];
  const wins=rs.filter(r=>r.won).length;
  const death={};for(const r of rs)if(!r.won){const k=r.t<150?'<boss1':r.t<300?'boss1-2':r.t<450?'boss2-3':'kraken';death[k]=(death[k]||0)+1}
  const earned=rs.map(r=>r.earned).reduce((a,b)=>a+b,0)/N;
  console.log(`${JSON.stringify(opts)} N=${N} win=${(wins/N*100).toFixed(0)}% t p25/50/75=${q(.25)}/${q(.5)}/${q(.75)} deaths=${JSON.stringify(death)} avgGold=${earned.toFixed(0)} avgLvl=${(rs.reduce((a,r)=>a+r.lvl,0)/N).toFixed(1)}`);
  if(errs.length)console.log('ERRORS',errs.slice(0,3));await b.close();
})();
