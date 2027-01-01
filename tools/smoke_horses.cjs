// Run from work/game with Playwright available. Test-only hooks stay on loopback.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8952,base='http://127.0.0.1:'+port,output=process.env.KUBACHI_RP_SHOTS;
(async()=>{
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
  let browser,page;
  const shot=async name=>{if(output)await page.screenshot({path:output+'/horse-'+name+'.png'})};
  try{
    let source;
    for(let i=0;i<60&&!source;i++)try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key));
    const body=source.replace('const noon=clamp','p.hour=11;p.nightFog=p.blackout=false;const noon=clamp')
      .replace('if(!leg.active){','if(window.pose||!leg.active){')
      .replace('let pinned=leg.anchor;', 'let pinned=window.pose?null:leg.anchor;')
      .replace('phase=(phase+dt*hz)%1;', 'phase=window.pose?.phase??(phase+dt*hz)%1;')
      .replace('Math.abs(p.speed||0)),moving=smooth','Math.abs(window.pose?.speed??p.speed??0)),moving=smooth')
      .replace('if(!lighting?.(scene,camera,day,dt))',`if((window.pose||window.freezeRide)&&p.horse){
        const angle=.49*Math.cos((window.rideFrame||0)*.021);
        const [X,Y,Z,F]=window.pose?.view||[5.6*Math.sin(angle),1.91,-5.6*Math.cos(angle),36],hero=actors.get('me').o,eye=hero.localToWorld(new T.Vector3(X,Y,Z));
        camera.position.copy(eye);camera.fov=F;camera.lookAt(hero.localToWorld(new T.Vector3(.08,1.206,0)));camera.updateProjectionMatrix();if(window.pose)window.pose.ready=true;
      }
      if(!lighting?.(scene,camera,day,dt))`)
      .replaceAll('requestAnimationFrame(frame);','if(!window.freezeRide)requestAnimationFrame(frame);')
      .replace('!world.device.frame(t,menu)','(!window.freezeRide&&!world.device.frame(t,menu))')
      .replace(key,'window.qa={next(){frame(last+1000/30)},cam,p,driveView,driveKeys,act,travel,place,world,get ready(){return loaded}};'+key)
      .replace('return {device,focusWindow,previewTrim','return {camera,device,focusWindow,previewTrim');
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling']});
    page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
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
    await page.evaluate(()=>{qa.travel(0);qa.place(-18.8,7.58,3.596)});
    const click=k=>page.locator('[data-go="vd:'+k+'"]').first().click({timeout:8000});
    if(process.argv.includes('--ride'))await page.evaluate(()=>qa.place(-6,-44,3.3379421944391554));
    const center=async label=>{
      await page.locator('#tamga').tap();
      await page.waitForSelector('#ring.open');
      assert.equal(await page.locator('#ring [data-sector]').count(),8);
      const button=page.getByRole('menuitem',{name:label,exact:true});
      await button.waitFor({timeout:8000});
      if(label==='Лошадь')await shot('menu');
      await button.tap();
    };
    await center('Лошадь');
    await page.waitForFunction(()=>document.querySelectorAll('.vd-coat img').length===6&&Array.from(document.querySelectorAll('.vd-coat img')).every(i=>i.naturalWidth>0));
    if(!process.argv.includes('--ride')){
      await shot('stable');await page.setViewportSize({width:844,height:390});await shot('stable-wide');
    }
    await click('mount:1');await page.waitForFunction(()=>qa.p.horse===1,null,{timeout:5000});
    await page.getByRole('button',{name:'Галоп',exact:true}).waitFor();
    await page.setViewportSize({width:1024,height:640});
    await page.waitForTimeout(3500);
    if(output&&process.argv.includes('--ride')){
      // Step the real controller and renderer at a fixed 30 Hz, keeping
      // recording latency out of the gait. No pose overrides during the ride.
      const folder=output+'/horse-sequence';
      require('node:fs').mkdirSync(folder,{recursive:true});
      await page.evaluate(()=>{window.freezeRide=true});
      await page.waitForTimeout(300);
      const sample=[];
      for(let i=0;i<174;i++){
        if(i===9){await page.keyboard.down('z');await page.keyboard.down('w')}
        if(i===43)await page.keyboard.up('z');
        if(i===79)await page.keyboard.down('Shift');
        if(i===143){await page.keyboard.up('w');await page.keyboard.up('Shift')}
        const state=await page.evaluate(i=>{
          window.rideFrame=i;
          qa.next();
          const {x,z,a,speed,horse}=qa.p;
          return [x,z,a,speed,qa.world.ground(x,z),horse];
        },i);
        if(i%15===0){console.log(i,state);sample.push(state)}
        await page.screenshot({path:folder+'/f'+String(i).padStart(3,'0')+'.jpg',quality:94});
      }
      assert.ok(sample.every(s=>s[5]===1)&&sample.some(s=>s[3]>=12)&&!sample.at(-1)[3]);
      assert.ok(Math.abs(sample.at(-1)[4]-sample[0][4])>1.5);
      assert.deepEqual(errors,[]);return;
    }
    await shot('play');
    const pose=async(name,view,speed=0,phase=0)=>{
      await page.evaluate(state=>window.pose=state,{view,speed,phase});
      await page.waitForFunction(()=>window.pose.ready,null,{timeout:5000});await shot(name);
    };
    const side=[.1,1.52,5.08,36];

    await pose('standing',side);await pose('saddle',[-3.29,1.9,-3.04,39]);
    for(const n of [0,1,2,3,4,5,6,7])await pose('gallop-'+n,side,12.75,n/8);
    await pose('trot',side,6.7,.28);await pose('walk',side,2.1,.64);
    for(const id of [2,3,4,5,6]){
      await page.evaluate(()=>{qa.act('horse');qa.act('vd:home')});
      await click('horse');await click('mount:'+id);await page.waitForFunction(n=>qa.p.horse===n,id,{timeout:5000});
      await pose('coat-'+id,[3.49,1.68,3.56,36]);
    }
    await page.getByRole('button',{name:'Галоп',exact:true}).tap();
    await center('Спешиться');
    assert.equal(await page.evaluate(()=>qa.p.horse),0);
    await page.waitForSelector('#play [data-go=sprint][aria-pressed=false]');
    assert.deepEqual(errors,[]);console.log('Horse choice, all coats, camera, poses and dismount OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>document.body.innerText.slice(0,270)).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});

