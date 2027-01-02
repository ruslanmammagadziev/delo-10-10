import {PGlite} from '@electric-sql/pglite';
import {test,before,after} from 'node:test';
import {schema,play} from '../server/kubachi.mjs';
import {VillageRules as R} from '../server/village_rules.mjs';
import assert from 'node:assert/strict';
const db=new PGlite(),clock=Date.now,seat={};
let now=clock(),seq=now-80000;
const sql=async(parts,...vals)=>(await db.query(parts.reduce((q,p,i)=>q+(i?'$'+i:'')+p,''),vals)).rows;
const api=(i,q)=>play(sql,{id:'PrivateAccountNumber'+i,name:'Test'+i},q);
const visit=async(i,car=-1,spot=0,dx=0,speed=0,riding=false,dz=0)=>{
  const [x,z]=R.places[spot];
  const r=await api(i,{op:'live',action:seat[i]?'sync':'arrive',seat:seat[i],seq:++seq,directory:true,pose:{x:x+dx,z:z+dz,a:0,car,speed,riding}});
  seat[i]=r.seat;
};
function req(i,cmd,q={},action=cmd?'rp':'view'){
  now+=260;
  return api(i,{op:'commons',seat:seat[i],action,opId:String(++seq).padStart(24,'a'),cmd,...q});
}
const reject=p=>assert.rejects(p,e=>e.status>=400&&e.status<500);
const shift=(i,role)=>req(i,'shift',{role});
before(async()=>{Date.now=()=>now;await schema(sql)});
after(async()=>{Date.now=clock;await db.close()});

test('Police check, consensual pursuit, collision range and single payout',async()=>{
  await visit(1,7);await visit(2,0,0,2);await visit(3);
  assert.equal((await shift(1,'patrol')).rp.role,'patrol');
  await reject(shift(2,'supervisor'));
  const from=(await req(1,'offer',{peer:seat[2],kind:'stop'})).rp.contacts[0];
  const {ref}=from;
  assert.equal((await req(2)).rp.contacts[0].cue,from.cue);
  assert.equal((await req(3)).rp.contacts.length,0);
  await reject(req(3,'chase',{ref}));await reject(req(1,'accept',{ref}));
  const go=(await req(2,'chase',{ref})).rp.contacts[0].go;
  await reject(shift(1,''));
  now=go;
  await visit(1,7);await visit(2,0,0,2);
  await req(1);now+=3200;
  assert(!(await req(2)).rp.contacts[0].done,'one stale sample cannot arrest');
  await visit(2,0,0,23);assert(!(await req(1)).rp.contacts[0].hold);
  await visit(2,0,0,4);await req(1);
  for(let i=0;i<4;i++){now+=700;await visit(1,7);await visit(2,0,0,4);await req(i%2+1)}
  const a=await req(1),b=await req(2);
  assert.equal(a.rp.contacts[0].done,'caught');assert.equal(a.rp.contacts[0].cue,b.rp.contacts[0].cue);
  assert.equal(a.balance,12360);assert.equal(b.balance,12000);
  await reject(req(2,'chase',{ref}));assert.equal((await req(1)).balance,a.balance);
  assert(!JSON.stringify(b.rp).includes('PrivateAccountNumber'));
  assert.equal((await req(1,'post')).balance,12505);
  await reject(req(1,'post'));
});
test('Patrol can be declined. A driver still moving after a minute escapes',async()=>{
  now+=30000;
  const stop=async()=>{
    await visit(1,7);await visit(2,1,0,3);
    return (await req(1,'offer',{peer:seat[2],kind:'stop'})).rp.contacts.at(-1).ref;
  };
  let ref=await stop();
  assert.equal((await req(2,'cancel',{ref})).rp.contacts.at(-1).done,'cancel');
  await reject(req(1,'offer',{peer:seat[2],kind:'stop'}));
  now+=31000;ref=await stop();
  assert.equal((await req(2,'accept',{ref})).rp.contacts.at(-1).done,'checked');
  now+=31000;ref=await stop();
  const chase=(await req(2,'chase',{ref})).rp.contacts.at(-1);
  now+=30000;await visit(1,7);await visit(2,1,0,3,10);
  const cue=(await req(1)).rp.contacts.at(-1).voice;
  assert.match(cue,/^drive/);assert.equal((await req(2)).rp.contacts.at(-1).voice,cue);
  now+=12500;await visit(1,7);await visit(2,1,0,4,10);
  const next=(await req(2)).rp.contacts.at(-1).voice;
  assert.match(next,/^(car|first)/);
  assert.equal((await req(1)).rp.contacts.at(-1).voice,next);
  now=chase.until;
  await visit(1,7);await visit(2,1,0,3,10);
  assert.equal((await req(2)).rp.contacts[0].done,'escaped');
});
test('Mechanic needs nearby stationary client, correct model and express acceptance',async()=>{
  await visit(1);await visit(2,2,0,3);
  await shift(1,'mechanic');
  for(const kind of ['sport','trim','repair']){
    now+=31000;
    await visit(1);await visit(2,2,0,18);
    await reject(req(1,'offer',{peer:seat[2],kind}));
    await visit(2,2,0,3);
    const a=await req(1,'offer',{peer:seat[2],kind}),ref=a.rp.contacts.at(-1).ref;
    await visit(2,3,0,3);await reject(req(2,'accept',{ref}));
    await visit(2,2,0,3);const b=await req(2),cost=R.jobs[kind][1];
    let paid=await req(2,'accept',{ref,price:1});
    if(kind==='repair'){
      assert.equal(paid.balance,b.balance);
      await reject(req(1,'begin',{ref}));
      await visit(1,-1,0,4.58,0,false,1.3);await req(1,'begin',{ref});
      for(let i=0;i<6;i++){
        now+=760;await visit(1,-1,0,4.58,0,false,1.3);await visit(2,2,0,3);
        paid=await req(2);
      }
    }
    assert.equal(paid.balance,b.balance-cost);assert.equal(paid.rp.receipt.kind,kind);
    assert.equal((await req(1)).balance,a.balance+cost);
    await reject(req(2,'accept',{ref}));
  }
});
test('Village taxi checks both endpoints and matching car',async()=>{
  await visit(4,0);await shift(4,'taxi');
  const start=await req(4,'fare');
  await reject(req(4,'fare'));now+=26000;await visit(4,1,9);
  await reject(req(4,'fare'));await visit(4,0,9);
  const paid=await req(4,'fare');
  assert.equal(paid.balance,start.balance+260);assert.equal(paid.rp.record.taxi.count,1);
});
test('A cab can take either a resident or a village call. Cancellation and expiry free the car',async()=>{
  await visit(33,1);await visit(34);await visit(35);
  const call=i=>req(i,null,{kind:'taxi',peer:seat[33],spot:4},'ask');
  const busy=async()=> (await req(35)).rp.peers.find(v=>v.pid===seat[33])?.occupied;
  await reject(call(34));await req(33,'shift',{role:'taxi',cashier:true});
  assert.equal(await busy(),false);
  const job=await req(33,'fare');assert.equal(job.rp.occupied,true);
  assert.equal(await busy(),true);await reject(call(34));await reject(shift(33,'mechanic'));
  await req(33,'drop');
  const first=await call(34);
  assert.equal(await busy(),true);await reject(call(35));await reject(shift(33,''));
  await req(33,'lastFare',{last:true});
  await req(34,null,{ref:first.links.find(o=>o.kind==='taxi').ref},'stop');
  assert.equal((await req(33)).rp.cab.last,false);
  assert.equal(await busy(),false);
  await call(35);now+=31000;await visit(33,1);await visit(35);
  assert.equal(await busy(),false);
  await shift(33,'');
});
test('Real taxi only pays for the actual host seat, never a different car or a repeated claim',async()=>{
  await visit(7,2);await visit(8);
  await req(7,'shift',{role:'taxi',cashier:true});
  const pose=extra=>({x:-8.72,z:13.44,a:0,car:-1,seq:++seq,...extra});
  const order=await req(8,null,{peer:seat[7],spot:4,kind:'taxi'},'ask');
  const ref=order.links.find(o=>o.kind==='taxi').ref;
  const host=await api(7,{op:'tripOpen',social:true,village:true,pose:pose({car:2})});
  const accepted=await req(7,null,{ref,invite:host.invite},'yes');
  assert.equal(accepted.rp.occupied,true);
  await req(7,'lastFare',{last:true});
  await reject(req(7,'fare'));await reject(shift(7,'mechanic'));
  const ticket=(await req(8)).links.find(o=>o.ref===ref);
  assert.equal(ticket.invite,host.invite);
  await visit(7,2,4);await visit(8,-1,4,0,0,true);
  await reject(req(7,null,{ref},'fare'));
  const seatB=await api(8,{op:'tripJoin',social:true,invite:ticket.invite,pose:pose()});
  const seated=await api(8,{op:'tripSync',social:true,room:host.room,seat:seatB.me,pose:pose({ride:host.me})});
  assert.equal(seated.ride,host.me);
  await visit(7,2,4,0,9);
  assert.equal(!!(await req(7)).links.find(o=>o.ref===ref).arrived,false);
  await reject(req(7,null,{ref},'fare'));
  await visit(7,2,4);
  assert.equal((await req(7)).links.find(o=>o.ref===ref).arrived,true);
  await api(7,{op:'load'});
  const {rev}=await api(7,{op:'save',rev:0,state:{silver:55,bought:[],wins:[]}});
  const payout=await req(7,null,{op:'taxiPay',rev,ref},'fare');
  const completed=payout.view;
  assert.equal(payout.delta,300);
  assert.equal((await api(7,{op:'load'})).state.silver,355);
  assert.equal((await api(7,{op:'bank'})).taxiAvailable,0);
  await reject(req(7,null,{op:'taxiPay',rev:payout.rev,ref},'fare'));
  assert.equal(completed.rp.cab.paid,300);
  assert.equal(completed.rp.role,'');
  assert.equal(completed.balance,accepted.balance);
  assert.equal(completed.rp.record.taxi.total,300);assert.equal(completed.rp.occupied,false);
  await reject(req(7,null,{ref},'fare'));
  assert.equal((await req(8)).balance,order.balance-300);
});
test('Jeweller engraves at the factory and sells a unique, price-locked piece once',async()=>{
  await visit(5);await shift(5,'silver');
  const order={index:3,design:0,pattern:'0102'};
  await reject(req(5,'forge',order));
  await visit(5,-1,6);await reject(req(5,'forge',{...order,pattern:'wrong'}));
  const item=(await req(5,'forge',order)).rp.bag[0];
  await reject(req(5,'forge',order));
  const a=await req(5,'list',{ref:item.ref,price:625});
  delete seat[3];await visit(3,-1,6);await visit(4,-1,6);
  const b=await req(3);const buy={peer:seat[5],ref:b.rp.listings[0].listing};
  assert(!JSON.stringify(b.rp).includes(item.ref));
  const results=await Promise.allSettled([req(3,'buy',buy),req(4,'buy',buy)]);
  assert.equal(results.filter(v=>v.status==='fulfilled').length,1);
  const sold=await req(5);
  assert.equal(sold.balance,a.balance+625);assert.equal(sold.rp.bag.length,0);
  const winner=results.find(v=>v.status==='fulfilled').value;
  assert.equal(winner.rp.bag[0].no,item.no);
});
test('Feed, water, harvest on the server clock, supply the hotel, sell at market',async()=>{
  await visit(6,-1,8);await shift(6,'farm');
  await req(6,'plant');await req(6,'water');await req(6,'feed');
  await reject(req(6,'milk'));await reject(req(6,'pick'));
  now+=30000;await visit(6,-1,8);now+=31000;await visit(6,-1,8);await req(6,'pick');
  const milk=await req(6,'milk');assert.equal(milk.rp.bag.length,2);
  await reject(req(6,'market',{ref:milk.rp.bag[0].ref}));
  await visit(6);await req(6,'market',{ref:milk.rp.bag[0].ref});
  await shift(6,'business');await visit(6,-1,5);
  await req(6,null,{index:7},'estate');
  const s=await req(6,'stock',{index:7,ref:milk.rp.bag[1].ref});assert.equal(s.rp.bag.length,0);
  const served=await req(6,'serve',{index:7});assert.equal(served.balance,s.balance+395);
  await reject(req(6,'serve',{index:7}));
  await req(6,'upgrade',{index:7});delete seat[5];await visit(5,-1,5);
  const guest=await req(5,null,{peer:seat[6],index:7},'service');
  assert.equal(guest.bouquets,4);
  const end=await shift(6,'');
  assert.equal(end.rp.record.farm.count,1);assert.equal(end.rp.record.business.count,2);
  assert.equal(end.rp.stalls[7].level,2);assert.equal(end.rp.role,'');
});

test('A patrol shift uses every post greeting once across shifts, shared by officer and driver',async()=>{
  const seen=new Set();
  delete seat[7];delete seat[8];
  for(let i=0;i<13;i++){
    now+=32000;await visit(7,7);await visit(8,0,0,3);
    await shift(7,'patrol');
    const {ref,cue}=(await req(7,'offer',{peer:seat[8],kind:'stop'})).rp.contacts.at(-1);
    assert.match(cue,/^post[0-9]*$/);
    assert.equal((await req(8)).rp.contacts.at(-1).cue,cue);
    assert(!seen.has(cue));seen.add(cue);
    await req(8,'cancel',{ref});await shift(7,'');
  }
});

test('Service call travels to the customer, stays at hood and cancels without a charge on departure',async()=>{
  now+=60000;
  await visit(11,1,9);await visit(12,4);await visit(13);
  await shift(11,'mechanic');
  const start=await req(12,'call',{peer:seat[11]}),ref=start.rp.contacts[0].ref;
  await reject(req(13,'respond',{ref}));
  await req(11,'respond',{ref});
  await reject(req(11,'begin',{ref}));
  await visit(11,-1,0,1.81,0,false,1.35);
  assert.ok((await req(11,'begin',{ref})).rp.wrench);
  assert.ok((await req(12)).rp.hood);
  const shown=(await req(13)).rp.peers;
  assert.ok(shown.find(v=>v.pid===seat[11])?.wrench);
  assert.ok(shown.find(v=>v.pid===seat[12])?.hood);
  now+=2700;await visit(12,4);await visit(11,-1,0,1.81,0,false,1.35);
  assert.equal((await req(11)).rp.contacts[0].phase,'arrive');
  await req(11,'begin',{ref});
  await visit(11,-1,0,-2.6);
  assert.equal((await req(12)).rp.hood,undefined);
  await visit(12,4,0,0,5);
  const done=await req(12);
  assert.equal(done.rp.contacts[0].done,'cancel');
  assert.equal(done.balance,start.balance);
  assert.equal(done.rp.receipt,undefined);
});
test('Patrol credentials stay local and dispatch stays on duty',async()=>{
  await visit(21,7);await visit(22,-1,4);await visit(23);
  await shift(21,'patrol');await shift(22,'patrol');
  await req(21,'badge');await req(21,'radio',{index:1});
  await reject(req(23,'radio',{index:2}));
  await reject(req(21,'radio',{index:2}));
  const patrol=(await req(22)).rp,visitor=(await req(23)).rp;
  assert.equal(patrol.radio[0].index,1);assert.equal(visitor.radio.length,0);
  assert.equal(patrol.peers.find(v=>v.pid===seat[21]).badge,undefined);
  assert.equal(visitor.peers.find(v=>v.pid===seat[21]).badge.title,'Стажёр');
  assert.doesNotMatch(JSON.stringify(visitor),/PrivateAccountNumber/);
});
test('Wanted courier is visible to patrol only. Intercept requires fresh contact, pays once and stops delivery',async()=>{
  now+=35000;await visit(24,7);await visit(25,2);await visit(26);
  await shift(24,'patrol');await shift(25,'courier');
  const start=await req(25,'run'),ref=start.rp.run.ref;
  assert.equal((await req(26)).rp.alerts.length,0);
  const officer=await req(24);
  assert.equal(officer.rp.alerts[0].pid,seat[25]);
  await reject(req(24,'intercept',{peer:seat[25]}));
  await reject(shift(25,''));
  now+=6100;await visit(24,7,0,4);await visit(25,2);
  await req(24,'intercept',{peer:seat[25]});
  for(let i=0;i<5;i++){now+=700;await visit(24,7,0,4);await visit(25,2);await req(24)}
  const caught=await req(25);
  assert.equal(caught.rp.outcome.result,'caught');assert.equal(caught.balance,start.balance);
  await reject(req(25,'deliver',{ref}));
  assert.equal((await req(24)).balance,officer.balance+360);
});
test('Getaway car and route, reputation, promotion and payroll survive new shifts',async()=>{
  await visit(27,1,4);await shift(27,'getaway');await reject(req(27,'run'));
  let cash;
  for(let i=0;i<4;i++){
    now+=35000;
    const [from,to,model]=R.runs.getaway[i%3];
    await visit(27,model,from);
    const started=await req(27,'run'),ref=started.rp.run.ref;cash??=started.balance;
    await reject(req(27,'deliver',{ref}));
    now+=50000;await visit(27,model,to);
    const s=await req(27,'deliver',{ref});await reject(req(27,'deliver',{ref}));
    assert.equal(s.balance,cash+(i+1)*650+(i===3?180:0));
  }
  await shift(27,'farm');const r=(await shift(27,'getaway')).rp.record.getaway;
  assert.equal(r.count,4);assert.equal(r.rep,16);assert.equal(r.pay.amount,180);
  assert.equal(R.career('getaway',r).step,1);
});

test('Long-distance patrol audio requires two opt-ins, current patrol shifts, correct channel and matching key',async()=>{
  const keys=['x'.repeat(24),'y'.repeat(24),'z'.repeat(24)];
  const sync=(i,band=keys[i-30])=>api(i,{op:'live',action:'sync',seat:seat[i],seq:++seq,directory:true,pose:{x:(i-30)*350,z:0,a:0,car:-1,band}});
  for(let i=30;i<33;i++){await visit(i);await sync(i)}
  const radio=(i,channel='patrol')=>api(30,{op:'square',action:'voice',seat:seat[30],peer:seat[i],key:keys[0],other:keys[i-30],channel});
  assert.equal((await radio(31)).allowed,false);
  await shift(30,'patrol');await shift(31,'patrol');await shift(32,'taxi');
  assert.equal((await radio(31)).allowed,true);
  assert.equal((await radio(31,'street')).allowed,false);
  assert.equal((await radio(32)).allowed,false);
  assert.equal((await req(32)).rp.squad.length,0);
  assert.equal((await req(30)).rp.squad[0].pid,seat[31]);
  assert.ok(!JSON.stringify(await sync(32)).includes(keys[1]));
  await sync(31,null);assert.equal((await radio(31)).allowed,false);
  await sync(31);await shift(31,'');assert.equal((await radio(31)).allowed,false);
});

test('Two line drivers compete for a queue, validate change and receive one fare on delivery',async()=>{
  const pullIn=(id,i,car=8,speed=0)=>visit(id,car,0,R.vanStops[i][0]-R.places[0][0],speed,false,R.vanStops[i][1]-R.places[0][1]);
  const first=51,second=52;
  await pullIn(first,0,1);await pullIn(second,0);
  const base=(await shift(first,'van')).balance;
  await shift(second,'van');
  const open=id=>req(id,'vanDoor',{open:true});
  await reject(open(first));
  await pullIn(first,0,8,2);await reject(open(first));
  await pullIn(first,0);await reject(req(first,'vanPay',{index:80}));
  await open(first);await open(second);
  await reject(req(first,'vanPay',{index:60}));
  const sale=await req(first,'vanPay',{index:80});
  assert.equal(sale.balance,base);assert.ok(sale.rp.van.paid);
  await reject(req(first,'vanPay',{index:80}));
  await reject(req(second,'vanPay',{index:80}));
  await reject(req(first,'vanPublic',{invite:'x'.repeat(24)}));
  await req(first,'vanDoor',{open:false});
  assert.equal((await open(first)).balance,base);
  await req(first,'vanDoor',{open:false});
  now+=7000;await pullIn(first,1);
  const end=await open(first);
  assert.equal(end.balance,base+120);assert.equal(end.rp.van.score,2);
  assert.equal(end.rp.van.stop,1);assert.equal(end.rp.record.van.count,1);
  assert.equal((await open(first)).balance,base+120);
  now+=21000;await pullIn(second,0);
  assert.ok((await req(second,'vanPay',{index:80})).rp.van.paid);
});

test('Taxi receipt locks the next offer, rejects a stale tap and retains payouts across a shift',async()=>{
  const i=86;
  await visit(i,1);
  const start=await req(i,'shift',{role:'taxi',cashier:true});
  let total=0;
  for(let n=0;n<4;n++){
    const [from,to]=R.fares[n];
    await visit(i,1,from);
    await req(i,'fare',{trip:2*n});
    if(n===3)await req(i,'lastFare',{last:true});
    now+=14000;
    await visit(i,0,to);
    await assert.rejects(req(i,'fare',{trip:2*n+1}),e=>e.message==='cabModel');
    await visit(i,1,to);
    const paid=await req(i,'fare',{trip:2*n+1});
    const c=paid.rp.cab,amount=n===3?260+180:260;
    total+=amount;
    assert.equal(c.paid,amount);assert.equal(c.fare,260);
    assert.equal(c.total,total);assert.equal(c.rides,n+1);
    assert.equal(paid.balance,start.balance+total);
    await reject(req(i,'fare',{trip:2*n+1}));
    if(n===3){
      assert.equal(c.closed,true);assert.equal(paid.rp.role,'');
    }else{
      await reject(req(i,'fare',{trip:2*n+2}));
      await reject(req(i,'nextFare',{at:c.at-1}));
      await req(i,'nextFare',{at:c.at});
      await reject(req(i,'fare',{trip:2*n+1}));
    }
  }
  const restart=await req(i,'shift',{role:'taxi',cashier:true});
  assert.equal(restart.rp.cab.total,0);assert.equal(restart.balance,start.balance+total);
  assert.equal((await shift(i,'')).rp.role,'');
});

test('Past fares transfer from RP once, capped by the balance and bound to this profile',async()=>{
  const i=89,ref='q'.repeat(24);
  await api(i,{op:'load'});
  const state={silver:14,wins:[],bought:[]};
  const {rev}=await api(i,{op:'save',rev:0,state});
  const claim={op:'taxiCollect',opId:ref,rev,amount:260};
  await reject(api(i,claim));
  await visit(i,0);await shift(i,'taxi');await req(i,'fare');
  now+=12000;await visit(i,0,9);await req(i,'fare');await shift(i,'');
  const bank=()=>api(i,{op:'bank'});
  assert.equal((await bank()).taxiAvailable,260);
  await reject(api(i,{...claim,amount:261}));
  await reject(api(i,{...claim,rev:0}));
  assert.equal((await bank()).rpBalance,12260);
  const claims=await Promise.allSettled([api(i,claim),api(i,{...claim,opId:'k'.repeat(24)})]);
  assert.equal(claims.filter(v=>v.status==='fulfilled').length,1);
  const {state:after,rev:r}=await api(i,{op:'load'});
  assert.equal(r,rev+1);assert.equal(after.silver,274);
  const result=await bank();
  assert.equal(result.rpBalance,12000);assert.equal(result.taxiAvailable,0);
  assert.equal(result.history.length,1);assert(result.history[0].claimed);
  await reject(api(i,{...claim,rev:r}));
  await reject(api(i,{op:'collect',ref:result.history[0].ref,rev:r}));
  const me=await api(i,{op:'residents',action:'self'});
  assert.equal(me.taxiTotal,260);assert.equal(me.rpBalance,12000);
  assert.equal(me.taxiAvailable,0);
  assert.equal((await api(1,{op:'bank'})).taxiAvailable,0);
});
test('Banked cab fares survive lost replies, stale saves, shift end and fourth-fare bonus',async()=>{
  const i=88;
  await api(i,{op:'load'});
  const initial={silver:110,bought:[],wins:[],highland:{day:4}};
  let {rev}=await api(i,{op:'save',rev:0,state:initial});
  await visit(i,1);
  const start=await req(i,'shift',{role:'taxi',cashier:true});
  let total=0;
  for(let n=0;n<4;n++){
    const [from,to]=R.fares[n];
    await visit(i,1,from);
    await req(i,'fare',{trip:2*n});
    if(n===3)await req(i,'lastFare',{last:true});
    const q={op:'taxiPay',opId:String(n).repeat(24),trip:2*n+1,rev,amount:999999};
    await reject(req(i,'fare',q));
    now+=14000;await visit(i,1,to);
    await reject(req(i,'fare',{...q,rev:0}));
    assert.equal((await req(i)).rp.trip,2*n+1);
    const result=await req(i,'fare',q);
    const amount=n===3?440:260;
    total+=amount;
    assert.equal(result.delta,amount);assert.equal(result.rev,++rev);
    const c=result.view.rp.cab;
    assert.equal(result.view.balance,start.balance);
    assert(c.deposited);assert.equal(c.paid,amount);assert.equal(c.total,total);
    await reject(req(i,'fare',q));
    const status={...q,op:'taxiStatus'};
    assert.deepEqual(await api(i,status),{rev,delta:amount});
    await reject(api(1,status));await reject(api(i,{...status,opId:'a'.repeat(24)}));
    const restored=await api(i,{op:'load'});
    assert.deepEqual(restored.state,{...initial,silver:110+total});
    assert.equal(restored.rev,rev);
    const bank=await api(i,{op:'bank'});
    assert.equal(bank.taxiAvailable,0);assert.equal(bank.taxiTotal,total);
    assert.equal(bank.history.length,n+1);
    assert(bank.history.every(v=>v.claimed&&!v.sent));
    if(n<3)await req(i,'nextFare',{at:c.at});
    else assert(c.closed);
  }
  assert.equal((await req(i)).balance,start.balance);
});

test('Taxi settlement rolls back the wallet and profile together if the receipt cannot be stored',async()=>{
  const i=90;
  await api(i,{op:'load'});
  const {rev}=await api(i,{op:'save',rev:0,state:{silver:0,bought:[],wins:[]}});
  await visit(i,0);await shift(i,'taxi');await req(i,'fare');
  now+=12000;await visit(i,0,9);
  const old=await req(i,'fare');
  const account='PrivateAccountNumber'+i;
  // Simulate spending most RP coins before the upgrade.
  const path=['users',account,'balance'];
  await db.query("UPDATE kb_commons SET doc=jsonb_set(doc,$1::text[],'80') WHERE village=1",[path]);
  assert.equal((await api(i,{op:'bank'})).taxiAvailable,80);
  const claim={op:'taxiCollect',opId:'c'.repeat(24),rev,amount:80};
  await reject(api(i,{...claim,amount:260}));
  await db.exec("ALTER TABLE kb_silver ADD CONSTRAINT test_no_pay CHECK(amount<>80) NOT VALID");
  try{await assert.rejects(api(i,claim),e=>e.code==='23514')}
  finally{await db.exec("ALTER TABLE kb_silver DROP CONSTRAINT test_no_pay")}
  assert.equal((await api(i,{op:'load'})).state.silver,0);
  assert.equal((await api(i,{op:'bank'})).rpBalance,80);
  const result=await api(i,claim);
  assert.equal(result.delta,80);
  assert.equal((await api(i,{op:'bank'})).rpBalance,0);
  assert.equal((await api(i,{op:'bank'})).taxiTotal,old.rp.record.taxi.total);
});
