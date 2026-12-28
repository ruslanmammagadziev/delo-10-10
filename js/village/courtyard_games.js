// A two-sided gesture. Both people choose an action. No change to a save, a
// car key or a position is ever accepted from another player's pose.
window.KubachiCourtyardGames=function(ui){
  const {p,trip,world,T,b,html,phone,go,close,toast,ping,h,cars}=ui;
  const games=[
    ['Ведро воды','С какой стороны плеснуть?','Куда отпрыгнешь?',['Слева','По центру','Справа'],['Влево','На месте','Вправо']],
    ['Вытолкни из круга','Выбери приём','Выбери ответный приём',['Подсечка','Захват','Уворот']],
    ['Чьи ключи?','Куда спрячешь связку?','Где искать связку?',['В кулаке','За спиной','В рукаве']],
    ['Лезгинка','Позови в круг. Во время танца нажми «Снимок».','Потанцуем вместе?',['Позвать'],['Выйти в круг']],
    ['Дай порулить','У общего гаража предложи другу поменяться машинами на одну поездку.','Согласен обменяться на одну поездку?',['Предложить'],['Взять ключи']]
  ];
  const rules=['Если друг угадает направление струи, то промокнет. Шагни в сторону, чтобы остаться сухим.',
    'Удержись в круге. Подсечка сильнее захвата, захват ловит уворот, уворот спасает от подсечки.',
    'Угадай с первой попытки. Играем с запасным брелоком, настоящие ключи остаются у владельца.',
    'Оба игрока могут закончить танец движением. Снимок сохранится в игровом телефоне.',
    'Встретьтесь у общего гаража. Только серийные машины из личного гаража. Владельцы, деньги и пробег не меняются. Вышел из машины — вернул ключи.'];
  const peer=id=>trip.state?.peers.find(v=>v.pid===id),me=()=>trip.state?.me;
  const range=u=>Math.hypot(u.x-p.x,u.z-p.z);
  const local=()=>!ui.blocked()&&p.car<0&&!p.action&&!p.orchardSeat&&!p.sitting&&!p.hit;
  const ready=u=>u&&u.car<0&&!u.ride&&!u.inside&&!u.reaction&&!u.orchardSeat&&!u.action&&range(u)<6.2&&local();
  const valid=s=>s&&s.at+25000>trip.now()&&s.at<trip.now()+1500;
  let seen=0,start=0,ended=0,last,signal,water,view,draft,room,swap;
  function incoming(){
    return !p.spark&&trip.state?.peers.find(u=>u.spark?.to===me()&&!u.spark.echo&&u.spark.at!==ended&&valid(u.spark)&&ready(u));
  }
  const page=(name,body,back='friends')=>phone.page('fun',name,'<div class="clans">'+body+'</div>',back);
  const word=s=>'<div class="cl-kicker">'+html(s)+'</div>';
  const btn=(id,s,main=false,off=false)=>b('fun:'+id,s,main?'main':'',off);
    // These are reusable view props. Borrow the actors' render poses only for
  // world.draw(), then restore the coordinates used by physics and networking.
  let bucket,fob,circle,denial=0,rendered;
  function prop(keys){
    const group=new T.Group();
    function part(geometry,color,x,y,z){
      const o=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.36,metalness:.18}));
      o.position.set(x,y,z);group.add(o);return o;
    }
    const ring=(r,w,y,color)=>part(new T.TorusGeometry(r,w,8,36),color,0,y,0);
    if(keys){
      ring(.072,.009,.08,0xffdb70);
      for(const d of [-1,1]){
        const key=part(new T.BoxGeometry(.033,.159,.014),d<0?0xffcd6a:0xe9ebea,d*.036,-.052,0);
        key.rotation.z=d*.34;
        part(new T.BoxGeometry(.05,.024,.016),0xffdc92,d*.081,-.107,0);
        part(new T.BoxGeometry(.04,.014,.016),0xffdc92,d*.082,-.071,0);
      }
      part(new T.BoxGeometry(.107,.112,.053),0x212534,0,.033,.016);
      part(new T.BoxGeometry(.066,.065,.01),0xfaba3b,0,.039,.048).rotation.z=Math.PI/4;
    }else{
      part(new T.CylinderGeometry(.164,.123,.285,32),0x869ba5,0,0,0);
      part(new T.CylinderGeometry(.161,.16,.012,32),0x439aba,0,.149,0);
      for(const y of [.14,-.121,-.09])ring(y>0?.166:.131,.009,y,0xd1d8da).rotation.x=Math.PI/2;
      part(new T.TorusGeometry(.164,.008,8,32,Math.PI),0x434752,0,.103,0);
      part(new T.BoxGeometry(.124,.032,.035),0x542a1b,0,.264,0);
    }
    world.scene.add(group);return group;
  }
  function set(s){
    room=trip.state?.room;p.spark=s;trip.send();
  }
  function stop(){
    if(p.spark){ended=p.spark.at;set(null)}
    if(water)water.visible=false;
    start=0;swap=null;
  }
  function menu(){
    if(!trip.state?.peers.length)return go('friends');
    const invite=incoming();
    if(invite)return select(invite,invite.spark.kind,true);
    if(p.spark)return page('Дворовые игры',word(games[p.spark.kind][0])+
      '<p>'+(start||p.spark.go?'Игра началась':p.spark.echo?'Ответ отправлен':'Ждём ответ друга')+'</p>'+btn('stop','Закончить')+b('close','К игре','main'));
    return page('Дворовые игры','<p>Подойдите друг к другу пешком на улице. Между вами должно быть не больше 6 м.</p>'+
      trip.state.peers.map(u=>btn('who:'+u.pid,html(u.name)+'　·　'+(ready(u)?'Выбрать игру':Math.round(range(u))+' м'),ready(u))).join('')+
      (last?'<article>'+word('Последний раунд')+html(last)+'</article>':''));
  }
  function select(u,k,answer){
    if(!ready(u))return toast('Встаньте рядом на улице, без машины и вне задания');
    if(k===4&&!ui.garage())return toast('Для обмена встретьтесь у общего гаража во дворе');
    const [name,how,ask,a,c=a]=games[k],opts=answer?c:a;
    draft={pid:u.pid,k,reply:answer?u.spark.at:0};
    const swap=k===4;
    page(name,word(u.name)+(swap?'<p>У тебя '+html(cars[h.auto])+(answer?' · у друга '+html(cars[u.spark.pick]):'')+'</p>':'')+
      '<p>'+rules[k]+'</p><article>'+html(answer?ask:how)+'</article>'+
      opts.map((s,i)=>btn('pick:'+i,s,true,swap&&(h.auto>9||h.auto<0||!h.own.includes(h.auto)))).join('')+
      (swap&&h.auto>9?'<p>Для обмена выбери обычную машину в гараже.</p>':'')+(answer?btn('no','В другой раз'):''),answer?'close':'fun:who:'+u.pid);
  }
  function act(id){
    const [,op,x,y]=id.split(':');
    if(op==='menu')return menu();
    if(op==='stop'){stop();close();return}
    if(op==='no'){
      const d=draft;
      if(d?.reply&&peer(d.pid)?.spark?.at===d.reply){
        ended=d.reply;denial=trip.now()+2400;
        set({at:d.reply,to:d.pid,kind:d.k,pick:0,echo:true,no:true,go:0});
      }
      close();return;
    }
    if(op==='photo'){close();return go('phCamera')}
    if(op==='pick'){
      const d=draft,u=d&&peer(d.pid);
      if(!d||p.spark||!ready(u)||d.reply&&(!valid(u.spark)||u.spark.at!==d.reply||u.spark.to!==me()))return menu();
      const pick=d.k===4?h.auto:+x;
      if(d.k===4&&(pick>9||!h.own.includes(pick)))return;
      set({at:d.reply||Math.floor(trip.now()),to:u.pid,kind:d.k,pick,echo:!!d.reply,go:0});
      draft=null;close();if(!d.reply)toast('Приглашение у друга · 25 секунд',900);return;
    }
    const u=peer(x);
    if(!ready(u))return toast('Встаньте рядом на улице, без машины и вне задания');
    if(op==='who')return page('Дворовые игры',word(u.name)+games.map(([s],i)=>btn('game:'+x+':'+i,s+'　›')).join(''),'fun:menu');
    if(op==='game'&&games[y])select(u,+y,false);
  }
  function splash(x,y,z,X,Y,Z,t){
    if(!water){
      const shape=new T.SphereGeometry(1,6,4),skin=new T.MeshBasicMaterial({color:0xa9d9ec,transparent:true,depthWrite:false,opacity:.62});
      water=new T.InstancedMesh(shape,skin,70);water.frustumCulled=false;world.scene.add(water);
    }
    const m=new T.Object3D();water.visible=true;
    for(let i=0;i<70;i++){
      const f=(t-.36-(i%10)*.029)/.71,g=Math.max(0,Math.min(1,f)),r=.035+.17*g,a=i*2.39;
      m.position.set(x+(X-x)*g+r*Math.cos(a),y+1.35+(Y-y)*g+.46*4*g*(1-g)-.25*g+(i%9-5)*.043,z+(Z-z)*g+r*Math.sin(a));
      const size=f>0&&f<1?.009+.013*(i%5)/5:0;m.scale.set(size,size*1.72,size);
      m.updateMatrix();water.setMatrixAt(i,m.matrix);
    }
    water.instanceMatrix.needsUpdate=true;
  }
  function result(k,a,c,other){
    if(k===0)return a===c?'Прямо в цель! Полотенце у чайника.':'Мимо! Зато пыль прибили.';
    if(k===1){
      if(a===c)return 'Одинаковый приём! Реванш?';
      const hostWins=(a+1)%3===c;
      return (hostWins!==p.spark.echo?'Победа за тобой':'Победитель · '+peer(p.spark.to).name)+' · '+games[k][3][hostWins?a:c];
    }
    if(k===2)return (a===c?(p.spark.echo?'Точно! ':'Угадали! '):(p.spark.echo?'Мимо! ':'Не отгадали! '))+['Ключи в кулаке','Ключи за спиной','Ключи в рукаве'][a];
    if(k===3)return 'Красиво! Ещё один круг?';
    return cars[other]+' · вернёшь, когда выйдешь';
  }
  function frame(actors){
    signal=rendered=null;if(water)water.visible=false;
    if(bucket)bucket.visible=false;if(fob)fob.visible=false;if(circle)circle.visible=false;
    const now=trip.now(),s=p.spark;
    if(s?.no){if(now>denial)stop();return}
    if(s?.kind===4&&room===trip.state?.room&&local()){
      const other=peer(s.to),pass=trip.state.swapPass;
      if(pass&&pass.at===s.at&&pass.peer===s.to&&now<pass.ready+12000){
        if(now<pass.ready)return;
        const pad=ui.exchange(other||swap?.peer);stop();
        if(!pad)return toast('Не хватает места для двух машин');
        ui.visit(pad,pass.car);toast(result(4,0,0,pass.car));return;
      }
      if(swap){
        if(now>start+22500||!other||other.spark?.at!==s.at||other.spark?.no||!ready(other)){
          stop();toast('Обмен отменён');
        }
        return;
      }
    }
    if(!s){
      const u=incoming();
      if(u){
        signal=['fun:menu','Ответить'];
        if(seen!==u.spark.at){seen=u.spark.at;ping();toast(u.name+' зовёт · '+games[u.spark.kind][0]+' · нажми «Ответить»',4200)}
      }
      return;
    }
    const u=peer(s.to),o=u?.spark;
    if(room!==trip.state?.room||!ready(u)||!valid(s)&&!start){stop();return}
    if(!s.echo&&o&&o.to!==me()&&valid(o)){stop();toast(u.name+' уже в другой игре');return}
    if(!s.echo&&o?.to===me()&&!o.echo&&valid(o)){
      if(s.at>o.at||s.at===o.at&&me()>u.pid){stop();ended=0;seen=0;toast('Друг тоже зовёт играть. Ответь на приглашение.')}return;
    }
    if(o?.to===me()&&s.at===o.at&&o.no){stop();toast(u.name+' сыграет в другой раз');return}
    const match=o?.to===me()&&s.at===o.at&&o.kind===s.kind&&o.echo!==s.echo;
    if(!start){
      signal=['fun:menu','Игра'];
      if(!match){if(s.echo&&now-s.at>2200)stop();return}
      if(!s.echo&&!s.go){s.go=Math.round(now+(s.kind===4?3500:1100));trip.send()}
      if(s.kind===4){
        if(!ui.garage()||!ui.exchange(u)){stop();toast('Сначала освободите выезд у гаража');return}
        if(s.echo&&o.go&&!s.go){s.go=o.go;trip.send()}
        if(!s.go||s.go!==o.go)return;
      }
      start=s.go||o.go||0;
      if(!start)return;
      ui.clearOffer?.();
    }
    if(!match){stop();return}
    const t=(now-start)/1000,k=s.kind,limit=k===3?11:3.85;
    if(k===4){swap={model:o.pick,peer:u};return}
    if(t<0)return;
    const a=s.echo?o.pick:s.pick,c=s.echo?s.pick:o.pick;
    if(t>=limit){
      stop();return;
    }
    const v=actors.find(x=>x.pid===u.pid);
    if(!v)return;
    const [first,second]=s.echo?[v,p]:[p,v],distance=range(v);
    if(Math.abs(p.speed)>.8){stop();return}
    if(k===3)signal=['fun:photo','Снимок'];
    const y=x=>x.footY??world.ground(x.x,x.z);
    const dx=second.x-first.x,dz=second.z-first.z,az=Math.atan2(dz,dx);
    const X=Math.cos(az),Z=Math.sin(az),cx=(first.x+second.x)/2,cz=(first.z+second.z)/2;
    const mid=(y(first)+y(second))/2;
    const aspect=(globalThis.innerWidth||390)/(globalThis.innerHeight||844);
    const approach=Math.min(1,t/.53,Math.max(0,(3.41-t)/.61));
    const gap=k===1?distance+(.78-distance)*approach*approach*(3-2*approach):distance;
    // Keep an arm's width in the frame past each player, even on a narrow phone.
    const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
    const rush=ease((t-1.09)/.65)*(1-ease((t-2.78)/.7));
    const halfWidth=k===1?Math.max(1.82,gap*.5+.4+1.03*rush):gap*.5+(k===0?.56:.49);
    const depth=Math.max(k===1?5.84:4.15,halfWidth/(aspect*Math.tan(43*Math.PI/360)));
    const gate=ui.outward?.();
    const sign=gate!=null&&Z*Math.cos(gate)-X*Math.sin(gate)<0?-1:1;
    const eye=new T.Vector3(cx+Z*depth*sign,mid+(k===1?3.42:k===0?2.45:1.69),cz-X*depth*sign);
    const aim=new T.Vector3(cx,mid+1,cz);
    view={eye,aim,fov:43};
    const backup=[first,second].map(v=>({a:v.a,x:v.x,z:v.z,argument:v.argument,action:v.action,errandView:v.errandView}));
    first.a=az;second.a=az+Math.PI;p.errandView=view;
    if(k===3){
      first.action=second.action='dance';
    }else{
      const step=ease(t/.53)*(1-ease((t-2.8)/.61));
      const swing=Math.max(0,Math.sin(Math.min(1,t/1.76)*Math.PI));
      const win=k===1?(a===c?0:(a+1)%3===c?1:-1):1;
      first.argument={active:true,beat:t,shove:swing*win};
      second.argument={active:true,beat:t*1.2,shove:-swing*win};
      if(k===1){
        if(!circle){
          circle=new T.Mesh(new T.RingGeometry(.93,.975,72),new T.MeshBasicMaterial({color:0xffdf8d,transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));
          circle.rotation.x=-Math.PI*.5;world.scene.add(circle);
        }
        circle.visible=true;circle.position.set(cx,mid+.046,cz);
        const off=(distance-.78)*.5*step;
        const firstStep=off+(win<0?-1.03:win>0?.49:0)*rush;
        const secondStep=-off+(win>0?1.03:win<0?-.49:0)*rush;
        first.x+=X*firstStep;first.z+=Z*firstStep;second.x+=X*secondStep;second.z+=Z*secondStep;
        first.argument.shove=step*(.66+.23*Math.sin(t*9)+.36*win);
        second.argument.shove=step*(.66-.23*Math.sin(t*9)-.36*win);
      }
      if(k===0){
        const d=(a-1)*.82,side=(c-1)*.82*step;
        second.x+=side*Z;second.z-=side*X;
        bucket??=prop(false);bucket.visible=true;
        bucket.children[1].visible=t<.69;
        bucket.position.set(first.x+X*.36,y(first)+.79+.44*swing,first.z+Z*.36);
        bucket.rotation.order='YXZ';bucket.rotation.y=-az;bucket.rotation.z=-1.52*swing;
        if(t<1.6)splash(bucket.position.x,y(first),bucket.position.z,second.x+(d-side)*Z,y(second),second.z-(d-side)*X,t);
      }
      if(k===2){
        const reveal=ease((t-1.11)/.66),u=a===c?reveal:0;
        fob??=prop(true);fob.visible=t<.42||t>1.11;
        const pos=(1-u)*.39+u*(distance-.39);
        fob.position.set(first.x+X*pos+Z*.132,y(first)+1.08+.36*reveal+.095*Math.sin(6*t),first.z+Z*pos-X*.132);
        fob.rotation.y=-az+.24*Math.sin(t*7);fob.rotation.z=.31*Math.sin(t*5);
        if(t>1.17)(a===c?second:first).action='wave';
      }
    }
    if(t>1.52&&ended!==s.at){last=result(k,a,c,o.pick);ended=s.at;toast(last);ping()}
    rendered={pid:v.pid,x:v.x,z:v.z,footY:v.footY,inside:0};
    return ()=>{Object.assign(first,backup[0]);Object.assign(second,backup[1])};
  }
  return {act,frame,prompt:()=>signal,label:u=>rendered?.pid===u.pid?rendered:u};
};
