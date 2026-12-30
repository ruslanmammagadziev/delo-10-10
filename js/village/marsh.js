// Kubasana. The pin (42.089647, 47.611862) is on parcel 1105, east
// of the water. Keep all four roads outside the littoral and the tow apron.
window.KubachiMarsh=(()=>{
  const {min,max,sin,cos,hypot,atan2,PI}=Math;
  const water=-102.98,bank=[[758,-311],[761,-318],[769,-323],[787,-323.6],[800,-323],[805,-320],[808,-311],[810,-299],[808,-294],[796,-285],[786,-278],[778,-284],[769,-294],[761,-302]];
  const near=(x,z)=>x>752&&x<815&&z> -328&&z< -272;
  const clamp=x=>max(0,min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));
  function distance(x,z){
    let inside=false,best=1e6;
    for(let i=0,j=bank.length-1;i<bank.length;j=i++){
      const [a,b]=bank[j],[u,v]=bank[i],dx=u-a,dz=v-b;
      if((b>z)!==(v>z)&&x<a+dx*(z-b)/dz)inside=!inside;
      const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz));
      best=min(best,(x-a-t*dx)**2+(z-b-t*dz)**2);
    }
    return Math.sqrt(best)*(inside?1:-1);
  }
  const clear=(x,z)=>near(x,z)&&distance(x,z)>-3.1;
  const wet=(x,z)=>near(x,z)&&distance(x,z)>-.48;
  const level=(x,z,y)=>y<water-1.23&&wet(x,z)?water-1.23:y;
  function grade(geo,ox,oz,key){
    if(key!=='9_6'&&key!=='10_6')return;
    const p=geo.attributes.position,c=geo.attributes.color;
    for(let i=0;i<p.count;i++){
      const x=ox+p.getX(i),z=oz+p.getZ(i);
      if(x<747||x>817||z< -329||z> -266)continue;
      const d=distance(x,z),y=p.getY(i);
      // A low lip holds water above the northern road. The southern slope
      // extends farther uphill so the character can climb out without jumping.
      const span=z<-318?4.1:x>803?5.7:z>-302?9.8:6.4;
      if(d< -span)continue;
      const rim=water-.266*min(2,d)-2.36*ease((d-2)/9.6);
      const w=ease((d+span)/(span-1.04));
      p.setY(i,y+w*(rim-y));
      if(c)for(let k=0;k<3;k++){
        const j=3*i+k,c0=c.array[j],c1=(d<0?[129,109,73]:[60,65,41])[k];
        c.array[j]=Math.round(c0+w*(c1-c0));
      }
    }
    geo.computeBoundingSphere();
  }
  let skin;
  const time={value:0},sun={value:1},wake={value:null},knots={value:null};
  function build(T,g,key,far,{polygon,stick,shade}){
    if(key!=='9_6')return;
    const ox=g.position.x,oz=g.position.z;
    // One water mesh straddles both terrain tiles. Its outer fringe sinks
    // under the muddy lip, avoiding a crack along the east side.
    const pos=[],id=[],damp=[];
    for(let j=0;j<=8;j++)for(const [x,z] of bank){
      const f=j*.128;
      pos.push(785-ox+(x-785)*f,water,-304-oz+(z+304)*f);
      damp.push(1-f);
      if(j){
        const i=damp.length-1,a=i-bank.length,b=i%bank.length===0?i+bank.length-1:i-1;
        id.push(a,i,b,a,b,b-bank.length);
      }
    }
    if(!skin){
      wake.value=new T.Vector3(0,0,0);knots.value=new T.Vector3(0,0,0);
      skin=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
        uniforms:{time,sun,wake,knots},vertexShader:`
          attribute float damp;
          varying float edge;varying vec3 P;
          void main(){edge=damp;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}
        `,fragmentShader:`
          uniform float time,sun;uniform vec3 wake,knots;
          varying float edge;varying vec3 P;
          float ring(vec3 point){
            float d=distance(point.xy,P.xz);
            return point.z*sin(d*13.-time*6.7)*smoothstep(0.,.26,d)*exp(-d*.73);
          }
          void main(){
            vec2 q=P.xz;
            vec3 D=normalize(P-cameraPosition);
            float ripple=sin(q.x*4.+time)*sin(q.y*13.+time*1.6)+.42*cos(q.x*11.+q.y*24.-time*2.7)+.21*sin(q.y*63.+q.x*18.-time);
            float R=ring(wake)+ring(knots);
            vec3 N=normalize(vec3(.026*sin(q.y*14.+ripple),1.,.026*ripple+.094*R));
            vec3 reflected=reflect(D,N);
            float fresnel=pow(1.-clamp(-dot(N,D),.0,1.),3.);
            vec3 sky=mix(vec3(.53,.64,.65),vec3(.11,.29,.49),smoothstep(.0,.48,reflected.y));
            // Reflection of the pale gable and poplars in the opposite bank.
            vec3 wall=P+reflected*(830.-P.x)/max(.001,reflected.x);
            if(reflected.x>.0&&abs(wall.z+315.)<7.6&&wall.y<7.1+P.y){
              vec2 window=abs(fract(vec2(wall.z*.29,wall.y*.32))-.5);
              float pane=(1.-smoothstep(.14,.224,window.x))*(1.-smoothstep(.195,.31,window.y));
              vec3 house=mix(vec3(.465,.401,.265),vec3(.084,.119,.109),pane);
              house=mix(house,vec3(.33,.37,.38),smoothstep(5.6,6.21,wall.y-P.y));
              sky=mix(sky,house,(1.-smoothstep(5.55,7.59,abs(wall.z+315.)))*(1.-smoothstep(6.4,7.09,wall.y-P.y)));
            }else if(reflected.y<.083+.033*sin(17.*reflected.z)+.037*ripple)sky=vec3(.077,.102,.056);
            float moss=sin(q.x*.64+q.y*1.6+sin(q.y*3.1))+ripple*.29;
            vec3 base=mix(vec3(.119,.135,.051),vec3(.022,.072,.089),smoothstep(.01,.48,edge+moss*.062));
            vec3 c=mix(base,sky,.096+.78*fresnel)+.012*ripple+.13*max(R,0.);
            c+=vec3(.55,.45,.26)*pow(max(0.,dot(reflected,normalize(vec3(-.72,.44,.49)))),175.);
            c*=sun;
            gl_FragColor=vec4(c,.71+.26*smoothstep(-.02,.16,edge));
            #include <encodings_fragment>
          }`});
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('damp',new T.Float32BufferAttribute(damp,1));geo.setIndex(id);
    const surface=new T.Mesh(geo,skin);
    surface.userData.visualOnly=true;surface.name='Кубасана · вода';surface.renderOrder=2;g.add(surface);
    if(far)return;
    let seed=68;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<bank.length;i++){
      const [x,z]=bank[i],[u,v]=bank[(i+1)%bank.length];
      for(let j=0;j<20;j++){
        const t=rnd(),X=x+t*(u-x),Z=z+t*(v-z);
        if(sin(X*.83+Z*.31)<-.29||X>803&&Z>-310&&Z<-301)continue;
        for(let l=0;l<9;l++){
          const a=X+rnd()*1.8-.9,b=Z+rnd()*1.64-.82,ht=.18+rnd()*.65;
          const tint=shade(l%4?0x65703b:0x9e874f,.75+rnd()*.39);
          polygon(10,tint,[[a-.033,water-.21,b],[a+.044,water-.21,b+.037],[a+rnd()*.48-.24,water+ht,b+.18]]);
          if(l===1)stick([a,water-.18,b],[a+.06,water+ht+.22,b],.025,0x806339);
        }
      }
    }
  }
  let flock,rope,rig,bridles,up;
  function wildlife(T,scene){
    rig=new T.Group();scene.add(rig);
    const ball=new T.SphereGeometry(1,10,7),mat=new Map();
    function part(parent,col,x,y,z,w,h,d){
      if(!mat.has(col))mat.set(col,new T.MeshLambertMaterial({color:col}));
      const m=new T.Mesh(ball,mat.get(col));m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
    }
    flock=[];
    for(let i=0;i<8;i++){
      const bird=new T.Group();rig.add(bird);
      const c=i%3===0?0xe8e5ce:i%2?0x705038:0x433e38;
      part(bird,c,0,.065,0,.314,.144,.147);
      part(bird,i%2?0x275048:c,.189,.24,0,.105,.116,.101);
      part(bird,0xc18939,.313,.229,0,.074,.025,.066);
      for(const d of [-1,1])part(bird,0x211c15,.235,.273,d*.086,.014,.014,.013);
      part(bird,c,-.233,.148,0,.136,.049,.079).rotation.z=-.42;
      bird.scale.setScalar(i<4?1:.64);
      for(const d of [-1,1])part(bird,0x718881,-.603,.009,d*.225,.405,.005,.014).rotation.y=d*.28;
      flock.push(bird);
    }
    rope=new T.Mesh(new T.CylinderGeometry(.036,.036,1,7),new T.MeshLambertMaterial({color:0xe4a743}));
    rig.add(rope);
    up=new T.Vector3(0,1,0);
    const twine=new T.MeshLambertMaterial({color:0xc6995a});
    bridles=Array.from({length:2},()=>Array.from({length:8},()=>{
      const strand=new T.Mesh(rope.geometry,twine);
      strand.scale.x=strand.scale.z=.58;rig.add(strand);
      return strand;
    }));
  }
  function draw(T,scene,p,t,day,actors){
    const show=!p.inside&&hypot(p.x-785,p.z+304)<134;
    if(rig)rig.visible=show;
    if(!show||!skin)return;
    if(!rig||rig.parent!==scene)wildlife(T,scene);
    time.value=t;sun.value=.117+.883*clamp(day);
    wake.value.set(p.x,p.z,wet(p.x,p.z)?min(1.31,.38+Math.abs(p.speed)*.26):0);
    for(let i=0;i<flock.length;i++){
      const a=t*.083+i*.32+(i%2)*.19;
      const x=789+8*cos(a)+i%3,z=-310+6.6*sin(a)+(i%2)*1.5;
      const bird=flock[i];bird.position.set(x,water+.012*sin(t*3+i),z);
      bird.rotation.y=-atan2(6.6*cos(a),-8*sin(a));
    }
    rope.visible=false;knots.value.z=0;
    for(const line of bridles)for(const part of line)part.visible=false;
    const q=p.park;
    if(!q?.salvage)return;
    knots.value.set(q.x,q.z,1.4);
    if(!q.tow)return;
    const from=new T.Vector3(q.x,q.roadY+.62,q.z),to=new T.Vector3(...q.tow);
    function link(part,a,b){
      part.position.lerpVectors(a,b,.5);part.scale.y=a.distanceTo(b);
      part.quaternion.setFromUnitVectors(up,new T.Vector3().subVectors(b,a).normalize());
      part.visible=part.scale.y>.005;
    }
    link(rope,from,to);
    // Both hauling lines follow the animated hands, including the short
    // length between each person's two palms as they lean back.
    for(let j=0;j<2;j++){
      let start=from;
      for(let i=0;i<4;i++){
        const item=actors?.get('tow-hand-'+j+i);
        if(!item?.model?.limbs||!item.o.visible)continue;
        const palms=item.model.limbs.map(l=>l.wrist.localToWorld(new T.Vector3(0,-.069,0)));
        if(palms[1].distanceToSquared(start)<palms[0].distanceToSquared(start))palms.reverse();
        for(let k=0;k<2;k++){
          link(bridles[j][2*i+k],start,palms[k]);start=palms[k];
        }
      }
    }
  }
  function pose(model,q,t,o){
    if(!model.limbs||q.car>=0||q.inside||!near(q.x,q.z))return;
    const a=clamp((water-o.position.y-.75)*2.1);
    if(!a||!wet(q.x,q.z))return;
    const v=t*(q.speed?4.3:2.44),w=(q.speed?.92:.37)*a;
    o.children[0].visible=false;
    o.position.y+=a*(.025+.027*sin(v));
    model.body.rotation.z=-w*.84;
    model.head.rotation.z=.73*w;
    for(const l of model.limbs){
      l.arm.rotation.set(-l.d*(.35+.68*(1+sin(v)))*a,.27*l.d,1.87*a+.94*w*cos(v));
      l.hand.rotation.z=a*(.95+.55*sin(v-.88));l.wrist.rotation.z=-.2*a;
      l.thigh.rotation.z=-.68*w+.31*a*sin(v+l.d*1.57);
      l.shin.rotation.z=-.39*a*(1+sin(v+l.d*1.57));l.tailor();
    }
  }
  // Tow from the eastern shore, where the road stays level. Use the same
  // parked vehicle object throughout, including borrowed cars and their wear.
  function rescue(p,world,toast){
    let job=null;
    const lerp=(a,b,t)=>a+(b-a)*t;
    const ground=(x,z)=>world.ground(x,z)??water;
    const dry=[813.8,-305.8];
    function begin(c){
      if(!c||job?.c===c&&c.salvage)return;
      if(job){delete job.c.salvage;delete job.c.tow}
      c.salvage=true;c.hood=false;
      job={c,t:0,x:c.x,z:c.z,a:c.a,y:max(c.roadY,water-.58),phase:0};
      world.orderCar(7);world.orderCar(3);
      toast('Машина тонет! Плыви к серым воротам, сельчане уже едут');
    }
    function route(path,t){
      const i=min(path.length-2,Math.floor(t)),[x,z]=path[i],[X,Z]=path[i+1],f=clamp(t-i);
      return [lerp(x,X,f),lerp(z,Z,f),atan2(Z-z,X-x)];
    }
    function step(dt){
      if(!job)return [];
      const {c,x,z,a,y}=job;
      if(p.park!==c){delete c.salvage;delete c.tow;job=null;return []}
      if(p.neighbourHelp&&job.t<12){job.t=Math.min(12,job.t+5);p.neighbourHelp=0}
      const t=job.t+=dt;
      if(t>=6&&job.phase===0){job.phase++;toast('Сельчане на берегу · крепят трос')}
      if(t>=12&&job.phase===1){job.phase++;toast('Взялись! Машину тянут к серым воротам')}
      const u=ease((t-12)/12),lift=ease((t-9)/4);
      c.x=lerp(x,dry[0],u);c.z=lerp(z,dry[1],u);
      const target=ground(c.x,c.z);
      c.roadY=max(target,lerp(y,water-2.21,ease(t/3.5))+1.64*lift);
      c.roadPitch=-.31*sin(min(1,t/11)*PI)+.17*sin(u*PI);c.roadRoll=.087*sin(PI*min(1,t/10));
      c.a=a+atan2(sin(-PI/2-a),cos(-PI/2-a))*u;
      const cast=[],away=clamp((t-28)/6);
      const vans=[[[773,-329.7],[807.4,-329.7],[816.7,-317.3],[817,-306]],
        [[862,-326],[843,-312.5],[818.1,-291.7],[817.9,-298]]];
      for(let j=0;j<2;j++){
        const k=clamp((t-j*.61)/5.7)*(1-away)*3;
        const [X,Z,A]=route(vans[j],k);
        const car={pid:'tow-car-'+j,x:X,z:Z,a:A,car:j?3:7,paint:j?2:0,inside:0,look:j?2:4,
          speed:k>0&&k<3?(away?-6:6):0,parked:t>6.6&&t<28};
        cast.push(car);
        for(let i=0;i<4;i++){
          const v=clamp((t-5.77-j*.68-i*.36)/2.75)*(1-clamp((t-24.65-i*.12)/2.8));
          if(!v)continue;
          const dx=811.46+.91*i+.29*j+.73*ease((t-17)/5),dz=-306+(j?1:-1)*(1.27+i*.23+.82*ease((t-17)/5));
          const px=lerp(X-1.53,dx,v),pz=lerp(Z+(i-1.5)*.51,dz,v);
          cast.push({pid:'tow-hand-'+j+i,x:px,z:pz,car:-1,inside:0,look:[4,2,5,0,3,4,0,2][j*4+i],profile:(i+j)%3,
            speed:v<1?1.66:0,a:atan2(c.z-pz,c.x-px)+(t>24.65?PI:0),pull:v===1&&t<24?t+i*.13+j*.42:0});
        }
      }
      if(t>=10.01&&t<24)c.tow=[816.13,ground(817,-306)+.46,-306];
      if(t>=24&&job.phase===2){
        job.phase++;delete c.tow;delete c.salvage;
        toast('Вытянули! Машина у серых ворот · подойди и садись');
      }
      if(t>=34){job=null;return []}
      return cast;
    }
    return {begin,step};
  }
  function strain(model,q){
    if(!q.pull||!model.limbs)return;
    const lean=sin(4.3*q.pull);
    model.body.rotation.z=.105+.085*lean;
    for(const l of model.limbs){
      l.arm.rotation.set(-l.d*.305,0,.88-.22*lean+.116*l.d);
      l.hand.rotation.z=.566+.237*lean-.131*l.d;l.wrist.rotation.z=-.135;l.tailor();
      l.thigh.rotation.z=.32*l.d-.26;l.shin.rotation.z=-.35;
    }
  }
  return {water,wet,level,clear,grade,draw,pose,build,rescue,strain,distance};
})();