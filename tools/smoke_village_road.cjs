// Run from work/game with Playwright available. Test-only hooks stay on loopback.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const keyboard=process.argv.includes('--keyboard');
const port=process.env.KUBACHI_PREVIEW_PORT||8991,base='http://127.0.0.1:'+port,output=process.env.KUBACHI_RP_SHOTS;
(async()=>{
  // Advance the timetable without skipping any game or server checks.
  // Only the upper stop needs a server transaction.
  const fixture="import {Shuttle} from '"+require('node:url').pathToFileURL(require('node:path').resolve('server/shuttle.mjs')).href+"';const sample=Shuttle.sample;Shuttle.sample=()=>sample((Shuttle.halts[2].time+2)*1000);";
  const server=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(fixture),'tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
  let browser,page;
  const shot=async name=>{if(output)await page.screenshot({path:output+'/driving-'+name+'.png'})};
  try{
    let source;
    for(let i=0;i<60&&!source;i++)try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key));
    const body=source.replace(key,'window.qa={p,motion,get cattle(){return cattle},get club(){return club},get shuttle(){return shuttle},get live(){return live},law,act,travel,place,world,herdResult,toast,get ready(){return loaded}};'+key)
      .replace('    let time=now();','    let time=window.busTime||(window.rolling?lastTime+dt*1000:now());')
      .replace('    if((visible||aboard())&&Math.abs(time-expected)', '    if(!window.rolling&&!window.busTime&&(visible||aboard())&&Math.abs(time-expected)')
      .replace('    const continuing=visible||aboard();','    const continuing=!window.busTime&&(visible||aboard());')
      .replace('if(!continuing)cursor=time-lag*1000;', 'if(!continuing)cursor=window.busTime||time-lag*1000;')
      .replace('    if(was||aboard()){','    if(!window.busTime&&(was||aboard())){')
      .replace('bus.lag=Math.round(max(0,time-cursor));','bus.lag=0;');
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling']});
    page=await browser.newPage({viewport:{width:844,height:390},isMobile:!keyboard,hasTouch:!keyboard,deviceScaleFactor:1});
    const errors=[];
    if(keyboard)page.on('console',m=>{if(m.text().includes('District fallback'))errors.push(m.text())});
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))});
    await page.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!==base||url.pathname.endsWith('.mp4'))return r.abort();
      return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
    });
    await page.goto(base+'/?smoke=1#tgWebAppData=test-a',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.qa?.ready,null,{timeout:70000});
    await page.locator('[data-go="heroGo"]').click();

    await page.setViewportSize({width:1060,height:610});
    page.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text().slice(-600))});
    await page.waitForFunction(()=>qa.live.active);
    assert(!await page.evaluate(()=>qa.club.actors().some(q=>q.pid==='market-car-club-snow')));
    if(keyboard){
      await page.setViewportSize({width:1280,height:720});
      await page.waitForFunction(()=>qa.world.tileCount>=6&&document.querySelector('[data-go=sprint] .pc-key'));
      assert(await page.evaluate(()=>qa.world.backgroundMap));
      const label=async(selector,name)=>{
        const button=page.locator(selector).first(),key=button.locator('.pc-key');
        assert.equal(await key.getAttribute('data-label'),name);
        const b=await button.boundingBox(),k=await key.boundingBox();
        assert(k.x+k.width>=b.x&&k.x<=b.x+b.width&&k.y+k.height>=b.y-3&&k.y<=b.y+b.height,selector);
        assert(await key.evaluate(e=>{
          const s=getComputedStyle(e);
          return +s.opacity<1&&+s.opacity>.5&&s.borderTopWidth==='0px'&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.boxShadow==='none';
        }),selector);
      };
      assert.equal(await page.locator('#stick .pc-key').count(),0);await label('[data-go=sprint]','Shift');await label('[data-go=jump]','Пробел');
      await label('#tamga','Q');await label('[data-go=auto]','E');await shot('keys-walk');
      await page.evaluate(()=>qa.act('mount:2'));
      await page.waitForSelector('#pad [data-go=horse]');await label('[data-go=horse]','F');
      await label('[data-go=sprint]','Shift');await shot('keys-mounted');
      await page.keyboard.press('KeyF');await page.waitForSelector('[data-go=auto]');
      assert(!await page.evaluate(()=>qa.p.horse));
      await page.keyboard.press('KeyQ');await page.waitForSelector('#tamga[aria-expanded=true]',{state:'attached'});
      await page.keyboard.press('KeyQ');await page.waitForSelector('#tamga[aria-expanded=false]');
      await page.keyboard.press('KeyE');await page.waitForSelector('#ride');
      for(const [go,name] of Object.entries({face:'V',rear:'B',radio:'T',exit:'E',horn:'H'}))
        await label('[data-go='+go+']',name);
      await label('[data-hold=h]','Shift');
      for(const hold of 'adws')assert.equal(await page.locator('[data-hold='+hold+'] .pc-key').count(),0);
      await page.keyboard.down('KeyB');await page.waitForSelector('#driving-views [aria-pressed=true]');
      await label('[data-go=rear]','B');await page.keyboard.up('KeyB');
      await shot('keys-drive');await page.keyboard.press('F3');
      await page.waitForFunction(()=>/^\d+ FPS$/.test(document.querySelector('#kb-meter')?.textContent));
      const meter=await page.locator('#kb-meter').boundingBox();
      assert(meter.height<=14&&meter.width<70&&meter.y+meter.height<=720);
      await shot('keys-fps');
      await page.keyboard.press('F3');await page.waitForSelector('#kb-meter',{state:'detached'});
      await page.keyboard.press('F3');
      await page.keyboard.press('Escape');await page.locator('[data-pause=settings]').click();
      await page.locator('[data-go=render-balanced]').click();
      await page.waitForFunction(()=>qa.world.device.mode==='balanced');
      assert.equal(await page.locator('.pv-quality button').count(),5);
      await shot('keys-settings');
      await page.locator('.pv-content details summary').click();
      await page.waitForSelector('.pv-content details[open] p');
      assert((await page.locator('.pv-content details p').innerText()).includes('CPU'));
      for(const state of ['false','true']){
        await page.keyboard.press('F3');
        await page.waitForSelector('[data-go=meter][aria-checked='+state+']',{state:'attached'});
        assert(await page.locator('.pv-content details').evaluate(d=>d.open));
      }
      await page.locator('[data-go=fpsReport]').scrollIntoViewIfNeeded();
      await shot('keys-details');
      const download=page.waitForEvent('download');
      await page.locator('[data-go=fpsReport]').click();
      const report=JSON.parse(require('fs').readFileSync(await (await download).path(),'utf8'));
      assert(report.rows.length>0&&report.rows.length<=60);
      assert(!/pid|seat|user|chat|token|profileId|initData/i.test(JSON.stringify(report)));
      assert.deepEqual(errors,[]);
      console.log('PC controls, map worker, FPS and diagnostics OK');return;
    }
    assert.equal(await page.locator('.pc-key').count(),0);
    const start=await page.evaluate(()=>[qa.p.x,qa.p.z,qa.world.pass(qa.p,qa.p.x,qa.p.z)]);
    assert.deepEqual(start,[-8.72,13.44,true]);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(()=>Math.hypot(qa.p.x+8.72,qa.p.z-13.44)>2.7,null,{timeout:7500});
    await page.keyboard.up('KeyW');
    console.log('Market arrival and walking clear after retiring automatic events OK');
    if(process.argv.includes('--patrol')){
      // Use the real idle patrol and its bounds. Approach the clear door
      // exactly as a pedestrian would, then use the normal HUD control.
      await page.waitForFunction(()=>{
        const van=qa.motion.traffic().find(c=>c.police==='uaz'&&c.car===7&&Math.abs(c.speed)<3);
        if(!van)return false;
        van.speed=van.sway=0;van.nav=15;van.order={speed:0,steer:0};
        for(const v of [1.54,-1.54]){
          const x=van.x-Math.sin(van.a)*v,z=van.z+Math.cos(van.a)*v;
          if(!qa.world.pass(qa.p,x,z))continue;
          qa.place(x,z,van.a);if(qa.law.canTake(van))return true;
        }
        return false;
      },null,{timeout:35000});
      await shot('uaz');await page.locator('#pad [data-go=steal]').tap({timeout:9000});
      await page.waitForFunction(()=>qa.p.car===7&&qa.p.patrolRide&&qa.law.rank()>=4,null,{timeout:7500});
      await page.waitForSelector('#wanted:not([hidden])');
      await shot('patrol');
      assert.deepEqual(errors,[]);
      console.log('Market UAZ entered from the HUD, four stars OK');
      return;
    }
    if(process.argv.includes('--herd-hud')){
      await page.evaluate(()=>{qa.travel(15,true);qa.place(-132,-681.6,Math.PI)});
      await page.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z)&&qa.p.cattle.length);
      await page.evaluate(()=>{
        const {p,cattle,world}=qa,src=KubachiCattle.sample(0,0,8),{x,z}=p;
        Object.assign(p,{x:src.x,z:src.z,speed:10,cattle:[src],sweepFrom:null,roadY:world.ground(src.x,src.z)});
        document.getElementById('notify').hidden=true;
        cattle.chase.update(p,8,.02,0,true,qa.herdResult);
        if(!document.getElementById('notify').hidden)throw Error('Duplicate chase notification');
        Object.assign(p,{x,z,speed:0,roadY:world.ground(x,z)});
        qa.motion.reset();
        // Hold the real chase at the same instant across orientation changes.
        cattle.chase.update=()=>{};
        qa.law.rank=()=>window.stars||0;
        qa.law.label=()=>'Патруль · 18 м';
      });
      await page.waitForSelector('#herd-alert:not([hidden])');
      const check=async name=>{
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
        const layout=await page.evaluate(()=>{
          const herd=document.querySelector('#herd-alert'),a=herd.getBoundingClientRect(),wanted=document.querySelector('#wanted').getBoundingClientRect();
          const obstacles=document.querySelectorAll('#wanted,#look button,#driving-views button,#navigator,#route,#notify,#car-radio,#wheel button,#tamga');
          const collisions=[];
          for(const node of obstacles){
            const b=node.getBoundingClientRect();
            if(!b.width||!b.height||getComputedStyle(node).visibility==='hidden')continue;
            const touches=r=>r.width&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top;
            if(touches(a)||node.id!=='wanted'&&touches(wanted))collisions.push(node.id||node.dataset.go);
          }
          return {collisions,x:a.x,y:a.y,right:a.right,width:innerWidth,label:herd.innerText,overflow:herd.scrollWidth-herd.clientWidth};
        });
        if(layout.collisions.length||layout.overflow>1)await shot('failed-'+name);
        console.log(name,layout.label.replaceAll('\n',' · '),layout.collisions);
        assert.deepEqual(layout.collisions,[],name);
        assert(layout.x>=0&&layout.right<=layout.width&&layout.overflow<=1,name);
        assert(!/undefined|NaN/.test(layout.label));
      };
      for(const [width,height,top,edge] of [[320,568,60,12],[568,320,36,12],[390,844,96,12],[844,390,51,53],[1280,720,13,16]]){
        await page.setViewportSize({width,height});
        await page.evaluate(([top,edge])=>{
          document.documentElement.style.setProperty('--top',top+'px');
          document.querySelector('#play').style.setProperty('--edge',edge+'px');
          window.stars=0;qa.act('unmark');
          Object.assign(qa.cattle.chase.active,{free:0,gap:12});
          document.getElementById('notify').hidden=true;
        },[top,edge]);
        await page.waitForFunction(()=>document.querySelector('#wanted')?.hidden&&document.querySelector('#herd-alert small')?.textContent.includes('12/45'));
        await check('chase-'+width);
        if(width===390||width===844)await shot('chase-'+width);
        await page.evaluate(()=>{qa.act('face');qa.cattle.chase.active.cornered=2});
        await page.waitForSelector('#herd-alert[data-phase=danger]');
        await check('danger-'+width);
        await page.evaluate(()=>{qa.cattle.chase.active.cornered=0});
        await page.evaluate(()=>{window.stars=3;Object.assign(qa.cattle.chase.active,{gap:48,free:2.1});qa.toast('Двигатель заглох · открой капот',6000)});
        await page.waitForSelector('#wanted:not([hidden])');
        await page.waitForSelector('#herd-alert[data-phase=away]');
        await check('police-'+width);
        await page.evaluate(()=>qa.act('mark0'));
        await page.waitForSelector('#navigator:not([hidden])');
        await check('dual-'+width);
        if(width!==1280)await shot('dual-'+width);
        await page.evaluate(()=>qa.act('radio'));
        await page.waitForSelector('#car-radio:not([hidden])');
        await check('radio-'+width);
        await page.evaluate(()=>qa.act('radio'));
        await page.waitForSelector('#car-radio',{state:'hidden'});
      }
      assert.deepEqual(errors,[]);
      console.log('Chase, route, police, notifications and touch controls OK');
      return;
    }
    if(process.argv.includes('--herd')){
      // Two isolated profiles, real play/sync endpoints. Place one pursuing
      // cow on the lane so the encounter is independent of the grazing clock.
      const friend=await browser.newPage({viewport:{width:704,height:390},isMobile:true,hasTouch:true});
      friend.on('pageerror',e=>errors.push(e.message));
      await friend.route('**/*',r=>{
        const url=new URL(r.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4'))return r.abort();
        return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
      });
      await friend.goto(base+'/?smoke=1#tgWebAppData=test-b',{waitUntil:'domcontentloaded'});
      await friend.waitForFunction(()=>window.qa?.ready,null,{timeout:80000});
      await friend.locator('[data-go="heroGo"]').click();
      const both=[page,friend];
      await Promise.all(both.map((pg,i)=>pg.evaluate(i=>{
        qa.travel(15,!i);qa.place(i?-126:-132,-681.6,i?0:Math.PI);
        window.summary={};
        const watch=()=>{
          const {p,live}=qa;
          if(p.hit?.gored)summary.gored=true;
          if(live.people.some(u=>u.hit?.fall))summary.seenFall=true;
          if(p.cattle.some(c=>c.remote))summary.remote=true;
          requestAnimationFrame(watch);
        };
        watch();
      },i)));
      await Promise.all(both.map(pg=>pg.waitForFunction(()=>qa.live.nearby().length&&qa.world.ready(qa.p.x,qa.p.z)&&qa.p.cattle.length>0,null,{timeout:40000})));
      await page.evaluate(()=>{
        const {p,cattle}=qa,src=KubachiCattle.sample(0,0,8),{x,z}=p;
        Object.assign(p,{x:src.x,z:src.z,speed:10,cattle:[src],sweepFrom:null,roadY:qa.world.ground(src.x,src.z)});
        cattle.chase.update(p,8,.02,0,true,()=>{});
        Object.assign(p,{x,z,speed:0,roadY:qa.world.ground(x,z)});
        const chase=cattle.chase.active,cow=chase.members[0];
        Object.assign(chase,{x,z,trail:[{x,z}],members:[cow]});
        Object.assign(cow,{x:-119,z:-681.6,a:Math.PI,speed:0,rest:0,restStart:0,fall:0,stagger:1.3});
        delete cow.down;qa.motion.reset();
      });
      await page.waitForSelector('#herd-alert:not([hidden])');
      await shot('herd');
      await friend.waitForFunction(()=>summary.remote&&summary.gored,null,{timeout:22000});
      await page.waitForFunction(()=>summary.seenFall,null,{timeout:10500});
      await friend.waitForFunction(()=>!qa.p.hit,null,{timeout:22000});
      assert.deepEqual(errors,[]);
      console.log('Herd reached the second player, driver saw the fall and the walker recovered');
      return;
    }
    // Real keyboard transitions, including an alternate layout's right Shift.
    await page.evaluate(()=>{qa.travel(0);qa.place(-38.3,-10.65,-2.445)});
    await page.waitForFunction(()=>qa.p.car<0&&qa.world.ready(qa.p.x,qa.p.z));
    const pace=async (n,pressed)=>{
      await page.waitForFunction(([n,b])=>Math.abs(qa.p.speed-n)<.1&&document.querySelector('[data-go="sprint"]')?.getAttribute('aria-pressed')===String(b),[n,pressed],{timeout:5000});
    };
    await page.keyboard.down('KeyW');await pace(6.1,false);
    await page.keyboard.down('ShiftLeft');await pace(12.2,true);
    await page.keyboard.up('ShiftLeft');await pace(6.1,false);
    await page.keyboard.down('ShiftRight');await pace(12.2,true);
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await pace(0,false);
    await page.keyboard.up('ShiftRight');await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyZ');await page.keyboard.down('ArrowUp');await pace(2.05,false);
    await page.keyboard.up('ArrowUp');await page.keyboard.up('KeyZ');
    console.log('Both Shift keys, on-the-move release, focus loss and Z walking OK');
    await page.evaluate(()=>{window.busTime=(Shuttle.halts[1].time+3)*1e3;qa.travel(0);qa.place(-36,6.65,1.58)});
    await page.waitForFunction(()=>qa.live.active&&qa.shuttle.prompt());
    await shot('stop');
    await page.evaluate(()=>qa.act('bus'));await page.waitForTimeout(420);await shot('bus');
    await page.locator('[data-go="busBoard"]:visible').first().click();
    await page.waitForFunction(()=>qa.shuttle.aboard());
    if(process.argv.includes('--jam')){
      await page.evaluate(()=>{window.busTime=72000;window.rolling=false;qa.world.request(Shuttle.sample(72000).x,Shuttle.sample(72000).z)});
      await page.waitForFunction(()=>qa.shuttle.visible&&Math.abs(qa.p.x-Shuttle.sample(72000).x)<1&&qa.law.actors().some(q=>q.police==='officer'&&q.idle&&Math.hypot(q.x-qa.p.x,q.z-qa.p.z)<145),null,{timeout:16000});
      await page.evaluate(()=>{
        const k=Shuttle.sample(74400);
        window.officer=qa.law.actors().find(q=>q.police==='officer'&&q.idle);
        Object.assign(officer,{x:k.x,z:k.z,a:k.a+Math.PI,speed:0,nav:15});
        window.rolling=true;window.busTime=0;
      });
      await page.waitForFunction(()=>officer.heard?.bus&&qa.shuttle.aboard(),null,{timeout:16000});
      await shot('yield');
      await page.waitForFunction(()=>qa.shuttle.bus.x>officer.x+5&&qa.shuttle.bus.speed>3);
      assert(await page.evaluate(()=>!officer.hit&&!officer.heard&&officer.nav<1&&qa.shuttle.aboard()));
      // Block the road a second time with a stationary car. No one
      // should be forced out until the passenger actually presses Exit.
      await page.evaluate(()=>{
        const front=Shuttle.sample(79000);
        window.blocker=qa.motion.spawn(7201,front.x,front.z,front.a,0,0);
      });
      await page.waitForFunction(()=>document.querySelector('#bus-next')?.textContent.includes('можно выйти'),null,{timeout:20000});
      await shot('jam');
      assert(await page.evaluate(()=>!qa.shuttle.bus.wait&&qa.shuttle.aboard()&&qa.shuttle.bus.speed<.12));
      await page.locator('[data-go="exit"]:visible').first().click();
      await page.waitForFunction(()=>!qa.shuttle.aboard()&&qa.p.car<0);
      assert(await page.evaluate(()=>{
        const {x,z,a}=qa.shuttle.bus;
        return Math.hypot(qa.p.x-x,qa.p.z-z)<4&&!qa.p.hit&&
          (Math.abs((qa.p.z-z)*Math.cos(a)-(qa.p.x-x)*Math.sin(a))>1.3||Math.hypot(qa.p.x-x,qa.p.z-z)>3.2);
      }));
      await shot('outside');
      await page.evaluate(()=>qa.motion.remove(blocker));
      await page.waitForFunction(()=>qa.shuttle.bus.speed>3);
      assert.deepEqual(errors,[]);
      console.log('Patrol yielded, passenger exited a traffic stop via HUD, shuttle resumed OK');
      return;
    }
    await page.waitForTimeout(790);await shot('busBoard');
    await page.evaluate(()=>qa.act('face'));await page.waitForTimeout(750);await shot('face');
    await page.evaluate(()=>window.busTime+=23800);
    await page.waitForTimeout(1200);await shot('ride');
    assert(!await page.locator('body').innerText().then(s=>s.includes('Ждём связь')));
    await page.evaluate(()=>qa.act('exit'));await page.waitForTimeout(440);
    assert(await page.evaluate(()=>qa.shuttle.aboard()));
    await page.evaluate(()=>window.busTime=(Shuttle.halts[2].time+2)*1000);
    await page.waitForFunction(()=>!qa.shuttle.aboard()&&qa.shuttle.prompt());
    await page.waitForTimeout(1650);await shot('arrive');
    await page.evaluate(()=>qa.act('bus'));
    await page.locator('[data-go="busTake"]:visible').first().click();
    await page.waitForFunction(()=>qa.p.car===8&&qa.p.minibus&&qa.law.rank()>=3,null,{timeout:8500});
    await page.waitForTimeout(5200);await shot('stolen');
    assert(await page.evaluate(()=>!!qa.live.shuttle&&qa.p.minibus&&!qa.shuttle.visible));
    for(const key of ['ShiftLeft','ShiftRight']){
      await page.keyboard.down(key);
      await page.waitForFunction(()=>qa.p.handbrake===true,null,{timeout:5000});
      await page.keyboard.up(key);
      await page.waitForFunction(()=>!qa.p.handbrake,null,{timeout:5000});
    }
    assert.deepEqual(errors,[]);
    console.log('Boarding, cabin, exit, server claim, wanted level and uniqueness OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>[window.qa?.live?.active,window.qa?.shuttle?.visible,window.qa?.p.car,document.body.innerText.slice(0,270)]).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
