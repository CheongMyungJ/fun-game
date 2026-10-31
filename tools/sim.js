// Headless balance sim: node tools/sim.js '<json opts>' runs
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const opts=JSON.parse(process.argv[2]||'{}');const runs=+(process.argv[3]||4);
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{window.__DG_SIM=true});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));
  for(let i=0;i<runs;i++){
    const t0=Date.now();const r=await p.evaluate(o=>DG.sim(o),opts);
    console.log(`t=${r.t}s won=${r.won} lvl=${r.lvl} kills=${r.kills} gold=${r.gold} earned=${r.earned} (${((Date.now()-t0)/1000).toFixed(1)}s) boss=${r.bossT}`);
    console.log('   build:',r.build);console.log('   dmg:',JSON.stringify(r.dmg),' hurt:',JSON.stringify(r.hurt));console.log('   trace[t,lvl,enemies,hp,kills]:',JSON.stringify(r.trace));
  }
  if(errs.length)console.log('ERRORS',errs);await b.close();
})();
