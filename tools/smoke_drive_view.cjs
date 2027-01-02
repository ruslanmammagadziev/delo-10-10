// Run from work/game with Playwright available. Test-only hooks stay on loopback.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8991,base='http://127.0.0.1:'+port,output=process.env.KUBACHI_RP_SHOTS;
(async()=>{
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
  let browser,page;
  const shot=async name=>{if(output)await page.screenshot({path:output+'/driving-'+name+'.png'})};
  try{
    let source;
    for(let i=0;i<60&&!source;i++)try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key));
    const body=source.replace(key,'window.qa={cam,p,driveView,driveKeys,act,travel,place,world,get ready(){return loaded}};'+key)
      .replace('return {device,focusWindow,previewTrim','return {camera,device,focusWindow,previewTrim');
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling']});
    const nitro=process.argv.includes('--nitro');
    page=await browser.newPage({viewport:nitro?{width:1152,height:680}:{width:844,height:390},isMobile:!nitro,hasTouch:!nitro,deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))});
    await page.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!==base||url.pathname.endsWith('.mp4'))return r.abort();
      return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
    });
    await page.goto(base+'/?smoke=1#tgWebAppData=test-a',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.qa?.ready,null,{timeout:70000});
    await page.locator('[data-go="heroGo"]').click();
    const night=process.argv.includes('--night'),race=nitro||night||process.argv.includes('--race');
    if(race){
      await page.evaluate(night=>qa.act(night?'duelOutlaw':'duelSolo'),night);
      await page.locator('[data-go="duelGo"]:visible').first().click({timeout:18000});
      await page.waitForSelector('#vs-top',{timeout:44000});
      if(nitro){
        const hint=async(state,name)=>{
          const key=page.locator('#wheel .rd-nitro'+state+'[aria-keyshortcuts="N"] kbd.pc-key');
          await key.waitFor({timeout:30000});
          assert(await key.evaluate(k=>{
            const b=k.parentElement,range=document.createRange();
            range.selectNodeContents(b.firstChild);
            const box=b.getBoundingClientRect(),tag=k.getBoundingClientRect();
            return getComputedStyle(k,'::before').content==='"N"'&&range.getBoundingClientRect().right<=tag.left&&
              tag.right<=box.right&&tag.top>=box.top&&tag.bottom<=box.bottom;
          }),'Nitro shortcut must fit beside the timer');
          await shot('nitro-'+name);
        };
        await hint(':disabled','grid');
        await page.keyboard.down('KeyW');
        await hint(':enabled','ready');
        await page.keyboard.press('KeyN');
        await hint('.rd-on','burst');
        await page.keyboard.up('KeyW');
        await hint('.rd-wait','refill');
        assert.deepEqual(errors,[]);
        console.log('Desktop nitro N visible at rest, ready, during boost and refill');return;
      }
      assert.equal(await page.locator('.rd-nitro kbd.pc-key').count(),0);
    }else await page.evaluate(()=>{qa.travel(15,true);qa.place(59.596,-17.549,-2.5823)});
    const camera=page.locator('#driving-views [data-go="face"]'),rear=page.locator('#driving-views [data-go="rear"]');
    await camera.waitFor();
    await page.waitForTimeout(1200);
    const reachable=async()=>{
      const controls=await page.evaluate(()=>[...document.querySelectorAll('#driving-views button,#ride [data-hold],#wheel [data-hold=h]')].map(b=>{
        const {left,top,width,height}=b.getBoundingClientRect();
        const svg=b.querySelector('svg');
        return {
          key:b.dataset.go||b.dataset.hold,
          icon:!!svg&&svg.getBoundingClientRect().width>=24,
          named:!!b.getAttribute('aria-label')&&!b.textContent.trim(),
          reachable:width>=44&&height>=44&&b.contains(document.elementFromPoint(left+width/2,top+height/2))
        };
      }));
      assert.deepEqual(controls.map(b=>b.key).sort(),['a','d','face','h','rear','s','w']);
      for(const b of controls)assert(b.icon&&b.named&&b.reachable,JSON.stringify(b));
    };
    await reachable();
    const frame=()=>page.evaluate(()=>{
      const {p,cam,world:{camera:c},driveView}=qa,d=c.getWorldDirection(new THREE.Vector3());
      return [driveView.current(),!!cam.rear,Math.round((d.x*Math.cos(p.a)+d.z*Math.sin(p.a))*100),Math.round((c.position.y-(p.chassis?.y??p.roadY??qa.world.ground(p.x,p.z)))*100)/100,Math.round(Math.hypot(c.position.x-p.x,c.position.z-p.z)*100)/100];
    });
    const check=async(i,name)=>{
      await page.waitForFunction(i=>qa.driveView.current()===i,i);
      await page.waitForTimeout(280);
      const f=await frame();console.log(name,f);assert(f[2]>20);
      await shot(name);
    };
    if(race){
      assert(!/NaN/.test(await page.locator('#vs-top').innerText()));
      await shot(night?'night-grid':'grid');await camera.tap();await check(1,night?'night':'race');
      await page.keyboard.down('b');await page.waitForTimeout(370);await shot(night?'night-rear':'race-rear');
      assert((await frame())[2]<-75);await page.keyboard.up('b');
      await page.waitForFunction(()=>!qa.cam.rear&&qa.driveView.current()===1);
      await page.setViewportSize({width:375,height:740});await page.waitForTimeout(390);await shot(night?'night-portrait':'race-portrait');
      await reachable();
      assert.deepEqual(errors,[]);console.log('Race views OK');return;
    }
    if(process.argv.includes('--fleet')){
      await page.setViewportSize({width:665,height:340});
      for(let i=0;i<12;i++){
        await page.evaluate(i=>{
          qa.p.car=i;qa.world.orderCar(i);qa.place(59.596,-17.549,-2.5823);
        },i);
        await page.waitForTimeout(430);
        await page.evaluate(()=>{for(let k=0;k<5&&qa.driveView.current()!==3;k++)qa.driveView.select()});
        await page.waitForFunction(()=>qa.cam.mountKey===qa.p.car*2);
        await page.waitForTimeout(300);
        await check(3,'bonnet-'+i);
      }
      assert.deepEqual(errors,[]);return;
    }
    await page.waitForSelector('#notify',{state:'hidden',timeout:8500});
    await check(0,'follow');
    for(const [i,name] of ['far','high','hood','cab','return'].entries()){
      await camera.tap();await check((i+1)%5,name);
    }
    await rear.tap();
    await page.waitForFunction(()=>qa.cam.rear);
    await page.waitForTimeout(100);
    assert((await frame())[2]<-75);await shot('rear');
    await page.waitForFunction(()=>!qa.cam.rear);
    await page.keyboard.press('v');await check(1,'keyboard');
    await page.keyboard.down('b');await page.waitForTimeout(420);
    assert((await frame())[2]<-75);await page.keyboard.up('b');
    await page.waitForFunction(()=>!qa.cam.rear&&qa.driveView.current()===1);
    // Keep a first thumb on gas throughout both a view change and rear hold.
    const client=await page.context().newCDPSession(page);
    const point=async(el,id)=>{const b=await el.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id}};
    const gas=await point(page.locator('#ride [data-hold=w]'),1);
    const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    const view=await point(camera,2),mirror=await point(rear,3);
    await touch('touchStart',gas);
    await touch('touchStart',gas,view);
    await touch('touchEnd',view);
    await page.waitForFunction(()=>qa.driveView.current()===2&&qa.driveKeys.has('w'));
    await touch('touchStart',gas,mirror);
    await page.waitForTimeout(410);
    assert(await page.evaluate(()=>qa.cam.rear&&qa.driveKeys.has('w')&&qa.p.speed>0));
    assert(await page.locator('#ride [data-hold=s][aria-label="Тормоз"] svg').isVisible());
    await touch('touchEnd',mirror);
    await page.waitForFunction(()=>!qa.cam.rear&&qa.driveKeys.has('w'));
    await touch('touchEnd');
    console.log('Gas held while changing camera and checking behind');
    await page.setViewportSize({width:390,height:844});
    await page.waitForTimeout(500);await reachable();await shot('portrait');
    await camera.tap();await check(3,'hood-portrait');
    await camera.tap();await check(4,'cab-portrait');
    await rear.tap();await page.waitForFunction(()=>qa.cam.rear);
    await rear.tap();await page.waitForFunction(()=>!qa.cam.rear&&qa.cam.driver);
    for(const [width,height] of [[320,568],[568,320],[1366,768]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(300);await reachable();
    }
    await page.evaluate(()=>qa.travel(0));
    await page.locator('#driving-views').waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
    console.log('Camera, rear, keyboard, touch and exit OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>document.body.innerText.slice(0,270)).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
