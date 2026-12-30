// The stop is staged in the actual road frame. The player's transform, car,
// inventory and the host's economic transaction are owned by journey.js.
// One shared cut for body and moving door. Mode 0 leaves the parked
// car intact. Magnitude selects the outline, sign selects the moving half.
// Using uniforms avoids compiling four large Phong programs in traffic.
window.KubachiDoorShader=function(shader,box,mode,coach){
  shader.uniforms.doorBox={value:box};
  shader.uniforms.doorMode={value:mode};
  if(!coach)shader.vertexShader='varying vec3 doorP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndoorP=position;');
  shader.fragmentShader=(coach?'':'varying vec3 doorP; ')+'uniform float doorMode; uniform vec4 doorBox;\n'+shader.fragmentShader.replace('void main() {',`void main() {
    if(doorMode!=0.){
      ${coach?'vec3 doorP=hardpoint;':''}
      float lip=max(0.,doorP.y-doorBox.z+.453);
      bool inDoorPanel=doorP.x>doorBox.x-1.04&&doorP.x<doorBox.x-lip*.57&&
        doorP.y>doorBox.w&&doorP.y<doorBox.z&&doorP.z*sign(doorBox.y)>abs(doorBox.y)-.201-lip*.26;
      if(abs(doorMode)>1.5){
      // The external hinge is above the sill. Follow the sloping rear seam,
      // keep the windscreen pillar, gutter and door mirror on the body.
      float trailing=-.1-.188*clamp((.998-doorP.y)/.50,0.,1.);
      float leading=.584-.047*smoothstep(1.07,1.31,doorP.y)-.288*max(0.,doorP.y-1.31);
      inDoorPanel=doorP.x>trailing&&doorP.x<leading&&doorP.y>doorBox.w&&doorP.y<doorBox.z
        &&doorP.z*sign(doorBox.y)>.669&&abs(doorP.z)<.903;
      }
      if(inDoorPanel!=(doorMode>0.))discard;
    }`);
};
// A hero's reply and the inspector's answer must still make sense together.
// Each part has its own pool, so changing the greeting doesn't fix the rest.
window.KubachiStopLines=function(draw,{driving,hero,stolen,patrol},shared){
  const {arrest,stop,hero:responses,speech,radio}=window.KubachiTown;
  const self=speech['h'+hero]||speech.h1,mode=driving?'car':'foot';
  const takes=[];
  function pick(key,lines,freshFrom){
    const pool=[...new Set(lines)],index=shared?.[takes.length];
    const text=Number.isInteger(index)&&pool[index]||draw.pick('stop.'+key,pool,freshFrom);
    takes.push(pool.indexOf(text));
    return text;
  }
  const opening=driving?pick('car',[...stop[0],...(radio.catch||[])],stop[0].length):pick('foot',stop[1]);
  const command=pick('command',stop[2]);
  const exit=pick('exit.'+hero+'.'+mode,[driving?self.leave:self.halt,responses[driving?1:2],driving?'Я уже выхожу!':'Всё, стою.',...(hero===1?arrest[driving?0:1]:[])]);
  const request=pick('request.'+hero,[self.mercy,responses[0],...(hero===1?arrest[2]:[])]);
  let answer;
  if(hero===5&&request===self.mercy)answer=pick('dance',stop[6].slice(2));
  else if(hero===3&&request===self.mercy)answer=pick('grandma',[stop[6][0],...stop[3].slice(3)]);
  else if(patrol)answer=pick('patrol',stop[5]);
  else if(stolen)answer=pick('stolen',stop[4]);
  else if(hero===4)answer=pick('elder',[stop[6][1],...stop[3]]);
  else if(hero===1&&request!==responses[0])answer=pick('sorry',stop[3].slice(3));
  else answer=pick('fine',stop[3].slice(0,3));
  return {opening,exit,command,request,answer,takes};
};
window.KubachiArrest=function(T,world,player,voice){
  const {PI,cos,sin,hypot,abs,min,max}=Math;
  const V=(...a)=>new T.Vector3(...a),clamp=(v,l=0,h=1)=>max(l,min(h,v));
  const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)};
  const span=(a,b,m,n,t)=>m+(n-m)*smooth(a,b,t);
  const down=V(0,-1,0),up=V(0,1,0);
  let s,kit;
  function kitParts(){
    return kit??={
      chrome:new T.MeshPhongMaterial({color:0x909eab,emissive:0x131619,specular:0xe9f3fc,shininess:61}),
      dark:new T.MeshPhongMaterial({color:0x25323d,specular:0x8e9aa4,shininess:64}),
      cuff:new T.TorusGeometry(.048,.008,8,32),
      lining:new T.TorusGeometry(.04,.005,6,32),
      link:new T.TorusGeometry(.014,.0046,6,16),
      lock:new T.BoxGeometry(.034,.028,.027),
      pin:new T.SphereGeometry(.006,10,6)
    };
  }
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o;
  }
  function bracelets(model){
    const m=kitParts(),locks=[];
    for(const limb of model.limbs){
      const band=new T.Group();limb.hand.add(band);
      band.position.y=limb.wrist.position.y+.021;
      const ring=mesh(band,m.cuff,m.chrome);ring.rotation.x=PI/2;
      mesh(band,m.cuff,m.dark,0,.007).rotation.x=PI/2;
      mesh(band,m.lining,m.dark).rotation.x=PI/2;
      const latch=mesh(band,m.lock,m.chrome,.047,0,0);
      mesh(latch,m.pin,m.dark,.014,0,0);
      for(const d of [-1,1])mesh(latch,m.pin,m.dark,-.006,.001,.013*d);
      locks.push({band,latch,limb});
    }
    const links=Array.from({length:5},()=>mesh(world.scene,m.link,m.chrome));
    return {update(t){
      const k=smooth(4.21,4.59,t),j=smooth(4.69,5.03,t);
      for(const [{band},u] of [[locks[0],k],[locks[1],j]]){
        band.visible=u>0;band.scale.setScalar(1+.55*(1-u));
      }
      const pa=locks[0].band.getWorldPosition(V()),pb=locks[1].band.getWorldPosition(V());
      const a=pa.clone().lerp(pb,.5);
      for(const {band} of locks){
        const target=band.worldToLocal(a.clone());
        band.rotateY(-Math.atan2(target.z,target.x));
      }
      const from=locks[0].latch.getWorldPosition(V()),to=locks[1].latch.getWorldPosition(V());
      const axis=to.clone().sub(from),size=axis.length(),q=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
      links.forEach((o,i)=>{
        const u=(i+.5)/links.length;
        o.visible=j>.06;o.position.lerpVectors(from,to,u);o.position.y-=.012*sin(u*PI);
        o.quaternion.copy(q);o.rotateY(i%2?PI/2:0);o.scale.y=clamp(size/.101,.74,1.91);
      });
      return a;
    },remove(){for(const {band} of locks)band.removeFromParent();for(const o of links)o.removeFromParent()}};
  }
  // Split only the visible side of the existing coachwork at the front hinge.
  // Use the same paint, window and trim shaders for both moving pieces.
  function hingedDoor(root,seat,width,height,side,uaz){
    const shell=root.children[0];if(!shell)return;
    const hinge=new T.Group(),edge=uaz?.584:seat+.689;
    hinge.position.set(edge,0,width*side);const refs=[],mats=new Map();
    const box=new T.Vector4(edge,width*side,uaz?1.879:height-.108,uaz?.49:max(.259,height-.99));
    function split(src,flap){
      const id=src.uuid+flap;
      if(mats.has(id))return mats.get(id);
      const m=src.clone();
      m.customProgramCacheKey=()=>src.customProgramCacheKey()+(src.doorClip?'':'-door-mask');
      m.onBeforeCompile=(shader,renderer)=>{
        src.onBeforeCompile(shader,renderer);
        const mode=(flap?1:-1)*(uaz?2:1);
        if(src.doorClip){
          shader.uniforms.doorBox.value=box;shader.uniforms.doorMode.value=mode;
        }else window.KubachiDoorShader(shader,box,mode,false);
      };
      mats.set(id,m);return m;
    }
    const driver=()=>shell.children.find(c=>c.userData.passengerRig);
    for(const child of shell.children){
      if(!child.isMesh||child.position.lengthSq()>.0001)continue;
      const g=child.geometry;if(!g.boundingBox)g.computeBoundingBox();
      if(g.boundingBox.max.y<box.w||g.boundingBox.min.x>edge||g.boundingBox.max.x<edge-1.04)continue;
      const orig=child.material;
      if(!(Array.isArray(orig)?orig:[orig]).every(m=>m.isMeshPhongMaterial))continue;
      const make=b=>Array.isArray(orig)?orig.map(m=>split(m,b)):split(orig,b);
      refs.push([child,orig]);child.material=make(false);
      const part=new T.Mesh(g,make(true));
      part.receiveShadow=true;part.position.copy(hinge.position).negate();hinge.add(part);
    }
    // The cut through the 469 door exposes the latch edge and inner card.
    let returnPanel;
    if(uaz){
      const points=[],indices=[];
      for(const [y,x,z] of [[.49,-.288,.875],[.998,-.10,.874],[1.065,-.10,.86],[1.112,-.10,.8],[1.294,-.10,.795]]){
        const i=points.length/3;
        points.push(x,y,side*z,x,y,side*.681,.53,y,side*.681);
        if(i)for(let j=i-3;j<i-1;j++)indices.push(j,j+3,j+1,j+1,j+3,j+4);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();
      returnPanel=new T.Mesh(g,new T.MeshPhongMaterial({color:0x292b28,side:T.DoubleSide}));
      returnPanel.position.copy(hinge.position).negate();hinge.add(returnPanel);
    }
    shell.add(hinge);
    return {move(k,hide){
      hinge.rotation.y=side*1.19*k;
      const rider=driver();if(rider)rider.visible=!hide;
    },remove(hide=false){
      hinge.removeFromParent();
      if(returnPanel){returnPanel.geometry.dispose();returnPanel.material.dispose()}
      for(const [child,m] of refs)child.material=m;
      for(const m of mats.values())m.dispose();
      const rider=driver();if(rider)rider.visible=!hide;
    }};
  }
  // Solve in the actor's own skeleton so that wrists meet the same target
  // across different shoulder widths, footwear, heights and walking phases.
  function reach(m,side,target,k,behind=false){
    if(k<=0)return;
    const l=m.limbs.find(v=>v.d===side);
    const axis=target.clone().sub(l.arm.position),a=-l.hand.position.y,b=-l.wrist.position.y+(behind?0:.094);
    const len=clamp(axis.length(),.09,a+b-.001);
    axis.normalize();
    const elbow=behind?V(-1,-.19,side*.74):V(0,-1,side*.34);
    elbow.addScaledVector(axis,-axis.dot(elbow)).normalize();
    const d=(a*a-b*b+len*len)/(2*len);
    elbow.multiplyScalar(Math.sqrt(max(0,a*a-d*d))).addScaledVector(axis,d);
    const upper=new T.Quaternion().setFromUnitVectors(down,elbow.clone().normalize());
    const fore=new T.Quaternion().setFromUnitVectors(down,axis.multiplyScalar(len).sub(elbow).normalize());
    l.arm.quaternion.slerp(upper,k);
    l.hand.quaternion.slerp(upper.clone().invert().multiply(fore),k);
    const grip=new T.Quaternion().setFromUnitVectors(down,behind?V(.058,-1,-side*.261).normalize():down);
    l.wrist.quaternion.slerp(behind?fore.invert().multiply(grip):grip,k);
    l.tailor();
  }
  // The takeover shares the stop's cut-out door and arm IK. Journey owns
  // the transaction; the short shot only moves the two visible performers.
  function seize(owner,from,onPull,done){
    const {x,z,a,car,look,hero,profile}=player,spec=world.atlas.garage[car];
    const seat=car>=10?-.227:spec[13]/1000,width=spec[2]/2000,height=spec[3]/1000;
    const mark=(u,v,h=0)=>{
      const X=x+cos(a)*u-sin(a)*v,Z=z+sin(a)*u+cos(a)*v;
      return V(X,(world.ground(X,Z)??player.roadY??0)+h,Z);
    };
    const ok=q=>world.footPass({x:q.x,z:q.z,car:-1,a},q.x,q.z,q.y);
    const near=(from.z-z)*cos(a)-(from.x-x)*sin(a)>0?1:-1;
    const side=[near,-near].find(d=>[0,-.8,-1.45].every(u=>ok(mark(seat+u,d*(width+.77)))))||-1;
    const h={pid:'takeHero',look,hero,profile,car:-1,inside:0,a,x,z,speed:0};
    const hand=car===7?mark(-.008,side*.85,1.18):mark(seat-.19,side*width,1.07);
    const start=V(from.x,world.ground(from.x,from.z)??hand.y-1,from.z);
    const approach=mark(seat-.42,side*(width+.55));
    const enter=mark(seat,side*.38),landing=mark(seat-.32,side*(width+.56));
    const away=mark(seat-1.63,side*(width+1.08));
    if(!ok(away))away.copy(approach);
    const wrap=b=>Math.atan2(sin(b),cos(b));
    const face=a-side*PI/2;
    const set=(b,q,yaw,walk)=>Object.assign(b,{x:q.x,z:q.z,supportY:q.y,a:yaw,speed:walk});
    s={jack:true,driving:true,a,side,width,height,seat,subject:player,t:0,owner,heroActor:h,mark,done,
      tick(t){
        if(t>=2.68){delete player.cabDriver;delete owner.supportY;return skip()}
        const step=smooth(0,.58,t),pull=smooth(.86,1.53,t),sit=smooth(1.69,2.29,t);
        s.opened=smooth(.43,.95,t)*(1-smooth(2.17,2.64,t));
        s.exit=t>.9&&sit<1;
        player.cabDriver=t<2.29?owner:null;
        const pos=start.clone().lerp(approach,step);
        pos.addScaledVector(V(cos(a),0,sin(a)),-.51*sin(PI*pull));
        pos.lerp(landing,smooth(1.27,1.79,t)).lerp(enter,sit);
        set(h,pos,face+wrap(a-face)*sit-side*.74*sin(pull*PI),step<1||pull>0&&sit===0?1.7:0);
        const outside=enter.clone().lerp(landing,smooth(.9,1.29,t)).lerp(away,smooth(1.28,1.96,t));
        set(owner,outside,face+side*1.04*smooth(1.09,1.9,t),t<1.94?1.78:0);
        if(t>=1.08&&!s.pulled){s.pulled=true;onPull()}
        s.sit=sit;s.pull=pull;
        s.handle=car===7?mark(.584-.592*cos(1.19*s.opened),side*(.85+.592*sin(1.19*s.opened)),1.18)
          :hand.clone().addScaledVector(V(-sin(a),0,cos(a)),side*.65*s.opened);
        s.focus=mark(seat-.32-.52*pull,side*(width+.45),1.01);
      }};
    s.tick(0);
  }
  function pullPose(actor,m,o){
    if(!m.limbs)return;
    if(s.subject.car===7){
      const inside=actor===s.heroActor?s.sit:1-s.pull;
      for(const limb of m.limbs){
        limb.thigh.visible=limb.shin.visible=limb.foot.visible=inside<.59;
        limb.thigh.rotation.z+=1.1*inside;
        limb.shin.rotation.z-=1.06*inside;
      }
      o.position.y+=.45*inside;
    }
    if(actor===s.heroActor){
      m.body.rotation.z-=.36*s.sit+.21*sin(PI*s.pull);
      o.position.y-=.39*s.sit;
      const k=smooth(.19,.47,s.t)*(1-smooth(1.23,1.57,s.t));
      const aim=s.pull>0?V(s.owner.x,s.owner.supportY+1.26,s.owner.z):s.handle;
      reach(m,-s.side,m.body.worldToLocal(aim.clone()),k);
      if(s.pull>0)reach(m,s.side,m.body.worldToLocal(aim.clone()),k*sin(s.pull*PI));
    }else if(actor===s.owner){
      m.body.rotation.z-=.43*(1-s.pull);o.position.y-=.39*(1-s.pull);
      m.body.rotation.x+=.17*sin(PI*s.pull);
      if(s.t>1.6)reach(m,s.side,V(.51,.38,.21*s.side),smooth(1.61,1.9,s.t));
    }
  }
  let dialogueDeck;
  function start(stars,fine,stolen,done,spectator=false,subject=player,demo=false,replica=null){
    if(s&&!replica)return;
    const {x,z,a,car,hero,look,profile}=subject;
    const spec=world.atlas.garage[car],driving=car>=0&&!!spec;
    const seat=driving?(car>=10?-.227:spec[13]/1000):0;
    const height=driving?spec[3]/1000:0,width=driving?spec[2]/2000:0;
    const cosA=cos(a),sinA=sin(a),origin=subject.roadY??subject.footY??world.ground(x,z)??0;
    const mark=(u,v,offset=0)=>{
      const X=x+u*cosA-v*sinA,Z=z+v*cosA+u*sinA;
      return V(X,(world.ground(X,Z)??origin)+offset,Z);
    };
    // Check both verges, including room for the officer, an exit and the dolly.
    const startU=driving?seat-.187:0;
    function grade(side){
      let score=0,dist=0,blocked=false,last=origin;
      const v=driving?side*(width+.791):0;
      for(let u=-1.25;u<=3.81;u+=.25){
        const q=mark(startU+u,v);
        const open=abs(q.y-last)<.521&&world.footPass({car:-1,x:q.x,z:q.z,a},q.x,q.z,q.y);
        if(!open&&u>=0)blocked=true;
        if(open&&u<1)score+=3;
        if(!blocked&&u>0)dist=u;
        last=q.y;
      }
      for(const d of [.5,1,1.6,2,2.7]){
        const q=mark(startU,v+side*d);
        if(world.footPass({car:-1,x:q.x,z:q.z,a},q.x,q.z,q.y))score+=1;
      }
      return {side,v,score:score+dist,dist};
    }
    const left=!replica&&grade(-1),right=!replica&&grade(1);
    const lane=replica?{side:replica[1],v:driving?replica[1]*(width+.791):0,dist:replica[2]/1000}:
      right.score>left.score+4?right:left;
    const officer={pid:'stopPolice',a,x,z,inside:0,speed:0,look:2,profile:2,police:'officer',car:-1};
    const heroActor={pid:'stopHero',a,x,z,inside:0,speed:0,look,hero,profile,car:-1};
    if(replica){
      officer.pid+='-'+subject.pid;heroActor.pid+='-'+subject.pid;
      return {subject,driving,seat,width,height,mark,origin,a,startU,...lane,officer,heroActor,t:replica[0]/1000};
    }
    const el=document.createElement('section');
    el.id='arrest';el.lang='ru';
    el.innerHTML='<div class="stop-head"><span>Задержание</span><button type="button">Пропустить ›</button></div>'+
      '<div class="stop-line" aria-live="polite"><strong></strong><p></p></div>';
    document.body.append(el);
    const button=el.querySelector('button');
    button.onclick=skip;
    const card=el.querySelector('.stop-line');
    const role=spectator?'Водитель':'Вы',cop='Инспектор',charge=stolen?'За угон':stars>=4?'За погоню и опасную езду':'За опасную езду';
    dialogueDeck??=window.KubachiPatrolDeck(KubachiTown.radio);
    const {opening,exit,command,request,answer,takes}=window.KubachiStopLines(dialogueDeck,{
      driving,hero:hero||1,stolen,patrol:subject.car===7&&subject.patrolRide
    },spectator?subject.stopTakes:null);
    const dialogue=[
      [0,cop,opening],
      [2.41,role,exit],
      [3.69,cop,command],
      [5.97,role,request],
      [7.49,cop,answer],
      [9.64,cop,demo?charge+' — '+(stars*40)+' ✦. Без списания.':fine?charge+' — '+fine+' ✦.':stolen?'Машина вернётся хозяину. На этот раз без штрафа.':'На этот раз обойдёмся предупреждением.']
    ];
    s={subject,driving,seat,width,height,mark,origin,a,startU,...lane,officer,heroActor,stars,done,el,
      t:0,charge,stolen,dialogue,face:el.querySelector('strong'),words:el.querySelector('p'),card,button,fine,spectator,demo};
    voice?.voices?.warm(voice.voices.hero(hero),dialogue[1][2]);
    step(0);
    return takes;
  }
  function skip(){
    if(!s)return;
    const old=s;s=null;voice?.stop();voice?.voices?.stop('arrest');
    old.door?.remove();old.cuffs?.remove();old.el?.remove();
    if(old.source)old.source.visible=true;
    if(old.camera&&old.fov!=null){old.camera.fov=old.fov;old.camera.updateProjectionMatrix()}
    old.done?.();
  }
  function step(dt){
    if(!s)return;
    if(s.jack)return s.tick(s.t+=dt);
    const speech=voice?.voices;
    const edge=s.dialogue.find(line=>line[0]>s.t)?.[0]??13.1;
    // Slow the end of the shot while the speaker finishes; the body and
    // camera continue moving even when a longer take overruns the edit.
    s.t+=dt*((speech?.busy==='arrest'||voice?.speaking)?Math.min(1,(edge-s.t)*2.8):1);
    const {t,heroActor:h}=s;
    if(t>=13.1)return skip();
    const line=s.dialogue.filter(d=>d[0]<=t).at(-1);
    if(s.line!==line){
      s.line=line;s.face.textContent=line[1];s.words.textContent=line[2];
      const fallback=()=>{if(s?.line===line)s.card.hidden=false};
      s.card.hidden=!!speech&&!speech.captions()&&t<9.64;
      if(speech){
        const role=line[1]==='Инспектор'?'cop':speech.hero(h.hero);
        const words=t<9.64?line[2]:s.demo||s.fine?s.charge+' выпишем штраф.':line[2];
        speech.speak(role,words,{group:'arrest',pid:role==='cop'?'stopPolice':'stopHero',fallback,cancel:fallback});
      }
      s.card.classList.toggle('reply',line[1]!=='Инспектор');
      if(t>=9.64){
        s.card.classList.add('fine');
        s.face.textContent=s.demo?'Штраф на стенде':!s.fine?'Предупреждение':s.spectator?'Штраф водителя':'Штраф';
        s.button.textContent='Продолжить ›';
      }
    }
    stage(s,dt);
  }
  function stage(s,dt){
    const {t,a,side,mark,v,startU,heroActor:h,officer:c,driving}=s;
    const opened=driving?smooth(.71,1.57,t)*(1-smooth(2.74,3.32,t)):0;
    s.opened=opened;
    const exit=driving?smooth(1.569,2.524,t):1;
    s.exit=exit;
    const forward=smooth(6.31,9.86,t)*s.dist;
    const x=startU+forward;
    const extra=driving?side*.202*smooth(3.3,5.7,t):0;
    const z=driving?side*(.445+(abs(v)-.445)*exit)+extra:0;
    const turn=driving?smooth(2.476,3.58,t):.39+.61*smooth(2,3.192,t);
    const entry=mark(x,z),rot=a+side*1.469*(1-turn)-side*.846*smooth(9.11,10.3,t)+side*.28*smooth(5.57,6.19,t)*(1-smooth(6.32,7.1,t));
    const xn=x+span(2.56,3.87,-.482,-.543,t)+span(6.25,7.28,0,.238,t)+span(8.91,10.53,0,.337,t);
    const zn=v+side*((driving?span(.39,1.47,-.382,.316,t):0)-span(1.47,2.13,0,driving?.256:0,t)-span(2.5,4.04,0,.343,t)-span(6.28,7.67,0,.243,t)-span(9.02,10.51,0,.129,t));
    const ux=xn-(driving?1.51*(1-smooth(0,.809,t))-.456*sin(PI*smooth(.716,1.999,t)):0);
    const agent=mark(ux,zn+extra),forwardSpeed=dt?min(1.67,hypot(h.x-entry.x,h.z-entry.z)/dt):0;
    const copSpeed=dt?min(2.44,hypot(c.x-agent.x,c.z-agent.z)/dt):0;
    Object.assign(h,{x:entry.x,z:entry.z,a:rot,speed:t<2.2?0:forwardSpeed,supportY:entry.y});
    Object.assign(c,{x:agent.x,z:agent.z,a:a+side*span(1.66,2.97,-.278,.509,t)*smooth(0,.65,t)
      +side*span(6.3,7.28,0,.372,t)+side*span(9.1,10.37,0,.671,t),speed:t>1.46&&t<2.42?copSpeed*.407:copSpeed,supportY:agent.y});
    s.here=entry;s.there=agent;
    s.cuffMix=smooth(3.27,4.13,t);
    s.armMix=smooth(6.05,6.62,t)*(1-smooth(9.47,10.18,t));
    s.originY=entry.y;
  }
  function actors(){
    if(!s)return [];
    if(s.jack)return [...(s.sit<1?[s.heroActor]:[]),...(s.t>.9?[s.owner]:[])];
    return s.exit>0?[s.heroActor,s.officer]:[s.officer];
  }
  // Only the owner runs the dialogue, camera and transaction. Nearby peers
  // follow the actual cut (including holds for speech), even if they join late.
  function snapshot(){
    if(!s||s.jack||s.spectator||s.subject!==player)return;
    return [Math.round(s.t*1000),s.side,Math.round(s.dist*1000)];
  }
  function mirror(peer,sample){
    const car={...peer,speed:0,sway:0,run:false,detained:true};
    const cut=start(0,0,false,null,true,car,false,sample);
    for(const q of [car,cut.heroActor,cut.officer])q.stopPose=(m,o)=>poseAt(cut,q,m,o);
    return {
      car:car.car,
      advance(ms,age,dt){
        const target=min(13.099,ms/1000+min(.24,age));
        // Never swing the door or walk backwards on jittery arrivals.
        cut.t=max(cut.t,min(target,cut.t+dt*1.35));
        if(target-cut.t>.65)cut.t=target;
        stage(cut,dt);
      },
      actors(){
        const list=cut.driving?[car]:[];
        if(cut.exit>0)list.push(cut.heroActor);
        list.push(cut.officer);
        return list;
      },
      nameplate:()=>cut.exit>.55?cut.heroActor:car,
      remove(){
        cut.door?.remove();cut.cuffs?.remove();
        if(cut.source)cut.source.visible=true;
      }
    };
  }
  function pose(actor,m,o){poseAt(s,actor,m,o)}
  function poseAt(s,actor,m,o){
    if(!s)return;
    const {subject,driving,exit,seat,width,height,side,t,opened}=s;
    if(actor===subject){
      s.source=o;
      if(!driving){o.visible=false;return}
      if(!s.door&&m.cockpit)s.door=hingedDoor(m.root,seat,width,height,side,subject.car===7);
      s.door?.move(opened,exit>0);
      return;
    }
    if(!m.limbs)return;
    if(s.jack)return pullPose(actor,m,o);
    if(actor===s.heroActor){
      const lean=driving?1-exit:0;
      const crouch=sin(exit*PI);
      m.body.rotation.z-=.306*crouch+.094*s.cuffMix;
      m.body.position.y-=clamp(1.652-height,.074,.385)*lean+.106*crouch;
      m.head.rotation.z-=.169*crouch+.166*s.cuffMix*(1-smooth(8.78,9.93,t));
      m.head.rotation.y+=side*(.341*smooth(5.13,5.89,t)+.166*smooth(9.31,10.21,t));
      for(const l of m.limbs){
        const k=lean*(l.d===-side?1:.79);
        l.thigh.visible=l.shin.visible=l.foot.visible=exit>.358;
        l.thigh.rotation.z+=1.27*k;l.shin.rotation.z-=1.32*k;
        if(crouch)reach(m,l.d,V(.24,.211,l.d*.305),crouch*.73);
        reach(m,l.d,V(-.226,.039,l.d*.085),s.cuffMix,true);
      }
      s.shoulder=m.body.localToWorld(V(-.056,.352,-side*.172));
      s.pickup=m.body.localToWorld(V(-.057,.224,side*.21));
      if(t>3.89){
        s.cuffs??=bracelets(m);s.center=s.cuffs.update(t);
      }
      return;
    }
    if(actor===s.officer){
      const bow=smooth(3.72,4.2,t)*(1-smooth(5.25,5.99,t));
      m.body.rotation.z-=.267*bow;
      m.head.rotation.z-=.334*bow+.131*opened;
      m.head.rotation.y+=side*.105-side*.409*smooth(9.24,10.534,t);
      m.head.rotation.z-=.093*smooth(9.24,10.534,t);
      function touch(d,point,k){
        if(k&&point)reach(m,d,m.body.worldToLocal(point.clone()),k);
      }
      const handle=s.mark(seat+.689-.95*cos(1.19*opened),side*(width+.95*sin(1.19*opened)),height-.501);
      if(driving)touch(-side,handle,smooth(.32,.79,t)*(1-smooth(1.49,1.87,t)));
      if(driving)touch(side,s.pickup,smooth(1.51,1.902,t)*(1-smooth(2.37,2.88,t)));
      touch(side,s.shoulder,smooth(2.52,3.06,t)*(1-smooth(3.67,4.29,t))+s.armMix);
      if(s.center){
        for(const d of [-1,1]){
          const at=s.center.clone().add(V(-.037*cos(s.a)-d*.066*sin(s.a),.006,-.037*sin(s.a)+d*.066*cos(s.a)));
          touch(d,at,smooth(3.81,4.37,t)*(1-smooth(5.06+d*.12,5.75+d*.12,t)));
        }
      }
      const wave=smooth(9.71,10.38,t)*(1-smooth(11.46,12.4,t));
      reach(m,-side,V(.435,.202,-side*.121),wave);
    }
  }
  function view(camera){
    if(!s)return;
    if(!s.camera){s.camera=camera;s.fov=camera.fov}
    // The follow camera can toggle the original driver's visibility earlier in draw.
    if(s.source)s.source.visible=s.driving;
    const {a,here,there,side,t,driving}=s;
    const narrow=camera.aspect<.78;
    const axis=(u,v,y)=>V(u*cos(a)-side*v*sin(a),y,u*sin(a)+side*v*cos(a));
    let focus=s.jack?s.focus.clone():here.clone().lerp(there,.5),lens,fov;
    const duo=(dy=0)=>{focus.y+=1.124+dy};
    if(s.jack){
      lens=focus.clone().add(axis(1.61-.36*t,3.93,1.05-.19*t));fov=narrow?69:46;
    }else if(t<1.57&&driving){
      const k=smooth(0,1.5,t);
      focus=s.mark(s.seat-.116,side*(s.width+.267),1.096);
      lens=focus.clone().add(axis(-.537+1.46*k,2.931,.593-.152*k));fov=narrow?63:42;
    }else if(t<4.23){
      const k=smooth(1.5,4.23,t);
      duo(.026);focus.add(axis(.1,0,0));lens=focus.clone().add(axis(-.49+1.15*k,2.87-.422*k,.181));fov=narrow?55:42;
    }else if(t<5.86&&s.center){
      const k=smooth(4.23,6.11,t);
      focus=s.center.clone().add(V(0,.024,0));
      lens=focus.clone().add(axis(-.776+.073*k,.41-.018*k,.139-.119*k));fov=narrow?47:34;
    }else if(t<9.41){
      const k=smooth(6.11,9.41,t);
      duo(-.055);lens=focus.clone().add(axis(2.19-.529*k,1.357+.503*k,.161+.215*k));fov=narrow?63:49;
    }else{
      const k=smooth(9.41,12.92,t);
      duo(.301);lens=focus.clone().add(axis(1.638-.166*k,.744,.094));fov=narrow?57:38;
    }
    // Keep the lens on the near side of walls on narrow lanes.
    const guard={a,car:-1};
    let safe=1;
    for(let i=1;i<=8;i++){
      const q=focus.clone().lerp(lens,i/8);
      guard.x=q.x;guard.z=q.z;
      if(!world.pass(guard,q.x,q.z,q.y-.518)){safe=max(.27,(i-1)/8);break}
    }
    if(safe<1){
      lens.lerp(focus,1-safe);fov=min(84,fov/Math.sqrt(safe));
    }
    camera.position.copy(lens);camera.lookAt(focus);
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  return {start,seize,step,hingedDoor,snapshot,mirror,get taking(){return !!s?.jack},get active(){return !!s},actors,pose,view,skip};
};
