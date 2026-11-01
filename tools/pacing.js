// Pacing analysis over N sims: level-up cadence, highlight gaps, boss fight lengths, first evo, golden fish catch rate.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const opts=JSON.parse(process.argv[2]||'{}');const N=+(process.argv[3]||16);
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});
  await p.addInitScript(()=>{window.__DG_SIM=true;window.__DG_SIM_STOPWIN=true});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));
  const rs=[];for(let i=0;i<N;i++)rs.push(await p.evaluate(o=>DG.sim(o),Object.assign({secs:480},opts)));
  const pct=(a,k)=>{if(!a.length)return '-';a=[...a].sort((x,y)=>x-y);return a[Math.floor((a.length-1)*k)]};
  const fmt=a=>`p25/50/75/max=${pct(a,.25)}/${pct(a,.5)}/${pct(a,.75)}/${pct(a,1)} (n=${a.length})`;
  const phases=[[0,60],[60,150],[150,300],[300,450]];
  for(const [a,z] of phases){const gaps=[];for(const r of rs){const lv=r.ev.filter(e=>e[1]==='lv'&&e[0]>=a&&e[0]<z).map(e=>e[0]);for(let i=1;i<lv.length;i++)gaps.push(+(lv[i]-lv[i-1]).toFixed(1))}
    console.log(`levelup gap ${a}-${z}s: ${fmt(gaps)}`)}
  const HL=['chest','evo','frenzy','gold+','elite','clam'];const hg=[];
  for(const r of rs){const ts=[0,...r.ev.filter(e=>HL.includes(e[1])||e[1].startsWith('boss')).map(e=>e[0]),r.t];for(let i=1;i<ts.length;i++)hg.push(+(ts[i]-ts[i-1]).toFixed(1))}
  console.log('highlight gaps (chest/evo/frenzy/gold/elite/clam/boss):',fmt(hg));
  for(const k of ['nautilus','angler','kraken','volcano','serpent','heart','manta','queen','leviathan']){const d=[];for(const r of rs){const s=r.ev.find(e=>e[1]==='boss+'+k),e=r.ev.find(e=>e[1]==='boss-'+k);if(s&&e)d.push(+(e[0]-s[0]).toFixed(1))}console.log(`boss ${k} fight secs: ${fmt(d)}`)}
  console.log('first evo t:',fmt(rs.map(r=>(r.ev.find(e=>e[1]==='evo')||[999])[0])));
  const cnt=k=>rs.reduce((s,r)=>s+r.ev.filter(e=>e[1]===k).length,0);
  console.log(`goldfish caught ${cnt('gold+')} escaped ${cnt('gold-')} | frenzies/run ${(cnt('frenzy')/N).toFixed(1)} | clams/run ${(cnt('clam')/N).toFixed(1)} | chests/run ${(cnt('chest')/N).toFixed(1)}`);
  for(const [a,z] of phases){console.log(`hits taken ${a}-${z}s per run: ${(rs.reduce((s,r)=>s+r.ev.filter(e=>e[1]==='hurt'&&e[0]>=a&&e[0]<z).length,0)/N).toFixed(1)}`)}
  console.log('survival t:',fmt(rs.map(r=>r.t)),'wins',rs.filter(r=>r.won).length);
  await b.close();
})();
