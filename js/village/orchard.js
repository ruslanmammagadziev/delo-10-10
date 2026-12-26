// The sheet selects a part of the garden. Each task then gets a short
// control strip over a live view, leaving the tree or grill unobstructed.
window.KubachiGarden=function({p,data,trip,court,el,b,html,panel,row,list,para,save,ping,toast,
  getPage,near,atMarket,sit,close,place,peers,travel,resetHeight}){
  const F=KubachiFruit;
  const state=()=>trip.state?p.shared:data.farm;
  const now=()=>Date.now()+(trip.state?p.courtClock||0:0);
  const amount=()=>trip.state?p.shared?.cash||0:data.silver;
  const weight=g=>F.basket(g).reduce((a,n)=>a+n,0);
  const coin=n=>n+' ✦',left=stamp=>Math.max(0,Math.ceil((stamp-now())/1000));
  const placeNames=['У дома','За столом','У склона'];
  let chosen='trees',pending=false,seen='',prev=null,message='',expires=0,identity;
  const task=(cmd,label,off=false,cls='main')=>b('fruit:'+cmd,label,cls,pending||off);
  const area=()=>chosen==='sale'?atMarket():near();
  function goTo(k){
    const grill=k===3;
    const [x,z]=grill?F.grill:F.sites[k];
    // Four spots around a single object. Keep the side facing the camera
    // clear until both profile positions are filled.
    const poses=[[.78,.07],[-.79,.04],[0,-.87],[0,.96]].map(([dx,dz])=>{
      const u=dx*(grill?1.21:1);
      if(grill&&dx)dz=.295;
      return KubachiPlot.world(x+u,z+dz,Math.atan2(grill&&dx?-.061:-dz,-u));
    });
    const list=peers().filter(q=>!q.stale&&!q.inside);
    const slot=trip.state?[trip.state.me,...list.map(q=>q.pid)].sort().indexOf(trip.state.me):0;
    const free=poses.map((_,i)=>poses[(i+slot)%poses.length]).find(([x,z])=>
      !list.some(q=>Math.hypot(q.x-x,q.z-z)<.71));
    if(free){place(...free);resetHeight()}
  }
  function open(k){
    if(pending)return;
    if(k==='sale'?!atMarket():!near())return;
    if(Number.isInteger(k)&&k!==p.gardenView)goTo(k);
    chosen=k;message='';identity=trip.state?.room;
    panel('fruit','');draw();
  }
  function draw(){
    const doc=state(),g=doc?.grove,coins=amount(),t=now();
    const common=!!trip.state;
    const info=(p.pail?'Вода '+p.pail+'/3 · ':'')+(common?'Общий сад':'Мой сад')+' · '+coin(coins);
    const hint=expires>Date.now()&&(!prev||prev===doc)?message:'';
    if(!hint)message='';
    const isView=Number.isInteger(chosen);
    p.gardenView=isView?chosen:null;
    prev=doc;el.dataset.mode=isView?'horticulture':'sheet';
    const back=b('teaMenu','В сад','',pending);
    const bar='<div class="bar"><span class="over">'+info+'</span>'+b('close','×')+'</div>';
    const shell=(name,body)=>'<section class="sheet">'+bar+'<h2>'+name+'</h2>'+body+(hint?para(html(hint)):'')+'</section>';
    const strip=(name,sub,controls)=>'<section class="sheet grow-strip">'+bar+'<h2>'+name+'</h2><p>'+html(hint||sub)+'</p><div class="grow-choices">'+controls+'</div></section>';
    const bag=weight(g),worth=F.value(g);
    let content;
    if(!doc)content=shell('Открываем сад…',para('Сверяемся с хозяином двора'));
    else if(chosen==='sale'){
      const rows=F.basket(g).map((n,i)=>n?'<div class="item">'+F.varieties[i].fruit+' · '+n+' кг <b>'+coin(n*F.varieties[i].rate)+'</b></div>':'');
      content=shell('Базарная площадь',(bag?list(...rows):para('Корзина пуста. Загляни за следующим урожаем.'))+
        para(common?'Выручка пойдёт в общую кассу двора.':'Выручка пополнит твой кошелёк.')+
        row(b('orchard','Вернуться в сад','',pending),bag?task('sell','Продать за '+coin(worth)):''));
    }else if(chosen==='trees'){
      const due=left(g?.next||0);
      const trees=placeNames.map((where,i)=>{
        const tree=g?.trees?.[i],n=left(tree?.ready||0);
        const label=!tree?'Посадить':!tree.ready?p.pail?'Полить':'За водой':n?n+' с':'Собрать';
        return task('site'+i,(tree?F.varieties[tree.kind].tree+' · '+where.toLowerCase():where)+'<b>'+label+'</b>',false,'');
      });
      content=shell('Фруктовый сад',list(...trees,task('old','Старые яблони<b>'+(due?due+' с':'Собрать 5 кг')+'</b>',!!due,''))+
        para((common?'Общая корзина':'В корзине')+' · '+bag+' кг · '+coin(worth))+
        row(back,task('market','На базар',!bag)));
    }else if(chosen===3){
      const {state:s,left:n}=F.barbecue(g,t);
      const f={
        missing:['Площадка у стола','Мангал останется в саду.',task('install','Поставить · '+coin(F.price),coins<F.price)],
        cold:g?.portions?['Шашлык на столе','Порций осталось · '+g.portions,task('table','К столу')]:
          ['Мангал','Четыре порции. Через 7 секунд переверни шампуры.',task('fire','Жарить · '+coin(F.meat),coins<F.meat)],
        first:['На углях','Первая сторона · '+n+' с',task('turn','Перевернуть',true)],
        turn:['Пора перевернуть','До пригорания · '+n+' с',task('turn','Перевернуть')],
        second:['На углях','Вторая сторона · '+n+' с',task('serve','Подать',true)],
        serve:['Шашлык готов','До пригорания · '+n+' с',task('serve','Подать на стол')],
        burnt:['Передержали','В следующий раз сними шампуры раньше.',task('clear','Очистить')]
      }[s];
      content=strip(f[0],f[1],back+f[2]);
    }else{
      const tree=g?.trees?.[chosen],v=tree&&F.varieties[tree.kind],n=left(tree?.ready||0);
      const options=F.varieties.map((a,i)=>task('plant'+i,a.tree+'<small>'+(a.price?coin(a.price):'Бесплатно')+'</small>',coins<a.price,''));
      const other=task('trees','Все участки',false,'');
      if(!tree)content=strip(placeNames[chosen],'Выбери саженец. После посадки его нужно полить.',other+options.join(''));
      else content=strip(v.tree+' · '+placeNames[chosen].toLowerCase(),!tree.ready?p.pail?'Полив займёт треть ведра. До сбора '+v.seconds+' с':'Набери воду в колодце за красной створкой.':n?'Плоды созреют через '+n+' с':'Созрело '+v.kg+' кг · '+coin(v.kg*v.rate),
        other+(!tree.ready?p.pail?task('water','Полить'):b('well','К колодцу','main',pending):n?task('grill','К мангалу'):task('pick','Собрать')));
    }
    if(content===seen&&el.firstChild)return;
    const top=el.firstChild?.scrollTop||0;
    // Only the countdown changes while someone is holding a button down.
    if(el.firstChild&&content.replace(/\d+ с(?=[<.])/gu,'')===seen.replace(/\d+ с(?=[<.])/gu,'')){
      const temp=document.createElement('template');temp.innerHTML=content;
      for(const key of ['p','button b']){
        const existing=el.querySelectorAll(key);
        temp.content.querySelectorAll(key).forEach((item,i)=>{existing[i].textContent=item.textContent});
      }
    }else{
      el.innerHTML=content;
      el.firstChild.scrollTop=top;
    }
    seen=content;
  }
  async function act(cmd){
    if(pending)return;
    if(cmd==='sale')return open('sale');
    const eat=cmd==='eat';
    if(eat?!p.orchardSeat:getPage()!=='fruit'||!area()||identity!==trip.state?.room)return;
    if(cmd==='market'){travel(0);return}
    if(cmd==='table')return sit();
    if(cmd==='grill')return open(3);
    if(cmd==='trees')return open(cmd);
    if(/^site[0-2]$/.test(cmd))return open(+cmd.at(-1));
    const spec=/^plant[0-2]$/.test(cmd)?{op:'plant',kind:+cmd.at(-1)}:{op:cmd};
    if(Number.isInteger(chosen))spec.i=chosen;
    const doc=state(),token=trip.state?.room;
    if(!doc)return;
    message='';
    if(token){
      pending=true;if(!eat)draw();
      let res=await court.fruit(spec);
      // Only consuming a different serving can safely follow a rejected
      // write. Never repeat a purchase or sale, or retry a lost reply.
      if(eat&&res?.conflict&&res.grove?.portions>0&&p.orchardSeat&&token===trip.state?.room)
        res=await court.fruit(spec);
      pending=false;
      if(token!==trip.state?.room)return;
      message=res?res.error||'':'Двор обновляется. Повтори действие';
    }else{
      const ledger={cash:data.silver,grove:doc.grove,pails:doc.pails};
      message=F.apply(ledger,p,spec,now())||'';
      if(!message){doc.grove=ledger.grove;data.silver=ledger.cash;save();ping()}
    }
    if(!message){
      if(cmd==='water'){
        const n=state().pails?.[trip.state?.me||'solo']||0;
        p.pail=n;
        message=n?'Полили. Осталось воды · '+n+'/3':'Полили. Ведро пусто';
      }
      if(eat)return toast('Приятного аппетита!');
      if(['sell','old','pick','serve'].includes(cmd))message=state().grove.line;
    }
    if(message){prev=state();expires=Date.now()+2050}
    if(getPage()==='fruit')draw();
    else if(message)toast(message);
  }
  let next=0;
  function tick(){
    if(getPage()!=='fruit')return;
    if(identity!==trip.state?.room||!area()){close();return}
    if(state()!==prev||Date.now()>next){draw();next=Date.now()+240}
  }
  return {open,act,tick,weight,bag:()=>weight(state()?.grove),portions:()=>state()?.grove?.portions||0};
};
