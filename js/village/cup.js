window.KubachiSeries=function(T,world,p,cam,trip,ui,sprint){
  const {b,html,play,sheet,cars,carPhoto,toast,cloud,data,save}=ui;
  const {raceDesk:desk}=ui;
  const rules=window.RaceSpec,tracks=rules.tracks(window.CupRoutes,window.MayakTrack);
  const has=k=>Object.hasOwn(rules.modes,k),title=d=>d.series?html(d.cupName):rules.modes[d.mode][0];
  const trophy=rules.trophy(window.MayakTrack);
  const customPath=rules.customFactory(window.RoadBuilder,window.MayakTrack);
  const leg=(d,i=d.stage)=>d.series?.[i]||d.custom;
  const path=(d,i=d.stage)=>d.mode==='Trophy'?trophy:d.mode==='Custom'?customPath(leg(d,i).anchors):has(d.mode)?tracks[d.route]:null;
  const series=d=>d.mode==='Grand'||!!d.series;
  const legs=d=>(d.series||tracks).length;
  const stageLabel=d=>'Этап '+(d.stage+1)+'/'+legs(d);
  const stageName=(d,i)=>d.series?html(d.series[i].name):tracks[i].name;
  const seriesLength=d=>d.series?d.series.reduce((n,t,i)=>n+path(d,i).length,0):length;
  const km=n=>n<1000?Math.round(n)+' м':(n/1000).toFixed(2).replace('.',',')+' км';
  const time=ms=>!ms?'—':Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+','+String(Math.floor(ms%1000/10)).padStart(2,'0');
  const length=tracks.reduce((n,t)=>n+t.length,0);
  const info={
    Trophy:'На Ниве или УАЗе по склонам без дорог. Держись между вешками, сбрасывай газ перед гребнем и тормози до поворота.',
    Outlaw:'Бирюзовые стрелки ведут в свободный проезд. Жди встречные машины и патрули. За объезд по склону вернём на трассу.',
    Custom:'Без ставки можно потренироваться одному. Ставки доступны только с друзьями.',
    Grand:'За места с 1-го по 4-е получишь 10, 7, 5 или 3 очка. Без финиша — 0. При равенстве решают победы, затем суммарное время. После этапа меняемся местами на старте по зачёту.',
    Match:'Вся ставка достаётся первому на финише. Ведущий выбирает трассу. Каждый выбирает свою машину.',
    Knock:'Раз в 45 секунд выбывает последний. Финишируй первым или останься последним на трассе.',
    Breakout:'Уходи от УАЗа. Не дай патрулю прижать тебя на 2,4 секунды. Объезжай заслоны по свободной стороне дороги.',
    Khinkal:'За каждый процент целого заказа — 4 очка. Бонус за скорость — 360 очков минус секунды в пути. Удар и вылет портят хинкал.'
  };
  const byId=id=>document.getElementById(id);
  const coin=n=>n+' ✦';
  const badge=(d,id)=>'<i class="mk-paint" style="--paint:'+KubachiTrim.colors[KubachiTrim.paint(d.trim[id][0],d.trim[id][2])]+';--line:'+['transparent','#ffebc3','#14171c','#dc8348'][d.trim[id][1]]+'"></i>';
  const flag='<svg width="26" height="28" viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M6 3h12v6c0 5-3 7-6 7S6 14 6 9zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 16v6m-5 0h10"/><path fill="currentColor" stroke="none" d="m12 5 1 2 2 .5-1.5 1.5.3 2-1.8-1-1.8 1 .3-2L9 7.5l2-.5z"/></svg>';
  function banner(){
    return b('duelGrand',flag+'<span><strong>Кубок Кубачи</strong><small>4 трассы · '+km(length)+' · друзья и боты</small></span><b>›</b>','cup-main')+
      ui.trackButton()+'<div class="mode-grid cup-list">'+Object.keys(rules.modes).filter(k=>!['Grand','Custom'].includes(k)).map(k=>b('duel'+k,'<span>'+rules.modes[k][0]+'</span><small>'+rules.modes[k][1]+'</small>')).join('')+'</div>';
  }
  function routeSvg(track){
    const x=track.points.map(p=>p[0]),y=track.points.map(p=>p[1]),L=Math.min(...x),U=Math.min(...y);
    const w=Math.max(...x)-L,h=Math.max(...y)-U,r=Math.min(94/w,46/h);
    const points=track.points.map(([a,b])=>[Math.round((a-L-w/2)*r+55),Math.round((b-U-h/2)*r+30)]);
    const pt=points.at(-1);
    return '<svg viewBox="0 0 110 60" width="98" height="56" aria-hidden="true"><polyline fill="none" stroke="#ffc979" stroke-width="2.4" stroke-linejoin="round" points="'+points.join(' ')+'"/><circle r="4.5" fill="#9ce3cd" stroke="#193733" stroke-width="2" cx="'+points[0][0]+'" cy="'+points[0][1]+'"/><rect x="'+(pt[0]-4)+'" y="'+(pt[1]-4)+'" width="8" height="8" fill="#ffefc6" stroke="#644221" stroke-width="1.5"/></svg>';
  }
  const shapes=tracks.map(routeSvg);
  let draft,paying=false;
  const opt=(key,text,selected,off=false)=>b('duelCk'+key,text,'cc-opt'+(selected?' cc-on':''),off);
  const confirmLabel=(price)=>'Внести '+coin(price)+' и подтвердить';
  function panel(d,me){
    const host=d.host===me,mine=d.members.includes(me),champ=series(d);
    if(d.phase==='done')return results(d,me);
    if(d.phase!=='invite')return sheet(title(d),'<p>Заезд уже идёт. Дождись следующего старта.</p>','duel');
    const paid=!!d.paid[me],locked=Object.keys(d.paid).length>0;
    const fresh=draft?.id!==d.id||draft.mine!==mine;
    const last=fresh?null:byId('cc-root')?.closest('.sheet'),scroll=last?.scrollTop||0;
    if(fresh)draft={id:d.id,mine,builds:desk.plan(d,me),section:'',kit:d.trim[me]?.[2]||0,paint:d.trim[me]?.[0]??1,stripe:d.trim[me]?.[1]??0,car:d.cars?.[me]??d.model,route:d.route,stake:d.stake};
    if(!host||locked)Object.assign(draft,{route:d.route,stake:d.stake});
    if(paid||!mine||d.cars?.[me]==null&&!draft.chosen)draft.car=d.cars?.[me]??d.model;
    const {car,paint,route,stake,section}=draft;
    const sync=car===(d.cars?.[me]??d.model)&&route===d.route&&stake===d.stake;
    const sameTrim=(!mine||JSON.stringify(draft.builds)===JSON.stringify(desk.plan(d,me))&&[paint,draft.stripe,draft.kit].every((v,i)=>v===(d.trim[me]?.[i]||0)));
    const ready=pid=>sync&&(stake?d.paid[pid]:pid===d.host||d.bots?.includes(pid)||d.signed.includes(pid));
    const night=d.mode==='Outlaw',keys=night&&(!d.bots?.length||d.level>0);
    const friends=d.members.map((pid,i)=>'<div>'+badge(d,pid)+'<span>'+html(d.names[pid])+(pid===me?' · ты':'')+'<em>'+cars[pid===me?car:d.cars?.[pid]??d.model]+'</em></span><small>'+
      (d.bots?.includes(pid)?desk.botTitle(d,pid,draft.leg||0):ready(pid)?stake?'Взнос ✓':pid===d.host?'Ведущий':'Готов ✓':stake?'Ждём взнос':'Настраивает')+'</small>'+(pid!==me?'<button data-go="duelCkPeek'+i+'" class="cc-peek" aria-label="Посмотреть тюнинг">›</button>':'')+'</div>').join('');
    const flagRow=champ?'<div class="cc-legs">'+(d.series||tracks).map((t,i)=>opt('Leg'+i,String(i+1),i===(draft.leg||0))).join('')+'</div>':'';
    const idx=champ?draft.leg||0:route;
    const custom=d.mode==='Custom',offroad=d.mode==='Trophy';
    const track=custom||offroad?path(d,idx):tracks[idx],item=leg(d,idx);
    const count=custom?item.anchors.length+(item.anchors.length<5?' точки':' точек'):'';
    const routeName=custom?html(item.name):track.name;
    const detail=custom?ui.trackDetails(item,track):'<p>'+track.note+'</p>';
    const toggle=(id,caption)=>b('duelCk'+id,'<span>'+caption+'</span><b>'+(section===id?'−':'+')+'</b>','cc-toggle');
    const canChoose=mine&&host&&!locked&&!offroad;
    const own=mine&&!paid&&!paying;
    const prev=own?b('duelCkPrev','‹'):'',next=own?b('duelCkNext','›'):'';

    const tune=mine?desk.controls(d,me,'duelCk',draft,paid||paying):desk.guests(d);
    const routes=flagRow+b('duelCkRoad',(custom||offroad?routeSvg(track):shapes[idx])+'<span><strong>'+routeName+'</strong><small>'+(champ?(idx?'Обзор ':'Старт ')+(idx+1)+'/'+legs(d):custom?count:canChoose?'Сменить трассу':'Трасса')+' · '+km(track.length)+'</small></span><b>'+(section==='Road'?'−':'+')+'</b>','cc-route')+
      (section==='Road'?detail+(!champ&&!custom&&canChoose?'<div class="cc-pick">'+tracks.map((v,i)=>opt('Track'+i,v.name+' · '+km(v.length),i===route)).join('')+'</div>':''):'');
    const money=champ||custom||d.mode==='Match';
    const collected=Object.keys(d.paid).length,goal=stake*d.members.length;
    const pot=d.members.length<2?'Взнос за старт':collected===d.members.length?'Банк '+coin(goal):'Внесено '+collected*stake+' из '+coin(goal);
    const amounts=money&&!d.bots?.length?'<div class="cc-money"><b>'+(stake?pot:'Без ставки')+'</b><span>У тебя '+coin(Math.floor(data.silver))+'</span></div>'+
      (canChoose?'<div class="cc-legs">'+rules.stakes.map(v=>opt('Bet'+v,v?coin(v):'0 ✦',v===stake,v>data.silver||!!(v&&d.bots?.length))).join('')+'</div>':'')+
      (stake?'<p class="cc-stake">'+coin(stake)+' с игрока '+(champ?'один раз за весь Кубок':'за заезд')+'. Весь банк победителю в «Серебре». До старта можно вернуть взнос. При выходе после старта взнос не вернётся.</p>':''):'';
    const solo=custom&&!champ&&!stake&&d.members.length===1;
    const all=sync&&(solo||d.members.length>1)&&d.members.every(ready);
    let action;
    if(!mine)action=b('duelJoin',desk.space(d)?d.members.length===4?'Занять место ИИ':'Войти в гонку':'Мест нет','main',!desk.space(d));
    else if(stake&&!paid)action=b('duelCkPay',paying?'Подтверждаем…':d.members.length<2?'Пригласи соперника':data.silver<stake?'Недостаточно серебра':confirmLabel(stake),'main',paying||!sync||!sameTrim||data.silver<stake||d.members.length<2);
    else if(host)action=b('duelGo',solo?'Пробный заезд':all?(keys?'Гонка за ключи':night?'Старт тренировки':'Дать старт'):d.members.length===1?'Ждём соперника':'Ждём готовности','main',!all);
    else action=b('duelCkSign',ready(me)?'Готово · ждём старта':keys?'Готов к гонке':'Я готов','main',!!ready(me));
    const share=mine&&desk.space(d)?'<div class="cc-share">'+b('share','Позвать друзей')+'</div>':'';
    sheet(title(d),'<div id="cc-root" class="mk-lobby">'+routes+
      '<div class="mk-car">'+prev+'<div><img alt="" src="'+carPhoto(car)+'"><canvas id="mk-car" width="456" height="200" hidden></canvas>'+desk.garage(draft,'duelCk',own)+'</div>'+next+'</div>'+desk.picker(draft,'duelCk',offroad?rules.fourByFour:null)+
      amounts+(night?sprint.night.rules(keys,d):'')+'<div class="air-start">'+action+share+'</div>'+
      (tune?'<details class="air-fold" data-fold="cup"><summary>Настройки заезда</summary>'+tune+'</details>':'')+
      '<div class="mk-grid">'+friends+'</div>'+
      '<p>'+info[champ?'Grand':d.mode]+' '+sprint.tip+(night||offroad?'':' Срезка возвращает на дорогу.')+'</p>'+
      (mine?b('duelQuit',host?'Отменить':paid?'Отменить и вернуть взнос':'Выйти'):'')+'</div>','duel',
      (champ?km(seriesLength(d))+' · '+legs(d)+(legs(d)===5?' этапов':' этапа'):'Кубачи · гонки')+' · '+d.members.length+'/4');
    sprint.preview(car,paint,draft.stripe,draft.kit);
    byId('cc-root').closest('.sheet').scrollTop=scroll;
  }
  async function pay(d,me){
    if(paying||d.paid[me]||!d.stake||d.members.length<2||draft.stake!==d.stake||draft.car!==(d.cars?.[me]??d.model)||draft.route!==d.route)return;
    paying=true;panel(d,me);
    try{
      save();
      for(let i=0;i<18&&!cloud.saved;i++){
        await cloud.flush();
        if(!cloud.saved)await new Promise(r=>setTimeout(r,120));
      }
      await cloud.transfer('cupPay',{room:trip.state.room,cup:d.id,stake:d.stake,route:d.route,car:draft.car},data);
      trip.send();
    }catch{
      toast('Проверяем взнос. Если отметка не появилась, проверь баланс и связь.');trip.send();
    }finally{
      paying=false;
      const latest=trip.state?.duel;
      if(byId('cc-root')&&latest?.id===d.id&&latest.phase==='invite')panel(latest,me);
    }
  }
  function edit(id,d,me){
    if(!draft||d.phase!=='invite'||draft.id!==d.id)return;
    const cmd=id.slice(6);
    if(/^Leg[0-4]$/.test(cmd)){draft.leg=+cmd.at(-1);return panel(d,me)}
    if(/^Peek[0-3]$/.test(cmd)){
      const pid=d.members[+cmd.at(-1)];
      if(!d.trim[pid])return;
      return ui.styling.open(d.cars?.[pid]??d.model,d.trim[pid],true,()=>{
        const current=trip.state?.duel;
        if(!current||current.id!==d.id)return ui.close();
        panel(current,me);
      },(d.names[pid]||'Соперник')+(series(d)?' · этап '+((draft.leg||0)+1):''),desk.specs(d.builds?.[pid]?.[draft.leg||0]));
    }
    if(cmd==='Road'){draft.section=draft.section===cmd?'':cmd;return panel(d,me)}
    if(!d.members.includes(me))return;
    if(cmd==='Pay')return pay(d,me);
    if(cmd.startsWith('Bot'))return desk.adjust(cmd,d);
    if(cmd==='Build'&&!d.paid[me]&&!paying){
      const roads=draft.builds.map((_,i)=>{
        const idx=series(d)?i:draft.route;
        const track=d.mode==='Custom'||d.mode==='Trophy'?path(d,idx):tracks[idx];
        return {track,svg:routeSvg(track),name:d.mode==='Custom'?leg(d,idx).name:track.name};
      });
      if(d.signed.includes(me))edit('duelCkTune',d,me);
      return desk.open(draft,roads,(plan,page)=>{
        const next=trip.state?.duel;
        if(next?.id!==d.id||next.phase!=='invite'||!next.members.includes(me))return ui.close();
        if(!plan||next.paid[me])return panel(next,me);
        draft.builds=plan;draft.leg=page;
        edit('duelCkTune',next,me);
      });
    }
    if(cmd==='Look'){
      if(d.paid[me]||paying)return;
      const car=draft.car;
      if(d.signed.includes(me))edit('duelCkTune',d,me);
      return ui.styling.open(car,[draft.paint,draft.stripe,draft.kit],true,recipe=>{
        const latest=trip.state?.duel;
        if(!latest||latest.id!==d.id||latest.phase!=='invite')return ui.close();
        if(!recipe||latest.paid[me])return panel(latest,me);
        if(draft.car!==car)return panel(latest,me);
        [draft.paint,draft.stripe,draft.kit]=recipe;
        edit('duelCkTune',latest,me);
      });
    }
    if(cmd==='Cars'){draft.pick=!draft.pick;return panel(d,me)}
    if(cmd==='Prev'||cmd==='Next'||/^Car(?:[0-9]|1[01])$/.test(cmd)){
      if(d.paid[me]||paying)return;
      draft.chosen=true;
      const next=cmd.startsWith('Car')?+cmd.slice(3):d.mode==='Trophy'?(draft.car===3?7:3):(draft.car+(cmd==='Next'?1:11))%12;
      if(d.mode==='Trophy'&&!rules.fourByFour.includes(next))return;
      desk.setCar(draft,next);
    }
    if(/^P\d$/.test(cmd))draft.paint=+cmd[1];
    if(/^S\d$/.test(cmd))draft.stripe=+cmd[1];
    if(cmd.startsWith('Track')){draft.route=+cmd.at(-1);draft.section=''}
    if(cmd.startsWith('Bet')&&!d.bots?.length)draft.stake=+cmd.slice(3);
    const {car,paint,stripe,route,stake,kit}=draft;
    const action=id==='duelGo'?'go':cmd==='Sign'?'sign':'tune';
    if(action==='tune')panel({...d,signed:d.signed.filter(pid=>pid!==me)},me);
    trip.send({duel:{id:d.id,stage:0,action,car,paint,stripe,route,stake,kit,builds:draft.builds,...(d.mode==='Outlaw'?{keys:true}:{})}});
  }
  function table(d,me){
    const list=d.standings||d.members.slice().sort((a,b)=>(d.places?.[a]||0)-(d.places?.[b]||0));
    const last=d.rounds.at(-1);
    return '<div class="cc-table">'+list.map((id,i)=>{
      const score=d.reason==='cancel'?'Отмена':['concede','survivor'].includes(d.reason)?(id===d.winner?'Победа':d.out[id]?'Выбыл · '+time(d.out[id]-d.start):'Сход'):last?'+'+last.award[id]+'　<b>'+d.scores[id]+' очк.</b>':d.mode==='Khinkal'&&d.tips[id]?d.quality[id]+'% · '+time(d.finish[id])+'<br><b>'+d.tips[id]+' очк.</b>':d.out[id]?'Выбыл · '+time(d.out[id]-d.start):d.mode==='Outlaw'&&d.meters?.[id]!=null&&!d.finish?.[id]?km(Math.max(0,path(d).length-d.meters[id]))+' до финиша':time(d.finish?.[id]);
      return '<div class="'+(id===me?'cc-me':'')+'"><b>'+(i+1)+'</b>'+badge(d,id)+'<span>'+html(d.names[id])+'</span><small>'+score+'</small></div>';
    }).join('')+'</div>';
  }
  function results(d,me){
    const reason={caught:'Патруль всех догнал',cancel:'Заезд отменён',timeout:'Время вышло',offline:'Связь потеряна',concede:'Соперник вышел',survivor:'Последний на трассе'};
    const name=d.practice&&d.winner?'Трасса пройдена':d.winner?d.winner===me?'Победа!':'Победа · '+html(d.names[d.winner]):reason[d.reason]||'Финиш';
    const keys=d.mode==='Outlaw'&&d.winner===me&&d.prize;
    const due=d.paid[me]&&(!d.winner||d.winner===me);
    const prize=due?(d.winner?'Банк '+coin(d.bank):'Возврат '+coin(d.stake))+' · забери в «Серебре»':'';
    const log=d.mode==='Khinkal'&&d.finish?.[me]?'<div><span>Заказ · '+d.quality[me]+'%</span><b>'+4*d.quality[me]+' очк.</b></div>'+
      '<div><span>Время · '+time(d.finish[me])+'</span><b>+'+(d.tips[me]-4*d.quality[me])+' очк.</b></div>':d.rounds.map(r=>'<div><span>'+stageName(d,r.route)+'</span><b>'+(r.times[me]?time(r.times[me]):'Без финиша')+'</b></div>').join('');
    sheet(name,'<div class="cc-end">'+(series(d)?'':sprint.closeFinish(d))+(d.mode==='Custom'?'<strong>'+html(d.cupName||d.custom.name)+' · '+km(d.series?seriesLength(d):path(d).length)+'</strong>':'')+table(d,me)+
      (d.mode==='Outlaw'?sprint.night.result(d,me,ui):'')+
      (d.unranked?'<p>Заезд с ботами · вне рейтинга</p>':'')+
      (d.winner&&reason[d.reason]?'<p>'+reason[d.reason]+'</p>':'')+
      (prize?b('duelCupBank',prize,'main'):d.paid[me]&&d.winner?'<p>Твой взнос −'+coin(d.stake)+'. Банк '+coin(d.bank)+' забирает '+html(d.names[d.winner])+'.</p>':'')+
      (log?'<div class="cc-log">'+log+'</div>':'')+
      (keys?'<div class="cc-share">'+b('duelAgain','Реванш')+b('duelBack','В село')+'</div>':
      (d.members.includes(me)&&d.reason!=='cancel'?b('duelAgain',d.practice?'Ещё заезд':'Реванш',prize?'':'main'):'')+(d.mode==='Custom'?b('rtList','Мои трассы'):'')+b('duelBack','В село'))+'</div>','duel',d.mode==='Outlaw'?title(d)+' · '+path(d).name:title(d));
  }
  function pursuit(d){
    const road=path(d),m=d.meters[trip.state.me],actors=[];
    function car(pid,s,side,facing,v){
      if(Math.abs(m-s)>160)return;
      const [x,z,a]=road.at(s,side);
      actors.push({x,z,a:a+facing,car:7,police:'uaz',pid:'laneCup'+pid,look:2,speed:v,paint:0,inside:0});
    }
    car('chase',rules.patrol(trip.now()-d.start),0,0,10.8);
    for(const [s,side] of rules.blocks(road.length))car(s,s,side,side>0?2.85:3.43,0);
    return actors;
  }
  function hud(d,me,confirm){
    if(d.phase==='pause'){
      if(!byId('cc-time')){
        const i=d.stage+1,t=d.series?path(d,i):tracks[i];
        play.innerHTML='<div class="cc-break"><section><small>'+(d.series?html(d.cupName):'КУБОК КУБАЧИ')+'　·　'+(d.stage+1)+' / '+legs(d)+(d.stake?' · '+coin(d.stake*Object.keys(d.paid).length):'')+'</small><h2>Общий зачёт</h2>'+sprint.closeFinish(d)+table(d,me)+
          '<div class="cc-route">'+(d.series?routeSvg(t):shapes[i])+'<span><small>Дальше · '+km(t.length)+'</small><strong>'+stageName(d,i)+'</strong></span></div>'+
          '<strong id="cc-time"></strong>'+b('duelQuit','Выйти')+'</section></div>';
      }
      byId('cc-time').textContent='Следующий старт через '+Math.max(0,Math.ceil((d.next-trip.now())/1000))+' с';
      byId('cc-time').nextSibling.textContent=confirm>performance.now()?'Сдаться?':'Выйти';
      return;
    }
    sprint.hud(d,confirm);
    const now=trip.now(),remaining=Math.ceil((d.dropAt-now)/1000);
    let hudBadge=byId('cc-hud');
    if(!hudBadge){
      hudBadge=document.createElement('div');hudBadge.id='cc-hud';play.appendChild(hudBadge);
    }
    const m=d.meters[me],out=d.out[me];
    let msg=series(d)?stageLabel(d):d.mode==='Knock'?'Отсев · '+Math.max(0,remaining)+' с':
      d.mode==='Trophy'?'Горный трофи':d.mode==='Khinkal'?'Хинкал '+d.quality[me]+'%':d.stake?'Банк '+coin(d.stake*Object.keys(d.paid).length):'Спринт';
    if(d.mode==='Breakout'){
      const tail=Math.round(m-rules.patrol(now-d.start));
      const block=rules.blocks(path(d).length).find(([s])=>s>m);
      msg=d.caught[me]?'★★★ Уходи!':block&&block[0]-m<80?(block[1]>0?'Левее ':'Правее ')+Math.round(block[0]-m)+' м':'★★★ '+Math.max(0,tail)+' м';
    }
    if(d.mode==='Custom'){
      const via=path(d).via,next=via.findIndex(s=>s>m);
      const dist=via[next]-m;
      msg=next<0?'К финишу':'Точка '+(next+1)+' · '+(dist>=1000?km(dist):Math.ceil(dist)+' м');
      if(d.finish[me])msg='Финиш';
      if(d.series&&now>=d.start&&byId('vs-goal'))byId('vs-goal').textContent=stageLabel(d)+' · '+km(Math.max(0,path(d).length-m));
    }
    if(d.mode==='Trophy'){
      const bend=trophy.turns.find(t=>t.s>m-2),gap=bend?bend.s-m:Infinity;
      const gate=trophy.gates.findIndex(g=>g>m);
      msg=gap<44?(bend.delta<0?'↰ Налево':'↱ Направо')+' · '+Math.max(0,Math.round(gap))+' м':
        gate<0?'Финиш':gate===trophy.gates.length-1?'Финишная прямая':'Ворота '+(gate+1)+' / '+trophy.gates.length;
    }
    if(d.mode==='Outlaw')msg=sprint.night.prompt(now,d,me);
    const item=leg(d);
    if(d.phase==='grid'||now<d.start)msg=series(d)?stageLabel(d):d.mode==='Custom'?item.anchors.length+(item.anchors.length<5?' точки':' точек'):series(d)?stageLabel(d):km(path(d).length);
    if(!series(d)&&d.finish[me])byId('vs-top').lastChild.disabled=true;
    if(out){
      msg='Вне гонки';
      byId('vs-goal').textContent='На трассе · '+d.members.filter(pid=>!d.out[pid]&&!d.finish[pid]).length;
      byId('vs-clock').textContent='До конца · '+Math.max(0,Math.ceil((d.until-now)/1000))+' с';
      byId('vs-count').textContent=d.mode==='Knock'?'Ты выбыл':'Патруль догнал';
      let board=byId('cc-watch');
      if(!board){
        board=document.createElement('div');board.id='cc-watch';play.appendChild(board);
      }
      const live=d.members.filter(id=>!d.out[id]&&!d.finish[id]).sort((a,b)=>d.meters[b]-d.meters[a]);
      const line='<small>ДО ФИНИША</small>'+live.map(id=>'<div>'+badge(d,id)+'<span>'+html(d.names[id])+'</span><b>'+Math.max(0,Math.ceil(path(d).length-d.meters[id]))+' м</b></div>').join('');
      if(board.content!==line){board.content=line;board.innerHTML=line}
    }
    if(hudBadge.textContent!==msg)hudBadge.textContent=msg;
    hudBadge.className=d.mode==='Outlaw'?sprint.night.skin():d.caught[me]||d.mode==='Knock'&&remaining<=8?'cc-alert':'';
  }
  return {has,title,banner,panel,edit,hud,pursuit,path};
};
