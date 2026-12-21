// Loopback only, disposable in-memory database for two browser contexts.
// Set #tgWebAppData=test-a or test-b for a local test profile.
import {createServer} from 'node:http';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {play,schema} from '../server/kubachi.mjs';
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
await schema(sql);
createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    if(path==='/api/kubachi'){
      let body='';for await(const b of req)body+=b;
      const q=JSON.parse(body),name=({'test-a':'Тимур','test-b':'Лейла','test-c':'Расул'})[q.init];
      if(!name)throw {status:401};
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(await play(sql,{id:q.init,name},q)));return;
    }
    if(!/^\/(?:index\.html|(?:circle|highland|audio)\/(?:(?:scape|fleet|studio)\/)?[a-zA-Z0-9_.-]+)?$/.test(path))throw {status:404};
    const bytes=await readFile('site'+(path==='/'?'/index.html':path));
    res.setHeader('Content-Type',/\.(?:kz|bin)$/.test(path)?'application/octet-stream':path.endsWith('.webp')?'image/webp':path.endsWith('mp3')?'audio/mpeg':'text/html; charset=UTF-8');
    res.end(bytes);
  }catch(e){res.statusCode=e.status||500;res.end(JSON.stringify({error:e.message}))}
}).listen(8794,'127.0.0.1');
