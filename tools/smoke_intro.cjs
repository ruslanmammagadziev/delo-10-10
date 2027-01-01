// Run from work/game with Chrome and Playwright. The live check uses only public assets.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const live=process.argv.includes('--live'),port=process.env.KUBACHI_PREVIEW_PORT||8936;
const restricted=process.argv.includes('--restricted');
const base=live?'https://delo-10-10-seven.vercel.app':'http://127.0.0.1:'+port;
const portrait={width:390,height:844},landscape={width:844,height:390};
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
    const page=await browser.newPage({viewport:portrait,deviceScaleFactor:1,isMobile:true,hasTouch:true});
    const errors=[],videos=new Set();
    let block=false;
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!==base||u.pathname==='/api/weather'||(live&&u.pathname.startsWith('/api/')))return r.abort();
      if(u.pathname.endsWith('.mp4')){
        videos.add(u.pathname);
        if(block)return r.abort();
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
    const playing=async(cut,ratio,minTime=.15)=>{
      const path='/highland/tour-v2-'+cut+'-'+ratio;
      await page.waitForFunction(([path,min])=>{
        const v=document.querySelector('#boot video');
        return v?.currentSrc.endsWith(path+'.mp4')&&v.readyState>=2&&!v.seeking&&!v.paused&&v.currentTime>min;
      },[path,minTime],{timeout:18000});
      const info=await video.evaluate(v=>({w:v.videoWidth,h:v.videoHeight,time:v.currentTime,poster:v.poster,muted:v.muted,duration:v.duration}));
      assert(info.poster.endsWith(path+'.webp'));
      assert.equal(info.duration,cut==='journey'?41.4:25.2);
      assert.deepEqual([info.w,info.h],ratio==='9x16'?[720,1280]:[1280,720]);
      assert.equal(await video.evaluate(v=>getComputedStyle(v).objectFit),'cover');
      console.log(cut,ratio,info.time.toFixed(2),'s','muted',info.muted);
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
    await enter();
    await playing('journey','9x16');
    await checkSound(restricted);
    assert.equal(await audio.locator('span').isVisible(),restricted);
    await ready();
    assert.equal(videos.size,1);
    await photo('portrait');
    if(restricted)await page.touchscreen.tap(140,200);
    await checkSound(false);
    await audio.click();
    await checkSound(true);
    await page.touchscreen.tap(140,200);
    await checkSound(true);
    await audio.click();
    await checkSound(false);
    await video.evaluate(v=>{v.currentTime=20});
    await playing('journey','9x16',19.95);
    await page.setViewportSize(landscape);
    const rotated=await playing('journey','16x9',19.9);
    assert(!rotated.muted&&rotated.time<24);
    await photo('landscape');
    await skip.click();
    await entered();
    assert.equal(await page.evaluate(()=>localStorage.getItem('kubachi.intro.tour-v2')),'1');
    videos.clear();
    await enter();
    await playing('teaser','16x9');
    if(!restricted)await checkSound(false);
    await ready();
    assert.equal(videos.size,1);
    if(await video.evaluate(v=>v.muted))await audio.click();
    await audio.click();
    await checkSound(true);
    await page.setViewportSize(portrait);
    await playing('teaser','9x16');
    await checkSound(true);
    await video.evaluate(v=>{v.currentTime=v.duration-.45});
    await entered();
    if(!live){
      block=true;
      await enter();
      await entered();
    }
    assert.deepEqual(errors,[]);
    console.log('OK: rotation, single source, audio, skip, repeat visit, natural end'+(live?' (live)':' and video failure'));
  }finally{await browser?.close();server?.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
