import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import vm from 'node:vm';
const src=readFileSync('js/village/trip.js','utf8'),game={};
for(const n of ['footing','pedestrian_impact','drive_motion'])
  vm.compileFunction(readFileSync('js/village/'+n+'.js','utf8'),['window'])(game);
const {garage}=JSON.parse(gunzipSync(readFileSync('site/highland/atlas.kz')));
const world={ground:()=>0,walkFloor:()=>0,walkCeiling:()=>Infinity,footPass:()=>true,pass:()=>true,
  ready:()=>true,atlas:{routes:[],garage}};
// Two unmodified network clients on a deterministic clock. Delay both the
// upload and the reply, independently, in opposite phases of the same trace.
async function run(type,jitters,fps,slowSync=false){
  let now=0,seq=0;const room='r'.repeat(24),jobs=new Map(),users=new Map();
  const post=(fn,ms=0)=>{jobs.set(++seq,{at:now+Math.max(0,ms),fn});return seq};
  const step=async ms=>{
    const end=now+ms;
    for(let i=0;i<100;i++){
      let sel;
      for(const [k,j] of jobs)if(j.at<=end&&(!sel||j.at<sel.at))sel={k,...j};if(!sel)break;
      now=sel.at;jobs.delete(sel.k);sel.fn();await Promise.resolve();await Promise.resolve();await Promise.resolve();
    }now=end;
  };
  const create=(letter,x,car)=>{
    const pid=letter.repeat(24),win={addEventListener(){}},player={x,z:0,a:0,look:0,paint:0,inside:0,car,hero:1,action:'',speed:0};
    let index=letter==='a'?0:2;
    const env={window:win,document:{hidden:false,addEventListener(){}},navigator:{onLine:true},localStorage:{setItem(){},removeItem(){},getItem(){}},performance:{now:()=>now},Date:{now:()=>100000+now},setTimeout:post,clearTimeout:k=>jobs.delete(k),console,AbortController};
    vm.runInNewContext(src,env);
    const trip=win.KubachiTrip({ready:true,profile:letter,api(op,args){
      const lag=slowSync&&op==='tripSync'&&now>4100&&now<11400?1980:jitters[index++%jitters.length],packet=JSON.parse(JSON.stringify(args.pose||{}));
      return new Promise(resolve=>{post(()=>{
        const at=100000+now;
        if(op==='tripPulse'){
          const poses=[...users.values()].filter(u=>u.pid!==pid&&!u.ride);
          if(!packet.ride)users.set(pid,{...packet,at,name:letter,pid});
          post(()=>resolve(JSON.parse(JSON.stringify({now:at,poses}))),lag*.54);return;
        }
        if(op!=='tripLeave')users.set(pid,{...packet,at,name:letter,pid});
        const r={room,invite:room,me:pid,now:at,mine:letter==='a',peers:[...users.values()].filter(u=>u.pid!==pid),started:100000,stage:0,cargo:0};
        post(()=>resolve(JSON.parse(JSON.stringify(r))),lag*.54)
      },lag*.46)})
    }},player,()=>{},()=>{});
    return {trip,player};
  }

  const dt=1/fps,car=type==='cars'||type==='bumper'||type==='ride',start=type==='bumper'?7:car?12:4;
  const a=create('a',-start,car?0:-1),b=create('b',start,type==='cars'?0:-1);
  const players=[a,b];
  for(const [i,o] of players.entries()){
    const p=o.player;p.a=i*Math.PI;
    o.space=game.KubachiPersonalSpace(world,p);o.walk=game.KubachiWalk(world,p,o.space);
    o.peds=game.KubachiPedestrians(world);
    o.motion=game.KubachiDriveMotion(world,p,()=>o.crash=true);
    if(p.car>=0)o.motion.reset();
  }
  a.trip.enter();await step(490);b.trip.enter(room);await step(900);
  if(type==='ride'||type==='walk'){
    const drive=type==='ride',v=drive?11:4;
    a.player.car=drive?2:-1;
    b.player.ride=drive?'a'.repeat(24):'';
    let lastX,stall=0,longest=0,lag=0,seen=0,back=0;
    for(let i=0;i<fps*14;i++){
      a.player.x=v*i/fps;a.player.speed=v;
      b.player.x=-a.player.x;b.player.speed=v;
      const friend=a.trip.frame(dt)[0],lead=b.trip.frame(dt)[0];
      if(i>fps*4){
        assert(lead&&!lead.stale&&friend&&!friend.stale);
        if(drive){
          assert.equal(friend.x,a.player.x);
          assert.equal(a.player.passengers?.length,1);
        }else assert(Math.abs(friend.x-b.player.x)<14);
        if(lastX!==undefined){
          if(lastX>lead.x+.01)back++;
          stall=Math.abs(lastX-lead.x)<.0005?stall+dt:0;
          longest=Math.max(longest,stall);
        }
        lastX=lead.x;lag+=Math.abs(lead.x-a.player.x);seen++;
      }
      await step(1000/fps);
    }
    assert(longest<.15,'frozen '+type+' for '+longest);
    assert(back<fps*.4,'large rollback count '+back);
    assert(lag/seen<v*.25,'lag '+lag/seen);
    console.log(type+' at '+fps+' fps, mean lag '+(lag/seen/v).toFixed(2)+' s, longest pause '+longest.toFixed(2)+' s');
    a.trip.leave();
    for(let i=0;i<fps*5;i++){await step(1000/fps);b.trip.frame(dt)}
    const stopped=b.trip.frame(dt)[0];
    assert(stopped.stale&&!stopped.run&&stopped.speed===0);
    return;
  }
  let gap=100;
  for(let i=0;i<fps*3;i++){
    for(const o of players){
      const p=o.player,peers=o.trip.frame(dt),other=peers[0];
      if(p.car>=0){
        if(i===0)p.speed=14;
        o.motion.step(dt,0,0,0,0,false,peers);
      }else{
        const ox=p.x,oz=p.z;
        p.speed=p.hit||i>fps*1.8||o===b&&type!=='both'?0:12.2;
        o.space.prepare(peers,dt);
        o.walk.step(dt,Math.cos(p.a)*p.speed,0);
        o.peds.player(p,peers.filter(u=>u.car>=0),dt,ox,oz);
        if(p.bump||other?.bump)o.bump=true;
        if(p.hit?.fall)o.down=true;
      }
      if(!i)o.trip.send();
    }
    gap=Math.min(gap,b.player.x-a.player.x);
    await step(dt*1000);
  }
  if(type==='bumper')assert(b.down,'walker missed impact');
  else if(type==='cars')assert(a.crash&&b.crash&&gap>2,'car contact '+gap);
  else assert(a.bump&&b.bump&&gap>.28,'shoulder contact '+type+' '+gap);
}
for(const fps of [15,30,60])for(const lag of [[72,95,63],[65,132,90,285,110]])
  for(const type of ['both','one','cars','bumper'])await run(type,lag,fps);
for(const fps of [15,30,60])for(const type of ['ride','walk'])await run(type,[700,810,620,935,750],fps);
// Real action requests and leaderboard writes can take multiple seconds.
for(const fps of [15,30,60])for(const type of ['ride','walk'])
  await run(type,[120,218,379,440,180,350],fps,true);
console.log('24 peer contacts · sprint, stationary friend, opposing cars, pedestrian impact');
