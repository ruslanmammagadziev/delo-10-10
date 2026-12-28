// The flat school ground is shared by the evening celebration and yard cup.
// Public seat order fixes shirt colours. CPU substitutes run on the room clock.
globalThis.KubachiFestival=(()=>{
  const items=[
    {key:'festival',title:'Огни Кубачи',caller:'Мадина',place:'Праздник у школы',minutes:4,reward:380,
      intro:'Гости на площади, а свет погас. Найдите фонари, повторите движения пальтара и вместе зажгите небо.',
      roles:['Затейник','Музыкант','Мастер света','Распорядитель']},
    {key:'derby',title:'Двор на двор',caller:'Камиль',place:'Поле у школы',minutes:3,reward:320,
      intro:'Футбол два на два. Играем до трёх голов или до свистка. Ворота из сетки, мяч один. У нас ещё два было, но они внизу.',
      roles:['Синие · атака','Янтарные · атака','Синие · защита','Янтарные · защита']}
  ];
  const {min,max,abs,sin,cos,hypot,PI,exp,atan2}=Math;
  const X=-211,Z=-10,L=8.75,W=5.64,mouth=1.84;
  const field=[[-2,-.81,0],[2,.81,PI],[-3.14,-2.16,.41],[5.7,-1.3,PI]];
  const lights=[[2.4,-3.95],[5.74,-1.84],[5.74,1.84],[2.4,3.95]];
  const party=[[-3,0,0],[-2.5,-1.3,.24],[-2.5,1.3,-.24],[-3.4,2.38,-.3]];
  const move=['Хлопок','Поворот','Шаг'],shade=['Мёд','Бирюза','Гранат'];
  const teams=['Синие','Янтарные'];
  const point=u=>u&&!u.away&&!u.inside&&!u.ride&&u.car<0?{x:u.x-X,z:u.z-Z,a:u.a}:null;
  const gap=(u,x,z)=>u?hypot(u.x-x,u.z-z):Infinity;
  const clamp=(v,l,h)=>max(l,min(h,v));
  const blank=()=>({x:0,z:0,vx:0,vz:0,h:0,vy:0,hold:-1,until:0});
  function start(g,now){
    g.since=now;
    if(g.key==='festival'){
      g.week=Math.floor((now+3*86400000)/604800000);
      g.lit=0;g.perfect=0;g.beat=0;g.misses=0;
      g.pattern=Array.from({length:6},(_,j)=>(g.week+(g.seed>>>(3*j))%7+j)%3);
    }else{
      g.ball=blank();g.score=[0,0];g.goal=-1;g.hits=[0,0,0,0];
      g.lane=[0,0];
      g.bots=field.map(([x,z,a])=>({x,z,a,v:0}));
    }
  }
  function partyView(g,i,players,now){
    const u=point(players[i]),near=gap(u,1,0)<5.4;
    if(!g.phase){
      const ids=players.map((x,j)=>point(x)?j:-1).filter(j=>j>=0);
      const unlit=lights.map((_,j)=>j).filter(j=>!(g.lit&1<<j));
      let j=unlit.find(k=>ids[k%ids.length]===i);
      const closest=unlit.sort((a,b)=>gap(u,...lights[a])-gap(u,...lights[b]))[0];
      if(j==null||gap(u,...lights[closest])<1.9)j=closest;
      const [x,z]=lights[j],here=gap(u,x,z)<1.9;
      return [x,z,1.9,'Фонари · '+(4-unlit.length)+' / 4','Зажги четыре фонаря. Друзья могут разойтись по разным углам.',
        g.lit?'Мадина · Вон загорелось! Дядя Мурад, отойдите от рубильника.':'Мадина · Вай, вы что, все самовары разом включили?',here?[['lamp'+j,'Зажечь']]:[]];
    }
    if(g.phase===1){
      const j=g.pattern[g.beat],cue=g.next-now;
      return [1,0,5.4,'Пальтар · '+(g.beat+1)+' / 6',near?'Повторяй за пальтаром. За точный ответ с первой попытки ещё 20 ✦.':'Вернись к сцене и повторяй за пальтаром.',
        cue>0?'Пальтар · А теперь все вместе!':'Пальтар · «'+move[j]+'!» Смотри на огни над сценой.',
        near&&cue<=0?move.map((s,k)=>['beat'+g.beat+k,s]):[]];
    }
    if(g.phase===2)return [1,0,5.4,'Цвет салюта','Выбери цвет первой вспышки. Все увидят ваш общий финал.',
      'Мадина · Давно мы столько соседей с фонариками в одном месте не собирали.',near?shade.map((s,k)=>['show'+k,s]):[]];
    return [1,0,6,'Огни Кубачи','Смотри на небо над горами.','Заиграли огни · '+shade[g.hue]+' · '+g.perfect+' из 6 в такт',[]];
  }
  function footView(g,i,players,now){
    const u=point(players[i]),b=g.ball,n=i&1,side=n?-1:1;
    const goal=n?'синие':'янтарные',name=teams[n];
    if(!g.phase)return [0,0,7,'Первый свисток','Ты за '+(n?'янтарных':'синих')+'. Бей в '+goal+' ворота. До трёх голов или 120 секунд.',
      'Камиль · В этом дворе за каждый пас ещё вчера ставили чайник.',gap(u,0,0)<7?[['start','Начать матч']]:[]];
    const near=gap(u,b.x,b.z)<1.74,ready=now>=g.reset;
    const goals=g.score.join(' : '),rest=Math.ceil(max(0,g.until-now)/1000);
    const mine=b.hold===i,free=b.hold<0;
    const shoot=near&&ready&&(mine||free&&now>=b.until)&&now>=(g.touch?.[i]||0),rival=b.hold>=0&&(b.hold&1)!==n;
    const range=side*b.x>1.55;
    const actions=shoot?range?[['low','Удар влево'],['pass','Пас'],['high','Удар вправо']]:[['pass','Пас']]:
      near&&rival&&ready&&now>b.until&&now>=(g.touch?.[i]||0)?[['take','Отобрать']]:[];
    const title=ready?goals+' · '+rest+' с':g.goal>=0?'Гол! '+teams[g.goal]:'На старт!';
    return [mine?side*L:b.x,mine?0:b.z,1.72,title,
      mine?(range?'Удар в угол или пас напарнику.':'Веди мяч за среднюю линию к чужим воротам. Издалека можно отдать пас.'):rival?'Сократи дистанцию и нажми «Отобрать».':'Подбеги к мячу и веди его за середину поля. В чужой половине открывается удар.',
      !ready&&g.goal>=0?'Камиль · Вот так бы утром в школу бежали! '+goals:mine&&g.lane[n]?'Вратарь помнит прошлый удар. Меняй угол!':name+' бьют в '+goal+' ворота.',actions];
  }
  function view(g,i,players,now){
    const festive=g.key==='festival',it=items[festive?0:1];
    const [x,z,r,title,detail,line,actions]=(festive?partyView:footView)(g,i,players,now);
    const [u,v,a]=(festive?party:field)[i]||[0,0,0];
    return {x:x+X,z:z+Z,r,title,detail,line,actions,spawn:[u+X,v+Z,a],role:it.roles[i],step:festive?(g.phase+1)+' / 4':'2 × 2'};
  }
  function celebrate(g,players,i,action,now){
    if(g.phase===3){
      if(now-g.since>10800){
        const full=g.perfect===6;
        g.end={title:full?'Всё село в такт':'Салют над Кубачи',text:'Зажгли четыре фонаря. Пальтар насчитал '+g.perfect+' точных движений из шести. На следующий праздник уже зовут вас.',
          reward:260+20*g.perfect};
      }
      return;
    }
    if(!action)return;
    const n=Number(action.at(-1));
    if(g.phase===0){
      g.lit|=1<<n;
      if(g.lit===15){g.phase++;g.next=now+800}
    }else if(g.phase===1){
      if(n!==g.pattern[g.beat]){
        g.bad=true;g.misses++;g.next=now+490;return;
      }
      if(!g.bad)g.perfect++;
      g.bad=false;g.beat++;g.next=now+920;
      if(g.beat===6)g.phase++;
    }else{g.hue=n;g.phase++;g.since=now}
  }
  function shoot(g,j,cmd,figures,t){
    const b=g.ball,dir=j%2?-1:1;
    const pass=cmd==='pass',mate=figures[j^2];
    let x=dir*L,z=(cmd==='low'?-1:1)*dir*1.17;
    if(pass){x=mate.x;z=mate.z}
    else {b.anticipated=g.lane[j%2];g.lane[j%2]=Math.sign(z)}
    const d=max(.03,hypot(x-b.x,z-b.z)),speed=pass?min(12,5+d*.65):14.7;
    // A long diagonal shot drifts wide. Close shots can pick either corner.
    const miss=!pass&&d>11?(d-11)*.19*(cmd==='low'?-dir:dir):0;
    b.vx=speed*(x-b.x)/d;b.vz=speed*(z-b.z+miss)/d;
    b.vy=pass?.6:1.75;b.hold=-1;b.until=t+(pass?205:150);
    g.touch??={};g.touch[j]=t+820;
    g.hits[j]++;g.last=j;
  }
  function physics(g,players,dt,now,i,cmd){
    const b=g.ball,f=[],input=field.map((_,j)=>point(players[j]));
    for(let j=0;j<4;j++){
      const u=g.bots[j],dir=j%2?-1:1;
      if(input[j]){
        Object.assign(u,input[j]);u.v=0;f.push(input[j]);continue;
      }
      const mate=input[j^2]||g.bots[j^2],own=gap(u,b.x,b.z);
      const defend=b.hold!==j&&gap(mate,b.x,b.z)<own-.38;
      const carrying=b.hold===j;
      const keeper=j>=2&&!carrying&&(b.hold<0||b.hold%2!==j%2);
      const anticipate=(b.hold<0&&abs(b.vx)>6.5?b.anticipated:g.lane[1-j%2])||((g.seed+j)%3)-1;
      const tx=keeper?-dir*(L-1.42):carrying?dir*(L-.32):defend?-.59*dir*L:clamp(b.x+dir*.27,-L+.1,L-.1);
      const tz=keeper?clamp(.10*b.z+.94*anticipate,-1.34,1.34):carrying?1.32*sin(now*.003+j):defend?b.z*.39:b.z;
      const d=gap(u,tx,tz),v=min(3.24,d/max(.001,dt));
      u.v=v;u.a=atan2(tz-u.z,tx-u.x);u.x+=cos(u.a)*v*dt;u.z+=sin(u.a)*v*dt;f.push(u);
    }
    if(cmd){
      g.played=true;
      if(cmd==='take'){b.hold=i;b.until=now+540}
      else shoot(g,i,cmd,f,now);
    }
    if(b.hold>=0&&gap(f[b.hold],b.x,b.z)>4.8){b.hold=-1;b.until=now+100}
    if(b.hold<0&&abs(b.vx)>6.5){
      for(const j of [2,3]){
        if(input[j]||(j===2?b.vx>=0:b.vx<=0)||gap(f[j],b.x,b.z)>.94)continue;
        // A keeper punches the ball back down the wing, rather than
        // dribbling straight into the striker who has just taken the shot.
        b.vx*=-.79;b.vz=(j===2?1:-1)*4.7;b.vy=1.46;
        b.until=now+280;g.touch??={};g.touch[j]=now+580;
        break;
      }
    }
    if(now>=b.until){
      let pick=-1,r=1.06;
      for(let j=0;j<4;j++){
        const d=gap(f[j],b.x,b.z);
        if(d<r&&b.hold!==j&&(g.touch?.[j]||0)<=now&&(b.hold<0||!input[j]&&j%2!==b.hold%2&&d<.67)){r=d;pick=j}
      }
      if(pick>=0){b.hold=pick;b.until=now+(input[pick]?460:780)}
      else if(b.hold>=0&&!input[b.hold]&&b.x*(b.hold%2?-1:1)>1.65){
        const j=b.hold;
        shoot(g,j,(g.hits[j]+j+g.seed)%2?'low':'high',f,now);
      }
    }
    if(b.hold>=0){
      const u=f[b.hold],dir=b.hold%2?-1:1;
      b.x=u.x+.57*dir;b.z=u.z+.14*sin(now*.012);b.h=b.vx=b.vz=b.vy=0;
    }else{
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.h+=b.vy*dt;
      b.vx*=exp(-dt*.34);b.vz*=exp(-dt*.34);b.vy-=9.81*dt;
      if(b.h<0){b.h=0;b.vy=abs(b.vy)*.39}
    }
    const scored=abs(b.x)>=L&&abs(b.z)<mouth&&abs(b.x)<L+1.6;
    if(scored){
      const n=b.x>0?0:1;
      g.score[n]++;g.goal=n;g.ball=blank();g.reset=now+1900;
      g.ball.x=n?-2.65:2.65;g.ball.z=(g.seed+g.score[n])%2?1.35:-1.35;
    }else{
      if(abs(b.x)>L||abs(b.z)>W){
        if(abs(b.x)>L)b.vx*=-.79;
        if(abs(b.z)>W)b.vz*=-.79;
        b.x=clamp(b.x,-L+.03,L-.03);b.z=clamp(b.z,-W+.03,W-.03);
        b.hold=-1;
      }
    }
  }
  function step(g,{players,now,i=-1,action='',dt=0}){
    if(g.end)return;
    const cmd=i>=0&&i<g.members.length&&action&&view(g,i,players,now).actions.some(a=>a[0]===action)?action:'';
    if(g.key==='festival')return celebrate(g,players,i,cmd,now);
    if(!g.phase){
      if(cmd){g.phase++;g.reset=now+1900;g.until=now+121900}
      return;
    }
    if(now>=g.until||max(...g.score)>=3){
      const [blue,gold]=g.score;
      g.winner=blue===gold?-1:blue>gold?0:1;
      const draw=g.winner<0;
      g.end={title:(draw?'Ничья':teams[g.winner]+' победили')+' · '+g.score.join(' : '),
        text:'Счёт в порядке «синие — янтарные». '+(draw?'Камиль уже поставил чайник для реванша.':'Оба двора договорились. Кто забил последний, тот идёт за мячом.'),
        winner:g.winner,reward:g.played?min(320,170+50*(blue+gold)):0};
      return;
    }
    const steps=max(1,Math.ceil(dt/.025));
    for(let j=0;j<steps;j++){
      const t=now-(steps-j-1)*dt*1000/steps;
      if(t>=g.reset)physics(g,players,dt/steps,t,i,j===steps-1?cmd:'');
    }
  }

  function scene({T,world,p,cam}){
    const y=16.305,root=new T.Group();root.position.set(X,y,Z);world.scene.add(root);
    const v=(...a)=>new T.Vector3(...a),prism=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,16,12),
      hoop=new T.TorusGeometry(.45,.008,6,88),ring=new T.TorusGeometry(.45,.019,6,32),
      mat=new Map(),assets=[prism,sphere,hoop,ring];
    const shades=[0xffbd55,0x52ead2,0xff4271],colors=[0x3da8ff,0xffaf35],white=0xffeed4;
    let ball,shadow,pitch,burst,marks=[],lamps=[],pulse,viewpoint;
    function put(shape,c,x,h,z,w=1,t=w,d=w,parent=root){
      if(!mat.has(c))mat.set(c,new T.MeshBasicMaterial({color:c}));
      const q=new T.Mesh(shape,mat.get(c));q.position.set(x,h,z);q.scale.set(w,t,d);parent.add(q);return q;
    }
    function line(c,x,h,z,w,t,d){return put(prism,c,x,h,z,w,t,d)}
    function circle(c,x,h,z,r){
      const o=put(r>2?hoop:ring,c,x,h,z,r);o.rotation.x=-PI/2;o.scale.z*=.5;return o;
    }
    // Merge the rails, pennants, net and lantern details into a single
    // vertex-coloured draw. Only the ball and live lights need transforms.
    function bake(){
      const pts=[],rgb=[];
      for(const q of root.children.slice()){
        if(!q.isMesh||q.userData.live)continue;
        q.updateMatrix();
        const g=q.geometry,pos=g.attributes.position,idx=g.index,c=q.material.color,tmp=v();
        for(let i=0;i<(idx?idx.count:pos.count);i++){
          tmp.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(q.matrix);
          pts.push(tmp.x,tmp.y,tmp.z);rgb.push(c.r,c.g,c.b);
        }
        root.remove(q);
      }
      const g=new T.BufferGeometry(),m=new T.MeshBasicMaterial({vertexColors:true});
      g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      assets.push(g,m);root.add(new T.Mesh(g,m));
    }
    function football(){
      const grass=new T.MeshLambertMaterial({color:0x327253}),stripe=new T.MeshLambertMaterial({color:0x428261});assets.push(grass,stripe);
      for(let j=0;j<10;j++){
        const q=line(white,L*(j*.2-.9),.012,0,L*.2,.04,W*2);
        q.material=j%2?grass:stripe;q.userData.live=true;q.receiveShadow=true;
      }
      const chalk=0xeaf0de;
      line(chalk,0,.055,0,.063,.029,2*W);
      circle(chalk,0,.07,0,3.54);
      for(let k=0;k<2;k++){
        const s=k?1:-1,c=colors[k],x=s*L;
        line(chalk,0,.06,s*W,L*2,.03,.067);
        line(chalk,x,.06,0,.067,.03,2*W);
        line(chalk,s*(L-2.65),.06,0,.075,.03,5.75);
        line(c,x,1.91,0,.12,.12,mouth*2+.09);
        for(const d of [-1,1]){
          line(c,x,.96,mouth*d,.12,1.92,.12);
          line(chalk,s*(L-1.325),.06,d*2.85,2.65,.03,.07);
          line(c,x,.74,d*W,.044,1.45,.044);
          line(c,x+s*.22,1.24,d*W,.45,.32,.052);
        }
        for(let j=-9;j<=9;j++)line(white,x+s*.69,.96,j*mouth/9,.018,1.84,.018);
        for(let j=1;j<=9;j++)line(white,x+s*.69,j*.206,0,.014,.014,mouth*2);
      }
      bake();
      ball=new T.Group();root.add(ball);
      put(sphere,0xfff7df,0,0,0,.368,.368,.368,ball);
      const pentagon=new T.CircleGeometry(.058,5);assets.push(pentagon);
      for(let j=0;j<12;j++){
        const b=1-(2*j+1)/12,r=.184*Math.sqrt(1-b*b),a=j*2.4;
        const patch=put(pentagon,0x141d2a,r*cos(a),.184*b,r*sin(a),1,1,1,ball);
        patch.quaternion.setFromUnitVectors(v(0,0,1),patch.position.clone().normalize());
      }
      shadow=put(sphere,0x1d4528,0,.072,0,.43,.01,.32);
      for(let j=0;j<4;j++)marks.push(circle(colors[j%2],0,.092,0,.94));
    }
    function feast(){
      const pole=0x5c4230;
      const warm=new T.PointLight(0xffcb81,1.46,11,1.3);warm.position.set(1,3.55,0);
      root.add(warm);
      for(let j=-12;j<=12;j++){
        const h=3.82+.0044*j*j;
        line(pole,6.52,h,j*.42,.023,.024,.44);
        put(sphere,j%2?white:shades[(j+12)%3],6.52,h-.13,j*.42,.154,.218,.154);
        if(j%2)line(shades[(j+12)%3],6.52,h-.275,j*.42+.21,.021,.43,.132).rotation.x=.246;
      }
      for(const side of [-1,1]){
        for(const x of [-3,8.5])line(pole,x,1.88,side*5.5,.083,3.76,.083);
        for(let j=0;j<23;j++){
          const x=-3+j*.5,h=3.72-.55*sin(j*PI/23);
          line(pole,x+.25,h,side*5.5,.52,.025,.025);
          put(sphere,j%2?white:shades[j%3],x,h-.116,side*5.5,.148,.207,.148);
          line(shades[j%3],x+.21,h-.24,side*5.5,.132,.29,.03).rotation.z=.44;
        }
      }
      for(const [x,z] of lights){
        line(pole,x,.75,z,.064,1.5,.064);
        line(0xae6b37,x,1.59,z,.5,.092,.5);
        line(0x96602f,x,2.26,z,.51,.092,.51);
        line(0xf8bd62,x,2.36,z,.24,.14,.24);
        for(const s of [-1,1])for(const j of [-1,1])line(pole,x+s*.183,1.91,z+j*.183,.03,.68,.03);
      }
      for(let j=0;j<54;j++){
        const a=j*PI/27;
        line(j%2?white:0xb34449,1+cos(a)*2.65,.05,sin(a)*2.65,.31,.05,.145).rotation.y=-a-PI/2;
      }
      bake();
      lamps=lights.map(([x,z])=>put(sphere,white,x,1.94,z,.445,.61,.445));
      pulse=circle(0xffcc66,1,.08,0,4.55);
      const n=1560,pos=new Float32Array(n*3),rgb=new Float32Array(n*3);
      const glow=new Uint8Array(32*32*4);
      for(let j=0;j<1024;j++){
        const r=hypot(j%32-15.5,(j>>5)-15.5)/16;
        const a=clamp(.88*exp(-r*r*14)+.26*exp(-r*r*3.6),0,1);
        glow.set([255,255,255,Math.round(255*a)],j*4);
      }
      const map=new T.DataTexture(glow,32,32,T.RGBAFormat);
      map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;assets.push(map);
      const g=new T.BufferGeometry(),m=new T.PointsMaterial({map,vertexColors:true,size:.287,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
      g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(rgb,3));assets.push(g,m);
      burst=new T.Points(g,m);burst.frustumCulled=false;root.add(burst);
    }
    function fireworks(g,t){
      const {position,color}=burst.geometry.attributes;
      for(let j=0;j<1560;j++){
        const trail=j%3,row=Math.floor(j/390),u=Math.floor(j/3)%130,sec=t-row*.46-trail*.044,k=Math.floor(sec/2.63),age=sec-k*2.63;
        const a=u*2.39996,h=1-2*u/130,r=Math.sqrt(1-h*h),x=11+row,z=(row-1.5)*2.34;
        const f=clamp((age-.56)/2,0,1),rad=4.46*(1-exp(-f*3)),
          y=8.75+1.24*sin(k+row)+h*rad-3.1*f*f;
        const c=mat.get(u%6?shades[(row+g.hue+k+3)%3]:white).color;
        const light=(sec<0?0:age<.56?u<5?.98-.16*u:0:(1-f)*(1.12+.31*sin(t*16+u)))*(.46**trail);
        position.setXYZ(j,x+rad*r*cos(a),age<.56?age/.56*y-u*.103:y,z+rad*r*sin(a));
        color.setXYZ(j,c.r*light,c.g*light,c.b*light);
      }
      position.needsUpdate=color.needsUpdate=true;
    }
    function release(){if(p.errandView===viewpoint)delete p.errandView;viewpoint=null}
    function tick(g,i,players,now,dt){
      const xa=p.x-X,za=p.z-Z;
      root.visible=!p.inside&&hypot(xa,za)<58;
      if(!root.visible){release();return []}
      const festive=g.key==='festival',actors=[];
      if(!pitch){pitch=true;if(festive)feast();else football()}
      const cast=(id,x,z,a,look,profile,props={})=>actors.push({pid:'ground-'+id,x:X+x,z:Z+z,car:-1,inside:0,a,look,profile,...props});
      const t=(now-g.since)*.001;
      if(festive){
        for(let j=0;j<4;j++){
          const lit=g.lit&1<<j,c=lit?shades[(j+g.week)%3]:0xda7940;
          if(!mat.has(c))mat.set(c,new T.MeshBasicMaterial({color:c}));
          lamps[j].material=mat.get(c);lamps[j].scale.y=.58+.045*sin(t*4+j);
        }
        const radius=4.54+.15*sin(5*t);
        pulse.scale.set(radius,radius,.5*radius);pulse.material=mat.get(shades[g.pattern[g.beat]??0]);
        cast(0,1,0,PI,5,0,{hero:5,action:'dance'});
        for(let j=0;j<7;j++){
          const a=(j-3)*.448+.02*sin(t+j);
          cast(j+1,1+(4.16+.38*sin(7*j))*cos(a),4.58*sin(a),a+PI+.21*sin(j+t),j%5,(j+1)%5,
            {action:(j%3===0||g.phase>=1&&j%2)?'dance':j%2?'wave':''});
        }
        burst.visible=g.phase===3;
        if(burst.visible)fireworks(g,t);
      }else{
        const b=g.ball,r=1-exp(-dt*20);
        ball.position.lerp(v(b.x,.26+b.h,b.z),r);shadow.position.set(ball.position.x,.07,ball.position.z);
        ball.rotation.z-=dt*b.vx*4.8;ball.rotation.x+=dt*b.vz*4.8;
        marks.forEach((m,j)=>{
          const u=point(players[j]),q=u||g.bots[j];
          m.position.set(q.x,.087,q.z);
          if(!u)cast(j,q.x,q.z,q.a,[0,4,2,5][j],j,{speed:q.v});
        });
      }
      if(p.car<0&&!p.ride&&hypot(xa,za)<12){
        const a=cam.yaw,b=cos(a),c=sin(a),show=festive&&g.phase===3;
        const arm=festive?8.7:7.3;
        const eye=show?v(X-5,y+2.25,Z):v(p.x-arm*b,y+(festive?5.4:7.52),p.z-arm*c);
        const aim=show?v(X+11,y+7.13,Z):v(p.x+1.5*b,y+(festive?1.31:.68),p.z+1.5*c);
        viewpoint??={eye,aim,fov:festive?76:72};p.errandView=viewpoint;
        const k=1-exp(-dt*(show?3.5:15));
        viewpoint.eye.lerp(eye,k);viewpoint.aim.lerp(aim,k);
      }else release();
      return actors;
    }
    return {tick,dispose(){release();world.scene.remove(root);for(const q of assets)q.dispose();mat.forEach(m=>m.dispose())}};
  }
  return {items,start,view,step,scene};
})();
