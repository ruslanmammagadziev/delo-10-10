async page=>{
// Run through playwright-cli against preview_highland.mjs. Start each route
// once, then use the regular keyboard path without setting height or support.
const url='http://127.0.0.1:8794/?tgWebAppStartParam=square&check=bridge',errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.setViewportSize({width:390,height:650});
await page.route(url,async route=>{
  const response=await route.fetch(),body=(await response.text())
    .replace('  let last=0,savedAt=0,loaded=false;','  window.qa={world,p,cam,keys,act,place,update,travel};let last=0,savedAt=0,loaded=false;')
    .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;');
  await route.fulfill({response,body});
});
await page.goto(url,{waitUntil:'domcontentloaded'});await page.unroute(url);
await page.waitForFunction(()=>window.qa?.world.ready(0,0));
const result=await page.evaluate(()=>{
  const {p,keys,act,place,update,cam,travel}=qa;
  travel(0);
  const a=116*Math.PI/180,c=Math.cos(a),s=Math.sin(a),turn=Math.PI/2;
  const u=()=>-(p.x+13.5)*s+(p.z-23.3)*c,v=()=>(p.x+13.5)*c+(p.z-23.3)*s;
  function require(ok,tag){
    if(!ok)throw Error(tag+' at '+[u(),v(),p.footY,p.lift].join(', '));
  }
  function start(x,y,heading=0){
    place(-13.5+y*c-x*s,23.3+y*s+x*c,a+heading);update(0);
  }
  function go(n,mode='run',fps=60){
    if(mode!=='stop')keys.add('KeyW');
    if(mode==='walk')keys.add('ShiftLeft');
    for(let i=0;i<n;i++)update(1/fps);
    keys.clear();
  }
  start(7.94,-4.5);go(107);require(p.footY>3.59&&v()>6,'landing');
  go(67);require(v()>12.45&&p.footY<1.2,'alley');
  cam.yaw+=Math.PI;go(166);require(v()<-3,'return flight');
  start(7.94,-4.5);go(44);cam.yaw-=turn;go(78);
  const deck=p.footY;
  require(Math.abs(u())<.2&&deck>2.8&&!p.lift,'bridge crown');
  go(85);require(u()<-8.45&&p.footY<.6,'west steps');
  cam.yaw+=Math.PI;go(164);require(u()>8&&p.footY>1,'east steps');
  start(8.36,0,-turn);go(82);cam.yaw+=turn;go(32);require(v()<.9,'parapet');
  start(0,-3);go(30);act('jump');go(20,'stop');
  require(p.footY<.99&&p.lift>.1,'headroom');go(48,'stop');go(38);
  require(v()>3.7&&p.footY<.9,'under the bridge');
  start(-1,-4);go(12);act('jump');go(55);require(v()<-1.35,'wall crossing');
  const peaks=[];
  for(const fps of [15,24,30,60,120]){
    start(2,-6.5);const floor=p.footY;act('jump');
    let peak=0;
    for(let i=0;i<fps;i++){
      if(i===Math.floor(fps*.36))act('jump');
      go(1,'stop',fps);peak=Math.max(peak,p.footY-floor);
    }
    require(peak>.85&&peak<.90&&p.footY===floor&&!p.lift,'ballistics '+fps);
    peaks.push(+peak.toFixed(3));
  }
  for(const [x,y,n,height] of [[-8,-7.91,40,1.14],[5,-9.12,43,.927]]){
    start(x,y);act('jump');go(n);go(15,'stop');
    require(Math.abs(p.footY-height)<.01&&!p.lift,'stay on top');
    go(15,'walk');require(p.lift>.2,'fall from the edge');
    go(43,'walk');require(!p.lift&&p.footY<.55&&p.speed>0,'walk after landing');
  }
  return {deck,peaks};
});
if(errors.length)throw Error(errors.join(', '));
return result;
}
