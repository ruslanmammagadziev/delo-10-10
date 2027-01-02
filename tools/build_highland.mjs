// Telegram uses a separate entry point. Do not load the legacy map or its actors.
import {readFileSync as file,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
import {bulletins} from '../server/fm.mjs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import Three from '../js/vendor/three.min.js';
import {districts} from './pack_circle.mjs';
const read=f=>file(f,'utf8').replaceAll('\r\n','\n');
const terrainModules=['circle_scene','old_survey','old_quarter','resort','shamova','neighbours','marsh','school','burial_path','lantern_lane'];
function bakeDistricts(meta){
  const env={},out={};
  for(const id of terrainModules){
    compileFunction(read('js/village/'+id+'.js'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'],{filename:id+'.js'})(env,meta,null);
  }
  const L=env.KubachiLantern,C=env.KubachiCircleScene;
  for(const [key,rows] of Object.entries(L.lots)){
    if(!rows.length)continue;
    const [x,z]=key.split('_').map(i=>i*300-2050);
    const b=gunzipSync(file('site/highland/d'+key+'.kz'));
    const shapes=C.parse(Three,C.unpack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))).geometries;
    const pack=out[key]={};
    for(const [i,g] of shapes){
      if(i===4)continue;
      const p=g.attributes.position.array,I=g.index.array;
      if(key==='6_7'||key==='7_7')env.KubachiSchool.lift(p,x,z,key);
      pack[i]=[I.length,L.spans(p,I,x,z,rows)];
    }
  }
  return JSON.stringify(out);
}
export function buildHighland(out,fonts){
  const meta=JSON.parse(read('art/kubachi/square.json'));
  meta.packed=Object.fromEntries(districts.map(k=>[k,file('site/circle/'+k+'.kz').length]));
  const safe=s=>s.replace(/<\/script/ig,'<\\/script');
  // Garage, phone and test drive must invalidate each preview independently.
  const fleetVersions=Array.from({length:12},(_,i)=>
    createHash('sha256').update(file('site/highland/fleet/show'+i+'.webp')).digest('hex').slice(0,12));
  const js=f=>'<script>\n'+(f==='vendor/three.min'||terrainModules.includes(f.slice(8))?'/* district-source */\n':'')+safe(read('js/'+f+'.js')
    .replace('/* DISTRICT_SPANS */null',()=>bakeDistricts(meta))
    .replace('HORSE_SURFACE',()=>file('art/kubachi/horse.gz').toString('base64'))
    .replace('/* FLEET_VERSIONS */[]',JSON.stringify(fleetVersions))
    .replace('KUBACHI_SQUARE_META',()=>JSON.stringify(meta)).replace('KUBACHI_SQUARE_INLINE','null').replace(/\.(kz|webp)\?v=1[234]\b/g,'.$1?v=15'))+'\n</script>';
  const css=[...new Set(fonts.split('\n').filter(l=>l.includes('Nunito')&&l.includes('weight: 800')))].join('\n')+
    [read('css/circle.css'),read('css/highland.css'),read('css/arrest.css'),read('css/fleet.css'),read('css/bonnet.css'),read('css/phone.css'),read('css/hud.css'),read('css/ring.css').replace('TAMGA_SVG',()=>'data:image/svg+xml;base64,'+file('art/kubachi/tamga.svg').toString('base64')),read('css/yard.css'),read('css/radio.css'),read('css/mayak.css'),read('css/cup.css'),read('css/my_tracks.css'),read('css/customize.css'),read('css/race_desk.css'),read('css/night_run.css'),read('css/deals.css'),read('css/clans.css'),read('css/together.css'),read('css/niello.css').replace(/FONT_(\w+)/g,(_,k)=>'data:font/woff2;base64,'+file('fonts/sofia-xc-'+k.toLowerCase()+'.woff2').toString('base64')),read('css/races.css'),read('css/live_world.css'),read('css/village_club.css'),read('css/festival.css'),read('css/comfort.css'),read('css/village_days.css'),read('css/air.css'),read('css/air_world.css'),read('css/residents.css'),read('css/keyboard.css')].join('\n').replace(/env\(safe-area-inset-(top|bottom|right|left)\)/g,
      (match,side)=>'max('+match+',var(--kubachi-'+side+',0px))');
  const modules=['telegram','cloud','ring','races','circle_scene','circle','memory','family','mystery','engraving','courier','panel_damage','crash','hood','bumpers','parking','fleet','bonnet','atelier','race_desk','customize','work_car','road_art','herd_chase','cattle','coachwork','vehicle_extras','special_cars','gait','hands','feast','portrait','markharai_sign','markharai','coffee','market_row','landscape','combine','festival_yard','old_survey','old_quarter','resort','hotel_rooms','hotel_art','shamova','neighbours','marsh','school','burial_path','lantern_lane','weather','weather_view','sky','light','mobile','keycaps','streaming','solids','fruit','family_estate','estate_site','yard_art','house_windows','house_rooms','house_facade','footing','yard_music','paltars','wedding_floor','pavilion','skyline','tower','stage','patrol_art','horses','highland','direct','trip','ride_view','drive_view','drive_motion','voice_index','street_voices','sessions','acting','knitting','voices','road_lines','roadside','inspector','town','patrol_lines','patrol_draw','pursuit','convoy','arrest','pedestrian_impact','wedding_incident','missions','turns','crew','encounters','news','phone','rounds','race_motion','race_pack','night_stage','night_run','mayak','cup','track_map','my_tracks','duel','yard','orchard','life_lanes','life_art','life_cases','life_stories','life','guest_room','kin_roads','kin_walks','kin_travel','kin','big_cases','errands','rescue_deal','feast_deal','service_deal','clan_stories','trail_deal','deal_rules','deal_art','deals','clan_ground','clans','courtyard_games','used_market','ptt','rp_street','shuttle_job','professions','village_club','square_chat','together','riding_race','live_run','festival','live_world','navigator','pause_map','residents','pause_views','village_map','shared_street','shuttle','village_days','journey'];
  const html=`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<link rel="icon" href="/kubachi/tamga.svg"><meta name="theme-color" content="#07141e"><title>Кубачи RP · Жизнь в горах</title>
<meta name="description" content="Гонки, погони и жизнь в горах Дагестана. Играй с друзьями в одном селе.">
<meta property="og:title" content="Кубачи RP">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:description" content="Гонки, погони и жизнь в горах Дагестана. Играй с друзьями в одном селе.">
<meta property="og:image" content="https://delo-10-10-seven.vercel.app/kubachi/cover-crew.jpg">
<meta property="og:image:width" content="1280"><meta property="og:image:height" content="720">
<meta property="og:image:alt" content="Кубачи RP. Огни башни и вечерняя дорога через село">
<meta name="twitter:card" content="summary_large_image">
<script async src="https://telegram.org/js/telegram-web-app.js?65" onload="window.KubachiTG?.attach()"></script>
${['atlas','people','d7_7','rooms','../circle/square'].map(k=>'<link rel="preload" as="fetch" crossorigin="anonymous" href="highland/'+k+'.kz?v='+(k==='atlas'?'garage3':'15')+'">').join('')}
<script>
  (()=>{
    const a=new URLSearchParams(location.search),b=new URLSearchParams(location.hash.slice(1));
    const token=a.get('tgWebAppStartParam')||b.get('tgWebAppStartParam')||new URLSearchParams(b.get('tgWebAppData')||'').get('start_param');
    if(token==='wedding'||/^dance_/.test(token||'')){
      const link=document.createElement('link');link.rel='preload';link.as='fetch';link.crossOrigin='anonymous';link.href='circle/circle.kz?v=15';document.head.append(link);
    }
  })();
</script><style>${css}</style></head><body><div id="game" inert><canvas id="land"></canvas>
<section id="arrival" hidden><div><span class="over">Кубачи</span><h2></h2><progress max="100"></progress><p></p><button hidden>На площадь</button></div></section>
<div id="tags"></div><main id="play" hidden></main><div id="day" hidden></div><div id="notify" hidden role="status"></div>
</div>
<section id="boot" aria-label="Заставка Кубачи">
  <video playsinline webkit-playsinline preload="auto" disablepictureinpicture aria-label="Кубачи"></video>
  <button id="introAudio" class="audible" aria-label="Выключить звук"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="off" d="m16 10 5 5m0-5-5 5"/><path class="on" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg><span hidden>Включить звук</span></button>
  <button id="introPlay" hidden>Смотреть ролик</button>
  <button id="introSkip" hidden>Пропустить<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 3v10l8-5zM12 3h2v10h-2z"/></svg></button>
  <p role="status" hidden>Загружаем село…</p><button id="introRetry" hidden>Повторить</button>
</section>
${js('village/intro')}
<script>window.KubachiBulletins=${safe(JSON.stringify(bulletins))};</script>
<script>${safe(read('server/village_rules.mjs').replace('export const VillageRules','window.VillageRules'))}</script>
<script>${safe(read('server/festival_rules.mjs').replace('export const FestivalRules','window.FestivalRules'))}</script>
<script>${safe(read('server/mayak_track.mjs').replace('export const MayakTrack','window.MayakTrack'))}</script>
<script>${safe(read('server/shuttle.mjs').replace(/^import .*$/m,'').replace('export const Shuttle','window.Shuttle'))}</script>
<script>${safe(read('server/road_builder.mjs').replace('export const RoadBuilder','window.RoadBuilder'))}</script>
<script>${safe(read('server/race_garage.mjs').replace('export const RaceGarage','window.RaceGarage'))}</script>
<script>${safe(read('server/night_road.mjs').replace('export const NightRoad','window.NightRoad'))}</script>
<script>${safe(read('server/race_sim.mjs').replace("import {NightRoad as N} from './night_road.mjs';","").replace("import {RaceGarage as R} from './race_garage.mjs';","").replace('export const RaceSim=(()=>{','window.RaceSim=(()=>{const R=window.RaceGarage,N=window.NightRoad;'))}</script>
<script>${safe(read('server/cup_routes.mjs').replace('export const CupRoutes','window.CupRoutes'))}
${safe(read('server/race_spec.mjs').replace('export const RaceSpec','window.RaceSpec'))}</script>
${js('vendor/three.min')+js('vendor/fflate.min')+js('village/road_sound')+js('village/car_radio')+js('village/eagles')+modules.map(f=>js('village/'+f)).join('\n')}
<script>for(const s of document.scripts)if(s.textContent.length>16000)s.textContent='';</script></body></html>`;
  write(out,html);console.log(out,html.length);
}
