import {neon} from '@neondatabase/serverless';
import {identity,play,schema,GameError} from '../server/kubachi.mjs';

let sql,ready;
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='POST')return res.status(405).json({error:'method'});
  try{
    if(!req.headers['content-type']?.startsWith('application/json'))throw new GameError(415,'format');
    if(Number(req.headers['content-length'])>144000)throw new GameError(413,'large');
    const q=req.body, player=identity(q?.init);
    sql??=neon(process.env.DATABASE_URL);
    // Admission already created its tables. Do not put the entire schema
    // bootstrap on the critical path when a movement poll hits a cold worker.
    const movement=q.op==='tripPulse'||q.op==='tripSync'||(q.op==='live'||q.op==='liveRace')&&q.action==='sync';
    if(!movement){
      ready??=schema(sql).catch(e=>{ready=null;throw e});
      await ready;
    }
    return res.status(200).json(await play(sql,player,q));
  }catch(e){
    if(e instanceof GameError)return res.status(e.status).json({error:e.message});
    // Never log initData, game data, or database URLs.
    console.error('kubachi request failed',e.code||e.name);
    return res.status(503).json({error:'unavailable'});
  }
}
