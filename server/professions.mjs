// All transfers and state transitions run in the same revision as the village wallet.
import {VillageRules as R} from './village_rules.mjs';
import {patrolCounts} from './chase.mjs';
import draw from '../js/village/patrol_draw.js';

export function payShift(user,role,amount,now=Date.now()){
  const w=user.work;
  if(!w||w.role!==role)return;
  const job=w.record[role]??={count:0,total:0};
  const previousTotal=job.total;
  const before=R.career(role,job);
  job.rep=Math.min(100,before.rep+4);
  if(before.next&&job.rep>=before.next)job.promoted=now;
  job.count++;job.total+=amount;
  // A single payroll entry per four completed jobs, inside the same CAS as the fee.
  if(job.count%4===0){
    const {salary}=R.career(role,job);
    job.pay={amount:salary,at:now};job.total+=salary;user.balance+=salary;
  }
  // The fare, fourth-job bonus and receipt commit in the same wallet revision.
  if(role==='taxi'&&w.cab){
    const cab=w.cab;
    delete cab.deposited;
    cab.paid=job.total-previousTotal;cab.fare=amount;
    cab.total+=cab.paid;cab.rides++;cab.at=now;
    if(cab.last){cab.closed=true;w.role=''}
  }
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

export function professions({doc,cabs,players,user,id,pose,q,now,check,nonce,name,visible,who,target,to,other,distance,reward,spend}){
  const {users}=doc,active=q.action==='rp',cmd=q.cmd;
  const state=u=>u.work??={record:{},bag:[],stalls:{}};
  const w=state(user),role=duty(players.get(id),user);
  const round=Math.floor(now/600000),score=v=>v?.round===round?v.score:0;
  let rideInvite;
  const vanOpen=(v,p)=>!!v?.door&&parked(p)&&Math.abs(p.speed||0)<.35&&p.car===8;
  const own=r=>check(role===r,409,'shift');
  const at=(spot,radius=34)=>check(distance(pose,R.places[spot])<radius&&!pose.riding&&Math.abs(pose.speed||0)<2,409,'far');
  const credit=(n,r=role)=>{reward(id,n);payShift(user,r,n,now)};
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
  // Cancellation or timeout of a live booking must not end the next ride.
  if(w.cab?.last&&!w.cab.closed&&!(w.trip%2)&&!cabs.has(id)){w.cab.last=false;dirty=true}
  const jobs=doc.jobs??=[];
  const running=uid=>{
    const v=players.get(uid),job=users[uid]?.work;
    return v&&job?.seat===v.seat&&job.run?.until>now?job.run:null;
  };
  function endRun(u,result){
    const job=state(u);
    if(!job.run)return;
    if(result!=='delivered'){
      const record=job.record[job.role]??={count:0,total:0};
      record.rep=Math.max(0,R.career(job.role,record).rep-2);
    }
    job.outcome={at:now,result};delete job.run;dirty=true;
  }
  const finish=(o,result)=>{
    o.done=result;o.until=now+12000;dirty=true;
    if(result==='caught'){
      if(o.raid)endRun(users[o.b],'caught');
      const cop=users[o.a],c=state(cop);
      o.cue=label(c,'catch');
      reward(o.a,360);payShift(cop,'patrol',360);
    }
  };
  const underHood=(p,t)=>p?.car===-1&&!p.riding&&!p.away&&!p.inside&&Math.abs(p.speed||0)<.65&&
    parked(t)&&distance(p,R.hood(t,p))<.94;
  if(w.run&&(w.seat!==q.seat||w.run.until<=now||!driver(pose)||pose.car!==w.run.car))
    endRun(user,w.run.until<=now?'timeout':'lost');
  for(const o of jobs){
    if(o.done||!involved(o))continue;
    const a=players.get(o.a),b=players.get(o.b),p=a?.pose,t=b?.pose;
    if(!pair(o)||a.seat!==o.from||b.seat!==o.to||duty(a,users[o.a])!==(o.kind==='stop'?'patrol':'mechanic')){
      finish(o,'cancel');continue;
    }
    if(o.kind==='repair'&&o.phase){
      if(now>=o.until||!parked(t)||t.car!==o.car||gap(t,o.start)>2){finish(o,'cancel');continue}
      if(o.phase!=='working')continue;
      if(!underHood(p,t)||now-a.seen>3000||now-b.seen>3000||now-o.sample>2400){
        o.phase='arrive';delete o.hold;dirty=true;continue;
      }
      if(now-o.sample>=700){o.sample=now;dirty=true}
      if(now-o.hold>=R.repairMs){
        const customer=users[o.b],cost=R.jobs.repair[1];
        if(customer.balance<cost){finish(o,'cancel');continue}
        spend(customer,cost);reward(o.a,cost);payShift(users[o.a],'mechanic',cost,now);
        state(customer).receipt={ref:o.ref,seat:o.to,kind:o.kind,car:o.car,at:now};
        finish(o,'served');
      }
      continue;
    }
    if(o.raid&&(!running(o.b)||running(o.b).ref!==o.raid)){finish(o,'cancel');continue}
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
      check(!busy(id)&&!w.run,409,'pending');
      if(role==='taxi'&&q.role!==role)check(!cabs.has(id)&&!(w.trip%2),409,'cabBusy');
      if(q.role!=='taxi')delete w.cab;
      else if(q.cashier===true&&(w.role!=='taxi'||!w.cab)){
        w.cab={total:0,rides:0};
      }
      if(q.role!=='van'||role!=='van')delete w.van;
      w.role=q.role;w.seat=q.seat;delete w.badge;delete w.radio;
    }else if(cmd==='vanRide'){
      const v=other?.work?.van;
      check(target&&duty(target,other)==='van'&&vanOpen(v,target.pose)&&
        !pose.riding&&pose.car<0&&gap(pose,target.pose)<4,409,'far');
      check(v.public&&target.hubKey===v.public,409,'party');
      rideInvite=v.public;
    }else if(cmd==='vanDoor'||cmd==='vanPay'||cmd==='vanPublic'){
      own('van');
      const v=w.van??={stop:0},atStop=i=>distance(pose,R.vanStops[i])<7;
      if(cmd==='vanPublic'){
        check(parked(pose)&&Math.abs(pose.speed||0)<.35&&pose.car===8,409,'car');
        if(q.invite){check(players.get(id).hubKey===q.invite,409,'party');v.public=q.invite}
        else delete v.public;
      }else if(cmd==='vanDoor'&&q.open===false){
        delete v.door;
      }else{
        check(parked(pose)&&Math.abs(pose.speed||0)<.35&&pose.car===8,409,'car');
        const i=v.stop,stop=R.vanStops[i],seats=stop[5],price=seats*R.vanFare;
        const queue=doc.vanQueue??={};
        if(cmd==='vanPay'){
          check(v.door&&!v.paid&&atStop(i),409,'far');
          check(k===stop[6]-price,409,'change');
          check(!(queue[i]>now),409,'vanTaken');
          queue[i]=now+20000;
          v.paid=now;
        }else{
          check(q.open===true);
          v.door=now;
          const destination=(i+1)%R.vanStops.length;
          if(v.paid&&atStop(destination)&&now>=v.paid+4500){
            v.score=score(v)+seats;v.round=round;
            v.stop=destination;v.last=now;delete v.paid;
            credit(price);
          }
        }
      }
    }else if(cmd==='badge'||cmd==='radio'){
      own('patrol');
      if(cmd==='badge')w.badge=now+10000;
      else{
        check(Number.isInteger(k)&&k>=0&&k<R.signals.length);
        check(!w.radio||now-w.radio.at>=5000,409,'early');
        w.radio={at:now,index:k,x:pose.x,z:pose.z};
      }
    }else if(cmd==='run'){
      const route=R.runs[role];
      check(route&&!busy(id)&&!w.run,409,'pending');
      const n=w[role]||0,[from,spot,model]=route[n];
      check(parked(pose)&&(model==null||model===pose.car),409,'car');at(from);
      check(!(w.retry>now),409,'early');
      w.run={ref:nonce(),at:now,until:now+180000,spot,car:pose.car,fee:role==='courier'?460:650};
      w.retry=now+30000;
    }else if(cmd==='deliver'||cmd==='abandon'){
      check(w.run&&w.run.ref===q.ref,409,'expired');
      if(cmd==='deliver'){
        at(w.run.spot);check(parked(pose)&&now-w.run.at>=15000,409,'early');
        credit(w.run.fee);w[role]=((w[role]||0)+1)%R.runs[role].length;
      }
      endRun(user,cmd==='deliver'?'delivered':'lost');
      for(const job of doc.jobs)if(!job.done&&job.raid&&job.b===id)finish(job,cmd==='deliver'?'escaped':'cancel');
    }else if(cmd==='intercept'){
      own('patrol');
      const run=running(to);
      check(run&&driver(target.pose)&&target.pose.car===run.car&&driver(pose)&&pose.car===7,409,'car');
      check(!busy(id)&&!busy(to),409,'pending');
      check(gap(pose,target.pose)<45&&now-run.at>=6000,409,'far');
      doc.jobs.push({ref:nonce(),a:id,b:to,from:q.seat,to:target.seat,kind:'stop',car:run.car,
        at:now,until:run.until,go:now,raid:run.ref,cue:label(w,'run')});
    }else if(cmd==='call'){
      check(parked(pose)&&duty(target,other)==='mechanic'&&!target.pose.inside,409,'car');
      check(!busy(id)&&!busy(to)&&!w.run,409,'pending');
      check(!(w.sent>now||other.work.answered>now),409,'early');
      check(user.balance>=R.jobs.repair[1],409,'funds');
      w.sent=now+15000;
      doc.jobs.push({ref:nonce(),a:to,b:id,from:target.seat,to:q.seat,kind:'repair',car:pose.car,
        at:now,phase:'call',start:{x:pose.x,z:pose.z},until:now+35000});
    }else if(cmd==='respond'||cmd==='begin'){
      own('mechanic');
      const o=doc.jobs.find(j=>j.ref===q.ref&&j.a===id&&j.kind==='repair'&&!j.done);
      check(o&&o.phase===(cmd==='respond'?'call':'arrive'),409,'expired');
      if(cmd==='respond'){o.phase='arrive';o.until=now+240000}
      else{
        check(underHood(pose,players.get(o.b).pose)&&now-players.get(o.b).seen<3000,409,'hood');
        o.phase='working';o.hold=o.sample=now;
      }
    }else if(cmd==='nextFare'||cmd==='lastFare'){
      own('taxi');
      check(w.cab&&!w.cab.closed,409,'shift');
      if(cmd==='nextFare'){
        check(w.cab.paid&&q.at===w.cab.at,409,'expired');
        delete w.cab.deposited;delete w.cab.paid;delete w.cab.fare;delete w.cab.at;
      }else{
        check(!w.cab.paid&&(w.trip%2||cabs.has(id))&&!busy(id),409,'expired');
        w.cab.last=q.last===true;
      }
    }else if(cmd==='post'||cmd==='fare'){
      const patrol=cmd==='post';
      own(patrol?'patrol':'taxi');
      if(!patrol)check(!cabs.has(id)&&!w.cab?.paid,409,'cabBusy');
      check(parked(pose)&&(!patrol||pose.car===7)&&!busy(id),409,patrol?'car':'cabStop');
      const n=patrol?w.post||0:w.trip||0;
      const place=patrol?R.patrol[n]:R.fares[Math.floor(n/2)][n%2];
      at(place);
      check(!w.next||now>=w.next,409,'early');
      if(patrol){w.post=(n+1)%R.patrol.length;credit(145)}
      else{
        check(q.trip==null||q.trip===n,409,'expired');
        if(n%2){check(pose.car===w.driver,409,'cabModel');credit(260);delete w.driver}
        else w.driver=pose.car;
        w.trip=(n+1)%(2*R.fares.length);
      }
      w.next=!patrol&&n%2&&w.cab?now:now+9000;
    }else if(cmd==='drop'){
      own('taxi');check(w.trip%2,409,'expired');
      w.trip--;delete w.driver;if(w.cab)w.cab.last=false;
    }else if(cmd==='offer'){
      check(typeof q.kind==='string'&&Object.hasOwn(R.jobs,q.kind));
      const stop=q.kind==='stop';
      own(stop?'patrol':'mechanic');
      const t=target?.pose;
      check(target&&gap(pose,t)<(stop?30:12),409,'far');
      check(stop?driver(pose)&&pose.car===7&&driver(t):parked(t)&&!pose.riding&&Math.abs(pose.speed||0)<1.2,409,'car');
      check(!busy(id)&&!busy(to)&&!running(to),409,'pending');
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
        if(o.b===id||o.phase==='call')w.answered=now+30000;
        if(o.raid&&o.b===id)endRun(user,'lost');
        finish(o,'cancel');
      }else{
        check(!o.phase&&!o.go&&driver(pose)&&pose.car===o.car,409,'car');
        if(o.kind==='stop'){
          check(driver(cop)&&cop.car===7&&gap(cop,pose)<42,409,'far');
          if(cmd==='chase'){o.go=now+4000;o.until=o.go+60000}
          else{check(parked(pose)&&gap(cop,pose)<12,409,'far');finish(o,'checked');w.answered=now+20000}
        }else{
          check(cmd==='accept'&&parked(pose)&&gap(cop,pose)<12&&Math.abs(cop.speed||0)<1.2,409,'far');
          const cost=R.jobs[o.kind][1];
          if(o.kind==='repair'){
            check(user.balance>=cost,409,'funds');
            o.phase='arrive';o.start={x:pose.x,z:pose.z};o.until=now+120000;
          }else{
            spend(user,cost);reward(o.a,cost);payShift(owner,'mechanic',cost,now);
            w.receipt={ref:o.ref,seat:q.seat,kind:o.kind,car:o.car,at:now};
            finish(o,'served');
          }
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
        if(item.resold)reward(id,R.goods[item.kind][1]);else credit(R.goods[item.kind][1],item.kind<2?'farm':'silver');
      }
    }else if(cmd==='buy'){
      const item=other?.work?.bag.find(v=>v.listing===q.ref&&v.price);
      check(item&&gap(pose,target.pose)<12,409,'far');room();
      spend(user,item.price);reward(to,item.price);if(!item.resold)payShift(other,item.kind<2?'farm':'silver',item.price);
      item.resold=true;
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
  const peers=[],listings=[],alerts=[],radio=[],squad=[];
  const me=duty(players.get(id),user);
  const effects=new Map();
  for(const o of doc.jobs){
    if(o.done||o.phase!=='working'||!pair(o)||o.from!==who(o.a)||o.to!==who(o.b)||
        now-o.sample>2500||!underHood(players.get(o.a).pose,players.get(o.b).pose))continue;
    const bay=R.bay(players.get(o.b).pose,players.get(o.a).pose);
    effects.set(o.a,{wrench:bay});effects.set(o.b,{hood:bay});
  }
  const badge=(uid,job)=>job.badge>now?{until:job.badge,no:who(uid).slice(-5).toUpperCase(),
    title:R.career('patrol',job.record.patrol).title,name:name(uid)}:undefined;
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
    if(m>32&&!r&&!goods.length&&!effects.has(uid))continue;
    const pub=person(uid);
    if(me==='patrol'&&Number.isFinite(m)){
      const run=running(uid),signal=u?.work?.radio;
      if(run&&driver(v.pose)&&run.car===v.pose.car)alerts.push({...pub,role:r,meters:m,x:v.pose.x,z:v.pose.z,car:run.car,at:run.at,until:run.until,busy:busy(uid)});
      if(r==='patrol'&&pose.band&&v.pose.band&&now-v.seen<4500&&squad.length<9)
        squad.push({...pub,radioKey:v.pose.band});
      if(r==='patrol'&&signal&&now-signal.at<14000)radio.push({...pub,...signal});
    }
    const line=r==='van'?u.work.van:null;
    peers.push({...pub,...effects.get(uid),van:r==='van'?{score:score(line),door:vanOpen(line,v.pose),
      stop:line?.stop||0,paid:line?.paid,last:line?.last,public:!!line?.public&&line.public===v.hubKey}:undefined,partyId:v.hub&&v.hub===players.get(id).hub&&players.get(id).partyId?v.partyId:undefined,role:r,badge:r==='patrol'&&m<=12?badge(uid,u.work):undefined,
      occupied:r==='taxi'?cabs.has(uid)||!!(u.work.trip%2)||!!u.work.cab?.paid:r==='mechanic'?busy(uid):undefined,
      rider:r==='taxi'?rider(u.work,v.pose):0,meters:Number.isFinite(m)?m:null,car:driver(v.pose)?v.pose.car:-1,parked:parked(v.pose)});
    for(const g of goods)listings.push({...pub,no:g.no,kind:g.kind,design:g.design,price:g.price,listing:g.listing,near:m<12});
  }
  const contacts=doc.jobs.filter(o=>involved(o)&&pair(o)).map(o=>({
    ...person(o.a===id?o.b:o.a),phase:o.phase,raid:!!o.raid,
    hood:o.phase?R.hood(players.get(o.b).pose,players.get(o.a).pose):undefined,
    incoming:o.b===id,kind:o.kind,ref:o.ref,at:o.at,go:o.go,until:o.until,hold:o.hold,done:o.done,car:o.car,cue:o.cue,voice:!o.done&&now-o.spoke<3200?o.voice:undefined
  }));
  const {record,bag,stalls,tree,cow,post,trip,forge,receipt}=w;
  const rp={role:me,squad,rideInvite,vanQueue:me!=='van'&&peers.some(v=>v.van&&v.meters!=null&&v.meters<80)?doc.vanQueue:undefined,van:me==='van'?{stop:w.van?.stop||0,...w.van,public:!!w.van?.public&&w.van.public===players.get(id).hubKey,score:score(w.van),queue:doc.vanQueue||{}}:undefined,...effects.get(id),badge:me==='patrol'?badge(id,w):undefined,
    radio:radio.sort((a,b)=>b.at-a.at).slice(0,4),alerts:alerts.sort((a,b)=>a.meters-b.meters).slice(0,8),
    run:w.run,route:R.runs[me]?.[w[me]||0],retry:w.retry,outcome:now-w.outcome?.at<12000?w.outcome:undefined,
    occupied:me==='taxi'&&(cabs.has(id)||!!(w.trip%2)),rider:rider(w,pose),driver:w.driver,next:w.next,crop,herd,record,bag,stalls,tree,cow,post,trip,forge,contacts,
    cab:me==='taxi'||w.cab?.closed&&w.seat===q.seat&&now-w.cab.at<20000?w.cab:undefined,
    receipt:receipt?.seat===q.seat&&now-receipt.at<120000?receipt:undefined,
    peers:peers.sort((a,b)=>Number(!!b.partyId)-Number(!!a.partyId)||(a.meters??Infinity)-(b.meters??Infinity)).slice(0,64),listings:listings.slice(0,60)};
  return {rp,dirty};
}
