import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=name=>readFileSync(new URL('../js/village/'+name+'.js',import.meta.url),'utf8');
let shared='',backHandler,swipes=0,clicked=0;
const WebApp={
  platform:'android',ready(){},expand(){},isVersionAtLeast:()=>true,
  disableVerticalSwipes(){swipes++},onEvent(){},openTelegramLink(url){shared=url},
  BackButton:{onClick(fn){backHandler=fn},show(){},hide(){}}
};
function load(search,hash='',window={}){
  vm.runInNewContext(source('telegram'),{window,document:{documentElement:{style:{setProperty(){}}}},location:{search,hash},URLSearchParams});
  return window;
}
for(const param of ['dance_-5','dance_00','dance_42','dance_9<script>','dance_2.5','foo']){
  assert.equal(load('?tgWebAppStartParam='+param).KubachiTG.goal,0);
}
assert.equal(load('?tgWebAppStartParam=map').KubachiTG.openMap,true);
for(const [input,output] of [['wedding','yard'],['square','square'],['story','next'],['tower','tower'],['constructor',null],['__proto__',null],['earn_1000',null]]){
  assert.equal(load('?tgWebAppStartParam='+input).KubachiTG.chapter,output);
}
assert.equal(load('', '#tgWebAppData=start_param%3Dmap%26auth_date%3D0').KubachiTG.openMap,true);
assert.equal(load('', '',{Telegram:{WebApp:{...WebApp,initDataUnsafe:{start_param:'map'}}}}).KubachiTG.openMap,true);
swipes=0;
for(const s of ['','dance_8','home_abc','maps','map<script>']){
  assert.equal(load('?tgWebAppStartParam='+s).KubachiTG.openMap,false);
}
{
  const app={...WebApp,isOrientationLocked:true,requests:0,
    requestFullscreen(){this.requests++;this.isFullscreen=true},
    exitFullscreen(){this.isFullscreen=false},unlockOrientation(){this.isOrientationLocked=false}};
  const client=load('','',{Telegram:{WebApp:app}}).KubachiTG;
  assert.ok(client.canFull()&&client.fullscreen());assert.equal(app.isOrientationLocked,false);
  client.attach();assert.equal(app.requests,1);await client.toggleFull();
  assert.equal(client.fullscreen(),false);client.attach();assert.equal(app.requests,1);
  const older={...app,isVersionAtLeast:()=>false};
  assert.equal(load('','',{Telegram:{WebApp:older}}).KubachiTG.canFull(),false);
  assert.equal(older.requests,1);swipes=0;
}
const browser=load('?tgWebAppStartParam=dance_12');
const tg=browser.KubachiTG;
assert.equal(tg.goal,12);
tg.back(()=>clicked++);
browser.Telegram={WebApp};
tg.attach();tg.attach();
assert.equal(swipes,1);
backHandler();tg.back(null);backHandler();assert.equal(clicked,1);
tg.share(0);assert.equal(shared,'');
tg.share(15);
assert.equal(new URL(shared).searchParams.get('url'),'https://kubachi-rp.vercel.app/i/dance_15');
for(const kind of ['pal','trip','yard','home','clan']){
  const key=kind+'_aA09_-'.padEnd(25,'Z');
  assert.equal(tg.inviteLink(key),'https://kubachi-rp.vercel.app/i/'+key);
  assert.equal(load('?tgWebAppStartParam='+key).KubachiTG.param,key);
}
for(const key of ['',undefined,'../abc','test?startapp=foo','abc#def','a'.repeat(513)])
  assert.throws(()=>tg.inviteLink(key));
vm.runInNewContext(source('lezginka'),{window:browser});
const {path,pose}=browser.KubachiLezginka;
for(let i=0;i<3000;i++){
  const p=path(i/100);
  assert.ok(Math.hypot(p.x,p.z)>.9);
  assert.ok(Math.abs(Math.sin(p.ry)*p.x+Math.cos(p.ry)*p.z+Math.hypot(p.x,p.z))<1e-6);
  const joint={position:{y:0},rotation:{set(...a){assert.ok(a.every(Number.isFinite))}}};
  const rig=new Proxy({},{get:()=>joint});
  pose(rig,i/100,true);pose(rig,i/100,false);pose(rig,i/100,true,true);
}
console.log('OK · вызов, защита от неверной цели, поздний старт Telegram, возврат, танец');
