// Two isolated village visits. Use --friend to make the profiles friends first.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');

const assert=require('node:assert/strict');
const keyboard=process.argv.includes('--keyboard');
const shot=async(page,n)=>{if(process.env.KUBACHI_RP_SHOTS)await page.screenshot({path:process.env.KUBACHI_RP_SHOTS+'/driving-'+n+'.png'})};
const port=process.env.KUBACHI_PREVIEW_PORT||'8850',base='http://127.0.0.1:'+port;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{
    windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}
  });
  let browser;
  const pages=[],errors=[];
  try{
    let source;
    for(let i=0;i<80&&!source;i++){
      assert.equal(server.exitCode,null,'Local server exited');
      try{source=await (await fetch(base)).text()}catch{await wait(300)}
    }
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key)&&source.includes('function askLift('),'Rebuild Telegram page');
    const body=source.replace(key,'window.qa={p,world,radio,travel,place,nearCar,act,close,nextAction,trip,cloud,get live(){return live},get ready(){return loaded},get opened(){return opened}};'+key);
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    const raceLag=process.argv.includes('--race-lag');
    let delayed=false,samples=0;
    async function client(user){
      const page=await browser.newPage({viewport:keyboard?{width:1100,height:670}:{width:390,height:844},isMobile:!keyboard,hasTouch:!keyboard,deviceScaleFactor:1});
      pages.push(page);
      page.setDefaultTimeout(24000);
      page.on('pageerror',e=>errors.push(user+' '+e.message));
      await page.route('**/*',async r=>{
        const url=new URL(r.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4')||url.pathname==='/api/weather')return r.abort();
        if(raceLag&&user==='b'&&r.request().postData()?.includes('"liveRace"')){
          const q=r.request().postDataJSON();
          if(q.action==='sync'&&q.pose){
            if(!delayed&&q.pose.speed>13){
              delayed=true;
              const response=await r.fetch();
              await wait(2400);
              return r.fulfill({response});
            }
            if(delayed)samples=Math.max(samples,q.bends?.length||0);
          }
        }
        return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
      });
      await page.goto(base+'/?smoke=1#tgWebAppData=test-'+user,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.qa?.ready&&qa.cloud.ready,null,{timeout:75000});
      await page.locator('[data-go="heroGo"]')[keyboard?'click':'tap']();
      await page.waitForFunction(()=>qa.live.active);
      return page;
    }
    const [driver,passenger]=await Promise.all([client('a'),client('b')]);
    const paired=fn=>Promise.all([driver,passenger].map(fn));
    const go=(page,id)=>page.locator('#play [data-go="'+id+'"]:visible').first()[keyboard?'click':'tap']();
    await paired((page,i)=>page.evaluate(i=>{qa.travel(3,!i);if(i)qa.place(-396.45,61.3,0)},i));
    await paired(page=>page.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z)));
    await passenger.waitForFunction(()=>qa.live.people.some(u=>u.car>=0&&Math.hypot(u.x-qa.p.x,u.z-qa.p.z)<3.8));
    const [a,b]=await paired(page=>page.evaluate(()=>qa.live.seat));
    const info=()=>passenger.evaluate(()=>({menu:qa.opened,act:qa.nextAction(),near:!!qa.nearCar(),car:qa.p.car,trip:!!qa.trip.state,others:qa.live.people.map(u=>[u.car,u.relation,u.together,Math.hypot(u.x-qa.p.x,u.z-qa.p.z)]),buttons:[...document.querySelectorAll('#pad button')].map(n=>[n.dataset.go,n.innerText])}));
    const click=(page,id)=>page.locator('[data-go="'+id+'"]:visible').first()[keyboard?'click':'tap']();
    async function card(page,pid){await page.evaluate(id=>qa.act('lv:person:'+id),pid);await click(page,'lv:extras:'+pid)}
    async function befriend(){
      await card(passenger,a);
      await click(passenger,'lv:request:'+a);
      await driver.waitForFunction(()=>qa.live.people[0]?.relation==='incoming');
      await card(driver,b);
      await click(driver,'lv:accept:'+b);
      await passenger.waitForFunction(()=>qa.live.people[0]?.relation==='friend');
      await paired(page=>page.evaluate(()=>qa.close()));
    }
    await passenger.locator('#pad [data-go="nb:lift:'+a+'"]').waitFor({state:'visible'});
    console.log('PUBLIC',await info());
    async function meetMoving(party){
      await passenger.evaluate(()=>qa.travel(0));
      const pid=party?await passenger.evaluate(()=>qa.trip.state.peers[0].pid):a;
      const action=party?'meet'+pid:'lv:meet:'+pid;
      await passenger.waitForFunction(({party,pid})=>{
        const u=party?qa.trip.state.peers[0]:qa.live.byId(pid);
        return u&&Math.hypot(qa.p.x-u.x,qa.p.z-u.z)>300;
      },{party,pid});
      if(party){
        await passenger.evaluate(()=>qa.act('friends'));
      }else{
        await passenger.keyboard.press('KeyM');
        await passenger.locator('[data-view="person:'+pid+'"]').click();
      }
      await driver.keyboard.down('KeyW');
      if(party)await passenger.locator('[data-go="'+action+'"]').filter({hasText:'Подойти'}).waitFor();
      else await passenger.waitForFunction(id=>Math.abs(qa.live.byId(id).net.speed)>1.9,pid);
      console.log('On the move',await info());
      await click(passenger,action);
      await passenger.waitForFunction(()=>qa.p.x< -300,null,{timeout:10500});
      await driver.keyboard.up('KeyW');
      const landed=await passenger.evaluate(()=>{
        const {x,z,car,ride}=qa.p;
        return {x,z,car,ride,ready:qa.world.ready(x,z),opened:qa.opened};
      });
      console.log('Approached',landed);
      assert(landed.ready&&landed.car<0&&!landed.ride&&!landed.opened);
      assert.deepEqual(errors,[]);
    }
    if(process.argv.includes('--meet')){
      await driver.evaluate(id=>qa.act('lv:meet:'+id),b);
      assert(await driver.evaluate(()=>qa.p.car>=0));
      await passenger.evaluate(()=>qa.travel(2));
      await passenger.waitForFunction(()=>qa.p.x>0&&qa.world.ready(qa.p.x,qa.p.z));
      // Keep the original street pending until the other person has relocated.
      await passenger.evaluate(id=>{
        const ready=qa.world.ready;
        qa.world.ready=(x,z)=>x>=-300&&ready(x,z);
        qa.releaseStreet=()=>{qa.world.ready=ready};
        qa.pendingMeeting=qa.act('lv:meet:'+id);
      },a);
      await driver.evaluate(()=>qa.travel(0,true));
      await passenger.evaluate(()=>qa.pendingMeeting);
      console.log('Reroute',await passenger.evaluate(id=>[qa.p.x,qa.p.z,qa.live.byId(id)?.net.x],a));
      assert(await passenger.evaluate(()=>Math.hypot(qa.p.x+18.8,qa.p.z-7.58)<7));
      await driver.evaluate(()=>qa.travel(3,true));
      await passenger.waitForFunction(id=>qa.live.byId(id)?.x< -300,a);
      // Starting to drive while the street loads must invalidate the old request.
      await passenger.evaluate(async id=>{
        const pending=qa.act('lv:meet:'+id);
        qa.travel(0,true);
        qa.releaseStreet();
        await pending;
      },a);
      assert(await passenger.evaluate(()=>qa.p.car>=0&&qa.p.x> -100));
      console.log('Target moved while loading, late teleport cancelled on driving OK');
      await meetMoving(false);
      console.log('Public map to moving driver OK');
      return;
    }
    if(process.argv.includes('--reconnect')){
      await driver.keyboard.press('KeyM');
      await driver.locator('[data-view=day]').click();
      await driver.waitForSelector('[data-rd=day][aria-pressed=true]');
      await driver.waitForSelector('.rd button.vm-past');
      await driver.evaluate(()=>qa.live.leave(true));
      await driver.waitForFunction(old=>qa.live.connected&&qa.live.seat!==old,a);
      await driver.waitForSelector('[data-rd=day][aria-pressed=true]');
      await driver.waitForSelector('.rd button.vm-past');
      await driver.keyboard.press('Escape');
      await driver.waitForSelector('[data-view=now] b:text("2")');
      assert.deepEqual(errors,[]);
      console.log('Reconnect with map and day filter open OK');
      return;
    }
    if(process.argv.includes('--private')){
      await driver.evaluate(async()=>{await qa.trip.enter()});
      await driver.waitForFunction(()=>!qa.live.active&&qa.trip.state&&!qa.trip.state.village);
      await driver.keyboard.press('KeyM');
      await driver.locator('.pv-nav [data-view="past"]').waitFor();
      await driver.waitForSelector('.pv-visit');
      await shot(driver,'party');
      await driver.locator('.pv-nav [data-view="past"]').click();
      await driver.waitForSelector('.rd .vm-past');
      await shot(driver,'history');
      assert.equal(await driver.locator('.rd [data-rd^="card:"]').count(),0);
      await driver.keyboard.press('Escape');
      await driver.keyboard.press('Escape');
      await driver.evaluate(()=>qa.act('races'));
      await driver.waitForSelector('[data-go="lf:players"]');
      await driver.keyboard.press('KeyK');
      await click(driver,'publicRacers');
      await driver.waitForSelector('[data-go="lf:quick:'+b+'"]');
      assert.deepEqual(errors,[]);
      console.log('Private map, history and return to public invitations OK');
      return;
    }
    if(process.argv.includes('--theft')){
      const model=await driver.evaluate(()=>qa.p.car);
      if(process.argv.includes('--park')){
        await go(driver,'exit');
        await passenger.waitForFunction(()=>qa.live.people.some(u=>u.car<0&&u.park));
      }
      await click(passenger,'steal');
      await passenger.waitForFunction(car=>qa.p.stolen&&qa.p.car===car,model);
      await driver.waitForFunction(()=>qa.p.car<0&&!qa.p.park&&qa.live.people.some(v=>v.car>=0));
      assert.deepEqual(errors,[]);
      console.log('Two-client car handoff OK',model);
      return;
    }
    if(process.argv.includes('--friend'))await befriend();
    if(keyboard)await passenger.keyboard.press('KeyE');else await go(passenger,'auto');
    await click(passenger,'nb:lift:'+a);
    if(keyboard){
      await driver.waitForSelector('#rp-street [aria-keyshortcuts=N] kbd');
      await driver.keyboard.press('KeyN');
    }else await driver.locator('#rp-street [data-go^="nb:no:"]').tap();
    await passenger.locator('#rp-street [data-go^="nb:stop:"]').waitFor({state:'hidden'});
    assert(!await passenger.evaluate(()=>qa.p.ride||qa.trip.state));
    console.log('Refusal OK');
    console.log('Relation',await info());
    if(process.argv.includes('--friend')){await passenger.evaluate(id=>qa.act('lv:person:'+id),a);await click(passenger,'nb:lift:'+a)}
    else if(keyboard)await passenger.keyboard.press('KeyF');else await go(passenger,'nb:lift:'+a);
    await driver.locator('#rp-street [data-go^="nb:yes:"]').waitFor({state:'visible'});
    if(process.argv.includes('--menu')){
      await passenger.evaluate(()=>qa.act('friends'));
      await passenger.waitForTimeout(1100);
    }
    console.log('driver sees prompt',await driver.locator('#rp-street').innerText());
    assert(!await passenger.evaluate(()=>qa.p.ride||qa.trip.state));
    if(keyboard){
      await shot(driver,'request');
      await driver.keyboard.press('KeyY');
    }else await driver.locator('#rp-street [data-go^="nb:yes:"]').tap();
    if(process.argv.includes('--menu')){
      await passenger.waitForTimeout(1450);
      assert(!await passenger.evaluate(()=>qa.p.ride));
      await passenger.evaluate(()=>qa.close());
    }
    await passenger.waitForFunction(()=>qa.p.rideConfirmed);
    console.log('BOARDING confirmed',await info());
    await driver.waitForFunction(()=>qa.p.passengers?.some(Boolean));
    if(process.argv.includes('--party-meet')){
      await paired(page=>page.evaluate(()=>qa.act('meet'+qa.trip.state.peers[0].pid)));
      assert(await passenger.evaluate(()=>qa.p.rideConfirmed&&!!qa.p.ride));
      assert(await driver.evaluate(()=>qa.p.car>=0));
      await go(passenger,'exit');
      await passenger.waitForFunction(()=>!qa.p.ride);
      await driver.waitForFunction(()=>!qa.p.passengers?.some(Boolean));
      await meetMoving(true);
      console.log('Driver and passenger stay seated, pedestrian meets moving party OK');
      return;
    }
    if(keyboard){
      await driver.keyboard.press('KeyK');
      await driver.waitForSelector('[data-go="lf:quick:'+b+'"]');
      await shot(driver,'invite');
      const mode=process.argv.includes('--horse')?'horses':raceLag||process.argv.includes('--night')?'moon':'quick';
      await click(driver,'lf:mode:'+mode);
      await click(driver,'lf:'+mode+':'+b);
      await passenger.waitForSelector('.lf-call:not([hidden])');
      await shot(passenger,'accept');
      await passenger.keyboard.press('KeyY');
      await passenger.waitForFunction(()=>!qa.p.ride&&qa.live.festival.race?.members.length===2);
      await driver.waitForSelector('[data-go="lf:start"]:enabled');
      await driver.waitForFunction(()=>!qa.trip.state?.peers.some(u=>u.ride===qa.trip.state.me));
      await click(driver,'lf:start');
      await paired(page=>page.waitForFunction(()=>qa.live.festival.driving));
      assert.equal(await driver.evaluate(()=>!!qa.live.festival.race.horse),mode==='horses');
      assert.equal(await driver.evaluate(()=>!!qa.live.festival.race.night),mode==='moon');
      if(mode!=='horses'){
        await driver.waitForSelector('#wheel [data-go="lf:nitro"]:disabled .pc-key[data-label="N"]');
        await shot(driver,'nitro-online');
      }
      assert.deepEqual(errors,[]);
      if(raceLag){
        await passenger.waitForFunction(()=>qa.live.festival.race?.phase==='live',null,{timeout:45000});
        await passenger.keyboard.down('KeyW');
        try{
          await driver.waitForFunction(id=>qa.live.festival.race?.members.find(u=>u.pid===id)?.m>105,b,{timeout:40000});
          assert(delayed&&samples>=3,'Guest did not report the delayed drive');
          for(const page of [driver,passenger]){
            const guest=await page.evaluate(id=>qa.live.festival.race.members.find(u=>u.pid===id),b);
            assert.equal(guest.back,0);
            assert(guest.m>80);
          }
          const speed=await passenger.evaluate(()=>qa.p.speed);
          assert(speed>10);
          console.log('Guest continued after a delayed race reply',{samples,speed});
        }finally{await passenger.keyboard.up('KeyW')}
        assert.deepEqual(errors,[]);
      }
      console.log('Desktop Y/N, passenger K invitation and race start OK');
      return;
    }
    await go(passenger,'exit');
    await passenger.waitForFunction(()=>!qa.p.ride);
    console.log('EXIT ok');
    await go(passenger,'passenger');
    await passenger.waitForFunction(()=>qa.p.rideConfirmed);
    console.log('SECOND boarding confirmed');
    await go(passenger,'exit');
    await passenger.waitForFunction(()=>!qa.p.ride);
    await driver.waitForFunction(()=>!qa.p.passengers?.some(Boolean));
    if(process.argv.includes('--party-park')){
      const model=await driver.evaluate(()=>qa.p.car);
      await go(driver,'exit');
      await passenger.waitForFunction(()=>qa.live.people.some(u=>u.together&&u.partyPid&&u.car<0&&u.park));
      await click(passenger,'steal');
      await passenger.waitForFunction(car=>qa.p.stolen&&qa.p.car===car,model);
      await driver.waitForFunction(()=>qa.p.car<0&&!qa.p.park);
      assert.deepEqual(errors,[]);
      console.log('Parked friend car in a public party OK');
      return;
    }
    await driver.evaluate(()=>qa.act('duelRace'));
    await passenger.waitForFunction(()=>qa.trip.state.duel?.phase==='invite');
    await passenger.evaluate(()=>qa.act('duelLobby'));
    await click(passenger,'duelJoin');
    await click(passenger,'duelQuickCars');
    await click(passenger,'duelQuickCar3');
    await passenger.waitForFunction(()=>qa.trip.state.duel?.cars?.[qa.trip.state.me]===3);
    await click(passenger,'duelQuickBuild');
    await click(passenger,'dynStyle1');await click(passenger,'dynSave');
    await passenger.waitForFunction(()=>qa.trip.state.duel?.builds?.[qa.trip.state.me]?.[0][0]===3);
    await click(passenger,'duelQuickLook');
    await click(passenger,'kitMix1');await click(passenger,'kitApply');
    await driver.waitForFunction(()=>qa.trip.state.duel?.trim?.[qa.trip.state.peers[0].pid]?.[2]>0);
    await click(driver,'duelGo');
    await passenger.waitForFunction(()=>qa.p.duelling&&qa.p.car===3&&qa.p.raceSetup?.gear===2&&qa.p.kit>0);
    console.log('Company race, model, trim and tuning OK');
    assert.deepEqual(errors,[]);
  }catch(e){
    for(const page of pages)console.error(await page.evaluate(()=>({
      car:window.qa?.p.car,near:!!window.qa?.nearCar(),ui:document.body.innerText.slice(0,480)})).catch(()=>null));
    if(errors.length)console.error(errors);
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
