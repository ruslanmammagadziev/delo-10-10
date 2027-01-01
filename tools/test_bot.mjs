import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {reply,authentic,hookSecret,send,commands,cover,root,menu,intro,description} from '../server/telegram_bot.mjs';
import handler from '../api/telegram.mjs';

const token='test-only',secret=hookSecret(token);
function update(text='/start'){
  return {update_id:27,message:{text,date:Math.floor(Date.now()/1000),from:{id:42},chat:{id:42,type:'private'}}};
}
test('Start always presents one primary launch button and genuine game destinations',()=>{
  const card=reply(update());
  for(const t of ['/start@kubachi_rp_bot','/start abc','/play','Играть','старт'])assert.deepEqual(reply(update(t)),card);
  assert.deepEqual(reply(update('/start@delo1010_bot'),Date.now(),'delo1010_bot'),card);
  assert.equal(reply(update('/start@delo1010_bot')),null);
  const [[go],buttons,[share]]=card.reply_markup.inline_keyboard;
  assert.equal(go.web_app.url,menu.web_app.url);
  assert.equal(go.web_app.url,root);
  assert.equal(new URL(share.url).searchParams.get('url'),'https://kubachi-rp.vercel.app/');
  assert.equal(go.web_app.url,'https://delo-10-10-seven.vercel.app/');
  const game=read('site/index.html','utf8');
  assert(game.includes('property="og:image" content="'+cover+'"'));
  assert(game.includes(intro));assert(intro.length<=120&&description.length<=512);
  assert(read('site'+new URL(cover).pathname).length>10000);
  assert(read('site/kubachi/index.html','utf8').includes('property="og:image" content="'+cover+'"'));
  assert.equal(card.photo,cover);
  assert(card.caption.includes('Войти в село')&&game.includes('Войти в село'));
  for(const b of buttons){
    const address=new URL(b.web_app.url);
    assert.equal(address.origin+'/',root);
    const page=address.searchParams.get('tgWebAppStartParam');
    assert(['live','races'].includes(page)&&game.includes("tg.param==='"+page+"'"));
  }
});
test('Every command, unexpected words and first-time help have a way into the game',()=>{
  for(const t of [...commands.map(c=>'/'+c.command),'/start races','/start friends','<b>bad</b>']){
    const p=reply(update(t));
    assert(p.reply_markup.inline_keyboard.flat().some(b=>b.web_app?.url===root));assert(!JSON.stringify(p).includes('bad'));
  }
  assert.match(reply(update('/friends')).text,/Подойти к игроку/);
  assert.match(reply(update('/help')).text,/Голос рядом/);
  assert.match(reply(update('/races')).text,/трассу/);
});
test('Private messages only, no old queued starts or posts from bots',()=>{
  assert.equal(reply({}),null);assert.equal(reply(update('/start@other_bot')),null);
  for(const change of [{date:2},{from:{id:42,is_bot:true}},{chat:{id:42,type:'supergroup'}},{from:{id:56}},{text:undefined}]){
    const u=update();Object.assign(u.message,change);assert.equal(reply(u),null);
  }
});
test('Webhook authentication is separate from the bot token',()=>{
  assert(authentic(token,secret));
  for(const h of [undefined,null,'',token,[secret],hookSecret('another'),'é'.repeat(64)])assert(!authentic(token,h));
  assert(!authentic('',hookSecret('')));
});
test('Cover delivery failure keeps buttons and text, blocking the bot stops retries',async()=>{
  const card=reply(update());
  for(const first of [200,400,403,429,502]){
    const calls=[];
    const result=await send(token,card,async(url,{body})=>{
      calls.push([url.split('/').at(-1),JSON.parse(body)]);
      return {json:async()=>({ok:calls.length>1||first===200,error_code:first})};
    });
    const fallback=first===400||first>=500;
    assert.equal(result,fallback?200:first);
    assert.equal(calls.length,fallback?2:1);assert.equal(calls[0][0],'sendPhoto');
    if(fallback){
      assert.equal(calls[1][0],'sendMessage');
      assert.equal(calls[1][1].text,card.caption);
      assert.deepEqual(calls[1][1].reply_markup,card.reply_markup);
    }
  }
});
test('POST only, header check, duplicate Telegram deliveries, temporary throttling',async t=>{
  const saved=process.env.TELEGRAM_BOT_TOKEN;process.env.TELEGRAM_BOT_TOKEN=token;
  t.after(()=>{if(saved==null)delete process.env.TELEGRAM_BOT_TOKEN;else process.env.TELEGRAM_BOT_TOKEN=saved});
  const stub=t.mock.method(globalThis,'fetch',async()=>({json:async()=>({ok:true})}));
  const call=(key,method='POST',id=27)=>handler({method,body:{...update(),update_id:id},headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':key}},
    {setHeader(){},status(n){return {end:()=>n}}});
  assert.equal(await call(secret,'GET'),405);assert.equal(await call('wrong'),403);
  assert.equal(stub.mock.callCount(),0);
  assert.deepEqual(await Promise.all([call(secret),call(secret)]),[200,200]);assert.equal(stub.mock.callCount(),1);
  stub.mock.mockImplementationOnce(async()=>({json:async()=>({ok:false,error_code:429})}));
  assert.equal(await call(secret,'POST',28),503);assert.equal(await call(secret,'POST',28),200);
  assert.equal(stub.mock.callCount(),3);
});
test('Both bots can deliver the same update number with independent webhook keys',async t=>{
  const {env}=process;
  for(const [k,v] of [['TELEGRAM_BOT_TOKEN','legacy-test'],['KUBACHI_RP_BOT_TOKEN','rp-test']]){
    const saved=env[k]; env[k]=v;
    t.after(()=>{if(saved==null)delete env[k];else env[k]=saved});
  }
  const sent=[];
  t.mock.method(globalThis,'fetch',async u=>{sent.push(u);return {json:async()=>({ok:true})}});
  const receive=(secret,name)=>handler({method:'POST',body:{...update('/start@'+name),update_id:510},
    headers:{'content-type':'application/json','x-telegram-bot-api-secret-token':hookSecret(secret)}},
    {setHeader(){},status(n){return {end:()=>n}}});
  assert.equal(await receive('rp-test','delo1010_bot'),200);
  assert.equal(sent.length,0);
  for(const [key,name] of [['legacy-test','delo1010_bot'],['rp-test','kubachi_rp_bot']]){
    assert.equal(await receive(key,name),200);assert.equal(await receive(key,name),200);
  }
  assert.deepEqual(sent,['legacy-test','rp-test'].map(t=>'https://api.telegram.org/bot'+t+'/sendPhoto'));
});
