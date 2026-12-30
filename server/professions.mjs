// All transfers and state transitions run in the same revision as the village wallet.
import {VillageRules as R} from './village_rules.mjs';
import {patrolCounts} from './chase.mjs';
import draw from '../js/village/patrol_draw.js';

export function payShift(user,role,amount){
  const w=user.work;
  if(!w||w.role!==role)return;
  const job=w.record[role]??={count:0,total:0};
  job.count++;job.total+=amount;
}
const worker=u=>u?.work;
const driver=p=>p&&p.car>=0&&!p.away&&!p.inside&&!p.riding;
const rider=(w,p)=>w?.trip%2&&p.car===w.driver?Math.floor(w.trip/2)+1:0;
const parked=p=>driver(p)&&Math.abs(p.speed||0)<1.2;
const gap=(p,t)=>p&&t&&!p.away&&!t.away&&!p.inside&&!t.inside?Math.hypot(p.x-t.x,p.z-t.z):Infinity;
const duty=(v,u)=>v&&worker(u)?.seat===v.seat&&!v.pose.away?u.work.role:'';
// Pick once per event in the shared revision. Both clients read the same
// cue, including on reconnect. Each officer keeps an independent history.
function label(record,key){
  const decks=record.patrolDecks??={};
  const index=draw(decks[key]??={},patrolCounts[key]);
  return key+(index||'');
}

export function professions({doc,players,user,id,pose,q,now,check,nonce,name,visible,who,target,to,other,distance,reward,spend}){
  const {users}=doc,active=q.action==='rp',cmd=q.cmd;
  const state=u=>u.work??={record:{},bag:[],stalls:{}};
  const w=state(user),role=duty(players.get(id),user);
  const own=r=>check(role===r,409,'shift');
  const at=(spot,radius=34)=>check(distance(pose,R.places[spot])<radius&&!pose.riding&&Math.abs(pose.speed||0)<2,409,'far');
  const credit=(n,r=role)=>{reward(id,n);payShift(user,r,n)};
  const room=()=>check(w.bag.length<12,409,'full');
  const give=(kind,design)=>{
    room();
    doc.piece=(doc.piece||0)+1;
    w.bag.push({ref:nonce(),kind,no:doc.piece,design});
  };
  const involved=o=>o.a===id||o.b===id;
  const person=uid=>({pid:who(uid),name:name(uid)});
  const pair=o=>visible(o.a)&&visible(o.b);
  let dirty=false;
  const jobs=doc.jobs??=[];
  const finish=(o,result)=>{
    o.done=result;o.until=now+12000;dirty=true;
    if(result==='caught'){
      const cop=users[o.a],c=state(cop);
      o.cue=label(c,'catch');
      reward(o.a,360);payShift(cop,'patrol',360);
    }
  };
  for(const o of jobs){
    if(o.done||!involved(o))continue;
    const a=players.get(o.a),b=players.get(o.b),p=a?.pose,t=b?.pose;
    if(!pair(o)||a.seat!==o.from||b.seat!==o.to||duty(a,users[o.a])!==(o.kind==='stop'?'patrol':'mechanic')){
      finish(o,'cancel');continue;
    }
    if(!o.go)continue;
    if(!driver(p)||p.car!==7||!driver(t)||t.car!==o.car){finish(o,'cancel');continue}
    if(now<o.go)continue;
    if(now>=o.until){finish(o,now-o.until<12000?'escaped':'cancel');continue}
    // Three seconds of contiguous, slow, close contact. A gap in updates
    // must not count as a successful arrest.
    // Require fresh updates from both drivers, even if just one polls the desk.
    const close=now-a.seen<3000&&now-b.seen<3000&&gap(p,t)<8&&parked(t)&&Math.abs(p.speed||0)<4;
    // Choose once per interval on the server, including the event type.
    // A late client must hear the same line, not draw a different random variant.
    if(!close&&now-o.go>=7500&&now>=(o.nextCall||0)&&gap(p,t)<48&&Math.abs(t.speed)>2){
      const record=state(users[o.a]),speed=Math.abs(t.speed);
      const primary=speed<3?'slow':speed>11?'run':'drive';
      const topics=[primary,'car',speed>11?'drive':'first'];
      const options=topics.filter(k=>!o.voice?.startsWith(k));
      const event=!o.spoke?primary:options[Math.floor(Math.random()*options.length)];
      o.voice=label(record,event);
      o.spoke=now;o.nextCall=now+8200+Math.floor(Math.random()*3600);dirty=true;
    }
    if(close){
      if(!o.hold||now-o.sample>2300)o.hold=now;
      if(!o.sample||now-o.sample>=750){o.sample=now;dirty=true}
      if(now-o.hold>=3000)finish(o,'caught');
    }else if(o.hold){delete o.hold;delete o.sample;dirty=true}
  }
  doc.jobs=jobs.filter(o=>o.until>now);
  const busy=uid=>doc.jobs.some(o=>!o.done&&(o.a===uid||o.b===uid));
  if(active){
    check(!pose.away,409,'far');
    const k=q.index;
    if(cmd==='shift'){
      check(q.role===''||typeof q.role==='string'&&Object.hasOwn(R.roles,q.role));
      check(!busy(id),409,'pending');
      w.role=q.role;w.seat=q.seat;
    }else if(cmd==='post'||cmd==='fare'){
      const patrol=cmd==='post';
      own(patrol?'patrol':'taxi');
      check(parked(pose)&&(!patrol||pose.car===7)&&!busy(id),409,'car');
      const n=patrol?w.post||0:w.trip||0;
      const place=patrol?R.patrol[n]:R.fares[Math.floor(n/2)][n%2];
      at(place);
      check(!w.next||now>=w.next,409,'early');
      if(patrol){w.post=(n+1)%R.patrol.length;credit(145)}
      else{
        if(n%2){check(pose.car===w.driver,409,'car');credit(260)}
        else w.driver=pose.car;
        w.trip=(n+1)%(2*R.fares.length);
      }
      w.next=now+9000;
    }else if(cmd==='drop'){
      own('taxi');check(w.trip%2,409,'expired');
      w.trip--;delete w.driver;
    }else if(cmd==='offer'){
      check(typeof q.kind==='string'&&Object.hasOwn(R.jobs,q.kind));
      const stop=q.kind==='stop';
      own(stop?'patrol':'mechanic');
      const t=target?.pose;
      check(target&&gap(pose,t)<(stop?30:12),409,'far');
      check(stop?driver(pose)&&pose.car===7&&driver(t):parked(t)&&!pose.riding&&Math.abs(pose.speed||0)<1.2,409,'car');
      check(!busy(id)&&!busy(to),409,'pending');
      check(!(w.sent>now||other.work?.answered>now),409,'early');
      w.sent=now+10000;
      let cue;
      if(stop)cue=label(w,'post');
      doc.jobs.push({ref:nonce(),kind:q.kind,a:id,b:to,from:q.seat,to:target.seat,car:t.car,at:now,until:now+35000,cue});
    }else if(['accept','chase','cancel'].includes(cmd)){
      const o=doc.jobs.find(v=>v.ref===q.ref&&involved(v)&&!v.done&&pair(v));
      check(o&&(o.b===id||cmd==='cancel'),409,'expired');
      const cop=players.get(o.a).pose,owner=users[o.a];
      if(cmd==='cancel'){
        if(o.b===id)w.answered=now+30000;
        finish(o,'cancel');
      }else{
        check(!o.go&&driver(pose)&&pose.car===o.car,409,'car');
        if(o.kind==='stop'){
          check(driver(cop)&&cop.car===7&&gap(cop,pose)<42,409,'far');
          if(cmd==='chase'){o.go=now+4000;o.until=o.go+60000}
          else{check(parked(pose)&&gap(cop,pose)<12,409,'far');finish(o,'checked');w.answered=now+20000}
        }else{
          check(cmd==='accept'&&parked(pose)&&gap(cop,pose)<12&&Math.abs(cop.speed||0)<1.2,409,'far');
          const cost=R.jobs[o.kind][1];
          spend(user,cost);reward(o.a,cost);payShift(owner,'mechanic',cost);
          w.receipt={ref:o.ref,seat:q.seat,kind:o.kind,car:o.car,at:now};
          finish(o,'served');
        }
      }
    }else if(cmd==='forge'){
      own('silver');at(6);room();
      check([2,3,4].includes(k)&&[0,1,2].includes(q.design)&&q.pattern===R.patterns[q.design][1].join(''));
      check(!(w.forge>now),409,'early');
      spend(user,120);give(k,q.design);w.forge=now+25000;
    }else if(['plant','water','pick','feed','milk'].includes(cmd)){
      own('farm');check(!pose.riding&&pose.car<0&&distance(pose,R.pasture)<9,409,'far');
      if(cmd==='plant'){
        check(!w.tree,409,'early');spend(user,45);w.tree={at:now};
      }else if(cmd==='water'){
        check(w.tree&&!w.tree.ready,409,'early');w.tree.ready=now+45000;
      }else if(cmd==='pick'){
        check(w.tree?.ready<=now,409,'early');give(0);delete w.tree;
      }else if(cmd==='feed'){
        check(!w.cow,409,'early');spend(user,60);w.cow=now+60000;
      }else{
        check(w.cow<=now&&w.cow,409,'early');give(1);delete w.cow;
      }
    }else if(cmd==='list'||cmd==='market'||cmd==='keep'){
      const item=w.bag.find(v=>v.ref===q.ref);
      check(item,409,'expired');
      if(cmd==='list'){
        check(Number.isSafeInteger(q.price)&&q.price>0&&q.price<=25000&&!item.price);
        item.price=q.price;item.listing=nonce();
      }else if(cmd==='keep'){delete item.price;delete item.listing}
      else{
        at(0,40);
        check(!item.price,409,'expired');
        w.bag.splice(w.bag.indexOf(item),1);
        credit(R.goods[item.kind][1],item.kind<2?'farm':'silver');
      }
    }else if(cmd==='buy'){
      const item=other?.work?.bag.find(v=>v.listing===q.ref&&v.price);
      check(item&&gap(pose,target.pose)<12,409,'far');room();
      spend(user,item.price);reward(to,item.price);payShift(other,item.kind<2?'farm':'silver',item.price);
      other.work.bag.splice(other.work.bag.indexOf(item),1);
      delete item.price;delete item.listing;w.bag.push(item);
    }else if(['serve','stock','upgrade'].includes(cmd)){
      own('business');
      check(R.businesses.includes(k)&&user.house.includes(k),409,'shift');
      at(R.addresses[k]);
      const shop=w.stalls[k]??={level:1,stock:0};
      if(cmd==='upgrade'){
        check(shop.level<3);spend(user,900*shop.level);shop.level++;
      }else if(cmd==='stock'){
        check(shop.stock<6,409,'full');
        if(q.ref){
          const i=w.bag.findIndex(v=>v.ref===q.ref&&!v.price&&v.kind<2);
          check(i>=0,409,'expired');w.bag.splice(i,1);
        }else spend(user,260);
        shop.stock++;
      }else{
        check(shop.stock&&!(shop.next>now),409,'early');
        shop.next=now+50000;shop.stock--;credit(340+shop.level*55);
      }
    }else check(false);
  }
  const peers=[],listings=[];
  let crop=0,herd=role==='farm'&&distance(pose,R.pasture)<69;
  const activity=u=>{
    if(u?.tree)crop=Math.max(crop,u.tree.ready<=now?3:u.tree.ready?2:1);
    if(u?.cow)herd=true;
  };
  activity(w);
  for(const [uid,v] of players){
    if(uid===id||!visible(uid)||v.pose.away)continue;
    const u=users[uid],r=duty(v,u),m=Math.ceil(gap(pose,v.pose));
    activity(u?.work);
    if(r==='farm'&&distance(v.pose,R.pasture)<69)herd=true;
    const goods=u?.work?.bag.filter(i=>i.price)||[];
    if(m>32&&!r&&!goods.length)continue;
    const pub=person(uid);
    peers.push({...pub,role:r,rider:r==='taxi'?rider(u.work,v.pose):0,meters:Number.isFinite(m)?m:null,car:driver(v.pose)?v.pose.car:-1,parked:parked(v.pose)});
    for(const g of goods)listings.push({...pub,no:g.no,kind:g.kind,design:g.design,price:g.price,listing:g.listing,near:m<12});
  }
  const contacts=doc.jobs.filter(o=>involved(o)&&pair(o)).map(o=>({
    ...person(o.a===id?o.b:o.a),incoming:o.b===id,kind:o.kind,ref:o.ref,at:o.at,go:o.go,until:o.until,hold:o.hold,done:o.done,car:o.car,cue:o.cue,voice:!o.done&&now-o.spoke<3200?o.voice:undefined
  }));
  const {record,bag,stalls,tree,cow,post,trip,forge,receipt}=w;
  const rp={role:duty(players.get(id),user),rider:rider(w,pose),driver:w.driver,next:w.next,crop,herd,record,bag,stalls,tree,cow,post,trip,forge,contacts,
    receipt:receipt?.seat===q.seat&&now-receipt.at<120000?receipt:undefined,
    peers:peers.sort((a,b)=>(a.meters??Infinity)-(b.meters??Infinity)).slice(0,64),listings:listings.slice(0,60)};
  return {rp,dirty};
}
