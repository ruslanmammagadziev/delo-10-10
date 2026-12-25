// One physical collision starts one encounter. Never force accidents in free roam.
window.KubachiRoadside=function(world,p,motion,say){
  const {min,max,cos,sin,atan2,hypot}=Math;
  let scene=null,pending=false,serial=0;
  const near=(a,b)=>hypot(a.x-b.x,a.z-b.z);
  function end(){
    if(scene)scene.cars.forEach((c,i)=>{
      c.parked=c.dispute=false;c.wait=i?.95:.08;
    });
    scene=null;pending=false;
  }
  function contact(a,b,power){
    if(scene||!a.lane||!b.lane||power<1.65)return;
    if(near(a,p)<22)window.EngineSound?.impact?.('car',power*min(1,9/max(1,near(a,p))));
    const along=(b.x-a.x)*cos(a.a)+(b.z-a.z)*sin(a.a);
    const rear=cos(a.a-b.a)>.55;
    const cars=rear&&along>0?[b,a]:[a,b];
    const n=++serial;
    scene={cars,people:[],age:0,t:0,phase:'brake',heated:power>4.6||n%3===0,n,rear,line:-1};
    for(const c of cars){
      c.dispute=true;c.wait=0;
      const other=c===a?b:a,dx=other.x-c.x,dz=other.z-c.z;
      const u=dx*cos(c.a)+dz*sin(c.a),v=dz*cos(c.a)-dx*sin(c.a);
      const zone=Math.abs(u)>Math.abs(v)?u>0?'front':'rear':v>0?'right':'left';
      c.scars=[[zone,Math.round(power),480]];
      c.damage={...c.damage,[zone]:min(.88,power*.068)};
    }
  }
  // Both drivers choose the same free verge. Reach it from a door, then
  // walk along the cars to inspect the contact point, retracing on return.
  function leave(s){
    const [a,b]=s.cars,d=near(a,b)||1,u=(a.x-b.x)/d,v=(a.z-b.z)/d;
    const X=(a.x+b.x)*.5,Z=(a.z+b.z)*.5;
    const first=(p.z-Z)*u-(p.x-X)*v<0?-1:1;
    for(const side of [first,-first]){
      const people=s.cars.map((c,i)=>{
        const k=i?-1:1,shift=side*1.54;
        const tx=X+k*u*.69-v*shift,tz=Z+k*v*.69+u*shift;
        const sign=(tz-c.z)*cos(c.a)-(tx-c.x)*sin(c.a)<0?-1:1;
        const w=sign*(world.atlas.garage[c.car][2]/2000+.49);
        const x=c.x-sin(c.a)*w+.23*cos(c.a),z=c.z+cos(c.a)*w+.23*sin(c.a);
        const q={pid:'driver'+s.n+'_'+i,x,z,a:atan2(tz-z,tx-x),car:-1,inside:0,speed:0,
          look:c.look??c.paint%6,door:{x,z},spot:{x:tx,z:tz}};
        for(let j=0;j<=7;j++){
          const xx=x+(tx-x)*j/7,zz=z+(tz-z)*j/7;
          if(!world.pass(q,xx,zz))return;
          for(const r of s.cars){
            const dx=xx-r.x,dz=zz-r.z,m=world.atlas.garage[r.car];
            if(Math.abs(dx*cos(r.a)+dz*sin(r.a))<m[1]/2000+.12&&
              Math.abs(dz*cos(r.a)-dx*sin(r.a))<m[2]/2000+.12)return;
          }
        }
        return q;
      });
      if(!people.every(Boolean))continue;
      s.people=people;
      s.cars.forEach(c=>c.parked=true);
      return true;
    }
    return false;
  }
  function walk(q,to,dt){
    if(q.hit||q.bump)return false;
    const d=near(q,to);
    if(d<.065){q.speed=0;return true}
    const a=atan2(to.z-q.z,to.x-q.x),l=min(d,dt*1.56);
    q.a=a;q.speed=l/dt;
    q.x+=l*cos(a);q.z+=l*sin(a);return false;
  }
  const within=s=>!p.inside&&s.cars.some(c=>near(c,p)<19);
  function text(s,t){if(within(s))say(t,2600)}
  function prompt(){
    const s=scene;
    return s&&p.car<0&&!p.ride&&!p.inside&&!p.hit&&s.phase==='talk'&&s.t<8&&!s.peace&&
      s.people.some(q=>near(p,q)<6)?['mediate',s.heated?'Разнять':'Вмешаться']:null;
  }
  function mediate(){
    if(!prompt())return;
    scene.peace=true;scene.t=8.01;
    text(scene,'Вы · Давайте спокойно. Я видел, как всё было.');
  }
  function demo(){
    end();
    for(const c of [...motion.traffic()])if(!c.police&&near(c,{x:50,z:24})<28)motion.remove(c);
    pending=true;world.orderCar(0);world.orderCar(3);
  }
  function stage(){
    if(!world.ready(51,24)||!world.orderCar(0)||!world.orderCar(3))return;
    pending=false;
    const points=[[36,24.3],[47,24.1],[51,23.9],[55,23.65],[59,23.1],...world.atlas.routes[30].slice(16)];
    const lead=motion.spawn(8100,52.3,23.82,-.052,0,0);
    const tail=motion.spawn(8101,42.1,24.35,-.052,3,7.2);
    lead.paint=2;tail.paint=4;
    for(const [i,c] of [lead,tail].entries()){
      c.look=c.paint;c.lane={points,speed:i?5:5.6};c.waypoint=i?1:3;
    }
    lead.wait=2.2;tail.distracted=1.12;
    text({cars:[lead]},'Смотри, он же не тормозит!');
  }
  function step(dt){
    if(pending)stage();
    const s=scene;if(!s||dt<=0)return;
    s.age+=dt;s.t+=dt;
    if(s.age>32||!s.cars.every(c=>motion.traffic().includes(c))||s.people.some(q=>q.hit)||s.cars.some(c=>near(c,p)>68))return end();
    if(s.phase==='brake'){
      if(s.t<.52||s.cars.some(c=>Math.abs(c.speed)>.16))return;
      if(!leave(s)){text(s,'«Давай к обочине. Тут всю улицу перекроем!»');return end()}
      s.phase='out';s.t=0;
    }
    const [a,b]=s.people;
    if(s.phase==='out'||s.phase==='return'){
      const back=s.phase==='return',key=back?'door':'spot';
      const reached=walk(a,a[key],dt),other=s.t>.31&&walk(b,b[key],dt);
      if(!reached||!other)return;
      if(back)return end();
      s.phase='talk';s.t=0;
      a.a=atan2(b.z-a.z,b.x-a.x);b.a=a.a+Math.PI;
    }
    const t=s.t;
    const line=t<2.65?0:t<5.35?1:t<8?2:t<10.7?3:4;
    if(line!==s.line){
      s.line=line;
      const words=[
        s.rear?'Ты куда смотрел? У меня багажник теперь в салоне!':'Куда режешь поворот? Тут и так двоим тесно!',
        s.rear?'А ты чего встал? Хоть бы аварийкой мигнул!':'Я уже на обочине! Ты моё зеркало видел?',
        s.heated?'Руки убери! Ты ещё и толкаться будешь?':'Смотри, вся краска на твоём бампере.',
        s.peace?'':'Всё, остынь. Давай посмотрим, что помяли.',
        s.peace?'Спасибо. Вечером к мастеру, ремонт за мой счёт.':s.heated?'Прости, погорячился. Поехали к мастеру, я плачу.':'Договорились. Обменялись номерами, вечером к мастеру.'
      ];
      const speaker=s.cars[line===4?1:line%2];
      const names=['Семёрка','Хэтчбек','Приора','Нива'];
      if(words[line])text(s,(names[speaker.car]||'Водитель')+' · '+words[line]);
    }
    const shove=!s.peace&&s.heated&&t>5.32&&t<6.6?sin((t-5.32)*Math.PI/1.28)**2:0;
    for(const [i,q] of s.people.entries()){
      const l=i?-.13*shove:.54*shove;
      q.x=q.spot.x+l*cos(q.a);q.z=q.spot.z+l*sin(q.a);
      q.argument={beat:t,active:(line===4?1:line%2)===i,shove:i?-shove:shove,settled:t>=8};
    }
    if(t>13.7){
      for(const q of s.people)delete q.argument;
      s.phase='return';s.t=0;
    }
  }
  return {contact,step,actors:()=>scene?.people||[],demo,prompt,mediate,end};
};
