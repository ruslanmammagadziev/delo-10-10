/* node tools/build_kubachi.mjs [output.html] — независимая сборка без npm. */
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const out = process.argv[2] || 'site/kubachi.html';
const read = f => readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const uri = (f,type) => 'data:'+type+';base64,'+readFileSync(f).toString('base64');
const fonts = read('css/fonts.css').replace(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_,f) => 'url('+uri(f,'font/woff2')+')');
const study = process.argv.includes('--study');
const modules = study ? ['light_study'] : ['sports','runner_eggs','runner_kit','runner_actors','runner_ui','runner','shell','atmosphere','highlands','contacts','live_view','courier','mystery','house','homestead_model','homestead','engraving','postcard','atlas','people','cast','estate','parcels','motors','traffic','passers','pigeons','street_stories','memory','neighborhood','rooftops','first_day'];
const theme=study?'':read('css/kubachi.css')
  .replace('ARRIVAL_WEBP',uri('art/kubachi/arrival.webp','image/webp'))
  .replace('ORNAMENT_SVG',uri('art/kubachi/mark.svg','image/svg+xml'));
let html = read('village.html')
  .replace(/<title>.*?<\/title>/, '<title>Кубачи · Первый день</title>')
  .replace(/<link rel="stylesheet" href="css\/fonts.css" \/>/, () => '<style>'+fonts+'\n'+read('css/first_day.css')+'\n'+theme+'</style>')
  .replace('Поднимаемся в горы…','<div class="arrival"><section class="intro"><div class="emblem"></div><h1>Кубачи</h1><p>До свадьбы один день</p><div class="doors"><div class="loading-track"></div><small>Поднимаемся в горы…</small></div></section></div>')
  .replace('<!-- first-day-modules -->', modules.map(m => '<script src="js/village/'+m+'.js"></script>').join('\n'))
  .replace(/<script src="(js\/[^"]+)"[^>]*><\/script>/g, (_,f) => {
    const js = read(f).replace('FACES_WEBP',()=>uri('art/kubachi/faces.webp','image/webp'))
      .replace('FABRIC_WEBP',()=>uri('art/kubachi/fabric.webp','image/webp'))
      .replace('MOTORS_WEBP',()=>uri('art/kubachi/motors.webp','image/webp'))
      .replace('HORIZON_WEBP',()=>uri('art/kubachi/horizon.webp','image/webp')).replace(/audio\/[\w.]+\.mp3/g, p => uri(p,'audio/mpeg'))
      .replace(/"file":"(engine_\w+\.\w+\.mp3)"/g, (_,name) => '"file":"'+uri('audio/'+name,'audio/mpeg')+'"')
      .replace('fetch(BASE + r.file)', 'fetch(r.file)');
    return '<script>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>';
  });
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
