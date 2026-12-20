// Местные машины. Кузов, стёкла и багаж собраны в одну геометрию на автомобиль.
window.KubachiTraffic=function({T,scene,S,driver,quality,kit},people){
  const root=new T.Group();root.name='street:traffic';scene.add(root);
  const {makeCar,player}=S.motors ||= KubachiMotors(T);
  // Каждая петля следует оси дороги в обе стороны, с разворотами на концах.
  function circuit(points,hill){
    const line=[[],[]],end=points.length-1;
    for(let i=0;i<=end;i++){
      const [x,z]=points[i],a=points[Math.max(0,i-2)],b=points[Math.min(end,i+2)];
      const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
      const lane=hill?1.09:1.34;
      for(let j=0;j<2;j++){
        const k=j?1:-1;
        line[j].push(new T.Vector3(x+Math.cos(angle)*lane*k,0,z-Math.sin(angle)*lane*k));
      }
    }
    const turn=(i,j)=>{
      const [x,z]=points[i],[a,b]=points[j],r=(hill?1.1:1.35)/Math.hypot(x-a,z-b);
      return new T.Vector3(x+(x-a)*r,0,z+(z-b)*r);
    };
    const curve=new T.CatmullRomCurve3(line[0].concat(turn(end,end-1),line[1].reverse(),turn(0,1)),true);
    curve.arcLengthDivisions=2000;
    const len=curve.getLength(),track=curve.getSpacedPoints(Math.ceil(len*4));track.pop();
    const count=track.length;
    function sample(s,out){
      const f=(s%len+len)%len*count/len,i=Math.floor(f);
      return out.lerpVectors(track[i],track[(i+1)%count],f-i);
    }
    // При заторе находим ближайшую точку встречной полосы для плавного разворота.
    function opposite(car){
      let best=null,score=Infinity;
      for(let i=0;i<count;i+=2){
        const q=track[i],dx=q.x-car.box.x,dz=q.z-car.box.z;
        const along=dx*car.fx+dz*car.fz,across=dx*car.fz-dz*car.fx;
        const next=track[(i+1)%count];
        if(across<1.85||across>3.25||Math.abs(along)>.45||
          (next.x-q.x)*car.fx+(next.z-q.z)*car.fz>-.2)continue;
        if(Math.abs(along)<score){best={s:len*i/count,q};score=Math.abs(along);}
      }
      return best;
    }
    return {len,sample,hill,opposite};
  }
  const road=id=>S.region.drive.roads.find(r=>r.id===id).pts;
  const high=quality==='high';
  const roadA=circuit(road('street').filter(p=>p[0]<=79).concat([[18,-4.7],[14,-4.2],[11,-3.65]],road('crest'),road('lower').slice(1,37)),false);
  const roadB=circuit(road('up').slice(7).concat(road('summit').slice(1,28)),true);
  const colors=[0x65714e,0x95373a,0x4b7591,0xf7f0d6,0x6b9988,0x903e42,0x93b3b0,0xdca95b,0x346552,0xa04935];
  const fleet=[];
  const a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3();
  for(const [route,slots] of [[roadA,[.018,.161,.29,.45,.615,.774,.86,.959]],[roadB,[.09,.334,.59,.84]]]){
    slots.forEach((u,i)=>{
      if(!high&&[2,4,7].includes(i))return;
      const id=fleet.length,car=makeCar(colors[id%colors.length],[5,4,2,7,6,0,3,1][i],root);
      Object.assign(car,{route,s:u*route.len,cruise:4.45+(id*3%5)*.48,id});
      fleet.push(car);car.group.name='street:car'+id;
    });
  }
  if(people&&kit){
    const cycle=player('trail',kit),rider=people.neighbor(16);
    cycle.body.add(rider.root);rider.root.position.copy(cycle.heroSeat);root.add(cycle.root);
    cycle.root.name='street:cyclist';cycle.S.riding=true;cycle.place();
    for(let i=0;i<10;i++)rider.anim.update(.05,{ride:cycle.rideInput()});
    const axle=new T.Object3D();
    fleet.push({group:cycle.root,cycle,rider,tires:axle,rear:axle,stop:{},beam:{},type:8,speed:3,wait:0,route:roadA,
      cruise:4.65,s:.363*roadA.len,id:fleet.length,box:{type:'box',w:.64,d:1.7,off:true}});
  }
  let region=null,enabled=false;
  function pose(car){
    const {route,s,group,box}=car;
    route.sample(s,p);route.sample(s-.96,a);route.sample(s+.96,b);
    const ground=S.region.drive.ground;
    const y0=ground(a.x,a.z),y1=ground(b.x,b.z),y=(y0+y1)*.5;
    let theta=Math.atan2(b.x-a.x,b.z-a.z);
    if(car.turn){
      const u=car.turn,v=u.t*Math.PI,f=(1-Math.cos(v))*.5;
      p.lerp(u.q,f);
      p.x+=Math.sin(theta)*1.33*Math.sin(v);
      p.z+=Math.cos(theta)*1.33*Math.sin(v);
      theta+=v;
    }
    // При встрече разъезжаемся правыми полосами. Не заезжаем на
    // тротуар и не срезаем поворот через ограду.
    if(car.yield>0&&!car.turn){
      const ux=p.x-Math.cos(theta)*car.yield,uz=p.z+Math.sin(theta)*car.yield;
      if(S.region.drive.drivable(ux,uz,-.85)&&
         !driver()?.contacts?.hit(ux,uz,theta,.82,1.83,y,false,box)){
        p.x=ux;p.z=uz;
      }
    }
    if(car.cycle){
      car.cycle.S.spin=car.tires.rotation.x;car.cycle.S.v=car.speed;
      car.cycle.place();
    }
    group.position.set(p.x,y+.018,p.z);
    group.rotation.set(-Math.atan2(y1-y0,1.92),theta,0,'YXZ');
    Object.assign(box,{x:p.x,z:p.z,ry:theta,y0:y-.23,y1:y+(car.type===6||car.type===1?2.1:1.7),off:!enabled});
    car.fx=Math.sin(theta);car.fz=Math.cos(theta);
    group.visible=Math.hypot(p.x-S.px,p.z-S.pz)<(high?103:64);
  }
  function setActive(on){
    enabled=root.visible=on;
    if(on&&region!==S.region){
      region=S.region;
      fleet.forEach(car=>{region.dynamic.push(car.box);pose(car);});
    }
    for(const car of fleet)car.box.off=!on;
  }
  let pedestrians=[];
  // Не начинать разворот через игрока. Если тот подъехал во время
  // манёвра, сохраняем последнюю допустимую позу до освобождения дороги.
  function occupied(car){
    const d=driver(),b=car.box;
    if(d&&Math.abs(d.S.y-b.y0)<2.3&&KubachiContacts.contact(d.S.x,d.S.z,d.S.ry,d.cfg.halfW,d.cfg.halfL,b))return true;
    return S.mode==='walk'&&Math.abs(S.py-b.y0)<2.3&&
      !!KubachiContacts.contact(b.x,b.z,b.ry,b.w*.5,b.d*.5,{type:'circle',x:S.px,z:S.pz,r:.31});
  }
  function step(dt,crowd){
    pedestrians=crowd;
    const d=driver()?.S;
    for(const car of fleet){
      const {x,z}=car.box,r=car.route,s=car.s;
      if(car.cycle&&car.group.visible)car.rider.anim.update(dt,{ride:car.cycle.rideInput()});
      if(car.greet>0)car.greet-=dt;
      if(car.turn){
        const prev=car.turn,was=prev.t,blocked=occupied(car);
        car.turn.t+=dt/2.45;
        if(car.turn.t>=1){car.s=car.turn.s;car.turn=null;}
        car.tires.rotation.x+=dt*5.4;car.rear.rotation.x=car.tires.rotation.x;
        pose(car);
        if(!blocked&&occupied(car)){car.s=s;car.turn=prev;prev.t=was;pose(car);}
        continue;
      }
      const conflict=occupied(car);
      const facing=d&&Math.cos(d.ry-car.box.ry)<-.2;
      const yieldToCar=facing&&S.mode==='drive'&&Math.hypot(d.x-x,d.z-z)<15;
      car.yield=(car.yield||0)+((yieldToCar?.56:0)-(car.yield||0))*Math.min(1,dt*3.5);
      r.sample(s+2.25,a);r.sample(s-2.25,b);
      const bend=Math.hypot(a.x+b.x-2*x,a.z+b.z-2*z);
      let limit=car.cruise*Math.max(.27,1-.34*bend);
      if(z>-11&&z<0&&x>0&&x<30)limit=Math.min(limit,3.9);
      function check(px,pz,width,margin){
        const dx=px-x,dz=pz-z,t=dx*car.fx+dz*car.fz;
        if(t<=0||t>14||Math.abs(dx*car.fz-dz*car.fx)>width)return;
        limit=Math.min(limit,Math.max(0,(t-margin)*1.85));
      }
      if(S.mode==='walk')check(S.px,S.pz,1.37,2.9);
      if(d)check(d.x,d.z,1.94,5.55);
      for(const n of crowd)check(n.x,n.z,1.21,2.65);
      for(const other of fleet){
        if(other===car)continue;
        if(other.turn)check(other.turn.q.x,other.turn.q.z,2,6);
        if(other.route===r){
          const gap=(other.s-s+r.len)%r.len;
          if(gap<14)limit=Math.min(limit,Math.max(0,(gap-4.52)*1.55));
        }
      }
      car.stop.visible=limit<car.speed-.6||car.speed<.28;
      car.speed+=Math.max(-dt*7.6,Math.min(dt*2.8,limit-car.speed));
      let step=Math.min(car.speed*dt,Math.max(0,limit*.5));
      // Если носы машин уже встретились, оставляем игроку место для манёвра.
      if(yieldToCar&&car.wait>.8&&Math.hypot(d.x-x,d.z-z)<5.7&&
         !fleet.some(o=>o!==car&&o.route===r&&(s-o.s+r.len)%r.len<6.5)&&
         !crowd.some(o=>Math.hypot(x-o.x,z-o.z)<3.65))step=-1.25*dt;
      car.s=(car.s+step)%r.len;
      car.tires.rotation.x+=step/.292;car.rear.rotation.x=car.tires.rotation.x;
      car.wait=car.speed<.15?car.wait+dt:0;
      if(car.wait>2.7){
        car.wait=1.95;
        const turn=r.opposite(car);
        if(turn && (!d||Math.hypot(x-d.x,z-d.z)>5.6) && Math.hypot(x-S.px,z-S.pz)>4.8){
          const near=(o,r)=>Math.hypot(o.x-turn.q.x,o.z-turn.q.z)<r;
          if(!fleet.some(o=>o!==car&&(near(o.box,5.1)||o.turn&&near(o.turn.q,5.1)))&&
            !(d&&near(d,4.65))&&!crowd.some(o=>near(o,2.95))&&!near({x:S.px,z:S.pz},3.4)){
            car.turn={...turn,t:0};car.wait=0;
          }
        }
      }
      pose(car);
      if(!conflict&&occupied(car)){
        car.s=s;car.speed=0;car.yield=0;car.turn=null;pose(car);
      }
      car.beam.visible=car.greet>0?Math.sin(car.greet*12)>0:!!S.night&&S.night>.21||car.type===3;
    }
  }
  // Подтормаживаем только перед препятствием на курсе, задний ход остаётся доступным.
  function safeSpeed(d,speed){
    if(!enabled||speed===0)return speed;
    const fx=Math.sin(d.ry),fz=Math.cos(d.ry),cfg=driver().cfg;
    let gap=Infinity;
    for(const car of fleet){
      const x=car.box.x-d.x,z=car.box.z-d.z,front=(x*fx+z*fz)*Math.sign(speed);
      if(front<=0||front>18||Math.abs(x*fz-z*fx)>cfg.halfW+car.box.w*.5+.09||Math.abs(car.box.y0-d.y)>2)continue;
      if(speed<0)continue;
      gap=Math.min(gap,Math.max(0,front-cfg.halfL-car.box.d*.5-.33));
    }
    let cap=Math.abs(speed);
    for(const person of pedestrians){
      const x=person.x-d.x,z=person.z-d.z,front=(x*fx+z*fz)*Math.sign(speed);
      if(front<=0||front>12||Math.abs(x*fz-z*fx)>cfg.halfW+.37)continue;
      cap=Math.min(cap,Math.max(.7,(front-cfg.halfL-.35)*1.65));
    }
    return Math.sign(speed)*Math.min(cap,Math.sqrt(18*gap),gap*3);
  }
  setActive(false);
  return {fleet,setActive,step,safeSpeed};
};
