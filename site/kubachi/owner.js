import {post} from './api.js';
import {mapLink} from './map.js';
const $=s=>document.querySelector(s),tg=window.Telegram?.WebApp;
tg?.ready();tg?.expand();
const init=tg?.initData||new URLSearchParams(location.hash.slice(1)).get('tgWebAppData')||'';
const request=q=>post({...q,init});
const devices={ios:'iPhone или iPad',android:'Android',computer:'Компьютер',other:'Другое устройство'};
const node=(tag,text,cls)=>{
  const el=document.createElement(tag);el.textContent=text||'';if(cls)el.className=cls;return el;
};
function link(title,url){
  const a=node('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function item(row){
  const b=row.body,place=!!b.name;
  const div=node('section','','response');
  const date=new Date(row.created).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'});
  div.append(node('p','№ '+row.id+' · '+date+' МСК','eyebrow'),
    node('h2',place?b.name:(b.score?'Оценка '+b.score+' из 5':'Игра не открылась')));
  if(place){
    div.append(node('p',b.lat+', '+b.lon),link('Показать на карте ↗',mapLink(b)));
    if(b.album&&new URL(b.album).protocol==='https:'){
      const p=node('p');p.append(link('Альбом на '+new URL(b.album).hostname+' ↗',b.album));div.append(p);
    }
  }else if(b.device)div.append(node('p',devices[b.device]));
  if(b.favorite)div.append(node('p','Запомнилось — '+b.favorite));
  if(b.note)div.append(node('p',(place?'':'Что поправить — ')+b.note));
  if(b.contact)div.append(node('p','Для связи — '+b.contact));
  const controls=node('div','','actions'),gallery=node('div'),notice=node('p','','error');
  const status=node('select');
  status.setAttribute('aria-label','Статус № '+row.id);
  for(const [key,val] of [['new','Новое'],['seen','Просмотрено'],['done','Готово']])status.add(new Option(val,key));
  status.value=row.status;
  async function run(btn,fn){
    btn.disabled=true;notice.textContent='';
    try{await fn()}catch(err){notice.textContent=err.message;status.value=row.status}
    finally{btn.disabled=false}
  }
  status.onchange=()=>run(status,async()=>{
    await request({op:'status',id:row.id,status:status.value});
    row.status=status.value;
    if($('#status').value!=='all')await load(false);
    else $('#stats').textContent='Статус сохранён. Обновите список для пересчёта.';
  });
  controls.append(status);
  if(row.count){
    const show=node('button','Фото · '+row.count);
    show.onclick=()=>run(show,async()=>{
      if(gallery.childElementCount){gallery.replaceChildren();show.textContent='Фото · '+row.count;return}
      const {photos}=await request({op:'photos',id:row.id});
      photos.forEach((s,i)=>{
        const img=new Image();img.alt='Снимок '+(i+1);img.src='data:image/jpeg;base64,'+s;
        const a=link('Сохранить фото '+(i+1),img.src);
        a.download='kubachi-'+row.id+'-'+(i+1)+'.jpg';
        gallery.append(node('p'),img,a);
      });
      show.textContent='Скрыть фото';
    });
    controls.append(show);
  }
  const remove=node('button','Удалить');
  remove.onclick=()=>run(remove,async()=>{
    if(!confirm('Удалить ответ № '+row.id+' со всеми снимками навсегда?'))return;
    await request({op:'delete',id:row.id});await load(false);
  });
  controls.append(remove);div.append(controls,notice,gallery);
  return div;
}
let after=0,version=0;
async function load(more){
  const v=++version;
  $('#more').hidden=true;$('#message').textContent='Загружаю…';
  if(!more){after=0;$('#items').replaceChildren()}
  try{
    const data=await request({op:'list',kind:$('#kind').value,status:$('#status').value,after});
    if(v!==version)return;
    $('#message').textContent='';$('#private').hidden=false;$('#fail').hidden=true;
    $('#stats').textContent='Всего '+data.stats.total+' · Новых '+data.stats.fresh+' · Фото в обеих анкетах '+Math.ceil(Number(data.stats.used)/1048576)+' из 200 МБ';
    if(!data.rows.length&&!more)$('#items').append(node('p','Здесь пока нет ответов.'));
    for(const row of data.rows){$('#items').append(item(row));after=row.id}
    $('#more').hidden=!data.more;
  }catch(err){
    if(v!==version)return;
    $('#message').textContent=err.message;$('#fail').hidden=false;
  }
}
$('#kind').onchange=$('#status').onchange=$('#reload').onclick=()=>load(false);
$('#more').onclick=()=>load(true);
load(false);
