// Verifies touch-drag joystick moves the player and that ult button / pause work with real touch events.
const {chromium}=require('playwright');const path=require('path');
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.join(__dirname,'..','index.html'));await p.waitForTimeout(400);
  await p.tap('#playBtn');await p.waitForTimeout(300);
  const cdp=await ctx.newCDPSession(p);
  const tp=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
  const x0=await p.evaluate(()=>({x:DG.PL.x,y:DG.PL.y}));
  await tp('touchStart',200,600);for(let i=1;i<=10;i++){await tp('touchMove',200+i*8,600);await p.waitForTimeout(16)}
  await p.waitForTimeout(600);
  const x1=await p.evaluate(()=>({x:DG.PL.x,y:DG.PL.y}));
  await tp('touchEnd');await p.waitForTimeout(300);
  const x2=await p.evaluate(()=>({x:DG.PL.x,y:DG.PL.y,act:DG.G&&1}));
  await p.waitForTimeout(300);const x3=await p.evaluate(()=>({x:DG.PL.x}));
  console.log('moved right by',(x1.x-x0.x).toFixed(1),'y drift',(x1.y-x0.y).toFixed(1),'| stopped after release:',Math.abs(x3.x-x2.x)<0.5);
  await p.evaluate(()=>{DG.G.ultK=999});await p.waitForTimeout(150);
  await p.tap('#ultBtn');await p.waitForTimeout(100);
  console.log('ult used:',await p.evaluate(()=>DG.G.ultUses===1));
  await p.tap('#pauseBtn');await p.waitForTimeout(200);console.log('paused:',await p.evaluate(()=>DG.G.paused&&DG.G.modal==='pause'));
  await p.tap('#resumeBtn');await p.waitForTimeout(500);console.log('resumed:',await p.evaluate(()=>!DG.G.paused));
  // drag held while level-up appears, then release, then new drag must work
  await tp('touchStart',200,600);await tp('touchMove',150,600);await p.evaluate(()=>{DG.G.pending=1});await p.waitForTimeout(300);
  await tp('touchEnd');await p.waitForTimeout(500);await p.locator('#cards .card').first().tap();await p.waitForTimeout(200);
  const a=await p.evaluate(()=>DG.PL.x);await tp('touchStart',200,600);for(let i=1;i<=8;i++){await tp('touchMove',200-i*8,600);await p.waitForTimeout(16)}await p.waitForTimeout(400);
  const c=await p.evaluate(()=>DG.PL.x);console.log('dbg',await p.evaluate(()=>({modal:DG.G.modal,paused:DG.G.paused,pend:DG.G.pending,lvHidden:document.querySelector('#lvModal').hidden,chestHidden:document.querySelector('#chestModal').hidden})));await tp('touchEnd');
  console.log('joystick works after level-up modal:',a-c>20,(a-c).toFixed(1));
  console.log(errs.length?errs.join('\n'):'no errors');await b.close();
})();
