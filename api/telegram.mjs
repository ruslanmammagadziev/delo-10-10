import {authentic,bots,reply,send} from '../server/telegram_bot.mjs';

const complete=new Map();
export default async function telegram(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).end();
  const bot=bots.find(b=>authentic(b.token(),req.headers['x-telegram-bot-api-secret-token']));
  if(!bot)return res.status(403).end();
  if(!req.headers['content-type']?.startsWith('application/json'))return res.status(415).end();
  const update=req.body;
  const payload=reply(update,Date.now(),bot.username);
  if(!payload)return res.status(200).end();
  // Merge simultaneous retries, retaining only update IDs, bounded to one worker.
  const id=bot.id+':'+update.update_id;
  if(!complete.has(id)){
    if(complete.size>=1024)complete.delete(complete.keys().next().value);
    complete.set(id,send(bot.token(),payload));
  }
  const code=await complete.get(id);
  if(code===429||code>=500){
    complete.delete(id);
    return res.status(503).end();
  }
  // Telegram can't deliver to a user who blocked the bot. No retry or content logs.
  return res.status(200).end();
}
