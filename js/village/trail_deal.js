// A survey trail on tile d3_7. Route, wheel sink and winch state are shared;
// only throttle response, spray and the rendered cable run at display rate.
globalThis.KubachiTrail=(()=>{
  'use strict';
  const items=[{key:'trail',title:'По следам мастера',caller:'Магомед',place:'Старый перевал',minutes:4,reward:720,
    intro:'Дед спрятал на перевале ящик с чеканами. Говорит, ключ оставил на трёх дорожных знаках. Только туда и пешком-то не все ходят!',
    roles:['Следопыт','Буксир','Штурман','Замыкающий']}];
  const {min,max,sin,cos,abs,hypot,PI,atan2,exp}=Math;
  const clamp=(n,l=0,h=1)=>max(l,min(n,h));
  const path=[[-1123,183],[-1147,166],[-1176,158],[-1198,137],[-1208,109],[-1234,93],[-1265,90],[-1283,68]];
  const marks=['Солнце','Полумесяц','Гора'];
  const labels=['К первой вешке','Вязкая глина','Каменный брод','Второй подъём','Затяжная колея','По гребню','Старый тайник'];
  const gaps=[0];
  const angle=(a,b)=>atan2(b[1]-a[1],b[0]-a[0]);
  const dist=(q,b)=>q&&!q.away&&!q.ride&&!q.inside?hypot(q.x-b[0],q.z-b[1]):Infinity;
  for(let n=1;n<path.length;n++)gaps.push(gaps[n-1]+hypot(path[n][0]-path[n-1][0],path[n][1]-path[n-1][1]));
  const total=gaps.at(-1),first=angle(path[0],path[1]),last=angle(path.at(-2),path.at(-1));
  const offset=([x,z],a,d,w=0)=>[x+d*cos(a)-w*sin(a),z+d*sin(a)+w*cos(a),a];
  const sites=[0,1,2,3].map(i=>offset(path[0],first,i<2?0:-6.9,i%2?1.98:-1.98));
  const chest=offset(path.at(-1),last,5.6,1.3);
  const gates=[1,3,6];
  const glyph=(seed,n)=>[(seed+n)%3,(seed+3-n)%3][seed%2]||0;
  const code=g=>gates.map((_,n)=>glyph(g.seed>>>0,n));
  function nearest(x,z){
    let delta=1e6,s=0,side=0;
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],len=gaps[i]-gaps[i-1],c=(path[i][0]-a)/len,t=(path[i][1]-b)/len;
      const d=clamp((x-a)*c+(z-b)*t,0,len),u=x-a-c*d,v=z-b-t*d;
      if(u*u+v*v<delta){delta=u*u+v*v;side=c*v-t*u;s=gaps[i-1]+d}
    }
    return {delta,s,side};
  }
  const clear=(x,z)=>x>-1300&&x< -1100&&z>51&&z<199&&nearest(x,z).delta<58;
  const mud=s=>max(0,1-abs(s-44)/13,1-abs(s-97)/15,1-abs(s-136)/16);
  function wheel(q){
    if(q?.car!==3&&q?.car!==7||q.away||q.ride||q.inside||!Number.isFinite(q.x+q.z))return null;
    const o=nearest(q.x,q.z);
    const depth=mud(o.s)*clamp((5.5-abs(o.side))/1.3);
    return {...o,depth:o.delta>40?0:depth};
  }
  const say=(g,now,text)=>{g.msg='Магомед · '+text;g.spoke=now};
  function start(g,now){
    g.tracks=g.members.map(()=>({gate:1,low:false,sink:0,stuck:false,rope:-1,until:0,tows:0}));
    g.dial=0;g.bad=0;g.helps=0;g.found=0;g.helpers={};
    say(g,now,'Три знака запомните по порядку. Повторять дед не будет!');
  }
  function rescue(g,i,players){
    const q=players[i];
    if(!wheel(q)||g.tracks[i]?.stuck)return -1;
    return g.tracks.findIndex((t,k)=>{
      const other=players[k];
      if(i===k||!t.stuck||!wheel(other))return false;
      const d=dist(q,[other.x,other.z]);
      return d>=3&&d<=23;
    });
  }
  function view(g,i,players,now){
    const q=players[i],t=g.tracks[i]||g.tracks[0],a=[],route=wheel(q);
    const make=([x,z],title,detail,r=6)=>({x,z,r,title,detail,actions:i<0?[]:a,spawn:sites[i]||sites[0],
      step:g.phase?'Тайник':Math.min(t.gate,7)+' / 7',role:items[0].roles[i]||'Наблюдатель',line:now-g.spoke<3400?g.msg:''});
    if(g.phase){
      const close=dist(q,chest)<3.3,foot=q?.car<0;
      if(!close||!foot)return make(chest,'Шкатулка мастера','Выйди из машины и подойди к сундуку у белого флажка.',3.3);
      if(g.phase===1){
        marks.forEach((v,j)=>a.push(['seal'+j,v]));
        return make(chest,'Замок · '+g.dial+' из 3','Следы на знаках — '+code(g).map(k=>marks[k]).join(' → ')+'. Нажми по порядку.',3.3);
      }
      a.push(['museum','В музей'],['craft','В мастерскую']);
      return make(chest,'Метки на серебре','В ящике чеканы и три незаконченных подноса. Выставить как есть или закончить работу?',3.3);
    }
    const next=path[t.gate]||path[7];
    if(!route)return make(sites[i]||sites[0],'Нужен внедорожник','Вернись в «Ниву» или УАЗ. Подъём идёт по красным вешкам.',5);
    const helping=rescue(g,i,players);
    if(helping>=0)a.push(['pull'+helping,'Вытянуть друга']);
    if(t.stuck){
      a.push(['winch','Лебёдка']);
      return make(next,'Увязли!','Затяни лебёдку и дай газ на пониженной. Напарник в 23 м может вытянуть тебя.');
    }
    if(t.until<=now)a.push([t.low?'high':'low',t.low?'Обычная':'Пониженная']);
    const wet=route.depth>.04,drag=t.until>now;
    const title=drag?'Трос · '+Math.ceil((t.until-now)/1e3)+' с':wet?'Букс · '+Math.floor(100*t.sink)+'%':labels[t.gate-1];
    let detail=drag?'Жми газ, пока трос натянут.':route.delta>48?'Вернись к пропущенной паре вешек.':
      wet?(t.low?'Держи газ, пониженная тянет. На краю колеи глина мельче.':'Глина! Включи пониженную, иначе увязнешь.'):
      t.low?'На твёрдой земле можешь вернуть обычную передачу.':'Проезжай между вешками. Перед лужами включай пониженную.';
    if(helping>=0)detail='Друг застрял рядом. Нажми «Вытянуть друга», чтобы помочь тросом.';
    return make(next,title,detail);
  }
  function step(g,{players,i=-1,now,dt=0,action}){
    if(g.end)return;
    const a=action&&i>=0&&i<g.members.length&&view(g,i,players,now).actions.some(v=>v[0]===action)?action:'';
    if(a==='low'||a==='high')g.tracks[i].low=a==='low';
    if(a==='winch'||a.startsWith('pull')){
      const self=a==='winch',t=g.tracks[self?i:+a.slice(4)];
      Object.assign(t,{sink:0,stuck:false,until:now+(self?4600:6800),low:true,rope:self?-1:i,tows:t.tows+1});
      if(!self){
        g.helps++;g.helpers[g.members[i]]=true;
      }
      say(g,now,self?'Трос на якоре, пониженная включена!':'Вот это команда! С таким буксиром и на Базардюзю можно.');
    }
    if(g.phase===1&&a.startsWith('seal')){
      if(+a.slice(4)===code(g)[g.dial]){
        g.helpers[g.members[i]]=true;
        g.dial++;g.phase=g.dial===3?2:1;
        say(g,now,g.phase===2?'Узнал почерк! Этими чеканами дед мою кружку делал.':'Щёлкнуло! Следующий знак.');
      }else{
        g.dial=0;g.bad++;say(g,now,'Пружина вернулась. Попробуй с первого знака.');
      }
    }
    if(g.phase===2&&(a==='museum'||a==='craft')){
      const museum=a==='museum',rescued=min(1,g.helps),clean=g.tracks.every(t=>!t.tows);
      g.end={title:museum?'Витрина на перевале':'Узор закончен',
        text:(museum?'Подносы заняли целую витрину. Экскурсию теперь начинают со следов глины на ящике.':'В мастерской простучали последние завитки. На обороте вырезали имена вашей команды.')+
        (rescued?' За взаимовыручку +60 ✦.':clean?' Чистый подъём +45 ✦.':''),
        reward:620+(rescued?60:clean?45:0)+(g.bad?0:40)};
    }
    if(g.phase)return;
    for(const [j,t] of g.tracks.entries()){
      const q=players[j],o=wheel(q);
      if(!o||t.stuck)continue;
      const speed=abs(q.speed||0);
      if(t.low||t.until>now||o.depth<.12)t.sink=clamp(t.sink-dt*1.6);
      else t.sink=clamp(t.sink+dt*o.depth*(1.15+min(1.38,speed*.13)));
      if(t.sink>=1){t.stuck=true;say(g,now,'Сели! Цепляй трос или позови вторую машину.');continue}
      const next=path[t.gate];
      if(dist(q,next)>6||o.delta>37)continue;
      if(t.gate>=2)g.helpers[g.members[j]]=true;
      const index=gates.indexOf(t.gate);
      if(index>=0&&g.found<=index){
        g.found=index+1;say(g,now,'На знаке '+(index+1)+' — '+marks[code(g)[index]].toLowerCase()+'.');
      }
      if(t.gate===7){g.phase=1;say(g,now,'Нашли! Железо ещё целое. Откройте замок.');break}
      t.gate++;
    }
  }

  // Hooked into every actual tyre integration substep. Reduce tractive effort
  // smoothly under power; never alter transforms or bypass collision checks.
  function grip(p,t,now,h,gas){
    const road=wheel(p);
    if(!road||!t)return;
    const tow=t.until>now;
    const cap=t.stuck?0:tow?5.8:t.low?6.85:13.6;
    if(abs(p.speed)>cap)p.speed=Math.sign(p.speed)*max(cap,abs(p.speed)-h*(t.stuck?19:11.5));
    if(t.stuck){
      if(abs(p.speed)<.26)p.speed=0;
      p.sway=(p.sway||0)*exp(-9*h);return;
    }
    const drag=road.depth*(t.low?.19:2.9)+(road.delta>42?1.26:0);
    p.speed*=exp(-h*drag);
    if(gas>0&&p.speed>=0&&(tow||t.low)&&p.speed<cap-.06)p.speed+=h*(tow?3.9:1.55);
  }
  function at(s){
    const k=clamp(gaps.findIndex(v=>v>=s),1,7);
    return offset(path[k-1],angle(path[k-1],path[k]),s-gaps[k-1]);
  }
  const anchors=[44,97,136].map(s=>{const [x,z,a]=at(s+7);return offset([x,z],a,0,5.75)});
  const anchor=q=>anchors.reduce((a,b)=>dist(q,a)<dist(q,b)?a:b);
  function scene({T,world,p}){
    const root=new T.Group();world.scene.add(root);root.name='Тропа чеканщика';
    const resources=new Set(),save=o=>(resources.add(o),o);
    const v=(...a)=>new T.Vector3(...a);
    const ground=(x,z)=>world.ground(x,z)??0;
    const pt=([x,z],h)=>v(x,ground(x,z)+h,z);
    const box=save(new T.BoxGeometry()),colors=new Map();
    function part(tint,w,h,d){
      if(!colors.has(tint))colors.set(tint,save(new T.MeshLambertMaterial({color:tint})));
      const o=new T.Mesh(box,colors.get(tint));o.scale.set(w,h,d);root.add(o);return o;
    }
    let built=false,lid=null,local=null,stamp=0;
    const cables=[],signs=[],fx=[];
    function ribbon(){
      const verts=[],colors=[],uv=[],faces=[],pond=[],liquid=[];
      const left=[.18,.45,.71,.83,1.04,1.28,1.53,1.8,2.08,2.31,2.49,2.83,3.14,3.52,3.93,4.46,5.1,5.7,6.35];
      const widths=[...left.map(x=>-x).reverse(),0,...left];
      const steps=Math.ceil(total/.49),cols=widths.length;
      for(let j=-21;j<=steps+9;j++){
        const s=j*total/steps,center=s>total?offset(path.at(-1),last,s-total):at(s);
        const a=s<=0?first:s>=total?last:angle(at(max(0,s-6)),at(min(total,s+6))),wet=mud(s);
        for(let k=0;k<cols;k++){
          const w=widths[k],drift=.161*sin(s*.43)+.055*sin(s*1.11),edge=abs(w)/6.35;
          const [x,z]=offset(center,a,0,w+drift+edge*edge*(sin(s*1.73)*.21+sin(s*.42)*.42));
          const rut=max(0,1-abs(abs(w)-.815)*3.42,1-abs(abs(w)-2.36)*3.78);
          const y=ground(x,z)+.083-rut*.036;
          verts.push(x,y,z);
          const stain=(1-.48*wet)*(1-.36*rut)*(.87+.11*sin(3*s+w));
          const fade=clamp((1-edge)*2.46+edge*.11*sin(s*2.7+w))*clamp(5*(1-edge))*clamp(min((j+21)/12,(steps+9-j)/8));
          colors.push(.775*stain,.574*stain,.357*stain,fade);uv.push(w/3.2,s/3.2);
          const depth=wet-.47-(w-.21)**2*.046+.058*cos(2.5*s+2*w)+rut*.11;
          liquid.push(1,.93,.84,clamp(depth*3.1)*.84);
          if(k&&j>-21){
            const r=(j+21)*cols+k;
            faces.push(r-cols-1,r,r-1,r,r-cols-1,r-cols);
            if(wet>.28)pond.push(r-cols-1,r,r-1,r,r-cols-1,r-cols);
          }
        }
      }
      const geo=save(new T.BufferGeometry());
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(faces);geo.computeVertexNormals();
      let map=null;
      if(typeof Image!=='undefined'){
        map=save(new T.TextureLoader().load('highland/scape/grit.webp'));map.wrapS=map.wrapT=T.RepeatWrapping;
        map.anisotropy=4;
      }
      const bed=new T.Mesh(geo,save(new T.MeshLambertMaterial({vertexColors:true,map,transparent:true,alphaTest:.016})));
      bed.renderOrder=-2;root.add(bed);
      const surface=save(new T.BufferGeometry());
      const pos=geo.attributes.position.clone();
      for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+.026+.009*sin(pos.getX(i)*8));
      surface.setAttribute('position',pos);surface.setIndex(pond);surface.computeVertexNormals();
      surface.setAttribute('color',new T.Float32BufferAttribute(liquid,4));
      const water=save(new T.MeshPhongMaterial({color:0x69543e,specular:0x697584,shininess:29,transparent:true,alphaTest:.01,vertexColors:true}));
      const pools=new T.Mesh(surface,water);pools.renderOrder=-1;root.add(pools);
    }
    function marker(g,k){
      if(typeof document==='undefined')return;
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#622e19';ctx.fillRect(0,0,256,256);
      ctx.strokeStyle='#e7b85b';ctx.lineWidth=7;ctx.strokeRect(8,8,240,240);
      const n=code(g)[k],name=marks[n];
      ctx.textAlign='center';ctx.fillStyle='#ffdc8a';ctx.font='bold 34px sans-serif';ctx.fillText(name,128,212,222);
      if(n<2){
        ctx.beginPath();ctx.arc(128,100,54,0,2*PI);ctx.fill();
        if(n===1){ctx.fillStyle='#622e19';ctx.beginPath();ctx.arc(150,83,47,0,2*PI);ctx.fill()}
        else for(let j=0;j<12;j++){const a=j*PI/6;ctx.beginPath();ctx.moveTo(128+62*cos(a),100+62*sin(a));ctx.lineTo(128+76*cos(a),100+76*sin(a));ctx.stroke()}
      }else{
        ctx.beginPath();ctx.moveTo(43,150);ctx.lineTo(100,60);ctx.lineTo(130,100);ctx.lineTo(162,48);ctx.lineTo(211,150);ctx.fill();
      }
      const map=save(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(save(new T.PlaneGeometry(1.34,1.34)),save(new T.MeshBasicMaterial({map,side:T.DoubleSide})));
      const i=gates[k],a=angle(path[i-1],path[i]);
      sign.position.copy(pt(offset(path[i],a,-.18,5.19),2.13));
      sign.rotation.y=-PI/2-a;root.add(sign);
    }
    function build(g){
      built=true;ribbon();
      for(let i=1;i<path.length;i++){
        const a=angle(path[i-1],path[i]);
        for(const dir of [-1,1]){
          const [x,z]=offset(path[i],a,0,dir*5.19);
          const post=part(0x5c3827,.114,2.62,.114);post.position.copy(pt([x,z],1.22));
          const flag=part(0xd94919,.065,.568,.69);flag.position.copy(pt(offset([x,z],a,0,.347*dir),2.24));flag.rotation.y=-a;
          signs.push({i,flag});
        }
      }
      for(let k=0;k<3;k++)marker(g,k);
      for(const q of anchors){
        const post=part(0x60432f,.46,1.54,.46);post.position.copy(pt(q,.71));
        const hoop=part(0xebaf47,.53,.105,.53);hoop.position.copy(pt(q,.68));
      }
      const flag=part(0xece4c7,.09,3,.12);flag.position.copy(pt(offset(chest,last,1.23),1.48));
      const cloth=part(0xffffef,.05,.79,1.19);cloth.position.copy(pt(offset(chest,last,1.23,.57),2.64));cloth.rotation.y=-last;
      const trunk=part(0x7d4320,.84,.72,1.52);trunk.position.copy(pt(chest,.34));trunk.rotation.y=-last;
      for(const dir of [-1,1]){
        const strap=part(0xb78a47,.866,.75,.112);strap.position.copy(pt(offset(chest,last,0,dir*.495),.352));strap.rotation.y=-last;
      }
      lid=part(0xbd823a,.92,.17,1.58);lid.position.copy(pt(chest,.784));lid.rotation.y=-last;
      for(let j=0;j<4;j++)cables.push(part(0xda7e32,.058,.058,1));
      for(let j=0;j<13;j++)fx.push(part(j%2?0x7e5432:0x4a2d21,.11,.08,.105));
    }
    const handle=(h,gas)=>grip(p,local,stamp,h,gas);
    function tick(g,i,players,now,dt){
      local=g.phase?null:g.tracks[i];stamp=now;
      if(local)p.trailGrip=handle;else if(p.trailGrip===handle)delete p.trailGrip;
      if(!built){
        if(!world.ready(...path[1]))return [];
        build(g);
      }
      for(const s of signs)s.flag.material.color.setHex(0xd94919);
      const route=wheel(p),spray=route&&route.depth>.25&&local&&(local.stuck||abs(p.speed)>1.35);
      const yaw=p.a||0;
      for(const [k,m] of fx.entries()){
        m.visible=!!spray;
        if(!spray)continue;
        const f=(now*.00245+k*.163)%1;
        m.position.copy(pt(offset([p.x,p.z],yaw,-1.36-1.6*f,(k%2?1:-1)*(.81+.56*f)),.15+1.91*f*(1-f)));
      }
      for(const [j,obj] of cables.entries()){
        const t=g.tracks[j],q=players[j];
        obj.visible=Boolean(t&&t.until>now&&wheel(q)&&!g.phase);
        if(!obj.visible)continue;
        const other=players[t.rope],hook=wheel(other)&&dist(other,[q.x,q.z])<26?[other.x,other.z]:anchor(q);
        const first=pt([q.x,q.z],.64),end=pt(hook,.68);
        obj.position.copy(first).lerp(end,.5);obj.scale.z=first.distanceTo(end);obj.lookAt(end);
      }
      if(g.phase===2){
        lid.rotation.order='YXZ';lid.rotation.z=min(1.46,lid.rotation.z+dt*2.7);
        lid.position.copy(pt(offset(chest,last,.45*(1-cos(lid.rotation.z))),.785+.45*sin(lid.rotation.z)));
      }
      return [];
    }
    function dispose(){
      if(p.trailGrip===handle)delete p.trailGrip;
      world.scene.remove(root);for(const obj of resources)obj.dispose();resources.clear();
    }
    return {tick,dispose};
  }
  return {items,start,step,view,scene,clear};
})();
