// Gates on the shoulders of surveyed lanes. Centre, tangent, group size,
// seconds between crossings and phase. Avoid village spawns and race grids.
window.KubachiCattle=(()=>{
  const {sin,cos,hypot,atan2,PI,min,max,abs}=Math;
  // Solo crossings on the shuttle road recur twice per circuit, clear
  // of both passes of the scheduled bus even after many days.
  const halfRun=Shuttle.period/2;
  const fields=[
    [-119,-682,3.06,6,205,0],[274,-98,2.38,5,243,92],[-307,-317,.27,5,252,174],
    [-414.159,-832.782,2.74,1,halfRun,63],[-281,-184,-2.28,1,halfRun,155],[-103,-18,-2.41,1,halfRun,112],
    [-535.666,-55.4,2.73,1,185,85],[-265,125,.08,1,223,13],[-634,302,1.58,1,157,49],
    [596,-141,-3.13,1,191,110],[-587,-246,2.82,1,169,88],[-122.637,-1.937,1.01,1,232,72],
    [784,-324.13,0,1,128,19,true]
  ];
  const clamp=x=>min(1,max(0,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));
  const wrap=a=>atan2(sin(a),cos(a));
  function sample(index,i,t){
    const [X,Z,a,count,period,offset,water]=fields[index],id=index*7+i;
    const [offsetX,spacing,delay,restYaw]=count===1?[0,0,0,.4]:
      [[-1.48,-.41,0,-.39],[-.14,1.94,1.8,.55],[1.33,-.55,3.8,-.81],[2.46,2.38,5.1,.18],[-5.21,2.24,4.2,-.68],[5.64,-.83,8.5,1.25]][i];
    const s=t+offset-delay,k=Math.floor(s/period),time=s-period*k;
    const sign=k%2?-1:1,span=6.3+spacing;
    const f=water?0:clamp(time/16),w=ease(f),seed=id*2.293;
    const u=water?0:offsetX+sign*(w-.5)*2.3;
    const v=water?0:sign*(w*2-1)*span;
    const x=X+cos(a)*u-sin(a)*v,z=Z+sin(a)*u+cos(a)*v;
    const walk=water?0:4*f*(1-f);
    const facing=a+atan2(span*2,2.3)+(sign<0?PI:0);
    // Opposite trips share a resting pose. Turn on the spot before
    // starting, including when a client first enters mid-turn.
    const idle=a+PI/2+(i===1||i===2||i===4?PI:0)+sign*restYaw;
    const angle=wrap(idle-facing);
    const heading=water?PI*.5+.053*sin(t*.4):time<16?facing:
      facing+angle*ease((time-16)/3)+wrap(facing+PI-idle)*ease((time-period+4)/4);
    const rest=count>1&&(i===1||i===3&&k%2===0)?ease((time-23-i*2)/3.2)*ease((period-time-9-i)/3.2):0;
    const dip=(1-ease(walk*4))*ease((sin(.278*t+seed)+.5)*2.1);
    const call=(t+id*17.37)%(42+id%13);
    // Hold both lanes until the straggler has cleared the far wheel track.
    const trip=(t+offset)%period;
    const crossing=count>1&&trip>2&&trip<(count===6?20.5:17);
    return {id,x,z,a:heading,walk,rest,crossing,road:a,step:w*hypot(2.3,span*2)*4.6+seed,
      bull:!water&&count>1&&i===2,water,graze:(1-rest)*dip*ease((call-1.6)*2)*ease((42+id%13-call)*2),
      call,dung:!water&&i===(index%2?0:2)%count&&time>42&&time<95?time-42:0};
  }
  const coats=[
    [0x995332,0x502718,0xc38858],[0x3d2921,0x211c1b,0x67452e],[0x39251d,0x201c1a,0x543b2a],
    [0xc19668,0x80563c,0xead8b4],[0x6a3721,0x381e17,0x8e5732],[0xb16937,0x68351f,0xcb8b59]
  ];
  function build(T,world){
    const group=new T.Group();world.scene.add(group);
    const chase=KubachiHerdChase(world,fields,sample);
    const batch=KubachiRoadArt.batch;
    const shade=document.createElement('canvas');shade.width=shade.height=64;
    const g=shade.getContext('2d'),fall=g.createRadialGradient(32,32,1,32,32,32);
    fall.addColorStop(0,'#170f09e8');fall.addColorStop(.4,'#1b140c89');fall.addColorStop(1,'#21160e00');g.fillStyle=fall;g.fillRect(0,0,64,64);
    const plane=new T.PlaneGeometry(3.61,1.79);plane.rotateX(-PI*.5);
    const dark=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    const coatMat=new T.MeshLambertMaterial({vertexColors:true});
    coatMat.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 hidePt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhidePt=position;');
      s.fragmentShader='varying vec3 hidePt;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=hidePt*vec3(242.,135.,286.);
        vec3 h=floor(p+vec3(.32*p.y,.31*p.z,.19*p.x));
        vec3 j=fract(h*vec3(.10531,.09373,.08783));
        j+=dot(j,j.yzx+36.34);
        float hair=fract((j.x+j.y)*j.z);
        diffuseColor.rgb*=.897+.196*hair+.052*sin(p.x*.027+sin(p.z*.043)+p.y*.051)+.049*sin(p.z*.027+sin(p.x*.029)+p.y*.063);
      `);
    };
    // Loft measured cross sections along the spine and limbs. Smooth
    // normals across rings preserve the hip, withers and hock silhouettes.
    const skins=new Map();
    function animal(q){
      const bull=q.bull,n=bull?2:(q.id+Math.floor(q.id/7)*2)%6,[fur,deep,light]=coats[n];
      const root=new T.Group(),ink=0x211916,ivory=0xeeddbd,pink=0xa97963;
      const scale=bull?1.12:.9+.123*(q.id*7%11)/10;
      group.add(root);root.scale.setScalar(scale);
      const darkFace=n===1||n===2;
      const keyOf=k=>'cattle-'+n+Number(bull)+k;
      const part=(key,fn)=>batch(T,root,keyOf(key),fn);
      function skin(key,profiles){
        const id=keyOf(key);
        if(!skins.has(id)){
          const vertices=[],colors=[],faces=[];
          for(const [color,rows,segments=12] of profiles){
            const base=vertices.length/3,colour=new T.Color(color);
            for(let j=0;j<rows.length;j++){
              const [x,y,z,h,w,bend=0,horn=0]=rows[j];
              for(let i=0;i<segments;i++){
                const a=2*PI*i/segments,ca=cos(a),sa=sin(a),body=key==='torso';
                const upper=body&&ca>.74,flank=body&&j>=3&&j<=9;
                const H=h*ca*(upper?.986+.014*cos(4*a):1);
                const Z=w*sa*(flank?1+.045*cos(a*3)+.018*sin(j*4.3):1);
                if(horn)vertices.push(x-horn*Z,y+H,z);
                else vertices.push(x-H*sin(bend),key==='hoof'?max(-.003,y+H):y+H*cos(bend),z+Z);
                const shade=.81+.16*ca+.07*sin(3*x+4*y)+.055*cos(i*4+j*.7);
                const patch=body&&!bull&&(n===1||n===3||n===5)&&
                  ((x+(n===5?-.25:n===3?.475:.21)-.09*sa+.069*cos(6*a+n))*(n===5?1.16:.94))**2+
                  (y+H-(n===5?1.149:n===3?.884:1.04)+.09*sin(5*x+n))**2<.056+.026*sin(i*7+x*28+n)+.022*cos(i*2.3);
                const c=patch?new T.Color(0xeedfc3):horn&&(j<3||j>9)?new T.Color(j>9?0x896e4d:0xc2a37d):colour;
                colors.push(c.r*shade,c.g*shade,c.b*shade);
                if(!j)continue;
                const l=base+(j-1)*segments+i,r=l-i+(i+1)%segments;
                faces.push(l,r,l+segments,r,r+segments,l+segments);
              }
            }
          }
          const geo=new T.BufferGeometry();
          geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
          geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(faces);geo.computeVertexNormals();
          skins.set(id,geo);
        }
        const m=new T.Mesh(skins.get(id),coatMat);m.receiveShadow=m.castShadow=true;root.add(m);return m;
      }
      const body=skin('torso',[[fur,[
        [-.92,1.116,0,0,0],[-.88,1.14,0,.218,.221],[-.78,1.098,0,.326,.329],
        [-.67,1.079,0,.383,.381],[-.58,1.051,0,.40,.386],[-.49,1.045,0,.388,.369],
        [-.386,1.015,0,.388,.339],[-.29,.993,0,.408,.358],[-.20,.978,0,.422,.373],
        [-.11,.977,0,.424,.389],[.015,.989,0,.409,.384],[.114,1.001,0,.403,.368],
        [.221,1.049,0,.371,.342],[.346,1.079,0,.364,.326],[.435,1.097,0,bull?.431:.367,bull?.379:.335],
        [.55,1.095,0,bull?.418:.356,.321],[.67,1.075,0,.309,.251],[.737,1.052,0,.226,.159],
        [.791,1.073,0,.01,.012]
      ],20]]);
      const udder=part('udder',(box,o,rod)=>{
        if(!bull){
          o(pink,-.456,.635,0,.183,.118,.145);
          for(const s of [-1,1])for(const x of [-.526,-.421])rod(0x865047,x,.562,s*.057,x-.008,.485,s*.06,.018);
        }
      });
      const neck=skin('neck',[[fur,[
        [-.214,.023,0,.091,.119],[-.144,.014,0,.162,.178],[-.067,.005,0,.259,.246],[.028,.005,0,.301,.252],[.151,.011,0,.28,.213],
        [.221,.012,0,bull?.281:.234,bull?.231:.181],[.324,.023,0,.214,.165],[.441,.062,0,.177,.14],
        [.53,.084,0,.173,.146],[.616,.091,0,.16,.155],[.68,.053,0,.168,.156,-.39],
        [.73,-.012,0,.142,.144,-.57],[.776,-.072,0,.119,.122,-.71],
        [.825,-.139,0,.097,.125,-.8],[.863,-.19,0,.054,.084,-.8],[.896,-.218,0,.005,.006,-.8]
      ],16],[deep,[[.068,-.19,0,.04,.064],[.193,-.202,0,.117,.072],[.327,-.167,0,.085,.044],[.502,-.111,0,.015,.019]]]]);
      const face=part('face',(box,o,rod)=>{
        const muzzle=darkFace?0x534443:0xc39c8b;
        o(deep,.785,-.171,0,.136,.078,.099,0,0,-.54);
        o(0x402921,.847,-.223,0,.052,.03,.098,0,0,-.38);
        o(deep,.567,.217,0,.105,.054,.122);
        for(const s of [-1,1]){
          o(0x211515,.951,-.161,s*.07,.008,.017,.024,0,-s*.55,-.26);
          o(muzzle,.946,-.146,s*.072,.01,.006,.029,0,-s*.58,-.34);
          o(deep,.657,.094,s*.14,.065,.037,.021,0,0,-.23);
          o(0x130e09,.665,.092,s*.157,.032,.014,.008,0,-s*.2,-.25);
          o(fur,.658,.114,s*.155,.047,.015,.013,0,-s*.17,-.2);
          o(ivory,.677,.095,s*.165,.005,.003,.002);
          o(fur,.487,.111,s*.255,.068,.053,.155,-s*.13,s*.38);
          o(0x864d38,.531,.118,s*.273,.031,.028,.106,-s*.13,s*.38);
          if(!bull&&s>0)box(0xf8b12b,.533,.048,.314,.014,.08,.063,0,.16,.17);
        }
        if(!bull&&(n===0||n===3||n===4)){
          rod(0xb8271b,.352,.063,0,.415,.073,0,.217);
          box(0xc18029,.381,-.195,0,.078,.099,.098);
          o(ink,.38,-.248,0,.047,.01,.054);
        }
      });
      // One continuous, tapered horn on either side of the poll.
      const horns=[-1,1].map(s=>[ivory,Array.from({length:14},(_,j)=>{
        const t=j/13,r=.048*(1-.31*t-.68*t*t);
        return [.561+.044*t*t*t,.209+(bull?.188:.142)*t*t*t+.029*t,s*(.082+(bull?.395:.285)*sin(t*1.41)),r,r,0,s];
      }),10]);
      const crown=skin('horns',horns);
      const muzzle=skin('muzzle',[[darkFace?0x463738:0xb38b78,[
        [.789,-.163,0,.05,.083],[.816,-.169,0,.062,.105],[.857,-.178,0,.077,.138],
        [.909,-.174,0,.069,.132],[.937,-.17,0,.057,.105],[.952,-.169,0,.045,.072],
        [.96,-.171,0,.034,.052],[.967,-.173,0,.009,.022],[.97,-.172,0,.001,.001]
      ],20]]);
      neck.add(crown,muzzle,face);neck.position.set(.49,1.135,0);
      body.add(udder);
      const tail=part('tail',(box,o,rod)=>{
        rod(fur,0,0,0,-.101,-.29,0,.034);
        rod(deep,-.101,-.285,0,-.088,-.745,0,.021);
        o(ink,-.087,-.789,0,.046,.138,.049);
      });
      tail.position.set(-.86,1.293,0);
      const legs=[];
      for(const end of [-1,1])for(const side of [-1,1]){
        const fore=end===1;
        const upper=skin('thigh'+end,[[fur,(fore?
          [[0,.456,.016,.03],[.025,.343,.105,.092],[0,.199,.151,.117],[-.012,.03,.146,.119],[-.058,-.116,.114,.087],[-.06,-.195,.078,.073],[-.018,-.302,.063,.056],[.012,-.415,.057,.058],[.015,-.443,.03,.032]]:
          [[-.014,.501,.036,.027],[.01,.403,.152,.113],[.009,.28,.206,.142],[0,.123,.212,.149],[-.014,-.04,.179,.137],[.03,-.163,.118,.103],[.044,-.223,.092,.084],[-.063,-.337,.076,.057],[-.116,-.413,.059,.054],[-.116,-.453,.046,.039]]
          ).map(([x,y,r,w])=>[x,y,0,r,w,-PI/2])]]);
        const lower=skin('shank'+end,[[n===3?0xc0ad8e:deep,[
          [-.003,.072,.036],[0,.043,.053],[0,.014,.064],[0,-.014,.063],[.001,-.048,.053],[.006,-.079,.047],[.017,-.163,.043],[.032,-.277,.037],[.029,-.324,.046],[.013,-.356,.051],[.047,-.423,.04]
        ].map(([x,y,r])=>[x*(fore?.55:2.55),y,0,r,r*.9,-PI/2])]]);
        const foot=skin('hoof',[-1,1].map(d=>[ink,[
          [-.056,.031,d*.031,.021,.014],[-.047,.031,d*.032,.055,.034],
          [-.018,.034,d*.034,.069,.038],[.021,.031,d*.036,.069,.041],
          [.062,.026,d*.039,.058,.039],[.085,.019,d*.041,.043,.036],
          [.095,.014,d*.042,.03,.031],[.098,.013,d*.042,.008,.004]
        ],12]));
        upper.position.set(end*(fore?.543:.632),.875,side*.226);legs.push({upper,lower,foot,end,side});
      }
      const rig=new T.Group();rig.add(...root.children.slice());root.add(rig);
      const contour=new T.PlaneGeometry(3.61,1.79,6,4);contour.rotateX(-PI*.5);
      const shadow=new T.Mesh(contour,dark);root.add(shadow);
      const pads=new T.InstancedMesh(plane,dark,4);
      pads.frustumCulled=false;root.add(pads);
      const manure=batch(T,group,'dung',(box,o)=>{
        for(let j=0;j<6;j++)o(j%2?0x453123:0x544024,.089*cos(j*2.4),.026+j*.007,.097*sin(j*2.4),.108,.039,.096);
      });
      manure.visible=false;
      return {root,rig,body,neck,tail,legs,scale,shadow,pads,manure};
    }
    const ripples=new T.Group();group.add(ripples);
    const ring=new T.RingGeometry(.946,1,36);ring.rotateX(-PI*.5);
    for(let i=0;i<3;i++)ripples.add(new T.Mesh(ring,new T.MeshBasicMaterial({color:0xc8dbd4,transparent:true,opacity:.36,depthWrite:false})));
    const pool=new Map(),pad=new T.Object3D();
    // A small shared pool, active only on a close gallop or a stamp.
    const dust=[];
    let lastCall=-1e5,nextPuff=0;
    let dustTexture;
    function puffMap(){
      if(!dustTexture){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
        const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(32,32,1,32,32,32);
        fade.addColorStop(0,'#ffffffff');fade.addColorStop(.55,'#ffffff4d');fade.addColorStop(1,'#ffffff00');
        ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
        dustTexture=new T.CanvasTexture(canvas);
      }
      return dustTexture;
    }
    function hoof(x,y,z,heavy){
      if(world.weather?.state?.wet>.35)return;
      let puff=dust[nextPuff];
      if(!puff){
        const material=new T.SpriteMaterial({map:puffMap(),transparent:true,depthWrite:false,color:0xe7d4b2});
        puff=new T.Sprite(material);
        dust.push(puff);group.add(puff);
      }
      nextPuff=(nextPuff+1)%8;
      puff.position.set(x,y+.046,z);
      puff.visible=true;puff.life=0;puff.heavy=heavy;
    }
    // Sample before traffic brakes. Pose the meshes after both the vehicles
    // and the herd have moved so contact is drawn on the same frame.
    const visible=[];
    function tick(p,t,enabled,dt,peers,traffic){
      chase.road(p,peers,traffic);
      chase.visitors(p,dt,peers);
      const nearby=[];group.visible=enabled&&!p.inside;
      visible.length=0;
      if(!group.visible)return nearby;
      for(let j=0;j<fields.length;j++){
        const [cx,cz,,n]=fields[j];
        if(hypot(p.x-cx,p.z-cz)>154&&!chase.includes(j))continue;
        for(let i=0;i<n;i++){
          const q=chase.pose(j,i)||chase.pasture(p,j,i,t,dt);
          if(world.ground(q.x,q.z)==null)continue;
          if(hypot(q.x-p.x,q.z-p.z)<95)nearby.push(q);
          visible.push(q);
        }
      }
      return nearby;
    }
    function draw(p,t,yaw,dt){
      if(!group.visible)return;
      ripples.visible=false;
      for(const cloud of dust)if(cloud.visible){
        const age=cloud.life+=dt*2.7;
        cloud.visible=age<1;
        cloud.position.y+=dt*.42;
        cloud.scale.set(.31+age*.77,.22+age*.47,1);
        cloud.material.opacity=(cloud.heavy?.56:.32)*max(0,1-age);
      }
      for(const m of pool.values())m.root.visible=m.manure.visible=false;
      for(const pose of visible){
          const q=chase.pose(Math.floor(pose.id/7),pose.id%7)||pose;
          chase.separateCars(p,q);
          const {x,z,a,id,graze,walk,step,dung}=q;
          const y=world.ground(x,z);if(y==null)continue;
          const dist=hypot(x-p.x,z-p.z),u=cos(a),v=sin(a);
          if(dist>164)continue;
          if(!pool.has(id))pool.set(id,animal(q));
          const {root,rig,body,neck,legs,tail,shadow,pads,scale,manure}=pool.get(id);
          const floor=(l,w=0)=>world.ground(x+scale*(l*u-w*v),z+scale*(l*v+w*u))??y;
          const front=floor(.55),back=floor(-.62),base=(front+back)*.5;
          root.visible=true;root.position.set(x,base,z);root.rotation.set(0,-a,0,'YXZ');
          const pitch=max(-.44,min(.44,atan2(front-back,scale*1.17))),rest=q.rest;
          const bank=atan2(floor(0,-.31)-floor(0,.31),scale*.62);
          // Drape the contact shadow over uneven verges, without sampling a stationary rig each frame.
          shadow.visible=dist<62;
          if(shadow.visible&&(shadow.px!==x||shadow.pz!==z||shadow.yaw!==a||shadow.rest!==rest||shadow.base!==base)){
            Object.assign(shadow,{px:x,pz:z,yaw:a,rest,base});
            shadow.scale.set(1+.12*rest,1,1+.29*rest);
            const pos=shadow.geometry.attributes.position;
            for(let k=0;k<pos.count;k++){
              const gy=floor(pos.getX(k)*shadow.scale.x,pos.getZ(k)*shadow.scale.z);
              pos.setY(k,(gy-base+.033)/scale);
            }
            pos.needsUpdate=true;
          }
          if(dist>46&&!q.ram&&!q.fall&&!q.down){
            if(rig.nextPose>t&&rig.nextPose-t<.13)continue;
            rig.nextPose=t+(dist>70?.1:.05);
          }else rig.nextPose=0;
          const tumble=q.fall||0,gallop=clamp(((q.speed||0)-3)*.17);
          const ram=q.ram||0,dip=max(0,-ram),stamp=sin(max(0,(q.stamp||0)-.08)*PI/.4);
          rig.rotation.x=tumble*1.35;
          rig.position.y=.414*(1-cos(rig.rotation.x));
          const bob=(.016+.041*gallop)*walk*sin(step*2)-.607*rest-.065*dip+.045*stamp;
          body.rotation.z=pitch;body.position.set(1.02*sin(pitch),1.02*(1-cos(pitch))+bob,0);
          body.scale.z=1+.016*sin(t*2+id);
          const low=q.water?KubachiMarsh.water:floor(.992);
          neck.position.set(.49+.123*graze,1.135+sin(pitch)*.52+bob-.057*graze-.17*dip,0);
          neck.scale.x=1+.185*graze;
          const reach=1.035,drop=neck.position.y-(low-base)/scale-.088;
          const target=-Math.asin(min(.995,max(.4,drop/reach)))+.164;
          neck.rotation.z=(.07+.088*sin(t*1.84+id)+.073*walk*cos(step)+.26*ease(1-abs(q.call-1)))*(1-graze)+graze*(target+.021*sin(t*4.9+id));
          neck.rotation.z-=.19*gallop+.27*abs(tumble);
          neck.rotation.y=.097*sin(t*1.46+id)+.17*graze*cos(t*.81+id)+rest*.216;
          if(ram){
            neck.rotation.z=neck.rotation.z*(1-abs(ram))+(ram<0?.91:.35)*ram;
            neck.rotation.y*=1-abs(ram);
          }
          if(q.water&&dist<45&&graze>.85){
            ripples.visible=true;
            ripples.position.set(x+u*scale*.99,low+.014,z+v*scale*.99);
            ripples.children.forEach((r,k)=>{
              const phase=(t*.63+k/3)%1;
              r.scale.setScalar(.119+phase*.88);r.material.opacity=.52*ease(1-phase)*ease((graze-.85)/.15);
            });
          }
          tail.position.y=1.293-.86*sin(pitch)+bob;
          tail.rotation.x=sin(t*3.03+id)*(.18+.43*ease(sin(t+id)));
          tail.rotation.z=-.117+(dung&&dung<3?-.89:0)-rest*.66-.48*dip;
          let k=0;pads.visible=dist<35&&abs(tumble)<.35;
          for(const {upper,lower,foot,end,side} of legs){
            const fore=end>0,phase=step+(side<0?PI-gallop*2.39:0)+(fore?0:1.77+gallop*.84);
            const dx=(.252+.15*gallop)*walk*sin(phase),lift=(.124+.044*gallop)*walk*max(0,cos(phase))+(fore?.18:0)*stamp;
            const anchor=.875+upper.position.x*sin(pitch)+bob;
            const xFoot=upper.position.x+dx+(fore?.019:-.005)+rest*(fore?-.29:.38);
            const zFoot=side*(.226+.016*rest);
            const ground=dist<54?floor(xFoot,zFoot):base;
            if(fore&&side>0&&dist<22){
              const heavy=foot.stamp>.08&&(q.stamp||0)<=.08;
              if(dt&&(heavy||gallop>.25&&foot.raised&&lift<=.014)){
                const X=x+scale*(u*xFoot-v*zFoot),Z=z+scale*(v*xFoot+u*zFoot);
                window.EngineSound?.hoof?.(X-p.x,Z-p.z,yaw,q.bull,heavy);
                if(dist<12)hoof(X,ground,Z,heavy);
              }
              foot.raised=lift>.014;foot.stamp=q.stamp||0;
            }
            if(pads.visible){
              pad.position.set(xFoot+.035,(ground-base)/scale+.021,zFoot);
              pad.rotation.set(bank,0,pitch);
              pad.scale.set(.137,1,.199);pad.updateMatrix();
              pads.setMatrixAt(k++,pad.matrix);
            }
            const yFoot=lift+(ground-base)/scale;
            const h=max(.14,anchor-yFoot),bend=.09*walk*max(0,cos(phase))+(fore?.18:0)*stamp;
            const kneeX=upper.position.x+(fore?.014:-.116)+dx*.44+(fore?1:-1)*bend+rest*(fore?.142:.047);
            const kneeY=anchor-h*(.48+.23*rest);
            const aim=(o,dx,dy,x,y)=>{
              o.rotation.z=atan2(dx,dy)-atan2(x,y);
              o.scale.y=o.scale.x=hypot(dx,dy)/hypot(x,y);
            };
            upper.position.y=anchor;
            upper.scale.z=1-.18*rest;
            aim(upper,kneeX-upper.position.x,anchor-kneeY,fore?.014:-.116,.423);
            lower.position.set(kneeX,kneeY,zFoot);
            aim(lower,xFoot-kneeX,kneeY-yFoot-.063,fore?.024:.115,.407);
            foot.position.set(xFoot,yFoot+.016*rest,zFoot);foot.rotation.z=pitch+rest*(fore?2.54:-.31);
          }
          if(pads.visible)pads.instanceMatrix.needsUpdate=true;
          if(dung&&dist<46){
            if(!manure.userData.started||dung<manure.userData.started){
              const d=1.063*scale;
              manure.position.set(x-u*d,floor(-1.063)-.008,z-v*d);
            }
            manure.userData.started=dung;manure.visible=true;manure.scale.setScalar(ease(dung*1.3)*ease((53-dung)*.4));
          }else if(!dung)manure.userData.started=0;
          if(dist<39&&q.call<.52&&t-lastCall>11&&window.EngineSound?.moo?.(x-p.x,z-p.z,yaw,q.bull,id))lastCall=t;
      }
    }
    return {tick,draw,chase};
  }
  return {fields,sample,build};
})();
