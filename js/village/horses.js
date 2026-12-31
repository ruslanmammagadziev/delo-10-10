// A riding horse shares the walker's collision, map and network coordinates.
// All distances are metres, +X is forward, and the root remains at the feet.
window.KubachiHorses=(()=>{
  const {cos,sin,hypot,atan2,min,max,PI}=Math,clamp=(n,a,b)=>min(b,max(a,n));
  function game({p,world,cam,toast,trip,close}){
    let speed=0,coat=0;
    const clear=(x,z,y)=>!window.KubachiMarsh?.wet(x,z)&&world.ready(x,z)&&world.pass(p,x,z,y)&&world.walkCeiling(x,z,y)>y+2.68;
    function path(a,advance){
      const dx=cos(a),dz=sin(a),x=p.x+dx*advance,z=p.z+dz*advance;
      const y=p.supportY??world.ground(p.x,p.z);
      for(const side of [-1,1]){
        const X=x+dx*.99-dz*.28*side,Z=z+dz*.99+dx*.28*side;
        const floor=world.ground(X,Z);
        if(floor==null||Math.abs(floor-y)>1.2||!clear(X,Z,floor))return false;
      }
      return true;
    }
    function toggle(){
      close();
      if(p.horse){p.horse=0;p.speed=speed=0;trip.send();toast('Спешились');return}
      if(p.car>=0||p.ride||p.inside||p.sitting||p.action||p.hit||p.lift||p.climb||p.carriedHandle||
          p.pull||window.KubachiMarsh?.wet(p.x,p.z)||p.detained||p.duelling||hypot(p.x+6,p.z+1)<7||
          !clear(p.x,p.z,p.supportY??world.ground(p.x,p.z))||!path(p.a,0)||!path(p.a+PI,0)){
        toast('Чтобы сесть верхом, выйдите на открытое место');return;
      }
      p.horse=coat=coat%3+1;
      p.speed=speed=0;trip.send();
      toast('Верхом · плавно — шаг, вперёд — рысь, ускорение — галоп');
    }
    function step(dt,u,f,walking,boost){
      if(p.inside||p.car>=0||p.ride||p.hit||p.climb||p.action||window.KubachiMarsh?.wet(p.x,p.z)||p.detained||p.sitting||p.pull){
        p.horse=0;speed=0;return;
      }
      const m=hypot(u,f);
      let target=0;
      if(m>.09){
        const a=cam.yaw+atan2(u,f)-p.a;
        const delta=atan2(sin(a),cos(a)),turn=dt*(4.5-.206*speed);
        p.a+=clamp(delta,-turn,turn);
        target=(walking?2.55:boost>1?12.75:6.7)*min(1,m*(walking?1.8:1))*max(0,cos(delta));
        if(hypot(p.x+6,p.z+1)<8)target=min(2.2,target);
      }
      speed+=clamp(target-speed,-dt*22,dt*9);
      if(speed>0&&!path(p.a,dt*speed))speed=0;
      p.speed=speed;
    }
    return {toggle,step};
  }
  // Ring lofts in the sagittal plane. Bake the saddle, embroidery and tack
  // into the same vertex-colour batch as the part of the skeleton they follow.
  let nap;
  function fur(T){
    if(nap)return nap;
    const n=256,pixels=new Uint8Array(n*n*4);
    let state=191;
    const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
    for(let y=0;y<n;y++){
      let grain=.5;
      for(let x=0;x<n;x++){
        grain=.72*grain+.28*random();
        const flow=cos((x+2*y)*.073631+.37*cos(y*.073631))*.034;
        const shade=clamp(178+77*grain+31*(random()-.5)+256*flow,0,255);
        const i=4*(x+y*n);pixels[i]=pixels[i+1]=pixels[i+2]=shade;pixels[i+3]=255;
      }
    }
    nap=new T.DataTexture(pixels,n,n);
    nap.wrapS=nap.wrapT=T.RepeatWrapping;
    nap.magFilter=T.LinearFilter;nap.minFilter=T.LinearMipmapLinearFilter;
    nap.generateMipmaps=nap.needsUpdate=true;
    return nap;
  }
  function build(T,o,model,coat){
    const skin=[0,0x995133,0xc0b9a9,0x542f24][coat],deep=[0,0x55271b,0x645e5a,0x241913][coat],
      hair=coat===2?0x473f3a:0x251b1b,leather=0x39211a,ivory=0xe3dbcb,metal=0xcf9955,
      blanket=coat===3?0x245967:0x862630;
    const material=new T.MeshPhongMaterial({vertexColors:true,map:fur(T),shininess:15,specular:0x272322});
    const parts=[];
    function part(parent,x=0,y=0,z=0){
      const mesh=new T.Mesh(new T.BufferGeometry(),material);
      mesh.position.set(x,y,z);parent.add(mesh);mesh.castShadow=mesh.receiveShadow=true;
      const pos=[],rgb=[],idx=[],uv=[];
      function sweep(color,rings,n=12){
        let offset=pos.length/3;
        for(let i=0;i<rings.length;i++){
          const [x,y,r,w=r,z=0,c=color]=rings[i];
          const a=rings[max(0,i-1)],b=rings[min(i+1,rings.length-1)];
          const angle=rings[i][6]??atan2(b[1]-a[1],b[0]-a[0]),U=cos(angle),V=sin(angle);
          const col=new T.Color(c);
          for(let j=0;j<n;j++){
            const t=j*2*PI/n,C=cos(t),S=sin(t),light=.89+.245*U*C+.102*S*S;
            const X=x-r*V*C,Y=y+r*U*C,Z=z+w*S;
            pos.push(X,Y,Z);
            uv.push(X*1.06+.57*Z,Y*1.88+.41*Z-.47*X);
            rgb.push(col.r*light,col.g*light,col.b*light);
            if(i){
              const a=offset+j,b=offset+(j+1)%n;
              idx.push(a-n,b-n,a,b-n,b,a);
            }
          }
          offset+=n;
        }
      }
      function oval(c,x,y,z,l,h,w,n=10){
        const rings=[];
        for(let k=0;k<=8;k++){
          const a=PI*k/8;
          rings.push([x-l*cos(a),y,h*sin(a),w*sin(a),z]);
        }
        sweep(c,rings,n);
      }
      function strap(c,pts,r=.011){
        sweep(c,pts.map(([x,y,z])=>[x,y,r,r,z]),6);
      }
      function finish(){
        const geo=mesh.geometry;
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geo.setIndex(idx);geo.computeVertexNormals();
        parts.push(geo);return mesh;
      }
      return {mesh,sweep,oval,strap,finish,index:()=>pos.length/3};
    }
    const body=part(o);
    // Continue one surface from the barrel over the withers and up the
    // crest. Independent top and underside curves avoid a neck seam.
    const arch=(x,y,u,v,w)=>[(x+u)/2,(y+v)/2,hypot(x-u,y-v)/2,w,0,skin,atan2(u-x,y-v)];
    body.sweep(skin,[[-.989,1.22,0],[-.952,1.22,.158,.158],[-.855,1.18,.282,.249],[-.7,1.155,.363,.308],
      [-.54,1.152,.352,.32],[-.376,1.147,.309,.297],[-.157,1.114,.318,.329],[.094,1.106,.347,.34],
      arch(.236,1.501,.342,.768,.328),arch(.317,1.536,.513,.79,.317),
      arch(.38,1.578,.69,.85,.298),arch(.444,1.638,.787,.985,.268),
      arch(.502,1.716,.816,1.195,.241),arch(.561,1.819,.849,1.357,.219),
      arch(.626,1.917,.9,1.538,.193),arch(.716,2.033,.96,1.715,.161),
      arch(.817,2.093,1.037,1.837,.145),arch(.95,2.154,1.106,1.911,.123),
      [1.107,2.035,.07,.091],[1.16,2.056,0]],24);
    body.sweep(hair,[[.27,1.508,0],[.453,1.644,.04,.07],[.617,1.891,.057,.08],[.786,2.073,.049,.079],[.991,2.158,.044,.067],[1.125,2.138,0]]);
    for(let k=0;k<43;k++){
      const t=k/42,x=.412+.592*t,y=1.634+.531*sin(t*1.47);
      const h=.198+.045*cos(k*5.01)+.026*sin(k*1.77);
      body.sweep(hair,[[x,y,.021,.064,-.039],[x+.018,y-.062,.034,.072,-.077],[x+.031,y-.119,.028,.047,-.13],[x+.027,y-h,.001,.002,-.188+.013*sin(k*.59)]],6);
    }
    const tail=part(body.mesh,-.878,1.364,0);
    tail.sweep(hair,[[.02,.036,.01],[-.071,.016,.086,.078],[-.154,-.099,.089,.069],[-.174,-.25,.095,.068],
      [-.191,-.56,.093,.086],[-.231,-.773,.084,.067],[-.319,-.99,.034,.04],[-.363,-1.036,0]]);
    for(let k=0;k<8;k++)tail.sweep(hair,[[-.207,-.669,.06,.024,.014*(k-4)],[-.225-.025*k,-.905,.041,.019,.016*(k-4)],[-.28-.019*k,-1.07+.098*cos(k*21),0,0,.015*(k-4)]],6);
    tail.finish();
    body.oval(blanket,-.083,1.39,0,.444,.103,.305);
    body.oval(leather,-.079,1.465,0,.36,.076,.237);
    body.oval(leather,-.339,1.495,0,.076,.112,.222);
    body.oval(leather,.176,1.501,0,.065,.098,.17);
    const head=part(body.mesh,1,1.98,0);
    head.sweep(skin,[[-.079,.104,0],[.005,.059,.1,.093],[.075,-.002,.152,.121],[.137,-.098,.17,.133],
      [.234,-.178,.138,.105],[.319,-.26,.098,.078],[.393,-.329,.094,.081,0,deep],[.44,-.379,.109,.086,0,deep],[.488,-.422,.087,.081,0,deep],[.513,-.449,0,0,0,deep]],18);
    head.oval(deep,.392,-.455,0,.081,.047,.066);
    head.sweep(hair,[[.065,.148,.024,.04],[.157,.104,.023,.051],[.244,.035,.018,.028],[.277,-.019,0]]);
    if(coat===1)head.sweep(ivory,[[.166,.088,0],[.227,.039,.019,.042],[.289,-.044,.019,.016],[.396,-.198,.015,.01],[.493,-.301,.016,.029],[.52,-.329,0]],8);
    const stirrups=[],reins=[];
    for(const d of [-1,1]){
      head.oval(skin,.061,-.123,.091*d,.113,.144,.058);
      head.oval(deep,.178,-.056,.12*d,.045,.035,.014);
      head.oval(0x1c1415,.184,-.052,.131*d,.026,.021,.012);
      head.oval(ivory,.192,-.045,.142*d,.006,.005,.003,6);
      head.oval(0x201817,.46,-.364,d*.081,.031,.017,.009);
      head.sweep(skin,[[-.008,.079,.022,.021,d*.062],[-.013,.129,.041,.031,.07*d],[.009,.219,.034,.027,.095*d,deep],[.03,.289,0,0,.109*d,hair]]);
      head.oval(deep,.033,.191,d*.091,.011,.051,.022);
      head.strap(leather,[[-.051,.099,.1*d],[.044,.014,.139*d],[.087,-.127,.15*d],[.325,-.356,.091*d]],.014);
      head.strap(leather,[[.281,-.425,.025*d],[.306,-.384,.09*d],[.409,-.322,.095*d],[.473,-.269,.052*d],[.477,-.265,0]],.015);
      head.strap(leather,[[.058,.012,.132*d],[.125,.069,.109*d],[.206,.076,0]],.015);
      for(const [x,y,z] of [[.045,.011,.149],[.09,-.12,.158],[.328,-.371,.098]])head.oval(metal,x,y,d*z,.02,.02,.008,8);
      body.strap(leather,[[.286,1.329,.149*d],[.258,1.17,.343*d],[.256,.937,.282*d],[.263,.785,.109*d],[.266,.756,0]],.038);
      body.oval(blanket,-.083,1.283,.261*d,.445,.196,.078);
      body.strap(metal,[[-.502,1.328,.311*d],[-.453,1.179,.304*d],[-.318,1.127,.322*d],[-.118,1.119,.331*d],[.116,1.126,.334*d],[.255,1.191,.323*d]]);
      body.oval(leather,-.016,1.329,.294*d,.246,.176,.057);
      for(let j=0;j<6;j++){
        const x=-.353+.059*j,y=1.218-.036*sin(PI*j/5),z=.344*d;
        body.strap(metal,[[x-.023,y,z],[x,y+.028,z],[x+.023,y,z],[x,y-.028,z],[x-.023,y,z]],.005);
      }
      stirrups.push(body.index());
      body.strap(leather,[[-.017,1.336,.349*d],[.039,1.13,.369*d],[.047,.932,.379*d]],.017);
      body.strap(metal,[[.044,.942,.377*d],[.121,.875,.39*d],[.121,.789,.39*d],[-.014,.789,.39*d],[-.014,.876,.39*d],[.044,.942,.377*d]],.013);
      reins.push(body.index());
      body.strap(leather,[[.247,1.724,.16*d],[.586,1.557,.244*d],[.864,1.48,.21*d],[1.328,1.609,.102*d]],.009);
    }
    body.finish();head.finish();
    const tack=body.mesh.geometry.attributes.position,restTack=tack.array.slice();
    // Each ring has six vertices. Keep the stirrups on the boots and
    // the ends of each rein attached to the moving bit and the fist.
    function pull(index,n,x,y,z){
      for(let j=index;j<index+n*6;j++){
        tack.setXYZ(j,restTack[3*j]+x,restTack[3*j+1]+y,restTack[3*j+2]+z);
      }
    }
    // Separate carpi (front) and hocks (rear), with the toes planted during
    // the support part of the stride. Rear cannon joints bend the other way.
    const legs=[];
    for(const f of [-1,1])for(const d of [-1,1]){
      const front=f>0,x=front?.546:-.652,z=d*(front?.175:.17);
      const thigh=part(body.mesh,x,1.069,z),knee=part(thigh.mesh,front?-.019:-.113,-.566,0);
      thigh.sweep(skin,front?[[.028,.262,0],[.031,.138,.19,.122],[.011,-.04,.175,.129],[-.035,-.164,.115,.092],
        [.008,-.302,.084,.076],[-.01,-.455,.052,.045],[-.019,-.562,.06,.046,0,deep],[-.019,-.616,.012,.016,0,deep]]
        :[[-.035,.307,0],[-.014,.214,.214,.112],[.017,.004,.225,.15],[.057,-.136,.178,.13],
        [.056,-.238,.121,.11],[-.06,-.404,.084,.071],[-.112,-.546,.067,.051,0,deep],[-.12,-.6,.028,.024,0,deep]]);
      const sock=f===d&&coat!==2?ivory:deep;
      knee.sweep(deep,[[0,.048,0],[0,.01,.058,.048],[.001,-.069,.049,.038],[.006,-.202,.039,.033],
        [.005,-.242,.039,.035,0,sock],[.006,-.319,.051,.044,0,sock],[.007,-.349,.057,.05,0,sock],
        [.037,-.397,.045,.045,0,sock],[.052,-.425,.055,.054,0,sock],[.055,-.444,.051,.05,0,sock]],10);
      knee.sweep(0x33302c,[[.051,-.411,.042,.042],[.057,-.426,.059,.055],[.074,-.49,.074,.064],[.077,-.503,.075,.065],[.077,-.504,0]],12);
      const contact=o.children[0].clone();o.add(contact);
      legs.push({front,d,upper:thigh.finish(),lower:knee.finish(),contact,last:0});
    }
    let phase=0,tilt=0,roll=0;
    const point=new T.Vector3();
    function step(dt,t,p,ground,reach,listener,yaw){
      const v=min(13,Math.abs(p.speed||0)),moving=min(1,v*.8),gallop=clamp((v-6)/4,0,1);
      const U=cos(p.a),V=sin(p.a),base=o.position.y;
      const groundAt=(l,w)=>(ground(p.x+U*l-V*w,p.z+V*l+U*w)??base)-base;
      const gradient=atan2(groundAt(.64,0)-groundAt(-.64,0),1.28);
      const cross=atan2(groundAt(0,-.23)-groundAt(0,.23),.46);
      const k=1-Math.exp(-dt*13);
      tilt+=k*(clamp(gradient,-.55,.55)-tilt);
      roll+=k*(clamp(cross,-.21,.21)-roll);
      o.rotation.z=tilt;o.rotation.x=roll;
      const hz=min(2.5,.66+v*.177)*moving;
      phase=(phase+dt*hz)%1;
      const theta=phase*2*PI,harmonic=(1-gallop)*sin(2*theta)+gallop*sin(theta);
      const bob=.005*sin(2*t)+moving*(.022+.035*gallop)*harmonic;
      body.mesh.position.y=bob;
      body.mesh.rotation.z=moving*(.012+.04*gallop)*cos(theta);
      tail.mesh.rotation.x=.128*sin(3*t)+.08*sin(4.1*t);
      tail.mesh.rotation.z=-.12*max(0,sin(2.15*t))-.31*gallop-.085*moving*cos(theta);
      head.mesh.rotation.z=.06*sin(1.5*t)-.067*moving*(1+sin(theta));
      head.mesh.rotation.y=.11*(1-moving)*sin(.79*t);
      for(const leg of legs){
        const {front,d,upper,lower}=leg;
        const trot=clamp((v-2.6)/2,0,1);
        const offset=(d<0?.5:0)*(1-gallop*.68)+(front?.25+.25*trot-.079*gallop:0);
        const q=(phase+offset)%1,contact=.62-.176*trot-.17*gallop;
        const swing=max(0,(q-contact)/(1-contact));
        if(q<leg.last&&moving>.15&&hypot(listener.x-p.x,listener.z-p.z)<16){
          window.EngineSound?.hoof?.(p.x-listener.x,p.z-listener.z,yaw,!front,false);
        }
        leg.last=q;
        const stride=min(.53,.5*v*contact/max(.1,hz));
        const sweep=q<contact?1-q*2/contact:-cos(PI*swing);
        const lift=sin(PI*swing)*(.142+trot*.079+.04*gallop)*moving;
        const dx=(front?.052:-.042)+sweep*stride+(1-moving)*d*(front?.07:-.088);
        const {x,z}=upper.position;
        const terrain=clamp(groundAt(x+dx,z)-(x+dx)*sin(tilt)+z*sin(roll),-.087,.087);
        leg.contact.position.set(x+dx,terrain+.018,z);
        const shade=.412-.83*lift;leg.contact.scale.set(shade,1,.77*shade);
        const a=hypot(lower.position.x,lower.position.y),b=hypot(.077,.502);
        const target=1.069+bob-lift-terrain+x*body.mesh.rotation.z;
        const drop=min(Math.sqrt((a+b)**2-dx*dx),target);
        const bend=(front?-1:1)*Math.acos(clamp((dx*dx+drop*drop-a*a-b*b)/(2*a*b),-1,1));
        const shoulder=atan2(dx,drop)-atan2(b*sin(bend),a+b*cos(bend));
        upper.rotation.z=shoulder-atan2(lower.position.x,-lower.position.y);
        lower.rotation.z=shoulder+bend-upper.rotation.z-atan2(.077,.502);
        upper.position.y=1.069+drop-target;
      }
      const {body:pelvis,limbs,gown}=model,scale=pelvis.parent.scale.x;
      const lean=.083+.245*gallop+.045*moving*cos(2*theta);
      pelvis.position.set(-.089/scale,(1.583+bob*1.17+.025*moving*(1+harmonic))/scale,0);
      pelvis.rotation.set(-.88*roll,0,-lean-.72*tilt);
      for(const l of limbs){
        const {d,thigh,shin,foot}=l;
        thigh.rotation.set(-.86*d+.78*roll,0,.67+lean+tilt*.69);
        shin.rotation.set(.8*d,0,-.84);
        foot.rotation.set(.09*d,-.09*d,.136);
        reach(model,l,o.localToWorld(point.set(.192,1.772+bob,.165*d)),d,1);
        const i=d>0?1:0;
        body.mesh.worldToLocal(foot.localToWorld(point.set(.079,-.086,.053*d)));
        const x=point.x-.044,y=point.y-.789,z=point.z-.39*d;
        pull(stirrups[i]+6,1,.41*x,.41*y,.41*z);pull(stirrups[i]+12,7,x,y,z);
        body.mesh.worldToLocal(l.wrist.localToWorld(point.set(0,-.1,0)));
        pull(reins[i],1,point.x-.247,point.y-1.724,point.z-.16*d);
        body.mesh.worldToLocal(head.mesh.localToWorld(point.set(.328,-.371,.102*d)));
        pull(reins[i]+18,1,point.x-1.328,point.y-1.609,point.z-.102*d);
      }
      tack.needsUpdate=true;
      if(gown){
        const pos=gown.geometry.attributes.position,rest=gown.userData.rest;
        for(let j=0;j<pos.count;j++){
          const x=rest[j*3],y=rest[j*3+1],z=rest[j*3+2];
          const fold=clamp((.087-y)*3.6,0,1);
          pos.setXYZ(j,x+fold*.081,max(-.662,y*.8)+fold*max(0,.28-Math.abs(z)),z+fold*.215*Math.tanh(18*z));
        }
        pos.needsUpdate=true;
      }
    }
    return {step,dispose(){for(const g of parts)g.dispose();material.dispose()}};
  }
  return {game,build};
})();
