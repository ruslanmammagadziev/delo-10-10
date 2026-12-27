window.KubachiAtelier=function({sheet,world,el,attach,tg,b,cars,h,save,html,carPhoto}){
  const {paint,get,put,names,colors,ink,glow}=window.KubachiTrim;
  const tabs=['Сборки','Кузов','Винил','Диски','Обвес'];
  const builds=[
    ['Перевал',8,{ink:2,wrap:6,rim:2,alloy:2,sill:1,wing:1,coat:2,roof:1}],
    ['Ночной рейс',15,{ink:3,wrap:7,rim:2,alloy:3,sill:3,wing:3,glow:2,coat:1}],
    ['Ралли 05',10,{ink:5,wrap:3,rim:1,alloy:0,sill:2,wing:2,roof:1}],
    ['Гранат',11,{ink:0,wrap:1,rim:2,alloy:1,sill:1,wing:1,coat:3}],
    ['Иней',7,{ink:6,wrap:2,rim:3,alloy:1,sill:2,glow:1,coat:2}],
    ['Закат',9,{ink:1,wrap:5,rim:1,alloy:1,sill:3,wing:2,roof:1,glow:5}]
  ];
  const hex=n=>'#'+n.toString(16).padStart(6,'0');
  const inkNames=['Кость','Чёрный','Медь','Мята','Красный','Жёлтый','Синий','Розовый'];
  const neon=['Выкл.','Лёд','Мята','Алый','Синий','Янтарь','Фиолетовый','Белый'];
  const angles=[.77,Math.PI*.5,2.38];
  let draft=null,frame,delay;
  const $=id=>document.getElementById(id);
  const select=(id,label,on,css='')=>'<button data-go="kit'+id+'" aria-pressed="'+on+'" class="'+css+'">'+label+'</button>';
  const tone=()=>paint(draft.paint,draft.kit);
  const setColor=i=>{draft.kit=put(draft.kit,'tone',i>6?i:0);draft.paint=i<=6?i:0};
  const slots=()=>h.builds?.[draft.car]||[];
  function look(car){return [h.paint[car]||0,h.livery?.[car]||0,h.kits?.[car]||0]}
  function open(car,recipe,race,done,owner,specs=[]){
    const [base,band,value=0]=recipe;
    sheet('','<div id="kit-root"><div id="kit-view"><img src="'+carPhoto(car)+'" alt=""><canvas id="kit-car" width="736" height="356" hidden></canvas>'+
      '<span id="kit-turn">↔</span></div><div id="kit-views"></div><div id="kit-tabs"></div>'+
      '<div id="kit-parts"></div><div id="kit-apply"></div></div>','styling',cars[car]+'　·　'+(race?'Гоночная сборка':'Тюнинг'));
    draft={owner,specs,paint:base,stripe:band,kit:value,car,race,done,angle:angles[0],tab:0,initial:paint(base,value)};
    el.querySelector('[data-go="close"]').dataset.go='kitLeave';
    tg.back(()=>act('kitLeave'));
    attach(()=>{clearTimeout(delay);cancelAnimationFrame(frame);frame=delay=0;draft=null});
    const view=$('kit-view');
    let drag;
    view.onpointerdown=e=>{e.preventDefault();drag=[e.pointerId,e.clientX,draft.angle];view.setPointerCapture(e.pointerId)};
    view.onpointermove=e=>{
      if(drag?.[0]!==e.pointerId)return;
      draft.angle=drag[2]+(drag[1]-e.clientX)*Math.PI*1.9/view.clientWidth;draw();
    };
    view.onpointercancel=view.onpointerup=view.onlostpointercapture=()=>{drag=null};
    render();
  }
  function draw(){
    if(!draft||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const c=$('kit-car');if(!draft||!c)return;
      const {car,paint,stripe,kit,angle}=draft;
      const view=$('kit-views');
      const options=['Спереди','Сбоку','Сзади'].map((x,i)=>select('View'+i,x,Math.abs(Math.atan2(Math.sin(angle-angles[i]),Math.cos(angle-angles[i])))<.21)).join('');
      if(view.dataset.current!==options){view.innerHTML=options;view.dataset.current=options}
      clearTimeout(delay);
      try{
        if(!world.previewTrim(c,car,paint,stripe,kit,angle)){delay=setTimeout(draw,160);return}
        c.hidden=false;c.previousElementSibling.hidden=true;
      }catch(e){c.hidden=true;c.previousElementSibling.hidden=false;$('kit-turn').textContent='Превью недоступно'}
    });
  }
  function group(part,title,labels,palette){
    const at=part==='color'?tone():part==='stripe'?draft.stripe:get(draft.kit,part);
    const options=labels.map((s,i)=>{
      if(!palette)return select('Set'+part+i,s,i===at);
      return '<button data-go="kitSet'+part+i+'" title="'+s+'" aria-label="'+s+'" aria-pressed="'+(i===at)+'" style="--tint:'+palette[i]+'">'+(part==='glow'&&!i?'×':'')+'</button>';
    }).join('');
    return '<div class="kt-title">'+title+(palette?'<span>'+labels[at]+'</span>':'')+'</div><div class="'+(palette?'kt-palette':'kt-row')+' kt-'+part+'">'+options+'</div>';
  }
  function render(){
    const {kit,tab,car,race}=draft,price=race||tone()===draft.initial?0:120;
    $('kit-tabs').innerHTML=tabs.map((t,i)=>select('Tab'+i,t,i===tab)).join('');
    let content;
    if(draft.owner){
      $('kit-tabs').hidden=true;
      partsInfo();draw();return;
    }
    function partsInfo(){
      const lines=[
        ...draft.specs,
        ['Кузов',names[tone()]+' · '+['Лак','Мат','Перламутр','Хром'][get(kit,'coat')]],
        ['Винил',draft.stripe&&!get(kit,'wrap')?'Полосы':['Нет','Сдвиг','Линия','Когти','Волна','Шахматы','Ромб','Вираж'][get(kit,'wrap')]+(draft.stripe?' · полосы':'')],
        ['Диски',['Сток','Пять спиц','Турбина','Ралли'][get(kit,'rim')]],
        ['Обвес',['Сток','Пороги','Аэро','Диффузор'][get(kit,'sill')]],
        ['Спойлер',['Нет','Кромка','Спорт','GT'][get(kit,'wing')]]
      ];
      $('kit-parts').innerHTML='<div class="kt-driver">'+html(draft.owner)+'</div>'+lines.map(([k,v])=>'<div class="kt-title">'+k+'<span>'+v+'</span></div>').join('');
      $('kit-apply').innerHTML=b('kitLeave','К участникам','main');
    }
    if(tab===0){
      content='<div class="kt-builds">'+builds.map(([name,c,mods],i)=>b('kitMix'+i,'<i style="--tint:'+colors[c]+';--stripe:'+hex(ink[mods.ink])+'"></i>'+name)).join('')+'</div>'+
        '<div class="kt-title">Мои сборки<span>'+cars[car]+'</span></div><div class="kt-row">'+[0,1,2].map(i=>{
          const s=slots()[i];
          return b('kitSlot'+i,s?'<i style="--tint:'+colors[paint(s[0],s[2])]+'"></i> № '+(i+1)+(draft.saved===i?' ✓':''):'＋ Слот '+(i+1));
        }).join('')+'</div>'+
        (draft.slot!=null?'<div class="kt-row kt-store">'+b('kitLoad','Примерить')+b('kitKeep','Перезаписать № '+(draft.slot+1))+'</div>':'');
    }else if(tab===1){
      content=group('color','Цвет',names,colors)+group('coat','Покрытие',['Лак','Мат','Перламутр','Хром'])+group('roof','Крыша',['В цвет','Чёрная']);
    }else if(tab===2){
      content=group('wrap','Графика',['Без рисунка','Сдвиг','Линия','Когти','Волна','Шахматы','Ромб','Вираж'])+
        group('ink','Акцент',inkNames,ink.map(hex))+group('stripe','Двойная полоса',['Нет','Крем','Графит','Медь']);
    }else if(tab===3){
      content=group('rim','Диски',['Сток','Пять спиц','Турбина','Ралли'])+
        (get(kit,'rim')?group('alloy','Отделка дисков',['Серебро','Графит','Бронза','Акцент']):'<p>Выбери новый диск, чтобы сменить отделку.</p>')+
        group('glow','Подсветка днища',neon,glow.map(hex));
    }else{
      content=group('wing','Спойлер',['Нет','Кромка','Спорт','GT'])+group('sill','Обвес',['Сток','Пороги','Аэро','Диффузор'])+group('ink','Акцент',inkNames,ink.map(hex));
    }
    const parts=$('kit-parts'),scroll=parts.scrollTop;parts.innerHTML=content;parts.scrollTop=scroll;
    $('kit-apply').innerHTML='<small>'+(race?'Отделка не расходует очки сборки.':price?'Перекраска стоит 120 ✦. Детали бесплатно.':'Без изменения цвета · бесплатно')+'</small><div class="kt-row">'+
      b('kitReset','Сток')+b('kitApply',price?'Установить · 120 ✦':race?'Применить':'Установить','main')+'</div>';
    draw();
  }
  function act(id){
    if(!draft)return;
    const k=id.slice(3),n=Number(k.at(-1));
    if(k==='Leave')return draft.done(null);
    if(draft.owner&&!k.startsWith('View'))return;
    if(k==='Apply')return draft.done([draft.paint,draft.stripe,draft.kit]);
    if(k.startsWith('View')){draft.angle=angles[n];return draw()}
    if(k.startsWith('Tab')){draft.tab=n;draft.slot=null;$('kit-parts').scrollTop=0}
    if(k==='Reset')Object.assign(draft,{paint:0,stripe:0,kit:0,slot:null});
    if(k.startsWith('Mix')){
      const [,base,mod]=builds[n];
      draft.stripe=draft.kit=0;setColor(base);
      for(const [part,v] of Object.entries(mod))draft.kit=put(draft.kit,part,v);
      draft.slot=null;draft.angle=angles[1];
    }
    const choice=/^Set([a-z]+)(\d+)$/.exec(k);
    if(choice){
      const part=choice[1],v=+choice[2];
      if(part==='color')setColor(v);
      else if(part==='stripe')draft.stripe=v;
      else draft.kit=put(draft.kit,part,v);
      if(['rim','alloy','glow','sill','wrap'].includes(part))draft.angle=angles[1];
      if(part==='wing')draft.angle=angles[2];
      if(part==='stripe')draft.angle=angles[0];
    }
    if(k.startsWith('Slot')){
      draft.slot=n;
      if(!slots()[n])return act('kitKeep');
    }
    if(k==='Load'&&slots()[draft.slot]){
      [draft.paint,draft.stripe,draft.kit]=slots()[draft.slot];draft.slot=null;
    }
    if(k==='Keep'&&draft.slot!=null){
      h.builds||={};h.builds[draft.car]||=[];
      h.builds[draft.car][draft.slot]=[draft.paint,draft.stripe,draft.kit];
      draft.saved=draft.slot;save();draft.slot=null;
    }
    render();
  }
  return {open,look,act};
};
