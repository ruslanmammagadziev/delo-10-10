window.KubachiAtelier=function({sheet,world,el,attach,tg,b,cars,h,save,html,carPhoto}){
  const {paint,get,put,names,colors,ink,glow,fabrics,decor}=window.KubachiTrim;
  const tabs=['Сборки','Кузов','Винил','Диски','Спорт','Салон'];
  const wraps=['Нет','Сдвиг','Линия','Когти','Волна','Шахматы','Ромб','Вираж','Утёс','Горы','Спринт','Ветер','Круг','Река','Стрела','Гравюра'];
  const trimNames=['Заводской','Графит','Коньяк','Гранат','Песок','Малахит','Сапфир','Жемчуг'];
  const accents=['Заводской','Чёрный','Орех','Медь','Красный','Бирюза','Алюминий','Слоновая кость'];
  const voices=['Сток','Бас','Спорт','Трек'];
  const motif=kit=>get(kit,'wrap')+8*get(kit,'vinyl');
  const builds=[
    ['Перевал',8,{ink:2,wrap:6,rim:2,alloy:2,sill:1,wing:1,coat:2,roof:1}],
    ['Ночной рейс',15,{ink:3,wrap:7,rim:2,alloy:3,sill:3,wing:3,glow:2,coat:1}],
    ['Ралли 05',10,{ink:5,wrap:3,rim:1,alloy:0,sill:2,wing:2,roof:1}],
    ['Гранат',11,{ink:0,wrap:1,rim:2,alloy:1,sill:1,wing:1,coat:3}],
    ['Иней',7,{ink:6,wrap:2,rim:3,alloy:1,sill:2,glow:1,coat:2}],
    ['Закат',9,{ink:1,wrap:5,rim:1,alloy:1,sill:3,wing:2,roof:1,glow:5}],
    ['Каспий',14,{ink:0,wrap:5,vinyl:1,rim:2,edge:2,coat:2,seat:7,fascia:6,seam:6,light:1,quilt:2,pipe:1}],
    ['Горец',3,{ink:2,wrap:1,vinyl:1,rim:3,alloy:2,sill:1,seat:2,fascia:1,wheel:2,seam:3,quilt:1,panel:2,pipe:1}],
    ['Серебро',7,{ink:1,wrap:7,vinyl:1,rim:1,edge:3,coat:2,seat:1,fascia:1,seam:6,light:7,quilt:3,panel:3,pipe:2}],
    ['Турбо',1,{ink:0,wrap:3,vinyl:1,rim:2,wing:3,sill:3,roof:1,seat:3,fascia:1,seam:4,wheel:3,quilt:1,panel:1,light:3,pipe:3}],
    ['Полночь',13,{ink:7,wrap:0,vinyl:1,rim:2,alloy:1,edge:1,sill:2,glow:6,seat:6,fascia:1,wheel:7,seam:7,light:6,quilt:1,pipe:2}],
    ['Атака',12,{ink:1,wrap:6,vinyl:1,rim:1,alloy:1,wing:2,sill:3,roof:1,seat:5,wheel:1,seam:5,panel:1,quilt:3,light:2,pipe:3}]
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
    draft={owner,specs,paint:base,stripe:band,kit:value,car,race,done,inside:0,pan:0,angle:angles[0],tab:0,initial:paint(base,value)};
    el.querySelector('[data-go="close"]').dataset.go='kitLeave';
    tg.back(()=>act('kitLeave'));
    attach(()=>{window.EngineSound?.stopPreview?.();clearTimeout(delay);cancelAnimationFrame(frame);frame=delay=0;draft=null});
    const view=$('kit-view');
    let drag;
    view.onpointerdown=e=>{e.preventDefault();drag=[e.pointerId,e.clientX,draft.inside?draft.pan:draft.angle];view.setPointerCapture(e.pointerId)};
    view.onpointermove=e=>{
      if(drag?.[0]!==e.pointerId)return;
      if(draft.inside)draft.pan=Math.min(.55,Math.max(-.75,drag[2]+(drag[1]-e.clientX)*1.8/view.clientWidth));
      else draft.angle=drag[2]+(drag[1]-e.clientX)*Math.PI*1.9/view.clientWidth;draw();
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
      const options=['Спереди','Сбоку','Сзади','За рулём','Кресла'].map((x,i)=>select('View'+i,x,i>2?draft.inside===i-2:!draft.inside&&Math.abs(Math.atan2(Math.sin(angle-angles[i]),Math.cos(angle-angles[i])))<.21)).join('');
      if(view.dataset.current!==options){view.innerHTML=options;view.dataset.current=options}
      clearTimeout(delay);
      try{
        if(!world.previewTrim(c,car,paint,stripe,kit,draft.inside?draft.pan:angle,draft.inside)){delay=setTimeout(draw,160);return}
        c.hidden=false;c.previousElementSibling.hidden=true;
      }catch(e){c.hidden=true;c.previousElementSibling.hidden=false;$('kit-turn').textContent='Превью недоступно'}
    });
  }
  function group(part,title,labels,palette){
    const at=part==='wrap'?motif(draft.kit):part==='color'?tone():part==='stripe'?draft.stripe:get(draft.kit,part);
    const options=labels.map((s,i)=>{
      if(!palette)return select('Set'+part+i,s,i===at);
      return '<button data-go="kitSet'+part+i+'" title="'+s+'" aria-label="'+s+'" aria-pressed="'+(i===at)+'" style="--tint:'+palette[i]+'">'+(!i&&['seat','fascia','wheel','seam','glow','light'].includes(part)?'×':'')+'</button>';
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
        ['Винил',draft.stripe&&!motif(kit)?'Полосы':wraps[motif(kit)]+(draft.stripe?' · полосы':'')],
        ['Диски',['Сток','Пять спиц','Турбина','Ралли'][get(kit,'rim')]],
        ['Обвес',['Сток','Пороги','Аэро','Диффузор'][get(kit,'sill')]],
        ['Сиденья',trimNames[get(kit,'seat')]],['Панель',trimNames[get(kit,'fascia')]],
        ['Руль',trimNames[get(kit,'wheel')]],['Свет',neon[get(kit,'light')]],['Звук',voices[get(kit,'pipe')]],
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
      content=group('wrap','Графика',wraps)+
        group('ink','Акцент',inkNames,ink.map(hex))+group('stripe','Двойная полоса',['Нет','Крем','Графит','Медь']);
    }else if(tab===3){
      content=group('rim','Диски',['Сток','Пять спиц','Турбина','Ралли'])+
        (get(kit,'rim')?group('alloy','Отделка дисков',['Серебро','Графит','Бронза','Акцент'])+group('edge','Кант обода',['Сток','Акцент','Белый','Чёрный']):'<p>Выбери новый диск, чтобы сменить отделку.</p>')+
        group('glow','Подсветка днища',neon,glow.map(hex));
    }else if(tab===4){
      content=group('pipe',car===11?'Звук электромотора':'Звук двигателя',voices)+
        '<div class="kt-row kt-audio">'+b('kitRev','▶  Послушать разгон')+'</div>'+group('wing','Спойлер',['Нет','Кромка','Спорт','GT'])+group('sill','Обвес',['Сток','Пороги','Аэро','Диффузор'])+group('ink','Акцент',inkNames,ink.map(hex));
    }else{
      const palette=fabrics.map(hex);
      content=group('seat','Обивка кресел',trimNames,palette)+group('quilt','Прострочка',['Сток','Ромбы','Вдоль','Поперёк'])+
        group('fascia','Панель',trimNames,palette)+group('panel','Фактура',['Сток','Карбон','Орех','Металл'])+
        group('wheel','Руль',trimNames,palette)+group('seam','Вставки',accents,decor.map(hex))+group('light','Контурный свет',neon,glow.map(hex));
    }
    const parts=$('kit-parts'),scroll=parts.scrollTop;parts.innerHTML=content;parts.scrollTop=scroll;
    $('kit-apply').innerHTML='<small>'+(race?'Отделка не расходует очки сборки.':price?'Перекраска стоит 120 ✦. Детали бесплатно.':'Без изменения цвета · бесплатно')+'</small><div class="kt-row">'+
      b('kitReset','Сток')+b('kitApply',price?'Установить · 120 ✦':race?'Применить':'Установить','main')+'</div>';
    draw();
  }
  function act(id){
    if(!draft)return;
    const k=id.slice(3),n=Number(k.match(/\d+$/)?.[0]);
    if(k==='Leave')return draft.done(null);
    if(draft.owner&&!k.startsWith('View'))return;
    if(k==='Rev'){
      if(!window.EngineSound?.preview?.(draft.car,draft.kit,draft.race))$('kit-parts').querySelector('.kt-audio button').textContent='Включи звук в игре';
      return;
    }
    if(!k.startsWith('View'))window.EngineSound?.stopPreview?.();
    if(k==='Apply')return draft.done([draft.paint,draft.stripe,draft.kit]);
    if(k.startsWith('View')){draft.inside=Math.max(0,n-2);draft.pan=0;if(!draft.inside)draft.angle=angles[n];return draw()}
    if(k.startsWith('Tab')){draft.tab=n;draft.inside=n===5?1:0;draft.pan=0;draft.slot=null;$('kit-parts').scrollTop=0}
    if(k==='Reset')Object.assign(draft,{paint:0,stripe:0,kit:0,slot:null});
    if(k.startsWith('Mix')){
      const [,base,mod]=builds[n];
      draft.stripe=draft.kit=0;setColor(base);
      for(const [part,v] of Object.entries(mod))draft.kit=put(draft.kit,part,v);
      draft.slot=null;draft.inside=0;draft.angle=angles[1];
    }
    const choice=/^Set([a-z]+)(\d+)$/.exec(k);
    if(choice){
      const part=choice[1],v=+choice[2];
      if(part==='color')setColor(v);
      else if(part==='stripe')draft.stripe=v;
      else if(part==='wrap')draft.kit=put(put(draft.kit,'wrap',v),'vinyl',v>>3);
      else draft.kit=put(draft.kit,part,v);
      if(part!=='pipe'){
        const inside=draft.tab===5?(['seat','quilt'].includes(part)?2:1):0;
        if(inside!==draft.inside)draft.pan=0;
        draft.inside=inside;
      }
      if(['rim','alloy','edge','glow','sill','wrap'].includes(part))draft.angle=angles[1];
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
