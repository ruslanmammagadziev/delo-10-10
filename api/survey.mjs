import {neon} from '@neondatabase/serverless';
import {GameError} from '../server/kubachi.mjs';
import {survey,surveySchema} from '../server/survey.mjs';

let sql,ready;
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='POST')return res.status(405).json({error:'method'});
  try{
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new GameError(415,'format');
    if(Number(req.headers['content-length'])>3550000)throw new GameError(413,'large');
    sql??=neon(process.env.DATABASE_URL);
    ready??=surveySchema(sql).catch(e=>{ready=null;throw e});
    await ready;
    const ip=req.headers['x-real-ip']||req.socket?.remoteAddress||'unknown';
    return res.status(200).json(await survey(sql,req.body,ip));
  }catch(e){
    if(e instanceof GameError)return res.status(e.status).json({error:e.message});
    console.error('survey unavailable',e.code||e.name);
    return res.status(503).json({error:'unavailable'});
  }
}
