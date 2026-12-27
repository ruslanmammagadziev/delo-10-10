import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {schema,play} from '../server/kubachi.mjs';
import {RoadBuilder as graph} from '../server/road_builder.mjs';
import {RaceSpec} from '../server/race_spec.mjs';
import {MayakTrack} from '../server/mayak_track.mjs';
import {pinnedTrack} from '../server/my_tracks.mjs';

const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const clock=Date.now;
const pose={x:0,z:0,a:0,car:-1};
const call=(id,op,q={})=>play(sql,{id,name:id},{pose,op,...q});
const cache=RaceSpec.customFactory(graph,MayakTrack);
const pin=(x,z)=>graph.snap(x,z);
const hotel=pin(-1567,119),bazaar=pin(-18,7),mosque=pin(-321,-896),spring=pin(-605,-520);
const anchors=graph.build([hotel,bazaar,mosque]).anchors;
const key='abcdef'.repeat(4),draft={key,rev:0,anchors,name:'  Через   базар  '};
const save=(who,settings)=>call(who,'trackSave',settings);
const get=who=>call(who,'trackList').then(v=>v.tracks);
const rev=async who=>(await call(who,'load')).rev;
const coords=([x,z,a,car=2])=>({x,z,a,car});
const launch={mode:'Custom'};
try{
  await schema(sql);
  const racers=['host','friend','third','last'];
  for(const who of racers)await call(who,'load');
  const original=await rev('host');
  for(const bad of [{name:''},{name:'< >'},{name:'я'.repeat(33)},{key:'../'},{rev:-1},{anchors:[hotel,hotel]},
    {anchors:Array(11).fill(mosque)},{anchors:[hotel,[-2100,1100]]},{anchors:[mosque,[1,Infinity]]},{anchors:[mosque,['x',1]]}]){
    await assert.rejects(save('host',{...draft,...bad}));
  }
  const [{track:t1},{track:retry}]=await Promise.all([save('host',draft),save('host',draft)]);
  assert.deepEqual(t1,retry);assert.equal(t1.name,'Через базар');
  assert.equal((await get('host')).length,1);
  assert.deepEqual(await get('friend'),[]);
  await call('friend','trackDelete',t1); // An absent personal key is already deleted.
  assert.deepEqual(await get('host'),[t1]);
  await assert.rejects(save('friend',{...t1,name:'Чужая'}));
  const {track:t2}=await save('host',{...t1,name:'К роднику',anchors:graph.build([hotel,spring,mosque]).anchors});
  assert.equal(t2.rev,2);
  await assert.rejects(save('host',{...t1,name:'Старый клиент'}),/track_changed/);
  await assert.rejects(call('host','trackDelete',{key,rev:t1.rev}),/track_changed/);
  assert.equal(await rev('host'),original);
  const {room,me,invite}=await call('host','tripOpen');
  const player={host:me};
  for(const who of racers.slice(1))player[who]=(await call(who,'tripJoin',{invite})).me;
  let now=clock(),id;
  Date.now=()=>now;
  const sync=async(who,action,args={},position=pose)=>(await call(who,'tripSync',{room,pose:position,duel:action?{id,stage:0,action,...args}:undefined})).duel;
  const ref={key,rev:2};
  for(const [who,track] of [['friend',ref],['host',t1],['host',{}],['host',null]]){
    assert.ok(!await sync(who,'open',{...launch,track,custom:t1}));
  }
  const d=await sync('host','open',{...launch,track:ref,custom:t1});
  id=d.id;assert.equal(d.mode,'Custom');assert.equal(d.custom.name,'К роднику');
  assert.deepEqual(d.custom.anchors,t2.anchors);assert.ok(!JSON.stringify(d).includes(key));
  const path=pinnedTrack(d);
  assert.deepEqual(path.points,cache(t2.anchors).points);
  assert.equal(path.via.length,1);assert.ok(path.gates.includes(path.via[0]));
  const config={car:2,route:0,stake:0,paint:2,stripe:1};
  assert.equal((await sync('host','tune',{...config,route:3})).route,0);
  assert.equal((await sync('host','tune',{...config,stake:100})).stake,100);
  await assert.rejects(call('host','cupPay',{room,cup:d.id,stake:100,route:0,car:2,rev:0}));
  assert.equal((await sync('host','go',{...config,stake:100})).phase,'invite');
  assert.equal((await sync('host','tune',config)).stake,0);
  const {track:t3}=await save('host',{...t2,name:'Изменена',anchors:t1.anchors});
  await call('host','trackDelete',{key,rev:t3.rev});
  assert.equal((await get('host')).length,0);
  for(const who of racers.slice(1)){
    const joined=await sync(who,'join');assert.deepEqual(joined.custom,d.custom);
    assert.equal(joined.custom.anchors.length,3);
    await sync(who,'sign',config);
  }
  let r=await sync('host','go',config);
  assert.equal(r.phase,'grid');assert.equal(r.practice,false);
  assert.deepEqual(r.grid[me].slice(0,2),path.at(0,-1.44).slice(0,2));
  for(const who of racers)r=await sync(who,'ready',{},coords(r.grid[player[who]]));
  now=r.start+10;
  r=await sync('friend',null,{},coords(path.at(path.length+1)));
  assert.ok(r.off[player.friend]&&!r.finish[player.friend]);
  now+=200;await sync('friend',null,{},coords(path.at(0)));
  await sync('last','quit');await sync('third','quit');
  const resumed=await call('friend','tripJoin',{invite});assert.deepEqual(resumed.duel.custom,d.custom);
  let viaPassed=false;
  for(let k=1;k<=Math.ceil(path.length/7)+1&&r.phase==='live';k++){
    now+=520;
    for(const [who,offset] of [['friend',0],['host',5]]){
      r=await sync(who,null,{},coords(path.at(k*7-offset)));
      if(r.phase==='done')break;
      assert.ok(!r.off[player[who]]&&!r.rescues[player[who]]);
    }
    if(r.meters[me]>path.via[0])viaPassed=true;
  }
  assert.ok(viaPassed);
  assert.equal(r.winner,player.friend);assert.equal(r.phase,'done');
  const match=await sync('friend','again');
  assert.deepEqual(match.custom,d.custom);assert.notEqual(match.id,id);
  id=match.id;
  r=await sync('friend','go',config);assert.ok(r.practice);
  r=await sync('friend','ready',{},coords(r.grid[player.friend]));
  now=r.start;
  for(let k=1;k<=Math.ceil(path.length/7)+1&&r.phase==='live';k++){
    now+=520;r=await sync('friend',null,{},coords(path.at(k*7)));
  }
  assert.equal(r.winner,player.friend);assert.equal(r.practice,true);
  assert.equal((await sql`SELECT * FROM kb_cup WHERE mode='Custom'`).length,0);
  assert.equal((await sql`SELECT * FROM kb_race_holds`).length,0);
  for(let i=0;i<RaceSpec.maxTracks;i++)await save('host',{...draft,key:i.toString(16).padStart(24,'0')});
  await assert.rejects(save('host',draft),/track_limit/);
  const first=(await get('host'))[0];
  await save('host',{...first,name:'Полная библиотека'});
  assert.equal((await get('host')).length,RaceSpec.maxTracks);
  console.log('My Tracks: private library, revisions, limit, server geometry, privacy, four cars, recovery, custom finish, rematch & solo OK');
}finally{Date.now=clock;await db.close()}