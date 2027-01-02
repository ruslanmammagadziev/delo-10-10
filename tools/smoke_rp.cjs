// Browser acceptance for the Telegram build. The test harness stays on loopback.
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8986,base='http://127.0.0.1:'+port;
const output=process.env.KUBACHI_RP_SHOTS;
const shot=(page,name)=>output?page.screenshot({path:output+'/'+name+'.png'}):null;
const click=(page,id)=>page.locator('[data-go="'+id+'"]:visible').first().click();
const menu=process.argv.includes('--menu');
const spa=process.argv.includes('--spa');
const cab=process.argv.includes('--cab');
const mouse=process.argv.includes('--mouse');
const resort=process.argv.includes('--resort');
const hotel=resort||process.argv.includes('--hotel');
const grades=process.argv.includes('--grades');
const school=process.argv.includes('--school')||hotel||grades;
const air=mouse||school||process.argv.includes('--air');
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
 if(hotel||grades)source=source.replace('const interior=p.inside,stage=weddingNear','if(window.qa?.hour!=null)p.hour=qa.hour;const interior=p.inside,stage=weddingNear');
 const body=source.replace('return {startRole(role){firstRole=role}', 'return {get testView(){return view},startRole(role){firstRole=role}').replace(key,'window.qa={get live(){return live},get club(){return club},get trip(){return trip},p,h,data,cloud,place,travel,act,close,cam,world,radio,canvas,get pointer(){return {freeCursor,mouseCaptured,lockPending,lockRetry,can:mousePlay(),opened,hidden:play.hidden,pause:!!pauseState}},get paused(){return !!pauseState},get ready(){return loaded}};'+key);
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-timer-throttling']});
 const [a,b]=await Promise.all((cab||air?[0]:[0,1]).map(async i=>{
   const page=await browser.newPage({viewport:mouse||resort?{width:1064,height:604}:i?{width:844,height:390}:{width:405,height:820},isMobile:!resort&&!mouse,hasTouch:!resort&&!mouse,deviceScaleFactor:1});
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
   const role=menu||air||spa?'':cab?'taxi':i?'mechanic':'patrol';
   if(role)await page.locator('#rp-pick').selectOption(role);
   if(!school)await shot(page,air?'hero':'choose'+i);
   await click(page,'heroGo');
   await page.waitForFunction(({role,count})=>qa.live.count===count&&(qa.club.role()||'')===role,{role,count:cab||air?1:2},{timeout:50000});
   return page;
 }));
 if(mouse){
   const lock=async want=>{
     try{await a.waitForFunction(w=>!!document.pointerLockElement===w&&qa.pointer.mouseCaptured===w,want,{timeout:5000})}
     catch(error){console.log('Pointer',await a.evaluate(()=>qa.pointer));throw error}
   };
   await lock(true);
   const turns=()=>a.evaluate(()=>{
     const start=qa.cam.yaw;
     for(let i=0;i<80;i++){
       const data={clientX:innerWidth-1,clientY:250,movementX:68,pointerType:'mouse',bubbles:true};
       qa.canvas.dispatchEvent(new PointerEvent('pointermove',data));
       qa.canvas.dispatchEvent(new MouseEvent('mousemove',data));
     }
     return (qa.cam.yaw-start)/(2*Math.PI);
   });
   const rotate=await turns();
   assert(rotate>4.7&&rotate<4.8,rotate);
   await a.keyboard.press('q');await lock(false);
   await a.waitForSelector('#ring.open');
   await a.keyboard.press('Escape');
   await a.waitForSelector('#ring.open',{state:'hidden'});
   await a.keyboard.press('w');await lock(true);
   await a.keyboard.press('l');await lock(false);
   await a.keyboard.press('w');assert.equal(await turns(),0);
   await a.keyboard.press('l');await lock(true);
   await a.evaluate(()=>qa.travel(3,true));
   await a.waitForFunction(()=>qa.radio.audible);
   await a.keyboard.press('t');await lock(false);await a.waitForSelector('#car-radio:visible');
   await a.keyboard.press('t');await a.keyboard.press('w');await lock(true);
   await a.evaluate(()=>document.exitPointerLock());await a.waitForFunction(()=>qa.paused);
   await a.keyboard.press('Escape');await a.waitForFunction(()=>!qa.paused);
   assert.deepEqual(errors,[]);console.log('Desktop lock, revolutions',rotate,'cursor, menu, drive, FM and pause OK');return;
 }
 if(spa){
   const both=fn=>Promise.all([a,b].map(fn));
   const sameRoom=()=>both(page=>page.waitForFunction(()=>qa.live.people.some(q=>q.inside===8&&q.lower)));
   await both(async page=>{
     await page.evaluate(()=>qa.travel(5));
     await page.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z));
     await page.evaluate(()=>{qa.place(-1571,160,1.57);qa.act('enter5')});
     await page.waitForFunction(()=>qa.p.inside===8);
   });
   for(const [name,x] of [['sauna',-5],['steam',-14]]){
     await both(page=>page.evaluate(x=>{
       Object.assign(qa.p,{ix:x,iz:-6,lower:true,a:-Math.PI/2});qa.cam.yaw=qa.p.a;qa.live.wake();
     },x));
     await sameRoom();
     await both(page=>page.waitForSelector('[data-go="ht:bath"]'));
     await both(page=>page.evaluate(()=>qa.act('ht:bath')));
     await both(page=>page.waitForFunction(x=>qa.p.sitting&&qa.live.people.some(q=>q.lower&&q.sitting&&
       Math.abs(q.ix-x)<1.3&&Math.abs(q.iz+8.37)<.1&&Math.abs(qa.p.ix-q.ix)>1),x));
     const taken=await both(page=>page.evaluate(()=>qa.p.ix));
     assert.equal(new Set(taken).size,2);assert(taken.includes(x));
     await shot(b,'spa-'+name);
     await both(page=>click(page,'ht:up'));
     await both(page=>page.waitForFunction(()=>qa.live.people.every(q=>!q.sitting)));
     console.log(name,'two different seats',taken);
   }
   await both(page=>page.evaluate(()=>{qa.act('ht:table');qa.act('ht:up');qa.act('ht:balcony')}));
   await both(page=>page.waitForFunction(()=>qa.p.balconyOpen===1));
   await a.evaluate(()=>{for(let i=0;i<88;i++)KubachiHotel.move(qa.p,0,.05);qa.live.wake()});
   await b.waitForFunction(()=>qa.live.people.some(q=>q.inside===8&&!q.lower&&q.iz>12));
   await shot(b,'spa-friend-balcony');
   assert.deepEqual(errors,[]);console.log('Friend visible past the door');return;
 }
 if(grades){
   await a.setViewportSize({width:1064,height:604});
   const welcome=a.locator('#rc-welcome .rc-skip');
   if(await welcome.isVisible())await welcome.click();
   for(const [name,x,z,r,pitch,car,hour=13] of [
     ['climb',-107,23,1.22,.04,0],['hall',-101,-1,-2.705,-.32,-1],
     ['school',-98,56,1.84,.08,0],['school-bend',-104.6,91,1.59,.18,0],
     ['verge',-96,77,2.77,-.27,-1],['path',-89.45,101,-1.31,.05,-1],
     ['same',-94,115,-1.27,.1,-1],['low-trail',-92.56,115,-1.32,.1,-1],
     ['path-exit',-125,137,-2.61,.12,-1],['entry',-77,63,1.92,.025,-1],
     ['turn',-106,116,2.39,.21,0],['houses',-120,128,-1.62,.06,-1],
     ['hotel-entry',-1557,56,1.61,.14,0],['upper',-1525,22.94,.04,.055,0],
     ['lawn',-1478,61,2.96,-.09,-1],['from-pier',-1486,53,3.10,-.18,-1],
     ['ridge',-1547,30.5,.528,.49,-1],['uphill',-1511,51.25,-2.61,-.39,-1],
     ['ridge-night',-1483,64,3.02,-.16,-1,19],['pond-evening',-1486,53,2.22,-.063,-1,19],
     ['stairs',-1536,115,-1.17,.29,-1],['slope',-1479,88,.87,-.24,-1]
   ]){
     await a.evaluate(([x,z,r,pitch,car,hour])=>{qa.hour=hour;qa.p.car=car;qa.place(x,z,r);qa.cam.pitch=pitch},[x,z,r,pitch,car,hour]);
     await a.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z));
     await a.waitForTimeout(name==='climb'?7000:name==='hotel-entry'?3000:1450);
     await shot(a,name);
   }
   assert.deepEqual(errors,[]);return;
 }
 if(hotel){
   await a.setViewportSize({width:1064,height:604});
   const snap=async(name,delay=600)=>{await a.waitForTimeout(delay);await shot(a,name)};
   if(resort){
     const welcome=a.locator('#rc-welcome .rc-skip');
     await welcome.waitFor({state:'visible',timeout:12000});
     if(await a.evaluate(()=>!!document.pointerLockElement))await a.keyboard.press('l');
     await welcome.click();
     assert(await a.evaluate(()=>!KubachiMobile().phone));
     for(const [name,u,v,angle,pitch] of [
       ['north-villas',641,93,.03,.015],['east-villas',892,465,1.95,.08],
       ['pavers',846,232,-1.1,.20],['path-bend',149,487,1.17,.23]
     ]){
       await a.evaluate(([u,v,angle,pitch])=>{
         qa.hour=12;qa.place(...KubachiResort.world(u,v),angle);qa.cam.pitch=pitch;
       },[u,v,angle,pitch]);
       await a.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z));
       await snap(name,name==='north-villas'?3500:1800);
     }
   }
   await a.evaluate(()=>{qa.hour=12;qa.travel(5)});
   await snap('arrival',2900);
   await a.evaluate(()=>qa.place(-1571,160,1.57));
   await snap('door');
   await click(a,'enter5');
   await snap('foyer',1900);
   const visit=(x,z,r,lower=false,hero=1)=>a.evaluate(([x,z,r,lower,hero])=>{
     Object.assign(qa.p,{ix:x,iz:z,lower,a:r,hero,sitting:false,dish:0});qa.cam.yaw=r;
   },[x,z,r,lower,hero]);
   if(resort){
     await visit(5.2,-6.5,-1.45);await snap('shelves',1600);
     await visit(8.6,-6.9,-1.94);await snap('stair-hall',1200);
     assert.deepEqual(errors,[]);return;
   }
   await visit(9,5,2.978);await snap('dining',1400);
   await visit(-2.5,2.9,Math.PI/2);await snap('facade');
   await a.evaluate(()=>qa.act('ht:balcony'));
   await a.waitForFunction(()=>qa.p.balconyOpen===1);
   await snap('doors');
   await a.evaluate(()=>{for(let i=0;i<100;i++)KubachiHotel.move(qa.p,0,.05)});
   assert(await a.evaluate(()=>qa.p.iz>12.7&&qa.p.iz<13));
   await snap('balcony');await a.evaluate(()=>qa.cam.yaw=.4);await snap('balcony-side');
   await a.evaluate(()=>{qa.cam.yaw=-Math.PI/2;for(let i=0;i<39;i++)KubachiHotel.move(qa.p,0,-.05)});
   await a.waitForFunction(()=>qa.p.balconyOpen===1);
   await a.evaluate(()=>{for(let i=0;i<57;i++)KubachiHotel.move(qa.p,0,-.05)});
   assert(await a.evaluate(()=>qa.p.iz<9.3));
   await visit(3,-4.05,Math.PI/2);await snap('stair-floor');
   await visit(-13,4.2,3.14);await snap('relief');
   await visit(-1,-2.92,-1.71);await snap('bar');
   await visit(12,3.75,-.51);await snap('stage');
   await visit(-5,5.6,0);await click(a,'ht:sit');await click(a,'ht:menu');await snap('menu');
   await click(a,'ht:order0');await snap('meal');await click(a,'ht:up');
   await visit(6,-6.95,0);await snap('down');
   await a.evaluate(()=>{for(let i=0;i<220;i++)KubachiHotel.move(qa.p,.05,0)});
   assert.equal(await a.evaluate(()=>qa.p.lower),true);
   await visit(13,1.5,3.14,true);await snap('basin',1600);
   await visit(0,-3.3,1.57,true);
   await a.evaluate(()=>{for(let i=0;i<83;i++)KubachiHotel.move(qa.p,0,.05)});
   assert(await a.evaluate(()=>KubachiHotel.swimming(qa.p)));
   await snap('swimming');await visit(-7,1,.04,true,2);await snap('swimmer');
   await a.keyboard.down('w');
   await a.waitForFunction(()=>qa.p.speed>1.25&&qa.p.speed<1.5);
   await snap('breaststroke',850);
   await a.keyboard.down('Shift');await a.waitForFunction(()=>qa.p.speed>2);
   await snap('crawl',750);
   await a.keyboard.up('Shift');await a.keyboard.up('w');
   await a.waitForFunction(()=>!qa.p.speed);
   await visit(-5,1,.04,true,1);await a.locator('[data-go=sprint]').tap();
   await a.keyboard.down('w');await a.waitForFunction(()=>qa.p.speed>2);
   await snap('crawl-touch',660);
   await a.keyboard.up('w');await a.locator('[data-go=sprint]').tap();
   await a.waitForFunction(()=>!qa.p.speed);
   await click(a,'ht:edge');await visit(-14,-6.1,-1.57,true);await click(a,'ht:bath');await snap('steam');
   await click(a,'ht:up');await visit(-5,-6.1,-1.57,true);await click(a,'ht:bath');await snap('sauna');
   await click(a,'ht:up');await visit(17.5,-6.95,3.14,true);
   assert(await a.evaluate(()=>{for(let i=0;i<220;i++)KubachiHotel.move(qa.p,-.05,0);return !qa.p.lower&&qa.p.ix<8}));
   await visit(0,-7.55,-1.57);await click(a,'outside');await a.waitForTimeout(3400);
   for(const [name,u,v,r] of [['ascent',897,590,1.04],['descent',901,672,4.19],['tower',868,729,.28],['pond',603,289,-.64],['stair',554,330,-1.17],['fish',619,284,-.48],['night',780,203,2.09]]){
     await a.evaluate(([u,v,r,name])=>{qa.hour=name==='night'?21:12;qa.place(...KubachiResort.world(u,v),r);qa.cam.pitch=({stair:.32,fish:.69,tower:-.16,night:.012})[name]??.028},[u,v,r,name]);if(name==='fish'){
       await click(a,'pond-view');await snap(name,1300);await click(a,'pond-view');
     }else await snap(name,1500);
   }
   for(const key of ['stairs','pond','tower']){
     await a.evaluate(()=>qa.act('stop5'));
     await click(a,'garden:'+key);
     assert(await a.evaluate(k=>{const [x,z]=KubachiResort.walks[k];return !qa.p.inside&&Math.hypot(qa.p.x-x,qa.p.z-z)<.25},key));
   }
   await a.setViewportSize({width:390,height:844});
   await a.evaluate(()=>qa.act('stop5'));await click(a,'enter5');
   await click(a,'ht:guide');await click(a,'ht:table');await click(a,'ht:menu');await snap('mobile-menu');
   await click(a,'ht:order1');await snap('chudu');await click(a,'ht:up');
   assert.deepEqual(errors,[]);return;
 }
 if(school){
   await a.setViewportSize({width:1072,height:612});
   await a.evaluate(()=>qa.travel(4));
   await a.waitForTimeout(2250);
   await shot(a,'school-entrance');
   await a.evaluate(()=>qa.travel(4,true));
   await a.waitForTimeout(1450);
   await shot(a,'school-arrival');
   await a.evaluate(()=>qa.travel(4));
   for(const [name,u,v,angle] of [
     ['bank',13,-40,2.77],['rear',-2,-40,2.077],['shrubs',-22,-34,-.03],['side',-30,-26,-.98],
     ['west',-2,-36,3.54],['east',-1,-35,.42],['lower',-1,-36,-1.23],['corner',-19,-36,3.31]
   ]){
     await a.evaluate(([u,v,angle])=>qa.place(...KubachiSchool.at(u,v),angle),[u,v,angle]);
     await a.waitForTimeout(1500);
     await shot(a,'school-'+name);
   }
   assert.deepEqual(errors,[]);
   return;
 }
 if(air){
   const size=async(width,height)=>{await a.setViewportSize({width,height});await a.waitForTimeout(430)};
   const snap=async name=>{await a.waitForTimeout(380);await shot(a,name)};
   const open=async cmd=>{
     await a.evaluate(cmd=>{qa.close();if(cmd)qa.act(cmd)},cmd);
     await snap(cmd.replace(':','-')||'walk');
   };
   await size(390,785);
   for(const cmd of ['','map','settings','phone','cl:home','deal','company1','rtNew'])await open(cmd);
   await a.locator('[data-go=rtScroll]').tap();
   await a.waitForFunction(()=>document.querySelector('.rt-spots .rt-scroll').scrollLeft>0);
   await open('races');
   await a.locator('#rc-root summary').tap();await snap('race-list');
   await a.evaluate(()=>{qa.close();qa.act('map')});
   await a.locator('[data-view=places]').tap();
   await a.locator('[data-view="place:0"]').tap();
   await a.locator('[data-go=mark0]').tap();
   await a.waitForSelector('#pause-menu',{state:'detached'});
   await a.keyboard.press('Escape');await a.locator('[data-pause=settings]').tap();
   await a.locator('[data-view=back]').tap();await a.locator('[data-pause=map]').tap();
   await a.locator('[data-view=back]').tap();await a.locator('[data-pause=continue]').tap();
   await a.evaluate(()=>{qa.close();qa.act('nb:rp')});
   await click(a,'nb:work:shift:taxi');await card(a,'taxiOwn').click();
   await a.waitForSelector('#navigator:visible');
   await a.waitForTimeout(800);
   const overlaps=[];
   for(const [width,height] of [[390,785],[844,390],[568,320],[320,568]]){
     await size(width,height);
     if(!await a.locator('#car-radio').isVisible())await a.locator('[data-go=radio]:visible').first().tap();
     for(const panel of ['radio','mix','library']){
       if(panel!=='radio')await a.locator('[data-fm='+panel+']').tap();
       await snap(panel+width);
       const rects=await a.evaluate(()=>Object.fromEntries(['#car-radio','#rp-street','#navigator','#driving-views','#wheel','#route'].map(i=>{
         const r=document.querySelector(i)?.getBoundingClientRect();
         return [i,r&&[r.left,r.top,r.right,r.bottom].map(Math.round)];
       })));
       if(panel==='radio')console.log(width,JSON.stringify(rects));
       if(panel==='mix')assert(await a.evaluate(()=>{
         const r=document.querySelector('#car-radio').getBoundingClientRect();
         return Array.from(document.querySelectorAll('.fm-mix input')).every(el=>{
           const b=el.getBoundingClientRect();return b.width>0&&b.top>=r.top&&b.bottom<=r.bottom+1;
         });
       }),'Hidden mixer control on '+width);
       const [x,y,r,b]=rects['#car-radio'];
       for(const [id,box] of Object.entries(rects)){
         if(id==='#car-radio'||!box)continue;
         const [l,t,u,v]=box;
         if(u>l&&v>t&&u>x&&l<r&&v>y&&t<b)overlaps.push([panel,width,id,box,rects['#car-radio']]);
       }
       if(panel!=='radio')await a.locator('[data-fm=up]').tap();
     }
   }
   await a.keyboard.press('Escape');
   await a.evaluate(()=>qa.act('nb:work:end'));
   await size(844,390);
   await a.evaluate(()=>{qa.close();qa.act('company1')});await snap('games-wide');
   await a.evaluate(()=>qa.act('duelSolo'));await a.waitForTimeout(1250);await snap('lobby-wide');
   await size(390,785);await snap('lobby');
   assert.deepEqual(errors,[]);
   assert.deepEqual(overlaps,[]);
   return;
 }
 if(cab){
   const driveTo=async i=>{
     await a.evaluate(i=>{qa.place(...VillageRules.places[i],.42);qa.cam.yaw=.42;qa.live.wake()},i);
     await a.waitForTimeout(1400);
   };
   const snap=async(name,width=390,height=785)=>{
     await a.setViewportSize({width,height});await a.waitForTimeout(650);
     await shot(a,'cab-'+name);
     const overlaps=await a.evaluate(()=>{
       const panel=document.querySelector('#rp-street'),r=panel.getBoundingClientRect();
       if(!r.width)return ['missing HUD'];
       return ['#navigator','#pace','#hudbot','#driving-views','#tamga','#route','#wheel','.ring-tip'].filter(id=>{
         const el=document.querySelector(id);if(!el)return false;
         const b=el.getBoundingClientRect();
         return b.width&&b.height&&b.right>r.left&&b.left<r.right&&b.bottom>r.top&&b.top<r.bottom;
       });
     });
     assert.deepEqual(overlaps,[],name+': '+overlaps);
   };
   const balance=()=>a.evaluate(()=>qa.club.testView.balance);
   const start=await balance(),silver=await a.evaluate(()=>qa.data.silver);
   const checkBank=async n=>{
     assert.equal(await balance(),start);
     await a.waitForFunction(()=>qa.cloud.saved);
     const result=await a.evaluate(async()=>({
       remote:(await qa.cloud.api('load')).state.silver,local:qa.data.silver,
       bank:await qa.cloud.api('bank'),me:await qa.cloud.api('residents',{action:'self'})
     }));
     assert.equal(result.remote,silver+n*260);
     assert.equal(result.local,result.remote);
     for(const row of [result.bank,result.me]){
       assert.equal(row.taxiAvailable,0);assert.equal(row.rpBalance,start);assert.equal(row.taxiTotal,n*260);
     }
     assert.equal(result.bank.history.filter(v=>v.claimed&&!v.sent&&v.amount===260).length,n);
   };
   await card(a,'taxiCar').waitFor();await snap('choice');
   await card(a,'taxiCar').click();
   await a.waitForFunction(()=>qa.p.car===1&&qa.p.hiredCab&&qa.p.rpService===1&&qa.world.scene.getObjectByName('RP roof sign'));
   await a.evaluate(()=>{qa.place(-18.8,7.58,.454);qa.live.wake()});
   await a.waitForTimeout(1400);await snap('start');
   await card(a,'fare').click();
   await a.waitForFunction(()=>qa.club.testView.rp.trip===1);
   await snap('drive');await snap('wide',844,390);await snap('narrow',568,320);
   await a.setViewportSize({width:844,height:390});
   await a.locator('#rp-street .rp-summary').click();
   await a.waitForSelector('#vc-body [data-go="nb:work:lastFare"]');await shot(a,'cab-shift');
   await a.evaluate(()=>{qa.close();qa.act('exit')});
   await a.waitForFunction(()=>qa.p.park?.hiredCab);await snap('exit');
   await a.evaluate(()=>qa.act('auto'));
   await a.waitForFunction(()=>qa.p.car===1&&qa.p.hiredCab);await snap('return');
   // Simulate the prior client on loopback to create a real legacy fare.
   // Commit the first modern payment, but drop the response before the browser sees it.
   const old=process.argv.includes('--old-fare');
   let interrupted=false;
   await a.route('**/api/kubachi',async route=>{
     const q=route.request().postDataJSON();
     if(!interrupted&&q.op===(old?'taxiCollect':'taxiPay')){
       const r=await route.fetch();
       if(r.ok()){interrupted=true;return route.abort()}
       return route.fulfill({response:r});
     }
     return route.fallback();
   });
   if(old)await a.evaluate(()=>{
     const pay=qa.cloud.taxi;
     qa.cloud.taxi=async(op,args,state)=>op==='taxiPay'?{view:await qa.cloud.api('commons',args)}:pay(op,args,state);
   });
   await driveTo(9);await card(a,'end').waitFor();
   if(old){
     assert.equal(await balance(),start+260);assert.equal(await a.evaluate(()=>qa.data.silver),silver);
     await card(a,'end').click();await a.waitForFunction(()=>!qa.club.role());
     await a.evaluate(()=>qa.act('phone'));await click(a,'phBank');
     await a.waitForSelector('[data-go=phTaxiBank260]');await shot(a,'cab-past');
     await a.evaluate(()=>{const b=document.querySelector('[data-go=phTaxiBank260]');b.click();b.click()});
     await a.waitForFunction(()=>document.querySelector('.ph-body')?.innerText.includes('из кошелька RP'));
     await a.waitForFunction(()=>qa.cloud.saved);await shot(a,'cab-restored');
     assert.equal(await a.locator('[data-go^=phTaxiBank]').count(),0);
     const {bank,local,remote}=await a.evaluate(async()=>({bank:await qa.cloud.api('bank'),local:qa.data.silver,remote:(await qa.cloud.api('load')).state.silver}));
     assert.equal(local,silver+260);assert.equal(remote,local);assert.equal(bank.taxiAvailable,0);
     assert.equal(bank.history.length,1);assert.equal(bank.rpBalance,start);assert(interrupted);
     assert.deepEqual(errors,[]);console.log('Past RP fare, double tap, lost reply, bank and profile reload OK');return;
   }
   assert(interrupted);
   await checkBank(1);await a.locator('#rp-street .cab-result').getByText('Зачислено в банк').waitFor();
   await snap('pay-wide',844,390);await snap('pay');
   await card(a,'end').click();await a.waitForFunction(()=>!qa.club.role()&&qa.p.car===-1&&!qa.p.park);
   assert.equal(await a.evaluate(()=>qa.h.auto),0);
   await a.evaluate(()=>qa.act('nb:rp'));await shot(a,'cab-roles');
   await click(a,'nb:work:shift:taxi');await card(a,'taxiOwn').click();
   await a.waitForFunction(()=>qa.p.car===0&&!qa.p.marketDemo&&qa.p.rpService===1);
   await driveTo(9);await card(a,'fare').click();await a.waitForFunction(()=>qa.club.testView.rp.trip===3);
   await a.locator('#rp-street .rp-summary').click();await click(a,'nb:work:lastFare');
   await a.waitForFunction(()=>qa.club.testView.rp.cab.last);await snap('personal');
   await driveTo(6);await a.waitForFunction(()=>!qa.club.role()&&!qa.p.rpService);
   await checkBank(2);assert.equal(await a.evaluate(()=>qa.p.car),0);
   await a.locator('#rp-street').waitFor({state:'hidden'});await shot(a,'cab-last');assert.deepEqual(errors,[]);
   await a.evaluate(()=>qa.act('phone'));await click(a,'phBank');
   await a.locator('[data-go="nb:wallet"]:visible').waitFor();
   assert((await a.locator('.ph-body').innerText()).includes('Такси · поездка'));
   await shot(a,'cab-bank');
   await a.evaluate(()=>qa.close());await a.keyboard.press('Escape');
   await a.locator('[data-pause=settings]').click();
   await a.locator('[data-view=data]').click();
   await click(a,'residents:self');
   await a.locator('[data-rd="go:phBank"]').waitFor();await shot(a,'cab-profile');
   await a.locator('[data-rd="go:phBank"]').click();
   await a.locator('[data-go="nb:wallet"]:visible').waitFor();
   assert.deepEqual(errors,[]);
   console.log('Service car, parked re-entry, HUD clearance, two payments, personal car and both ways of ending the shift OK');return;
 }
 if(menu){
   const choices=async page=>{
     await page.locator('#vc-body .rp-roles button').first().waitFor();
     assert.equal(await page.locator('#vc-body .rp-roles button').count(),await page.evaluate(()=>Object.keys(VillageRules.roles).length));
     assert.equal(await page.locator('[data-go="nb:work:tab:shift"]').count(),0);
   };
   await Promise.all([a,b].map(async(page,i)=>{
     await openWheel(page);
     assert.deepEqual(await page.locator('#ring [data-sector]').allTextContents(),
       ['Гонки','Карта','Гараж','Дом','Кубачи RP','Друзья','Телефон','Настройки']);
     assert.equal(await page.locator('#ring [data-extra="vd:home"],#ring [data-extra="settings"]').count(),0);
     await shot(page,i?'rp-wheel-wide':'rp-wheel');
     if(i){
       const size=page.viewportSize();
       await page.setViewportSize({width:1230,height:736});
       const friend=await page.getByRole('menuitem',{name:'Друзья'}).boundingBox();
       await page.mouse.move(friend.x+friend.width/2,friend.y+friend.height/2);
       await page.waitForSelector('#ring [data-sector="5"].on');
       await shot(page,'rp-wheel-desktop');
       await page.keyboard.press('ArrowRight');
       await page.waitForSelector('#ring [data-sector="0"].on');
       await page.setViewportSize(size);
     }
     await tapSector(page,'Кубачи RP');
     await choices(page);
     await shot(page,i?'rp-choice-wide':'rp-choice');
   }));
   console.log('All professions directly from the wheel, portrait and landscape');
   await click(a,'nb:work:shift:taxi');
   await card(a,'taxiCar').waitFor();
   await openWheel(a);await tapSector(a,'Кубачи RP');
   await click(a,'nb:work:tab:choose');await click(a,'nb:work:shift:mechanic');
   await a.waitForFunction(()=>qa.club.role()==='mechanic');
   await b.evaluate(()=>qa.close());await openWheel(b);await tapSector(b,'Друзья');
   await b.waitForSelector('#so-book [data-go="so:share"]');
   assert.equal(await b.locator('.company [data-go="company2"]').count(),0);
   await shot(b,'friends-wide');
   await click(b,'company1');
   await b.waitForSelector('.company [data-go="lf:horses"]');
   await b.waitForSelector('.company [data-go="lf:race"]');
   await click(b,'liveWorld');
   await b.waitForSelector('#lv-pane [data-go="residents"]');
   await click(b,'lv:plus');
   assert.equal(await b.locator('[data-go="nb:start"]').count(),0);
   await b.evaluate(()=>qa.close());await openWheel(b);await tapSector(b,'Настройки');
   await b.waitForSelector('#day:not([hidden])');
   await a.evaluate(()=>qa.close());await openWheel(a);await tapSector(a,'Друзья');
   await a.waitForSelector('#so-book [data-go="so:share"]');
   await shot(a,'friends-tall');
   await a.locator('#so-book [data-go^="lv:person:"]').first().click();
   await a.waitForSelector('#lv-pane [data-go^="lf:quick:"]');
   await a.waitForSelector('#lv-pane [data-go^="lf:horses:"]');
   await a.evaluate(()=>qa.close());await openWheel(a);await tapSector(a,'Друзья');
   await click(a,'liveWorld');await a.waitForSelector('#lv-pane [data-go="residents"]');
   await shot(a,'friends-village');
   await click(a,'friends');await click(a,'company1');await a.waitForSelector('.company [data-go="lf:horses"]');
   await shot(a,'friends-games');
   await b.evaluate(()=>{qa.close();qa.live.leave()});
   await openWheel(b);await tapSector(b,'Кубачи RP');
   await click(b,'lv:enter');await choices(b);
   assert.deepEqual(errors,[]);
   console.log('Role change, Friends, village, games, settings and public re-entry OK');return;
 }
 console.log('Two shifts on entry');
 const visitor=async action=>{
     const r=await fetch(base+'/api/kubachi',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({init:'test-c',op:'live',visits:true,seq:Date.now(),pose:{x:-860,z:-240,a:1,car:3},...action})});
     assert.equal(r.status,200);return r.json();
 };
 if(process.argv.includes('--residents')){
   const guest=await visitor({action:'arrive',enroll:true,pose:{hero:2,x:0,z:0,a:0,car:-1}});
   await a.waitForFunction(()=>qa.live.count===3);
   await visitor({action:'leave',seat:guest.seat});
   await a.waitForFunction(()=>qa.live.count===2);
   const pick=(page,key)=>page.locator('[data-rd="'+key+'"]').click();
   const open=async page=>{
     await page.evaluate(()=>{qa.close();qa.act('map')});
     await page.locator('.pv-visit').filter({hasText:guest.name}).waitFor();
     await shot(page,page===a?'recent':'recent-wide');
     await page.locator('[data-view=past]').click();
     await page.waitForSelector('.rd-row');
   };
   await open(a);await open(b);
   await a.waitForSelector('[data-rd=all][aria-pressed=true]');
   await pick(a,'self');
   await a.waitForSelector('.rd-profile');
   assert((await a.locator('.rd-body').innerText()).includes('Входов в игру'));
   await pick(a,'back');await a.waitForSelector('.rd-row');
   const capture=async(page,name)=>{
     await page.waitForTimeout(350);await shot(page,name);
     console.log(name,await page.evaluate(()=>[...document.querySelectorAll('.rd,.rd-body,.rd nav')].map(n=>[n.scrollWidth,n.clientWidth])));
     assert(await page.evaluate(()=>[...document.querySelectorAll('.rd,.rd-body,.rd nav')].every(n=>n.scrollWidth<=n.clientWidth+3)));
   };
   await capture(a,'directory');await capture(b,'directory-wide');
   for(const period of ['week','month','all','day']){await pick(a,period);await a.locator('.rd-row').nth(1).waitFor()}
   await a.locator('.rd-search input').fill('рас');
   await a.waitForFunction(()=>document.querySelectorAll('.rd-row').length===1);
   await a.locator('.rd-row').first().click();await a.waitForSelector('[data-rd=chat]');
   await capture(a,'card-offline');
   await pick(a,'chat');await a.waitForSelector('#lv-write input:enabled');
   await a.fill('#lv-write input','Сыграем вечером?');await a.locator('#lv-write button').click();
   await a.waitForSelector('.lv-bubble');await shot(a,'offline-message');
   await open(a);
   await a.locator('.rd-row').filter({hasText:'Лейла'}).click();
   await pick(a,'request');await a.waitForSelector('[data-rd=cancel]');
   await b.locator('.rd-row').filter({hasText:'Тимур'}).click();
   await pick(b,'accept');await b.waitForSelector('.rd-profile small:has-text("Друг")');
   await capture(b,'card-online');
   await pick(a,'back');await pick(a,'friends');await a.waitForSelector('.rd-row');
   await pick(a,'options');await pick(a,'alert:friends');
   await a.waitForSelector('[data-rd="alert:friends"][aria-pressed=true]');await shot(a,'options');
   await pick(a,'back');
   await a.setViewportSize({width:320,height:568});await capture(a,'friends320');
   await a.setViewportSize({width:568,height:320});await capture(a,'friends568');
   await a.setViewportSize({width:1366,height:768});await pick(a,'all');await capture(a,'desktop');
   await pick(a,'back');await a.waitForSelector('[data-view=places]');
   await a.evaluate(()=>{qa.close();qa.act('liveWorld')});await click(a,'residents');
   await a.waitForSelector('[data-rd=all][aria-pressed=true]');
   await a.waitForSelector('.rd-row');
   await a.keyboard.press('Escape');
   await a.waitForFunction(()=>!document.querySelector('.rd'));
   assert.deepEqual(errors,[]);console.log('Residents UI, offline message, search, friends, alerts, back OK');return;
 }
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
       await page.locator('.pv-content [data-view^="person:"]').nth(1).waitFor();
       assert.match(await page.locator('.pv-content').innerText(),/Расул/);
       await page.waitForTimeout(1000);
     }));
     await shot(a,'village-map');await shot(b,'village-wide');
     await a.locator('.pv-content [data-view^="person:"]').filter({hasText:'Расул'}).click();
     await a.waitForSelector('.pv-content [data-go^="lv:chat:"]');await shot(a,'village-person');
     await a.locator('[data-view=back]').click();
     await b.evaluate(()=>{qa.close();qa.travel(0);qa.live.wake()});
     await a.waitForFunction(()=>qa.live.people.some(v=>v.name==='Лейла'&&Math.hypot(v.x,v.z)<40));
     await a.waitForTimeout(1000);
     await shot(a,'village-cluster');
     atSquare=true;while(updating)await a.waitForTimeout(100);
     await visitor({action:'sync',seat:guest.seat,pose:{x:-7,z:12,car:-1,a:0}});
     await a.waitForFunction(()=>qa.live.people.every(v=>Math.hypot(v.x,v.z)<45));
     await a.waitForTimeout(900);
     await a.locator('[data-chart=fit]').click();
     await a.waitForTimeout(350);
     const bounds=await a.locator('#pause-atlas').boundingBox();
     // Players at the local arrow have a leader line to the right.
     await a.touchscreen.tap(bounds.x+bounds.width/2+38,bounds.y+bounds.height/2-15);
     await a.locator('.pv-content h3').filter({hasText:'В этом месте'}).waitFor({timeout:3500});
     assert.equal(await a.locator('.pv-content [data-view^="person:"]').count(),2);
     await shot(a,'village-zoom');
     await a.locator('[data-view=back]').click();
     await a.locator('[data-view=places]').click();
     await a.waitForSelector('.pv-content [data-view="place:0"]');
     await a.locator('[data-view=now]').click();
     console.log('Map shows unrelated players, both viewports and all stations');
   }finally{clearInterval(beat)}
   while(updating)await a.waitForTimeout(100);
   await visitor({action:'leave',seat:guest.seat});
   await a.waitForFunction(()=>qa.live.count===2);
   await a.locator('[data-view=past]').click();
   await a.waitForSelector('.vm-past');
   assert.match(await a.locator('.rd-body').innerText(),/Расул/);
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
   await a.waitForFunction(()=>document.querySelector('#rp-street').innerText.includes('К пассажиру'));
   await b.waitForFunction(()=>document.querySelector('#rp-street').innerText.includes('Машина едет'));
   assert.equal(await b.locator('#rp-street [data-go^="nb:joinCar:"]').count(),0);
   await b.evaluate(()=>{qa.place(-15,8,Math.PI);qa.live.wake()});
   await b.locator('#rp-street [data-go^="nb:joinCar:"]').click();
   await b.waitForFunction(()=>qa.p.rideConfirmed);
   await a.waitForFunction(()=>document.querySelector('#route').innerText.includes('Смотровая'));
   await b.waitForFunction(()=>!!qa.world.scene.getObjectByName('RP roof sign'));
   await b.waitForTimeout(600);await shot(b,'passenger');
   const late=await visitor({action:'arrive'});
   for(const [index,page] of [a,b].entries()){
     await page.waitForFunction(()=>qa.live.count===3&&qa.live.people.some(u=>u.together));
     await page.locator('#lv-count').click();
     await page.locator('.pv-content [data-view^="person:"]').nth(1).waitFor();
     assert.equal(await page.locator('.pv-content [data-view^="person:"]').count(),2);
     assert.match(await page.locator('.pv-content').innerText(),/Расул/);
     await shot(page,'map-party-'+index);
     await page.evaluate(()=>qa.close());
     await visitor({action:'sync',seat:late.seat});
   }
   await visitor({action:'leave',seat:late.seat});
   console.log('Both passenger and driver see a third visitor and no duplicate party members');
   await a.evaluate(()=>{qa.place(...VillageRules.places[9],0);qa.live.wake()});
   await a.locator('#rp-street [data-go^="nb:fare:"]').click();
   await a.waitForFunction(()=>qa.club.testView.rp.cab?.paid===300);
   await card(a,'nextFare').click();await a.waitForFunction(()=>!qa.club.testView.rp.cab.paid);
   await a.evaluate(()=>qa.act('nb:rp'));
   await a.waitForFunction(()=>document.body.innerText.includes('За смену 300'));
   console.log('Pickup only nearby, boarded, passenger ride confirmed and fare received');
   await b.evaluate(()=>qa.close());await openWheel(b);await tapSector(b,'Друзья');
   await b.locator('.company [data-go="askLeave"]').waitFor();await shot(b,'rp-company');
   await b.evaluate(()=>qa.close());await openWheel(b);await tapSector(b,'Кубачи RP');
   await b.locator('#vc-body [data-go="nb:work:tab:choose"]').waitFor();
   console.log('Company, separate RP shortcut OK');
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
