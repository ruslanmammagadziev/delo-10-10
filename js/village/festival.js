// Shared rendezvous. The server owns the clock, one contribution per player,
// and the voting ledger. Models and lamps are drawn in the current 3D world.
window.KubachiFestival=function(ui){
  const {world,T,p,h,cam,b,html,icon,carPhoto,cars,place,travel,toast,seat,self,now,show,draw,byId,signal,go,close,
    current,canMove,submit,wake,clearHUD,playHorn}=ui;
  const rules=FestivalRules,run=KubachiLiveRun(ui);
  const event=()=>rules.current(now()),cycle=()=>rules.round(now());
  const empty=()=>({cars:[],helpers:[],score:0,helped:false,model:null});
  const titles={race:'Гонки села',meet:'Автосходка',event:'Встреча в селе'};
  let displayCar=false,watchUntil=0,slot=0,board=empty(),last=0,pending=false,redirect='',seen=-1,props=null,arrival=null,celebrated=0;
  const handles=k=>Object.hasOwn(titles,k);
  const button=(id,label,primary=false,off=false)=>b('lf:'+id,label,primary?'main':'',off||pending);
  const note=text=>'<p class="lv-note">'+text+'</p>';
  const nick=pid=>pid===seat()?self():byId(pid)?.name||'Гость';
  const remaining=()=>Math.max(1,Math.ceil(((cycle()+1)*rules.period-now())/60000));
  const result=()=>board.score>=2;
  const outcome={1:'Кофе на столе. Присоединяйся к соседям в Мархарае!',17:'У моста горят оба фонаря. Собирайтесь под аркой для фото.',
    2:'У башни уже собрались соседи. Все в кадр!',5:'Сигналы прозвучали вместе. Теперь можно устроить заезд от отеля.',
    13:'На площади танцуют лезгинку. Можно выйти в круг и потанцевать вместе.'};
  function bridgeView(){
    if(!p.inside&&p.car<0&&Math.hypot(p.x+13.5,p.z-23.3)<9){
      cam.festivalArch=4.8;
    }
  }
  function cards(){
    const e=event();
    return '<div class="lv-duo lf-games">'+run.card()+b('lf:meet','<strong>Автосходка</strong><small>'+
      (board.cars.length?'На показе · '+board.cars.length:'У отеля')+'</small>','lf-game lf-cars')+'</div>'+
      b('lv:event','<i>'+icon(e.image,22)+'</i><span><strong>'+e.title+'</strong><small>'+
        (result()?'Успели вместе':board.score+' / 2 · общее дело')+' · '+remaining()+' мин</small></span><em>›</em>','lv-line lf-event');
  }
  function eventPage(){
    const e=event(),attending=rules.here(p,e),complete=result();
    const who=board.helpers.map(nick).slice(0,4).map(html).join(' · ');
    return '<div class="lf-cover lf-spot-'+e.spot+'"><small>'+ui.names[e.spot]+' · '+remaining()+' мин</small><strong>'+e.title+'</strong></div>'+
      '<div class="lf-count"><strong>'+(complete?'Получилось!':board.score?'Ещё один участник':'Нужны двое')+
      '</strong><span>'+(board.score>2?'Участников · '+board.score:board.score+' / 2')+'</span><i style="--pct:'+Math.min(100,50*board.score)+'%"></i></div>'+
      (who?note(who):'')+note(complete?outcome[e.spot]:e.tip)+
      (attending?board.helped?(complete?'':note('Твой вклад уже засчитан.'))+button('return','К участникам'):button('help',e.action,true):
      button('visit',e.spot===1?'Войти в Мархарай':e.spot===5?'Приехать на машине':'К месту встречи',true))+
      (complete&&attending?b('phCamera','Снять на память','main'):'')+
      '<div class="lv-duo">'+b('mark'+e.spot,'На карте')+button('call','Позвать село')+'</div>'+button('back','К остальным');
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
    if(board.cycle===data.cycle&&!result()&&data.score>=2){
      celebrated=now();ui.tg.pulse?.();
      if(event().spot===17&&(board.helped||data.helped)&&!run.driving)bridgeView();
      if(!current()&&!run.driving)toast(event().title+' · получилось вместе!',2600);
    }
    board=data;
  }
  function poll(force=false){
    const t=performance.now(),waiting=board.helped&&!result()&&rules.here(p,event());
    const priority=waiting||['meet','event','list'].includes(current())||rules.atMeet(p);
    const interval=waiting&&t<watchUntil?480:priority?1300:4500;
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
  function settle(){
    const [x,z,a]=arrival;
    if(p.inside||p.car>=0||Math.hypot(p.x-x,p.z-z)>.4){arrival=null;return}
    if(!world.ready(x,z))return;
    arrival=null;
    for(let i=0;i<12;i++){
      const n=(slot+i)%12,row=Math.floor(n/3),side=[.89,-.89,0][n%3];
      const arch=event().spot===17;
      const X=arch?x+.898794*side+.438371*row:x+(n%3-1)*.98;
      const Z=arch?z+.438371*side-.898794*row:z+row*.94;
      if(world.pass(p,X,Z)&&!ui.roster().some(q=>!q.inside&&Math.hypot(q.x-X,q.z-Z)<.83)){
        place(X,Z,a);break;
      }
    }
  }
  function circle(){
    travel(16);
    const a=slot*Math.PI/6;
    place(-6-3.1*Math.cos(a),-1-3.1*Math.sin(a),a);
  }
  function visit(){
    const e=event();arrival=null;
    if(e.spot===5)park();
    else if(e.spot===1){travel(1);go('enter1')}
    else if(e.spot===13)circle();
    else{
      travel(e.spot);
      arrival=ui.spots[e.spot];settle();
    }
    wake();show('event');
  }
  async function act(id){
    const [,op,arg]=id.split(':');
    if(!seat()){
      if(op==='race'||op==='horses')redirect=op;
      return show('start');
    }
    if(run.driving)return (op==='quit'||!run.race.horse&&['reset','nitro'].includes(op))?run.act(op):undefined;
    if(op==='back')return show();
    if(op==='return')return close();
    if(op==='event'||op==='meet'){last=0;wake();return show(op)}
    if(op==='call'&&arg)return run.act(op,arg);
    if(op==='call'||op==='invite'){
      signal(op==='call'?'fire':'show');close();toast('Приглашение отправлено в село');return;
    }
    if(!['visit','park','help','vote','withdraw'].includes(op))return run.act(op,arg);
    if(pending)return;
    if(['visit','park','help'].includes(op)&&!canMove())return toast('Сначала заверши текущее занятие');
    if(op==='visit')return visit();
    const e=event();
    if(op==='park')park();
    if(op==='help'&&!rules.here(p,e))return toast('Подойди к месту встречи');
    if(op==='help'&&e.spot===13&&p.action!=='dance')circle();
    if(op==='help'&&e.spot===17&&Math.hypot(p.x+13.5,p.z-23.3)>6.5){
      travel(17);arrival=ui.spots[17];settle();
    }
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
      if(op==='help'){
        watchUntil=performance.now()+8000;last=0;
        if(current()==='event')close();
        if(e.spot===5){playHorn(p);signal('horn')}
        else if(e.spot===13){if(!p.action)go('dance');wake()}
        else if(e.spot===1){
          const free=i=>ui.roster().filter(({net:q})=>q.inside===10&&q.sitting&&(q.iz>0?1:2)===i).length<4;
          if(!p.sitting&&p.inside===10&&(free(1)||free(2)))go(free(1)?'cafeSit1':'cafeSit2');
          wake();
        }else{if(e.spot===17)bridgeView();signal('wave')}
        toast(result()?e.title+' · получилось вместе!':'Готово · нужен ещё один участник');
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
  function stage(key,meet,spot,n){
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
    if(spot===17){
      for(let i=0;i<2;i++){
        // Attach the fixtures to the front of the arch, clear of the stairway.
        const s=i?1:-1,x=-13.5+.438371*1.63+s*1.56*.898794,z=23.3-.898794*1.63+s*1.56*.438371,y=-.17;
        part('metal',iron,x-.179,y+2.42,z+.363,.106,.76,.14);
        part('metal',iron,x-.086,y+2.715,z+.19,.246,.08,.51);
        part('metal',gold,x,y+2.085,z,.12,.128,.12);
        if(i<n){
          const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
          const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,1,32,32,32);
          g.addColorStop(0,'rgba(255,235,166,.9)');g.addColorStop(.31,'rgba(255,188,74,.36)');g.addColorStop(1,'rgba(255,169,48,0)');
          c.fillStyle=g;c.fillRect(0,0,64,64);
          const glow=new T.Sprite(make(new T.SpriteMaterial({map:make(new T.CanvasTexture(canvas)),transparent:true,blending:T.AdditiveBlending,depthWrite:false})));
          glow.position.set(x+.143,y+2.43,z-.259);glow.scale.setScalar(1.86);group.add(glow);
        }
        part('metal',gold,x,y+2.18,z,.35,.08,.35);
        part('metal',iron,x,y+2.72,z,.46,.075,.46);
        part('metal',gold,x,y+2.8,z,.18,.11,.18);
        for(const a of [-.154,.154])for(const b of [-.154,.154])part('metal',iron,x+a,y+2.44,z+b,.031,.51,.031);
        part(i<n?'light':'metal',i<n?0xffdc83:0x435356,x,y+2.437,z,.298,.46,.298);
        if(i<n)for(const d of [-1,1])part('light',0xffe9ad,x,y+2.438,z+.151*d,.057,.45,.012);
      }
    }
    if(spot===1){
      for(let i=0;i<n;i++){
        const x=-.1+(i%2?1:-1)*.142,z=(i>=4?-2.707:2.707)+Math.floor(i%4/2)*.273-.122,y=-500+.819;
        const col=i%2?0x357675:0xfff3d9;
        part('cup',gold,x,y+.012,z,.248,.021,.248);
        part('cup',col,x,y+.078,z,.169,.123,.169);
        part('cup',0x351c12,x,y+.141,z,.145,.004,.145);
        part('ear',col,x+(i%2?1:-1)*.084,y+.083,z,1,1,1);
      }
    }
    for(const [type,items] of sets){
      const geo=make(type==='ear'?new T.TorusGeometry(.04,.009,6,16):type==='cup'?new T.CylinderGeometry(.5,.42,1,18):new T.BoxGeometry(1,1,1));
      const m=make(type==='light'?new T.MeshBasicMaterial():new T.MeshLambertMaterial());
      const inst=make(new T.InstancedMesh(geo,m,items.length));
      items.forEach(([mx,col],i)=>{inst.setMatrixAt(i,mx);inst.setColorAt(i,col)});
      group.add(inst);
    }
    world.scene.add(group);
    props={key,group,assets,tmp};
  }
  function scenery(){
    const e=event(),indoor=p.inside===10;
    const meet=!p.inside&&!run.driving&&Math.hypot(p.x+1572,p.z-119)<62;
    p.liveMeet=meet&&(board.cars.length>0||rules.atMeet(p));
    const near=!run.driving&&(e.spot===1?indoor:!p.inside&&Math.hypot(p.x-e.x,p.z-e.z)<e.radius+24);
    const spot=near?e.spot:0;
    const n=Math.min(spot===1?8:2,board.score);
    const age=(now()-celebrated)/1000,party=near&&celebrated>0&&age>=0&&age<3;
    const key=meet||spot===17||spot===1&&n||party?[+meet,spot,n,+party].join('/'):'';
    if(key!==(props?.key||'')){
      release();
      if(key)stage(key,meet,spot,n);
    }
    if(!props||!party)return;
    const {tmp,assets,group}=props;
    if(!props.burst){
      const geo=new T.BoxGeometry(1,1,1),mat=new T.MeshBasicMaterial();
      const mesh=new T.InstancedMesh(geo,mat,64);mesh.frustumCulled=false;
      for(let i=0;i<64;i++)mesh.setColorAt(i,new T.Color([0xffc15e,0x68f5db,0xfffcdb,0xe95250][i%4]));
      group.add(mesh);assets.add(geo);assets.add(mat);assets.add(mesh);props.burst=mesh;
      mesh.position.set(indoor?-.1:p.x,indoor?-500:p.footY??world.ground(p.x,p.z)??0,indoor?2.707:p.z);
    }
    const size=(indoor?.48:1)*Math.min(1,3-age);
    for(let i=0;i<64;i++){
      const a=i*2.39996,r=(.74+i%9*.22)*(1+.5*age)*(indoor?.5:1);
      tmp.position.set(Math.sin(a)*r,1.43+(indoor?.46:1)*age*(3.74+.13*(i%7)-1.81*age),Math.cos(a)*r);
      tmp.rotation.set(a+age*6,i-age*3,age*4);tmp.scale.set(.05*size,.019*size,.109*size);tmp.updateMatrix();
      props.burst.setMatrixAt(i,tmp.matrix);
    }
    props.burst.instanceMatrix.needsUpdate=true;
  }
  function clear(){
    run.clear();board=empty();pending=false;last=watchUntil=celebrated=0;seen=-1;redirect='';
    arrival=null;p.liveMeet=displayCar=false;cam.meetView=cam.festivalArch=0;release();
  }
  function prompt(){
    if(!seat()||p.hit||p.lift||p.action||p.climb)return;
    if(rules.atMeet(p))return ['lf:meet','Автосходка'];
    if(rules.here(p,event())&&!board.helped)return ['lf:event',event().action];
  }
  function tick(t,dt){
    if(cycle()!==seen){
      if(seen!==-1&&!run.driving&&!current())toast('Село собирается · '+event().title);
      board=board.cycle===cycle()?board:empty();seen=cycle();last=0;wake();
    }
    run.tick(t);
    if(arrival)settle();
    if(cam.festivalArch)cam.festivalArch=p.inside||p.car>=0||ui.drag()||Math.abs(p.speed||0)>.2||p.climb?0:Math.max(0,cam.festivalArch-dt);
    if(run.driving||p.inside||p.car<0||cam.driver||Math.hypot(p.x+1572,p.z-119)>35){
      displayCar=false;cam.meetView=0;
    }else if(displayCar&&(ui.drag()||Math.abs(p.speed||0)>.2||p.hover))displayCar=false;
    if(!displayCar&&cam.meetView)cam.meetView=Math.max(0,cam.meetView-dt*2.7);
    scenery();
  }
  return {cancelRedirect(){redirect=''},act,receive,poll,clear,tick,handles,cards,prompt,entered(){
    if(redirect){const to=redirect;redirect='';run.act(to)}
  },page:k=>k==='race'?run.page():k==='event'?eventPage():meetPage(),title:k=>titles[k],
    render:people=>run.driving?run.race.horse?run.traffic:people.filter(u=>run.race.members.some(m=>m.pid===u.pid)).concat(run.traffic):people,
    step:run.step,hud:run.hud,get driving(){return run.driving},get course(){return run.course},get race(){return run.race},get board(){return board}};
};
