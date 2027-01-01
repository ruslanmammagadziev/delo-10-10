// Run from work/game with Chrome and Playwright. The live check uses only public assets.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const live=process.argv.includes('--live'),port=process.env.KUBACHI_PREVIEW_PORT||8936;
const restricted=process.argv.includes('--restricted');
const desktop=process.argv.includes('--desktop'),retina=process.argv.includes('--retina');
const saveData=process.argv.includes('--save-data'),full=(desktop||retina)&&!saveData;
const base=live?'https://delo-10-10-seven.vercel.app':'http://127.0.0.1:'+port;
const portrait=desktop?{width:720,height:1280}:{width:390,height:844};
const landscape=desktop?{width:1920,height:1080}:{width:844,height:390};
(async()=>{
  let server,browser;
  try{
    if(!live){
      server=spawn(process.execPath,['tools/preview_highland.mjs'],{
        windowsHide:true,env:{...process.env,KUBACHI_PREVIEW_PORT:port},stdio:'inherit'
      });
      for(let i=0;i<60;i++)try{if((await fetch(base,{method:'HEAD'})).ok)break}catch{await new Promise(r=>setTimeout(r,350))}
    }
    const policy=restricted?'document-user-activation-required':'no-user-gesture-required';
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--autoplay-policy='+policy]});
    const page=await browser.newPage({viewport:desktop?landscape:portrait,deviceScaleFactor:retina?2:1,isMobile:!desktop,hasTouch:!desktop});
    if(!live)await page.addInitScript(saveData=>Object.defineProperty(navigator,'connection',{
      configurable:true,value:{effectiveType:'4g',saveData}
    }),saveData);
    const tap=()=>desktop?page.mouse.click(140,200):page.touchscreen.tap(140,200);
    const errors=[],videos=new Set();
    let block=false;
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      const hdStream=live&&u.origin==='https://kubachi-rp.vercel.app'&&/^\/highland\/tour-v2-(journey|teaser)-(16x9|9x16)-1080\.mp4$/.test(u.pathname);
      if((u.origin!==base&&!hdStream)||u.pathname==='/api/weather'||(live&&u.pathname.startsWith('/api/')))return r.abort();
      if(u.pathname.endsWith('.mp4')){
        videos.add(u.pathname);
        if(block===true||block==='hd'&&u.pathname.endsWith('-1080.mp4'))return r.abort();
      }
      return r.continue();
    });
    const video=page.locator('#boot video'),skip=page.locator('#introSkip');
    const audio=page.locator('#introAudio');
    async function checkSound(muted){
      assert.equal(await video.evaluate(v=>v.muted),muted);
      assert.equal(await audio.getAttribute('aria-label'),muted?'Включить звук':'Выключить звук');
      assert.equal(await audio.locator('.on').isVisible(),!muted);
    }
    const enter=()=>page.url()==='about:blank'
      ?page.goto(base+(live?'/':'/?smoke=1#tgWebAppData=test-a'),{waitUntil:'domcontentloaded'})
      :page.reload({waitUntil:'domcontentloaded'});
    const ready=()=>skip.waitFor({state:'visible',timeout:35000});
    const playing=async(cut,ratio,minTime=.15,hd=full)=>{
      const path='/highland/tour-v2-'+cut+'-'+ratio+(hd?'-1080':'');
      await page.waitForFunction(([path,min])=>{
        const v=document.querySelector('#boot video');
        return v?.currentSrc.endsWith(path+'.mp4')&&v.readyState>=2&&!v.seeking&&!v.paused&&v.currentTime>min;
      },[path,minTime],{timeout:18000});
      const info=await video.evaluate(v=>({w:v.videoWidth,h:v.videoHeight,time:v.currentTime,poster:v.poster,muted:v.muted,duration:v.duration}));
      assert(info.poster.endsWith(path+'.webp'));
      assert.equal(info.duration,cut==='journey'?41.4:25.2);
      const dimensions=hd?[1920,1080]:[1280,720];
      assert.deepEqual([info.w,info.h],ratio==='9x16'?dimensions.reverse():dimensions);
      assert.deepEqual(await page.evaluate(async src=>{
        const poster=new Image();poster.src=src;await poster.decode();return [poster.naturalWidth,poster.naturalHeight];
      },info.poster),hd?dimensions:dimensions.map(x=>x*.75));
      assert.equal(await video.evaluate(v=>getComputedStyle(v).objectFit),'cover');
      console.log(cut,ratio,info.w+'x'+info.h,info.time.toFixed(2),'s','muted',info.muted);
      return info;
    };
    const photo=async id=>{
      if(!process.env.KUBACHI_RP_SHOTS)return;
      fs.mkdirSync(process.env.KUBACHI_RP_SHOTS,{recursive:true});
      await page.screenshot({path:process.env.KUBACHI_RP_SHOTS+'/intro-'+id+'.jpg'});
    };
    const entered=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#boot')&&!document.querySelector('#game').hasAttribute('inert'));
      assert.equal(await page.evaluate(()=>window.KubachiIntro),null);
    };
    const first=desktop?'16x9':'9x16',second=desktop?'9x16':'16x9';
    await enter();
    await playing('journey',first);
    await checkSound(restricted);
    assert.equal(await audio.locator('span').isVisible(),restricted);
    await ready();
    assert.equal(videos.size,1);
    await photo(desktop?'desktop':'portrait');
    if(restricted)await tap();
    await checkSound(false);
    await audio.click();
    await checkSound(true);
    await tap();
    await checkSound(true);
    await audio.click();
    await checkSound(false);
    await video.evaluate(v=>{v.currentTime=20});
    await playing('journey',first,19.95);
    await page.setViewportSize(desktop?portrait:landscape);
    const rotated=await playing('journey',second,19.9);
    assert(!rotated.muted&&rotated.time<24);
    await photo(desktop?'desktop-vertical':'landscape');
    await skip.click();
    await entered();
    assert.equal(await page.evaluate(()=>localStorage.getItem('kubachi.intro.tour-v2')),'1');
    videos.clear();
    await enter();
    await playing('teaser',second);
    if(!restricted)await checkSound(false);
    await ready();
    assert.equal(videos.size,1);
    if(await video.evaluate(v=>v.muted))await audio.click();
    await audio.click();
    await checkSound(true);
    await page.setViewportSize(desktop?landscape:portrait);
    await playing('teaser',first);
    await checkSound(true);
    await video.evaluate(v=>{v.currentTime=v.duration-.45});
    await entered();
    if(!live){
      if(full){
        videos.clear();
        block='hd';
        await enter();
        await playing('teaser',first,.15,false);
        assert.equal(videos.size,2);
        await ready();await skip.click();await entered();
      }
      block=true;
      await enter();
      await entered();
    }
    assert.deepEqual(errors,[]);
    console.log('OK: rotation, single source, audio, skip, repeat visit, natural end'+(live?' (live)':' and video failure'));
  }finally{await browser?.close();server?.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
