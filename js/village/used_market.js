// Private NPC listings. A car under evaluation lives on the seller's forecourt.
// It cannot overwrite a personal vehicle, a race prize, or another player's save.
window.KubachiUsedMarket=function(ui){
  const {p,h,data,world,cars,price,carImage,phone,b,html,go,close,toast,save,ping,blocked,visit,el}=ui;
  const sites=[
    ['Отель «Кубачи»',-1567,123.9,0,'Рашид','На работу — пешком. На машине только за хлебом. В Дербент.'],
    ['Лавка',-238.978,-884.189,-2.847,'Зайнаб','Полсела на ней училось ездить. Сейчас все мастера. Про машину не спрашивай.'],
    ['Мастерская',-379.895,-883.803,.289,'Муса','Первая хозяйка — сестра. Вторая тоже сестра. А что, у нас семья большая.'],
    ['Комбинат',-429.666,-929.006,1.66,'Али','Раз в неделю заводил, чтобы часы выставить. Всё ждал, кто про неё вспомнит.'],
    ['Родник',-609.121,-515.464,1.347,'Саид','Если ключ подошёл, ты мой новый сосед. А если не подошёл, ты старый знакомый.']
  ];
  const issues=[
    ['У помпы сухой белый налёт.','На подъёме пошла вверх температура. Пахнет антифризом.','Помпа','Радиатор'],
    ['При запуске короткий свист. Ремень блестит, как зеркало.','На разгоне свистит. Фары тускнеют, когда включаешь печку.','Ремень','Фары'],
    ['На правой стойке масляная полоса.','После кочки правый угол ещё два раза качнулся.','Стойки','Резина'],
    ['Под пыльником привода разбросана смазка.','Слышишь хруст под газом при вывернутых колёсах?','ШРУС','Колодки']
  ];
  const m=h.usedMarket||={seed:Math.floor(Math.random()*1e8),sales:[],hunt:0};
  let demo,shot,hood;
  const money=n=>n.toLocaleString('ru-RU')+' ✦',km=n=>Math.floor(n/1000).toLocaleString('ru-RU')+' км';
  const rounded=n=>Math.round(n/5)*5;
  // The true odometer is in metres. Only the advertised correction is in km.
  // Bound it again on load, including an offer generated before this rule.
  const hiddenKm=(m,km)=>Math.min(Math.max(0,Math.floor(m/1000)-12000),Math.max(0,Math.floor(km)||0));
  for(const x of [...(m.offers||[]),m.project,m.rare])if(x)x.hidden=hiddenKm(x.miles,x.hidden);
  const dist=i=>Math.hypot(p.x-sites[i][1],p.z-sites[i][2]);
  const standing=i=>dist(i)<5.4&&p.car<0&&!p.inside&&!p.ride;
  const at=(site,x,z,turn=0)=>{
    const [,u,v,a]=sites[site];
    return [u+x*Math.cos(a)-z*Math.sin(a),v+x*Math.sin(a)+z*Math.cos(a),a+turn];
  };
  function generate(){
    if(m.day===h.day&&m.offers)return;
    let seed=(m.seed+h.day*503)>>>0;
    const roll=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
    const lot=(site,model)=>{
      const miles=site===4?218000+roll(50000):42000+roll(128000);
      const wear=site===4?76:Math.min(83,Math.floor(miles/3600)+13+roll(26));
      const issue=site===4?3:roll(4),scar=roll(2)===1;
      const ask=rounded(price[model]*(.74-.0036*wear-.034*Number(scar)));
      return {id:h.day+'_'+site,site,model,miles:miles*1000,wear,issue,scar,paint:roll(5),ask,
        hidden:site!==4&&roll(3)===1?hiddenKm(miles*1000,15000+roll(31000)):0,firm:roll(3),seen:0};
    };
    m.day=h.day;
    m.offers=[[1,2],[3,7,8],[4,5,6]].map((set,i)=>lot(i,set[(h.day+Math.floor(m.seed/3))%set.length]));
    m.rare||=lot(4,9);
  }
  generate();
  const stock=()=>[...m.offers,...(m.hunt===2?[m.rare]:[])].filter(x=>!x.sold&&x.site!==m.project?.site);
  const find=id=>m.project?.id===id?m.project:stock().find(x=>x.id===id);
  const current=x=>x===m.project;
  const quote=x=>x.price||x.ask;
  const repair=x=>rounded(95+2*x.wear+price[x.model]*.026);
  const discount=x=>3+2*x.firm+(x.seen&1&&x.scar?4:0)+(x.seen&2?4:0)+(x.seen&4&&x.hidden?6:0)+(x.tested?4:0);
  const damage=x=>x.scar&&!x.fixed?{left:.36,lx:.46}:null;
  const marketCost=x=>x.ask-rounded(x.hidden/300)-rounded(x.wear*1.6)+
    (x.fixed?repair(x)+215+rounded(x.ask*.028):0);
  const buyer=x=>x.fixed&&x.tested?'Коллекционер':x.fixed?'Сосед':'Перекупщик';
  const payout=x=>Math.max(100,rounded(marketCost(x)+(x.fixed&&x.tested?110:0)));
  const bid=(x,n)=>rounded(x.ask*(1-n/100));
  const tag=t=>'<small style="display:block;color:var(--sun);line-height:1.55">'+t+'</small>';
  const list=s=>'<div class="list" style="gap:8px">'+s+'</div>';
  const key=(op,title,style='',off=false)=>b('um:'+op,title,style,off);
  const button=(op,x,text,off=false)=>key(op+':'+x.id,text,'main',off);
  const line=(t,subtitle='')=>'<span style="display:block;min-width:0;white-space:normal">'+t+(subtitle?tag(subtitle):'')+'</span>';
  function page(title,body,back='um:home'){
    shot=null;
    phone.page('used',title,body,back);
    ui.back?.(()=>go(back));
  }
  const title=x=>html(cars[x.model]);
  // Signing a purchase, repairing, escrow and payment all use the same
  // revision queue as the rest of the phone. No direct writes into a peer.
  const {trip,cloud}=ui;
  const online=()=>!!(cloud?.ready&&cloud.transfer);
  const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
  let busy=false,polling=false,inbox=[],lastRoom='',lastPoll=-1e9,sig='',pollId=0;
  const salePrice=(x,n)=>rounded(x.ask*[.88,1,1.12][n]);
  const peers=()=>trip?.state?.peers?.filter(q=>!q.stale&&!q.bot)||[];
  const ownOffer=()=>inbox.find(o=>o.mine);
  const hint=o=>o.stage==='sold'?'Забрать серебро':o.stage==='return'?'Вернуть машину':
    o.stage==='held'?(o.mine?'Машина в резерве':'Подтвердить покупку'):
    o.stage==='wanted'?(o.mine?'Друг откликнулся':'Ждём продавца'):o.mine?'Ждём отклика':'Посмотреть предложение';
  const deadline=o=>o.stage==='held'&&o.until?
    (Date.now()>=o.until?'Срок резерва истёк':'Срок резерва до '+new Date(o.until).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})):'';
  const hubButton=()=>online()&&(trip?.state||m.held||inbox.length)?
    key('inbox',inbox.length?'Сделки с друзьями · '+inbox.length:'Сделки с друзьями'):'';
  const room=()=>trip?.state?.room||'';
  const api=(action,body={})=>cloud.api('marketTrade',{action,room:room(),...body});
  async function refresh(silent=false){
    const token=++pollId,activeRoom=room();
    const res=await api('offers');
    if(token!==pollId||activeRoom!==room())return;
    inbox=res.offers;lastRoom=activeRoom;lastPoll=Date.now();
    const changed=inbox.map(x=>x.ref+x.stage).join('|');
    if(silent&&changed!==sig){
      const o=inbox[0];
      if(o)toast(o.other+' · '+hint(o)+' · Авторынок',4500);
      const panel=el?.querySelector('[data-um-offer]');
      const seen=panel?.dataset?.umOffer;
      const row=seen&&inbox.find(x=>x.ref===seen);
      if(row)openOffer(row);
      else if(seen||el?.querySelector('[data-um-inbox]'))renderInbox();
    }
    sig=changed;
  }
  function poll(){
    if(!online()||busy||polling||(!room()&&!m.held)||Date.now()-lastPoll<(m.held||inbox.length?5500:13500)&&room()===lastRoom)return;
    polling=true;lastPoll=Date.now();lastRoom=room();
    refresh(true).catch(()=>{}).finally(()=>{polling=false});
  }
  function renderInbox(){
    const links=inbox.map(o=>key('open:'+o.ref,line(title(o.car)+' · '+money(o.amount),
      html(o.other)+' · '+hint(o)+(deadline(o)?'<br>'+deadline(o):'')))).join('');
    page('Сделки с друзьями','<div data-um-inbox>'+tag('Кошелёк · '+money(data.silver))+
      (links?list(links):'<p>Пока нет предложений. Для сделки откройте одну совместную поездку.</p>')+
      list((!m.held&&!ownOffer()&&m.project?.serial?key('peer:'+m.project.id,'Предложить свой проект','main'):'')+
      key('inbox','Обновить'))+'</div>',m.held?'phone':'um:home');
  }
  function openOffer(o){
    const x=o.car,free=!m.project&&!m.held;
    let text,actions='';
    if(o.mine){
      if(o.stage==='sold'){
        text='Друг получил машину. Серебро хранится в резерве до получения.';
        actions=key('settle:'+o.ref,'Забрать '+money(o.amount),'main');
      }else if(o.stage==='held'||o.stage==='return'){
        text=o.stage==='return'?'Друг отказался. Забери машину обратно.':
          'До оплаты можешь забрать машину обратно. Если друг вышел, резерв всё равно доступен здесь.';
        actions=key('settle:'+o.ref,'Вернуть проект','main');
      }else{
        text=o.stage==='wanted'?'Друг откликнулся. Для подтверждения передай машину в резерв на пять минут. После оплаты забери серебро здесь.':
          'Предложение действует пять минут. До ответа друга машина остаётся у тебя.';
        if(o.stage==='wanted')actions=key('deposit:'+o.ref,'Передать в резерв','main');
        actions+=key('cancel:'+o.ref,'Отозвать');
      }
    }else{
      const ready=o.stage==='held';
      text=!free?'Сначала заверши свою текущую сделку.':ready?'Машина в резерве. После оплаты получишь её как проект. Личное авто останется у тебя.':
        o.stage==='wanted'?'Отклик отправлен. Серебро пока не списано.':'Отклик бесплатный. Серебро спишется только после подтверждения покупки обеими сторонами.';
      if(ready)actions=key('pay:'+o.ref,'Купить · '+money(o.amount),'main',!free||data.silver<o.amount);
      else if(o.stage==='offer')actions=key('respond:'+o.ref,'Откликнуться','main',!free);
      actions+=key('cancel:'+o.ref,'Отказаться');
    }
    page(title(x),'<div data-um-offer="'+o.ref+'">'+tag(html(o.other)+' · '+money(o.amount)+'　/　'+money(data.silver))+
      hero(x)+tag(sites[x.site][0]+' · '+km(x.miles)+' · Износ '+(x.fixed?0:x.wear)+'%')+
      (deadline(o)?tag(deadline(o)):'')+
      '<p>'+(x.fixed?'Отремонтирована.':x.scar?'Следы кузовного ремонта.':'Без отметок о ДТП.')+' '+text+'</p>'+
      list(actions+key('inbox','Все сделки'))+'</div>','um:inbox');
    shot={x,part:-1};preview();
  }
  function chooseBuyer(x){
    if(ownOffer())return renderInbox();
    page('Продать другу',tag(title(x)+' · Вложено '+money(x.cost))+
      (peers().length?list(peers().map(q=>key('choose:'+q.pid,html(q.heroName||q.name||'Участник'))).join('')):
        '<p>Соберись с другом в одной поездке и вернись сюда.</p>'+key('company','Собрать компанию','main'))+
      '<p>Передаётся только этот проект. Зарегистрированная машина останется у тебя.</p>','um:lot:'+x.id);
  }
  async function order(op,args={},callback){
    if(busy||!online())return;
    busy=true;pollId++;
    const shell=el?.querySelector('.ph-shell');
    const active=()=>!shell||shell===el?.querySelector('.ph-shell');
    try{
      if(['acquire','service','deposit','pay','settle','post'].includes(op)){
        save();await cloud.flush();
        if(!cloud.saved)throw Error('wait');
      }
      if(['acquire','service','deposit','pay','settle'].includes(op)){
        let result;
        await cloud.transfer('marketTrade',{action:op,ref:nonce(),...args},data,r=>{
          result=r;
          const before=m.project,deal=inbox.find(o=>o.ref===args.ref);
          if(op==='acquire'){
            const x=find(args.lot);if(x)x.sold=true;
          }
          m.stamp=r.stamp;
          if(r.project)m.project=r.project;else delete m.project;
          if(r.held)m.held=r.held;else delete m.held;
          const item=r.project||before||deal?.car;
          if(item)journal(item,(op==='service'?'ТО и ремонт':op==='acquire'?'Покупка':op==='deposit'?'В резерве':
            op==='pay'?'У друга':r.delta?'Продано другу':'Возврат проекта')+(r.delta?' '+(r.delta>0?'+':'−')+money(Math.abs(r.delta)):''));
        });
        inbox=[];lastPoll=-1e9;sig='';
        ping();toast(op==='deposit'?'Проект в резерве · друг может оплатить':op==='service'?'Кузов и двигатель в порядке':
          op==='settle'&&result.delta?'Получено '+money(result.delta):op==='settle'?'Проект возвращён':'Ключи у тебя · проект куплен');
        if(active()){
          if(op==='deposit'){await refresh();if(active())renderInbox()}
          else home();
        }
      }else{
        if(op!=='inbox')await api(op,args);
        await refresh();
        if(op!=='inbox')ping();
        if(active())callback?callback():renderInbox();
        else if(op!=='inbox')toast('Статус изменился · Авторынок');
      }
    }catch(e){
      lastPoll=-1e9;
      toast(e.message==='wait'?'Дождись сохранения и повтори':e.message==='closed'?'Сбор закрыт или друг вышел. Обнови сделки.':
        e.message==='declined'?'Условия изменились. Обнови сделки и проверь баланс.':'Проверь связь и открой «Сделки с друзьями»');
    }finally{busy=false}
  }
  function tradeUI(op,ref,value){
    const x=m.project;
    if(op==='inbox')return order('inbox');
    if(op==='company')return go('friends');
    if(op==='peer'&&x?.serial&&ref===x.id)return chooseBuyer(x);
    if((op==='choose'||op==='post')&&x?.serial){
      const q=peers().find(q=>q.pid===ref);
      if(!q)return toast('Участник вышел из поездки');
      if(op==='post')return order('post',{peer:q.pid,level:+value,amount:salePrice(x,+value),serial:x.serial},renderInbox);
      return page('Предложить цену',tag(title(x)+' · '+html(q.heroName||q.name||'Участник'))+
        '<p>Выбери цену. Друг получит предложение, а ты сможешь подтвердить передачу после отклика.</p>'+
        list([0,1,2].map(n=>key('post:'+ref+':'+n,line(money(salePrice(x,n)),['Для своих','Цена продавца','С наценкой'][n]))).join('')),'um:peer:'+x.id);
    }
    const o=inbox.find(o=>o.ref===ref);
    if(!o)return order('inbox');
    if(op==='open')return openOffer(o);
    return order(op,{ref:o.ref,amount:o.amount});
  }
  const card=x=>key('lot:'+x.id,carImage(x.model)+line(title(x),current(x)?'Вложено '+money(x.cost):money(quote(x))+' · '+sites[x.site][0]));
  function home(){
    generate();
    if(demo)return ridePage();
    if(m.held&&online())return order('inbox');
    if(m.project)return detail(m.project);
    page('Авторынок',tag('День '+h.day+' · Кошелёк '+money(data.silver))+
      hubButton()+
      '<div class="ph-cars" style="grid-template-columns:repeat(2,minmax(0,1fr))">'+stock().map(card).join('')+'</div>'+
      (m.hunt<2?'<article>'+tag('По следам старых машин')+'<h3>Чей ключ?</h3><p>'+
        (m.hunt?'На кольце три царапины и выбито «там, откуда носят воду».':'У комбината нашли ключ со старой трёхлучевой звездой. Владелец ищет, кому передать машину.')+
        '</p>'+key('hunt',m.hunt?'Проверить след':'Разыскать владельца','main')+'</article>':'')+
      '<p>Объявления меняются каждое утро. Машину можно оставить себе или восстановить и продать.</p>'+
      list((m.sales.length?key('history','Журнал сделок · '+m.sales.length):'')+
      key('garage','Мой гараж')),'phone');
  }
  const report=x=>[
    x.fixed?'Кузов отрихтован и отполирован.':x.scar?'Дверь перекрашивали. Под уплотнителем виден старый цвет.':'Швы ровные, проёмы родные.',
    x.fixed?'Узел заменён. Под машиной сухо.':issues[x.issue][0],
    x.hidden?'Под ковриком чек со старого ТО. Пробег больше на '+x.hidden.toLocaleString('ru-RU')+' км.':'Сервисная книжка подтверждает пробег.',
    x.fixed?'После ремонта на ходу тихо.':issues[x.issue][1]
  ];
  const hero=x=>'<div style="background:radial-gradient(ellipse at 50% 56%,#526771,#1a2934);border-radius:18px;overflow:hidden">'+
    '<canvas hidden id="um-view" width="560" height="244" style="width:100%;vertical-align:middle"></canvas>'+carImage(x.model)+'</div>';
  function detail(x,part=-1){
    const mine=current(x),n=quote(x),site=sites[x.site],here=standing(x.site);
    const mileage=x.miles-(x.seen&4||mine?0:x.hidden*1000);
    const notes=report(x),active=part<0?'':notes[part];
    const inspect=here?'<div style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0">'+
      ['Кузов','Под капот','Салон'].map((s,i)=>key('look:'+x.id+':'+i,(x.seen&(1<<i)?'✓ ':'')+s,part===i?'main':'')).join('')+'</div>':'';
    const drive=here&&!x.tested?button('drive',x,'Пробная поездка · 120 м'):'';
    const routes=mine?
      (x.fixed?'':button('repair',x,'Ремонт · '+money(repair(x))))+
      key('sell:'+x.id,line('Предложение · '+money(payout(x)),buyer(x)))+
      (h.own.includes(x.model)?'<p>Такая модель уже есть в гараже. Личный экземпляр останется у тебя.</p>':
        button('keep',x,'Оставить себе')):
      key('haggle:'+x.id,x.price?'Торг завершён':'Торговаться','',!!x.price)+button('buy',x,'Купить · '+money(n));
    const actions=here?drive+routes:button('visit',x,'К машине · '+site[0]);
    const findings=notes.map((s,i)=>((i===3?x.tested:x.seen&(1<<i))&&i!==part)?'<p>'+s+'</p>':'').join('');
    page(title(x),tag((mine?'Мой проект · '+money(x.cost):site[4]+' · '+money(n))+'　/　'+money(data.silver))+
      hero(x)+tag(site[0]+' · '+km(mileage)+' · Износ '+(x.fixed?0:x.wear)+'%')+
      inspect+(active?'<p>'+active+'</p>':'')+
      list((mine&&x.serial&&online()?key('peer:'+x.id,'Продать другу'):'')+actions)+
      (mine?'':'<p>'+site[4]+' · '+(x.reply||site[5])+'</p>')+
      (findings?'<article>'+tag('Результаты осмотра')+findings+'</article>':'')+
      (mine?list(hubButton()+key('history','Журнал сделок')+key('garage','Мой гараж')):''),
      mine?'phone':'um:home');
    shot={x,part};hood=part===1?x.id:null;
    preview();
  }
  function preview(){
    if(!shot)return;
    const canvas=el?.querySelector('#um-view');
    if(!canvas||!world.previewTrim){shot=null;return}
    const {x,part}=shot;
    if(world.previewTrim(canvas,x.model,x.paint,0,0,[2.32,.16,.22][part]??.69,part===2?1:part===1?3:0)){
      canvas.hidden=false;canvas.nextElementSibling.hidden=true;shot=null;
    }
  }
  function visitSite(i){
    if(blocked())return toast('Сначала заверши поездку или задание');
    close();visit(at(i,-1,-3,1.22));
    toast(i===3?'Али у ворот · нажми «Спросить»':'Подойди к машине · «Осмотр»');
  }
  function hunt(){
    if(!m.hunt){
      if(!standing(3))return visitSite(3);
      m.hunt=1;save();
    }
    page('Чей ключ?','<article>'+tag('Али · Комбинат')+'<p>Вай, сколько лет! Это ключ от отцовского «Мерседеса». Машина там, откуда носили воду. Примерь, если заведётся — обсудим цену.</p></article>'+
      list([0,2,4].map(i=>key('find:'+i,sites[i][0])).join('')));
  }
  function haggle(x){
    if(x.price)return detail(x);
    page('Торг','<article>'+tag(sites[x.site][4]+' · '+money(x.ask))+
      '<p>'+(x.counter?x.reply:'Сколько дашь? Покажи, что нашёл, и поговорим.')+'</p></article>'+
      list((x.counter?key('bid:'+x.id+':0','Согласиться · '+money(x.counter),'main'):
        [4,10,18].map((n,i)=>key('bid:'+x.id+':'+n,line(money(bid(x,n)),['Уступишь на бензин?','Есть вложения','Заберу сегодня'][i]))).join('')))+
      '<p>Осмотр и поездка усиливают твою позицию. Встречное предложение продавец делает один раз.</p>',
      'um:lot:'+x.id);
  }
  function agree(x,n){
    if(x.price)return detail(x);
    if(x.counter&&n===0)x.price=x.counter;
    else if(!x.counter&&[4,10,18].includes(n)){
      if(n>discount(x)){
        x.counter=bid(x,discount(x));
        x.reply='За такую цену сам возьму. Вот '+money(x.counter)+' — и по рукам.';
        save();return haggle(x);
      }
      x.price=bid(x,n);
    }else return detail(x);
    x.reply='Ладно, по рукам. Держу цену до утра.';save();ping();detail(x);
  }
  function prompt(x,op,t,text,keyText,off=false){
    page(t,'<article>'+tag(title(x)+' · '+money(data.silver))+'<p>'+text+'</p></article>'+
      list(button(op,x,keyText,off)+key('lot:'+x.id,'Вернуться к машине')),'um:lot:'+x.id);
  }
  function journal(x,text){
    m.sales.unshift({day:h.day,model:x.model,text});
    m.sales.length=Math.min(12,m.sales.length);
  }
  function pay(x,n){
    if(data.silver<n){toast('Не хватает '+money(n-data.silver));detail(x);return false}
    data.silver-=n;return true;
  }
  function transfer(x){
    if(h.own.includes(x.model))return detail(x);
    const i=x.model;
    h.own.push(i);h.paint[i]=x.paint;
    if(h.saving===i)delete h.saving;
    h.wear[i]=x.fixed?0:x.wear;
    const records=h.motorLog||={};
    records[i]={m:x.miles,initialMeters:x.miles,service:x.miles,stress:x.fixed?0:Math.round(x.wear*.34),
      scars:damage(x)?[['left',9,460]]:[],damage:damage(x),hits:x.scar?1:0,log:[],repairs:x.fixed?1:0};
    journal(x,'В личный гараж · '+money(x.cost));
    delete m.project;save();ping();toast(cars[i]+' теперь в гараже');
    go('garageSee'+i);
  }
  function workshop(x){
    const issue=issues[x.issue];
    page('Осмотр в сервисе','<article>'+tag(title(x)+' · '+money(data.silver))+
      '<p>'+issue[0]+' '+issue[1]+'</p><p>Что меняем? Кузов и ТО входят в стоимость.</p></article>'+
      list([0,1].map(n=>key('fix:'+x.id+':'+n,issue[2+(n^x.firm%2)]+' · '+money(repair(x)))).join(''))+
      '<p>Если ошибёшься, мастер остановит работу до оплаты.</p>','um:lot:'+x.id);
  }
  function drive(x){
    if(blocked())return toast('Сначала закончи текущее задание');
    close();visit(at(x.site,0,-4.9),x.model);
    if(p.car!==x.model||!p.marketDemo)return;
    p.paint=x.paint;
    p.saleDemo=true;demo={x,t:0,ax:p.x,az:p.z,d:0,notice:0};
    toast('Пробная поездка · 120 м. Для возврата открой авторынок.');
  }
  function ridePage(){
    page('Пробная поездка','<article>'+tag(title(demo.x))+'<h3>'+Math.floor(demo.d)+' / 120 м</h3>'+
      '<p>Для полной диагностики проедь 120 метров. Личная машина останется в гараже.</p></article>'+
      list(key('resume','Продолжить','main')+key('stop','К продавцу')),'um:resume');
  }
  function finish(trial){
    const x=trial.x;
    p.saleDemo=false;demo=null;
    x.miles+=Math.floor(trial.d);
    if(trial.d>=120)x.tested=true;
    save();
    if(!p.marketDemo||p.car!==x.model)return;
    close();visit(at(x.site,-1,-3,1.22));
    if(find(x.id))detail(x,x.tested?3:-1);
    else home();
  }
  function act(id){
    if(!id.startsWith('um:'))return;
    if(busy)return toast('Обновляю данные сделки…');
    const [,op,ref,value]=id.split(':');
    if(demo){
      if(op==='stop')return finish(demo);
      if(op==='resume')return close();
      return ridePage();
    }
    generate();
    if(['inbox','company','peer','choose','post','open','respond','cancel','deposit','pay','settle'].includes(op))return tradeUI(op,ref,value);
    if(m.held)return home();
    if(op==='garage')return go('garage');
    if(op==='history')return page('Журнал сделок',m.sales.map(x=>'<article>'+tag('День '+x.day+' · '+title(x))+'<p>'+html(x.text)+'</p></article>').join('')||'<p>Пока нет завершённых сделок.</p>');
    if(op==='hunt'&&m.hunt<2)return hunt();
    if(op==='find'&&m.hunt===1&&[0,2,4].includes(+ref))return visitSite(+ref);
    if(op==='near'){
      if(!m.hunt&&standing(3))return hunt();
      if(m.hunt===1&&standing(4)){
        m.hunt=2;save();ping();
        toast('Ключ подошёл · Mercedes W124');
        return detail(m.rare);
      }
      const car=[m.project,...stock()].find(x=>x&&standing(x.site));
      return car?detail(car):home();
    }
    const x=find(ref);
    if(!x)return home();
    if(op==='lot')return detail(x);
    if(op==='visit')return visitSite(x.site);
    if(!standing(x.site)||blocked()){toast('Осмотр и сделка — рядом с продавцом');return detail(x)}
    if(op==='look'&&[0,1,2].includes(+value)){
      x.seen|=1<<Number(value);save();return detail(x,+value);
    }
    if(op==='drive'&&!x.tested)return drive(x);
    if(!current(x)){
      if(m.project){toast('Сначала реши судьбу первой машины');return detail(m.project)}
      if(op==='haggle')return haggle(x);
      if(op==='bid')return agree(x,+value);
      if(op==='buy'){
        const hint=x.seen===7&&x.tested?'Диагностика завершена.':'Есть непроверенные узлы. Риск берёшь на себя.';
        return prompt(x,'purchase','Покупка',hint+' Машина останется здесь до продажи или передачи в гараж. Собственная машина сохранится.',
          'Заплатить '+money(quote(x)),data.silver<quote(x));
      }
      if(op==='purchase'&&online())return order('acquire',{lot:x.id,model:x.model,amount:quote(x)});
      if(op==='purchase'&&pay(x,quote(x))){
        x.sold=true;
        m.project={...x,cost:quote(x)};
        journal(x,'Покупка −'+money(quote(x)));
        save();ping();toast('Ключи у тебя · проверены документы');
        return detail(m.project);
      }
    }else{
      if(op==='repair'&&!x.fixed)return workshop(x);
      if(op==='fix'&&!x.fixed&&[0,1].includes(+value)){
        if(+value!==x.firm%2)return toast('Мастер · Тут всё целое. Проверь соседний узел.');
        if(x.serial&&online())return order('service',{part:+value,serial:x.serial});
        if(pay(x,repair(x))){
          x.cost+=repair(x);x.fixed=true;
          journal(x,'ТО и ремонт −'+money(repair(x)));
          save();ping();toast('На ходу · кузов восстановлен');
          return detail(x);
        }
      }
      if(op==='keep'&&!h.own.includes(x.model))return prompt(x,'register','Личный гараж',
        'Износ '+(x.fixed?0:x.wear)+'% и пробег '+km(x.miles)+' сохранятся. После регистрации эту машину нельзя перепродать.',
        'Зарегистрировать');
      if(op==='register')return transfer(x);
      const n=payout(x),delta=n-x.cost,profit=(delta>=0?'Прибыль ':'Убыток ')+money(Math.abs(delta));
      if(op==='sell')return prompt(x,'sold','Предложение',buyer(x)+' предлагает '+money(n)+'. Вложено '+money(x.cost)+'. '+profit+
        '. '+(!x.fixed?'После ремонта предложат больше.':x.tested?'Дальше цену не поднять.':'После пробной поездки цену можно поднять.'),'Продать за '+money(n));
      if(op==='sold'){
        data.silver+=n;journal(x,'Продажа +'+money(n)+' · '+profit);
        delete m.project;save();ping();toast(profit);return home();
      }
    }
  }
  function near(){
    if(demo)return ['um:home',Math.floor(demo.d)+' / 120 м'];
    if(!m.hunt&&standing(3))return ['um:near','Спросить'];
    if(m.hunt===1&&standing(4))return ['um:near','Ключ'];
    if(m.project&&standing(m.project.site)||stock().some(x=>standing(x.site)))return ['um:near','Осмотр'];
    return null;
  }
  function tick(dt){
    poll();
    if(shot)preview();
    if(demo){
      const t=demo;
      if(p.car!==t.x.model||!p.marketDemo||p.ride){p.saleDemo=false;demo=null;return []}
      const step=Math.hypot(p.x-t.ax,p.z-t.az);
      t.ax=p.x;t.az=p.z;
      // Do not pay mileage for a teleport or a jump to another menu's start.
      if(step<Math.max(1.8,dt*90))t.d+=Math.min(step,dt*60);
      t.t+=dt;
      if(t.d>=120||t.t>=75){finish(t);return []}
      if(!t.notice&&t.d>=34){t.notice=1;toast(report(t.x)[3])}
      return [];
    }
    if(p.inside)return [];
    if(m.day!==h.day)generate();
    const actors=[];
    function seller(i){
      const [x,z,a]=at(i,1,-1.7,-2.61);
      actors.push({pid:'market-'+i,x,z,a,car:-1,inside:0,speed:0,look:[4,0,2,5,4][i],profile:[1,2,3,2,4][i]});
    }
    if(!m.hunt&&dist(3)<27)seller(3);
    const lots=stock();
    if(m.project)lots.push(m.project);
    if(m.hunt===1)lots.push(m.rare);
    for(const x of lots){
      const i=x.site;
      if(dist(i)>47)continue;
      if(dist(i)<27)seller(i);
      if(!world.orderCar(x.model))continue;
      const [,u,v,a]=sites[i];
      actors.push({pid:'market-car-'+x.id,forSale:x!==m.project||!!ownOffer(),car:x.model,x:u,z:v,a,look:1,profile:2,inside:0,
        parked:true,paint:x.paint,speed:0,damage:damage(x),hood:hood===x.id&&!!el?.querySelector('#um-view')});
    }
    return actors;
  }
  return {act,tick,near};
};
