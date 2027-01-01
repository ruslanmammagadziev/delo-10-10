const http=require('node:http'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const {PGlite}=await import('@electric-sql/pglite'),{survey,surveySchema}=await import('../server/survey.mjs');
  const db=new PGlite();
  const sql=async(p,...args)=>(await db.query(p.reduce((q,k,i)=>q+(i?'$'+i:'')+k,''),args)).rows;
  process.env.TELEGRAM_BOT_TOKEN='test';process.env.KUBACHI_OWNER_REF='OWNER';
  await surveySchema(sql);
  await sql`CREATE TABLE kb_activity(uid text,tag text)`;
  await sql`INSERT INTO kb_activity VALUES('1','OWNER')`;
  let drop=true;
  const srv=http.createServer(async(req,res)=>{
    try{
      if(req.url==='/api/survey'){
        const chunks=[];for await(const chunk of req)chunks.push(chunk);
        const q=JSON.parse(Buffer.concat(chunks).toString());
        const answer=await survey(sql,q,'test',s=>({id:s==='local-example'?'1':'0'}));
        if(drop&&q.op==='send'){drop=false;res.writeHead(502);res.end('bad gateway');return}
        res.setHeader('content-type','application/json');return res.end(JSON.stringify(answer));
      }
      const url=req.url.split('?')[0];
      const file=path.resolve('site','.'+url+(url.endsWith('/')?'index.html':''));
      if(!file.startsWith(path.resolve('site')+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
      const ext=path.extname(file).slice(1);
      res.setHeader('content-type',({html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',jpg:'image/jpeg'})[ext]||'application/octet-stream');
      res.end(fs.readFileSync(file));
    }catch(err){res.writeHead(err.status||500);res.end(JSON.stringify({error:err.message}))}
  });
  const dir='../output/playwright/community';fs.mkdirSync(dir,{recursive:true});
  await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+srv.address().port;
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    await p.route('https://telegram.org/**',r=>r.fulfill({contentType:'text/javascript',body:''}));
    p.setDefaultTimeout(7500);
    const shot=async n=>{
      await p.evaluate(()=>document.fonts.ready);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      await p.screenshot({path:dir+'/'+n+'.png',fullPage:true});
    };
    await p.goto(root+'/kubachi/');await shot('landing');
    await p.click('a[href="/otzyv/"]');await shot('feedback');
    await p.check('input[value="0"]');await p.fill('textarea[name=note]','Сбой');
    await p.click('button[type=submit]');await p.waitForSelector('#result:not(:empty)',{state:'attached'});
    assert(await p.locator('#result').isVisible());
    await p.click('button[type=submit]');await p.waitForSelector('#receipt:not(:empty)');
    assert.equal((await sql`SELECT * FROM kb_survey`).length,1);
    await p.click('a[href="/mesto/"]');
    await p.waitForSelector('canvas');await p.waitForTimeout(300);
    await p.fill('input[name=name]','Тропинка <дом>');
    await p.tap('canvas',{position:{x:120,y:150}});
    const point=await p.inputValue('input[name=point]');console.log(point);
    assert(point.startsWith('42.'));await p.click('.zoom button:first-child');
    await p.waitForTimeout(250);await shot('place');
    await p.setInputFiles('#files',Array(16).fill('site/brand/kubachi-rp.jpg'));
    await p.waitForSelector('#previews button:nth-child(16)',{timeout:18000});
    await p.check('input[name=consent]');await p.click('button[type=submit]');
    await p.waitForSelector('#receipt:not(:empty)',{timeout:22000});await shot('receipt');
    await p.goto(root+'/ankety/');await p.waitForSelector('#fail');assert.equal(await p.locator('.response').count(),0);
    await p.goto(root+'/ankety/?demo#tgWebAppData=local-example');
    await p.waitForSelector('.response');
    await p.click('.actions button');await p.waitForSelector('.response img');
    assert.equal(await p.locator('.response img').count(),16);
    await p.waitForFunction(()=>[...document.querySelectorAll('.response img')].every(i=>i.naturalWidth>0));
    await p.selectOption('.actions select','seen');await p.waitForSelector('.actions select:enabled');
    assert.equal((await sql`SELECT status FROM kb_survey WHERE kind='place'`)[0].status,'seen');
    await p.selectOption('#kind','review');await p.waitForSelector('.response');
    assert((await p.textContent('.response')).includes('Сбой'));
    await p.setViewportSize({width:320,height:680});await p.goto(root+'/mesto/');await shot('mini');
    await p.setViewportSize({width:1366,height:900});await p.goto(root+'/kubachi/');await shot('wide');
    assert.deepEqual(errors,[]);
    console.log('OK · feedback/failed launch/retry, 16 photographs, coordinates, access, status, layout');
  }finally{await browser.close();srv.close();await db.close()}
})().catch(err=>{console.error(err);process.exit(1)});
