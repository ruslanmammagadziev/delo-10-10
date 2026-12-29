import {neon} from '@neondatabase/serverless';
import {weatherService} from '../server/weather.mjs';

let service;
export default async function handler(req,res){
  // The client's clock correction must never be based on a cached response.
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return res.status(405).json({error:'method'});
  try{
    service??=weatherService({sql:process.env.DATABASE_URL?neon(process.env.DATABASE_URL):null});
    return res.status(200).json(await service());
  }catch{
    return res.status(503).json({error:'weather'});
  }
}
