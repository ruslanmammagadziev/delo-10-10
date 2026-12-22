async page=>{
// Invoke with the Playwright CLI and tools/preview_highland.mjs running.
const q=await page.context().browser().newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:740}});
const errors=[];
try{
  q.on('pageerror',e=>errors.push(e.message));
  await q.addInitScript(()=>{
    window.scores=[];
    window.Audio=class extends Audio{constructor(...args){super(...args);window.scores.push(this)}};
  });
  const r=await q.goto('http://127.0.0.1:8794/?tgWebAppStartParam=wedding',{waitUntil:'domcontentloaded'});
  if(!(await r.text()).includes('KubachiWeddingFloor'))throw Error('Stale wedding build');
  const hit=go=>q.locator('[data-go="'+go+'"]').first().tap({timeout:35000});
  const measure=()=>q.evaluate(()=>{
    const songs=window.scores.filter(a=>a.currentSrc.includes('wedding.af6f4bc4.mp3'));
    if(songs.length!==1||songs[0].paused)throw Error('Expected a single running wedding song');
    return songs[0].currentTime;
  });
  await hit('inviteDance');
  await q.waitForFunction(()=>window.scores.some(a=>a.currentTime>.25),null,{timeout:18000});
  const first=await measure();
  const menu=await q.locator('#duets .names button').allTextContents();
  if(menu.length!==6)throw Error('Missing guest choices');
  await hit('inviteGuest3');
  await q.locator('#quick').filter({hasText:menu[3]}).waitFor({timeout:6000});
  await q.waitForTimeout(2700);
  const paired=await measure();
  const stick=await q.locator('#stick').boundingBox(),cx=stick.x+stick.width/2,cy=stick.y+stick.height/2;
  const touch=await q.context().newCDPSession(q);
  for(const type of ['touchStart','touchMove','touchEnd']){
    await touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:cx,y:cy-(type==='touchMove'?36:0),id:1}]});
    await q.waitForTimeout(270);
  }
  await q.locator('[data-go=dance]').filter({hasText:'Танцевать'}).waitFor({timeout:3500});
  await hit('inviteDance');await hit('inviteGuest0');
  await q.locator('#quick').filter({hasText:menu[0]}).waitFor({timeout:6500});
  await q.waitForTimeout(1750);await hit('dance');
  const after=await measure();
  if(first>=paired||paired>=after||errors.length)throw Error('Song interrupted or browser error '+errors.join(', '));
  return {menu,first,paired,after,errors};
}finally{await q.close()}
}