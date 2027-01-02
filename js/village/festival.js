// Shared rendezvous. The server owns the clock, one contribution per player,
// and the voting ledger. Models and lamps are drawn in the current 3D world.
window.KubachiFestival=function(ui){
  const {world,T,p,h,cam,b,html,icon,carPhoto,cars,place,travel,toast,seat,self,now,show,draw,byId,signal,go,close,
    current,canMove,submit,wake,clearHUD,playHorn}=ui;
  const rules=FestivalRules,run=KubachiLiveRun(ui);
  const cycle=()=>rules.round(now());
  const empty=()=>({cars:[],helpers:[],score:0,helped:false,model:null});
  const titles={players:'Кого позвать',race:'Гонки села',meet:'Автосходка'};
  let displayCar=false,slot=0,board=empty(),last=0,pending=false,redirect='',seen=-1,props=null;
  const handles=k=>Object.hasOwn(titles,k);
  const button=(id,label,primary=false,off=false)=>b('lf:'+id,label,primary?'main':'',off||pending);
  const note=text=>'<p class="lv-note">'+text+'</p>';
  const nick=pid=>pid===seat()?self():byId(pid)?.name||'Гость';
  const remaining=()=>Math.max(1,Math.ceil(((cycle()+1)*rules.period-now())/60000));
  function cards(){
    return '<div class="lv-duo lf-games">'+run.card()+b('lf:meet','<strong>Автосходка</strong><small>'+
      (board.cars.length?'На показе · '+board.cars.length:'У отеля')+'</small>','lf-game lf-cars')+'</div>';
  }
  function meetPage(){
    const listed=board.cars.some(q=>q.pid===seat()),onSite=rules.atMeet(p),top=board.cars[0];
    const rows=board.cars.map(u=>{
      const me=u.pid===seat(),name=html(nick(u.pid));
      return '<div class="lf-row"><img src="'+carPhoto(u.car)+'" alt=""><span><strong>'+cars[u.car]+'</strong><small>'+
        name+(me?' · ты':'')+'</small></span>'+
        (me?'<b>♥ '+u.votes+'</b>':b('lf:vote:'+u.pid,(u.mine?'♥ ':'♡ ')+u.votes,'lf-vote',board.voted||pending)
          .replace('<button','<button aria-label="Голос за '+name+'"'))+'</div>';
    }).join('');
    const hero=top?.votes?' lf-winner" style="--winner:url('+carPhoto(top.car)+')':'';
    return '<div class="lf-cover lf-show'+hero+'"><small>У ОТЕЛЯ · ЕЩЁ '+remaining()+' МИН</small><strong>'+
      (top?.votes?'Лидер · '+html(nick(top.pid)):'Выбор села')+'</strong></div>'+
      (listed?'<div class="lv-duo">'+button('return','К машинам',true)+button('withdraw','Снять с показа')+'</div>':
        board.model!=null?note(cars[board.model]+' пока вне площадки. Сними машину с показа, чтобы сменить её.')+
          '<div class="lv-duo">'+button('park','Вернуться на показ',true)+button('withdraw','Снять с показа')+'</div>':
        button('park',onSite?'Выставить машину':'Приехать и выставить авто',true))+
      (rows?'<div class="lf-list">'+rows+'</div>':note('Здесь появятся машины участников. Приезжай первым и позови остальных.'))+
      note((board.voted?'Твой голос учтён.':'Один голос за чужую машину до конца показа.')+' В списке только припаркованные машины. Уехать можно в любой момент.')+
      '<div class="lv-duo">'+button('invite','Позвать село')+button('race','Гонка　›')+'</div>'+button('back','К остальным');
  }
  function receive(v){
    slot=v.slot||0;run.receive(v);
    const data=v.event;
    if(!data||data.error||data.cycle!==cycle())return;
    board=data;
  }
  function poll(force=false){
    const t=performance.now(),interval=current()==='meet'||rules.atMeet(p)?1300:4500;
    if(force||!run.driving&&(!last||t-last>interval)){
      last=t;return {op:'view'};
    }
  }
  function park(){
    // Two rows on the flat 32 m approach, with an open centre lane.
    const [x,z,a]=MayakTrack.at(-11+Math.floor(slot/2)*6.4,slot%2?3:-3);
    const car=board.model??(p.car>=0?p.car:h.auto||0);
    if(!rules.atMeet(p)||!board.cars.some(q=>q.pid===seat())){
      travel(5,true);p.car=car;p.paint=h.paint?.[car]||0;p.kit=h.kits?.[car]||0;p.livery=h.livery?.[car]||0;
      place(x,z,a+(slot%2?-.08:.08));world.orderCar(car);clearHUD();
    }
    p.speed=0;displayCar=true;cam.meetView=1;
  }
  async function act(id){
    const [,op,arg]=id.split(':');
    if(!seat()){
      if(op==='race'||op==='horses'||op==='players')redirect=op;
      return show('start');
    }
    if(run.driving)return (op==='quit'||!run.race.horse&&['reset','nitro'].includes(op))?run.act(op):undefined;
    if(op==='back')return show();
    if(op==='return')return close();
    if(op==='meet'){last=0;wake();return show(op)}
    if(op==='call'&&arg)return run.act(op,arg);
    if(op==='call'||op==='invite'){
      signal(op==='call'?'fire':'show');close();toast('Приглашение отправлено в село');return;
    }
    if(!['park','vote','withdraw'].includes(op))return run.act(op,arg);
    if(pending)return;
    if(op==='park'&&!canMove())return toast('Сначала заверши текущее занятие');
    if(op==='park')park();
    const me=seat();pending=true;draw();
    try{
      const data=await submit({op,cycle:cycle(),peer:arg});
      if(!data||seat()!==me)return;
      if(data.error){
        last=0;
        return toast(({vote:'Голос уже отдан или участник уехал',round:'Началась новая встреча',locked:'Сначала сними прежнее авто с показа',
          park:'Припаркуйся рядом с отелем',far:'Подойди к месту встречи'})[data.error]||'Обнови список');
      }
      if(op==='park'){
        signal('show');if(current()==='meet')close();toast('Машина на показе · результаты в «Друзьях»');
      }
    }finally{if(me===seat()){pending=false;draw()}}
  }
  // Geometry is attached only at the rendezvous and shared by all visitors.
  // Static details are instanced by shape and material, not drawn per lamp.
  function release(){
    if(!props)return;
    props.group.removeFromParent();
    for(const o of props.assets)o.dispose();
    props=null;
  }
  function stage(key,meet){
    const group=new T.Group(),assets=new Set(),sets=new Map(),tmp=new T.Object3D();
    const make=o=>{assets.add(o);return o};
    const part=(type,col,x,y,z,w,h,d,angle=0)=>{
      tmp.position.set(x,y,z);tmp.rotation.set(angle,0,0);tmp.scale.set(w,h,d);tmp.updateMatrix();
      if(!sets.has(type))sets.set(type,[]);
      sets.get(type).push([tmp.matrix.clone(),new T.Color(col)]);
    };
    const iron=0x303943,gold=0xd4a15b;
    if(meet){
      const x=-1552.5,y=world.ground(x,119);
      if(y==null)return;
      for(const side of [-1,1]){
        const z=119+side*5.45;
        part('metal',iron,x,y+1.9,z,.134,5.75,.134);
        part('metal',gold,x,y+4.83,z,.2,.17,.2);
        for(let i=0;i<5;i++)part('metal',i%2?0xefe9d4:iron,x,y+.2+i*.26,z,.18,.26,.18);
      }
      part('metal',iron,x,y+4.68,119,.14,.12,10.94);
      const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=96;
      const c=canvas.getContext('2d');c.fillStyle='#192733';c.fillRect(0,0,1024,96);
      c.fillStyle='#ffc979';c.fillRect(0,1,1024,4);c.fillRect(0,91,1024,4);
      for(const x of [10,834])for(let i=0;i<9;i++)for(let j=0;j<4;j++)if((i+j)%2===0)c.fillRect(x+20*i,8+20*j,20,20);
      c.fillStyle='#fffbec';c.textAlign='center';c.font='bold 54px Arial';c.fillText('АВТОСХОДКА',512,69);
      const tex=make(new T.CanvasTexture(canvas));tex.colorSpace=T.SRGBColorSpace;
      const geo=make(new T.PlaneGeometry(10.73,1)),mat=make(new T.MeshBasicMaterial({map:tex}));
      for(const side of [-1,1]){
        const face=new T.Mesh(geo,mat);face.position.set(x+side*.04,y+4.12,119);face.rotation.y=side*Math.PI/2;group.add(face);
      }
      for(const xx of [x-12.8,x-25.6,x-38.4]){
        const base=world.ground(xx,119);if(base==null)continue;
        for(const z of [113.55,124.45])part('metal',iron,xx,base+1.7,z,.067,5.4,.067);
        for(let i=0;i<=22;i++){
          const z=113.55+10.9*i/22,a=(i-11)/11,yy=base+3.46+.88*a*a;
          if(i<22)part('metal',iron,xx,yy+.08*a+.0036,z+.2477,.029,.029,.546,-Math.atan((.16*a+.00727)/.49545));
          part('light',i%2?0xf9bd67:0xfff5cc,xx,yy-.082,z,.095,.15,.095);
        }
      }
    }
    for(const [type,items] of sets){
      const geo=make(new T.BoxGeometry(1,1,1));
      const m=make(type==='light'?new T.MeshBasicMaterial():new T.MeshLambertMaterial());
      const inst=make(new T.InstancedMesh(geo,m,items.length));
      items.forEach(([mx,col],i)=>{inst.setMatrixAt(i,mx);inst.setColorAt(i,col)});
      group.add(inst);
    }
    world.scene.add(group);
    props={key,group,assets,tmp};
  }
  function scenery(){
    const meet=!p.inside&&!run.driving&&Math.hypot(p.x+1572,p.z-119)<62;
    p.liveMeet=meet&&board.cars.length>0;
    if(p.liveMeet&&!props)stage('meet',true);
    if(!p.liveMeet&&props)release();
  }
  function clear(){
    run.clear();board=empty();pending=false;last=0;seen=-1;redirect='';
    p.liveMeet=displayCar=false;cam.meetView=cam.festivalArch=0;release();
  }
  function prompt(){
    if(!seat()||p.hit||p.lift||p.action||p.climb)return;
    if(board.cars.length&&rules.atMeet(p))return ['lf:meet','Автосходка'];

  }
  function tick(t,dt){
    if(cycle()!==seen){

      board=board.cycle===cycle()?board:empty();seen=cycle();last=0;wake();
    }
    run.tick(t);
    if(cam.festivalArch)cam.festivalArch=p.inside||p.car>=0||ui.drag()||Math.abs(p.speed||0)>.2||p.climb?0:Math.max(0,cam.festivalArch-dt);
    if(run.driving||p.inside||p.car<0||cam.driver||Math.hypot(p.x+1572,p.z-119)>35){
      displayCar=false;cam.meetView=0;
    }else if(displayCar&&(ui.drag()||Math.abs(p.speed||0)>.2||p.hover))displayCar=false;
    if(!displayCar&&cam.meetView)cam.meetView=Math.max(0,cam.meetView-dt*2.7);
    scenery();
  }
  return {cancelRedirect(){redirect=''},act,receive,poll,clear,tick,handles,cards,prompt,entered(){
    if(redirect){const to=redirect;redirect='';run.act(to)}
  },page:k=>k==='players'?run.players():k==='race'?run.page():meetPage(),title:k=>titles[k],
    render:people=>run.driving?run.race.horse?run.traffic:people.filter(u=>run.race.members.some(m=>m.pid===u.pid)).concat(run.traffic):people,
    step:run.step,hud:run.hud,get driving(){return run.driving},get course(){return run.course},get race(){return run.race},get board(){return board}};
};
