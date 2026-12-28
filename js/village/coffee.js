// Markharai uses room 10. Seats follow the authored tables in craft.py.
window.KubachiCoffee=(()=>{
  const {sin,cos,PI,hypot,atan2}=Math;
  const drinks=[null,['Эспрессо',15],['Капучино',25],['Кофе с урбечем',35]];
  const tales=[
    ['Папаха на вынос','Пальтар оставил на стойке папаху. Изнутри кто-то просит два сахара.',
      ['Заглянуть внутрь','Телефон! Это Расул! Спрашивает, в папахе хоть связь ловит?',0],
      ['Принести сахар','Из-под стойки вылез второй пальтар. За обслуживание оставил чаевые.',2]],
    ['Портрет в пенке','Айшат нарисовала на кофе башню. Камиль уверяет, что это его профиль.',
      ['Повернуть чашку','Теперь это башня с усами. Камиль попросил фото на паспорт.',2],
      ['Попросить автограф','Камиль расписался корицей. Теперь в меню есть «Камиль с собой».',5]],
    ['Серебряная ложка','На ложке выгравировано «Вернуть до свадьбы». На обороте — вчерашнее число.',
      ['Позвать мастера','Шамиль смеётся. Он специально пометил свою ложку, чтобы никто не брал.',6],
      ['Спросить Патимат','Патимат забрала ложку. «Наконец-то! Осталось найти сервиз».',7]],
    ['Кофе на слух','Во дворе сигналят в такт музыке. Бариста объявляет конкурс на лучшую партию ударных.',
      ['Стучать ложкой','Мадина подхватила ритм. На улице уже требуют второй куплет.',3],
      ['Дирижировать','По взмаху руки сигналить перестали. Оказывается, ждали, когда ты выйдешь.',1]],
    ['Секретный заказ','Мурад просит передать записку человеку в маске. За окном уже три одинаковых пальтара.',
      ['Прочитать вслух','«Мам, я поел». Все трое одновременно кивнули.',8],
      ['Позвать по имени','На «Расул!» обернулись все трое, бариста и один водитель.',0]],
    ['Битва за счёт','Рамазан и Ахмед уже пять минут спорят, кто заплатит за столик. Чек давно оплачен.',
      ['Показать чек','«Тогда за следующий!» Теперь они спорят о завтрашнем завтраке.',4],
      ['Предложить ничью','Оба оставили чаевые. Бариста просит тебя заходить каждый день.',1]]
  ];
  const center=table=>table===1?2.707:-2.707;
  const seats=[[-.773,0,0],[.773,0,PI],[0,.956,-PI/2],[0,-.956,PI/2]];
  function seat(u,index){
    const [dx,dz,a]=seats[index];
    u.ix=-.1+dx;u.iz=center(u.cafe.table)+dz;u.a=a;u.speed=0;u.run=false;u.sitting=true;
  }
  // A trip has at most four people. All clients assign seats from the same
  // roster, even when two players sit down on the same network tick.
  function arrange(p,peers,me){
    if(p.inside!==10)return;
    const id=u=>u===p?me:u.pid;
    for(const u of [p,...peers])if(u.inside===10&&u.cafe?.table){
      const others=peers.filter(v=>v.inside===10&&v.cafe?.table===u.cafe.table);
      if(p.cafe?.table===u.cafe.table)others.push(p);
      seat(u,others.filter(v=>id(v)<id(u)).length);
    }
  }
  function game({publicWorld=()=>null,p,h,voice,data,trip,residents,b,html,row,list,para,sheet,close,toast,save,friend,ping,cam,el}){
    let served=0,returnYaw=0,next=0,announced=0,storyTime=0;
    const seen=new Map();
    const now=()=>trip.songTime()??Date.now()/1000;
    const company=()=>trip.state?.peers.filter(u=>u.inside===10&&u.cafe)??[];
    const seated=()=>company().filter(u=>u.cafe.table===p.cafe.table);
    const name=u=>html(u.heroName||u.name);
    const send=()=>{close();trip.send()};
    function enter(){
      p.cafe={table:0,drink:0,round:0,reply:0};p.sitting=false;
      served=announced=0;next=performance.now()+8500;
    }
    function leave(){delete p.cafe;delete p.sitting;delete p.sip;served=0;seen.clear()}
    // Public tables share only the four physical chairs. No names, orders,
    // payments or story choices enter the private company's protocol.
    function publicSeats(table){
      return (publicWorld()?.people||[]).filter(({net:u})=>u.inside===10&&u.sitting&&(u.iz>0?1:2)===table);
    }
    function chooseChair(table){
      const live=publicWorld(),occupied=publicSeats(table);
      if(!live)return 0;
      const chosen=occupied.map(({pid,net:u})=>({pid,index:seats.findIndex(([dx,dz])=>
        hypot(u.ix+.1-dx,u.iz-center(table)-dz)<.55)}));
      // Existing sitters keep their chair. Only a simultaneous claim needs a tie-break.
      if(p.sitting&&p.cafe.table===table&&p.cafe.chair!=null&&
        !chosen.some(k=>k.index===p.cafe.chair&&k.pid<live.seat))return p.cafe.chair;
      const from=[live.seat,...live.people.map(u=>u.pid)].sort().indexOf(live.seat)%4;
      return [0,1,2,3].map(i=>(i+from)%4).find(i=>!chosen.some(k=>k.index===i))??-1;
    }
    function arrangeHere(peers){
      if(!publicWorld())return arrange(p,peers,trip.state?.me||'');
      if(!p.cafe.table)return;
      const chair=chooseChair(p.cafe.table);
      if(chair===-1){
        p.cafe.table=0;p.sitting=false;delete p.cafe.chair;p.ix=-.1;p.iz=0;
        cam.yaw=returnYaw;toast('Все места заняты. Попробуй другой столик');return;
      }
      p.cafe.chair=chair;seat(p,chair);
    }
    function sit(table){
      if(p.cafe.sip){close();return}
      if(publicWorld()&&chooseChair(table)<0)return toast('Все места заняты. Попробуй другой столик');
      delete p.cafe.chair;
      if(!p.cafe.table)returnYaw=cam.yaw;
      p.cafe.table=table;p.cafe.reply=p.cafe.round=0;delete p.cafe.seen;
      p.speed=0;cam.yaw=0;cam.pitch=.015;
      arrangeHere(trip.state?.peers.map(u=>({...u}))||[]);
      next=performance.now()+6000;announced=0;send();
    }
    function stand(){
      if(p.cafe.sip){close();return}
      const side=Math.sign(center(p.cafe.table));
      p.ix=-.1;p.iz=side*1.13;p.a=cam.yaw=returnYaw;
      p.cafe.table=p.cafe.reply=p.cafe.round=0;p.sitting=false;delete p.cafe.chair;send();
    }
    function menu(){
      const {table,drink}=p.cafe;
      const tableButton=i=>{
        if(publicWorld()){
          const n=publicSeats(i).length+(table===i?1:0);
          return b('cafeSit'+i,(table===i?'Вы за столиком ':n>=4?'Занят · столик ':'Сесть · столик ')+i+'　'+n+' / 4','',table===i||n>=4);
        }
        const names=company().filter(u=>u.cafe.table===i).map(name);
        return b('cafeSit'+i,(table===i?'Вы за столиком ':names.length?'К друзьям · столик ':'Сесть · столик ')+i+
          (names.length?'<b>'+names.join(', ')+'</b>':''),names.length?'main':'',table===i);
      };
      sheet('Мархарай',list(
        drink?para(drinks[drink][0]+' · '+(served?'готовим':'заказ готов')):b('cafeOrder','Заказать кофе','main'),
        tableButton(1),tableButton(2),
        table?b('cafeStand','Встать из-за стола'):'',
        b('cafeTale','Истории за кофе'),b('speakCafe','Поговорить с соседями'),b('friends','Друзья из Telegram'),b('business','Дела'),b('outside','На улицу')),'coffeeMenu');
    }
    function order(){
      const gift=!h.coffeeFirst||h.cups>0;
      sheet('Что приготовить?',(gift?para(h.coffeeFirst?'Общий чек · чашка в подарок':'Первая чашка за счёт заведения.'):'')+list(
        ...drinks.slice(1).map(([label,cost],i)=>b('cafeBuy'+(i+1),label+'<b>'+(gift?'В подарок':cost+' ✦')+'</b>','',!gift&&data.silver<cost)),
        b('cafeMenu','К столикам')),'cafe');
    }
    function buy(i){
      if(!drinks[i]||p.cafe.drink||served)return menu();
      const cost=h.coffeeFirst&&!h.cups?drinks[i][1]:0;
      if(data.silver<cost)return order();
      ping();
      served={i,cost,due:performance.now()+2400};
      close();toast('Бариста готовит '+drinks[i][0].toLowerCase()+'…',2200);
    }
    function round(){
      return Math.max(p.cafe.round,...(p.cafe.table?seated().map(u=>u.cafe.round):[]));
    }
    const story=r=>tales[(r-1)%tales.length];
    function start(){
      const c=p.cafe;
      const prior=round();
      c.round=prior?prior%1000000+1:1+(h.coffeeIndex||0);c.reply=0;delete c.seen;announced=c.round;storyTime=performance.now();trip.send();
    }
    // Each side gets a different fragment. A shared receipt requires both
    // responses at this table, on this round. The receipt survives a new round.
    const tickets=[
      ['В трубке просят сахар, а голос идёт из-под стола.','Сложите телефон и сахар.','Расул звонил из соседней папахи. Бариста соединил обе и открыл первую в селе гарнитуру.'],
      ['На перевёрнутой чашке пустая строка.','Один крутит чашку, другой подписывает.','Автограф лёг точно под рисунком. На чеке написано «Башня имени Камиля». Он уже собирает плату за подъём.'],
      ['Под датой мелко выбито «из 12».','Пусть оба позовут хозяйку сервиза.','Патимат разворачивает скатерть. Ещё одиннадцать ложек зашиты в кайму. Это был свадебный тайник.'],
      ['Водитель ждёт сигнала.','Дайте взмах и удар ложкой.','По вашему сигналу во двор въехал оркестр. Водитель оказался тамадой, а вы открыли свадьбу.'],
      ['Пароль состоит из имени и записки.','Назовите имя и прочтите послание.','Из кухни отвечает четвёртый голос. Мама под маской пришла проверить, доел ли Мурад.'],
      ['На чеке две подписи и ни одной суммы.','Оба проверьте чек.','Это бронь на годовщину их дружбы. Бариста записал вас свидетелями и добавил ещё два стула.']
    ];
    let lastTable='';
    const signature=()=>[round(),...seated().map(u=>[u.pid,u.cafe.round,u.cafe.reply,u.cafe.seen].join(':'))].join('|');
    function waiting(r){
      return p.cafe.seen===r&&seated().some(u=>u.cafe.round===r&&u.cafe.reply&&u.cafe.seen!==r&&p.cafe.reply+u.cafe.reply===[3,3,4,3,3,2][(r-1)%6]);
    }
    function receipt(r){
      const c=p.cafe,i=(r-1)%tickets.length;
      if(!c.table||c.round!==r||!c.reply)return false;
      const other=seated().find(u=>u.cafe.round===r&&u.cafe.reply&&c.reply+u.cafe.reply===[3,3,4,3,3,2][i]);
      if(!other)return false;
      if(c.seen!==r){c.seen=r;trip.send()}
      h.cafeTickets||=[];
      if(h.cafeTickets[i]!==h.day){
        h.cafeTickets[i]=h.day;h.cups=(h.cups||0)+1;
        friend(story(r)[other.cafe.reply+1][2],1,tickets[i][2]);save();ping();
        toast('Общий чек · следующая чашка в подарок');
      }
      return true;
    }
    function tale(update=false){
      if(!round())start();
      const c=p.cafe,r=round(),[title,lead,a,b2]=story(r);
      const answered=c.round===r&&c.reply;
      const replies=c.table?seated().filter(u=>u.cafe.round===r&&u.cafe.reply):[];
      lastTable=signature();
      const i=(r-1)%tickets.length,duo=c.table&&seated().length,ok=receipt(r);
      const words=answered?[a,b2][c.reply-1][1]:lead;
      const keep=update&&el?.querySelector('[data-narration]')?.textContent===words;
      sheet(title,(voice&&!voice.captions()?row(b('cafeTale','↻  Айшат · повторить')):'')+'<p data-narration>'+words+'</p>'+
        (answered?'':row(b('cafePick'+(r*10+1),a[0]),b('cafePick'+(r*10+2),b2[0])))+
        replies.map(u=>para(name(u)+' · '+[a,b2][u.cafe.reply-1][0])).join('')+
        (!duo?'':ok?para('<b>Общий чек</b> · '+tickets[i][2]+'<br>Чашек в подарок · '+(h.cups||0)):para('На обороте · '+tickets[i][0]+'<br>'+(replies.length?tickets[i][1]:'Сверьте ответы за столом. Общий чек даёт каждому чашку раз в день.'))+
          (answered?row(b('cafeSwap','Сменить ответ · '+[b2,a][c.reply-1][0])):''))+
        (answered?row(b('close','К столику'),b('cafeNext',waiting(r)?'Печатаем чек…':'Ещё история','main',waiting(r))):''),'cafeTale');
      if(voice){
        const show=hidden=>{
          const node=el.querySelector('[data-narration]');
          if(node?.textContent===words)node.hidden=hidden;
        };
        if(keep){show(!voice.captions()&&voice.busy==='cafe');return}
        voice.speak(5,words,{group:'cafe',start:()=>show(!voice.captions()),fallback:()=>show(false),cancel:()=>show(false)});
      }
    }
    function pick(n){
      const r=Math.floor(n/10),choice=n%10,c=p.cafe;
      if(r!==round()||c.round===r&&c.reply||![1,2].includes(choice))return tale();
      c.round=r;c.reply=choice;const [title,,a,b2]=story(r),reply=[a,b2][choice-1];
      const index=(r-1)%tales.length;
      h.coffeeIndex=(index+1)%tales.length;
      h.coffeeDay||=[];
      if(h.coffeeDay[index]!==h.day){
        h.coffeeDay[index]=h.day;friend(reply[2],1,title+' в Мархарае');h.rep++;
        data.silver+=15;ping();toast(residents[reply[2]].name+' запомнит это · +15 ✦');
      }
      save();trip.send();tale();
    }
    function act(key,n){
      if(!p.cafe)return;
      switch(key){
        case 'cafeMenu':return menu();
        case 'cafeSip':
          if(p.sitting&&p.cafe.drink&&!p.cafe.sip){p.cafe.sip=now();ping();trip.send()}
          return;
        case 'cafeOrder':return p.cafe.drink||served?menu():order();
        case 'cafeBuy':return buy(n);
        case 'cafeSit':if(n===1||n===2)sit(n);return;
        case 'cafeStand':return stand();
        case 'cafeNext':if(!waiting(round()))start();return tale();
        case 'cafeTale':return tale();
        case 'cafeSwap':
          if(p.cafe.round===round()&&p.cafe.reply&&!receipt(round())){
            p.cafe.reply=3-p.cafe.reply;trip.send();
          }
          return tale();
        case 'cafePick':return pick(n);
      }
    }
    function frame(t,peers,opened){
      if(p.inside!==10){if(p.cafe)leave();return}
      if(!p.cafe)enter();
      arrangeHere(peers);
      const time=now();
      for(const u of [p,...peers]){
        if(u.inside!==10)continue;
        const age=u.cafe?.sip?time-u.cafe.sip:3;
        const f=Math.max(0,Math.min(1,age/1.05,(2.8-age)/1.05));
        u.sip=f*f*(3-2*f);
        if(u===p&&p.cafe.sip&&(age>=2.8||age< -1)){
          p.cafe.drink=0;delete p.cafe.sip;trip.send();toast('Спасибо за кофе!');
        }
      }
      if(served&&t>=served.due){
        if(data.silver<served.cost){served=0;toast('Не хватает серебра');return}
        if(!served.cost&&h.coffeeFirst&&h.cups)h.cups--;
        data.silver-=served.cost;h.coffeeFirst=true;save();
        p.cafe.drink=served.i;served=0;trip.send();ping();
        toast('Заказ готов · '+drinks[p.cafe.drink][0]+(p.sitting?'':' · Выбирай столик'));
        if(opened==='coffeeMenu')menu();
      }
      if(p.sitting&&lastTable!==signature()){
        if(opened==='cafeTale')tale(true);
        else{lastTable=signature();receipt(round())}
      }
      if(!opened&&p.sitting){
        for(const u of peers){
          const c=u.cafe;
          if(c?.table!==p.cafe.table||!c.reply||c.round!==round()||seen.get(u.pid)===c.round)continue;
          seen.set(u.pid,c.round);
          toast((u.heroName||u.name)+' · '+story(c.round)[c.reply+1][0]);
        }
        if(!round()&&t>=next){start();announced=0}
        if(round()>announced){
          announced=round();storyTime=t;toast('Истории · '+story(announced)[0]);
        }
      }
    }
    // Walk in from the gravel, pause at the counter, sit, then leave. The
    // same clock drives the two sides of the door and all guests in a trip.
    function visitors(){
      if(p.inside!==10&&(p.inside||hypot(p.x-26,p.z-54)>29))return [];
      const t=now(),list=[];
      function guest(i,ix,iz,a,sitting=false,speed=0){
        const r=residents[i];
        return {pid:'coffee'+i,hero:r.hero,inside:10,car:-1,x:p.x,z:p.z,ix,iz,a,sitting,speed,look:r.look,profile:r.profile};
      }
      if(p.inside===10){
        const barista=guest(5,4.92,.42+.45*sin(t*.65),PI);
        if(served)barista.action='wave';
        list.push(barista,guest(6,2.815,2.707,PI,true),guest(7,-3.594,-2.707,0,true));
        // The prankster stops at the free end of the table, not on a chair.
        const age=(performance.now()-storyTime)*.001;
        if(p.sitting&&announced&&[0,4].includes((announced-1)%tales.length)&&age<12){
          const f=Math.min(1,age/3,(12-age)/3),side=Math.sign(center(p.cafe.table));
          const prank=guest(2,3.83-3.09*f,side*3.99,age>9?0:f<1?PI:-side*2.19,false,f<1?1.03:0);
          prank.hero=5;if(f===1)prank.action='wave';list.push(prank);
        }
      }
      const route=[[0,-4.8,0],[3,-.6,-.36],[5.6,2.97,-.1],[9,2.97,-.1],[10.1,1.27,.63],
        [11.5,1.269,2.707],[24,1.269,2.707],[25.5,1.28,.58],[30,-4.8,0]];
      for(const offset of [0,20]){
        const k=(t+offset)%40,cycle=Math.floor((t+offset+5)/40);
        const i=(offset?[3,8]:[1,4])[cycle%2];
        if(k<30){
          if(p.inside!==10)continue;
          const path=offset?[[0,-4.8,0],[3,-.6,.36],[5.6,2.97,.1],[9,2.97,.1],[12,-2.048,-.61],
            [13.5,-2.048,-2.707],[24,-2.048,-2.707],[25.5,-2.048,-.58],[30,-4.8,0]]:route;
          const j=path.findIndex(q=>q[0]>k),[a,x,z]=path[j-1],[b,X,Z]=path[j];
          const f=(k-a)/(b-a),sit=j===6;
          const npc=guest(i,x+(X-x)*f,z+(Z-z)*f,atan2(Z-z,X-x),sit,hypot(X-x,Z-z)/(b-a));
          if(offset&&sit)npc.a=PI;
          list.push(npc);
        }else if(!p.inside){
          const away=k<35,d=away?k-30:40-k;
          const [x,z,a]=KubachiCafe.approach;
          const u=3.8-d*1.32;
          const lane=.35*Math.min(1,d)*(away?-1:1);
          list.push({...guest(i,0,0,a+(away?PI:0),false,1.32),inside:0,
            x:x+cos(a)*u-sin(a)*lane,z:z+sin(a)*u+cos(a)*lane});
        }
      }
      return list;
    }
    return {act,enter,leave,frame,visitors,get brewing(){return !!served}};
  }
  // Extra chairs and individual orders are room-local and released on exit.
  function furniture(T,room){
    const materials=new Map(),orders=new Map();
    const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(.5,.44,1,20);
    const ring=new T.TorusGeometry(.04,.009,6,16);
    function part(parent,geo,x,y,z,w,h,d,col){
      if(!materials.has(col))materials.set(col,new T.MeshLambertMaterial({color:col}));
      const o=new T.Mesh(geo,materials.get(col));o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
    }
    for(const table of [1,2])for(const side of [-1,1]){
      const z=center(table)+side*.956;
      part(room,cube,-.1,.459,z,.5,.092,.476,0x514138);
      part(room,cube,-.1,.725,z+side*.223,.5,.596,.067,0x514138);
      for(const i of [-1,1])for(const j of [-1,1])
        part(room,cube,-.1+i*.18,.205,z+j*.187,.042,.424,.042,0x674732);
    }
    function order(i){
      const group=new T.Group(),cup=new T.Group();room.add(group);group.add(cup);group.cup=cup;
      const glaze=[0,0xf5f1db,0x33847a,0xa45136][i];
      part(group,cylinder,0,.012,0,.226,.023,.226,glaze);
      part(cup,cylinder,0,.072,0,.148,.108,.148,glaze);
      part(cup,ring,-.072,.074,0,1,1,1,glaze);
      part(cup,cylinder,0,.128,0,.13,.005,.13,[0,0x412419,0xeed5ab,0xa57342][i]);
      if(i>1)part(cup,ring,0,.132,0,.81,.81,.46,0xffefd3).rotation.x=PI/2;
      return group;
    }
    function show(p,peers){
      for(const o of orders.values())o.visible=false;
      let slot=0;
      for(const u of [p,...peers]){
        if(u.inside!==10||!u.cafe?.drink)continue;
        const {drink,table}=u.cafe;
        const key=(table?seats.findIndex(s=>s[2]===u.a)+table*4:slot++)*4+drink;
        if(!orders.has(key))orders.set(key,order(drink));
        const o=orders.get(key);o.visible=true;
        if(table){
          const f=u.sip||0,lift=.24*f;
          o.rotation.y=-u.a;
          o.position.set(u.ix+.51*cos(u.a)-.14*sin(u.a),.819,u.iz+.51*sin(u.a)+.14*cos(u.a));
          o.cup.position.set(-.28*f,lift+.043*sin(f*PI),-.082*f);
          o.cup.rotation.z=.35*f*f;
        }else o.position.set(3.85,.924,.3+slot*.34);
      }
    }
    function dispose(){
      for(const resource of [cube,cylinder,ring,...materials.values()])resource.dispose();
    }
    return {show,dispose};
  }
  return {game,arrange,center,seats,furniture};
})();
