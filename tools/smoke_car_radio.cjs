// One WebView, real MP3 decoding and radio output. Run in work/game with
// Chrome installed and Playwright in the module path. No network or DB.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');

(async()=>{
  const {bulletins}=await import('../server/fm.mjs');
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const errors=[];
  try{
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    page.on('pageerror',e=>errors.push(e.message));
    const base='http://127.0.0.1:8898';
    await page.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==base)return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
        '<meta name="viewport" content="width=device-width"><div id="game"><button id="board">Board</button><button id="view">View</button></div>'});
      if(!/^\/audio\/(?:road|fm)\/[a-z0-9]+\.mp3$/.test(url.pathname))return route.abort();
      const data=fs.readFileSync('site'+url.pathname),range=/^bytes=(\d+)-(\d*)/.exec(request.headers().range||'');
      if(!range)return route.fulfill({contentType:'audio/mpeg',body:data});
      const i=+range[1],j=range[2]?Math.min(+range[2],data.length-1):data.length-1;
      return route.fulfill({status:206,contentType:'audio/mpeg',headers:{'accept-ranges':'bytes',
        'content-range':'bytes '+i+'-'+j+'/'+data.length},body:data.subarray(i,j+1)});
    });
    await page.goto(base);
    await page.addScriptTag({path:'js/village/road_sound.js'});
    await page.addScriptTag({path:'js/village/car_radio.js'});
    await page.evaluate(bulletins=>{
      window.KubachiBulletins=bulletins;
      // Simulate a host requiring user activation for each media element,
      // even though Chromium normally grants it to the whole page.
      const play=HTMLMediaElement.prototype.play,allowed=new WeakSet();
      window.rejectNext=false;
      HTMLMediaElement.prototype.play=function(){
        if(window.event?.isTrusted&&['touchend','click'].includes(window.event.type))allowed.add(this);
        if(window.rejectNext){window.rejectNext=false;allowed.delete(this)}
        if(!allowed.has(this))return Promise.reject(new DOMException('Tap first','NotAllowedError'));
        return play.call(this);
      };
      const radio=window.radio=KubachiRadio(EngineSound,()=>false,()=>{});
      document.getElementById('board').onclick=()=>{
        radio.board('d');
        const ctx=EngineSound.context(),meter=ctx.createAnalyser();
        EngineSound.scene({car:-1,inside:0,x:0,z:0,a:0},[],.03);
        EngineSound.radioBus().connect(meter);
        const wave=new Float32Array(meter.fftSize);
        window.rms=()=>{
          meter.getFloatTimeDomainData(wave);
          return Math.sqrt(wave.reduce((s,n)=>s+n*n,0)/wave.length);
        };
      };
      window.tune=([id,mode,ms,on=true])=>{
        clearInterval(window.packet);
        const start=Date.now();
        function send(){
          const at=Date.now();
          radio.sync(true,true,'d',{pid:'d',car:4,at,fm:{id,ms:ms+(on?at-start:0),at,mode,on}});
        }
        send();window.packet=setInterval(send,145);
      };
    },bulletins);
    await page.locator('#board').tap();
    const tune=(...args)=>page.evaluate(args=>tune(args),args);
    const listening=async()=>{
      await page.waitForFunction(()=>radio.audible,null,{timeout:4000});
      // Discard the analyser window that can still contain the old station.
      await page.waitForTimeout(380);
      await page.waitForFunction(()=>radio.audible&&Math.abs(radio.debug().drift)<.105&&rms()>.001,null,{timeout:4000});
      const sample=await page.evaluate(()=>({...radio.debug(),rms:rms()}));
      console.log(sample.mode,sample.track,'RMS',sample.rms.toFixed(5),'drift (ms)',Math.round(sample.drift*1000));
      return sample;
    };
    await page.waitForTimeout(180);
    const songs=['glaza','osen','vkus','druzey','makhachkala','dargin2','nezhnost','postoy','dym','sax','nebo',
      'disco','gory','lezginka','cvetok','malboro','milashka','noch','dila','brodyaga','akushinka','maymun'];
    for(const [id,mode,ms] of [...songs.map(id=>[id,'music',12500]),['fm20','news',1260],['fm104','air',540]]){
      await tune(id,mode,ms);
      const sample=await listening();
      assert.equal(sample.track,id);assert.equal(sample.mode,mode);
    }
    await tune('fm104','air',1350,false);
    await page.waitForFunction(()=>!radio.audible&&rms()<.00001);
    await page.evaluate(()=>{window.rejectNext=true});
    await tune('osen','music',30500);
    await page.waitForFunction(()=>radio.debug().blocked);
    await page.locator('#view').tap();
    await listening();
    await page.evaluate(()=>{clearInterval(window.packet);radio.sync(false,false)});
    await page.waitForFunction(()=>radio.debug().paused&&rms()<.00001);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
