// Deterministic clocks and transport only. Both clients execute the current game scripts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
import {RaceSpec} from '../server/race_spec.mjs';

const source=readFileSync(process.argv[2]||'js/village/trip.js','utf8');
const directSrc=readFileSync('js/village/direct.js','utf8');
const {max,round,PI}=Math;
export const links={
  uneven:[85,205,95,180,295,140,90,350,145,220,170,88],
  loss:[178,215,185,440,110,285,762,340,224,89,119,462,250],
  slow:[560,740,815,965,750,880,655,620],
  commit:[80,140,300,115,200,135,375]
};
export function network(mode,race=false,direct=false){
  const clients=[],records=new Map(),jobs=new Map(),room='r'.repeat(24);
  let now=0,start=0,serial=0;
  const wall=()=>Math.floor(1750600000000+now);
  const post=(fn,ms=0)=>{jobs.set(++serial,{fn,at:now+ms});return serial};
  async function advance(ms){
    const end=now+ms;
    while(true){
      let job;
      for(const [id,j] of jobs)if(j.at<=end&&(!job||j.at<job.at))job={id,...j};
      if(!job)break;
      now=job.at;jobs.delete(job.id);job.fn();
      await Promise.resolve();await Promise.resolve();await Promise.resolve();
    }
    now=end;
  }
  const outage={game:false,direct:false};
  const wire=direct?fakeRTC(post,records,mode,outage):null;
  function add(initial,cabinScene){
    const index=clients.length,pid='abcd'[index].repeat(24),skew=[-121345,1489,700,2143][index];
    const window={RaceSpec,addEventListener(){}},p={x:0,z:0,a:0,look:index,hero:index+1,car:-1,speed:0,inside:0,ride:'',action:'',...initial};
    const local=Array.isArray(mode)?mode[index]:mode;
    const trace=local==='wifi'?[44,60,45,70,35,56]:links[local];
    let n=index*4,pulses=0,syncs=0;
    const context={window,crypto:webcrypto,document:{hidden:false,addEventListener(){}},localStorage:{setItem(){},removeItem(){}},
      performance:{now:()=>now},Date:{now:()=>wall()+skew},setTimeout:post,clearTimeout:id=>jobs.delete(id)};
    if(wire){
      window.RTCPeerConnection=wire.Peer;window.crypto=webcrypto;
      vm.runInNewContext(directSrc,context);
    }
    vm.runInNewContext(source,context);
    function api(op,args){
      if(outage.game)return new Promise((_,reject)=>post(()=>reject(Error('offline')),200));
      if(op==='tripLink')return wire.api(args);
      const {pose}=args;
      const pulse=op==='tripPulse',sync=op==='tripSync',rtt=trace[n++%trace.length];
      outage.sent?.(index,op,pose);
      if(pulse&&outage.closed===index)return new Promise((_,reject)=>post(()=>reject(Error('closed')),80));
      if(sync&&outage.stopSync===index)return new Promise((_,reject)=>post(()=>reject(Error('sync timeout')),1100));
      const t=(now-start)/1000,up=round(rtt*[.45,.34,.63,.5][n%4]);
      const work=local==='commit'&&sync&&t>4.1&&t<11.4?1875:7;
      if(pulse)pulses++;else syncs++;
      return new Promise((resolve,reject)=>{
        if(local==='loss'&&t>1.4&&(pulse?pulses%8===0:sync&&syncs%13===0))return post(()=>reject(Error('offline')),rtt);
        post(()=>{
          const at=wall(),old=records.get(pid),u={...pose,pid,at};
          // Opt in to the signed seat fields returned by the real server.
          if(outage.vehicle&&u.car>=0&&!u.ride)u.vehicle=outage.vehicle;
          const rideVehicle=outage.vehicle&&u.ride?records.get(u.ride)?.vehicle:undefined;
          if(rideVehicle)u.rideVehicle=rideVehicle;
          for(const k of ['x','z','a'])u[k]=round((k==='a'?u[k]%(2*PI):u[k])*100)/100;
          if(u.velocity)u.velocity=u.velocity.map(v=>round(v*100)/100);
          // In-memory link with independent uploads/replies and ordered motion samples.
          if(!pulse)records.set(pid,{...u,latest:old?.latest});
          else if(rideVehicle&&old&&at-(old.seenAt||old.at)>=750)old.seenAt=at;
          else if(!u.ride&&old&&u.seq>max(old.seq,old.latest?.seq||0))old.latest=u;
          const peers=[];
          for(const [id,{latest,links:keys,...q}] of records)if(id!==pid&&(!pulse||!q.ride)){
            if(latest?.seq>q.seq&&q.car===latest.car&&!q.ride&&at-latest.at<2200)Object.assign(q,latest);
            if(keys&&!pulse)q.direct=Object.fromEntries(keys)[pid];
            peers.push(q);
          }
          const duel=outage.race&&sync?outage.race(u,at,args.racePath):race?{mode:'Mayak',id:1,phase:'live',members:[...records.keys()],meters:Object.fromEntries(clients.map(c=>[c.pid,c.p.m||0]))}:undefined;
          const reply=JSON.stringify({room,me:pid,now:at,...(outage.vehicle?{ride:u.ride,rideVehicle,vehicle:u.vehicle}:{}),sent:at+work,started:1,duel,[pulse?'poses':'peers']:peers});
          post(()=>resolve(JSON.parse(reply)),work+rtt-up);
        },up);
      });
    }
    const trip=window.KubachiTrip({ready:true,profile:pid,api},p,()=>{},()=>{},null,cabinScene);
    const c={p,pid,trip};clients.push(c);return c;
  }
  async function join(){
    for(const [i,c] of clients.entries()){c.trip.enter(i?room:null);await advance(1100)}
    await advance(1300);start=now;
    if(wire){
      for(const c of clients)for(const u of clients)if(c!==u)assert(c.trip.toggleDirect(u.pid));
      for(let j=0;j<86;j++){for(const c of clients)c.trip.frame(.05);await advance(50)}
      for(const c of clients)for(const u of clients)if(c!==u)assert.equal(c.trip.direct(u.pid),'live');
      start=now;
    }
  }
  return {add,advance,clients,join,outage,wall};
}

// Artificial datagram delivery for the unmodified direct.js. No actual STUN, internet or SDP exchange.
function fakeRTC(post,users,mode,outage){
  const scopes=new Map(),offers=new Map();
  let count=0;
  class Peer{
    constructor(){
      this.id=++count;scopes.set(this.id,this);this.iceGatheringState='complete';this.n=0;
    }
    createDataChannel(){
      const channel={readyState:'connecting',bufferedAmount:0,send:data=>{
        const n=this.n++;
        const rule=outage.dropMessage?.(data,this.id);
        if(typeof rule==='string')data=rule;
        if(rule===true||outage.direct||mode==='loss'&&n%10===2)return;
        const lag=outage.lag||(mode==='wifi'?[12,15,10,12]:mode==='loss'?[46,72,140,45,88,37]:[30,32,44,19,24,57,23]);
        post(()=>{if(this.other?.chan.readyState==='open')this.other.chan.onmessage?.({data})},lag[n%lag.length]);
      },close:()=>{channel.readyState='closed'}};
      this.chan=channel;return this.chan;
    }
    close(){this.closed=true;if(this.other?.chan?.readyState==='open')post(()=>this.other.chan.onclose?.(),35)}
    async createOffer(){return {type:'offer',sdp:'m=application '+this.id}}
    async createAnswer(){return {type:'answer',sdp:'m=application '+this.id}}
    async setLocalDescription(d){this.localDescription=d}
    async setRemoteDescription({type,sdp}){
      const peer=scopes.get(Number(sdp.split(' ')[1]));if(!peer||peer.closed)throw Error('No remote peer');
      this.other=peer;
      if(type==='answer')for(const c of [this,peer])post(()=>{if(!c.closed){c.chan.readyState='open';c.chan.onopen?.()}},20);
    }
  }
  function api({seat,peer,key,other,sdp}){
    return new Promise(resolve=>post(()=>{
      const allowed=Object.fromEntries(users.get(seat)?.links||[])[peer]===key&&Object.fromEntries(users.get(peer)?.links||[])[seat]===other;
      if(!allowed){resolve({allowed:false});return}
      if(sdp)offers.set(key+other,sdp);const remote=offers.get(other+key);offers.delete(other+key);
      resolve({allowed:true,sdp:remote||''});
    },41));
  }
  return {Peer,api};
}
