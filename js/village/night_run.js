// Same model, paint and trim on the podium, in the collection and at the wheel.
window.KubachiNightPreview=(()=>{
  // Keep only one 228x100 thumbnail per model. Reuse the podium render
  // and load other liveries only when visible in the collection strip.
  const gallery=new Map();
  function show(canvas,source){
    if(canvas!==source)canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
    canvas.hidden=false;canvas.previousElementSibling.hidden=true;
  }
  return function(world,canvas,t){
    const draw=()=>{
      if(!canvas?.isConnected||!world.previewTrim)return;
      const cached=gallery.get(t.car);
      if(canvas.dataset.nightThumb&&cached?.contest===t.contest)return show(canvas,cached.image);
      try{
        if(!world.previewTrim(canvas,t.car,t.paint,t.stripe,t.kit))return setTimeout(draw,180);
        show(canvas,canvas);
        const image=document.createElement('canvas');
        image.width=228;image.height=100;
        image.getContext('2d').drawImage(canvas,0,0,image.width,image.height);
        gallery.set(t.car,{contest:t.contest,image});
        const thumb=document.querySelector('.gr-strip [data-night-thumb="'+t.car+'"]');
        if(thumb&&thumb!==canvas)show(thumb,image);
      }catch{} // Keep the model photo on devices without render-to-texture.
    };
    draw();
  };
})();
// A single timeline for the dark stage, the racing line and the cars that
// actually occupy the road. No private timers for the passenger or host.
window.KubachiNightRun=function(T,world,p,trip){
  const stage=KubachiNightStage(T,world,p),road=window.NightRoad;
  let previous=new Map(),warning,at=0,trackId,reset;
  function clear(){
    previous.clear();warning=trackId=reset=null;at=0;stage.clear();
  }
  function frame(d,path,now,m,rivals){
    const me=trip.state.me;
    if(trackId!==d.id||reset!==d.recovery[me]){
      clear();trackId=d.id;reset=d.recovery[me];
    }
    if(!d.start||now<d.start)now=d.start||now;
    const interval=now-at,actors=[],next=new Map();
    warning=null;
    for(const c of road.cars(d,path,now,m)){
      const gap=c.m-m;
      if(gap< -49||gap>148)continue;
      if(gap>=0&&(!warning||gap<warning.ahead))warning={...c,ahead:gap};
      const old=previous.get(c.id);
      const from=old&&interval>=0&&interval<=270&&Math.hypot(old.x-c.x,old.z-c.z)<4.5?
        {x:old.x,z:old.z,a:old.a}:null;
      const actor={...c,pid:'laneNight'+c.id,paint:c.patrol?0:[2,4,1,3][c.car]||0,
        police:c.patrol?'uaz':'',beacon:(now-d.start)*.0046,hero:c.patrol?2:1,look:2,profile:0,inside:0,
        travelSpeed:c.speed,run:c.speed>0,peer:true,courseBody:true,sweepFrom:from};
      next.set(c.id,{x:c.x,z:c.z,a:c.a});actors.push(actor);
    }
    previous=next;at=now;
    return {actors,draw:()=>stage.frame(path,m,Math.max(0,now-(d.start||now)),road.plan(d,path),actors,rivals)};
  }
  function danger(){return warning&&warning.ahead<(warning.kind==='traffic'?114:99)}
  function prompt(now,d,me){
    if(!d.start||now<d.start||d.finish[me]||!danger())return 'Ночной заезд';
    const label={block:'Заслон',ambush:'Засада',traffic:'Встречка'}[warning.kind];
    return label+' · '+Math.ceil(warning.ahead)+' м\n'+(warning.open<0?'← Левее':'Правее →');
  }
  const skin=()=>danger()?'nr-alert'+(warning.ahead<38?' nr-close':''):'nr-clock';
  function rules(keys,d){
    return '<div class="nr-rules"><b>'+(keys?'Приз — копия авто с тюнингом':'Тренировка · без приза')+'</b>'+
      (keys?'Победителю достанется машина ближайшего соперника. Другу нужно проехать полтрассы'+(d.bots?.length?', бот участвует сразу':'')+'. Свои машины остаются у всех.':
        'Чтобы выиграть машину, выбери «Знатоки» или «Мастера».')+'</div>';
  }
  function result(d,me,{b,html,cars,carPhoto,cloud}){
    if(!d.winner||d.reason!=='finish')return '';
    if(d.bots?.length&&!d.level)return '<p>Тренировка завершена. На уровне «Знатоки» можно выиграть ключи.</p>';
    if(!d.prize)return d.winner===me?'<p>Ключи не разыграны. Нужен соперник, прошедший половину трассы.</p>':'';
    const q=d.prize;
    if(d.winner!==me)return '<p>Твоя машина остаётся в гараже.</p>';
    // The SQL unique constraint decides if this is a new trophy. Never
    // grant an unlock from the candidate row in a room snapshot alone.
    const stamp=d.id;
    requestAnimationFrame(()=>{
      if(trip.state?.duel?.id===stamp)KubachiNightPreview(world,document.getElementById('nr-podium'),q);
    });
    cloud.refreshTrophies().then(items=>{
      const caption=document.getElementById('nr-receipt');
      if(!caption||trip.state?.duel?.id!==stamp)return;
      const entry=items.find(t=>t.car===q.car);
      caption.textContent=entry?.contest===stamp?'Ключи в гараже':entry?'Уже в коллекции':'Проверь в гараже';
    }).catch(()=>{});
    return '<div class="nr-receipt"><img alt="" src="'+carPhoto(q.car)+'"><canvas id="nr-podium" width="342" height="150" hidden></canvas><span><small id="nr-receipt">Ночной трофей</small><strong>'+html(cars[q.car])+'</strong>'+html(q.rival)+'</span></div>'+b('nightPrize'+q.car,'К трофеям','main');
  }
  return {frame,prompt,skin,clear,rules,result};
};
