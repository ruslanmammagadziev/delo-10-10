// Two independent Chrome contexts and disposable PGlite. Only the starting
// positions are staged. Both pursuit and the collision run in the game loop.
const {chromium}=require('playwright'),{spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=process.env.KUBACHI_PREVIEW_PORT||8814,base='http://127.0.0.1:'+port;
const output=process.env.KUBACHI_RP_SHOTS,square=process.env.KUBACHI_PATROL_PUBLIC==='1';
(async()=>{
  const server=spawn(process.execPath,['tools/preview_highland.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,KUBACHI_PREVIEW_PORT:port}});
  const pages=[],errors=[];
  let browser;
  const shot=async name=>{
    if(output)await Promise.all(pages.map((p,i)=>p.screenshot({path:output+'/patrol-'+(square?'square-':'')+name+'-'+i+'.jpg',quality:88})));
  };
  try{
    let source;
    for(let i=0;i<80&&!source;i++)try{source=await (await fetch(base)).text()}catch{await new Promise(r=>setTimeout(r,350))}
    if(process.env.KUBACHI_PATROL_BUILD)source=require('node:fs').readFileSync(process.env.KUBACHI_PATROL_BUILD,'utf8');
    const key='  let last=0,savedAt=0,loaded=false;';
    assert(source?.includes(key)&&source.includes('patrolBody'),'Build the Telegram HTML first');
    const body=source.replace(key,'window.qa={p,motion,law,keys,cam,world,place,travel,trip,close,get live(){return live},get street(){return street},get peers(){return trip.state?peers:live.nearby()},get ready(){return loaded}};'+key);
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
    const [a,b]=await Promise.all([0,1].map(async i=>{
      const p=pages[i]=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:1});
      p.setDefaultTimeout(18000);
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))});
      await p.route('**/*',r=>{
        const url=new URL(r.request().url());
        if(url.origin!==base||url.pathname.endsWith('.mp4'))return r.abort();
        return url.pathname==='/'?r.fulfill({body,contentType:'text/html; charset=utf-8'}):r.continue();
      });
      await p.goto(base+'/?smoke=1#tgWebAppData=test-'+'ab'[i],{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.qa?.ready,null,{timeout:70000});
      await p.locator('[data-go="heroGo"]').click();
      await p.waitForFunction(()=>qa.live.active);
      await p.evaluate(()=>{qa.travel(0);qa.world.orderCar(5);qa.world.orderCar(7)});
      await p.waitForFunction(()=>qa.world.orderCar(5)&&qa.world.orderCar(7)&&qa.world.ready(0,0));
      return p;
    }));
    if(!square){
      const invite=await a.evaluate(async()=>(await qa.trip.enter(null)).invite);
      assert(invite);
      await b.evaluate(invite=>qa.trip.enter(invite),invite);
    }
    await Promise.all(pages.map(p=>p.waitForFunction(square=>qa.peers.length===1&&qa.live.active===square,square)));
    // Find a clear stretch of actual terrain with enough room beside it
    // for the detained driver. Keep away from the wedding and its guests.
    const track=await a.evaluate(()=>{
      const {world}=qa;
      let best=Infinity,target;
      for(let x=-35;x<=35;x+=2)for(let z=-35;z<=35;z+=2){
        if(Math.hypot(x+6,z+1)<18||!world.ready(x,z))continue;
        const base=world.ground(x,z);
        if(base==null)continue;
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
          let score=0;
          function free(t,l,car,dir=a){
            const X=x+c*t-s*l,Z=z+s*t+c*l;
            const height=world.ground(X,Z);
            if(height==null||!world.ready(X,Z)||!world.pass({x:X,z:Z,a:dir,inside:0,car},X,Z))return false;
            score=Math.max(score,Math.abs(height-base));return score<best;
          }
          if(!free(0,5.07,0,a+Math.PI/2)||!free(0,0,7,a+Math.PI/2)||!free(0,1.55,-1))continue;
          let clear=true;
          for(let t=-12;t<=6;t++)if(!free(t,0,5)){clear=false;break}
          if(clear){best=score;target={x,z,a,c,s,score}}
        }
      }
      return target;
    });
    console.log('Clear course',track);assert(track);
    for(const foot of [true,false]){
      const kind=foot?'officer':'uaz';
      await Promise.all(pages.map((p,i)=>p.evaluate(({i,foot,track})=>{
        const {x,z,a,c,s}=track,{p,law,motion}=qa;
        qa.close();law.clear();qa.keys.clear();
        const d=foot?1.55:5.07;
        p.car=i?5:foot?-1:0;
        qa.place(i?x-12*c:x-d*s,i?z-12*s:z+d*c,i?a:a-Math.PI/2);
        p.speed=0;p.hit=null;
        for(const q of motion.traffic().slice())if(!q.police&&!q.kin)motion.remove(q);
        qa.trip.send();qa.live.wake();
      },{i,foot,track})));
      // The second start is a teleport back down the street. Wait for both
      // views to converge before the arrest starts, not just for separation.
      const poses=await Promise.all(pages.map(p=>p.evaluate(()=>[qa.p.x,qa.p.z,qa.p.car])));
      await Promise.all(pages.map((p,i)=>p.waitForFunction(([x,z,car])=>{
        const other=qa.peers[0];
        return other?.car===car&&Math.abs(other.speed)<.3&&Math.hypot(x-other.x,z-other.z)<.35&&qa.world.ready(qa.p.x,qa.p.z);
      },poses[1-i])));
      await a.evaluate(foot=>qa.law.raise('Погоня',foot?1:2),foot);
      await a.waitForFunction(kind=>qa.street.some(q=>!q.idle&&!q.remote&&q.police===kind),kind);
      await a.evaluate(({track,kind})=>{
        const {x,z,a}=track;
        const q=window.unit=qa.street.find(q=>!q.idle&&!q.remote&&q.police===kind);
        Object.assign(q,{x,z,a:a+Math.PI/2,nav:0,speed:0,sway:0,spin:0,roadY:undefined,airY:undefined,order:null});
        qa.trip.send();qa.live.wake();
      },{track,kind});
      await b.waitForFunction(({kind,track})=>qa.street.some(q=>!q.idle&&q.patrolBody&&q.police===kind&&Math.hypot(q.x-track.x,q.z-track.z)<.9),{kind,track});
      await a.waitForFunction(()=>qa.law.arrest>.18);
      await Promise.all(pages.map((p,i)=>p.evaluate(({track,i,kind})=>{
        const {x,z,c,s}=track;
        const log=window.proof={maxShift:0,impact:false,arrest:qa.law.arrest,confirmed:false};
        window.historyFrames=[];
        function record(){
          if(log!==window.proof||log.done)return;
          const q=i?qa.street.find(q=>q.remote&&q.police===kind&&!q.idle):window.unit;
          if(q){
            const shift=Math.abs((q.x-x)*c+(q.z-z)*s);
            const car=i?qa.p:qa.peers[0];
            if(car&&Math.hypot(car.x-x,car.z-z)<8&&historyFrames.length<24)
              historyFrames.push([qa.law.arrest,shift,(car.x-x)*c+(car.z-z)*s,car.speed,q.speed,q.sway,q.recoverAt].map(n=>n?.toFixed(2)).join(' '));
            log.maxShift=Math.max(log.maxShift,shift);
            log.impact ||= kind==='officer'?!!q.hit?.fall:i?qa.p.hitDelay>0:!!q.recoverAt;
            if(i){
              const rows=(qa.trip.state?.peers||qa.live.people)[0]?.district?.rows||[];
              log.confirmed ||= rows.some(r=>r.length===18&&r[12]&&(kind==='officer'?r[11]===2&&r[17]>0:r[11]===1&&Math.abs((r[1]-x)*c+(r[2]-z)*s)>.3));
            }else log.confirmed ||= log.impact&&qa.law.arrest<.11;
          }
          requestAnimationFrame(record);
        }
        record();
      },{track,i,kind})));
      await b.evaluate(()=>{qa.p.speed=16;qa.keys.add('KeyW');qa.trip.send();qa.live.wake()});
      await Promise.all(pages.map(p=>p.waitForFunction(()=>proof.impact&&proof.confirmed&&proof.maxShift>.28,null,{timeout:8500})));
      await b.evaluate(()=>qa.keys.clear());
      const evidence=await Promise.all(pages.map(p=>p.evaluate(()=>{proof.done=true;return proof})));
      console.log('PASS',kind,evidence);
      await shot(kind);
    }
    assert.deepEqual(errors,[]);
  }catch(e){
    await shot('error').catch(()=>{});
    for(const p of pages)console.error(await p.evaluate(()=>[window.proof,window.historyFrames,window.qa&&[qa.p.x,qa.p.z,qa.p.car,qa.p.speed,qa.law.arrest,qa.law.rank(),qa.peers.length,qa.street.filter(q=>q.police).map(q=>[q.x,q.z,q.police,q.idle,q.remote,q.hit?.age])],document.body.innerText.slice(0,270)]).catch(()=>''));
    throw e;
  }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
