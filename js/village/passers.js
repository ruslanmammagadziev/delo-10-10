// У каждого прохожего свой маршрут с остановками. Проходы ищем по пешеходной сетке села.
window.KubachiPassers=function(ctx,people,traffic,onTalk){
  const {S,T,scene,bubble,quality,driver}=ctx;
  const group=new T.Group();group.name='street:people';scene.add(group);
  const stops={
    house:[81.5,-10.3],car:[80.1,-9.1],garden:[71,-14.4],factory:[65,-14.2],hill:[51,-12.2],
    east:[48,-5.4],gate:[35,-2.7],bench:[27,-2],market:[19.7,-7.65],dresses:[10.3,-.35],
    craft:[6.5,-9.5],bread:[2.1,-8.6],museum:[13.5,-8.25],bus:[24.8,-7.45],
    wedding:[24.6,-18.6],field:[31,-47.6],bell:[21,-76],school:[36,-56.3],pass:[34.7,-35],
    tower:[-6.6,-14.2],turn:[2.8,-20.8],west:[-8,-.22],tea:[-38.6,6.4],view:[-26,2.1]
  };
  // Имя, костюм, маршрут, занятие, фразы при встрече.
  const list=[
    ['Зарема',5,'house car garden factory garden car','Несу варенье на свадьбу. Из трёх банок донесу две.','Угощайся, только ложку верни!'],
    ['Ильяс',7,'garden car house car factory','Здесь маршрутка останавливается, если водителя знаешь.','А водителя все знают.'],
    ['Саид',8,'factory hill bus market bus hill','Опять мерил дорогу шагами. На подъёме их почему-то больше.','Ещё один заказ — и на чай!'],
    ['Аминат',6,'east gate bench dresses market bus gate','Мне бы до рынка, пока горячий хлеб не разобрали.','Слышишь? Уже свадьба началась.'],
    ['Магомед',10,'gate east car house car east','Все дороги ведут к чаю. Эта — к комбинату.','Пять минут пешком. Если никого не встретишь.'],
    ['Патимат',9,'dresses bread craft museum market','За платком шла. Вернулась бы с хлебом, да теперь за платком надо.','Мастер обещал готовую брошь к вечеру.'],
    ['Арсен',7,'museum market bus wedding bus','Сейчас отнесу обручальные кольца. Ой, а коробка где?','Да вот же, в другом кармане!'],
    ['Марьям',5,'bus market museum craft bread museum','Мой сын решил стать ювелиром. Уже разобрал все часы.','У нас новости быстрее машин ездят.'],
    ['Рустам',8,'bread tower turn bread dresses','На башню поднимешься — помаши. Я отсюда увижу.','В пекарне очередь, но я занял.'],
    ['Мадина',6,'wedding bus museum dresses market bus','Сбегаю за цветами. Только без меня танец не начинайте!','Если спросят, я уже в пути.'],
    ['Гасан',10,'west dresses bread west view','У кофейни сегодня такой вид! А кофе я и не заказал.','До площади совсем рядом.'],
    ['Айшат',9,'tea view west view','Привычка у меня хорошая. Каждое утро встречаю горы.','Вечером с террасы видны огни.'],
    ['Омар',7,'school field bell school pass','С тренировки домой — тоже тренировка.','Ну ещё один гол, и всё!'],
    ['Зухра',5,'field school bell field','На школьном дворе сегодня товарищеская игра.','Вратарь опять спорит с судьёй.'],
    ['Али',8,'pass school field school pass wedding','Первым к финишу пришёл тренер. Он приехал.','До школы лучше не спешить, там поворот.'],
    ['Шамиль',10,'turn bread craft tower','Я тебе дорогу покажу. Сначала нужно спросить у тёти.','У башни ветер — шапку держи!']
  ];
  const outfits=[5,7,8,6,13,9,16,14,2,12,10,19,1,17,18,4];
  const residents=list.map(([name,,route],i)=>({name,model:outfits[i],area:route.split(' ')[0]}));
  const actors=[],paths=new Map();
  if(people)list.forEach(([name,style,route,a,b],i)=>{
    if(quality==='low'&&[3,6,9,10,13,15].includes(i))return;
    const person=people.neighbor(outfits[i]??style,KubachiAtlas.face(outfits[i]??style,'road'+i)),root=person.root,legs=route.split(' ');
    const [x,z]=stops[legs[0]];
    root.name='passer:'+name;root.position.set(x,S.region.ground(x,z),z);
    root.scale.setScalar(.88+.038*(i%4));group.add(root);
    const who={...person,name,legs,i,at:0,lines:[a,b],wait:(i%3)*.43,rest:0,points:null,pace:1.08+(i%5)*.164,heading:0};
    who.head=()=>({x:root.position.x,y:root.position.y+root.scale.y*2.08,z:root.position.z});
    actors.push(who);
  });
  // Когда встречаются двое, можно услышать короткий разговор даже без кнопки.
  const exchanges=[
    ['Говорят, на свадьбе будет всего сто гостей.', 'Сто? Это же только те, кто столы расставляет!'],
    ['Ты случайно кольца не видел?', 'На пальцах посмотри. В прошлый раз помогло.'],
    ['До башни далеко?', 'Два поворота. Или полчаса, если со всеми здороваться.'],
    ['Кто обещал принести к чаю чуду?', 'Они были горячие. Пришлось спасать по дороге.'],
    ['Слышишь, опять барабанщик репетирует?', 'Это в кузове пустые бидоны гремят!'],
    ['Маршрутка уже ушла?', 'Сейчас вернётся. Водитель за хлебом вышел.']
  ];
  let time=0,chatAt=3,reply=null,topic=Math.floor(Math.random()*exchanges.length);
  function overhear(a){
    const p=a.root.position;
    const b=actors.find(n=>n!==a&&n.root.position.distanceTo(p)<2.65&&n.root.position.distanceTo(p)>.93);
    if(!b){
      chatAt=time+15;
      bubble(a.head,a.lines[0],a.name,2900);
      return;
    }
    const lines=exchanges[topic++%exchanges.length];
    a.wait=b.wait=5.9;
    a.partner=b;b.partner=a;
    bubble(a.head,lines[0],a.name,2550);
    reply={who:b,text:lines[1],at:time+2.65};chatAt=time+18;
  }
  function phrase(who){
    const p=who.root.position;
    if(S.busy||S.course||Math.hypot(S.px-p.x,S.pz-p.z)>9)return;
    reply=null;
    const line=onTalk(who.i,who.lines);
    bubble(who.head,line,who.name,4300);
    who.wait=3.3;chatAt=time+11;
  }
  function nearest(cand){
    if(!group.visible)return;
    for(const n of actors){
      const p=n.root.position;
      if(n.root.visible)cand('passer',n,p.x,p.y,p.z,1.65,'Поговорить · '+n.name+(S.town?.visits?.label('road'+n.i)||''));
    }
  }
  // Длинные участки вдоль улицы ведём по обочине. Поперечные переходы сохраняем.
  function sidewalk(path){
    const h=S.region;
    if(!h.drive?.road||path.length<2)return path;
    const out=[path[0]];
    for(let j=1;j<path.length;j++){
      const [x,z]=path[j-1],dx=path[j][0]-x,dz=path[j][1]-z,len=Math.hypot(dx,dz);
      const steps=Math.max(1,Math.ceil(len/1.55));
      let side=0;
      for(let i=1;i<=steps;i++){
        const u=x+dx*i/steps,v=z+dz*i/steps;
        if(i===steps&&j===path.length-1){out.push(path[j]);continue}
        const q=h.drive.road.project(u,v);
        if(['street','up','crest','tower','lower'].includes(q.id)&&Math.abs(q.e)<q.wl&&Math.abs(dx*q.lx+dz*q.lz)<.62*len){
          side ||= Math.sign(q.e)||1;
          const d=side*(q.wl-.12)-q.e;
          const tx=u+d*q.lx,tz=v+d*q.lz;
          if(h.walkable(tx,tz)&&Math.abs(h.ground(tx,tz)-h.ground(u,v))<.32){
            const [cx,cz]=h.collide(tx,tz,.31,h.ground(tx,tz));
            if(Math.hypot(cx-tx,cz-tz)<.05){out.push([tx,tz]);continue}
          }
        }
        out.push([u,v]);
      }
    }
    return out;
  }
  function plan(n){
    const from=n.legs[n.at],to=n.legs[(n.at+1)%n.legs.length],key=from+'>'+to;
    const p=n.root.position;
    if(Math.hypot(p.x-stops[from][0],p.z-stops[from][1])>.65){
      const path=S.region.path(p.x,p.z,...stops[to]);
      if(path?.length){n.points=sidewalk(path);n.index=0;return true;}
    }
    if(!paths.has(key)){
      const path=S.region.path(...stops[from],...stops[to]);
      if(!path?.length){n.wait=2;return false;}
      paths.set(key,sidewalk(path));
    }
    n.points=paths.get(key);n.index=0;return true;
  }
  function step(dt,quiet){
    time+=dt;
    if(quiet||S.mode!=='walk')reply=null;
    if(reply&&time>=reply.at){
      const {who,text}=reply,p=who.root.position;
      if(Math.hypot(p.x-S.px,p.z-S.pz)<7.5)bubble(who.head,text,who.name,3150);
      reply=null;
    }
    const car=driver()?.S;
    for(const n of actors){
      const p=n.root.position,range=Math.hypot(p.x-S.px,p.z-S.pz);
      n.root.visible=range<(quality==='low'?32:52);
      n.root.castShadow=range<21;
      n.wait=Math.max(0,n.wait-dt);
      const nearCar=car&&S.mode==='drive'&&range<12&&Math.abs(p.y-car.y)<1.65;
      if(nearCar&&range<7)n.wait=0;
      if(!n.wait&&!n.points&&!plan(n))continue;
      let speed=0;
      if(!n.wait)n.partner=null;
      if(n.partner){
        const q=n.partner.root.position;
        n.heading=Math.atan2(q.x-p.x,q.z-p.z);
      }else if(n.wait>0&&range<3)n.heading=Math.atan2(S.px-p.x,S.pz-p.z);
      if(!n.wait&&n.points){
        const [x,z]=n.points[n.index],dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
        if(len<.18){
          if(++n.index===n.points.length){
            n.points=null;n.at=(n.at+1)%n.legs.length;
            n.wait=1.55+(n.i%4)+Math.random()*2.3;n.heading+=Math.PI*.63;
          }
        }else{
          let fx=dx/len,fz=dz/len;
          function avoid(q,r){
            const x=q.x-p.x,z=q.z-p.z,dist=Math.hypot(x,z);
            if(!dist||dist>r||x*fx+z*fz<-.2)return;
            const k=1.5*(r-dist)/r;
            fx-=x/dist*k+fz*k*.47;fz-=z/dist*k-fx*k*.47;
          }
          for(const other of actors)if(other!==n)avoid(other.root.position,.78);
          if(S.mode==='walk')avoid({x:S.px,z:S.pz},1.2);
          if(car)avoid(car,2.8);
          for(const a of traffic.fleet)avoid(a.box,2.52);
          let hurry=1;
          if(nearCar){
            const vx=Math.sin(car.ry),vz=Math.cos(car.ry);
            const along=(p.x-car.x)*vx+(p.z-car.z)*vz,side=(p.x-car.x)*vz-(p.z-car.z)*vx;
            if(Math.abs(side)<2.35&&along*Math.sign(car.v||1)>-1){
              const k=(Math.sign(side)||1)*2.85;
              fx+=vz*k;fz-=vx*k;hurry=2.3;
            }
          }
          const dist=Math.min(hurry*n.pace*dt,Math.max(len,hurry>1?.3:0)),norm=Math.max(.72,Math.hypot(fx,fz));
          const [tx,tz]=S.region.collide(p.x+dist*fx/norm,p.z+dist*fz/norm,.245,p.y);
          const ground=S.region.ground(tx,tz);
          if(Math.abs(ground-p.y)<.52){
            speed=Math.hypot(tx-p.x,tz-p.z)/Math.max(.001,dt);
            p.set(tx,ground,tz);n.heading=Math.atan2(fx,fz);
          }
          if(n.lastPoint!==n.points[n.index]||len<n.lastLen-.13){
            n.lastPoint=n.points[n.index];n.lastLen=len;n.rest=0;
          }else n.rest+=dt;
          if(n.rest>2.5){
            n.rest=0;
            if(n.index+1<n.points.length)n.index++;
            else {n.at=(n.at+1)%n.legs.length;n.points=null;}
          }
        }
      }
      if(n.root.visible){
        const rot=n.root.rotation,ang=n.heading-rot.y;
        rot.y+=Math.atan2(Math.sin(ang),Math.cos(ang))*Math.min(1,dt*8);
        n.anim?.update(dt,{speed:Math.min(2.3,speed),idle:speed<.1,waving:range<3.3&&n.wait>1.8});
        if(n.anim?.head){
          const yaw=Math.atan2(S.px-p.x,S.pz-p.z)-rot.y;
          const angle=Math.atan2(Math.sin(yaw),Math.cos(yaw));
          const look=range<4.5&&Math.abs(angle)<1.45?angle*.52:0;
          n.gaze=(n.gaze||0)+(look-(n.gaze||0))*(1-Math.exp(-5*dt));
          n.anim.head.rotation.y+=n.gaze;
          if(n.wait>0&&range<3.3)n.anim.head.rotation.x+=.09*Math.sin(time*5+n.i);
        }
        if(!quiet&&range<4.2&&range>1.7&&time>chatAt&&S.mode==='walk')overhear(n);
      }
    }
  }
  return {group,step,phrase,nearest,actors,residents};
};
