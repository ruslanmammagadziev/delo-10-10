// Each row is a six-line exchange. Even and odd lines belong to different
// knitters. The same actor data drives the subtitle, physical seat and voice.
window.KubachiBenchTales=[
  [
    "Голосовое на минутку",
    "Вай, Зайнаб! Камиль мне голосовое прислал. Семь минут!",
    "И что говорит?",
    "Первые шесть у него телефон в кармане был. Слышу, как он на базаре торгуется.",
    "А на седьмой?",
    "На седьмой говорит, бабушка, денег нет. А я уже слышала, сколько ему сдачи дали!",
    "Тихо ты, у меня от смеха петля убежала!"
  ],
  [
    "Один на всё село",
    "Вчера внук мой весь вечер в телефоне сидел. Говорит, работает.",
    "Мой тоже работает. Чем, говорю, занят? Он говорит, бабушка, я вам интернет делаю.",
    "Так это твой нам вчера интернет выключил?",
    "Ил мар саби. Он же его потом и включил!",
    "Ой, да пусть он лучше свет не трогает.",
    "Свет я сама выключила. В два часа ночи ещё работает!"
  ],
  [
    "Посылка",
    "Зайнаб, у Мадины каждый день у ворот машина с посылками. Ты видела?",
    "Видела. Четыре коробки за неделю. Я считала.",
    "Ва, куда ей столько платьев?",
    "Какие платья? Дай-ка сюда бордовый клубок.",
    "На, держи. А что там было-то?",
    "Баркалла! Шерсть там была. Я с её телефона заказывала."
  ],
  [
    "В гору с ветерком",
    "Хадижат, слышишь, да? Наш Мурад теперь спортсмен! С утра к башне бегает, говорят.",
    "Ва, Аминат! Почему же я его только вниз вижу, скажи мне?",
    "Так ты к обеду выходишь. Он уже обратно бежит, ай!",
    "Э, знаю я, как он наверх бежит. Вчера в одной маршрутке с ним ехала!",
    "Вай, да хоть вниз-то сам!",
    "Вниз за маршруткой бежал, душа моя! Телефон на сиденье забыл!"
  ],
  [
    "Секретный рецепт",
    "Ай, Хадижат, ты слыхала? У Айшат теперь кофе с урбечом. Очередь, ва, до самой двери!",
    "Мне, говорит, бабушка, по секрету тебе скажу. С урбечом делаю!",
    "Ты ж никому не сказала, да?",
    "Я? Сестре только! А ты-то откуда знаешь, скажи-ка мне?",
    "А на дверях у неё, вот такими буквами, кофе с урбечом!",
    "Вай, позор мне! Я второй день шёпотом заказываю!"
  ],
  [
    "На левую ногу",
    "Хадижат, а ну, погляди! Какие джурабчики я Расулу связала!",
    "Ай, машаллах! А один чего длинней, а?",
    "Он мерку сам прислал, этот хитрец. Одну ногу стоя, другую сидя!",
    "Ва, ты тоже поверила, да? Дай сюда, ряд распущу.",
    "Э, оставь! Он в длинный пульт прячет. Чтоб дети, говорит, мультики не включали!",
    "Баркалла! А я думаю, чего он за пятку держится, когда футбол идёт!"
  ]
];
window.KubachiKnitting=function(T,world,p,h,cam,voice,toast){
  const {sin,cos,PI,hypot,abs,max,min}=Math;
  const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0),down=V(0,-1,0);
  const benchSites=[[-21,10,-.83,.4],[52,29,-1.57,-5.63]];
  const names=['Патимат','Зайнаб','Аминат','Хадижат'];
  const roles=['h3','r7','keeper','r3'];
  const palette=[['#491827','#ecb260','#efe2bd','#bd3547'],['#193240','#cf4938','#ede5c5','#579e9a'],['#321f43','#de755e','#f0dfac','#85b8c0'],['#5a2327','#d7ba89','#fcf0db','#40636a']];
  const mats=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,16,12);
  const material=c=>{
    if(typeof c!=='number')return c;
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.88}));
    return mats.get(c);
  };
  function mesh(g,geo,c,x=0,y=0,z=0){
    const m=new T.Mesh(geo,material(c));m.position.set(x,y,z);g.add(m);
    m.castShadow=m.receiveShadow=true;return m;
  }
  function box(g,c,x,y,z,w,h,d){
    const m=mesh(g,cube,c,x,y,z);m.scale.set(w,h,d);return m;
  }
  function rod(g,c,r){
    const m=mesh(g,new T.CylinderGeometry(r,r,1,7),c);
    return (a,b)=>{
      m.position.copy(a).lerp(b,.5);m.scale.y=a.distanceTo(b);
      m.quaternion.setFromUnitVectors(Y,V().subVectors(b,a).normalize());
    };
  }
  function knit(index){
    const c=document.createElement('canvas'),colors=palette[index],ctx=c.getContext('2d');
    c.width=288;c.height=432;
    ctx.fillStyle=colors[0];ctx.fillRect(0,0,c.width,c.height);
    for(let y=0;y<72;y++)for(let x=0;x<48;x++){
      const a=abs((x%12)-6),b=abs((y%24)-12),r=a+b;
      const k=b>8?(b===10?2:b===9?3:x%2):r===6||r===2?2:r<6?1:r===7?3:r===10&&x%2?1:0;
      ctx.fillStyle=colors[k];ctx.fillRect(6*x,6*y,6,6);
      ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=1.15;ctx.beginPath();ctx.moveTo(6*x,6*y);ctx.lineTo(6*x+3,6*y+5);ctx.lineTo(6*x+6,6*y);ctx.stroke();
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return new T.MeshStandardMaterial({map:tex,roughness:1,side:T.DoubleSide});
  }
  function ball(g,index,x,y,z,r){
    const mat=new T.MeshStandardMaterial({color:palette[index][3],roughness:1});
    mesh(g,sphere,mat,x,y,z).scale.setScalar(r);
    for(let i=0;i<6;i++){
      const band=mesh(g,new T.TorusGeometry(r*.987,.0015,4,24),mat,x,y,z);
      band.rotation.set(.6+i*.38,.5+i*.1,i*.11);
    }
  }
  function make(site){
    const {x,z,a,y,j}=site,g=new T.Group();
    g.position.set(x,y,z);g.rotation.y=-a;world.scene.add(g);
    const iron=0x272f32;
    for(const sign of [-1,1]){
      for(const x of [-.195,.195])box(g,iron,x,.222,sign*.957,.055,.52,.062).rotation.z=.11*Math.sign(x);
      box(g,iron,0,.431,sign*.957,.51,.046,.078);
      box(g,iron,-.276,.757,sign*.957,.043,.626,.045).rotation.z=.11;
      box(g,iron,-.014,.678,sign*1.076,.438,.038,.044);
      box(g,iron,.175,.56,sign*1.076,.035,.24,.035);
    }
    for(let i=0;i<5;i++){
      box(g,i%2?0x764a32:0x855239,.203-i*.103,.486,0,.096,.046,2.21);
      if(i<4)box(g,i%2?0x81553e:0x774931,-.221-i*.013,.659+i*.113,0,.046,.1,2.21).rotation.z=.114;
    }
    // Willow basket, contrasting yarn and an unfolded finished sock.
    const basket=mesh(g,new T.CylinderGeometry(.175,.133,.203,28),0x935732,.56,.114,.93);
    for(let i=0;i<8;i++)mesh(g,new T.TorusGeometry(.136+i*.005,.009,6,28),i%2?0xb87e46:0x744330,.56,.036+i*.025,.93).rotation.x=PI/2;
    ball(g,j*2,.53,.233,.86,.086);ball(g,j*2+1,.57,.236,1.01,.075);
    site.people.forEach((person,i)=>{
      const index=2*j+i,sign=i?1:-1;
      const space=new T.Group();g.add(space);space.position.set(0,0,sign*.469);space.rotation.y=sign*.226;
      const work=new T.Group();space.add(work);
      const sock=knit(index);
      const rings=[[.002,-.238],[.044,-.232],[.057,-.20],[.05,-.147],[.062,-.10],[.066,-.008],[.062,0]];
      const shaft=mesh(work,new T.LatheGeometry(rings.map(([x,y])=>new T.Vector2(x,y)),24),sock);
      shaft.rotation.z=.154;
      mesh(work,sphere,sock,.073,-.208,0).scale.set(.095,.042,.049);
      mesh(work,new T.TorusGeometry(.063,.005,7,32),0xead19e).rotation.x=PI/2;
      const needle=new T.MeshStandardMaterial({color:0xd9c8a5,metalness:.38,roughness:.44});
      const sticks=[-1,1].map(()=>rod(work,needle,.0033));
      for(let n=0;n<3;n++){
        const k=n*2*PI/3;
        rod(work,needle,.0024)(V(.06*cos(k),0,.06*sin(k)),V(.137*cos(k),-.092,.137*sin(k)));
      }
      const string=rod(space,new T.MeshStandardMaterial({color:palette[index][3]}),.0021);
      const skein=V(.045,.57,sign*.355);ball(space,index,...skein.toArray(),.069);
      let t=index*2.43,gaze=0,react=0;
      person.knit={pose(m,o,dt,speech){
        const active=story?.site===site,listener=active&&story.i%2!==i;
        const partner=active&&voice.acting?.read(site.people[1-i].pid);
        react+=((listener&&partner?(story.i>=4?.94:.58)*min(1,partner.time*2.8):0)-react)*(1-Math.exp(-dt*5));
        t+=dt*(speech?.strong?4.6:7.7+.33*index)*(1-min(1,react*1.24));
        gaze+=((active?(listener?.94:.66):.06)-gaze)*(1-Math.exp(-dt*3.8));
        person.knit.lean=.044+.054*(1-gaze)-react*.084;
        m.head.rotation.y=sign*(.075+gaze*.56+.037*sin(.19*t));
        m.head.rotation.z+=-.344*(1-gaze)+.027*sin(.61*t)+react*(.064+.051*sin(now*7));
        m.head.rotation.x+=sign*react*.104;
        m.react?.(react,listener&&story.i>=4);
        const lift=sin(t),pull=cos(t),beat=speech?.stress||0;
        work.position.set(.409+.012*pull,.837+.012*lift+.026*beat-.031*react,.011*sin(t*.5));
        work.rotation.set(.085*pull,.06*sin(t*.5),.035*lift);
        string(skein,work.position.clone().add(V(0,0,.054*sign)));
        for(const [n,l] of m.limbs.entries()){
          const d=l.d,f=d>0?1:.47;
          const target=V(.013+.016*f*pull,.016+.013*f*lift*d,d*(.076+.007*pull));
          // Splice a needle through the actual grip and the moving
          // stitch on the rim; the wrists have different bone scales.
          target.applyQuaternion(work.quaternion).add(work.position);
          const rel=m.body.worldToLocal(o.localToWorld(target)).sub(l.arm.position);
          const axis=rel.clone().normalize(),pole=V(-.19,-1,d*.68);
          pole.addScaledVector(axis,-pole.dot(axis)).normalize();
          const upper=.286,lower=.314,length=min(.598,rel.length());
          const dist=(upper**2-lower**2+length**2)/(2*length);
          const elbow=axis.clone().multiplyScalar(dist).addScaledVector(pole,Math.sqrt(max(0,upper**2-dist**2)));
          const fore=new T.Quaternion().setFromUnitVectors(down,axis.multiplyScalar(length).sub(elbow).normalize());
          l.arm.quaternion.setFromUnitVectors(down,elbow.normalize());
          l.hand.quaternion.copy(l.arm.quaternion).invert().multiply(fore);
          l.wrist.rotation.set(.145*d,.51*d+.1*lift,.075*pull);
          if(l.palm.morphTargetInfluences)l.palm.morphTargetInfluences.splice(0,3,.94+.045*lift,0,.04);
          const pinch=work.worldToLocal(l.wrist.localToWorld(V(.009,-.089,-.012*d)));
          const loop=V(.052,.004+.008*(d>0?pull:lift),d*.023);
          const axisN=pinch.clone().sub(loop).normalize();
          sticks[n](loop.addScaledVector(axisN,-.044),pinch.addScaledVector(axisN,.069));
          l.tailor();
        }
      }};
    });
    return g;
  }
  let story,focus,elapsed=0,now=0;
  const sites=benchSites.map(([x,z,a,y],j)=>{
    const c=cos(a),s=sin(a);
    const people=[-1,1].map((d,i)=>({pid:'knit'+(2*j+i),name:names[2*j+i],car:-1,sitting:true,
      x:x-s*.469*d,z:z+c*.469*d,a:a-d*.226,supportY:y,inside:0,speed:0,
      knitter:2*j+i+1,hero:!i&&!j?3:0,look:i&&j?3:1,profile:i===j?5:1}));
    return {x,z,a,y,c,s,j,people,round:0,ready:0};
  });
  const distance=q=>hypot(p.x-q.x,p.z-q.z);
  function stop(){
    story=null;focus=null;cam.bench=null;
    voice.stop('bench');
  }
  function tell(s){
    if(s!==story)return;
    const {i,site:q,lines}=s;
    if(i===6){q.ready=now+42;q.round=(q.round+1)%3;stop();return}
    const k=2*q.j+i%2,who=q.people[i%2],words=lines[i+1];
    s.wait=Infinity;
    const caption=()=>{if(story===s)toast(names[k]+' · '+words,Math.max(2500,words.length*64))};
    const fail=()=>{if(story===s){caption();s.wait=now+max(2.6,words.length*.064)}};
    const ok=voice.speak(roles[k],words,{pid:who.pid,group:'bench',background:true,
      start:()=>{if(voice.captions())caption()},fallback:fail,
      end:()=>{if(story===s)s.wait=now+.22},cancel:()=>{if(story===s)s.wait=now+1}});
    if(!ok&&s.wait===Infinity){stop();return}
    if(i<5)voice.warm(roles[2*q.j+1-i%2],lines[i+2]);
  }
  function begin(q){
    const lines=KubachiBenchTales[q.j*3+q.round];
    story={site:q,lines,i:0};tell(story);
  }
  function frame(t,allowed){
    now=t*.001;
    for(const q of sites){
      const near=!p.inside&&distance(q)<36;
      if(near&&!q.g&&world.ready(q.x,q.z))q.g=make(q);
      if(q.g)q.g.visible=near;
    }
    if(focus&&(p.speed>.05||p.speed<-.05)){focus.ready=now+9;stop();return}
    if(story&&(!allowed||distance(story.site)>7.2||p.car>=0||p.hit||p.ride||document.hidden)){stop();return}
    if(story&&now>=story.wait){story.i++;tell(story)}
    if(!story&&allowed&&!voice.busy&&p.car<0&&!p.inside&&!p.ride&&!p.hit&&!document.hidden){
      const q=sites.find(q=>q.g?.visible&&distance(q)<4.25&&now>q.ready);
      if(q)begin(q);
    }
  }
  function prompt(){
    if(p.inside||p.car>=0||p.ride||p.hit)return;
    if(focus)return ['listenBench','Отойти'];
    if(sites.some(q=>q.g?.visible&&distance(q)<4.85))return ['listenBench','Послушать'];
  }
  function listen(){
    if(focus){focus.ready=now+18;stop();return}
    const q=sites.find(q=>q.g?.visible&&distance(q)<4.85);
    if(!q||p.car>=0||p.inside||voice.busy&&voice.busy!=='bench')return;
    if(!story)begin(q);
    if(!story)return;
    focus=q;elapsed=0;
    cam.bench=(camera,dt,actors)=>{
      elapsed+=dt;
      const sign=story.i%2?1:-1;
      const wide=story.i===0&&elapsed<2.1||story.i===5||story.i===3;
      const horizontal=wide?2.16:.774,aspect=camera.aspect;
      const pos=(u,y,v)=>V(q.x+q.c*u-q.s*v,q.y+y,q.z+q.s*u+q.c*v);
      const distance=wide?2.48:1.34;
      camera.position.copy(pos(distance,wide?1.336:1.222,wide?.14*sin(elapsed*.43):sign*.097));
      camera.lookAt(pos(.16,wide?.80:.998,wide?0:sign*.418));
      camera.fov=Math.atan(max(wide?1.79:1.04,horizontal/aspect)*.5/(distance-.14))*360/PI;
      camera.updateProjectionMatrix();
      const me=actors.get('me');if(me)me.o.visible=false;
    };
  }
  function blocked(x,z,a,l,w,low,high){
    for(const q of sites){
      const dx=x-q.x,dz=z-q.z;
      if(abs(dx)>6||abs(dz)>6||low>q.y+1.21||high<q.y)continue;
      const u=dx*q.c+dz*q.s-.126,v=dz*q.c-dx*q.s,b=(a||0)-q.a,C=abs(cos(b)),S=abs(sin(b));
      if(abs(u)<.47+l*C+w*S&&abs(v)<1.12+w*C+l*S&&
        abs(u*cos(b)+v*sin(b))<l+.47*C+1.12*S&&abs(v*cos(b)-u*sin(b))<w+.47*S+1.12*C)return true;
    }
    return false;
  }
  function visit(i){
    const q=sites[i];if(q)return [q.x+q.c*2.62,q.z+q.s*2.62,q.a+PI];
  }
  return {frame,listen,stop,prompt,visit,blocked,
    label:()=>focus?names[focus.j*2+story.i%2]+' · '+story.lines[0]:'',
    next:()=>{if(focus){focus.round=(focus.round+1)%3;begin(focus)}},
    people:()=>sites.flatMap(q=>q.g?.visible&&distance(q)<27?q.people:[])};
};