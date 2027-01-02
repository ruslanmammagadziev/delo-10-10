// Build with node tools/build_kubachi.mjs --telegram first. Two isolated
// Chrome profiles, real taps, MP3 decoders, game API and disposable PGlite.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||'8816',base='http://127.0.0.1:'+port;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

function installMeter(){
  const bus=EngineSound.radioBus(),ctx=bus.context,meter=ctx.createAnalyser();
  meter.fftSize=4096;bus.connect(meter);
  const wave=new Float32Array(meter.fftSize);
  window.fmSample=()=>{
    meter.getFloatTimeDomainData(wave);
    const rms=Math.sqrt(wave.reduce((s,n)=>s+n*n,0)/wave.length);
    const at=performance.timeOrigin+performance.now();
    return {...qa.radio.debug(),rms,at,audible:!!qa.radio.audible,ride:!!qa.p.ride,
      seat:!!qa.p.rideConfirmed,ac:ctx.state};
  };
}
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
    if(process.env.KUBACHI_RADIO_HTML)source=readFileSync(process.env.KUBACHI_RADIO_HTML,'utf8');
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key)&&source.includes('radio.board(driver.pid)'),'Rebuild Telegram page');
    const body=source.replace(key,'window.qa={p,world,radio,travel,place,nearCar,trip,cloud,get live(){return live},get ready(){return loaded}};'+key);
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio',
      '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    async function client(user){
      const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
      pages.push(page);
      page.setDefaultTimeout(14000);
      page.on('pageerror',e=>errors.push(user+' '+e.message));
      await page.route('**/*',r=>{
        const url=new URL(r.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4')||url.pathname==='/api/weather')return r.abort();
        return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
      });
      await page.goto(base+'/?smoke=1#tgWebAppData=test-'+user,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.qa?.ready&&qa.cloud.ready,null,{timeout:75000});
      await page.locator('[data-go="heroGo"]').tap();
      await page.waitForFunction(()=>qa.live.active&&EngineSound.radioBus());
      await page.evaluate(installMeter);
      return page;
    }
    const [driver,passenger]=await Promise.all([client('a'),client('b')]);
    const paired=fn=>Promise.all([driver,passenger].map(fn));
    const go=(page,id)=>page.locator('#play [data-go="'+id+'"]:visible').first().tap();
    const tap=(page,id)=>page.locator('#car-radio [data-fm="'+id+'"]:visible').tap();
    const samples=()=>paired(page=>page.evaluate(()=>fmSample()));
    const changes=[];
    async function together(label,mode,accept=()=>true){
      const start=Date.now(),readings=[];
      let pair,track;
      while(Date.now()-start<14000){
        await wait(140);
        pair=await samples();
        const [a,b]=pair;
        if(!b.seat||a.track!==b.track||!accept(a.track)||!pair.every(v=>v.audible&&v.ac==='running'&&v.mode===mode))continue;
        if(track!==a.track){track=a.track;readings.length=0;continue}
        // Compare both media positions at a common wall instant. Chrome
        // services the two WebGL pages at slightly different frame times.
        if(Math.abs(a.at-b.at)>250)continue;
        const drift=Math.round((a.currentTime-b.currentTime)*1000-a.at+b.at);
        readings.push({drift,rms:pair.map(v=>+v.rms.toFixed(5))});
        if(readings.length>=4&&pair.every((_,i)=>readings.slice(-4).some(v=>v.rms[i]>.0008)))break;
      }
      assert(readings.length>=4,label+' no paired playback '+JSON.stringify(pair));
      const window=readings.slice(-4);
      const rms=[0,1].map(i=>Math.max(...window.map(v=>v.rms[i])));
      const drift=window.map(v=>v.drift);
      console.log(label,mode,track,'RMS',rms,'media offset ms',drift);
      assert(rms.every(n=>n>.0008),'Silent radio output');
      assert(Math.max(...drift.map(Math.abs))<230,'Excessive playback drift');
      changes.push(...drift.map(Math.abs));
      return track;
    }
    async function silent(label,both=false){
      await passenger.waitForFunction(()=>!fmSample().audible&&fmSample().rms<.00001);
      if(both)await driver.waitForFunction(()=>!fmSample().audible&&fmSample().rms<.00001);
      else await driver.waitForFunction(()=>fmSample().audible&&fmSample().rms>.0008);
      const [a,b]=await samples();
      assert.equal(a.audible,!both);assert.equal(b.audible,false);
      console.log(label,'RMS',[a.rms,b.rms].map(v=>+v.toFixed(5)));
    }
    await paired((page,i)=>page.evaluate(i=>{qa.travel(3,!i);if(i)qa.place(-396.45,61.3,0)},i));
    await paired(page=>page.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z)));
    const invite=await driver.evaluate(async()=>(await qa.trip.enter()).invite);
    await passenger.evaluate(code=>qa.trip.enter(code),invite);
    await passenger.waitForFunction(()=>!!qa.nearCar());
    await go(driver,'radio');
    await tap(driver,'library');
    await driver.locator('#car-radio [data-fm="song"][data-index="1"]').tap();
    await tap(driver,'music');
    await driver.waitForFunction(()=>fmSample().currentTime>2&&fmSample().rms>.001);
    await silent('Before boarding');
    await go(passenger,'passenger');
    await together('Joined in progress','music',id=>id==='osen');
    await go(passenger,'radio');
    await tap(passenger,'toggle');await silent('Local mute');
    await tap(passenger,'toggle');await together('Unmuted','music');
    await tap(driver,'library');
    await driver.locator('#car-radio .fm-songs').getByText('Нежность',{exact:true}).tap();
    await together('HOLLYFLAME in both seats','music',id=>id==='nezhnost');
    await tap(driver,'news');
    const story=id=>/^fm\d+$/.test(id)&&Number(id.slice(2))<=100;
    const first=await together('First bulletin','news',story);
    await tap(driver,'toggle');await silent('Driver pause',true);
    await tap(driver,'toggle');await together('Resumed','news',story);
    await tap(driver,'next');await together('Next bulletin','news',id=>story(id)&&id!==first);
    await tap(driver,'air');await together('Mixed programme','air',story);
    await tap(driver,'music');await together('Music again','music',id=>id==='nezhnost');
    await tap(driver,'library');
    await driver.locator('#car-radio .fm-songs').getByText('На дискотеку!',{exact:true}).tap();
    await together('New songs in both seats','music',id=>id==='disco');
    for(const key of ['gory','lezginka','cvetok','malboro','milashka','noch','dila','brodyaga','akushinka','maymun','glaza']){
      await tap(driver,'next');
      await together('Shared rotation','music',id=>id===key);
    }
    await tap(passenger,'close');await go(passenger,'exit');
    await passenger.waitForFunction(()=>!qa.p.ride&&!fmSample().remote);
    await silent('After exit');
    assert.deepEqual(errors,[]);
    changes.sort((a,b)=>a-b);
    console.log('Absolute offset in ms, samples / median / max',changes.length,changes[changes.length>>1],changes.at(-1));
  }catch(e){
    for(const page of pages)console.error(await page.evaluate(()=>({status:window.fmSample?.(),
      car:window.qa?.p.car,near:!!window.qa?.nearCar(),ui:document.body.innerText.slice(0,480)})).catch(()=>null));
    if(errors.length)console.error(errors);
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
