// A recovery on the banked S-bend beside the family house. The trip owns
// cable extension, extraction distance and slip, never a client-supplied score.
globalThis.KubachiRescue=(()=>{
  const items=[{key:'rescue',title:'Тяни, брат!',caller:'Шамиль',place:'Поворот у дома',minutes:3,reward:435,
    intro:'Нива по самые мосты в глине. В багажнике полсотни яиц. Тяни потихоньку, а то доеду уже с омлетом!',
    roles:['За рулём','На тросе','С домкратом','С траками']}];
  const {cos,sin,hypot,abs,max,min,atan2,PI,exp}=Math;
  const A=.246,C=cos(A),S=sin(A);
  const point=(x,z,a=0)=>[-386+x*C-z*S,58.7+x*S+z*C,a+A];
  const pos=u=>u&&!u.away&&!u.ride&&!u.inside&&Number.isFinite(u.x+u.z)?
    [(u.x+386)*C+(u.z-58.7)*S,(u.z-58.7)*C-(u.x+386)*S]:null;
  const dist=(a,b)=>a&&b?hypot(a[0]-b[0],a[1]-b[1]):Infinity;
  const clamp=(n,l=0,h=1)=>max(l,min(h,n));
  const startCar=[-12.47,6.41,-1.48],anchor=[-15.64,3.86,-1.53];
  const sites=[startCar,[-11.19,11.6,2.45],[-14.95,12.68,.21],[-11.34,14.04,3.17]];
  const length=7.3;
  const niva=g=>[-13.46+g.m*.135,13.65-g.m,-1.49+.103*(1-g.m/length)];
  const destination=[-11.91,-1.33];
  const say=(g,now,msg)=>{g.note='Шамиль · '+msg;g.spoke=now};
  function start(g,now){
    Object.assign(g,{m:0,driver:-1,loss:0,v:0,load:0,angle:0,assist:0,until:0,grip:0,ratchet:0,since:now});
  }
  function guide(g,players,i,now){
    const q=pos(players[i]),pt=niva(g),driver=players[i]?.car>=0;
    const toN=dist(pt,q),near=toN<3.6;
    const actions=[];
    const line=now-g.spoke<3300?g.note:'';
    const goal=(at,title,detail,r=3.6)=>{
      const [x,z]=point(...at);return {x,z,r,title,detail,line,actions:i<0?[]:actions,step:(g.phase+1)+' / 4',role:items[0].roles[i]||'Наблюдатель',spawn:point(...(sites[i]||sites[0]))}
    };
    if(!g.phase){
      const truck=driver&&dist(q,startCar)<3.55;
      if(truck||near){
        actions.push(['pads','Подложить траки'],['short','Сразу на трос']);
      }
      return goal(driver?startCar:pt,'Села в глину','Траки улучшают сцепление. Без них за чистый подъём получишь на 35 ✦ больше.');
    }
    if(g.phase===1){
      if(driver&&dist(q,startCar)<2.21)actions.push(['tow','Зацепить трос']);
      if(!driver&&near)actions.push(['winch','Ручная лебёдка']);
      return goal(driver?startCar:pt,'Крепим буксир',driver?'Остановись перед «Нивой» носом в подъём. Подцепи задний крюк.':
        'У колёс можно закрепить ручную лебёдку вместо буксира. Или дождись водителя.',driver?2.21:3.6);
    }
    if(g.phase===2){
      const canAssist=near||dist(q,anchor)<3.7;
      if(g.manual){
        if(canAssist&&now>=g.until)actions.push(['wind','Крути ручку']);
        return goal(near?pt:anchor,'Лебёдка · '+Math.floor(g.m*100/length)+'%',
          'Крути у колёс или лебёдки. По очереди получается быстрее. Храповик держит трос.',3.7);
      }
      const lead=players[g.driver],pull=pos(lead);
      if(g.driver===i&&driver){
        if(abs(g.load)>1||g.v<.05&&now-g.since>4600)actions.push(['steady','Придержать']);
        if(dist(q,pt)<14)actions.push(['winch','На лебёдку']);
        return goal(destination,'Подъём · '+Math.floor(g.m*100/length)+'%',g.load>1?
          'Колёса буксуют! Отпусти газ и придержи трос.':
          'Мягко жми газ и двигайся прямо. Резкий рывок сорвёт колёса. Держи до 12 км/ч.',1.55);
      }
      if(driver&&dist(q,startCar)<3.55&&(!pull||lead.car<0))actions.push(['tow','Подхватить']);
      if(canAssist&&now>=g.assist)actions.push(['push','Толкнуть']);
      if(canAssist&&(!pull||lead.car<0||now-g.since>6200))actions.push(['winch','На лебёдку']);
      return goal(pt,'Помоги выехать','Иди рядом с «Нивой» и подтолкни её. Если буксир встал, закрепи лебёдку.');
    }
    if(toN<5.82)actions.push(['tea','К Шамилю на чай'],['sell','Везти на базар']);
    return goal(pt,'Целы ли яйца?',driver&&toN>=5.82?'Остановись, выйди и вернись к «Ниве» за своей долей.':g.loss?'Коробка подпрыгнула. Проверь, что уцелело, и реши, кому отдать груз.':
      'Ни одного треснувшего яйца! Забери долю или сдайте груз на базаре.',5.82);
  }
  const view=(g,i,players,now)=>guide(g,players,i,now);
  function step(g,{players,i=-1,now,dt=0,action}){
    if(g.end)return;
    const key=action&&i>=0&&i<g.members.length&&guide(g,players,i,now).actions.some(([v])=>v===action)?action:'';
    if(key==='pads'||key==='short'){
      g.pads=key==='pads';g.phase=1;g.since=now;
      say(g,now,g.pads?'Подложили обе доски. Теперь на крюк!':'Без траков? Тогда газ по чуть-чуть.');
    }else if(key==='tow'||key==='winch'){
      g.driver=key==='tow'?i:-1;g.manual=key==='winch';g.since=now;g.phase=2;
      g.load=0;g.v=0;g.until=0;
      if(g.manual)g.ratchet=g.m;
      else g.origin=pos(players[i])[1]+g.m;
      say(g,now,g.manual?'Перехватывай рукоятку, помогу на обратном ходе!':'Только не рывком! Петля одна, запасных нет.');
    }else if(key==='wind'){
      const bonus=g.last!=null&&g.last!==i;
      g.ratchet=min(length,g.ratchet+(bonus?1.33:g.pads?.99:.85));g.last=i;g.until=now+690;
      say(g,now,bonus?'Ай, вдвоём пошло!':'Держит. Ещё один оборот!');
    }else if(key==='push'||key==='steady'){
      g.grip=now+3200;g.assist=now+4000;
      say(g,now,key==='push'?'Вот теперь пошла! Держите за кузов.':'Медленно. Дай шинам зацепиться.');
    }else if(key==='tea'||key==='sell'){
      const lost=min(40,g.loss*6);
      const bonus=g.pads?0:35;
      g.end={title:key==='tea'?'На чай с чуду':'Яичная биржа',
        text:(lost?'В дороге побилось '+lost+' шт. ':'Все пятьдесят яиц целы. ')+
        (key==='tea'?'Шамиль принёс сковородку. «Я за чаем, а ты пока омлет заводи!»':
        'На базаре за свежие яйца дали хорошую цену. За рассказ о буксировке накинули ещё.'),
        reward:400+bonus-min(120,g.loss*24)-(key==='tea'?15:0)};
      return;
    }
    if(g.phase!==2||!(dt>0))return;
    const target=pos(players[g.driver]);
    // If the crew chose the hand ratchet while the truck remains in front,
    // stop at its bumper as soon as both axles are clear of the mud.
    let stop=length;
    if(g.manual){
      for(const u of players){
        const b=pos(u);
        if(!b||u.car<0||abs(b[0]+12.65)>1.92||b[1]>10.85)continue;
        stop=min(stop,max(2.77,13.65-b[1]-4.34));
      }
    }
    if(!g.manual&&(!target||players[g.driver].car<0)){
      g.v=g.load=0;
      if(!g.paused){say(g,now,'Тягач остановился. Лебёдка у колеса, давайте руками.');g.paused=true}
      return;
    }
    g.paused=false;
    const slices=max(1,Math.ceil(min(.55,dt)/.04)),h=min(.55,dt)/slices;
    for(let n=0;n<slices;n++){
      const help=g.grip>now;
      // Travel of the truck takes up slack before force reaches the axle.
      const advance=g.manual?g.ratchet:g.origin-target[1];
      const ext=max(0,advance-g.m);
      const lateral=g.manual?0:abs(target[0]+12.47-advance*.084);
      const speed=g.manual?0:abs(players[g.driver].speed||0);
      const limit=(g.pads?2.36:1.76)+(help?4.6:0);
      g.load=g.manual?0:clamp((ext+.69*max(0,speed-3.4)+.55*lateral)/limit,0,2.1);
      const spin=g.load>1&&!help;
      if(spin&&now>=g.until){
        g.loss++;g.until=now+2650;say(g,now,'Вай! Уже завтрак по кузову катается. Сбавь газ.');
      }
      if(!g.manual&&(ext>7.4||lateral>5.45||dist(target,niva(g))>15.53)){
        g.v=g.load=0;g.manual=true;g.driver=-1;g.ratchet=g.m;g.until=now+580;
        say(g,now,'Стоп! Крюк соскочил. Я зацепил ручную лебёдку. Возвращайся!');
        break;
      }
      const force=spin?.13:g.manual?1.53:help?3.91:g.pads?2.86:2.24;
      const goal=min(force,4.55*ext);
      g.v+=(goal-g.v)*(1-exp(-h*6.21));
      g.m=min(length,g.m+g.v*h);
      if(g.m>=stop-.055){
        g.m=max(g.m,stop);g.v=g.load=0;g.phase=3;g.since=now;
        say(g,now,'Твёрдая земля! Теперь пересчитаем завтрак.');break;
      }
    }
  }
  function scene({T,world,p,cam}){
    const root=new T.Group();root.name='У поворота';world.scene.add(root);
    const {BoxGeometry,SphereGeometry,CylinderGeometry,Mesh,MeshLambertMaterial}=T;
    const box=new BoxGeometry(),rod=new CylinderGeometry(1,1,1,10),ball=new SphereGeometry(1,9,6),mats=new Map();
    const v=(...a)=>new T.Vector3(...a);
    const part=(parent,shape,tint,x,y,z,w,h,d)=>{
      if(!mats.has(tint))mats.set(tint,new MeshLambertMaterial({color:tint}));
      const m=new Mesh(shape,mats.get(tint));
      m.scale.set(w,h,d);m.position.set(x,y,z);m.receiveShadow=m.castShadow=true;parent.add(m);return m;
    };
    const pt=(q,h=0)=>{
      const [x,z]=point(...q);
      return v(x,(world.ground(x,z)??31)+h,z);
    };
    const orange=0xe18e27,steel=0x393940,rust=0xa84628;
    const jack=new T.Group();root.add(jack);
    part(jack,box,steel,0,.063,0,.57,.126,.37);
    part(jack,box,orange,0,.226,0,.41,.274,.31);
    const drum=part(jack,rod,steel,0,.316,0,.113,.432,.113);drum.rotation.z=PI/2;
    const crank=new T.Group();jack.add(crank);crank.position.set(.243,.317,0);
    part(crank,box,rust,0,.108,0,.055,.271,.053);
    part(crank,rod,steel,.054,.223,0,.028,.172,.028).rotation.z=PI/2;
    const rope=[],axis=v(0,1,0);
    for(let j=0;j<15;j++)rope.push(part(root,rod,j<2||j>12?rust:orange,0,0,0,.027,1,.027));
    const skid=[],specks=[];
    for(const s of [-1,1]){
      const ramp=new T.Group();root.add(ramp);skid.push(ramp);
      part(ramp,box,orange,0,0,0,.316,.052,1.61);
      for(let j=-5;j<=5;j++)part(ramp,box,steel,0,.032,j*.138,.283,.024,.043);
    }
    // A pair of ruts stamped into the loaded grade rather than a flat
    // decal intersecting the inside wheels. Feather the verge into gravel.
    let rut;
    function clay(){
      const pts=[],rgb=[],idx=[];
      for(let j=0;j<31;j++)for(let k=0;k<23;k++){
        const z=11.36+.156*j,u=(k-11)*.162,x=-13.46+u-.173*(z-13.65);
        const [X,Z]=point(x,z),y=world.ground(X,Z);
        if(y==null)return;
        const grit=sin(17.6*x+21.7*z)*cos(x-z*3.927);
        const d=(u*.61)**2+((z-13.65)*.44)**2+.187*grit;
        const furrow=clamp(1-abs(abs(u)-.704)*4.3);
        pts.push(X,y+.021+.018*grit+.034*(1-furrow),Z);
        const c=clamp(.95+grit*.26-furrow*.45,.41,1.4);
        rgb.push(.174*c,.087*c,.043*c,.89*clamp(2.6-2.46*d));
        const i=j*23+k;
        if(j&&k)idx.push(i-24,i-1,i,i-24,i,i-23);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,4));geo.setIndex(idx);geo.computeVertexNormals();
      rut=new Mesh(geo,new MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
      rut.receiveShadow=true;root.add(rut);
    }
    for(let j=0;j<12;j++)specks.push(part(root,ball,j%2?0x684328:0x482912,0,0,0,.046,.042,.045));
    let previous,smoothed=0,last;
    function cable(a,b,sag){
      for(let j=0;j<rope.length;j++){
        const m=rope[j],f=j/rope.length,r=(j+1)/rope.length;
        const x=a.clone().lerp(b,f),y=a.clone().lerp(b,r);
        x.y-=sag*4*f*(1-f);y.y-=sag*4*r*(1-r);
        m.position.lerpVectors(x,y,.5);
        m.scale.y=x.distanceTo(y)+.009;
        m.quaternion.setFromUnitVectors(axis,y.sub(x).normalize());
      }
    }
    function tick(g,i,players,now,dt){
      const t=(now-g.started)*.001,k=1-exp(-11*dt),result=[];
      const q=pos(p),distance=dist(q,niva(g));
      delete p.errandView;
      root.visible=distance<73;
      if(!root.visible){previous=null;return result}
      const travel=last==null?g.m:last+(g.m-last)*k;last=travel;
      const n=niva({m:travel}),[x,z,a]=point(...n);
      const spinning=g.load>1;
      smoothed+=(g.v-smoothed)*k;
      const car={pid:'recover-niva',car:3,x,z,a,paint:1,inside:0,speed:spinning?6:smoothed,look:3,profile:2,
        sway:0,spin:0,peer:true,courseBody:true,sweepFrom:previous};
      if(world.orderCar(3)&&world.ground(x,z)!=null)result.push(car);
      previous={x,z,a};
      const active=g.phase===2;
      const target=g.manual?anchor:pos(players[g.driver]);
      const shown=active&&target&&dist(target,n)<18;
      for(const m of rope)m.visible=!!shown;
      jack.visible=g.manual&&active;
      if(jack.visible){jack.position.copy(pt(anchor));crank.rotation.x=travel*PI*1.18}
      if(shown){
        const u=players[g.driver],yaw=(u?.a??0)-A;
        const start=pt([n[0]+1.74*cos(n[2]),n[1]+1.74*sin(n[2])],.486);
        const L=(world.atlas?.garage?.[u?.car]?.[1]||4020)/2000;
        const end=g.manual?pt(anchor,.29):pt([target[0]-L*cos(yaw),target[1]-L*sin(yaw)],.45);
        cable(start,end,.175*(1-clamp(g.load+smoothed*.38)));
      }
      if(!rut)clay();
      for(const [j,m] of skid.entries()){
        m.visible=!!g.pads;
        const u=-13.21+(j?-.708:.708);
        m.position.copy(pt([u,11.54],.036));
        m.rotation.set(.105,-A-.12,0,'YXZ');
      }
      for(const [j,m] of specks.entries()){
        m.visible=spinning;
        if(!spinning)continue;
        const f=(t*2.24+j*.173)%1;
        m.position.copy(pt([n[0]+(j%2?1:-1)*(.73+.265*f),n[1]+.984+1.41*f],.12+1.67*f*(1-f)));
      }
      if(g.phase===3&&world.ground(x,z)!=null){
        const [x,z,a]=point(n[0]+1.79,n[1]-.45,PI);
        result.push({pid:'recover-owner',x,z,a,car:-1,inside:0,speed:0,look:3,profile:2});
      }
      if(distance<14.8&&cam&&!cam.driver&&!cam.survey){
        const yaw=p.car>=0?p.a:cam.yaw;
        const driver=p.car>=0;
        const aim=pt(n,.72).lerp(pt(q,.77),driver?.255:.49);
        const d=driver?clamp(distance*.92+2.96,6.3,14.21):clamp(distance*.56+3.4,4.43,10.96);
        // A tall boom sees both bumpers and the cable. Keep steering aligned
        // with screen up, and ease lag out of the independent network lanes.
        const offset=driver?.329:0;
        const eye=aim.clone().add(v((-cos(yaw)-offset*sin(yaw))*d,d*1.29,(-sin(yaw)+offset*cos(yaw))*d));
        p.errandView={eye,aim,tow:true,fov:driver?71:68};
      }
      return result;
    }
    function dispose(){
      delete p.errandView;root.removeFromParent();
      for(const m of mats.values())m.dispose();
      box.dispose();rod.dispose();ball.dispose();
      if(rut){rut.geometry.dispose();rut.material.dispose()}
    }
    return {tick,dispose};
  }
  return {items,start,step,view,scene};
})();
