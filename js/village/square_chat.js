// A window onto the persistent inbox. Updating the log never remounts the
// composer, steals keyboard focus or writes into a different conversation.
window.KubachiSquareChat=function({cloud,seat,byId,html,entry,button,toast,opened,announce,show,hideAlert}){
  let current,latest=0,publicSeen=0,unread=[],notified=new Set(),banner=false,available=false;
  const api=data=>cloud.api('square',{seat:seat(),...data});
  function reset(){current=null;latest=publicSeen=0;unread=[];notified.clear();banner=available=false}
  function receive(v){
    if(!v.square)return;
    if(!available)publicSeen=v.latest;
    available=true;latest=v.latest;unread=v.unread||[];
    const c=current;
    if(c&&opened()&&c.box.isConnected&&c.page!=='rooms'){
      const alert=unread.find(n=>n.thread===c.ref||n.seat&&n.seat===c.peer);
      const reconnect=c.ref&&!c.pub&&!c.online&&Date.now()>c.retryAt;
      if(c.pub&&latest>c.version||alert&&Number(alert.id)>c.version||c.peer&&!byId(c.peer)&&c.online||reconnect)read(c);
    }
    const n=unread.find(m=>m.seat&&byId(m.seat)&&!notified.has(m.id));
    if(n){notified.add(n.id);if(notified.size>100)notified.delete(notified.values().next().value);announce(byId(n.seat))}
    banner=latest>publicSeen;
  }
  function tabs(){
    return '<div class="lv-duo">'+button('commons','Чат села'+(banner?' •':''),banner?'lv-new':'')+
      button('rooms','Личные'+(unread.length?' · '+unread.length:''),unread.length?'lv-new':'')+'</div>';
  }
  const valid=c=>current===c&&opened()&&c.box.isConnected;
  async function rooms(c){
    if(c.pending)return;
    c.pending=true;
    try{
      const data=await api({action:'rooms',offset:c.offset});
      if(!valid(c))return;
      const list=data.rooms.map(r=>entry('thread:'+r.ref,r.name,(r.mine?'Ты · ':'')+r.body.slice(0,56),'hero',r.unread?'lv-new':'')).join('');
      c.box.innerHTML=button('list','‹ В село','lv-sub')+(list||'<p class="lv-note">Нажми на имя над игроком, чтобы начать переписку.</p>')+
        (c.offset?button('prevRooms','Назад'):'')+(data.rooms.length===60?button('nextRooms','Дальше'):'');
    }catch{if(valid(c))c.box.innerHTML=button('list','К игрокам')+button('refreshMail','Обновить')}
    finally{c.pending=false}
  }
  function render(c,older){
    const {box,rows}=c,log=box.querySelector('#lv-log');
    const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<54,old=log.scrollHeight;
    box.querySelector('.lv-head strong').textContent=c.pub?'Все игроки':c.title;
    const clock=stamp=>new Date(stamp*1000).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    const content=(c.more?button('older','Предыдущие сообщения','lv-sub'):'')+rows.map(n=>{
      const link=c.pub&&!n.mine&&byId(n.peer);
      const name=c.pub?(n.mine?'Ты':html(n.name))+' · ':'';
      return '<div class="lv-bubble'+(n.mine?' mine':'')+'">'+(link?'<button class="lv-author" data-go="lv:person:'+n.peer+'">'+name+clock(n.stamp)+' ›</button>':'<small>'+name+clock(n.stamp)+'</small>')+
        '<div dir="auto">'+html(n.body)+'</div></div>';
    }).join('');
    log.innerHTML=content||'<p>'+(c.pub?'Начни разговор на площади.':'Поздоровайся или договорись о встрече.')+'</p>';
    if(older)log.scrollTop+=log.scrollHeight-old;
    else if(atEnd||rows.at(-1)?.mine||!c.rendered)log.scrollTop=log.scrollHeight;
    c.rendered=true;
    box.querySelector('.lv-info').textContent=c.pub?'Видно всему селу · последний час':c.offline?'Сейчас не в сети · прочтёт при входе':c.online?'Личный чат · история сохраняется':'Собеседник не в сети · история сохранена';
    box.querySelector('#lv-write input').disabled=!(c.online||c.offline);
  }
  async function read(c,text='',older=false){
    if(!valid(c)||c.pending)return;
    c.pending=true;
    const form=c.box.querySelector('form'),input=form.querySelector('input');
    form.querySelector('button').disabled=true;
    try{
      const requested=latest;
      const r=await api({action:text?'post':'history',peer:c.peer,ref:c.ref,text,before:older?c.rows[0]?.id:undefined});
      if(!valid(c))return;
      c.ref=r.ref;c.title=r.title;c.online=r.online;c.offline=!!r.offline;
      c.peer=r.peer||c.peer;c.retryAt=Date.now()+6500;
      if(text&&input.value.trim()===text)input.value='';
      if(older){c.rows=r.messages.concat(c.rows);c.more=r.more}
      else{
        const first=r.messages[0]?.id;
        const keep=first&&c.rows.some(n=>n.id===first)?c.rows.filter(n=>n.id<first):[];
        if(!keep.length)c.more=r.more;
        c.rows=keep.concat(r.messages);c.version=c.rows.at(-1)?.id||0;
        if(c.pub){c.version=Math.max(c.version,requested);publicSeen=Math.max(publicSeen,c.version);banner=latest>publicSeen}
        else unread=unread.filter(n=>n.thread!==c.ref);
      }
      render(c,older);
    }catch(e){
      if(!valid(c))return;
      if(e.message==='expired'){
        c.online=c.offline=false;c.retryAt=Infinity;c.rows=[];render(c,false);
        c.box.querySelector('#lv-log').innerHTML='<p>Разговор сейчас недоступен.</p>';
      }else{
        if(!c.rendered)c.box.querySelector('#lv-log').innerHTML=button('refreshMail','Попробовать ещё раз');
        toast(e.message==='later'?'Подожди немного перед отправкой':'Нет связи. Попробуй ещё раз');
      }
    }finally{c.pending=false;form.querySelector('button').disabled=!(c.online||c.offline)}
  }
  function draw(box,page,id){
    if(!available||!['rooms','commons','thread','chat'].includes(page)){current=null;return false}
    if(current?.box===box&&current.page===page&&current.id===id)return true;
    hideAlert();
    const c=current={box,page,id,peer:page==='chat'?id:undefined,pub:page==='commons',rows:[],offset:0,version:0,
      ref:page==='thread'?id:page==='commons'?'square':undefined};
    if(page==='rooms'){box.innerHTML='<p class="lv-note">Открываем переписки…</p>';rooms(c);return true}
    box.innerHTML='<div class="lv-head">'+(c.peer?button('person:'+id,'‹ Профиль'):button('list','‹ В село'))+
      '<strong dir="auto"></strong>'+button(c.pub?'rooms':'list',c.pub?'Личные':'Все')+'</div>'+
      '<div id="lv-log" role="log" aria-live="polite"><p>Загружаем сообщения…</p></div>'+
      '<form id="lv-write"><input aria-label="Сообщение" maxlength="240" autocomplete="off" placeholder="'+(c.pub?'Напиши всему селу':'Напиши сообщение')+'" enterkeyhint="send">'+
      '<button type="submit" class="main">Отправить</button></form><small class="lv-info"></small>';
    box.querySelector('form').onsubmit=e=>{e.preventDefault();const text=box.querySelector('input').value.trim();if(text&&(c.online||c.offline))read(c,text)};
    read(c);return true;
  }
  function act(op){
    const c=current;
    if(!c||!valid(c))return;
    if(op==='older')return read(c,'',true);
    if(c.page==='rooms'){
      c.offset=Math.max(0,c.offset+(op==='nextRooms'?60:op==='prevRooms'?-60:0));
      return rooms(c);
    }
    return read(c);
  }
  return {reset,receive,draw,act,tabs,has:id=>unread.some(n=>n.seat===id),get count(){return unread.length},get available(){return available}};
};