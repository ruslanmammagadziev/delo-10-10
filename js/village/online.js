window.KubachiOnline=function({ctx,people,data,save,panel,board,btn,row,el,wallet,cloud}){
  const {S,scene,toast}=ctx;
  const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  let request=0,friends=[],active=null;
  const model=()=>({timur:1,murad:0,floral:6,aurora:9,pink:19}[data.look]??5);
  function show(body){
    panel('online',row(btn('board','‹ Дневник','tag'),wallet())+
      '<article class="board"><small>Кубачи · Telegram</small><h2>Друзья</h2>'+body+'</article>','wedding');
  }
  function offline(){
    show(cloud.active?'<p>Не удалось загрузить профиль. Закрой игру и открой заново через Telegram.</p>':
      '<p>Для встреч и сохранения на сервере открой игру в Telegram.</p>'+row(btn('net-launch','Открыть Telegram','main')));
  }
  function invitation(){
    if(!cloud.ready)return offline();
    show('<p>Тебя пригласили в гости. После входа вы станете друзьями и увидите имена друг друга из Telegram. Открывать свой дом можно по желанию.</p>'+
      row(btn('net-accept','Войти в гости','main'),btn('board','Позже')));
  }
  async function list(){
    if(!cloud.ready)return offline();
    const n=++request;
    show('<p>Кто сейчас дома?</p>');
    try{
      const r=await cloud.api('friends');
      if(n!==request||el.dataset.mode!=='online')return;
      friends=r.friends;
      show('<p>Открой гостиную и отправь приглашение одному другу. Остальные друзья тоже смогут зайти, пока место свободно. Встреча длится до часа.</p>'+
        row(btn('net-open','Открыть мой дом','main'))+
        '<div class="town-line">Мои друзья · '+friends.length+'</div>'+
        (friends.map((f,i)=>btn('net-visit'+i,'<span>'+safe(f.nick)+'</span><b>'+(f.room?'В гости':'Нет дома')+'</b>','item',!f.room)).join('')||
        '<p>Первый друг появится здесь, когда примет приглашение. Вы увидите имена друг друга из Telegram.</p>')+
        '<div class="town-line">На новоселье</div><p>'+(!data.together?.tea||!data.together?.dance?'Вдвоём сядьте за чай и станцуйте лезгинку. Каждый получит скидку 60 ✦ на одну стройку.':data.farm.usedGrant?'Скидка на стройку использована.':'Скидка 60 ✦ на следующую стройку!')+'</p>'+
        '<p>Открыток · '+(data.keepsakes||0)+(data.together?.tea?' · Чай на двоих ✓':'')+(data.together?.dance?' · Парный танец ✓':'')+'</p>'+
        row(btn('net-list','Обновить'))+'<p data-cloud>'+cloud.label+'</p>');
    }catch{if(n===request&&el.dataset.mode==='online')offline()}
  }
  async function enter(mine,link){
    if(!cloud.ready)return offline();
    const n=++request;
    show('<p>Открываем дверь…</p>');
    try{
      if(mine){
        save();await cloud.flush();
        for(let i=0;i<70&&!cloud.saved&&!cloud.conflict;i++)await new Promise(r=>setTimeout(r,120));
        if(!cloud.saved)throw Error('save');
      }
      if(n!==request||el.dataset.mode!=='online')return;
      const r=await cloud.api(mine?'open':'join',{...link,pose:{x:mine?97.15:98.85,z:1.65,a:mine?1.57:-1.57,model:model()}});
      if(n!==request||el.dataset.mode!=='online'){cloud.api('leave',{room:r.room}).catch(()=>{});return}
      S.farm.connect(session(r));
    }catch(e){
      if(n!==request||el.dataset.mode!=='online')return;
      show('<p>'+(e.message==='closed'?'Ссылка уже использована, место занято или хозяин вышел. Попроси новое приглашение.':
        e.message==='save'?'Сначала нужно сохранить дом. '+cloud.label:'Нет связи с сервером. Попробуй ещё раз.')+'</p>'+row(btn('net-list','К друзьям','main'),btn('settings','Настройки')));
    }
  }
  function session(r){
    let peer=null,avatar=null,act='',until=0,mark=0,timer,done=false,busy=false,error=false;
    let hadGuest=false,shared='',lastGift=0;
    const {room,mine}=r;
    const current=()=>Date.now()<until?act:'';
    function remove(){
      if(!avatar)return;
      avatar.root.removeFromParent();avatar.root.skeleton.dispose();avatar=null;
    }
    function receive(p){
      if(!p){if(peer)toast('Гость вышел');remove();peer=null;return}
      if(!peer||peer.model!==p.model){
        remove();avatar=people.neighbor(p.model,undefined,true);
        avatar.root.name='online:peer';avatar.root.frustumCulled=false;
        avatar.root.position.set(p.x,.37,p.z);scene.add(avatar.root);
      }
      if(!peer)toast(mine?'Гость уже здесь!':'Добро пожаловать!');
      hadGuest=true;peer=p;
      if(p.act==='gift'&&p.mark!==lastGift){
        lastGift=p.mark;
        data.keepsakes=Math.min(999,(data.keepsakes||0)+1);save();
        toast('Тебе подарили открытку! В коллекции '+data.keepsakes,3000);
      }
      if(p.act&&p.act===current()&&['dance','tea'].includes(p.act)&&shared!==p.act){
        shared=p.act;
        data.together||={};
        const first=!data.together[shared];
        data.together[shared]=true;save();
        toast(first&&data.together.tea&&data.together.dance?'Новоселье! Скидка 60 ✦ на стройку':shared==='dance'?'Вместе в такт!':'Чай на двоих · встреча записана',2600);
      }
      if(!current())shared='';
    }
    async function sync(){
      if(done||busy)return;
      busy=true;
      try{
        const res=await cloud.api('sync',{room,mine,pose:{x:S.px,z:S.pz,a:Math.atan2(Math.sin(S.ang),Math.cos(S.ang)),model:model(),act:current(),mark}});
        if(done)return;
        error=false;receive(res.peer);
      }catch(e){
        if(done)return;
        if(e.message==='closed'){toast('Встреча закончилась');list();return}
        error=true;
      }finally{
        busy=false;
        if(!done)timer=setTimeout(sync,document.hidden?6500:error?2600:peer?650:1900);
      }
    }
    function actNow(id,seated){
      if(id==='leave'||id==='dismiss')return list();
      if(id==='invite'){cloud.invite(r.invite);return}
      if(id==='gift'&&!peer)return;
      act=seated?'tea':id==='stand'?'':id;
      mark=Date.now();until=mark+(seated?3600000:id==='dance'?9500:3900);
      if(id==='gift')toast('Открытка отправлена');
      clearTimeout(timer);sync();
    }
    function stop(){
      if(done)return;
      done=true;clearTimeout(timer);remove();active=null;S.onlineDance=false;
      window.removeEventListener('pagehide',stop);
      document.removeEventListener('visibilitychange',wake);
      cloud.api('leave',{room},true).catch(()=>{});
    }
    function wake(){if(!document.hidden){clearTimeout(timer);sync()}}
    const session={...r,action:actNow,stop,
      get closeup(){return peer?.act===current()&&['tea','dance'].includes(current())?current():''},
      blocked(x,z){
        if(!peer||peer.act==='tea')return false;
        const dist=Math.hypot(x-peer.x,z-peer.z);
        return dist<.51&&dist<Math.hypot(S.px-peer.x,S.pz-peer.z);
      },
      start(){
        active=session;
        window.addEventListener('pagehide',stop);
        document.addEventListener('visibilitychange',wake);
        receive(r.peer);sync();
      },
      tick(dt){
        if(S.walking&&act==='dance')act='';
        S.onlineDance=current()==='dance';
        if(current()==='wave')S.waveT=.25;
        if(!peer||!avatar)return;
        const {root,anim}=avatar,p=peer,k=1-Math.exp(-6*dt);
        const dx=p.x-root.position.x,dz=p.z-root.position.z;
        const seated=p.act==='tea';
        root.position.x+=dx*k;root.position.z+=dz*k;root.position.y=seated?.21:.37;
        root.rotation.y+=Math.atan2(Math.sin(p.a-root.rotation.y),Math.cos(p.a-root.rotation.y))*k;
        anim.update(dt,{speed:seated?0:Math.min(3.6,Math.hypot(dx,dz)*5),waving:p.act==='wave'||p.act==='gift',sitting:seated,sitPose:'chair'});
        if(p.act==='dance')KubachiLezginka.pose(anim.bones,Date.now()/500,p.model<2);
      },
      controls(button,seated){
        const line=error?'Переподключение…':peer?safe(peer.name)+' · '+({tea:'за чаем',dance:'танцует',gift:'дарит открытку',wave:'приветствует'}[peer.act]||'в гостиной'):hadGuest?'Друг вышел':'Ждём друга';
        return '<div class="farm-rooms live-room"><span>'+line+'</span>'+
          (mine&&!hadGuest?button('invite','Позвать в Telegram','chosen'):'')+button('leave','Выйти')+'</div><nav>'+
          button('wave','Привет','',seated)+button('tea',seated?'Встать':'Чай',seated?'chosen':'')+
          button('dance','Лезгинка',current()==='dance'?'chosen':'')+button('gift','Открытка','',!peer||seated)+'</nav>';
      }};
    return session;
  }
  function click(id){
    if(id==='launch')return window.open('https://t.me/kubachi_rp_bot?startapp','_blank','noopener');
    if(id==='list')return list();
    if(id==='accept')return enter(false,{invite:cloud.invitation});
    if(id==='open')return enter(true,{});
    if(id.startsWith('visit'))return enter(false,{room:friends[Number(id.slice(5))]?.room});
  }
  return {click,invitation,get active(){return !!active}};
};
