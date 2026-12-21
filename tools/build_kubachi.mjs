/* node tools/build_kubachi.mjs [output.html] — независимая сборка без npm. */
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {pack,districts} from './pack_circle.mjs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const telegram=process.argv.includes('--telegram');
const out=process.argv.slice(2).find(s=>!s.startsWith('--'))||(telegram?'site/index.html':'site/kubachi.html');
const read = f => readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const uri = (f,type) => 'data:'+type+';base64,'+readFileSync(f).toString('base64');
const fonts = read('css/fonts.css').replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_,f) => 'url('+uri(f,'font/woff2')+')');
if(telegram){(await import('./build_highland.mjs')).buildHighland(out,fonts);process.exit(0)}
const packed=Object.fromEntries(districts.map(key=>[key,pack(key)]));
const study = process.argv.includes('--study');
const modules = study ? ['light_study'] : ['sports','runner_eggs','runner_kit','runner_actors','runner_ui','runner','shell','atmosphere','highlands','contacts','live_view','courier','mystery','house','homestead_model','homestead','engraving','postcard','atlas','people','lezginka','cast','estate','parcels','motors','traffic','passers','pigeons','street_stories','memory','visits','neighborhood','rooftops','family','geodata','geo_model','geo_landmarks','street','geo_scene','geo_play','circle_scene','circle','first_day'];
if(telegram)modules.unshift('telegram','cloud','online');
const theme=study?'':(read('css/kubachi.css')+'\n'+read('css/geography.css')+'\n'+read('css/circle.css'))
  .replace('ARRIVAL_WEBP',uri('art/kubachi/arrival.webp','image/webp'))
  .replace('ORNAMENT_SVG',uri('art/kubachi/mark.svg','image/svg+xml'));
let html = read('village.html')
  .replace(/<title>.*?<\/title>/, '<title>Кубачи · Первый день</title>')
  .replace(/<link rel="stylesheet" href="css\/fonts.css" \/>/, () => '<style>'+fonts+'\n'+read('css/first_day.css')+'\n'+theme+'</style>')
  .replace('Поднимаемся в горы…','<div class="arrival"><section class="intro"><div class="emblem"></div><h1>Кубачи</h1><p>До свадьбы один день</p><div class="doors"><div class="loading-track"></div><small>Поднимаемся в горы…</small></div></section></div>')
  .replace('<!-- first-day-modules -->', (study?'':'<script src="js/vendor/fflate.min.js"></script>')+modules.map(m => '<script src="js/village/'+m+'.js"></script>').join('\n'))
  .replace(/<script src="(js\/[^"]+)"[^>]*><\/script>/g, (_,f) => {
    const js = read(f)
      .replace('KUBACHI_SQUARE_META',()=>JSON.stringify({...JSON.parse(read('art/kubachi/square.json')),packed}))
      .replace('KUBACHI_SQUARE_INLINE',()=>telegram?'null':JSON.stringify(Object.fromEntries(districts.map(k=>[k,uri('site/circle/'+k+'.kz','application/octet-stream')]))))
      .replace('KUBACHI_STREET_DATA',()=>readFileSync('art/kubachi/street.bin').toString('base64'))
      .replace('FABRIC_WEBP',()=>uri('art/kubachi/fabric.webp','image/webp'))
      .replace('MOTORS_WEBP',()=>uri('art/kubachi/motors.webp','image/webp'))
      .replace('HORIZON_WEBP',()=>uri('art/kubachi/horizon.webp','image/webp')).replace(/audio\/[\w.]+\.mp3/g, p => telegram&&/^audio\/(wedding|lezgi)\./.test(p)?p:uri(p.startsWith('audio/lezgi.')?'site/'+p:p,'audio/mpeg'))
      .replace(/"file":"(engine_\w+\.\w+\.mp3)"/g, (_,name) => '"file":"'+uri('audio/'+name,'audio/mpeg')+'"')
      .replace('fetch(BASE + r.file)', 'fetch(r.file)');
    return '<script>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>';
  });
if(telegram){
  html=html.replace('<meta charset="utf-8" />',`<meta charset="utf-8" />
  <script>
    // Start the requested district in parallel with parsing the main game.
    (()=>{
      const h=new URLSearchParams(location.hash.slice(1)),a=new URLSearchParams(location.search);
      const start=a.get('tgWebAppStartParam')||h.get('tgWebAppStartParam')||new URLSearchParams(h.get('tgWebAppData')||'').get('start_param');
      const key=({wedding:'circle',tower:'tower',square:'square',__proto__:null})[start];
      if(key){
        const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';l.href='circle/'+key+'.kz?v=12';document.head.append(l);
      }
    })();
  </script>
  <meta name="description" content="До свадьбы один день. Загляни в гости, прокатись по Кубачи и станцуй лезгинку." />
  <script async src="https://telegram.org/js/telegram-web-app.js?65" onload="window.KubachiTG?.attach()"></script>`)
    .replace(/env\(safe-area-inset-(top|bottom|left|right)\)/g,
      (match,side)=>'max('+match+', var(--kubachi-'+side+', 0px))');
}
// External resources are inlined for offline use. Once evaluated, avoid
// retaining another multi-megabyte text tree in DOM snapshots on input.
if (!study) html=html.replace('</body>',`<script>
  for(const block of document.scripts){
    if(!block.src && !block.type && block.textContent.length>32000)block.textContent='';
  }
</script></body>`);
if (study) html = html.replace('Кубачи · Первый день','Кубачи · Свет и объём');
if (!html.includes('window.FirstDay =') || !html.includes('window.FirstDay.mount(')) throw Error('Missing first-day hooks');
mkdirSync(dirname(out),{recursive:true});
writeFileSync(out,html);
console.log(out, html.length);
