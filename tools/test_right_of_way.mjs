import {readFileSync as file} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
let contacts=0;
const game={}, {routes,garage}=JSON.parse(gunzipSync(file('site/highland/atlas.kz')));
compileFunction(file('js/village/drive_motion.js','utf8'),['window'])(game);
const {hypot,atan2}=Math;
function trial(A,B,{fps=20,pass=()=>true,seconds=10,v=5,w=5,debug=false}={}){
  const before=contacts;
  const p={car:-1,x:(A[0][0]+B[0][0])/2+20,z:(A[0][1]+B[0][1])/2+20,a:0};
  const world={atlas:{routes:[],garage},ground:()=>0,ready:()=>true,pass};
  const m=game.KubachiDriveMotion(world,p,undefined,()=>contacts++);
  function spawn(points,id,speed){
    const [[x,z],[X,Z]]=points;
    const c=m.spawn(id,x,z,atan2(Z-z,X-x),id?3:0,speed);
    c.lane={id,points,speed};c.waypoint=1;
    return c;
  }
  const a=spawn(A,0,v),b=spawn(B,1,w);
  let gap=100,rest=0;
  for(let i=0;i<fps*seconds;i++){
    m.step(1/fps);
    if(debug&&i%Math.round(fps*.5)===0)console.log(i/fps,...[a,b].map(c=>[c.x,c.z,c.a,c.speed].map(t=>t.toFixed(1)).join(',')));
    gap=Math.min(gap,hypot(a.x-b.x,a.z-b.z));
    rest=Math.max(rest,(a.speed<.18||b.speed<.18)?1:0);
  }
  return {hit:contacts>before,gap,rest,passed:a.waypoint>A.length*.6&&b.waypoint>B.length*.6};
}

let count=0;
for(const fps of [15,30,60]){
  for(let i=0;i<routes.length;i+=2){
    const r=routes[i];
    for(const s of [.25,.5,.75]){
      const j=Math.floor(r.length*s),A=r.slice(j-5,j+6);
      if(A.length<11||hypot(A[0][0]-A[10][0],A[0][1]-A[10][1])<23)continue;
      const t=trial(A,[...A].reverse(),{fps,seconds:13,v:3.8+i%5*.57,w:3.8+(i+1)%5*.57});
      assert(!t.hit&&t.passed,JSON.stringify({i,s,fps,t}));count++;
    }
  }
  const line=(x,z,dx,dz)=>Array.from({length:17},(_,i)=>[x+dx*i,z+dz*i]);
  const A=line(-24,0,3,0),B=[...A].reverse();
  const narrow=trial(A,B,{fps,pass:(c,x,z)=>Math.abs(x)>8||Math.abs(z)<.16,seconds:21});
  assert(!narrow.hit&&narrow.rest&&narrow.passed,'narrow road');
  const single=trial(A,B,{fps,pass:(c,x,z)=>z>-.08,seconds:14});
  assert(!single.hit&&single.passed,'clearance on a single side');
  const crossing=trial(A,line(0,-24,0,3),{fps,seconds:14});
  assert(!crossing.hit&&crossing.passed,'intersection');
}
console.log({count,contacts});