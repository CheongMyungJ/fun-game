// Persistent playtest server: holds one phone-sized page; GET /?js=<code>&shot=<name> evaluates code in page and optionally screenshots.
const {chromium}=require('playwright');const http=require('http');const path=require('path');const url=require('url');
const OUT=process.argv[2]||'/tmp/shots';const PORT=+(process.argv[3]||7788);
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(500);
  http.createServer(async(req,res)=>{
    const q=url.parse(req.url,true).query;let out={};
    try{
      if(q.reload){await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(500)}
      if(q.click){await p.click(q.click,{timeout:3000})}
      if(q.wait)await p.waitForTimeout(+q.wait);
      if(q.js)out.r=await p.evaluate(q.js);
      if(q.shot){await p.waitForTimeout(60);const f=OUT+'/'+q.shot+'.png';await p.screenshot({path:f});out.shot=f}
    }catch(e){out.err=String(e).slice(0,400)}
    if(errs.length){out.pageErrors=errs.splice(0)}
    res.end(JSON.stringify(out));
  }).listen(PORT,()=>console.log('ready',PORT));
})();
