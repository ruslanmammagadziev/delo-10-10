window.KubachiRaceDesk=function({b,sheet,el,tg,trip,html,cars}){
  const R=window.RaceGarage;
  const names=['Двигатель','Коробка','Подвеска','Нитро'];
  const parts=[['Завод','I','II','III'],['Завод','Короткая','Длинная','Быстрая'],
    ['Завод','Грунт','Спорт','Адаптив'],['Нет','1 заряд','2 заряда','3 заряда']];
  const hints=[['Штатная тяга','Бодрее на старте','Сильнее на подъёмах','Самая высокая тяга'],
    ['Плавные переключения','Быстрый выход из поворотов','Выше скорость, медленнее старт','Быстрее меняет передачи'],
    ['Обычный ход пружин','Мягче на кочках, больше ход','Точнее в дуге, жёстче на кочках','Меньше раскачки на неровностях'],
    ['Без ускорителя','4,6 с тяги · заряд вернётся через 14 с','Каждый заряд на 4,6 с · пауза 6 с · восстановление 14 с','Три разгона по 4,6 с · пауза 6 с · восстановление 14 с']];
  const styles=['Виражи','Прямая','Кочки','Спринт'];
  const levels=['Новички','Знатоки','Мастера'];
  const bots=d=>d.bots?.length||0;
  const space=d=>d.members.length-bots(d)<4;
  const guests=d=>bots(d)?'<div class="rd-detail">'+levels[d.level]+(d.mode==='Outlaw'?(d.level?' · гонка за ключи':' · тренировка'):' · без ставок и наград')+'</div>':'';
  function garage(draft,prefix,canChange){
    const car=draft.car;
    const title='<strong>'+cars[car]+(canChange?'　⌄':'')+'</strong><small>'+R.profiles[car][0]+'</small>';
    return canChange?b(prefix+'Cars',title,'rd-choice'):title;
  }
  function picker(draft,prefix,choices){
    if(!draft.pick)return '';
    return '<div class="rd-models">'+R.profiles.map(([benefit],i)=>choices&&!choices.includes(i)?'':b(prefix+'Car'+i,
      '<strong>'+cars[i]+'</strong><small>'+benefit+'</small>',i===draft.car?'rd-on':'')).join('')+'</div>';
  }
  function setCar(draft,next){
    (draft.looks??={})[draft.car]=[draft.paint,draft.stripe,draft.kit];
    draft.car=next;draft.pick=false;
    if(draft.looks[next])[draft.paint,draft.stripe,draft.kit]=draft.looks[next];
  }
  function controls(d,me,pre,draft,off=false){
    const host=d.host===me,n=bots(d),level=d.level??1,leg=draft.leg||0;
    const used=R.cost(draft.builds[leg]);
    const col='<div class="rd-tune">'+b(pre+'Look','Кузов и салон ›','',off)+
      b(pre+'Build','Сборка <strong>'+used+'/10</strong> ›','rd-wrench',off)+'</div>';
    const paid=draft.stake||Object.keys(d.paid||{}).length;
    if(paid)return col+'<div class="rd-detail">На ставках играют только друзья</div>';
    if(!host||!space(d))return col+guests(d);
    const btn=(id,txt,disabled)=>b(pre+'Bot'+id,txt,'',disabled);
    const full=d.members.length===4;
    const message=d.mode==='Outlaw'?(full?'Друг займёт место бота':'Можно звать друзей'):
      'Без ставок и наград · '+(full?'друг займёт место ИИ':'можно звать друзей');
    return col+'<div class="rd-bots">'+(!n?b(pre+'BotAdd','<span>Добавить ботов</span><b>+</b>','rd-add'):
      '<div class="rd-count">'+btn('Sub','−',false)+'<b>Боты · '+n+'</b>'+btn('Add','+',d.members.length>=4)+'</div>'+
      b(pre+'BotNext',levels[level]+'　›','rd-level'))+'</div>'+
      (n?'<div class="rd-detail">'+message+'</div>':'');
  }
  function adjust(id,d){
    const count=bots(d)+(id.endsWith('Add')?1:id.endsWith('Sub')?-1:0);
    const level=((d.level??1)+(id.endsWith('Next')?1:0))%3;
    trip.send({duel:{action:'bots',id:d.id,count,level}});
  }
  let page,plan,tracks,exit,model;
  // Short company rounds have no boost button or track survey.
  const preset=i=>tracks[page].noBoost?[...R.presets[i].slice(0,3),0]:R.presets[i];
  function open(draft,road,cb){
    model=draft.car;tracks=road;page=draft.leg||0;exit=cb;
    plan=draft.builds.map(row=>row.slice());
    sheet('','<div id="dyn"></div>','engineering','Сборка　/　'+cars[model]);
    tg.back(()=>act('dynExit'));draw();
  }
  function draw(){
    const {track,name,svg,noBoost}=tracks[page],tune=plan[page],used=R.cost(tune),stats=R.setup(tune,model);
    const turns=track?.turns.length,distance=Math.round(track?.length||0);
    const bend=(track?.turns||[]).reduce((n,t)=>n+Math.abs(t.delta),0)*1000/Math.max(1,distance);
    const pick=distance<800?3:bend>4.45?0:1;
    const option=(id,label,sel,disabled=false)=>b('dyn'+id,label,sel?'rd-selected':'',disabled).replace('<button','<button aria-pressed="'+sel+'"');
    const bills=R.prices.flatMap((price,i)=>Array(price[tune[i]]).fill(i)).concat(Array(R.budget-used).fill(4));
    const legs=plan.length===1?'':'<div class="rd-legs"><span>Этап</span>'+plan.map((_,i)=>option('Leg'+i,i+1,i===page)).join('')+'</div>';
    const cards=parts.map((row,i)=>{
      if(noBoost&&i===3)return '';
      const opts=row.map((label,j)=>{
        const price=R.prices[i][j],short=used-R.prices[i][tune[i]]+price-R.budget;
        return option('P'+i+j,label+'<small>'+(!price?'0':short>0?'ещё '+short:price+' очк.')+'</small>',j===tune[i],short>0);
      }).join('');
      return '<div class="rd-part rd-'+i+'"><div><b>'+names[i]+'</b><span>'+hints[i][tune[i]]+'</span></div><div class="rd-options">'+opts+'</div></div>';
    }).join('');
    const node=el.querySelector('#dyn');
    node.innerHTML=legs+'<div class="rd-road">'+(svg||'')+'<div><b>'+html(name)+'</b><span>'+(track?distance+' м · поворотов '+turns:'Заезд без нитро')+'</span></div>'+
      '<strong>'+Math.round(R.top(stats)*3.6)+'<small>км/ч</small></strong></div>'+
      '<div class="rd-styles">'+styles.map((s,i)=>option('Style'+i,s,preset(i).every((x,k)=>tune[k]===x))).join('')+'</div>'+
      (track?'<div class="rd-hint">'+(pick===3?'Короткий заезд':pick===0?'Много виражей':'Длинные прямые')+' · попробуй «'+styles[pick]+'»</div>':'')+cards+
      '<div class="rd-total"><div><span><b>'+used+' / 10</b> очков'+(plan.length>1?' на этап':'')+'</span><div class="rd-meter">'+bills.map(i=>'<i class="rd-'+i+'"></i>').join('')+'</div></div>'+
      '<div class="rd-save">'+b('dynReset',plan.length>1?'Сбросить этап':'Сбросить')+b('dynSave',plan.length>1?'Сохранить всё':'Применить','main')+'</div></div>';
  }
  function act(id){
    if(id==='dynExit'||id==='close'||id==='dynSave')return exit(id==='dynSave'?plan:null,page);
    if(id.startsWith('dynLeg'))page=+id.at(-1);
    else if(id.startsWith('dynP')){
      const row=plan[page].slice();
      row[+id.at(-2)]=+id.at(-1);
      if(R.cost(row)<=R.budget)plan[page]=row;
    }else if(id.startsWith('dynStyle'))plan[page]=preset(+id.at(-1)).slice();
    else if(id==='dynReset')plan[page]=[0,0,0,0];
    draw();
  }
  function specs(tune){
    if(!tune)return [];
    return names.map((label,i)=>[label,parts[i][tune[i]]]);
  }
  const botTitle=(d,id,i)=>styles[R.presets.findIndex(row=>row.every((v,k)=>v===d.builds[id][i][k]))]||'Готов';
  return {garage,picker,setCar,guests,specs,botTitle,controls,adjust,space,open,act,plan:(d,me)=>d.builds?.[me]||R.plan(d)};
};
