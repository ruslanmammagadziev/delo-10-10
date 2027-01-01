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
    const body=source.replace(key,'window.qa={p,world,h,voice,travel,act,place,boardBus(){boardPassenger(null,Object.assign(shuttle.bus,Shuttle.sample(live.clock())))},get days(){return days},get live(){return live},get ready(){return loaded}};'+key)
      .replace('const phase=()=>clock()%3600000','const phase=()=>window.fakePhase??clock()%3600000')
      .replace('cycle=()=>Math.floor(clock()/3600000)','cycle=()=>window.fakePhase===1600000?18:window.fakePhase===2800000?19:Math.floor(clock()/3600000)');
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
    if(!process.argv.includes('--race-only')){
    await page.evaluate(()=>{
      qa.h.quiet=false;
      const orig=AudioBufferSourceNode.prototype.start;
      window.heard=[];
      AudioBufferSourceNode.prototype.start=function(at,from,len){
        if(len>.4&&['bench','porch','van','lane','cafe'].includes(qa.voice.busy)){
          const {sampleRate:rate}=this.buffer;
          const sound=this.buffer.getChannelData(0).subarray(Math.round(from*rate),Math.round((from+len)*rate));
          heard.push([qa.voice.busy,this.context.state,sound.some(a=>Math.abs(a)>.05),len]);
        }
        return orig.apply(this,arguments);
      };
      qa.act('benchAt0');
    });
    for(const i of [0,1]){
      if(i)await page.evaluate(()=>qa.act('benchAt1'));
      await page.waitForFunction(n=>heard.filter(a=>a[0]==='bench').length>=n,(i+1)*2,{timeout:23000});
      assert(!await page.locator('.bench-strip,[data-go="listenBench"],.cue:visible').count());
      await shot('bench'+i);
      await page.evaluate(()=>qa.travel(0));
      await page.waitForFunction(()=>qa.voice.busy!=='bench');
    }
    await page.evaluate(()=>qa.act('greet4'));
    await page.waitForFunction(()=>heard.some(a=>a[0]==='porch'));
    // The van channel is intentionally silent for a pedestrian. Take a
    // seat on the scheduled service and let its actual passenger chatter run.
    await page.evaluate(()=>{qa.voice.stop();qa.boardBus()});
    await page.waitForFunction(()=>qa.p.ride==='@bus'&&heard.some(a=>a[0]==='van'),null,{timeout:38000});
    await page.evaluate(()=>qa.travel(0));
    await page.waitForFunction(()=>!qa.p.ride&&qa.voice.busy!=='van');
    for(const [set,group] of [['echo0M','lane'],['cafe','cafe']]){
      assert(await page.evaluate(([set,group])=>qa.voice.cue(set,0,{group}),[set,group]));
      await page.waitForFunction(g=>heard.some(a=>a[0]===g),group,{timeout:9500});
    }
    await page.evaluate(()=>qa.voice.stop('cafe'));
    const takes=await page.evaluate(()=>heard);
    console.log('Sources',takes);
    assert(takes.every(x=>x[1]==='running'&&x[2]));
    }
    const other=await client('b');
    await page.waitForFunction(()=>qa.live.people.length>0);
    await page.evaluate(()=>qa.act('liveWorld'));
    const target=await page.evaluate(()=>qa.live.people[0].pid);
    await shot('village');
    assert(await page.locator('.lf-peer .lv-line').first().evaluate(n=>n.getBoundingClientRect().width>150));
    await click('lv:person:'+target);
    assert.equal(await page.locator('#lv-pane button:visible').count(),4);
    await click('lf:quick:'+target);
    await page.waitForSelector('[data-go="lf:cancel"]');
    await other.waitForSelector('.lf-go');
    await click('lf:cancel');
    await other.waitForSelector('.lf-go',{state:'hidden'});
    assert.equal(await page.evaluate(()=>qa.live.festival.race),null);
    await page.evaluate(id=>qa.act('nb:person:'+id),target);
    await page.waitForSelector('[data-go="lf:quick:'+target+'"]');
    await shot('neighbour');
    await click('lv:extras:'+target);
    await click('lf:moon:'+target);await page.waitForSelector('[data-go="lf:cancel"]');await shot('create');
    await page.evaluate(()=>qa.act('close'));
    await other.waitForSelector('.lf-go',{timeout:15000});await shot('call',other);
    await other.locator('.lf-go').click();
    await page.waitForFunction(()=>qa.live.festival.race?.members.length===2);
    const myself=()=>qa.live.festival.race.members.find(m=>m.pid===qa.live.seat);
    const old=await page.evaluate(myself),guest=await other.evaluate(myself);
    await click('lf:next');
    await click('lf:prev',other);
    const models=[(old.car+1)%12,(guest.car+11)%12];
    await Promise.all([page,other].map(p=>p.waitForFunction(expected=>qa.live.festival.race.members.every((m,i)=>m.car===expected[i]),models)));
    await click('lf:build',other);
    await page.waitForSelector('[data-go="lf:start"]:disabled');
    await click('dynStyle3',other);await shot('tune',other);
    await click('dynSave',other);
    await other.waitForSelector('[data-go="lf:look"]:enabled');
    assert.deepEqual((await other.evaluate(myself)).build,[1,0,3,3]);
    await click('lf:look',other);
    await click('kitMix1',other);
    await click('kitApply',other);
    await other.waitForSelector('[data-go="lf:look"]:enabled');
    const trim=(await other.evaluate(myself)).trim;
    assert(trim.some(Boolean),'Tuning was not applied');
    await click('lf:build');await click('dynStyle1');await click('dynSave');
    await page.waitForSelector('[data-go="lf:start"]:enabled');
    await click('lf:bots:1');await click('lf:bots:2');
    await page.waitForFunction(()=>qa.live.festival.race?.members.length===4,null,{timeout:15000});
    await other.waitForSelector('.lf-list');
    await shot('lobby');
    await page.setViewportSize({width:844,height:390});await shot('wide');
    await click('lf:start');
    await Promise.all([page,other].map(p=>p.waitForFunction(()=>qa.live.festival.race?.phase==='live'&&qa.p.nightRound&&qa.p.car>=0,null,{timeout:60000})));
    const build=p=>p.evaluate(()=>{const s=qa.p.raceSetup;return [qa.p.car,s.engine,s.gear,s.susp,s.nitro]});
    assert.deepEqual(await build(page),[models[0],3,2,0,1]);
    assert.deepEqual(await build(other),[models[1],1,0,3,3]);
    assert.deepEqual(await other.evaluate(()=>[qa.p.paint,qa.p.livery,qa.p.kit]),trim);
    console.log('Both drivers changed cars and tuning. Models, builds and trim on the grid OK');
    const state=p=>p.evaluate(()=>[qa.live.festival.race.id,qa.live.festival.race.startAt,qa.live.festival.race.members.length,qa.p.hour,qa.live.festival.render([]).length]);
    await page.waitForTimeout(1200);
    const x=await state(page),y=await state(other);
    console.log('Live race',x,y);assert.deepEqual(x,y);assert.deepEqual(x.slice(2),[4,22,2]);
    await shot('race');await shot('race2',other);
    await page.keyboard.press('Escape');
    await page.locator('#pause-menu').waitFor({timeout:5000});
    await page.waitForTimeout(650);await shot('race-pause');
    const chart=page.locator('#pause-atlas'),route=page.locator('.pause-destination.marked');
    await route.waitFor({timeout:2500});
    assert.equal(await page.locator('#pause-menu .pause-time').innerText(),'22:00');
    const before=await route.innerText();
    await chart.click({position:{x:54,y:72}});
    assert.equal(await route.innerText(),before);
    assert(await page.locator('#pause-menu [data-chart=clear]').isHidden());
    assert.equal((await state(page))[0],x[0]);
    assert.equal((await state(other))[0],x[0]);
    await page.keyboard.press('Escape');
    await page.locator('#pause-menu').waitFor({state:'hidden',timeout:5000});
    await page.keyboard.down('w');
    await page.waitForFunction(()=>qa.p.speed>3);
    await other.waitForFunction(()=>qa.live.festival.race.members.some(u=>!u.bot&&u.m>15),null,{timeout:15000});
    await page.keyboard.up('w');
    await page.evaluate(()=>{qa.act('lf:quit');qa.act('lf:quit')});
    await page.waitForFunction(()=>!qa.live.festival.driving);
    await other.evaluate(()=>{qa.act('lf:quit');qa.act('lf:quit')});
    await other.waitForFunction(()=>!qa.live.festival.driving);
    await page.waitForTimeout(2000);
    await page.evaluate(()=>qa.act('races'));
    await shot('desk');
    await click('lf:race');
    await page.waitForSelector('[data-go="lf:day"]');
    await click('lf:day');await click('lf:custom');await click('lf:bots:0');await click('lf:custom');await click('lf:create');
    await other.waitForSelector('.lf-go',{timeout:15000});
    await other.locator('.lf-call [aria-label="Отклонить"]').click();
    await other.waitForTimeout(1900);
    assert.equal(await other.locator('.lf-call').count(),0);
    await other.evaluate(()=>qa.act('lf:race'));
    await click('lf:join',other);
    await page.waitForFunction(()=>qa.live.festival.race?.members.length===2);
    await page.evaluate(()=>window.fakePhase=1600000);
    await other.evaluate(()=>window.fakePhase=2800000);
    await page.waitForFunction(()=>qa.p.blackout);
    await other.waitForFunction(()=>qa.p.nightFog);
    await click('lf:bots:1');
    await page.waitForFunction(()=>qa.live.festival.race?.bots===1);
    await other.waitForFunction(()=>qa.live.festival.race?.bots===1);
    await click('lf:start');
    await other.waitForFunction(()=>qa.live.festival.driving&&qa.p.hour===13&&!qa.p.nightRound&&qa.live.festival.race.phase==='live',null,{timeout:60000});
    await page.waitForFunction(()=>qa.live.festival.race.phase==='live'&&qa.p.hour===13&&!qa.p.blackout);
    await shot('day',other);
    await other.evaluate(()=>{qa.act('lf:quit');qa.act('lf:quit')});
    await other.waitForFunction(()=>!qa.live.festival.driving&&qa.p.nightFog);
    await page.evaluate(()=>{qa.act('lf:quit');qa.act('lf:quit')});
    await page.waitForFunction(()=>!qa.live.festival.driving&&qa.p.blackout);
    assert.deepEqual(errors,[]);console.log('Audio, two strangers with AI, night race, driving, decline and open day race OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>[window.qa?.live?.active,window.qa?.p.action,window.qa?.p.fest,window.qa?.p.car,window.qa?.p.ride,window.qa?.voice.busy,window.heard,document.body.innerText.slice(0,400)]).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
