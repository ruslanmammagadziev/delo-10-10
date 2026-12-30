// Browser acceptance for the Telegram build. The test harness stays on loopback.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8986,base='http://127.0.0.1:'+port;
const output=process.env.KUBACHI_RP_SHOTS;
const shot=(page,name)=>output?page.screenshot({path:output+'/'+name+'.png'}):null;
const click=(page,id)=>page.locator('[data-go="'+id+'"]:visible').first().click();
const menu=process.argv.includes('--menu');
const openWheel=async page=>{
  await page.locator('#tamga').tap();
  await page.waitForSelector('#ring.open');
  await page.waitForTimeout(300);
};
const tapSector=async(page,title)=>{
  // The wheel hit-tests the pointer angle on its SVG, not the label button.
  const box=await page.getByRole('menuitem',{name:title,exact:true}).boundingBox();
  await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
};
const card=(page,id)=>page.locator('#rp-street [data-go^="nb:work:'+id+'"]').first();
const show=page=>page.evaluate(()=>({role:qa.club.role(),position:[qa.p.x,qa.p.z],ride:[qa.p.ride,qa.p.rideConfirmed,qa.trip.state?.rideError],hud:document.body.innerText.slice(0,330)}));
(async()=>{
 const server=spawn(process.execPath,['tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
 let browser;
 const pages=[],errors=[];
 try{
 let source;
 for(let i=0;i<60&&!source;i++){try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}}
 const key='  let last=0,savedAt=0,loaded=false;';
 assert(source?.includes(key));
 const body=source.replace(key,'window.qa={get live(){return live},get club(){return club},get trip(){return trip},p,place,travel,act,close,cam,world,get ready(){return loaded}};'+key);
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-timer-throttling']});
 const [a,b]=await Promise.all([0,1].map(async i=>{
   const page=await browser.newPage({viewport:i?{width:844,height:390}:{width:405,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   pages[i]=page;page.setDefaultTimeout(26000);
   await page.addInitScript(()=>{
     const RTC=window.RTCPeerConnection;
     window.testPeers=[];
     window.RTCPeerConnection=class extends RTC{constructor(...a){super(...a);testPeers.push(this)}};
   });
   page.on('console',msg=>{if(msg.type()==='error'&&/shader|VALIDATE_STATUS/i.test(msg.text())){errors.push(msg.text().slice(0,440));console.error(errors.at(-1))}});
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,230))});
   page.on('response',async r=>{if(r.url().endsWith('api/kubachi')&&!r.ok()){const {op,action}=r.request().postDataJSON();console.log('API',i,op,action,r.status(),(await r.text()).slice(0,90))}});
   await page.route('**/*',r=>{
     const url=new URL(r.request().url());
     if(url.origin!==base||url.pathname.endsWith('.mp4'))return r.abort();
     return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
   });
   await page.goto(base+'/?smoke=1#tgWebAppData=test-'+'ab'[i],{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.qa?.ready,null,{timeout:70000});
   if(!menu)await page.locator('#rp-pick').selectOption(i?'mechanic':'patrol');
   await shot(page,'choose'+i);
   await click(page,'heroGo');
   await page.waitForFunction(role=>qa.live.count===2&&(qa.club.role()||'')===role,menu?'':i?'mechanic':'patrol',{timeout:50000});
   return page;
 }));
 if(menu){
   const choices=async page=>{
     await page.locator('#vc-body .rp-roles button').first().waitFor();
     assert.equal(await page.locator('#vc-body .rp-roles button').count(),8);
     assert.equal(await page.locator('[data-go="nb:work:tab:shift"]').count(),0);
   };
   await Promise.all([a,b].map(async(page,i)=>{
     await openWheel(page);
     assert.equal(await page.locator('#ring [data-sector]').count(),8);
     await shot(page,i?'rp-wheel-wide':'rp-wheel');
     await tapSector(page,'Кубачи RP');
     await choices(page);
     await shot(page,i?'rp-choice-wide':'rp-choice');
   }));
   console.log('Eight professions directly from the wheel, portrait and landscape');
   await click(a,'nb:work:shift:taxi');
   await card(a,'taxiCar').waitFor();
   await openWheel(a);await tapSector(a,'Кубачи RP');
   await click(a,'nb:work:tab:choose');await click(a,'nb:work:shift:mechanic');
   await a.waitForFunction(()=>qa.club.role()==='mechanic');
   await b.evaluate(()=>qa.close());await openWheel(b);await tapSector(b,'Вместе');
   await b.locator('#lv-pane [data-go="nb:rp"]').click();await choices(b);
   await b.evaluate(()=>{qa.close();qa.live.leave()});
   await openWheel(b);await tapSector(b,'Кубачи RP');
   await click(b,'lv:enter');await choices(b);
   assert.deepEqual(errors,[]);
   console.log('Role change, Together and public re-entry OK');return;
 }
 console.log('Two shifts on entry');
 const visitor=async action=>{
     const r=await fetch(base+'/api/kubachi',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({init:'test-c',op:'live',visits:true,seq:Date.now(),pose:{x:-860,z:-240,a:1,car:3},...action})});
     assert.equal(r.status,200);return r.json();
 };
 if(process.argv.includes('--map')){
   await a.evaluate(()=>{qa.travel(0);qa.live.wake()});
   await b.evaluate(()=>{qa.travel(5);qa.live.wake()});
   const guest=await visitor({action:'arrive'});
   let updating=false,atSquare=false;
   const beat=setInterval(async()=>{
     if(updating||atSquare)return;
     updating=true;
     try{await visitor({action:'sync',seat:guest.seat})}catch(e){errors.push(e.message)}
     finally{updating=false}
   },2500);
   try{
     await Promise.all(pages.map(async page=>{
       await page.waitForFunction(()=>qa.live.count===3);
       await page.locator('#lv-count').click();
       await page.waitForSelector('#map-party .vm-row:nth-child(2)');
       assert.match(await page.locator('#map-party').innerText(),/Расул/);
       await page.waitForTimeout(1000);
     }));
     await shot(a,'village-map');await shot(b,'village-wide');
     const tapMap=async(x,z)=>{
       const bounds=await a.locator('#map').boundingBox();
       await a.touchscreen.tap(bounds.x+bounds.width*(.5+(x+730)*.308/820),bounds.y+bounds.height*(.5+(z+68)*.25/516));
     };
     await tapMap(-860,-240);
     await a.waitForSelector('#lv-pane [data-go^="lv:chat:"]');await shot(a,'village-person');
     await click(a,'map');
     await b.evaluate(()=>{qa.close();qa.travel(0);qa.live.wake()});
     await a.waitForFunction(()=>qa.live.people.some(v=>v.name==='Лейла'&&Math.hypot(v.x,v.z)<40));
     await a.waitForTimeout(1000);
     await shot(a,'village-cluster');
     atSquare=true;while(updating)await a.waitForTimeout(100);
     await visitor({action:'sync',seat:guest.seat,pose:{x:-7,z:12,car:-1,a:0}});
     await a.waitForFunction(()=>qa.live.people.every(v=>Math.hypot(v.x,v.z)<45));
     await a.waitForTimeout(900);
     await tapMap(-8,13);
     await a.waitForSelector('#vm-back:visible',{timeout:3500});
     assert.equal(await a.locator('#map-party .vm-row').count(),2);
     await shot(a,'village-zoom');
     await a.locator('#vm-back').click();
     await a.locator('[data-vm="places"]').click();
     await a.waitForSelector('#vm-places [data-go="stop0"]');
     await a.locator('[data-vm="now"]').first().click();
     console.log('Map shows unrelated players, both viewports and all stations');
   }finally{clearInterval(beat)}
   while(updating)await a.waitForTimeout(100);
   await visitor({action:'leave',seat:guest.seat});
   await a.waitForFunction(()=>qa.live.count===2);
   await a.locator('#vm-history').click();
   await a.waitForSelector('.vm-past');
   assert.match(await a.locator('#vm-recent').innerText(),/Расул/);
   await shot(a,'village-history');
   await click(a,'lv:options');await click(a,'lv:listing');
   await a.waitForFunction(()=>document.querySelector('[data-go="lv:listing"]')?.innerText.includes('Показывать мои визиты'));
   assert.deepEqual(errors,[]);console.log('Recent visitors and opt-out OK');return;
 }
 await a.evaluate(()=>{qa.travel(0);qa.place(-12,14,0);qa.live.wake()});
 await b.evaluate(()=>{qa.travel(0);qa.place(-8,14,Math.PI);qa.live.wake()});
 await b.waitForFunction(()=>document.getElementById('tags').innerText.includes('Патруль'));
 await shot(b,'uniform');await shot(a,'patrol');
 await card(a,'badge').click();await b.waitForSelector('#rp-street .rp-identity');
 await shot(b,'id');console.log('Uniform, title and ID');
 await card(a,'comms').click();
 await shot(a,'duty');await click(a,'nb:work:radio:0');await a.waitForSelector('#day[hidden]',{state:'attached'});
 await a.evaluate(()=>qa.act('nb:rp'));await click(a,'nb:work:tab:choose');
 await shot(a,'jobs');await click(a,'nb:work:shift:taxi');
 await card(a,'taxiCar').waitFor();
 if(process.argv.includes('--fleet')){
   await card(a,'taxiCar').click();
   await a.waitForFunction(()=>qa.p.car===1&&qa.p.rpService===1&&qa.world.scene.getObjectByName('RP roof sign'));
   await b.waitForFunction(()=>!!qa.world.scene.getObjectByName('RP roof sign'));
   await a.setViewportSize({width:1040,height:580});
   await a.evaluate(()=>{qa.place(-18.8,7.58,.454);qa.live.wake()});
   if(output)await a.waitForSelector('#notify',{state:'hidden'});
   await a.evaluate(()=>{
     qa.cam.bench=(camera,dt,actors)=>{
       const v=actors.get('me'),roof=v?.model.root.getObjectByName('RP roof sign');
       qa.readyCab=roof?v.style:'';
       if(!roof)return;
       const {x,y,z}=v.o.position,{a}=qa.p;
       const angle=a+(qa.side??2.22),dist=qa.p.car===8?7.1:5.95;
       camera.position.set(x+dist*Math.cos(angle),y+2.19,z+dist*Math.sin(angle));
       camera.lookAt(x,y+(qa.p.car===8?1.05:.78),z);
       camera.fov=36;camera.updateProjectionMatrix();
     };
   });
   for(const n of [1,0,2,3,4,5,6,7,8,9,10,11]){
     await a.evaluate(n=>{qa.readyCab='';qa.p.car=n;qa.world.orderCar(n);qa.live.wake()},n);
     await a.waitForFunction(n=>qa.readyCab.startsWith('c'+n+'-'),n);
     await a.waitForTimeout(400);await shot(a,'cab-'+n);
   }
   await a.evaluate(()=>{qa.p.car=1;qa.p.marketDemo=false;qa.p.clubCar=false;qa.live.wake()});
   await a.waitForFunction(()=>qa.readyCab.startsWith('c1-'));
   await a.evaluate(()=>qa.act('nb:rp'));await click(a,'nb:work:tab:choose');await click(a,'nb:work:shift:mechanic');
   await a.waitForFunction(()=>qa.p.rpService===3);
   await a.waitForTimeout(600);await shot(a,'service-van');
   await a.evaluate(()=>qa.act('nb:rp'));await click(a,'nb:work:tab:choose');await click(a,'nb:work:end');
   await a.waitForFunction(()=>qa.p.car===1&&!qa.p.rpService&&!qa.world.scene.getObjectByName('RP roof sign'));
   await b.waitForFunction(()=>!qa.world.scene.getObjectByName('RP roof sign'));
   console.log('Twelve cabs, mechanic and end of shift on both clients OK');assert.deepEqual(errors,[]);return;
 }
 await a.evaluate(()=>{qa.travel(0,true);qa.live.wake()});
 await card(a,'fare').waitFor();
 if(output)await a.waitForSelector('#notify',{state:'hidden'});
 await shot(a,'taxi');
 await b.evaluate(()=>qa.act('phone'));await click(b,'phCab');await shot(b,'cab-phone');await click(b,'nb:rp:cabs');
 await b.locator('[data-go^="nb:work:order:"]').first().click();
 await click(b,'nb:dest:9');await click(b,'nb:askTaxi');
 await a.waitForSelector('#rp-street [data-go^="nb:yes:"]');await shot(a,'call');
 if(process.argv.includes('--taxi')){
   await a.locator('#rp-street [data-go^="nb:yes:"]').click();
   await card(a,'pickup:').waitFor();
   await b.waitForFunction(()=>document.querySelector('#rp-street').innerText.includes('Машина едет'));
   assert.equal(await b.locator('#rp-street [data-go^="nb:joinCar:"]').count(),0);
   await b.evaluate(()=>{qa.place(-15,8,Math.PI);qa.live.wake()});
   await b.locator('#rp-street [data-go^="nb:joinCar:"]').click();
   await b.waitForFunction(()=>qa.p.rideConfirmed);
   await a.waitForFunction(()=>document.querySelector('#rp-street').innerText.includes('Смотровая'));
   await b.waitForFunction(()=>!!qa.world.scene.getObjectByName('RP roof sign'));
   await b.waitForTimeout(600);await shot(b,'passenger');
   const late=await visitor({action:'arrive'});
   for(const [index,page] of [a,b].entries()){
     await page.waitForFunction(()=>qa.live.count===3&&qa.live.people.some(u=>u.together));
     await page.locator('#lv-count').click();
     await page.waitForSelector('#map-party .vm-row:nth-child(2)');
     assert.equal(await page.locator('#map-party .vm-row').count(),2);
     assert.match(await page.locator('#map-party').innerText(),/Расул/);
     await shot(page,'map-party-'+index);
     await page.evaluate(()=>qa.close());
     await visitor({action:'sync',seat:late.seat});
   }
   await visitor({action:'leave',seat:late.seat});
   console.log('Both passenger and driver see a third visitor and no duplicate party members');
   await a.evaluate(()=>{qa.place(...VillageRules.places[9],0);qa.live.wake()});
   await a.locator('#rp-street [data-go^="nb:fare:"]').click();
   await a.waitForFunction(()=>!document.querySelector('#rp-street').innerText.includes('300'));
   await a.evaluate(()=>qa.act('nb:rp'));
   await a.waitForFunction(()=>document.body.innerText.includes('заработано 300'));
   console.log('Pickup only nearby, boarded, passenger ride confirmed and fare received');
   await b.evaluate(()=>qa.close());await openWheel(b);await tapSector(b,'Вместе');
   await b.locator('.company [data-go="nb:rp"]').waitFor();await shot(b,'rp-company');
   await b.locator('.company [data-go="nb:rp"]').click();
   await b.locator('#vc-body [data-go="nb:work:tab:choose"]').waitFor();
   console.log('RP in the company menu OK');
   assert.deepEqual(errors,[]);return;
 }
 await a.locator('#rp-street [data-go^="nb:no:"]').click();await card(a,'fare').waitFor();
 console.log('Real taxi call');
 await b.evaluate(()=>{qa.close();qa.place(-14,9,Math.PI);qa.live.wake()});
 await a.evaluate(()=>qa.act('nb:rp'));await click(a,'nb:work:tab:people');
 await a.locator('[data-go^="nb:work:call:"]').first().click();
 await card(b,'respond').click();
 const pt=await a.evaluate(()=>VillageRules.hood(qa.p));
 await b.evaluate(([x,z])=>{qa.place(x,z,Math.PI+.454);qa.live.wake()},pt);
 await card(b,'begin:').waitFor();await b.waitForTimeout(1200);await card(b,'begin:').click();
 await a.waitForFunction(()=>!!qa.p.rpHood);await b.waitForFunction(()=>!!qa.p.rpWrench);
 await a.waitForTimeout(950);
 await Promise.all([shot(a,'hood'),shot(b,'mechanic')]);
 await a.waitForFunction(()=>!qa.p.rpHood);
 await a.waitForFunction(()=>Object.keys(sessionStorage).some(k=>k.startsWith('kb.repair.')));
 console.log('Mechanic served, receipt installed');
 const shift=async(page,role)=>{
   await page.evaluate(()=>qa.act('nb:rp'));
   await click(page,'nb:work:tab:choose');await click(page,'nb:work:shift:'+role);
   await page.waitForFunction(role=>qa.club.role()===role,role);
 };
 await Promise.all([a,b].map(async (page,i)=>{
   await page.evaluate(spot=>{qa.travel(spot);qa.live.wake()},i?4:0);
   await shift(page,'patrol');
   await card(page,'comms').click();await click(page,'nb:work:band');
   await page.waitForFunction(()=>document.querySelector('#ptt small').textContent==='ДПС · 1');
 }));
 const send=async(sender,receiver)=>{
   const bounds=await sender.locator('#ptt').boundingBox();
   await sender.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
   await sender.mouse.down();
   try{
     await receiver.waitForFunction(async()=>{
       for(const pc of testPeers)if(pc.connectionState==='connected'){
         const report=await pc.getStats();
         if([...report.values()].some(s=>s.type==='inbound-rtp'&&s.kind==='audio'&&s.bytesReceived>400&&s.totalAudioEnergy>0))return true;
       }
       return false;
     });
   }finally{await sender.mouse.up()}
   await sender.waitForFunction(()=>!document.getElementById('ptt').classList.contains('live'));
 };
 await send(a,b);await send(b,a);
 console.log('Bidirectional push-to-talk decoded across patrol posts');
 await shift(b,'courier');
 await a.waitForFunction(()=>testPeers.every(v=>v.connectionState==='closed'));
 await b.evaluate(()=>{qa.travel(0,true);qa.live.wake()});
 await a.evaluate(()=>{qa.travel(0);qa.place(-11,9,Math.PI);qa.live.wake()});
 await card(a,'car').click();await b.waitForTimeout(1400);
 await b.evaluate(()=>qa.act('nb:rp'));
 await click(b,'nb:work:run');
 await card(a,'intercept:').waitFor();
 await shot(a,'dispatch');await shot(b,'courier');
 await card(a,'intercept:').click();
 await a.waitForFunction(()=>document.getElementById('rp-street').innerText.includes('Погоня'));
 await b.waitForFunction(()=>document.getElementById('rp-street').innerText.includes('Погоня'));
 console.log('Channel closed after role change, shared pursuit started');
 assert.deepEqual(errors,[]);
 }catch(e){
   for(const [i,page] of pages.entries())if(page){
     console.log(i,await show(page).catch(()=>null));await shot(page,'error'+i)?.catch(()=>{});
   }
   throw e;
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
