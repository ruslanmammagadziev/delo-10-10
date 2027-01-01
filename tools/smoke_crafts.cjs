// Two isolated Telegram clients, loopback game server and disposable PGlite.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8995,base='http://127.0.0.1:'+port,output=process.env.KUBACHI_RP_SHOTS;
(async()=>{
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
  let browser,page;
  const shot=async(name,p=page)=>{if(output)await p.screenshot({path:output+'/vd-'+name+'.png'})};
  const errors=[];
  try{
    let source;
    for(let i=0;i<80&&!source;i++)try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key));
    const body=source.replace(key,'window.qa={p,world,h,travel,act,place,get days(){return days},get live(){return live},get ready(){return loaded}};'+key)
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
    const click=(key,p=page)=>p.locator('[data-go="vd:'+key+'"]').first().click({timeout:20000});
    const open=(p=page)=>p.evaluate(()=>qa.act('vd:home'));
    page=await client('a');await open();await shot('home');
    await click('shop');await click('make');await page.fill('#vd-stamp','КР');await click('motif:1');await click('trace');
    for(let i=0;i<8;i++){
      await page.locator('.vd-dial .gold').click();
      if(i===3)await shot('etch');
    }
    await click('finish');await click('list:12');await page.waitForSelector('.vd-tile');await shot('mine');
    const other=await client('b');
    await open(other);await click('shop',other);await click('market',other);await other.locator('.vd-tile').first().click();
    await click('buy',other);await other.locator('.vd-tile').first().click();
    await click('give',other);await other.locator('[data-go^="vd:peer:"]').first().click({timeout:10000});
    await other.locator('[data-go^="vd:send:"]').click();
    await other.waitForSelector('[data-go="vd:make"]');
    await open();await click('shop');await page.waitForSelector('.vd-master');await shot('shop');
    assert.match(await page.locator('.vd-master').innerText(),/54 г/);
    await click('mine');await page.waitForSelector('.vd-tile');assert.match(await page.locator('.vd-tile').innerText(),/Подарок/);
    console.log('Engraved, sold, gifted and verified 54 g');
    await open();await click('wedding');await page.waitForSelector('[data-go="vd:gift"]');
    await page.waitForTimeout(500);await shot('feast');await click('gift');
    await page.waitForFunction(()=>document.querySelector('[data-go="vd:gift"]')?.disabled);
    await page.setViewportSize({width:844,height:390});await shot('feast-wide');
    await other.evaluate(()=>qa.travel(13));await page.evaluate(()=>qa.travel(13));await open();await click('wedding');
    await page.waitForTimeout(600);await click('photo');await click('snap');
    await other.waitForFunction(()=>document.querySelector('.vd-cue')?.innerText.includes('Общее'),null,{timeout:10000});
    await page.waitForSelector('img.vd-photo',{timeout:14000});await page.waitForTimeout(700);assert(await page.locator('.vd-save').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));await shot('photo');
    await click('wedding');await page.waitForTimeout(600);await click('dance');
    await page.waitForSelector('.vd-beat',{timeout:12000});
    await page.waitForSelector('.vd-beat.hit');await page.locator('.vd-beat').click();await shot('dance');
    await page.waitForSelector('[data-go="vd:convoy"]',{timeout:16000});await page.waitForTimeout(400);
    await other.evaluate(()=>qa.act('vd:convoy'));await click('join',other);
    await page.waitForFunction(()=>qa.live.people.some(u=>u.fest));
    await click('convoy');await click('join');await page.waitForFunction(()=>qa.p.fest===1);
    await page.waitForTimeout(3300);assert(await page.evaluate(()=>qa.live.people.some(u=>u.fest&&Math.hypot(u.x-qa.p.x,u.z-qa.p.z)>5&&Math.hypot(u.x-qa.p.x,u.z-qa.p.z)<25)));await shot('convoy');
    console.log('Line-up',await page.evaluate(()=>[qa.p.x,qa.p.z,qa.live.people.map(q=>[q.fest,q.x,q.z])]));
    await open();await click('wedding');await page.waitForTimeout(500);await click('prank');await click('borrow');
    await page.waitForFunction(()=>qa.p.fest===2&&qa.p.car===9);
    await page.waitForTimeout(1400);await shot('prank');
    await open();await click('wedding');await page.waitForTimeout(500);await click('prank');await click('return');
    await page.waitForFunction(()=>!qa.p.fest&&qa.p.car<0);
    await page.evaluate(()=>{window.fakePhase=120000;qa.travel(0);qa.act('vd:calendar')});
    await click('fair');await page.waitForSelector('[data-go="vd:fairPiece"]');await shot('fair');
    await page.evaluate(()=>{qa.act('close');qa.place(-3.2,15,-.8)});await page.waitForTimeout(1300);await shot('market');
    await page.evaluate(()=>window.fakePhase=1600000);await page.waitForFunction(()=>qa.p.blackout);
    await page.evaluate(()=>window.fakePhase=2800000);await page.waitForFunction(()=>qa.p.nightFog&&!qa.p.blackout);
    await page.evaluate(()=>qa.travel(0));await open();await click('horse');await click('mount:6');await page.waitForFunction(()=>qa.p.horse===6);
    assert.deepEqual(errors,[]);console.log('Public camera, dance, convoy, prank, market, blackout, fog, horse OK');
  }catch(e){
    if(page){await shot('error').catch(()=>{});console.error(await page.evaluate(()=>[window.qa?.live?.active,window.qa?.p.action,window.qa?.p.fest,window.qa?.p.car,document.body.innerText.slice(0,400)]).catch(()=>''))}
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
