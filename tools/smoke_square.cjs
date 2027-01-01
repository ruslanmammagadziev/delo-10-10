// Optional browser acceptance test. Build the Telegram page first. Requires Playwright
// in the Node module path and Chrome. No test hooks are shipped in site/index.html.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const voice=process.argv.includes('--voice'),mobile=process.argv.includes('--mobile');
const port=String(Number(process.env.KUBACHI_PREVIEW_PORT)||8968);
const base='http://127.0.0.1:'+port;
async function checkControls(a){
 const session=await a.context().newCDPSession(a);
 const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points});
 const point=async(sel,id)=>{const {x,y,width,height}=await a.locator(sel).first().boundingBox();return {id,x:x+width/2,y:y+height/2}};
 const check=async codes=>{const v=await a.evaluate(()=>[...qa.driveKeys].sort().join(''));assert.equal(v,codes)};
 const stick=await point('#stick',1);
 await touch('Start',stick);await a.waitForTimeout(90);
 await touch('Move',{...stick,y:stick.y-50});await a.waitForTimeout(240);
 assert((await a.evaluate(()=>qa.axes[1]))>.8);
 await touch('Cancel');assert.deepEqual(await a.evaluate(()=>qa.axes),[0,0]);
 console.log('Walk, joystick cancellation OK');
 await a.evaluate(()=>qa.travel(0,true));
 await a.waitForSelector('[data-hold="w"]');
 for(const [width,height] of [[844,390],[390,844],[667,375]]){
   await a.setViewportSize({width,height});await a.waitForTimeout(850);
   const pad=async (k,id)=>point('[data-hold="'+k+'"]',id);
   const gas=await pad('w',1),left=await pad('a',2),right=await pad('d',2),brake=await pad('s',1);
   const rings=async()=>assert(await a.evaluate(()=>{
     const pads=[...document.querySelectorAll('#ride .held')];
     return pads.length===2&&pads.every(b=>{
       const bg=getComputedStyle(b),glow=getComputedStyle(b,'::after');
       return bg.backgroundColor==='rgba(0, 0, 0, 0)'&&bg.backgroundImage==='none'&&bg.boxShadow==='none'&&
         glow.borderRadius==='50%'&&glow.width===glow.height&&glow.boxShadow!=='none';
     });
   }));
   await touch('Start',gas);await touch('Start',gas,left);await check('aw');await rings();
   await touch('Move',gas,{...right,y:right.y-36});await a.waitForTimeout(100);await check('dw');
   await touch('Move',brake,right);await a.waitForTimeout(100);await check('ds');await rings();
   await touch('Cancel');await check('');
   await touch('Start',gas);await touch('Start',gas,right);await check('dw');
   await touch('End',right);await check('w');await touch('End');await check('');
   await touch('Start',gas);await a.evaluate(()=>window.dispatchEvent(new Event('kubachi-pause')));await check('');
   await a.evaluate(()=>window.dispatchEvent(new Event('kubachi-resume')));await touch('End');
   console.log('Multi-touch, slide, release, cancellation, minimize OK',width,height);
 }
 await a.evaluate(()=>qa.act('settings'));await a.locator('[data-go="render-eco"]').click();await a.waitForTimeout(500);
 console.log('Eco',await a.evaluate(()=>[qa.world.device.mode,qa.world.renderer.domElement.width]));assert.equal(await a.evaluate(()=>qa.world.device.mode),'eco');
}
async function main(){
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{
    windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}
  });
  let browser;
  try{
    let source;
    for(let i=0;i<80&&!source;i++){
      if(server.exitCode!==null)throw Error('Local server exited');
      try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,300))}
    }
    if(process.env.KUBACHI_RELEASE_HTML){
      const release=require('node:fs').readFileSync(process.env.KUBACHI_RELEASE_HTML,'utf8');
      assert(release===source,'Local build does not match deployed HTML');source=release;
    }
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key),'Expected a local Telegram build');
    const pageHtml=source.replace(key,'window.qa={get live(){return live},p,travel,act,close,cloud,world,get social(){return social},driveKeys,get axes(){return [touchX,touchY]},get ready(){return loaded}};'+key);
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling',...(voice?['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']:[])]});
    const errors=[];
    const pages=await Promise.all([0,1,2].map(async i=>{
      const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,viewport:i?{width:390,height:844}:{width:896,height:414}});
      page.setDefaultTimeout(75000);
      if(voice)await page.addInitScript(()=>{
        const RTC=window.RTCPeerConnection;
        window.playback=[];
        const AudioPlayer=window.Audio;
        window.Audio=class extends AudioPlayer{
          constructor(...args){super(...args);window.playback.push(this)}
        };
        window.receivers=[];
        window.RTCPeerConnection=class extends RTC{
          constructor(...args){super(...args);window.receivers.push(this)}
        };
      });
      page.on('pageerror',e=>{errors.push(e.message);console.error(i,e.stack?.slice(0,320))});
      page.on('response',r=>{
        if(r.status()===404||r.status()>=500)errors.push(r.status()+' '+new URL(r.url()).pathname);
      });
      page.on('console',e=>{if(e.type()==='error'&&!e.text().startsWith('Failed to load resource'))console.error(i,e.text().slice(-160))});
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4'))return route.abort();
        if(url.pathname==='/')return route.fulfill({body:pageHtml,contentType:'text/html; charset=utf-8'});
        return route.continue();
      });
      await page.goto(base+'/?smoke=1#tgWebAppData=test-'+'abc'[i],{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.qa?.ready).catch(async e=>{
        console.error(i,await page.evaluate(()=>[!!window.qa,document.body.innerText.slice(0,200)]));throw e
      });
      console.log(i,'ready');
      await page.locator('[data-go="heroGo"]').click();
      await page.waitForFunction(()=>qa.live.count===3);
      return page;
    }));
    const all=fn=>Promise.all(pages.map(fn));
    await all((page,i)=>page.evaluate(n=>qa.travel(n),[0,5,4][i]));
    await all(page=>page.waitForFunction(()=>qa.live.people.length===2&&qa.live.people.every(u=>Math.hypot(u.x-qa.p.x,u.z-qa.p.z)>125)));
    await all(page=>page.evaluate(()=>qa.travel(0)));
    await all(page=>page.waitForFunction(()=>qa.live.nearby().length===2&&qa.live.nearby().every(u=>{
      const d=Math.hypot(u.x-qa.p.x,u.z-qa.p.z);
      return d>.48&&d<9;
    })&&document.querySelectorAll('.lv-tag').length===2));
    for(const page of pages){
      const ids=await page.evaluate(()=>qa.live.nearby().map(u=>u.pid));
      assert.equal(new Set(ids).size,2);
    }
    if(voice){
      const [a,b,c]=pages;
      const open=async page=>{
        await page.evaluate(()=>qa.act('liveWorld'));
        for(const code of ['lv:plus','lv:talk','lv:openMic'])await page.locator('#lv-pane [data-go="'+code+'"]').first().click();
        await page.waitForFunction(()=>qa.social.radio.handsFree());
      };
      const heard=page=>page.waitForFunction(async()=>{
        if(!qa.live.people.some(u=>u.voiceLevel>.04))return false;
        if(!playback.some(el=>el.srcObject&&!el.paused&&!el.muted&&el.volume>0))return false;
        for(const pc of receivers)if(pc.connectionState==='connected'){
          const report=await pc.getStats();
          if([...report.values()].some(s=>s.type==='inbound-rtp'&&s.kind==='audio'&&s.bytesReceived>400&&s.totalAudioEnergy>0))return true;
        }
        return false;
      },null,{timeout:30000});
      await open(a);await open(b);
      await Promise.all([heard(a),heard(b)]);
      assert(await c.evaluate(()=>receivers.every(pc=>!pc.getReceivers().some(r=>r.track?.kind==='audio'))));
      console.log('Two-way WebRTC audio decoded with nonzero energy, third player opted out');
      await b.evaluate(()=>qa.act('liveWorld'));
      await b.waitForFunction(()=>!qa.social.radio.handsFree());
      await b.evaluate(()=>{qa.close();qa.travel(4)});
      await a.waitForFunction(()=>receivers.every(pc=>pc.connectionState==='closed')&&!qa.live.people.some(u=>u.voiceLevel>.04));
      await a.evaluate(()=>dispatchEvent(new Event('kubachi-pause')));
      assert(await a.evaluate(()=>!qa.social.radio.handsFree()&&!qa.social.radio.enabled()));
      await a.evaluate(()=>dispatchEvent(new Event('kubachi-resume')));
      await b.evaluate(()=>qa.travel(0));await all(page=>page.waitForFunction(()=>qa.live.nearby().length===2));
      console.log('Menu mute, distance cutoff, Telegram minimize and return OK');
    }
    if(process.argv.includes('--club')){
      const [a,b,c]=pages;
      const seats=await all(page=>page.evaluate(()=>qa.live.seat));
      const click=(page,code)=>page.locator('.sheet [data-go^="'+code+'"]').first().click({timeout:20000});
      const show=(page,code)=>page.evaluate(id=>qa.act(id),code);
      const view=page=>page.evaluate(()=>qa.cloud.api('commons',{seat:qa.live.seat,action:'view'}));
      const before=await all(view);
      await show(a,'nb:person:'+seats[1]);await click(a,'lv:extras:'+seats[1]);await click(a,'nb:tools:'+seats[1]);await click(a,'nb:pay');
      await click(a,'nb:send');await click(a,'nb:send');
      await a.waitForSelector('.sheet [data-go="nb:circle"]');
      const after=await all(view);
      assert.equal(after[0].balance,before[0].balance-500);
      assert.equal(after[1].balance,before[1].balance+500);
      assert.equal(after[2].balance,before[2].balance);
      assert(!after[2].links.some(o=>o.kind==='money'));
      await b.evaluate(()=>{qa.live.leave(true);qa.live.start()});
      await b.waitForFunction(()=>qa.live.count===3);
      assert.equal((await view(b)).balance,after[1].balance);
      await all(page=>page.evaluate(()=>qa.travel(0)));
      await all(page=>page.waitForFunction(()=>qa.live.nearby().length===2));
      await show(c,'nb:pitch');await click(c,'nb:field');
      await c.waitForFunction(()=>qa.p.x< -100&&qa.p.footY>16);
      await c.waitForTimeout(1700);await show(c,'nb:pitch');await click(c,'nb:team:1');
      await c.waitForFunction(()=>!document.querySelector('#vc-body'));
      await c.waitForTimeout(550);await show(c,'nb:kick');
      const game=await view(a);assert.equal(game.football.teams.length,1);
      assert(game.football.ball.dz>7||game.football.scores[0]);
      console.log('Private transaction, re-entry and football observed across three clients OK');
    }
    if(process.argv.includes('--controls'))await checkControls(pages[0]);
    assert.deepEqual(errors,[]);
    console.log('Three separate launches: roster, distant areas, simultaneous arrival on square OK');
  }finally{await browser?.close();server.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
