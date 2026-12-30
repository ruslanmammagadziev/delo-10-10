// Optional browser acceptance test. Build the Telegram page first. Requires Playwright
// in the Node module path and Chrome. No test hooks are shipped in site/index.html.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=String(Number(process.env.KUBACHI_PREVIEW_PORT)||8968);
const base='http://127.0.0.1:'+port;
async function main(){
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{
    windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}
  });
  let browser;
  try{
    let source;
    for(let i=0;i<80&&!source;i++){
      if(server.exitCode!==null)throw Error('Local server exited');
      try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,300))}
    }
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key),'Expected a local Telegram build');
    const pageHtml=source.replace(key,'window.qa={get live(){return live},p,travel,act,close,cloud,get ready(){return loaded}};'+key);
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling']});
    const errors=[];
    const pages=await Promise.all([0,1,2].map(async i=>{
      const page=await browser.newPage({viewport:i?{width:390,height:844}:{width:896,height:414}});
      page.setDefaultTimeout(75000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4'))return route.abort();
        if(url.pathname==='/')return route.fulfill({body:pageHtml,contentType:'text/html; charset=utf-8'});
        return route.continue();
      });
      await page.goto(base+'/?smoke=1#tgWebAppData=test-'+'abc'[i],{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.qa?.ready);
      await page.locator('[data-go="heroGo"]').click();
      await page.waitForFunction(()=>qa.live.count===3);
      return page;
    }));
    const all=fn=>Promise.all(pages.map(fn));
    await all((page,i)=>page.evaluate(n=>qa.travel(n),[0,5,4][i]));
    await all(page=>page.waitForFunction(()=>qa.live.people.length===2&&qa.live.people.every(u=>Math.hypot(u.x-qa.p.x,u.z-qa.p.z)>125)));
    await all(page=>page.evaluate(()=>qa.travel(0)));
    await all(page=>page.waitForFunction(()=>qa.live.nearby().length===2&&qa.live.nearby().every(u=>{
      const d=Math.hypot(u.x-qa.p.x,u.z-qa.p.z);
      return d>.48&&d<9;
    })&&document.querySelectorAll('.lv-tag').length===2));
    for(const page of pages){
      const ids=await page.evaluate(()=>qa.live.nearby().map(u=>u.pid));
      assert.equal(new Set(ids).size,2);
    }
    if(process.argv.includes('--club')){
      const [a,b,c]=pages;
      const seats=await all(page=>page.evaluate(()=>qa.live.seat));
      const click=(page,code)=>page.locator('.sheet [data-go^="'+code+'"]').first().click({timeout:20000});
      const show=(page,code)=>page.evaluate(id=>qa.act(id),code);
      const view=page=>page.evaluate(()=>qa.cloud.api('commons',{seat:qa.live.seat,action:'view'}));
      const before=await all(view);
      await show(a,'nb:person:'+seats[1]);await click(a,'nb:pay');
      await click(a,'nb:send');await click(a,'nb:send');
      await a.waitForSelector('.sheet [data-go="nb:circle"]');
      const after=await all(view);
      assert.equal(after[0].balance,before[0].balance-500);
      assert.equal(after[1].balance,before[1].balance+500);
      assert.equal(after[2].balance,before[2].balance);
      assert(!after[2].links.some(o=>o.kind==='money'));
      await b.evaluate(()=>{qa.live.leave(true);qa.live.start()});
      await b.waitForFunction(()=>qa.live.count===3);
      assert.equal((await view(b)).balance,after[1].balance);
      await all(page=>page.evaluate(()=>qa.travel(0)));
      await all(page=>page.waitForFunction(()=>qa.live.nearby().length===2));
      await show(c,'nb:pitch');await click(c,'nb:field');
      await c.waitForFunction(()=>qa.p.x< -100&&qa.p.footY>16);
      await c.waitForTimeout(1700);await show(c,'nb:pitch');await click(c,'nb:team:1');
      await c.waitForFunction(()=>!document.querySelector('#vc-body'));
      await c.waitForTimeout(550);await show(c,'nb:kick');
      const game=await view(a);assert.equal(game.football.teams.length,1);
      assert(game.football.ball.dz>7||game.football.scores[0]);
      console.log('Private transaction, re-entry and football observed across three clients OK');
    }
    assert.deepEqual(errors,[]);
    console.log('Three separate launches: roster, distant areas, simultaneous arrival on square OK');
  }finally{await browser?.close();server.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
