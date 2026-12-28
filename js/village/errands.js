// Shared deterministic simulation, in the surveyed family parcel's frame.
// Rendering is optional: the room server and solo player run the same steps.
globalThis.KubachiErrands=(()=>{
  const {abs,sin,cos,atan2,hypot,PI,min,max,exp}=Math;
  const clamp=(x,l=0,h=1)=>max(l,min(x,h)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const items=[
    {key:'sofa',title:'Диван не пройдёт',caller:'Дядя Гасан',place:'Семейный дом',minutes:1,reward:280,
      intro:'Вай, хорошо, что вы тут! Диван до двери донести. Лестницу мерил? Я диван мерил. Зачем мне лестница?',
      roles:['Левый край','Правый край','На подхвате','Страховка']},
    {key:'cake',title:'С горкой',caller:'Тётя Саида',place:'Нижний двор',minutes:1,reward:225,
      intro:'Четыре этажа, сверху клубника. Довези до стола в саду. Тормоза? У тележки? У тебя же ноги есть!',
      roles:['За ручки','Кондитер','Старший по крему','Дегустатор']},
    {key:'herd',title:'Четыре хвоста',caller:'Зайнаб',place:'Огород',minutes:2,reward:240,
      intro:'У меня в саду четыре овечки. А я, между прочим, яблони сажала! Загони их к кормушке, пока есть что спасать.',
      roles:['Вожатый','Загонщик','Левый фланг','Правый фланг']}
  ];
  const X=-386,Y=31.65,Z=58.7,A=.246,C=cos(A),S=sin(A);
  const world=(x,z,a=0)=>[X+C*x-S*z,Z+S*x+C*z,a+A];
  const loc=p=>!p||p.away||p.inside||p.ride||p.car>=0||!Number.isFinite(p.x+p.z)?null:
    [(p.x-X)*C+(p.z-Z)*S,(p.z-Z)*C-(p.x-X)*S];
  const d=(q,x,z)=>q?hypot(q[0]-x,q[1]-z):Infinity;
  const near=(q,pt,r)=>d(q,...pt)<r;
  const pen=[18.91,2.15],sheepNames=['Ириска','Гроза','Фунтик','Шеф'];
  const role=(g,i)=>items.find(o=>o.key===g.key).roles[i]||'На подхвате';
  const spawns={
    sofa:[[-7.27,9.23,-1.03],[-4.17,9.23,-1.86],[-6.81,10.88,-1.23],[-4.52,10.87,-1.87]],
    cake:[[3.25,7.55,-.21],[5.31,6.81,2.56],[5.16,7.94,-2.6],[6.2,7.42,3]],
    herd:[[19.08,5.26,-1.512],[19.73,3.43,-2.17],[20.01,2.19,2.9],[18.46,1.67,1.4]]
  };
  function start(g,now){
    g.phase=0;g.falls=0;g.brace=0;g.grips=[-1,-1];g.vx=g.vz=g.a=0;g.since=now;
    if(g.key==='sofa'){g.x=-5.72;g.z=9.23}
    if(g.key==='cake'){g.x=4.12;g.z=7.55;g.lean=g.sway=g.turn=0;g.tiers=4;g.next=0}
    if(g.key==='herd'){
      const starts=[[17.35,-.53],[21.21,.89],[17.39,4.06],[20.95,4.44]];
      g.sheep=starts.map(([x,z],j)=>({x:x+.22*cos(g.seed+j),z:z+.22*sin(g.seed+j),
        a:j*1.92,vx:0,vz:0,follow:-1,until:0,home:false}));
      g.calls=[];g.saves=0;
    }
  }
  const say=(g,now,text)=>{g.words=text;g.spoken=now};
  function phase(g,n,now,text){
    g.phase=n;g.since=now;g.grips=[-1,-1];g.vx=g.vz=0;
    if(text)say(g,now,text);
  }
  const position=(g,n)=>{
    const l=g.key==='cake'?-.87:n?1.55:-1.55;
    return [g.x+l*cos(g.a),g.z+l*sin(g.a)];
  };
  function closest(g,q){
    if(!q)return -1;
    let k=-1,r=g.key==='sofa'&&g.phase===2?.75:1.12;
    for(let n=0;n<(g.key==='cake'?1:2);n++){
      const l=d(q,...position(g,n));
      if(g.grips[n]<0&&l<r){r=l;k=n}
    }
    return k;
  }
  const ready=(g,now)=>now-(g.dropped??-10000)>720;
  function drop(g,now,text){
    g.falls++;g.dropped=now;g.grips=[-1,-1];g.vx=g.vz=0;g.brace=0;
    say(g,now,text);
  }
  function handles(g,points,i,action,now){
    if(g.grips.every(k=>k<0))g.grasp=now;
    g.grips.forEach((k,n)=>{if(k>=0&&!points[k])g.grips[n]=-1});
    const q=points[i],owned=g.grips.indexOf(i);
    if(i>=0&&q&&ready(g,now)){
      if(action==='grab'&&owned<0){
        const n=closest(g,q);
        if(n>=0){
          g.grips[n]=i;
          if(g.key==='sofa'&&g.grips.every(k=>k>=0))say(g,now,'Гасан · Обе ручки у вас. Теперь только в одну сторону, пожалуйста.');
        }
      }
      if(action==='put'&&owned>=0){
        g.grips=[-1,-1];g.dropped=now;g.vx=g.vz=0;
        say(g,now,g.key==='cake'?'Саида · Поправь розочки, пока стоим.':'Гасан · Осторожно, полированный!');
      }
      if(action==='hold'&&owned<0&&now>=g.brace&&d(q,g.x,g.z)<2.8){
        g.brace=now+3600;
        say(g,now,g.key==='cake'?'Саида · Так и держи! Крем ещё мягкий.':'Гасан · Вот это я понимаю, взялись как родные.');
      }
    }
    if(!g.grips.some(k=>k>=0))return false;
    // A volunteer holds the unclaimed end until a friend takes it.
    // The first player can start walking immediately, even after a disconnect.
    return true;
  }
  // Force from each player's position is applied at their *own* end.
  // No client submits an object position or a success flag.
  function carry(g,points,dt,now){
    const cake=g.key==='cake',stair=g.phase===2&&!cake;
    let fx=0,fz=0,torque=0,weight=0;
    for(let n=0;n<g.grips.length;n++){
      const q=points[g.grips[n]];
      if(!q)continue;
      const [x,z]=position(g,n),dx=q[0]-x,dz=q[1]-z;
      if(hypot(dx,dz)>(g.brace>now?2.55:1.71)){
        drop(g,now,cake?'Саида · Тележка за тобой бегать не умеет! Вернись к ручке.':
          'Гасан · Вай, один конец уже дома, другой ещё у ворот! Поднимай снова.');
        return;
      }
      fx+=dx;fz+=dz;weight++;
      torque+=(n?1:-1)*(dz*cos(g.a)-dx*sin(g.a));
    }
    if(!weight||dt<=0)return;
    const b=g.brace>now,oldX=g.vx,oldZ=g.vz;
    const k=cake?23:34,f=cake?7.2:9;
    g.vx+=dt*(k*fx/weight-f*g.vx);
    g.vz+=dt*(k*fz/weight-f*g.vz);
    const speed=hypot(g.vx,g.vz),cap=cake?2.45:2.14;
    if(speed>cap){g.vx*=cap/speed;g.vz*=cap/speed}
    let x=g.x+g.vx*dt,z=g.z+g.vz*dt;
    if(cake){
      // The wheel axle trails the cart. The top tiers sway like an
      // inverted pendulum; swerve or brake hard and someone must catch it.
      const heading=smooth((x-10.76)/2.35)*(-1.26)+smooth((z-4.2)/2)*.19*smooth((x-10.76)/2.35);
      g.a+=(heading-g.a)*dt*3;
      const lateral=((g.vz-oldZ)*cos(g.a)-(g.vx-oldX)*sin(g.a))/dt;
      const brake=(oldX-g.vx)/dt;
      g.sway+=dt*(-.47*lateral-.18*brake-17*g.lean-(b?11:3.1)*g.sway);
      g.lean+=g.sway*dt;
      if(b)g.lean*=exp(-4*dt);
      if((x<11.28&&(z<7.26||z>8.24))||x<3.53||x>14.56||z<3.65||x<12.7&&z<6.25||hypot(x-12.08,z-4.82)<.62){
        if(speed>1.45&&!b&&now-g.next>920){g.lean+=.21*(g.vz>0?-1:1);g.next=now}
        if(now-(g.spoken||0)>1700)say(g,now,'Саида · Сначала вдоль грядок до яблони, потом к столу.');
        g.vx=g.vz=0;x=g.x;z=g.z;
      }
      if(abs(g.lean)>.34&&!b&&now-g.since>900){
        g.lean=g.sway=0;g.tiers=max(1,g.tiers-1);
        drop(g,now,g.tiers>1?'Саида · Ой! Минус этаж. Скажем, так в Москве делают.':'Саида · Одна лепёшка осталась. Давай хоть её довезём.');
        return;
      }
    }else{
      const base=stair?-PI/2:0,cap=stair?.16:.47;
      g.a+=dt*((weight===2&&!b?torque*1.35:0)+(base-g.a)*3.1);
      g.a=clamp(g.a,base-cap,base+cap);
      // The street wall, orchard drop and porch railings are impassable.
      const blocked=stair?abs(x+4.25)>.31||z>6.99||z<2.46:
        x< -6.71||x> -2.47||z>10.98||z<5.37||hypot(x+6.85,z-6.91)<1.38;
      if(blocked){
        // A glancing brush against a rail is harmless; only a sideways
        // impact counts. Give both arms time to settle after re-gripping.
        if((stair?abs(g.vx):speed)>1.46&&!b&&now-g.grasp>850){
          drop(g,now,stair?'Гасан · Об перила! Вровень встаньте и снова поднимайте.':'Гасан · Столб не отойдёт, я уже попросил. Обойдите правее.');return
        }
        if(stair)x=clamp(x,-4.55,-3.95),z=clamp(z,2.47,6.98);
        else return;
      }
    }
    g.x=x;g.z=z;
  }
  const stageReady=g=>hypot(g.x+4.25,g.z-6.28)<.93;
  const atTable=g=>hypot(g.x-13.95,g.z-4.02)<.82;
  function sofa(g,points,i,action,now,dt){
    const q=points[i],nearby=d(q,g.x,g.z)<2.85;
    if(g.phase===0||g.phase===2){
      const docked=()=>g.phase===0?stageReady(g):g.z<3.14;
      if(!docked()&&handles(g,points,i,action,now))carry(g,points,dt,now);
      if(docked()&&g.grips.some(n=>n>=0)){
        g.grips=[-1,-1];g.vx=g.vz=0;g.dropped=now;
      }
      if(g.phase===0&&stageReady(g)&&nearby&&['edge','rope'].includes(action)){
        g.from=[g.x,g.z,g.a];g.route=action;
        phase(g,1,now,action==='rope'?'Гасан · Обвяжите снизу. По очереди тянем, я держу узел!':
          'Гасан · Вай, а если боком? Беритесь за концы и несите прямо вверх.');
      }
      if(g.phase===2&&g.z<3.14&&nearby&&action==='deliver'){
        g.from=[g.x,g.z,g.a];phase(g,4,now,'Гасан · Подними на ладонь. Ещё чуть-чуть. Дверь я открою!');
      }
    }else if(g.phase===1){
      const t=smooth((now-g.since)/1470),rope=g.route==='rope';
      g.x=g.from[0]*(1-t)+(rope?-2.17:-4.25)*t;
      g.z=g.from[1]*(1-t)+(rope?3.73:6.27)*t;g.a=g.from[2]*(1-t)+(rope?0:-PI/2)*t;
      if(t===1){g.pull=0;g.next=now;phase(g,rope?3:2,now)}
    }else if(g.phase===3){
      if(action==='pull'&&d(q,-2.17,4.2)<2.84&&now>=g.next){
        g.next=now+640;
        const alternate=g.last!=null&&g.last!==i;
        g.pull=clamp(g.pull+(alternate?.35:.22));g.last=i;
        if(g.pull>=1){g.from=[g.x,g.z,g.a];phase(g,4,now,'Гасан · Стоп! Теперь через перила, медленно…')}
        else say(g,now,alternate?'Гасан · Вот! Вместе-то легче.':'Гасан · Держу, перехвати ещё раз!');
      }
    }else if(g.phase===4&&now-g.since>2280){
      const rope=g.route==='rope';
      g.end={title:rope?'Летающий диван':'Вошёл с разворота',
        text:(rope?'Гасан · Завтра холодильник. Оставь верёвку!':'Гасан · Я знал, что пройдёт! Хорошо, что мы ножки сняли.')+
          (g.falls?' Под подушкой нашли старую мелочь.':' Даже обивку не задели.'),
        reward:max(180,280-20*g.falls)};
    }
  }
  function cake(g,points,i,action,now,dt){
    const q=points[i];
    if(g.phase===0||g.phase===2){
      if(!(g.phase===2&&atTable(g))&&handles(g,points,i,action,now))carry(g,points,dt,now);
      if(g.phase===2&&atTable(g)){g.grips=[-1,-1];g.vx=g.vz=0}
      if(g.phase===0&&g.x>=10.14){
        g.lean=g.sway=0;
        phase(g,1,now,g.tiers>1?'Саида · Мальчишки просят один этаж. Отдадим или оставим всё имениннику?':
          'Саида · Один ярус! На таком даже свечки придётся ставить по очереди.');
      }
      if(g.phase===2&&atTable(g)&&action==='serve'&&d(q,g.x,g.z)<2.17){
        phase(g,3,now,'Саида · Чай закипел. Режем?');
      }
    }else if(g.phase===1){
      if(d(q,g.x,g.z)<2.7&&['share','keep'].includes(action)){
        g.share=action==='share'&&g.tiers>1;
        if(g.share){g.tiers--;g.brace=now+8500}
        phase(g,2,now,g.share?'Саида · Вай, гляди, как обрадовались! Теперь сами помогут, восемь секунд страховки.':
          'Саида · Дальше крутой поворот! Не дёргай ручку, обойди яблоню справа.');
      }
    }else if(g.phase===3&&now-g.since>1900){
      g.end={title:g.tiers===4?'Праздник на высоте':g.share?'Кусочек счастья':'Торт пониже',
        text:(g.share?'Детвора принесла пиалы и уселась первой. ':g.falls?'Саида объявила, что сегодня модный плоский торт. ':'Саида достала стремянку, чтобы разрезать торт. ')+
          'Ярусов на столе — '+g.tiers+' из 4.',
        reward:max(125,225-25*g.falls-(g.share?5:0))};
    }
  }
  const trunks=[[16.52,-1.306],[19.71,-3.81],[20.022,.12],[22.14,4.23],[17.02,4.69],
    [18.66,4.17],[17.79,1.04],[14.774,7.11]];
  const stalls=[[18.45,1.59],[19.37,1.62],[18.45,2.68],[19.37,2.69]];
  const free=g=>g.sheep.filter(o=>!o.home);
  function nearest(g,q){
    return free(g).sort((a,b)=>d(q,a.x,a.z)-d(q,b.x,b.z))[0];
  }
  function herd(g,points,i,action,now,dt){
    if(!g.phase){
      const q=points[i],h=nearest(g,q);
      if(q&&h&&d(q,h.x,h.z)<3.31&&(g.calls[i]||0)<=now){
        if(action==='lure'){
          g.calls[i]=now+1370;h.follow=i;h.until=now+12500;g.saves++;
          say(g,now,sheepNames[g.sheep.indexOf(h)]+' идёт за хлебом. Иди к кормушке, далеко не убегай.');
        }else if(action==='whistle'){
          g.calls[i]=now+915;
          for(const o of free(g)){
            const r=d(q,o.x,o.z);
            if(r>3.31)continue;
            o.follow=-1;o.vx=3.67*(o.x-q[0])/max(.1,r);o.vz=3.67*(o.z-q[1])/max(.1,r);
          }
          say(g,now,'Зайнаб · Свист есть, теперь бы их всех в одну сторону!');
        }
      }
      for(const [j,o] of g.sheep.entries()){
        const tgt=stalls[j],leader=points[o.follow],r=d(leader,o.x,o.z);
        const toPen=d(pen,o.x,o.z);
        if(!o.home&&toPen<1.21){
          o.home=true;o.follow=-1;
          say(g,now,sheepNames[j]+' у кормушки. '+(free(g).length?'Осталось '+free(g).length+'.':'Все на месте!'));
        }
        if(r>6.8||o.until<now)o.follow=-1;
        const t=(now-g.started)/1000;
        let x=.194*cos(t*.64+j*3+g.seed),z=.153*sin(t*.97-j);
        if(o.home){
          x=(tgt[0]-o.x)*3;z=(tgt[1]-o.z)*3;
        }else{
          if(o.follow>=0){
            const v=clamp((r-.61)*2.23,0,2.86)/max(.01,r);
            x=(leader[0]-o.x)*v;z=(leader[1]-o.z)*v;
          }else{
            for(const b of points){
              const distance=d(b,o.x,o.z);
              if(distance<1.64){
                const push=(1.64-distance)*1.47/max(.14,distance);
                x+=push*(o.x-b[0]);z+=push*(o.z-b[1]);
              }
            }
            // A helper flanks the last stray so it cannot camp against
            // a boundary forever in a one-player session.
            if(points.filter(Boolean).length===1&&free(g).length===1){
              x+=.2*(pen[0]-o.x);z+=.2*(pen[1]-o.z);
            }
          }
          for(const b of g.sheep)if(b!==o&&!b.home){
            const w=hypot(b.x-o.x,b.z-o.z);
            if(w<.78){const v=2.6*(.78-w)/max(.01,w);x+=(o.x-b.x)*v;z+=(o.z-b.z)*v}
          }
        }
        const k=1-exp(-dt*(o.home?4:2.61));
        o.vx+=(x-o.vx)*k;o.vz+=(z-o.vz)*k;
        o.x=clamp(o.x+o.vx*dt,16.12,22.53);o.z=clamp(o.z+o.vz*dt,-2.22,6.47);
        for(const [u,v] of trunks){
          const r=hypot(o.x-u,o.z-v);
          if(r<.62){const a=atan2(o.z-v,o.x-u)+(o.follow>=0?.1:0);o.x=u+.625*cos(a);o.z=v+.625*sin(a)}
        }
        if(hypot(o.vx,o.vz)>.14)o.a=atan2(o.vz,o.vx);
      }
      if(!free(g).length)phase(g,1,now,'Зайнаб · Эй, теперь решайте, кому звонить. Хозяин-то знает, где они?');
    }else if(i>=0&&near(points[i],pen,2.87)&&['call','photo'].includes(action)){
      const family=action==='call';
      g.end={title:family?'Четыре из четырёх':'Овечья знаменитость',
        text:family?'Сосед пересчитал стадо. «Вай, я их с утра по всему селу ищу, а они у вас на обеде!»':
          'На фото с табличкой «Чьи?» ответили трое хозяев. За украшение сада Зайнаб взяла шерстью.',
        reward:family?240:220};
    }
  }
  function step(g,{players,now,i=-1,action='',dt=0}){
    if(g.end)return;
    const points=g.members.map((_,j)=>loc(players[j]));
    if(!Number.isInteger(i)||!points[i])i=-1;
    const count=max(1,Math.ceil(clamp(dt,0,.55)/.036));
    const simulate=g.key==='sofa'?sofa:g.key==='cake'?cake:herd;
    for(let t=0;t<count&&!g.end;t++){
      const tick=now-(count-t-1)*clamp(dt,0,.55)*1000/count;
      simulate(g,points,t===0?i:-1,t===0&&i>=0?action:'',tick,clamp(dt,0,.55)/count);
    }
  }
  function view(g,i,players=[],now=g.started){
    const q=loc(players[i]),slot=clamp(i,0,3);
    const spawn=world(...spawns[g.key][slot]);
    const show=(title,detail,spot,actions=[],step=1,r=1.1)=>{
      const [x,z]=world(...spot);
      return {title,detail,x,z,r,step:step+' / 3',actions,role:role(g,slot),spawn,
        line:g.words&&now-g.spoken<3750?g.words:''};
    };
    if(g.key==='herd'){
      const n=free(g).length;
      if(!n)return show('У кормушки','Реши, как разыскать хозяина стада.',pen,
        near(q,pen,2.87)?[['call','Соседу'],['photo','Фото в чат']]:[],3,2.87);
      const mine=free(g).find(o=>o.follow===i&&now<=o.until);
      const h=nearest(g,q)||g.sheep[slot],nearby=d(q,h.x,h.z)<3.31;
      const actions=nearby&&(g.calls[i]||0)<=now?[['lure',mine?'Ещё хлеба':'Дать хлеб'],['whistle','Свистнуть']]:[];
      return show('В загоне '+(4-n)+' / 4',mine?'Веди к кормушке. Держись в шести метрах, пока есть хлеб.':
        'Подойди к овечке. Хлеб приманит её, свист погонит прочь от тебя.',mine?pen:[h.x,h.z],actions,mine||n<4?2:1,mine?1.21:3.31);
    }
    const cake=g.key==='cake',handle=g.grips.indexOf(i),nearestEnd=closest(g,q);
    const lifting=g.grips.some(k=>k>=0),actions=[],spot=[g.x,g.z];
    if(cake&&g.phase===1)return show(g.tiers>1?'Кому верхушку?':'Последний ярус',g.tiers>1?
      'Отдай ярус детям за восемь секунд страховки или вези всё.':'Остался один ярус. Перед поворотом оставь тележку на ровном месте и отдышись.',spot,
      near(q,spot,2.7)?[...(g.tiers>1?[['share','Поделиться']]:[]),['keep','Везти дальше']]:[],2,2.7);
    if(cake&&g.phase===3)return show('Чай подан','Пора за стол.',[14.5,3.9],[],3);
    if(!cake){
      if(g.phase===1)return show('Подготовка','Подожди, пока Гасан закрепит груз.',spot,[],2);
      if(g.phase===3)return show('На тросе · '+Math.round(100*g.pull)+'%','Тяните по очереди у перил. Смена рук даёт прибавку.',[-2.17,4.2],
        d(q,-2.17,4.2)<2.84&&now>=g.next?[['pull','Потянуть']]:[],3,2.84);
      if(g.phase===4)return show('В дверях','Тихо! Косяк новый.',[-4.25,1.4],[],3);
      if(g.phase===0&&stageReady(g))return show('Как заносим?','Поднимем на тросе через перила или понесём боком по ступенькам?',spot,
        near(q,spot,2.85)?[['edge','По ступеням'],['rope','На тросе']]:[],2,2.85);
      if(g.phase===2&&g.z<3.14)return show('Заноси!','Поддержи диван у самой двери.',spot,
        near(q,spot,2.85)?[['deliver','На порог']]:[],3,2.85);
    }else if(g.phase===2&&atTable(g))return show('К столу!','Принимай торт, пока не опал крем.',spot,
      near(q,spot,2.17)?[['serve','Подать торт']]:[],3,2.17);
    if(handle<0){
      if(nearestEnd>=0&&ready(g,now))actions.push(['grab',cake?'Взять ручку':'Поднять']);
      if(lifting&&near(q,spot,2.8)&&now>=g.brace)actions.push(['hold','Страховать']);
      const k=nearestEnd>=0?nearestEnd:cake?0:g.grips[slot%2]<0?slot%2:1-slot%2;
      if(!lifting||!cake&&g.grips.includes(-1))return show(cake?'Тележка':'Подними диван',
        cake?'Встань сзади и возьмись за ручку. На поворотах торт качается.':
        'Встань у свободного подлокотника. Если никого нет, Гасан поможет.',position(g,k),actions,g.phase===2?3:1,!cake&&g.phase===2?.75:1.12);
      return show(cake?'Держи ярусы':'Страхуй края','Иди рядом. Страховка на четыре секунды смягчит удар.',spot,actions,g.phase===2?3:2,2.8);
    }
    actions.push(['put',cake?'Остановить':'Опустить']);
    if(cake)return show('Торт · '+g.tiers+' / 4',g.phase===2?'Обойди яблоню справа и плавно поверни к столу.':
       'Толкай по тропе вдоль грядок. Без рывков, иначе потеряешь верхушку.',g.phase===2?(g.x<12.7?[13.61,7.37]:[13.95,4.02]):[10.4,7.55],actions,g.phase===2?3:1);
    const stair=g.phase===2;
    const goal=stair?[-4.25,2.91]:[-4.25,6.28];
    const off=handle?1.55:-1.55;
    return show(stair?'На крыльцо':'К лестнице',stair?'Иди прямо между перилами. Не отпускай свой конец до порога.':
      'Шагай к метке. Диван должен встать поперёк перед лестницей.',[goal[0]+off*cos(g.a),goal[1]+off*sin(g.a)],actions,stair?3:1,.62);
  }
  function scene(ctx){return buildScene(ctx)}
  return {items,start,step,view,scene};
  function buildScene({T,world:map,p,cam}){
    const root=new T.Group(),v=(...args)=>new T.Vector3(...args);
    root.name='На пять минут';root.position.set(X,Y,Z);root.rotation.y=-A;map.scene.add(root);
    const surfaces=new Set(),geometries=new Set();
    const geo=g=>(geometries.add(g),g),mat=m=>(surfaces.add(m),m);
    const cube=geo(new T.BoxGeometry()),orb=geo(new T.SphereGeometry(1,14,10)),tube=geo(new T.CylinderGeometry(1,1,1,32));
    const finish=mat(new T.MeshLambertMaterial()),cloth=mat(new T.MeshLambertMaterial());
    // Thread-sized highlights stay attached to the moving sofa, with a
    // distance fade so the upholstery won't shimmer on a small screen.
    cloth.customProgramCacheKey=()=>'errands-cloth';
    cloth.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 woven;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nwoven = (instanceMatrix * vec4(position,1.)).xyz;');
      s.fragmentShader='varying vec3 woven;\n'+s.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb *= 1.0 + 0.05 * sin(145.*woven.y+6.*woven.z)*sin(166.*woven.x);');
    };
    const batches=new Map();
    function group(parent=root,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
    function add(o,g,x,y,z,w,h,l,t,rx=0,ry=0,rz=0,m=finish){
      let bank=batches.get(o);
      if(!bank)batches.set(o,bank=[]);
      let a=bank.find(entry=>entry.g===g&&entry.m===m);
      if(!a){a={g,m,parts:[]};bank.push(a)}
      const q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
      a.parts.push([new T.Matrix4().compose(v(x,y,z),q,v(w,h,l)),new T.Color(t)]);
    }
    function bake(){
      for(const [o,bank] of batches)for(const {g,m,parts} of bank){
        const mesh=new T.InstancedMesh(g,m,parts.length);
        parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
        mesh.castShadow=mesh.receiveShadow=true;
        o.add(mesh);
      }
      batches.clear();
    }
    const box=(o,...args)=>add(o,cube,...args),egg=(o,...args)=>add(o,orb,...args);
    const round=(o,x,y,z,r,h,c,rx=0,rz=0)=>add(o,tube,x,y,z,r,h,r,c,rx,0,rz);
    const shade=geo(new T.PlaneGeometry()),rgba=new Uint8Array(4096);
    for(let i=0;i<1024;i++){
      const u=(i%32-15.5)/15.5,w=(Math.floor(i/32)-15.5)/15.5;
      rgba.set([26,15,7,Math.round(174*clamp(1-u*u-w*w)**1.56)],4*i);
    }
    const tex=new T.DataTexture(rgba,32,32,T.RGBAFormat);
    tex.needsUpdate=true;tex.magFilter=tex.minFilter=T.LinearFilter;
    const shadow=mat(new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
    function contact(w,l){
      const o=new T.Mesh(shade,shadow);o.rotation.order='YXZ';o.rotation.x=-PI/2;o.scale.set(w,l,1);root.add(o);return o;
    }
    const ground=(x,z)=>{
      const [u,w]=world(x,z),y=map.ground(u,w);
      return Number.isFinite(y)?y-Y:x<0?-1.53:-5.2;
    };
    const brass=0xd8a856,wood=0x623922,walnut=0x391f19,ivory=0xffefce;
    function settee(o){
      const red=0x893448,rose=0xb14b56;
      box(o,0,.206,0,2.26,.132,.88,wood);
      box(o,0,.309,0,2.184,.169,.85,red);
      box(o,0,.242,.447,2.242,.018,.013,brass);
      box(o,0,.55,-.346,2.174,.637,.177,red,-.149);
      for(const s of [-1,1]){
        for(const d of [-1,1]){
          const x=s*1.016,z=d*.366;
          round(o,x,.089,z,.072,.171,walnut);round(o,x,.124,z,.073,.032,brass);
          egg(o,x,.093,z,.084,.051,.084,wood);
        }
        box(o,s*1.028,.476,0,.176,.369,.82,red);
        add(o,orb,s*1.032,.643,0,.133,.095,.476,rose,0,0,0,cloth);
        egg(o,s*1.032,.631,.424,.106,.082,.028,brass);
        egg(o,s*1.032,.631,.447,.085,.061,.016,red);
        for(const z of [-.221,.221])box(o,s*1.159,.471,z,.153,.043,.045,wood);
        round(o,s*1.222,.471,0,.031,.492,brass,PI/2);
      }
      for(let i=-1;i<=1;i++){
        const x=i*.622;
        add(o,cube,x,.414,.092,.593,.134,.662,rose,0,0,0,cloth);
        add(o,orb,x,.451,.093,.32,.068,.356,rose,0,0,0,cloth);
        box(o,x,.465,.426,.584,.009,.012,brass);
        add(o,cube,x,.693,-.246,.604,.453,.157,rose,-.137,0,0,cloth);
        add(o,orb,x,.698,-.212,.329,.247,.105,rose,-.137,0,0,cloth);
        for(const d of [-1,1])for(const j of [-1,1])
          egg(o,x+.131*d,.699+.086*j,-.123-.015*j,.016,.016,.012,brass);
        for(let j=-4;j<=4;j++)box(o,x+.061*j,.313,.431,.027,.027,.012,j%2?brass:ivory,0,0,.785);
      }
      // A narrow woven throw over one end, banded with stepped diamonds.
      for(const [y,z,w,d] of [[.526,.103,.014,.617],[.366,.459,.325,.018]]){
        box(o,.555,y,z,.389,w,d,0x213f44);
        for(const s of [-1,1])box(o,.555+s*.162,y+.005,z+.006,.017,w,d,brass);
      }
      for(let i=-1;i<=1;i++){
        box(o,.555,.536,.116+i*.183,.106,.011,.106,0xb15a44,0,.785);
        box(o,.555,.544,.116+i*.183,.063,.009,.063,brass,0,.785);
      }
      for(let i=0;i<11;i++)round(o,.391+i*.033,.168,.459,.006,.075,ivory);
      const post=group(root,-6.85,-1.53,6.91);
      round(post,0,.793,0,.104,1.58,wood);round(post,0,.112,0,.218,.226,0x827361);
      round(post,0,1.609,0,.156,.081,brass);
      for(let j=0;j<4;j++)round(post,0,1.367-j*.18,0,.111,.08,j%2?0x992c1c:ivory);
      const rope=group();
      const struts=[];
      for(const side of [-1,1]){
        const cable=group(rope);
        round(cable,0,0,0,.027,1,brass);
        struts.push(cable);
      }
      const pullLine=group(rope);
      round(pullLine,0,0,0,.021,1,0xb38639);
      return {rope,struts,pullLine};
    }
    function bakery(o){
      const layers=group(o,0,.692,0),discs=[];
      box(o,0,.283,0,1.03,.075,.785,wood);
      box(o,0,.663,0,1.04,.061,.805,0x9f6950);
      for(const s of [-1,1]){
        for(const f of [-1,1]){
          round(o,s*.372,.146,f*.339,.146,.083,0x261e1c,PI/2);
          round(o,s*.372,.146,f*.381,.084,.028,0x708385,PI/2);
          round(o,s*.372,.146,f*.395,.031,.029,brass,PI/2);
          round(o,s*.457,.451,f*.335,.022,.37,brass);
        }
        round(o,-.521,.623,s*.265,.023,.641,0x736557,0,.282);
        box(o,0,.698,s*.398,1.044,.018,.032,brass);
        for(let j=-5;j<=5;j++)box(o,.08*j,.629,s*.408,.08,.104,.021,j%2?ivory:0xaa4135);
      }
      round(o,-.608,.935,0,.029,.602,wood,PI/2);
      round(layers,0,.017,0,.365,.033,ivory);
      for(let i=0;i<4;i++){
        const g=group(layers,0,.038+.164*i,0),r=.336-.061*i;
        discs.push(g);round(g,0,.077,0,r,.161,i%2?0xf4c4a5:0xffeabc);
        round(g,0,.04,0,r+.004,.019,0xc5806b);
        for(let j=0;j<19-i*2;j++){
          const a=j*PI*2/(19-i*2),x=r*cos(a),z=r*sin(a);
          egg(g,x,.143,z,.03,.033,.031,0xfff2d5);
          if(j%2===0)egg(g,x,.172,z,.023,.026,.022,0xbb2040);
        }
      }
      for(let i=-1;i<=1;i++){
        egg(discs[3],i*.059,.196,0,.036,.05,.036,0xae1438);
        egg(discs[3],i*.059,.241,0,.037,.014,.033,0x53753c);
      }
      return {discs,layers};
    }
    function flock(){
      const manger=group(root,pen[0],ground(...pen),pen[1]);
      manger.rotation.z=clamp(atan2(ground(pen[0]+.65,pen[1])-ground(pen[0]-.65,pen[1]),1.3),-.47,.47);
      box(manger,0,.176,0,1.65,.209,.27,wood);
      for(const s of [-1,1]){
        box(manger,0,.245,s*.147,1.71,.205,.053,0x9b7448,.24*s);
        box(manger,.68*s,.08,0,.052,.173,.312,walnut);
      }
      for(let i=-1;i<=1;i++){
        egg(manger,i*.53,.341,0,.253,.096,.113,0xb56a2c);
        for(let j=-1;j<=1;j++)egg(manger,i*.53+j*.111,.431-.007*abs(j),0,.019,.009,.074,0xfbd39b,0,.29);
      }
      return Array.from({length:4},(_,j)=>{
        const body=group(),legs=[],head=group(body,.351,.551,0),wool=[ivory,0xddc293,0xb9a88d,0xf1e8d9][j];
        const mask=j%2?0x533c37:0x302729;
        egg(body,0,.494,0,.483,.287,.276,wool);
        for(let i=0;i<27;i++){
          const u=i%9*2*PI/9,x=Math.floor(i/9)-1;
          egg(body,x*.249,.495+.186*cos(u),.183*sin(u),.183,.142,.132,wool);
        }
        egg(head,.13,.035,0,.142,.194,.127,mask,0,0,.547);
        egg(head,.247,-.037,0,.109,.085,.091,mask);
        egg(head,.089,.183,0,.14,.102,.144,wool);
        egg(body,-.426,.414,0,.092,.131,.079,wool);
        round(head,.04,-.031,0,.149,.042,[0x8f2843,0x334f7f,0x3c725c,0xb16328][j],0,-.583);
        round(head,.097,-.149,0,.043,.053,brass);
        for(const s of [-1,1]){
          egg(head,.068,.082,s*.173,.047,.044,.097,mask,s*.36);
          egg(head,.208,.086,.099*s,.024,.022,.018,0x150f0e);
          egg(head,.217,.092,.114*s,.006,.006,.006,ivory);
          for(const side of [-1,1]){
            const l=group(body,s*.245,.349,side*.153);legs.push(l);
            round(l,0,-.136,0,.043,.319,mask);
            egg(l,0,-.315,0,.063,.042,.051,0x211719);
          }
        }
        const heart=group(body,0,1.014,0);
        egg(heart,0,0,0,.126,.058,.059,0xc5792f);
        for(let i=-1;i<=1;i++)egg(heart,.056*i,.052,0,.012,.006,.038,ivory,0,.32);
        return {body,head,legs,heart,shadow:contact(1.6,1.1)};
      });
    }
    let props,kind,motion,held=[];
    const cargo=group(),patch=contact(3.62,1.64);
    function release(){
      for(const actor of held)delete actor.carriedHandle;
      held.length=0;
    }
    // The normal shoulder boom retracts against the low wall and fruit trees.
    // Compose both hands and the destination from above it. Turning the
    // camera still turns the joystick frame exactly like it does in town.
    function overview(g,dt){
      const q=loc(p);
      const sofa=g.key==='sofa',cake=g.key==='cake';
      const point=sofa||cake?[g.x,g.z]:pen;
      if(!q||!cam||!Number.isFinite(cam.yaw)||!near(q,point,sofa?7:8.2)){
        delete p.errandView;return;
      }
      const d0=d(q,...point);
      const t=sofa?.63:cake?.56:.22;
      const [cx,cz]=world(...point);
      // At the fork keep the stairs and the two ends of the sofa in view.
      // Return the camera to the player's own heading when movement resumes.
      const showStairs=sofa&&d0<3.1&&((g.phase===0&&stageReady(g))||g.phase===1);
      const weight=showStairs?1:t*(1-smooth((d0-3.6)/3));
      const yaw=showStairs?A-PI/2:cam.yaw;
      const dx=cos(yaw),dz=sin(yaw);
      const ahead=sofa?.76:cake?.88:.95;
      const x=p.x+(cx-p.x)*weight+ahead*dx,z=p.z+(cz-p.z)*weight+ahead*dz;
      const h=clamp(cam.pitch||0,-.28,.62);
      const y=Y+ground(...q);
      const aim=v(x,y+(sofa?.86:cake?.71:.43),z);
      const arm=showStairs?6.48:(sofa?5.79:cake?4.79:4.39)-h*1.4;
      const eye=v(x-dx*arm,y+(sofa?4.31:cake?4.81:6.77)+h*2.74,z-dz*arm);
      if(!p.errandView)p.errandView={eye,aim,fov:sofa?70:cake?66:76};
      else{
        const k=1-exp(-dt*19);
        p.errandView.eye.lerp(eye,k);p.errandView.aim.lerp(aim,k);
      }
    }
    function tick(g,i,players,now,dt,peers=[]){
      release();
      const bots=[];
      root.visible=!p.inside&&hypot(X-p.x,Z-p.z)<56;
      if(!root.visible){delete p.errandView;return bots}
      overview(g,dt);
      const cake=g.key==='cake',sofa=g.key==='sofa';
      if(!kind){
        kind=g.key;
        props=sofa?settee(cargo):cake?bakery(cargo):flock();
        patch.visible=sofa||cake;
        if(cake)patch.scale.set(1.63,1.42,1);
        bake();
      }
      const alpha=1-exp(-dt*13),time=(now-g.started)*.001;
      const elapsed=(now-g.since)*.001;
      if(!cake&&!sofa){
        props.forEach((s,j)=>{
          const h=g.sheep[j],r=s.body,speed=hypot(h.vx,h.vz);
          const foot=ground(h.x,h.z),f=s.init?alpha:1;
          r.position.lerp(v(h.x,foot+.025*abs(sin(time*9))*min(1,speed),h.z),f);
          const diff=h.a+r.rotation.y;
          r.rotation.y-=atan2(sin(diff),cos(diff))*f;
          s.init=true;s.shadow.position.set(r.position.x,foot+.036,r.position.z);
          s.shadow.rotation.y=r.rotation.y;
          s.head.rotation.z=h.home?-.93+.17*cos(j+time*4):.088*sin(j+time*4);
          s.legs.forEach((leg,n)=>leg.rotation.z=(n===0||n===3?1:-1)*min(.52,.41*speed)*sin(10*time+j));
          s.heart.visible=!h.home&&h.follow>=0;
          s.heart.position.y=1.013+.072*sin(4*time+j);
        });
        return bots;
      }
      const heldNow=g.grips.some(k=>k>=0);
      const lift=heldNow?smooth((now-g.grasp)/315):0;
      let x=g.x,z=g.z,a=g.a,roll=0,y=ground(x,z);
      if(sofa){
        const s=sin(a),c=cos(a);
        const dy=ground(x+c,z+s)-ground(x-c,z-s);
        roll=g.phase===2?clamp(atan2(dy,2),-.52,.52):0;
        const rope=g.route==='rope',transfer=g.phase===1||g.phase===4;
        if(transfer||g.phase===3||g.phase===0||g.phase===2&&z>5.89)y=-1.53;
        if(transfer)y+=.473*sin(PI*smooth(elapsed/1.47));
        y+=lift*.435;
        if(!heldNow&&g.dropped!=null){
          const f=clamp((now-g.dropped)/670);
          y+=.434*(1-clamp(f*2.54)**2)+.088*abs(sin(PI*3.5*f))*(1-f);
        }
        if(rope&&g.phase>=3){
          const pull=g.phase===4?1:g.pull;
          y=-1.53+2.75*pull;
          roll=.066*sin(3*time)*pull;
        }
        if(g.phase===4){
          const f=smooth(elapsed/1.63);
          x=g.from[0]*(1-f)+(rope?-2.47:-4.25)*f;
          z=g.from[1]*(1-f)+(rope?1.15:1.83)*f;
          y=(rope?1.22:-.49)*(1-f)+.64*sin(f*PI)*(rope?.16:.45);
          if(!rope)roll=.44*(1-f);
        }
      }
      const f=motion?alpha:1;
      motion??={x,z,a,y,roll};
      for(const [k,n] of Object.entries({x,z,a,y,roll}))motion[k]+=(n-motion[k])*f;
      const m=motion;
      cargo.position.set(m.x,m.y+.017,m.z);
      cargo.rotation.set(0,-m.a,m.roll,'YXZ');
      patch.position.set(m.x,ground(m.x,m.z)+.048,m.z);patch.rotation.y=-m.a;
      if(sofa){
        props.rope.visible=g.route==='rope'&&g.phase>=1;
        if(props.rope.visible){
          for(const [n,r] of props.struts.entries()){
            const s=n?1:-1;
            const end=v(m.x+.935*s,m.y+.472+s*sin(m.roll),m.z);
            const up=v(-2.264+.892*s,3.019,2.247);
            r.position.lerpVectors(end,up,.5);r.scale.y=end.distanceTo(up);
            r.quaternion.setFromUnitVectors(v(0,1,0),up.sub(end).normalize());
          }
          // Only the last person to pull takes the running end. The hands
          // travel down the same line that runs over the porch beam.
          const worker=g.last===i?p:peers.find(q=>q.pid===g.members[g.last]);
          const q=loc(worker),stroke=(now-g.next+640)/680,line=props.pullLine;
          line.visible=!!q&&g.last!=null&&stroke>=0&&stroke<1&&d(q,-2.17,4.2)<3.2;
          if(line.visible){
            const u=atan2(2.247-q[1],-2.264-q[0]),h=ground(...q);
            const grip=v(q[0]+.36*cos(u),h+1.389-.572*smooth(stroke),q[1]+.36*sin(u));
            const up=v(-2.264,3.019,2.247),dir=up.clone().sub(grip).normalize();
            const tail=grip.clone().addScaledVector(dir,-.319);
            line.position.lerpVectors(tail,up,.5);line.scale.y=tail.distanceTo(up);
            line.quaternion.setFromUnitVectors(v(0,1,0),dir);
            const palm=k=>root.localToWorld(grip.clone().addScaledVector(dir,k));
            held.push(worker);
            worker.carriedHandle={x:worker.x,z:worker.z,y:Y+h,a:u+A,
              handle:palm(-.072),left:palm(.078),bend:.17*stroke,crouch:.139*stroke,
              reach:smooth(stroke/.13)*smooth((1-stroke)/.19)};
          }
        }
      }else{
        props.layers.rotation.z+=(-g.lean*.48-props.layers.rotation.z)*f;
        props.layers.rotation.x+=(g.lean-props.layers.rotation.x)*f;
        props.discs.forEach((disc,n)=>disc.visible=n<g.tiers);
        if(g.phase===3){
          const k=smooth(elapsed/1.58);
          const end=v(14.5,-4.51,2.87).sub(cargo.position).applyQuaternion(cargo.quaternion.clone().invert());
          props.layers.position.lerpVectors(v(0,.692,0),end,k);
          props.layers.position.y+=.258*sin(PI*k);
        }
      }
      if(!heldNow)return bots;
      const c=cos(m.a),s=sin(m.a);
      for(let n=0;n<(sofa?2:1);n++){
        const owner=g.grips[n],side=n?1:-1;
        const d=sofa?1.55:.87;
        const x=m.x+c*d*side,z=m.z+s*d*side;
        const y=ground(x,z),[u,w,a]=world(x,z,m.a+(n?PI:0));
        const target=(dx,dz,h)=>{
          const [x,z]=world(m.x+dx*c-dz*s,m.z+dx*s+dz*c);
          return v(x,Y+m.y+h,z);
        };
        const hand=k=>sofa?target(1.222*side,.187*k,.491+side*sin(m.roll)*1.21):target(-.608,.205*k,.951);
        let who=owner===i?p:peers.find(q=>q.pid===g.members[owner]);
        if(owner<0){
          who={pid:'errand-helper',x:u,z:w,a,inside:0,car:-1,look:2,hero:4,supportY:Y+y,
            speed:min(2.2,hypot(g.vx,g.vz)),footY:Y+y};
          bots.push(who);
        }
        if(!who||who.car>=0||who.inside||who.ride||hypot(who.x-u,who.z-w)>1.14)continue;
        held.push(who);
        who.carriedHandle={x:u,z:w,a,y:Y+y,reach:1,bend:.129+.472*(1-lift),crouch:.036+.189*(1-lift),
          handle:hand(-side),left:hand(side)};
      }
      return bots;
    }
    function dispose(){
      release();delete p.errandView;
      root.removeFromParent();
      root.traverse(m=>{if(m.isInstancedMesh)m.dispose?.()});
      geometries.forEach(g=>g.dispose());surfaces.forEach(s=>s.dispose());tex.dispose();
    }
    return {tick,dispose};
  }
})();
