import {PGlite} from '@electric-sql/pglite';
import {before,after,test} from 'node:test';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {survey,surveySchema} from '../server/survey.mjs';
import {reply,root} from '../server/telegram_bot.mjs';
const db=new PGlite();
const sql=async(p,...args)=>(await db.query(p.reduce((q,k,i)=>q+(i?'$'+i:'')+k,''),args)).rows;
const review={op:'send',kind:'review',ticket:randomUUID(),score:0,device:'android',note:'Не открылась',photos:[]};
const place={op:'send',kind:'place',ticket:randomUUID(),lat:42.09,lon:47.61,name:'Тропа',album:'https://example.org/album',photos:[],consent:true};
const list={op:'list',kind:'place',status:'all',after:0};
const admin=q=>survey(sql,q,'',()=>({id:'1'}));
before(async()=>{
  process.env.TELEGRAM_BOT_TOKEN='test';process.env.KUBACHI_OWNER_REF='OWNER';
  await surveySchema(sql);
  await sql`CREATE TABLE kb_activity(uid text,tag text)`;
  await sql`INSERT INTO kb_activity VALUES('1','OWNER'),('2','visitor')`;
});
after(()=>db.close());
test('bot provides form links and private dashboard, distinct from play',()=>{
  const send=text=>reply({update_id:5,message:{text,date:Math.floor(Date.now()/1000),from:{id:5},chat:{id:5,type:'private'}}}).reply_markup.inline_keyboard.flat();
  assert.equal(send('/start ankety')[0].web_app.url,root+'ankety/');
  for(const key of ['otzyv','mesto'])assert(send('/help').some(b=>b.url===root+key+'/'));
});
test('private operations reject forged and non-owner sessions',async()=>{
  for(const op of ['list','photos','delete','status']){
    await assert.rejects(survey(sql,{op,init:'owner'}),{status:401});
    await assert.rejects(survey(sql,{op,init:'owner'},'',()=>({id:'2'})),{status:403});
  }
});
test('validate only local GPS, explicit permission, safe links, photos and scores',async()=>{
  for(const changes of [{lat:55},{lon:-2},{name:' '},{consent:false},{album:'javascript:alert(1)'},{album:''},{photos:['ZZZZ']},{photos:Array(17).fill('X')}]){
    await assert.rejects(survey(sql,{...place,...changes}),{status:400});
  }
  await assert.rejects(survey(sql,{...review,score:8}),{status:400});
});
test('submission retries never duplicate an answer and disclose no data',async()=>{
  const a=await survey(sql,review,'a');
  assert.deepEqual(Object.keys(a),['id']);assert.deepEqual(await survey(sql,review,'a'),a);
  const p=await survey(sql,place,'a');
  const data=await admin(list);
  assert.equal(data.rows.length,1);assert.equal(data.rows[0].body.name,place.name);
  assert.equal(data.rows[0].sender,undefined);
  await admin({op:'status',id:p.id,status:'seen'});
  assert.equal((await admin({...list,status:'new'})).rows.length,0);
  assert.equal((await admin({...list,kind:'review'})).rows[0].body.score,0);
  await admin({op:'delete',id:p.id});
  assert.equal((await admin(list)).rows.length,0);
});
test('rate limit and chronological pagination',async()=>{
  for(let i=0;i<22;i++)await survey(sql,{...place,ticket:randomUUID()},i<15?'b':'c');
  await assert.rejects(survey(sql,{...place,ticket:randomUUID()},'b'),{status:429});
  const first=await admin(list),last=await admin({...list,after:first.rows.at(-1).id});
  assert(first.more&&!last.more);assert.equal(last.rows.length,2);
  assert(last.rows[0].id>first.rows.at(-1).id);
});
