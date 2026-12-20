// Местные машины. Кузов, стёкла и багаж собраны в одну геометрию на автомобиль.
window.KubachiTraffic=function({T,scene,S,driver,quality}){
  const root=new T.Group();root.name='street:traffic';scene.add(root);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.08});
  KubachiView.lacquer(mat);
  const rubber=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
  const unit=new T.BoxGeometry(),round=new T.SphereGeometry(1,9,7);
  const dark=0x182632,chrome=0xbecad0,glass=0x254458,ivory=0xf9ead6;
  function batch(){
    const p=[],n=[],c=[],idx=[],obj=new T.Object3D(),v=new T.Vector3(),normal=new T.Matrix3();
    function add(g,col,x,y,z,a,b,d,rx=0,ry=0,rz=0){
      const color=new T.Color(col),off=p.length/3;
      obj.position.set(x,y,z);obj.scale.set(a,b,d);obj.rotation.set(rx,ry,rz);
      obj.updateMatrix();normal.getNormalMatrix(obj.matrix);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(obj.matrix).toArray(p,p.length);
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal).toArray(n,n.length);
        c.push(color.r,color.g,color.b);
      }
      for(const j of g.index.array)idx.push(off+j);
    }
    function finish(){
      const g=new T.BufferGeometry();
      for(const [k,a] of [['position',p],['normal',n],['color',c]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
      g.setIndex(idx);g.computeBoundingSphere();return g;
    }
    return {add,finish,box:(...a)=>add(unit,...a)};
  }
  function wheels(){
    const b=batch();
    for(const s of [-1,1]){
      const tire=new T.CylinderGeometry(.292,.292,.195,16);
      const disk=new T.CylinderGeometry(.198,.198,.2,16);
      for(const z of [0]){
        b.add(tire,0x181c21,s*.73,0,z,1,1,1,0,0,Math.PI/2);
        b.add(disk,chrome,s*.737,0,z,1,1,1,0,0,Math.PI/2);
        b.add(round,dark,s*.843,0,z,.012,.088,.088);
        for(let j=0;j<6;j++)b.add(round,0x405469,s*.841,.14*Math.sin(j*Math.PI/3),z+.14*Math.cos(j*Math.PI/3),.012,.031,.031);
      }
      tire.dispose();disk.dispose();
    }
    return b.finish();
  }
  const wheelGeo=wheels();
  function body(color,type){
    const b=batch(),box=b.box,van=type===1,truck=type===2,wedding=type===3;
    // Скруглённые углы и сужение к крыше.
    function hull(col,levels){
      const points=[],faces=[];
      for(const [y,x,z1,z2] of levels){
        const edge=Math.min(.13,(z2-z1)*.15);
        points.push(-x+edge,y,z1,x-edge,y,z1,x,y,z1+edge,x,y,z2-edge,x-edge,y,z2,-x+edge,y,z2,-x,y,z2-edge,-x,y,z1+edge);
      }
      for(let i=0;i<levels.length-1;i++)for(let j=0;j<8;j++){
        const a=8*i+j,k=i*8+(j+1)%8;
        faces.push(a,a+8,k,k,a+8,k+8);
      }
      const t=8*(levels.length-1);
      for(let j=1;j<7;j++)faces.push(t,t+j+1,t+j,0,j,j+1);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(faces);g.computeVertexNormals();
      b.add(g,col,0,0,0,1,1,1);g.dispose();
    }
    hull(color,[[.255,.721,-1.72,1.7],[.475,.816,-1.82,1.81],[.775,.796,-1.8,1.76],[.87,.75,-1.71,1.64]]);
    const end=truck?-.22:van?-1.71:-1.43,top=van?1.69:1.36,front=van?1.47:1.06;
    hull(glass,[[.85,.748,end,front],[top,.664,end+(van||truck?.04:.29),front-.34]]);
    const back=end+(truck||van?.04:.29);
    hull(van?ivory:color,[[top-.02,.696,back-.05,front-.32],[top+.07,.647,back,front-.36]]);
    box(dark,0,.55,1.794,.79,.18,.044);
    for(let j=0;j<3;j++)box(chrome,0,.507+j*.043,1.82,.72,.014,.015);
    for(const s of [-1,1]){
      box(chrome,0,.369,s*1.786,1.5,.099,.108);
      box(ivory,0,s>0?.36:.573,s*1.851,.402,.113,.02);
      box(dark,s*.81,.495,0,.022,.073,2.97);
      box(chrome,s*.794,.779,-.13,.018,.032,2.84);
      for(const z of (van?[-1.31,-.59,.22,.9]:truck?[-.14]:[-1.03,-.22,.61])){
        box(van?ivory:color,s*.71,(top+.86)/2,z,.075,top-.83,.074,0,0,s*.145);
      }
      box(color,s*.82,.957,front-.22,.19,.105,.129);
      box(chrome,s*.833,.96,front-.289,.152,.074,.012);
      box(0xff9d38,s*.715,.655,1.806,.057,.089,.026);
      box(ivory,s*.59,.66,-1.829,.131,.043,.013);
      box(chrome,s*.51,.29,-1.83,.102,.075,.156);
      box(dark,s*.51,.29,-1.913,.079,.051,.014);
      box(dark,s*.803,.636,front-.68,.026,.25,.013);
      for(let j=0;j<5;j++)box(dark,s*(.028+j*.032),.57,-1.866,.016,.06,.008);
      box(chrome,s*.806,.687,.014,.033,.04,.146);
      box(dark,s*.57,.61,1.76,.35,.205,.076);
      box(0xbc3422,s*.58,.653,-1.8,.332,.19,.043);
      box(color,s*.62,(top+.843)/2,front-.17,.061,Math.hypot(top-.84,.34),.065,-Math.atan2(.34,top-.84));
      if(van)box(dark,s*.512,top+.117,-.23,.047,.097,2.17);
      if(truck)box(color,s*.716,.925,-.996,.108,.192,1.45);
      if(wedding){
        box(0xffd5b2,s*.33,.893,1.32,.064,.025,.86,0,-s*.83);
        for(let j=0;j<3;j++)b.add(round,j===1?ivory:0xd93042,s*.819,.884,.18*j-.3,.086,.084,.088);
      }
    }
    if(van){
      for(const z of [-1.12,.4])box(chrome,0,top+.18,z,1.22,.055,.085);
      box(0xb86031,-.24,top+.357,-.34,.57,.307,1.33);
      box(0x287874,.319,top+.31,-.31,.49,.255,1.15);
      for(const z of [-.77,.065])box(0x453532,0,top+.506,z,1.014,.029,.068);
    }
    if(truck){
      box(0x723f2b,0,.881,-1,.98,.053,1.3);
      for(let i=0;i<3;i++)for(let j=0;j<4;j++)b.add(round,(i+j)%2?0xf4a333:0xb0c841,(i-1)*.358,1.014,-.51-j*.331,.179,.179,.171);
      box(color,0,.96,-1.673,1.516,.221,.109);
    }
    if(wedding)for(let j=-1;j<=1;j++)b.add(round,j===0?0xe33559:ivory,j*.107,.94,1.58,.104,.098,.114);
    return b.finish();
  }
  const lamps=new T.MeshBasicMaterial({color:0xffebae}),brakes=new T.MeshBasicMaterial({color:0xff3420});
  function pair(z,y,w,h){
    const b=batch();for(const side of [-1,1])b.box(ivory,.57*side,y,z,w,h,.035);
    return b.finish();
  }
  const head=pair(1.806,.616,.277,.136),tail=pair(-1.835,.653,.304,.139);
  function makeCar(color,type){
    const group=new T.Group();root.add(group);
    const shell=new T.Mesh(body(color,type),mat),tires=new T.Mesh(wheelGeo,rubber);
    shell.castShadow=shell.receiveShadow=true;const rear=tires.clone();tires.position.set(0,.302,1.14);rear.position.set(0,.302,-1.14);
    const beam=new T.Mesh(head,lamps),stop=new T.Mesh(tail,brakes);stop.visible=false;
    group.add(shell,tires,rear,beam,stop);
    return {group,stop,beam,tires,rear,type,speed:3,wait:0,box:{type:'box',w:1.66,d:3.66,off:true}};
  }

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
  const colors=[0x518d81,0xd6b882,0xb45134,0xf7f0d6,0x477397,0x903e42,0x93b3b0,0xdca95b,0x346552,0xa04935];
  const fleet=[];
  const a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3();
  for(const [route,slots] of [[roadA,[.018,.161,.29,.45,.615,.774,.86,.959]],[roadB,[.09,.334,.59,.84]]]){
    slots.forEach((u,i)=>{
      if(!high&&[2,4,7].includes(i))return;
      const id=fleet.length,car=makeCar(colors[id%colors.length],[1,0,2,0,1,0,3,2][i]);
      Object.assign(car,{route,s:u*route.len,cruise:4.45+(id*3%5)*.48,id});
      fleet.push(car);car.group.name='street:car'+id;
    });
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
    group.position.set(p.x,y+.018,p.z);
    group.rotation.set(-Math.atan2(y1-y0,1.92),theta,0,'YXZ');
    Object.assign(box,{x:p.x,z:p.z,ry:theta,y0:y-.23,y1:y+1.7,off:!enabled});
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
      car.beam.visible=!!S.night&&S.night>.21||car.type===3;
    }
  }
  // Подтормаживаем только перед препятствием на курсе, задний ход остаётся доступным.
  function safeSpeed(d,speed){
    if(!enabled||speed===0)return speed;
    const fx=Math.sin(d.ry),fz=Math.cos(d.ry);
    let gap=Infinity;
    for(const car of fleet){
      const x=car.box.x-d.x,z=car.box.z-d.z,front=(x*fx+z*fz)*Math.sign(speed);
      if(front<=0||front>18||Math.abs(x*fz-z*fx)>1.79||Math.abs(car.box.y0-d.y)>2)continue;
      if(speed<0)continue;
      gap=Math.min(gap,Math.max(0,front-4.13));
    }
    let cap=Math.abs(speed);
    for(const person of pedestrians){
      const x=person.x-d.x,z=person.z-d.z,front=(x*fx+z*fz)*Math.sign(speed);
      if(front<=0||front>12||Math.abs(x*fz-z*fx)>1.23)continue;
      cap=Math.min(cap,Math.max(.7,(front-2.25)*1.65));
    }
    return Math.sign(speed)*Math.min(cap,Math.sqrt(18*gap),gap*3);
  }
  setActive(false);
  return {fleet,setActive,step,safeSpeed};
};
