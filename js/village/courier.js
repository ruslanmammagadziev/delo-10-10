// Небольшие поручения на карте. Координаты маршрутов — в метрах села.
window.KubachiCourier = (() => {
  const jobs = [
    {name:'Пока чуду горячие',person:'Зайка из пекарни',view:'square',reward:160,par:18,gold:9,cargo:true,
      line:'«К свадьбе просили десять чуду. Девять везём, одно на дорогу. Только никому!»',
      hint:'Довези горячие чуду и остановись у лавки. Плавно входи в повороты и береги коробку от ударов. За целую начинку ещё 75 ✦.',
      ending:'Зайка пересчитала пакеты. «Так вот куда десятое делось!»',
      spawn:[85,-13,-1.46],points:[[74,-12],[60,-10],[46,-8],[32,-5.5],[16,-5]]},
    {name:'Ключ от башни',person:'Хранительница',view:'tower_near',reward:125,par:20,gold:9,foot:true,
      line:'«Ключ нашли в свёртке. Пока я держу дверь, добеги сюда, пожалуйста!»',
      hint:'Пешком по улице до башни. За углом сверни в переулок.',
      ending:'Дверь открылась. «Как хорошо, что принесли! А то сквозняк».',
      spawn:[12,-6,-2.1],points:[[9,-8.6],[5,-10.2],[2,-13],[-1,-12.9],[-3.6,-13.6],[-6.7,-14.2]]},
    {name:'Вверх к школе',person:'Тренер',view:'school_yard',reward:230,par:25,gold:12,cargo:true,
      line:'«Ребята уже на поле. А мячи, кажется, у тебя в багажнике».',
      hint:'Довези мячи без ударов и остановись у школьного поля. Резкие повороты на скорости ослабляют сетку. За целый груз ещё 75 ✦.',
      ending:'Ребята встретили тебя как чемпиона. Счёт уже 2:0. Играли шапкой.',
      spawn:[28,-7,-3.45],points:[[30,-12],[33,-17],[35,-24],[36.5,-33],[38,-43],[40,-53],[41,-61]]},
    {name:'Догнать облака',person:'Фотограф',view:'p3',reward:340,par:42,gold:25,hill:true,
      line:'«Туман уходит! Успеешь на серпантин, пока облака ещё под ногами?»',
      hint:'Горный заезд на 360 метров. Держись по центру дороги. Забери все шесть отметок.',
      ending:'Успели к самому свету. Фотограф обещал оставить лучший кадр для дома.'}
  ];
  function begin(host, index, complete) {
    const {S,T,scene,hero,driver,loadRegion,placeHero,heroToScene,setView,snap,keys,ped,el}=host;
    const job=jobs[index];
    const clearKeys=()=>{for(const k in keys) keys[k]=false;ped.gas=ped.brk=false;};
    clearKeys();
    setView(null);
    if(job.hill)loadRegion('serpentine','start');
    const d=driver();
    if(!d)throw Error('Нет машины');
    const points=job.hill?[55,115,175,235,295,360].map(n=>{
      const q=S.region.road.sample(S.region.carSpawn.s+n);
      return [q.x,q.z,q.y];
    }):job.points;
    if(job.foot){
      const [x,z,ry]=job.spawn;
      placeHero(x,z,ry,ry);
    }else if(!job.hill){
      const [x,z,ry]=job.spawn;
      d.teleport({x,z,ry});
      d.heroIn(hero,{instant:true});
      S.mode='drive'; S.px=x;S.py=d.S.y;S.pz=z;S.yaw=ry;
      document.body.classList.add('drive');snap();
    }
    document.body.classList.add('on-course');
    const marker=new T.Group();
    const make=(g,color,opacity=1)=>{
      const m=new T.Mesh(g,new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false}));
      m.renderOrder=12;marker.add(m);return m;
    };
    const radius=job.foot?1.9:3.5;
    const halo=make(new T.RingGeometry(radius*.71,radius*.81,48),0xffdc72,.96);
    halo.rotation.x=-Math.PI/2;
    const post=make(new T.CylinderGeometry(radius*.72,radius*.72,.6,48,1,true),0xffb533,.26);
    post.position.y=.3;
    const diamond=make(new T.OctahedronGeometry(.58),0xffcc39);
    const rim=make(new T.OctahedronGeometry(.64),0xffffef);rim.material.wireframe=true;
    marker.renderOrder=12;scene.add(marker);
    let i=0,t=0,done=false,hold=true,start=2.5,clock=0;
    const label=el.querySelector('.route-label'), time=el.querySelector('.route-time');
    const arrow=el.querySelector('.route-arrow'), dist=el.querySelector('.route-dist');
    const progress=el.querySelector('.route-fill'),cue=el.querySelector('.route-count');
    const splits=[],best=host.splits||[], status=el.querySelector('.pace');
    let resetAt=0,integrity=100,cooldown=0;
    const cargo=job.cargo?document.createElement('div'):null;
    if(cargo){cargo.className='cargo tag';el.append(cargo);}
    function target(){
      status.textContent=t<=job.gold?'Золото · '+job.gold+' с':t<=job.par?'Бонус · '+job.par+' с':'До финиша!';
      status.className='pace';
    }
    function checkpoint(){
      const delta=best[i]==null?null:Math.round((t-best[i])*10)/10;
      splits.push(Math.round(t*100)/100);
      resetAt=t+1.55;
      if(delta===null){
        status.textContent='Отметка · '+t.toFixed(1)+' с';
      }else{
        status.textContent=delta===0?'Вровень с рекордом':(delta<0?'Впереди на ':'Отстаёшь на ')+Math.abs(delta).toFixed(1)+' с';
        status.className='pace '+(delta<=0?'ahead':'behind');
      }
    }
    target();
    const projected=new T.Vector3(),origin=new T.Vector3();
    function next(){
      const [x,z,y]=points[i];
      marker.position.set(x,(y??S.region.ground(x,z))+.22,z);
      label.textContent=job.name+' · '+(i+1)+'/'+points.length;
      progress.style.width=(i/points.length*100)+'%';
    }
    next();
    function close(win) {
      if(done)return;
      done=true;S.course=null;S.paused=true;clearKeys();
      scene.remove(marker);cargo?.remove();
      marker.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});
      document.body.classList.remove('on-course');
      queueMicrotask(()=>{
        if(job.hill)loadRegion('kubachi','start');
        else if(!job.foot){
          heroToScene();
          d.teleport(S.region.carSpawn);d.S.mode='parked';
          S.mode='walk';document.body.classList.remove('drive');
        }
        const w=S.region.places.wedding;
        placeHero(w.x,w.z+4,Math.PI,Math.PI);
        S.vx=S.vz=0;S.walking=false;S.paused=false;
        complete(win,Math.round(t*10)/10,splits,cargo?Math.round(integrity*.75):0);
      });
    }
    S.course={
      foot:!!job.foot,
      cancel:()=>close(false),
      get hold(){return hold;},
      step(dt,cam){
        if(done||document.hidden)return;
        clock+=dt;
        if(hold){
          start-=dt;
          cue.textContent=start>0?String(Math.ceil(start)):'Вперёд!';
          if(start<=0)hold=false;
        }else {
          t+=dt;cue.hidden=t>.7;
          if(t>=resetAt && (resetAt>0||t-dt<=job.gold&&t>job.gold||t-dt<=job.par&&t>job.par)){
            resetAt=0;target();
          }
        }
        const p=marker.position;
        diamond.position.y=rim.position.y=2.2+.19*Math.sin(clock*4);
        diamond.rotation.y=rim.rotation.y=clock*2.5;
        const m=Math.hypot(S.px-p.x,S.pz-p.z);
        cam.updateMatrixWorld();
        projected.copy(p).project(cam);
        origin.set(S.px,S.py,S.pz).project(cam);
        const turn=projected.z>1?Math.PI:Math.atan2((projected.x-origin.x)*innerWidth,(projected.y-origin.y)*innerHeight);
        arrow.style.transform='rotate('+turn+'rad)';
        dist.textContent=Math.round(m)+' м';
        time.textContent=t.toFixed(1)+' с';
        const finish=cargo&&i===points.length-1;
        if(cargo){
          const v=Math.abs(d.S.v);
          cooldown=Math.max(0,cooldown-dt);
          if(!hold&&d.S.bumpT<.12&&!cooldown){
            integrity=Math.max(0,integrity-24);cooldown=.8;
          }
          const strain=Math.max(0,v*v*Math.abs(Math.tan(d.S.steer))/d.cfg.wb-5.8);
          if(!hold)integrity=Math.max(0,integrity-Math.min(23,strain*2.5)*dt);
          const text=(finish&&m<11?'Остановись в круге · ':strain>1?'Сбавь скорость · ':'')+(index===0?'Чуду':'Сетка')+' '+Math.ceil(integrity)+'%';
          if(cargo.textContent!==text)cargo.textContent=text;
        }
        if(!hold && m<radius && Math.abs(S.py-p.y)<4 && (!finish||Math.abs(d.S.v)<1.1)){
          checkpoint();
          if(++i===points.length){close(true);return;}
          next();
          progress.classList.remove('passed');void progress.offsetWidth;progress.classList.add('passed');
          host.ping();
        }
      }
    };
  }
  return {jobs,begin};
})();
