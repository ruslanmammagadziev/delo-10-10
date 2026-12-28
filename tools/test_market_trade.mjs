// Run from game/ with node --test tools/test_market_trade.mjs.
// Actual SQL through private PostgreSQL, actual client code and simulated HTTP.
// No Telegram credentials, live storage or external calls.
import {PGlite} from '@electric-sql/pglite';
import {test} from 'node:test';
import {readFileSync as read} from 'node:fs';
import {compileFunction} from 'node:vm';
import assert from 'node:assert/strict';
import {play,schema} from '../server/kubachi.mjs';
const sandbox={};
compileFunction(read('js/village/used_market.js','utf8'),['window'])(sandbox);
const {KubachiUsedMarket}=sandbox;
const price=[0,2400,3800,3600,8400,12600,13900,2900,5200,6700];
const cars=['ВАЗ-2107','ВАЗ-2114','Приора','Нива','Камри','Крузер','Лексус','УАЗ','Газель','Мерседес'];
const pose={x:1,z:2,a:0,car:-1};
const uid=i=>String(77856000+i);
const fail=(promise,message='declined')=>assert.rejects(promise,{message});
let serial=100;
const nonce=()=>String(++serial).padStart(24,'0');
const clone=x=>JSON.parse(JSON.stringify(x));
function fresh(seed=15,silver=15000){
  const h={day:1,auto:0,own:[0],paint:{},wear:{0:14},motorLog:{},usedMarket:{seed,hunt:0,sales:[]}};
  KubachiUsedMarket({h,p:{car:-1},price});
  return {silver,bought:[],wins:[],highland:h};
}

test('Вторичный рынок · передача между участниками одной поездки',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const sql=async(parts,...vals)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),vals)).rows;
  await schema(sql);await schema(sql);
  const api=(i,op,body)=>play(sql,{id:uid(i),name:'Гость'+i},{op,...body});
  const trade=(i,action,o)=>api(i,'marketTrade',{action,...o});
  const load=i=>api(i,'load');
  const save=(i,rev,state)=>api(i,'save',{rev,state});
  const stock=i=>load(i).then(x=>x.state.highland.usedMarket);
  const ready=async(i,d=fresh())=>{await load(i);await save(i,0,d)};
  const open=async(i,j)=>{
    const {room,invite}=await api(i,'tripOpen',{pose});
    const {me:peer}=await api(j,'tripJoin',{pose,invite});
    return {room,peer,invite};
  };
  const buy=async i=>{
    const {rev,state}=await load(i),x=state.highland.usedMarket.offers[0];
    const args={rev,ref:nonce(),lot:x.id,model:x.model,amount:x.ask};
    const r=await trade(i,'acquire',args);
    assert.deepEqual(await trade(i,'acquire',args),r);
    return r.project;
  };
  const offer=async(i,company,x)=>(
    await trade(i,'post',{...company,serial:x.serial,level:1,amount:x.ask})).offer;
  const interact=async(i,action,o,extra={})=>{
    const rev=(await load(i)).rev;
    const args={ref:o.ref,amount:o.amount,rev,...extra};
    const r=await trade(i,action,args);
    // Drop the first response, retry the same ref and require the exact result.
    assert.deepEqual(await trade(i,action,args),r);
    return r;
  };
  await t.test('Only genuine paid NPC projects get a transferable passport',async()=>{
    await ready(0);await ready(1);await ready(2);
    const {state:old,rev}=await load(0),d=clone(old),x=d.highland.usedMarket.offers[0];
    const company=await open(0,1);
    d.highland.usedMarket.project={...x,serial:nonce(),model:11};
    await fail(save(0,rev,d),'conflict');
    await fail(trade(0,'acquire',{rev,model:11,ref:nonce(),amount:x.ask,lot:x.id}));
    await fail(trade(0,'acquire',{rev,model:x.model,ref:nonce(),amount:5,lot:x.id}));
    await fail(offer(0,company,d.highland.usedMarket.project));
    const a=await buy(0);
    assert.equal(a.model,x.model);
    assert.equal((await load(0)).state.silver,15000-x.ask);
    const p=await load(0),fake=clone(p.state);
    fake.highland.usedMarket.project.model=10;
    await fail(save(0,p.rev,fake),'conflict');
    await fail(save(0,p.rev,old),'conflict');
    await fail(save(1,1,p.state),'conflict');
    await fail(trade(0,'service',{serial:a.serial,part:1-a.firm%2,ref:nonce(),rev:p.rev}));
    const fixed=await interact(0,'service',{ref:nonce()},{serial:a.serial,part:a.firm%2});
    assert(fixed.project.fixed&&fixed.delta<0);
    assert.equal(fixed.project.cost,a.cost-fixed.delta);
    await fail(trade(0,'service',{serial:a.serial,part:a.firm%2,ref:nonce(),rev:fixed.rev}));
    await fail(trade(0,'post',{...company,amount:15000,serial:a.serial,level:1}),'invalid');
    await fail(trade(0,'post',{...company,peer:nonce(),amount:a.ask,serial:a.serial,level:1}),'closed');
    await fail(offer(2,company,a),'closed');
  });
  await t.test('Explicit interest, room isolation, revocation and expiry restore the seller',async()=>{
    const company=await open(0,1),x=(await stock(0)).project;
    const one=await offer(0,company,x);
    const list=await trade(1,'offers',company);
    assert.equal(list.offers[0].ref,one.ref);
    for(const secret of [uid(0),uid(1),x.serial,company.invite,company.peer])assert(!JSON.stringify(list).includes(secret));
    assert.deepEqual((await trade(2,'offers',company)).offers,[]);
    await fail(trade(2,'respond',one),'closed');
    await fail(interact(0,'deposit',one));
    await trade(1,'cancel',one);
    await fail(trade(1,'respond',one));
    const two=await offer(0,company,x);
    await trade(1,'respond',two);
    await fail(interact(1,'pay',two));
    await interact(0,'deposit',two);
    assert(!(await stock(0)).project);
    await trade(1,'cancel',two);
    await fail(interact(1,'pay',two));
    assert.equal((await interact(0,'settle',two)).project.serial,x.serial);
    const three=await offer(0,company,x);
    await trade(1,'respond',three);
    await interact(0,'deposit',three);
    await sql`UPDATE kb_market_trades SET until_ms=0 WHERE ref=${three.ref}`;
    await fail(interact(1,'pay',three));
    await api(0,'tripLeave',{room:company.room});
    assert.equal((await interact(0,'settle',three)).project.serial,x.serial);
    assert.equal((await load(1)).state.silver,15000);
  });
  await t.test('Insufficient funds, a new passenger seat, same-ref races, stale save, payment after leaving',async()=>{
    await ready(3,fresh(19,5));
    const company=await open(0,3),car=(await stock(0)).project;
    const before=(await load(0)).state;
    const low=await offer(0,company,car);
    await trade(3,'respond',low);await interact(0,'deposit',low);
    await fail(interact(3,'pay',low));
    assert.equal((await load(3)).state.silver,5);
    await api(3,'tripLeave',{room:company.room});
    await api(3,'tripJoin',{invite:company.invite,pose});
    await fail(interact(3,'pay',low),'closed');
    await interact(0,'settle',low);
    const real=await open(0,1),sale=await offer(0,real,car);
    await trade(1,'respond',sale);
    const presale=await load(0);
    await interact(0,'deposit',sale);
    await fail(save(0,presale.rev,presale.state),'conflict');
    await fail(save(0,presale.rev+1,presale.state),'conflict');
    const buyer=await load(1);
    const body={rev:buyer.rev,ref:sale.ref,amount:sale.amount};
    await fail(trade(1,'pay',{...body,amount:1}));
    const [a,b]=await Promise.all([trade(1,'pay',body),trade(1,'pay',body)]);
    assert.deepEqual(a,b);
    assert.equal(a.project.model,car.model);
    assert.notEqual(a.project.serial,car.serial);
    await fail(save(1,a.rev,buyer.state),'conflict');
    await api(0,'tripLeave',{room:real.room});
    const receipt=await interact(0,'settle',sale);
    assert.equal(receipt.delta,sale.amount);assert.equal(receipt.project,null);
    await fail(interact(0,'settle',sale));
    const seller=(await load(0)).state,friend=(await load(1)).state;
    assert.equal(friend.silver,15000-sale.amount);
    assert.equal(seller.silver,before.silver+sale.amount);
    assert(!seller.highland.usedMarket.project);
    assert.deepEqual(friend.highland.usedMarket.project,a.project);
    for(const d of [seller,friend]){assert.deepEqual(d.highland.own,[0]);assert.equal(d.highland.auto,0);assert.equal(d.highland.wear[0],14)}
  });
  await t.test('Withdrawal and purchase compete for a single car',async()=>{
    await ready(4);await ready(5);
    const car=await buy(4),company=await open(4,5),o=await offer(4,company,car);
    await trade(5,'respond',o);await interact(4,'deposit',o);
    const winner=await Promise.allSettled([interact(5,'pay',o),interact(4,'settle',o)]);
    if((await stock(4)).held)await interact(4,'settle',o);
    const owners=[await stock(5),await stock(4)].filter(m=>m.project);
    assert.equal(owners.length,1);
    assert(winner.some(x=>x.status==='fulfilled'));
    assert.equal((await load(4)).state.silver+(await load(5)).state.silver,30000-car.cost);
  });
  await t.test('Two clients with real cloud queue and market UI, dropped first receipt at every transfer',async()=>{
    await ready(6);await ready(7);
    const {room,peer}=await open(6,7);
    async function client(i,friend){
      const seen=new Set(),drops=[],storage=new Map(),screen={};
      const app={KubachiTG:{},Telegram:{WebApp:{initData:'fixture'}},addEventListener(){}};
      const doc={addEventListener(){},querySelectorAll:()=>[]};
      const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
      const request=async(_,args)=>{
        const body=JSON.parse(args.body);
        const result=await api(i,body.op,body);
        if(['acquire','deposit','pay','settle'].includes(body.action)&&!seen.has(body.ref+body.action)){
          seen.add(body.ref+body.action);drops.push(body.action);throw Error('timeout');
        }
        return {ok:true,json:async()=>result};
      };
      compileFunction(read('js/village/cloud.js','utf8'),['window','document','location','localStorage','fetch'])(
        app,doc,{search:'',hash:''},localStorage,request);
      const cloud=app.KubachiCloud,data=await cloud.boot,h=data.highland;
      const p={car:-1,x:0,z:0},m=h.usedMarket;
      const u=KubachiUsedMarket({p,h,data,price,cars,cloud,trip:{state:{room,peers:[{pid:friend,name:'Друг'}]}},
        phone:{page(i,title,body){Object.assign(screen,{title,body})}},el:{querySelector:()=>null},html:s=>s,
        b:(id,text)=>'<button data-go="'+id+'">'+text+'</button>',world:{orderCar:()=>true},
        blocked:()=>false,close(){},go(){},ping(){},save:()=>cloud.queue(data),toast:t=>{screen.toast=t},
        carImage:k=>'<img data-car="'+k+'">',visit:([x,z,a])=>Object.assign(p,{x,z,a})});
      async function act(cmd){
        await u.act('um:'+cmd);
        if(!cloud.saved)await cloud.flush();
        for(let n=0;n<40&&!cloud.saved;n++)await new Promise(r=>setTimeout(r,10));
        assert(cloud.saved,'pending save after '+cmd+' / '+screen.toast);
        assert.equal(data.silver,(await load(i)).state.silver);
      }
      return {act,m,screen,drops};
    }
    const a=await client(6,peer),b=await client(7);
    const x=a.m.offers[0];
    await a.act('visit:'+x.id);await a.act('purchase:'+x.id);
    assert(a.m.project?.serial);
    await a.act('peer:'+x.id);await a.act('choose:'+peer);await a.act('post:'+peer+':1');
    await b.act('inbox');
    const ref=b.screen.body.match(/um:open:([\w-]{24})/)[1];
    await b.act('open:'+ref);assert.match(b.screen.body,/Откликнуться/);
    await b.act('respond:'+ref);await a.act('inbox');await a.act('open:'+ref);
    assert.match(a.screen.body,/Передать в резерв/);
    await a.act('deposit:'+ref);assert.equal(a.m.held,ref);assert(!a.m.project);
    await b.act('inbox');await b.act('open:'+ref);assert.match(b.screen.body,/Купить/);
    await b.act('pay:'+ref);assert.equal(b.m.project.model,x.model);
    await a.act('inbox');await a.act('open:'+ref);assert.match(a.screen.body,/Забрать/);
    await a.act('settle:'+ref);assert(!a.m.held);
    assert.deepEqual(a.drops,['acquire','deposit','settle']);
    assert.deepEqual(b.drops,['pay']);
  });
});
