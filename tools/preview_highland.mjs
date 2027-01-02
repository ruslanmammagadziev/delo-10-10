// Loopback only, disposable in-memory database for two browser contexts.
// Set #tgWebAppData=test-a or test-b for a local test profile.
import {createServer} from 'node:http';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {play,schema} from '../server/kubachi.mjs';
import {weatherService} from '../server/weather.mjs';
const db=new PGlite();
const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
await schema(sql);
const weather=weatherService({sql});
createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    if(path==='/api/weather'){
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(await weather()));return;
    }
    if(path==='/api/kubachi'){
      let body='';for await(const b of req)body+=b;
      const q=JSON.parse(body),name=({'test-a':'Тимур','test-b':'Лейла','test-c':'Расул'})[q.init];
      if(!name)throw {status:401};
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify(await play(sql,{id:q.init,name},q)));return;
    }
    if(!/^\/(?:index\.html|kubachi\/tamga\.svg|brand\/(?:icon|kubachi-rp)\.jpg|(?:circle|highland|audio)\/(?:(?:scape|fleet|studio|road|fm)\/)?[a-zA-Z0-9_.-]+)?$/.test(path))throw {status:404};
    const bytes=await readFile('site'+(path==='/'?'/index.html':path));
    res.setHeader('Content-Type',/\.(?:kz|bin)$/.test(path)?'application/octet-stream':path.endsWith('.svg')?'image/svg+xml':path.endsWith('.jpg')?'image/jpeg':path.endsWith('.webp')?'image/webp':path.endsWith('.mp3')?'audio/mpeg':path.endsWith('.mp4')?'video/mp4':'text/html; charset=UTF-8');
    if(path.endsWith('.mp3')||path.endsWith('.mp4')){
      res.setHeader('Accept-Ranges','bytes');
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
      if(range){
        const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;
        if(start>end){
          res.writeHead(416,{'Content-Range':'bytes */'+bytes.length});res.end();return;
        }
        res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length,'Content-Length':end-start+1});
        res.end(bytes.subarray(start,end+1));return;
      }
    }
    res.end(bytes);
  }catch(e){res.statusCode=e.status||500;res.end(JSON.stringify({error:e.message}))}
}).listen(Number(process.env.KUBACHI_PREVIEW_PORT||8794),'127.0.0.1');
