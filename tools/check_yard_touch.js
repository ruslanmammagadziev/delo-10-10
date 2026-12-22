async page=>{
// Local-only probe with actual Chromium multi-touch, scene, audio and clock.
const q=await page.context().browser().newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:710}});
const errors=[],url='http://127.0.0.1:8794/?tgWebAppStartParam=square&check=yard';
q.on('pageerror',e=>errors.push(e.message));
try{
  await q.route(url,async route=>{
    const response=await route.fetch();
    const body=(await response.text())
      .replace('  let last=0,savedAt=0,loaded=false;','  window.qa={world,p,cam,h,act,place,travel,update,music,keys};let last=0,savedAt=0,loaded=false;')
      .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;')
      .replace('return {update,unlock,beat,choreography,targets};','return {update,unlock,beat,choreography,targets,probe:()=>[ctx?.state,level?.gain.value,!!audio&&!audio.paused&&audio.readyState>=2,audio?.currentTime,filter?.frequency.value,audio?.duration,audio?.currentSrc]};');
    await route.fulfill({response,body});
  });
  await q.goto(url,{waitUntil:'domcontentloaded'});
  await q.waitForFunction(()=>window.qa?.world.ready(0,0),null,{timeout:25000});
  await q.evaluate(async()=>{qa.travel(0);qa.h.quiet=false;await qa.world.loadWedding();
    qa.place(-36.8,10.9,Math.atan2(-1.9,-8.2));
    qa.advance=n=>{for(let i=0;i<n;i++)qa.update(1/60);return {x:qa.p.x,z:qa.p.z,speed:qa.p.speed,lift:qa.p.lift}}});
  await q.waitForTimeout(400);
  const session=await q.context().newCDPSession(q);
  const point=async(sel,id,dy)=>{
    const b=await q.locator(sel).boundingBox();
    return {x:b.x+b.width/2,y:b.y+b.height*dy,id};
  };
  const finger=await point('#stick',1,.15),hop=await point('[data-go="jump"]',2,.5);
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
  const advance=n=>q.evaluate(n=>qa.advance(n),n);
  await touch('Start',finger);
  const run=await advance(9);
  await touch('Start',finger,hop);
  const peak=await advance(26);
  await touch('End',hop);
  const landed=await advance(42);
  await touch('End');
  const stopped=await advance(2);
  if(run.speed<6||peak.lift<.6||peak.speed<6||landed.speed<6||landed.lift>.03||stopped.speed)
    throw Error('multi-touch '+JSON.stringify({run,peak,landed,stopped}));
  await q.waitForFunction(()=>qa.music.probe()[2],null,{timeout:6000});
  const listen=async xy=>{
    await q.evaluate(([x,z])=>qa.place(x,z,2.02458),xy);
    await q.waitForTimeout(850);
    return q.evaluate(()=>qa.music.probe());
  };
  const byBridge=await listen([-20.63,19.82]),street=await listen([-14.7,11.67]),entrance=await listen([-9.29,5.74]);
  const ring=await listen([-6,-1]);
  await q.evaluate(()=>qa.act('dance'));await q.waitForTimeout(400);
  const dance=await q.evaluate(()=>qa.music.probe());
  await q.evaluate(()=>qa.act('dance'));const back=await listen([-14.7,11.67]);
  await q.evaluate(()=>qa.h.quiet=true);await q.waitForTimeout(300);
  const mute=await q.evaluate(()=>qa.music.probe());
  await q.evaluate(()=>qa.h.quiet=false);const far=await listen([54,39]);
  if(!(byBridge[1]>.001&&byBridge[1]<street[1]&&street[1]<entrance[1]&&entrance[1]<ring[1]&&
    Math.abs(dance[1]-.46)<.01&&dance[3]>ring[3]&&dance[3]-ring[3]<1.5&&ring[5]>439&&ring[6].endsWith('/wedding.af6f4bc4.mp3')&&back[1]<entrance[1]&&!mute[1]&&!far[2]))
    throw Error('sound '+JSON.stringify({byBridge,street,entrance,ring,dance,back,mute,far}));
  // Walk in from the other end of the bridge, cross the court threshold,
  // turn around and descend. No reset or height input at intermediate turns.
  const routes=await q.evaluate(async()=>{
    const {world,p,keys,cam,update,place}=qa;
    const report=[];
    for(const path of world.scenery.yardRoutes){
      const points=[[-5.41,27.245],...path];
      place(...points[0],0);update(0);
      keys.add('KeyW');
      let peak=0;
      for(const [x,z] of [...path,...points.slice(0,-1).reverse()]){
        let n=0;
        while(Math.hypot(x-p.x,z-p.z)>.065){
          if(n++>320)throw Error('Blocked at '+[p.x,p.z,p.footY]+' heading to '+[x,z]);
          cam.yaw=Math.atan2(z-p.z,x-p.x);
          const y=p.footY;
          update(1/60);
          if(p.lift>.02||Math.abs(p.footY-y)>.31)throw Error('Lost support at '+[p.x,p.z]);
          peak=Math.max(peak,p.footY);
        }
        if(x===-6&&Math.abs(p.footY-.454)>.02)throw Error('Below dance floor');
      }
      keys.clear();report.push(+peak.toFixed(3));
    }
    return report;
  });
  if(errors.length)throw Error(errors.join(', '));
  return {run,peak,landed,stopped,routes,gain:[byBridge,street,entrance,ring,dance,back,mute,far].map(v=>+v[1].toFixed(3))};
}finally{await q.close()}
}