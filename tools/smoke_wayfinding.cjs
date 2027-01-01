// Emulated Telegram client, loopback game server and disposable PGlite.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8797,base='http://127.0.0.1:'+port,output=process.env.KUBACHI_RP_SHOTS;
(async()=>{
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
  let browser,page;
  const shot=async(name,p=page)=>{if(output)await p.screenshot({path:output+'/quick-'+name+'.png'})};
  const errors=[];
  try{
    let source;
    for(let i=0;i<80&&!source;i++)try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key));
    const body=source.replace(key,'window.qa={p,cam,d,keys,trip,navigation,spots,world,h,voice,travel,act,place,get marker(){return marker},boardBus(){boardPassenger(null,Object.assign(shuttle.bus,Shuttle.sample(live.clock())))},get days(){return days},get live(){return live},get ready(){return loaded}};'+key)
      .replace("p.hour=['festival','power']", "p.hour=window.previewHour!==undefined?window.previewHour:['festival','power']")
      .replace('const phase=()=>clock()%3600000','const phase=()=>window.fakePhase??clock()%3600000').replace('cycle=()=>Math.floor(clock()/3600000)','cycle=()=>window.fakeHour??Math.floor(clock()/3600000)');
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    async function client(user){
      const p=await browser.newPage({viewport:{width:390,height:844},isMobile:false,hasTouch:true,deviceScaleFactor:1});
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))});
      await p.route('**/*',r=>{
        const url=new URL(r.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4'))return r.abort();
        return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
      });
      await p.goto(base+'/?smoke=1#tgWebAppData=test-'+user,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.qa?.ready,null,{timeout:70000});
      await p.locator('[data-go="heroGo"]').click();
      await p.waitForFunction(()=>qa.live.active);
      await p.evaluate(()=>qa.travel(0));
      return p;
    }
    const click=(key,p=page)=>p.locator('[data-go="'+key+'"]:visible').first().click({timeout:15000});
    page=await client('a');
    await page.evaluate(()=>qa.act('map'));
    await page.locator('[data-vm="places"]').click();
    await click('stop5');await click('mark5');
    await page.waitForSelector('#navigator:visible');
    await page.waitForTimeout(950);await shot('nav-foot');
    const coords=()=>page.evaluate(()=>[qa.cam.yaw,qa.cam.pitch,qa.p.a]);
    await page.mouse.move(195,380);const before=await coords();
    await page.mouse.move(280,452,{steps:8});const after=await coords();
    console.log('Hover',before,after);
    assert(after[0]>before[0]+.16&&after[1]>before[1]);
    await page.locator('#navigator').click();
    await page.locator('[data-vm="places"]').click();
    const paused=await coords();await page.mouse.move(180,440);await page.mouse.move(289,400);
    assert.deepEqual(paused,await coords());await shot('nav-map');
    const rect=await page.locator('#map').boundingBox();
    await page.mouse.click(rect.x+rect.width*.25,rect.y+rect.height*.69);
    await page.waitForFunction(()=>qa.marker==='pin',null,{timeout:6000});
    await page.waitForSelector('#navigator:visible');await shot('nav-pin');
    await page.evaluate(()=>{qa.travel(0,true);qa.act('mark5')});
    await page.waitForFunction(()=>qa.p.car>=0);await page.waitForTimeout(750);
    async function clearDashboard(){
      const controls=await page.evaluate(()=>[
        '#route','#route .compass','#task','#look [data-go=radio]','#driving-views',
        '#driving-views [data-go=face]','#driving-views [data-go=rear]'
      ].map(selector=>{
        const el=document.querySelector(selector),s=getComputedStyle(el),r=el.getBoundingClientRect();
        return [selector,s.backgroundColor,s.backgroundImage,s.backdropFilter,s.boxShadow,r.width,r.height];
      }));
      for(const [selector,bg,image,blur,shadow,w,h] of controls){
        assert.deepEqual([bg,image,blur,shadow],['rgba(0, 0, 0, 0)','none','none','none'],selector);
        assert(w>=44&&h>=44,selector+' '+w+'×'+h);
      }
    }
    await shot('nav-portrait');await clearDashboard();
    await page.setViewportSize({width:844,height:390});
    await page.waitForTimeout(1000);await shot('nav-wide');await clearDashboard();
    const overlay=await page.locator('#navigator').evaluate(el=>{
      const c=el.firstChild,ctx=c.getContext('2d'),style=getComputedStyle(el);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;
      let clear=0,ink=0;
      for(let i=3;i<pixels.length;i+=4){if(pixels[i]===0)clear++;if(pixels[i]>200)ink++}
      return [style.backgroundColor,clear/(pixels.length/4),ink];
    });
    console.log('Transparent overlay',overlay);
    assert(overlay[0]==='rgba(0, 0, 0, 0)'&&overlay[1]>.25&&overlay[2]>200);
    await page.evaluate(()=>window.previewHour=18.7);
    await page.waitForFunction(()=>qa.p.hour===18.7);
    await page.waitForTimeout(700);await shot('nav-dusk');
    await page.evaluate(()=>delete window.previewHour);
    await page.mouse.move(390,199);
    const wheel=await coords();await page.mouse.move(515,220,{steps:5});
    const turned=await coords();
    console.log('Car',wheel,turned);
    assert(turned[0]>wheel[0]+.18&&Math.abs(turned[2]-wheel[2])<.01);
    await page.keyboard.down('w');await page.waitForTimeout(1100);await page.keyboard.up('w');
    await page.setViewportSize({width:1280,height:720});
    await page.waitForTimeout(1400);await shot('nav-desk');
    const baseHour=await page.evaluate(()=>qa.p.hour);
    for(const [hour,phase] of [[1,2700001],[1,2790000],[1,2880000],[1,3059999],[3,1550000],[18,1550000],[18,2800000]]){
      await page.evaluate(([a,t])=>{window.fakeHour=a;window.fakePhase=t},[hour,phase]);
      await page.waitForTimeout(400);
      const row=await page.evaluate(()=>[qa.p.hour,qa.p.valleyMist,qa.p.blackout,qa.world.weather.state?.fog]);
      console.log('Weather',hour,phase,row);
      assert(Math.abs(row[0]-baseHour)<.4);assert.equal(row[2],hour===18&&phase===1550000);
      if(phase===2880000)assert(row[1]>.95);if(phase===2700001||phase===3059999)assert(row[1]<.01);
    }
    await page.setViewportSize({width:844,height:390});
    await page.evaluate(()=>{window.fakePhase=1200000;window.previewHour=13;qa.place(99,7,-.36);qa.act('mark8')});
    // Let the test outage toast expire before comparing against the bright sky.
    await page.waitForTimeout(5100);await shot('nav-bend');
    await page.evaluate(()=>{window.previewHour=18.6;qa.place(-73,1,-2.84);qa.act('mark9')});
    await page.waitForTimeout(1700);await shot('nav-hill');
    await page.locator('#driving-views [data-go=face]').click();
    await page.waitForFunction(()=>qa.cam.driveLens?.id==='far');
    await page.locator('#driving-views [data-go=rear]').click();
    await page.waitForFunction(()=>qa.cam.rear);
    await clearDashboard();
    await page.waitForFunction(()=>!qa.cam.rear);
    await page.locator('#look [data-go=radio]').click();
    await page.waitForSelector('#car-radio:visible');
    await page.locator('#car-radio [data-fm=close]').click();
    await page.waitForSelector('#look [data-go=radio]:visible');
    await page.waitForSelector('#car-radio:visible',{state:'hidden'});
    await page.evaluate(()=>qa.act('unmark'));
    await page.waitForSelector('#navigator:visible',{state:'hidden'});
    const pause=page.locator('#pause-menu'),esc=()=>page.keyboard.press('Escape');
    const pose=()=>page.evaluate(()=>[qa.p.x,qa.p.z,qa.p.a,qa.p.speed,qa.h.hour,qa.d.seconds]);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>qa.p.speed>1);
    await page.keyboard.down('Escape');await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');await page.keyboard.up('w');
    await pause.waitFor({timeout:4500});
    const stopped=await pose();await page.keyboard.press('e');await page.keyboard.press('m');
    await page.mouse.move(246,179);await page.waitForTimeout(900);
    assert.deepEqual(stopped,await pose());
    assert(await page.evaluate(()=>qa.live.active&&!qa.keys.size&&qa.p.car>=0));
    await shot('pause-online');
    const atlas=pause.locator('#pause-atlas'),clear=pause.locator('[data-chart=clear]');
    const checkLayout=async()=>{
      assert(await pause.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1&&getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'));
      assert(await atlas.evaluate(e=>e.clientWidth>150&&e.clientHeight>130));
    };
    await checkLayout();
    const plot=await atlas.boundingBox();
    await page.mouse.move(plot.x+90,plot.y+85);await page.mouse.down();
    await page.mouse.move(plot.x+130,plot.y+95,{steps:4});await page.mouse.up();
    assert.equal(await page.evaluate(()=>qa.marker),null);
    for(const key of ['in','out','fit'])await pause.locator('[data-chart='+key+']').click();
    await page.waitForTimeout(150);
    await atlas.click({position:{x:32,y:45}});
    await clear.waitFor({timeout:3000});
    assert.equal(await page.evaluate(()=>qa.marker),'pin');
    await page.waitForTimeout(220);await shot('pause-route');
    await clear.click();assert.equal(await page.evaluate(()=>qa.marker),null);
    await page.setViewportSize({width:1280,height:720});await page.waitForTimeout(550);
    await checkLayout();await shot('pause-desktop');
    await page.setViewportSize({width:844,height:390});await page.waitForTimeout(350);
    await atlas.tap({position:{x:32,y:45}});await clear.waitFor({timeout:3000});
    assert.deepEqual(stopped,await pose());
    await esc();await pause.waitFor({state:'hidden',timeout:4000});
    await page.waitForFunction(t=>qa.d.seconds>t,stopped[5]);
    await page.waitForSelector('#navigator:visible',{timeout:4500});
    await esc();await pause.locator('[data-pause="map"]').click();
    const view=key=>pause.locator('[data-view="'+key+'"]').click({timeout:4000});
    const setting=key=>pause.locator('[data-go="'+key+'"]');
    const pageIs=async screen=>{
      assert.equal(await pause.getAttribute('data-screen'),screen);
      assert.equal(await page.locator('#day .sheet').count(),0);
      assert(await pause.isVisible());
      assert(await pause.evaluate(root=>[root,...root.querySelectorAll('.pv-nav,.pv-content')].every(e=>e.scrollWidth<=e.clientWidth+1)));
    };
    await pageIs('map');await checkLayout();await shot('pause-people');
    await view('past');await pause.locator('.pv-content>strong').waitFor({timeout:5000});
    await view('places');await view('place:5');await pageIs('map');
    await setting('mark5').click();await pageIs(null);
    assert.equal(await page.evaluate(()=>qa.marker),5);
    await pause.locator('[data-pause="map"]').click();
    await esc();await pageIs(null);
    await pause.locator('[data-pause="settings"]').click();await pageIs('settings');
    const frozen=await pose();
    for(const id of ['quality','subtitles','audio']){
      const get=()=>setting(id).getAttribute('aria-checked');
      const old=await get();
      await setting(id).click();assert.notEqual(old,await get());
      await setting(id).click();assert.equal(old,await get());
    }
    await shot('pause-settings');
    await view('controls');await pageIs('settings');await view('data');await pageIs('settings');
    await view('back');await pageIs(null);assert.deepEqual(frozen,await pose());
    await esc();await pause.waitFor({state:'hidden',timeout:3000});
    await page.evaluate(()=>{qa.live.leave();qa.travel(0);delete window.previewHour});
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>!qa.trip.state&&!qa.live.active);
    await page.waitForTimeout(650);await esc();await pause.waitFor();
    const local=await pose();await page.waitForTimeout(800);
    await shot('pause-local');assert.deepEqual(local,await pose());
    for(const [width,height] of [[568,320],[360,640],[390,844]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(260);
      await checkLayout();assert.deepEqual(local,await pose());
      await shot('pause-'+width);
      await pause.locator('[data-pause=map]').tap();await pageIs('map');
      await view('places');await esc();await pageIs(null);
      await pause.locator('[data-pause=settings]').tap();await pageIs('settings');await esc();
      assert.deepEqual(local,await pose());
    }
    await pause.locator('[data-pause="continue"]').click();
    await page.waitForFunction(t=>qa.d.seconds>t,local[5]);
    assert.deepEqual(errors,[]);console.log('Directions, camera, clock, Esc pause, map, settings and resume OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>[window.qa?.live?.active,window.qa?.p.action,window.qa?.p.fest,window.qa?.p.car,window.qa?.p.ride,window.qa?.voice.busy,window.heard,document.body.innerText.slice(0,400)]).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
