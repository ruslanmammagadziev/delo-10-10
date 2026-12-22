async page=>{
// Run with playwright-cli against tools/preview_highland.mjs.
// Keep the first touch down while toggling twice with the other hand.
const q=await page.context().browser().newPage({hasTouch:true,isMobile:true,viewport:{width:393,height:735}});
const errors=[],url='http://127.0.0.1:8794/?tgWebAppStartParam=square&check=sprint';
q.on('pageerror',e=>errors.push(e.message));
try{
  await q.route(url,async route=>{
    const response=await route.fetch();
    const body=(await response.text())
      .replace('  let last=0,savedAt=0,loaded=false;', '  window.qa={world,p,place,update};let last=0,savedAt=0,loaded=false;')
      .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;');
    await route.fulfill({response,body});
  });
  await q.goto(url,{waitUntil:'domcontentloaded'});
  await q.waitForFunction(()=>window.qa?.world.ready(0,0),null,{timeout:25000});
  await q.evaluate(()=>qa.place(-36.8,10.9,Math.atan2(-1.9,-8.2)));
  await q.waitForSelector('[data-go=sprint]');
  const session=await q.context().newCDPSession(q);
  const point=async(sel,id,dy)=>{
    const b=await q.locator(sel).boundingBox();
    return {x:b.x+b.width/2,y:b.y+b.height*dy,id};
  };
  const stick=await point('#stick',1,.15),sprint=await point('[data-go=sprint]',2,.5);
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
  const advance=n=>q.evaluate(n=>{
    const {x,z}=qa.p;
    for(let i=0;i<n;i++)qa.update(1/60);
    return [qa.p.speed,Math.hypot(x-qa.p.x,z-qa.p.z),document.querySelector('[data-go=sprint]').ariaPressed];
  },n);
  await touch('Start',stick);const normal=await advance(8);
  await touch('Start',stick,sprint);await touch('End',sprint);const fast=await advance(8);
  await touch('Start',stick,sprint);await touch('End',sprint);const again=await advance(8);
  await touch('End');const stopped=await advance(2);
  const check={normal,fast,again,stopped};
  if(normal[0]!==6.1||fast[0]!==12.2||again[0]!==6.1||stopped[0]!==0||
     fast[2]!=='true'||again[2]!=='false'||Math.abs(fast[1]-2*normal[1])>.01)
    throw Error(JSON.stringify(check));
  const tap=id=>q.locator('[data-go="'+id+'"]:visible').first().tap({timeout:10000});
  await tap('sprint');
  for(const [id,inside] of [['home','build'],['garage','rideNow']]){
    await q.locator('header [data-go='+id+']').tap();
    await q.waitForSelector('[data-go='+inside+']');await tap('close');
    await q.waitForSelector('[data-go=sprint][aria-pressed=true]',{timeout:3000});
  }
  await tap('sprint');
  if((await advance(1))[2]!=='false'||errors.length)throw Error('Toggle after menu '+errors);
  return check;
}finally{await q.close()}
}
