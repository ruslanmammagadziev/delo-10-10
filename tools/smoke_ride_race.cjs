// Two isolated Telegram clients, loopback game server and disposable PGlite.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8795,base='http://127.0.0.1:'+port,output=process.env.KUBACHI_RP_SHOTS;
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
    const body=source.replace('return {device,focusWindow,previewTrim','return {camera,device,focusWindow,previewTrim').replace(key,'window.qa={p,world,h,voice,travel,act,place,trip,cam,boardBus(){boardPassenger(null,Object.assign(shuttle.bus,Shuttle.sample(live.clock())))},get days(){return days},get live(){return live},get ready(){return loaded}};'+key)
      .replace('const phase=()=>clock()%3600000','const phase=()=>window.fakePhase??clock()%3600000');
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    async function client(user){
      const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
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
    const other=await client('b');
    if(process.argv.includes('--trio')){
      const group=[page,other,await client('c')];
      const all=fn=>Promise.all(group.map(fn));
      const invite=await page.evaluate(async()=>(await qa.trip.enter(null,null,null,true)).invite);
      for(const friend of group.slice(1))await friend.evaluate(code=>qa.trip.enter(code),invite);
      await all(p=>p.waitForFunction(()=>qa.trip.state?.peers.length===2));
      await page.evaluate(()=>qa.act('lf:horses'));
      await click('lf:create');
      for(const friend of group.slice(1)){
        await friend.evaluate(()=>qa.act('lf:horses'));
        await click('lf:join',friend);
      }
      await all(p=>p.waitForFunction(()=>qa.live.festival.race?.members.length===3));
      await click('lf:start');
      await all(p=>p.waitForFunction(()=>qa.live.festival.race?.phase==='live'&&qa.p.speed>4,null,{timeout:60000}));
      const positions=()=>all(p=>p.evaluate(()=>[qa.p.x,qa.p.z,qa.p.speed,qa.live.festival.race?.id]));
      const before=await positions(),counts={},drops=[0,0,0],start=Date.now();
      console.log('Three friends mounted',before);
      await all((p,i)=>p.route('**/api/kubachi',route=>{
        const q=route.request().postDataJSON();
        counts[q.op]=(counts[q.op]||0)+1;
        if(Date.now()-start<10000&&['liveRace','live','tripSync','tripPulse'].includes(q.op)){
          if(q.op==='liveRace')drops[i]++;
          return route.abort('internetdisconnected');
        }
        return route.continue();
      }));
      await page.waitForTimeout(8500);
      const during=await positions();
      for(const [i,[x,z,speed,id]] of during.entries()){
        assert.equal(id,before[i][3]);assert(speed>4&&Math.hypot(x-before[i][0],z-before[i][1])>25);
        assert(drops[i]>0);
      }
      console.log('Still riding offline',during,'dropped',drops);
      await all(p=>p.waitForFunction(()=>qa.live.festival.race?.members.every(m=>m.rider.tick>240)&&
        qa.trip.state?.peers.length===2&&qa.live.festival.driving,null,{timeout:20000}));
      console.log('Recovered',await positions(),counts);
      await all(p=>p.waitForFunction(()=>qa.live.festival.race?.phase==='done'&&!qa.live.festival.driving&&!qa.p.horse,null,{timeout:95000}));
      const finishes=await all(p=>p.evaluate(()=>qa.live.festival.race.members.map(m=>m.finish)));
      assert.deepEqual(finishes[0],finishes[1]);assert.deepEqual(finishes[1],finishes[2]);
      assert.equal(finishes[0].length,3);assert(finishes[0].every(Boolean));assert.deepEqual(errors,[]);
      console.log('Three shared finishes',finishes[0],counts);return;
    }
    if(process.argv.includes('--street')){
      const x=-18.8,z=7.58,a=3.596;
      const lineup=async car=>{
        await other.evaluate(({x,z,a,car})=>{
          qa.travel(0,car);qa.place(x+10*Math.cos(a),z+10*Math.sin(a),a);
          qa.live.wake();
        },{x,z,a,car});
        await page.evaluate(({x,z,a})=>{qa.place(x,z,a);qa.live.wake()}, {x,z,a});
        await page.waitForFunction(car=>qa.live.nearby().some(u=>(u.car>=0)===car&&Math.abs(Math.hypot(u.x-qa.p.x,u.z-qa.p.z)-10)<.5),car,{timeout:16000});
        await page.evaluate(()=>qa.act('mount:1'));
        await other.waitForFunction(()=>qa.live.nearby().some(u=>u.horse),null,{timeout:12000});
        await page.waitForTimeout(800);
      };
      await lineup(false);
      await page.setViewportSize({width:844,height:390});
      await page.keyboard.down('w');
      await page.waitForFunction(()=>qa.p.speed>4);
      const line=await page.evaluate(([x,z,a])=>{
        const d=qa.world.camera.getWorldDirection(new THREE.Vector3()),p=qa.p;
        return [(p.x-x)*Math.sin(a)-(p.z-z)*Math.cos(a), Math.atan2(d.z*Math.cos(p.a)-d.x*Math.sin(p.a),d.x*Math.cos(p.a)+d.z*Math.sin(p.a)), p.a-a, p.speed];
      },[x,z,a]);
      console.log('Straight:',line);
      assert(Math.abs(line[0])<.025&&Math.abs(line[1])<.01&&Math.abs(line[2])<.01);
      await shot('mounted');
      await other.waitForFunction(()=>qa.p.hit?.fall,null,{timeout:8000});
      await page.keyboard.up('w');
      await page.waitForFunction(()=>qa.live.nearby().some(u=>u.hit?.fall),null,{timeout:4000});
      console.log('Fall observed by both');
      await shot('fall',other);
      await other.waitForFunction(()=>!qa.p.hit,null,{timeout:12000});
      await lineup(true);
      await page.keyboard.down('w');
      await page.waitForFunction(()=>qa.p.horseJolt>0,null,{timeout:8500});
      await page.keyboard.up('w');
      await shot('brush');
      await other.waitForFunction(()=>qa.p.hoofRock,null,{timeout:4500});
      console.log('Driver reaction:',await other.evaluate(()=>[qa.p.x,qa.p.z,qa.p.hoofRock,qa.p.speed]));
      const visits=await page.evaluate(()=>qa.live.visits());
      assert(visits.people.some(v=>v.online));
      await other.evaluate(()=>qa.live.leave());
      await page.waitForFunction(async name=>(await qa.live.visits()).people.some(v=>!v.online&&v.name===name),
        visits.people[0].name,{polling:600,timeout:10000});
      assert.deepEqual(errors,[]);
      console.log('Rider, driver and 24h roster OK');
      return;
    }
    await page.waitForFunction(()=>qa.live.people.length>0);
    await page.evaluate(()=>qa.act('liveWorld'));
    const target=await page.evaluate(()=>qa.live.people[0].pid);
    await page.evaluate(()=>qa.act('races'));
    await click('lf:horses');await page.waitForSelector('.eq-cover');
    await page.evaluate(()=>qa.act('close'));
    // Company and public world use separate identifiers, but the name must lead to the right player.
    const invite=await page.evaluate(async()=>(await qa.trip.enter(null,null,null,true)).invite);
    const peer=await other.evaluate(async i=>(await qa.trip.enter(i)).me,invite);
    await page.waitForFunction(id=>qa.live.people.some(v=>v.partyPid===id&&v.together),peer);
    const tag=page.locator('#tag-'+peer+'[tabindex="0"]');
    await tag.waitFor({timeout:12000});await shot('horse-tag');await tag.click({timeout:10000});
    assert.equal(await page.locator('#lv-pane button:visible').count(),4);
    const origin=await page.evaluate(()=>[qa.p.x,qa.p.z,qa.p.car]);
    await click('lf:horses:'+target);
    await page.waitForSelector('[data-go="lf:cancel"]');await shot('horse-choice');
    assert.equal(await page.evaluate(()=>qa.live.festival.race),null);
    await other.waitForSelector('.lf-go',{timeout:20000});await shot('horse-call',other);
    await other.locator('.lf-go').click();
    await page.waitForFunction(()=>qa.live.festival.race?.members.length===2);
    await click('lf:bots:1');await click('lf:bots:2');
    await page.waitForFunction(()=>qa.live.festival.race?.members.length===4,null,{timeout:20000});
    await other.waitForSelector('.lf-list');
    await click('lf:coat');
    await page.waitForFunction(()=>qa.live.festival.race.members[0].coat===2);
    await click('lf:coat',other);
    await page.waitForFunction(()=>qa.live.festival.race.members[1].coat===2);
    await click('lf:coat',other);
    await page.waitForFunction(()=>qa.live.festival.race.members[1].coat===3);
    await shot('horse-lobby');
    await page.setViewportSize({width:844,height:390});
    await click('lf:start');
    await page.waitForSelector('#eq-panel',{timeout:50000});await shot('horse-grid');
    await Promise.all([page,other].map(p=>p.waitForFunction(()=>qa.live.festival.race?.phase==='live'&&qa.p.horse>0&&qa.p.car<0,null,{timeout:60000})));
    const state=p=>p.evaluate(()=>[qa.live.festival.race.id,qa.live.festival.race.startAt,qa.live.festival.race.members.length,qa.live.festival.render([]).length,qa.p.horse]);
    const x=await state(page),y=await state(other);
    console.log('Mounted',x,y);assert.deepEqual(x.slice(0,4),y.slice(0,4));assert.deepEqual(x.slice(2),[4,3,2]);assert.equal(y[4],3);
    const gallop=await other.locator('#ride [data-hold=w]').boundingBox();
    assert(gallop);
    await other.mouse.move(gallop.x+14,gallop.y+14);
    await other.mouse.down();
    await page.keyboard.down('Shift');await page.keyboard.down('a');
    await page.waitForFunction(()=>qa.p.speed>10);
    await page.keyboard.up('a');await other.waitForFunction(()=>qa.p.speed>9);await other.mouse.up();await shot('horse-run');await shot('horse-run2',other);
    await other.waitForFunction(()=>qa.live.festival.race.members.some(u=>u.rider?.hits>0),null,{timeout:20000});
    await shot('horse-turn');await page.keyboard.up('Shift');
    await Promise.all([page,other].map(p=>p.waitForFunction(()=>qa.live.festival.race?.phase==='done'&&!qa.live.festival.driving&&!qa.p.horse,null,{timeout:80000})));
    const scores=p=>p.evaluate(()=>qa.live.festival.race.members.map(u=>u.finish));
    const a=await scores(page);assert.deepEqual(a,await scores(other));assert(a.every(Boolean));
    await shot('horse-results',other);await click('lf:again');
    await click('lf:trail:1');await shot('horse-wide');
    await other.evaluate(()=>qa.act('close'));await click('lf:create');
    await click('lf:start');
    await page.waitForFunction(()=>qa.live.festival.race?.phase==='live'&&qa.p.speed>5,null,{timeout:65000});
    assert.equal(await page.evaluate(()=>qa.live.festival.race.route),1);
    await shot('horse-ridge');
    for(let i=0;i<8;i++){
      const gap=await page.evaluate(()=>Math.min(...qa.live.festival.render([]).map(v=>Math.hypot(v.x-qa.p.x,v.z-qa.p.z))));
      assert(gap>.88,'Riders too close '+gap);
      await page.waitForTimeout(140);
    }
    await click('lf:quit');await click('lf:quit');
    await page.waitForFunction(()=>!qa.live.festival.driving&&!qa.p.horse);
    const restored=await page.evaluate(()=>[qa.p.x,qa.p.z,qa.p.car]);
    assert(Math.hypot(restored[0]-origin[0],restored[1]-origin[1])<.5);
    assert.equal(restored[2],origin[2]);
    assert.deepEqual(errors,[]);console.log('Horse racing, two players, two bots, shared times, ridge rematch and return OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>[window.qa?.live?.active,window.qa?.p.action,window.qa?.p.fest,window.qa?.p.car,window.qa?.p.ride,window.qa?.voice.busy,window.heard,document.body.innerText.slice(0,400)]).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
