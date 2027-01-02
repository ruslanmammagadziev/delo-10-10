import {VillageRules as rules} from './village_rules.mjs';
import {professions,payShift} from './professions.mjs';
import {depositTaxi} from './taxi_bank.mjs';
import {publicName} from './live.mjs';

export async function commonsSchema(sql){
  await sql`CREATE TABLE IF NOT EXISTS kb_commons(
    village int PRIMARY KEY, rev bigint NOT NULL DEFAULT 0, doc jsonb NOT NULL DEFAULT '{}')`;
  await sql`INSERT INTO kb_commons(village) VALUES(1) ON CONFLICT DO NOTHING`;
}
const gestures=['hand','hug','five','photo','dance','home','ride','lift','keys','tow','taxi','radio','family'];
const idOK=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{24}$/.test(s);
const distance=(p,a)=>p?.away||p?.inside?Infinity:Math.hypot(p.x-a[0],p.z-a[1]);
const createUser=()=>({balance:12000,bouquets:2,garage:[],recent:[],wins:0,run:0,house:[],quiet:false});
const near=(a,b)=>a&&b&&!a.away&&!b.away&&a.inside===b.inside&&
  (a.inside?Math.hypot(a.ix-b.ix,a.iz-b.iz):Math.hypot(a.x-b.x,a.z-b.z))<12;

function simulate(doc,rows,id,q,now,check,nonce,blocked){
  const players=new Map(rows.map(v=>[v.uid,v])),me=players.get(id),pose=me?.pose;
  check(me&&me.seat===q.seat,409,'closed');
  const visible=uid=>players.has(uid)&&!blocked.has(uid);
  const target=rows.find(v=>v.seat===q.peer&&v.uid!==id&&visible(v.uid)),to=target?.uid;
  const name=uid=>{const v=players.get(uid);return v?publicName(v.seat,v.slot,v.first):'Житель'};
  const users=doc.users??={},user=users[id]??=createUser(),action=q.action;
  const who=u=>players.get(u)?.seat;
  const stories=doc.stories??=[],offers=doc.offers??=[],sales=doc.sales??=[],races=doc.races??=[];
  // A pending call is already a reservation. Consume it or decline it before
  // taking another passenger, including a local resident from the RP card.
  const cabs=new Set();
  for(const o of offers)if(o.kind==='taxi'&&!o.done&&now-(o.ok||o.at)<(o.ok?600000:30000)){
    cabs.add(o.a);cabs.add(o.b);
  }
  const checkCab=v=>{
    const job=users[v.uid]?.work;
    check(job?.role==='taxi'&&job.seat===v.seat&&!v.pose.away&&!v.pose.inside&&v.pose.car>=0&&!v.pose.riding,409,'cabOff');
    check(!(job.trip%2)&&!job.cab?.paid,409,'cabBusy');
  };
  // A lift is requested by the pedestrian. Only the driver can share their
  // village invitation, and only with the two live seats that met at the car.
  const atDoor=(walker,driver,model)=>{
    const a=walker?.pose,b=driver?.pose;
    return a&&b&&near(a,b)&&!a.inside&&!a.riding&&a.car<0&&!a.horse&&!a.action&&
      b.car>=0&&b.car===model&&!b.riding&&Math.abs(b.speed)<1.2&&b.lift<.26&&
      Math.hypot(a.x-b.x,a.z-b.z)<4.5&&(model!==8||users[driver.uid]?.work?.role!=='van');
  };
  const sameSeats=o=>who(o.a)===o.walker&&who(o.b)===o.driver;
  const rideOffer=o=>o.kind==='ride'||o.kind==='lift';
  const pending=o=>!o.ok&&now-o.at<(rideOffer(o)?60000:30000);
  // Losing a heartbeat must not let an unrelated visitor's write erase
  // a request. Still bind both ends to the seats originally involved.
  const current=o=>o.kind!=='lift'||((!who(o.a)||who(o.a)===o.walker)&&(!who(o.b)||who(o.b)===o.driver));
  const nowWeek=rules.week(now);
  const active=q.action!=='view',num=n=>Number.isSafeInteger(n)&&n>=1&&n<=25000;
  const story=(key,uid=id,item=0)=>{
    stories.unshift({key,uid,item,at:now,ref:nonce()});stories.length=Math.min(40,stories.length);
  };
  const entry=(i,p)=>({model:i,paint:p?.paint||0,kit:p?.kit||0,livery:p?.livery||0,serial:nonce()});
  const spend=(wallet,n)=>{check(num(n)&&wallet.balance>=n,409,'funds');wallet.balance-=n};
  const remember=(i,j)=>{
    const u=users[i]??=createUser();
    u.recent=[j,...u.recent.filter(x=>x!==j)].slice(0,30);
  };
  const reward=(uid,amount)=>{(users[uid]??=createUser()).balance+=amount};
  const visibleToMe=o=>(o.a===id||o.b===id)&&!blocked.has(o.a)&&!blocked.has(o.b);
  const party=o=>o.a===id?o.b:o.a;
  const key=q.ref,other=to?(users[to]??=createUser()):null;
  const week=doc.week===nowWeek;
  if(!week){doc.week=nowWeek;doc.top=[]}
  const top=doc.top??=[];
  const match=doc.match??={teams:{},scores:[0,0],ball:{x:0,z:0,dx:0,dz:0,at:now}};
  const ball=rules.ball(match.ball,now);
  let dirty=false;
  if(ball.goal){
    match.scores[ball.goal-1]++;match.ball=ball;dirty=true;
    if(Math.max(...match.scores)>=5){match.end=now+20000;story('football',match.last)}
  }
  if(match.end&&match.end<=now){
    match.scores=[0,0];delete match.end;match.teams={};dirty=true;
  }
  for(const uid in match.teams)if(!players.has(uid)||distance(players.get(uid).pose,rules.court())>38)delete match.teams[uid];
  const refund=r=>{
    for(const j of r.ids)reward(j,r.price);
    for(const bet of r.bets)reward(bet.id,bet.price);
    r.ended=now;r.void=true;
  };
  for(const r of races){
    if(r.ended)continue;
    if(now>r.until){refund(r);dirty=true;continue}
    if(!r.go||now<r.go)continue;
    // Process accepted positions at the server clock. A single teleport to the finish cannot win.
    for(const uid of r.ids){
      const car=players.get(uid)?.pose,last=r.track[uid];
      if(!car||car.car!==last.car||car.away||car.riding||car.inside||car.lift>2||last.out)continue;
      const moved=Math.hypot(car.x-last.x,car.z-last.z);
      const age=Math.max(0,now-last.at)/1000;
      if(moved>5+age*61){last.out=true;dirty=true;continue}
      if(moved>1){Object.assign(last,{x:car.x,z:car.z,at:now,travel:last.travel+moved});dirty=true}
      if(distance(car,rules.places[r.spot])>21||last.travel<r.length*.82||now-r.go<r.length*16)continue;
      r.winner=uid;r.ended=now;dirty=true;
      reward(uid,r.ids.length*r.price);
      const winners=r.bets.filter(v=>v.on===uid),pool=r.bets.reduce((n,v)=>n+v.price,0);
      if(!winners.length){for(const b of r.bets)reward(b.id,b.price)}
      else winners.forEach((v,i)=>reward(v.id,Math.floor(pool/winners.length)+(i<pool%winners.length?1:0)));
      const winner=users[uid];if(winner.season!==nowWeek){winner.wins=0;winner.season=nowWeek}
      winner.wins++;
      const prior=top.find(t=>t.uid===uid);
      const elapsed=now-r.go;
      if(prior){prior.n=winner.wins;prior.best=Math.min(prior.best||Infinity,elapsed)}
      else top.push({uid,n:winner.wins,best:elapsed});
      top.sort((a,b)=>b.n-a.n);top.splice(50);story('win',uid,r.spot);break;
    }
  }
  if(active){
    check(idOK(q.opId));
    if((user.receipts||[]).includes(q.opId))return {repeat:true};
    check(!user.last||now-user.last>200,429,'later');
    user.last=now;user.receipts=[q.opId,...user.receipts||[]].slice(0,32);
    if(to&&['recent','send','ask','flowers','sprint','service'].includes(action)){remember(id,to);remember(to,id)}
    if(action==='quiet'){user.quiet=!user.quiet}
    else if(action==='exhibit'){
      check(user.house.includes(6)&&distance(pose,rules.exhibition)<36,409,'far');
      doc.exhibit={uid:id,at:now};
    }else if(action==='recent'){check(target&&near(pose,target.pose),409,'far')}
    else if(action==='send'){
      check(target&&num(q.price));
      spend(user,q.price);reward(to,q.price);
      offers.push({a:id,b:to,at:now,ref:nonce(),kind:'money',value:q.price,ok:now});
    }else if(action==='flowers'){
      check(target&&user.bouquets>0,409,'funds');user.bouquets--;other.bouquets++;
      offers.push({a:id,b:to,at:now,ref:nonce(),kind:'flowers',ok:now});
    }else if(action==='ask'){
      check(target&&gestures.includes(q.kind));
      if(!['home','taxi','family','ride'].includes(q.kind))check(near(pose,target.pose),409,'far');
      if(['hand','hug','five','photo','dance'].includes(q.kind))check(pose.car<0&&target.pose.car<0&&!pose.riding&&!target.pose.riding,409,'foot');
      if(q.kind==='tow')check(target.pose.car>=0&&!target.pose.riding,409,'car');
      if(q.kind==='keys')check(!offers.some(o=>o.kind==='keys'&&o.a===id&&now-(o.ok||o.at)<(o.ok?600000:30000)),409,'pending');
      if(['ride','keys','radio','tow'].includes(q.kind))check(pose.car>=0&&!pose.riding&&Math.abs(pose.speed)<2,409,'car');
      if(['ride','home'].includes(q.kind))check(idOK(q.invite)&&me.hubKey===q.invite,409,'party');
      if(q.kind==='lift'){
        check(atDoor(me,target,q.model),409,'door');
        check(!offers.some(o=>o.kind==='lift'&&o.a===id&&pending(o)&&sameSeats(o)),409,'pending');
      }
      if(q.kind==='taxi'){
        checkCab(target);
        check(!cabs.has(id)&&!cabs.has(to),409,'cabBusy');
        check(!pose.inside&&!pose.riding&&pose.car<0&&rules.finishes.includes(q.spot)&&distance(pose,rules.places[q.spot])>75&&user.balance>=300,409,'taxi');
        cabs.add(id);cabs.add(to);
      }
      if(q.kind==='family')check(!user.family&&!other.family,409,'family');
      check(!offers.some(o=>o.a===id&&o.b===to&&pending(o)&&current(o)),409,'pending');
      offers.push({a:id,b:to,at:now,ref:nonce(),kind:q.kind,invite:['ride','home'].includes(q.kind)?q.invite:undefined,spot:q.kind==='taxi'?q.spot:undefined,model:pose.car,
        ...(q.kind==='lift'?{walker:me.seat,driver:target.seat,model:target.pose.car}:{}),
        ...(q.kind==='keys'?{paint:pose.paint,kit:pose.kit,livery:pose.livery,x:pose.x,z:pose.z,yaw:pose.a}:{})});
    }else if(['yes','no','stop'].includes(action)){
      const o=offers.find(v=>v.ref===key&&visibleToMe(v));
      check(o&&(o.b===id||action==='stop'),409,'expired');
      if(action==='yes'){
        check(pending(o)&&visible(o.a),409,'expired');
        const src=players.get(o.a).pose,owner=users[o.a];
        if(o.kind==='lift'){
          check(sameSeats(o)&&atDoor(players.get(o.a),me,o.model),409,'door');
          check(idOK(q.invite)&&me.hubKey===q.invite,409,'party');
          o.invite=q.invite;
        }
        if(!['home','taxi','family','ride'].includes(o.kind))check(near(pose,src),409,'far');
        if(o.kind==='family'){
          check(!owner.family&&!user.family,409,'family');
          user.family=o.a;owner.family=id;
        }
        if(o.kind==='taxi'){
          checkCab(me);
          check(!offers.some(v=>(v.a===o.a||v.b===id)&&v.kind==='taxi'&&v.ok&&!v.done&&now-v.ok<600000),409,'pending');
          check(idOK(q.invite)&&me.hubKey===q.invite,409,'party');o.invite=q.invite;check(pose.car>=0&&!pose.riding&&owner.balance>=300,409,'funds');o.start=[src.x,src.z]}
        if(o.kind==='keys'){
          check(src.car===o.model&&!src.riding&&Math.abs(src.speed)<1.2,409,'car');
          Object.assign(o,{x:src.x,z:src.z,yaw:src.a});
        }
        if(o.kind==='tow')check(src.car>=0&&pose.car>=0&&!pose.riding&&!src.riding,409,'car');
        if(o.kind==='radio')check(src.car>=0&&pose.riding,409,'passenger');
        if(['hand','hug','five','photo','dance'].includes(o.kind))check(pose.car<0&&src.car<0&&!pose.riding&&!src.riding,409,'foot');
        o.ok=now;
      }else{
        if(o.kind==='taxi'&&!o.done&&now-(o.ok||o.at)<(o.ok?600000:30000)){cabs.delete(o.a);cabs.delete(o.b)}
        offers.splice(offers.indexOf(o),1);
      }
    }else if(action==='skip'){
      const o=offers.find(v=>v.ref===key&&v.b===id&&v.kind==='radio'&&v.ok&&visibleToMe(v));
      check(o&&visible(o.a)&&now-o.ok<600000&&near(pose,players.get(o.a).pose)&&pose.riding&&players.get(o.a).pose.car>=0,409,'far');
      o.skip=now;
    }else if(action==='fare'){
      const o=offers.find(v=>v.ref===key&&v.b===id&&v.kind==='taxi'&&v.ok&&!v.done);
      check(o&&visible(o.a)&&now-o.ok<600000&&pose.car>=0&&players.get(o.a).pose.riding&&near(pose,players.get(o.a).pose)
        &&Math.abs(pose.speed||0)<1.2&&distance(pose,rules.places[o.spot])<30&&distance({x:o.start[0],z:o.start[1]},rules.places[o.spot])>75,409,'far');
      check(user.work?.role==='taxi'&&user.work.seat===q.seat,409,'shift');
      spend(users[o.a],300);reward(id,300);payShift(user,'taxi',300,now);o.done=true;cabs.delete(id);cabs.delete(o.a);story('taxi');
    }else if(action==='pool'||action==='take'||action==='split'){
      const mate=users[user.family];check(mate&&mate.family===id,409,'family');
      if(action==='pool'){spend(user,500);user.deposit=(user.deposit||0)+500}
      if(action==='take'){
        check((mate.deposit||0)+(user.deposit||0)>=500,409,'funds');
        const src=user.deposit?user:mate;src.deposit-=500;reward(id,500);
      }
      if(action==='split')for(const u of [user,mate]){u.balance+=u.deposit||0;delete u.deposit;delete u.family}
    }else if(action==='estate'){
      check(Number.isInteger(q.index)&&rules.costs[q.index]&&!user.house.includes(q.index));
      spend(user,rules.costs[q.index]);user.house.push(q.index);
    }else if(action==='service'){
      check(target&&[3,4,5,7].includes(q.index)&&other.house.includes(q.index)&&distance(pose,rules.places[rules.addresses[q.index]])<35,409,'far');
      spend(user,150);reward(to,150);if(q.index===5)user.bouquets+=3;
      if(q.index===3)user.bouquets++;
      if(q.index===7)user.bouquets+=2;
      if(rules.businesses.includes(q.index))payShift(other,'business',150);
      user.service={index:q.index,at:now};
    }else if(action==='stock'){
      check(Number.isInteger(q.model)&&rules.prices[q.model]&&user.garage.length<12);
      spend(user,rules.prices[q.model]);user.garage.push(entry(q.model,pose.car===q.model?pose:null));
    }else if(action==='sell'){
      const car=user.garage.find(c=>c.serial===key);
      check(car&&num(q.price)&&!sales.some(s=>s.serial===key));
      sales.push({...car,price:q.price,uid:id,bids:[],at:now});
    }else if(['unsell','buy','bid','agree'].includes(action)){
      const s=sales.find(s=>s.serial===key);check(s&&!blocked.has(s.uid),409,'expired');
      const mine=s.uid===id;
      if(action==='bid'){
        check(!mine&&num(q.price)&&q.price<s.price&&user.balance>=q.price,409,'funds');
        s.bids=[{uid:id,price:q.price},...s.bids.filter(b=>b.uid!==id)].slice(0,6);
      }else{
        check(action==='buy'?!mine:mine);
        if(action!=='unsell'){
          const bid=action==='agree'&&s.bids.find(b=>b.uid===to);
          check(action!=='agree'||bid,409,'expired');
          const buyer=bid?other:user,owner=users[s.uid];
          check(buyer.garage.length<12&&!buyer.garage.some(c=>c.serial===key));
          spend(buyer,bid?bid.price:s.price);owner.balance+=bid?bid.price:s.price;
          const car=owner.garage.find(c=>c.serial===key);check(car,409,'expired');
          owner.garage=owner.garage.filter(c=>c.serial!==key);buyer.garage.push(car);story('sale',s.uid,car.model);
        }
        sales.splice(sales.indexOf(s),1);
      }
    }else if(action==='sprint'){
      check(target&&near(pose,target.pose)&&target.pose.car>=0&&!target.pose.riding&&pose.car>=0&&!pose.riding&&Math.abs(pose.speed)<3,409,'car');
      check(rules.finishes.includes(q.spot)&&[0,500,1000,5000].includes(q.price));
      const length=distance(pose,rules.places[q.spot]);
      check(length>=95&&!races.some(r=>!r.ended&&r.ids.includes(id)),409,'pending');
      if(q.price)spend(user,q.price);
      races.push({ref:nonce(),ids:[id],invited:to,price:q.price,spot:q.spot,start:[pose.x,pose.z],length,track:{},bets:[],until:now+60000});
    }else if(['join','go','bet','cancel'].includes(action)){
      const r=races.find(r=>r.ref===key&&!r.ended&&!r.go);
      check(r&&r.until>now&&!blocked.has(r.ids[0]),409,'expired');
      if(action==='join'){
        check(!races.some(v=>!v.ended&&v.ids.includes(id))&&!r.bets.some(b=>b.id===id)&&r.ids.length<10&&pose.car>=0&&!pose.riding&&distance(pose,r.start)<20,409,'car');
        if(r.price)spend(user,r.price);r.ids.push(id);
      }else if(action==='go'){
        check(r.ids[0]===id&&r.ids.length>1,409,'pending');
        for(const rider of r.ids){
          const c=players.get(rider)?.pose;
          check(c&&c.car>=0&&!c.riding&&distance(c,r.start)<22&&Math.abs(c.speed)<3,409,'car');
          r.track[rider]={x:c.x,z:c.z,car:c.car,at:now+5000,travel:0};
        }
        r.go=now+5000;r.until=now+305000;
      }else if(action==='bet'){
        check(target&&r.ids.includes(to)&&!r.ids.includes(id)&&!r.bets.some(b=>b.id===id));
        spend(user,100);r.bets.push({on:to,id,price:100});
      }else{check(r.ids[0]===id);refund(r)}
    }else if(action==='team'){
      check(distance(pose,rules.court())<25&&pose.car<0,409,'far');
      check([0,1,2].includes(q.team));
      if(q.team)match.teams[id]=q.team;else delete match.teams[id];
    }else if(action==='kick'){
      const [x,z]=rules.pitch(pose.x,pose.z);
      check(match.teams[id]&&!match.end&&pose.car<0&&!pose.away&&!pose.inside&&Math.hypot(x-ball.x,z-ball.z)<2.8,409,'far');
      const a=pose.a-.506;
      match.ball={x:ball.x,z:ball.z,dx:Math.cos(a)*17,dz:Math.sin(a)*17,at:now};match.last=id;
    }else if(action==='rescue'){
      check(target&&near(pose,target.pose)&&target.pose.sos&&(!user.helped||now-user.helped>120000),409,'far');
      user.helped=now;story(target.pose.sos);reward(id,100);
      offers.push({a:id,b:to,kind:'rescue',ok:now,at:now,ref:nonce()});
    }else if(action!=='rp')check(false);
  }
  const work=professions({doc,cabs,players,user,id,pose,q,now,check,nonce,name,visible,who,target,to,other,distance,reward,spend});
  if(work.dirty)dirty=true;
  doc.offers=offers.filter(o=>current(o)&&(o.ok?
    now-o.ok<(['radio','keys','taxi','tow'].includes(o.kind)?600000:rideOffer(o)?45000:18000):pending(o)));
  doc.races=races.filter(r=>!r.ended||now-r.ended<30000);
  const label=uid=>({pid:visible(uid)?who(uid):undefined,name:visible(uid)?name(uid):'Житель'});
  const exhibitor=doc.exhibit?.uid;
  const exhibition=exhibitor&&visible(exhibitor)&&now-doc.exhibit.at<300000&&distance(players.get(exhibitor).pose,rules.exhibition)<85;
  const taxiHere=o=>{
    const car=players.get(o.b)?.pose;
    return car&&visible(o.b)&&!car.away&&!car.riding&&car.car>=0&&Math.abs(car.speed||0)<1.2&&near(pose,car);
  };
  const invitation=o=>{
    if(!o.ok||!o.invite)return;
    if(o.kind==='lift'){
      const driver=players.get(o.b);
      if(o.a===id&&driver?.hubKey===o.invite&&atDoor(me,driver,o.model))return o.invite;
    }else if(o.kind==='taxi'?o.a===id&&!o.done&&taxiHere(o):o.b===id)return o.invite;
  };
  const view={now,rp:work.rp,exhibit:exhibition?{...label(exhibitor),cars:users[exhibitor].garage.map(({serial,model,paint,kit,livery})=>({model,paint,kit,livery,...(sales.some(c=>c.serial===serial)?{forSale:true}:{})}))}:null,balance:user.balance,quiet:user.quiet,garage:user.garage,house:user.house,bouquets:user.bouquets,
    recent:user.recent.filter(visible).map(who),service:user.service,
    family:user.family?{...label(user.family),balance:(user.deposit||0)+(users[user.family].deposit||0)}:null,
    links:doc.offers.filter(o=>visibleToMe(o)&&(o.kind!=='lift'||sameSeats(o))).map(o=>({ref:o.ref,at:o.at,kind:o.kind,ok:o.ok,value:o.value,
      pickup:o.kind==='taxi'&&o.b===id&&visible(o.a)?[players.get(o.a).pose.x,players.get(o.a).pose.z]:undefined,
      seated:o.kind==='taxi'&&o.b===id&&visible(o.a)?!!(players.get(o.a).pose.riding&&near(pose,players.get(o.a).pose)):undefined,
      arrived:o.kind==='taxi'&&o.b===id&&o.ok&&!o.done&&distance(pose,rules.places[o.spot])<30&&Math.abs(pose.speed||0)<1.2,
      taxiMeters:o.kind==='taxi'&&o.ok&&o.a===id&&visible(o.b)&&!players.get(o.b).pose.away?
        Math.ceil(distance(pose,[players.get(o.b).pose.x,players.get(o.b).pose.z])):undefined,
      invite:invitation(o),spot:o.spot,done:o.done,skip:o.skip,model:o.model,paint:o.paint,kit:o.kit,livery:o.livery,x:o.x,z:o.z,a:o.yaw,incoming:o.b===id,...label(party(o))})),
    sales:sales.filter(s=>!blocked.has(s.uid)).slice(-80).map(({uid,bids,...s})=>({...s,...label(uid),mine:id===uid,
      bids:id===uid?bids.filter(b=>visible(b.uid)).map(b=>({...label(b.uid),price:b.price})):[]})),
    shops:rows.filter(v=>v.uid!==id&&visible(v.uid)&&users[v.uid]?.house.some(j=>j>=3&&j!==6))
      .map(v=>({...label(v.uid),items:users[v.uid].house.filter(j=>j>=3&&j!==6)})),
    stories:stories.filter(s=>s.key!=='event'&&!blocked.has(s.uid)&&!users[s.uid]?.quiet&&now-s.at<86400000).map(({uid,...s})=>({...s,...label(uid)})),
    races:doc.races.filter(r=>!blocked.has(r.ids[0])||r.ids.includes(id)).map(r=>({ref:r.ref,price:r.price,go:r.go,until:r.until,
      spot:r.spot,start:r.start,host:r.ids[0]===id,invited:r.invited===id,joined:r.ids.includes(id),out:r.track[id]?.out,
      pot:r.ids.length*r.price,bet:r.bets.some(b=>b.id===id),ended:r.ended,winner:r.winner?label(r.winner).name:null,
      entrants:r.ids.map(uid=>({...label(uid),out:r.track[uid]?.out,m:Math.floor(r.track[uid]?.travel||0)}))})),
    top:top.filter(t=>!blocked.has(t.uid)).slice(0,10).map(t=>({...label(t.uid),wins:t.n,best:t.best,mine:t.uid===id})),
    // Older open clients require this field for the entire RP response.
    // A completed slot is inert and never creates a prop or an action.
    ...(!q.noEvents?{event:{kind:1,count:3,mine:false,participants:[]}}:{}),
    football:{team:match.teams[id]||0,ball:match.ball,scores:match.scores,end:match.end,teams:Object.entries(match.teams)
      .filter(([j])=>visible(j)).map(([j,team])=>({...label(j),team}))}};
  return {view,save:active||dirty};
}

// Share one in-flight snapshot across simultaneous reads on a warm worker.
// Never retain it for the next request or reuse it for a competing write.
const pendingReads=new WeakMap();
function snapshot(sql,now){
  return sql`SELECT rev,doc,
      (SELECT jsonb_agg(z) FROM (SELECT l.uid,l.seat,l.slot,l.seen,CASE WHEN l.named THEN s.nick END AS first,
         (SELECT g.invite FROM kb_trips g WHERE g.village AND g.owner=l.uid AND g.expires>now() LIMIT 1) AS "hubKey",
         s.hub,(SELECT g.players->l.uid->>'pid' FROM kb_trips g WHERE g.room=s.hub AND g.village AND g.expires>now() LIMIT 1) AS "partyId",
         l.pose-ARRAY['district','scars','park','instrument','talk'] AS pose
         FROM kb_live l JOIN kb_social s USING(uid) WHERE l.slot IS NOT NULL AND l.seen>${now-12000}
         AND s.policy IN ('ask','open')) z) AS people,
      (SELECT jsonb_agg(jsonb_build_array(actor,subject)) FROM kb_live_blocks b
        WHERE EXISTS(SELECT 1 FROM kb_live l WHERE l.uid IN (b.actor,b.subject) AND l.slot IS NOT NULL AND l.seen>${now-12000})) AS blocks
      FROM kb_commons WHERE village=1`;
}
function readOnce(sql,now){
  if(!pendingReads.has(sql)){
    const result=snapshot(sql,now).finally(()=>pendingReads.delete(sql));
    pendingReads.set(sql,result);
  }
  return pendingReads.get(sql);
}

// One optimistic transaction per change. Failed competing writers re-read the
// listing, both balances and the driver's accepted position before retrying.
export async function commons(sql,{id},q,check,nonce){
  check(idOK(q.seat));
  const bank=q.op==='taxiPay';
  if(bank)check(q.action==='fare'||q.action==='rp'&&q.cmd==='fare'&&Number.isInteger(q.trip)&&q.trip%2===1);
  for(let n=0;n<9;n++){
    const now=Date.now();
    const read=q.action==='view'&&n===0;
    const [row]=await (read?readOnce(sql,now):snapshot(sql,now));
    const blocked=new Set();
    for(const [a,b] of row.blocks||[]){if(a===id)blocked.add(b);if(b===id)blocked.add(a)}
    const doc=read?structuredClone(row.doc):row.doc;
    const before=bank?(doc.users?.[id]?.work?.record?.taxi?.total||0):0;
    const {view,save,repeat}=simulate(doc,row.people||[],id,q,now,check,nonce,blocked);
    if(repeat){check(!bank,409,'expired');q={action:'view',seat:q.seat};continue}
    if(!save)return view;
    if(q.action==='fare'){
      // A passenger in a different nearby car is not a paying customer.
      const booking=doc.offers.find(v=>v.ref===q.ref&&v.b===id&&v.kind==='taxi');
      const [ticket]=await sql`SELECT 1 AS seated FROM kb_trips
        WHERE owner=${id} AND village AND invite=${booking.invite} AND expires>now()
        AND players->${booking.a}::text->>'ride'=players->owner->>'pid'`;
      check(ticket?.seated,409,'passenger');
    }
    if(bank){
      const amount=doc.users[id].work.record.taxi.total-before;
      const payment=await depositTaxi(sql,id,q,check,nonce,doc,row.rev,amount);
      if(payment)return {...payment,view:{...view,balance:doc.users[id].balance}};
      continue;
    }
    const result=await sql`UPDATE kb_commons SET doc=${JSON.stringify(doc)}::jsonb,rev=rev+1
      WHERE village=1 AND rev=${row.rev} AND EXISTS(SELECT 1 FROM kb_live WHERE uid=${id} AND seat=${q.seat} AND slot IS NOT NULL)
      RETURNING rev`;
    if(result.length)return view;
  }
  check(false,409,'retry');
}
