// Run from work/game with Playwright available. Test-only hooks stay on loopback.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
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
    const body=source.replace(key,'window.qa={p,get shuttle(){return shuttle},get live(){return live},law,act,travel,place,world,get ready(){return loaded}};'+key)
      .replace('    const continuing=visible||aboard();','    const continuing=!window.busTime&&(visible||aboard());')
      .replace('if(!continuing)cursor=time-lag*1000;', 'if(!continuing)cursor=window.busTime||time-lag*1000;')
      .replace('    if(was||aboard()){','    if(!window.busTime&&(was||aboard())){')
      .replace('bus.lag=Math.round(max(0,time-cursor));','bus.lag=0;');
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling']});
    page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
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

    await page.setViewportSize({width:1060,height:610});
    page.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text().slice(-600))});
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
